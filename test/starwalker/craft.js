'use strict';
const T=THREE, PI=Math.PI,TAU=2*PI, sin=Math.sin,cos=Math.cos;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(x,y,k)=>x+(y-x)*k;
let seed=80877;
function rand(a=0,b=1){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return mix(a,b,seed/4294967296)}
const pick=a=>a[Math.floor(rand()*a.length)], $=s=>document.getElementById(s);
const scene=new T.Scene(),camera=new T.PerspectiveCamera(51,1,.095,910);
let renderer;
try{renderer=new T.WebGLRenderer({canvas:$('realm'),antialias:true,powerPreference:'high-performance',alpha:false})}
catch(err){$('brand').innerHTML='<h2>需要开启图形加速</h2>请用支持 WebGL 的 Edge 或 Chrome 打开。';throw err}
renderer.outputColorSpace=T.SRGBColorSpace;
renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;
scene.background=new T.Color(0xffebc3);scene.fog=new T.FogExp2(0xffe5d1,.00335);
scene.add(new T.HemisphereLight(0xfffaff,0x939ed9,1.79));
let sun=new T.DirectionalLight(0xffedcc,2.02);sun.position.set(8,10,-5);scene.add(sun);
function group(parent,x=0,y=0,z=0){let o=new T.Group();o.position.set(x,y,z);parent.add(o);return o}
const mats=new Map(),shapes=new Map(),clothMats=new Map();
// Painted materials live in one atlas: cloth weave with folds, leather grain and
// stitches, brushed brass, plaited straw, weathered stone, skin, gem, fur, wood,
// canvas and steel. Colour comes from the vertex tint, detail from the picture.
const tileKinds=['cloth','linen','leather','brass','straw','stone','skin','gem','fur','wood','canvas','steel'];
const tileIndex=new Map();tileKinds.forEach((k,i)=>tileIndex.set(k,i));
// One embedded painted sheet. Per-material views share its image and GPU storage.
const INSET=.018, tileTextures=[];
const atlasTexture=new T.TextureLoader().load(window.starInk.pigments,source=>{
 for(const t of tileTextures)if(t){t.image=source.image;t.needsUpdate=true}
});
atlasTexture.colorSpace=T.SRGBColorSpace;atlasTexture.anisotropy=1;
function atlas(){return atlasTexture}
function tileTexture(i){
 if(tileTextures[i])return tileTextures[i];
 const t=atlas().clone();
 t.offset.set(((i%4)+INSET)/4,1-(Math.floor(i/4)+1-INSET)/4);
 t.repeat.setScalar((1-2*INSET)/4);
 tileTextures[i]=t;return t
}
const tileOverrides=new Map([
 [0xffb73b,'brass'],[0xffcf63,'brass'],[0xffdb89,'brass'],[0xe9a64b,'brass'],[0xd79858,'brass'],[0xd9a441,'brass'],
 [0xffebbb,'linen'],[0xffffff,'linen'],[0xf5e6c8,'linen'],
 [0xffb57b,'skin'],[0xfb975a,'skin'],[0xa35032,'leather'],
 [0x6f3723,'straw'],[0x473677,'cloth'],[0x684da3,'cloth'],[0x8466bd,'cloth'],[0x312048,'cloth'],
 [0xbdf8ff,'gem'],[0x56ffff,'gem'],[0x4ceade,'gem'],[0x44d9ce,'gem'],[0xcafffe,'gem'],[0x72ffec,'gem'],[0x5ed3cd,'gem'],
 [0x175370,'cloth'],[0x10243b,'cloth'],[0x295372,'cloth']
]);
function tileFor(c){
 const o=tileOverrides.get(c);
 if(o)return tileIndex.get(o);
 const col=new T.Color(c),hsl={};col.getHSL(hsl);
 const h=hsl.h*360,s=hsl.s,l=hsl.l;
 if(l<.14)return tileIndex.get('cloth');
 if(h<=32&&l>=.66&&s>.4)return tileIndex.get('skin');
 if(h>=32&&h<=60&&s>.35&&l>=.38)return tileIndex.get('brass');
 if(h<=48&&l<.56&&s>.3)return tileIndex.get('leather');
 if(s<.18&&l>.78)return tileIndex.get('linen');
 if(h>=145&&h<=205&&s>.45&&l>=.5)return tileIndex.get('gem');
 if(h>=20&&h<=45&&s>.5&&l>=.5)return tileIndex.get('wood');
 return tileIndex.get('cloth')
}
function paint(c){
 if(c.isMaterial)return c;
 if(!mats.has(c)){
  const k=tileFor(c),t=tileTexture(k);
  const m=new T.MeshLambertMaterial({color:c,map:t,flatShading:false});
  m.userData.base=c;m.userData.tile=k;mats.set(c,m)
 }
 return mats.get(c)
}
const tileMats=new Map();
function paintTile(c,tile){
 const k=c+'@'+tile;
 if(tileMats.has(k))return tileMats.get(k);
 const t=tileTexture(tile);
 const m=new T.MeshLambertMaterial({color:c,map:t,flatShading:false});
 m.userData.base=c;m.userData.tile=tile;tileMats.set(k,m);return m
}
function tubeT(g,c,x,y,z,b,t,h,n=9,tile=4){
 const m=tube(g,c,x,y,z,b,t,h,n);m.material=paintTile(c,tile);return m
}
function clothMaterial(c){
 if(!clothMats.has(c))clothMats.set(c,new T.MeshLambertMaterial({map:tileTexture(10),color:c,side:T.DoubleSide}));
 return clothMats.get(c)
}
// A canvas tent is a real cone with sagging sides, a sewn door flap and ropes.
function tent(parent,x,z,r,h,c,rot=0){
 const g=group(parent,x,0,z);g.rotation.y=rot;
 const geo=new T.CylinderGeometry(.06,r,h,11,4,false);
 const p=geo.attributes.position;
 for(let i=0;i<p.count;i++){
  const y=p.getY(i),k=(y+h/2)/h;
  const sag=1-.10*sin(PI*k)-.03*sin(k*PI*3);
  p.setX(i,p.getX(i)*sag);p.setZ(i,p.getZ(i)*sag)
 }
 geo.computeVertexNormals();
 const uv=geo.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*3.2,uv.getY(i)*1.7);
 const mesh=new T.Mesh(geo,clothMaterial(c));
 mesh.position.y=h/2;mesh.castShadow=true;g.add(mesh);
 // Fold creases running apex to hem, a canvas skirt at the ground line and a
 // pole poking through the peak.
 const slope=Math.hypot(r*.94,h);
 for(let i=0;i<11;i++){
  const a=i*TAU/11+PI/11,bx=sin(a)*r*.94,bz=cos(a)*r*.94;
  const cr=new T.Mesh(new T.CylinderGeometry(.016,.034,slope*.97,4),clothMaterial(0x5b2431));
  cr.position.set(bx*.5,h*.5,bz*.5);
  cr.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-bx,h,-bz).normalize());
  cr.castShadow=true;g.add(cr)
 }
 const skirt=new T.Mesh(new T.CylinderGeometry(r*1.03,r*1.13,h*.10,11,1,true),clothMaterial(0x4d1f2b));
 skirt.position.y=h*.055;skirt.material.side=T.DoubleSide;g.add(skirt);
 const pole=new T.Mesh(new T.CylinderGeometry(.03,.03,h*.34,6),paint(0x8a6a45));
 pole.position.y=h*.98;g.add(pole);
 // Door flap turned toward the camp centre.
 const door=new T.Mesh(new T.CircleGeometry(r*.42,10,PI*.16,PI*.68),clothMaterial(0x3a1820));
 door.position.set(-r*.62,h*.30,0);door.rotation.y=-PI/2;door.rotation.x=.06;g.add(door);
 for(const s of [-1,1]){
  const rope=new T.Mesh(new T.CylinderGeometry(.022,.022,h*.92,4),paint(0xdcc9a2));
  rope.position.set(s*r*.30,h*.62,s*r*.30);rope.rotation.z=s*.42;rope.rotation.x=s*.13;g.add(rope)
 }
 put(g,gemGeo,gold,0,h+.16,0,.13,.26,.13);
 return g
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
const baked=new T.MeshLambertMaterial({vertexColors:true,map:atlas(),flatShading:false});
function merge(g){
 // Bake static parts into one indexed draw. Moving limbs and mechanisms stay independent.
 // Object-space UVs let the brush grain follow every baked shape.
 g.updateWorldMatrix(true,true);
 const inv=g.matrixWorld.clone().invert(),mat=new T.Matrix4(),norm=new T.Matrix3();
 const pos=new T.Vector3(),nor=new T.Vector3();
 let positions=[],normals=[],colors=[],uvs=[],indices=[];
 // Hand-painted shading: every part gets a top-lit gradient plus a darker
 // underside, so flat colour blocks read as painted volume.
 const bb=new T.Box3().setFromObject(g);
 const y0=bb.min.y,ys=Math.max(bb.max.y-bb.min.y,.001);
 g.traverse(o=>{
  if(!o.isMesh)return;
  mat.multiplyMatrices(inv,o.matrixWorld);norm.getNormalMatrix(mat);
  const a=o.geometry.attributes,idx=o.geometry.index,base=positions.length/3;
  const bcol=o.material.userData&&o.material.userData.base!=null?new T.Color(o.material.userData.base):o.material.color;
  const tid=(o.userData.tile!=null)?o.userData.tile:((o.material.userData&&o.material.userData.tile!=null)?o.material.userData.tile:tileFor(bcol.getHex()));
  const tu=tid%4,tv=Math.floor(tid/4);
  for(let i=0;i<a.position.count;i++){
   pos.fromBufferAttribute(a.position,i).applyMatrix4(mat);positions.push(pos.x,pos.y,pos.z);
   nor.fromBufferAttribute(a.normal,i).applyNormalMatrix(norm).normalize();normals.push(nor.x,nor.y,nor.z);
   // Each part keeps its own UVs through batching, even if it is an integer number of metres wide.
   const u=a.uv?clamp(a.uv.getX(i),0,1):.5+.49*sin(pos.x+pos.z);
   const v=a.uv?clamp(a.uv.getY(i),0,1):.5+.49*sin(pos.y);
   uvs.push((tu+INSET+u*(1-2*INSET))/4,1-(tv+1-INSET-v*(1-2*INSET))/4);
   if(a.color)colors.push(a.color.getX(i),a.color.getY(i),a.color.getZ(i));else colors.push(bcol.r,bcol.g,bcol.b);
   const kk=colors.length-3;
   const t=clamp((pos.y-y0)/ys,0,1);
   const sh=(0.86+0.20*t)*(1+0.13*Math.max(0,nor.y)-0.17*Math.max(0,-nor.y));
   colors[kk]*=sh;colors[kk+1]*=sh;colors[kk+2]*=sh
  }
  if(idx){for(let i=0;i<idx.count;i++)indices.push(base+idx.getX(i))}
  else for(let i=0;i<a.position.count;i++)indices.push(base+i)
 });
 let geo=new T.BufferGeometry();
 for(const [name,arr,n] of [['color',colors,3],['normal',normals,3],['position',positions,3],['uv',uvs,2]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,n));
 geo.setIndex(indices);g.clear();let m=new T.Mesh(geo,baked);g.add(m);return m
}
// Drawn ink edge: back faces pushed outward in screen space so actors read as
// illustration rather than stacked solids.
const inkMat=new T.MeshBasicMaterial({color:0x1c1026,side:T.BackSide});
inkMat.onBeforeCompile=s=>{
 s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
  vec4 mvPosition=vec4(transformed,1.0);mvPosition=modelViewMatrix*mvPosition;
  mvPosition.xyz+=normalize(normalMatrix*normal)*.0031*max(-mvPosition.z,.4);
  gl_Position=projectionMatrix*mvPosition;`)
};
function inkEdge(g,scale=1){
 const targets=[];
 g.traverse(o=>{if(o.isMesh&&!o.userData.inked&&!o.material.transparent&&!o.material.isMeshBasicMaterial&&o.geometry.attributes.position.count>24)targets.push(o)});
 for(const o of targets){
  const m=new T.Mesh(o.geometry,inkMat);
  if(scale!==1)m.scale.setScalar(scale);
  m.castShadow=m.receiveShadow=false;m.renderOrder=-1;o.userData.inked=1;o.add(m)
 }
 return g
}
/* 落地影原来是一块 16 段纯色硬边圆片（opacity .29），在明亮草地上要么看不见、
   要么像一块脏斑。改成径向渐变的柔边落影：中心略深、边缘收到全透明，人才像踩在地上。 */
const shadowTex=(()=>{
 const c=document.createElement('canvas');c.width=c.height=64;
 const g2=c.getContext('2d');
 const rg=g2.createRadialGradient(32,32,1.5,32,32,32);
 // 中心压到近乎全实、外圈才快速淡出：影子在明亮的草地上才立得住，
 // 之前 0.46 处就掉到 .58，整块淡得跟草纹混在一起。
 rg.addColorStop(0,'rgba(255,255,255,.98)');
 rg.addColorStop(.34,'rgba(255,255,255,.86)');
 rg.addColorStop(.62,'rgba(255,255,255,.52)');
 rg.addColorStop(.84,'rgba(255,255,255,.16)');
 rg.addColorStop(1,'rgba(255,255,255,0)');
 g2.fillStyle=rg;g2.fillRect(0,0,64,64);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t
})();
const shadowMat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity:.76,color:0x122e3b,depthWrite:false});
function shade(g,x,y,z,r,d=r){
 const o=put(g,shape('disc',()=>new T.PlaneGeometry(2,2)),shadowMat,x,y,z,r,d,1);o.rotation.x=-PI/2;return o
}
const gold=0xffb73b,ink=0x10243b,blue=0x175370,leather=0x6f3622,cloth=0xc32544,linen=0xffebbb;
function walker(){
 const {g,body,head,legs,knees,arms,sword,shield,focusGem,ribbons}=inkwork.traveller();
 const hand=new T.Vector3(0,-.55,-.1).normalize(),upAxis=new T.Vector3(0,1,0);
 const axis=new T.Vector3(),armQ=new T.Quaternion(),bladeQ=new T.Quaternion(),invQ=new T.Quaternion();
 function pose(t,run,up,slash,block,roll,side){
  let step=sin(t*12)*run,cut=sin(PI*slash);
  body.position.y=.028*Math.abs(step)+up*.09+roll*.22+.007*sin(t*2.57);
  body.rotation.x=-.13*run-.22*cut-.38*roll;
  body.rotation.y=step*.12+side*cut*.75;
  head.rotation.y=-step*.18;legs[0].rotation.x=step*.8+up*.85;legs[1].rotation.x=-step*.8-up*.57;
  for(let i=0;i<2;i++){
   const bend=Math.max(0,sin(t*12+(i?PI:0)+1.38))*run*.74+.41*up;
   knees[i].rotation.x=-bend;
   legs[i].rotation.x=legs[i].rotation.x*.76+bend*.48;
   legs[i].rotation.z=P.mounted&&g===hero.g?(i?1:-1)*.61:0;
   if(P.mounted&&g===hero.g)legs[i].rotation.x=.53
  }
  shield.rotation.y=block?-.93:-.48;
  arms[0].rotation.z=0;arms[0].rotation.x=block?1.43:-step*.55+.18;arms[0].rotation.y=block?-1.15:0;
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
   part.rotation.x=(k===0?1.14-.96*run:0)+sin(t*5-k*.86+j)*.20;
   part.rotation.y=sin(t*4-k*.77)*.16-(k?0:.46)
  }))
 }
 function blade(base,tip){
  sword.updateWorldMatrix(true,false);
  base.set(0,.23,0).applyMatrix4(sword.matrixWorld);
  tip.set(0,1.61,0).applyMatrix4(sword.matrixWorld)
 }
 return {g,pose,blade,focusGem,body,arms,legs,knees}
}
