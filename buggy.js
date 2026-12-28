import {finishMaterial} from './pbr.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

export function createBuggy(scene){
 const root=new T.Group(),frame=new T.Group()
 scene.add(root);root.add(frame)
 const material=(color,metalness=0,roughness=.45)=>new T.MeshStandardMaterial({color,metalness,roughness})
 const paint=material(0xf55b12,.44,.28),metal=material(0x302d30,.74,.39),rubber=material(0x1b1819,0,.94)
 const chrome=material(0xb7b0a6,.82,.21),stripe=material(0xffe4ba),lamp=material(0xb30000)
 lamp.emissive.set(0xff1803)
 finishMaterial(paint,'paint')
 finishMaterial(stripe,'paint')
 finishMaterial(metal,'metal')
 finishMaterial(chrome,'metal')
 chrome.roughness=.45
 finishMaterial(rubber,'rubber')
 function add(parent,g,m,x,y,z){
  const a=new T.Mesh(g,m);parent.add(a);a.position.set(x,y,z);return a
 }
 const box=(m,x,y,z,w,h,l,r=.035)=>add(frame,new RoundedBoxGeometry(w,h,l,2,r),m,x,y,z)
 function tube(a,b,r=.036,m=metal){
  const p=new T.Vector3(...a),q=new T.Vector3(...b)
  const bar=add(frame,new T.CylinderGeometry(r,r,p.distanceTo(q),10),m,...p.clone().lerp(q,.5).toArray())
  bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
 }
 box(metal,0,.49,0,1.43,.23,3.07)
 box(paint,0,.76,0,1.54,.44,2.85,.15)
 box(paint,0,.94,-1.14,1.41,.26,1.08,.12).rotation.x=-.18
 box(rubber,0,1,.05,1.28,.13,1.53)
 box(paint,0,1.79,.05,1.32,.085,1.34)
 box(metal,0,1.8,.05,.34,.09,1.35)
 box(metal,0,.78,1.46,1.49,.31,.15)
 box(metal,0,.44,1.66,1.72,.105,.095)
 for(let i=-3;i<=3;i++)box(chrome,i*.105,.78,1.545,.035,.18,.025)
 for(let s of [-1,1]){
  const x=.68*s
  tube([x,.91,-.98],[x*.9,1.76,-.54])
  tube([x,.91,.77],[x*.9,1.76,.5])
  tube([x*.9,1.76,.5],[x,.85,1.57])
  tube([x*.9,1.76,.5],[-x,.96,.75],.028)
  tube([x,.91,.77],[x,.91,-.98])
  tube([x,.49,1.67],[x,.76,1.42])
  box(rubber,s*.33,1.17,.31,.48,.64,.22,.1)
  box(stripe,s*.23,1.79,.06,.065,.095,1.34)
  box(lamp,s*.555,.814,1.557,.285,.096,.048)
  box(chrome,s*.49,.92,-1.66,.31,.11,.06)
  tube([s*.38,.38,1.27],[s*.38,.4,1.73],.076,chrome)
  tube([s*.38,.4,1.72],[s*.38,.4,1.74],.061,rubber)
 }
 add(frame,new T.SphereGeometry(.178,20,16),stripe,-.33,1.42,.03)
 box(metal,-.33,1.43,-.107,.295,.092,.09)
 tube([-.66,.9,1.28],[-.76,2.6,1.55],.013)
 const flag=box(paint,-.76,2.47,1.78,.028,.24,.47)
 const wheels=[]
 for(const s of [-1,1])for(const z of [-1.13,1.13]){
  const x=s*1.015,hub=new T.Group(),wheel=new T.Group()
  root.add(hub);hub.add(wheel);hub.position.set(x,.46,z)
  const cylinder=(radius,width,offset,m)=>add(wheel,new T.CylinderGeometry(radius,radius,width,32),m,offset,0,0).rotation.z=Math.PI/2
  cylinder(.422,.39,0,rubber);cylinder(.26,.405,0,chrome);cylinder(.205,.418,0,metal);cylinder(.093,.44,0,paint)
  const lugs=new T.InstancedMesh(new T.BoxGeometry(.205,.064,.108),rubber,40)
  const pose=new T.Object3D()
  for(let i=0;i<40;i++){
   const a=i*Math.PI/20
   pose.position.set(i%2?.103:-.103,.422*Math.cos(a),.422*Math.sin(a))
   pose.rotation.set(a,i%2?.27:-.27,0)
   pose.updateMatrix();lugs.setMatrixAt(i,pose.matrix)
  }
  wheel.add(lugs)
  tube([s*.44,.46,z],[x,.41,z],.062)
  tube([s*.69,.95,z],[x,.39,z],.048,chrome)
  wheels.push({hub,wheel,x,z})
 }
 root.traverse(m=>{if(m.isMesh)m.castShadow=m.receiveShadow=true})
 function pose(dt,pace,lean,air,compression,braking,time,height){
  frame.rotation.z=lean*.075
  frame.rotation.x=(braking?-.055:0)-compression*.055
  frame.position.y=-compression*.112
  lamp.emissiveIntensity=braking?4:.7
  flag.rotation.x=.08*Math.sin(time*21)
  root.updateMatrixWorld()
  for(const {hub,wheel,x,z} of wheels){
   const pos=root.localToWorld(new T.Vector3(x,0,z))
   const bump=T.MathUtils.clamp((height(pos.x,-pos.z)-pos.y)*.65,-.135,.135)
   hub.position.y=.455+bump*(1-air)-air*.12
   hub.rotation.y=z<0?-lean*.32:0
   wheel.rotation.x-=dt*pace/.455
  }
 }
 return {root,pose,reflective:[chrome,metal,paint,stripe]}
}
