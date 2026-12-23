'use strict';
const runes=[
 'M12 2C14 9 21 11 20 16A8 8 0 0 1 4 15Q4 11 8 8L9 13Q13 10 12 2ZM12 15Q8 21 12 21T12 15Z',
 'M12 2V22M4 7L20 17M4 17L20 7M8 4L12 7L16 4M8 20L12 17L16 20M4 11L8 10L7 6M20 13L16 14L17 18',
 'M14 2L4 14H11L9 22L20 9H13Z',
 'M4 21Q9 10 16 8M7 16Q3 6 20 3Q22 21 7 16ZM11 12L15 13'
];
for(let i=0;i<4;i++){
 const b=document.createElement('button'),s=spells[i];
 b.innerHTML='<small>'+(i+1)+'</small><svg viewBox="0 0 24 24"><path d="'+runes[i]+'"/></svg><span>'+s.name+'</span>';
 b.style.setProperty('--tone',tagColor(s.color));b.title=s.info+' 消耗 '+s.cost+' 魔力';
 b.onclick=()=>{if(mode==='play')selectSchool(i)};$('spells').appendChild(b)
}
$('health').innerHTML='<i><b></b></i>'.repeat(5);
const meleeButton=document.querySelector('[data-key="KeyF"]');
function hud(){
 if(meleeButton&&touch){
  const ready=!P.grounded&&!P.mounted&&!rally&&!soaring&&!flight&&!tether&&P.y-ground(P.x,P.z)>2.2&&P.st>=10&&!P.attack;
  const label=ready?'下劈':'近战';
  if(meleeButton.textContent!==label)meleeButton.textContent=label
 }
 $('petal').hidden=!bloomCount();
 $('petal').textContent=(touch?'':'B ')+(bloom?'花台 '+Math.ceil(7-bloom.age):P.flowerCd>0?Math.ceil(P.flowerCd)+' 秒':'花梯');
 $('petal').classList.toggle('springing',!!bloom);
 $('ride').hidden=!finished(ranch);$('ride').textContent=(touch?'':'T ')+(P.mounted?'下鹿':'唤鹿');
 $('ride').classList.toggle('charged',P.mounted);
 $('summon').textContent=(touch?'':'V ')+(owl?owl.node==null?'合击 ×'+owl.charges:'守灯 '+Math.ceil(owl.remaining):P.owlCd>0&&!nearSong()?P.owlCd.toFixed(1)+' 秒':'唤灵');
 $('summon').classList.toggle('charged',!!owl);
 $('echo').textContent=(touch?'':'X ')+(thread?'返回 '+thread.left.toFixed(1):P.echoCd>0?P.echoCd.toFixed(1)+' 秒':'回线');
 $('echo').classList.toggle('cool',P.echoCd>0);$('echo').classList.toggle('charged',!!thread);
 $('gust').classList.toggle('cool',P.gust>0);
 $('gust').textContent=(touch?'':'R ')+(P.gust>0?P.gust.toFixed(1)+' 秒':'星风跃');
 const hp=maxhp(),g=destination(),a=areaAt(P.x,P.z),s=localSite();
 Array.from($('health').children).forEach((n,k)=>n.firstChild.style.width=clamp(P.hp/hp*5-k,0,1)*100+'%');
 $('energy').firstChild.style.width=P.st/maxmp()*100+'%';
 $('stats').textContent='生命 '+Math.ceil(P.hp)+' / '+hp+'　魔力 '+Math.floor(P.st);
 $('region').textContent=a.name+'　Lv. '+level()+(P.wind>0?'　疾行 '+Math.ceil(P.wind)+'s':'')+(progress.lifts?'　乘岚 ×'+progress.lifts:'');
 const sealsText=finished(kingSite)?'九域巡游':seals()>=4?'守印 '+seals()+'/9':'守印 '+seals()+'/4';
 const quest=progress.mail&&g===sites[progress.mail.id]?'飞信 '+g.name+'　'+progress.mail.seals+'/3':spar?'回响 '+spar.time.toFixed(1)+' 秒 · '+(touch?'互动':'E')+' 退出':skyChase?.lesson?'追风 '+skyChase.n+'/3　向北':rally?'风旗 '+rally.i+'/'+rally.s.posts.length+'　'+rally.t.toFixed(1)+' 秒':'<b>'+sealsText+'</b>'+(flight?'风环 '+flight.n+' / '+flight.s.gates.length+'　'+flight.score+' 分':thread?.site?'跑向对面光盘':linkTrial?'晶柱 '+linkTrial.time.toFixed(1)+' 秒':race?(race.back?'逆风 ':'逐光 ')+(race.back?3-race.n:race.n-1)+'/3　'+race.time.toFixed(1)+' 秒':g?.name||'探索完成');
 if($('quest').innerHTML!==quest)$('quest').innerHTML=quest;
 focus=aimed(34)||nearest(active,e=>visible(e)&&flat(e,P)<16);
 $('foe').hidden=!focus;
 if(focus){
  const e=focus;
  $('foename').textContent=e.name+'   '+Math.ceil(e.hp)+' / '+e.max;
  $('enemyhp').firstChild.style.width=e.hp/e.max*100+'%';
  $('tell').textContent=e.exposed>0?'破甲 '+e.exposed.toFixed(1)+' 秒 · 追击':e.stun>0?'失衡 · 追击':e.slow>0?'冰冻 · 试试奔雷':e.phase==='aim'?{星镖:'星镖 · 留影再侧移',轮扫:'轮扫 · 跳过低空弹幕',陨火:'陨火 · 离开落点',冰扇:'冰扇 · 格挡',雷贯:'雷贯 · 横闪',藤牢:'藤牢 · 跳起',重击:'重击 · 跳起',星矢:'星矢 · 格挡',突进:'突进 · 横闪'}[e.skill]:e.root>0?'缠根':e.burn>0?'灼烧':''
 }
 $('way').hidden=!!flight||!g||!!focus&&!race||flat(P,g)<2;
 if(!$('way').hidden){
  const q=new T.Vector3(g.x,(g.y??ground(g.x,g.z))+(flight?0:race?2.9:4.7),g.z);
  camera.updateMatrixWorld();q.project(camera);
  const dir=delta(yaw,heading(P,g)),back=q.z>1||q.z< -1||Math.abs(q.x)>.94;
  $('way').style.left=(back?(dir<0?7:93):clamp(50+q.x*50,7,93))+'%';
  $('way').style.top=(back?50:clamp(50-q.y*50,24,68))+'%';
  $('distance').textContent=(back?(dir<0?'‹ ':'› '):'')+Math.round(flat(P,g))+' m'
 }
 let hint='';
 const e=touch?'互动':'E';
 if(s&&!race){
  if(s===loom&&(!finished(loom)||bannerTime<=0))hint=weave.hint(e);
  if(s===foxGlen)hint=e+' · 挑选奇遇';
   if(s===postHouse)hint=e+' · 查看邮路';
   if(s===eyrie&&!skyChase?.lesson)hint=e+' · '+(finished(s)?'重试':'追三枚风羽 · 扩充乘岚')+'　向北出发';
   if(s.type==='orchid')hint=orchidHint(s);
  if(s.posts)hint=e+' · 试骑'+(bestLap(s)?' · 最佳 '+bestLap(s).time.toFixed(2)+' 秒':' · 完成可学踏风跃');
  if(s.type==='veil'&&!duel)hint=e+' · 唤醒影徒，学习幻身';
  if(s===caravan)hint=wagonHint();
  if(s===library)hint=!progress.isReader&&flat(P,s)>5.8?'到书院中央与抄星师交谈':volumeHint();
  if(s===forge)hint=e+' · 学习回轮';
  if(s===ranch)hint=ranchHint();
  if(s===bower)hint=owlHint();
  if(s.gates)hint=e+' · '+(finished(s)?'再次试飞 · 最佳 '+windRecord(s)+' 分':'乘风试飞')+'　穿环后掠风抬升';
  if(s.type==='vault'){
   const i=switchIndex(s),end=s.ends[i];
   hint=s.name+' · '+(flat(P,end)>4?'四秒内点亮两端晶柱':spells[end.e].name+' + '+e+' 点亮晶柱')
  }
  if(s.type==='town')hint=e+' · 与'+s.area.mage+'交谈';
  if(s.type==='mirror')hint=threadHint(s);
  if(s.type==='race')hint=e+' · 开始逐光试炼';
  if(s.type==='runes')hint=e+' · 依次点亮　'+s.code.map((n,k)=>k<(puzzle?.n||0)?'✓':(n+1)+spells[n].name).join(' → ');
  if(s.type==='spring')hint=e+' · 唤醒石碑';
  if(s.type==='garden'||s.type==='cache')hint=s.name+' · 用 '+spells[s.type==='garden'?3:s.element].name+' 施法';
  if(s===kingSite&&seals()<4)hint='空曜城封印 · 需要四枚守印'
 }
 if(!race&&s&&(s===arena||finished(s)&&canRevisit(s)))hint=e+' · '+returnInfo(s);
  if(spar)hint=progress.ember?'完美闪避后施法触发烬返':'击败幻影习得烬返';
  const nearMage=helper();
 if(nearMage)hint=e+' · '+nearMage.name+(nearMage.role?'  /  疾行':'  /  发现本区奇遇');
 if(P.snared>0)hint='藤蔓减速 · 闪避脱身';
 if(P.counter>0)hint='下一击强化 · '+P.counter.toFixed(1)+' 秒';
 const airTip=windHud();
 if(!s&&!focus&&!rally&&!flight&&!race&&!linkTrial&&!hint)hint=skyHint(e);
 if(flight||!hint&&airTip)hint=airTip;
 if(!hint&&a===amber&&!focus)hint='沿麦田到风车下试飞 · '+turbines()+' / 3';
 if(a===luma&&!hint&&!focus)hint=finished(bower)?'双灯和鸣 · 灯灵合击 ×6':'双灯古树 · 乐章 '+songs()+' / 3';
 if(a===crags&&!hint&&!focus)hint='断崖猎隼 '+subdued()+' / 3 · 面向飞弹，在命中前格挡';
 if(focus?.type==='raptor'&&!hint)hint=focus.exposed>0?'破甲 · 趁机施法':'看准星矢，临近时'+(touch?'点格挡':'按 K')+'破甲';
 if(a===glassVale&&!hint&&!focus)hint=solvedMirrors()===3?'三镜交辉 · 回线强化':'沿星道寻找天仪 '+solvedMirrors()+' / 3';
 if(a===polar&&!hint&&!focus)hint=lit()===3?'三灯齐明 · 星风跃已强化':'北境星灯 '+lit()+'/3 · 按 M 追踪星灯';
 if(Math.min(P.x-WEST,EAST-P.x,P.z-NORTH,SOUTH-P.z)<2)hint='抵达大陆边界 · 转身返回旷野';
 const line=lineHint();if(line)hint=line;
 if(s?.type==='meteor')hint=touch?'点星风跃，再点近战击碎星核':'R 升空，按 F 坠星斩击碎星核';
 if(focus?.site===brass&&!hint)hint=focus.exposed>0?'趁破甲追击 · 冰冻后接奔雷':finished(forge)?'按住格挡至聚能完成，松开打出回轮':'可到西边锻坊学习回轮';
 if(chargeTime>0&&!saw)hint=P.st<15?'回轮需要 15 魔力':chargeTime>=.54?'回轮就绪 · 松开格挡':'回轮聚能  '+Math.round(chargeTime/.54*100)+'%';
 if(!hint&&escortNear())hint=wagonHint();
 if(duel&&!hint)hint=focus?.exposed>0?'幻甲已破 · 趁机使用冰雷连击':mimic()?'幻身还可承受 '+thread.mimic+' 次攻击':thread?'再次回线可穿击':'留影后向侧面移动，诱使星镖打中幻身';
 $('hud').classList.toggle('riding',!!rally);
 if(rally){hint=lapHint();dodgeButton.textContent='疾驰';dodgeButton.style.opacity=P.dodge>0?'.5':'1'}
 if(returnGame)hint=returnHint(e);
 if(soaring||skyChase?.lesson)hint=skyHint(e);
 if(!P.grounded&&progress.wings&&!focus&&!soaring&&!rally&&!flight&&!skyChase&&!race&&!linkTrial&&!tether&&!s){
  hint+=P.quill>0?' · 羽盾 '+P.quill.toFixed(1):P.quillCd>0?' · 羽盾 '+Math.ceil(P.quillCd)+'s':touch?' · 格挡展羽':' · K 羽盾'
 }
 if(wildEvent&&!focus&&(!s||s===foxGlen))hint=wildHint();
 if(mailDive)hint=mailAlert();
 rime.label();
 if(!race&&!duel&&!spar&&!rally&&!flight&&!soaring&&!skyChase&&!returnGame&&!mailDive){
  const extra=rime.hint();
  if(extra&&(!hint||s===cairn||P.z< -2470&&!focus&&!s))hint=extra;
  else if(s===cairn&&finished(cairn)&&bannerTime<=0)hint=rime.lesson
 }
 if(!rally&&!flight&&!soaring){const local=levitate.hint()||corolla.hint()||shuttle.hint();if(local)hint=local}
 const cue=boltCue();
 $('hud').classList.toggle('reflect',!!cue||!!mailDive&&mailDive.left<.48);
 $('hint').textContent=cue||(warnTime>0?warning:hint);
 $('notice').hidden=bannerTime<=0
}
let relief;
function makeRelief(){
 relief=document.createElement('canvas');relief.width=relief.height=560;
 const c=relief.getContext('2d'),image=c.createImageData(560,560);
 for(let i=0;i<560;i++)for(let j=0;j<560;j++){
  const x=WEST+i*worldWidth/560,z=NORTH+j*worldDepth/560;
  const k=(j*560+i)*4,h=ground(x,z),v=clamp(.93+(ground(x+6,z+6)-h)*.037,.61,1.27);
  const a=areaAt(x,z).grass,shade=v*(Math.floor(h/9)!==Math.floor((h+.54)/9)?.85:1);
  image.data[k]=(a>>16)*shade*.78+28;image.data[k+1]=(a>>8&255)*shade*.79+25;
  image.data[k+2]=(a&255)*shade*.79+34;image.data[k+3]=255
 }
 c.putImageData(image,0,0)
}
function showMap(){
 if(!relief)makeRelief();
 panel('ATLAS   /   '+completed.size+' · '+(sites.length-villages.length),'星野图志',
 '<canvas id="chart" width="900" height="900" aria-label="大陆地图"></canvas><div id="legend"><div>◆ 村镇　✦ 守主　♛ 空曜城<br>◇ 双星遗迹　● 已发现的奇遇</div><select id="itinerary" aria-label="选择地标"><option value="">快速选择地标</option></select><b id="pin"></b><p id="tip"></p><button id="markPin">追踪</button><button id="warp">传送</button><button id="mail" hidden></button><div id="sealRow"><button id="placeMark">留印</button><button id="recall">返印</button></div></div>',[['返回',resume],['取消追踪',()=>{tracked=null;persist();resume()}]]);
 $('veil').classList.add('atlas');
 const canvas=$('chart'),c=canvas.getContext('2d'),pos=x=>900*(x-WEST)/worldWidth,north=z=>900*(z-NORTH)/worldDepth;
 let choice=rally?.s||flight?.s||tracked||(race?race.s:destination())||villages[0];
 if(choice.id==null)choice=choice===wagon?caravan:pagesOfSky.includes(choice)?library:choice===weaver||bells.includes(choice)?chimes:thread?.site||bower;
 const stopsNear=sites.filter(s=>flat(P,s)>=100&&flat(P,s)<=390)
   .sort((a,b)=>flat(P,a)-flat(P,b)).slice(0,5);
 const list=sites.filter(s=>s===plumeTower||s===pollenCourt||s===spindle||s===cairn||s===loom||s===foxGlen||stopsNear.includes(s)||s===postHouse||s===arena||s===eyrie||s.posts||s.type==='veil'||s===caravan||s===library||s.type==='orchid'||s===forge||s===brass||s===ranch||s.type==='meteor'||s===chimes||s===bower||s===pass||s===sunGate||s.type==='roost'||s.gates||lights.includes(s)||['town','lord','king','vault','mirror'].includes(s.type)||discovered.has(s.id)||s===choice||progress.requests.some(n=>job(areas[n])===s));
 const open=s=>s===plumeTower||s===pollenCourt||s===spindle||s===cairn||s===loom||s===foxGlen||s===postHouse||s===arena||s===eyrie||s.posts||s.type==='veil'||s===caravan||s===library||s.type==='orchid'||s===forge||s===ranch||s===chimes||s===bower||s===pass||s===sunGate||s===mills[0]?progress.towns.length>0:s.type==='town'&&finished(s);
 const signs=[];
 mapControls(list,s=>{choice=s;draw()},stopsNear);
 function draw(){
  c.drawImage(relief,0,0,900,900);signs.length=0;
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  function label(v,x,y,size,col,s){
   c.font='bold '+size+'px "Microsoft YaHei",sans-serif';
   const w=c.measureText(v).width/2+4;
   x=clamp(x,w,900-w);y=clamp(y,size*.7,900-size*.7);
   if(s)signs.push({x,y,w,h:size*.68,s});
   c.lineWidth=5;c.strokeStyle='#1a253bc9';c.strokeText(v,x,y);c.fillStyle=col;c.fillText(v,x,y)
  }
  for(const s of list){
   const x=pos(s.x),z=north(s.z),big=['town','king','lord'].includes(s.type);
   if(big)continue;
   c.fillStyle=finished(s)?'#426056':'#ffe6a7';c.strokeStyle='#37494c';c.lineWidth=2;
   c.beginPath();c.arc(x,z,5,0,TAU);c.fill();c.stroke()
  }
  label((finished(plumeTower)?'✓ ':'◆ ')+'天羽塔',pos(0),north(plumeTower.z),20,'#ceffff',plumeTower);
  label((finished(pollenCourt)?'✓ ':'◆ ')+'三蕊回廊',pos(0),north(pollenCourt.z),21,'#ffe3a2',pollenCourt);
  label((finished(spindle)?'✓ ':'◆ ')+'风绸长街',pos(spindle.x)+18,north(0)+70,20,'#ffd496',spindle);
  label((finished(cairn)?'✓ ':'◆ ')+'雪翎关',pos(0),north(cairn.z),21,'#c2f6ff',cairn);
  label((finished(loom)?'✓ ':'◆ ')+'花廊',pos(loom.x),north(loom.z),21,'#ffd1e1',loom);
  label((finished(foxGlen)?'✓ ':'◆ ')+'狐火庭',pos(foxGlen.x),north(foxGlen.z),22,'#acffe1',foxGlen);
  label((finished(postHouse)?'✓ ':'◆ ')+'邮馆',pos(postHouse.x),north(0)-42,20,'#ffa8b0',postHouse);
  if(progress.mail){
   const m=sites[progress.mail.id];
   c.save();c.strokeStyle='#a9ffed';c.lineWidth=3;c.setLineDash([9,7]);
   c.beginPath();c.moveTo(pos(P.x),north(P.z));c.lineTo(pos(m.x),north(m.z));c.stroke();c.restore()
  }
  label((finished(arena)?'✓ ':'◆ ')+'斗场',pos(arena.x),north(0)-47,21,'#ffdb93',arena);
  label((finished(eyrie)?'✓ ':'◆ ')+'游鳐驿',pos(0),north(eyrie.z),23,'#a2fff9');
  for(const s of trials)label((finished(s)?'✓ ':'◆ ')+s.name,pos(s.x),north(s.z),21,'#ffc487');
  for(const s of veils)label(finished(s)?'✓':'◆ '+s.name.slice(0,2),pos(s.x)+6,north(s.z)+(s.z===0?52:0),18,'#87fff2',s);
  label('◆ 商队',pos(caravan.x)-8,north(0)+24,19,'#ffcf7d');
  label('◆ 白夜书院',pos(library.x),north(library.z)-7,22,'#f9d6ef');
  for(const s of falls)label(finished(s)?'✓':'✦ '+s.name,pos(s.x),north(s.z),20,'#ffce88');
  for(const s of conservatories)label((finished(s)?'✓ ':'◆ ')+s.name,pos(s.x),north(s.z),21,'#ffe3f2');
  label('◆ 锻坊',pos(forge.x)+10,north(0)-8,19,'#ffedb2',forge);
  label(finished(brass)?'✓':'✦ 巨像',pos(brass.x)+13,north(0)+22,19,'#ffbc9c',brass);
  label('◆ 牧场',pos(ranch.x)+3,north(0)-27,20,'#ffe78e',ranch);
  label('◆ 悬铃城',pos(chimes.x),north(chimes.z),23,'#ffec99');
  label('◆ 双灯古树',pos(bower.x)+7,north(bower.z)+20,21,'#9affda',bower);
  for(const s of nests)label(finished(s)?'✓':'✧ '+s.name,pos(s.x)-(s.z===0?31:0),north(s.z)-(s.z===0?38:0),18,'#fff4bc',s);
  label('◆',pos(sunGate.x),north(sunGate.z),25,'#fff5b8');
  label('日珀驿碑',pos(sunGate.x)-42,north(sunGate.z)+30,21,'#fff5b8');
  for(const s of mills)label((finished(s)?'✓ ':s===mills[0]?'◆ ':'✣ ')+s.name,pos(s.x),north(s.z),22,'#ffe5a3');
  for(const s of mirrors)label(finished(s)?'✧':'◎ '+s.name,pos(s.x),north(s.z),22,'#b5ffff');
  for(const s of lights)label(finished(s)?'✦':'☆',pos(s.x),north(s.z),32,'#fff998');
  label('◆ 极光驿碑',pos(pass.x),north(pass.z),23,'#baffff');
  for(const s of vaults)label(finished(s)?'✓':'◇',pos(s.x),north(s.z),24,finished(s)?'#c1ffe5':'#f8e0ff');
  for(const s of villages){
   label(s.area.name,pos(s.x),north(s.z)+(s===villages[0]?28:-31),24,'#fff7e2',s);
   label('◆',pos(s.x),north(s.z),33,open(s)?'#76fff2':'#fff8dc')
  }
  for(const s of lords)label(finished(s)?'✓':'✦',pos(s.x),north(s.z),35,finished(s)?'#c1ffe5':'#ff9f61');
  label('♛',pos(kingSite.x),north(kingSite.z),34,'#ffe195');
  c.strokeStyle='#fff7cd';c.lineWidth=4;c.beginPath();c.arc(pos(choice.x),north(choice.z),23,0,TAU);c.stroke();
  if(validMark())label('✺',pos(progress.waymark.x),north(progress.waymark.z),32,'#77ffed');
  c.save();c.translate(pos(P.x),north(P.z));c.rotate(yaw);
  c.beginPath();c.moveTo(0,-17);c.lineTo(11,11);c.lineTo(0,6);c.lineTo(-11,11);c.closePath();
  c.fillStyle='#0e3757';c.strokeStyle='#fff';c.fill();c.stroke();c.restore();
  $('pin').textContent=choice.name+' · '+Math.round(flat(P,choice))+' 米';
  $('itinerary').value=String(choice.id);
  if($('itinerary').selectedIndex<0)$('itinerary').selectedIndex=0;
  $('tip').textContent=choice===eyrie?(open(choice)?'互动后向北，连续收下三枚羽毛。跳起后按互动，驾鳐飞行。':'先到村里和法师交谈。'):choice.posts?(bestLap(choice)?'最快 '+bestLap(choice).time.toFixed(2)+' 秒，可重跑。':open(choice)?'在起跑门借鹿挑战，完成可学踏风跃。':'与村镇法师交谈后即可传送。'):choice.type==='veil'?(finished(choice)?'已通过对练，幻身更耐打。':open(choice)?'互动唤醒影徒，用幻身吸引星镖。':'与村镇法师交谈即可传送。'):choice===caravan?(finished(caravan)?'已送达西驿，传送到终点。':open(caravan)?'护送商队学习引燃术，可随时回来接续。':'先去村镇拜访法师。'):choice===library?(finished(library)?'在安全的平地留印，之后可从地图返印。':open(library)?'找抄星师复原三卷书，获得星印。':'与村镇法师交谈后即可传送。'):choice.type==='orchid'?(finished(choice)?'花梯高度 '+(8+bloomCount())+' 米':!open(choice)?'与驻村法师交谈后传送。':choice.plot?'让三蕊变金，再取空中晨露。':'用任意组合使三蕊变金，获得花梯。'):choice===forge?(finished(forge)?'已学会回轮，松开蓄力格挡可释放。':open(forge)?'前往齿轮下互动，学会回轮。':'拜访村镇法师后可传送。'):choice===brass?(finished(brass)?'已击败，回轮威力提高。':'用回程光轮击破铜甲。'):choice===ranch?(finished(ranch)?'已结契 · 在野外使用唤鹿术赶路。':open(ranch)?'用森息安抚风角鹿，再互动结契。':'拜访任意村镇后即可传送。'):choice.type==='meteor'?'在星核上方升空，按近战发动坠星斩。':choice===chimes?(open(choice)?'在城门口找织线师，已唤醒 '+stepBell()+' / 4 口铃。':'先与任一驻村法师交谈即可传送。'):choice===bower?(!open(choice)?'先和一位驻村法师交谈解锁传送。':'点亮两座花台，强化灯灵合击。已奏响 '+songs()+' / 3 乐章。'):choice===sunGate?(open(choice)?'向东穿过断崖，借折光击碎猎隼的护甲。':'先与任一驻村法师交谈，解锁东部传送。'):choice.type==='roost'?(finished(choice)?'已击败，折光反击伤害提高。':'在星矢即将命中时格挡，反射飞弹使其破甲。'):choice.gates?(finished(choice)?'最高精度 '+windRecord(choice)+' / '+choice.gates.length*100+'，可重复试飞。':open(choice)?'传送至麦田，站到风车脚下互动试飞。':choice===mills[0]?'先与任一驻村法师交谈，即可传送到风驿。':'沿着风车间的道路寻找起飞台，穿过全部风环。'):choice.type==='mirror'?(finished(choice)?'已点亮，回线威力提升。':'前往天仪，在一个光盘留影，到对面用回线穿过中心。'):choice===pass?(open(pass)?'传送到北境，点亮三盏星灯强化星风跃。':'先与任一驻村法师交谈，即可传送到北境。'):choice.type==='vault'?(finished(choice)?'已获得':'奖励')+'「'+boons[choice.area.i][1]+'」'+boons[choice.area.i][2]:choice.type==='town'?open(choice)?'传送阵已点亮。':'拜访这里的法师解锁传送。':finished(choice)?'已完成':choice.type==='king'&&seals()<4?'先收齐四枚守印。':'点击地图上的图标，选择追踪目标。';
  if(finished(choice)&&canRevisit(choice))$('tip').textContent='重游 · '+returnInfo(choice);
  if(choice===arena&&!finished(arena))$('tip').textContent=open(arena)?'三人混战，取胜习得烬返。':'与村镇法师交谈即可传送。';
  $('markPin').hidden=finished(choice)&&!open(choice)&&!canRevisit(choice);$('warp').hidden=!open(choice);
  $('warp').disabled=mapUnsafe();
  if(choice===plumeTower)$('tip').textContent=!open(choice)?'先拜访一位村中法师。':finished(plumeTower)?levitate.lesson:'在羽轮下连跳两次，高处按住施法一秒，学会浮咏。';
  if(choice===pollenCourt)$('tip').textContent=!open(choice)?'先拜访一位村中法师。':finished(pollenCourt)?corolla.lesson:'找三朵金花同时亮起的位置。高跳下劈后借地力反跳，学会绽翼。';
  if(choice===spindle)$('tip').textContent=!open(choice)?'先拜访一位村中法师。':finished(spindle)?shuttle.lesson:'用烬火、霜羽、奔雷分别闪避穿环接施法，习得流梭。每座门独立保存。';
  if(choice===cairn)$('tip').textContent=!open(choice)?'先拜访一位村中法师。':finished(cairn)?rime.lesson:'进蓝环，连跳三次将三只雪鸮送回高处。每只单独保存。';
  if(choice===loom)$('tip').textContent=!open(choice)?'拜访村里的法师后可传送。':finished(loom)?weave.learned:'靠近四朵花，切换对应魔法并施法点亮。每朵花要在上一朵亮起后 6 秒内接上。';
  if(choice===foxGlen)$('tip').textContent=open(choice)?'在庭中练习三种奇遇，解救小狐狸学会狐火。':'先去村镇找法师。';
  if(choice===postHouse)$('tip').textContent=open(choice)?'到馆接邮路，或在地图上任选相距 100 米以上的地点捎信。':'先拜访一位村镇法师。';
  if(open(choice)&&$('warp').disabled)$('tip').textContent='战斗或试炼中无法传送。';
  mailMap(choice)
 }
 canvas.onclick=e=>{
  const r=canvas.getBoundingClientRect(),p={x:WEST+worldWidth*(e.clientX-r.left)/r.width,z:NORTH+worldDepth*(e.clientY-r.top)/r.height};
  const hitSun=Math.abs((e.clientX-r.left)*900/r.width-pos(sunGate.x)+42)<48&&Math.abs((e.clientY-r.top)*900/r.height-north(sunGate.z)-30)<15;
  const px=(e.clientX-r.left)*900/r.width,py=(e.clientY-r.top)*900/r.height;
  const pinLabel=signs.find(o=>Math.abs(px-o.x)<=o.w&&Math.abs(py-o.y)<=o.h);
  const hitWagon=Math.abs(px-pos(caravan.x)+8)<36&&Math.abs(py-north(0)-24)<12;
  choice=pinLabel?.s||(hitWagon?caravan:hitSun?sunGate:nearest(list,()=>true,p));draw()
 };
 $('markPin').onclick=()=>{tracked=choice;persist();resume();say('追踪 · '+choice.name)};
 $('warp').onclick=()=>{
  if(!open(choice)||$('warp').disabled)return;
  if(choice.type==='town')progress.checkpoint=choice.area.i;
  settleWings();resetRide();P.grounded=true;
  P.x=choice.x;P.z=choice.z+(choice.gates?-3:3);P.y=ground(P.x,P.z);
  P.vy=P.jumps=P.attack=P.roll=P.cast=0;P.inv=2;P.a=yaw=0;pitch=choice===pass?.16:.29;
  if(choice.gates){yaw=P.a=PI;pitch=.14;tracked=null;say('在风车下互动起飞，穿过每道风环后掠风抬升',3)}
  clearOwl();clearTether();
  if(choice===plumeTower){
   P.x=0;P.z=plumeTower.z+3;P.y=plumeTower.y;P.a=yaw=0;pitch=.17;tracked=null;warnTime=0;
   say(finished(plumeTower)?levitate.lesson:'天羽塔 · 连跳两次，在高处按住施法一秒',2)
  }
  if(choice===pollenCourt){
   P.x=0;P.z=pollenCourt.z-13;P.y=pollenCourt.y;P.a=yaw=PI;pitch=.24;tracked=null;warnTime=0;
   say(finished(pollenCourt)?corolla.lesson:'三蕊回廊 · 靠近花朵，观察亮起的金环',2)
  }
  if(choice===spindle){
   P.x=spindle.x+16.3;P.z=0;P.y=spindle.y;yaw=P.a=-PI/2;pitch=.2;tracked=null;warnTime=0;
   say(finished(spindle)?shuttle.lesson:'从近到远 · 烬火、霜羽、奔雷',2.2)
  }
  if(choice===cairn){
   P.z=cairn.z+10;P.y=cairn.y;tracked=null;pitch=.28;warnTime=0;
   say(finished(cairn)?rime.lesson:'蓝环内连跳三次 · 用霜翎送雪鸮归巢',2.2)
  }
  if(choice===loom){
   P.x=loom.x;P.z=loom.z+11;P.y=loom.y;P.a=yaw=0;pitch=.29;tracked=null;warnTime=0;
   say(finished(loom)?weave.learned:'靠近花台，切换相同颜色的魔法并施法',3)
  }
  if(choice===foxGlen){
   P.x=0;P.z=foxGlen.z-3;P.a=yaw=PI;pitch=.27;tracked=null;warnTime=0;say('狐火庭 · 互动练习旅途奇遇',2)
  }
  if(choice===postHouse){
   P.x=choice.x+3;P.z=choice.z;P.a=yaw=-PI/2;pitch=.22;tracked=null;warnTime=0;say('飞羽邮馆 · 互动挑选邮路',2)
  }
  if(choice===arena){
   P.x=choice.x-3;P.z=0;P.a=yaw=PI/2;pitch=.22;warnTime=0;tracked=null;say('赤曜斗场 · 互动挑战三名守擂者',2)
  }
  if(choice===eyrie){pitch=.18;tracked=null;warnTime=0;say('游鳐驿 · 互动后向北收集风羽',2.6)}
  if(choice===chimes){P.x=0;P.z=weaver.z-3;P.y=weaver.y;tracked=finished(chimes)?null:chimes;yaw=P.a=PI;pitch=.15;say('在城门找织线师，学会串联风铃',2.6)}
  if(choice.posts){
   P.x=choice.x-3;P.z=choice.z;P.y=choice.y;P.a=yaw=PI/2;pitch=.18;
   tracked=finished(choice)?null:choice;warnTime=0;say(choice.name+' · 互动试骑',1.6)
  }
  if(choice.type==='veil'){
   P.x=choice.x-4;P.z=choice.z;P.y=choice.y;P.a=yaw=PI/2;pitch=.26;
   tracked=finished(choice)?null:choice;warnTime=0;say(choice.name,1.6)
  }
  if(choice===caravan){
   P.x=wagon.x+(progress.escort&&!finished(caravan)?16:4);P.z=0;P.y=ground(P.x,P.z);P.a=yaw=-PI/2;pitch=.24;
   tracked=finished(choice)?null:choice;warnTime=0;
   say(finished(choice)?'西驿 · 鸣砂古道':progress.escort?'护送药车前往西驿':'与车上的驭砂人交谈',2.3)
  }
  if(choice===library){
   P.z=choice.z+4;P.y=choice.y;pitch=.24;yaw=P.a=0;tracked=finished(choice)?null:choice;warnTime=0;
   say(finished(library)?'白夜书院':'在院中央与抄星师交谈',2.1)
  }
  if(choice.type==='orchid'){
   P.z=choice.z-8;P.y=choice.y;P.a=yaw=PI;pitch=.37;warnTime=0;tracked=finished(choice)?null:choice;
   say('春眠谷 · '+choice.name,2.1)
  }
  if(choice===forge){
   P.x=forge.x-4;P.z=0;P.y=forge.y;P.a=yaw=PI/2;pitch=.19;warnTime=0;
   tracked=!finished(forge)?forge:!finished(brass)?brass:null;
   say(finished(forge)?'流火锻坊':'在齿轮下互动，学习回轮',2.4)
  }
  if(choice===ranch){
   P.x=ranch.x+9;P.z=-.7;warnTime=0;P.y=ranch.y;P.a=yaw=-PI/2;pitch=.21;
   tracked=finished(ranch)?null:ranch;say(finished(ranch)?'唤鹿穿越风栖牧野':'逐风牧场 · 风角鹿',3)
  }
  if(choice===bower){
   P.x=bower.x+22;P.z=0;P.y=ground(P.x,P.z);yaw=P.a=-PI/2;pitch=.18;
   tracked=null;say('选择亮台同色的魔法，再站上去唤灵',2.45)
  }
  if(choice===sunGate){
   P.x=sunGate.x+3;P.z=sunGate.z;P.y=ground(P.x,P.z);yaw=P.a=PI/2;pitch=.14;
   tracked=nearest(nests,s=>!finished(s));say('穿过峡谷，面向猎隼，在星矢命中前格挡',3)
  }
  if(choice===pass){tracked=nearest(mirrors,s=>!finished(s));say('向北穿过极光隘口，寻找镜穹谷',3)}
  restVisit();clearSkyway();forgetThread();puzzle=null;clearFx();scenery(P,clock);stream(P);refresh();chime();persist();resume()
 };
 draw()
}
