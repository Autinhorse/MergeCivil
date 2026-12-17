FAMILY.water={name:'水利',names:['水井','蓄水池','灌溉渠'],row:{},start:1,era:1}
RULES.overCapMax=0
const origin=Math.floor(RULES.worldPlots/2)*8
const dry=[100,100,80,60,40,30,20,20]
const phases=['选址','地基','仓楼','满仓']
function shipment(s,t=s.turn){
 const code=(s.wonder?['flq','llq','ffl','lqq','ffl','flq','llq','ffl','flq','flq']:
 ['fw','ff','fw','ff','fw','ff','fw','ff'])[t-1]||''
 return [...code].map(c=>({f:'field',w:'water',l:'lumber',q:'quarry'})[c])
}
function start(wonder,seed){
 const s=newGame({seed})
 s.buildings=s.buildings.slice(0,1)
 Object.assign(s,{wonder,rs:seed,ap:3,wood:0,rock:0,grain:0,stage:0,result:'',limit:wonder?10:8,lastPlaced:null,warehouse:[]})
 const put=(fam,x,y)=>s.buildings.push({fam,x:x+origin,y:y+origin,w:1,h:1,id:s.nextId++,lvl:1})
 for(const [x,y] of [[1,1],[6,1],[1,6],[6,6]])put('field',x,y)
 if(wonder){
 for(const [x,y] of [[2,2],[5,2],[2,5],[5,5]]) put('lumber',x,y)
 for(const [x,y] of [[0,4],[4,0],[7,4],[4,7]]) put('quarry',x,y)
 }else {put('water',1,2);put('water',5,5)}
 deliver(s)
 return s
}
function deliver(s){
 for(const fam of shipment(s))land(s,{fam,lvl:1})
}
function irrigated(s,b){
 return b.fam==='field'&&s.buildings.some(w=>w.fam==='water'&&rectDist(w,b)<=w.lvl)
}
function income(s){
 let food=0,wood=0,rock=0,wet=0
 const rain=s.wonder?100:dry[s.turn-1]
 for(const b of s.buildings){
 const p=3.6**(b.lvl-1)
 if(b.fam==='field'){
 const ok=irrigated(s,b)
 wet+=+ok
 food+=4*p*(ok?1:rain/100)
 }
 if(b.fam==='quarry')rock+=p
 if(b.fam==='lumber')wood+=p
 }
 return {food:Math.floor(food+1e-6),wood:Math.floor(wood),rock:Math.floor(rock),need:s.wonder?18:12+8*s.turn,wet,rain}
}
function sites(s){
 const out=[]
 if(!s.wonder||s.stage||s.wood<30||s.rock<24)return out
 const grid=occupancy(s)
 for(let y=origin;y<=origin+5;y++)for(let x=origin;x<=origin+5;x++)
 if(fits(s,x,y,3,3,new Set(),grid))out.push({x,y})
 return out
}
function build(s,x,y){
 if(s.result||!sites(s).some(p=>p.x===x&&p.y===y))return false
 s.buildings.push({id:s.nextId++,fam:'granary',lvl:1,x,y,w:3,h:3,core:true})
 s.stage=1
 return true
}
function advance(s){
 if(s.result)return
 const a=income(s)
 s.wood+=a.wood;s.rock+=a.rock
 if(a.food<a.need)s.lives--
 else if(s.stage>=2)s.grain+=a.food-a.need
 if(!s.lives)s.result='粮食短缺三次，村落解散'
 else if(s.wonder){
 if(s.stage===1&&s.wood>=70&&s.rock>=54){s.stage=2;s.wood-=70;s.rock-=54}
 if(s.stage===2&&s.grain>=90){s.stage=3;s.result='大粮仓落成，谷物满仓！'}
 if(!s.result&&s.turn===s.limit)s.result=['未能留出 3×3 仓址','木石不足，仓楼未完工','入冬了，仓粮不足'][s.stage]
 }else if(s.turn===s.limit)s.result='雨季到来，村落幸存！'
 if(!s.result){s.turn++;s.ap=3;deliver(s)}
}

// Player-directed placement keeps the clicked anchor, trying the other
// orientation only if the preferred footprint is blocked.
function trialMove(s,id,x,y,rotateFirst=false){
 const b=byId(s,id)
 let rot=rotateFirst
 if(b&&!b.core&&b.w!==b.h&&(b.x!==x||b.y!==y)){
 const ignore=new Set([id]),grid=occupancy(s)
 const canPlace=r=>fits(s,x,y,r?b.h:b.w,r?b.w:b.h,ignore,grid)
 if(!canPlace(rot)&&canPlace(!rot))rot=!rot
 }
 const result=move(s,id,x,y,rot)
 return {...result,rot,autoRotated:!result.err&&rot!==rotateFirst}
}
