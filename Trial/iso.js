let isoMode=true,showLabels=true
// Lot centres lie on half-cell depth boundaries. Walkers are appended after
// the lots, so ties are in front and a point just above a centre stays behind.
function groundDepth(rowSum){return 10+Math.floor(2*rowSum)}
// paint() removes the overlay on every redraw. Only a live selection reattaches it.
let moveGrid
function showMoveGrid(board){
 if(!moveGrid){
 moveGrid=document.createElement('div')
 moveGrid.className='moveGrid'
 const lines=Array.from({length:9},(_,i)=>`M${i} 0v8M0 ${i}h8`).join('')
 moveGrid.innerHTML=`<svg viewBox="0 0 1650 1360" aria-hidden="true">
 <g transform="matrix(100 78 -100 78 825 74)" fill="none">
 <path d="${lines}" stroke="#344d38" stroke-opacity=".42" stroke-width=".032"/>
 <path d="${lines}" stroke="#fffce4" stroke-opacity=".88" stroke-width=".017"/>
 </g></svg>`
 }
 board.append(moveGrid)
}
// Sparse, fixed planting plan. An empty cell keeps its motif across moves and undo.
// 1 grass, 2/3 flowers, 4 stones, 5 shrub, 6 sapling. Dots leave clear lawn.
const meadowPlan=[
 '.2.1.6.4','4..5..1.','..3..2.5','16..41..',
 '..2.5..3','5..1.2..','.4....61','1..32..4'
]
// Each cell projects to a 100 × 78 diamond. The land polygon owns the
// pointer target, so rooftops never take clicks from the lot behind them.
function drawLot(t,i,j,b,s,report){
 const w=b?.w||1,h=b?.h||1,n=w+h
 const cx=i-j+(w-h)/2,cy=i+j+n/2
 const W=50*n,H=39*n
 Object.assign(t.style,{left:100*(8.25+cx-n/2)/16.5+'%',top:100*(.74+(cy-n/2)*.78)/13.6+'%',
 width:100*n/16.5+'%',height:100*n*.78/13.6+'%'})
 t.style.setProperty?.('--depth',groundDepth(cy))
 const svg=(cls,body)=>`<svg class="${cls}" viewBox="${-W/2} ${-H/2} ${W} ${H}" aria-hidden="true">${body}</svg>`
 const diamond=(inset,cls='')=>{
 const a=w-inset,c=h-inset
 return `<polygon class="${cls}" points="${25*(c-a)},${-19.5*(a+c)} ${25*(a+c)},${19.5*(a-c)} ${25*(a-c)},${19.5*(a+c)} ${-25*(a+c)},${19.5*(c-a)}"/>`
 }
 let content=svg('land',diamond(0))
 if(s.project&&!b){
 const kind=meadowPlan[j][i]
 if(kind!=='.'){
 const [x,y]=kind==='6'?[36,52]:[[31,50],[66,50],[50,32],[50,65]][(i*7+j*3+i*j)%4]
 // Sprite origin is 39% from its bottom. At 90% scale that is 45% of tile height.
 content+='<img class="sprite meadow meadow_'+kind+'_1x1" style="left:'+x+'%;bottom:'+(55-y)+'%" alt="">'
 }
 }
 if(b){
 const level=b.fam==='granary'?Math.min(3,s.stage):b.lvl
 const key=b.fam+'_'+level+'_'+w+'x'+h
 // Extra transparent space lets shadows cross the lot boundary. The ground
 // origin is 39% up from the image bottom for all valley sprites.
 const scale=s.project?1+1.4/n:1-.18/Math.min(w,h)
 const margin=s.project?0:b.fam==='house'?.01:.125
 const width=100*scale*(1+margin/n)
 const bottom=50*(1-scale)-100*scale*margin/(1.56*n)
 content+=`<img class="sprite ${key}" style="width:${width}%;bottom:${bottom}%" alt="">`
 }
 content+=svg('edge',diamond(.065))
 if(!b&&t.textContent)content+='<span class="hintmark">'+t.textContent+'</span>'
 if(b&&showLabels){
 const boosted=Object.keys(report.effects[b.id]||{}).length
 const label=b.fam==='granary'?projectStages[s.stage]+' '+s.grain+'/90':b.core?'村庄':'<b>'+b.lvl+'</b>'+badge(b,report)
 content+='<span class="flag '+(boosted?'boost':'')+'">'+label+'</span>'
 }
 t.innerHTML=content
}
