export function scoreChart(scores){
 const minimum=Math.min(0,scores.reduce((low,score)=>Math.min(low,score),0))
 const maximum=scores.reduce((high,score)=>Math.max(high,score),minimum+1)
 const x=index=>64+(scores.length===1?117:index*234/(scores.length-1))
 const y=score=>118-98*(score-minimum)/(maximum-minimum)
 const positions=scores.map((score,index)=>[x(index),y(score)])
 const dots=positions.map(([cx,cy],index)=>
   `<circle cx="${cx}" cy="${cy}" r="${index===scores.length-1?4:2.5}"><title>Run ${index+1}: ${scores[index]} points</title></circle>`).join('')
 const ticks=[...new Set([minimum,Math.round((minimum+maximum)/2),maximum])]
 return `<figure class="score-history">
 <figcaption>Score history · ${scores.length} ${scores.length===1?'run':'runs'}</figcaption>
 <svg viewBox="0 0 316 157" role="img" aria-label="Score by run. Latest run: ${scores.at(-1)} points.">
 <text x="12" y="12">Points</text>
 ${ticks.map(score=>`<path class="gridline" d="M60 ${y(score)}H298"/><text x="54" y="${y(score)+3}" text-anchor="end">${score}</text>`).join('')}
 <g class="score-trend">
 <polyline points="${positions.map(point=>point.join(',')).join(' ')}"/>
 ${dots}
 </g>
 <text x="${x(0)}" y="134" text-anchor="middle">1</text>
 ${scores.length>1?`<text x="298" y="134" text-anchor="end">${scores.length}</text>`:''}
 <text x="181" y="151" text-anchor="middle">Run number</text>
 </svg></figure>`
}
