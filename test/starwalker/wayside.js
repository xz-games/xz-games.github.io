'use strict';
// Close-range events share a handful of pooled models. None add walls, damage or modal prompts.
let wildEvent=null,foxDash=null;
function buildGlen(s,g,b){
 const lanterns=inkwork.buffer(),grove=[];s.sparks=group(g);
 for(let k of [-1,1]){
  for(let n=0;n<4;n++){
   const x=k*(9+n*4),z=-8+n*9,h=1.35+n*.52;
   grove.push([x,0,z,h,lanternWood,n]);
   solid(s.x+x,s.z+z,.55*h,6.3*h);
   for(let j=0;j<5;j++){
    const a=j*1.78;
    const u=x+cos(a)*h*1.8,w=z+sin(a)*1.8*h;
    tube(b,0x405574,u,4.02*h,w,.02*h,.02*h,2.57*h,4);
    petalArt.bulb(lanterns,u,2.07*h,w,.95*h)
   }
  }
  for(let j=0;j<6;j++){
   const x=k*5,z=j*6;
   petalArt.stand(g,lanterns,x,z);
   solid(s.x+x,s.z+z,.41,2.5)
  }
 }
 greenery.grove(g,grove);
 for(let j=0;j<76;j++){
  const r=7+j%11*1.2,a=j*2.4;
  put(s.sparks,gemGeo,j%3?0xffed9a:0x91ffdc,cos(a)*r,1+j%16*.31,sin(a)*r,.051,.137,.063)
 }
 merge(s.sparks);
 inkwork.surface(g,lanterns,'hearth');hearthArt.medallion(g,3.91,.071)
}
function littleFox(){
 const {g:root,tail,core}=bestiary.foe({type:'spirit',school:3});
 root.visible=false;core.visible=false;root.scale.setScalar(.84);return {root,tail}
}
const wildFox=littleFox(),vineCage=group(scene),bouncer=group(scene),fallingStar=group(scene);
petalArt.cage(vineCage);petalArt.flower(bouncer,2.39);
const lockGem=put(vineCage,gemGeo,glow(plumeBlue),0,2.64,0,.44,.7,.44);
const sprout=group(bouncer);
const shoots=inkwork.buffer();
for(const side of [-1,1])petalArt.leaf(shoots,0,.87,0,side*PI/2,.81,1.48);
inkwork.surface(sprout,shoots,'hearth');
petalArt.falling(fallingStar);
const catchRing=ring(scene,glow(plumeGold),0,0,0,2.65,.039);
catchRing.rotation.x=-PI/2;
const eventGfx=[wildFox.root,vineCage,bouncer,fallingStar,catchRing];
for(const g of eventGfx)g.visible=false;
const wildNames={fox:'解救灵狐',cap:'风蕈弹射',meteor:'接住流星'};
function wildStats(){
 const r=progress.wild||{};
 return '旅途 · 追风 '+(progress.flocks||0)+'　救狐 '+(r.fox||0)+'　弹射 '+(r.cap||0)+'　流星 '+(r.meteor||0)+'　送信 '+(progress.deliveries||0)
}
function toggleWild(){
 progress.quiet=!progress.quiet;if(!skyChase?.lesson)skyChase=null;
 if(!wildEvent?.lesson)wildEvent=null;
 persist();pauseMenu()
}
function chooseWild(){
 if(mapUnsafe()||!P.grounded)return;
 panel('萤茸谷 · 狐火庭','挑一段奇遇练习',
  '被困的灵狐能用法术或刀锋解救。风蕈要踩准时机跳起。看见流星，就跑到环内，在落地前半秒格挡。\n\n'+wildStats(),
  [['离开',resume],...Object.entries(wildNames).map(([id,name])=>[name,()=>{
   clearSkyway();resume();P.a=yaw=PI;pitch=.32;warnTime=bannerTime=0;
   beginWild(id,PI,true)
  }])])
}
function startWild(a){
 // Vary the next encounter according to terrain and journey history. Free play never pauses.
 const k=progress.roadSeed||0;progress.roadSeed=(k+1)%24;
 if(k%4===0||progress.mail)return false;
 const biome=areaAt(P.x,P.z).school;
 const kind=['fox','cap','meteor'][(k-1+biome+Math.floor(k/4))%3];
 return beginWild(kind,a,false)
}
function beginWild(type,a,lesson){
 const distance=lesson?21:P.mounted?49:32;
 for(const side of [0,3.9,-3.9,7,-7]){
  const x=P.x+sin(a)*distance+cos(a)*side,z=P.z-cos(a)*distance+sin(a)*side,y=ground(x,z);
  if(Math.min(x-WEST,EAST-x,z-NORTH,SOUTH-z)<7||!unblocked(x,z,y,2.15))continue;
  if(!lesson&&sites.some(s=>Math.abs(s.x-x)<20&&Math.abs(s.z-z)<20))continue;
  if(Math.abs(ground(x+1,z)-ground(x-1,z))+Math.abs(ground(x,z+1)-ground(x,z-1))>1.65)continue;
  if(nearBlocks.some(c=>{
   const t=clamp(((c.x-P.x)*(x-P.x)+(c.z-P.z)*(z-P.z))/(distance*distance+side*side),.1,1);
   return (c.x-mix(P.x,x,t))**2+(c.z-mix(P.z,z,t))**2<(c.r+.53)**2
  }))continue;
  const age=type==='meteor'?(lesson?4.2:P.mounted?2.39:3.49):lesson?26:15;
  wildEvent={type,x,y,z,a,lesson,left:age,duration:age,hits:0,seal:(areaAt(x,z).school+(progress.wild?.fox||0))%4};
  if(type==='meteor')beep(970,.5,'triangle',460);
  return true
 }
 return false
}
function wildHint(){
 const w=wildEvent;if(!w)return '';
 const n=Math.round(flat(P,w))+' 米';
 if(w.type==='fox')return '困住的灵狐 · '+spells[w.seal].name+' 或近战两次 · '+n;
 if(w.type==='cap')return flat(P,w)<5.6?'现在跳！':'跑向风蕈，在上面跳起 · '+n;
 return '流星 '+w.left.toFixed(1)+' 秒 · '+(flat(P,w)>4?'进金环 '+n:w.left<.56?'格挡接住！':'准备格挡')
}
function wildWin(){
 const w=wildEvent;wildEvent=null;skyMiles=-49;
 const log=progress.wild??={};log[w.type]=(log[w.type]||0)+1;
 const unlock=w.type==='fox'&&log.fox===1;
 if(w.lesson&&w.type==='fox'&&!finished(foxGlen))finish(foxGlen);
 if(w.type==='meteor'){P.hp=Math.min(maxhp(),P.hp+30);P.st=maxmp();P.counter=10}
 if(w.type==='fox'){P.hp=Math.min(maxhp(),P.hp+15);P.wind=Math.max(P.wind,14)}
 burst(point(w),plumeGold);pulse(w,0xb6ffee,3.8,.39);
 say(unlock?'学会狐火 · 第三刀命中时召来灵狐':w.type==='fox'?'灵狐致谢 · 治疗与疾行':w.type==='cap'?'风蕈 · 可接滑翔或坠星斩':'接住流星 · 回血、回魔和强化',2);
 persist();beep(422,.43,'sine',1310)
}
function freeFox(melee){
 const w=wildEvent;
 if(w?.type!=='fox'||flat(P,w)>(melee?3.6:23)||Math.abs(P.y-w.y)>(melee?3:11)||Math.abs(delta(yaw,heading(P,w)))>.85&&flat(P,w)>3)return false;
 if(!melee){
  if(school!==w.seal){tell('封印需要 '+spells[w.seal].name,1);P.cool=.24;return true}
  if(P.st<spells[school].cost){tell('魔力不足 · 靠近连斩两次');return true}
  P.st-=spells[school].cost;P.cast=.32;P.cool=.39;
  arc(point(P),point(w),allColors[school])
 }else{
  if(++w.hits<2){burst(point(w),0xff9e71);tell('再斩一次',.76);return true}
 }
 warnTime=0;foxDash={from:{...w},to:{x:w.x+sin(w.a)*9,y:w.y,z:w.z-cos(w.a)*9},time:clock,span:.94};
 wildWin();return true
}
function foxStrike(e){
 if(!progress.wild?.fox||P.foxCd>0)return;
 const dst=nearest(active,o=>visible(o)&&o!==e&&flat(o,e)<10,e)||e;
 if(!visible(dst))return;
 foxDash={from:{x:P.x,y:P.y,z:P.z},to:dst,time:clock,span:.46};
 P.foxCd=5.7;P.st=Math.min(maxmp(),P.st+19);
 arc(point(P),point(dst),0xff9045);strike(dst,27*might(),true);burst(point(dst),0xffdd9e)
}
function catchStar(){
 const w=wildEvent;
 if(w.left<.56&&flat(P,w)<=4&&Math.abs(P.y-w.y)<4)wildWin()
}
function hopWild(){
 const w=wildEvent;
 if(w?.type!=='cap'||!P.grounded||flat(P,w)>5.6||Math.abs(P.y-w.y)>3)return false;
 releaseRide();P.a=P.drift=w.a;P.vy=22;P.jet=1.12;P.surf=2.84;P.jumps=1;P.grounded=false;P.folds=0;
 wildWin();return true
}
function wildTick(dt){
 const w=wildEvent;w.left-=dt;
 if(w.left<=0||flat(P,w)>74){
  if(w.type==='meteor'&&flat(P,w)<50)burst(point(w),plumeGold);
  wildEvent=null;skyMiles=-18
 }
}
function drawWild(){
 for(const g of eventGfx)g.visible=false;
 const f=wildFox.root,w=wildEvent;
 if(foxDash){
  const k=(clock-foxDash.time)/foxDash.span;
  if(k>1)foxDash=null;
  else{
   const a=foxDash.from,b=foxDash.to;
   f.visible=true;f.rotation.y=-heading(a,b);
   f.position.set(mix(a.x,b.x,k),mix(a.y,b.y,k)+1.75*sin(PI*k),mix(a.z,b.z,k))
  }
 }
 if(!w||rally||flight)return;
 if(w.type==='fox'){
  f.visible=vineCage.visible=true;
  vineCage.position.set(w.x,w.y,w.z);lockGem.material=glow(allColors[w.seal]);lockGem.rotation.y=clock*2;
  vineCage.scale.y=w.hits ? .71 : 1;
  f.position.set(w.x,w.y+.047*cos(clock*5),w.z);
  f.rotation.y=-heading(w,P);wildFox.tail.rotation.y=sin(clock*5)*.6
 }else if(w.type==='cap'){
  bouncer.visible=true;bouncer.position.set(w.x,w.y,w.z);bouncer.rotation.y=-w.a;
  sprout.position.y=.37*cos(clock*5)
 }else{
  catchRing.visible=fallingStar.visible=true;
  catchRing.position.set(w.x,w.y+.26,w.z);catchRing.scale.setScalar(3.85);
  catchRing.material=glow(w.left<=.56?plumeBlue:plumeGold);
  const n=w.left/w.duration;
  fallingStar.position.set(w.x+cos(w.a)*9*n,w.y+.8+10*n+n*n*6,w.z+sin(w.a)*9*n);
  fallingStar.rotation.set(.55*sin(w.a),clock*2,-.55*cos(w.a),'ZXY')
 }
}
