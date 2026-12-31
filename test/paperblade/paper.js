'use strict';
// Batches keep the number of draws independent of the number of folds.
const palette=new Map();
function color(c){
 let t=palette.get(c);if(t===undefined){t=new T.Color(c);palette.set(c,t)}return t
}
class Batch{
 constructor(n,m,dynamic=true){
  this.geo=new T.BufferGeometry();this.mesh=new T.Mesh(this.geo,m);
  this.mesh.frustumCulled=false;this.cap=n*3;this.n=0;
  this.p=new Float32Array(n*9);this.c=new Float32Array(n*9);this.uv=new Float32Array(n*6);
  this.attrs=[];this.mask=new Float32Array(n*3);this.layer=0;
  const attach=(name,a,len)=>{let b=new T.BufferAttribute(a,len);if(dynamic)b.setUsage(T.DynamicDrawUsage);
   this.attrs.push(b);this.geo.setAttribute(name,b)};
  attach('position',this.p,3);if(m===mat||m===edgeMat)attach('layer',this.mask,1);
  if(m.vertexColors)attach('color',this.c,3);
  if(m.map)attach('uv',this.uv,2);
  scene.add(this.mesh)
 }
 v(x,y,z,k,u=x+z*.3,v=y+z){
  let i=this.n;if(i>=this.cap)return;
  this.mask[i]=this.layer;this.p[i*3]=x;this.p[i*3+1]=y;this.p[i*3+2]=z;
  if(k!==undefined){let c=color(k);this.c[i*3]=c.r;this.c[i*3+1]=c.g;this.c[i*3+2]=c.b}
  this.uv[2*i]=u;this.uv[2*i+1]=v;this.n++
 }
 tri(k,x,y,z,X,Y,Z,a,b,c){this.v(x,y,z,k);this.v(X,Y,Z,k);this.v(a,b,c,k)}
 quad(k,x,y,z,X,Y,Z,a,b,c,d,e,f){
  this.tri(k,x,y,z,X,Y,Z,a,b,c);this.tri(k,x,y,z,a,b,c,d,e,f)
 }
 end(){
  this.geo.setDrawRange(0,this.n);this.mesh.visible=this.n>0;
  for(let i=0;i<this.attrs.length;i++){
   const a=this.attrs[i];a.clearUpdateRanges();a.addUpdateRange(0,this.n*a.itemSize);a.needsUpdate=true
  }
 }
}
const actors=new Batch(10000,mat),edges=new Batch(3500,edgeMat),shadow=new Batch(700,shade);
const bodyArea=p=>{let s=0;for(let i=0,j=p.length-1;i<p.length;j=i++)s+=p[j][0]*p[i][1]-p[i][0]*p[j][1];return abs(s)/2};
const ORIGINAL=bodyArea(C.shapes[0]);
const signed=(p,l)=>(p[1]-l.y)*cos(l.ang)-(p[0]-l.x)*sin(l.ang);
function slicePolygon(poly,line){
 let a=[],b=[];
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const p=poly[j],q=poly[i],u=signed(p,line),v=signed(q,line);
  if(u*v<0&&abs(u)>1e-8&&abs(v)>1e-8){
   const t=u/(u-v),r=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t];a.push(r);b.push(r)
  }
  if(v>=-1e-8)a.push(q);
  if(v<=1e-8)b.push(q)
 }
 return bodyArea(a)<1e-7||bodyArea(b)<1e-7?[poly,null]:[a,b]
}
function clipped(p,l,sign){
 const halves=slicePolygon(p,l);
 if(halves[1])return halves[sign>0?0:1];
 return p.some(q=>signed(q,l)*sign>1e-7)?p:null
}
function lineEnds(p,l){
 let a=Infinity,b=-Infinity,c=cos(l.ang),s=sin(l.ang);
 for(const v of p)if(abs(signed(v,l))<.00001){
  const t=(v[0]-l.x)*c+(v[1]-l.y)*s;a=min(a,t);b=max(b,t)
 }
 return [l.x+c*a,l.y+s*a,b-a]
}
function segment(l,width,pad=0){
 const dx=cos(l.ang),dy=sin(l.ang),x=l.x-pad*dx,y=l.y-pad*dy,X=l.x+(l.len+pad)*dx,Y=l.y+(l.len+pad)*dy;
 return [[x-width*dy,y+width*dx],[X-width*dy,Y+width*dx],[X+width*dy,Y-width*dx],[x+width*dy,y-width*dx]]
}
function parts(a){
 const p=C.shapes.map((poly,i)=>({poly,i,id:C.ids[i],attached:true,hasTape:false,glued:false,pieces:[poly],cuts:[],bridges:[]}));
 for(const l of a.log){
  let r=p[l.i];
  if(l.singe){r.bridges.push(l);continue}
  const z=slicePolygon(r.poly,l);
  if(!z[1])continue;
  if(l.join){
   const all=[];
   for(const sub of r.pieces){const pair=slicePolygon(sub,l);all.push(pair[0]);if(pair[1])all.push(pair[1])}
   r.pieces=all;r.glued=!!l.glue||r.glued;r.hasTape=true;
  }else{
   r.poly=z[l.keep>0?0:1];r.cuts.push(l);
   r.pieces=r.pieces.map(q=>clipped(q,l,l.keep)).filter(Boolean);
   if(l.i)r.attached=false
  }
  r.bridges.push(l)
 }
 a.body=p[0];a.limbs=p.slice(1);a.parts=p;
 a.hands=+p[1].attached + +p[2].attached;a.legs=+p[3].attached + +p[4].attached;
 a.hurt=a.log.some(l=>!l.join&&!l.singe);a.soft=p[1].hasTape||p[2].hasTape;
 a.model=null;
}
const sewn=[];
function invalidate(a){
 parts(a);
 if(a.log.length&&!sewn.includes(a))sewn.push(a);
 if(sewn.length>3){const old=sewn.shift();if(old.model)old.model=old.model.map(g=>g instanceof Float64Array?g:new Float64Array(g))}
}
function rect(u,v,w,h){return [[u,v],[u+w,v],[u+w,v+h],[u,v+h]]}
function bake(a){
 const hero=a===H,boss=a.role==='boss',foe=hostile(a),med=medic(a),skin=C.skins[a.skin];
 const dark=0x1e3034,coat=hero?C.prime:med?0x689985:boss?0x3e273d:foe?0x933928:0xb98747;
 const accent=hero?0xe44825:med?0xffedcc:foe?0x342c34:0x285357;
 const result=[];
 for(const part of a.parts){
  const out=[],i=part.i;
  // Extruded surfaces and separate pure white cut edges.
  function add(p,k,z=0,thick=0,side=0,cut=true){
   if(cut)for(const l of part.cuts){p=clipped(p,l,l.keep);if(!p)return}
   if(!p||p.length<3)return;
   if(thick){
    const sh=new T.Shape();sh.moveTo(...p[0]);for(let j=1;j<p.length;j++)sh.lineTo(...p[j]);sh.closePath();
    const g=new T.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:false,steps:1,curveSegments:1});
    const t=g.attributes.position,limit=g.groups[0].count;
    for(let j=0;j<t.count;j++)out.push(t.getX(j),t.getY(j),t.getZ(j)+z-thick/2,j<limit?k:-1);
    g.dispose()
   }else{
    const tris=T.ShapeUtils.triangulateShape(p.map(v=>new T.Vector2(...v)),[]);
    for(const t of tris)for(const j of t)out.push(p[j][0],p[j][1],z,k);
   }
  }
  function paint(p,k,z=.007,side=0){if(side>=0)add(p,k,z);if(side<=0)add(p,k,-z)}
  for(const poly of part.pieces)add(poly,i===0?skin:i<3?coat:dark,0,C.thickness+(a.fold?.003:0),0,false);
  if(!i){
   paint([[-.26,1.145],[0,1.22],[.26,1.145],[.19,.85],[.27,.58],[-.27,.58],[-.19,.85]],coat);
   paint([[0,1.18],[.26,1.145],[.19,.85],[.27,.58],[.04,.61]],hero?0x276272:0x43383d,.008);
   paint([[-.24,1.14],[-.12,1.19],[.17,.81],[.1,.84]],0xd8b575,.009);
   paint(rect(-.2,.8,.4,.075),dark,.01);
   paint(rect(-.21,.835,.42,.023),0xe1ad5b,.011);
   paint([[-.245,1.17],[0,1.25],[.24,1.17],[-.08,1.07]],accent,.012);
   paint([[-.20,1.46],[0,1.58],[.19,1.46],[.16,1.38],[-.2,1.39]],dark,.009);
   paint([[-.172,1.42],[.172,1.42],[.152,1.25],[0,1.21],[-.17,1.27]],dark,.011,-1);
   paint([[0,1.056],[.075,.98],[0,.904],[-.075,.98]],0xffedd0,.013,-1);
   paint([[0,1.03],[.035,.98],[0,.93],[-.035,.98]],accent,.014,-1);
   for(const s of [-1,1]){
    let u=.072*s;
    if(a.alive)paint([[u-.025,1.363-s*.008],[u+.025,1.363+s*.008],[u+.017,1.32],[u-.014,1.32]],dark,.014,1);
    else for(let j of [-1,1])paint(segment({x:u-.032,y:1.34-.032*j,ang:j*PI/4,len:.09},.008),dark,.014,1);
   }
   if(foe)paint([[-.16,1.3],[0,1.32],[.16,1.3],[.08,1.215],[-.08,1.215]],accent,.011,1);
   if(hero||a.role==='cart'){
    paint([[-.36,1.43],[-.045,1.62],[.04,1.62],[.36,1.43],[0,1.397]],0xe1ac5a,.017);
    paint([[-.36,1.43],[.03,1.62],[.16,1.45]],0xf6d995,.018);
    paint([[-.37,1.43],[.37,1.43],[.13,1.39],[-.24,1.39]],dark,.02);
    paint(rect(-.054,1.58,.108,.043),accent,.021)
   }else if(boss||foe){
    paint([[-.2,1.48],[-.26,1.66],[0,1.52],[.26,1.66],[.2,1.44]],boss?0xefa343:dark,.02);
    for(let n=0;n<a.rank;n++)paint(rect(-.13+.055*n,1.45,.025,.045),0xffd985,.023,1)
   }else if(med){paint(rect(-.18,1.42,.36,.09),0xfff7d5,.012);paint(rect(-.03,1.43,.06,.06),0x346857,.013)}
   if(a.fold)paint([[-.19,.81],[-.11,1.12],[-.089,1.11],[-.17,.81]],0xc4ae79,.019);
   if(a.front)paint(rect(-.15,.76,.3,.023),0xffcf64,.018,1);
   if(a.back)paint(rect(-.15,.76,.3,.023),0xffcf64,.018,-1)
  }else{
   const s=i%2?-1:1;
   if(i<3){
    paint([[s*.22,1.14],[s*.344,1.07],[s*.405,.81],[s*.29,.84]],coat,.008);
    paint([[s*.29,.84],[s*.415,.81],[s*.44,.75],[s*.295,.77]],accent,.009);
    paint(rect(s*.37-.052,.646,.104,.11),skin,.008)
   }else{
    paint(rect(s*.14-.08,.14,.16,.20),0xdbc99e);
    paint(rect(s*.15-.101,.015,.202,.087),dark,.009)
   }
  }
  let j=0;
  for(const l of part.bridges){
   if(l.singe){paint(segment(l,.028),0x51331d,.019);continue}
   if(l.join&&l.patch){
    for(const poly of part.pieces){
     const v=clipped(poly,l,-l.keep);if(v)paint(v,l.tint||0xca9564,.024)
    }
   }
   const h=.025+(j++)*.0013;
   for(const sign of [-1,1]){
    if(l.join)add(segment(l,.029,.007),l.glue?0xffefcf:l.tint||0xe6b85d,h*sign,C.tape);
    add(segment(l,.007),0xfffae4,(h+.001)*sign)
   }
  }
  result.push(new Float64Array(out))
 }
 return result
}
function sheetPose(a,x,y,z){
 let ca=cos(a.a),sa=sin(a.a),w=a.scale;
 const dead=!a.alive,drop=dead?clamp(a.fall/.72,0,1):0;
 const prone=a.repair>0||a.duck>0||(a.legs===1&&a.walk);
 const lean=prone?1.27:drop*1.57,cl=cos(lean),sl=sin(lean);
 const foot=a.legs===0||a.role==='boss'&&a.legs<2?-.54:0;
 y+=w*foot*cl+(prone?.1:0)+a.air;
 if(!a.model)a.model=bake(a);
 let motion=a.swing,time=a.duration?clamp(1-motion/a.duration,0,1):0;
 const arc=sin(PI*time),walking=a.walk&&!dead;
 for(let i=0;i<5;i++){
  const g=a.model[i],sign=i%2?-1:1;
  const step=walking?sin(a.phase*PI)*sign:0;
  let angleZ=i===0?0:i<3?sign*(a.windup?.95:arc*.96+step*.11):step*.12;
  if(prone&&i>0&&i<3)angleZ=sign*(.77+step*.47);
  const s=sin(angleZ),c=cos(angleZ),u=C.pivots[i][0],v=C.pivots[i][1];
  let lift=i>2?max(0,step)*.19:0,forward=step*(i>2?.32:-.14);
  if(prone&&i>0&&i<3)forward=.3+.1*step;
  let b=i>2&&a.legs===1?a.anchor:a.a,sb=sin(b),cb=cos(b);
  for(let j=0;j<g.length;j+=4){
   const U=g[j]-u,V=g[j+1]-v,h=u+U*c-V*s+(dead?drop*sign*.1:0);
   const Y=v+U*s+V*c+lift,depth=g[j+2]+forward;
   const d=(Y*sl+depth*cl)*w;
   const buf=g[j+3]<0?edges:actors;
   buf.v(x+cb*h*w+sb*d,y+(Y*cl-depth*sl)*w,z+sb*h*w-cb*d,g[j+3]<0?undefined:g[j+3],g[j],g[j+1])
  }
 }
 if(dead||prone)return;
 if(a===H){
  const flap=sin(tick*6)*.07;
  actors.quad(0xdb3d24,x,y+1.2,z,x-ca*.1,y+1.1,z-sa*.1,x-ca*.59-sa*.36,y+.97+flap,z-sa*.59+ca*.36,x-ca*.48-sa*.25,y+1.1+flap,z-sa*.48+ca*.25);
 }
 if(!a.hands||medic(a)||a.role==='folk'||a.role==='cart'||a.empty>0)return;
 const sc=a!==H,big=a.role==='boss';
 if(big&&(a.move==='fall'||a.move==='spin')&&(a.windup||a.stuck>0||a.flying))return;
 let hand=a.parts[2].attached?1:-1;
 const sheathed=a.blade==='sheath'&&!motion;
 const p=a.move==='left'?-1:a.move==='right'?1:hand;
 let swing=a.blade==='left'?-1:a.blade==='over'?0:1;
 if(motion)swing=(time*2-1)*p;
 for(let m=0;m<(sc&&a.hands===2?2:1);m++){
  const side=m?-1:1;
  const grip=big&&a.hands===2?side:hand;
  const tilt=a.windup?.95:arc*.96+(walking?sin(a.phase*PI)*grip:0)*.11;
  const dx=sheathed?-.16:grip*(.23+.14*cos(tilt)+.4*sin(tilt));
  const base=y+(sheathed?.846:1.1+.14*sin(tilt)-.4*cos(tilt))*w;
  const fx=x+ca*dx*w-sa*.027,fz=z+sa*dx*w+ca*.027;
  let right=sc?(big?side*.55:side*.16)*(a.windup?1.9:1):sheathed?-.61:swing*.84;
  let up=sc?(a.windup?.83:.41):sheathed?-.28:a.move==='chop'&&motion?1-time*1.7:a.blade==='over'?.97:.41;
  let out=sc?.45:sheathed?-.25:.23;
  if(motion){out+=arc*1.47;if(a.move==='point')right*=.25;if(a.move==='down')up=-.65*arc}
  const tx=fx+(right*ca+sa*out)*w,tz=fz+(right*sa-ca*out)*w,ty=base+w*up;
  const width=(big?.115:.046)*w;
  const cross=atan2(up,right),u=-sin(cross)*width,v=cos(cross)*width;
  actors.quad(sheathed?0x27343c:sc?0xe0bc86:0xfff2ce,fx+ca*u,base+v,fz+sa*u,fx-ca*u,base-v,fz-sa*u,tx-ca*u*.36,ty-v*.36,tz-sa*u*.36,tx+ca*u*.36,ty+v*.36,tz+sa*u*.36);
  actors.tri(0x344349,fx+ca*u,base+v,fz+sa*u,tx+ca*u*.38,ty+v*.38,tz+sa*u*.38,fx,base,fz);
  if(sheathed){actors.quad(0x503429,fx,base-.02,fz,fx,base+.04,fz,fx+ca*.41,base+.22,fz+sa*.41,fx+ca*.41,base+.16,fz+sa*.41)}
  if(!sheathed)actors.tri(sc?0xf1c88a:0xfff5db,fx,base,fz,tx,ty,tz,fx+ca*width,base+.05,fz+sa*width);
  actors.quad(0xc99241,fx-ca*.081,base-.04,fz-sa*.081,fx+ca*.081,base-.04,fz+sa*.081,fx+ca*.081,base+.02,fz+sa*.081,fx-ca*.081,base+.02,fz-sa*.081)
 }
}
