// The alert log for signed-in staff. Read only.
import {json,staffSession} from '../server/staff-access.js';
import {readAlertLog} from '../server/alert-log.js';
export async function onRequestGet({request,env}){
  if(!await staffSession(request,env))return json({error:'Sign in to see the alert log.'},401);
  try{return json(await readAlertLog(env));}catch{return json({error:'The alert log could not connect.'},503);}
}
