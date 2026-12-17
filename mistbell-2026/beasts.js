'use strict';
const Beasts=(()=>{
 const T=THREE;
 const kinds={
  wolf:['霜脊狼',0x647381,0xe4e0cb,1.12,'swipe','bite','pounce'],
  pig:['苔鬃豚',0x95674c,0x533e33,.94,'charge','bite'],
  fox:['焰尾狐',0xb95630,0xffdea1,.93,'pounce','bite'],
  duelist:['镰羽貂',0x604c70,0xd1b393,1,'bite','pounce'],
  warden:['铜壳犰',0x476e68,0xbd985e,1.1,'charge','low'],
  spear:['棘角羚',0x95744b,0xffe4ad,1.05,'thrust','charge'],
  archer:['吐星鹭',0x416c79,0xe4d7a8,1,'shot','volley'],
  brute:['熔背犀',0x6d5147,0xdf9450,1.23,'crush','charge'],
  king:['雾冠狻猊',0x413850,0xe8b864,1.68,'low','crush','pounce','volley'],
  burrow:['断牙穴兽',0x785d47,0xbfad80,.94,'low','burrow'],
  leaper:['岩跃猞猁',0xb5844f,0x504033,.98,'pounce','low']
 };
 function build(W,role){
  const [,fur,trim,size]=kinds[role],root=new T.Group();
  const bird=role==='archer',feline=['wolf','fox','duelist','leaper','king'].includes(role);
  const shell=['brute','warden','burrow'].includes(role);
  const joint=(parent,x,y,z)=>{const j=new T.Group();j.position.set(x,y,z);parent.add(j);return j};
  const body=joint(root,0,1,0),head=joint(body,0,bird?.62:.23,.72),jaw=joint(head,0,-.18,.23);
  const tail=joint(body,0,.14,-.74),legs=[],wings=[],dark=0x30272a;
  const part=(...args)=>W.part(...args);
  part(body,'oval',fur,0,0,0,shell?.79:.57,bird?.52:.65,feline?1.04:.94);
  part(body,'oval',trim,0,-.11,.44,.49,.46,.52);
  part(head,'oval',fur,0,.07,.07,bird?.34:.51,bird?.38:.50,.50);
  part(head,'oval',bird?0xe2a157:trim,0,-.05,.48,bird?.13:.33,.19,bird?.56:.33);
  if(!bird)part(head,'oval',dark,0,-.005,.75,.18,.12,.11);
  part(jaw,'oval',bird?0xc68c45:fur,0,0,.25,.25,.095,.33);
  for(const side of [-1,1]){
   part(head,'oval',dark,side*(bird?.22:.30),.14,.424,.108,.113,.093);
   part(head,'oval',0xffda78,side*(bird?.22:.30),.155,.495,.052,.069,.035);
   part(head,'oval',0x211d21,side*(bird?.22:.30),.152,.523,.025,.051,.018);
   part(head,'oval',0xfff9dd,side*(bird?.22:.30)-.022,.186,.537,.019,.021,.012);
   if(feline){
    for(let i=0;i<4;i++)part(head,'gem',i%2?fur:trim,side*(.4+.035*i),.055-i*.083,.17-i*.075,.12,.092,.292,.18+i*.13,-side*.42,0);
    for(let i=0;i<3;i++)part(head,'box',0xd6c299,side*.43,-.088-i*.032,.58,.41,.009,.012,0,side*.33,side*(.13-i*.135));
   }
   if(!bird){
    part(head,'cone',fur,side*.32,.48,0,.184,feline?.54:.34,.165,-.24,0,-side*.39);
    part(head,'gem',trim,side*.335,.5,.10,.085,.148,.05,0,0,-side*.32);
    if(feline)part(jaw,'cone',0xffefcd,side*.19,.075,.48,.059,.235,.052,.25);
    if(['pig','burrow','king'].includes(role))part(jaw,'cone',0xffe9bd,side*.29,.13,.37,.072,.38,.069,.41,0,-side*.38);
    if(['spear','king'].includes(role))for(let i=0;i<3;i++)part(head,'taper',trim,side*(.25+i*.055),.55+i*.20,-.07-i*.10,.108-i*.018,.31,.112-i*.017,-.53,0,-side*.21);
   }
   if(bird||role==='duelist'){
    const wing=joint(body,side*.37,.28,0);wings.push(wing);
    for(let i=0;i<6;i++)part(wing,'gem',i%2?trim:fur,side*(.18+i*.13),0,.35-i*.21,.21,.12,.61,-.14,-side*.47,0);
   }
   if(!bird)for(let i=0;i<5;i++)part(body,'gem',i%2?trim:fur,side*.5,.24,-.52+i*.211,.11,.21,.095,.41,0,-side*.24);
   for(const end of bird?[-1]:[-1,1]){
    const leg=joint(body,side*.34,-.23,end*.52);legs.push(leg);
    part(leg,'taper',bird?0xae8142:fur,0,-.29,0,bird?.055:.166,.63,bird?.055:.16);
    if(feline&&end===1)for(const k of [-1,0,1])part(leg,'cone',0xffe9ca,k*.092,-.65,.327,.05,.31,.046,1.67,0,k*.13);
    part(leg,'oval',dark,0,-.64,.09,bird?.12:.18,.135,.26);
   }
  }
  if(role==='wolf'){
   for(let i=0;i<11;i++){
    const a=i*Math.PI*2/11;
    part(body,'gem',i%3?trim:0x93a6af,.46*Math.cos(a),.13+.51*Math.sin(a),.49,.24,.35,.34,-.47,0,a-Math.PI/2);
   }
   for(let i=0;i<5;i++)part(body,'gem',0x384456,0,.53,-.6+i*.23,.19,.24,.26,-.56);
   for(const s of [-1,1])part(head,'gem',0x394457,s*.28,.24,.4,.23,.054,.095,0,0,s*.28);
  }
  if(shell||role==='king')for(let i=0;i<5;i++){
   part(body,'taper',i%2?0x4f5154:trim,0,.38,-.72+i*.32,.68,.23,.38,.04,0,0);
   part(body,'gem',trim,0,.62,-.72+i*.32,.13,.27,.15)}
  if(role==='brute'||role==='spear')part(head,'cone',0xf6d8a3,0,.19,.75,.158,role==='spear'?1.85:.95, .145,1.25);
  if(role==='king')for(let i=0;i<9;i++){const a=i*2*Math.PI/9;part(head,'gem',i%2?trim:0x9a543e,Math.cos(a)*.56,Math.sin(a)*.56,.01,.22,.39,.26,0,0,a-1.57)}
  part(tail,'oval',fur,0,.15,-.43,feline?.24:.11,feline?.26:.12,feline?.72:.39,.32);
  if(feline)part(tail,'oval',trim,0,.34,-.99,.19,.18,.37,.32);
  // Each sweep stays in the local space of its visible bone, including the moving jaw.
  const zones={};
  function segment(key,bone,from,to,r){(zones[key]??=[]).push({bone,from:new T.Vector3(...from),to:new T.Vector3(...to),r})}
  segment('head',head,[0,.07,.04],[0,0,.43],.37);
  segment('fang',jaw,[0,.01,.22],[0,.04,.55],.215);
  if(['pig','burrow','king'].includes(role))for(const s of [-1,1])
   segment('tusks',jaw,[s*.23,-.03,.31],[s*.36,.29,.44],.082);
  if(role==='brute'||role==='spear'){
   const half=role==='spear'?.925:.475;
   segment('horn',head,[0,.19,.75],[0,.19+half*Math.cos(1.25),.75+half*Math.sin(1.25)],.121);
  }
  if(feline)for(const i of [1,3])segment('paw',legs[i],[0,-.64,.07],[0,-.65,.465],.152);
  const nose=joint(head,0,0,role==='spear'?1.50:.77);
  for(const j of [body,head,jaw,tail,...legs,...wings])W.batchJoint(j);
  root.scale.setScalar(size);root.userData={zones,body,head,jaw,tail,legs,wings,nose,bird};return root;
 }
 // ───── 缚根 · 地下触手 ─────
 // 断牙穴兽的招牌：地面先裂开 1 秒预警，走开就落空；被缠住则定身，最长 5 秒。
 // 两种解法：5 秒内点左键 50 次，或下劈把触手本身的 50 点血砍空。血量与伤害数值一律不动。
 const CRACK=1,HOLD=5,CLICKS=50,TOUGH=50;
 const snare={state:'idle',timer:0,t:0,stamp:0,cool:0,near:0,owner:'',x:0,y:0,z:0,clicks:0,hp:TOUGH,chop:null,outcome:'',
  scene:null,root:null,hole:null,vines:null,coil:null,dom:null,tip:null,barA:null,barB:null,txtA:null,txtB:null};
 function snareSpot(){return typeof ForestLife!=='undefined'&&ForestLife.spot?ForestLife.spot():null}
 function snareScene(scene){
  if(snare.root||!scene)return;
  const S=snare,dark=new T.MeshStandardMaterial({color:0x2a1c11,roughness:.97,flatShading:true}),
   bark=new T.MeshStandardMaterial({color:0x53381f,roughness:.88,flatShading:true,emissive:0x140b03}),
   hard=new T.MeshStandardMaterial({color:0x8a6533,roughness:.55,flatShading:true,emissive:0x1a0f04});
  const root=new T.Group();root.visible=false;scene.add(root);S.root=root;S.scene=scene;
  const hole=new T.Group();root.add(hole);S.hole=hole;
  const disk=new T.Mesh(new T.RingGeometry(.44,1.28,26),new T.MeshBasicMaterial({color:0x1b1109,transparent:true,opacity:.74,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  disk.rotation.x=-Math.PI/2;disk.position.y=.028;hole.add(disk);
  const glow=new T.Mesh(new T.RingGeometry(1.02,1.2,30),new T.MeshBasicMaterial({color:0xe08a3a,transparent:true,opacity:.5,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide}));
  glow.rotation.x=-Math.PI/2;glow.position.y=.05;root.add(glow);S.glow=glow;
  for(let i=0;i<12;i++){
   const a=i*2.399+.4,len=.52+.62*((i*47)%53)/53;
   const m=new T.Mesh(new T.BoxGeometry(.052+.04*((i*29)%17)/17,.014,len),dark);
   m.position.set(Math.cos(a)*(.42+len*.4),.04,Math.sin(a)*(.42+len*.4));m.rotation.y=.1*i-a;hole.add(m);
  }
  const vines=[];
  for(let i=0;i<5;i++){
   const a=i*1.2566+.55,g=new T.Group();
   g.position.set(Math.cos(a)*.72,0,Math.sin(a)*.72);g.rotation.y=Math.PI-a;
   let parent=g;
   for(let k=0;k<4;k++){
    const seg=new T.Group(),len=.50-.05*k,r=.135-.026*k;
    const m=new T.Mesh(new T.CylinderGeometry(r*.66,r,len,7),k>2?hard:bark);
    m.position.y=len/2;seg.add(m);
    const thorn=new T.Mesh(new T.ConeGeometry(.05,.20,5),hard);
    thorn.position.set(0,len*.55,r*.76);thorn.rotation.x=Math.PI/2;seg.add(thorn);
    if(k)seg.position.y=len*.92;
    seg.rotation.z=-.26-.12*k;
    parent.add(seg);parent=seg;
   }
   root.add(g);vines.push({g});
  }
  S.vines=vines;
  const coil=new T.Group();
  for(let i=0;i<2;i++){
   const ring=new T.Mesh(new T.TorusGeometry(.44+i*.028,.052,6,18),bark);
   ring.rotation.x=Math.PI/2;ring.position.y=.17+i*.17;ring.rotation.z=i*.4;coil.add(ring);
  }
  root.add(coil);S.coil=coil;
 }
 function snarePaint(){
  const S=snare;
  if(!S.dom){
   const d=document.createElement('div');d.id='snareHud';d.hidden=true;
   d.style.cssText='position:absolute;left:20px;bottom:80px;width:300px;padding:8px 12px 9px;background:linear-gradient(110deg,#2b1a12f2,#1c1310d9);border-left:3px solid #c8843f;border-radius:3px;color:#f6e6c9;text-align:center;font-size:12px;line-height:1.5;pointer-events:none';
   d.innerHTML='<b style="display:block;font-size:13px;letter-spacing:.16em;color:#ffd79a">缚根 · 地下触手</b>'
    +'<span id="snareTip" style="display:block;margin-top:2px;font-size:11px;letter-spacing:.05em;color:#e9caa1"></span>'
    +'<span style="display:flex;align-items:center;gap:8px;margin-top:6px"><i style="font-style:normal;width:38px;text-align:left;font-size:10px;letter-spacing:.06em;color:#c9ae8f">挣扎</i>'
    +'<span style="flex:1;height:7px;background:#141f24;border-radius:2px;overflow:hidden"><i id="snareClick" style="display:block;height:100%;width:0;background:linear-gradient(90deg,#8a6a34,#f0cf87)"></i></span>'
    +'<em id="snareClickText" style="font-style:normal;font-size:10.5px;width:52px;text-align:right;color:#e9caa1">0 / 50</em></span>'
    +'<span style="display:flex;align-items:center;gap:8px;margin-top:4px"><i style="font-style:normal;width:38px;text-align:left;font-size:10px;letter-spacing:.06em;color:#c9ae8f">触手</i>'
    +'<span style="flex:1;height:7px;background:#141f24;border-radius:2px;overflow:hidden"><i id="snareHp" style="display:block;height:100%;width:100%;background:linear-gradient(90deg,#7d3a2e,#e08a5e)"></i></span>'
    +'<em id="snareHpText" style="font-style:normal;font-size:10.5px;width:52px;text-align:right;color:#e9caa1">50 / 50</em></span>';
   (document.getElementById('hud')||document.body).appendChild(d);
   S.dom=d;S.tip=d.querySelector('#snareTip');S.barA=d.querySelector('#snareClick');S.barB=d.querySelector('#snareHp');
   S.txtA=d.querySelector('#snareClickText');S.txtB=d.querySelector('#snareHpText');
  }
  if(S.state==='idle'){S.dom.hidden=true;return}
  S.dom.hidden=false;
  S.dom.style.borderLeftColor=S.state==='crack'?'#c4553a':S.state==='retract'?'#9a8a6a':'#c8843f';
  S.tip.textContent=S.state==='crack'?'地面正在开裂 —— 立刻走开'
   :S.state==='retract'?(S.outcome==='miss'?'落空 · 触手没缠住':'已摆脱 · '+({struggle:'连点挣开',sever:'斩断触手',timeout:'力尽松脱'}[S.outcome]||''))
   :'连点左键挣扎 · 或下劈斩断触手';
  S.barA.style.width=(100*S.clicks/CLICKS)+'%';S.txtA.textContent=S.clicks+' / '+CLICKS;
  S.barB.style.width=(100*S.hp/TOUGH)+'%';S.txtB.textContent=Math.max(0,Math.round(S.hp))+' / '+TOUGH;
 }
 function snareStart(p){
  const S=snare;if(S.state!=='idle'||!S.root||!p)return false;
  S.state='crack';S.timer=CRACK;S.clicks=0;S.hp=TOUGH;S.chop=null;S.outcome='';
  S.x=p.x;S.y=p.y??0;S.z=p.z;
  S.root.position.set(S.x,S.y,S.z);S.root.scale.set(1,1,1);S.hole.scale.setScalar(.5);S.root.visible=true;
  S.coil.visible=false;for(const v of S.vines)v.g.visible=false;
  snarePaint();return true;
 }
 function snareHold(p){
  const S=snare;if(!S.root||!p)return false;
  S.state='hold';S.timer=HOLD;S.clicks=0;S.hp=TOUGH;S.chop=null;S.outcome='';
  S.x=p.x;S.y=p.y??S.y;S.z=p.z;
  S.root.position.set(S.x,S.y,S.z);S.root.scale.set(1,.08,1);S.root.visible=true;
  S.hole.scale.setScalar(1.12);S.coil.visible=true;S.coil.position.set(0,.2,0);
  for(const v of S.vines)v.g.visible=true;
  if(typeof ForestLife!=='undefined'&&ForestLife.grip)ForestLife.grip(S.x,S.z,.5,1,12000);
  snarePaint();
 }
 function snareEnd(outcome){
  const S=snare;S.outcome=outcome;
  if(typeof ForestLife!=='undefined'&&ForestLife.release)ForestLife.release();
  S.state='retract';S.timer=.45;snarePaint();
 }
 function snareClick(){
  const S=snare;if(S.state!=='hold')return false;
  S.clicks=Math.min(CLICKS,S.clicks+1);snarePaint();
  if(S.clicks>=CLICKS)snareEnd('struggle');
  return true;
 }
 function snareDamage(form){return ({claw:9,spear:16,royal:14,axe:19,club:18,hammer:20,sword:12})[form]||12}
 function snareAdvance(time,blade){
  const S=snare;
  if(!S.stamp||time<S.stamp)S.stamp=time;
  const dt=Math.min(.08,Math.max(0,time-S.stamp));S.stamp=time;
  if(S.cool>0)S.cool=Math.max(0,S.cool-dt);
  if(S.state==='idle')return;
  S.t+=dt;S.timer-=dt;
  const p=snareSpot();
  if(S.state==='crack'){
   S.hole.scale.setScalar(.5+.62*Math.min(1,1-Math.max(0,S.timer)/CRACK));
   S.glow.material.opacity=.26+.44*Math.abs(Math.sin(S.t*9));
   if(S.timer<=0){
    const d=p?Math.hypot(p.x-S.x,p.z-S.z):9;
    if(p&&d<1.05&&Math.abs((p.y??S.y)-S.y)<2.4)snareHold(p);else snareEnd('miss');
   }
   return;
  }
  if(S.state==='hold'){
   S.root.scale.set(1,Math.max(.08,Math.min(1,(HOLD-Math.max(0,S.timer))/.28)),1);
   S.glow.material.opacity=.13+.05*Math.sin(S.t*5);
   for(const [i,v] of S.vines.entries()){v.g.rotation.z=.46*Math.sin(S.t*6.2+i*2.1);v.g.rotation.x=.2*Math.sin(S.t*4.6+i*1.7)}
   if(p)S.coil.position.set(Math.max(-.7,Math.min(.7,p.x-S.x)),.2+.035*Math.sin(S.t*7),Math.max(-.7,Math.min(.7,p.z-S.z)));
   S.coil.rotation.z=S.t*2.4;
   if(blade){
    if(S.chop===null)S.chop=blade.chops||0;
    else if((blade.chops||0)>S.chop){S.chop=blade.chops;S.hp=Math.max(0,S.hp-snareDamage(blade.form));snarePaint()}
   }
   if(S.hp<=0){snareEnd('sever');return}
   if(S.clicks>=CLICKS){snareEnd('struggle');return}
   if(S.timer<=0){snareEnd('timeout');return}
   return;
  }
  const k=Math.max(0,S.timer/.45);
  S.root.scale.set(1,Math.max(.04,k),1);S.hole.scale.setScalar(.5+.62*k);S.glow.material.opacity=.42*k*k;
  if(S.timer<=0){S.state='idle';S.root.visible=false;S.coil.visible=false;snarePaint()}
 }
 function snareConsider(f,t,dt){
  const S=snare;
  if(S.state!=='idle')return;
  if(!f.alive||!f.alert||S.cool>0){S.near=0;return}
  const p=snareSpot();if(!p){S.near=0;return}
  const d=Math.hypot(p.x-f.x,p.z-f.z);
  if(d>6.4){S.near=0;return}
  S.near+=dt;
  if(S.near<1.6)return;
  S.near=0;snareScene(f.m.parent);
  if(snareStart(p)){S.owner=f.id;S.cool=HOLD+3.5}
 }
 window.addEventListener('mousedown',e=>{
  if(e.button!==0||snare.state!=='hold')return;
  if(!(document.pointerLockElement||(e.target&&e.target.id==='world')))return;
  snareClick();
});
 // 距离降频：60 米外骨骼每 4 帧算一次，120 米外只让 game.js 挪位置、这里不动骨骼
 const lod={near:60,far:120,stride:4,stats:{full:0,quarter:0,pos:0,skipped:0}};
 function lodFor(f){
  const c=(typeof ForestLife!=='undefined'&&ForestLife.cam)?ForestLife.cam():null;
  if(!c)return 'full';
  const d=Math.hypot(f.x-c.x,f.z-c.z);
  return d>lod.far?'pos':d>lod.near?'quarter':'full';
 }
 function lodInfo(){return {near:lod.near,far:lod.far,stride:lod.stride,stats:{...lod.stats}}}
 function pose(f,t,dt,wind,cut){
  // 缚根判定关系玩家会不会被缠住，不能跟着距离降频一起省掉
  if(f.role==='burrow')snareConsider(f,t,dt);
  const mode=lodFor(f);f.lod=mode;
  if(mode!=='full'){
   if(mode==='pos'){lod.stats.pos++;lod.stats.skipped++;return}
   f.lodTick=(f.lodTick||0)+1;
   if(f.lodTick%lod.stride){lod.stats.skipped++;return}
   lod.stats.quarter++;
  }else lod.stats.full++;

  const {body,head,jaw,tail,legs,wings,bird}=f.m.userData;
  const strike=f.phase==='strike',motion=strike?Math.sin(Math.PI*cut):0;
  const low=f.kind==='low',dig=f.kind==='burrow',crush=f.kind==='crush';
  f.gait=(f.gait||0)+dt*(3+f.walk*2.05);
  const gait=f.gait,run=Math.min(1,f.walk*.27),rest=f.rest?1:0;
  const crouch=low?.56:dig?.7:.20;
  body.position.y=1+.073*Math.sin(gait*2)*run+.028*Math.sin(t*3+f.ox)-rest*.37-(strike?crouch*motion:wind*crouch);
  if(dig&&wind)body.position.y-=1.34*Math.pow(wind,1.45);
  body.rotation.x=f.snack?.32+.11*Math.cos(t*4):rest?.22:crush?-.62*wind+.54*motion:.09*wind-.12*motion;
  body.rotation.z=f.phase==='stun'?.33:Math.sin(gait)*.045*run;
  body.rotation.y=low?(strike?-1.25+cut*2.5:-1.25*wind):0;
  head.rotation.x=f.snack?.49+.16*Math.sin(t*4):rest?.39:low?.12:motion*.15-wind*.2;
  head.position.z=.72+motion*(crush?.53:.32)-wind*.11;
  head.rotation.y=f.alert?0:.19*Math.sin(t*1.36+f.oz);
  jaw.rotation.x=(f.snack?.19+.16*Math.sin(t*6):wind*.6+motion*.3);
  tail.rotation.y=.36*Math.sin(t*3+f.oz)+run*.23*Math.sin(gait);
  legs.forEach((leg,i)=>{const phase=gait+((i===0||i===3)?0:Math.PI);
   leg.rotation.x=rest?1.19:Math.sin(phase)*run*.69+motion*.27;leg.position.y=-.23+Math.max(0,Math.cos(phase))*.135*run});
  if(f.m.userData.zones.paw)for(const i of [1,3]){
   const leg=legs[i],swipe=f.kind==='swipe'&&i===(f.turn%2?1:3);
   leg.rotation.y=0;leg.rotation.z=0;
   if(swipe||f.kind==='pounce'){
    const extend=strike?Math.sin(Math.PI*(.18+cut*.82)):wind*.56;
    leg.rotation.x-=extend*1.53;
    if(swipe)leg.rotation.y=(i===1?-1:1)*(strike?1.04-1.95*cut:wind*1.04);
   }
  }
  wings.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(.2+Math.sin(t*(bird?6:3))*.28+wind*.83));
  f.height=(body.position.y+(bird?1.05:.70))*f.m.scale.y;f.radius=(bird?.46:.6)*f.m.scale.x;
 }
 function zonesFor(f){
  const z=f.m.userData.zones;
  switch(f.kind){
   case 'shot':case 'volley':return [];
   case 'swipe':return [z.paw[f.turn%2?0:1]];
   case 'pounce':return z.paw||z.fang;
   case 'bite':return z.fang;
   case 'low':case 'burrow':return z.tusks||z.head;
   case 'thrust':return z.horn||z.head;
   default:return z.horn||z.tusks?[...z.head,...(z.horn||z.tusks)]:z.head;
  }
 }
 function contact(f,P){
  const stroke=f.stroke;if(stroke.hit)return false;
  f.m.updateWorldMatrix(true,true);
  const axis=new T.Line3(new T.Vector3(P.x,P.y+.32,P.z),new T.Vector3(P.x,P.y+2.31,P.z));
  const p=new T.Vector3(),q=new T.Vector3(),test=new T.Vector3(),near=new T.Vector3(),segment=new T.Line3(p,q);
  const prior=stroke.trace;stroke.trace=[];
  for(const [i,zone] of zonesFor(f).entries()){
   const a=zone.from.clone().applyMatrix4(zone.bone.matrixWorld),b=zone.to.clone().applyMatrix4(zone.bone.matrixWorld);
   const prev=prior?.[i]||[a,b];stroke.trace.push([a,b]);
   const n=Math.max(1,Math.ceil(Math.max(prev[0].distanceTo(a),prev[1].distanceTo(b))/.12));
   const radius=.34+zone.r*f.m.scale.x;
   for(let j=0;j<=n;j++){
    p.lerpVectors(prev[0],a,j/n);q.lerpVectors(prev[1],b,j/n);
    for(let k=0;k<=9;k++){
     segment.at(k/9,test);axis.closestPointToPoint(test,true,near);
     if(test.distanceToSquared(near)<radius*radius){stroke.hit=true;stroke.point=test.clone();return true}
    }
   }
  }return false;
 }
 function attack(f){const options=kinds[f.role].slice(4);return options[(f.turn-1)%options.length]}
 function watch(blade){snareAdvance(blade.time,blade)}
 return {kinds,build,pose,contact,attack,watch,lodInfo,
  snare:{attach:s=>snareScene(s),start:p=>snareStart(p),hold:p=>snareHold(p),click:()=>snareClick(),
   advance:(time,blade)=>snareAdvance(time,blade),state:()=>snare.state,outcome:()=>snare.outcome,info:()=>snare}};
})();
