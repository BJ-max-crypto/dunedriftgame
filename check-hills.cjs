(async()=>{
const b=await require('playwright').chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const p=await b.newPage({viewport:{width:1000,height:720}})
p.on('pageerror',console.error)
await p.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
await p.goto(process.env.GAME_URL||'http://localhost:5194/',{waitUntil:'load'})
await p.evaluate(()=>{document.querySelector('#splash')?.remove();window.frame()})
await p.screenshot({path:'/tmp/view.png'})
const assert=require('node:assert/strict')
assert.equal(await p.isVisible('#hills'),false)
await p.click('#start')
await p.screenshot({path:'/tmp/levels.png'})
await p.click('#backHill')
assert.equal(await p.isVisible('#hills'),false)
for(const i of [0,1,6]){const result=await p.evaluate(i=>{
document.querySelector('#start').click()
if(!document.querySelector('#hills').open)throw Error('Missing selector')
document.querySelector('#hills button[value="'+i+'"]').click()
window.frame()
const out=[document.querySelector('#location').textContent,document.querySelector('#stats').textContent,!document.querySelector('#hills').open]
document.querySelector('#pause').click();document.querySelector('#home').click()
return out
},i)
require('node:assert/strict').equal(result[0],({0:'SILK VALLEY',1:'AMBER RIDGE',6:'RAZOR CREST'})[i])
require('node:assert/strict').ok(result[2]&&result[1].startsWith('HILL 1'))
console.log(result[0],'passed')}
await p.setViewportSize({width:390,height:844})
await p.evaluate(()=>window.frame())
await p.screenshot({path:'/tmp/mob.png'})
}finally{await b.close()}
})()
