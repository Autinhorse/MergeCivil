// One continuous surface under the whole town. Distances in grid cells.
let streetCache='',roadSurface,roadSegments=[]
function landscape(board,s){
 if(!isoMode||!board.prepend)return
 const canvas=roadSurface??=document.createElement('canvas')
 canvas.className='terrain'
 board.prepend(canvas)
 const streets=s.buildings.map(b=>[b.x-origin,b.y-origin,b.w,b.h,b.fam])
 const key=JSON.stringify(streets)
 if(streetCache===key)return
 streetCache=key
 const unit=120
 canvas.width=16.5*unit;canvas.height=13.6*unit
 const ctx=canvas.getContext('2d')
 if(s.project){
  roadSegments=villagePaths(streets)
  return valleyGround(ctx,unit,streets,roadSegments)
 }
 ctx.setTransform(unit,unit*.78,-unit,unit*.78,unit*8.25,unit*.74)
 let seed=1234
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function dot(x,y,r,color){
 ctx.beginPath();ctx.ellipse(x,y,r,r*.7,random()*Math.PI,0,Math.PI*2)
 ctx.fillStyle=color;ctx.fill()
 }
 ctx.fillStyle='#99723f'
 ctx.fillRect(.03,.03,8,8)
 ctx.beginPath();ctx.rect(0,0,8,8);ctx.clip()
 ctx.fillStyle='#a6bc43';ctx.fillRect(0,0,8,8)
 for(let i=0;i<3100;i++)dot(random()*8,random()*8,.01+random()*.29,i%2?'#fff49711':'#54762710')
 for(let i=0;i<18500;i++){
 const x=random()*8,y=random()*8
 dot(x,y,.006+random()*.023,i%2?'#f8ee8877':'#607b2766')
 if(i%43===0){
 for(let j=0;j<3;j++){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-.045+j*.018,y-.008-j*.02);ctx.lineTo(x+.015,y);ctx.fillStyle=j===1?'#578428':'#7d982d';ctx.fill()
 }
 if(i%129===0)dot(x,y-.023,.016,'#fff4c3')
 }
 }
 // Draw every connected road as one path. Extend the soft verge beneath
 // both sprites, including the narrow shoulders of rectangular lots.
 const network=new Path2D()
 for(const [x,y,w,h] of streets)network.rect(x,y,w,h)
 ctx.lineJoin='round';ctx.lineCap='round'
 for(const [width,color] of [[.268,'#7f793944'],[.236,'#9d803d77'],[.211,'#c19250'],[.187,'#deb16b'],[.153,'#edc47e']]){
 ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke(network)
 }
 // The same deterministic grain spans intersections and shared plot edges.
 for(let i=0;i<38000;i++){
 const x=random()*8,y=random()*8
 const d=Math.min(Math.abs(x-Math.round(x)),Math.abs(y-Math.round(y)))
 if(d<.115&&streets.some(([a,b,w,h])=>x>=a-.11&&y>=b-.11&&x<=a+w+.11&&y<=b+h+.11&&
 Math.min(Math.abs(x-a),Math.abs(y-b),Math.abs(x-a-w),Math.abs(y-b-h))<.115)){
 dot(x,y,.004+random()*.017,i%2?'#ffe4a378':'#a866324f')
 }
 }

}

// Orthographic island. All yards and paths share one continuous ground plane.
function valleyGround(ctx,u,streets,segments){
 const sea=ctx.createLinearGradient(0,0,0,13.6*u)
 sea.addColorStop(0,'#d8f5ec');sea.addColorStop(.56,'#94e0e5');sea.addColorStop(1,'#62bcd8')
 ctx.fillStyle=sea
 ctx.beginPath();ctx.roundRect(0,0,16.5*u,13.6*u,.38*u);ctx.fill()
 ctx.lineCap='round'
 ctx.strokeStyle='#ffffff90';ctx.lineWidth=.029*u
 for(let i=0;i<160;i++){
  const x=.24+i*5.672%15.9,y=.21+i*3.8727%13.15
  ctx.beginPath();ctx.moveTo(x*u,y*u);ctx.lineTo((x+.09+.07*(i%4))*u,y*u);ctx.stroke()
 }
 ctx.setTransform(u,.78*u,-u,.78*u,u*8.25,u*.74)
 for(const [offset,color] of [[.22,'#32839b55'],[.16,'#447b7377'],[.124,'#638b42'],[.10,'#91b649'],[.057,'#b4d75e'],[0,'#cee784']]){
  ctx.fillStyle=color
  ctx.beginPath();ctx.roundRect(offset-.076,offset-.076,8.152,8.152,.21);ctx.fill()
 }
 ctx.clip()
 ctx.fillStyle='#b0d460'
 ctx.fillRect(-.1,-.1,8.2,8.2)
 let seed=731
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 function patch(x,y,w,h,color,fade){
  ctx.save();ctx.translate(x,y);ctx.scale(w,h)
  const g=ctx.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color);g.addColorStop(fade,color);g.addColorStop(1,color.slice(0,7)+'00')
  ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore()
 }
 // Broad variations run across the whole map. A faint checker still marks free cells.
 for(let k=0;k<175;k++)patch(rand()*8,rand()*8,.3+rand(),.28+rand(),k%2?'#66993232':'#ffef8145',.05)
 for(let i=0;i<8;i++)for(let j=0;j<8;j++){
  ctx.fillStyle=(i+j)%2?'#4b992814':'#fffcac13'
  ctx.fillRect(i,j,1,1)
 }
 const light=ctx.createLinearGradient(0,4.75,8,3.25)
 light.addColorStop(0,'#fff49746');light.addColorStop(.5,'#fff69908');light.addColorStop(1,'#27877736')
 ctx.fillStyle=light;ctx.fillRect(-.1,-.1,8.2,8.2)
 for(let i=0;i<1800;i++){
  const x=rand()*8,y=rand()*8
  ctx.beginPath();ctx.ellipse(x,y,.008+.024*rand(),.007+rand()*.012,rand()*3,0,Math.PI*2)
  ctx.fillStyle=i%3?'#fff7ae4d':'#51833635';ctx.fill()
 }
 for(const [x,y,w,h,fam] of streets){
  const cx=x+w*.5,cy=y+h*.5
  const busy=['granary','shop','market','quarry','core'].includes(fam)
  const soil=fam==='quarry'?'#c2b797':busy?'#e6b977':'#e6c37a'
  if(fam!=='park'&&fam!=='field'){
   patch(cx,cy,w*.63,h*.63,soil+(busy?'ef':'a0'),busy?.5:.22)
   for(let i=0;i<w;i++)for(let j=0;j<h;j++)
    patch(x+i+.5,y+j+.5,.58,.55,soil+(busy?'b8':'71'),.36)
  }
 }
 const roads=new Path2D(),doors=new Path2D()
 const corners=new Map()
 function inset(x,y,dx,dy){
  const key=x+16*y
  if(!corners.has(key))corners.set(key,[x,y,[]])
  const p=[x+.18*dx,y+.18*dy]
  corners.get(key)[2].push(p)
  return p
 }
 for(const [x,y,dx,dy,door] of segments){
  const path=door?doors:roads
  const bend=Math.sin(x*18+y*31+dx)*.057
  path.moveTo(...(door?[x,y]:inset(x,y,dx,dy)))
  const end=door?[x+dx,y+dy]:inset(x+dx,y+dy,-dx,-dy)
  path.quadraticCurveTo(x+dx*.5+dy*bend,y+dy*.5+dx*bend,...end)
 }
 for(const [x,y,ends] of corners.values()){
  if(ends.length===2){
   roads.moveTo(...ends[0]);roads.quadraticCurveTo(x,y,...ends[1])
  }else for(const end of ends){
   roads.moveTo(...end);roads.lineTo(x,y)
  }
 }
 ctx.lineJoin='round'
 for(const [width,color] of [[.31,'#d6b55d29'],[.254,'#e0ad6250'],[.207,'#deac617d'],[.171,'#efc580be'],[.132,'#ffdc95cb'],[.072,'#fff1bf39']]){
  ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke(roads)
  ctx.lineWidth=width*.77;ctx.stroke(doors)
 }
 for(const [x,y,dx,dy] of segments){
  for(let i=0;i<17;i++){
   const t=rand(),d=(rand()-.5)*.235
   ctx.fillStyle=i%3?'#fff3c459':'#ab773531'
   ctx.beginPath();ctx.ellipse(x+t*dx+d*dy,y+t*dy+d*dx,.008+rand()*.021,.011,rand()*3,0,Math.PI*2);ctx.fill()
  }
 }
}
// Connect the middle of each frontage to the village along grid boundaries.
// Shortest paths share a single tree, so one road can serve several doorways.
function villagePaths(streets){
 const owner=Array(64)
 for(const b of streets){
  const [x,y,w,h]=b
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)owner[i+8*j]=b
 }
 const at=(x,y)=>x<0||y<0||x>=8||y>=8?null:owner[x+8*y]
 const graph=Array.from({length:81},()=>[])
 function link(a,b,left,right,rim){
  if(left&&left===right)return
  const cost=rim?4:(left&&right) ? .72 : (left||right) ? 1 : 1.45
  graph[a].push([b,cost]);graph[b].push([a,cost])
 }
 for(let j=0;j<=8;j++)for(let i=0;i<=8;i++){
  const v=i+9*j
  if(i<8)link(v,v+1,at(i,j-1),at(i,j),j===0||j===8)
  if(j<8)link(v,v+9,at(i-1,j),at(i,j),i===0||i===8)
 }
 const [cx,cy]=streets.find(b=>b[4]==='core')||[3,3]
 const root=cx+1+9*(cy+1),dist=Array(81).fill(Infinity),prev=[],done=[]
 dist[root]=0
 for(;;){
  let v=-1,d=Infinity
  for(let i=0;i<81;i++)if(!done[i]&&dist[i]<d){d=dist[i];v=i}
  if(v<0)break
  done[v]=true
  for(const [to,cost] of graph[v])if(d+cost<dist[to]){
   dist[to]=d+cost;prev[to]=v
  }
 }
 const segments=[],visited=new Set()
 for(const [x,y,w,h,fam] of streets){
  const side=h>w||(fam!=='granary'&&y+h===8&&x+w<8)
  const a=side?x+w:x+w/2,b=side?y+h/2:y+h
  const from=Math.floor(a)+9*Math.floor(b),to=Math.ceil(a)+9*Math.ceil(b)
  let v=dist[from]<dist[to]?from:to
  const depth=fam==='granary'?.63:.33
  if(fam!=='field')segments.push([a,b,side?-depth:0,side?0:-depth,true])
  if(from!==to)segments.push([a,b,v%9-a,Math.floor(v/9)-b])
  while(prev[v]!=null&&!visited.has(v)){
   visited.add(v)
   const next=prev[v],i=v%9,j=Math.floor(v/9)
   segments.push([i,j,next%9-i,Math.floor(next/9)-j])
   v=next
  }
 }
 return segments
}
