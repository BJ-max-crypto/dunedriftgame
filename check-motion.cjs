const assert=require('node:assert/strict')
const {sample,advance}=require('./motion.js')
const old={d:0,x:0},g={d:0,x:0,h:0,p:{},angle:0}
let previous=0,oldError=0,error=0
// 20 m/s downhill, 3 m/s lateral. A 100 ms round trip plus 70 ms cache age.
for(let frame=0;frame<=300;frame++){
 const now=frame*1000/60
 if(frame%9===0){
   const at=now-120
   sample(g,{at,d:at*.02,x:at*.003,speed:20,side:3,h:0,yaw:.1},now-50,100,now)
 }
 const blend=1-Math.exp(-14/60)
 old.d+=(g.p.d+(now-g.received)*.02-old.d)*blend
 old.x+=(g.p.x-old.x)*blend
 advance(g,1/60,now)
 assert(g.d>=previous)
 previous=g.d
 if(frame>60){
   oldError+=Math.hypot(old.d-now*.02,old.x-now*.003)
   error+=Math.hypot(g.d-now*.02,g.x-now*.003)
 }
}
console.log('Mean tracking error in meters',oldError/240,error/240)
assert(error<oldError*.6)
const last=g.p
sample(g,{at:0,d:99},5000,100,5000)
assert.equal(g.p,last)
for(let i=0;i<200;i++)advance(g,1/60,7000+i*16)
assert(g.d<=last.d+7.001)
sample(g,{at:10000,d:1800,x:0,h:0,yaw:0,done:true},10000,100,10000)
for(let i=0;i<100;i++)advance(g,1/60,10000+i*16)
assert(Math.abs(g.d-1800)<.001)

// Uneven updates including missed polls, with variable one-way latency.
function jitter(engine){
 const racer={d:0,x:0,h:0,p:{},angle:0}
 let due=0,packet=0,total=0,stalls=0
 for(let frame=0;frame<660;frame++){
   const now=frame*1000/60
   if(frame===due){
     const lag=[55,85,60,100][packet%4]
     const at=now-lag-45
     engine.sample(racer,{at,d:at*.02,speed:20,x:0,h:0,yaw:0},now-lag,lag*2,now)
     due+=[9,8,12,20,9,10,17][packet++%7]
   }
   const before=racer.d
   engine.advance(racer,1/60,now)
   if(frame>=60){
     total+=Math.abs(racer.d-now*.02)
     if(racer.d===before)stalls++
   }
 }
 return {error:total/600,stalls}
}
const result=jitter({sample,advance})
console.log('Jitter test',result)
if(process.argv[2])console.log('Comparison',jitter(require(process.argv[2])))
assert(result.error<.4)
assert.equal(result.stalls,0)
