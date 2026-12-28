const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const code=fs.readFileSync('src.js','utf8').replace(/draw\(\)\s*$/,'').replace(' renderView(dt)\n}', ' /* physics-only test */\n}')+`
window.runTiming=fps=>{
  selectMode(false);start.click();document.querySelector('#hills[open] button[value="1"]')?.click()
  clock.getDelta=()=>1/fps
  for(let i=0;i<fps*8;i++)draw()
  return {time:t,distance:d-summit,state}
}`
const body=require('esbuild').buildSync({stdin:{contents:code,resolveDir:process.cwd()},bundle:true,write:false}).outputFiles[0].text
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
 try{
 const page=await browser.newPage()
 await page.route('**/game.js',r=>r.fulfill({body,contentType:'application/javascript'}))
 await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
 await page.goto(process.env.GAME_URL||'http://localhost:5194/')
 const runs=await page.evaluate(()=>[60,30,10].map(window.runTiming))
 console.log(runs)
 for(const run of runs){
   assert.equal(run.state,'play')
   assert(Math.abs(run.time-8)<.01)
   assert(Math.abs(run.distance-runs[0].distance)<.1)
 }
 }finally{await browser.close()}
})()
