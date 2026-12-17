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
function meadow(){
 const visible=[]
 for(const tile of get('board').children){
 const motif=tile.innerHTML.match(/meadow_[1-6]_1x1/)?.[0]
 if(!motif)continue
 assert(tile.className.includes('vacant'))
 visible.push([tile.style.gridArea,motif])
 }
 return visible
}
assert(meadow().length>0)
assert(sim.win)
assert(get('end').disabled)
get('survey').onclick()
assert(!get('end').disabled)
const grids=()=>get('board').children.filter(t=>t.className==='moveGrid').length
assert.equal(grids(),0)
const first=api().city.buildings.find(b=>!b.core)
cell(first.x,first.y).onclick()
assert.equal(grids(),1)
get('board').oncontextmenu({preventDefault(){}})
assert.equal(grids(),0)
for(const step of sim.path){
 meadow()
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
 const before=meadow()
 get('confirm').onclick()
 assert.equal(api().city.stage,1)
 assert(meadow().length<before.length)
 get('undo').onclick()
 assert.equal(api().city.stage,0)
 assert.deepEqual(meadow(),before)
 get('survey').onclick()
 cell(x,y).onclick()
 get('confirm').onclick()
 continue
 }
 const b=api().city.buildings.find(c=>c.id===id)
 cell(b.x,b.y).onclick()
 assert.equal(grids(),1)
 cell(x,y).onclick()
 assert.equal(grids(),0)
 assert(!api().pending&&get('confirm').hidden)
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
