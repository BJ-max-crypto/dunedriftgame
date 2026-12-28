import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Opponents move as a unit. Bake their local transforms once per vehicle,
// reusing the player's PBR materials and geometry buffers across the room.
const templates=new WeakMap()
export function opponent(source,deck){
 if(!templates.has(source)){
   source.updateMatrixWorld(true)
   const inverse=source.matrixWorld.clone().invert()
   const groups=new Map(),model=new T.Group()
   source.traverse(m=>{
     if(!m.isMesh)return
     const geom=m.geometry,p=geom.parameters
     const transform=inverse.clone().multiply(m.matrixWorld)
     let shape=geom
     if(geom.type==='SphereGeometry')shape=new T.SphereGeometry(p.radius,12,8)
     if(geom.type==='CylinderGeometry')shape=new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,Math.min(16,p.radialSegments))
     if(!groups.has(m.material))groups.set(m.material,[])
     const parts=groups.get(m.material)
     const instance=new T.Matrix4()
     for(let i=0;i<(m.isInstancedMesh?m.count:1);i++){
       const g=shape.index?shape.toNonIndexed():shape.clone()
       if(m.isInstancedMesh)m.getMatrixAt(i,instance)
       g.applyMatrix4(transform.clone().multiply(instance))
       if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2))
       parts.push(g)
     }
   })
   for(const [material,parts] of groups){
     const mesh=new T.Mesh(mergeGeometries(parts),material)
     if(material===deck.children[1].material)mesh.name='paint'
     mesh.castShadow=mesh.receiveShadow=true
     model.add(mesh)
   }
   templates.set(source,model)
 }
 return templates.get(source).clone()
}
