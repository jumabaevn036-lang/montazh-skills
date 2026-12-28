// node render.cjs <full|solo> <бөлік> <бөлік саны> [уақыттар,үтірмен]
const {chromium}=require('playwright'),fs=require('fs');
(async()=>{process.chdir(__dirname);const[mode,k,n,ts]=process.argv.slice(2);const C=JSON.parse(fs.readFileSync('config.json')),I=JSON.parse(fs.readFileSync('media/info.json'));
const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>{console.error(e.message);process.exitCode=1});
await p.goto('file://'+__dirname+'/page.html');const r=await p.evaluate(([c,i,s])=>init(c,i,s),[C,I,mode=='solo']);if(k=='0')r.warn.forEach(w=>console.log('НАЗАР:',w));
const F=ts?ts.split(',').map(t=>Math.min(r.n-1,Math.round(t*30))):[...Array(r.n).keys()].filter(i=>i%n==k);
for(const i of F){await p.evaluate(i=>go(i),i);await p.screenshot({path:(ts?'frames/still_':'frames/f')+String(i).padStart(5,'0')+'.jpg',type:'jpeg',quality:94})}await b.close()})().catch(e=>{console.error(e);process.exit(1)});
