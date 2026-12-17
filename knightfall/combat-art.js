'use strict';
const combatArt = (() => {
  let pending = null, release = 0, lastSkill = 0, swing = 0;
  const poses = ['bow','sabre','rod','fan','scythe','lance','cannon','focus','staff'];
  function request() {
    const id = settings.order[player.slot];
    if (pending || player.shellUp || (id ? player.cd[id] : player.rCD)>0 || (id===4 && player.ult<100)) return;
    lastSkill=id;
    const duration=id===0?.055:.12;
    pending={id,duration,left:duration};
  }
  function tick(dt) {
    release=Math.max(0,release-dt); swing=Math.max(0,swing-dt);
    if (!pending) return;
    if (player.shellUp || player.hp<=0) {pending=null;return;}
    pending.left-=dt;
    if (pending.left<=0) {
      const id=pending.id;
      pending=null; CASTERS[id](); release=.16;
    }
  }
  function polygon(color,points) {
    ctx.fillStyle=color;ctx.beginPath();ctx.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2) ctx.lineTo(points[i],points[i+1]);
    ctx.closePath();ctx.fill();
  }
  function weapon(x,y,angle,practice) {
    if(practice) return drawWeapon(x,y,angle,null,practice.release,0,practice.swing,practice.face);
    drawWeapon(x,y,angle,pending,release,lastSkill,swing,player.face);
  }
  function drawWeapon(x,y,angle,pending,release,lastSkill,swing,face) {
    const ranged=pending || release>0 || mouse.aiming;
    const id=pending?.id ?? (release>0?lastSkill:settings.order[player.slot]);
    const type=ranged?poses[id]:['sabre','great','disc','lance','twin','hammer'][settings.morder[meleeIdx]];
    const color=ranged?SKILLS[id].color:CH().skin.trim;
    const draw=pending?1-pending.left/pending.duration:mouse.aiming?Math.min(1,mouse.aimT*6):0;
    const kick=ranged?release/.16:0;
    ctx.save();ctx.translate(x,y);ctx.rotate(angle+(ranged?0:swing/.17*1.5*face));
    ctx.translate(-4*kick,0);
    // 每套战衣自己的刃色（苍蓝冷钢 / 霜誓冰蓝 / 赤誓暗铜 / 岚影翠钢 / 曜金黄金 / 暮紫紫晶）
    const sk=CH().skin, edge=sk.edge||'#e4eff5', metal=sk.metal||'#647c99', dark=sk.dark||'#293247', gold=sk.gold||'#cca569';
    function bar(c,x,y,w,h){ctx.fillStyle=c;ctx.fillRect(x,y,w,h);}
    if(type==='bow'){
      for(const side of [-1,1]){
        ctx.save();ctx.scale(1,side);
        polygon(gold,[2,-2,8,-2,6,12,-4,24,-12,29,-8,22,1,11]);
        ctx.strokeStyle=edge;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-11,28);ctx.lineTo(-8-14*draw,0);ctx.stroke();ctx.restore();
      }
      if(!kick){bar(gold,-10-12*draw,-1,40,2);polygon(edge,[26-12*draw,-4,38-12*draw,0,26-12*draw,4]);}
    }else if(['great','sabre','lance','twin','scythe'].includes(type)){
      const len=type==='lance'?66:type==='twin'?28:48, width=type==='great'?10:5;
      const start=type==='lance'?30:5;
      bar(gold,-9,-2,start+12,4);
      polygon(metal,[start,-width,len-10,-width,len,0,len-12,width,start,width]);
      polygon(edge,[start,-width,len-10,-width,len,0,start,0]);
      bar(gold,start-2,-width-3,4,width*2+6);
      if(type==='twin')polygon(metal,[-6,-3,-26,-6,-32,-1,-7,4]);
      if(type==='scythe')polygon(color,[36,-4,48,-12,53,-26,56,-13,48,3,38,8]);
    }else if(type==='hammer'||type==='cannon'){
      bar(gold,-9,-3,49,6);bar(dark,18,-10,26,20);
      bar(metal,20,-11,25,5);bar(color,37,-10,5,20);
      if(type==='hammer'){bar(metal,23,-17,15,34);bar(edge,23,-17,15,4);}
      else bar(dark,42,-6,10,12);
    }else if(type==='fan'||type==='disc'){
      for(let i=0;i<(type==='fan'?3:4);i++){
        ctx.save();ctx.rotate(type==='fan'?(i-1)*(.32+draw*.3):i*Math.PI/2+performance.now()*.003);
        polygon(metal,[4,-3,22,-8,32,-5,17,4]);polygon(edge,[4,-3,22,-8,32,-5,17,-3]);ctx.restore();
      }
    }else{
      bar(gold,-12,-2,42,5);
      const r=type==='focus'?12:type==='staff'?10:7;
      polygon(dark,[21,0,32,-r-4,43,0,32,r+4]);polygon(color,[25,0,32,-r,39,0,32,r]);
      bar(edge,30,-4,3,6);
    }
    if(ranged && (draw>0 || kick>0)){
      for(let i=0;i<4;i++){
        const a=i*Math.PI/2+draw, r=kick?6+(1-kick)*14:14-8*draw;
        bar(color,32+Math.cos(a)*r,Math.sin(a)*r,3,3);
      }
    }
    ctx.restore();
  }
  return {request,tick,weapon,slash(){swing=.17;release=0;},reset(){pending=null;release=swing=0;},peek(){return {pending, release, lastSkill};}};
})();
