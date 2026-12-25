'use strict';
// One spirit, shared by the meadow and the rider. The pact is saved as a completed site.
const deerGold=0xffcd5a,glade=0x55ffca;
function buildRanch(s,g,b){
 const farm=group(scene);s.houses=farm;
 house(farm,s.x-20,12,2.3,s.area.roof,1.4);
 house(farm,s.x-16,-17,.89,0xbb5640,1.26);
 parish.settle(farm);
 for(const side of [-1,1]){
  for(let i=0;i<=7;i++){
   const x=i*4-11,z=side*(8+Math.max(0,i-4)*.98);
   tube(b,0x744938,x,.71,z,.18,.145,1.61,6);
   tube(b,deerGold,x,1.46,z,.17,.19,.19,6);solid(x+s.x,z,.18,1.56);
   if(i){
    const a=z-(i>4?side*.98:0);
    for(let h of [.49,1.05])link(b,0xae713b,[x-4,h,a],[x,h,z],.084);
    for(let j=1;j<=4;j++)solid(x-.8*j+s.x,a+(z-a)*(1-j/5),.41,1.14)
   }
  }
  const flag=group(b,-9,0,side*4);
  tube(flag,leather,0,3.44,0,.2,.105,7,6);solid(s.x-9,side*4,.21,7);
  link(flag,gold,[0,6,0],[0,6,side*2.21],.075);
  box(flag,0x106063,0,4.39,side*1.13,.14,3.11,1.76);
  box(flag,deerGold,0,3.13,side*1.13,.16,.13,1.76);
  put(flag,gemGeo,ivory,0,4.84,side*1.13,.22,.75,.5);
  put(flag,gemGeo,deerGold,0,7,0,.26,.5,.26)
 }
 for(let n=0;n<16;n++){
  const a=n*TAU/16;stone(b,n%2?0xb7aa7d:0xdccc87,3.9*sin(a),.021,3.9*cos(a),.31,.107,.33)
 }
}
function makeStag(){
 const root=group(scene),chest=group(root,0,1.18),hide=group(chest),head=group(chest,0,.23,-.56),legs=[];
 const coat=0x9d4a27,belly=0xffdfaa,dark=0x45263a;
 for(const k of [-1,1]){
  const fork=[.421*k,1.26,-.194];
  link(head,deerGold,[.13*k,.87,-.372],fork,.07,.046);
  for(const [x,y,z] of [[.69,1.61,.083],[.326,1.64,-.18],[.592,1.47,-.52]]){
   link(head,0xffdf7f,fork,[x*k,y,z],.042,.008);
   put(head,gemGeo,glade,x*k,y,z,.04,.083,.045)
  }
  for(const sign of [-1,1]){
   const thigh=group(root,.24*k,1.13,.602*sign),shin=group(thigh,0,-.576,-sign*.078);
   link(thigh,coat,[0,.13,0],[0,-.576,-sign*.078],.176,.09);
   link(shin,sign===1?dark:belly,[0,0,0],[0,-.47,sign*.073],.084,.056);
   stone(shin,dark,0,-.484,sign*.073-.04,.098,.088,.144);
   merge(shin);legs.push({thigh,shin,sign,k})
  }
 }
 merge(head);mantles.outfit(hide,head);root.visible=false;return {root,head,chest,legs}
}
const stag=makeStag();
let bond=0,hooves=0;
function releaseRide(){
 P.mounted=false;P.pace=P.gallop=0;foot.scale.set(1.05,.72,1)
}
function resetRide(){
 releaseRide();bond=hooves=0;stag.root.visible=false
}
function ranchHint(){
 if(bond>0)return (touch?'互动':'E')+' · 结契，获得唤鹿术';
 return (touch?'选森息，点施法':'按 4 选森息，再左键施法')+' · 安抚风角鹿'
}
function soothe(){
 if(bond>0)return;
 if(school!==3){tell(ranchHint());return}
 if(P.st<spells[3].cost){tell('魔力恢复中');return}
 warnTime=0;bond=1;P.st-=spells[3].cost;P.cast=.32;P.cool=.5;P.a=heading(P,ranch);
 arc(point(P),point(ranch),glade);pulse(ranch,glade,5,.62);chime();say('风角鹿回应了你的森息',2)
}
function bindStag(){
 if(!bond){tell(ranchHint());return}
 warnTime=0;finish(ranch);bond=0;toggleRide()
}
function toggleRide(){
 if(P.mounted){releaseRide();pulse(P,glade,2,.29);return}
 if(!finished(ranch)){tell('前往西部逐风牧场，用森息结契');return}
 if(!P.grounded||P.attack||P.roll||linkTrial||race||P.snared||!unblocked(P.x,P.z,P.y,.59)){tell('在开阔的平地上唤鹿，试炼中不可使用');return}
 P.mounted=true;P.pace=P.gallop=0;hooves=0;
 pulse(P,glade,3.8,.32);burst(point(P),deerGold);beep(250,.36,'triangle',760);
 say(touch?'移动骑行 · 点疾驰提速 · 再点下鹿离开':'风角鹿 · Shift 疾驰，T 下鹿，跳起后可接星风跃',3)
}
function spur(){
 if(P.dodge>0||P.st<12){tell(P.dodge>0?'疾驰恢复中':'魔力不足 · 疾驰需要 12 魔力',.6);return}
 P.snared=0;
 P.gallop=1.08;P.dodge=2.4;P.st-=12;P.recover=1.4;
 pulse(P,deerGold,3,.31);beep(246,.28,'triangle',640)
}
function rideStep(m,dt){
 const top=P.snared?6:P.guard?9:P.gallop>0?48:P.cast?21:32;
 P.pace=mix(P.pace,m.len*top,1-Math.exp(-dt*(m.len?7:15)));
 if(P.pace>.1)hooves+=dt*(7+P.pace*.45);
 const a=m.len>.05?Math.atan2(m.x,-m.z):P.a;
 walkTo(P,sin(a)*P.pace*dt,-cos(a)*P.pace*dt,.58)
}
function drawStag(){
 const ride=P.mounted,near=!finished(ranch)&&Math.abs(P.x-ranch.x)<100&&Math.abs(P.z)<100;
 if(!near)bond=0;
 const {root,chest,head,legs}=stag;
 root.visible=ride||near;if(!root.visible)return;
 const move=ride?Math.min(1,P.pace/24):0,jump=ride&&!P.grounded,beat=sin(hooves);
 const lift=jump?.04:Math.abs(beat)*.116*move+.016*sin(clock*3);
 if(ride){
  root.position.set(P.x,P.y,P.z);root.rotation.y=-P.a;
  hero.g.position.y+=.94+lift;foot.scale.set(.65,1.06,1);
 }else{
  root.position.set(ranch.x,ranch.y,ranch.z);
  root.rotation.y=flat(P,ranch)<25?-heading(ranch,P)+(bond?.24:1.08):-1.92
 }
 head.rotation.x=ride?-.22*move+.073*beat:bond?.03:-.22-.23*sin(clock*1.78);
 head.rotation.y=.11*sin(clock*2.6);
 chest.position.y=1.18+lift;
 for(const {thigh,shin,sign,k} of legs){
  const stride=sin(hooves+sign*1.29+k*.54)*move;
  thigh.rotation.x=jump?-.54*sign:stride*.84;
  shin.rotation.x=jump?-.78:Math.min(0,cos(hooves+sign*1.29+k*.54))*.78*move
 }
}
