import {json, fail, required} from './common.js';
const enc=new TextEncoder(),hex=a=>Array.from(new Uint8Array(a),c=>c.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
async function digest(s){return hex(await crypto.subtle.digest('SHA-256',enc.encode(s)));}
async function verifier(password,salt){
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 return hex(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:100000,salt:enc.encode(salt)},key,256));
}
export async function passwordHash(password){const salt=random();return salt+'.'+await verifier(password,salt);}
async function passwordOk(password,stored){const [salt,h]=stored.split('.'),v=await verifier(password,salt);let diff=v.length^h.length;for(let i=0;i<v.length;i++)diff|=v.charCodeAt(i)^h.charCodeAt(i);return diff===0;}
const username=s=>String(s||'').trim().toLowerCase();
function validPassword(s){if(typeof s!=='string'||s.length<12||s.length>128)fail('Choose a password between 12 and 128 characters.');}
function sessionCookie(token,req,seconds){const secure=new URL(req.url).protocol==='https:';return (secure?'__Host-farm':'farm_local')+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+seconds+(secure?'; Secure':'');}
async function sessionKey(req){const name=new URL(req.url).protocol==='https:'?'__Host-farm':'farm_local',value=req.headers.get('cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(name+'='))?.slice(name.length+1);return value&&/^[a-f0-9]{64}$/.test(value)?digest(value):'';}
export async function account(req,db){
 const key=await sessionKey(req);if(!key)fail('Sign in to your farm account.',401);
 const m=await db.prepare('SELECT a.* FROM accounts a JOIN sessions s ON s.username=a.username WHERE s.id=? AND s.expires>?').bind(key,Date.now()).first();
 if(!m)fail('Your session has ended. Sign in again.',401);return m;
}
async function issueSession(db,user,req){
 const token=random(),key=await digest(token),seconds=12*3600;
 await db.batch([db.prepare('DELETE FROM sessions WHERE expires<=?').bind(Date.now()),db.prepare('INSERT INTO sessions VALUES(?,?,?)').bind(key,user,Date.now()+seconds*1000)]);
 const r=json({ok:true});r.headers.set('Set-Cookie',sessionCookie(token,req,seconds));return r;
}
export async function authRoute(req,env,path,b){
 const db=env.DB;
 if(path==='/api/login'){
  const user=username(b.username),pw=b.password;
  if(!/^[a-z0-9._-]{3,64}$/.test(user)||typeof pw!=='string'||pw.length>128)fail('Check your username and password.',401);
  const bucket=Math.floor(Date.now()/900000),ip=req.headers.get('cf-connecting-ip')||'local';
  const ids=[await digest('user:'+user),await digest('ip:'+ip)];
  const counts=await db.batch([db.prepare('DELETE FROM login_limits WHERE bucket<?').bind(bucket),...ids.map(id=>db.prepare('INSERT INTO login_limits VALUES(?,?,1) ON CONFLICT(id,bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts').bind(id,bucket))]);
  if(counts[1].results[0].attempts>12||counts[2].results[0].attempts>90)fail('Too many sign-in attempts. Try again in 15 minutes.',429);
  const defaults={'akash.babu':'Akash','sathish.madhavan':'Sathish'};
  if(Object.hasOwn(defaults,user)&&env.BOOTSTRAP_VERIFIER){
   await db.batch(Object.entries(defaults).map(([login,name])=>db.prepare("INSERT OR IGNORE INTO accounts VALUES(?,?, 'admin',?,1)").bind(login,name,env.BOOTSTRAP_VERIFIER)));
  }
  const m=await db.prepare('SELECT * FROM accounts WHERE username=?').bind(user).first();
  const ok=await passwordOk(pw,m?.verifier||('0'.repeat(64)+'.'+'0'.repeat(64)));
  if(!m||!ok)fail('Check your username and password.',401);
  return issueSession(db,user,req);
 }
 const m=await account(req,db);
 if(path==='/api/logout'){
  await db.prepare('DELETE FROM sessions WHERE id=?').bind(await sessionKey(req)).run();const r=json({ok:true});r.headers.set('Set-Cookie',sessionCookie('',req,0));return r;
 }
 if(path==='/api/password'){
  validPassword(b.password);
  if(!await passwordOk(String(b.current||''),m.verifier))fail('Current password is incorrect.');
  if(b.current===b.password)fail('Choose a different password.');
  const newHash=await passwordHash(b.password);
  const [updated]=await db.batch([db.prepare('UPDATE accounts SET verifier=?,must_change=0 WHERE username=? AND verifier=?').bind(newHash,m.username,m.verifier),db.prepare('DELETE FROM sessions WHERE username=?').bind(m.username)]);
  if(!updated.meta.changes)fail('Account changed. Sign in again.',409);
  return issueSession(db,m.username,req);
 }
 fail('Unknown operation.',404);
}
export async function saveAccount(db,b){
 const user=username(b.username);
 if(!/^[a-z0-9._-]{3,64}$/.test(user))fail('Use 3–64 letters, numbers, dots, hyphens or underscores for the username.');
 if(['akash.babu','sathish.madhavan'].includes(user))fail('This admin login is reserved.');
 validPassword(b.password);
 const r=await db.prepare("INSERT OR IGNORE INTO accounts VALUES(?,?,'employee',?,1)").bind(user,required(b.name,'the employee name'),await passwordHash(b.password)).run();
 if(!r.meta.changes)fail('That username already exists.',409);
 return json({saved:true});
}
