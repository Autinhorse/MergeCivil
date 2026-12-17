import {stripTypeScriptTypes} from 'node:module'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const bundle=['data','game'].map(k=>{
 const src=stripTypeScriptTypes(read('../src/v10/'+k+'.ts'))
 return src.replace(/[ \t]+$/gm,"").replace(/import\s*\{[^}]+\}\s*from '\.\/data';/,'').replace(/export /g,'')
}).join('\n')+'\n'+read('trial.js')
const town=bundle+'\n'+read('town.js')
const model=town+'\n'+read('granary.js')
export const townApi=Function(model+'\nreturn {trialMove,townStart,townReport,townEnd,goalValues,origin,move,rectDist,moveCost,links,touching,supplies,projectStart,projectEnd,projectForecast,siteChoices,reserveSite,projectRules}')()
const api=Function(bundle+'\nreturn {start,income,advance,move,sites,build,byId,rectDist,touching,fits,groupOf,origin,moveCost}')()
export default api
writeFileSync(new URL('index.html',import.meta.url),read('page.html').replace('/*ENGINE*/',()=>bundle))

const pack=dir=>readdirSync(new URL(dir,import.meta.url)).filter(file=>/\.(png|webp)$/.test(file)).map(file=>{
 const [key,type]=file.split('.')
 const bytes=readFileSync(new URL(dir+file,import.meta.url))
 return '.sprite.'+key+'{content:url(data:image/'+type+';base64,'+bytes.toString('base64')+')}'
}).join('\n')
const sprites=pack('art/')
for(const project of [false,true]){
 const name=project?'granary.html':'town.html'
 let page=read('town-page.html').replace('/*ENGINE*/',()=>model+'\nconst projectMode='+project+';')
 page=page.replace('/*ISOCSS*/',()=>read('iso.css')+'\n'+(project?pack('valley/'):sprites)).replace('/*ISOVIEW*/',()=>read('roads.js')+'\n'+read('iso.js'))
 if(project)page=page.replace('/*LIFE*/',()=>read('life.js')).replaceAll('河谷新城','河谷大粮仓').replace('河谷试炼　03','河谷试炼　04').replace('href="granary.html">河谷大粮仓','href="town.html">河谷新城')
 writeFileSync(new URL(name,import.meta.url),page)
}
const panorama=read('panorama-page.html')
 .replace('/*ART*/',()=>read('iso.css')+'\n'+sprites)
 .replace('/*VIEW*/',()=>read('roads.js')+'\n'+read('iso.js'))
writeFileSync(new URL('panorama.html',import.meta.url),panorama)
