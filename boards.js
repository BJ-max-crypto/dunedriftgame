// Each board earns its own progress on landed tricks and jumps.
const models=[
 ['Sirocco','#af4228','#ffe18d','Carve',.055,.006,.008],
 ['Mirage','#116568','#88f5df','Glide',.01,.035,.006],
 ['Eclipse','#312b50','#efacfa','Air',.012,.005,.045]
]
const key='dune-drift-quiver-v1'
export function quiver(deck){
 let racePaint=null,selected=0,xp=[0,0,0]
 try{
   const saved=JSON.parse(localStorage.getItem(key))
   if(models[saved?.selected] && Number.isInteger(saved.selected))selected=saved.selected
   xp=xp.map((_,i)=>Math.max(0,Number(saved?.xp?.[i])||0))
 }catch{}
 const picker=document.querySelector('#picker')
 const levels=[0,500,1500]
 const tier=()=>levels.filter(n=>xp[selected]>=n).length
 function update(){
   const [name,base,stripe,skill]=models[selected],level=tier()
   deck.children[1].material.color.set(racePaint||base)
   for(const i of [2,3])deck.children[i].material.color.set(stripe)
   picker.style.setProperty('--paint',base)
   picker.style.setProperty('--stripe',stripe)
   picker.querySelector('b').textContent=name+' · LV '+level
   picker.querySelector('small').textContent=skill+' · '+(level===3?'Max level':xp[selected]+' / '+levels[level]+' XP')
   picker.querySelector('i').style.width=(level===3?100:100*xp[selected]/levels[level])+'%'
   try{localStorage.setItem(key,JSON.stringify({selected,xp}))}catch{}
 }
 for(const button of picker.querySelectorAll('button'))button.onclick=()=>{
   selected=(selected+models.length+Number(button.value))%models.length
   update()
 }
 update()
 return {
   paint(color){racePaint=color;update()},
   bonus:i=>models[selected][4+i]*(1+.5*(tier()-1)),
   earn(points){
     const before=tier()
     xp[selected]+=points
     update()
     return tier()>before?'  ·  '+models[selected][0].toUpperCase()+' LV '+tier():''
   }
 }
}
