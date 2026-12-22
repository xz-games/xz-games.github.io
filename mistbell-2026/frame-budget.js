'use strict';
const FrameBudget=(()=>{
 const T=THREE,patches=[];
 // Static indices keep the complete terrain available after camera turns.
 function terrain(scene,land){
  const src=land.geometry,p=src.attributes.position,bins=new Map();
  for(let i=0;i<p.count;i+=3){
   const k=Math.floor(p.getX(i)/48)*1000+Math.floor(p.getZ(i)/48);
   let bin=bins.get(k);
   if(!bin){bin={idx:[],box:new T.Box3()};bins.set(k,bin)}
   for(let j=i;j<i+3;j++){
    bin.idx.push(j);bin.box.expandByPoint(v.fromBufferAttribute(p,j));
   }
  }
  for(const {idx,box} of bins.values()){
   const g=new T.BufferGeometry();
   for(const [key,a] of Object.entries(src.attributes))g.setAttribute(key,a);
   g.setIndex(new T.BufferAttribute(new Uint32Array(idx),1));
   g.boundingBox=box.expandByScalar(1);
   g.boundingSphere=box.getBoundingSphere(new T.Sphere());
   const m=new T.Mesh(g,land.material);
   m.receiveShadow=m.castShadow=true;
   m.userData.terrainPatch=true;
   scene.add(m);patches.push({box,m,terrain:true});
  }
 }
 const leaves=new Map();
 let breeze={value:0};
 function windClock(clock){breeze=clock}
 function canopyCards(type){
  if(leaves.has(type))return leaves.get(type);
  const map=new T.TextureLoader().load(type==='maple'?mapleAtlas:canopyAtlas);
  map.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map,alphaTest:.38,side:T.DoubleSide});
  material.userData.canopy=true;
  material.onBeforeCompile=shader=>{
   shader.uniforms.leafTime=breeze;
   shader.vertexShader='uniform float leafTime;varying float leafLight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    vec3 base=instanceMatrix[3].xyz;
    vec3 wp=(instanceMatrix*vec4(position,1.)).xyz;
    float gust=sin(base.x*.85+base.z*.56+leafTime*2.1);
    float ripple=sin(wp.z*1.8+leafTime*3.6);
    float flex=smoothstep(-.95,.9,position.y)*.73+.27*min(1.,length(position.xz));
    vec3 sway=vec3(.095*gust+.039*ripple,.025*ripple,.053*cos(base.x*1.3+leafTime*1.7));
    mat3 axes=mat3(instanceMatrix);
    vec3 scale2=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
    transformed+=(sway*axes)*flex*clamp(sqrt(scale2.y),.0,1.6)/max(scale2,vec3(.01));
    leafLight=clamp(.79+.29*position.y+.12*(wp.x-base.x)+.045*gust,.48,1.18);
   `);
   shader.fragmentShader='varying float leafLight;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=leafLight;');
  };
  const geo=new T.BufferGeometry(),pos=[],uv=[],index=[];
  // Offset, bowed leaf fans with separate tips for the wind animation.
  for(let i=0;i<3;i++){
   const j=pos.length/3,u=(i%2)*.5;
   for(let row=0;row<3;row++)for(let col=0;col<3;col++){
    const x=col-1,y=row-1,bow=.44-.33*x*x-.27*y*y;
    pos.push(...(i===0?[x,y*.92+.08*x,bow-.22*y]:i===1?[-bow+.19*y,y*.85-.1*x,x]:[x*.94,bow+.23+.13*x,y*.94]));
    uv.push(u+.25+x*.247,.5+y*.495);
    if(row&&col){const k=j+row*3+col;index.push(k-4,k-3,k,k-4,k,k-1)}
   }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(index);
  leaves.set(type,{geo,material});return leaves.get(type);
 }
 function canopies(scene,rows,type='crown'){
  const {geo,material}=canopyCards(type),mesh=new T.InstancedMesh(geo,material,rows.length),obj=new T.Object3D();
  rows.forEach(([t,x,y,z,w,h,d,a,b,r],i)=>{
   obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(a,b,r);obj.updateMatrix();
   mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,new T.Color(t));
  });
  return grass(scene,mesh,type);
 }
 function grass(scene,mesh,type='blade'){
  const cards=type==='crown'||type==='maple'?canopyCards(type):null;
  const refs=[],size=type==='blade'?24:80;
  // Swap only the shared geometry. Instance transforms (including felled trees)
  // and conservative bounds stay identical across quality changes.
  const lod=type==='rock'?[mesh.geometry,new T.DodecahedronGeometry(1,0)]:null;
  const cells=new Map(),mat=new T.Matrix4(),c=new T.Color();
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,mat);v.setFromMatrixPosition(mat);
   const k=Math.floor(v.x/size)*1000+Math.floor(v.z/size);
   if(!cells.has(k))cells.set(k,[]);
   cells.get(k).push(i);
  }
  for(const rows of cells.values()){
   const m=new T.InstancedMesh(cards?cards.geo:mesh.geometry,cards?cards.material:mesh.material,rows.length);
   rows.forEach((i,j)=>{
    mesh.getMatrixAt(i,mat);mesh.getColorAt(i,c);
    if(cards)c.lerp(type==='maple'?autumnTint:forestTint,.78);
    m.setMatrixAt(j,mat);m.setColorAt(j,c);
   });
   rows.forEach((i,j)=>refs[i]=[m,j]);
   m.computeBoundingBox();m.receiveShadow=true;m.castShadow=type!=='blade';
   if(type==='trunk'||type==='crown')m.boundingBox.expandByScalar(10);
   m.boundingSphere=m.boundingBox.getBoundingSphere(new T.Sphere());
   scene.add(m);patches.push({box:m.boundingBox,m,grass:type==='blade',lod});
  }
  return refs;
 }
 function submit({m,box,grass,lod,terrain},eye,fast){
  const inView=frustum.intersectsBox(box);
  if(terrain){m.visible=inView;return}
  const d=box.distanceToPoint(eye);
  // 口径（08:26 用户拍板）：只按「看不见」剔除，不按离得远卸载；视锥外才关，遮挡由 cullProps 判
  m.visible=inView;
  if(lod){
   const level=!fast||d<22?0:d>80&&lod.length>2?2:1;
   if(m.geometry!==lod[level])m.geometry=lod[level];
  }
 }
 const autumnTint=new T.Color(.58,.66,.75),forestTint=new T.Color(.94,1,1.12);
 const v=new T.Vector3(),sphere=new T.Sphere(),frustum=new T.Frustum(),matrix=new T.Matrix4(),tmpBox=new T.Box3();
 // 静态物件整组剔除：每组套一个 holder，只切 holder.visible，绝不碰游戏自己的 obj.visible
 // （forage／矿脉／祭坛靶子／藤蔓都会自己开关 o.g.visible）
 const props=[];
 let landBatch=null;
 function batchTerrain(scene){
  const rows=patches.filter(p=>p.terrain&&p.m.parent===scene);
  if(!rows.length)return null;
  const first=rows[0].m,g=new T.BufferGeometry();
  for(const [key,a] of Object.entries(first.geometry.attributes))g.setAttribute(key,a);
  const indices=new T.BufferAttribute(new Uint32Array(rows.reduce((n,p)=>n+p.m.geometry.index.count,0)),1);
  indices.setUsage(T.DynamicDrawUsage);g.setIndex(indices);
  const land=new T.Mesh(g,first.material);
  land.frustumCulled=false;land.castShadow=land.receiveShadow=true;land.userData.terrainPatch=true;
  for(const p of rows)scene.remove(p.m);
  scene.add(land);
  return ()=>{
   let dirty=false;
   for(const p of rows){
    const visible=frustum.intersectsBox(p.box);
    if(p.sent!==visible){p.sent=visible;dirty=true}
   }
   if(!dirty)return;
   let n=0;
   for(const p of rows)if(p.sent){
    const a=p.m.geometry.index.array;indices.array.set(a,n);n+=a.length;
   }
   land.visible=n>0;g.setDrawRange(0,n);
   if(n){indices.updateRange.offset=0;indices.updateRange.count=n;indices.needsUpdate=true}
  };
 }
 // 静态件合批：同一共享材质、≥3 个静态小件合并成一个 BufferGeometry，压 drawcall。
 // 角色/怪物/手持物（祖先挂 userData.body/head/arm/hand/jaw…）一律不并；带贴图、顶点色、
 // 透明、onBeforeCompile 的材质不并（避免把风动面片、盔甲染色、布料并坏）。
 const BATCH_SKIP=new Set(['body','head','arm','hand','jaw','nose','leg','shieldArm','cape','torso']);
 const Nm=new T.Matrix3();
 function staticBatch(holder){
  const groups=new Map();
  holder.traverse(o=>{
   if(!o.isMesh||o.isInstancedMesh)return;
   let anc=o;
   while(anc){
    if(anc.userData&&Object.keys(anc.userData).some(k=>BATCH_SKIP.has(k)))return;
    anc=anc.parent;
   }
   const m=o.material;
   if(!m||m.isShaderMaterial||m.map||m.vertexColors||m.transparent)return;
   // three 默认带一个空的 onBeforeCompile(){}(19 字符)；只有真正自定义挂了 shader 钩子的材质才不并
   const obc=m.onBeforeCompile;
   if(obc&&String(obc).length>40)return;
   if(!(m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshPhongMaterial))return;
   const g=o.geometry;
   if(!g||!g.attributes.position)return;
   const sig=(g.attributes.uv?'uv':'noUv')+'|'+(g.attributes.normal?'n':'noN')+'|'+(g.index?'idx':'nidx');
   const key=m.uuid+'|'+sig+'|'+o.parent.uuid;
   let e=groups.get(key);
   if(!e){e={mat:m,parent:o.parent,meshes:[]};groups.set(key,e)}
   e.meshes.push(o);
  });
  for(const {mat,parent,meshes} of groups.values()){
   if(meshes.length<3)continue;
   const pos=[],norm=[],uv=[],idx=[];
   for(const mesh of meshes){
    mesh.updateWorldMatrix(true,false);
    Nm.getNormalMatrix(mesh.matrixWorld);
    const g=mesh.geometry,a=g.attributes.position,n=g.attributes.normal,uvA=g.attributes.uv,ix=g.index;
    const count=ix?ix.count:a.count,base=pos.length/3;
    for(let j=0;j<count;j++){
     const i=ix?ix.getX(j):j;
     v.fromBufferAttribute(a,i).applyMatrix4(mesh.matrixWorld);pos.push(v.x,v.y,v.z);
     if(n){v.fromBufferAttribute(n,i).applyNormalMatrix(Nm);norm.push(v.x,v.y,v.z)}
     if(uvA)uv.push(uvA.getX(i),uvA.getY(i));
    }
    for(let j=0;j<count;j++)idx.push(base+j);
    mesh.parent&&mesh.parent.remove(mesh);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   if(norm.length)g.setAttribute('normal',new T.Float32BufferAttribute(norm,3));else g.computeVertexNormals();
   if(uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   g.setIndex(idx);
   const merged=new T.Mesh(g,mat);
   merged.castShadow=meshes.some(m=>m.castShadow);
   merged.receiveShadow=meshes.some(m=>m.receiveShadow);
   merged.matrixAutoUpdate=false;
   parent.add(merged);
  }
 }
 let trackedScene=null;
 function track(scene,skip,keepFar){
  trackedScene=scene;camSet=false;
  landBatch=batchTerrain(scene);
  scene.updateWorldMatrix(true,true);
  const kids=scene.children.slice();
  for(const o of kids){
   if(o.userData.terrainPatch||skip&&skip.has(o))continue;
   if(o.isLight||o.isCamera||o.isSprite||o.isLine||o.isPoints||o.isScene)continue;
   if(!(o.isMesh||o.isGroup||o.isInstancedMesh))continue;
   const box=new T.Box3();
   try{box.setFromObject(o)}catch{continue}
   if(box.isEmpty()||!isFinite(box.min.x)||!isFinite(box.max.x))continue;
   const holder=new T.Group();
   holder.matrixAutoUpdate=false;holder.matrixWorld.identity();
   scene.remove(o);holder.add(o);scene.add(holder);
   if(!o.userData.climbCrag)staticBatch(holder);
   const psz=box.getSize(new T.Vector3());props.push({o,holder,box,far:!!(keepFar&&keepFar.has(o)),grp:psz.x<40&&psz.z<40,was:true});
  }
  return props.length;
 }
 // 剔除跟着「真正拿去渲染的那台相机」走：挂到 renderer.render 上，
 // 这样测试里直接 renderer.render(scene,cam) 截图也不会露出一帧没剔除（或剔错）的画面
 const c0=new T.Vector3();let world=null;
 function behindTerrain(p,eye){
  p.box.getCenter(c0);
  const dx=c0.x-eye.x,dz=c0.z-eye.z;
  for(let i=1;i<6;i++){
   const u=i/6,x=eye.x+dx*u,z=eye.z+dz*u,y=eye.y+(c0.y-eye.y)*u;
   if(world.ground(x,z)>y+.45)return true;
  }
  return false;
 }
 const camHash=new Float64Array(16),projection=new Float64Array(16);let camSet=false,shown=0,cullCount=0;
 function cullProps(camera){
  if(!camera)return;
  camera.updateMatrixWorld();
  const e=camera.matrixWorld.elements;
  const proj=camera.projectionMatrix.elements;
  if(camSet){let same=true;for(let i=0;i<16;i++)if(e[i]!==camHash[i]||proj[i]!==projection[i]){same=false;break}if(same)return}
  camSet=true;camHash.set(e);projection.set(proj);
  frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  if(landBatch)landBatch();
  shown=0;
  const eye=camera.position;
  const tickAll=(++cullCount)%40===0,testOcc=cullCount%4===0;
  for(const p of props){
   const d=p.box.distanceToPoint(eye);
   // 不再按距离卸载：视锥内一律留，被山体/城墙挡住的小件再按遮挡关掉；12 米内强制显示保交互
   let show=d<12?true:frustum.intersectsBox(p.box);
   // 山体／城墙背后的静态小件：从相机到物件中心连线上被地形挡住就整组关掉
   // W.ground includes the climbable summit, so a center ray hits the crag itself.
   if(show&&p.grp&&!p.o.userData.denShell&&!p.o.userData.climbCrag&&d>18){
    if(testOcc||p.occ===undefined)p.occ=behindTerrain(p,eye);
    if(p.occ)show=false;
   }else p.occ=undefined;
   if(show&&p.o.userData.updateChamber)p.o.userData.updateChamber(eye,frustum);
   if(p.was!==show){p.holder.visible=show;p.was=show}
   if(show)shown++;
   if(tickAll&&d<60){const b=tmpBox.copy(p.box);try{b.setFromObject(p.o)}catch{}if(!b.isEmpty()&&isFinite(b.min.x)&&b.min.x<=b.max.x)p.box.copy(b)}
  }
 }
 function start({cam,P,foes,W,renderer,state,active,foeTick,locked}){
  world=W;
  const label=document.createElement('div');label.className='fpsTag';
  label.style.cssText='position:fixed;right:14px;bottom:48px;background:#081920cb;color:#c9ffe6;padding:5px 9px;border-radius:5px;font:600 13px monospace;pointer-events:none;z-index:9';
  label.textContent='FPS —';document.body.appendChild(label);
  try{label.hidden=localStorage.getItem('fogbell-fps')!=='on'&&!location.search.includes('debug')}catch{label.hidden=true}
  addEventListener('keydown',e=>{if(e.code==='F8'&&!e.repeat){label.hidden=!label.hidden;try{localStorage.setItem('fogbell-fps',label.hidden?'off':'on')}catch{}}});
  let start=0,count=0,low=0,high=0,serial=0;
  const worldPass={calls:0,triangles:0};
  function meter(now,playing){
   if(!start||now-start>2200||document.hidden){start=now;count=0;return}
   if(++count&&now-start<750)return;
   const fps=Math.round(count*1000/(now-start));start=now;count=0;
   const fast=state.quality==='fast';
   if(renderer&&playing&&fast){
    low=fps<43?low+1:0;high=fps>57?high+1:0;
    if(low>=3||high>=7){
     const r=renderer.getPixelRatio(),target=Math.min(devicePixelRatio||1,1,Math.sqrt(1350000/(innerWidth*innerHeight)),Math.max(.44,r+(low>=3?-.1:.05)));
     if(Math.abs(target-r)>.001)renderer.setPixelRatio(target);
     low=high=0;
    }
   }else low=high=0;
   const info=renderer?worldPass:null;
   label.textContent=fps+' FPS · 可见 '+shown+'/'+props.length+(info?' · '+info.calls+' call · '+Math.round(info.triangles/1000)+'k 面':'')+(fast?' · '+Math.round((renderer?renderer.getPixelRatio():1)*100)+'%':'');
  }
  function hide(f){f.m.visible=f.sh.visible=f.warn.visible=false}
  function tick(f,dt){
   const d=(P.x-f.x)**2+(P.z-f.z)**2,fast=state.quality==='fast';
   if(!active(f)||d>(fast?46:64)**2){hide(f);f.sleepDt=0;return}
   if(d>26**2&&!f.alert&&f.phase==='idle'&&!f.bound&&!f.recoil){
    f.sleepDt=(f.sleepDt||0)+dt;
    if(f.sleepDt<(fast?.16:.09))return;
    dt=Math.min(f.sleepDt,.17);
   }
   f.sleepDt=0;foeTick(f,dt);
  }
  function occluded(f){
   const a=cam.position,dx=f.x-a.x,dz=f.z-a.z,n=Math.hypot(dx,dz);
   if(n<5)return false;
   for(const side of [0,-1,1]){
    const x=dx+side*dz/n*f.m.scale.x,z=dz-side*dx/n*f.m.scale.x;
    const dy=f.y+(side?1.05:2.14)*f.m.scale.y-a.y;
    let blocked=false;
    for(let j=1;j<n-1;j+=.95){
     const u=j/n,b=a.x+x*u,h=a.y+dy*u,c=a.z+z*u;
     if(W.ground(b,c)>h+.22||StoneDens.blocked(b,c,h,.01,.02)||W.blocked(b,c,h,.01,.02)){blocked=true;break}
    }
    if(!blocked)return false;
   }
   return true;
  }
  function draw(title){
   cam.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));serial++;
   const fast=state.quality==='fast';
   for(const patch of patches)if(!landBatch||!patch.terrain)submit(patch,cam.position,fast);
   let i=0;
   for(const f of foes){
    const d=(P.x-f.x)**2+(P.z-f.z)**2;
    if(!active(f)||(!title&&d>(fast?46:64)**2)){hide(f);continue}
    sphere.center.set(f.x,f.y+1.2,f.z);sphere.radius=3.1*f.m.scale.x;
    const inFrame=frustum.intersectsSphere(sphere);
    f.onScreen=inFrame;
    // Keep simulation active while the idle animal is behind the camera.
    if(!inFrame&&d>8**2&&!f.alert&&f.phase==='idle'&&locked()!==f){
     hide(f);f.covered=undefined;continue;
    }
    if(!title&&(d<=24**2||locked()===f||f.alert||f.phase!=='idle')){
     f.covered=false;f.m.visible=f.sh.visible=true;continue;
    }
    if(!inFrame){hide(f);f.covered=false;continue}
    if(!title&&d>24**2&&!f.alert&&f.phase==='idle'){
     if((serial+i++)%7===0||f.covered===undefined)f.covered=occluded(f);
    }else f.covered=false;
    f.m.visible=!f.covered;f.sh.visible=!title&&!f.covered;
    if(f.covered)f.warn.visible=false;
   }
  }
  function focus(){
   let best=null,rank=Infinity;
   for(const f of foes){
    if(!f.m.visible||!f.onScreen||!active(f)||Math.abs(f.y-P.y)>4.5)continue;
    const d=Math.hypot(f.x-P.x,f.z-P.z);
    if(d>(locked()===f?23:19))continue;
    const score=locked()===f?-10:f.phase==='wind'?f.time:5+d;
    if(score<rank&&!occluded(f)){rank=score;best=f}
   }
   return best;
  }
  if(renderer){
   const rawRender=renderer.render;
   renderer.render=function(s2,c){
    if(s2!==trackedScene)return rawRender.call(renderer,s2,c);
    cullProps(c);
    const result=rawRender.call(renderer,s2,c);
    // Hands and bloom overwrite renderer.info on subsequent passes.
    worldPass.calls=renderer.info.render.calls;
    worldPass.triangles=renderer.info.render.triangles;
    return result;
   };
  }
  return {meter,tick,draw,focus,track,stats:()=>({shown,total:props.length,...worldPass})};
 }
 return {start,terrain,grass,canopies,windClock};
})();







