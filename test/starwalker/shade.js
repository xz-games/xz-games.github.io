'use strict';
let duel=null;
const poolTint=new T.Color(0x758fa1);
function shadeLight(p,t){
 const w=clamp((p.x-1780)/129,0,1);
 if(!w)return;
 scene.fog.color.lerp(poolTint,w*.72);scene.background.copy(scene.fog.color);
 sky.material.uniforms.grove.value=.64*w;
 cloudmesh.material.color.lerp(poolTint,w*.42);
 sun.color.r*=1-.23*w;sun.intensity*=1-.16*w
}
function buildDojo(s,g,b){
 for(let i=0;i<3;i++){
  const x=-30+i*7,h=8+i*1.61;
  for(let k of [-1,1]){
   const z=k*5.4;
   tube(b,0xb13e35,x,h*.46,z,.52,.355,h*.99,8);
   tube(b,0x272343,x,.88,z,.65,.61,2.03,8);
   tube(b,gold,x,1.86,z,.69,.68,.21,8);
   solid(s.x+x,s.z+z,.62,h);
   box(b,0x712754,x,h-2.78,z*.73,.12,2.56,1.78);
   put(b,gemGeo,ivory,x,h-2.64,z*.73,.21,.88,.58)
  }
  box(b,0x932542,x,h-1.52,0,.61,.46,13.78);
  box(b,0x1d2b51,x,h-.31,0,1.33,.91,16.69);
  box(b,0xf5a65f,x,h-.84,0,1.18,.22,15.88);
  put(b,gemGeo,0xff7c48,x,h+.81,0,.57,1.36,.71)
 }
 for(let n=0;n<16;n++){
  const a=n*TAU/16,x=24*cos(a),z=24*sin(a);
  if(Math.abs(z)<6)continue;
  tube(b,slate,x,1,z,.49,.44,2.5,6);
  box(b,0xffd367,x,2.64,z,.85,.98,.85);
  tube(b,0x26325e,x,3.34,z,1.11,.1,.63,4);
  solid(s.x+x,s.z+z,.49,3.53)
 }
 for(let r of [3.1,17.8])ring(b,r<4?0xf8ebae:0xa0ffca,0,.05,0,r,.077/r).rotation.x=-PI/2;
 for(let n=0;n<8;n++){
  const a=n*TAU/8;
  put(b,gemGeo,s.area.roof,sin(a)*15.75,.029,cos(a)*15.75,.58,.057,1.92).rotation.y=a
 }
}
function shadowActor(copy){
 const a=walker(),glimmer=basic(copy?0x85ffed:0xff6274);
 const shadow=new T.MeshBasicMaterial({map:inkwork.maps.traveller,vertexColors:true,side:T.DoubleSide,color:copy?0x6feaff:0x9062bf});
 a.g.traverse(o=>{
  if(o.isMesh)o.material=o===a.focusGem||o.geometry===gemGeo?glimmer:shadow
 });
 for(const d of [-1,1]){
  put(a.g,gemGeo,glimmer,d*.44,1.64,.05,.109,.25,.1);
  link(a.g,glimmer,[d*.23,1.92,0],[d*.61,2.28,.05],.08,.012)
 }
 const band=ring(a.g,glimmer,0,1.41,.33,.66,.035);
 a.g.scale.setScalar(copy?1:1.42);
 return {...a,glimmer,band}
}
let phantom=null;
const trialCount=()=>veils.filter(finished).length;
function mimic(){return thread?.mimic>0&&!thread.site}
function newMimic(){
 if(!progress.mimic||thread.site)return;
 if(!phantom)phantom=shadowActor(true);
 thread.mimic=2+trialCount();thread.dir=P.a;thread.trick=3.8;
 say('幻身 · 引开敌人',1.22)
}
function mimicDraw(){
 if(!phantom)return;
 phantom.g.visible=!!mimic()&&(flat(P,thread)>.91||Math.abs(P.y-thread.y)>1.98);
 if(!phantom.g.visible)return;
 phantom.g.position.set(thread.x,thread.y,thread.z);
 phantom.g.rotation.y=-thread.dir;
 phantom.glimmer.color.setHex(thread.trick>0?0x92fff0:0x709dc2);
 phantom.pose(clock,0,0,0,thread.trick>0,0,1)
}
function lureFor(e){
 if(mimic()&&thread.trick>0&&(e.r<=1||e.type==='shade')&&flat(e,thread)<23&&Math.abs(e.y-thread.y)<4.5)return thread;
 return P
}
function hitMimic(e){
 if(!mimic())return;
 thread.mimic--;pulse(thread,echoColor,2.44,.31);
 if(e?.type==='shade'&&visible(e)){
  e.exposed=3.6;e.phase='rest';e.timer=1.34;
  arc(point(thread),point(e),echoColor);strike(e,28*might());say('诱敌成功 · 幻甲破碎',1.13)
 }
 if(!thread.mimic)burst(point(thread),echoColor)
}
function beginDuel(s){
 if(duel)return;
 if(!P.grounded){tell('落地后再挑战');return}
 panel('重影竹海',s.name,'回线会在脚下留下一个能承受攻击的幻身。按 X 或点回线，马上向侧面闪开。\n\n让对方的星镖打中幻身，趁幻甲破碎时施法，或再次回线穿过对手。离开三十五米即可中止对练。',[['唤醒对手',()=>{
  releaseRide();forgetThread();P.echoCd=0;progress.mimic=true;duel=s;tracked=s;
  const e=foes.find(e=>e.site===s);resetEnemy(e);e.timer=.66;e.dir=heading(e,P);
  P.hp=maxhp();P.st=maxmp();P.a=yaw=heading(P,e);pitch=.23;warnTime=0;
  refresh();persist();resume();say(touch?'点回线，横移让幻身受击':'按 X 留下幻身，然后侧移',2.7)
 }],['离开',resume]])
}
function duelTick(dt){
 if(thread?.trick>0)thread.trick-=dt;
 if(!duel)return;
 if(finished(duel)||flat(P,duel)>35){
  if(!finished(duel))say('已退出对练，随时可以再来',1.6);
  for(let i=shots.length-1;i>=0;i--)if(shots[i].owner?.site===duel){
   scene.remove(shots[i].g);shots.splice(i,1)
  }
  duel=null;refresh()
 }
}
function shadeActorDraw(e){
 const {g,glimmer,pose,band}=e.art;
 g.position.set(e.x,e.y,e.z);g.rotation.y=-e.dir;
 glimmer.color.setHex(e.flash>0?0xffffff:e.exposed>0?0x82ffdf:allColors[e.school]);
 band.visible=e.exposed<=0;
 pose(clock,e.phase==='stride'?.97:0,0,e.phase==='aim'?.34+.11*sin(clock*8):0,e.exposed<=0,0,1)
}
function shadeStep(e,d,dt){
 const target=lureFor(e);
 e.exposed=Math.max(0,e.exposed-dt);
 if(e.phase==='aim'){
  if(e.timer>0)return;
  const v=15+e.site.rank*2;
  const spread=e.turn%2===0?0:e.site.rank;
  for(let j=-spread;j<=spread;j++)
   missile(point(e),e.dir+j*.162,e.slope*v,v,48,allColors[e.school],4,11+e.site.rank*3,e);
  e.turn++;e.phase='rest';e.timer=.84-e.site.rank*.08;beep(400,.17,'triangle',90);return
 }
 e.dir=heading(e,target);
 if(e.timer>0&&e.phase!=='stride')return;
 if(e.phase==='rest'&&e.root<=0){
  e.phase='stride';e.timer=.55;const a=e.turn*2.29;
  e.moveX=(e.site.x+cos(a)*14-e.x)/.55;e.moveZ=(e.site.z+sin(a)*14-e.z)/.55
 }
 if(e.phase==='stride'){
  if(e.timer>0){
   if(e.root<=0)walkTo(e,e.moveX*dt,e.moveZ*dt,.67);
   e.y=ground(e.x,e.z);return
  }
 }
 e.phase='aim';e.timer=.83-.077*e.site.rank;e.skill='星镖';e.slope=(target.y-e.y)/Math.max(1,d)
}
