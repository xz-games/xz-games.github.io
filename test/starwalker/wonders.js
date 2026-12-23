'use strict';
const dwellings=[],foes=[],allColors=spells.map(s=>s.color);
// Remote settlements share the village art and keep their own collision and roof colours.
function house(g,x,z,angle,color,size=1,region=0){
 parish.queue(g,'cottage',x,z,angle,size,region,color)
}
function spire(g,x,z,h,r,c){
 parish.queue(g,'tower',x,z,h,r,false)
}
function mage(parent,s){
 const g=group(parent),c=allColors[s.element];
 bestiary.scholar(g,s.role===undefined?0:s.role+1);
 const cast=group(g,.51,1.39,.38);ring(cast,basic(c),0,0,0,.305,.038);
 for(let j=0;j<3;j++)put(cast,gemGeo,basic(c),.24*sin(j*2.1),.24*cos(j*2.1),0,.065,.13,.06);
 s.npc=g;s.cast=cast
}
// Local spellcraft. The mapmaker animates a survey crystal, the courier weaves a speed charm.
const learners=[];
function market(s,g,local){
 s.pupils=[];
 const cloths=[0x5a4478,0x107376,0x86422a,0xa63b66];
 for(let i=0;i<2;i++){
  const d=i===0?-1:1,x=7.6*d,z=i?-.7:3.4,element=(s.element+1+i)%4;
  const child={v:s,type:'pupil',element,x:s.x+x,z:s.z+z,y:s.y,area:{roof:cloths[element]},role:i,
   name:(i?'驭风信使':'寻迹师')+' · '+['炽','霁','岚','苔'][element]+['羽','铃','星','芽','砂','麦','杉','秋','月'][s.area.i]};
  mage(g,child);child.npc.position.set(x,0,z);child.npc.scale.setScalar(i?.89:.96);
  learners.push(child);s.pupils.push(child);
  greenery.booth(g,x+d*2.26,z,-d*PI/2);
  solid(s.x+x+d*2.26,s.z+z,.96,3);
 }
}
function helper(){
 return nearest(learners,a=>flat(P,a)<3.6&&Math.abs(P.y-a.y)<3.9)
}
function consult(a){
 const v=a.v,area=v.area,spell=spells[a.element];
 if(a.role){
  P.wind=90;P.st=maxmp();
  say('信使加持 · 90 秒疾行',2.6)
 }else{
  for(const s of sites)if(s.area===area)discovered.add(s.id);
  tracked=finished(vaults[area.i])?nearest(sites,s=>s.area===area&&!finished(s)):vaults[area.i];
  say(area.name+' · 地图已补全',2.6)
 }
 pulse(P,spell.color,3.5,.48);chime();persist();
 panel(area.name+'  /  '+spell.name,a.name,a.role?'我每天靠魔法把信件送到各地。分给你一点顺风，接下来九十秒，跑步和滑翔都会更快。':'我把这片土地的记忆封在水晶里。这一带的奇遇已经标到你的地图上了。\n\n<strong>'+vaults[area.i].name+'</strong>　'+boons[area.i][2]+'。\n用对应的魔法在四秒内点亮两端的晶柱，两边都能起步。',[['出发',resume],['查看地图',showMap]])
}
function enemy(s,j,type,dx,dz,hp){
 const x=s.x+dx,z=s.z+dz;
 const school=(s.element+j)%4;
 foes.push({site:s,type,id:s.id+'-'+j,school,x,z,ox:x,oz:z,y:ground(x,z),max:hp,hp,dir:PI,timer:1,cool:0,slow:0,root:0,burn:0,phase:'wait',turn:0,stun:0,
  r:type==='shade'?1.14:type==='brass'?1.79:type==='raptor'?1.44:type==='king'?2:type==='lord'?1.45:type==='beetle'?.93:.69,
  name:type==='shade'?['赤胧','紫朔','霜见'][s.rank]:type==='king'?'蚀星王':type==='brass'||type==='lord'||type==='raptor'?s.name:spells[school].name+({beetle:'甲兽',eye:'哨眼',spirit:'灵狐'}[type])})
}
function prepareEnemies(){
 for(let s of sites){
  if(s===arena){
   enemy(s,0,'lord',13,0,274);
   enemy(s,1,'eye',6,-8,56);enemy(s,2,'beetle',6,8,64)
  }
  if(s.type==='veil')enemy(s,0,'shade',15,0,203+109*s.rank);
  if(s===brass)enemy(s,0,'brass',0,0,540);
  if(s.type==='roost')enemy(s,0,'raptor',0,0,240+s.rank*76);
  if(s.type==='king')enemy(s,0,'king',0,-3,1120);
  if(s.type==='lord')enemy(s,0,'lord',0,-2,335+s.element*19);
  if(s.type==='camp'){
   const set=['eye','beetle','spirit'];
   for(let j=0;j<3;j++)enemy(s,j,set[(j+s.id)%3],(j-1)*4,j===1?-3:1,46+(s.id%2)*8)
  }
 }
}
prepareEnemies();
function foeArt(e){
 if(e.type==='shade')return shadowActor(false);
 if(e.type==='brass')return brassModel();
 if(e.type==='raptor')return raptorModel(e);
 return bestiary.foe(e)
}
function conduit(s,g,local){
 const a=s.area,c=a.roof,n=a.i,h=8+n%3;
 const stoneTint=[0xc2a688,0xa0c6dd,0x7572a5,0x995285,0xba6135,0xab843b,0x5a8474,0x975148,0x8b91a4][n];
 for(let j of [-1,1]){
  for(let i=-2;i<=2;i++){
   const x=i*5.8,z=j*5.3,t=h*(1-.11*Math.abs(i));
   tube(local,stoneTint,x,t*.5,z,.89,.64,t,6);
   tube(local,c,x,t-.75,z,1,.9,1.04,6);tube(local,gold,x,t-.07,z,.96,1,.14,6);
   put(local,gemGeo,ivory,x,t+1,z,.61,1.1,.61);
   solid(s.x+x,s.z+z,.81,t+2)
  }
  for(let k of [-1,1]){
   link(local,c,[k*11.63,h*.78,j*5.3],[0,h,j*5.3],.48,.48,6);
   link(local,ivory,[k*11.63,h*.78-.58,j*5.3],[0,h-.58,j*5.3],.14,.14,4)
  }
 }
 const disc=group(g,0,h+2.6,0);s.wheel=disc;
 ring(disc,gold,0,0,0,3,.039);ring(disc,ivory,0,0,0,2.28,.022);
 for(let i=0;i<n+4;i++){
  let t=TAU*i/(n+4);put(disc,gemGeo,c,sin(t)*2.27,cos(t)*2.27,0,.27,.99,.29).rotation.z=-t
 }
 merge(disc);s.switches=[];
 for(let end of s.ends){
  const x=end.x-s.x;
  tube(local,stoneTint,x,.48,0,1.25,.72,1.26,7);
  ring(local,gold,x,.17,0,2.3,.043).rotation.x=-PI/2;
  s.switches.push(put(g,gemGeo,basic(allColors[end.e]),x,2.14,0,.68,1.12,.68))
 }
 for(let i=-5;i<=5;i++)put(local,gemGeo,i%2?ivory:c,i*2.18,.064,0,.72,.065,.44)
}
function construct(s){
 const g=s.g=group(scene,s.x,s.y,s.z),c=spells[s.element].color;
 const local=group(g);
 if(s===plumeTower){
  levitate.build(s,g)
 }else if(s===pollenCourt){
  corolla.build(g)
 }else if(s===spindle){
  shuttle.build(g)
 }else if(s===cairn){
  rime.build(g)
 }else if(s===loom){
  weave.build(g)
 }else if(s===foxGlen){
  buildGlen(s,g,local)
 }else if(s===postHouse){
  buildPost(s,g,local)
 }else if(s===arena){
  buildArena(s,g,local)
 }else if(s===eyrie){
  buildEyrie(s,g,local)
 }else if(s.type==='town'){
  mage(g,s);market(s,g,local);hearthArt.medallion(g,2.31,.143);
  parish.town(s);
  tube(local,slate,0,.056,0,2.36,2.26,.13,14);
  ring(local,c,0,.15,0,1.93,.03).rotation.x=-PI/2
 }else if(s.type==='lord'||s.type==='king'){
  parish.court(s);
  ring(local,stoneColor,0,.08,0,10,.03).rotation.x=-PI/2;
  for(let i=0;i<12;i++){
   let a=TAU*i/12;box(local,gold,9.42*sin(a),.05,9.42*cos(a),.55,.13,1.38).rotation.y=a
  }
 }else if(s.type==='meteor'){
  tube(local,0x233853,0,.07,0,4,3.83,.18,10);
  for(let j=0;j<10;j++){
   const a=TAU*j/10,v=group(local);v.rotation.y=a;
   put(v,gemGeo,0xf8d397,0,.19,2.82,.27,.07,.87);
   if(j!==0){
    const h=2+3*(1-cos(a));
    put(v,gemGeo,j%2?0x7594d8:0x99e9ea,0,h*.33,8.3,1.03,h*.73,1.2).rotation.x=.19;
    solid(s.x+sin(a)*8.3,s.z+cos(a)*8.3,.85,h)
   }
  }
  s.starRock=group(g);
  put(s.starRock,gemGeo,0xffbe78,0,.61,0,.93,.61,.93);
  for(let n of [-1,1])ring(s.starRock,glow(0xffda89),0,.49,0,1.52,.032).rotation.x=1.43+n*.38;
 }else if(s.posts){
  buildTrack(s,g,local)
 }else if(s.type==='veil'){
  buildDojo(s,g,local)
 }else if(s===caravan){
  buildRoad(g,local)
 }else if(s===library){
  buildLibrary(s,g,local)
 }else if(s.type==='orchid'){
  buildOrchid(s,g,local)
 }else if(s===forge||s===brass){
  buildCopper(s,g,local)
 }else if(s===ranch){
  buildRanch(s,g,local)
 }else if(s===chimes){
  makeChimes(g,local)
 }else if(s===bower){
  buildBower(s,g,local)
 }else if(s.type==='roost'){
  carveRoost(s,g,local)
 }else if(s.type==='mill'){
  buildMill(s,g,local)
 }else if(s.type==='mirror'){
  makeMirror(s,g,local)
 }else if(s.type==='vault'){
  conduit(s,g,local)
 }else if(s.type==='runes'){
  hearthArt.markers(g);
  for(let j=0;j<3;j++){
   const x=(j-1)*2.38;
   put(local,gemGeo,allColors[s.code[j]],x,2.44,0,.41,.73,.41)
  }
 }else if(s.type==='race'){
  s.hoops=[];
  for(let p of s.route){
   const a=ring(g,basic(0xffc761),p.x-s.x,p.y-s.y+1.82,p.z-s.z,2.16,.044);
   const i=s.hoops.length;a.rotation.y=-heading(s.route[Math.max(0,i-1)],s.route[Math.max(1,i)]);s.hoops.push(a)
  }
 }else if(s.type==='camp'){
  for(let j of [-1,1]){
   const x=j*5;
   tube(local,leather,x,2.2,-4,.09,.09,5);
   box(local,c,x+.45,4.31,-4,1,.54,.1)
  }
  hearthArt.camp(g,s)
 }else if(s.type==='spring'){
  if(s.area===polar){
   for(let i of [-1,1]){
    tube(local,0x233759,i*4,4,0,1,.52,8,6);tube(local,gold,i*4,7.8,0,.8,.7,.44);
    put(local,gemGeo,c,i*4,9,0,.69,1.5,.69);solid(s.x+i*4,s.z,.88,10)
   }
   ring(local,gold,0,7,0,3.55,.034);
   s.flame=put(g,gemGeo,basic(c),0,7,0,.97,2,.97)
  }
  hearthArt.spring(g)
 }else if(s.type==='garden'){
  hearthArt.garden(g)
 }else{
  greenery.chest(g)
 }
 if(local.children.length)merge(local).castShadow=true;
 s.emblem=put(g,gemGeo,basic(s.type==='town'?0xffdd7d:c),0,s.type==='town'?3.58:3.22,0,.244,.421,.244)
}
const starfall=group(scene);
for(let j=0;j<5;j++){
 const a=j*1.26;
 const t=group(starfall,86*sin(a),38+sin(j*3)*12,92*cos(a));
 put(t,gemGeo,0x82529f,0,0,0,1.62,4.2,1.62);
 ring(t,gold,0,0,0,3.6,.029).rotation.x=1.23;ring(t,gold,0,0,0,3.11,.03).rotation.y=.77
}
merge(starfall);
// Stars share a single point buffer. Coordinates travel with the eye to avoid a visible edge.
const glints=(()=>{
 const pos=[];
 for(let i=0;i<1350;i++){
  const a=i*2.39996323,h=.015+.93*(i+.5)/1350,r=Math.sqrt(1-h*h);
  pos.push(680*r*Math.sin(a),680*h,680*r*Math.cos(a))
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 const m=new T.Points(geo,new T.PointsMaterial({size:1.7,sizeAttenuation:false,color:0xc7edff,transparent:true,depthWrite:false,fog:false}));
 scene.add(m);return m
})();
const warmHaze=new T.Color(0xffc082);
const duskTint=new T.Color(0xffe5d1),nightTint=new T.Color(0x546691);
const dawnLight=new T.Color(0xffedcc),iceLight=new T.Color(0xcceaff);
function scenery(p,t){
 const amberMix=clamp((p.z-1090)/130,0,1)*(1-.39*clamp((p.z-1480)/120,0,1));
 sky.material.uniforms.sunset.value=amberMix;
 const polarMix=Math.max(clamp((-p.z-1060)/160,0,1),.85*clamp((p.z-2380)/130,0,1));
 sky.material.uniforms.night.value=polarMix;sky.material.uniforms.hour.value=t;
 scene.fog.color.copy(duskTint).lerp(nightTint,polarMix).lerp(warmHaze,amberMix);scene.background.copy(scene.fog.color);
 glints.visible=polarMix>0;glints.position.copy(camera.position);glints.material.opacity=.88*polarMix;
 sun.color.copy(dawnLight).lerp(iceLight,polarMix);sun.color.b*=1-.29*amberMix;sun.intensity=2.02-.68*polarMix;
 mountains.material.color.setRGB(1-.82*polarMix,1-.76*polarMix,1-.49*polarMix);
 cloudmesh.material.color.setRGB(1-.90*polarMix,1.-.86*polarMix,1.-.69*polarMix);

 groveLight(p,t);drawSeal(p,t);shadeLight(p,t);
 brocade.update(t);stream(p);if(mode==='play'){rime.trail(t);shuttle.trail(t);corolla.trail(t)}sky.position.copy(camera.position);horizon.position.set(p.x,p.y*.6,p.z);
 clouds.position.copy(horizon.position);daylight(p,t);starfall.rotation.y=.012*t;
 const title=mode==='title';
 for(let s of sites){
  const d2=(s.x-p.x)**2+(s.z-p.z)**2;
  const near=d2<(s===plumeTower?255:s===pollenCourt?252:s===spindle?260:s===cairn?295:s===foxGlen?236:s===postHouse?233:s===arena?269:s===eyrie?245:s.posts?186+s.posts.length*50:s===caravan?336:s===library||s.type==='orchid'||s===forge||s===brass||s.type==='veil'||s===ranch||s===chimes||s.gates||s===bower||s.type==='roost'?240:146)**2,big=['city','town','lord','king'].includes(s.type);
  if(!s.g&&(near||big&&d2<370**2))construct(s);
  if(!s.g)continue;
  if(s.houses)s.houses.visible=d2<370**2;
  const done=finished(s);
  s.g.visible=near&&(!done||s===plumeTower||s===pollenCourt||s===spindle||s===cairn||s===loom||s===foxGlen||s===postHouse||canRevisit(s)||s===eyrie||!!s.posts||s.type==='veil'||s===caravan||s===library||s.type==='orchid'||s===forge||s===brass||s===ranch||!!s.starRock||s===bower||!!s.gates||s.type==='roost'||s.type==='mirror'||big||s.type==='spring'||s.type==='runes'||s.type==='vault');
  if(!s.g.visible)continue;
  s.emblem.visible=!s.posts&&s.type!=='veil'&&s!==caravan&&s!==library&&s.type!=='orchid'&&s!==brass&&s!==forge&&s!==ranch&&!done&&!title&&s.type!=='mirror';s.emblem.rotation.y=t*1.9;
  if(s===pollenCourt)corolla.draw(t);
  if(s===spindle)shuttle.draw(t);
  if(s===cairn)rime.draw(t);
  if(s===loom){weave.draw(t);s.emblem.visible=false}
  if(s.embers){s.embers.rotation.y=.65*sin(t*1.21);s.embers.scale.y=.93+.09*sin(6*t)+.07*sin(t*10.1)}
  if(s.flame){s.flame.rotation.y=t;s.flame.material.color.setHex(done?gold:allColors[s.element])}
  if(s.starRock){s.starRock.visible=!done;s.starRock.rotation.y=t*1.8;s.emblem.visible=false}
  if(s===arena)arenaDraw(s,t);
  if(s===foxGlen){
   s.sparks.rotation.y=t*.13;s.sparks.position.y=.49*sin(t*2);s.emblem.visible=false
  }
  if(s===postHouse)s.spinner.rotation.x=t*1.4;
  if(done&&canRevisit(s))markRevisit(s,t);
  else if(canRevisit(s)&&s.wasVisited){
   if(s.crown)s.crown.visible=false;
   s.emblem.material=glow(allColors[s.element]);s.emblem.rotation.z=0;s.emblem.position.set(0,3.22,0);s.wasVisited=false
  }
  if(s===eyrie)s.dial.rotation.z=t*.22;
  if(s===plumeTower){s.emblem.visible=false;s.dial.rotation.set(PI/2,t*.07,t*.5)}
  if(s.posts)drawRacePosts(s,t);
  if(s===caravan)wagonPose(t);
  if(s===library)libraryDraw(t);
  if(s.type==='orchid')orchidDraw(s,t);
  if(s.fan)s.fan.rotation.z=t*.72;
  if(s===chimes)drawChimes(t);
  if(s===bower)animateBower(s,t);
  if(s.gates)spinMill(s,t,done);
  if(s.disk){s.disk.rotation.y=t*.53;s.disk.material=glow(done?gold:allColors[s.element]);s.emblem.visible=false}
  if(s.type==='mirror')animateMirror(s,t,done);
  if(s.wheel){
   s.wheel.rotation.z=t*(done?.48:.09);
   for(let i=0;i<2;i++){
    let b=s.switches[i];b.position.y=2.34+sin(t*2+i)*.21;b.rotation.y=t*1.8;
    b.material.color.setHex(done||linkTrial?.s===s&&linkTrial.end===i?0xffed91:allColors[s.ends[i].e])
   }
  }
  if(s.npc){
   for(let a of s.pupils){
    a.npc.rotation.y=flat(a,p)<7?Math.atan2(p.x-a.x,p.z-a.z):(a.role?-1.48:1.22);
    a.cast.rotation.z=-2*t;a.cast.position.y=1.72+sin(t*3+a.x)*.24
   }
   s.npc.rotation.y=Math.atan2(p.x-s.x,p.z-s.z);
   s.cast.rotation.z=t*1.8;s.cast.position.y=1.58+.14*sin(3*t);
   s.cast.scale.setScalar(1+.18*sin(t*3))
  }
  if(s.hoops)for(let i=0;i<4;i++)s.hoops[i].material.color.setHex(i===(race?.s===s?race.n:0)?0x85ffea:0xc99047)
 }
}
