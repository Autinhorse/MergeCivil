import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const bundle=['data','game'].map(k=>{
 const src=stripTypeScriptTypes(read('../src/v10/'+k+'.ts'))
 return src.replace(/[ \t]+$/gm,"").replace(/import\s*\{[^}]+\}\s*from '\.\/data';/,'').replace(/export /g,'')
}).join('\n')+'\n'+read('trial.js')
const town=bundle+'\n'+read('town.js')
const model=town+'\n'+read('granary.js')
export const townApi=Function(model+'\nreturn {townStart,townReport,townEnd,goalValues,origin,move,rectDist,moveCost,links,touching,supplies,projectStart,projectEnd,projectForecast,siteChoices,reserveSite,projectRules}')()
const api=Function(bundle+'\nreturn {start,income,advance,move,sites,build,byId,rectDist,touching,fits,groupOf,origin,moveCost}')()
export default api
writeFileSync(new URL('index.html',import.meta.url),read('page.html').replace('/*ENGINE*/',()=>bundle))

for(const project of [false,true]){
 const name=project?'granary.html':'town.html'
 let page=read('town-page.html').replace('/*ENGINE*/',()=>model+'\nconst projectMode='+project+';')
 if(project)page=page.replaceAll('河谷新城','河谷大粮仓').replace('河谷试炼　03','河谷试炼　04').replace('href="granary.html">河谷大粮仓','href="town.html">河谷新城')
 writeFileSync(new URL(name,import.meta.url),page)
}
