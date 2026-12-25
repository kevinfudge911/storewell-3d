/* Dec 24 2026 (Kevin): the lot is alive. Pretend visitors walk around, pull up in moving trucks, roll
   the door up and unload. At a red lock they tug the door, scratch their head, and peel out.
   It never ends: who comes, when and why is random, busy by day and empty at night (Central time).
   Real locks run the story: turn a unit red and its visitor is locked out; turn it green and they come back.
   Picture only: this never changes a lock, a saved status, history, or who may walk through a door. */
(()=>{
  'use strict';
  let T,app,scene,S,actors=[],running=[],last=0;
  const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ease=t=>t*t*(3-2*t),turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const NORMAL={E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]};
  const off=()=>{try{return localStorage.getItem('sw_lot_life')==='off';}catch{return false;}};
  const mats=new Map(),mat=(c,o={})=>{const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,roughness:.85,...o}));return mats.get(k);};
  const mesh=(g,m,x=0,y=0,z=0,p)=>{const e=new T.Mesh(g,m);e.position.set(x,y,z);p?.add(e);return e;};
  function limb(p,len,r1,r2,m){mesh(new T.CylinderGeometry(r1,r2,len,10),m,0,-len/2,0,p).castShadow=true;mesh(new T.SphereGeometry(r1,10,8),m,0,0,0,p);}

  // How busy the lot is, 0 to 1, by the hour at the storage. Nobody comes at night.
  const BUSY=[0,0,0,0,0,0,.15,.4,.7,.9,1,1,.9,.9,1,1,.9,.8,.6,.4,.2,0,0,0];
  const hour=()=>S.hour??(+new Date().toLocaleString('en-US',{timeZone:'America/Chicago',hour:'numeric',hourCycle:'h23'}));
  const status=d=>app._statusOf(d.lock.label),isRed=d=>['red','flashred'].includes(status(d));

  /* ---------- people ---------- */
  const LOOKS=[
    {skin:'#e8b48e',hair:'#4a2f1d',shirt:'#b5302a',pants:'#33466b',cap:'#22262d'},
    {skin:'#8a5a3c',hair:'#17110d',shirt:'#e3b23c',pants:'#4a4f57'},
    {skin:'#f0c6a4',hair:'#a8642c',shirt:'#2f7d6b',pants:'#2d3f63',long:true},
    {skin:'#c98d63',hair:'#241812',shirt:'#5a6fb0',pants:'#8a7a5c',cap:'#7a2f22'},
    {skin:'#edbf9b',hair:'#cfcac2',shirt:'#6d7f52',pants:'#3b3f46'},
    {skin:'#6f4630',hair:'#0f0c0a',shirt:'#c9c3b6',pants:'#25365a',long:true},
  ];
  function person(look){
    const g=new T.Group(),skin=mat(look.skin,{roughness:.6}),shirt=mat(look.shirt),pants=mat(look.pants),hair=mat(look.hair),shoe=mat('#26211d');
    const body=new T.Group();body.position.y=.94;g.add(body);
    const hips=mesh(new T.CylinderGeometry(.155,.165,.2,12),pants,0,0,0,body);hips.scale.z=.72;
    const chest=mesh(new T.CylinderGeometry(.205,.16,.5,14),shirt,0,.33,0,body);chest.scale.z=.62;chest.castShadow=true;
    const sh=mesh(new T.SphereGeometry(.205,14,8,0,6.3,0,1.6),shirt,0,.57,0,body);sh.scale.set(1.02,.38,.64);
    mesh(new T.CylinderGeometry(.052,.06,.12,10),skin,0,.68,0,body);
    const head=new T.Group();head.position.y=.74;body.add(head);
    const sk=mesh(new T.SphereGeometry(.118,18,14),skin,0,.105,0,head);sk.scale.set(.92,1.16,1);sk.castShadow=true;
    mesh(new T.SphereGeometry(.02,8,6),skin,0,.09,.118,head);
    for(const x of [-.042,.042])mesh(new T.SphereGeometry(.0125,8,6),mat('#1b1512'),x,.125,.108,head);
    const hr=mesh(new T.SphereGeometry(.126,16,10,0,6.3,0,1.5),hair,0,.125,-.012,head);hr.scale.set(.96,1.12,1.02);hr.rotation.x=-.32;
    if(look.long){const b=mesh(new T.SphereGeometry(.115,12,10),hair,0,.02,-.055,head);b.scale.set(.95,1.5,.6);}
    if(look.cap){const c=mesh(new T.SphereGeometry(.132,16,8,0,6.3,0,1.5),mat(look.cap),0,.135,0,head);c.scale.y=.95;const b=mesh(new T.CylinderGeometry(.1,.1,.014,14,1,false,-1.57,3.14),mat(look.cap),0,.15,.075,head);b.scale.z=1.2;}
    const arm=s=>{const a=new T.Group();a.position.set(s*.225,.53,0);body.add(a);limb(a,.28,.062,.05,shirt);const e=new T.Group();e.position.y=-.28;a.add(e);limb(e,.25,.045,.036,skin);mesh(new T.SphereGeometry(.05,10,8),skin,0,-.29,0,e).scale.y=1.25;return {a,e};};
    const leg=s=>{const a=new T.Group();a.position.set(s*.09,-.03,0);body.add(a);limb(a,.42,.088,.068,pants);const e=new T.Group();e.position.y=-.42;a.add(e);limb(e,.4,.066,.052,pants);const f=mesh(new T.BoxGeometry(.1,.08,.25),shoe,0,-.44,.05,e);f.castShadow=true;return {a,e};};
    const p={g,body,head,L:arm(1),R:arm(-1),l:leg(1),r:leg(-1),phase:rnd(0,6),h:0,pose:{},goal:{},carry:null};
    g.scale.setScalar(rnd(.96,1.05));scene.add(g);actors.push(p);return p;
  }
  // Poses are joint angles; the figure eases from one to the next.
  const REST={Lx:0,Lz:.07,Le:-.12,Rx:0,Rz:-.07,Re:-.12,lx:0,le:0,rx:0,re:0,hx:0,hy:0,bx:0,by:0};
  const J=['Lx','Lz','Le','Rx','Rz','Re','lx','le','rx','re','hx','hy','bx','by'];
  function pose(p,o,dt,speed=9){
    const k=1-Math.exp(-dt*speed);for(const j of J){const t=o[j]??REST[j];p.pose[j]=(p.pose[j]??REST[j])+(t-(p.pose[j]??REST[j]))*k;}
    const q=p.pose;p.L.a.rotation.set(q.Lx,0,q.Lz);p.L.e.rotation.x=q.Le;p.R.a.rotation.set(q.Rx,0,q.Rz);p.R.e.rotation.x=q.Re;
    p.l.a.rotation.x=q.lx;p.l.e.rotation.x=q.le;p.r.a.rotation.x=q.rx;p.r.e.rotation.x=q.re;p.head.rotation.set(q.hx,q.hy,0);p.body.rotation.set(q.bx,q.by,0);
    // Keep the lower foot on the ground, however far they bend.
    const reach=(h,k)=>.42*Math.cos(h)+.4*Math.cos(h+k);p.body.position.y=.12+Math.max(reach(q.lx,q.le),reach(q.rx,q.re));
  }
  const CARRY={Lx:-.95,Le:-.75,Lz:-.06,Rx:-.95,Re:-.75,Rz:.06,bx:-.06};
  function stride(p,speed,mad){
    const s=Math.sin(p.phase),a=clamp(speed/1.5,.5,1.15)*(mad?.75:.55),o={lx:-s*a,rx:s*a,le:Math.max(0,-Math.cos(p.phase))*.9*a,re:Math.max(0,Math.cos(p.phase))*.9*a};
    if(p.carry)Object.assign(o,CARRY);else if(p.phone)Object.assign(o,{Lx:s*.35,Le:-.25,Rx:-.75,Re:-1.35,hx:.35});
    else Object.assign(o,{Lx:s*a*.9,Rx:-s*a*.9,Le:-.25,Re:-.25,bx:mad?.12:.03});
    return o;
  }
  function* wait(p,time,o={}){for(let t=0;t<time;){const dt=yield;t+=dt;pose(p,typeof o==='function'?o(t):o,dt);}}
  function* face(p,x,z){const h=Math.atan2(x-p.g.position.x,z-p.g.position.z);while(Math.abs(turn(p.h,h))>.05){const dt=yield;p.h+=clamp(turn(p.h,h),-4.5*dt,4.5*dt);p.g.rotation.y=p.h;p.phase+=dt*6;pose(p,stride(p,.6),dt);}}
  function* walk(p,pts,speed=1.35,mad=false){
    for(const q of pts)for(;;){
      const dx=q.x-p.g.position.x,dz=q.z-p.g.position.z,d=Math.hypot(dx,dz);if(d<.08)break;
      const dt=yield,h=Math.atan2(dx,dz),t=turn(p.h,h);p.h+=clamp(t,-6*dt,6*dt);p.g.rotation.y=p.h;
      const step=Math.min(d,speed*dt*clamp(1.15-Math.abs(t)*.6,.1,1));p.g.position.x+=dx/d*step;p.g.position.z+=dz/d*step;
      p.phase+=speed*dt*4.4;pose(p,stride(p,speed,mad),dt,16);
    }
  }

  /* ---------- the truck (a made-up rental company) ---------- */
  function sideArt(){
    const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');
    x.fillStyle='#f3f1ec';x.fillRect(0,0,1024,512);x.fillStyle='#b3221d';x.beginPath();x.moveTo(0,512);x.lineTo(0,398);x.quadraticCurveTo(520,470,1024,300);x.lineTo(1024,512);x.fill();
    x.fillStyle='#23262b';x.beginPath();x.moveTo(0,512);x.lineTo(0,452);x.quadraticCurveTo(560,506,1024,376);x.lineTo(1024,512);x.fill();
    x.fillStyle='#23262b';x.font='italic 900 128px "Arial Black",Arial';x.textAlign='center';x.fillText('HAUL-A-LOT',512,190);
    x.fillStyle='#b3221d';x.font='700 50px Arial';x.fillText('MOVING TRUCKS',512,268);
    const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
  }
  function truck(){
    const g=new T.Group(),b=new T.Group();g.add(b);S.art??=sideArt();
    const white=mat('#f3f1ec',{roughness:.5}),dark=mat('#23262b'),glass=mat('#1a2630',{roughness:.12,metalness:.4}),chrome=mat('#b9bdc2',{roughness:.3,metalness:.8});
    mesh(new T.BoxGeometry(2,.22,6.4),dark,0,.62,0,b);
    // cargo box, open at the back
    const art=S.side??=new T.MeshStandardMaterial({map:S.art,roughness:.55}),H=2.35,L=4.2,W=2.2,y=.74+H/2,z=-1.05;
    for(const s of [1,-1]){const w=mesh(new T.PlaneGeometry(L,H),art,s*W/2,y,z,b);w.rotation.y=s*Math.PI/2;w.castShadow=true;mesh(new T.PlaneGeometry(L,H),mat('#8d8a82'),s*(W/2-.03),y,z,b).rotation.y=-s*Math.PI/2;}
    mesh(new T.BoxGeometry(W,.06,L),white,0,.74+H,z,b).castShadow=true;mesh(new T.BoxGeometry(W,.06,L),mat('#6b5c48'),0,.76,z,b);mesh(new T.BoxGeometry(W,H,.05),white,0,y,z+L/2,b);
    const load=new T.Group();b.add(load);for(let i=0;i<9;i++){const s=rnd(.45,.62);mesh(new T.BoxGeometry(s,s,s),mat(pick(['#b98a56','#a87a48','#c49a68'])),-.7+(i%3)*.68,.8+s/2+Math.floor(i/6)*.56,-2.1+(Math.floor(i/3)%2)*.8,load);}
    const back=mesh(new T.PlaneGeometry(W-.08,H-.06),S.roll??=new T.MeshStandardMaterial({map:app.rollupTex(),roughness:.7}),0,y,z-L/2-.01,b);back.rotation.y=Math.PI;
    // cab
    const sh=new T.Shape();sh.moveTo(1.12,.5);sh.lineTo(3.2,.5);sh.lineTo(3.24,1.22);sh.lineTo(2.55,1.42);sh.lineTo(1.98,2.28);sh.lineTo(1.12,2.34);sh.closePath();
    const cab=mesh(new T.ExtrudeGeometry(sh,{depth:1.92,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2}),mat('#b3221d',{roughness:.35,metalness:.2}),.96,0,0,b);cab.rotation.y=-Math.PI/2;cab.castShadow=true;
    const ws=mesh(new T.PlaneGeometry(1.76,.94),glass,0,1.87,2.33,b);ws.rotation.x=-.585;
    for(const s of [1,-1]){const w=mesh(new T.PlaneGeometry(.72,.52),glass,s*1.025,1.86,1.62,b);w.rotation.y=s*Math.PI/2;mesh(new T.BoxGeometry(.06,.34,.18),dark,s*1.2,1.72,2.24,b);}
    mesh(new T.BoxGeometry(2.05,.24,.2),chrome,0,.55,3.3,b);mesh(new T.BoxGeometry(1.1,.3,.05),dark,0,.95,3.29,b);
    for(const s of [1,-1]){mesh(new T.BoxGeometry(.32,.2,.06),mat('#fff7dc',{emissive:'#ffefb0',emissiveIntensity:.7}),s*.76,.95,3.3,b);mesh(new T.BoxGeometry(.16,.3,.05),mat('#c01f1a',{emissive:'#ff2a1d',emissiveIntensity:.5}),s*.98,.86,-3.2,b);}
    const wheels=[];for(const wz of [2.25,-2])for(const s of [1,-1]){const w=new T.Group();w.position.set(s*.94,.43,wz);g.add(w);const t=mesh(new T.CylinderGeometry(.43,.43,.3,20),mat('#17181a',{roughness:.95}),0,0,0,w);t.rotation.z=Math.PI/2;t.castShadow=true;const r=mesh(new T.CylinderGeometry(.23,.23,.32,6),chrome,0,0,0,w);r.rotation.z=Math.PI/2;wheels.push(w);}
    const ramp=mesh(new T.BoxGeometry(.95,.05,2.1),chrome,0,.4,-4.12,b);ramp.rotation.x=-.375;ramp.visible=false;
    scene.add(g);return {g,b,wheels,back,load,ramp,h:0,v:0,back0:back.position.y,H};
  }
  function backDoor(t,open){const s=1-.94*open;t.back.scale.y=s;t.back.position.y=t.back0+(t.H-.06)*(1-s)/2;}
  function place(t){t.g.rotation.y=t.h;}
  function* drive(t,pts,top=7,{stop=true,mad=false}={}){
    // round the corners so it steers instead of snapping
    const path=round([{x:t.g.position.x,z:t.g.position.z},...pts]);let total=0;for(let i=1;i<path.length;i++)total+=Math.hypot(path[i].x-path[i-1].x,path[i].z-path[i-1].z);
    let i=1,gone=0;
    while(i<path.length){
      const dt=yield,left=total-gone,bend=Math.abs(turn(t.h,Math.atan2(path[Math.min(i+3,path.length-1)].x-t.g.position.x,path[Math.min(i+3,path.length-1)].z-t.g.position.z)));
      const want=Math.min(top*clamp(1-bend*.75,.28,1),stop?Math.max(.5,left*1.1):99);t.v+=clamp(want-t.v,-7*dt,(mad?9:3)*dt);let step=t.v*dt;
      while(step>0&&i<path.length){const dx=path[i].x-t.g.position.x,dz=path[i].z-t.g.position.z,d=Math.hypot(dx,dz);if(d<=step){t.g.position.x=path[i].x;t.g.position.z=path[i].z;step-=d;gone+=d;i++;}else{t.g.position.x+=dx/d*step;t.g.position.z+=dz/d*step;gone+=step;step=0;const h=Math.atan2(dx,dz);t.h+=turn(t.h,h)*(1-Math.exp(-dt*6));}}
      if(mad&&t.v<8){dust(t,2);t.b.rotation.z=Math.sin(gone*2.2)*.035;}else t.b.rotation.z*=.9;
      t.b.rotation.x=clamp((want-t.v)*-.006,-.03,.03);t.wheels.forEach(w=>w.rotation.x+=t.v*dt/.43);place(t);
    }
    t.v=stop?0:t.v;
  }
  function round(p){
    const out=[p[0]];
    for(let i=1;i<p.length-1;i++){const a=p[i-1],b=p[i],c=p[i+1],la=Math.hypot(a.x-b.x,a.z-b.z),lc=Math.hypot(c.x-b.x,c.z-b.z),r=Math.min(3.2,la/2,lc/2);if(r<.2){out.push(b);continue;}
      const s={x:b.x+(a.x-b.x)/la*r,z:b.z+(a.z-b.z)/la*r},e={x:b.x+(c.x-b.x)/lc*r,z:b.z+(c.z-b.z)/lc*r};
      for(let k=0;k<=6;k++){const t=k/6,u=1-t;out.push({x:u*u*s.x+2*u*t*b.x+t*t*e.x,z:u*u*s.z+2*u*t*b.z+t*t*e.z});}}
    out.push(p[p.length-1]);return out;
  }

  /* ---------- dust and gravel ---------- */
  function makeDust(){
    const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),r=x.createRadialGradient(32,32,2,32,32,31);r.addColorStop(0,'rgba(190,172,142,.8)');r.addColorStop(.6,'rgba(190,172,142,.35)');r.addColorStop(1,'rgba(190,172,142,0)');x.fillStyle=r;x.fillRect(0,0,64,64);
    const tx=new T.CanvasTexture(c);S.puffs=[];for(let i=0;i<70;i++){const s=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,depthWrite:false,opacity:0}));s.visible=false;scene.add(s);S.puffs.push({s,t:9});}
    S.rock=new T.InstancedMesh(new T.DodecahedronGeometry(.055),mat('#8f877a'),90);S.rock.frustumCulled=false;S.rocks=[];const m=new T.Matrix4().makeScale(0,0,0);for(let i=0;i<90;i++){S.rock.setMatrixAt(i,m);S.rocks.push({t:9});}scene.add(S.rock);
  }
  function dust(t,n){
    const f={x:Math.sin(t.h),z:Math.cos(t.h)};
    for(let i=0;i<n;i++)for(const side of [1,-1]){
      const px=t.g.position.x-f.x*2.2+f.z*side*.95,pz=t.g.position.z-f.z*2.2-f.x*side*.95;
      if(i===0&&Math.random()<.55){const p=S.puffs.find(p=>p.t>=p.life||p.t===9);if(p)Object.assign(p,{t:0,life:rnd(1.3,2.3),x:px,y:.25,z:pz,vx:-f.x*rnd(.6,2.4)+rnd(-.6,.6),vy:rnd(.4,1),vz:-f.z*rnd(.6,2.4)+rnd(-.6,.6),a:rnd(.5,.85)});}
      const r=S.rocks.find(r=>r.t>=1.2);if(r)Object.assign(r,{t:0,x:px,y:.12,z:pz,vx:-f.x*rnd(3,8)+rnd(-1.5,1.5),vy:rnd(1.5,4.5),vz:-f.z*rnd(3,8)+rnd(-1.5,1.5)});
    }
  }
  function moveDust(dt){
    for(const p of S.puffs){if(!(p.t<p.life)){p.s.visible=false;continue;}p.t+=dt;const k=p.t/p.life;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;p.vx*=.97;p.vz*=.97;p.s.visible=true;p.s.position.set(p.x,p.y,p.z);p.s.scale.setScalar(.9+k*3.4);p.s.material.opacity=p.a*(1-k)*Math.min(1,k*8);}
    const m=S.m4??=new T.Matrix4();let any=false;S.rocks.forEach((r,i)=>{if(r.t>=1.2)return;any=true;r.t+=dt;r.x+=r.vx*dt;r.z+=r.vz*dt;r.vy-=11*dt;r.y=Math.max(.05,r.y+r.vy*dt);const s=r.t>=1.2?0:1;m.makeScale(s,s,s);m.setPosition(r.x,r.y,r.z);S.rock.setMatrixAt(i,m);});if(any)S.rock.instanceMatrix.needsUpdate=true;
  }

  /* ---------- doors ---------- */
  function doors(){
    return S.doors??=app.doorways.filter(d=>d.rec?.panel&&d.w>=2&&NORMAL[d.face]).map(d=>{
      const n=NORMAL[d.face],along=d.face==='E'||d.face==='W',at=along?{x:d.fixed,z:d.a}:{x:d.a,z:d.fixed};
      const lock=Object.values(app._locks).find(l=>l.face===d.face&&Math.hypot(l.pos.x-at.x,l.pos.z-at.z)<.6);if(!lock)return null;
      // the truck parks beside the door, along the lane, back end toward it
      for(const s of [1,-1])for(const out of [5.2,4.4,3.7]){
        const dir=along?{x:0,z:s}:{x:s,z:0},c={x:at.x+n[0]*out+dir.x*5.2,z:at.z+n[1]*out+dir.z*5.2};let ok=true;
        for(let k=-4.4;k<=3.8&&ok;k+=.8)for(const w of [-1.3,1.3])if(app._ptBlocked({x:c.x+dir.x*k+dir.z*w,y:0,z:c.z+dir.z*k+dir.x*w},.1,{})){ok=false;break;}
        if(ok&&inYard(c))return {rec:d.rec,lock,label:lock.label,at,n,depth:Math.min(d.depth||3,3.4),park:c,dir,h:Math.atan2(dir.x,dir.z)};
      }
      return null;
    }).filter(Boolean);
  }
  const inYard=p=>p.z<11&&p.x>-39&&p.x<46;
  const front=(d,out)=>({x:d.at.x+d.n[0]*out,z:d.at.z+d.n[1]*out});
  // Two trucks never share a parking spot: a door is free only when no other visit parks near it.
  const roomFor=d=>!running.some(r=>r.door&&Math.hypot(r.door.park.x-d.park.x,r.door.park.z-d.park.z)<13);
  function choose(kind){
    const me=app[{walk:'walker',drive:'car',fly:'flyer',ufo:'ufo'}[app.mode]]||app.walker,p=me.g.position,busy=new Set(running.map(r=>r.door));
    const list=doors().filter(d=>{return !busy.has(d)&&(kind==='walk'||roomFor(d))&&!d.rec.open&&(kind==='red'?isRed(d):status(d)==='green');});
    list.sort((a,b)=>Math.hypot(a.at.x-p.x,a.at.z-p.z)-Math.hypot(b.at.x-p.x,b.at.z-p.z));
    return pick(list.slice(0,6)); // near whoever is looking
  }
  function rollDoor(d,up){if(!d.rec.open)d.rec.target=up?.06:1;}

  /* ---------- the stories ---------- */
  const ROAD={x:15,z:27},GATE={x:15,z:17};
  const side=(t,s,back=0)=>({x:t.g.position.x+Math.cos(t.h)*s+Math.sin(t.h)*back,z:t.g.position.z-Math.sin(t.h)*s+Math.cos(t.h)*back});
  function* arrive(me,d){
    const t=me.truck=truck(),from=Math.random()<.5?-1:1;t.g.position.set(ROAD.x+from*70,0,ROAD.z);t.h=-from*Math.PI/2;place(t);
    yield* drive(t,[{x:ROAD.x+from*5,z:ROAD.z},GATE],8,{stop:false});
    const lead={x:d.park.x-d.dir.x*4,z:d.park.z-d.dir.z*4},path=app._computePath({x:15,z:9},app._ptBlocked({x:lead.x,y:0,z:lead.z},1.2,{})?d.park:lead);
    yield* drive(t,[...path,d.park],6);
    while(Math.abs(turn(t.h,d.h))>.02){const dt=yield;t.h+=turn(t.h,d.h)*(1-Math.exp(-dt*3));place(t);}
    return t;
  }
  function getOut(me,t,look,s){const p=person(look),q=side(t,s*1.5,1.6);p.g.position.set(q.x,0,q.z);p.h=t.h+s*Math.PI/2;p.g.rotation.y=p.h;me.people.push(p);return p;}
  // It runs all day, so hand back the memory of everyone who leaves.
  const drop=o=>{scene.remove(o);o.traverse(m=>m.geometry?.dispose());};
  function gone(me,p){drop(p.g);actors=actors.filter(a=>a!==p);me.people=me.people.filter(a=>a!==p);}
  function* leave(me,t,mad){
    const home=app._computePath({x:t.g.position.x,z:t.g.position.z},{x:15,z:9});
    if(mad){
      // spin the tires, throw gravel, whip it around and go
      for(let k=0;k<1.5;){const dt=yield;k+=dt;dust(t,3);t.wheels[2].rotation.x+=dt*40;t.wheels[3].rotation.x+=dt*40;t.b.rotation.x=-.03;t.b.position.x=Math.sin(k*42)*.02;t.b.position.y=Math.abs(Math.sin(k*30))*.02;}
      t.b.position.set(0,0,0);
    }
    // Head back the way out, swinging the tail around first if it points the wrong way.
    const q=home[Math.min(1,home.length-1)],want=Math.atan2(q.x-t.g.position.x,q.z-t.g.position.z);
    while(Math.abs(turn(t.h,want))>.12){const dt=yield;t.h+=clamp(turn(t.h,want),-(mad?3.4:.9)*dt,(mad?3.4:.9)*dt);if(mad)dust(t,3);t.wheels.forEach(w=>w.rotation.x+=dt*(mad?30:3));place(t);}
    const to=Math.random()<.5?-1:1;yield* drive(t,[...home.slice(1),GATE,{x:ROAD.x+to*5,z:ROAD.z},{x:ROAD.x+to*75,z:ROAD.z}],mad?13:8,{stop:false,mad});
  }
  function* unload(me){
    const d=me.door,t=yield* arrive(me,d);if(isRed(d))return yield* lockedOut(me,t);const a=me.crew||[...LOOKS].sort(()=>Math.random()-.5);
    const p1=getOut(me,t,a[0],1);yield* wait(p1,.4);const p2=getOut(me,t,a[1],-1);
    const tail={x:t.g.position.x-d.dir.x*5.4,z:t.g.position.z-d.dir.z*5.4},door=front(d,1),inside=front(d,-d.depth*.55);
    // one opens the unit, the other opens the truck
    const both=[(function*(){yield* walk(p1,[side(t,1.9,-3.4),door]);yield* face(p1,d.at.x,d.at.z);yield* wait(p1,.8,{Lx:-.7,Rx:-.7,Le:-.5,Re:-.5,bx:.55,lx:-.5,le:.9,rx:-.5,re:.9});rollDoor(d,true);yield* wait(p1,.8,{Lx:-2.7,Rx:-2.7,bx:-.05});})(),
      (function*(){yield* walk(p2,[side(t,-1.9,-3.4),tail]);yield* face(p2,t.g.position.x,t.g.position.z);for(let k=0;k<1;){const dt=yield;k+=dt/1.1;backDoor(t,ease(Math.min(1,k)));pose(p2,{Lx:-1.4-1.3*k,Rx:-1.4-1.3*k},dt);}t.ramp.visible=true;yield* wait(p2,.4);})()];
    yield* together(both);
    const stack=[];
    const trip=function*(p,n,lag){
      yield* wait(p,lag);
      for(let i=0;i<n;i++){
        const box=t.load.children[t.load.children.length-1];if(!box)break;
        yield* walk(p,[tail]);yield* face(p,t.g.position.x,t.g.position.z);yield* wait(p,.5,{...CARRY,bx:.3});
        t.load.remove(box);p.body.add(box);box.position.set(0,.22,.42);box.rotation.set(0,0,0);p.carry=box;
        yield* wait(p,.25,CARRY);yield* walk(p,[door,inside],1.15);
        yield* wait(p,.45,{...CARRY,bx:.5});p.body.remove(box);p.carry=null;
        const s=stack.length,ux=d.n[1],uz=d.n[0];box.position.set(inside.x-d.n[0]*.9+ux*((s%3)-1)*.62,.3+Math.floor(s/3)*.56,inside.z-d.n[1]*.9+uz*((s%3)-1)*.62);box.rotation.y=rnd(-.1,.1);scene.add(box);stack.push(box);me.props.push(box);
        yield* walk(p,[door]);
      }
    };
    yield* together([trip(p1,3,0),trip(p2,3,2.6)]);
    yield* together([(function*(){yield* face(p1,d.at.x,d.at.z);yield* wait(p1,.5,{Lx:-2.7,Rx:-2.7});rollDoor(d,false);yield* wait(p1,.9,{Lx:-.7,Rx:-.7,bx:.45});})(),(function*(){yield* walk(p2,[tail]);t.ramp.visible=false;for(let k=0;k<1;){const dt=yield;k+=dt/1.1;backDoor(t,1-ease(Math.min(1,k)));pose(p2,{Lx:-2.6+1.3*k,Rx:-2.6+1.3*k},dt);}})()]);
    // a job well done
    yield* walk(p2,[{x:door.x+d.dir.x*.95,z:door.z+d.dir.z*.95}]);yield* together([face(p1,p2.g.position.x,p2.g.position.z),face(p2,p1.g.position.x,p1.g.position.z)]);
    yield* together([wait(p1,.9,{Rx:-2.2,Re:-.4}),wait(p2,.9,{Rx:-2.2,Re:-.4})]);
    yield* together([walk(p1,[side(t,1.9,-3.4),side(t,1.5,1.6)]),walk(p2,[side(t,-1.9,-3.4),side(t,-1.5,1.6)])]);
    gone(me,p1);gone(me,p2);yield* leave(me,t,false);
  }
  // Moving out: the boxes come from the unit and go in the truck.
  function* moveOut(me){
    const d=me.door,t=yield* arrive(me,d);if(isRed(d))return yield* lockedOut(me,t);
    t.load.children.slice().forEach(b=>t.load.remove(b));
    const p=getOut(me,t,pick(LOOKS),1),tail={x:t.g.position.x-d.dir.x*5.4,z:t.g.position.z-d.dir.z*5.4},door=front(d,1),inside=front(d,-d.depth*.55);
    yield* walk(p,[side(t,1.9,-3.4),tail]);yield* face(p,t.g.position.x,t.g.position.z);
    for(let k=0;k<1;){const dt=yield;k+=dt/1.1;backDoor(t,ease(Math.min(1,k)));pose(p,{Lx:-1.4-1.3*k,Rx:-1.4-1.3*k},dt);}t.ramp.visible=true;
    const stuff=[0,1,2,3].map(i=>{const z=rnd(.45,.6),b=mesh(new T.BoxGeometry(z,z,z),mat(pick(['#b98a56','#a87a48','#c49a68'])),inside.x-d.n[0]*.9+d.n[1]*((i%3)-1)*.62,z/2+Math.floor(i/3)*.55,inside.z-d.n[1]*.9+d.n[0]*((i%3)-1)*.62,scene);b.userData.s=z;me.props.push(b);return b;});
    yield* walk(p,[door]);yield* face(p,d.at.x,d.at.z);yield* wait(p,.8,{Lx:-.7,Rx:-.7,Le:-.5,Re:-.5,bx:.55,lx:-.5,le:.9,rx:-.5,re:.9});rollDoor(d,true);yield* wait(p,.8,{Lx:-2.7,Rx:-2.7,bx:-.05});
    for(let i=0;stuff.length;i++){
      const b=stuff.pop();yield* walk(p,[inside]);yield* wait(p,.5,{...CARRY,bx:.4});scene.remove(b);me.props=me.props.filter(x=>x!==b);p.body.add(b);b.position.set(0,.22,.42);b.rotation.set(0,0,0);p.carry=b;
      yield* walk(p,[door,tail],1.15);yield* face(p,t.g.position.x,t.g.position.z);yield* wait(p,.5,{...CARRY,bx:.2});p.body.remove(b);p.carry=null;t.load.add(b);b.position.set(-.7+(i%3)*.68,.8+b.userData.s/2+Math.floor(i/3)*.56,-2.1);yield* walk(p,[door]);
    }
    yield* face(p,d.at.x,d.at.z);yield* wait(p,.5,{Lx:-2.7,Rx:-2.7});rollDoor(d,false);yield* wait(p,.9,{Lx:-.7,Rx:-.7,bx:.45});
    yield* walk(p,[tail]);t.ramp.visible=false;for(let k=0;k<1;){const dt=yield;k+=dt/1.1;backDoor(t,1-ease(Math.min(1,k)));pose(p,{Lx:-2.6+1.3*k,Rx:-2.6+1.3*k},dt);}
    yield* walk(p,[side(t,1.9,-3.4),side(t,1.5,1.6)]);gone(me,p);yield* leave(me,t,false);
  }
  function* redLock(me){const t=yield* arrive(me,me.door);yield* lockedOut(me,t);}
  function* lockedOut(me,t){
    // Remember who it was. When the real lock goes green, this same person comes back.
    const d=me.door,look=me.crew?.[0]||pick(LOOKS),p=getOut(me,t,look,1);S.out.set(d,look);const door=front(d,.75),panel=d.rec.panel,home=panel.position.clone();
    yield* walk(p,[side(t,1.9,-3.4),door]);yield* face(p,d.at.x,d.at.z);
    const grab={Lx:-.75,Rx:-.75,Le:-.35,Re:-.35,bx:.5,lx:-.45,le:.85,rx:-.45,re:.85};
    for(let n=0;n<3;n++){
      yield* wait(p,.45,grab);
      for(let k=0;k<.75;){const dt=yield;k+=dt;const j=Math.sin(k*46)*.035*(1-k/.75);panel.position.set(home.x+d.n[0]*Math.abs(j),home.y+Math.abs(j)*.8,home.z+d.n[1]*Math.abs(j));pose(p,{...grab,bx:.12+Math.sin(k*20)*.05,Lx:-1.05,Rx:-1.05},dt,14);}
      panel.position.copy(home);
    }
    yield* wait(p,.8,{hx:-.1,Lx:0,Rx:0});                                                     // looks at that red lock
    yield* wait(p,2.4,k=>({Rx:-2.75,Rz:-.42,Re:-1.85+Math.sin(k*13)*.16,hx:.1,hy:.28,bx:0}));  // scratches head
    yield* wait(p,1.2,{Lx:-.55,Rx:-.55,Lz:.85,Rz:-.85,Le:-.95,Re:-.95,hx:-.18});               // come on!
    yield* wait(p,.25,{rx:.55,re:.7});
    yield* wait(p,.22,{rx:-.95,re:.05,bx:-.12});panel.position.set(home.x-d.n[0]*.03,home.y,home.z-d.n[1]*.03);yield* wait(p,.12,{rx:-.95});panel.position.copy(home); // kicks the door
    yield* wait(p,.7,{rx:-.7,re:1.3,Lx:-.8,Le:-1,Rx:-.8,Re:-1,bx:.25});                         // ow
    yield* walk(p,[side(t,1.9,-3.4),side(t,1.5,1.6)],2.1,true);gone(me,p);yield* leave(me,t,true);
  }
  function* stroll(me){
    const look=me.look,all=doors(),start=pick(all),p=person(look),s=front(start,3);p.g.position.set(s.x,0,s.z);me.people.push(p);
    for(;;){
      if(!BUSY[hour()]){yield* walk(p,app._computePath({x:p.g.position.x,z:p.g.position.z},{x:15,z:9}).slice(1),1.4);p.phone=false;S.gate=p;yield* walk(p,[GATE,{x:15,z:24},{x:60,z:27}],1.4);S.gate=null;return;}
      const d=choose('walk')||pick(all),to=front(d,2.4);p.phone=Math.random()<.3;
      yield* walk(p,app._computePath({x:p.g.position.x,z:p.g.position.z},to).slice(1),rnd(1.15,1.5));p.phone=false;
      yield* face(p,d.at.x,d.at.z);yield* wait(p,rnd(1.5,3),{hx:-.12});
      yield* pick([()=>wait(p,2.2,k=>({Rx:-2.5,Rz:-.35,Re:-.5+Math.sin(k*9)*.35})),()=>wait(p,2.5,{Rx:-.75,Re:-1.35,hx:.35}),()=>wait(p,2,{Lz:.5,Rz:-.5,Le:-1.35,Re:-1.35,Lx:.35,Rx:.35})])();
    }
  }
  function* together(list){const live=new Set(list);for(const g of list)if(g.next().done)live.delete(g);while(live.size){const dt=yield;for(const g of [...live])if(g.next(dt).done)live.delete(g);}}
  function start(kind,look,door,crew){
    const me={people:[],props:[],look,crew};if(kind!=='stroll'){me.door=door||choose(kind==='redLock'?'red':'green');if(!me.door)return null;}
    me.kind=kind;me.run=({unload,moveOut,redLock,stroll})[kind](me);me.run.next();running.push(me);return me;
  }
  function finish(me){
    me.people.slice().forEach(p=>gone(me,p));me.props.forEach(drop);if(me.truck)drop(me.truck.g);
    if(me.door&&!me.door.rec.open)me.door.rec.target=1;running=running.filter(r=>r!==me);S.next=Math.min(S.next,S.clock+rnd(5,14)/Math.max(.2,BUSY[hour()]));
  }
  function frame(now){
    requestAnimationFrame(frame);const dt=Math.min(.05,(now-last)/1000);last=now;
    if(!app._webglAvailable||window.__swDeckVisible||document.hidden||!scene)return;
    if(off()){if(running.length){running.slice().forEach(finish);}moveDust(dt);return;}
    S.clock+=dt;
    for(const me of running.slice()){try{if(me.run.next(dt).done)finish(me);}catch(e){console.warn('Lot scene stopped',e.message);finish(me);}}
    // the main gate slides open for a truck; it stays shut for everybody it was shut for
    const g=app._eastGate;if(g&&(S.gate||running.some(r=>r.truck&&Math.hypot(r.truck.g.position.x-15,r.truck.g.position.z-13)<13)))g.target=g.openX;
    moveDust(dt);
    const busy=BUSY[hour()],trucks=running.filter(r=>r.kind!=='stroll').length,walkers=running.length-trucks;
    if(!busy)return; // the lot sleeps; anybody still here finishes up and goes home
    if(walkers<(busy>.5?2:1)&&S.clock>(S.walkNext||0)){start('stroll',pick(LOOKS));S.walkNext=S.clock+rnd(15,50);}
    if(S.clock>S.next&&trucks<2){
      // Paid up? The one who got locked out comes right back.
      const back=[...S.out].find(([d])=>status(d)==='green'&&!d.rec.open&&roomFor(d));
      if(back){S.out.delete(back[0]);start('unload',null,back[0],[back[1],pick(LOOKS.filter(l=>l!==back[1]))]);}
      else{const x=Math.random(),kind=x<.38?'redLock':x<.75?'unload':'moveOut';start(kind)||start('unload');}
      S.next=S.clock+rnd(18,45)/busy;
    }
  }
  function boot(){
    app=window.__swApp;T=window.THREE;
    if(!T||!app?.scene||!app.doorways?.length||!Object.keys(app._locks||{}).length)return setTimeout(boot,500);
    if(!app._webglAvailable||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    scene=app.scene;S={clock:0,next:3,out:new Map()};makeDust();last=performance.now();requestAnimationFrame(frame);
  }
  window.__swLotLife={start,at(h){S.hour=h;},lockedOut:()=>[...S.out.keys()].map(d=>d.label),running:()=>running,doors:()=>doors(),set(on){try{localStorage.setItem('sw_lot_life',on?'on':'off');}catch{}},get on(){return !off();}};
  boot();
})();
