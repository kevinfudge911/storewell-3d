// Delivery regression checks use only generated keys and intercepted provider requests.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import vm from 'node:vm';
import {JSDOM} from 'jsdom';
import * as push from '../functions/notify.js';
import * as email from '../functions/email.js';
import {sessionCookie} from '../server/staff-access.js';
const originalFetch=globalThis.fetch;
const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
const vapid=await crypto.subtle.exportKey('jwk',pair.privateKey);
const receiver=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);
const pub=Buffer.from(await crypto.subtle.exportKey('raw',receiver.publicKey)).toString('base64url');
const subscription=(name,endpoint,prefs)=>({staff:name,endpoint,keys:{p256dh:pub,auth:Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString('base64url')},...(prefs?{prefs}:{})});
const env={VAPID_PRIVATE_JWK:JSON.stringify(vapid),FIREBASE_DB_SECRET:'offline-test-secret',BREVO_API_KEY:'offline-test-provider'};
let requests=[];
const post=async({env,request})=>push.sendReport(await request.json(),env); // the sign-in check has its own test
globalThis.fetch=async(url,init={})=>{requests.push({url:String(url),init});if(String(url).includes('/pushSubs.json'))return Response.json({a:subscription('Kevin','https://fcm.googleapis.com/valid'),b:subscription('Mike','https://fcm.googleapis.com/disabled',{report:false}),c:subscription('Brad','https://fcm.googleapis.com/expired')});if(String(url).includes('/expired'))return new Response('',{status:410});return new Response('',{status:201});};
const request=d=>new Request('https://storewell.test/notify',{method:'POST',body:JSON.stringify(d)});
const health=await (await push.onRequestGet({env})).json();assert(health.configured&&health.publicKey);assert(!JSON.stringify(health).includes(vapid.d),'Health never reveals the private key');
let r=await post({env,request:request({type:'report',title:'Report — G2',body:'Unit G2 by Kevin'})});let d=await r.json();
assert.equal(d.sent,1);assert.equal(d.failed,1);assert.equal(d.skipped,1);assert.equal(d.expired,1);
const send=requests.find(x=>x.url.endsWith('/valid'));assert(send);assert.equal(new Headers(send.init.headers).get('Content-Encoding'),'aes128gcm');assert(new Headers(send.init.headers).get('Authorization').startsWith('vapid '));assert(send.init.body.byteLength>1000,'Notification has an encrypted payload');assert(!Buffer.from(send.init.body).toString().includes('Unit G2'),'Message is not plaintext');assert(requests.some(x=>x.init.method==='DELETE'),'Expired subscriptions are cleaned');
requests=[];r=await post({env,request:request({type:'report',title:'Report',recipients:['Kevin']})});d=await r.json();assert.equal(d.sent,1);assert(!requests.some(x=>x.url.endsWith('/expired')),'Reports honor selected staff recipients');
assert.equal((await post({env:{},request:request({type:'report',title:'Report'})})).status,503);
// Provider failures are actionable without leaking endpoints or cryptographic material.
globalThis.fetch=async(url)=>String(url).includes('/pushSubs.json')?Response.json({a:subscription('Brad','https://fcm.googleapis.com/private-device')}):new Response('VAPID credentials do not correspond to subscription private-device',{status:403});
r=await post({env,request:request({type:'report',title:'Diagnostic check',recipients:['Brad']})});d=await r.json();
assert.equal(r.status,502);assert.equal(d.failed,1);assert.deepEqual(d.failures,[{stage:'delivery',reason:'signing_key_mismatch',status:403,count:1}]);
assert(!JSON.stringify(d).includes('private-device'),'Diagnostic output does not disclose the subscription');
globalThis.fetch=async(url)=>{if(String(url).includes('/pushSubs.json'))return Response.json({a:subscription('Brad','https://fcm.googleapis.com/expired')});if(String(url).includes('/pushSubs/'))throw new Error('Cleanup offline');return new Response('',{status:410});};
d=await (await post({env,request:request({type:'report',title:'Expired device'})})).json();assert.equal(d.failed,1,'Cleanup failure does not count a delivery twice');
globalThis.fetch=async(url)=>{if(String(url).includes('/pushSubs.json'))return Response.json({a:subscription('Brad','https://fcm.googleapis.com/timeout')});throw new DOMException('Endpoint timed out','TimeoutError');};
d=await (await post({env,request:request({type:'report',title:'Timeout'})})).json();assert.equal(d.failures[0].reason,'timeout');assert.equal(d.failures[0].stage,'delivery');
// /email needs a signed-in staff session from the StoreWell page (Nov 19 2026).
const emailStaff={Kevin:{email:'kevin@example.test',pref:'email'}};
const staffCookie=(await sessionCookie('Kevin',emailStaff.Kevin,env)).split(';')[0];
const emailRequest=(d,headers={Origin:'https://storewell.test',Cookie:staffCookie})=>new Request('https://storewell.test/email',{method:'POST',headers,body:JSON.stringify(d)});
let providerCalls=0;
globalThis.fetch=async(url)=>{if(String(url).includes('/staffConfig.json'))return Response.json(emailStaff);providerCalls++;return Response.json({messageId:'should-not-send'},{status:201});};
r=await email.onRequestPost({env,request:emailRequest({to:'anyone@example.test',body:'Spam'},{Origin:'https://storewell.test'})});assert.equal(r.status,401,'No staff sign-in, no email');
r=await email.onRequestPost({env,request:emailRequest({to:'anyone@example.test',body:'Spam'},{Origin:'https://evil.test',Cookie:staffCookie})});assert.equal(r.status,403,'Other sites cannot send through StoreWell');
r=await email.onRequestPost({env,request:emailRequest({to:'anyone@example.test',body:'Spam'},{Origin:'https://storewell.test',Cookie:staffCookie.slice(0,-3)+'abc'})});assert.equal(r.status,401,'A forged staff cookie cannot send');
assert.equal(providerCalls,0,'Rejected sends never reach the email provider');
globalThis.fetch=async(url)=>String(url).includes('/staffConfig.json')?Response.json(emailStaff):Response.json({code:'unauthorized'},{status:401});
r=await email.onRequestPost({env,request:emailRequest({to:'staff@example.test',body:'Report'})});assert.equal(r.status,502);assert.equal((await r.json()).success,false,'Provider rejection is an HTTP failure');
let payload;
globalThis.fetch=async(url,init)=>{if(String(url).includes('/staffConfig.json'))return Response.json(emailStaff);payload=JSON.parse(init.body);return Response.json({messageId:'offline-message-id'},{status:201});};
r=await email.onRequestPost({env,request:emailRequest({to:'staff@example.test',body:'<script>unsafe</script>'})});assert.equal((await r.json()).messageId,'offline-message-id');assert(!payload.htmlContent.includes('<script>'),'Plain text HTML fallback is escaped');
// Exercise the real report modal: partial failures retain data and retry only pending recipients.
const dom=new JSDOM('<body></body>',{url:'https://storewell.test',runScripts:'outside-only'}),w=dom.window;
w.__swCheckLogin=()=>'Offline test';w.AbortSignal.timeout=()=>undefined;
w._loadStaffConfig=async()=>({Kevin:{email:'kevin@example.test',pref:'email'},Mike:{email:'mike@example.test',pref:'email'},Brad:{email:'brad@example.test',pref:'none'}});
const initial={label:'G2',from:'Rented',to:'Locked out',t:100};const newer={label:'G3',from:'Empty',to:'Rented',t:200};
w.__swApp={state:{sessionLog:[initial],staffName:'Offline test'},setState(v){Object.assign(this.state,v);}};
let emails=[],attempt=0;
w.fetch=async(url,init)=>{if(String(url).includes('staffConfig'))return {ok:true,json:async()=>({Kevin:{email:'kevin@example.test',pref:'email'},Mike:{email:'mike@example.test',pref:'email'},Brad:{pref:'none'}})};const to=JSON.parse(init.body).to;emails.push(to);const success=to!=='mike@example.test'||attempt>0;return {ok:success,json:async()=>({success,messageId:success?'test-message':undefined,error:'Provider offline'})};};
const staff=fs.readFileSync(new URL('../src/staff.js',import.meta.url),'utf8');
w.eval(staff.slice(staff.indexOf('async function _sendEmail('),staff.indexOf('\nfunction _toast(')));
w.eval(staff.slice(staff.indexOf('window.__swSaveReport=function(){'),staff.indexOf('// Joystick repositioning')));
w.__swSaveReport({auto:false});await new Promise(r=>setTimeout(r,10));await w.document.querySelector('#sw-sr-send').onclick();
assert(emails.includes('brad@example.test'),'Every report includes Brad email even when his notification preference is none');
const bradRow=[...w.document.querySelectorAll('#sw-sr-contacts label')].find(el=>el.textContent.startsWith('Brad'));
assert(bradRow.querySelector('input').checked&&bradRow.querySelector('input').disabled,'Brad email is required, not an optional recipient');
assert.equal(w.__swApp.state.sessionLog.length,1,'Email failure retains the report');assert(w.document.querySelector('#sw-sr-status').textContent.includes('Still pending'));
w.__swApp.state.sessionLog.push(newer);attempt++;await w.document.querySelector('#sw-sr-send').onclick();
assert.equal(emails.filter(e=>e==='kevin@example.test').length,1,'Retry does not duplicate an accepted email');assert.equal(emails.filter(e=>e==='mike@example.test').length,2);assert.equal(w.__swApp.state.sessionLog.length,1);assert.equal(w.__swApp.state.sessionLog[0],newer,'Finishing a report preserves changes made during delivery');
assert.equal(emails.filter(e=>e==='brad@example.test').length,1,'Other recipient retries do not resend Brad email');
// A stalled first recipient cannot prevent Brad's full report from starting.
w._loadStaffConfig=async()=>({Kevin:{email:'kevin@example.test',pref:'email'},Mike:{pref:'text'},Brad:{email:'brad@example.test',pref:'push'}});
let releaseKevin;const mailBodies=[];let mikeFails=true;
w.__swNotifyReport=async(body,names)=>{if(names[0]==='Mike'&&mikeFails)throw new Error('Device unavailable');return {sent:1};};
w.fetch=async(url,init)=>{const data=JSON.parse(init.body);mailBodies.push(data);if(data.to==='kevin@example.test')await new Promise(resolve=>releaseKevin=resolve);return {ok:true,json:async()=>({success:true,messageId:'offline-report'})};};
w.__swSaveReport({auto:false});await new Promise(r=>setTimeout(r,10));const sending=w.document.querySelector('#sw-sr-send').onclick();await new Promise(r=>setTimeout(r,0));
assert(mailBodies.some(d=>d.to==='brad@example.test'&&d.body.includes('G3: Empty → Rented')),'Brad full report is submitted while the earlier recipient is still pending');
releaseKevin();await sending;assert.equal(w.__swApp.state.sessionLog.length,1,'Push failure keeps the report pending');
// Reopening after a refresh restores accepted email receipts rather than resending.
delete w.__swApp._reportAcceptedWho;delete w.__swApp._reportAccepted;delete w.__swApp._reportOutboxWho;delete w.__swApp._reportOutbox;mikeFails=false;
w.__swSaveReport({auto:false});await new Promise(r=>setTimeout(r,10));await w.document.querySelector('#sw-sr-send').onclick();
assert.equal(mailBodies.filter(d=>d.to==='brad@example.test').length,1,'Reloaded retry does not duplicate Brad accepted email');
assert.equal(w.__swApp.state.sessionLog.length,0,'Report clears only after all required deliveries are accepted');
// A working push does not stand in for Brad's required email.
w._loadStaffConfig=async()=>({Kevin:{pref:'none'},Mike:{pref:'none'},Brad:{email:'brad@example.test',pref:'both'}});
w.__swApp.state.sessionLog=[{...initial,t:300}];let emailFails=true,emailAttempts=0,pushAttempts=0;
w.fetch=async()=>{emailAttempts++;return {ok:!emailFails,json:async()=>({success:!emailFails,error:'Email service unavailable'})};};
w.__swNotifyReport=async()=>{pushAttempts++;return {sent:1};};
w.__swSaveReport({auto:false});await new Promise(r=>setTimeout(r,10));await w.document.querySelector('#sw-sr-send').onclick();
assert.equal(w.__swApp.state.sessionLog.length,1);assert(w.document.querySelector('#sw-sr-status').textContent.includes('Brad email: Email service unavailable'));
emailFails=false;await w.document.querySelector('#sw-sr-send').onclick();
assert.equal(emailAttempts,2);assert.equal(pushAttempts,1,'Retry sends the missing email without duplicating the accepted push');assert.equal(w.__swApp.state.sessionLog.length,0);
// One tap sends without a chooser, duplicate taps reuse loading/sending, and
// later visits show acceptance evidence without sending an empty report.
w._loadStaffConfig=async()=>({Kevin:{pref:'none'},Mike:{pref:'none'},Brad:{email:'brad@example.test',pref:'email'}});
w.__swApp.state.sessionLog=[{label:'C3',from:'Empty',to:'Ready to Rent',t:400,eventId:'sample-c3'}];
let releaseSend,autoCalls=0;
w.fetch=async()=>{autoCalls++;await new Promise(resolve=>releaseSend=resolve);return {ok:true,json:async()=>({success:true,messageId:'offline-auto'})};};
const fixtureTablet=w.document.createElement('div');fixtureTablet.id='sw-tablet';fixtureTablet.style.setProperty('--ui','2');fixtureTablet.innerHTML='<footer class="tablet-bottom"></footer>';w.document.body.append(fixtureTablet);fixtureTablet.firstElementChild.getBoundingClientRect=()=>({top:w.innerHeight-230,height:180});
const firstNotice=w.__swSaveReport();assert(firstNotice.style.bottom.includes('242px'),'Notice clears the actual scaled footer');assert(firstNotice.firstElementChild.getAttribute('style').includes('zoom:2'),'Wide low-density report text matches the tablet');fixtureTablet.remove();assert.equal(w.__swSaveReport(),firstNotice,'Double tap while loading reuses one operation');
await new Promise(r=>setTimeout(r,10));assert.equal(autoCalls,1,'A single tap starts Brad email');
assert.equal(w.__swSaveReport(),firstNotice,'Double tap while sending cannot duplicate delivery');
assert(w.document.querySelector('#sw-sr-contacts').hidden,'The one-tap flow has no recipient chooser');
assert(!w.document.querySelector('#sw-sr-save'),'No Save only action can clear pending data');
w.document.querySelector('#sw-sr-close').click();assert.equal(w.__swApp.state.sessionLog.length,1,'Dismissing while sending preserves unsent data');
w.__swSaveReport();assert(firstNotice.isConnected,'A repeated tap restores the same in-flight status');
releaseSend();await new Promise(r=>setTimeout(r,10));assert.equal(w.__swApp.state.sessionLog.length,0);
assert(w.document.querySelector('#sw-sr-status').textContent.includes('Sent: Brad email'));
w.__swSaveReport();await new Promise(r=>setTimeout(r,0));assert.equal(autoCalls,1,'Empty queue never repeats the last report');
assert(w.document.querySelector('#sw-sr-status').textContent.includes('Last report accepted'));
// Keep a failed report snapshot stable if a newer change is made before reopening.
w.__swApp.state.sessionLog=[{...initial,t:500}];let partialFails=true;const reopenEmails=[];
w._loadStaffConfig=async()=>({Kevin:{pref:'none'},Mike:{email:'mike@example.test',pref:'email'},Brad:{email:'brad@example.test',pref:'email'}});
w.fetch=async(url,init)=>{const data=JSON.parse(init.body);reopenEmails.push(data);const ok=data.to!=='mike@example.test'||!partialFails;return {ok,json:async()=>({success:ok,messageId:ok?'offline-reopen':undefined,error:'Offline fixture'})};};
w.__swSaveReport();await new Promise(r=>setTimeout(r,10));assert.equal(w.__swApp.state.sessionLog.length,1);
w.__swApp.state.sessionLog.push({...newer,t:600});delete w.__swApp._reportAcceptedWho;delete w.__swApp._reportAccepted;delete w.__swApp._reportOutboxWho;delete w.__swApp._reportOutbox;partialFails=false;
w.__swSaveReport();await new Promise(r=>setTimeout(r,10));
assert.equal(reopenEmails.filter(x=>x.to==='brad@example.test').length,1,'Reopening with newer pending changes does not duplicate an accepted report');
assert.equal(w.__swApp.state.sessionLog.length,1);assert.equal(w.__swApp.state.sessionLog[0].t,600,'Newer changes stay pending for the next report');
// A storage/quota failure still preserves the retry snapshot in this session.
const originalSetItem=w.Storage.prototype.setItem;w.Storage.prototype.setItem=function(key,value){if(key.startsWith('sw_report_outbox:'))throw new Error('Storage full');return originalSetItem.call(this,key,value);};
w.__swApp.state.sessionLog=[{...initial,t:700}];reopenEmails.length=0;partialFails=true;
w.__swSaveReport();await new Promise(r=>setTimeout(r,10));w.__swApp.state.sessionLog.push({...newer,t:800});partialFails=false;
w.__swSaveReport();await new Promise(r=>setTimeout(r,10));
assert.equal(reopenEmails.filter(x=>x.to==='brad@example.test').length,1,'Outbox storage failure cannot resend an accepted report on reopening');
assert.equal(w.__swApp.state.sessionLog.length,1);assert.equal(w.__swApp.state.sessionLog[0].t,800);
w.Storage.prototype.setItem=originalSetItem;
// A missing local queue is not claimed as earlier delivery evidence.
w.__swApp.state.sessionLog=[];w.localStorage.removeItem('sw_last_report_result:Offline test');w.__swSaveReport();
assert(w.document.querySelector('#sw-sr-status').textContent.includes('does not confirm an earlier report was sent'));
// Retained report entry points open the same reviewed flow and cannot clear data early.
let opened=0;const openReport=w.__swSaveReport;w.__swSaveReport=()=>opened++;
w.eval(staff.slice(staff.indexOf('window.__swStaffReport=async function('),staff.indexOf('window.__swChatRead=')));
await w.__swStaffReport('Kevin',[initial]);assert.equal(opened,1);w.__swSaveReport=openReport;
// The staff test button targets only its signed-in owner and distinguishes a
// service accepting a request from an actual eligible receiving device.
const testRequests=[];
w.fetch=async(url,init)=>{testRequests.push(JSON.parse(init.body));return {ok:true,json:async()=>({success:true,sent:0,failed:0})};};
w.eval(fs.readFileSync(new URL('../public/notifications.js',import.meta.url),'utf8'));
await w.__swTestNotif();
assert.deepEqual([...testRequests[0].recipients],['Offline test'],'Testing alerts never broadcasts to the whole team');
assert(w.document.querySelector('#sw-alert-notice').textContent.startsWith('No device'),'Zero recipients are not presented as successful delivery');
await w.__swNotifyStatus('flashred','C2','Offline test','saved-history-id',123);
assert(w.document.querySelector('#sw-alert-notice').textContent.includes('Nobody has Lock It alerts turned on yet'),'Zero eligible devices are visible after a saved lock');
assert.equal(testRequests[1].unit,'C2');assert.equal(testRequests[1].eventId,'saved-history-id','The client forwards the saved activity identity');assert.equal(testRequests[1].eventAt,123,'Ordering uses the saved entry timestamp');
w.__swCheckLogin=()=>false;await w.__swTestNotif();assert.equal(testRequests.length,2,'An unsigned visitor cannot send a staff test');
// The new tablet shortcut uses the real device subscription path and retains preferences.
w.document.body.insertAdjacentHTML('beforeend','<button id="sw-tablet-notifications">Notifications</button>');
w.__swCheckLogin=()=>'Offline test';
Object.defineProperty(w.crypto,'subtle',{value:globalThis.crypto.subtle});w.TextEncoder=TextEncoder;
let permissionPrompts=0,subscriptions=0,currentSubscription=null;const subscriptionSaves=[];
w.Notification={permission:'default',requestPermission:async()=>{permissionPrompts++;w.Notification.permission='granted';return 'granted';}};
w.PushManager=function(){};
const registration={pushManager:{getSubscription:async()=>currentSubscription,subscribe:async()=>{subscriptions++;currentSubscription={endpoint:'https://push.example.test/device',toJSON:()=>({endpoint:'https://push.example.test/device',keys:{p256dh:'fixture-key',auth:'fixture-auth'}})};return currentSubscription;}}};
Object.defineProperty(w.navigator,'serviceWorker',{value:{register:async()=>registration,ready:Promise.resolve(registration)},configurable:true});
w.fetch=async(url,init)=>{if(url==='/notify')return {ok:true,json:async()=>({configured:true,publicKey:'cHVibGlj'})};assert.equal(url,'/push-subscription');subscriptionSaves.push(JSON.parse(init.body));return {ok:true,json:async()=>({success:true,id:createHash('sha256').update(subscriptionSaves.at(-1).subscription.endpoint).digest('hex').slice(0,24),staff:'Offline test',prefs:{flashred:true,flashgreen:false,report:true}})};};
await w.__swBellTap({embedded:true});
assert.equal(permissionPrompts,1);assert.equal(subscriptions,1);assert.equal(w.document.querySelector('#sw-tablet-notifications').dataset.subscribed,'true');
assert(w.document.querySelector('#sw-pref-panel'),'A successful subscription opens device preferences');
assert.equal(w.document.querySelectorAll('#sw-pref-panel input[type=checkbox]').length,10);
assert(!('prefs' in subscriptionSaves[0]),'Subscribing does not replace saved device preferences with defaults');
await w.__swBellTap({embedded:true});assert.equal(subscriptions,1,'Reopening Notifications reuses the existing device subscription');
w.Notification.permission='denied';w.Notification.requestPermission=async()=>'denied';
await assert.rejects(w.__swBellTap({embedded:true}),/StoreWell notifications are blocked/,'The tablet receives the real permission error instead of an empty tool window');
assert.equal(w.document.querySelector('#sw-tablet-notifications').dataset.subscribed,'false');
w.document.querySelector('#sw-pref-panel')?.remove();
// Editing one contact field cannot replace the team configuration or erase keys.
let contactPatch,contactSaves=0;
w.__swCheckLogin=()=>'Offline test';w.__swRequireStaff=async()=>{};
w.fetch=async(url,init)=>{assert.equal(url,'/staff-contacts');assert.equal(init.method,'PATCH');const c=JSON.parse(init.body).contacts[0];contactPatch=Object.fromEntries(Object.entries(c).filter(([key])=>key!=='name').map(([key,value])=>[c.name+'/'+key,value]));contactSaves++;return {ok:true,json:async()=>({success:true})};};
w.eval(staff.slice(staff.indexOf('window.__swAdminSave=async function('),staff.indexOf('window.__swStaffReport=async function(')));
await w.__swAdminSave([{name:'Kevin',email:'owner@example.test'}],'');
assert.deepEqual(Object.keys(contactPatch),['Kevin/email'],'The patch contains only the edited field, preserving all other staff and settings');
assert.equal(contactPatch['Kevin/email'],'owner@example.test');
await assert.rejects(w.__swAdminSave([{name:'Brad',email:'invalid'}]),/valid email/);
assert.equal(contactSaves,1,'Invalid addresses never reach the database');
w.fetch=async()=>{throw new Error('Connection interrupted');};
await assert.rejects(w.__swAdminSave([{name:'Kevin',phone:'5550100'}]),/Connection interrupted/,'A rejected save is not reported as successful');
dom.window.close();
// The service worker displays the actual event payload rather than a shared database record.
const events={},shown=[];const scope={addEventListener:(name,fn)=>events[name]=fn,registration:{showNotification:async(...args)=>shown.push(args)}};
vm.runInNewContext(fs.readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self:scope,URL,Response});
let pending;events.push({data:{json:()=>({title:'Unit C12',body:'Lock removed',tag:'test-1'})},waitUntil:p=>pending=p});await pending;assert.equal(shown[0][0],'Unit C12');assert.equal(shown[0][1].body,'Lock removed');
globalThis.fetch=originalFetch;
console.log('PASS: encrypted push payloads, device preferences, selected recipients, expired subscriptions, truthful email failures, retry preservation and service worker messages. No live messages sent.');
