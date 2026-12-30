'use strict';
/* EcoSync — waste management coordination and recycling accountability.
   Works immediately with localStorage. Paste a Supabase URL + anon key in
   js/config.js (after running supabase/schema.sql) for real shared,
   multi-device data. See README.md. */

const STAGES = ['Waste Recorded','Collection Requested','Collector Accepted','Actual Quantity Recorded','Institution Verified','Handed Over to Recycler','Recycler Receipt Confirmed','Recycled / Recovered'];
const CATEGORIES = ['Organic','Plastic','Paper','Metal','E-waste','Other'];
const ACCOUNTS = [
  {role:'admin', label:'Administrator', email:'admin@ecosync.com', password:'admin123'},
  {role:'institution', label:'Institution', email:'institution@acharya.edu.in', password:'inst123'},
  {role:'collector', label:'Collector', email:'collector@ecohaul.com', password:'coll123'},
  {role:'recycler', label:'Recycler', email:'recycler@regen.com', password:'recy123'}
];
const KEY = 'ecosync-v1';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = p => p + '-' + Math.random().toString(36).slice(2,8).toUpperCase();
const now = () => new Date().toISOString();

function seed() {
  const ins = [
    {id:'INS-1001',kind:'institution',name:'Acharya Institute of Technology',type:'College',address:'Soladevanahalli, Bengaluru, Karnataka 560107',contact:'Admin Office',email:'institution@acharya.edu.in',phone:''},
    {id:'INS-1002',kind:'institution',name:'Green Valley Residential Society',type:'Residential',address:'Bengaluru',contact:'Society Office',email:'',phone:''},
    {id:'INS-1003',kind:'institution',name:'TechPark Offices',type:'Industry / Office',address:'Bengaluru',contact:'Facilities Team',email:'',phone:''}
  ];
  const col = [
    {id:'COL-2001',kind:'collector',name:'EcoHaul Logistics',type:'Logistics Company',address:'Bengaluru North',contact:'Operations',email:'collector@ecohaul.com',phone:''},
    {id:'COL-2002',kind:'collector',name:'GreenRoute Services',type:'Independent Collector',address:'Bengaluru',contact:'',email:'',phone:''},
    {id:'COL-2003',kind:'collector',name:'CityClean Transport',type:'Municipal / BBMP',address:'Bengaluru',contact:'',email:'',phone:''}
  ];
  const rec = [
    {id:'REC-3001',kind:'recycler',name:'ReGen Materials',type:'Recycling Facility',address:'Industrial Estate, Bengaluru',contact:'',email:'recycler@regen.com',phone:''},
    {id:'REC-3002',kind:'recycler',name:'CircularWorks',type:'Recycling Facility',address:'Bengaluru',contact:'',email:'',phone:''},
    {id:'REC-3003',kind:'recycler',name:'EcoRecover Plant',type:'Compost / Biogas',address:'Bengaluru',contact:'',email:'',phone:''}
  ];
  const mk = (id,cat,est,act,recKg,stage,inst,collector,recycler,days) => ({
    id, category:cat, estimatedKg:est, actualKg:act, recoveredKg:recKg, stage,
    institutionId:inst, collectorId:collector, recyclerId:recycler,
    location:'Main Campus Block A', date:new Date(Date.now()-days*864e5).toISOString().slice(0,10),
    notes:'', method: stage>=8 ? 'Mechanical recycling' : '',
    events: STAGES.slice(0,stage).map((s,i)=>({stage:i+1,label:s,at:new Date(Date.now()-(days-i)*864e5).toISOString(),actor:['Institution','Institution','Collector','Collector','Institution','Collector','Recycler','Recycler'][i]}))
  });
  return { participants:[...ins,...col,...rec], journeys:[
    mk('REQ-1001','Plastic',100,95,80,8,'INS-1001','COL-2001','REC-3001',6),
    mk('REQ-1002','Organic',340,null,null,2,'INS-1001',null,null,1),
    mk('REQ-1003','Paper',150,148,null,5,'INS-1001','COL-2002','REC-3002',3),
    mk('REQ-1004','Metal',60,null,null,3,'INS-1002','COL-2001',null,2),
    mk('REQ-1005','E-waste',22,21,null,6,'INS-1001','COL-2001','REC-3001',2)
  ], counters:{INS:1003,COL:2003,REC:3003,REQ:1005} };
}
function load(){ try{ return JSON.parse(localStorage.getItem(KEY)) || seed(); }catch(e){ return seed(); } }
let db = load();
let session = JSON.parse(localStorage.getItem(KEY+'-session') || 'null');
let view = 'dashboard', search = '', kindFilter = 'all', statusFilter = 'all', editing = null;
function save(){ localStorage.setItem(KEY, JSON.stringify(db)); if(window.EcoSyncSync) EcoSyncSync.schedulePush(db); }
function toast(msg){ const t=$('#toast'); t.textContent=msg; t.classList.add('show'); setTimeout(()=>t.classList.remove('show'),2600); }
const byId = id => db.participants.find(p=>p.id===id);
const nameOf = id => byId(id)?.name || '—';
const roleLabel = r => ACCOUNTS.find(d=>d.role===r)?.label || r;
/* Institution sees only its own journeys; collector/recycler see theirs + open/incoming; admin sees all. */
function visibleJourneys(){
  if(!session || session.role==='admin') return db.journeys;
  if(session.role==='institution') return db.journeys.filter(j=>j.institutionId==='INS-1001');
  if(session.role==='collector') return db.journeys.filter(j=>!j.collectorId || j.collectorId==='COL-2001');
  return db.journeys.filter(j=>j.recyclerId==='REC-3001' || j.stage>=6);
}
function stats(list){
  const gen=list.reduce((a,j)=>a+(+j.estimatedKg||0),0);
  const col=list.reduce((a,j)=>a+(+j.actualKg||0),0);
  const rec=list.reduce((a,j)=>a+(+j.recoveredKg||0),0);
  return {gen,col,rec,rate:col?Math.round(rec/col*100):0,open:list.filter(j=>j.stage<8).length};
}

/* ---------- Login ---------- */
function renderLogin(){
  $('#app').innerHTML = `<div class="login-wrap"><div class="login">
    <section class="card"><div class="logo">Eco<span>Sync</span></div>
      <h1>From waste generation to responsible recovery.</h1>
      <p class="muted">Accountability software institutions own: record waste, request collection, verify quantities at every handover, and track recovery across 8 stages.</p>
      <p class="muted">Role accounts (click to fill):</p><div class="accounts">
      ${ACCOUNTS.map(d=>`<button data-account="${d.role}"><b>${d.label}</b><br>${d.email} / ${d.password}</button>`).join('')}
      </div></section>
    <section class="card"><h2>Sign in</h2>
      <form id="loginForm"><label>Email</label><input id="email" type="email" required>
      <label>Password</label><input id="password" type="password" required>
      <button class="btn" style="width:100%">Login</button></form>
      <p><span class="badge" id="dataStatus">Local data on this device</span></p><p class="muted">Sign in with a role account. Every institution, collector and recycler is fully editable.</p>
    </section></div></div>`;
  document.querySelectorAll('[data-account]').forEach(b=>b.onclick=()=>{
    const d=ACCOUNTS.find(x=>x.role===b.dataset.account); $('#email').value=d.email; $('#password').value=d.password;
  });
  $('#loginForm').onsubmit=e=>{ e.preventDefault();
    const d=ACCOUNTS.find(x=>x.email===$('#email').value.trim() && x.password===$('#password').value);
    if(!d) return toast('Invalid email or password');
    session={role:d.role,email:d.email}; localStorage.setItem(KEY+'-session',JSON.stringify(session));
    view='dashboard'; render(); toast('Welcome, '+d.label);
  };
}

/* ---------- Shell ---------- */
function render(){
  if(!session) return renderLogin();
  const nav=[['dashboard','Dashboard'],['journeys','Waste Journeys'],['participants','Participants'],['analytics','Analytics']];
  if(session.role==='institution'||session.role==='admin') nav.splice(1,0,['record','Record Waste']);
  $('#app').innerHTML=`<div class="layout">
    <aside><div class="logo">Eco<span>Sync</span></div>
      <p class="muted">${esc(roleLabel(session.role))}<br>${esc(session.email)}</p>
      <nav>${nav.map(([v,l])=>`<button data-view="${v}" class="${view===v?'active':''}">${l}</button>`).join('')}</nav>
      <label>Switch role</label><select id="switchRole">${ACCOUNTS.map(d=>`<option value="${d.role}" ${d.role===session.role?'selected':''}>${d.label}</option>`).join('')}</select>
      <button class="btn secondary" id="logout">Logout</button>
      <p><span class="badge" id="dataStatus">Local data on this device</span></p>
      <button class="btn secondary" id="installBtn" hidden>Install EcoSync app</button>
      <p class="muted" style="font-size:.8rem">Your institution, your data.</p></aside>
    <main id="main"></main></div>`;
  document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>{view=b.dataset.view;editing=null;render();});
  $('#switchRole').onchange=e=>{ const d=ACCOUNTS.find(x=>x.role===e.target.value);
    session={role:d.role,email:d.email}; localStorage.setItem(KEY+'-session',JSON.stringify(session)); view='dashboard'; render(); };
  $('#logout').onclick=()=>{ session=null; localStorage.removeItem(KEY+'-session'); render(); };
  ({dashboard:viewDashboard,record:viewRecord,journeys:viewJourneys,participants:viewParticipants,analytics:viewAnalytics}[view]||viewDashboard)();
}

/* ---------- Dashboard ---------- */
function viewDashboard(){
  const list=visibleJourneys(), s=stats(list);
  $('#main').innerHTML=`<div class="spread"><h1>${esc(roleLabel(session.role))} Dashboard</h1>
    <span class="badge">${list.length} waste lots</span></div>
    <div class="grid">
      ${[['Generated (est.)',s.gen+' kg'],['Collected (actual)',s.col+' kg'],['Recovered',s.rec+' kg'],['Recovery rate',s.rate+'%'],['Open journeys',s.open]]
        .map(([l,v])=>`<section class="card"><div class="muted">${l}</div><div class="kpi">${v}</div></section>`).join('')}
    </div>
    <h2>Recent journeys</h2>${journeyTable(list.slice(-6).reverse())}
    <h2>8-stage chain of custody</h2><div class="stepper">${STAGES.map((s,i)=>`<div class="step done">${i+1}. ${s}</div>`).join('')}</div>`;
  bindJourneyActions();
}

/* ---------- Record waste (institution / admin) ---------- */
function viewRecord(){
  const insts=db.participants.filter(p=>p.kind==='institution');
  $('#main').innerHTML=`<h1>Record Waste Audit</h1><section class="card">
    <form id="recordForm">
      <label>Institution</label><select id="rInst">${insts.map(p=>`<option value="${p.id}">${esc(p.name)}</option>`).join('')}</select>
      <label>Category</label><select id="rCat">${CATEGORIES.map(c=>`<option>${c}</option>`).join('')}</select>
      <label>Estimated quantity (kg)</label><input id="rKg" type="number" min="0" step="0.1" required>
      <label>Location / block</label><input id="rLoc" value="Main Campus Block A">
      <label>Date</label><input id="rDate" type="date" value="${new Date().toISOString().slice(0,10)}">
      <label>Notes</label><textarea id="rNotes"></textarea>
      <label class="row"><input type="checkbox" id="rReq" checked style="width:auto"> Also create collection request now</label><br>
      <button class="btn">Save waste record</button></form></section>`;
  $('#recordForm').onsubmit=e=>{ e.preventDefault();
    db.counters.REQ++;
    const stage=$('#rReq').checked?2:1;
    const j={id:'REQ-'+db.counters.REQ,category:$('#rCat').value,estimatedKg:+$('#rKg').value,
      actualKg:null,recoveredKg:null,stage,institutionId:$('#rInst').value,collectorId:null,recyclerId:null,
      location:$('#rLoc').value,date:$('#rDate').value,notes:$('#rNotes').value,method:'',
      events:STAGES.slice(0,stage).map((s,i)=>({stage:i+1,label:s,at:now(),actor:'Institution'}))};
    db.journeys.push(j); save(); toast(j.id+' recorded — collectors can now see it'); view='journeys'; render();
  };
}

/* ---------- Journeys + workflow actions ---------- */
function actionFor(j){
  const r=session.role, btn=(a,l)=>`<button class="btn small" data-act="${a}" data-id="${j.id}">${l}</button>`;
  if(j.stage===1&&(r==='institution'||r==='admin')) return btn('request','Request collection');
  if(j.stage===2&&(r==='collector'||r==='admin')) return btn('accept','Accept pickup');
  if(j.stage===3&&(r==='collector'||r==='admin')) return btn('actual','Record actual kg');
  if(j.stage===4&&(r==='institution'||r==='admin')) return btn('verify','Verify quantity');
  if(j.stage===5&&(r==='collector'||r==='admin')) return btn('handover','Hand over to recycler');
  if(j.stage===6&&(r==='recycler'||r==='admin')) return btn('confirm','Confirm receipt');
  if(j.stage===7&&(r==='recycler'||r==='admin')) return btn('recover','Mark recovered');
  return '<span class="muted">—</span>';
}
function journeyTable(list){
  if(!list.length) return '<section class="card muted">No journeys here yet.</section>';
  return `<section class="card" style="overflow:auto"><table><tr><th>Request</th><th>Category</th><th>Institution → Collector → Recycler</th><th>Est / Actual / Recovered</th><th>Status</th><th>Action</th><th></th></tr>
  ${list.map(j=>`<tr><td><b>${j.id}</b><br><span class="muted">${esc(j.date)}</span></td><td>${esc(j.category)}</td>
    <td>${esc(nameOf(j.institutionId))}<br>→ ${esc(nameOf(j.collectorId))}<br>→ ${esc(nameOf(j.recyclerId))}</td>
    <td>${j.estimatedKg} / ${j.actualKg??'—'} / ${j.recoveredKg??'—'} kg
    ${j.actualKg!=null?`<br><span class="muted">variance ${(((j.estimatedKg-j.actualKg)/j.estimatedKg)*100).toFixed(1)}%</span>`:''}</td>
    <td><span class="badge">${j.stage}/8 ${STAGES[j.stage-1]}</span></td>
    <td>${actionFor(j)}</td>
    <td><button class="btn small secondary" data-detail="${j.id}">Journey</button>
    ${session.role==='admin'||session.role==='institution'?`<button class="btn small danger" data-delj="${j.id}">Delete</button>`:''}</td></tr>`).join('')}
  </table></section>`;
}
function viewJourneys(){
  let list=visibleJourneys().filter(j=>
    (statusFilter==='all'||j.stage===+statusFilter) &&
    JSON.stringify(j).toLowerCase().includes(search.toLowerCase()));
  $('#main').innerHTML=`<h1>Waste Journeys</h1>
    <div class="row"><input id="q" placeholder="Search ID, category, participant…" value="${esc(search)}" style="max-width:340px">
    <select id="sf" style="max-width:300px"><option value="all">All stages</option>
    ${STAGES.map((s,i)=>`<option value="${i+1}" ${statusFilter==i+1?'selected':''}>${i+1}. ${s}</option>`).join('')}</select></div>
    ${journeyTable(list)}<div id="detail"></div>`;
  $('#q').oninput=e=>{search=e.target.value;viewJourneys();const q=$('#q');q.focus();q.setSelectionRange(q.value.length,q.value.length);};
  $('#sf').onchange=e=>{statusFilter=e.target.value;viewJourneys();};
  bindJourneyActions();
}
function advance(j,actor){ j.stage++; j.events.push({stage:j.stage,label:STAGES[j.stage-1],at:now(),actor}); save(); render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredInstall=e;
  const b=document.querySelector('#installBtn'); if(b) b.hidden=false; });
document.addEventListener('click',async e=>{ if(e.target.id==='installBtn'&&deferredInstall){
  deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=null; e.target.hidden=true; }});
if(window.EcoSyncSync) EcoSyncSync.init({
  getDb:()=>db,
  setDb:(next)=>{ db=next; localStorage.setItem(KEY,JSON.stringify(db)); render(); },
  setStatus:(msg)=>{ document.querySelectorAll('#dataStatus').forEach(el=>el.textContent=msg); },
  toast
}); toast(j.id+': '+STAGES[j.stage-1]); }
function bindJourneyActions(){
  document.querySelectorAll('[data-act]').forEach(b=>b.onclick=()=>{
    const j=db.journeys.find(x=>x.id===b.dataset.id), a=b.dataset.act;
    if(a==='request') advance(j,'Institution');
    if(a==='accept'){ j.collectorId=j.collectorId||'COL-2001'; advance(j,'Collector'); }
    if(a==='actual'){ const v=prompt('Actual collected quantity (kg):',j.estimatedKg); if(v===null||isNaN(+v))return; j.actualKg=+v; advance(j,'Collector'); }
    if(a==='verify') advance(j,'Institution');
    if(a==='handover'){ const recs=db.participants.filter(p=>p.kind==='recycler');
      const pick=prompt('Recycler:\n'+recs.map((r,i)=>`${i+1}. ${r.name}`).join('\n'),'1'); const r=recs[+pick-1]; if(!r)return; j.recyclerId=r.id; advance(j,'Collector'); }
    if(a==='confirm') advance(j,'Recycler');
    if(a==='recover'){ const v=prompt('Recovered quantity (kg):',j.actualKg??''); if(v===null||isNaN(+v))return;
      j.recoveredKg=+v; j.method=prompt('Processing method:','Mechanical recycling')||''; advance(j,'Recycler'); }
  });
  document.querySelectorAll('[data-delj]').forEach(b=>b.onclick=()=>{
    if(confirm('Delete '+b.dataset.delj+'?')){ db.journeys=db.journeys.filter(j=>j.id!==b.dataset.delj); save(); render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredInstall=e;
  const b=document.querySelector('#installBtn'); if(b) b.hidden=false; });
document.addEventListener('click',async e=>{ if(e.target.id==='installBtn'&&deferredInstall){
  deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=null; e.target.hidden=true; }});
if(window.EcoSyncSync) EcoSyncSync.init({
  getDb:()=>db,
  setDb:(next)=>{ db=next; localStorage.setItem(KEY,JSON.stringify(db)); render(); },
  setStatus:(msg)=>{ document.querySelectorAll('#dataStatus').forEach(el=>el.textContent=msg); },
  toast
}); }});
  document.querySelectorAll('[data-detail]').forEach(b=>b.onclick=()=>{
    const j=db.journeys.find(x=>x.id===b.dataset.detail), d=$('#detail')||$('#main');
    d.innerHTML=`<section class="card"><h2>${j.id} — ${esc(j.category)}</h2>
      <div class="stepper">${STAGES.map((s,i)=>`<div class="step ${i<j.stage?'done':''}">${i+1}. ${s}</div>`).join('')}</div>
      <p class="muted">${esc(nameOf(j.institutionId))} → ${esc(nameOf(j.collectorId))} → ${esc(nameOf(j.recyclerId))} · ${esc(j.location)} ${j.method?'· '+esc(j.method):''}</p>
      ${j.events.map(e=>`<p>✓ <b>${e.stage}. ${esc(e.label)}</b> — ${esc(e.actor)}, ${new Date(e.at).toLocaleString()}</p>`).join('')}</section>`;
    d.scrollIntoView({behavior:'smooth'});
  });
}

/* ---------- Participants CRUD ---------- */
function viewParticipants(){
  const canEdit = session.role==='admin';
  let list=db.participants.filter(p=>(kindFilter==='all'||p.kind===kindFilter)&&
    JSON.stringify(p).toLowerCase().includes(search.toLowerCase()));
  const p = editing ? byId(editing) : null;
  $('#main').innerHTML=`<div class="spread"><h1>Participants</h1>
    ${canEdit?'<button class="btn" id="addP">+ Add participant</button>':'<span class="muted">Admin can add / edit / delete</span>'}</div>
    <div class="row"><input id="q" placeholder="Search participants…" value="${esc(search)}" style="max-width:320px">
    <select id="kf" style="max-width:220px">${['all','institution','collector','recycler'].map(k=>`<option ${kindFilter===k?'selected':''}>${k}</option>`).join('')}</select></div>
    <div id="pform"></div>
    <section class="card" style="overflow:auto"><table><tr><th>ID</th><th>Name</th><th>Kind / Type</th><th>Address</th><th>Contact</th><th></th></tr>
    ${list.map(x=>`<tr><td>${x.id}</td><td><b>${esc(x.name)}</b></td><td>${x.kind}<br><span class="muted">${esc(x.type)}</span></td>
      <td>${esc(x.address)}</td><td>${esc(x.contact)}<br><span class="muted">${esc(x.email)}</span></td>
      <td>${canEdit?`<button class="btn small secondary" data-edit="${x.id}">Edit</button>
      <button class="btn small danger" data-del="${x.id}">Delete</button>`:''}</td></tr>`).join('')}</table></section>`;
  $('#q').oninput=e=>{search=e.target.value;viewParticipants();const q=$('#q');q.focus();q.setSelectionRange(q.value.length,q.value.length);};
  $('#kf').onchange=e=>{kindFilter=e.target.value;viewParticipants();};
  if(canEdit){
    $('#addP').onclick=()=>showPForm(null);
    document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>showPForm(byId(b.dataset.edit)));
    document.querySelectorAll('[data-del]').forEach(b=>b.onclick=()=>{
      if(confirm('Delete participant?')){ db.participants=db.participants.filter(x=>x.id!==b.dataset.del); save(); render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredInstall=e;
  const b=document.querySelector('#installBtn'); if(b) b.hidden=false; });
document.addEventListener('click',async e=>{ if(e.target.id==='installBtn'&&deferredInstall){
  deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=null; e.target.hidden=true; }});
if(window.EcoSyncSync) EcoSyncSync.init({
  getDb:()=>db,
  setDb:(next)=>{ db=next; localStorage.setItem(KEY,JSON.stringify(db)); render(); },
  setStatus:(msg)=>{ document.querySelectorAll('#dataStatus').forEach(el=>el.textContent=msg); },
  toast
}); }});
    if(p) showPForm(p);
  }
}
function showPForm(p){
  $('#pform').innerHTML=`<section class="card"><h2>${p?'Edit':'Add'} participant</h2><form id="pf">
    <label>Kind</label><select id="pKind">${['institution','collector','recycler'].map(k=>`<option ${p?.kind===k?'selected':''}>${k}</option>`).join('')}</select>
    <label>Name</label><input id="pName" required value="${esc(p?.name||'')}">
    <label>Type</label><input id="pType" value="${esc(p?.type||'')}" placeholder="College / Residential / Industry / Independent…">
    <label>Address</label><input id="pAddr" value="${esc(p?.address||'')}">
    <label>Contact person</label><input id="pContact" value="${esc(p?.contact||'')}">
    <label>Email</label><input id="pEmail" type="email" value="${esc(p?.email||'')}">
    <label>Phone</label><input id="pPhone" value="${esc(p?.phone||'')}">
    <button class="btn">${p?'Save changes':'Add participant'}</button></form></section>`;
  $('#pf').onsubmit=e=>{ e.preventDefault();
    const data={kind:$('#pKind').value,name:$('#pName').value,type:$('#pType').value,address:$('#pAddr').value,
      contact:$('#pContact').value,email:$('#pEmail').value,phone:$('#pPhone').value};
    if(p) Object.assign(p,data);
    else{ const pre={institution:'INS',collector:'COL',recycler:'REC'}[data.kind];
      db.counters[pre]++; db.participants.push({id:pre+'-'+db.counters[pre],...data}); }
    save(); toast('Participant saved'); render();
  };
  $('#pform').scrollIntoView({behavior:'smooth'});
}

/* ---------- Analytics (canvas charts, no libraries) ---------- */
function viewAnalytics(){
  const list=visibleJourneys(), s=stats(list);
  $('#main').innerHTML=`<h1>Analytics</h1>
    <div class="grid">${[['Generated',s.gen+' kg'],['Collected',s.col+' kg'],['Recovered',s.rec+' kg'],['Recovery rate',s.rate+'%']]
      .map(([l,v])=>`<section class="card"><div class="muted">${l}</div><div class="kpi">${v}</div></section>`).join('')}</div>
    <div class="grid2" style="margin-top:1rem">
      <section class="card"><h2>Category distribution (kg)</h2><canvas id="catChart" width="600" height="300"></canvas></section>
      <section class="card"><h2>Estimated vs actual vs recovered</h2><canvas id="qtyChart" width="600" height="300"></canvas></section>
    </div>
    <section class="card" style="margin-top:1rem"><h2>Formulas</h2>
    <p class="muted">Variance = Estimated − Actual · Variance % = Variance / Estimated × 100 · Recovery rate = Recovered / Actual × 100</p>
    <button class="btn secondary" id="exportBtn">Export journeys (JSON)</button>
    <button class="btn danger" id="resetBtn">Reset all data</button></section>`;
  const cats=CATEGORIES.map(c=>[c,list.filter(j=>j.category===c).reduce((a,j)=>a+j.estimatedKg,0)]);
  barChart($('#catChart'),cats);
  barChart($('#qtyChart'),[['Estimated',s.gen],['Actual',s.col],['Recovered',s.rec]]);
  $('#exportBtn').onclick=()=>{
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:'application/json'}));
    a.download='ecosync-export.json'; a.click(); };
  $('#resetBtn').onclick=()=>{ if(confirm('Reset all EcoSync data to the initial seed data?')){ db=seed(); save(); render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredInstall=e;
  const b=document.querySelector('#installBtn'); if(b) b.hidden=false; });
document.addEventListener('click',async e=>{ if(e.target.id==='installBtn'&&deferredInstall){
  deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=null; e.target.hidden=true; }});
if(window.EcoSyncSync) EcoSyncSync.init({
  getDb:()=>db,
  setDb:(next)=>{ db=next; localStorage.setItem(KEY,JSON.stringify(db)); render(); },
  setStatus:(msg)=>{ document.querySelectorAll('#dataStatus').forEach(el=>el.textContent=msg); },
  toast
}); } };
}
function barChart(cv,data){
  const ctx=cv.getContext('2d'), max=Math.max(...data.map(d=>d[1]),1);
  ctx.clearRect(0,0,cv.width,cv.height);
  const bw=cv.width/data.length;
  data.forEach(([label,v],i)=>{
    const h=(v/max)*210;
    ctx.fillStyle='#10b981'; ctx.fillRect(i*bw+18,240-h,bw-36,h);
    ctx.fillStyle='#f3f7f4'; ctx.font='bold 15px system-ui'; ctx.textAlign='center';
    ctx.fillText(v+' kg',i*bw+bw/2,228-h);
    ctx.fillStyle='#9db3a6'; ctx.font='13px system-ui'; ctx.fillText(label,i*bw+bw/2,264);
  });
}
save(); render();
if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(()=>{});
let deferredInstall=null;
window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault(); deferredInstall=e;
  const b=document.querySelector('#installBtn'); if(b) b.hidden=false; });
document.addEventListener('click',async e=>{ if(e.target.id==='installBtn'&&deferredInstall){
  deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall=null; e.target.hidden=true; }});
if(window.EcoSyncSync) EcoSyncSync.init({
  getDb:()=>db,
  setDb:(next)=>{ db=next; localStorage.setItem(KEY,JSON.stringify(db)); render(); },
  setStatus:(msg)=>{ document.querySelectorAll('#dataStatus').forEach(el=>el.textContent=msg); },
  toast
});
