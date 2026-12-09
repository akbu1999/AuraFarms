import test from 'node:test';
import assert from 'node:assert/strict';
import {localDB} from '../scripts/local-db.mjs';
import {handleApi} from '../app/server.js';
import {passwordHash} from '../app/auth.js';
import {farmDay,shift,stocks,totals,checkBalances} from '../app/model.js';
const day=farmDay(),uid=()=>crypto.randomUUID(),password=()=>crypto.randomUUID();
async function farm(){
 const initial=password(),env={DB:localDB(),BOOTSTRAP_VERIFIER:await passwordHash(initial)};
 function client(){let cookie='';return async(path,b,headers={})=>{
   const r=await handleApi(new Request('https://farm.example/api/'+path,{method:b?'POST':'GET',headers:{cookie,'content-type':'application/json',...headers},body:b?JSON.stringify(b):undefined}),env);
   if(r.headers.has('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return [r.status,await r.json(),r.headers];
 };}
 const admin=client();assert.equal((await admin('state'))[0],401);
 assert.equal((await admin('login',{username:'akash.babu',password:initial}))[0],200);
 assert.equal((await admin('state'))[0],428);
 assert.equal((await admin('password',{current:initial,password:password()}))[0],200);
 async function save(c,record){const [,state]=await c('state');return c('record',{version:state.version,record});}
 return {admin,env,client,save,initial};
}
const entry=(type,fields)=>({id:uid(),kind:'entry',day,type,...fields});
test('two admins, forced rotation, employee permissions and logout',async()=>{
 const {admin,client,save,initial}=await farm(),emp=client(),pw=password();
 const [,s]=await admin('state');assert.equal(s.team.length,2);
 const second=client();assert.equal((await second('login',{username:'sathish.madhavan',password:initial}))[0],200);assert.equal((await second('state'))[0],428);
 assert.equal((await admin('team',{username:'parkunam',name:'Parkunam',password:pw}))[0],200);
 await emp('login',{username:'parkunam',password:pw});await emp('password',{current:pw,password:password()});
 assert.equal((await emp('state'))[1].me.role,'employee');assert.deepEqual((await emp('state'))[1].team,[]);
 assert.equal((await emp('team',{username:'xuser',name:'X',password:pw}))[0],403);
 const h=entry('harvest',{qty:6});assert.equal((await save(emp,h))[0],200);
 assert.equal((await save(emp,{...h,qty:7}))[0],403);assert.equal((await save(admin,{...h,qty:7}))[0],200);
 await emp('logout',{});assert.equal((await emp('state'))[0],401);
});
test('ready lots, historical corrections, spend and reorder buffer',async()=>{
 const {admin,save}=await farm();
 const receipt=entry('purchase',{item:'spawn',day:shift(day,-10),ready:shift(day,-5),qty:12,cost:1620});
 assert.equal((await save(admin,receipt))[0],200);
 assert.equal((await save(admin,entry('use',{item:'spawn',day:shift(day,-6),qty:1})))[0],400);
 assert.equal((await save(admin,entry('use',{item:'spawn',qty:2})))[0],200);
 assert.equal((await save(admin,entry('purchase',{item:'spawn',qty:5,cost:675,ready:shift(day,5)})))[0],200);
 assert.equal((await save(admin,{...receipt,qty:1}))[0],400);
 const [,state]=await admin('state'),rows=state.rows;
 const stock=stocks([...rows,{kind:'item',id:'spawn',name:'Spawn',rate:2,lead:3,rest:5,buffer:5,min:0}],day).find(i=>i.id==='spawn');
 assert.equal(stock.onHand,15);assert.equal(stock.ready,10);assert.equal(stock.empty,7);assert.equal(stock.order,shift(day,-1));assert.ok(stock.reorder);
 assert.equal(totals(rows).spent,2295);
});
test('business buyer, loose and packed mushrooms, sales, costs and concurrent entries',async()=>{
 const {admin,save}=await farm(),buyer={id:uid(),kind:'buyer',name:'Test store'};
 for(const r of [buyer,entry('harvest',{qty:8}),entry('pack',{qty:6}),entry('sale',{qty:5,buyer:buyer.id,price:200}),entry('waste',{stage:'loose',qty:1,note:'Dried'}),entry('expense',{cost:300,category:'Extra labour',note:'Packing help'}),entry('bags',{qty:25,count:10})])assert.equal((await save(admin,r))[0],200);
 assert.equal((await save(admin,entry('sale',{qty:2,buyer:buyer.id,price:200})))[0],400);
 const [,s]=await admin('state');assert.equal(totals(s.rows).revenue,1000);assert.equal(totals(s.rows).spent,300);
 const results=await Promise.all([1,2].map(()=>admin('record',{version:s.version,record:entry('harvest',{qty:1})})));
 assert.deepEqual(results.map(r=>r[0]).sort(),[200,409]);
 const [,next]=await admin('state');assert.equal(next.version,s.version+1);
 assert.throws(()=>checkBalances(next.rows.filter(r=>r.type!=='harvest')));
 assert.equal((await admin('record',{}, {origin:'https://elsewhere.example'}))[0],403);
});
test('calendar counts waiting lots only if they mature before the first shortage',()=>{
 const rules={kind:'item',name:'Spawn',unit:'kg',id:'spawn',rate:1,lead:3,rest:5,buffer:5,min:0};
 const rows=[rules,entry('purchase',{item:'spawn',qty:13,ready:day}),entry('purchase',{item:'spawn',qty:20,ready:shift(day,16)})];
 const x=stocks(rows,day).find(i=>i.id==='spawn');assert.equal(x.empty,13);assert.equal(x.order,shift(day,5));assert.ok(x.reorder);
});
test('WhatsApp sender deduplicates accepted daily notices across repeated checks',async()=>{
 const {env,admin,save}=await farm();
 await save(admin,{kind:'item',id:'spawn',name:'Spawn',unit:'kg',lead:3,rest:5,buffer:5,min:2,rate:1});
 Object.assign(env,{WA_TOKEN:'test',WA_PHONE_ID:'123',WA_RECIPIENTS:'910000000000',WA_TEMPLATE:'farm_stock',ALERT_JOB_TOKEN:uid()});
 const original=globalThis.fetch;let count=0;globalThis.fetch=async(_,options)=>{count++;assert.equal(JSON.parse(options.body).type,'template');return Response.json({messages:[{id:'mock'}]});};
 try{assert.equal((await admin('notify',{}))[1].sent,1);assert.equal((await admin('notify',{}))[1].skipped,1);assert.equal(count,1);}
 finally{globalThis.fetch=original;}
});
