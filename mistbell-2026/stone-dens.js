'use strict';
const StoneDens=(()=>{
 const tau=Math.PI*2;
 const camps=Frontier.camps.filter(c=>c.kind!=='camp');
 // ── 外海三片新陆地上的石环兽巢：不挖地形（台原、赤谷、枯林本来就是平整台面），
 //    用一圈立石围出场地，南面留 4 米缺口当门，守主站在圆心。id 顺延成 stoneLord3/4/5。──
 const extras=[
  {name:'霜喙高台',x:-560,z:-210,ring:true,kind:'ring',role:'brute'},
  {name:'赤砂裂颚',x:720,z:410,ring:true,kind:'ring',role:'wolf'},
  {name:'枯枝守望',x:192,z:-448,ring:true,kind:'ring',role:'warden'}];
 const sites=[...camps,...extras],blocks=[];
 // Expand each static footprint once so a normal collision query reads just
 // one cell. Preserve insertion order for overlapping floors and ceilings.
 const grassRoofs=[];
 const cells=new Map(),empty=[],cell=x=>Math.floor(x/4);
 function registerBlock(o){
  blocks.push(o);
  for(let i=cell(o.x-o.a-1);i<=cell(o.x+o.a+1);i++)
   for(let j=cell(o.z-o.d-1);j<=cell(o.z+o.d+1);j++){
    const k=i*65536+j;
    if(!cells.has(k))cells.set(k,[]);
    cells.get(k).push(o);
   }
 }
 function candidates(x,z,r){
  return r>1?blocks:(cells.get(cell(x)*65536+cell(z))||empty);
 }
 const forms=[
  ['裂骨岩母','brute',236,0xffb14a],
  ['赤齿地君','burrow',198,0xff734b],
  ['霜松狼王','wolf',268,0x77ebff],
  ['霜喙独眼','brute',246,0x9be8ff],
  ['赤砂裂颚','wolf',214,0xffa060],
  ['枯枝守望','warden',198,0xa8d98a]];
 function level(x,z,h){
  for(const c of sites){
   if(c.ring)continue;                       // 石环兽巢不动地形，地面保持原样
   const u=Math.abs(x-c.x),s=c.z-z;
   const d=Math.max(u-15,Math.abs(s-18)-24);
   // The passage beyond the den descends into a broad, roofed cavern.
   if(s>=34 && s<=134 && u<=49){
    const plateau=c.kind==='wolves'?9:c.x>0?10:37;
    const blend=Math.max(0,Math.min(1,(s-34)/3,(134-s)/6,(49-u)/5));
    const approach=Math.min(1,Math.max(0,(s-34)/10));
    if(blend>=1)return plateau-8-4*approach;
    const original=d>=18?h:plateau+(h-plateau)*Math.pow(Math.max(0,d/18),2)*(3-2*Math.max(0,d/18))-8*Math.max(0,Math.min(1,(40-s)/4))*Math.max(0,Math.min(1,(14-u)/4));
    return original+(plateau-8-4*approach-original)*blend;
   }
   if(d>=18)continue;
   const a=Math.max(0,d/18),v=c.kind==='wolves'?9:c.x>0?10:37;
   const basin=Math.max(0,1-Math.abs(s-30)/11)*Math.max(0,1-u/10);
   const depth=3.5*basin+8*Math.max(0,Math.min(1,(s-4)/12,(40-s)/4));
   const width=s<16?4:10;
   return v+(h-v)*a*a*(3-2*a)-depth*Math.max(0,Math.min(1,(width+4-u)/4));
  }
  return h;
 }
 function build(W,c,parent){
  if(c.ring)return buildRing(W,c,parent);
  parent.userData.denShell=true;
  const shell=new THREE.Group(),room=new THREE.Group();
  shell.position.set(0,-8,-16);parent.add(shell);shell.add(room);
  let g=shell;
  const id=sites.indexOf(c),base=parent.position.y-8,glow=forms[id][3];
  // A view from outside must cross the south entrance at z = c.z - 19.
  // Pad the opening and retain a transition zone for the chase camera.
  const gate=new THREE.Box3(new THREE.Vector3(c.x-4,base-1,c.z-20),
   new THREE.Vector3(c.x+4,base+5.5,c.z-18));
  parent.userData.updateChamber=(eye,view)=>{
   const u=Math.abs(eye.x-c.x),s=c.z-eye.z,h=eye.y-base;
   room.visible=(s>=17&&s<=41&&u<12&&h<6.5)||
    (s<19&&view.intersectsBox(gate)&&u<5+(19-s)*1.1&&h<6+(19-s)*.52);
   maze.visible=(u<47 && s>=17 && s<134 && h<7.2)||room.visible;
   return room.visible;
  };
  const palette=[[0x564637,0x727578],[0x554039,0x686568],[0x47423e,0x66717b]][id];
  const stone=(x,y,z,a,b,d,round=false,tone=0)=>{
   W.part(g,round?'oval':'box',palette[tone],x,y,z,round?a:a*2,round?b:b*2,round?d:d*2);
   registerBlock({x:x+c.x,y:y+base,z:z+c.z-16,a,b,d,round});
  };
  // The same dimensions drive the visible shell and the collision queries.
  for(const sign of [-1,1]){
   stone(sign*10,2,-14,1,5,10);
   stone(sign*5.3,2.6,-4.7,3.4,3.5,1.12);
   for(let i=0;i<8;i++)stone(sign*(9.8+.65*Math.sin(i*1.8)),1.4,-4.8-i*2.55,1.8,3.7+.3*Math.sin(i),2.25,true,i%2);
   for(let i=0;i<3;i++)stone(sign*(3.5+2.33*i),2.1,-4.2,1.65,3.3+i*.45,1.85,true,i%2);
   for(let i=0;i<3;i++){
    const x=sign*5.65,z=-8-i*4.55;
    g=room;
    stone(x,.05,z,1.08,.72,1.1,true,1);
    for(let j=-1;j<=1;j++)W.part(g,'gem',glow,x+j*.33,1.05-.29*Math.abs(j),z,.23,.89,.28,0,0,-j*.32);
    g=shell;
   }
  }
  for(const side of [-1,1])stone(side*6.4,2,-23,3.6,5,1);
  for(let i=-3;i<=3;i++)if(Math.abs(i)>1)stone(i*2.85,1,-23,2,4.1,1.65,true,Math.abs(i)%2);
  // Walkable surface above the chamber and retaining stone along the descent.
  stone(0,6.48,-13.4,11.5,1.48,12.4);
  for(const sign of [-1,1]){
   stone(sign*9,3.439,2.5,5,4.539,5.5);
   for(let j=0;j<4;j++){
    const z=10-j*3,x=sign*3.15,y=W.ground(c.x+x,c.z+z-16)-base;
    W.part(g,'oval',palette[j%2],x,y+.14,z,.74,.7,.84);
    W.part(g,'gem',glow,x,y+.82,z,.19,.58,.19);
   }
  }
  stone(0,5.22,-4.44,3.6,1.26,1.13);
  for(let i=-2;i<=2;i++)stone(i*1.95,5.27,-4.25,1.72,1.29,1.81,true,Math.abs(i)%2);
  // ——— 兽巢改成真洞穴：土丘顶盖 + 草皮 + 只留朝南一个口，洞内压暗 ———
  const rim=8,mound=[0x6b5439,0x7d6647],turf=id===2?0x7d9464:0x8ba260;
  const soil=(x,y,z,a,b,d,color,round=false)=>{
   const inset=!round && Math.abs(y+b-rim)<1e-5 ? .024 : 0;
   W.part(g,round?'oval':'box',color,x,y-inset/2,z,round?a:a*2,round?b:b*2-inset,round?d:d*2);
   registerBlock({x:x+c.x,y:y+base,z:z+c.z-16,a,b,d,round});
  };
  const gyAt=z=>W.ground(c.x,c.z+z-16)-base;
  // 洞口的顶：沿坡道每 0.6 米一段，取前后较高地面 + 2.92 米净空，一直顶到丘顶（rim）
  for(let z=13.2;z>=-4.2;z-=.6){
   const gy=Math.max(gyAt(z-.7),gyAt(z),gyAt(z+.7)),ceil=gy+2.92;
   if(ceil<rim-.3)soil(0,(ceil+rim)/2,z,3.3,(rim-ceil)/2,.34,mound[0]);
  }
  // 凹坑两侧的肩坡：从 |x|=3.2 到 13.6 全部填到丘顶高度，把坑壁盖住（分五段，底面对齐各段最低地面）
  for(const s of [-1,1])for(const [z0,z1] of [[12.6,5.4],[5.4,-1.8],[-1.8,-9],[-9,-16.4],[-16.4,-24.2]]){
   const zm=(z0+z1)/2;
   const lo=Math.min(gyAt(z0),gyAt(zm),gyAt(z1),rim-.6)-.5;
   const inner=z0<=-1.8?7:3.2;
   soil(s*(13.6+inner)/2,(lo+rim)/2,zm,(13.6-inner)/2,(rim-lo)/2,(z0-z1)/2,mound[Math.abs(Math.round(zm))%2]);
  }
  // 北侧与后墙外沿塞土，别让洞顶浮起来
  {
   const gy=Math.min(gyAt(-24.6),gyAt(-25.2))-.5;
   for(const side of [-1,1])soil(side*5.9,(gy+rim)/2,-24.6,3.3,(rim-gy)/2,.9,mound[0]);
  }
  // Each occupied bay belongs to a chamber or a connecting gallery.
  // Neighbouring bays share an open threshold; only their outer edges get walls.
  const plan=[
   ".....o.....",
   "....ooo....",
   ".ooo.ooooo.",
   ".ooo.o.ooo.",
   "..oooo..o..",
   "..o..oooo..",
   ".ooooo..o..",
   ".ooo.ooooo.",
   "...o.ooooo.",
   "...ooooooo.",
   ".....ooo..."
  ];
  const open=(col,row)=>plan[row]?.[col]==='o';
  const maze=new THREE.Group();shell.add(maze);g=maze;
  for(let row=0;row<plan.length;row++)for(let col=0;col<11;col++){
   if(!open(col,row))continue;
   const x=(col-5)*8,z=-29-row*8;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
    if(open(col+dx,row+dz)||(row===0&&dz===-1))continue;
    stone(x+4*dx,0,z-4*dz,dx?.65:4,6,dz?.65:4,false,(row+col)%2);
    if((col+row)%3===0)stone(x+3.7*dx,1,z-3.7*dz,dx?.9:2,4,dz?.9:2,true,1);
   }
  }
  // Brace the storehouse and hang meat in rows with room to walk between racks.
  for(const x of [-25,-16]){
   for(const offset of [-2.8,2.8])stone(x+offset,-1.9,-52,.2,2.1,.2);
   W.part(g,'box',0x66452c,x,.15,-52,6,.32,.38);
   for(let k=-2;k<=2;k++){
    W.part(g,'cyl',0x92734b,x+k,-.24,-52,.055,.7,.055);
    W.part(g,'oval',k%2?0x8b4237:0x733529,x+k,-1.04,-52,.43,.68,.35);
   }
  }
  for(const x of [9,17,25])for(const z of [-48,-54])
   W.part(g,'oval',0xa38c61,x,-3.85,z,1.8,.34,1.22);

  // Continuous solid overburden with a visible underside and walkable surface.
  // A low stone circle marks the champion's home even during cooldown.
  const altarY=gyAt(-101)+.06;
  for(let i=0;i<12;i++){
   const angle=i*tau/12;
   W.part(g,'box',i%3===0?glow:0x80827c,8+2.2*Math.cos(angle),altarY,-101+2.2*Math.sin(angle),.32,.12,.72,0,-angle,0);
  }
  registerBlock({x:c.x,y:base+6,z:c.z-85,a:44.7,b:1,d:44.7});
  // Emit only the ceiling face seen from each accessible bay.
  const ceilingVertices=[];
  for(let row=0;row<plan.length;row++)for(let col=0;col<11;col++){
   if(!open(col,row))continue;
   const x=(col-5)*8,z=-29-row*8;
   ceilingVertices.push(x-4,5,z-4,x+4,5,z-4,x-4,5,z+4,x+4,5,z-4,x+4,5,z+4,x-4,5,z+4);
  }
  const ceilingGeo=new THREE.BufferGeometry();
  ceilingGeo.setAttribute('position',new THREE.Float32BufferAttribute(ceilingVertices,3));
  ceilingGeo.computeVertexNormals();
  const ceiling=new THREE.Mesh(ceilingGeo,new THREE.MeshStandardMaterial({color:0x595856,roughness:1}));

  // A continuous hillside bridges the cut in the height field. Keep the
  // textured mesh independent from the colour-only static mesh batch.
  const columns=42,rows=47,step=4,left=-84,front=27;
  const heights=[],vertices=[],uv=[],indices=[];
  for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){
   const x=left+i*step,z=front-j*step;
   const taper=Math.max(0,Math.min(1,i/9,(columns-i)/9,j/2,(rows-j)/9));
   const blend=taper*taper*(3-2*taper);
   const terrain=W.ground(c.x+x,c.z-16+z)-base;
   // Reconstruct the hillside sampled before the den excavation.
   const natural=(W.naturalGround?.(c.x+x,c.z-16+z)??terrain+base)-base;
   const minimum=8.45+.24*Math.sin(x*.051+z*.032);
   const difference=natural-minimum;
   const crest=(natural+minimum+Math.sqrt(difference*difference+1.44))/2;
   // Keep the descending entrance open; blend the banks into the roof behind its arch.
   const height=terrain-.1+(crest-terrain+.1)*blend;
   heights.push(height);vertices.push(x,height,z);uv.push(x/6,z/6);
   const entrance=z>7 && Math.abs(x+step/2)<4;
   if(i<columns&&j<rows&&!entrance){
    const k=j*(columns+1)+i;
    indices.push(k,k+1,k+columns+1,k+1,k+columns+2,k+columns+1);
   }
  }
  const grassGeo=new THREE.BufferGeometry();
  grassGeo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  grassGeo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  grassGeo.setIndex(indices);grassGeo.computeVertexNormals();
  const groundMaterial=W.meadowMaterial?.();
  const hillside=new THREE.Mesh(grassGeo,groundMaterial||new THREE.MeshStandardMaterial({
   map:W.groundTex?.('grass')||null,color:0x9cab74,roughness:1
  }));
  if(groundMaterial){
   grassGeo.translate(c.x,base,c.z-16);
   hillside.position.set(-c.x,-base,16-c.z);
   const colors=[],green=new THREE.Color(0x88a667),heath=new THREE.Color(0xb0aa76);
   const points=grassGeo.attributes.position;
   for(let i=0;i<points.count;i++){
    const shade=green.clone().lerp(heath,.47+.33*Math.sin(points.getX(i)*.042+points.getZ(i)*.034));
    colors.push(shade.r,shade.g,shade.b);
   }
   grassGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
   grassGeo.setAttribute('surface',new THREE.Float32BufferAttribute(new Float32Array(points.count).fill(1),1));
  }
  hillside.receiveShadow=true;shell.add(new THREE.Group().add(hillside));
  grassRoofs.push({c,height(x,z){
   const u=(x-c.x-left)/step,v=(front-(z-c.z+16))/step;
   if(u<0||u>=columns||v<0||v>=rows||(front-v*step>7&&Math.abs(x-c.x)<4))return -Infinity;
   const i=Math.floor(u),j=Math.floor(v),f=u-i,t=v-j,k=j*(columns+1)+i;
   const [a,b,d,e]=[heights[k],heights[k+1],heights[k+columns+1],heights[k+columns+2]];
   return base+(f+t<=1?a+(b-a)*f+(d-a)*t:e+(d-e)*(1-f)+(b-e)*(1-t));
  }});
  W.batchJoint(maze);maze.add(ceiling);g=shell;
  W.batchJoint(shell);
  g=room;
  // 洞内压暗：内衬顶、内衬壁、后墙、土地面（只做视觉，不参与碰撞）
  // The carved terrain is the floor. Faceted ceiling ribs follow the outer walls.
  for(const side of [-1,1]){
   for(let i=0;i<8;i++){
    const z=-5-i*2.25, x=side*(7.3+.45*Math.sin(i+id));
    const drop=.65+.55*(1+Math.sin(2*i+id));
    W.part(g,'oval',palette[i%2],x,5,z,1.95,drop,1.7);
    if(i%3===1)W.part(g,'gem',glow,x,4.9-drop,z,.24,.46,.3);
   }
  }
  for(const s of [-1,1]){
   for(const [zx,hh] of [[-9.4,2.4],[-14.6,1.7]]){
    W.part(g,'cyl',0x4b3c2c,s*4.9,gyAt(zx)+hh/2,zx,.46,hh,.46);
    W.part(g,'box',0x59462f,s*4.9,gyAt(zx)+hh+.16,zx,1.1,.26,1.1,0,.42*s,0);
   }
   W.part(g,'gem',glow,s*5.9,gyAt(-8.2)+2.02,-8.2,.2,.56,.2);   // 壁火
   W.part(g,'gem',glow,s*5.9,gyAt(-15.4)+1.78,-15.4,.18,.48,.18);
   for(let k=0;k<6;k++)W.part(g,'oval',k%2?0x3b2d21:0x463626,s*(5.5+k*.9),gyAt(-6.5-k*1.6)+.12,-6.5-k*1.6,.55,.22,.45);
  }
  W.batchJoint(g);
  const crest=W.part(shell,'gem',glow,0,5,-2.42,.34,.67,.26);
  crest.rotation.y=.42;
 }
 // 石环兽巢：一圈立石围场地，南面留门，圆心放守主；不挖地形、不动高度场
 function buildRing(W,c,parent){
  const g=new THREE.Group();parent.add(g);
  const gy=W.ground(c.x,c.z),id=sites.indexOf(c),glow=forms[id][3];
  const tones=[0x6f6b62,0x7b756a,0x5e5b55,0x857e72,0x666055];
  function pillar(px,pz,half,height,tone){
   const y=gy+height/2-1.4,t=tones[tone%tones.length];
   W.part(g,'box',t,px,y,pz,half*2,height,half*2);
   registerBlock({x:px,y:y,z:pz,a:half+.12,b:height/2,d:half+.12});   // 石类碰撞 = 外观半宽 +0.12，贴边不切进网格
   W.part(g,'box',new THREE.Color(t).multiplyScalar(1.16).getHex(),px,gy+height-1.58,pz,half*2.24,.3,half*2.24);  // 压顶石
   W.part(g,'box',0x9d9689,px,gy+height-1.30,pz,half*2.08,.14,half*2.08);
   W.part(g,'oval',0x514b3f,px,gy+.12,pz,half*1.5,.3,half*1.5);                                            // 柱脚碎石与苔
  }
  const R=9.4,gate=Math.PI/2;                 // 门朝 +z（南），宽约 4 米
  for(let i=0;i<14;i++){
   const a=i*tau/14,da=Math.abs(Math.atan2(Math.sin(a-gate),Math.cos(a-gate)));
   if(da<.42)continue;
   const px=c.x+Math.cos(a)*R,pz=c.z+Math.sin(a)*R;
   pillar(px,pz,.95,[4.6,5.8,5.2][i%3],i);
   if(i%4===1)W.part(g,'gem',glow,px-Math.cos(a)*1.05,gy+2.2,pz-Math.sin(a)*1.05,.2,.7,.2);
  }
  for(const s of [-1,1]){                      // 门柱，比其它柱高一点
   const a=gate+s*.42,px=c.x+Math.cos(a)*R,pz=c.z+Math.sin(a)*R;
   pillar(px,pz,1.05,6.4,1);
   W.part(g,'gem',glow,px-Math.cos(a)*1.15,gy+3.4,pz-Math.sin(a)*1.15,.26,.9,.26);
  }
  // 门楣：跨在两根门柱顶上，玩家从下面穿过去（只登记横梁，不挡路）
  {
   const z0=c.z+R,spanY=gy+5.16;
   W.part(g,'box',0x7b756a,c.x,spanY,z0,4.9,.52,1.9);
   W.part(g,'box',0x8b8478,c.x,spanY+.34,z0,5.16,.16,2.04);
   W.part(g,'box',new THREE.Color(glow).multiplyScalar(.75).getHex(),c.x,spanY-.30,z0,1.05,.24,.30); // 门心符石
   registerBlock({x:c.x,y:spanY,z:z0,a:2.45,b:.26,d:.95,round:false});
  }
  // 门口三级石阶 + 门外的踏石小路（纯视觉，不登记碰撞，免得挡脚）
  for(let k=0;k<3;k++){
   const r=R+.55+k*.9,h=.14-k*.04,col=[0x5b554c,0x554f47,0x4e4841][k];
   W.part(g,'box',col,c.x,gy+h/2,c.z+r,3.2-k*.2,h,1.0);
  }
  for(let k=0;k<8;k++){
   const z=c.z+R+3.2+k*1.35,sx=.5*(k%2?1:-1);
   W.part(g,'box',k%2?0x565047:0x4e483f,c.x+sx*.2,gy+.05,z,1.15,.10,.95,0,(k*.37)%1.2,0);
  }
  for(const s of [-1,1]){                      // 门内一对石灯，用守主同色宝石当火
   const a=gate+s*.60,px=c.x+Math.cos(a)*6.3,pz=c.z+Math.sin(a)*6.3;
   W.part(g,'cyl',0x4a443c,px,gy+.52,pz,.42,1.04,.42);
   W.part(g,'cyl',0x6b655b,px,gy+1.06,pz,.52,.16,.52);
   W.part(g,'gem',glow,px,gy+1.52,pz,.26,.62,.26);
  }
  // 场地：夯土圆盘 + 外圈碎石 + 圆心石冠（纯视觉，都不登记碰撞，免得挡脚）
  for(let i=0;i<18;i++){
   const a=i*tau/18,r=R*(1.06+.09*((i*7)%5)),px=c.x+Math.cos(a)*r,pz=c.z+Math.sin(a)*r;
   W.part(g,'oval',0x57503f,px,gy+.1,pz,.55,.28,.45,0,0,a);
  }
  for(const s of [-1,1])W.part(g,'cyl',0x4a443c,c.x+s*4.6,gy+.55,c.z-3.2,.6,1.1,.6);
  W.part(g,'gem',glow,c.x,gy+1.05,c.z,.42,.95,.34);
  W.batchJoint(g,true);
  // 地面圆盘单独建：走哑光材质（不并批次），否则 armourMaterial 的金属高光会把夯土洗成水泥白
  const soilMat=new THREE.MeshStandardMaterial({color:0x4b4331,roughness:1,metalness:0});
  const soilGeo=new THREE.CylinderGeometry(1,1,1,30);
  for(const [r,col] of [[R*.94,0x4b4331],[R*.60,0x554a37]]){
   const m=new THREE.Mesh(soilGeo, r===R*.94?soilMat:new THREE.MeshStandardMaterial({color:col,roughness:1,metalness:0}));
   m.position.set(c.x,gy+.03,c.z);m.scale.set(r,.05,r);g.add(m);
  }
 }
 function buildExtras(W,parent){for(const c of extras)buildRing(W,c,parent)}
 function span(o,x,z,r){
  const u=Math.max(0,Math.abs(x-o.x)-r),v=Math.max(0,Math.abs(z-o.z)-r);
  if(u>o.a||v>o.d)return -1;
  if(!o.round)return o.b;
  const s=1-(u/o.a)**2-(v/o.d)**2;
  return s<=0?-1:o.b*Math.sqrt(s);
 }
 function nearby(x,z){return sites.some(c=>c.ring?Math.hypot(x-c.x,z-c.z)<15:(Math.abs(x-c.x)<47&&z<c.z+3&&z>c.z-131))}
 function blocked(x,z,y,r=.45,h=2.54){
  if(!nearby(x,z))return false;
  for(const o of candidates(x,z,r)){
   const b=span(o,x,z,r);
   if(b>=0&&y<o.y+b-.001&&y+h>o.y-b+.001)return true;
  }
  return false;
 }
 function floor(p,old,y){
  y=ForestLife.floor(p,old,y);
  for(const roof of grassRoofs){const h=roof.height(p.x,p.z);if(old>=h-.7)y=Math.max(y,h)}
  if(!nearby(p.x,p.z))return y;
  for(const o of candidates(p.x,p.z,.45)){
   const b=span(o,p.x,p.z,.45);
   if(b<0)continue;
   if(old>=o.y+b-.08)y=Math.max(y,o.y+b);
   if(old+2.54<=o.y-b+.001&&p.y+2.54>o.y-b){
    p.y=o.y-b-2.54;p.vy=0;
   }
  }
  return y;
 }
 function encounter({foes,P,note,ring,state,persist,chime}){
  const groups=sites.map((c,i)=>{
   const boss=foes.find(f=>f.id==='stoneLord'+i);
   const pack=foes.filter(f=>f.id.startsWith('frostPack')&&i===2);
   return {c,boss,pack,stage:0,done:!boss.alive};
  });
  const bar=document.createElement('div');
  bar.style.cssText='position:fixed;left:50%;top:14%;transform:translateX(-50%);width:min(48vw,460px);text-align:center;color:#fff2c9;font:bold 16px sans-serif;text-shadow:0 2px 4px #000;pointer-events:none;z-index:2;padding:7px;background:#101921cf;border-bottom:2px solid #d2be8b';
  bar.hidden=true;document.getElementById('hud').appendChild(bar);
  return ()=>{
   bar.hidden=true;
   for(const g of groups){
    const {boss:b,c,pack}=g;
    if(!c.ring && Math.abs(P.x-c.x+20)<8 && Math.abs(P.z-c.z+68)<2.4 && Math.abs(P.y-(c.kind==='wolves'?9:c.x>0?10:37)+12)<4){
     const stores=state.denStores||(state.denStores={});
     if(!stores[c.name] && state.bag?.items){
      stores[c.name]=true;state.bag.items.meat=(state.bag.items.meat||0)+10;
      persist();note('储肉室 · 获得 10 份肉',2);
     }
    }
    if(g.done){
     if(c.ring)continue;
     const timers=state.denRespawns||(state.denRespawns={});
     if(timers[b.id]===undefined)timers[b.id]=0;
     const remaining=Math.ceil((timers[b.id]-Date.now())/1000);
     if(remaining>0){
      if(inRoom(b,P)){bar.hidden=false;bar.style.background='#263337';bar.textContent=b.spec.name+' · 重生还需 '+remaining+' 秒'}
      continue;
     }
     Object.assign(b,{x:b.ox,z:b.oz,hp:b.max,alive:true,alert:false,phase:'idle',time:1,turn:0,stroke:null,echoStrike:false});
     b.m.position.set(b.x,b.y,b.z);b.m.visible=b.sh.visible=true;b.warn.visible=false;
     state.defeated=state.defeated.filter(id=>id!==b.id);delete timers[b.id];
     g.done=false;g.stage=0;persist();
    }
    if(!b.alive){
     g.done=true;if(!c.ring)(state.denRespawns||(state.denRespawns={}))[b.id]=Date.now()+150000;state.coins+=48;persist();chime();note(b.spec.name+' 已败 · 洞藏奖励 48 铜铢',3);continue;
    }
    const inside=inRoom(b,P);
    if(!inside)continue;
    if(!g.stage){
     g.stage=1;b.alert=true;note(b.spec.name+' 苏醒了',1.8);
    }
    if(pack.length&&g.stage<=2&&b.hp/b.max<=(g.stage===1?.7:.34)){
     const n=g.stage++;
     for(const f of pack.slice(2*n-2,2*n)){
      f.sleeping=false;f.alert=true;ring(f.x,f.y,f.z,0x9deaff,2);
     }
     note(n===1?'狼啸 · 两只霜牙卫加入战斗':'狼啸 · 两只迅影狼加入战斗',2);
    }
    bar.hidden=false;
    bar.textContent=b.spec.name+'　'+Math.ceil(b.hp)+' / '+b.max;
    bar.style.background='linear-gradient(90deg,#87402cee '+100*b.hp/b.max+'%,#101921df 0%)';
   }
  };
 }
 function patrol(f,t,dt,move){
  const leader=f.id.startsWith('stoneLord'),i=Number(f.id.slice(-1));
  const wolf=f.role==='wolf',burrow=f.role==='burrow',ring=leader&&sites[i].ring;
  const period=wolf?36:burrow?48:60,u=(t/period+i*.173)%1;
  let x=f.ox,z=f.oz,look=0;
  f.snack=f.rest=false;
  if(!leader)f.routine='归队';
  else if(u<.48){
   const a=tau*u/.48,r=ring?4.2:wolf?2.8:2;
   x+=r*Math.sin(a);z+=(ring?3:1.6)*(1-Math.cos(a));
   f.routine=wolf?'巡嗅领地':burrow?'探查地面':'巡守';
  }else if(u<.72){
   z+=ring?3:2;
   look=Math.sin(t*(wolf?1.8:.9))*.85;
   f.routine=ring?'巡视石门':'守望洞口';
  }else{
   z-=1;
   f.routine='回巢';
  }
  const dx=x-f.x,dz=z-f.z,d=Math.hypot(dx,dz);
  const heading=d>.28?Math.atan2(dx,dz):look;
  const delta=heading-f.dir,turn=dt*(wolf?5:2.8);
  f.dir+=Math.max(-turn,Math.min(turn,Math.atan2(Math.sin(delta),Math.cos(delta))));
  if(d>.28){
   const v=Math.min(wolf?2.6:1.55,d*2)/d;
   move(f,dx*v,dz*v,dt);
  }else if(leader&&u>=.72){
   f.rest=true;f.routine='伏卧休息';
  }
 }
 function setup(f,W){
  const leader=f.id.startsWith('stoneLord'),i=Number(f.id.slice(-1));
  const swift=!leader&&i>=2;
  f.cave=true;f.sleeping=!leader&&!f.id.startsWith('denScout');
  const color=leader?forms[i][3]:swift?0xbd8bff:0x7acafa;
  f.spec={...f.spec,name:f.id.startsWith('denScout')?'侧厅哨狼':leader?forms[i][0]:swift?'迅影狼':'霜牙卫',damage:leader?22:swift?10:14,speed:leader?f.role==='wolf'?6.6:4.5:swift?9.4:5.5};
  f.denChampion=leader&&!sites[i].ring;
  f.max=f.hp=leader?Math.round(forms[i][2]*(f.denChampion?4:1)):swift?33:53;
  f.m.scale.setScalar(leader?1.56:swift?.92:1.2);
  const {head,body}=f.m.userData;
  for(let j=-2;j<=2;j++)W.part(head,'gem',color,j*.125,.44-.03*Math.abs(j),.29,.092,(leader?.44:.2)-.05*Math.abs(j),.112,-.31,0,-j*.29);
  if(leader)for(let j=0;j<9;j++){
   const a=j*Math.PI/4;
   W.part(body,'gem',j%2?color:0xdad9c7,.55*Math.cos(a),.56*Math.sin(a),.39,.13,.17,.43,-.49*Math.sin(a),.53*Math.cos(a),a);
  }
 }
 function spawn(list){
  sites.forEach((c,i)=>list.push(['stoneLord'+i,c.ring?c.x:c.x+8,c.ring?c.z:c.z-117,7,forms[i][1]]));
  const camp=sites[0];
  for(const [i,dx] of [18,24].entries())list.push(['denScout'+i,camp.x+dx,camp.z-67,7,'wolf']);
  const c=Frontier.wolfGrove;
  for(let i=0;i<4;i++)list.push(['frostPack'+i,c.x+8+(i%2?4:-4),c.z-(i<2?115:120),7,'wolf']);
 }
 function inRoom(f,p){
  if(f.id?.startsWith("denScout"))return Math.hypot(p.x-f.ox,p.z-f.oz)<13&&Math.abs(p.y-f.y)<4;
  const c=sites.find(q=>q.ring?Math.hypot(q.x-f.ox,q.z-f.oz)<10:(Math.abs(q.x+8-f.ox)<8&&Math.abs(q.z-117-f.oz)<10));
  if(!c)return false;
  if(c.ring)return Math.hypot(p.x-c.x,p.z-c.z)<9.6&&Math.abs(p.y-f.y)<8;
  return Math.abs(p.x-c.x-8)<11.5&&p.z<c.z-103&&p.z>c.z-128&&Math.abs(p.y-f.y)<4;
 }
 function caveFloor(x,z){
  return camps.some(c=>{const depth=c.z-z,width=Math.abs(x-c.x);
   return depth>=12&&depth<=131&&width<=(depth<39?11:45);
  });
 }
 function surfaceHeight(x,z,ground){return Math.max(ground,...grassRoofs.map(roof=>roof.height(x,z)))}
 return {level,build,caveFloor,surfaceHeight,buildRing,buildExtras,blocked,floor,spawn,setup,encounter,nearby,inRoom,sites,extras,patrol};
})();
