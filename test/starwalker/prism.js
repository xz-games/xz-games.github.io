'use strict';
// A late guard refracts the actual incoming bolt. Recast it through the selected school.
const subdued=()=>nests.filter(finished).length;
function canReturn(b){
 return P.inv<=0&&P.st>=7&&!P.attack&&!P.roll&&P.blockTime>0&&visible(b.owner)&&
  Math.abs(delta(P.a,heading(P,b.owner)))<1.58
}
function turnBolt(b){
 const e=b.owner,a=heading(P,e),c=allColors[school],o=point(P);
 P.st-=7;P.recover=.4;P.inv=.31;P.counter=1.5;P.blockTime=0;
 missile(o,a,0,45,68,c,5,(42+subdued()*6)*might());
 const reflected=shots[shots.length-1];
 reflected.seeker=e;reflected.school=school;
 reflected.g.scale.set(1.38,1.38,1.82);
 const seal=ring(scene,glow(c),P.x+sin(a),o.y,P.z-cos(a),1,.052);seal.rotation.y=-a;
 fx(seal,.32,k=>{seal.scale.setScalar(1.55*sin(PI*k));seal.rotation.z=2.6*k});
 burst(o,c);beep(580,.23,'triangle',1470);say('折光 · '+spells[school].name+'反击',1.23)
}
function steerReturn(b){
 const e=b.seeker;if(!visible(e))return;
 const p=b.g.position,a=heading(p,e),dy=e.y+1.18-p.y,d=flat(p,e);
 const v=45/Math.max(.01,Math.hypot(d,dy));
 b.vx=(e.x-p.x)*v;b.vy=dy*v;b.vz=(e.z-p.z)*v;
 b.g.rotation.y=-a;b.g.rotation.x=Math.atan2(dy,d)
}
function landReturn(b,e,p){
 const k=b.school;
 if(e.type==='raptor'){e.exposed=2.65;e.phase='rest';e.timer=.88}
 const c=allColors[k];burst(p,c);pulse(e,c,3,.33);
 if(k===0){e.ember=.35;e.burn=3.2}
 if(k===1)e.slow=e.r>1?.93:2.1;
 if(k===2){
  const other=nearest(active,t=>t!==e&&visible(t)&&flat(t,e)<13,e);
  if(other){arc(point(e),point(other),c);strike(other,24*might(),true)}
 }
 if(k===3){P.hp=Math.min(maxhp(),P.hp+11);e.root=2.4}
 strike(e,b.damage*(k===2&&e.slow>0?1.55:1),true)
}
function boltCue(){
 for(const b of shots){
  if(!b.owner||!visible(b.owner)||P.inv>0||P.blockLock>.1)continue;
  const p=b.g.position,dx=P.x-p.x,dz=P.z-p.z;
  const t=(dx*b.vx+dz*b.vz)/(b.vx*b.vx+b.vz*b.vz);
  if(t<0||t>.30||(dx-b.vx*t)**2+(dz-b.vz*t)**2>.62||Math.abs(P.y+1-p.y-b.vy*t)>1.2)continue;
  return (touch?'点格挡':'K')+' · 折光反击'
 }
 return ''
}
function carveRoost(s,g,base){
 const violet=0x633144,amber=0xf6a549,red=0xb54932,night=0x203046;
 for(let i=0;i<10;i++){
  const a=(i-4.5)*.4,x=27*cos(a),z=27*sin(a),h=16+10*cos(2.6*a)+i%2*3;
  const p=group(base,x,0,z);p.rotation.y=-a;
  for(let k=0;k<4;k++){
   const w=2.76-k*.29;
   tube(p,[violet,red,0xd4653b,0xf8ad62][k],0,(k+.5)*h*.25,0,w,w-.2,h*.25+.04,7)
  }
  tube(p,night,0,h-.38,0,2.32,2.33,.74,7);
  put(p,gemGeo,amber,0,h+1.45,0,1.12,2.7,1.12);
  solid(s.x+x,s.z+z,2.71,h+2.4)
 }
 const halo=group(base,24,14,0);halo.rotation.y=PI/2;
 ring(halo,night,0,0,0,10.4,.076);
 ring(halo,amber,0,0,-.73,10.25,.022);
 for(let j=0;j<20;j++){
  const a=TAU*j/20,r=9.5;
  put(halo,gemGeo,j%2?red:amber,r*sin(a),r*cos(a),-.29,.47,j%2?1.16:2.26,.52).rotation.z=-a
 }
 for(let j=0;j<12;j++){
  const a=j*PI/6;
  put(base,gemGeo,night,14*sin(a),.02,14*cos(a),.58,.04,1.68).rotation.y=a
 }
 ring(base,amber,0,.04,0,12,.018).rotation.x=-PI/2;
 for(let j=0;j<18;j++){
  const a=TAU*j/18,dist=j%2?7.2:9.2;
  const inlay=group(base);inlay.rotation.y=a;
  put(inlay,gemGeo,j%2?0xd8814a:0xba5535,0,.008,dist,.74,.028,1.92);
  put(inlay,gemGeo,0x802c2c,0,.039,10.96,.26,.016,.78)
 }
 ring(base,red,0,.029,0,4,.036).rotation.x=-PI/2;
 ring(base,night,0,.035,0,4.6,.013).rotation.x=-PI/2;
 s.disk=put(g,gemGeo,glow(allColors[s.element]),24,14,0,1.47,5.3,2.64)
}
function raptorModel(e){
 const g=group(scene),body=group(g),parts=[],c=allColors[e.school],hot=basic(c);
 const feet=group(body);
 mantles.bird(body,'eagle');
 for(const d of [-1,1]){
  link(feet,linen,[d*.46,1.15,0],[d*.58,.64,-.38],.22,.13,6);
  for(let k=-1;k<=1;k++)link(feet,gold,[d*.6,.73,-.35],[d*.6+k*.21,.51,-.85],.11,.012,5);
  const wing=group(g,d*.74,2,.16);parts.push(wing);
  const m=mantles.feathers(wing,d,true,false,true);
  m.material.color.lerp(new T.Color(c),.28)
 }
 merge(feet);
 const core=put(body,gemGeo,hot,0,1.86,-1.22,.31,.53,.27);
 const sh=shade(g,0,.068,0,2.15,1.21);
 return {g,body,parts,core,hot,sh}
}
function drawRaptor(e){
 const {g,body,parts,core,hot}=e.art;
 g.position.set(e.x,e.y,e.z);g.rotation.y=-e.dir;
 const phase=clock*4.8+e.ox,cast=e.phase==='aim',open=e.exposed>0;
 body.position.y=open?-.34:.22+.19*sin(phase);
 body.rotation.x=cast?.21:open?-.28:0;
 hot.color.setHex(e.flash>0?0xffffff:open?0x62ffe5:cast?0xffd96a:allColors[e.school]);
 core.scale.setScalar(cast?.5+.12*sin(clock*24):open?.55:.29);
 for(let i=0;i<2;i++){
  const wing=parts[i];
  wing.position.y=body.position.y+2;
  wing.rotation.z=(i?1:-1)*(open?-.48:cast?.74:.12+.45*sin(phase));
  wing.rotation.x=.12*cos(phase)
 }
}
function raptorStep(e,d,dt){
 const rank=e.site.rank;
 e.exposed=Math.max(0,(e.exposed||0)-dt);
 if(d>42){
  if(flat(e,e.site)>1)walkTo(e,(e.ox-e.x)*dt*2,(e.oz-e.z)*dt*2,.84);
  e.dir=-PI/2;e.phase='wait';e.timer=.61;e.y=ground(e.x,e.z);return
 }
 if(e.phase==='aim'){
  if(e.timer>0)return;
  const volley=rank===2||rank===1&&e.turn%2;
  const speed=16+rank*2,vy=(P.y-e.y-.6)*speed/Math.max(1,d);
  for(let i=volley?-1:0;i<=(volley?1:0);i++)
   missile({x:e.x,y:e.y+1.6,z:e.z},e.dir+.18*i,vy,speed,48,allColors[e.school],4,11+rank*2,e);
  beep(190,.21,'triangle',690);e.turn++;e.phase='rest';e.timer=1.22-rank*.14;return
 }
 e.dir=heading(e,P);
 if(e.timer>0&&e.phase!=='sidestep')return;
 if(e.root<=0&&rank>0&&e.phase==='rest'&&Math.abs(e.x-e.ox)<11){
  e.phase='sidestep';e.timer=.45;
  const z=e.oz+(e.turn%2?-6:6);
  e.lean=(z-e.z)/.45
 }
 if(e.phase==='sidestep'){
  if(e.root<=0)walkTo(e,0,dt*e.lean,.86);
  e.y=ground(e.x,e.z);
  if(e.timer>0)return
 }
 e.phase='aim';e.skill='星矢';e.timer=.86-rank*.09
}
