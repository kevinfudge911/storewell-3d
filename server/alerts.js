// Dec 24 2026: StoreWell sends its own lock alerts.
// Before this, the phone that changed a lock had to send the alert too. If it lost signal or the
// app closed right after the save, nobody was told and nothing tried again.
// Now every saved lock change (lockLog) becomes a job that is worked until each person is reached:
//   1. push to each phone, tried again until it is taken   2. email, the way they chose in Team
//   3. a text, when they have no phone signed up or the alert never showed on their screen
// Jobs live in alertJobs/<lockLog id>; texts in alertTexts/<id>. Lock history is only ever read.
import {STAFF,FB,dbRequest,readData} from './staff-access.js';
import {DEFAULT_PREFS,STATUS_LABEL,vapid,pushToDevice,lockJobDone} from './push-send.js';
import {notificationTag,notificationActivity} from './notification-tag.js';
import {logChanges} from './alert-log.js';
import {emailRecipients,lockEmailWords,sendStaffEmail,sendDeviceDroppedEmails} from './lock-email.js';
const MIN=60*1000,DAY=24*60*MIN;
export const TIMES={seen:10*MIN,warn:30*MIN,giveUp:DAY,lease:90*1000,gap:20*1000};
const WAIT=[1,1,2,5,10,15,30];
const TYPE_OF=Object.fromEntries(Object.entries(STATUS_LABEL).map(([type,label])=>[label,type]));
// Kevin, Dec 24 2026: the backup texts are for Brad. Everyone else has push and email.
export const TEXT_PEOPLE=['Brad'];
const EVENTS_PER_RUN=4,TEXTS_PER_RUN=4;
const put=(path,value,env,headers={})=>dbRequest(path,env,{method:'PUT',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(value)});
async function patch(changes,env){const r=await dbRequest('',env,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify(changes)});if(!r.ok)throw new Error('Alert progress was not saved');}
async function newest(path,count,env){
  const r=await fetch(FB+'/'+path+'.json?orderBy=%22%24key%22&limitToLast='+count+'&auth='+encodeURIComponent(env.FIREBASE_DB_SECRET),{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error(path+' could not be read');return await r.json()||{};
}
// Change one record only if nobody else changed it first.
async function claim(path,env,change){
  const r=await dbRequest(path,env,{headers:{'X-Firebase-ETag':'true'}});if(!r.ok)throw new Error('Alert record could not be read');
  const next=change(await r.json());if(!next)return null;
  const saved=await put(path,next,env,{'if-match':r.headers.get('etag')||'null_etag'});
  if(saved.status===412)return null;if(!saved.ok)throw new Error('Alert record could not be saved');
  return next;
}
export function textNumber(value){
  const n=String(value||'').replace(/\D/g,''),ten=n.length===11&&n[0]==='1'?n.slice(1):n;
  return /^[2-9]\d{9}$/.test(ten)?'+1'+ten:null;
}
const committed=record=>record?.notificationCommittedAt??record?.t;
const unitName=record=>String(record.label||'').slice(0,20);
// What a saved change says, written here and never taken from a phone.
function describe(record,eventId){
  const type=TYPE_OF[record?.to];
  if(record?.type!=='lock'||!type||!unitName(record)||!Number.isFinite(committed(record)))return null;
  const done=lockJobDone({type},record),unit=unitName(record),label=done?done.label:STATUS_LABEL[type],who=String(record.who||'Staff').slice(0,40);
  return {type,done,unit,who,label,important:!!done||type==='flashred'||type==='flashgreen',at:committed(record),d:{type,unit:unit.replace(/[-\s]/g,'').toUpperCase(),eventId}};
}
async function shared(env){
  const [subs,config,settings]=await Promise.all([readData('pushSubs',env),readData('staffConfig',env),readData('alertSettings',env)]);
  // Texts are on. alertSettings/texts can be "off", or "test" (every text goes to Kevin, marked TEST).
  return {subs,config,texts:['off','test'].includes(settings.texts)?settings.texts:'on',keys:vapid(env)};
}
const canText=env=>typeof env.TEXTER?.sendText==='function';
export async function processEvent(eventId,env,{now=Date.now(),record,common}={}){
  record??=await readData('lockLog/'+encodeURIComponent(eventId),env);
  const event=describe(record,eventId);
  if(!event)return {found:false};
  const path='alertJobs/'+encodeURIComponent(eventId);
  if(now-event.at>TIMES.giveUp)return {found:true,late:true,sent:0};
  const job=await claim(path,env,old=>{
    if(old&&(old.finished||old.leaseUntil>now||old.nextAt>now))return null;
    return {...(old||{nid:crypto.randomUUID(),unit:event.unit,label:event.label,who:event.who,at:event.at,tries:0}),leaseUntil:now+TIMES.lease};
  });
  // Someone else is on it, or it is already handled. Tell the phone where it stands.
  if(!job)return summary(await readData(path,env),event);
  common??=await shared(env);
  const {subs,config,texts,keys}=common;
  job.devices??={};job.people??={};
  const all=Object.entries(subs).filter(([,s])=>s?.staff);
  const wants=s=>{const p=s.prefs||DEFAULT_PREFS;return p[event.type]===true||(event.done&&p[event.done.flash]===true);};
  const activity=notificationActivity(event.d,record.notificationCommittedAt);
  const message={title:(event.label+' — Unit '+event.unit).slice(0,150),body:'Unit '+event.unit+' · '+event.who,type:event.type,tag:notificationTag(event.d,job.nid),activity,url:'/'};
  // The log: failures for anyone, and everything that reached Brad. Each fact once per change.
  const facts=[],note=(name,fact,ok=false)=>{if(ok&&!TEXT_PEOPLE.includes(name))return;const l=(job.logged??={});if(l[name+'-'+fact])return;l[name+'-'+fact]=true;facts.push({name,fact,ok});};
  if(!job.tries&&now-event.at>2*MIN&&STAFF.includes(event.who))note(event.who,'late');
  let waiting=false;const tally={};
  for(const [,s] of all)(tally[s.staff]??={devices:0,eligible:0,sent:0,gone:0}).devices++;
  await Promise.all(all.filter(([,s])=>wants(s)).map(async([id,s])=>{
    const t=tally[s.staff];t.eligible++;
    if(job.devices[id]){t.sent++;return;}
    const r=await pushToDevice(id,s,message,job.nid,keys,env);
    if(r.ok){job.devices[id]=now;t.sent++;if(event.important)note(s.staff,'phone',true);}else if(r.gone){t.gone++;note(s.staff,'dropped');}else{waiting=true;note(s.staff,'not_taken');}
  }));
  const off=Object.keys(tally).filter(n=>tally[n].gone&&!tally[n].sent&&tally[n].devices-tally[n].gone<=0);
  if(off.length)try{await sendDeviceDroppedEmails(off,env);}catch{}
  if(event.important){
    const seen=new Set(Object.values(await readData('pushReceipts/'+job.nid,env)).filter(x=>x?.displayedAt).map(x=>x.staff));
    const mail=new Set(emailRecipients(config,tally).map(r=>r.name));
    for(const name of STAFF){
      const p=job.people[name]??={},t=tally[name]||{devices:0,eligible:0,sent:0,gone:0},c=config[name]||{};
      if(p.settled)continue;
      if((c.pref||'email')==='none'){p.settled='chose none';continue;}
      if(mail.has(name)&&!p.emailed){
        const w=lockEmailWords({label:event.label,unit:event.unit,done:event.done,to:record.to,who:event.who,at:event.at});
        if(await sendStaffEmail(env,{name,email:c.email},w)){p.emailed=now;note(name,'email',true);}else if(env.BREVO_API_KEY){waiting=true;note(name,'email');}
      }
      if(seen.has(name)){p.settled='seen';note(name,'seen',true);continue;}
      // Turned this alert off on every phone: that is their choice.
      if(t.devices>0&&t.eligible===0){p.settled='turned off';continue;}
      // The person who made the change already knows. No text about their own tap.
      if(event.who===name){if(t.sent||!t.eligible||job.tries>=3)p.settled='own change';continue;}
      if(p.textId||p.textDue)continue;
      const noPhone=t.eligible-t.gone<=0,notTaken=!t.sent&&job.tries>=2,notSeen=t.sent&&now-event.at>TIMES.seen;
      if(noPhone||notTaken||notSeen){
        if(t.devices===0)note(name,'no_phone');else if(notSeen)note(name,'not_seen');
        if(TEXT_PEOPLE.includes(name)&&texts!=='off'&&canText(env)&&textNumber(c.phone))p.textDue=true;
        else if(p.emailed||t.sent)p.settled=p.emailed?'email only':'sent, not confirmed';
      }
    }
  }
  const open=event.important&&STAFF.some(n=>!job.people[n].settled);
  job.tries++;job.leaseUntil=0;job.nextAt=now+WAIT[Math.min(job.tries,WAIT.length)-1]*MIN;
  if(!open&&!waiting)job.finished=now;
  // A day of trying is over and someone still was not reached.
  if(open&&now+(job.nextAt-now)-event.at>TIMES.giveUp)for(const n of STAFF)if(!job.people[n].settled)note(n,'nobody');
  await patch({['alertJobs/'+eventId]:job,...logChanges(facts,event,eventId,now)},env);
  return summary(job,event,tally);
}
function summary(job,event,tally){
  const people=job?.people||{},names=f=>STAFF.filter(n=>people[n]&&f(people[n]));
  return {found:true,sent:Object.keys(job?.devices||{}).length,notificationId:job?.nid,emailed:names(p=>p.emailed),texting:names(p=>p.textDue||p.textId),
    ...(tally?{pushedTo:Object.keys(tally).filter(n=>tally[n].sent>0),noDevice:STAFF.filter(n=>!tally[n]?.devices)}:{}),...(event.done?{done:event.done.label}:{})};
}
// Several changes waiting for the same person go out as one text, so 20 red locks are not 20 texts.
export function textWords(jobs){
  const groups=new Map();
  for(const j of jobs){const k=j.label+'|'+j.who;groups.set(k,[...(groups.get(k)||[]),j.unit]);}
  const lines=[...groups].map(([k,units])=>{const [label,who]=k.split('|');return label+': '+units.join(', ')+' ('+who+')';});
  return ('StoreWell Storage\n'+lines.join('\n')).slice(0,600)+'\nhttps://storewell-3d.pages.dev';
}
async function tellKevin(env,common,title,body){
  const id=crypto.randomUUID(),mine=Object.entries(common.subs).filter(([,s])=>s?.staff==='Kevin');
  await Promise.all(mine.map(([key,s])=>pushToDevice(key,s,{title,body,type:'report',tag:'storewell-reach-'+id,url:'/'},id,common.keys,env)));
  await sendStaffEmail(env,{name:'Kevin',email:common.config.Kevin?.email},{subject:title,text:body,html:'<p style="font:16px Arial">'+body.replace(/[&<>]/g,'')+'</p>'});
}
async function runTexts(env,common,jobs,now){
  if(!canText(env)||common.texts==='off')return 0;
  const due={};
  for(const [id,j] of Object.entries(jobs)){
    if(j.leaseUntil>now)continue;
    for(const name of STAFF)if(j.people?.[name]?.textDue)(due[name]??=[]).push([id,j]);
  }
  const texts=await newest('alertTexts',30,env);
  for(const [name,list] of Object.entries(due)){
    const id=String(now).padStart(14,'0')+'-'+name,changes={};
    const text={name,at:now,tries:0,state:'new',events:Object.fromEntries(list.map(([e])=>[e,true])),message:textWords(list.map(([,j])=>j)),units:list.map(([,j])=>j.unit),label:[...new Set(list.map(([,j])=>j.label))].join(', '),by:[...new Set(list.map(([,j])=>j.who))].join(', '),...(common.texts==='test'?{test:true}:{})};
    changes['alertTexts/'+id]=text;
    for(const [e] of list){changes['alertJobs/'+e+'/people/'+name+'/textDue']=null;changes['alertJobs/'+e+'/people/'+name+'/textId']=id;}
    await patch(changes,env);texts[id]=text;
  }
  let sent=0,handled=0;
  for(const [id,t] of Object.entries(texts)){
    if(!['new','queued'].includes(t.state)||t.nextAt>now||handled>=TEXTS_PER_RUN)continue;
    handled++;
    const settle=how=>Object.fromEntries(Object.keys(t.events||{}).map(e=>['alertJobs/'+e+'/people/'+t.name+'/settled',how]));
    const to=textNumber(common.config[t.test?'Kevin':t.name]?.phone);let changes={};
    const log=(fact,ok)=>logChanges([{name:t.name,fact,ok}],{unit:(t.units||[]).join(', '),label:t.label,who:t.by},id,now);
    try{
      if(t.state==='new'){
        if(!to)throw new Error('no number');
        const r=await env.TEXTER.sendText({to,message:(t.test&&t.name!=='Kevin'?'TEST, this would go to '+t.name+':\n':'')+t.message,key:'storewell-'+id+'-'+t.tries});
        if(!r?.ok)throw new Error(String(r?.status||'not accepted'));
        t.state='queued';t.batch=r.batch||null;t.queuedAt=now;t.nextAt=now+MIN;sent++;
      }else{
        const status=t.batch?await env.TEXTER.textStatus(t.batch):'unknown';
        if(status==='sent'||status==='delivered'){t.state='sent';changes={...settle('text'),...log('text',true)};}
        else if(status==='failed'||status==='cancelled')throw new Error(status);
        else t.nextAt=now+2*MIN;
      }
    }catch(error){
      t.tries++;t.why=String(error?.message||'failed').slice(0,60);t.state=t.tries>=5?'failed':'new';t.nextAt=now+WAIT[Math.min(t.tries,WAIT.length)-1]*MIN;
      if(t.state==='failed')changes={...settle('not reached'),...log('nobody',false)};else if(t.tries===1)changes=log('text',false);
    }
    // Never fail quietly: Kevin hears about it once, by alert and email.
    if(!t.warned&&(t.state==='failed'||(t.state!=='sent'&&now-t.at>TIMES.warn))){
      t.warned=now;if(t.state!=='failed')changes={...changes,...log('text_slow',false)};try{await tellKevin(env,common,t.name+' has not been reached','StoreWell could not get this text to '+t.name+': '+t.message.split('\n').slice(1,-1).join('; ')+'. The texting phone may be off.');}catch{}
    }
    await patch({...changes,['alertTexts/'+id]:t},env);
  }
  return sent;
}
// The once-a-minute check: find saved changes nobody was told about, and finish what is open.
export async function runAlerts(env,{now=Date.now()}={}){
  const state=await claim('alertState',env,old=>old&&(old.leaseUntil>now||now-(old.lastRun||0)<TIMES.gap)?null:{...old,startedAt:old?.startedAt||now,stoppedFor:old?.lastRun&&now-old.lastRun>10*MIN?now-old.lastRun:0,lastRun:now,leaseUntil:now+TIMES.lease});
  if(!state)return {busy:true};
  let worked=0,texted=0;
  if(state.stoppedFor)await patch(logChanges([{name:'StoreWell',fact:'stopped'}],{label:Math.round(state.stoppedFor/MIN)+' minutes'},'check',now),env).catch(()=>{});
  try{
    const [log,jobs]=await Promise.all([newest('lockLog',60,env),newest('alertJobs',60,env)]);
    // Changes from before this went live were already handled the old way.
    const open=Object.entries(log).filter(([id,r])=>r?.type==='lock'&&committed(r)>=state.startedAt&&now-committed(r)<TIMES.giveUp&&!jobs[id]?.finished&&!(jobs[id]?.nextAt>now)&&!(jobs[id]?.leaseUntil>now))
      .sort((a,b)=>(jobs[a[0]]?.nextAt||0)-(jobs[b[0]]?.nextAt||0)).slice(0,EVENTS_PER_RUN);
    const texting=Object.values(jobs).some(j=>!j.finished&&STAFF.some(n=>(j.people?.[n]?.textDue||j.people?.[n]?.textId)&&!j.people[n].settled));
    if(open.length||texting){
      const common=await shared(env);
      for(const [id,record] of open){try{await processEvent(id,env,{now,record,common});worked++;}catch{/* tried again next minute */}}
      texted=await runTexts(env,common,await newest('alertJobs',60,env),now);
    }
  }finally{await put('alertState',{...state,leaseUntil:0},env).catch(()=>{});}
  return {worked,texted};
}
