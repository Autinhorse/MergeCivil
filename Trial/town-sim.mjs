import {townApi as a} from './build.mjs'
import assert from 'node:assert/strict'
const {townStart,townReport,townEnd,goalValues,origin:o,move,rectDist,moveCost,links,touching}=a
if(process.env.HAPPY_TARGET)goalValues[2]=Number(process.env.HAPPY_TARGET)
const observations={}
function sample(k,n){(observations[k]??=[]).push(n)}
export function run(seed,mode,project=false){
 const s=project?a.projectStart(seed):townStart(seed),path=[]
 const goals=project?[60,65,60]:goalValues
 while(!s.result){
 if(project&&!s.stage){
 const site=a.siteChoices(s)[0]
 if(site){
 for(const b of [...s.buildings]){
 if(rectDist(b,site))continue
 for(let i=63;i>=0;i--){
 const x=o+i%8,y=o+(i>>3)
 if(!rectDist({...b,x,y},site)||s.buildings.some(c=>!rectDist({x,y,w:1,h:1},c)))continue
 if(!move(s,b.id,x,y).err){path.push([b.id,x,y]);break}
 }
 }
 if(a.reserveSite(s,site.x,site.y))path.push(['site',site.x,site.y])
 }
 }
 for(let count=0;mode&&s.ap&&count<12;count++){
 const before=townReport(s)
 if(project?a.projectForecast(s,before).win:before.ready)break
 let best=.00001,choice
 for(const b of s.buildings){
 if(b.core||moveCost(b)>s.ap)continue
 const same=s.buildings.filter(c=>c!==b&&b.fam===c.fam&&b.lvl===c.lvl)
 const pair=p=>same.length>=2&&same.some(c=>touching(p,c))
 const was=pair(b)
 for(let i=0;i<64;i++){
 const p={...b,x:o+i%8,y:o+(i>>3)}
 if(p.x+p.w>o+8||p.y+p.h>o+8||s.buildings.some(c=>!rectDist(p,c)))continue
 const near=pair(p)
 if(mode===1&&!near)continue
 const old=[b.x,b.y]
 b.x=p.x;b.y=p.y
 const merge=near&&same.some(c=>touching(b,c)&&same.some(d=>d!==c&&(touching(c,d)||touching(b,d))))
 const v=mode===1?0:townReport(s).values.reduce((r,n,k)=>r+(Math.min(n,goals[k])-Math.min(before.values[k],goals[k]))/goals[k],0)
 ;[b.x,b.y]=old
 const score=(v+(merge?.09:near&&!was?.012:0))/moveCost(b)
 if(score>best){best=score;choice=[b.id,p.x,p.y]}
 }
 }
 if(!choice)break
 const r=move(s,...choice)
 assert(!r.err)
 const after=townReport(s)
 if(mode===2){
 sample('moveHappy',Math.abs(after.values[2]-before.values[2]))
 for(const [k,kind] of ['field','materials'].entries()){
 const productive=r.merges.some(t=>k===0?t.fam==='field':['lumber','quarry'].includes(t.fam))
 if(productive)sample(kind+'Merge',after.values[k]-before.values[k])
 else if(!r.merges.length)sample(kind+'Move',after.values[k]-before.values[k])
 }
 }
 path.push(choice)
 }
 path.push(null)
 const last=townReport(s)
 if(mode===2){
 for(const b of s.buildings){
 const effects=last.effects[b.id]
 if(!effects)continue
 const amt=Object.values(effects).reduce((sum,n)=>sum+n,0)
 sample(b.fam==='house'?'housingBonus':'productionBonus',amt)
 }
 }
 if(project)a.projectEnd(s)
 else townEnd(s)
 if(!s.result&&mode===2){
 const now=townReport(s)
 sample('dropHappy',Math.abs(now.values[2]-last.values[2]))
 for(const [i,k] of ['field','materials'].entries())if(now.values[i]>last.values[i])sample(k+'Drop',now.values[i]-last.values[i])
 }
 assert(!s.warehouse.length)
 }
 return {stage:s.stage,grain:s.grain,win:project?s.stage===4:s.streak===2,path,turn:s.turn,log:s.records}
}
if(process.argv[1]?.endsWith("town-sim.mjs"))for(const m of [0,1,2]){
 let wins=0,turns=0,peaks=[0,0,0],miss=[0,0,0]
 for(let i=1;i<=Number(process.argv[2]||10);i++){
 const r=run(i,m)
 wins+=+r.win
 if(r.win)turns+=r.turn
 peaks=peaks.map((p,k)=>Math.max(p,...r.log.map(row=>row[k])))
 miss=miss.map((n,k)=>n+Number(!r.log.some(row=>row[k]>=goalValues[k])))
 if(i===1)console.log(m,r.log,m===2?r.path:'')
 }
 console.log('wins',m,wins,'mean turn',wins?turns/wins:0,'max',peaks,'never met',miss)
}
for(const [k,v] of Object.entries(observations))console.log(k,v.length,(v.reduce((a,b)=>a+b,0)/v.length).toFixed(2),Math.max(...v))
