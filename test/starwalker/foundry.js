'use strict';
const bronze=0xb55528,patina=0x236c6e,coal=0x342536,hearth=0xffb842;
function cog(g,x,y,z,r){
 const wheel=group(g,x,y,z);
 ring(wheel,bronze,0,0,0,r,.104);
 ring(wheel,hearth,0,0,0,r*.86,.043);
 for(let i=0;i<12;i++){
  const a=i*PI/6;
  box(wheel,i%2?bronze:hearth,sin(a)*r,cos(a)*r,0,r*.259,r*.31,r*.14).rotation.z=-a;
  if(i%2)link(wheel,patina,[0,0,0],[sin(a)*r,cos(a)*r,0],.067*r)
 }
 put(wheel,gemGeo,hearth,0,0,0,r*.32,r*.32,r*.32);
 merge(wheel);
 for(const sign of [-1,1]){
  const face=group(wheel,0,0,sign*.164*r);face.rotation.x=sign*PI/2;
  hearthArt.medallion(face,r*.61,0)
 }
 return wheel
}
function buildCopper(s,g,b){
 const arch=s===forge;
 if(arch){
  const frame=group(g,0,7.4);frame.rotation.y=-PI/2;
  s.fan=cog(frame,0,.36,.84,2.58);
  parish.portal(g,s.x,s.z,5,1.24,-PI/2);
  const foundry=group(scene);
  for(const k of [-1,1])parish.queue(foundry,'tower',s.x+4,s.z+k*12,13.5,2.02,true);
  parish.settle(foundry);s.houses=foundry;
  // Warm stone beside the forge, painted from the same tower as the palace.
  for(const part of foundry.children){
   const tint=part.geometry.attributes.color;
   for(let i=0;i<tint.count;i++)tint.setXYZ(i,tint.getX(i),tint.getY(i)*.69,tint.getZ(i)*.48)
  }
 }else{
  for(let i=0;i<12;i++){
   const a=i*TAU/12,x=cos(a)*24,z=sin(a)*24;
   if(Math.abs(z)<4)continue;
   const h=i%3?3.14:6.85;
   const obelisk=group(g,x,0,z);obelisk.rotation.y=-a;
   hearthArt.markers(obelisk,true);obelisk.scale.set(2.29,h*.54,2.29);
   tube(b,bronze,x,h*.887,z,.66,.67,.18,12);
   put(b,gemGeo,hearth,x,h+.97,z,.73,1.45,.73);solid(s.x+x,z,1.31,h+2.2)
  }
  for(let r of [8,20]){
   const band=ring(b,r===8?hearth:bronze,0,.028,0,r,.09/r);
   band.rotation.x=-PI/2
  }
 }
}
function brassModel(){
 const g=group(scene),body=group(g),arms=[];
 mantles.giant(body,arms);
 const wheel=cog(body,0,2.66,.82,2.67),eye=basic(hearth);
 box(body,eye,0,3.74,-.747,.95,.23,.16);
 put(body,gemGeo,eye,0,1.99,-1.52,.62,.88,.53);
 shade(g,0,.067,0,2.74,1.84);
 return {g,body,wheel,arms,eye}
}
function brassDraw(e){
 const {g,body,wheel,arms,eye}=e.art;
 g.position.set(e.x,e.y,e.z);g.rotation.y=-e.dir;
 const aim=e.phase==='aim',hit=e.exposed>0;
 wheel.rotation.z=clock*(hit?.25:aim?3:1.15);
 body.position.y=.13*sin(clock*2.31)-(hit?.37:0);
 body.rotation.x=hit?-.21:aim?.09:0;
 for(let i=0;i<2;i++)arms[i].rotation.x=(aim?1.62:hit?-.27:.31)+.21*sin(clock*4+i*PI);
 eye.color.setHex(e.flash>0?0xffffff:hit?0x7ffffa:aim?0xff412a:hearth)
}
function brassStep(e,d,dt){
 e.exposed=Math.max(0,e.exposed-dt);
 if(d>38){e.phase='wait';e.timer=.6;e.dir=-PI/2;return}
 if(e.phase==='aim'){
  if(e.timer>0)return;
  const rush=e.hp<e.max*.5;
  if(e.skill==='轮扫'){
   // A low radial wave. Every bolt has its own collision, leaving gaps at range.
   const n=rush?22:16;
   for(let i=0;i<n;i++)missile({x:e.x,y:e.y+.51,z:e.z},e.dir+i*TAU/n,0,14,32,hearth,4,16,e)
  }else{
   const vy=(P.y-e.y)*21/Math.max(1,d);
   for(let i=-2;i<=2;i++)missile(point(e),e.dir+.161*i,vy,21,42,0xff522e,4,13,e)
  }
  beep(330,.21,'triangle',72);e.turn++;e.phase='rest';e.timer=rush?.77:1.23;return
 }
 e.dir=heading(e,P);
 if(e.timer>0)return;
 e.phase='aim';e.skill=e.turn%2?'轮扫':'星矢';e.timer=e.skill==='轮扫'?1.1:.86
}
// A single returning spell-wheel. Each pass may hit each enemy only once.
const cutter=group(scene),rim=ring(cutter,glow(hearth),0,0,0,1.13,.047);
rim.rotation.x=-PI/2;
for(let j=0;j<6;j++){
 const a=j*TAU/6;
 put(cutter,gemGeo,glow(j%2?ivory:hearth),cos(a)*.89,0,sin(a)*.89,.183,.118,.631).rotation.y=-a+.21
}
let saw=null,chargeTime=0;
function stopSaw(){chargeTime=0;saw=null;cutter.visible=false}
stopSaw();
function wheelControl(dt){
 if(!finished(forge))return;
 if(!saw){
  if(P.guard&&!tether&&!P.diving){
   // Grow a miniature wheel around the caster's guard, using the projectile itself.
   const o=point(P);cutter.visible=true;
   cutter.scale.setScalar(.2+.46*chargeTime/.54);rim.material=glow(allColors[school]);
   cutter.position.set(o.x+sin(P.a)*.96,o.y,o.z-cos(P.a)*.96);
   cutter.rotation.set(PI/2,-P.a,clock*3.34,'YXZ');
   const start=chargeTime;chargeTime=Math.min(.54,chargeTime+dt);
   if(chargeTime>=.54&&start<.54&&P.st>=15){beep(730,.12);pulse(P,hearth,1.6,.22)}
   return
  }
  const full=chargeTime>=.54;chargeTime=0;cutter.visible=false;
  if(!full||keys.has('KeyK')||P.st<15||P.roll||tether||P.diving||P.attack)return;
  const e=aimed(24,1.05),a=e?heading(P,e):yaw;
  P.st-=15;P.recover=.64;P.a=a;
  saw={a,n:0,back:false,hit:new Set(),school};
  cutter.position.copy(point(P));cutter.visible=true;
  cutter.rotation.set(0,0,0);cutter.scale.setScalar(1);
  rim.material=glow(allColors[school]);beep(790,.38,'triangle',240)
 }
 const b=saw,p=cutter.position,dist=flat(P,p);
 if(b.back&&dist<.7){pulse(P,allColors[b.school],1,.22);stopSaw();return}
 const a=b.back?heading(p,P):b.a,v=(b.back?55:37)*dt;
 b.n+=v;cutter.rotation.y+=dt*14;
 const x=p.x+sin(a)*v,z=p.z-cos(a)*v,y=ground(x,z)+1;
 const h=b.back?mix(p.y,point(P).y,Math.min(1,v/Math.max(.1,dist))):mix(p.y,y,Math.min(1,dt*7));
 if(!unblocked(x,z,h,.35)||ground(x,z)>h||b.n>108){
  if(b.back){stopSaw();return}
  b.back=true;b.hit.clear();return
 }
 p.set(x,h,z);
 for(let e of active){
  if(!visible(e)||b.hit.has(e)||flat(p,e)>e.r+1.14||p.y<e.y||p.y>e.y+2.15*e.r+1.1)continue;
  b.hit.add(e);
  if(b.back&&e.site===brass){e.exposed=3.4;e.phase='rest';e.timer=1.1;say('回轮破甲 · 追击',1)}
  let power=b.back?(finished(brass)?37:29):18;
  if(b.school===0){ignite(e);e.burn=2;e.ember=.11}
  if(b.school===1)e.slow=1.17;
  if(b.school===2&&e.slow>0){power+=33;e.slow=0}
  if(b.school===3){e.root=1.29;if(b.back)P.hp=Math.min(maxhp(),P.hp+4)}
  strike(e,power*might());burst(p,allColors[b.school])
 }
 if(!b.back&&b.n>=24){b.back=true;b.hit.clear();beep(350,.27,'triangle',840)}
}
