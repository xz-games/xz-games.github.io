'use strict';
const T=THREE,PI=Math.PI,TAU=2*PI,rad=PI/180,{abs,sin,cos,atan,atan2,hypot,min,max,floor,round,sqrt,random}=Math;
const CONFIG={
 audioKey:'paperblade.volume',soundLevel:55,soundCap:.24,ramp:.012,attackTime:.005,keyTurn:PI,
 version:2,slot:'paperblade.v1',wall:'paperblade.wall',lang:'paperblade.lang',
 townLots:[[-5.5,1,1],[-6,-6,1.2,1],[5,-5,.81],[-5,-13,1.19,1]],campLot:[4,-4,.85],denLot:[10,0,2,1],
 houseW:2.1,houseD:1.65,houseH:2.36,ruinH:.63,radius:.43,cameraPad:.105,recoverView:.17,closeTilt:.57,
 fov:57,near:.04,far:[120,80,50,35],dpr:[2,1.5,1,1],grain:[512,256,128,64],
 view:4.2,eye:1.9,pitch:18,offset:.145,focus:1.05,shoulder:.26,dt:.066,smooth:.07,swipe:12,tap:.25,hold:.52,
 vertical:42,jump:.78,duck:.95,step:.27,stride:1.02,rest:.4,twist:70*rad,
 day:480,dusk:330,night:12,active:200,cycle:18,weather:74,shower:.27,fade:45,
 start:[-12,10,PI*.5],bounds:[-104,374,-229,366],range:2.6,cone:60*rad,short:1.2,nearCut:1.5,reach:2.4,
 thickness:.0017,tape:.0012,lock:.15,wind:2.8,loot:1.32,visit:15,fire:7,torch:13,burn:4,spark:.28,
 split:.25,remain:.5,grace:5,rebuild:155,raid:65,caravan:91,doctor:4,supply:3,charge:3,
 patrol:18,notice:20,test:true,tagRange:28,foeSlow:1.9,alarm:24,bow:8,clash:1.85,pace:2.4,sweep:4.4,drop:3.5,throwSpeed:7,
 legLoss:.35,dayRaid:.17,nightRaid:.81,retreat:6,swarm:2,aidRadius:1.38,hearing:54,torchTime:35,wetTime:9,
 campForce:2,reinforce:2,lootDelay:.36,reachMargin:.35,enemyArc:.83,boost:.15,uphill:48,downhill:40,route:144,
 recovery:.94,bossRecovery:1.12,interrupted:.56,impact:.48,closing:.12,dull:.78,soft:.82,coatLoss:.42,wetCut:.83,rainCut:1.18,
 // Gear is bought, never given: an unarmoured runner is a bare sheet, and a
 // plain blade shaves a sliver instead of parting the sheet in one pass.
 bladeBoost:[0,.10,.22],armorGuard:[0,.055,.13],
 // Gear is paid in two currencies: paper torn off the dead, plus coin for the work.
 scrapDrop:5,gearSale:.6,gearTown:1,gather:2.6,armorCost:[[8,14],[26,40]],bladeCost:[[7,13],[24,44]],
 through:.83,foldGuard:.12,stiffGuard:.13,plyGuard:.1,speedPenalty:.35,alarmPeriod:.55,hudInterval:.22,
 newRun:190,ink:7,coins:22,autoSave:9,flash:2.8,pack:[2,2,1,1,1,0,0,0,2],tapeTint:[0xbec1c4,0xd8d9da,0x9fa6ad,0xaaaeb2,0xcbced1],
 // Coordinates run north to south. Each camp controls one village.
 towns:[[-12,0],[-12,-144],[8,288],[0,144],[144,144]],
 camps:[[29,-38],[41,-155],[54,313],[64,115],[213,151]],
 lair:[292,144],roads:[[1,0],[0,3],[3,2],[3,4]],// Three tiers of relief, laid out the way a Zelda map is: two great ridges that
// wall off everything east of the road, six middle hills that each hide a village
// or camp until you have walked past them, and a scatter of small folds that keep
// the roadside from reading as one flat sheet of paper.
 summits:[
  [96,-58,54,46,6,.86],[235,300,56,46,11,1],
  [40,20,20,16,5],[56,-80,24,20,2],[76,158,26,22,8],[70,250,24,20,7],[168,40,28,24,13],[-60,120,30,26,3],
  [-30,-70,11,6,1],[-34,40,13,7,2],[-26,180,10,6,3],[-36,250,12,7,4],[-22,-190,10,5,5],
  [20,-100,9,5,6],[18,-18,9,5,17],[22,200,11,6,8],[28,330,10,5,9],
  [120,-140,14,9,10],[130,20,12,7,11],[110,220,13,8,12],[196,72,14,9,13],[200,-60,14,9,14],[96,186,12,7,16],
  [-24,-30,8,4,21],[-20,70,7,4,22],[16,-60,7,4,23],[14,90,8,5,24],[-18,150,8,4,25],[18,240,7,4,26],[-16,-120,7,4,27],[13,20,7,4,28]
 ],
 base:[5,3,6,4,13,28,6,7,2],stock:[[4,17,2,1,0,0,1,2,4],[4,3,9,10,5,0,1,1,3],[4,3,2,2,0,2,11,1,6],[6,6,5,5,0,0,4,4,6],[2,4,1,2,0,0,1,12,2]],
 specialty:[1,3,6,-1,7],jobGoods:[8,1,0,7,3],baseCash:[17,20,18,30,6],shopCycle:58,
 moves:{
 draw:[.23,'point',1.12],left:[.42,'left',.78],right:[.46,'right',.78],point:[.30,'point',.95],
 chop:[.55,'over',1.18],push:[.20,'',0],down:[.50,'point',.9],up:[.48,'over',.91],
 rush:[.62,'over',1],miss:[.35,'',0],snip:[.75,'',.68],twice:[.39,'',.74],charge:[1.32,'',1.2],
 throw:[.8,'',.86],fall:[2.15,'',1.3],sweep:[1.2,'',1.1],spin:[1.12,'',1],grip:[1.5,'',1.2],single:[.9,'',.88]},
 // Rapid taps walk this order, so each swing meets the sheet from a new angle.
 // The spin lands once every cycle: a full turn that cuts whatever is standing.
 combo:['draw','left','right','chop','point','chop','down','rush','left','right','spin','up'],chainHold:.92,
 // Local coordinates of the folded body and its separate sheets.
 shapes:[
 [[-.18,1.46],[0,1.55],[.18,1.46],[.165,1.26],[.09,1.21],[.26,1.145],[.19,.85],[.27,.58],[-.27,.58],[-.19,.85],[-.26,1.145],[-.09,1.21],[-.165,1.26]],
 [[-.22,1.16],[-.32,1.10],[-.425,.69],[-.305,.66],[-.16,1.05]],
 [[.22,1.16],[.32,1.10],[.425,.69],[.305,.66],[.16,1.05]],
 [[-.19,.65],[-.025,.6],[-.07,.025],[-.222,.025]],
 [[.19,.65],[.025,.6],[.07,.025],[.222,.025]]],
 ids:['body','LH','RH','LF','RF'],pivots:[[0,.65],[-.23,1.1],[.23,1.1],[-.12,.6],[.12,.6]],
 skins:[0xfdfaf3,0xfbf6ec,0xf3f7fa,0xfaf5ea],prime:0xfdfdfd,
 names:['hero','folk','healer','sewer','raider','cart','boss'],stepRate:2.4,handicap:.45,glueTime:3,guard:.14,
 audio:[420,95,190,580,112,220,820,180,62,300],wake:3,grass:14,beam:.18
};
const C=CONFIG;
const TXT={en:{},zh:{}};
function pair(k,a,b){TXT.en[k]=a;TXT.zh[k]=b}
pair('fireHint','Lighting a camp also ignites nearby paper.','点燃营地时，周围的纸也可能烧起来。');
pair('onRoad','Village trail','村道');
pair('seal','PB','刃');
pair('wounded','Injured','伤员');
pair('mute','Mute game audio','关闭游戏声音');
pair('unmute','Unmute game audio','打开游戏声音');
pair('volume','Sound effects','游戏音量');
pair('keys','Click the scene to lock the pointer. Look with the mouse. WASD / arrows move relative to the camera. Left click or F strikes. Esc releases the pointer. Q / E turn, Space jumps, C ducks, B opens the book, M mutes.','点击画面锁定鼠标，移动鼠标环视。WASD 或方向键跟随视角移动，左键或 F 出刀，Esc 释放鼠标。Q / E 转身，空格跳跃，C 伏地，B 手册，M 静音。');
pair('look','Click to look around  ·  WASD to move','点击锁定鼠标　·　WASD 移动');
pair('lock','Left click to strike  ·  Esc to release','左键出刀　·　Esc 释放鼠标');
pair('drag','Hold right mouse to look  ·  Left click to strike','按住右键环视　·　左键出刀');
pair('free','Move the mouse to look  ·  Left click to strike  ·  Esc releases','移动鼠标环视　·　左键出刀　·　Esc 释放鼠标');
pair('sever','Cut away','纸片脱落');
pair('wounds','Lost pieces stay missing until repaired. Repairs leave seams, even after reloading.','缺失的纸片要修补才能接回。修补会留下接缝，重新读档也会保留。');
pair('title','PAPERBLADE','纸刃');
pair('region',['Paperworks','Mill Falls','Riverbend','Crossroads','Highlands','The Fold','Paper Wilds'],['纸坊村','磨坊村','河湾村','路口村','高地村','东山老巢','纸野']);
pair('goods',['Tape','Ivory sheet','Sizing','Sandpaper','Fire kit','Paste','Wet paper','Stiff paper','Scraps'],['胶带','素纸','涂层','砂纸','火具','浆糊','湿纸','硬纸','残纸']);
pair('desc',['Rejoin a matching piece','An extra ply over old cuts','Seal one face','Restore the blade edge','Three lights per kit','Permanently bond one leg','Slips under shears','Stiff until creased','Patch missing pieces'],['对齐断片，留缝接回','加一层纸，保留旧痕','只刷一面','重新磨利刀口','每套可点火三次','永久粘合一条腿','令剪刀打滑','抗剪，折后会脆裂','补回缺失的纸']);
pair('parts',['Torso','Left hand','Right hand','Left leg','Right leg'],['躯干','左手','右手','左腿','右腿']);
pair('mats',['Raw','Ivory','Wet','Stiff'],['原纸','素纸','湿纸','硬纸']);
pair('townInfo',[
'Sheets dry by the stream. Follow the wheel upstream, or the river south to Crossroads.',
'Only our wheel makes fire kits. Paperworks lies downstream.',
'The only paste workshop. Follow the river north to Crossroads.',
'North for Paperworks. South for Riverbend. The eastern road climbs to Highlands.',
'Beyond the pass lie the fifth camp and the great shears.'],[
'溪边晾纸。往上游找磨坊，往南沿河到路口。','水车坊独售火具。下游就是纸坊。','唯有河湾制浆糊。沿河北上回路口。','北去纸坊，南往河湾。东边的路通高地。','东山口外是第五座营地，再往东便是巨剪的老巢。']);
pair('rumor',['Across the river, northeast of the drying racks.','East of the wheel, slightly upstream.','Southeast of the rice fields.','Northeast of the crossing.','Follow the east road past the windmill.'],['过河，在晾纸架的东北方。','水车以东，略偏上游。','稻田东南方向。','十字路口的东北方。','越过风车，顺东路走。']);
pair('states',['Quiet','Raided','Prosperous','Free','Scorched','Under attack'],['平静','遭劫','富足','解放','烧毁','正遭进攻']);
pair('sky',['Day','Night','Rain'],['白昼','夜晚','雨']);
pair('heading',['N','NE','E','SE','S','SW','W','NW'],['北','东北','东','东南','南','西南','西','西北']);
pair('tabs',['Satchel','Village','Chronicle'],['行囊','村庄','记录墙']);
pair('moves',['Draw','Left cut','Return','Thrust','Downstroke','Bump','Pin','Rising cut','Lunge','Whiff'],['居合','横斩','回身斩','突刺','劈','刀柄撞','下刺','上撩','冲斩','空挥']);
pair('death',['Split in two','Head separated','Chest pierced','Too little paper','Turned to ash'],['主体断开','头身分离','胸口贯穿','主体不足一半','化为灰烬']);
pair('weapons',['Sheathed','Right','Left','Overhead','Point'],['在鞘','右侧','左侧','举过头','向前']);
pair('controls','Touch · Tap ground to walk. Tap within reach to strike. Swipe sideways to turn, up to jump, down to duck. Hold to open the book.','触屏轻点地面走，敌人在近处时轻点出刀。横滑转身，上滑跳跃，下滑伏地。长按打开手册。');
pair('jobs',['Bring two scraps','Bring two ivory sheets','Bring two rolls of tape','Bring two stiff sheets','Bring two sandpapers'],['带来两张残纸','带来两张素纸','带来两卷胶带','带来两张硬纸','带来两张砂纸']);
pair('tips','Camp · ','营地位置 · ');
pair('book','Field book','行旅手册');
pair('change','中文','English');
pair('flag','Plant flag','插下纸旗');
pair('lost','Fallen goods','遗落行囊');
pair('open','Return','返回');
pair('fire','Set alight','点火烧毁');
pair('lamp','Light torch','举火照明');
pair('water','Too wet to light','雨中无法点火');
pair('fold','Fold a ply','折叠加厚');
pair('draw','Ready blade','拔刀');
pair('sheathe','Sheathe','收刀');
pair('front','Front','正面');
pair('back','Back','背面');
pair('heal','Join','拼接');
pair('replace','Patch','补纸');
pair('doctor','Visit healer','请医匠缝补');
pair('gift','Donate paste','捐赠浆糊');
pair('grab','Take supplies','拿取材料');
pair('burned','Ashes','灰烬');
pair('used','Applied','已使用');
pair('use','Use','使用');
pair('taken','Already sealed','已刷涂层');
pair('bank','Coins','金币');
pair('relation','Trust','交情');
pair('stock','Market','集市');
pair('scar','Seams','白缝');
pair('tapes','Tape strips','胶带');
pair('out','Sold out','售空');
pair('free','Gift','赠送');
pair('save','Save','存档');
pair('saved','Saved locally','已在本机保存');
pair('error','Storage unavailable · keep this tab open','本地存储不可用，请保留此页面');
pair('reset','New journey','新旅程');
pair('sure','Replace this journey? The chronicle stays.','重新开始这趟旅程？记录墙会保留。');
pair('empty','No journeys recorded yet.','还没有旅程记录。');
pair('accept','Accept','接下');
pair('pay','Deliver','交货');
pair('earn','Reward','酬谢');
pair('auftrag','Request','委托');
pair('vow','We will give what we can.','我们会尽己所能酬谢你。');
pair('no','Short of supplies','材料不足');
pair('village','Visit a village to trade.','进村可交易。');
pair('liberated','Villages free','已解放村庄');
pair('fallen','Reassembled at the village gate','村民在村口把你拼了回来');
pair('rest','Paper under repair','正在对齐纸片');
pair('raid','Raid','劫掠');
pair('healAll','Fully repaired','完全修复');
pair('trade','Caravan lost','商队被劫');
pair('camp','Scissor camp','剪帮营地');
pair('campNear','Camp','营地');
pair('freed','Camp cleared','营地已清空');
pair('win','Five villages free','五村皆安');
pair('after','The survivors now hunt you.','残党如今盯上了你。');
pair('return','The gang regroups','残党正在重组');
pair('boss','The Great Shears','巨剪首领');
pair('tip','Paper holds every crease.','纸会记住每一次折痕。');
pair('help','Controls','操作方式');
pair('report','Village ledger','五村账册');
pair('days','Day','第几天');
pair('wind','Wind','风');
pair('threat','Scissor gang','剪帮');
pair('win2','Continue','继续旅程');
pair('joints','Rejoined','接回部位');
pair('sharp','Blade','纸刃');
pair('gear','Smithy','铁匠铺');
pair('armor','Armour','盔甲');
pair('blade','Blade','刀');
pair('armorLv',['Bare sheet','Paper kabuto','Plated kabuto'],['白板','纸兜','板甲兜']);
pair('bladeLv',['Plain blade','Honed blade','Tempered blade'],['普通刀','磨刃刀','钢口刀']);
pair('armorHint','Enemy cuts land shallower','敌人砍你会切得更浅');
pair('bladeHint','One pass parts the sheet','一刀就能砍穿，不用在同一处反复割');
pair('best','Owned','已备');
pair('scrap','Paper scraps','纸片');
pair('cheap','Cheap work here','此处工钱便宜');
pair('blood','You cut their people. This village trades nothing and its guards hunt you.','你剪过这里的村民。此村不再与你交易，守卫会一直追杀你。');
pair('needScrap','Not enough scraps','纸片不足');
pair('take','Take the scraps','收走纸片');
pair('edge',['Worn','Keen'],['钝','利']);
pair('notice','Folded lands','折纸山河');
pair('smoke','Spreading fire','火星蔓延了');
pair('away','The camp is empty','营地无人');
pair('mend','Medical supplies','医匠材料');
pair('paid','Defence reward','守村酬谢');
pair('goto','East pass','东山口');
pair('falls','Journeys','旅程');
pair('kit','Lights','剩余火次');
pair('broken','Missing','缺失');
pair('place','Flag planted','纸旗已插下');
pair('dead','The shears have fallen','巨剪已倒下');
pair('ready','Doctor available','医匠在村里');
pair('flee','Break free','挣脱');
pair('unavailable','WebGL unavailable','此设备无法启动 WebGL');
const clamp=(v,a,b)=>max(a,min(b,v)), wrap=a=>atan2(sin(a),cos(a));
const dist=(a,b)=>hypot(a.x-b.x,a.z-b.z), angle=(a,b)=>atan2(b.x-a.x,a.z-b.z);
const rnd=n=>{let v=sin(n*78.233+4.9)*43758.54;return v-floor(v)};
let S,H,lang='en',paused=false,tick=0,night=false,raining=false,serial=0,dirty=false;
const L=k=>TXT[lang][k], $=s=>document.getElementById(s);
const view=$('view'),fps=$('fps'),book=$('book');
