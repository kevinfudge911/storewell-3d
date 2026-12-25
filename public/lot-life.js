/* Dec 24 2026 (Kevin): the lot is alive. Pretend visitors walk around, pull up in moving trucks, roll
   the door up and unload. At a red lock they tug the door, scratch their head, and peel out.
   It never ends: who comes, when and why is random, busiest by day and a little quieter at night (Central time).
   Real locks run the story: turn a unit red and its visitor is locked out; turn it green and they come back.
   Picture only: this never changes a lock, a saved status, history, or who may walk through a door. */
(()=>{
  'use strict';
  let T,Kit,Road,app,scene,S,actors=[],running=[],last=0;
  const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.floor(Math.random()*a.length)],clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
  const ease=t=>t*t*(3-2*t),turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const NORMAL={E:[1,0],W:[-1,0],N:[0,-1],S:[0,1]};
  const off=()=>{try{return localStorage.getItem('sw_lot_life')==='off';}catch{return false;}};
  const mats=new Map(),mat=(c,o={})=>{const k=c+JSON.stringify(o);if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:c,roughness:.85,...o}));return mats.get(k);};
  const mesh=(g,m,x=0,y=0,z=0,p)=>{const e=new T.Mesh(g,m);e.position.set(x,y,z);p?.add(e);return e;};
  function limb(p,len,r1,r2,m){mesh(new T.CylinderGeometry(r1,r2,len,10),m,0,-len/2,0,p).castShadow=true;mesh(new T.SphereGeometry(r1,10,8),m,0,0,0,p);}

  // How busy the lot is, 0 to 1, by the hour at the storage. Kevin, Dec 24: people at night too.
  const BUSY=[.55,.55,.55,.55,.55,.55,.55,.6,.7,.9,1,1,.9,.9,1,1,.9,.8,.7,.65,.6,.6,.55,.55];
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
    Kit.fuse(head);Kit.fuse(body,true);
    const p={g,body,head,L:arm(1),R:arm(-1),l:leg(1),r:leg(-1),phase:rnd(0,6),h:0,pose:{},goal:{},carry:null};
    g.scale.setScalar(rnd(.96,1.05));for(const q of [p.L,p.R,p.l,p.r]){Kit.fuse(q.a,true);Kit.fuse(q.e,true);}scene.add(g);actors.push(p);return p;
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
  function aside(p,t,dt){
    const q=p.g.position,rx=Math.cos(t.h),rz=-Math.sin(t.h),s=(p.side??=((q.x-t.g.position.x)*rx+(q.z-t.g.position.z)*rz)<0?-1:1);
    for(const k of [s,-s]){const x=q.x+rx*k*1.2*dt,z=q.z+rz*k*1.2*dt;if(app._ptBlocked({x:x+rx*k*.2,y:0,z:z+rz*k*.2},.3,{})||Road.inside(x,z,.25)&&!Road.inside(q.x,q.z,.25)){p.side=-k;continue;}q.x=x;q.z=z;p.h+=turn(p.h,Math.atan2(rx*k,rz*k))*Math.min(1,dt*6);p.g.rotation.y=p.h;p.phase+=dt*5;pose(p,stride(p,1.2),dt,16);return;}
  }
  function* wait(p,time,o={}){for(let t=0;t<time;){const dt=yield;t+=dt;pose(p,typeof o==='function'?o(t):o,dt);}}
  function* face(p,x,z){const h=Math.atan2(x-p.g.position.x,z-p.g.position.z);while(Math.abs(turn(p.h,h))>.05){const dt=yield;p.h+=clamp(turn(p.h,h),-4.5*dt,4.5*dt);p.g.rotation.y=p.h;p.phase+=dt*6;pose(p,stride(p,.6),dt);}}
  // How high the ramp or the truck floor is under somebody's feet.
  function deck(t,q){const dx=q.x-t.g.position.x,dz=q.z-t.g.position.z,a=dx*Math.sin(t.h)+dz*Math.cos(t.h),b=Math.abs(dx*Math.cos(t.h)-dz*Math.sin(t.h));return b>1.05?0:.79*clamp((a+5.15)/2,0,1);}
  function* walk(p,pts,speed=1.35,mad=false){
    for(const q of pts)for(;;){
      const dx=q.x-p.g.position.x,dz=q.z-p.g.position.z,d=Math.hypot(dx,dz);if(d<.08)break;
      const dt=yield,h=Math.atan2(dx,dz),t=turn(p.h,h);p.h+=clamp(t,-6*dt,6*dt);p.g.rotation.y=p.h;
      const step=Math.min(d,speed*dt*clamp(1.15-Math.abs(t)*.6,.1,1));let mx=dx/d*step,mz=dz/d*step;
      if((p.held||0)<9&&Road.rolling(p.g.position.x+dx/d*.6,p.g.position.z+dz/d*.6)&&!Road.rolling(p.g.position.x,p.g.position.z)){p.held=(p.held||0)+dt;pose(p,p.carry?CARRY:{hy:.5},dt);continue;}
      if(p.held)p.held=Math.max(0,p.held-dt*.5);
      if(p.free){p.slow=(p.slow||0)+dt;if(p.slow>70||Road.inside(q.x,q.z,.3)&&d<4){p.slow=0;break;}const b=Road.inside(p.g.position.x+mx,p.g.position.z+mz,.4);if(b){const lat=(p.g.position.x-b.x)*b.c-(p.g.position.z-b.z)*b.s,s=(p.dodge??=lat<0?-1:1)*speed*dt;mx=b.c*s;mz=-b.s*s;}else p.dodge=undefined;}
      p.g.position.x+=mx;p.g.position.z+=mz;p.g.position.y=p.deck?deck(p.deck,p.g.position):0;
      p.phase+=speed*dt*4.4;pose(p,stride(p,speed,mad),dt,16);
    }
  }

  /* ---------- the truck (a made-up rental company) ---------- */
  const FLEET=[['#b3221d','HAUL-A-LOT'],['#1f5f8b','MOVE-IT-MIKE'],['#2f7d4f','BOX AND GO'],['#c9781a','EASY LOAD']];
  function sideArt([red,name]){
    const c=document.createElement('canvas');c.width=1024;c.height=512;const x=c.getContext('2d');
    x.fillStyle='#f3f1ec';x.fillRect(0,0,1024,512);x.fillStyle=red;x.beginPath();x.moveTo(0,512);x.lineTo(0,398);x.quadraticCurveTo(520,470,1024,300);x.lineTo(1024,512);x.fill();
    x.fillStyle='#23262b';x.beginPath();x.moveTo(0,512);x.lineTo(0,452);x.quadraticCurveTo(560,506,1024,376);x.lineTo(1024,512);x.fill();
    x.fillStyle='#23262b';x.font='italic 900 128px "Arial Black",Arial';x.textAlign='center';x.fillText(name,512,190,960);
    x.fillStyle=red;x.font='700 50px Arial';x.fillText('MOVING TRUCKS',512,268);
    const t=new T.CanvasTexture(c);t.anisotropy=4;return t;
  }
  function truck(co=(k=>FLEET.find(f=>f[0]===k))(rare(FLEET.map(f=>f[0]),'color'))){
    const g=new T.Group(),b=new T.Group();g.add(b);S.sides??={};const red=co[0];
    const white=mat('#f3f1ec',{roughness:.5}),dark=mat('#23262b'),glass=mat('#1a2630',{roughness:.12,metalness:.4}),chrome=mat('#b9bdc2',{roughness:.3,metalness:.8});
    mesh(new T.BoxGeometry(2,.22,6.4),dark,0,.62,0,b);
    // cargo box, open at the back
    const art=S.sides[red]??=new T.MeshStandardMaterial({map:sideArt(co),roughness:.55}),H=2.35,L=4.2,W=2.2,y=.74+H/2,z=-1.05;
    for(const s of [1,-1]){const w=mesh(new T.PlaneGeometry(L,H),art,s*W/2,y,z,b);w.rotation.y=s*Math.PI/2;w.castShadow=true;mesh(new T.PlaneGeometry(L,H),mat('#8d8a82'),s*(W/2-.03),y,z,b).rotation.y=-s*Math.PI/2;}
    mesh(new T.BoxGeometry(W,.06,L),white,0,.74+H,z,b).castShadow=true;mesh(new T.BoxGeometry(W,.06,L),mat('#6b5c48'),0,.76,z,b);mesh(new T.BoxGeometry(W,H,.05),white,0,y,z+L/2,b);
    const load=new T.Group();b.add(load);for(let i=0;i<9;i++){const s=rnd(.45,.62);mesh(new T.BoxGeometry(s,s,s),mat(pick(['#b98a56','#a87a48','#c49a68'])),-.7+(i%3)*.68,.8+s/2+Math.floor(i/6)*.56,-2.1+(Math.floor(i/3)%2)*.8,load);}
    const back=mesh(new T.PlaneGeometry(W-.08,H-.06),S.roll??=new T.MeshStandardMaterial({map:app.rollupTex(),roughness:.7}),0,y,z-L/2-.01,b);back.rotation.y=Math.PI;
    // cab
    const sh=new T.Shape();sh.moveTo(1.12,.5);sh.lineTo(3.2,.5);sh.lineTo(3.24,1.22);sh.lineTo(2.55,1.42);sh.lineTo(1.98,2.28);sh.lineTo(1.12,2.34);sh.closePath();
    const cab=mesh(new T.ExtrudeGeometry(sh,{depth:1.92,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:2}),mat(red,{roughness:.35,metalness:.2}),.96,0,0,b);cab.rotation.y=-Math.PI/2;cab.castShadow=true;
    const ws=mesh(new T.PlaneGeometry(1.76,.94),glass,0,1.87,2.33,b);ws.rotation.x=-.585;
    for(const s of [1,-1]){const w=mesh(new T.PlaneGeometry(.72,.52),glass,s*1.025,1.86,1.62,b);w.rotation.y=s*Math.PI/2;mesh(new T.BoxGeometry(.06,.34,.18),dark,s*1.2,1.72,2.24,b);}
    mesh(new T.BoxGeometry(2.05,.24,.2),chrome,0,.55,3.3,b);mesh(new T.BoxGeometry(1.1,.3,.05),dark,0,.95,3.29,b);
    for(const s of [1,-1]){mesh(new T.BoxGeometry(.32,.2,.06),mat('#fff7dc',{emissive:'#ffefb0',emissiveIntensity:.7}),s*.76,.95,3.3,b);mesh(new T.BoxGeometry(.16,.3,.05),mat('#c01f1a',{emissive:'#ff2a1d',emissiveIntensity:.5}),s*.98,.86,-3.2,b);}
    const wheels=[];for(const wz of [2.25,-2])for(const s of [1,-1]){const w=new T.Group();w.position.set(s*.94,.43,wz);g.add(w);const t=mesh(new T.CylinderGeometry(.43,.43,.3,20),mat('#17181a',{roughness:.95}),0,0,0,w);t.rotation.z=Math.PI/2;t.castShadow=true;const r=mesh(new T.CylinderGeometry(.23,.23,.32,6),chrome,0,0,0,w);r.rotation.z=Math.PI/2;wheels.push(w);}
    const ramp=mesh(new T.BoxGeometry(.95,.05,2.1),chrome,0,.4,-4.12,b);ramp.rotation.x=-.375;ramp.visible=false;
    Kit.fuse(ramp);wheels.forEach(w=>Kit.fuse(w));for(const s of [1,-1])mesh(new T.BoxGeometry(.01,1.5,.86),mat('#14171b'),s*1.016,1.38,1.68,b);scene.add(g);return cabDoors({g,b,wheels,back,load,ramp,h:0,v:0,back0:back.position.y,H,len:6.7,truck:true,color:red});
  }
  function backDoor(t,open){const s=1-.94*open;t.back.scale.y=s;t.back.position.y=t.back0+(t.H-.06)*(1-s)/2;}
  // cab doors for the moving truck
  function cabDoors(t){t.parts={};Kit.doors(t,t.b,{x:1.02,z1:1.22,z2:2.16,low:.62,belt:1.56,roof:2.22,glassX:1.035,glassZ:1.98,c:t.color});return t;}
  function place(t){
    t.g.rotation.y=t.h;const r=t.trailer;if(!r)return;
    // the trailer's wheels follow where the hitch pulls them
    const hx=t.g.position.x-Math.sin(t.h)*(t.len/2+.15),hz=t.g.position.z-Math.cos(t.h)*(t.len/2+.15);
    if(!r.set){r.ax=hx-Math.sin(t.h)*r.back;r.az=hz-Math.cos(t.h)*r.back;r.set=true;}
    const dx=hx-r.ax,dz=hz-r.az,d=Math.hypot(dx,dz)||1,h=Math.atan2(dx,dz),b=clamp(turn(t.h,h),-1.15,1.15);r.h=t.h+b;
    r.ax=hx-Math.sin(r.h)*r.back;r.az=hz-Math.cos(r.h)*r.back;r.g.position.set(hx,0,hz);r.g.rotation.y=r.h;r.wheels.forEach(w=>w.rotation.x+=t.v*.0016/.35*10);
  }
  // Keep a path off parked vehicles, on the side away from their wall.
  function clear(pts,room=2.75){
    const parked=S.cars.filter(c=>c.parked&&c.door);if(!parked.length||pts.length<2)return pts;const out=[pts[0]];
    for(let i=1;i<pts.length;i++){const a=pts[i-1],b=pts[i],n=Math.max(1,Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/2));for(let k=1;k<=n;k++)out.push({x:a.x+(b.x-a.x)*k/n,z:a.z+(b.z-a.z)*k/n});}
    let hit=false;
    const moved=out.map((q,i)=>{if(!i||i===out.length-1)return q;let x=q.x,z=q.z;for(const c of parked){const f={x:Math.sin(c.h),z:Math.cos(c.h)},dx=x-c.g.position.x,dz=z-c.g.position.z,al=dx*f.x+dz*f.z,half=(c.len||6.4)/2+2.2,back=half+(c.trailer?4.2:0);if(al>half||al<-back)continue;const n=c.door.n,off=dx*n[0]+dz*n[1];if(off>-3&&off<room){const m=room-off;x+=n[0]*m;z+=n[1]*m;hit=true;}}return app._ptBlocked({x,y:0,z},.9,{})?q:{x,z};});
    if(!hit)return pts;for(let k=0;k<2;k++)for(let i=1;i<moved.length-1;i++)moved[i]={x:(moved[i-1].x+moved[i].x*2+moved[i+1].x)/4,z:(moved[i-1].z+moved[i].z*2+moved[i+1].z)/4};return moved;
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
    return S.doors??=app.doorways.filter(d=>(d.rec?.panel||d.rec?.swing)&&NORMAL[d.face]).map(d=>{
      const n=NORMAL[d.face],along=d.face==='E'||d.face==='W',at=along?{x:d.fixed,z:d.a}:{x:d.a,z:d.fixed};
      const lock=Object.values(app._locks).find(l=>l.face===d.face&&Math.hypot(l.pos.x-at.x,l.pos.z-at.z)<.6);if(!lock)return null;
      // the truck parks beside the door, along the lane, back end toward it
      const ways=[];for(const s of [1,-1])for(const out of [3.6,4,3.3]){if(ways.some(q=>q.s===s))continue;
        const dir=along?{x:0,z:s}:{x:s,z:0},c={x:at.x+n[0]*out+dir.x*5.2,z:at.z+n[1]*out+dir.z*5.2};let ok=true;
        for(let k=-4.4;k<=3.8&&ok;k+=.8)for(const w of [-1.3,1.3])if(app._ptBlocked({x:c.x+dir.x*k+dir.z*w,y:0,z:c.z+dir.z*k+dir.x*w},.1,{})){ok=false;break;}
        if(ok&&inYard(c))ways.push({s,park:c,dir,h:Math.atan2(dir.x,dir.z)});
      }
      return ways.length?{rec:d.rec,lock,label:lock.label,at,n,w:d.w,depth:Math.min(d.depth||3,3.4),ways,...ways[0]}:null;
    }).filter(Boolean);
  }
  const inYard=p=>p.z<11&&p.x>-39&&p.x<46&&!(p.z>-3&&p.x>9&&p.x<24); // nobody parks in the gateway
  const front=(d,out)=>({x:d.at.x+d.n[0]*out,z:d.at.z+d.n[1]*out});
  // Two trucks never share a parking spot: a door is free only when no other visit parks near it.
  const roomFor=d=>!running.some(r=>r.door&&Math.hypot(r.door.park.x-d.park.x,r.door.park.z-d.park.z)<19);
  // Spread the visits over every side of every building, the outer ones too, with something always going on near whoever is looking.
  const face_=d=>d.lock.face+Math.round(d.n[0]?d.at.x:d.at.z);
  function choose(kind){
    const p=who(),busy=new Set(running.map(r=>r.door)),far=d=>Math.hypot(d.at.x-p.x,d.at.z-p.z);
    const list=doors().filter(d=>{return !busy.has(d)&&(kind==='walk'||!((S.bad.get(d)||0)>S.clock))&&(kind==='red'||kind==='walk'||![...S.show].some(q=>q.rec===d.rec))&&(kind==='walk'||roomFor(d))&&!d.rec.open&&(kind==='red'?isRed(d):status(d)==='green');});
    list.sort((a,b)=>far(a)-far(b));if(!list.length)return;if(kind==='walk')return pick(list.slice(0,14));
    if(kind==='red'&&far(list[0])<16)return list[0]; // standing at a red one: that is who comes
    const sides=[...new Set(list.slice(0,Math.random()<.6?45:999).map(face_))].sort((a,b)=>(S.used.get(a)??-1)-(S.used.get(b)??-1)),side=sides[Math.random()<.7?0:Math.floor(Math.random()*sides.length)];
    const d=pick(list.filter(d=>face_(d)===side).slice(0,8));S.used.set(side,S.clock+Math.random());return d;
  }
  function rollDoor(d,up){d.up=up;if(!d.rec.open)lift_(d.rec,up);}
  // Roll-up doors and walk-in doors both: put it up or shut, and ask how it stands.
  const lift_=(c,up)=>{c.target=c.swing?(up?c.openRot:c.closedRot):up?.06:1;},ajar=c=>c.swing?Math.abs(c.cur-c.closedRot)>.02:c.cur<.985,called=c=>c.swing?Math.abs(c.target-c.closedRot)>.1:c.target<.9,wide=c=>c.swing?Math.abs(c.cur-c.closedRot)>.4:c.cur<.75;

  /* ---------- what is inside: seen whenever a rented door is up ---------- */
  function rooms(){
    if(S.rooms)return S.rooms;const signs=scene.children.filter(o=>o.isMesh||o.isSprite);
    return S.rooms=app.doorways.filter(d=>(d.rec?.panel||d.rec?.swing)&&NORMAL[d.face]).map(d=>{
      const n=NORMAL[d.face],along=d.face==='E'||d.face==='W',at=along?{x:d.fixed,z:d.a}:{x:d.a,z:d.fixed},lock=Object.values(app._locks).find(l=>l.face===d.face&&Math.hypot(l.pos.x-at.x,l.pos.z-at.z)<.6);if(!lock)return null;
      const sign=signs.find(o=>o!==d.rec.panel&&o!==lock.mesh&&Math.hypot(o.position.x-at.x-n[0]*.12,o.position.z-at.z-n[1]*.12)<.045&&Math.abs(o.position.y-lock.pos.y-1.05)<.08);
      return {rec:d.rec,lock,sign,at,n,label:lock.label,w:d.w,depth:Math.min(d.depth||3,3.4)};
    }).filter(Boolean);
  }
  // A few doors near you are up, with the owner off at the dumpster. They only open out of arm's reach.
  function airing(){
    if(S.clock<S.air)return;S.air=S.clock+1.5;const p=who(),far=q=>Math.hypot(q.at.x-p.x,q.at.z-p.z),busy=BUSY[hour()],want=busy>.5?(S.most>3?4:2):busy>.15?1:0;
    for(const q of [...S.show])if(!want||status(q)!=='green'||q.rec.open||far(q)>62||S.show.size>want+1){S.show.delete(q);}
    if(S.show.size>=want)return;
    const near=rooms().filter(q=>!S.show.has(q)&&status(q)==='green'&&!q.rec.open&&!called(q.rec)&&far(q)>13&&far(q)<48&&!running.some(r=>r.door&&Math.hypot(r.door.at.x-q.at.x,r.door.at.z-q.at.z)<7)&&![...S.show].some(o=>Math.hypot(o.at.x-q.at.x,o.at.z-q.at.z)<6));
    if(near.length){near.sort((a,b)=>far(a)-far(b));const q=pick(near.slice(0,8));S.show.add(q);lift_(q.rec,true);}
  }
  function look(){
    for(const q of rooms()){
      const up=ajar(q.rec),mine=!q.rec.open&&called(q.rec),st=status(q);
      // A lot scene never holds a door up on a lock that isn't solid green.
      if(mine&&st!=='green'&&!running.some(r=>r.door?.rec===q.rec)||mine&&!S.show.has(q)&&!running.some(r=>r.door?.rec===q.rec))lift_(q.rec,false);
      if(up&&!q.stuff&&['green','yellow','red','flashred','flashgreen'].includes(st)){q.stuff=Kit.room(q.label,q.w,q.depth,running.some(r=>r.door?.rec===q.rec&&r.bring));q.stuff.position.set(q.at.x,0,q.at.z);q.stuff.rotation.y=Math.atan2(q.n[0],q.n[1]);scene.add(q.stuff);}
      else if(!up&&q.stuff){drop(q.stuff);q.stuff=null;}
      // the number and lock light would hang in mid-air in front of the view
      const hide=(mine||window.__swTour)&&wide(q.rec)&&st==='green';if(q.hid!==hide){q.hid=hide;q.lock.mesh.visible=!hide;if(q.sign)q.sign.visible=!hide;}
    }
  }

  /* ---------- the stories ---------- */
  const ROAD={x:15,z:45},GATE={x:15,z:17},lane=d=>ROAD.z+d*2; // drive on the right
  const side=(t,s,back=0)=>({x:t.g.position.x+Math.cos(t.h)*s+Math.sin(t.h)*back,z:t.g.position.z-Math.sin(t.h)*s+Math.cos(t.h)*back});
  const who=()=>(app[{walk:'walker',drive:'car',fly:'flyer',ufo:'ufo'}[app.mode]]||app.walker).g.position;
  function join(t,d){t.door=d;S.cars.push(t);if(!t.g.parent)scene.add(t.g);if(t.trailer)scene.add(t.trailer.g);return t;}
  // Park facing the way they drove up, like anybody would, when that spot is open.
  function facing(t,d){
    if(d.ways.length<2)return;const p=Road.route(t,{x:15,z:9},front(d,3.6)),b=p[p.length-1];let a=p[0];for(let i=p.length-2;i>=0;i--){a=p[i];if(Math.hypot(a.x-b.x,a.z-b.z)>7)break;}
    const best=[...d.ways].sort((u,v)=>(v.dir.x-u.dir.x)*(b.x-a.x)+(v.dir.z-u.dir.z)*(b.z-a.z))[0],near=running.some(r=>r.door&&r.door!==d&&Math.hypot(r.door.park.x-best.park.x,r.door.park.z-best.park.z)<17);
    if(!near)Object.assign(d,best);
  }
  function* arrive(me,d){
    const t=me.truck=me.make?me.make():truck();if(!me.already)facing(t,d);let park=d.park;t.n=S.count=(S.count||0)+1;t.g.parent?.remove(t.g);Road.size(t);
    if(t.trailer){const far={x:park.x+d.dir.x*3.4,z:park.z+d.dir.z*3.4};if([0,2,4].every(k=>!app._ptBlocked({x:park.x+d.dir.x*k,y:0,z:park.z+d.dir.z*k},1.2,{})))park=far;}
    else if(!t.truck)park={x:park.x-d.dir.x*1.5,z:park.z-d.dir.z*1.5};
    if(me.already){t.g.position.set(park.x,0,park.z);t.h=d.h;if(Road.body(t).some(b=>S.cars.some(o=>Road.held(o).some(q=>Road.hit(b,q,.5)))))return null;join(t,d);place(t);t.parked=true;return t;}
    // Work out the whole drive first, in and out, before anybody sees it.
    const from=Math.random()<.5?-1:1,way=yield* Road.wayIn(t,from,park,d.h,me.soon?46:112);
    if(way&&t.trailer){const e=way[way.length-1];t.g.position.set(e.x+Math.sin(e.h)*t.ax,0,e.z+Math.cos(e.h)*t.ax);t.h=e.h;t.trailer.h=e.th??e.h;t.trailer.set=true;if(!(yield* Road.wayOut(t,1)))way.length=0;t.trailer.set=false;}
    if(!way?.length){S.bad.set(d,S.clock+(me.soon?1:240));return null;}
    while(!Road.clearAt(way[0],way[0].h,12))yield;
    const q=way[0];t.g.position.set(q.x+Math.sin(q.h)*t.ax,0,q.z+Math.cos(q.h)*t.ax);t.h=q.h;t.v=8;join(t,d);place(t);
    yield* Road.drive(t,way,{top:12,place,again:()=>Road.anew(t,park,d.h)});if(t.lost)return null;t.parked=true;return t;
  }
  const DUCK={bx:.42,hx:-.2,lx:-1.15,le:1.25,rx:-1.15,re:1.25};
  const part=(t,k,on)=>{const q=t.parts?.[k];if(q)q.to=on?1:0;};
  // Door opens, they climb out, and push it shut behind them.
  function* getOut(me,t,look,s){
    const k=s>0?'left':'right',z=t.seat??1.6,W=(t.w||2)/2;part(t,k,true);for(let q=0;q<.55;)q+=yield;
    const p=person(look),a=side(t,s*(W-.3),z);p.g.position.set(a.x,0,a.z);p.h=t.h+s*Math.PI/2;p.g.rotation.y=p.h;me.people.push(p);for(let i=0;i<14;i++)pose(p,DUCK,.05,30);
    yield* wait(p,.35,DUCK);const b=side(t,s*(W+.62),z-.2);
    for(let q=0;q<1;){const dt=yield;q=Math.min(1,q+dt/.75);const e=ease(q);p.g.position.set(a.x+(b.x-a.x)*e,0,a.z+(b.z-a.z)*e);const u={};for(const j in DUCK)u[j]=DUCK[j]*(1-e);p.phase+=dt*5;pose(p,{...stride(p,.7),...(e<.7?u:{})},dt,12);}
    yield* walk(p,[side(t,s*(W+.75),z-.75)]);yield* face(p,side(t,s*W,z).x,side(t,s*W,z).z);part(t,k,false);yield* wait(p,.45,{Lx:-1.25,Rx:-1.25,Le:-.1,Re:-.1,bx:.12});return p;
  }
  function* getIn(me,p,t,s){
    const k=s>0?'left':'right',z=t.seat??1.6,W=(t.w||2)/2;yield* walk(p,around(t,xz(p),side(t,s*(W+.75),z-.7)));yield* face(p,side(t,s*W,z).x,side(t,s*W,z).z);part(t,k,true);yield* wait(p,.6,{Rx:-1.2,Re:-.3,bx:.1});
    const a=side(t,s*(W+.62),z-.2),b=side(t,s*(W-.3),z);yield* walk(p,[a],.9);
    for(let q=0;q<1;){const dt=yield;q=Math.min(1,q+dt/.7);const e=ease(q);p.g.position.set(a.x+(b.x-a.x)*e,0,a.z+(b.z-a.z)*e);p.h+=clamp(turn(p.h,t.h),-3*dt,3*dt);p.g.rotation.y=p.h;pose(p,DUCK,dt,9);}
    gone(me,p);part(t,k,false);for(let q=0;q<.6;)q+=yield;
  }
  // The back of the vehicle: trunk lid, hatch or tailgate.
  const behind=t=>{const f={x:Math.sin(t.h),z:Math.cos(t.h)},k=t.tail+.45;return {x:t.g.position.x-f.x*k,z:t.g.position.z-f.z*k};};
  function* hatch(p,t,on){
    if(!t.parts?.hatch||t.trailer||(t.parts.hatch.to===1)===on)return;yield* walk(p,around(t,xz(p),behind(t)));yield* face(p,t.g.position.x,t.g.position.z);const low=t.kind==='pickup';
    if(on){yield* wait(p,.45,low?{Lx:-1.1,Rx:-1.1,bx:.15}:{Rx:-.8,Re:-.4,bx:.35});part(t,'hatch',true);yield* wait(p,.75,low?{Lx:-.55,Rx:-.55,bx:.35}:{Lx:-2.2,Rx:-2.5,bx:-.05});}
    else{yield* wait(p,.4,low?{Lx:-.6,Rx:-.6,bx:.5}:{Lx:-2.7,Rx:-2.7,bx:-.05});part(t,'hatch',false);yield* wait(p,.65,low?{Lx:-1.4,Rx:-1.4,bx:.1}:{Lx:-1.1,Rx:-1.1,bx:.3});}
  }
  // It runs all day, so hand back the memory of everyone who leaves.
  const drop=o=>{o.parent?.remove(o);o.traverse(m=>m.geometry?.dispose());};
  function gone(me,p){drop(p.g);actors=actors.filter(a=>a!==p);me.people=me.people.filter(a=>a!==p);}
  function* leave(me,t,mad){
    const to=Math.random()<.5?-1:1;let way=null;for(let k=0;!way;k++){way=yield* Road.wayOut(t,k%2?-to:to);if(way)break;if(k>3&&S.far(t))return;for(let q=0;q<2.5;)q+=yield;}
    t.parked=false;
    if(mad){
      // spin the tires, throw gravel, whip it around and go
      for(let k=0;k<1.5;){const dt=yield;k+=dt;dust(t,3);t.wheels[2].rotation.x+=dt*40;t.wheels[3].rotation.x+=dt*40;t.b.rotation.x=-.03;t.b.position.x=Math.sin(k*42)*.02;t.b.position.y=Math.abs(Math.sin(k*30))*.02;}
      t.b.position.set(0,0,0);
    }
    yield* Road.drive(t,way,{again:()=>t.g.position.z<8?Road.wayOut(t,to):(function*(){return null;})(),top:mad?14:12,stop:false,mad,place,each:mad?(t,s)=>{if(t.v>.5&&t.v<9&&s<70){dust(t,2);t.b.rotation.z=Math.sin(s*2.2)*.035;}else t.b.rotation.z*=.9;}:null});
  }
  function* unload(me){
    const d=me.door,t=yield* arrive(me,d);if(!t)return;if(isRed(d))return yield* lockedOut(me,t);const a=me.crew||[...LOOKS].sort(()=>Math.random()-.5);
    const p1=yield* getOut(me,t,a[0],1);yield* wait(p1,.4);const p2=yield* getOut(me,t,a[1],-1);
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
        p.deck=t;yield* walk(p,[tail,side(t,i%2?.25:-.25,-3)],1.2);yield* face(p,t.g.position.x,t.g.position.z);yield* wait(p,.5,{...CARRY,bx:.3});
        t.load.remove(box);p.body.add(box);box.position.set(0,.22,.42);box.rotation.set(0,0,0);p.carry=box;
        yield* wait(p,.25,CARRY);yield* walk(p,[side(t,0,-5.3)],1.1);p.deck=null;yield* walk(p,[door,inside],1.15);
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
    yield* together([getIn(me,p1,t,1),getIn(me,p2,t,-1)]);yield* leave(me,t,false);
  }
  // Moving out: the boxes come from the unit and go in the truck.
  function* moveOut(me){
    const d=me.door,t=yield* arrive(me,d);if(!t)return;if(isRed(d))return yield* lockedOut(me,t);
    t.load.children.slice().forEach(b=>t.load.remove(b));
    const p=yield* getOut(me,t,pick(LOOKS),1),tail={x:t.g.position.x-d.dir.x*5.4,z:t.g.position.z-d.dir.z*5.4},door=front(d,1),inside=front(d,-d.depth*.55);
    yield* walk(p,[side(t,1.9,-3.4),tail]);yield* face(p,t.g.position.x,t.g.position.z);
    for(let k=0;k<1;){const dt=yield;k+=dt/1.1;backDoor(t,ease(Math.min(1,k)));pose(p,{Lx:-1.4-1.3*k,Rx:-1.4-1.3*k},dt);}t.ramp.visible=true;
    const stuff=[0,1,2,3].map(i=>{const z=rnd(.45,.6),b=mesh(new T.BoxGeometry(z,z,z),mat(pick(['#b98a56','#a87a48','#c49a68'])),inside.x-d.n[0]*.9+d.n[1]*((i%3)-1)*.62,z/2+Math.floor(i/3)*.55,inside.z-d.n[1]*.9+d.n[0]*((i%3)-1)*.62,scene);b.userData.s=z;me.props.push(b);return b;});
    yield* walk(p,[door]);yield* face(p,d.at.x,d.at.z);yield* wait(p,.8,{Lx:-.7,Rx:-.7,Le:-.5,Re:-.5,bx:.55,lx:-.5,le:.9,rx:-.5,re:.9});rollDoor(d,true);yield* wait(p,.8,{Lx:-2.7,Rx:-2.7,bx:-.05});
    for(let i=0;stuff.length;i++){
      const b=stuff.pop();yield* walk(p,[inside]);yield* wait(p,.5,{...CARRY,bx:.4});scene.remove(b);me.props=me.props.filter(x=>x!==b);p.body.add(b);b.position.set(0,.22,.42);b.rotation.set(0,0,0);p.carry=b;
      yield* walk(p,[door,side(t,0,-5.3)],1.15);p.deck=t;yield* walk(p,[side(t,0,-3)],1.1);yield* face(p,t.g.position.x,t.g.position.z);yield* wait(p,.5,{...CARRY,bx:.2});p.body.remove(b);p.carry=null;t.load.add(b);b.position.set(-.7+(i%3)*.68,.8+b.userData.s/2+Math.floor(i/3)*.56,-2.1);yield* walk(p,[side(t,0,-5.3)],1.2);p.deck=null;yield* walk(p,[door]);
    }
    yield* face(p,d.at.x,d.at.z);yield* wait(p,.5,{Lx:-2.7,Rx:-2.7});rollDoor(d,false);yield* wait(p,.9,{Lx:-.7,Rx:-.7,bx:.45});
    yield* walk(p,[tail]);t.ramp.visible=false;for(let k=0;k<1;){const dt=yield;k+=dt/1.1;backDoor(t,1-ease(Math.min(1,k)));pose(p,{Lx:-2.6+1.3*k,Rx:-2.6+1.3*k},dt);}
    yield* walk(p,[side(t,1.9,-3.4)]);yield* getIn(me,p,t,1);yield* leave(me,t,false);
  }
  /* ---------- cars, pickups and trailers ---------- */
  const opening=p=>[[.8,{Lx:-.7,Rx:-.7,Le:-.5,Re:-.5,bx:.55,lx:-.5,le:.9,rx:-.5,re:.9}],[.8,{Lx:-2.7,Rx:-2.7,bx:-.05}]];
  function* lift(p,d){const [a,b]=opening(p);yield* face(p,d.at.x,d.at.z);yield* wait(p,a[0],a[1]);rollDoor(d,true);yield* wait(p,b[0],b[1]);}
  function* shut(p,d){yield* walk(p,[front(d,1)]);yield* face(p,d.at.x,d.at.z);yield* wait(p,.5,{Lx:-2.7,Rx:-2.7});rollDoor(d,false);yield* wait(p,.9,{Lx:-.7,Rx:-.7,bx:.45});}
  const spot=o=>o.getWorldPosition(new T.Vector3());
  // Where to stand to reach something on a vehicle: beside it, on the door side.
  function reach(t,o,s=1){const w=o.visible?spot(o):null,n=t.door.n,h=t.g.position,f={x:Math.sin(t.h),z:Math.cos(t.h)};if(!w||o.userData.where==='trunk'||o.userData.where==='bed'&&!t.trailer){const k=t.tail+.45;return {x:h.x-f.x*k+n[0]*.4*s,z:h.z-f.z*k+n[1]*.4*s};}const a=(w.x-h.x)*f.x+(w.z-h.z)*f.z;return {x:h.x+f.x*a-n[0]*1.65*s,z:h.z+f.z*a-n[1]*1.65*s};}
  const around=(t,from,to)=>{ // step around the bumper instead of through the car
    const h=t.g.position,f={x:Math.sin(t.h),z:Math.cos(t.h)},r={x:f.z,z:-f.x},loc=q=>[(q.x-h.x)*r.x+(q.z-h.z)*r.z,(q.x-h.x)*f.x+(q.z-h.z)*f.z],a=loc(from),b=loc(to);
    if(Math.sign(a[0])===Math.sign(b[0])||Math.min(Math.abs(a[0]),Math.abs(b[0]))<.3&&Math.min(a[1],b[1])<-t.tail)return [to];const back=-(t.tail+(t.trailer?3.9:0)+.7),ahead=(t.len||6.4)/2+.9,k=Math.abs(a[1]-back)+Math.abs(b[1]-back)<Math.abs(a[1]-ahead)+Math.abs(b[1]-ahead)?back:ahead;
    return [[Math.sign(a[0])*1.6,k],[Math.sign(b[0])*1.6,k]].map(([x,z])=>({x:h.x+r.x*x+f.x*z,z:h.z+r.z*x+f.z*z})).concat(to);
  };
  const xz=p=>({x:p.g.position.x,z:p.g.position.z});
  function take(p,o){const k=o.userData;o.parent.remove(o);o.visible=true;p.body.add(o);o.position.set(0,.2-(k.h||.45)/2,.24+(k.d||.45)/2);o.rotation.set(0,0,0);p.carry=o;}
  function setDown(p,me,x,y,z,ry=0){const o=p.carry;p.body.remove(o);p.carry=null;o.position.set(x,y,z);o.rotation.set(0,ry,0);scene.add(o);if(!me.props.includes(o))me.props.push(o);}
  // Two people, one big thing. The one in back follows the one in front.
  function* duo(p1,p2,o,pts,me){
    const long=(o.userData.w||1.9)+.55,w=spot(o);o.parent.remove(o);scene.add(o);if(!me.props.includes(o))me.props.push(o);p1.carry=p2.carry=o;const from=w.y;let k=0;
    const grab={...CARRY,Lx:-.55,Rx:-.55,Le:-.55,Re:-.55};
    // carry it off the car first
    for(const g of [walk(p1,[pts[0]],1),walk(p2,[{x:pts[0].x-Math.sin(p1.h)*long,z:pts[0].z-Math.cos(p1.h)*long}],1)])g.next();
    const lead=walk(p1,pts,.95);lead.next();let done=false;
    while(!done){
      const dt=yield;done=lead.next(dt).done;const a=p1.g.position,b=p2.g.position;let dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||1;const need=d-long;if(Math.abs(need)>.02){const st=clamp(need,-2.2*dt,2.2*dt);b.x-=dx/d*st;b.z-=dz/d*st;}
      p2.h=Math.atan2(a.x-b.x,a.z-b.z);p2.g.rotation.y=p2.h;p2.phase+=dt*4.2;pose(p2,{...stride(p2,.95),...grab},dt,14);p1.L.a.rotation.x=p1.R.a.rotation.x=.35;
      k=Math.min(1,k+dt*1.2);o.position.set((a.x+b.x)/2,from+(.72-from)*ease(k),(a.z+b.z)/2);if(k<1)o.position.lerpVectors(w,new T.Vector3((a.x+b.x)/2,.72,(a.z+b.z)/2),ease(k));o.rotation.set(0,p2.h+Math.PI/2,0);
    }
    p1.carry=p2.carry=null;
  }
  // They brought it on a car, a pickup or a trailer. Everything tied down comes off and goes in.
  function* haul(me){
    const d=me.door,t=yield* arrive(me,d);if(!t)return;if(isRed(d))return yield* lockedOut(me,t);
    const a=me.crew||[...LOOKS].sort(()=>Math.random()-.5),p1=yield* getOut(me,t,a[0],1);yield* wait(p1,.3);const p2=yield* getOut(me,t,a[1],-1),R={x:d.n[1],z:d.n[0]},deep=k=>front(d,-d.depth*k);
    const big=t.items.filter(o=>o.userData.big).sort((x,y)=>spot(y).y-spot(x).y).slice(0,3),small=t.items.filter(o=>!o.userData.big).slice(0,5);
    yield* together([(function*(){yield* walk(p1,around(t,xz(p1),front(d,1)));yield* lift(p1,d);})(),(function*(){const o=big[0]||small[0];if(!o)return;const at=reach(t,o,1);yield* walk(p2,around(t,xz(p2),at));yield* face(p2,t.g.position.x,t.g.position.z);yield* wait(p2,1.6,k=>({Lx:-2-.3*Math.sin(k*9),Rx:-2+.3*Math.sin(k*9),Le:-.6,Re:-.6}));if(t.ties)t.ties.visible=false;if(t.trailer)t.trailer.ties.visible=false;})()]);
    if(big.some(o=>o.userData.where==='bed'))yield* hatch(p2,t,true);
    let n=0;
    for(const o of big){
      const at=reach(t,o,1);yield* together([walk(p1,around(t,xz(p1),at)),walk(p2,around(t,xz(p2),{x:at.x-d.dir.x*1.2,z:at.z-d.dir.z*1.2}))]);
      yield* together([face(p1,t.g.position.x,t.g.position.z),face(p2,t.g.position.x,t.g.position.z)]);yield* together([wait(p1,.7,{Lx:-2.2,Rx:-2.2}),wait(p2,.7,{Lx:-2.2,Rx:-2.2})]);
      const out=front(d,2.1);yield* duo(p1,p2,o,[out,front(d,.6),deep(.62)],me);
      const e=(n-1)*.0+n*.0,back=deep(.78-n*.17),u=o.userData;o.position.set(back.x+R.x*e,.06+(u.k==='mattress'?.02:0),back.z+R.z*e);o.rotation.set(0,Math.atan2(d.n[0],d.n[1]),0);n++;
      yield* together([walk(p2,[front(d,1.6)]),(function*(){yield* wait(p1,.7);yield* walk(p1,[front(d,1.2)]);})()]);
    }
    if(small.some(o=>o.userData.where))yield* hatch(p2,t,true);
    let m=0;const trip=function*(p,list,lag){yield* wait(p,lag);for(const o of list){const at=reach(t,o,1);yield* walk(p,around(t,xz(p),at));yield* face(p,t.g.position.x,t.g.position.z);yield* wait(p,.5,{...CARRY,bx:.25});take(p,o);yield* wait(p,.25,CARRY);const i=m++,k=deep(.34),side=(i%2?1:-1)*(d.w/2-.55);yield* walk(p,[front(d,1),front(d,-.5)],1.15);yield* wait(p,.45,{...CARRY,bx:.5});setDown(p,me,k.x+R.x*side,.06+Math.floor(i/2)*.46,k.z+R.z*side,rnd(-.2,.2));yield* walk(p,[front(d,1)]);}};
    yield* together([trip(p1,small.filter((_,i)=>i%2===0),0),trip(p2,small.filter((_,i)=>i%2),1.6)]);
    yield* together([shut(p1,d),(function*(){if(t.parts.hatch.to)yield* hatch(p2,t,false);else yield* wait(p2,1.4,{Lz:.5,Rz:-.5,Le:-1.35,Re:-1.35,Lx:.35,Rx:.35});})()]);
    yield* together([getIn(me,p1,t,1),getIn(me,p2,t,-1)]);yield* leave(me,t,false);
  }
  // Stopping by: door up, dig around, move things, take a couple home.
  function* visit(me){
    const d=me.door,t=yield* arrive(me,d);if(!t)return;if(isRed(d))return yield* lockedOut(me,t);
    let p;const R={x:d.n[1],z:d.n[0]},L1={x:front(d,-1.15).x-R.x*.35,z:front(d,-1.15).z-R.z*.35},L2={x:front(d,-1.5).x+R.x*.35,z:front(d,-1.5).z+R.z*.35};
    if(me.already){if(!t.trailer&&Math.random()<.6&&t.parts.hatch){const q=t.parts.hatch;q.to=q.cur=1;q.g.rotation[q.axis]=q.open;}p=person(me.look||pick(LOOKS));p.g.position.set(L1.x,0,L1.z);me.people.push(p);rollDoor(d,true);d.rec.cur=d.rec.swing?d.rec.openRot:.08;}
    else{p=yield* getOut(me,t,me.look||pick(LOOKS),1);yield* walk(p,around(t,xz(p),front(d,1)));yield* lift(p,d);yield* wait(p,1.2,{hx:-.05,Lz:.5,Rz:-.5,Le:-1.35,Re:-1.35,Lx:.35,Rx:.35});}
    const n=me.already?Math.round(rnd(2,9)):Math.round(rnd(3,7));
    for(let i=0;i<n;i++){
      const a=i%2?L2:L1,b=i%2?L1:L2;yield* walk(p,[a],1);const s=i%2?1:-1;yield* face(p,a.x+R.x*s,a.z+R.z*s);yield* wait(p,.8,{...CARRY,bx:.55});
      if(Math.random()<.75){const o=Kit.thing(pick(['box','box','tote','cooler']));p.body.add(o);take(p,o);yield* wait(p,.35,CARRY);yield* walk(p,[b],.9);yield* face(p,b.x-R.x*s,b.z-R.z*s);yield* wait(p,.6,{...CARRY,bx:.5});p.body.remove(o);p.carry=null;drop(o);}
      yield* pick([()=>wait(p,1.6,k=>({Rx:-2.5,Rz:-.35,Re:-.5+Math.sin(k*9)*.35})),()=>wait(p,1.8,{Lz:.5,Rz:-.5,Le:-1.35,Re:-1.35,Lx:.35,Rx:.35,hy:.4}),()=>wait(p,2,{Rx:-.75,Re:-1.35,hx:.35})])();
    }
    for(let i=0;i<2;i++){const o=Kit.thing(pick(['box','tote','lamp']));yield* walk(p,[L1]);yield* wait(p,.5,{...CARRY,bx:.5});p.body.add(o);take(p,o);const f={x:Math.sin(t.h),z:Math.cos(t.h)},k=(t.tail||3.7)+.45,at={x:t.g.position.x-f.x*k,z:t.g.position.z-f.z*k};yield* walk(p,[front(d,1),...around(t,front(d,1),at)],1.15);if(!t.trailer&&t.parts.hatch.to<1){part(t,'hatch',true);yield* wait(p,.8,CARRY);}yield* face(p,t.g.position.x,t.g.position.z);yield* wait(p,.5,{...CARRY,bx:.4});p.body.remove(o);p.carry=null;drop(o);yield* walk(p,around(t,xz(p),front(d,1)));}
    if(t.parts.hatch?.to)yield* hatch(p,t,false);yield* shut(p,d);yield* getIn(me,p,t,1);yield* leave(me,t,false);
  }
  // Somebody just driving by out on the road.
  function* pass(me){
    const from=Math.random()<.5?-1:1,way=Road.straight([{x:ROAD.x+from*118,z:lane(-from),on:true},{x:ROAD.x-from*118,z:lane(-from),on:true}]);while(!Road.clearAt(way[0],way[0].h,14))yield;
    const t=me.truck=me.make?me.make():truck();t.n=S.count=(S.count||0)+1;t.g.parent?.remove(t.g);Road.size(t);t.h=way[0].h;t.g.position.set(way[0].x+Math.sin(t.h)*t.ax,0,way[0].z);t.v=11;join(t);place(t);yield* Road.drive(t,way,{top:rnd(10,14),stop:false,place});
  }
  // Never a row of twins: the kind and the color there are fewest of right now.
  const rare=(list,key)=>{const n=new Map(list.map(k=>[k,Math.random()*.5]));for(const c of S.cars)if(n.has(c[key]))n.set(c[key],n.get(c[key])+1);for(const [i,k] of (S.last[key]||[]).entries())if(n.has(k))n.set(k,n.get(k)+.4+i*.1);const v=[...n].sort((a,b)=>a[1]-b[1])[0][0];(S.last[key]??=[]).push(v);if(S.last[key].length>4)S.last[key].shift();return v;};
  const ride=(kinds,cargo=true)=>()=>{const v=Kit.vehicle(rare([...new Set(kinds)],'kind'),cargo,rare(Kit.PAINT,'color'));if(cargo&&v.kind==='pickup'&&Math.random()<.4)v.trailer=Kit.trailer(v);return v;};
  function* redLock(me){me.make??=pick([null,ride(['sedan','suv']),ride(['pickup']),ride(['van'])]);const t=yield* arrive(me,me.door);if(t)yield* lockedOut(me,t);}
  function* lockedOut(me,t){
    // Remember who it was. When the real lock goes green, this same person comes back.
    const d=me.door,look=me.crew?.[0]||pick(LOOKS),p=yield* getOut(me,t,look,1);S.out.set(d,look);const door=front(d,.75),panel=d.rec.panel||d.rec.pivot,home=panel.position.clone();
    yield* walk(p,[side(t,1.9,-3.4),door]);yield* face(p,d.at.x,d.at.z);
    const grab=d.rec.swing?{Rx:-1.15,Re:-.25,Rz:-.05,Lx:-1.15,Le:-.25,bx:.12,lx:-.3,le:.3,rx:.25,re:.1}:{Lx:-.75,Rx:-.75,Le:-.35,Re:-.35,bx:.5,lx:-.45,le:.85,rx:-.45,re:.85};
    for(let n=0;n<3;n++){
      yield* wait(p,.45,grab);
      for(let k=0;k<.75;){const dt=yield;k+=dt;const j=Math.sin(k*46)*.035*(1-k/.75);panel.position.set(home.x+d.n[0]*Math.abs(j),home.y+Math.abs(j)*.8,home.z+d.n[1]*Math.abs(j));pose(p,{...grab,bx:.12+Math.sin(k*20)*.05,Lx:-1.05,Rx:-1.05},dt,14);}
      panel.position.copy(home);
    }
    if(look.long){
      const hips={Lz:.5,Rz:-.5,Le:-1.35,Re:-1.35,Lx:.35,Rx:.35},s2=s=>({x:d.at.x+d.n[0]*s,z:d.at.z+d.n[1]*s});
      yield* wait(p,1.6,k=>({Rx:-1.45,Re:-.5+Math.sin(k*22)*.28,Lz:.5,Le:-1.35,Lx:.35,bx:.08}));                        // knock knock knock
      yield* wait(p,2.1,k=>({...hips,hy:Math.sin(k*5)*.28,rx:-.12,re:.12+Math.max(0,Math.sin(k*15))*.22}));           // hands on hips, tapping her foot
      yield* wait(p,1.7,k=>({Rx:-1.5,Re:-.1+Math.sin(k*17)*.32,Rz:.1,Lz:.5,Le:-1.35,Lx:.35,bx:.14,hy:Math.sin(k*17)*.12})); // wags her finger at the lock
      for(let n=0;n<2;n++){yield* wait(p,.35,{by:1.3,bx:-.05,lx:.1,rx:-.15,re:.3,Lx:-.4,Rx:-.4,Le:-1,Re:-1});for(let k=0;k<.4;){const dt=yield;k+=dt;const j=Math.sin(k/.4*Math.PI)*.05;panel.position.set(home.x-d.n[0]*j,home.y+j*.5,home.z-d.n[1]*j);pose(p,{by:1.5,bz:.2,bx:.12,lx:.25,rx:-.2,Lx:-.5,Rx:-.5,Le:-1.1,Re:-1.1},dt,16);}panel.position.copy(home);} // bumps it with her hip
      yield* wait(p,1.5,k=>({Lx:-2.6+Math.sin(k*14)*.35,Rx:-2.6-Math.sin(k*14)*.35,Lz:.35,Rz:-.35,Le:-.3,Re:-.3,hx:-.3,lx:Math.max(0,Math.sin(k*14))*-.7,le:Math.max(0,Math.sin(k*14))*1.1,rx:Math.max(0,-Math.sin(k*14))*-.7,re:Math.max(0,-Math.sin(k*14))*1.1})); // stomps and waves her arms
      const away=s2(2.2);yield* walk(p,[away],1.9,true);yield* face(p,d.at.x,d.at.z);yield* wait(p,1.1,{Rx:-1.5,Re:-.05,hx:-.05,...{Lz:.5,Le:-1.35,Lx:.35}}); // one last point: I'll be back
      yield* walk(p,around(t,xz(p),side(t,1.8,-1)),2.2,true);yield* getIn(me,p,t,1);return yield* leave(me,t,true);
    }
    yield* wait(p,.8,{hx:-.1,Lx:0,Rx:0});                                                     // looks at that red lock
    yield* wait(p,2.4,k=>({Rx:-2.75,Rz:-.42,Re:-1.85+Math.sin(k*13)*.16,hx:.1,hy:.28,bx:0}));  // scratches head
    yield* wait(p,1.2,{Lx:-.55,Rx:-.55,Lz:.85,Rz:-.85,Le:-.95,Re:-.95,hx:-.18});               // come on!
    yield* wait(p,.25,{rx:.55,re:.7});
    yield* wait(p,.22,{rx:-.95,re:.05,bx:-.12});panel.position.set(home.x-d.n[0]*.03,home.y,home.z-d.n[1]*.03);yield* wait(p,.12,{rx:-.95});panel.position.copy(home); // kicks the door
    yield* wait(p,.7,{rx:-.7,re:1.3,Lx:-.8,Le:-1,Rx:-.8,Re:-1,bx:.25});                         // ow
    yield* walk(p,around(t,xz(p),side(t,1.8,-1)),2.1,true);yield* getIn(me,p,t,1);yield* leave(me,t,true);
  }
  function* stroll(me){
    const look=me.look,all=doors(),start=pick(all),p=person(look),s=front(start,1.6);p.free=true;p.g.position.set(s.x,0,s.z);me.people.push(p);
    for(;;){
      if(!BUSY[hour()]){yield* walk(p,app._computePath({x:p.g.position.x,z:p.g.position.z},{x:15,z:9}).slice(1),1.4);p.phone=false;S.gate=p;yield* walk(p,[GATE,{x:15,z:ROAD.z-5.4},{x:60,z:ROAD.z-5.4}],1.4);S.gate=null;return;}
      const d=choose('walk')||pick(all),to=front(d,1.6);p.phone=Math.random()<.3;
      yield* walk(p,clear(app._computePath({x:p.g.position.x,z:p.g.position.z},to),2).slice(1),rnd(1.15,1.5));p.phone=false;
      yield* face(p,d.at.x,d.at.z);yield* wait(p,rnd(1.5,3),{hx:-.12});
      yield* pick([()=>wait(p,2.2,k=>({Rx:-2.5,Rz:-.35,Re:-.5+Math.sin(k*9)*.35})),()=>wait(p,2.5,{Rx:-.75,Re:-1.35,hx:.35}),()=>wait(p,2,{Lz:.5,Rz:-.5,Le:-1.35,Re:-1.35,Lx:.35,Rx:.35})])();
    }
  }
  function* together(list){const live=new Set(list);for(const g of list)if(g.next().done)live.delete(g);while(live.size){const dt=yield;for(const g of [...live])if(g.next(dt).done)live.delete(g);}}
  function start(kind,look,door,crew,more={}){
    const me={people:[],props:[],look,crew,bring:kind==='haul'||kind==='unload',...more};if(kind!=='stroll'&&kind!=='pass'){me.door=door||choose(kind==='redLock'?'red':'green');if(!me.door)return null;}
    me.kind=kind;me.run=({unload,moveOut,redLock,stroll,haul,visit,pass})[kind](me);me.run.next();running.push(me);return me;
  }
  function finish(me){
    me.people.slice().forEach(p=>gone(me,p));me.props.forEach(drop);if(me.truck){S.cars=S.cars.filter(c=>c!==me.truck);drop(me.truck.g);if(me.truck.trailer)drop(me.truck.trailer.g);}
    if(me.door&&!me.door.rec.open)lift_(me.door.rec,false);if(me.kind==='pass')return void(running=running.filter(r=>r!==me));running=running.filter(r=>r!==me);S.next=Math.min(S.next,S.clock+rnd(5,14)/Math.max(.2,BUSY[hour()]));
  }
  function frame(now){
    requestAnimationFrame(frame);const raw=(now-last)/1000,dt=Math.min(.05,raw);last=now;
    if(!app._webglAvailable||window.__swDeckVisible||document.hidden||!scene)return;
    if(off()){if(running.length){running.slice().forEach(finish);S.full=false;}S.show.clear();look();moveDust(dt);if(S.street)S.street.visible=true;return;}
    S.clock+=dt;airing();look();
    // A phone that is working hard gets a quieter lot.
    S.pace+=(Math.min(raw,.3)-S.pace)*.02;if(S.clock>12&&S.clock>S.judge){S.judge=S.clock+6;S.most=clamp(S.most+(S.pace>.055?-1:S.pace<.036?1:0),2,6);}
    for(const me of running.slice()){try{if(me.run.next(dt).done)finish(me);}catch(e){console.warn('Lot scene stopped',e.message);finish(me);}}
    // the main gate slides open for a truck; it stays shut for everybody it was shut for
    const g=app._eastGate;if(g&&(S.gate||running.some(r=>r.truck&&r.truck.g.parent&&!r.truck.parked&&Math.hypot(r.truck.g.position.x-15,r.truck.g.position.z-13)<26)))g.target=g.openX;
    for(const c of S.cars)Kit.swing(c,dt);moveDust(dt);
    const busy=BUSY[hour()],cars=running.filter(r=>r.kind==='pass').length,walkers=running.filter(r=>r.kind==='stroll').length,trucks=running.length-cars-walkers,most=Math.max(1,Math.round(S.most*(busy>.5?1:busy>.25?.6:.35)));
    if(S.clock>S.car&&cars<(busy>.5&&S.most>3?2:1)){start('pass',null,null,null,{make:Math.random()<.12&&!S.cars.some(c=>c.truck)?null:ride(['sedan','suv','van','pickup'],Math.random()<.3)});S.car=S.clock+(busy?rnd(5,16)/Math.max(.4,busy):rnd(40,110));}
    if(!busy)return; // the lot sleeps; anybody still here finishes up and goes home
    if(walkers<(busy>.5?2:1)&&S.clock>(S.walkNext||0)){start('stroll',pick(LOOKS));S.walkNext=S.clock+rnd(15,50);}
    // Folks who were already here when you walked up: door open, digging through their things.
    if(!S.full&&S.clock>.2){S.full=true;S.next=S.clock+4;const n=busy>.5?3:1;for(let i=0;i<n;i++)start('visit',pick(LOOKS),null,null,{already:true,make:ride(['sedan','suv','pickup','van'],i===0)});}
    // Stand by a red lock a few seconds and its renter shows up, so you can watch it.
    {const p=who(),red=['walk','drive'].includes(app.mode)?doors().filter(d=>isRed(d)&&Math.hypot(d.at.x-p.x,d.at.z-p.z)<13).sort((a,b)=>Math.hypot(a.at.x-p.x,a.at.z-p.z)-Math.hypot(b.at.x-p.x,b.at.z-p.z))[0]:null;
    if(!red)S.wait=0;else if((S.wait=(S.wait||0)+dt)>3&&S.clock>(S.redAt||0)&&!running.some(r=>r.door===red)&&!running.some(r=>r.door&&Math.hypot(r.door.park.x-red.park.x,r.door.park.z-red.park.z)<9.5)){const girl=Math.random()<.5;S.redAt=S.clock+12;start('redLock',null,red,[pick(LOOKS.filter(l=>!!l.long===girl))],{soon:true,make:ride(['sedan','suv','pickup','van'],false)});}}
    if(S.clock>S.next&&trucks<most){
      // Paid up? The one who got locked out comes right back.
      const back=[...S.out].find(([d])=>status(d)==='green'&&!d.rec.open&&roomFor(d)),p=who();
      if(back){S.out.delete(back[0]);const crew=[back[1],pick(LOOKS.filter(l=>l!==back[1]))];if(Math.random()<.4)start('unload',null,back[0],crew);else start('haul',null,back[0],crew,{make:ride(['sedan','suv','pickup','pickup'])});}
      else{
        const x=Math.random();
        if(x<.36)start('haul',null,null,null,{make:ride(['sedan','suv','pickup','pickup'])});
        else if(x<.6){const d=choose('green'),far=d&&Math.hypot(d.at.x-p.x,d.at.z-p.z)>32;start('visit',pick(LOOKS),d,null,{already:far&&Math.random()<.5,make:ride(['sedan','suv','van','pickup'],false)});}
        else if(x<.72)start('unload');else if(x<.82)start('moveOut');else start('redLock')||start('unload');
      }
      S.next=S.clock+rnd(9,24)/busy;
    }
  }
  // The road out front, so people have somewhere to come from.
  function street(){
    const g=new T.Group(),flat=(w,d,c,x,y,z)=>{const m=mesh(new T.PlaneGeometry(w,d),mat(c,{roughness:.97}),x,y,z,g);m.rotation.x=-Math.PI/2;m.receiveShadow=true;return m;};
    flat(260,8.6,'#3d3e42',0,.03,ROAD.z);for(const s of [1,-1])flat(260,.13,'#d9d6cc',0,.045,ROAD.z+s*3.95);for(const s of [1,-1])flat(260,.1,'#c9a02c',0,.045,ROAD.z+s*.14);flat(9,3.2,'#8d8063',ROAD.x,.028,ROAD.z-5.4);scene.add(g);S.street=g;
  }
  function boot(){
    app=window.__swApp;T=window.THREE;
    if(!T||!window.__swLotThings||!window.__swLotTraffic||!app?.scene||!app.doorways?.length||!Object.keys(app._locks||{}).length)return setTimeout(boot,500);
    if(!app._webglAvailable||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    scene=app.scene;Kit=window.__swLotThings(T);S={used:new Map(),bad:new Map(),last:{},people:()=>actors,aside,spots:t=>running.filter(r=>r.door&&r.truck&&r.truck!==t&&!r.truck.parked&&r.truck.g.parent).map(r=>r.door),far:t=>{const p=who();return Math.hypot(t.g.position.x-p.x,t.g.position.z-p.z)>38;},clock:0,next:3,car:2,out:new Map(),cars:[],show:new Set(),air:0,pace:.03,judge:0,most:5};Road=window.__swLotTraffic(app,S,ROAD);street();makeDust();last=performance.now();requestAnimationFrame(frame);
  }
  window.__swLotLife={start,road:()=>Road,ride:(k,c)=>ride(k,c),cars:()=>S.cars,air(l){const q=rooms().find(q=>q.label===l);if(q&&status(q)==='green'){S.show.add(q);lift_(q.rec,true);}return !!q;},rooms:()=>rooms(),at(h){S.hour=h;},lockedOut:()=>[...S.out.keys()].map(d=>d.label),running:()=>running,doors:()=>doors(),set(on){try{localStorage.setItem('sw_lot_life',on?'on':'off');}catch{}},get on(){return !off();}};
  boot();
})();
