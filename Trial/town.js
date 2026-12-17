const townNames={field:'田地',water:'水利',house:'住房',market:'集市',park:'园林',shop:'工坊',lumber:'伐木场',quarry:'采石场',core:'村庄'}
const links={water:['field'],market:['house'],park:['house'],shop:['lumber','quarry']}
const goalValues=[50,78,60]
const cycle=[
 ['field','field','water','house'],
 ['lumber','lumber','shop','market'],
 ['house','house','park','field'],
 ['quarry','quarry','shop','water']
]
const waves=[...cycle,...cycle]
for(const [id,name] of Object.entries(townNames)) FAMILY[id]??={name,row:{},start:1,era:1}
function townStart(seed=1,project=false){
 const s=start(false,seed)
 s.buildings=s.buildings.slice(0,1)
 Object.assign(s,{ap:4,limit:8,rs:seed,lastPlaced:null,streak:0,records:[]})
 const rows=['f..h..l.','.m...q.w','..l.f.h.','p....s..','.h.q..f.','..s..l.m','w.f..p.q','.q.l..h.']
 const keys={w:'water',m:'market',s:'shop',p:'park',h:'house',l:'lumber',f:'field',q:'quarry'}
 rows.forEach((r,y)=>[...r].forEach((v,x)=>{
 // Free two cells in the wonder scenario so all deliveries fit without merging.
 if(project&&((x===3&&y===7)||(x===7&&y===6)))return
 if(keys[v])s.buildings.push({fam:keys[v],lvl:1,id:s.nextId++,x:x+origin,y:y+origin,w:1,h:1})
 }))
 townDrop(s)
 return s
}
function townDrop(s){
 s.fresh=[]
 for(const fam of waves[s.turn-1]){
 const id=s.nextId
 land(s,{fam,lvl:1})
 s.fresh.push(...s.buildings.filter(b=>b.id>=id).map(b=>b.id))
 }
}
function supplies(a,b){return links[a.fam]?.includes(b.fam)&&rectDist(a,b)===1}
function strength(fam,lvl){
 return (fam==='market'||fam==='park'?[0,5,15,40,90,175]:[0,10,30,80,180,350])[lvl]
}
function townReport(s){
 let food=0,mat=0,happy=0,homes=0
 const outputs={},effects={},sources=s.buildings.filter(b=>links[b.fam])
 for(const b of s.buildings){
 if(b.core||links[b.fam])continue
 const boosts=effects[b.id]={}
 for(const a of sources)if(supplies(a,b))
 boosts[a.fam]=(boosts[a.fam]||0)+strength(a.fam,a.lvl)
 const units=3**(b.lvl-1)
 if(b.fam==='house'){
 homes+=units
 outputs[b.id]=40+(boosts.market||0)+(boosts.park||0)
 happy+=units*outputs[b.id]
 }else{
 const grain=b.fam==='field'
 outputs[b.id]=[0,2,15,60][b.lvl]*(1+(boosts[grain?'water':'shop']||0)/100)
 if(grain)food+=outputs[b.id]
 else mat+=outputs[b.id]
 }
 }
 const comfort=happy/homes
 const previous=s.records?.at(-1)?.[2]??70
 const values=[Math.round(food*100)/100,Math.round(mat*100)/100,Math.floor((comfort+previous)/2+1e-7)]
 return {values,comfort,previous,effects,outputs,ready:values.every((n,i)=>n>=goalValues[i])}
}
function townEnd(s){
 if(s.result)return
 const a=townReport(s)
 s.records.push(a.values)
 s.streak=a.ready?s.streak+1:0
 if(s.streak===2)s.result='安居乐业！河谷新城正式落成。'
 else if(s.turn===s.limit)s.result='期限已到，未能连续两轮达标。'
 else {s.turn++;s.ap=4;townDrop(s)}
}
// Preview only legal actions. Avoid recommending a move which breaks a met target.
function townOptions(s,only=null,rotateOnly=false){
 const before=townReport(s),grid=occupancy(s),options=[]
 for(const b of s.buildings){
 if(b.core||moveCost(b)>s.ap||(only&&b.id!==only))continue
 const rotations=only?[rotateOnly]:b.w===b.h?[false]:[false,true]
 for(const rot of rotations){
 const w=Math.min(b.w,b.h),h=w
 for(let y=origin;y<=origin+8-h;y++)for(let x=origin;x<=origin+8-w;x++){
 if(grid[y*s.size+x]&&!(rot&&x===b.x&&y===b.y))continue
 const copy=previewClone(s),r=trialMove(copy,b.id,x,y,rot)
 if(r.err||(!only&&r.autoRotated))continue
 const next=townReport(copy)
 const diff=next.values.map((n,i)=>n-before.values[i])
 const progress=next.values.reduce((v,n,i)=>v+(Math.min(n,goalValues[i])-Math.min(before.values[i],goalValues[i]))/goalValues[i],0)
 const merge=r.merges.length>0
 const gain=diff.some(v=>v>0)
 const same=copy.buildings.filter(c=>c.fam===b.fam&&c.lvl===b.lvl&&c.id!==b.id)
 const pair=!gain&&!merge&&same.length>=2&&same.some(c=>touching(c,byId(copy,b.id)))&&!same.some(c=>touching(c,b))
 if(merge||gain||pair){
 const score=(progress+(merge?.045:pair?.003:0)+diff.reduce((v,n)=>v+n,0)*.0001)/moveCost(b)
 options.push({id:b.id,x,y,rot:r.rot,merge,gain,pair,score})
 }
 }
 }
 }
 return options.sort((a,b)=>b.score-a.score)
}
