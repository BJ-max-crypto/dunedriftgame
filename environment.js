import * as T from 'three'

// A tile owns CPU records only. Visible prefixes feed a small number of shared
// draw buffers. Rebuilding the hill never allocates new GPU objects.
const up=new T.Vector3(0,1,0)
const tau=2*Math.PI
function hash(i,j){
 let n=Math.imul(i,374761393)+Math.imul(j,668265263)
 n=Math.imul(n^(n>>>13),1274126177)
 return ((n^(n>>>16))>>>0)/4294967296
}
function noise(x,y){
 const i=Math.floor(x),j=Math.floor(y)
 let u=x-i,v=y-j
 u=u*u*(3-2*u);v=v*v*(3-2*v)
 return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))
}
function tuft(n){
 const verts=[]
 for(let i=0;i<n;i++){
   const a=i*2.39996,r=.4+hash(7,i)*.78,x=Math.cos(a),z=Math.sin(a)
   const w=.09+hash(3,i)*.12
   verts.push(.13*x-w*z,0,.13*z+w*x,.13*x+w*z,0,.13*z-w*x,r*x,1.55-r*.76,r*z)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3))
 g.computeVertexNormals()
 return g
}
function batch(scene,geometry,material,capacity,colors=true){
 const mesh=new T.InstancedMesh(geometry,material,capacity)
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 if(colors)mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage)
 mesh.count=0
 // Manual culling is done before compaction, bounds of a previous frame
 // cannot safely cull a moving batch.
 mesh.frustumCulled=false
 mesh.receiveShadow=true
 scene.add(mesh)
 return mesh
}
function commit(mesh,n){
 mesh.visible=n>0;mesh.count=n
 if(!n)return
 for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
   if(!attr)continue
   attr.clearUpdateRanges()
   attr.addUpdateRange(0,n*attr.itemSize)
   attr.needsUpdate=true
 }
}

// Use the actual triangle diagonal of the dense playable grid rather than
// placing stones on the underlying continuous function between samples.
function sample(vertices,x,d,point,normal){
 const col=Math.floor(x)+130,row=Math.floor(775-d),i=row*261+col
 const u=x+130-col,v=775-d-row
 const a=vertices.getY(i),b=vertices.getY(i+1),c=vertices.getY(i+261),e=vertices.getY(i+262)
 if(u+v<=1){
   point.set(x,a+(b-a)*u+(c-a)*v,-d)
   normal.set(a-b,1,a-c)
 }else{
   point.set(x,e+(c-e)*(1-u)+(b-e)*(1-v),-d)
   normal.set(c-e,1,b-e)
 }
 normal.normalize()
}

export function desert(scene,terrain,summit,finish){
 const straw=new T.MeshStandardMaterial({roughness:.96,metalness:0,side:T.DoubleSide})
 straw.forceSinglePass=true
 const draws=[
   batch(scene,tuft(15),straw,3000),
   batch(scene,tuft(5),straw,1600)
 ]
 const chunks=[],dummy=new T.Object3D(),normal=new T.Vector3(),color=new T.Color()
 const size=20,columns=6,rows=(finish-summit)/size
 const vertices=terrain.attributes.position
 function populate(tile){
   const {x,d}=tile
   let seed=1+Math.floor(hash(x,d)*2147483645)
   const rand=()=> (seed=seed*16807%2147483647)/2147483647
   const bounds=tile.box.makeEmpty()
   for(const set of tile.sets)set.n=0
   for(let i=0;i<750;i++){
     const X=x+size*rand(),D=d+size*rand()
     const shoulder=T.MathUtils.smoothstep(Math.abs(X),26,43)
     // Patches of dry grass follow wind-scoured channels.
     const band=noise(X*.16,D*.13+X*.16)
     const patch=noise(X*.46,D*.37)
     const density=band*.64+patch*.36
     if(rand()>.022+Math.max(0,density-.38)*(2.15+.49*shoulder))continue
     const margin=Math.abs(X)>39
     const plant=Math.abs(X)>7 && noise(X*.13+13,D*.19)>.53 && rand()<(margin?.38:.103)
     if(!plant)continue
     const set=tile.sets[0]
     const r=margin?.23+rand()*.5:.09+rand()*.115
     sample(vertices,X,D,dummy.position,normal)
     dummy.quaternion.setFromUnitVectors(up,normal)
     dummy.rotateY(rand()*tau)
     if(plant){
       dummy.position.addScaledVector(normal,-r*.085)
       dummy.scale.set(r,r*(.72+.69*rand()),r)
       color.setHSL(.078+rand()*.06,.26+rand()*.29,.24+rand()*.25).convertSRGBToLinear()
     }
     bounds.expandByPoint(dummy.position)
     dummy.updateMatrix()
     dummy.matrix.toArray(set.matrices,set.n*16)
     color.toArray(set.colors,set.n*3)
     set.n++
   }
   bounds.expandByScalar(1.4)
   tile.last=-1
 }
 // Lazy creation keeps the initial upload independent of the course length.
 function create(x,d){
   const sets=[0].map(()=>({n:0,matrices:new Float32Array(750*16),colors:new Float32Array(750*3)}))
   return {x,d,sets,box:new T.Box3(),last:-1}
 }
 const frustum=new T.Frustum(),vp=new T.Matrix4(),visible=[],pool=[]
 let detail=1,average=16.67,frames=0
 const counts=new Int32Array(draws.length)
 function update(d,quality,cam,dt,playing){
   if(playing && dt>0){
     average+=.085*(1000*dt-average)
     if(++frames%24===0)detail=T.MathUtils.clamp(detail+(average>19?-.14:average<16.9?.06:0),.42,1)
   }
   cam.updateMatrixWorld()
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   const first=Math.max(0,Math.floor((d-summit-30)/size))
   const last=Math.min(rows-1,Math.floor((d-summit+104)/size))
   let dirty=false
   for(const [id,tile] of chunks.entries()){
     if(tile&&(tile.d<summit+first*size||tile.d>summit+last*size)){
       pool.push(tile);chunks[id]=null;dirty=true
     }
   }
   visible.length=0
   const budget=detail*quality
   for(let row=first;row<=last;row++)for(let col=0;col<columns;col++){
     const id=row*columns+col
     let tile=chunks[id]
     if(!tile){
       const X=col*size-60,D=summit+row*size
       tile=chunks[id]=pool.pop()||create(X,D)
       tile.x=X;tile.d=D;populate(tile)
     }
     const range=tile.box.distanceToPoint(cam.position)
     const fraction=range<96 && frustum.intersectsBox(tile.box)?
       budget*(1-T.MathUtils.smoothstep(range,4,96))**2:0
     const lod=range<16?0:range<43?1:2
     const amount=Math.round(fraction*32)
     const key=amount?amount*3+lod:0
     if(key!==tile.last)dirty=true
     tile.last=key
     if(amount){tile.amount=amount;tile.lod=lod;visible.push(tile)}
   }
   if(!dirty)return
   counts.fill(0)
   for(const tile of visible){
     const set=tile.sets[0],id=tile.lod===0?0:1
     const mesh=draws[id],offset=counts[id]
     const n=Math.min(Math.ceil(set.n*tile.amount/32),mesh.instanceMatrix.count-offset)
     if(n<=0)continue
     mesh.instanceMatrix.array.set(set.matrices.subarray(0,n*16),offset*16)
     mesh.instanceColor.array.set(set.colors.subarray(0,n*3),offset*3)
     counts[id]+=n
   }
   for(let i=0;i<draws.length;i++)commit(draws[i],counts[i])
 }
 update.refresh=()=>{for(const tile of chunks)if(tile)populate(tile)}
 return update
}

// Keep the original collision groups and their seeded transforms. Each of
// the three lobes shares one unit shape across all obstacle clusters.
export function obstacles(scene,rocks,material){
 const meshes=[2,0].map(level=>{
   const g=new T.IcosahedronGeometry(1,level),p=g.attributes.position
   for(let i=0;i<p.count;i++){
     const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
     const r=1+.13*Math.sin(x*6+y*3)+.1*Math.sin(z*9+x*4)+.045*Math.cos(y*23+z)
     p.setXYZ(i,x*r,y*r*.74,z*r)
   }
   g.computeVertexNormals()
   return batch(scene,g,material,rocks.length*3)
 })
 meshes[0].castShadow=true
 const frustum=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere(),color=new T.Color()
 return (d,cam)=>{
   frustum.setFromProjectionMatrix(vp.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse))
   let near=0,far=0
   for(const rock of rocks){
     const gap=-rock.position.z-d
     if(!rock.active||gap< -14||gap>180)continue
     sphere.center.copy(rock.position);sphere.radius=rock.radius*1.45
     if(gap>14&&!frustum.intersectsSphere(sphere))continue
     rock.updateMatrixWorld(true)
     const close=gap<48,mesh=meshes[close?0:1]
     for(const part of rock.children){
       const i=close?near++:far++
       mesh.setMatrixAt(i,part.matrixWorld)
       mesh.setColorAt(i,color.setScalar(.76+.38*hash(Math.floor(rock.position.z),i%3)))
     }
   }
   commit(meshes[0],near);commit(meshes[1],far)
 }
}

export function finishFlags(line,height,finish){
 const material=new T.MeshStandardMaterial({roughness:.85})
 const poles=batch(line,new T.CylinderGeometry(.035,.035,2.6,8),material,25)
 const checks=batch(line,new T.BoxGeometry(.27,.26,.02),material,100)
 const matrix=new T.Matrix4(),color=new T.Color()
 for(let i=0;i<25;i++){
   const x=i*4-48,y=height(x,finish)
   poles.setMatrixAt(i,matrix.makeTranslation(x,y+1.3,-finish))
   poles.setColorAt(i,color.setHex(0x472719))
   for(let k=0;k<4;k++){
     checks.setMatrixAt(4*i+k,matrix.makeTranslation(x+.15+(k%2)*.27,y+2.46-Math.floor(k/2)*.26,-finish))
     checks.setColorAt(4*i+k,color.setHex(k%2?0xfff4d0:0x301c19))
   }
 }
 commit(poles,25);commit(checks,100)
 poles.frustumCulled=checks.frustumCulled=true
}

// The existing particle and track pools still drive every transform.
export function trails(scene,dust,tracks,puff){
 const plane=new T.PlaneGeometry()
 const opacity=new T.InstancedBufferAttribute(new Float32Array(dust.length),1).setUsage(T.DynamicDrawUsage)
 plane.setAttribute('alpha',opacity)
 const cloud=new T.MeshBasicMaterial({color:0xffebca,map:puff,transparent:true,depthWrite:false})
 cloud.onBeforeCompile=s=>{
   s.vertexShader='attribute float alpha; varying float fade;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfade=alpha;')
   s.fragmentShader='varying float fade;\n'+s.fragmentShader.replace('#include <opaque_fragment>','diffuseColor.a*=fade;\n#include <opaque_fragment>')
 }
 const plumes=batch(scene,plane,cloud,dust.length,false)
 const grooves=batch(scene,new T.PlaneGeometry(.43,1.55),new T.MeshBasicMaterial({map:puff,color:0x512f21,transparent:true,opacity:.32,depthWrite:false}),tracks.length,false)
 plumes.renderOrder=2;grooves.renderOrder=1
 const matrix=new T.Matrix4()
 return cam=>{
   let n=0
   for(const a of dust)if(a.visible){
     plumes.setMatrixAt(n,matrix.compose(a.position,cam.quaternion,a.scale))
     opacity.array[n++]=a.material.opacity
   }
   opacity.needsUpdate=true
   commit(plumes,n)
   n=0
   for(const a of tracks)if(a.visible){
     a.updateMatrix()
     grooves.setMatrixAt(n++,a.matrix)
   }
   commit(grooves,n)
 }
}
