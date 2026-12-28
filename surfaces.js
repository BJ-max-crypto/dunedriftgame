import * as T from 'three'

// Poly Haven CC0, OpenGL normals and packed occlusion/roughness/metalness.
const textures = new T.TextureLoader()
function scan(name, repeat, strength) {
  const load = channel => {
    const path = 'materials/' + name + '_' + channel + '.jpg'
    const map = textures.load(window.duneMaps?.[path] ?? path)
    map.wrapS = map.wrapT = T.RepeatWrapping
    map.repeat.setScalar(repeat)
    map.anisotropy = 4
    return map
  }
  const map = load('Diffuse'), arm = load('arm')
  map.colorSpace = T.SRGBColorSpace
  return {map, normalMap:load('nor_gl'), normalScale:new T.Vector2(strength,strength),
    aoMap:arm, roughnessMap:arm, metalnessMap:arm, metalness:1, roughness:1}
}

export const sandScan = scan('red_sand', .38, .48)
export function dress(rider, deck, rocks) {
  const stone = scan('rock_face_03',1,.74)
  const cloth = scan('denim_fabric',.76,.34)
  for (const rock of rocks) rock.traverse(m=>{
    if (!m.isMesh) return
    Object.assign(m.material,stone)
    m.material.color.set(0xddb397)
    m.castShadow=m.receiveShadow=true
  })
  rider.traverse(m=>{
    if (!m.isMesh) return
    m.receiveShadow=true
    const material=m.material
    if([0xf2e6ce,0x302d30].includes(material.color.getHex())){
      if(!m.geometry.attributes.uv) {
        const p=m.geometry.attributes.position, uv=[]
        for(let j=0;j<p.count;j++)uv.push(j%32/32,p.getY(j))
        m.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      }
      Object.assign(material,cloth)
      // Retain the rider's colors, using the scan for the weave only.
      material.onBeforeCompile=s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor.rgb *= .77 + .82*texture2D(map,vMapUv).g;')
      }
    }
  })
  const rail=deck.children[0].material
  rail.metalness=.76
  rail.roughness=.28
  const lacquer=deck.children[1].material
  lacquer.roughness=.29
  lacquer.metalness=.11
  lacquer.envMapIntensity=1.1
}

// Capture just the sky and a diffuse approximation of the ground. PMREM
// convolves the same sunset used by the camera at multiple roughnesses.
export function lightProbe(renderer,scene,sky) {
  const dome=new T.Scene(), copy=sky.clone()
  copy.material=sky.material.clone()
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
    for(const stride of [1,2,5]){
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
      strip.geometry.setIndex(levels[gap<55?0:gap<220*quality||near>625?1:2])
    }
  }
}

export function scatter(scene,height,summit,finish) {
  let seed=433
  const roll=()=> (seed=seed*16807%2147483647)/2147483647
  const detail=new T.IcosahedronGeometry(1,1),coarse=new T.IcosahedronGeometry(1,0)
  const stone=new T.MeshStandardMaterial({roughness:.94})
  const dummy=new T.Object3D(),color=new T.Color(),tiles=[]
  for(let row=summit;row<finish;row+=30){
    const tile=new T.InstancedMesh(detail,stone,320)
    const offsets=[]
    for(let i=0;i<320;i++){
      const side=roll()<.5?-1:1
      const X=side*(i<82?roll()*21:18+roll()*34)
      const D=row+30*roll(), r=(.025+.19*roll()**3)*(Math.abs(X)<17?.42:1)
      offsets.push(r*.09)
      dummy.position.set(X,height(X,D)-r*.09,-D)
      dummy.rotation.set(-.72+roll()*.28,roll()*6,.3*roll())
      dummy.scale.set(r*(.7+roll()),r*(.36+.43*roll()),r*(.6+roll()))
      dummy.updateMatrix()
      tile.setMatrixAt(i,dummy.matrix)
      tile.setColorAt(i,color.setHSL(.047+roll()*.029,.26+.25*roll(),.19+roll()*.31))
    }
    tile.receiveShadow=true
    tile.computeBoundingSphere()
    scene.add(tile)
    tiles.push({tile,row,offsets})
  }
  const update=(d,quality)=>{
    for(const {tile,row} of tiles){
      tile.visible=row>d-40 && row<d+100*quality
      tile.geometry=row-d<28?detail:coarse
      tile.castShadow=tile.visible && row-d<10 && quality>.74
    }
  }
  update.refresh=()=>{
    const matrix=new T.Matrix4()
    for(const {tile,offsets} of tiles){
      for(let i=0;i<tile.count;i++){
        tile.getMatrixAt(i,matrix)
        matrix.elements[13]=height(matrix.elements[12],-matrix.elements[14])-offsets[i]
        tile.setMatrixAt(i,matrix)
      }
      tile.instanceMatrix.needsUpdate=true
      tile.computeBoundingSphere()
    }
  }
  return update
}
