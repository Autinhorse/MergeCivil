// Visual simulation only. Walkers share the exact half-cell road segments used by the terrain.
function laneGraph(segments){
 const nodes=new Map()
 function node(x,y){
  const id=x+32*y
  if(!nodes.has(id))nodes.set(id,{id,x,y,links:[]})
  return nodes.get(id)
 }
 for(const [x,y,dx,dy,door] of segments){
  if(door)continue
  let a=node(x,y)
  for(let i=1;i<=2*Math.hypot(dx,dy);i++){
   const b=node(x+i*Math.sign(dx)/2,y+i*Math.sign(dy)/2)
   if(!a.links.includes(b)){a.links.push(b);b.links.push(a)}
   a=b
  }
 }
 return nodes
}
function villageLife(){
 const canvas=document.createElement('canvas')
 canvas.className='terrain life'
 canvas.setAttribute('aria-hidden','true')
 canvas.width=1650;canvas.height=1360
 const c=canvas.getContext('2d'),people=[]
 let fires=[],smoke=[],roads='',last=0,time=0,frame=0,paused=window.matchMedia('(prefers-reduced-motion: reduce)').matches
 let seed=471
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const tau=Math.PI*2
 // Undyed linen, ochre and hide. The accent repeats on the hem and headwear.
 const clothes=[
  ['#ffe3a2','#b74223','band'],['#b97439','#18776d','straw'],
  ['#eab46c','#15796e','knot'],['#be723d','#f7c354','band'],
  ['#ffe2ae','#a73d25','knot'],['#edb871','#ae4626','straw']
 ]
 function route(segments){
  const graph=laneGraph(segments),nodes=[...graph.values()]
  if(!nodes.length){people.length=0;return}
  const count=Math.min(10,Math.ceil(nodes.length/9))
  people.length=count
  for(let i=0;i<count;i++){
   const p=people[i]??={speed:.33+random()*.13,phase:random()*tau,outfit:clothes[i%clothes.length]}
   const a=graph.get(p.a?.id),b=graph.get(p.b?.id)
   if(a&&b&&a.links.includes(b)){p.a=a;p.b=b;continue}
   if(p.a){
    // If this stretch was removed, rejoin at the nearest remaining junction.
    const x=p.a.x+(p.b.x-p.a.x)*p.t,y=p.a.y+(p.b.y-p.a.y)*p.t
    const distance=n=>(n.x-x)**2+(n.y-y)**2
    p.a=nodes.reduce((u,v)=>distance(u)<distance(v)?u:v)
    p.b=p.a.links[Math.floor(random()*p.a.links.length)]
    p.t=0;p.wait=0
    continue
   }
   p.a=nodes[Math.floor((i+.36)*nodes.length/count)]
   p.b=p.a.links[0];p.t=random();p.wait=0
  }
 }
 function walk(p,dt){
  if(p.wait>0){p.wait-=dt;return}
  p.t+=2*dt*p.speed
  p.phase+=dt*p.speed*4.8*tau
  if(p.t>=1){
   const next=p.b.links.filter(n=>n!==p.a)
   const forward=next.find(n=>n.x+p.a.x===2*p.b.x&&n.y+p.a.y===2*p.b.y)
   const dest=forward&&random()<.48?forward:next[Math.floor(random()*next.length)]||p.a
   p.a=p.b;p.b=dest;p.t-=1
   if(!next.length||random()<.055){p.wait=.46+random()*.82;p.t=0}
  }
 }
 function painter(c){
  function oval(x,y,w,h,color,angle=0){
   c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill()
  }
  function ball(x,y,r,light,dark){
   const g=c.createRadialGradient(x-r*.38,y-r*.48,.1,x,y,r)
   g.addColorStop(0,light);g.addColorStop(1,dark)
   oval(x,y,r,r,g)
  }
  function person(p){
   const [cloth,dye,hair]=p.outfit
   const skin='#db9153',leather='#744120'
   const dx=2*(p.b.x-p.a.x),dy=2*(p.b.y-p.a.y)
   const swing=p.wait>0?0:Math.sin(p.phase)
   const lift=1.3*Math.abs(swing)
   c.save()
   oval(5,2.6,10,3.4,'#45362344',.46)
   oval(0,0,5,2.2,'#41301855')
   // Orthographic projection of a local forward / lateral / height frame.
   const point=(f,s,z)=>[(dx-dy)*f-(dx+dy)*s,.78*((dx+dy)*f+(dx-dy)*s)-z]
   function limb(a,b,w,color){
    c.strokeStyle=color;c.lineWidth=w;c.lineCap='round'
    c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke()
   }
   // The lateral axis changes depth with heading. Paint the far leg and
   // sandal together before the near leg, even when the feet cross.
   const near=dx-dy
   for(const side of [-near,near]){
    const foot=point(side*swing*3.4,side*1.7,Math.max(0,side*Math.cos(p.phase))*Math.abs(swing)*2)
    limb(point(0,side*1.6,6+lift),foot,2.65,side===near?skin:'#bd7544')
    oval(...foot,2.1,1.45,'#54351d')
   }
   c.translate(0,-lift)
   function arm(side){
    const hand=point(-swing*side*3.4,side*4.6,6)
    limb(point(0,side*3.6,11),hand,2.65,skin);oval(...hand,1.5,1.5,'#efae6d')
   }
   arm(-near)
   // Flared wrap tunic with woven trim, a diagonal sash and a leather pouch.
   const linen=c.createLinearGradient(-5,0,5,0)
   linen.addColorStop(0,cloth);linen.addColorStop(.55,cloth);linen.addColorStop(1,'#99572d')
   oval(0,-5.1,5.72,2.35,dye)
   c.beginPath();c.moveTo(-4.4,-12.5);c.lineTo(4.4,-12.5)
   c.lineTo(5.7,-5.7);c.quadraticCurveTo(0,-2.5,-5.7,-5.7)
   c.closePath();c.fillStyle=linen;c.fill()
   limb([-3.7,-12.4],[3.6,-8.2],2.1,dye)
   limb([-4.3,-8.1],[4.4,-8.1],1.5,leather)
   oval(3.38,-7.3,1.66,1.74,'#94512b')
   oval(3.2,-7.83,.63,.54,'#ffd079')
   arm(near)
   ball(0,-15.1,5.6,'#ffe1a7','#cb7948')
   if(dx+dy>0){
    for(const i of [-1,1])oval((dx-dy)*2.3+i*1.65,-13.4,.61,.86,'#3c2317')
   }
   if(hair==='straw'){
    oval(0,-17,8.32,4.76,'#a96627')
    oval(0,-17.7,8.26,4.44,'#f6bd56')
    for(let i=0;i<14;i++){
     const a=tau*i/14
     limb([0,-22.9],[7.83*Math.cos(a),-17.6+4.04*Math.sin(a)],.66,i%2?'#ffd776':'#d99232')
    }
    oval(0,-22.1,2.14,1.14,dye)
   }else{
    const front=dx+dy>0
    oval(0,front?-17.8:-15.8,5.85,front?4.33:5.59,'#48291c')
    oval(0,-17.24,6.08,front?2.35:3.32,dye)
    oval(0,-18.83,5.53,3.21,'#502e1e')
    oval(-1.33,-20,3.38,1.31,'#814728')
    if(hair==='knot'){
     oval(0,-21.46,2.6,1.06,dye)
     ball(0,-23.3,2.75,'#864826','#422418')
    }else{
     const back=dy-dx
     limb([5.35*back,-17],[7.8*back,-14.6+swing*.8],1.5,dye)
    }
   }
   c.restore()
  }
  return {oval,ball,person}
 }
 const {oval,ball}=painter(c)
 function makeWalker(){
  const sprite=document.createElement('canvas')
  sprite.className='walker'
  sprite.setAttribute('aria-hidden','true')
  sprite.width=80;sprite.height=80
  sprite.style.width=4000/1650+'%'
  const ctx=sprite.getContext('2d')
  const {person}=painter(ctx)
  ctx.setTransform(2,0,0,2,40,60)
  return {sprite,render(p){
   const x=p.a.x+(p.b.x-p.a.x)*p.t,y=p.a.y+(p.b.y-p.a.y)*p.t
   // Sort by the ground at the feet, independent of head height and stride.
   sprite.style.zIndex=groundDepth(x+y)
   // translate percentages are relative to this 40 x 40 sprite, anchored at (20,30).
   const left=825+100*(x-y)-20,top=74+78*(x+y)-30
   sprite.style.transform='translate('+left*2.5+'%,'+top*2.5+'%)'
   ctx.clearRect(-20,-30,40,40)
   person(p)
  }}
 }
 function flame({x,y,phase,k}){
  const t=time+phase
  c.save();c.translate(x,y);c.scale(k,k)
  const glow=c.createRadialGradient(0,-5,1,0,-5,22+2*Math.sin(t*9))
  glow.addColorStop(0,'#ffb60096');glow.addColorStop(1,'#ff6a0000')
  oval(0,-5,25,25,glow)
  for(const i of [-1,1,0]){
   const h=18-6*Math.abs(i)+Math.sin(12*t+i*2)*3+2*Math.sin(7*t+i)
   const a=i*5,b=a+3*Math.sin(t*6+i)+2*Math.sin(t*14)
   c.beginPath();c.moveTo(a-4,0);c.quadraticCurveTo(a-7,-h*.5,b,-h)
   c.bezierCurveTo(b,-h*.6,a+10,-4,a+3,0);c.closePath()
   c.fillStyle=i?'#f8590a':'#ffac09';c.fill()
  }
  oval(0,-3.9,3.7,4.95+Math.sin(t*13),'#fff586')
  for(let i=0;i<3;i++){
   const u=(t*1.12+i/3)%1
   c.globalAlpha=1-u;oval(Math.sin(5*u+i*2)*5+3*u,-10-u*21,1,1.43,'#ffc62d')
  }
  c.restore()
 }
 function plume({x,y,phase,k}){
  c.save();c.translate(x,y);c.scale(k,k)
  for(let i=0;i<7;i++){
   const u=((time+phase)*.39+i/7)%1
   const r=3.1+u*9
   c.globalAlpha=.78*(1-u*u)*Math.min(1,10*u)
   ball(15*u*u+3.7*u*Math.sin(time*1.6-5*u+phase),-u*54,r,'#fff9e8','#d6d6c8')
  }
  c.restore()
 }
 function draw(dt){
  c.clearRect(0,0,canvas.width,canvas.height)
  fires.forEach(flame);smoke.forEach(plume)
  for(const p of people){walk(p,dt);p.view.render(p)}
 }
 function tick(now){
  if(!last||now-last>=32){
   const dt=last?Math.min(.075,(now-last)/1000):0
   last=now;time+=dt;draw(dt)
  }
  frame=requestAnimationFrame(tick)
 }
 function update(board,s,pick,segments){
  cancelAnimationFrame(frame);last=0
  if(!isoMode)return
  board.append(canvas)
  canvas.style.opacity=pick?'.32':'1'
  if(roads!==segments){route(segments);roads=segments}
  for(const p of people){
   p.view??=makeWalker()
   p.view.sprite.style.opacity=canvas.style.opacity
   board.append(p.view.sprite)
  }
  fires=[];smoke=[]
  for(const b of s.buildings){
   // Eight Blender units per cell. Taller lots swap local axes before projection.
   function at(x,y,z,k=1){
    if(b.h>b.w)[x,y]=[y,x]
    const i=b.x-origin+b.w/2+x/8,j=b.y-origin+b.h/2+y/8
    return {x:825+100*(i-j),y:74+78*(i+j)-z*11.063,phase:b.id*1.71,k}
   }
   if(b.fam==='core')fires.push(at(0,1.12,.55,1.07))
   if(b.fam==='house'&&b.lvl===2)fires.push(at(0,.93,.49))
   if(b.fam==='shop'){
    if(b.lvl===1){
     fires.push(at(-.95,-.69,.57,1.19))
     smoke.push(at(-.95,-.69,2.4,.48))
    }else smoke.push(at(-3.71,b.lvl===2?0:-2.73,5.27))
   }
  }
  draw(0)
  if(!paused)frame=requestAnimationFrame(tick)
 }
 return {update,get paused(){return paused},toggle(){paused=!paused}}
}
