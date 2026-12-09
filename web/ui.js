import {icon} from './icons.js';
import {BASE_ITEMS,entryNames,farmDay,shift,round,stocks,totals,itemsFor} from './model.js';
const $=q=>document.querySelector(q),esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>new Intl.NumberFormat('en-IN',{maximumFractionDigits:3}).format(n||0),rs=n=>'₹'+fmt(Math.round((n||0)*100)/100);
const today=()=>farmDay(),dateFmt=(d,opts={day:'numeric',month:'short'})=>new Date(d+'T12:00:00Z').toLocaleDateString('en-IN',opts);
const names={overview:'Overview',log:'Daily log',inventory:'Inventory',buyers:'Buyers',calendar:'Calendar',analytics:'Analytics',team:'Team & settings'};
const glyph={purchase:'inventory',use:'leaf',bags:'bag',harvest:'mushroom',pack:'box',sale:'buyers',waste:'scale',expense:'receipt'};
let state,view=location.hash.slice(1)||'overview',period=7,focusDate=today(),calendarMonth=today().slice(0,7),logType='',logDay='',buyerId='',from=shift(today(),-29),to=today(),saving=false;
const main=$('#main'),modal=$('#modal'),admin=()=>state.me.role==='admin',entries=()=>state.rows.filter(x=>x.kind==='entry').sort((a,b)=>b.day.localeCompare(a.day)),buyers=()=>state.rows.filter(x=>x.kind==='buyer'),items=()=>itemsFor(state.rows),get=(id)=>state.rows.find(x=>x.id===id),inventory=()=>stocks(state.rows,today());
function act(title,action,style='action',symbol=''){return `<button class="${style}" data-act="${esc(action)}">${symbol?icon(symbol,17):''}${esc(title)}</button>`;}
function tile(symbol,color=''){return `<span class="tile ${color}">${icon(symbol)}</span>`;}
function selectOptions(list,current){return list.map(([v,t])=>`<option value="${esc(v)}" ${String(current)===String(v)?'selected':''}>${esc(t)}</option>`).join('');}
function notice(msg){$('#toast').textContent=msg;$('#toast').className='show';clearTimeout(notice.timer);notice.timer=setTimeout(()=>$('#toast').className='',3500);}
async function request(path,data){const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{});const d=await r.json();if(!r.ok)throw Object.assign(Error(d.error||'Request failed.'),{status:r.status});return d;}
async function loadState(){state=await request('state');}
function nav(v){if(!names[v]||(!admin()&&['analytics','team'].includes(v)))v='overview';view=v;location.hash=v;document.body.classList.remove('navopen');render();window.scrollTo(0,0);}
function side(){
 const group=(label,list)=>`<div class="navgroup">${label}</div>${list.map(v=>`<button class="nav ${view===v?'active':''}" ${view===v?'aria-current="page"':''} data-act="nav:${v}">${icon(v)}${names[v]}</button>`).join('')}`;
 $('#side').innerHTML=`<div class="brand"><img class="brandmark" src="/emblem.jpg" alt="">Aura Farms</div><nav aria-label="Main">${group('Farm workspace',['overview','log','inventory','buyers'])}${group('Planning',admin()?['calendar','analytics']:['calendar'])}${admin()?group('Management',['team']):''}</nav><div class="sidebottom"><button class="nav" data-act="logout">${icon('prev')}Sign out</button></div><div class="farmfoot">${tile('leaf')}<div><strong>Embalam farm</strong><small>Puducherry, India</small></div></div>`;
 $('#top').innerHTML=`<button class="icon-btn mobile" aria-label="Open navigation" data-act="menu">${icon('menu')}</button><div class="crumb">Workspace ${icon('next',13)} <b>${names[view]}</b></div><div class="topright"><button class="icon-btn" aria-label="Stock alerts" data-act="alerts">${icon('bell')}</button><div class="account"><span class="avatar">${esc(state.me.name.trim().split(/\s+/).slice(0,2).map(x=>x[0]).join('').toUpperCase())}</span><span><strong>${esc(state.me.name)}</strong><small>${admin()?'Administrator':'Farm employee'}</small></span></div></div>`;
}
const periodSelect=()=>`<select class="period" aria-label="Overview period" id="period">${selectOptions([[7,'Last 7 days'],[14,'Last 14 days'],[30,'Last 30 days']],period)}</select>`;
function metric(name,value,unit,sub,sym,color){return `<div class="metric"><div class="top"><label>${name}</label>${tile(sym,color)}</div><strong>${value} <em>${unit}</em></strong><span class="sub">${sub}</span></div>`;}
function metrics(t){return `<div class="metricgrid">${metric('Harvest yield',fmt(t.harvest),'kg',fmt(t.packed)+' kg packed','mushroom','')}${metric('Grow bags',fmt(t.bags),'bags',fmt(t.bagKg)+' kg prepared','bag','gold')}${metric('Buyer sales',rs(t.revenue),'',fmt(t.sold)+' kg sold','buyers','blue')}${metric('Farm spend',rs(t.spent),'','Purchases + expenses','wallet','rose')}</div>`;}
const empty=t=>`<div class="empty">${esc(t)}</div>`;
function chart(data,start,end){
 const days=1+Math.round((Date.parse(end)-Date.parse(start))/86400000),bucket=Math.max(1,Math.ceil(days/8)),points=[];
 for(let i=0;i<days;i+=bucket){const a=shift(start,i),b=shift(start,Math.min(days-1,i+bucket-1));const sum=totals(data.filter(e=>e.day>=a&&e.day<=b));points.push({a,b,h:sum.harvest,s:sum.sold});}
 const sample=!data.length&&state.rows.every(r=>r.kind!=='entry');
 if(sample)points.forEach((p,i)=>{p.h=[4.5,5.5,4,6,5,6.8,5.8,5.1][i];p.s=[3.8,4.8,3.4,5.3,4.4,6.1,5.2,4.5][i];});
 const max=Math.max(2,Math.ceil(Math.max(...points.map(p=>Math.max(p.h,p.s)),0)/2)*2),w=540,h=154,base=126,dx=(w-40)/Math.max(1,points.length),bw=Math.min(16,dx*.29);
 let svg='';
 for(let j=0;j<=4;j++){let y=base-104*j/4;svg+=`<line x1="30" x2="538" y1="${y}" y2="${y}"/><text x="22" y="${y+4}" text-anchor="end">${fmt(max*j/4)}</text>`;}
 points.forEach((p,i)=>{const x=31+dx*(i+.5);svg+=`<g><title>${dateFmt(p.a)} – ${dateFmt(p.b)} · Harvest ${p.h} kg · Sold ${p.s} kg</title>${[[p.h,-bw-1,'#547850'],[p.s,2,'#cbd9ac']].map(([n,o,c])=>`<rect x="${x+o}" y="${base-104*n/max}" width="${bw}" height="${104*n/max}" rx="3" fill="${c}"/>`).join('')}<text x="${x}" y="148" text-anchor="middle">${dateFmt(p.a,days===7?{weekday:'short'}:{day:'numeric',month:'short'})}</text></g>`;});
 return `<div class="legend"><span><i></i>Harvested</span><span><i class="sold"></i>Sold</span>${sample?'<span class="readyTag">Example chart</span>':''}</div><svg class="chart" role="img" aria-label="${sample?'Example chart, illustrative data':'Harvest and sales by date in kilograms'}" viewBox="0 0 ${w} ${h}">${svg}</svg>`;
}
function watch(all=false){
 let st=inventory(),flag=st.filter(i=>i.reorder).sort((a,b)=>(a.order||'').localeCompare(b.order||''));
 const list=all?flag:flag.slice(0,3);
 if(!list.length){const active=st.some(i=>i.active);return `<div class="alertrow">${tile(active?'check':'bag','gold')}<div class="grow"><strong>${active?'No reorders due':'Spawn planning'}</strong><div class="sub">${active?'Stock is above the configured reorder levels.':'3 days for delivery · 5 days to be ready'}</div></div></div><div class="note">${active?'The calendar shows your next order dates.':'Record your ready stock and daily use to see your first order date.'}</div>`;}
 return list.map(i=>`<div class="alertrow">${tile(i.id==='spawn'?'bag':'inventory','gold')}<div class="grow alert-info"><strong>${esc(i.name)}</strong><span class="sub">${fmt(i.ready)} ${esc(i.unit)} ready · ${i.order?'Order by '+dateFmt(i.order):'At minimum stock'}</span></div><span class="chip warn">${!i.order||i.order<=today()?'Order now':'Plan order'}</span></div>`).join('');
}
function info(e){
 const i=items().find(x=>x.id===e.item),b=buyers().find(x=>x.id===e.buyer);
 if(e.type==='purchase'||e.type==='use')return [i?.name||'Material',fmt(e.qty)+' '+(i?.unit||''),e.type==='purchase'?rs(e.cost):''];
 if(e.type==='expense')return [e.category,'',rs(e.cost)];
 if(e.type==='bags')return ['Grow bags',fmt(e.count)+' bags · '+fmt(e.qty)+' kg',''];
 return [e.type==='sale'?b?.name||'Buyer':e.type==='waste'?e.note:entryNames[e.type],fmt(e.qty)+' kg',e.type==='sale'?rs(e.qty*e.price):''];
}
function table(list,limit=Infinity){
 if(!list.length)return empty('No entries for this period.');
 return `<div class="tablewrap"><table><thead><tr><th>Date</th><th>Entry</th><th>Details</th><th>Quantity</th><th>Amount</th>${admin()?'<th></th>':''}</tr></thead><tbody>${list.slice(0,limit).map(e=>{const [label,q,c]=info(e);return `<tr><td>${dateFmt(e.day,{day:'numeric',month:'short',year:'numeric'})}</td><td>${esc(entryNames[e.type])}</td><td>${esc(label)}${e.spec?'<br><small>'+esc(e.spec)+'</small>':''}</td><td>${esc(q||'—')}</td><td>${esc(c||'—')}</td>${admin()?`<td><button class="icon-btn" aria-label="Edit ${esc(entryNames[e.type])}" data-act="edit:${e.id}">${icon('edit',16)}</button></td>`:''}</tr>`;}).join('')}</tbody></table></div>`;
}
function overview(){const start=shift(today(),1-period),data=entries().filter(e=>e.day>=start),t=totals(data);
 if(!admin())return page('Today at the farm','Choose what you want to record.')+quick()+`<div class="twocol"><section class="panel"><h2>Stock watch</h2>${watch()}</section><section class="panel"><h2>Today’s harvest</h2><p>${fmt(totals(entries().filter(e=>e.day===today())).harvest)} kg recorded</p>${act('View daily log','nav:log','textbtn')}</section></div>`;
 return `<section class="hero"><div class="eyebrow">${icon('sun',16)} ${dateFmt(today(),{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div><h1>Farm overview</h1>${act('New entry','new','action','plus')}</section><div class="sectionhead"><h2>Farm at a glance</h2>${periodSelect()}</div>${metrics(t)}<div class="twocol"><section class="panel"><div class="panelhead"><h2>Harvest & sales</h2>${tile('chart')}</div><div class="sub">Mushrooms by weight · kilograms</div>${chart(data,start,today())}</section><section class="panel"><div class="panelhead"><h2>Stock watch</h2>${act('Calendar','nav:calendar','textbtn')}</div><div class="sub mb">Upcoming material reorders</div>${watch()}<div class="mt">${act('View inventory','nav:inventory','textbtn')}</div></section></div><section class="panel"><div class="panelhead"><h2>Recent activity</h2>${act('View daily log','nav:log','textbtn')}</div>${table(entries(),5)}</section>`;
}
function page(title,desc,buttons=''){return `<div class="pagehead"><div><div class="eyebrow">Aura Farms</div><h1>${esc(title)}</h1><p class="sub">${esc(desc)}</p></div>${buttons}</div>`;}
function quick(){return `<div class="quickgrid">${Object.entries(entryNames).map(([k,v])=>`<button class="quick" data-act="entry:${k}">${tile(glyph[k])}${esc(v)}</button>`).join('')}</div>`;}
function logPage(){const list=entries().filter(e=>(!logType||e.type===logType)&&(!logDay||e.day===logDay));return page('Daily log','Field entries, purchases and payments.',act('New entry','new','action','plus'))+`<div class="filters"><label class="field">Entry type<select id="logType">${selectOptions([['','All entries'],...Object.entries(entryNames)],logType)}</select></label><label class="field">Date<input type="date" id="logDay" value="${logDay}"></label>${act('Clear filters','resetLog','outline')}</div><section class="panel">${table(list)}</section>`;}
function inventoryPage(){const st=inventory();return page('Inventory','Ready stock, incoming availability and reorder dates.',admin()?act('Add material','item','action','plus'):act('Receive stock','entry:purchase','action','plus'))+`<div class="cards">${st.map(i=>`<article class="card"><div class="spread">${tile(i.id==='spawn'?'bag':i.id==='formalin'?'water':'inventory')}${i.reorder?'<span class="chip warn">Reorder</span>':`<span class="chip">${i.active?'Tracking':'No receipts yet'}</span>`}</div><h3>${esc(i.name)}</h3><div class="sub">${esc(i.spec||'Stock on hand')}</div><strong>${fmt(i.onHand)} ${esc(i.unit)}</strong><p class="sub">${fmt(i.ready)} ${esc(i.unit)} ready · ${fmt(i.onHand-i.ready)} waiting<br>${i.order?'Order by '+dateFmt(i.order):'Delivery '+i.lead+' days · waiting '+i.rest+' days'}</p><div class="buttons">${act('Receive','receive:'+i.id,'soft','plus')}${act('Use','use:'+i.id,'outline')}${admin()?`<button class="icon-btn" aria-label="Edit ${esc(i.name)} rules" data-act="item:${i.id}">${icon('settings',18)}</button>`:''}</div></article>`).join('')}</div>`;}
function buyersPage(){
 const all=buyers();const b=all.find(x=>x.id===buyerId);
 if(b){const list=entries().filter(e=>e.buyer===b.id),t=totals(list);return page(b.name,'Business buyer · '+[b.contact,b.phone].filter(Boolean).join(' · '),act('All buyers','allbuyers','outline'))+`<div class="panel mb"><div class="panelhead"><h2>Buyer details</h2>${admin()?act('Edit details','edit:'+b.id,'textbtn','edit'):''}</div><p>${esc(b.address||'No address entered')}<br>${esc(b.gst?'GSTIN '+b.gst:'')}</p><div class="note">${fmt(t.sold)} kg purchased · ${rs(t.revenue)} sales · ${list.length} sales entries</div></div><section class="panel"><div class="panelhead"><h2>Purchase history</h2>${act('Record sale','sell:'+b.id,'action','plus')}</div>${table(list)}</section>`;}
 return page('Business buyers','Stores, contacts and purchase history.',act('Add buyer','buyer','action','plus'))+(all.length?`<div class="cards">${all.map(b=>{const t=totals(entries().filter(e=>e.buyer===b.id));return `<article class="card">${tile('buyers','blue')}<h3>${esc(b.name)}</h3><p class="sub">${esc([b.contact,b.phone].filter(Boolean).join(' · ')||'Business buyer')}</p><div class="note">${fmt(t.sold)} kg bought · ${rs(t.revenue)}</div>${act('View buyer','detail:'+b.id,'textbtn')}</article>`;}).join('')}</div>`:`<section class="panel">${tile('buyers','blue')}<h2 class="mt">First business buyer</h2>${empty('Add a store before recording its first mushroom sale. Each sale will appear in the store’s history.')}</section>`);}
function events(){
 const result=entries().map(e=>({day:e.day,title:entryNames[e.type],detail:info(e).filter(Boolean).join(' · '),sym:glyph[e.type]}));
 for(const i of inventory()){
  if(i.order)result.push({day:i.order,title:'Order '+i.name,detail:'Estimated order date at '+fmt(i.rateUsed)+' '+i.unit+'/day.',sym:'inventory'},{day:shift(i.order,-i.buffer),title:'Reorder reminder · '+i.name,detail:i.buffer+' days before the order date.',sym:'bell'});
  for(const lot of i.lots)result.push({day:lot.ready,title:i.name+' ready',detail:fmt(lot.qty)+' '+i.unit+' available to use.',sym:'check'});
 }
 return result;
}
function calendarPage(){const first=calendarMonth+'-01',start=shift(first,-((new Date(first+'T12:00Z').getUTCDay()+6)%7)),ev=events(),selected=ev.filter(e=>e.day===focusDate);
 return page('Farm calendar','Daily work, reorder reminders and material ready dates.')+`<section class="panel"><div class="panelhead"><h2>${dateFmt(first,{month:'long',year:'numeric'})}</h2><div class="pager"><button class="icon-btn" data-act="month:-1" aria-label="Previous month">${icon('prev')}</button>${act('Today','today','outline')}<button class="icon-btn" data-act="month:1" aria-label="Next month">${icon('next')}</button></div></div><div class="calendar">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(x=>`<div class="weekday">${x}</div>`).join('')}${Array.from({length:42},(_,j)=>{const d=shift(start,j),a=ev.filter(e=>e.day===d);return `<button data-act="date:${d}" class="day ${d===today()?'today':''} ${d===focusDate?'selected':''} ${d.slice(0,7)!==calendarMonth?'off':''}" aria-label="${d}, ${a.length} events"><b>${Number(d.slice(-2))}</b>${a.length?`<small>${a.length} ${a.length===1?'event':'events'}</small>`:''}</button>`;}).join('')}</div></section><div class="twocol"><section class="panel"><h2>${dateFmt(focusDate,{weekday:'long',day:'numeric',month:'long'})}</h2>${selected.map(e=>`<div class="listrow">${tile(e.sym)}<div><strong>${esc(e.title)}</strong><div class="sub">${esc(e.detail)}</div></div></div>`).join('')||empty('No entries or reminders on this date.')}</section><section class="panel"><h2>Reorders to review</h2>${watch(true)}</section></div>`;}
function groupTotals(list,key,value){
 const sums=new Map();for(const e of list){const k=key(e);sums.set(k,round((sums.get(k)||0)+value(e)));}return [...sums].sort((a,b)=>b[1]-a[1]);
}
function bars(list,format){const max=Math.max(1,...list.map(a=>a[1]));return list.length?list.map(([name,val])=>`<div class="barrow"><span>${esc(name)}</span><i style="width:${100*val/max}%"></i><b>${esc(format(val))}</b></div>`).join(''):empty('No matching entries.');}
function reportRows(){return entries().filter(e=>e.day>=from&&e.day<=to);}
function analyticsPage(){const data=reportRows(),t=totals(data),purchaseName=e=>items().find(i=>i.id===e.item)?.name||e.item;
 const spends=groupTotals(data.filter(e=>['expense','purchase'].includes(e.type)),e=>e.type==='purchase'?purchaseName(e):e.category,e=>e.cost);
 return page('Farm analytics','Production, sales and recorded spending over your chosen dates.',act('Export entries','export','outline','download'))+`<div class="filters"><label class="field">From<input type="date" id="from" value="${from}" max="${to}"></label><label class="field">Through<input type="date" id="to" value="${to}" min="${from}" max="${today()}"></label></div>${metrics(t)}<div class="twocol"><section class="panel"><h2>Harvest & sales</h2>${chart(data,from,to)}</section><section class="panel"><h2>Production balance</h2>${[['Harvested',fmt(t.harvest)+' kg'],['Packed',fmt(t.packed)+' kg'],['Sold',fmt(t.sold)+' kg'],['Wasted',fmt(t.waste)+' kg'],['Spawn used',fmt(t.spawn)+' kg'],['Sales less recorded spend',rs(t.revenue-t.spent)]].map(([l,v])=>`<div class="spread listrow">${l}<strong>${v}</strong></div>`).join('')}</section></div><div class="twocol"><section class="panel"><h2>Spending by category</h2>${bars(spends,rs)}</section><section class="panel"><h2>Sales by buyer</h2>${bars(groupTotals(data.filter(e=>e.type==='sale'),e=>buyers().find(b=>b.id===e.buyer)?.name||'Buyer',e=>Math.round(e.price*e.qty*100)/100),rs)}</section></div><section class="panel"><h2>Material movements</h2><div class="tablewrap"><table><thead><tr><th>Material</th><th>Unit</th><th>Received</th><th>Used</th><th>Purchase cost</th></tr></thead><tbody>${items().map(i=>{const list=data.filter(e=>e.item===i.id),sum=(type,k)=>list.filter(e=>e.type===type).reduce((s,e)=>s+e[k],0);return `<tr><td>${esc(i.name)}</td><td>${esc(i.unit)}</td><td>${fmt(sum('purchase','qty'))}</td><td>${fmt(sum('use','qty'))}</td><td>${rs(sum('purchase','cost'))}</td></tr>`;}).join('')}</tbody></table></div></section>`;}
function teamPage(){return page('Team & settings','Farm roles and connected services.')+`<div class="stack narrow"><section class="panel"><div class="panelhead"><h2>Farm team</h2>${act('Add member','member','outline','plus')}</div>${state.team.map((m,i)=>`<div class="listrow"><span class="avatar">${esc(m.name[0])}</span><div class="grow break"><strong>${esc(m.name)}</strong><span class="sub">${esc(m.username)}</span></div><span class="chip">${esc(m.role)}</span></div>`).join('')}<p class="sub">Create a username and temporary password for Parkunam. An employee can enter farm activity. Admins can correct records and review analytics.</p></section><section class="panel"><div class="panelhead"><h2>WhatsApp stock alerts</h2><span class="chip ${state.whatsapp?'':'warn'}">${state.whatsapp?'Sender configured':'Setup needed'}</span></div><p class="sub">Send the day’s reorder list to opted-in farm contacts using your WhatsApp Business sender and approved template.</p>${state.whatsapp?act('Send today’s reorder alerts','notify','outline','chat'):'<div class="note">Add the WhatsApp sender credentials in hosting secrets, then enable the daily delivery schedule. Stock watch and calendar reminders already work here.</div>'}</section><section class="panel"><h2>Billing records</h2><p class="sub">Each buyer and sale has a stable ID. Export sales from Analytics for reconciliation. A buyer’s Zoho Books customer ID can be saved in their profile.</p></section></div>`;}
function render(){if(!names[view]||(!admin()&&['team','analytics'].includes(view)))view='overview';side();main.innerHTML=({overview,log:logPage,inventory:inventoryPage,buyers:buyersPage,calendar:calendarPage,analytics:analyticsPage,team:teamPage})[view]();document.title=names[view]+' · Aura Farms';}
function displayModal(title,content){modal.innerHTML=`<div class="modalhead"><h2 id="dialogtitle">${esc(title)}</h2><button class="icon-btn" aria-label="Close" data-act="close">${icon('close')}</button></div><div class="modalbody">${content}</div>`;modal.setAttribute('aria-labelledby','dialogtitle');if(!modal.open)modal.showModal();}
function field(name,label,value='',type='text',extra=''){const required=!extra.includes('data-optional');return `<label class="field ${type==='textarea'?'full':''}">${esc(label)}${type==='textarea'?`<textarea name="${name}" rows="2" maxlength="500" ${required?'required':''} ${extra}>${esc(value)}</textarea>`:`<input type="${type}" name="${name}" value="${esc(value)}" ${required?'required':''} ${extra}>`}</label>`;}
function opt(name,label,list,v){return `<label class="field">${esc(label)}<select name="${name}">${selectOptions(list,v)}</select></label>`;}
const qty=(name,label,v='',min=.001,step=.001)=>field(name,label,v,'number',`min="${min}" step="${step}" max="100000000" inputmode="decimal"`);
let draft=null,resumeSale=null;
function form(title,content,d,action='record',intro=''){draft={...d};displayModal(title,`${intro?`<p class="note">${esc(intro)}</p>`:''}<form id="entryForm" data-endpoint="${action}"><div class="fields">${content}</div><p class="error" role="alert"></p><div class="modalfoot">${act('Cancel','close','outline')}<button class="action" type="submit">${icon('check',16)}Save ${action==='team'?'member':d.kind==='entry'?'entry':d.kind==='buyer'?'buyer':'material'}</button></div></form>`);modal.querySelector('[data-act="close"].outline')?.setAttribute('type','button');}
function entryForm(type,old={},defaults={}){
 const e={id:crypto.randomUUID(),kind:'entry',type,day:today(),...defaults,...old},isOld=Boolean(get(e.id)),its=items(),i=its.find(i=>i.id===e.item)||its[0];
 if(type==='sale'&&!buyers().length){resumeSale=e;buyerForm({},'Add the business buyer for this sale. You’ll return to the sale after saving.');return;}
 let c=field('day','Entry date',e.day,'date',`max="${today()}"`),hint='';
 if(type==='purchase'||type==='use'){
  c+=opt('item','Material',its.map(i=>[i.id,i.name+(i.spec?' · '+i.spec:'')]),i.id)+qty('qty','Quantity ('+i.unit+')',e.qty)+
  (type==='purchase'?qty('cost','Total paid (₹)',e.cost,0,.01)+field('ready','Ready to use from',e.ready||shift(e.day,i.rest),'date')+field('spec','Specification / micron / gauge',e.spec||i.spec,'text','data-optional'):'');
  hint=type==='purchase'?'For opening stock, enter the actual receipt date and the date it became usable. A zero cost is allowed for an opening balance.':'Available today: '+(inventory().find(x=>x.id===i.id)?.ready||0)+' '+i.unit+'.';
 }else if(type==='bags'){c+=qty('count','Number of grow bags',e.count,1,1)+qty('qty','Total filled weight (kg)',e.qty);hint='Record spawn and other inputs under Material used.';}
 else if(type==='sale'){c+=opt('buyer','Business buyer',buyers().map(b=>[b.id,b.name]),e.buyer)+qty('qty','Packed mushrooms sold (kg)',e.qty)+qty('price','Sale price per kg (₹)',e.price,.01,.01);hint='Sales deduct from packed mushrooms.';}
 else if(type==='expense'){c+=opt('category','Expense category',['Extra labour','Electricity (EB)','Other'].map(v=>[v,v]),e.category)+qty('cost','Amount paid (₹)',e.cost,.01,.01);}
 else{c+=qty('qty',({harvest:'Harvest weight',pack:'Weight packed',waste:'Wasted weight'})[type]+' (kg)',e.qty);if(type==='waste')c+=opt('stage','Deduct from',[['loose','Loose mushrooms'],['packed','Packed mushrooms']],e.stage);if(type==='pack')hint='Packing moves mushrooms from loose to packed stock. Record pouch and label usage under Material used.';}
 c+=field('note',type==='waste'?'Reason for wastage':type==='expense'?'Worker / EB bill month / expense details':'Notes (optional)',e.note,'textarea',['expense','waste'].includes(type)?'':'data-optional');
 form((isOld?'Edit · ':'')+entryNames[type],c,e,'record',hint);
}
function buyerForm(old={},hint=''){const d={id:crypto.randomUUID(),kind:'buyer',...old};form(old.id?'Edit buyer':'Add business buyer',field('name','Business / store name',d.name)+field('contact','Contact person',d.contact,'text','data-optional')+field('phone','Phone',d.phone,'tel','data-optional')+field('gst','GSTIN',d.gst,'text','data-optional')+field('booksId','Zoho Books customer ID',d.booksId,'text','data-optional')+field('address','Delivery address',d.address,'textarea','data-optional'),d,'record',hint);}
function itemForm(id){const i=items().find(x=>x.id===id)||{kind:'item',id:crypto.randomUUID(),unit:'kg',lead:3,rest:0,buffer:5,min:0,rate:0};form(id?'Material & reorder rules':'Add material',field('name','Material name',i.name)+field('unit','Stock unit',i.unit)+field('spec','Micron, gauge or specification',i.spec,'text','data-optional')+qty('lead','Delivery lead (days)',i.lead,0,1)+qty('rest','Wait after receipt (days)',i.rest,0,1)+qty('buffer','Advance warning (days)',i.buffer,0,1)+qty('min','Minimum on hand ('+i.unit+')',i.min,0)+qty('rate','Planned use per day',i.rate,0),{...i,kind:'item'},'record','Leave daily use at zero to estimate it from the last 14 days. Track each PP gauge as a separate material when you need separate balances.');}
function teamForm(){form('Create employee login',field('name','Employee name')+field('username','Username','','text','autocomplete="off" autocapitalize="none" pattern="[a-z0-9._-]{3,64}"')+field('password','Temporary password','','password','autocomplete="new-password" minlength="12" maxlength="128"'),{},'team','The employee will choose a personal password on first sign-in.');}
function csvExport(){
 const cols=['record_id','date','type','buyer_id','business_name','books_customer_id','material','quantity','unit','bag_count','unit_price_inr','sale_total_inr','cost_inr','category','ready_date','specification','waste_stage','notes','recorded_by'];
 const vals=reportRows().map(e=>{const i=items().find(x=>x.id===e.item),b=buyers().find(x=>x.id===e.buyer);return [e.id,e.day,e.type,e.buyer,b?.name,b?.booksId,i?.name,e.qty,e.qty?(i?.unit||'kg'):'',e.count,e.price,e.type==='sale'?Math.round(e.price*e.qty*100)/100:'',e.cost,e.category,e.ready,e.spec,e.stage,e.note,e.by];});
 const quote=x=>{let s=String(x??'');if(/^[\s]*[=+@\-\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 const url=URL.createObjectURL(new Blob(['\uFEFF'+[cols,...vals].map(row=>row.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='aura-farms-'+from+'-to-'+to+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
document.addEventListener('click',async ev=>{
 const button=ev.target.closest('[data-act]');if(!button||saving)return;ev.preventDefault();const [a,id]=button.dataset.act.split(':');
 if(a==='logout'){try{await request('logout',{});state=null;modal.close();document.body.classList.remove('navopen');authScreen();}catch(e){notice(e.message);}return;}
 if(a==='menu')document.body.classList.add('navopen');
 if(a==='nav'){if(id==='buyers')buyerId='';nav(id);}
 if(a==='close'){modal.close();resumeSale=null;}
 if(a==='new'){resumeSale=null;displayModal('New farm entry',quick());}
 if(a==='entry')entryForm(id);
 if(a==='receive'||a==='use')entryForm(a==='receive'?'purchase':'use',{},{item:id});
 if(a==='sell')entryForm('sale',{},{buyer:id});
 if(a==='edit'){const r=get(id);if(r.kind==='entry')entryForm(r.type,r);else if(r.kind==='buyer')buyerForm(r);}
 if(a==='buyer'){resumeSale=null;buyerForm();}
 if(a==='item')itemForm(id);
 if(a==='member')teamForm(id);
 if(a==='detail'||a==='allbuyers'){buyerId=id||'';nav('buyers');}
 if(a==='alerts')displayModal('Stock alerts',watch(true));
 if(a==='resetLog'){logType='';logDay='';render();}
 if(a==='month'){const d=new Date(calendarMonth+'-15T12:00Z');d.setUTCMonth(d.getUTCMonth()+Number(id));calendarMonth=d.toISOString().slice(0,7);render();}
 if(a==='today'||a==='date'){focusDate=id||today();calendarMonth=focusDate.slice(0,7);render();}
 if(a==='export')csvExport();
 if(a==='notify'){button.disabled=true;try{const r=await request('notify',{});notice(r.alerts?`${r.sent} submitted · ${r.skipped} already processed`:'No reorders due today.');}catch(e){notice(e.message);}finally{button.disabled=false;}}
});
$('#shade').onclick=()=>document.body.classList.remove('navopen');
modal.addEventListener('cancel',e=>{if(saving)e.preventDefault();else resumeSale=null;});
document.addEventListener('change',e=>{
 const k=e.target.id,v=e.target.value;if(k==='period'){period=Number(v);render();}if(k==='logType'||k==='logDay'){if(k==='logType')logType=v;else logDay=v;render();}
 if(k==='from'||k==='to'){if(!v||v<'2000-01-01'||(k==='from'?v>to:v<from)||v>today()){notice('Choose a valid date range.');render();return;}if(k==='from')from=v;else to=v;render();}
 const f=e.target.closest('#entryForm');if(f&&['purchase','use'].includes(draft.type)&&['item','day'].includes(e.target.name)){
  const d={...draft,...Object.fromEntries(new FormData(f))};if(draft.type==='purchase')d.ready=shift(d.day||today(),items().find(i=>i.id===d.item).rest);entryForm(draft.type,d);
 }
});
document.addEventListener('submit',async e=>{
 const f=e.target;if(f.id!=='entryForm')return;e.preventDefault();if(saving)return;saving=true;const btn=f.querySelector('[type=submit]'),err=f.querySelector('.error');btn.disabled=true;err.textContent='';
 const record={...draft,...Object.fromEntries(new FormData(f))};try{
  await request(f.dataset.endpoint,f.dataset.endpoint==='team'?record:{version:state.version,record});
  await loadState();modal.close();render();notice('Saved to farm records.');
  if(record.kind==='buyer'&&resumeSale){const next={...resumeSale,buyer:record.id};resumeSale=null;entryForm('sale',next);}
 }catch(error){err.textContent=error.message;if(error.status===409){try{await loadState();render();}catch{err.textContent+=' Reload when the connection returns.';}}}finally{saving=false;btn.disabled=false;}
});
window.addEventListener('hashchange',()=>{if(state&&view!==location.hash.slice(1))nav(location.hash.slice(1));});
function authScreen(change=false,msg=''){
 document.body.classList.add('signedout');document.title=(change?'Set password':'Sign in')+' · Aura Farms';
 main.innerHTML=`<div class="loginlayout"><section class="loginart"><div class="loginbrand"><img src="/emblem.jpg" alt=""><span>Aura Farms</span></div><div class="loginhero"><span class="eyebrow">Embalam · Puducherry</span><h1>The farm<br> workspace.</h1></div><div class="engraving"></div></section><section class="loginform"><div class="eyebrow">Farm access</div><h2>${change?'Set your password':'Welcome back'}</h2><p class="sub">${change?'Choose a personal password before opening the farm.':'Sign in to record today’s work and check the farm.'}</p><form id="authForm" data-mode="${change?'password':'login'}"><div class="authfields">${change?'':field('username','Username','','text','autocomplete="username" autocapitalize="none" spellcheck="false"')}${field(change?'current':'password',change?'Temporary / current password':'Password','','password','autocomplete="current-password" maxlength="128"')}${change?field('password','New password','','password','autocomplete="new-password" minlength="12" maxlength="128"')+field('confirm','Confirm new password','','password','autocomplete="new-password" minlength="12" maxlength="128"'):''}</div><p class="error" role="alert">${esc(msg)}</p><button class="action" type="submit">${change?'Save password':'Sign in'}</button></form>${change?act('Back to sign in','logout','textbtn'):''}</section></div>`;
}
async function boot(){try{await loadState();document.body.classList.remove('signedout');render();}catch(e){if([401,428].includes(e.status)){state=null;authScreen(e.status===428);return;}main.innerHTML=`<section class="panel"><h1>Aura Farms</h1><p>${esc(e.message)}</p><button class="outline" id="retry">Retry</button></section>`;$('#retry').onclick=boot;}}
document.addEventListener('submit',async e=>{
 if(e.target.id!=='authForm')return;e.preventDefault();const form=e.target,button=form.querySelector('[type=submit]'),err=form.querySelector('.error'),b=Object.fromEntries(new FormData(form));
 if(form.dataset.mode==='password'&&b.password!==b.confirm){err.textContent='The two new passwords must match.';return;}
 button.disabled=true;err.textContent='';
 try{await request(form.dataset.mode,b);await boot();}catch(x){err.textContent=x.message;}finally{button.disabled=false;}
});
boot();
