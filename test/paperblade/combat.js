'use strict';
const hostile=a=>a.role==='raider'||a.role==='sewer'||a.role==='boss';
const medic=a=>a.role==='healer'||a.role==='sewer';
const actions=['draw','left','right','point','chop','push','down','up','rush','miss'];
const stances=['sheath','right','left','over','point'];
const giantMoves=['fall','sweep','spin','grip'];
let grabbed=null;
const missiles=Array.from({length:16},()=>({live:false}));
const loose=Array.from({length:32},()=>({time:0}));
const splinters=Array.from({length:42},()=>({time:0}));
function person(role,x,z,home,rank=1){
 const a={id:++S.uid,role,x,z,y:groundAt(x,z),a:role==='hero'?C.start[2]:PI,home,rank,scale:role==='boss'?2.15:1,
  skin:0,front:false,back:false,fold:false,ply:0,sharp:C.ink,alive:true,log:[],blade:'sheath',
  anchor:0,walk:false,phase:0,windup:false,fall:0,cutCooldown:0,immune:0,step:0,move:'',swing:0,duration:0,
  wait:0,empty:0,stuck:0,repair:0,duck:0,jump:0,air:0,wet:0,torch:0,flying:false,
  serial:0,lastHit:0,target:0,done:true,anger:false,combo:0,raid:-1,chain:0,route:0,heading:0};
 parts(a);return a
}
function addPerson(role,x,z,home,rank){
 const a=person(role,x,z,home,rank);S.people.push(a);return a
}
function byId(id){
 if(H.id===id)return H;
 for(let i=S.people.length-1;i>=0;i--)if(S.people[i].id===id)return S.people[i];
 return null
}
function scatter(x,z,n=7){
 for(let i=0;i<splinters.length&&n;i++){
  const p=splinters[i];if(p.time>0)continue;
  p.x=x;p.y=groundAt(x,z)+.4;p.z=z;p.time=.85;p.vx=random()*2-1;p.vz=random()*2-1;n--
 }
}
function dropItem(x,z,i=8,owner=0,part=0){
 const p={x,z,i,owner,part,ready:S.time+C.lootDelay};S.loot.push(p);return p
}
function shard(a,p){
 for(let i=0;i<loose.length;i++){
  const g=loose[i];if(g.time>0)continue;
  g.time=C.wind;g.x=a.x;g.y=a.y;g.z=a.z;g.a=a.a;g.size=a.scale;
  g.sign=p[0][0]<0?-1:1;g.p=p;g.tri=T.ShapeUtils.triangulateShape(p.map(v=>new T.Vector2(...v)),[]);break
 }
}
function fatal(poly,left,right,head,pierce){
 // 死亡不是「血条归零」，是「这一块拼不回去了」。
 if(pierce)return 2;
 if(head)return 1;
 if(left>=ORIGINAL*C.split&&right>=ORIGINAL*C.split)return 0;
 if(max(left,right)<ORIGINAL*C.remain)return 3;
 return -1
}
function die(a,why,source){
 if(!a.alive)return;
 if(a.order){(a.order.foe?S.camps:S.villages)[a.order.base].patient=0;a.order=null}
 a.alive=false;a.fall=0;a.cause=why;a.swing=a.repair=a.air=a.jump=a.duck=0;
 a.walk=a.windup=false;a.model=null;
 if(grabbed===a||a===H)grabbed=null;
 if(why!==4&&hostile(a))dropItem(a.x,a.z);
 if(a===H){stopWalk();lostPack();toast(L('death')[why]);record('death');dirty=true}
 else if(hostile(a)){
  const c=S.camps[a.home];
  if(a.role==='sewer'){
   c.noMedic=true;S.hate+=4;c.revenge=true;
   for(let j=0;j<S.camps.length;j++){S.camps[j].grudge=true;S.camps[j].call=c.i}
   c.alert=C.alarm
  }
  if(a.role==='boss'){S.bossDead=true;toast(L('dead'))}
  if(source===H){S.hate++;c.grudge=true}
 }else{
  let v=S.villages[a.home];
  if(a.role==='cart'){v.cutoff=true;toast(L('trade'))}
  else v.lost++;
  if(a.role==='healer')v.noMedic=true;
  if(source===H)v.trust=max(0,v.trust-1)
 }
 tone(4,dist(a,H))
}
// Transform a world-space blade line into the recipient's own sheet plane.
function localLine(a,x,y,z,X,Y,Z){
 const c=cos(a.a),s=sin(a.a);
 return {x:((x-a.x)*c+(z-a.z)*s)/a.scale,y:(y-a.y-a.air)/a.scale,
  ang:atan2(Y-y,(X-x)*c+(Z-z)*s)}
}
function slice(a,line,source,id,pierce=false){
 if(!a.alive||a.lastHit===id||a.cutCooldown>0||a.immune>0)return false;
 a.lastHit=id;
 let fatality=-1,changed=false,legs=a.legs;
 for(let i=0;i<5;i++){
  const part=a.parts[i];if(!part.attached||part.glued)continue;
  const halves=slicePolygon(part.poly,line);if(!halves[1])continue;
  const A=bodyArea(halves[0]),B=bodyArea(halves[1]);
  let sign=i?(signed(C.pivots[i],line)>0?1:-1):A>B?1:-1;
  if(!i){
   const head=signed([0,1.37],line)*signed([0,1.15],line)<0;
   fatality=fatal(part.poly,A,B,head,pierce)
  }
  const kept=halves[sign>0?0:1],fallen=halves[sign>0?1:0];
  const [x,y,len]=lineEnds(kept,line);
  if(!Number.isFinite(len)||len<.0001)continue;
  const n=a.log.length+1;
  a.log.push({n,x,y,len,i,ang:line.ang,keep:sign,join:false,attack:id});
  changed=true;shard(a,fallen);
  if(i)dropItem(a.x+(i%2?-1:1)*.65*cos(a.a),a.z+(i%2?-1:1)*.65*sin(a.a),8,a.id,i)
 }
 if(!changed)return false;
 a.cutCooldown=C.lock;invalidate(a);
 if(legs!==a.legs){a.anchor=a.a;if(!a.legs)a.walk=false}
 if(a===grabbed&&a.hands<2){grabbed=null;a.swing=0;a.windup=false}
 if(a.windup&&a.role!=='boss'||a.role==='boss'&&a.hands<2){a.swing=0;a.windup=false;a.wait=C.interrupted}
 if(hostile(a)&&source===H){a.anger=true;S.camps[a.home].alert=C.alarm}
 if(fatality>=0)die(a,fatality,source);
 if(a===H){
  dirty=true;
  if(a.legs<2)stopWalk()
 }
 tone(2,dist(a,H));return true
}
function wet(a){return raining||a.wet>0||a.skin===2}
function strike(a,b,name,id,dir=a.a){
 if(!b||!b.alive||b.immune>0||b.cutCooldown>0||b.lastHit===id)return;
 if(occluded(a,b))return;
 if(name==='push'){
  if(dist(a,b)<1.55){
   b.lastHit=id;shift(b,sin(dir)*.8,-cos(dir)*.8);b.wait=.26;
   if(!b.stuck){b.windup=false;b.swing=0}
  }
  return
 }
 const front=cos(angle(b,a)-b.a)>0,seal=front?b.front:b.back;
 let depth=C.moves[name][2]*(a.hands===1?C.handicap:1)*(a.soft?C.soft:1);
 if(a===H&&a.sharp<=0)depth*=C.dull;
 if(a===H&&a.sharp>0)a.sharp--;
 if(a.skin===2)depth*=C.wetCut;
 if(raining)depth*=C.rainCut;
 const coat=(seal?C.guard:0)+(b.fold?C.foldGuard:0)+(b.skin===3?C.stiffGuard:0)+(b.ply?C.plyGuard:0);
 if(!raining)depth-=coat;
 else depth-=coat*C.coatLoss;
 if(b.fold&&b.skin===3)b.fold=false;
 if(b.ply)b.ply=0;
 let side=sin(dir-b.a)>=0?1:-1;
 const step=id%4;
 let u=0,v=.89,ang=0,pierce=false;
 const grab=grabbed===b&&a===H;
 if(grab||b.role==='boss'&&b.hands>0&&b.legs===2&&name!=='up'&&name!=='rush'){
  u=b.parts[1].attached?-.313:.313;ang=PI/2
 }else if(name==='sweep'||name==='down'||name==='snip'&&step===0){
  v=depth>.85?.4:.13;ang=depth>.85?0:.78*side;u=.13*side
 }else if(depth<C.through){
  if(name==='left'||name==='right')side=name==='left'?1:-1;
  if(!b.parts[side<0?1:2].attached)side=-side;
  if(!b.hands||b.log.length>=3&&depth>.43){
   v=.83+.18*depth;ang=.23*side
  }else{
   ang=PI/2+.063*side;u=(.515-.29*depth)*side
  }
 }else if(name==='chop'||name==='fall'){ang=PI/2;u=.02}
 else if(name==='point'){pierce=true;v=1.04;ang=.09}
 else if(name==='up'||name==='draw'){v=1.205;ang=.023}
 else if(name==='rush'||name==='charge'||name==='single'){ang=side*.49;v=.94}
 else ang=side*.17;
 if(wet(b)&&a!==H){
  const slide=sin(a.aim*7+b.x*1.7+S.time*4)*.27;
  if(abs(cos(ang))>.6)v+=slide;else u+=slide;
  ang+=.18*sin(b.z*3+S.time*2)
 }
 const s=b.scale,ca=cos(b.a),sa=sin(b.a),du=cos(ang),dv=sin(ang);
 const x=b.x+u*s*ca,y=b.y+b.air+v*s,z=b.z+u*s*sa;
 slice(b,localLine(b,x,y,z,x+du*ca,y+dv,z+du*sa),a,id,pierce)
}
function selectTarget(){
 let best=null,score=Infinity;
 for(let i=0;i<S.people.length;i++){
  const a=S.people[i];
  if(!a.alive||!hostile(a))continue;
  const d=dist(a,H);
  if(d>C.range||abs(wrap(angle(H,a)-H.a))>C.cone||occluded(H,a))continue;
  const n=d-(a.windup?C.range+1:0);
  if(n<score){score=n;best=a}
 }
 return best
}
function choose(a,b){
 if(!b)return 'miss';
 const d=dist(a,b);
 if(!a.hands)return 'push';
 let n=a.blade==='sheath'&&d<=C.nearCut?'draw':
 d<C.short?'push':d>C.reach?'rush':
 b.duck||b.repair||b.legs<2||b.y<a.y-.32?'down':
 b.y>a.y+.33||b.air>.3?'up':
 a.blade==='point'?'point':a.blade==='over'?'chop':
 a.blade==='left'?'right':'left';
 if(a.hands<2&&(n==='draw'||n==='chop')||a.legs<2&&(n==='up'||n==='rush'))return 'miss';
 return n
}
function begin(a,name,b){
 let m=C.moves[name];
 a.move=name;a.duration=a.swing=m[0];a.serial=++S.seq;a.done=false;
 a.windup=a!==H;a.target=b?b.id:0;a.aim=b?angle(a,b):a.a;
 a.markX=b?b.x:a.x;a.markZ=b?b.z:a.z;a.heading=a.a;
 if(name==='grip')grabbed=a;
 if(a!==H)tone(name==='fall'?8:3,dist(a,H));
 else tone(0,0)
}
function attack(b,prop){
 if(H.swing>0||H.wait>0||!H.alive||H.repair>0||H.air||H.duck>0)return;
 if(H.walk&&H.legs===1){stopWalk();return}
 stopWalk();
 let name=choose(H,b);H.prop=prop;
 if(prop&&H.hands)name=H.blade==='left'?'right':'left';
 begin(H,name,b)
}
function launch(a,name){
 for(let j=0;j<missiles.length;j++){
  let p=missiles[j];if(p.live)continue;
  p.live=true;p.from=a;p.x=a.x;p.z=a.z;p.dx=sin(a.aim);p.dz=-cos(a.aim);
  p.id=a.serial;p.name=name;p.t=0;p.back=false;a.flying=true;break
 }
}
function flight(dt){
 for(let i=0;i<missiles.length;i++){
  const p=missiles[i];if(!p.live)continue;
  const a=p.from;p.t+=dt;
  if(p.name==='spin'&&!p.back&&p.t>1.45){p.back=true;p.id=++S.seq}
  if(p.back){const dir=angle(p,a);p.dx=sin(dir);p.dz=-cos(dir)}
  if(obstacle(p.x,p.z,p.dx*dt*C.throwSpeed,p.dz*dt*C.throwSpeed)){p.live=false;a.flying=false;continue}
  p.x+=p.dx*dt*C.throwSpeed;p.z+=p.dz*dt*C.throwSpeed;
  if(dist(p,H)<(p.name==='spin'?1.33:.56)&&!H.duck&&H.air<.48)strike(a,H,p.name,p.id,atan2(p.dx,-p.dz));
  if(!a.alive||p.back&&dist(p,a)<.5||p.t>(p.name==='spin'?4:1.85)){p.live=false;a.flying=false}
 }
}
function resolve(a){
 if(a.done)return;a.done=true;
 let b=byId(a.target),n=a.move;
 a.windup=false;
 if(a===H){
  if(a.prop&&n!=='miss'&&dist(a,a.prop)<=C.range&&!a.prop.gone){
   let p=a.prop;p.gone=true;scatter(p.x,p.z);
   if(p.item>=0)dropItem(p.x,p.z,p.item);tone(2,0)
  }else if(b&&n!=='miss'&&dist(a,b)<=C.range&&abs(wrap(angle(a,b)-a.a))<=C.cone)strike(a,b,n,a.serial);
  H.prop=null;
  return
 }
 if(n==='throw'||n==='spin'){
  launch(a,n);a.empty=n==='throw'?.8:0;return
 }
 if(n==='fall')a.stuck=1;
 if(!b||!b.alive)return;
 const d=dist(a,b);
 if(n==='grip'){
  if(a===grabbed&&a.hands===2)strike(a,b,n,a.serial);
  grabbed=null
 }else if(n==='fall'){
  if(hypot(b.x-a.markX,b.z-a.markZ)<C.drop)strike(a,b,n,a.serial)
 }else if(n==='sweep'){
  if(d<C.sweep&&b.air<.3&&!b.duck)strike(a,b,n,a.serial)
 }else if(d<C.clash+C.reachMargin&&abs(wrap(angle(a,b)-a.aim))<C.enemyArc&&b.air<.57)strike(a,b,n,a.serial)
}
function actionStep(a,dt){
 a.cutCooldown=max(0,a.cutCooldown-dt);a.wait=max(0,a.wait-dt);a.immune=max(0,a.immune-dt);
 a.duck=max(0,a.duck-dt);a.jump=max(0,a.jump-dt);a.air=sin(PI*a.jump/C.jump)*.97;
 a.wet=max(0,a.wet-dt);a.stuck=max(0,a.stuck-dt);a.empty=max(0,a.empty-dt);
 if(abs(a.x-river(a.z))<width(a.z)&&abs(a.z-144)>2.6)a.wet=C.wetTime;
 if(a.repair>0){a.repair=max(0,a.repair-dt);if(!a.repair)finishRepair(a);return}
 if(a.swing<=0)return;
 const n=a.move;
 if(n==='rush'&&a.legs===2){
  const step=min(a.swing,dt)*1.2/a.duration;shift(a,sin(a.heading)*step,-cos(a.heading)*step)
 }
 a.swing=max(0,a.swing-dt);
 if(a.swing<=a.duration*(a===H?C.impact:n==='grip'?0:C.closing))resolve(a);
 if(!a.swing){
  if(C.moves[n][1])a.blade=C.moves[n][1];
  if(n==='twice'&&a.combo===1){a.combo=0;begin(a,n,byId(a.target))}
  else if(a!==H)a.wait=n==='twice'?.6:n==='throw'?.8:a.role==='boss'?C.bossRecovery:C.recovery
 }
}
function flyingBlade(x,y,z,dir,len,w){
 const dx=sin(dir),dz=-cos(dir);
 light.tri(0xffffff,x+w*dz,y,z-w*dx,x+len*dx,y+.13,z+len*dz,x-w*dz,y+.06,z+w*dx);
 air.tri(0x9b9fa6,x-w*dz,y,z+w*dx,x+len*dx,y+.14,z+len*dz,x,y+.14,z)
}
function drawCombat(){
 for(let i=0;i<S.people.length;i++){
  const a=S.people[i];if(!a.alive||a.role!=='boss'||dist(H,a)>35)continue;
  if(a.move==='fall'&&(a.windup||a.stuck>0)){
   const t=a.swing/a.duration,r=C.drop,y=groundAt(a.markX,a.markZ)+.03;
   disk(shadow,a.markX,y,a.markZ,r,r);
   for(let s=-1;s<=1;s+=2){
    const X=a.markX+s*r*(t+.08),Z=a.markZ;
    air.tri(0x9297a2,X,y,Z+r,X+s*.71,y+8*sin(PI*t)+.6,Z-r,X-s*.22,y+8*sin(PI*t)+.8,Z-r);
    flyingBlade(X,y+8*sin(PI*t)+.22,Z+r,s*.22*r*t,r*2,.51)
   }
  }
  if(a.move==='sweep'&&a.windup)flyingBlade(a.x,a.y+.24,a.z,a.aim+a.swing*2.4-.44,C.sweep,.33)
 }
 if(H.swing>0&&H.move!=='miss'&&H.move!=='push'){
  const k=1-H.swing/H.duration,dir=H.heading+(k-.5)*(H.move==='left'?-2:2);
  for(let i=0;i<7;i++){
   const d=dir-i*.085,r=1.5+sin(PI*k)*.65,y=H.y+.87+cos(k*PI)*.21;
   light.tri(0xffffff,H.x+r*sin(d),y,H.z-r*cos(d),H.x+r*sin(d-.105),y,H.z-r*cos(d-.105),H.x+(r-.14+i*.016)*sin(d),y,H.z-(r-.14+i*.016)*cos(d))
  }
 }
 for(let i=0;i<missiles.length;i++){
  const p=missiles[i];if(!p.live)continue;
  for(let j=0;j<2;j++)flyingBlade(p.x,groundAt(p.x,p.z)+.84,p.z,p.t*14+j*2.76,p.name==='spin'?1.39:.61,.15)
 }
 for(let i=0;i<splinters.length;i++){
  const p=splinters[i];if(p.time<=0)continue;
  let t=.85-p.time,x=p.x+p.vx*t,y=p.y+2*t-3*t*t,z=p.z+p.vz*t;
  const w=.119*cos(8*t+i),k=sin(10*t+i)*.085;
  air.tri(i%3===0?0xffdf9c:i%3===1?0xe2f1df:0xfff5dc,x,y,z,x+w,y+.125,z+k,x-w,y+.056,z-k);
  air.tri(0xfffbf2,x,y,z,x-w,y+.056,z-k,x-.019,y-.059,z+.055)
 }
 for(let i=0;i<loose.length;i++){
  const g=loose[i];if(g.time<=0)continue;
  const t=C.wind-g.time,r=min(1,t*1.45),s=sin(r*PI/2),c=cos(r*PI/2);
  for(let j=0;j<g.tri.length;j++)for(let k=0;k<3;k++){
   const p=g.p[g.tri[j][k]],u=p[0]*g.size+g.sign*.23*r,v=p[1]*g.size;
   air.v(g.x+u*cos(g.a)+v*s*sin(g.a)+max(0,t-1.5)**2*4,g.y+v*c+.066,g.z+u*sin(g.a)-v*s*cos(g.a),0xffffff)
  }
 }
}
