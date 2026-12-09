export const BASE_ITEMS = [
  ['spawn','Mushroom spawn','kg',3,5], ['formalin','Formalin','L',3,0],
  ['carbondizer','Carbondizer','kg',3,0], ['pp','PP bag covers','kg',3,0],
  ['thread','Hanging thread','bundles',3,0], ['bands','Rubber bands','kg',3,0],
  ['packing','Packing pouches','pcs',3,0], ['labels','Brand labels','pcs',3,0]
].map(([id,name,unit,lead,rest])=>({id,name,unit,lead,rest,buffer:5,min:0,rate:0,spec:''}));
export const entryNames={purchase:'Stock received',use:'Material used',bags:'Grow bags added',harvest:'Mushrooms harvested',pack:'Mushrooms packed',sale:'Buyer sale',waste:'Wastage recorded',expense:'Expense paid'};
export const round=n=>Math.round((n+Number.EPSILON)*1000)/1000;
export function farmDay(d=new Date()){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(d);}
export function shift(day,n){return new Date(Date.parse(day+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);}
export function itemsFor(rows){const items=new Map(BASE_ITEMS.map(i=>[i.id,i]));for(const r of rows.filter(r=>r.kind==='item')) items.set(r.id,r);return [...items.values()];}
export function totals(entries){
  const t={harvest:0,packed:0,sold:0,waste:0,revenue:0,spent:0,bags:0,bagKg:0,spawn:0};
  for(const e of entries){
    if(e.type==='harvest')t.harvest+=e.qty;
    if(e.type==='pack')t.packed+=e.qty;
    if(e.type==='sale'){t.sold+=e.qty;t.revenue+=Math.round(e.qty*e.price*100)/100;}
    if(e.type==='waste')t.waste+=e.qty;
    if(e.type==='purchase'||e.type==='expense')t.spent+=e.cost;
    if(e.type==='bags'){t.bags+=e.count;t.bagKg+=e.qty;}
    if(e.type==='use'&&e.item==='spawn')t.spawn+=e.qty;
  }
  return Object.fromEntries(Object.entries(t).map(([k,v])=>[k,round(v)]));
}
export function stocks(rows,day){
  const entries=rows.filter(e=>e.kind==='entry'&&e.day<=day);
  return itemsFor(rows).map(i=>{
    const used=entries.filter(e=>e.type==='use'&&e.item===i.id);
    const lots=entries.filter(e=>e.type==='purchase'&&e.item===i.id);
    const sum=a=>round(a.reduce((s,e)=>s+e.qty,0));
    const consumed=sum(used),onHand=round(sum(lots)-consumed),ready=round(sum(lots.filter(e=>e.ready<=day))-consumed);
    const recent=used.filter(e=>e.day>=shift(day,-13));
    const first=entries.filter(e=>e.item===i.id).map(e=>e.day).sort()[0];
    const days=Math.min(14,Math.max(1,1+(Date.parse(day)-Date.parse(first||day))/86400000));
    const rate=i.rate||sum(recent)/days;
    let empty=null;
    if(rate>0){
      let remaining=ready;
      const pending=lots.filter(e=>e.ready>day).sort((a,b)=>a.ready.localeCompare(b.ready));
      let cursor=0;
      for(const lot of pending){
        const due=(Date.parse(lot.ready)-Date.parse(day))/86400000;
        if(remaining+0.000001<(due-cursor)*rate)break;
        remaining=round(remaining-(due-cursor)*rate+lot.qty);cursor=due;
      }
      empty=Math.min(36500,cursor+Math.floor(Math.max(0,remaining)/rate));
    }
    const active=lots.length>0||used.length>0||i.min>0||i.rate>0;
    const order=empty===null?null:shift(day,empty-i.lead-i.rest);
    const reorder=Boolean(active&&((order&&order<=shift(day,i.buffer))||onHand<=i.min));
    return {...i,onHand,ready,rateUsed:round(rate),empty,order,reorder,active,lots:lots.filter(e=>e.ready>day)};
  });
}
export function checkBalances(rows){
  const deltas=new Map();
  function add(key,day,n){const m=deltas.get(key)||new Map();m.set(day,round((m.get(day)||0)+n));deltas.set(key,m);}
  for(const e of rows.filter(x=>x.kind==='entry')){
    if(e.type==='purchase')add(e.item,e.ready,e.qty);
    if(e.type==='use')add(e.item,e.day,-e.qty);
    if(e.type==='harvest')add('Loose mushrooms',e.day,e.qty);
    if(e.type==='pack'){add('Loose mushrooms',e.day,-e.qty);add('Packed mushrooms',e.day,e.qty);}
    if(e.type==='sale')add('Packed mushrooms',e.day,-e.qty);
    if(e.type==='waste')add(e.stage==='packed'?'Packed mushrooms':'Loose mushrooms',e.day,-e.qty);
  }
  for(const [key,days] of deltas){
    let balance=0;
    for(const [date,delta] of [...days].sort(([a],[b])=>a.localeCompare(b))){
      balance=round(balance+delta);
      if(balance<0){const item=itemsFor(rows).find(i=>i.id===key);throw Error((item?.name||key)+' has insufficient available stock on '+date+'. Record the earlier receipt, harvest or packing first.');}
    }
  }
}
