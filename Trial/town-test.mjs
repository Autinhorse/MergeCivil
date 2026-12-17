import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {townApi} from './build.mjs'
class Node {
 style={};children=[]
 append(t){this.children.push(t)}
 replaceChildren(){this.children=[]}
}
const nodes={},get=id=>nodes[id]??=new Node()
const js=readFileSync(new URL('town.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0]
const api=Function('document',js+'\nreturn ()=>({city,pending,selected,turning})')({getElementById:get,createElement:()=>new Node()})
function cell(x,y){return get('board').children.find(t=>t.style.gridArea.startsWith((y-23)+' / '+(x-23)+' /'))}
get('hint').onclick()
assert(api().pending)
assert(get('confirm').hidden)
const initial=structuredClone(api().city)
let prevented=false
get('board').oncontextmenu({preventDefault(){prevented=true}})
assert(prevented&&!api().pending&&!api().selected)
assert.deepEqual(api().city,initial)
get('hint').onclick()
const hint=api().pending
cell(hint.x,hint.y).onclick()
assert.deepEqual(api().city,hint.copy)
get('undo').onclick()
assert.deepEqual(api().city,initial)
let rotated=false
const steps=[
  [ 51, 24, 29 ],  [ 47, 28, 30 ], [ 54, 28, 28 ],
  [ 75, 24, 25 ],  [ 46, 25, 30 ], null,
  [ 53, 25, 29 ],  [ 56, 26, 30 ], [ 62, 25, 26 ],
  [ 79, 26, 25 ],  [ 75, 25, 25 ], [ 65, 26, 27 ],
  null,            [ 65, 24, 25 ], [ 70, 30, 27 ],
  [ 52, 30, 25 ],  [ 89, 26, 27 ], [ 50, 27, 29 ],
  [ 66, 27, 30 ],  [ 61, 26, 31 ], null,
  [ 76, 28, 31 ],  [ 57, 25, 24 ], [ 93, 27, 28 ],
  [ 94, 25, 28 ],  [ 91, 26, 31 ], null,
  [ 92, 27, 31 ],  [ 69, 27, 24 ], [ 84, 27, 25 ],
  [ 83, 27, 26 ],  [ 97, 31, 29 ], [ 71, 30, 29 ],
  null,            null,           [ 80, 30, 25 ],
  [ 107, 24, 24 ], null
]
for(const step of steps){
 if(!step){
 const values=townApi.townReport(api().city).values
 get('end').onclick()
 assert.deepEqual(api().city.records.at(-1),values)
 continue
}
 const [id,x,y]=step,s=api().city,b=s.buildings.find(v=>v.id===id)
 const before=structuredClone(s)
 cell(b.x,b.y).onclick()
 cell(x,y).onclick()
 assert(!townApi.move(before,id,x,y).err)
 assert.deepEqual(api().city,before)
 assert(!api().selected&&!api().pending&&get('confirm').hidden)
 const target=before.buildings.find(c=>c.w!==c.h&&townApi.moveCost(c)<=before.ap)
 if(!rotated&&target){
 const copy=structuredClone(before)
 if(!townApi.move(copy,target.id,target.x,target.y,true).err){
 cell(target.x,target.y).onclick()
 get('rotate').onclick()
 get('board').oncontextmenu({preventDefault(){}})
 assert(!api().turning&&!api().selected)
 assert.deepEqual(api().city,before)
 cell(target.x,target.y).onclick()
 get('rotate').onclick()
 cell(target.x,target.y).onclick()
 assert.deepEqual(api().city,copy)
 get('undo').onclick()
 rotated=true
 }
 }
}
assert(rotated)
assert.equal(api().city.streak,2)
console.log(api().city.result,api().city.records)
get('undo').onclick()
assert(!api().city.result)
get('seed').onclick()
assert.equal(api().city.seed,2)
const sample=(id,fam,x,y,lvl=1,w=1)=>({id,fam,x,y,w,h:1,lvl})
const s={buildings:[sample(1,'house',0,0),sample(2,'park',1,1),sample(3,'market',1,0),sample(4,'market',2,2,2),sample(5,'field',4,0,2,2),sample(6,'water',6,1),sample(7,'lumber',6,3),sample(8,'quarry',6,5),sample(9,'shop',7,4)]}
const r=townApi.townReport(s)
assert.deepEqual(r.values,[16.5,4.4,60])
assert.deepEqual(r.effects[1],{park:5,market:5})
assert(r.effects[7].shop&&r.effects[8].shop)

s.records=[[1,1,85]]
assert.equal(townApi.townReport(s).values[2],67)
assert.equal(townApi.townReport(s).values[2],67)

// A long shared edge counts once. Diagonals stack, a gap of one cell disqualifies even Lv3.
const field=sample(1,'field',2,2,2,2)
const waters=[sample(2,'water',2,1,2,2),sample(3,'water',4,3),sample(4,'water',5,2,3,2)]
const test={buildings:[field,...waters,sample(5,'house',7,7)]}
assert.equal(townApi.townReport(test).effects[1].water,40)
assert.equal(townApi.townReport(test).outputs[1],21)
for(const k of ['market','park','water','shop']){
 const target=sample(1,townApi.links[k][0],1,1)
 const sources=[sample(2,k,0,0),sample(3,k,1,0,2),sample(4,k,3,1,3)]
 const result=townApi.townReport({buildings:[target,...sources,sample(5,'house',6,6)]})
 assert.equal(result.effects[1][k],k==='market'||k==='park'?20:40)
}
