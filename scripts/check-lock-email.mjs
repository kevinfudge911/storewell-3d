// Lock It / Lock Off alerts reach every staff member the way they chose (Nov 18 2026).
// Offline only: Firebase, push and email providers are intercepted; nothing real is sent.
import assert from 'node:assert/strict';
import {emailRecipients,lockEmailWords} from '../server/lock-email.js';
import {sessionCookie} from '../server/staff-access.js';
import * as push from '../functions/notify.js';
const post=async({env,request})=>push.sendReport(await request.json(),env); // the sign-in check has its own test

// Who gets an email.
const cfg={Kevin:{email:'k@example.test',pref:'text'},Mike:{email:'m@example.test',pref:'both'},Brad:{email:'b@example.test',pref:'email'}};
let names=emailRecipients(cfg,{Kevin:{devices:1,eligible:1,sent:1}}).map(r=>r.name);
assert.deepEqual(names,['Mike','Brad'],'Email only and Email + push always email; a delivered push needs no email');
names=emailRecipients({...cfg,Brad:{email:'b@example.test',pref:'text'}},{Kevin:{devices:1,eligible:1,sent:1}}).map(r=>r.name);
assert(names.includes('Brad'),'A push chooser with no registered device is emailed instead');
names=emailRecipients({...cfg,Brad:{email:'b@example.test',pref:'text'}},{Brad:{devices:1,eligible:1,sent:0}}).map(r=>r.name);
assert(names.includes('Brad'),'A push chooser whose push failed is emailed instead');
names=emailRecipients({...cfg,Brad:{email:'b@example.test',pref:'text'}},{Brad:{devices:1,eligible:0,sent:0}}).map(r=>r.name);
assert(!names.includes('Brad'),'Turning this alert off on every device is respected');
names=emailRecipients({Brad:{email:'b@example.test',pref:'none'}},{}).map(r=>r.name);
assert.deepEqual(names,[],'No notifications means none');
names=emailRecipients({Brad:{pref:'email'}},{}).map(r=>r.name);
assert.deepEqual(names,[],'No saved email address, no email');

names=emailRecipients(cfg,{},new Set(['brad'])).map(r=>r.name);
assert.deepEqual(names,['Brad'],'A send aimed at one person emails only that person');

const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const receiver=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const pub=Buffer.from(await crypto.subtle.exportKey('raw',receiver.publicKey)).toString('base64url');
const env={VAPID_PRIVATE_JWK:JSON.stringify(await crypto.subtle.exportKey('jwk',pair.privateKey)),FIREBASE_DB_SECRET:'offline-test-secret',BREVO_API_KEY:'offline-test-provider'};
const staffConfig={Kevin:{email:'k@example.test',pref:'text'},Mike:{email:'m@example.test',pref:'none'},Brad:{email:'b@example.test',pref:'text'}};
const cookie=(await sessionCookie('Brad',staffConfig.Brad,env)).split(';')[0];
{
  const {lockJobDone}=push;
  assert.deepEqual(lockJobDone({type:'green'},{from:'Lock Off',to:'Rented'}),{flash:'flashgreen',label:'Lock Off done'});
  assert.deepEqual(lockJobDone({type:'red'},{from:'Lock It',to:'Late'}),{flash:'flashred',label:'Lock It done'});
  assert.equal(lockJobDone({type:'green'},{from:'Reserved',to:'Rented'}),null,'Routine changes are not lock jobs');
  assert.equal(lockJobDone({type:'flashgreen'},{from:'Lock It',to:'Lock Off'}),null,'A new action is not a finished job');
  assert.equal(lockJobDone({type:'green'},{from:'Lock Off',to:'Late'}),null,'History must match the saved status');
  const words=lockEmailWords({label:'Lock Off done',unit:'E16',done:true,to:'Rented',who:'Kevin',at:Date.now()});
  assert.equal(words.subject,'Lock Off done - Unit E16');assert.match(words.text,/Now Rented\. Done by Kevin, .* CT\./);
}
// The full path (who is pushed, emailed and texted, and never twice) is in check-server-alerts.mjs.
// Nov 19 2026: a dropped phone signup (410) is removed AND its owner is emailed once.
{
  let mailsTo=[],deleted=[],kept=[];const prev=globalThis.fetch;
  globalThis.fetch=async(url,init={})=>{
    const u=String(url);
    if(u.includes('/staffConfig.json'))return Response.json({Kevin:{email:'k@example.test',pref:'text'},Mike:{email:'m@example.test',pref:'none'},Brad:{email:'b@example.test',pref:'text'}});
    if(u.includes('/pushSubs.json'))return Response.json({b:{staff:'Brad',prefs:{report:true},endpoint:'https://fcm.googleapis.com/gone',keys:{p256dh:pub,auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')}}});
    if(u.includes('/pushSubs/b.json')&&init.method==='DELETE'){deleted.push('b');return Response.json(null);}
    if(u.includes('/pushDead/b.json')&&init.method==='PUT'){kept.push(JSON.parse(init.body).staff);return Response.json({});}
    if(u.startsWith('https://fcm.googleapis.com/gone'))return new Response('',{status:410});
    if(u==='https://api.brevo.com/v3/smtp/email'){mailsTo.push(JSON.parse(init.body).to[0].email);return Response.json({messageId:'offline'},{status:201});}
    return prev(url,init);
  };
  const r=await (await post({env,request:new Request('https://storewell.test/notify',{method:'POST',body:JSON.stringify({type:'report',title:'Report',body:'x',recipients:['Brad']})})})).json();
  assert.deepEqual(deleted,['b'],'The dead signup is removed');assert.deepEqual(kept,['Brad'],'A dead copy is kept so the phone can renew itself');
  assert.deepEqual(r.droppedNotified,['Brad']);assert.deepEqual(mailsTo,['b@example.test'],'Brad is told his phone alerts stopped');
  globalThis.fetch=prev;console.log('PASS dropped phone signups email their owner');
}
