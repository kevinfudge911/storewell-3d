/* Dec 24 2026 (Kevin): the things in the live lot. Cars, SUVs, vans, pickups and trailers, what people tie on
   them, and what sits inside a storage unit. All made here from plain shapes; no brands, no real people's things.
   Each thing is baked into one or two pieces so a phone can draw a lot of them. */
(()=>{
  'use strict';
  window.__swLotThings=T=>{
    const pick=(a,r=Math.random)=>a[Math.floor(r()*a.length)];
    const M=new Map(),paint=(c,gloss=false)=>{const k=c+gloss;if(!M.has(k)){const m=new T.MeshStandardMaterial({color:c});m.userData.gloss=gloss;M.set(k,m);}return M.get(k);};
    const FLAT=new T.MeshStandardMaterial({vertexColors:true,roughness:.78}),GLOSS=new T.MeshStandardMaterial({vertexColors:true,roughness:.28,metalness:.18});
    const add=(p,g,c,x=0,y=0,z=0,o={})=>{const m=new T.Mesh(g,typeof c==='string'?paint(c,o.gloss):c);m.position.set(x,y,z);if(o.rx)m.rotation.x=o.rx;if(o.ry)m.rotation.y=o.ry;if(o.rz)m.rotation.z=o.rz;p.add(m);return m;};
    const box=(p,w,h,d,c,x,y,z,o)=>add(p,new T.BoxGeometry(w,h,d),c,x,y,z,o),rod=(p,r,l,c,x,y,z,o)=>add(p,new T.CylinderGeometry(r,r,l,10),c,x,y,z,o);

    /* bake every mesh in a group into one mesh (two when some of it shines) */
    function fuse(g,own=false){
      g.updateMatrixWorld(true);const inv=g.matrixWorld.clone().invert(),sets=new Map(),old=[];
      const take=m=>{if(!m.isMesh||m.material.map||m.material.transparent||!m.visible)return;old.push(m);const k=!!m.material.userData.gloss||m.material.roughness<.4;(sets.get(k)||sets.set(k,[]).get(k)).push(m);};
      if(own)g.children.slice().forEach(take);else g.traverse(m=>{if(m!==g)take(m);});
      for(const [k,list] of sets){
        const parts=list.map(m=>{const q=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();q.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,m.matrixWorld));return {q,c:m.material.color,v:m.material.vertexColors&&q.attributes.color};});
        const n=parts.reduce((s,p)=>s+p.q.attributes.position.count,0),P=new Float32Array(n*3),N=new Float32Array(n*3),C=new Float32Array(n*3);let i=0;
        for(const {q,c,v} of parts){P.set(q.attributes.position.array,i*3);N.set(q.attributes.normal.array,i*3);if(v)C.set(v.array,i*3);else for(let j=0;j<q.attributes.position.count;j++){C[(i+j)*3]=c.r;C[(i+j)*3+1]=c.g;C[(i+j)*3+2]=c.b;}i+=q.attributes.position.count;q.dispose();}
        const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(P,3));b.setAttribute('normal',new T.BufferAttribute(N,3));b.setAttribute('color',new T.BufferAttribute(C,3));
        const e=new T.Mesh(b,k?GLOSS:FLAT);e.castShadow=true;e.receiveShadow=true;g.add(e);
      }
      old.forEach(m=>{m.parent.remove(m);m.geometry.dispose();});return g;
    }

    /* ---------- household things: bottom at y 0, long side along x ---------- */
    const CARD=['#b98a56','#a87a48','#c49a68','#b08050'],CLOTH=['#5b6f8a','#8a4b3c','#6d7a58','#7a6a5c','#3f5563'],WOOD=['#7a4f2c','#5d3a22','#9a6b3f','#c8a878'];
    const MAKE={
      box(g,r){const w=.42+r()*.2,h=.38+r()*.18,d=.4+r()*.16,c=pick(CARD,r);box(g,w,h,d,c,0,h/2,0);box(g,w+.004,.004,.07,'#dcc79c',0,h,0);box(g,.07,.12,.004,'#dcc79c',0,h-.06,d/2);return {w,h,d};},
      tote(g,r){const c=pick(['#2f5f9e','#4a4f57','#7b2d2d','#2f7d5b'],r);box(g,.58,.34,.42,c,0,.17,0);box(g,.63,.05,.47,'#d9d4c8',0,.36,0);return {w:.63,h:.39,d:.47};},
      mattress(g){box(g,1.95,.24,1.4,'#eceae4',0,.12,0);box(g,1.97,.03,1.42,'#8fa6c4',0,.05,0);box(g,1.97,.03,1.42,'#8fa6c4',0,.19,0);return {w:1.95,h:.24,d:1.4,big:true};},
      couch(g,r){const c=pick(CLOTH,r);box(g,1.9,.3,.82,c,0,.25,0);box(g,1.9,.5,.2,c,0,.6,-.33);for(const s of [1,-1]){box(g,.2,.34,.82,c,s*.86,.52,0);box(g,.72,.14,.6,'#'+new T.Color(c).offsetHSL(0,0,.07).getHexString(),s*.38,.46,.08);for(const z of [.32,-.32])box(g,.07,.1,.07,'#3a2a1e',s*.85,.05,z);}return {w:1.9,h:.85,d:.82,big:true};},
      chair(g,r){const c=pick(CLOTH,r);box(g,.8,.3,.76,c,0,.25,0);box(g,.8,.55,.18,c,0,.65,-.3);for(const s of [1,-1])box(g,.15,.3,.76,c,s*.36,.52,0);return {w:.8,h:.92,d:.76};},
      dresser(g,r){const c=pick(WOOD,r),d='#'+new T.Color(c).offsetHSL(0,0,.05).getHexString();box(g,1.05,.95,.46,c,0,.5,0);for(let i=0;i<3;i++)for(const s of [1,-1]){box(g,.47,.25,.02,d,s*.25,.22+i*.29,.235);box(g,.08,.03,.03,'#d8c48a',s*.25,.22+i*.29,.255);}return {w:1.05,h:.98,d:.46,big:true};},
      fridge(g,r){const c=pick(['#e9e9e6','#c9ccd0','#2d3035'],r);box(g,.74,1.68,.68,c,0,.86,0);box(g,.75,.015,.69,'#555',0,1.2,0);box(g,.03,.36,.04,'#8d9196',-.3,1.42,.36);box(g,.03,.6,.04,'#8d9196',-.3,.82,.36);return {w:.74,h:1.7,d:.68};},
      washer(g){box(g,.68,.92,.66,'#ecebe7',0,.47,0);add(g,new T.TorusGeometry(.2,.035,8,20),'#8d9196',0,.46,.335);add(g,new T.CylinderGeometry(.18,.18,.02,18),'#2a3640',0,.46,.335,{rx:Math.PI/2});box(g,.66,.12,.02,'#9aa0a6',0,.86,.335);return {w:.68,h:.93,d:.66};},
      shelf(g,r){for(const x of [.62,-.62])for(const z of [.2,-.2])box(g,.04,2,.04,'#7d838a',x,1,z);for(let i=0;i<4;i++){const y=.12+i*.6;box(g,1.3,.03,.46,'#9aa0a6',0,y,0);if(i<4)for(let k=0;k<3;k++)if(r()<.85){const h=.22+r()*.2;box(g,.34,h,.34,r()<.3?pick(['#2f5f9e','#7b2d2d','#2f7d5b'],r):pick(CARD,r),-.42+k*.42,y+.015+h/2,0);}}return {w:1.3,h:2.3,d:.46};},
      tv(g){box(g,1.15,.67,.05,'#17191c',0,.42,0);box(g,1.09,.6,.01,'#2a3138',0,.43,.03);box(g,.5,.03,.24,'#17191c',0,.015,0);box(g,.08,.1,.05,'#17191c',0,.06,0);return {w:1.15,h:.76,d:.24};},
      lamp(g,r){rod(g,.15,.03,'#3a3a3a',0,.015,0);rod(g,.018,1.35,'#8a7a55',0,.7,0);add(g,new T.CylinderGeometry(.13,.22,.28,14),pick(['#f0e6cf','#d9b88a','#c8d2c4'],r),0,1.48,0);return {w:.44,h:1.62,d:.44};},
      bike(g,r){const c=pick(['#c0392b','#2f6fb0','#2f7d5b','#e08a2c'],r);for(const x of [.52,-.52]){add(g,new T.TorusGeometry(.32,.028,8,24),'#17181a',x,.34,0);add(g,new T.TorusGeometry(.29,.01,6,20),'#c5c8cc',x,.34,0);}const bar=(x1,y1,x2,y2,k=.02,col=c)=>{const l=Math.hypot(x2-x1,y2-y1);rod(g,k,l,col,(x1+x2)/2,(y1+y2)/2,0,{rz:Math.atan2(y2-y1,x2-x1)-Math.PI/2});};bar(-.52,.34,-.08,.36);bar(-.08,.36,-.2,.82);bar(-.2,.82,.34,.8);bar(-.08,.36,.34,.8);bar(-.52,.34,-.2,.82);bar(.52,.34,.36,.96);box(g,.26,.05,.12,'#1c1c1e',-.22,.88,0);rod(g,.014,.5,'#1c1c1e',.36,.98,0,{rx:Math.PI/2});return {w:1.7,h:1.02,d:.5};},
      table(g,r){const c=pick(WOOD,r);box(g,1.35,.05,.8,c,0,.03,0);for(const x of [.6,-.6])for(const z of [.33,-.33])box(g,.07,.68,.07,c,x,.38,z);return {w:1.35,h:.72,d:.8,big:true};},
      rug(g,r){rod(g,.15,2.1,pick(['#8a4b3c','#5b6f8a','#9a8a62'],r),0,.15,0,{rz:Math.PI/2});for(const x of [.6,-.6])rod(g,.155,.04,'#e8dcc0',x,.15,0,{rz:Math.PI/2});return {w:2.1,h:.3,d:.3,big:true};},
      kayak(g,r){const s=add(g,new T.SphereGeometry(.5,18,12),pick(['#e2702a','#d8b02c','#3a8a9a'],r),0,.2,0);s.scale.set(2.7,.38,.62);const k=add(g,new T.SphereGeometry(.3,14,8),'#22262b',0,.34,0);k.scale.set(1.1,.25,.55);return {w:2.7,h:.42,d:.62,big:true};},
      tires(g){for(let i=0;i<4;i++){add(g,new T.TorusGeometry(.24,.1,8,20),'#1b1c1e',0,.1+i*.2,0,{rx:Math.PI/2});}return {w:.68,h:.8,d:.68};},
      ladder(g){for(const x of [.2,-.2])box(g,.05,2.4,.06,'#c5c8cc',x,1.2,0);for(let i=0;i<7;i++)box(g,.4,.04,.04,'#c5c8cc',0,.25+i*.32,0);return {w:.45,h:2.4,d:.06};},
      tools(g){box(g,.68,.86,.44,'#b3261e',0,.5,0);for(let i=0;i<5;i++){box(g,.62,.13,.01,'#8d1d17',0,.17+i*.16,.225);box(g,.4,.02,.03,'#d3d6da',0,.2+i*.16,.235);}for(const x of [.26,-.26])rod(g,.05,.06,'#222',x,.05,.12,{rx:Math.PI/2});return {w:.68,h:.93,d:.44};},
      cooler(g){box(g,.6,.32,.36,'#2f6fb0',0,.16,0);box(g,.62,.07,.38,'#f0f0ec',0,.355,0);return {w:.62,h:.4,d:.38};},
    };
    function thing(k,r=Math.random){const g=new T.Group();g.userData={k,...MAKE[k](g,r)};return fuse(g);}

    /* ---------- vehicles: nose toward +z ---------- */
    const PAINT=['#c9ccd0','#f0efeb','#22252a','#5d6167','#8f1f1c','#27466f','#7c8a78','#b08a55','#3a5a4a','#a9b6c2'];
    const side=(b,pts,w,c,o={})=>{const s=new T.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));s.closePath();const bv=o.bevel??.05;return add(b,new T.ExtrudeGeometry(s,{depth:w-bv*2,bevelEnabled:bv>0,bevelSize:bv,bevelThickness:bv,bevelSegments:2}),c,w/2-bv,0,0,{ry:-Math.PI/2,gloss:o.gloss});};
    const SHAPE={
      sedan:{w:1.8,front:1.42,back:-1.42,body:[[-2.25,.42],[2.2,.42],[2.24,.72],[1.95,.86],[.95,.98],[-1.5,1.02],[-2.24,.94]],top:[[-1.62,.98],[.98,.96],[.3,1.42],[-.98,1.44]],roof:1.47,r:[-.98,.3],len:4.6},
      suv:{w:1.9,front:1.42,back:-1.42,body:[[-2.25,.5],[2.2,.5],[2.24,.95],[1.95,1.1],[.95,1.16],[-2.2,1.16],[-2.28,.9]],top:[[-2.16,1.14],[1.02,1.14],[.42,1.74],[-2.02,1.76]],roof:1.79,r:[-2.02,.42],len:4.6},
      van:{w:1.94,front:1.52,back:-1.5,body:[[-2.4,.42],[2.34,.42],[2.4,.8],[2.1,1],[1.2,1.08],[-2.4,1.1]],top:[[-2.36,1.06],[1.5,1.04],[.72,1.7],[-2.26,1.74]],roof:1.77,r:[-2.26,.72],len:4.9},
      pickup:{w:1.95,front:1.72,back:-1.72,body:[[-2.75,.56],[2.6,.56],[2.66,1],[2.4,1.14],[1.42,1.2],[-.42,1.2],[-.42,.86],[-2.75,.86]],top:[[-.42,1.16],[1.5,1.16],[.96,1.78],[-.34,1.8]],roof:1.83,r:[-.34,.96],len:5.5},
    };
    const tire=p=>{const w=new T.Group();add(w,new T.CylinderGeometry(.35,.35,.24,20),'#17181a',0,0,0,{rz:Math.PI/2});add(w,new T.CylinderGeometry(.21,.21,.255,10),'#b9bdc2',0,0,0,{rz:Math.PI/2});for(let i=0;i<5;i++)box(w,.262,.06,.05,'#6f747a',0,Math.sin(i*1.257)*.13,Math.cos(i*1.257)*.13);p.add(fuse(w));return w;};
    // Ratchet straps over whatever is tied down: up one side, across, and down the other.
    function strap(p,w,low,high,z,c='#e0862a'){for(const s of [1,-1])box(p,.03,high-low,.06,c,s*(w/2+.015),(high+low)/2,z);box(p,w+.06,.025,.06,c,0,high+.01,z);box(p,.05,.12,.08,'#3a3d42',w/2+.03,(high+low)/2,z);}
    // A part that swings on a hinge: car doors, trunk lids, hatches, tailgates.
    function hinge(b,x,y,z,axis,open,build){const g=new T.Group();g.position.set(x,y,z);build(g);b.add(fuse(g));return {g,axis,open,cur:0,to:0};}
    function swing(v,dt){for(const q of Object.values(v.parts||{})){if(Math.abs(q.to-q.cur)<.002)continue;q.cur+=(q.to-q.cur)*(1-Math.exp(-dt*6.5));q.g.rotation[q.axis]=q.open*q.cur;}}
    // The front doors: a dark seat behind, and a panel with its own window that swings out.
    function doors(v,b,{x,z1,z2,low,belt,roof,glassX,glassZ,c}){
      for(const s of [1,-1]){v.parts[s>0?'left':'right']=hinge(b,s*x,0,z2,'y',-1.12*s,g=>{const w=z2-z1;box(g,.035,belt-low,w,c,s*.02,(belt+low)/2,-w/2,{gloss:true});box(g,.03,.03,.17,'#c5c8cc',s*.05,belt-.1,-w+.16);
        const gw=glassZ-z1,gz=glassZ-z2-gw/2,gx=s*(glassX-x),h=roof-belt;box(g,.02,h-.1,gw-.08,'#1b252d',gx,belt+h/2-.03,gz,{gloss:true});box(g,.035,.05,gw,c,gx,roof-.05,gz,{gloss:true});box(g,.035,h,.05,c,gx,belt+h/2,-w+.025,{gloss:true});});}
      v.seat=(z1+z2)/2-.12;
    }
    function vehicle(kind=pick(['sedan','suv','van','pickup','pickup']),cargo=true,color=null){
      const k=SHAPE[kind],g=new T.Group(),b=new T.Group(),c=color||pick(PAINT),W=k.w;g.add(b);
      side(b,k.body,W,c,{gloss:true});side(b,k.top,W-.16,'#1b252d',{gloss:true,bevel:.04});
      box(b,W-.3,.05,k.r[1]-k.r[0]+.06,c,0,k.roof-.01,(k.r[0]+k.r[1])/2,{gloss:true});
      const post=(z1,y1,z2,y2,t=.07)=>{const l=Math.hypot(z2-z1,y2-y1);for(const s of [1,-1])box(b,.05,l,t,c,s*(W/2-.1),(y1+y2)/2,(z1+z2)/2,{rx:Math.atan2(z2-z1,y2-y1),gloss:true});};
      const t=k.top;post(t[1][0],t[1][1],t[2][0],t[2][1]);post(t[0][0]+.03,t[0][1],t[3][0]+.03,t[3][1],.12);const mid=(k.r[0]+k.r[1])/2-.05;post(mid,t[0][1],mid,k.roof,.1);if(kind==='suv'||kind==='van')post(k.r[0]+.72,t[0][1],k.r[0]+.72,k.roof,.1);
      const nose=k.body[2][0],tail=k.body[0][0],hy=k.body[2][1]-.08;
      for(const s of [1,-1]){box(b,.36,.15,.06,'#fff8e2',s*(W/2-.28),hy,nose,{gloss:true});box(b,kind==='pickup'?.14:.28,kind==='pickup'?.3:.16,.05,'#b81d18',s*(W/2-(kind==='pickup'?.08:.24)),kind==='pickup'?.98:.84,Math.min(...k.body.map(q=>q[0]))-.06-(kind==='pickup'?.03:0),{gloss:true});box(b,.16,.13,.1,c,s*(W/2+.07),t[1][1]+.14,t[1][0]-.24,{gloss:true});
        const zf=mid+.98>t[1][0]?mid+.8:mid+.98,belt=t[1][1]+.01;box(b,.01,belt-.52,zf-mid-.04,'#14171b',s*(W/2+.004),(belt+.52)/2,(mid+zf)/2);box(b,.012,.34,.42,'#474c54',s*(W/2+.006),.86,mid+.3);
        for(const z of [k.front,k.back])add(b,new T.CylinderGeometry(.43,.43,.1,20),'#0f1012',s*(W/2-.03),.4,z,{rz:Math.PI/2});}
      box(b,W-.1,.16,.12,'#2b2e33',0,.5,nose+.02);box(b,W-.1,.16,.12,'#2b2e33',0,.52,tail-.03);box(b,.8,.16,.04,'#1a1c1f',0,hy,nose+.02);box(b,.34,.16,.02,'#f3f1ea',0,.6,tail-.1);
      if(kind==='pickup'){box(b,W-.02,.04,2.3,'#2b2e33',0,.8,-1.6);for(const s of [1,-1])box(b,.08,.42,2.32,c,s*(W/2-.05),1,-1.6,{gloss:true});}
      hole(b,kind,W);fuse(b);
      const wheels=[];for(const z of [k.front,k.back])for(const s of [1,-1]){const w=tire(g);w.position.set(s*(W/2-.1),.35,z);wheels.push(w);}
      const v={g,b,wheels,kind,color:c,len:k.len,w:W,h:0,v:0,items:[],tail:-tail+.5,wr:.35};
      v.parts={};{const zf=mid+.98>t[1][0]?mid+.8:mid+.98;doors(v,b,{x:W/2+.012,z1:mid,z2:zf,low:.5,belt:t[1][1]+.02,roof:k.roof-.04,glassX:W/2-.045,glassZ:Math.min(zf,k.r[1]+.1),c});}
      v.parts.hatch=kind==='sedan'?hinge(b,0,1.1,-1.5,'x',1.15,g=>{box(g,W-.14,.035,.78,c,0,-.045,-.38,{rx:-.108,gloss:true});box(g,W-.86,.24,.035,c,0,-.21,-.84,{gloss:true});box(g,.3,.05,.03,'#c5c8cc',0,-.12,-.86);})
        :kind==='pickup'?hinge(b,0,.8,-2.74,'x',-1.5,g=>{box(g,W-.3,.42,.07,c,0,.21,0,{gloss:true});box(g,.26,.06,.03,'#2b2e33',0,.3,-.045);})
        :hinge(b,0,k.roof-.02,k.r[0]-.08,'x',1.78,g=>{const back=kind==='suv'?-2.37:-2.49,z=back-(k.r[0]-.08),h=k.roof-1.18,lean=kind==='suv'?.27:.14;box(g,W-.86,.62,.035,c,0,.86-k.roof,z,{gloss:true});box(g,W-.24,h,.03,c,0,-h/2,z/2+.03,{rx:lean,gloss:true});box(g,W-.44,h-.14,.03,'#1b252d',0,-h/2,z/2+.005,{rx:lean,gloss:true});box(g,.36,.05,.03,'#c5c8cc',0,.72-k.roof,z-.02);});
      if(cargo)loadUp(v,k);return v;
    }
    // What shows when the back is open: a dark space with things in it.
    function hole(b,kind,W){
      if(kind==='sedan'){box(b,W-.3,.02,.62,'#14171b',0,1.05,-1.86,{rx:-.108});for(const x of [-.38,.12])box(b,.4,.03,.36,pick(CARD),x,1.055,-1.84,{rx:-.108});}
      else if(kind!=='pickup'){const z=kind==='suv'?-2.345:-2.465;box(b,W-.9,.6,.02,'#14171b',0,.88,z);box(b,W-.36,.5,.02,'#14171b',0,1.42,kind==='suv'?-2.17:-2.35,{rx:kind==='suv'?.27:.14});for(const [x,y] of [[-.3,.74],[.16,.72],[-.08,1.03]])box(b,.38,.3,.03,pick(CARD),x,y,z-.005);}
    }
    const put=(v,p,o,x,y,z,ry=0,where='')=>{o.position.set(x,y,z);o.rotation.set(0,ry,0);p.add(o);v.items.push(o);o.userData.where=where;return o;};
    function loadUp(v,k){
      const ties=v.ties=new T.Group(),Q=Math.PI/2;v.b.add(ties);
      if(v.kind==='pickup'){
        const y=.83,z=-1.62,what=pick(['couch','mattress','boxes','mix','dresser']);let top=1.3;
        if(what==='couch'){put(v,v.b,thing('couch'),.1,y,z,Q);put(v,v.b,thing('box'),-.62,y,-.95);top=y+.87;}
        else if(what==='mattress'){put(v,v.b,thing('box'),.4,y,-.9);put(v,v.b,thing('box'),-.4,y,-1);put(v,v.b,thing('mattress'),0,y+.55,z,Q);top=y+.8;}
        else if(what==='dresser'){put(v,v.b,thing('dresser'),0,y,-1);put(v,v.b,thing('chair'),.35,y,-2.1);put(v,v.b,thing('tote'),-.5,y,-2.1);top=y+1;}
        else if(what==='mix'){put(v,v.b,thing('washer'),.45,y,-.9);put(v,v.b,thing('fridge'),-.45,y,-.95);put(v,v.b,thing('bike'),0,y,-2.05);top=y+1.72;}
        else for(let i=0;i<6;i++)put(v,v.b,thing(i%4===3?'tote':'box'),-.5+(i%3)*.5,y+(i>5?.5:0),i<3?-1:-2);
        const n=what==='mix'?[-.92]:[-1.1,-2.15];for(const q of n)strap(ties,v.w-.1,.95,what==='mix'?top:top,q);
      }else if(v.kind!=='van'){
        // tied on the roof, the way people do
        const y=k.roof+.03,z=(k.r[0]+k.r[1])/2,what=pick(['mattress','mattress','couch','kayak','rug','dresser']);
        for(const q of [.42,-.42])box(ties,v.w-.2,.04,.06,'#2b2e33',0,y,z+q);
        const o=put(v,v.b,thing(what),0,y+.02,z,Q),top=y+.03+(what==='couch'?.85:o.userData.h);
        for(const q of [.5,-.5])strap(ties,Math.min(v.w-.1,o.userData.d+.04),k.roof-.02,top,z+q,'#d9a32c');
        // rope down to the bumpers so it doesn't fly up
        for(const [e,yy] of [[k.body[2][0]-.1,k.body[2][1]],[k.body[0][0]+.1,.95]]){const a=top-.08,q=z+Math.sign(e-z)*.55,l=Math.hypot(e-q,a-yy);box(ties,.025,.025,l,'#d8cba6',0,(a+yy)/2,(q+e)/2,{rx:-Math.atan2(yy-a,e-q)});}
        for(let i=0;i<2;i++){const c=put(v,v.b,thing('box'),i*.5-.25,.6,k.body[0][0]+.5);c.visible=false;c.userData.where='trunk';}
      }else for(let i=0;i<4;i++){const c=put(v,v.b,thing(i%2?'tote':'box'),i%2?.3:-.3,.6,-1.9);c.visible=false;c.userData.where='trunk';}
      if(v.kind==='pickup')v.items.forEach(o=>{o.userData.where='bed';});
      fuse(ties);
    }
    /* an open utility trailer that follows the hitch */
    function trailer(v){
      const g=new T.Group(),b=new T.Group();g.add(b);box(b,1.7,.07,3,'#6b5c48',0,.6,-2.5);
      for(const s of [1,-1]){box(b,.05,.05,3,'#2b2e33',s*.85,1,-2.5);for(let i=0;i<4;i++)box(b,.05,.42,.05,'#2b2e33',s*.85,.8,-1.02-i*.98);box(b,.3,.05,.9,'#2b2e33',s*1.02,.86,-2.7);box(b,.16,.1,.04,'#b81d18',s*.72,.56,-4.02);const a=box(b,.06,.06,1.25,'#2b2e33',s*.36,.52,-.55);a.rotation.y=s*.5;}
      box(b,1.7,.42,.05,'#2b2e33',0,.8,-1.02);box(b,.08,.08,.5,'#2b2e33',0,.5,-.15);fuse(b);
      const wheels=[1,-1].map(s=>{const w=tire(g);w.position.set(s*1.02,.35,-2.7);w.scale.setScalar(.9);return w;});
      const l=new T.Group();b.add(l);const y=.64,Q=Math.PI/2;put(v,l,thing('couch'),-.4,y,-2.1,Q);put(v,l,thing('dresser'),.45,y,-1.5,Q);put(v,l,thing('mattress'),0,y+.95,-2.6,Q);put(v,l,thing('box'),.4,y,-2.6);put(v,l,thing('tote'),.4,y,-3.3);put(v,l,thing('box'),-.4,y,-3.5);
      const t=new T.Group();b.add(t);for(const z of [-1.9,-3.2])strap(t,1.75,.65,y+1.22,z);fuse(t);
      return {g,wheels,ties:t,back:2.7,h:0};
    }

    /* ---------- the inside of a unit. The same unit always holds the same things. ---------- */
    function seed(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return ()=>{h=Math.imul(h^h>>>15,2246822507)+1831565813|0;let t=h^h>>>13;t=Math.imul(t,3266489909);return((t^t>>>16)>>>0)/4294967296;};}
    function room(label,w,depth,light=false){
      const g=new T.Group(),r=seed(label+'·unit'+label),Q=Math.PI/2,W=w/2-.12,B=-(depth-.12);r();r();let kind=r();
      const set=(k,x,y,z,ry=0,rx=0,rz=0)=>{const o=thing(k,r);o.position.set(x,y,z);o.rotation.set(rx,ry,rz);g.add(o);return o.userData;};
      // stacks of boxes down one wall
      const stack=(x,z,n)=>{let y=.06;for(let i=0;i<n;i++){const u=set(r()<.22?'tote':'box',x+(r()-.5)*.06,y,z,(r()-.5)*.25);y+=u.h;}};
      if(w<2.1){ // small units: packed along both sides and the back
        stack(-W+.3,B+.35,4);stack(W-.3,B+.35,3+Math.floor(r()*2));stack(-W+.3,B+.95,2);set(pick(['lamp','tires','cooler','tools'],r),W-.35,.06,B+1.05);if(w>1.5)set('ladder',W-.12,.06,B+1.7,Q,0,.07);
      }else{
        const s=r()<.5?1:-1;
        if(!light){
          if(kind<.4){set('shelf',-s*(W-.68),.06,B+.26);set(pick(['fridge','washer','tools'],r),s*(W-.42),.06,B+.4);if(w>2.7)set('dresser',s*.12,.06,B+.28);}
          else if(kind<.75){set('couch',-s*(W-.97),.06,B+.46);stack(s*(W-.32),B+.35,4);if(w>2.9)stack(s*(W-.92),B+.35,3);set('box',-s*(W-.6),.55,B+.55);}
          else{for(let x=-W+.32;x<W-.2;x+=.58)stack(x,B+.35,4+Math.floor(r()*2));for(let x=-W+.32;x<-.3;x+=.6)stack(x,B+.92,3);}
        }
        // a mattress standing against the wall
        const m=new T.Group(),q=thing('mattress',r);q.rotation.x=Q-.1;q.position.y=.78;m.add(q);m.rotation.y=Q*s;m.position.set(s*(W-.06),0,-depth*.52);g.add(m);
        const o=-s;stack(o*(W-.32),-depth*.55,light?2:3);if(r()<.7)stack(o*(W-.32),-depth*.55+.62,2);
        const f=pick(['bike','chair','lamp','tires','tv','cooler'],r);set(f,o*(W-(f==='bike'?.28:.45)),.06,-.72,f==='bike'?Q:o*-.5);if(r()<.6)set(pick(['lamp','cooler','tote'],r),s*(W-.55),.06,-.75);
      }
      return fuse(g);
    }
    return {PAINT,fuse,thing,vehicle,trailer,room,strap,pick,hinge,swing,doors,KINDS:Object.keys(MAKE)};
  };
})();
