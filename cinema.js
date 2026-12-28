import * as T from 'three'
const vertexShader=`
varying vec2 uv0;
void main(){ uv0=uv; gl_Position=vec4(position.xy,0.,1.); }
`
const common=`
varying vec2 uv0;
uniform sampler2D frame,depthMap,glow;
uniform vec2 pixel,solar;
uniform float quality,shutter;
uniform mat4 reprojection;
float distanceAt(vec2 uv){
 float d=texture2D(depthMap,uv).x;
 return .045/(1.-d*(1.-.045/6500.));
}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
`
// Low resolution, luminance-gated bloom and occluded sun shafts.
const scatterShader=common+`
void main(){
 vec3 bloom=vec3(0.);
 vec2 offset=pixel*3.;
 float scattering=0.;
 for(int i=0;i<12;i++){
   float f=(float(i)+.5)/12.;
   float angle=float(i)*2.39996;
   vec2 q=uv0+vec2(cos(angle),sin(angle))*sqrt(f)*offset*3.4;
   vec3 c=texture2D(frame,q).rgb;
   bloom+=min(c,vec3(5.))*smoothstep(.78,1.85,lum(c))*(1.-f);
   vec2 toward=mix(uv0,solar,.76*f);
   scattering+=smoothstep(1250.,4000.,distanceAt(toward))*(1.-f);
 }
 gl_FragColor=vec4(bloom/6.,scattering/6.);
}
`
const gradeShader=common+`
vec3 film(vec3 c){
 // Warm shoulder, soft toe and retained midtone contrast.
 c=max((c-.006)*.978,vec3(0.));
 vec3 mapped=(c*(1.63*c+.22))/(c*(1.56*c+.76)+.21);
 float l=lum(mapped);
 vec3 balanced=mix(vec3(l),mapped,.89);
 balanced*=mix(vec3(.952,.993,1.085),vec3(1.024,1.008,.972),smoothstep(.07,.77,l));
 return clamp((balanced-.34)*1.055+.34+vec3(.002,.004,.008)*(1.-l),0.,1.);
}
void main(){
 vec2 uv=uv0;
 float z=distanceAt(uv);
 vec3 source=texture2D(frame,uv).rgb;
 vec3 color=source;
 vec3 left=texture2D(frame,uv-vec2(pixel.x,0.)).rgb;
 vec3 right=texture2D(frame,uv+vec2(pixel.x,0.)).rgb;
 vec3 up=texture2D(frame,uv+vec2(0.,pixel.y)).rgb;
 vec3 down=texture2D(frame,uv-vec2(0.,pixel.y)).rgb;
 vec2 edge=vec2(lum(right-left),lum(up-down));
 float contrast=length(edge);
 if(contrast>.055){
   vec2 dir=vec2(-edge.y,edge.x)/contrast*pixel*.68;
   color=mix(color,.5*(texture2D(frame,uv+dir).rgb+texture2D(frame,uv-dir).rgb),.53);
 }
 if(z<56. && quality>.69){
   float ao=0.;
   for(int i=0;i<4;i++){
     float a=float(i)*.785398;
     vec2 delta=vec2(cos(a),sin(a))*pixel*clamp(31./z,1.5,10.);
     float d1=z-distanceAt(uv+delta),d2=z-distanceAt(uv-delta);
     float bias=.0015*z;
     ao+=clamp((d1+d2-bias)*8.,0.,1.)*(1.-smoothstep(.14,.55,max(abs(d1),abs(d2))));
   }
   color*=1.-ao*.065;
 }
 if(shutter>0. && z<165. && quality>.69){
   vec4 prev=reprojection*vec4(uv*2.-1.,texture2D(depthMap,uv).x*2.-1.,1.);
   vec2 vel=(prev.xy/prev.w*.5+.5-uv)*shutter;
   vel*=min(1.,3.2/max(.001,length(vel/pixel)));
   // Keep the chase camera subject sharp.
   vel*=smoothstep(.09,.29,length(uv-vec2(.5,.29)));
   for(int i=1;i<=3;i++){
     vec2 tap=uv+vel*float(i)/3.;
     float w=1.-smoothstep(.02,.095,abs(distanceAt(tap)-z)/z);
     color=mix(color,texture2D(frame,tap).rgb,.19*w);
   }
 }
 vec4 halo=texture2D(glow,uv);
 vec2 ray=(solar-uv)*vec2(pixel.y/pixel.x,1.);
 float phase=exp(-length(ray)*3.6);
 // Beer-Lambert extinction through dust with forward scattering.
 float path=min(z,2100.);
 float fog=1.-exp(-.00028*path);
 color=mix(color,vec3(.61,.39,.32)+phase*vec3(.54,.27,.096),fog*.39);
 color+=vec3(1.,.66,.32)*phase*halo.a*.095*(1.-exp(-path*.011));
 color+=halo.rgb*.15;
 color=film(color)*(1.-.135*dot(uv-.5,uv-.5));
 gl_FragColor=vec4(color,1.);
 #include <colorspace_fragment>
}
`
export function pipeline(renderer,camera,scene,mirrors){
 const hdr=renderer.extensions.has('EXT_color_buffer_float')
 const type=hdr?T.HalfFloatType:T.UnsignedByteType
 let history=null,historyReady=false
 let frame=new T.WebGLRenderTarget(1,1,{type,depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType)})
 const glow=new T.WebGLRenderTarget(1,1,{type,depthBuffer:false})
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const uniforms={frame:{value:frame.texture},depthMap:{value:frame.depthTexture},glow:{value:glow.texture},
   shutter:{value:0},quality:{value:1},pixel:{value:new T.Vector2()},solar:{value:new T.Vector2()},
   reprojection:{value:new T.Matrix4()}}
 const quad=new T.PlaneGeometry(2,2)
 function pass(fragmentShader){
   const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,depthTest:false,depthWrite:false})
   const mesh=new T.Mesh(quad,material)
   mesh.frustumCulled=false
   return mesh
 }
 const shafts=pass(scatterShader),grade=pass(gradeShader)
 const rotation=new T.Matrix4(),previous=new T.Matrix4(),current=new T.Matrix4(),solar=new T.Vector3()
 let scale=1,elapsed=0,frames=0,ready=false
 return function render(dt,playing,update){
   if(playing && dt>0){
     elapsed+=dt;frames++
     if(frames>=40){
       const ms=1000*elapsed/frames
       scale=T.MathUtils.clamp(scale+(ms>21?-.1:ms<15?.05:0),.6,1)
       frames=elapsed=0
     }
   }
   uniforms.quality.value=scale
   const canvas=renderer.domElement
   const ratio=scale*Math.min(1,Math.sqrt(2100000/(canvas.width*canvas.height)))
   const w=Math.max(1,Math.floor(canvas.width*ratio)),h=Math.max(1,Math.floor(canvas.height*ratio))
   const trace=update(scale) && w*h<=2100000
   if(trace){
     history??=frame.clone()
     const swap=frame;frame=history;history=swap
     uniforms.frame.value=frame.texture
     uniforms.depthMap.value=frame.depthTexture
   }else if(history){
     history.dispose()
     history=null
   }
   mirrors.history(history,previous,trace && historyReady && history.width===w && history.height===h && dt<.05)
   historyReady=trace
   frame.setSize(w,h);glow.setSize(Math.ceil(w/4),Math.ceil(h/4))
   uniforms.pixel.value.set(1/w,1/h)
   camera.updateMatrixWorld()
   current.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   uniforms.reprojection.value.copy(current).invert().premultiply(previous)
   previous.copy(current)
   uniforms.shutter.value=playing&&ready?Math.min(.24,.0035/Math.max(dt,.001)):0
   ready=playing
   solar.set(-Math.sin(.49),Math.tan(-.046),-Math.cos(.49)).applyMatrix4(rotation.copy(camera.matrixWorldInverse).setPosition(0,0,0)).applyMatrix4(camera.projectionMatrix)
   uniforms.solar.value.set(.5+.5*solar.x,.5+.5*solar.y)
   renderer.setRenderTarget(frame);renderer.render(scene,camera)
   renderer.setRenderTarget(glow);renderer.render(shafts,screen)
   renderer.setRenderTarget(null);renderer.render(grade,screen)
 }
}
