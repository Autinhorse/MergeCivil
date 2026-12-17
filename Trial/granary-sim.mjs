import {run} from './town-sim.mjs'
const count=Number(process.argv[2]||20)
for(const mode of [0,1,2]){
 const games=Array.from({length:count},(_,i)=>run(i+1,mode,true))
 const wins=games.filter(r=>r.win)
 console.log({mode,count,wins:wins.length,built:games.filter(r=>r.stage>=3).length,meanTurn:wins.length&&wins.reduce((n,r)=>n+r.turn,0)/wins.length})
 if(mode===2)console.log(games[0].log,games[0].win)
}
