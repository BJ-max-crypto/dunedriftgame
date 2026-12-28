const {chromium}=require('playwright'),fs=require('fs'),esbuild=require('esbuild')
fs.mkdirSync('scratch',{recursive:true})
const label=process.argv[2]||'after',root=process.argv[3]||'.'
const raceCode=fs.readFileSync(root+'/race.js','utf8').replace(' return {leave,get active()',` return {test(carMode){
   leave();session={car:carMode};active=true
   for(let i=0;i<3;i++){
     const p={id:String(i),name:'Test',x:(i-1)*2.5,d:window.pos+3+i*2,h:0,yaw:0,speed:0,at:0,color:'#55ffaa'}
     sample(remote(p),p,0,0,performance.now())
   }
 },leave,get active()`)
const input=fs.readFileSync(root+'/src.js','utf8').replace("'./race.js'","'./scratch/bench-race.js'").replace(/draw\(\)\s*$/,'')+`
const gl=R.getContext(),pixel=new Uint8Array(4)
R.info.autoReset=false
clock.getDelta=()=>1/60
window.bench=(at,mode)=>{
 if(at!==null){
   race.leave();selectMode(mode);start.click();document.querySelector('#hills[open] button[value="1"]')?.click();intro=0;d=summit+at;pace=25;speed=17;t=2;step=d;window.pos=at;race.test(mode)
   for(let i=0;i<45;i++){d-=.3}
   for(let i=0;i<45;i++){d+=.3;spray(1/60,false)}
 }
 let objects=0,meshes=0
 scene.traverse(m=>{if(m.isMesh||m.isSprite){meshes++;m.onBeforeRender=()=>{objects+=m.isInstancedMesh?m.count:1}}})
 R.info.reset()
 const begin=performance.now()
 draw()
 gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
 const ms=performance.now()-begin
 return {ms,width:gl.drawingBufferWidth,calls:R.info.render.calls,triangles:R.info.render.triangles,objects,meshes,state,d,err:gl.getError()}
}
`
fs.writeFileSync('scratch/bench-race.js',raceCode.replaceAll("'./","'../"))
const js=esbuild.buildSync({stdin:{contents:input,resolveDir:require('path').resolve(root)},bundle:true,write:false}).outputFiles[0].text
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:640,height:400}})
p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,800))});p.on('pageerror',console.error)
await p.route('**/game.js',r=>r.fulfill({body:js,contentType:'application/javascript'}))
await p.addInitScript(()=>{window.requestAnimationFrame=()=>0;let n=13;Math.random=()=>((n=n*16807%2147483647)/2147483647)})
await p.goto((process.env.GAME_URL||'http://localhost:5194')+'/index.html',{waitUntil:'networkidle'})
await p.evaluate(()=>document.querySelector('#splash button')?.click())
const run=(d,m)=>p.evaluate(([a,b])=>window.bench(a,b),[d,m])
const data=[]
for(const [dist,buggy] of [[20,false],[335,true]]){

 console.log('warm',await run(dist,buggy))
 await run(null)
 for(let i=0;i<4;i++)data.push(await run(null))
 console.log(data.at(-1))
 await p.screenshot({path:'scratch/'+label+dist+'.png'})
}
const mean=k=>data.reduce((n,a)=>n+a[k],0)/data.length
const result={fps:1000/mean('ms'),calls:mean('calls'),objects:mean('objects'),meshes:mean('meshes'),triangles:mean('triangles')}
console.log(result);fs.writeFileSync('scratch/'+label+'.json',JSON.stringify({result,data},null,2))
}finally{await b.close()}
})()
