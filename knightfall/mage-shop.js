'use strict';
(() => {
  const key='knight2d.mage-trades.v1';
  const prices={1:[12,1,1],2:[28,2,3],3:[22,2,2],5:[16,1,1],6:[18,1,2],7:[24,2,2],8:[35,3,4]};
  let unlocked=[0,4], ownedSkins=['0:0'], open=false, chosen=1, message='';
  try {
    const saved=JSON.parse(localStorage.getItem(key)||'null');
    if(saved && Array.isArray(saved.skills)) {
      unlocked=[...new Set([0,4,...saved.skills.filter(n=>Number.isInteger(n)&&n>=0&&n<SKILLS.length)])];
      if(Array.isArray(saved.skins)) ownedSkins=[...new Set(['0:0',...saved.skins.filter(x=>typeof x==='string')])];
      if(saved.wallet && typeof saved.wallet==='object') for(const k of ['coin','crystal','diamond']) {
        if(Number.isSafeInteger(saved.wallet[k]) && saved.wallet[k]>=0) wallet[k]=saved.wallet[k];
      }
    }
  } catch (_) {}
  const originalSave=saveWallet;
  function saveTrade(){
    const value={skills:unlocked,skins:ownedSkins,wallet:{coin:wallet.coin,crystal:wallet.crystal,diamond:wallet.diamond}};
    try {localStorage.setItem(key,JSON.stringify(value));return true;}catch(_){return false;}
  }
  saveWallet=function(){saveTrade();originalSave();};
  function has(id){return !!window.skinTestMode || unlocked.includes(id);}
  function purchase(id){
    if(has(id)){message=settings.lang==='en'?'Already unlocked':'这个技能已经解锁';return;}
    const price=prices[id];
    if(!price)return;
    const [coin,crystal,diamond]=price;
    if(wallet.coin<coin || wallet.crystal<crystal || wallet.diamond<diamond){message=settings.lang==='en'?'Not enough materials':'材料不足，再收集一些吧';return;}
    wallet.coin-=coin;wallet.crystal-=crystal;wallet.diamond-=diamond;unlocked.push(id);
    if(!saveTrade()){
      wallet.coin+=coin;wallet.crystal+=crystal;wallet.diamond+=diamond;unlocked=unlocked.filter(n=>n!==id);
      message=settings.lang==='en'?'Could not save purchase':'保存失败，交易已取消';return;
    }
    originalSave();message=settings.lang==='en'?'Skill unlocked!':'交易成功，技能已解锁！';
  }
  rollLoot=function(boss){
    const r=Math.random();
    return boss && r<.06 ? 'crystal' : r<(boss?.38:.13) ? 'diamond' : 'coin';
  };
  window.skinCommerce={
    has(c,i){return !!window.skinTestMode || ownedSkins.includes(c+':'+i);},
    price(i){return [[12,1,1],[24,2,2],[36,3,3]][i];},
    buy(c,i){
      const id=c+':'+i, price=this.price(i);
      if(!price || this.has(c,i))return this.has(c,i)?'owned':'invalid';
      const [coin,crystal,diamond]=price;
      if(wallet.coin<coin || wallet.crystal<crystal || wallet.diamond<diamond)return 'insufficient';
      wallet.coin-=coin;wallet.crystal-=crystal;wallet.diamond-=diamond;ownedSkins.push(id);
      if(!saveTrade()){
        wallet.coin+=coin;wallet.crystal+=crystal;wallet.diamond+=diamond;
        ownedSkins=ownedSkins.filter(x=>x!==id);return 'save-error';
      }
      originalSave();return 'purchased';
    }
  };
  const request=combatArt.request;
  combatArt.request=function(){
    const id=settings.order[player.slot];
    if(!has(id)){
      floatText(player.x,player.y-100,settings.lang==='en'?'Visit the mage to unlock':'找魔法师解锁技能','#ffc784',16);
      return;
    }
    request();
  };
  window.hubMage={
    open(){open=true;message='';window.hubMageActive=true;},
    isOpen(){return open && !!window.hubMageActive;}
  };
  const oldUpdate=update;
  update=function(dt){
    if(open && (!selecting || window.hubMageActive)){
      if(tapped('Escape')||tapped('KeyB')){open=false;window.hubMageActive=false;}
      if(tapped('ArrowUp')||tapped('KeyW'))chosen=(chosen+SKILLS.length-1)%SKILLS.length;
      if(tapped('ArrowDown')||tapped('KeyS'))chosen=(chosen+1)%SKILLS.length;
      if(mouse.clicked){
        // 点面板外面（全屏遮罩的区域）= 直接关掉，跟设置面板一个逻辑（iPad 上不用去找按钮）
        if(mouse.x<140||mouse.x>820||mouse.y<35||mouse.y>510){
          open=false;window.hubMageActive=false;mouse.clicked=false;return;
        }
        if(mouse.x>=180&&mouse.x<=780&&mouse.y>=145&&mouse.y<433){
          const i=Math.floor((mouse.y-145)/32);if(i>=0&&i<SKILLS.length){if(chosen===i)purchase(i);else chosen=i;}
        }
        if(mouse.x>=350&&mouse.x<=610&&mouse.y>=450&&mouse.y<=488)purchase(chosen);
        mouse.clicked=false;
      }
      if(tapped('Enter')||tapped('Space'))purchase(chosen);
      pressed.clear();mouse.down=false;mouse.fireR=false;return;
    }
    if(selecting && !window.hubMageActive)open=false;
    oldUpdate(dt);
  };
  const hud=drawHUD;
  drawHUD=function(){
    hud();
    ctx.save();ctx.textAlign='left';ctx.fillStyle='#ffe1a1';ctx.font='bold 12px Microsoft YaHei';

    if(open){
      const en=settings.lang==='en';ctx.fillStyle='rgba(3,8,18,.91)';ctx.fillRect(0,0,VW,VH);
      ctx.fillStyle='#14243a';ctx.fillRect(140,35,680,475);ctx.strokeStyle='#c7a96c';ctx.lineWidth=2;ctx.strokeRect(140,35,680,475);
      ctx.fillStyle='#6f5b9b';ctx.fillRect(166,78,38,35);ctx.fillRect(176,63,18,18);
      ctx.fillStyle='#a590c5';ctx.fillRect(162,90,46,6);ctx.fillStyle='#e8cdb0';ctx.fillRect(176,98,18,16);
      ctx.fillStyle='#20253b';ctx.fillRect(175,115,22,20);ctx.fillStyle='#b89867';ctx.fillRect(212,78,4,58);ctx.fillStyle='#90e5f5';ctx.fillRect(208,72,12,10);
      ctx.textAlign='left';ctx.fillStyle='#f6e6b8';ctx.font='bold 22px Microsoft YaHei';ctx.fillText(en?'THE MAGE':'魔法师 · 技能交易',238,85);
      ctx.font='13px Microsoft YaHei';ctx.fillStyle='#b8cad9';ctx.fillText(en?'Permanent unlock · rare energy crystals':'永久解锁技能 · 能量水晶十分稀有',238,110);
      ctx.textAlign='right';ctx.fillText((en?'Gold ':'金币 ')+wallet.coin+'   '+(en?'Crystal ':'水晶 ')+wallet.crystal+'   '+(en?'Diamond ':'钻石 ')+wallet.diamond,784,130);
      const english=['Spirit Arrow','Rift','Meteor','Blades','Blood Moon','Frost','Flame','Shadow','Judgment'];
      for(let i=0;i<SKILLS.length;i++){
        const y=145+i*32,p=prices[i];ctx.fillStyle=chosen===i?'#34465c':'#1a293b';ctx.fillRect(180,y,600,29);
        ctx.textAlign='left';ctx.fillStyle=SKILLS[i].color;ctx.font='bold 14px Microsoft YaHei';ctx.fillText(en?english[i]:SKILLS[i].name,193,y+20);
        ctx.textAlign='right';ctx.fillStyle=has(i)?'#91d3ac':'#e6d0a2';ctx.font='13px Microsoft YaHei';
        ctx.fillText(has(i)?(en?'UNLOCKED':'已解锁'):(en?'Gold '+p[0]+'  Crystal '+p[1]+'  Diamond '+p[2]:'金币 '+p[0]+'   水晶 '+p[1]+'   钻石 '+p[2]),765,y+20);
      }
      ctx.fillStyle='#9a7140';ctx.fillRect(350,450,260,38);ctx.fillStyle='#fff2d2';ctx.textAlign='center';ctx.font='bold 15px Microsoft YaHei';ctx.fillText(en?'Purchase selected skill':'购买选中技能',480,475);
      ctx.font='12px Microsoft YaHei';ctx.fillStyle='#d8d9d4';ctx.fillText(message || (en?'↑↓ Select · Enter Buy · B / Esc Close':'上下选择 · 回车购买 · B / Esc 关闭'),480,504);
    }
    ctx.restore();
  };
})();
