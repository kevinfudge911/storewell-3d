// Dec 24 2026: StoreWell sends its own lock alerts and keeps trying. Offline only: a pretend
// Firebase, push service, email service and texter. Nothing real is sent.
import assert from 'node:assert/strict';
import {processEvent,runAlerts,textNumber} from '../server/alerts.js';
import {onRequestPost} from '../functions/notify.js';
import {sessionCookie} from '../server/staff-access.js';
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const rx=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const pub=Buffer.from(await crypto.subtle.exportKey('raw',rx.publicKey)).toString('base64url');
const jwk=JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey)),MIN=60000,T0=1798000000000;
const phone=(staff,end,prefs)=>({staff,endpoint:'https://fcm.googleapis.com/'+end,keys:{p256dh:pub,auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')},...(prefs?{prefs}:{})});
const STAFFCFG={Kevin:{email:'k@example.test',phone:'417-555-0101',pref:'push'},Mike:{email:'m@example.test',phone:'4175550102',pref:'push'},Brad:{email:'b@example.test',phone:'(417) 555-0103',pref:'push'}};
let writes=[];
function world({subs,config=STAFFCFG,settings={},log={},started=T0-DAY()}={}){
  const w={db:{pushSubs:subs,staffConfig:structuredClone(config),alertSettings:settings,lockLog:log,alertState:{startedAt:started}},push:{},mail:[],texts:[],pushStatus:{},textOk:true,textState:'sent',down:false};
  const at=p=>p?p.split('/').map(decodeURIComponent):[];
  const get=p=>at(p).reduce((o,k)=>o?.[k],w.db);
  const set=(p,v)=>{const k=at(p);let o=w.db;for(const x of k.slice(0,-1))o=o[x]??={};if(v===null)delete o[k.at(-1)];else o[k.at(-1)]=structuredClone(v);writes.push(p);};
  globalThis.fetch=async(url,init={})=>{
    const u=new URL(url);
    if(u.hostname==='storewell-3d-default-rtdb.firebaseio.com'){
      if(w.down)throw new TypeError('offline');
      const p=u.pathname.slice(1).replace(/\.json$/,''),m=init.method||'GET',tag=JSON.stringify(get(p)??null);
      if(m==='GET'){let v=structuredClone(get(p)??null);const n=u.searchParams.get('limitToLast');if(v&&n)v=Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:1).slice(-n));return Response.json(v,{headers:{etag:Buffer.from(tag).toString('base64')}});}
      if(m==='PUT'){const want=init.headers['if-match'];if(want&&want!==Buffer.from(tag).toString('base64'))return Response.json(null,{status:412});set(p,JSON.parse(init.body));return Response.json({});}
      if(m==='PATCH'){const c=JSON.parse(init.body),keys=Object.keys(c);for(const a of keys)for(const b of keys)assert(a===b||!b.startsWith(a+'/'),'Firebase refuses overlapping paths');for(const [k,v] of Object.entries(c))set((p?p+'/':'')+k,v);return Response.json({});}
      if(m==='DELETE'){set(p,null);return Response.json(null);}
      if(m==='POST')return Response.json({name:'x'});
    }
    if(u.hostname==='fcm.googleapis.com'){const d=u.pathname.slice(1);w.push[d]=(w.push[d]||0)+1;return new Response('',{status:w.pushStatus[d]||201});}
    if(u.hostname==='api.brevo.com'){const b=JSON.parse(init.body);w.mail.push([b.to[0].name,b.subject]);return Response.json({messageId:'x'},{status:201});}
    throw new Error('Unexpected '+url);
  };
  w.env={VAPID_PRIVATE_JWK:jwk,FIREBASE_DB_SECRET:'offline',BREVO_API_KEY:'offline',TEXTER:{sendText:async t=>{w.texts.push(t);return w.textOk?{ok:true,batch:'b'+w.texts.length}:{ok:false,status:'sim_not_verified'};},textStatus:async()=>w.textState}};
  w.seen=(id,staff)=>{const j=w.db.alertJobs[id];(w.db.pushReceipts??={})[j.nid]={[staff]:{staff,displayedAt:1}};};
  w.run=now=>runAlerts(w.env,{now});
  return w;
}
function DAY(){return 24*60*MIN;}
const lock=(label,from,to,who,t=T0)=>({type:'lock',label,from,to,who,t,notificationCommittedAt:t});

// 1. The phone saved the lock and then lost its signal: it never called StoreWell. The alert still goes.
let w=world({subs:{k:phone('Kevin','kevin'),m:phone('Mike','mike')},log:{e1:lock('C-8','Rented','Lock It','Brad')}});
await w.run(T0+MIN);
assert.equal(w.push.kevin,1,'Kevin gets it with no help from the phone that saved');assert.equal(w.push.mike,1);
await w.run(T0+2*MIN);await w.run(T0+3*MIN);await w.run(T0+5*MIN);
assert.equal(w.push.kevin,1,'Nobody is alerted twice while StoreWell keeps checking');
{const j=w.db.alertJobs.e1;(w.db.pushReceipts??={})[j.nid]={a:{staff:'Kevin',displayedAt:1},b:{staff:'Mike',displayedAt:1}};}
await w.run(T0+20*MIN);
assert(w.db.alertJobs.e1.finished,'Seen by both, Brad made the change himself: finished');assert.equal(w.texts.length,0,'Seen alerts need no text');
assert(!writes.some(p=>p.startsWith('lockLog')||p.startsWith('lockOverrides')),'Locks and history are never written');

// 2. Brad has no phone signed up. He is texted. Test mode sends that text to Kevin instead.
w=world({subs:{k:phone('Kevin','kevin'),m:phone('Mike','mike')},settings:{texts:'test'},log:{e2:lock('E16','Lock Off','Rented','Kevin')}});
await w.run(T0+MIN);
assert.equal(w.texts.length,1);assert.equal(w.texts[0].to,'+14175550101','Test mode texts only Kevin');
assert.match(w.texts[0].message,/^TEST, this would go to Brad/);assert.match(w.texts[0].message,/Lock Off done: E16 \(Kevin\)/);
assert.deepEqual(w.mail,[['Brad','Lock Off done - Unit E16']],'and Brad still gets his email');
w=world({subs:{k:phone('Kevin','kevin'),m:phone('Mike','mike')},log:{e2:lock('E16','Lock Off','Rented','Kevin')}});
await w.run(T0+MIN);assert.equal(w.texts[0].to,'+14175550103','With no setting saved, it goes to Brad');assert(!/TEST/.test(w.texts[0].message));
await w.run(T0+3*MIN);assert.equal(w.db.alertJobs.e2.people.Brad.settled,'text','Settled once the phone says it sent');
for(let m=4;m<90;m+=3)await w.run(T0+m*MIN);
assert.equal(w.texts.filter(t=>t.to==='+14175550103').length,1,'One text, never two');
w=world({subs:{},settings:{texts:'off'},log:{e2:lock('E16','Lock Off','Rented','Kevin')}});await w.run(T0+MIN);assert.equal(w.texts.length,0,'Off means off');

// 3. The push was taken but never showed on the screen: text after ten minutes.
w=world({subs:{k:phone('Kevin','kevin'),m:phone('Mike','mike'),b:phone('Brad','brad')},settings:{texts:'on'},log:{e3:lock('D2','Late','Lock Off','Mike')}});
await w.run(T0+MIN);w.seen('e3','Kevin');await w.run(T0+4*MIN);assert.equal(w.texts.length,0,'Give the phone ten minutes');
await w.run(T0+12*MIN);assert.deepEqual(w.texts.map(t=>t.to),['+14175550103'],'Only Brad, who never saw it');

// 4. The push service is down, then comes back.
w=world({subs:{k:phone('Kevin','kevin'),m:phone('Mike','mike')},log:{e4:lock('D2','Rented','Lock It','Brad')}});
w.pushStatus.kevin=503;await w.run(T0+MIN);assert.equal(w.db.alertJobs.e4.devices?.k,undefined);
w.pushStatus.kevin=201;await w.run(T0+3*MIN);assert(w.db.alertJobs.e4.devices.k,'Tried again until it was taken');assert.equal(w.push.mike,1,'Mike is not sent it again');

// 5. Twenty red locks at once are not twenty texts.
{const log={};for(let i=0;i<20;i++)log['r'+String(i).padStart(2,'0')]=lock('E'+(i+1),'Rented','Lock It','Mike',T0+i);
w=world({subs:{k:phone('Kevin','kevin')},settings:{texts:'on'},log});
for(let m=1;m<9;m++)await w.run(T0+m*MIN);
assert.equal(w.push.kevin,20,'Every lock alerts Kevin');const brad=w.texts;assert(brad.every(t=>t.to==='+14175550103'),'Only Brad is ever texted');
assert(brad.length<=6,'Brad, with no phone signed up, gets them grouped: '+brad.length);
assert.equal(new Set(brad.flatMap(t=>t.message.match(/E\d+/g))).size,20,'and no unit is left out');}

// 6. The texting phone is off: Kevin is told, once.
w=world({subs:{k:phone('Kevin','kevin'),m:phone('Mike','mike')},settings:{texts:'on'},log:{e6:lock('G1','Lock Off','Rented','Mike')}});
w.textState='pending';for(let m=1;m<120;m+=2)await w.run(T0+m*MIN);
const told=w.mail.filter(([n,s])=>n==='Kevin'&&s==='Brad has not been reached');assert.equal(told.length,1,'Kevin hears once');assert.equal(w.texts.filter(t=>t.to==='+14175550103').length,1,'A waiting text is not sent again');

// 7. Choices are kept: "none" gets nothing, an alert switched off stays off, quiet colors stay quiet.
w=world({subs:{b:phone('Brad','brad',{flashred:false,flashgreen:false,report:true}),k:phone('Kevin','kevin')},settings:{texts:'on'},config:{...STAFFCFG,Mike:{...STAFFCFG.Mike,pref:'none'}},log:{e7:lock('G2','Rented','Lock It','Kevin'),e8:lock('G3','Reserved','Rented','Kevin')}});
await w.run(T0+MIN);assert.equal(w.push.brad,undefined);assert.equal(w.texts.length,0);assert.deepEqual(w.mail,[]);assert.equal(w.push.kevin,1,'Only the Lock It');

// 8. Nothing old goes out when this first turns on, and nothing after a day.
w=world({subs:{k:phone('Kevin','kevin')},log:{old:lock('A1','Rented','Lock It','Brad',T0-5*MIN)}});w.db.alertState=null;await w.run(T0);await w.run(T0+MIN);assert.deepEqual(w.push,{},'Yesterday stays yesterday');
// 9. Two checks at the same moment do the work once.
w=world({subs:{k:phone('Kevin','kevin')},log:{e9:lock('A1','Rented','Lock It','Brad')}});
await Promise.all([w.run(T0+MIN),processEvent('e9',w.env,{now:T0+MIN}),processEvent('e9',w.env,{now:T0+MIN}),w.run(T0+MIN)]);assert.equal(w.push.kevin,1);

// 9b. The log keeps every failure and everything that reached Brad, each once, and spots repeats.
{const {readAlertLog}=await import('../server/alert-log.js');const {onRequestGet}=await import('../functions/alert-log.js');
const log={};for(let i=0;i<4;i++)log['z'+i]=lock('H'+(i+1),'Rented','Lock It','Kevin',T0+i);
w=world({subs:{k:phone('Kevin','kevin'),m:phone('Mike','mike')},log});w.pushStatus.mike=500;
for(let m=1;m<30;m+=2)await w.run(T0+m*MIN);
const got=await readAlertLog(w.env,T0+30*MIN),of=(n,f)=>got.rows.filter(r=>r.name===n&&r.fact===f);
assert.equal(of('Brad','no_phone').length,4,'Every miss is there once');assert.equal(of('Brad','email').length,4);assert(of('Brad','text').length>=1&&of('Brad','text').every(r=>r.ok));
assert.equal(of('Mike','not_taken').length,4);assert(!got.rows.some(r=>r.ok&&r.name!=='Brad'),'Only Brad\'s good ones are kept');
assert.deepEqual(got.repeats.find(r=>r.name==='Brad'),{name:'Brad',why:'No phone signed up',times:4});
assert.equal(of('Brad','text')[0].what,'Texted');assert(of('Brad','text').flatMap(r=>r.unit.split(', ')).includes('H1'));
assert.equal((await onRequestGet({env:w.env,request:new Request('https://storewell.test/alert-log')})).status,401,'Staff only');
await w.run(T0+200*MIN);assert((await readAlertLog(w.env)).rows.some(r=>r.fact==='stopped'),'A stopped check is logged');}

// 10. A stranger cannot make up an alert or send a report.
const NOW=Date.now();w=world({subs:{k:phone('Kevin','kevin')},started:NOW-DAY(),log:{ok:lock('A1','Rented','Lock It','Brad',NOW)}});
const post=(d,h={})=>onRequestPost({env:w.env,request:new Request('https://storewell.test/notify',{method:'POST',headers:h,body:JSON.stringify(d)})});
assert.equal((await post({type:'flashred',title:'FAKE',body:'x',unit:'A1'})).status,400);
assert.equal((await post({type:'flashred',title:'FAKE',eventId:'nope'})).status,404);
assert.equal((await post({type:'report',title:'FAKE',body:'x'})).status,401);
assert.deepEqual(w.push,{},'Nothing went out');
let r=await (await post({type:'flashred',title:'FAKE WORDS',eventId:'ok'})).json();assert.equal(r.sent,1);assert(r.noDevice.includes('Brad'));
const cookie=(await sessionCookie('Kevin',STAFFCFG.Kevin,w.env)).split(';')[0];
r=await (await post({type:'report',title:'Report',body:'x',recipients:['Kevin']},{Cookie:cookie,Origin:'https://storewell.test'})).json();assert.equal(r.sent,1,'Signed-in reports still go');
{const {onRequestGet}=await import('../functions/staff-session.js');const g=await onRequestGet({env:w.env,request:new Request('https://storewell.test/staff-session',{headers:{Cookie:cookie}})});assert.match(g.headers.get('Set-Cookie')||'',/Max-Age=2592000/,'Opening StoreWell renews the sign-in');
const n=await onRequestGet({env:w.env,request:new Request('https://storewell.test/staff-session')});assert.equal(n.headers.get('Set-Cookie'),null,'A visitor gets no sign-in');}
assert.equal(textNumber('55'),null);assert.equal(textNumber('1-417-555-0103'),'+14175550103');
console.log('PASS: StoreWell sends its own alerts, keeps trying, texts when a phone is not reached, never twice, and takes no made-up alerts. Offline only.');
