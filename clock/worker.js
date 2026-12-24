// StoreWell alert clock: once a minute, tell StoreWell to look for alerts it still owes someone.
const run=()=>fetch('https://storewell-3d.pages.dev/alerts-run',{method:'POST',signal:AbortSignal.timeout(50000)});
export default {
  async scheduled(event,env,ctx){ctx.waitUntil(run().then(async r=>console.log(r.status,(await r.text()).slice(0,200))));},
  fetch:()=>new Response('StoreWell alert clock'),
};
