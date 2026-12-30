'use strict';
function freeYard({$,L,T,studio,act,icon,fx,say,modal,shut,confirmAction,start,save,safeName}){
 const G=GridKit,key='xsz.torque.yard.4';
 let file={};try{file=JSON.parse(localStorage.getItem(key)||localStorage.getItem('xsz.torque.yard.2')||'{}')||{}}catch{}
 let b=G.valid(file.board)?file.board:{},ammo=Number.isFinite(file.ammo)?Math.min(24,Math.max(0,Math.floor(file.ammo))):0;
 const defs=Object.create(null),past=[],future=[];
 for(const [k,obj] of Object.entries(file.defs||{}))if(safeName(k)&&G.valid(obj)&&Object.keys(obj).length)defs[k]=obj;
 let info=G.audit(b,L),cat=0,preview=false,tool='deck',guide=false,tilt=false,stamping='',selectFrom=-1,marking=false,storage=true;
 let area=Math.max(G.sizeFor(b),[0,1,2].includes(file.area)?file.area:0),level=info.top,lines=true,spot=-1,gearDir='y',shaftDir='auto';
 const groups=[['底盘','Base'],['动力','Motor'],['传动','Gears'],['储能','Energy'],['挂件','Tools']];
 const palette=[['deck','wheel','seat','armor'],['motor','inlet','out','axle'],['small','mid','large','shaft'],['bin','crystal'],G.tools];
 const names={
 armor:['护板','Guard'],deck:['车架板','Deck'],wheel:['车轮','Wheel'],seat:['驾驶座','Cockpit'],motor:['动力核心','Motor'],inlet:['进料口','Inlet'],out:['输出口','Output'],axle:['驱动桥','Axle'],
 small:['12 齿','12 teeth'],mid:['20 齿','20 teeth'],large:['28 齿','28 teeth'],shaft:['传动轴','Shaft'],bin:['储能箱','Storage'],crystal:['爆能块','Charge'],
 drill:['钻头','Drill'],magnet:['电磁铁','Magnet'],pulse:['脉冲环','Pulse ring'],erase:['拆除','Erase']
 };
 const tips={
 armor:['点空格制作，点车架切换材质。每块挡一次红球，每局恢复。','Tap to build or toggle a guard. Blocks one orb per run.'],
 deck:['点空格铺车架，再点顶面叠一层。侧视可点侧面延伸。','Tap to build, then tap the top to stack. In Orbit, tap a side to extend.'],
 wheel:['点车架左右的空格，一行一对。轮距、轴距由你定。','Tap empty cells on both sides of the deck. Make a pair on each axle.'],
 seat:['在空车架上安装驾驶座和方向盘。','Choose an empty deck cell for the cockpit.'],
 motor:['成品核心占一格。上方接进料口，侧面接输出口。','One sealed motor. Place the inlet on top and the output on a neighboring tile.'],
 inlet:['点动力核心，装在顶部。储能箱从这个入口向外延伸。','Tap the motor itself. Storage expands sideways from this port.'],
 out:['在核心旁的车架上接输出口，不可斜接。','Use a deck cell beside the motor, not diagonal.'],
 axle:['点后轮之间的空板、齿轮或轴。装上驱动桥后，两侧车轮同步接通。','Tap a deck, gear or shaft between rear wheels to connect both hubs.'],
 shaft:['自动轴可转弯。直轴只沿所选方向传动。再点已有轴可调整。','Auto turns corners. Fixed shafts run on one axis. Tap again to reorient.'],
 bin:['在进料口旁的空板拼箱格。每格 4 块，越大越重。','Join cells to the inlet. Each stores 4 charges and adds weight.'],
 crystal:['点箱格放入虚构的爆能块。每块供能约 20 秒，试车按出发配置重置。','Tap a cell to load fictional charges. About 20 s per block. Trials reset to the bench load.'],
 pulse:['在车架上装脉冲环，再合成脉冲弹。试车时按住发射。','Install a pulse ring and craft orbs. Hold Fire in the arena.'],
 magnet:['装在空车架上，进入磁力回收任务。','Fit to a free deck tile for salvage.'],
 drill:['放在空车架上，推荐靠车头。可采集矿石。','Mount near the front for mining.'],
 erase:['点中哪格拆哪格，先取出爆能块，再拆上层和底板。','Tap to remove one layer. Recover charges first, then equipment and deck.']
 };
 const symbols={armor:'armor',deck:'a0',wheel:'a1',seat:'a4',motor:'a2',inlet:'down',out:'next',axle:'shift',shaft:'shift',bin:'split',crystal:'a2',pulse:'focus',magnet:'magnet',drill:'drill'};
 const driveNames=()=>[L('穿越峡谷','Canyon sprint'),L('矿石开采','Rock breaker'),L('磁力回收','Steel salvage'),L('无人车对抗','Drone arena')];
 const kit=$('yard');
 function store(){
  try{localStorage.setItem(key,JSON.stringify({board:b,ammo,defs,area}));storage=true}catch{storage=false}
  $('saved').textContent=storage?L('✓ 自由模式 · 本机保存','✓ Local build'):L('本次会话','Session only')
 }
 function record(next,rounds=ammo,h=level){
  if(!G.valid(next))return say(L('检查核心、车桥和挂件是否重复。','Check for duplicate motor, axle or tool.'));
  past.push([b,ammo,level]);if(past.length>160)past.shift();future.length=0;b=next;ammo=rounds;level=h;refresh();fx(410,.063)
 }
 function rewind(from,to){
  if(!from.length)return;
  to.push([b,ammo,level]);[b,ammo,level]=from.pop();area=Math.max(area,G.sizeFor(b));cancel();refresh();fx(330)
 }
 function cancel(){spot=-1;preview=false;studio.yard.wear(false);marking=false;selectFrom=-1;stamping=''}
 function refresh(){
  preview=false;info=G.audit(b,L);studio.layout(b,info);store();update()
 }
 function button(id,s,cls=''){return '<button class="'+cls+'" id="'+id+'">'+s+'</button>'}
 function look(){
  const issue=info.issues.find(o=>o.tool===tool&&o.cell!=null)||info.issues[0];
  const point=marking?selectFrom:stamping?-1:spot>=0?spot:issue?.cell??-1;
  studio.gridView(area,level,lines,point)
 }
 function setLevel(h){
  level=clamp(h,0,G.H-1);spot=-1;update()
 }
 function space(){
  const min=G.sizeFor(b);
  const labels=[L('标准','Standard'),L('加宽','Wide'),L('巨型','XL')];
  modal(L('建造范围','Build volume'),'<p>'+L('扩大场地保留原坐标。已有零件超出范围时无法缩小。','Expand without moving parts. All parts must fit to shrink.')+'</p>'+
   G.sizes.map(([w,d],i)=>button('size'+i,'<span>'+labels[i]+'　'+w+' × '+d+' × '+G.H+'</span>'+(i===area?'✓':i<min?'—':'›'),'issue'+(i===area?' selectedSize':''))).join(''),'3D / GRID');
  G.sizes.forEach((_,i)=>{
   $('size'+i).disabled=i<min;
   act('size'+i,()=>{shut();area=i;store();resetView(tilt)})
  })
 }
 function dir(){return tool==='shaft'?shaftDir:gearDir}
 function directions(){return tool==='shaft'?['auto',...G.axes]:G.axes}
 function orient(a){
  if(tool==='shaft')shaftDir=a;else gearDir=a;
  update()
 }
 function shortcut(k){
  if(k==='PageUp')setLevel(level+1);
  else if(k==='PageDown')setLevel(level-1);
  else if(k==='KeyR'&&(G.gear(tool)||tool==='shaft')){
   const a=directions();orient(a[(a.indexOf(dir())+1)%a.length])
  }else if(k==='Escape'&&(marking||stamping)){cancel();update()}
  else return false;
  return true
 }
 function bar(){
  const [w,d]=G.sizes[area],cut=level<info.top;
  return '<div id="levelbar"><div class="stepswitch"><button id="lower" aria-label="'+L('下一层','Layer down')+'" '+(!level?'disabled':'')+'>−</button>'+
   '<button id="allLevels" class="'+(cut?'cut':'')+'" title="'+L('显示全车','Show all layers')+'">'+(cut?L('剖面 ','Cut '):L('层 ','L'))+(level+1)+' / '+G.H+'</button>'+
   '<button id="higher" aria-label="'+L('上一层','Layer up')+'" '+(level===G.H-1?'disabled':'')+'>＋</button></div>'+
   button('volume',w+'×'+d+' ⤢')+
   '<button id="trace" aria-pressed="'+lines+'">'+icon('shift')+L('传动线','Flow')+'</button></div>'
 }
 function axisButtons(){
  if(marking||stamping||!G.gear(tool)&&tool!=='shaft')return '';
  const labels=tool==='shaft'?{auto:L('自动','Auto'),x:L('左右 X','X'),y:L('上下 Y','Y'),z:L('前后 Z','Z')}:{y:L('平放 Y','Flat Y'),x:L('侧立 X','Side X'),z:L('正立 Z','Front Z')};
  return '<div id="axisOptions">'+directions().map(a=>'<button data-axis="'+a+'" aria-pressed="'+(dir()===a)+'">'+labels[a]+'</button>').join('')+'</div>'
 }
 function update(){
  look();
  $('undo').disabled=!past.length;$('redo').disabled=!future.length;$('clear').disabled=!Object.keys(b).length&&!ammo;
  const q=info.issues[0],gearTip=L('相邻同向，齿数和 40。选方向后点已有齿轮转向。R 切换。','Match axes and 40 teeth total. Tap an existing gear to reorient. R cycles.');
  const msg=marking?(selectFrom<0?L('点第一个角，可切层选另一个角。','Tap one corner. Change layer for a 3D selection.'):L('从 '+G.name(selectFrom)+' 到哪里？点对角保存。','Tap the opposite corner from '+G.name(selectFrom))):stamping?L('点目标区域左上角调用 ','Tap top left to call ')+stamping+'()':tips[tool]?T(tips[tool]):gearTip;
  const guards=tool==='armor'&&!marking&&!stamping;
  const status=q?q.text:L('连接完成，可以试车。','Connected. Ready to drive.');
  const list=palette[cat].map(t=>'<button data-p="'+t+'" class="'+(!marking&&!stamping&&tool===t?'picked':'')+'">'+icon(symbols[t]||'a3')+T(names[t])+'</button>').join('');
  const last=$('yardscroll')?.scrollTop||0;
  kit.innerHTML='<aside id="workpanel"><nav id="categories">'+groups.map((g,i)=>'<button data-cat="'+i+'" class="'+(cat===i?'picked':'')+'">'+icon(['a0','a2','a3','split','a5'][i])+T(g)+'</button>').join('')+'</nav>'+
   '<div id="yardscroll"><div id="palette">'+list+'</div>'+axisButtons()+'<p id="how">'+msg+'</p>'+
   (guards?'<div id="guards"><span>'+icon('armor')+L('护板 ','Guard ')+info.armor.length+'/'+G.maxArmor+'</span><button id="wear" aria-pressed="'+preview+'" '+(info.armor.length?'':'disabled')+'>'+(preview?L('恢复外观','Restore'):L('预览破损','Show wear'))+'</button></div>':
   '<div id="metrics"><span>'+L('能量 ','Fuel ')+'<b>'+info.fuel+'/'+info.bins.length*4+'</b></span><span>'+L('弹量 ','Orbs ')+'<b>'+ammo+'</b></span><span>'+L('齿比 ','Ratio ')+'<b>'+(info.power.length?info.ratio.toFixed(2):'—')+'</b></span></div>')+
   (cat===4||cat===3?button('craft',L('合成脉冲弹 · 1 块换 4 枚','Craft · 1 charge → 4 orbs')):'')+
   '</div><button id="warnings" class="'+(q?'fault':'good')+'"><span>'+(q?'◇ '+info.issues.length+' · ':'✓ ')+status+'</span> ›</button>'+
   '<p class="muted" id="yardfoot">'+L('拖动旋转 · 双指或右键平移 · 滚轮缩放','Drag to orbit · Two fingers or right drag to pan')+'</p>'+
   '<div id="benchbar">'+button('erase',icon('clear')+T(names.erase),tool==='erase'&&!stamping&&!marking?'picked':'')+button('viewplan',tilt?L('俯视','Top'):L('侧视','Orbit'))+button('guide',guide?L('隐藏图','Hide'):L('参考图','Guide'),guide?'picked':'')+'</div></aside>'+
   bar()+'<output id="coord" hidden></output><div id="boardkeys">'+button('zin','＋')+button('top',icon('focus'))+button('zout','−')+'</div>'+
   ((marking||stamping)?button('cancelStamp',L('取消选区','Cancel'),'floating'):'');
  $('yardscroll').scrollTop=last;
  if(guide)$('guide').title=L('参考图可关闭，不会安装任何零件。','Guide never installs parts.')
 }
 function craft(){
  if(ammo>=24)return say(L('弹仓已满。','Orb rack full.'));
  const i=info.bins.find(j=>b[j].bin>0);
  if(i==null)return say(L('先给储能箱装入爆能块。','Load a storage cell first.'));
  if(info.fuel<=1)return say(L('要给发动机留下 1 块。请再装一块。','Keep 1 charge for the motor. Load another.'));
  record({...b,[i]:{...b[i],bin:b[i].bin-1}},ammo+4);say(L('已合成 4 枚脉冲弹','Crafted 4 pulse orbs'))
 }
 function choose(c,t=palette[c][0],target=-1){cat=c;tool=t;cancel();if(t==='wheel'||t==='axle')level=0;
  if(target>=0){level=G.Y(target);spot=target;studio.view(10);tilt=false}
  update();$('yardscroll').scrollTop=0}
 function diagnose(){
  const items=info.issues.map((o,i)=>button('go'+i,'<span>'+T(groups[o.group])+' · '+o.text+'</span> ›','issue')).join('');
  modal(L('装配检查','Inspection'),items||'<p>'+L('动力和储能都已接通。','All checks passed.')+'</p>','WORKSHOP / 04');
  info.issues.forEach((o,i)=>act('go'+i,()=>{shut();choose(o.group,o.tool,o.cell)}))
 }
 function resetView(side=false){tilt=side;studio.view(side?11:10);studio.yard.hover(-1);update()}
 kit.onclick=e=>{
  const t=e.target.closest('button');if(!t)return;
  if(t.dataset.cat!==undefined)return choose(+t.dataset.cat);
  if(t.dataset.axis)return orient(t.dataset.axis);
  if(t.dataset.p)return choose(cat,t.dataset.p);
  switch(t.id){
   case 'higher':setLevel(level+1);break;
   case 'lower':setLevel(level-1);break;
   case 'allLevels':setLevel(info.top);break;
   case 'volume':space();break;
   case 'trace':lines=!lines;update();break;
   case 'wear':preview=!preview;studio.yard.wear(preview);update();break;
   case 'erase':choose(cat,tool==='erase'?palette[cat][0]:'erase');break;
   case 'guide':guide=!guide;if(guide){level=0;resetView()}studio.yard.guide(guide);update();if(guide)help(true);break;
   case 'warnings':diagnose();break;
   case 'viewplan':resetView(!tilt);break;
   case 'zin':studio.zoom(.85);break;
   case 'zout':studio.zoom(1.176);break;
   case 'top':resetView();break;
   case 'cancelStamp':cancel();update();break;
   case 'craft':craft();break
  }
 };
 function help(plan=false){
  const guideText=L('这只是一种布局，照图要自己逐格搭。上方为车头。','One possible layout. Place each part yourself. Front faces up.');
  modal(plan?L('参考图 · 无人车挑战','Arena blueprint'):L('自由搭建','Free build'),
  (plan?'':'<div class="steps quick">'+[
   L('立体搭建 · 用车架板点顶面向上搭。点层数两侧的 − / ＋ 切层，上层暂时隐藏。点层数看整车。','Stack decks on top. Use − / + or Page Down / Up to slice. Tap the layer number to see the whole build.'),
   L('传动 · Y 平放，X 侧立，Z 正立。并排齿轮轴向相同且合计 40 齿才会啮合。同轴叠放保持转速，用自动轴转弯。','Gears lie flat on Y or stand on X and Z. Match axes and 40 teeth per pair. Coaxial gears keep speed. Auto shafts turn corners.'),
   L('后轮 · 可以把驱动桥直接装在两轮之间的齿轮或轴上。青线表示接通，橙线表示待接。点装配检查定位。','Fit the drive axle on a gear or shaft between rear wheels. Mint shows a connected path, amber a gap. Tap an issue to locate it.'),
   L('场地 · 点击尺寸扩大。双指或右键平移，捏合或滚轮缩放。','Tap the dimensions to expand. Pan with two fingers or right drag. Pinch or scroll to zoom.')
  ].map(t=>'<p>'+t+'</p>').join('')+'</div>')+
  '<p>'+guideText+'</p><div id="blueprint">'+G.range.map(i=>{
   const v=G.sample[i];return '<span class="'+(v?.wheel?'tyre':v?.part||v?.bin!==undefined?'detail':v?'pad':'')+'">'+(v?G.name(i):'')+'</span>'
  }).join('')+'</div>'+
  '<div class="steps">'+[
   L('① C2 到 E7 铺满 18 块车架板，B3、F3、B7、F7 放轮子。驾驶座放 C5。','① Deck C2 to E7. Wheels B3, F3, B7, F7. Cockpit C5.'),
   L('② D2 放核心，进料口点在核心上。D3 接输出口，D7 装驱动桥。','② Motor and inlet both at D2. Output D3. Axle D7.'),
   L('③ D4 和 D5 分别放 12 齿、28 齿。D6 装传动轴。','③ Place 12 T at D4, 28 T at D5, shaft at D6.'),
   L('④ C2、C3 拼箱，选爆能块点箱格装填。每格最多 4 块。','④ Storage at C2 and C3. Select charge and tap to load, up to 4 per cell.'),
   L('⑤ E2 装脉冲环。合成 3 次共 12 枚，留几块供能，再点试车。','⑤ Pulse ring E2. Craft 12 orbs in 3 taps, keep fuel, then Drive.'),
   L('可选 · 底盘里选护板，点车架换材质。蓝色护板每块挡一次红球，最多 4 块。每局恢复。','Optional · Base → Guard. Tap deck tiles to switch materials. Up to 4 blue tiles block one orb each and reset every run.'),
   L('方向键或 WASD 驾驶，空格用挂件。新模式按实际齿比单挡传动。','WASD or arrows to drive, Space for tools. One gear ratio in free build.')
  ].map(t=>'<p>'+t+'</p>').join('')+'</div><div class="actions">'+button('got',L('开始搭建','Build'),'primary')+'</div>','DESIGN / 07');
  act('got',shut)
 }
 function region(a,c){
  return Object.fromEntries(Object.entries(b).filter(([j])=>(G.X(j)-G.X(a))*(G.X(j)-G.X(c))<=0&&(G.Z(j)-G.Z(a))*(G.Z(j)-G.Z(c))<=0&&(G.Y(j)-G.Y(a))*(G.Y(j)-G.Y(c))<=0))
 }
 const origin=obj=>[Math.min(...Object.keys(obj).map(G.X)),Math.min(...Object.keys(obj).map(G.Z)),Math.min(...Object.keys(obj).map(G.Y))];
 function define(obj){
  if(!Object.keys(obj).length)return say(L('选区是空的','Empty selection'));
  modal(L('保存自造组件','Save a module'),'<p>'+L('保留零件、层高和轴向。装填物与弹药不复制。','Stores parts, heights and axes. Charges and ammunition are not copied.')+'</p><div class="row">def <input id="name" maxlength="24" type="text" value="module_'+(Object.keys(defs).length+1)+'">()</div><p id="why" class="warn"></p><div class="actions">'+button('storeDef',L('保存定义','Save definition'),'primary')+'</div>','def / '+Object.keys(obj).length);
  act('storeDef',()=>{
   const n=$('name').value.trim();
   if(!safeName(n)||defs[n]){$('why').textContent=L('换个未用过的函数名，可用汉字、字母、数字、下划线。','Choose a new identifier. Letters, digits and _ only.');return}
   defs[n]=Object.fromEntries(Object.entries(obj).map(([k,c])=>[k,c.bin!==undefined?{...c,bin:0}:c]));store();shut();say(n+'() ✓')
  })
 }
 function library(){
  modal(L('自由搭建 · 函数库','Build functions'),'<p class="muted">'+L('点两个对角框选，可以切层。调用时点左上角，组件从当前层向上搭。','Choose opposite corners, switching layers as needed. Place the saved volume at its top-left cell on the current layer.')+'</p><div class="actions">'+button('area',L('框选定义','Select area'))+button('whole',L('保存整车','Save vehicle'),'primary')+'</div>'+
  Object.keys(defs).map((n,j)=>'<div class="row">'+button('call'+j,'▶ '+n+'() · '+Object.keys(defs[n]).length,'mono')+button('del'+j,icon('clear'),'danger')+'</div>').join(''),'def / GRID');
  $('area').disabled=$('whole').disabled=!Object.keys(b).length;
  act('area',()=>{shut();cancel();marking=true;resetView()});act('whole',()=>define(b));
  Object.keys(defs).forEach((n,j)=>{
   act('call'+j,()=>{shut();cancel();stamping=n;resetView()});
   act('del'+j,()=>confirmAction(L('删除定义？','Delete definition?'),n+'()',()=>{delete defs[n];store()}))
  })
 }
 function stamp(i){
  const d=defs[stamping],next={...b},[x,z,h]=origin(d);let highest=level;
  for(const [k,p] of Object.entries(d)){
   const u=G.X(k)+G.X(i)-x,w=G.Z(k)+G.Z(i)-z,j=G.id(u,w,G.Y(k)+level-h);
   if(!G.inside(j,area)||next[j]&&!(next[j].deck&&!next[j].part&&next[j].bin===undefined&&p.deck))return say(L('超出边界或与已有零件重叠。','Out of bounds or occupied.'));
   if(G.Y(j)>0&&(p.wheel||p.bridge||p.part==='axle'))return say(L('带车轮或驱动桥的组件只能装在第 1 层。','Wheels and drive axles require layer 1.'));
   highest=Math.max(highest,G.Y(j));
   next[j]=next[j]?.armor?{...p,armor:true}:{...p}
  }
  if(G.list(next,'armor').length>G.maxArmor)return say(L('调用后护板会超过 4 块。','That build would exceed 4 guards.'));
  if(!G.valid(next))return say(L('已有同类核心、驱动桥或挂件，换个选区。','That would duplicate a unique part.'));
  if(highest>0){
   const copy=new Set(G.ids(next).filter(j=>G.Y(j)&&!b[j]?.deck));
   const q=[...copy].filter(j=>G.around(j).some(k=>next[k]?.deck&&!copy.has(k)));
   for(const j of q)if(copy.delete(j))for(const k of G.around(j))if(copy.has(k))q.push(k);
   if(copy.size)return say(L('组件要贴住现有车架。','Attach the module to the frame.'))
  }
  cancel();record(next,ammo,highest)
 }
 function pickCell(x,y){
  const part=marking||stamping?'plane':!tilt?'plane':tool==='deck'?'face':tool==='wheel'?'plane':'solid';
  const i=studio.gridHit(x,y,part);
  if(i<0||marking||stamping)return i;
  if(tool==='deck'&&part==='plane'&&b[i]?.deck){
   const j=G.move(i,0,0,1);
   return j<0?-3:j
  }
  return i
 }
 function candidate(i){
  const t=G.gear(tool)&&G.gear(b[i]?.part)?b[i].part:tool;
  return G.place(b,i,t,L,dir())
 }
 function hover(x,y){
  const i=pickCell(x,y),label=$('coord');
  if(!label)return;
  label.hidden=i<0;
  if(i<0){studio.yard.hover(-1);return}
  const check=marking||stamping?null:candidate(i),ok=!check?.error;
  const rotor=!marking&&!stamping&&(G.gear(tool)||tool==='shaft');
  const teeth=G.gear(b[i]?.part)||G.gear(tool);
  const txt=G.name(i)+'  ·  '+(check?.error|| (marking?L('选取','Select'):stamping?stamping+'()':T(names[G.gear(tool)&&teeth&&G.gear(b[i]?.part)?b[i].part:tool])+(rotor?' / '+dir().toUpperCase():'')));
  if(label.textContent!==txt)label.textContent=txt;
  label.classList.toggle('blocked',!ok);
  studio.yard.hover(i,ok,rotor?dir():null,teeth)
 }
 function tap(x,y){
  const i=pickCell(x,y);
  if(i===-3)return say(L('已到第 10 层。点 − 向下编辑。','Layer 10 is the ceiling. Press − to edit below.'));
  if(i===-2)return say(L('已到边界或相邻面被占用。可点尺寸扩展场地。','Edge reached or face blocked. Tap dimensions to expand.'));
  if(i<0)return;
  if(marking){
   if(selectFrom<0){selectFrom=i;update();return}
   const d=region(selectFrom,i);cancel();update();define(d);return
  }
  if(stamping)return stamp(i);
  const next=candidate(i);
  if(next.error){say(G.name(i)+' · '+next.error);return}
  spot=-1;
  const h=G.Y(i);
  const show=tool==='erase'&&h>0&&!G.ids(next.out).some(j=>G.Y(j)===h)?h-1:h;
  record(next.out,ammo,show)
 }
 function show(){
  kit.hidden=false;document.body.classList.add('lab');cancel();refresh();resetView();studio.yard.guide(guide)
 }
 function hide(){kit.hidden=true;document.body.classList.remove('lab')}
 function clear(){confirmAction(L('新建车辆？','New vehicle?'),L('清空当前装配台和弹仓，保留函数库。可撤销。','Clear the build and ammo. Functions are kept. You can undo.'),()=>{cancel();record({},0,0);choose(0)})}
// Trials
 function missions(best){
  if(info.issues.length)return diagnose();
  const desc=[L('依次穿过六道门','Pass six gates'),L('用钻头开采三处矿石','Drill three ore deposits'),L('用电磁铁回收四个钢箱','Recover four crates'),L('击停三辆无人车，躲开红色光球','Disable 3 drones. Dodge the red orbs.')];
  modal(L('自由试车','Proving ground'),'<p class="muted">'+L('按工坊装载开始每局，能源和弹药在局内消耗。','Each run starts with your bench load. Fuel and ammo deplete during play.')+'</p>'+
   [3,0,1,2].map(i=>{
    const lock=i&&info.tool!==i,low=i===3&&ammo===0;
    return '<button class="mission" data-mission="'+i+'">'+icon(['flag','drill','magnet','focus'][i])+'<div><b>'+driveNames()[i]+'</b> '+(Number.isFinite(best[i])?best[i].toFixed(2)+' s':'')+'<span>'+desc[i]+'</span></div>'+(lock?L('装','Fit ')+T(names[G.tools[i-1]]):low?L('合成','Craft'):icon('next'))+'</button>'
   }).join(''),'TW–04 / '+info.fuel+' ◆ '+ammo+' ◎'+(info.armor.length?'  '+info.armor.length+' ▣':''));
  kit.ownerDocument.querySelectorAll('[data-mission]').forEach(o=>o.onclick=()=>{
   const i=+o.dataset.mission;shut();
   if(i&&i!==info.tool||i===3&&!ammo){choose(4,G.tools[i-1]);say(i===3&&info.tool===3?L('点击合成脉冲弹。','Craft orbs first.'):L('请选择空车架放置挂件。','Select a free deck cell to mount it.'));return}
   start(i)
  })
 }
 function spec(){
  const r=info.ratio,weight=Math.max(.73,info.mass/48);
  return {grip:.77,wheelbase:clamp((info.rows.at(-1)-info.rows[0])*.77,2.3,6.16),ratio:r,vmax:Math.min(31,25/Math.sqrt(r))/Math.pow(weight,.21),accel:8*Math.sqrt(r)/weight}
 }
 function launch(v,i){
  hide();studio.layout(b,info,true);
  v.capacity=info.fuel*20;v.battery=v.capacity;v.arms=ammo;v.shield=100;v.cool=0;v.damage=0;
  if(i===3){
   studio.yard.fight();v.spent=[];v.shots=[];v.rings=[];
   v.foes=[[0,-19],[-16,-42],[13,-61]].map(([x,z],i)=>({x,z,baseX:x,baseZ:z,a:0,hp:3,cd:3.6+i*1.2}));
   v.pickups=[[-8,-8],[8,-24],[-7,-37],[12,-49],[-7,-66]].map(([x,z])=>({x,z}));
  }
  $('change').hidden=true;$('tool').hidden=!info.tool;
  $('tool').textContent=[L('工具','Tool'),L('钻孔','Drill'),L('磁吸','Magnet'),L('发射','Fire')][info.tool]
 }
 function point(v){
  const alive=v.foes.filter(e=>e.hp>0);
  return alive.sort((a,c)=>Math.hypot(a.x-v.x,a.z-v.z)-Math.hypot(c.x-v.x,c.z-v.z))[0]
 }
 function defeat(v,reason,back,retry){
  v.finished=true;
  modal(L('本次试车结束','Trial over'),'<p>'+reason+'</p><div class="actions">'+button('returnlab',L('回工坊','Workshop'))+button('retrylab',L('再试一次','Retry'),'primary')+'</div>','TW–04');
  act('returnlab',back);act('retrylab',retry);act('x',back)
 }
 function step(v,dt,end,back,retry){
  if(!v.started)return;
  v.battery=Math.max(0,v.battery-dt*(.42+Math.abs(v.speed)*.043+(v.tool?.31:0)));
  if(v.battery<=0)return defeat(v,L('能源耗尽。可以多拼几个箱格，再装填。','Out of power. Expand and fill more storage cells.'),back,retry);
  if(!v.foes)return;
  v.cool=Math.max(0,v.cool-dt);v.damage=Math.max(0,v.damage-dt);
  const wave=(x,z,enemy=false)=>v.rings.push({x,z,enemy,age:0});
  function fire(a,dx,dz,enemy){
   const dist=Math.hypot(dx,dz),len=enemy?dist:Math.min(32,dist),speed=enemy?6.9:26;
   v.shots.push({x:a.x,z:a.z,y:1.55,enemy,dx:dx/(dist||1)*speed,dz:dz/(dist||1)*speed,life:len/speed,age:0});
  }
  const target=point(v);
  if(v.tool&&v.arms>0&&v.cool<=0&&target){
   let dx=target.x-v.x,dz=target.z-v.z;
   const d=Math.hypot(dx,dz);
   if((-dx*Math.sin(v.yaw)-dz*Math.cos(v.yaw))<d*.78){dx=-Math.sin(v.yaw)*26;dz=-Math.cos(v.yaw)*26}
   fire(v,dx,dz,false);v.cool=.48;v.arms--;fx(470,.161)
  }
  v.foes.forEach((e,i)=>{
   if(!e.hp)return;
   const dx=v.x-e.x,dz=v.z-e.z,d=Math.hypot(dx,dz)||.01;
   e.a=Math.atan2(dx,dz);
   const k=d>31?0:d>16?2.36:d<6?-2.8:0;
   e.x=clamp(e.x+(k*dx/d+Math.cos(v.time*.814+i*2)*1.45)*dt,-26,26);
   e.z=clamp(e.z+(k*dz/d+Math.sin(v.time*.93+i)*.92)*dt,-84,10);
   e.cd-=dt;
   if(d<26&&e.cd<=0){fire(e,dx,dz,true);e.cd=3.85+i*.16}
  });
  for(const o of v.pickups)if(!o.used&&Math.hypot(v.x-o.x,v.z-o.z)<3.7){
   o.used=true;v.arms+=4;v.shield=Math.min(100,v.shield+15);v.battery=Math.min(v.capacity,v.battery+17);fx(920,.2);wave(o.x,o.z)
  }
  for(const s of v.shots){
   s.age+=dt;s.x+=s.dx*dt;s.z+=s.dz*dt;
   s.y=1.24+(s.enemy?.25:2.67)*Math.sin(Math.PI*s.age/Math.max(.001,s.life));
   const hit=Math.hypot(s.x-v.x,s.z-v.z);
   if(s.enemy&&hit<1.92||s.age>=s.life){
    s.spent=true;wave(s.x,s.z,s.enemy);
    if(s.enemy){
     if(hit<2.68){
      const tile=info.armor[v.spent.length];
      if(tile!==undefined){
       v.spent.push(tile);v.blockUntil=v.time+1.5;fx(644,.12)
      }else{v.shield-=20;v.damage=.33;fx(103,.27)}
     }
    }else for(const e of v.foes)if(e.hp&&Math.hypot(s.x-e.x,s.z-e.z)<5.32){
     e.hp--;fx(225,.17);
     if(!e.hp){v.step++;studio.burst(e.x,e.z);wave(e.x,e.z)}
    }
   }
  }
  v.shots=v.shots.filter(s=>!s.spent);v.rings=v.rings.filter(w=>(w.age+=dt)<.56);
  if(v.step===3)return end();
  if(v.shield<=0)return defeat(v,L('护盾耗尽。移动躲开红球，青色补给能恢复护盾。','Shield offline. Dodge red pulses and collect cyan supplies.'),back,retry);
  if(!v.arms&&!v.shots.some(s=>!s.enemy)&&v.pickups.every(o=>o.used))return defeat(v,L('脉冲弹已用完。回工坊多合成一些。','Out of orbs. Craft more at the bench.'),back,retry)
 }
 function hud(v,a){
  $('current').textContent=v.speed<-.15?'R':info.ratio.toFixed(2)+'×';
  $('battery').textContent='◆ '+Math.ceil(v.battery/20)+' / '+info.fuel+(v.foes?'   ◈ '+Math.max(0,v.shield)+'%   ◎ '+v.arms+(info.armor.length?'   ▣ '+(info.armor.length-v.spent.length)+'/'+info.armor.length:''):'');
  $('flash').style.opacity=v.damage>0?v.damage*1.84:0;
  if(!v.foes)return;
  $('power').firstChild.style.transform='scaleX('+Math.max(0,v.shield/100)+')';
  const locked=a.d<32&&Math.abs(a.angle)<.674;
  $('tool').classList.toggle('locked',locked&&v.arms>0);
  $('driveTip').hidden=false;
  $('driveTip').textContent=v.time<v.blockUntil?G.name(v.spent.at(-1))+L(' 护板已抵挡 · 剩余 ',' blocked · left ')+(info.armor.length-v.spent.length):!v.arms?L('开向青色补给，恢复 4 枚','Drive to cyan supply · +4'):locked?L('目标锁定 · 按住发射 / 空格','Locked · Hold Fire / Space'):a.d>32?L('靠近至 32 米内','Close to 32 m'):L('转向箭头，躲开红球','Face the target · Dodge red')
 }
 function clamp(n,a,b){return Math.min(b,Math.max(a,n))}
 return {show,hide,clear,help,missions,library,launch,point,spec,step,hud,tap,update,resetView,
  present:()=>Object.keys(b).length>0,undo:()=>rewind(past,future),redo:()=>rewind(future,past),
  tool:()=>info.tool,hover,shortcut,leave(){studio.yard.hover(-1);if($('coord'))$('coord').hidden=true},
  turn(){studio.yard.hover(-1);if($('coord'))$('coord').hidden=true;if(!tilt){tilt=true;$('viewplan').textContent=L('俯视','Top')}}
 }
}
