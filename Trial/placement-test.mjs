import assert from 'node:assert/strict'
import {townApi} from './build.mjs'
const {townStart,origin:o,trialMove}=townApi
for(const [w,h,lvl] of [[1,2,2],[2,1,2],[2,3,4],[3,2,4]]){
 const s=townStart()
 const b={id:90,x:o,y:o,w,h,lvl,fam:'field'}
 s.ap=20
 s.buildings=[b]
 const test=(x,y,rot=false)=>{
 const t=structuredClone(s)
 const r=trialMove(t,b.id,x,y,rot)
 return [t,r]
 }
 const [kept,k]=test(o+3,o+3)
 assert(!k.err&&!k.autoRotated)
 assert.equal(kept.buildings[0].w,w)
 const x=o+8-h,y=o+8-w
 const [turned,r]=test(x,y)
 assert(!r.err&&r.autoRotated)
 assert.deepEqual(turned.buildings[0],{...b,x,y,w:h,h:w,spent:w*h})
 assert.equal(turned.ap,20-w*h)
 const [failed,f]=test(o+7,o+7)
 assert(f.err)
 assert.deepEqual(failed,s)
 s.buildings.push({id:91,fam:'water',lvl:1,x:o+3+w-1,y:o+3+h-1,w:1,h:1})
 assert(test(o+3,o+3)[1].autoRotated)
 s.ap=0
 assert.deepEqual(test(x,y)[0],s)
}
console.log('Placement OK')
