// The wallet spends landed points. Board XP and run scores never decrease.
const models=[
 ['Sirocco','#af4228','#ffe18d','Carve',.055,.006,.008,0],
 ['Mirage','#116568','#88f5df','Glide',.06,.035,.012,8000],
 ['Eclipse','#312b50','#efacfa','Air',.065,.04,.045,18000]
]
const key='dune-drift-quiver-v2'
const valid=n=>Number.isSafeInteger(n)&&n>=0
const fmt=n=>n.toLocaleString('en-US')
export function quiver(deck){
 let accent=null,racePaint=null,selected=0,xp=[0,0,0],owned=[true,false,false],balance=0
 try{
   const current=JSON.parse(localStorage.getItem(key))
   const saved=current||JSON.parse(localStorage.getItem('dune-drift-quiver-v1'))
   xp=xp.map((_,i)=>valid(saved?.xp?.[i])?saved.xp[i]:0)
   owned=owned.map((free,i)=>free||current?.owned?.[i]===true)
   balance=current?(valid(current.balance)?current.balance:0):xp.reduce((a,b)=>a+b,0)
   if(valid(saved?.selected)&&owned[saved.selected])selected=saved.selected
 }catch{}
 let preview=selected
 const picker=document.querySelector('#picker')
 const buy=picker.querySelector('#buy')
 const levels=[0,500,1500]
 const tier=()=>levels.filter(n=>xp[selected]>=n).length
 function save(){
   try{localStorage.setItem(key,JSON.stringify({selected,xp,balance,owned}))}catch{}
 }
 function update(){
   const [name,base,stripe,skill,,,,price]=models[preview],level=tier()
   const locked=!owned[preview]
   deck.children[1].material.color.set(racePaint||models[selected][1])
   for(const i of [2,3])deck.children[i].material.color.set(accent||models[selected][2])
   picker.style.setProperty('--paint',base)
   picker.style.setProperty('--stripe',stripe)
   picker.querySelector('b').textContent=name+' · '+(locked?'Locked':'LV '+level)
   picker.querySelector('small').textContent=skill+' · '+(locked?fmt(price)+' pts':level===3?'Max level':xp[selected]+' / '+levels[level]+' XP')
   picker.querySelector('i').style.width=(locked?Math.min(100,100*balance/price):level===3?100:100*xp[selected]/levels[level])+'%'
   picker.querySelector('output').textContent=fmt(balance)+' pts'
   buy.disabled=!locked||balance<price
   buy.textContent=!locked?'Equipped':buy.disabled?fmt(price-balance)+' to go':'Buy · '+fmt(price)
   picker.querySelector('#riding').textContent=locked?'Riding '+models[selected][0]:''
 }
 for(const button of picker.querySelectorAll('button[value]'))button.onclick=()=>{
   preview=(preview+models.length+Number(button.value))%models.length
   if(owned[preview]){selected=preview;save()}
   update()
 }
 buy.onclick=()=>{
   const price=models[preview][7]
   if(owned[preview]||balance<price)return
   balance-=price
   owned[preview]=true
   selected=preview
   save();update()
 }
 save();update()
 return {
   accent(value){accent=value;update()},
   lifetime:()=>xp.reduce((sum,value)=>sum+value,0),
   paint(color){racePaint=color;update()},
   bonus:i=>models[selected][4+i]*(1+.5*(tier()-1)),
   earn(points){
     if(!valid(points)||!points)return ''
     const before=tier()
     xp[selected]+=points
     balance+=points
     save();update()
     return tier()>before?'  ·  '+models[selected][0].toUpperCase()+' LV '+tier():''
   }
 }
}
