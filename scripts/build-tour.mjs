// Dec 24 2026 (Kevin): a link to share with family. The same lot to walk around, made from index.html on every
// build so it never falls behind. No sign-in, no staff pieces, pretend lock colors, and it talks to nobody:
// it can't read or change a real lock, a saved status, or anything kept by the staff app on the same phone.
import { readFileSync, writeFileSync } from 'node:fs';
const at = p => new URL(`../public/${p}`, import.meta.url);
let html = readFileSync(at('index.html'), 'utf8');
const swap = (a, b) => { if (html.split(a).length !== 2) throw new Error(`Tour build: expected exactly one "${a.slice(0, 60)}"`); html = html.replace(a, () => b); };

for (const f of ['staff.bundle', 'notifications', 'lock-controls', 'voice-commands', 'command-tablet', 'tablet-hands']) swap(`<script src="/${f}.js" defer></script>`, '');
swap('<link rel="manifest" href="/manifest.json">', '');
swap('<title>StoreWell Command Center</title>', '<title>Take a walk around StoreWell</title>\n<meta name="robots" content="noindex">\n<meta property="og:title" content="Take a walk around StoreWell">\n<meta property="og:description" content="Walk the lot, see folks moving in, and tap a door to look inside.">');
swap('immersive command bridge, live unit inventory and 3D property navigation.', 'take a walk around the lot.');
swap('_statusOf(label){', '_statusOf(label){ return window.__swPretend(label);');
swap('async setStatus(label, st){', 'async setStatus(label, st){ return false;');

const quiet = `<script>
(()=>{
  // Its own scratch memory, so a staff phone's saved things are never touched.
  const box=new Map(),mem={getItem:k=>box.has(String(k))?box.get(String(k)):null,setItem:(k,v)=>{box.set(String(k),String(v));},removeItem:k=>{box.delete(String(k));},clear:()=>box.clear(),key:i=>[...box.keys()][i]??null,get length(){return box.size;}};
  try{Object.defineProperty(window,'localStorage',{value:mem,configurable:true});}catch{}
  // Only this site's own pictures and models may load. Nothing is sent.
  const real=window.fetch.bind(window),ours=u=>{try{const x=new URL(u,location.href);return x.origin===location.origin&&/\\.(js|css|glb|webp|png|jpg|svg|json|woff2?|mp3)$/.test(x.pathname);}catch{return false;}};
  window.fetch=(u,o={})=>{const url=typeof u==='string'?u:u.url||String(u),how=(o.method||u.method||'GET').toUpperCase();return how==='GET'&&(ours(url)||/^(blob|data):/.test(url))?real(u,o):Promise.reject(new Error('Look only'));};
  window.EventSource=function(){this.close=()=>{};this.addEventListener=()=>{};};
  window.WebSocket=function(){this.close=()=>{};this.send=()=>{};this.addEventListener=()=>{};};
  navigator.sendBeacon=()=>false;
  window.__swTour=true;
  // Pretend colors: mostly rented, a few locked out. Not the real ones.
  window.__swPretend=l=>{let h=7;for(const c of String(l||''))h=(h*31+c.charCodeAt(0))%997;return h%13===4?'red':'green';};
  // Tap a door or its light to see inside. Red ones stay shut.
  window.__swCycleNext=l=>{const a=window.__swApp,q=window.__swLotLife?.rooms().find(r=>r.label===l);if(!a||!q||a._statusOf(l)==='red')return;if(!q.rec.open&&q.rec.target<.9)return;a._toggle(q.rec);};
})();
</script>
<style>
#sw-cmd-tab,.sw-tab:has(+ #sw-cmd-tab){display:none!important}
#tour-tip{position:fixed;left:0;right:0;bottom:calc(14px + env(safe-area-inset-bottom));text-align:center;font:700 17px 'Segoe UI',Arial,sans-serif;color:#fff;text-shadow:0 1px 3px #000,0 0 8px #000;pointer-events:none;z-index:50;transition:opacity 1.5s}
</style>
`;
swap('<script src="/vendor/three.min.js"></script>', quiet + '<script src="/vendor/three.min.js"></script>');
swap('</body>', `<div id="tour-tip">Walk in the gate. Tap a green door to look inside.</div>
<script>setTimeout(()=>{document.getElementById('tour-tip').style.opacity=0;},14000);</script>
</body>`);
writeFileSync(at('tour.html'), html);
console.log('Tour page built.');
