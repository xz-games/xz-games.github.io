'use strict';
function createExpedition(ctx){
 const {T,W,scene,state,P,player,foes,interactives,object,label,panel,resume,note,persist,spark,sound,active,setFoeHp,grounded,face,dist,diff,clamp}=ctx;
 const D=FieldGuide,bag=state.bag,drops=new Map(),shots=[],forage=[],shrines=[],cooldowns=new Map();
 let binding=-1,armourTime=0,echoTime=0,coatReady=0,selectedSlot=0;
 const stock=(id)=>bag.items[id]||0;
 const give=(id,n)=>{bag.items[id]=stock(id)+n};
 // ── 普通技能药水（十五节）：五瓶 60 秒增益，不挂元素词条 ────────────────────────────
 // 药效表只读 FieldGuide.potions 的 buff 字段，这里不再抄第二份数值；到期时间按真实毫秒存进 bag.buffs，重开也认得。
 const POTS=D.potions||[];
 const potOf=id=>POTS.find(p=>p.id===id)||null;
 const buffLeft=id=>Math.max(0,Math.ceil(((bag.buffs&&bag.buffs[id]||0)-Date.now())/1000));
 const activeBuff=id=>buffLeft(id)>0;
 function buff(key){
  let mul=1;
  for(const p of POTS){if(!activeBuff(p.id)||p.buff[key]==null)continue;
   const v=p.buff[key];mul=key==='landStun'||key==='footstep'?Math.min(mul,v):key==='mark'?Math.max(mul,v):mul*v}
  return mul;
 }
 function drink(id){
  const p=potOf(id);if(!p)return;
  if(activeBuff(id)){note(p.name+' 的药力还在，还剩 '+buffLeft(id)+' 秒',1.2);return}
  bag.buffs=bag.buffs||{};bag.buffs[id]=Date.now()+p.dur*1000;
  give(id,-1);persist();note('饮下'+p.name+'　'+p.text+'　（'+p.dur+' 秒）',2.2);
 }
 // 鹰眼标记：六个浮环，只标视野内最近的六个活兽；药效结束自动收起，不参与碰撞。
 // 平时整组不进场景（frames 预算按 drawcall 算，六个隐藏环也算六笔），喝药时才挂上、到期就摘掉。
 const markRings=[];const markGroup=new T.Group();const markGeo=new T.TorusGeometry(.36,.05,6,18),markMat=new T.MeshBasicMaterial({color:0xffd368,transparent:true,opacity:.92});
 for(let i=0;i<6;i++){const m=new T.Mesh(markGeo,markMat);m.rotation.x=Math.PI/2;m.visible=false;markGroup.add(m);markRings.push(m)}
 function markTick(){
  const n=Math.round(buff('mark')),list=[];
  if(n>0){for(const f of foes){if(!active(f)||dist(P,f)>30)continue;list.push(f)}
   if(!markGroup.parent)scene.add(markGroup)}
  else if(markGroup.parent){scene.remove(markGroup);for(const m of markRings)m.visible=false}
  list.sort((a,b)=>dist(P,a)-dist(P,b));
  for(const [i,m] of markRings.entries()){const f=list[i];m.visible=i<n&&!!f;
   if(f)m.position.set(f.x,f.y+(f.height??(f.boss?4.9:f.shrine?4.0:2.95)),f.z)}
 }
 const shield=()=>bag.shields[bag.shield]||null;
 function equip(){W.equip(player,bag.weapon,shield()?.id,D.clothes[bag.coat]?.color??0x267e78)}
 function wear(n){const s=shield();if(!s)return false;s.left=Math.max(0,s.left-n);if(s.left===0){bag.shields.splice(bag.shield,1);bag.shield=-1;ctx.clearGuard();equip();return true}return false}
 function wearWeapon(id){
  const w=D.weapons[id];if(!w?.dur||!bag.weapons[id])return;
  const n=(bag.wearLeft[id]??w.dur)-1;
  if(n>0){bag.wearLeft[id]=n;if(n===5)note(w.name+' 还可命中 5 次');return}
  delete bag.wearLeft[id];bag.weapons[id]--;
  if(!bag.weapons[id]&&bag.weapon===id){bag.weapon='sword';equip();P.charging=false}
  persist();note(w.name+' 已损坏，已换用'+(bag.weapons[id]?'同款备用武器':D.weapons[bag.weapon].name),3);
 }
 function power(id=bag.weapon){const val=(D.weapons[id].damage+(state.blade-1)*2)*(bag.coat==='red'?1.25:1)*(echoTime>0?1.5:1);echoTime=0;return val}
 function diveContact(){
  const hand=player.userData.hand,form=D.weapons[bag.weapon].form;
  const ends=form==='claw'?[.58,1.50]:form==='spear'?[1.8,2.97]:form==='hammer'||form==='axe'||form==='club'?[.65,1.26]:[.28,form==='royal'?2.42:1.98];
  hand.updateWorldMatrix(true,false);
  const trace=ends.map(z=>new T.Vector3(0,0,z).applyMatrix4(hand.matrixWorld));
  const last=P.diveTrace||trace;P.diveTrace=trace;
  if(P.diveTime<=.095||P.diveHit)return null;
  const a=new T.Vector3(),b=new T.Vector3();let pick=null,best=Infinity;
  // Sweep the visible blade between animation samples against each upright body.
  for(let j=1;j<=5;j++){
   a.lerpVectors(last[0],trace[0],j/5);b.lerpVectors(last[1],trace[1],j/5);
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
   for(const f of foes){if(!active(f)||dist(P,f)>5.6)continue;
    const bottom=f.y-.1,top=f.y+(f.height??(f.boss?4.7:f.shrine?3.7:f.role==='pig'?2.1:2.68));
    let lo=0,hi=1;
    if(Math.abs(dy)<.0001){if(a.y<bottom||a.y>top)continue}
    else{const u=(bottom-a.y)/dy,v=(top-a.y)/dy;lo=Math.max(0,Math.min(u,v));hi=Math.min(1,Math.max(u,v));if(lo>hi)continue}
    const k=clamp(((f.x-a.x)*dx+(f.z-a.z)*dz)/(dx*dx+dz*dz||1),lo,hi),r=(f.boss?.94:f.shrine?.84:.59)+(form==='hammer'?.23:.12);
    if(Math.hypot(f.x-a.x-dx*k,f.z-a.z-dz*k)<=r&&j+k*.1<best){pick=f;best=j+k*.1}
   }
  }return pick;
 }
 function unlock(ids){for(const id of ids)if(!bag.learned.includes(id)){bag.learned.push(id);const i=bag.slots.indexOf(null);if(i>=0)bag.slots[i]=id}}
 function drop(f){
  // 掉落数量的唯一来源是 FieldGuide.foes[role].loot，和怪物图鉴印的是同一份数据，图鉴不会和实产分家；
  // 守主额外掉自己那件传承 ×3（D.trophies[f.id]），这条也只在这里加，图鉴的「传承 ×3」是照它写的。
  const info=D.foes[f.role];bag.drops.push({x:f.x,z:f.z,items:{...info.loot,...(f.shrine?{[D.trophies[f.id]]:3}:{})}});
  if(f.shrine){bag.trials[f.id]='won';unlock(f.shrine.gifts)}if(f.id==='king')unlock(['mend','echo']);
 }
 const cache=new Map();
 function parcel(d){
  const key=Object.keys(d.items).find(k=>D.heads[k])||'horn';
  if(!cache.has(key)){
   const g=new T.Group();
   W.part(g,'oval',0x84532f,0,0,0,.32,.28,.29);
   W.part(g,'taper',0xaf8146,0,.24,0,.18,.16,.18,Math.PI);
   W.part(g,'cyl',0xffca67,0,.17,0,.18,.042,.18);
   W.part(g,'gem',D.heads[key].color||0xffe497,0,.63,0,.12,.22,.12);
   W.batchJoint(g);cache.set(key,g);
  }
  return cache.get(key).clone();
 }
 function syncDrops(){
  for(let i=bag.drops.length-1;i>=0;i--){
   const d=bag.drops[i];let m=drops.get(d);
   if(!m){m=parcel(d);m.rotation.y=.33;scene.add(m);drops.set(d,m)}
   m.position.set(d.x,W.ground(d.x,d.z)+.66+.09*Math.sin(ctx.time()*2.8),d.z);
   if(dist(P,d)>2.85||Math.abs(P.y-W.ground(d.x,d.z))>3)continue;
   // Only older saves can contain loose equipment.
   if(d.weapon&&D.weapons[d.weapon])bag.weapons[d.weapon]=(bag.weapons[d.weapon]||0)+1;
   if(d.shield){bag.shields.push({id:d.shield,left:D.shields[d.shield].dur});if(bag.shield<0){bag.shield=bag.shields.length-1;equip()}}
   for(const [id,n] of Object.entries(d.items))give(id,n);
   scene.remove(m);drops.delete(d);bag.drops.splice(i,1);persist();
   note('拾取　'+(d.weapon?D.weapons[d.weapon].name+'　':'')+Object.entries(d.items).map(([id,n])=>D.items[id].name+' ×'+n).join('　'),1.9);
  }
 }
 function keyName(code){return code.replace(/^Digit|^Key/,'').replace('Mouse','鼠标 ')}
 function pack(tab='装备'){
  const tabs=['装备','衣装','食物','材料','技能'];const actions=tabs.filter(v=>v!==tab).map(v=>[v,()=>pack(v)]);
  actions.push(['兽材组装',()=>workshop()]);
  const lines=[];
  const pick={
   weapon:id=>{changeWeapon(id);persist();pack(tab)},
   shield:i=>{bag.shield=i;equip();persist();pack(tab)},
   coat:id=>{bag.coat=id;equip();persist();pack(tab)},
   eat:id=>{const it=D.items[id];if(!it)return;give(id,-1);P.hp=Math.min(100,P.hp+(it.hp||0));P.st=Math.min(100,P.st+(it.st||0));persist();pack(tab)},
   use:id=>{drink(id);pack(tab)},
   slot:i=>{selectedSlot=i;pack(tab)},
   skill:id=>{const old=bag.slots.indexOf(id);if(old>=0)bag.slots[old]=null;bag.slots[selectedSlot]=id;persist();pack(tab)},
   clear:()=>{if(bag.slots[selectedSlot]==null){note('这个槽本来就是空的',.9);return}bag.slots[selectedSlot]=null;persist();pack(tab)},
   rebind:()=>{binding=selectedSlot;panel('改键','按下一个新键','可用字母键、数字键、符号键或鼠标侧键。移动、战斗和菜单键已保留。',[['取消',()=>{binding=-1;pack('技能')}]])}
  };
  if(tab==='技能')actions.push(['清空此槽',pick.clear,bag.slots[selectedSlot]==null],['改此槽按键',pick.rebind]);
  if(tab==='材料')lines.push('在铜帆港找岩叔出售，或留作锻造与料理。');
  actions.push(['画质：'+(state.quality==='fast'?'流畅':'精细'),()=>{window.setQuality(state.quality==='fast'?'high':'fast');persist();pack(tab)}]);
  actions.push(['回到游戏',resume]);
  const filled=bag.slots.filter(Boolean).length,total=Object.keys(D.skills).length;
  const summary='铜铢 '+state.coins+'　｜　'+D.weapons[bag.weapon].name+'　｜　'+(shield()?D.shields[shield().id].name+' '+shield().left:'未持盾')+(tab==='技能'?'　｜　已装配 '+filled+' / '+total:'');
  // 技能页的五元素分页：火是唯一已醒的元素，其余四条只做骨架、置灰不可点
  const chips=tab==='技能'?[{id:'fire',label:'火 · 已醒',on:true,onclick:()=>pack('技能')},
   ...D.stubs.map(s=>({id:s.id,label:s.element+' · 未觉醒',disabled:true,note:s.trial}))]:null;
  // 丢弃走两步：先弹确认，确认才真扣；堆叠超过 1 件时多给一个「丢掉全部 n 件」，不会误删整堆
  const dropFor=id=>()=>{const it=D.items[id],n=bag.items[id]||0;const name=it?it.name:id;
   const acts=[['不丢了',()=>pack(tab)],['确认丢弃',()=>{give(id,-1);persist();pack(tab)}]];
   if(n>1)acts.push(['丢掉全部 '+n+' 件',()=>{give(id,-n);persist();pack(tab)}]);
   panel('丢弃','确定丢掉「'+name+'」'+(n>1?'（现有 '+n+' 件，可只丢 1 件）':' ×1')+'？','丢掉就找不回来，也没有回收。',acts)};
  panel('随身物品','行囊 · '+tab,lines.join('\n'),actions);
  GearGallery.render(tab,bag,pick,{summary,slot:selectedSlot,keyName,p:P,chips,drop:dropFor});
 }
 const reserved=new Set('KeyW KeyA KeyS KeyD KeyE KeyQ KeyR KeyM KeyH KeyB Space Tab Escape ShiftLeft ShiftRight'.split(' '));
 function bind(code){const old=bag.keys.indexOf(code);if(old!==-1&&old!==binding)bag.keys[old]=bag.keys[binding];bag.keys[binding]=code;binding=-1;persist();pack('技能')}
 function rebind(e){if(binding<0)return false;e.preventDefault();if(e.repeat)return true;
  if(e.code==='Escape'){binding=-1;pack('技能');return true}
  if(e.code===ctx.viewKey||reserved.has(e.code)||!(/^(Key[A-Z]|Digit[0-9]|BracketLeft|BracketRight|Minus|Equal|Semicolon|Comma|Period|Slash)$/.test(e.code))){document.getElementById('panelBody').textContent='这个按键已保留或不受支持，请换一个。';return true}
  bind(e.code);return true;
 }
 window.addEventListener('mousedown',e=>{if(e.button!==3&&e.button!==4)return;
  if(binding>=0){e.preventDefault();bind('Mouse'+e.button)}else if(!ctx.pause()&&document.getElementById('cover').hidden){e.preventDefault();skillKey('Mouse'+e.button)}});
 function changeWeapon(id){
  P.swing=0;P.stroke=null;P.plunge=false;P.diveTrace=null;P.aiming=false;P.charging=false;
  bag.weapon=id;equip();
 }
 function workshop(head=Object.keys(D.heads).find(k=>stock(k))||'claw',haft=Object.keys(D.hafts).find(k=>stock(k))||'pine'){
  const id=head+'_'+haft,w=D.weapons[id],ready=()=>stock(head)>0&&stock(haft)>0;
  const actions=[];
  for(const [key,h] of Object.entries(D.heads))actions.push([(head===key?'◆ ':'')+h.name+' ×'+stock(key),()=>workshop(key,haft),key===head]);
  for(const [key,r] of Object.entries(D.hafts))actions.push([(haft===key?'◆ ':'')+r.name+' ×'+stock(key),()=>workshop(head,key),key===haft]);
  actions.push(['组装并装备',()=>{
   if(!ready())return;
   give(head,-1);give(haft,-1);bag.weapons[id]=(bag.weapons[id]||0)+1;
   changeWeapon(id);persist();resume();sound(495,.23);note('已装备 '+w.name+' · 耐久 '+(bag.wearLeft[id]??w.dur)+' / '+w.dur,3);
  },!ready()],['回到行囊',()=>pack()],['离开',resume]);
  panel('兽材组装',w.name,[
   '威力 '+w.damage+'　攻击间隔 '+w.delay+' 秒　耐久 '+w.dur,
   w.text,
   '选一种兽材与一种木杆，各消耗 1 份。命中才消耗耐久，同款先用旧件。',
   D.heads[head].name+'　'+D.heads[head].hint,
   D.hafts[haft].name+'　'+({pine:'港口西边、长松祠和霜松狼谷',willow:'港口南边与沉灯岬',ebony:'赤砂矿庭与裂骨岩巢'})[haft]+'，靠近木堆按 E'
  ].join('\n'),actions);
  GearGallery.preview(id);
  const row=document.getElementById('actions'),buttons=[...row.children];
  for(const [label,entries] of [['兽材',D.heads],['木杆',D.hafts]]){
   const group=document.createElement('div');group.className='recipeChoices';group.setAttribute('aria-label',label);
   for(const k of Object.keys(entries)){
    const btn=buttons.shift();btn.title=entries[k].trait;btn.classList.toggle('missing',!stock(k));group.append(btn);
   }
   row.insertBefore(group,buttons[0]);
  }
 }
 function storefront(section='购买'){
  // 这里的价钱与配方都读 FieldGuide（衣装/盾的 price、材料的 price、料理的 recipe），没有第二份价格表，
  // 改价只改 field-guide.js 一处，商店、出售、料理三处会一起变。
  const actions=[['购买装备',()=>storefront('购买')],['兽材组装',()=>workshop()],['出售材料',()=>storefront('出售')],['材料锻造',()=>storefront('锻造')],['离开',resume]];
  const lines=['现有 '+state.coins+' 铜铢'];const trade=(cost,op)=>{if(state.coins<cost)return;state.coins-=cost;op();equip();persist();storefront(section)};
  if(section==='购买'){
   for(const [id,c] of Object.entries(D.clothes)){if(id==='traveler')continue;lines.push(c.name+'　'+c.text);
    actions.push([c.name+' · '+c.price+' 铢',()=>trade(c.price,()=>bag.clothes.push(id)),bag.clothes.includes(id)||state.coins<c.price])}
   for(const [id,sh] of Object.entries(D.shields))actions.push([sh.name+' · '+sh.price+' 铢',()=>trade(sh.price,()=>{bag.shields.push({id,left:sh.dur});bag.shield=bag.shields.length-1}),state.coins<sh.price]);
   if(POTS.length){lines.push('普通技能药水：每瓶 '+POTS[0].dur+' 秒增益，喝一瓶算一次，不叠同类。');
    for(const p of POTS)actions.push([p.name+' · '+p.price+' 铢（'+p.text+'）',()=>trade(p.price,()=>give(p.id,1)),state.coins<p.price])}
  }else if(section==='出售'){
   for(const [id,n] of Object.entries(bag.items))if(n>0)actions.push(['卖 '+D.items[id].name+' ×1　+'+D.items[id].price+'（有 '+n+'）',()=>{give(id,-1);state.coins+=D.items[id].price;persist();storefront(section)}]);
  }else{
   for(const [id,mat,num,cost] of [['spear','hide',1,6],['axe','ore',2,8],['hammer','horn',3,12],['bow','feather',2,8]]){
    actions.push([D.weapons[id].name+' · '+D.items[mat].name+' ×'+num+' + '+cost+' 铢',()=>trade(cost,()=>{give(mat,-num);bag.weapons[id]=(bag.weapons[id]||0)+1;changeWeapon(id)}),stock(mat)<num||state.coins<cost]);}
   const cost=12+(state.blade-1)*8;actions.push(['磨刃 +1 · '+cost+' 铢',()=>trade(cost,()=>state.blade++),state.coins<cost||state.blade>=4]);
   const id=bag.coat,rank=bag.linings?.[id]||0,need=2+rank*2,fee=8+rank*5;
   lines.push('青纹晶可加固身上这一件衣装，每级减伤 2 点。');
   if(D.clothes[id])actions.push(['加固'+D.clothes[id].name+' '+rank+'/3 · '+need+' 青纹晶 + '+fee+' 铢',()=>trade(fee,()=>{give('crystal',-need);bag.linings[id]=rank+1}),rank>=3||stock('crystal')<need||state.coins<fee]);
   const lining=12+state.armor*8;actions.push(['加固衬甲 · '+lining+' 铢',()=>trade(lining,()=>state.armor++),state.coins<lining||state.armor>=3]);
   lines.push('磨刃增加所有武器的基础伤害。衬甲每级减伤 3 点，可以搭配不同衣装。');
  }
  panel('铜帆港 · 岩叔','工坊 · '+section,lines.join('\n'),actions);
 }
 function kitchen(){
  const actions=[],lines=['生命与药瓶已补满。选择一道料理，做好后会放入背包。'];
  for(const [id,it] of Object.entries(D.items)){if(!it.recipe)continue;const needs=Object.entries(it.recipe);
   lines.push(it.name+'　'+needs.map(([k,n])=>D.items[k].name+' '+stock(k)+'/'+n).join('，'));
   actions.push(['烹调 '+it.name,()=>{if(needs.some(([k,n])=>stock(k)<n))return;for(const [k,n] of needs)give(k,-n);give(id,1);persist();kitchen()},needs.some(([k,n])=>stock(k)<n)]);
  }actions.push(['离开营火',resume]);panel('营地','营火料理',lines.join('\n'),actions);
 }
 const arrowGeo=new T.SphereGeometry(1,7,5),arrowMat=new T.MeshBasicMaterial({color:0xf4d190});
 function aim(range,angle){
  const locked=ctx.locked();if(locked&&active(locked)&&dist(P,locked)<=range)return locked;
  const dir=ctx.yaw()+Math.PI;let best=null,score=Infinity;
  const candidates=foes.filter(active).concat(shrines.flatMap(s=>s.targets.filter(p=>s.running&&!p.done)));
  for(const f of candidates){const d=dist(P,f),delta=Math.abs(diff(dir,face(P,f)));if(d>range||delta>angle)continue;const n=delta*28+d*.17;if(n<score){best=f;score=n}}
  return best;
 }
 function fire(skill=false){
  const manual=P.aiming&&!skill;
  const f=manual?null:aim(skill?45:35,.27),dir=f?face(P,f):ctx.yaw()+Math.PI;
  const y=P.y+1.48,d=f?Math.max(1,dist(P,f)):12,ey=f?f.y+(f.target?0:Math.min(1.32,(f.height||2)*.64)):y;
  const vel=skill?44:35,m=new T.Mesh(arrowGeo,arrowMat);m.scale.set(.05,.05,skill?.92:.61);m.rotation.y=dir;P.dir=dir;
  m.position.set(P.x+Math.sin(dir)*.51,y,P.z+Math.cos(dir)*.51);scene.add(m);
  const velocity=new T.Vector3(Math.sin(dir)*vel,(ey-y)/d*vel+.65*d/vel,Math.cos(dir)*vel);
  if(manual){
   const point=ctx.sight(foes.filter(active).concat(shrines.flatMap(s=>s.running?s.targets.filter(p=>!p.done):[])));
   velocity.copy(point).sub(m.position).normalize().multiplyScalar(47);m.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),velocity.clone().normalize());
  }
  shots.push({m,vx:velocity.x,vz:velocity.z,vy:velocity.y,gravity:manual?0:1.3,life:manual?2:1.23,damage:skill?33:Math.round(power())});
  sound(390,.08,'triangle');
 }
 function arrowTick(dt){
  for(let i=shots.length-1;i>=0;i--){
   const b=shots[i],p=b.m.position,dx=b.vx*dt,dz=b.vz*dt,dy=b.vy*dt;
   let victim=null,earliest=2;
   const list=foes.filter(active).concat(shrines.flatMap(s=>s.running?s.targets.filter(p=>!p.done):[]));
   for(const f of list){const u=clamp(((f.x-p.x)*dx+(f.z-p.z)*dz)/(dx*dx+dz*dz||1),0,1),y=p.y+u*dy;
    if(u<earliest&&Math.hypot(f.x-p.x-u*dx,f.z-p.z-u*dz)<(f.target?.82:f.boss?1:.65)&&(f.target?Math.abs(y-f.y)<.82:y>f.y&&y<f.y+(f.height??(f.boss?4.4:2.65)))){victim=f;earliest=u}}
   p.x+=dx;p.z+=dz;p.y+=dy;b.vy-=b.gravity*dt;b.life-=dt;
   if(victim){if(victim.target){victim.done=true;victim.g.visible=false;spark(victim.x,victim.y,victim.z,0xe9c981);note('命中鸣靶',.8)}
    else{markMeteor(victim);setFoeHp(victim,b.damage)}}
   if(victim||b.life<=0||p.y<W.ground(p.x,p.z)){shots.splice(i,1);scene.remove(b.m)}
  }
 }
 function lift(){P.plunge=false;P.glide=false;P.vy=23;P.y+=.14;ctx.gale();sound(356,.30)}
 function coatWind(){if(bag.coat!=='sail'){note('岚帆斗篷可在原地唤风',.9);return}if(!grounded()||ctx.time()<coatReady)return;coatReady=ctx.time()+9;lift()}
 let armedUntil=0,fall=null;
 const meteor=new T.Group(),core=new T.Mesh(new T.IcosahedronGeometry(.78,1),new T.MeshStandardMaterial({color:0x341b23,emissive:0x9f2306,flatShading:true}));
 meteor.add(core);
 for(let j=0;j<9;j++){
  const a=j*2.4,r=j?.61:0;
  const flame=new T.Mesh(new T.ConeGeometry(j?.22:.69,j?2.7:5.4,7),new T.MeshBasicMaterial({color:j%2?0xff6820:0xffda63,transparent:true,opacity:.84,depthWrite:false}));
  flame.position.set(r*Math.cos(a),j?1:2.3,r*Math.sin(a));meteor.add(flame);
 }
 scene.add(meteor);meteor.visible=false;
 // 落点光柱：3 秒里一直亮着，玩家能看清石头要砸哪
 const beam=new T.Mesh(new T.CylinderGeometry(1.15,2.0,44,14,1,true),new T.MeshBasicMaterial({color:0xffa73c,transparent:true,opacity:.14,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
 beam.visible=false;scene.add(beam);
 const meteorMark=new T.Mesh(new T.RingGeometry(.9,1.04,40),new T.MeshBasicMaterial({color:0xffb02f,side:T.DoubleSide,transparent:true,opacity:.75}));
 meteorMark.rotation.x=-Math.PI/2;meteorMark.visible=false;scene.add(meteorMark);
 function markMeteor(f){
  if(!armedUntil||ctx.time()>=armedUntil||!active(f))return;
  armedUntil=0;cooldowns.set('meteor',ctx.time()+D.skills.meteor.cd);
  // 只记下落点，不跟着怪走：怪跑开就白炸
  fall={x:f.x,y:f.y,z:f.z,age:0};sound(720,.5,'triangle');note('陨星锁定落点 · 3 秒后坠落',1.6)
 }
 function meteorTick(dt){
  if(!fall)return;
  const m=fall,air=3;m.age+=dt;
  const u=Math.min(1,m.age/air),h=112*(1-u)*(1-.22*u);
  meteor.visible=meteorMark.visible=true;
  meteorMark.position.set(m.x,m.y+.14,m.z);meteorMark.scale.setScalar(2.7-u*1.6);meteorMark.material.opacity=.75-u*.35;
  beam.visible=true;beam.position.set(m.x,m.y+21,m.z);beam.material.opacity=.09+.09*Math.abs(Math.sin(m.age*5.5));beam.rotation.y=m.age*.6;
  meteor.position.set(m.x+h*.11,m.y+.9+h,m.z+h*.05);
  meteor.rotation.z=-.2;meteor.rotation.x=.1;core.rotation.x+=dt*(6+u*15);core.rotation.z+=dt*4;
  if(u===1){
   fall=null;meteor.visible=meteorMark.visible=beam.visible=false;
   spark(m.x,m.y+.6,m.z,0xff590e,38);spark(m.x,m.y+.9,m.z,0xffdf6a,26);spark(m.x,m.y+1.4,m.z,0xff3010,18);
   sound(62,.55,'triangle',.1);
   let hits=0;
   for(const f of foes)if(active(f)){
    const d=Math.hypot(f.x-m.x,f.z-m.z);
    if(d<4.6){hits++;setFoeHp(f,Math.max(56,Math.round(112-56*d/4.6)))}
   }
   note(hits?'陨星轰击 · 命中 '+hits+' 只':'陨星落空 · 怪已经走开了',1.8)
  }
 }
 function skillKey(code){
  const ix=bag.keys.indexOf(code);if(ix<0)return false;const id=bag.slots[ix],sk=D.skills[id];if(!sk||!bag.learned.includes(id)){note('此槽为空 · Tab 打开技能页',.85);return true}
  if(P.st<sk.cost||ctx.time()<(cooldowns.get(id)||0)){note('气力不足或招式尚在冷却',.8);return true}
  let f;if(id==='draw'||id==='sunder'){f=aim(id==='draw'?14:4.2,1.05);if(!f||f.target){note('前方没有可命中的敌人',.9);return true}}
  if(id==='gust')lift();
  if(id==='meteor'){
   if(ctx.time()<armedUntil)return true;
   armedUntil=ctx.time()+8;P.st-=sk.cost;note('武器燃火 · 8 秒内命中即召下陨星',2);sound(510,.24);return true;
  }
  if(id==='draw'){const dir=face(f,P),len=Math.min(Math.max(0,dist(P,f)-2),f.boss||f.shrine||f.role==='brute'?1.3:6);
   for(let j=0;j<12;j++){const x=f.x+Math.sin(dir)*len/12,z=f.z+Math.cos(dir)*len/12;if(W.ground(x,z)<-4)break;f.x=x;f.z=z}f.phase='stun';f.time=.38;spark(f.x,f.y+1,f.z,0xaccfbb)}
  if(id==='sunder'){setFoeHp(f,25);if(f.alive){f.phase='stun';f.time=1.1;f.warn.visible=false}}
  if(id==='pierce')fire(true);
  if(id==='brace')armourTime=4;
  if(id==='stride'){
   const prey=aim(13,.85);if(!prey||prey.target){note('朝向一只近处的兽再施放');return true}
   prey.bound=prey.boss||prey.shrine?1.1:3;prey.phase='stun';prey.time=prey.bound;
   for(let i=0;i<12;i++){const k=i/12;spark(P.x+(prey.x-P.x)*k,P.y+1.35+(prey.y-P.y)*k,P.z+(prey.z-P.z)*k,0x87dcec,1)}
  }
  if(id==='mend')P.hp=Math.min(100,P.hp+26);
  if(id==='echo')echoTime=5;
  P.st-=sk.cost;cooldowns.set(id,ctx.time()+sk.cd);note(sk.name,.75);sound(542,.16,'triangle');return true;
 }
 function mark(o,name,height){const tag=label(name);tag.position.y=height;o.g.add(tag);return tag}
 // 元素石碑的碑面：一张画着「元素 / 未觉醒」的 canvas 贴图，贴在薄石板上，纯视觉，不登记碰撞。
 function steleFace(element,color){
  const c=document.createElement('canvas');c.width=160;c.height=320;const a=c.getContext('2d');
  a.clearRect(0,0,160,320);a.textAlign='center';a.lineWidth=6;a.strokeStyle='#12191b';
  a.font='bold 46px "Microsoft YaHei", sans-serif';
  element=window.fogbellText?.(element)??element;a.strokeText(element,80,86,150);a.fillStyle='#'+color.toString(16).padStart(6,'0');a.fillText(element,80,86,150);
  a.font='bold 30px "Microsoft YaHei", sans-serif';
  (window.fogbellText?['Dormant']:[...'未觉醒']).forEach((ch,i)=>{const y=152+i*42;a.strokeText(ch,80,y,150);a.fillStyle='#b9c9c6';a.fillText(ch,80,y,150)});
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(.62,1.24),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false,side:T.DoubleSide}));
 }
 for(const [i,[x,z,id]] of [[-6,4,'berry'],[3,8,'herb'],[-30,13,'berry'],[-67,-8,'herb'],[30,-19,'berry'],[63,14,'herb'],[-108,49,'herb'],[105,25,'berry'],[60,-107,'herb'],[28,113,'berry']].entries()){
  const it=D.items[id],o=object(x,z,'采摘'+it.name,'forage');o.item=id;o.key='plant'+i;
  for(let k=0;k<8;k++){
   const a=k*2.39,r=.17+.043*k,h=.25+.042*(k%4);
   W.part(o.g,'cyl',0x756344,r*.48*Math.cos(a),h*.55,r*.48*Math.sin(a),.028,h*1.45,.028,.38*Math.sin(a),0,-.38*Math.cos(a));
   W.part(o.g,'oval',k%3?0x6f8f58:0x91a76d,r*Math.cos(a),h+.07,r*Math.sin(a),.23,.10,.35,.12,a,.26*Math.sin(a));
  }
  for(let j=0;j<6;j++)W.part(o.g,'oval',id==='berry'?0xb74e56:0xc1b978,Math.sin(j*2.4)*.5,.57+(j%2)*.17,Math.cos(j*2.4)*.47,.11,.13,.10);
  interactives.push(o);forage.push(o);
 }
 for(const def of D.temples){
  const altar=object(def.x,def.z+3,def.name,'temple'),s={...def,altar,running:false,order:0,targets:[],stones:[]};
  W.part(altar.g,'taper',0xc6b997,0,.7,0,.74,1.4,.70);W.part(altar.g,'gem',def.color,0,1.75,0,.61,.79,.61);
  // 祭坛石座是实体（十四 · 碰撞普查 v2：看得见的都要挡人，taper 底按外观半宽 .74/.70 登记）
  W.solid(altar.x,altar.z,altar.y,altar.y+1.4,.74,.70);
  mark(altar,def.name,3.3);altar.shrine=s;interactives.push(altar);shrines.push(s);
  if(def.id==='wind'){
   s.vent=object(def.x+4,def.z+7,'风巢 · 长按空格展翼','windwell');
   W.vents.push([s.vent.x,s.vent.z]);
   const hoop=new T.Mesh(new T.TorusGeometry(1.64,.105,8,40),new T.MeshStandardMaterial({color:0xbea578,roughness:.55,metalness:.35}));
   hoop.rotation.x=Math.PI/2;hoop.position.set(s.vent.x,s.vent.y+6,s.vent.z);scene.add(hoop);
   for(let j=0;j<10;j++){const a=j*.628,r=1.48+.21*Math.sin(j*3);W.part(s.vent.g,'oval',j%2?0x829886:0x999482,r*Math.cos(a),.18,r*Math.sin(a),.56,.28,.72,0,-a,.09);
    W.part(s.vent.g,'cyl',0xaa9c70,1.95*Math.cos(a),.52,1.95*Math.sin(a),.055,.9+j%3*.18,.055,.18*Math.sin(a),0,-.18*Math.cos(a));
    // 风巢脚下一圈矮卵石与细柱也是实体；卵石只到 .32 米高，跨不过去就走旁边（石间有 3 米以上空隙）
    W.solid(s.vent.x+r*Math.cos(a),s.vent.z+r*Math.sin(a),s.vent.y,s.vent.y+.32,.34,.42,0,true);
    W.solid(s.vent.x+1.95*Math.cos(a),s.vent.z+1.95*Math.sin(a),s.vent.y,s.vent.y+.9+j%3*.18,.09,.09,0,true)}
   s.hoop=hoop;s.rings=[hoop];
   for(const [distance,height] of [[7.8,12.5],[16.3,10.6]]){
    const gate=new T.Mesh(new T.TorusGeometry(2.44,.135,8,48),hoop.material.clone());
    gate.position.set(s.vent.x,s.vent.y+height,s.vent.z-distance);s.rings.push(gate);scene.add(gate);
    for(const side of [-1,1]){const x=gate.position.x+side*2.64;
     W.part(scene,'taper',0x978970,x,s.vent.y+height*.5,gate.position.z,.28,height,.28);
     W.part(scene,'gem',0x71b9ab,x,s.vent.y+height+.32,gate.position.z,.32,.68,.32);
     // 风门两根立柱：从地面一直到环心，按外观半宽 .28 的细柱登记
     W.solid(x,gate.position.z,s.vent.y,s.vent.y+height,.28,.28,0,true)}
   }
   mark(s.vent,'风巢',1.6);
  }else if(def.id==='ember'){
   for(let j=0;j<3;j++){const a=j*2*Math.PI/3,o=object(def.x+Math.cos(a)*6.5,def.z+Math.sin(a)*6.5,['日纹','月纹','星纹'][j],'seal');
    o.shrine=s;o.index=j;W.part(o.g,'taper',0x9d8b73,0,.85,0,.78,1.7,.70);o.light=W.part(o.g,'gem',def.color,0,2.08,0,.48,.67,.48);
    W.solid(o.x,o.z,o.y,o.y+1.7,.78,.70);                  // 刻印石柱也是实体
    mark(o,o.name,2.99);interactives.push(o);s.stones.push(o)}
  }else{
   for(let j=0;j<3;j++){const x=def.x+(j-1)*5,z=def.z-7-Math.cos(j)*2,y=W.ground(x,z)+2.05;
    const o=object(x,z,'鸣靶','target');W.part(o.g,'cyl',0x755b42,0,1,0,.09,2,.09);W.part(o.g,'disc',0xdabc80,0,2.05,0,.82,.16,.82,Math.PI/2);W.part(o.g,'disc',0xb36049,0,2.05,.10,.39,.05,.39,Math.PI/2);
    // 鸣靶立柱与靶盘：柱按细圆登记，盘按 1.64 米宽的薄板登记（都在头高，走不过去）
    W.solid(o.x,o.z,o.y,o.y+2,.11,.11,0,true);
    W.solid(o.x,o.z,o.y+1.97,o.y+2.13,.86,.86);
    s.targets.push({x,y,z,ox:x,oy:y,oz:z,g:o.g,target:true,done:false})}
  }
 }
 // 五元素预留位：只铺祭坛几何（照抄上面 temple 的 taper + gem），不建 shrine、不上地图钉、不开试炼
 for(const def of D.stubs){
  const ruin=object(def.x,def.z+3,def.name,'ruin');
  W.part(ruin.g,'taper',0x8b8478,0,.7,0,.74,1.4,.70);W.part(ruin.g,'gem',def.color,0,1.75,0,.61,.79,.61);
  W.solid(ruin.x,ruin.z,ruin.y,ruin.y+1.4,.74,.70);                  // 预留祭坛石座也是实体
  // 元素石碑：祭坛东侧一块薄石板，碑面刻「元素 / 未觉醒」，碑帽嵌元素符石。
  // 不进 temples、不建 shrine，但**碑是实体**：按 09:40 口径登记 W.solid（碑座+碑身+碑帽整段 2.4 米高）。
  const stele=new T.Group();stele.position.set(2.15,0,0);ruin.g.add(stele);
  W.part(stele,'box',0x4a4640,0,.17,0,.86,.34,.40);                 // 碑座
  W.part(stele,'box',0x6f6b62,0,1.14,0,.62,2.28,.18);               // 碑身
  W.part(stele,'box',0x807a6f,0,2.34,0,.78,.14,.28);                // 碑帽
  W.part(stele,'gem',def.color,0,1.98,.10,.15,.38,.13);             // 元素符石
  const face=steleFace(def.element,def.color);face.userData.steleFace=def.id;stele.add(face);      // 碑面刻字
  ruin.stele=stele;ruin.g.userData.stele=def.id;
  W.solid(ruin.x+2.15,ruin.z,ruin.y,ruin.y+2.4,.43,.20);              // 石碑（碑座最宽 .86、最深 .40）
  ruin.stub=def;ruin.g.userData.stub=def.id;mark(ruin,def.name,3.3);interactives.push(ruin);
 }
 const tasks={wind:'在东南风巢长按空格展翼起飞，穿过第一环后马上朝北飞，按住空格滑翔穿过另两环。落地重试。',ember:'读石柱的光纹。夜空先现星，破晓迎日，月在日后，最后回到第一枚刻印。按 E 触印，首印后限时 16 秒。',reed:'试炼赠你一把灰羽弓。三个鸣靶会横移。按住右键，用十字瞄准再按左键。'};
 function openGate(s){if(bag.trials[s.id])return;s.running=false;bag.trials[s.id]='open';state.coins+=18;give('crystal',2);persist();note('封印已开　铜铢 +18　青纹晶 ×2　· '+s.lord+'现身',4);sound(590,.55)}
 function interact(o){
  if(o.type==='forage'){if(Date.now()<(bag.picked[o.key]||0))return true;bag.picked[o.key]=Date.now()+90000;give(o.item,2);o.g.visible=false;persist();note('采到'+D.items[o.item].name+' ×2');return true}
  if(o.type==='seal'){const s=o.shrine;if(!s.running){note('先查看神庙中央的石台');return true}
   if(o.index===[2,0,1,2][s.order]){if(s.order===0)s.clock=16;s.order++;o.light.material=W.mat(0x71ddcc);note('符印　'+s.order+' / 4',1)}else{s.order=0;s.stones.forEach(v=>v.light.material=W.mat(s.color));note('刻印错位 · 回想石台上的诗',1.4)}
   if(s.order===4)openGate(s);return true}
  if(o.type==='ruin'){note(o.stub.name+'　'+o.stub.element+'之殿 · '+o.stub.trial+'　·　碑上写着「'+o.stub.element+' · 未觉醒」',2.4);return true}
  if(o.type!=='temple')return false;const s=o.shrine,stage=bag.trials[s.id];
  if(stage==='won'||stage==='open'){note(stage==='won'?'已取得传承 · 在背包的技能页装备':'守主已现身 · '+s.lord);return true}
  panel('遗迹试炼',s.name,tasks[s.id]+'\n解封奖励　18 铜铢、2 枚青纹晶。守主传承　'+s.gifts.map(id=>D.skills[id].name).join('、'),[[s.running?'重新挑战':'开启试炼',()=>{s.running=true;s.order=0;s.clock=0;s.stones.forEach(v=>{v.light.visible=true;v.light.material=W.mat(s.color)});for(const v of s.targets){v.done=false;v.g.visible=true}
   if(s.id==='reed'){bag.weapons.bow=Math.max(1,bag.weapons.bow||0);changeWeapon('bow');persist()}resume();note(tasks[s.id],4)}],['离开',resume]]);return true;
 }
 function tick(dt){
  meteorTick(dt);markTick();
  armourTime=Math.max(0,armourTime-dt);echoTime=Math.max(0,echoTime-dt);syncDrops();arrowTick(dt);
  // 药效到期就清掉（同时写一次存档，免得重开又看到倒计时）
  if(bag.buffs)for(const [id,until] of Object.entries(bag.buffs))if(until<=Date.now()){delete bag.buffs[id];persist();const p=potOf(id);if(p)note(p.name+' 的药力散了',1.2)}
  const now=Date.now();for(const o of forage)o.g.visible=now>=(bag.picked[o.key]||0);
  for(const s of shrines){if(!s.running)continue;
   if(s.id==='wind'){
    if(grounded()&&s.order){s.order=0;note('落地了 · 回风巢重新起飞')}
    const gate=s.rings[s.order].position;
    const crossed=s.order===0?dist(P,s.vent)<1.58&&Math.abs(P.y-gate.y)<.92:Math.abs(P.z-gate.z)<.66&&Math.hypot(P.x-gate.x,P.y+1-gate.y)<2.31;
    if(crossed){s.order++;if(s.order===3)openGate(s);else note('风环　'+s.order+' / 3　向北穿环',1.5)}
    s.rings.forEach((ring,j)=>ring.material.color.set(j<s.order?0x64cda8:j===s.order?0xffd368:0xa38760));
   }
   if(s.id==='ember'&&s.order>0&&(s.clock-=dt)<=0){s.order=0;s.stones.forEach(v=>v.light.material=W.mat(s.color));note('符印冷却 · 从头重试')}
   if(s.id==='reed'){s.clock=(s.clock||0)+dt;for(const [j,q] of s.targets.entries()){q.x=q.ox+Math.sin(s.clock*(.86+j*.17)+j)*2.1;q.y=q.oy+.38*Math.sin(s.clock*1.41+j);q.g.position.x=q.x;q.g.position.y=q.y-2.05}
    if(s.targets.every(x=>x.done))openGate(s)}}
  for(const f of foes){if(f.zone!==5||f.alive||now<(bag.picked['mob_'+f.id]||0)||dist(P,f)<32)continue;
   Object.assign(f,{alive:true,hp:f.max,x:f.ox,z:f.oz,time:.6,phase:'idle'});delete bag.picked['mob_'+f.id]}
 }
 function hud(){
  const bar=document.getElementById('equipmentReadout'),s=shield(),w=D.weapons[bag.weapon];bar.textContent=w.name+(w.dur?' '+(bag.wearLeft[bag.weapon]??w.dur)+'/'+w.dur:'')+'　'+(s?D.shields[s.id].name+' '+s.left+'/'+D.shields[s.id].dur:'未持盾');
  document.getElementById('skillReadout').textContent=bag.slots.map((id,i)=>{if(!id)return '';const cd=Math.ceil((cooldowns.get(id)||0)-ctx.time());return keyName(bag.keys[i])+' '+D.skills[id].name+(id==='meteor'&&armedUntil>ctx.time()?' ◆就绪 '+Math.ceil(armedUntil-ctx.time())+'秒':cd>0?' '+cd+'秒':'')}).filter(Boolean).join('　')
   +(POTS.filter(p=>activeBuff(p.id)).map(p=>'　药 '+p.name+' '+buffLeft(p.id)+'秒').join(''));
 }
 // 图鉴筛选：类型（野兽 / 守主 / 首领）与区域（港口 / 西林 / 东荒 / 北荒 / 南荒）。
 // 区域规则与 field-guide.js 里 foes.area 的注释同一条：z≤−60 北荒、z≥60 南荒、x≥40 东荒、x≤−45 西林、其余港口；
 // 守主没有刷新点，就用它神庙的坐标套这条规则。改档只在本次面板里生效，不写进存档。
 let dex={type:'all',area:'all',q:''},dexFocus=false;
 const DEX_TYPES=[['all','全部'],['beast','野兽'],['lord','守主'],['den','洞穴'],['ring','石环'],['land','地貌'],['potion','药水'],['king','首领']];
 const DEX_AREAS=[['all','全部'],['港口','港口'],['西林','西林'],['东荒','东荒'],['北荒','北荒'],['南荒','南荒']];
 function dexArea(x,z){if(z<=-60)return '北荒';if(z>=60)return '南荒';if(x>=40)return '东荒';if(x<=-45)return '西林';return '港口'}
 function dexChips(count,total){
  const body=document.getElementById('panelBody');if(!body)return;
  const wrap=document.createElement('div');wrap.className='dexChips';
  // 搜索框：按名字、出没地名、掉落物名一起匹配；重新渲染后把焦点和光标留在框里，别让打字断掉
  const find=document.createElement('div');find.className='dexRow';
  const lab=document.createElement('span');lab.className='dexTag';lab.textContent='搜索';find.appendChild(lab);
  const inp=document.createElement('input');inp.type='search';inp.className='dexSearch';inp.id='dexSearch';
  inp.placeholder='名字 / 地名 / 掉落';inp.value=dex.q;
  inp.setAttribute('aria-label','图鉴搜索：名字、出没地名或掉落物');
  inp.oninput=()=>{dex.q=inp.value;dexFocus=true;bestiary()};
  find.appendChild(inp);wrap.appendChild(find);
  for(const [dim,label,opts] of [['type','类型',DEX_TYPES],['area','区域',DEX_AREAS]]){
   const row=document.createElement('div');row.className='dexRow';row.setAttribute('role','toolbar');row.setAttribute('aria-label','图鉴筛选 · '+label);
   const tag=document.createElement('span');tag.className='dexTag';tag.textContent=label;row.appendChild(tag);
   for(const [val,txt] of opts){
    const b=document.createElement('button');b.type='button';b.dataset.id=dim+':'+val;b.dataset.dim=dim;
    const on=dex[dim]===val;b.className='gearChip'+(on?' isOn':'');b.textContent=txt;
    b.setAttribute('aria-pressed',on?'true':'false');
    b.title=(dim==='type'?'按种类筛：':'按大区筛：')+txt+'（←/→ 切换，回车确认）';
    b.onclick=()=>{if(dex[dim]!==val){dex[dim]=val;bestiary()}};
    b.onkeydown=e=>{if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
     const list=[...row.querySelectorAll('.gearChip')],i=list.indexOf(b);
     e.preventDefault();list[(i+(e.key==='ArrowRight'?1:-1)+list.length)%list.length].focus()};
    row.appendChild(b)
   }
   wrap.appendChild(row)
  }
  const sum=document.createElement('div');sum.className='dexSum';sum.textContent='命中 '+count+' / '+total+' 条';
  // 有任一条件时给一键清空，省得三个维度挨个点回「全部」
  if(dex.type!=='all'||dex.area!=='all'||dex.q){const clr=document.createElement('button');clr.type='button';clr.className='dexClear';clr.textContent='清空筛选';
   clr.title='把类型、区域、搜索一起恢复成全部';clr.onclick=()=>{dex={type:'all',area:'all',q:''};dexFocus=false;bestiary()};sum.appendChild(clr)}
  wrap.appendChild(sum);
  body.prepend(wrap);
  if(dexFocus){dexFocus=false;inp.focus();try{inp.setSelectionRange(inp.value.length,inp.value.length)}catch{}}
 }
 function bestiary(){
  const q=dex.q.trim().toLowerCase();
  const lines=[],hit=e=>{
   if(dex.type!=='all'&&e.kind!==dex.type)return false;
   if(dex.area!=='all'&&!(e.area||[]).includes(dex.area))return false;
   if(!q)return true;
   return (e.text||'').toLowerCase().includes(q);
  };
  let count=0;
  // 11 种兽：生命 / 伤害 / 掉落数量 / 出没 + 打法。role 没生成时退回 role 名，绝不打印 undefined。
  for(const [role,v] of Object.entries(D.foes)){
   const name=foes.find(f=>f.role===role)?.spec?.name||role;
   const drop=Object.entries(v.loot).map(([id,n])=>D.items[id].name+' ×'+n).join('、');
   const e={kind:role==='king'?'king':'beast',area:v.area||[],text:name+' '+(v.habitat||'')+' '+drop+' '+(v.tip||'')+' '+role};
   if(!hit(e))continue;count++;
   const rows=[name+'　生命 '+(v.hp??'—')+' · 伤害 '+(v.dmg??'—'),
    '出没　'+(v.habitat||'各地'),
    '掉落　'+drop];
   // 招牌招式与解法（目前只有断牙穴兽的缚根·地下触手有这两项），没有就整行不出现
   if(v.move)rows.push('招式　'+v.move);
   if(v.escape)rows.push('脱身　'+v.escape);
   rows.push('战法　'+v.tip);
   lines.push(rows.join('\n'));
  }
  // 3 位守主：守主生命是同型兽的两倍再 +40，伤害与原型一致（见 game.js 建怪时的 max 计算）。
  for(const s of D.temples){
   const base=D.foes[s.role],h=D.heads[D.trophies[s.id]];
   if(!base||!h)continue;
   const drop=Object.entries({...base.loot,[D.trophies[s.id]]:3}).map(([id,n])=>D.items[id].name+' ×'+n).join('、');
   const lordText=s.lord+'　'+s.name+' · 守主　（'+dexArea(s.x,s.z)+'）'+' 生命 '+(base.hp*2+40)+' 伤害 '+base.dmg+' '+(s.trial||tasks[s.id])+' '+drop+' '+h.name+' '+h.trait;
   if(!hit({kind:'lord',area:[dexArea(s.x,s.z)],text:lordText}))continue;count++;
   lines.push([s.lord+'　'+s.name+' · 守主　（'+dexArea(s.x,s.z)+'）',
    '生命 '+(base.hp*2+40)+' · 伤害 '+base.dmg,
    '试炼　'+(s.trial||tasks[s.id]),
    '掉落　'+drop,
    '传承　'+h.name+' ×3 → '+h.title+' · '+h.trait].join('\n'));
  }
  // 洞穴（兽巢）：结构写的是 stone-dens.js 的实写照抄，只读镜像；洞主生命也照它写，不参与伤害计算
  const denLines=[];
  for(const d of D.dens||[]){
   const a=dexArea(d.x,d.z);
   if(!hit({kind:'den',area:[a],text:d.site+' '+d.lord+' '+a+' '+d.glow}))continue;
   count++;
   denLines.push(d.site+'　洞穴 · 守洞 '+d.lord+'　（'+a+'，洞口符石 '+d.glow+'）\n生命 '+d.hp+'　·　'+D.items[D.trophies[d.role]].name+' 系兽型');
  }
  if(denLines.length){
   const f=D.denFacts||{};
   if(f.cover||f.mouth)denLines.push('洞口　'+(f.cover||'')+' '+(f.mouth||''));
   if(f.dark||f.fight)denLines.push('洞里　'+(f.dark||'')+' '+(f.fight||''));
  }
  // 石环兽巢（2 号在三片新陆地上用立石围出的场地）：数字照 stone-dens.js 的 extras / buildRing，
  // 和土丘洞穴分开列，免得玩家以为石环也能钻进洞里。
  const ringLines=[];
  for(const d of D.rings||[]){
   const a=dexArea(d.x,d.z);
   if(!hit({kind:'ring',area:[a],text:d.site+' '+d.lord+' '+a+' '+d.glow+' 石环 立石 场地'}))continue;
   count++;
   ringLines.push(d.site+'　石环兽巢 · 守主 '+d.lord+'　（'+a+'，门楣符石 '+d.glow+'）\n生命 '+d.hp+'　·　'+D.items[D.trophies[d.role]].name+' 系兽型');
  }
  if(ringLines.length){
   const f=D.ringFacts||{};
   if(f.ring||f.floor)ringLines.push('石环　'+(f.ring||'')+' '+(f.floor||''));
   if(f.fight)ringLines.push('打法　'+(f.fight||''));
  }
  // 四片新陆地（world.js newLands）：只写站上去看到的地标，一条地貌一行，不按面积重复计数。
  const landLines=[];
  for(const l of D.lands||[]){
   const a=dexArea(l.x,l.z);
   if(!hit({kind:'land',area:[a],text:l.name+' '+l.kind+' '+a+' '+l.text}))continue;
   count++;
   landLines.push(l.name+'　新地貌 · '+l.kind+'　（'+a+'）\n台面高约 '+l.top+' 米　·　'+l.text);
  }
  // 药水（十五节）：五瓶普通技能药水，不挂元素词条。效果文案与数值都读 FieldGuide.potions 同一份。
  const potionLines=[];
  for(const p of D.potions||[]){
   if(!hit({kind:'potion',area:[],text:p.name+' 药水 '+p.text+' '+Object.keys(p.recipe).map(k=>D.items[k].name).join(' ')}))continue;
   count++;
   potionLines.push(p.name+'　药水 · '+p.dur+' 秒\n效果　'+p.text+'\n配方　'+Object.entries(p.recipe).map(([k,n])=>D.items[k].name+' ×'+n).join('，')+'　·　售价 '+p.price+' 铢');
  }
  if(!lines.length&&!denLines.length&&!ringLines.length&&!landLines.length&&!potionLines.length)lines.push('这个筛选下没有条目。清掉搜索、或点「全部」再看看。');
  if(denLines.length)lines.push(denLines.join('\n'));
  if(ringLines.length)lines.push(ringLines.join('\n'));
  if(landLines.length)lines.push(landLines.join('\n'));
  if(potionLines.length)lines.push(potionLines.join('\n'));
  panel('旅行手册','怪物图鉴',lines.join('\n\n'),[['返回',resume]]);
  dexChips(count,Object.keys(D.foes).length+D.temples.length+(D.dens||[]).length+(D.rings||[]).length+(D.lands||[]).length+(D.potions||[]).length)}
 for(const f of foes)if(f.zone===5&&Date.now()<(bag.picked['mob_'+f.id]||0))f.alive=false;
 for(const s of shrines)if(bag.trials[s.id]==='won'||bag.trials[s.id]==='open'){for(const o of s.targets)o.g.visible=false;for(const o of s.stones)o.light.visible=false}
 equip();return {markMeteor,meteorArmed:()=>ctx.time()<armedUntil,unlock,shield,wear,wearWeapon,power,diveContact,drop,pack,rebind,storefront,kitchen,fire,coatWind,gale:ctx.gale,braced:()=>armourTime>0,skillKey,interact,tick,hud,bestiary,
  buff,drink,potionActive:activeBuff,potionLeft:buffLeft};
}

