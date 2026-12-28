import {opponent} from './opponents.js'
import {sample,advance} from './motion.js'
import * as T from 'three'
const $=s=>document.querySelector(s)
const send=async(data,keepalive=false)=>{
 const r=await fetch('/api/race',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive,signal:AbortSignal.timeout(6000)})
 return r.json()
}
export function multiplayer({scene,cam,rider,deck,gear,car,height,summit,read,begin,quit}){
 const palette={Coral:'#ff503b',Gold:'#ffcb29',Mint:'#17e6aa',Blue:'#208cff',Purple:'#aa62ff',Pink:'#ff56b3',White:'#fff5df'}
 const chips=$('#chips'),savedKey='dune-board-color'
 let color=palette.Coral
 try{const saved=localStorage.getItem(savedKey);if(/^#[0-9a-f]{6}$/i.test(saved))color=saved}catch{}
 const custom=document.createElement('input')
 function choose(value){
   color=value
   custom.value=color
   const picked=Object.values(palette).includes(color)
   custom.classList.toggle('custom',!picked)
   for(const radio of chips.querySelectorAll('input[type=radio]'))radio.checked=radio.value===color
   try{localStorage.setItem(savedKey,color)}catch{}
 }
 for(const [name,value] of Object.entries(palette)){
   const radio=document.createElement('input')
   radio.type='radio';radio.name='paint';radio.value=value
   radio.title=name;radio.setAttribute('aria-label',name)
   radio.style.setProperty('--tone',value)
   radio.onchange=()=>choose(value)
   chips.append(radio)
 }
 custom.type='color';custom.title='Custom board color'
 custom.setAttribute('aria-label',custom.title)
 custom.oninput=()=>choose(custom.value)
 chips.append(custom);choose(color)
 deck.name='sandboard'
 function row(p,text){
   const span=document.createElement('span')
   span.textContent=text
   if(!session.car)span.style.setProperty('--tone',p.color)
   return span
 }
 const dialog=$('#lobby'),message=$('#raceMessage'),meter=$('#place'),ghosts=new Map()
 let session=null,active=false,version=0,timer,failures=0,finished=false
 function remove(g){
   g.paint?.dispose();scene.remove(g.model);g.tag.remove()
 }
 function leave(){
   version++;clearTimeout(timer)
   if(session)send({...session,action:'leave'},true).catch(()=>{})
   if(active)gear.paint(null)
   session=null;active=false;finished=false;meter.hidden=true
   for(const g of ghosts.values())remove(g)
   ghosts.clear()
 }
 function remote(p){
   const model=opponent(session.car?car:rider,deck)
   const tag=document.createElement('div')
   let paint
   if(!session.car){
     // A Three.js clone shares materials. Isolate the deck, retaining its PBR hooks.
     const top=model.getObjectByName('paint')
     const source=top.material
     paint=source.clone()
     paint.onBeforeCompile=source.onBeforeCompile
     paint.customProgramCacheKey=source.customProgramCacheKey
     paint.color.set(p.color)
     top.material=paint
     tag.style.borderBottom='3px solid '+p.color
   }
   model.visible=true
   scene.add(model)
   tag.className='racer';tag.style.left=tag.style.top='0';tag.textContent=p.name;tag.hidden=true
   document.body.append(tag)
   const g={model,tag,paint,p,x:p.x,d:p.d,h:p.h,angle:p.yaw+(p.spin||0)}
   ghosts.set(p.id,g)
   return g
 }
 function display(data,rtt){
   const {players,start,now}=data
   const rank=players.findIndex(p=>p.id===session.id)+1
   const me=players[rank-1]
   if(!me)throw Error('Lost session')
   if(!active){
     const label=session.private?'ROOM  '+session.code:'PUBLIC RACE'
     if($('#roomLabel').textContent!==label)$('#roomLabel').textContent=label
     $('#copyCode').hidden=!session.private
     $('#roster').replaceChildren(...players.map(p=>row(p,p.name+'  ')))
     message.textContent=start?'Starting in '+Math.max(0,Math.ceil((start-now)/1000))+' s':'Waiting for another racer…'
     if(!start||now<start)return
     dialog.close();active=true
     if(!session.car)gear.paint(me.color)
     begin(session.car,(rank-1-(players.length-1)/2)*(session.car?3:1.9))
   }
   for(const [id,g] of ghosts)if(!players.some(p=>p.id===id)){
     remove(g);ghosts.delete(id)
   }
   for(const p of players){
     if(p.id===session.id)continue
     const g=ghosts.get(p.id)||remote(p)
     sample(g,p,now,rtt,performance.now())
   }
   meter.hidden=false
   $('#rank').textContent=(me.done?'FINISH':'PLACE')+'  '+rank+' / '+players.length
   $('#order').replaceChildren(...players.map((p,i)=>row(p,(i+1)+'   '+(p===me?'YOU':p.name)+'   '+(p.done?'✓':Math.round(p.d)+' m'))))
   finished=!!me.done
   if(finished && players.every(p=>p.done))return true
 }
 async function poll(v){
   if(v!==version)return
   const sent=performance.now()
   try{
     const data=await send({...session,action:'sync',...(active?read():{})})
     if(v!==version)return
     if(data.error){back(data.error);return}
     failures=0
     if(display(data,performance.now()-sent))return
   }catch{
     if(v!==version)return
     if(++failures>=4){back('Connection lost. Please rejoin.');return}
     ;(active?$('#rank'):message).textContent='Reconnecting…'
   }
   // Account for the request itself while keeping at most one in flight.
   const period=active&&!finished?100:500
   timer=setTimeout(()=>poll(v),failures?1200:Math.max(12,period-(performance.now()-sent)))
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
 const codeField=$('#roomCode')
 const cleanCode=value=>value.trim().toUpperCase().replace(/^ROOM[ :]+/,'').replace(/[\s-]/g,'')
 codeField.oninput=()=>{codeField.value=cleanCode(codeField.value)}
 $('#raceForm').onkeydown=e=>{
   if(e.key==='Enter'&&!e.isComposing && (e.target===codeField || (e.target===$('#nickname')&&codeField.value))){
     e.preventDefault()
     $('#raceForm').requestSubmit($('#raceForm button[value=join]'))
   }
 }
 $('#copyCode').onclick=async()=>{
   if(!session?.private)return
   try{
     await navigator.clipboard.writeText(session.code)
     $('#copyCode').textContent='COPIED'
   }catch{
     $('#copyCode').textContent='SELECT THE CODE ABOVE TO COPY'
     const range=document.createRange()
     range.selectNodeContents($('#roomLabel'))
     const selection=getSelection()
     selection.removeAllRanges();selection.addRange(range)
   }
 }
 $('#raceForm').onsubmit=async e=>{
   e.preventDefault()
   const action=e.submitter?.value||'public',name=$('#nickname').value.trim(),code=cleanCode(codeField.value)
   if(!name){message.textContent='Enter your nickname first.';return}
   if(action==='join'&&!/^[A-F0-9]{6}$/.test(code)){message.textContent='Enter a six-character room code.';return}
   const v=++version
   $('#raceForm').hidden=true;message.textContent='Connecting…'
   try{
     const response=await send({action,code,name,color,car:read().car})
     if(v!==version){
       if(response.token)send({...response,action:'leave'},true).catch(()=>{})
       return
     }
     if(response.error){back(response.error);return}
     session={...response,private:action!=='public'}
     $('#copyCode').textContent='COPY CODE'
     $('#roomLabel').textContent=''
     $('#roster').replaceChildren()
     failures=0;$('#waiting').hidden=false
     poll(v)
   }catch{if(v===version)back('Race server unavailable. Try again shortly.')}
 }
 addEventListener('pagehide',leave)
 const point=new T.Vector3()
 return {leave,get active(){return active},draw(dt){
   if(!active)return
   cam.updateMatrixWorld()
   const now=performance.now()
   for(const g of ghosts.values()){
     const {model,tag}=g
     advance(g,dt,now)
     const distance=summit+g.d+cam.position.z
     model.visible=distance>-8 && distance<150
     if(!model.visible){tag.hidden=true;continue}
     const z=summit+g.d
     model.position.set(g.x,height(g.x,z)+g.h+.032,-z)
     const pitch=height(g.x,z+.5)-height(g.x,z-.5)
     model.rotation.set(Math.atan(pitch)*(1-.6*Math.min(1,g.h)),g.angle,0,'XZY')
     point.copy(model.position);point.y+=session.car?2.9:1.95
     point.project(cam)
     tag.hidden=point.z>1||point.z<0||Math.abs(point.x)>1||Math.abs(point.y)>1||cam.position.distanceTo(model.position)>90
     if(tag.hidden)continue
     tag.style.transform='translate3d('+((point.x+1)*innerWidth*.5)+'px,'+((1-point.y)*innerHeight*.5)+'px,0) translate(-50%,-100%)'
     model.visible=cam.position.distanceTo(model.position)<150
   }
 }}
}
