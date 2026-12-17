'use strict';
const Wilds = (() => {
 const T=THREE;
 function plantLand(scene,W){
  let seed=7019;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const shapes={trunk:new T.CylinderGeometry(.65,1,1,12),crown:new T.IcosahedronGeometry(1,2),rock:new T.DodecahedronGeometry(1,1),blade:new T.ConeGeometry(1,1,3),stone:new T.BoxGeometry(1,1,1)};
  // Bake branch forks into each trunk instance so felling removes them together.
  const trunk=shapes.trunk.toNonIndexed(),woodPos=Array.from(trunk.attributes.position.array);
  function fork(a,b,r,s){
   const axis=b.clone().sub(a);axis.y*=18;axis.normalize();
   const u=new T.Vector3(-axis.z,0,axis.x).normalize(),v=new T.Vector3().crossVectors(axis,u);v.y/=18;
   const p=(o,w,i)=>o.clone().addScaledVector(u,w*Math.cos(i*Math.PI/2)).addScaledVector(v,w*Math.sin(i*Math.PI/2)).toArray();
   for(let i=0;i<4;i++)woodPos.push(...p(a,r,i),...p(a,r,i+1),...p(b,s,i),...p(b,s,i),...p(a,r,i+1),...p(b,s,i+1));
  }
  for(let i=0;i<3;i++){
   const angle=i*2.35,point=(a,r,h)=>new T.Vector3(Math.cos(a)*r,h,Math.sin(a)*r);
   const elbow=point(angle,1.95,.17+i*.085);
   fork(point(angle,0,.04+i*.075),elbow,.19,.095);
   for(const side of [-1,1])fork(elbow,point(angle+side*.4,3.65,.32+i*.09),.105,.024);
  }
  shapes.trunk=new T.BufferGeometry();
  shapes.trunk.setAttribute('position',new T.Float32BufferAttribute(woodPos,3));shapes.trunk.computeVertexNormals();
  const batches=Object.fromEntries(Object.keys(shapes).map(k=>[k,[]]));
  const shadeRows=[],forestMeshes={};
  const add=(k,c,x,y,z,sx,sy,sz,angle=0,tilt=0)=>batches[k].push([c,x,y,z,sx,sy,sz,angle,tilt]);
  for(let i=0;i<16900;i++){
   const x=(random()-.5)*678,z=(random()-.5)*540,y=W.ground(x,z);if(y<-.5)continue;
   const region=W.nearest(x,z),courtyard=W.inside(region,x,z)<.96;
   if(courtyard&&Math.hypot(x-region.x,z-region.z)<18)continue;
   const grove=Math.sin(x*.060+Math.sin(z*.04))+.7*Math.cos(z*.09-x*.02);
   if(i<1050&&!courtyard&&grove>.03){
    const h=2.5+random()*3.8,a=random()*6.28,birch=x<-60;
    add('trunk',birch?0xc6bd9d:0x695346,x,y+h*.48,z,.23,h,.23,-a,.035);
    shadeRows.push([x,y,z,h,batches.crown.length]);
    for(let k=0;k<4;k++){const theta=k*2.35+a,r=k===3?0:h*.19;
     const c=z< -70?[0x53786c,0x759281,0x6b8d71,0x829a78]:x>82?[0xa78953,0xc5a05c,0x979455,0xbca563]:[0x557c60,0x769558,0x6a9060,0x8ca365];
     add('crown',c[k],x+Math.cos(theta)*r,y+h*(.78+.115*k),z+Math.sin(theta)*r,h*.35,h*.245,h*.36,theta,.12);
    }
   }else if(i<1420&&!courtyard){
    const r=.45+random()*1.65;add('rock',0x91918a,x,y+.22*r,z,r,r*.74,r*1.25,random()*6,random()*.32);if(r>.62)W.solid(x,z,y-.6,y+r*.62,r*.82,r*.95,0,true);
    if(StoneDens.nearby(x,z))batches.rock.pop();else ForestLife.rock(...batches.rock.at(-1).slice(1));
   }else if(grove>-.65){
    const col=grove>.6?0xa3ac71:0x79a16a;
    if(StoneDens.caveFloor(x,z))continue;
    for(let k=0;k<3;k++)add('blade',col,x+k*.15,y+.18,z+(k%2)*.18,.065,.42+random()*.22,.09,k*2,.17+k*.09);
    if(i%11===0)add('crown',i%3?0xe5d19b:0xbb9ac3,x,y+.42,z,.10,.07,.098);
   }
  }
  for(const [n,p] of FieldGuide.temples.entries()){
   const y=W.ground(p.x,p.z);
   for(let i=0;i<12;i++){
    const a=i*Math.PI/6;if(i===3||i===9)continue;
    const x=p.x+Math.sin(a)*13,z=p.z+Math.cos(a)*13,h=3.5+(i%3)*1.35;
    ForestLife.post(x,y,z,h,a);
    add('stone',0x9eaa94,x,y+h/2,z,1.26,h,1.25,a,.025*Math.sin(i));W.solid(x,z,y-.8,y+h,1.0,1.0,a);
    add('stone',p.color,x,y+h-.55,z,1.43,.26,1.42,a);
    add('stone',0xc4bc9f,x,y+.22,z,1.79,.44,1.76,a);
    if(i%2===0)add('rock',p.color,x,y+h+.45,z,.44,.65,.44,a);
   }
   for(let j=0;j<3;j++)add('stone',j%2?p.color:0xc0b398,p.x,y+.03+j*.016,p.z,5.2-j*.8,.07,5.2-j*.8,n*.35);
  }
  const obj=new T.Object3D,color=new T.Color;
  for(const [type,rows] of Object.entries(batches)){
   const material=new T.MeshStandardMaterial({roughness:.93,flatShading:type==='rock'});
   const mesh=new T.InstancedMesh(shapes[type],material,rows.length);forestMeshes[type]=mesh;
   for(let i=0;i<rows.length;i++){const [c,x,y,z,sx,sy,sz,angle,tilt]=rows[i];obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);obj.rotation.set(tilt,angle,tilt*.35);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,color.set(c))}
   forestMeshes[type]=FrameBudget.grass(scene,mesh,type);
  }
  // 低配模式用：每棵树脚下一块贴地软阴影，代替实时阴影贴图
  const c2=document.createElement('canvas');c2.width=c2.height=96;
  const a2=c2.getContext('2d'),gr=a2.createRadialGradient(48,48,4,48,48,46);
  gr.addColorStop(0,'rgba(16,30,34,.74)');gr.addColorStop(.55,'rgba(16,30,34,.38)');gr.addColorStop(1,'rgba(18,34,38,0)');
  a2.fillStyle=gr;a2.fillRect(0,0,96,96);
  const soft=new T.CanvasTexture(c2);soft.colorSpace=T.SRGBColorSpace;
  const blobGeo=new T.PlaneGeometry(1,1);blobGeo.rotateX(-Math.PI/2);
  const blobs=new T.InstancedMesh(blobGeo,new T.MeshBasicMaterial({map:soft,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),shadeRows.length);
  shadeRows.forEach(([x,y,z,h],i)=>{obj.position.set(x,y+.07,z);obj.scale.set(h*1.32,1,h*1.32);obj.rotation.set(0,(i%17)*.37,0);obj.updateMatrix();blobs.setMatrixAt(i,obj.matrix)});
  blobs.visible=false;blobs.renderOrder=1;scene.add(blobs);
  shadeRows.forEach(([x,y,z,h,k],i)=>ForestLife.register([forestMeshes.trunk[i],...[0,1,2,3].map(j=>forestMeshes.crown[k+j]),[blobs,i]]));
  return {blobs};
 }
 function wind(scene,W){
  const permanent=W.vents.map(([x,z])=>({x,z,y:W.ground(x,z)}));let burst=null;
  const height=26,radius=2.3;
  const per=56,obj=new T.Object3D(),geo=new T.OctahedronGeometry(1),mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial({color:0xe1d3a6,transparent:true,opacity:.77,depthWrite:false}),per*(permanent.length+1));
  mesh.frustumCulled=false;scene.add(mesh);
  const update=(time)=>{
   const cols=burst&&time-burst.born<3.2?[...permanent,burst]:permanent;mesh.count=cols.length*per;
   cols.forEach((v,i)=>{for(let n=0;n<per;n++){const p=(n*.618+time*(.26+n%4*.025))%1,h=p*height,a=n*2.4+p*5.5+time*.95;
    const r=.41+1.52*p+.43*Math.sin(n*5);obj.position.set(v.x+r*Math.cos(a)+p*p*.58,v.y+h+.12,v.z+r*Math.sin(a));
    obj.rotation.set(a*.55,a,-.32+Math.sin(a)*.65);const s=Math.min(1,p*12,(1-p)*8);
    obj.scale.set(.045*s,(n%3?.13:.27)*s,.045*s);obj.updateMatrix();mesh.setMatrixAt(i*per+n,obj.matrix)}});
   mesh.instanceMatrix.needsUpdate=true;
  };
  function sample(x,y,z,time){
   let lift=0;
   function check(v){
    const h=y-v.y;
    if(h<0||h>=height||Math.hypot(x-v.x,z-v.z)>=radius)return;
    lift=Math.max(lift,Math.min(1,(height-h)/3));
   }
   for(const v of permanent)check(v);
   if(burst&&time-burst.born<3.2)check(burst);
   return lift;
  }
  return {update,sample,burst:(x,y,z,time)=>{burst={x,y,z,born:time}}};
 }
 // 玩家挥砍信号：竖直下劈时手臂旋转到 -1.6 左右，第一/第三人称都读得到，顺带给缚根触手当命中探针
 const blade={on:false,form:'sword',time:0,chops:0,chopAt:-9,arm:null,hx:0,hy:0,hz:0};
 // A short-lived ribbon follows the animated weapon instead of marking a circle on the ground.
 function bladeTrail(scene){
  const count=9,points=new Float32Array(count*6),alpha=new Float32Array(count*2),indices=[];
  for(let i=0;i<count-1;i++){const j=i*2;indices.push(j,j+1,j+2,j+1,j+3,j+2)}
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(points,3));geo.setAttribute('fade',new T.BufferAttribute(alpha,1));geo.setIndex(indices);
  const mat=new T.ShaderMaterial({side:T.DoubleSide,transparent:true,depthWrite:false,
   vertexShader:'attribute float fade;varying float vFade;void main(){vFade=fade;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying float vFade;void main(){gl_FragColor=vec4(.99,.91,.66,vFade*.58);}'});
  const mesh=new T.Mesh(geo,mat),samples=[];mesh.frustumCulled=false;scene.add(mesh);
  return (hand,form,active,time)=>{
   blade.on=!!active;blade.form=form;blade.time=time;
   hand.updateWorldMatrix(true,false);
   if(!blade.arm)blade.arm=hand.parent||null;
   const e=hand.matrixWorld.elements;blade.hx=e[12];blade.hy=e[13];blade.hz=e[14];
   // -1.62 起步的竖直下劈才过这条线；举盾(-.52)、蓄力(-1.02)、横划(-.45)都到不了
   if(blade.arm&&blade.arm.rotation.x<-1.15&&time-blade.chopAt>.42){blade.chopAt=time;blade.chops++}
   if(typeof Beasts!=='undefined'&&Beasts.watch)Beasts.watch(blade);
   while(samples.length&&time-samples[0].t>.115)samples.shift();
   if(active&&form!=='bow'){
    const tip=form==='claw'?1.5:form==='spear'?2.96:form==='royal'?2.42:['axe','club','hammer'].includes(form)?1.27:1.96;
    hand.updateWorldMatrix(true,false);
    samples.push({t:time,base:new T.Vector3(0,0,tip*.54).applyMatrix4(hand.matrixWorld),tip:new T.Vector3(0,0,tip).applyMatrix4(hand.matrixWorld)});
    if(samples.length>count)samples.shift();
   }
   mesh.visible=samples.length>1;if(!mesh.visible)return;
   for(let i=0;i<samples.length;i++){const s=samples[i];s.base.toArray(points,i*6);s.tip.toArray(points,i*6+3);
    const opacity=Math.max(0,1-(time-s.t)/.115);alpha[i*2]=opacity*.16;alpha[i*2+1]=opacity}
   geo.attributes.position.needsUpdate=true;geo.attributes.fade.needsUpdate=true;geo.setDrawRange(0,6*(samples.length-1));
  };
 }
 // 草面片贴图（内联 data:URL：file:// 下外部图片会被判跨域污染，拿不到像素）
const GRASS_TEX_INLINE='data:image/png;base64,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';
// 草面片状态：给自建用例和调试口读（夜间只在 wilds.js 里改）
const grassState={plots:[],counts:[],tex:{ok:false,fail:false}};
// 草簇几何：两片竖直面片十字交叉，底边贴地（y 0~1），每片 4 顶点 6 索引
let grassGeo=null;
function grassGeometry(){
 if(grassGeo)return grassGeo;
 const pos=[],nor=[],uv=[],bend=[],idx=[];let n=0;
 // 三片竖直面片、绕 y 轴 60 度均分：从任何角度看都有草影，不是一条薄片
 for(const a of [0,Math.PI/3,Math.PI*2/3]){
  const ca=Math.cos(a),sa=Math.sin(a);
  for(const [t,h] of [[-.5,0],[.5,0],[.5,1],[-.5,1]]){
   pos.push(t*ca,h,t*sa);nor.push(-sa,0,ca);bend.push(h);
  }
  uv.push(0,0,1,0,1,1,0,1);
  idx.push(n,n+1,n+2,n,n+2,n+3);n+=4;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 g.setAttribute('bend',new T.Float32BufferAttribute(bend,1));
 g.setIndex(idx);grassGeo=g;return g;
}
// ── 外海四片新陆地的植被（08:08 派活）──
// 台原针叶 / 湿地芦苇 / 枯林枯木 / 赤谷风蚀石+风滚草；每片一个 InstancedMesh，不加逐个体更新。
// 碰撞口径按 09:40：草、芦苇、灌木、树叶树冠、水面一律不登记；树干只挡树干（半径 .3–.5），实心石头登记。
const farState={lands:[],totals:{drawcalls:0,instances:0,solids:0}};
let farW=null;
// 把几段几何合成一个（枯木的枝干要一次画完）
function mergeParts(parts){
 const pos=[],nor=[],idx=[];let n=0;
 const v=new T.Vector3(),nm=new T.Matrix3();
 for(const {geo,matrix} of parts){
  const p=geo.attributes.position,no=geo.attributes.normal;
  nm.getNormalMatrix(matrix);
  for(let i=0;i<p.count;i++){
   v.set(p.getX(i),p.getY(i),p.getZ(i)).applyMatrix4(matrix);pos.push(v.x,v.y,v.z);
   v.set(no.getX(i),no.getY(i),no.getZ(i)).applyMatrix3(nm).normalize();nor.push(v.x,v.y,v.z);
  }
  if(geo.index)for(const k of geo.index.array)idx.push(n+k);
  else for(let k=0;k<p.count;k++)idx.push(n+k);
  n+=p.count;
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 g.setAttribute('normal',new T.Float32BufferAttribute(nor,3));
 g.setIndex(idx);return g;
}
let deadGeoCache=null;
let deadTrunkCache=null;
let dryMatCache=null;
// 枯草贴图：草的贴图是绿的，枯林要黄褐，运行时画一张干草叶（64×96 透明底），不额外落文件
function dryGrassMat(){
 if(dryMatCache)return dryMatCache;
 let tex=null;
 try{
  const cv=document.createElement('canvas');cv.width=64;cv.height=96;
  const g=cv.getContext('2d'),cols=['#b49a62','#a68d55','#c2ab73','#98824e'];
  for(let i=0;i<13;i++){
   g.save();g.translate(5+i*4.4,96);g.rotate((i-6)*.05);
   g.strokeStyle=cols[i%4];g.lineWidth=2.6-(i%2)*.5;g.lineCap='round';
   g.beginPath();g.moveTo(0,0);g.quadraticCurveTo((i%2?6:-6),-52,0,-90);g.stroke();g.restore();
  }
  tex=new T.CanvasTexture(cv);if('colorSpace' in tex)tex.colorSpace=T.SRGBColorSpace;
 }catch(e){}
 dryMatCache=new T.MeshBasicMaterial({map:tex,alphaTest:.32,side:T.DoubleSide});
 return dryMatCache;
}
// 枯木：一根主干 + 七根断枝合成一个几何体，整片 40 棵只要一次 drawcall
function deadTreeGeo(){
 if(deadGeoCache)return deadGeoCache;
 const yaw=(x,y,z,rx,rz)=>{const e=new T.Euler(rx||0,0,rz||0);return {x,y,z,e}};
 const put=(geo,x,y,z,rx,ry,rz)=>{
  const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(rx||0,ry||0,rz||0));
  m.setPosition(x,y,z);return {geo,matrix:m};
 };
 const parts=[put(new T.CylinderGeometry(.18,.30,3.3,6,1,true),0,1.65,0,0,0,0)];
 // 断枝：从 2.0~3.2 米处斜着岔出去，越往上越细
 const twigs=[[.95,.35,1.5],[-.95,.9,1.2],[2.3,.55,1.7],[-2.3,1.0,1.35],[.6,-.55,1.1],[-.6,1.9,.95],[3.1,.2,1.05]];
 for(const [ry,rz,len] of twigs){
  const y=2.0+Math.abs(rz)*1.0,rad=.055+len*.02;
  const dir=new T.Vector3(0,len/2,0).applyEuler(new T.Euler(0,ry,rz));
  parts.push(put(new T.CylinderGeometry(rad*.55,rad,len,5,1,true),dir.x,y+dir.y,dir.z,0,ry,rz));
 }
 deadGeoCache=mergeParts(parts);return deadGeoCache;
}
// 倒木只用光杆（不带七根断枝）：枝桠横在离登记矩形 1–2.5 米处，落在「看得见挡不住」的普查①档里
function deadTrunkGeo(){
 if(deadTrunkCache)return deadTrunkCache;
 deadTrunkCache=new T.CylinderGeometry(.18,.30,3.3,6,1,true);return deadTrunkCache;
}
// 在椭圆的平地圈里撒点：y 从地形读，太陡/掉坡的不要，可选最小间距
function scatterEllipse(W,L,count,inner,minD,rand){
 const pts=[],a=L.rx*L.flat*inner,b=L.rz*L.flat*inner;
 const lim=count*60;
 for(let guard=0;pts.length<count&&guard<lim;guard++){
  const t=rand()*6.283,r=Math.sqrt(rand());
  const x=L.x+Math.cos(t)*a*r,z=L.z+Math.sin(t)*b*r;
  const y=W.ground(x,z);
  if(!(y>L.top-9)||y<0.2)continue;
  if(typeof StoneDens!=='undefined'&&StoneDens.nearby(x,z))continue;
  if(minD>0&&pts.some(p=>(p.x-x)**2+(p.z-z)**2<minD*minD))continue;
  pts.push({x,z,y});
 }
 return pts;
}
function farLands(scene,W,clock,mat){
 farW=W;
 const lands=(W&&W.newLands)||[];if(!lands.length||!scene||!mat)return farState;
 let seed=77123;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const obj=new T.Object3D(),col=new T.Color();
 const finish=(L,kind,meshes,count,sample,extra)=>{
  for(const {mesh} of meshes){
   mesh.instanceMatrix.needsUpdate=true;
   if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   mesh.computeBoundingSphere();mesh.frustumCulled=true;scene.add(mesh);
  }
  farState.lands.push({id:L.id,name:L.name,kind,count,meshes:meshes.length,drawcalls:meshes.length,
   instanced:meshes.every(b=>b.mesh.isInstancedMesh===true),top:L.top,x:L.x,z:L.z,rx:L.rx,rz:L.rz,floor:L.flat,
   sample,extra:extra||null});
 };
 const P=lands.find(l=>l.id==='plateau');
 if(P){
  const pts=scatterEllipse(W,P,200,.86,3.2,rand);
  const crown=new T.InstancedMesh(ForestLife.pineInstGeo(),ForestLife.pineInstMat(),pts.length);
  const trunk=new T.InstancedMesh(ForestLife.pineTrunkGeo(W),new T.MeshLambertMaterial({color:0x6f5638}),pts.length);
  pts.forEach((p,i)=>{
   const s=1.02+rand()*.72;
   obj.position.set(p.x,p.y,p.z);obj.rotation.set(0,rand()*6.283,0);obj.scale.set(s,s,s);obj.updateMatrix();
   crown.setMatrixAt(i,obj.matrix);
   obj.position.set(p.x,p.y+.95*s,p.z);obj.updateMatrix();
   trunk.setMatrixAt(i,obj.matrix);
   const rad=Math.min(.5,Math.max(.3,.31*s));
   ForestLife.harvestInstances(p.x,p.y,p.z,'plateau-pine:'+i,'pine',4*s,rad,[[trunk,i],[crown,i]]);
  });
  // 台原地面草：针叶林下不能是光板，撒 420 簇深绿草（09:40：草不登记碰撞）
  const grassPts=scatterEllipse(W,P,420,.9,0,rand);
  const grass=new T.InstancedMesh(grassGeometry(),mat,grassPts.length);
  const gpal=[0x5b6b3a,0x66763f,0x4f5f36,0x6f7a45,0x556538];
  grassPts.forEach((p,i)=>{
   const h=.62+rand()*.55,w=.5+rand()*.4;
   obj.position.set(p.x,p.y-.02,p.z);obj.scale.set(w,h,w);obj.rotation.set(0,rand()*6.283,0);obj.updateMatrix();
   grass.setMatrixAt(i,obj.matrix);grass.setColorAt(i,col.setHex(gpal[i%gpal.length]));
  });
  finish(P,'conifer',[{mesh:crown},{mesh:trunk},{mesh:grass}],pts.length,pts[0]||null,{solids:pts.length,grass:grassPts.length});
 }
 const WE=lands.find(l=>l.id==='wetland');
 if(WE){
  // 芦苇成片：先挑 34 个苇塘中心，再围着中心扎二十几根，读起来是成片苇塘而不是光板上的几根签子
  const beds=scatterEllipse(W,WE,34,.86,0,rand);
  const pts=[];
  for(const b of beds){
   const n=24+Math.floor(rand()*6);
   for(let j=0;j<n;j++){
    const t=rand()*6.283,r=Math.sqrt(rand())*8.6;
    const x=b.x+Math.cos(t)*r,z=b.z+Math.sin(t)*r*.82;
    const y=W.ground(x,z);
    if(!(y>WE.top-9)||y<0.2)continue;
    if(typeof StoneDens!=='undefined'&&StoneDens.nearby(x,z))continue;
    pts.push({x,z,y});
   }
  }
  // 湿地短草：把苇塘之间的光板也铺上矮草（09:40 口径：草不登记碰撞）
  const lowPts=scatterEllipse(W,WE,520,.96,0,rand);
  // 芦苇与短草同一套几何同一套材质，并进一个 InstancedMesh：湿地整片仍是 1 个 drawcall
  const mesh=new T.InstancedMesh(grassGeometry(),mat,pts.length+lowPts.length);
  const pal=[0xc8c46a,0xb9bd5c,0xd6cf86,0xa7b45a,0x9fae52,0x8f9c48];
  pts.forEach((p,i)=>{
   const h=2.0+rand()*1.1,w=.58+rand()*.28;
   obj.position.set(p.x,p.y-.03,p.z);obj.scale.set(w,h,w);obj.rotation.set(0,rand()*6.283,0);obj.updateMatrix();
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,col.setHex(pal[(i*7+Math.floor(rand()*3))%pal.length]));
  });
  const lpal=[0x6d7d42,0x7b8a4b,0x62713b,0x8a9455,0x586635];
  lowPts.forEach((p,k)=>{
   const i=pts.length+k,h=.62+rand()*.55,w=.5+rand()*.3;
   obj.position.set(p.x,p.y-.02,p.z);obj.scale.set(w,h,w);obj.rotation.set(0,rand()*6.283,0);obj.updateMatrix();
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,col.setHex(lpal[k%lpal.length]));
  });
  finish(WE,'reed',[{mesh}],pts.length,pts[0]||null,{solids:0,beds:beds.length,low:lowPts.length});
 }
 const D=lands.find(l=>l.id==='deadwood');
 if(D){
  const pts=scatterEllipse(W,D,40,.9,6.0,rand);
  // 倒木：同一个枯树几何体躺下来（绕 Z 转九十几度）、半埋进土，40 棵立木 + 22 根倒木共用一次 drawcall
  const fallen=[];
  for(let guard=0;fallen.length<22&&guard<600;guard++){
   const t=rand()*6.283,r=Math.sqrt(rand())*.9;
   const x=D.x+Math.cos(t)*D.rx*D.flat*r,z=D.z+Math.sin(t)*D.rz*D.flat*r;
   const y=W.ground(x,z);if(!(y>D.top-9)||y<0.2)continue;
   if(typeof StoneDens!=='undefined'&&StoneDens.nearby(x,z))continue;
   if(pts.some(p=>(p.x-x)**2+(p.z-z)**2<20))continue;
   if(fallen.some(p=>(p.x-x)**2+(p.z-z)**2<16))continue;
   fallen.push({x,z,y});
  }
  const deadMat=new T.MeshLambertMaterial({color:0xffffff,side:T.DoubleSide});
  const mesh=new T.InstancedMesh(deadTreeGeo(),deadMat,pts.length);
  // 倒木改成光杆单独一批（+1 drawcall）：带断枝的躺树，枝桠会横到登记矩形外 1–2.5 米，普查①档算「看得见挡不住」
  const lie=new T.InstancedMesh(deadTrunkGeo(),deadMat,fallen.length);
  mesh.name='deadwoodStand';lie.name='deadwoodLie';
  const pal=[0x6e6052,0x62564a,0x7a6a5a,0x675a4d];
  pts.forEach((p,i)=>{
   const s=.9+rand()*.6;
   obj.position.set(p.x,p.y,p.z);obj.rotation.set(0,rand()*6.283,(rand()-.5)*.06);obj.scale.set(s,s,s);obj.updateMatrix();
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,col.setHex(pal[i%pal.length]));
   // 09:40：树干按外接 +.12、半径 .3–.5；几何底部外径 .30s，碰撞按 .30s+.10 收口，别让外圈 .3 米探针探空
   const rad=Math.min(.5,Math.max(.3,.30*s+.10));
   ForestLife.harvestInstances(p.x,p.y,p.z,'deadwood:'+i,'ebony',3.3*s,rad,[[mesh,i]]);
  });
  fallen.forEach((p,k)=>{
   const s=1.0+rand()*.4,ry=rand()*6.283;
   obj.position.set(p.x,p.y+.24,p.z);obj.rotation.set(0,ry,1.48+(rand()-.5)*.14);obj.scale.set(s,s*1.04,s);obj.updateMatrix();
   lie.setMatrixAt(k,obj.matrix);lie.setColorAt(k,col.setHex(pal[(k+1)%pal.length]));
   // 矩形长轴要跟躺倒的主干同向（W.solid 的 a 沿 rot 方向）：原来 a=.38/b=1.9s 是把长短轴写反了
   W.solid(p.x,p.z,p.y,p.y+.52,1.9*s,Math.min(.5,.30*s+.12),ry,false);
  });
  // 树桩：矮墩一截，能踩过去（顶面比脚高 .5，低于 .55 的抬脚）
  const stumpPts=scatterEllipse(W,D,18,.86,7.0,rand);
  const stumps=new T.InstancedMesh(new T.CylinderGeometry(.30,.46,.56,7,1),new T.MeshLambertMaterial({color:0xffffff}),stumpPts.length);
  stumpPts.forEach((p,i)=>{
   const s=.9+rand()*.35;
   obj.position.set(p.x,p.y+.26*s,p.z);obj.rotation.set(0,rand()*6.283,0);obj.scale.set(s,s,s);obj.updateMatrix();
   stumps.setMatrixAt(i,obj.matrix);stumps.setColorAt(i,col.setHex(pal[(i+2)%pal.length]));
   W.solid(p.x,p.z,p.y,p.y+.5,.5,.5,0,true);
  });
  // 枯草：把光板土丘铺一层黄褐草簇（09:40 口径：草不登记碰撞）
  const grassPts=scatterEllipse(W,D,260,.94,0,rand);
  const dry=new T.InstancedMesh(grassGeometry(),dryGrassMat(),grassPts.length);
  const dpal=[0xffffff,0xf3e6c8,0xe8d6ac,0xfff4da];
  grassPts.forEach((p,i)=>{
   const h=.72+rand()*.62,w=.5+rand()*.34;
   obj.position.set(p.x,p.y-.02,p.z);obj.scale.set(w,h,w);obj.rotation.set(0,rand()*6.283,0);obj.updateMatrix();
   dry.setMatrixAt(i,obj.matrix);dry.setColorAt(i,col.setHex(dpal[i%dpal.length]));
  });
  finish(D,'dead',[{mesh},{mesh:lie},{mesh:stumps},{mesh:dry}],pts.length+fallen.length,pts[0]||null,
   {solids:pts.length+fallen.length,standing:pts.length,fallen:fallen.length,stumps:stumpPts.length,grass:grassPts.length,bare:true});
 }
 const C=lands.find(l=>l.id==='canyon');
 if(C){
  const pts=scatterEllipse(W,C,60,.9,4.4,rand);
  // 碎石：主石之间撒 96 块指甲到拳头大的砾石，铺满谷底（不登记碰撞，玩家直接踩过）
  const pebbles=scatterEllipse(W,C,96,.95,0,rand);
  const rock=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({roughness:.95,flatShading:true,color:0xffffff}),pts.length+pebbles.length);
  const pal=[0xb08268,0x9c6a52,0xc19073,0x8e5c48];
  pts.forEach((p,i)=>{
   const s=.55+rand()*1.45,yaw=rand()*6.283;
   obj.position.set(p.x,p.y+s*.62,p.z);obj.rotation.set((rand()-.5)*.22,yaw,(rand()-.5)*.24);
   obj.scale.set(s*.92,s*.7,s*1.14);obj.updateMatrix();
   rock.setMatrixAt(i,obj.matrix);rock.setColorAt(i,col.setHex(pal[i%pal.length]));
   // 碰撞按外观外接 +0.12（09:05/09:40 石类口径：按宽 × 深登记矩形，别用小球缩水成能穿进去）
   W.solid(p.x,p.z,p.y-.4,p.y+s*1.28,s*.92+.12,s*1.14+.12,yaw,false);
  });
  pebbles.forEach((p,k)=>{
   const i=pts.length+k,s=.12+rand()*.2;
   obj.position.set(p.x,p.y+s*.5,p.z);obj.rotation.set(rand()*3,rand()*3,rand()*3);
   obj.scale.set(s*1.1,s*.8,s*1.25);obj.updateMatrix();
   rock.setMatrixAt(i,obj.matrix);rock.setColorAt(i,col.setHex(pal[(k+3)%pal.length]));
  });
  // 风滚草：枯枝团，压暗、缩小、贴着地皮滚着的样子，纯装饰不登记碰撞
  const tw=scatterEllipse(W,C,56,.95,2.2,rand);
  const ball=new T.InstancedMesh(new T.IcosahedronGeometry(1,1),new T.MeshBasicMaterial({color:0x8f7a4e,wireframe:true,transparent:true,opacity:.82}),tw.length);
  tw.forEach((p,i)=>{
   const s=.26+rand()*.2;
   obj.position.set(p.x,p.y+s*.88,p.z);obj.rotation.set(rand()*3.1,rand()*3.1,rand()*3.1);obj.scale.setScalar(s);obj.updateMatrix();
   ball.setMatrixAt(i,obj.matrix);
  });
  finish(C,'canyon',[{mesh:rock},{mesh:ball}],pts.length,pts[0]||null,{solids:pts.length,pebbles:pebbles.length,tumble:tw[0]||null,tumbleCount:tw.length});
 }
 farState.totals={drawcalls:farState.lands.reduce((a,l)=>a+l.drawcalls,0),
  instances:farState.lands.reduce((a,l)=>a+l.count,0),
  solids:farState.lands.reduce((a,l)=>a+(l.extra&&l.extra.solids||0),0)};
 return farState;
}
function farInfo(){
 const solids=(farW&&farW.debugSolids)?farW.debugSolids():[];
 const inside=(o,l)=>((o.x-l.x)/l.rx)**2+((o.z-l.z)/l.rz)**2<1;
 const lands=farState.lands.map(l=>({id:l.id,name:l.name,kind:l.kind,count:l.count,drawcalls:l.drawcalls,meshes:l.meshes,
  instanced:l.instanced,top:l.top,center:[l.x,l.z],sample:l.sample,extra:l.extra,
  solids:solids.filter(o=>inside(o,l)).length}));
 return {lands,totals:farState.totals,solidTotal:solids.length};
}
// 一片区域一次 drawcall：InstancedMesh 装整片草簇，冷暖差异交给实例色
function meadow(scene,W,clock){
 const mat=new T.MeshBasicMaterial({alphaTest:.34,side:T.DoubleSide});
 const loader=new T.TextureLoader();loader.setCrossOrigin(undefined);
 const tex=loader.load(GRASS_TEX_INLINE,()=>{mat.map=tex;mat.color.set(0xffffff);mat.needsUpdate=true;grassState.tex.ok=true},undefined,()=>{mat.map=null;mat.color.set(0x7d9a5a);mat.alphaTest=0;mat.needsUpdate=true;grassState.tex.fail=true});
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 mat.onBeforeCompile=shader=>{
  shader.uniforms.breeze=clock;
  shader.vertexShader='uniform float breeze;attribute float bend;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   vec3 transformed=position;
   vec3 base=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
   transformed.x+=bend*(.13*sin(base.x*.85+base.z*.56+breeze*2.1)+.07*sin(base.z*1.8+breeze*3.6));
   transformed.z+=bend*.06*cos(base.x*1.3+breeze*1.7);
  `);
 };
 const plots=grassState.plots,geo=grassGeometry(),obj=new T.Object3D(),col=new T.Color();
 const palette=[0x9fb45e,0x8aa952,0x769b46,0xc9bf6d,0x6f9350];
 // Include the slope shoulders and the land between the shrine and den.
 const roofs=Frontier.camps.filter(c=>c.kind!=="camp").flatMap(c=>
  [-72,-36,0,36,72].flatMap(dx=>[32,68,104,140].map(dz=>
   ({x:c.x+dx,z:c.z-dz,roof:true}))));
 for(const [index,o] of [...W.districts,...Frontier.camps.slice(0,4),...roofs].entries()){
  if(o===Railway.site)continue;
  let seed=(index+5)*45233;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const topY=o.top??W.ground(o.x,o.z);
  const count=o.roof?900:index===0?9000:2600,rows=[];
  for(let j=0;j<count;j++){
   const x=(rand()-.5)*(o.roof?50:index?35:40),z=(rand()-.5)*(o.roof?50:index?34:39);
   // Overlap neighbouring patches and taper their density over fourteen metres.
   const fade=t=>Math.min(1,Math.max(0,(25-Math.abs(t))/14));
   if(o.roof && rand()>fade(x)*fade(z))continue;
   if(index===0&&(Math.abs(x)<1.58||Math.abs(z-1)<1.4||Math.hypot(x+4,z-3)<1.6))continue;
   const wx=x+o.x,wz=z+o.z;
   const grove=Math.sin(wx*.88+Math.cos(wz*.7)*1.4)+Math.sin(wz*.94+wx*.4);
   if((grove<-.56 && (!o.roof || rand()>.42))||rand()<.14)continue;
   const ground=W.ground(x+o.x,z+o.z);
   const y=StoneDens.surfaceHeight(x+o.x,z+o.z,ground)-topY;
   if(StoneDens.caveFloor(x+o.x,z+o.z)&&y+topY<ground+.35)continue;
   if(!o.roof&&Math.abs(y)>2)continue;
   // 每 13 株里挑一株放大、压暗：同一批实例里混出灌木，不额外加 drawcall
   const bush=j%13===0;
   rows.push([x,y,z,(.40+rand()*.26)*(1+.16*grove)*(bush?1.9:1),rand()*6.28,bush?3:j%palette.length]);
  }
  const mesh=new T.InstancedMesh(geo,mat,rows.length);
  rows.forEach(([x,y,z,s,a,k],i)=>{
   obj.position.set(x,y-.03,z);obj.scale.set(s*.78,s,s*.78);obj.rotation.set(0,a,0);obj.updateMatrix();
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,col.setHex(palette[k]));
  });
  mesh.position.set(o.x,topY,o.z);mesh.receiveShadow=true;
  mesh.instanceMatrix.needsUpdate=true;if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
  scene.add(mesh);plots.push(mesh);grassState.counts.push(rows.length);
 }
 farLands(scene,W,clock,mat);
 return cam=>{if(typeof ForestLife!=='undefined'&&ForestLife.tick)ForestLife.tick(cam);for(const p of plots)p.visible=p.position.distanceToSquared(cam.position)<80*80};
}function grassInfo(){
  const plots=grassState.plots;
  return {plots:plots.length,counts:grassState.counts.slice(),
   instances:grassState.counts.reduce((a,b)=>a+b,0),
   instanced:plots.every(p=>p.isInstancedMesh===true),
   drawPerPlot:plots.length?1:0,
   tex:{ok:grassState.tex.ok,fail:grassState.tex.fail,
    hasMap:plots.length?!!plots[0].material.map:false,
    alphaTest:plots.length?plots[0].material.alphaTest:0,
    bend:plots.length?!!plots[0].geometry.attributes.bend:false,
    verts:plots.length?plots[0].geometry.attributes.position.count:0}};
 }
// 给 2 号兽巢丘顶撒草用（08:32 派活④）：共用同一套草面片几何与贴图，他们自己包 InstancedMesh
let plainGrassMat=null;
function grassMat(){
 if(plainGrassMat)return plainGrassMat;
 const m=new T.MeshBasicMaterial({alphaTest:.34,side:T.DoubleSide});
 const loader=new T.TextureLoader();loader.setCrossOrigin(undefined);
 const tex=loader.load(GRASS_TEX_INLINE,()=>{m.map=tex;m.needsUpdate=true},undefined,()=>{m.color.set(0x7d9a5a);m.alphaTest=0;m.needsUpdate=true});
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 plainGrassMat=m;return m;
}
 return {plantLand,wind,bladeTrail,meadow,blade,grassInfo,farInfo,farLands,grassGeo:grassGeometry,grassMat};
})();
