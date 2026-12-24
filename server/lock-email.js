// Lock action emails: every staff member gets Lock It / Lock Off alerts the way
// they chose under Team > Notify Via, not only by push. Added Nov 18 2026 after
// Brad set E16 to Lock Off and got nothing while Kevin's phone did.
import {STAFF,readData} from './staff-access.js';
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^\S+@\S+\.\S+$/.test(s);
const escape=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
// Who should get an email for this event. pushByStaff[name] = {eligible, sent}.
export function emailRecipients(config,pushByStaff,only){
  const out=[];
  for(const name of STAFF){
    if(only&&!only.has(name.toLowerCase()))continue;
    const c=config?.[name]||{},pref=c.pref||'email';
    if(pref==='none'||!validEmail(c.email))continue;
    const p=pushByStaff[name]||{devices:0,eligible:0,sent:0};
    // Email only / Email + push always email. Push choosers get email when no
    // device of theirs received it (no device, or every delivery failed), but not
    // when they switched this alert off on every device they have.
    if(pref==='email'||pref==='both'||p.devices===0||(p.eligible>0&&p.sent===0))out.push({name,email:c.email});
  }
  return out;
}
// The words of one lock email.
export function lockEmailWords({label,unit,done,to,who,at}){
  const when=new Date(at).toLocaleString('en-US',{timeZone:'America/Chicago',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})+' CT';
  const subject=label+' - Unit '+unit,by=done?'Now '+String(to).slice(0,30)+'. Done by ':'Set by ';
  return {subject,text:subject+'\n'+by+who+', '+when+'.\n\nOpen StoreWell: https://storewell-3d.pages.dev',
    html:'<p style="font:16px Arial"><b>'+escape(subject)+'</b><br>'+escape(by)+escape(who)+', '+escape(when)+'.</p><p><a href="https://storewell-3d.pages.dev">Open StoreWell</a></p>'};
}
// True only when the email service took it.
export async function sendStaffEmail(env,person,{subject,text,html}){
  if(!env.BREVO_API_KEY||!validEmail(person.email))return false;
  try{
    const res=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',signal:AbortSignal.timeout(15000),headers:{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json',accept:'application/json'},
      body:JSON.stringify({sender:{name:'StoreWell Storage',email:'kevin.fudge911@gmail.com'},to:[{email:person.email,name:person.name}],subject,textContent:text,htmlContent:html})});
    const out=await res.json().catch(()=>({}));return !!(res.ok&&out.messageId);
  }catch{return false;}
}

// A phone's push signup was refused as gone (404/410) and removed. Tell its owner once.
export async function sendDeviceDroppedEmails(names,env){
  if(!env.BREVO_API_KEY||!names.length)return [];
  const config=await readData('staffConfig',env);const sent=[];
  await Promise.all(names.filter(n=>STAFF.includes(n)).map(async name=>{
    const c=config?.[name]||{};if(c.pref==='none'||!validEmail(c.email))return;
    const text='Your phone stopped getting StoreWell alerts (the phone dropped its alert signup).\n\nTo turn them back on: open StoreWell on your phone, sign in, tap Alerts, tap Allow, and keep Lock It, Lock Off and Reports checked.\n\nOpen StoreWell: https://storewell-3d.pages.dev';
    try{const res=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',signal:AbortSignal.timeout(15000),headers:{'api-key':env.BREVO_API_KEY,'Content-Type':'application/json',accept:'application/json'},
      body:JSON.stringify({sender:{name:'StoreWell Storage',email:'kevin.fudge911@gmail.com'},to:[{email:c.email,name}],subject:'StoreWell alerts are off on your phone',textContent:text,htmlContent:'<p style="font:16px Arial">'+escape(text).replace(/\n/g,'<br>')+'</p>'})});
      if(res.ok)sent.push(name);}catch{}
  }));
  return sent;
}
