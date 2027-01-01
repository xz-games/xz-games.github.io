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
  serial:0,lastHit:0,target:0,done:true,anger:false,combo:0,raid:-1,chain:0,route:0,heading:0,
  // About one body in five still carries the shears; the rest of the gang chops
  // with a blade, which keeps scissors a rare and readable threat.
  shear:role==='raider'&&random()<.2};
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
  g.time=C.wind;g.x=a.x;g.y=a.y+a.air;g.z=a.z;g.a=a.a;g.size=a.scale;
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
 // A dead raider sheds a heap of paper. It stays on the ground until the hero
 // walks over and takes it: the kill itself banks nothing.
 if(source===H&&hostile(a)&&why!==4){
  const sc=dropItem(a.x+1.05*cos(a.a),a.z+1.05*sin(a.a),8);
  sc.scrap=C.scrapDrop;sc.manual=true
 }
 if(a===H){stopWalk();lostPack();toast(L('death')[why]);record('death');dirty=true;
  // A thrown blade still in the air has nobody left to cut, and keeping it
  // flying only keeps paying for obstacle tests every frame during the death.
  for(const p of missiles)p.live=false
 }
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
  if(source===H){
   v.trust=max(0,v.trust-1);
   if(!v.blood){
    v.blood=true;S.hate+=4;toast(L('blood'));
    for(let j=0;j<S.camps.length;j++){S.camps[j].grudge=true;S.camps[j].call=v.i}
    for(let j=0;j<2;j++){
     const g=addPerson('raider',v.x+(j?2.2:-2.2),v.z+2.6,v.i,3);g.anger=true;g.raid=-1
    }
   }
  }
 }
 tone(4,dist(a,H))
}
// Transform a world-space blade line into the recipient's own sheet plane.
function localLine(a,x,y,z,X,Y,Z){
 const c=cos(a.a),s=sin(a.a);
 return {x:((x-a.x)*c+(z-a.z)*s)/a.scale,y:(y-a.y-a.air)/a.scale,
  ang:atan2(Y-y,(X-x)*c+(Z-z)*s)}
}
// A whole volley can hit inside one frame. The paper still tears for each cut,
// but the tear only needs to be heard once at this rate.
let tearAt=-9;
function tearSound(){
 if(tick-tearAt<.05)return;
 tearAt=tick;paperSound(true,0)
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
  const kept=halves[sign>0?0:1];
  const [x,y,len]=lineEnds(kept,line);
  if(!Number.isFinite(len)||len<.0001)continue;
  const n=a.log.length+1;
  const cut={n,x,y,len,i,ang:line.ang,keep:sign,join:false,attack:id};
  const scraps=visiblePieces(a,i);
  for(const poly of scraps){
   const old=clipped(poly,cut,-sign);if(old)shard(a,old)
  }
  a.log.push(cut);markCut(a,cut);changed=true;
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
  if(a.alive&&tick>=(a.noteAt??-9)){
   // A blade volley can cut several times inside one second. Every cut still has
   // to be felt, but rebuilding the toast for each of them is wasted work.
   a.noteAt=tick+C.chainHold*.5;
   const lost=a.log.filter(l=>l.attack===id).map(l=>L('parts')[l.i]);
   toast(L('sever')+' · '+lost.join(' / '))
  }
  if(a.legs<2)stopWalk()
 }
 if(a===H||source===H)tearSound();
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
 if(a===H){if(!S.gear)S.gear={armor:0,blade:0};depth+=C.bladeBoost[S.gear.blade]||0}
 if(a===H&&a.sharp<=0)depth*=C.dull;
 if(a===H&&a.sharp>0)a.sharp--;
 if(a.skin===2)depth*=C.wetCut;
 if(raining)depth*=C.rainCut;
 const coat=(seal?C.guard:0)+(b.fold?C.foldGuard:0)+(b.skin===3?C.stiffGuard:0)+(b.ply?C.plyGuard:0)+(b===H?(C.armorGuard[S.gear?S.gear.armor:0]||0):0);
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
// The chain decides which cut comes next. Height and range only veto the
// options that physically cannot land, so a rapid tap never wastes a swing.
function comboMove(a,b,d){
 const fresh=tick-(a.chainAt??-9)<=C.chainHold;
 let n=C.combo[(fresh?a.chain:0)%C.combo.length];
 const high=!!b&&(b.y>a.y+.16||b.air>.2);
 if(n==='draw'&&a.blade!=='sheath')n='point';
 if(n==='up'&&!high)n='chop';
 if(n==='rush'&&(d<=.7||!b))n='chop';
 if(n==='point'&&b&&d<=C.short*.82)n='right';
 if(n==='left'&&a.blade==='left')n='right';
 if(n==='right'&&a.blade==='right')n='left';
 if(a.hands<2&&(n==='draw'||n==='chop'))n='left';
 if(a.legs<2&&(n==='up'||n==='rush'))n='down';
 return n
}
function choose(a,b){
 const d=b?dist(a,b):0;
 if(!a.hands)return 'push';
 // Nothing in reach still swings through the chain, so the blade keeps
 // flowing instead of collapsing into one flat whiff.
 if(a===H)return comboMove(a,b,d);
 if(!b)return 'miss';
 let n=a.blade==='sheath'&&d<=C.nearCut?'draw':
 d<C.short?'push':d>C.reach?'rush':
 b.duck||b.repair||b.legs<2||b.y<a.y-.32?'down':
 b.y>a.y+.33||b.air>.3?'up':
 a.blade==='point'?'point':a.blade==='over'?'chop':
 a.blade==='left'?'right':'left';
 if(a.hands<2&&(n==='draw'||n==='chop')||a.legs<2&&(n==='up'||n==='rush'))return 'miss';
 return n
}
// The shears must point at the line that is really going to be cut. strike()
// picks that line from the move name plus which side of the victim is facing
// the attacker, so the same two inputs drive this pre-aim angle: the blade now
// travels along it during the wind-up instead of swinging out of a neutral pose
// and snapping to a surprise angle on contact.
function aimAngle(a,b,name,dir){
 if(!b)return 0;
 const side=sin(dir-b.a)>=0?1:-1;
 if(name==='sweep'||name==='down'||name==='snip')return .78*side;
 if(name==='chop'||name==='fall')return PI/2;
 if(name==='point')return .09;
 if(name==='up'||name==='draw')return .023;
 if(name==='rush'||name==='charge'||name==='single')return side*.49;
 return side*.17
}

function begin(a,name,b){
 let m=C.moves[name];
 a.move=name;a.duration=a.swing=m[0]*(a===H?1:(C.foeSlow||1));a.serial=++S.seq;a.done=false;
 a.windup=a!==H;a.target=b?b.id:0;a.aim=b?angle(a,b):a.a;
 a.markX=b?b.x:a.x;a.markZ=b?b.z:a.z;a.heading=a.a;a.aimAng=b?aimAngle(a,b,name,a.aim):0;
 if(a===H){a.chain=tick-(a.chainAt??-9)<=C.chainHold?a.chain+1:1;a.chainAt=tick}
 if(name==='grip')grabbed=a;
 if(a!==H)tone(name==='fall'?8:3,dist(a,H));
 else{tone(0,0);paperSound(false,a.duration*.23)}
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
 }else if(d<C.clash+C.reachMargin&&(n==='spin'||abs(wrap(angle(a,b)-a.aim))<C.enemyArc)&&b.air<.57)strike(a,b,n,a.serial)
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
 // The spin takes the whole body round, so the blade sweeps a full circle and
 // catches whoever is standing behind as well as in front.
 if(n==='spin'&&a.legs===2){
  a.a=a.heading+(1-a.swing/a.duration)*TAU;
  const step=min(a.swing,dt)*1.1/a.duration;shift(a,sin(a.heading)*step,-cos(a.heading)*step)
 }
 a.swing=max(0,a.swing-dt);
 if(a.swing<=a.duration*(a===H?C.impact:n==='grip'?0:C.closing))resolve(a);
 if(!a.swing){
  if(n==='spin')a.a=a.heading;
  if(C.moves[n][1])a.blade=C.moves[n][1];
  if(n==='twice'&&a.combo===1){a.combo=0;begin(a,n,byId(a.target))}
  else if(a!==H)a.wait=n==='twice'?.6:n==='throw'?.8:a.role==='boss'?C.bossRecovery:C.recovery
 }
}

// A cut runs through preparation, acceleration, contact and follow-through.
// Only the existing combat clock drives contact. These values are render-only.
const ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)};
const reactions=new WeakMap();
const pose={};
function actionPose(a){
 const player=a===H,live=a.swing>0&&a.duration>0;
 const k=live?1-a.swing/a.duration:0,n=live?a.move:'';
 const snap=player?1-C.impact:1-C.closing;
 const wind=live?ease(k/(snap-.16)):0;
 const swing=live?ease((k-snap+.205)/.41):0;
 const settle=live?ease((k-(player?.73:.91))/(player?.27:.09)):0;
 const push=live?ease((k-snap+.19)/.21)*(1-ease((k-snap-.045)/.33)):0;
 const load=wind*(1-swing),finish=swing*(1-settle);
 const side=n==='right'||n==='draw'||n==='miss'&&a.serial%2===0?-1:1;
 const thrust=n==='point'||n==='push'||n==='rush'||n==='charge';
 const vertical=n==='chop'||n==='up'||n==='down'||n==='fall';
 const power=wind*(1-settle);
 const hit=clamp(1-(tick-(reactions.get(a)??-1))/.27,0,1);
 const kick=sin(PI*sqrt(hit))*hit;
 pose.k=k;pose.n=n;pose.side=side;pose.swing=swing;pose.settle=settle;pose.power=power;
 pose.load=load;pose.finish=finish;pose.push=push;
 pose.twist=(load*.57-finish*.73)*side*(vertical?.42:thrust?.5:1)-kick*.31;
 pose.sway=(load*.075-finish*.145)*side+kick*.095;
 pose.tilt=(load*.14-finish*.175-push*.145)*side+kick*.16;
 pose.cross=-(a.parts[2].attached?1:-1)*(.32*push+.24*finish+.13*load);
 pose.lean=-load*.095+push*(thrust?.31:.18)+finish*.068-kick*.255;
 pose.bend=load*.115+finish*.157+push*(n==='down'?.16:.085)+kick*.1;
 pose.raise=(player?(n==='up'||n==='draw'?.09:n==='chop'?1.83:thrust?.04:.81):1.21)*load+push*.68+finish*(n==='up'?.95:.16)+kick*.24;
 pose.counter=load*.29+push*.67+finish*.5+kick*.32;
 pose.reach=push*(thrust?.43:.24)-load*.12+finish*.19;
 return pose
}
const stroke=Array.from({length:18},()=>({t:-10,id:0}));
let pen=0;
function wakeBlade(a,k,P,x,y,z){
 const node=stroke[pen];
 node.x=x;node.y=y;node.z=z;node.t=tick;node.id=a.serial;
 node.u=P.x;node.v=P.y;node.w=P.z;node.owner=a;
 let b=node;
 for(let n=1;n<stroke.length;n++){
  const q=stroke[(pen+stroke.length-n)%stroke.length];
  if(q.id!==a.serial||q.owner!==a||tick-q.t>.126||q.t>=b.t)break;
  const fade=1-(tick-q.t)/.126;
  const r=(.10+.19*sin(PI*k))*fade;
  // Dark ink on the inside, a narrow gold line and a bright paper cutting edge.
  for(let j=0;j<3;j++){
   const d=j===0?0:j===1?.11:.25,e=j===0?.11:j===1?.25:1;
   const R=r*(1+(b.t-q.t)*5),K=j===0?0xfffdf5:j===1?0xe4b46a:0x426677;
   const A=b.u-b.x,B=b.v-b.y,D=b.w-b.z,U=q.u-q.x,V=q.v-q.y,W=q.w-q.z;
   light.quad(K,b.x+A*d*R,b.y+B*d*R,b.z+D*d*R,q.x+U*d*r,q.y+V*d*r,q.z+W*d*r,
    q.x+U*e*r,q.y+V*e*r,q.z+W*e*r,b.x+A*e*R,b.y+B*e*R,b.z+D*e*R)
  }
  b=q
 }
 pen=(pen+1)%stroke.length
}
function drawKatana(a,P,p,hand,mirror,quiet){
 const hd=mirror?-hand:hand,foe=a!==H;
 const n=p.n,t=p.swing,side=mirror?-p.side:p.side,phase=p.power;
 const sheath=a.blade==='sheath';
 let A=hd*(a.blade==='left'?-1.19:a.blade==='point'?.24:a.blade==='sheath'?.62:1.24);
 let V=a.blade==='over'?1.33:a.blade==='point'?.16:a.blade==='sheath'?-.78:-.28;
 if(n){
  let az=side*(1.79-3.67*t),el=side*(.31-.63*t)+.11;
  if(n==='draw'){az=-1.83+3.6*t;el=-.51+t*1.12}
  if(n==='up'){az=hd*(.65-.99*t);el=-1.13+2.4*t}
  if(n==='chop'||n==='down'){az=hd*(.29-.51*t);el=1.46-2.47*t}
  if(n==='point'||n==='rush'){az=hd*(.94*(1-t)-.22);el=.38-.46*t}
  if(n==='spin'||n==='sweep'){az=hd*(-1.62+3.24*t);el=.06}
  if(n==='push'){az=hd*1.43;el=-.92}
  const c=ease(p.k/.21)*(1-p.settle);
  const mv=C.moves[n],final=mv?mv[1]:0;
  if(final){A+=(hd*(final==='left'?-1.19:final==='point'?.24:1.24)-A)*p.settle;
   V+=((final==='over'?1.33:final==='point'?.16:-.28)-V)*p.settle}
  A+=(az-A)*c;V+=(el-V)*c
 }
 // Enemies swing this blade instead of the shears they used to carry, so the
 // whole swing is rotated onto the pre-aim line that strike() will really cut
 // along: the wind-up already points at the wound, never at empty air.
 const yaw=a.a+(foe?(a.aimAng||0):0)+A,co=cos(yaw),si=sin(yaw);
 const scale=sheath&&n?clamp(p.k*6,0,1)*(n==='miss'?1-ease((p.k-.78)/.22):1):1;
 const length=(.95+.22*phase+.26*p.push)*scale;
 const X=si*cos(V),Y=sin(V),Z=-co*cos(V);
 const x=P.x+X*length,y=P.y+Y*length,z=P.z+Z*length;
 const r=.051,dx=-si*Y*r,dy=cos(V)*r,dz=co*Y*r;
 const m=P.x+X*length*.84+dx*.76,h=P.y+Y*length*.84+dy*.76,l=P.z+Z*length*.84+dz*.76;
 const u=P.x+dx,v=P.y+dy,w=P.z+dz;
 actors.quad(0x36576b,u,v,w,m,h,l,m-dx*.92,h-dy*.92,l-dz*.92,P.x,P.y,P.z);
 actors.quad(0xe5ebe6,P.x,P.y,P.z,m-dx*.92,h-dy*.92,l-dz*.92,m-dx*1.65,h-dy*1.65,l-dz*1.65,P.x-dx,P.y-dy,P.z-dz);
 light.tri(0xffefc8,m,h,l,x,y,z,m-dx*1.65,h-dy*1.65,l-dz*1.65);
 light.quad(0xfff8df,P.x-dx,P.y-dy,P.z-dz,x,y,z,m-dx*1.38,h-dy*1.38,l-dz*1.38,P.x-dx*.65,P.y-dy*.65,P.z-dz*.65);
 actors.quad(0x294350,P.x+dx*.55,P.y+dy*.55,P.z+dz*.55,P.x-dx*.55,P.y-dy*.55,P.z-dz*.55,
 P.x-X*.245-dx*.55,P.y-Y*.245-dy*.55,P.z-Z*.245-dz*.55,P.x-X*.245+dx*.55,P.y-Y*.245+dy*.55,P.z-Z*.245+dz*.55);
 light.quad(0xcda063,P.x+dx*2.3,P.y+dy*2.3,P.z+dz*2.3,P.x-dx*2.3,P.y-dy*2.3,P.z-dz*2.3,P.x+X*.051-dx*2,P.y+Y*.051-dy*2,P.z+Z*.051-dz*2,P.x+X*.051+dx*2,P.y+Y*.051+dy*2,P.z+Z*.051+dz*2);
 if(!mirror&&!quiet&&n&&n!=='push'&&p.k>.18&&p.k<.86)wakeBlade(a,p.k,P,x,y,z)
}
function drawShears(a,P,Q,p,hand){
 // The whole shears frame is turned onto the pre-aim angle, so this weapon is
 // visibly already lined up with the cut before the arms move. Two hands hold
 // one pair of shears; the second handle is just the other fist on the same tool.
 const A=a.a+(a.aimAng||0),w=a.scale,s=sin(A),c=cos(A),two=a.hands===2;
 const x=two?(P.x+Q.x)*.5:P.x,y=two?(P.y+Q.y)*.5:P.y,z=two?(P.z+Q.z)*.5:P.z;
 const cx=x+s*w*.46,cy=y+(.16+.08*p.power)*w,cz=z-c*w*.46;
 for(let i=0;i<(two?2:1);i++){
  const M=i?Q:P,t=i?-hand:hand;
  const X=c*w*.052,Z=s*w*.052;
  actors.quad(0x784d40,M.x+X,M.y,M.z+Z,cx+X,cy,cz+Z,cx-X,cy,cz-Z,M.x-X,M.y,M.z-Z);
  const side=-t*w*(.29+.34*p.load-.25*p.push);
  const tx=cx+c*side+s*w*(.42+.44*p.push),tz=cz+s*side-c*w*(.42+.44*p.push);
  const ty=cy+w*(.39+.25*p.load-.48*p.push);
  actors.tri(0x44505c,cx-X,cy,cz-Z,tx,ty,tz,cx,cy+.03,cz);
  actors.tri(0xc4d1cd,cx+X,cy,cz+Z,tx,ty,tz,cx,cy+.03,cz)
 }
 actors.quad(0xc79758,cx-c*w*.078,cy,cz-s*w*.078,cx,cy+.078*w,cz,cx+c*w*.078,cy,cz+s*w*.078,cx,cy-.078*w,cz)
}

// Ink flashes and torn fibres start on the real cut, in the sheet's coordinates.
const flares=Array.from({length:16},()=>({until:-1}));
let sparkIndex=0;
function markCut(a,l){
 const f=flares[sparkIndex++%flares.length],k=a.scale;
 f.owner=H;f.until=tick+.27;f.yaw=a.a;
 f.length=l.len*k;f.ang=l.ang;
 f.x=a.x+(l.x+cos(l.ang)*l.len*.5)*k*cos(a.a);
 f.y=a.y+a.air+(l.y+sin(l.ang)*l.len*.5)*k;
 f.z=a.z+(l.x+cos(l.ang)*l.len*.5)*k*sin(a.a);
 reactions.set(a,tick)
}
function cutLight(){
 for(const f of flares){
  if(f.until<=tick||f.owner!==H)continue;
  const k=(f.until-tick)/.27,r=1-k*k,d=(.14+f.length*.56)*(.74+r),c=cos(f.yaw),s=sin(f.yaw);
  const U=cos(f.ang)*d,V=sin(f.ang)*d;
  const x=f.x,y=f.y,z=f.z,b=.052*k*k;
  light.quad(0xffebbf,x-c*U,y-V,z-s*U,x-c*sin(f.ang)*b,y+cos(f.ang)*b,z-s*sin(f.ang)*b,
    x+c*U,y+V,z+s*U,x+c*sin(f.ang)*b,y-cos(f.ang)*b,z+s*sin(f.ang)*b);
  for(let j=0;j<12;j++){
   const a=f.ang+j*2.4,h=.32+.4*rnd(j),t=sin(a)*h+.12;
   const X=x+cos(a)*r*h,Y=y+t*r-.26*r*r,Z=z+sin(a*6)*r*.45;
   const R=.027*k;
   light.tri(j%3===0?0x355167:j%2?0xfffbef:0xedbd77,X-R,Y,Z,X+R,Y+R,Z+R,X+k*cos(a)*.127,Y+k*t*.21,Z-R)
  }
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
 cutLight();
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
   const p=g.p[g.tri[j][k]],u=p[0]*g.size+g.sign*.49*r,v=p[1]*g.size;
   air.v(g.x+u*cos(g.a)+v*s*sin(g.a)+max(0,t-1.5)**2*4,g.y+v*c+.066+.24*sin(PI*r),g.z+u*sin(g.a)-v*s*cos(g.a),0xffffff)
  }
 }
}
// Filtered paper rustle, routed through the existing mute/volume bus.
let fibreNoise;
function paperSound(tear,delay){
 if(!sound||!master||!level()||sound.state!=='running'||document.hidden)return;
 if(!fibreNoise){
  fibreNoise=sound.createBuffer(1,Math.ceil(sound.sampleRate*.32),sound.sampleRate);
  const a=fibreNoise.getChannelData(0);
  for(let i=0;i<a.length;i++)a[i]=rnd(i*27)-.5
 }
 const b=sound.createBufferSource(),g=sound.createGain(),f=sound.createBiquadFilter();
 const t=sound.currentTime+delay,d=tear?.103:.204;
 b.buffer=fibreNoise;f.type='bandpass';f.Q.value=tear?.8:1.65;
 f.frequency.setValueAtTime(tear?6700:830,t);
 f.frequency.exponentialRampToValueAtTime(tear?940:3540,t+d*.48);
 f.frequency.exponentialRampToValueAtTime(tear?1800:280,t+d);
 g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(tear?.81:.59,t+(tear?.004:.053));
 g.gain.exponentialRampToValueAtTime(.0001,t+d);
 b.connect(f);f.connect(g);g.connect(master);b.start(t);b.stop(t+d+.014)
}
