'use strict';
// 视角：默认第一人称（看不到角色正面），按 P 或点右上角眼睛按钮切回第三人称。
// 只存本地偏好，不写进冒险存档，老存档不受影响。
const viewKey='starwalker:view:1';
let fpView=true;
try{fpView=localStorage.getItem(viewKey)!=='tp'}catch{}
function setView(on,save=true){
 fpView=!!on;
 // 第三人称的 pitch 是“相机抬高多少”，第一人称是“往下看多少”，切换时给个合适的起始角
 if(fpView&&pitch>.2)pitch=.1;
 if(!fpView&&pitch<0)pitch=.29;
 document.body.classList.toggle('firstperson',fpView);
 if(save)try{localStorage.setItem(viewKey,fpView?'fp':'tp')}catch{}
 const b=document.getElementById('view');
 if(b){b.classList.toggle('on',fpView);b.title=fpView?'第一人称（P 切换）':'第三人称（P 切换）'}
}
function toggleView(){setView(!fpView);if(mode==='play')say(fpView?'第一人称':'第三人称',.9)}
function act(k){
 if(k==='KeyP'){toggleView();return}
 if(spar&&k==='KeyE'){endSpar(false);return}
 if(soaring){
  if(k==='KeyE'||k==='Space'){landRay();return}
  if(k==='KeyF'){landRay()}else if(k!=='KeyM')return
 }
 if(rally){lapAct(k);return}
 if(tether){if(k==='Space'){clearTether();P.vy=8}return}
 if(flight){
  if(k.startsWith('Shift')&&flight.n)windBurst();
  else if(k==='KeyE')endFlight('已退出');
  else if(k==='KeyM')showMap();
  return
 }
 if(k==='Space'&&corolla.press())return;
 if(k==='Space'&&hopWild())return;
 if(k==='KeyB'){growStep();return}
 if(k==='KeyT'&&!P.diving){toggleRide();return}
 if(P.mounted){
  if(k.startsWith('Shift')&&P.grounded){spur();return}
  if(k==='KeyF'||k==='KeyE'||k==='KeyX'||k==='KeyR'&&!P.gust||!P.grounded&&(k==='Space'||k.startsWith('Shift')))releaseRide()
 }
 if(k.startsWith('Shift')&&!P.grounded&&P.dodge<=0&&P.folds<airLimit()){windBurst();return}
 if(/^Digit[1-4]$/.test(k)){selectSchool(+k[5]-1);return}
 if(P.diving)return;
 if(returnGame&&returnInput(k))return;
 if(k==='KeyF'&&!P.grounded&&P.y-ground(P.x,P.z)>2.2&&P.st>=10&&!P.attack){
  P.st-=10;P.vy=-33;P.jet=P.surf=P.roll=0;P.diving=true;
  P.cast=0;P.duration=P.attack=.34;P.recover=.55;clearCut();
  pulse(point(P),0xffc667,2,.24);beep(900,.26,'triangle',110);return
 }
 if(k==='KeyR'){
  if(P.gust>0||P.roll)return;
  P.gust=lit()===3?5:8;P.vy=18;P.grounded=false;P.jumps=1;P.snared=0;
  pulse(P,0x8afff7,7,.42);burst(point(P),0xb8fcff);beep(230,.41,'triangle',1100);
  for(const e of active)if(visible(e)&&flat(P,e)<7&&Math.abs(P.y-e.y)<4){
   if(e.phase==='aim'){e.phase='rest';e.timer=.8}
   strike(e,14*might(),true)
  }
  return
 }
 if(k==='KeyV'){summonOwl();return}
 if(k==='KeyX'){useThread();return}
 if(k==='KeyQ')selectSchool((school+1)%4);
 if(k==='KeyM'){showMap();return}
 if(k==='KeyE'){
  const b=readyBell(),e=!P.grounded&&aimed(27,.79);
  if(atWeaver()&&!b)meetWeaver();
  else if(b)hookTo(b);
  else if(e)hookTo(e,true);
  else if(!P.grounded&&progress.lifts&&!race&&!linkTrial&&!duel)mountRay();
  else interact();
  return
 }
 if(k==='KeyC'){
  const t=nearest(active,e=>visible(e)&&flat(P,e)<35)||destination();
  if(t)yaw=P.a=heading(P,t);pitch=.28
 }
 if(k==='KeyK'&&!P.guard&&!P.roll&&!P.attack&&P.blockLock<=0){if(wildEvent?.type==='meteor')catchStar();if(mailDive?.left<=.5)mailDive.guarded=true;if(!P.grounded)wingGuard();P.blockTime=.26;P.blockLock=.62;P.guard=true;P.a=yaw}
 if(k==='KeyJ'){
  // 翻滚、硬直、冷却中按下的施法先存起来，动作一结束立刻放出去
  if(P.roll>0||P.diving||P.guard||P.attack>0||P.cool>0)buf.cast=.18;else cast()
 }
 if(k==='KeyF'&&(P.attack>0||P.roll>0||P.guard))buf.melee=.26;
 if(k==='KeyF'&&P.attack<=0&&!P.roll&&!P.guard){
  const e=aimed(5.2,1.5);P.a=e?heading(P,e):yaw;
  chain=P.combo>0?chain%3+1:1;P.combo=.92;P.duration=P.attack=chain===3?.42:.32;
  counterCut=P.counter>0;P.counter=0;P.cast=0;
  clearCut();beep(250,.13,'triangle',68)
 }
 if(k.startsWith('Shift')&&P.grounded&&P.dodge<=0&&P.st>=9){
  const m=moveVec();
  P.dx=m.len>.1?m.x:sin(yaw);P.dz=m.len>.1?m.z:-cos(yaw);
  P.snared=0;P.st-=9;P.recover=.27;P.inv=.32;P.dodge=blessed(0)?.47:.67;P.roll=.29;P.guard=false;
  P.attack=0;P.cast=0;clearCut();shuttle.begin();beep(445,.22,'triangle',89)
 }
 if(k==='Space'&&P.jumps===2){
  // 二段跳用完还在空中按跳：记下来，落地瞬间自动补跳，落地不打空
  if(!P.grounded)buf.jump=.18;
  rime.flap();return
 }
 if(k==='Space'&&P.jumps<2){
  const bound=P.mounted&&P.gallop>0&&lapCount()>0;
  // A quick double tap used to reduce upward speed from 11 to 9 and
  // prevent the dive. Keep the ascent without stacking launch boosts.
  const follow=Math.max(9,P.vy+clamp(13-P.vy,0,3.5));
  P.vy=bound?14+lapCount()*1.5:P.jumps?follow:11;P.jumps++;P.grounded=false;
  if(bound){pulse(P,deerGold,3.55,.41);burst(point(P),glade);say('踏风跃',.71)}
  if(P.jumps===2)pulse(P,0xffed9f,1.62,.34);
  beep(260,.14,'triangle',P.jumps===2?680:460)
 }
}
function moveVec(){
 let x=+keys.has('KeyD')-keys.has('KeyA')+(sticky.x||0),f=+keys.has('KeyW')-keys.has('KeyS')-(sticky.z||0);
 let len=map(x,f),k=1/Math.max(len,1);
 return {x:(x*cos(yaw)+f*sin(yaw))*k,z:(x*sin(yaw)-f*cos(yaw))*k,len:Math.min(1,len)}
}

const timers=['foxCd','quillCd','quill','emberCd','flowerCd','gallop','lineCd','owlCd','surf','jet','echoCd','gust','snared','wind','inv','roll','recover','cool','dodge','combo','cast','hit','counter','blockLock','blockTime'];
// 手感层：腾挪速度用一阶跟随做加减速，动作被拒绝时把按键存成短缓冲
let vel=0;const buf={melee:0,cast:0,jump:0};
function flushBuf(){
 if(mode!=='play'||soaring||flight||rally||tether)return;
 if(buf.melee>0&&P.attack<=0&&!P.roll&&!P.guard){buf.melee=0;act('KeyF')}
 if(buf.cast>0&&P.cool<=0&&P.roll<=0&&!P.guard&&P.attack<=0){buf.cast=0;cast()}
 if(buf.jump>0&&P.grounded&&!P.mounted&&P.jumps<2){buf.jump=0;act('Space')}
}
function tick(dt){
 for(const k of timers)if(P[k]>0)P[k]=Math.max(0,P[k]-dt);
 for(const k in buf)if(buf[k]>0)buf[k]=Math.max(0,buf[k]-dt);
 cameraShake=Math.max(0,cameraShake-dt*.76);warnTime-=dt;bannerTime-=dt;autosave-=dt;
 cacheTime-=dt;if(cacheTime<=0)refresh();
 if(rally){lapTick(dt);tickFx(dt);return}
 if(flight){flightStep(dt);tickFx(dt);return}
 if(keys.has('ArrowLeft'))yaw-=dt*2.35;if(keys.has('ArrowRight'))yaw+=dt*2.35;
 if(soaring){rayRide(dt)}else{
 P.guard=keys.has('KeyK')&&P.st>=7&&!P.roll&&!P.attack;
 petalsTick(dt);wheelControl(dt);
 if(!tether&&!P.diving&&!returnGame&&keys.has('KeyJ'))cast();
 if(P.attack>0){P.attack=Math.max(0,P.attack-dt);if(!P.diving)sweepBlade()}
 if(P.recover<=0&&!P.guard)P.st=Math.min(maxmp(),P.st+dt*(blessed(8)?30:23));
 if(tether)pullTime(dt);
 else{
 const m=moveVec(),glide=!P.diving&&(P.surf>0||P.jumps===2&&keys.has('Space'))&&P.vy<0;
 const speed=P.guard?4:P.attack||P.cast?6:(glide?24:13.5)*(P.wind>0?1.48:1)*(P.snared>0?.35:1);
 // 起步不再瞬间满速：给一点加速斜坡，空中保留惯性，停下时有很短的收脚
 const want=m.len>.08?speed:0;
 vel+=(want-vel)*(1-Math.exp(-dt*(want?(P.grounded?13:7.5):18)));
 if(P.guard)P.a=yaw;
 else if(!P.attack&&!P.cast&&m.len>.08)P.a+=delta(P.a,Math.atan2(m.x,-m.z))*Math.min(1,dt*19);
 walk=mix(walk,m.len,dt*12);
 const lift=flowerFloor(P.x,P.z,P.y);
 if(P.mounted)rideStep(m,dt);
 else if(P.jet>0){
  if(m.len>.14)P.drift+=clamp(delta(P.drift,Math.atan2(m.x,-m.z)),-dt*2.6,dt*2.6);
  P.a=P.drift;walkTo(P,sin(P.drift)*dt*34,-cos(P.drift)*dt*34,.33)
 }else if(P.roll){
  // 翻滚：第一步最猛，收尾减速，结束后顺着余速滑一小段
  const rp=clamp(P.roll/.29,0,1),ds=23*(.76+.56*rp);
  vel=ds;walkTo(P,P.dx*dt*ds,P.dz*dt*ds,.33)
 }
 else walkTo(P,m.x*dt*vel,m.z*dt*vel,.33);
 P.vy=levitate.hover(dt)?0:glide?Math.max(blessed(6)?-1.1:-2.6,P.vy-dt*5):P.vy-dt*26;
 P.y+=P.vy*dt;
 const y=flowerFloor(P.x,P.z,P.y);
 if(P.vy<0&&!unblocked(P.x,P.z,P.y,.329)){
  for(const c of nearBlocks){
   const dx=P.x-c.x,dz=P.z-c.z,d=Math.hypot(dx,dz);
   if(d<c.r+.329&&P.y<c.y+c.h&&P.y>c.y-.2){
    P.x=c.x+(d?dx/d:1)*(c.r+.36);P.z=c.z+(d?dz/d:0)*(c.r+.36)
   }
  }
 }
 if(P.y<=y||P.grounded&&lift-y<.43){
  // 高空落地带一点下沉和震感，落得越狠越明显
  if(P.vy<-16){cameraShake=Math.max(cameraShake,Math.min(.075,.024+(-P.vy-16)*.0035));burst(point(P),0xd9e6ff,.9)}
  P.y=flowerFloor(P.x,P.z,P.y);P.vy=0;P.jumps=0;P.grounded=true;settleWings()
 }
 else{P.grounded=false;P.jumps=Math.max(1,P.jumps)}
 }
 if(P.diving&&P.grounded){
  P.diving=false;P.attack=0;clearCut();beep(221,.22,'triangle',49);
  burst(point(P),0xffc486);pulse({x:P.x,y:P.y,z:P.z},gold,3,.33);cameraShake=.09;
  const s=falls.find(s=>flat(P,s)<3.8&&!finished(s));
  if(s)finish(s);
  const target=nearest(active,e=>visible(e)&&flat(P,e)<e.r+2.4&&Math.abs(P.y-e.y)<2.2);
  if(target)strike(target,(47+5*falls.filter(finished).length)*might(),true);
  corolla.land()
 }
  }
 flushBuf();
 threadStep(dt);owlStep(dt);eventStep(dt);pickDew();skyStep(dt);mailStep(dt);
 for(let e of active){if(mode!=='play')return;if(visible(e))enemyStep(e,dt)}
 if(mode!=='play')return;
 tickFx(dt);
 if(autosave<=0&&mode==='play')persist()
}
// The glider and the north owls share painted flight feathers, curved in depth.
const sails=[-1,1].map(side=>{
 const root=group(hero.g,side*.154,1.34,.23);
 const plumes=mantles.feathers(root,side,false,false,true);
 plumes.scale.set(1.32,1.03,1.16);
 plumes.material.color.setHex(0xade9ff);
 const fan=group(root,side*.06,.04,.016);
 const cover=mantles.feathers(fan,side,false);
 cover.scale.set(.81,.91,.71);cover.rotation.x=.17;
 root.visible=false;return root
});
let sailOpen=0;
// 第一人称手持：右手法杖（木杆 + 金箍 + 顶端聚星宝石），挂在镜头上，只在第一人称显示
scene.add(camera);
const vm=new T.Group();camera.add(vm);
vm.position.set(.30,-.27,-.40);vm.scale.setScalar(.27);
const vmWand=group(vm);
// 一柄手削法杖：带弧度的锥形木身（平滑过渡，不是一节一节的竹节）、树瘤、缠皮握把、
// 铜箍与三爪铜托抱住一颗刻面晶体。整体压小挂在右下，只在第一人称出现。
const WD=0x6b452a,WD2=0x7a5030,WD3=0x472c18,BR=0xb08a4a,BR2=0x8a6a34,LE=0x3a3029,LE2=0x53463a;
const vmShaft=[[.004,-.205,.002,.0425],[.007,-.075,0,.039],[.011,.062,.002,.0355],[.014,.196,.003,.0333],
 [.013,.334,.002,.0313],[.009,.466,0,.029],[.004,.582,0,.0265]];
for(let i=1;i<vmShaft.length;i++){const a=vmShaft[i-1],b=vmShaft[i];
 // 木身走木纹图集，细杆上才看得出是手削的木头而不是一根光滑塑料棍
 const seg=link(vmWand,WD,[a[0],a[1],a[2]],[b[0],b[1],b[2]],a[3],b[3]);
 seg.material=paintTile(WD,9)}
const vmKnob=new T.SphereGeometry(1,10,8);
put(vmWand,vmKnob,WD2,.012,.152,.003,.0355,.012,.0355);           // 树瘤
put(vmWand,vmKnob,WD3,.010,.298,.003,.0313,.008,.0313);           // 深色节痕
put(vmWand,vmKnob,WD2,.006,.5,0,.0278,.009,.0278);
for(let i=0;i<5;i++){                                             // 缠皮握把（五道缠带）
 const y=-.145+i*.03;
 tube(vmWand,i%2?LE:LE2,.001,y,0,.0452-i*.0006,.0442-i*.0006,.029,14)}
tube(vmWand,WD3,0,-.183,0,.042,.0372,.016,14);                    // 握把下箍
put(vmWand,gemGeo,BR,0,-.208,0,.036,.048,.036);                   // 杖尾铜坠
tube(vmWand,BR,0,.598,0,.0316,.0265,.064,14);                      // 上铜箍
const vmRingGeo=new T.TorusGeometry(1,.055,5,30);
for(const [y,r] of [[.574,.0292],[.629,.0249]]){
 const m=put(vmWand,vmRingGeo,BR2,0,y,0,r,r,r);m.rotation.x=PI/2}
link(vmWand,0x2b2118,[.014,.566,.034],[.048,.468,.056],.0035,.0028,4);  // 铜扣垂下的皮绳
put(vmWand,gemGeo,BR,.049,.45,.058,.012,.017,.012);                // 绳坠
for(let i=0;i<3;i++){                                             // 三爪铜托
 const a=i/3*PI*2+PI/6,ox=cos(a),oz=sin(a);
 link(vmWand,BR2,[ox*.026,.632,oz*.026],[ox*.026,.678,oz*.026],.0085,.0075,5);
 link(vmWand,BR2,[ox*.026,.678,oz*.026],[ox*.0115,.732,oz*.0115],.0075,.004,5)}
const vmShade=(c,k)=>((Math.round(((c>>16)&255)*k)<<16)|(Math.round(((c>>8)&255)*k)<<8)|Math.round((c&255)*k));
const wandGemMat=new T.MeshPhongMaterial({color:0xe9dfd0,emissive:allColors[0],emissiveIntensity:.42,
 shininess:120,specular:0xfffaf0,flatShading:true,transparent:true,opacity:.9});
// 六棱双锥水晶：低分段旋转体配平面着色，小尺寸下也能看出切面折光
const vmCrystal=new T.LatheGeometry([
 new T.Vector2(0,-1),new T.Vector2(.50,-.56),new T.Vector2(.62,.04),
 new T.Vector2(.52,.60),new T.Vector2(0,1)],6);
const wandGem=new T.Mesh(vmCrystal,wandGemMat);
wandGem.scale.set(.062,.10,.062);wandGem.position.set(0,.712,0);wandGem.rotation.set(.20,.42,.10);vmWand.add(wandGem);
const wandCore=new T.Mesh(vmCrystal,new T.MeshBasicMaterial({color:0xfff6e4,transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false}));
wandCore.scale.set(.019,.032,.019);wandCore.position.copy(wandGem.position);vmWand.add(wandCore);
const haloMat=new T.MeshBasicMaterial({color:allColors[0],transparent:true,opacity:0,blending:T.AdditiveBlending,depthWrite:false});
const vmGlowGeo=new T.SphereGeometry(1,14,10);
const wandHalo=new T.Mesh(vmGlowGeo,haloMat);
wandHalo.scale.set(.062,.082,.062);wandHalo.position.copy(wandGem.position);vmWand.add(wandHalo);
vmWand.rotation.set(-.3,0,.30);
vmWand.scale.setScalar(.74);
let wandShow=0;
 function vmDraw(){
 const on=fpView&&mode==='play'&&!flight&&!soaring&&!P.diving&&!P.mounted;
 vm.visible=on;if(!on)return
 /* 法杖平时收起在画面下缘，只在施法 / 近战 / 格挡的时候举起来。
    一直杵在右下角像一根木棍钉在屏幕上，不是第一人称该有的样子。 */
 const wandWant=(P.cast>0||P.attack>0||P.guard>0)?1:0;
 wandShow+=(wandWant-wandShow)*(wandWant?.46:.20);
 const wandDown=1-wandShow;
 const a=P.attack?1-P.attack/P.duration:0,cut=Math.sin(PI*a);
 const bounce=Math.min(1,walk)*.028*Math.sin(clock*11);
 const sway=.012*Math.sin(clock*1.7);
 // 施法：先往后一收，再整根杖往前顶，宝石在杖尖炸开
 const castT=P.cast>0?1-P.cast/.32:0;
 const push=castT>0?Math.sin(PI*Math.min(1,castT*1.08)):0;
 // 近战：法杖当棍子捅一下，幅度小
 const poke=Math.sin(PI*a)*.55;
 wandGemMat.emissive.setHex(allColors[school]);
 vmWand.position.set(sway-.03*poke,.05+bounce-.02*push+.03*poke-wandDown*.66,-.06*push-.05*poke-wandDown*.08);
 vmWand.rotation.set(-.3-.46*push-.3*poke-wandDown*.52,0,.30-.2*push+.12*poke+wandDown*1.02);
 const flare=push*.9+a*.4;
 haloMat.color.setHex(allColors[school]);haloMat.opacity=.07+.48*Math.min(1,flare*1.2);
 const hs=1+.12*Math.sin(clock*3)+.5*flare;
 wandHalo.scale.set(.062*hs,.082*hs,.062*hs);
 wandHalo.rotation.y=clock*2.4;
 wandGem.scale.set(.062*(1+.24*flare),.10*(1+.24*flare),.062*(1+.24*flare));
 wandCore.material.opacity=.3+.5*Math.min(1,flare*1.3);
}
function heroDraw(){
 drawThread();mimicDraw();owlDraw();vmDraw();
 const gliding=mode==='play'&&!P.diving&&!P.grounded&&!soaring&&!P.mounted&&!!(flight||P.surf>0||P.jumps===2&&keys.has('Space')&&P.vy<0||levitate.active()||rime.beat()>0);
 sailOpen=mode==='title'?0:mix(sailOpen,+gliding,.24);
 for(let i=0;i<2;i++){
  const wing=sails[i];wing.visible=sailOpen>.025;
  wing.scale.setScalar(sailOpen);
  wing.rotation.z=(i?1:-1)*((1-sailOpen)*1.4+.073*sin(clock*5)+rime.beat()*.72+(P.jet?.44*sin(PI*P.jet/.345):0))
 }
 const a=P.attack?1-P.attack/P.duration:0;
 hero.g.rotation.z=flight?flight.bank*.31:0;
 posePlayer(P.cast>0?.43*sin(PI*P.cast/.32):a);
 if(sailOpen>.02&&!P.attack&&!P.cast&&!P.guard&&!soaring&&!P.mounted){
  const open=sailOpen;
  hero.body.rotation.x=mix(hero.body.rotation.x,-.27,open);
  for(let j=0;j<2;j++){
   const dir=j?1:-1;
   hero.arms[j].rotation.z=mix(hero.arms[j].rotation.z,dir*.81,open);
   hero.legs[j].rotation.x=mix(hero.legs[j].rotation.x,.38+.1*dir,open);
   hero.knees[j].rotation.x=mix(hero.knees[j].rotation.x,-.52+.06*sin(clock*3+j),open)
  }
 }
 drawStag();drawSkyway();drawPost();drawWild();
 foot.position.set(P.x,flowerFloor(P.x,P.z,P.y)+.061,P.z);
 slashMesh.visible=!fpView&&pairs>1&&a>.16&&a<.88;
 if(slashMesh.visible){
  slashMesh.material.opacity=(fpView?.44:.72)*sin(a*PI);
  slashMesh.material.color.setHex(counterCut?0x52ffed:chain===3?0xffb52e:0xfff3c1)
 }
}
let followRange=9,shoulder=0;
// 第一人称：镜头放在眼睛高度，朝向完全跟着 yaw / pitch，攻击与受击的顿帧照样生效
function povChase(){
 const eye=P.y+1.62+(P.mounted?.94:0);
 const bob=Math.min(1,walk)*.026*Math.sin(clock*11);
 const rush=clamp((vel-13.5)/9,0,1);
 const swing=P.attack?1-P.attack/P.duration:0;
 camera.position.set(P.x,eye+bob+cameraShake*Math.sin(clock*87),P.z);
 const cp=Math.cos(pitch),sp=Math.sin(pitch),d=8;
 camera.lookAt(P.x+Math.sin(yaw)*cp*d,eye-sp*d,P.z-Math.cos(yaw)*cp*d);
 camera.fov=(camera.aspect<.95?80:74)+rush*3+(P.roll>0?3:0)+Math.sin(swing*PI)*2.2;
 camera.updateProjectionMatrix();
 const lat=clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+clamp(sticky.x||0,-1,1),-1,1);
 if(lat)camera.rotateZ(lat*(P.roll>0?.03:.018));
 // 贴到人脸上时把对方暂时藏掉，别让整屏被一张脸糊满
 for(const s of villages)if(s.npc)s.npc.visible=flat(P,s)>1.15;
 for(const a of learners)if(a.npc)a.npc.visible=flat(P,a)>1.15
}
function chase(dt=.1){
 if(fpView&&mode==='play'){povChase();return}
 const seat=soaring?1.43:P.mounted?.94:0;
 let d=(camera.aspect<.95?10:8)+seat*2,close=aimed(5,1.5);
 const baseAngle=Math.min(1.1,Math.max(skyChase?.lesson ? .41 : skyChase||wildEvent ? .35 : 0,pitch)+(close?.23:0)-clamp((-P.x-1100)/135,0,1)*.102-clamp((P.z-1100)/120,0,1)*(flight?.01:.12)-clamp((-P.z-1120)/115,0,1)*.1);
 const ridge=ground(P.x-sin(yaw)*d,P.z+cos(yaw)*d)-P.y;
 const elevation=Math.max(baseAngle,Math.min(.94,Math.atan2(ridge,d))),h=sin(elevation);
 // Looking over the shoulder keeps the spell and the enemy visible beside the hat.
 const target=flight?null:aimed(38,1.03);
 const talk=flat(P,library)<18||villages.some(s=>Math.abs(s.x-P.x)<11&&Math.abs(s.z-P.z)<11);
 const slide=(skyChase||wildEvent)&&!target?(camera.aspect<.95?2:2.95):(talk||!finished(ranch)&&flat(P,ranch)<33)&&!target?(camera.aspect<.95?1.64:2.95):target?(camera.aspect<.95?.85:1.72)*clamp((flat(P,target)-2)/7,0,1):0;
 shoulder=mix(shoulder,slide,1-Math.exp(-dt*7.6));
 const vx=-sin(yaw)*cos(elevation)+cos(yaw)*shoulder/d,vz=cos(yaw)*cos(elevation)+sin(yaw)*shoulder/d;
 let back=d;
 for(let i=.35;i<=d;i+=.28)if(ground(P.x+vx*i,P.z+vz*i)>P.y+seat+1.16+h*i){back=i-.28;break}
 const obstacles=flat(P,wagon)<18?
  nearBlocks.concat([-1.3,0,1.3].map(dx=>({x:wagon.x+dx,y:wagon.y,z:wagon.z,r:1.53,h:3.4}))):nearBlocks;
 for(let c of obstacles){
  const x=c.x-P.x,z=c.z-P.z;
  if(x*x+z*z>180)continue;
  const t=clamp((x*vx+z*vz)/(vx*vx+vz*vz),0,back);
  const eye=P.y+seat+1.38+t*h-c.y;
  const r=c.crown&&eye>c.crown*1.75?2*c.crown:c.r;
  if(eye>-.15&&eye<c.h*1.48+.22&&(x-t*vx)**2+(z-t*vz)**2<(r+.29)**2)back=Math.min(back,Math.max(.25,t-r-.27))
 }
 followRange=Math.min(back,mix(followRange,back,Math.min(1,dt*7)));
 const b=followRange,lift=clamp((4.5-b)/3.8,0,1),rush=clamp((vel-13.5)/9,0,1);
 // 疾行与翻滚各带一点视角外扩，速度感更容易“看见”
 camera.fov=(camera.aspect<.95?68:55)+lift*12+rush*3.2+(P.roll>0?3.4:0);camera.updateProjectionMatrix();
 camera.position.set(P.x+vx*b,P.y+seat+1.38+h*b+cameraShake*sin(clock*87)+lift*3.48,P.z+vz*b);
 const aimShift=shoulder*.81*b/d;
 camera.lookAt(P.x+sin(yaw)*2.05+cos(yaw)*aimShift,P.y+seat+1.08,P.z-cos(yaw)*2.05+sin(yaw)*aimShift);
 // 横移时镜头轻微侧倾，闪避时更明显一点，纯视觉，不改朝向
 const lat=clamp((keys.has('KeyD')?1:0)-(keys.has('KeyA')?1:0)+clamp(sticky.x||0,-1,1),-1,1);
 if(lat)camera.rotateZ(lat*(P.roll>0?.026:.015));
}
function titleCam(){
 const portrait=camera.aspect<.93;
 camera.fov=portrait?64:48;
 const shift=clamp(1.15*camera.aspect,1.25,2.66);
 camera.position.set(portrait?-.33:-shift,P.y+(portrait?1.97:2.28),P.z+(portrait?5.16:5.57));
 camera.lookAt(portrait?0:-shift*1.43,P.y+(portrait?4.23:.47),P.z-12);
 camera.updateProjectionMatrix()
}
function makeState(r){
 mailDive=null;restVisit();clearSkyway();stopLap();duel=null;clearBloom();resetRide();P.diving=false;flight=null;settleWings();shoulder=0;clearOwl();clearTether();
 vel=0;buf.melee=buf.cast=buf.jump=0;hitstop=0;
 forgetThread();
 progress=r||fresh();progress.lifts=clamp(progress.lifts|0,0,2);
 if(progress.mail&&!sites[progress.mail.id])progress.mail=null;completed=new Set(progress.done);resetWagon();discovered=new Set(progress.seen);
 linkTrial=race=puzzle=focus=null;tracked=sites[progress.pin]||null;
 for(const e of foes){resetEnemy(e);if(e.art)e.art.g.visible=false}
 clearFx();bannerTime=warnTime=cameraShake=walk=0;
 for(const k of timers)P[k]=0;
 Object.assign(P,{x:progress.x,z:progress.z,y:ground(progress.x,progress.z),a:0,st:progress.mp,hp:progress.hp,vy:0,jumps:0,grounded:true,guard:false,attack:0});
 yaw=0;pitch=.29;selectSchool(progress.school);
 scenery(P,clock);stream(P)
}
function title(){
 resetControls();mode='title';$('veil').hidden=true;$('title').hidden=false;
 $('hud').hidden=$('menu').hidden=$('mapKey').hidden=true;$('hit').style.opacity=0;
 const saved=load();$('go').firstChild.textContent=saved?'继续冒险':'开始冒险';$('new').hidden=!saved;
 makeState(null);active.length=0;P.a=-2.39+PI;titleCam();heroDraw()
}
function start(r){
 audioStart();makeState(r);
 refresh();P.inv=2;resume();persist();
 if(!r)say('沿路去风铃村，或先试试左边的荆棘宝匣',4);
 if(!touch)tell('点击画面锁定鼠标 · 滑动转视角 · 左键施法',2.4)
}
function resume(){
 mode='play';$('veil').hidden=$('title').hidden=true;
 $('hud').hidden=$('mapKey').hidden=$('menu').hidden=false;
 resetControls();chase();hud()
}
function resetControls(){chargeTime=0;stickId=null;keys.clear();sticky.x=sticky.z=0;drag=null;$('pad').firstChild.style.transform='';P.guard=false;buf.melee=buf.cast=buf.jump=0}
function panel(tag,title,copy,buttons){
 resetControls();mode='menu';$('veil').classList.remove('atlas');document.querySelector('article').scrollTop=0;$('veil').hidden=false;$('small').textContent=tag;
 document.querySelector('h2').textContent=title;$('copy').innerHTML=copy;$('choices').replaceChildren();
 for(const [name,fn] of buttons){let b=document.createElement('button');b.textContent=name;b.onclick=fn;if(!$('choices').children.length)b.className='action';$('choices').appendChild(b)}
}

function help(back){
 const nav=touch?'左侧摇杆移动，拖右侧空白区域转动视角。按住施法，点下方图标切换法术。':'WASD 移动，滑动鼠标转视角（第一次点画面会锁定鼠标，Esc 解锁）。左键或 J 连续施法，数字 1–4 或 Q 换法术，F 连斩回魔。';
 panel('FIELD NOTES','魔法旅行手记',nav+'\n\n'+spells.map((s,i)=>'<b style="color:'+tagColor(s.color)+'">'+(i+1)+' '+s.name+'　</b>'+s.info).join('\n')+
 '\n\n<strong>寻找四枚守印</strong>\n任选四位守主，最后去空曜城挑战蚀星王。按 M 查地图，E 交谈或启动机关。村镇相互传送。\n\n<strong>战斗与赶路</strong>\n对准敌人时自动瞄准。K 格挡，Shift 闪避，抓准瞬间会强化下一次攻击。X 回线会在脚下留影，6 秒内再按可返回并穿击沿途敌人。先冻结敌人可增加穿击伤害。沿极光驿碑北行，点亮三座天仪强化回线。\nR 星风跃能打断身边的蓄力并升空。点亮北境三灯后，冷却从 8 秒降到 5 秒。空格连跳两次，按住第二跳滑翔。北方天羽塔可学浮咏，在高处按住施法悬空射击两秒，松开落下。南部三蕊回廊找三花同时亮起处，高跳接近战下劈，触地前后再点跳跃习得绽翼。以后每隔 6 秒可借下劈弹起并发射三朵追敌花，冰冻敌人受额外伤害。西行到风绸长街，用三种对应魔法闪避穿环后立刻施法，学会流梭。以后闪避接施法会留下持续 2.6 秒的火、霜、雷或藤丝，每条丝对每个敌人触发一次，冷却 3.5 秒。北行到雪翎关，在三处蓝环内各连跳三次。学会霜翎后，二段跳后松开再按跳跃可花费 14 魔力升空，冰封近处敌人，可接奔雷。\n\n<strong>向南飞行</strong>\n空中按 Shift 或点掠风可向移动方向冲刺抬升。可接星风跃或二段跳。与法师交谈后，地图传送到初羽风驿。E 或互动起飞，左右转向，每穿过一个环可再掠风一次，E 提前退出。试炼让掠风更省魔力，全通后每次腾空能用两次。\n按 C 转向敌人或目的地。P 或右上角眼睛图标切第一 / 第三人称。F8 查看帧率。\n\n<strong>折光</strong>\n面对飞弹，在命中前点格挡或按 K，魔力消耗 7。弹回飞弹会附带所选法术的力量，烬火点燃、霜羽冻结、奔雷跳跃、森息治疗。日珀断崖的三只猎隼会被这招破甲，击败它们能永久增强折光。\n\n<strong>唤灵</strong>\n在地上按 V 或点唤灵，灯灵会留在原地 16 秒。在它附近施法会触发合击，可以换另一系打出组合。去西方双灯古树，在亮着的花台用同色法术唤灵，绕到另一座亮台切换对应的法术施放，每奏响一章永久增加一次合击。\n\n<strong>星索</strong>\n跳起时对准 27 米内的对手，按 E 或互动快速接近并打断蓄力。途中按空格可松索。南方悬铃城的织线师能教你串联四口风铃，完成后星索冷却从 6 秒降为 4 秒。\n空中高于地面 2.2 米，按 F 或近战可消耗 10 魔力坠落，重创落点最近的一个敌人。击碎北端三颗星核可强化坠星斩。\n\n<strong>风角鹿</strong>\n和村镇法师交谈后，从地图传送到西部逐风牧场。选森息施法，互动结契。空地上按 T 或点唤鹿，移动中按 Shift 疾驰。骑乘时可以施法、跳跃，空中可再跳滑翔。近战、互动、回线与星风跃会自动下鹿。\n\n<strong>回轮</strong>\n东境流火锻坊互动学会。格挡至聚能完成再松手，消耗 15 魔力。光轮飞出 24 米后飞回，移动能改变回程，击中铜轮巨像可破甲。火灼烧、冰减速、雷碎冰、森息缠根并在回程命中时治疗。快速点按格挡仍可弹反。\n\n<strong>花梯</strong>\n在南部花庭把三朵花调成金色。走近花朵后施法，紫、橙、金循环。火让一朵向前，冰让一朵倒退，雷推动全部，森息只推动另外两朵。学会后按 B 或点花梯，消耗 18 魔力，从脚下升起可站立 7 秒的平台。可在离地十米内接住自己，采集两侧花圃上空的晨露增强高度。\n\n<strong>星印</strong>\n与白夜书院的抄星师交谈并复原三卷书。按 M 打开地图，在安全平地留下一枚星印。离开后可随时返印，战斗和试炼中除外。新印会替代原来的位置。\n\n<strong>引燃</strong>\n在鸣砂古道和驭砂人交谈。先用森息缠住敌人，再用烬火或火回轮击中，可引燃八米内的敌人。护送药车经过两处营地后扩大到十米。\n\n<strong>幻身</strong>\n在重影竹海的道场挑战影徒，回线留影时自动出现幻身。普通敌人和影徒会被吸引 3.8 秒，幻身还可挡下两次攻击。引诱影徒的星镖打中幻身会破甲，每击败一名影徒额外承受一次攻击。\n\n<strong>踏风跃</strong>\n到千旗原借鹿试骑。自动前进，左右转向，橙色跳栏前起跳，E 或互动退出。再跑时金鹿会重现个人最佳路线。完成任一路线后，在野外骑鹿疾驰中跳跃会触发踏风跃。商队会在你离开时停下等候。\n\n<strong>追风与乘岚</strong>\n跑过一段旷野，游鳐会顺着你前进的方向撒下风羽。穿过青羽加速，跳起来接金羽可治疗。连收三枚，跳起后按 E 或点互动，驾鳐向前飞。用移动键或摇杆转向，再按互动离开，可接滑翔或坠星斩。有星索目标时优先钩索。去北部游鳐驿完成教学可储备两次。\n\n<strong>重游与烬返</strong>\n完成的地点会亮起金星，靠近按互动。花园送你弹射起飞，回响碑能为下一次法术蓄能。宝匣要抓准合锁时机，石阵要记住闪出的咒语，逐光赛道可反向挑战。清空的营地和守主可再战，按互动或离开场地就能退出。首胜或在东部赤曜斗场取胜解锁烬返。之后完美闪避或招架后，趁强化期间施法可向附近三个敌人反击。\n\n<strong>捎信与羽盾</strong>\n打开地图，选距离至少 100 米的地点，点「捎信」。赶路时有猎鸦俯冲，留意提示，倒计时最后半秒按格挡能抢回一枚封蜡。也可以跳跃或横移避开瞄准点，丢失的是封蜡，不会扣血。靠近目的地即可送达，封蜡越多，得到的顺风越久。地图随时可以取消。成功送信后在空中按一次格挡，展开羽盾保护自己并刷新一次掠风，冷却 9 秒。\n\n<strong>林间奇遇</strong>\n旅途中可以继续赶路，也可尝试附近的奇遇。对被困的狐狸施放提示的法术，或靠近后连斩破锁。解救后学会狐火，每次第三刀命中时，灵狐扑向附近敌人并回复魔力。接近风蕈时跳起可大幅弹射，收起的流星可用来恢复生命和魔力，在落地前半秒格挡接住。南方狐火庭可以自由练习三种奇遇。',[['返回',back]])
}
function pause(){
 if(mode!=='play')return;
 if(document.pointerLockElement)document.exitPointerLock();
 persist();
 panel('STARWALKER','冒险暂停',areaAt(P.x,P.z).name+' · 星尘 '+progress.xp+' · 守印 '+seals()+'/9\n已完成 '+completed.size+' 处探索，已点亮 '+progress.towns.length+' 个村镇。'+'\n'+wildStats()+'\n遗迹祝福 · '+(vaults.filter(finished).map(s=>boons[s.area.i][1]).join('、')||'在地图上寻找 ◇')+(noStorage?'\n浏览器未允许存档。':'\n已保存位置和冒险记录。'),[['继续',resume],['地图',showMap],['玩法',()=>help(pauseMenu)],[progress.quiet?'开启沿途奇遇':'关闭沿途奇遇',toggleWild],['返回标题',title]])
}
function pauseMenu(){mode='play';pause()}
function defeat(){
 panel('STARWALKER','魔力耗尽','已完成的探索和奖励都会保留。未清理的营地会重新集结。',[['回到休整点',()=>{
  const v=progress.towns.length?villages[progress.checkpoint]:startPoint;
  start({...progress,x:v.x,z:v.z+3,hp:maxhp(),mp:maxmp()})
 }],['返回标题',title]])
}
$('go').onclick=()=>start(load());
$('new').onclick=()=>panel('STARWALKER','重新启程？','这会替换《星野行者》当前的冒险记录。',[['保留进度',title],['重新开始',()=>start(null)]]);
$('help').onclick=()=>help(title);$('menu').onclick=pause;$('mapKey').onclick=showMap;
$('view').onclick=toggleView;setView(fpView,false);
$('audio').onclick=()=>{soundOn=!soundOn;$('audio').classList.toggle('off',!soundOn);if(soundOn){audioStart();beep()}};
$('screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
let drag=null,stickId=null;
const cnv=$('realm');
function push(key){
 if(mode!=='play'||keys.has(key))return;
 keys.add(key);act(key)
}
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='KeyM'&&mode==='menu'&&$('veil').classList.contains('atlas')){resume();return}
 if(e.code==='Escape'){
  if(mode==='play')pause();else if(mode==='menu')$('choices').firstChild.click();return
 }
 if(e.code==='F8'){$('fps').hidden=!$('fps').hidden;return}
 if(mode==='title'&&e.code==='Enter'){e.preventDefault();$('go').click();return}
 if(mode==='play'){if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();push(e.code)}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('pagehide',()=>{if(mode==='play')persist()});
cnv.oncontextmenu=e=>e.preventDefault();
// 鼠标锁定：锁上以后移动鼠标就是转视角，左键施法朝着准星方向打
let locked=false;
const lockOn=()=>{if(document.pointerLockElement!==cnv){try{cnv.requestPointerLock()}catch{}}};
document.addEventListener('pointerlockchange',()=>{
 locked=document.pointerLockElement===cnv;
 document.body.classList.toggle('locked',locked);
 if(locked)drag=null;
});
addEventListener('mousemove',e=>{
 if(!locked||mode!=='play')return;
 yaw+=e.movementX*.0026;
 pitch=clamp(pitch+e.movementY*.0022,-.62,1.05)
});
cnv.onpointerdown=e=>{
 if(mode!=='play')return;
 if(e.pointerType==='mouse'&&!locked){lockOn();if(e.button===0)push('KeyJ');return}
 if(locked){if(e.button===0)push('KeyJ');return}
 if(e.pointerType!=='mouse' && drag)return;
 cnv.setPointerCapture(e.pointerId);
 if(e.pointerType==='mouse'&&e.button===0)push('KeyJ');else drag={x:e.clientX,y:e.clientY,id:e.pointerId}
};
cnv.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 yaw+=(e.clientX-drag.x)*.006;pitch=clamp(pitch+(e.clientY-drag.y)*.004,-.62,1.05);
 drag.x=e.clientX;drag.y=e.clientY
};
cnv.onlostpointercapture=cnv.onpointercancel=cnv.onpointerup=e=>{if(drag?.id===e.pointerId)drag=null;if(e.pointerType==='mouse')keys.delete('KeyJ')};
addEventListener('mouseup',e=>{if(e.button===0)keys.delete('KeyJ');if(e.button===2)drag=null});
for(let b of document.querySelectorAll('[data-key]')){
 const pressedBy=new Set();
 XZInput.onCancel(()=>{if(pressedBy.size)keys.delete(b.dataset.key);pressedBy.clear()});
 b.onpointerdown=e=>{
   if(mode!=='play')return;
   e.preventDefault();b.setPointerCapture(e.pointerId);
   pressedBy.add(e.pointerId);
   if(pressedBy.size===1)push(b.dataset.key)
 };
 b.onpointercancel=b.onlostpointercapture=b.onpointerup=e=>{if(pressedBy.delete(e.pointerId)&&!pressedBy.size)keys.delete(b.dataset.key)}
}
const pad=$('pad');
pad.onpointerdown=e=>{e.preventDefault();if(mode!=='play'||stickId!==null)return;stickId=e.pointerId;pad.setPointerCapture(stickId);pad.onpointermove(e)};
pad.onpointermove=e=>{
 if(e.pointerId!==stickId)return;
 const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
 const n=map(x,z),dead=r.width*.055;
 const gain=n>dead?Math.min(1,(n-dead)/(r.width*.31-dead))/n:0;
 sticky.x=x*gain;sticky.z=z*gain;
 pad.firstChild.style.transform='translate('+sticky.x*r.width*.28+'px,'+sticky.z*r.width*.28+'px)'
};
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(stickId!==e.pointerId)return;sticky.x=sticky.z=0;stickId=null;pad.firstChild.style.transform=''};

XZInput.onCancel(()=>{drag=null;if(stickId!==null)pad.onpointercancel({pointerId:stickId})});
let lateFrames=0,old=performance.now(),hudTimer=0,fpsSince=0,frames=0,lowCount=0,highCount=0;
function frame(now){
 requestAnimationFrame(frame);
 if(mode==='menu'||document.hidden){old=now;lateFrames=fpsSince=frames=lowCount=highCount=0;return}
 const elapsed=now-old;
 let dt=clamp((now-old)*.001,0,.075);old=now;
 // 命中顿帧：世界推进被压到 13%，镜头仍按真实时间渲染，打出“啪”一下的重量
 if(hitstop>0){hitstop=Math.max(0,hitstop-dt);dt*=.13}
 clock+=dt;
 if(mode==='play'){
  let n=Math.max(1,Math.ceil(dt*100));for(let j=0;j<n&&mode==='play';j++)tick(dt/n);
  heroDraw();chase(dt);hudTimer-=dt;if(hudTimer<=0){hudTimer=.065;hud()}
  // 第一人称时藏起本体（骑鹿、滑翔、坠落斩、飞行仍用第三人称，免得看不见落脚点）
  hero.g.visible=!(fpView&&!flight&&!soaring&&!P.diving&&!P.mounted);
  $('hit').style.opacity=String(P.hit*2.1);
  if(!fpsSince)fpsSince=now;
  else if(elapsed>24)lateFrames++;
  frames++;
  if(now-fpsSince>=1000){
   const fps=Math.round(frames*1000/(now-fpsSince));frames=0;fpsSince=now;
   $('fps').textContent=fps+' FPS';
   // Downshift only for sustained missed frames. A single loading spike should not blur the scene.
   lowCount=(fps<54||lateFrames>=5)?lowCount+1:0;
   highCount=fps>=59&&lateFrames<2?highCount+1:0;
   lateFrames=0;
   if(lowCount>=2||highCount>=6){
    const next=clamp(Math.round(pixelCap*(lowCount>=2?(fps<42?.73:.91):1.09)),Math.min(730000,priorMax),priorMax);
    if(next!==pixelCap){pixelCap=next;resize()}lowCount=highCount=0
   }
  }
 }else{
  lateFrames=fpsSince=frames=lowCount=highCount=0;titleCam();heroDraw();hero.g.visible=true
 }
 scenery(P,clock);
 for(let e of active)if(visible(e))drawFoe(e);
 
 magicAir(P,clock);
 if(mode==='title')prepareSeals();
 renderer.render(scene,camera)
}
// ?probe 时才挂的测试钩子：手感回归脚本用它读速度和顿帧，正常玩不受影响
if(location.search.includes('probe'))window.__probe={P,buf,active,foes,strike,start,get vel(){return vel},get hitstop(){return hitstop},get yaw(){return yaw},set yaw(v){yaw=v},get pitch(){return pitch},set pitch(v){pitch=v},get mode(){return mode},get ground(){return ground}};
title();requestAnimationFrame(frame);
