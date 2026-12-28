const {randomBytes}=require('node:crypto')
const {getCache}=require('@vercel/functions')
const cache=getCache({namespace:'dune-v1'})
const put=(k,v)=>cache.set(k,v,{ttl:600})
const id=()=>randomBytes(16).toString('hex')
const clamp=(n,min,max)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):0
// Serialize lobby edits on warm instances. Each racer owns a separate motion key.
let edits=Promise.resolve()
async function join(b){
 const name=typeof b.name==='string'?b.name.trim():''
 if(!/^[\p{L}\p{N} _-]{1,16}$/u.test(name))return {error:'Enter a nickname using 1–16 letters or numbers.'}
 const color=typeof b.color==='string' && /^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#ff593b'
 const car=!!b.car,queue='public-'+car
 let code=b.code
 if(b.action==='public')code=await cache.get(queue)
 let room=/^[A-F0-9]{6}$/.test(code||'')?await cache.get('room-'+code):null
 const now=Date.now()
 if(room && ((!room.start && now-room.created>300000)||room.start && room.start-now<1200||room.members.length>=4))room=null
 if(b.action==='join' && (!room||!room.private))return {error:'Code unavailable. Check the code or start a new room.'}
 if(b.action==='create'||!room){
   do{code=randomBytes(3).toString('hex').toUpperCase()}while(await cache.get('room-'+code))
   room={created:now,car,members:[],start:0,private:b.action!=='public'}
 }
 const states=await Promise.all(room.members.map(m=>cache.get(m.token)))
 room.members=room.members.filter((m,i)=>states[i]&&now-states[i].at<15000)
 if(room.members.some(m=>m.name.toLowerCase()===name.toLowerCase()))return {error:'Nickname taken in this race.'}
 const token=id(),me={token,name,color,id:id().slice(0,10)}
 room.members.push(me)
 if(room.members.length===2)room.start=now+8000
 if(room.members.length===1)room.start=0
 await put(token,{at:now,d:0,x:0,h:0,yaw:0,done:0})
 await put('room-'+code,room)
 if(!room.private)await put(queue,code)
 return {token,code,id:me.id,car:room.car}
}
async function sync(b){
 if(!/^[A-F0-9]{6}$/.test(b.code||'')||!/^[a-f0-9]{32}$/.test(b.token||''))return {error:'Invalid session.'}
 const key='room-'+b.code,room=await cache.get(key)
 const me=room?.members.find(m=>m.token===b.token)
 if(!me)return {error:'Race expired. Join another race.'}
 const now=Date.now(),running=room.start && room.start<=now
 const states=await Promise.all(room.members.map(m=>cache.get(m.token)))
 const prev=states[room.members.indexOf(me)]
 if(!prev)return {error:'Session expired.'}
 if(b.action==='leave'&&!prev.done){
   await cache.delete(b.token)
   if(!running){
     room.members=room.members.filter(m=>m!==me)
     if(room.members.length<2)room.start=0
     await put(key,room)
   }
   return {}
 }
 if(!prev.done){
   const d=running?clamp(b.d,0,1800):0
   const state={at:now,d,speed:running?clamp(b.speed,0,42):0,side:running?clamp(b.side,-28,28):0,x:clamp(b.x,-40,40),h:clamp(b.h,0,100),yaw:clamp(b.yaw,-7,7),spin:clamp(b.spin,-7,7),done:d>=1800?now:0}
   states[room.members.indexOf(me)]=state
   await put(b.token,state)
 }
 const players=room.members.map(({id,name,color},i)=>({id,name,color,...states[i]})).filter(p=>p.done||now-p.at<15000)
 if(!running && players.length<2 && room.start){
   room.start=0
   await put(key,room)
 }
 players.sort((a,b)=>a.done||b.done?(a.done||Infinity)-(b.done||Infinity):b.d-a.d)
 return {players,start:room.start,now}
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(400).json({error:'Expected JSON.'})
 const b=req.body
 if(!b||JSON.stringify(b).length>800)return res.status(400).json({error:'Invalid request.'})
 try{
   if(['public','join','create'].includes(b.action)){
     const op=edits.then(()=>join(b))
     edits=op.catch(()=>{})
     return res.json(await op)
   }
   return res.json(await sync(b))
 }catch{res.status(503).json({error:'Race service temporarily unavailable.'})}
}
