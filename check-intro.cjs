const assert=require('node:assert/strict')
const {chromium}=require('playwright')
;(async()=>{
 const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const p=await b.newPage({viewport:{width:390,height:820}})
  await p.route('**/game.js',r=>r.fulfill({body:''}))
  await p.addInitScript(()=>{
   window.events=[]
   for(const e of ['playing','ended','error'])document.addEventListener(e,x=>{if(x.target.tagName==='VIDEO')events.push(e)},true)
  })
  await p.goto(process.env.GAME_URL||'http://localhost:5194/')
  await p.waitForFunction(()=>events.length)
  await p.waitForFunction(()=>!document.querySelector('#splash'))
  const events=await p.evaluate(()=>window.events)
  console.log(events)
  assert.deepEqual(events.filter((e,i)=>e!=='playing'||i===0),['playing','ended'])
  await p.reload()
  await p.click('#splash button')
  assert.equal(await p.locator('#splash').count(),0)
  console.log('Skip passed')
 }finally{await b.close()}
})()
