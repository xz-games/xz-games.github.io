'use strict';
const SummitLine=(()=>{
 const names=['炉山驿','烟杉岔口','赤铜栈桥','熔脊关','烬环驿'];
 // ── 十五节③：铁路改沿大陆外圈的长线 ──
 // 原环山螺旋拆掉。路点贴着大陆西缘与南岸走（西起林带北麓，绕过西面雾林坡、南岸，东到火山南脚外的崖口），
 // 只有很短两段跨过水口，用栈桥接；地面高度在建造时逐节点贴合，2 号抬基底后自动变成陆上长线。
 const ROUTE=[[-236,-208],[-286,-146],[-318,-72],[-316,6],[-298,76],[-272,134],[-238,174],[-184,202],[-116,219],[-44,228],[32,228],[96,222],[150,206],[204,178]];
 function catmull(P,step){
  const ext=[P[0],...P,P.at(-1)],out=[];
  for(let i=0;i<ext.length-3;i++){
   const p0=ext[i],p1=ext[i+1],p2=ext[i+2],p3=ext[i+3];
   const seg=Math.hypot(p2[0]-p1[0],p2[1]-p1[1]),m=Math.max(2,Math.round(seg/step));
   for(let j=0;j<m;j++){
    const t=j/m,t2=t*t,t3=t2*t;
    out.push([.5*(2*p1[0]+(-p0[0]+p2[0])*t+(2*p0[0]-5*p1[0]+4*p2[0]-p3[0])*t2+(-p0[0]+3*p1[0]-3*p2[0]+p3[0])*t3),
              .5*(2*p1[1]+(-p0[1]+p2[1])*t+(2*p0[1]-5*p1[1]+4*p2[1]-p3[1])*t2+(-p0[1]+3*p1[1]-3*p2[1]+p3[1])*t3)]);
   }
  }
  out.push(P.at(-1).slice());
  return out;
 }
 // 路径只在模块加载时算一次，纯函数、不碰地形；y 由 make() 现场贴地
 const PATH=catmull(ROUTE,2.2).map(([x,z],i,a)=>({x,z,y:0,s:i?0:0}));
 (()=>{let s=0;for(let i=0;i<PATH.length;i++){const p=PATH[i],q=PATH[i-1];if(q)s+=Math.hypot(p.x-q.x,p.z-q.z);p.s=s}})();
 const TOTAL=PATH.at(-1).s;
 function point(u){
  const s=Math.max(0,Math.min(TOTAL,u*TOTAL));
  let lo=0,hi=PATH.length-1;
  while(hi-lo>1){const m=(lo+hi)>>1;if(PATH[m].s<=s)lo=m;else hi=m}
  const a=PATH[lo],b=PATH[hi]||a,k=(s-a.s)/((b.s||a.s)-a.s||1);
  return {x:a.x+(b.x-a.x)*k,z:a.z+(b.z-a.z)*k,y:0,s};
 }
 // 站台：只有两座矿车棚（线路两端），其余名字留着给提示与地图
 const stations=names.map((name,i)=>({...point(i/4),name}));
 const SHEDS=[0,4];
 // 三处巨石堵轨沿长线分布
 const BLOCKS=[{u:.24,kind:'落石堵轨'},{u:.5,kind:'塌方堵轨'},{u:.76,kind:'断轨堵轨'}];
 function boost(speed,s,scale=1){
  const weight={hammer:2.6,axe:1.6,club:1.35,spear:1.1,claw:.85}[s.form]||1;
  return Math.min(34*scale,speed+8*weight*(s.charged?1.45:s.heavy?1.25:1)*scale);
 }
 function spawn(rows){
  // 每处堵轨的岩缝里蹲 2–3 只，全部复用现有 role
  const plan=[[['wolf',-6,5,3],['leaper',6,-4,3],['wolf',-7,-3,3]],
              [['leaper',6,5,4],['wolf',-6,-4,4],['wolf',7,4,4]],
              [['wolf',-6,5,5],['leaper',6,-4,5]]];
  for(const [gi,list] of plan.entries()){
   const p=point(BLOCKS[gi].u);
   list.forEach(([role,dx,dz,lv],j)=>rows.push(['railGuard'+gi+'_'+j,p.x+dx,p.z+dz,lv,role]));
  }
  const cp=typeof EmberPeak!=='undefined'&&EmberPeak.cave;
  if(cp)rows.push(['emberWarden',cp.x,cp.z-7,9,'brute']);
  const p=stations[3];rows.push(['summitLord',472,-44,8,'brute']);
 }
 function map(px,pz){
  let s='';
  for(let i=0;i<=120;i++){const p=point(i/120);s+=(i?'L':'M')+px(p.x)+' '+pz(p.z)}
  const sheds=SHEDS.map((si,i)=>{const p=point(i);return '<circle fill="#fff0c8" cx="'+px(p.x)+'" cy="'+pz(p.z)+'" r="2.4"><title>'+names[si]+' · 矿车棚</title></circle>'}).join('');
  const blocks=BLOCKS.map(b=>{const p=point(b.u);return '<rect fill="#f0a35c" x="'+(px(p.x)-2.2)+'" y="'+(pz(p.z)-2.2)+'" width="4.4" height="4.4" transform="rotate(45 '+px(p.x)+' '+pz(p.z)+')"><title>'+b.kind+'</title></rect>'}).join('');
  return '<path fill="none" stroke="#ffbc65" stroke-width="2" d="'+s+'"/>'+sheds+blocks;
 }
 function make(ctx,car){
  const {T,W,scene,P,state,object,interactives,label,note,persist,spark,panel,resume,foes}=ctx;
  const nodes=[],chunks=[];
  let length=0;
  // ① 现场贴地：每个节点取地面高度 + 1.95 轨面，再平滑，保证轨面不埋进坡里、跨水口时变成栈桥
  const gy=[],raw=[];
  for(let j=0;j<PATH.length;j++){const p=PATH[j],h=W.ground(p.x,p.z);gy.push(h);raw.push(h+1.95)}
  // 横坡：线路贴着山坡走时，光按线路中心抬轨面不够——上坡一侧（往山那边 1.15 米）的草皮比轨面还高，
  // 轨枕端头和车体侧边被草坡吞掉，第一人称看就是「矿车穿到地底下」。这里每 6 个节点量左右各 1.15 米，
  // 取两侧最高、插值回每个节点，轨面至少高出这个「横断最高地面」0.35 米，横坡上就不再压进草里。
  const wide=[];
  for(let j=0;j<PATH.length;j+=6){
   const a=PATH[j],b=PATH[Math.min(PATH.length-1,j+2)],c=PATH[Math.max(0,j-2)];
   const d=Math.hypot(b.x-c.x,b.z-c.z)||1,lx=-(b.z-c.z)/d,lz=(b.x-c.x)/d;
   wide.push([j,Math.max(W.ground(a.x+lx*1.15,a.z+lz*1.15),W.ground(a.x-lx*1.15,a.z-lz*1.15))]);
  }
  const gMax=gy.slice();
  for(let k=0;k<wide.length;k++){
   const j0=wide[k][0],m0=wide[k][1],nx=wide[Math.min(wide.length-1,k+1)],j1=nx[0],m1=nx[1];
   const span=Math.max(1,j1-j0);
   for(let j=j0;j<=Math.min(PATH.length-1,j1);j++)gMax[j]=Math.max(gMax[j],m0+(m1-m0)*((j-j0)/span));
  }
  for(let k=0;k<2;k++){const t=gMax.slice();for(let i=1;i<t.length-1;i++)gMax[i]=.25*t[i-1]+.5*t[i]+.25*t[i+1]}
  let ys=raw.slice();
  for(let k=0;k<4;k++){const t=ys.slice();for(let i=1;i<t.length-1;i++)ys[i]=.25*t[i-1]+.5*t[i]+.25*t[i+1]}
  for(let i=0;i<ys.length;i++)ys[i]=Math.max(ys[i],gy[i]+1.35,gMax[i]+.35);
  for(let j=0;j<PATH.length;j++){
   const p={x:PATH[j].x,z:PATH[j].z,y:ys[j]},last=nodes.at(-1);
   if(last)length+=Math.hypot(p.x-last.x,p.y-last.y,p.z-last.z);
   p.s=length;nodes.push(p);
   if(!last)continue;
   if((j-1)%20===0){const g=new T.Group();chunks.push(g);scene.add(g)}
   const g=chunks.at(-1),dx=p.x-last.x,dz=p.z-last.z,dy=p.y-last.y,d=Math.hypot(dx,dz)||1;
   const yaw=-Math.atan2(dz,dx),pitch=Math.atan2(dy,d);
   for(const side of [-1,1]){
    const rail=W.part(g,'box',0x9f8669,(p.x+last.x)/2-side*.62*dz/d,(p.y+last.y)/2,(p.z+last.z)/2+side*.62*dx/d,p.s-last.s+.06,.16,.16);
    rail.rotation.set(0,yaw,pitch,'YXZ');
   }
   W.part(g,'box',0x563b29,p.x,p.y-.16,p.z,.31,.19,2.2,0,yaw);
   const h=p.y-gy[j];
   // 栈桥/立柱：轨面离地越高，柱子越粗，跨水口就是长栈桥
   if(h>-.35&&j%2===0&&h<26)W.part(g,'box',0x574638,p.x,p.y-.16-h/2,p.z,Math.min(.62,.4+h/40),Math.max(.2,Math.min(h,26)),1.4,0,yaw);
   // 「九」09:40 总口径：轨道要挡人（两条轨＋枕木合成一块 1.44×两段长 的薄片，只登记落在人身高范围内的）
   if(h<=2.4&&h>-.4&&j%2===0){
    const q=nodes[Math.max(0,j-2)],mx=(p.x+q.x)/2,mz=(p.z+q.z)/2,tx=p.x-q.x,tz=p.z-q.z,L=Math.hypot(tx,tz)||1,
     rot=Math.atan2(tz/L,tx/L),len=L/2+.06;
    W.solid(mx,mz,(p.y+q.y)/2-.12,(p.y+q.y)/2+.12,len,.72,rot);
   }
  }
  for(const g of chunks)W.batchJoint(g);
  const N=nodes.length-1;
  // ── 两端：贴着岸坡的矿车棚。不做台阶平台、不占轨道；上车交互只在矿车身上 ──
  const stops=[];
  for(const i of SHEDS){
   const idx=i===SHEDS[0]?0:N,p=nodes[idx];
   const q1=nodes[Math.min(N,idx+2)],q0=nodes[Math.max(0,idx-2)];
   const yaw=Math.atan2(q1.z-q0.z,q1.x-q0.x);
   const lx=-Math.sin(yaw),lz=Math.cos(yaw);
   // 交互点就落在轨道这两端（站点坐标＝轨道点），棚架子摆在外侧 4.6 米，不压轨道
   const o=object(p.x,p.z,names[i]+' · 矿车棚','peakStop');o.s=p.s;
   const gy0=o.y,g=o.g;g.rotation.y=-yaw;
   const off=4.6;
   W.part(g,'box',0x563b29,.6,.09,off-1.3,3.3,.17,.38);
   W.part(g,'box',0x563b29,-.9,.09,off+1.15,3.3,.17,.38);
   W.part(g,'box',0x6d5641,0,.34,off+1.62,3.6,.62,.16,-.34);
   for(const k of [-1.55,1.55])W.part(g,'box',0x574638,k,1.18,off+1.5,.28,2.4,.28);
   W.part(g,'box',0x574638,0,2.32,off+1.5,3.6,.26,.28);
   const tag=label(names[i]+' · 矿车棚');tag.position.y=3.15;tag.position.z=off;g.add(tag);
   // 挡渣板是实心的，登记碰撞；枕木是地面薄板，不登记
   W.solid(p.x+lx*(off+1.62),p.z+lz*(off+1.62),gy0-.3,gy0+1.8,1.8,.34,-yaw);
   stops.push(o);interactives.push(o);
  }
  // ── 矿道隧道口：线路两头各接一段 12 米石砌洞身 ──
  // 用户截图里铁轨走到棚后断在半空、车像是钻进草皮；把两头做成真正的矿洞：石壁＋顶板＋洞口拱框＋山石堆，
  // 铁轨顺着洞身钻进黑暗里，车就从洞里开出来 / 开回去。洞壁与洞口正面登记 W.solid，人不能从洞里穿过去。
  const portals=[];
  for(const spec of [{i:0,d:-1},{i:N,d:1}]){
   const a=nodes[spec.i],q=nodes[spec.i===0?1:N-1];
   let ux=a.x-q.x,uz=a.z-q.z;const ud=Math.hypot(ux,uz)||1;ux/=ud;uz/=ud;
   const ang=Math.atan2(uz,ux),yaw=-ang,lx=-uz,lz=ux;
   const g=new T.Group();scene.add(g);
   const gy0=W.ground(a.x,a.z),base=a.y,roof=base+2.35,topWall=roof+.45;
   for(const side of [-1,1]){
    const cx=a.x+ux*6+lx*side*1.66,cz=a.z+uz*6+lz*side*1.66;
    W.part(g,'box',0x6d655d,cx,(gy0-.6+topWall)/2,cz,12.6,topWall-(gy0-.6),.54,0,yaw);
    W.solid(cx,cz,gy0-.6,topWall,6.3,.27,ang);
   }
   W.part(g,'box',0x77706a,a.x+ux*6,roof+.2,a.z+uz*6,12.6,.42,4.1,0,yaw);
   W.part(g,'box',0x4a4441,a.x+ux*6,base-.34,a.z+uz*6,12.6,.34,3.44,0,yaw);
   for(const side of [-1,1])W.part(g,'box',0x9f8669,a.x+ux*6+lx*side*.62,base+.02,a.z+uz*6+lz*side*.62,12.6,.16,.16,0,yaw);
   for(let t=0;t<=11.9;t+=2.2)W.part(g,'box',0x563b29,a.x+ux*t,base-.16,a.z+uz*t,.31,.19,2.2,0,yaw);
   const mx=a.x+ux*12.2,mz=a.z+uz*12.2;
   for(const side of [-1,1])W.part(g,'box',0x857c72,mx+lx*side*2.15,base+1.4,mz+lz*side*2.15,1.05,3.5,.72,0,yaw);
   W.part(g,'box',0x857c72,mx,base+3.34,mz,5.3,.64,.82,0,yaw);
   W.part(g,'box',0x14181b,a.x+ux*5.6,base+1.35,a.z+uz*5.6,.22,4.4,3.9,0,yaw);
   W.solid(a.x+ux*12.05,a.z+uz*12.05,gy0-.5,base+2.9,.3,1.9,ang);
   for(let k=0;k<6;k++){
    const t=3.2+k*1.7,side=k%2?1:-1,off=2.55+(k%3)*1.05;
    const x=a.x+ux*t+lx*side*off,z=a.z+uz*t+lz*side*off,y=W.ground(x,z)+(k>=4?2.3:.45),r=1.65+(k%3)*.8;
    W.part(g,'gem',0x6f6760,x,y+r*.7,z,r,r*1.15,r*.9,0,k*.7);
   }
   W.batchJoint(g);
   portals.push({i:spec.i,x:a.x,z:a.z,y:base,ang,yaw,mouthX:mx,mouthZ:mz,group:g,len:12.2});
  }
  // ── 中途三处：巨石横在轨道正中 ＋ 岩缝伏击。只有这一套停站逻辑 ──
  const blocks=BLOCKS.map((b,gi)=>{
   const idx=Math.round(b.u*N),node=nodes[idx],near=nodes[Math.min(N,idx+2)];
   const yaw=Math.atan2(near.z-node.z,near.x-node.x);
   const gy1=W.ground(node.x,node.z),up=node.y-gy1;
   const o=object(node.x,node.z,b.kind+' · E 搬石','railHazard');
   const g=o.g;g.position.set(node.x,gy1,node.z);g.rotation.y=-yaw;
   for(let i=0;i<10;i++){
    const a=i*1.7,r=.38+.46*Math.abs(Math.sin(i*2.3));
    W.part(g,'gem',i%2?0x565059:0x4a444c,Math.sin(a)*.9,.28+i*(up/9.4),Math.cos(a)*.7,r,.52,r*.85);
   }
   const rock=new T.Group();rock.position.y=up;g.add(rock);
   const boulder=new T.Mesh(new T.IcosahedronGeometry(1.18,1),W.mat(0x565059));
   boulder.scale.set(1.05,1.0,.85);boulder.position.y=.9;boulder.rotation.y=gi*.7;rock.add(boulder);
   for(const s of [-1,1]){
    const slab=new T.Mesh(new T.IcosahedronGeometry(1,1),W.mat(s>0?0x4a444c:0x3f3a42));
    slab.scale.set(1.15,1.6,.3);slab.position.set(s*1.72,1.2,-1.15);slab.rotation.set(.16,.4*s,s*.44);
    g.add(slab);
   }
   const tag=label(b.kind);tag.position.y=up+3.2;g.add(tag);
   const reg={lo:gy1-.3,top:node.y+.6,a:1.15,b:.95,rot:-yaw};
   const hz=W.solid(node.x,node.z,reg.lo,reg.top,reg.a,reg.b,reg.rot);
   interactives.push(o);
   return {s:node.s,x:node.x,y:node.y,z:node.z,g,rock,o,kind:b.kind,cleared:false,moveT:0,hz,gi,reg};
  });
  // ── 十五节返工：两座矿车棚各停一辆实体矿车（共两辆）──
  // 原来全线路只有一辆车，另一座棚是空棚，走到那儿按 E 没反应。现在每辆自带 s / 速度 / 方向 / 目标站，
  // 谁也不共用全局单例；空车到站后自己滑回本棚，所以任何一座棚走到跟前都有车可上。
  const carList=(Array.isArray(car)?car.slice():[car]).filter(Boolean);
  while(carList.length<SHEDS.length)carList.push(carList[0].clone(true));
  const target={cart:true,summit:true,radius:1.12,height:1.5,x:0,y:0,z:0};
  function posOf(c){
   let j=1;while(j<N&&nodes[j].s<c.s)j++;
   const a=nodes[j-1],b=nodes[j],u=Math.max(0,Math.min(1,(c.s-a.s)/(b.s-a.s||1)));
   c.car.position.set(a.x+(b.x-a.x)*u,a.y+(b.y-a.y)*u,a.z+(b.z-a.z)*u);
   c.car.rotation.set(0,-Math.atan2(b.z-a.z,b.x-a.x),Math.asin(Math.max(-.6,Math.min(.6,(b.y-a.y)/(b.s-a.s||1)))),'YXZ');
  }
  const carts=SHEDS.map((si,ci)=>{
   const idx=si===SHEDS[0]?0:N,p=nodes[idx];
   const o=object(p.x,p.z,'矿车 · E 上车','railCart');
   o.y=p.y;interactives.push(o);
   const dir=si===SHEDS[0]?1:-1;
   const c={idx:ci,car:carList[ci],handle:o,home:ci,station:ci,
    s:p.s,ride:false,speed:0,dir,goal:dir>0?1:0,auto:false,dwell:0,recall:0};
   posOf(c);return c;
  });
  let rider=null;
  function canBoard(c){
   return !rider&&c.speed<.06&&Math.hypot(P.x-c.car.position.x,P.z-c.car.position.z)<2.6
  }
  function beside(c,k){
   const a=c.car.rotation.y;
   P.x=c.car.position.x+Math.sin(a)*k;P.z=c.car.position.z+Math.cos(a)*k;
   P.y=W.ground(P.x,P.z);P.vy=0;P.glide=false;P.plunge=false;
  }
  // 下车找空位：先试靠车 1.9 米的一侧，被轨道碰撞片挡住就换另一侧，绝不把人塞进实心件里
  function land(c){
   const a=c.car.rotation.y,bp=c.car.position;
   for(const k of [1.9,-1.9,2.4,-2.4,2.9,-2.9,1.4,-1.4]){
    const x=bp.x+Math.sin(a)*k,z=bp.z+Math.cos(a)*k,y=W.ground(x,z);
    if(!W.blocked(x,z,y,.45,2.54)){P.x=x;P.z=z;P.y=y;P.vy=0;P.glide=false;P.plunge=false;return}
   }
   beside(c,1.9);
  }
  function hopOn(c){
   if(c.s>=stops[1].s-.6)c.dir=-1;else if(c.s<=stops[0].s+.6)c.dir=1;else if(!c.dir)c.dir=1;
   if(rider&&rider!==c){rider.ride=false;rider.speed=0}
   c.ride=true;rider=c;c.speed=0;c.auto=false;c.dwell=0;c.recall=0;
   c.goal=c.dir>0?1:0;c.station=c.dir>0?0:1;posOf(c);
   note('左键击车 · 连击加速 · 走到哪儿都能在车边按 E 下车',3);
  }
  function hit(stroke){
   if(!rider){note('走到矿车旁按 E 上车',1.6);return}
   rider.speed=boost(rider.speed,stroke,2);
   spark(target.x,target.y+1,target.z,0xffbe60,6);
  }
  function board(i,way){
   if(i+way<0||i+way>=stops.length)return;
   let c=carts.find(v=>!v.ride&&v.station===i)||carts.reduce((a,b)=>Math.abs(a.s-stops[i].s)<=Math.abs(b.s-stops[i].s)?a:b);
   if(rider&&rider!==c){rider.ride=false;rider.speed=0}
   c.station=i;c.goal=i+way;c.s=stops[i].s;c.dir=way;c.speed=0;c.ride=true;c.auto=false;c.dwell=0;c.recall=0;
   rider=c;posOf(c);
   note('左键击车 · 连击加速 · E 返回出发站下车',3);
  }
  // 到站：人下车，车停在原地（本棚的车不动）；若这辆不是本棚的，1 秒后空车自己滑回本棚，棚里永远有车
  function arrive(c){
   const i=c.goal;
   const occupied=carts.some(v=>v!==c&&!v.ride&&v.speed<.06&&Math.abs(v.s-stops[i].s)<2.4);
   const short=occupied?2.9:0;
   c.s=stops[i].s-c.dir*short;c.station=i;c.speed=0;posOf(c);
   c.ride=false;rider=null;land(c);persist();
   note('抵达 '+names[SHEDS[i]]+(short?' · 棚里已经有车，停在棚外 ':' · 车停在这里')+(short?'米，走到车旁再按 E':'，走到车旁再按 E'),3);
   if(i!==c.home)c.dwell=1;
  }
  function dismount(){
   const c=rider;if(!c)return;
   c.ride=false;c.speed=0;c.dwell=0;c.recall=Math.abs(c.s-stops[c.home].s)>1?6:0;land(c);rider=null;persist();
   note('已下车 · 车留在原地，走近矿车再按 E',3);
  }
  function guardsAlive(h){
   return (foes||[]).some(f=>f&&f.alive!==false&&(f.hp===undefined||f.hp>0)&&Math.hypot(f.x-h.x,f.z-h.z)<13)
  }
  function gateInteract(h){
   if(!h.cleared){
    if(guardsAlive(h)){note('岩缝里的东西还在动 · 先清掉它们再搬石',2.6);return true}
    h.cleared=true;h.moveT=1.2;h.o.name=h.kind+' · E 上车';
    if(h.hz)W.unsolid(h.hz);h.hz=null;
    spark(h.x,h.y+1,h.z,0xffbe60,16);persist();
    note('搬巨石 · 1.2 秒',1.8);return true
   }
   const c=carts.reduce((a,b)=>Math.abs(a.s-h.s)<=Math.abs(b.s-h.s)?a:b);
   if(rider&&rider!==c){rider.ride=false;rider.speed=0}
   let way=c.dir>0?1:-1;
   if(c.s>h.s)way=-1;else if(c.s<h.s)way=1;
   c.dir=way;c.ride=true;rider=c;c.auto=false;c.dwell=0;c.recall=0;
   c.speed=6;c.s=h.s-way*1.1;c.goal=way>0?1:0;c.station=way>0?0:1;posOf(c);
   note('继续前往 '+names[SHEDS[c.goal]],2.2);return true
  }
  function interact(o){
   if(rider){dismount();return true}
   const c=carts.find(v=>v.handle===o);
   if(c){if(!canBoard(c))return false;hopOn(c);return true}
   const h=blocks.find(v=>v.o===o);
   if(h)return gateInteract(h);
   const i=stops.indexOf(o);
   if(i>=0){
    const parked=carts.some(v=>!v.ride&&v.speed<.06&&Math.abs(v.s-stops[i].s)<3.6);
    note(names[SHEDS[i]]+' · 矿车棚：'+(parked?'本棚有一辆车停着，走到车旁按 E 上车':'本棚的车正在回位，稍等一下'),3);
    return true
   }
   return false
  }
  function tick(dt){
   for(const h of blocks)if(h.moveT>0){
    h.moveT-=dt;
    const k=Math.min(1,1-h.moveT/1.2);
    h.rock.position.z=-k*2.2;
    if(h.moveT<=0){h.moveT=0;h.rock.visible=false}
   }
   // 两辆车逐辆推进：上车的那辆跟人走，非本棚的到站后空车回位，棚里始终停着一辆
   for(const c of carts){
    const p=c.car.position;
    const near=Math.hypot(P.x-p.x,P.z-p.z)<2.6;
    c.handle.x=p.x;c.handle.z=p.z;
    c.handle.y=(!c.ride&&c.speed<.06&&near)?p.y:P.y+9;
    if(c===rider){
     if(P.hp<=0){c.ride=false;c.speed=0;rider=null;continue}
     const loss=c.dir>0?12:8,next=Math.max(0,c.speed-loss*dt),before=c.s;
     c.s+=c.dir*(c.speed+next)*dt*.5;c.speed=next;
     let stopped=false;
     for(const h of blocks){
      if(h.cleared)continue;
      if(c.dir>0&&before<h.s&&c.s>=h.s-1.1){c.s=h.s-1.1;c.speed=0;stopped=true;break}
      if(c.dir<0&&before>h.s&&c.s<=h.s+1.1){c.s=h.s+1.1;c.speed=0;stopped=true;break}
     }
     if(stopped){posOf(c);Object.assign(P,{x:p.x,y:p.y+.68,z:p.z});
      note('轨道被巨石挡住 · 岩缝里有东西动了',3);continue}
     if((c.s-stops[c.goal].s)*c.dir>=0){arrive(c);continue}
     posOf(c);Object.assign(P,{x:c.car.position.x,y:c.car.position.y+.68,z:c.car.position.z,vy:0,glide:false,plunge:false,advance:0});
    }else if(c.auto){
     const before=c.s;c.s+=c.dir*c.speed*dt;
     let jam=0;
     for(const h of blocks)if(!h.cleared){
      if(c.dir>0&&before<h.s&&c.s>=h.s-1.1)jam=h.s-1.1;
      if(c.dir<0&&before>h.s&&c.s<=h.s+1.1)jam=h.s+1.1;
     }
     if(jam){c.s=jam;c.speed=0;c.auto=false;c.dwell=0}
     if((c.s-stops[c.goal].s)*c.dir>=0){c.s=stops[c.goal].s;c.station=c.goal;c.speed=0;c.auto=false;posOf(c)}
     else posOf(c);
    }else if(c.dwell>0){
     c.dwell-=dt;
     if(c.dwell<=0){
      c.dwell=0;c.auto=true;c.speed=12;c.dir=c.home===0?-1:1;c.goal=c.home;c.station=c.home;
     }
    }else if(c.recall>0){
     // 半路下车：人还站在车边（2.6 米内）就一直等着让人再上；走开 4.2 米以外 6 秒后空车自己回本棚，
     // 免得把车扔在半路以后，回到棚里发现是空棚（用户报的就是这个）
     if(Math.hypot(P.x-p.x,P.z-p.z)>4.2){
      c.recall-=dt;
      if(c.recall<=0){
       c.recall=0;c.auto=true;c.speed=12;c.dir=c.home===0?-1:1;c.goal=c.home;c.station=c.home;
       note('空车自己滑回 '+names[SHEDS[c.home]]+' 了',2.4);
      }
     }
    }else if(c.speed>0)c.speed=Math.max(0,c.speed-dt*12);
   }
   // 挥刀目标锁在车上：有人在车上就锁那辆，否则锁最近的一辆
   let ref=rider;
   if(!ref){let best=1e9;for(const c of carts){const d=Math.hypot(P.x-c.car.position.x,P.z-c.car.position.z);if(d<best){best=d;ref=c}}}
   if(ref)Object.assign(target,{x:ref.car.position.x,y:ref.car.position.y,z:ref.car.position.z});
  }
  function blocked(x,z,y,r,h){
   for(const c of carts){
    if(c===rider)continue;
    const p=c.car.position,a=c.car.rotation.y;
    if(y>=p.y+1.5||y+h<p.y)continue;
    const dx=x-p.x,dz=z-p.z;
    if(Math.abs(dx*Math.cos(a)-dz*Math.sin(a))<1.15+r&&Math.abs(dx*Math.sin(a)+dz*Math.cos(a))<.87+r)return true;
   }
   return false
  }
  const emptySheds=()=>SHEDS.filter((si,ci)=>!carts.some(c=>!c.ride&&c.speed<.06&&Math.abs(c.s-stops[ci].s)<.6)).length;
  return {interact,tick,hit,blocked,riding:()=>!!rider,target,cart:carList[0],carts,handles:carts.map(c=>c.handle),
   objective:()=>rider?names[SHEDS[rider.goal]]+' · 剩余 '+Math.ceil(Math.abs(stops[rider.goal].s-rider.s))+' 格 · 速度 '+Math.round(rider.speed)+' · 左键击车':(carts.some(c=>canBoard(c))?'矿车 · E 上车':''),
   board,blocks,stops,cartHandle:carts[0].handle,nodes,track:nodes,emptySheds,sheds:SHEDS,portals,
   reset(){
    for(const h of blocks){
     h.cleared=false;h.moveT=0;h.rock.position.z=0;h.rock.visible=true;h.o.name=h.kind+' · E 搬石';
     if(!h.hz)h.hz=W.solid(h.x,h.z,h.reg.lo,h.reg.top,h.reg.a,h.reg.b,h.reg.rot);
    }
    rider=null;
    carts.forEach((c,ci)=>{
     const si=SHEDS[ci],idx=si===SHEDS[0]?0:N,dir=si===SHEDS[0]?1:-1;
     Object.assign(c,{s:nodes[idx].s,ride:false,speed:0,auto:false,dwell:0,recall:0,dir,goal:dir>0?1:0,station:ci});
     posOf(c);
    });
   }};
 }
 return {make,spawn,boost,map,stations,point,blocks:BLOCKS,route:ROUTE,length:()=>TOTAL};
})();


