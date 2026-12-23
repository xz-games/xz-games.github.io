'use strict';
// One flock follows actual movement. No pre-placed checkpoints or scripted route.
const plumeBlue=0x68fff4,plumeGold=0xffcc4c;
function buildEyrie(s,g){levitate.build(s,g)}
function rayModel(){
 return mantles.ray(group(scene))
}
function featherModel(c){
 const g=group(scene),b=group(g),art=inkwork.buffer();
 mantles.quill(art,c===plumeBlue,(v,x,y,z)=>v.push(x,y,z),1.34);
 inkwork.surface(b,art,'companions');b.rotation.z=-.39;
 const guide=put(g,gemGeo,glow(c),0,-.92,0,.19,.21,.19);
 g.visible=false;return {g,b,guide}
}
const cloudRay=rayModel(),windPlumes=[featherModel(plumeBlue),featherModel(plumeGold)];
let skyChase=null,soaring=null,skyMiles=0,lastSky=null;
function clearSkyway(){
 wildEvent=foxDash=null;skyChase=soaring=lastSky=null;skyMiles=0;
 cloudRay.root.visible=false;for(const f of windPlumes)f.g.visible=false
}
function startRayLesson(){
 if(mapUnsafe()||!P.grounded)return;
 clearSkyway();P.a=yaw=0;pitch=.19;
 skyChase={lesson:true,n:0,points:[],rich:0};
 nextPlumes(0);
 say('向北追游鳐 · 青羽疾行，跃取金羽可治疗',2.25)
}
function nextPlumes(a){
 const q=skyChase,dist=q.lesson?30:P.mounted?52:34;
 const dir=(q.lesson||q.n===0?0:(q.n%2?1:-1)*((progress.flocks||0)%2?1:-1));
 const side=dir||((q.n+(progress.flocks||0))%2?-1:1);
 q.a=a;q.points=[];q.age=0;q.time=7;q.x=P.x;q.z=P.z;
 for(let j=0;j<2;j++){
  const bias=j?-side*(q.lesson?6:5.3):dir*4.3;
  for(const offset of [0,-side*2.6,side*2.6,-side*5.5,side*5.5,-side*9,side*9,-side*13,side*13]){
   const x=P.x+sin(a)*dist+cos(a)*(bias+offset),z=P.z-cos(a)*dist+sin(a)*(bias+offset),y=ground(x,z);
   if(x<WEST+2||x>EAST-2||z<NORTH+2||z>SOUTH-2||!unblocked(x,z,y,1.2))continue;
   if(q.points.some(p=>flat(p,{x,z})<5.6))continue;
   // Reject a target whose direct approach is blocked by a trunk, pillar or boulder.
   if(nearBlocks.some(b=>{
    const dx=x-P.x,dz=z-P.z;
    const u=clamp(((b.x-P.x)*dx+(b.z-P.z)*dz)/(dx*dx+dz*dz),0,1);
    return u>.03&&(b.x-P.x-u*dx)**2+(b.z-P.z-u*dz)**2<(b.r+(P.mounted?.7:.49))**2
   }))continue;
   q.points.push({x,y:y+(j?3.45:1.24),z,j});break
  }
 }
 if(!q.points.length){skyChase=null;skyMiles=-15}
}
function skyStep(dt){
 if(spar||returnGame||soaring||race||linkTrial||duel||tether||P.diving||puzzle||escortNear()){
  wildEvent=null;skyChase=lastSky=null;skyMiles=0;return
 }
 if(!lastSky){lastSky={x:P.x,z:P.z};return}
 const dx=P.x-lastSky.x,dz=P.z-lastSky.z,d=Math.hypot(dx,dz);
 lastSky.x=P.x;lastSky.z=P.z;
 if(d>1.1){wildEvent=skyChase=null;skyMiles=0;return}
 if(wildEvent){wildTick(dt);return}
 if(progress.quiet&&!skyChase?.lesson)return;
 const q=skyChase;
 if(!q){
  if(d>.01&&P.grounded&&moveVec().len>.18)skyMiles+=d;
  if(skyMiles>=(P.mounted?90:47)&&d>.01){
   skyMiles=0;
   const a=Math.atan2(dx,-dz),x=P.x+sin(a)*42,z=P.z-cos(a)*42;
   if(active.some(e=>visible(e)&&(flat(P,e)<30||flat({x,z},e)<25))||localSite()||flat(P,villages[0])<30){skyMiles=28;return}
   if(!startWild(a)){skyChase={n:0,points:[],rich:0};nextPlumes(a)}
  }
  return
 }
 q.age+=dt;q.time-=dt;
 if(q.time<0||q.points.every(p=>flat(P,p)>73)){
  if(q.lesson)say('返回游鳐驿可再试',1.28);
  skyChase=null;return
 }
 for(const p of q.points){
  const h=P.y+1+(P.mounted?.78:0)-p.y;
  if(flat(P,p)>3.15||h>2.5||h< -1.95||p.j&&P.grounded)continue;
  q.n++;q.rich+=p.j;
  if(p.j)P.hp=Math.min(maxhp(),P.hp+12);
  else{P.wind=Math.max(P.wind,4.5);P.st=Math.min(maxmp(),P.st+16);if(P.mounted)P.gallop=1.04}
  const c=p.j?plumeGold:plumeBlue;
  pulse(p,c,2.5,.34);burst(p,c);beep(411+q.n*141,.29,'sine',711+q.n*133);
  if(q.n===3){
   skyChase=null;skyMiles=-40;
   progress.flocks=(progress.flocks||0)+1;
   if(q.lesson&&!finished(eyrie))finish(eyrie);
   progress.lifts=Math.min(finished(eyrie)?2:1,progress.lifts+1);bannerTime=0;
   if(q.rich===3)P.hp=Math.min(maxhp(),P.hp+24);
   persist();say((q.lesson?'游鳐驿 · 可存两次':q.rich===3?'金羽满贯 · 额外治疗':'乘岚 ×'+progress.lifts)+'　跳起后'+(touch?'点互动':'按 E')+'驾鳐',3);
  }else{
   const m=moveVec();nextPlumes(q.lesson?0:m.len>.1?Math.atan2(m.x,-m.z):q.a)
  }
  return
 }
}
function mountRay(){
 if(!progress.lifts||P.grounded||P.snared||P.attack||tether||soaring||escortNear())return;
 const m=moveVec();
 progress.lifts--;skyChase=null;skyMiles=0;lastSky=null;releaseRide();settleWings();
 P.guard=false;P.roll=P.cast=0;chargeTime=0;
 P.a=m.len>.12?Math.atan2(m.x,-m.z):yaw;P.vy=12;
 soaring={left:3.8,bank:0};pulse(P,plumeBlue,3.5,.4);beep(184,.73,'triangle',888);persist()
}
function landRay(){
 if(!soaring)return;
 soaring=null;P.vy=5.2;P.surf=1.23;P.jumps=1;P.folds=0;
 pulse(P,plumeBlue,2.1,.33)
}
function rayRide(dt){
 const q=soaring,m=moveVec();
 const turn=m.len>.15?delta(P.a,Math.atan2(m.x,-m.z)):0;
 P.a+=clamp(turn,-2.66*dt,2.66*dt);q.bank=mix(q.bank,clamp(turn,-1,1),dt*6);
 const dx=sin(P.a),dz=-cos(P.a),x=P.x,z=P.z;
 const floor=ground(x,z),target=ground(x+dx*8,z+dz*8)+9;
 P.vy=mix(P.vy,clamp((target-P.y)*2.54,-19,25),dt*8);
 P.y=Math.max(floor+.5,P.y+P.vy*dt);
 walkTo(P,dx*dt*46,dz*dt*46,.38);
 P.y=Math.max(P.y,ground(P.x,P.z)+.4);
 petalsTick(dt);
 if((q.left-=dt)<=0||flat({x,z},P)<dt*7)landRay()
}
function skyHint(e){
 if(soaring)return '乘岚 '+soaring.left.toFixed(1)+' 秒 · '+e+' 松开 · '+(touch?'近战':'F')+' 俯冲';
 if(skyChase)return '追风 '+skyChase.n+'/3 · 青羽疾行，跳接金羽回血';
 if(progress.lifts&&!P.grounded&&!readyBell())return e+' · 乘岚飞行';
 return ''
}
function drawSkyway(){
 const {root,tail,wings}=cloudRay,q=skyChase;
 root.visible=!!(soaring||q)&&!race&&!flight&&!rally;
 for(const f of windPlumes)f.g.visible=false;
 if(!root.visible)return;
 const beat=clock*(soaring?5:6);
 root.scale.setScalar(soaring?1:.83);
 if(soaring){
  root.position.set(P.x,P.y-.31,P.z);root.rotation.set(0,-P.a,-soaring.bank*.31,'YXZ')
 }else{
  const p=q.points[0],t=clamp(q.age/(P.mounted?.95:1.54),0,1),x=mix(q.x,p.x,.39+.61*t),z=mix(q.z,p.z,.39+.61*t);
  root.position.set(x+cos(q.a)*3,ground(x,z)+5.8+.58*sin(beat*.46),z+sin(q.a)*3);
  root.rotation.set(.063*cos(beat),-q.a,.17*sin(beat*.66),'YXZ');
  for(const p of q.points){
   const {g,b,guide}=windPlumes[p.j];g.visible=true;
   g.position.set(p.x,p.y+.14*sin(beat+p.j),p.z);g.rotation.y=-q.a;b.rotation.y=.53*sin(beat);guide.position.y=p.j?-1.49:-.94
  }
 }
 for(const {wing,k}of wings)wing.rotation.z=k*(.27*sin(beat)+.096);
 tail.rotation.y=.38*cos(beat-.9)
}
