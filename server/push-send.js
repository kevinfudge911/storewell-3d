// One place that knows how to push an alert to one device. Used by reports (functions/notify.js)
// and by saved lock changes (server/alerts.js).
import { buildPushPayload } from '@block65/webcrypto-web-push';
import {makeReceipt} from '../functions/push-receipt.js';
import {logPush} from './push-log.js';
import {FB} from './staff-access.js';
export const DEFAULT_PREFS={flashred:true,flashgreen:true,report:true};
export const STATUS_LABEL={blue:'Reserved',red:'Late',white:'Empty',black:'Not rentable',green:'Rented',yellow:'Rented · No Lock',flashred:'Lock It',flashgreen:'Lock Off',purple:'Ready to Rent'};
export const DONE_TO=new Set(['red','green','blue','yellow','purple','white','black']);
// A saved change away from Lock It / Lock Off to a settled status is that lock job finished.
export function lockJobDone(d,record){
  if(!DONE_TO.has(d.type)||record?.to!==STATUS_LABEL[d.type])return null;
  if(record.from==='Lock It')return {flash:'flashred',label:'Lock It done'};
  if(record.from==='Lock Off')return {flash:'flashgreen',label:'Lock Off done'};
  return null;
}
const decode=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const encode=a=>btoa(String.fromCharCode(...a)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
export function vapid(env){
  const k=typeof env.VAPID_PRIVATE_JWK==='string'?JSON.parse(env.VAPID_PRIVATE_JWK):env.VAPID_PRIVATE_JWK;
  if(!k?.d||!k?.x||!k?.y||k.crv!=='P-256')throw new Error('Push signing key is not configured');
  const publicKey=encode(new Uint8Array([4,...decode(k.x),...decode(k.y)]));
  return {publicKey,privateKey:k.d,subject:'mailto:kevin.fudge911@gmail.com'};
}
export function db(path,env){if(!env.FIREBASE_DB_SECRET)throw new Error('Notification database is not configured');return `${FB}/${path}.json?auth=${encodeURIComponent(env.FIREBASE_DB_SECRET)}`;}
function endpointAllowed(endpoint){
  try{const u=new URL(endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&(!u.port||u.port==='443')&&(/(^|\.)push\.apple\.com$/.test(u.hostname)||/(^|\.)notify\.windows\.com$/.test(u.hostname)||/(^|\.)push\.services\.mozilla\.com$/.test(u.hostname)||['fcm.googleapis.com','android.googleapis.com','web.push.apple.com'].includes(u.hostname));}catch{return false;}
}
function failureReason(error){
  if(error?.name==='TimeoutError'||error?.name==='AbortError')return 'timeout';
  if(['DataError','OperationError','NotSupportedError','InvalidAccessError'].includes(error?.name))return 'invalid_crypto_key';
  return 'request_failed';
}
async function providerReason(response){
  // Return a fixed diagnostic code, never a provider body, endpoint or key.
  const detail=(await response.text().catch(()=>'')).slice(0,4096).toLowerCase();
  if(response.status===404||response.status===410)return 'subscription_expired';
  if(/vapid/.test(detail)&&/do not correspond|mismatch|does not match/.test(detail))return 'signing_key_mismatch';
  if(response.status===401||response.status===403)return 'provider_auth_rejected';
  if(response.status===429)return 'provider_rate_limited';
  if(response.status>=500)return 'provider_unavailable';
  return 'provider_rejected';
}
// Nov 26 2026: send like Ohana Home, the family app whose alerts land: high urgency so a
// sleeping Android phone gets it now (FCM high priority), kept 24 hours instead of 1 hour
// so a phone that is off or out of signal still gets it later, and one retry when the
// push service does not answer or is busy.
export const PUSH_OPTIONS={ttl:86400,urgency:'high'};
async function deliver(endpoint,payload){
  const send=()=>fetch(endpoint,{...payload,redirect:'manual',signal:AbortSignal.timeout(12000)});
  let response;
  try{response=await send();}catch(error){if(error?.name!=='TimeoutError'&&error?.name!=='AbortError'&&error?.name!=='TypeError')throw error;return send();}
  if(response.status===429||response.status>=500)return send();
  return response;
}
// Push one message to one saved device. Returns {ok} or {ok:false, stage, reason, status, gone}.
export async function pushToDevice(id,sub,message,notificationId,keys,env){
  if(!endpointAllowed(sub?.endpoint)||!sub.keys?.p256dh||!sub.keys?.auth)return {ok:false,stage:'subscription',reason:'invalid_subscription'};
  let stage='receipt';
  try{
    const receipt=await makeReceipt(notificationId,id,sub.staff,env);
    stage='encryption';const payload=await buildPushPayload({data:JSON.stringify({...message,receipt}),options:PUSH_OPTIONS},sub,keys);
    stage='delivery';const response=await deliver(sub.endpoint,payload);
    if(response.ok)return {ok:true};
    const gone=response.status===410,out={ok:false,stage,reason:await providerReason(response),status:response.status,gone};
    // Only a real 410 (gone) retires a signup, and only after its dead copy is confirmed saved.
    if(gone){
      let kept=false;
      try{const r=await fetch(db('pushDead/'+encodeURIComponent(id),env),{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint,keys:sub.keys,staff:sub.staff||null,prefs:sub.prefs||DEFAULT_PREFS,droppedAt:Date.now()}),signal:AbortSignal.timeout(8000)});kept=r.ok;}catch{}
      if(kept){
        try{await fetch(db('pushSubs/'+encodeURIComponent(id),env),{method:'DELETE',signal:AbortSignal.timeout(8000)});}catch{/* A cleanup failure must not count the same delivery twice. */}
        await logPush(env,{event:'dropped',staff:sub.staff,id,endpoint:sub.endpoint,status:410});
      }
    }
    return out;
  }catch(error){return {ok:false,stage,reason:failureReason(error)};}
}
