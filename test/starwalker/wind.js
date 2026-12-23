'use strict';
// An airborne dodge catches a gust. The same thrust powers slaloms at the mills.
let flight=null;
const windRecord=s=>progress.windScores?.[s.id]||0;
const turbines=()=>mills.filter(finished).length;
const airLimit=()=>1+Number(turbines()===3);
const dodgeButton=document.querySelector('#touch [data-key="ShiftLeft"]');
function settleWings(){
 P.jet=P.surf=P.folds=P.drift=0;
}
function windBurst(){
 if(P.jet>0||P.folds>=(flight?1:airLimit()))return;
 const cost=flight?0:10-2*Math.min(2,turbines());
 if(P.st<cost){tell('魔力不足，落地后再试',.72);return}
 const m=moveVec();
 P.folds++;P.jet=.345;P.surf=1.12;
 P.drift=flight?PI:m.len>.12?Math.atan2(m.x,-m.z):yaw;
 P.a=P.drift;P.snared=0;P.attack=P.cast=P.roll=0;P.guard=false;
 P.inv=Math.max(.23,P.inv);P.dodge=.43;P.st-=cost;P.recover=.33;
 P.vy=flight?11.9:Math.max(10.5,P.vy);
 clearCut();beep(350,.28,'triangle',1020);
 const plume=ring(scene,glow(0xffffb0),P.x,P.y+1,P.z,.1,.024);
 plume.rotation.y=-P.a;fx(plume,.29,k=>plume.scale.setScalar(.4+2.5*k));
 for(const side of [-1,1]){
  const b=put(scene,gemGeo,glow(side===1?0xffe795:0x86fff2),P.x,P.y+1,P.z,.048,.06,1);
  b.rotation.y=-P.a;
  fx(b,.33,k=>{
   b.position.set(P.x+side*1.62*cos(b.rotation.y)+sin(b.rotation.y)*2,P.y+1.61-.89*k,P.z-side*1.62*sin(b.rotation.y)+cos(b.rotation.y)*2);
   b.scale.z=4.4*sin(PI*k)
  })
 }
}
function startFlight(s){
 if(race||linkTrial||flight||!P.grounded)return;
 clearBloom();stopSaw();forgetThread();clearOwl();settleWings();clearCut();
 Object.assign(P,{x:s.x,z:s.z,y:s.y,a:PI,jumps:2,vy:15.5,grounded:false,roll:0,attack:0,cast:0,snared:0,guard:false});
 flight={s,n:0,score:0,bank:0};pitch=.09;yaw=PI;warnTime=bannerTime=0;
 pulse(s,0xffe084,3,.38);beep(330,.52,'triangle',780)
}
function endFlight(reason){
 const {s,score}=flight;flight=null;settleWings();P.vy=0;
 if(reason){
  Object.assign(P,{x:s.x,y:s.y,z:s.z,jumps:0,grounded:true});
  yaw=P.a=PI;pitch=.16;
  tell(reason+' · '+(touch?'点互动':'按 E')+' 重试',1.85);return
 }
 const known=finished(s),best=windRecord(s);
 (progress.windScores??={})[s.id]=Math.max(score,best);
 tell('穿环精度 '+score+' / '+s.gates.length*100+(score>best?' · 个人新高':' · 最佳 '+best),3);
 if(known)persist();
 finish(s);
 say(known?'再度穿过 '+s.name:turbines()===3?'三翼齐鸣 · 每次腾空可掠风两次':'风轮复苏 · 掠风消耗 −2',3);
 P.surf=.9;P.inv=.6
}
function flightStep(dt){
 const {s,n}=flight,p=s.gates[n];
 yaw=P.a=PI;pitch=.08;
 const axis=clamp(+keys.has('KeyA')-keys.has('KeyD')-(sticky.x||0),-1,1);
 flight.bank=mix(flight.bank,axis,Math.min(dt*9,1));
 const u=P.jet?29:18;
 const remain=clamp((p.z-P.z)/(dt*u),0,1),beforeX=P.x,beforeY=P.y;
 walkTo(P,axis*dt*14,dt*u,.33);
 P.vy=Math.max(-2.43,P.vy-26*dt);P.y+=P.vy*dt;
 if(p.z-P.z>0&&p.z-P.z<1.1&&remain===1&&Math.abs(P.x-p.x)>p.r-.03){endFlight('擦过了支柱');return}
 if(P.y<=ground(P.x,P.z)){endFlight('失去升力');return}
 if(P.z<p.z)return;
 const dx=mix(beforeX,P.x,remain)-p.x,dy=mix(beforeY,P.y,remain)+1-p.y;
 if(dx*dx+dy*dy>p.r*p.r){endFlight(Math.abs(dx)>Math.abs(dy)?'偏出风环':dy>0?'飞得太高':'飞得太低');return}
 flight.score+=Math.round(100*clamp(1-(Math.hypot(dx,dy)-.55)/p.r,0,1));
 P.folds=0;P.jet=0;burst(p,0xffd16a);beep(533+94*n,.19,'sine',834+80*n);
 if(++flight.n===s.gates.length)endFlight()
}
function windHud(){
 const air=!P.grounded,empty=flight?.n===0||P.folds>=(flight?1:airLimit());
 $('hud').classList.toggle('flying',!!flight);dodgeButton.classList.toggle('windReady',!!flight&&!empty);
 if(flight)document.querySelector('#touch [data-key="KeyE"]').textContent='退出';
 dodgeButton.textContent=P.mounted&&P.grounded?'疾驰':air?(empty?'滑翔':'掠风'):'闪避';
 dodgeButton.style.opacity=air&&empty?'.56':'';
 if(flight){
  const ready=flight.n===0?'先穿过第一环':empty?'瞄准下一个环':touch?'点掠风抬升':'Shift 抬升';
  const offset=flight.s.gates[flight.n].x-P.x;
  const steer=Math.abs(offset)<1.8?'正对风环':offset>0?'← 向左':'向右 →';
  return (flight.n?steer:touch?'摇杆左右':'A / D 左右')+' · '+ready+(touch?'':' · E 退出');
 }
 if(air&&P.folds<airLimit()&&!focus)return (touch?'点掠风':'Shift 掠风')+' · 空中加速抬升 × '+(airLimit()-P.folds);
 return ''
}
function buildMill(s,g,b){
 const roof=0x176576,wood=0x7f3822,ochre=0xe3872b,plaster=0xffdfaa;
 const i=mills.indexOf(s),side=i===1?-1:1;
 const cx=12*side,cz=11;
 const post=group(b,cx,0,cz);
 const beams=group(b,cx,3.15,cz);
 for(let i=0;i<10;i++){
  // Alternating canvas panels.
  box(beams,i%2?0xf7bf55:0xc44528,2.13-i*.47,.42,-3.88,.475,.14,1.72).rotation.x=-.32
 }
 box(beams,wood,0,-1.77,-3.45,1.78,3.3,.26);
 for(const k of [-1,1])box(beams,wood,k*2.1,-1.67,-4.44,.16,3.1,.16);
 shade(g,cx,.038,cz,4.9,4.44);
 const shadow=shade(g,cx+1.8,.049,cz-3.6,3.04,6.36);
 shadow.rotation.z=.47;
 solid(s.x+cx,s.z+cz,3.65,21);
 tube(post,plaster,0,7.25,0,3.7,2.35,14.7,12);
 for(let j=0;j<12;j++){
  const a=j*PI/6,h=3.44;
  const bay=group(post,0,0,0);bay.rotation.y=a;
  box(bay,wood,0,6.9,3.11,.21,14,.22).rotation.x=-.09;
  if(j%2===0){
   box(bay,roof,0,h,3.34,.94,1.63,.24);
   box(bay,gold,0,h,3.48,.08,1.51,.08);
   box(bay,gold,0,h,3.48,.87,.08,.08)
  }
 }
 for(const h of [.57,6.6,13.6,14.4])tube(post,wood,0,h,0,4-h*.091,4-h*.091,.41,12);
 tube(post,roof,0,16.75,0,3.72,.23,4.7,12);tube(post,ochre,0,19.5,0,.68,.03,1.7,8);
 const sails=group(g,cx,12.45,cz-4.16);s.rotor=sails;
 for(let n=0;n<4;n++){
  let r=group(sails);r.rotation.z=PI*n/2;
  box(r,wood,0,4.81,0,.26,9.48,.26);
  box(r,plaster,1.13,6.26,0,2,6.12,.13);
  for(let j=0;j<6;j++)box(r,j===4?ochre:wood,1.08,3.25+1.19*j,-.09,2.34,j===4?.68:.105,.09);
  box(r,roof,1.06,9,-.09,2.04,.42,.1)
 }
 stone(sails,wood,0,0,0,1.17,1.17,.7);stone(sails,gold,0,0,-.53,.67,.67,.34);merge(sails);
 tube(b,roof,0,.045,0,3.43,3.18,.21,16);
 ring(b,plaster,0,.19,0,2.8,.026).rotation.x=-PI/2;
 for(const k of [-1,1]){
  const a=k*.7;box(b,gold,k*.55,.19,-.1,.24,.08,1.91).rotation.y=-a;
  tube(b,wood,k*4,1.4,1,.27,.19,3,6);put(b,gemGeo,plaster,k*4,3.36,1,.4,.84,.4);
  solid(s.x+k*4,s.z+1,.26,3)
 }
 for(const k of [-1,1])solid(s.x+cx+k*2.1,s.z+cz-4.44,.15,3.3);
 s.circles=s.gates.map(p=>{
  const x=p.x-s.x,z=p.z-s.z;
  const track=ring(g,glow(0xffb352),x,p.lift,z,p.r,.038);
  for(const sign of [-1,1]){
   const X=x+(p.r+.32)*sign;
   tube(b,wood,X,p.lift/2,z,.19,.12,p.lift+.4,6);
   put(b,gemGeo,roof,X,p.lift+.62,z,.34,.83,.34);
   box(b,ochre,X+sign*.48,p.lift-.45,z,.91,1.78,.09);
   solid(s.x+X,s.z+z,.19,p.lift+.8)
  }
  return track
 });
}
function spinMill(s,t,done){
 s.rotor.rotation.z=t*(done?.91:.41);
 const next=flight?.s===s?flight.n:0;
 for(let i=0;i<s.circles.length;i++){
  const g=s.circles[i];
  g.visible=i>=next;
  if(g.visible)g.material=glow(i===next?0x82fffb:0xffb352)
 }
}
