/* Dec 25 2026 (Kevin): cars on the lot drive like real cars. Keep right, pass with room to spare, go around
   what is parked, back up when it is tight, wait at the road, and stop for people.
   A vehicle may only roll onto ground it has claimed, and nobody can claim ground somebody else holds,
   so two vehicles can never end up inside each other. Picture only: nothing here touches a lock or a status. */
window.__swLotTraffic=(app,S,ROAD)=>{
  'use strict';
  const PI=Math.PI,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const STEP=.5,BRAKE=5;

  /* ---------- shapes on the ground ---------- */
  const box=(x,z,h,l,w)=>({x,z,s:Math.sin(h),c:Math.cos(h),l,w});
  function hit(a,b,m=0){
    const dx=b.x-a.x,dz=b.z-a.z,R=a.l+a.w+b.l+b.w+m;if(dx*dx+dz*dz>R*R)return false;
    const k=Math.abs(a.s*b.s+a.c*b.c),q=Math.abs(a.s*b.c-a.c*b.s);
    return Math.abs(dx*a.s+dz*a.c)<a.l+b.l*k+b.w*q+m&&Math.abs(dx*a.c-dz*a.s)<a.w+b.l*q+b.w*k+m&&Math.abs(dx*b.s+dz*b.c)<b.l+a.l*k+a.w*q+m&&Math.abs(dx*b.c-dz*b.s)<b.w+a.l*q+a.w*k+m;
  }
  const walls=()=>S.walls??=[...app.solids,...app.walls.filter(w=>!w.gate)].map(r=>box((r.x0+r.x1)/2,(r.z0+r.z1)/2,0,(r.z1-r.z0)/2,(r.x1-r.x0)/2));
  function size(t){if(!t.ax){t.ax=Math.abs(t.wheels[2].position.z);t.hl=(t.len||6.5)/2+.12;t.hw=t.truck?1.2:(t.w||1.9)/2+.12;}return t;}
  const rear=t=>{size(t);return {x:t.g.position.x-Math.sin(t.h)*t.ax,z:t.g.position.z-Math.cos(t.h)*t.ax,h:t.h};};
  const at=(t,p)=>box(p.x+Math.sin(p.h)*t.ax,p.z+Math.cos(p.h)*t.ax,p.h,t.hl,t.hw);
  const hitch=(t,p,h)=>{const k=t.ax-(t.len/2+.15),x=p.x+Math.sin(p.h)*k,z=p.z+Math.cos(p.h)*k;return box(x-Math.sin(h)*2.1,z-Math.cos(h)*2.1,h,2.15,1.2);};
  // Where a vehicle is right now, trailer and all.
  function body(t){const p=rear(t),out=[at(t,p)];if(t.trailer?.set)out.push(hitch(t,p,t.trailer.h));return out;}
  const held=t=>t.claim&&!t.parked?t.claim:body(t);
  // His own walker and car are things to stop for, too.
  function you(){
    const out=[],c=app.car,w=app.walker;if(app.mode==='walk'&&w)out.push({b:box(w.g.position.x,w.g.position.z,0,.45,.45),you:true});
    if(c?.g.visible)out.push({b:box(c.g.position.x,c.g.position.z,c.h,2.95,1.1),you:true,still:app.mode!=='drive'});return out;
  }
  // His parked car is something to plan around, like any other parked car.
  const mine=()=>app.car?.g.visible&&app.mode!=='drive'?[box(app.car.g.position.x,app.car.g.position.z,app.car.h,2.95,1.1)]:[];
  function people(){return S.people().filter(p=>p.g.visible&&!p.riding).map(p=>({b:box(p.g.position.x,p.g.position.z,0,p.carry?.6:.34,p.carry?.6:.34),p}));}

  /* ---------- finding the lane ---------- */
  function reach(x,z,dx,dz,far,list){ // how far to the first thing this way
    let best=far;
    for(const o of list){const px=x-o.x,pz=z-o.z,a=px*o.s+pz*o.c,b=px*o.c-pz*o.s,da=dx*o.s+dz*o.c,db=dx*o.c-dz*o.s;let t0=0,t1=best,ok=true;
      for(const [p,d,h] of [[a,da,o.l],[b,db,o.w]]){if(Math.abs(d)<1e-6){if(Math.abs(p)>h){ok=false;break;}}else{let u=(-h-p)/d,v=(h-p)/d;if(u>v)[u,v]=[v,u];t0=Math.max(t0,u);t1=Math.min(t1,v);if(t0>t1){ok=false;break;}}}
      if(ok&&t0<best)best=t0;}
    return best;
  }
  function spread(pts){
    const out=[{...pts[0]}];for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],d=Math.hypot(b.x-a.x,b.z-a.z),n=Math.max(1,Math.round(d/STEP));for(let k=1;k<=n;k++)out.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n,...(a.on&&b.on?{on:true}:{})});}return out;
  }
  const smooth=(p,n)=>{for(let k=0;k<n;k++){let a=p[0];for(let i=1;i<p.length-1;i++){const b=p[i],c=p[i+1],q={...b,x:(a.x+b.x*2+c.x)/4,z:(a.z+b.z*2+c.z)/4};a=b;p[i]=q;}}return p;};
  function headings(p){for(let i=0;i<p.length;i++){const a=p[Math.max(0,i-1)],b=p[Math.min(p.length-1,i+1)];if(p[i].h===undefined||!p[i].fix)p[i].h=Math.atan2(b.x-a.x,b.z-a.z);}return p;}
  // Turn a rough route into the right-hand lane, clear of walls and whatever is parked. Points marked `on` already sit in a lane.
  function lane(t,pts){
    size(t);const parked=S.cars.filter(c=>c!==t&&c.parked).flatMap(body),all=[...walls(),...parked,...mine()],p=smooth(spread(pts),10),off=[],n=p.length;
    for(let i=0;i<n;i++){
      const a=p[Math.max(0,i-3)],b=p[Math.min(n-1,i+3)],d=Math.hypot(b.x-a.x,b.z-a.z)||1,fx=(b.x-a.x)/d,fz=(b.z-a.z)/d,q=p[i];q.rx=-fz;q.rz=fx;
      if(q.on){off.push(0);continue;}
      const R=reach(q.x,q.z,-fz,fx,8,all),L=reach(q.x,q.z,fz,-fx,8,all),W=R+L,mid=(R-L)/2;off.push(W<4.9?mid:mid+Math.min(W/4,2.1));
    }
    const k=9;for(let i=0;i<n;i++){let s=0,c=0;for(let j=Math.max(0,i-k);j<=Math.min(n-1,i+k);j++){s+=off[j];c++;}p[i].x+=p[i].rx*s/c;p[i].z+=p[i].rz*s/c;}
    const out=smooth(p,26);
    for(let r=0;r<16;r++){
      headings(out);let bad=0;
      for(let i=1;i<n-1;i++){const q=out[i],b=at(t,q);for(const o of all)if(hit(b,o,.28)){bad++;const dx=q.x-clamp(q.x,o.x-(o.s?o.l:o.w),o.x+(o.s?o.l:o.w)),dz=q.z-clamp(q.z,o.z-(o.s?o.w:o.l),o.z+(o.s?o.w:o.l)),d=Math.hypot(dx,dz)||1;for(let j=Math.max(1,i-4);j<=Math.min(n-2,i+4);j++){out[j].x+=dx/d*.05;out[j].z+=dz/d*.05;}break;}}
      if(!bad)break;smooth(out,2);
    }
    return headings(out);
  }

  // The shortest curves from one spot and heading to another: turn, straight, turn.
  function curves(a,b,R){
    const dx=(b.z-a.z)/R,dy=(b.x-a.x)/R,D=Math.hypot(dx,dy),t=Math.atan2(dy,dx),m=v=>((v%(2*PI))+2*PI)%(2*PI),A=m(a.h-t),B=m(b.h-t),sa=Math.sin(A),sb=Math.sin(B),ca=Math.cos(A),cb=Math.cos(B),c=Math.cos(A-B),out=[];
    let q=2+D*D-2*c+2*D*(sa-sb);if(q>=0){const u=Math.atan2(cb-ca,D+sa-sb);out.push([1,m(u-A),Math.sqrt(q),1,m(B-u)]);}
    q=2+D*D-2*c+2*D*(sb-sa);if(q>=0){const u=Math.atan2(ca-cb,D-sa+sb);out.push([-1,m(A-u),Math.sqrt(q),-1,m(u-B)]);}
    q=-2+D*D+2*c+2*D*(sa+sb);if(q>=0){const p=Math.sqrt(q),u=Math.atan2(-ca-cb,D+sa+sb)-Math.atan2(-2,p);out.push([1,m(u-A),p,-1,m(u-B)]);}
    q=-2+D*D+2*c-2*D*(sa+sb);if(q>=0){const p=Math.sqrt(q),u=Math.atan2(ca+cb,D-sa-sb)-Math.atan2(2,p);out.push([-1,m(A-u),p,1,m(B-u)]);}
    return out.map(o=>({o,l:(o[1]+o[2]+o[4])*R})).sort((x,y)=>x.l-y.l);
  }
  /* ---------- working a car into, out of, or around a tight spot (forward and back, like a person would) ---------- */
  function* wiggle(t,from,goals,{avoid=[],max=9000,near=.45,square=.16}={}){
    size(t);const R=t.truck?5.6:t.trailer?6:4.9,back=!t.trailer,L=.9,close=o=>Math.abs(o.x-from.x)<34+o.w+o.l*Math.abs(o.s)&&Math.abs(o.z-from.z)<34+o.l,hard=walls().filter(close),obs=avoid.filter(o=>Math.abs(o.x-from.x)<34+o.w+o.l*Math.abs(o.s)&&Math.abs(o.z-from.z)<34+o.l);
    const bad=(q,m)=>{const b=at(t,q);for(const o of hard)if(hit(b,o,Math.max(m,.03)))return true;for(const o of obs)if(hit(b,o,m))return true;if(t.trailer&&q.th!==undefined){const r=hitch(t,q,q.th);for(const o of hard)if(hit(r,o,.08))return true;for(const o of obs)if(hit(r,o,.12))return true;}return false;};
    const goal=goals.filter(g=>!bad({...g,th:undefined},.12));if(!goal.length)return null;
    const guess=q=>{let b=1e9;for(const g of goal){const d=Math.hypot(g.x-q.x,g.z-q.z)+Math.abs(turn(q.h,g.h))*R*.55+(g.cost||0);if(d<b)b=d;}return b*1.25;};
    const heap=[],push=n=>{let i=heap.push(n)-1;while(i){const u=i-1>>1;if(heap[u].f<=n.f)break;heap[i]=heap[u];i=u;}heap[i]=n;},pop=()=>{const top=heap[0],n=heap.pop();if(heap.length){let i=0;for(;;){let c=i*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1].f<heap[c].f)c++;if(heap[c].f>=n.f)break;heap[i]=heap[c];i=c;}heap[i]=n;}return top;};
    const key=q=>Math.round(q.x/.55)+','+Math.round(q.z/.55)+','+((Math.round(q.h/(PI/12))%24)+24)%24,seen=new Map();
    const s={x:from.x,z:from.z,h:from.h,th:t.trailer?.set?t.trailer.h:undefined,g:0,dir:1};s.f=guess(s);push(s);seen.set(key(s),0);let n=0,end=null;
    const b0=at(t,s),tight=obs.filter(o=>hit(b0,o,.12)).map(o=>({o,d:Math.hypot(b0.x-o.x,b0.z-o.z)}));
    // Starting out nose to nose with something: the first moves may only open up the gap.
    const early=u=>{const b=at(t,u);for(const o of hard)if(hit(b,o,.03))return true;for(const o of obs){if(!hit(b,o,.12))continue;const k=tight.find(k=>k.o===o);if(!k||Math.hypot(b.x-o.x,b.z-o.z)<k.d-.01)return true;}return false;};
    function shot(q,g,dir,cap){
      const f=dir<0?PI:0,bx=back?.9:1;for(const {o,l} of curves({...q,h:q.h+f},{...g,h:g.h+f},R*1.02)){
        const cost=l*(dir<0?1.6:1)+(dir!==q.dir&&q.from?3:0)+(g.cost||0);if(cost>=cap||l>34)break;
        let x=q.x,z=q.z,h=q.h,th=q.th,ok=true,go=q.g;const mid=[];
        for(const [st,len] of [[o[0],o[1]],[0,o[2]],[o[3],o[4]]]){const L=len*R*1.02,k=Math.max(1,Math.ceil(L/.35));for(let i=0;i<k&&ok;i++){const d=L/k;h+=st*d/(R*1.02)/2;x+=Math.sin(h+f)*d;z+=Math.cos(h+f)*d;h+=st*d/(R*1.02)/2;go+=d;if(th!==undefined){th+=clamp(turn(th,h),-1.3,1.3)*d/2.7;if(Math.abs(turn(th,h))>1)ok=false;}
          const u={x,z,h,th,back:dir<0};if((i&1||i===k-1)&&(tight.length&&go<4.5?early(u):bad(u,go<2.5?.04:.12)))ok=false;mid.push(u);}}
        if(ok&&mid.length)return {cost,mid,last:{x,z,h,th},goal:g};
      }
      return null;
    }
    while(heap.length&&n++<max){
      if(n%90===0)yield;const q=pop();if(q.g>seen.get(key(q))+1e-6)continue;
      const g=goal.find(g=>Math.hypot(g.x-q.x,g.z-q.z)<near&&Math.abs(turn(q.h,g.h))<square);if(g){end=q;end.goal=g;break;}
      if(n%5===1||n<4){let best=null;for(const g of goal){if(Math.hypot(g.x-q.x,g.z-q.z)>24)continue;for(const dir of back?[1,-1]:[1]){const e=shot(q,g,dir,best?.cost??1e9);if(e)best=e;}}if(best&&(best.cost<26||n>400)){end={...best.last,mid:best.mid,from:q,goal:best.goal};break;}}
      for(const dir of back?[1,-1]:[1])for(const st of [0,1,-1,.5,-.5]){
        let x=q.x,z=q.z,h=q.h,th=q.th,ok=true;const mid=[];
        for(let k=0;k<3;k++){const d=dir*L/3;h+=st/R*d;x+=Math.sin(h)*d;z+=Math.cos(h)*d;if(th!==undefined){th+=clamp(turn(th,h),-1.3,1.3)*(L/3)/2.7;if(Math.abs(turn(th,h))>1){ok=false;break;}}const u={x,z,h,th,back:dir<0};if(k&&(tight.length&&q.g<4.5?early(u):bad(u,q.g<2.5?.04:.12))){ok=false;break;}mid.push(u);}
        if(!ok)continue;const e={x,z,h,th,dir,from:q,mid,g:q.g+L*(dir<0?1.7:1)+(dir!==q.dir&&q.from?3:0)+Math.abs(st)*.12},K=key(e);if(e.g>=(seen.get(K)??1e9)-1e-6)continue;seen.set(K,e.g);e.f=e.g+guess(e);push(e);
      }
    }
    if(!end)return null;const path=[];for(let q=end;q.from;q=q.from)path.unshift(...q.mid);path.unshift({x:from.x,z:from.z,h:from.h,back:path[0]?.back});path.goal=end.goal;path.forEach(p=>p.fix=true);return path;
  }
  // Ease from the end of a wiggle back onto the lane.
  function join(path,line,i){
    const e=path[path.length-1],a=line[i],dx=e.x-a.x,dz=e.z-a.z,dh=turn(a.h,e.h),out=path.slice();
    for(let k=i+1;k<line.length;k++){const u=clamp((k-i)*STEP/7,0,1),w=1-u*u*(3-2*u);out.push({...line[k],x:line[k].x+dx*w,z:line[k].z+dz*w,h:line[k].h+dh*w,fix:true});}
    return out;
  }
  const picks=(line,from,list)=>list.map((d,k)=>{let i=0,s=0;while(i<line.length-1&&s<d){s+=Math.hypot(line[i+1].x-line[i].x,line[i+1].z-line[i].z);i++;}return i<line.length-2?{...line[i],i,cost:k*.4}:null;}).filter(Boolean);
  const parkedBoxes=t=>S.cars.filter(c=>c!==t&&c.parked).flatMap(body).concat(mine());

  // From the road to the parking spot. Null means there is no good way in.
  function* wayIn(t,from,park,h,down=112){
    size(t);const x=ROAD.x+2.3,z=ROAD.z+(-from)*2,spot={x:park.x-Math.sin(h)*t.ax,z:park.z-Math.cos(h)*t.ax,h};
    const road=[{x:ROAD.x+from*down,z,on:true},{x:x+from*1.5,z,on:true},{x,z:ROAD.z-6,on:true},{x,z:18,on:true},{x,z:9,on:true}],yard=route(t,{x,z:9},{x:spot.x,z:spot.z}).slice(1);
    const line=lane(t,[...road,...yard]);line.pop();
    for(const far of [13,19,9,26]){
      let i=line.length-1;while(i>0&&Math.hypot(line[i].x-spot.x,line[i].z-spot.z)<far)i--;if(line[i].z>12||line.slice(0,i).length<20)continue;
      const w=yield* wiggle(t,line[i],[spot],{avoid:parkedBoxes(t)});if(w)return marks(line.slice(0,i).map(p=>({...p})).concat(w),from);
    }
    return null;
  }
  // Stuck on the way in: pick a new way there from right here.
  function* anew(t,park,h){
    const p=rear(t),spot={x:park.x-Math.sin(h)*t.ax,z:park.z-Math.cos(h)*t.ax,h};if(p.z>10)return null;const line=lane(t,route(t,p,spot));let i=line.length-1;while(i>0&&Math.hypot(line[i].x-spot.x,line[i].z-spot.z)<13)i--;if(i<30)return null;
    const a=yield* wiggle(t,p,picks(line,p,[9,14,20]),{avoid:S.cars.filter(c=>c!==t).flatMap(body).concat(mine()),max:9000});if(!a||a.goal.i>=i)return null;const w=yield* wiggle(t,line[i],[spot],{avoid:parkedBoxes(t)});return w?join(a,line.slice(0,i),a.goal.i).concat(w):null;
  }
  // From where it is parked, home through the gate and off down the road.
  function* wayOut(t,to){
    const p=rear(t),x=ROAD.x-2.3,z=ROAD.z+to*2,tail=[{x,z:9,on:true},{x,z:18,on:true},{x,z:ROAD.z-6.5,on:true},{x:x+to*2,z,on:true},{x:ROAD.x+to*112,z,on:true}],line=lane(t,[...route(t,{x:p.x,z:p.z},{x,z:9}).slice(0,-1),...tail]);
    const w=yield* wiggle(t,p,picks(line,p,[9,12,16,21,27,6]),{avoid:parkedBoxes(t)});return w?marks(join(w,line,w.goal.i),0):null;
  }
  // The walking map, minus gaps that somebody parked in: then go around the building instead of squeezing by.
  function route(t,a,b){
    const G=app._pathGrid(),grid=G.grid.slice(),full=[...S.cars.filter(c=>c!==t&&c.parked).flatMap(body),...S.spots(t).map(d=>box(d.park.x,d.park.z,d.h,3.3,1.15)),...mine()];
    for(let i=0;i<G.rows;i++)for(let j=0;j<G.cols;j++){const x=G.minX+(j+.5)*G.CS,z=G.minZ+(i+.5)*G.CS;if(Math.hypot(x-a.x,z-a.z)<6||Math.hypot(x-b.x,z-b.z)<6)continue;const q=box(x,z,0,.01,.01);if(full.some(o=>hit(q,o,1.55)))grid[i*G.cols+j]=1;}
    let p;app._pgrid={...G,grid};try{p=app._computePath(a,b);}finally{app._pgrid=G;}
    return p.length<3&&Math.hypot(a.x-b.x,a.z-b.z)>14?app._computePath(a,b):p;
  }
  const straight=pts=>headings(spread(pts));
  // Where it has to look before it goes: the main road, and the gate while it is still sliding.
  function marks(path,from){
    path.stops=[];const inn=from!==0;
    if(inn){const g=path.findIndex(p=>p.z<21);if(g>0)path.stops.push({i:g,ok:gateOpen});if(from<0){const k=path.findIndex(p=>p.x>ROAD.x-7);if(k>0)path.stops.push({i:k,ok:t=>clearRoad(t,-1,30)});}}
    else{const g=path.findIndex((p,i)=>p.z>5&&path[Math.min(i+6,path.length-1)].z>p.z&&p.x>9&&p.x<21);if(g>0)path.stops.push({i:g,ok:gateOpen});const k=path.findIndex(p=>p.z>ROAD.z-9.6);if(k>0)path.stops.push({i:k,ok:t=>clearRoad(t,0,42)});}
    return path;
  }
  const gateOpen=()=>{const g=app._eastGate;return !g||g.cur===undefined||Math.abs(g.cur-g.openX)<1.2;};
  function clearRoad(t,only,far){
    return !S.cars.some(o=>{if(o===t||Math.abs(o.g.position.z-ROAD.z)>4.2)return false;const d=Math.sin(o.h)>0?1:-1;if(Math.abs(Math.sin(o.h))<.8||only&&d!==only)return false;const gap=(ROAD.x-o.g.position.x)*d;return gap>-9&&gap<far;});
  }

  /* ---------- driving ---------- */
  function plan(path,top,mad,stop){
    const n=path.length,v=new Float32Array(n),d=new Float32Array(n);for(let i=1;i<n;i++)d[i]=d[i-1]+Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
    for(let i=0;i<n;i++){const a=path[Math.max(0,i-2)],b=path[Math.min(n-1,i+2)],l=d[Math.min(n-1,i+2)]-d[Math.max(0,i-2)],k=Math.abs(turn(a.h,b.h))/(l||1);v[i]=Math.min(top,Math.sqrt((mad?7:2.6)/Math.max(k,.002)),path[i].on&&!mad?14:path[i].fix&&path[i].back?1.7:99,!mad&&path[i].z<11&&!path[i].on?6.5:99);if(i&&!!path[i].back!==!!path[i-1].back)v[i]=.55;}
    if(stop)v[n-1]=.35;for(let i=n-2;i>=0;i--)v[i]=Math.min(v[i],Math.sqrt(v[i+1]*v[i+1]+2*(mad?4.5:2.2)*(d[i+1]-d[i])));return {v,d,total:d[n-1]};
  }
  const pose=(path,d,s)=>{let lo=0,hi=path.length-1;while(hi-lo>1){const m=lo+hi>>1;if(d[m]<=s)lo=m;else hi=m;}const a=path[lo],b=path[hi],u=clamp((s-d[lo])/(d[hi]-d[lo]||1),0,1);return {x:a.x+(b.x-a.x)*u,z:a.z+(b.z-a.z)*u,h:a.h+turn(a.h,b.h)*u,i:lo,back:b.back};};
  function set(t,p){t.g.position.set(p.x+Math.sin(p.h)*t.ax,0,p.z+Math.cos(p.h)*t.ax);t.h=p.h;}
  // First thing in the way of this spot, or null.
  // Already closer than it likes to be? Then it may only move so as to get farther away, never nearer.
  function inWay(t,b,others,folk,b0){
    const no=(q,m)=>hit(b,q,m)&&(!hit(b0,q,m)||hit(b,q,.04)||Math.hypot(b.x-q.x,b.z-q.z)<Math.hypot(b0.x-q.x,b0.z-q.z)-.01);
    for(const o of others)for(const q of o.b)if(no(q,.22))return o.t;for(const o of folk)if(no(o.b,o.still?.18:o.you?.55:.3))return o;return null;
  }
  function* drive(t,path,{top=7,stop=true,mad=false,place,each,again}={}){
    size(t);let P=plan(path,top,mad,stop),s=0,tries=0,stuck=0,idle=0;const start=path[0];
    while(s<P.total-.02){
      const dt=yield,now=pose(path,P.d,s),others=S.cars.filter(o=>o!==t).map(o=>({t:o,b:held(o)})),folk=[...people(),...you()];
      let free=99,by=null;const look=Math.min(P.total-s,t.v*t.v/7+t.v*.4+3.2);
      const b0=at(t,now);for(let k=.25;k<=look+.01;k+=k<1?.25:.5){const q=pose(path,P.d,Math.min(P.total,s+k)),w=inWay(t,at(t,q),others,folk,b0);if(w){free=k-(k<=1?.25:.5);by=w;break;}}
      for(const m of path.stops||[]){const g=P.d[m.i]-s;if(g<-.2||m.done)continue;if(g<look+4){if(m.ok(t)&&g<1.6+t.v*t.v/8)m.done=g<.8;else if(!m.ok(t)&&g<free){free=g;by='sign';}}}
      const room=Math.max(0,free-(by==='sign'?.25:.05)),i=now.i,ceiling=P.v[Math.min(i+1,P.v.length-1)],want=Math.min(ceiling,free<90?Math.sqrt(2*BRAKE*.8*room):99);
      t.v+=clamp(want-t.v,-(BRAKE+4)*dt,(mad?9:2.8)*dt);if(room<.02)t.v=0;t.by=by;
      const go=Math.min(t.v*dt,room,P.total-s);s+=go;const q=pose(path,P.d,s);set(t,q);place?.(t,go);
      // Hold the ground it needs to come to a stop, and what a trailer is still sweeping.
      const need=Math.min(free,t.v*t.v/(2*BRAKE)+.9),c=body(t);for(let k=.6;k<=need;k+=.6)c.push(at(t,pose(path,P.d,Math.min(P.total,s+k))));if(t.trailer)for(let k=1;k<6;k+=1.2)if(s-k>0)c.push(at(t,pose(path,P.d,s-k)));t.claim=c;
      const sign=q.back?-1:1;t.wheels.forEach(w=>w.rotation.x+=sign*go/(t.wr||.43));t.b.rotation.x=clamp((want-t.v)*-.006,-.03,.03);each?.(t,s,go);
      if(t.v<.12&&by?.p?.free&&stuck>1.5)S.aside(by.p,t,dt); // folks step out of the way for a car
      // Boxed in? Give it a moment, then steer around like anybody would.
      idle=t.v<.3?idle+dt:0;if(idle>45&&S.far(t)){t.lost=true;return;}
      if(t.v<.12&&by&&by!=='sign'){
        stuck+=dt;const still=by.parked||by.you||by.p,both=by.by===t,mouth=t.g.position.z>-2&&!by.parked&&!by.you&&!by.p,wait=mouth?(both?12+(t.n%3)*4:30):both?1.6+(t.n%3)*1.3:still?(by.p?7:by.you?3.5:1):by.v>.2?9:5;
        if(stuck>wait){
          stuck=0;tries++;const avoid=S.cars.filter(o=>o!==t).flatMap(o=>o.v>.3?held(o):body(o)).map(b=>({...b,l:b.l+.16,w:b.w+.16})).concat(folk.map(f=>({...f.b,l:f.b.l+(f.you&&!f.still?.48:.22),w:f.b.w+(f.you&&!f.still?.48:.22)}))),ahead=[];for(const far of [9,12,16,21,28]){const g=s+far;if(g<P.total-3)ahead.push({...pose(path,P.d,g),s:g,cost:far*.02});}if(stop)ahead.push({...path[path.length-1],s:P.total,cost:.5});
          const w=ahead.length?yield* wiggle(t,rear(t),ahead,{avoid,max:7000}):null;
          if(!w&&again&&tries>2&&idle>14){const n=yield* again();if(n){path=n;P=plan(path,top,mad,stop);s=0;tries=0;idle=0;continue;}}
          t.log=(w?'ok':'no')+tries+'/'+ahead.length;
          if(w){let j=path.findIndex((_,k)=>P.d[k]>=w.goal.s);const line=j<0?[]:path.slice(j),stops=(path.stops||[]).filter(m=>!m.done&&m.i>j).map(m=>({...m,i:m.i-j}));const base=w.length;path=line.length>1?join(w,line,0):w;path.stops=stops.map(m=>({...m,i:m.i+base-1}));P=plan(path,top,mad,stop);s=0;t.around=(t.around||0)+1;}
          else if(tries>5&&S.far(t)){t.lost=true;return;}
        }
      }else if(t.v>.5)stuck=0;
    }
    t.v=stop?0:t.v;if(stop)t.claim=null;
  }
  return {route,anew,wayIn,wayOut,straight,drive,size,body,held,hit,box,rear,walls,wiggle,lane,people,
    clearAt(p,h,l=9){const b=box(p.x,p.z,h,l,1.4);return !S.cars.some(o=>held(o).some(q=>hit(b,q,.4)));},
    // Would a person stepping here walk in front of something rolling?
    rolling(x,z,own){const b=box(x,z,0,.35,.35);return S.cars.some(o=>o!==own&&o.v>.35&&!o.parked&&o.claim?.some(q=>hit(b,q,.25)));},
    inside(x,z,m=.35){const b=box(x,z,0,.01,.01);for(const o of S.cars)for(const q of body(o))if(hit(b,q,m))return q;return null;}};
};
