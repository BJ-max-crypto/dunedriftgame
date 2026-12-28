const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const p=await b.newPage({viewport:{width:420,height:320}})
 const errors=[]
 p.on('pageerror',e=>errors.push(String(e)))
 p.on('console',m=>{if(m.type()==='error'||/GL_INVALID|feedback loop/i.test(m.text()))errors.push(m.text().slice(0,600))})
 await p.addInitScript(()=>{
   window.requestAnimationFrame=f=>{window.next=f}
   let t=0
   performance.now=()=>t
   const proto=WebGL2RenderingContext.prototype
   const find=proto.getUniformLocation,set=proto.uniform1f
   const keys=new Map()
   window.values={}
   proto.getUniformLocation=function(program,key){
     const loc=find.call(this,program,key)
     if(loc)keys.set(loc,key)
     return loc
   }
   proto.uniform1f=function(loc,n){values[keys.get(loc)]=n;return set.call(this,loc,n)}
   window.step=()=>{t+=16;next();const gl=document.querySelector('canvas').getContext('webgl2')
     return [values.probeWeight,values.traceWeight,values.maxMip,gl.getError()]}
 })
 await p.goto('http://localhost:5173/Dune-Drift.html',{waitUntil:'networkidle'})
 await p.evaluate(()=>document.querySelector('#carMode').click())
 for(const [mode,n] of [['high',8],['low',1],['auto',7]]){
   await p.selectOption('#reflections',mode)
   let result
   for(let i=0;i<n;i++){
     result=await p.evaluate(()=>step())
     console.log(mode,i,result)
     assert.equal(result[3],0)
   }
   assert.equal(result[0]>0,mode!=='low')
   assert.equal(result[1],Number(mode==='high'))
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}
})()
