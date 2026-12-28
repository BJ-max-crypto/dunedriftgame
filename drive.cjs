const {chromium}=require('playwright');
(async()=>{
let b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
let p=await b.newPage({viewport:{width:720,height:450}})
p.on('pageerror',console.error);p.on('console',m=>{if(m.type()==='error')console.log(m.text())})
await p.addInitScript(()=>{
 let ms=1000
 performance.now=()=>ms
 window.requestAnimationFrame=f=>window.next=f
 window.step=n=>{while(n--){ms+=50;window.next()}}
 let render=WebGL2RenderingContext.prototype.drawElements
 WebGL2RenderingContext.prototype.drawElements=function(...args){if(!window.skip)render.apply(this,args)}
})
await p.route('**/Dune-Drift.html',async route=>{
 let res=await route.fetch();let s=await res.text()
 await route.fulfill({response:res,body:s.replace(/([\w$]+\([\w$]+\))(?=\}\w+\(\))/g,'window.skip||$1')})
})
await p.goto('http://localhost:5173/Dune-Drift.html')
await p.waitForTimeout(1600)
await p.evaluate(()=>step(1))
await p.screenshot({path:'scratch/menu.jpg'})


await p.evaluate(()=>{carMode.click();step(1)})
await p.screenshot({path:'scratch/buggy.jpg'})
console.log(await p.evaluate(()=>{
 window.skip=true;start.click();document.querySelector('#hills[open] button[value="1"]')?.click()
 const key=(code,down)=>dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code}))
 key('KeyW',true);step(20);key('KeyW',false);let throttle=stats.innerText
 key('KeyS',true);step(35);key('KeyS',false);let stop=stats.innerText
 if(!stop.includes('·    0 KM/H')&&!stop.includes('· 0 KM/H'))throw Error(stop)
 step(30);window.skip=false;step(1);return [throttle,stop]
}))
await p.screenshot({path:'scratch/driving.jpg'})
console.log(await p.evaluate(()=>{
window.skip=true
const until=f=>{for(let i=0;i<4000;i++){step(1);if(f())return}throw Error('timeout '+stats.innerText+info.innerText)}
start.click()
until(()=>info.innerText.includes('ROCK HIT'))
window.skip=false;step(1);return info.innerText
}))
await p.screenshot({path:'scratch/crash.jpg'})
console.log(await p.evaluate(()=>{
window.skip=true
const until=f=>{for(let i=0;i<4500;i++){step(1);if(f())return}throw Error('timeout '+stats.innerText+info.innerText)}
restart.click();step(2);if(!stats.innerText.includes('0 / 1800'))throw Error('restart')
until(()=>info.innerText.includes('ROCK HIT'))
home.click();if(start.innerText!=='START RUN')throw Error('home')
start.click()
let hits=0
for(let i=0;i<2;i++){
 until(()=>{
 if(info.innerText.includes('ROCK HIT')){
  hits++;start.click();step(105);if(!document.querySelector('#count'))throw Error('early resume')
  step(18);if(!info.hidden)throw Error('no resume')
 }
 return info.innerText.includes('COMPLETE')
 })
 step(205)
 if(!stats.innerText.includes('HILL '+(i+2)))throw Error('next '+stats.innerText)
}
return [hits,stats.innerText]
}))
await b.close()})()
