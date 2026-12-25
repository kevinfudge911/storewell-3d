
import{initializeApp}from"firebase/app";
import{getDatabase,ref,set,update,push,remove,get,onValue,onDisconnect,serverTimestamp}from"firebase/database";
import{getAuth,signInAnonymously}from"firebase/auth";
import{createDatabaseSession}from"./database-session.js";
const _app=initializeApp({apiKey:"AIzaSyBdYyhNaNJs-Xv8Fe4bOuAoXWNOb_1D_94",authDomain:"storewell-3d.firebaseapp.com",databaseURL:"https://storewell-3d-default-rtdb.firebaseio.com",projectId:"storewell-3d",storageBucket:"storewell-3d.firebasestorage.app",messagingSenderId:"1093355976155",appId:"1:1093355976155:web:33b21794eaf968d006e3fe"});
const _db=getDatabase(_app),_auth=getAuth(_app);
const _session=createDatabaseSession({auth:_auth,signInAnonymously,db:_db,ref,push,update,serverTimestamp});
window.__swEnsureFirebase=_session.ensureAuth;window.__swCommitLockChange=_session.saveChange;
_session.ensureAuth().catch(e=>console.warn('Database connection not ready',e.code));
window.addEventListener('online',()=>_session.ensureAuth().catch(()=>{}));
window._swDB=_db; window._swAuth=_auth;
// Expose Firebase DB fns so code in the (non-module) React/babel scripts can use realtime sync too.
window._swRef=ref; window._swOnValue=onValue; window._swUpdate=update; window._swSet=set; window._swPush=push; window._swRemove=remove; window._swGet=get; window._swOnDisconnect=onDisconnect;
let _verifiedStaff='',_staffSessionRequest=null;
// Nov 26 2026: show when each person's alert signup was last saved or dropped (from the signup history).
window.__swPushWhen=d=>{const f=t=>new Date(t).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' CT';let o='';if(d?.lastSaved)o+=' Last saved '+f(d.lastSaved)+'.';if(d?.lastDropped)o+=' Last dropped '+f(d.lastDropped)+'.';return o;};
async function _checkStaffSession(){
  if(_verifiedStaff)return _verifiedStaff;
  if(!_staffSessionRequest)_staffSessionRequest=(async()=>{
    const response=await fetch('/staff-session',{cache:'no-store',signal:AbortSignal.timeout(12000)});
    if(!response.ok)throw new Error('Staff sign-in could not connect. Please retry.');
    const data=await response.json();_verifiedStaff=data.signedIn?data.name:'';
    return _verifiedStaff;
  })().finally(()=>_staffSessionRequest=null);
  return _staffSessionRequest;
}
window.__swRequireStaff=async()=>{await window.__swLoginGate(window.__swApp);if(!_verifiedStaff)throw new Error('Staff sign in is required.');return _verifiedStaff;};
async function _loadStaffConfig(){
  await window.__swRequireStaff();
  const response=await fetch('/staff-contacts',{cache:'no-store',signal:AbortSignal.timeout(12000)});
  const data=await response.json();
  if(!response.ok)throw new Error(data.error||'Team contacts could not load.');
  return {...data.contacts,_delivery:data.delivery||{}};
}

window.__swMobileLook=(function(){
  // Always init slider values from localStorage so they work regardless of device detection
  try{ const sv=localStorage.getItem('sw_look_sens'); if(sv!=null) window._swLookSens=parseFloat(sv);
       const wv=localStorage.getItem('sw_walk_spd'); if(wv!=null){ let _w=parseFloat(wv); if(_w>0) window._swWalkSpd=_w; }
       const tv=localStorage.getItem('sw_turn_spd'); if(tv!=null) window._swTurnSpd=parseFloat(tv); }catch(e){}
  const isMob=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)||navigator.maxTouchPoints>0;
  if(!isMob) return;
  // On mobile: joystick L/R = strafe (not turn). Turn comes from right-side drag only.
  // strafe mode OFF — joystick L/R turns the character (natural mobile game feel)
  // Directly bind touch to joystick circle — backup if onPointerDown template binding fails
  const bindJoy=setInterval(()=>{
    const joyCircle=document.querySelector('#sw-joy-wrap > div:last-child');
    const app=window.__swApp; if(!joyCircle||!app) return;
    if(joyCircle._swTouchBound) return;
    joyCircle._swTouchBound=true; clearInterval(bindJoy);
    joyCircle.addEventListener('touchstart',e=>{ e.preventDefault(); app._joyStart(e); },{passive:false});
  },300);
  let lookId=null, lx=0, ly=0;
  document.addEventListener('touchstart',e=>{
    if(window.__swDeckVisible)return;
    for(const t of e.changedTouches){
      // Only track touches on the RIGHT half of screen, not on the joystick
      const joy=document.getElementById('sw-joy-wrap');
      const jr=joy?joy.getBoundingClientRect():null;
      const onJoy=jr&&t.clientX>=jr.left-20&&t.clientX<=jr.right+20&&t.clientY>=jr.top-20&&t.clientY<=jr.bottom+20;
      const onPanel=t.clientX<window.innerWidth*0.42;
      if(!onJoy&&!onPanel&&lookId===null){ lookId=t.identifier; lx=t.clientX; ly=t.clientY; }
    }
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(window.__swDeckVisible){lookId=null;return;}
    if(e.touches&&e.touches.length>=2){ lookId=null; return; } // two fingers = let the browser pinch-zoom
    for(const t of e.changedTouches){
      if(t.identifier!==lookId) continue;
      const dx=t.clientX-lx, dy=t.clientY-ly;
      lx=t.clientX; ly=t.clientY;
      const app=window.__swApp;
      if(!app||!app.cur) continue;
      const _s=(window._swLookSens!=null?window._swLookSens:0.002);
      app.cur.h -= dx*_s;
      app.lookPitch=Math.max(-0.8,Math.min(0.5,app.lookPitch+dy*_s));
    }
  },{passive:true});
  document.addEventListener('touchend',e=>{
    for(const t of e.changedTouches){ if(t.identifier===lookId) lookId=null; }
  },{passive:true});
})();
// Saved activity is retained. There is deliberately no client-side clear-history action.
const SC={Kevin:'#2a6fdb',Mike:'#1f9d4d',Brad:'#9b3fcf'};
function _uidColor(u){let h=0;for(let c of u)h=c.charCodeAt(0)+((h<<5)-h);return((Math.abs(h)>>16&0xff)|0x44)<<16|((Math.abs(h)>>8&0xff)|0x44)<<8|(Math.abs(h)&0xff)|0x44;}
function _myName(){try{return localStorage.getItem('sw_staff_name')||'';}catch(e){return '';}}
async function _sendSMS(){throw new Error('SMS is retired. Choose push notifications or email in Team.');}
try{ window.__swSMS=_sendSMS; }catch(e){}
async function _sendEmail(to,toName,from,msg,key){
  if(!to)throw new Error('Email recipient is missing');
  const response=await fetch('/email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({to,toName,subject:'StoreWell · '+(from||'Staff'),body:msg}),signal:AbortSignal.timeout(20000)});
  const data=await response.json();if(!response.ok||!data.success)throw new Error(data.error||'Email was not accepted');
  if(window._swAuth?.currentUser&&window._swPush)window._swPush(window._swRef(window._swDB,'lockLog'),{type:'email',label:'Email',from:from||'Staff',to:toName||to,who:from||'Staff',msg:String(msg||'').slice(0,80),t:Date.now()}).catch(()=>{});
  return data;
}

function _toast(name,changes,ts){
  const d=document.createElement('div');
  d.style.cssText='position:fixed;bottom:80px;right:14px;z-index:99999;background:#1f2a33;color:#fff;border-radius:12px;padding:12px 14px;max-width:260px;font-family:Segoe UI,Arial;box-shadow:0 6px 24px rgba(0,0,0,.4)';
  const col=SC[name]||'#888',dt=new Date(ts).toLocaleString([],{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
  d.innerHTML='<div style="font-weight:800;font-size:13px;margin-bottom:6px"><span style="display:inline-block;width:9px;height:9px;border-radius:50%;background:'+col+';margin-right:5px"></span>'+name+' · '+dt+'</div>'
    +changes.map(c=>'<div style="font-size:11px;color:#c8d6e0;margin:2px 0">• Unit '+c.label+': '+c.from+' → '+c.to+'</div>').join('')
    +'<button onclick="this.parentElement.remove()" style="margin-top:8px;width:100%;border:none;background:rgba(255,255,255,.12);color:#fff;border-radius:6px;padding:4px;cursor:pointer;font-size:11px">Dismiss</button>';
  document.body.appendChild(d);setTimeout(()=>{try{d.remove();}catch(e){}},30000);
}
let _lastT=Date.now();
onValue(ref(_db,'staffReports'),snap=>{
  const r=snap.val()||{},me=_myName();let mx=_lastT;
  Object.values(r).filter(x=>x.ts>_lastT&&x.name!==me).sort((a,b)=>a.ts-b.ts).forEach(x=>{mx=Math.max(mx,x.ts);_toast(x.name,x.changes||[],x.ts);});
  _lastT=Math.max(mx,...Object.values(r).map(x=>x.ts||0));
});
window.__swAdminLoad=async function(){
  const cfg=await _loadStaffConfig();const app=window.__swApp;if(!app)return;
  const contacts=['Kevin','Mike','Brad'].map(n=>({name:n,color:SC[n],initial:n[0],email:'',phone:'',carrier:'',pref:'email',...(cfg[n]||{})}));
  app.setState({adminContacts:contacts,ejsKey:cfg._ejsKey||''});
  // Also directly set input values since template engine may not update existing inputs
  setTimeout(()=>{
    contacts.forEach(c=>{
      document.querySelectorAll(`[data-name="${c.name}"]`).forEach(el=>{
        const f=el.dataset.field;
        if(f&&c[f]!==undefined){el.value=c[f];}
      });
    });
    const ejsEl=document.querySelector('[data-field="ejsKey"]');
    if(ejsEl)ejsEl.value=cfg._ejsKey||'';
  },300);
};



// Build the best route from the front gate through every unit in a status, then show it overhead
window.__swRouteStatus=function(status){
  const app=window.__swApp; if(!app) return;
  const n=app.buildStatusTour(status);
  const bd=document.getElementById('sw-actionboard'); if(bd) bd.remove();
  if(!n){ alert('No units in that status right now.'); return; }
  app._inCommandRoom=false; if(app.setMode) app.setMode('orbit'); // show the whole route from above
  var t=document.createElement('div'); t.id='sw-route-toast'; t.style.cssText='position:fixed;top:64px;left:50%;transform:translateX(-50%);z-index:100060;background:#0d1f35;color:#fff;border:1px solid #ff8a00;border-radius:12px;padding:12px 16px;font:700 13px Segoe UI,Arial;box-shadow:0 8px 30px rgba(0,0,0,.5);max-width:92vw;text-align:center;';
  t.innerHTML='🚶 Best route set through '+n+' unit'+(n>1?'s':'')+', starting at the command office.<br>Follow the orange line — stops are numbered 1→'+n+'.<div style="margin-top:8px;"><button onclick="window.__swWalkRoute&&window.__swWalkRoute();this.closest(\'div\').remove()" style="border:none;background:#2dff85;color:#06301a;font-weight:900;padding:8px 16px;border-radius:8px;cursor:pointer;">🚶 Walk it</button> <button onclick="this.closest(\'div\').remove()" style="border:none;background:#ff8a00;color:#fff;font-weight:800;padding:8px 14px;border-radius:8px;cursor:pointer;">Map</button> <button onclick="window.__swApp._clearTour&&window.__swApp._clearTour();this.closest(\'div\').remove()" style="border:1px solid #ff8a00;background:transparent;color:#ff8a00;font-weight:800;padding:8px 12px;border-radius:8px;cursor:pointer;">Clear</button></div>';
  document.body.appendChild(t);
};
// Jump to the command office (route start) on foot, keeping the drawn route
window.__swWalkRoute=function(){ const a=window.__swApp; if(!a) return; a._inCommandRoom=false; if(a.setMode)a.setMode('walk'); const s=a._freeSpotNear(a._officeSpot()); if(a.walker){ a.walker.g.position.set(s.x,0,s.z); a.walker.h=Math.PI; if(a._net&&a._net._pos)a._net._pos(); } };
window.__swReadLockHistory=async function(){
  if(!window.__swCheckLogin?.()||!window._swAuth?.currentUser)throw new Error('Staff sign in is required');
  const snapshot=await window._swGet(window._swRef(window._swDB,'lockLog'));
  return Object.values(snapshot.val()||{}).sort((a,b)=>(Number(b.t)||0)-(Number(a.t)||0));
};
// Full scrollable Lock History (opened by tapping the history wall board)
window.__swHistoryPanel=function(){
  const old=document.getElementById('sw-hist-panel'); if(old){ old.remove(); return; }
  const app=window.__swApp;
  const wrap=document.createElement('div'); wrap.id='sw-hist-panel';
  wrap.style.cssText='position:fixed;top:3vh;left:50%;transform:translateX(-50%);width:min(520px,96vw);height:94vh;background:#0a1120;border-radius:20px;z-index:9100;display:flex;flex-direction:column;box-shadow:0 16px 60px rgba(0,0,0,.55);overflow:hidden;font-family:Segoe UI,Arial;';
  wrap.innerHTML='<div style="background:linear-gradient(135deg,#1e3a8a,#0ea5e9);padding:14px 16px;display:flex;justify-content:space-between;align-items:center;flex-shrink:0;"><div style="color:#fff;font-weight:900;font-size:16px;">🖥 History — All Activity</div><button onclick="document.getElementById(\'sw-hist-panel\').remove()" style="border:none;background:rgba(255,255,255,.25);color:#fff;width:36px;height:36px;border-radius:9px;font-size:18px;cursor:pointer;">×</button></div><div id="sw-hist-list" style="flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:12px;">'+'<div style="color:#7f9bc0;text-align:center;padding:24px;">Loading…</div></div>';
  document.body.appendChild(wrap);
  const COL={green:'#37d67a',red:'#ff5a5a',blue:'#4aa3ff',white:'#c9d3df',black:'#9aa6b2',yellow:'#ffd23f',flashred:'#ff3b3b',flashgreen:'#3dff8a',purple:'#c07bff'};
  function render(list){ const el=document.getElementById('sw-hist-list'); if(!el) return;
    if(!list||!list.length){ el.innerHTML='<div style="color:#7f9bc0;text-align:center;padding:24px;">No activity logged yet.</div>'; return; }
    el.innerHTML=list.map(function(r){ const d=new Date(Number(r.t)); const ds=Number(r.t)>=86400000&&Number.isFinite(d.getTime())?d.toLocaleDateString([],{month:'short',day:'numeric'})+' '+d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'Unverified date'; const tc=COL[r.to]||'#fff';
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;padding:11px 12px;border-radius:12px;background:#12203a;margin-bottom:7px;"><div style="min-width:0;"><div style="color:#e6eefb;font-weight:800;font-size:14px;">Unit '+(r.label||'?')+'</div><div style="color:#9fb3d4;font-size:12px;margin-top:2px;">'+(r.from||'?')+' → <b style="color:'+tc+';">'+String(r.to||'').toUpperCase()+'</b></div><div style="color:#7f95ba;font-size:11px;margin-top:2px;">by '+(r.who||'Staff')+'</div></div><div style="color:#8aa0c4;font-size:12px;text-align:right;white-space:nowrap;">'+ds+'</div></div>';
    }).join('');
  }
  if(app&&app._histLog&&app._histLog.length) render(app._histLog);
  window.__swReadLockHistory().then(list=>{if(app)app._histLog=list;render(list);}).catch(()=>{const el=document.getElementById('sw-hist-list');if(el)el.textContent='History could not connect. Sign in and reopen to retry.';});
};
window.__swOperationsOpen=async function(initialTab='overview'){
  const app=window.__swApp;
  if(!app)return;
  if(!window.__swCheckLogin?.()||!app.state.editMode){
    await window.__swLoginGate?.(app);
    if(!window.__swCheckLogin?.()||!app.state.editMode)return;
  }
  const tabAlias={overview:'action',inventory:'all',log:'activity',contacts:'control'};
  const tab=tabAlias[initialTab]||(['action','all','activity','control'].includes(initialTab)?initialTab:'action');
  const existing=document.getElementById('sw-cmd-panel');
  if(existing){existing.querySelector(`[data-tab="${tab}"]`)?.click();return;}

  // Fetch contacts from Firebase
  let cfg={},contactsLoaded=false;
  try{
    cfg=await _loadStaffConfig();contactsLoaded=true;
  }catch(e){}

  // Inject styles once
  if(!document.getElementById('sw-cmd-style')){
    const s=document.createElement('style');
    s.id='sw-cmd-style';
    s.textContent=`
      #sw-cmd-panel *{box-sizing:border-box;font-family:'Segoe UI',Arial,sans-serif;}
      #sw-cmd-panel ::-webkit-scrollbar{width:4px;}
      #sw-cmd-panel ::-webkit-scrollbar-track{background:transparent;}
      #sw-cmd-panel ::-webkit-scrollbar-thumb{background:#1e3a5f;border-radius:4px;}
      .sw-tab-btn{border:none;cursor:pointer;padding:8px 16px;font-size:12px;font-weight:700;letter-spacing:.4px;border-radius:8px;transition:all .2s;background:transparent;color:#4a6380;}
      .sw-tab-btn.active{background:#fff;color:#FF6B6B;box-shadow:0 -2px 0 #FF6B6B inset;font-weight:800;}
      .sw-tab-btn:hover:not(.active){color:#333;background:#f0f0f0;}
      .sw-stat-card{background:#0d1f35;border:1px solid #1e3a5f;border-radius:12px;padding:16px;text-align:center;}
      .sw-stat-val{font-size:28px;font-weight:800;line-height:1;}
      .sw-stat-lbl{font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.8px;color:#4a6380;margin-top:4px;}
      .sw-input{width:100%;box-sizing:border-box;background:#f4f7fb;border:1.5px solid #dbe4ef;border-radius:8px;padding:9px 12px;font-size:13px;color:#1f2a37;outline:none;transition:border .2s;}
      .sw-input:focus{border-color:#2a6fdb;background:#fff;}
      .sw-select{width:100%;box-sizing:border-box;background:#f4f7fb;border:1.5px solid #dbe4ef;border-radius:8px;padding:9px 12px;font-size:13px;color:#1f2a37;outline:none;}
      .sw-btn-primary{border:none;cursor:pointer;background:linear-gradient(135deg,#00b4ff,#0066cc);color:#fff;font:700 13px 'Segoe UI';padding:10px 20px;border-radius:9px;box-shadow:0 2px 12px rgba(0,180,255,.3);transition:opacity .2s;}
      .sw-btn-primary:hover{opacity:.85;}
      .sw-btn-ghost{border:1px solid #1e3a5f;cursor:pointer;background:transparent;color:#8ab4d4;font:600 12px 'Segoe UI';padding:7px 14px;border-radius:8px;transition:all .2s;}
      .sw-btn-ghost:hover{border-color:#00b4ff44;color:#00b4ff;}
      .sw-row-item{display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border-radius:10px;background:#f4f7fb;border:1.5px solid #e3eaf3;margin-bottom:7px;box-shadow:0 1px 3px rgba(20,40,80,.05);}
      .sw-badge{display:inline-block;padding:2px 8px;border-radius:20px;font-size:10px;font-weight:800;letter-spacing:.3px;}
      @keyframes sw-slidein{from{transform:translateX(100%);opacity:0}to{transform:translateX(0);opacity:1}}
      @keyframes sw-flash-red{0%{background:#ff0000;box-shadow:0 0 0 6px #ff000066,0 0 40px #ff0000,0 0 80px #ff000099;}50%{background:#ff6666;box-shadow:0 0 0 2px #ff000033,0 0 10px #ff0000;}100%{background:#ff0000;box-shadow:0 0 0 6px #ff000066,0 0 40px #ff0000,0 0 80px #ff000099;}}
      @keyframes sw-flash-green{0%{background:#00ff44;box-shadow:0 0 0 6px #00ff4466,0 0 40px #00ff44,0 0 80px #00ff4499;}50%{background:#66ffaa;box-shadow:0 0 0 2px #00ff4433,0 0 10px #00ff44;}100%{background:#00ff44;box-shadow:0 0 0 6px #00ff4466,0 0 40px #00ff44,0 0 80px #00ff4499;}}
    `;
    document.head.appendChild(s);
  }

  // Build panel HTML — the one big Command Center board (centered, pinned footer)
  const panel=document.createElement('div');
  panel.id='sw-cmd-panel';
  panel.style.cssText='position:fixed;top:3vh;left:50%;transform:translateX(-50%);width:min(480px,95vw);height:94vh;max-height:94vh;background:#ffffff;border-radius:20px;z-index:9000;display:flex;flex-direction:column;box-shadow:0 16px 60px rgba(0,0,0,.45);overflow:hidden;';

  const contacts=['Kevin','Mike','Brad'].map(n=>({
    name:n,
    email:(cfg[n]&&cfg[n].email)||'',
    phone:(cfg[n]&&cfg[n].phone)||'',
    pref:(cfg[n]&&cfg[n].pref)||'email',
    color:n==='Kevin'?'#2a6fdb':n==='Mike'?'#1f9d4d':'#9b3fcf'
  }));

  function prefOpts(val){
    return ['email','text','both','none'].map(v=>`<option value="${v}"${v===val?' selected':''}>${{email:'Email only',text:'Push notifications',both:'Email + push',none:'No notifications'}[v]}</option>`).join('');
  }

  const statusColor={blue:'#00aaff',red:'#ff1111',green:'#00aa55',white:'#94a3b8',black:'#555',yellow:'#f59e0b',flashred:'#ff4400',flashgreen:'#00aa55',purple:'#9b30d1'};
  const statusLabel={green:'Rented/Normal',red:'Late/Locked',flashred:'LOCK NOW',flashgreen:'REMOVE',blue:'Reserved',yellow:'Pending',black:'Inactive',purple:'Ready to Rent',white:'Available'};
  const buildingOf=label=>(String(label||'').match(/^[A-Za-z]+/)?.[0]||'Other').toUpperCase();
  const lockRows=()=>Object.keys(app?._locks||{}).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true})).map(k=>{
    const rec=app._locks[k],status=app._statusOf?app._statusOf(rec.label):'green';
    return {key:k,label:rec.label,size:app._sizeOf?app._sizeOf(rec.label):'',status,building:buildingOf(rec.label)};
  });
  const buttonFor=(row,target,copy)=>`<button class="sw-lock-action" data-lock-unit="${row.label}" data-lock-status="${target}" style="border:none;cursor:pointer;border-radius:9px;padding:8px 11px;background:${target==='red'?'#cc2b2b':'#1f9d4d'};color:#fff;font:800 12px Segoe UI;">${copy}</button>`;
  function groupedLocks(rows,empty){
    if(!rows.length)return `<div style="color:#4a6380;font-size:13px;padding:20px;text-align:center;">${empty}</div>`;
    const groups={};rows.forEach(r=>{(groups[r.building]||(groups[r.building]=[])).push(r);});
    return Object.keys(groups).sort().map(building=>`<section style="margin-bottom:14px;"><h3 style="font-size:11px;color:#4a6380;text-transform:uppercase;letter-spacing:.8px;margin:0 0 8px;">Building ${building}</h3>${groups[building].map(r=>`
      <div class="sw-row-item" data-lock-row="${r.label}" style="align-items:center;gap:10px;">
        <div style="width:12px;height:38px;border-radius:12px;background:${statusColor[r.status]||'#94a3b8'};${r.status==='flashred'?'animation:sw-flash-red .5s infinite;':r.status==='flashgreen'?'animation:sw-flash-green .5s infinite;':''}"></div>
        <div style="flex:1;min-width:0;">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;"><strong style="color:#1f2a37;font-size:14px;">${r.label}</strong><span class="sw-badge" style="background:${statusColor[r.status]||'#94a3b8'}22;color:${statusColor[r.status]||'#475569'};">${statusLabel[r.status]||r.status}</span></div>
          <div style="color:#6b7a8d;font-size:11px;margin-top:2px;">${r.size||'Size on file'}</div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">${buttonFor(r,'red','Lock')}${buttonFor(r,'green','Open')}</div>
      </div>`).join('')}</section>`).join('');
  }
  function buildActionRows(){return groupedLocks(lockRows().filter(r=>r.status==='flashred'||r.status==='flashgreen'),'No locks need action right now.');}
  function buildAllRows(query=''){
    const q=String(query||'').trim().replace(/[-\s]/g,'').toUpperCase();
    return groupedLocks(lockRows().filter(r=>!q||String(r.label).replace(/[-\s]/g,'').toUpperCase().includes(q)),'No locks match this search.');
  }

  function buildLogRows(entries){
    if(!entries||!entries.length) return '<div style="color:#4a6380;font-size:13px;padding:20px;text-align:center;">No activity yet</div>';
    return entries.map(r=>{
      const d=new Date(Number(r.t));
      const dated=Number(r.t)>=86400000&&Number.isFinite(d.getTime());
      const dateStr=dated?d.toLocaleDateString([],{month:'short',day:'numeric'}):'Unverified date';
      const timeStr=dated?d.toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'';
      return `<div class="sw-row-item">
        <div style="flex:1;">
          <div style="color:#1f2a37;font-size:13px;font-weight:800;">${r.label}</div>
          <div style="color:#5b6b7d;font-size:11px;margin-top:2px;">${r.from} → <b style="color:#2a6fdb;">${r.to}</b></div>
          <div style="color:#8493a4;font-size:10px;margin-top:2px;">by ${r.who||'Staff'}</div>
        </div>
        <div style="text-align:right;flex-shrink:0;">
          <div style="color:#5b6b7d;font-size:11px;">${timeStr}</div>
          <div style="color:#8493a4;font-size:10px;">${dateStr}</div>
        </div>
      </div>`;
    }).join('');
  }
  // Load full Firebase log async and render into the log tab
  async function loadFirebaseLog(){
    try{
      const entries=await window.__swReadLockHistory();
      const logEl=document.getElementById('sw-log-list');
      const ovEl=document.getElementById('sw-ov-log');
      if(logEl) logEl.innerHTML=buildLogRows(entries);
      if(ovEl) ovEl.innerHTML=buildLogRows(entries.slice(0,5));
    }catch(e){ for(const id of ['sw-log-list','sw-ov-log']){const el=document.getElementById(id);if(el)el.textContent='History could not connect. Sign in and reopen to retry.';} }
  }

  function buildStats(){
    if(!app||!app._locks) return '';
    const c={};
    Object.keys(app._locks).forEach(k=>{ const st=app._statusOf?app._statusOf(app._locks[k].label):'green'; c[st]=(c[st]||0)+1; });
    const total=Object.keys(app._locks).length;
    const tile=(val,lbl,col,bg,stk)=>`<div onclick="window.__swRouteStatus&&window.__swRouteStatus('${stk}')" style="background:${bg};border-radius:14px;padding:12px 6px;text-align:center;cursor:pointer;box-shadow:0 1px 3px rgba(20,40,80,.06);"><div style="font-size:30px;font-weight:900;color:${col};line-height:1;">${val}</div><div style="font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.4px;color:${col};opacity:.85;margin-top:4px;">${lbl}</div></div>`;
    return `<div style="background:linear-gradient(135deg,#667eea,#764ba2);border-radius:14px;padding:14px;text-align:center;margin-bottom:10px;box-shadow:0 3px 12px rgba(102,126,234,.3);"><div style="font-size:42px;font-weight:900;color:#fff;line-height:1;">${total}</div><div style="font-size:11px;font-weight:800;color:rgba(255,255,255,.8);text-transform:uppercase;letter-spacing:.6px;margin-top:2px;">Total Units</div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;">
        ${tile(c.flashred||0,'Lock It','#e11d1d','#fde3e3','flashred')}
        ${tile(c.flashgreen||0,'Lock Off','#0e9f45','#e3fbe9','flashgreen')}
        ${tile(c.red||0,'Locked Out','#cc2b2b','#fdeaea','red')}
        ${tile(c.blue||0,'Reserved','#2a6fdb','#eaf0fd','blue')}
        ${tile(c.yellow||0,'No Lock','#a16207','#fefce8','yellow')}
        ${tile(c.purple||0,'Ready','#8b3fd1','#f3eafd','purple')}
        ${tile(c.green||0,'Rented','#1f9d4d','#e9f9ef','green')}
        ${tile(c.white||0,'Available','#475569','#eef1f4','white')}
        ${tile(c.black||0,'Out of Svc','#475569','#eef1f4','black')}
      </div>
      <div style="text-align:center;color:#8a94a0;font-size:10px;margin-top:8px;">Tap a tile to plan the walking route through those units</div>`;
  }

  panel.innerHTML=`
    <div id="sw-panel-drag" style="background:linear-gradient(135deg,#FF6B6B,#FFD93D,#6BCB77,#4D96FF);padding:12px 14px;display:flex;align-items:center;justify-content:space-between;cursor:grab;user-select:none;">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="font-size:20px;">🏪</span>
        <div>
          <div style="color:#fff;font-weight:900;font-size:14px;letter-spacing:.3px;text-shadow:0 1px 4px rgba(0,0,0,.3);">Command Center</div>
          <div style="color:rgba(255,255,255,.85);font-size:10px;font-weight:700;">${app&&app.state?app.state.staffName||'Staff':'Staff'} · Online</div>
        </div>
      </div>
      <button id="sw-panel-close" style="border:none;cursor:pointer;background:rgba(255,255,255,.35);color:#fff;border-radius:8px;width:26px;height:26px;font-size:15px;line-height:1;font-weight:800;">×</button>
    </div>

    <div class="sw-operations-tabs" style="display:flex;background:#f8f9fa;border-bottom:2px solid #eee;">
      <button class="sw-tab-btn active" data-tab="action" style="flex:1;padding:9px 4px;font-size:10px;color:#666;border:none;background:transparent;cursor:pointer;font-weight:700;">⚠ Action</button>
      <button class="sw-tab-btn" data-tab="all" style="flex:1;padding:9px 4px;font-size:10px;color:#666;border:none;background:transparent;cursor:pointer;font-weight:700;">🔒 All Locks</button>
      <button class="sw-tab-btn" data-tab="activity" style="flex:1;padding:9px 4px;font-size:10px;color:#666;border:none;background:transparent;cursor:pointer;font-weight:700;">📋 Activity</button>
      <button class="sw-tab-btn" data-tab="control" style="flex:1;padding:9px 4px;font-size:10px;color:#666;border:none;background:transparent;cursor:pointer;font-weight:700;">⚙ Control</button>
    </div>

    <div id="sw-panel-body" style="flex:1;overflow-y:auto;padding:12px;background:#fff;">

      <div id="sw-tab-action">
        ${buildStats()}
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;margin:14px 0 8px;">
          <div style="color:#4a6380;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;">Action Required</div>
          <button class="sw-btn-ghost" data-refresh-locks>Refresh</button>
        </div>
        <div id="sw-action-list">${buildActionRows()}</div>
      </div>

      <div id="sw-tab-all" style="display:none;">
        <input id="sw-lock-search" type="text" placeholder="🔍 Search lock..." style="width:100%;box-sizing:border-box;background:#f4f7fb;border:1.5px solid #dbe4ef;border-radius:10px;padding:10px 12px;font-size:13px;color:#1f2a37;outline:none;margin-bottom:10px;"/>
        <div id="sw-all-list">${buildAllRows()}</div>
      </div>

      <div id="sw-tab-activity" style="display:none;">
        <div style="color:#4a6380;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:.8px;margin-bottom:8px;">Recent Activity</div>
        <div id="sw-log-list"><div style="color:#4a6380;font-size:12px;text-align:center;padding:8px;">Loading...</div></div>
      </div>

      <div id="sw-tab-control" style="display:none;">
        <div style="background:#eef7ff;border:1.5px solid #cfe7ff;border-radius:12px;padding:12px;color:#245c78;font-size:13px;line-height:1.45;margin-bottom:12px;">
          Settings controls are staged here for the next pass. Team delivery settings stay below so the existing staff tools remain available.
        </div>
        <div style="display:flex;flex-direction:column;gap:10px;" id="sw-contact-cards">
          ${contacts.map(c=>`<div style="background:#fff;border:1.5px solid #e3eaf3;border-radius:12px;padding:14px;box-shadow:0 2px 8px rgba(20,40,80,.06);">
            <div style="display:flex;align-items:center;gap:9px;margin-bottom:12px;">
              <div style="width:36px;height:36px;border-radius:50%;background:${c.color};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:15px;box-shadow:0 3px 8px ${c.color}66;">${c.name[0]}</div>
              <div style="color:#1f2a37;font-weight:800;font-size:14px;">${c.name}</div>
            </div>
            <div style="display:grid;gap:7px;">
              <p data-delivery-name="${c.name}" style="grid-column:1/-1;margin:0 0 8px;color:#355d76;font-size:13px;line-height:1.4;">${cfg._delivery?.[c.name]?.devices ? 'Push: '+cfg._delivery[c.name].devices+' registered device(s) · '+cfg._delivery[c.name].reportDevices+' with Reports enabled.' : 'Push is not set up on a device. Sign in on your phone and open Alerts to enable it.'}${window.__swPushWhen?.(cfg._delivery?.[c.name])||''}</p>
              <div><div style="color:#7a8aa0;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px;">Email</div><input class="sw-input" data-name="${c.name}" data-field="email" value="${c.email}" placeholder="email@example.com"/></div>
              <div><div style="color:#7a8aa0;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px;">Phone</div><input class="sw-input" data-name="${c.name}" data-field="phone" value="${c.phone}" placeholder="10-digit"/></div>
              <div><div style="color:#7a8aa0;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px;">Notify Via</div><select class="sw-select" data-name="${c.name}" data-field="pref">${prefOpts(c.pref)}</select></div>
            </div>
          </div>`).join('')}
        </div>
        <button id="sw-save-contacts" ${contactsLoaded?'':'disabled'} style="margin-top:10px;width:100%;border:none;cursor:pointer;background:linear-gradient(135deg,#3C3B6E,#2a2a5a);color:#fff;font:700 12px Segoe UI;padding:9px;border-radius:8px;">💾 Save Contacts</button>
        <div id="sw-contacts-saved" role="status" style="display:${contactsLoaded?'none':'block'};color:#245c78;font-size:13px;line-height:1.5;text-align:center;margin-top:6px;">${contactsLoaded?'':'Team contacts could not load. Close and reopen before saving.'}</div>
        <p style="color:#355d76;font-size:13px;line-height:1.5;">Check delivery to your own saved email address and devices.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="sw-test-my-email" ${contactsLoaded?'':'disabled'} style="padding:10px 14px;border:1px solid #428fb4;border-radius:8px;background:#dceffc;color:#173e59;font:700 14px Arial;">Test my email</button>
          <button id="sw-test-my-push" style="padding:10px 14px;border:1px solid #428fb4;border-radius:8px;background:#dceffc;color:#173e59;font:700 14px Arial;">Test my push</button>
        </div>
        <p id="sw-test-delivery-result" role="status" style="color:#245c78;font-size:13px;line-height:1.5;"></p>
      </div>
    </div>

    <div class="sw-operations-footer" style="flex-shrink:0;border-top:1px solid #eef1f5;background:#fff;padding:10px 12px;display:flex;gap:8px;box-shadow:0 -3px 12px rgba(0,0,0,.06);">
      <button id="sw-send-report" style="flex:1;border:none;cursor:pointer;background:linear-gradient(135deg,#FF6B6B,#ee0979);color:#fff;font:800 14px Segoe UI;padding:13px;border-radius:11px;box-shadow:0 3px 10px rgba(238,9,121,.3);">📤 Save &amp; Report</button>
      <button id="sw-operations-close" style="border:2px solid #eee;cursor:pointer;background:#f8f9fa;color:#666;font:700 13px Segoe UI;padding:13px 16px;border-radius:11px;">Close menu</button>
    </div>
  `;

  document.body.appendChild(panel);
  loadFirebaseLog();
  // Make panel draggable from header
  (function(){
    const hdr=document.getElementById('sw-panel-drag');
    if(!hdr) return;
    let ox=0,oy=0,mx=0,my=0;
    hdr.addEventListener('pointerdown',e=>{
      if(e.target.id==='sw-panel-close'||document.body.classList.contains('storewell-deck-open')) return;
      e.preventDefault();
      hdr.setPointerCapture(e.pointerId);
      hdr.style.cursor='grabbing';
      const rect=panel.getBoundingClientRect();
      panel.style.left=rect.left+'px'; panel.style.top=rect.top+'px';
      panel.style.right='auto'; panel.style.bottom='auto';
      ox=e.clientX-rect.left; oy=e.clientY-rect.top;
    });
    hdr.addEventListener('pointermove',e=>{
      if(!hdr.hasPointerCapture(e.pointerId)) return;
      const x=Math.max(0,Math.min(window.innerWidth-panel.offsetWidth, e.clientX-ox));
      const y=Math.max(0,Math.min(window.innerHeight-panel.offsetHeight, e.clientY-oy));
      panel.style.left=x+'px'; panel.style.top=y+'px';
    });
    hdr.addEventListener('pointerup',e=>{
      hdr.style.cursor='grab';
      try{localStorage.setItem('sw_cmd_pos',JSON.stringify({left:panel.style.left,top:panel.style.top,right:'auto'}));}catch(e){}
    });
  })();

  // ── Tab switching ──
  panel.querySelectorAll('.sw-tab-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      panel.querySelectorAll('.sw-tab-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const tab=btn.dataset.tab;
      ['action','all','activity','control'].forEach(t=>{
        document.getElementById('sw-tab-'+t).style.display=t===tab?'block':'none';
      });
      if(tab==='activity') loadFirebaseLog();
    });
  });

  // ── Close ──
  document.getElementById('sw-panel-close').onclick=()=>panel.remove();
  const redrawLocks=()=>{
    const actionList=document.getElementById('sw-action-list');
    const allList=document.getElementById('sw-all-list');
    if(actionList)actionList.innerHTML=buildActionRows();
    if(allList)allList.innerHTML=buildAllRows(document.getElementById('sw-lock-search')?.value||'');
  };
  document.getElementById('sw-lock-search')?.addEventListener('input',e=>{document.getElementById('sw-all-list').innerHTML=buildAllRows(e.target.value);});
  panel.querySelector('[data-refresh-locks]')?.addEventListener('click',redrawLocks);
  panel.addEventListener('click',async e=>{
    const button=e.target.closest('[data-lock-unit][data-lock-status]');
    if(!button||button.disabled)return;
    const label=button.dataset.lockUnit,status=button.dataset.lockStatus;
    const oldText=button.textContent;
    button.disabled=true;button.textContent='Saving...';
    try{
      const ok=await app.setStatus(label,status);
      if(ok===false)throw new Error('Save rejected');
      redrawLocks();
      loadFirebaseLog();
    }catch(error){
      button.disabled=false;button.textContent=oldText;
      const msg=document.createElement('div');
      msg.style.cssText='position:fixed;left:50%;top:70px;transform:translateX(-50%);z-index:100000;background:#7f1d1d;color:#fff;border-radius:12px;padding:10px 14px;font:800 13px Segoe UI;box-shadow:0 8px 30px rgba(0,0,0,.35);';
      msg.textContent='Lock update did not save. Please retry.';
      document.body.appendChild(msg);setTimeout(()=>msg.remove(),3000);
    }
  });

  // ── Send report ──
  document.getElementById('sw-send-report').onclick=()=>{ panel.remove(); if(window.__swSaveReport) window.__swSaveReport(); };

  // Closing an operations window must preserve the current staff session and room.
  // Explicit sign-out remains available through Switch staff member.
  document.getElementById('sw-operations-close').onclick=()=>panel.remove();

  // ── Save contacts ──
  document.getElementById('sw-save-contacts').onclick=async()=>{
    if(!contactsLoaded)return;
    const updated={};
    panel.querySelectorAll('[data-name][data-field]').forEach(el=>{
      const n=el.dataset.name,f=el.dataset.field;
      const original=contacts.find(c=>c.name===n);
      if(el.value===String(original?.[f]??''))return;
      if(!updated[n])updated[n]={};
      updated[n][f]=el.value;
    });
    const button=document.getElementById('sw-save-contacts'),saved=document.getElementById('sw-contacts-saved');
    button.disabled=true;saved.style.display='block';saved.textContent='Saving contacts…';
    try{
      await window.__swAdminSave(Object.entries(updated).map(([name,v])=>({name,...v})));
      for(const [name,values] of Object.entries(updated))Object.assign(contacts.find(c=>c.name===name),values);
      saved.textContent='Contacts saved.';
    }catch(e){saved.textContent='Contacts were not saved. '+(e.message||'Please retry.');}
    finally{button.disabled=false;}
  };
  const deliveryResult=panel.querySelector('#sw-test-delivery-result');
  panel.querySelector('#sw-test-my-email').onclick=async e=>{
    const me=contacts.find(c=>c.name===app.state.staffName);
    if(!window.__swCheckLogin?.()){deliveryResult.textContent='Sign in before testing your email.';return;}
    if(!me?.email){deliveryResult.textContent='Add and save your email address first.';return;}
    const button=e.currentTarget;button.disabled=true;deliveryResult.textContent='Sending a test to '+me.email+'…';
    try{await _sendEmail(me.email,me.name,me.name,'StoreWell email delivery test for '+me.name+'. No unit statuses were changed.');deliveryResult.textContent='Email service accepted the test for '+me.email+'. Check your inbox to confirm receipt.';}
    catch(error){deliveryResult.textContent='Test email was not sent. '+error.message;}
    finally{button.disabled=false;}
  };
  panel.querySelector('#sw-test-my-push').onclick=async e=>{
    const button=e.currentTarget;button.disabled=true;
    const showResult=event=>{deliveryResult.textContent=event.detail;};
    window.addEventListener('sw-notification-notice',showResult);
    try{if(!window.__swTestNotif)throw new Error('Push service is still loading.');await window.__swTestNotif();}
    catch(error){deliveryResult.textContent=error.message;}
    finally{window.removeEventListener('sw-notification-notice',showResult);button.disabled=false;}
  };
  panel.querySelector(`[data-tab="${tab}"]`)?.click();
};

window.__swAdminOpen=async function(){
  const cfg=await _loadStaffConfig();
  const contacts=['Kevin','Mike','Brad'].map(n=>({name:n,color:SC[n],email:'',phone:'',carrier:'',pref:'email',...(cfg[n]||{})}));
  const modal=document.getElementById('sw-admin-modal');
  if(!modal)return;
  const prefOpts=(val)=>['email','text','both','none'].map(v=>`<option value="${v}"${v===val?' selected':''}>${{email:'Email only',text:'Push notifications',both:'Email + push',none:'No notifications'}[v]}</option>`).join('');
  modal.innerHTML=`<div style="background:#f4f6f9;border-radius:18px;width:340px;max-height:92vh;overflow-y:auto;font-family:'Segoe UI',Arial;box-shadow:0 12px 40px rgba(0,0,0,.35);">
    <div style="background:#1f2a33;border-radius:18px 18px 0 0;padding:16px 18px;display:flex;justify-content:space-between;align-items:center;">
      <div style="color:#fff;font-weight:800;font-size:16px;">👥 Staff Contacts</div>
      <button onclick="document.getElementById('sw-admin-modal').style.display='none'" style="border:none;background:rgba(255,255,255,.15);color:#fff;cursor:pointer;border-radius:8px;width:28px;height:28px;font-size:18px;line-height:1;">×</button>
    </div>
    <div style="padding:14px 16px;">
      ${contacts.map(c=>`<div style="background:#fff;border-radius:12px;padding:14px;margin-bottom:12px;box-shadow:0 2px 8px rgba(0,0,0,.08);">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:12px;">
          <div style="width:40px;height:40px;border-radius:50%;background:${c.color};display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:17px;">${c.name[0]}</div>
          <div style="font-weight:800;font-size:15px;color:#1f2a33;">${c.name}</div>
        </div>
        <div style="display:grid;gap:8px;">
          <div><div style="font-size:10px;font-weight:700;color:#8a9baa;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px;">Email</div>
          <input data-field="email" data-name="${c.name}" value="${c.email||''}" placeholder="email@example.com" style="width:100%;box-sizing:border-box;border:1.5px solid #e4e8ec;border-radius:8px;padding:8px 10px;font-size:13px;background:#f9fafc;"/></div>
          <div><div style="font-size:10px;font-weight:700;color:#8a9baa;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px;">Phone</div>
          <input data-field="phone" data-name="${c.name}" value="${c.phone||''}" placeholder="10-digit number" style="width:100%;box-sizing:border-box;border:1.5px solid #e4e8ec;border-radius:8px;padding:8px 10px;font-size:13px;background:#f9fafc;"/></div>
          <div><div style="font-size:10px;font-weight:700;color:#8a9baa;text-transform:uppercase;letter-spacing:.5px;margin-bottom:3px;">Notify via</div>
          <select data-field="pref" data-name="${c.name}" style="width:100%;box-sizing:border-box;border:1.5px solid #e4e8ec;border-radius:8px;padding:8px 10px;font-size:13px;background:#f9fafc;">${prefOpts(c.pref)}</select></div>
        </div>
      </div>`).join('')}
      <button id="sw-admin-save-btn" style="width:100%;border:none;cursor:pointer;background:#2a6fdb;color:#fff;font:700 14px 'Segoe UI';padding:12px;border-radius:10px;">💾 Save Changes</button>
      <div id="sw-admin-saved" style="display:none;text-align:center;font-size:13px;color:#1f9d4d;margin-top:10px;font-weight:700;">✅ Saved!</div>
    </div>
  </div>`;
  modal.style.display='flex';
  document.getElementById('sw-admin-save-btn').onclick=async()=>{
    const rows=document.querySelectorAll('[data-name]');
    const updated={};
    rows.forEach(el=>{const n=el.dataset.name,f=el.dataset.field;if(!updated[n])updated[n]={};updated[n][f]=el.value;});
    await window.__swAdminSave(Object.entries(updated).map(([name,v])=>({name,...v})),'');
    document.getElementById('sw-admin-saved').style.display='block';
    setTimeout(()=>{ const s=document.getElementById('sw-admin-saved'); if(s)s.style.display='none'; },2000);
  };
};

// ── Staff Login Gate ──────────────────────────────────────────

window.__swGoCommand=function(){ try{ if(window._swBuildOfficeCC)window._swBuildOfficeCC(); }catch(e){} };
// ---- (kept, unused) Bright 2D Command Center dashboard ----
window.__swCC_close=function(){ var o=document.getElementById('sw-cc-dash'); if(o) o.style.display='none'; document.body.classList.remove('sw-cc-open'); };
window.__swCC_route=function(st){ window.__swCC_close(); if(window.__swRouteStatus) window.__swRouteStatus(st); };
window.__swCC_save=function(){ if(window.__swSaveReport) window.__swSaveReport(); };
window.__swReverseWalk=function(){
  var app=window.__swApp;
  if(!app) return;
  // Flip walker heading 180 degrees
  if(app.walker && typeof app.walker.h==='number'){ app.walker.h=(app.walker.h+Math.PI)%(Math.PI*2); }
  // Also flip drive/fly heading if in those modes
  if(app.driver && typeof app.driver.h==='number'){ app.driver.h=(app.driver.h+Math.PI)%(Math.PI*2); }
  if(app.flyer  && typeof app.flyer.h==='number'){  app.flyer.h =(app.flyer.h +Math.PI)%(Math.PI*2); }
};
window.__swRounds=function(){
  var existing=document.getElementById('sw-rounds-modal');
  if(existing) existing.remove();
  // Overlay
  var ov=document.createElement('div');
  ov.id='sw-rounds-modal';
  ov.style.cssText='position:fixed;inset:0;z-index:11000;background:rgba(10,18,30,.72);display:flex;align-items:center;justify-content:center;padding:16px;backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px);';
  ov.onclick=function(e){ if(e.target===ov) ov.remove(); };
  // Inner card
  var card=document.createElement('div');
  card.style.cssText='background:#F5F4F1;color:#191816;border-radius:16px;width:min(660px,96vw);max-height:90vh;overflow-y:auto;box-shadow:0 24px 80px rgba(0,0,0,.55);font-family:"Segoe UI",Arial,sans-serif;';
  card.innerHTML='<div style="padding:14px 16px;display:flex;align-items:center;justify-content:space-between;border-bottom:2px solid #191816;">'
    +'<div><div style="font-weight:900;font-size:18px;letter-spacing:-.01em;text-transform:uppercase;">📋 Rounds Checklist</div>'
    +'<div style="font-size:11px;color:#6b6760;text-transform:uppercase;letter-spacing:.06em;margin-top:2px;" id="sw-rounds-ts">Loading…</div></div>'
    +'<div style="display:flex;gap:8px;align-items:center;">'
    +'<button onclick="window.print()" style="padding:5px 13px;border:1.5px solid #191816;background:transparent;border-radius:4px;font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;cursor:pointer;font-family:inherit;">🖨 Print</button>'
    +'<button onclick="document.getElementById(\'sw-rounds-modal\').remove();" style="width:30px;height:30px;border-radius:50%;border:1.5px solid #ccc;background:transparent;font-size:16px;cursor:pointer;display:flex;align-items:center;justify-content:center;line-height:1;">×</button>'
    +'</div></div>'
    +'<div id="sw-rounds-body" style="padding:16px;">Loading lock data…</div>';
  ov.appendChild(card);
  document.body.appendChild(ov);
  // Fetch live data
  fetch('https://storewell-3d-default-rtdb.firebaseio.com/lockOverrides.json')
    .then(function(r){if(!r.ok)throw new Error('Lock data unavailable');return r.json();})
    .then(function(data){
      if(!ov.isConnected)return;
      data=data||{};
      var lockIt=[],lockOff=[],late=[],blue=[],purple=[];
      var property=window.__swApp, knownLocks=property?._locks||{};
      // Round stops must be real property units, using the same labels as the board.
      Object.keys(knownLocks).forEach(function(k){
        var label=knownLocks[k].label;
        var st=Object.prototype.hasOwnProperty.call(data,k)?data[k]:property._statusOf(label);
        if(st==='flashred') lockIt.push(label);
        else if(st==='flashgreen') lockOff.push(label);
        else if(st==='red') late.push(label);
        else if(st==='blue') blue.push(label);
        else if(st==='purple') purple.push(label);
      });
      var route=window.__swPropertyRoute?.ordered(property)||Object.keys(knownLocks),rank=new Map(route.map(function(id,i){return [id,i];}));
      var normalized=function(label){return String(label).replace(/[-\s]/g,'').toUpperCase();};
      [lockIt,lockOff,late,blue,purple].forEach(function(rows){rows.sort(function(a,b){return (rank.get(normalized(a))??Infinity)-(rank.get(normalized(b))??Infinity);});});
      var now=new Date();
      var ts=now.toLocaleString('en-US',{timeZone:'America/Chicago',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
      ov.querySelector('#sw-rounds-ts').textContent='Property route · C2 first · '+ts+' CT';
      function chips(arr,bg,clr,brd){
        if(!arr.length) return '<span style="color:#aaa;font-size:13px;font-style:italic;">None</span>';
        return arr.map(function(k){
          return '<button type="button" data-round-unit="'+normalized(k)+'" style="font-family:monospace;font-size:15px;font-weight:600;padding:9px 12px;min-height:44px;border-radius:6px;background:'+bg+';color:'+clr+';border:1.5px solid '+brd+';letter-spacing:.02em;cursor:pointer;">'+k+'</button>';
        }).join('');
      }
      function section(colorBar,label,desc,count,chipsHtml,note){
        return '<div style="margin-bottom:16px;">'
          +'<div style="background:'+colorBar+';color:#fff;border-radius:6px 6px 0 0;padding:10px 14px;display:flex;justify-content:space-between;align-items:center;-webkit-print-color-adjust:exact;print-color-adjust:exact;">'
          +'<div><div class="sw-rounds-label" style="font-size:13px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;">'+label+'</div>'
          +'<div class="sw-rounds-description" style="font-size:11px;opacity:.85;">'+desc+'</div></div>'
          +'<div style="font-size:26px;font-weight:700;font-family:monospace;opacity:.9;">'+count+'</div></div>'
          +'<div class="sw-rounds-units" style="border:1.5px solid #E0DCD6;border-top:none;border-radius:0 0 6px 6px;padding:12px;display:flex;flex-wrap:wrap;gap:7px;background:#fff;min-height:52px;">'+chipsHtml+'</div>'
          +(note?'<div style="font-size:11px;color:#888;font-style:italic;padding:5px 12px;border:1.5px solid #E0DCD6;border-top:none;">'+note+'</div>':'')
          +'</div>';
      }
      var html='<div style="display:flex;gap:16px;flex-wrap:wrap;">'
        +'<div style="flex:1;min-width:220px;">'+section('#B91C1C','⚡ Lock It','Put a lock on these units',lockIt.length,chips(lockIt,'#FDF2F2','#B91C1C','#F4BFBF'))+'</div>'
        +'<div style="flex:1;min-width:220px;">'+section('#0E7032','✅ Lock Off','Remove lock from these units',lockOff.length,chips(lockOff,'#EDF6F0','#0E7032','#A7D9BA'))+'</div>'
        +'</div>';
      if(late.length||blue.length||purple.length){
        html+='<div style="margin-top:16px;border-top:1.5px solid #E0DCD6;padding-top:14px;">'
          +'<div class="sw-rounds-secondary" style="font-size:11px;font-weight:700;letter-spacing:.09em;text-transform:uppercase;color:#6b6760;margin-bottom:8px;">Also out there</div>'
          +'<div style="display:flex;flex-wrap:wrap;gap:7px;">'
          +chips(late,'#FFFBEB','#92400E','#FCD34D')
          +chips(blue,'#EFF6FF','#1E40AF','#BFDBFE')
          +chips(purple,'#F5F0FF','#6B21A8','#D8B4FE')
          +'</div>'
          +'<div style="margin-top:6px;font-size:11px;color:#aaa;font-style:italic;">'
          +(late.length?'<span style="color:#92400E;">■</span> Late &nbsp;':'')
          +(blue.length?'<span style="color:#1E40AF;">■</span> Reserved &nbsp;':'')
          +(purple.length?'<span style="color:#6B21A8;">■</span> Ready to Rent':'')
          +'</div></div>';
      }
      ov.querySelector('#sw-rounds-body').innerHTML=html;
      ov.querySelectorAll('[data-round-unit]').forEach(function(button){button.onclick=function(){var embedded=!!ov.closest('#sw-tablet');if(window.__swOpenUnitMenu?.(button.dataset.roundUnit)&&!embedded)ov.remove();};});
    })
    .catch(function(){ if(ov.isConnected)ov.querySelector('#sw-rounds-body').innerHTML='<p style="color:#ffaaa1;">Could not load lock data. Check your connection.</p>'; });
};
window.__swDashboard=function(){
  var a=window.__swApp; if(!a) return;
  var lk=a._locks||{}, c={}, total=0;
  Object.keys(lk).forEach(function(k){ var s=a._statusOf?a._statusOf(lk[k].label):'green'; c[s]=(c[s]||0)+1; total++; });
  var g=function(k){return c[k]||0;};
  var ov=document.getElementById('sw-cc-dash');
  if(!ov){ ov=document.createElement('div'); ov.id='sw-cc-dash'; document.body.appendChild(ov); }
  ov.style.cssText='position:fixed;inset:0;z-index:99990;overflow:auto;padding:14px;box-sizing:border-box;background:radial-gradient(circle at 50% -10%,#1e4585,#081426 75%);-webkit-tap-highlight-color:transparent;display:block;';
  document.body.classList.add('sw-cc-open');
  function statCard(emoji,iconbg,num,label,numcol,bg,brd){ return '<div style="background:'+bg+';border:1.5px solid '+brd+';border-radius:16px;padding:11px 13px;display:flex;align-items:center;gap:11px;box-shadow:0 2px 6px rgba(20,40,80,.08);">'
    +'<div style="width:50px;height:50px;flex:0 0 auto;border-radius:50%;background:'+iconbg+';display:flex;align-items:center;justify-content:center;font-size:24px;box-shadow:inset 0 2px 3px rgba(255,255,255,.5),0 3px 6px rgba(0,0,0,.22);">'+emoji+'</div>'
    +'<div style="line-height:1.05;"><div style="font:900 28px \'Segoe UI\',Arial;color:'+numcol+';">'+num+'</div><div style="font:800 11px \'Segoe UI\',Arial;letter-spacing:.4px;text-transform:uppercase;color:'+numcol+';opacity:.85;margin-top:2px;">'+label+'</div></div></div>'; }
  function lockCard(emoji,iconbg,num,label,numcol,bg,brd,status){ return '<div style="background:'+bg+';border:1.5px solid '+brd+';border-radius:16px;padding:10px 12px;display:flex;align-items:center;gap:12px;box-shadow:0 2px 6px rgba(20,40,80,.08);">'
    +'<div style="width:50px;height:50px;flex:0 0 auto;border-radius:50%;background:'+iconbg+';display:flex;align-items:center;justify-content:center;font-size:24px;box-shadow:inset 0 2px 3px rgba(255,255,255,.5),0 3px 6px rgba(0,0,0,.22);">'+emoji+'</div>'
    +'<div style="flex:1 1 auto;line-height:1.05;"><div style="font:900 28px \'Segoe UI\',Arial;color:'+numcol+';">'+num+'</div><div style="font:800 11px \'Segoe UI\',Arial;letter-spacing:.4px;text-transform:uppercase;color:'+numcol+';opacity:.85;margin-top:2px;">'+label+'</div></div>'
    +'<button onclick="window.__swCC_route(\''+status+'\')" style="flex:0 0 auto;border:none;cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:1px;background:linear-gradient(180deg,#ffa64d,#f47a1e);color:#fff;border-radius:14px;padding:9px 18px;font:900 12px \'Segoe UI\',Arial;letter-spacing:.4px;text-transform:uppercase;box-shadow:0 4px 0 #c85e10,0 6px 10px rgba(0,0,0,.25),inset 0 2px 2px rgba(255,255,255,.4);text-shadow:0 1px 2px rgba(0,0,0,.3);"><span style="font-size:18px;">🚶</span>ROUTE</button></div>'; }
  function gbtn(onclick,grad,shadow,emoji,lbl,id){ return '<button '+(id?'id="'+id+'" ':'')+'onclick="'+onclick+'" class="sw-gbtn" style="background:'+grad+';box-shadow:'+shadow+';"><span style="font-size:27px;line-height:1;filter:drop-shadow(0 1px 1px rgba(0,0,0,.35));">'+emoji+'</span><span class="sw-glbl">'+lbl+'</span></button>'; }
  var SH='0 5px 0 #14509e,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)';
  var doors=''; for(var d=0; d<6; d++){ doors+='<div style="width:30px;height:'+(38+ (d%3)*14)+'px;background:#fff;border-radius:4px 4px 0 0;"></div>'; }
  ov.innerHTML='<div style="max-width:1120px;margin:0 auto;background:linear-gradient(180deg,#1e4585,#0e2650);border-radius:22px;padding:9px;box-shadow:0 20px 60px rgba(0,0,0,.5);border:1px solid rgba(120,160,220,.4);">'
    +'<div style="background:#eef3f8;border-radius:16px;padding:13px;">'
      +'<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;background:linear-gradient(180deg,#2b5aa8,#123a7a);border-radius:14px;padding:11px 15px;box-shadow:inset 0 2px 4px rgba(255,255,255,.22),0 3px 8px rgba(0,0,0,.3);flex-wrap:wrap;">'
        +'<div style="display:flex;align-items:center;gap:11px;"><div style="width:44px;height:44px;border-radius:50%;background:linear-gradient(180deg,#3a9bf0,#1560c8);display:flex;align-items:center;justify-content:center;font-size:23px;box-shadow:inset 0 2px 3px rgba(255,255,255,.5),0 3px 6px rgba(0,0,0,.3);">⚡</div>'
        +'<div style="font:900 21px \'Segoe UI\',Arial;color:#fff;letter-spacing:.5px;text-shadow:0 2px 4px rgba(0,0,0,.4);">STOREWELL COMMAND CENTER</div></div>'
        +'<div style="font:800 12px \'Segoe UI\',Arial;color:#cfe0ff;letter-spacing:.3px;">👆 TAP ROUTE ON A LOCK CARD · SAVE BELOW</div></div>'
      +'<div style="display:flex;gap:9px;align-items:stretch;flex-wrap:wrap;margin-top:11px;">'
        +gbtn("window.__swCC_close();var a=window.__swApp;a&&a._goHome&&a._goHome();","linear-gradient(180deg,#57b0f7,#1f6fd6)",SH,"🏠","HOME")
        +gbtn("window.__swCC_close();var a=window.__swApp;a&&a.setMode&&a.setMode('walk');","linear-gradient(180deg,#f7be4e,#e58f1c)","0 5px 0 #b96e0f,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","🚶","WALK")
        +gbtn("window.__swCC_close();var a=window.__swApp;a&&a.setMode&&a.setMode('orbit');","linear-gradient(180deg,#b45ee0,#8a2fc0)","0 5px 0 #661f95,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","🗺️","OVERVIEW")
        +gbtn("window.__swCC_close();var a=window.__swApp;a&&a.setState&&a.setState({showSearch:true});","linear-gradient(180deg,#63d15f,#2fa02f)","0 5px 0 #1f7a22,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","🔍","FIND UNIT")
        +gbtn("if(window.__swTestNotif)window.__swTestNotif();","linear-gradient(180deg,#38c7a0,#1a9478)","0 5px 0 #0f6e58,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","📡","TEST NOTIF","sw-cc-testnotif")
        +gbtn("if(window.__swRounds)window.__swRounds();","linear-gradient(180deg,#e05757,#b91c1c)","0 5px 0 #7f1212,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","📋","ROUNDS")
        +gbtn("if(window.__swSoundToggle)window.__swSoundToggle();","linear-gradient(180deg,#63d15f,#2fa02f)","0 5px 0 #1f7a22,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","🔊","SOUND ON","sw-cc-sound")
      +'</div>'
      +'<div style="position:relative;overflow:hidden;margin-top:12px;background:linear-gradient(180deg,#7b5fe0,#5a2fc0);border-radius:16px;padding:20px;text-align:center;box-shadow:inset 0 2px 6px rgba(255,255,255,.22),0 4px 12px rgba(0,0,0,.25);">'
        +'<div style="position:absolute;right:14px;bottom:0;display:flex;gap:7px;align-items:flex-end;opacity:.16;">'+doors+'</div>'
        +'<div style="position:relative;font:900 50px \'Segoe UI\',Arial;color:#fff;line-height:1;text-shadow:0 3px 6px rgba(0,0,0,.3);">'+total+'</div>'
        +'<div style="position:relative;font:800 14px \'Segoe UI\',Arial;color:#e8ddff;letter-spacing:1px;margin-top:4px;">TOTAL UNITS</div></div>'
      +'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:12px;">'
        +statCard('⭐','linear-gradient(180deg,#5aa0ea,#2f74c8)',g('blue'),'Reserved','#1f6fd6','#e8effc','#c5d8f5')
        +statCard('🔓','linear-gradient(180deg,#ffe58f,#e0b43a)',g('yellow'),'No Lock','#a16207','#fefce8','#fde68a')
        +statCard('✅','linear-gradient(180deg,#b45ee0,#8a2fc0)',g('purple'),'Ready','#8a2fc0','#f2e6fb','#e0c8f2')
        +statCard('🏬','linear-gradient(180deg,#5fce5a,#2fa02f)',g('green'),'Rented','#128a3f','#e4f6ea','#bfe6cc')
        +statCard('✖️','linear-gradient(180deg,#9aa6b2,#6b7280)',g('black'),'Out of Svc','#64748b','#eef1f4','#d7dee6')
      +'</div>'
      +'<div style="margin-top:15px;font:900 13px \'Segoe UI\',Arial;color:#0e2650;letter-spacing:.5px;">🔀 ROUTES — TAP TO BUILD THE BEST PATH</div>'
      +'<div style="display:flex;flex-direction:column;gap:9px;margin-top:8px;">'
        +lockCard('🔒','linear-gradient(180deg,#ef4d4d,#cc2020)',g('flashred'),'Lock It','#e11d1d','#fde6e6','#f6c9c9','flashred')
        +lockCard('🔓','linear-gradient(180deg,#5fce5a,#2fa02f)',g('flashgreen'),'Lock Off','#128a3f','#e4f6ea','#bfe6cc','flashgreen')
        +lockCard('🔒','linear-gradient(180deg,#ef4d4d,#cc2020)',g('red'),'Locked Out','#e11d1d','#fde6e6','#f6c9c9','red')
      +'</div>'
      +'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:9px;margin-top:14px;">'
      +gbtn("window.__swReverseWalk()","linear-gradient(180deg,#f97b3c,#d4511a)","0 5px 0 #a33610,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","🔃","REVERSE")
      +gbtn("window.__swCC_close();if(window.__swGear)window.__swGear();","linear-gradient(180deg,#6aa6e6,#2f74c8)","0 5px 0 #1f5596,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","⚙️","GEAR")
      +gbtn("window.__swCC_close();if(window._swShowWardrobe)window._swShowWardrobe();","linear-gradient(180deg,#b45ee0,#7a2db0)","0 5px 0 #5f2295,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","👔","CHARACTER")
      +gbtn("if(window.__swBellTap)window.__swBellTap();","linear-gradient(180deg,#f2a33c,#d9791a)","0 5px 0 #a85712,0 8px 14px rgba(0,0,0,.32),inset 0 2px 3px rgba(255,255,255,.55)","🔔","ALERTS","sw-cc-bell")
      +'</div>'
      +'<button onclick="window.__swCC_save()" style="width:100%;margin-top:10px;border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:10px;background:linear-gradient(180deg,#3a9bf0,#1560c8);color:#fff;font:900 18px \'Segoe UI\',Arial;letter-spacing:.5px;text-transform:uppercase;border-radius:16px;padding:15px;box-shadow:0 6px 0 #0f4aa0,0 10px 18px rgba(0,0,0,.3),inset 0 2px 4px rgba(255,255,255,.5);text-shadow:0 1px 3px rgba(0,0,0,.35);"><span style="font-size:21px;">💾</span> SAVE &amp; REPORT</button>'
    +'</div></div>';
  try{ if(window.__swBellRefresh) window.__swBellRefresh(); }catch(e){}
  try{ if(window.__swSoundRefresh) window.__swSoundRefresh(); }catch(e){}
};
window.__swCommandCenter=async function(){
  const app=window.__swApp;
  // Command Center requires login
  if(app&&app.state&&app.state.editMode){
    if(window.__swGoCommand) window.__swGoCommand();
    return;
  }
  if(window.__swLoginGate){
    const sc=app;
    await window.__swLoginGate(sc);
    // After login, go into the command room (controls open on demand via the 📋 button)
    setTimeout(()=>{ if(window.__swGoCommand) window.__swGoCommand(); }, 150);
  }
};




window.__swShowHelp=function(){
  if(document.getElementById('sw-help-modal')) return;
  const isMobile=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

  // Inject style once
  if(!document.getElementById('sw-help-style')){
    const s=document.createElement('style');
    s.id='sw-help-style';
    s.textContent=`
      #sw-help-modal{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9500;display:flex;align-items:center;justify-content:center;padding:16px;}
      @keyframes sw-popin{from{transform:scale(.92);opacity:0}to{transform:scale(1);opacity:1}}
      .sw-help-box{background:#0f1923;border:1px solid #1e3a5f;border-radius:20px;width:100%;max-width:480px;overflow:hidden;animation:sw-popin .2s ease;box-shadow:0 24px 64px rgba(0,0,0,.8);font-family:'Segoe UI',Arial;}
      .sw-help-header{background:linear-gradient(135deg,#0d2d4a,#0a1e30);padding:24px 24px 20px;text-align:center;border-bottom:1px solid #1e3a5f;}
      .sw-control-row{display:flex;align-items:center;gap:14px;padding:11px 0;border-bottom:1px solid #0d1f35;}
      .sw-control-row:last-child{border-bottom:none;}
      .sw-key{background:#1a3050;border:1px solid #2a4a6a;color:#7dd3fc;font:700 11px monospace;padding:4px 9px;border-radius:6px;white-space:nowrap;flex-shrink:0;}
      .sw-ctrl-desc{color:#94a3b8;font-size:13px;}
    `;
    document.head.appendChild(s);
  }

  const desktopControls=[
    {key:'↑ / W',desc:'Move forward'},
    {key:'↓ / S',desc:'Move backward'},
    {key:'← / →',desc:'Turn left / right'},
    {key:'Mouse drag',desc:'Look around'},
    {key:'E',desc:'Enter car, bird, or UFO when nearby'},
    {key:'Click lock',desc:'View or change lock status (staff)'},
    {key:'Click door',desc:'Open / close a door'},
    {key:'🏠 Home',desc:'Return to front gate'},
    {key:'🔭 Orbit',desc:'Switch to overhead view'},
  ];
  const mobileControls=[
    {key:'Joystick',desc:'Move around'},
    {key:'Drag screen',desc:'Look around'},
    {key:'Tap car/bird/UFO',desc:'Ride that vehicle'},
    {key:'Tap a lock',desc:'View or change status (staff)'},
    {key:'Tap a door',desc:'Open / close'},
    {key:'🏠 Home',desc:'Return to front gate'},
  ];
  const controls=isMobile?mobileControls:desktopControls;

  const modal=document.createElement('div');
  modal.id='sw-help-modal';
  modal.innerHTML=`<div class="sw-help-box">
    <div class="sw-help-header">
      <div style="font-size:32px;margin-bottom:8px;">🏪</div>
      <div style="color:#e2e8f0;font-size:20px;font-weight:800;margin-bottom:4px;">Welcome to StoreWell</div>
      <div style="color:#4a7fa0;font-size:13px;">Your 3D storage facility</div>
    </div>
    <div style="padding:20px 24px;">
      <div style="color:#7dd3fc;font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:1px;margin-bottom:12px;">${isMobile?'📱 Mobile':'⌨️ Desktop'} Controls</div>
      <div>
        ${controls.map(c=>`<div class="sw-control-row"><span class="sw-key">${c.key}</span><span class="sw-ctrl-desc">${c.desc}</span></div>`).join('')}
      </div>
      <div style="margin-top:16px;background:#0d1f35;border:1px solid #1e3a5f;border-radius:12px;padding:12px 14px;">
        <div style="color:#f59e0b;font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.5px;margin-bottom:10px;">🔒 Lock Colors</div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;align-items:center;gap:10px;"><div style="width:12px;height:12px;border-radius:50%;background:#1f9d4d;flex-shrink:0;"></div><span style="color:#94a3b8;font-size:12px;"><b style="color:#e2e8f0;">Green</b> — Rented, good standing</span></div>
          <div style="display:flex;align-items:center;gap:10px;"><div style="width:12px;height:12px;border-radius:50%;background:#cc2b2b;flex-shrink:0;"></div><span style="color:#94a3b8;font-size:12px;"><b style="color:#e2e8f0;">Red</b> — Locked out, late on payments</span></div>
          <div style="display:flex;align-items:center;gap:10px;"><div style="width:12px;height:12px;border-radius:50%;background:#cc2b2b;border:2px dashed #ff6666;flex-shrink:0;animation:pulse 1s infinite;"></div><span style="color:#94a3b8;font-size:12px;"><b style="color:#ff6666;">Flashing Red</b> — Action needed: lock this unit</span></div>
          <div style="display:flex;align-items:center;gap:10px;"><div style="width:12px;height:12px;border-radius:50%;background:#1f9d4d;border:2px dashed #66ff99;flex-shrink:0;animation:pulse 1s infinite;"></div><span style="color:#94a3b8;font-size:12px;"><b style="color:#66ff99;">Flashing Green</b> — Action needed: remove lock</span></div>
          <div style="display:flex;align-items:center;gap:10px;"><div style="width:12px;height:12px;border-radius:50%;background:#2a6fdb;flex-shrink:0;"></div><span style="color:#94a3b8;font-size:12px;"><b style="color:#e2e8f0;">Blue</b> — Reserved</span></div>
          <div style="display:flex;align-items:center;gap:10px;"><div style="width:12px;height:12px;border-radius:50%;background:#181818;border:1px solid #444;flex-shrink:0;"></div><span style="color:#94a3b8;font-size:12px;"><b style="color:#e2e8f0;">Black</b> — Temporary out of service</span></div>
        </div>
      </div>
      <button id="sw-help-close" style="margin-top:18px;width:100%;border:none;cursor:pointer;background:linear-gradient(135deg,#00b4ff,#0066cc);color:#fff;font:700 15px 'Segoe UI';padding:13px;border-radius:12px;box-shadow:0 4px 16px rgba(0,140,255,.35);">Let's Go! 🚀</button>
      <div style="text-align:center;margin-top:10px;color:#2a4a6a;font-size:11px;">Tap <b style="color:#4a7fa0;">ℹ️ How to Navigate</b> anytime to review</div>
    </div>
  </div>`;
  document.body.appendChild(modal);
  document.getElementById('sw-help-close').onclick=()=>{
    modal.remove();
    try{ localStorage.setItem('sw_help_seen','1'); }catch(e){}
  };
  modal.addEventListener('click',e=>{ if(e.target===modal){ modal.remove(); try{localStorage.setItem('sw_help_seen','1');}catch(e){} } });
};

// Auto-show disabled — help popup removed from auto-display



window.__swSaveReport=function(){
  const autoSend=arguments[0]?.auto!==false;
  const app=window.__swApp;if(!window.__swCheckLogin?.())return;
  // Repeated taps reuse the same request, including while contacts load.
  if(app._reportRun?.loading||app._reportRun?.sending){
    if(!app._reportRun.overlay.isConnected)document.body.append(app._reportRun.overlay);
    return app._reportRun.overlay;
  }
  const who=app.state.staffName||'Staff',receiptKey='sw_report_accepted:'+who,outboxKey='sw_report_outbox:'+who,lastKey='sw_last_report_result:'+who;
  let savedReceipts=[],outbox=[],lastResult;
  try{savedReceipts=JSON.parse(localStorage.getItem(receiptKey)||'[]');outbox=JSON.parse(localStorage.getItem(outboxKey)||'[]');lastResult=JSON.parse(localStorage.getItem(lastKey)||'null');}catch{}
  if(app._reportOutboxWho===who&&Array.isArray(app._reportOutbox))outbox=app._reportOutbox;
  if(app._reportAcceptedWho!==who){app._reportAccepted=new Set(Array.isArray(savedReceipts)?savedReceipts:[]);app._reportAcceptedWho=who;}
  const rowId=r=>r.eventId||JSON.stringify([r.t,r.label,r.from,r.to,r.who]);
  const current=app.state.sessionLog||[],outboxIds=new Set((Array.isArray(outbox)?outbox:[]).map(rowId));
  const pending=current.filter(r=>outboxIds.has(rowId(r)));
  const log=pending.length?pending:[...current],checked={},accepted=app._reportAccepted;
  const signature=JSON.stringify(log.map(r=>[r.t,r.label,r.from,r.to]));
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const noticeScale=autoSend?Math.max(1,Math.min(2,parseFloat(document.getElementById('sw-tablet')?.style.getPropertyValue('--ui'))||1)):1;
  const footerRect=document.querySelector('#sw-tablet .tablet-bottom')?.getBoundingClientRect();
  const noticeBottom=Math.max(88*noticeScale,footerRect?.height>0?window.innerHeight-footerRect.top+12:0);
  const central=t=>new Date(t).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' CT';
  document.getElementById('sw-save-report-modal')?.remove();
  const overlay=document.createElement('section');overlay.id='sw-save-report-modal';overlay.setAttribute('role',autoSend?'status':'dialog');overlay.setAttribute('aria-label','Report delivery');
  overlay.style.cssText=autoSend?'position:fixed;left:50%;bottom:max('+Math.round(noticeBottom)+'px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100001;width:min('+Math.round(540*noticeScale)+'px,calc(100vw - 28px));max-height:65dvh;overflow:auto;background:#fff;border:2px solid #0b63ce;border-radius:14px;padding:16px;box-sizing:border-box;box-shadow:0 8px 32px #0005;font:17px/1.4 Arial;color:#0b2233;color-scheme:light;':'position:fixed;inset:0;z-index:9999;background:#010910d9;display:grid;place-items:center;padding:12px;font:17px/1.35 Arial;color:#0b2233;color-scheme:light;';
  overlay.innerHTML='<div style="'+(autoSend?'zoom:'+noticeScale+';':'width:100%;max-width:560px;max-height:92dvh;overflow:auto;background:#fff;border:2px solid #0b63ce;border-radius:16px;padding:20px;')+'"><header style="display:flex;gap:12px;align-items:center;"><h2 style="flex:1;font-size:20px;margin:0;">Report delivery</h2><button id="sw-sr-close" aria-label="Dismiss report status">×</button></header><div'+(autoSend?' hidden':'')+'><p>'+log.length+' unsent changes</p>'+log.map(r=>'<p style="padding:9px 0;margin:0;border-bottom:1px solid #b9c7d2;font-size:18px"><b>'+esc(r.label)+'</b> · '+esc(r.from)+' → '+esc(r.to)+'</p>').join('')+'</div><p id="sw-sr-loading">'+(log.length?'Sending '+log.length+' change'+(log.length===1?'':'s')+' to your saved recipients…':'No unsent changes on this device.')+'</p><div id="sw-sr-contacts"'+(autoSend?' hidden':'')+'></div><p id="sw-sr-status" role="status" style="line-height:1.4;font-size:17px;font-weight:700;color:#8a4b00"></p><footer><button id="sw-sr-send"'+(autoSend?' hidden':'')+' disabled>Send report</button></footer></div>';
  document.body.append(overlay);overlay.querySelectorAll('button').forEach(b=>b.style.cssText='min-height:44px;padding:10px 14px;background:#0b63ce;border:0;color:white;border-radius:9px;font:700 17px Arial;cursor:pointer;');
  const status=overlay.querySelector('#sw-sr-status'),send=overlay.querySelector('#sw-sr-send'),loading=overlay.querySelector('#sw-sr-loading');
  const run=app._reportRun={overlay,loading:!!log.length,sending:false};
  const finish=()=>{const sentIds=new Set(log.map(rowId)),remaining=(app.state.sessionLog||[]).filter(r=>!sentIds.has(rowId(r)));app._rememberReportLog?.(remaining,who);app.setState({sessionLog:remaining});app._reportOutbox=[];app._reportOutboxWho=who;for(const id of accepted)if(id.startsWith(signature+'|'))accepted.delete(id);try{localStorage.setItem(receiptKey,JSON.stringify([...accepted]));localStorage.removeItem(outboxKey);}catch{}};
  // Dismissing this notice never clears an unsent report.
  overlay.querySelector('#sw-sr-close').onclick=()=>overlay.remove();
  if(!log.length){
    if(lastResult?.at&&Array.isArray(lastResult.accepted))status.textContent='Last report accepted '+central(lastResult.at)+': '+lastResult.accepted.join(', ')+'. Recipient receipt is not confirmed.';
    else status.textContent='This does not confirm an earlier report was sent. Check History for saved changes and email activity.';
    return overlay;
  }
  let staff=[];
  _loadStaffConfig().then(cfg=>{
    staff=['Kevin','Mike','Brad'].map(name=>({name,...(cfg?.[name]||{}),pref:cfg?.[name]?.pref||'email'}));
    const target=overlay.querySelector('#sw-sr-contacts');
    for(const c of staff){const required=c.name==='Brad';checked[c.name]=required||c.pref!=='none';const row=document.createElement('label');row.style.cssText='display:flex;align-items:center;gap:12px;padding:10px 0';const box=document.createElement('input');box.type='checkbox';box.checked=checked[c.name];box.disabled=required||c.pref==='none';box.onchange=()=>checked[c.name]=box.checked;const label=required?(['text','push','both'].includes(c.pref)?'Email + push':'Email'):({email:'Email',text:'Push notifications',push:'Push notifications',both:'Email + push',none:'Disabled in team settings'}[c.pref]||'Email');row.append(box,document.createTextNode(c.name+' · '+label));target.append(row);}
    run.loading=false;send.disabled=false;
    if(autoSend)send.click();else loading.textContent='Brad receives an email with every report.';
  }).catch(e=>{run.loading=false;loading.textContent='Report not sent. '+e.message+'. Your changes are kept.';send.hidden=false;send.disabled=false;send.textContent='Retry';send.onclick=()=>window.__swSaveReport({auto:autoSend});});
  send.onclick=async()=>{
    if(run.sending)return;
    const targets=staff.filter(c=>c.name==='Brad'||checked[c.name]);if(!targets.length){status.textContent='Select a recipient.';return;}
    run.sending=true;send.disabled=true;send.hidden=autoSend;send.textContent='Sending…';
    app._reportOutbox=[...log];app._reportOutboxWho=who;
    try{localStorage.setItem(outboxKey,JSON.stringify(log));}catch{}
    const ts=new Date().toLocaleString('en-US',{timeZone:'America/Chicago'})+' CT';
    const body='StoreWell report · '+ts+' · '+who+'\n\n'+log.map(r=>r.label+': '+r.from+' → '+r.to).join('\n');
    const failures=[],successes=[],jobs=[];
    for(const c of targets){
      const channels=c.pref==='both'?['email','push']:['text','push'].includes(c.pref)?['push']:['email'];
      if(c.name==='Brad'&&!channels.includes('email'))channels.unshift('email');
      for(const channel of channels)jobs.push((async()=>{
        const id=signature+'|'+c.name+'|'+channel;
        if(accepted.has(id)){successes.push(c.name+' '+channel);return;}
        try{
          if(channel==='email'){
            if(!c.email)throw new Error('no email address in team settings');
            await _sendEmail(c.email,c.name,who,body);
          }else{
            if(!window.__swNotifyReport)throw new Error('push service is still loading');
            const result=await window.__swNotifyReport(body.slice(0,1600),[c.name]);
            if(!result.sent)throw new Error('no device has report alerts enabled');
          }
          accepted.add(id);try{localStorage.setItem(receiptKey,JSON.stringify([...accepted]));}catch{}successes.push(c.name+' '+channel);
        }catch(e){failures.push(c.name+' '+channel+': '+e.message);}
      })());
    }
    await Promise.all(jobs);successes.sort((a,b)=>(a==='Brad email'?0:1)-(b==='Brad email'?0:1));run.sending=false;loading.textContent='';
    if(failures.length){status.textContent=(successes.length?'Accepted: '+successes.join(', ')+'. ':'')+'Still pending: '+failures.join('; ')+'. Your report is kept. Retry sends only pending recipients.';send.hidden=false;send.disabled=false;send.textContent='Retry pending';}
    else{
      finish();if(window._swAuth?.currentUser&&window._swPush)window._swPush(window._swRef(window._swDB,'staffReports'),{name:who,changes:log,ts:Date.now()}).catch(()=>{});
      const result={at:Date.now(),accepted:successes,changes:log.length};try{localStorage.setItem(lastKey,JSON.stringify(result));}catch{}
      status.style.color='#0b6b32';status.textContent='✓ Sent: '+successes.join(', ')+'. Receipt not confirmed.';send.hidden=true;
      const remaining=app.state.sessionLog?.length||0;if(remaining)loading.textContent=remaining+' newer change'+(remaining===1?' is':'s are')+' still unsent. Tap Send report when ready.';
    }
  };
  return overlay;
};

// Joystick repositioning — re-binds every time sc-if recreates the element
(function(){
  var dragging=false, startX, startY, origLeft, origBottom;

  function getXY(e){
    if(e.touches&&e.touches[0]) return {x:e.touches[0].clientX, y:e.touches[0].clientY};
    return {x:e.clientX, y:e.clientY};
  }

  function onMove(e){
    if(!dragging) return;
    e.preventDefault();
    var p=getXY(e);
    var wrap=document.getElementById('sw-joy-wrap'); if(!wrap) return;
    var newLeft=Math.max(0,Math.min(window.innerWidth-150, origLeft+(p.x-startX)));
    var newBottom=Math.max(0,Math.min(window.innerHeight-150, origBottom-(p.y-startY)));
    wrap.style.left=newLeft+'px'; wrap.style.bottom=newBottom+'px';
  }

  function onEnd(){
    if(!dragging) return;
    dragging=false;
    var wrap=document.getElementById('sw-joy-wrap');
    if(wrap) try{ localStorage.setItem('sw_joy_pos',JSON.stringify({left:wrap.style.left,bottom:wrap.style.bottom})); }catch(e){}
  }

  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onEnd);
  document.addEventListener('touchmove', onMove, {passive:false});
  document.addEventListener('touchend', onEnd);

  function bindHandle(wrap){
    if(!wrap||wrap._dragBound) return;
    var handle=document.getElementById('sw-joy-handle');
    if(!handle) return;
    wrap._dragBound=true;

    // Restore saved position
    try{
      var pos=JSON.parse(localStorage.getItem('sw_joy_pos')||'null');
      if(pos&&pos.left&&pos.bottom){ wrap.style.left=pos.left; wrap.style.bottom=pos.bottom; wrap.style.right=''; wrap.style.top=''; }
      else if(pos&&pos.right&&pos.bottom){ wrap.style.right=pos.right; wrap.style.bottom=pos.bottom; wrap.style.left=''; wrap.style.top=''; }
    }catch(e){}

    function startDrag(e){
      e.stopPropagation(); e.preventDefault();
      dragging=true;
      var p=getXY(e);
      startX=p.x; startY=p.y;
      var rect=wrap.getBoundingClientRect();
      origLeft=rect.left; origBottom=window.innerHeight-rect.bottom;
      wrap.style.right=''; wrap.style.top='';
      wrap.style.left=origLeft+'px'; wrap.style.bottom=origBottom+'px';
    }
    handle.addEventListener('pointerdown', startDrag);
    handle.addEventListener('touchstart', startDrag, {passive:false});
  }

  // Bind now if already in DOM
  bindHandle(document.getElementById('sw-joy-wrap'));

  // Re-bind every time sc-if creates a new element
  new MutationObserver(function(){
    bindHandle(document.getElementById('sw-joy-wrap'));
  }).observe(document.body, {childList:true, subtree:true});
})();


window.__swLockPicker=function(label){
  const existing=document.getElementById('sw-lock-pop');
  if(existing) existing.remove();
  const app=window.__swApp;
  if(!app||!app.state||!app.state.staffName){ var _nt2=document.createElement('div');_nt2.style.cssText='position:fixed;top:70px;left:50%;transform:translateX(-50%);background:#1f2a37;color:#fff;font-size:14px;font-weight:900;padding:12px 24px;border-radius:32px;box-shadow:0 6px 28px rgba(0,0,0,.45);z-index:999999;pointer-events:none;white-space:nowrap;';_nt2.textContent='🔒 Log in first to change lock status';document.body.appendChild(_nt2);setTimeout(()=>_nt2.remove(),2500);if(app&&app.setState)app.setState({showLogin:true});return; }
  const statuses=[
    {st:'green',  col:'#1f9d4d', label:'Rented'},
    {st:'red',    col:'#cc2b2b', label:'Late'},
    {st:'flashred', col:'#ff4400', label:'Lock It'},
    {st:'flashgreen',col:'#00cc44',label:'Lock Off'},
    {st:'blue',   col:'#2a6fdb', label:'Reserved'},
    {st:'yellow', col:'#ffdc77', label:'Rented · No Lock'},
    {st:'black',  col:'#333333', label:'Not rentable'},
  ];
  const cur=app&&app._statusOf?app._statusOf(label):'green';

  const pop=document.createElement('div');
  pop.id='sw-lock-pop';
  pop.style.cssText='position:fixed;bottom:30px;left:50%;transform:translateX(-50%);z-index:9999;background:rgba(255,255,255,.97);border-radius:20px;padding:12px 16px;box-shadow:0 8px 40px rgba(0,0,0,.35);font-family:Segoe UI,Arial;display:flex;flex-direction:column;align-items:center;gap:10px;border:2px solid #eee;';

  pop.innerHTML=`
    <div style="font-weight:800;font-size:13px;color:#1f2a33;letter-spacing:.3px;">Unit ${label}</div>
    <div style="display:flex;gap:10px;align-items:center;">
      ${statuses.map(s=>`
        <div onclick="window.__swApplyLock('${label}','${s.st}')" title="${s.label}" style="cursor:pointer;display:flex;flex-direction:column;align-items:center;gap:4px;padding:4px;">
          <div style="width:36px;height:36px;border-radius:50%;background:${s.col};box-shadow:0 3px 10px ${s.col}88;border:${s.st===cur?'3px solid #1f2a33':'3px solid transparent'};transition:transform .15s;${s.st==='flashred'?'animation:sw-flash-red .5s infinite;':s.st==='flashgreen'?'animation:sw-flash-green .5s infinite;':''}" onmouseover="this.style.transform='scale(1.2)'" onmouseout="this.style.transform='scale(1)'"></div>
          <div style="font-size:9px;font-weight:700;color:#666;text-align:center;">${s.label}</div>
        </div>`).join('')}
    </div>
    <label style="display:flex;align-items:center;gap:7px;cursor:pointer;font-size:11.5px;font-weight:700;color:#1f7a3d;background:#eafff1;border:1px solid #c7f0d6;border-radius:10px;padding:6px 12px;">📋 <input type="checkbox" id="sw-ready-cb" style="width:15px;height:15px;accent-color:#00b341;cursor:pointer;"/> Application inside &middot; ready to rent</label>
    <button onclick="document.getElementById('sw-lock-pop')?.remove()" style="border:none;background:#f0f0f0;color:#888;font:600 11px Segoe UI;padding:4px 14px;border-radius:10px;cursor:pointer;">Cancel</button>
  `;
  document.body.appendChild(pop);
  // "Application inside / ready to rent" checkbox — load current value + save on toggle
  try{ const _rk=(label||'').replace(/[-\s]/g,'').toUpperCase();
    fetch('https://storewell-3d-default-rtdb.firebaseio.com/lockReady/'+_rk+'.json').then(r=>r.json()).then(v=>{ const cb=document.getElementById('sw-ready-cb'); if(cb) cb.checked=!!(v&&v.ready); }).catch(()=>{});
    setTimeout(()=>{ const cb=document.getElementById('sw-ready-cb'); if(cb) cb.onchange=()=>{ const by=(window.__swApp&&window.__swApp.state&&window.__swApp.state.staffName)||'Staff'; const val=cb.checked?{ready:true,by,t:Date.now()}:null; if(window._swSet&&window._swRef&&window._swDB){ window._swSet(window._swRef(window._swDB,'lockReady/'+_rk),val).catch(()=>{}); } else { fetch('https://storewell-3d-default-rtdb.firebaseio.com/lockReady/'+_rk+'.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(val)}).catch(()=>{}); } }; },200);
  }catch(e){}
  // If this unit has an out-of-service note, show it at the top
  try{ const _k=(label||'').replace(/[-\s]/g,'').toUpperCase();
    fetch('https://storewell-3d-default-rtdb.firebaseio.com/lockNotes/'+_k+'.json').then(r=>r.json()).then(n=>{
      if(n&&n.note){ const pop2=document.getElementById('sw-lock-pop'); if(!pop2) return;
        const d=document.createElement('div'); d.style.cssText='font-size:11px;color:#8a5a00;background:#fff7e6;border:1px solid #ffe2a8;border-radius:9px;padding:5px 10px;max-width:250px;text-align:center;font-weight:600;';
        d.textContent='📝 '+n.note; pop2.insertBefore(d, pop2.children[1]||null);
      }
    }).catch(()=>{});
  }catch(e){}
  setTimeout(()=>{ const p=document.getElementById('sw-lock-pop'); if(p) p.remove(); },12000);
};

// Ask for a reason when a unit is marked Out of Service / N/A
window.__swAskReason=function(label){
  const k=(label||'').replace(/[-\s]/g,'').toUpperCase();
  const base='https://storewell-3d-default-rtdb.firebaseio.com';
  document.getElementById('sw-reason-modal')?.remove();
  const ov=document.createElement('div');
  ov.id='sw-reason-modal';
  ov.style.cssText='position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10001;display:flex;align-items:center;justify-content:center;font-family:Segoe UI,Arial;padding:16px;';
  ov.innerHTML=`<div style="background:#fff;border-radius:18px;max-width:360px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.4);overflow:hidden;">
    <div style="background:linear-gradient(135deg,#8893a0,#5b6b7d);padding:16px 18px;"><div style="color:#fff;font-weight:800;font-size:16px;">⚪ Unit ${label} — Not rentable</div><div style="color:#fff;opacity:.92;font-size:12px;margin-top:2px;">Add a reason (why it's not rentable)</div></div>
    <div style="padding:16px 18px;">
      <textarea id="sw-reason-txt" placeholder="e.g. broken latch, water damage, held for repair..." style="width:100%;box-sizing:border-box;min-height:84px;border:1.5px solid #dbe4ef;border-radius:10px;padding:10px 12px;font-size:14px;font-family:inherit;color:#1f2a37;outline:none;resize:vertical;"></textarea>
      <div style="display:flex;gap:8px;margin-top:12px;">
        <button id="sw-reason-save" style="flex:1;border:none;cursor:pointer;background:linear-gradient(135deg,#00b4ff,#0066cc);color:#fff;font:700 14px Segoe UI;padding:11px;border-radius:10px;">💾 Save reason</button>
        <button id="sw-reason-skip" style="border:1.5px solid #e3eaf3;cursor:pointer;background:#f4f7fb;color:#5b6b7d;font:600 13px Segoe UI;padding:11px 16px;border-radius:10px;">Skip</button>
      </div>
    </div></div>`;
  document.body.appendChild(ov);
  fetch(base+'/lockNotes/'+k+'.json').then(r=>r.json()).then(n=>{ if(n&&n.note){ const t=document.getElementById('sw-reason-txt'); if(t&&!t.value) t.value=n.note; } }).catch(()=>{});
  const close=()=>ov.remove();
  document.getElementById('sw-reason-skip').onclick=close;
  document.getElementById('sw-reason-save').onclick=()=>{
    const note=(document.getElementById('sw-reason-txt').value||'').trim();
    const by=(window.__swApp&&window.__swApp.state&&window.__swApp.state.staffName)||'Staff';
    const _noteVal=note?{note,by,t:Date.now()}:null; if(window._swSet&&window._swRef&&window._swDB){ window._swSet(window._swRef(window._swDB,'lockNotes/'+k),_noteVal).catch(()=>{}); } else { fetch(base+'/lockNotes/'+k+'.json',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(_noteVal)}).catch(()=>{}); }
    close();
  };
  setTimeout(()=>{const t=document.getElementById('sw-reason-txt'); if(t) t.focus();},120);
};

window.__swApplyLock=function(label,st){
  const app=window.__swApp;
  if(app&&app.setStatus) app.setStatus(label,st);
  document.getElementById('sw-lock-pop')?.remove();
  // When marking Out of Service / N/A, ask for a reason
  if(st==='black'){ setTimeout(()=>{ try{ window.__swAskReason(label); }catch(e){} },350); }
  else { // clearing N/A -> remove any old note
    try{ const _k=(label||'').replace(/[-\s]/g,'').toUpperCase(); if(window._swRemove&&window._swRef&&window._swDB){ window._swRemove(window._swRef(window._swDB,'lockNotes/'+_k)).catch(()=>{}); } else { fetch('https://storewell-3d-default-rtdb.firebaseio.com/lockNotes/'+_k+'.json',{method:'DELETE'}).catch(()=>{}); } }catch(e){}
  }
  // Flash confirmation
  const colors={green:'#1f9d4d',red:'#cc2b2b',flashred:'#ff4400',flashgreen:'#00cc44',purple:'#9b30d1',blue:'#2a6fdb',yellow:'#ffdc77',black:'#333'};
  const names={green:'Rented ✓',red:'Late ✓',flashred:'Lock It ✓',flashgreen:'Lock Off ✓',blue:'Reserved ✓',yellow:'Rented · No Lock ✓',black:'Not rentable ✓'};
  const col=colors[st]||'#1f9d4d';
  const f=document.createElement('div');
  f.style.cssText=`position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) scale(1);background:${col};color:#fff;font:800 18px Segoe UI;padding:12px 28px;border-radius:30px;z-index:10000;pointer-events:none;box-shadow:0 8px 32px ${col}88;transition:all .5s;`;
  f.textContent=names[st]||st;
  document.body.appendChild(f);
  setTimeout(()=>{ f.style.transform='translate(-50%,-80%) scale(1.15)'; f.style.opacity='0'; },600);
  setTimeout(()=>f.remove(),1100);
  // Refresh command center inventory if open
  setTimeout(()=>{ const inv=document.getElementById('sw-inv-list'); if(inv&&window.__swApp){const rows=[];const sc={blue:'#00aaff',red:'#ff1111',green:'#00ff44',white:'#ffffff',black:'#aaaaaa',yellow:'#ffee00',flashred:'#ff0000',flashgreen:'#00ff44',purple:'#9b30d1'};Object.keys(window.__swApp._locks||{}).sort().forEach(k=>{const rec=window.__swApp._locks[k];const s=window.__swApp._statusOf?window.__swApp._statusOf(rec.label):'green';const c=sc[s]||'#1f9d4d';const cid3='swc-'+rec.label.replace(/[^a-z0-9]/gi,'');rows.push(`<div onclick="window.__swCycleNext('${rec.label}')" oncontextmenu="event.preventDefault();window.__swApp&&window.__swApp.locate&&window.__swApp.locate('${rec.label}'.replace(/[-\\s]/g,'').toUpperCase());window.__swApp&&window.__swApp.setState&&window.__swApp.setState({showSearch:false});" title="Left-click: change status | Right-click: find on map" style="cursor:pointer;padding:4px 2px;user-select:none;transition:transform .15s;" onmouseover="this.style.transform='scale(1.12)'" onmouseout="this.style.transform='scale(1)'"><div id="${cid3}" style="width:46px;height:46px;border-radius:50%;background:${c};box-shadow:0 4px 12px ${c}99;display:flex;align-items:center;justify-content:center;"><span style="color:#000;font-size:11px;font-weight:900;font-family:'Arial Black',Impact,sans-serif;text-align:center;line-height:1.1;padding:2px;overflow:hidden;word-break:break-all;">${rec.label}</span></div></div>`);});inv.innerHTML='<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;">'+rows.join('')+'</div>';} },200);
};

// Keep __swCycleStatus as alias for backward compat
window.__swCycleStatus=function(label){ window.__swCycleNext(label); };

// Dropdown menu on click — pick any status directly
window.__swCycleNext=function(label,srcEvent){
  if(window.__swOpenUnitMenu?.(label))return;
  document.getElementById('sw-drop-menu')?.remove();
  const app=window.__swApp; if(!app) return;
  if(!app.state||!app.state.staffName){ var _nt=document.createElement('div');_nt.style.cssText='position:fixed;top:70px;left:50%;transform:translateX(-50%);background:#1f2a37;color:#fff;font-size:14px;font-weight:900;padding:12px 24px;border-radius:32px;box-shadow:0 6px 28px rgba(0,0,0,.45);z-index:999999;pointer-events:none;white-space:nowrap;';_nt.textContent='🔒 Log in first to change lock status';document.body.appendChild(_nt);setTimeout(()=>_nt.remove(),2500);if(app.setState)app.setState({showLogin:true});return; }
  const cols={green:'#22c55e',red:'#ef4444',flashred:'#ff0000',flashgreen:'#00ff44',purple:'#9b30d1',blue:'#3b82f6',yellow:'#ffdc77',black:'#6b7280'};
  const lbls={green:'Rented',red:'Late',flashred:'Lock It',flashgreen:'Lock Off',purple:'Ready to Rent',blue:'Reserved',yellow:'Rented · No Lock',black:'Not rentable'};
  const cur=app._statusOf?app._statusOf(label):'green';
  const cid='swc-'+label.replace(/[^a-z0-9]/gi,'');
  const circleEl=document.getElementById(cid);
  const menu=document.createElement('div');
  menu.id='sw-drop-menu';
  menu.style.cssText='position:fixed;background:#fff;border-radius:14px;box-shadow:0 8px 40px rgba(0,0,0,.35);z-index:99999;min-width:180px;overflow:hidden;font-family:Arial Black,sans-serif;';
  const hdr=document.createElement('div');
  hdr.style.cssText='background:linear-gradient(135deg,#FF6B6B,#FFD93D,#6BCB77,#4D96FF);color:#fff;font-size:13px;font-weight:900;padding:10px 14px;text-align:center;letter-spacing:1px;';
  hdr.textContent='Unit '+label;
  menu.appendChild(hdr);
  const curRow=document.createElement('div');
  curRow.style.cssText='padding:5px 14px;font-size:10px;color:#888;background:#f9f9f9;border-bottom:1px solid #eee;';
  curRow.textContent='Now: '+(lbls[cur]||cur);
  menu.appendChild(curRow);
  Object.entries(lbls).forEach(([st,lbl])=>{
    const row=document.createElement('div');
    const active=st===cur;
    row.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;background:'+(active?'#f0f9ff':'#fff')+';border-left:4px solid '+(active?cols[st]:'transparent')+';';
    row.onmouseover=()=>row.style.background='#f5f5f5';
    row.onmouseout=()=>row.style.background=active?'#f0f9ff':'#fff';
    const fa=st==='flashred'?'animation:sw-flash-red .5s infinite;':st==='flashgreen'?'animation:sw-flash-green .5s infinite;':'';
    const dot=document.createElement('div');
    dot.style.cssText = (st==='yellow')
      ? 'width:16px;height:16px;border-radius:50%;background:#ffdc77;flex-shrink:0;box-shadow:0 2px 6px #ffdc7788;'
      : 'width:16px;height:16px;border-radius:50%;background:'+cols[st]+';flex-shrink:0;box-shadow:0 2px 6px '+cols[st]+'88;'+fa;
    const span=document.createElement('span');
    span.style.cssText='font-size:13px;font-weight:900;color:#222;flex:1;';
    span.textContent=lbl;
    row.appendChild(dot);row.appendChild(span);
    if(active){const chk=document.createElement('span');chk.style.cssText='color:'+cols[st]+';font-size:15px;';chk.textContent='✓';row.appendChild(chk);}
    row.onclick=(e)=>{
      e.stopPropagation();app.setStatus(label,st);
      const el=document.getElementById(cid);
      if(el){el.style.background=cols[st];el.style.boxShadow='0 4px 12px '+cols[st]+'99';el.style.animation=fa||'';}
      menu.remove(); document.removeEventListener('click',window.__swDropClose); window.__swDropClose=null;
      const toast=document.createElement('div');
      toast.style.cssText='position:fixed;top:70px;left:50%;transform:translateX(-50%);background:'+cols[st]+';color:#fff;font-size:14px;font-weight:900;padding:11px 26px;border-radius:32px;box-shadow:0 6px 28px '+cols[st]+'99;z-index:999999;pointer-events:none;white-space:nowrap;transition:opacity .3s;';
      toast.textContent='Unit '+label+' → '+lbl;
      document.body.appendChild(toast);
      setTimeout(()=>{toast.style.opacity='0';},1800);
      setTimeout(()=>toast.remove(),2200);
    };
    menu.appendChild(row);
  });
  const fr=document.createElement('div');
  fr.style.cssText='display:flex;align-items:center;gap:10px;padding:10px 14px;cursor:pointer;background:#f0f8ff;border-top:2px solid #e0e0e0;';
  fr.onmouseover=()=>fr.style.background='#dbeafe';
  fr.onmouseout=()=>fr.style.background='#f0f8ff';
  const md=document.createElement('div');md.style.cssText='width:16px;height:16px;border-radius:50%;background:#0ea5e9;flex-shrink:0;';
  const ms=document.createElement('span');ms.style.cssText='font-size:13px;font-weight:900;color:#0ea5e9;';ms.textContent='Find on Map';
  fr.appendChild(md);fr.appendChild(ms);
  fr.onclick=(e)=>{e.stopPropagation();const k=label.replace(/[-\s]/g,'').toUpperCase();if(app.locate)app.locate(k);menu.remove();};
  menu.appendChild(fr);
  document.body.appendChild(menu);
  if(circleEl){
    const r=circleEl.getBoundingClientRect();
    let top=r.bottom+6,left=r.left-20;
    if(top+370>window.innerHeight)top=r.top-375;
    if(left+185>window.innerWidth)left=window.innerWidth-190;
    if(left<5)left=5;
    menu.style.top=top+'px';menu.style.left=left+'px';
  } else if(srcEvent&&srcEvent.clientX){
    let top=srcEvent.clientY+10,left=srcEvent.clientX-90;
    if(top+370>window.innerHeight)top=srcEvent.clientY-375;
    if(left+185>window.innerWidth)left=window.innerWidth-190;
    if(left<5)left=5;
    menu.style.top=top+'px';menu.style.left=left+'px';
  } else {
    menu.style.top='50%';menu.style.left='50%';menu.style.transform='translate(-50%,-50%)';
  }
  if(window.__swDropClose) document.removeEventListener('click',window.__swDropClose);
  window.__swDropClose=function(){menu.remove();document.removeEventListener('click',window.__swDropClose);window.__swDropClose=null;};
  setTimeout(()=>{ if(window.__swDropClose) document.addEventListener('click',window.__swDropClose); },120);
}

window.__swCheckLogin=function(){
  return _verifiedStaff||null;
};
window.__swLogout=async function(){
  try{await fetch('/staff-session',{method:'DELETE'});}catch{}
  _verifiedStaff='';localStorage.removeItem('sw_user');localStorage.removeItem('sw_staff_name');
  location.reload();
};
window.__swLoginGate=async function(sc){
  // If already logged in, just activate edit mode directly
  const existing=await _checkStaffSession();
  if(existing){
    if(sc&&sc.setState){
      try{localStorage.setItem('sw_staff_name',existing);localStorage.setItem('sw_user',existing);}catch(er){}
      sc.setState({editMode:true,staffName:existing,sessionLog:sc._reportLogFor?.(existing)||[],showLogin:false});
      if(window.__swStaffOnline) window.__swStaffOnline(existing);
      window.dispatchEvent(new CustomEvent('sw-staff-signed-in'));
    }
    return;
  }
  return new Promise(resolve=>{
    // Inject shake style
    if(!document.getElementById('sw-login-style')){
      const s=document.createElement('style');
      s.id='sw-login-style';
      s.textContent='@keyframes sw-lshake{0%,100%{transform:translateX(0)}20%,60%{transform:translateX(-8px)}40%,80%{transform:translateX(8px)}}';
      document.head.appendChild(s);
    }
    const overlay=document.createElement('div');
    overlay.id='sw-login-overlay';
    overlay.style.cssText='position:fixed;inset:0;background:#0d1117;z-index:99999;display:flex;align-items:center;justify-content:center;font-family:Segoe UI,Arial;';
    overlay.innerHTML=`<div style="background:#1f2a33;border-radius:20px;padding:32px 28px;width:320px;text-align:center;box-shadow:0 16px 56px rgba(0,0,0,.7);">
      <div style="font-size:40px;margin-bottom:8px;">🏪</div>
      <div style="color:#fff;font-size:19px;font-weight:800;margin-bottom:2px;">StoreWell</div>
      <div style="color:#8a9baa;font-size:12px;margin-bottom:24px;">Staff Login</div>
      <form id="sw-login-form" autocomplete="on" style="text-align:left;">
        <div style="margin-bottom:12px;">
          <label style="color:#8a9baa;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;display:block;margin-bottom:5px;">Email</label>
          <input id="sw-login-email" name="username" type="email" autocomplete="username" placeholder="your@email.com"
            style="width:100%;box-sizing:border-box;background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.15);border-radius:10px;padding:11px 14px;font-size:14px;color:#fff;outline:none;" />
        </div>
        <div style="margin-bottom:20px;">
          <label style="color:#8a9baa;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.5px;display:block;margin-bottom:5px;">Password</label>
          <input id="sw-login-pw" name="password" type="password" autocomplete="current-password" placeholder="••••"
            style="width:100%;box-sizing:border-box;background:rgba(255,255,255,.08);border:1.5px solid rgba(255,255,255,.15);border-radius:10px;padding:11px 14px;font-size:14px;color:#fff;outline:none;" />
        </div>
        <button type="submit" style="width:100%;border:none;cursor:pointer;background:#2a6fdb;color:#fff;font:700 14px 'Segoe UI';padding:12px;border-radius:10px;">Sign In</button>
      </form>
      <div id="sw-login-err" style="color:#e05555;font-size:12px;font-weight:700;min-height:16px;margin-top:10px;text-align:center;"></div>
    </div>`;
    document.body.appendChild(overlay);

    function shake(){
      const box=overlay.querySelector('div');
      box.style.animation='sw-lshake .4s ease';
      setTimeout(()=>{ box.style.animation=''; },400);
    }
    async function tryLogin(){
      const button=overlay.querySelector('button[type="submit"]');button.disabled=true;
      overlay.querySelector('#sw-login-err').textContent='Signing in…';
      try{
        const response=await fetch('/staff-session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:overlay.querySelector('#sw-login-email').value.trim(),password:overlay.querySelector('#sw-login-pw').value.trim()}),signal:AbortSignal.timeout(20000)});
        const result=await response.json();
        if(!response.ok||!result.name)throw new Error(result.error||'Sign-in could not connect. Please retry.');
        _verifiedStaff=result.name;localStorage.setItem('sw_user',result.name);localStorage.setItem('sw_staff_name',result.name);
        overlay.remove();
        if(sc&&sc.setState){sc.setState({editMode:true,staffName:result.name,sessionLog:sc._reportLogFor?.(result.name)||[],showLogin:false});if(window.__swStaffOnline)window.__swStaffOnline(result.name);}
        window.dispatchEvent(new CustomEvent('sw-staff-signed-in'));
        resolve(result.name);
      }catch(error){overlay.querySelector('#sw-login-err').textContent=error.message;shake();}
      finally{button.disabled=false;}
    }
    overlay.querySelector('#sw-login-form').addEventListener('submit',function(e){
      e.preventDefault(); tryLogin();
    });
  });
};



window.__swAdminSave=async function(contacts,ejsKey){
  await window.__swRequireStaff();
  if(navigator.onLine===false)throw new Error('Reconnect before saving contacts.');
  const patch={};
  for(const c of contacts){
    if(!['Kevin','Mike','Brad'].includes(c.name))throw new Error('Unknown staff member.');
    for(const field of ['email','phone','carrier','pref']){
      if(!Object.prototype.hasOwnProperty.call(c,field))continue;
      const value=String(c[field]??'').trim();
      if(field==='email'&&value&&!/^\S+@\S+\.\S+$/.test(value))throw new Error('Enter a valid email address for '+c.name+'.');
      patch[c.name+'/'+field]=value;
    }
  }
  // Only staff contact fields go through the verified server session. Database
  // credentials and retained provider settings never enter a browser write.
  if(!Object.keys(patch).length)return;
  const changes={};for(const [path,value]of Object.entries(patch)){const [name,field]=path.split('/');(changes[name]||={name})[field]=value;}
  const response=await fetch('/staff-contacts',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({contacts:Object.values(changes)}),signal:AbortSignal.timeout(20000)});
  const result=await response.json();if(!response.ok||!result.success)throw new Error(result.error||'Contacts could not be saved.');
};
window.__swStaffReport=async function(fromName,changes){
  // Retained callers use the same reviewed, retryable delivery flow.
  return window.__swSaveReport();
};
window.__swChatRead=async()=>{
  const response=await fetch('/staff-chat',{cache:'no-store',signal:AbortSignal.timeout(12000)});const data=await response.json();if(!response.ok)throw new Error(data.error||'Staff chat could not load.');return data.messages||[];
};
window.__swChatSend=async(text,id,uid='')=>{
  const response=await fetch('/staff-chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,id,uid}),signal:AbortSignal.timeout(15000)});const data=await response.json();if(!response.ok)throw new Error(data.error||'Message could not save.');return data.message;
};
window.__swStaffOnline=(n)=>{push(ref(_db,'staffActivity'),{name:n,action:'logged in',ts:Date.now()});};
class SWNet{
  constructor(comp,uid){this.comp=comp;this.uid=uid;this.name='';this.avatars={};this._avatarHash={};this._lastMsgT=0;this._iv=null;this._seen={};this._pruneIv=null;}
  // Dec 24 2026 (Kevin): "I should be able to see Mike or Brad when they're in there." A phone used to announce itself
  // before its sign-in was ready, get refused once, and stay invisible for the whole visit. Now it signs in first,
  // and a refusal only pauses it for a few seconds.
  async join(name){this.name=name;try{await _session.ensureAuth();}catch(e){}const pr=ref(_db,'players/'+this.uid);
    // Remove stale entries with same name from other sessions before joining
    fetch('https://storewell-3d-default-rtdb.firebaseio.com/players.json').then(r=>r.json()).then(pl=>{Object.entries(pl||{}).forEach(([u,p])=>{if(u!==this.uid&&p.name===name){remove(ref(_db,'players/'+u)).catch(()=>{});}});}).catch(()=>{});
    const _char=window._swGetChar?window._swGetChar():{};
    set(pr,{name,x:0,y:0,z:0,h:0,t:Date.now(),char:_char}).catch(()=>this._refused());onDisconnect(pr).remove().catch(()=>{});
    onValue(ref(_db,'players'),snap=>{const pl=snap.val()||{};try{this.comp.setState({online:Object.entries(pl).map(([u,p])=>({name:p.name,me:u===this.uid}))});}catch(e){}this._sync(pl);});
    clearInterval(this._chatTimer);this._seenMessages||=new Set();const poll=async()=>{if(!window.__swCheckLogin?.()||document.hidden)return;try{const list=await window.__swChatRead();for(const x of list){if(this._seenMessages.has(x.id))continue;this._seenMessages.add(x.id);if(x.uid!==this.uid)this.comp._pushMsg(x.name,x.text);}}catch{}};poll();this._chatTimer=setInterval(poll,10000);
    this._iv=setInterval(()=>this._pos(),150);
    this._pruneIv=setInterval(()=>this._pruneStale(),4000);}
  async send(t){try{if(this._chatDraft?.text!==t)this._chatDraft={text:t,id:crypto.randomUUID()};const message=await window.__swChatSend(t,this._chatDraft.id,this.uid);this._chatDraft=null;this._seenMessages?.add(message.id);this.comp._pushMsg(message.name,message.text);return true;}catch(e){this.comp._pushMsg('System',e.message);return false;}}
  notify(){}
  _refused(){if(this._rest>Date.now())return;this._tries=(this._tries||0)+1;this._rest=Date.now()+Math.min(60000,2000*2**this._tries);_session.ensureAuth(true).then(()=>onDisconnect(ref(_db,'players/'+this.uid)).remove()).catch(()=>{});}
  _pos(){if(window.__swDeckVisible||document.hidden||this._rest>Date.now())return;const w=this.comp.walker;if(!w||!w.g)return;const p=w.g.position;
    // Idle presence: if this session hasn't moved in a while, stop broadcasting and remove
    // its own record so an abandoned/open tab doesn't linger as a ghost for everyone.
    var now=Date.now();
    if(!this._lastMovePos){ this._lastMovePos=p.clone(); this._lastMoveT=now; }
    if(p.distanceTo(this._lastMovePos)>0.05){ this._lastMovePos.copy(p); this._lastMoveT=now; this._idleGone=false; }
    if(now-this._lastMoveT>600000){ if(!this._idleGone){ try{ remove(ref(_db,'players/'+this.uid)).catch(()=>{}); }catch(e){} this._idleGone=true; } return; }
    const _char=window._swGetChar?window._swGetChar():{};update(ref(_db,'players/'+this.uid),{x:Math.round(p.x*10)/10,y:Math.round(p.y*10)/10,z:Math.round(p.z*10)/10,h:Math.round((w.h||0)*100)/100,t:now,char:_char,name:(((window._swGetChar&&window._swGetChar())||{}).nick)||(typeof _myName==="function"?(_myName()||this.name):this.name)||'Guest'}).catch(()=>this._refused());}
  _sync(pl){this._lastPl=pl;const sc=this.comp.scene,T=window.THREE;if(!sc||!T)return;
    const nowL=Date.now(); if(!this._seen)this._seen={};
    for(const[uid,p]of Object.entries(pl)){
      if(uid===this.uid)continue;
      // Track freshness by when THEIR timestamp last changed (clock-skew proof)
      if(!this._seen[uid]||this._seen[uid].t!==p.t){ this._seen[uid]={t:p.t,at:nowL}; }
      // Inactive too long → drop them from the screen
      if(nowL-this._seen[uid].at>30000){ if(this.avatars[uid]){sc.remove(this.avatars[uid]);delete this.avatars[uid];delete this._avatarHash[uid];} continue; }
      const ch=JSON.stringify(p.char||{});
      if(!this.avatars[uid]||this._avatarHash[uid]!==ch){
        if(this.avatars[uid]){sc.remove(this.avatars[uid]);}
        const g=window._swBuildAvatar(T,uid,p);
        sc.add(g);this.avatars[uid]=g;this._avatarHash[uid]=ch;
      }
      const av=this.avatars[uid];
      if(p.x!==undefined){av.position.set(p.x,p.y||0,p.z);av.rotation.y=p.h||0;}
    }
    for(const uid of Object.keys(this.avatars)){if(!pl[uid]){sc.remove(this.avatars[uid]);delete this.avatars[uid];delete this._avatarHash[uid];delete this._seen[uid];}}}
  // Periodic sweep: remove avatars whose owner stopped updating (left / went inactive)
  _pruneStale(){ const nowL=Date.now();
    // Permanently delete dead records from the shared DB (owner left / tab closed → timestamp frozen).
    const pl=this._lastPl||{};
    for(const uid of Object.keys(pl)){ if(uid===this.uid) continue; const p=pl[uid]||{}; if(nowL-(p.t||0)>60000){ try{ remove(ref(_db,'players/'+uid)).catch(()=>{}); }catch(e){} } }
    const sc=this.comp&&this.comp.scene; if(!sc)return;
    for(const uid of Object.keys(this.avatars)){ const s=this._seen&&this._seen[uid]; if(!s||nowL-s.at>30000){ sc.remove(this.avatars[uid]); delete this.avatars[uid]; delete this._avatarHash[uid]; } } }
  destroy(){clearInterval(this._iv);clearInterval(this._pruneIv);clearInterval(this._chatTimer);remove(ref(_db,'players/'+this.uid)).catch(()=>{});}
}
window.__swSetup=function(comp){
  // Skip Firebase anonymous auth — use stable local device ID
  let uid=localStorage.getItem('sw_device_uid');
  if(!uid){uid='dev-'+Math.random().toString(36).slice(2)+'-'+Date.now().toString(36);localStorage.setItem('sw_device_uid',uid);}
  try{ const net=new SWNet(comp,uid);comp._net=net;net.join(_myName()||'Guest'); }catch(e){ console.warn('SWNet init skipped',e); }
  try{ if(window._swMakeControls) window._swMakeControls(); }catch(e){}

  // Add look sensitivity slider for mobile tuning
  const isMob=/Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)||navigator.maxTouchPoints>0;
  // Controls are built by the bulletproof window._swMakeControls() (see bottom of file).
  try{ if(window._swMakeControls) window._swMakeControls(); }catch(e){}
  setTimeout(()=>{
      const wrap=document.getElementById('sw-joy-wrap');
      if(!wrap||wrap._swJoyTouchBound) return;
      wrap._swJoyTouchBound=true;
      // Find the joystick circle (second child, the big round div)
      const circle=wrap.querySelector('div:not(#sw-joy-handle)');
      const target=circle||wrap;
      target.addEventListener('touchstart',e=>{
        e.preventDefault();
        e.stopPropagation();
        comp._joyStart(e);
      },{passive:false,capture:true});
    },1500);
};
