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
 const dark=0x949ca6,coat=hero?C.prime:med?0xffffff:boss?0xc6c9ce:foe?0xe0e2e6:0xf6f6f6;
 const accent=hero?0xffffff:med?0xe4e6e9:foe?0xadb1b9:0xeaecef;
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
    for(const t of tris)for(const j of t)out.push(p[j][0],p[j][1],typeof z==='function'?z(p[j]):z,k);
   }
  }
  function paint(p,k,z=.007,side=0){if(side>=0)add(p,k,z);if(side<=0)add(p,k,-z)}
  // Lift a paper facet along its fold. Clipped vertices stay on the same plane.
  function facet(k,A,B,D,face=0){
   const u=B[0]-A[0],v=B[1]-A[1],x=D[0]-A[0],y=D[1]-A[1],det=u*y-v*x;
   if(abs(det)<1e-8)return;
   const m=((B[2]-A[2])*y-(D[2]-A[2])*v)/det,n=((D[2]-A[2])*u-(B[2]-A[2])*x)/det;
   for(let s=-1;s<=1;s+=2)if(!face||s===face)add([A,B,D],k,p=>s*(A[2]+m*(p[0]-A[0])+n*(p[1]-A[1])));
  }
  for(const poly of part.pieces)add(poly,i===0?skin:i<3?coat:dark,0,C.thickness+(a.fold?.003:0),0,false);
  if(!i){
   paint([[-.26,1.145],[0,1.22],[.26,1.145],[.19,.85],[.27,.58],[-.27,.58],[-.19,.85]],coat);
   paint([[0,1.18],[.26,1.145],[.19,.85],[.27,.58],[.04,.61]],hero?0xedeff2:0xdce1e6,.008);
   paint([[-.24,1.14],[-.12,1.19],[.17,.81],[.1,.84]],0xbdc4cb,.009);
   paint(rect(-.2,.8,.4,.075),dark,.01);
   paint(rect(-.21,.835,.42,.023),0xffffff,.011);
   paint([[-.245,1.17],[0,1.25],[.24,1.17],[-.08,1.07]],accent,.012);
   paint([[-.20,1.46],[0,1.58],[.19,1.46],[.16,1.38],[-.2,1.39]],dark,.009);
   paint([[-.172,1.42],[.172,1.42],[.152,1.25],[0,1.21],[-.17,1.27]],dark,.011,-1);
   for(const s of [-1,1]){
    const a=[s*.25,1.14,.011],b=[s*.195,.87,.011],m=[s*.135,1.03,.05],h=[0,.886,.022];
    facet(coat,a,m,h);facet(0xc8cdd3,a,m,b);facet(0xe3e7ea,m,b,h);
    facet(0xffffff,[s*.26,1.142,.012],[s*.092,1.222,.02],[0,1.035,.058]);
    facet(0xb4bbc5,[s*.26,1.142,.013],[0,1.035,.058],[s*.17,1.072,.05]);
    facet(0xfafafa,[s*.263,.58,.012],[s*.19,.795,.014],[s*.132,.596,.048]);
    facet(0xc6cbd1,[s*.19,.795,.014],[s*.132,.596,.048],[s*.079,.595,.013]);
    facet(0xffffff,[0,.77,.016],[s*.15,.79,.02],[0,.56,.04]);
    facet(0xced3db,[s*.15,.79,.02],[s*.13,.605,.026],[0,.56,.04])
   }
   facet(0xd3d8df,[-.16,1.408,.021],[0,1.40,.073],[0,1.207,.038],-1);
   facet(0xf6f7f8,[.16,1.408,.021],[0,1.40,.073],[0,1.207,.038],-1);
   facet(0xc3c9d1,[.16,1.408,.021],[.149,1.276,.023],[0,1.207,.038],-1);
   facet(0xb5bdc6,[-.16,1.408,.021],[-.149,1.276,.023],[0,1.207,.038],-1);
   paint([[0,1.056],[.075,.98],[0,.904],[-.075,.98]],0x636c79,.063,-1);
   paint([[0,1.03],[.035,.98],[0,.93],[-.035,.98]],0xffffff,.064,-1);
   for(const s of [-1,1]){
    let u=.072*s;
    if(a.alive)paint([[u-.025,1.363-s*.008],[u+.025,1.363+s*.008],[u+.017,1.32],[u-.014,1.32]],0x303440,.014,1);
    else for(let j of [-1,1])paint(segment({x:u-.032,y:1.34-.032*j,ang:j*PI/4,len:.09},.008),0x303440,.014,1);
   }
   if(foe)paint([[-.16,1.3],[0,1.32],[.16,1.3],[.08,1.215],[-.08,1.215]],accent,.011,1);
   if(hero||a.role==='cart'){
    // A pleated brim, with a folded rim on both sides.
    const peak=[0,1.665,.019];
    for(let s=-1;s<=1;s+=2){
     let p=[0,1.432,.218];
     for(let j=1;j<=6;j++){
      const r=j*PI/12;
      const q=[s*.382*sin(r),1.432+.032*(1-cos(r))+(j%2)*.007,.018+.2*cos(r)-(j%2)*.023];
      facet(j%2?0xfdfdfd:0xe5e9ef,peak,p,q);
      const l=[p[0],p[1]-.019,p[2]],h=[q[0],q[1]-.019,q[2]];
      facet(0x79818d,p,q,l);facet(0x79818d,l,q,h);p=q
     }
    }
    paint(rect(-.018,1.647,.036,.024),0x8d96a1,.023)
   }else if(boss||foe){
    paint([[-.2,1.48],[-.26,1.66],[0,1.52],[.26,1.66],[.2,1.44]],boss?0xe8ecf2:dark,.02);
    for(let n=0;n<a.rank;n++)paint(rect(-.13+.055*n,1.45,.025,.045),0x525863,.023,1)
   }else if(med){paint(rect(-.18,1.42,.36,.09),0xffffff,.012);paint(rect(-.03,1.43,.06,.06),0x777e85,.013)}
   if(a.fold)paint([[-.19,.81],[-.11,1.12],[-.089,1.11],[-.17,.81]],0xc9ced4,.019);
   if(a.front)paint(rect(-.15,.76,.3,.023),0x9098a2,.018,1);
   if(a.back)paint(rect(-.15,.76,.3,.023),0x9098a2,.018,-1)
  }else{
   const s=i%2?-1:1;
   if(i<3){
    const a=[s*.222,1.15,.011],b=[s*.33,1.11,.019],c=[s*.441,.805,.013],f=[s*.29,.82,.012],m=[s*.33,.93,.072];
    facet(0xfafafa,a,b,m);facet(0xe2e7ec,b,m,c);facet(0xffffff,a,m,f);facet(0xc0c6ce,f,m,c);
    facet(0xffffff,b,[s*.38,1.032,.054],[s*.206,1.144,.03]);
    facet(0xc0c7d1,[s*.38,1.032,.054],[s*.206,1.144,.03],[s*.306,1.008,.068]);
    paint([[s*.22,1.14],[s*.344,1.07],[s*.405,.81],[s*.29,.84]],coat,.008);
    paint([[s*.29,.84],[s*.415,.81],[s*.44,.75],[s*.295,.77]],accent,.009);
    paint(rect(s*.37-.052,.646,.104,.11),skin,.008)
   }else{
    facet(0xf0f2f5,[s*.19,.675,.004],[s*.024,.624,.005],[s*.154,.322,.055]);
    facet(0xe1e4e9,[s*.21,.338,.009],[s*.19,.652,.005],[s*.154,.322,.055]);
    facet(0xb1b7c3,[s*.024,.624,.005],[s*.154,.322,.055],[s*.055,.33,.012]);
    facet(0xfafafa,[s*.215,.33,.01],[s*.053,.33,.01],[s*.117,.117,.037]);
    facet(0xf1f2f4,[s*.049,.104,.015],[s*.196,.106,.015],[s*.253,.024,.044]);
    paint(rect(s*.14-.08,.14,.16,.20),0xedeef0);
    paint(rect(s*.15-.101,.015,.202,.087),dark,.009)
   }
  }
  let j=0;
  for(const l of part.bridges){
   if(l.singe){paint(segment(l,.028),0x66696d,.019);continue}
   if(l.join&&l.patch){
    for(const poly of part.pieces){
     const v=clipped(poly,l,-l.keep);if(v)paint(v,C.tapeTint.includes(l.tint)?l.tint:0xa8afb4,.024)
    }
   }
   const h=.074+(j++)*.0013;
   for(const sign of [-1,1]){
    if(l.join)add(segment(l,.029,.007),l.glue?0xe6e8ea:C.tapeTint.includes(l.tint)?l.tint:0xaeb6bc,h*sign,C.tape);
    add(segment(l,.007),0xffffff,(h+.001)*sign)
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
  const flap=sin(tick*4)*.075,tail=cos(tick*3.2)*.08;
  const X=x-ca*.25-sa*.21,Y=y+1.15+flap*.4,Z=z-sa*.25+ca*.21;
  const q=x-ca*.48-sa*.31,r=y+1.02+flap,t=z-sa*.48+ca*.31;
  actors.tri(0xc1c7ce,x-sa*.093,y+1.224,z+ca*.093,X,Y+.085,Z,X,Y-.05,Z);
  actors.tri(0x7f8793,x-sa*.093,y+1.22,z+ca*.093,X,Y-.05,Z,x-sa*.09,y+1.11,z+ca*.09);
  actors.tri(0xffffff,X,Y+.085,Z,q,r+.012,t,X,Y-.05,Z);
  actors.tri(0xc2c8d0,X,Y-.05,Z,q,r+.012,t,q,r-.106,t);
  actors.tri(0xf4f5f6,q,r-.106,t,q,r+.012,t,q-ca*.22-sa*tail,r-.07+tail,t-sa*.22+ca*tail)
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
  actors.quad(sheathed?0xa1a7af:sc?0xd3d5d8:0xffffff,fx+ca*u,base+v,fz+sa*u,fx-ca*u,base-v,fz-sa*u,tx-ca*u*.36,ty-v*.36,tz-sa*u*.36,tx+ca*u*.36,ty+v*.36,tz+sa*u*.36);
  actors.tri(0x777d87,fx+ca*u,base+v,fz+sa*u,tx+ca*u*.38,ty+v*.38,tz+sa*u*.38,fx,base,fz);
  if(sheathed){actors.quad(0xcdd1d5,fx,base-.02,fz,fx,base+.04,fz,fx+ca*.41,base+.22,fz+sa*.41,fx+ca*.41,base+.16,fz+sa*.41)}
  if(!sheathed)actors.tri(sc?0xffffff:0xffffff,fx,base,fz,tx,ty,tz,fx+ca*width,base+.05,fz+sa*width);
  actors.quad(0x949aa3,fx-ca*.081,base-.04,fz-sa*.081,fx+ca*.081,base-.04,fz+sa*.081,fx+ca*.081,base+.02,fz+sa*.081,fx-ca*.081,base+.02,fz-sa*.081)
 }
}
