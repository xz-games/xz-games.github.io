'use strict';
function drawPixelCurrency(kind,x,y,size) {
  const patterns={
    coin:['..11111..','.1222221.','123333321','123434321','123443321','123434321','123333321','.1222221.','..11111..'],
    crystal:['....1....','...121...','..12321..','.1234321.','.1234321.','..12321..','...121...','....1....'],
    diamond:['..11111..','.1233321.','123444321','.1234321.','..12321..','...121...','....1....']
  };
  const palettes={coin:['#805014','#c68425','#f5c453','#fff0a7'],crystal:['#22557a','#398fb6','#76d9ee','#e9ffff'],diamond:['#43688e','#85bcd4','#c9f1ff','#ffffff']};
  const rows=patterns[kind], colors=palettes[kind],unit=size/rows[0].length;
  ctx.save();ctx.translate(x-size/2,y-rows.length*unit/2);
  rows.forEach((row,py)=>{for(let px=0;px<row.length;px++){const v=row[px];if(v!=='.'){ctx.fillStyle=colors[+v-1];ctx.fillRect(px*unit,py*unit,unit+.05,unit+.05);}}});
  ctx.restore();
}
