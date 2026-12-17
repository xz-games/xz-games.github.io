'use strict';
const GearGallery=(()=>{
 const steel='#b9d7d4',edge='#ecf0d8',gold='#d8ad66',wood='#795641';
 const line=(d,c,w)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" stroke-linecap="round" stroke-linejoin="round"/>';
 const fill=(d,c)=>'<path d="'+d+'" fill="'+c+'" stroke="#263b3e" stroke-width="1.4"/>';
 const descriptions={sword:'港口巡夜人佩戴的直剑。挥速与剑长适中，适合接盾反。',saber:'薄刃向外弯，换手快，适合连续追击。',club:'粗榆木削成的短棒。棒头沉，必须贴近。',spear:'长柄前端才是枪尖。保持一段身位，让枪尖正对敌人。',axe:'月牙刃向侧面展开，擅长砍树和开采矿石。',hammer:'方锤擅长破甲，一击就能敲开晶脉。',bow:'灰羽弓适合远射。按住右键对准十字，空中也能放箭。',royal:'王冠卫世代保管的双刃长剑。刃长，威力高。'};
 function picture(id,kind){
  let art='';
  const w=kind==='weapon'?FieldGuide.weapons[id]:null;
  if(w?.head){
   const grip='#'+FieldGuide.hafts[w.haft].color.toString(16).padStart(6,'0'),bone='#'+(FieldGuide.heads[w.head].color||0xffe1aa).toString(16).padStart(6,'0');
   art=line('M22 77 63 36',grip,8)+line('M23 70 30 77 M44 49 51 56',gold,3);
   if(w.form==='claw'){
    art+=line('M38 31 68 61',steel,8);
    for(const d of [0,11,22])art+='<g transform="translate('+d+' '+d+')">'+fill('M37 28 Q63 4 73 11 L46 37Z',bone)+'</g>';
   }else if(w.form==='hammer')art+=fill('M32 26 51 10 67 20 91 45 74 62 52 50Z',bone)+line('M50 45 72 24',gold,5);
   else if(w.form==='spear')art+=fill('M57 35 55 19 65 25 89 8 75 32 79 42 62 41Z',bone);
   else art+=fill('M40 48 Q60 20 88 13 L67 38 70 39 49 57Z',bone)+line('M35 39 60 64',gold,4);
  }else if(kind==='coat'){const c='#'+FieldGuide.clothes[id].color.toString(16).padStart(6,'0');art=fill('M41 22 Q57 8 72 22 L92 75 Q81 70 74 82 L63 76 54 85 44 76 26 81Z',c)+line('M45 27 37 69 M55 27 51 73 M67 29 76 67','#d1c095',2)+fill('M43 22 Q56 31 72 22 L66 32 53 35Z',gold);
   if(id==='mail')for(let i=0;i<4;i++)art+=line('M45 '+(37+i*6)+' q10 6 23 0','#b8c5c2',2);
   if(id==='sail')art+=line('M46 56 q12 -17 24 -9 q-15 -1 -18 12',edge,3);
  }else if(kind==='shield'){art=fill(id==='kite'?'M29 20 L77 20 83 44 Q72 66 56 82 Q33 62 29 46Z':'M55 15 A31 31 0 1 0 56 15Z',gold)+fill('M54 23 Q35 23 32 44 Q36 66 55 72 Q76 64 78 41 Q74 24 54 23Z',id==='reed'?wood:'#46656f')+fill('M55 32 65 45 55 58 45 45Z',steel);
  }else if(id==='bow'){art=line('M22 72 Q30 38 43 38 Q50 20 84 15',wood,6)+line('M22 72 84 15',edge,1.5)+line('M32 58 80 29',gold,2)+fill('M80 29 72 30 77 35Z',steel);
  }else{const pole=id==='spear',haft=['club','hammer','axe'].includes(id);
   art=line(pole?'M19 79 78 24':haft?'M31 74 67 36':'M30 74 45 58',wood,haft?7:5);
   if(haft){art+=id==='club'?fill('M46 56 Q47 42 65 23 Q78 20 80 30 Q66 52 53 61Z','#9b754e'):id==='hammer'?fill('M45 28 54 19 83 41 75 53Z',steel):fill('M58 26 Q79 29 87 45 Q75 50 63 49 Q68 36 56 37Z',steel)}
   else if(pole){art+=fill('M67 31 90 10 77 35 68 39Z',steel)}
   else{art+=fill(id==='saber'?'M44 58 Q64 29 85 16 Q80 32 49 62Z':id==='royal'?'M43 56 52 41 57 41 84 11 80 25 49 63Z':'M44 57 74 22 81 16 78 29 49 62Z',steel)+line('M38 53 52 65',gold,4)+line('M48 56 72 30',edge,1.2)}
  }
  return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+art+'</g></svg>';
 }
 // 食物、材料、技能没有三维模型，这里给同风格的小图标
 function itemArt(id){
  const it=FieldGuide.items[id]||{};
  const cook=!!(it.hp||it.st)&&!!it.recipe, berry=id==='berry', meat=id==='meat', herb=id==='herb';
  if(id==='stew'||id==='roast'||id==='juice'){
   const liquid=id==='juice'?'#a3405a':'#8b5a30';
   return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+
    fill('M26 46 Q55 60 84 46 L78 74 Q55 86 32 74Z',liquid)+
    fill('M22 42 Q55 55 88 42 L84 50 Q55 62 26 50Z','#c9a877')+
    line('M40 34 q6 -12 -2 -20',"#e9dcc0",3)+line('M55 30 q7 -13 -1 -22',"#e9dcc0",3)+line('M70 34 q6 -12 -2 -20',"#e9dcc0",3)+
    (id==='juice'?'<circle cx="47" cy="58" r="5" fill="#d2526c"/><circle cx="62" cy="64" r="4" fill="#d2526c"/>':'')+
    '</g></svg>';
  }
  if(berry)return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+line('M55 34 q10 -14 22 -16',"#6f8f4a",3)+fill('M50 40 Q43 30 50 26 Q58 30 54 42Z','#8fbf58')+'<circle cx="46" cy="56" r="12" fill="#c0455c" stroke="#263b3e" stroke-width="1.4"/><circle cx="64" cy="52" r="10" fill="#a63a52" stroke="#263b3e" stroke-width="1.4"/><circle cx="57" cy="68" r="9" fill="#cf5a6e" stroke="#263b3e" stroke-width="1.4"/></g></svg>';
  if(herb)return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+line('M55 78 55 44',"#5f8046",4)+fill('M55 50 Q38 44 32 26 Q52 26 55 48Z','#7fae5a')+fill('M55 54 Q74 46 80 28 Q58 30 55 52Z','#6d9b4c')+fill('M55 66 Q40 62 36 48 Q52 50 55 64Z','#8dbb63')+'</g></svg>';
  if(meat)return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+fill('M36 62 Q28 44 44 32 Q62 20 74 34 Q86 48 72 60 Q58 72 44 70 Q38 70 36 62Z','#b5513f')+line('M68 62 84 78','#efe3c8',6)+'<circle cx="55" cy="46" r="6" fill="#efe3c8" opacity=".8"/></g></svg>';
  if(cook)return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+fill('M30 48 Q55 60 80 48 L74 72 Q55 82 36 72Z','#8b5a30')+fill('M26 44 Q55 56 84 44 L80 51 Q55 62 30 51Z','#c9a877')+'</g></svg>';
  const pouch=['#8a6a44','#6d7a4c','#8a4f52','#4f6d7a'][(id.length+id.charCodeAt(0))%4];
  return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+fill('M36 42 Q55 32 74 42 L80 68 Q55 82 30 68Z',pouch)+line('M38 42 Q55 36 72 42','#d8c9a4',3)+fill('M48 34 Q55 28 62 34 L62 40 48 40Z','#d8ad66')+'</g></svg>';
 }
 // 每个技能一张专属图 + 专属介绍（图在 技能图标/ 目录里）
 const skillStory={
  meteor:'烬环神庙的火印解开后，天穹会认得你的刀。你砍下去的那一刀不只是伤口，也是给天上那颗石头的一个坐标。',
  gust:'风从脚下升起。风籁神庙的守主只把它交给愿意往上走的人。',
  draw:'用一线潮汐把敌人牵到身前。力气越大牵得越远，重甲只会挪半步。',
  pierce:'顺着视线放出一支风矢。它不落在你瞄准的地方，而落在你看着的地方。',
  stride:'星光搓成的绳索，缠住十三步内的脚踝，也缠住它即将落下的那一击。',
  sunder:'在敌人抬手的瞬间打进去，把这一招掐在起点。',
  brace:'石头披在身上四秒。挨打时伤口会浅一些，抬脚时也会沉一些。',
  mend:'回春不是把伤口抹掉，是让身体记起没有伤口的样子。',
  echo:'让下一击带着上一击的回音，剑影比剑先到。'
 };
 // 技能页的「命中范围示意」：纯内联 SVG，不加载任何图片，也不读战斗数值（数值取自 FieldGuide.skills[id].reach）。
 // 左边小圆点是自己，朝右是正前方；line = 前方步数、circle = 落点范围、self = 只作用于自己。
 function reachArt(id){
  const r=FieldGuide.skills[id]&&FieldGuide.skills[id].reach;if(!r)return '';
  const color=r.kind==='self'?'#9fb0a4':r.kind==='circle'?'#e2b977':'#8fd0c4',sx=14,sy=23;
  const span=r.kind==='self'?0:Math.min(74,Math.max(10,Math.round((r.steps||0)*1.7)));
  let art='';
  if(r.kind==='line'){
   art+=line('M'+sx+' '+sy+' '+(sx+span)+' '+sy,color,2)+
    line('M'+(sx+span)+' '+sy+' '+(sx+span-6)+' '+(sy-4)+' M'+(sx+span)+' '+sy+' '+(sx+span-6)+' '+(sy+4),color,2)+
    '<circle cx="'+(sx+span)+'" cy="'+sy+'" r="2.6" fill="'+color+'"/>';
  }else if(r.kind==='circle'){
   const cr=Math.min(19,Math.max(6,Math.round((r.steps||0)*2)));
   art+=line('M'+sx+' '+sy+' '+(96-cr)+' '+sy,'#9fb0a455',1.3)+
    '<circle cx="96" cy="'+sy+'" r="'+cr+'" fill="'+color+'" fill-opacity=".14" stroke="'+color+'" stroke-width="1.5"/>'+
    '<circle cx="96" cy="'+sy+'" r="2.4" fill="'+color+'"/>';
  }else{
   art+='<circle cx="'+sx+'" cy="'+sy+'" r="11" fill="none" stroke="'+color+'" stroke-width="1.5"/>';
  }
  art+='<circle cx="'+sx+'" cy="'+sy+'" r="2.4" fill="'+edge+'"/>';
  return '<span class="gearReach" title="'+(r.note||'')+'"><svg viewBox="0 0 120 46" aria-hidden="true" class="reachSvg">'+art+
   '</svg>'+(r.note?'<em class="reachNote">'+r.note+'</em>':'')+'</span>';
 }
 function skillIcon(id){
  // 空槽也用 256×256 的手绘图（技能图标/empty.png），和另外 9 张同一套画风，不再用内联虚线圆
  return '<img class="gearImg" alt="" src="技能图标/'+(id||'empty')+'.png">';
 }
 function runeArt(id){
  const hue=['#8fd0c4','#e2b977','#c48ce0','#8fbce8','#e58f7a','#a8d67c','#e8cf7c','#8fd8b0'][id.length%8];
  return '<svg viewBox="0 0 110 94" aria-hidden="true"><g class="gearDrawing">'+
   '<circle cx="55" cy="47" r="31" fill="none" stroke="'+hue+'" stroke-width="2.5" opacity=".85"/>'+
   '<circle cx="55" cy="47" r="23" fill="#1d3a42" stroke="'+hue+'" stroke-width="1.2" opacity=".9"/>'+
   line('M55 26 55 68 M40 38 70 56 M70 38 40 56',hue,2.2)+
   '<circle cx="55" cy="47" r="4" fill="'+hue+'"/></g></svg>';
 }
 const stats=(list)=>list.filter(Boolean).map(v=>'<i>'+v+'</i>').join('');
 function render(tab,bag,pick,opts={}){
  const body=document.getElementById('panelBody');
  const area=document.createElement('div');area.className='gearGallery';
  if(opts.summary){const p=document.createElement('p');p.className='gearSummary';p.textContent=opts.summary;area.appendChild(p)}
  // 五元素分页骨架：只有「火」可以点，其余四条元素是置灰的「未觉醒」，点了没有任何假功能
  if(opts.chips&&opts.chips.length){
   const row=document.createElement('div');row.className='gearChips';
   for(const c of opts.chips){
    const b=document.createElement('button');b.type='button';
    b.className='gearChip'+(c.on?' isOn':'');
    b.dataset.id=c.id;b.textContent=c.label;
    if(c.note)b.title=c.note;
    if(c.disabled)b.disabled=true;else if(c.onclick)b.onclick=c.onclick;
    row.appendChild(b);
   }
   area.appendChild(row);
  }
  let count=0;
  function card(o){
   count++;
   const b=document.createElement('button');b.type='button';
   const flagText=o.flag!==undefined?o.flag:(o.on?'已装备':'');
   b.className='gearCard'+(o.on||flagText?' isOn':'')+(o.flat?' isFlat':'');
   if(o.id)b.dataset.id=o.id;
   b.innerHTML='<span class="gearArt">'+o.art+'</span><span class="gearText"><b>'+o.name+'</b>'+(o.desc?'<em>'+o.desc+'</em>':'')+(o.story?'<span class="gearStory">'+o.story+'</span>':'')+(o.stats&&o.stats.length?'<span class="gearStats">'+stats(o.stats)+'</span>':'')+(o.reach?'<span class="gearStats gearReachRow">'+o.reach+'</span>':'')+(o.tag?'<span class="gearTag">'+o.tag+'</span>':'')+(o.drop?'<span class="dropX" role="button" tabindex="0" title="丢掉 1 件（会再确认一次）">丢弃</span>':'')+'</span>'+(flagText?'<span class="gearFlag">'+flagText+'</span>':'');
   if(o.disabled)b.disabled=true;else if(o.onclick)b.onclick=o.onclick;
   // 卡片本身是个按钮，丢弃得做成卡内的小控件：点它不能顺带触发卡片动作
   const dx=b.querySelector('.dropX');
   if(dx&&o.drop){dx.onclick=e=>{e.preventDefault();e.stopPropagation();o.drop()};
    dx.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.stopPropagation();o.drop()}}}
   area.appendChild(b);return b;
  }
  if(tab==='装备'){
   // 排序：当前装备置顶 → 威力高的在前 → 同数值按 id，保证每次打开顺序一致
   const wid=Object.keys(bag.weapons).filter(id=>bag.weapons[id]&&FieldGuide.weapons[id]);
   wid.sort((a,b)=>(a===bag.weapon?0:1)-(b===bag.weapon?0:1)||FieldGuide.weapons[b].damage-FieldGuide.weapons[a].damage||a.localeCompare(b));
   for(const id of wid){const w=FieldGuide.weapons[id],n=bag.weapons[id];
    card({id,art:picture(id,'weapon'),name:w.name+(n>1?' ×'+n:''),desc:w.text||descriptions[id]||'',
     stats:['威力 '+w.damage,'距离 '+w.reach,'间隔 '+w.delay+' 秒',w.dur?'耐久 '+(bag.wearLeft[id]??w.dur)+' / '+w.dur:''],
     on:bag.weapon===id,onclick:()=>pick.weapon(id)});
   }
   bag.shields.forEach((sh,i)=>{const d=FieldGuide.shields[sh.id];if(!d)return;
    card({id:sh.id+'-'+i,art:picture(sh.id,'shield'),name:d.name,desc:'格挡时消耗 '+d.cost+' 点耐久，破碎后要换一面。',
     stats:['耐久 '+sh.left+' / '+d.dur,'共 '+bag.shields.filter(s=>s.id===sh.id).length+' 面'],
     on:bag.shield===i,onclick:()=>pick.shield(i)});
   });
  }else if(tab==='衣装'){
   const cids=[...bag.clothes].filter(id=>FieldGuide.clothes[id]);
   cids.sort((a,b)=>(a===bag.coat?0:1)-(b===bag.coat?0:1)||FieldGuide.clothes[a].name.localeCompare(FieldGuide.clothes[b].name));
   for(const id of cids){const c=FieldGuide.clothes[id];
    card({id,art:picture(id,'coat'),name:c.name,desc:c.text,stats:['加固 '+(bag.linings?.[id]||0)+' / 3'],on:bag.coat===id,onclick:()=>pick.coat(id)});
   }
  }else if(tab==='食物'){
   // 排序：补得多的在前（生命优先于气力），同数值按名字；数量堆叠成 ×n 由名字后缀表示。
   // 普通技能药水也放在这一页（喝下去就是 60 秒增益），用 技能图标/ 里那张手绘图，不另画 SVG。
   const foods=Object.entries(FieldGuide.items).filter(([id,it])=>(bag.items[id]||0)>0&&(it.hp||it.st||id==='meat'||it.potion));
   foods.sort(([a,x],[b,y])=>((y.hp||0)-(x.hp||0))||((y.st||0)-(x.st||0))||x.name.localeCompare(y.name));
   for(const [id,it] of foods){const n=bag.items[id]||0;
    if(it.potion){
     const left=bag.buffs&&bag.buffs[id]?Math.max(0,Math.ceil((bag.buffs[id]-Date.now())/1000)):0;
     card({id,art:'<img class="gearImg" alt="" src="'+it.icon+'">',name:it.name+(n>1?' ×'+n:''),
      desc:it.text,stats:['持续 '+it.dur+' 秒','配方 '+Object.entries(it.recipe||{}).map(([k,v])=>FieldGuide.items[k].name+' ×'+v).join('，'),'售价 '+it.price],
      tag:left>0?'药效中 '+left+' 秒':'',onclick:()=>pick.use(id),drop:opts.drop?opts.drop(id):null});
     continue
    }
    const usable=(it.hp&&opts.p.hp<100)||(it.st&&opts.p.st<100);
    card({id,art:itemArt(id),name:it.name+(n>1?' ×'+n:''),
     desc:it.recipe?'营火烹调而成。':(id==='meat'?'野外素材，可在营火处烹调。':'野外采集的素材。'),
     stats:[it.hp?'生命 +'+it.hp:'',it.st?'气力 +'+it.st:'',id==='meat'?'需烹调':''].filter(Boolean),
     disabled:!usable,onclick:()=>pick.eat(id),drop:opts.drop?opts.drop(id):null});
   }
  }else if(tab==='材料'){
   const mats=Object.keys(bag.items).filter(id=>{const it=FieldGuide.items[id];return (bag.items[id]||0)>0&&it&&!it.hp&&!it.st&&!it.potion});
   mats.sort((a,b)=>(FieldGuide.items[b].price||0)-(FieldGuide.items[a].price||0)||FieldGuide.items[a].name.localeCompare(FieldGuide.items[b].name));
   for(const id of mats){const it=FieldGuide.items[id],n=bag.items[id];
    card({id,art:itemArt(id),name:it.name+' ×'+n,desc:'匠人收购的素材。',stats:['售价 '+it.price],flat:true,drop:opts.drop?opts.drop(id):null});
   }
  }else if(tab==='技能'){
   for(let i=0;i<5;i++){const sid=bag.slots[i],sk=sid?FieldGuide.skills[sid]:null;
    card({id:'slot'+i,art:skillIcon(sid),
     name:(opts.keyName?opts.keyName(bag.keys[i]):'—')+(sk?' · '+sk.name:''),desc:sk?sk.text:'空槽 · 先点这里，再选技能',
     story:sk?skillStory[sid]:'',stats:sk?['冷却 '+sk.cd+' 秒','耗气 '+sk.cost]:[],reach:sid?reachArt(sid):'',flag:opts.slot===i?'当前槽':'',onclick:()=>pick.slot(i)});
   }
   for(const id of bag.learned){const sk=FieldGuide.skills[id];if(!sk)continue;
    const on=bag.slots.includes(id);
    card({id,art:skillIcon(id),name:sk.name,desc:sk.text,story:skillStory[id]||'',stats:['冷却 '+sk.cd+' 秒','耗气 '+sk.cost],reach:reachArt(id),tag:on?'':'未装配',flag:on?'已装配':'',onclick:()=>pick.skill(id)});
   }
  }
  // 空分类不再是一片空白：给一句「这里为什么空、上哪去弄」
  if(!count){
   const hint={装备:'背上还没有能打的家伙。到铜帆港的兽材组装台拼一把，或捡起敌人的掉落。',
    衣装:'身上只有出门那身。衣装要去铜帆港找裁缝，或在神庙里开箱。',
    食物:'行囊里没有吃的。摘浆果、猎兽取肉，营火边能烹调。',
    材料:'没有素材。矿脉、兽尸和神庙箱子都会掉。',
    技能:'还没有学到技能。三位守主各给两招。'}[tab];
   if(hint){const p=document.createElement('p');p.className='gearEmpty';p.textContent=hint;area.appendChild(p)}
  }
  body.replaceChildren(area);
 }
 function preview(id){
  const icon=document.createElement('div');icon.style.cssText='width:116px;float:right;margin:0 0 8px 12px';icon.innerHTML=picture(id,'weapon');
  document.getElementById('panelBody').prepend(icon);
 }
 return {render,preview};
})();
