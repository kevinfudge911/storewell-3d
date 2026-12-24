// The once-a-minute check. The clock worker (clock/worker.js) calls this. It takes no input and
// gives back only counts, so calling it can never create an alert, only finish real ones.
import {runAlerts} from '../server/alerts.js';
import {json,readData} from '../server/staff-access.js';
export async function onRequestPost({env}){
  try{return json(await runAlerts(env));}catch{return json({error:'The alert check could not finish.'},503);}
}
export async function onRequestGet({env}){
  try{const s=await readData('alertState',env);let texts='not connected';try{if(env.TEXTER)texts=await env.TEXTER.line();}catch{}return json({lastRun:s.lastRun||null,ok:Date.now()-(s.lastRun||0)<5*60*1000,texts});}
  catch{return json({ok:false},503);}
}
