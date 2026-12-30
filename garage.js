import {opponent} from './opponents.js'
const $=s=>document.querySelector(s)
const read=(key,fallback)=>{
 try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
const save=(key,value)=>{
 try{localStorage.setItem(key,JSON.stringify(value));return true}catch{return false}
}
const today=()=>new Date().toISOString().slice(0,10)
const palette=[
 ['Sand',0xf2e6ce,0],['Carbon',0x19181b,0],['Slate',0x43546b,0],
 ['Clay',0xbb573d,0],['Olive',0x69714b,0],['Ice',0xb4dfff,7500],
 ['Oasis',0x41baa9,1000],['Ember',0xe85b30,3500],['Solar',0xffc454,15000],
 ['Plum',0x774765,0]
]
const parts=['Jacket','Pants','Mask','Helmet','Goggles','Board trim']
const defaults=[0xf2e6ce,0x302d30,0x18181c,0x141417,0x493128,null]
const legacy=[
 defaults,
 [0x41baa9,0x142737,0x143535,0x141417,0x493128,0x41baa9],
 [0xe85b30,0x322532,0x802820,0xe85b30,0x493128,0xe85b30],
 [0xb4dfff,0x283451,0x396195,0xb4dfff,0x493128,0xb4dfff],
 [0xffc454,0x2c2022,0x80552b,0xffc454,0x493128,0xffc454]
]
const worlds=[['Amber',0],['White sands',1800],['Moonlight',10000]]
const goals=['Land three scoring jumps','Finish without hitting a rock','Earn 500 points on one hill']
const badgeNames=['Airborne','Spin master','Untouchable','Dune master']
const courses=[[0,'Silk Valley'],[1,'Amber Ridge'],[6,'Razor Crest']]
export function garage({studio,scene,rider,car,deck,lookout,gear,refresh,startRun,getMode,terrain,sky}){
 const key='dune-garage-v1'
 const profile=read(key,{xp:gear.lifetime(),suit:0,world:0,badges:[],ghost:false,share:false})
 // Preserve saved theme IDs when a theme is retired.
 const worldIds=[0,1,3]
 if(!worldIds.includes(profile.world)) profile.world=0
 const dayGoal=()=>Math.floor(Date.parse(today())/86400000)%goals.length
 const originalAngle=lookout.rotation.y
 profile.colors??=[...(legacy[profile.suit]||defaults)]
 const meter=document.createElement('div')
 meter.id='riderLevel'
 document.body.append(meter)
 const shells=[rider,lookout].map(model=>model.getObjectByName('helmet'))
 const fabrics=new Map()
 for(const model of [rider,lookout])model.traverse(part=>{
   if(!part.isMesh)return
   const hex=part.material.color.getHex()
   const slot=[0x222126,0x111115,0x17171a].includes(hex)?2:defaults.indexOf(hex)
   if(slot>=0)fabrics.set(part.material,slot)
 })
 let turn=0
 function rotate(){
   lookout.rotation.y=-.48+turn*Math.PI/180
   refresh()
 }
 function apply(){
   const colors=profile.colors
   for(const [material,slot] of fabrics)material.color.setHex(colors[slot])
   for(const shell of shells){
     const helmet=colors[3]!==defaults[3]
     shell.scale.set(helmet?.15:.129,helmet?.131:.117,helmet?.167:.147)
   }
   ;[studio.top,studio.pants,studio.mask,studio.shell,studio.visor].forEach((material,i)=>material.color.setHex(colors[i]))
   gear.accent(colors[5])
   studio.accent.color.copy(deck.children[2].material.color)
   terrain.userData.world.value=profile.world
   sky.world.value=profile.world
   refresh()
 }
 apply()
 const button=document.createElement('button')
 button.id='garageButton'
 button.textContent='RIDER STUDIO'
 $('header').insertBefore(button,$('#pause'))
 const panel=document.createElement('dialog')
 panel.id='garage'
 panel.setAttribute('aria-label','Rider Studio')
 document.body.append(panel)
 const photo=document.createElement('button')
 photo.id='photo'
 photo.textContent='PHOTO'
 photo.title='Save a clean photo (F)'
 $('header').insertBefore(photo,$('#pause'))
 let shot=false
 photo.onclick=()=>{shot=true;refresh()}
 document.addEventListener('keydown',event=>{
   if(event.code==='KeyF'&&!event.repeat&&!photo.hidden&&!document.querySelector('dialog[open]'))photo.click()
 })
 const shareButton=document.createElement('button')
 shareButton.id='challenge'
 shareButton.textContent='CHALLENGE A FRIEND'
 $('.actions').before(shareButton)
 const target=document.createElement('div')
 target.id='target'
 document.body.append(target)
 let challenge=null
 const match=location.hash.match(/^#beat=(\d{1,5})-([01])-(\d{1,6})$/)
 if(match&&+match[1]<=10000){
   challenge={hill:+match[1],car:!!+match[2],score:+match[3]}
   target.innerHTML='<button>BEAT '+challenge.score+' PTS · '+(challenge.car?'BUGGY':'BOARD')+'</button>'
   target.firstChild.onclick=()=>startRun(challenge.hill,challenge.car)
 }
 let tab='Rider',course=1,sort='score',request=0
 function choices(list,field){
   return list.map(([name,cost],index)=>{
     const i=field==='world'?worldIds[index]:index
     const locked=profile.xp<cost
     return '<button data-'+field+'="'+i+'" '+(locked?'disabled':'')+' aria-pressed="'+(profile[field]===i)+'">'+name+'<small>'+(locked?cost.toLocaleString()+' XP':profile[field]===i?'Equipped':'Equip')+'</small></button>'
   }).join('')
 }
 function render(){
   const id=++request
   panel.innerHTML=`<div class="garageTop"><strong>RIDER STUDIO</strong><button id="leaveGarage">BACK</button></div>
   <div class="tabs">${['Rider','Dunes','Goals','Ranks'].map(name=>'<button data-tab="'+name+'" aria-pressed="'+(name===tab)+'">'+name+'</button>').join('')}</div>
   <section></section>`
   const section=panel.querySelector('section')
   if(tab==='Rider'){
     section.innerHTML=parts.map((name,slot)=>{
       const options=[['Original',defaults[slot],0],...palette.filter(item=>item[1]!==defaults[slot])]
       if(!options.some(item=>item[1]===profile.colors[slot]))options.push(['Classic',profile.colors[slot],0])
       const current=options.find(item=>item[1]===profile.colors[slot])
       const swatches=options.map(([label,color,cost])=>{
         const locked=profile.xp<cost
         const title=name+' · '+label+(locked?' · '+cost.toLocaleString()+' XP':'')
         const paint=color===null?'linear-gradient(45deg,#222 50%,white 50%)':'#'+color.toString(16).padStart(6,'0')
         return `<button class="swatch" data-slot="${slot}" data-color="${color}" aria-label="${title}" title="${title}" style="--tone:${paint}" aria-pressed="${color===profile.colors[slot]}" ${locked?'disabled':''}></button>`
       }).join('')
       return `<div class="part"><b>${name}</b><span>${current[0]}</span></div><div class="swatches">${swatches}</div>`
     }).join('')+`<label>Rotate<input type="range" min="-180" max="180" value="${turn}" id="turnRider"></label><button id="resetKit">Restore original outfit</button>`
     $('#turnRider').oninput=e=>{turn=Number(e.target.value);rotate()}
   }
   if(tab==='Dunes'){
     section.innerHTML=choices(worlds,'world')+`<label><input type="checkbox" id="ghost" ${profile.ghost?'checked':''}> Race my fastest ghost</label><p>Solo runs only. Finish a hill to record a replay for that hill and vehicle.</p>`
     $('#ghost').onchange=e=>{profile.ghost=e.target.checked;save(key,profile)}
   }
   if(tab==='Goals'){
     section.innerHTML=`<h3>Daily challenge · 300 XP</h3><p>${goals[dayGoal()]} · ${profile.day===today()?'Complete':'Resets at midnight UTC'}</p>
     <h3>Badges</h3>${['Land a scoring jump','Land three spins in one run','Finish clean','Reach 10,000 XP'].map((goal,i)=>'<p><b>'+(profile.badges.includes(i)?'✓ ':'')+badgeNames[i]+'</b> · '+goal+'</p>').join('')}
     <p>Land consecutive 360 jumps for up to 2× spin points. A missed trick or crash ends the chain.</p>`
   }
   if(tab==='Ranks'){
     section.innerHTML=`<h3>Global today · ${getMode()?'Buggy':'Board'}</h3>
     <select aria-label="Hill">${courses.map(([i,name])=>'<option value="'+i+'" '+(course===i?'selected':'')+'>'+name+'</option>').join('')}</select>
     <div class="tabs"><button data-sort="score" aria-pressed="${sort==='score'}">Points</button><button data-sort="time" aria-pressed="${sort==='time'}">Fastest</button></div>
     <label><input id="publishScore" type="checkbox" ${profile.share?'checked':''}> Share future results</label>
     <p>Publishes your score and time under a generated rider ID. Rankings reset daily at midnight UTC.</p><div id="leaders">Loading…</div>`
     section.querySelector('select').onchange=e=>{course=Number(e.target.value);render()}
     $('#publishScore').onchange=e=>{profile.share=e.target.checked;save(key,profile)}
     rank({hill:course,car:getMode()}).then(rows=>{
       if(id!==request)return
       const list=$('#leaders')
       list.textContent=rows.length?'':'No finishes yet today.'
       rows.sort((a,b)=>sort==='score'?b.score-a.score:a.time-b.time).slice(0,10).forEach((row,i)=>{
         const line=document.createElement('p')
         line.textContent=(i+1)+' · '+(row.player===profile.id?'You':row.player)+' · '+(sort==='score'?row.score+' pts':row.time.toFixed(2)+' s')
         list.append(line)
       })
     }).catch(()=>{if(id===request)$('#leaders').textContent='Rankings unavailable. Try again later.'})
   }
 }
 async function rank(body){
   const response=await fetch('/api/scores',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
   if(!response.ok)throw Error('Scores unavailable')
   return response.json()
 }
 button.onclick=()=>{
   for(const part of lookout.children)part.visible=part===studio.model
   turn=0;rotate();apply();render();panel.showModal()
 }
 panel.onclose=()=>{
   for(const part of lookout.children)part.visible=part!==studio.model
   lookout.rotation.y=originalAngle;refresh()
 }
 panel.onclick=e=>{
   const control=e.target.closest('button')
   if(!control)return
   if(control.id==='leaveGarage'){panel.close();return}
   if(control.dataset.tab)tab=control.dataset.tab
   if(control.dataset.sort)sort=control.dataset.sort
   if(control.dataset.slot!==undefined||control.id==='resetKit'){
     if(control.id==='resetKit')profile.colors=[...defaults]
     else profile.colors[Number(control.dataset.slot)]=JSON.parse(control.dataset.color)
     save(key,profile);apply()
   }
   for(const field of ['world']){
     if(control.dataset[field]!==undefined){
       profile[field]=Number(control.dataset[field])
       save(key,profile);apply()
     }
   }
   refresh();render()
 }
 let track=[],best=null,index=0,ghost=null,chain=0,hits=0,trackKey,activeChallenge
 const ghosts=new Map()
 const nextRotation=rider.quaternion.clone()
 function replayModel(source){
   if(ghosts.has(source))return ghosts.get(source)
   const copy=opponent(source,deck)
   for(const part of copy.children){
     part.material=part.material.clone()
     part.material.transparent=true
     part.material.opacity=.25
     part.material.depthWrite=false
     part.material.color.setHex(0xb6faff)
     part.castShadow=false
   }
   ghosts.set(source,copy);scene.add(copy)
   return copy
 }
 return {
   menu(mode){
     button.hidden=meter.hidden=mode!=='home'
     if(mode==='home'){
       meter.innerHTML=`<strong>LEVEL ${1+Math.floor(profile.xp/1000)}</strong><span>${profile.xp.toLocaleString()} XP</span><i style="--progress:${profile.xp%1000/10}%"></i>`
     }
     photo.hidden=mode!=='play'&&mode!=='pause'
     shareButton.hidden=mode!=='end'&&mode!=='result'
     target.hidden=!challenge||mode!=='home'
     if(mode==='home'&&ghost)ghost.visible=false
   },
   start(hill,driving){
     if(ghost)ghost.visible=false
     track=[];index=chain=hits=0
     trackKey='dune-replay-'+hill+'-'+Number(driving)
     best=read(trackKey,null)
     activeChallenge=challenge?.hill===hill&&challenge.car===driving?challenge:null
     ghost=null
   },
   crash(){hits++;chain=0},
   landing(spins,total){
     chain=spins?Math.min(5,chain+1):0
     const extra=spins*45*Math.max(0,chain-1)
     profile.xp+=total+extra
     if(total||extra)save(key,profile)
     return extra
   },
   record(t,model,driving){
     if(track.length<7200&&(!track.length||t-track.at(-1)[0]>=.067)){
       track.push([t,...model.position.toArray(),...model.quaternion.toArray()].map(n=>+n.toFixed(4)))
     }
     if(!profile.ghost||!best?.frames?.length)return
     ghost??=replayModel(driving?car:rider)
     const frames=best.frames
     while(index+1<frames.length&&frames[index+1][0]<=t)index++
     const a=frames[index],b=frames[index+1]
     ghost.visible=!!b
     if(!b)return
     const u=Math.max(0,(t-a[0])/(b[0]-a[0]))
     ghost.position.set(...[1,2,3].map(i=>a[i]+u*(b[i]-a[i])))
     ghost.quaternion.fromArray(a,4).slerp(nextRotation.fromArray(b,4),u)
   },
   finish({hill,driving,points,run,multi}){
     if(ghost)ghost.visible=false
     if(!multi&&track.length&&track.length<7200&&(!best||run.time<best.time))save(trackKey,{time:run.time,frames:track})
     const messages=[]
     if(!multi&&activeChallenge)messages.push(points>activeChallenge.score?'Challenge won':'Target · '+activeChallenge.score+' pts')
     if(profile.day!==today()&&[run.jumps>=3,!hits,points>=500][dayGoal()]){
       profile.day=today();profile.xp+=300;messages.push('Daily goal · +300 XP')
     }
     ;[run.jumps>0,run.spins>=3,!hits,profile.xp>=10000].forEach((earned,i)=>{
       if(earned&&!profile.badges.includes(i)){profile.badges.push(i);messages.push(badgeNames[i])}
     })
     if(profile.share){
       profile.id??='Rider '+crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8,'0').toUpperCase()
       rank({hill,car:driving,player:profile.id,score:points,time:run.time}).catch(()=>{})
     }
     save(key,profile)
     const url=location.origin+location.pathname+'#beat='+hill+'-'+Number(driving)+'-'+points
     shareButton.textContent='CHALLENGE A FRIEND'
     shareButton.onclick=async()=>{
       try{await navigator.clipboard.writeText(url);shareButton.textContent='LINK COPIED'}
       catch{prompt('Copy challenge link',url)}
     }
     if(messages.length){
       const note=document.createElement('div')
       note.className='detail';note.textContent=messages.join(' · ')
       $('#info').append(note)
     }
   },
   capture(canvas){
     if(!shot)return
     shot=false
     canvas.toBlob(blob=>{
       if(!blob)return
       const link=document.createElement('a')
       link.download='Dune-Drift.png';link.href=URL.createObjectURL(blob)
       link.click();setTimeout(()=>URL.revokeObjectURL(link.href),5000)
     })
   }
 }
}
