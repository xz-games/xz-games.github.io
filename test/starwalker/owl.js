'use strict';
// A stationary, element-bound familiar can keep a lamp lit or echo the player's spells.
const owlKey=touch?'唤灵':'V';
let owl=null;
const songs=()=>progress.chords||0;
const chord=()=>bower.tones[songs()]||[];
const nearSong=()=>!finished(bower)&&flat(P,bower)<31;
function clearOwl(){
 if(owl)scene.remove(owl.g);owl=null
}
function perch(i){const b=bower.nodes[i];return flat(P,b)<3.05&&Math.abs(P.y-b.y)<1.8}
function owlArt(c){
 const g=group(scene),feathers=[];
 mantles.bird(g,'owl');
 for(const d of [-1,1]){
  const b=group(g,d*.42,1.55,0);feathers.push(b);
  const plumage=mantles.feathers(b,d,false,false,true);
  plumage.material.color.lerp(new T.Color(c),.28);
  plumage.rotation.x=-.27
 }
 g.userData.feathers=feathers;
 return g
}
function summonOwl(){
 const atTree=nearSong(),node=atTree?chord().find(perch):undefined;
 if(!P.grounded){tell('落地后再唤灵',1);return}
 if(atTree&&node==null){tell('先站在亮起的花台内，再唤灵',1.4);return}
 if(atTree&&school!==node){tell('这座花台需要'+spells[node].name,1.2);return}
 if(!atTree&&P.owlCd>0){tell('再等 '+P.owlCd.toFixed(1)+' 秒',.9);return}
 if(!atTree&&P.st<14){tell('唤灵需要 14 魔力',1);return}
 clearOwl();const c=allColors[school],p=node==null?P:bower.nodes[node];
 owl={x:p.x,y:p.y,z:p.z,school,node,g:owlArt(c),remaining:16,charges:3+songs()};
 // Place the familiar beside the caster, favouring open space on the camera's right.
 for(const a of [0,PI,PI/2,-PI/2]){
  const x=p.x+cos(yaw+a)*1.85,z=p.z+sin(yaw+a)*1.85;
  if(ground(x,z)>p.y+1||!unblocked(x,z,p.y+.4,.65))continue;
  owl.x=x;owl.z=z;owl.y=Math.max(p.y,ground(x,z));break
 }
 owl.g.position.set(owl.x,owl.y,owl.z);owl.g.scale.setScalar(.79);
 P.owlCd=atTree?0:9;
 if(atTree){
  const other=bower.nodes[chord().find(k=>k!==node)];
  if(Math.abs(node-other.i)===2)owl.bend={x:bower.x+9,z:bower.z,y:bower.y};
  yaw=P.a=heading(P,owl.bend||other);pitch=.27;
  say('灯灵守住了'+spells[school].name+'，去另一个花台用'+spells[other.i].name,2.1)
 }else{
  P.st-=14;P.recover=.42;
  say(spells[school].name+'灯灵 · 在它身边施法可合击',1.48)
 }
 pulse(owl,c,2.1,.34);beep(421,.26,'triangle',873)
}
function owlStep(dt){
 if(!owl)return;
 owl.remaining-=dt;
 if(owl.bend&&flat(P,owl.bend)<1.85){
  owl.bend=null;yaw=P.a=heading(P,songTarget())
 }
 if(owl.remaining<=0||flat(P,owl)>53){
  if(owl.node!=null)tell('灯灵已归巢，可重新唤灵',1.34);
  clearOwl()
 }
}
function owlDraw(){
 if(!owl)return;
 const g=owl.g;
 g.position.y=owl.y+.58+.18*sin(clock*3.6);g.rotation.y=flat(P,owl)>3?Math.atan2(P.x-owl.x,P.z-owl.z):-yaw;
 for(let i=0;i<2;i++)g.userData.feathers[i].rotation.z=(i?1:-1)*(.11+.55*sin(clock*7.3))
}
function owlStrike(e){
 if(!owl||owl.node!=null||!e||!visible(e)||flat(e,owl)>32||flat(P,owl)>28)return;
 const k=owl.school,c=allColors[k],p={x:owl.x,y:owl.y+1.99,z:owl.z},q=point(e);
 arc(p,q,c);burst(q,c);
 if(k===0){e.burn=2.3;e.ember=.41}
 if(k===1)e.slow=e.r>1?.52:1.1;
 if(k===2){
  const t=nearest(active,b=>visible(b)&&b!==e&&flat(b,e)<10,e);
  if(t){arc(q,point(t),c);strike(t,10*might())}
 }
 if(k===3){P.hp=Math.min(maxhp(),P.hp+5);e.root=1.5}
 strike(e,(k===0?13:9)*might());
 if(--owl.charges===0)clearOwl()
}
function songTarget(){
 if(!nearSong())return bower;
 if(owl?.bend)return owl.bend;
 const n=chord().find(i=>i!==owl?.node);
 return bower.nodes[n]||bower
}
function completeChord(){
 const n=chord().find(perch);
 if(n==null||n===owl?.node||owl?.node==null){tell(owlHint(),1.45);return}
 if(school!==n){tell('站在这里切换为'+spells[n].name+'再施法',1.24);return}
 const target=bower.nodes[n],c=allColors[n];
 arc(point(owl),point(target),c);burst(point(target),c);clearOwl();P.owlCd=0;
 progress.chords=songs()+1;
 if(songs()===bower.tones.length){finish(bower);say('古树苏醒 · 灯灵每次可合击 6 次',3)}
 else{persist();chime();say('双灯和鸣 '+songs()+'/3 · 合击次数 +1',2)}
}
function owlHint(){
 if(owl?.bend)return '沿指引绕过树干，抵达转角会自动转向';
 const n=chord().find(perch),call=owl&&owl.node!=null;
 if(n==null||call&&n===owl.node){
  const phrase=call?'去'+spells[songTarget().i].name+'花台 · '+Math.ceil(owl.remaining)+' 秒':'站入任一亮着的花台';
  return '第 '+(songs()+1)+' 乐章 · '+phrase
 }
 const s=spells[n];
 return school!==n?'切换到 '+(touch?'':(n+1)+' ')+s.name:call?(touch?'点施法':'左键施法')+'，奏响和弦':owlKey+' · 留下'+s.name+'灯灵'
}
const spores=(()=>{
 const v=[];
 for(let i=0;i<165;i++)v.push(55*sin(i*953.17),9*sin(i*321.74)+7,52*cos(i*723.55));
 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
 const dust=new T.Points(geo,new T.PointsMaterial({size:.085,color:0x94ffd7}));
 scene.add(dust);return dust
})();
const jadeFog=new T.Color(0x344475);
function groveLight(p,t){
 const m=clamp((-p.x-1100)/130,0,1)*clamp((p.x+1570)/140,0,1);
 sky.material.uniforms.grove.value=m;
 spores.visible=m>.18;
 if(m===0)return;
 scene.fog.color.lerp(jadeFog,m);scene.background.copy(scene.fog.color);
 sun.intensity*=1-.31*m;sun.color.r*=1-.39*m;
 cloudmesh.material.color.lerp(jadeFog,m);mountains.material.color.lerp(jadeFog,m);
 spores.position.set(p.x,p.y+sin(t)*1.3,p.z);spores.rotation.y=t*.023
}
function buildBower(s,g,b){
 const bark=0x302347;
 tube(b,bark,0,7,0,3.75,2.32,17,10);solid(s.x,s.z,3.38,22);
 for(let i=0;i<10;i++){
  const d=group(b),h=8+(i%3)*3;d.rotation.y=i*TAU/10+.23;
  link(d,bark,[0,1.94,1.62],[0,-.2,6],1.15,.14,6);
  link(d,bark,[0,h-4,1],[0,h+2,6.6],1.3,.72,6);
  link(d,bark,[0,h+1.8,6.4],[1.3,h+4,9.7],.88,.27,5);
  stone(d,i%2?0x405899:0x326975,0,h+4.1,8,5.1,2.64,4.37);
  stone(d,i%3?0x267788:0x77c6bb,0,h+5.91,7.8,3.85,1.59,3.17);
  for(let j=0;j<3;j++){
   const z=6.66+j*1.42,a=j*1.75-1.75;
   tube(d,0x459a97,a,h+1.7,z,.043,.043,4+j,4);
   put(d,gemGeo,0xffd982,a,h-.31-j*.5,z,.21,.65,.21)
  }
 }
 stone(b,0x358981,0,19,0,8,3.26,8);
 s.buds=s.nodes.map(({x,z,i})=>{
  const X=x-s.x,Z=z-s.z,c=allColors[i];
  const bud=group(g,X,0,Z);
  tube(b,0x292b51,X,.018,Z,3.1,2.94,.2,8);
  for(let j=0;j<8;j++){
   const h=group(b,X,0,Z);h.rotation.y=TAU*j/8;
   put(h,gemGeo,c,0,.139,2.32,.44,.085,.66)
  }
  const mat=glow(c);
  ring(bud,mat,0,.28,0,2.75,.033).rotation.x=-PI/2;
  put(bud,gemGeo,mat,0,2.82,0,.55,1.18,.55);
  return bud
 })
}
function animateBower(s,t){
 const pair=chord();
 for(let i=0;i<4;i++){
  const bud=s.buds[i];
  bud.visible=pair.includes(i)&&i!==owl?.node;
  bud.children[1].position.y=3.06+.3*sin(t*3+i);bud.rotation.y=t*1.4
 }
 s.emblem.visible=false
}
