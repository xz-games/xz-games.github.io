'use strict';
// Only the position and bearing of a waymark are persisted. No scene objects in player saves.
const sealedPage=p=>!!((progress.codexBits||0)&(1<<p.i));
function nextVolume(){return nearest(pagesOfSky,p=>!sealedPage(p))||library}
function volumeHint(){
 const p=nearest(pagesOfSky);
 if(finished(library))return '星印已掌握 · 打开地图可以在脚下留印';
 if(!progress.isReader)return (touch?'互动':'E')+' · 询问抄星师';
 if(flat(P,p)<4.8)return sealedPage(p)?'本卷已复原 · 跟随方向寻找下一卷':p.name+' · 用'+spells[p.element].name+'施法';
 return '复原星书 '+pagesOfSky.filter(sealedPage).length+' / 3 · '+nextVolume().name
}
function askScribe(){
 if(!progress.isReader&&flat(P,library)<5.8){
  panel('白夜书院','抄星师 · 冬迟','一道刻在雪地里的路标，也可以带人回家。\n\n请帮我补全三卷星书。靠近书台，按光芒的颜色施法。顺序由你决定。全部复原后，就可以在地图上留下自己的星印。',[['接受委托',()=>{
   progress.isReader=true;tracked=library;warnTime=0;persist();resume()
  }],['再看看',resume]])
 }else tell(volumeHint())
}
function mendPage(){
 const p=nearest(pagesOfSky);
 if(!progress.isReader||flat(P,p)>=4.8||sealedPage(p)){tell(volumeHint());return}
 if(school!==p.element){tell(p.name+'需要'+spells[p.element].name);beep(158,.14);return}
 progress.codexBits=(progress.codexBits||0)|(1<<p.i);
 P.a=heading(P,p);P.cast=.32;P.cool=.42;warnTime=0;
 arc(point(P),point(p),allColors[p.element]);pulse(p,gold,2,.4);
 if(pagesOfSky.every(sealedPage)){
  finish(library);tell('打开地图，选择「留印」记下当前地点',4)
 }else{chime();say(p.name+' · 已复原',1.5);persist()}
}
function buildLibrary(s,g,b){
 const town=group(scene);s.houses=town;
 for(let k of [-1,1]){
  spire(town,21*k,s.z-20,28,3.67,0x39367d);
  house(town,31*k,s.z-5,-k*PI/2,0x594f89,1.49,1);
  house(town,27*k,s.z+11,-k*2.08,0x693971,1.2,1);
  for(let i=0;i<4;i++){
   const x=k*(6.4+4.33*i);
   tube(b,0x47386c,x,3,-22,1,.75,6.36,8);solid(x,s.z-22,.96,6.15);
   for(let y of [.55,5.45])tube(b,0xdeaa63,x,y,-22,1.1,1,.31,8)
  }
  box(b,0x4c3b68,k*13.7,6.21,-22,18.3,.73,4.1);
  box(b,0xceefff,k*13.7,6.67,-22,18.6,.26,4.3);
  for(let i=0;i<5;i++){
   const x=k*(6+i*2.66),h=9+i*1.19;
   link(b,0xe9b15b,[x,h,-21.81],[x+2.93*k,h+1.25,-21.81],.071);
   link(b,0xdb9841,[x,h,-21.81],[x,h-1.06,-21.81],.052);
   put(b,gemGeo,0xffd287,x,h-1.39,-21.81,.31,.56,.31)
  }
 }
 parish.settle(town);
 s.pupils=[];mage(g,s);
 for(let p of pagesOfSky){
  const x=p.x,z=p.z-s.z;
  tube(b,0x3b4877,x,.44,z,.81,.55,.96,8);
  tube(b,0xffbb6f,x,.97,z,.81,.81,.19,8);
  solid(x,p.z,.64,1.18);
  const book=p.book=group(g,x,1.62,z);
  for(let side of [-1,1]){
   const page=group(book,.39*side,0);
   page.rotation.z=.28*side;
   box(page,0x4b325a,0,0,0,.87,.19,1.15);
   box(page,0xffe9b1,0,.14,0,.81,.16,1.08);
   for(let i=0;i<4;i++)box(page,i?0x7d5d64:allColors[p.element],0,.23,i*.21-.35,.58,.03,.047)
  }
  merge(book);
  p.beam=put(g,gemGeo,basic(allColors[p.element]),x,3,z,.33,.72,.33)
 }
 s.astrolabe=group(g,0,9.63,-21.8);
 for(let k=0;k<3;k++){
  const hoop=ring(s.astrolabe,k?glow(0xffc174):glow(0x92e7ff),0,0,0,3.58-.7*k,.028);
  hoop.rotation.y=k*PI/3
 }
 put(s.astrolabe,gemGeo,glow(0xf8f5de),0,0,0,.48,1.21,.48)
}
function libraryDraw(t){
 library.astrolabe.rotation.y=t*.47;
 for(const p of pagesOfSky){
  p.book.position.y=1.62+.17*sin(t*2+p.i);
  p.book.rotation.y=t*.52+p.i;
  p.beam.rotation.y=t*2;p.beam.material.color.setHex(sealedPage(p)?gold:allColors[p.element]);
  p.beam.position.y=sealedPage(p)?2.5:3.21+.29*sin(t*3+p.i)
 }
}
const markerStone=group(scene),sealBeam=group(markerStone);
ring(markerStone,glow(0x9dfeee),0,.07,0,1,.044).rotation.x=-PI/2;
put(sealBeam,gemGeo,glow(0xffe598),0,0,0,.171,.46,.171);
ring(sealBeam,glow(0x6ffeec),0,0,0,.52,.058);
markerStone.visible=false;
function validMark(){
 const s=progress.waymark;
 return finished(library)&&s&&Number.isFinite(s.x)&&Number.isFinite(s.z)&&Number.isFinite(s.a)&&s.x>=WEST&&s.x<=EAST&&s.z>=NORTH&&s.z<=SOUTH
}
function drawSeal(p,t){
 markerStone.visible=!!validMark()&&flat(p,progress.waymark)<92;
 if(!markerStone.visible)return;
 const {x,z}=progress.waymark;
 markerStone.position.set(x,ground(x,z),z);
 sealBeam.rotation.y=t*1.5;sealBeam.position.y=1.19+.14*sin(t*3)
}
function mapUnsafe(){
 return !!(active.some(e=>visible(e)&&flat(P,e)<(e.r>1?42:30))||race||linkTrial||flight||tether||duel||rally||P.diving||soaring||spar)
}
function setWaymark(){
 if(!finished(library)||mapUnsafe())return;
 if(!P.grounded||bloom&&flat(P,bloom)<2.4||Math.abs(P.y-ground(P.x,P.z))>.14||!unblocked(P.x,P.z,P.y,.33)){
  $('tip').textContent='请先落到开阔的地面，再留下星印。';return
 }
 progress.waymark={x:P.x,z:P.z,a:yaw};persist();resume();drawSeal(P,clock);
 pulse(P,0x89fff9,2.74,.38);chime();say('已在'+areaAt(P.x,P.z).name+'留下星印',2.3)
}
function recallMark(){
 if(!validMark()||mapUnsafe()||progress.mail)return;
 const {x,z,a}=progress.waymark;
 const dest={x,z,y:ground(x,z)};scenery(dest,clock);stream(dest);
 if(!unblocked(x,z,dest.y,.327)){
  scenery(P,clock);stream(P);$('tip').textContent='星印被障碍物挡住了，请在平地重新留印。';return
 }
 restVisit();clearSkyway();clearOwl();clearTether();resetRide();forgetThread();settleWings();clearFx();puzzle=null;
 Object.assign(P,dest,{a,vy:0,grounded:true,jumps:0,guard:false,attack:0,roll:0,cast:0,inv:2});
 yaw=a;pitch=.27;warnTime=0;refresh();persist();resume();pulse(P,0xffdc77,3,.34);chime();say('星印 · '+areaAt(x,z).name)
}
function mapControls(list,choose,nearby=[]){
 const select=$('itinerary');
 const stops=[...new Set([foxGlen,postHouse,arena,eyrie,...trials,...veils,caravan,library,...conservatories,ranch,forge,brass,chimes,bower,sunGate,pass,...mills,...mirrors,...falls,...nests,...lights,kingSite,...villages,...lords,...vaults])];
 const group=(title,a)=>{
  const el=document.createElement('optgroup');el.label=title;
  for(const s of a)el.appendChild(new Option((finished(s)?'✓ ':'')+s.name+' · '+Math.round(flat(P,s))+'米',String(s.id)));
  select.appendChild(el)
 };
 group('顺路捎信',nearby);
 group('大陆地标',stops);
 group('附近可重游',list.filter(s=>finished(s)&&canRevisit(s)&&!stops.includes(s)).sort((a,b)=>flat(P,a)-flat(P,b)).slice(0,7));
 group('附近的发现',list.filter(s=>!stops.includes(s)&&!finished(s)).sort((a,b)=>flat(P,a)-flat(P,b)).slice(0,14));
 select.onchange=()=>{if(select.value!=='')choose(sites[+select.value])};
 $('placeMark').hidden=$('recall').hidden=!finished(library);
 $('placeMark').disabled=$('recall').disabled=mapUnsafe();
 $('placeMark').onclick=setWaymark;$('recall').onclick=recallMark;
 $('recall').disabled=mapUnsafe()||!validMark();
 if(validMark()){
  const s=progress.waymark;
  $('placeMark').textContent='换到脚下';$('recall').textContent='返印 · '+areaAt(s.x,s.z).name
 }
}
