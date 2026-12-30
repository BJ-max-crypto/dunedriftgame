import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Continuous garment profiles, with each ring offset along the resting limb.
export function studioModel({lookout,deck,group,mesh,oval}){
 const model=group(lookout)
 model.visible=false
 const cloth=color=>new T.MeshStandardMaterial({color,roughness:.91,side:T.DoubleSide})
 const top=cloth(0xf2e6ce),pants=cloth(0x302d30),mask=cloth(0x161619)
 const trim=cloth(0x242328),accent=cloth(0xedac58),shell=cloth(0x19181b)
 const visor=new T.MeshStandardMaterial({color:0xf39a43,roughness:.21,metalness:.54})
 function box(root,material,x,y,z,w,h,d,r=.008){
   return mesh(root,new RoundedBoxGeometry(w,h,d,3,r),material,x,y,z)
 }
 function form(root,material,rows,fold=.003){
   const positions=[],indices=[]
   rows.forEach(([y,w,d,x=0,z=0],row)=>{
     for(let i=0;i<40;i++){
       const a=i*Math.PI/20
       const wrinkle=fold*(Math.sin(7*a+row*.43)+.5*Math.cos(13*a-row))
       positions.push(x+(w+wrinkle)*Math.cos(a),y+fold*Math.sin(a*3+row),z+(d+wrinkle)*Math.sin(a))
       const j=row*40+i,k=row*40+(i+1)%40
       if(row)indices.push(j-40,j,k,k,k-40,j-40)
     }
   })
   const geo=new T.BufferGeometry()
   geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
   geo.setIndex(indices)
   geo.computeVertexNormals()
   return mesh(root,geo,material,0,0,0)
 }
 form(model,top,[[.81,.19,.123],[.83,.208,.136],[.85,.204,.131],[.88,.209,.135],[.91,.186,.121],[.935,.199,.124],[.99,.177,.113],[1.08,.181,.119],[1.2,.207,.135],[1.29,.216,.126],[1.34,.211,.112],[1.375,.165,.094],[1.4,.078,.075]],.005)
 form(model,pants,[[.72,.154,.094],[.78,.195,.123],[.89,.177,.11]])
 box(model,trim,0,1.158,-.126,.009,.418,.012)
 box(model,accent,.107,1.243,-.12,.078,.016,.012).rotation.y=-.32
 box(model,trim,-.103,1.18,-.124,.105,.124,.023).rotation.y=.34
 box(model,accent,-.11,1.207,-.143,.044,.009,.01).rotation.y=.34
 for(const sign of [-1,1]){
   const leg=group(model,sign*.102,0,sign*.056)
   form(leg,pants,[[.12,.066,.069,.082],[.17,.074,.077,.082],[.19,.087,.089,.078],[.22,.077,.085,.075],[.26,.085,.09,.072],[.31,.079,.083,.065],[.44,.081,.084,.052,-.025],[.46,.093,.088,.05,-.03],[.5,.086,.096,.045,-.04],[.53,.093,.098,.04,-.034],[.68,.107,.109,.02],[.8,.095,.098,0,-sign*.04],[.86,.074,.085,0,-sign*.056]].map(([y,w,d,x=0,z=0])=>[y,w,d,x*sign,z]),.004)
   box(leg,pants,sign*.12,.628,0,.049,.155,.152,.016)
   box(leg,trim,sign*.14,.68,0,.017,.026,.15)
   const boot=group(leg,.082*sign,0,0)
   boot.rotation.y=-sign*.16
   box(boot,trim,0,.074,-.044,.156,.127,.29,.048)
   box(boot,mask,0,.027,-.045,.164,.044,.296,.019)
   box(boot,trim,0,.141,0,.148,.124,.155,.026)
   for(let i=0;i<3;i++)box(boot,accent,0,.118+i*.018,-.115+i*.018,.091,.008,.013)
   const arm=group(model,sign*.205,0,0)
   const sleeve=[[.805,.046,.048,.085,-.102],[.85,.05,.05,.09,-.088],[.872,.062,.058,.092,-.078],[.92,.061,.065,.089,-.063],[1,.069,.066,.08,-.024],[1.04,.074,.071,.075,-.012],[1.065,.067,.068,.069],[1.145,.079,.084,.062],[1.24,.088,.091,.045],[1.302,.082,.084,.025],[1.352,.052,.061,.003],[1.367,.01,.01,-.014]]
   form(arm,top,sleeve.map(([y,w,d,x=0,z=0])=>[y,w,d,x*sign,z]))
   form(arm,trim,[[.794,.049,.051,.084*sign,-.106],[.846,.054,.055,.09*sign,-.09]],.001)
   box(arm,mask,sign*.083,.748,-.112,.078,.145,.094,.034)
   oval(arm,trim,sign*.052,.752,-.155,.023,.046,.022)
   box(arm,trim,sign*.127,1.214,0,.016,.078,.09).rotation.z=sign*.22
   box(arm,accent,sign*.137,1.22,0,.008,.014,.065)
 }
 const face=group(model,0,1.4,0)
 face.rotation.y=.24
 form(face,mask,[[-.071,.135,.116],[-.039,.149,.123],[-.01,.126,.122],[.014,.13,.116],[.039,.092,.094],[.067,.093,.114,0,-.015],[.11,.102,.119,0,-.016],[.169,.111,.116],[.235,.092,.101]],.003)
 for(let i=0;i<3;i++)oval(face,mask,0,-.025+i*.021,0,.146-i*.008,.031,.128).rotation.z=.16-i*.14
 form(face,shell,[[.154,.12,.135],[.205,.127,.146],[.25,.116,.134],[.287,.082,.099],[.308,.033,.04],[.312,.001,.001]],.0006)
 box(face,trim,0,.156,-.106,.227,.094,.085,.035)
 box(face,visor,0,.156,-.127,.211,.072,.068,.031)
 for(const sign of [-1,1]){
   box(face,trim,sign*.114,.157,0,.023,.041,.217)
   box(face,accent,sign*.127,.157,-.044,.009,.021,.045)
 }
 const board=group(model,-.56,.89,.13)
 board.rotation.set(-Math.PI/2,0,1.48,'ZYX')
 for(const part of deck.children.slice(0,4))board.add(part.clone())
 model.traverse(part=>part.castShadow=true)
 return {model,top,pants,mask,accent,shell,visor}
}
