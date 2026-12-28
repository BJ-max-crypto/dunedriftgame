// Cap the actual drawing buffer as well as the intermediate targets.
// Text, controls and video retain their native CSS resolution.
export function graphics(renderer,camera){
 const control=document.querySelector('#graphics')
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
 const software=ext && /swiftshader|llvmpipe|software|basic render/i.test(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
 const key='dune-graphics'
 try{const saved=localStorage.getItem(key);if(['auto','fast','high'].includes(saved))control.value=saved}catch{}
 const budgets=[150000,310000,540000,900000,1440000,2100000]
 const quality=[.43,.54,.66,.8,.91,1]
 let tier,frames,sum,slow,hold,dirty=true
 function resize(){
   const area=innerWidth*innerHeight
   const native=Math.min(1.6,devicePixelRatio)
   const floor=Math.min(native,Math.sqrt(96000/Math.max(1,area)))
   const ratio=Math.max(floor,Math.min(quality[tier]*native,Math.sqrt(budgets[tier]/Math.max(1,area))))
   camera.aspect=innerWidth/innerHeight
   camera.updateProjectionMatrix()
   renderer.setDrawingBufferSize(innerWidth,innerHeight,Math.max(ratio,1/Math.min(innerWidth,innerHeight)))
   dirty=true
 }
 function reset(){
   tier=control.value==='high'?5:software?0:control.value==='fast'?1:3
   frames=sum=slow=hold=0
   resize()
 }
 control.onchange=()=>{
   try{localStorage.setItem(key,control.value)}catch{}
   control.blur();reset()
 }
 addEventListener('resize',resize)
 reset()
 return {
   get quality(){return quality[tier]},
   get dirty(){return dirty},
   tick(dt,playing){
     dirty=false
     if(!playing||dt<=0){frames=sum=slow=0;return}
     // Require consecutive misses so shader compilation doesn't set the tier.
     slow=dt>.036?slow+1:0
     sum+=dt;frames++
     if(hold>0)hold--
     if(slow<5 && frames<24)return
     const avg=sum/frames
     const ceiling=control.value==='fast'?1:control.value==='high'?5:software?0:5
     let next=tier
     if(slow>=5||avg>.022){
       next=Math.max(0,tier-(avg>.04?2:1))
       hold=180
     }else if(!hold && avg<.0176 && tier<ceiling){
       next=tier+1;hold=120
     }
     frames=sum=slow=0
     if(next!==tier){tier=next;resize()}
   }
 }
}
