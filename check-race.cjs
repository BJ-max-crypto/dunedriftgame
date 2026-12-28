const {chromium}=require('playwright'),assert=require('node:assert/strict')
;(async()=>{
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const errors=[]
const players=await Promise.all(['Sky','Reed'].map(async name=>{
 const p=await browser.newPage({viewport:{width:700,height:480}})
 p.on('pageerror',e=>{console.error(e);errors.push(e)})
 p.on('console',m=>{if(m.type()==='error')console.error(m.text().slice(0,240))})
 await p.addInitScript(()=>{window.requestAnimationFrame=f=>window.frame=f})
 await p.goto(process.env.GAME_URL||'http://localhost:5194/',{waitUntil:'load',timeout:90000})
 await p.waitForFunction(()=>!document.querySelector('#splash'),null,{polling:150,timeout:35000})
 await p.evaluate(name=>{
   document.querySelector('#multi').click()
   document.querySelector('#nickname').value=name
   document.querySelector(name==='Sky'?'#chips [title=Mint]':'#chips [title=Pink]').click()
 },name)
 return p
}))
const [a,b]=players
await a.screenshot({path:'/tmp/lobby.jpg'})
const join=(p,action,code='')=>p.evaluate(({action,code})=>{
 document.querySelector('#roomCode').value=code
 document.querySelector('[value="'+action+'"]').click()
},{action,code})
const wait=(p,id)=>p.waitForFunction(id=>!document.querySelector(id).hidden && document.querySelector(id).textContent.length>0,id,{polling:150,timeout:30000})
await join(a,'create')
await wait(a,'#roomLabel')
const code=(await a.locator('#roomLabel').textContent()).split(' ').pop()
assert.match(code,/^[A-F0-9]{6}$/)
await b.fill('#roomCode',' room  '+code.toLowerCase()+' ')
await b.press('#roomCode','Enter')
for(const p of players){
 await wait(p,'#place')
 console.log(await p.locator('#place').textContent())
 assert.equal(await p.locator('.racer').count(),1)
 assert.deepEqual(await p.locator('#order span').evaluateAll(rows=>rows.map(el=>el.style.getPropertyValue('--tone')).sort()),['#17e6aa','#ff56b3'])
 assert.equal(await p.locator('.racer').evaluate(el=>el.style.borderBottomColor),p===a?'rgb(255, 86, 179)':'rgb(23, 230, 170)')
 await p.evaluate(()=>window.frame())
}
await a.screenshot({path:'/tmp/race.jpg',timeout:60000})
for(const p of players)await p.evaluate(()=>{document.querySelector('#home').click();document.querySelector('#multi').click()})
await join(a,'public');await join(b,'public')
for(const p of players){
 await wait(p,'#place')
 console.log('public',await p.locator('#place').textContent())
 assert.equal(await p.locator('.racer').count(),1)
 assert.deepEqual(await p.locator('#order span').evaluateAll(rows=>rows.map(el=>el.style.getPropertyValue('--tone')).sort()),['#17e6aa','#ff56b3'])
 assert.equal(await p.locator('.racer').evaluate(el=>el.style.borderBottomColor),p===a?'rgb(255, 86, 179)':'rgb(23, 230, 170)')
}
assert.equal(errors.length,0)
}finally{await browser.close()}
})()
