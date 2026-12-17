import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
class Element {
 style={}; children=[]
 set innerHTML(v){this.html=v;this.children=Array.from(v.matchAll(/<button/g),()=>new Element())}
 replaceChildren(){this.children=[]}
 append(e){this.children.push(e)}
}
const list={}
const get=id=>list[id]??=new Element()
const js=readFileSync(new URL('index.html',import.meta.url),'utf8').split('<script type="module">')[1].split('</script>')[0]
const api=Function('document',js+'\nreturn ()=>state')({getElementById:get,createElement:()=>new Element()})
assert.equal(get('map').children.length,64)
const before=structuredClone(api())
get('map').children.find(b=>b.className==='water').onclick()
get('map').oncontextmenu({preventDefault(){}})
assert.deepEqual(api(),before)
get('map').children.find(b=>b.className==='water').onclick()
get('map').children.find(b=>b.className==='empty').onclick()
assert.equal(api().ap,2)
get('undo').onclick()
assert.deepEqual(before,api())
for(let i=0;i<5;i++)get('next').onclick()
assert(api().result)
get('tabs').children[1].onclick()
assert(api().wonder)
for(let i=0;i<5;i++)get('next').onclick()
assert.equal(api().turn,6)
for(let i=0;i<4&&!api().stage;i++){
 const spot=get('map').children.find(b=>b.className==='spot')
 if(spot)spot.onclick()
 else{
 const b=api().buildings.find(b=>b.x<27&&b.y<27)
 const cell=get('map').children.find(t=>t.style.gridArea.startsWith((b.y-23)+' / '+(b.x-23)+' /'))
 cell.onclick()
 get('map').children.findLast(t=>t.className==='empty').onclick()
 }
}
assert(api().stage)
while(!api().result)get('next').onclick()
console.log(api().stage,api().result)
get('change').onclick()
assert.equal(api().seed,2)
