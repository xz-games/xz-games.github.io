'use strict';
// Crystal gates only materialize during a run. Banner poles and guard rails exist in the world.
let rally=null,paceGhost=null,ghostBones=null;
const bestLap=s=>progress.laps?.[s.id];
const lapCount=()=>trials.filter(finished).length;
function buildTrack(s,g,parent){
 const bar=s.bar=group(g,3,0,0);
 parish.portal(bar,s.x+3,s.z,6,1.12,PI/2);
 brocade.pair(bar,6.68,4.86,2.23,3.93,5);
 for(const [i,p] of s.posts.entries()){
  const f=p.g=group(g,p.x-s.x,p.y-s.y,p.z-s.z),frame=group(f);
  for(let k of [-1,1]){
   const z=k*p.wide;
   tube(frame,0x653847,0,2.11,z,.179,.108,4.58,5);
   solid(p.x,p.z+z,.19,4.31);
   stone(frame,gold,0,4.44,z,.18);
   for(let j=0;j<3;j++)put(frame,gemGeo,p.jump?0xff7c35:0x5bf7d6,-13+j*3,.3,k*(p.wide-.95),.79,.29,.19)
  }
  merge(frame);
  brocade.pair(f,p.wide,4.19,1.82,2.45,p.jump?0:3,i);
  if(p.jump){
   const rail=group(f);
   for(let j=0;j<9;j++)box(rail,j%2?0xffdb80:0xda431e,0,.81,p.wide*(j-4)*2/9,.31,.48,p.wide*2/9);
   merge(rail);p.rail=rail
  }
  p.diamond=put(f,gemGeo,basic(gold),0,4.85,0,.52,.95,.52)
 }
}
function drawRacePosts(s,t){
 const x=s.x+3;
 s.bar.visible=!(Math.abs(P.z-s.z)<9&&(P.x-x)*(camera.position.x-x)<=0);
 for(let i=0;i<s.posts.length;i++){
  const p=s.posts[i];p.g.visible=flat(p,P)<178;
  if(!p.g.visible)continue;
  const live=rally?.s===s;
  if(p.rail)p.rail.visible=live&&rally.i<=i;
  p.diamond.rotation.y=t*2;
  p.diamond.material.color.setHex(live&&rally.i===i?0xfff59e:p.jump?0xff5d2b:0x4bddd2)
 }
}
function startLap(s){
 const best=bestLap(s);
 panel('千旗原 · '+s.posts.length+' 面风旗',s.name,'试骑由旗手借出的风角鹿，自动向前奔跑。'+(touch?'摇杆左右转向，点跳跃越过橙栏。':'A / D 左右转向，空格越过橙栏。')+'绿色旗门直接通过，接近地上的橙色标记时起跳。可以疾驰抢时间。\n\n漏旗或撞栏会退回该旗前，计时继续。'+(best?'最快 '+best.time.toFixed(2)+' 秒，金鹿会重现你的最佳路线。':'完成第一场可学会骑乘时的踏风跃。'),[['出发',()=>{
  clearBloom();clearOwl();clearFx();forgetThread();resetRide();settleWings();
  Object.assign(P,{x:s.x,y:s.y,z:s.z,a:PI/2,vy:0,st:maxmp(),mounted:true,attack:0,roll:0,cast:0,dodge:0,jumps:0,grounded:true});
  rally={s,i:0,t:0,wait:1.33,path:[],best,misses:0};
  yaw=PI/2;pitch=.215;warnTime=bannerTime=0;
  if(best&&!paceGhost){
   ghostBones=makeStag();paceGhost=ghostBones.root;
   const goldMist=new T.MeshBasicMaterial({color:0xffdf82,transparent:true,opacity:.29,depthWrite:false});
   paceGhost.traverse(n=>{if(n.isMesh)n.material=goldMist})
  }
  resume()
 }],['返回',resume]])
}
function stopLap(){
 rally=null;if(paceGhost)paceGhost.visible=false
}
function endLap(win){
 const {s,t,path,misses,best}=rally;
 stopLap();releaseRide();keys.clear();
 if(!win){
  Object.assign(P,{x:s.x,z:s.z,y:s.y,vy:0,jumps:0,grounded:true});
  scenery(P,clock);stream(P);refresh();say('已回到起跑门',1.5);return
 }
 const record=!best||best.time>t;
 if(record){progress.laps??={};progress.laps[s.id]={time:t,path}}
 if(!finished(s))finish(s);else persist();
 panel(s.name,record?'刷新纪录':'冲过终点','用时 '+t.toFixed(2)+' 秒 · 失误 '+misses+' 次 · 最快 '+bestLap(s).time.toFixed(2)+' 秒\n\n踏风跃 · 野外骑鹿疾驰时跳跃，可以跃得更高。每条完成的路线都会提高腾空速度。'+(finished(ranch)?'':'\n前往逐风牧场用森息与风角鹿结契，就能在野外唤鹿。'),[['继续探索',resume],['再跑一趟',()=>startLap(s)]])
}
function lapAct(key){
 if(key==='KeyE'){endLap(false);return}
 if(key==='KeyM'){showMap();return}
 if(rally.wait>0)return;
 if(key.startsWith('Shift')&&P.grounded)spur();
 if(key==='Space'&&P.grounded){
  // Carry the ground tangent into the jump so an uphill hurdle still has a real window.
  const slope=(ground(P.x+8,P.z)-ground(P.x-2,P.z))*.1;
  P.grounded=false;P.jumps=1;P.vy=11.6+P.pace*clamp(slope,-.14,.14);beep(338,.23,'triangle',796)
 }
}
function lapTick(dt){
 const lap=rally,s=lap.s;
 yaw=PI/2;pitch=.22;
 if(lap.wait>0){lap.wait=Math.max(0,lap.wait-dt);return}
 lap.t+=dt;
 const target=s.posts[lap.i],speed=P.gallop>0?44:touch?23:28.5;
 const steer=clamp(+keys.has('KeyD')-keys.has('KeyA')+(sticky.x||0),-1,1);
 P.pace=speed;hooves+=dt*(7+P.pace*.45);P.a=PI/2+steer*.42;
 P.x+=speed*dt;P.z=clamp(P.z+steer*dt*24,s.z-28,s.z+28);
 P.st=Math.min(maxmp(),P.st+dt*6);
 const h=ground(P.x,P.z);
 if(P.grounded)P.y=h;
 else{P.vy-=26*dt;P.y+=P.vy*dt;if(P.y<h){P.y=h;P.vy=P.jumps=0;P.grounded=true}}
 if(lap.t>120){endLap(false);return}
 const i=Math.floor(lap.t*10);
 if(i===lap.path.length)lap.path.push([P.x,P.y,P.z].map(v=>Math.round(v*100)/100));
 if(lap.best){
  const a=lap.best.path[i],b=lap.best.path[i+1],v=lap.t*10-i;
  paceGhost.visible=!!b&&Math.hypot(P.x-a[0],P.z-a[2])>1.2;
  if(b){
   paceGhost.position.set(mix(a[0],b[0],v),mix(a[1],b[1],v),mix(a[2],b[2],v));
   paceGhost.rotation.y=-Math.atan2(b[0]-a[0],a[2]-b[2]);
   for(const leg of ghostBones.legs){
    const phase=lap.t*19+1.29*leg.sign+leg.k*.54;
    leg.thigh.rotation.x=.84*sin(phase);leg.shin.rotation.x=.72*Math.min(0,cos(phase))
   }
  }
 }
 if(P.x<target.x)return;
 const off=Math.abs(P.z-target.z)>target.wide-.42;
 if(off||target.jump&&P.y-h<1.01){
  lap.misses++;lap.wait=.64;lap.t+=1.65;
  P.x=target.x-32;P.z=target.z;P.y=ground(P.x,P.z);P.pace=P.vy=P.gallop=P.jumps=0;P.grounded=true;
  while(lap.path.length<Math.floor(lap.t*10))lap.path.push([P.x,P.y,P.z]);
  tell(off?'偏离旗门 · 调整方向':'碰栏 · 看橙色标记起跳',1.16);beep(149,.17);return
 }
 lap.i++;pulse(P,0xffe17e,1.83,.22);beep(470+lap.i*31,.12);
 if(lap.i===s.posts.length)endLap(true)
}
function lapHint(){
 const p=rally.s.posts[rally.i],dz=p.z-P.z,dx=p.x-P.x;
 if(rally.wait>0)return rally.misses?'重新准备':'准备 · '+rally.wait.toFixed(1);
 if(p.jump&&dx<(P.gallop>0?22:touch?11:14)&&P.grounded)return '↑  跳跃';
 const align=Math.abs(dz)<p.wide*.58?'直行':dz>0?'向右 →':'← 向左';
 return align+' · '+(p.jump?'橙色跳栏':'绿色旗门')+' '+Math.ceil(dx)+' 米'
}
