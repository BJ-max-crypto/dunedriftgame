import {studioModel} from './studio.js'
import {garage} from './garage.js'
let career
import {mountainRelief} from './mountain-erosion.js'
import {scoreChart} from './score-chart.js'
import {graphics} from './performance.js'
import {multiplayer} from './race.js'
import {reflections} from './reflections.js'
import {quiver} from './boards.js'
import {desert, obstacles, finishFlags, trails} from './environment.js'
import {createBuggy} from './buggy.js'
import {projected,wardrobe,adobe} from './pbr.js'
import {tileDune,lightProbe} from './surfaces.js'
import {pipeline} from './cinema.js'
import * as T from 'three'
const $=s=>document.querySelector(s), R=new T.WebGLRenderer({canvas:$('canvas'),alpha:true,antialias:false}), scene=new T.Scene(), cam=new T.PerspectiveCamera(79,1,.045,6500)
const display=graphics(R,cam)
scene.fog=new T.FogExp2(0xbc815e,.012)
scene.add(new T.HemisphereLight(0xfff1e6,0xbb8e76,.85))
let sun=new T.DirectionalLight(0xffdfaf,3.35)
scene.add(sun,sun.target)
R.shadowMap.enabled=true
R.shadowMap.type=T.PCFSoftShadowMap
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.2,far:45})
sun.shadow.mapSize.setScalar(display.quality<.7?512:1024)
sun.shadow.normalBias=.012
sun.shadow.bias=-.0003
function group(parent,x=0,y=0,z=0){let g=new T.Group;parent.add(g);g.position.set(x,y,z);return g}
function mesh(parent,geo,col,x,y,z){let m=new T.Mesh(geo,col.isMaterial?col:new T.MeshStandardMaterial({color:col,roughness:.85}));parent.add(m);m.position.set(x,y,z);return m}
const {sin,cos,random,abs}=Math
const noise=`
float hash(vec2 p){vec3 v=fract(p.xyx*.1031);v+=dot(v,v.yzx+33.33);return fract((v.x+v.y)*v.z);}
float noise2(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
}
float fb(vec2 p){return noise2(p)*.5+noise2(p*2.12)*.27+noise2(p*4.45)*.14+noise2(p*9.)*.07+noise2(p*19.)*.035;}
`
const relief=new T.DataTexture(mountainRelief(),128,512)
relief.magFilter=relief.minFilter=T.LinearFilter
relief.wrapS=T.RepeatWrapping
relief.needsUpdate=true
const uniforms={world:{value:0},relief:{value:relief},mountainEffects:{value:1},sky:{value:new T.TextureLoader().load('sunset.jpg')},aspect:{value:1},bank:{value:0},tilt:{value:0},shift:{value:0},lookoutYaw:{value:0}}
let sky=mesh(scene,new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthWrite:false,uniforms,
vertexShader:`varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,1.,1.);}`,
fragmentShader:noise+`
uniform sampler2D sky,relief;uniform float mountainEffects,world;uniform float aspect,bank,tilt,shift,lookoutYaw;varying vec2 uv0;
float ridgeHeight(float azimuth,float layer){
 return fb(vec2(azimuth*5.+layer*21.,layer+4.))*.094
   +.045*sin(azimuth*6.+layer*2.)+.008*fb(vec2(azimuth*51.,layer))
   -.152-.045*layer+.044*cos(azimuth*4.-1.);
}
void main(){
vec2 p=(uv0-.5)*vec2(aspect,1.);
p*=1.6487;
vec3 ray=normalize(vec3(p,-1.)*mat3(viewMatrix));
p=vec2(atan(ray.x,-ray.z),asin(ray.y));
if(lookoutYaw>0.)p.x=mod(p.x+lookoutYaw+3.141593,6.283186)-3.141593;
float X=p.x*.43;
float y=p.y+.055;
vec3 c=texture2D(sky,vec2(.52+X*.89,.08+max(0.,y)*1.55)).rgb;
c=mix(vec3(1.05,.67,.415),mix(vec3(.57,.714,.87),c,.28),smoothstep(-.125,.19,p.y));
float r=length(vec2(p.x+.49,p.y+.046));
c+=vec3(.48,.26,.065)*exp(-r*3.)+vec3(.45,.31,.10)*exp(-r*12.);
c=mix(c,vec3(1.,1.,.927),1.-smoothstep(.031,.037,r));
float mountainMask=0.;
float hazeDistance=0.;
for(int i=0;i<4;i++){
float k=float(i);
float a=p.x;
if(y>.06)break;
float h=ridgeHeight(a,k);
vec3 hills=mix(vec3(.81,.61,.53),vec3(.38,.325,.355),k*.245)+.13*(h-y)+vec3(.34,.19,.07)*exp(-r*5.);
float coverage=1.-smoothstep(h,h+.002,y);
if(mountainEffects>0.){
 float depth=clamp((h-y)*5.8,0.,1.);
 float channel=texture2D(relief,vec2(a*.82,(k*128.+.5+127.*depth)/512.)).r-.42;
 hills-=vec3(.19,.15,.12)*channel*smoothstep(0.,.08,depth);
 mountainMask=max(mountainMask,coverage);
 hazeDistance=mix(hazeDistance,1.4-k*.27,coverage);
}
c=mix(c,hills,coverage);
}
if(mountainEffects>0.&&mountainMask>0.){
 // Single scattering with wavelength-dependent extinction and Rayleigh phase.
 vec2 sunOffset=p-vec2(-.49,-.046);
 float cosine=cos(length(sunOffset));
 float phase=.75*(1.+cosine*cosine);
 vec3 exposure=exp(-vec3(.055,.105,.20)*hazeDistance);
 vec3 linear=pow(max(c,vec3(0.)),vec3(2.2));
 vec3 scatter=vec3(.62,.53,.56)*(1.-exposure)*phase;
 // Sample angular gaps in the distant ridge as seen from the sun.
 vec2 alongRay=vec2(-.49,-.046)+sunOffset*(.19/max(r,.001));
 float gaps=smoothstep(-.012,.016,alongRay.y+.055-ridgeHeight(alongRay.x,0.));
 float shafts=gaps*exp(-r*2.7)*smoothstep(.045,.19,r);
 linear=linear*exposure+scatter+vec3(.19,.095,.032)*shafts;
 c=mix(c,pow(max(linear,vec3(0.)),vec3(1./2.2)),mountainMask);
}
float disc=1.-smoothstep(.027,.037,r);
c+=.009*(hash(gl_FragCoord.xy)-.5);
if(world==1.) c=mix(c,vec3(.81,.88,.94),.26);
if(world==3.) c=c*vec3(.12,.23,.47)+vec3(.52,.64,.86)*disc;
gl_FragColor=vec4(pow(max(c,vec3(0.)),vec3(2.2))+disc*vec3(6.,4.8,2.6),1.);
}`}),0,0,0)
sky.frustumCulled=false;sky.renderOrder=-10
let selected=1,firstHill=1,hill=1,loadedHill=1
const summit=-1200,finish=600,lengthM=finish-summit
// Integrate a continuous grade with a rounded lip and a flat runout.
function base(d){
 const ramp=u=>u<=0?0:u<18?u*u/36:u-9
 return -1.04*(ramp(d-summit+14)+summit-ramp(d-finish+18))
}
// Rounded wind lips staggered across the face. The same profile drives
// mesh generation, board contact, and takeoff.
function lip(x,d){
 const row=Math.round((d-summit-54)/73)
 if(row<0||row>23)return 0
 const phase=x*.15+row*2.4+(hill-1)*1.85
 const offset=d-summit-54-row*73-7*sin((hill-1)*(row+1)*.71)-3.2*sin(phase*.65)
 const width=13.4+1.6*cos(row+hill-1)
 if(abs(offset)>=width)return 0
 const peak=(4.05+.42*sin(row*1.7))*(.86+.14*cos(phase))*(row===0||row===2?1:.79)
 return (hill===0?.64:1)*peak*(1+cos(Math.PI*offset/width))*.5
}
function height(x,d){
 const blend=T.MathUtils.smoothstep(d,summit,summit+28)*(1-T.MathUtils.smoothstep(d,finish-42,finish))
 const rollers=.78*sin(.205*d+.7*sin(.13*x))+.29*sin(.34*d-.12*x)+1.15*sin(.074*d+.09*x)
 return base(d)+lip(x,d)+blend*rollers*.56+1.5*cos(.052*x)+.27*sin(.18*x)
}
let terrain=new T.PlaneGeometry(260,2000,260,2000),pos=terrain.attributes.position
terrain.rotateX(-Math.PI/2)
let mat=new T.MeshStandardMaterial({roughness:1,metalness:0,transparent:true})
projected(mat,true,noise)
let sand=mesh(scene,terrain,mat,0,0,0)
sand.receiveShadow=true;sand.renderOrder=-2
// One immutable mesh. Concentrate samples around the run, with a wide apron
// covering the desert floor all the way out to the horizon.
for(let i=0;i<pos.count;i++){
 const u=pos.getX(i),w=-225-pos.getZ(i)
 const X=u+Math.sign(u)*Math.max(0,abs(u)-60)**2
 const D=w+.2*Math.max(0,w-630)**2+1.6*Math.max(0,w-742)**2
 const floor=T.MathUtils.smoothstep(D,735,930)
 const waves=22*sin(X*.005+D*.015+1.25*sin(X*.006))+6*cos(D*.025-X*.007)+3*sin(X*.029+D*.016)
 const basin=1-T.MathUtils.smoothstep(D,1060,1370)
 const flank=T.MathUtils.smoothstep(abs(X),50,480)
 const altitude=height(X,D)+floor*waves*basin+flank*(1-floor)*(waves-190)
 pos.setXYZ(i,X,altitude,-D)
 terrain.attributes.uv.setXY(i,X,D*1.4)
}
terrain.computeVertexNormals();terrain.computeBoundingSphere()
// Adobe houses grouped along the valley road.
let seed=7842
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const blocks=new T.InstancedMesh(new T.BoxGeometry(),adobe(),2200)
const transform=new T.Object3D()
let count=0
function block(X,D,bottom,width,H,depth,c){
 transform.position.set(X,base(finish)+bottom+H/2,-D)
 transform.scale.set(width,H,depth);transform.updateMatrix()
 blocks.setMatrixAt(count,transform.matrix);blocks.setColorAt(count++,new T.Color(c))
}
for(let j=0;j<475;j++){
 const district=j%4
 const X=[-510,-407,-248,98][district]+(rand()+rand()-1)*122
 const D=1490+.24*X+45*sin(X*.009)+(rand()>.5?1:-1)*(12+Math.floor(rand()*6)*18)
 if(D<1370)continue
 const w=7+rand()*10,H=3+Math.floor(rand()*2)*3
 const shade=new T.Color(0x997466).lerp(new T.Color(0xdec0a3),rand()*.82)
 block(X,D,-3,w,H+3,w*.78,shade)
 if(rand()<.28)block(X+1,D,H,w*.48,1.45,w*.4,shade)
}
blocks.count=count
scene.add(blocks)
function oval(g,c,x,y,z,a,b,e){let m=mesh(g,new T.SphereGeometry(1,24,16),c,x,y,z);m.scale.set(a,b,e);return m}
function limb(g,c,a,b,r,s=r){let A=new T.Vector3(...a),B=new T.Vector3(...b),m=mesh(g,new T.CylinderGeometry(s,r,A.distanceTo(B),20),c,...A.clone().lerp(B,.5).toArray());m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());return m}
const black=0x19181b,pants=0x302d30,shirt=0xf2e6ce
let rider=group(scene),pivot=group(rider,0,.69),stance=group(pivot,0,-.69),body=group(stance,0,.64,.09)
function fabric(parent,color,sections,wrinkle=.007){
 let vertices=[],indices=[]
 sections.forEach(([y,w,b,z=0],j)=>{
 for(let k=0;k<32;k++){
 let a=k*Math.PI/16,r=wrinkle*(sin(a*7+j*.7)+sin(a*3-j*2))
 vertices.push((w+r)*cos(a),y+wrinkle*sin(a*3+j),(b+r)*sin(a)+z)
 let i=j*32+k,l=j*32+(k+1)%32
 if(j)indices.push(i-32,i,l,l,l-32,i-32)
 }})
 let g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(indices);g.computeVertexNormals()
 let m=mesh(parent,g,color,0,0,0);m.material.side=T.DoubleSide;return m
}
let deck=group(stance)
deck.rotation.y=0
let geo=new T.BoxGeometry(1.78,.035,.31,64,1,8),vertices=geo.attributes.position
for(let i=0;i<vertices.count;i++){
 let u=Math.max(0,(abs(vertices.getX(i))-.72)/.17)
 vertices.setY(i,vertices.getY(i)+u*u*.096)
 vertices.setZ(i,vertices.getZ(i)*Math.sqrt(Math.max(.03,1-u*u)))
}
geo.computeVertexNormals()
mesh(deck,geo,0x492f25,0,0,0)
let top=mesh(deck,geo,0x372629,0,.018,0)
for(const u of [-.64,.64])mesh(deck,new T.BoxGeometry(.047,.007,.30),0xe79141,u,.037,0)
const thighs=[]
for(let i of [-1,1]){
 let boot=group(deck,i*.335,.033);boot.rotation.y=-.24-i*.19
 oval(boot,black,0,.055,-.035,.094,.069,.17)
 oval(boot,0x654835,0,.022,-.035,.095,.024,.175)
 for(let j=0;j<3;j++)oval(boot,0x484042,0,.088+j*.025,-.095+j*.029,.094,.027,.033)
 let foot=[i*.335,.16,0],knee=[i*.36-.081,.44,-.19-i*.045],hip=[i*.105,.64,.09]
 limb(stance,pants,foot,knee,.101,.111);const thigh=limb(stance,pants,knee,hip,.116,.142)
 thighs.push({thigh,knee:new T.Vector3(...knee),hip:new T.Vector3(...hip),length:thigh.geometry.parameters.height})
 oval(stance,pants,...knee,.12,.118,.124)
 for(let j=0;j<4;j++)oval(stance,pants,foot[0]-.015*j,.2+.046*j,foot[2]-j*.03,.11,.052,.11).rotation.z=.13*sin(j*4)
}
const pelvis=oval(stance,pants,0,.633,.09,.246,.15,.183)
fabric(body,shirt,[[-.045,.269,.206],[.003,.265,.19],[.03,.252,.18],[.08,.259,.179],[.115,.236,.16],[.15,.244,.17],[.22,.226,.17],[.31,.239,.161],[.39,.258,.155],[.446,.238,.132],[.5,.13,.107],[.52,.094,.094]])
let arms=[]
for(let i of [-1,1]){
 let arm=group(body,i*.2,.39,0);arms.push(arm)
 limb(arm,shirt,[0,0,0],[i*.238,-.13,.027],.112,.097)
 oval(arm,shirt,0,0,0,.1,.105,.112)
 limb(arm,black,[i*.195,-.104,.027],[i*.29,-.16,.037],.077,.066)
 limb(arm,0x925339,[i*.29,-.16,.037],[i*.505,-.145,-.091],.061,.036)
 oval(arm,black,i*.525,-.145,-.123,.05,.047,.094).rotation.y=-i*.68
}
const rearArm=arms[0]
const rearArmRest=rearArm.children.map(part=>({
 position:part.position.clone(),rotation:part.quaternion.clone(),scale:part.scale.clone()
}))
const grabTarget=new T.Vector3()
const grabWrist=new T.Vector3()
const grabElbow=new T.Vector3()
const grabDirection=new T.Vector3()
const sleeveEnd=new T.Vector3()
const armUp=new T.Vector3(0,1,0)
const shoulder=new T.Vector3()
const rearElbow=new T.Vector3(-.29,-.16,.037)
const rearWrist=new T.Vector3(-.505,-.145,-.091)
const rearGlove=new T.Vector3(-.525,-.145,-.123)

function poseTailGrab(amount){
 if(amount===0){
   for(const [index,rest] of rearArmRest.entries()){
     const part=rearArm.children[index]
     part.position.copy(rest.position)
     part.quaternion.copy(rest.rotation)
     part.scale.copy(rest.scale)
   }
   return
 }
 // Solve in shoulder space so the glove follows the tail throughout the spin.
 grabTarget.set(-.82,.102,-.045)
 rearArm.worldToLocal(deck.localToWorld(grabTarget))
 grabWrist.copy(rearWrist).lerp(grabTarget,amount)
 grabElbow.copy(rearElbow).lerp(grabTarget,amount*.52)
 grabElbow.z-=.09*amount
 const sleeve=rearArm.children[0]
 const cuff=rearArm.children[2]
 const forearm=rearArm.children[3]
 const glove=rearArm.children[4]
 sleeveEnd.set(-.238,-.13,.027).lerp(grabElbow,amount*.82)
 aimLimb(sleeve,shoulder,sleeveEnd,Math.hypot(.238,.13,.027))
 cuff.position.copy(rearArmRest[2].position).lerp(grabElbow,amount)
 aimLimb(forearm,grabElbow,grabWrist,rearElbow.distanceTo(rearWrist))
 glove.position.copy(rearGlove).lerp(grabTarget,amount)
}
function aimLimb(part,start,end,restLength){
 grabDirection.subVectors(end,start)
 part.position.copy(start).lerp(end,.5)
 part.scale.y=grabDirection.length()/restLength
 part.quaternion.setFromUnitVectors(armUp,grabDirection.normalize())
}
let head=group(body,0,.535,-.018)
oval(head,0x683b27,0,.08,0,.099,.157,.114)
oval(head,black,0,.108,.029,.111,.119,.108)
// Layered black desert wrap and narrow, tinted eye protection.
oval(head,0x141417,0,.164,.008,.129,.117,.147).name='helmet'
fabric(head,0x18181c,[[-.095,.161,.172],[-.064,.157,.159],[-.012,.134,.143],[.031,.124,.146],[.073,.122,.153],[.101,.115,.151]],.004)
for(let i=0;i<4;i++){
 const fold=oval(head,i%2?0x222126:0x111115,0,.144+i*.027,.006,.132-i*.004,.032,.152-i*.004)
 fold.rotation.z=.10*sin(i*3)
}
const lens=oval(head,0x493128,0,.119,-.109,.11,.032,.048)
lens.material.roughness=.16
lens.material.metalness=.65
oval(head,0x17171a,0,-.066,.025,.177,.055,.19).rotation.z=.14
rider.traverse(m=>m.castShadow=true)
// Soft airborne sand and the groove left in the slope
let tex=document.createElement('canvas');tex.width=tex.height=128
let ctx=tex.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64)
grad.addColorStop(0,'white');grad.addColorStop(.48,'#ffffff62');grad.addColorStop(1,'#ffffff00')
ctx.fillStyle=grad;ctx.fillRect(0,0,128,128)
let puff=new T.CanvasTexture(tex),dust=[],tracks=[],idx=0
for(let j=0;j<96;j++){
 const a=new T.Object3D()
 a.material={opacity:0};a.visible=false;dust.push(a)
 const m=new T.Object3D()
 m.visible=false;tracks.push(m)
}
const updateTrails=trails(scene,dust,tracks,puff)
let step=0
function spray(dt,land){
 if(!h){
 if(d-step>.2){
 for(const lane of driving?[-1,1]:[0]){
 step=d
 let m=tracks[idx++%tracks.length];m.visible=true;m.scale.y=Math.max(1,speed*dt*1.7)
 const tx=x+lane*Math.cos(boardYaw),td=d+lane*Math.sin(boardYaw)
 m.position.set(tx,height(tx,td)+.039,-td);m.rotation.set(rider.rotation.x-Math.PI/2,0,rider.rotation.z,'ZXY')
 }
 }
 for(let j=0;j<(land?42:Math.ceil(dt*94));j++){
 let a=dust.find(a=>!a.visible);if(!a)break
 a.visible=true;a.age=0;a.life=.36+random()*.54
 a.position.copy(rider.position);a.position.x+=driving?(j%2?1:-1):random()-.5;a.position.z+=driving?.82:.22
 a.vx=(random()-.5)*(land?7:2)-v*.4;a.vy=random()*(land?4:2.1)
 a.strength=land?.74:.36+abs(v)*.024
 }}
 for(let a of dust)if(a.visible){
 a.age+=dt;let f=a.age/a.life
 a.position.x+=a.vx*dt;a.position.y+=a.vy*dt;a.position.z+=dt*1.2
 a.scale.setScalar(.29+f*2.1);a.material.opacity=a.strength*(1-f)**2
 if(f>=1)a.visible=false
 }}
let x=0,d=0,v=0,h=0,vy=0,speed=0,t=0,state='home'
let rocks=[],keys={},touch=0
for(let j=0;j<216;j++){
 let rock=new T.Group()
 for(let k=0;k<3;k++){
 const radius=k===1?1.08:.65+rand()*.25
 const part=group(rock,(k-1)*.76,k===1?.15:-.06,(rand()-.5)*.3)
 part.scale.setScalar(radius)
 part.rotation.y=rand()*3
 }
 rocks.push(rock)
}
let pace=0,vertical=0,airY=0,lean=0,boardYaw=0
const line=group(scene)
finishFlags(line,height,finish)
const car=createBuggy(scene)
let driving=false,gas=false,braking=false
const held=new Map()
const boards=new Map()
let scoreKey='dune-drift-scores-v1'
let historyScores=[],persistent=true
function loadScores(){
 scoreKey=driving?'dune-drift-buggy-v1':'dune-drift-scores-v1'
 if(boards.has(scoreKey)){historyScores=boards.get(scoreKey);return}
 historyScores=[]
 try {
 const saved=JSON.parse(localStorage.getItem(scoreKey)||'[]')
 if(Array.isArray(saved))historyScores=saved.filter(Number.isSafeInteger)
}catch{persistent=false}
boards.set(scoreKey,historyScores)
}
loadScores()
let run,air,summary,adTime=0,crashedRock
const names=['Amber Ridge','Copper Pass','Sunfall Crest','Red Basin','Mirage Ridge']
const hillName=()=>hill===0?'SILK VALLEY':hill===6?'RAZOR CREST':names[(hill-1)%names.length].toUpperCase()
const difficulty=()=>hill===0?-.4:1-Math.exp(-(hill-1)*.19)
function layout(){
 // Reproducible positions for retries. Reserve a winding, rock-free line.
 let seed=hill*1871+153
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 const level=difficulty()
 const count=96+Math.floor(120*level)
 const route=z=>(9+level*5)*sin((z-summit)*.019+hill*.92)
 rocks.forEach((a,i)=>{
   a.active=i<count
   a.visible=a.active
   if(!a.active)return
   const size=1.55+random()*1.52+.23*level
   let z,X
   for(let attempt=0;attempt<150;attempt++){
     z=summit+36+random()*(lengthM-90)
     // Eroded outcrops occasionally form pairs on the same side of the line.
     if(i%4===3 && attempt<5 && rocks[i-1].active){
       const prev=rocks[i-1].position
       z=-prev.z+9+random()*7
       X=prev.x+(random()-.5)*18
       if(z>finish-54 || abs(X)>32)continue
     }else X=(random()-.5)*(61-9*level)
     if(abs(X-route(z))<size*1.54+4.2-level*2)continue
     if(rocks.slice(0,i).some(b=>b.active && Math.hypot(X-b.position.x,z+b.position.z)<11-2*level))continue
     place(a,X,z,size)
     return
   }
   a.active=a.visible=false
 })
}
function scoreLanding(){
 const bonus=air.time>=.65 && air.peak>=.45 ? 5*Math.round((air.time*35+Math.min(air.peak,12)*9)/5):0
 run.best=Math.max(run.best,air.time)
 run.jumps+=Number(bonus>0)
 run.bonus+=bonus
 run.spins+=air.spins
 const extra=career.landing(air.spins,combo+bonus)
 run.chainPoints=(run.chainPoints||0)+extra
 combo+=extra
 points+=combo+bonus
 $('#banner').textContent=combo+bonus ? (extra?'COMBO':combo?'LANDED':'AIRTIME')+'   +'+(combo+bonus)+(driving?'':gear.earn(combo+bonus)):''
}
function saveScore(key,scores){
 scores.push(points)
 try{localStorage.setItem(key,JSON.stringify(scores))}catch{persistent=false}
}
function finishRun(){
 saveScore(scoreKey,historyScores)
 const ranks=historyScores.map((score,i)=>({score,id:i+1})).sort((a,b)=>b.score-a.score||b.id-a.id)
 const rank=1+ranks.filter(r=>r.score>points).length
 const rows=ranks.slice(0,3).map((r,i)=>{
   const n=ranks.findIndex(a=>a.score===r.score)+1
   const current=r.id===historyScores.length
   return '<div class="entry '+(current?'current':'')+'"><span>#'+n+' &nbsp; '+(current?'This run':'Run '+r.id)+'</span><b>'+r.score+' pts</b></div>'
 }).join('')
 summary=`<div class="label">HILL ${hill-firstHill+1} COMPLETE · ${hillName()}</div>
 <div class="total">${points} PTS</div>
 <div class="entry"><span>${run.jumps} scoring jump${run.jumps===1?'':'s'}</span><b>+${run.bonus}</b></div>
 ${driving?'<div class="entry">Dune Buggy</div>':'<div class="entry"><span>'+run.spins+' spin'+(run.spins===1?'':'s')+'</span><b>+'+run.spins*180+'</b></div>'}
 ${run.chainPoints?'<div class="entry"><span>Combo bonus</span><b>+'+run.chainPoints+'</b></div>':''}
 <div class="detail">Best airtime ${run.best.toFixed(2)} s &nbsp; · &nbsp; Time ${run.time.toFixed(2)} s</div>
 <div class="label board">${persistent?'LOCAL':'SESSION'} LEADERBOARD</div>
 <div class="rank">#${rank} of ${ranks.length} ${ranks.length===1?'run':'runs'}</div>${rows}
`
 menu('end',historyScores)
}
let trick='',timer=0,points=0,combo=0,landTime=0
const spinDuration=.9
// Check the upcoming landing surface before committing to a full rotation.
function roomToSpin(){
 if(!h)return false
 let X=x,D=d,Y=airY,V=v,S=speed,W=vertical
 const dt=1/120
 for(let time=0;time<spinDuration+.025;time+=dt){
  X+=V*dt;D+=S*dt
  const drag=.0044*Math.hypot(W,S,V)
  S*=1-drag*dt;V*=1-drag*dt
  W-=(9.81+drag*W)*dt;Y+=W*dt
  if(D>=finish||Y<=height(X,D))return false
 }
 return true
}
function stunt(direction){
 if(driving||state!=='play'||d>=finish||!h||trick)return
 if(!roomToSpin())return
 trick=direction;timer=0;$('#banner').textContent=direction>0?'LEFT 360':'RIGHT 360'
}
function place(a,X,z,size){
a.visible=true;a.hit=false
a.position.set(X,height(X,z),-z)
const pitch=Math.atan((height(X,z+1)-height(X,z-1))*.5)
a.rotation.x=pitch
a.scale.set(size,size*1.23,size)
a.radius=1.54*size+.18
a.depth=size*Math.cos(pitch)+.34
a.clearance=1.2*size/Math.cos(pitch)
}
function reset(){
 career?.start(hill,driving)
 if(loadedHill!==hill){
   // Reshape only the riding surface between stages, preserving the valley.
   for(let i=0;i<pos.count;i++){
     const X=pos.getX(i),D=-pos.getZ(i)
     if(D>summit && D<finish && abs(X)<140){
       pos.setY(i,height(X,D)+T.MathUtils.smoothstep(abs(X),50,480)*(22*sin(X*.005+D*.015+1.25*sin(X*.006))+6*cos(D*.025-X*.007)+3*sin(X*.029+D*.016)-190))
     }
   }
   pos.needsUpdate=true
   terrain.computeVertexNormals()
   details.refresh()
   loadedHill=hill
 }
run={best:0,jumps:0,bonus:0,spins:0,time:0};summary=""
vertical=airY=lean=boardYaw=t=x=v=h=vy=speed=pace=0;d=summit;layout();crashedRock=null;keys={};touch=0;[...dust,...tracks].forEach(a=>a.visible=false);landTime=-2;points=0;combo=0;step=summit;trick="";$("#banner").textContent="";pivot.rotation.set(0,0,0)
}
reset()
const start=$('#start'),help=$('#help'),info=$('#info'),pause=$('#pause')
const home=$('#home'),restart=$('#restart')
function menu(mode,scores){
 career?.menu(mode)
 const chart=$('#run-chart')
 chart.hidden=!scores
 chart.innerHTML=scores?scoreChart(scores):''
 $('#multi').hidden=mode!=='home'
 held.clear()
 $('#reflectionSetting').hidden=mode!=='home'&&mode!=='pause'
 $('#picker').hidden=mode!=='home'||driving
 $('#modes').hidden=mode!=='home'
 $('#pedals').hidden=mode!=='play'||!driving
 $('#boardMode').setAttribute('aria-pressed',String(!driving))
 $('#carMode').setAttribute('aria-pressed',String(driving))
 state=mode
 const play=mode==='play',panel=['end','crash','ad','result'].includes(mode)
 if(!play){keys={};touch=0}
 $('#banner').hidden=!play
 $('main').hidden=$('.shade').hidden=play
 pause.hidden=!play
 $('#sound').style.marginLeft=play?'0':'auto'
 $('main').classList.toggle('results',panel)
 $('h1').hidden=mode==='help'||panel
 info.hidden=play||mode==='home'
 $('#location').textContent=driving?'DUNE BUGGY':hillName()
 restart.hidden=!['crash','ad','pause','end'].includes(mode)
 home.hidden=restart.hidden
 start.hidden=mode==='ad'
 help.hidden=mode!=='home'&&mode!=='help'
 restart.textContent='RESTART HILL'
 start.firstChild.textContent=mode==='crash'?'RESUME · WATCH AD':mode==='end'?'NEXT HILL':mode==='pause'?'RESUME':'START RUN'
 if(mode==='crash'){
   info.innerHTML=`<div class="label">HILL ${hill-firstHill+1} · ${hillName()}</div>
   <div class="total">ROCK HIT</div><div class="rank">${Math.floor(d-summit)} m · ${points} pts</div>
   <div class="detail">Watch a 6-second ad to keep your score and continue past the rock.</div>`
 }else if(mode==='ad'){
   info.innerHTML=`<div class="label">ADVERTISEMENT · 6 SECONDS</div>
    <div class="promo">
     <svg viewBox="0 0 900 600" role="img" aria-label="sapian.io">
      <path d="M438 153L447 156L429 225L507 303H493L426 235L408 303H397Z"/>
      <text x="450" y="425" text-anchor="middle" textLength="193" lengthAdjust="spacingAndGlyphs">sapian.io</text>
     </svg>
    </div>
    <div id="count" class="rank">Resuming in 6 s</div><progress id="elapsed" max="6" value="0"></progress>`
 }else {
info.innerHTML=mode==='help'?'<b>HOW TO PLAY</b><br>Steer with A / D or ← / →<br>Jump with Space or ride off bumps<br>Bank points by landing jumps and spins<br>Use the board arrows to browse and buy<br>Spending keeps your score and board XP<br>500 XP for level 2 · 1500 XP for level 3<br>Carve improves steering, Glide reduces drag<br>Air increases jump height<br>Touch either side to steer<br>Tap the center to jump<br>Airborne · Tap either side for a 360<br>← or Z spins left · → or X spins right<br>Tap the center in the air to spin left<br>Dodge the rocks. Each hill is 1800 m.':mode==='pause'?'Run paused':summary
 }
if(driving&&mode==='help')info.innerHTML='<b>DUNE BUGGY</b><br>Steer with A / D or ← / →<br>Accelerate with W or ↑<br>Brake with S, ↓ or Space<br>On touchscreens, use the four pedals.<br>Ride over bumps for airtime points.<br>Dodge rocks and pass the flags.'
help.lastChild.textContent=mode==='home'?'HOW TO PLAY':mode==='help'?'BACK':'RESTART'
$('#best').textContent='BEST  '+historyScores.reduce((a,b)=>Math.max(a,b),0)+' PTS'
if(mode==='pause' && race.active){restart.hidden=true;info.textContent='Paused · Other racers are still moving'}
if(!play)$('#stats').textContent=''
}
menu('home')
function selectMode(value){
 driving=value;loadScores();reset();menu('home')
}
$('#boardMode').onclick=()=>selectMode(false)
$('#carMode').onclick=()=>selectMode(true)
for(const button of document.querySelectorAll('#pedals button')){
 button.onpointerdown=e=>{
   button.setPointerCapture(e.pointerId)
   held.set(e.pointerId,button.dataset.key)
 }
 button.onlostpointercapture=e=>held.delete(e.pointerId)
}
function pressed(...codes){return codes.some(c=>keys[c]||Array.from(held.values()).includes(c))}
function nextHill(){
 hill++;reset();menu('play')
}
function resumeRide(){
 // Rejoin just beyond the impact in a clear gap at a controllable speed.
 d=-crashedRock.position.z+crashedRock.depth+1.5
 x=crashedRock.position.x
 crashedRock.hit=true
 h=vy=vertical=v=lean=boardYaw=combo=0
 speed=8;pace=Math.hypot(speed,groundSpeed())
 trick='';pivot.rotation.set(0,0,0);landTime=t-1
 dust.forEach(a=>a.visible=false)
 $('#banner').textContent=''
 menu('play')
}
start.onclick=()=>{
 if(state==='home'||state==='help'){hills.showModal();return}
 start.blur()
 if(state==='crash'){adTime=0;menu('ad');return}
 if(state==='ad')return
 if(state==='end'){nextHill();return}
 if(state!=='pause')reset()
 menu('play')
}
restart.onclick=()=>{if(race.active)return;restart.blur();reset();menu('play')}
home.onclick=()=>{race.leave();home.blur();firstHill=hill=selected;reset();menu('home')}
help.onclick=()=>{menu(state==='help'?'home':'help');help.blur()}
pause.onclick=()=>menu('pause')
$('#full').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()
let audio,gain,motor,engineGain
$('#sound').onclick=()=>{
if(!audio){
audio=new AudioContext;
motor=audio.createOscillator();motor.type='triangle';engineGain=audio.createGain();engineGain.gain.value=0
motor.connect(engineGain);engineGain.connect(audio.destination);motor.start()
gain=audio.createGain();let buf=audio.createBuffer(1,44100*3,44100),data=buf.getChannelData(0)
for(let i=1;i<data.length;i++)data[i]=.95*data[i-1]+.05*(random()-.5)
let node=audio.createBufferSource();node.buffer=buf;node.loop=true;node.connect(gain);gain.connect(audio.destination);node.start()
}else audio.state==='running'?audio.suspend():audio.resume()
audio.onstatechange=()=>$('#wave').setAttribute('d',audio.state==='running'?'M16 8Q20 12 16 16M19 5Q26 12 19 19':'M16 9L22 15M22 9L16 15')
audio.onstatechange()
}
function launch(boost){if(!h&&d<finish&&state==="play"){air={time:0,peak:0,spins:0};vy=boost;vertical=vy+groundSpeed();airY=height(x,d);h=.001;combo=0;$("#banner").textContent=""}}
function jump(){if(!driving)launch(6.5*(1+gear.bonus(2)))}
onkeydown=e=>{
if($('#garage')?.open||state==='result'||hills.open||$('#lobby').open||e.target.tagName==='SELECT'||$('#splash'))return
keys[e.code]=true
if(e.repeat)return
if(e.code==='ArrowLeft'||e.code==='KeyZ')stunt(1)
if(e.code==='ArrowRight'||e.code==='KeyX')stunt(-1)
if(e.code==='Space'){e.preventDefault();if(state==='play')jump();else start.click()}
if(e.code==='Escape'||e.code==='KeyP'){if(state==='play')menu('pause');else if(state==='pause')menu('play')}
}
onkeyup=e=>keys[e.code]=false
onblur=()=>{keys={};touch=0;if(state==='play')menu('pause')}
onpointerdown=e=>{
 if(state!=='play'||e.target.closest('button'))return
 const offset=e.clientX/innerWidth-.5
 const center=abs(offset)<.15
 touch=center?0:Math.sign(offset)
 if(driving)return
 if(h)stunt(center||offset<0?1:-1)
 else if(center)jump()
}
onpointerup=onpointercancel=()=>touch=0
// Positive local X is the nose. Yaw the entire stance so both bindings follow it.
stance.rotation.y=Math.PI/2
const spinAxis=new T.Vector3(),inversePose=new T.Quaternion()
let intro=1
wardrobe(rider,deck)
const gear=quiver(deck)
const hills=$('#hills')
$('#backHill').onclick=()=>hills.close()
for(const button of hills.querySelectorAll('button[value]')){
 button.onclick=()=>{
   hills.close()
   selected=firstHill=hill=Number(button.value)
   reset()
   menu('play')
 }
}
// Standing pose shares the racing outfit and equipped deck materials.
const lookout=group(scene,0,height(0,finish+7),-finish-7)
lookout.rotation.y=Math.PI+.38
const torso=body.clone()
lookout.add(torso)
torso.position.set(-.04,.84,0)
torso.rotation.z=.18
torso.children[body.children.indexOf(head)].rotation.set(.35,.35,0,'YXZ')
torso.children[body.children.indexOf(arms[0])].rotation.z=-.7
torso.children[body.children.indexOf(arms[1])].rotation.z=-1.18
oval(lookout,pants,-.04,.82,0,.236,.15,.17)
for(const i of [-1,1]){
 const boot=deck.children[i<0?4:5].clone()
 boot.position.set(i*.205,0,i*.068)
 lookout.add(boot)
 const ankle=[i*.205,.1,i*.068],knee=[i*.17,.47,i*.068-.05]
 limb(lookout,pants,ankle,knee,.097,.114)
 oval(lookout,pants,...knee,.115,.115,.115)
 limb(lookout,pants,knee,[i*.105-.04,.82,0],.114,.136)
}
const prop=group(lookout,-.63,.88,-.14)
prop.rotation.set(Math.PI*.49,0,Math.PI*.53,'ZYX')
for(const part of deck.children.slice(0,4))prop.add(part.clone())
lookout.traverse(m=>m.castShadow=true)

const updateRocks=obstacles(scene,rocks,projected(new T.MeshStandardMaterial(),false,noise))
const terrainLOD=tileDune(sand,scene)
const details=desert(scene,terrain,summit,finish)
const mirrors=reflections(R,scene,sky,terrain,blocks,rocks,line,sun,
 [...car.reflective,lens.material,deck.children[0].material,deck.children[1].material])
const cinema=pipeline(R,cam,scene,mirrors)
const skyTexture=uniforms.sky.value
if(skyTexture.image?.complete)lightProbe(R,scene,sky)
else T.DefaultLoadingManager.onLoad=()=>{T.DefaultLoadingManager.onLoad=undefined;lightProbe(R,scene,sky)}
let shadowFrame=0,idle=0,lastView
function renderView(dt){
 cinema(dt,state==='play',display.quality,quality=>{
   if(quality<.7)R.shadowMap.needsUpdate=++shadowFrame%2===0||state!=='play'
   R.shadowMap.autoUpdate=quality>=.7
   mat.userData.detail.value=quality
   const focus=lookout.visible?finish:d
   terrainLOD(focus,quality)
   details(focus,quality,cam,dt,state==='play')
   updateRocks(focus,cam)
   updateTrails(cam)
   return mirrors.update(rider.position,hill,dt,quality,state==='play')
 })
}
const race=multiplayer({scene,cam,rider,deck,gear,car:car.root,height,summit,
 read:()=>({car:driving,d:d-summit,x,h,speed:state==='play'?speed:0,side:state==='play'?v:0,yaw:boardYaw,spin:trick?trick*2*Math.PI*timer/spinDuration:0}),
 begin:(vehicle,lane)=>{driving=vehicle;loadScores();firstHill=hill=1;reset();x=lane;menu('play')},
 quit:()=>home.click()
})
const studio=studioModel({lookout,deck,group,mesh,oval})
career=garage({studio,scene,rider,car:car.root,deck,lookout,gear,terrain:mat,sky:uniforms,
 refresh:()=>{idle=0},getMode:()=>driving,
 startRun:(course,vehicle)=>{
   selected=firstHill=hill=course
   driving=vehicle
   loadScores()
   reset()
   menu('play')
 }
})
career.menu(state)
let clock=new T.Clock
function tangents(){
 return [height(x,d+.5)-height(x,d-.5),height(x+.5,d)-height(x-.5,d)]
}
function groundSpeed(){
 const [slope,cross]=tangents()
 return slope*speed+cross*v
}
document.addEventListener("visibilitychange",()=>clock.getDelta())
function draw(){
 requestAnimationFrame(draw)
 const elapsed=clock.getDelta()
 // Keep substeps at 120 Hz even on slower machines. Bound catch-up after stalls.
 let dt=Math.min(.2,elapsed),land=false
 const stationary=state==='home'||state==='help'||state==='pause'
 const view=stationary?state+hill+driving+$('#reflections').value+$('#picker b').textContent:null
 if(!stationary||view!==lastView||display.dirty||!scene.environment||race.active)idle=0
 lastView=view
 if(stationary && idle++>14 && Math.abs(intro-(state==='pause'?0:1))<.002)return
 display.tick(dt,state==='play')
 braking=driving&&d<finish&&pressed('KeyS','ArrowDown','Space')
 gas=driving&&!braking&&d<finish&&pressed('KeyW','ArrowUp')
 if(state==='ad'&&!document.hidden){
   adTime+=elapsed
   $('#elapsed').value=adTime
   $('#count').textContent='Resuming in '+Math.ceil(6-adTime)+' s'
   if(adTime>=6)resumeRide()
 }
 if(state==='play'){
 let steer=touch||Number(pressed('ArrowRight','KeyD'))-Number(pressed('ArrowLeft','KeyA'))
 // Resolve the short crests even at low render rates.
 const steps=Math.ceil(dt*120)
 for(let part=0;part<steps;part++){
 const delta=dt/steps
 if(d>=finish){
   steer=0
   if(!h){
     // Smooth frictional runout. Preserve the crossing velocity then bleed it off.
     const old=Math.max(.001,Math.hypot(speed,v))
     pace=Math.max(0,old-delta*(5.6+.008*old*old))
     speed*=pace/old;v*=pace/old
     d+=speed*delta;x+=v*delta;t+=delta
     lean*=Math.exp(-4*delta)
     boardYaw+=((driving?0:1.05)*(1-Math.min(1,pace/22))-boardYaw)*(1-Math.exp(-3*delta))
     if(!pace)break
     continue
   }
 }
 const [slope,cross]=tangents()
 if(!h){
 // Integrate speed along the surface, then resolve its world components.
 const target=steer*(driving?.75:.61*(1+gear.bonus(0)))-cross*(driving?.1:.27)-Math.sign(x)*Math.max(0,abs(x)-25)*.22
 const ratio=T.MathUtils.lerp(v/Math.max(speed,.1),target,1-Math.exp(-4*delta))
 const grade=-slope-cross*ratio
 const scale=Math.hypot(1,ratio,grade)
 const acceleration=(braking?-16:gas?7.8:0)+9.81*(grade-.26*Math.hypot(1,ratio))/scale
 pace=Math.max(0,pace+delta*(acceleration-.0044*(driving?1:1-gear.bonus(1))*(1-.18*difficulty())*pace*pace-2.1*ratio*ratio))
 speed=pace/scale
 v=ratio*speed
 // Leave the slope when the lip bends away faster than free fall.
 if(lip(x,d)>.22 && t-landTime>.3){
 const curvature=height(x+ratio,d+1)+height(x-ratio,d-1)-2*height(x,d)
 if(curvature*speed*speed < -9.81 && grade<1.015)launch(Math.min(.82,speed*.04))
 }
 }else{
 // Limited aerial control keeps most of the takeoff momentum.
 v+=((driving?0:steer*3.8)-v*.12)*delta
 }
 d+=delta*speed;x+=delta*v;t+=delta
 if(d>=finish&&!run.time){run.time=t;$('#banner').textContent='FINISH'}
 lean+=(steer-lean)*(1-Math.exp(-5*delta))
 const turn=-Math.atan2(v,speed)*.91-(h&&!driving?steer*.54:0)
 boardYaw+=(turn-boardYaw)*(1-Math.exp(-7*delta))
 if(h){
 const drag=.0044*Math.hypot(vertical,speed,v)
 speed*=1-drag*delta;v*=1-drag*delta
 vertical-=(9.81+drag*vertical)*delta
 airY+=vertical*delta
 h=Math.max(0,airY-height(x,d))
 air.time+=delta;air.peak=Math.max(air.peak,h)
 vy=vertical-groundSpeed()
 if(h && trick){
 timer+=delta
 if(timer>=spinDuration){
   air.spins++;combo+=180;trick='';pivot.rotation.set(0,0,0)
 }
 }
 if(!h){
 pace=Math.hypot(speed,v,vertical)*.99;land=true;landTime=t;scoreLanding();vy=0;trick='';pivot.rotation.set(0,0,0)

 }
 }else if(t-landTime>1.25)$('#banner').textContent=''
 for(const a of rocks){
   if(!a.active||a.hit||abs(a.position.z+d)>a.depth)continue
   const impact=((x-a.position.x)/(a.radius+(driving?.86:0)))**2+((d+a.position.z)/(a.depth+(driving?.88:0)))**2+(h/a.clearance)**2
   if(impact<1){
     career.crash()
     crashedRock=a
     if(race.active)resumeRide();else menu('crash')
     break
   }
 }
 if(state==='crash')break
 }
 if(state==='play') $('#stats').textContent='HILL '+(hill-firstHill+1)+'  ·  '+Math.min(lengthM,Math.floor(d-summit))+' / '+lengthM+' M    ·    '+Math.round((h?Math.hypot(speed,v,vertical):pace)*3.6)+' KM/H    /    '+points+' PTS'
 if(d>=finish&&!h&&!pace){
   if(race.active){
     const key=scoreKey+'-multiplayer'
     if(!boards.has(key)){
       let scores=[]
       try{
         const saved=JSON.parse(localStorage.getItem(key)||'[]')
         if(Array.isArray(saved))scores=saved.filter(Number.isSafeInteger)
       }catch{}
       boards.set(key,scores)
     }
     const scores=boards.get(key)
     saveScore(key,scores)
     summary=`<div class="label">RACE COMPLETE</div><div class="total">${points} PTS</div>`
     menu('result',scores);home.hidden=false
     start.hidden=true;restart.hidden=true
   }else finishRun()
   career.finish({hill,driving,points,run,multi:race.active})
 }
 }
 if(engineGain){
 engineGain.gain.setTargetAtTime(driving&&state==='play'?.062:0,audio.currentTime,.04)
 motor.frequency.setTargetAtTime(39+pace*1.9+(gas?26:0),audio.currentTime,.09)
 }
 if(gain)gain.gain.value=state==='play'?.18+speed*.023:.08

 let y=height(x,d),pitch=height(x,d+.5)-height(x,d-.5),roll=height(x+.5,d)-height(x-.5,d)
 rider.position.set(x,y+h+.032,-d)
 // Local X runs along the board, while the shoulders turn across the bindings.
 const airborne=Math.min(1,h)
 const compression=Math.max(0,1-(t-landTime)*3.6)
 rider.rotation.set(Math.atan(pitch)*(1-airborne*.6),boardYaw,Math.atan(roll/Math.hypot(1,pitch)),'XZY')
 // Rotate around vertical independently of the dune pitch. Ramp up and
 // unwind briefly, carrying steady angular speed through most of the turn.
 const u=trick?timer/spinDuration:0
 const ramp=.16
 const progress=(u<ramp?u*u/(2*ramp):u>1-ramp?1-ramp-(1-u)**2/(2*ramp):u-ramp/2)/(1-ramp)
 if(trick){
   spinAxis.set(0,1,0).applyQuaternion(inversePose.copy(rider.quaternion).invert())
   pivot.quaternion.setFromAxisAngle(spinAxis,trick*2*Math.PI*progress)
 }
 const tuck=sin(Math.PI*u)
 const grab=T.MathUtils.smoothstep(u,0,.28)*(1-T.MathUtils.smoothstep(u,.72,1))
 // Keep the waistband anchored to the torso and bend from the knees.
 body.position.set(-.055*grab,.64-.15*grab,.09-.07*grab)
 pelvis.position.copy(body.position)
 pelvis.position.y-=.007
 for(const {thigh,knee,hip,length} of thighs){
   hip.set(Math.sign(hip.x)*.105,0,0).add(body.position)
   aimLimb(thigh,knee,hip,length)
 }
 body.rotation.set(-.32-.25*airborne-.16*compression+.31*grab,-.48-.13*lean+(trick||0)*.21*sin(2*Math.PI*u),(-lean*.16-.54*Math.atan(pitch))*(1-grab)+.58*grab,'YXZ')
 head.rotation.set(.16,-1.08,-.04,'YXZ')
 arms[0].rotation.z=-.17+v*.023+.5*tuck;arms[1].rotation.z=-.29+v*.03-.5*tuck
 stance.scale.y=1-.13*airborne-.09*compression-.045*abs(lean)
 poseTailGrab(grab)
 rider.visible=!driving
 car.root.visible=driving
 if(driving){
   car.root.position.copy(rider.position)
   car.root.rotation.set(Math.atan(pitch)*(1-airborne*.58),boardYaw,Math.atan(roll/Math.hypot(1,pitch)),'XZY')
   car.pose(state==='play'?dt:0,pace,lean,airborne,compression,braking,t,height)
 }
 line.visible=!studio.model.visible
 sun.target.position.copy(rider.position);sun.position.copy(rider.position).add(new T.Vector3(-9,6,-11))
 if(state==='play'&&(!driving||pace>.3||land))spray(dt,land)
 if(d>=finish&&pace<1)dust.forEach(a=>a.visible=false)
 // Rear chase view. Follow the rider's translation, independent of trick rotation.
 intro+=((state==='home'||state==='help'?1:0)-intro)*(1-Math.exp(-5*dt))
 const runout=T.MathUtils.smoothstep(d,finish-24,finish)
 const back=(driving?5.15:3.38)+Math.max(0,1-cam.aspect)*.9
 const side=(driving?1.7:1.18)-.045*v
 const lift=Math.max((driving?7.85-3.65*runout:5.52-2.4*runout),height(x+side,d-back)-y+1.12)
 cam.position.set(x+side,y+lift+h*.85,-d+back)
 const framing=run.time?T.MathUtils.smoothstep(t-run.time,.6,3.7)*Math.min(.5,cam.aspect*.31):0
 const yaw=Math.atan2(side,back)+framing+intro*Math.min(.38,cam.aspect*.215)
 const gaze=Math.atan2(lift-(driving?.85:.63),Math.hypot(back,side))-.347
 cam.rotation.set(-gaze,yaw,-.019*lean,'YXZ')
 lookout.visible=state==='home'||state==='help'
 uniforms.lookoutYaw.value=lookout.visible?2.39:0
 if(lookout.visible){
   rider.visible=car.root.visible=false
   sun.target.position.copy(lookout.position)
   sun.position.copy(lookout.position).add(studio.model.visible?new T.Vector3(7,6,-4):new T.Vector3(9,7,5))
   const editing=studio.model.visible
   const distance=editing?(cam.aspect<.85?Math.max(2.35,1.42/cam.aspect):1.94):cam.aspect<.85?3.7:2.58
   cam.position.copy(lookout.position).add(new T.Vector3(distance*.67,1.16,-distance*.74))
   cam.lookAt(lookout.position.clone().add(new T.Vector3(editing?0:.28,.94,0)))
   cam.rotateY(Math.atan((editing?(cam.aspect<.85?.357:.30):cam.aspect<.85?.49:.255)*cam.aspect))
 }
 uniforms.aspect.value=cam.aspect
 race.draw(dt)
 if(state==='play'&&!race.active)career.record(t,driving?car.root:rider,driving)
 renderView(dt)
 career.capture(R.domElement)
}
draw()

