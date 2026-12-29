import * as T from 'three'
// Capture just the sky and a diffuse approximation of the ground. PMREM
// convolves the same sunset used by the camera at multiple roughnesses.
export function lightProbe(renderer,scene,sky) {
  const dome=new T.Scene(), copy=sky.clone()
  copy.material=sky.material.clone()
  if(copy.material.uniforms.mountainEffects) copy.material.uniforms.mountainEffects.value=0
  copy.material.uniforms.aspect.value=1
  copy.material.uniforms.sky=sky.material.uniforms.sky
  copy.material.fragmentShader=sky.material.fragmentShader.replace('p*=1.6487;', 'p*=2.;')
    .replace('gl_FragColor=vec4','c=mix(c,vec3(.67,.425,.29),1.-smoothstep(-.5,-.13,ray.y));gl_FragColor=vec4')
  dome.add(copy)
  const generator=new T.PMREMGenerator(renderer)
  scene.environment=generator.fromScene(dome,.005,.1,50,{size:128}).texture
  scene.environmentIntensity=.44
  generator.dispose()
  copy.material.dispose()
}

// Split the fixed height field into strips with shared vertex buffers.
// Keep every edge vertex, so adjoining resolutions meet without gaps.
export function tileDune(sand,scene) {
  const source=sand.geometry, pos=source.attributes.position
  const strips=[]
  scene.remove(sand)
  for(let row=0;row<source.parameters.heightSegments;row+=50){
    const levels=[]
    for(const stride of [1,2,5,10]){
      const indices=[]
      for(let r=row;r<row+50;r+=stride)for(let c=0;c<260;c+=stride){
        const a=r*261+c,b=a+261*stride
        if(stride>1 && r===row){
          for(let j=0;j<stride;j++)indices.push(a+j,b,a+j+1)
          indices.push(b,b+stride,a+stride)
        }else if(stride>1 && r+stride===row+50){
          indices.push(a,b,a+stride)
          for(let j=0;j<stride;j++)indices.push(b+j,b+j+1,a+stride)
        }else indices.push(a,b,a+stride,b,b+stride,a+stride)
      }
      levels.push(new T.Uint32BufferAttribute(indices,1))
    }
    const geometry=new T.BufferGeometry()
    for(const [key,attr] of Object.entries(source.attributes))geometry.setAttribute(key,attr)
    geometry.setIndex(levels[0])
    const point=new T.Vector3()
    geometry.boundingBox=new T.Box3()
    for(let j=row*261;j<(row+51)*261;j++)geometry.boundingBox.expandByPoint(point.fromBufferAttribute(pos,j))
    geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new T.Sphere())
    const strip=new T.Mesh(geometry,sand.material)
    strip.receiveShadow=true
    strip.renderOrder=-2
    scene.add(strip)
    strips.push({strip,levels,near:-pos.getZ((row+50)*261),far:-pos.getZ(row*261)})
  }
  return (d,quality)=>{
    for(const {strip,levels,near,far} of strips){
      strip.visible=far>d-12
      const gap=near-d
      // Keep the immediate riding surface intact and simplify the horizon.
      const lod=quality<.7 ? (gap<12?0:gap<65?1:gap<180||near>625?2:3)
        : (gap<48?0:gap<135*quality||near>625?1:gap<350?2:3)
      strip.geometry.setIndex(levels[lod])
    }
  }
}

