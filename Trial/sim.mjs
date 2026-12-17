import api from './build.mjs'
import assert from 'node:assert/strict'
const {start,income,advance,move,sites,build,rectDist,touching,origin:o,moveCost}=api
function run(w,seed,mode,detail=false){
 const s=start(w,seed)
 let built=0
 while(!s.result){
 if(w&&mode&&!s.stage&&s.wood>=30&&s.rock>=24){

 const cost=p=>s.buildings.reduce((v,b)=>v+(rectDist(p,b)?0:b.core?999:moveCost(b)),0)
 const box=mode!==2?Array.from({length:36},(_,i)=>({x:o+i%6,y:o+Math.floor(i/6),w:3,h:3})).sort((a,b)=>cost(a)-cost(b))[0]:{x:o,y:o,w:3,h:3}
 for(const b of [...s.buildings])if(!rectDist(box,b)){
 for(let i=63;i>=0;i--)if(rectDist(box,{...b,x:o+i%8,y:o+(i>>3)})&&!move(s,b.id,o+i%8,o+(i>>3)).err)break
 }
 if(build(s,box.x,box.y))built=s.turn
 }
 if(mode>=2||mode===1&&!w){
 for(let n=0;n<12&&s.ap;n++){
 let best=0,action
 for(const b of s.buildings){
 if(b.core||moveCost(b)>s.ap||b.lvl>=3)continue
 const same=s.buildings.filter(c=>c!==b&&b.fam===c.fam&&b.lvl===c.lvl)
 const links=p=>same.filter(c=>touching(c,p))
 const wet=p=>s.buildings.some(c=>c.fam==='water'&&rectDist(p,c)<=c.lvl)
 if(!w&&mode===1&&b.fam!=='field')continue
 for(let i=0;i<64;i++){
 const p={...b,x:o+i%8,y:o+(i>>3)}
 if(p.x+p.w>o+8||p.y+p.h>o+8||s.buildings.some(c=>c!==b&&!rectDist(p,c)))continue
 const near=links(p)
 let score=0
 if(mode>=2&&same.length>=2){
 if(near.length>=2||near.some(c=>same.some(d=>touching(c,d))))score=10
 else if(near.length&&!links(b).length)score=1
 if(w&&b.fam==='field')score*=.6
 }
 if(!w&&b.fam==='field')score+=(+wet(p)-+wet(b))*4
 if(score>best){best=score;action=[b.id,p.x,p.y]}
 }
 }
 if(!action)break
 assert(!move(s,...action).err)
 }
 }
 if(detail)console.log(s.turn,income(s).food,income(s).need,s.wood,s.rock,s.stage,s.grain,s.lives)
 advance(s)
 assert(!s.warehouse.length)
 }
 return {win:s.result.endsWith('！'),perfect:s.lives===3,turn:s.turn,built,stage:s.stage,merges:s.stats.merges}
}
const N=Number(process.argv[2]||30)
for(const w of [false,true])for(const m of (w?[0,1,2,3]:[0,1,2])){
 const a=Array.from({length:N},(_,i)=>run(w,i+1,m))
 console.log(w?"大粮仓":"旱灾",m,a.filter(r=>r.win).length,a.filter(r=>r.win&&r.perfect).length,a.filter(r=>r.turn<=9&&r.win).length,"种子1",a[0].win)
 if(m===2&&process.env.TRACE)run(w,1,m,true)
}
