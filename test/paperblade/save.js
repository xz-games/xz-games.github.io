'use strict';
let wall=[],persistent=true;
const skip=new Set(['model','body','parts','limbs','prop','pressed']);
function read(key,alt){
 try{const raw=localStorage.getItem(key);return raw?JSON.parse(raw):alt}
 catch(e){persistent=false;return alt}
}
function writeSave(){
 if(!S||!H)return false;
 try{
  localStorage.setItem(C.slot,JSON.stringify(S,(key,value)=>skip.has(key)?undefined:value));
  localStorage.setItem(C.lang,JSON.stringify(lang));
  dirty=false;persistent=true;return true
 }catch(e){persistent=false;toast(L('error'));return false}
}
function record(reason){
 const repaired=H.log.filter(l=>l.join&&!l.singe);
 wall.push({reason,day:1+floor(S.time/C.day),seams:repaired.length,parts:repaired.map(l=>l.i),saved:S.villages.filter(v=>v.defended||v.freed).map(v=>v.i),cause:H.cause});
 try{localStorage.setItem(C.wall,JSON.stringify(wall))}catch(e){toast(L('error'))}
}
function chronicle(){
 let q=title(L('liberated')+' · '+S.villages.filter(v=>v.freed).length+' / 5');
 q+=row(L('tapes')+' · '+H.log.filter(l=>l.join).length,L('threat')+' · '+S.hate);
 for(const l of H.log)q+=row('№ '+l.n+' · '+L('parts')[l.i],L(l.singe?'burned':l.join?l.patch?'replace':'heal':'scar'));
 q+=title(L('falls')+' · '+wall.length);
 if(!wall.length)q+='<p>'+L('empty')+'</p>';
 for(let i=wall.length-1;i>=0;i--){
  const r=wall[i];
  q+=row('№ '+(i+1)+' · '+(r.reason==='win'?L('win'):r.reason==='death'?L('death')[r.cause]:L('reset'))+
   hint(L('tapes')+' '+r.seams+' · '+L('joints')+' '+r.parts.map(n=>L('parts')[n]).join(' · '))+
   hint(L('liberated')+' · '+r.saved.map(n=>L('region')[n]).join(' · ')),L('days')+' '+r.day)
 }
 return q+row(L('tip'),btn('reset',L('reset')))
}
function restore(a){
 invalidate(a);a.prop=null;
 if(a.move==='grip'&&a.windup&&a.alive)grabbed=a;
 a.flying=false;a.y=groundAt(a.x,a.z)
}
function migrate(data){
 if(!data||!data.hero||data.version>C.version||data.villages?.length!==5||!data.camps)return false;
 if(data.version===1){
  data.flags??=[];data.hate??=0;data.loot??=[];data.hero.log??=[];data.found??=[0,0,0,0,0];
  data.trip??=Array(9).fill(0);data.version=C.version
 }
 return data.version===C.version
}
function newWorld(){
 S={version:C.version,uid:0,seq:0,people:[],villages:[],camps:[],flags:[],loot:[],props:[],charred:[],
  time:C.newRun,coins:C.coins,bag:C.pack.slice(),trip:Array(9).fill(0),flint:0,found:Array(5).fill(0),
  gear:{armor:0,blade:0},scraps:0,
  lastVillage:0,inside:true,won:false,hate:0,bossDead:false,rain:false,nextWeather:C.weather,
  nextRaid:C.raid,nextCart:C.caravan,nextShop:C.shopCycle,post:0};
 H=S.hero=person('hero',C.start[0],C.start[1],0);
 for(let i=0;i<5;i++){
  const v=town(i);S.villages.push(v);
  addPerson('healer',v.x-2.9,v.z+1,i);
  addPerson('folk',v.x+1.23,v.z+1.1,i);
  addPerson('folk',v.x-1.2,v.z-4,i)
 }
 for(let i=0;i<6;i++){
  const p=i===5?C.lair:C.camps[i],c={i,x:p[0],z:p[1],stock:[3,2,0,0,0,1,0,0,4],grudge:false,noMedic:false,
   clear:false,ash:false,alert:0,fire:0,returns:0,revenge:false};
  S.camps.push(c);populate(c)
 }
 makeProps();writeSave()
}
function loadSave(){
 wall=read(C.wall,[]);if(!Array.isArray(wall))wall=[];
 lang=read(C.lang,'en')==='zh'?'zh':'en';document.documentElement.lang=lang;
 let data=read(C.slot,null);
 if(migrate(data)){
  S=data;S.charred??=[];S.gear??={armor:0,blade:0};S.scraps??=0;H=S.hero;restore(H);S.people.forEach(restore)
 }else if(!data)newWorld();
 else throw Error('Incompatible save · paperblade.v1');
 if(!persistent)toast(L('error'))
}
function resetRun(){
 record('reset');grabbed=null;sewn.length=0;
 for(const p of missiles)p.live=false;
 for(const p of loose)p.time=0;
 for(const p of splinters)p.time=0;
 newWorld();refresh=true;stopWalk();closeBook()
}
function respawn(){
 const v=S.villages[S.lastVillage];
 H.x=v.x;H.z=v.z+6;H.y=groundAt(H.x,H.z);H.a=H.anchor=0;
 H.immune=C.grace;H.alive=true;H.fall=0;H.blade='sheath';H.wait=0;H.order=null;
 for(const l of H.log)if(!l.i&&!l.singe&&!l.join&&l.attack===H.lastHit&&H.cause!==4){l.join=true;l.patch=true;l.tint=0xf3d7a9}
 invalidate(H);toast(L('fallen'));writeSave()
}
addEventListener('pagehide',writeSave);
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)writeSave();
 resume()
});
