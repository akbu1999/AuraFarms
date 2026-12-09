import { BASE_ITEMS, entryNames, farmDay, shift, round, stocks, checkBalances, itemsFor } from './model.js';
import {json,fail,clean,required} from './common.js';
import {account,authRoute,saveAccount} from './auth.js';
function number(x,label,min=0,step=0.001){
  const n=Number(x);
  if(x===''||x==null||!Number.isFinite(n)||n<min||n>1e8||Math.abs(n/step-Math.round(n/step))>0.0001)fail('Check '+label+'.');
  return n;
}
function date(x){if(!/^\d{4}-\d{2}-\d{2}$/.test(x)||!Number.isFinite(Date.parse(x))||shift(x,0)!==x)fail('Enter a valid date.');return x;}
const uuid=x=>/^[a-f0-9]{8}-[a-f0-9-]{27}$/i.test(x);
async function snapshot(db){
  await db.prepare('INSERT OR IGNORE INTO ledger_revision(id) VALUES(1)').run();
  const [v,r]=await db.batch([db.prepare('SELECT version FROM ledger_revision WHERE id=1'),db.prepare('SELECT body FROM records ORDER BY updated DESC,id')]);
  return {version:v.results[0].version,rows:r.results.map(x=>JSON.parse(x.body))};
}
function validate(input,rows,old,m){
  const {kind,id}=input;
  if(!uuid(id)&&!(kind==='item'&&BASE_ITEMS.some(i=>i.id===id)))fail('Invalid record ID.');
  if(old&&old.kind!==kind)fail('Record type cannot change.');
  if(old&&m.role!=='admin')fail('An admin can correct a saved record.',403);
  if(kind==='buyer')return {id,kind,name:required(input.name,'the business name'),contact:clean(input.contact),phone:clean(input.phone,32),address:clean(input.address),gst:clean(input.gst,20),booksId:clean(input.booksId,100)};
  if(kind==='item'){
    if(m.role!=='admin')fail('Admin access required.',403);
    const previous=itemsFor(rows).find(i=>i.id===id);
    if(previous&&input.unit!==previous.unit&&rows.some(e=>e.item===id))fail('Create a new material for a different unit.');
    if([input.rest,input.lead,input.buffer].some(x=>Number(x)>365))fail('Set timing between zero and 365 days.');
    return {id,kind,name:required(input.name,'a material name'),unit:required(input.unit,'a unit'),spec:clean(input.spec),lead:number(input.lead,'delivery days',0,1),rest:number(input.rest,'waiting days',0,1),buffer:number(input.buffer,'warning days',0,1),min:number(input.min,'minimum stock'),rate:number(input.rate,'daily use estimate')};
  }
  if(kind!=='entry'||!Object.hasOwn(entryNames,input.type))fail('Choose an entry type.');
  const e={id,kind,type:input.type,day:date(input.day),note:clean(input.note),by:old?.by||m.name,editedBy:m.name};
  if(e.day>farmDay())fail('Record completed work using today or an earlier date.');
  if(e.type!=='expense')e.qty=number(input.qty,'quantity',0.001);
  if(['purchase','use'].includes(e.type)){
    const i=itemsFor(rows).find(i=>i.id===input.item);if(!i)fail('Choose a material.');e.item=i.id;
    if(['pcs','bundles'].includes(i.unit)&&!Number.isInteger(e.qty))fail('Use a whole number of '+i.unit+'.');
    if(e.type==='purchase'){
      e.cost=number(input.cost,'total paid',0,0.01);e.spec=clean(input.spec);
      e.ready=date(input.ready||shift(e.day,i.rest));if(e.ready<e.day)fail('Ready date must be on or after receipt.');
    }
  }
  if(e.type==='bags')e.count=number(input.count,'number of bags',1,1);
  if(e.type==='sale'){
    if(!rows.some(b=>b.kind==='buyer'&&b.id===input.buyer))fail('Choose a saved buyer.');
    e.buyer=input.buyer;e.price=number(input.price,'price per kg',0.01,0.01);
  }
  if(e.type==='waste'){if(!['loose','packed'].includes(input.stage))fail('Choose the stock to deduct.');e.stage=input.stage;e.note=required(input.note,'a wastage reason');}
  if(e.type==='expense'){
    if(!['Extra labour','Electricity (EB)','Other'].includes(input.category))fail('Choose an expense category.');
    e.category=input.category;e.cost=number(input.cost,'amount paid',0.01,0.01);e.note=required(input.note,'the worker, bill month or expense details');
  }
  return e;
}
async function sendAlerts(env){
  if(!env.WA_TOKEN||!env.WA_PHONE_ID||!env.WA_TEMPLATE||!env.WA_RECIPIENTS)fail('WhatsApp Business settings are incomplete.',503);
  const day=farmDay(),{rows}=await snapshot(env.DB),alerts=stocks(rows,day).filter(i=>i.reorder);
  if(!alerts.length)return {alerts:0,sent:0};
  const summary=alerts.map(i=>i.name+' ('+i.ready+' '+i.unit+' ready'+(i.order?', order by '+i.order:'')+')').join(', ').slice(0,800);
  let sent=0,skipped=0;
  for(const dest of [...new Set(env.WA_RECIPIENTS.split(',').map(x=>x.trim()).filter(Boolean))]){
    if(!/^\d{8,15}$/.test(dest))fail('Use international recipient numbers with digits only.');
    const result=await env.DB.prepare("INSERT INTO notices VALUES(?,?,'pending',?) ON CONFLICT(day,recipient) DO UPDATE SET status='pending',updated=excluded.updated WHERE notices.status='failed'").bind(day,dest,Date.now()).run();
    if(!result.meta.changes){skipped++;continue;}
    const url='https://graph.facebook.com/'+(env.WA_VERSION||'v27.0')+'/'+encodeURIComponent(env.WA_PHONE_ID)+'/messages';
    let response;
    try{response=await fetch(url,{method:'POST',headers:{Authorization:'Bearer '+env.WA_TOKEN,'Content-Type':'application/json'},body:JSON.stringify({messaging_product:'whatsapp',to:dest,type:'template',template:{name:env.WA_TEMPLATE,language:{code:env.WA_LANGUAGE||'en_US'},components:[{type:'body',parameters:[{type:'text',text:summary}]}]}})});}
    catch{fail('Provider response was uncertain. Review delivery before retrying.',502);}
    await env.DB.prepare('UPDATE notices SET status=?,updated=? WHERE day=? AND recipient=?').bind(response.ok?'accepted':'failed',Date.now(),day,dest).run();
    if(!response.ok)fail('WhatsApp declined the template. Check sender settings and retry.',502);
    sent++;
  }
  return {alerts:alerts.length,sent,skipped};
}
export async function handleApi(req,env){
  try{
    const path=new URL(req.url).pathname,db=env.DB;
    if(req.method==='POST'&&req.headers.get('origin')&&req.headers.get('origin')!==new URL(req.url).origin)fail('Origin mismatch.',403);
    if(path==='/api/notify'&&req.method==='POST'&&env.ALERT_JOB_TOKEN&&req.headers.get('authorization')==='Bearer '+env.ALERT_JOB_TOKEN)return json(await sendAlerts(env));
    const isPost=req.method==='POST';
    let b;
    if(isPost){
      if(!req.headers.get('content-type')?.includes('application/json'))fail('Expected JSON.',415);
      const raw=await req.text();if(raw.length>25000)fail('Entry is too large.');
      try{b=JSON.parse(raw);}catch{fail('Invalid JSON.');}
      if(!b||typeof b!=='object'||Array.isArray(b))fail('Expected a record.');
      if(['/api/login','/api/logout','/api/password'].includes(path))return await authRoute(req,env,path,b);
    }
    const m=await account(req,db),admin=m.role==='admin';
    if(m.must_change)fail('Choose your personal password before accessing farm records.',428);
    if(path==='/api/state'&&req.method==='GET'){
      const state=await snapshot(db);
      return json({...state,me:{name:m.name,role:m.role,username:m.username},team:admin?(await db.prepare('SELECT username,name,role FROM accounts ORDER BY role,name').all()).results:[],whatsapp:!!(env.WA_TOKEN&&env.WA_PHONE_ID&&env.WA_TEMPLATE&&env.WA_RECIPIENTS)});
    }
    if(req.method!=='POST')fail('Unknown operation.',404);
    if(!req.headers.get('content-type')?.includes('application/json'))fail('Expected JSON.',415);
    if(path==='/api/notify'){if(!admin)fail('Admin access required.',403);return json(await sendAlerts(env));}
    if(path==='/api/team'){if(!admin)fail('Admin access required.',403);return await saveAccount(db,b);}
    if(path!=='/api/record')fail('Unknown operation.',404);
    const {rows,version}=await snapshot(db),old=rows.find(x=>x.id===b.record?.id);
    if(b.version!==version)fail('Another entry was saved. Refresh the totals and review this entry before saving again.',409);
    const record=validate(b.record,rows,old,m);
    try{checkBalances([...rows.filter(x=>x.id!==record.id),record]);}catch(err){fail(err.message);}
    const [write]=await db.batch([
      db.prepare('INSERT INTO records(id,kind,body,actor,updated) SELECT ?,?,?,?,? WHERE (SELECT version FROM ledger_revision WHERE id=1)=? ON CONFLICT(id) DO UPDATE SET body=excluded.body,actor=excluded.actor,updated=excluded.updated').bind(record.id,record.kind,JSON.stringify(record),m.username,new Date().toISOString(),version),
      db.prepare('UPDATE ledger_revision SET version=version+1 WHERE id=1 AND version=?').bind(version)
    ]);
    if(!write.meta.changes)fail('Records changed. Review and save again.',409);
    return json({id:record.id,version:version+1});
  }catch(e){if(!e.status)console.error('Farm API error',e.name);return json({error:e.status?e.message:'Farm data is unavailable. Try again.'},e.status||500);}
}
