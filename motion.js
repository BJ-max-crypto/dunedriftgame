// Only predict the visual pose. Progress and standings stay server-reported.
export function sample(g,p,now,rtt,received){
 if(p.at<=g.p.at && g.received!==undefined)return
 g.p=p
 g.received=received
 // Include the time the other player's packet spent waiting on the server.
 g.delay=Math.min(.25,Math.max(0,now-p.at+rtt/2)/1000)
}
export function advance(g,dt,now){
 const p=g.p
 const age=p.done?0:Math.min(.35,g.delay+(now-g.received)/1000)
 const blend=1-Math.exp(-dt*16)
 const target=Math.min(1800,p.d+age*(p.speed||0))
 // Ease out prediction errors without moving a rider back up the dune.
 g.d+=Math.max(0,target-g.d)*blend
 g.x+=(p.x+age*(p.side||0)-g.x)*blend
 g.h+=(p.h-g.h)*blend
 const angle=p.yaw+(p.spin||0)-g.angle
 g.angle+=Math.atan2(Math.sin(angle),Math.cos(angle))*blend
}
