'use strict';
let sound,master,volume=C.soundLevel,muted=false;
try{
 const prefs=JSON.parse(localStorage.getItem(C.audioKey));
 if(prefs&&Number.isFinite(prefs.volume)){volume=clamp(prefs.volume,0,100);muted=!!prefs.muted}
}catch{}
function level(){return muted?0:C.soundCap*volume/100}
function audioLabel(){
 const b=$('sound'),off=!level();
 b.setAttribute('aria-pressed',off);
 b.title=L(off?'unmute':'mute')+' · M';b.setAttribute('aria-label',b.title);
 $('waves').style.display=off?'none':'';$('muteX').style.display=off?'':'none';
 if($('volume'))$('volume').value=off?0:volume
}
function setAudio(){
 if(master)master.gain.setTargetAtTime(level(),sound.currentTime,C.ramp);
 audioLabel();
 try{localStorage.setItem(C.audioKey,JSON.stringify({volume,muted}))}catch{}
}
function toggleAudio(){
 muted=!!level();if(!volume)volume=C.soundLevel;
 setAudio();if(!muted){unlock();tone(6,0)}
}
function unlock(){
 if(!level())return;
 try{
  if(!sound||sound.state==='closed'){
   const Engine=window.AudioContext||window.webkitAudioContext;if(!Engine)return;
   sound=new Engine();master=sound.createGain();master.gain.value=level();master.connect(sound.destination)
  }
  if(sound.state==='suspended'||sound.state==='interrupted')sound.resume().catch(()=>{})
 }catch{sound=master=null}
}
$('sound').onclick=()=>{toggleAudio();$('sound').blur()};
book.addEventListener('input',e=>{
 if(e.target.id==='volume'){
  volume=+e.target.value;muted=!volume;setAudio();unlock()
 }
});
book.addEventListener('change',e=>{if(e.target.id==='volume')tone(6,0)});
function tone(i,d){
 if(!master||!level()||sound.state!=='running'||d>C.hearing||document.hidden)return;
 // The same cue twice inside one frame is never audible, but it does cost a fresh
 // oscillator and gain pair each time.
 if(tone.t===tick&&tone.i===i)return;
 tone.t=tick;tone.i=i;
 const t=sound.currentTime,osc=sound.createOscillator(),gain=sound.createGain();
 const f=C.audio[i],len=i===8?.46:i===5?.24:.116;
 osc.type=i===6||i===1?'sine':'triangle';
 osc.frequency.setValueAtTime(f,t);osc.frequency.exponentialRampToValueAtTime(f*(i===6?1.6:.28),t+len);
 gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime((i===1?.15:.34)/(1+d*.19),t+C.attackTime);
 gain.gain.exponentialRampToValueAtTime(.0001,t+len);
 osc.connect(gain);gain.connect(master);osc.start(t);osc.stop(t+len)
}
function populate(c){
 if(c.ash)return;
 c.clear=false;c.returns=0;
 if(!c.noMedic&&!S.people.some(a=>a.alive&&a.role==='sewer'&&a.home===c.i))
  addPerson('sewer',c.x+3,c.z-2.6,c.i);
 if(c.i===5){
  if(!S.bossDead)addPerson('boss',c.x,c.z,c.i,5)
 }else{
  const n=C.campForce+floor(c.i/2);
  for(let j=0;j<n;j++)addPerson('raider',c.x+(j-1)*2.4,c.z+j%2*2,c.i,1+(c.i+j)%5);
  S.villages[c.i].freed=false
 }
 refresh=true
}
// The renderer, camera, feet, and attacks share the same wall footprints.
const lots=[];
let lotWorld=null,lotState=0,lotCount=0,camArm=C.view;
function addLot(owner,offset,ruin){
 const s=offset[2],x=owner.x+offset[0],z=owner.z+offset[1];
 const b=lots[lotCount]||(lots[lotCount]={});
 lotCount++;
 b.x=x;b.z=z;b.s=s;b.w=C.houseW*s;b.d=C.houseD*s;
 b.ruin=ruin;b.rich=!!offset[3];b.eave=height(x,z)+(ruin?C.ruinH:C.houseH)*s
}
function syncLots(){
 let state=S.camps.length;
 for(const v of S.villages)state=state*2+(v.ash||v.cash<=0?1:0);
 for(const c of S.camps)state=state*3+(c.ash?2:c.clear?1:0);
 if(lotWorld===S&&lotState===state)return;
 lotWorld=S;lotState=state;lotCount=0;refresh=true;
 for(let i=0;i<S.villages.length;i++){
  const v=S.villages[i],ruin=v.ash||v.cash<=0;
  for(let j=0;j<C.townLots.length-(ruin?1:0);j++)addLot(v,C.townLots[j],ruin)
 }
 for(let i=0;i<S.camps.length;i++){
  const c=S.camps[i];if(c.ash)continue;
  addLot(c,C.campLot,c.clear);
  if(i===5)addLot(c,C.denLot,false)
 }
 // Old saves and new spawns can start inside a building.
 settle(H);
 for(let i=0;i<S.people.length;i++)settle(S.people[i]);
 for(let i=0;i<S.props.length;i++)settle(S.props[i]);
 for(let i=0;i<S.loot.length;i++)settle(S.loot[i])
}
function settle(a){
 const r=C.radius*(a.scale||1);
 for(let i=0;i<lotCount;i++){
  const b=lots[i],u=a.x-b.x,v=a.z-b.z;
  const x=b.w+r-abs(u),z=b.d+r-abs(v);
  if(x<=0||z<=0)continue;
  if(x<z)a.x+=(u<0?-1:1)*(x+.001);
  else a.z+=(v<0?-1:1)*(z+.001);
  if(a.scale)a.y=groundAt(a.x,a.z)
 }
}
// Parametric entry distance. Parallel rays on the wall may slide along it.
function entry(b,x,z,dx,dz,pad){
 const u=b.x-x,v=b.z-z,w=b.w+pad,d=b.d+pad;
 if(abs(u)>w+abs(dx)||abs(v)>d+abs(dz))return Infinity;
 let lo=0,hi=1;
 if(abs(dx)<1e-8){if(abs(u)>=w-1e-6)return Infinity}
 else{const a=(u-w)/dx,c=(u+w)/dx;lo=max(lo,min(a,c));hi=min(hi,max(a,c))}
 if(abs(dz)<1e-8){if(abs(v)>=d-1e-6)return Infinity}
 else{const a=(v-d)/dz,c=(v+d)/dz;lo=max(lo,min(a,c));hi=min(hi,max(a,c))}
 return hi>lo+1e-7?lo:Infinity
}
function obstacle(x,z,dx,dz,r=0){
 let best=1,wall=null;
 for(let i=0;i<lotCount;i++){
  const b=lots[i],t=entry(b,x,z,dx,dz,r);
  if(t<best){best=t;wall=b}
 }
 return wall
}
function occluded(a,b){return !!obstacle(a.x,a.z,b.x-a.x,b.z-a.z)}
function shift(a,dx,dz){
 const r=C.radius*a.scale;
 let x=a.x,z=a.z;
 for(let i=0;i<lotCount;i++){
  const b=lots[i];
  if(abs(z-b.z)<b.d+r-1e-6){
   const edge=b.x-(dx>0?1:-1)*(b.w+r);
   if(dx>0&&x<=edge+1e-6)dx=min(dx,max(0,edge-x));
   else if(dx<0&&x>=edge-1e-6)dx=max(dx,min(0,edge-x))
  }
 }
 x+=dx;
 for(let i=0;i<lotCount;i++){
  const b=lots[i];
  if(abs(x-b.x)<b.w+r-1e-6){
   const edge=b.z-(dz>0?1:-1)*(b.d+r);
   if(dz>0&&z<=edge+1e-6)dz=min(dz,max(0,edge-z));
   else if(dz<0&&z>=edge-1e-6)dz=max(dz,min(0,edge-z))
  }
 }
 z+=dz;if(!inside(x,z)||abs(dx)+abs(dz)<1e-7)return false;
 a.x=x;a.z=z;a.y=groundAt(x,z);return true
}
let strideYaw=0;
function stepTo(a,x,z,speed,dt,face=true){
 let dx=x-a.x,dz=z-a.z,d=hypot(dx,dz);
 if(a.legs===0||a.role==='boss'&&a.legs<2||d<.06||a.stuck||a.repair||a.swing){a.walk=false;return}
 // Tap destinations and NPCs can route around a corner. Keys keep direct control.
 if((a!==H||a.goal)&&d>C.radius){
  const r=C.radius*a.scale,b=obstacle(a.x,a.z,dx,dz,r);
  if(b){
   let cost=Infinity;
   for(let j=0;j<4;j++){
    const X=b.x+(j&1?1:-1)*(b.w+r+.13),Z=b.z+(j&2?1:-1)*(b.d+r+.13);
    const u=X-a.x,v=Z-a.z,l=hypot(u,v);
    if(l<.09||entry(b,a.x,a.z,u,v,r)<1)continue;
    const n=l+hypot(x-X,z-Z)+(entry(b,X,Z,x-X,z-Z,r)<1?b.w+b.d:0);
    if(n<cost){cost=n;dx=u;dz=v;d=l}
   }
  }
 }
 const dir=atan2(dx,-dz);
 if(a===H)strideYaw=dir;
 if(face){
  a.a=a.legs===2?dir:a.anchor+clamp(wrap(dir-a.anchor),-C.twist,C.twist)
 }
 const old=floor(a.phase);
 a.phase+=dt/C.step;
 const stride=min(d,dt*speed*(a.legs===1?C.legLoss:1)*(1-C.boost*cos(a.phase*TAU)));
 a.walk=shift(a,dx/d*stride,dz/d*stride);
 if(old!==floor(a.phase))tone(1,dist(a,H))
}
const held=new Set();
const movement=new Set(['KeyW','KeyS','KeyA','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight']);
const controls=new Set([...movement,'KeyQ','KeyE','Space','KeyC','KeyF','KeyB','KeyM','KeyR','KeyG']);
let strikePending=false,keyFrame=false;
function clearControls(){
 releaseLook();held.clear();strikePending=tapPending=keyFrame=false;
 stopTouch()
}
function evade(up){
 if(H.alive&&!H.repair&&!H.jump&&!H.swing&&!grabbed){
  if(up&&H.legs===2)H.jump=C.jump;else H.duck=C.duck
 }
}
addEventListener('keydown',e=>{
 const k=e.code;
 if(!controls.has(k)||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented||document.hidden)return;
 if(e.target.matches?.('input,textarea,select,[contenteditable=true]')&&!(e.target.id==='volume'&&(k==='KeyM'||k==='KeyB')))return;
 if(paused&&k!=='KeyB'&&k!=='KeyM')return;
 if(k==='Space'&&e.target.matches?.('button:focus-visible'))return;
 e.preventDefault();
 if(e.repeat)return;
 if(k==='KeyM'){toggleAudio();return}
 unlock();
 if(k==='KeyB'){if(paused)closeBook();else showBook(0);return}
 if(k==='KeyR'){healSelf();return}
 if(k==='KeyG'){gather();return}
 if(!H.alive)return;
 if(k==='KeyF'){strikePending=true;queueUntil=tick+.13;return}
 if(k==='Space'||k==='KeyC'){evade(k==='Space');return}
 if(movement.has(k)){H.goal=false;keyFrame=true}
 held.add(k)
});
addEventListener('keyup',e=>{
 // A quick press may fit entirely between two rendered frames.
 if(keyFrame&&held.has(e.code)&&movement.has(e.code)&&H.alive&&!grabbed&&!H.repair&&!paused){
  drive(clamp((performance.now()-last)/1000,1/120,C.dt))
 }
 held.delete(e.code)
});
addEventListener('blur',clearControls);
document.addEventListener('visibilitychange',clearControls);
const axis=(p,q)=>(+held.has(p))-(+held.has(q));
function drive(dt){
 keyFrame=false;
 if(!held.size)return false;
 const f=+(held.has('KeyW')||held.has('ArrowUp'))-+(held.has('KeyS')||held.has('ArrowDown'));
 const r=+(held.has('KeyD')||held.has('ArrowRight'))-+(held.has('KeyA')||held.has('ArrowLeft'));
 if(!f&&!r)return false;
 H.goal=false;
 if(!H.legs||H.swing||H.duck){H.walk=false;return true}
 const a=viewYaw(),s=sin(a),c=cos(a);
 const dx=f*s+r*c,dz=r*s-f*c;
 stepTo(H,H.x+dx,H.z+dz,walkSpeed(dx,dz),dt,false);
 return true
}
function walkSpeed(dx,dz){
 const upstream=abs(dz)>abs(dx)?dz<0:dx>0;
 return C.route/(upstream?C.uphill:C.downhill)
}
function stopWalk(){H.walk=false;H.goal=false;H.phase=0}
function heroStep(dt){
 if(!H.alive){if(held.size||looking||requesting)clearControls();H.fall+=dt;if(H.fall>=C.wind+.7)respawn();return}
 actionStep(H,dt);
 if(H.torch)H.torch=raining?0:max(0,H.torch-dt);
 if(H.repair||grabbed){stopWalk();return}
 if(drive(dt)){collect();return}
 if(H.goal&&H.legs&&H.swing<=0&&!H.duck){
  const dx=H.tx-H.x,dz=H.tz-H.z;
  if(hypot(dx,dz)<C.rest)stopWalk();
  else{
   const v=walkSpeed(dx,dz);
   stepTo(H,H.tx,H.tz,v,dt,false);if(!H.walk)stopWalk()
  }
 }else H.walk=false;
 collect()
}
function campCount(c){
 let fighters=0;
 for(let j=0;j<S.people.length;j++){
  const a=S.people[j];
  if(a.alive&&a.home===c.i&&(a.role==='boss'||a.role==='raider'))fighters++
 }
 return fighters
}
function requestAid(c){
 c.alert=C.alarm;
 for(let j=0;j<S.camps.length;j++){
  const o=S.camps[j];if(o!==c&&!o.ash&&!o.clear&&dist(o,c)<C.active)o.call=c.i
 }
}
function doctorAI(a,b,dt){
 if(a.role==='boss'||b.ash||b.noMedic||!a.hurt||a.repair)return false;
 if(a.alive&&!a.saved&&hostile(a)){
  for(let i=S.loot.length-1;i>=0;i--){
   let l=S.loot[i];
   if(l.owner===a.id&&dist(a,l)<2&&dist(H,l)>C.loot){a.saved=l.part;S.loot.splice(i,1);break}
  }
 }
 if(a.legs===2&&a.hands===2&&dist(H,a)<4)return false;
 const x=b.x+(hostile(a)?3:-2.9),z=b.z+(hostile(a)?-2:1);
 if(hypot(a.x-x,a.z-z)<C.aidRadius||a.legs===0&&dist(a,b)<C.visit){
  a.walk=false;return startRepair(a,b)
 }
 if(!a.legs||!b.stock[0]&&!b.stock[5])return false;
 stepTo(a,x,z,C.pace,dt);return true
}
function civilian(a,dt){
 const v=S.villages[a.home];
 if(a.role==='cart'){
  const target=S.villages[a.route];
  if(dist(a,target)<2){
   target.cutoff=false;target.sales+=max(1,floor(v.cash/7));
   restock(target,true);target.cash+=2;a.route=a.home;a.home=target.i;return
  }
  stepTo(a,target.x,target.z,C.pace,dt);return
 }
 if(doctorAI(a,v,dt))return;
 if(v.raid||v.fire){
  stepTo(a,v.x-7,v.z+(a.id%2?-4:4),C.pace,dt);return
 }
 if(dist(a,H)<3){a.a=angle(a,H);a.walk=false;return}
 if(a.wait>0)return;
 let n=floor(S.time/12)+a.id,X=v.x+(rnd(n)-.5)*5,Z=v.z+(rnd(n*7)-.5)*8;
 if(hypot(X-a.x,Z-a.z)<.3){a.wait=3;a.walk=false}
 else stepTo(a,X,Z,.78,dt)
}
function targetFor(a){
 if(a.raid<0||S.won)return H;
 let out=H,d=dist(H,a);
 for(let i=0;i<S.people.length;i++){
  const b=S.people[i];if(!b.alive||hostile(b)||b===a)continue;
  if(a.ambush&&b.role!=='cart')continue;
  if(dist(a,b)<d){d=dist(a,b);out=b}
 }
 return out
}
function bossAI(a,d,dt){
 if(!a.hands||a.flying||a.stuck)return;
 a.a=angle(a,H);
 if(a.hands===1){if(d<C.clash)begin(a,'single',H);else stepTo(a,H.x,H.z,C.pace,dt);return}
 let n=giantMoves[a.chain%4];
 if(n==='grip'&&d>1.55||n==='sweep'&&d>C.sweep){
  if(a.legs===2){stepTo(a,H.x,H.z,C.pace,dt);return}
  n='spin'
 }
 begin(a,n,H);a.chain++
}
function enemy(a,dt){
 const c=S.camps[a.home],d=dist(a,H);a.walk=false;
 if(a.swing||a.stuck||a.wait||a.repair||a.empty)return;
 if(a.role==='boss'){
  if(d<C.patrol&&H.alive){
   if(occluded(a,H))stepTo(a,H.x,H.z,C.pace,dt);else bossAI(a,d,dt)
  }return
 }
 if(doctorAI(a,c,dt))return;
 const b=targetFor(a),r=dist(a,b),reach=a.rank===5?C.bow:C.clash;
 let known=b.alive&&r<(night&&!H.torch?C.night:C.notice)+(a.anger||c.grudge?6:0);
 if(a.raid>=0&&!known){
  const v=S.villages[a.raid];
  if(a.ambush){
   if(!night&&S.time>a.until){a.ambush=false;a.raid=-1;return}
   stepTo(a,v.x+1,v.z+22,C.pace,dt);return
  }
  if(dist(a,v)>3)stepTo(a,v.x,v.z,C.pace,dt);
  else{
   v.raid=true;
   const count=night?1:3;
   for(let j=0;j<count;j++){
    const i=floor(random()*9);
    if(v.stock[i]){v.stock[i]--;c.stock[i]++}
   }
   v.cash=max(0,v.cash-count*3);v.robbed=true;v.gift=0;
   if(!raining&&random()<C.spark*.55)v.fire=C.burn;
   a.raid=-1;a.wait=1;refresh=true
  }
  return
 }
 if(!known&&!a.anger&&c.call!==undefined){
  const aid=S.camps[c.call];if(aid.alert>0&&campCount(c)>1&&a.rank%2===0){
   stepTo(a,aid.x,aid.z,C.pace,dt);return
  }
 }
 if(!known&&!c.revenge&&!S.won&&!a.anger){
  const phase=tick*.13+a.id;
  if(dist(a,c)>5)stepTo(a,c.x+sin(phase)*3,c.z+cos(phase)*3,C.pace,dt);
  else a.a=phase;return
 }
 if(!b.alive||b.immune>0)return;
 if(!c.alert)requestAid(c);
 const dir=angle(a,b);a.a=a.legs===2?dir:a.legs?a.anchor+clamp(wrap(dir-a.anchor),-C.twist,C.twist):a.a;
 let friends=0;
 for(let j=0;j<S.people.length;j++){
  const q=S.people[j];
  if(q!==a&&q.role==='raider'&&q.alive&&!q.repair&&dist(a,q)<C.notice)friends++
 }
 if(!a.hands||!friends&&!c.grudge&&!c.revenge&&!a.anger&&!S.won&&b===H&&a.legs){
  const k=angle(b,a)+.83;
  stepTo(a,b.x+sin(k)*6,b.z-cos(k)*6,C.pace,dt,false);return
 }
 if(a.rank===3&&cos(b.a-angle(b,a))>-.48&&r<6&&r>1.1){
  const k=angle(b,a)+.87;
  stepTo(a,b.x+sin(k)*2.2,b.z-cos(k)*2.2,C.pace*1.34,dt,false);return
 }
 if(r>reach||occluded(a,b)){stepTo(a,b.x,b.z,C.pace,dt);return}
 if(abs(wrap(dir-a.a))>.9||!a.hands)return;
 a.combo=a.rank===2?1:0;
 begin(a,a.rank===2?'twice':a.rank===4?'charge':a.rank===5?'throw':'snip',b)
}
// Raiders who live on the road instead of in a camp. Without them the
// countryside is empty: a camp only ever sends its two men out on a raid timer,
// and they walk the straight camp-to-village line, which the player almost
// never crosses. These men are already angry at the hero, so they close in.
function wildFoes(){
 if(C.test)return;
 const want=night?6:4;
 let have=0;
 for(let i=0;i<S.people.length;i++){
  const a=S.people[i];if(a.alive&&a.wild)have++
 }
 if(have>=want)return;
 let home=-1,bd=1e9;
 for(let i=0;i<S.camps.length;i++){
  const c=S.camps[i];if(c.ash||c.clear)continue;
  const d=dist(H,c);if(d<bd){bd=d;home=i}
 }
 if(home<0)return;
 for(let t=0;t<14;t++){
  const ang=random()*TAU,near=S.time<C.newRun+50,r=near?11+random()*9:26+random()*20;
  const x=H.x+sin(ang)*r,z=H.z+cos(ang)*r;
  if(!inside(x,z))continue;
  if(abs(z-144)<4||abs(x-pathX(z))<2.4||abs(x-river(z))<width(z)*.85)continue;
  let bad=false;
  for(let j=0;j<S.villages.length;j++)if(hypot(x-S.villages[j].x,z-S.villages[j].z)<18)bad=true;
  for(let j=0;j<S.camps.length;j++){
   const c=S.camps[j];if(!c.ash&&hypot(x-c.x,z-c.z)<14)bad=true
  }
  if(bad)continue;
  const a=addPerson('raider',x,z,home,1+floor(random()*4));
  a.wild=true;a.anger=true;
  return
 }
 // Every open spot was water, road or a village footprint, so fall back to a
 // man behind the hero instead of leaving the countryside empty.
 const back=H.a+PI,fr=near?16:30,fx=H.x+sin(back)*fr,fz=H.z+cos(back)*fr;
 if(inside(fx,fz)){
  const a=addPerson('raider',fx,fz,home,1+floor(random()*4));
  a.wild=true;a.anger=true
 }
}
function raidEvent(){
 const i=floor(random()*5),v=S.villages[i],c=S.camps[i];
 if(S.won||c.clear||c.ash||v.freed||v.ash||dist(H,c)>C.active)return;
 let dispatched=0,ambush=random()<(night?C.nightRaid:C.dayRaid);
 let victim=i;
 if(!S.won&&(v.defended>1&&dist(H,v)<C.visit)){
  const j=i===4?3:i===3?(random()<.5?0:2):i;
  if(!S.villages[j].freed)victim=j
 }
 for(let k=0;k<S.people.length&&dispatched<C.swarm;k++){
  const a=S.people[k];
  if(a.alive&&a.home===i&&a.role==='raider'&&!a.swing&&!a.hurt&&a.raid<0){
   if(S.won)a.anger=true;
   else{a.raid=victim;a.ambush=ambush;a.until=S.time+C.raid}
   dispatched++
  }
 }
 if(dispatched&&!ambush&&!S.won){
  S.villages[victim].raid=true;toast(L('raid')+' · '+L('region')[victim])
 }
}
function monitor(){
 let total=0;
 for(let i=0;i<6;i++){
  const c=S.camps[i],v=S.villages[i];
  if(!c.clear&&campCount(c)===0){
   c.clear=true;c.returns=S.time+C.rebuild;refresh=true;
   if(v){v.freed=true;if(dist(H,c)<C.visit){defend(v);toast(L('freed')+' · '+L('region')[i])}}
  }
  if(i!==5&&c.clear&&!c.ash&&!c.noMedic&&S.time>c.returns&&dist(c,H)>C.visit&&dist(c,H)<C.active){
   populate(c);toast(L('return')+' · '+L('region')[i])
  }
  if(v){
   if(v.freed)total++;
   if(dist(H,v)>C.active)continue;
   let fighters=0,injured=0;
   for(let j=0;j<S.people.length;j++){
    const a=S.people[j];if(!a.alive)continue;
    if(a.raid===i&&!a.ambush)fighters++;
    if(!hostile(a)&&a.home===i&&a.hurt)injured++
   }
   v.injured=injured;
   if(v.raid&&!fighters){if(dist(H,v)<C.visit&&!v.robbed)defend(v);else v.raid=false}
  }
 }
 if(total===5&&!S.won&&H.alive){
  S.won=true;
  for(let n=0;n<S.people.length;n++)if(hostile(S.people[n]))S.people[n].raid=-1;
  S.post=S.time+C.rebuild;record('win');writeSave();toast(L('win'));showBook(2)
 }
 if(S.won&&S.time>=S.post){
  const v=S.villages[floor(random()*5)],x=v.x+25,z=v.z+15;
  const i=S.camps.length;
  const c={i,x,z,stock:[1,1,0,0,0,0,0,0,1],grudge:true,noMedic:true,clear:false,ash:false,alert:0,fire:0,returns:0,revenge:true,zone:v.i};
  if(v.freed){S.camps.push(c);v.freed=false;addPerson('raider',x,z,i,5);addPerson('raider',x+1,z,i,3);toast(L('return'))}
  S.post=S.time+C.rebuild
 }
 for(let i=6;i<S.camps.length;i++){
  const c=S.camps[i];if(!c.clear&&!campCount(c)){c.clear=true;S.villages[c.zone].freed=true}
 }
}
function kindle(kind){
 if(raining){message=L('water');return false}
 const c=nearCamp(H.x,H.z,C.fire),v=nearTown(H.x,H.z,C.fire);
 const p=nearest(S.loot,H.x,H.z,C.fire);
 const b=c||v;
 if(kind!=='torch'&&(!b||b.ash||b.fire)&&!p)return false;
 if(!S.flint){if(!consume(4))return false;S.flint=C.charge}
 S.flint--;
 if(kind==='torch')H.torch=C.torchTime;
 else if(b&&!b.ash&&!b.fire){
  b.fire=C.burn;S.hate+=2;
  for(let j=0;j<S.camps.length;j++)S.camps[j].grudge=true
 }else S.loot.splice(S.loot.indexOf(p),1);
 tone(8,0);return true
}
function burn(b,dt){
 if(!b.fire)return;
 if(raining){b.fire=0;return}
 b.fire=max(0,b.fire-dt);
 if(b.fire)return;
 b.ash=true;b.noMedic=true;refresh=true;
 if(b.cash!==undefined){b.cash=0;b.gift=0;b.stock.fill(0)}
 for(let j=-1;j<S.people.length;j++){
  const a=j<0?H:S.people[j];if(!a.alive)continue;
  const r=dist(a,b);
  if(r<C.fire){
   if(a.role==='boss'){a.stuck=2;continue}
   die(a,4,H);
   if(a===H)a.log.push({singe:true,x:-.22,y:.6,len:.41,ang:0,n:a.log.length+1,i:0})
  }else if(r<C.fire+2){a.log.push({singe:true,x:-.22,y:.6,len:.41,ang:0,n:a.log.length+1,i:0});invalidate(a)}
 }
 for(let i=S.loot.length-1;i>=0;i--)if(dist(S.loot[i],b)<C.fire)S.loot.splice(i,1);
 if(random()<C.spark){
  const p=nearest(S.props,b.x,b.z,30);if(p){p.gone=true;scatter(p.x,p.z)}
  S.charred.push({x:b.x+9,z:b.z+4});toast(L('smoke'))
 }
}
function simulation(dt){
 syncLots();
 S.time+=dt;const t0=S.time%C.day;night=clamp(min(t0,C.dusk-t0)/C.fade,0,1)<.62;
 if(S.time>S.nextWeather){S.nextWeather=S.time+C.weather;S.rain=random()<C.shower}
 raining=S.rain;
 if(S.time>S.nextRaid){raidEvent();S.nextRaid=S.time+C.raid}
 if(S.time>S.nextWild){wildFoes();S.nextWild=S.time+2.6}
 if(C.test&&S.time>=nextTest){spawnTest();nextTest=S.time+10}
 if(S.time>S.nextCart){
  const road=C.roads[floor(random()*4)],v=S.villages[road[0]];
  if(!v.ash&&dist(H,v)<C.active&&!S.people.some(a=>a.role==='cart'&&a.alive&&a.home===v.i)){
   const a=addPerson('cart',v.x,v.z,v.i);a.route=road[1]
  }
  S.nextCart=S.time+C.caravan
 }
 if(S.time>S.nextShop){
  for(let i=0;i<5;i++)if(dist(S.villages[i],H)<C.active)restock(S.villages[i]);
  S.nextShop=S.time+C.shopCycle
 }
 for(let i=0;i<S.camps.length;i++){
  const c=S.camps[i];c.alert=max(0,c.alert-dt);burn(c,dt);
  if(i<5)burn(S.villages[i],dt)
 }
 heroStep(dt);
 for(let i=S.people.length-1;i>=0;i--){
  const a=S.people[i];
  if(!a.alive){a.fall+=dt;if(a.fall>C.wind+.75)S.people.splice(i,1);continue}
  if(a.wild&&dist(a,H)>95){a.alive=false;continue}
  if(dist(a,H)>C.active)continue;
  actionStep(a,dt);if(medic(a)||a.repair||a.swing)continue;
  if(hostile(a))enemy(a,dt);else civilian(a,dt)
 }
 flight(dt);
 for(let i=0;i<loose.length;i++)loose[i].time-=dt;
 for(let i=0;i<splinters.length;i++)splinters[i].time-=dt
}
let finger=null,xx,yy,when,origin,goal=0,drag=false,vertical=false,tapPending=false,tx,ty;
// Pointer capture belongs only to the game canvas and a deliberate mouse click.
let looking=false,requesting=false,freeLook=false,fallback=false,fallbackUntil=0,lockTimer=0,cursorHidden=false;
let azimuth=0,elevation=0,lastMouseX=0,lastMouseY=0,queueUntil=0,shoulder=0;
const gentle=matchMedia('(prefers-reduced-motion: reduce)');
const viewYaw=()=>looking?azimuth:H.a;
// A refused lock is not permanent, and not fatal either: if the browser refuses
// to capture the pointer (an embedded webview usually does) the camera falls
// back to raw mouse movement, so the view still turns without holding a button.
const dragging=()=>fallback&&tick<fallbackUntil;
function setCursor(hide){
 if(cursorHidden===hide)return;
 cursorHidden=hide;view.style.cursor=hide?'none':''
}
function enterFree(){
 if(document.pointerLockElement===view)return;
 if(!freeLook){freeLook=true;azimuth=H.a;elevation=0;toast(L('free'))}
 looking=true
}
function lockView(){
 if(document.pointerLockElement===view||requesting)return;
 requesting=true;
 lockTimer=setTimeout(()=>{
  if(!requesting||document.pointerLockElement===view)return;
  requesting=false;lockFailed()
 },480);
 try{
  const result=view.requestPointerLock();
  if(result)result.catch(lockFailed)
 }catch{lockFailed()}
}
function releaseLook(){
 clearTimeout(lockTimer);
 requesting=looking=freeLook=false;elevation=queueUntil=0;
 setCursor(false);
 if($('toast').textContent===L('lock')||$('toast').textContent===L('free'))$('toast').textContent='';
 if(document.pointerLockElement===view)document.exitPointerLock()
}
function lockFailed(){
 clearTimeout(lockTimer);
 if(!requesting)return;
 requesting=false;fallback=true;fallbackUntil=tick+3;
 // Whatever the reason, the mouse keeps driving the camera from this point on,
 // so a refused capture can never leave the player unable to look around.
 enterFree()
}
document.addEventListener('pointerlockerror',lockFailed);
document.addEventListener('pointerlockchange',()=>{
 if(document.pointerLockElement!==view){
  clearTimeout(lockTimer);requesting=false;
  // Losing the capture only ends mouse look when there is no raw-mouse fallback
  // running behind it, otherwise the camera would freeze the moment the browser
  // drops the pointer for any reason.
  if(!freeLook){looking=false;held.clear();strikePending=keyFrame=false}
  if($('toast').textContent===L('lock'))$('toast').textContent='';
  queueUntil=elevation=0;return
 }
 if(!requesting||paused||document.hidden||!H.alive){releaseLook();return}
 clearTimeout(lockTimer);requesting=false;fallback=false;freeLook=false;
 looking=true;azimuth=H.a;elevation=0;
 stopWalk();stopTouch();toast(L('lock'))
});
function lookBy(dx,dy){
 if(!Number.isFinite(dx+dy))return;
 azimuth+=dx*.0029;
 elevation=clamp(elevation+dy*.00245,-.46,.76)
}
view.addEventListener('mousedown',e=>{
 // Touch is filtered by "a real touch happened within the last moment" instead of
 // the browser's own flag, so a mouse click on a touchscreen laptop is never
 // mistaken for a finger and silently ignored.
 if(paused||!H.alive||finger!==null||performance.now()-lastTouch<800)return;
 if(e.button!==0&&e.button!==2)return;
 e.preventDefault();unlock();H.goal=false;
 if(document.pointerLockElement!==view)enterFree();
 if(e.button===2)return;
 if(!fallback||tick>=fallbackUntil)lockView();
 if(document.pointerLockElement===view||freeLook){
  strikePending=true;queueUntil=tick+(H.swing?.13:.55)
 }
});
document.addEventListener('mousemove',e=>{
 if(paused||document.hidden)return;
 if(document.pointerLockElement===view){lookBy(e.movementX,e.movementY);return}
 if(!freeLook||!looking)return;
 lookBy(e.movementX,e.movementY);
 lastMouseX=e.clientX;lastMouseY=e.clientY
});
addEventListener('mouseup',e=>{if(e.button===2&&fallback)fallbackUntil=0});
addEventListener('keydown',e=>{if(e.code==='Escape'&&(looking||fallback||requesting||freeLook)){fallback=false;releaseLook();clearControls()}});
// Raw mouse look cannot cross the window border, so pushing the pointer into an
// edge keeps turning the view the way a captured pointer would.
function edgeSpin(dt){
 if(!freeLook||!looking||paused||document.pointerLockElement===view)return;
 const m=64,w=innerWidth,h=innerHeight;
 let s=0;
 if(lastMouseX<m)s=-(1-lastMouseX/m);
 else if(lastMouseX>w-m)s=1-(w-lastMouseX)/m;
 else if(lastMouseY<m)s=-(1-lastMouseY/m);
 else if(lastMouseY>h-m)s=1-(h-lastMouseY)/m;
 if(s)azimuth+=s*abs(s)*2.6*dt
}
const ray=new T.Vector3(),pick=new T.Vector3();
function turnStep(dt){
 if(!H.legs||H.repair||!H.alive||grabbed)return;
 const key=axis('KeyE','KeyQ');
 if(looking){
  azimuth+=key*C.keyTurn*dt;
  const delta=wrap(azimuth-H.a),cap=dt*(H.legs===1?PI:TAU);
  const y=H.a+clamp(delta*(1-Math.exp(-dt/.068)),-cap,cap);
  H.a=H.legs===1?H.anchor+clamp(wrap(y-H.anchor),-C.twist,C.twist):y;
  return
 }
 if((!drag||vertical)&&!key)return;
 const speed=(H.legs===1?PI:TAU)*dt;
 const inc=key?key*C.keyTurn*dt:(goal-H.a)*(1-Math.exp(-dt/C.smooth));
 let yaw=H.a+clamp(inc,-speed,speed);
 H.a=H.legs===1?clamp(yaw,H.anchor-C.twist,H.anchor+C.twist):yaw
}
function stopTouch(){finger=null;drag=vertical=false}
let lastTouch=0;
view.oncontextmenu=e=>e.preventDefault();
view.onpointerdown=e=>{
 if(e.pointerType==='mouse'||paused||finger!==null||e.button!==0||!H.alive)return;
 lastTouch=performance.now();
 e.preventDefault();if(looking)releaseLook();
 unlock();view.setPointerCapture(finger=e.pointerId);
 xx=e.clientX;yy=e.clientY;when=performance.now();origin=goal=H.a
};
view.onpointermove=e=>{
 if(e.pointerId!==finger)return;
 const dx=e.clientX-xx,dy=e.clientY-yy;
 if(!drag&&hypot(dx,dy)<C.swipe)return;
 if(!drag)vertical=abs(dy)>abs(dx)*1.45;
 drag=true;goal=origin+TAU*dx/view.clientWidth
};
view.onpointerup=e=>{
 if(e.pointerId!==finger)return;
 const span=(performance.now()-when)/1000,dy=e.clientY-yy;
 if(!drag&&hypot(e.clientX-xx,dy)<C.swipe&&span<C.tap){tx=e.clientX;ty=e.clientY;tapPending=true}
 else if(vertical&&abs(dy)>=C.vertical&&!H.repair&&!H.jump&&!H.swing&&!grabbed){
  evade(dy<0)
 }else if(drag&&!vertical)turnStep(clamp((performance.now()-last)/1000,0,C.dt));
 stopTouch()
};
view.onpointercancel=view.onlostpointercapture=e=>{if(e.pointerId===finger)stopTouch()};

function cameraStep(dt=C.dt){
 syncLots();
 H.y=groundAt(H.x,H.z);
 const yaw=viewYaw(),s=sin(yaw),c=cos(yaw);
 let back=C.view;
 for(let i=0;i<lotCount;i++){
  const b=lots[i];if(b.ruin)continue;
  const t=entry(b,H.x,H.z,-s*C.view,c*C.view,C.cameraPad);
  back=min(back,t*C.view)
 }
 for(let j=.3;j<back;j+=.17){
  if(height(H.x-s*j,H.z+c*j)>H.y+C.focus+j*(C.eye-C.focus)/C.view-.1){back=min(back,max(.82,j-.21));break}
 }
 camArm=min(back,camArm+(back-camArm)*(1-Math.exp(-dt/C.recoverView)));
 // The short eaves project beyond the actual walls. Move the eye clear
 // of their cut edge before lowering it, even at a diagonal corner.
 let boom=camArm;
 for(let i=0;i<lotCount;i++){
  const b=lots[i];if(b.ruin||b.eave>H.y+C.eye+H.air*.58+.55)continue;
  const t=entry(b,H.x,H.z,-s*camArm,c*camArm,min(C.radius-.024,.34*b.s+.089));
  boom=min(boom,t*camArm)
 }
 // Keep a close opponent visible beside the paper silhouette. Check the
 // displaced camera ray against the wall and eaves before using it.
 const target=selectTarget(),near=target&&abs(wrap(angle(H,target)-yaw))<.57;
 const aim=near?1:0;
 shoulder+=(aim-shoulder)*(1-Math.exp(-dt/(aim?.16:.32)));
 const beat=actionPose(H);
 if(!gentle.matches)boom*=1-.065*beat.push-.038*beat.power;
 let side=shoulder*min(1.29,camera.aspect*1.32)*clamp((boom-1.3)/2.5,0,1);
 const bx=H.x-s*boom,bz=H.z+c*boom;
 for(let j=0;j<lotCount&&side>.001;j++){
  const b=lots[j];if(b.ruin)continue;
  const pad=min(.4,b.s*.34+.073);
  const t=entry(b,bx,bz,c*side,s*side,pad);
  side=min(side,t*side);
  if(entry(b,H.x,H.z,-s*boom+c*side,c*boom+s*side,pad)<1)side=0
 }
 const X=bx+c*side,Z=bz+s*side;
 const base=H.y+C.eye+H.air*.58;
 let h=max(height(X,Z)+.24,base+boom*elevation);
 for(let i=0;i<lotCount;i++){
  const b=lots[i];
  if(!b.ruin&&abs(X-b.x)<b.w+.34*b.s+.045&&abs(Z-b.z)<b.d+.32*b.s+.072)h=min(h,b.eave-.31)
 }
 const tilt=clamp(1-camArm/C.view,0,1);
 const cover=near&&abs(wrap(angle(H,target)-yaw)+atan2(side,boom)-atan2(side,boom+dist(H,target)))<.096;
 cutaway.set(boom-.16,H.y,cover?1:0);
 camera.position.set(X,h,Z);
 // Over the head at short range, including under low eaves.
 const close=clamp((1.74-camArm)/1.41,0,1);
 const pitch=C.pitch*rad+tilt*tilt*C.closeTilt+atan2(h-base,max(.35,boom));
 const extra=clamp(elevation-atan2(h-base,max(.35,boom)),-.23,.16);
 const limit=min(.30,atan2(h-H.y-1.6-H.air,boom)-.24);
 camera.rotation.set(-pitch+close*(pitch-max(-.08,limit))-extra,-yaw+atan2(side,boom+2.3),gentle.matches?0:-beat.push*beat.side*.027,'YXZ');
 camera.updateMatrixWorld()
}
function handleTap(onlyStrike=false){
 tapPending=false;
 if(!H.alive||H.repair)return;
 const b=selectTarget();if(b){attack(b);return}
 let best=null,r=C.range;
 for(let i=0;i<S.props.length;i++){
  const p=S.props[i],d=dist(H,p);
  if(!p.gone&&d<=r&&!occluded(H,p)&&abs(wrap(angle(H,p)-H.a))<=C.cone){best=p;r=d}
 }
 if(best){attack(null,best);return}
 if(onlyStrike){attack(null);return}
 const nx=2*tx/view.clientWidth-1,ny=1-2*ty/view.clientHeight;
 for(let i=0;i<S.people.length;i++){
  const a=S.people[i];if(!a.alive||hostile(a)||dist(H,a)>6||occluded(H,a))continue;
  pick.set(a.x,a.y+.92,a.z).project(camera);
  if(pick.z<1&&abs(pick.x-nx)<.1&&abs(pick.y-ny)<.2){showBook(1);return}
 }
 // Tapping the heap takes it; walking onto it is never required.
 for(let j=0;j<S.loot.length;j++){
  const p=S.loot[j];
  if(!p.manual||S.time<p.ready||dist(H,p)>C.gather)continue;
  pick.set(p.x,height(p.x,p.z)+.16,p.z).project(camera);
  if(pick.z<1&&abs(pick.x-nx)<.14&&abs(pick.y-ny)<.24){takeScrap(j);return}
 }
 ray.set(nx,ny,.5).unproject(camera).sub(camera.position).normalize();
 let x=H.x,z=H.z,hit=false;
 for(let d=.4;d<camera.far;d+=.19){
  const X=camera.position.x+ray.x*d,Z=camera.position.z+ray.z*d;
  if(!inside(X,Z))break;
  x=X;z=Z;
  if(camera.position.y+ray.y*d<=groundAt(x,z)){hit=true;break}
 }
 if(!hit||hypot(H.x-x,H.z-z)<C.rest||!H.legs){attack(null);return}
 if(!grabbed){
  const b=obstacle(H.x,H.z,x-H.x,z-H.z,C.radius);
  if(b&&abs(x-b.x)<b.w+C.radius&&abs(z-b.z)<b.d+C.radius){
   const t=entry(b,H.x,H.z,x-H.x,z-H.z,C.radius);
   x=H.x+(x-H.x)*t;z=H.z+(z-H.z)*t
  }
  H.tx=x;H.tz=z;H.goal=true
 }
}
let nextHud=0,nextSave=0,nextCheck=0,nextSound=0,nextWild=0;
// The nearest gang still holding a camp, put on the compass with a bearing
// arrow. Without it the camps are invisible at range and the player has no way
// of choosing a direction except by wandering into a raid.
const arrows='↑↗→↘↓↙←↖';
function gang(){
 let best=null,bd=1e9;
 for(const c of S.camps){
  if(c.ash||c.clear)continue;
  const d=dist(H,c);if(d<bd){bd=d;best=c}
 }
 if(!best)return '✓';
 const rel=wrap(angle(H,best)-viewYaw()),i=(round(rel*4/PI)%8+8)%8;
 return arrows[i]+' '+round(bd)+'m'
}
function hud(){
 const v=nearTown(H.x,H.z),c=nearCamp(H.x,H.z);
 $('menu').firstChild.textContent=L('seal');
 const n=v?L('region')[v.i]:c?L(c.i===5?'boss':'camp'):L('region')[6];
 $('place').innerHTML=n+hint(L('sky')[raining?2:night?1:0]+' · '+(floor(S.time/C.day)+1));
 $('compass').textContent=gang();
 $('menu').title=L('book');
 if(tick>=noticeUntil)$('toast').textContent='';
 if(!H.repair&&!grabbed&&tick>=noticeUntil&&scrapNear())$('toast').textContent=L('take')+' · G';
 if(H.repair)$('toast').textContent=L('rest')+' · '+Math.ceil(H.repair);
 if(grabbed)$('toast').textContent=L('flee');
 if(tick>=nextSound){
  const k=nearTown(H.x,H.z,45);if(k)tone(k.i===1?5:k.i===4?9:k.i===2?4:7,dist(k,H));
  nextSound=tick+2.4
 }
}
function update(dt){
 if(paused){setCursor(false);return}
 tick+=dt;
 setCursor(looking&&(freeLook||document.pointerLockElement===view));
 if(finger!==null&&!drag&&(performance.now()-when)/1000>=C.hold){showBook(0);return}
 edgeSpin(dt);
 turnStep(dt);
 const aligning=looking&&H.legs===2&&abs(wrap(azimuth-H.a))>.26&&tick<queueUntil;
 const recover=H.swing>0&&H.swing<=.13&&tick<queueUntil+C.dt;
 if(tapPending||strikePending&&!aligning&&!recover){
  handleTap(strikePending);strikePending=false;queueUntil=0
 }
 if(paused)return;
 simulation(dt);
 if(tick>=nextCheck){monitor();nextCheck=tick+C.alarmPeriod}
 cameraStep(dt);display();
 if(tick>=nextHud){hud();nextHud=tick+C.hudInterval}
 if(tick>=nextSave||dirty){writeSave();nextSave=tick+C.autoSave}
}
$('menu').onclick=()=>{unlock();showBook(0)};
addEventListener('resize',()=>{resize();resume()});
loadSave();syncLots();audioLabel();resize();cameraStep();hud();resume();
if(matchMedia('(pointer:fine)').matches){H.goal=false;toast(L('look'))}

// ---------------------------------------------------------------------------
// Test rig. C.test keeps the ordinary roaming raiders out of the way and instead
// walks a fixed roster past the hero one body every ten seconds, so every attack
// pattern can be met on demand. R rebuilds the hero from scratch, which is the
// only way to keep testing after a limb comes off.
const testRoster=[
 ['raider',1,'砍手'],
 ['raider',2,'双刀手'],
 ['raider',3,'剪手'],
 ['raider',4,'冲锋刀手'],
 ['raider',5,'飞刃手'],
 ['sewer',1,'医匠'],
 ['boss',5,'帮主']
];
let testIndex=0,nextTest=0;
function spawnTest(){
 const row=testRoster[testIndex%testRoster.length];testIndex++;
 const ang=H.a+(random()-.5)*1.05,r=5+random()*2.5;
 const x=H.x+sin(ang)*r,z=H.z+cos(ang)*r;
 const a=addPerson(row[0],x,z,0,row[1]);
 // The roster is deliberately mostly blades; only the one shears row is forced
 // to carry scissors, so the player can compare both weapon sets on demand.
 a.shear=row[2]==='剪手';
 a.anger=true;a.wild=true;a.tag=row[2];
 toast(row[2]);
}
function healSelf(){
 H.log.length=0;
 H.alive=true;H.fall=0;H.stuck=0;H.repair=0;H.swing=0;H.windup=false;
 H.move='';H.duration=0;H.duck=0;H.jump=0;H.air=0;H.wet=0;H.flying=false;
 H.immune=0;H.cutCooldown=0;H.blade='sheath';H.torch=0;
 parts(H);
 H.y=groundAt(H.x,H.z);
 toast(L('healAll'));
}
// Names ride as DOM rather than sprites: the text stays crisp at any distance,
// costs one transform per body, and only the few men inside tagRange are drawn.
const tagBox=$('tags'),tagPool=[],tagAt=new T.Vector3();
function nameTags(){
 if(!tagBox)return;
 const w=innerWidth,h=innerHeight;
 let n=0;
 for(let i=0;i<S.people.length;i++){
  const a=S.people[i];
  if(!a.alive||!a.tag||dist(a,H)>C.tagRange)continue;
  tagAt.set(a.x,a.y+1.74*a.scale,a.z).project(camera);
  if(tagAt.z>1)continue;
  if(n>=12)break;
  const e=tagPool[n]||(tagPool[n]=tagBox.appendChild(document.createElement('i')));
  n++;
  if(e.textContent!==a.tag)e.textContent=a.tag;
  if(e.className!==a.role)e.className=a.role;
  e.style.display='block';
  e.style.transform='translate(-50%,-100%) translate('+round((tagAt.x*.5+.5)*w)+'px,'+round((-.5*tagAt.y+.5)*h)+'px)'
 }
 for(let i=n;i<tagPool.length;i++)if(tagPool[i].style.display!=='none')tagPool[i].style.display='none'
}