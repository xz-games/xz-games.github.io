'use strict';
const FieldGuide = (() => {
 const weapons={
  sword:{name:'旅行短剑',form:'sword',damage:13,reach:3.35,delay:.31},
  club:{name:'榆木棒',form:'club',damage:12,reach:2.85,delay:.33},
  saber:{name:'雁翎刀',form:'saber',damage:12,reach:3.15,delay:.23},
  spear:{name:'白蜡长枪',form:'spear',damage:14,reach:5.15,delay:.41},
  axe:{name:'月纹斧',form:'axe',damage:20,reach:3.25,delay:.49},
  hammer:{name:'锻岩锤',form:'hammer',damage:24,reach:2.98,delay:.68},
  bow:{name:'灰羽弓',form:'bow',damage:16,reach:34,delay:.57},
  royal:{name:'雾冠长剑',form:'royal',damage:23,reach:3.9,delay:.38}
 };
 const shields={reed:{name:'柳木盾',dur:12,cost:1.05,price:9},bronze:{name:'铆铜圆盾',dur:26,cost:.83,price:23},kite:{name:'塔纹大盾',dur:43,cost:.65,price:41}};
 const clothes={
  traveler:{name:'巡钟披风',text:'轻装出行',color:0x267e78,price:0},
  mail:{name:'铁叶锁甲',text:'每次受击少受 5 点伤害',color:0x566a80,price:32},
  red:{name:'赤猎战衣',text:'武器伤害增加 25%',color:0xa14337,price:39},
  sail:{name:'岚帆斗篷',text:'地面按 Q 唤出上升气流，冷却 9 秒',color:0x728d52,price:51}
 };
 const items={
  crystal:{name:'青纹晶',price:8},horn:{name:'獠牙',price:4},hide:{name:'韧皮',price:5},ore:{name:'赤铜片',price:7},feather:{name:'灰羽',price:5},seal:{name:'古纹石',price:12},
  berry:{name:'野浆果',price:2,hp:6},herb:{name:'香叶',price:2,st:9},meat:{name:'鲜肉',price:4},
  stew:{name:'山野炖肉',hp:48,price:14,recipe:{meat:1,herb:1}},
  juice:{name:'浆果蜜饮',hp:15,st:38,price:9,recipe:{berry:2,herb:1}},
  roast:{name:'果香烤肉',hp:34,st:18,price:11,recipe:{berry:1,meat:1}}
 };
 // Recipe IDs are stable across saves. The first copy in each stack carries the wear.
 const heads={
  claw:{name:'霜狼爪',title:'狼爪刃',form:'claw',damage:8,delay:.19,reach:2.6,hint:'霜脊狼 · 西南松林',trait:'近身快攻，轻击耗气少'},
  horn:{name:'獠牙',title:'牙锋剑',form:'sword',damage:15,delay:.32,reach:3.35,hint:'苔鬃豚、熔背犀',trait:'中距离连斩'},
  antler:{name:'棘角',title:'棘角枪',form:'spear',damage:18,delay:.42,reach:5.15,hint:'棘角羚',trait:'枪尖突刺，适合拉开距离'},
  emberfur:{name:'焰尾绒',title:'焰尾刃',form:'sword',damage:11,delay:.22,reach:3.35,hint:'焰尾狐',trait:'闪避追击额外 +65%',color:0xff8848},
  sickle:{name:'镰翎',title:'镰羽爪',form:'claw',damage:10,delay:.21,reach:2.6,hint:'镰羽貂',trait:'第三击额外 +60%',color:0xc7a6ff},
  quill:{name:'星喙',title:'星喙枪',form:'spear',damage:14,delay:.29,reach:5.15,hint:'吐星鹭',trait:'普通命中回复 4 气力',color:0x74e9ed},
  basalt:{name:'熔背犀角',title:'熔背锤',form:'hammer',damage:30,delay:.76,reach:2.98,hint:'熔背犀',trait:'满蓄力额外 +40%',color:0xe55b37},
  drill:{name:'钻岩齿',title:'穿岩枪',form:'spear',damage:17,delay:.39,reach:5.15,hint:'断牙穴兽',trait:'正面轻击穿透铜壳',color:0xeeb574},
  spring:{name:'跃兽爪',title:'跃岩爪',form:'claw',damage:12,delay:.26,reach:2.6,hint:'岩跃猞猁',trait:'空中下劈额外 +70%',color:0xffd967},
  crown:{name:'狻猊冠骨',title:'雾冠锋',form:'sword',damage:24,delay:.32,reach:3.35,hint:'雾冠狻猊',trait:'盾反追击回复 12 生命',color:0xffcc59},
  gale:{name:'岚角髓',title:'岚影枪',form:'spear',damage:19,delay:.34,reach:5.15,hint:'岚角君 · 风籁神庙',trait:'闪避耗气降至 12',color:0x62f5bc},
  forge:{name:'炉脊晶',title:'炉心锤',form:'hammer',damage:29,delay:.62,reach:2.98,hint:'炉脊王 · 余烬神庙',trait:'对生命低于一半的目标额外 +50%',color:0xff5338},
  plume:{name:'灰翎冠羽',title:'掠风刃',form:'sword',damage:16,delay:.25,reach:3.35,hint:'灰翎侯 · 鸣苇神庙',trait:'地面移动速度 +15%',color:0x93dcee},
  shell:{name:'岩额甲',title:'岩甲锤',form:'hammer',damage:26,delay:.67,reach:2.98,hint:'铜壳犰、断牙穴兽',trait:'重击破甲，擅长采矿'}
 };
 const hafts={
  pine:{name:'松木杆',title:'松木',dur:100,speed:1,bonus:0,color:0xb27947,trait:'坚韧 · 100 耐久'},
  willow:{name:'柳木杆',title:'轻柳',dur:45,speed:.85,bonus:0,color:0xe0bc78,trait:'轻盈 · 间隔缩短 15%'},
  ebony:{name:'铁木杆',title:'铁木',dur:65,speed:1.1,bonus:4,color:0x513942,trait:'沉实 · 威力 +4，间隔增加 10%'}
 };
 for(const [id,part] of Object.entries({...heads,...hafts}))items[id]??={name:part.name,price:part.form?6:3};
 for(const [head,h] of Object.entries(heads))for(const [haft,r] of Object.entries(hafts)){
  weapons[head+'_'+haft]={head,haft,name:r.title+'·'+h.title,form:h.form,damage:h.damage+r.bonus,
   delay:Math.round(h.delay*r.speed*100)/100,reach:h.reach,dur:r.dur,text:h.trait+'。'+r.trait};
 }
 // hp / dmg 是 game.js 里 styles 的镜像，只给图鉴展示用，战斗结算仍以 game.js 的数值为准。
 // habitat 按 game.js 的 wildPacks 与 Frontier.camps 坐标就近归到地名，没有写进来的角色不显示这一行。
 // area 是图鉴筛选用的大区标签（港口 / 西林 / 东荒 / 北荒 / 南荒），对每个刷新点套同一条规则算出：
 // z≤−60 算北荒、z≥60 算南荒、x≥40 算东荒、x≤−45 算西林、其余算港口；只用于筛选，不影响刷新与战斗。
 const foes={
  wolf:{weapon:'saber',hp:49,dmg:12,area:['港口','西林','南荒'],habitat:'霜松狼谷、港口西松林、狼谷北坡',loot:{claw:1,hide:1},tip:'先挥爪，再咬击、飞扑。留意抬起的前爪，往另一侧闪开。'},
  pig:{weapon:'club',hp:32,dmg:10,area:['港口','西林','东荒','北荒','南荒'],habitat:'港口北草甸、沉灯岬北、赤砂矿庭东、南荒草坡',loot:{horn:1,meat:1},tip:'结群冲撞，转身缓慢。横移后从侧面追击。'},
  fox:{weapon:'saber',hp:49,dmg:15,area:['港口','西林','东荒','北荒'],habitat:'赤砂矿庭北坡、余烬神庙外、东荒石滩',loot:{hide:2},tip:'飞扑接咬，退至侧后可抓落地破绽。'},
  duelist:{weapon:'saber',hp:70,dmg:17,area:['西林'],habitat:'松脂哨营、断潮演武场',loot:{hide:1},tip:'镰羽貂扑咬交替。格挡后抓住收势。'},
  warden:{weapon:'axe',hp:94,dmg:20,area:['东荒','北荒','南荒'],habitat:'盐草棚寨、北荒岩原',loot:{ore:2,shell:1},tip:'冲锋后会接低扫。正面可直接命中，绕背可增伤。'},
  spear:{weapon:'spear',hp:77,dmg:23,area:['西林','东荒','北荒','南荒'],habitat:'赤砂矿庭东、盐草棚寨南、东荒草场',loot:{ore:1,hide:1,antler:1},tip:'棘角直刺得远，冲锋后转向困难。'},
  archer:{weapon:'bow',hp:54,dmg:16,area:['西林','东荒','北荒','南荒'],habitat:'松脂哨营、盐草棚寨、鸣苇神庙外',loot:{feather:2},tip:'单羽与三羽交替，近身会退，蓄势容易被打断。'},
  brute:{weapon:'hammer',hp:133,dmg:30,area:['西林','北荒','南荒'],habitat:'西荒石滩、东荒石脊',loot:{ore:2,horn:1},tip:'犀角重砸无法格挡，侧闪后有破绽。'},
  burrow:{weapon:'axe',hp:65,dmg:17,area:['西林','北荒'],habitat:'赤齿洞庭、裂骨岩巢、西荒洞口',loot:{ore:2,hide:1,shell:1},
   move:'缚根·地下触手：地面先裂开 1 秒预警，裂口看得见；站在裂口上会被缠住，定身最长 5 秒。',
   escape:'脱身有两条路：5 秒内连点左键 50 次，或者对触手本身累计造成 50 点伤害，砍断即脱身。',
   tip:'贴地扫过时跳起，钻地时移开。见地裂就走，别站原地砍。'},
  leaper:{weapon:'saber',hp:55,dmg:16,area:['东荒','北荒','南荒'],habitat:'盐草棚寨、东荒岩阶、赤齿洞庭',loot:{feather:2,meat:1},tip:'借岩跃起，落地后会低扫。'},
  king:{weapon:'royal',hp:330,dmg:28,area:['北荒'],habitat:'雾冠王城',loot:{seal:3},tip:'低扫、重砸、飞扑、散射循环。跳过低扫，侧移避开重砸。'}
 };
 const trophies={wolf:'claw',pig:'horn',warden:'shell',spear:'antler',fox:'emberfur',duelist:'sickle',archer:'quill',brute:'basalt',burrow:'drill',leaper:'spring',king:'crown',wind:'gale',ember:'forge',reed:'plume'};
 for(const [role,f] of Object.entries(foes))f.loot[trophies[role]]=role==='king'?3:1;
 function impact(head,stroke,hpRatio){
  if(head==='emberfur'&&stroke.chase)return 1.65;
  if(head==='sickle'&&stroke.chain===2)return 1.6;
  if(head==='basalt'&&stroke.charged)return 1.4;
  if(head==='forge'&&hpRatio<.5)return 1.5;
  if(head==='spring'&&stroke.dive)return 1.7;
  return 1;
 }
 // reach 只给技能页画「命中范围示意」用的内联 SVG，不改任何结算数值：
 // kind 'line' 是朝正前方的线段（steps 为步数）、'circle' 是落点圆形范围、'self' 是只作用于自己。
 const skills={
  meteor:{name:'陨星追击',cd:24,cost:26,reach:{kind:'circle',steps:4.6,note:'落点半径 4.6 步'},text:'8 秒内首次命中会召来陨星：落点锁在这次命中的位置，3 秒后砸下，半径 4.6 步内造成 56–112 点伤害。怪跑开就落空。'},
  gust:{name:'风举',cd:12,cost:17,reach:{kind:'self',note:'自身抬升 · 无命中范围'},text:'脚下起风，将自己托上高处。'},
  draw:{name:'引潮',cd:9,cost:14,reach:{kind:'line',steps:14,note:'前方 14 步 · 牵到身前'},text:'把前方 14 步内最近的一名敌人牵到身前；熔背犀、神庙守主与首领会站住，只被牵动 1.3 步。'},
  pierce:{name:'穿云',cd:7,cost:14,reach:{kind:'line',steps:45,note:'45 步内自动锁定最近目标'},text:'45 步内自动锁定最近的目标，射出一支 33 伤害、44 速度的风矢，不跟准星走。'},
  stride:{name:'缚星索',cd:11,cost:18,reach:{kind:'line',steps:13,note:'前方 13 步 · 定身 3 秒'},text:'缠住前方 13 步内的兽，打断攻击并定身 3 秒；神庙守主与首领只缠得住 1.1 秒。'},
  sunder:{name:'裂甲',cd:8,cost:20,reach:{kind:'circle',steps:4,note:'近身 4 步内单个敌人'},text:'打断近身 4 步内单个敌人的出招，实扣 25 点伤害并定身 1.1 秒。'},
  brace:{name:'石衣',cd:16,cost:15,reach:{kind:'self',note:'自身 · 4 秒减伤'},text:'四秒内受击伤害减半。'},
  mend:{name:'回春',cd:18,cost:17,reach:{kind:'self',note:'自身 · 回复 26 生命'},text:'立即恢复 26 生命。'},
  echo:{name:'回响',cd:12,cost:10,reach:{kind:'self',note:'自身 · 下一击 +50%'},text:'五秒内下一次命中的武器伤害增加一半。'}
 };
 // trial 是试炼条件的一句话摘要，图鉴用；完整操作提示仍在 expedition.js 的 tasks 里
 const temples=[
  {id:'wind',name:'风籁神庙',x:-212,z:90,role:'spear',lord:'岚角君',gifts:['gust','draw'],color:0x6cacab,trial:'在东南风巢长按空格展翼，连穿三道风门'},
  {id:'ember',name:'余烬神庙',x:159,z:39,role:'brute',lord:'炉脊王',gifts:['sunder','brace'],color:0xc58959,trial:'16 秒内按 星纹→日纹→月纹→星纹 触亮刻印'},
  {id:'reed',name:'鸣苇神庙',x:32,z:-160,role:'archer',lord:'灰翎侯',gifts:['pierce','stride'],color:0x909c61,trial:'用灰羽弓射中三个横移的鸣靶'}
 ];
 // 五元素预留位（水/土/光/影）：只有地形与祭坛，没有守主、没有试炼、不给技能。
 // 为什么单独一支而不是并进 temples：game.js:238 会拿 temples 每条的 role 去建怪，
 // game.js:271/605 用 temples.every() 判两位首领是否解锁，world.js:20 用 top[i]/tint[i] 取第 4 条起是 undefined。
 // 往 temples 里加一条会直接崩或把主线卡死，所以先按 stub 摆着；等 1 号 / 2 号把那几处改成认 stub，再并进 temples。
 // 坐标是「十二 · 神庙选址表」里 4 号定的值，2 号照这张表在四片新地貌上抬地形。
 // 四座预留殿落在 2 号「外海四片新陆地」的平台中心（world.js newLands 四点，改坐标要同步）：
 // 水=雾沼湿地、光=高处台原、土=枯枝林、影=赤砂峡谷。terrain 记那片地的 id 与平台高度 top，祭坛按它落地。
 const stubs=[
  {id:'water',name:'潮鸣水殿',element:'水',x:-450,z:440,color:0x5f93a8,terrain:'wetland',top:3.4,lord:'（守主未显形）',trial:'预留位 · 五元素机制未启用',stub:true},
  {id:'earth',name:'根脉土殿',element:'土',x:170,z:-430,color:0x8c7a54,terrain:'deadwood',top:13,lord:'（守主未显形）',trial:'预留位 · 五元素机制未启用',stub:true},
  {id:'light',name:'曦照光殿',element:'光',x:-520,z:-190,color:0xe0cf9a,terrain:'plateau',top:34,lord:'（守主未显形）',trial:'预留位 · 五元素机制未启用',stub:true},
  {id:'shadow',name:'暮蚀影殿',element:'影',x:700,z:390,color:0x5b5470,terrain:'canyon',top:18,lord:'（守主未显形）',trial:'预留位 · 五元素机制未启用',stub:true}
 ];
 function newBag(){return {wearLeft:{},weapons:{sword:1},weapon:'sword',shields:[{id:'reed',left:12}],shield:0,clothes:[],coat:null,
  items:{berry:3,herb:2},learned:[],slots:[null,null,null,null,null],keys:['Digit1','Digit2','Digit3','Digit4','Digit5'],trials:{},drops:[],picked:{},buffs:{}}}
 function readBag(saved){const bag=Object.assign(newBag(),saved.bag||{});if(!bag.trophyEdition){
   for(const id of ['wind','ember','reed','king'])if(saved.defeated.includes(id)||bag.trials[id]==='won'||id==='king'&&saved.won){
    const k=trophies[id];bag.items[k]=(bag.items[k]||0)+3;
   }
   bag.trophyEdition=1;
  }
  if(saved.defeated.includes('king'))for(const id of ['mend','echo'])if(!bag.learned.includes(id))bag.learned.push(id);return bag}
 // 普通技能药水（十五节 · 4 号）：五瓶都是 60 秒增益，不挂元素词条，也不改战斗数值表。
 // 价格落在现有 9–51 铢价带里；配方只用现有材料（香叶/野浆果/鲜肉/韧皮/灰羽/青纹晶），不新增材料。
 // buff 字段是给 game.js 读的纯数值（1 表示原值）：climbSpeed / moveSpeed / jump 是倍率，climbStamina / knockback / beastSense / footstep 是系数，mark 是标记个数。
 const potions=[
  {id:'climb',name:'攀爬药剂',price:26,icon:'技能图标/potion-climb.png',dur:60,recipe:{herb:1,feather:1},
   text:'攀爬速度 +30%，攀爬耐力消耗 −25%',buff:{climbSpeed:1.3,climbStamina:.75}},
  {id:'dash',name:'疾行药剂',price:22,icon:'技能图标/potion-dash.png',dur:60,recipe:{herb:2,hide:1},
   text:'陆上移速 +20%，冲撞击退减半',buff:{moveSpeed:1.2,knockback:.5}},
  {id:'leap',name:'跃迁药剂',price:30,icon:'技能图标/potion-leap.png',dur:60,recipe:{feather:2,hide:1},
   text:'跳跃高度 +40%，落地硬直取消',buff:{jump:1.4,landStun:0}},
  {id:'step',name:'静步药剂',price:24,icon:'技能图标/potion-step.png',dur:60,recipe:{hide:1,herb:1},
   text:'野兽感知半径 −45%，脚步声音量归零',buff:{beastSense:.55,footstep:0}},
  {id:'eagle',name:'鹰眼药剂',price:34,icon:'技能图标/potion-eagle.png',dur:60,recipe:{crystal:1,feather:1},
   text:'视野内可标记 6 个目标，标记持续 60 秒',buff:{mark:6}}
 ];
 // 药水同时是 items 的一类：背包、出售、营火配方、图鉴都读同一份 name/price/recipe/icon，不另设价格表。
 for(const p of potions)items[p.id]={name:p.name,price:p.price,recipe:p.recipe,potion:true,icon:p.icon,dur:p.dur,text:p.text,buff:p.buff};
 // 洞穴（兽巢）说明：结构数字照 stone-dens.js 的实写照抄，只给图鉴读，不参与任何碰撞与战斗判定。
 // 三处兽巢 2 号已经改成真洞穴（土丘顶盖 + 草皮 + 只朝南一个口 + 洞内压暗），这里把「走进去会看到什么」写清楚。
 const dens=[
  {site:'裂骨岩巢',lord:'裂骨岩母',role:'brute',hp:236,glow:'琥珀',x:119,z:-65},
  {site:'赤齿洞庭',lord:'赤齿地君',role:'burrow',hp:198,glow:'橙红',x:-184,z:-103},
  {site:'霜松狼谷',lord:'霜松狼王',role:'wolf',hp:268,glow:'霜青',x:-119,z:98}
 ];
 const denFacts={
  cover:'土丘顶盖铺着草皮，远看是一座缓丘，脚边找不到凹坑。',
  mouth:'只朝南开一个洞口，沿坡道走进去，头顶净空约 2.9 米；洞口两侧有发光符石指路。',
  dark:'洞厅约 14 米宽、10 米深，里面压暗，越往里越黑。',
  fight:'守洞的大家伙在洞厅最深处，普通兽会跟着你进洞。'
 };
 // 三座石环兽巢：2 号在四片新陆地上用「一圈立石围场地」做的巢（stone-dens.js 的 extras / buildRing）。
 // 和土丘洞穴不同，石环不挖地形，只围一圈石柱、南面留门；数字照 buildRing 实写照抄，只给图鉴读。
 // 坐标与洞主生命同 stone-dens.js:7–33（霜喙高台 246 / 赤砂裂颚 214 / 枯枝守望 198）。
 const rings=[
  {site:'霜喙高台',lord:'霜喙独眼',role:'brute',hp:246,glow:'霜蓝',color:0x9be8ff,x:-560,z:-210,terrain:'plateau'},
  {site:'赤砂裂颚',lord:'赤砂裂颚',role:'wolf',hp:214,glow:'赤橙',color:0xffa060,x:720,z:410,terrain:'canyon'},
  {site:'枯枝守望',lord:'枯枝守望',role:'warden',hp:198,glow:'苔绿',color:0xa8d98a,x:192,z:-448,terrain:'deadwood'}
 ];
 const ringFacts={
  ring:'一圈立石围出场地，不挖地形：十二块环石加两根更高的门柱，南面留门洞，门柱顶上横着门楣。',
  floor:'场地铺两层夯土圆盘，圆心立一块石冠，守主平时就守在圆心。',
  fight:'穿过门口的石阶就进了场地，守主会苏醒；场地外的普通兽不会追进环内。'
 };
 // 四片新陆地（world.js newLands，2 号扩图后新增）：只写「站上去看到什么」，坐标与台面高度照 world.js。
 // 图鉴的「地貌」页签用它；每片权重只有一条，不按面积重复计数。
 const lands=[
  {id:'plateau',name:'高处台原',x:-520,z:-190,top:34,kind:'台原',text:'整片抬到约 34 米高的缓草台面，四周是落差坡；台心立着望海石庭（六根立石半环）与一块淡蓝石，曦照光殿占着台心东南。'},
  {id:'wetland',name:'雾沼湿地',x:-450,z:440,top:3.4,kind:'湿地',text:'低平水泽，台面只有约 3.4 米高；木栈道与提灯从岸边伸进芦苇与水洼，潮鸣水殿在湿地中心。'},
  {id:'deadwood',name:'枯枝林',x:170,z:-430,top:13,kind:'枯林',text:'枯木与土丘台面，约 13 米高；林间伏着一座巨兽骨冢（五对弯肋、脊椎与头骨），根脉土殿在枯林中心。'},
  {id:'canyon',name:'赤砂峡谷',x:700,z:390,top:18,kind:'赤砂',text:'赤砂风蚀岩谷，谷底约 18 米高；一座约 7.6 米高的风蚀石拱门横在谷口，暮蚀影殿在谷心。'}
 ];
 return {impact,trophies,weapons,heads,hafts,shields,clothes,items,foes,skills,temples,stubs,dens,denFacts,rings,ringFacts,lands,potions,newBag,readBag};
})();
