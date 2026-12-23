'use strict';
const hero=walker(),foot=shade(scene,0,0,0,.53,.36),foes=[],shots=[],rings=[];
let clock=0,mode='title',yaw=0,pitch=.38,tide=0,highTide=false,swap=0,marks=0,bonus=0;
const saveKey='tidewalker:run:1';
const P={x:0,y:2.05,z:14.6,a:0,hp:100,st:100,vy:0,inv:0,roll:0,hit:0,attack:0,guard:false};
let pixelCap=1280000;
function resize(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
 renderer.setDrawingBufferSize(w,h,Math.min(1.45,devicePixelRatio||1,Math.sqrt(pixelCap/(w*h))));
 camera.aspect=w/h;camera.updateProjectionMatrix()
}
resize();window.addEventListener('resize',resize);
function titleCam(){
 const portrait=camera.aspect<.93;
 camera.fov=portrait?63:48;
 camera.position.set(portrait?-.82:-2.32,portrait?4.30:4.53,portrait?20.1:20.57);
 camera.lookAt(portrait?-.85:-3.86,portrait?5.25:2.65,0);
 camera.updateProjectionMatrix();
}
function placeHero(){
 hero.g.position.set(P.x,P.y,P.z);hero.g.rotation.y=-P.a;
 hero.pose(clock,0,0,0,false,0,1);foot.position.set(P.x,P.y+.07,P.z)
}
titleCam();placeHero();environment(1,0,0);renderer.render(scene,camera);

// Journey state is deliberately separate from the renderer and from every other game.
const keys=new Set(),sticky={},map=Math.hypot,dist=(a,b)=>map(a.x-b.x,a.z-b.z),angle=(a,b)=>Math.atan2(b.x-a.x,a.z-b.z);
const turn=(a,b)=>Math.atan2(sin(b-a),cos(b-a));
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
document.body.classList.toggle('touch',touch);
let gameTime=0,anchor=0,saved=null,instance=0,stamTime=0,rollX=0,rollZ=0,walk=0,vyaw=0;
let warning='',warnTime=0,bannerTime=0,tideTimer=0,focus=null,fxTimer=0,finalTime=0;
let chain=0,chainTime=0,parry=0,switched=0,parryLock=0,won=false,runHits=0;
let evadeWindow=0,counterTime=0,counterCut=false;
let jumpBuffer=0,ledge=0;
let soundOn=true,audioContext,pausedFrom='title',cameraShake=0;
const safe=[[0,14.6],[0,-.8],[-20,-6],[20,-6],[0,-23.1]];
const placements=[
 ['red',1,1,-4.8,54,'赤壳蟹'],['iron',2,-24,-6.7,84,'沧甲卫'],['red',2,-26,-3,39,'赤壳蟹'],
 ['kite',3,24.8,-7,78,'逐浪鳐'],['king',4,0,-30.8,235,'吞潮巨螯']
];
function load(){
 try{
  const s=JSON.parse(localStorage.getItem(saveKey));
  if(s&&s.v===1&&Number.isInteger(s.marks)&&s.marks>=0&&s.marks<=7&&Number.isInteger(s.anchor)&&safe[s.anchor]&&Number.isInteger(s.bonus)&&s.bonus>=0&&s.bonus<=7)return s
 }catch{}
 return null
}
function persist(){
 const s={v:1,marks,bonus,anchor,won,seconds:Math.floor(gameTime),hits:runHits};
 saved=s;
 try{localStorage.setItem(saveKey,JSON.stringify(s))}catch{say('浏览器未允许保存，仅本次有效')}
}
function beep(f=440,len=.12,type='sine',end=f*.6,volume=.065){
 if(!soundOn||!audioContext)return;
 const ctx=audioContext,t=ctx.currentTime,o=ctx.createOscillator(),amp=ctx.createGain();
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+len);
 amp.gain.setValueAtTime(volume,t);amp.gain.exponentialRampToValueAtTime(.0001,t+len);
 o.connect(amp);amp.connect(ctx.destination);o.start();o.stop(t+len)
}
function audioStart(){
 try{if(!audioContext)audioContext=new AudioContext();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{})}catch{}
}
function chime(){[440,554,659,880].forEach((n,i)=>setTimeout(()=>beep(n,.42,'sine',n,.08),i*86))}
function say(s,d=1.7){$('notice').textContent=s;bannerTime=d}
function tell(s,d=2.3){warning=s;warnTime=d}
const count=b=>(b&1)+((b>>1)&1)+((b>>2)&1);
const maxhp=()=>100+count(bonus)*15;
const home=i=>({x:safe[i][0],z:safe[i][1]});
function floor(x,z){
 for(let i=0;i<isles.length;i++){
  let a=isles[i];if((a.x-x)**2+(a.z-z)**2<=a.r*a.r)return {y:a.h,id:i}
 }
 if(Math.abs(lift.x-x)<=lift.w*.5&&Math.abs(lift.z-z)<=lift.d*.5)return {y:mix(liftLow,liftHigh,tide),id:5};
 for(let r of roads)if(Math.abs(r.x-x)<=r.w*.5&&Math.abs(r.z-z)<=r.d*.5)return {y:.23,id:6};
 return {y:-10,id:-1}
}
function grounded(){return P.vy<=0&&Math.abs(floor(P.x,P.z).y-P.y)<.04}
function collide(obj,dx,dz,r){
 let x=obj.x+dx,z=obj.z+dz;
 for(let c of pillars){
  if(obj.y>c.y+c.h+.1||obj.y+1.62<c.y)continue;
  let u=x-c.x,v=z-c.z,q=u*u+v*v;
  if(q<(c.r+r)**2){let f=(c.r+r)/Math.sqrt(q||.0001);x=c.x+u*f;z=c.z+v*f}
 }
 if(obj!==P){
  const island=isles[obj.id],d=map(x-island.x,z-island.z);
  if(d>island.r-r-.27){
   const k=(island.r-r-.27)/d;x=island.x+(x-island.x)*k;z=island.z+(z-island.z)*k
  }
 }else{
  if(floor(x,z).y>P.y+.27){
   if(floor(x,P.z).y<=P.y+.27)z=P.z;
   else if(floor(P.x,z).y<=P.y+.27)x=P.x;else return
  }
 }
 obj.x=x;obj.z=z
}
function spawn(i,full=false){
 const [x,z]=safe[i];Object.assign(P,{x,z,y:isles[i].h,vy:0,a:0,roll:0,hit:0,attack:0,inv:1.2,guard:false});
 if(full){P.hp=maxhp();P.st=100}
 parry=chainTime=stamTime=jumpBuffer=ledge=evadeWindow=counterTime=0;
 counterCut=false;clearCut();walk=0;cameraShake=0;anchor=i;
 yaw=i===2?-PI/2:i===3?PI/2:0;P.a=yaw;
}
function actionAim(){
 let best=Infinity,q=null;
 for(const e of foes)if(visible(e)&&Math.abs(e.y-P.y)<2.45){
  const d=dist(e,P),n=d+Math.abs(turn(P.a,angle(P,e)))*.36;
  if(n<best&&d<4.5+e.r){best=n;q=e}
 }
 return q
}
function beginCombo(){
 if(P.attack>0||P.roll>0||P.st<7||P.guard)return;
 chain=chainTime>0?chain%3+1:1;
 chainTime=.83;P.attack=chain===3?.51:.36;P.duration=P.attack;
 P.st-=7;stamTime=.29;clearCut();const e=actionAim();
 counterCut=counterTime>0;counterTime=0;
 if(e)P.a=angle(P,e);
 beep(chain===3?218:365,.16,'triangle',52);
}
// Collision and wake are sampled from the same two points on the animated sword.
const cutHits=new Set(),edgeBase=new T.Vector3(),edgeTip=new T.Vector3();
const lastBase=new T.Vector3(),lastTip=new T.Vector3(),a0=new T.Vector3(),a1=new T.Vector3();
const samples=10,strip=new T.BufferGeometry(),stripPos=new T.BufferAttribute(new Float32Array(samples*6),3);
let pairs=0;
strip.setAttribute('position',stripPos.setUsage(T.DynamicDrawUsage));
const triangles=[];
for(let j=0;j<2*samples-2;j+=2)triangles.push(j,j+1,j+2,j+1,j+3,j+2);
strip.setIndex(triangles);
const slashMesh=put(scene,strip,
 new T.MeshBasicMaterial({color:0xffefb1,transparent:true,opacity:.72,depthWrite:false,side:T.DoubleSide}),0,0,0);
slashMesh.visible=false;slashMesh.frustumCulled=false;
function clearCut(){pairs=0;cutHits.clear();slashMesh.visible=false}
function blockedCut(x,y,z){
 const dx=x-P.x,dz=z-P.z;
 for(const c of pillars){
  const t=clamp(((c.x-P.x)*dx+(c.z-P.z)*dz)/(dx*dx+dz*dz||1),0,1);
  const h=mix(P.y+1.22,y,t);
  if(h>=c.y&&h<=c.y+c.h&&(P.x+t*dx-c.x)**2+(P.z+t*dz-c.z)**2<c.r*c.r)return true
 }
 return false
}
function bladeTouches(e,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
 const y=e.y+(e.type==='kite'?.42:.69)*e.size;
 const t=clamp(((e.x-a.x)*dx+(y-a.y)*dy+(e.z-a.z)*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
 const cx=a.x+dx*t,cy=a.y+dy*t,cz=a.z+dz*t;
 const radius=e.type==='kite'?.60:.82*e.size;
 return (e.x-cx)**2+(y-cy)**2+(e.z-cz)**2<=(radius+.085)**2&&!blockedCut(cx,cy,cz)
}
function posePlayer(a){
 hero.g.position.set(P.x,P.y,P.z);hero.g.rotation.y=-P.a;
 hero.pose(clock,walk,clamp(P.y-floor(P.x,P.z).y,0,1),a,P.guard,P.roll>0?1:0,chain===2?-1:1)
}
function sweepBlade(){
 const progress=1-P.attack/P.duration;
 if(progress<.16||progress>.78)return;
 posePlayer(progress);hero.blade(edgeBase,edgeTip);
 if(!pairs){lastTip.copy(edgeTip);lastBase.copy(edgeBase)}
 const n=Math.max(1,Math.ceil(lastTip.distanceTo(edgeTip)/.13));
 for(const e of foes){
  if(!visible(e)||cutHits.has(e)||dist(e,P)>e.r+3)continue;
  for(let j=1;j<=n;j++){
   a0.lerpVectors(lastBase,edgeBase,j/n);a1.lerpVectors(lastTip,edgeTip,j/n);
   if(bladeTouches(e,a0,a1)){
    cutHits.add(e);strike(e,counterCut?34:chain===3?31:17,counterCut);
    break
   }
  }
 }
 lastBase.copy(edgeBase);lastTip.copy(edgeTip);
 stripPos.array.copyWithin(6,0,stripPos.array.length-6);
 a0.lerpVectors(edgeBase,edgeTip,.69);
 stripPos.setXYZ(0,a0.x,a0.y,a0.z);stripPos.setXYZ(1,edgeTip.x,edgeTip.y,edgeTip.z);
 pairs=Math.min(samples,pairs+1);strip.setDrawRange(0,(pairs-1)*6);stripPos.needsUpdate=true
}
function switchSea(){
 if(swap>0)return;
 highTide=!highTide;swap=1.12;switched=.55;
 beep(highTide?220:494,.67,'sine',highTide?659:147);
 const f=floor(P.x,P.z);
 if(f.id===6&&highTide)tell('石路就要淹没，快跳回岸上！',1.1);
 else say(highTide?'涨潮':'退潮',.85)
}
function useStamina(v){P.st=Math.max(0,P.st-v);stamTime=.55}
function act(k){
 if(mode!=='play')return;
 if(k==='KeyE')switchSea();
 if(k==='KeyC'){let e=focus&&dist(P,focus)<12?focus:goal();yaw=angle(P,e);pitch=.37}
 if(k==='KeyK'&&parryLock<=0&&P.roll<=0&&P.st>=5){parry=.255;parryLock=.48}
 if(k==='KeyJ')beginCombo();
 if(k==='Space')jumpBuffer=.19;
 if((k==='ShiftLeft'||k==='ShiftRight')&&P.roll<=0&&P.st>=19&&grounded()){
  useStamina(19);const m=moveVec(),a=m.len?Math.atan2(m.x,-m.z):P.a;
  evadeWindow=P.inv<=0?.15:0;clearCut();
  rollX=sin(a);rollZ=-cos(a);P.roll=.255;P.inv=Math.max(P.inv,.32);P.attack=0;beep(175,.16,'triangle',60)
 }
}
function moveVec(){
 let x=+keys.has('KeyD')-keys.has('KeyA')+(sticky.x||0),f=+keys.has('KeyW')-keys.has('KeyS')-(sticky.z||0);
 let len=map(x,f),k=1/Math.max(len,1);
 return {x:(x*cos(yaw)+f*sin(yaw))*k,z:(x*sin(yaw)-f*cos(yaw))*k,len:Math.min(1,len)}
}
function step(dt){
 const prev=floor(P.x,P.z);let ride=prev.id===5&&grounded();
 swap=Math.max(0,swap-dt);tide=clamp(tide+(highTide?1:-1)*dt/.87,0,1);
 if(ride)P.y=mix(liftLow,liftHigh,tide);
 for(let key of ['roll','inv','attack','hit'])P[key]=Math.max(0,P[key]-dt);
 chainTime-=dt;parry-=dt;parryLock-=dt;stamTime-=dt;switched-=dt;
 counterTime-=dt;evadeWindow-=dt;
 if(stamTime<=0)P.st=Math.min(100,P.st+(P.guard?9:25)*dt);
 P.guard=keys.has('KeyK')&&P.st>=3&&!P.roll&&!P.attack;
 if(keys.has('KeyJ'))beginCombo();
 yaw+=(+keys.has('ArrowRight')-keys.has('ArrowLeft'))*dt*2.3;
 const m=moveVec(),speed=P.guard?3.25:P.attack?4.75:7.45;
 walk=m.len;let dx=m.x*speed,dz=m.z*speed;
 if(P.roll>0){dx=rollX*15;dz=rollZ*15}
 else if(P.guard){P.a=yaw}
 else if(walk>.08&&P.attack<=0)P.a+=turn(P.a,Math.atan2(dx,-dz))*Math.min(1,dt*18);
 if(grounded())ledge=.09;else ledge-=dt;
 if(jumpBuffer>0&&ledge>0&&P.roll<=0){
  P.vy=9.45;ledge=jumpBuffer=0;beep(230,.14,'sine',410)
 }
 jumpBuffer-=dt;
 if(P.vy>0||!grounded())P.vy-=20*dt;
 P.y+=P.vy*dt;
 collide(P,dx*dt,dz*dt,.32);
 for(const e of foes)if(e.hp>0&&Math.abs(e.y-P.y)<1.7&&!P.roll){
  let d=dist(P,e),r=e.r+.28;
  if(d<r&&d>.001)collide(P,(P.x-e.x)*(r/d-1),(P.z-e.z)*(r/d-1),.29)
 }
 const land=floor(P.x,P.z);
 if(P.vy<=0&&P.y<=land.y+.02){P.y=land.y;P.vy=0}
 if(P.y<mix(low,high,tide)-.05||P.y<-.94){
  spawn(anchor);tell('被浪冲回岸边 · 退潮后再走石路',2);
  P.hp=Math.max(1,P.hp-6);beep(100,.32);return
 }
 if(grounded()&&land.id>=0&&land.id<5&&land.id!==anchor&&dist(P,isles[land.id])<isles[land.id].r-1){
  if(land.id!==4||marks===7){anchor=land.id;persist();say(isles[land.id].name,1.25)}
 }
 if(P.attack>0)sweepBlade();
}
function heroDraw(){
 const f=floor(P.x,P.z),a=P.attack?1-P.attack/P.duration:0;
 posePlayer(a);
 foot.visible=f.y>=0&&f.y>water.position.y;foot.position.set(P.x,f.y+.077,P.z);
 slashMesh.visible=pairs>1&&a>.16&&a<.88;
 if(slashMesh.visible){
  slashMesh.material.opacity=.72*sin(a*PI);
  slashMesh.material.color.setHex(counterCut?0x52ffed:chain===3?0xffb52e:0xfff3c1)
 }
}
let followRange=10,combatOffset=0;
function filterLeaves(dt,reset=false){
 const eye=camera.position,dx=eye.x-P.x,dy=eye.y-P.y-1.38,dz=eye.z-P.z;
 const den=dx*dx+dy*dy*1.75+dz*dz||1;
 for(const c of crowns){
  const x=c.x-P.x,y=c.y-P.y-1.38,z=c.z-P.z;
  const t=clamp((dx*x+1.75*dy*y+dz*z)/den,0,1);
  const q=(x-dx*t)**2+1.75*(y-dy*t)**2+(z-dz*t)**2;
  const mat=c.mesh.material;
  const target=reset?1:clamp((q/(c.s*c.s)-3.4)/2.7,.085,1);
  mat.opacity=reset?1:mix(mat.opacity,target,Math.min(1,dt*(target<mat.opacity?32:10)));
  if(mat.opacity>.995)mat.opacity=1;
  const faded=mat.opacity<1;
  if(faded!==mat.transparent){mat.transparent=faded;mat.depthWrite=!faded;mat.needsUpdate=true}
 }
}
function chase(dt=.1){
 const portrait=camera.aspect<.98;
 const d=portrait?9.1:7.0;
 // Lift over the hat and look along the weapon shoulder when a foe closes in.
 let close=0;
 for(const e of foes)if(visible(e)&&Math.abs(e.y-P.y)<3){
  const delta=turn(yaw,angle(P,e));
  close=Math.max(close,clamp((6-dist(P,e))*.33,0,1)*clamp(2-Math.abs(delta)*1.5,0,1))
 }
 combatOffset=mix(combatOffset,close,Math.min(1,dt*5.6));
 const elevation=Math.min(1.06,pitch+.36*combatOffset);
 const bearing=yaw-(portrait?.19:.34)*combatOffset;
 const vx=-sin(bearing)*cos(elevation),vz=cos(bearing)*cos(elevation);
 let back=d;
 for(let i=.19;i<d;i+=.20){
  let x=P.x+vx*i,z=P.z+vz*i,y=P.y+1.1+sin(elevation)*i;
  if(floor(x,z).y>y-.23||pillars.some(c=>c.y+c.h+.12>y&&c.y-.2<y&&(x-c.x)**2+(z-c.z)**2<(c.r+.18)**2)){
   back=Math.max(.06,i-.23);break
  }
 }
 // Pull in immediately at a wall, ease out when the view clears.
 followRange=Math.min(back,mix(followRange,back,Math.min(1,dt*8)));
 back=followRange;
 const lift=clamp((4.5-back)/3.5,0,1);
 camera.fov=(portrait?69:55)+9*lift;camera.updateProjectionMatrix();
 camera.position.set(P.x+vx*back,P.y+1.12+sin(elevation)*back+cameraShake*sin(clock*87)+3.38*lift,P.z+vz*back);
 camera.lookAt(P.x+sin(yaw)*1.8,P.y+1.04,P.z-cos(yaw)*1.8);
 filterLeaves(dt)
}
// ENCOUNTERS
const treasures=[[-5.9,19.8,0],[-24.3,-11.4,2],[27.5,-3.1,3]].map(([x,z,id],i)=>{
 let g=group(scene,x,isles[id].h,z);
 box(g,leather,0,.32,0,1.14,.63,.79);box(g,gold,0,.54,0,1.18,.11,.82);
 for(let s of [-1,1])box(g,bronze,s*.4,.38,0,.12,.78,.82);
 let gem=put(g,gemGeo,basic(0xffdb6a),0,1,0,.155,.27,.155);
 return {x,z,id,g,gem,i}
});
const gate=group(scene,0,2,-20.42);
for(let s of [-1,1])column(gate,2.65*s,0,0,3.2,.33);
const gateLight=box(gate,new T.MeshBasicMaterial({transparent:true,opacity:.48,color:0x83fff3,depthWrite:false}),0,1.54,0,4.93,3.12,.19);
const sparks=Array.from({length:14},()=>{const m=put(scene,gemGeo,basic(0xffc537),0,0,0);m.visible=false;return m});
let sparkIndex=0;
function burst(x,y,z,c){
 for(let j=0;j<7;j++){
  const p=sparks[sparkIndex++%sparks.length];p.material.color.setHex(c);p.position.set(x,y,z);
  p.visible=true;p.userData={life:.33,dx:4*sin(j*2.4),dz:4*cos(j*2.4),dy:2+j*.72}
 }
}
const beamGeometry=new T.RingGeometry(.94,1,52);
function wave(e){
 const m=put(scene,beamGeometry,new T.MeshBasicMaterial({color:0xffae45,side:T.DoubleSide}),e.x,e.y+.13,e.z);
 m.rotation.x=-PI/2;rings.push({m,x:e.x,z:e.z,y:e.y,r:.12,hit:false})
}
const boltFront=basic(0xff641d),boltBack=basic(0x73fff2);
function shoot(e,off){
 const a=e.a+off,d=dist(P,e),m=put(scene,gemGeo,boltFront,e.x,e.y+.63,e.z,.245,.22,.46);m.rotation.y=-a;
 shots.push({m,dx:sin(a)*9,dz:-cos(a)*9,dy:(P.y+.96-m.position.y)*9/Math.max(1,d),e,back:false,life:3.1})
}
function clearFx(){
 for(let s of shots)scene.remove(s.m);
 for(let o of rings){scene.remove(o.m);o.m.material.dispose()}
 rings.length=shots.length=0;
 for(let p of sparks)p.visible=false
}
function updateFx(dt){
 for(let p of sparks)if(p.visible){
  const f=p.userData;f.life-=dt;f.dy-=21*dt;p.position.x+=f.dx*dt;p.position.y+=f.dy*dt;p.position.z+=f.dz*dt;
  p.visible=f.life>0;p.scale.setScalar(Math.max(.001,f.life*.35))
 }
 for(let i=rings.length-1;i>=0;i--){
  const w=rings[i];w.r+=dt*7.2;w.m.scale.setScalar(w.r);
  if(!w.hit&&Math.abs(w.r-dist(P,w))<.5&&P.y<w.y+.54&&P.y>w.y-.3){
   hurt(19,w,false);w.hit=true
  }
  if(w.r>10.4){scene.remove(w.m);w.m.material.dispose();rings.splice(i,1)}
 }
 for(let i=shots.length-1;i>=0;i--){
  let b=shots[i],q=b.m.position;
  q.x+=b.dx*dt;q.z+=b.dz*dt;q.y+=b.dy*dt;b.life-=dt;b.m.rotation.z+=dt*10;
  if(b.back){
   if(dist(q,b.e)<1.26&&b.e.hp>0){strike(b.e,36,true);b.life=0}
  }else if(dist(q,P)<.78&&q.y>P.y+.08&&q.y<P.y+2.06){
   if(hurt(14,b.e,true)==='return'){
    b.back=true;let a=angle(q,b.e);b.dx=sin(a)*22;b.dz=-cos(a)*22;
    b.dy=(b.e.y+.44-q.y)*22/Math.max(.5,dist(q,b.e));b.life=1.3;b.m.material=boltBack
   }else b.life=0
  }
  if(b.life<=0||q.y<floor(q.x,q.z).y||pillars.some(c=>q.y<c.y+c.h&&dist(q,c)<c.r)){scene.remove(b.m);shots.splice(i,1)}
 }
}
const armorRing=group(scene);
for(let i=0;i<7;i++){
 const a=TAU*i/7;
 const plate=put(armorRing,gemGeo,basic(i%2?0x3ddffd:0x7af6ee),sin(a)*2.06,0,cos(a)*2.06,.24,.63,.26);
 plate.rotation.y=a
}
armorRing.visible=false;
function spawnFoes(){
 if(!foes.length)for(let [type,id,x,z,max,name] of placements){
  const art=monster(type),size=type==='king'?1.72:type==='iron'?1.2:1;
  art.g.scale.setScalar(size);
  foes.push({type,id,ox:x,oz:z,max,name,art,size,r:.77*size,shade:shade(scene,x,0,z,size*1.12,size*.77)})
 }
 for(const e of foes){
  Object.assign(e,{hp:marks&(1<<(e.id-1))?0:e.max,x:e.ox,y:isles[e.id].h,z:e.oz,a:PI,phase:'idle',turn:0,time:.75,ttl:1,hit:false});
  e.ward=false;e.gates=0;
  drawFoe(e)
 }
}
function visible(e){return e.hp>0&&(e.id!==4||marks===7)}
function drawFoe(e){
 const show=visible(e);e.art.g.visible=e.shade.visible=show;
 if(e.type==='king'){
  armorRing.visible=show&&e.ward;
  if(armorRing.visible){armorRing.position.set(e.x,e.y+1.45+.13*sin(clock*4),e.z);armorRing.rotation.y=clock*1.9}
 }
 if(!show)return;
 e.art.g.position.set(e.x,e.y,e.z);e.art.g.rotation.y=-e.a;
 e.shade.position.set(e.x,isles[e.id].h+.075,e.z);
 e.art.pose(clock,e.phase==='wind'?1-e.time/e.ttl:0,e.phase==='strike'?1:0,e.phase==='stun')
}
function setPhase(e,phase,duration){e.phase=phase;e.ttl=e.time=duration}
function strike(e,dmg,counter){
 if(!visible(e))return;
 if(e.type==='king'&&floor(P.x,P.z).id!==4)return;
 if(e.ward){
  if(!counter){beep(750,.08);return}
  e.ward=false;burst(e.x,e.y+1.3,e.z,aqua)
 }
 if(e.type==='iron'&&tide>.48&&!counter){say('海水护甲 · 退潮破甲',1);beep(740);return}
 if(e.type==='kite'&&tide<.55&&!counter&&P.y<isles[3].h+1.04){say('涨潮让逐浪鳐降下来',1);return}
 if(e.type==='king'&&e.phase==='wind'&&e.kind==='wave'&&!counter)dmg=Math.ceil(dmg*.42);
 if(counter||e.phase==='stun')dmg=Math.ceil(dmg*1.34);
 e.hp=Math.max(0,e.hp-dmg);
 if(e.type==='king'&&e.gates<2&&e.hp<=150-e.gates*85){
  e.hp=150-e.gates*85;e.gates++;e.ward=true;setPhase(e,'idle',.62);
  say('潮甲合拢',1.15);beep(290,.4,'sine',98)
 }
 burst(e.x,e.y+e.size*.6,e.z,counter?aqua:gold);
 cameraShake=counter?.10:.052;beep(140,.12,'triangle',34);
 if(e.hp<=0){
  drawFoe(e);P.hp=Math.min(maxhp(),P.hp+12);P.st=100;
  if(e.type==='king'){victory();return}
  if(!foes.some(f=>f.id===e.id&&visible(f)))say('守卫已倒下 · 靠近日印',2.1);
  return
 }
 if(counter){setPhase(e,'stun',1.24);say('破绽 · 趁现在追击',.86)}
 else if(chain===3&&e.type!=='king'&&e.phase!=='stun')setPhase(e,'stun',.45)
}
function hurt(n,from,blockable=true){
 if(mode!=='play')return;
 if(P.inv>0){
  if(evadeWindow>0&&P.roll>0){
   evadeWindow=0;counterTime=1.48;P.st=Math.min(100,P.st+14);
   burst(P.x,P.y+.87,P.z,aqua);beep(422,.28,'sine',922);
   say('踏浪 · 追上去反斩',1.08)
  }
  return
 }
 if(P.guard&&blockable&&Math.abs(turn(P.a,angle(P,from)))<1.62){
  if(parry>0){
   P.inv=.35;P.st=Math.min(100,P.st+24);parry=0;burst(P.x,P.y+1,P.z,aqua);beep(600,.21,'sine',1060);
   if(from.type==='kite'){say('反射',1);return 'return'}
   strike(from,12,true);return
  }
  if(P.st>=18){useStamina(18);P.inv=.29;beep(198,.1);return}
 }
 P.hp=Math.max(0,P.hp-n);P.hit=.35;P.inv=.82;cameraShake=.18;runHits++;
 beep(113,.23,'sawtooth',32,.043);
 if(P.hp<=0)defeat()
}
function enemyStep(e,dt){
 if(!visible(e))return;
 const king=e.type==='king',fly=e.type==='kite',iron=e.type==='iron';
 const loc=isles[e.id],d=dist(P,e),rage=king&&e.hp<e.max*.5;
 e.y=loc.h+(fly?mix(2.68,.68,tide)+.15*sin(clock*3):0);
 if(dist(P,loc)>loc.r+.5||Math.abs(P.y-loc.h)>3.3||(king&&floor(P.x,P.z).id!==4)){
  if(e.phase!=='idle')setPhase(e,'idle',.7);
  if(map(e.x-e.ox,e.z-e.oz)>.2){e.x+=(e.ox-e.x)*dt;e.z+=(e.oz-e.z)*dt}
  drawFoe(e);return
 }
 e.time-=dt;
 if(e.phase==='idle'){
  e.a+=clamp(turn(e.a,angle(e,P)),-dt*4.3,dt*4.3);
  let speed=king?3.45:iron?2.64:3.28;
  const reach=king?3.4:2.14,gap=fly?6:reach-.25;
  const move=fly&&d<3?-2.3:d>gap?speed:0;
  collide(e,sin(e.a)*move*dt,-cos(e.a)*move*dt,e.r);
  if(e.time<=0&&(fly||d<reach||(king&&d<8))){
   e.kind=fly?'bolt':king?(e.turn%3===1?'wave':d>3.6||e.turn%3===2?'rush':'claw'):iron&&e.turn%2===0?'rush':'claw';
   e.turn++;e.hit=false;setPhase(e,'wind',(e.kind==='wave'?1.12:fly?.9:iron?.9:.7)*(rage?.73:1))
  }
 }else if(e.phase==='wind'){
  if(e.time>e.ttl*.5)e.a=angle(e,P);
  // The sun's flash interrupts a giant's gathering shock wave.
  if(king&&(e.kind==='wave'||e.ward)&&switched>0&&e.time<.52){strike(e,14,true);switched=0}
  else if(e.time<=0){
   if(e.kind==='wave'){wave(e);setPhase(e,'recover',1.25);beep(138,.48,'triangle',33)}
   else if(fly){shoot(e,0);if(e.turn%2===0){shoot(e,-.31);shoot(e,.31)}setPhase(e,'recover',.93)}
   else {setPhase(e,'strike',e.kind==='rush'?.45:.24);beep(185,.13)}
  }
 }else if(e.phase==='strike'){
  if(e.kind==='rush')collide(e,sin(e.a)*dt*12,-cos(e.a)*dt*12,e.r);
  if(!e.hit&&dist(P,e)<e.r+(e.kind==='rush'?.88:1.63)&&Math.abs(turn(e.a,angle(e,P)))<1.47&&P.y-e.y<1.63){
   e.hit=true;hurt(king?24:iron?18:13,e)
  }
  if(e.time<=0)setPhase(e,'recover',rage?.52:.8)
 }else if(e.time<=0)setPhase(e,'idle',.23);
 drawFoe(e)
}
function progress(){
 let here=floor(P.x,P.z).id;
 if(here===4&&marks!==7){spawn(1);tell('灯塔封锁 · 先集齐三枚日印');return}
 for(const t of treasures){
  t.g.visible=!(bonus&(1<<t.i));t.gem.rotation.y=clock*1.9;
  if(t.g.visible&&here===t.id&&dist(P,t)<1.2){
   bonus|=1<<t.i;P.hp=maxhp();chime();say('琥珀果 · 生命上限 +15');persist()
  }
 }
 for(let i=0;i<3;i++)if(!(marks&(1<<i))&&here===i+1&&dist(P,altars[i])<1.58&&!foes.some(e=>e.id===here&&e.hp>0)){
  marks|=1<<i;anchor=i+1;P.hp=maxhp();P.st=100;chime();persist();
  say(marks===7?'三印合一 · 灯塔已开启':'取得日印  '+count(marks)+' / 3',2.15)
 }
}
function destination(){
 let id=floor(P.x,P.z).id;
 if(id>=1&&id<=3&&!(marks&(1<<(id-1))))return id;
 if(!(marks&1))return 1;
 if(marks===7)return 4;
 if(!(marks&4)&&P.x>6)return 3;
 return !(marks&2)?2:3
}
function goal(){
 let id=destination();
 if(P.z>5)return isles[1];
 if(P.x<-13&&id!==2||P.x>16&&id!==3)return isles[1];
 return id===4?foes[4]:altars[id-1]
}
// PLAYER INTERFACE
for(let i=0;i<5;i++)$('health').innerHTML+='<i><b></b></i>';
function hud(){
 const area=floor(P.x,P.z).id,where=destination(),g=goal(),i=count(marks);
 const hp=maxhp();Array.from($('health').children).forEach((n,k)=>n.firstChild.style.width=clamp(P.hp/hp*5-k,0,1)*100+'%');
 $('health').title=Math.ceil(P.hp)+' / '+hp;
 $('energy').firstChild.style.width=P.st+'%';
 $('tidetxt').textContent=swap>.25?(highTide?'涨潮中':'退潮中'):(highTide?'满潮':'低潮')+(touch?'':'   · E');
 const quest='<b>日印 '+i+' / 3</b>'+(i===3?'击败吞潮巨螯':isles[where].name);
 if($('quest').innerHTML!==quest)$('quest').innerHTML=quest;
 focus=null;let best=13;
 for(let e of foes){
  if(!visible(e)||dist(P,isles[e.id])>isles[e.id].r+.8)continue;
  const d=dist(P,e)-(e.phase==='wind'?2:0);
  if(d<best){focus=e;best=d}
 }
 $('foe').hidden=!focus;
 if(focus){
  const e=focus;
  $('foename').textContent=e.name+'   '+e.hp+' / '+e.max;
  $('enemyhp').firstChild.style.width=e.hp/e.max*100+'%';
  $('tell').textContent=e.phase==='stun'?'失衡 · 追击':e.phase==='wind'?{rush:'冲撞 · 横闪',wave:'震浪 · 跳起或切换潮汐',claw:'举钳 · 看准时机格挡',bolt:'飞刺 · 及时格挡可反射'}[e.kind]:''
 }
 const q=new T.Vector3(g.x,g.y!==undefined?g.y+2.1:(isles[where]?.h||2)+2.7,g.z);
 camera.updateMatrixWorld();q.project(camera);
 const back=q.z>1,delta=turn(yaw,angle(P,g));
 $('way').hidden=!!focus||dist(P,g)<2;
 $('way').style.left=(back?(delta<0?6:94):clamp(50+q.x*50,6,94))+'%';
 $('way').style.top=(back?50:clamp(50-q.y*50,23,68))+'%';
 $('distance').textContent=(back?(delta<0?'‹ ':'› '):'')+Math.round(dist(P,g))+' m';
 let hint='';
 if(area===0&&P.z<11.6)hint=highTide?'退潮，让石路露出水面':'沿着石路前行，到岸边时跳上去';
 else if(area===0)hint=touch?'左手移动，右手拖动视角':'按 W 前行 · 靠近岸边按空格跳上去';
 else if(area===6)hint=highTide?'快上岸！':'靠近石岸时跳上去';
 else if(area===5)hint=highTide?'向岸边跳跃':'切换到涨潮，让浮台升起';
 else if(focus){
  if(focus.ward)hint=focus.phase==='wind'?'现在切换潮汐，击碎潮甲！':'潮甲 · 等它蓄力再切换潮汐，或精准格挡';
  else if(focus.type==='iron'&&tide>.48)hint='退潮可以剥离它的护甲';
  else if(focus.type==='kite'&&tide<.55)hint='涨潮时，逐浪鳐会降到低空';
  else if(focus.type==='king'&&focus.kind==='wave'&&focus.phase==='wind')hint='切换潮汐打断蓄力';
  else if(area===1)hint=touch?'按住挥刀连斩，举钳时格挡':'按住左键连斩 · 举钳时按 K 格挡';
 }else if(area>=1&&area<=3&&!(marks&(1<<(area-1))))hint='走进金环，收取日印';
 else if(area===1&&marks===7)hint='退潮后沿北侧石路，前往灯塔';
 else if(area===1&&where===3)hint='东侧木台能随潮水升降';
 else if(area===1&&where===2)hint='向左走，退潮时可通过西侧石路';
 else if(area===3)hint='乘西侧浮台返回中央岛';
 else if(area===2)hint='沿东侧石路返回中央岛';
 if(counterTime>0)hint=touch?'踏浪反斩 · 点挥刀可破甲':'踏浪反斩 · 左键追击可破甲';
 $('hint').textContent=warnTime>0?warning:hint;
}
function resetControls(){keys.clear();sticky.x=sticky.z=0;drag=null;$('pad').firstChild.style.transform='';P.guard=false}
function panel(tag,title,copy,buttons){
 resetControls();mode='menu';$('veil').hidden=false;$('small').textContent=tag;
 document.querySelector('h2').textContent=title;$('copy').innerHTML=copy;$('choices').replaceChildren();
 for(const [name,fn] of buttons){let b=document.createElement('button');b.textContent=name;b.onclick=fn;if(!$('choices').children.length)b.className='action';$('choices').appendChild(b)}
}
function showMode(s){
 $('veil').hidden=true;mode=s;$('title').hidden=s!=='title';$('hud').hidden=s!=='play';$('menu').hidden=s!=='play';
 $('hit').style.opacity=0;resetControls();
 if(s==='title'){
  saved=load();$('go').firstChild.textContent=saved&&!saved.won?'继续冒险':saved?'再次启程':'开始冒险';
  $('new').hidden=!saved||saved.won;
  P.x=0;P.z=14.6;P.y=2.05;P.a=0;foot.visible=true;slashMesh.visible=false;
  tide=0;marks=0;gate.visible=true;clearFx();placeHero();titleCam();filterLeaves(0,true);
  armorRing.visible=false;for(let e of foes)e.art.g.visible=e.shade.visible=false
 }else{chase();hud()}
}
function start(s){
 audioStart();instance++;marks=s?.marks||0;bonus=s?.bonus||0;won=false;anchor=s?.anchor||0;
 gameTime=s?.seconds||0;runHits=s?.hits||0;pitch=.37;warnTime=bannerTime=0;switched=parryLock=combatOffset=0;followRange=10;
 $('notice').textContent='';highTide=anchor===3;tide=+highTide;swap=0;clearFx();
 spawn(anchor,true);spawnFoes();showMode('play');persist();beep(392,.25,'sine',523);
}
function resume(){showMode('play')}
function help(back){
 panel('TIDEWALKER   /   FIELD GUIDE','潮汐手册',
 '<strong>目标</strong>　击败三座岛上的守卫，走进金环收取日印，再去北方灯塔挑战巨螯。\n\n'+
 '<strong>潮汐</strong>　退潮露出石路，涨潮托起东侧木台。走近岸边再跳。涨潮能让逐浪鳐降到低空，退潮能让沧甲卫失去护甲。\n\n'+
 (touch?'左摇杆移动，右侧滑动看四周。「转向」对准目标。按住挥刀可连斩，点格挡可弹反。':
 '<strong>移动</strong>　WASD 行走，右键拖动转视角，C 转向目标。空格跳，Shift 闪避，E 切换潮汐。\n\n<strong>战斗</strong>　按住左键或 J 三连斩。正面按 K 格挡，命中前一瞬按下可反击或弹回飞刺。')+
 '\n\n<strong>踏浪反斩</strong>　在攻击即将碰到你的瞬间闪避，趁青光亮起靠近敌人挥刀。下一刀能击碎潮甲。\n\n靠近金色宝箱提升生命。抵达新岛及收取日印后自动保存。',[['知道了',back]])
}
function pause(){
 if(mode!=='play')return;
 panel('TIDEWALKER   /   PAUSE','稍作休息','日印 '+count(marks)+' / 3　·　宝箱 '+count(bonus)+' / 3\n最近上岸地点　'+isles[anchor].name,
 [['继续',resume],['玩法',()=>help(()=>{resume();pause()})],[$('fps').hidden?'显示帧率':'隐藏帧率',()=>{$('fps').hidden=!$('fps').hidden;resume()}],['返回标题',()=>{persist();showMode('title')}]])
}
function defeat(){
 persist();panel('TIDEWALKER   /   RETRY','浪潮未息','已保存日印和宝箱。再次挑战时，你和守卫都会恢复。',[['回到最近的岸边',()=>start(saved)],['返回标题',()=>showMode('title')]])
}
function victory(){
 won=true;persist();chime();const sec=Math.floor(gameTime);
 panel('TIDEWALKER   /   SUNRISE','灯塔重明','吞潮巨螯沉入海底，白帆岬重新看到了引航的光。\n\n日印 3 / 3　·　宝箱 '+count(bonus)+' / 3\n用时 '+Math.floor(sec/60)+' 分 '+sec%60+' 秒　·　受击 '+runHits+' 次',[['再来一次',()=>start(null)],['返回标题',()=>showMode('title')]])
}
$('go').onclick=()=>start(saved?.won?null:saved);
$('new').onclick=()=>panel('TIDEWALKER','重新启程？','这会替换《逆潮行者》当前的冒险记录。',[['保留进度',()=>showMode('title')],['重新开始',()=>start(null)]]);
$('help').onclick=()=>help(()=>showMode('title'));
$('menu').onclick=pause;
$('audio').onclick=()=>{soundOn=!soundOn;$('audio').classList.toggle('off',!soundOn);if(soundOn){audioStart();beep()}};
$('screen').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}};
let drag=null,stickId=null;
const cnv=$('sea');
function push(key){
 if(mode!=='play'||keys.has(key))return;
 keys.add(key);act(key)
}
addEventListener('keydown',e=>{
 if(e.repeat)return;
 if(e.code==='Escape'){
  if(mode==='play')pause();else if(mode==='menu'&&!won&&P.hp>0)$('choices').firstChild.click();return
 }
 if(e.code==='F8'){$('fps').hidden=!$('fps').hidden;return}
 if(mode==='title'&&e.code==='Enter'){e.preventDefault();$('go').click();return}
 if(mode==='play'){if(e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault();push(e.code)}
});
addEventListener('keyup',e=>keys.delete(e.code));
addEventListener('blur',pause);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
addEventListener('pagehide',()=>{if(mode==='play')persist()});
cnv.oncontextmenu=e=>e.preventDefault();
cnv.onpointerdown=e=>{
 if(mode!=='play')return;
 cnv.setPointerCapture(e.pointerId);
 if(e.pointerType==='mouse'&&e.button===0)push('KeyJ');else drag={x:e.clientX,y:e.clientY,id:e.pointerId}
};
cnv.onpointermove=e=>{
 if(!drag||e.pointerId!==drag.id)return;
 yaw+=(e.clientX-drag.x)*.006;pitch=clamp(pitch+(e.clientY-drag.y)*.004,-.04,1.05);
 drag.x=e.clientX;drag.y=e.clientY
};
cnv.onpointercancel=cnv.onpointerup=e=>{if(drag?.id===e.pointerId)drag=null;if(e.pointerType==='mouse')keys.delete('KeyJ')};
addEventListener('mouseup',e=>{if(e.button===0)keys.delete('KeyJ');if(e.button===2)drag=null});
for(let b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);push(b.dataset.key)};
 b.onpointercancel=b.onlostpointercapture=b.onpointerup=()=>keys.delete(b.dataset.key)
}
const pad=$('pad');
pad.onpointerdown=e=>{e.preventDefault();stickId=e.pointerId;pad.setPointerCapture(stickId);pad.onpointermove(e)};
pad.onpointermove=e=>{
 if(e.pointerId!==stickId)return;
 const r=pad.getBoundingClientRect(),x=e.clientX-r.left-r.width/2,z=e.clientY-r.top-r.height/2;
 const d=Math.max(r.width*.31,map(x,z));sticky.x=x/d;sticky.z=z/d;
 pad.firstChild.style.transform='translate('+sticky.x*r.width*.28+'px,'+sticky.z*r.width*.28+'px)'
};
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=()=>{sticky.x=sticky.z=0;stickId=null;pad.firstChild.style.transform=''};
function tick(dt){
 gameTime+=dt;cameraShake=Math.max(0,cameraShake-dt*.6);
 step(dt);
 for(const e of foes){if(mode!=='play')return;enemyStep(e,dt)}
 if(mode!=='play')return;
 updateFx(dt);if(mode!=='play')return;
 progress();
 warnTime-=dt;bannerTime-=dt;
 if(bannerTime<=0&&$('notice').textContent)$('notice').textContent='';
}
let old=performance.now(),hudTimer=0,fpsSince=0,frames=0,lowCount=0,highCount=0;
function frame(now){
 requestAnimationFrame(frame);
 if(mode==='menu'||document.hidden){old=now;fpsSince=0;frames=0;return}
 if(mode==='title'&&now-old<32)return;
 const dt=clamp((now-old)*.001,0,.075);old=now;clock+=dt;
 if(mode==='play'){
  let n=Math.max(1,Math.ceil(dt*100));for(let j=0;j<n&&mode==='play';j++)tick(dt/n);
  heroDraw();chase(dt);hudTimer-=dt;if(hudTimer<=0){hudTimer=.065;hud()}
  $('hit').style.opacity=String(P.hit*2.1);
  if(!fpsSince)fpsSince=now;
  frames++;
  if(now-fpsSince>=1000){
   const fps=Math.round(frames*1000/(now-fpsSince));frames=0;fpsSince=now;
   $('fps').textContent=fps+' FPS';
   lowCount=fps<45?lowCount+1:0;highCount=fps>=57?highCount+1:0;
   if(lowCount>=2||highCount>=6){
    const next=clamp(pixelCap+(lowCount>=2?-190000:90000),710000,1280000);
    if(next!==pixelCap){pixelCap=next;resize()}lowCount=highCount=0
   }
  }
 }else{
  fpsSince=frames=0;titleCam();placeHero()
 }
 environment(clock,tide,marks);gate.visible=marks!==7;
 renderer.render(scene,camera)
}
showMode('title');requestAnimationFrame(frame);
