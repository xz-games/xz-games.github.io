'use strict';
// Bell routes reuse the same pull as the midair combat tether.
let tether=null;
const stepBell=()=>progress.bell||0;
const atWeaver=()=>flat(P,weaver)<5&&Math.abs(P.y-weaver.y)<3;
function bellTarget(){
 if(!progress.inSong||finished(chimes))return weaver;
 return bells[stepBell()]||weaver
}
function meetWeaver(){
 const win=finished(chimes);
 P.hp=maxhp();P.st=maxmp();persist();
 const info=win?'城里的四面风铃都响了。我把你的星索织进了城里的长线。用它追击时可以多造成伤害。':
 '我把西街的风织进四口铜铃，最后一根丝却断了。帮我把它们连起来，好让城里的钟声再响起来。\n\n靠近发光的铃，按 E 或点牵引。到达后可在空中继续牵向下一口，落地也能接着走。';
 panel('悬铃城 · 织坊','织线师 · 阿弥',info+'\n\n战斗中，跳起后面朝敌人按互动，可用星索突进。',[[win?'收下祝福':stepBell()?'继续接线':'开始接线',()=>{
  if(!win){progress.inSong=true;tracked=chimes;yaw=P.a=heading(P,bellTarget());pitch=.02}
  resume();persist()
 }],['稍后再来',resume]])
}
function readyBell(){
 const p=bellTarget();
 return p!==weaver&&flat(P,p)<39&&Math.abs(P.y-p.y)<32?p:null
}
function clearTether(){
 if(tether)scene.remove(tether.cord);
 tether=null
}
function hookTo(p,enemy=false){
 if(tether||flight||!p||P.attack||P.roll)return;
 if(enemy&&P.lineCd>0){tell('星索还需 '+P.lineCd.toFixed(1)+' 秒',.68);return}
 const d=flat(P,p);
 if(enemy&&d<2.8)return;
 const cord=box(scene,glow(0xffe8a2),0,0,0,.075,.075,1);
 tether={target:p,enemy,cord,x:P.x,y:P.y,z:P.z,duration:clamp(d/46,.27,.75),time:0};
 if(enemy)P.lineCd=finished(chimes)?4:6;
 P.a=yaw=heading(P,p);P.vy=P.surf=P.jet=P.snared=0;P.grounded=false;P.jumps=1;
 P.guard=false;P.inv=Math.max(P.inv,.26);beep(430,.24,'triangle',1160)
}
function pullTime(dt){
 const a=tether,p=a.target;
 if(a.enemy&&!visible(p)){clearTether();return}
 const t=clamp((a.time+=dt)/a.duration,0,1),k=1-(1-t)*(1-t);
 const d=flat(a,p),approach=a.enemy?clamp(1-(p.r+.85)/Math.max(.1,d),0,1):1;
 const x=mix(a.x,p.x,k*approach),z=mix(a.z,p.z,k*approach);
 const y=mix(a.y,p.y,k)+sin(PI*k)*(a.enemy?1.4:3.7);
 if(!unblocked(x,z,y,.33)||ground(x,z)>y+.39){clearTether();tell('星索被挡住了',.78);return}
 Object.assign(P,{x,y,z});
 const h=p.y+(a.enemy?1.2:4.33);
 a.cord.position.set((p.x+x)/2,(h+y+1)/2,(p.z+z)/2);a.cord.lookAt(p.x,h,p.z);
 a.cord.scale.z=Math.hypot(p.x-x,h-y-1,p.z-z);
 if(t<1)return;
 clearTether();P.vy=a.enemy?4:6;P.jumps=1;P.surf=.76;
 if(a.enemy){
  const clash=p.phase==='aim';if(clash){p.phase='rest';p.timer=.72}
  burst(point(p),gold);strike(p,(finished(chimes)?28:19)*might(),true);
  if(clash)say('星索 · 打断蓄力',1.2);
  return
 }
 progress.bell=stepBell()+1;beep([523,659,784,1047][p.i],.48,'sine',760+p.i*100);
 pulse(p,0xffed8a,4,.47);
 if(stepBell()===bells.length){
  finish(chimes);say('四铃齐鸣 · 星索伤害提高，冷却缩至 4 秒',3);
  yaw=P.a=heading(P,weaver);pitch=.43
 }else{
  yaw=P.a=heading(P,bellTarget());pitch=.12;
  say('风铃 '+stepBell()+' / 4',1.2);persist()
 }
}
function lineHint(){
 const k=touch?'牵引':'E',reach=readyBell(),foe=!P.grounded&&aimed(27,.79);
 if(!flight)document.querySelector('#touch [data-key="KeyE"]').textContent=soaring?'离开':reach||foe?'牵引':!P.grounded&&progress.lifts&&!race&&!linkTrial&&!duel?'乘岚':'互动';
 if(tether)return '正在牵引';
 if(reach)return k+' · 牵向第 '+(stepBell()+1)+' 口铃';
 if(atWeaver())return (touch?'互动':'E')+' · 与织线师交谈';
 if(foe)return P.lineCd>0?'星索 '+P.lineCd.toFixed(1)+' 秒':k+' · 星索突进';
 return ''
}
function makeChimes(g,b){
 const city=group(scene),z0=chimes.z;
 const jade=0x0d7a7b,carmine=0xa83039;
 // Houses and towers have world coordinates. Rails, eaves and bell clusters are local.
 for(let k of [-1,1]){
  for(let j=-3;j<=3;j++)house(city,k*36,z0+j*12,k*PI/2,[jade,carmine,0x34438a][(j+3)%3],1+.15*cos(j),2);
  for(let j=0;j<4;j++)spire(city,k*(j%2?25:48),z0+[-34,39,14,-42][j],j%2?19:24,2.3,j%2?carmine:jade);
  for(let j=-2;j<=2;j++){
   const x=24*k,z=j*12;
   greenery.booth(g,x,z,-k*PI/2);
   solid(x,z0+z,1.76,3.55)
  }
 }
 for(const z of [-39,34]){
  const frame=group(g,0,0,z);
  parish.portal(frame,0,z0+z,7,2.08);
  for(let i=-2;i<=2;i++){
   const top=9.44-.39*i*i;
   tube(b,gold,i*2.15,top-.59,z,.044,.044,1.77);
   stone(b,0xf6623d,i*2.15,top-1.51,z,.31,.49,.31)
  }
 }
 parish.queue(city,'tower',0,z0+48,24.5,4.91,true);
 const stage=group(g,0,0,-30);mage(stage,weaver);tube(b,jade,0,.025,-30,2.1,2,.13,12);
 chimes.bronze=bells.map(p=>{
  const y=p.h+5.79,z=p.z-z0;
  tube(b,0xb56d32,p.x,y,z,1.41,.92,1.83,9);
  tube(b,0xffce64,p.x,y-.94,z,1.63,1.44,.37,9);
  tube(b,jade,p.x,y+1.22,z,1.78,.16,1.07,9);
  put(b,gemGeo,gold,p.x,y+2.22,z,.28,.84,.28);
  return put(g,gemGeo,basic(0x5cdacf),p.x,y-1.62,z,.38,.74,.38)
 });
 const inlays=[];
 for(const x of [-9,9])for(let j=-4;j<=4;j++)inlays.push([x,j*8]);
 hearthArt.medallion(g,1.17,.039,inlays,'inlaidMarket');
 parish.settle(city);chimes.houses=city
}
function drawChimes(t){
 weaver.npc.rotation.y=Math.atan2(P.x-weaver.x,P.z-weaver.z);
 weaver.cast.rotation.z=t*2;
 chimes.emblem.visible=false;
 chimes.bronze.forEach((m,i)=>{
  m.position.y=bells[i].h+4.17+.24*sin(t*3+i);
  m.material.color.setHex(i<stepBell()?0xffcc46:i===stepBell()?0x72fff8:0x875938)
 })
}
