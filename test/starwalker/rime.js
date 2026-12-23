'use strict';
// A third press always means a deliberate new jump. Holding jump still glides.
const rime=(()=>{
 const cost=14,blue=0x87edff;
 const lesson='霜翎 · 二段跳后再跳一次，升空并冰封附近敌人，每次离地限用一次';
 const notes=[[0,9],[-12,-4],[12,-4]].map(([dx,dz],i)=>({dx,dz,i,x:cairn.x+dx,y:cairn.y,z:cairn.z+dz}));
 const path=[-2495,-2548,-2601,-2654,-2770,-2820,-2870,-2920].map((z,i)=>({x:2.9*sin(i*3+1),z}));
 for(let x=-2280;x<2450;x+=92)if(Math.abs(x)>70)path.push({x,z:-2710+16*sin(x*.019)});
 for(const p of path){p.y=ground(p.x,p.z);p.next=0}
 const complete=n=>finished(cairn)||!!(progress.nests&(1<<n.i));
 const count=()=>notes.filter(complete).length;
 const under=()=>notes.find(n=>flat(P,n)<4.35&&!complete(n));
 const inCourt=()=>Math.abs(P.x)<27&&Math.abs(P.z-cairn.z)<27&&flat(P,cairn)<26;
 const jumpButton=document.querySelector('[data-key="Space"]');
 let used=false,kick=0,near=null,hush=0;
 const routes=[];
 function reset(){
  used=false;kick=0;hush=0;
  for(const p of path)p.next=0;
  for(const n of notes)n.depart=-10;
  for(const v of routes)v.g.visible=false;near=null
 }
 function build(g){
  const arch=group(g,0,0,-16);
  parish.portal(arch,0,cairn.z-16,5.6,1.51);
  const keep=group(scene);
  for(const k of [-1,1]){
   parish.queue(keep,'tower',k*19,cairn.z-12,19,2.21,true);
   parish.queue(keep,'cottage',k*23,cairn.z+4,-k*PI/2,.91,2)
  }
  parish.settle(keep);cairn.houses=keep;
  for(const n of notes){
   const p=group(g,n.dx,0,n.dz);
   hearthArt.medallion(p,2.83,.059);
   n.arc=ring(p,basic(0x3895e8),0,.12,0,3.22,.05);n.arc.rotation.x=PI/2;
   const bird=owlArt(blue);g.add(bird);n.bird=bird;
   n.depart=-10;bird.scale.setScalar(.73)
  }
  const trees=[];
  for(let i=0;i<25;i++){
   const a=i*TAU/25,x=30*sin(a),z=30*cos(a),s=1.02+.74*Math.abs(cos(i*4.8));
   if(Math.abs(x)<5)continue;
   trees.push([x,0,z,s,rimeVale,i]);
   solid(x,cairn.z+z,.24*s,6.58*s)
  }
  greenery.grove(g,trees)
 }
 function draw(t){
  cairn.emblem.visible=false;
  for(const n of notes){
   const done=complete(n),u=done?clamp((t-n.depart)/1.65,0,1):0;
   const f=u*u*(3-2*u),a=t*2.08+n.i*1.6;
   const bird=n.bird;
   const home=n.i===0?[0,9.44]:[n.dx<0?-5.6:5.6,8.89];
   bird.position.set(mix(n.dx+.37*sin(a),home[0],f),mix(1.56+.23*sin(a),home[1],f)+4*sin(PI*u),mix(n.dz+.28*cos(a),-16,f));
   bird.rotation.y=Math.atan2(P.x-bird.position.x,P.z-cairn.z-bird.position.z);
   bird.userData.feathers.forEach((b,i)=>{b.rotation.z=(i?1:-1)*mix(.26+.46*sin(6*a),-1.05,f)});
   n.arc.visible=!done;n.arc.scale.setScalar(.95+.061*sin(a))
  }
 }
 function ready(){
  return !used&&!P.grounded&&P.jumps===2&&!P.diving&&!P.mounted&&!soaring&&!flight&&!tether&&!rally&&!P.roll&&!returnGame
 }
 function flap(){
  if(!ready())return;
  const nest=inCourt()?under():null;
  if(!nest&&!finished(cairn))return;
  if(!nest&&P.st<cost){tell('霜翎需要 14 魔力',1);return}
  used=true;kick=.52;P.vy=13.2;P.surf=Math.max(.32,P.surf);P.jet=0;
  if(!nest){P.st-=cost;P.recover=.53}
  pulse(point(P),blue,5.8,.42);burst(point(P),0xedfcff);
  beep(496,.25,'sine',1115);
  if(nest){
   progress.nests=(progress.nests||0)|(1<<nest.i);
   nest.depart=clock;
   if(count()===3)finish(cairn);
   else{say('雪鸮归巢 · '+count()+'/3',1.35);persist()}
   return
  }
  let found=0;
  // A burst of snow disarms light enemies. Heavy targets only slow briefly.
  for(const e of active)if(visible(e)&&flat(P,e)<=7.4&&Math.abs(P.y-e.y)<7.5){
   e.slow=Math.max(e.slow||0,e.r>1?.65:1.8);
   if(e.r<=1)e.stun=Math.max(e.stun||0,.34);
   arc(point(P),point(e),blue);found++
  }
  say(found?'霜翎 · 冻结 '+found+'，可接奔雷':'霜翎 · 按住跳跃滑翔',1)
 }
 function trail(t){
  if(P.z> -2395){
   if(near)near=null;
   for(const v of routes)v.g.visible=false;
   return
  }
  let i=0;near=null;
  for(const p of path){
   if(Math.abs(p.x-P.x)>96||Math.abs(p.z-P.z)>96||flat(p,P)>96||p.next>t)continue;
   if(!routes[i]){
    const g=group(scene);
    const wings=[-1,1].map(d=>{const root=group(g,.09*d,0,0);mantles.feathers(root,d,false,false,true);return root});
    g.scale.setScalar(.74);routes.push({g,wings})
   }
   const {g,wings}=routes[i++];
   g.visible=true;g.position.set(p.x,p.y+2.52+.18*sin(t*2.5+p.z),p.z);
   g.rotation.y=p.z< -2670?PI/2:0;
   wings.forEach((b,j)=>b.rotation.z=(j?1:-1)*(.26+.42*sin(t*4+p.z)));
   if(flat(p,P)<13)near=p;
   if(!P.grounded&&!soaring&&!flight&&flat(p,P)<3.32&&P.y-p.y>.72&&P.y-p.y<6.7){
    g.visible=false;p.next=t+12;P.wind=Math.max(P.wind,4.3);
    P.st=Math.min(maxmp(),P.st+12);beep(910,.16);burst(point(P),blue);
    if(t>hush){hush=t+5;say('借风 · 加速并恢复魔力',1)}
   }
  }
  for(;i<routes.length;i++)routes[i].g.visible=false
 }
 function tick(dt){kick=Math.max(0,kick-dt);if(P.grounded)used=false}
 function hint(){
  if(inCourt()&&!finished(cairn)){
   const n=under();
   return '雪鸮归巢 '+count()+'/3　'+(!n?'走进雪鸮下方的蓝环':used?'落地后再试':P.jumps===2?'再跳一次，振翅送它回家':(touch?'连点三次跳跃':'连按三次空格')+' · 试用霜翎')
  }
  if(near&&near.next<=clock&&!soaring)return '跳起穿过羽翼 · 借风赶路';
  if(ready()&&finished(cairn))return (touch?'再点跳跃':'再按空格')+' · 霜翎 14 魔力';
  return ''
 }
 function label(){
  const can=ready()&&(finished(cairn)||inCourt()&&under());
  const name=corolla.ready()?'绽翼':can?'霜翎':'跳跃';
  if(jumpButton&&jumpButton.textContent!==name)jumpButton.textContent=name
 }
 return {build,draw,trail,tick,hint,flap,reset,label,lesson,beat:()=>Math.sin(PI*kick/.52)}
})();
