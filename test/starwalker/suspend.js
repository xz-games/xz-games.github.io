'use strict';
// Hold an ordinary cast near the crest of a jump. Releasing the spell,
// diving, dodging or using a movement skill always returns control.
const levitate=(()=>{
 let time=0,used=false;
 const lesson='浮咏 · 高处按住施法悬停，松开落下，每次起跳最多 2 秒';
 const inside=()=>Math.abs(P.z-plumeTower.z)<18&&flat(P,plumeTower)<18;
 const allowed=()=>!P.grounded&&!P.diving&&!P.roll&&!P.guard&&!P.attack&&!P.mounted&&!P.jet&&!flight&&!soaring&&!tether&&!rally;
 function reset(){time=0;used=false}
 function cast(){
  if(used||!allowed()||!finished(plumeTower)&&(!inside()||flat(P,plumeTower)>6.5)||P.y-ground(P.x,P.z)<1.8)return;
  time=2;used=true;beep(511,.2,'sine',900);pulse(P,plumeBlue,2,.35)
 }
 function hover(dt){
  if(P.grounded){reset();return false}
  if(!time)return false;
  if(!allowed()||!keys.has('KeyJ')||P.st<1||P.y-ground(P.x,P.z)<.35){time=0;return false}
  time=Math.max(0,time-dt);
  if(!finished(plumeTower)&&inside()&&flat(P,plumeTower)<6.5&&time<=1.1){finish(plumeTower);burst(point(P),gold)}
  return true
 }
 function hint(){
  if(time>0)return '浮咏 · '+time.toFixed(1)+' 秒　松开施法下落';
  if(!inside()||bannerTime>0)return '';
  if(finished(plumeTower))return lesson;
  if(flat(P,plumeTower)>6.5)return '走到羽轮下方的星盘';
  return '连跳两次，在高处按住'+(touch?'施法':'左键')+'一秒'
 }
 function build(s,g){
  const town=group(scene),practice=s===plumeTower;
  for(const side of [-1,1]){
   for(let j=0;j<3;j++){
    const x=side*(practice?11+j*4:9+j*5),z=(j-1)*11;
    parish.queue(town,'tower',s.x+x,s.z+z,14+j*4,j===0?1.79:2.31,j!==1)
   }
   for(let n=0;n<6;n++){
    const p=group(g,side*5.6,0,-4-n*5.3);
    hearthArt.markers(p,true);solid(s.x+side*5.6,s.z-4-n*5.3,.5,2)
   }
  }
  parish.settle(town);s.houses=town;
  hearthArt.medallion(g,practice?5.81:3.23,.073);
  s.dial=group(g,0,practice?7:11,practice?0:-11);
  const b=inkwork.buffer();
  for(let j=0;j<16;j++){
   const a=j*TAU/16;
   mantles.quill(b,j%4!==0,(v,x,y,z)=>{
    const r=(practice?3:5)+1.47*y,u=1.51*x-.57*y;
    v.push(r*sin(a)+u*cos(a),r*cos(a)-u*sin(a),z+.22*y)
   },1.42)
  }
  inkwork.surface(s.dial,b,'companions');
  ring(s.dial,gold,0,0,0,practice?2.92:5,.024)
 }
 return {build,cast,hover,reset,hint,lesson,active:()=>time>0}
})();
