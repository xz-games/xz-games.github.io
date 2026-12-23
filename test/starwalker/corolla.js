'use strict';
// Touch and keyboard use the same landing window. A jump pressed just before
// impact is buffered, but holding the glider never spends the rebound.
const corolla=(()=>{
 const lesson='绽翼 · 空中近战下劈，落地接跳跃。弹起并放出追敌花瓣，冷却 6 秒';
 const buds=[[-6,-5.5],[7.35,-3],[-2.1,8]].map(([x,z])=>({x,z:pollenCourt.z+z,y:pollenCourt.y}));
 const byRoad=[2610,2665,2720,2775].map((z,i)=>({x:1.25*sin(i*3.7),z}));
 for(let j=-30;j<=30;j++)if(j)byRoad.push({x:j*85,z:petalRoad(j*85)});
 for(const p of byRoad){p.y=ground(p.x,p.z);p.next=0}
 const pool=[],darts=[];
 let below=null,armed=0,cool=0,queued=0,bloom=0;
 const inCourt=()=>Math.abs(P.z-pollenCourt.z)<28&&Math.abs(P.x)<28&&flat(P,pollenCourt)<28;
 const reached=p=>flat(P,p)<10.4;
 function reset(){
  armed=cool=queued=bloom=0;below=null;
  for(const d of darts)d.g.visible=false;
  for(const g of pool)g.visible=false;
  for(const p of byRoad)p.next=0
 }
 function build(g){
  const b=inkwork.buffer(),forest=[];
  for(const k of [-1,1]){
   const arch=group(g,0,0,k*18);
   parish.portal(arch,0,pollenCourt.z+k*18,6.3,1.44);
   for(const side of [-1,1]){
    for(let j=0;j<6;j++){
     const x=k*(14+j*2.28+sin(j*4+side)*1.53),z=side*(23-j*3.32+k*cos(j*3)),h=1.57+.46*sin(j*2+side);
     forest.push([x,0,z,h,lanternWood,j]);
     solid(x,pollenCourt.z+z,.55*h,5.78*h);
     petalArt.disc(b,x,6.01*h,z,h*1.62,.98)
    }
    for(let j=0;j<4;j++){
     const x=k*(11+.65*j),z=side*(5+j*3);
     petalArt.stand(g,b,x,z);solid(x,pollenCourt.z+z,.4,2.36)
    }
   }
  }
  inkwork.surface(g,b,'hearth');greenery.grove(g,forest);
  hearthArt.medallion(g,2.23,.062);
  for(const p of buds){
   const f=p.g=group(g,p.x,0,p.z-pollenCourt.z);
   shade(f,0,.063,0,1.85,1.44);
   p.art=petalArt.flower(f,2.25,true);
   p.art.material=p.art.material.clone();
   const halo=p.arc=ring(f,basic(gold),0,.084,0,2.62,.018);halo.rotation.x=PI/2;
   solid(p.x,p.z,.37,2.55)
  }
 }
 function draw(t){
  pollenCourt.emblem.visible=false;
  for(const p of buds){
   const lit=reached(p)||bloom>0||finished(pollenCourt);
   p.arc.visible=lit;p.arc.scale.setScalar(2.58+.13*cos(3*t+p.x));
   const size=(lit?1:.68)+.035*sin(3*t+p.x)+.17*bloom;
   p.art.scale.set(size,1+.065*sin(2*t+p.z),size);
   p.art.material.color.setHex(lit?0xffffff:0x9171a7).multiplyScalar(lit?1.36:1)
  }
 }
 function trail(t){
  below=null;let i=0;
  if(P.z>2510)for(const p of byRoad){
   if(Math.abs(P.x-p.x)>90||Math.abs(P.z-p.z)>90||p.next>t||flat(P,p)>90)continue;
   if(!pool[i]){const g=group(scene);petalArt.flower(g,1.83);pool.push(g)}
   const v=pool[i++];
   v.visible=true;v.position.set(p.x,p.y-.04,p.z);v.scale.y=.85+.13*sin(t*3+p.x);
   if(flat(P,p)<2.36&&Math.abs(P.y-p.y)<1.12)below=p
  }
  for(;i<pool.length;i++)pool[i].visible=false
 }
 function release(){
  const practice=inCourt()&&!finished(pollenCourt);
  armed=queued=0;P.vy=17.6;P.jumps=1;P.grounded=false;P.diving=false;P.surf=Math.max(P.surf,.32);
  P.inv=Math.max(P.inv,.22);
  pulse(P,0xffc457,practice?10.4:4.9,.44);burst(point(P),gold);beep(430,.35,'sine',1290);
  if(practice){
   P.st=maxmp();
   const n=buds.filter(reached).length;
   if(n===3){bloom=1;finish(pollenCourt)}
   else tell('回应 '+n+'/3 · 找到三朵花都亮起的位置再下劈',2)
  }else cool=6;
  const source=point(P),targets=practice?buds.filter(reached):
   active.filter(e=>visible(e)&&flat(P,e)<13&&Math.abs(P.y-e.y)<5.4).sort((a,b)=>flat(P,a)-flat(P,b));
  for(let j=0;j<3;j++){
   if(!darts[j]){
    const g=group(scene);petalArt.flower(g,.46);darts.push({g})
   }
   const d=darts[j],a=yaw+j*TAU/3;
   d.g.visible=true;d.g.position.set(source.x,source.y,source.z);
   d.t=0;d.from=source;d.enemy=practice?null:targets[j];
   d.to=targets[j]||{x:P.x+sin(a)*4,z:P.z-cos(a)*4,y:P.y+2.7};
   d.a=a
  }
 }
 function press(){
  if(P.diving&&(finished(pollenCourt)&&cool<=0||inCourt()&&!finished(pollenCourt))){
   queued=.22;return true
  }
  if(!P.grounded||P.mounted||P.roll||P.attack>0)return false;
  if(armed>0){release();return true}
  if(!below||below.next>clock||flat(P,below)>2.36)return false;
  below.next=clock+6;below=null;P.vy=18;P.grounded=false;P.jumps=1;P.wind=Math.max(4.65,P.wind);
  pulse(P,gold,3,.32);beep(441,.35,'sine',1200);say('借花起跳 · 顺风疾行',.92);return true
 }
 function land(){
  if(!(inCourt()&&!finished(pollenCourt))&&(!finished(pollenCourt)||cool>0))return;
  armed=.62;
  if(queued>0)release()
 }
 function tick(dt){
  armed=Math.max(0,armed-dt);cool=Math.max(0,cool-dt);queued=Math.max(0,queued-dt);bloom=Math.max(0,bloom-dt);
  for(const d of darts){
   if(!d.g.visible)continue;
   const u=d.t=Math.min(1,d.t+dt*2.2),f=sin(u*PI),p=d.from,q=d.to;
   d.g.rotation.set(u*PI+.64,u*10,d.a);
   d.g.position.set(mix(p.x,q.x,u)+f*1.73*sin(d.a),mix(p.y,q.y+(d.enemy ? .88 : 1.86),u)+3.34*f,mix(p.z,q.z,u)-1.73*f*cos(d.a));
   if(u<1)continue;
   d.g.visible=false;
   const e=d.enemy;
   if(e&&visible(e)&&flat(e,p)<16){
    const cold=e.slow>0;
    strike(e,(cold?23:15)*might(),false);
    e.root=Math.max(e.root||0,e.r>1?.37:1.14);burst(point(e),gold)
   }
  }
 }
 function hint(){
  if(armed>0)return touch?'现在点跳跃 · 绽翼':'现在按空格 · 绽翼';
  if(inCourt()){
   if(finished(pollenCourt))return bannerTime>0?'':cool>0?'绽翼 · '+Math.ceil(cool)+' 秒后可用':'绽翼 · 高处下劈，落地再跳';
   const count=buds.filter(reached).length;
   return count<3?'花开 '+count+'/3 · 移向三朵金花的中心':touch?'花开 3/3 · 连跳两次，点下劈，落地再跳':'花开 3/3 · 连跳两次，高处按 F 下劈，落地再跳'
  }
  if(below&&P.grounded)return '站在金花上起跳 · 获得疾行';
  return ''
 }
 return {build,draw,trail,press,tick,land,hint,reset,lesson,ready:()=>armed>0}
})();
