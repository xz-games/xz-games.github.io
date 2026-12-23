'use strict';
// A cleared place changes its function. Practice fights never change the quest or its first-clear loot.
const againTypes=new Set(['race','garden','camp','lord','king','runes','spring','cache','arena','roost','brass']);
const canRevisit=s=>againTypes.has(s.type);
let spar=null,returnGame=null;
const visitRecord=s=>progress.encores?.[s.id];
function restVisit(){
 if(spar){
  for(const e of spar.pack){
   e.max=e.normalMax;
   if(e.art)e.art.g.visible=false
  }
 }
 spar=returnGame=null
}
function buildArena(s,g,b){
 const dark=0x422340,brick=0x993035;
 for(let i=0;i<16;i++){
  if(i===0||i===8)continue;
  const a=i*PI/8,x=cos(a)*24,z=sin(a)*24,h=i%2?6.7:12;
  tube(b,dark,x,h*.5,z,2.2,1.24,h,8);
  tube(b,brick,x,h-1.08,z,1.54,1.72,1.74,8);
  tube(b,gold,x,h,z,1.82,2.06,.37,8);
  put(b,gemGeo,0xff9541,x,h+1.19,z,.7,2.25,.7);
  solid(x+s.x,z+s.z,2.1,h+3);
  if(i%2===0){
   const flag=group(b,x,h-3.57,z);flag.rotation.y=PI/2-a;
   box(flag,0x192c42,0,0,-1.68,2.48,5.25,.13);
   put(flag,gemGeo,gold,0,0,-1.82,.76,1.98,.13)
  }
 }
 s.embers=group(g);
 for(let i=0;i<18;i++){
  const a=i*TAU/18,h=1.6+i%4*1.25;
  put(s.embers,gemGeo,i%2?0xffd380:0xff7349,20*cos(a),h,20*sin(a),.12,.34,.12)
 }
 merge(s.embers);
 for(let radius of [4,18]){
  const r=ring(b,gold,0,.14,0,radius,radius===4?.035:.008);
  r.rotation.x=PI/2
 }
 for(let n=0;n<12;n++){
  const a=n*TAU/12;
  put(b,gemGeo,n%2?ivory:gold,16.6*cos(a),.16,16.6*sin(a),.87,.17,.37).rotation.y=-a
 }
}
function arenaDraw(s,t){
 s.embers.rotation.y=t*(spar?.s===s ? .243 : .045);
 s.embers.position.y=.55*sin(t*2);
 s.emblem.visible=!spar
}
function markRevisit(s,t){
 if(spar?.s===s||s.type==='race')return;
 s.wasVisited=true;if(s.crown)s.crown.visible=true;
 const star=s.emblem;star.visible=true;star.material=glow(visitRecord(s)?0x91fbe1:0xffd475);
 star.position.y=(s.type==='spring'?5.3:3.13)+.2*sin(t*2+s.id);
 star.rotation.z=.25*PI;
 if(s.type==='cache'&&returnGame?.s===s){
  star.material=glow(Math.abs(lockGap(returnGame))<.57?plumeBlue:plumeGold);
  star.position.x=1.6*sin(lockGap(returnGame));star.position.y=2.62+.56*cos(lockGap(returnGame))
 }else star.position.x=0;
 if(s.type==='garden'&&!s.crown){
  const b=group(s.g);
  for(let k=0;k<7;k++){
   const a=k*TAU/7;
   const p=group(b);p.rotation.y=a;
   put(p,gemGeo,k%2?0xf397ca:0xffe3b0,0,.75,1.04,.52,.38,1.43).rotation.x=-.66
  }
  merge(b);s.crown=b
 }
}
function returnInfo(s){
 const t=visitRecord(s);
 const hint={
  garden:'花弹簧 · 朝前上方起飞',cache:'转轮宝匣 · 在两道刻度重合时再按互动',
  runes:'回声记忆 · 记下咒语再依次施放',spring:'蓄满法力，强化下一发法术',
  race:'逆风逐光 · 从最后一环倒着跑'
 }[s.type];
 return (hint||(s===arena&&!finished(s)?'挑战三名守擂者 · 学习烬返':'再战幻影 · '+(progress.ember?'练习反击':'取胜习得烬返')))+(t?.best?' · 纪录 '+t.best.toFixed(2)+' 秒':'')
}
function rewardVisit(s,time=0){
 const book=progress.encores??={},old=book[s.id];
 const best=time?Math.min(old?.best||Infinity,time):0;
 book[s.id]={wins:(old?.wins||0)+1,best};
 const news=time?' · '+time.toFixed(2)+' 秒'+(best===time?' 新纪录':''):'';
 P.st=maxmp();P.hp=Math.min(maxhp(),P.hp+18);
 P.wind=Math.max(P.wind,24);
 if(s.type==='cache')progress.lifts=Math.min(finished(eyrie)?2:1,progress.lifts+1);
 if(s.type==='runes')P.gust=P.echoCd=P.owlCd=P.flowerCd=0;
 if(s===tracked)tracked=null;
 returnGame=null;warnTime=0;pulse(s,gold,4,.46);chime();persist();
 say((s.type==='cache'?'机关开启 · 乘岚充能':s.type==='runes'?'回声复苏 · 星风跃、回线、唤灵和花梯就绪':'重游成功 · 疾行 24 秒')+news,2.25)
}
function revisit(s){
 if(spar||duel||race||linkTrial||returnGame||!P.grounded)return;
 if(tracked===s)tracked=null;
 warnTime=bannerTime=0;skyChase=null;
 if(s.type==='garden'){
  P.jet=.84;P.drift=P.a=yaw;P.vy=23;P.jumps=1;P.surf=2.52;P.grounded=false;
  for(let k=0;k<8;k++){
   const a=k*PI/4,f=put(scene,gemGeo,glow(k%2?0xffb589:0xff93c3),P.x,P.y,P.z,.17,.38,.11);
   const x=P.x,y=P.y,z=P.z;fx(f,.76,u=>{f.position.set(x+4*u*sin(a),y+u*(13-9*u),z+4*u*cos(a));f.rotation.z=a+u*6})
  }
  beep(223,.38,'triangle',1344);return
 }
 if(s.type==='spring'){
  P.st=maxmp();P.counter=18;beep(510,.35,'sine',910);
  pulse(P,allColors[school],4,.61);say('蓄能 · 18 秒内下一次施法免费并强化');return
 }
 if(s.type==='race'){
  race={s,n:3,time:8,back:true};yaw=heading(P,s.route[3]);say('逆风逐光 · 反向穿环',1.4);return
 }
 if(s.type==='cache'||s.type==='runes'){
  const wins=visitRecord(s)?.wins||0;
  const seq=Array.from({length:3+Math.min(2,wins)},(_,i)=>(s.code[i%3]+i+2*wins+Math.floor(i/3))%4);
  returnGame={s,seq,i:0,t:0,v:2.75+Math.min(1.4,wins*.25),last:-1};
  beep(490,.19);return
 }
 const pack=foes.filter(e=>e.site===s);
 if(!pack.length)return;
 spar={s,pack,hp:P.hp,time:0};
 for(const e of pack){
  e.normalMax=e.max;e.max=Math.round(e.max*(s===arena&&!finished(s)?1:1.25+.1*Math.min(5,visitRecord(s)?.wins||0)));
  resetEnemy(e);e.cool=1.2;pulse(e,0xffb23d,2,.3)
 }
 P.inv=1;refresh();yaw=P.a=heading(P,nearest(pack));
 say('回响挑战 · 离开 43 米或按互动退出',1.8)
}
function endSpar(won){
 const {s,time,hp}=spar;
 restVisit();P.inv=1.55;
 for(const b of shots)if(b.owner?.site===s)b.life=0;
 if(!won){
  P.hp=hp;say('已离开对练 · 生命恢复至开战前');return
 }
 const first=!progress.ember;progress.ember=true;
 if(s===arena&&!finished(s))finish(s);
 rewardVisit(s,time);
 if(first)say('习得烬返 · 完美闪避或招架后施法，追加三道火光',3.4)
}
function emberReturn(){
 if(!progress.ember||P.emberCd>0)return;
 const targets=active.filter(e=>visible(e)&&flat(P,e)<18&&Math.abs(e.y-P.y)<6)
  .sort((a,b)=>flat(P,a)-flat(P,b)).slice(0,3);
 if(!targets.length)return;
 P.emberCd=6;
 for(let i=0;i<targets.length;i++){
  const e=targets[i],a=heading(P,e),source={x:P.x+sin(a+1.55)*(i-1)*1.22,y:P.y+2.33,z:P.z-cos(a+1.55)*(i-1)*1.22};
  arc(source,point(e),0xff8949);burst(point(e),0xffc155);
  strike(e,21*might(),e.r<=1)
 }
 pulse(P,0xffbb5c,2.4,.31);beep(390,.37,'sawtooth',86,.025)
}
function lockGap(q){
 return delta(0,q.v*q.t-PI)
}
function returnHint(key){
 const q=returnGame;
 if(q.s.type==='cache'){
  const d=lockGap(q),n=Math.round((d/PI+1)*6);
  return key+' · '+Array.from({length:13},(_,i)=>n===i?'◆':i===6?'◇':'─').join('')+(Math.abs(d)<.57?' 合锁！':' 对齐菱形')
 }
 if(q.t<q.seq.length*.78)return '记住 '+(1+Math.floor(q.t/.78))+'/'+q.seq.length+'　'+spells[q.seq[Math.floor(q.t/.78)]].name;
 return '按顺序施法 · '+q.i+' / '+q.seq.length+'　'+key+' 重听'
}
function returnInput(k){
 const q=returnGame;
 if(q.s.type==='cache'){
  if(k!=='KeyE')return false;
  if(Math.abs(lockGap(q))<.57)rewardVisit(q.s,q.t);
  else{beep(140,.2);say('没对齐 · 等下一圈',.75)}
  return true
 }
 if(k==='KeyE'){q.t=q.i=0;q.last=-1;return true}
 if(k!=='KeyJ')return false;
 if(q.t<q.seq.length*.78)return true;
 if(school!==q.seq[q.i]){q.i=0;beep(158,.18);say('顺序错了 · 再试一次',.95);return true}
 arc(point(P),{x:q.s.x,y:q.s.y+3,z:q.s.z},allColors[school]);
 beep(530+q.i*112,.16);P.cast=.32;
 if(++q.i===q.seq.length)rewardVisit(q.s,q.t);
 return true
}
function returnTick(dt){
 if(spar){
  spar.time+=dt;
  if(flat(P,spar.s)>43)endSpar(false)
 }
 const q=returnGame;if(!q)return;
 q.t+=dt;
 if(flat(P,q.s)>8||q.t>26){returnGame=null;return}
 if(q.s.type==='runes'){
  const i=Math.floor(q.t/.78);
  if(q.last!==i&&i<q.seq.length){
   const n=q.seq[i];q.last=i;
   pulse(q.s,allColors[n],2.65,.76);beep(350*Math.pow(1.19,n),.49,'sine',351*Math.pow(1.19,n))
  }
 }
}
