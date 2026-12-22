'use strict';
(()=>{
 const select=document.getElementById('gameLanguage'),key='fogbell-language';
 // 默认英文：玩家主要在美国
 let lang='en';
 // 站点用 xzLang2，雾钟自己用 fogbell-language：两个都读，切了哪边都跟着变
 try{const saved=localStorage.getItem(key)||localStorage.getItem('xzLang2');if(saved==='zh'||saved==='en')lang=saved}catch{}
 select.value=lang;
 select.onchange=()=>{try{localStorage.setItem(key,select.value);localStorage.setItem('xzLang2',select.value)}catch{}location.reload()};
 if(lang!=='en'){document.title='雾钟大陆';return}
 document.documentElement.lang='en';document.title='Fogbell Realms';
 const phrases={
 '穿过松林和废矿，敲响失落的古钟。':'Cross the pine forest and abandoned mines to ring the lost bells.',
 '攀过折页石庭，校准潮汐星台。集齐三位守主的传承，进入雾冠王城。':'Climb the stone court, align the tidal observatory, and claim three shrine legacies to enter the royal city.',
 '演武场可直接挑战四阵。主线冒险从铜帆港出发。':'Fight four arena waves or begin the story at Copper Sail Harbor.',
 '进入演武场':'Enter arena','继续冒险':'Continue adventure','确认重新开始':'Confirm new game','重新开始本地冒险？':'Start a new adventure?','将覆盖这一份冒险进度。':'This replaces the current save.','重新开始':'New game','保留进度':'Keep save','启程':'Start adventure','雾钟':'Fogbell ','大陆':'Realms','巡钟人':'Bell Keeper','去港口中央找守钟人':'Find the bell keeper in the center of the harbor','唤醒古钟':'Ring the ancient bells','寻找三位守主的传承':'Claim the three shrine legacies','回铜帆港向守钟人报信':'Return to the bell keeper at Copper Sail Harbor','铜帆领主 · 自由探索':'Lord of Copper Sail · Free exploration','铜帆港':'Copper Sail Harbor','赤砂矿庭':'Red Sand Quarry','鸣苇神庙':'Reed Shrine','风籁神庙':'Wind Shrine','余烬神庙':'Ember Shrine','沉轨神庙':'Sunken Rail Shrine','烬环火山':'Ember Volcano','炉山驿':'Furnace Station','断潮演武场':'Tidebreak Arena','雾冠王城':'Mistcrown Citadel','雾冠魔王':'Mistcrown Overlord','击败':'Defeat ','按住划动 · 松开挥出':'Drag to aim, release to swing','持盾＋左键':'Block + LMB','持盾 / 瞄准':'Block / aim','左键':'LMB','右键':'RMB','空格':'Space','中键':'MMB','盾反':'Parry','跳跃':'Jump','锁定':'Lock on','闪避':'Dodge','背包与装备':'Inventory & gear','怪物图鉴':'Bestiary','战斗手册':'Combat guide','背包':'Inventory','地图':'Map','视角':'Camera','休息一下':'Paused','行囊':'Pack','关闭音效':'Mute audio','开启音效':'Enable audio','生命':'Health','药瓶':'Flasks','保存':'Save','铜铢':'coins','护甲':'Armor','佩剑':'Sword','级':' Lv.','收起地图':'Close map','返回':'Back','继续':'Continue','旅行短剑':'Traveler sword','柳木盾':'Willow shield','持盾':'Block','松开左键':'Release LMB','蓄力重斩':'Charged strike','交锋':'Engaged','收招':'Recovering','上车':'Board','下车':'Dismount','矿车棚':'Cart station','矿车':'Minecart','乘车或击打加速':'Ride or strike to accelerate','击打矿车撞门':'Strike the cart to break the gate','点亮三盏石灯':'Light the three lamps','步行至东厅敲响铜铃':'Ring the bell in the east hall','已解封':' cleared','购买':'Buy','装备':'Equip','武器':'Weapons','材料':'Materials','技能':'Skills','盾牌':'Shields','服装':'Clothing','料理':'Cooking','精力':'Stamina','对话':'Talk','交易':'Trade',
 'iPad / 触屏：左摇杆走动，点屏幕挥刀；点在钟、门、宝箱、人身上会直接交互，按住 1 秒再滑是拖刀，拖动转视角。':'iPad / touch: left stick to move, tap to attack. Tapping a bell, gate, chest or person interacts with it directly. Hold 1 second then drag to slash; drag to look around.',
 'iPad 触屏模式':'iPad touch mode'
 };

 const hasHan=/[\u3400-\u9fff]/;
 const curated=window.fogbellCurated||{};
 const extras={
  '语言':'Language','继续冒险':'Continue adventure','交谈':'Conversation','守钟人 · 阿岚':'Aran, Bell Keeper','铸剑师':'Swordsmith','矿车 · E 乘车或击打加速':'Minecart · E to ride, strike to accelerate',
  '霜松狼王':'Frostpine Wolf King','赤齿地君':'Redfang Burrow Lord','裂骨岩母':'Bonecrag Matriarch','榆木棒':'Elm Club','雁翎刀':'Feather Saber','白蜡长枪':'Ash Spear','月纹斧':'Moonsigil Axe','锻岩锤':'Stoneforge Hammer','灰羽弓':'Greyfeather Bow','雾冠长剑':'Mistcrown Longsword','铆铜圆盾':'Bronze Buckler','塔纹大盾':'Tower Shield','巡钟披风':'Bellkeeper Cloak','铁叶锁甲':'Ironleaf Mail','赤猎战衣':'Red Hunter Garb','岚帆斗篷':'Galesail Cloak','陨星追击':'Meteor Strike','岚帆':'Galesail','风举':'Updraft','引潮':'Tide Pull','缚星索':'Star Snare','穿云':'Cloudpiercer','裂甲':'Armor Break','石衣':'Stoneguard','回春':'Renewal','回响':'Echo','青纹晶':'Azure Crystal','鲜肉':'Fresh Meat','香叶':'Aromatic Leaf','野浆果':'Wild Berries','坐标':'Coordinates','未觉醒':'Dormant','火':'Fire','水':'Water','土':'Earth','光':'Light','风':'Wind','影':'Shadow','铜帆领主':'Lord of Copper Sail'
 };
 // 词条键统一去空白：源码里 '威力 ' 这种带尾空格的键会把空格吃掉，造成 "power13"
 const layers=[window.fogbellEnglish||{},window.fogbellGenerated||{},phrases,curated,extras];
 const dictionary=Object.create(null);
 for(const layer of layers)for(const k of Object.keys(layer)){
  const nk=k.replace(/[\s\u3000]+/g,' ').trim();
  if(nk)dictionary[nk]=String(layer[k]).replace(/[\s\u3000]+/g,' ');
 }
 const normKey=k=>k.replace(/[\s\u3000]+/g,' ').trim();
 const curatedNorm=Object.create(null);   // 人工层键也统一空白，否则 '划刀　…' 这种带全角空格的键永远对不上
 for(const k of Object.keys(curated||{}))curatedNorm[normKey(k)]=String(curated[k]).replace(/[\s\u3000]+/g,' ');
 const keys=Object.keys(dictionary).filter(k=>k&&hasHan.test(k)&&(k.length>1||curatedNorm[k]));
 const curKeys=keys.filter(k=>curatedNorm[k]).sort((a,b)=>b.length-a.length);      // 人工词条先上场
 const restKeys=keys.filter(k=>!curatedNorm[k]).sort((a,b)=>b.length-a.length);
 const escape=k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const curPattern=curKeys.length?new RegExp(curKeys.map(escape).join('|'),'g'):null;
 const restPattern=restKeys.length?new RegExp(restKeys.map(escape).join('|'),'g'):null;
 const SPACE=/[A-Za-z0-9]$/;
 const pad=(s,i,out)=> (i>0&&SPACE.test(out[out.length-1])?' ':'')+s;
 function oneLine(text){
  const trimmed=text.trim().replace(/[\s\u3000]+/g,' ');
  if(curatedNorm[trimmed])return text.replace(text.trim(),()=>curatedNorm[trimmed]);   // 人工整串优先
  if(dictionary[trimmed]&&(/。/.test(trimmed)||!/、/.test(trimmed)))return text.replace(text.trim(),()=>dictionary[trimmed]);   // 整句（带句号）或普通短串走整条机翻；只有不带句号的顿号清单才拆词，让地名压过机翻
  let out=text;
  const sweep=(p)=>{   // 逐段替换，按已生成的输出判断要不要补空格
   if(!p)return;
   const re=new RegExp(p.source,'g');
   let m,res='',last=0;
   while((m=re.exec(out))){
    if(!m[0].length){re.lastIndex++;continue}
    res+=out.slice(last,m.index);
    const rep=dictionary[m[0]];
    if(rep&&/[A-Za-z0-9]/.test(res[res.length-1]||''))res+=' ';
    res+=rep;
    last=m.index+m[0].length;
   }
   out=res+out.slice(last);
  };
  sweep(curPattern);sweep(curPattern);sweep(restPattern);sweep(restPattern);   // 各跑两遍：相邻词条拼接时第二遍才看得到前一段的英文
  if(/[A-Za-z]/.test(out)){
   out=out.replace(/([A-Za-z0-9])([东南西北])/g,(m,a,b)=>a+' '+({东:'East',南:'South',西:'West',北:'North'})[b]);   // 残留方位后缀
   out=out.replace(/([A-Za-z0-9])([坡外])/g,(m,a,b)=>a+' '+({坡:'slope',外:'(outside)'})[b]);
   out=out.replace(/、/g,', ').replace(/，/g,', ').replace(/。/g,'. ').replace(/；/g,'; ').replace(/\u3000/g,' ').replace(/ {2,}/g,' ').trim();
   out=out.replace(/(\d+)\s*面(?![A-Za-z])/g,'$1 shield').replace(/(\d+)\s*条(?![A-Za-z])/g,'$1 entries');   // 数字+量词
   out=out.replace(/No\. (\d+) floor/g,'Floor $1');
  }
  return out;
 }
 function translate(text){
  if(!hasHan.test(text))return text;
  if(text.includes('\n'))return text.split('\n').map(l=>l?oneLine(l):l).join('\n');   // 多行正文逐段翻，段落词条才对得上
  return oneLine(text);
 }
 window.fogbellText=translate;
 window.__fogbellDict=dictionary;   // 调试用：查词条实际值
 const attributes=['aria-label','title','placeholder','alt'];
 function attrs(el){for(const k of attributes){const v=el.getAttribute(k);if(v&&hasHan.test(v)){const t=translate(v);if(t!==v)el.setAttribute(k,t)}}}
 function convert(node){
  if(node.nodeType===3){if(node.parentElement?.closest('script,style,select'))return;const old=node.data,next=translate(old);if(next!==old)node.data=next;return}
  if(node.nodeType!==1||node.matches('script,style,select'))return;
  attrs(node);
  const walk=document.createTreeWalker(node,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT);
  while(walk.nextNode()){const n=walk.currentNode;if(n.nodeType===3)convert(n);else attrs(n)}
 }
 convert(document.body);
 new MutationObserver(records=>{for(const r of records){if(r.type==='attributes')attrs(r.target);else if(r.type==='characterData')convert(r.target);else for(const n of r.addedNodes)convert(n)}}).observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:attributes});
})();
