const assert=require('node:assert/strict')
const {graphics}=require('node:module').createRequire(__filename)('./performance.js')
const renderer={
 getContext:()=>({getExtension:()=>null}),
 setDrawingBufferSize:(w,h,r)=>{renderer.pixels=Math.floor(w*r)*Math.floor(h*r)}
}
const control={value:'auto',blur(){}},camera={updateProjectionMatrix(){}}
Object.assign(global,{innerWidth:3840,innerHeight:2160,devicePixelRatio:2,document:{querySelector:()=>control},addEventListener(){}})
const display=graphics(renderer,camera)
assert(renderer.pixels<=900000)
for(let i=0;i<5;i++)display.tick(.05,true)
assert(renderer.pixels<=310000)
for(let i=0;i<5;i++)display.tick(.05,true)
assert(renderer.pixels<=150000)
for(let i=0;i<900;i++)display.tick(1/60,true)
assert.equal(display.quality,1)
control.value='fast';control.onchange()
assert(renderer.pixels<=310000)
control.value='high';control.onchange()
assert.equal(display.quality,1)
assert(renderer.pixels<=2100000)
console.log('4K budgets, automatic recovery and manual presets passed')
