'use strict';
// 落地影铺到比肩更宽，才不会被身体整个盖住（原来 .53×.36，脚边几乎看不见影子）
const hero=walker(),foot=shade(scene,0,0,0,1.05,.72),shots=[],effects=[],active=[];
inkEdge(hero.g);
const saveKey='starwalker:run:1',keys=new Set(),sticky={x:0,z:0},map=Math.hypot;
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
document.body.classList.toggle('touch',touch);
const P={};
let clock=0,mode='title',yaw=0,pitch=.29,walk=0,cameraShake=0,hitstop=0,soundOn=true,audioContext;
let warning='',warnTime=0,bannerTime=0,autosave=0,cacheTime=0,chain=0,counterCut=false;
let linkTrial=null;
let progress,school=0,tracked=null,race=null,puzzle=null,focus=null,completed,discovered;
const finished=s=>s.type==='town'?progress.towns.includes(s.id):completed.has(s.id);
const seals=()=>lords.filter(finished).length;
const maxhp=()=>100+seals()*12+Math.min(120,progress.gardens*4);
const maxmp=()=>100+Math.min(100,progress.wells*5);
const level=()=>1+Math.min(19,Math.floor(progress.xp/4));
const might=()=>1+.055*(level()-1)+.075*progress.claims.length;
const visible=e=>e.hp>0&&(e.type!=='shade'||e.site===duel)&&(e.site===spar?.s||e.site!==arena&&!finished(e.site))&&(e.type!=='king'||seals()>=4);
function fresh(){
 return {towns:[],done:[],seen:[],requests:[],claims:[],xp:0,gardens:0,wells:0,school:0,checkpoint:0,x:0,z:26,hp:100,mp:100,pin:null}
}
function load(){
 try{const r=JSON.parse(localStorage.getItem(saveKey));
 if(r&&Array.isArray(r.done)&&Number.isFinite(r.x)&&Number.isFinite(r.z))return {...fresh(),...r}
 }catch{}return null
}
let noStorage=false;
function persist(){
 if(mode==='title'||P.hp<=0)return;
 Object.assign(progress,{done:[...completed],seen:[...discovered],school,x:P.x,z:P.z,hp:P.hp,mp:P.st,pin:tracked?.id??null});
 try{localStorage.setItem(saveKey,JSON.stringify(progress))}catch{if(!noStorage)say('无法保存进度，请允许浏览器存储',4);noStorage=true}
 autosave=6
}
const maxPixels=()=>Math.min(5300000,Math.ceil(innerWidth*innerHeight*Math.min(1.75,devicePixelRatio||1)**2));
let pixelCap=maxPixels(),priorMax=pixelCap;
function resize(){
 const w=Math.max(1,innerWidth),h=Math.max(1,innerHeight);
 const limit=maxPixels();
 if(limit!==priorMax){pixelCap=limit;priorMax=limit}
 renderer.setDrawingBufferSize(w,h,Math.min(1.75,devicePixelRatio||1,Math.sqrt(pixelCap/(w*h))));
 camera.aspect=w/h;camera.updateProjectionMatrix()
}
resize();window.addEventListener('resize',resize);

function beep(f=440,len=.12,type='sine',end=f*.6,volume=.065){
 if(!soundOn||!audioContext)return;
 const ctx=audioContext,t=ctx.currentTime,o=ctx.createOscillator(),amp=ctx.createGain();
 o.type=type;o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+len);
 amp.gain.setValueAtTime(volume,t);amp.gain.exponentialRampToValueAtTime(.0001,t+len);
 o.connect(amp);amp.connect(ctx.destination);o.start();o.stop(t+len)
}
function audioStart(){
 try{if(!audioContext)audioContext=new AudioContext();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{})}catch{}
}
function chime(){[440,554,659,880].forEach((n,i)=>setTimeout(()=>beep(n,.42,'sine',n,.08),i*86))}
function say(s,d=1.7){$('notice').textContent=s;bannerTime=d}
function tell(s,d=2.3){warning=s;warnTime=d}

function point(p){return {x:p.x,y:p.y+1+(p===P&&p.mounted?.94:0),z:p.z}}
function nearest(items,cond=()=>true,p=P){
 let best=Infinity,chosen=null;
 for(const s of items){if(!cond(s))continue;let d=flat(p,s);if(d<best){chosen=s;best=d}}
 return chosen
}
function destination(){
 if(rally)return rally.s.posts[rally.i];
 if(flight)return flight.s.gates[flight.n];
 if(race)return race.s.route[race.n];
 if(linkTrial)return linkTrial.s.ends[1-linkTrial.end];
 if(thread?.end)return thread.end;
 if(nearSong())return songTarget();
 if((tracked===library||!tracked&&areaAt(P.x,P.z)===frostShelf)&&!finished(library))return progress.isReader?nextVolume():library;
 if(skyChase?.lesson||wildEvent?.lesson||spar)return null;
 if(progress.mail)return sites[progress.mail.id];
 if(P.z< -2850&&!finished(plumeTower)&&!tracked)return plumeTower;
 if(areaAt(P.x,P.z)===petalVale&&!finished(pollenCourt)&&!tracked)return pollenCourt;
 if(areaAt(P.x,P.z)===loomVale&&!finished(spindle)&&!tracked)return spindle;
 if(areaAt(P.x,P.z)===lanternWood&&!finished(foxGlen)&&!tracked)return foxGlen;
 if(areaAt(P.x,P.z)===violetHills&&!finished(postHouse)&&!tracked)return postHouse;
 if(areaAt(P.x,P.z)===cinderRise&&!finished(arena)&&!tracked)return arena;
 if(areaAt(P.x,P.z)===auroraSteppe&&!finished(eyrie)&&!tracked)return eyrie;
 if(P.z< -1790&&!tracked&&falls.some(s=>!finished(s)))return nearest(falls,s=>!finished(s));
 if(tracked===chimes||!tracked&&areaAt(P.x,P.z)===terraces&&!finished(chimes))return bellTarget();
 if((tracked===caravan||!tracked&&areaAt(P.x,P.z)===badland)&&!finished(caravan))return caravanBlock()||wagon;
 if(tracked)return tracked;
 if(areaAt(P.x,P.z)===moor&&lapCount()<3)return nearest(trials,s=>!finished(s));
 if(areaAt(P.x,P.z)===umbra&&trialCount()<3)return nearest(veils,s=>!finished(s));
 if(areaAt(P.x,P.z)===orchard&&bloomCount()<3)return nearest(conservatories,s=>!finished(s));
 if(areaAt(P.x,P.z)===copper&&(!finished(forge)||!finished(brass)))return finished(forge)?brass:forge;
 if(areaAt(P.x,P.z)===pasture&&!finished(ranch))return ranch;
 if(areaAt(P.x,P.z)===luma&&!finished(bower))return bower;
 if(areaAt(P.x,P.z)===glassVale&&solvedMirrors()<3)return nearest(mirrors,s=>!finished(s));
 if(areaAt(P.x,P.z)===crags&&subdued()<3)return nearest(nests,s=>!finished(s));
 if(areaAt(P.x,P.z)===amber&&turbines()<3)return nearest(mills,s=>!finished(s));
 if(!progress.towns.length)return villages[0];
 if(seals()>=4&&!finished(kingSite))return kingSite;
 return nearest(lords,s=>!finished(s))||nearest(sites,s=>!finished(s))
}
function finish(s){
 if(finished(s))return;
 completed.add(s.id);discovered.add(s.id);if(tracked===s)tracked=null;
 const oldLevel=level();
 const won=s.type==='king',major=s.type==='lord',garden=s.type==='garden',well=s.type==='spring';
 progress.xp+=major||s.type==='roost'?5:['runes','race','camp'].includes(s.type)?2:1;
 if(garden)progress.gardens++;if(well)progress.wells++;
 if(major||garden||well||won)P.hp=maxhp();
 P.st=maxmp();
 const prize=s===plumeTower?'习得浮咏 · 高处按住施法悬停':s===pollenCourt?'习得绽翼 · 下劈接跳跃，追敌定身':s===spindle?'习得流梭 · 闪避接施法，沿途留丝':s===cairn?'习得霜翎 · 第三跳升空并冻结附近的敌人':s===loom?'习得织星 · 2.5 秒内对同一目标交替施法，回 8 魔力':s===eyrie?'乘岚可储备两次':s.posts?'踏风跃强化':s.type==='veil'?'幻身承伤次数 +1':s===caravan?'引燃范围提升至 10 米':s===library?'星印已解锁':s.type==='orchid'?(bloomCount()===1?'花梯已解锁':'花梯高度 +1 米'):s===brass?'回程伤害 +8':s===forge?'已掌握回轮 · 按住格挡半秒后松开':s===ranch?'已学会唤鹿术':s.type==='meteor'?'坠星斩伤害 +5':s===chimes?'星索强化':s.type==='roost'?'折光威力 +6 · 日珀 '+subdued()+'/3':lights.includes(s)?(lit()===3?'星风跃强化 · 冷却 5 秒':'星灯 '+lit()+'/3'):s.type==='vault'?'永久获得「'+boons[s.area.i][1]+'」':major?'守印 '+seals()+'/9 · 生命上限 +12':garden&&progress.gardens<=30?'生命上限 +4':well&&progress.wells<=20?'魔力上限 +5':level()>oldLevel?'法术升至 '+level()+' 级':'获得星尘 · '+progress.xp;
 say(s.name+'  ·  '+prize,3);chime();persist();
 if(won)panel('STARWALKER','群星重燃','你用 '+seals()+' 枚守印解除了蚀星王的封锁。九域的法师会记住这一天。\n已完成 '+completed.size+' 处探索。余下的守主、奇遇和村镇委托仍可继续挑战。',[['继续探索',resume],['返回标题',title]]);
 else if(major&&seals()===4){tracked=kingSite;tell('四印齐聚，空曜城已开启。按 M 查看地图',7)}
}
const errands=['runes','camp','race','garden','cache','spring','race','runes','camp'];
const job=a=>nearest(sites,s=>s.area===a&&s.type===errands[a.i],villages[a.i]);
function visit(s){
 const a=s.area,n=a.i,t=job(a),claimed=progress.claims.includes(n);
 if(!finished(s))progress.towns.push(s.id);
 if(tracked===s)tracked=null;
 progress.checkpoint=n;P.hp=maxhp();P.st=maxmp();
 if(!progress.requests.includes(n))progress.requests.push(n);
 persist();beep(650,.4,'sine',1120);
 const ready=t&&finished(t);
 const detail=claimed?'你的委托已完成，魔法威力已永久提升。':ready?'你完成了委托，可以领取增幅符。':'委托 · '+t.name+'（距此 '+Math.round(flat(t,s))+' 米）\n完成后回来领取增幅符，法术威力永久增加 7.5%。';
 const buttons=[['离开',resume]];
 if(!claimed)buttons.push([ready?'领取增幅符':'追踪委托',()=>{
  if(ready){progress.claims.push(n);chime();say('法术威力提升 7.5%')}
  else tracked=t;
  persist();resume()
 }]);
 buttons.push(['查看地图',showMap]);
 panel(a.town+'  /  '+spells[s.element].name+' · 已恢复',a.mage,a.line+'\n\n<strong>'+detail+'</strong>\n已点亮传送阵，可从地图返回这里。',buttons)
}
function switchIndex(s){return flat(s.ends[0],P)<flat(s.ends[1],P)?0:1}
function useConduit(s){
 const i=switchIndex(s),end=s.ends[i],other=s.ends[1-i];
 if(flat(P,end)>4){tell('到两端的晶柱旁施法，四秒内点亮两端');return}
 if(school!==end.e){tell('这里需要 '+spells[end.e].name,1.25);return}
 if(linkTrial?.s===s&&linkTrial.end!==i){
  linkTrial=null;arc({...end,y:s.y+2},{...other,y:s.y+2},0xffec83);
  finish(s);tell(boons[s.area.i][2],4)
 }else{
  race=null;linkTrial={s,end:i,time:4};P.a=yaw=heading(P,other);
  say('跑向另一端 · 切换至 '+spells[other.e].name,1.6);beep(740,.24)
 }
}
function localSite(){
 if(!finished(caravan)&&flat(P,wagon)<7&&Math.abs(P.y-wagon.y)<5)return caravan;
 return nearest(sites,s=>s!==caravan&&(s.type==='town'||s===plumeTower||s===pollenCourt||s===spindle||s===cairn||s===loom||s===foxGlen||s===postHouse||canRevisit(s)||s===eyrie||s.posts||s.gates||!finished(s))&&flat(P,s)<(s===plumeTower?18:s===pollenCourt?28:s===spindle?31:s===cairn?26:s===loom?22:s===library?19:s.type==='orchid'?17:s===ranch?15:s===bower?31:s.type==='mirror'?24:s.type==='vault'?19:s.type==='king'?14:5.5)&&Math.abs(P.y-s.y)<6)
}
function interact(s=localSite(),viaCast=false){
 if(!viaCast){
  const apprentice=helper();
  if(apprentice){consult(apprentice);return}
 }
 if(!s)return;
 if(s===plumeTower){tell(levitate.lesson,2);return}
 if(s===pollenCourt){tell(corolla.hint(),2);return}
 if(s===spindle){tell(shuttle.hint(),2.5);return}
 if(s===cairn){tell(finished(cairn)?rime.lesson:rime.hint(),2.1);return}
 if(s===loom){weave.play();return}
 if(s===foxGlen){if(!viaCast)chooseWild();return}
 if(s===postHouse){if(!viaCast)visitPost();return}
 if(s===arena||finished(s)&&canRevisit(s)){if(!viaCast)revisit(s);return}
 if(s===eyrie){if(!viaCast)startRayLesson();return}
 if(s===chimes||s.type==='meteor')return;
 if(s.posts){if(!viaCast)startLap(s);return}
 if(s.type==='veil'){beginDuel(s);return}
 if(s===caravan){beginEscort();return}
 if(s===library){askScribe();return}
 if(s.type==='orchid'){tell(orchidHint(s));return}
 if(s===forge){finish(s);tell('按住格挡至金光亮起再松手 · 去东边迎战铜轮巨像',4);return}
 if(s===brass){tell('让回旋的光轮从背后击中巨像');return}
 if(s===ranch){bindStag();return}
 if(s===bower){completeChord();return}
 if(s.gates){if(!viaCast)startFlight(s);return}
 if(s.type==='mirror'){tell(threadHint(s));return}
 if(s.type==='vault'){useConduit(s);return}
 if(s.type==='town'){if(!viaCast)visit(s);return}
 if(['lord','camp','king','roost'].includes(s.type)){if(!viaCast)tell(s===kingSite&&seals()<4?'需要四枚守印才能唤醒蚀星王':'消灭这里的守卫');return}
 if(s.type==='race'){
  if(viaCast||race)return;
  linkTrial=null;race={s,n:1,time:8};yaw=heading(P,s.route[1]);say('逐光 · 依次穿过三道青色光环');return
 }
 if(finished(s))return;
 if(s.type==='runes'){
  if(!puzzle||puzzle.s!==s)puzzle={s,n:0};
  if(s.code[puzzle.n]!==school){puzzle.n=0;tell('星纹熄灭，按顺序重新点亮',1);beep(143,.14);return}
  puzzle.n++;beep(400+puzzle.n*170,.23);
  if(puzzle.n<3)return;
  puzzle=null
 }else if(s.type!=='spring'&&school!==(s.type==='garden'?3:s.element)){
  tell('试试 '+spells[s.type==='garden'?3:s.element].name,1.2);return
 }
 pulse(s,allColors[school],3.5,.45);finish(s)
}
function eventStep(dt){
 corolla.tick(dt);shuttle.tick(dt);rime.tick(dt);weave.tick(dt);
 escortTick(dt);duelTick(dt);returnTick(dt);
 if(puzzle&&flat(P,puzzle.s)>7)puzzle=null;
 if(linkTrial&&(linkTrial.time-=dt)<=0){say('晶柱已熄灭，再试一次');linkTrial=null}
 if(!race)return;
 race.time-=dt;
 if(race.time<0){say('试炼超时，可回到起点再试');race=null;return}
 const p=race.s.route[race.n];
 if(flat(P,p)<2.36&&Math.abs(P.y-p.y)<3.45){
  pulse(p,0x99ffec,3,.38);beep(720+race.n*100);
  if(race.back){
   if(--race.n===0){const time=8-race.time,s=race.s;race=null;rewardVisit(s,time)}
  }else if(++race.n===4){const s=race.s;race=null;finish(s)}
 }
}
// Only nearby creatures need to think, animate or draw.
function refresh(){
 active.length=0;
 for(const e of foes){
  if(visible(e)&&flat(P,e)<105){
   if(!e.art)e.art=foeArt(e);
   active.push(e);e.art.g.visible=true
  }else{
   if(e.art)e.art.g.visible=false;
   if(flat(P,e)>112&&e.phase!=='wait'&&e.hp>0)resetEnemy(e)
  }
 }
 for(const s of sites)if((s.x-P.x)**2+(s.z-P.z)**2<85**2)discovered.add(s.id);
 cacheTime=.23
}
function resetEnemy(e){
 Object.assign(e,{hp:e.max,x:e.ox,z:e.oz,y:ground(e.ox,e.oz),phase:'wait',turn:0,flareCd:0,exposed:0,dir:PI,timer:1,cool:.65,slow:0,burn:0,root:0,stun:0,flash:0})
}
function aimed(range=34,arc=.92,from=P){
 let score=Infinity,best=null;
 for(const e of active)if(visible(e)){
  const d=flat(from,e),a=Math.abs(delta(yaw,heading(from,e)));
  if(d>range+e.r||a>arc&&d>3||d+12*a>=score)continue;
  score=d+12*a;best=e
 }
 return best
}
function hurt(damage,from){
 if(P.hp<=0||mode!=='play')return;
 if(P.inv>0){
  if(P.roll>0&&!P.counter){P.counter=1.6;P.st=maxmp();say('完美闪避 · 下次施法强化',1.2);beep(900,.17)}
  return
 }
 if(P.guard&&P.st>=7&&Math.abs(delta(P.a,heading(P,from)))<1.58){
  P.st-=7;P.inv=.24;P.recover=.65;
  if(P.blockTime>.01){strike(from,27*might());from.stun=.73;P.counter=1.5;say('弹反 · 施法强化',1.2)}
  beep(270,.13,'triangle',980);pulse(P,0x96eeff,1.65,.23);return
 }
 P.hp=Math.max(0,P.hp-damage);P.hit=.32;P.inv=.61;cameraShake=.125;hitstop=Math.max(hitstop,.055);
 beep(150,.17,'triangle',54);if(P.hp<=0){if(spar)endSpar(false);else{dropMail();defeat()}}
}
function strike(e,damage,stagger=false){
 if(!visible(e))return;
 if(e.type==='shade'&&!(e.exposed>0))damage*=.35;
 if(e.type==='brass'&&!(e.exposed>0))damage*=.43;
 if(e.type==='raptor'&&!(e.exposed>0))damage*=.36;
 e.hp=Math.max(0,e.hp-damage);e.flash=.11;
 // 打击停顿 + 镜头一震：命中瞬间把世界放慢几十毫秒，手感立刻“实”起来
 hitstop=Math.max(hitstop,damage>=27?.068:.042);
 cameraShake=Math.max(cameraShake,stagger?.085:.048);
 if(stagger)e.stun=.43;
 if(!e.hp){
  if(blessed(5))P.hp=Math.min(maxhp(),P.hp+6);
  e.art.g.visible=false;pulse(e,allColors[e.school],e.r*3,.4);burst(point(e),gold);P.st=Math.min(maxmp(),P.st+16);
  if(!foes.some(o=>o.site===e.site&&o.hp>0)){
   if(spar?.s===e.site)endSpar(true);else finish(e.site)
  }
 }
}
