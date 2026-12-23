'use strict';
const T=THREE, PI=Math.PI,TAU=2*PI, sin=Math.sin,cos=Math.cos;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(x,y,k)=>x+(y-x)*k;
let seed=80877;
function rand(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return mix(a,b,seed/4294967296)}
const pick=a=>a[Math.floor(rand()*a.length)], $=s=>document.getElementById(s);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.085,310);
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('sea'),antialias:false,powerPreference:'low-power',alpha:false})}
catch(err){$('brand').innerHTML='<h2>需要开启图形加速</h2>请用支持 WebGL 的 Edge 或 Chrome 打开。';throw err}
renderer.outputColorSpace=T.SRGBColorSpace;
scene.background=new T.Color(0xffebc3);scene.fog=new T.FogExp2(0xfff1cf,.011);
scene.add(new T.HemisphereLight(0xfffbf2,0x9eabc8,1.95));
let sun=new T.DirectionalLight(0xffedc1,2.05);sun.position.set(8,10,-5);scene.add(sun);
function group(parent,x=0,y=0,z=0){let o=new T.Group();o.position.set(x,y,z);parent.add(o);return o}
const mats=new Map(),shapes=new Map();
function paint(c){
 if(c.isMaterial)return c;
 if(!mats.has(c))mats.set(c,new T.MeshLambertMaterial({color:c,flatShading:true}));return mats.get(c)
}
function shape(k,fn){if(!shapes.has(k))shapes.set(k,fn());return shapes.get(k)}
function put(parent,geo,color,x,y,z,w=1,h=1,d=1){
 let m=new T.Mesh(geo,paint(color));m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m
}
const cube=new T.BoxGeometry(1,1,1),rockGeo=new T.DodecahedronGeometry(1,0),gemGeo=new T.OctahedronGeometry(1);
const box=(g,c,x,y,z,w,h,d)=>put(g,cube,c,x,y,z,w,h,d);
const stone=(g,c,x,y,z,w,h=w,d=w)=>put(g,rockGeo,c,x,y,z,w,h,d);
function tube(g,c,x,y,z,b,t,h,n=9){
 let r=t/b;return put(g,shape('c'+n+':'+r.toFixed(3),()=>new T.CylinderGeometry(r,1,1,n)),c,x,y,z,b,h,b)
}
function link(g,c,from,to,r,s=r,n=7){
 const a=new T.Vector3(...from),b=new T.Vector3(...to),v=b.clone().sub(a),m=tube(g,c,...a.lerp(b,.5).toArray(),r,s,v.length(),n);
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),v.normalize());return m
}
function basic(c){return new T.MeshBasicMaterial({color:c})}
function ring(g,c,x,y,z,r,w=.035){
 let m=put(g,shape('r'+w,()=>new T.TorusGeometry(1,w,5,48)),c,x,y,z,r,r,r);return m
}
const baked=new T.MeshLambertMaterial({vertexColors:true,flatShading:true});
function merge(g){
 // Bake static parts into one indexed draw. Moving limbs and mechanisms stay independent.
 g.updateWorldMatrix(true,true);
 const inv=g.matrixWorld.clone().invert(),mat=new T.Matrix4(),norm=new T.Matrix3(),v=new T.Vector3();
 let positions=[],normals=[],colors=[],indices=[];
 g.traverse(o=>{
  if(!o.isMesh)return;
  mat.multiplyMatrices(inv,o.matrixWorld);norm.getNormalMatrix(mat);
  const a=o.geometry.attributes,idx=o.geometry.index,base=positions.length/3,c=o.material.color;
  for(let i=0;i<a.position.count;i++){
   v.fromBufferAttribute(a.position,i).applyMatrix4(mat);positions.push(v.x,v.y,v.z);
   v.fromBufferAttribute(a.normal,i).applyNormalMatrix(norm);normals.push(v.x,v.y,v.z);
   if(a.color)colors.push(a.color.getX(i),a.color.getY(i),a.color.getZ(i));else colors.push(c.r,c.g,c.b);
  }
  if(idx){for(let i=0;i<idx.count;i++)indices.push(base+idx.getX(i))}
  else for(let i=0;i<a.position.count;i++)indices.push(base+i)
 });
 let geo=new T.BufferGeometry();
 for(const [name,arr] of [['color',colors],['normal',normals],['position',positions]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
 geo.setIndex(indices);g.clear();let m=new T.Mesh(geo,baked);g.add(m);return m
}
const shadowMat=new T.MeshBasicMaterial({transparent:true,opacity:.29,color:0x122e3b,depthWrite:false});
function shade(g,x,y,z,r,d=r){
 const o=put(g,shape('disc',()=>new T.CircleGeometry(1,16)),shadowMat,x,y,z,r,d,1);o.rotation.x=-PI/2;return o
}
const gold=0xffb73b,ink=0x10243b,blue=0x175370,leather=0x6f3622,cloth=0xed4518,linen=0xffebbb;
function walker(){
 const g=group(scene),body=group(g),armor=group(body),head=group(body,0,1.54,0);
 // Short split traveling coat, brass piping, scarf and a reed hat.
 tube(armor,ink,0,.98,0,.36,.245,.64);tube(armor,blue,0,1.2,0,.245,.36,.53);
 tube(armor,gold,0,.72,0,.355,.35,.052);tube(armor,leather,0,.98,0,.335,.32,.153);
 box(armor,gold,0,.99,.326,.15,.115,.05);
 box(armor,leather,-.26,.92,.18,.21,.24,.19);box(armor,0xbb6530,-.26,.99,.22,.225,.09,.16);
 link(armor,leather,[-.19,1,.23],[.26,1.44,.16],.071);
 tube(armor,0x981f21,0,1.45,0,.36,.32,.14);
 tube(armor,cloth,0,1.53,0,.345,.38,.12);
 stone(armor,cloth,-.16,1.49,.285,.145,.12,.1);
 merge(armor);
 stone(head,0xb76239,0,.21,0,.29,.34,.292);stone(head,ink,0,.295,.062,.34,.33,.34);
 for(let j=-1;j<=1;j+=2){
  box(head,ink,.105*j,.19,-.263,.05,.07,.03);
  stone(head,ink,.225*j,.17,-.055,.096,.155,.14)
 }
 tube(head,0x6f3723,0,.39,0,.605,.60,.044,16);
 tube(head,0xd88a32,0,.51,0,.615,.295,.215,16);
 tube(head,0xffcf63,0,.404,0,.625,.61,.038,16);
 tube(head,0xf5b34a,0,.69,0,.302,.05,.19,16);
 tube(head,0x943326,0,.61,0,.33,.287,.071,16);
 for(let i=0;i<12;i++){let a=i*TAU/12;link(head,0xffc956,[sin(a)*.59,.43,cos(a)*.59],[sin(a)*.30,.61,cos(a)*.30],.011,.008,4)}
 link(head,ink,[.25,.64,.02],[.44,.94,.19],.04,.014);
 stone(head,0x009a96,.408,.895,.17,.071,.18,.05).rotation.z=-.5;
 head.rotation.x=.09;merge(head);
 const scarf=group(body,-.15,1.49,.34);
 let ribbons=[];
 for(let j=0;j<2;j++){
  let q=group(scarf,0,j*-.04,0);q.rotation.y=-.28-.25*j;ribbons[j]=[];
  for(let k=0;k<(j?3:5);k++){
   let seg=group(q,0,0,k?.244:0);box(seg,k===3?0xff9223:cloth,0,0,.124,.19-j*.065-k*.011,.04,.26);
   ribbons[j].push(seg);q=seg
  }
 }
 const legs=[],arms=[];
 for(const s of [-1,1]){
  const l=group(body,s*.166,.8,0);legs.push(l);
  tube(l,ink,0,-.212,0,.12,.157,.445);
  tube(l,leather,0,-.543,0,.098,.126,.35);
  tube(l,0xbc7640,0,-.42,0,.133,.13,.055);
  box(l,0x492a25,0,-.709,-.043,.224,.17,.339);
  box(l,ink,0,-.772,-.043,.232,.056,.35);merge(l);
  const a=group(body,s*.335,1.355,0);arms.push(a);
  stone(a,blue,0,-.06,0,.16,.19,.18);
  tube(a,linen,0,-.195,0,.104,.115,.192);
  tube(a,leather,0,-.355,-.046,.086,.124,.26).rotation.x=.29;
  tube(a,gold,0,-.455,-.08,.095,.108,.053);
  stone(a,ink,0,-.54,-.1,.11);merge(a)
 }
 const sword=group(arms[1],0,-.55,-.1);
 tube(sword,leather,0,0,0,.045,.045,.48);
 tube(sword,gold,0,-.23,0,.069,.075,.095);
 box(sword,gold,0,.23,0,.102,.08,.42);
 box(sword,0xbdf8ff,0,.83,0,.059,1.18,.135);box(sword,0x408bad,-.028,.88,.045,.039,1.17,.08);
 tube(sword,0xf1feff,0,1.505,0,.089,0,.21,4);merge(sword);sword.rotation.x=-1.68;
 const shield=group(arms[0],-.13,-.36,-.13);
 for(let [x,r,c] of [[0,.415,gold],[-.045,.35,blue],[-.077,.19,gold],[-.099,.14,0x44d9ce]]){
  tube(shield,c,x,0,0,r,r,.06,10).rotation.z=PI/2
 }
 merge(shield);
 const hand=new T.Vector3(0,-.55,-.1).normalize(),upAxis=new T.Vector3(0,1,0);
 const axis=new T.Vector3(),armQ=new T.Quaternion(),bladeQ=new T.Quaternion(),invQ=new T.Quaternion();
 function pose(t,run,up,slash,block,roll,side){
  let step=sin(t*12)*run,cut=sin(PI*slash);
  body.position.y=.04*Math.abs(step)+up*.09+roll*.22;
  body.rotation.x=-.13*run-.22*cut-.38*roll;
  body.rotation.y=step*.12+side*cut*.75;
  head.rotation.y=-step*.18;legs[0].rotation.x=step*.8+up*.85;legs[1].rotation.x=-step*.8-up*.57;
  arms[0].rotation.x=block?1.43:-step*.55+.18;arms[0].rotation.y=block?-1.15:0;
  const arm=arms[1];
  arm.rotation.set(step*.45+.2,-.52,.23);
  sword.rotation.set(-1.88+.64*run,0,0);
  if(slash>0){
   // Wind up, cut across the body, then bring the weapon back to the hip.
   const fade=clamp(Math.min(slash/.16,(1-slash)/.22),0,1);
   const swing=side*(1.18-2.36*clamp((slash-.16)/.62,0,1));
   body.rotation.y=mix(body.rotation.y,-.29*swing,fade);
   body.rotation.x=mix(body.rotation.x,-.045,fade);
   axis.set(.69*sin(swing)-.21,-.28,-cos(.7*swing)).normalize();
   armQ.setFromUnitVectors(hand,axis);
   arm.quaternion.slerp(armQ,fade);
   axis.set(sin(swing),-.14+.18*side*swing,-cos(swing)).normalize();
   bladeQ.setFromUnitVectors(upAxis,axis).premultiply(invQ.copy(armQ).invert());
   sword.quaternion.slerp(bladeQ,fade)
  }
  ribbons.forEach((row,j)=>row.forEach((part,k)=>{
   part.rotation.x=(k===0?.48-.46*run:0)+sin(t*5-k*.86+j)*.20;
   part.rotation.y=sin(t*4-k*.77)*.16-(k?0:.46)
  }))
 }
 function blade(base,tip){
  sword.updateWorldMatrix(true,false);
  base.set(0,.23,0).applyMatrix4(sword.matrixWorld);
  tip.set(0,1.61,0).applyMatrix4(sword.matrixWorld)
 }
 return {g,pose,blade}
}
function monster(type){
 const boss=type==='king',fly=type==='kite',g=group(scene),b=group(g),limbs=[];
 const shell=type==='iron'?0x1c698a:boss?0x622350:fly?0x483ba2:0xca3725;
 const tip=boss?0xff6632:fly?0x37f5e0:0xff9634;
 if(fly){
  stone(b,shell,0,.4,0,.47,.37,1);link(b,ink,[0,.42,.36],[0,.35,1.78],.15,.02);
  for(const s of [-1,1]){
   const fin=group(g,s*.24,.45,.05);limbs.push(fin);
   stone(fin,shell,s*.56,0,0,.92,.12,.6);
   link(fin,tip,[s*.29,0,-.4],[s*1.74,.11,.5],.115,.01);merge(fin)
  }
 }else{
  stone(b,0x25253d,0,.5,0,.87,.37,.74);stone(b,shell,0,.72,.05,.95,.51,.86);
  for(let j=-1;j<=1;j++)tube(b,tip,.39*j,1.13-.11*Math.abs(j),.08,.15,0,boss?.65:.28,5);
  for(let s of [-1,1]){
   for(let j=-1;j<=1;j++){
    link(b,ink,[s*.45,.6,j*.37],[s*.98,.48,j*.62],.116,.09);
    link(b,shell,[s*.98,.48,j*.62],[s*1.13,.01,j*.74],.127,.042)
   }
   const arm=group(g,s*.61,.52,-.24);limbs.push(arm);
   link(arm,ink,[0,0,0],[s*.5,.12,-.55],.135);
   stone(arm,shell,s*.55,.17,-.69,.36,.335,.4);
   for(let k of [-1,1])link(arm,tip,[s*.55,.18+k*.18,-.79],[s*.46,.18+k*.103,-1.25],.142,.01);
   merge(arm)
  }
 }
 for(const s of [-1,1]){
  stone(b,ink,s*.24,fly?.51:.86,-.62,.166,.19,.185);stone(b,0xffdb5b,s*.24,fly?.51:.86,-.752,.107,.11,.095)
 }
 merge(b);const core=put(g,gemGeo,basic(0xffb639),0,fly?.32:.58,-.81,.126,.19,.12);
 return {g,pose(t,wind,strike,stun){
  g.rotation.z=stun?.21*sin(t*32):0;
  b.position.y=.032*sin(t*6)-wind*.14;
  core.material.color.setHex(stun?0x55ffff:wind>.52?0xff431f:0xffce4a);
  limbs.forEach((o,i)=>{o.rotation.x=fly?0:wind*.95-strike*.43+.065*sin(t*6+i);o.rotation.z=(i?1:-1)*(fly?sin(t*5)*.45:wind*.44)})
 }}
}
