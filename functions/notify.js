// Alerts door. Dec 24 2026: a phone can no longer write its own alert.
// - A lock alert names a saved lock change; StoreWell reads the saved change and writes the words.
// - A report needs a signed-in staff member.
// server/alerts.js also finds saved changes by itself every minute, so an alert goes out even if
// the phone that made the change lost its signal right after saving.
import {STAFF,staffSession,sameOrigin} from '../server/staff-access.js';
import {sendDeviceDroppedEmails} from '../server/lock-email.js';
import {DEFAULT_PREFS,vapid,db,pushToDevice} from '../server/push-send.js';
import {processEvent,runAlerts} from '../server/alerts.js';
export {PUSH_OPTIONS,lockJobDone} from '../server/push-send.js';
const json=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
function failureMessage(failures){
  const reasons=new Set(failures.map(x=>x.reason));
  if(reasons.has('subscription_expired')||reasons.has('signing_key_mismatch'))return 'A saved device registration needs refreshing. Open StoreWell on that device and select Notifications.';
  if(reasons.has('provider_auth_rejected')||reasons.has('invalid_crypto_key'))return 'The push service could not authorize this delivery. The saved lock status is unchanged.';
  if(reasons.has('timeout')||reasons.has('provider_unavailable')||reasons.has('provider_rate_limited'))return 'The push provider is temporarily unavailable. Please retry.';
  return 'Push delivery could not be completed. Please retry.';
}
export async function onRequestGet({env}){
  try{const keys=vapid(env);return json({configured:!!env.FIREBASE_DB_SECRET,publicKey:keys.publicKey});}
  catch{return json({configured:false,error:'Push signing key is unavailable'},503);}
}
// A report to the chosen staff, by push. The caller has already been checked.
export async function sendReport(d,env){
  let keys,subs;
  try{keys=vapid(env);const response=await fetch(db('pushSubs',env),{signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error();subs=await response.json()||{};}
  catch{return json({success:false,error:'Notification service is not ready',sent:0,failed:0},503);}
  const recipients=Array.isArray(d.recipients)?new Set(d.recipients.filter(x=>typeof x==='string').map(x=>x.toLowerCase())):null;
  const notificationId=crypto.randomUUID();
  const message={title:d.title.slice(0,150),body:String(d.body||'').slice(0,1600),type:'report',tag:notificationId,url:'/'};
  let sent=0,failed=0,expired=0,skipped=0;
  const failures=[],people={},person=name=>people[name]||(people[name]={devices:0,sent:0,gone:0});
  for(const sub of Object.values(subs))if(sub?.staff)person(sub.staff).devices++;
  const selected=Object.entries(subs).filter(([,sub])=>{const ok=(sub?.prefs||DEFAULT_PREFS).report===true&&(!recipients||recipients.has(String(sub.staff||'').toLowerCase()));if(!ok)skipped++;return ok;});
  for(let start=0;start<selected.length;start+=8){
    await Promise.all(selected.slice(start,start+8).map(async([id,sub])=>{
      const r=await pushToDevice(id,sub,message,notificationId,keys,env);
      if(r.ok){sent++;if(sub.staff)person(sub.staff).sent++;return;}
      failed++;if(r.gone){expired++;if(sub.staff)person(sub.staff).gone++;}
      const same=failures.find(x=>x.stage===r.stage&&x.reason===r.reason&&x.status===r.status);
      if(same)same.count++;else failures.push({stage:r.stage,reason:r.reason,...(r.status?{status:r.status}:{}),count:1});
    }));
  }
  const reallyOff=Object.entries(people).filter(([,p])=>p.gone&&!p.sent&&p.devices-p.gone<=0).map(([name])=>name);
  let dropped=[];if(reallyOff.length){try{dropped=await sendDeviceDroppedEmails(reallyOff,env);}catch{}}
  return json({success:failed===0,sent,failed,expired,skipped,eligible:selected.length,notificationId,pushedTo:Object.keys(people).filter(n=>people[n].sent>0),noDevice:STAFF.filter(n=>!people[n]?.devices),emailed:[],...(dropped.length?{droppedNotified:dropped}:{}),...(failures.length?{failures,error:failureMessage(failures)}:{})},failed&&sent===0?502:200);
}
export async function onRequestPost({request,env,waitUntil}){
  let d;try{d=await request.json();}catch{return json({success:false,error:'Invalid notification'},400);}
  if(d?.type==='report'){
    if(typeof d.title!=='string'||!d.title.trim())return json({success:false,error:'Notification type and title are required'},400);
    let session=null;try{session=sameOrigin(request)?await staffSession(request,env):null;}catch{}
    if(!session)return json({success:false,error:'Sign in to StoreWell to send this.',sent:0},401);
    return sendReport(d,env);
  }
  if(typeof d?.eventId!=='string'||!/^[A-Za-z0-9_-]{1,150}$/.test(d.eventId))return json({success:false,error:'Only a saved lock change can send an alert.',sent:0},400);
  try{
    const result=await processEvent(d.eventId,env);
    // Every save also gives any older unsent alert another push, even if the clock is down.
    waitUntil?.(runAlerts(env).catch(()=>{}));
    if(!result.found)return json({success:false,error:'That lock change is not in the saved history.',sent:0},404);
    return json({success:true,...result});
  }catch{return json({success:false,error:'StoreWell will keep trying to send this alert by itself.',sent:0},503);}
}
