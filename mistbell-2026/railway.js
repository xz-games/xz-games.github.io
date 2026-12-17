'use strict';
const Railway=(()=>{
 const site={name:'沉轨神庙',x:238,z:-36,rx:36,rz:21,top:8,tint:0xb5a37e};
 function create(ctx){
  const {T,W,scene,P,state,object,interactives,label,note,persist,spark,panel,resume}=ctx;
  const history=state.bag.journal,base=site.top;
  const walls=[],gates=[],switches=[],floor=new T.Group();scene.add(floor);
  const rock=0x756e67,bronze=0xb99861,cap=0xc4b396;
  function block(x,z,w,d,h,color=rock,y=0){return W.part(floor,'box',color,x,base+y+h/2,z,w,h,d)}
  function wall(x,z,w,d,h=6){
   walls.push({x,z,w,d});block(x,z,w,d,h);block(x,z,w+.23,d+.23,.34,cap,h);
   for(let j=1;j<=3;j++)block(x,z,w+.05,d+.05,.12,j===3?bronze:0x968778,j*1.55);
  }
  function sign(x,z,name,type,h=3){
   const o=object(x,z,name,type),s=label(name);s.position.y=h;o.g.add(s);interactives.push(o);return o;
  }
  for(const z of [-46,-26])wall(238,z,58,.8);
  for(const x of [209,228,247,267]){
   for(const z of [-42.4,-29.6])wall(x,z,.95,7.25);
   block(x,-36,1.32,6,1,cap,5.2);
   // 嵌铜门楣、层叠柱脚与双面纹旗
   block(x,-36,1.56,6.4,.16,bronze,5.15);
   block(x,-36,1.68,6.6,.2,rock,6.15);
   const dye=x===228?0x176867:x===247?0xa84330:0x324e65;
   for(const z of [-39,-33]){
    for(const h of [.12,.39,1.08,4.28])block(x,z,1.63,1.62,.13,bronze,h);
    block(x,z,1.81,1.78,.25,rock,0);
    for(const side of [-1,1]){
     const face=x+side*.78;
     block(face,z,.18,1.42,.11,bronze,4.22);
     block(face,z,.05,1.06,2.24,dye,2);
     block(face,z,.055,.74,.74,dye,1.64).rotation.x=Math.PI/4;
     for(const k of [0,1])block(face+side*(.05+.025*k),z,.03,.68-.31*k,.68-.31*k,k?dye:0xffd988,2.73+.155*k).rotation.x=Math.PI/4;
     block(face+side*.06,z,.03,.06,.65,bronze,1.88);
    }
   }
   for(const k of [0,1,2])block(x,-36,1.76+k*.05,1.12-k*.33,1.12-k*.33,[rock,bronze,0x58cfc1][k],5.13+.165*k).rotation.x=Math.PI/4;
   for(const z of [-39,-33]){block(x,z,1.5,1.45,5.4,0x958a79);block(x,z,1.73,1.74,.32,bronze,4.65)}
   // 「九」09:40：柱脚要挡人（外观 1.5×1.45 / 1.73×1.74，按外接 +0.12 登记一个实心盒）
   for(const z of [-39,-33])W.solid(x,z,base,base+5.9,.87,.87,0);
  }
  for(let j=0;j<16;j++)for(const z of [-44.9,-27.1]){
   const x=211+j*3.55,h=4.1+.38*Math.cos(j);
   W.part(floor,'taper',j%2?0x877d6f:0x928776,x,base+h*.5,z,.54,h,.54);
   block(x,z,1.43,1.32,.24,cap,h);
   // 「九」09:40：廊柱要挡人（柱身 .54 见方，按外观 +0.12 登记）
   W.solid(x,z,base,base+h,.39,.39,0);
  }
  for(let j=0;j<28;j++)for(let i=0;i<8;i++)block(211+j*2,-43+i*2,1.97,1.97,.063,[0x9a917f,0xafa18b,0xa69986][(i+j*7)%3],-.018);
  for(const z of [-36.58,-35.42])block(220,z,19,.09,.105,0x535f61,.065);
  for(let x=211;x<=229;x++)block(x,-36,.26,1.99,.055,0x694d38,.045);
  for(const z of [-41.9,-30.1]){
   block(238,z,55,.38,.022,0x414f52,.044);
   for(const x of [211,215,219,223,227,231,235,239,243,247,251,255,259,263])block(x,z,.61,.61,.031,bronze,.048).rotation.y=Math.PI/4;
  }
  W.batchJoint(floor);
  function gate(x){const g=new T.Group();g.position.set(x,base,-36);scene.add(g);
   for(let i=-2;i<=2;i++)W.part(g,'box',i?0x674d3c:bronze,0,2.45,i*.89,.4,4.9,.78);
   for(const y of [.54,3.88])W.part(g,'box',bronze,0,y,0,.58,.32,4.46);W.batchJoint(g);gates.push(g)}
  gate(228);gate(247);gate(267);
  const entry=sign(205,-36,'沉轨神庙 · 矿道铭文','railEntry');
  W.part(entry.g,'taper',cap,0,1,0,.68,2,.68);
  let onboard=false,direction=1;
  const cart=sign(212,-36,'矿车 · E 乘车或击打加速','cart',2.35);
  Object.assign(cart,{cart:true,radius:1.02,height:1.67,speed:0});
  W.part(cart.g,'box',0x604738,0,.56,0,1.92,.25,1.45);
  for(const s of [-1,1]){W.part(cart.g,'box',0x9a6642,0,1,s*.71,1.92,.86,.11);W.part(cart.g,'box',0x764d33,s*.9,1,0,.16,.86,1.46);
   for(const x of [-.62,.62])W.part(cart.g,'cyl',0x394b4b,x,.34,s*.64,.31,.2,.31,Math.PI/2);
   W.part(cart.g,'box',bronze,0,1.43,s*.71,2.06,.09,.18)}
  const altar=sign(263,-36,'铜铃 · E 敲响','railBell',3.4);
  W.part(altar.g,'taper',bronze,0,1.4,0,1,2.2,1);W.part(altar.g,'disc',0xf1ce80,0,.47,0,1.15,.26,1.15);
  for(let i=0;i<3;i++){
   const o=sign(234+i*4,-42,['松纹','潮纹','星纹'][i],'railSwitch',2.95);o.index=i;
   W.part(o.g,'taper',cap,0,.77,0,.65,1.54,.65);o.light=W.part(o.g,'gem',bronze,0,1.89,0,.51,.61,.51);switches.push(o)
  }
  const tablet=sign(238,-30,'双环石碑 · 读线索','railClue');W.part(tablet.g,'box',rock,0,1,0,1.7,2,.45);
  let mask=0,stage=history.railWon?3:history.railStage||0;
  function refresh(){
   for(const [i,g] of gates.entries())g.visible=stage<=i;
   for(const o of switches)o.light.material=W.mat((mask&(1<<o.index))||stage>=2?0x7fe8ce:0x704b36);
   if(stage>=1){cart.x=226;cart.speed=0;cart.g.position.x=226}
  }
  function advance(n){stage=n;history.railStage=n;refresh();persist();spark(209+19*n,base+1,-36,0x9aeee2,18)}
  function hit(stroke){if(stage>0&&cart.x>=225.99)direction=-1;else if(cart.x<=212.01)direction=1;
   cart.speed=SummitLine.boost(cart.speed,stroke,.82);
   spark(cart.x,base+.77,-36,0xffcb89);note('车速 '+Math.round(cart.speed)+' · 冲门需要 8',.7)}
  function interact(o){
   if(o===cart){
    onboard=!onboard;if(!onboard){P.z=-34;P.y=base}
    note(onboard?'左键击打推进 · E 下车':'已下车');return true;
   }
   if(o===entry){panel('沉轨神庙','三厅矿道','第一厅　按 E 上车，连续击打积累速度，冲门需要 8。重锤推力最大。第二厅　读碑点亮三灯。第三厅　直接走到铜铃前按 E。',[['继续',resume]]);return true}
   if(o===tablet){panel('双环石碑','刻在背面的旧账','松牵潮，潮牵星，星只照自己。每次触碰，自己和所牵的灯一同明灭。\n三灯都亮，东门才开。青色为亮，褐色为暗。',[['继续',resume]]);return true}
   if(o.type==='railSwitch'){if(!stage){note('先让矿车撞开西门');return true}if(stage>=2){note('三灯已亮');return true}
    mask^=[3,6,4][o.index];refresh();if(mask===7){advance(2);note('铜锁落下 · 直接向东走到铜铃')}else note('石灯　'+switches.map(s=>mask&(1<<s.index)?'亮':'暗').join(' · '));return true}
   if(o===altar){if(stage===3){note('已经领取沉轨神庙的宝藏');return true}
    if(stage!==2){note('先点亮三盏石灯');return true}
    history.railWon=true;state.coins+=60;state.bag.items.crystal=(state.bag.items.crystal||0)+6;advance(3);note('沉轨神庙解封　铜铢 +60　青纹晶 ×6',4);return true}
   return false;
  }
  function blocked(x,z,y,r=.31,h=2.5){
   if(!onboard&&Math.abs(x-cart.x)<1.03+r&&Math.abs(z+36)<.8+r&&y<base+1.48&&y+h>base)return true;
   for(const o of [altar,entry,tablet,...switches])if(y<base+2&&y+h>base&&Math.hypot(x-o.x,z-o.z)<r+(o===altar?1:.65))return true;
   if(x<207||x>269||z< -48||z> -24||y>base+6.3)return false;
   return walls.some(w=>Math.abs(x-w.x)<w.w/2+.31&&Math.abs(z-w.z)<w.d/2+.31)||gates.some(g=>g.visible&&Math.abs(x-g.position.x)<.62&&Math.abs(z+36)<2.6);
  }
  function tick(dt,t){
   if(cart.speed>0){
    const next=Math.max(0,cart.speed-10*dt);
    cart.x+=(stage?direction:1)*(cart.speed+next)*.5*dt;cart.speed=next;
    if(stage>0){if(cart.x<=212||cart.x>=226){cart.x=Math.max(212,Math.min(226,cart.x));cart.speed=0}}else if(cart.x>=226){if(cart.speed>=8){advance(1);onboard=false;P.x=cart.x-1.2;P.z=-34;P.y=base;persist();note('撞开木闸！前往石灯厅')}else{cart.x=225.6;cart.speed=0;note('换重锤或蓄力冲门')}}
    cart.g.position.x=cart.x;
   }
   if(onboard){
    Object.assign(P,{x:cart.x,z:-36,y:base+.69,vy:0,glide:false,plunge:false});
    if(P.hp<=0){onboard=false;P.z=-34;P.y=base;persist()}
   }else if(cart.speed&&Math.abs(P.x-cart.x)<1.42&&Math.abs(P.z+36)<1.23&&P.y<base+1.48)P.z=-36+(P.z< -36?-1.3:1.3);
  }
  refresh();return {riding:()=>onboard,cart,interact,tick,hit,blocked,objective:()=>Math.abs(P.x-238)<36&&Math.abs(P.z+36)<15?['击打矿车撞门','点亮三盏石灯','步行至东厅敲响铜铃','沉轨神庙已解封'][stage]:''};
 }
 return {site,create};
})();
