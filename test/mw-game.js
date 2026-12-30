'use strict';
(()=>{
const $=s=>document.getElementById(s),$$=s=>Array.from(document.querySelectorAll(s)),act=(id,fn)=>$(id).onclick=fn;
const {parts,slots,chapters,required,missing,mismatch,remove,apply,valid,specs,ratio}=TW;
const free=new URLSearchParams(location.search).get('classic')!=='1';
const storeKey=free?'xsz.torque.2':'xsz.torque.1';
let saved={},en=false,muted=false,canSave=true;
try{saved=JSON.parse(localStorage.getItem(storeKey)||'{}')||{};en=(saved.lang||localStorage.getItem('xzLang2'))==='en';muted=!!saved.muted}catch{canSave=false}
const L=(cn,eng)=>en?eng:cn,T=pair=>pair[+en];
const safeName=n=>typeof n==='string'&&/^[\p{L}_][\p{L}0-9_]{0,23}$/u.test(n)&&!['__proto__','constructor','prototype','def','return','class','for','while','if'].includes(n);
let build=valid(saved.build)?saved.build:{},defs=Object.create(null),best=Array.isArray(saved.best)?saved.best.slice(0,4):[],undo=[],redo=[];
for(const [n,d] of Object.entries(saved.defs||{}))if(safeName(n)&&d&&Object.keys(d).length&&Object.entries(d).every(([k,v])=>parts.includes(slots[k])&&slots[k].choices.includes(v)))defs[n]=d;
let mode='home',selected='left',option=1,gear=1,running=true,exploded=false,all=false,toastTimer;
const dialogs=$('dialog'),canvas=$('world');
let studio;
try{studio=makeStudio(canvas)}catch(e){
 console.error(e);$('headline').textContent=L('3D 启动失败，请使用支持 WebGL 的浏览器，开启硬件加速后重试。','WebGL did not start. Enable hardware acceleration and reload.');$('begin').textContent=L('重试','Retry');act('begin',()=>location.reload());$('demo').hidden=true;return
}
function save(){
 try{localStorage.setItem(storeKey,JSON.stringify({lang:en?'en':'zh',muted,build,defs,best}));canSave=true}
 catch{canSave=false}
 $('saved').textContent=canSave?L('✓ 已在本机保存','✓ Saved locally'):L('仅本次有效','Session only');
}
let ctx;
function fx(f=420,d=.08){
 if(muted)return;
 try{
  ctx ||= new AudioContext();if(ctx.state==='suspended')ctx.resume();
  const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();o.type='triangle';o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(f*.41,t+d);
  g.gain.setValueAtTime(.095,t);g.gain.exponentialRampToValueAtTime(.001,t+d);o.connect(g).connect(ctx.destination);o.start();o.stop(t+d+.01)
 }catch{}
}
// Low, filtered exhaust pulses follow the simulated four-stroke firing rate.
let motorSound;
function engineSound(){
 const enabled=ctx&&!muted&&mode==='drive'&&v&&!v.finished&&!dialogs.open&&!document.hidden;
 if(!enabled){
  if(motorSound){motorSound.o.stop();motorSound=null}
  return
 }
 if(!motorSound){
  const o=ctx.createOscillator(),g=ctx.createGain(),lp=ctx.createBiquadFilter();
  o.type='sawtooth';lp.type='lowpass';g.gain.value=0;o.connect(lp).connect(g).connect(ctx.destination);
  o.start();motorSound={o,g,lp}
 }
 const {o,g,lp}=motorSound,t=ctx.currentTime;
 o.frequency.setTargetAtTime(27+v.rpm*(free?4:build.block)/120,t,.048);
 lp.frequency.setTargetAtTime(v.tool?830:down('up')?436:196,t,.048);
 g.gain.setTargetAtTime(v.cut>0?.007:v.tool?.034:down('up')?.037:.016,t,.055)
}
function say(msg){$('toast').textContent=msg;$('toast').style.opacity=1;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').style.opacity=0,2500)}
const paths={
 home:'M3 11 12 3 21 11V21H3ZM8 21V13H16V21',undo:'M9 4 3 10 9 16 M3 10H15A6 6 0 0 1 21 16V20',redo:'M15 4 21 10 15 16M21 10H9A6 6 0 0 0 3 16V20',
 clear:'M3 6H21 M9 6V3H15V6 M6 6 7 21H17L18 6 M10 10V17M14 10V17',help:'M12 22A10 10 0 1 0 12 2 10 10 0 1 0 12 22 M9 9A3 3 0 1 1 14 11L12 13V14 M12 17V17.3',
 full:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15',sound:'M3 9H7L12 5V19L7 15H3Z M16 8Q20 12 16 16M19 5Q25 12 19 19',mute:'M3 9H7L12 5V19L7 15H3Z M16 9 22 15M22 9 16 15',
 next:'M3 12H21M14 5 21 12 14 19',shift:'M4 8 8 4 12 8M8 4V19M12 16 16 20 20 16M16 20V5',
 split:'M2 8 12 3 22 8 12 13ZM2 12 12 17 22 12M2 16 12 21 22 16',
 focus:'M3 9V3H9M15 3H21V9M21 15V21H15M9 21H3V15M12 8V16M8 12H16',
 play:'M7 4 20 12 7 20Z',pause:'M8 5V19M16 5V19',
 car:'M3 11 6 5H18L21 11V19H3ZM3 11H21M6 15H8M16 15H18M6 19V21M18 19V21',
 flag:'M5 22V3M5 4Q9 1 13 4T21 4V14Q17 17 13 14T5 14',
 retry:'M3 11A9 9 0 1 1 5 18M3 5V11H9',
 left:'M14 5 6 12 14 19M6 12H21',right:'M10 5 18 12 10 19M18 12H3',down:'M5 12 12 19 19 12M12 19V3',up:'M5 12 12 5 19 12M12 5V21',
 armor:'M12 2 21 5V11Q21 18 12 22Q3 18 3 11V5ZM8 11 11 14 16 9',
 a0:'M6 2V22M18 2V22M6 5H18M6 19H18M6 8 18 16M6 16 18 8',
 a1:'M12 22A10 10 0 1 0 12 2 10 10 0 1 0 12 22 M12 18A6 6 0 1 0 12 6 6 6 0 1 0 12 18 M12 10V14M10 12H14',
 a2:'M2 9H5L8 6H16V9H19V17H16L14 19H8L5 16H2ZM9 3H15M12 3V6 M22 10V16 M9 11H13L11 15',
 a3:'M12 4A8 8 0 1 0 12 20 8 8 0 1 0 12 4 M12 9A3 3 0 1 0 12 15 3 3 0 1 0 12 9 M12 1V4M12 20V23M1 12H4M20 12H23M4 4 6 6M18 18 20 20M4 20 6 18M18 6 20 4',
 a4:'M12 22A10 10 0 1 0 12 2 10 10 0 1 0 12 22M3 10H21M3 12Q11 11 11 21M21 12Q13 11 13 21',
 a5:'M20 8A6 6 0 0 1 13 15L7 21A3 3 0 0 1 3 17L9 11A6 6 0 0 1 16 4L12 8 16 12Z',
 magnet:'M3 4H9V14A3 3 0 1 0 15 14V4H21V14A9 9 0 1 1 3 14ZM3 9H9M15 9H21',
 drill:'M3 5V19L22 12ZM8 7 6 18M13 9 11 16M18 11 16 14'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" aria-hidden="true"><path d="'+paths[k]+'"/></svg>';
function label(id,key,title,show=false){
 const el=$(id);el.innerHTML=(key?icon(key):'')+(show?'<span>'+title+'</span>':'');el.title=title;el.setAttribute('aria-label',title)
}
const yard=freeYard({$,L,T,studio,act,icon,fx,say,modal,shut,confirmAction,start,save,safeName});
const titles=()=>[L('穿越峡谷','Canyon sprint'),L('矿石开采','Rock breaker'),L('磁力回收','Steel salvage'),...(free?[L('无人车对抗','Drone arena')]:[])];
const objectives=()=>[free?L('按顺序驶过六道门。','Pass six gates in order.'):L('按顺序驶过 6 道门，直道换二挡。','Pass all 6 gates in order. Shift up on straights.'),L('把钻尖对准 3 处矿石，靠近后按住钻孔。','Aim at 3 ore deposits. Hold Drill at close range.'),L('靠近 4 个钢箱，按住磁吸拉到车头。','Pull 4 crates to the front with the magnet.'),L('靠近并对准无人车，按住发射。青色补给可补弹，红球会消耗护盾。','Face drones and hold Fire. Collect cyan supplies. Dodge red shots.')];
function labels(){
 document.documentElement.lang=en?'en':'zh-CN';document.title=L('扭矩工坊 · TORQUE WORKS','Torque Works · XSZ Games');
 for(const [id,key,a,b] of [['undo','undo','撤销','Undo'],['redo','redo','重做','Redo'],['clear','clear','新建车辆','New build'],['help','help','帮助','Tips'],['audio',muted?'mute':'sound','音效','Sound'],['full','full','全屏','Full screen'],['retry','retry','重新起跑','Restart'],['pause','pause','暂停','Pause'],['focus','focus','镜头归位','Reset view']])label(id,key,L(a,b));
 $('lang').textContent=L('EN','中');
 document.querySelector('.kicker').lastChild.textContent=free?' 3D GARAGE · V4':' GARAGE 07';
 $('classic').textContent=free?L('经典拼装 · 原存档 ↗','Classic · old save ↗'):L('立体造车 v4 ↗','3D build v4 ↗');
 $('classic').href=free?'motorworks.html?v=4&classic=1':'motorworks.html?v=4';
 $('brand').title=mode==='home'?L('测试站','Playtests'):L('游戏首页','Title');
 $('library').title=L('定义、调用零件组合','Define or call a build');
 $('title').innerHTML=L('扭矩工坊','TORQUE <br>WORKS');
 $('headline').innerHTML=L('从第一根纵梁，到第一声轰鸣。<br>亲手造一辆能越野、能采矿的车。','From the first rail to the first rev.<br>Build a machine for the canyon.');
 $('begin').innerHTML=(Object.keys(build).length?L('继续造车','Continue'):L('开始造车','Start building'))+icon('next');
 if(free){
  $('headline').innerHTML=L('逐层搭车架，横放或竖装齿轮。<br>让动力穿过车身，带动后轮。','Stack the frame. Turn the gears.<br>Run power through to the rear wheels.');
  $('begin').innerHTML=(yard.present()?L('继续搭建','Continue'):L('自由造车','Free build'))+icon('next');
 }
 label('demo','split',exploded?L('合拢样车','Assemble'):L('拆解样车','Explode'),true);
 $('modelText').textContent=L('四缸 · 两挡 · 螺旋钻','4 CYL / 2 SPEED / AUGER');
 label('drive','flag',L('试车','Drive'),true);
 label('all','car',L('整车','Car'),true);
 label('split','split',L('拆解','Explode'),true);
 $('pin').title=L('安装当前零件','Install selected part');
 for(const el of $$('[data-hold]')){
  let k=el.dataset.hold;if(k==='tool')continue;
  el.innerHTML=icon(k)+(k==='up'?L('油门','Gas'):k==='down'?L('刹 / 倒','Brake'):'');el.setAttribute('aria-label',k)
 }
 $('plus').title=L('放大','Zoom in');$('minus').title=L('缩小','Zoom out');
 if(!document.documentElement.requestFullscreen)$('full').hidden=true;
 save()
}
function buttons(){
 label('run',running?'pause':'play',running?L('暂停','Stop'):L('运转','Run'),true);
 $('gear').innerHTML=icon('shift')+gear+L(' 挡','');
 $('gear').title=L('换挡','Shift');$('gear').disabled=!build.dog;
 $('split').classList.toggle('on',exploded);$('all').classList.toggle('on',all);
 $('undo').disabled=!undo.length;$('redo').disabled=!redo.length;
 $('clear').disabled=!Object.keys(build).length;
 const b=specs(build,gear),done=required.filter(p=>build[p.id]).length;
 $('readout').innerHTML=L('装配','FIT')+' <b>'+done+' / '+required.length+'</b>'+(build.dog?' · '+b.ratio.toFixed(2)+'∶1 · '+Math.round(b.torque)+' N·m':'');
}
function view(showAll=false){
 all=showAll;exploded=false;studio.view(showAll?7:slots[selected].group+1);buttons()
}
function render(added=''){
 const p=slots[selected],group=p.group,k=p.id,installed=build[k],others=parts.filter(o=>o.group===group),need=missing(build,p),bad=mismatch(build,k,option);
 $('tabs').innerHTML=chapters.map((c,i)=>'<button data-tab="'+i+'" class="'+(i===group?'on ':'')+(parts.filter(q=>q.group===i).every(q=>build[q.id])?'done':'')+'">'+icon('a'+i)+T(c)+'</button>').join('');
 $('chapter').textContent='0'+(group+1)+'  /  '+T(chapters[group]);
 $('fraction').textContent=others.filter(q=>build[q.id]).length+' / '+others.length;
 $('slots').innerHTML=others.map((o,j)=>'<button class="'+(o===p?'on ':'')+(build[o.id]?'done':'')+'" data-slot="'+o.id+'"><span>'+(build[o.id]?'✓':String(j+1).padStart(2,'0'))+'</span>'+T(o.name)+'</button>').join('');
 const item=$('slots').querySelector('.on');$('slots').scrollLeft=item.offsetLeft-$('slots').offsetLeft-5;
 $('partName').textContent=T(p.name);
 $('variants').innerHTML=p.choices.length<2?'':p.choices.map(n=>{
  let title=k==='block'?n+L(' 缸',' cyl'):group===1?(n===1?L('公路胎','Road'):L('越野胎','Off-road')):k==='tool'?(n===1?L('钻头','Drill'):L('电磁铁','Magnet')):k==='cab'?T([['琥珀黄','Amber'],['朱红','Red'],['青绿','Teal'],['蓝','Blue']][n-1]):n+L(' 齿',' T');
  return '<button title="'+title+'" aria-label="'+title+'" data-var="'+n+'" class="'+(n===option?'on':'')+'">'+(k==='cab'?'<span class="swatch" style="background:'+['#ffb31a','#e24535','#14bdaa','#5197ee'][n-1]+'"></span>':title)+'</button>'
 }).join('');
 $('tip').textContent=T(p.lesson);
 let calc='';
 if(need.length)calc=L('先装 ','Fit first · ')+need.map(n=>T(slots[n].name)).join(' · ');
 else if(bad)calc=k.startsWith('pin')?L('先拆下对应的从动轮，再更换主动轮。','Remove the matching driven gear before swapping this driver.'):L('齿数之和应为 40。需要 ','Sum must be 40. Choose ')+bad+L(' 齿',' teeth');
 else if(/^gear|^pin/.test(k)){
  const i=k.slice(-1),a=k.startsWith('pin')?option:build['pin'+i],b=40-a;
  calc=L('主动 ','Driver ')+a+' T → '+L('从动 ','Driven ')+b+' T  /  '+(b/a).toFixed(2)+'∶1'
 }else if(k==='dog'&&installed)calc=[1,2].map(n=>n+L('挡 ',' · ')+ratio(build,n).toFixed(2)+'∶1').join('   /   ');
 $('calc').textContent=calc;$('calc').className='mono'+(bad||need.length?' bad':'');$('calc').hidden=!calc;
 $('defchapter').hidden=!others.some(o=>build[o.id]);$('defchapter').textContent=L('保存本组为 def','Save group as def')+'  ( )';
 $('actions').innerHTML=(installed?'<button id="remove" class="danger">'+icon('clear')+L('拆下','Remove')+'</button>':'')+'<button class="primary" id="fit"></button>';
 let txt=need.length?L('去装','Go to')+' '+T(slots[need[0]].name):bad?(k.startsWith('pin')?L('查看从动轮','View driven'):L('改为 ','Select ')+bad+L(' 齿',' T')):!installed?L('安装','Install'):installed!==option?L('更换','Replace'):ready()?L('选择任务','Missions'):L('下一件','Next part');
 $('fit').innerHTML=txt+icon('next');act('fit',fit);
 if(installed)act('remove',detach);
 studio.build(build,k,option,false,added);buttons()
}
function pick(id,forced=false,added=''){
 const p=slots[id],old=slots[selected];
 selected=id;option=build[id]||p.choices[0];
 if(id==='pin2'&&!build.pin2)option=22;
 if(id.startsWith('gear')&&!build[id]&&build['pin'+id.slice(-1)])option=40-build['pin'+id.slice(-1)];
 if(p.group===1&&!build[id]&&p.choices.length>1)option=build.lf||build.rf||1;
 if(id==='block'&&!build[id])option=4;
 const fresh=forced||old.group!==p.group;
 render(added);if(fresh)view();$('editor').scrollTop=0
}
const firstGap=()=>required.find(p=>!build[p.id]);
const ready=()=>!firstGap()&&valid(build);
function inGroup(g){
 return (parts.find(o=>o.group===g&&!build[o.id])||parts.find(o=>o.group===g)).id
}
function changeBuild(b){
 if(!valid(b))throw Error('Invalid build');
 undo.push(build);if(undo.length>90)undo.shift();redo=[];build=b;save();fx(630)
}
function advance(added=''){
 const g=slots[selected].group;
 const next=parts.find(p=>p.group===g&&!build[p.id]&&!missing(build,p).length)||required.find(p=>!build[p.id]);
 if(!next){
  pick(added||selected,false,added);view(true);
  if(added)say(L('装配完成！可以试车或安装工具。','Ready! Drive or add a tool.'));
  else missions();
  return
 }
 const finished=added&&g!==next.group&&[2,3].includes(g)&&parts.filter(p=>p.group===g).every(p=>build[p.id]);
 if(finished){
  pick(added,false,added);
  say(T(chapters[g])+L('完成，可以存为 def 或继续',' complete. Save a def or continue.'));
 }else pick(next.id,false,added)
}
function fit(){
 const p=slots[selected],need=missing(build,p),bad=mismatch(build,selected,option);
 if(need.length)return pick(need[0],true);
 if(bad){if(selected.startsWith('pin'))return pick('gear'+selected.slice(-1));option=bad;render();return}
 if(build[selected]===option)return ready()?missions():advance();
 changeBuild({...build,[selected]:option});
 if(p.group===5||p.choices.length>1&&ready()){pick(selected,false,selected);view(true);say(L('已安装 ','Installed · ')+T(p.name))}
 else advance(selected)
}
function detach(){
 const rest=remove(build,selected),n=Object.keys(build).length-Object.keys(rest).length;
 const perform=()=>{changeBuild(rest);pick(selected,true)};
 if(n===1)return perform();
 confirmAction(L('拆下关联零件','Remove connected parts'),L('会同时拆下依赖它的零件，共 ','This removes dependent parts too. Total parts · ')+n+L(' 件。可撤销。','. You can undo.'),perform)
}
function undoRedo(from,to){if(!from.length)return;to.push(build);build=from.pop();save();pick(firstGap()?.id||'cab',true);fx(330)}
function setMode(m){document.body.dataset.mode=mode=m;release();if(m!=='drive')engineSound();$('pin').hidden=true;studio.size();$('toast').style.opacity=0}
function home(){
 yard.hide();
 setMode('home');running=true;gear=1;exploded=false;
 studio.roadMode(false);studio.build(TW.sample,'',1,true);studio.view(0);labels()
}
function workshop(id){
 setMode('build');studio.roadMode(false);running=true;gear=1;labels();
 if(free){yard.show();return}
 pick(id||firstGap()?.id||'cab',true);if(ready()&&!id)view(true)
}
// Dialogs
function shut(){dialogs.close();release()}
function modal(title,html,tag='TORQUE WORKS'){
 release();$('sheet').innerHTML='<div class="tag">'+tag+'</div><div class="inline"><h2 class="grow">'+title+'</h2><button id="x" aria-label="Close">✕</button></div>'+html;
 act('x',shut);if(!dialogs.open)dialogs.showModal();engineSound();$('sheet').scrollTop=0
}
function confirmAction(title,detail,yes){
 modal(title,'<p>'+detail+'</p><div class="actions"><button id="no">'+L('取消','Cancel')+'</button><button id="yes" class="primary">'+L('确定','Confirm')+'</button></div>');
 act('no',shut);act('yes',()=>{shut();yes()})
}
function help(){
 if(free)return yard.help(false);
 modal(L('从零造车','Build from scratch'),[
 [L('装配台','Workbench'),L('按章节选零件，点安装或模型上的 ＋。拖动旋转，双指或滚轮缩放。点已安装零件可以检查、更换或拆下。','Select a part and press Install or tap + on the model. Drag to orbit and pinch or scroll to zoom. Select fitted parts to inspect or remove.')],
 [L('变速箱','Gearbox'),L('每对齿轮合计 40 齿。装好接合套后可以换挡。显示的扭矩是理想化的变速箱输出估计值，未计损耗。','Fit pairs of 40 teeth total. Shift after adding the sleeve. Torque is an idealized gearbox output before losses.')],
 ['def my_engine()',L('把自己装的零件存为函数。新建车辆会保留函数库，调用时需要先装好依赖。这里只执行拼装组合，不运行任意 Python。','Save your own parts as a function. Definitions survive new builds. Install prerequisite parts before calling. This is a build language, not a Python runtime.')],
 [L('试车','Driving'),L('方向键或 WASD 驾驶，刹停后按住下箭头倒车。E 换挡，空格使用工具，Esc 暂停。手机可以同时按多个键。','Arrows or WASD to drive. Hold brake to reverse. E shifts, Space powers tools and Esc pauses. Touch controls support multiple fingers.')],
 [L('存档','Local save'),canSave?L('本浏览器自动保存一辆车、函数库和最快成绩。清除站点数据会移除存档。','One build, your functions and best times are stored in this browser. Clearing site data removes them.'):L('本机存储被禁用，关闭页面会丢失进度。','Storage unavailable. Progress lasts for this session.')]
 ].map(([n,t])=>'<h3>'+n+'</h3><p class="muted">'+t+'</p>').join(''))
}
function code(name,obj){
 return 'def '+name+'():\n'+parts.filter(p=>obj[p.id]).map(p=>'    fit("'+p.id+'"'+(p.choices.length>1?', '+obj[p.id]:'')+')').join('\n')+'\n\n'+name+'()'
}
function define(g){
 const groupName=['frame','wheels','engine','gearbox','controls','tool'][g]||'car';
 if(!Object.keys(build).length)return say(L('先装一个零件','Fit a part first'));
 let n=groupName,i=1;while(defs[n])n=groupName+(++i);
 modal(L('定义零件组合','Define a function'),'<div class="row"><code>def</code><input type="text" id="fn" maxlength="24" value="'+n+'" spellcheck="false"><code>()</code></div><div class="row"><button id="chooseGroup">'+L('本章','Chapter')+'</button><button id="chooseAll">'+L('全部已装','All fitted')+'</button></div><div id="checks">'+parts.filter(p=>build[p.id]).map(p=>'<label><input type="checkbox" value="'+p.id+'" '+(g===undefined||g===p.group?'checked':'')+'>'+T(p.name)+'</label>').join('')+'</div><pre id="source"></pre><div class="warn" id="alert"></div><div class="actions"><button id="saveDef" class="primary">'+L('保存定义','Save definition')+'</button></div>','FUNCTION LIBRARY');
 const subset=()=>Object.fromEntries($$('#checks input:checked').map(c=>[c.value,build[c.value]]));
 function preview(){
  const name=$('fn').value.trim(),d=subset();$('source').textContent=code(name,d);
  $('alert').textContent=!safeName(name)?L('用字母、汉字或下划线开头，后面也可用数字。','Use letters, digits and _. Start with a letter or _.'):!Object.keys(d).length?L('至少选择一个零件','Choose at least one part'):defs[name]?L('名称已使用，请换一个名称。','Name already in use.'):'';
  $('saveDef').disabled=!!$('alert').textContent
 }
 $('fn').oninput=$('checks').onchange=preview;
 for(const id of ['chooseGroup','chooseAll'])act(id,()=>{$$('#checks input').forEach(c=>c.checked=id==='chooseAll'||slots[c.value].group===slots[selected].group);preview()});
 act('saveDef',()=>{
  preview();if($('saveDef').disabled)return;
  const n=$('fn').value.trim();defs[n]=subset();save();shut();say((canSave?L('已保存 ','Saved '):L('本次会话 ','Session only '))+n+'()');fx(740)
 });preview()
}
function callDef(name){
 const d=defs[name];if(!d){$('issue').textContent=L('没有这个函数，请输入已保存的名称。','Choose a saved function name.');return}
 const result=apply(build,d);$('snippet').hidden=false;$('snippet').textContent=code(name,d);
 if(!result.out){
  $('issue').textContent=result.missing?L('缺少前置零件 · ','Fit first · ')+result.missing.map(k=>T(slots[k].name)).join(' / '):L('与车上的齿轮不匹配，请先拆下冲突齿轮。','Gear mismatch. Remove the conflicting gear first.');return
 }
 const update=Object.keys(d).filter(k=>build[k]!==d[k]);
 if(!update.length){$('issue').textContent=L('这些零件已经装好了。','All these parts are already fitted.');return}
 const go=()=>{changeBuild(result.out);shut();pick(firstGap()?.id||update.at(-1),true);view(true);say(name+'()  ·  '+update.length+L(' 件已装配',' parts fitted'))};
 if(update.some(k=>build[k]))confirmAction(L('替换已有零件？','Replace existing parts?'),L('这会用保存的参数替换车上同位置的零件，可以撤销。','This will apply your saved variants to occupied slots. You can undo.'),go);else go()
}
function library(){
 const list=Object.keys(defs);
 modal(L('函数库','Functions'),'<p class="muted">'+L('先亲手装好零件，再把勾选的组合存成 def。换车后输入函数名或点击调用。','Build the parts yourself, then save a selection. Click a name or type a call on another build.')+'</p><div class="actions"><button class="primary" id="newFn">'+L('＋ 定义组合','＋ Define')+'</button></div>'+
 (list.length?'<div class="row"><input type="text" maxlength="30" id="command" placeholder="'+list[0]+'()"><button id="execute">'+L('调用','Call')+'</button></div><p class="warn" id="issue"></p><pre id="snippet" hidden></pre>':'')+
 list.map(n=>'<div class="row"><button class="mono" data-call="'+n+'">▶ '+n+'() · '+Object.keys(defs[n]).length+'</button><button data-code="'+n+'">{ }</button><button class="danger" data-del="'+n+'">'+icon('clear')+'</button></div>').join(''),'def  /  LOCAL');
 $('newFn').disabled=!Object.keys(build).length;act('newFn',()=>define());
 if(!list.length)return;
 act('execute',()=>callDef($('command').value.trim().replace(/\(\s*\)$/,'').trim()));
 $('command').onkeydown=e=>{if(e.key==='Enter')$('execute').click()};
 $$('[data-call]').forEach(b=>b.onclick=()=>callDef(b.dataset.call));
 $$('[data-code]').forEach(b=>b.onclick=()=>{$('snippet').hidden=false;$('snippet').textContent=code(b.dataset.code,defs[b.dataset.code]);$('sheet').scrollTop=0});
 $$('[data-del]').forEach(b=>b.onclick=()=>confirmAction(L('删除函数？','Delete function?'),b.dataset.del+'()',()=>{delete defs[b.dataset.del];save();library()}))
}
function missions(){
 if(free)return yard.missions(best);
 if(!ready()){
  const missing=required.filter(p=>!build[p.id]);
  modal(L('还差 ','Still need ')+missing.length+L(' 个零件',' parts'),'<p class="muted">'+missing.map(p=>T(p.name)).join(' · ')+'</p><div class="actions"><button id="resumeFit" class="primary">'+L('继续装配','Continue build')+icon('next')+'</button></div>');
  act('resumeFit',()=>{shut();pick(missing[0].id,true)});return
 }
 modal(L('选择试车任务','Choose a mission'),'<p class="muted">'+build.block+L(' 缸  ·  一挡 ',' cyl  ·  1st ')+ratio(build,1).toFixed(2)+L('  ·  二挡 ','  ·  2nd ')+ratio(build,2).toFixed(2)+'</p>'+titles().map((n,i)=>{
  const lock=i>0&&build.tool!==i;
  return '<button class="mission" data-mission="'+i+'">'+icon(['flag','drill','magnet'][i])+'<div><b>'+n+'</b>'+(Number.isFinite(best[i])?'  '+best[i].toFixed(2)+' s':'')+'<span>'+objectives()[i]+'</span></div>'+(lock?(i===1?L('装钻头','Fit drill'):L('装磁铁','Fit magnet')):icon('next'))+'</button>'
 }).join(''),'TEST RANGE');
 $$('[data-mission]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.mission;shut();
  if(i&&build.tool!==i){if(mode!=='build')workshop('tool');pick('tool',true);option=i;render();return}
  start(i)
 })
}
// Driving
const holding=new Map(),keys=new Set(),pointers=new Map();
const down=k=>keys.has(k)||Array.from(holding.values()).includes(k);
function release(){holding.clear();keys.clear();pointers.clear();$$('.pressed').forEach(b=>b.classList.remove('pressed'))}
let v,job=0,targets=[],overtime=0;
function shift(){
 if(free||!build.dog)return;
 gear=3-gear;fx(285);
 if(mode==='drive'){v.cut=.17;instruments()}else buttons()
}
function start(i){
 job=i;gear=1;shut();setMode('drive');studio.roadMode(true,i);if(!free)studio.build(build);studio.view(7);
 targets=[studio.route,studio.ores,studio.boxes,[[0,0],[0,0],[0,0]]][i];
 v={x:0,z:0,yaw:0,speed:0,turn:0,pitch:0,gear:1,rpm:850,step:0,time:0,progress:0,tool:false,cut:0,started:false,finished:false};
 overtime=0;$('driveTip').hidden=false;
 $('tool').hidden=!build.tool;
 $('tool').textContent=build.tool===1?L('钻孔','Drill'):L('磁吸','Magnet');
 $('battery').hidden=!free;if(free)yard.launch(v,i);$('power').hidden=!i;instruments();fx(600)
}
function end(){
 v.finished=true;release();
 const record=!Number.isFinite(best[job])||best[job]>v.time;
 if(record){best[job]=v.time;save()}
 fx(835,.23);
 modal(L('任务完成','Mission complete'),'<p>'+titles()[job]+' · <b>'+v.time.toFixed(2)+' s</b></p><p class="muted">'+(record?L('本机新纪录','New local record'):L('最佳成绩 ','Best ')+best[job].toFixed(2)+' s')+'</p><div class="actions"><button id="back">'+L('回工坊','Workshop')+'</button><button id="again">'+L('重试','Retry')+'</button><button class="primary" id="another">'+L('换任务','Missions')+'</button></div>','FINISH / 0'+(job+1));
 act('x',back);act('back',back);act('again',()=>start(job));act('another',()=>{back();missions()})
}
function back(){shut();workshop()}
function pause(){
 if(mode!=='drive'||dialogs.open||v.finished)return;
 modal(L('已暂停','Paused'),'<p>'+objectives()[job]+'</p><p class="muted">'+(free?L('方向键驾驶，空格用挂件。按住刹车倒车。','Arrows to drive. Space for tool. Hold brake to reverse.'):L('WASD 或方向键驾驶，E 换挡，空格使用工具。按住刹车可倒车。','WASD / arrows to drive, E to shift, Space for tool. Hold brake to reverse.'))+'</p><div class="actions"><button id="back">'+L('回工坊','Workshop')+'</button><button id="again">'+L('重新开始','Restart')+'</button><button id="continue" class="primary">'+L('继续','Resume')+'</button></div>','PIT STOP');
 act('back',back);act('again',()=>start(job));act('continue',shut)
}
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
function aimAt(){
 const drone=job===3?yard.point(v):null;const [x,z]=drone?[drone.x,drone.z]:targets[v.step]||[v.x,v.z],dx=x-v.x,dz=z-v.z;
 const side=dx*Math.cos(v.yaw)-dz*Math.sin(v.yaw),ahead=-dx*Math.sin(v.yaw)-dz*Math.cos(v.yaw);
 return {x,z,side,ahead,d:Math.hypot(dx,dz),angle:Math.atan2(side,ahead)}
}
function instruments(){
 $('speed').textContent=Math.round(Math.abs(v.speed)*3.6);
 $('current').textContent=v.speed<-.15?'R':gear+L(' 挡','');
 $('change').textContent='⇅ '+L('换','To ')+(3-gear)+L('挡','');
 $('rpm').firstChild.style.transform='scaleX('+clamp(v.rpm/6500,0,1)+')';
 $('task').textContent=titles()[job]+'  '+v.step+'/'+targets.length;
 const a=aimAt();
 $('arrow').firstChild.style.transform='rotate('+(a.angle-1.571)+'rad)';
 $('arrow').children[1].textContent=Math.ceil(a.d)+' m';
 $('arrow').lastChild.textContent=v.time.toFixed(1)+' s';
 $('power').firstChild.style.transform='scaleX('+v.progress+')';
 let msg='';
 if(!v.started||v.time<3)msg=matchMedia('(pointer:coarse)').matches?objectives()[job]:free?L('WASD 驾驶 · 空格用挂件','WASD · Space tool'):L('WASD 驾驶 · E 换挡 · 空格使用工具','WASD · E shift · Space tool');
 if(!free&&job===0&&v.speed>specs(build,1).vmax*.84&&gear===1)msg=L('升到二挡，提高车速','Shift into 2nd for speed');
 if(job===1&&a.d<11)msg=a.ahead>1&&Math.abs(a.side)<2.85?(a.d<8?L('按住钻孔 / 空格','Hold Drill / Space'):L('靠近矿石','Get closer')):L('用车头对准矿石','Point the drill at the ore');
 if(job===2&&a.d<14)msg=L('按住磁吸 / 空格','Hold Magnet / Space');
 if(Math.abs(a.angle)>1.8&&a.d>5)msg=L('目标在后方，掉头或倒车','Target behind you. Turn or reverse.');
 if(overtime>0)msg=L('沿箭头驶回目标','Follow the arrow back');
 $('driveTip').hidden=!msg;$('driveTip').textContent=msg;if(free)yard.hud(v,a)
}
function driveStep(dt){
 const gas=down('up'),brake=down('down'),wheel=+down('left')-+down('right');
 v.tool=down('tool')&&!!(free?yard.tool():build.tool);
 if(gas||brake||v.tool)v.started=true;
 if(v.started)v.time+=dt;
 const s=free?yard.spec():specs(build,gear);
 v.cut=Math.max(0,v.cut-dt);overtime=Math.max(0,overtime-dt);
 let sand=job!==0;
 if(!sand){
  let prev=[0,14],roadX=0;
  for(const target of targets){
   const [x,z]=target;
   if(v.z>=z){roadX=prev[0]+(x-prev[0])*clamp((v.z-prev[1])/(z-prev[1]),0,1);break}prev=target;
  }
  sand=Math.abs(v.x-roadX)>7.4
 }
 const grip=sand?.69+.31*s.grip:1;
 const vmax=s.vmax*grip;
 let acc=0;
 if(brake)acc=v.speed>0?-19:-5;
 else if(gas&&!v.cut)acc=v.speed<0?15:s.accel*grip*(1-.69*clamp(v.speed/vmax,0,1)**2);
 if(!acc)v.speed=Math.sign(v.speed)*Math.max(0,Math.abs(v.speed)-dt*(1.97+Math.abs(v.speed)*.075));
 else v.speed+=acc*dt;
 if(v.speed>vmax)v.speed=Math.max(vmax,v.speed-dt*12);
 v.speed=Math.max(-6,v.speed);
 v.rpm=850+Math.min(1,Math.abs(v.speed)/vmax)*5500;
 v.pitch+=(acc*.0021-v.pitch)*(1-Math.exp(-6*dt));
 const maxTurn=.579/(1+.048*Math.abs(v.speed));
 v.turn+=(wheel*maxTurn-v.turn)*(1-Math.exp(-10*dt));
 v.yaw+=Math.tan(v.turn)*v.speed*dt/(s.wheelbase||3.92)*grip;
 const oldZ=v.z;
 v.x-=Math.sin(v.yaw)*v.speed*dt;v.z-=Math.cos(v.yaw)*v.speed*dt;
 const lim=job===0?-181:-93;
 if(Math.abs(v.x)>31||v.z>15||v.z<lim){
  v.x=clamp(v.x,-31,31);v.z=clamp(v.z,lim,15);v.speed*=-.36;overtime=1.6
 }
 if(free){
  yard.step(v,dt,end,back,()=>start(job));
  if(job===3||v.finished)return
 }
 const a=aimAt();
 let hit=false;
 if(job===0){
  hit=Math.abs(v.x-a.x)<5.56&&((oldZ-a.z)*(v.z-a.z)<=0||Math.abs(v.z-a.z)<.55)
 }else if(job===1){
  const aligned=Math.abs(a.side)<2.85&&a.ahead>1;
  if(a.d<8&&aligned&&v.tool){
   v.progress+=dt*(build.block===4?.94:.73)*(gear===1?1:.78);v.speed*=Math.exp(-dt*14)
  }
  const clearance=aligned?6.14:3.18;
  if(a.d<clearance&&a.d>.001){
   v.x=a.x+(v.x-a.x)*clearance/a.d;v.z=a.z+(v.z-a.z)*clearance/a.d;
   if(a.ahead*v.speed>0)v.speed=0
  }
  hit=v.progress>=1
 }else{
  const c=studio.crates[v.step];
  if(a.d<=14&&v.tool){
   v.progress+=dt*1.05;
   const t=clamp(v.progress,0,1);
   c.position.set(a.x+(v.x-4.1*Math.sin(v.yaw)-a.x)*t,t*.85,a.z+(v.z-4.1*Math.cos(v.yaw)-a.z)*t);
   v.speed*=Math.exp(-dt*5)
  }else{v.progress=0;c.position.set(a.x,0,a.z)}
  hit=v.progress>=1
 }
 if(hit){
  studio.collect(v.step++);fx(800,.166);v.progress=0;
  if(v.step>=targets.length)end()
 }
}
// Input & animation
act('begin',()=>{workshop();fx()});
act('demo',()=>{exploded=!!studio.spread();labels();fx(285)});
act('brand',()=>{if(mode==='build')home();else location.href='./?v=20261230mw4'});
act('lang',()=>{en=!en;labels();if(mode==='build'){if(free)yard.update();else render()}});
act('full',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{say(L('浏览器不支持全屏','Full screen is unavailable'))}});
act('audio',()=>{muted=!muted;labels();fx(540)});
act('help',help);
act('undo',()=>free?yard.undo():undoRedo(undo,redo));act('redo',()=>free?yard.redo():undoRedo(redo,undo));
act('clear',()=>free?yard.clear():confirmAction(L('新建一辆车？','Start fresh?'),L('清空装配台，保留函数库和任务纪录。可以撤销。','Clear the workbench, keeping functions and records. You can undo.'),()=>{changeBuild({});pick('left',true)}));
act('tabs',e=>{const b=e.target.closest('[data-tab]');if(b)pick(inGroup(+b.dataset.tab),true)});
act('slots',e=>{const b=e.target.closest('[data-slot]');if(b)pick(b.dataset.slot,all)});
act('variants',e=>{const b=e.target.closest('[data-var]');if(b){option=+b.dataset.var;render()}});
act('pin',fit);act('split',()=>{exploded=!!studio.spread();buttons()});
act('all',()=>view(!all));act('focus',()=>view(all));act('gear',shift);
act('run',()=>{running=!running;buttons()});
act('minus',()=>studio.zoom(1.17));act('plus',()=>studio.zoom(1/1.17));
act('library',free?yard.library:library);act('defchapter',()=>define(slots[selected].group));
act('drive',missions);act('retry',()=>start(job));act('pause',pause);act('change',shift);
dialogs.oncancel=e=>{e.preventDefault();if(mode==='drive'&&v.finished)back();else shut()};
for(const b of $$('[data-hold]')){
 b.onpointerdown=e=>{if(dialogs.open||mode!=='drive')return;e.preventDefault();b.setPointerCapture(e.pointerId);holding.set(e.pointerId,b.dataset.hold);b.classList.add('pressed')};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{holding.delete(e.pointerId);if(!down(b.dataset.hold))b.classList.remove('pressed')}
}
const bindings={KeyW:'up',KeyS:'down',KeyA:'left',KeyD:'right',ArrowUp:'up',ArrowLeft:'left',ArrowDown:'down',ArrowRight:'right',Space:'tool'};
window.addEventListener('keydown',e=>{
 if(dialogs.open)return;
 if(free&&mode==='build'&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&yard.shortcut(e.code)){e.preventDefault();return}
 if(mode==='drive'){
  if(bindings[e.code]){keys.add(bindings[e.code]);e.preventDefault()}
  if(!e.repeat){if(e.code==='KeyE')shift();if(e.code==='Escape')pause()}
 }else if(mode==='build'&&(e.ctrlKey||e.metaKey)&&e.code==='KeyZ'){
  e.preventDefault();if(free)return e.shiftKey?yard.redo():yard.undo();e.shiftKey?undoRedo(redo,undo):undoRedo(undo,redo)
 }
});
window.addEventListener('keyup',e=>keys.delete(bindings[e.code]));
window.addEventListener('blur',()=>{release();pause()});
document.addEventListener('visibilitychange',()=>{if(document.hidden){release();pause();engineSound()}});
canvas.onpointerdown=e=>{
 if(mode==='drive')return;
 canvas.setPointerCapture(e.pointerId);
 pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,drag:false,pan:free&&mode==='build'&&(e.shiftKey||e.button===2)});
 if(pointers.size>1)pointers.forEach(pt=>pt.drag=true)
};
canvas.onpointermove=e=>{
 const prev=pointers.get(e.pointerId);if(!prev){
  if(mode==='build'&&free&&e.pointerType==='mouse'){const r=canvas.getBoundingClientRect();yard.hover(e.clientX-r.left,e.clientY-r.top)}
  return
 }
 const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
 if(pointers.size===1){
  if(!prev.drag&&Math.abs(dx)+Math.abs(dy)<5)return;
  if(prev.pan)studio.pan(dx,dy);else{if(mode==='build'&&free)yard.turn();studio.orbit(dx,dy)}
 }else{
  const other=Array.from(pointers.values()).find(a=>a!==prev);
  if(free&&mode==='build')studio.pan(dx*.5,dy*.5);
  studio.zoom(Math.hypot(other.x-prev.x,other.y-prev.y)/Math.max(1,Math.hypot(other.x-e.clientX,other.y-e.clientY)))
 }
 prev.x=e.clientX;prev.y=e.clientY;prev.drag=true
};
canvas.onpointerup=e=>{
 const prev=pointers.get(e.pointerId);pointers.delete(e.pointerId);
 if(prev&&!prev.pan&&!prev.drag&&mode==='build'){
  const rect=canvas.getBoundingClientRect();
  if(free)return yard.tap(e.clientX-rect.left,e.clientY-rect.top);
  const k=studio.hit(e.clientX-rect.left,e.clientY-rect.top);
  if(k&&build[k])pick(k,true);else if(k===selected)fit()
 }
};
canvas.oncontextmenu=e=>{if(free&&mode==='build')e.preventDefault()};
canvas.onpointerleave=()=>{if(free&&mode==='build')yard.leave()};
canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId);
canvas.addEventListener('wheel',e=>{e.preventDefault();if(mode!=='drive')studio.zoom(Math.exp(clamp(e.deltaY,-100,100)*.002))},{passive:false});
home();
let last=performance.now(),hud=0;
function tick(now){
 let dt=Math.min(.15,Math.max(0,(now-last)*.001));last=now;
 if(document.hidden){requestAnimationFrame(tick);return}
 if(mode==='drive'&&!dialogs.open&&!v.finished){
  let time=dt;
  while(time>0&&!v.finished){let step=Math.min(.012,time);driveStep(step);time-=step}
  hud+=dt;if(hud>.061||v.finished){instruments();hud=0}
 }
 engineSound();
 if(!dialogs.open)studio.frame(dt,running,gear,v);
 if(mode==='build'&&!free){
  const m=studio.marker(),pin=$('pin');
  pin.hidden=!m||!!build[selected]||missing(build,slots[selected]).length>0||m[2]>1||m[0]<20||m[1]<25||m[0]>canvas.clientWidth-20||m[1]>canvas.clientHeight-24;
  if(!pin.hidden)pin.style.transform='translate('+Math.round(m[0]-21)+'px,'+Math.round(m[1]-21)+'px)'
 }
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
})();
