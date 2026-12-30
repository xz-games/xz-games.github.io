'use strict';
function makeStudio(canvas){
const T=THREE, PI=Math.PI, tau=PI*2, vec=(...v)=>new T.Vector3(...v);
const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
const scene=new T.Scene(), camera=new T.PerspectiveCamera(36,1,.08,340);
const small=matchMedia('(pointer:coarse)').matches;
const hemi=new T.HemisphereLight(0xfffaff,0x899bb0,1.85);
scene.add(hemi);
const sun=new T.DirectionalLight(0xfff1db,2.3);
sun.castShadow=true;sun.shadow.mapSize.setScalar(small?1024:2048);
Object.assign(sun.shadow.camera,{left:-7,right:7,top:7,bottom:-7,near:.2,far:45});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.0003;sun.shadow.normalBias=.015;
scene.add(sun,sun.target);
const rim=new T.DirectionalLight(0xaaddff,1.15);rim.position.set(4,4,6);scene.add(rim);
const iron=0x273540,rubber=0x182027,edge=0x435361,ink=0x10181d,silver=0xb6c7cb,nickel=0x7d929f,copper=0xdb7235,gold=0xffb618,red=0xde4034,white=0xf7f5dc,teal=0x1c8987;
const materials=new Map(),geometry=new Map();
function geo(k,make){if(!geometry.has(k))geometry.set(k,make());return geometry.get(k)}
function mat(c){
 if(typeof c==='object')return c;
 if(!materials.has(c))materials.set(c,new T.MeshPhongMaterial({color:c,specular:c===rubber?0x090a0b:0x333634,shininess:29}));
 return materials.get(c)
}
const unlit=c=>new T.MeshBasicMaterial({color:c}), lamp=unlit(0xfff7c5),signal=unlit(0xff3929),cyan=unlit(0x5ffff4);
function place(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
const group=(p,...a)=>place(p,new T.Group(),...a);
function dynamic(p,...a){let d=group(p,...a);d.userData.live=true;return d}
function mesh(p,g,c,...xyz){
 let o=place(p,new T.Mesh(g,mat(c)),...xyz);
 o.castShadow=o.receiveShadow=!o.material.isMeshBasicMaterial;return o
}
function box(p,c,w,h,d,x=0,y=0,z=0,b=0){
 if(!b){let o=mesh(p,geo('box',()=>new T.BoxGeometry()),c,x,y,z);o.scale.set(w,h,d);return o}
 const g=geo([w,h,d,b].join(),()=>{
  const k=Math.min(b,w*.46,h*.46,d*.46),a=new T.BoxGeometry(w,h,d,3,3,3),attr=a.attributes.position,n=a.attributes.normal;
  const max=vec(w/2-k,h/2-k,d/2-k),min=max.clone().negate();
  for(let i=0;i<attr.count;i++){
   const v=vec().fromBufferAttribute(attr,i);
   for(const axis of ['x','y','z'])if(Math.abs(v[axis])<max[axis]*.95)v[axis]=Math.sign(v[axis])*max[axis];
   const core=v.clone().clamp(min,max),normal=v.sub(core).normalize();
   attr.setXYZ(i,...core.addScaledVector(normal,k).toArray());n.setXYZ(i,...normal.toArray())
  }
  return a
 });return mesh(p,g,c,x,y,z)
}
function cyl(p,c,r,h,x,y,z,axis='y',n=20,r2=r){
 let o=mesh(p,geo('c'+[n,r2/r].join(),()=>new T.CylinderGeometry(1,r2/r,1,n)),c,x,y,z);
 o.scale.set(r,h,r);if(axis==='x')o.rotation.z=-PI/2;if(axis==='z')o.rotation.x=PI/2;return o
}
function link(p,c,r,a,b,n=10){
 const A=vec(...a),B=vec(...b),v=B.clone().sub(A);
 const o=cyl(p,c,r,v.length(),...A.add(B).multiplyScalar(.5).toArray(),'y',n);
 o.quaternion.setFromUnitVectors(vec(0,1,0),v.normalize());return o
}
function hoop(p,c,r,t,x,y,z,axis='z',n=32){
 const o=mesh(p,geo('h'+[r,t,n].join(),()=>new T.TorusGeometry(r,t,8,n)),c,x,y,z);
 if(axis==='x')o.rotation.y=PI/2;if(axis==='y')o.rotation.x=PI/2;return o
}
function bolt(p,x,y,z,axis='z',r=.045){return cyl(p,silver,r,.04,x,y,z,axis,6)}
// Bake static solids per moving subassembly. Leave joints as separate transforms.
const solid=new T.MeshPhongMaterial({vertexColors:true,shininess:35,specular:0x272b2e});
function bake(root){
 const shapes=[];
 function visit(o,m){
  if(o.userData.live){bake(o);return}
  o.updateMatrix();const local=m.clone().multiply(o.matrix);
  if(o.isMesh&&o.material.isMeshPhongMaterial&&!o.material.map&&!o.material.vertexColors)shapes.push([o,local]);
  else for(const ch of o.children.slice())visit(ch,local)
 }
 for(const o of root.children.slice())visit(o,new T.Matrix4());
 if(!shapes.length)return;
 let count=0,idx=0;
 for(const [o] of shapes){const g=o.geometry;count+=g.attributes.position.count;idx+=g.index?g.index.count:g.attributes.position.count}
 const pos=new Float32Array(count*3),norm=new Float32Array(count*3),col=new Float32Array(count*3),inds=new (count>65535?Uint32Array:Uint16Array)(idx);
 const v=vec(),nm=new T.Matrix3();let j=0,i=0;
 for(const [o,m] of shapes){
  const g=o.geometry,a=g.attributes;nm.getNormalMatrix(m);
  for(let k=0;k<(g.index?g.index.count:a.position.count);k++)inds[i++]=j+(g.index?g.index.getX(k):k);
  for(let k=0;k<a.position.count;k++,j++){
   v.fromBufferAttribute(a.position,k).applyMatrix4(m).toArray(pos,j*3);
   v.fromBufferAttribute(a.normal,k).applyNormalMatrix(nm).toArray(norm,j*3);
   o.material.color.toArray(col,j*3);
  }
  o.removeFromParent()
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(norm,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.setIndex(new T.BufferAttribute(inds,1));g.userData.baked=true;mesh(root,g,solid)
}
function discard(o){o.traverse(m=>{if(m.geometry?.userData.baked)m.geometry.dispose()});o.removeFromParent()}
function texture(w,h,draw){
 let cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),w,h);
 const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;t.wrapS=t.wrapT=T.RepeatWrapping;return t
}
const shadowTex=texture(128,128,c=>{let g=c.createRadialGradient(64,64,0,64,64,64);g.addColorStop(0,'#16232a');g.addColorStop(.52,'#16232a96');g.addColorStop(1,'#16232a00');c.fillStyle=g;c.fillRect(0,0,128,128)});
const shadeMat=new T.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,opacity:.74});
function plate(p,m,w,d,x,y,z){
 const o=mesh(p,geo('plane',()=>new T.PlaneGeometry(1,1)),m,x,y,z);o.scale.set(w,d,1);o.rotation.x=-PI/2;o.receiveShadow=true;o.castShadow=false;return o
}
function decal(txt,bg,fg,sz=130){
 const k=[txt,bg,fg,sz].join();
 if(!materials.has(k))materials.set(k,new T.MeshBasicMaterial({map:texture(512,192,c=>{
 c.fillStyle=bg;c.fillRect(0,0,512,192);c.font='italic 1000 '+sz+'px Arial';c.textAlign='center';c.textBaseline='middle';c.fillStyle=fg;c.fillText(txt,256,103,488)
 })}));return materials.get(k)
}
function sign(p,m,w,h,x,y,z,rot=0){let t=mesh(p,geo('plane',()=>new T.PlaneGeometry(1,1)),m,x,y,z);t.scale.set(w,h,1);t.rotation.y=rot;return t}
const car=group(scene),unit=group(car),ghostMat=new T.MeshPhongMaterial({color:0x57fff5,emissive:0x0c737f,transparent:true,opacity:.55,depthWrite:false});
let cfg={},pieces={},live=[],ghost='',tone=gold,showcase=false;
const pos={
 left:[-.94,.93,0],right:[.94,.93,0],nose:[0,.98,-2.58],tail:[0,.98,2.58],front:[0,.7,-1.96],rear:[0,.7,1.96],
 lf:[-1.47,.7,-1.96],rf:[1.47,.7,-1.96],lr:[-1.47,.7,1.96],rr:[1.47,.7,1.96],
 block:[-.36,1.43,-1.59],crank:[-.36,1.32,-1.6],rod:[-.36,1.6,-1.6],piston:[-.36,1.92,-1.6],head:[-.36,2.16,-1.6],fly:[-.36,1.32,-.86],
 input:[-.36,1.32,-.12],output:[.36,1.32,-.12],pin1:[-.36,1.32,-.47],gear1:[.36,1.32,-.47],pin2:[-.36,1.32,.24],gear2:[.36,1.32,.24],
 dog:[.36,1.32,-.12],shaft:[.25,1,1.27],rack:[0,.75,-1.57],steer:[-.46,1.94,.62],cab:[-.4,1.6,1.5],tool:[0,.9,-3.8]
};
function wheel(p,side,tread){
 const swivel=dynamic(p),spin=dynamic(swivel);
 cyl(spin,rubber,.638,.54,0,0,0,'x',40);
 for(let i=0;i<26;i++){
  const a=i*tau/26;
  for(let s of [-1,1]){
   let b=group(spin);b.rotation.x=a;
   const lug=box(b,tread===2?0x253038:0x1f2a30,.286,tread===2?.115:.066,tread===2?.122:.144,s*.137,tread===2?.64:.662,0);
   lug.rotation.y=s*(tread===2?.39:.13)
  }
 }
 for(let s of [-1,1]){
  hoop(spin,rubber,.493,.13,s*.208,0,0,'x',36);
  cyl(spin,iron,.405,.047,s*.287,0,0,'x',36);
  hoop(spin,tone,.355,.032,s*.316,0,0,'x');
  hoop(spin,edge,.43,.019,s*.33,0,0,'x');
  cyl(spin,ink,.31,.03,s*.32,0,0,'x',24);
  for(let i=0;i<6;i++){
   let arm=group(spin);arm.rotation.x=i*PI/3;
   box(arm,nickel,.055,.23,.074,s*.342,.212,0).rotation.x=.2;
   bolt(arm,s*.38,.14,0,'x',.023)
  }
  cyl(spin,silver,.12,.092,s*.367,0,0,'x',8);cyl(spin,red,.073,.09,s*.393,0,0,'x',8)
 }
 return {swivel,spin}
}
function gear(p,N,c){
 const spin=dynamic(p),r=.018*N;
 cyl(spin,c,r-.019,.141,0,0,0,'z',N*2);
 for(let k=0;k<N;k++){let b=group(spin);b.rotation.z=tau*k/N;box(b,c,.054,.066,.145,0,r,0)}
 for(let s of [-1,1]){
  cyl(spin,iron,r*.64,.015,0,0,s*.074,'z');cyl(spin,c,.105,.052,0,0,s*.084,'z',12);
  for(let k=0;k<6;k++){
   const b=group(spin);b.rotation.z=tau*k/6;box(b,c,.045,r*.63,.022,0,r*.36,.084*s)
  }
 }
 cyl(spin,silver,.067,.245,0,0,0,'z',10);return spin
}
function part(id,opt,phantom){
 const p=pieces[id]=group(unit,...pos[id]);p.userData.slot=id;
 const [x,y,z]=pos[id],side=Math.sign(x);
 function anim(fn){live.push(fn)}
 function frame(a,b,c,r=.044,color=iron){link(p,color,r,a,b);if(c)link(p,color,r,b,c)}
 switch(id){
 case 'left':case 'right':
  box(p,iron,.22,.24,5.34,0,0,0,.035);
  box(p,tone,.245,.133,5.26,0,.023,0,.024);
  for(let j=-2.4;j<=2.45;j+=.4)bolt(p,side*.128,.02,j,'x',.034);
  box(p,edge,.27,.12,2.22,side*.097,-.16,0,.036);
  for(let j=-.85;j<1;j+=.17)box(p,ink,.18,.018,.056,side*.14,-.09,j);
  break;
 case 'nose':case 'tail':{
  const f=id==='nose'?-1:1;
  box(p,iron,2.19,.245,.24,0,0,0,.042);box(p,nickel,2.35,.15,.2,0,-.14,f*.16,.048);
  box(p,tone,2.02,.32,.27,0,.235,0,.056);
  if(f<0){
   box(p,iron,1.02,.295,.095,0,.24,-.15,.02);
   for(let i=-4;i<=4;i++)box(p,nickel,.04,.235,.05,i*.105,.24,-.21);
   for(let i of [-1,1]){
    cyl(p,iron,.219,.26,.77*i,.313,-.081,'z',16);cyl(p,silver,.18,.06,.77*i,.313,-.22,'z');cyl(p,lamp,.147,.035,.77*i,.313,-.266,'z');
    box(p,iron,.19,.252,.16,i*.98,-.11,-.23,.038)
   }
  }else{
   sign(p,decal('TW  07','#1b2a32','#ffbf27'),.62,.19,0,.235,.143);
   for(let i of [-1,1]){
    box(p,iron,.44,.2,.12,i*.696,.237,.13,.04);
    for(let k=0;k<3;k++)box(p,signal,.084,.119,.045,i*(.58+k*.12),.24,.193)
   }
  }break}
 case 'front':case 'rear':
  cyl(p,edge,.116,2.94,0,0,0,'x');
  if(id==='rear'){cyl(p,iron,.25,.43,0,0,0,'x',12);cyl(p,nickel,.186,.22,0,0,-.18,'z')}
  for(const s of [-1,1]){
   cyl(p,nickel,.152,.32,1.21*s,0,0,'x',10);
   frame([s*.46,.14,0],[s*1.32,.06,-.13],[s*.85,.15,-.42],.048);
   const spring=group(p,s*1.107,.19,0);spring.rotation.z=s*.36;
   cyl(spring,silver,.045,.51,0,0,0);for(let j=-3;j<=3;j++)hoop(spring,red,.093,.024,0,j*.062,0,'y',12)
  }break;
 case 'lf':case 'rf':case 'lr':case 'rr':{
  const {spin,swivel}=wheel(p,side,opt);
  anim(a=>{swivel.rotation.y=z<0?a.turn:0;spin.rotation.x=a.roll*(1+x*Math.tan(a.turn)/3.92)});break}
 case 'block':
  box(p,iron,.91,.14,1.33,0,-.25,0,.036);
  for(const s of [-1,1]){
   box(p,edge,1.84,.125,.12,.36,-.33,s*.53);
   box(p,tone,.13,.78,.11,-.32,.15,.595*s,.023);
   box(p,nickel,.72,.58,.085,0,.096,.62*s,.021);
   box(p,silver,.064,.12,1.25,.314*s,.46,0,.017)
  }
  box(p,edge,.08,.51,1.1,.34,.16,0);box(p,tone,.11,.10,1.32,-.335,-.145,0);
  for(let i=0;i<opt;i++){
   let zz=(i-(opt-1)/2)*1.12/opt;
   hoop(p,nickel,opt===4?.132:.184,.023,0,.55,zz,'y',16)
  }break;
 case 'crank':case 'rod':case 'piston':{
  const n=cfg.block||4;
  if(id==='crank')cyl(p,nickel,.057,1.43,0,0,0,'z');
  for(let j=0;j<n;j++){
   const zz=(j-(n-1)/2)*1.12/n,ph=(n===4?[0,1,1,0]:[0,1])[j]*PI;
   const d=dynamic(p,0,1.32-y,zz);
   if(id==='crank'){
    cyl(d,copper,.051,.164,0,.139,0,'z');
    for(let s of [-1,1])box(d,edge,.135,.312,.058,0,.039,s*.097,.022)
   }else if(id==='rod'){
    box(d,silver,.068,.46,.061,0,.23,0,.013);
    cyl(d,gold,.082,.087,0,0,0,'z',12);bolt(d,0,0,-.05,'z')
   }else{
    let r=n===4?.116:.174;
    cyl(d,silver,r,.181,0,0,0);for(let s of [0,.034])cyl(d,iron,r+.003,.013,0,s,0)
   }
   anim(a=>{
    const t=a.crank+ph,u=-.139*Math.sin(t),v=.139*Math.cos(t);
    if(id==='crank')d.rotation.z=t;
    else if(id==='rod'){d.position.x=u;d.position.y=1.32-y+v;d.rotation.z=Math.asin(u/.46)}
    else d.position.y=1.32-y+v+Math.sqrt(.46**2-u*u)
   })
  }break}
 case 'head':
  box(p,iron,.77,.085,1.36,0,-.068,0,.023);box(p,tone,.747,.186,1.31,0,.062,0,.052);
  for(let i=-3;i<=3;i++)box(p,iron,.38,.032,.056,.067,.163,.142*i,.012);
  for(const s of [-1,1])for(const k of [-1,1])bolt(p,.286*s,.16,k*.512,'y');
  for(let j=0;j<(cfg.block||4);j++){
   const zz=(j-((cfg.block||4)-1)/2)*1.12/(cfg.block||4);
   frame([.3,.018,zz],[.615,.015,zz],[.81,-.44,zz],.069,copper)
  }
  cyl(p,iron,.144,1.31,.825,-.44,0,'z');
  frame([.825,-.44,.58],[1.124,-.44,.761],[1.124,-.52,.92],.096,nickel);
  cyl(p,edge,.155,.417,.992,.12,-.32);cyl(p,silver,.17,.074,.992,.34,-.32);cyl(p,iron,.166,.059,.992,-.077,-.32);
  frame([.31,.05,-.28],[.64,.178,-.32],[.9,.178,-.32],.09,iron);
  break;
 case 'fly':{const d=dynamic(p);cyl(d,edge,.343,.089,0,0,0,'z');hoop(d,silver,.324,.024,0,0,0);
  cyl(d,iron,.243,.105,0,0,.048,'z');for(let i=0;i<8;i++)bolt(d,.27*Math.sin(i*PI/4),.27*Math.cos(i*PI/4),.062,'z',.027);
  anim(a=>d.rotation.z=a.crank);break}
 case 'input':case 'output':
  cyl(p,nickel,.072,1.33,0,0,0,'z',12);
  for(let s of [-1,1]){
   cyl(p,iron,.126,.067,0,0,s*.536,'z');box(p,edge,.174,.232,.066,0,-.12,s*.536);
   link(p,edge,.041,[0,-.189,s*.536],[Math.sign(x)*.58,-.31,s*.536])
  }break;
 case 'pin1':case 'pin2':case 'gear1':case 'gear2':{
  const input=id.startsWith('pin'),s=id.slice(-1),d=gear(p,opt,input?gold:copper);
  anim(a=>d.rotation.z=input?a.crank:-a.crank*(cfg['pin'+s]||12)/opt+PI/opt);break}
 case 'dog':{
  let d=dynamic(p);
  cyl(d,nickel,.158,.196,0,0,0,'z',12);for(let s of [-1,1])cyl(d,teal,.181,.039,0,0,s*.078,'z');
  anim(a=>{d.position.z=a.gear===1?-.18:.18;d.rotation.z=a.out});break}
 case 'shaft':{
  const a=[0,0,0],b=[-.36,-.62,1.27],d=group(p,0,0,0);
  d.position.set(.11,.32,-.76);d.quaternion.setFromUnitVectors(vec(0,0,1),vec(...b).normalize());
  const spin=dynamic(d);const l=vec(...b).length();
  cyl(spin,nickel,.083,l,0,0,l/2,'z');
  for(let k of [0,l]){cyl(spin,iron,.138,.21,0,0,k,'x',8);cyl(spin,gold,.129,.199,0,0,k,'z',8)}
  box(spin,ink,.021,.045,l*.72,.08,0,l/2);anim(a=>spin.rotation.z=a.out);break}
 case 'rack':
  cyl(p,silver,.036,2.51,0,0,0,'x');for(let s of [-1,1])frame([1.26*s,0,0],[s*1.29,-.034,-.39],null,.038);
  cyl(p,edge,.081,.84,-.16,0,0,'x');break;
 case 'steer':{
  frame([-.358,-1.19,-2.19],[-.34,-.78,-.45],[-.11,-.32,-.25],.042,nickel);
  const tilt=group(p);tilt.rotation.x=-.66;
  cyl(tilt,iron,.065,.47,0,0,-.194,'z');const d=dynamic(tilt);hoop(d,rubber,.287,.043,0,0,0);
  box(d,silver,.54,.038,.031,0,0,0);box(d,silver,.039,.263,.031,0,-.137,0);
  cyl(d,tone,.078,.096,0,0,0,'z',8);anim(a=>d.rotation.z=a.turn*3);break}
 case 'cab':
  box(p,iron,1.26,.131,1.67,.27,-.435,.01,.041);
  box(p,rubber,.74,.21,.77,0,-.222,-.218,.086);
  const seat=group(p,0,.166,.111);seat.rotation.x=.19;
  box(seat,iron,.738,1.02,.231,0,0,0,.107);box(seat,rubber,.49,.275,.22,0,.602,.02,.076);
  for(let s of [-1,1]){
   box(seat,red,.089,.882,.056,s*.167,.017,-.123,.019);
   let xx=.40+s*.921;
   frame([xx,-.61,-.67],[xx,.84,.39],[xx,.84,.543],.066,iron);
   frame([xx,.84,.543],[xx,-.41,.967],null,.068,iron);
   box(p,tone,.13,.434,1.195,xx,-.315,-.56,.043);
   sign(p,decal('07','#1c2931','#fcf6d9',158),.57,.264,xx+s*.066,-.296,-.562,s*PI/2);
   box(p,white,.135,.419,.082,xx,-.315,-.067).rotation.x=.28;
   for(let j of [-1,1])frame([xx,-.42,1.073*j],[xx,-.285,1.073*j],null,.042,nickel)
  }
  cyl(p,iron,.072,1.94,.4,.84,.47,'x');
  box(p,tone,1.96,.104,.342,.4,.892,.455,.037);
  box(p,iron,1.34,.134,.123,.4,.903,.271);
  for(let j=-3;j<=3;j++)box(p,lamp,.139,.085,.039,.4+j*.18,.903,.197);
  box(p,edge,.48,.55,.974,.955,-.081,-.029,.067);
  for(let j=-2;j<=2;j++)box(p,nickel,.43,.023,.042,.955,.201,j*.123);
  box(p,tone,1.66,.29,.47,.4,-.215,.747,.054);
  break;
 case 'tool':
  box(p,iron,.96,.39,.37,0,.016,.954,.065);
  if(opt===1){
   const d=dynamic(p);
   cyl(p,tone,.397,.456,0,0,.674,'z',12);cyl(p,iron,.424,.102,0,0,.47,'z',16);
   cyl(d,nickel,.415,1.456,0,0,-.285,'z',24,.014);
   for(let i=0;i<94;i++){
    let t=i/93,j=group(d,0,0,.379-t*1.371);j.rotation.z=t*tau*3.04;
    const r=.441*(1-t)+.043;
    box(j,silver,.138,r*.245,.048,r-.04,0,0).rotation.x=-.165;
   }
   anim(a=>d.rotation.z=a.drill)
  }else{
   cyl(p,edge,.091,.935,0,0,.499,'z');
   box(p,red,1.59,.361,.335,0,0,.31,.073);
   for(let s of [-1,1]){box(p,red,.367,.37,.844,s*.617,0,-.035,.055);
    box(p,silver,.368,.373,.275,s*.617,0,-.524,.025);box(p,cyan,.376,.378,.058,s*.617,0,-.394)}
  }
 }
 bake(p);
 if(phantom)p.traverse(o=>{if(o.isMesh){o.material=ghostMat;o.castShadow=false}});
 p.userData.offset=vec(Math.sign(x)*(.45+Math.abs(x)*.47),.3+Math.max(0,y-1)*.94,Math.sign(z)*Math.abs(z)*.377);
 return p
}
// Vehicle end
const floor=group(scene),field=group(scene),contact=group(car);
function hatch(p,x,z,y,d,rotation){
 let h=group(p,x,y,z);h.rotation.y=rotation;
 box(h,iron,d,.012,.22);
 for(let j=-d/2+.17;j<d/2-.05;j+=.33)box(h,gold,.151,.013,.216,j,.008,0).rotation.y=.33
}
function shop(){
 scene.background=new T.Color(0x88a7ae);
 let grid=texture(512,512,c=>{
  c.fillStyle='#68818a';c.fillRect(0,0,512,512);c.strokeStyle='#506771';c.lineWidth=5;c.strokeRect(0,0,512,512);
  c.strokeStyle='#839ba1';c.lineWidth=2;c.strokeRect(5,5,501,501);
  for(let i=0;i<1800;i++){c.fillStyle='#293a4515';c.fillRect(Math.random()*512,Math.random()*512,2,2)}
 });
 grid.repeat.set(11,11);
 plate(floor,new T.MeshPhongMaterial({map:grid}),33,33,0,-.37,0);
 cyl(floor,ink,5.29,.24,0,-.25,0,'y',96);cyl(floor,edge,5.18,.14,0,-.08,0,'y',96);
 cyl(floor,0x526b75,4.96,.05,0,-.027,0,'y',96);
 hoop(floor,gold,4.92,.025,0,-.009,0,'y',96);
 hoop(floor,0x93adb0,4.51,.012,0,-.005,0,'y',96);
 for(let i=0;i<120;i++){
  const d=group(floor);d.rotation.y=i*tau/120;
  box(d,i%5===0?gold:silver,i%5===0?.065:.019,.012,i%5===0?.195:.085,0,0,4.77);
  if(i%5===0){bolt(d,0,-.007,5.069,'y',.054);box(d,iron,.461,.099,.05,0,-.105,5.164)}
 }
 for(let i=-8;i<=8;i++){
  let z=Math.sqrt(4.47**2-(.5*i)**2)*2;
  box(floor,0x6b8289,.009,.004,z,i*.5,.001,0);
  box(floor,0x6b8289,z,.004,.009,0,.001,i*.5)
 }
 for(let i of [-1,1]){
  hatch(floor,0,5.79*i,-.35,5.8,0);hatch(floor,5.79*i,0,-.35,5.8,PI/2);
  for(let z of [-1.96,1.96])plate(contact,shadeMat,1.59,2.27,i*1.43,.017,z).name=(i<0?'l':'r')+(z<0?'f':'r')
 }
 plate(contact,shadeMat,4.56,7,0,.014,0);
 const glass=unlit(0xcdf6ff),bar=unlit(0xfff9e8);
 for(let k=0;k<4;k++){
  const wall=group(floor);wall.rotation.y=k*PI/2;
  box(wall,0x304653,21,13,.31,0,5,10.04);
  box(wall,0x1b303b,20,2,.28,0,.69,9.73);
  box(wall,0x167d82,20,.35,.29,0,1.72,9.72);
  box(wall,gold,20,.075,.29,0,1.98,9.72);
  for(let i=-2;i<=2;i++){
   const x=i*3.97;
   box(wall,edge,3.64,3.19,.14,x,4.81,9.808);
   for(let j of [-1,0,1])for(let u of [-1,1]){
    box(wall,u<0?glass:bar,1.054,1.305,.18,x+1.15*j,4.81+u*.713,9.755)
   }
   box(wall,iron,.26,9,.55,x-1.98,4,9.61);box(wall,0x354958,.34,8.9,.12,x-1.98,4,9.3);
   box(wall,gold,.36,1.49,.154,x-1.98,.422,9.29);
   const bench=group(wall,x,-.36,8.64);
   if((i+k)%3===0){
    for(let j=0;j<3;j++){
     cyl(bench,rubber,.664,.47,-.71,.237+.48*j,0,'y',24);
     hoop(bench,edge,.609,.038,-.71,.33+.48*j,0,'y',24)
    }
    box(bench,0x315963,1.28,1.911,.814,.829,.96,0,.064);
    for(let j=0;j<6;j++){
     box(bench,teal,1.189,.249,.071,.829,.224+j*.29,-.394);
     box(bench,nickel,.877,.044,.061,.829,.301+j*.29,-.449)
    }
   }else{
    box(bench,iron,3.22,1.07,.865,0,.552,0,.041);box(bench,0xab6741,3.32,.127,.997,0,1.135,0);
    for(let j=0;j<3;j++){
     let c=j===1?0xb8532e:0x2b545e;
     for(let n=0;n<3;n++){box(bench,c,.996,.275,.088,(j-1)*1.04,.245+n*.316,-.444);box(bench,silver,.62,.046,.078,(j-1)*1.04,.318+n*.316,-.5)}
    }
    box(bench,iron,3.105,1.34,.082,0,1.957,.441);
    box(bench,bar,2.82,.056,.16,0,2.678,.239);
    for(let j=-5;j<=5;j++){
     let len=.365+((j+6)%4)*.109;
     box(bench,nickel,.057,len,.063,j*.241,2.263-len/2,.376);
     box(bench,j%2?gold:red,.116,.226,.084,j*.241,2.267-len,.376)
    }
    box(bench,red,.607,.31,.34,.998,1.36,-.118,.034)
   }
  }
  box(wall,iron,20,.347,.41,0,6.74,9.174);
  box(wall,gold,20,.426,.458,0,7.23,8.22);
  for(let i=-3;i<4;i++)box(wall,bar,2.03,.109,.29,i*2.8,6.545,9.034);
  sign(wall,decal('BAY  07','#243945','#ffb718'),2.28,.783,0,2.652,9.18,PI)
 }
 bake(floor);
 floor.traverse(o=>{if(o.isMesh)o.castShadow=false})
}
shop();
const route=[[0,-21],[11,-48],[-5,-74],[-14,-103],[7,-130],[0,-161]];
const ores=[[0,-19],[11,-39],[-9,-55]],boxes=[[4,-18],[-8,-32],[7,-48],[0,-67]];
const gates=[],rocks=[],crates=[],fans=[],debris=[],tracks=group(field);
let sky,pointer,halo;
function desert(){
 const skyMap=texture(16,256,(c,w,h)=>{const grad=c.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#3989d4');grad.addColorStop(.406,'#64c4fc');grad.addColorStop(.518,'#ffe6bd');grad.addColorStop(1,'#ffa15b');c.fillStyle=grad;c.fillRect(0,0,w,h)});
 sky=mesh(field,new T.SphereGeometry(249,32,24),new T.MeshBasicMaterial({map:skyMap,side:T.BackSide,fog:false}));
 let seed=19;const rand=()=>((seed=seed*16807%2147483647)/2147483647);
 const sand=texture(512,512,c=>{c.fillStyle='#eebb7c';c.fillRect(0,0,512,512);
  for(let i=0;i<760;i++){c.fillStyle=rand()>.5?'#fbd6a6':'#dca56e';c.fillRect(rand()*512,rand()*512,rand()*10,2)}});sand.repeat.set(34,48);
 plate(field,new T.MeshLambertMaterial({map:sand}),450,520,0,-.014,-81);
 const outer=group(field);
 for(let s of [-1,1]){
  for(let i=0;i<41;i++){
   let x=s*(46+rand()*26),z=47-i*7,r=6+rand()*10,h=6+rand()*26;
   const a=group(outer,x,0,z);a.rotation.y=rand()*PI;
   for(const [f,c,scale] of [[.5,0xa54830,1],[.84,0xe17944,.82],[.91,0xffaf69,.84],[1,0xbc5c3e,.8]]){
    cyl(a,c,r*scale,h*f,0,h*f/2,0,'y',7,r*(2-scale)*1.1)
   }
  }
  for(let j=0;j<16;j++){
   let z=17-j*13;
   const post=group(outer,33*s,0,z);box(post,white,.16,1.4,.18,0,.7,0);box(post,red,.172,.39,.2,0,1.04,0);
   box(post,0xc07644,.098,.144,13,0,.779,-6.5);
   if(j%4===1){
    const x=(38+rand()*3)*s;
    cyl(outer,white,.155,12,x,6,z,'y',12,.44);
    const fan=dynamic(field,x,12,z);fans.push(fan);cyl(fan,red,.45,.87,0,0,0,'z');
    for(let n=0;n<3;n++){
     const arm=group(fan);arm.rotation.z=n*tau/3;
     box(arm,white,.39,5.39,.111,0,2.69,0).rotation.z=.061;box(arm,red,.401,.537,.122,-.14,5.079,0)
    }bake(fan)
   }
  }
  for(let i=0;i<135;i++){
   let x=(20+rand()*17)*s,z=27-rand()*234,r=.27+rand()*.53;
   cyl(outer,0xc26942,r,r*1.36,x,.23,z,'y',6,r*1.38);
   if(i%4===1){cyl(outer,0x468774,.203,2.11,x+1,.948,z,'y',7);
    link(outer,0x468774,.126,[x+1,.8,z],[x+.52,1,z]);cyl(outer,0x52896f,.128,.596,x+.52,1.29,z,'y',8)}
  }
 }
 for(let z of [27,-193])for(let i=-5;i<=5;i++)cyl(outer,0xce6744,5+rand()*4,rand()*17+9,i*10,0,z,'y',7,11);
 for(let i=0;i<44;i++){
  const a=group(outer,(rand()-.5)*224,26+rand()*33,rand()*254-202);for(let k=0;k<3;k++)box(a,white,7+rand()*11,1.9,6,3*k,k*.87,0,.67)
 }
 bake(outer);outer.traverse(o=>o.castShadow=false);
 for(const [x,z] of route)cyl(tracks,0x536575,7.48,.026,x,.002,z,'y',40);
 for(let i=0;i<route.length;i++){
  let [x,z]=route[i],prev=route[i-1]||[0,14],dl=Math.hypot(x-prev[0],z-prev[1]);
  const way=group(tracks,(x+prev[0])/2,.003,(z+prev[1])/2);way.rotation.y=Math.atan2(x-prev[0],z-prev[1]);
  box(way,0x536575,15,.024,dl+.06);
  for(let s of [-1,1]){
   box(way,white,.137,.024,dl,s*6.93,.011,0);
   const n=Math.ceil(dl/2.3);
   for(let k=0;k<n;k++)box(way,k%2?red:white,.44,.065,dl/n,s*7.292,.016,dl*((k+.5)/n-.5))
  }
  for(let k=1;k<6;k++)box(way,white,.106,.021,1.42,0,.015,dl*(k/6-.5));
  const gate=group(field,x,0,z);gates.push(gate);
  for(let s of [-1,1]){
   box(gate,iron,.42,6,.46,s*5.67,3,0);box(gate,gold,.46,3,.478,s*5.67,1.5,0);
   box(gate,cyan,.12,4.68,.071,s*5.67,3.1,.253);
   box(gate,iron,1.12,.33,1.05,s*5.67,.165,0,.09);
   for(let k=0;k<3;k++)box(gate,ink,.481,.24,.494,5.67*s,.608+k*.73,0).rotation.z=.12
  }
  box(gate,iron,12,1,.53,0,5.88,0);box(gate,gold,12,.13,.54,0,6.41,0);
  sign(gate,decal(i===5?'FINISH':'GATE  0'+(i+1),'#19232c','#ffca30'),3.35,.92,0,5.865,.278);
  for(let i of [-4,-3,-2,2,3,4])box(gate,white,.49,.349,.057,i*1.237,5.94,.27).rotation.z=.24;
  bake(gate)
 }
 bake(tracks);
 for(const [x,z] of ores){
  const rock=group(field,x,0,z);rocks.push(rock);
  for(let k=0;k<12;k++){
   const r=.75+rand()*.64;
   let o=mesh(rock,geo('rock',()=>new T.DodecahedronGeometry(1)),k%3?0x804637:0xb8653a,rand()*2.4-1.2,.59+rand(),rand()*1.75-.87);o.scale.setScalar(r);o.rotation.set(rand(),rand(),rand())
  }
  for(let k=0;k<9;k++){
   const a=group(rock);a.rotation.y=k*tau/9;
   cyl(a,k%2?0x30e2d4:0x21adb3,.04,2.16,1.23,1.65,0,'y',5,.492).rotation.z=-.32
  }
  plate(rock,shadeMat,7,5,0,.021,0);bake(rock)
 }
 for(const [x,z] of boxes){
  const c=group(field,x,0,z);crates.push(c);
  box(c,edge,1.89,1.67,1.74,0,.88,0,.144);
  for(let i of [-1,1]){
   box(c,gold,.188,1.78,1.83,.68*i,.89,0);
   box(c,nickel,1.86,.114,1.85,0,.9+i*.64,0);
  }
  sign(c,decal('Fe','#142d36','#68f6df',177),1.02,.59,0,.89,.881);plate(c,shadeMat,3.54,3.44,0,.021,0);bake(c)
 }
 pointer=group(field);halo=group(field);
 cyl(pointer,gold,.56,1.05,0,0,0,'y',4,.015);cyl(pointer,ink,.37,.2,0,.82,0,'y',4);
 hoop(halo,cyan,2.78,.062,0,0,0,'y',48);
 for(let j=0;j<25;j++){let m=box(field,j%3===0?0x23eacc:0xd57638,.14,.15,.19);m.visible=false;debris.push(m)}
}
field.visible=false;
let road=false,mission=0,clock=0,popTime=0;
function roadMode(on,m=0){
 if(on&&!sky)desert();field.visible=road=on;floor.visible=!on;mission=m;
 scene.fog=on?new T.FogExp2(0xffe2ba,.0094):new T.FogExp2(0x426575,.034);
 car.position.set(0,0,0);car.rotation.set(0,0,0);unit.rotation.set(0,0,0);
 if(on){
  tracks.visible=m===0;
  for(const r of rocks){r.scale.setScalar(1);r.rotation.z=0}
  for(const [i,c] of crates.entries())c.position.set(boxes[i][0],0,boxes[i][1]);
  for(const [i,a] of [gates,rocks,crates].entries())for(const o of a)o.visible=i===m;
  debris.forEach(o=>o.visible=false);halo.visible=m!==0&&m!==3;pointer.visible=m!==3;
  sun.shadow.camera.left=sun.shadow.camera.bottom=-10;sun.shadow.camera.right=sun.shadow.camera.top=10;
 }else{
  sun.shadow.camera.left=sun.shadow.camera.bottom=-7;sun.shadow.camera.right=sun.shadow.camera.top=7;
 }
 sun.shadow.camera.updateProjectionMatrix()
}
function burst(x,z){
 popTime=clock;debris.forEach((o,i)=>{
  o.visible=true;o.position.set(x,1.1,z);o.userData.velocity=vec(6*Math.sin(i*2.4),2+(i%7),6*Math.cos(i*2.4))
 })
}
function roadVisual(v,dt){
 const {x,z,yaw,step,tool,progress}=v;
 car.position.set(x,.035,z);car.rotation.y=yaw;
 unit.rotation.z=v.turn*v.speed*.006;unit.rotation.x=v.pitch;
 for(const fan of fans)fan.rotation.z+=dt*.55;
 const target=[gates,rocks,crates][mission]?.[step];
 if(target){
  pointer.position.copy(target.position);pointer.position.y=(mission===0?7.75:mission===1?4.3:3.2)+.231*Math.sin(clock*4);pointer.rotation.y=clock;
  halo.position.copy(target.position);halo.position.y=.067;
  if(mission===1){target.rotation.z=tool?.026*Math.cos(clock*59):0;target.scale.setScalar(1-progress*.33)}
 }
 sky.position.copy(car.position);
 for(const o of debris)if(o.visible){
  o.position.addScaledVector(o.userData.velocity,dt);o.userData.velocity.y-=dt*15;o.rotation.x+=dt*5;o.visible=clock-popTime<1.36&&o.position.y>0
 }
}
function collect(index){
 let t=[gates,rocks,crates][mission][index];if(!t)return;
 if(mission){burst(t.position.x,t.position.z);t.visible=false}
 if(index===[gates,rocks,crates][mission].length-1)pointer.visible=halo.visible=false
}
// Camera & view
let az=-2.14,alt=.49,distance=11,spread=0,goalSpread=0,zoom=1,focus=vec(0,1,0),aim=focus.clone(),mode=0,anim={roll:0,drill:0,out:0,gear:1,crank:0,turn:0},active='',lastBuild='',pop='',when=0,width=1,height=1;
const ray=new T.Raycaster();
function size(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 width=w;height=h;
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,small?1.55:1.8,Math.sqrt(2600000/(w*h))));
 renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()
}
new ResizeObserver(size).observe(canvas);
function build(b,slot='',opt=1,home=false,added=''){
 yard.reset();roadFit=1;roadHeight=0;cfg={...b};showcase=home;ghost=slot&&!b[slot]?slot:'';active=slot;
 if(slot)cfg[slot]=opt;
 const key=JSON.stringify(cfg)+ghost;
 if(lastBuild!==key){
  lastBuild=key;
  for(const p of Object.values(pieces))discard(p);
  live=[];pieces={};tone=[0xffad12,0xe24535,0x14bdaa,0x5197ee][(cfg.cab||1)-1];
  for(const p of TW.parts)if(cfg[p.id])part(p.id,cfg[p.id],p.id===ghost);
  contact.visible=!!b.lf||!!b.rr||!!b.lr||!!b.rf;for(const o of contact.children)if(o.name)o.visible=!!b[o.name];
 }
 pop=added;when=clock;
}
let gridSize=0,cut=0,padX=0,padZ=0,roadFit=1,roadHeight=0;
function benchAim(){
 const [w,d]=GridKit.sizes[gridSize];
 aim.set((w-7)*.385+padX,(mode===10?.48:.68)+cut*(mode===10?.77:.51),(d-9)*.385+padZ)
}
function gridView(n,h,show,point){
 const changed=n!==gridSize;
 gridSize=n;cut=h;
 if(changed){padX=padZ=0;zoom=1}
 floor.visible=!road&&!n;
 yard.configure(n,h,show,point);
 if(!road&&(mode===10||mode===11)){
  benchAim();
  if(changed){focus.copy(aim);distance=dist()}
 }
}
function pan(dx,dy){
 const s=distance*.65/height;
 const limit=(v,size)=>Math.max(-size,Math.min(size,v));
 const [w,d]=GridKit.sizes[gridSize];
 const f=Math.max(.45,Math.sin(alt));
 padX=limit(padX-s*(dx*Math.cos(az)+dy*Math.sin(az)/f),w*.39);
 padZ=limit(padZ+s*(dx*Math.sin(az)-dy*Math.cos(az)/f),d*.39);
 benchAim()
}
function view(n,reset=true){
 mode=n;zoom=1;goalSpread=0;
 const presets=[
  [-2.14,.41,0,1,-.54],
  [-2.25,.75,0,.68,0],[-2.1,.522,0,.88,0],[-1.84,.34,-.26,1.65,-1.46],
  [-.26,1.118,0,1.33,-.02],[-.966,.55,0,1.31,.6],[-2.18,.446,0,.96,-1.44],
  [-2.13,.48,0,1,-.54],[-1.57,.275,-.19,1.63,-1.484],[.164,.41,0,1.35,1.37],[0,1.57,0,.48,0],[-.87,.67,0,.68,0]
 ];
 let [a,b,...t]=presets[n];aim.set(...t);if(reset){az=a;alt=b}
 if(n===10||n===11){padX=padZ=0;benchAim()}
 if(showcase||road||n===10||n===11){focus.copy(aim);distance=dist()}
}
function dist(){
 const aspect=width/height;
 let d;
 if(showcase)d=aspect<=.94?Math.max(16.3,13.6/aspect):Math.max(10.25,19.8/aspect);
 else if(mode===10||mode===11){
  const [w,h]=GridKit.sizes[gridSize],margin=1+Math.min(.26,47/height);
  d=(mode===10?Math.max(12.86*(h+1)/10,10.07*(w+1)/8/aspect):Math.max((gridSize?15.4:13.4)*(h+1)/10+cut*.64,(14.6*(w+h)/16)/aspect))*margin
 }
 else if(mode===3)d=Math.max(4.69,5.56/aspect);
 else if(mode===4)d=Math.max(5.04,4.66/aspect);
 else d=Math.max(9.41,12.32/aspect);
 return d*zoom*(1+spread*.438)
}
function hit(x,y){
 ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
 const list=ray.intersectObjects(unit.children,true);
 let obj=list[0]?.object;
 while(obj&&!obj.userData.slot)obj=obj.parent;
 return obj?.userData.slot
}
function marker(){
 let p=pieces[active];if(!p)return;
 const v=p.getWorldPosition(vec()).project(camera);return [(v.x+1)*width/2,(1-v.y)*height/2,v.z]
}
function frame(dt,running,g,v){
 clock+=dt;const f=1-Math.exp(-10*dt);
 spread+=(goalSpread-spread)*f;
 let spinning=road?v.rpm*.008:running?3.3:0;
 anim.crank+=dt*spinning;anim.gear=g;
 anim.out-=dt*spinning/TW.ratio(cfg,g);anim.drill+=dt*(road?(v.tool?19:0):spinning*1.6);
 anim.roll=road?anim.roll-v.speed*dt/.698:cfg.shaft&&ghost!=='shaft'?-Math.abs(anim.out/4.1)%tau:0;
 anim.turn=road?v.turn:running&&cfg.steer?.13*Math.sin(clock*1.076):0;
 live.forEach(fn=>fn(anim));yard.tick(anim,clock,v);
 for(const [k,p] of Object.entries(pieces)){
  p.position.fromArray(pos[k]).addScaledVector(p.userData.offset,spread);
  if(k===pop&&clock-when<.315)p.position.y+=.46*(1-(clock-when)/.315)**3;
 }
 ghostMat.opacity=.53+.081*Math.sin(clock*4.2);
 if(road){
  roadVisual(v,dt);
  camera.far=340;camera.near=.08;camera.clearViewOffset();camera.fov=55+Math.min(8,Math.abs(v.speed)*.351);
  const back=vec(Math.sin(v.yaw),0,Math.cos(v.yaw)),away=car.position.clone().addScaledVector(back,(width/height<.94?14.2:10.8)*roadFit);
  away.y=(width/height<.94?6.56:5.03)*roadFit+roadHeight*.72;
  camera.position.copy(away);
  let target=car.position.clone().addScaledVector(back,-5.1);target.y=1.1+roadHeight*.32;camera.lookAt(target)
 }else{
  if(showcase&&mode===0)az+=dt*.032*Math.cos(clock*.42);
  focus.lerp(aim,f);distance+=(dist()-distance)*f;
  // Near-orthographic workbench view keeps the topmost cells in register.
  const plan=mode===10&&alt>1.56;
  const eye=plan?distance*6:distance;
  scene.fog.density=Math.min(.031,.28/eye);camera.near=Math.max(.08,eye-(mode>=10?30:6.4));camera.far=Math.max(340,eye+60);
  camera.fov=plan?Math.atan(Math.tan(PI/10)*(distance+.435)/(eye+.435))*360/PI:36;
  camera.position.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt)).multiplyScalar(eye).add(focus);
  camera.lookAt(focus);
  const tall=width/height<=.94;
  camera.setViewOffset(width,height,showcase&&!tall?-width*.17:0,showcase&&tall?height*.116:mode>=10?-Math.min(24,height*.064):0,width,height)
 }
 camera.updateProjectionMatrix();
 sun.position.copy(car.position).add(vec(-5,10,-4));sun.target.position.copy(car.position);
 renderer.render(scene,camera)
}
const yard=yardArt({T,PI,tau,vec,box,cyl,hoop,link,bolt,mesh,group,dynamic,unlit,bake,discard,geo,texture,plate,sign,decal,wheel,gear,shadeMat,car,unit,scene,field,iron,rubber,edge,ink,silver,nickel,copper,gold,red,white,teal,lamp,signal,cyan,shadowTex,camera});
function layout(b,info,trial=false){
 if(lastBuild!=='grid'){
  for(const p of Object.values(pieces))discard(p);
  contact.visible=false;showcase=false;cfg={shaft:1};live=[];pieces={};lastBuild='grid';tone=gold;ghost=active='';goalSpread=spread=0;
 }
 if(trial){
  const xx=info.deck.map(GridKit.X),zz=info.deck.map(GridKit.Z);
  roadFit=Math.max(1,(Math.max(...xx)-Math.min(...xx)+3)/9,(Math.max(...zz)-Math.min(...zz)+1)/10,1+Math.max(0,info.top-2)*.085);
  roadHeight=info.top*.77
 }
 yard.draw(b,info,trial)
}
function gridHit(x,y,flat){
 ray.setFromCamera({x:x/width*2-1,y:1-y/height*2},camera);
 return yard.cell(ray,flat)
}
roadMode(false);size();
return {build,view,yard,layout,gridHit,gridView,pan,burst,hit,marker,frame,size,roadMode,collect,route,ores,boxes,crates,
  orbit(dx,dy){az-=dx*.008;alt=Math.min(1.51,Math.max(.098,alt+dy*.008))},
  zoom(f){zoom=Math.max(mode>=10?.19:.49,Math.min(1.82,zoom*f))},
  spread(){goalSpread=goalSpread?0:1;return goalSpread},
  resize:size
};
}
