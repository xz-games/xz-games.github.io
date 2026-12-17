'use strict';
// Small indexed sprites are cached once and composited onto the existing world pixel grid.
(() => {
  const patterns = {
    skull: ['..11111..','.1232321.','123333321','132222231','.1442441.','..12321..','..13131..'],
    carapace: ['..11111..','.1223321.','122232221','.1333331.','..12421..','...121...'],
    veil: ['....1....','...121...','..12321..','.1223221.','122444221','.1211121.','..1...1..'],
    feather: ['..11111..','.1233321.','122...221','.3212123.','..32423..','...141...'],
    furnace: ['..11111..','.1222221.','123333321','132424231','132424231','.1222221.','..13331..'],
    crown: ['..11111..','.1233321.','122232221','.3222223.','.1344431.','..12321..','...131...'],
    arrow: ['.2.........','..32...23..','12333334431','..32...23..','.2.........'],
    shard: ['..2........','...32..21..','12233444331','...23321...','..21.......'],
    ember: ['..2..22....','...232231..','12323444331','.232344431.','...223321..','..2........'],
    rune: ['....2....','...232...','..32123..','.3214123.','..32123..','...232...','....2....']
  };
  const palettes = {
    iron:['#171520','#555065','#a19ba6','#ffb49b'],
    frost:['#12263c','#386083','#91cddc','#edfdff'],
    ash:['#28151c','#83433b','#cd8660','#ffe4a3'],
    dusk:['#20172f','#5d426e','#b18dc7','#fed6ff']
  };
  const cache = new Map();
  function sprite(shape, palette) {
    const key = shape + palette;
    if (cache.has(key)) return cache.get(key);
    const rows = patterns[shape], colors = palettes[palette];
    const image = document.createElement('canvas');
    image.width = rows[0].length; image.height = rows.length;
    const ink = image.getContext('2d');
    rows.forEach((row,y) => [...row].forEach((tile,x) => {
      if (tile === '.') return;
      ink.fillStyle = colors[Number(tile)-1]; ink.fillRect(x,y,1,1);
    }));
    cache.set(key,image); return image;
  }
  function stamp(shape,palette,x,y,width) {
    const img = sprite(shape,palette);
    const height = width * img.height / img.width;
    ctx.drawImage(img,Math.round(x-width/2),Math.round(y-height/2),width,height);
  }
  // 每个敌人只盖自己专属的印记（不再往所有怪脸上糊同一块骷髅/面具）
  const marks = {
    caster:['rune','dusk'], hex:['rune','dusk'], wraith:['veil','dusk'], ferryman:['veil','dusk'],
    imp:['feather','dusk'], wing:['feather','dusk'], skyshot:['rune','frost'],
    limb:['carapace','iron'], charger:['feather','ash'], brood:['carapace','dusk'],
    bell:['furnace','ash'], mortar:['ember','ash'], golem:['furnace','ash'], vigil:['skull','frost'], warden:['skull','frost']
  };
  const enemy = drawEnemy;
  drawEnemy = function(e) {
    enemy(e);
    const x=e.x-camera.x+clamp((e.vx||0)*.01,-7,7), y=e.y-camera.y;
    if(x < -e.w || x > VW+e.w || y < 0 || y-e.h > VH) return;
    // 普通怪身上已经有像素外观模块画的专属造型；这里只给带印记的怪 / 首领补徽记
    let shape, palette;
    if (e.boss) { shape='crown'; palette = /frost|boss2|vigil|warden/.test(e.k) ? 'frost' : e.k==='brood' ? 'dusk' : 'ash'; }
    else if (e.mini) return;
    else if (marks[e.k] && ['caster','hex','wraith','skyshot','ferryman'].includes(e.k)) { [shape, palette] = marks[e.k]; }
    else return;
    ctx.save();
    ctx.globalAlpha=e.state==='tele' ? .64 : .94;
    stamp(shape,palette,x,e.boss ? y-e.h*.66 : y-e.h*.80,Math.max(14,e.boss ? e.w*.34 : e.w*.44));
    ctx.restore();
  };
  const giant = drawGiant;
  drawGiant = function(e) {
    giant(e);
    const slam=e.slamT>0;
    const reach=slam && e.slamX!==undefined ? clamp(e.slamX-e.x,-340,340)*Math.min(1,e.slamT/.9) : 0;
    const y=e.headY-camera.y+(slam?e.slamT/1.1*240:0)-(e.state==='tele' && e.decis==='slam'?34:0);
    ctx.save();
    stamp('crown',(e.phase||1)>=2?'ash':'frost',e.x-camera.x+reach,y-(e.headR||58)*.72,(e.headR||58)*1.15);
    ctx.restore();
  };
  const background = drawBg;
  drawBg = function() {
    background();
    ctx.save();
    // Recessed lancet windows with staggered, distant rooflines.
    const step=192, scroll=camera.x*.16;
    for(let i=Math.floor(scroll/step)-1;i<=Math.ceil((scroll+VW)/step);i++) {
      const x=Math.round(i*step-scroll), y=Math.round(360-camera.y*.16+22*Math.sin(i*8));
      ctx.fillStyle='#191e2c'; ctx.fillRect(x,y,30,45);
      for(let j=0;j<5;j++) ctx.fillRect(x+3*j,y-4*j,30-6*j,5);
      ctx.fillStyle='#655357'; ctx.fillRect(x+11,y+8,3,12); ctx.fillRect(x+17,y+8,3,12);
    }
    ctx.restore();
  };
  const effects = drawFx;
  drawFx = function() {
    effects();
    for(const b of blades) {
      const x=b.x-camera.x,y=b.y-camera.y;
      if(x < -60 || x > VW+60 || y < -60 || y > VH+60) continue;
      const hot=/flame|blood|meteor/.test(b.kind), cold=/ice|frost/.test(b.kind);
      const shape=hot?'ember':cold?'shard':/orb|dark|spark/.test(b.kind)?'rune':'arrow';
      ctx.save();ctx.translate(x,y);ctx.rotate(b.ang ?? Math.atan2(b.vy,b.vx));
      ctx.globalAlpha=clamp(1-b.t/b.life,0,1);
      stamp(shape,hot?'ash':cold?'frost':b.side==='e'?'dusk':'frost',0,0,clamp(b.r*1.5,18,46));
      ctx.restore();
    }
  };
  // 玩家不再盖统一的甲壳块：六位骑士 / 三档战衣的轮廓由 pixel-knights.js 负责
})();
