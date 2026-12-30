const {getCache}=require('@vercel/functions')
const cache=getCache({namespace:'dune-daily'})
let queue=Promise.resolve()

async function scores(body){
 const {hill,car,player,score,time}=body
 if(!Number.isInteger(hill)||hill<0||hill>10000||typeof car!=='boolean')return null
 const key=[new Date().toISOString().slice(0,10),hill,Number(car)].join('-')
 const rows=await cache.get(key)||[]
 if(player===undefined)return rows
 if(typeof player!=='string'||!/^Rider [A-F0-9]{8}$/.test(player)||
    !Number.isInteger(score)||score<0||score>100000||!Number.isFinite(time)||time<35||time>7200)return null
 const previous=rows.find(row=>row.player===player)
 const record={player,score:Math.max(previous?.score||0,score),time:Math.min(previous?.time||time,time)}
 const updated=[...rows.filter(row=>row.player!==player),record]
 const top=updated.sort((a,b)=>b.score-a.score).slice(0,50)
 const fastest=updated.sort((a,b)=>a.time-b.time).slice(0,50)
 const leaders=[...new Set([...top,...fastest])]
 await cache.set(key,leaders,{ttl:86400})
 return leaders
}
module.exports=async(req,res)=>{
 res.setHeader('Cache-Control','no-store')
 if(req.method!=='POST'||!req.headers['content-type']?.startsWith('application/json'))return res.status(400).json([])
 const result=queue.then(()=>scores(req.body||{}))
 queue=result.catch(()=>{})
 try{
   const rows=await result
   res.status(rows?200:400).json(rows||[])
 }catch{res.status(503).json([])}
}
