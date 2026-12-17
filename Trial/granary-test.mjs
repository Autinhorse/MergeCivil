import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {townApi} from './build.mjs'
import {run} from './town-sim.mjs'
class Node {
 style={};children=[]
 append(t){this.children.push(t)}
 replaceChildren(){this.children=[]}
}
const nodes={},get=id=>nodes[id]??=new Node()
const js=readFileSync(new URL('granary.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0]
const api=Function('document',js+'\nreturn ()=>({city,pending})')({getElementById:get,createElement:()=>new Node()})
function cell(x,y){return get('board').children.find(t=>t.style.gridArea.startsWith((y-23)+' / '+(x-23)+' /'))}

const sim=run(1,2,true)
assert(sim.win)
assert(get('end').disabled)
get('survey').onclick()
assert(!get('end').disabled)
for(const step of sim.path){
 if(!step){
 const predicted=townApi.projectForecast(api().city)
 get('end').onclick()
 for(const k of ['work','grain','stage'])assert.equal(api().city[k],predicted[k])
 continue
 }
 const [id,x,y]=step
 if(id==='site'){
 get('survey').onclick()
 cell(x,y).onclick()
 assert(!get('confirm').hidden)
 get('confirm').onclick()
 assert.equal(api().city.stage,1)
 get('undo').onclick()
 assert.equal(api().city.stage,0)
 get('survey').onclick()
 cell(x,y).onclick()
 get('confirm').onclick()
 continue
 }
 const b=api().city.buildings.find(c=>c.id===id)
 cell(b.x,b.y).onclick()
 cell(x,y).onclick()
 assert(api().pending)
 get('confirm').onclick()
}
assert.equal(api().city.stage,4)
assert.deepEqual(api().city.records,sim.log)
const probe={stage:2,grain:0,work:160}
const finish=townApi.projectForecast(probe,{values:[80,10,55]})
assert.equal(finish.rate,.5)
assert.equal(finish.stage,3)
assert.equal(finish.grain,0)
assert.equal(townApi.projectForecast({...probe,stage:3},{values:[50,0,60]}).grain,32)
console.log(api().city.result)
