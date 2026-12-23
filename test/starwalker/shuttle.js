'use strict';
// A loom is woven out of the path the player actually took. Neither the effect
// nor its hit test can outrun a dodge stopped by a tree or an arch.
const shuttle=(()=>{
 const lesson='流梭 · 闪避接施法，沿途留下 2.6 秒的魔法丝线，每 3.5 秒可织一次';
 const pads=[13,0,-13].map((dx,i)=>({x:spindle.x+dx,y:spindle.y,z:0,i}));
 const pass=[-2320,-2376,-2432,-2488].map(x=>({x,z:0,angle:0}));
 for(let z=-2620;z<2700;z+=82)if(Math.abs(z)>78)pass.push({x:dyerRoad(z),z,angle:PI/2});
 for(const p of pass){p.y=ground(p.x,p.z);p.next=0}
 const pool=[],won=p=>finished(spindle)||!!(progress.silks&(1<<p.i));
 let step=null,field=null,ribbon=null,cool=0,near=null;
 function reset(){
  step=field=near=null;cool=0;
  if(ribbon)ribbon.visible=false;
  for(const v of pool)v.visible=false;
  for(const p of pass)p.next=0
 }
 function build(g){
  const keep=group(scene),trees=[];
  for(const side of [-1,1]){
   for(const dx of [-16,-6,6,16])parish.queue(keep,'cottage',spindle.x+dx,side*17,side>0?PI:0,.92,2);
   parish.queue(keep,'tower',spindle.x-25,side*10,17,2.2,true);
   for(let j=0;j<11;j++){
    const dx=-25+5*j,z=side*(25+3*sin(j*4)),size=1.15+.34*cos(j*2);
    if(Math.abs(dx)<4)continue;
    trees.push([dx,0,z,size,loomVale,j]);solid(spindle.x+dx,z,.24*size,6.58*size)
   }
  }
  greenery.grove(g,trees);parish.settle(keep);spindle.houses=keep;
  for(const p of pads){
   const arch=group(g,p.x-spindle.x,0,0);
   parish.portal(arch,p.x,p.z,5,1.08,PI/2);
   brocade.pair(arch,5.54,4.49,2.33,3.5,p.i,p.i*1.4);
   hearthArt.medallion(arch,2.25,.058);
   p.ring=ring(arch,basic(allColors[p.i]),0,.12,0,2.53,.04);p.ring.rotation.x=PI/2;
   p.band=ring(arch,basic(gold),0,.12,0,2.28,.023);p.band.rotation.x=PI/2
  }
 }
 function draw(t){
  spindle.emblem.visible=false;
  for(const p of pads){
   p.ring.visible=!won(p);p.band.visible=won(p);
   p.ring.scale.setScalar(2.53+.14*sin(t*3.4+p.i))
  }
 }
 function trail(t){
  let i=0;near=null;
  if(P.x< -2225)for(const p of pass){
   if(Math.abs(p.x-P.x)>94||Math.abs(p.z-P.z)>94||flat(P,p)>94||p.next>t)continue;
   if(!pool[i]){
    const g=group(scene);
    brocade.pair(g,1.75,2.62,1.26,1.96,4,i);
    pool.push(g)
   }
   const g=pool[i++];g.visible=true;
   g.position.set(p.x,p.y+.32+.23*sin(3*t+p.z),p.z);g.rotation.y=p.angle;
   if(flat(P,p)<13)near=p
  }
  for(;i<pool.length;i++)pool[i].visible=false
 }
 // Build one double-sided, folded and gold-edged silk strip. Reuse it between casts.
 function makeSilk(){
  const g=group(scene),b=inkwork.buffer(),fold=[];
  for(let j=0;j<=28;j++)for(let i=0;i<5;i++){
   const u=j/28,v=i/4,k=b.v.length/3;
   const w=sin(u*PI),shade=1.03+.21*sin(u*23);
   b.v.push(u,.32+.22*sin(u*8)+w*v*.49,(v-.5)*.18+.09*sin(u*15));
   b.uv.push(836+38*v,864+u*119);b.rgb.push(shade,shade,shade);fold.push(w*.12,7*u);
   if(i&&j)inkwork.quad(b,k-6,5)
  }
  const silk=inkwork.surface(g,b,'highcourt');
  silk.geometry.setAttribute('fold',new T.Float32BufferAttribute(fold,2));g.userData.silk=silk;
  return g
 }
 function distance(l,p){
  const u=clamp(((p.x-l.x)*l.dx+(p.z-l.z)*l.dz)/l.len2,0,1);
  if(Math.abs(p.y-l.y-u*l.dy)>2.2)return Infinity;
  return Math.hypot(p.x-l.x-u*l.dx,p.z-l.z-u*l.dz)
 }
 function mark(l){
  if(!ribbon)ribbon=makeSilk();
  ribbon.visible=true;ribbon.position.set(l.x,l.y+.08,l.z);
  ribbon.rotation.order='YXZ';ribbon.rotation.y=-Math.atan2(l.dz,l.dx);
  ribbon.rotation.z=Math.atan2(l.dy,Math.sqrt(l.len2));
  ribbon.scale.x=Math.sqrt(l.len2+l.dy*l.dy);
  ribbon.userData.silk.material=brocade.threadMaterial(l.dye);
  l.time=2.6;l.hit=new Set();field=l;
  const c=allColors[l.dye];pulse(l,c,1.4,.29);pulse(P,c,1.4,.29);beep(625,.2,'sine',1050)
 }
 function begin(){
  if((finished(spindle)&&cool<=0)||flat(P,spindle)<36||P.x< -2260)
   step={x:P.x,y:P.y,z:P.z,left:.85,done:false,queued:false}
 }
 function trace(){
  if(!step||step.done)return;
  step.dx=P.x-step.x;step.dz=P.z-step.z;step.dy=P.y-step.y;
  step.len2=step.dx**2+step.dz**2;
  if(P.roll<=0)step.done=true
 }
 function input(){
  if(!step||P.guard||P.attack>0||P.diving||P.mounted||soaring||flight||tether||returnGame)return false;
  const trial=!finished(spindle)&&flat(P,spindle)<32;
  if(!trial&&(!finished(spindle)||cool>0))return false;
  if(P.roll>0){step.queued=true;return true}
  if(!trial&&P.cool>0&&P.cool<step.left){step.queued=true;return true}
  trace();
  if(step.len2<4||step.len2>61){step=null;return false}
  const l=step;step=null;l.dye=school;
  if(trial){
   const pad=pads.find(p=>!won(p)&&distance(l,p)<=2.6);
   if(!pad){tell('闪避穿过发光的圆环，再施法',1.25);return true}
   if(pad.i!==school){tell('换成'+spells[pad.i].name+'，再穿一次',1.25);return true}
   mark(l);l.practice=true;progress.silks=(progress.silks||0)|(1<<pad.i);
   P.st=maxmp();P.cast=.31;P.cool=.3;burst(point(pad),gold);
   if(progress.silks===7)finish(spindle);
   else{say(spells[school].name+' 入锦 · '+pads.filter(won).length+'/3',1.15);persist()}
   return true
  }
  // A successful regular cast pays its usual cost. It also leaves a tripwire.
  if(P.cool<=0&&(P.st>=spells[school].cost||P.counter>0)){mark(l);cool=3.5}
  return false
 }
 function tick(dt){
  cool=Math.max(0,cool-dt);
  if(step){
   trace();
   if(step.len2>61||step.left<0)step=null;
   else{
    step.left-=dt;
    if(!step.boost&&near&&near.next<=clock&&step.len2>=1&&distance(step,near)<2.9){
     step.boost=true;near.next=clock+11;P.wind=Math.max(P.wind,4.3);
     P.st=Math.min(maxmp(),P.st+9);burst(point(P),gold);beep(835,.14);say('乘风穿锦 · 闪避回魔，疾行 4 秒',1)
    }
    if(step.done&&step.queued&&(!finished(spindle)||P.cool<=0)){step.queued=false;cast()}
   }
  }
  if(!field)return;
  field.time-=dt;
  if(field.time<=0){ribbon.visible=false;field=null;return}
  ribbon.scale.y=Math.min(1,field.time*3,(2.6-field.time)*8);
  if(field.practice)return;
  for(const e of active){
   if(!visible(e)||field.hit.has(e)||distance(field,e)>e.r+.61)continue;
   field.hit.add(e);
   const n=field.dye,shatter=n===2&&e.slow>0;
   if(n===0){e.burn=Math.max(e.burn||0,1.42);e.ember=.38}
   if(n===1)e.slow=Math.max(e.slow||0,e.r>1?.43:1.12);
   if(n===3)e.root=Math.max(e.root||0,e.r>1?.58:1.8);
   strike(e,(shatter?27:n===2?18:13)*might(),e.r<=1);
   burst(point(e),allColors[n]);beep(330,.19,'triangle',587)
  }
 }
 function hint(){
  if(flat(P,spindle)<31){
   if(finished(spindle))return lesson;
   const n=nearest(pads,p=>!won(p));
   const key=touch?spells[n.i].name:(n.i+1)+' '+spells[n.i].name;
   return '织锦 '+pads.filter(won).length+'/3 · '+(school===n.i?'用'+spells[n.i].name:'切至 '+key)+' · '+(touch?'闪避穿环接施法':'Shift 穿环接左键')
  }
  if(near&&near.next<=clock)return '闪避穿过金色风绸 · 回魔并加速';
  if(step&&finished(spindle)&&cool<=0)return (touch?'点施法':'左键施法')+' · 流梭留线';
  return ''
 }
 return {lesson,reset,begin,draw,trail,build,tick,input,hint}
})();
