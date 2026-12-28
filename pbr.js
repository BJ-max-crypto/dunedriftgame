import * as T from 'three'

// Poly Haven CC0 scans. ARH stores occlusion, roughness and height.
// All soil and stone are dielectric. Only equipment uses a metal mask.
const loader=new T.TextureLoader(),cache=new Map()
function texture(set,channel){
 const path='materials/'+set+'_'+channel+'.webp'
 if(cache.has(path))return cache.get(path)
 const tex=loader.load(window.duneMaps?.[path]??path)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true
 tex.anisotropy=channel==='Diffuse'?2:1
 if(channel==='Diffuse')tex.colorSpace=T.SRGBColorSpace
 cache.set(path,tex)
 return tex
}

const projection=`
varying vec3 surfacePosition;
uniform sampler2D baseColorTex,baseRelief,baseNormal;
vec3 project3(sampler2D tex,vec3 p,vec3 w){
 return texture2D(tex,p.yz).rgb*w.x+texture2D(tex,p.zx).rgb*w.y+texture2D(tex,p.xy).rgb*w.z;
}
// Convert plane-space normal slopes to a common world-space gradient.
// Removing the component along the geometric normal preserves smooth seams.
vec3 slopes(sampler2D tex,vec3 p,vec3 w){
 vec2 x=texture2D(tex,p.yz).rg*2.-1.;
 vec2 y=texture2D(tex,p.zx).rg*2.-1.;
 vec2 z=texture2D(tex,p.xy).rg*2.-1.;
 return vec3(0.,x)*w.x+vec3(y.y,0.,y.x)*w.y+vec3(z,0.)*w.z;
}
vec3 reliefNormal(vec3 p,vec3 n,vec3 slope,float h){
 vec3 a=dFdx(p),b=dFdy(p);
 vec3 r=cross(b,n),s=cross(n,a);
 float det=dot(a,r);
 vec3 dh=(r*dFdx(h)+s*dFdy(h))*sign(det)/max(abs(det),1.e-9);
 return normalize(n+slope-dot(n,slope)*n-clamp(dh,-.28,.28));
}
`
const basis=`
 vec3 p=surfacePosition;
 vec3 N=inverseTransformDirection(normal,viewMatrix);
 vec3 weights=pow(abs(N),vec3(4.));
 weights/=max(.0001,dot(weights,vec3(1.)));
 float rangeM=length(vViewPosition);
`
const terrainLayer=`
 vec2 q=p.xz;
 float macro=noise2(q*.028)+.38*(noise2(q*.083)-.5);
 float drift=noise2(q*.56)*.68+noise2(q*1.27)*.32;
 float altitude=smoothstep(-620.,1100.,p.y);
 float steep=1.-smoothstep(.50,.87,N.y);
 float nearDetail=1.-smoothstep(24.,125.,rangeM);
 float exposed=.52*steep+.54*macro+.23*(1.-altitude)+.20*(drift-.5);
 vec3 grainPos=p*.44+vec3(.086*drift,.21*macro,.095*drift);
 vec3 crustPos=p*.193+vec3(.43,.18,.71);
 vec3 detail,albedo;
 float gravel=0.;
 if(duneQuality<.7){
   // The playable dune has no vertical walls. Project the fine sand once.
   vec2 uv=grainPos.zx*vec2(1.18,1.);
   detail=texture2D(baseRelief,uv).rgb;
   albedo=texture2D(baseColorTex,uv).rgb*vec3(2.81,2.68,2.04);
 }else{
 vec3 fine=project3(baseRelief,grainPos,weights);
 vec3 coarse=project3(crustRelief,crustPos,weights);
 gravel=smoothstep(.58,.98,exposed+.19*(coarse.b-fine.b));
 detail=mix(fine,coarse,gravel);
 vec3 sand=project3(baseColorTex,grainPos,weights)*vec3(2.81,2.68,2.04);
 vec3 grit=project3(crustColor,crustPos,weights)*vec3(1.59,1.19,.98);
 albedo=mix(sand,grit,gravel*.26);
 }
 albedo*=.91+.16*macro+.12*(drift-.5);
 // Suppress high frequencies before they cross the pixel footprint.
 float phase=q.x*36.+q.y*7.+drift*16.+noise2(q*.12)*31.;
 float resolved=1.-smoothstep(.65,3.,fwidth(phase));
 float ripple=sin(phase)*resolved;
 albedo*=1.+.062*ripple;
 vec3 micro=vec3(0.);
 if(duneQuality<.7){
   vec2 grain=texture2D(baseNormal,grainPos.zx*vec2(1.18,1.)).rg*2.-1.;
   micro=vec3(grain.y,0.,grain.x);
 }else if(rangeM<130.){
   micro=mix(slopes(baseNormal,grainPos,weights),slopes(crustNormal,crustPos,weights),gravel);
 }
 float relief=(detail.b*.008+.003*ripple)*nearDetail;
 normal=normalize(mat3(viewMatrix)*reliefNormal(p,N,micro*.54*nearDetail,relief));
 float valley=smoothstep(590.,710.,-p.z);
 float fields=valley>.001?fb(q*.012):.5;
 float road=abs(q.y+1490.+.24*q.x+45.*sin(q.x*.009));
 vec3 plain=mix(vec3(.12,.087,.063),vec3(.365,.24,.155),fields);
 plain+=.10*(1.-smoothstep(2.,6.,road));
 diffuseColor.rgb*=mix(albedo,plain,valley);
 roughnessFactor=clamp(.53+.46*detail.g,.71,.99);
 float occlusion=mix(1.,detail.r,.73*nearDetail);
`
const stoneLayer=`
 vec3 uvw=p*.34;
 vec3 detail=project3(baseRelief,uvw,weights);
 float veil=.28*smoothstep(.15,.94,N.y)+.09*noise2(p.xz*2.);
 vec3 rockColor=project3(baseColorTex,uvw,weights);
 diffuseColor.rgb*=mix(rockColor*vec3(1.,.92,.89),vec3(.51,.255,.117),veil);
 roughnessFactor=clamp(.44+.55*detail.g+veil*.23,.58,.99);
 float occlusion=mix(1.,detail.r,.85);
 vec3 gradient=slopes(baseNormal,uvw,weights);
 normal=normalize(mat3(viewMatrix)*reliefNormal(p,N,gradient*.79,detail.b*.038));
`
const haze=`
 vec3 sight=normalize(p-cameraPosition);
 float glow=pow(max(0.,dot(sight,normalize(vec3(-.49,-.23,-1.)))),16.);
 vec3 dustLight=vec3(.68,.366,.208)+vec3(.26,.12,.046)*glow;
 outgoingLight+=vec3(.16,.056,.014)*glow*smoothstep(6.,65.,rangeM);
 outgoingLight=mix(outgoingLight,dustLight,smoothstep(50.,2450.,rangeM)*.69);
 outgoingLight=mix(outgoingLight,vec3(.62,.34,.253),smoothstep(1860.,3850.,rangeM));
 diffuseColor.a=1.-smoothstep(2050.,3550.,rangeM);
`
export function projected(mat,terrain,noise){
 mat.userData.detail={value:1}
 const base=terrain?'red_sand':'rock_face_03'
 const maps={baseColorTex:texture(base,'Diffuse'),baseRelief:texture(base,'arh'),baseNormal:texture(base,'nor_gl')}
 if(terrain)Object.assign(maps,{crustColor:texture('gravelly_sand','Diffuse'),crustNormal:texture('gravelly_sand','nor_gl'),crustRelief:texture('gravelly_sand','arh')})
 mat.customProgramCacheKey=()=>base
 mat.onBeforeCompile=s=>{
   s.uniforms.duneQuality=mat.userData.detail
   for(const [key,value] of Object.entries(maps))s.uniforms[key]={value}
   s.vertexShader='varying vec3 surfacePosition;\n'+s.vertexShader.replace('#include <project_vertex>',`
    vec4 surface=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      surface=instanceMatrix*surface;
    #endif
    surfacePosition=(modelMatrix*surface).xyz;
    #include <project_vertex>`)
   s.fragmentShader=noise+projection+(terrain?'uniform float duneQuality;uniform sampler2D crustColor,crustNormal,crustRelief;\n':'')+
     s.fragmentShader.replace('#include <normal_fragment_maps>',basis+(terrain?terrainLayer:stoneLayer))
     .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=occlusion; reflectedLight.indirectSpecular*=occlusion;')
     .replace('#include <opaque_fragment>',(terrain?haze:'')+'\n#include <opaque_fragment>')
     .replace('#include <fog_fragment>',terrain?'':'#include <fog_fragment>')
 }
 return mat
}
// Shared tile for worn finishes. R recesses, G roughness, B exposed metal
// fraction, A abrasion depth. Linear data with wraparound mipmaps.
function wearMap(){
 const size=256,bytes=new Uint8Array(size*size*4)
 let seed=217
 const rand=()=> (seed=seed*16807%2147483647)/2147483647
 for(let i=0;i<size*size;i++){
   const x=i%size,y=Math.floor(i/size)
   const cloud=.5+.24*Math.sin(.098175*x+Math.sin(.14726*y))+.18*Math.sin(.07363*y+.049087*x)
   bytes.set([244+rand()*11,103+cloud*84+rand()*40,222+rand()*33,142+rand()*32],i*4)
 }
 for(let i=0;i<130;i++){
   const x=rand()*256,y=rand()*256,s=rand()-.5,l=5+rand()*54
   for(let j=0;j<l;j++){
     const offset=4*((Math.floor(x+j)&255)+256*(Math.floor(y+j*s)&255))
     if(rand()>.12)bytes.set([175,223,125,40+rand()*60],offset)
   }
 }
 const tex=new T.DataTexture(bytes,size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.anisotropy=2;tex.needsUpdate=true
 return tex
}
let wear
export function finishMaterial(mat,kind){
 wear??=wearMap()
 const metal=kind==='metal',rubber=kind==='rubber'
 mat.metalness=metal?.96:0
 mat.roughness=rubber?.96:metal?.61:.68
 mat.metalnessMap=metal?wear:null
 mat.roughnessMap=mat.aoMap=wear
 mat.aoMapIntensity=.6
 mat.customProgramCacheKey=()=>kind
 mat.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <roughnessmap_fragment>',`
     vec4 wear=texture2D(roughnessMap,vRoughnessMapUv);
     float scratch=1.-smoothstep(.38,.58,wear.a);
     float dust=smoothstep(.58,.84,wear.g);
     float roughnessFactor=clamp(roughness*(.42+wear.g*.81),.31,.99);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.425,.215,.094),dust*${rubber?'.126':'.069'});
     diffuseColor.rgb*=1.-scratch*.17;
   `).replace('#include <normal_fragment_maps>',`
     normal=normalize(normal+vec3(dFdx(wear.a),dFdy(wear.a),0.)*.13);
   `)
 }
 return mat
}

export function wardrobe(rider,deck){
 const shared=new Map()
 const maps={map:texture('denim_fabric','Diffuse'),normalMap:texture('denim_fabric','nor_gl'),
   roughnessMap:texture('denim_fabric','arm'),aoMap:texture('denim_fabric','arm')}
 rider.traverse(m=>{
   if(!m.isMesh)return
   m.receiveShadow=true
   const mat=m.material,hex=mat.color.getHex()
   const key=hex+'-'+mat.side+'-'+mat.roughness
   if(shared.has(key)){m.material=shared.get(key);return}
   shared.set(key,mat)
   if([0xf2e6ce,0x302d30,0x18181c,0x141417,0x222126,0x17171a,0x111115].includes(hex)){
     Object.assign(mat,maps)
     mat.normalScale.set(.32,.32)
     mat.roughness=1
     mat.aoMapIntensity=.48
     mat.onBeforeCompile=s=>{
       // Local projection for stitched garments that have no UV attribute.
       s.vertexShader=s.vertexShader.replace('#include <uv_vertex>',`
         #include <uv_vertex>
         vec2 clothUV=vec2(position.x+position.z*.53,position.y-position.z*.34)*1.9;
         vMapUv=vNormalMapUv=vRoughnessMapUv=vAoMapUv=clothUV;
       `)
       s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
         'diffuseColor.rgb*=.82+.87*texture2D(map,vMapUv).g;')
         .replace('#include <roughnessmap_fragment>','float roughnessFactor=.78+.2*texture2D(roughnessMap,vRoughnessMapUv).g;')
     }
   }else if(hex===0x493128){
     mat.metalness=0;mat.roughness=.23;mat.envMapIntensity=1.3
   }else if(hex===0x19181b || hex===0x484042 || hex===0x654835)finishMaterial(mat,'rubber')
   else mat.metalness=0
 })
 finishMaterial(deck.children[0].material,'metal')
 finishMaterial(deck.children[1].material,'paint')
}

export function adobe(){
 const m=new T.MeshStandardMaterial({roughness:.98,metalness:0,fog:false})
 m.onBeforeCompile=s=>{
   s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     float haze=smoothstep(300.,2200.,length(vViewPosition));
     outgoingLight=mix(outgoingLight,vec3(.55,.35,.253),.22+.45*haze);
     #include <opaque_fragment>`)
 }
 return m
}
