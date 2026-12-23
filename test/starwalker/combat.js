'use strict';
// Shared materials for short-lived particles, no screen-space passes.
const luminous=new Map();
function glow(c){if(!luminous.has(c))luminous.set(c,basic(c));return luminous.get(c)}
function fx(g,t,fn){effects.push({g,t,life:t,fn})}
function pulse(p,c,r,t){
 const g=ring(scene,glow(c),p.x,p.y+.29,p.z,.01,.022);g.rotation.x=-PI/2;
 fx(g,t,k=>{g.scale.setScalar(.08+r*k);g.position.y=p.y+.12+sin(k*PI)*.54})
}
function burst(p,c){
 const g=group(scene,p.x,p.y,p.z);
 for(let i=0;i<8;i++){
  let a=i*PI/4;const b=put(g,gemGeo,glow(c),0,0,0,.09,.22,.09);
  b.rotation.z=-a;b.userData={x:sin(a),z:cos(a),v:.5+Math.random()}
 }
 fx(g,.37,k=>{for(const b of g.children){
  const u=b.userData;b.position.set(k*1.28*u.x,k*(2.1*u.v-2*k),k*1.28*u.z);
  b.scale.set(.105*(1-k),.28*(1-k),.105*(1-k))
 }})
}
function arc(a,b,c){
 const g=group(scene);let v=[a.x,a.y,a.z];
 for(let i=1;i<=6;i++){
  const k=i/6,r=i===6?0:.66;
  const w=[mix(a.x,b.x,k)+rand(-r,r),mix(a.y,b.y,k)+rand(-r,r),mix(a.z,b.z,k)+rand(-r,r)];
  link(g,glow(c),v,w,.087,.06,4);v=w
 }
 fx(g,.19,k=>{for(let b of g.children)b.scale.x=b.scale.z=.105*(1-k)})
}
function missile(origin,dir,vy,speed,range,c,kind,damage,owner=null){
 const g=group(scene,origin.x,origin.y,origin.z),r=owner?.31:kind===1?.14:.34;
 g.rotation.order='YXZ';g.rotation.y=-dir;g.rotation.x=Math.atan(vy/speed);
 put(g,gemGeo,glow(c),0,0,0,r,r,kind===1?.83:r*1.52);
 put(g,gemGeo,glow(owner?0xff695c:0xfff2c2),0,0,.61,r*.58,r*.58,1.18);
 shots.push({g,owner,kind,damage,c,hit:new Set(),life:range/speed,vx:sin(dir)*speed,vy,vz:-cos(dir)*speed})
}
function boom(p,dmg){
 const radius=blessed(4)?5.6:3.9;pulse(p,allColors[0],radius,.29);burst(p,0xffa339);
 for(const e of active)if(visible(e)&&flat(p,e)<radius+e.r&&Math.abs(e.y-p.y)<5){
  ignite(e);strike(e,dmg);e.burn=2.6;e.ember=.44
 }
}
function bind(p,extra){
 const g=group(scene,p.x,p.y,p.z);
 for(let i=0;i<16;i++){
  const a=i*PI/8;const x=sin(a)*6.4,z=cos(a)*6.4;
  const y=ground(p.x+x,p.z+z)-p.y;
  const b=put(g,gemGeo,glow(i%2?0xaeffb5:0x56d987),x,y+.25,z,.24,1,.24);b.rotation.z=.32*sin(a)
 }
 ring(g,glow(0x66ff9e),0,.26,0,6.4,.014).rotation.x=-PI/2;
 let last=-1;
 fx(g,3.6,k=>{
  g.rotation.y=.18*sin(k*6);g.scale.y=clamp(sin(k*PI)*3,0,1);
  if(Math.floor(k*5)===last)return;
  last=Math.floor(k*5);
  if(flat(P,p)<6.5)P.hp=Math.min(maxhp(),P.hp+(blessed(3)?7.6:3.8)*extra);
  for(let e of active)if(visible(e)&&flat(p,e)<6.4+e.r){e.root=.84;strike(e,5.2*extra*might())}
 })
}
function selectSchool(n){
 school=n;hero.focusGem.material.color.setHex(allColors[n]);
 for(let i=0;i<4;i++)$('spells').children[i].setAttribute('aria-pressed',i===n);
 if(mode==='play')beep(410+90*n,.12,'sine',750+n*100)
}
function cast(){
 if(shuttle.input())return;
 if(P.cool>0||P.roll>0||P.guard||P.attack>0)return;
 const s=spells[school],e=aimed(),a=localSite();
 if(a===loom&&!finished(loom)&&!e){weave.play();return}
 if(!e&&(!a||a===foxGlen)&&freeFox(false))return;
 if(a===library&&!e){mendPage();return}
 if(a?.type==='orchid'&&!grown(a)&&!e){tuneBud(a);return}
 if(a===ranch){soothe();return}
 if(nearSong()){completeChord();P.cool=.42;P.cast=.32;return}
 if(!e&&a&&!finished(a)&&['runes','cache','garden','spring','vault'].includes(a.type)){
  interact(a,true);P.cool=.45;P.cast=.32;return
 }
 const bonus=P.counter>0?1.8:1;
 if(P.st<s.cost&&bonus===1){tell('魔力恢复中 · 用 F 近战回魔',.64);return}
 if(bonus===1)P.st-=s.cost;
 P.counter=0;P.recover=.45;P.cool=s.rate;P.cast=.32;
 // 施法方向跟着准星走：仰头往天上打，低头往脚下打，不再固定水平
 const dir=P.a=e?heading(P,e):yaw,o=point(P),cp=Math.cos(pitch),sp=Math.sin(pitch);
 const dest=e?point(e):{x:P.x+sin(dir)*23*cp,y:o.y-23*sp,z:P.z-cos(dir)*23*cp};
 const factor=might()*bonus;
 if(e&&bonus===1)weave.pair(e,school);
 igniteGlyph(P,dir,school);levitate.cast();

 beep([270,820,150,465][school],.24,school===2?'sawtooth':'triangle',[68,230,940,760][school],.038);
 if(owl&&e)owlStrike(e);
 if(school<2){
  const v=school===0?39:49,dy=(dest.y-o.y)/Math.max(1,flat(o,dest))*v;
  const n=school===0?0:2;
  for(let i=-n;i<=n;i++)missile(o,dir+i*.139,dy,v,37,s.color,school,(school?14.5:22)*factor)
 }else if(school===2){
  let t=e,last=o;const hits=new Set();
  if(!t)arc(o,dest,s.color);
  for(let i=0;t&&i<(blessed(2)?6:4);i++){
   const q=point(t);arc(last,q,s.color);burst(q,0xe4caff);hits.add(t);
   const shatter=t.slow>0;
   if(shatter){say('冰雷共鸣 · 碎裂',.92);t.slow=0;t.stun=t.r>1?.08:.48}
   strike(t,(shatter?63:27)*factor*(1-.09*i));last=q;
   t=nearest(active,b=>visible(b)&&!hits.has(b)&&flat(q,b)<(blessed(2)?17:11),q)
  }
 }else{
  const p=e?{x:e.x,y:e.y,z:e.z}:{x:P.x,y:ground(P.x,P.z),z:P.z};
  arc(o,point(p),s.color);bind(p,bonus)
 }
 if(bonus>1)emberReturn();
}
function tickFx(dt){
 for(let i=shots.length-1;i>=0;i--){
  const b=shots[i],p=b.g.position;
  if(b.seeker)steerReturn(b);
  p.x+=dt*b.vx;p.y+=dt*b.vy;p.z+=dt*b.vz;
  b.life-=dt;let end=b.life<=0||p.y<ground(p.x,p.z)+.05||!unblocked(p.x,p.z,p.y,.08);
  if(b.owner){
   if(!end&&mimic()&&(b.owner.r<=1||b.owner.type==='shade')&&flat(thread,p)<.94&&p.y>thread.y-.14&&p.y<thread.y+2.3&&flat(P,p)>.75){
    hitMimic(b.owner);end=true
   }
   if(!end&&flat(P,p)<.75&&p.y>P.y-.18&&p.y<P.y+2.07){
    if(canReturn(b))turnBolt(b);else hurt(b.damage,b.owner);
    end=true
   }
  }else for(const e of active){
   if(!visible(e)||b.hit.has(e)||flat(p,e)>e.r+.31||p.y<e.y-.22||p.y>e.y+(e.r>1?4.55:2.4))continue;
   if(b.seeker){if(!end)landReturn(b,e,p);end=true;break}
   if(!b.kind){end=true;break}
   b.hit.add(e);burst(p,b.c);e.slow=e.r>1?.76:blessed(1)?2.48:1.65;strike(e,b.damage)
  }
  if(end){
   if(!b.owner&&!b.kind)boom(p,b.damage);
   scene.remove(b.g);shots.splice(i,1)
  }
 }
 for(let i=effects.length-1;i>=0;i--){
  let f=effects[i];f.t-=dt;
  if(f.t<=0){scene.remove(f.g);effects.splice(i,1)}else f.fn(1-f.t/f.life)
 }
}
function clearFx(){levitate.reset();corolla.reset();shuttle.reset();rime.reset();weave.reset();for(const g of glyphs)g.userData.fired=-100;clearBloom();stopSaw();for(const b of [...shots,...effects])scene.remove(b.g);effects.length=shots.length=0;clearCut()}
function walkTo(o,dx,dz,r){
 const x=clamp(o.x+dx,WEST,EAST),z=clamp(o.z+dz,NORTH,SOUTH);
 if(unblocked(x,o.z,Math.max(o.y,ground(x,o.z)),r))o.x=x;
 if(unblocked(o.x,z,Math.max(o.y,ground(o.x,z)),r))o.z=z
}
const signature=['陨火','冰扇','雷贯','藤牢'];
function beginSignature(e){
 const n=e.type==='king'?(e.turn+e.site.id)%4:e.school;
 e.phase='aim';e.skill=signature[n];e.timer=.94;e.cool=1.6;
 e.anchor={x:P.x,z:P.z,y:ground(P.x,P.z)};
 if(n===0||n===3){
  const p=e.anchor,c=allColors[n],ringMark=ring(scene,glow(c),p.x,p.y+.14,p.z,2.8,.025);
  ringMark.rotation.x=-PI/2;
  fx(ringMark,1.5,k=>{if(e.phase!=='aim'||!visible(e))ringMark.visible=false;ringMark.scale.setScalar(2.7+sin(22*k)*.13)})
 }
}
function releaseSignature(e){
 const n=signature.indexOf(e.skill),a=e.anchor,c=allColors[n],o=point(e),dir=e.dir;
 if(n===0){
  const m=put(scene,gemGeo,glow(c),a.x,a.y+15,a.z,1.21,1.84,1.21);
  let hit=false;
  fx(m,.42,k=>{
   m.position.y=a.y+15*(1-k);m.rotation.x=k*4;
   if(k>.88&&!hit&&visible(e)){
    hit=true;burst(point(a),c);pulse(a,c,3,.31);
    if(flat(a,P)<3&&Math.abs(P.y-a.y)<3.5)hurt(25,e)
   }
  })
 }else if(n===1){
  for(let i=-3;i<=3;i++)missile(o,dir+i*.20,0,14+Math.abs(i)*2,34,c,4,15,e)
 }else if(n===2){
  const r=flat(P,e),t=clamp((P.x-e.x)*sin(dir)-(P.z-e.z)*cos(dir),0,33);
  arc(o,{x:e.x+33*sin(dir),z:e.z-33*cos(dir),y:o.y},c);
  if(r<33&&r*r-t*t<2.25&&Math.abs(P.y-e.y)<1.75)hurt(22,e)
 }else{
  const g=group(scene,a.x,a.y,a.z);
  for(let j=0;j<10;j++){
   const v=j*PI/5;put(g,gemGeo,glow(c),1.9*sin(v),.74,1.9*cos(v),.26,1.62,.26).rotation.z=.42*sin(v)
  }
  fx(g,.89,k=>g.scale.y=sin(k*PI));
  if(flat(P,a)<2.8&&P.y-a.y<1.5){const hp=P.hp;hurt(16,e);if(P.hp<hp)P.snared=1.15}
 }
 e.phase='rest';e.timer=.55
}
function enemyStep(e,dt){
 const lure=lureFor(e),d=flat(e,lure),large=e.r>1,king=e.type==='king';
 e.flareCd=Math.max(0,e.flareCd-dt);e.flash=Math.max(0,e.flash-dt);
 if(e.burn>0){
  e.burn-=dt;e.ember-=dt;
  if(e.ember<=0){e.ember=.5;strike(e,3*might());if(!e.hp)return}
 }
 e.root-=dt;e.slow-=dt;e.stun-=dt;
 if(e.stun>0||e.slow>0&&!large)return;
 if(e.slow>0)dt*=.64;
 e.cool-=dt;e.timer-=dt;
 if(e.type==='shade'){shadeStep(e,d,dt);return}
 if(e.type==='brass'){brassStep(e,d,dt);return}
 if(e.type==='raptor'){raptorStep(e,d,dt);return}
 const towards=heading(e,lure);
 if(e.phase==='aim'){
  if(e.timer>0)return;
  e.turn++;
  if(signature.includes(e.skill)){releaseSignature(e);return}
  if(e.skill==='突进'){
   e.phase='charge';e.timer=large?.58:.39;e.touched=false;return
  }
  if(e.skill==='重击'){
   pulse(e,0xff8368,e.r+2.1,.3);
   if(lure!==P&&d<e.r+2.12)hitMimic(e);
   if(flat(e,P)<e.r+2.12&&Math.abs(e.y-P.y)<1.58)hurt(king?30:large?23:13,e)
  }else{
   const triple=large&&e.turn%2||king;
   const vy=(lure.y-e.y)/Math.max(1,d)*17;
   for(let j=triple?-1:0;j<=(triple?1:0);j++)missile(point(e),e.dir+j*.19,vy,17,44,allColors[e.school],4,king?19:large?15:10,e);
   if(king&&e.hp<e.max*.5)for(let j=1;j<12;j++)missile(point(e),e.dir+j*PI/6,0,13,32,0xff8468,4,14,e)
  }
  e.phase='rest';e.timer=king?.4:.8;return
 }
 if(e.phase==='charge'){
  if(e.root<=0)walkTo(e,sin(e.dir)*dt*24,-cos(e.dir)*dt*24,e.r*.61);
  if(!e.touched&&lure!==P&&d<e.r+.72&&flat(e,P)>e.r+.72){hitMimic(e);e.touched=true}
  if(!e.touched&&flat(e,P)<e.r+.72&&Math.abs(P.y-e.y)<2.2){hurt(large?21:13,e);e.touched=true}
  if(e.timer<=0){e.phase='rest';e.timer=.98}
 }else if(e.phase==='rest'&&e.timer>0)return;
 else if(d>(large?42:30)||flat(e,e.site)>50){
  const home=flat(e,e.site)>50||flat(e,{x:e.ox,z:e.oz})>2;
  if(!home){e.phase='wait';return}
  e.dir=heading(e,{x:e.ox,z:e.oz});
  walkTo(e,sin(e.dir)*dt*6,-cos(e.dir)*dt*6,e.r*.6);e.phase='return'
 }else{
  e.phase='chase';e.dir=towards;
  if(large&&e.turn%4===1&&e.cool<=0&&d<30){beginSignature(e);return}
  const shooter=e.type==='eye'||large&&e.turn%4===0;
  const charge=e.type==='beetle'||large&&e.turn%4===2;
  if(e.cool<=0&&d<(shooter?35:charge?14:e.r+1.95)){
   e.phase='aim';e.skill=shooter?'星矢':charge?'突进':'重击';
   e.timer=king?.49:large?.78:.62;e.cool=1.27;return
  }
  if(e.root<=0){
   const a=towards+(e.type==='spirit'&&d>5?.55*sin(clock*3):0);
   const speed=(large?7:e.type==='spirit'?9:5.8)*dt;
   if(d>e.r+.7)walkTo(e,sin(a)*speed,-cos(a)*speed,e.r*.59)
  }
 }
 e.y=ground(e.x,e.z)
}
function drawFoe(e){
 if(e.type==='shade'){shadeActorDraw(e);return}
 if(e.type==='brass'){brassDraw(e);return}
 if(e.type==='raptor'){drawRaptor(e);return}
 const {g,body,hot,parts,core}=e.art,aim=e.phase==='aim';
 g.position.set(e.x,e.y,e.z);g.rotation.y=-e.dir;
 const lift=e.type==='eye'||e.r>1?.16:.055;
 body.position.y=lift*(1+sin(clock*(e.phase==='chase'?12:3)+e.ox));
 body.rotation.x=e.phase==='charge'?-.31:aim?.19:0;
 const c=e.flash>0?0xffffff:e.slow>0?0x5ce0ff:e.root>0?0x7fff8b:e.burn>0?0xff812b:allColors[e.school];
 hot.color.setHex(aim&&e.slow<=0?0xff6842:c);
 bestiary.move(e,clock,aim);
 for(let arm of parts)arm.rotation.x=aim?2.24:e.phase==='charge'?1.2:.3+.25*sin(clock*3)
}
const cutHits=new Set(),edgeBase=new T.Vector3(),edgeTip=new T.Vector3();
const lastBase=new T.Vector3(),lastTip=new T.Vector3(),a0=new T.Vector3(),a1=new T.Vector3(),trailExt=new T.Vector3();
const samples=10,strip=new T.BufferGeometry(),stripPos=new T.BufferAttribute(new Float32Array(samples*6),3);
let pairs=0;
strip.setAttribute('position',stripPos.setUsage(T.DynamicDrawUsage));
const triangles=[];
for(let j=0;j<2*samples-2;j+=2)triangles.push(j,j+1,j+2,j+1,j+3,j+2);
strip.setIndex(triangles);
const slashMesh=put(scene,strip,
 new T.MeshBasicMaterial({color:0xfff6d8,transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}),0,0,0);
slashMesh.visible=false;slashMesh.frustumCulled=false;
function clearCut(){pairs=0;cutHits.clear();slashMesh.visible=false}
function blockedCut(x,y,z){
 const dx=x-P.x,dz=z-P.z;
 for(const c of nearBlocks){
  const t=clamp(((c.x-P.x)*dx+(c.z-P.z)*dz)/(dx*dx+dz*dz||1),0,1);
  const h=mix(P.y+1.22,y,t);
  if(h>=c.y&&h<=c.y+c.h&&(P.x+t*dx-c.x)**2+(P.z+t*dz-c.z)**2<c.r*c.r)return true
 }
 return false
}
function bladeTouches(e,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 const y=e.y+(e.r>1?e.r:e.type==='eye'?1.44:.88);
 const t=clamp(((e.x-a.x)*dx+(y-a.y)*dy+(e.z-a.z)*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
 const cx=a.x+dx*t,cy=a.y+dy*t,cz=a.z+dz*t;
 const radius=e.r+.07;
 return (e.x-cx)**2+(y-cy)**2+(e.z-cz)**2<=(radius+.085)**2&&!blockedCut(cx,cy,cz)
}
function posePlayer(a){
 hero.g.position.set(P.x,P.y,P.z);hero.g.rotation.y=-P.a;
 hero.pose(clock,walk,P.grounded?0:clamp(P.y-ground(P.x,P.z),0,1),a,P.guard,P.roll>0?1:0,chain===2?-1:1)
}
function sweepBlade(){
 const progress=1-P.attack/P.duration;
 if(progress<.16||progress>.78)return;
 posePlayer(progress);hero.blade(edgeBase,edgeTip);
 // 剑痕比剑身再往外拉长一截，扫起来更有“刀光”感（第一人称收窄，免得糊满屏）
 trailExt.copy(edgeTip).sub(edgeBase).normalize().multiplyScalar(fpView?.2:.34);edgeTip.add(trailExt);
 slashMesh.material.opacity=fpView?.44:.82;
 if(!pairs&&wildEvent?.type==='fox')freeFox(true);
 if(!pairs){lastTip.copy(edgeTip);lastBase.copy(edgeBase)}
 const n=Math.max(1,Math.ceil(lastTip.distanceTo(edgeTip)/.13));
 for(const e of active){
  if(!visible(e)||cutHits.has(e)||flat(e,P)>e.r+3)continue;
  for(let j=1;j<=n;j++){
   a0.lerpVectors(lastBase,edgeBase,j/n);a1.lerpVectors(lastTip,edgeTip,j/n);
   if(bladeTouches(e,a0,a1)){
    cutHits.add(e);strike(e,(counterCut?41:chain===3?31:18)*might(),counterCut);P.st=Math.min(maxmp(),P.st+(blessed(7)?23:13));
    if(chain===3)foxStrike(e);
    break
   }
  }
 }
 lastBase.copy(edgeBase);lastTip.copy(edgeTip);
 stripPos.array.copyWithin(6,0,stripPos.array.length-6);
 a0.lerpVectors(edgeBase,edgeTip,fpView?.64:.52);
 stripPos.setXYZ(0,a0.x,a0.y,a0.z);stripPos.setXYZ(1,edgeTip.x,edgeTip.y,edgeTip.z);
 pairs=Math.min(fpView?3:samples,pairs+1);strip.setDrawRange(0,(pairs-1)*6);stripPos.needsUpdate=true
}
