import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const assets={};
for(const [url,file,type] of [
  ['/','web/index.html','text/html; charset=utf-8'],['/style.css','web/style.css','text/css'],
  ['/ui.js','web/ui.js','text/javascript'],['/icons.js','web/icons.js','text/javascript'],
  ['/model.js','app/model.js','text/javascript'],['/favicon.svg','web/favicon.svg','image/svg+xml']
])assets[url]={body:read(file),type};
const jpg=readFileSync('web/oyster-engraving.jpg').toString('base64');
const model=read('app/model.js').replace(/^export /gm,'');
const server=['common','auth','server'].map(n=>read('app/'+n+'.js').replace(/^import .*\n/gm,'').replace(/^export /gm,'')).join('\n');
const logo=readFileSync('web/emblem.jpg').toString('base64');
const worker=[
  model,server,'const logo='+JSON.stringify(logo)+';', 'const assets='+JSON.stringify(assets)+';', 'const jpg='+JSON.stringify(jpg)+';',
  `export default {async fetch(request,env){
    const path=new URL(request.url).pathname;
    if(path.startsWith('/api/'))return handleApi(request,env);
    if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405});
    if(path==='/oyster.jpg'||path==='/emblem.jpg')return new Response(Uint8Array.from(atob(path==='/emblem.jpg'?logo:jpg),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, max-age=86400'}});
    const a=Object.hasOwn(assets,path)?assets[path]:null;
    if(!a)return new Response('Page not found',{status:404});
    return new Response(a.body,{headers:{'Content-Type':a.type,'Cache-Control':'no-cache','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; object-src 'none'"}})
  }}`
].join('\n');
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/.openai',{recursive:true});
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');writeFileSync('dist/server/index.js',worker);
console.log('Built Aura Farms worker.');
