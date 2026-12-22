'use strict';
(() => {
 const $=id=>document.getElementById(id), W=FogWorld,T=THREE, canvas=$('world');
 let renderer;
 try {renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});}
 catch(e){$('start').disabled=true;$('start').textContent='当前浏览器无法开启 3D';$('cover').querySelector('small').textContent='请用开启了图形加速的 Edge 或 Chrome 打开。';return}
 renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.outputColorSpace=T.SRGBColorSpace;
 // 后处理默认开启；万一某台机器驱动不接受，可以在地址后面加 ?nopost 退回直接渲染
 const post=!location.search.includes('nopost')&&typeof PostFX!=='undefined'?PostFX.create(renderer,T):null;
 if(post){renderer.toneMapping=T.NoToneMapping;window.__post=post}
 else {renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;}
 const scene=new T.Scene();scene.background=new T.Color(0xb9ced0);scene.fog=new T.FogExp2(0xb3c6c6,.0054);
 const weatherClock={value:0}, cloudCover={value:.25};
 FrameBudget.windClock(weatherClock);
 const data=new Uint8Array(128*128);let skySeed=91423;
 for(let i=0;i<data.length;i++){skySeed=(Math.imul(skySeed,1664525)+1013904223)>>>0;data[i]=skySeed>>>24}
 const noise=new T.DataTexture(data,128,128,T.RedFormat);noise.wrapS=noise.wrapT=T.RepeatWrapping;noise.magFilter=noise.minFilter=T.LinearFilter;noise.needsUpdate=true;
 const sky=new T.Mesh(new T.SphereGeometry(485,32,16),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 uniforms:{noiseMap:{value:noise},clock:weatherClock,cover:cloudCover},
 vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 ray;uniform sampler2D noiseMap;uniform float clock,cover;
 float cloud(vec2 q){return texture2D(noiseMap,q).r*.51+texture2D(noiseMap,q*2.07+.34).r*.26+texture2D(noiseMap,q*4.13+.6).r*.15+texture2D(noiseMap,q*8.3+.16).r*.08;}
 void main(){
  vec3 n=normalize(ray),s=normalize(vec3(-.72,.60,-.62));
  float y=max(.0,n.y),sun=max(dot(n,s),0.);
  vec3 horizon=mix(vec3(.94,.89,.79),vec3(.64,.82,.90),cover);
  vec3 col=mix(horizon,mix(vec3(.12,.51,.79),vec3(.22,.49,.68),cover),smoothstep(.0,.48,y));
  col+=vec3(.33,.215,.09)*pow(sun,12.)+vec3(.75,.61,.33)*smoothstep(.9989,.99965,sun);
  vec2 uv=n.xz/(y+.22)*.023+vec2(clock*.00024,clock*.00008);
  float f=cloud(uv),d=smoothstep(.53-cover*.135,.69-cover*.14,f)*smoothstep(.012,.23,y);
  float shadow=cloud(uv+s.xz*.0048);
  vec3 clouds=mix(vec3(.67,.76,.85),vec3(1.,.959,.843),smoothstep(-.11,.11,f-shadow+.015));
  col=mix(col,clouds,d*.93);gl_FragColor=vec4(col,1.);}`
 }));scene.add(sky);
 // 出生点、相机远平面、地图边界都走这一份配置，扩图时只改这里
 const CONFIG={spawn:{x:0,y:0,z:5},cameraFar:610,boundary:W.MAP};
 const cam=new T.PerspectiveCamera(57,1,.15,CONFIG.cameraFar);
 scene.add(new T.HemisphereLight(0xf1f7ff,0x8dadab,1.18));
 const light=new T.DirectionalLight(0xffeace,2.9);light.position.set(-95,102,-83);light.target.position.set(0,0,0);scene.add(light,light.target);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;light.castShadow=true;
 // 阴影贴图 1024，定向光正交范围 ±60 米，只在玩家周围投影；远处的影子不渲染，省 GPU 与 shadow pass
 const SHADOW_SPAN=60,SHADOW_DIR=new T.Vector3(-95,102,-83).normalize();
 light.shadow.mapSize.set(1024,1024);Object.assign(light.shadow.camera,{left:-SHADOW_SPAN,right:SHADOW_SPAN,top:SHADOW_SPAN,bottom:-SHADOW_SPAN,near:1,far:340});
 light.shadow.camera.updateProjectionMatrix();light.shadow.bias=-.0011;light.shadow.normalBias=.055;
 light.shadow.autoUpdate=false;light.shadow.needsUpdate=true;
 const shadowFocus=new T.Vector3(1e9,0,0);
 function followShadow(x,z){
  if(Math.hypot(x-shadowFocus.x,z-shadowFocus.z)<5)return;
  shadowFocus.set(x,0,z);
  light.target.position.set(x,0,z);
  light.position.set(x+SHADOW_DIR.x*150,SHADOW_DIR.y*150,z+SHADOW_DIR.z*150);
  light.target.updateMatrixWorld();light.updateMatrixWorld();light.shadow.needsUpdate=true;
 }
 const clockWater=W.build(scene,noise);const land=Wilds.plantLand(scene,W);
 // 画质开关：流畅=贴地软阴影(树脚下那块光影)+关后处理+1倍像素；精细=实时阴影贴图+后处理+2倍像素
 function applyQuality(){
  const fast=state.quality==='fast';
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,fast?Math.min(1,Math.sqrt(1350000/(innerWidth*innerHeight))):2));
  renderer.toneMapping=fast?T.ACESFilmicToneMapping:T.NoToneMapping;
  renderer.toneMappingExposure=fast?.95:1;
  renderer.shadowMap.enabled=!fast;light.castShadow=!fast;
  if(land.blobs)land.blobs.visible=fast;
  // 流畅档：抹掉金属反光和随视角移动的高光，盾上的浮雕图案就不会再一闪一闪，也省 GPU
  for(const sc of [scene,hands])sc.traverse(o=>{
   const ms=o.material;if(!ms)return;
   for(const m of (Array.isArray(ms)?ms:[ms])){
    if(m.metalness===undefined)continue;
    m.metalness=fast?0:.04;m.roughness=fast?1:.8;m.envMapIntensity=fast?0:1;m.needsUpdate=true
   }
  });
  rim.intensity=fast?1.0:2.2;
  scene.traverse(o=>{const ms=o.material;if(!ms)return;for(const m of (Array.isArray(ms)?ms:[ms]))m.needsUpdate=true});
 }
 function setQuality(q){state.quality=q==='fast'?'fast':'high';applyQuality();try{persist()}catch{}
  note(state.quality==='fast'?ipadTxt('画质：流畅 · 贴地光影，关掉后处理（想改按 Esc → 画质）','Graphics: Fast — no shadows, no post-processing (change: Esc → Graphics)'):ipadTxt('画质：精细 · 实时阴影 + 光晕（想改按 Esc → 画质）','Graphics: High — real-time shadows + bloom (change: Esc → Graphics)'),3.2);
  }
/* ── 画质：首次开局先问一次，之后随时在 Esc 菜单里改 ───────────── */
function qualityAsked(){try{return localStorage.getItem('fogbell-quality-asked')==='1'}catch{return true}}
function markQualityAsked(){try{localStorage.setItem('fogbell-quality-asked','1')}catch{}}
function gpuName(raw){
 const s=(raw||'').replace(/^ANGLE\s*\(/i,'').replace(/\)\s*$/,'');
 if(/Basic Render|SwiftShader|Software|llvmpipe/i.test(s))return ipadTxt('Microsoft 基础渲染器（可能没装显卡驱动）','Microsoft basic renderer (GPU driver missing?)');
 const parts=s.split(',').map(x=>x.trim()).filter(Boolean);
 let core=(parts[1]||parts[0]||s).replace(/\s*(Direct3D\d*.*|OpenGL.*|vs_\d.*|ps_\d.*)$/i,'').replace(/\s*\(0x[0-9a-f]+\)$/i,'').trim();
 if(!core)core=s;
 return core.length>40?core.slice(0,40)+'…':core;
}
function gpuHint(){
 try{
  const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
  const raw=((ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'')+'').replace(/\s+/g,' ').trim();
  const weak=/SwiftShader|Software|Basic Render|llvmpipe|Mali|Adreno|PowerVR/i.test(raw)||/Intel\(R\)[^,]*(UHD|HD Graphics|Graphics)/i.test(raw)||/Radeon\(TM\) Graphics|Radeon Graphics/i.test(raw);
  const mem=+navigator.deviceMemory||8;
  return{name:gpuName(raw),weak:weak||mem<4};
 }catch(e){return{name:'',weak:false}}
}let qualityNext=null;
function qualityPanel(){
 const g=gpuHint(),rec=g.weak?'fast':'high';
 const tip=g.weak
  ?ipadTxt('检测到 '+(g.name||'集成显卡')+'，建议先选「流畅」，卡的话再往上试。','Detected '+(g.name||'integrated graphics')+' — start with Fast; you can always go higher later.')
  :ipadTxt('检测到 '+(g.name||'独立显卡')+'，可以直接用「精细」。','Detected '+(g.name||'a dedicated GPU')+' — you can run High.');
 panel(ipadTxt('画质','Graphics'),ipadTxt('选一个画质','Choose a graphics preset'),
  ipadTxt('精细 = 实时阴影 + 光晕 + 2 倍像素，最好看，但很吃显卡。\n流畅 = 关掉阴影和后处理，帧率高一截，老电脑和集成显卡用这个。\n\n'+tip+'\n\n选过之后随时能改：按 Esc（或屏幕上的「菜单」键）→ 画质。',
         'High = real-time shadows + bloom + 2x pixels: the best look, the heaviest load.\nFast = shadows and post-processing off: much higher frame rate — pick this on older PCs and integrated graphics.\n\n'+tip+'\n\nYou can change it any time: press Esc (or the on-screen Menu button) to Graphics.'),
  [[ipadTxt('精细 · 高画质','High · best look')+(rec==='high'?ipadTxt('　（推荐）',' (recommended)'):''),()=>pickQuality('high')],
   [ipadTxt('流畅 · 高帧率','Fast · high FPS')+(rec==='fast'?ipadTxt('　（推荐）',' (recommended)'):''),()=>pickQuality('fast')]]);
}
function pickQuality(q){
 setQuality(q);markQualityAsked();
 paused=false;modal='';$('panel').hidden=true;document.body.style.cursor='none';
 const next=qualityNext;qualityNext=null;
 if(next){next();
  note(state.quality==='fast'?ipadTxt('画质：流畅 · 以后想改就按 Esc → 画质','Graphics: Fast — to change it later press Esc to Graphics'):ipadTxt('画质：精细 · 以后想改就按 Esc → 画质','Graphics: High — to change it later press Esc to Graphics'),3.8);
 } else pauseMenu();
}
window.setQuality=setQuality;
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),angle=(x,z)=>Math.atan2(x,z);
 function face(a,b){return angle(b.x-a.x,b.z-a.z)}
 function diff(a,b){return Math.atan2(Math.sin(a-b),Math.cos(a-b))}
 const shadeCanvas=document.createElement('canvas');shadeCanvas.width=96;shadeCanvas.height=144;
 const brush=shadeCanvas.getContext('2d');brush.filter='blur(3px)';
 for(const [x,y,rx,ry] of [[47,107,18,7],[40,91,7,17],[52,91,7,17],[49,69,17,22],[50,45,11,12],[31,75,6,12],[65,73,6,13]]){
  brush.fillStyle='rgba(38,45,44,.65)';brush.beginPath();brush.ellipse(x,y,rx,ry,-.08,0,Math.PI*2);brush.fill()
 }
 const shadeTexture=new T.CanvasTexture(shadeCanvas);shadeTexture.colorSpace=T.SRGBColorSpace;
 function shadow(r){const m=new T.Mesh(new T.PlaneGeometry(r*2.95,r*4.4),new T.MeshBasicMaterial({map:shadeTexture,transparent:true,opacity:.64,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-3}));
  m.geometry.translate(0,r*1.12,0);m.rotation.order='YXZ';m.rotation.set(-Math.PI/2,-2.36,0,'YXZ');scene.add(m);return m}
 function label(txt,col='#ffe3a0'){txt=window.fogbellText?.(txt)??txt;const c=document.createElement('canvas');c.width=384;c.height=78;const a=c.getContext('2d');a.font='bold 35px "Microsoft YaHei", sans-serif';a.textAlign='center';a.lineWidth=7;a.strokeStyle='#1a353b';a.strokeText(txt,192,49,374);a.fillStyle=col;a.fillText(txt,192,49,374);
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const sp=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));sp.scale.set(5.2,1.06,1);return sp}
 function object(x,z,name,type){const o={x,z,name,type};o.y=W.ground(x,z);o.g=new T.Group();o.g.position.set(x,o.y,z);o.g.userData.interactive=1;scene.add(o.g);return o}
 const elder=object(0,-2,'守钟人 · 阿岚','elder'),smith=object(8,4,'铸剑师 · 岩叔','smith'),camp=object(-4,6,'港口营火','camp');
 // 看得见的都要挡住人：营火有碰撞体；两位 NPC 的碰撞在下方 NPC 批量登记处统一给半径，避免重复
 W.solid(camp.x,camp.z,camp.y-.2,camp.y+1.5,1.0,1.0,0,true);
 for(const [o,c] of [[elder,0x587f80],[smith,0x986245]]){const m=W.actor(c,false,false,o.type);o.figure=m;m.rotation.y=o===smith?-.9:.3;o.g.add(m);const tag=label(o.name);tag.position.y=3.55;o.g.add(tag);const sh=shadow(.8);sh.position.set(o.x,o.y+.03,o.z)}
 W.part(smith.g,'cyl',0x785b45,1,.33,.9,.58,.66,.58);W.part(smith.g,'taper',0x54616a,1,.81,.9,.4,.39,.34);
 W.part(smith.g,'box',0x70818a,1,1.08,.9,1.12,.215,.64);W.part(smith.g,'gem',0x8c9898,1.60,1.08,.90,.35,.12,.22);
 const flame=new T.Group();camp.g.add(flame);
 for(let i=0;i<10;i++){const a=i*Math.PI/5;W.part(camp.g,'gem',i%2?0x86867c:0x777a73,.86*Math.cos(a),.14,.86*Math.sin(a),.32,.21,.27,.08,a)}
 for(let i=0;i<4;i++){const a=.45+i*.78;W.part(camp.g,'cyl',0x604637,.22*Math.cos(a),.19,.22*Math.sin(a),.14,1.32,.14,Math.PI/2,a,.20)}
 for(let i=0;i<7;i++){const a=i*2.39,r=i*.046;W.part(flame,'oval',i%3===0?0xffd17b:i%3===1?0xff9440:0xed6b31,r*Math.sin(a),.51+i*.05,r*Math.cos(a),.23-i*.012,.43+i*.027,.19,0,a,.13*Math.sin(a))}
 W.part(camp.g,'taper',0x393e42,0,1.18,0,.43,.38,.43);
 for(let i=0;i<3;i++){const a=i*2.094;W.part(camp.g,'cyl',0x735641,.43*Math.cos(a),1.17,.43*Math.sin(a),.056,2.31,.056,-.38*Math.sin(a),0,.38*Math.cos(a))}
 W.part(camp.g,'cyl',0x4d4c43,0,1.74,0,.032,.70,.032);
 const bells=[object(-55,-35,'长松古钟','bell'),object(48,-37,'赤砂古钟','bell')];
 // 古钟原来只有交互点、没有可见模型（桌上只能看到提示却看不见钟）；这里补上钟架、钟体和浮字。
 for(const b of bells){
  const g=b.g;
  W.part(g,'cyl',0x6b5a3f,-1.55,1.9,0,.17,3.8,.17);
  W.part(g,'cyl',0x6b5a3f,1.55,1.9,0,.17,3.8,.17);
  W.part(g,'cyl',0x7d6a49,0,3.78,0,.15,3.4,.15,0,0,Math.PI/2);
  W.part(g,'taper',0x9c8547,0,2.6,0,1.9,2.3,1.9);
  W.part(g,'cyl',0xa98f4d,0,1.46,0,2.06,.2,2.06);
  W.part(g,'gem',0x40341d,0,1.3,0,.5,.5,.5);
  W.part(g,'cyl',0x8a7648,0,3.6,0,.34,.46,.34);
  W.part(g,'oval',0xf2c877,0,0.06,0,2.3,.1,2.3);
  const tag=label(b.name);tag.position.y=5.0;g.add(tag);
 }
 const gate=object(0,-71,'王城石印','gate');W.part(gate.g,'cyl',0x8a795e,0,.2,0,1.5,.4,1.5);const gateStone=W.part(gate.g,'gem',0xac715e,0,1.2,0,.62,1.45,.62);
 const chests=[[-48,38,'沉灯岬遗藏'],[-66,-27,'松林行囊'],[61,-27,'矿工宝箱'],[16,15,'旧货箱']].map(([x,z,n],i)=>{const o=object(x,z,n,'chest');o.index=i;W.part(o.g,'box',0x835a39,0,.48,0,1.6,.94,1.12);for(const x of [-.55,.55])W.part(o.g,'box',0xd6aa5f,x,.5,0,.14,1.01,1.18);return o});
 const arenaStone=object(23,56,'演武铜锣 · 开始试炼','arena');W.part(arenaStone.g,'cyl',0xa78a57,0,1.05,0,1.12,.22,1.12,Math.PI/2);W.part(arenaStone.g,'cyl',0x5c503c,0,.70,0,.18,1.4,.18);const gongTag=label('断潮试炼 · 铜锣');gongTag.position.y=2.95;arenaStone.g.add(gongTag);
 const interactives=[arenaStone,elder,smith,camp,...bells,gate,...chests];
 // 钟、城门石印、箱子、铜锣也都给一块碰撞体
 for(const o of [...bells,gate,arenaStone]){const r=o===gate?1.6:o===arenaStone?.95:.95;W.solid(o.x,o.z,o.y-.6,o.y+2.4,r,r,0,true)}
 for(const o of chests)W.solid(o.x,o.z,o.y-.4,o.y+1.15,.85,.6,o.g.rotation.y||0);
 // 演武场三级踏步（world.js:492 短构件 h<1.2 未进 occ，本窗逐级登记；十四节普查 v2）
 for(const s of [-1,1]){
  for(let k=0;k<3;k++){
   const x=23+s*(5.1+k*1.63),z=102.6,g=W.ground(x,z),h=.36+k*.18;
   W.solid(x,z,g-.1,g+h,.74,2.0,0);
  }
 }
 const player=W.actor(0x267e78,false,false,'warden',true);scene.add(player);const pShadow=shadow(.77);
 const torso=player.userData.body.children.find(c=>c.isMesh)||null;
 const sweep=Wilds.bladeTrail(scene);
 const updateWings=Frontier.glider(player,W);
 const slots='fogbell-adventure-v1';
 const fresh=()=>({version:1,quest:0,bells:[false,false],opened:[],defeated:[],coins:12,blade:1,armor:0,flasks:2,hp:100,x:CONFIG.spawn.x,z:CONFIG.spawn.z,won:false});
 let saveFault=false,resetting=false;
 function restartAdventure(){
  resetting=true;
  try{localStorage.removeItem(slots)}
  catch{resetting=false;note('清除存档失败，请检查浏览器存储权限');return}
  location.reload();
 }
 function readSave(){try{let s=JSON.parse(localStorage.getItem(slots));if(!s||s.version!==1||!Array.isArray(s.bells)||!Array.isArray(s.defeated)||!Array.isArray(s.opened))return null;return Object.assign(fresh(),s)}catch{return null}}
 let previous=readSave(),state=previous||fresh();state.bag=FieldGuide.readBag(state);
 if(typeof state.firstPerson!=='boolean')state.firstPerson=true;
 if(state.quality!=='fast'&&state.quality!=='high')state.quality='high';
 let eyePitch=-.18;
 const viewKey=['KeyV','KeyC','KeyX','KeyJ','KeyN','KeyU'].find(k=>!state.bag.keys.includes(k));
 $('viewKey').textContent=viewKey.slice(3);
 const hands=new T.Scene(),lens=new T.PerspectiveCamera(64,1,.02,8),grip=new T.Group(),guardRig=new T.Group(),offRig=new T.Group();
 hands.add(grip,guardRig,offRig,new T.HemisphereLight(0xfff7db,0x778ba9,1.7));
 W.part(offRig,'oval',0x603c2c,0,0,0,.126,.124,.15);
 W.part(offRig,'cyl',0xd4a763,.006,.016,.112,.146,.046,.146,1.83);
 W.part(offRig,'taper',0x335663,.010,-.004,.30,.143,.44,.143,1.83);
 const rim=new T.DirectionalLight(0xffe6bd,2.2);rim.position.set(-3,5,2);hands.add(rim);
 // 陨星就绪时武器上燃的火
 const ember=new T.Group();
 // 刀身上一层柔光，再叠几簇跳动的火舌
 const sheath=new T.Mesh(new T.ConeGeometry(.10,1.02,10,1,true),new T.MeshBasicMaterial({color:0xff6a18,transparent:true,opacity:.52,depthWrite:false,side:T.DoubleSide}));
 sheath.position.set(0,0,-.86);sheath.rotation.x=-Math.PI/2;ember.add(sheath);
 for(let i=0;i<7;i++){
  const side=i%2?1:-1;
  const f=new T.Mesh(new T.ConeGeometry(.055,.26,6),new T.MeshBasicMaterial({color:i%3===0?0xffb02e:i%3===1?0xf2601a:0xc9330a,transparent:true,opacity:.6,depthWrite:false}));
  f.position.set(side*.055,0,-.42-i*.10);f.rotation.set(-Math.PI/2,0,side*.16);ember.add(f)
 }
 ember.visible=false;
 let drawn='',guardId='';
 function drawHands(){
  if(!state.firstPerson||mode!=='play'||front.climbing()||P.glide)return;
  const id=state.bag.weapon,shield=field.shield()?.id||'',bow=FieldGuide.weapons[id].form==='bow';
  if(id!==drawn){
   drawn=id;grip.clear();const weapon=W.equipment(id);
   weapon.rotation.y=Math.PI;grip.add(weapon);
   W.part(grip,'oval',0x603c2c,0,-.022,.01,.133,.131,.16);
   W.part(grip,'taper',0x335663,.038,-.078,.24,.145,.48,.145,1.91);
   W.part(grip,'cyl',0xd4a763,.017,-.054,.145,.148,.048,.148,1.91);
  }
  if(shield!==guardId){guardId=shield;guardRig.clear();
   if(shield){guardRig.add(W.equipment(shield,true));
    // 内面（朝自己）：加一层深色木胎和一条横握把，别只剩一块空盘子
    W.part(guardRig,'disc',0x8a6b45,0,0,-.072,.43*.80,.03,.43*.80,Math.PI/2);
    W.part(guardRig,'box',0x6b4d33,0,-.02,-.105,.30,.062,.055);
    const hand=new T.Group();hand.position.set(-.03,-.09,-.150);hand.rotation.set(.05,-.22,1.12);
    W.part(hand,'oval',0x603c2c,0,0,0,.064,.063,.075);
    W.part(hand,'cyl',0xd4a763,.003,.008,.056,.070,.022,.070,1.83);
    W.part(hand,'taper',0x335663,.005,-.003,.146,.069,.210,.069,1.83);
    guardRig.add(hand)}}
  const swing=P.swing>0?Math.sin(Math.PI*(1-P.swing/P.swingMax)):0;
  const stroke=P.plunge?Math.sin(Math.min(1,P.diveTime*4)*Math.PI):swing;
  const bob=Math.sin(P.gait||0)*(P.pace||0)*.012,raised=P.guard>0;
  grip.position.set((bow?.30:.46)-stroke*.46,-.34+bob+.085*stroke,-.70-.12*stroke);
  grip.rotation.set(bow?0:.85-.57*stroke+(P.charging?.18:0),.16+.61*stroke,bow?-.18:.27+stroke*.52);
  grip.scale.setScalar(bow?.36:.43);
  // 划刀中：剑直接指向光标（屏幕空间），剑尖按武器的攻速追光标，追不上的那截就是画面上的刀光
  if(!bow&&swipe&&swipe.on){
   const hx=swipe.head[0],hy=swipe.head[1];
   const aim=new T.Vector3(hx*1.0,.40+hy*.80,-.46).normalize();
   grip.quaternion.setFromUnitVectors(new T.Vector3(0,0,-1),aim);
   grip.position.set(.34+hx*.10,-.24+hy*.10,-.72);
   grip.scale.setScalar(.34);
  }else grip.scale.setScalar(bow?.36:.40);
  guardRig.visible=!bow&&!!shield;
  // 武器燃火：陨星就绪期间一直烧，刀身位置跟着走
  if(ember.parent!==grip)grip.add(ember);
  const emberOn=!!(field&&field.meteorArmed&&field.meteorArmed());
  ember.visible=emberOn;
  if(emberOn)for(let i=0;i<ember.children.length;i++){
   const f=ember.children[i],k=.72+.46*Math.abs(Math.sin(t*11+i*1.6));
   f.scale.set(k,k+.25*Math.sin(t*7+i),k);f.material.opacity=.35+.45*Math.abs(Math.sin(t*9+i*1.1))
  }
  // 盾面朝外（内侧朝自己），举起时贴到画面左侧外沿，不挡准星
  guardRig.position.set(raised?-.40:-.50,raised?-.15:-.38+bob,raised?-.64:-.62);
  guardRig.scale.setScalar(raised?.42:.42);guardRig.rotation.set(raised?.10:.26,Math.PI+(raised?.12:.30),P.parry>0?.35:0);
  offRig.visible=!bow&&!guardRig.visible;
  offRig.position.set(-.42,-.38+bob,-.58);
  offRig.rotation.set(.42,-.36,-.20);
  offRig.scale.setScalar(.44);
  if(lens.aspect!==cam.aspect){lens.aspect=cam.aspect;lens.updateProjectionMatrix()}
  renderer.autoClear=false;renderer.clearDepth();renderer.render(hands,lens);renderer.autoClear=true;
 }
 function switchView(){
  state.firstPerson=!state.firstPerson;
  eyePitch=P.aiming?P.aimPitch:-.18;
  if(!state.firstPerson)cam.position.set(P.x,P.y+1.7,P.z);
  cameraTick(1);hud();persist();note(state.firstPerson?'第一人称':'第三人称',1);
 }
 const P={x:state.x,y:0,z:state.z,dir:Math.PI,hp:state.hp,st:100,vy:0,vx:0,vz:0,mvx:0,mvz:0,cool:0,guard:0,parry:0,inv:0,evade:0,chain:0,chainEnd:0,swing:0,charge:0,charging:false,plunge:false,glide:false,riposte:0,slow:0,hurt:0};
 if(!Number.isFinite(P.x)||W.ground(P.x,P.z)<-4){P.x=0;P.z=5}P.y=W.ground(P.x,P.z);
 let mode='title',paused=false,t=0,camYaw=0,camPitch=.265,camRange=9.15,noticeTime=0,lastSave=0,audioCtx,modal='',audioOn=true;
 const keys=new Set(),foes=[],particles=[],arrows=[];
 let heldGuard=false,locked=null,bufferUntil=-1,hitPause=0,screenKick=0,arenaRound=0,roundDelay=0,trialActive=false,trialReturn=null;
 const parryWindow=.34;
 function persist(){if(resetting)return;if(!trialReturn&&P.hp>0&&grounded()){state.x=P.x;state.z=P.z;state.hp=P.hp}
  const saved=trialReturn?{...state,x:trialReturn.x,z:trialReturn.z,hp:trialReturn.hp,flasks:trialReturn.flasks}:state;
  try{localStorage.setItem(slots,JSON.stringify(saved));saveFault=false}catch{if(!saveFault){saveFault=true;note('当前浏览器无法保存进度')}}}
 function grounded(){return W.ground(P.x,P.z)>-6&&P.y<=StoneDens.floor(P,P.y,W.ground(P.x,P.z))+.08&&P.vy<=0}
 function note(s,seconds=2.4){$('notice').textContent=s;noticeTime=seconds}
 function sound(freq,duration=.12,kind='sine',volume=.035){if(!audioOn||!audioCtx)return;
  try{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),n=audioCtx.currentTime;o.type=kind;o.frequency.setValueAtTime(freq,n);o.frequency.exponentialRampToValueAtTime(Math.max(45,freq*.7),n+duration);g.gain.setValueAtTime(volume,n);g.gain.exponentialRampToValueAtTime(.0001,n+duration);o.connect(g);g.connect(audioCtx.destination);o.start(n);o.stop(n+duration)}catch{}}
 function chime(){for(const [i,f] of [392,494,587,784].entries())setTimeout(()=>sound(f,.65,'sine',.04),i*95)}
 function spark(x,y,z,c,n=8){for(let i=0;i<n;i++){const m=new T.Mesh(W.partGeometry||(W.partGeometry=new T.OctahedronGeometry(.095)),W.mat(c));m.position.set(x,y,z);scene.add(m);particles.push({m,x:(Math.random()-.5)*6,z:(Math.random()-.5)*6,y:1+Math.random()*4,life:.24+Math.random()*.23})}}
 function ring(x,y,z,c,r=1){const m=new T.Mesh(new T.RingGeometry(.83,1,36),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.85,side:T.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,y+.065,z);scene.add(m);particles.push({m,life:.36,ring:r,initial:.36})}
 const styles={
  pig:{name:'苔鼻猪兵',color:0x8c754a,hp:32,speed:2.45,reach:2.7,wind:1.03,damage:10},
  fox:{name:'赤耳刃狐',color:0x955735,hp:49,speed:7.95,reach:3.05,wind:.48,damage:15},
  duelist:{name:'游刃客',color:0x875349,hp:70,speed:6.8,reach:3.25,wind:.58,damage:17},
  warden:{name:'铜盾卫',color:0x446e71,hp:94,speed:3.3,reach:3.35,wind:.78,damage:20},
  spear:{name:'长枪哨',color:0x8d743e,hp:77,speed:3.7,reach:5.45,wind:.87,damage:23},
  archer:{name:'灰羽弓手',color:0x5b7951,hp:54,speed:3.3,reach:17,wind:1.03,damage:16},
  brute:{name:'重铠破阵者',color:0x855039,hp:133,speed:3.15,reach:4.4,wind:1.12,damage:30},
  burrow:{name:'断牙穴卫',color:0x796451,hp:65,speed:4.4,reach:2.2,wind:.67,damage:17},
  wolf:{name:'霜脊狼',color:0x647381,hp:49,speed:8.65,reach:2.05,wind:.32,damage:12},
  leaper:{name:'岩跃斥候',color:0x947541,hp:55,speed:7.6,reach:2.8,wind:.65,damage:16},
  king:{name:'雾冠狻猊',color:0x793e55,hp:330,speed:4.15,reach:5.3,wind:.79,damage:28}
 };
 for(const [role,definition] of Object.entries(Beasts.kinds))styles[role].name=definition[0];
 const spawns=[['pine1',-52,-23,0,'duelist'],['pine2',-60,-30,0,'spear'],['sand1',44,-27,1,'archer'],['sand2',53,-32,1,'warden'],['mist',-46,34,2,'brute'],['king',1,-83,3,'king'],
  ['court1',17,73,4,'duelist'],['court2',32,79,4,'warden'],['court3',11,86,4,'spear'],['court4',40,86,4,'archer'],['court5',29,92,4,'brute']];
 const wildPacks=[[19,23,'pig'],[-24,-12,'pig'],[-28,-14,'pig'],[34,19,'fox'],[-78,20,'pig'],[-85,23,'pig'],[-110,47,'fox'],[-138,63,'archer'],[-190,33,'brute'],[87,6,'pig'],[94,4,'pig'],[112,20,'spear'],[138,26,'fox'],[178,69,'warden'],[52,-112,'pig'],[73,-118,'archer'],[100,-136,'fox'],[-90,-88,'brute'],[-107,-78,'warden'],[137,-79,'spear'],[-114,141,'pig'],[111,129,'archer']];
 wildPacks.push([286,-27,'leaper'],[280,-19,'leaper'],[-243,43,'fox'],[-239,48,'fox'],[-243,52,'fox'],[112,165,'spear'],[119,171,'spear'],[-151,138,'pig'],[-158,142,'pig'],[-165,138,'pig'],[17,-184,'warden'],[28,-181,'warden'],[161,-119,'archer'],[158,-129,'archer'],[-266,-24,'burrow'],[-263,-30,'burrow'],[225,73,'brute'],[222,81,'brute']);
 wildPacks.push([-41,7,'wolf'],[-70,72,'wolf'],[-130,36,'wolf'],[-135,31,'wolf']);
 wildPacks.forEach(([x,z,role],i)=>spawns.push(['wild'+i,x,z,5,role]));
 Frontier.camps.forEach((c,i)=>c.roles.forEach((role,j)=>spawns.push(['lair'+i+'_'+j,c.x+(j-1)*4,c.z+2+j%2*2,5,role])));
 FieldGuide.temples.forEach(o=>{if(o.stub)return;spawns.push([o.id,o.x,o.z-7,6,o.role])});
 StoneDens.spawn(spawns);SummitLine.spawn(spawns);
 for(const [id,x,z,zone,role] of spawns){
  const spec=styles[role],boss=role==='king',m=Beasts.build(W,role);const shrine=FieldGuide.temples.find(o=>o.id===id);if(shrine)m.scale.multiplyScalar(1.49);scene.add(m);
  const warn=new T.Mesh(new T.RingGeometry(.93,1,48),new T.MeshBasicMaterial({color:0xed9865,transparent:true,opacity:.86,side:T.DoubleSide,depthWrite:false}));
  warn.rotation.x=-Math.PI/2;warn.visible=false;scene.add(warn);
  const f={id,shrine,x,z,ox:x,oz:z,y:W.ground(x,z),zone,boss,role,spec,m,sh:shadow(boss?1.5:.73),warn,max:shrine?spec.hp*2+40:spec.hp,hp:shrine?spec.hp*2+40:spec.hp,phase:'idle',time:0,turn:0,dir:0,kind:'slash',alive:zone!==4&&!state.defeated.includes(id),walk:0};
  if(zone===7)StoneDens.setup(f,W);
  if(id==='summitLord'){f.spec={...spec,name:'熔脊关主 · 玄岩犀',damage:26};f.hp=f.max=280;m.scale.setScalar(1.65)}
  m.position.set(x,f.y,z);m.visible=active(f);f.sh.visible=m.visible;foes.push(f);
 }
 const waves=[['court1'],['court2','court3'],['court3','court4'],['court1','court4','court5']];
 function nextWave(){
  arenaRound++;roundDelay=0;
  for(const f of foes.filter(f=>f.zone===4)){
   Object.assign(f,{alive:waves[arenaRound-1].includes(f.id),x:f.ox,z:f.oz,hp:f.max,phase:'idle',time:.72,turn:0});
   f.dir=face(f,P);
  }
  note('第 '+arenaRound+' / 4 阵　'+waves[arenaRound-1].map(id=>foes.find(f=>f.id===id).spec.name).join('、'),2.8);
 }
 function startTrial(){
  clearArrows();dropInputs();locked=null;arenaRound=0;trialActive=true;
  Object.assign(P,{x:23,y:2,z:63,vy:0,hp:100,st:100,inv:1,dir:0,evade:0,plunge:false,cool:0,swing:0,riposte:0,hurt:0,slow:0,chain:0,chainEnd:0});state.flasks=2;
  camYaw=Math.PI;camPitch=.35;cameraTick(1);nextWave();hud();
 }
 function endTrial(victory){
  trialActive=false;roundDelay=0;locked=null;
  for(const f of foes.filter(f=>f.zone===4)){f.alive=false;f.m.visible=f.sh.visible=f.warn.visible=false}
  clearArrows();if(trialReturn){
   const back=trialReturn;trialReturn=null;dropInputs();Object.assign(P,{x:back.x,y:W.ground(back.x,back.z),z:back.z,hp:back.hp,st:back.st,dir:back.dir,vy:0,cool:0,evade:0,plunge:false,swing:0,riposte:0,inv:.8});state.flasks=back.flasks;state.hp=P.hp;camYaw=back.yaw;camPitch=back.pitch;cameraTick(1);
  }
  if(victory){state.coins+=36;persist();chime();note('四阵告破　+36 铜铢',4)}else note('已离开演武场 · 敲锣可重新挑战',2.6);
 }
 function active(f){return !f.sleeping&&f.alive&&(!f.boss||state.quest===2&&FieldGuide.temples.every(s=>!s.stub&&(state.bag.trials[s.id]==='won'||state.defeated.includes(s.id))))&&(!f.shrine||state.bag.trials[f.id]==='open')}
 function target(range=4.3){let pick=null,best=range;for(const f of foes){const d=dist(f,P);if(active(f)&&Math.abs(P.y-f.y)<4.5&&d<best){best=d;pick=f}}return pick}
 function setFoeHp(f,damage){if(!active(f))return;f.alert=true;f.rest=f.snack=false;f.hp=Math.max(0,f.hp-damage);spark(f.x,f.y+(f.boss?2.8:1.4),f.z,0xffd88a);sound(180,.10,'triangle');
  if(!f.hp){f.alive=false;f.m.visible=f.warn.visible=f.sh.visible=false;if(locked===f)locked=null;field.drop(f);if(f.zone===4){persist();return}if(f.zone===5)state.bag.picked['mob_'+f.id]=Date.now()+150000;else state.defeated.push(f.id);state.coins+=f.boss?40:9;state.hp=P.hp;
   if(f.id.startsWith('lair1_'))front.history['hunt1_'+f.id.slice(-1)]=true;
   if(f.boss){state.quest=3;chime();note('雾冠已碎 · 获得领主传承「回春」「回响」 · 回港举行授印礼',5)}else if(f.shrine)note(f.shrine.lord+'已败 · 新技能已收入背包',4);else note(f.spec.name+'已败 · '+FieldGuide.items[FieldGuide.trophies[f.role]].name+'掉落',2);
   persist()}}
 function aimed(range,cone=1.45){
  if(locked&&active(locked)&&dist(P,locked)<=range)return locked;
  let pick=null,best=Infinity;
  for(const f of foes){const d=dist(P,f),delta=Math.abs(diff(P.dir,face(P,f)));
   if(!active(f)||d>range||Math.abs(P.y-f.y)>3.5||delta>cone)continue;
   if(d+delta*1.4<best){pick=f;best=d+delta*1.4}
  }return pick;
 }
 function attack(type){
  if(paused||mode!=='play'||P.hp<=0||front.climbing()||P.cool>.001||P.evade>0)return false;
  const weapon=FieldGuide.weapons[state.bag.weapon];
  if(weapon.form==='bow'){if(type==='heavy'||P.st<6)return false;P.st-=6;P.cool=weapon.delay;field.fire();return true}
  if(!peak.riding()&&!rail.riding()&&!grounded()&&P.y-W.ground(P.x,P.z)>.38){
   if(P.plunge&&P.diveHit&&!P.skyFollow&&P.st>=8){P.skyFollow=true;P.diveHit=false;P.diveTrace=null;P.diveTime=.071;P.vy=3;P.st-=8;note('折翼追斩',.6);return true}
   if(!P.plunge&&P.st>=12){P.st-=12;P.plunge=true;P.diveWeapon=state.bag.weapon;P.skyFollow=false;P.diveTrace=null;P.diveHit=false;P.diveTime=0;P.vy=Math.min(P.vy,2.6);P.glide=false;P.dir=locked?face(P,locked):camYaw+Math.PI;P.charging=false;P.swing=0}return true;
  }
  const heavy=type==='heavy',rip=P.riposte>0,cost=rip?4:heavy?18:weapon.form==='claw'?5:8;
  if(P.st<cost){note('气力不足',.6);return false}
  P.st-=cost;P.chain=t<P.chainEnd?(P.chain+1)%3:0;P.chainEnd=t+1.02;
  P.swing=heavy?.43:Math.min(.31,weapon.delay);P.swingMax=P.swing;P.cool=(rip?.96:heavy?1.67:P.chain===2?1.24:1)*weapon.delay;P.guard=0;
  // 划刀：轨迹越长，剑走的弧线越久一点点，同时带一点前冲
  const spec=P.swipeSpec;
  if(spec&&!heavy){P.swing=P.swing*(1+SWIPE_ARC*spec.len);P.swingMax=P.swing;P.advance=Math.max(P.advance||0,.10+SWIPE_LUNGE*spec.len)}
  if(!locked)P.dir=camYaw+Math.PI;
  if(locked&&active(locked))P.dir=face(P,locked);
  const chase=t<(P.chaseUntil||0),charged=heavy&&P.charge>=.92;
  P.stroke={id:state.bag.weapon,form:weapon.form,heavy,rip,chain:P.chain,chase,charged,trace:null,hit:false,swipe:spec||null};P.swipeSpec=null;
  P.chaseUntil=0;if(chase||charged){P.advance=chase?.15:.11;note(chase?'回身追击':'蓄势破甲',.56)}P.riposte=0;
  if(peak.riding()||rail.riding()){P.advance=0;P.stroke.hit=true;(peak.riding()?peak:rail).hit(P.stroke)}
  sound(heavy?115:210,.13,'triangle');return true;
 }
 // 划刀的兜底判定：刀锋扫过的这一帧，正面扇形里最近的敌人就算挨了这一刀，免得动作被拉长后空挥
 function swipeCatch(list,reach){
  let pick=null,best=Infinity;
  for(const f of list){
   const d=dist(P,f);if(d>3.2*reach)continue;
   if(Math.abs(P.y-f.y)>2.4)continue;
   const delta=Math.abs(diff(P.dir,face(P,f)));if(delta>1.25)continue;
   const score=d+delta*1.6;if(score<best){best=score;pick=f}
  }return pick;
 }
 function resolveStroke(f,stroke){
  const {heavy,rip,form}=stroke,head=FieldGuide.weapons[stroke.id]?.head;
  const swipePower=stroke.swipe?1+SWIPE_POWER*stroke.swipe.len:1;
  if(f.cart){(f.summit?peak:rail).hit(stroke);return}
  if(f.ore){front.mine(f,form);return}
  field.markMeteor(f);

  const flanking=Math.abs(diff(f.dir,face(f,P)))>1.8;
  const base=field.power(stroke.id)*FieldGuide.impact(head,stroke,f.hp/f.max)*(stroke.charged?1.36:stroke.chase?1.48:1)*(f.role==='spear'&&flanking?1.22:1);
  if(head==='quill')P.st=Math.min(100,P.st+4);
  if(head==='crown'&&rip)P.hp=Math.min(100,P.hp+12);
  setFoeHp(f,Math.round(base*(rip?2.85:heavy?1.95:P.chain===2?1.46:1)*(flanking?1.26:1)*swipePower));
  // 轨迹里来回搓过几次，就多几次判定：每一下递减，最多三下
  const extra=stroke.swipe?stroke.swipe.rev:0;
  if(extra>0&&f.alive&&!stroke.multi){
   stroke.multi=true;let dmg=base*.46;
   for(let k=0;k<extra;k++){
    dmg*=.78;setFoeHp(f,Math.round(dmg));
    spark(f.x+Math.sin(k*2.1)*.3,f.y+.7+k*.22,f.z+Math.cos(k*2.1)*.3,0xffe6a8,6);
   }
   note('连斩 ×'+(extra+1),.7);sound(330,.09,'triangle',.02);
  }
  if(f.alive){f.recoil=heavy||rip||stroke.chase?.21:.08;f.push=face(P,f);f.flinch=.18}
  spark(f.x,f.y+1,f.z,FieldGuide.heads[head]?.color||(stroke.chase?0x8cebd2:0xffbe62),heavy?16:5);
  hitPause=rip||heavy?.065:.035;screenKick=rip||heavy?.125:.055;
  if(f.alive&&(rip||heavy&&f.role!=='brute'&&!f.boss)){f.phase='stun';f.time=rip?.88:.59;f.warn.visible=false;note(rip?'鸣返 · 反击命中':'断势 · 破防',.7)}
  if(f.alive&&f.role==='archer'&&f.phase==='wind'){f.phase='stun';f.time=.42;f.warn.visible=false}
  P.riposte=0;return true;
 }
 function faceGuard(){if(locked&&active(locked))P.dir=face(P,locked);else P.dir=camYaw+Math.PI}
 function raiseShield(){
  if(state.bag.weapon==='bow'){locked=null;P.slow=0;P.aiming=true;P.aimPitch=state.firstPerson?eyePitch:-.08;P.dir=camYaw+Math.PI;cameraTick(1);hud();return}
  if(!field.shield()){note('盾栏为空 · 可在背包装备备用盾');return}heldGuard=true;P.charging=false;bufferUntil=-1;
  if(grounded()&&P.evade<=0&&P.cool<.17&&P.st>2){P.guard=.12;faceGuard();if(P.cool<=.05&&t>=(P.guardReady||0)){P.parry=.20;P.guardReady=t+.6}}
 }
 function parry(){
  if(!field.shield()||!heldGuard||!grounded()||P.evade>0||P.cool>.22||P.st<7)return;
  faceGuard();P.guard=.12;P.parry=parryWindow;P.cool=.38;P.st-=7;P.swing=0;P.stroke=null;
  ring(P.x,P.y,P.z,0x9ddbe0,1.4);sound(470,.1,'triangle');
 }
 function toggleLock(){
  if(locked){locked=null;return}locked=target(19);if(locked){P.dir=face(P,locked);note('锁定 · '+locked.spec.name,.75)}
 }
 function evade(){const cost=FieldGuide.weapons[state.bag.weapon].head==='gale'?12:19;if(P.st<cost||P.cool>.28||P.evade>0||!grounded())return;let move=movement();const dir=move.len?angle(move.x,move.z):P.dir;
  P.vx=Math.sin(dir)*22;P.vz=Math.cos(dir)*22;P.mvx=P.vx;P.mvz=P.vz;P.dir=dir;P.evade=.235;P.chaseUntil=t+.63;P.inv=.235;P.st-=cost;P.guard=P.parry=0;bufferUntil=-1;P.charging=false;P.cool=.235;sound(220,.16,'sine');
  if(foes.some(f=>active(f)&&f.phase==='wind'&&f.kind!=='shot'&&f.time<.27&&dist(P,f)<f.spec.reach+.5)){P.slow=.7;P.riposte=1;note('擦身 · 可接反击',.85)}}
 function jump(){if(peak.riding()||rail.riding())return;if(front.grab())return;if(!grounded()||P.evade>0)return;const vent=air.sample(P.x,P.y,P.z,t)>0;
  P.landTime=0;P.quickJump=true;P.jumpStart=t;P.vy=11.8;P.y+=.09;if(vent)note('风口 · 按住空格展翼升空',1.5)}
 function heal(){if(state.flasks<=0){note('药瓶已空 · 回港口营火补给');return}if(P.hp>=100){note('生命已满');return}
  state.flasks--;P.hp=Math.min(100,P.hp+48);state.hp=P.hp;ring(P.x,P.y,P.z,0x91e3a7,2);sound(520,.3);note('使用药瓶　+48 生命');persist()}
 function receive(f,kind=f.kind){
  if(P.inv>0||P.hp<=0)return;
  const front=Math.abs(diff(P.dir,face(P,f)))<1.57,blockable=kind!=='wave'&&kind!=='crush';
  if(P.parry>0&&front&&blockable){
   if(f.alive){f.combo=false;f.phase='stun';f.time=1.3;f.warn.visible=false}
   P.parry=0;P.riposte=1.25;P.cool=0;P.st=Math.min(100,P.st+22);P.inv=.20;
   hitPause=.083;screenKick=.15;ring(P.x,P.y,P.z,0xffe4a2,3);spark(P.x,P.y+1.5,P.z,0xffdf81,14);note('盾反！松开右键，左键追击',1.2);chime();return;
  }
  const cost=Math.ceil((f.boss?22:f.role==='spear'?17:14)*(FieldGuide.shields[field.shield()?.id]?.cost||1));
  if(P.guard>0&&front&&blockable&&P.st>=cost){P.st-=cost;const broken=field.wear(f.boss||f.role==='brute'?3:1);P.inv=.13;screenKick=.055;sound(178,.13,'triangle');spark(P.x,P.y+1.55,P.z,0x96c8d0);note(broken?'盾已破损 · 从背包换盾':'格挡',broken?1.3:.4);return}
  if(P.guard>0&&front&&blockable){P.guard=0;P.st=0;P.cool=.68;note('失衡 · 气力耗尽',.9)}
  P.hp=Math.max(0,P.hp-Math.max(3,Math.round((f.spec.damage+(kind==='wave'?5:0)-state.armor*3-(state.bag.coat==='mail'?5:0)-2*(state.bag.linings?.[state.bag.coat]||0))*(field.braced()?.5:1))));P.inv=.49;P.hurt=.32;P.charging=false;P.parry=0;screenKick=.16;
  const impact=f.phase==='strike'&&f.stroke?.point;
  if(impact)spark(impact.x,impact.y,impact.z,0xffc87a);else spark(P.x,P.y+1.2,P.z,0xe9a47b);sound(83,.2,'triangle');if(P.hp===0)death();
 }
 function movement(){let f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));let len=Math.hypot(f,s);
  f+=touchVec.y;s+=touchVec.x;len=Math.hypot(f,s);
  if(len){f/=len;s/=len;if(len>1)len=1}return {x:-Math.sin(camYaw)*f+Math.cos(camYaw)*s,z:-Math.cos(camYaw)*f-Math.sin(camYaw)*s,len}}
 const obstacles=[[17.99,105,.64],[28,105,.64],[16.35,100,1.05],[29.65,100,1.05],[5,99,1.46],[41,99,1.46]];
 function solidAt(x,z,y,r,h){
  if(peak.blocked(x,z,y,r,h))return true;
  if(ForestLife.blocked(x,z,y,r,h))return true;
  if(StoneDens.blocked(x,z,y,r,h))return true;
  return W.blocked(x,z,y,r,h)||rail.blocked(x,z,y,r,h)||obstacles.some(([a,b,size])=>y<W.ground(a,b)+5.8&&(x-a)**2+(z-b)**2<(size+r)**2);
 }
 function stepPlayer(dx,dz){
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.19));
  for(let i=0;i<n;i++)stepPiece(dx/n,dz/n);
 }
 function stepPiece(dx,dz){let x=P.x+dx,z=P.z+dz;if(P.evade<=0&&grounded())for(const f of foes){if(!active(f))continue;const u=x-f.x,v=z-f.z,n=Math.hypot(u,v),r=f.boss?1.32:.79;if(n<r&&n>.001){x=f.x+u*r/n;z=f.z+v*r/n}}const y=W.ground(P.x,P.z);
  function clear(a,b){
   const h=W.ground(a,b),rise=h-Math.max(P.y,y);
   if(rise>Math.max(.045,Math.hypot(a-P.x,b-P.z)*.91))return false;
   const foot=Math.max(h,P.y);
   if(solidAt(P.x,P.z,foot,.45,2.54))return true; // 万一已经被卡在墙里，允许走出去，别把人定死
   if(!solidAt(a,b,foot,.45,2.54))return true;
   const top=ForestLife.floor({x:a,z:b},foot,h);
   if(top>foot&&top-foot<=.55&&P.vy<=0&&!solidAt(a,b,top+.002,.45,2.54)){P.y=top;return true}
   return false;
  }
  if(clear(x,z)){P.x=x;P.z=z}else if(clear(x,P.z))P.x=x;else if(clear(P.x,z))P.z=z;
 }
 function playerTick(dt){if(!document.pointerLockElement)camYaw+=edgeTurn*dt*1.35;let m=movement();if(keys.has('ArrowLeft'))camYaw+=dt*1.7;if(keys.has('ArrowRight'))camYaw-=dt*1.7;
  if(keys.has('ArrowUp'))camPitch=clamp(camPitch+dt,.08,1.2);if(keys.has('ArrowDown'))camPitch=clamp(camPitch-dt,.08,1.2);
  for(const k of ['cool','guard','parry','inv','swing','riposte','slow','hurt'])P[k]=Math.max(0,P[k]-dt);
  if(locked&&(!active(locked)||dist(P,locked)>23))locked=null;
  if(locked){const desired=face(P,locked)-Math.PI;camYaw+=diff(desired,camYaw)*(1-Math.exp(-7*dt))}
  if(heldGuard&&field.shield()&&grounded()&&P.evade<=0&&(P.cool<=.12||P.parry>0)&&P.st>2){P.guard=.12;faceGuard()}
  if(bufferUntil>=t&&!heldGuard&&P.cool===0&&P.evade<=0){bufferUntil=-1;if(P.pendingSwipe){P.swipeSpec=P.pendingSwipe;P.pendingSwipe=null}attack('light')}
  if(P.advance>0&&P.swing>0){const d=Math.min(dt,P.advance)*10;stepPlayer(Math.sin(P.dir)*d,Math.cos(P.dir)*d);P.advance-=dt}
  const climbing=front.scramble(dt,keys);
  if(peak.riding()||rail.riding()){m={len:0};P.evade=0;P.vy=0;P.plunge=false;P.st=Math.min(100,P.st+dt*34)}
  if(climbing){m={len:0};P.mvx=P.mvz=0}else if(P.evade>0){const stride=Math.min(dt,P.evade);P.evade-=stride;stepPlayer(P.vx*stride,P.vz*stride);P.mvx=P.vx;P.mvz=P.vz}else if(P.plunge){P.mvx=P.mvz=0}else{
   // 惯性：输入只决定目标速度，实际速度按加速/摩擦逼近，起步有重量、松手会滑一小段、空中保留动量
   if(m.len&&P.guard<=0&&P.swing<=0)P.dir=locked?face(P,locked):angle(m.x,m.z);
   const vel=P.glide?10:(P.guard>0?4.6:P.swing>.1?5.6:10.1)*(FieldGuide.weapons[state.bag.weapon].head==='plume'&&grounded()?1.15:1);
   const air=!grounded(),tx=m.len?m.x*vel:0,tz=m.len?m.z*vel:0;
   const grip=air?(m.len?8:5):(m.len?11:9),k=1-Math.exp(-grip*dt);
   P.mvx+=(tx-P.mvx)*k;P.mvz+=(tz-P.mvz)*k;
   if(!m.len&&Math.hypot(P.mvx,P.mvz)<.06){P.mvx=0;P.mvz=0}
   if(P.mvx||P.mvz)stepPlayer(P.mvx*dt,P.mvz*dt)}
  if(P.charging)P.charge=Math.min(1.3,P.charge+dt);
  let ground=W.ground(P.x,P.z);
  const draft=air.sample(P.x,P.y,P.z,t);
  const rising=P.quickJump&&P.vy>0;
  const takeoff=draft>0&&rising&&t-P.jumpStart>=.12&&P.y>ground+.5;
  P.glide=!climbing&&!P.aiming&&!P.plunge&&P.st>0&&keys.has('Space')&&
   (takeoff||P.y>ground+.50&&(P.vy<0||P.glide||draft>0&&!rising));
  if(P.glide&&takeoff)P.vy=19.8;
  const lastY=P.y;let finishDive=false;
  if(P.plunge){P.diveTime+=dt;if(P.diveTime>.105){P.vy=Math.min(P.vy,-13);const step=dt*5;stepPlayer(Math.sin(P.dir)*step,Math.cos(P.dir)*step)}}
  if(P.vy>12||P.glide||climbing||P.plunge)P.quickJump=false;if(!climbing)P.vy-=(P.quickJump?29:18)*dt;if(P.glide){P.vy=Math.max(-2.3,P.vy);
   if(draft>0)P.vy=Math.max(P.vy,Math.min(9.5*draft,P.vy+56*dt));
   P.st=Math.max(0,P.st-8*dt)}P.y+=P.vy*dt;
  ground=StoneDens.floor(P,lastY,W.ground(P.x,P.z));
  P.landTime=Math.max(0,(P.landTime||0)-dt);
  if(ground>-6&&P.y<=ground&&lastY>=ground-1.8){
   if(P.vy< -5.5)P.landTime=.20;
   P.y=ground;P.vy=0;P.quickJump=false;if(P.plunge){finishDive=true;P.cool=.46;spark(P.x,P.y+.10,P.z,0xbaab88,4)}
  }
  if(P.y< -6.2){P.x=CONFIG.spawn.x;P.y=CONFIG.spawn.y;P.z=CONFIG.spawn.z;P.vy=0;P.plunge=false;P.evade=0;P.hp=Math.max(1,P.hp-15);note('落海获救 · 已回港口');persist()}
  if(!climbing&&P.evade<=0&&!P.glide&&P.cool<=0)P.st=Math.min(100,P.st+(heldGuard?4.4:21)*dt);
  if(state.firstPerson&&!climbing&&!P.swing&&!P.plunge&&!P.evade)P.dir=camYaw+Math.PI;
  player.position.set(P.x,P.y,P.z);
  player.rotation.y+=diff(P.dir,player.rotation.y)*(P.swing>0||P.plunge||P.guard>0?1:1-Math.exp(-26*dt));
  const sw=P.stroke&&P.stroke.swipe,progress=P.swing>0?1-P.swing/(P.swingMax||.32):0,side=sw?sw.sign:(P.chain%2?-1:1);
  updateWings(P.glide,dt,t);
  const a=player.userData,stride=Math.hypot(P.mvx,P.mvz)>.75&&grounded()&&P.evade<=0;
  P.gait=(P.gait||0)+dt*(P.guard?7.4:11.7);P.pace=(P.pace||0)+((stride?1:0)-(P.pace||0))*(1-Math.exp(-15*dt));
  a.legs.forEach((leg,i)=>{const phase=P.gait+i*Math.PI;leg.rotation.x=P.evade>0?-.39:Math.sin(phase)*P.pace*(P.guard?.26:.58);leg.position.y=1.05+Math.max(0,Math.cos(phase))*.12*P.pace});
  a.body.position.y=stride?.046*Math.abs(Math.sin(t*12)):.018*Math.sin(t*3);
  a.body.rotation.x=P.evade>0?-.88:P.glide?-.34:P.swing>0?.12*Math.sin(progress*Math.PI):0;
  a.body.rotation.z=P.hurt>0?.19:P.evade>0?.20:0;
  a.body.rotation.y=P.swing>0?side*Math.sin(progress*Math.PI*2)*.32:0;
  a.arm.rotation.x=P.swing>0?(P.stroke?.heavy?-.87+progress*1.2:-.23+.22*Math.sin(progress*Math.PI*2)):P.charging&&P.charge>.32?-1.02:P.guard>0?-.52:-.18;
  a.arm.rotation.y=P.swing>0?(P.stroke?.form==='spear'?.62-progress*.85:side*(-1.13+progress*2.56)+.30):P.guard>0?-.18:-.76;
  // 竖向划 = 从上往下劈，横向划 = 按你滑的方向左右扫
  if(P.swing>0&&sw&&sw.vertical){a.arm.rotation.x=-1.62+progress*2.42;a.arm.rotation.y=-.12;a.arm.rotation.z=0;a.body.rotation.y=0;a.body.rotation.x*=1.5}
  a.shieldArm.rotation.x=P.parry>0?-1.30:P.guard>0?-.85:-.12;
  a.shieldArm.rotation.z=P.parry>0?.72:P.guard>0?.45:.06;a.shieldArm.rotation.y=P.guard>0?.16:.70;
  a.cape.rotation.x=.09+Math.sin(t*4)*.032+(stride?.21:0)+(P.glide?.79:0);
  if(P.swing<=0&&!P.guard&&!P.charging){a.arm.rotation.x-=Math.sin(P.gait)*P.pace*.36;a.shieldArm.rotation.x+=Math.sin(P.gait)*P.pace*.31;a.body.rotation.y=.11*Math.sin(P.gait)*P.pace;a.body.rotation.z+=.041*Math.cos(P.gait)*P.pace}
  if(P.plunge||!grounded()&&!P.glide){
   const tuck=clamp((P.vy+8)/16,0,1);
   a.legs[0].rotation.x=-.28-.55*tuck;a.legs[1].rotation.x=.30+.24*tuck;
   a.arm.rotation.x=P.plunge?(-2.48+3.60*clamp((P.diveTime-.065)/.13,0,1)):-1.0;
   a.arm.rotation.y=P.plunge?-.06:-.5;a.shieldArm.rotation.z=.48;
   a.body.rotation.x=P.plunge?(P.diveTime<.105?-.18:.50):-.12;a.cape.rotation.x=P.plunge?.46:.26;
  }else if(P.landTime>0){const k=P.landTime/.20;a.body.position.y-=.24*k;a.legs[0].rotation.x-=.48*k;a.legs[1].rotation.x-=.34*k;a.body.rotation.x+=.24*k}
  if(climbing){
   a.body.rotation.x=.16;const beat=Math.sin(t*8);a.arm.rotation.set(-2.5+beat*.42,-.15,0);a.shieldArm.rotation.set(-2.5-beat*.42,.12,0);
   a.legs.forEach((l,i)=>l.rotation.x=-.62+beat*(i?.44:-.44));
  }else if(P.aiming){P.dir=camYaw+Math.PI;player.rotation.y=P.dir;a.arm.rotation.set(-1.19,.42,-.14);a.shieldArm.rotation.set(-1.14,-.23,.22)}
  if(P.swing>0&&P.stroke&&!climbing){
   const reach=sw?1+SWIPE_REACH*sw.len:1;
   const nearFoes=foes.filter(f=>active(f)&&dist(P,f)<7*reach);
   const targets=nearFoes.concat(rail.cart,peak.target,front.ores.filter(o=>o.g.visible&&dist(P,o)<5*reach));
   const f=Frontier.bladeContact(a.hand,P.stroke.form,P.stroke,targets,progress>=.15&&progress<=.96)||(sw&&!P.stroke.hit&&progress>=.2?swipeCatch(nearFoes,reach):null);if(f){resolveStroke(f,P.stroke);field.wearWeapon(P.stroke.id)}
  }
  sweep(a.hand,FieldGuide.weapons[state.bag.weapon].form,!state.firstPerson&&(P.plunge?P.diveTime>.065:P.swing>0),t);
  if(P.plunge){const hit=field.diveContact();if(hit&&!P.diveHit){P.diveHit=true;if(!P.skyFollow){P.vy=5;P.diveTime=-.10}setFoeHp(hit,Math.round(field.power(P.diveWeapon)*1.65*FieldGuide.impact(FieldGuide.weapons[P.diveWeapon]?.head,{dive:true},1)));field.wearWeapon(P.diveWeapon);P.diveWeapon=state.bag.weapon;screenKick=.085;hitPause=.055}
   if(finishDive){P.plunge=false;P.diveTrace=null}}
  pShadow.position.set(P.x,ground+.12,P.z);pShadow.visible=ground>-6;pShadow.scale.setScalar(clamp(1-(P.y-ground)*.055,.32,1));
  // 边界兜底：clampXZ 只作兜底；被边界顶回时给一次断崖提示，不做无感瞬移回弹（内缩量由 world.js 统一管）
  const q=W.clampXZ(P.x,P.z);
  const pulled=Math.abs(q.x-P.x)>.05||Math.abs(q.z-P.z)>.05;
  if(pulled){P.x=q.x;P.z=q.z;
   if(!P.edgeNoticeT||t-P.edgeNoticeT>4){P.edgeNoticeT=t;note('前方是断崖，走不过去',2.4)}
  }
 }
 const boltGeometry=new T.SphereGeometry(1,6,5),boltMaterial=new T.MeshBasicMaterial({color:0xffd187});
 function clearArrows(){for(const b of arrows)scene.remove(b.mesh);arrows.length=0}
 function shoot(f,offset=0){const dir=f.dir+offset;
  const mesh=new T.Mesh(boltGeometry,boltMaterial);mesh.scale.set(.074,.074,.70);mesh.rotation.y=dir;
  mesh.position.set(f.x+Math.sin(dir)*.68,f.y+1.48,f.z+Math.cos(dir)*.68);scene.add(mesh);
  arrows.push({mesh,owner:f,vx:Math.sin(dir)*32,vz:Math.cos(dir)*32,vy:clamp((f.aimHeight??P.y)-f.y,-8,8)/Math.max(1,dist(P,f))*32,life:1.7});
 }
 function tickArrows(dt){
  for(let i=arrows.length-1;i>=0;i--){
   const b=arrows[i],p=b.mesh.position,dx=b.vx*dt,dz=b.vz*dt;
   const h=clamp(((P.x-p.x)*dx+(P.z-p.z)*dz)/(dx*dx+dz*dz||1),0,1);
   const contactY=p.y+b.vy*dt*h;const hit=Math.hypot(P.x-p.x-dx*h,P.z-p.z-dz*h)<.68&&contactY>P.y+.22&&contactY<P.y+2.65;
   p.x+=dx;p.z+=dz;p.y+=b.vy*dt;b.life-=dt;
   if(hit||b.life<=0||p.y<W.ground(p.x,p.z)){arrows.splice(i,1);scene.remove(b.mesh);if(hit){receive(b.owner,'shot');if(paused)return}}
  }
 }
 function moveFoe(f,dx,dz,dt){
  for(const other of foes){
   if(other===f||!active(other))continue;
   const x=f.x-other.x,z=f.z-other.z,d=Math.hypot(x,z);
   if(d>.02&&d<1.8){dx+=x/d*(1.8-d)*2.3;dz+=z/d*(1.8-d)*2.3}
  }
  const nx=f.x+dx*dt,nz=f.z+dz*dt,here=solidAt(f.x,f.z,f.y,.42*f.m.scale.x,1.6),groundOK=W.ground(nx,nz)>-4&&W.ground(nx,nz)<W.ground(f.x,f.z)+1;if((here||!solidAt(nx,nz,f.y,.42*f.m.scale.x,1.6))&&groundOK){f.x=nx;f.z=nz}
  f.walk=Math.hypot(dx,dz);
 }
 function spendDay(f,dt){
  const match=/^lair(\d)_(\d)$/.exec(f.id),home=match?Frontier.camps[+match[1]]:null,seat=match?+match[2]:Math.abs(f.ox)%3;
  const day=(t+Math.abs(f.ox)*.27+seat*11)%76,act=day<18?'巡逻':day<36?'进食':day<53?'休息':day<65?'练步':'巡逻';
  const cx=home?.x??f.ox,cz=home?.z??f.oz;let x=cx,z=cz;
  if(act==='巡逻'){const a=t*.22+seat*2.1;x+=Math.cos(a)*4.8;z+=Math.sin(a)*3.6}
  else if(home?.kind==='wolves'&&act==='进食'){x+=(seat-1)*2.48;z+=3.32}
  else if(home?.kind==='wolves'&&act==='休息'){x+=(seat-1)*2.48;z-=1.7}
  else if(home?.kind==='wolves'&&act==='练步'){x+=Math.cos(t*.82+seat*2)*3.8;z+=4.5+Math.sin(t*.82+seat*2)*1.8}
  else if(act==='进食'){x+=(seat-1)*1.3;z+=1.7}
  else if(act==='休息'){x+=(seat-1)*1.5;z-=home?1.7:.8}
  else{x+=home?4+(Math.sin(t*1.8)>0?2:0):1.4;z+=home?2.5:.4}
  let d=Math.hypot(f.x-x,f.z-z);if(d>.4){f.dir+=clamp(diff(angle(x-f.x,z-f.z),f.dir),-dt*5,dt*5);moveFoe(f,Math.sin(f.dir)*Math.min(3,d*2),Math.cos(f.dir)*Math.min(3,d*2),dt)}
  else if(act==='进食')f.dir=home?.kind==='wolves'?Math.PI:face(f,{x:cx,z:cz});
  if(home?.kind==='wolves'&&act==='休息'&&d<.5)f.dir=seat*.34-.34;
  f.routine=act;f.rest=act==='休息'&&d<1.8;f.snack=act==='进食'&&d<1.7;
  f.hop=home?.kind==='wolves'?0:act==='练步'?(home&&d<1.5?.82:0)+Math.abs(Math.sin(t*3.6+seat))*.65:0;
 }
 const counters={
  wolf:{swipe:['bite',.29,2.1]},fox:{bite:['pounce',.4,3.2]},duelist:{pounce:['swipe',.31,1.75]},
  pig:{charge:['bite',.44,1.75]},warden:{charge:['low',.48,2.3]},spear:{thrust:['charge',.46,4.4]},
  burrow:{burrow:['low',.39,1.95]},leaper:{pounce:['swipe',.32,1.86]},
  brute:{charge:['crush',.64,2.8]},archer:{shot:['volley',.42,19]},
  king:{low:['pounce',.44,4.2],pounce:['crush',.53,3.9],volley:['charge',.5,6]}
 };
 function followUp(f,d){
  const recipe=counters[f.role]?.[f.kind];
  if(!recipe||f.combo||d>recipe[2]||!f.alert||f.bound>0)return false;
  f.combo=true;f.kind=recipe[0];f.phase='wind';f.time=f.windTotal=recipe[1]*(f.shrine?.85:1);
  f.aimHeight=P.y;f.dir=face(f,P);f.stroke=null;
  sound(315,.08,'triangle');spark(f.x,f.y+1.45,f.z,0xffb248,5);return true;
 }
 function foeTick(f,dt){
  const on=active(f)&&dist(P,f)<80;f.m.visible=f.sh.visible=on;if(!on){f.warn.visible=false;return}
  const spec=f.spec,d=dist(P,f),home=Math.hypot(P.x-f.ox,P.z-f.oz),arch=f.role==='archer';
  const aware=f.zone===4?trialActive:f.cave?StoneDens.inRoom(f,P):home<30&&d<(f.alert?24:f.rest?7.5:f.snack?11:18);
  f.alert=aware;f.walk=0;f.time-=dt;f.warn.visible=false;
  if(aware||f.phase!=='idle'){f.rest=f.snack=false;f.hop=0}
  const form=FieldGuide.foes[f.role].weapon;
  const reach=arch?16:(form==='spear'?2.63:2.1)*f.m.scale.z;
  if(f.recoil>0){const speed=f.boss?1.1:f.shrine?2.6:5.2;moveFoe(f,Math.sin(f.push)*speed,Math.cos(f.push)*speed,Math.min(dt,f.recoil));f.recoil-=dt}
  if(f.bound>0){f.bound-=dt;f.phase='stun';f.time=Math.max(f.time,.25);f.m.rotation.z=.05*Math.sin(t*23)}else f.m.rotation.z=0;
  const duration=f.kind==='crush'?.37:f.kind==='swipe'?.19:f.role==='fox'?.23:.31;
  if(f.phase==='idle'){
   if(!aware){if(f.cave){StoneDens.patrol(f,t,dt,moveFoe)}else if(f.zone!==4&&!f.shrine&&!f.boss)spendDay(f,dt)}
   else{
    const bearing=face(f,P),wolf=f.role==='wolf',fox=f.role==='fox',lynx=f.role==='leaper';
    const quick=wolf||fox||lynx||f.role==='duelist';
    const turn=quick?13:f.role==='pig'?2.6:f.role==='brute'?3.2:7;
    f.dir+=clamp(diff(bearing,f.dir),-turn*dt,turn*dt);
    const next=Beasts.attack({role:f.role,turn:f.turn+1});
    const trigger=wolf?(next==='pounce'?3.12:1.57):arch?16:next==='pounce'?(lynx?3.55:2.63):next==='charge'?reach+1.56:next==='bite'?1.72*f.m.scale.x:reach+.06;
    const side=(Math.floor(f.ox)+f.turn)%2?1:-1;
    const strafe=quick&&d>trigger+.4&&d<10?side*(wolf?4.3:fox?5.3:3.2):arch&&d<14?2.3*Math.sin(t*2):0;
    const advance=d>trigger-.14?spec.speed:arch&&d<6.4?-spec.speed*1.48:0;
    const travel=quick?bearing:f.dir;
    moveFoe(f,Math.sin(travel)*advance+Math.cos(travel)*strafe,Math.cos(travel)*advance-Math.sin(travel)*strafe,dt);
    if(d<=trigger&&f.time<=0&&Math.abs(diff(f.dir,bearing))<.65){
     f.combo=false;f.turn++;f.kind=Beasts.attack(f);
     f.echoStrike=f.denChampion&&f.turn%3===0;
     if(f.echoStrike)note("守主蓄力 · 双重突袭",1);
     f.phase='wind';f.time=spec.wind*(wolf&&f.kind==='pounce'?1.85:1)*(f.boss&&f.hp<f.max/2?.74:1);f.windTotal=f.time;f.dir=bearing;f.aimHeight=P.y;
    }
   }
  }else if(f.phase==='wind'){
   if(f.time>f.windTotal*.55){f.dir+=clamp(diff(face(f,P),f.dir),-dt*2,dt*2);f.aimHeight=P.y}
   if(f.time<=0){sound(arch?245:128,.11,'triangle');
    if(['shot','volley'].includes(f.kind)){shoot(f);if(f.kind==='volley'){shoot(f,-.15);shoot(f,.15)}f.phase='recover';f.time=f.kind==='shot'?.18:1.05}
    else{f.phase='strike';f.time=duration;f.stroke={trace:null,hit:false}}
   }
  }else if(f.phase==='strike'){
   if(['thrust','crush','pounce','charge','burrow'].includes(f.kind)){const amount={charge:12.8,pounce:f.role==='leaper'?9.8:8.4,burrow:4.8,thrust:3.3,crush:1.15}[f.kind];
    if(d>.87||f.kind==='charge')moveFoe(f,Math.sin(f.dir)*amount,Math.cos(f.dir)*amount,dt)}
   if(f.time<=0&&f.echoStrike){
    f.echoStrike=false;f.kind='pounce';f.phase='wind';f.time=f.windTotal=.68;f.dir=face(f,P);f.aimHeight=P.y;
   }else if(f.time<=0){f.phase='recover';f.time=f.role==='wolf'?(f.kind==='swipe'?.15:f.kind==='pounce'?.95:.51):f.role==='fox'?(f.kind==='pounce'?.26:.34):f.kind==='crush'?.98:.68;if(!f.combo&&counters[f.role]?.[f.kind])f.time=Math.min(.2,f.time)}
  }else if(f.phase==='recover'&&f.time>0&&f.kind==='pounce'&&(f.role==='fox'||f.role==='leaper')){
   const v=f.role==='fox'?7.4:3.8,side=f.ox%2?1:-1;
   moveFoe(f,v*(-Math.sin(f.dir)+side*Math.cos(f.dir)),v*(-Math.cos(f.dir)-side*Math.sin(f.dir)),dt);
  }else if(f.time<=0){if(f.phase!=='recover'||!followUp(f,d)){f.phase='idle';f.combo=false;f.time=f.role==='duelist'&&f.turn%2===1?.04:.16}}
  const wind=f.phase==='wind'?clamp(1-f.time/f.windTotal,0,1):0,cut=f.phase==='strike'?clamp(1-f.time/duration,0,1):0;
  const lift=f.kind==='pounce'&&f.phase==='strike'?.78*Math.sin(cut*Math.PI):f.hop||0;
  const ground=W.ground(f.x,f.z);f.y=ground+lift;f.m.position.set(f.x,f.y,f.z);f.m.rotation.y=f.dir;
  f.sh.position.set(f.x,ground+.04,f.z);
  Beasts.pose(f,t,dt,wind,cut);
  if(f.flinch>0){f.m.userData.body.rotation.z+=f.flinch*1.55;f.flinch-=dt}
  if(f.kind==='burrow'&&wind>.6&&Math.sin(t*31)>0&&dt>0)spark(f.x,f.y+.2,f.z,0x977956,1);
  if(f.phase==='strike'&&Beasts.contact(f,P))receive(f,f.kind);
 }
 function hud(){
  $('reticle').hidden=!P.aiming&&!state.firstPerson;$('vitals').classList.toggle('low',P.hp<=28);
  $('hp').style.width=P.hp+'%';$('st').style.width=P.st+'%';$('hptext').textContent='生命 '+P.hp+' / 100　药瓶 '+state.flasks+' / 2';$('money').textContent='◈ '+state.coins;
  $('place').textContent=P.x>300?'烬环火山':W.nearest(P.x,P.z).name;
  $('objective').textContent=state.won?'铜帆领主 · 自由探索':state.quest===0?'去港口中央找守钟人':state.quest===1?'唤醒古钟　'+state.bells.filter(Boolean).length+' / 2　[M] 地图':state.quest===2?(FieldGuide.temples.every(s=>!s.stub&&(state.bag.trials[s.id]==='won'||state.defeated.includes(s.id)))?'雾冠王城 · 击败雾冠狻猊':'寻找三位守主的传承　'+FieldGuide.temples.filter(s=>!s.stub&&(state.bag.trials[s.id]==='won'||state.defeated.includes(s.id))).length+' / 3'):'回铜帆港向守钟人报信';
  const focus=budget.focus();$('boss').hidden=!focus;
  if(focus){$('boss').querySelector('b').textContent=(locked?'◆　':'')+(focus.shrine?.lord||focus.spec.name);$('boss').querySelector('i').style.width=100*focus.hp/focus.max+'%';$('enemyState').textContent=focus.phase==='stun'?'破绽 · 可追击':focus.phase==='wind'?(focus.combo?'连招 · ':'')+({swipe:'前爪挥击 · 举盾',wave:'钟震 · 跳起',crush:'重砸 · 侧闪',shot:'瞄准 · 横移',thrust:'突刺 · 侧闪或盾反',low:'低扫 · 跳过兽角',charge:'冲撞 · 横闪',bite:'扑咬 · 举盾',burrow:'掘地 · 快走开',pounce:'飞扑 · 侧移',volley:'星羽连射 · 横移',slash:'挥斩 · 可盾反'}[focus.kind]):focus.phase==='recover'?'收招':'交锋'}
  if(trialActive)$('objective').textContent='演武试炼　'+arenaRound+' / 4 阵　·　剩余 '+foes.filter(f=>f.zone===4&&f.alive).length+' 名';
  field.hud();const n=closestObject();$('hint').textContent=swipe&&swipe.on?'松开左键 · 挥出这一刀':P.charging&&P.charge>=.46&&state.bag.weapon!=='bow'?'松开左键 · 蓄力重斩':heldGuard?'持盾　·　来袭时点左键盾反':n?'E　'+n.name:'';
  if(P.glide&&air.sample(P.x,P.y,P.z,t)>0)$('hint').textContent='上升气流 ↑　松开空格收翼';
  else if(!n&&grounded()&&air.sample(P.x,P.y,P.z,t)>0)$('hint').textContent='按住空格　展翼乘风';
  if(rail.objective())$('objective').textContent=rail.objective();
  if(peak.riding())$('objective').textContent=peak.objective();
  if(front.objective())$('objective').textContent=front.objective();if(!n&&front.nearby())$('hint').textContent='空格　抓住岩壁';if(front.climbing())$('hint').textContent='W / S 升降　A / D 横移　空格松手';
  if(focus?.phase==='wind'&&state.firstPerson){
   const side=diff(face(P,focus),camYaw+Math.PI);
   if(Math.abs(side)>.65)$('enemyState').textContent+=(Math.abs(side)>2.35?' · 身后':side>0?' · 左侧':' · 右侧');
  }
  if(focus?.routine&&focus.phase==='idle'&&!focus.alert)$('enemyState').textContent=focus.routine;
  for(const chest of chests)chest.g.rotation.z=state.opened.includes(chest.index)?.09:0;
 }
 function closestObject(){let best=null,d=4.1;for(const o of interactives){if(!o.g.visible)continue;const q=dist(P,o);if(q<d&&Math.abs(P.y-o.y)<3){d=q;best=o}}return best}
 function panel(kind,title,text,actions,html=false){paused=true;if(window.__fogbellTouchSync)window.__fogbellTouchSync();dropInputs();document.body.style.cursor='';if(document.pointerLockElement)document.exitPointerLock();
  modal=title;$('panelKind').textContent=kind;$('panelTitle').textContent=title;const body=$('panelBody');if(html)body.innerHTML=text;else body.textContent=text;
  $('actions').replaceChildren();for(const [txt,fn,disabled] of actions){const b=document.createElement('button');b.textContent=txt;b.disabled=!!disabled;b.onclick=fn;$('actions').appendChild(b)}
  $('panel').hidden=false}
 function resume(){edgeTurn=0;paused=false;if(window.__fogbellTouchSync)setTimeout(window.__fogbellTouchSync,0);modal='';$('panel').hidden=true;document.body.style.cursor='none';keys.clear();hud();askPointer()}
 // ── iPad / 触屏提示 ──
 // 本作是第一人称 3D，只有键鼠：暂停菜单里说明「没有触屏模式」，
 // 在触屏设备上开局时弹一次「建议用电脑玩」（文案走 language.js 的词典，中英各一份）
 function touchDevice(){try{if(location.search.includes('touch=1'))return true;return navigator.maxTouchPoints>0&&window.matchMedia&&window.matchMedia('(pointer: coarse)').matches}catch{return false}}
 function ipadTxt(zh,en){try{return (localStorage.getItem('fogbell-language')||'en')==='en'?en:zh}catch{return en}}
 function ipadNoticeShown(){try{return sessionStorage.getItem('fogbell-ipad-notice')==='1'}catch{return false}}
 function ipadNoticeMark(){try{sessionStorage.setItem('fogbell-ipad-notice','1')}catch{}}
 function ipadHintPanel(){panel(ipadTxt('操作方式','Controls'),ipadTxt('触屏操作','Touch controls'),
   ipadTxt('触屏模式已开启：左下摇杆走动，右半屏拖动转视角。\n点一下屏幕就是挥刀；点在钟、门、宝箱、人身上会直接交互（不需要再点「交互」按钮）；按住 1 秒再滑是更重的拖刀，直接滑是转视角。\n按键是 跳跃 / 翻滚 / 持盾 / 交互 / 喝药 / 菜单；持盾按住格挡，兽爪碰到前放开可以盾反。',
           'Touch mode is on: the left stick moves you, drag the right half to look around.\nTap the screen to attack — tap a bell, gate, chest or person to interact with it directly (no extra button). Hold 1s then drag for a heavier cut; a plain drag turns the camera.\nButtons are Jump / Dodge / Guard / Interact / Potion / Menu; hold Guard and release as a claw lands to parry.'),
   [[ipadTxt('返回','Back'),pauseMenu]])}
 function ipadWarnPanel(){panel(ipadTxt('设备提示','Device'),ipadTxt('建议用电脑玩','Play on a computer'),
   ipadTxt('检测到这是触屏设备（iPad）。\n本作是第一人称，需要键盘 + 鼠标，没有触屏模式：在电脑上打开才能真正玩起来，画面更大、操作也更爽。',
           'This looks like a touch device (iPad).\nThe game is first-person and needs a keyboard + mouse — there is no touch mode. Open it on a computer to actually play it: bigger picture, far better controls.'),
   [[ipadTxt('知道了','Got it'),()=>{paused=false;modal='';$('panel').hidden=true}],[ipadTxt('回到标题','Back to title'),()=>{location.reload()}]])}
 function dialogue(title,text){panel('交谈',title,text,[['继续',resume]])}
 function interact(){if(peak.riding()){peak.interact(null);return}if(rail.riding()){rail.interact(rail.cart);return}const o=closestObject();if(!o)return;interactObject(o)}
 // 触屏：直接点画面上的东西就能交互（不用再找「交互」按钮）
 function tapTarget(x,y){
  try{
   const nx=(x/innerWidth)*2-1,ny=-(y/innerHeight)*2+1;
   const rc=new T.Raycaster();rc.setFromCamera(new T.Vector2(nx,ny),cam);
   const list=interactives.filter(o=>o.g&&o.g.visible);
   const hits=rc.intersectObjects(list.map(o=>o.g),true);
   for(const h of hits){
    let g=h.object;
    while(g&&g!==scene){const o=list.find(k=>k.g===g);if(o){if(dist(P,o)<7.2)return o;note(ipadTxt('走近一点再交互','Move closer to interact'));return false}g=g.parent}
   }
   // 兜底：钟这类大件模型的碰撞不总在射线里，按屏幕上的投影位置判断「点到了它」
   const lim=innerWidth*.09;
   for(const o of list){
    if(dist(P,o)>4.6)continue;
    const v=new T.Vector3(o.x,(o.y||0)+1.6,o.z).project(cam);
    if(v.z>1)continue;
    const sx=(v.x+1)/2*innerWidth,sy=(1-v.y)/2*innerHeight;
    if(Math.hypot(sx-x,sy-y)<lim)return o;
   }
  }catch(e){}
  return null;
 }
 function interactObject(o){
  if(peak.interact(o)||rail.interact(o)||front.interact(o)||field.interact(o))return true;
  if(o===arenaStone){if(trialActive){note('试炼进行中');return}startTrial();return}
  if(o===elder){
   if(state.quest===0){state.quest=1;state.x=P.x;state.z=P.z;persist();dialogue('守钟人 · 阿岚','“西边的长松祠，东边的赤砂矿庭，各守着一座古钟。击败守钟卫士，再走到钟下按 E。敲响双钟，再取得风籁、鸣苇和余烬三位守主的传承，雾冠才会现身。”\n\n按 M 查看地图。临行前可以去东侧找铸剑师。')}
   else if(state.quest===3&&!state.won){state.won=true;state.coins+=50;persist();chime();panel('主线完成','铜帆领主授印礼','阿岚将铜帆领印交到你手中。从今天起，你是群岛领主。下一班渡海人，已经能听见回家的钟声。\n\n领取 50 铜铢。你仍可探索沉灯岬、寻找宝箱和完善装备。',[['留在群岛',resume]])}
   else dialogue('守钟人 · 阿岚',state.won?'“海雾退了。沉灯岬的宝箱，你找过了吗？”':state.quest===2?'“双钟已醒。去地图上的三座守主神庙取得传承，再去北方王城。”':'“卫士抬手时留意刀尖和肩膀。举盾时，看准兽角或爪子将要碰到你时按左键，破绽便是你的。”');
  }else if(o===smith)field.storefront();
  else if(o===camp){P.hp=100;P.st=100;state.flasks=2;state.hp=100;persist();chime();field.kitchen()}
  else if(o.type==='chest'){if(state.opened.includes(o.index)){note('宝箱已取空');return}
   state.opened.push(o.index);const reward=o.index===0?25:11;state.coins+=reward;persist();chime();note('找到 '+o.name+'　+'+reward+' 铜铢')}
  else if(o.type==='bell'){let i=bells.indexOf(o);
   if(!state.quest){note('先回铜帆港听守钟人说明来意');return}
   if(state.bells[i]){note('这座古钟已经苏醒');return}
   if(foes.some(f=>f.zone===i&&f.alive)){note('钟印仍被守卫压制 · 击败此地两名守卫');return}
   state.bells[i]=true;state.coins+=15;P.hp=Math.min(100,P.hp+25);state.hp=P.hp;
   if(state.bells.every(Boolean))state.quest=2;persist();chime();ring(o.x,o.y,o.z,0xffde88,5);
   dialogue(o.name,state.quest===2?'两道钟声在海上相遇。集齐三位守主的传承后，北方王城的雾冠会现身。':'古钟重鸣，获得 15 铜铢。另一座钟的回声仍被雾压住。')}
  else if(o===gate)dialogue('王城石印',state.quest===2?'双钟已醒。集齐三位守主传承即可挑战雾冠；留意狻猊低扫时下沉的獠牙。':state.quest>=3?'王冠已经破碎，港口等待你的消息。':'两座古钟同时响起时，雾冠狻猊才会现身。');
  return true;
 }
 const manual=`${viewKey.slice(3)} 切换第一人称 / 第三人称。WASD 移动，鼠标环视，滚轮调远近。中键锁定最近的敌人，再按一次解除。E 交互，R 喝药，Esc 暂停。
 
划刀　按住左键在画面上划，屏幕上的光弧就是这一刀的轨迹；松手角色才按轨迹挥出。滑得越远，刀越长、伤害越高；剑尖只按武器攻速追着你的光标走，所以起手快的剑追得更紧。同一只怪身上来回搓几下，连斩判定会叠加。
三连斩　连续轻点左键，第三剑力道更重。招式快结束时可以提前按下一击。
蓄力斩　按住左键蓄力，松开挥出重斩。
盾反　刚按下右键也能弹反。按住右键面朝敌人，兽爪或角即将碰到时点左键。金色火花亮起后松开右键，点左键追击。出手太早会露出破绽。
垫步　按住移动方向再点 Shift 闪避。擦过近身攻击能赢得短暂的慢动作反击。
铜壳犰　冲锋后会接低扫，正面也能打伤它，绕背有额外伤害。
落星斩　空格起跳，在空中按左键下劈。风口按住空格起跳并展翼，或滑翔进风柱，持续上升至风顶。松开空格收翼。跳劈只会击中刀锋前方的一个敌人。Tab 开背包，技能页可装备五招和改键。
追击　闪避结束立刻左击可回身突进。长按左键接近一秒再松开，追加破甲重斩。空中下劈命中且尚未落地时，再点左键接第二斩。
组装　港口西边砍倒松树取得松木杆。再往西可遇到落单的霜脊狼。拿到狼爪后按 Tab 选「兽材组装」。新武器命中才耗耐久，用尽时优先换同款，再换旅行短剑。\n连招　金色火星表示即将追击。狼快抓后接咬，铜壳犰冲锋后低扫，吐星鹭单发后散射。盾反可打断，拉开距离也能避开近身追击。\n读招　棘角羚突进后很难转身。吐星鹭的飞羽可以横移躲避。穴兽和狻猊低头横扫时可以跳过。
持弓按住右键瞄准，左键放箭，空中时间照常。面向陡坡或岩壁按空格抓住，W/S 升降，A/D 横移。挥动武器敲开青纹晶脉，岩叔可用晶石强化当前衣装。
 
演武场四阵连续挑战，战败可以立刻重试；从铜帆港沿南路也能走到铜锣。`;
 function pauseMenu(){panel('行囊','休息一下','佩剑 '+state.blade+' 级　护甲 '+state.armor+' 级　铜铢 '+state.coins+'\n'+(saveFault?'浏览器无法写入存档。':'进度自动保存在当前浏览器。'),[['继续冒险',resume],[ipadTxt('画质（'+(state.quality==='fast'?'流畅':'精细')+'）','Graphics ('+(state.quality==='fast'?'Fast':'High')+')'),qualityPanel],['背包与装备',()=>field.pack()],['怪物图鉴',()=>field.bestiary()],...(trialActive?[['退出本次试炼',()=>{endTrial(false);resume();persist()}]]:[]),['战斗手册',()=>panel('剑谱','战斗手册',manual,[['返回',pauseMenu],['继续冒险',resume]] )],['iPad 触屏模式',ipadHintPanel],['地图',mapPanel],[audioOn?'关闭音效':'开启音效',()=>{audioOn=!audioOn;pauseMenu()}],['重新开始',()=>panel('存档','重新开始本地冒险？','将覆盖这一份冒险进度。',[['保留进度',pauseMenu],['确认重新开始',restartAdventure]])]])}
 function mapPanel(){
  const px=x=>200+x*.45,pz=z=>208+z*.61;const coast=[];
  for(let i=0;i<120;i++){const a=i*2*Math.PI/120,r=W.coast(a)*.996;coast.push(px(372*r*Math.cos(a)).toFixed(1)+','+pz(287*r*Math.sin(a)).toFixed(1))}
  const routes=[...W.bridges.map(([a,b])=>[a,b]),...[1,2,3].map((j,i)=>[W.islands[j],FieldGuide.temples[i]])];
  const roads=routes.map(([a,b])=>'<path d="M'+px(a.x)+' '+pz(a.z)+' L'+px(b.x)+' '+pz(b.z)+'" stroke="#d9bb7f" stroke-width="1.3"/>').join('');
  const places=W.districts.map((o,i)=>'<g><circle cx="'+px(o.x)+'" cy="'+pz(o.z)+'" r="'+(i>5?4:2.8)+'" fill="'+(i>5?'#ffd394':'#d2ddba')+'"/><text x="'+px(o.x)+'" y="'+(pz(o.z)-7)+'" text-anchor="middle" font-size="10" fill="#fff6dd">'+o.name+'</text></g>').join('');
  const campSigns=Frontier.camps.map(c=>'<g><path d="M-3 3L0 -3L3 3Z" fill="#dfae8a" transform="translate('+px(c.x)+' '+pz(c.z)+')"/><title>'+c.name+'</title></g>').join('');
  const people=interactives.filter(o=>o.type==='errand'||o.type==='guide').map(o=>'<g><circle cx="'+px(o.x)+'" cy="'+pz(o.z)+'" r="2.6" fill="#92ecf1"/><title>'+o.name+'</title></g>').join('');
  const svg='<svg viewBox="0 0 510 414" aria-label="大陆地图"><polygon points="'+coast.join(' ')+'" fill="#637f68" stroke="#b3b18d" stroke-width="3"/>' +'<ellipse cx="'+px(472)+'" cy="'+pz(-36)+'" rx="80" ry="107" fill="#805446"/>'+SummitLine.map(px,pz)+'<circle cx="'+px(472)+'" cy="'+pz(-36)+'" r="12" fill="#ff682e"/><text x="378" y="152" fill="#fff1bc">烬环火山</text>'+roads+places+campSigns+people+'<text x="18" y="29" fill="#dbcca4">↑ 北</text><circle cx="'+px(P.x)+'" cy="'+pz(P.z)+'" r="4" fill="#ffe879" stroke="#263e39"/></svg>';
  panel('地图','雾钟群岛',svg+'<div>金点是你。青点是旅人，三角是敌营或巢穴。西南霜松狼谷有狼爪，港口向西砍树获得松木杆。Tab → 兽材组装。沉轨神庙东侧炉山驿按 E 乘车，山顶烬环神庙解锁陨星追击。三座守主神庙给予传承，折页石庭与潮汐星台给予晶石。<br>'+front.errands().replaceAll('\n','<br>')+'</div>',[['收起地图',resume]],true);
 }
 function death(){
  const inTrial=trialActive;
  function revive(retry){
   if(retry&&trialActive){resume();startTrial();return}
   if(trialActive&&trialReturn){endTrial(false);resume();persist();return}
   if(trialActive)endTrial(false);front.release();dropInputs();locked=null;clearArrows();
   Object.assign(P,{x:0,y:0,z:5,hp:100,st:100,vy:0,evade:0,plunge:false,hurt:0,guard:0,inv:1,cool:0,swing:0,riposte:0,parry:0,slow:0});state.flasks=2;
   for(const f of foes){f.x=f.ox;f.z=f.oz;f.hp=f.max;f.phase='idle';f.time=.4}state.hp=100;resume();if(retry)startTrial();else{camYaw=0;P.dir=Math.PI;cameraTick(1)}persist();
  }
  const actions=inTrial?[['再战四阵',()=>revive(true)],[trialReturn?'返回冒险':'回铜帆港',()=>revive(false)]]:[['在港口醒来',()=>revive(false)]];
  panel('战斗结束',inTrial?'试炼暂歇':'灯火仍在',inTrial?'本次到达第 '+arenaRound+' 阵。重新敲锣会补满生命和药瓶。':'已取得的古钟、装备和宝箱都会保留。当前交战的敌人会恢复体力。',actions);
 }
 function aimDirection(){const c=Math.cos(P.aimPitch);return new T.Vector3(-Math.sin(camYaw)*c,Math.sin(P.aimPitch),-Math.cos(camYaw)*c)}
 function sight(candidates){
  cameraTick(0);const dir=aimDirection(),ray=new T.Ray(cam.position.clone(),dir),pt=new T.Vector3();let nearest=87;
  for(const f of candidates){const r=f.target?.67:f.boss?.82:.42,low=f.target?f.y-.66:f.y,high=f.target?f.y+.66:f.y+(f.height??(2.58*(f.m?.scale.y||1)));
   const box=new T.Box3(new T.Vector3(f.x-r,low,f.z-r),new T.Vector3(f.x+r,high,f.z+r));
   if(ray.intersectBox(box,pt))nearest=Math.min(nearest,pt.distanceTo(cam.position))}
  for(let d=1;d<nearest;d+=.5){ray.at(d,pt);if(pt.y<=W.ground(pt.x,pt.z)){nearest=d;break}}
  return ray.at(nearest,new T.Vector3());
 }
 // 人形 NPC 站位（相机贴脸保护用）：初始化末尾填入
 const HUMAN_NPCS=[];
// 把人形 NPC 的镜头推离逻辑抽成函数，方便单测（?debug 下可用 __mb.clampCam 直接验证）
function pushCamOutOfHumans(pos,yaw){
 for(const n of HUMAN_NPCS){
  let dx=pos.x-n.x,dz=pos.z-n.z,d=Math.hypot(dx,dz);
  if(d<.95){
   if(d<1e-3){dx=-Math.sin(yaw);dz=-Math.cos(yaw);d=1}
   const k=.95/d;pos.x=n.x+dx*k;pos.z=n.z+dz*k;
  }
 }
 return pos;
}
 function clipView(origin){
  const v=cam.position.clone().sub(origin),length=v.length(),steps=Math.ceil(length/.15);
  for(let i=1;i<=steps;i++){
   const k=i/steps,x=origin.x+k*v.x,y=origin.y+k*v.y,z=origin.z+k*v.z;
   if(y<W.ground(x,z)+.23||solidAt(x,z,y-.16,.23,.32)){
    cam.position.copy(origin).addScaledVector(v,Math.max(.01,(i-1)/steps));break;
   }
  }
  player.visible=cam.position.distanceTo(origin)>.92;
 }
 function cameraTick(dt){
  const fov=state.firstPerson?(P.aiming?57:75):57;
  if(cam.fov!==fov){cam.fov=fov;cam.updateProjectionMatrix()}
  const a=player.userData,handModel=!front.climbing()&&!P.glide;
  if(state.firstPerson){
   // 第一人称：身体留在场景里，只藏挡住视线的头和领口；手与武器交给手持视角模型，攀爬和滑翔时露出双臂
   player.visible=true;a.head.visible=false;a.cape.visible=false;
   if(a.neck)a.neck.visible=false;
   if(torso)torso.visible=false;
   a.arm.visible=!handModel;a.shieldArm.visible=!handModel;
   const pitch=P.aiming?P.aimPitch:eyePitch;
   const bob=grounded()?.023*Math.sin((P.gait||0)*2)*(P.pace||0):0;
   const eyeY=P.y+2.32+bob;
   cam.position.set(P.x,eyeY,P.z);
   const offset=front.climbing()?-.42:.30;
   for(let j=1;j<=6;j++){
    const x=P.x-Math.sin(front.climbing()?P.dir+Math.PI:camYaw)*offset*j/6;
    const z=P.z-Math.cos(front.climbing()?P.dir+Math.PI:camYaw)*offset*j/6;
    if(W.ground(x,z)>eyeY-.18||solidAt(x,z,eyeY-.16,.18,.32)||front.ores.some(o=>!o.tree&&o.g.visible&&eyeY>o.y-.2&&eyeY<o.y+o.height+.2&&Math.hypot(x-o.x,z-o.z)<o.radius+.18))break;
    cam.position.set(x,eyeY,z);
   }
   // 贴脸保护：镜头落进人形 NPC 头部半径内就沿水平方向推到 0.95 米外，避免整屏一张脸
   pushCamOutOfHumans(cam.position,camYaw);
   cam.rotation.set(pitch,camYaw,0,'YXZ');return;
  }
  a.head.visible=true;a.cape.visible=true;
  if(a.neck)a.neck.visible=true;
  if(torso)torso.visible=true;
  a.arm.visible=true;a.shieldArm.visible=true;
  if(P.aiming){const dir=aimDirection();cam.position.set(P.x+Math.sin(camYaw)*2.7+Math.cos(camYaw)*.81,P.y+2.13,P.z+Math.cos(camYaw)*2.7-Math.sin(camYaw)*.81);cam.position.y=Math.max(cam.position.y,W.ground(cam.position.x,cam.position.z)+.35);clipView(new T.Vector3(P.x,P.y+2.13,P.z));cam.lookAt(cam.position.clone().add(dir));return}let target=new T.Vector3(P.x,P.y+1.65,P.z);
  const r=camRange*Math.cos(camPitch);let desired=new T.Vector3(P.x+Math.sin(camYaw)*r,target.y+Math.sin(camPitch)*camRange,P.z+Math.cos(camYaw)*r);
  desired.y=Math.max(desired.y,W.ground(desired.x,desired.z)+1.2);
  // 相机避让石头：目标点脚边 1.2 米内探到实心件，就把相机水平推开最多 0.35 米，0.1 秒插值；只动相机，不影响移动
  let ax=0,az=0,nearSolid=false;
  for(let k=0;k<8;k++){const a=k*Math.PI/4,dx=Math.sin(a),dz=Math.cos(a);
   if(solidAt(desired.x+dx*.3,desired.z+dz*.3,desired.y-.2,.22,1.6)){ax-=dx;az-=dz;nearSolid=true}}
  if(nearSolid){const n=Math.hypot(ax,az)||1,px=ax/n,pz=az/n,k=1-Math.exp(-10*dt);
   desired.x+=px*.35*k;desired.z+=pz*.35*k;desired.y=Math.max(desired.y,W.ground(desired.x,desired.z)+1.2)}
  let limit=1;
  const dx=desired.x-target.x,dz=desired.z-target.z,dy=desired.y-target.y,span=dx*dx+dz*dz;
  for(const [x,z,r] of obstacles){const u=clamp(((x-target.x)*dx+(z-target.z)*dz)/(span||1),0,1);
   if(u>.04&&u<limit&&target.y+dy*u<W.ground(x,z)+5.8){
    const miss=Math.hypot(target.x+u*dx-x,target.z+u*dz-z),radius=r+.40;
    if(miss<radius)limit=Math.min(limit,Math.max(.22,u-Math.sqrt(radius*radius-miss*miss)/Math.sqrt(span||1)));
   }
  }
  const nearMine=P.x>187&&P.x<290&&Math.abs(P.z+36)<31;
  if(nearMine)for(let d=.06;d<limit;d+=.024){
   if(rail.blocked(target.x+dx*d,target.z+dz*d,target.y+dy*d)){limit=Math.max(.08,d-.035);break}
  }
  if(limit<1)desired.lerpVectors(target,desired,limit);
  cam.position.lerp(desired,nearMine&&limit<1?1:1-Math.exp(-(limit<1?30:14)*dt));if(screenKick>0){cam.position.x+=Math.sin(t*92)*screenKick;cam.position.y+=Math.cos(t*77)*screenKick*.5}clipView(target);cam.lookAt(target)}
 function askPointer(tries=0){if(touchDevice())return;if(document.pointerLockElement===canvas||!canvas.requestPointerLock)return;
  let r=null;try{r=canvas.requestPointerLock()}catch{}
  if(r&&r.catch)r.catch(()=>{});
  // 刚打开的页面窗口还没拿到焦点时，浏览器的锁定请求会直接失败；这里在用户点击后接着补几次
  if(tries<2)setTimeout(()=>{if(mode==='play'&&!paused&&!document.pointerLockElement)askPointer(tries+1)},420);
  else setTimeout(()=>{if(mode==='play'&&!paused&&!document.pointerLockElement)note('浏览器这次没允许锁定鼠标 · 再点一下画面或按 Esc 再继续',3.6)},460)}
 
// ── 触屏操作（iPad / 手机）：左摇杆走动、右半屏拖动转视角、右侧按键 ──
const touchVec={x:0,y:0};
let touchBuilt=false,touchPad=null;
window.__touchState=()=>({x:P.x,z:P.z,yaw:camYaw,pitch:camPitch,hp:P.hp,ox:touchVec.x,oy:touchVec.y,pad:!!touchPad&&!touchPad.hidden});
function touchUI(){
 if(touchBuilt){if(touchPad)touchPad.hidden=false;return}
 touchBuilt=true;
 const wrap=document.createElement('div');wrap.id='touch';
 const lookLayer=document.createElement('div');lookLayer.id='tlook';
 const stick=document.createElement('div');stick.id='tstick';stick.innerHTML='<i></i>';
 const knob=stick.querySelector('i');
 const btns=document.createElement('div');btns.id='tbtns';
 const mk=(label,cls)=>{const b=document.createElement('button');b.type='button';b.textContent=label;if(cls)b.className=cls;btns.appendChild(b);return b};
 const bJump=mk('跳跃','g1'),bRoll=mk('翻滚','g2'),bGuard=mk('持盾','g3'),bUse=mk('交互','g4'),bMenu=mk('菜单','g5'),bPot=mk('喝药','g6');
 wrap.appendChild(lookLayer);wrap.appendChild(stick);wrap.appendChild(btns);
 document.body.appendChild(wrap);touchPad=wrap;
 document.body.classList.add('touch');
 // 摇杆
 let sid=null,ox=0,oy=0,rad=44;
 const apply=e=>{
  const dx=clamp((e.clientX-ox)/rad,-1,1),dy=clamp((e.clientY-oy)/rad,-1,1);
  const len=Math.hypot(dx,dy),k=len>1?1/len:1;
  touchVec.x=dx*k;touchVec.y=-dy*k;
  knob.style.transform='translate('+(dx*k*rad)+'px,'+(dy*k*rad)+'px)';
 };
 stick.addEventListener('pointerdown',e=>{
  e.preventDefault();e.stopPropagation();sid=e.pointerId;
  try{stick.setPointerCapture(sid)}catch{}
  const r=stick.getBoundingClientRect();ox=r.left+r.width/2;oy=r.top+r.height/2;rad=r.width*.33;apply(e);
 });
 stick.addEventListener('pointermove',e=>{if(e.pointerId===sid){e.preventDefault();apply(e)}});
 const drop=e=>{if(e.pointerId!==sid)return;sid=null;touchVec.x=0;touchVec.y=0;knob.style.transform='translate(0,0)'};
 stick.addEventListener('pointerup',drop);stick.addEventListener('pointercancel',drop);stick.addEventListener('lostpointercapture',drop);
 // 右半屏拖动转视角（同时喂给划刀轨迹）
 let lid=null,lx=0,ly=0,tapT=0,tapD=0,holdT=0,holdMode=false;
const dot=document.createElement('div');dot.id='tdot';lookLayer.appendChild(dot);
const dotAt=(x,y)=>{dot.style.left=x+'px';dot.style.top=y+'px'};
const dotOff=()=>{dot.classList.remove('on');dot.style.opacity='0'};
lookLayer.addEventListener('pointerdown',e=>{
if(e.pointerId===sid)return;
e.preventDefault();
lid=e.pointerId;lx=e.clientX;ly=e.clientY;tapT=performance.now();tapD=0;holdMode=false;
try{lookLayer.setPointerCapture(lid)}catch{}
dotAt(e.clientX,e.clientY);dot.style.opacity='1';
clearTimeout(holdT);
holdT=setTimeout(()=>{
if(lid!==e.pointerId||holdMode||tapD>26)return;
holdMode=true;dot.classList.add('on');
if(mode==='play'&&!paused)pressAttack();
},1000);
});
lookLayer.addEventListener('pointermove',e=>{
if(e.pointerId!==lid)return;e.preventDefault();
const dx=(e.clientX-lx)*1.55,dy=(e.clientY-ly)*1.55;
tapD+=Math.hypot(e.clientX-lx,e.clientY-ly);
lx=e.clientX;ly=e.clientY;
dotAt(e.clientX,e.clientY);
if(mode==='play'&&!paused)look(dx,dy);
});
const endLook=e=>{
if(e.pointerId!==lid)return;
clearTimeout(holdT);
const t=performance.now()-tapT;
lid=null;
if(holdMode){holdMode=false;dotOff();if(mode==='play'&&!paused)releaseAttack();return}
dotOff();
if(t<1000&&tapD<26&&mode==='play'&&!paused){
 const oo=tapTarget(e.clientX,e.clientY);
 if(oo===false)return;
 if(oo){interactObject(oo);return}
 pressAttack();releaseAttack()
}
};
lookLayer.addEventListener('pointerup',endLook);
lookLayer.addEventListener('pointercancel',e=>{if(e.pointerId===lid){clearTimeout(holdT);lid=null;holdMode=false;dotOff();dropInputs()}});
lookLayer.addEventListener('lostpointercapture',e=>{if(e.pointerId===lid){clearTimeout(holdT);lid=null;holdMode=false;dotOff()}});
 // 按键：按下即触发，攻击/持盾按住生效，松手结算
 const hold=(b,down,up)=>{
  b.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{b.setPointerCapture(e.pointerId)}catch{};if(mode==='play'&&!paused)down()});
  const rel=e=>{e.preventDefault();e.stopPropagation();if(mode==='play')up()};
  b.addEventListener('pointerup',rel);b.addEventListener('pointercancel',rel);b.addEventListener('lostpointercapture',rel);
 };
 hold(bGuard,()=>raiseShield(),()=>{heldGuard=false;P.guard=0;if(state.firstPerson&&P.aiming)eyePitch=P.aimPitch;P.aiming=false;if(mode==='play')hud()});
 bJump.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();try{bJump.setPointerCapture(e.pointerId)}catch{};keys.add('Space');if(mode==='play'&&!paused)jump()});
 bJump.addEventListener('pointerup',e=>{e.preventDefault();e.stopPropagation();keys.delete('Space')});
 bJump.addEventListener('pointercancel',()=>keys.delete('Space'));
 bJump.addEventListener('lostpointercapture',()=>keys.delete('Space'));
 bRoll.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(mode==='play'&&!paused)evade()});
 bUse.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(mode==='play'&&!paused)interact()});
 bPot.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(mode==='play'&&!paused)heal()});
 bMenu.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(mode==='play'&&!paused)pauseMenu()});
 // 面板/暂停时把触屏层收起来，方便点按钮；回到游戏再显示
 const sync=()=>{
  if(!touchPad)return;
  const live=mode==='play'&&!paused&&P.hp>0;
  touchPad.hidden=!live;
  if(!live&&(touchVec.x||touchVec.y)){touchVec.x=0;touchVec.y=0;knob.style.transform='translate(0,0)'}
 };
 window.__fogbellTouchSync=sync;sync();setInterval(sync,250);
}
function begin(trial=false){if(mode!=='title')return;
  if(!trial&&!qualityAsked()){qualityNext=()=>begin(false);return qualityPanel()}
  mode='play';$('cover').hidden=true;$('hud').hidden=false;document.body.style.cursor='none';
  try{audioCtx=new(window.AudioContext||window.webkitAudioContext)();audioCtx.resume().catch(()=>{})}catch{}
  cameraTick(1);hud();askPointer();if(trial){trialReturn={x:P.x,z:P.z,hp:P.hp,st:P.st,dir:P.dir,flasks:state.flasks,yaw:camYaw,pitch:camPitch};startTrial()}else note(previous?'已读取上次冒险':'向前找守钟人，或沿南路去演武场',3.3)
  if(touchDevice()){touchUI();if(!trial&&!ipadNoticeShown()){ipadNoticeMark();note(ipadTxt('触屏操作已开启：左摇杆走动，点屏幕挥刀；点钟/门/宝箱会直接交互，按住 1 秒再滑是拖刀，直接滑是转视角','Touch controls on — stick to move, tap to attack, hold 1s then drag to slash, drag to look'),4.8)}}}
 $('start').textContent=previous?'继续冒险　↗':'启程　↗';$('start').onclick=()=>begin(false);$('trial').onclick=()=>begin(true);
 document.addEventListener('pointerlockchange',()=>{if(wasLocked&&!document.pointerLockElement&&mode==='play'&&!paused&&P.hp>0)pauseMenu();wasLocked=!!document.pointerLockElement});
 let wasLocked=false;
 // ── 划刀：按住左键滑出一段轨迹，松手后剑按这条轨迹挥出去 ──
 const swipeCanvas=$('swipe'),swipeCtx=swipeCanvas?swipeCanvas.getContext('2d'):null;
 let SWIPE_MAX=1.15,SWIPE_HOLD=1.15,SWIPE_MIN=.10,SWIPE_SPEED=1.25,SWIPE_ARC=.55,SWIPE_REACH=.55,SWIPE_POWER=.55,SWIPE_LUNGE=.22;
 // 手感参数都在这里，改完立刻生效，方便边玩边调
 window.swipeTuning={
  get max(){return SWIPE_MAX},set max(v){SWIPE_MAX=+v||SWIPE_MAX},
  get hold(){return SWIPE_HOLD},set hold(v){SWIPE_HOLD=+v||SWIPE_HOLD},
  get min(){return SWIPE_MIN},set min(v){SWIPE_MIN=+v||SWIPE_MIN},
  get speed(){return SWIPE_SPEED},set speed(v){SWIPE_SPEED=+v||SWIPE_SPEED},
  get arc(){return SWIPE_ARC},set arc(v){SWIPE_ARC=+v||SWIPE_ARC},
  get reach(){return SWIPE_REACH},set reach(v){SWIPE_REACH=+v||SWIPE_REACH},
  get power(){return SWIPE_POWER},set power(v){SWIPE_POWER=+v||SWIPE_POWER},
  get lunge(){return SWIPE_LUNGE},set lunge(v){SWIPE_LUNGE=+v||SWIPE_LUNGE},
 };
 let swipe=null,slashFx=null;
 function sizeSwipe(){if(!swipeCanvas)return;swipeCanvas.width=innerWidth;swipeCanvas.height=innerHeight}
 sizeSwipe();addEventListener('resize',sizeSwipe);
 // 剑尖跟鼠标：鼠标先到，剑尖按自己的速度追过去，追不上的那段就是刀光尾迹
 function updateSwipe(dt){
  if(!swipe||!swipe.on)return;
  const weapon=FieldGuide.weapons[state.bag.weapon],speed=SWIPE_SPEED/Math.max(.18,weapon.delay);
  const cx=swipe.cur[0],cy=swipe.cur[1],hx=swipe.head[0],hy=swipe.head[1];
  const dx=cx-hx,dy=cy-hy,d=Math.hypot(dx,dy),move=Math.min(d,speed*dt);
  if(move>.0004){
   const nx=hx+dx/(d||1)*move,ny=hy+dy/(d||1)*move;
   swipe.head=[nx,ny];swipe.len=Math.min(SWIPE_MAX,swipe.len+move);
   const a=Math.atan2(dy,dx);
   if(swipe.lastA!==null&&Math.abs(Math.atan2(Math.sin(a-swipe.lastA),Math.cos(a-swipe.lastA)))>2.1)swipe.rev=Math.min(3,swipe.rev+1);
   swipe.lastA=a;
   if(Math.abs(dx)>Math.abs(dy)){swipe.vertical=false;swipe.sign=dx>=0?1:-1}else{swipe.vertical=true;swipe.sign=dy>=0?1:-1}
   swipe.pts.push([nx,ny]);if(swipe.pts.length>72)swipe.pts.shift();
  }
 }
 function drawSwipe(){
  if(!swipeCtx)return;
  const w=swipeCanvas.width,h=swipeCanvas.height;
  swipeCtx.clearRect(0,0,w,h);
  const px=p=>[(p[0]*.5+.5)*w,(-p[1]*.5+.5)*h];
  // 松手后那一下：整条轨迹变成一道飞出去的刀光，0.26 秒内散掉
  if(slashFx){
   const k=1-(t-slashFx.t0)/slashFx.life;
   if(k<=0)slashFx=null;
   else{
    const pts=slashFx.pts;swipeCtx.lineCap='round';swipeCtx.lineJoin='round';
    swipeCtx.shadowBlur=22;swipeCtx.shadowColor='rgba(255,224,148,'+(.9*k).toFixed(3)+')';
    for(let i=1;i<pts.length;i++){
     const q=i/pts.length,a=px(pts[i-1]),b=px(pts[i]);
     swipeCtx.strokeStyle='rgba(255,'+Math.round(232-30*(1-q))+',150,'+(.55*k).toFixed(3)+')';
     swipeCtx.lineWidth=(7+16*slashFx.power)*k*(.45+.55*q);
     swipeCtx.beginPath();swipeCtx.moveTo(a[0],a[1]);swipeCtx.lineTo(b[0],b[1]);swipeCtx.stroke();
    }
    for(let i=1;i<pts.length;i++){
     const q=i/pts.length,a=px(pts[i-1]),b=px(pts[i]);
     swipeCtx.strokeStyle='rgba(255,255,248,'+(.85*k*k).toFixed(3)+')';
     swipeCtx.lineWidth=(1.4+3.2*slashFx.power)*k;
     swipeCtx.beginPath();swipeCtx.moveTo(a[0],a[1]);swipeCtx.lineTo(b[0],b[1]);swipeCtx.stroke();
    }
    swipeCtx.shadowBlur=0;
   }
  }
  if(!swipe||!swipe.on||swipe.pts.length<2)return;
  const pts=swipe.pts;
  swipeCtx.lineCap='round';swipeCtx.lineJoin='round';
  // 先描一层暗边，草地和天空上都看得见；再叠金白色的刀光
  for(let i=1;i<pts.length;i++){
   const k=i/pts.length,a=px(pts[i-1]),b=px(pts[i]);
   swipeCtx.strokeStyle='rgba(26,44,52,'+(.06+.18*k).toFixed(3)+')';swipeCtx.lineWidth=(4+11*k);
   swipeCtx.beginPath();swipeCtx.moveTo(a[0],a[1]);swipeCtx.lineTo(b[0],b[1]);swipeCtx.stroke();
  }
  swipeCtx.shadowBlur=16;swipeCtx.shadowColor='rgba(255,206,110,.95)';
  for(let i=1;i<pts.length;i++){
   const k=i/pts.length,a=px(pts[i-1]),b=px(pts[i]);
   swipeCtx.strokeStyle='rgba(255,'+Math.round(236-46*(1-k))+','+Math.round(146+52*k)+','+(.30+.62*k*k).toFixed(3)+')';
   swipeCtx.lineWidth=(3+9*k);swipeCtx.beginPath();swipeCtx.moveTo(a[0],a[1]);swipeCtx.lineTo(b[0],b[1]);swipeCtx.stroke();
  }
  for(let i=1;i<pts.length;i++){
   const k=i/pts.length,a=px(pts[i-1]),b=px(pts[i]);
   swipeCtx.strokeStyle='rgba(255,255,242,'+(.15+.7*k*k*k).toFixed(3)+')';
   swipeCtx.lineWidth=(1+2.4*k);swipeCtx.beginPath();swipeCtx.moveTo(a[0],a[1]);swipeCtx.lineTo(b[0],b[1]);swipeCtx.stroke();
  }
  swipeCtx.shadowBlur=0;
  const head=px(swipe.head),g=swipeCtx.createRadialGradient(head[0],head[1],1,head[0],head[1],17);
  g.addColorStop(0,'rgba(255,246,214,.95)');g.addColorStop(.45,'rgba(255,224,150,.45)');g.addColorStop(1,'rgba(255,224,150,0)');
  swipeCtx.fillStyle=g;swipeCtx.beginPath();swipeCtx.arc(head[0],head[1],17,0,6.2832);swipeCtx.fill();
  // 蓄力条：右边那道竖线表示这一刀能走多远（左边是盾）
  const k=swipe.len/SWIPE_MAX,bx=w-28;
  swipeCtx.strokeStyle='rgba(12,28,32,.45)';swipeCtx.lineWidth=6;swipeCtx.beginPath();swipeCtx.moveTo(bx,h*.5-70);swipeCtx.lineTo(bx,h*.5+70);swipeCtx.stroke();
  swipeCtx.strokeStyle='rgba(245,214,150,.92)';swipeCtx.lineWidth=6;swipeCtx.beginPath();swipeCtx.moveTo(bx,h*.5+70);swipeCtx.lineTo(bx,h*.5+70-140*k);swipeCtx.stroke();
 }
 function beginSwipe(){
  const form=FieldGuide.weapons[state.bag.weapon].form;
  swipeCtx&&swipeCtx.clearRect(0,0,swipeCanvas.width,swipeCanvas.height);
  swipe={on:true,t0:t,pts:[[0,0]],cur:[0,0],head:[0,0],len:0,rev:0,lastA:null,vertical:false,sign:1};
  return form;
 }
 function dropInputs(){P.aiming=false;keys.clear();heldGuard=false;P.guard=0;P.parry=0;P.charging=false;P.charge=0;bufferUntil=-1;P.pendingSwipe=null;P.swipeSpec=null;edgeTurn=0}
 function pressAttack(){
  if(paused||mode!=='play')return;if(heldGuard){parry();return}
  P.charging=true;P.charge=0;P.pendingSwipe=null;
  // 弓和钩索不划刀，按老规矩按下就射
  if(FieldGuide.weapons[state.bag.weapon].form==='bow'){if(!attack('light')&&P.cool<.23)bufferUntil=t+.23;return}
  beginSwipe();
 }
 function releaseAttack(){
  const sw=swipe;
  if(!P.charging&&!sw)return;
  P.charging=false;swipe=null;
  if(swipeCtx)swipeCtx.clearRect(0,0,swipeCanvas.width,swipeCanvas.height);
  if(sw&&sw.len>=SWIPE_MIN){
   // 滑得越远：攻击距离、伤害、前冲都往上走；来回搓的次数换成额外判定
   const spec={len:Math.min(1,sw.len/SWIPE_MAX),rev:sw.rev,vertical:sw.vertical,sign:sw.sign,hit:0};
   P.swipeSpec=spec;
   if(sw.pts.length>2)slashFx={pts:sw.pts.slice(),t0:t,life:.26,power:spec.len};
   if(P.cool<=.24&&P.evade<=0){P.cool=0;if(attack('light'))return}
   // 冷却还没走完或人在空中：把这条轨迹排进队列，一能动就照着它挥出去，不会白划
   P.swipeSpec=null;P.pendingSwipe=spec;bufferUntil=t+.6;
   return;
  }
  P.swipeSpec=null;
  // 没划（只按了一下）还是老规矩：按住够久是重击，点一下是轻击
  if(P.charge>=.46&&!heldGuard&&P.cool<=.24){P.cool=0;if(attack('heavy'))return}
  if(P.cool<=.24){P.cool=0;if(!attack('light')&&P.cool<.23)bufferUntil=t+.23}
  else if(P.cool<.23)bufferUntil=t+.23;
 }
 let edgeTurn=0;canvas.addEventListener('mouseleave',()=>{edgeTurn=0});
 function look(dx,dy){if(!locked&&!(swipe&&swipe.on))camYaw-=dx*.0032;if(P.aiming){P.aimPitch=clamp(P.aimPitch-dy*.0023,-1.28,1.25)}else if(state.firstPerson)eyePitch=clamp(eyePitch-dy*.0027,-1.42,1.38);else camPitch=clamp(camPitch+dy*.0027,.065,1.14);
  if(swipe&&swipe.on){swipe.cur[0]=clamp(swipe.cur[0]+dx/innerWidth*2.3,-.86,.86);swipe.cur[1]=clamp(swipe.cur[1]-dy/innerHeight*2.3,-.86,.86)}}
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 // Mouse events report each button transition even while the other button is held.
 canvas.addEventListener('mousedown',e=>{
  if(mode!=='play'||paused)return;e.preventDefault();
  if(e.button===0)pressAttack();else if(e.button===2)raiseShield();else if(e.button===1)toggleLock();
  if(!document.pointerLockElement)askPointer();
 });
 window.addEventListener('mouseup',e=>{if(e.button===0)releaseAttack();if(e.button===2){heldGuard=false;P.guard=0;if(state.firstPerson&&P.aiming)eyePitch=P.aimPitch;P.aiming=false;if(mode==='play')hud()}});
 // 点在画面任意位置（含 HUD 元素）都尝试锁定鼠标，省得还得先对准画布
 window.addEventListener('mousedown',()=>{if(mode==='play'&&!paused)askPointer()},{capture:true});
 document.addEventListener('mousemove',e=>{if(mode!=='play'||paused)return;
  if(document.pointerLockElement===canvas)look(e.movementX,e.movementY);
  else if(e.target===canvas){look(clamp(e.movementX,-85,85),clamp(e.movementY,-85,85));edgeTurn=e.clientX<15?1:e.clientX>innerWidth-15?-1:0}
 });
 canvas.addEventListener('wheel',e=>{e.preventDefault();camRange=clamp(camRange+Math.sign(e.deltaY)*.8,6,17)},{passive:false});
 window.addEventListener('keydown',e=>{if(mode==='title'){if(e.code==='Enter')begin();return}
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab'].includes(e.code))e.preventDefault();
  if(field.rebind(e))return;
  if(paused){if((e.code==='Tab'||e.code==='KeyB')&&!e.repeat&&modal.startsWith('行囊')){resume();return}if(!e.repeat&&(e.code==='Escape'||(e.code==='KeyM'&&modal==='雾钟群岛'))&&P.hp>0)resume();return}
  keys.add(e.code);if(e.repeat)return;
  if(e.code===viewKey){switchView();return}
  if(field.skillKey(e.code))return;
  switch(e.code){case 'Tab':case 'KeyB':field.pack();break;case 'KeyQ':field.coatWind();break;case 'KeyE':interact();break;case 'ShiftLeft':case 'ShiftRight':evade();break;case 'Space':jump();break;case 'KeyR':heal();break;case 'KeyM':mapPanel();break;case 'F3':note('坐标 x='+P.x.toFixed(1)+'  z='+P.z.toFixed(1)+'  y='+P.y.toFixed(1)+'  朝向 '+Math.round(camYaw*57.3)+'°',8);break;case 'Escape':pauseMenu();break;case 'KeyH':panel('剑谱','战斗手册',manual,[['合上',resume]]);break}});
 window.addEventListener('keyup',e=>{keys.delete(e.code)});
 function lostFocus(){dropInputs();if(mode==='play'&&P.hp>0&&!paused){persist();pauseMenu()}}
 window.addEventListener('blur',lostFocus);document.addEventListener('visibilitychange',()=>{if(document.hidden)lostFocus()});
 window.addEventListener('pagehide',()=>{if(mode==='play')persist()});
 function resize(){renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}resize();addEventListener('resize',resize);
 let air;
 const pennants=[];
 for(const [x,z,y,ang] of [[-3,-10,5.4,.12],[20,55,4.3,.12],[26,55,4.3,-.1],[50,67,7.2,.3],[-7,84,6.8,-.6],[-58,-35,8.5,.13],[44,-37,7.3,.17]]){
  W.part(scene,'cyl',0x624f3d,x,y/2+W.ground(x,z),z,.078,y,.078);
  const geo=new T.PlaneGeometry(1.9,2.5,5,9),attr=geo.attributes.position,base=attr.array.slice();
  const flag=new T.Mesh(geo,new T.MeshStandardMaterial({color:pennants.length%2?0x9e5040:0x34716f,side:T.DoubleSide,roughness:.95}));
  flag.position.set(x+.89,W.ground(x,z)+y-1.12,z);flag.rotation.y=ang;scene.add(flag);pennants.push({flag,attr,base});
 }
 const birdShape=new T.BufferGeometry();birdShape.setAttribute('position',new T.Float32BufferAttribute([-1.2,.1,0,-.43,.34,-.10,0,0,.18,0,0,.18,.43,.34,-.10,1.2,.1,0],3));
 const birdMat=new T.MeshBasicMaterial({color:0x68777b,side:T.DoubleSide});
 const birds=Array.from({length:7},()=>{const m=new T.Mesh(birdShape,birdMat);scene.add(m);return m});
 function atmosphere(){
  weatherClock.value=t;const cover=.39+.36*Math.sin(t*.025-.7);cloudCover.value=cover;
  light.intensity=2.28-cover*.53;scene.fog.density=.0037+cover*.0021;
  for(const [i,m] of birds.entries()){const a=t*(.045+i*.001)+i*.19;m.position.set(21+Math.sin(a)*41+i*.6,17+i*.76+Math.sin(t*.45+i)*.5,59+Math.cos(a)*33);m.rotation.y=a+Math.PI/2;m.scale.y=.76+.66*Math.sin(t*3.4+i)}
  for(const {attr,base,flag} of pennants){
   for(let j=0;j<attr.count;j++){const x=base[j*3],y=base[j*3+1],u=(1.25-y)/2.5;attr.setXYZ(j,x+u*.25*Math.sin(t*2+flag.position.x),y+.06*u*Math.sin(t*2.6+x),u*(.40*Math.sin(t*3.1+x*1.9+u*3)+u*.22))}
   attr.needsUpdate=true;
  }
  for(const npc of [smith,elder]){
   const m=npc.figure,a=m.userData,near=dist(npc,P)<6.2,smithing=npc===smith&&!near,beat=(Math.sin(t*3.6)+1)*.5;
   const yaw=near?face(npc,P):npc===smith?.82:.25;m.rotation.y+=diff(yaw,m.rotation.y)*.055;
   a.arm.rotation.x=smithing?-.36-1.20*beat:near?-.36+.18*Math.sin(t*2):- .16;
   a.head.rotation.y=.11*Math.sin(t*.95);a.body.rotation.x=smithing?.05+.09*beat:0;
   a.body.position.y=.019*Math.sin(t*2);a.cape.rotation.x=.1+.045*Math.sin(t*2.7);
  }
 }
 let last=performance.now(),uiIn=0;
 function frame(now){const dt=Math.max(0,Math.min((now-last)/1000,.072));last=now;
  budget.meter(now,mode==='play'&&!paused);
  if(!paused){t+=dt;atmosphere()}clockWater.value=t;flame.scale.y=.95+Math.sin(t*6.8)*.10;flame.rotation.y=Math.sin(t*3.8)*.19;gateStone.rotation.y=t*.42;
  air.update(t);
  if(mode==='title'){const phase=t*.033;cam.position.set(62+Math.sin(phase)*7,15+Math.sin(phase*.7)*2,105+Math.cos(phase)*7);cam.lookAt(11,4,58);
   player.position.set(0,0,5);for(const f of foes){f.sh.visible=false}}
  else if(!paused){
   const actionDt=hitPause>0?dt*.18:dt;hitPause=Math.max(0,hitPause-dt);screenKick=Math.max(0,screenKick-dt*.80);
   playerTick(actionDt);peak.tick(actionDt,t);field.tick(actionDt);front.tick(actionDt,t);rail.tick(actionDt,t);const foeDt=actionDt*(P.slow>0?.36:1);
   for(const f of foes){if(!paused)budget.tick(f,foeDt)}
   if(!paused)tickArrows(foeDt);
   if(!paused)denTick();
   if(trialActive&&!paused){
    if(W.inside(W.islands[5],P.x,P.z)>1.04)endTrial(false);
    else if(!foes.some(f=>f.zone===4&&f.alive)){
     roundDelay+=dt;
     if(roundDelay>=1.4){if(arenaRound===waves.length)endTrial(true);else{P.st=Math.min(100,P.st+28);nextWave()}}
    }
   }
   cameraTick(dt);uiIn-=dt;if(noticeTime>0&&(noticeTime-=dt)<=0)$('notice').textContent='';
   if(t-lastSave>3&&P.hp>0){persist();lastSave=t}}
  if(!paused)for(let i=particles.length-1;i>=0;i--){const q=particles[i];q.life-=dt;
   if(q.life<=0){scene.remove(q.m);if(q.ring){q.m.geometry.dispose();q.m.material.dispose()}particles.splice(i,1);continue}
   if(q.ring){q.m.scale.setScalar(.4+q.ring*(1-q.life/q.initial));q.m.material.opacity=q.life/q.initial}
   else{q.m.position.x+=q.x*dt;q.m.position.y+=q.y*dt;q.m.position.z+=q.z*dt;q.y-=9*dt}}
  budget.draw(mode==='title');
  if(mode==='play'&&!paused&&uiIn<=0){hud();uiIn=.09}
  updateMeadow(cam);followShadow(P.x,P.z);sky.position.copy(cam.position);updateSwipe(dt);drawSwipe();if(post&&state.quality!=='fast')post.render(scene,cam,drawHands);else{renderer.render(scene,cam);drawHands()}requestAnimationFrame(frame)}
 const field=createExpedition({T,W,scene,state,P,player,foes,interactives,object,label,panel,resume,note,persist,spark,sound,active,setFoeHp,grounded,face,dist,diff,clamp,
  viewKey,sight,gale:()=>air.burst(P.x,P.y,P.z,t),yaw:()=>camYaw,pitch:()=>camPitch,time:()=>t,locked:()=>locked,move:movement,step:stepPlayer,
  clearGuard:()=>{heldGuard=false;P.guard=P.parry=0},pause:()=>paused});
 const front=Frontier.make({W,scene,P,state,object,label,interactives,note,panel,resume,persist,spark,sound});
 const updateMeadow=Wilds.meadow(scene,W,weatherClock);
 const rail=Railway.create({T,W,scene,P,state,object,interactives,label,note,persist,spark,panel,resume,face});
 const peak=EmberPeak.create({T,W,scene,P,state,object,interactives,label,note,persist,spark,field,rail,panel,resume,foes});
 const denTick=StoneDens.encounter({foes,P,note,ring,state,persist,chime});
 air=Wilds.wind(scene,W);
 // 人形 NPC 一律带碰撞箱：港口三人 + 野外五名向导 + 三位委托人，全部不能穿过去
 // 人形 NPC 一律带碰撞箱：港口两人 + 野外五名向导 + 三位委托人，全部不能穿过去（半径 0.50/0.52，08:08 管理批准上调）
 for(const n of [elder,smith])W.solid(n.x,n.z,n.y-.35,n.y+2.5,.78,.78,0,true);
 for(const o of interactives)if(o.type==='guide'||o.type==='errand')W.solid(o.x,o.z,o.y-.35,o.y+2.5,.74,.74,0,true);
 // 人形 NPC 站位表：相机贴到脸上时按这个推回去（0.52/0.50 半径时镜头会卡进 NPC 头里）
 for(const n of [elder,smith])HUMAN_NPCS.push({x:n.x,z:n.z});
 for(const o of interactives)if(o.type==='guide'||o.type==='errand')HUMAN_NPCS.push({x:o.x,z:o.z});
 const budget=FrameBudget.start({cam,P,foes,W,renderer,state,active,foeTick,locked:()=>locked});
 // 渲染剔除登记：玩家、影子、天空、兽（含警示圈）由各自逻辑管可见性，其余静态件整组交给帧预算剔除
 const noCull=new Set([player,pShadow,sky,rail.cart.g,...peak.carts.map(c=>c.car)]);
 for(const f of foes){noCull.add(f.m);noCull.add(f.sh);noCull.add(f.warn)}
 const keepFar=new Set();
 for(const o of interactives)if(o.type==='temple'||o.type==='summit')keepFar.add(o.g);
 budget.track(scene,noCull,keepFar);
 applyQuality();
 if(location.search.includes('debug')){window.__look={renderer,scene,light,cam,T,budget,sun:light,hemi:scene.children.find(o=>o.isHemisphereLight)};window.__mb={P,interactives,cam:()=>cam,tap:tapTarget,io:interactObject,state,mode:()=>mode,humans:HUMAN_NPCS,clampCam:pushCamOutOfHumans};}
 requestAnimationFrame(frame);
})();

