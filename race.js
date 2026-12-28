import * as T from 'three'
const $=s=>document.querySelector(s)
const send=async(data,keepalive=false)=>{
 const r=await fetch('/api/race',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive,signal:AbortSignal.timeout(6000)})
 return r.json()
}
export function multiplayer({scene,cam,rider,car,height,summit,read,begin,quit}){
 const dialog=$('#lobby'),message=$('#raceMessage'),meter=$('#place'),ghosts=new Map()
 let session=null,active=false,version=0,timer,failures=0,finished=false
 function remove(g){
   scene.remove(g.model);g.tag.remove()
 }
 function leave(){
   version++;clearTimeout(timer)
   if(session)send({...session,action:'leave'},true).catch(()=>{})
   session=null;active=false;finished=false;meter.hidden=true
   for(const g of ghosts.values())remove(g)
   ghosts.clear()
 }
 function remote(p){
   const model=(session.car?car:rider).clone()
   model.visible=true
   scene.add(model)
   const tag=document.createElement('div')
   tag.className='racer';tag.textContent=p.name;tag.hidden=true
   document.body.append(tag)
   const g={model,tag,p,x:p.x,d:p.d,h:p.h,received:performance.now(),velocity:0}
   ghosts.set(p.id,g)
   return g
 }
 function display(data){
   const {players,start,now}=data
   const rank=players.findIndex(p=>p.id===session.id)+1
   const me=players[rank-1]
   if(!me)throw Error('Lost session')
   if(!active){
     $('#roomLabel').textContent=session.private?'ROOM  '+session.code:'PUBLIC RACE'
     $('#roster').textContent=players.map(p=>p.name).join('  ·  ')
     message.textContent=start?'Starting in '+Math.max(0,Math.ceil((start-now)/1000))+' s':'Waiting for another racer…'
     if(!start||now<start)return
     dialog.close();active=true
     begin(session.car,(rank-1-(players.length-1)/2)*(session.car?3:1.9))
   }
   for(const [id,g] of ghosts)if(!players.some(p=>p.id===id)){
     remove(g);ghosts.delete(id)
   }
   for(const p of players){
     if(p.id===session.id)continue
     const g=ghosts.get(p.id)||remote(p)
     if(p.at!==g.p.at){
       g.velocity=Math.min(42,Math.max(0,(p.d-g.p.d)*1000/Math.max(1,p.at-g.p.at)))
       g.p=p;g.received=performance.now()
     }
   }
   meter.hidden=false
   $('#rank').textContent=(me.done?'FINISH':'PLACE')+'  '+rank+' / '+players.length
   $('#order').textContent=players.map((p,i)=>(i+1)+'   '+(p===me?'YOU':p.name)+'   '+(p.done?'✓':Math.round(p.d)+' m')).join('\n')
   finished=!!me.done
   if(finished && players.every(p=>p.done))return true
 }
 async function poll(v){
   if(v!==version)return
   try{
     const data=await send({...session,action:'sync',...(active?read():{})})
     if(v!==version)return
     if(data.error){back(data.error);return}
     failures=0
     if(display(data))return
   }catch{
     if(v!==version)return
     if(++failures>=4){back('Connection lost. Please rejoin.');return}
     ;(active?$('#rank'):message).textContent='Reconnecting…'
   }
   timer=setTimeout(()=>poll(v),failures?1200:active&&!finished?150:500)
 }
 function back(error=''){
   const racing=active
   leave()
   if(racing)quit()
   $('#raceForm').hidden=false
   $('#waiting').hidden=true
   message.textContent=error
   if(!dialog.open)dialog.showModal()
 }
 $('#multi').onclick=()=>{back();$('#nickname').focus()}
 $('#cancelRace').onclick=()=>{leave();dialog.close()}
 dialog.oncancel=()=>leave()
 $('#raceForm').onsubmit=async e=>{
   e.preventDefault()
   const action=e.submitter?.value||'public',name=$('#nickname').value.trim(),code=$('#roomCode').value.trim().toUpperCase()
   if(!name){message.textContent='Enter your nickname first.';return}
   if(action==='join'&&!/^[A-F0-9]{6}$/.test(code)){message.textContent='Enter a six-character room code.';return}
   const v=++version
   $('#raceForm').hidden=true;message.textContent='Connecting…'
   try{
     const response=await send({action,code,name,car:read().car})
     if(v!==version)return
     if(response.error){back(response.error);return}
     session={...response,private:action!=='public'}
     failures=0;$('#waiting').hidden=false
     poll(v)
   }catch{if(v===version)back('Race server unavailable. Try again shortly.')}
 }
 addEventListener('pagehide',leave)
 const point=new T.Vector3()
 return {leave,get active(){return active},draw(dt){
   if(!active)return
   cam.updateMatrixWorld()
   const blend=1-Math.exp(-dt*14)
   for(const g of ghosts.values()){
     const {p,model,tag}=g
     const age=Math.min(.35,(performance.now()-g.received)/1000)
     g.x+=(p.x-g.x)*blend
     g.d+=(Math.min(1800,p.d+age*g.velocity)-g.d)*blend
     g.h+=(p.h-g.h)*blend
     const z=summit+g.d
     model.position.set(g.x,height(g.x,z)+g.h+.032,-z)
     const pitch=height(g.x,z+.5)-height(g.x,z-.5)
     model.rotation.set(Math.atan(pitch)*(1-.6*Math.min(1,g.h)),p.yaw+(p.spin||0),0,'XZY')
     point.copy(model.position);point.y+=session.car?2.9:1.95
     point.project(cam)
     tag.hidden=point.z>1||point.z<0||Math.abs(point.x)>1||Math.abs(point.y)>1||cam.position.distanceTo(model.position)>90
     tag.style.left=(point.x+1)*50+'%';tag.style.top=(1-point.y)*50+'%'
     model.visible=cam.position.distanceTo(model.position)<150
   }
 }}
}
