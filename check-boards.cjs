const assert=require('node:assert/strict')
const {quiver}=new Function('module',require('esbuild').buildSync({entryPoints:['boards.js'],write:false,format:'cjs'}).outputFiles[0].text+';return module.exports')({})
const buttons=[{value:-1},{value:1}],items={}
const picker={style:{setProperty(){}},querySelectorAll:()=>buttons,querySelector:k=>items[k]??={style:{}}}
global.document={querySelector:()=>picker}
let saved
global.localStorage={getItem:()=>saved,setItem:(_,data)=>saved=data}
const deck={children:Array.from({length:4},()=>({material:{color:{set(){}}}}))}
let q=quiver(deck)
for(let i=0;i<3;i++){
 const a=q.bonus(i)
 assert.equal(q.earn(499),'')
 assert.match(q.earn(1),/LV 2/)
 assert.match(q.earn(1000),/LV 3/)
 q=quiver(deck)
 assert.equal(q.bonus(i),2*a)
 buttons[1].onclick()
}
console.log('All three upgrades persisted')
