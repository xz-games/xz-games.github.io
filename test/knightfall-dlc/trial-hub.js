'use strict';
(() => {
  const roster=window.roster;
  roster.choose(selIdx);
  function drawResident(){
    const screen=ctx;
    beginPixelWorld();
    ctx.drawImage(cell,456,80,448,352);
    drawPlayer();
    bsDraw(ctx);
    drawFx();
    ctx.restore();
    post();
    ctx=screen;
    ctx.save();
    ctx.beginPath();ctx.rect(456,80,448,352);ctx.clip();
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(pv,0,0,VW,VH);
    ctx.restore();
  }
  const cell=document.createElement('canvas');
  cell.width=112;
  cell.height=88;
  const pen=cell.getContext('2d');
  function tile(color,x,y,w=1,h=1){
    pen.fillStyle=color;
    pen.fillRect(Math.floor(x),Math.floor(y),w,h);
  }
  const mage=[
    '......aa......','.....abb......','....abbba.....','...abbccba....',
    '..abbcccbba...','aabbbbbbbbbaa.','.aaaaaaaaaaa..','..addddddda...',
    '..adfeefeda...','...aggggga....','..abagggaab...','.abbba gaabba.'.replace(' ',''),
    '.abcbaaaabca..','abcbbabbabcca.','abbbaabbabbaa.','aaaaaaaaaaaaa.'
  ];
  function paintCell(){
    tile('#090c19',0,0,112,88);
    for(let j=0;j<10;j++){
      for(let i=-1;i<9;i++){
        const bx=i*14+(j%2)*7,by=j*8;
        tile(['#25283d','#202438','#2a2e44'][(i+4+j*7)%3],bx,by,13,7);
        tile('#393e55',bx+1,by,11,1);
        tile('#181d30',bx+2,by+6,11,1);
        tile('#36394f',bx+3+(j+i+1)%6,by+3,2);
      }
    }
    for(const side of [0,102]){
      for(let j=0;j<8;j++){
        tile('#101423',side,j*10,10,9);
        tile('#292c42',side+2,j*10,6,8);
      }
    }
    tile('#0b1029',43,5,28,34);
    tile('#263e70',45,7,24,30);
    for(let row=-8;row<=8;row++){
      const w=Math.floor(Math.sqrt(64-row*row));
      tile('#caf4ff',58-w,20+row,2*w+1);
    }
    for(let i=46;i<70;i+=6){
      tile('#111628',i,6,2,32);
      tile('#465776',i,6,1,31);
    }
    tile('#12182b',44,25,26,2);
    tile('#8198b9',41,38,32,1);
    for(let i=0;i<45;i++){
      tile('#9bcaff22',44-i*.47,39+i,24+Math.floor(i*.24));
    }
    for(let i=0;i<112;i+=11){
      tile('#56607a',i,80,10,1);
      tile('#31374f',i,81,10,3);
      tile('#171b2b',i+1,84,9,2);
    }
    for(let j=0;j<3;j++){
      for(let i=0;i<4;i++)tile('#a5dcff44',30+i*7-j,80+j,5);
    }
    for(let i=0;i<34;i++){
      const inset=Math.max(0,6-Math.floor(Math.sqrt(i)*3));
      tile('#131123',12+inset,46+i,21-2*inset);
      tile('#765296',14+inset,48+i,17-2*inset);
      tile('#38245e',15+inset,49+i,15-2*inset);
    }
    for(let i=17;i<31;i+=4)tile('#151127',i,52,2,28);
    tile('#161323',14,61,17,2);
    const colors={a:'#17132d',b:'#675395',c:'#a88be1',d:'#312244',e:'#624058',f:'#98fcff',g:'#d3c5bc'};
    mage.forEach((row,j)=>[...row].forEach((v,i)=>{
      if(colors[v])tile(colors[v],79+i,64+j);
    }));
    tile('#c59255',94,66,1,14);
    tile('#8afaff',93,64,3,3);
    for(const i of [37,76]){
      tile('#121326',i-1,56,5,2);
      tile('#c69967',i,52,3,4);
      tile('#ed8137',i,49,3,3);
      tile('#fff3a1',i+1,48,1,4);
    }
  }
  paintCell();
  function hit(left,top,width,height){
    return mouse.clicked && mouse.x>=left && mouse.x<left+width && mouse.y>=top && mouse.y<top+height;
  }
  selectInput=function(){
    if(tapped('KeyL')||mouse.clicked&&langHit(mouse.x,mouse.y)){toggleLang();return false;}
    for(let i=0;i<6;i++){
      if(hit(24+i%3*132,80+Math.floor(i/3)*58,125,50)){roster.choose(i);return false;}
    }
    for(let i=0;i<3;i++){
      if(hit(24,214+i*61,389,56)){roster.choose(selIdx,i);return false;}
    }
    if(hit(24,408,389,39)||tapped('Enter')){roster.equip();return false;}
    if(tapped('KeyB')||hit(765,300,84,108)||tapped('KeyE')&&player.x>740){window.hubMage.open();return false;}
    if(hit(490,222,112,186)||hit(456,439,448,42)||tapped('KeyE')&&player.x<608){
      if(!roster.unlocked(roster.tier)){roster.notifyLocked();return false;}
      if(roster.equip()){beginRun();return true;}
      return false;
    }
    if(tapped('KeyE'))roster.cycle();
    return 'practice';
  };
  drawSelect=function(){
    ctx.save();
    ctx.fillStyle='#090c17';ctx.fillRect(0,0,VW,VH);
    ctx.imageSmoothingEnabled=false;
    ctx.drawImage(cell,456,80,448,352);
    ctx.textAlign='center';
    function label(str,x,y,color='#dce5f4',size=14){
      ctx.fillStyle=color;ctx.font='bold '+size+'px Microsoft YaHei';ctx.fillText(str,x,y);
    }
    function card(left,top,width,height,on){
      ctx.fillStyle=on?'#deb878':'#354056';ctx.fillRect(left,top,width,height);
      ctx.fillStyle=on?'#2d3449':'#141c2d';ctx.fillRect(left+2,top+2,width-4,height-4);
    }
    // 英文版（itch.io 默认）在页面顶上挂一行游戏英文名：KNIGHTFALL（中文界面保持原样）
    if (typeof settings !== 'undefined' && settings.lang === 'en') label('K N I G H T F A L L', 218, 24, '#7f96b2', 11);
    label(T('骑士与战衣','Knight & attire'),218,49,'#f5d99d',22);
    for(let i=0;i<6;i++){
      const left=24+i%3*132,top=80+Math.floor(i/3)*58;
      card(left,top,125,50,i===selIdx);
      label(T(CHARACTERS[i].name,['Azure','Frost','Crimson','Gale','Gold','Twilight'][i]),left+62,top+30,CHARACTERS[i].trim);
    }
    for(let i=0;i<3;i++){
      const top=214+i*61;
      card(24,top,389,56,i===roster.tier);
      label(roster.name(i),106,top+23,'#ffe3b1');
      label(roster.bonus(i),106,top+43,'#9db2cd',12);
      const price=skinCommerce.price(i);
      label(roster.unlocked(i)?T('已拥有','Owned'):roster.eligible(i)?T('金币 / 水晶 / 钻石 ','Gold / Crystal / Gem ')+price.join('/'):T('上一款通关后购买','Clear prior skin'),299,top+32,'#b3dcd8',12);
    }
    card(24,408,389,39,true);
    label(roster.unlocked(roster.tier)?T('装备','Equip'):T('购买并装备','Buy & equip'),218,433);
    label(roster.message||T('点击预览皮肤','Click to preview'),218,472);
    drawResident();
    label(T('试炼之门','Trial gate'),545,249,'#edd4ff');
    label(T('魔法师','Mage'),800,316,'#efdcb0');
    // 新手最常卡住的地方：不知道要点这扇门才开始。门框描一圈呼吸光 + 上方箭头和一行字
    {
      const pu=.5+.5*Math.sin(performance.now()/420);
      const bob=Math.sin(performance.now()/620)*4;
      ctx.save();
      ctx.textAlign='center';
      ctx.fillStyle='rgba(255,232,170,'+(.55+.45*pu).toFixed(3)+')';
      ctx.font='bold 15px Microsoft YaHei';
      ctx.fillText(T('点这扇门开始','Click this gate to start'),546,199);
      // 门上方一枚慢慢上下浮的箭头，替掉原来那个贴在门上的方框
      const ax=546,ay=212+bob;
      ctx.fillStyle='rgba(255,232,170,'+(.55+.45*pu).toFixed(3)+')';
      ctx.beginPath();
      ctx.moveTo(ax,ay+13);
      ctx.lineTo(ax-10,ay);
      ctx.lineTo(ax-4,ay);
      ctx.lineTo(ax-4,ay-8);
      ctx.lineTo(ax+4,ay-8);
      ctx.lineTo(ax+4,ay);
      ctx.lineTo(ax+10,ay);
      ctx.closePath();ctx.fill();
      ctx.restore();
    }
    const hero=selIdx;
    const heroName=T(CHARACTERS[hero].name,['Azure','Frost','Crimson','Gale','Gold','Twilight'][hero]);
    const locked=!roster.unlocked(roster.tier);
    card(456,439,448,42,true);
    label(heroName+' · '+roster.name(roster.tier)+(locked?T(' · 需先解锁',' · Locked'):T(' · 开始试炼',' · Start trial')),680,465,'#ffe3b1');
    label(T('B 交易   A/D 移动   空格 跳跃   Shift 闪现   左键 攻击   右键 拉弓   Q 连射','B Trade   A/D Move   Space Jump   Shift Dash   LMB Attack   RMB Bow   Q Shoot'),480,516,'#9bb2cb');
    ctx.restore();
    drawLangBtn();
    if(window.hubMage.isOpen())drawHUD();
    else if (typeof window.drawTestPanel === 'function') window.drawTestPanel();   // 开发版才有测试面板
  };
})();
