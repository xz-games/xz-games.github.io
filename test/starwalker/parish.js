'use strict';
// Stationary art: windows, arches and inscriptions never turn with the camera.
const parish=(()=>{
 const {wrap,buffer,surface,quad}=inkwork;
 function place(x,y,z,a=0,w=1,h=w){
  const ca=cos(a)*w,sa=sin(a)*w;
  return (v,u,b,d)=>v.push(x+u*ca+d*sa,y+b*h,z+d*ca-u*sa)
 }
 function bakedArt(g,b,name){
  if(!b.idx.length)return;
  const m=surface(g,b,name);m.castShadow=true;return m
 }
 function rotunda(b,rows,panels,n,xf,light=.97){
  wrap(b,rows.map(([h,r,y,l,right,...tail])=>[h,r,r,y,l,right,...tail]),panels,n,xf,light)
 }
 // A cottage is real geometry: stone plinth, plastered walls, half-timbering,
 // a sunk window reveal behind a timber frame, a door with steps and a lamp,
 // a balcony that actually sticks out, and a shingled roof. Every face samples
 // one atlas patch at a fixed texel density, so no face is stretched and no
 // painting is wrapped around a cylinder any more.
 const SPOT={
  wall:[1066,952,6,6,1.05],
  rock:[1142,792,26,26,.90],
  roof:[1008,770,8,8,.58],
  glass:[1013,904,10,10,.26],
  plank:[1020,1118,26,26,.45]
 };
 const lin=v=>Math.pow(v/255,2.2);
 const PATCH={wall:[lin(243),lin(230),lin(219)],rock:[lin(209),lin(195),lin(177)],
  roof:[lin(41),lin(75),lin(100)],glass:[lin(242),lin(191),lin(65)],plank:[lin(139),lin(101),lin(71)]};
 function dye(hex,k){const c=new T.Color(hex),p=PATCH[k];
  return[clamp(c.r/p[0],0,7),clamp(c.g/p[1],0,7),clamp(c.b/p[2],0,7)]}
 function skin(k,hex,cell,boost=1){const p=SPOT[k].slice();if(cell)p[4]=cell;
  const c=dye(hex,k);return{p,c:[c[0]*boost,c[1]*boost,c[2]*boost]}}
 const HWC=2.50,HDP=2.15,WALL=4.00,PLINTH=.45,RIDGE=6.10,EAVE=3.95;
 const MUR=skin('wall',0xd8c7a8,1.30),WALLM=MUR,BEAM=skin('wall',0x5c4130,.55),
  STONE=skin('rock',0x968d80),DOOR=skin('plank',0x9a6b3c),GLOW=skin('glass',0xffc873,0,1.12),
  SHUT=skin('wall',0x3b5749,.5),BLOOM=skin('wall',0xb04f59,.45),BRASS=skin('wall',0xd7a04a,.4);
 function pt(o,u,a,v,b2){return[o[0]+u[0]*a+v[0]*b2,o[1]+u[1]*a+v[1]*b2,o[2]+u[2]*a+v[2]*b2]}
 function poly(b,xf,P,m,shade,flip){
  const i=b.v.length/3,s=m.p,x0=s[0],y0=s[1],x1=s[0]+s[2],y1=s[1]+s[3];
  for(const q of P)xf(b.v,q[0],q[1],q[2]);
  for(let k=0;k<4;k++)b.rgb.push(m.c[0]*shade,m.c[1]*shade,m.c[2]*shade);
  if(flip)b.uv.push(x1,y1,x0,y1,x1,y0,x0,y0);else b.uv.push(x0,y1,x1,y1,x0,y0,x1,y0);quad(b,i,2)
 }
 function face(b,xf,o,u,v,w,h,m,shade=1){
  const cell=m.p[4],nx=Math.max(1,Math.round(w/cell)),ny=Math.max(1,Math.round(h/cell)),
   cw=w/nx,ch=h/ny;
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const a=i*cw,c=j*ch;
   poly(b,xf,[pt(o,u,a,v,c),pt(o,u,a+cw,v,c),pt(o,u,a,v,c+ch),pt(o,u,a+cw,v,c+ch)],m,shade,i%2===1)
  }
 }
 function block(b,xf,c,s,m,shade=1){
  const [cx,cy,cz]=c,[sx,sy,sz]=s;
  face(b,xf,[cx-sx/2,cy-sy/2,cz+sz/2],[1,0,0],[0,1,0],sx,sy,m,shade);
  face(b,xf,[cx+sx/2,cy-sy/2,cz-sz/2],[-1,0,0],[0,1,0],sx,sy,m,shade*.87);
  face(b,xf,[cx+sx/2,cy-sy/2,cz+sz/2],[0,0,-1],[0,1,0],sz,sy,m,shade*.92);
  face(b,xf,[cx-sx/2,cy-sy/2,cz-sz/2],[0,0,1],[0,1,0],sz,sy,m,shade*.85);
  face(b,xf,[cx-sx/2,cy+sy/2,cz+sz/2],[1,0,0],[0,0,-1],sx,sz,m,shade*1.03);
  face(b,xf,[cx-sx/2,cy-sy/2,cz-sz/2],[1,0,0],[0,0,1],sx,sz,m,shade*.58)
 }
 function cottage(b,x,z,a,size,region,tint){
  const xf=place(x,ground(x,z),z,a,size),roof=skin('roof',tint??areas[region].roof);
  const P=(axis,sg,half,s,y,off)=>axis==='z'?[s,y,sg*(half+off)]:[sg*(half+off),y,s];
  function post(axis,sg,half,s,y0,y1,w,d,m,sh){
   const c=half+d/2-.03,cy=(y0+y1)/2,H=y1-y0;
   axis==='z'?block(b,xf,[s,cy,sg*c],[w,H,d],m,sh):block(b,xf,[sg*c,cy,s],[d,H,w],m,sh)
  }
  function rail(axis,sg,half,s0,s1,y,w,d,m,sh){
   const c=half+d/2-.03,su=(s0+s1)/2,L=Math.abs(s1-s0);
   axis==='z'?block(b,xf,[su,y,sg*c],[L,w,d],m,sh):block(b,xf,[sg*c,y,su],[d,w,L],m,sh)
  }
  // A sunk opening: reveal in shadow, pane at the back, timber frame, stone sill.
  function opening(axis,sg,half,s,yA,w,h,depth,pane,sill,shutter){
   const yB=yA+h,x0=s-w/2,x1=s+w/2,D=-depth,p=(t,y,o)=>P(axis,sg,half,t,y,o);
   poly(b,xf,[p(x0,yA,D),p(x0,yA,0),p(x0,yB,D),p(x0,yB,0)],MUR,.62);
   poly(b,xf,[p(x1,yA,0),p(x1,yA,D),p(x1,yB,0),p(x1,yB,D)],MUR,.62);
   poly(b,xf,[p(x0,yB,D),p(x1,yB,D),p(x0,yB,0),p(x1,yB,0)],MUR,.74);
   poly(b,xf,[p(x0,yA,0),p(x1,yA,0),p(x0,yA,D),p(x1,yA,D)],BEAM,.78);
   poly(b,xf,[p(x0,yA,D),p(x1,yA,D),p(x0,yB,D),p(x1,yB,D)],pane,.98);
   rail(axis,sg,half,s-w/2-.04,s+w/2+.04,yB+.04,.07,.09,BEAM,.94);
   post(axis,sg,half,s-w/2-.03,yA,yB+.01,.06,.09,BEAM,.9);
   post(axis,sg,half,s+w/2+.03,yA,yB+.01,.06,.09,BEAM,.9);
   post(axis,sg,half,s,yA,yB,.04,.06,BEAM,.8);
   rail(axis,sg,half,s-w/2,s+w/2,yA+h*.55,.04,.06,BEAM,.8);
   if(sill)rail(axis,sg,half,s-w/2-.14,s+w/2+.14,yA-.05,.09,.20,STONE,.96);
   if(shutter){
    for(const q of[-1,1])post(axis,sg,half,s+q*(w/2+.18),yA,yB,.27,.06,SHUT,.93);
    for(const q of[-1,1])rail(axis,sg,half,s+q*(w/2+.18)-.115,s+q*(w/2+.18)+.115,yA+h*.5,.04,.08,BEAM,.76)
   }
  }
  function timber(axis,sg,half,width){
   for(const q of[-1,1])post(axis,sg,half,q*(width/2-.09),PLINTH+.02,WALL-.05,.18,.08,BEAM,.96);
   rail(axis,sg,half,-width/2,width/2,WALL-.12,.17,.09,BEAM,.93);
   rail(axis,sg,half,-width/2,width/2,2.24,.11,.08,BEAM,.91)
  }
  block(b,xf,[0,PLINTH/2,0],[2*HWC+.24,PLINTH,2*HDP+.24],STONE,1);
  // Openings are real holes in the wall, so the sunken reveal and the lit pane
  // behind it are what the eye sees, not a slab of plaster.
  const LAY={
   front:[[0,PLINTH,1.00,1.92],[-1.45,1.10,.74,.95],[1.45,1.10,.74,.95],
    [-1.44,2.52,.72,1.02],[1.42,2.52,.72,1.06],[0,4.42,.54,.66]],
   back:[[-1.42,1.10,.74,.95],[1.42,1.10,.74,.95],[-1.42,2.52,.72,1.02],[1.42,2.52,.72,1.02]],
   left:[[-.62,1.10,.70,.95],[.66,2.52,.68,1.00]],
   right:[[.62,1.10,.70,.95],[-.66,2.52,.68,1.00]]
  };
  function cut(rows,half,flip){
   return rows.map(q=>{
    const s=q[0],y=q[1],w=q[2],hh=q[3];
    return flip>0?{a:half-(s+w/2),b:half-(s-w/2),y0:y,y1:y+hh}
     :{a:s-w/2+half,b:s+w/2+half,y0:y,y1:y+hh}
   })
  }
  function wallFace(o,u,v,w,h,hl,shade){
   const xs=[0,w],ys=[0,h];
   for(const q of hl){xs.push(q.a,q.b);ys.push(q.y0-PLINTH,q.y1-PLINTH)}
   xs.sort((p,q)=>p-q);ys.sort((p,q)=>p-q);
   for(let i=0;i<xs.length-1;i++)for(let j=0;j<ys.length-1;j++){
    const x0=xs[i],x1=xs[i+1],y0=ys[j],y1=ys[j+1],cx=(x0+x1)/2,cy=(y0+y1)/2;
    if(x1-x0<.001||y1-y0<.001)continue;
    if(hl.some(q=>cx>q.a&&cx<q.b&&cy>q.y0-PLINTH&&cy<q.y1-PLINTH))continue;
    poly(b,xf,[pt(o,u,x0,v,y0),pt(o,u,x1,v,y0),pt(o,u,x0,v,y1),pt(o,u,x1,v,y1)],MUR,shade,i%2===1)
   }
  }
  wallFace([-HWC,PLINTH,-HDP],[1,0,0],[0,1,0],2*HWC,WALL-PLINTH,cut(LAY.front,HWC,0),1);
  wallFace([HWC,PLINTH,HDP],[-1,0,0],[0,1,0],2*HWC,WALL-PLINTH,cut(LAY.back,HWC,1),.9);
  wallFace([HWC,PLINTH,-HDP],[0,0,1],[0,1,0],2*HDP,WALL-PLINTH,cut(LAY.left,HDP,0),.94);
  wallFace([-HWC,PLINTH,HDP],[0,0,-1],[0,1,0],2*HDP,WALL-PLINTH,cut(LAY.right,HDP,1),.92);
  timber('z',-1,HDP,2*HWC);timber('z',1,HDP,2*HWC);
  timber('x',-1,HWC,2*HDP);timber('x',1,HWC,2*HDP);
  // Quoins: stepped stone blocks pinned on the four corners.
  for(const sx of[-1,1])for(const sz of[-1,1])for(let i=0;i<6;i++){
   const w=i%2?.26:.38;
   block(b,xf,[sx*(HWC-.04),PLINTH+.32+i*.60,sz*(HDP-.04)],[w,.30,w],STONE,1.02)
  }
  // Facade: door with steps and lamp, two lower windows with flower boxes and
  // shutters, one balcony window upstairs, an attic light in the gable.
  opening('z',-1,HDP,0,PLINTH,1.00,1.92,.10,DOOR,false,false);
  for(const q of[-1,1])block(b,xf,[q*.57,1.41,-(HDP+.02)],[.10,1.92,.09],STONE,1);
  block(b,xf,[0,2.44,-(HDP+.02)],[1.26,.12,.11],STONE,1);
  opening('z',-1,HDP,-1.45,1.10,.74,.95,.09,GLOW,true,true);
  opening('z',-1,HDP,1.45,1.10,.74,.95,.09,GLOW,true,true);
  opening('z',-1,HDP,-1.44,2.52,.72,1.02,.09,GLOW,true,true);
  opening('z',-1,HDP,1.42,2.52,.72,1.06,.09,GLOW,false,true);
  opening('z',-1,HDP,0,4.42,.54,.66,.08,GLOW,false,false);
  opening('z',1,HDP,-1.42,1.10,.74,.95,.09,GLOW,true,true);
  opening('z',1,HDP,1.42,1.10,.74,.95,.09,GLOW,true,true);
  opening('z',1,HDP,-1.42,2.52,.72,1.02,.09,GLOW,true,true);
  opening('z',1,HDP,1.42,2.52,.72,1.02,.09,GLOW,true,true);
  opening('x',-1,HWC,-.62,1.10,.70,.95,.09,GLOW,true,true);
  opening('x',-1,HWC,.66,2.52,.68,1.00,.09,GLOW,true,true);
  opening('x',1,HWC,.62,1.10,.70,.95,.09,GLOW,true,true);
  opening('x',1,HWC,-.66,2.52,.68,1.00,.09,GLOW,true,true);
  for(const s of [-1.45,1.45]){
   block(b,xf,[s,1.00,-(HDP+.17)],[.60,.14,.20],BEAM,.86);
   block(b,xf,[s,1.07,-(HDP+.17)],[.60,.08,.20],BLOOM,.96)
  }
  block(b,xf,[0,.14,-(HDP+.50)],[1.44,.28,.54],STONE,1);
  block(b,xf,[0,.36,-(HDP+.26)],[1.20,.24,.28],STONE,.95);
  block(b,xf,[0,2.62,-(HDP+.10)],[.15,.22,.15],BRASS,1.1);
  block(b,xf,[0,2.49,-(HDP+.10)],[.05,.09,.05],GLOW,1.1);
  // Balcony: slab, brackets, posts, rail.
  block(b,xf,[1.42,2.40,-(HDP+.36)],[1.76,.11,.72],STONE,1);
  for(const q of[-1,1])block(b,xf,[1.42+q*.76,2.26,-(HDP+.20)],[.08,.30,.28],BEAM,.8);
  block(b,xf,[1.42,3.09,-(HDP+.70)],[1.84,.07,.08],BEAM,.96);
  for(let i=0;i<5;i++)block(b,xf,[1.42-.78+i*.39,2.76,-(HDP+.70)],[.05,.60,.05],BEAM,.92);
  for(const q of[-1,1])block(b,xf,[1.42+q*.88,2.76,-(HDP+.36)],[.05,.60,.05],BEAM,.92);
  // Gables, shingled roof, ridge and chimney.
  for(const sg of [-1,1]){
   const z=sg*(HDP-.02),n=8;
   for(let i=0;i<n;i++){
    const ya=WALL+(RIDGE-WALL)*i/n,yb=WALL+(RIDGE-WALL)*(i+1)/n,
     wa=HWC*(1-i/n),wb=HWC*(1-(i+1)/n);
    for(let k=0;k<3;k++){
     const a0=-wa+2*wa*k/3,a1=-wa+2*wa*(k+1)/3,b0=-wb+2*wb*k/3,b1=-wb+2*wb*(k+1)/3;
     poly(b,xf,[[a0,ya,z],[a1,ya,z],[b0,yb,z],[b1,yb,z]],WALLM,sg<0?1:.9)
    }
   }
   rail('z',sg,z,-.52,.52,WALL+.10,.10,.08,BEAM,.92);
   for(const q of[-1,1])block(b,xf,[q*.95,4.72,sg*(HDP+.01)],[.10,1.16,.07],BEAM,.96)
  }
  for(const sg of [-1,1]){
   const ex=sg*(HWC+.56),dy=RIDGE-EAVE,len=Math.hypot(HWC+.56,dy),o=[ex,EAVE,-(HDP+.55)];
   face(b,xf,o,[-ex/len,dy/len,0],[0,0,1],len,2*(HDP+.55),roof,1);
   block(b,xf,[ex,EAVE-.04,0],[.12,.18,2*(HDP+.57)],BEAM,.9)
  }
  block(b,xf,[0,RIDGE+.02,0],[.26,.16,2*(HDP+.62)],roof,.82);
  block(b,xf,[1.35,5.85,.42],[.56,3.20,.56],STONE,1);
  block(b,xf,[1.35,7.50,.42],[.74,.15,.74],STONE,.95);
  block(b,xf,[1.35,7.61,.42],[.28,.11,.28],BEAM,.6);
  solid(x,z,2.10*size,6.9*size)
 }
 function tower(b,x,z,h,r,main=false){
  const xf=place(x,ground(x,z),z,0,r,h);
  const rows=main?[
   [-.1,1.32,616,850,1030],[.04,1.32,604,850,1033],[.1,1.19,566,855,1023],
   [.22,1.16,505,868,1019],[.42,1.03,384,866,1014],[.51,1,331,869,1017],
   [.527,1.32,322,856,1025],[.574,1.38,299,843,1041],[.61,1.22,280,851,1030],
   [.668,1.2,249,841,1040],[.674,1.5,239,844,1037],[.71,1.31,223,867,1011],
   [.813,.53,169,909,972],[.84,.58,157,912,968],[.922,.16,92,932,947],
   [1.08,.055,43,938,945],[1.11,0,29,942,942]
  ]:[
   [-.11,1.29,621,287,372],[.036,1.27,614,283,375],[.107,1,574,295,362],
   [.189,.96,530,298,357],[.20,1.11,519,287,370],[.228,1.1,509,288,369],
   [.239,.91,502,295,359],[.54,.823,328,297,360],[.569,1.15,313,280,380],
   [.604,1.23,296,278,380],[.685,1.2,247,279,378],[.69,1.41,240,274,383],
   [.706,1.36,232,278,380],[.75,1.08,212,298,359],[.884,.45,141,316,344],
   [1.005,.116,82,325,334],[1.06,.062,51,323,332],[1.12,0,29,326,326]
  ];
  rotunda(b,rows,main?5:4,6,xf);
  solid(x,z,r*1.22,h);
 }
 function arch(b,s,local=false,span=4.15,rise=1,angle=0){
  const z=s.z+(local?0:10), y=ground(s.x,z),scale=span/4.15;
  const xf=place(local?0:s.x,local?0:y,local?0:z,angle,scale,rise);
  for(const sign of [-1,1]){
   const dx=sign*span*cos(angle),dz=-sign*span*sin(angle);
   const rows=[[-1,.96,1203,64,169],[.185,.95,1195,65,169],[.38,.86,1170,72,164],
    [1.23,.78,1117,78,158],[1.4,.9,1103,75,166],[1.74,.77,1082,88,153],
    [3.86,.746,942,85,158],[4.13,.806,908,77,164],[4.31,.759,882,79,153],
    [4.45,1.05,863,66,164],[4.55,1.1,851,69,161],
    [4.9,.701,831,91,141],[5.48,.205,790,107,124],[5.72,.095,775,109,119],[5.87,0,757,113,113]];
   rotunda(b,rows,3,7,place(local?dx:s.x+dx,local?0:y,local?dz:z+dz,angle,scale,rise));
   solid(s.x+dx,z+dz,.81*scale,5.6*rise)
  }
  // The keystone, curved intrados and two gilded faces form one walk-through opening.
  const profile=[[145,871,975],[181,851,961],[206,829,916],[252,808,876],[285,782,865],[326,733,869],[363,781,863],[408,803,880],[447,826,918],[473,847,961],[502,877,971]];
  for(let edge=0;edge<4;edge++){
   for(let j=0;j<profile.length;j++){
    const [u,top,bottom]=profile[j];
    for(let k=0;k<2;k++){
     let side=(edge+k)%4;
     const v=side===0||side===3?top:bottom;
     const idx=b.v.length/3,lum=edge===1?.58:1;
     xf(b.v,(u-324)*.0193,(1221-v)*.013,side<2?.46:-.46);
     // The intrados has its own carved stone and the ridge uses blue roof tiles.
     if(edge===1)b.uv.push(701+j*31,761+k*13);
     else if(edge===3)b.uv.push(296+j*6,187+k*19);
     else b.uv.push(u,v);
     b.rgb.push(lum,lum,lum);if(k&&j)quad(b,idx-3,2)
    }
   }
  }
 }
 function portal(g,x,z,span,rise,angle=0){
  const b=buffer();
  arch(b,{x,z},true,span,rise,angle);
  return bakedArt(g,b,'highcourt')
 }
 function wall(b,s,sign){
  const xf=place(s.x+sign*11.5,s.y,s.z-17,-sign*.5);
  function plane(a,c,d,f,l,t,r,bt,k){
   const i=b.v.length/3;
   for(const p of [a,c,d,f]){xf(b.v,...p);b.rgb.push(k,k,k)}
   b.uv.push(l,bt,r,bt,l,t,r,t);quad(b,i,2)
  }
  for(const z of [-3,3])plane([-9,-1,z],[9,-1,z],[-9,18,z],[9,18,z],698,766,1189,1195,.97);
  for(const x of [-9,9])plane([x,-1,-3],[x,-1,3],[x,18,-3],[x,18,3],701,767,820,1186,.74);
  plane([-9,18,-3],[9,18,-3],[-9,18,3],[9,18,3],699,1101,1185,1191,.94);
  for(let k=-7;k<=7;k+=2)solid(s.x+sign*(11.5+k*cos(.5)),s.z-17+k*sin(.5),3.14,18.5);
  for(let j=-2;j<=2;j++){
   const x=j*3.69;
   rotunda(b,[[0,1.38,764,704,745],[1.65,1.37,714,703,742],[1.78,1.54,702,701,739],[1.99,0,700,722,722]],4,2,
    (v,u,y,z)=>xf(v,x+u,y+17.87,z+1.6))
  }
 }
 function town(s){
  const g=group(scene),a=buffer(),b=buffer();s.houses=g;
  for(let j=0;j<6;j++){
   const angle=j*PI/3+.54;
   cottage(a,s.x+sin(angle)*16,s.z+cos(angle)*16,angle+PI,.76+((j+s.area.i)%3)*.12,s.area.i)
  }
  tower(b,s.x-6,s.z-16,16,1.94);arch(b,s);
  bakedArt(g,a,'starland');bakedArt(g,b,'highcourt')
 }
 function court(s){
  const king=s.type==='king',g=group(scene),b=buffer();s.houses=g;
  for(let j=0;j<(king?7:4);j++){
   const a=king?(j-3)*.46:(j-1.5)*.88;
   tower(b,s.x+sin(a)*22,s.z-cos(a)*22,king?60-Math.abs(j-3)*11:13+(j%2)*5,king?4.85:1.8,king&&j===3)
  }
  if(king){
   wall(b,s,-1);wall(b,s,1);
   ring(g,gold,s.x,s.y+44,s.z-24,20,.018)
  }
  bakedArt(g,b,'highcourt')
 }
 function queue(g,shape,...args){
  const profiles=g.userData.profiles??={cottage:buffer(),tower:buffer()};
  (shape==='cottage'?cottage:tower)(profiles[shape],...args)
 }
 function settle(g){
  const parts=g.userData.profiles;
  if(!parts)return;
  bakedArt(g,parts.cottage,'starland');bakedArt(g,parts.tower,'highcourt');
  delete g.userData.profiles
 }
 return {town,court,queue,settle,portal}
})();
