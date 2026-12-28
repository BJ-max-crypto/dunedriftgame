// Predict only the rendered pose, never the authoritative order or finish.
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
export function sample(g,p,now,rtt,received){
 if(g.received!==undefined){
   if(p.at<=g.p.at)return
   const interval=clamp((received-g.received)/1000,.035,.6)
   g.period+=.25*(interval-g.period)
 }else g.period=.1
 g.p=p
 g.received=received
 // Estimate time in transit separately from the server's cached sample age.
 g.delay=clamp((now-p.at+rtt*.5)/1000,0,.5)
}
export function advance(g,dt,now){
 const p=g.p
 const limit=clamp(2*g.period,.35,.55)
 const age=p.done?0:clamp(g.delay+(now-g.received)/1000,0,limit)
 const speed=p.speed||0,side=p.side||0
 const target=Math.min(1800,p.d+age*speed)
 // Integrate velocity every frame and ease only the residual error. Bound
 // prediction when packets stop and avoid rewinding on late corrections.
 const blend=1-Math.exp(-dt*(p.done?16:7))
 const travel=g.d+(age<limit&&!p.done?speed*dt:0)
 const next=travel+(target-travel)*blend
 g.d=Math.max(g.d,next)
 const lateral=p.x+Math.min(.23,age)*side
 const x=g.x+(age<.23?side*dt:0)
 g.x=clamp(x+(lateral-x)*blend,-40,40)
 const pose=1-Math.exp(-dt*16)
 g.h+=(p.h-g.h)*pose
 const angle=p.yaw+(p.spin||0)-g.angle
 g.angle+=Math.atan2(Math.sin(angle),Math.cos(angle))*pose
}
