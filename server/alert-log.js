// Dec 24 2026 (Kevin): keep a record of every alert that failed and every one that reached Brad,
// so repeat problems can be seen and fixed. Shown on the tablet under History > Alerts.
import {FB} from './staff-access.js';
export const WHY={
  no_phone:'No phone signed up',dropped:'Phone dropped its alert signup',not_taken:'Alert service did not take it',
  not_seen:'Sent, but never showed on the phone',email:'Email was not accepted',text:'Text did not go out',
  text_slow:'Texting phone is not sending',nobody:'Could not be reached at all',late:'Phone never sent the alert, StoreWell sent it',
  stopped:'The alert check had stopped',
};
export const DID={phone:'Sent to phone',seen:'Showed on phone',email:'Emailed',text:'Texted'};
// Changes to save together with the job. Each fact is written once per person and lock change.
export function logChanges(facts,event,eventId,now){
  return Object.fromEntries(facts.map(f=>['alertLog/'+String(now).padStart(14,'0')+'-'+eventId+'-'+f.name+'-'+f.fact,
    {at:now,unit:event.unit||'',label:event.label||'',by:event.who||'',name:f.name,fact:f.fact,ok:!!f.ok}]));
}
export const words=r=>(r.ok?DID:WHY)[r.fact]||r.fact;
export function repeats(rows,now,days=14){
  const seen=new Map();
  for(const r of rows){if(r.ok||now-r.at>days*864e5)continue;const k=r.name+'|'+r.fact;seen.set(k,(seen.get(k)||0)+1);}
  return [...seen].filter(([,n])=>n>=3).sort((a,b)=>b[1]-a[1]).map(([k,times])=>{const [name,fact]=k.split('|');return {name,why:WHY[fact]||fact,times};});
}
export async function readAlertLog(env,now=Date.now()){
  const r=await fetch(FB+'/alertLog.json?orderBy=%22%24key%22&limitToLast=500&auth='+encodeURIComponent(env.FIREBASE_DB_SECRET),{signal:AbortSignal.timeout(12000)});
  if(!r.ok)throw new Error('Alert log could not be read');
  const rows=Object.values(await r.json()||{}).filter(x=>x?.at).sort((a,b)=>b.at-a.at);
  return {rows:rows.map(x=>({...x,what:words(x)})),repeats:repeats(rows,now)};
}
