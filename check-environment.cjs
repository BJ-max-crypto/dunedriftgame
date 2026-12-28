const assert=require('node:assert/strict'),fs=require('node:fs'),esbuild=require('esbuild')
const src=fs.readFileSync('src.js','utf8')
const setup=src.slice(src.indexOf('let hill=1'),src.indexOf('let mat=new T.MeshStandardMaterial'))+
 src.slice(src.indexOf('for(let i=0;i<pos.count'),src.indexOf('// Adobe houses'))
const input=`
import * as T from 'three'
import {desert} from './environment.js'
const {sin,cos,abs}=Math
${setup}
const scene=new T.Scene(),cam=new T.PerspectiveCamera(79,1.6,.045,6500)
const update=desert(scene,terrain,summit,finish)
function read(d,dt=1/60,quality=1){
 cam.position.set(1.18,height(0,d)+5.52,-d+3.38)
 cam.rotation.set(-.60,.335,0,'YXZ')
 update(d,quality,cam,dt,true)
 return scene.children.map(o=>({count:o.count,buffer:o.instanceMatrix.array.subarray(0,16*o.count),colors:o.instanceColor.array.subarray(0,3*o.count)}))
}
module.exports={read,update}
`
const output=esbuild.buildSync({stdin:{contents:input,resolveDir:process.cwd()},bundle:true,platform:'node',write:false}).outputFiles[0].text
const mod={};Function('module','require',output)(mod,require)
const {read,update}=mod.exports
const snapshot=()=>structuredClone(read(-1180))
const first=snapshot()
const counts=data=>data.reduce((n,g)=>n+g.count,0)
for(let d=-1200;d<600;d+=20){
 for(const group of read(d)){
  assert.equal(group.count*16,group.buffer.length)
  assert(group.buffer.every(Number.isFinite))
 }
}
assert.deepEqual(snapshot(),first)
update.refresh()
assert.deepEqual(snapshot(),first)
for(let n=0;n<130;n++)read(-1180,.04)
const slow=counts(snapshot())
assert(slow<counts(first))
console.log('Stable after tile reuse and refresh. Full and reduced counts:',counts(first),slow)
