const assert=require('node:assert/strict')
const handler=require('./api/race')
let now=Date.now()
Date.now=()=>now
async function post(body){
 let data
 await handler({method:'POST',headers:{'content-type':'application/json'},body},{setHeader(){},status(){return this},json(v){data=v}})
 return data
}
;(async()=>{
 const host=await post({action:'create',name:'Host',car:true})
 const join=name=>post({action:'join',name,code:' ROOM  '+host.code.toLowerCase()+' '})
 const poll=user=>post({...user,action:'sync'})
 assert.match(host.code,/^[A-F0-9]{6}$/)
 for(let i=0;i<32;i++){now+=10000;await poll(host)}
 const a=await join('One')
 assert.equal(a.car,true)
 assert.match((await join('ONE')).error,/Nickname/)
 const start=(await poll(host)).start
 now=start-400
 const [b,c]=await Promise.all([join('Two'),join('Three')])
 for(const player of [host,a,b,c]){
   const room=await poll(player)
   assert.equal(room.players.length,4)
   assert.equal(room.start,now+3000)
 }
 assert.match((await join('Five')).error,/full/)
 await post({...b,action:'leave'})
 assert.equal((await join('Five')).code,host.code)
 now+=3100
 assert.match((await join('Late')).error,/started/)
 const other=await post({action:'create',name:'Other'})
 await post({...other,action:'leave'})
 assert.match((await post({action:'join',code:other.code,name:'Ghost'})).error,/closed/)
 console.log('Passed: active lobby after 5 minutes, pasted codes, duplicate names, simultaneous joins, countdown, capacity, replacement, started and closed rooms')
})()
