'use strict';
// Three buds read the same saved phases as the visible flowers.
const seedColors=[0x744d87,0xff872e,0xfff080],phaseNames=['紫苞','橙蕊','金盏'];
const bloomCount=()=>conservatories.filter(finished).length;
function blossoms(s){
 return progress.petals?.[s.plot]||[[0,0,1],[1,2,0],[2,0,2]][s.plot]
}
function grown(s){return blossoms(s).every(n=>n===2)}
function buildOrchid(s,g,b){
 for(const k of [-1,1]){
  const x=k*14;
  tube(b,0x31505d,x,3.67,4,1.26,.68,8,7);
  tube(b,gold,x,6.43,4,1,.96,.6,7);
  for(let j=0;j<6;j++){
   let a=j*TAU/6;
   const fruit=put(b,gemGeo,0xff809f,x+sin(a)*1.32,8.49,4+cos(a)*1.32,.91,2.26,.84);
   fruit.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(sin(a),.76,cos(a)).normalize())
  }
  stone(b,0xffdf6a,x,8.87,4,1.09);
  solid(s.x+x,s.z+4,1.19,9.85)
 }
 for(const f of s.flowers){
  const x=f.x-s.x,z=f.z-s.z;
  tube(b,0x245555,x,.12,z,1.25,1.13,.42,9);
  tube(b,gold,x,.33,z,1.06,1.09,.11,9);
  tube(b,0x388867,x,.92,z,.153,.107,1.33,6);
  for(let k of [-1,1])stone(b,0x90cb67,x+k*.32,.85,z,.55,.25,.31).rotation.z=k*.57;
  solid(f.x,f.z,.58,1.49);
  f.petal=group(g,x,1.47,z);
  for(let j=0;j<7;j++){
   const a=j*TAU/7;
   link(f.petal,j%2?0xde3975:0xf2809e,[0,0,0],[cos(a)*1.11,.33,sin(a)*1.11],.14,.375,6);
   stone(f.petal,0xffb8b7,cos(a)*1.08,.33,sin(a)*1.08,.376,.24,.38)
  }
  merge(f.petal);
  f.core=put(g,gemGeo,basic(seedColors[0]),x,1.96,z,.58,.79,.58)
 }
 const high=s.plot!==0;
 s.sunOrb=group(g,0,high?12:2.5,0);
 ring(s.sunOrb,glow(0xffca59),0,0,0,1.24,.066);
 put(s.sunOrb,gemGeo,glow(0xfff1b3),0,0,0,.63,1,.63);
 const target=ring(b,0xffedad,0,.039,0,2.61,.033);target.rotation.x=-PI/2
}
function orchidDraw(s,t){
 const values=blossoms(s);
 for(const f of s.flowers){
  const n=values[f.i];
  f.core.material.color.setHex(seedColors[n]);
  f.core.rotation.y=t*1.1+f.i;f.core.position.y=1.89+.114*sin(t*2+f.i);
  const scale=[.35,.68,1][n];
  f.petal.scale.set(scale,1.63-.51*n,scale);f.petal.rotation.y=sin(t+f.i)*.11
 }
 s.sunOrb.visible=grown(s)&&!finished(s);s.sunOrb.rotation.y=t*1.4
}
function orchidHint(s){
 if(grown(s)&&!bloomCount())return '先到中部三蕊花庭学习花梯，或借风跳起摘露';
 if(grown(s))return touch?'站到中圈，点花梯升起后跳跃摘露':'中圈按 B 升起花梯，再跳跃摘露';
 const near=flat(P,nearest(s.flowers))<=4.6;
 return (near?'施法':'靠近花蕊')+' · 紫 → 橙 → 金 · 火前进，冰倒退，雷全进，森息推另两朵'
}
function tuneBud(s){
 if(grown(s)){tell(orchidHint(s));return}
 const f=nearest(s.flowers);
 if(flat(P,f)>4.6){tell('走到任一朵花旁再施法，目标是三朵全金');return}
 const next=blossoms(s).map((n,j)=>{
  const change=school===3?+(j!==f.i):school===2?1:j===f.i?(school===1?-1:1):0;
  if(change){arc(point(P),{x:s.flowers[j].x,y:s.y+1.97,z:s.flowers[j].z},spells[school].color)}
  return (n+change+3)%3
 });
 progress.petals??={};progress.petals[s.plot]=next;
 P.a=heading(P,f);P.cast=.32;P.cool=.34;beep(336+next[f.i]*120,.23);
 say(next.map(n=>phaseNames[n]).join('  ·  '),1.27);warnTime=0;
 if(grown(s)){
  pulse(s,0xffcc6a,9,.58);
  if(s.plot===0){finish(s);tell('花梯已掌握 · 脚下长出可站立的花台',3);return}
  if(!bloomCount())tell('已结出晨露 · 先去中部三蕊花庭学会花梯，或试着借风上去',4);
  else tell(orchidHint(s),3)
 }
 persist()
}
const platform=group(scene),bloomTop=group(platform),stem=group(platform);
tube(stem,0x235f56,0,.48,0,.27,.17,1.02,8);
tube(bloomTop,0x207b64,0,-.23,0,1.34,2.27,.39,12);
tube(bloomTop,0xf4ab45,0,-.022,0,1.29,1.2,.076,12);
for(let j=0;j<12;j++){
 const a=j*TAU/12;
 const petal=group(bloomTop);petal.rotation.y=a;
 stone(petal,j%2?0xe45387:0xff998e,0,-.136,1.65,.62,.17,1.14);
 put(petal,gemGeo,0xffe487,0,.01,1.61,.114,.07,.49)
}
merge(bloomTop);platform.visible=false;
let bloom=null;
function clearBloom(){bloom=null;platform.visible=false}
function growStep(){
 if(!bloomCount()){tell('南方三蕊花庭可以学到花梯');return}
 if(P.flowerCd||P.roll||P.diving||P.attack)return;
 if(P.st<18||race||linkTrial){tell(P.st<18?'花梯需要 18 魔力':'限时试炼中无法生长花梯',.9);return}
 const base=ground(P.x,P.z);
 if(P.y>base+10||!unblocked(P.x,P.z,P.y,1.38)){tell('在开阔处、离地十米内催生花梯');return}
 releaseRide();settleWings();P.st-=18;P.recover=.64;P.flowerCd=11;
 bloom={x:P.x,z:P.z,y:P.y,old:P.y,base,start:P.y,age:0};
 P.jumps=P.vy=0;P.grounded=true;
 platform.visible=true;platform.position.set(P.x,base,P.z);
 pulse(P,0x8cffe0,2.61,.41);beep(320,.5,'triangle',825)
}
function petalsTick(dt){
 if(!bloom)return;
 const b=bloom;b.age+=dt;
 if(b.age>=7||flat(b,P)>72){clearBloom();return}
 const k=Math.min(1,b.age/1.18),v=Math.min(1,b.age*4);
 b.old=b.y;b.y=b.start+(8+bloomCount())*k*k*(3-2*k);
 stem.scale.y=Math.max(.01,b.y-b.base);bloomTop.position.y=b.y-b.base;
 bloomTop.scale.set(v,1,v);bloomTop.rotation.y=(1-k)*1.96;
 if(b.age>6)bloomTop.scale.y=.78+.22*cos(b.age*24)
}
function flowerFloor(x,z,y){
 if(bloom&&flat({x,z},bloom)<2.34&&y>=bloom.old-.43&&P.vy<=0)return Math.max(ground(x,z),bloom.y);
 return ground(x,z)
}
function pickDew(){
 if(P.z<1840)return;
 for(const s of conservatories){
  if(!s.plot||finished(s)||!grown(s)||flat(P,s)>2.85||Math.abs(P.y+1-s.y-12)>1.1)continue;
  finish(s);pulse(P,0xffd769,3,.3);break
 }
}
