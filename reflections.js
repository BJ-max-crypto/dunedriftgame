import * as T from 'three'

// Replace incident radiance only. Three still evaluates the split-sum GGX
// BRDF, Fresnel, metalness, roughness, normal maps and specular occlusion.
const trace=`
uniform samplerCube landscape;
uniform sampler2D historyColor,historyDepth;
uniform mat4 historyVP;
uniform float probeWeight,maxMip,traceWeight;
vec3 localRadiance(vec3 fallback,vec3 dir,float rough){
 float gloss=1.-smoothstep(.44,.8,rough);
 if(gloss<.001)return fallback;
 vec3 result=fallback;
 if(probeWeight>0.){
   vec3 nearby=textureLod(landscape,dir,rough*rough*maxMip).rgb;
   result=mix(result,nearby,probeWeight*gloss);
 }
 if(traceWeight<=0. || rough>.51)return result;
 // Reproject a short world-space ray into the previous completed HDR frame.
 vec3 origin=cameraPosition-vViewPosition*mat3(viewMatrix);
 vec4 start=historyVP*vec4(origin,1.),stepClip=historyVP*vec4(dir,0.);
 float last=-1.;
 for(int i=1;i<=12;i++){
   float t=float(i);
   vec4 clip=start+stepClip*(.075*t+.038*t*t);
   if(clip.w<.1)break;
   vec2 uv=clip.xy/clip.w*.5+.5;
   vec2 border=min(uv,1.-uv);
   float edge=min(border.x,border.y);
   if(edge<.002)break;
   float depth=textureLod(historyDepth,uv,0.).r;
   float gap=clip.w-(.045*6500.)/(6500.-depth*(6500.-.045));
   if(gap>0. && last<0. && i>1 && gap<.12+.045*t){
     float weight=smoothstep(.002,.09,edge)*(1.-smoothstep(.23,.51,rough));
     weight*=1.-smoothstep(8.,13.,t);
     return mix(result,textureLod(historyColor,uv,0.).rgb,.62*weight*traceWeight);
   }
   last=gap;
 }
 return result;
}
`

// Use shared terrain attributes and decimated indices in a separate scene.
// Nothing here changes the main camera's visibility, LOD or shadow state.
function captureScene(sky,terrain,blocks,rocks,line,sun){
 const world=new T.Scene(),dome=sky.clone()
 dome.material=sky.material.clone()
  if(dome.material.uniforms.mountainEffects) dome.material.uniforms.mountainEffects.value=0
 dome.material.uniforms.sky=sky.material.uniforms.sky
 dome.material.uniforms.aspect.value=1
 // CubeCamera uses a negative 90 degree FOV in Three r174.
 dome.material.fragmentShader=sky.material.fragmentShader.replace('p*=1.6487;', 'p*=-2.;')
 const light=new T.DirectionalLight(sun.color,sun.intensity)
 light.position.set(-9,6,-11)
 const town=blocks.clone()
 town.material=new T.MeshLambertMaterial({color:0xffffff})
 world.add(dome,light,new T.HemisphereLight(0xfff1e6,0xbb8e76,.85),town,line.clone())
 const g=new T.BufferGeometry()
 for(const attr of ['position','normal'])g.setAttribute(attr,terrain.attributes[attr])
 const {widthSegments:w,heightSegments:h}=terrain.parameters
 const index=[]
 for(let j=0;j<h;j+=5)for(let i=0;i<w;i+=5){
   const a=j*(w+1)+i,b=a+5*(w+1)
   index.push(a,b,a+5,b,b+5,a+5)
 }
 g.setIndex(index)
 const ground=new T.Mesh(g,new T.MeshLambertMaterial({color:0xe2ae79}))
 ground.frustumCulled=false
 const stone=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshLambertMaterial({color:0x906e58}),rocks.length*3)
 stone.frustumCulled=false
 world.add(ground,stone)
 const scale=new T.Matrix4().makeScale(1,.74,1),matrix=new T.Matrix4()
 return {world,snapshot(pos){
   light.position.subVectors(sun.position,sun.target.position)
   let n=0
   for(const rock of rocks){
     if(!rock.active || rock.position.distanceToSquared(pos)>140*140)continue
     rock.updateMatrixWorld(true)
     for(const part of rock.children)stone.setMatrixAt(n++,matrix.multiplyMatrices(part.matrixWorld,scale))
   }
   stone.count=n
   stone.instanceMatrix.needsUpdate=true
 }}
}

export function reflections(renderer,scene,sky,terrain,blocks,rocks,line,sun,targets){
 const select=document.querySelector('#reflections'),key='dune-reflections-v1'
 try{
   const choice=localStorage.getItem(key)
   if(['low','auto','high'].includes(choice))select.value=choice
 }catch{}
 select.onchange=()=>{try{localStorage.setItem(key,select.value)}catch{}select.blur()}
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const uniforms={landscape:{value:null},probeWeight:{value:0},maxMip:{value:0},
   historyVP:{value:new T.Matrix4()},historyColor:{value:null},historyDepth:{value:null},traceWeight:{value:0}}
 const chunk=trace+T.ShaderChunk.envmap_physical_pars_fragment.replace(
   'return envMapColor.rgb * envMapIntensity;',
   'return localRadiance(envMapColor.rgb,reflectVec,roughness)*envMapIntensity;')
 for(const mat of new Set(targets)){
   const original=mat.onBeforeCompile,cache=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>cache+'-local'
   mat.onBeforeCompile=(shader,r)=>{
     original.call(mat,shader,r)
     Object.assign(shader.uniforms,uniforms)
     shader.fragmentShader=shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',chunk)
   }
 }
 const center=new T.Vector3(),published=new T.Vector3()
 let probe,cam,read,write,size=0,face=0,age=0,stage=-1,valid=false,avg=16,frames=0,slow=false
 function resize(n){
   read?.dispose();write?.dispose()
   size=n;valid=false;face=0;uniforms.landscape.value=null
   if(!n)return
   probe??=captureScene(sky,terrain,blocks,rocks,line,sun)
   const make=()=>new T.WebGLCubeRenderTarget(n,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearMipmapLinearFilter,generateMipmaps:false})
   read=make();write=make()
   cam=new T.CubeCamera(.08,6500,write)
   cam.coordinateSystem=renderer.coordinateSystem
   cam.updateCoordinateSystem()
   uniforms.maxMip.value=Math.log2(n)
 }
 return {
   update(pos,hill,dt,quality,playing){
     if(playing && dt>0){
       avg+=.075*(dt*1000-avg)
       if(++frames%45===0)slow=avg>22 || (slow && avg>17.5)
     }
     const high=select.value==='high',low=select.value==='low'
     const limited=slow||quality<.85
     const n=low||(!high&&quality<.7)?0:high?(limited?64:128):(limited?32:64)
     if(n!==size)resize(n)
     uniforms.probeWeight.value=0
     if(!size||!scene.environment)return false
     if(stage!==hill || center.distanceToSquared(pos)>45*45){
       face=0;valid=false;stage=hill
     }
     age+=dt
     const distance=published.distanceTo(pos)
     const spacing=limited?14:high?3:7
     if(face || !valid || (age>.12 && distance>spacing)){
       if(!face){
         center.copy(pos)
         cam.position.copy(pos);cam.position.y+=1.1
         cam.updateMatrixWorld(true)
         probe.snapshot(pos)
       }
       // Only one face per frame. Never sample the in-progress cube.
       const previous=renderer.getRenderTarget()
       write.texture.generateMipmaps=face===5
       renderer.setRenderTarget(write,face)
       renderer.render(probe.world,cam.children[face])
       renderer.setRenderTarget(previous)
       if(++face===6){
         const tmp=read;read=write;write=tmp
         uniforms.landscape.value=read.texture
         published.copy(center);valid=true;age=0;face=0
       }
     }
     if(valid)uniforms.probeWeight.value=.88*(1-T.MathUtils.smoothstep(published.distanceTo(pos),spacing+3,spacing+22))
     return high && hdr && !limited
   },
   history(frame,vp,enabled){
     uniforms.traceWeight.value=enabled?1:0
     uniforms.historyColor.value=enabled?frame.texture:null
     uniforms.historyDepth.value=enabled?frame.depthTexture:null
     uniforms.historyVP.value.copy(vp)
   }
 }
}
