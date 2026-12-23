'use strict';
// One continuous height field. All positions are metres in the same coordinate system.
const LIMIT=1200,SPAN=100,STEP=5;
const spells=[
 {name:'烬火',color:0xff6335,cost:12,rate:.41,info:'焰球爆炸，灼烧成群的敌人，烧开荆棘。'},
 {name:'霜羽',color:0x75e4ff,cost:16,rate:.62,info:'扇形发射五支穿透冰矢，冻结敌人，冷却熔岩锁。'},
 {name:'奔雷',color:0xc099ff,cost:18,rate:.56,info:'连锁打击四个目标，击碎冰冻敌人的护甲，启动磁轮。'},
 {name:'森息',color:0x72ff98,cost:22,rate:1.25,info:'在目标处生出缠根法阵，困敌并恢复生命，催生枯木。'}
];
const areas=[
 ['风铃原','风铃村','引星师 · 岚','这里连学徒都会施法。去任意四个地区击败守主，再回村北的空曜城。',2,0x94ba49,0x509448,0x427099],
 ['霜杉岭','雪松驿','织雪师 · 蕾','我织出雪毯保住种苗。先冻住傀儡，再用雷打碎冰甲。',1,0xc4dde2,0x36716c,0x42768c],
 ['琉璃峰','穹顶镇','镜术师 · 澈','镜光能把举起的手映得很亮。守主举手时可先横向闪避。',2,0x8baec3,0x637fc3,0x544d97],
 ['紫藤林','藤花集','梦植师 · 柏','每一棵枯木都能听懂森息。生命不足时站进自己的绿光里。',3,0xab7fbd,0xce74ac,0x8a3c80],
 ['赤砂峡','燧石镇','燃灯师 · 璃','我用火缝合沙岩，也用它清理路障。烬火最适合对付聚在一起的石灵。',0,0xd48850,0xb74b2e,0x963e36],
 ['金穗丘','金穗庄','鸣雷师 · 昴','我借雷鸣赶走庄稼上的飞虫。奔雷打中冻住的敌人，会多跳出一道碎光。',2,0xdfb548,0xdd781f,0x82542d],
 ['翡翠谷','青芽村','药草师 · 榛','我的药圃靠森息照料。落脚前再按一次跳跃，就能借风跃得更远。',3,0x4fa777,0x1c705a,0x217566],
 ['红枫野','丹枫里','余烬师 · 昭','我用火点亮每一盏路灯。追光试炼有时间限制，冲刺穿过三环就能成功。',0,0xc49545,0xcc5026,0x953446],
 ['月白荒庭','银月城','刻冰师 · 露','我用冰刻下星纹。激活石阵时顺着颜色读，错了也能从头再试。',1,0xb5b8be,0x7385c1,0x5e6294]
].map(([name,town,mage,line,school,grass,tree,roof],i)=>({name,town,mage,line,school,grass,tree,roof,i}));
const layout=[1,2,3,4,0,5,6,7,8];
const polar={name:'极光隘口',grass:0x9cbcca,tree:0x255673,roof:0x254171,school:1,i:9};
const glassVale={name:'镜穹谷',grass:0x819bc7,tree:0x385497,roof:0x373968,school:2,i:10};
const amber={name:'金羽原',grass:0xd89c42,tree:0xce5034,roof:0x196979,school:3,i:11};
const crags={name:'日珀断崖',grass:0xc36139,tree:0x367877,roof:0x673344,school:0,i:12};
const luma={name:'绀露林',grass:0x397675,tree:0x6edfc6,roof:0x432967,school:3,i:13};
const terraces={name:'云绣阶',grass:0x65987d,tree:0xdf7082,roof:0x255580,school:2,i:14};
const pasture={name:'风栖牧野',grass:0x89b550,tree:0xf59b33,roof:0x245467,school:3,i:15};
const copper={name:'赤铜峡',grass:0xb27455,tree:0xe5ac4c,roof:0x295564,school:0,i:16};
const orchard={name:'春眠谷',grass:0x479373,tree:0xe684a8,roof:0x715079,school:3,i:17};
const frostShelf={name:'白夜书岭',grass:0xbad4f1,tree:0x5a81aa,roof:0x643361,school:2,i:18};
const badland={name:'鸣砂古道',grass:0xe4b056,tree:0x835a76,roof:0x6c2761,school:0,i:19};
const umbra={name:'重影竹海',grass:0x286977,tree:0x6ace95,roof:0x283864,school:2,i:20};
const moor={name:'千旗原',grass:0x77944b,tree:0xf99a42,roof:0x074d5b,school:3,i:21};
const auroraSteppe={name:'浮光长岭',grass:0x437992,tree:0x66cac7,roof:0x4966a7,school:1,i:22};
const cinderRise={name:'烽霞关',grass:0xb45139,tree:0xc88442,roof:0x932547,school:0,i:23};
const violetHills={name:'绯羽林道',grass:0x605678,tree:0xe85a65,roof:0x83264a,school:3,i:24};
const lanternWood={name:'萤茸谷',grass:0x276262,tree:0x149674,roof:0x54509b,school:3,i:25};
const loomVale={name:'锦风原',grass:0xb6ae69,tree:0xc05b41,roof:0x496fa3,school:0,i:28};
const rimeVale={name:'云杉雪境',grass:0x99c1e1,tree:0x35747c,roof:0x3358a4,school:1,i:27};
const blossomRise={name:'锦霞坡',grass:0x87ad62,tree:0xdb6c93,roof:0x27568d,school:3,i:26};
const petalVale={name:'金蕊高地',grass:0x557582,tree:0xffb766,roof:0x5a529b,school:3,i:29};
function areaAt(x,z){
 if(z>2700)return petalVale;
 if(z< -2850)return rimeVale;
 if(x< -2400)return loomVale;
 if(z< -2550)return rimeVale;
 if(x>2400)return blossomRise;
 if(z>2400)return lanternWood;
 if(x< -2100)return violetHills;
 if(x>2100)return cinderRise;
 if(z< -2250)return auroraSteppe;
 if(z>2100)return moor;
 if(x>1800)return umbra;
 if(x< -1800)return badland;
 if(z< -1950)return frostShelf;
 if(z>1800)return orchard;
 if(x>1500)return copper;
 if(x< -1500)return pasture;
 if(z>1500)return terraces;
 if(x< -1200)return luma;
 if(x>1200)return crags;
 if(z>1200)return amber;
 if(z< -1500)return glassVale;
 if(z< -1200)return polar;
 const col=clamp(Math.floor((x+1200+48*sin(z*.011))/800),0,2);
 const row=clamp(Math.floor((z+1200+44*sin(x*.008))/800),0,2);
 return areas[layout[row*3+col]]
}
const sites=[],villages=[],lords=[],colliders=[],markers=[],props=[],herbs=[];
const flat=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z);
const heading=(p,q)=>Math.atan2(q.x-p.x,p.z-q.z);
const delta=(x,y)=>Math.atan2(sin(y-x),cos(y-x));
const tagColor=n=>'#'+n.toString(16).padStart(6,'0');
function site(type,x,z,area,name,element=area.school){
 const o={type,x,z,area,name,element,id:sites.length};sites.push(o);return o
}
for(let i=0;i<9;i++){
 const a=areas[i],l=layout.indexOf(i),col=l%3,row=Math.floor(l/3);
 const x=i?(col-1)*748+Math.round(65*sin(9*i)):0,z=i?(row-1)*737+Math.round(90*cos(5*i)):-17;
 villages.push(site('town',x,z,a,a.town));
 const dx=[-154,132,-153,-171,166,-163,166,-112,-155][i],dz=[48,174,160,126,-138,167,-172,-160,-130][i];
 lords.push(site('lord',x+dx,z+dz,a,['岚心守望','寒杉巨像','雷鸣镜卫','千藤巫灵','赤沙熔兽','灿金风隼','苍苔古灵','赤叶武卫','皓月巡使'][i]))
}
const kingSite=site('king',0,-193,areas[0],'空曜城 · 蚀星王');
const kinds=['cache','camp','race','runes','garden','spring'];
const titles=['遗封宝匣','石灵营地','逐光环道','星纹石阵','药草温室','回响碑'];
const locks=['荆棘','熔岩','磁轮','枯木'];
const nearSites=[
 ['cache',-13,11,'荆棘宝匣',0],['camp',32,-35,'断墙守卫',2],['race',-44,-15,'风铃试炼',3],
 ['runes',-65,-72,'落星石阵',0],['garden',64,30,'星蕊花圃',3],['spring',9,85,'旅人石碑',1]
];
for(let row of nearSites)site(row[0],row[1],row[2],areas[0],row[3],row[4]);
for(let z=-1100;z<=1100;z+=137)for(let x=-1100;x<=1100;x+=137){
 const u=Math.round(x+rand(-40,40)),v=Math.round(z+rand(-40,40));
 if(sites.some(p=>(p.x-u)**2+(p.z-v)**2<68*68))continue;
 const a=areaAt(u,v),i=Math.floor(rand(0,6)),n=Math.floor(rand(0,4));
 const s=site(kinds[i],u,v,a,(i===0?locks[n]+'宝匣':titles[i]),n);
 s.variant=Math.floor(rand(0,6))
}
// Each district has a two-ended conduit. A circuit changes one rule of play.
const vaults=[];
const boons=[
 ['折风庭','回旋','闪避冷却缩短三成',1],
 ['寒星馆','凝霜','冰矢冻结小型敌人的时间延长',0],
 ['鸣镜阁','引雷','雷电能再跳两次，并跨过更远的间隔',3],
 ['长梦廊','深根','森息法阵治疗量翻倍',2],
 ['燎原台','余温','火焰爆炸的半径增大',3],
 ['金穗庭','丰收','击败敌人额外恢复 6 点生命',1],
 ['千枝苑','巡风','滑翔时下降得更慢',0],
 ['烛影殿','流光','每次近战命中额外恢复 10 点魔力',2],
 ['月轮宫','满月','法力自然恢复速度提高三成',3]
];
for(let a of areas){
 const v=villages[a.i];
 let best=0,p;
 // Select a gap off the roads. The arch, both switches and the way between them share the terrain.
 for(let i=0;i<108;i++){
  const t=.7+i*2.4,r=125+(i%9)*11,x=Math.round(v.x+r*cos(t)),z=Math.round(v.z+r*sin(t));
  if(areaAt(x,z)!==a||Math.max(Math.abs(x),Math.abs(z))>1080)continue;
  let d=Infinity;for(let o of sites)d=Math.min(d,flat(o,{x,z}));
  if(d>best){best=d;p={x,z}}
 }
 const s=site('vault',p.x,p.z,a,boons[a.i][0]);
 s.ends=[{x:s.x-14,z:s.z,e:a.school},{x:s.x+14,z:s.z,e:boons[a.i][3]}];
 vaults.push(s)
}
const pass=site('spring',0,-1260,polar,'极光驿碑',1);
const lights=[-720,0,720].map((x,i)=>site('spring',x,-1390,polar,['西·暮星灯','中·天穹灯','东·晨星灯'][i],i+1));
for(let i=-8;i<=8;i++){
 if(i===0)continue;
 const x=i*132,z=-1285-75*(i%2===0?1:0);
 if(lights.some(s=>flat(s,{x,z})<80))continue;
 const n=(i+8)%4;
 site(['camp','cache','runes','garden'][n],x,z,polar,['雪岭营地','冰封宝匣','雪影石阵','寒蕊花圃'][n],n)
}
// Map bounds in metres. Site ids before here remain stable in existing saves.
const NORTH=-3100,SOUTH=3000,WEST=-2700,EAST=2700;
const worldWidth=EAST-WEST,worldDepth=SOUTH-NORTH;
const mirrors=[0,-685,715].map((x,i)=>{
 const s=site('mirror',x,[-1640,-1680,-1660][i],glassVale,['回声天仪','弦月回廊','双翼镜庭'][i],2);
 s.lines=[[0],[PI*.25,-PI*.25],[0,PI/3,-PI/3]][i];
 s.paths=s.lines.map(a=>[-1,1].map(d=>({x:x+d*13*sin(a),z:s.z+d*13*cos(a)})));
 return s
});
for(let j=-5;j<=5;j++){
 const x=212*j;
 site('camp',x+(j===0?89:0),-1556+Math.round(22*sin(j*1.7)),glassVale,'巡镜者营地',(j+5)%4);
 if(!j)continue;
 const n=Math.abs(j)%4;
 site(['spring','cache','garden','runes'][n],x,-1741+Math.round(18*cos(j*4)),glassVale,['碎晶碑','寒渊匣','琉花圃','定星石阵'][n],n)
}
// Neutral waystation, then two slaloms on the same ridge. Append only for save compatibility.
const mills=[0,-680,680].map((x,i)=>{
 const s=site('mill',x,1240,amber,['初羽风驿','枣红风车','穿云磨坊'][i],3);
 const dx=[[0,0,-3,1],[0,-5,1,7,-2],[0,7,-3,-9,1,10]][i];
 s.gates=dx.map((v,k)=>({x:x+v,z:s.z+20+k*24,lift:5.2+.79*k,r:[4.25,3.95,3.7][i]}));
 return s
});
for(let i=-6;i<=6;i++){
 const x=176*i+(i===0?85:12);
 const k=(i+6)%4;
 if(mills.every(s=>Math.abs(s.x-x)>58))site('camp',x,1298+26*sin(i*1.36),amber,'掠风兽群',k);
 site(['garden','runes','cache','spring'][k],176*i,1414+17*cos(i*3),amber,['日轮药圃','磨石阵','麦仓密匣','风向碑'][k],k)
}
const sunGate=site('spring',1240,0,crags,'日珀驿碑');
const nests=[0,-745,745].map((z,i)=>{
 const s=site('roost',1345,z,crags,['灼金隼','霜眼隼','暮雷金鸢'][i],i);
 s.rank=i;
 return s
});
for(let j=-11;j<=9;j++){
 const z=j*148;
 if(nests.some(s=>Math.abs(z-s.z)<108))continue;
 const n=(j+12)%4;
 site(['runes','camp','garden','cache'][n],1295+(j%2?81:0),z,crags,['回音阶','山麓猎场','砂岩温室','失落驮箱'][n],n)
}
const bower=site('bower',-1350,0,luma,'双灯古树');
bower.tones=[[0,3],[1,2],[0,2]];
bower.nodes=[[0,-15],[-15,0],[0,15],[15,0]].map(([x,z],i)=>({x:bower.x+x,z,i}));
for(let i=-10;i<=8;i++){
 if(i===0)continue;
 const n=(i+12)%4;
 const z=i*159;
 site(['cache','garden','runes','spring'][n],-1290,z,luma,['藏种宝箱','藤心圃','苔纹石','夜松碑'][n],n);
 if(i%2)site('camp',-1420,z+48,luma,'栖光兽窟',n)
}
const chimes=site('city',0,1590,terraces,'悬铃城');
const weaver={name:'织线师',x:0,z:1560,area:terraces,element:2};
const bells=[[-16,-9,10],[-16,22,15],[16,22,20],[16,-9,13]].map(([x,z,h],i)=>({x,z:z+chimes.z,h,i,name:'第'+(i+1)+'声悬铃'}));
for(let j=-8;j<=8;j++){
 if(!j)continue;
 const i=(j+8)%4;
 site(['garden','runes','cache','spring'][i],167*j,1554+19*cos(j*1.3),terraces,['绣球花圃','廊下诗碑','丝绸货箱','山门碑'][i],i);
 site('camp',167*j+41,1704+24*sin(j*1.6),terraces,'劫道灵兽',(i+1)%4)
}
const falls=[0,-670,710].map((x,i)=>site('meteor',x,-1870,glassVale,['星落台','暮星谷','晨星崖'][i],2));
for(let x of [-1050,-910,-414,-195,195,414,910,1050])site('camp',x,-1870,glassVale,'逐星猎团',1);
const ranch=site('ranch',-1600,0,pasture,'逐风牧场');
for(let j=-10;j<=9;j++){
 if(j===0)continue;
 const i=Math.abs(j),n=(i+(j<0?2:0))%4;
 site(['camp','runes','garden','cache'][n],-1680+Math.round(27*sin(j*3.96)),174*j,pasture,['猎角营地','秋石阵','萤穗园','牧人宝藏'][n],i%4);
 if(i%3===1)site('camp',-1552,j*174+46,pasture,'追风兽群',i%4)
}
const forge=site('forge',1600,0,copper,'流火锻坊',0);
const brass=site('brass',1675,0,copper,'铜轮巨像',0);
for(let j=-11;j<=10;j++){
 if(!j)continue;
 const n=(j+12)%4,z=j*161;
 site(['camp','spring','runes','cache'][n],1650+Math.round(63*cos(j*3.6)),z,copper,['铜脊卫队','暖晶石碑','熔纹封阵','铜匠秘匣'][n],(n+1)%4)
}
const conservatories=[0,610,-710].map((x,i)=>{
 const s=site('orchid',x,i?1972:1910,orchard,['三蕊花庭','晨露圃','暮霞圃'][i]);
 s.plot=i;
 s.flowers=[[-8,1],[0,9],[8,1]].map(([dx,dz],j)=>({x:x+dx,z:s.z+dz,i:j}));
 return s
});
for(let j=-10;j<=10;j++){
 if(!j||conservatories.some(s=>Math.abs(j*161-s.x)<96))continue;
 const n=(j+12)%4;
 site(['camp','garden','spring','cache'][n],161*j,1880+Math.round(64*sin(j*1.43)),orchard,['夜蛾卫队','露草花圃','青苔碑','花匠储箱'][n],n);
 if(j%2)site('camp',161*j,2040,orchard,'花影猎手',1)
}
const library=site('library',0,-2080,frostShelf,'白夜书院',2);
const pagesOfSky=[[-14,0,0],[0,-14,1],[14,0,3]].map(([x,z,element],i)=>({x,z:z+library.z,element,i,name:['暖日卷','寒星卷','青枝卷'][i]}));
for(let i=-11;i<=11;i++){
 if(i===0)continue;
 const n=(i+12)%4;
 site(['cache','camp','spring','garden'][n],i*149,-2090+Math.round(74*sin(i*2.46)),frostShelf,['铜版密匣','盗书团','回声钟','雪菘田'][n],n)
}
const caravan=site('caravan',-1850,0,badland,'流砂商队',3);
const roadCamps=[site('camp',-1912,-9,badland,'风蚀营地',3),site('camp',-1998,9,badland,'断弦寨',1)];
const sandEnd=-2050;
for(let j=-12;j<=11;j++){
 if(!j)continue;
 const i=(j+12)%4;
 site(['spring','cache','camp','runes'][i],-1941+Math.round(57*sin(j*2.24)),170*j,badland,['砂谷驿碑','佚失货箱','金犀营地','逐风阵'][i],(i+2)%4)
}
const veils=[0,-860,930].map((z,i)=>{
 const s=site('veil',1945,z,umbra,['照影道场','紫电道场','霜锋道场'][i],[0,2,1][i]);
 s.rank=i;return s
});
for(let k=-12;k<=11;k++){
 const z=k*168;if(veils.some(s=>Math.abs(s.z-z)<115))continue;
 const i=(k+12)%4;
 site(['camp','runes','spring','cache'][i],1930+Math.round(52*sin(k*1.36)),z,umbra,['影卫据点','绿玉阵','竹影碑','幻丝箱'][i],i)
}
const trials=[0,-1140,1030].map((x,i)=>{
 const s=site('relay',x,2200,moor,['风旗初试','琥珀弯道','七曜长径'][i]);
 s.rank=i;
 s.posts=Array.from({length:8+i*2},(_,j)=>({
  x:x+50*(j+1),z:2200+Math.round((9+i*4)*sin(j*1.75+i)),jump:(j+1)%(i?2:3)===0,
  wide:7.6-i*1.15,name:'第 '+(j+1)+' 旗'
 }));
 return s
});
for(let j=-11;j<=11;j++){
 const i=(j+12)%4;
 site(['spring','garden','camp','cache'][i],175*j,2320+Math.round(15*sin(j*5.22)),moor,['旗手石碑','风信草园','劫旗兽群','旅人遗藏'][i],i)
}
// Append new locations, without shifting IDs stored by earlier versions.
const eyrie=site('aerie',0,-2390,auroraSteppe,'游鳐驿',1);
for(let i=-13;i<=13;i++){
 if(!i)continue;
 const k=(i+16)%4;
 site(['garden','spring','camp','cache'][k],148*i,-2405+Math.round(76*sin(i*1.86)),auroraSteppe,
  ['星绒圃','浮光灯台','盗羽兽群','驿使遗藏'][k],(k+1)%4)
}
const arena=site('arena',2260,0,cinderRise,'赤曜斗场',0);
for(let j=-13;j<=12;j++){
 if(!j)continue;
 const i=(j+16)%5;
 site(['cache','camp','garden','spring','runes'][i],2250+Math.round(60*sin(j*4.2)),180*j,cinderRise,['鼓手宝匣','焰盔军','烛叶园','归魂石','练阵台'][i],(i+2)%4)
}
const postHouse=site('post',-2250,0,violetHills,'飞羽邮馆',3);
for(let i=-13;i<=12;i++){
 if(!i)continue;
 const k=(i+16)%4;
 site(['garden','spring','camp','runes'][k],-2250+Math.round(58*cos(i*2.4)),i*180,violetHills,
 ['红翎花庭','旧路灯','掠信者','鸟语石阵'][k],(k+1)%4)
}
const foxGlen=site('fox',0,2550,lanternWood,'狐火庭',3);
for(let j=-13;j<=13;j++){
 if(!j)continue;
 const n=(j+16)%4;
 site(['spring','camp','cache','garden'][n],170*j,2550+Math.round(57*sin(j*1.77)),lanternWood,
 ['露灯石碑','捕狐营寨','萤纹宝匣','风蕈园'][n],(n+3)%4)
}
// Append-only IDs keep quest records and travel pins in existing saves intact.
const loom=site('weave',2550,325,blossomRise,'染星花廊',3);
for(let j=-13;j<=12;j++){
 const z=190*j;if(Math.abs(z-loom.z)<134)continue;
 const n=(j+14)%4;
 site(['camp','runes','cache','spring'][n],2545+Math.round(46*sin(j*2.13)),z,blossomRise,
  ['绣旗哨站','熏风石印','落英宝匣','金萼泉'][n],n)
}
// Append discoveries so earlier save IDs keep their meaning.
const cairn=site('aeriePeak',0,-2710,rimeVale,'雪翎关',1);
for(let i=-14;i<=15;i++){
 if(!i)continue;
 const x=i*166,z=Math.round(-2710+16*sin(x*.019)+cos(i*3.67)*43),k=(i+16)%5;
 site(['spring','camp','runes','cache','garden'][k],x,z,rimeVale,
  ['冰泉眼','雪盗围炉','松针古印','行脚人遗匣','冬茵圃'][k],(i+16)%4)
}
// IDs 0 through 804 are already used by older saves.
const spindle=site('shuttle',-2550,0,loomVale,'风绸长街',2);
const dyerRoad=z=>-2550+20*sin(z*.015)+8*sin(z*.043);
for(let i=-15;i<=14;i++){
 if(!i)continue;
 const z=i*178,k=(i+15)%5;
 site(['camp','garden','spring','runes','cache'][k],Math.round(dyerRoad(z)+(i%2?41:-41)),z,loomVale,
  ['夺锦营地','胭红草圃','清染井','经纬石阵','丝路珍匣'][k],(k+2)%4)
}
// Keep the first 835 site IDs intact, including the cloth district.
const petalRoad=x=>2840+21*sin(x*.018)+9*sin(x*.042);
const pollenCourt=site('pollen',0,2840,petalVale,'三蕊回廊',3);
for(let j=-14;j<=14;j++){
 if(!j)continue;
 const x=j*182,z=Math.round(petalRoad(x)+(j%2?38:-38)),n=(j+15)%5;
 site(['garden','runes','camp','cache','spring'][n],x,z,petalVale,
  ['云茎花林','孢光刻印','护蕊哨营','蜂蜡密匣','花蜜泉'][n],(j+15)%4)
}
const plumeTower=site('levitate',0,-2975,rimeVale,'天羽塔',1);
for(let i=-12;i<=12;i++){
 if(!i)continue;
 const k=(i+12)%4;
 site(['camp','cache','spring','garden'][k],202*i,Math.round(-2975+28*sin(i*3.6)),rimeVale,
  ['风牙阵营','冰羽宝匣','云珠泉','霜绒花海'][k],(k+1)%4)
}
const lit=()=>lights.filter(finished).length;
const blessed=n=>finished(vaults[n]);
const shrineCount=sites.filter(s=>s.type==='runes').length;
function wild(x,z){
 if(z< -2800){
  const f=clamp((-z-2800)/134,0,1);
  const h=191+9*cos(x*.027-z*.02)+8*sin(x*.017+z*.037)
   +Math.max(0,-z-3010)*(.57+.16*cos(.07*x));
  return f===1?h:mix(wild(x,-2800),h,f*f*(3-2*f))
 }
 if(z>2650){
  const t=clamp((z-2650)/144,0,1),k=clamp(Math.abs(z-petalRoad(x))*.014,0,1)*clamp(Math.abs(x)/75,0,1);
  const plateau=104+8*sin(x*.015+z*.028)+k*(15*sin(.049*x+.04*z)+11*cos(z*.058)+7*sin(x*.071))
   +Math.max(z-2930,0)*(.39+.2*sin(x*.041));
  if(t===1)return plateau;
  return mix(wild(x,2650)+(wild(x,2650)-wild(x,2645))*Math.min(5,t*28.8),plateau,t*t*(3-2*t))
 }
 if(x< -2340){
  const t=clamp((-2340-x)/162,0,1);
  const flank=clamp(Math.abs(x-dyerRoad(z))*.011,0,1)*clamp(Math.abs(z)*.012,0,1);
  const pale=111+9*cos(.016*z)+5*sin(.05*z+.013*x)
   +flank*(14*sin(.04*x-.02*z)+11*cos(.024*z+.029*x))+Math.max(0,-x-2620)*(.35+.13*sin(.036*z));
  return t===1?pale:mix(wild(-2340,z),pale,t*t*(3-2*t))
 }
 if(z< -2480){
  const d=-z-2480,t=clamp(d/135,0,1),path=z+2710-16*sin(x*.019);
  const shoulder=clamp((Math.abs(path)-26)/100,0,1)*clamp((Math.abs(x)-13)/78,0,1);
  const snow=146+10*sin(.018*x)+5*sin(.038*x+.017*z)
    +shoulder*shoulder*(27+18*cos(.031*x-.011*z)+18*sin(.033*z+.018*x))
    +Math.max(0,-z-2778)*(.51+.17*cos(.03*x));
  return t===1?snow:mix(wild(x,-2480),snow,t*t*(3-2*t))
 }
 if(x>2330){
  const q=clamp((x-2330)/145,0,1),u=x-2547-11*sin(z*.028);
  const h=127+6*sin(z*.025)+8*sin(x*.031+z*.015)+Math.min(1,Math.abs(u)*.012)*11*cos(z*.043)
   +Math.max(0,x-2620)*(.38+.21*sin(z*.044));
  return q===1?h:mix(wild(2330,z),h,q*q*(3-2*q))
 }
 if(z>2370){
  const t=clamp((z-2370)/128,0,1);
  const wood=69+10*cos(x*.019+z*.017)+7*sin(.033*x+.038*z)+Math.max(0,z-2630)*(.43+.22*sin(x*.03));
  return t===1?wood:mix(wild(x,2370),wood,t*t*(3-2*t))
 }
 if(x< -2080){
  const k=clamp((-x-2080)/134,0,1);
  const valley=94+9*sin(x*.028)+clamp((Math.abs(z)-15)/88,0,1)*(12*sin(x*.025+z*.033)+16*cos(.015*z-.03*x))
   +Math.max(0,-x-2330)*(.47+.23*sin(z*.05));
  return k===1?valley:mix(wild(-2080,z),valley,k*k*(3-2*k))
 }
 if(x>2090){
  const k=clamp((x-2090)/127,0,1),w=clamp((Math.abs(z)-22)/57,0,1);
  const pass=119+w*w*(3-2*w)*(11*sin(z*.029)+7*sin(x*.07+z*.014)+6*cos(z*.054))
   +Math.max(0,x-2330)*(.52+.29*cos(z*.045));
  return k===1?pass:mix(wild(2090,z),pass,k*k*(3-2*k))
 }
 if(z< -2210){
  const f=clamp((-z-2210)/128,0,1);
  const side=clamp((Math.abs(x)-14)/65,0,1);
  const height=114+side*side*(3-2*side)*(12*sin(.026*x+.027*z)+8*cos(.062*z-.013*x))
   +Math.max(0,-z-2470)*(.41+.25*cos(.021*x));
  return f===1?height:mix(wild(x,-2210),height,f*f*(3-2*f))
 }
 if(z>2070){
  const f=clamp((z-2070)/86,0,1);
  const plain=65+3.8*sin(x*.025)+1.2*cos(x*.037)+Math.max(0,Math.abs(z-2200)-43)*(.24+.116*sin(x*.023));
  return f===1?plain:mix(wild(x,2070),plain,f*f*(3-2*f))
 }
 if(x>1800){
  const f=clamp((x-1800)/102,0,1);
  const bamboo=69+8*sin(z*.032+x*.024)+4*cos(x*.058-z*.033)+Math.max(0,x-2020)*.64;
  return f===1?bamboo:mix(wild(1800,z),bamboo,f*f*(3-2*f))
 }
 if(x< -1800){
  const f=clamp((-1800-x)/66,0,1),lane=clamp((Math.abs(z)-15)/65,0,1);
  const dunes=79+lane*lane*(3-2*lane)*(9*sin(.045*x+.032*z)+14*cos(.014*x-.026*z)+3*sin(.061*z+.084*x)+Math.max(0,-2030-x)*.37);
  return f===1?dunes:mix(wild(-1800,z),dunes,f*f*(3-2*f))
 }
 const u=x*.012,v=z*.012;
 const ridges=12*sin(.48*u+.83*v)+7*cos(u-.49*v)+5*sin(1.83*u+1.12*v)+2.3*sin(u*2.6-v*2);
 const alpine=clamp((-z-250)/480,0,1)*41+clamp((Math.abs(x)-820)/330,0,1)*31;
 const inland=1-Math.exp(-(x*x+z*z)/16500);
 const hill=6.5*Math.exp(-(x*x+(z-26)**2)/940);
 const mountain=alpine*(.77+.38*sin(u*.65)*cos(v*.87)+.18*cos(v*1.33+u));
 const land=hill+inland*ridgeless(ridges,mountain,x,z);
 if(z>1420){
  const k=clamp((z-1420)/130,0,1),u=k*k*(3-2*k);
  const foothill=46+18*sin(x*.012+z*.021)+12*cos(.041*x-.023*z)+Math.max(0,z-1680)*.25;
  const terrace=foothill+1.75*sin(foothill*.49)+Math.max(0,Math.abs(x)-1390)*.18;
  const border=sideRidges(x,z,land);

  if(z<=1730)return mix(border,terrace,u);
  const f=clamp((z-1730)/140,0,1);
  const valley=52+12*sin(.017*x+.023*z)+11*sin(.046*z+.013*x)+4*cos(x*.041-z*.021)+Math.max(0,z-2010)*.56;
  return mix(terrace,valley,f*f*(3-2*f))
 }
 if(z< -1900&&x>=-1800){
  const f=clamp((-1900-z)/131,0,1);
  const shelf=94+7*sin(.037*z+.018*x)+9*cos(.029*x)+8*sin(.043*z-.023*x)+Math.max(0,-2180-z)*.38;
  return mix(sideRidges(x,z,land),shelf,f*f*(3-2*f))
 }
 return sideRidges(x,z,land)
}
function sideRidges(x,z,land){
 if(x< -1100){
  const k=clamp((-1100-x)/147,0,1);
  const hummock=9*sin(z*.019+x*.043)+5*sin(x*.059-z*.037)+4*cos(z*.057);
  const shelf=35+hummock+Math.max(0,-x-1440)*.34+Math.max(0,-z-1220)*.078;
  const f=clamp((-x-1450)/128,0,1);
  const heath=51+6*sin(x*.028+z*.011)+11*sin(z*.023)+5*cos(.041*z-.037*x)+Math.max(0,-x-1710)*.36;
  return mix(land,mix(shelf,heath,f*f*(3-2*f)),k*k*(3-2*k))
 }
 if(x<1090)return land;
 const blend=clamp((x-1090)/145,0,1);
 const ledge=11*sin(.021*z)+5*cos(x*.036+z*.042)+8*cos(.026*z);
 const spur=clamp((x-1375)/70,0,1);
 const ridge=45+ledge+1.78*sin(ledge*.82)+spur*spur*(3-2*spur)*(53+26*sin(z*.023))+Math.max(0,x-1465)*.22;
 const f=clamp((x-1465)/142,0,1),mesa=clamp((Math.abs(x-1635+29*sin(z*.025))-62)/46,0,1);
 const canyon=66+7*sin(.019*z+2*cos(x*.026))+6*cos(z*.027)+mesa*mesa*(3-2*mesa)*(38+12*sin(.037*z));
 return mix(land,mix(ridge,canyon,f*f*(3-2*f)),blend*blend*(3-2*blend))
}
function ridgeless(a,b,x,z){
 const rim=Math.max(0,Math.max(WEST-x+LIMIT,x-EAST+LIMIT,z-SOUTH+LIMIT,NORTH-z+LIMIT)-1115)*.58;
 if(z>1090){
  const u=clamp((z-1090)/139,0,1);
  const roll=16+10*sin(.019*x+.005*z)+6*cos(.024*z)+9*cos(.007*x+.025*z);
  const field=roll+1.28*sin(roll*1.23);
  let h=mix(a+b,field,u*u*(3-2*u));
  for(const s of mills){
   const f=clamp((Math.abs(x-s.x)-21)/48,0,1);
   const d=clamp((z-1390)/30,0,1);
   h=mix(h,18+6*sin(s.x*.011),u*u*(3-2*u)*(1-f*f*(3-2*f))*(1-d*d*(3-2*d)))
  }
  return h+rim*.33
 }
 const north=clamp((-z-1430)/128,0,1);
 const valley=9*sin(x*.02)+17*cos(x*.006)+51*(1-Math.exp(-Math.pow((z+1640-26*sin(x*.009))/100,2)));
 return a+b+rim+north*north*(3-2*north)*valley
}
for(let s of sites)s.ground=wild(s.x,s.z);
const edge=Math.max(-NORTH,SOUTH,EAST,-WEST)+200,dim=2*edge/STEP+1,heights=new Float32Array(dim*dim);
for(let j=0;j<dim;j++)for(let i=0;i<dim;i++)heights[j*dim+i]=wild(i*STEP-edge,j*STEP-edge);
for(let s of sites){
 const radius=s===plumeTower?68:s===pollenCourt?69:s===spindle?69:s===cairn?64:s===loom?59:s===foxGlen?81:s===postHouse?63:s===arena?76:s===eyrie?69:s.type==='veil'?67:s===library?79:s.type==='orchid'?54:s===forge?39:s===brass?68:s===ranch?72:s.type==='meteor'?28:s===chimes?111:s===bower?52:s.type==='roost'?59:s.type==='mill'?25:s.type==='mirror'?45:s.type==='town'?42:s.type==='lord'||s.type==='king'?39:s.type==='vault'?36:s.type==='camp'?25:15;
 const inner=radius*.62;
 for(let i=Math.floor((s.x-radius+edge)/STEP);i<=(s.x+radius+edge)/STEP;i++)for(let j=Math.floor((s.z-radius+edge)/STEP);j<=(s.z+radius+edge)/STEP;j++){
  const d=Math.hypot(i*STEP-edge-s.x,j*STEP-edge-s.z);
  const k=clamp((d-inner)/(radius-inner),0,1);
  heights[j*dim+i]=mix(s.ground,heights[j*dim+i],k*k*(3-2*k))
 }
}
function ground(x,z){
 const a=clamp((x+edge)/STEP,0,dim-1.001),b=clamp((z+edge)/STEP,0,dim-1.001);
 const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,q=j*dim+i;
 if(u+v<1)return heights[q]*(1-u-v)+heights[q+1]*u+heights[q+dim]*v;
 return heights[q+dim+1]*(u+v-1)+heights[q+1]*(1-v)+heights[q+dim]*(1-u)
}
for(let s of sites){
 s.y=ground(s.x,s.z);
 if(s===chimes){
  weaver.y=s.y;
  for(let p of bells)p.y=s.y+p.h
 }
 if(s.posts)for(const p of s.posts)p.y=ground(p.x,p.z);
 if(s===library)for(const p of pagesOfSky)p.y=s.y;
 if(s===bower)for(const p of s.nodes)p.y=s.y;
 if(s.gates)for(const g of s.gates)g.y=s.y+g.lift;
 s.code=[s.element,(s.element+1+s.id%3)%4,(s.element+3+s.id%2)%4];
 if(s.type==='race'){
  const patterns=[
   [[0,0],[9,-12],[-8,-27],[5,-43]],
   [[0,0],[17,-7],[21,-25],[1,-34]],
   [[0,0],[-13,13],[-31,6],[-24,-16]],
   [[0,0],[14,1],[25,20],[7,30]],
   [[0,0],[-18,-8],[-21,9],[-38,15]],
   [[0,0],[2,-18],[-16,-19],[-22,-36]]
  ];
  const bend=s.variant===undefined?0:s.id*2.39996;
  s.route=patterns[s.variant||0].map(([u,v])=>{
   const x=s.x+u*cos(bend)+v*sin(bend),z=s.z+v*cos(bend)-u*sin(bend);
   return {x,z,y:ground(x,z)}
  })
 }
}
function solid(x,z,r,h){lastChunk='';colliders.push({x,z,r,y:ground(x,z),h})}
const startPoint={x:0,z:26};
function roadWeight(x,z){
 const u=Math.abs(((x+1500)%750)-375),v=Math.abs(((z+1500)%750)-375);
 const lane=z>1110?Math.min(Math.abs(x),Math.abs(x-680),Math.abs(x+680),Math.abs(z-1240-4*sin(x*.023))):Infinity;
 const ridge=x>1100?Math.min(Math.abs(x-1240-6*sin(z*.028)),Math.abs(z),Math.abs(Math.abs(z)-745)):Infinity;
 const forest=x< -1095?Math.min(Math.abs(z),Math.abs(x+1350+13*sin(z*.014))):Infinity;
 const silk=z>1470?Math.min(Math.abs(z-1590+7*sin(x*.047)),Math.abs(x),Math.abs(Math.abs(x)-29)):Infinity;
 const petalLane=x>2380?Math.min(Math.abs(x-2547-11*sin(z*.028)),Math.abs(z-324)):Infinity;
 const line=Math.min(Math.abs(z+2975-11*sin(x*.016)),Math.abs(z-petalRoad(x)),Math.abs(x-dyerRoad(z)),Math.abs(z+2710-16*sin(x*.019)),petalLane,Math.abs(z-2550+16*sin(x*.033)),Math.abs(x+2250+17*cos(z*.027)),Math.abs(x-2260+13*sin(z*.03)),Math.abs(z+2390+14*sin(x*.012)),Math.abs(z-2200-8*sin(x*.025)),Math.abs(x-1945+12*sin(z*.017)),Math.abs(z+2080+8*sin(x*.032)),Math.abs(z-1910-13*cos(x*.019)),Math.abs(x-1635+29*sin(z*.025)),Math.abs(x+1600+16*sin(z*.022)),silk,forest,ridge,lane,z< -1195?Math.abs(x):Infinity,z< -1450?Math.abs(z+1640-26*sin(x*.009)):Infinity,z< -1270?Math.abs(z+1390):Infinity,Math.abs(u-375+Math.min(18,Math.abs(z)*.12)*sin(z*.04)),Math.abs(v-375+17*sin(x*.03)));
 return clamp(1-line/5,0,1)
}
const edgeSamples=[[38,0],[0,38],[-38,0],[0,-38]],paintTable=new Map();
function tintOf(rgb){
 let c=paintTable.get(rgb);
 if(!c){c=new T.Color(rgb);paintTable.set(rgb,c)}
 return c
}
function areaColor(x,z,road=roadWeight(x,z)){
 let a=areaAt(x,z),g=new T.Color(a.grass);
 if(a===crags){
  const h=ground(x,z);
  g.lerp(tintOf(0xffbf76),.5+.35*sin(h*.41+.86*sin(.067*z)));
  if(h>82)g.lerp(tintOf(0x5b3a53),.48)
 }
 if(a===amber){
  const row=sin(.147*x+.074*z+2.5*sin(.043*z)+.72*sin(.06*x));
  const patch=sin(x*.039+z*.015)*cos(z*.053-.013*x);
  g.lerp(tintOf(0x777d39),clamp(.33+.58*patch+.28*row,0,1));
  if(row>.7)g.lerp(tintOf(0xffcd61),(row-.7)*1.9)
 }
 for(const [dx,dz] of edgeSamples){
  const c=areaAt(x+dx,z+dz);if(c!==a)g.lerp(tintOf(c.grass),.31)
 }
 g.multiplyScalar(.87+.11*sin(x*.18+z*.14)+.12*sin(z*.4-x*.3)+.03+.065*sin(x*5.7-z*2.98));
 if(a===terraces)g.lerp(tintOf(0xb6c666),clamp(.43+.42*sin(z*.12+cos(x*.082)*1.6),0,1));
 if(a===petalVale){
  g.lerp(tintOf(0x8572a1),.42+.31*sin(z*.061+sin(x*.052)));
  g.lerp(tintOf(0xb99954),.14+.13*cos(.086*x-.042*z))
 }else if(a===lanternWood){
  g.lerp(tintOf(0x20294b),.42+.23*sin(.071*x-.049*z));
  g.lerp(tintOf(0x43c193),clamp(.3*cos(.093*z+sin(.038*x))+.08,0,1))
 }else if(a===loomVale){
  const weave=.48+.22*sin(.19*x+.49*sin(z*.06))+.15*sin(z*.037+.09*x);
  g.lerp(tintOf(0xf28751),weave*.68).lerp(tintOf(0x957689),.29+.25*cos(z*.063+x*.039))
 }else if(a===violetHills){
  g.lerp(tintOf(0xdf6767),.36+.29*cos(.08*x+.023*z+1.77*sin(z*.05)));
  g.lerp(tintOf(0x244674),.23+.19*sin(.06*z+.05*x))
 }else if(a===cinderRise){
  g.lerp(tintOf(0x462645),.38+.35*sin(.034*z+.12*ground(x,z)+.068*x));
  g.lerp(tintOf(0xe39542),.18+.14*cos(z*.071+cos(.04*x)))
 }else if(a===rimeVale){
  const facets=sin(x*.048+.9*cos(z*.077))+cos(z*.041+.8*sin(x*.062));
  g.lerp(tintOf(0xf8fcff),clamp(.44+facets*.19,.18,.86));
 }else if(a===auroraSteppe){
  const wave=.5+.5*sin(x*.066+z*.028+2*sin(z*.043));
  g.lerp(tintOf(0x28757c),wave*.66).lerp(tintOf(0xa2bbd6),clamp((ground(x,z)-117)*.057,0,1))
 }else if(a===moor)g.lerp(tintOf(0xffb552),.36+.28*cos(z*.148+2*sin(x*.045)));
 else if(a===umbra)g.lerp(tintOf(0x372c55),.46+.36*sin(z*.11+cos(x*.064)*5));
 else if(a===badland)g.lerp(tintOf(0xca5e48),.38+.25*sin(z*.19+sin(x*.071)*4));
 else if(a===frostShelf)g.lerp(tintOf(0xfdf5eb),.35+.25*cos(x*.079+sin(z*.052)*3));
 else if(z< -1775)g.lerp(tintOf(0x6172ad),clamp((-1775-z)/90,0,1));
 if(a===orchard)g.lerp(tintOf(0x7869a5),.38+.28*sin(x*.093+cos(z*.069)*3));
 if(a===copper)g.lerp(tintOf(0x573449),.46+.29*cos(ground(x,z)*.72));
 if(a===pasture)g.lerp(tintOf(0xe7b849),.31+.29*cos(x*.079+sin(z*.052)*3));
 if(a===luma)g.lerp(tintOf(0x27314e),.5+.29*cos(x*.086+sin(z*.066)*3));
 return g.lerp(tintOf(a===luma?0x8b8ac4:z< -1200?0xa5ddee:0xe6b878),road*.88)
}
const stoneColor=0xb19c81,ivory=0xffe3af,slate=0x454159,teal=0x367072;
const sky=new T.Mesh(new T.SphereGeometry(830,30,18),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 uniforms:{grove:{value:0},sunset:{value:0},night:{value:0},hour:{value:0}},
 fragmentShader:paintedSky}));
sky.material.uniforms.grain={value:grainMap};
sky.renderOrder=2;scene.add(sky);
const horizon=group(scene),clouds=group(scene);
const mountains=paintedRange(horizon),cloudmesh={material:{color:new T.Color()}};
const keyOf=(x,z)=>Math.floor(x/SPAN)*100+Math.floor(z/SPAN);
const tiles=new Map(),peaks=[];
const terrainIndices=(()=>{
 const n=SPAN/STEP,a=new Uint16Array(n*n*6);
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
  const q=j*(n+1)+i;
  a[k++]=q;a[k++]=q+n+1;a[k++]=q+1;
  a[k++]=q+1;a[k++]=q+n+1;a[k++]=q+n+2
 }
 return a
})();
function landTile(ix,iz){
 const geo=new T.BufferGeometry(),n=SPAN/STEP,count=(n+1)**2;
 const p=new Float32Array(count*3),rgb=new Float32Array(count*3);
 const normals=new Float32Array(count*3),weights=new Float32Array(count);
 for(let j=0,q=0;j<=n;j++)for(let i=0;i<=n;i++,q++){
  const x=ix*SPAN+i*STEP,z=iz*SPAN+j*STEP,k=q*3,road=roadWeight(x,z);
  const c=areaColor(x,z,road);
  weights[q]=road;p[k]=x;p[k+1]=ground(x,z);p[k+2]=z;
  rgb[k]=c.r;rgb[k+1]=c.g;rgb[k+2]=c.b;
  // Shared height samples give both sides of a tile edge identical lighting.
  const hx=ground(x-STEP,z)-ground(x+STEP,z),hz=ground(x,z-STEP)-ground(x,z+STEP);
  const inv=1/Math.sqrt(hx*hx+hz*hz+4*STEP*STEP);
  normals[k]=hx*inv;normals[k+1]=2*STEP*inv;normals[k+2]=hz*inv
 }
 geo.setAttribute('position',new T.BufferAttribute(p,3));geo.setAttribute('color',new T.BufferAttribute(rgb,3));
 geo.setIndex(new T.BufferAttribute(terrainIndices,1));
 geo.setAttribute('normal',new T.BufferAttribute(normals,3));
 geo.setAttribute('road',new T.BufferAttribute(weights,1));
 geo.computeBoundingSphere();
 const m=new T.Mesh(geo,landPaint);m.receiveShadow=true;scene.add(m);
 return m
}
function pine(g,x,y,z,s,c,leaf=true){
 tube(g,0x603c35,x,y+1.64*s,z,.32*s,.15*s,3.66*s,6);
 if(leaf){
  for(const k of [-1,1]){
   link(g,0x654033,[x,y+s*(1.54+k*.33),z],[x+s*1.44*k,y+s*(3.6-k*.27),z+.7*s*k],.186*s,.071*s,5);
   link(g,0x553331,[x,y+s*.73,z],[x+s*.59*k,y-.11,z-.22*s*k],s*.19,s*.103,4)
  }
  stone(g,c,x,y+3.54*s,z,1.69*s,1.29*s,1.54*s);
  stone(g,c,x+1.07*s,y+3.12*s,z+.65*s,1.15*s,1.04*s,1.01*s);
  stone(g,c,x-.96*s,y+4.28*s,z-.37*s,1.19*s,1.09*s,1.13*s);
 }else for(let j=0;j<3;j++)tube(g,c,x,y+(2.08+j*1.27)*s,z,(1.68-.31*j)*s,.04,3.34*s,7);
}
const bareTrees=new Map();
function tileBuild(tile){
 const {ix,iz}=tile,x0=ix*SPAN,z0=iz*SPAN;
 seed=(((ix+33)*177583)^((iz+27)*71291))>>>0;
 if(!tile.land)tile.land=landTile(ix,iz);
 if(tile.g)return;
 const g=group(scene),crowns=[],rocks=[];g.userData.terrainInk=true;tile.g=g;tile.solids=[];
 for(let j=0;j<78;j++){
  const x=x0+rand(1,99),z=z0+rand(1,99),y=ground(x,z),a=areaAt(x,z);
  if(z>2590&&Math.abs(x)<9||z>2700&&Math.abs(z-petalRoad(x))<7||x< -2400&&Math.abs(x-dyerRoad(z))<7||z< -2460&&Math.abs(x)<8||Math.abs(z-2200)<34&&trials.some(t=>x>t.x-18&&x<t.posts.at(-1).x+24)||x< -1800&&Math.abs(z)<21||roadWeight(x,z)>.16||flat({x,z},startPoint)<11||tile.close.some(p=>(x-p.x)**2+(z-p.z)**2<p.keep))continue;
  let s=rand(.67,1.93);
  if((a===petalVale||a===loomVale||a===rimeVale||a===lanternWood||a===moor||a===umbra||a===badland||a===frostShelf||a===orchard||a===copper||a===pasture||a===amber||a===crags||a===luma)&&j%2)continue;
  if(j<52){
   const modelSize=a===lanternWood&&j%4===0?s*.68:s;
   crowns.push([x,y,z,modelSize,a,j]);
   if(a===luma){
    const tall=j%6===0,h=s*(tall?10.4:3.5),w=(tall?3.33:1.66)*s;
    tile.solids.push({x,z,y:y+h-.29*s,r:w*.86,h:1.46*s})
   }
   tile.solids.push({x,z,y,r:a===petalVale?.32*s:a===lanternWood?(j%4?.56:.4)*s:a===violetHills?.37*s:a===cinderRise?1.34*s:a===badland?(j%6===0?.9:.27)*s:a===orchard?.4*s:a===copper?.92*s:a===luma?.51*s:a===crags?(j%6===0?.96:.34)*s:(a.i===4||a.i===2&&j%3===1||a===glassVale&&j%3?.72:.23)*s,h:a===lanternWood?(j%4?6.44:4.38)*s:a===violetHills||a===loomVale||a===petalVale?6.58*s:a===cinderRise?(j%3?5.24:9.64)*s:a===rimeVale||a===auroraSteppe?6.59*s:a===moor?5.02*s:a===umbra?8.43*s:a===badland?(j%6===0?5.95:2.25)*s:a===frostShelf?6.58*s:a===orchard?(j%4===0?7.7:5.5)*s:a===copper?(j%6===0?9.6:3.09)*s:a===pasture?5.45*s:a===luma?(j%6===0?10.4:3.5)*s:a===crags?(j%6===0?5.83:2.4)*s:4*s,crown:a===cinderRise||a===badland||a===copper||a===luma?0:a.i!==4&&a!==crags?s:0});
  }else{
   const b=rand(.27,1.44);rocks.push([x,y,z,b,a.i===1]);
   if(b>1)tile.solids.push({x,z,y,r:b*.81,h:b*.75})
  }
 }
 greenery.grove(g,crowns);greenery.granite(g,rocks);
}
for(let i=Math.floor(WEST/SPAN)-2;i<Math.ceil(EAST/SPAN)+2;i++)for(let j=Math.floor(NORTH/SPAN)-2;j<Math.ceil(SOUTH/SPAN)+2;j++){
 const tile={ix:i,iz:j,x:i*100+50,z:j*100+50,close:[],solids:[]};
 for(let s of sites){
  if(s.gates&&Math.abs(tile.x-s.x)<80&&tile.z>s.z-70&&tile.z<s.z+220){
   for(let n=0;n<=150;n+=15)tile.close.push({x:s.x,z:s.z+n,keep:19**2})
  }
  if(Math.abs(tile.x-s.x)>108||Math.abs(tile.z-s.z)>108)continue;
  const keep=s===plumeTower?36:s===pollenCourt?39:s===spindle?36:s===cairn?34:s===loom?24:s===foxGlen?54:s===postHouse?46:s===arena?51:s===eyrie?49:s.type==='veil'?44:s===library?54:s.type==='orchid'?34:s===forge?29:s===brass?51:s===ranch?48:s===chimes?64:s===bower?31:s.type==='roost'?37:['mirror','town','lord','king'].includes(s.type)?27:['vault','camp'].includes(s.type)?21:12;
  tile.close.push({x:s.x,z:s.z,keep:keep**2});
  if(s.route)for(let n=1;n<=s.route.length;n++){
   // Keep the full turn between hoops clear, including diagonal approaches.
   const a=s.route[n-1],b=s.route[n%s.route.length];
   for(let i=0;i<=5;i++)tile.close.push({x:mix(a.x,b.x,i/5),z:mix(a.z,b.z,i/5),keep:36})
  }
 }
 tiles.set(i*100+j,tile)
}
const grassTiles=new Map();
let grassMaterial;
// Every spray has two bent, six-vertex faces. Precompute their winding
// once and stream directly into the GPU layout instead of growing JS arrays.
const meadowIndices=(()=>{
 const idx=new Uint16Array(680*24);
 for(let i=0,q=0;i<680*12;i+=6)for(let k=i;k<i+2;k++){
  idx[q++]=k;idx[q++]=k+1;idx[q++]=k+3;idx[q++]=k+1;idx[q++]=k+4;idx[q++]=k+3
 }
 return idx
})();
const foliageUV=[[3,412,158],[426,817,167],[833,1245,126]];
function meadow(ix,iz){
 const g=group(scene),n=680*12;
 const pos=new Float32Array(n*3),uv=new Float32Array(n*2),rgb=new Float32Array(n*3),tip=new Float32Array(n);
 let count=0;
 seed=7123+(ix+63)*839+(iz+44)*6397;
 if(!grassMaterial){
  grassMaterial=inkwork.paint('meadow',true).clone();swayMeadow(grassMaterial)
 }
 function tuft(x,y,z,a,h,kind,c){
  const [left,right,top]=foliageUV[kind];
  const w=h*(kind?.59:.71),u=cos(a)*w,d=sin(a)*w;
  for(let j=0;j<2;j++)for(let i=-1;i<=1;i++){
   const q=count++,p=q*3,curve=(i*i-.32)*(j?.48:.22);
   pos[p]=x+i*u+d*curve;pos[p+1]=y+(j?h:-.082);pos[p+2]=z-i*d+u*curve;
   uv[q*2]=mix(left,right,(i+1)/2)/1254;uv[q*2+1]=1-(j?top:532)/1254;
   const m=j?1.19:.67;rgb[p]=c.r*m;rgb[p+1]=c.g*m;rgb[p+2]=c.b*m;tip[q]=j;
  }
 }
 const color=new T.Color();
 for(let i=0;i<680;i++){
  const x=ix*32+rand(0,32),z=iz*32+rand(0,32);
  if(z< -2550&&i%11)continue;
  const court=x>2522&&x<2578&&Math.abs(z-loom.z)<28;
  if(!court&&(x< -1800&&i%(x< -2400?3:8)||roadWeight(x,z)>.63||x>1200&&i%6||z< -1200&&i%4!==0))continue;
  if(x>2522&&Math.abs(z-loom.z)<16){
   const dx=Math.abs(x-loom.x),dz=Math.abs(z-loom.z);
   if(dx*dx+dz*dz<13||Math.min(dx,dz)<.42&&Math.max(dx,dz)<9||
      (dx-8)**2+dz*dz<4.3||dx*dx+(dz-8)**2<4.3)continue
  }
  if(z>2400&&x*x+(z-foxGlen.z)**2<4.3**2)continue;
  if(z>1500&&Math.abs(x)<43&&Math.abs(z-chimes.z)<41)continue;
  if(z>1200&&mills.some(s=>(s.x-x)**2+(s.z-z)**2<13))continue;
  const y=ground(x,z),c=areaAt(x,z),h=rand(.09,.39)*(c===amber?1.72:1),a=rand(0,PI);
  const wild=c===blossomRise||c===orchard||c===luma||c===pasture||c===lanternWood;
  const kind=i%(wild?4:8)===0?(i%3?1:2):0;
  color.setHex(c===petalVale?0xffc171:c===loomVale?0xffbf94:c===amber?0xffc175:c===rimeVale||c===auroraSteppe||c===frostShelf?0xbadfff:c===violetHills?0xffbbce:0xe8fff2);
  const height=.12+h*(kind?1.39:1.08);
  tuft(x,y,z,a,height,kind,color);tuft(x,y,z,a+1.57,.9*height,0,color);
 }
 const geo=new T.BufferGeometry();
 for(const [key,arr,d] of [['position',pos,3],['color',rgb,3],['uv',uv,2],['tip',tip,1]])
  geo.setAttribute(key,new T.BufferAttribute(arr.subarray(0,d*count),d));
 geo.setIndex(new T.BufferAttribute(meadowIndices.subarray(0,count*2),1));
 g.add(new T.Mesh(geo,grassMaterial));return g
}
let lastChunk='',lastMeadow='',nearBlocks=[],nearTiles=[];
const foliageQueue=[],grassQueue=[],nextLand=[];
function warmFrontier(p){
 // One hidden tile per frame in the ring just outside the visible terrain.
 const i=nextLand.pop();
 if(!i||i.land)return;
 i.land=landTile(i.ix,i.iz);i.land.visible=false
}
function stream(p){
 const i=Math.floor(p.x/100),j=Math.floor(p.z/100);
 if(lastChunk!==i+':'+j){
  nextLand.length=0;foliageQueue.length=0;lastChunk=i+':'+j;nearBlocks=colliders.filter(c=>Math.abs(c.x-p.x)<140&&Math.abs(c.z-p.z)<140);nearTiles=[];
  for(let tile of tiles.values()){
   const d=Math.max(Math.abs(tile.ix-i),Math.abs(tile.iz-j));
   if(d<=4&&!tile.land)tile.land=landTile(tile.ix,tile.iz);
   if(d===5&&!tile.land)nextLand.push(tile);
   // Keep a single ring behind the camera to avoid rebuilding at a seam.
   if(tile.land&&d>5){scene.remove(tile.land);tile.land.geometry.dispose();tile.land=null}
   if(tile.land)tile.land.visible=d<=4;
   if(d<=1&&!tile.g)tileBuild(tile);
   if(d===2&&!tile.g)foliageQueue.push(tile);
   if(tile.g){
    tile.g.visible=d<=2;
    
   }
   if(d<=1){nearTiles.push(tile);nearBlocks.push(...tile.solids)}
   if(d>3&&tile.g){
    for(const b of tile.g.children)b.geometry.dispose();
    scene.remove(tile.g);tile.g=null;tile.solids=[]
   }
  }
  const far=t=>(t.x-p.x)**2+(t.z-p.z)**2;
  nextLand.sort((l,r)=>far(r)-far(l))
 }else if(!grassQueue.length&&nextLand.length)warmFrontier(p);
 const a=Math.floor(p.x/32),b=Math.floor(p.z/32);
 if(foliageQueue.length&&lastMeadow===a+':'+b)tileBuild(foliageQueue.pop());
 if(lastMeadow!==a+':'+b){
  lastMeadow=a+':'+b;grassQueue.length=0;
  for(let [k,g] of grassTiles)if(Math.max(Math.abs(g.userData.a-a),Math.abs(g.userData.b-b))>1){
   g.children[0].geometry.dispose();scene.remove(g);grassTiles.delete(k)
  }
  for(let u=a-1;u<=a+1;u++)for(let v=b-1;v<=b+1;v++){
   let key=u*200+v;
   if(!grassTiles.has(key))grassQueue.push({key,u,v,d:(p.x-u*32-16)**2+(p.z-v*32-16)**2})
  }
  grassQueue.sort((l,r)=>r.d-l.d)
 }
 // Populate the terrain underfoot first, then the next patch per frame.
 if(grassQueue.length){
  const {key,u,v}=grassQueue.pop(),g=meadow(u,v);
  g.userData={a:u,b:v};grassTiles.set(key,g)
 }
}
function unblocked(x,z,y,r=.35){
 for(const c of nearBlocks)if(y<c.y+c.h&&y+1.85>c.y&&(x-c.x)**2+(z-c.z)**2<(c.r+r)**2)return false;
 return true
}
