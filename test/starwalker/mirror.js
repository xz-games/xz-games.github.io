'use strict';
// A return thread doubles as a weapon and as an optical connection between two pads.
const echoColor=0x79fff3;
let thread=null;
const pinArt=group(scene),rayArt=box(scene,glow(echoColor),0,0,0,.055,.055,1);
ring(pinArt,glow(echoColor),0,.18,0,1.12,.027).rotation.x=-PI/2;
put(pinArt,gemGeo,glow(echoColor),0,1.26,0,.19,.46,.19);
pinArt.visible=rayArt.visible=false;
function forgetThread(){thread=null;pinArt.visible=rayArt.visible=false}
const solvedMirrors=()=>mirrors.filter(finished).length;
function nextPair(s){return s.paths[progress.mirrorSteps?.[s.id]||0]}
function mirrorAt(p,range=24){return mirrors.find(s=>!finished(s)&&flat(p,s)<range)}
function padReached(p){return flat(P,p)<2.55&&Math.abs(P.y-ground(p.x,p.z))<2}
function drawThread(){
 if(!thread)return;
 const a=thread;
 pinArt.position.set(a.x,a.y,a.z);
 pinArt.rotation.y=clock*2.9;
 rayArt.position.set((P.x+a.x)/2,(P.y+a.y)/2+1.13,(P.z+a.z)/2);
 rayArt.scale.z=Math.hypot(P.x-a.x,P.y-a.y,P.z-a.z);
 rayArt.lookAt(P.x,P.y+1.13,P.z);
 pinArt.visible=true;rayArt.visible=rayArt.scale.z>.3;
 rayArt.material=glow(a.left<1.25?0xffa956:echoColor)
}
function threadStep(dt){
 if(!thread)return;
 thread.left-=dt;
 if(thread.left<=0||flat(P,thread)>46){
  forgetThread();P.echoCd=1.1;tell('回线已消散 · 留影最长 6 秒，距离 46 米',1.8)
 }
}
function useThread(){
 if(P.echoCd>0){tell('回线还需 '+P.echoCd.toFixed(1)+' 秒',.62);return}
 if(!thread){
  const s=mirrorAt(P,18),pair=s&&nextPair(s),i=pair?pair.findIndex(padReached):-1;
  if(!P.grounded&&i<0){tell('双脚落地后再留影',1.1);return}
  if(i<0&&s){tell('站到发光的圆盘里再留影',1.3);return}
  const x=i<0?P.x:pair[i].x,z=i<0?P.z:pair[i].z,y=ground(x,z);
  if(!unblocked(x,z,y,.32)){tell('此处没有落脚空间');return}
  thread={x,z,y,left:6,site:s,end:s?pair[1-i]:null};newMimic();
  if(s){yaw=P.a=heading(P,thread.end);pitch=.24}
  else if(!mimic())tell('再次按回线返回，沿途可穿击敌人',1.55);
  pulse(thread,echoColor,1.4,.31);beep(583,.21,'triangle',1050);return
 }
 const a=thread;
 if(a.site&&!padReached(a.end)){tell('抵达另一端的光盘后再回线',.8);return}
 if(!unblocked(a.x,a.z,a.y,.32)){forgetThread();tell('落脚点被阻挡');return}
 const start=point(P),end=point(a),dx=end.x-start.x,dz=end.z-start.z,len2=dx*dx+dz*dz;
 const beam=box(scene,glow(0xe6fffc),(start.x+end.x)/2,(start.y+end.y)/2,(start.z+end.z)/2,.21,.21,Math.hypot(dx,end.y-start.y,dz));
 beam.lookAt(end.x,end.y,end.z);
 fx(beam,.28,k=>{beam.scale.x=beam.scale.y=.24*(1-k)});
 pulse(P,echoColor,1.5,.25);burst(end,echoColor);beep(1120,.29,'triangle',210);
 P.echoCd=solvedMirrors()===3?4:6;
 P.x=a.x;P.z=a.z;P.y=a.y;P.vy=P.jumps=P.attack=P.cast=P.roll=P.snared=0;
 settleWings();P.grounded=true;P.inv=Math.max(P.inv,.31);clearCut();forgetThread();
 if(a.site){
  const s=a.site;P.echoCd=0;
  const stages=progress.mirrorSteps??={};
  const count=stages[s.id]=(stages[s.id]||0)+1;
  if(count>=s.paths.length){
   finish(s);say(solvedMirrors()===3?'三镜交辉 · 回线冷却缩至 4 秒':'天仪复明 · 回线伤害 +8',3)
  }else{say('镜弦 '+count+' / '+s.paths.length+' · 继续点亮下一对光盘');persist()}
 }
 let count=0;
 for(const e of active){
  if(!visible(e)||len2<1)continue;
  const t=clamp(((e.x-start.x)*dx+(e.z-start.z)*dz)/len2,0,1);
  if(Math.hypot(start.x+dx*t-e.x,start.z+dz*t-e.z)>e.r+1.23||Math.abs(e.y+1-mix(start.y,end.y,t))>2.7)continue;
  const ice=e.slow>0;burst(point(e),ice?0xb5eaff:echoColor);
  strike(e,(32+8*solvedMirrors()+(ice?26:0))*might(),true);count++
 }
 if(count)say('回线穿击 × '+count,1.15)
}
function makeMirror(s,g,stat){
 // Clear lane beneath an armillary sphere. The surrounding stone piers have solid bases.
 const dark=0x344363,bronze=0xe5a158,mint=0x8ed5ed;
 const crown=group(g,0,10,0);s.crown=crown;
 for(let j=0;j<3;j++){
  const b=ring(crown,j===0?mint:bronze,0,0,0,4.35-j*.48,.031);
  b.rotation.set(.2+j*.83,j*1.04,0)
 }
 for(let j=0;j<12;j++){
  let a=j*PI/6;
  put(crown,gemGeo,j%3?mint:gold,4.35*sin(a),4.35*cos(a),0,.14,j%3?.4:.83,.14).rotation.z=-a
 }
 merge(crown);
 s.orb=put(g,gemGeo,basic(echoColor),0,10,0,1.06,2.31,1.06);
 ring(stat,bronze,0,.11,0,4.73,.027).rotation.x=-PI/2;
 const n=s.paths.length*2+6;
 for(let i=0;i<n;i++){
  const a=(i+.5)*TAU/n,x=sin(a)*19,z=cos(a)*19,h=(i%2?8:12)+2*sin(a*3);
  solid(s.x+x,s.z+z,1.12,h+1);
  tube(stat,dark,x,h/2,z,1.12,.6,h,6);
  for(const r of [.1,.79,.99])tube(stat,bronze,x,h*r,z,1.25-r*.33,1.25-r*.33,.31,6);
  put(stat,gemGeo,mint,x,h+1.4,z,.72,2.18,.72);
  const b=group(stat,x,h*.62,z);b.rotation.y=a;
  box(b,0x233d73,0,0,-1,1.3,3,.07);put(b,gemGeo,bronze,0,0,-1.06,.52,.87,.09)
 }
 s.pads=s.paths.map(pair=>pair.map(p=>{
  const x=p.x-s.x,z=p.z-s.z,b=group(g,x,0,z);
  tube(stat,dark,x,.016,z,2.43,2.39,.16,16);
  ring(stat,bronze,x,.13,z,2.38,.026).rotation.x=-PI/2;
  const m=basic(echoColor);
  ring(b,m,0,.28,0,2.07,.047).rotation.x=-PI/2;
  put(b,gemGeo,m,0,1.35,0,.41,.92,.41);
  ring(b,m,0,1.35,0,.82,.038);
  return b
 }));
}
function animateMirror(s,t,done){
 s.crown.rotation.y=t*.24;s.crown.rotation.z=t*.31;
 s.orb.rotation.y=-t*1.7;s.orb.material.color.setHex(done?0xffdb72:echoColor);
 const n=progress.mirrorSteps?.[s.id]||0;
 for(let i=0;i<s.pads.length;i++)for(const b of s.pads[i]){
  b.visible=i===n&&!done;if(b.visible){b.rotation.y=t*1.47;b.children[1].position.y=1.4+.18*sin(t*4)}
 }
}
function threadHint(s){
 const key=touch?'回线':'X';
 if(thread?.site)return padReached(thread.end)?key+' · 收回魔线，点亮天仪':'沿光线跑至另一端 · '+thread.left.toFixed(1)+' 秒';
 const n=progress.mirrorSteps?.[s.id]||0;
 return s.name+'　'+n+'/'+s.paths.length+'　'+(nextPair(s).some(padReached)?key+' · 在这里留影':'在发光圆盘按 '+key+' 留影，跑到对面再按一次')
}
