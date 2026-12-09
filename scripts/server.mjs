import './build.mjs';
import {createServer} from 'node:http';
import {mkdirSync,readFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {localDB} from './local-db.mjs';
import {farmDay} from '../app/model.js';
const {default:worker}=await import('../dist/server/index.js');
const port=Number(process.env.PORT||4176),origin=process.env.APP_ORIGIN||'http://127.0.0.1:'+port;
if(process.env.NODE_ENV==='production'&&(!process.env.DATA_DIR||!origin.startsWith('https://')))throw Error('Set DATA_DIR to a persistent volume and APP_ORIGIN to the public HTTPS origin.');
const dir=process.env.DATA_DIR||'.local';mkdirSync(dir,{recursive:true,mode:0o700});
const stored=join(dir,'bootstrap-verifier');
const env={...process.env,DB:localDB(join(dir,'records.sqlite')),BOOTSTRAP_VERIFIER:process.env.BOOTSTRAP_VERIFIER||(existsSync(stored)?readFileSync(stored,'utf8').trim():'')};
if(!env.BOOTSTRAP_VERIFIER)throw Error('Initialize your admin password with node scripts/setup-admins.mjs first, or set BOOTSTRAP_VERIFIER.');
if(!/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(env.BOOTSTRAP_VERIFIER))throw Error('Invalid bootstrap verifier.');
if(!env.ALERT_JOB_TOKEN)env.ALERT_JOB_TOKEN=crypto.randomUUID()+crypto.randomUUID();
const localhost=!process.env.APP_ORIGIN;
createServer(async(req,res)=>{
  if(localhost&&req.headers.host!=='127.0.0.1:'+port){res.writeHead(403).end();return;}
  try{
    const headers=new Headers(req.headers);headers.set('cf-connecting-ip',req.socket.remoteAddress||'local');
    let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>32768){res.writeHead(413).end();return;}chunks.push(c);}
    const url=new URL(req.url,origin);if(url.origin!==new URL(origin).origin){res.writeHead(400).end();return;}
    const r=await worker.fetch(new Request(url,{method:req.method,headers,body:chunks.length?Buffer.concat(chunks):undefined}),env);
    res.writeHead(r.status,Object.fromEntries(r.headers));res.end(Buffer.from(await r.arrayBuffer()));
  }catch{res.writeHead(500).end('Farm service unavailable');}
}).listen(port,localhost?'127.0.0.1':'0.0.0.0',()=>console.log('Aura Farms is listening at '+origin));
let running=false,completed='';
async function dailyDelivery(){
  if(running||!(env.WA_TOKEN&&env.WA_PHONE_ID&&env.WA_TEMPLATE&&env.WA_RECIPIENTS))return;
  const day=farmDay(),hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',hourCycle:'h23'}).format(new Date()));
  if(hour<8||completed===day)return;
  running=true;
  try{const r=await worker.fetch(new Request(new URL('/api/notify',origin),{method:'POST',headers:{authorization:'Bearer '+env.ALERT_JOB_TOKEN}}),env);if(r.ok)completed=day;else console.error('Stock alert submission requires review:',r.status);}
  finally{running=false;}
}
setInterval(()=>dailyDelivery().catch(()=>console.error('Alert check failed.')),60000).unref();
dailyDelivery().catch(()=>console.error('Alert check failed.'));
