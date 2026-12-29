// Bake rain-driven erosion into four small relief maps at initialization.
export function mountainRelief(){
 const size=128, layers=4
 const pixels=new Uint8Array(size*size*layers*4)
 let seed=19271
 const random=()=> (seed=seed*16807%2147483647)/2147483647
 for(let layer=0;layer<layers;layer++){
   const rock=new Float32Array(size*size)
   const cut=new Float32Array(rock.length)
   for(let z=0;z<size;z++){
     for(let x=0;x<size;x++){
       rock[z*size+x]=1-z/size+.085*Math.sin(x*.19+z*.045+layer)
         +.035*Math.sin(x*.43-z*.18)+.015*Math.cos(x*.81+z*.29)
     }
   }
   for(let drop=0;drop<8500;drop++){
     let cell=(random()*rock.length)|0
     let sediment=0,water=1
     for(let step=0;step<36&&cell<rock.length-size;step++){
       const x=cell%size
       const downhill=[cell+size,cell+size+(x>0?-1:0),cell+size+(x<size-1?1:0)]
       const next=downhill.reduce((low,index)=>rock[index]<rock[low]?index:low,cell)
       if(next===cell){rock[cell]+=sediment;cut[cell]-=sediment;break}
       const capacity=(rock[cell]-rock[next])*water*.32
       const exchange=Math.min(.004,(capacity-sediment)*.28)
       rock[cell]-=exchange
       cut[cell]+=exchange
       sediment+=exchange
       water*=.96
       cell=next
     }
   }
   for(let index=0;index<rock.length;index++){
     pixels[(layer*rock.length+index)*4]=Math.round(255*Math.min(1,Math.max(0,.42+cut[index]*8)))
   }
 }
 return pixels
}
