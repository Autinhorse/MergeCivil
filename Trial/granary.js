// Four deliveries per round and a fixed 3×3 site fit on the 8×8 board.
const projectRules={cost:165,food:18,target:90,morale:56,finish:58}
const projectStages=['勘选仓址','夯土地基','架设仓楼','开仓收粮','五谷丰登']
townNames.granary='大粮仓'
function projectStart(seed){
 const s=townStart(seed,true)
 return Object.assign(s,{project:true,work:0,stage:0,grain:0})
}
function siteChoices(s){
 if(s.stage||s.result)return []
 const out=[]
 for(let y=origin;y<=origin+5;y++)for(let x=origin;x<=origin+5;x++){
 const rect={x,y,w:3,h:3}
 const blockers=s.buildings.filter(b=>!rectDist(b,rect))
 if(!blockers.some(b=>b.core))out.push({...rect,cost:blockers.reduce((n,b)=>n+moveCost(b),0)})
 }
 return out.sort((a,b)=>a.cost-b.cost)
}
function reserveSite(s,x,y){
 if(!siteChoices(s).some(p=>p.x===x&&p.y===y&&!p.cost))return false
 s.buildings.push({x,y,w:3,h:3,core:true,id:s.nextId++,fam:'granary',lvl:1})
 s.stage=1
 return true
}
function projectForecast(s,a=townReport(s)){
 const [food,materials,happy]=a.values
 const {cost,target,morale,finish}=projectRules
 const rate=happy>=morale?1:0.5
 const work=s.stage?Math.min(cost,Math.round((s.work+materials*rate)*100)/100):0
 const grain=s.stage>=3?Math.min(target,Math.round((s.grain+Math.max(0,food-projectRules.food))*100)/100):0
 const win=grain>=target&&happy>=finish&&food>=projectRules.food
 const stage=win?4:work>=cost?3:work>=cost/3?2:s.stage?1:0
 return {rate,work,grain,stage,win}
}
function projectEnd(s){
 if(s.result)return
 const a=townReport(s)
 const {work,grain,stage,win}=projectForecast(s,a)
 s.records.push(a.values)
 Object.assign(s,{work,grain,stage})
 if(win)s.result='五谷丰登！大粮仓已满，居民安度寒冬。'
 else if(s.turn===s.limit)s.result='冬天到了。'+(!stage?'尚未选址。':stage<3?'仓楼尚未完工。':grain<projectRules.target?'余粮不足。':'居民口粮或幸福度未达标。')
 else {s.turn++;s.ap=4;townDrop(s)}
}
