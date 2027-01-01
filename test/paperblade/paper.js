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
const actors=new Batch(20000,mat),edges=new Batch(7000,edgeMat),shadow=new Batch(700,shade);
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
  if(l.join){
   // Tape holds the sheet together again, so the sheet is never sliced here.
   // Slicing every existing fragment made the fragment count double per patch
   // and per death, which is what used to freeze the page after a body was cut
   // clean in half and then stitched back together on respawn.
   r.glued=!!l.glue||r.glued;r.hasTape=true;
   r.bridges.push(l);continue
  }
  const z=slicePolygon(r.poly,l);
  if(!z[1])continue;
  r.poly=z[l.keep>0?0:1];r.cuts.push(l);
  r.pieces=r.pieces.map(q=>clipped(q,l,l.keep)).filter(Boolean);
  // The ceiling has to bite inside the loop, not after it: one long cut log could
  // otherwise multiply the scraps past any budget before the check ever ran.
  if(r.pieces.length>8)r.pieces=[r.poly];
  if(l.i){r.attached=false;if(bodyArea(r.poly)<bodyArea(C.shapes[l.i])*.6)r.gone=true}
  r.bridges.push(l)
 }
 // Hard ceiling: a long cut log can only ever produce a handful of visible
 // scraps before it stops paying for itself.
 for(const r of p)if(r.pieces.length>8)r.pieces=[r.poly];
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
// A hand-cut rectangle: every corner and edge midpoint is nudged, so no edge is
// ever perfectly straight. This one rule is what separates a paper cut-out from
// a colour block printed on a sheet.
function cutRect(u,v,w,h,seed){
 const j=(i,k)=>(rnd(seed*17.3+i*4.1+k*9.7)*2-1)*.0068;
 return [
  [u+j(0,0),v+j(0,1)],
  [u+w*.5+j(1,0),v+j(1,1)],
  [u+w+j(2,0),v+j(2,1)],
  [u+w+j(3,0),v+h*.5+j(3,1)],
  [u+w+j(4,0),v+h+j(4,1)],
  [u+w*.5+j(5,0),v+h+j(5,1)],
  [u+j(6,0),v+h+j(6,1)],
  [u+j(7,0),v+h*.5+j(7,1)]
 ]
}
function bowl(cx,cy,rx,ry,flat,n){
 const p=[[cx-rx,flat]];
 for(let j=n-1;j>=1;j--){const a=PI*j/n;p.push([cx+cos(a)*rx,cy+sin(a)*ry])}
 p.push([cx+rx,flat]);return p
}
function dome(cx,cy,rx,ry,flat,n){
 const p=[[cx-rx,flat]];
 for(let j=0;j<=n;j++){const a=-PI*j/n;p.push([cx+cos(a)*rx,cy+sin(a)*ry])}
 p.push([cx+rx,flat]);return p
}
function band(u,v,U,V,w){
 const dx=U-u,dy=V-v,l=hypot(dx,dy)||1,nx=-dy/l*w*.5,ny=dx/l*w*.5;
 return [[u+nx,v+ny],[U+nx,V+ny],[U-nx,V-ny],[u-nx,v-ny]]
}
function dim(c,f){
 const ch=s=>max(0,min(255,round(s*f)));
 return ch((c>>16)&255)<<16|ch((c>>8)&255)<<8|ch(c&255)
}
// Keep the saved cutting polygons and give only the visible edge a hand-cut contour.
function oval(x,y,w,h,n){
 const r=[];
 for(let j=0;j<n;j++){let a=TAU*j/n;r.push([x+w*cos(a),y+h*sin(a)])}
 return r
}
function silhouette(i){
 if(!i){
  const shape=[[-.069,1.174],[-.076,1.206]];
  for(let j=0;j<=24;j++){
   const a=-1.97-j*(TAU-.8)/24;
   shape.push([cos(a)*.204,1.393+sin(a)*.197])
  }
  return shape.concat([[.076,1.206],[.069,1.174],[.205,1.139],[.221,1.072],[.187,.83],[.195,.632],[.176,.58],[-.174,.58],[-.195,.632],[-.187,.83],[-.221,1.072],[-.205,1.139]])
 }
 const s=i%2?-1:1;
 const line=i<3?[[.152,1.142],[.216,1.139],[.262,1.108],[.372,.766],[.380,.708],[.366,.676],[.336,.656],[.306,.666],[.284,.702],[.155,1.016]]:
 [[.182,.66],[.202,.071],[.189,.024],[.159,.011],[.087,.012],[.061,.031],[.055,.08],[.022,.604],[.043,.65]];
 return line.map(v=>[v[0]*s,v[1]])
}
const outlines=C.shapes.map((p,i)=>silhouette(i));
function visiblePieces(a,i){
 let sheets=[outlines[i]];
 for(const l of a.log){
  if(l.i!==i||l.singe)continue;
  // Tape and stitches put the sheet back together, so they never multiply it.
  if(l.join)continue;
  const next=[];
  for(const p of sheets){const q=clipped(p,l,l.keep);if(q)next.push(q)}
  sheets=next;
  if(sheets.length>8){sheets=[a.parts[i].poly];break}
 }
 return sheets
}
// A cut edge reads as a faint darker hairline hugging the contour. At this
// scale real thickness is under one pixel, so the line is what sells the paper.
function rimEdge(p,out,k,z0,thick,hair){
 const n=p.length;if(n<3)return;
 let s=0;
 for(let j=0;j<n;j++){const A=p[j],B=p[(j+1)%n];s+=A[0]*B[1]-B[0]*A[1]}
 const sg=s>0?1:-1,w=.0115,Z=z0+thick*.5+.0004,SY=Z+.0002;
 for(let j=0;j<n;j++){
  const A=p[j],B=p[(j+1)%n];
  const dx=B[0]-A[0],dy=B[1]-A[1],l=hypot(dx,dy)||1;
  const nx=sg*dy/l,ny=-sg*dx/l;
  // Torn fibres escape the cut. A few pale threads per edge is what makes a
  // silhouette read as paper rather than as a printed shape.
  if(hair&&rnd(j*4.7+n*9.1)>.42){
   const t=.15+rnd(j*6.3)*.7,px=A[0]+dx*t,py=A[1]+dy*t;
   const len=.014+rnd(j*8.9+n*2.2)*.018,bend=(rnd(j*5.1)-.5)*1.9,bw=.0024;
   const hx=px+nx*len+dx/l*len*bend,hy=py+ny*len+dy/l*len*bend;
   out.push(px-dx/l*bw,py-dy/l*bw,SY,k,
            px+dx/l*bw,py+dy/l*bw,SY,k,
            hx,hy,SY,k)
  }
  // The outer edge of the rim wanders in and out, so the silhouette itself is
  // ragged instead of being a clean vector outline.
  const wa=w*(.42+rnd(j*13.1+n*5.3)*1.9),wb=w*(.42+rnd((j+1)*13.1+n*5.3)*1.9);
  const ax=A[0]+nx*wa,ay=A[1]+ny*wa,bx=B[0]+nx*wb,by=B[1]+ny*wb;
  out.push(A[0],A[1],Z,k,ax,ay,Z,k,bx,by,Z,k);
  out.push(A[0],A[1],Z,k,bx,by,Z,k,B[0],B[1],Z,k)
 }
}

function bake(a){
 const foe=hostile(a),skin=C.skins[a.skin],ink=0x29282a;
 const result=[];
 for(const part of a.parts){
  const out=[],i=part.i;
  if(i&&part.gone){result.push(out);continue}
  // Extruded surfaces and separate pure white cut edges.
  function add(p,k,z=0,thick=0,side=0,cut=true){
   if(cut)for(const l of part.cuts){p=clipped(p,l,l.keep);if(!p)return}
   if(!p||p.length<3)return;
   // A hair of irregularity along the contour: hand-cut edges, never a lathed board.
   p=p.map((v,j)=>[v[0]+(rnd(j*7.13+part.i*31.7+.5)-.5)*.0055,v[1]+(rnd(j*3.71+part.i*17.3+2.2)-.5)*.0055]);
   if(thick){
    const sh=new T.Shape();sh.moveTo(...p[0]);for(let j=1;j<p.length;j++)sh.lineTo(...p[j]);sh.closePath();
    const g=new T.ExtrudeGeometry(sh,{depth:thick,bevelEnabled:false,steps:1,curveSegments:1});
    const t=g.attributes.position,limit=g.groups[0].count;
    for(let j=0;j<t.count;j++){
     // The face stays flat. A crumpled normal would read as texture, and paper
     // has none; only the silhouette is allowed to be ragged.
     const wob=(rnd(j*11.7+part.i*29.3+1.7)-.5)*.0003;
     out.push(t.getX(j),t.getY(j),t.getZ(j)+z-thick/2+wob,j<limit?k:-1)
    }
    g.dispose()
   }else{
    const tris=T.ShapeUtils.triangulateShape(p.map(v=>new T.Vector2(...v)),[]);
    for(const t of tris)for(const j of t)out.push(p[j][0],p[j][1],z,k);
   }
  }
  function paint(p,k,z=.007,side=0,dep=0){if(side>=0)add(p,k,z);if(side<=0)add(p,k,-z)}
  // A sheet laid on top of another sheet. The shadow under it is what tells the
  // eye this is a separate layer, and the nudged cut is what tells it the layer
  // was cut by hand rather than filled in with a colour.
  function card(u,v,w,h,seed,k,z,side,dep){
   const p=cutRect(u,v,w,h,seed),sd=side||0;
   paint(p.map(q=>[q[0]+.0036,q[1]-.0032]),dim(k,.62),z-.0015,sd);
   paint(p,k,z,sd,dep);
   if(sd>=0)rimEdge(p,out,dim(k,.56),z,thick*.6,false)
  }
  function cardBand(u,v,U,V,w,seed,k,z,side,dep){
   const p=band(u,v,U,V,w+(rnd(seed*7.3)-.5)*.005),sd=side||0;
   paint(p.map(q=>[q[0]+.0032,q[1]-.0028]),dim(k,.62),z-.0015,sd);
   paint(p,k,z,sd,dep);
   if(sd>=0)rimEdge(p,out,dim(k,.56),z,thick*.6,false)
  }
  function cardPoly(base,seed,k,z,side,dep){
   const sd=side||0,p=base.map((q,i)=>[q[0]+(rnd(seed*11.7+i*3.3)*2-1)*.0055,q[1]+(rnd(seed*5.9+i*7.7)*2-1)*.0055]);
   paint(p.map(q=>[q[0]+.0036,q[1]-.0032]),dim(k,.62),z-.0015,sd);
   paint(p,k,z,sd,dep);
   if(sd>=0)rimEdge(p,out,dim(k,.56),z,thick*.6,false)
  }
  // A folded shell is a fan of flat facets meeting at creases. One tone step
  // between neighbours, plus a dark seam and a bright turn-over line, is what
  // makes a paper bowl read as folded rather than drawn on.
  function facets(poly,cx,cy,seed,k,z,side,dep){
   const sd=side||0,n=poly.length;
   paint(poly,dim(k,.86),z-.0012,sd);
   for(let j=0;j<n-1;j++){
    const A=poly[j],B=poly[j+1];
    if(hypot(B[0]-A[0],B[1]-A[1])<.004)continue;
    const tri=[[cx,cy],A,B].map((q,m)=>[q[0]+(rnd(seed*13.7+j*5.1+m*7.9)-.5)*.0042,q[1]+(rnd(seed*8.3+j*2.7+m*3.1)-.5)*.0042]);
    paint(tri,dim(k,j%2?1.0:.962),z,sd,dep);
    paint(band(A[0],A[1],B[0],B[1],.0042),dim(k,.82),z+.0006,sd);
    paint(band(A[0]+(B[0]-A[0])*.04,A[1]+(B[1]-A[1])*.04,B[0]-(B[0]-A[0])*.04,B[1]-(B[1]-A[1])*.04,.0022),dim(k,1.05),z+.001,sd)
   }
   if(sd>=0)rimEdge(poly,out,dim(k,.60),z,thick*1.2,false)
  }
  // A crease is a fold, not a printed stripe: a dark valley with the paper's
  // bright turn-over right beside it, so the sheet reads as thicker there.
  function crease(x,y,w,h,k,z,side){
   const sd=side||0;
   paint(rect(x,y,w,h),0xa79e8b,z,sd);
   if(w>h)paint(rect(x,y+h*.55,w,h*.5),dim(k,1.08),z+.0006,sd);
   else paint(rect(x+w*.62,y,w*.55,h),dim(k,1.08),z+.0006,sd)
  }
  const sheets=visiblePieces(a,i);
  const thick=C.thickness+(a.fold?.003:0);
  // Limbs sit a shade under the body sheet, the way a cut-out stack catches
  // less light the deeper it goes. One tone step is enough to read as layers.
  const limb=i?dim(skin,.945):skin;
  // Only the intact sheet pays for an extruded rim. Every loose scrap uses flat
  // triangulation instead: extruding each of them built a fresh ExtrudeGeometry
  // per scrap per rebuild, which is what made a body that had been cut many times
  // stutter for dozens of frames the moment another blade landed.
  let solid=1;
  for(const poly of sheets)add(poly,limb,i?.009:0,solid-->0?thick:0,0,false);
  for(const poly of sheets)rimEdge(poly,out,0x8b7c66,i?.009:0,thick,!i);
  // A sheet that has actually been cut shows the pale inner fibre along the
  // whole seam. Without this the part simply reads as "drawn a little shorter",
  // which is exactly what made a severed arm look untouched.
  for(const l of a.parts[i].cuts){
   if(!l.len||l.singe)continue;
   paint(segment({x:l.x,y:l.y,ang:l.ang,len:l.len},.0075),0xfffbf0,i?.0105:.0035,0)
  }
  if(i===3||i===4){
   const s=i%2?-1:1,u=s>0?.036:-.194;
   // Trousers. The legs are separate sheets, so the robe below the sash has to
   // be painted onto them or it would not move with the stride. Split into two
   // bands so the knee still folds instead of dragging one rigid rectangle.
   const grm=(a===H?(S&&S.gear?S.gear.armor|0:2):2);
   if(grm>0){
   card(u,.300,.158,.300,3+i,0xe6e1d4,.0122,0,.0040);
   card(u,.148,.158,.156,9+i,0xddd8ca,.0124,0,.0042);
   card(u,.118,.172,.034,15+i,0xa79e8b,.0128,0,.0046);
   if(grm>1)card(u,.330,.170,.096,17+i,0xdfd9ca,.0134,0,.0050);
   }
   // Horizontal folds across the trouser: creases, not a printed stripe.
   crease(u-.003,.300,.164,.0055,0xe6e1d4,.0130);
   crease(u-.003,.148,.164,.0055,0xddd8ca,.0130)
  }
  if(i===1||i===2){
   const s=i%2?-1:1;
   // A fist, not the end of a stick, plus a bracer band that divides the hand
   // from the sleeve. Two extra sheets per arm are what stop the limbs from
   // reading as flat sticks when the figure is only 40 pixels tall.
   card(s*.300-.050,.624,.100,.082,21+i,dim(skin,.912),.0086);
   card(s*.300-.050,.700,.100,.013,27+i,dim(skin,.84),.0092);
   if(a===H?(S&&S.gear?S.gear.armor|0:2):2)cardBand(s*.198,.938,s*.242,.758,.072,33+i,0xdad4c5,.0076,0,.0044)
  }
  if(i===0){
   const grm=(a===H?(S&&S.gear?S.gear.armor|0:2):2);
   // A robe front. Two bands run from the collarbones down to the sash, the way
   // a folded paper kimono overlaps, and a small knot sits where they meet.
   // Without them the torso is one blank sheet and reads as a mannequin.
   cardBand(-.176,1.086,-.010,.812,.046,41,0xdad4c5,.0082,1,.0038);
   cardBand(.176,1.086,.010,.812,.046,47,0xd0cabb,.0089,1,.0044);
   card(-.026,.792,.052,.024,53,0xd2ccbe,.0096,1,.0040);
   // The back of a robe has no collar, it has the knot of the sash holding it shut.
   card(-.064,.596,.128,.092,59,0xc9c2b2,.0102,-1,.0042);
   cardBand(-.052,.596,-.070,.442,.028,61,0xc9c2b2,.0094,-1,.0036);
   cardBand(.052,.596,.070,.442,.028,67,0xc9c2b2,.0094,-1,.0036);
   // Fold creases. A sheet this large was folded flat before it was ever worn,
   // so two pale creases run down the middle of it.
   paint(rect(-.0035,1.060,.007,.216),dim(skin,.925),.0066,0);
   paint(rect(-.0035,.690,.007,.212),dim(skin,.925),.0066,0);
   // The gap under the chin is what separates the head sheet from the body one.
   paint(rect(-.068,1.176,.136,.015),dim(skin,.855),.0080,0);
   // Unarmoured, the head is a bare sheet: no kabuto, no side boards, no sash.
   // The armour is bought in a village and laced on over the head.
   // The second tier is a breastplate laced over the robe: one big sheet, no trim.
   if(grm>1){
    card(-.158,1.060,.316,.300,111,0xdfd9ca,.0086,1,.0050);
    card(-.158,1.356,.316,.022,113,0x9f9683,.0110,1,.0054);
    for(let j=-1;j<=1;j++)crease(j*.084-.0035,1.070,.007,.282,0xdfd9ca,.0112,1);
    crease(-.158,1.212,.316,.007,0xdfd9ca,.0112,1);
    crease(-.158,1.086,.316,.006,0xdfd9ca,.0112,1)
   }
   if(grm>0){
   // ---- a paper kabuto: bowl, brow visor, horns, flared side boards, strap.
   // Every piece is nearly white paper; the folds, not the paint, draw the shape.
   facets(bowl(0,1.472,.218,.166,1.472,8),0,1.472,81,0xe3ded0,.0094,1,.0038);
   card(-.252,1.468,.504,.038,85,0xd4cebf,.0106,1,.0040);
   for(const s of [-1,1]){
    cardPoly([[s*.016,1.598],[s*.070,1.716],[s*.108,1.842],[s*.050,1.700]],97+s,0xe9e3d3,.0112,1,.0038);
    cardPoly([[s*.016,1.598],[s*.050,1.700],[s*.108,1.842]],101+s,0xe3ded0,.0106,1,.0032)
   }
   card(-.022,1.600,.044,.024,105,0xa79e8b,.0118,1,.0042);
   facets(dome(0,1.262,.228,.352,1.262,8),0,1.270,87,0xd8d3c5,.0092,-1,.0042);
   card(-.226,1.252,.452,.022,89,0xd2ccbe,.0098,-1,.0044);
   for(const s of [-1,1]){
    cardPoly([[s*.204,1.436],[s*.312,1.410],[s*.322,1.252],[s*.216,1.236]],93+s,0xe6e1d4,.0096,0,.0048);
    cardPoly([[s*.218,1.418],[s*.306,1.398],[s*.314,1.292],[s*.228,1.278]],95+s,0xe9e3d3,.0102,0,.0038)
   }
   card(-.096,1.188,.192,.014,107,0xc6bfb0,.0098,0,.0034);
   // A sash sits a hair in front of the body sheet, so the figure reads as
   // several sheets layered on top of one another.
   card(-.172,.598,.344,.068,71,0xa79e8b,.0075,0,.0044);
   card(-.028,.598,.056,.068,77,0xb2ab99,.0095,0,.0038);
   }
   // The front alone carries two eyes and a mouth.
   for(const s of [-1,1]){
    const x=s*.073;
    if(!a.alive){
     for(const j of [-1,1])paint(segment({x:x-.018,y:1.417-.018*j,ang:j*PI/4,len:.051},.0055),ink,.012,1)
    }else if(foe){
     paint(oval(x,1.413,.020,.022,10).map(v=>[v[0],v[1]+.52*s*(v[0]-x)]),ink,.012,1)
    }else paint(oval(x,1.408,.015,.024,12),ink,.0125,1)
   }
   let u=-.048,v=1.357;
   for(let j=1;j<=8;j++){
    const U=.048*(j/4-1),V=1.357-(1-(U/.048)**2)*(a.alive?(foe?-.013:.017):0);
    paint(segment({x:u,y:v,ang:atan2(V-v,U-u),len:hypot(U-u,V-v)},.006,.001),ink,.012,1);
    u=U;v=V
   }
  }
  let j=0;
  for(const l of part.bridges){
   if(l.singe){paint(segment(l,.028),0x66696d,.019);continue}
   if(l.join&&l.patch){
    for(const poly of sheets){
     const v=clipped(poly,l,-l.keep);if(v)paint(v,C.tapeTint.includes(l.tint)?l.tint:0xa8afb4,.024)
    }
   }
   const h=(l.patch?.028:.019)+(j++)*.0013;
   // Retain the exposed edge on a lost piece and the tape line on a repair.
   if(!l.join)paint(segment(l,.017,.003),0x99765a,h);
   for(const sign of [-1,1]){
    if(l.join)add(segment(l,.029,.007),l.glue?0xe6e8ea:C.tapeTint.includes(l.tint)?l.tint:0xaeb6bc,h*sign,C.tape);
    add(segment(l,.007),0xffffff,(h+.001)*sign)
   }
  }
  result.push(new Float64Array(out))
 }
 return result
}
// Shoulder, hip and paper edges share the same deformation. Weapon roots
// are sampled from the wrist in that same pose, including during a turn.
const wrist=new T.Vector3(),offhand=new T.Vector3();
function sheetPose(a,x,y,z){
 const w=a.scale,dead=!a.alive,drop=dead?clamp(a.fall/.72,0,1):0;
 const prone=a.repair>0||a.duck>0||(a.legs===1&&a.walk);
 const lean=prone?1.27:drop*1.57,cl=cos(lean),sl=sin(lean);
 const foot=a.legs===0||a.role==='boss'&&a.legs<2?-.54:0;
 y+=w*foot*cl+(prone?.1:0)+a.air;
 if(!a.model)a.model=bake(a);
 const hero=a===H,armed=a.hands&&!medic(a)&&a.role!=='folk'&&a.role!=='cart'&&a.empty<=0;
 const ready=armed;
 const hand=a.parts[2].attached?1:-1;
 const beat=actionPose(a),p=beat.power,turn=hero?clamp(wrap(viewYaw()-a.a),-.96,.96):0;
 const moving=a.walk&&!dead&&!prone;
 const wave=moving?sin(a.phase*PI):0,breathe=dead||prone?0:sin(tick*2.6+a.id)*.008;
 const strafe=moving&&hero?sin(strideYaw-a.a):0,run=moving&&hero?cos(strideYaw-a.a):1;
 const bend=(prone||dead)?0:beat.bend+wave*wave*.047+(ready?.035:0);
 const twist=beat.twist+wave*.12*run+turn*.31+(ready&&hero?.09*hand:0);
 const facing=a.a+twist,fc=cos(facing),fs=sin(facing);
 const head=a.a+turn*.83+twist*.29,hc=cos(head),hs=sin(head);
 const ca=cos(a.a),sa=sin(a.a);
 const drift=wave*.058+beat.sway+strafe*.058+turn*.061;
 for(let i=0;i<5;i++){
  const g=a.model[i],sign=i%2?-1:1,arm=i===1||i===2,leg=i>2;
  const step=wave*sign;
  let angleZ=0,lift=0,forward=0,across=0;
  if(arm){
   const weapon=sign===hand,carry=ready&&weapon;
   angleZ=sign*((carry?.16:.052)+step*.20*run+(weapon?beat.raise:beat.counter)+a.air*.31);
   forward=-.30*step*run+(carry?.095:0)+(weapon?beat.reach:-.21*p);
   if(ready&&!hero){
    angleZ=sign*(-.11+beat.load*.48+beat.push*.12);
    forward=.18+.21*beat.push;
    lift=.08+.18*beat.load+.075*beat.push;
    across=sign*(-.067+.038*beat.load-.09*beat.push)
   }
   if(prone){lift=across=0;angleZ=sign*(.77+sin(a.phase*PI)*sign*.47);forward=.3+.1*sin(a.phase*PI)*sign}
  }else if(leg){
   const side=sign*hand;
   forward=step*.40*run+side*(p*.24+(ready?.076:0)+a.air*.2);
   across=step*.26*strafe+sign*(p*.115+(ready?.045:0));
   lift=(moving?max(0,cos(a.phase*PI)*sign)*.185:0)+a.air*(side>0?.21:.055)
  }
  const s=sin(angleZ),c=cos(angleZ),u=C.pivots[i][0],v=C.pivots[i][1];
  const anchored=leg&&a.legs===1,bc=anchored?cos(a.anchor):ca,bs=anchored?sin(a.anchor):sa;
  if(leg&&!dead&&!prone&&a.parts[i].attached&&a.air<.06&&lift<.09&&(hero||tier<2&&dist(a,H)<=9)){
   const X=x+w*(bc*(sign*.127+across)+bs*forward),Z=z+w*(bs*(sign*.127+across)-bc*forward);
   disk(shadow,X,groundAt(X,Z)+.019,Z,w*.144,w*.073)
  }
  const size=g.length;
  const guard=arm&&ready&&!prone,bladeSide=arm&&sign===hand&&hero&&ready;
  const grip=bladeSide?beat.cross:0;
  for(let j=0;j<size+(arm?4:0);j+=4){
   const palm=j===size;
   const px=palm?.355*sign:g[j],py=palm?.707:g[j+1];
   const U=px-u,V=py-v,joint=i?clamp(-V/(leg?.54:.395),0,1):0;
   const elbow=guard?clamp((joint-.37)/.63,0,1):0;
   const knee=leg?sin(PI*joint)*(lift*.32+bend*.24)*sign:0;
   const h=u+U*c-V*s+across*joint+grip*elbow+knee+(dead?drop*sign*.1:0);
   const anchor=leg?1-joint:1;
   const Y=v+U*s+V*c+lift*joint-bend*anchor+breathe*clamp((py-.59)*2,0,1);
   const depth=(palm?.009:g[j+2])+forward*joint+elbow*(bladeSide?.092:.068)+knee*sign*1.9;
   const d=Y*sl+depth*cl;
   const neck=i?0:clamp((py-1.13)/.1,0,1);
   const upper=arm?1:leg?0:clamp((py-.62)*3.5,0,1);
   const co=bc+(fc-bc)*upper+(hc-fc)*neck,si=bs+(fs-bs)*upper+(hs-fs)*neck;
   const side=drift*(arm?1:clamp((py-.56)*1.7,0,1))+beat.tilt*(arm?.5:max(0,py-.61));
   const lunge=(arm?1:clamp((py-.52)*1.4,0,1))*(beat.lean+(moving?.086*run:0));
   const X=x+(co*h+si*d+ca*side+sa*lunge)*w;
   const Z=z+(si*h-co*d+sa*side-ca*lunge)*w,B=y+(Y*cl-depth*sl)*w;
   if(palm){(sign===hand?wrist:offhand).set(X,B,Z);continue}
   const buf=g[j+3]<0?edges:actors;
   buf.v(X,B,Z,g[j+3]<0?undefined:g[j+3],px,py)
  }
 }
 if(dead||prone||!ready)return;
 if(hero){
  drawKatana(a,wrist,beat,hand);
  // The second blade is a real second weapon: lose either hand and that arm
  // leaves both the model and the damage output, which is what makes losing the
  // off hand feel like losing a blade instead of nothing.
  if(a.parts[1].attached&&a.parts[2].attached)drawKatana(a,offhand,beat,-hand,true)
 }
 else if(a.role==='boss'||a.shear){
  // Only the chief and the few shear-bearers still carry the shears: the giant
  // pair that drops out of the sky is the set-piece, the rest have become the
  // rare, readable sight they were meant to be.
  if(!(a.role==='boss'&&(a.move==='fall'||a.move==='spin')&&(a.windup||a.stuck>0||a.flying)))drawShears(a,wrist,offhand,beat,hand)
 }else{
  // Most of the gang fights with plain chopping blades now, so an ordinary
  // encounter is a sword exchange rather than another pair of scissors.
  drawKatana(a,wrist,beat,hand,false,true);
  if(a.hands===2&&a.parts[1].attached&&a.parts[2].attached)drawKatana(a,offhand,beat,-hand,true,true)
 }
}
// A ripped strip has a ragged coloured edge and a thinner exposed pulp edge.
// Coordinates are seeded in world space so fibres stay put as the camera moves.
function rip(b,k,x,y,z,X,Y,Z,u,v,w,n=7){
 const seed=13*x+Y+z*9;
 let a=x,c=y,d=z,h=.62;
 for(let j=1;j<=n;j++){
  const t=(j-.26+.26*rnd(seed+j*5))/n,f=j===n?1:t;
  const A=x+(X-x)*f,B=y+(Y-y)*f,D=z+(Z-z)*f;
  const H=.32+rnd(seed+j)*.62+.16*sin(seed+j*.9);
  const e=a+u*h,g=c+v*h,l=d+w*h,E=A+u*H,G=B+v*H,L=D+w*H;
  b.quad(k,a,c,d,A,B,D,E,G,L,e,g,l);
  const r=.06+.28*rnd(j+seed*42);
  b.tri(0xfff6df,e,g,l,E,G,L,(e+E)/2+u*r,(g+G)/2+v*r,(l+L)/2+w*r);
  a=A;c=B;d=D;h=H
 }
}
function sealMark(b,x,y,z,r,k,j){
 for(let l=0;l<12;l++){
  const a=l*PI/6,A=a+PI/6;
  b.tri(k,x,y,z+r*.08*j,x+sin(a)*r,y+cos(a)*r,z,x+sin(A)*r,y+cos(A)*r,z)
 }
 const t=z+r*.12*j;
 b.quad(0xe4bf86,x,y+.63*r,t,x+r*.38,y,t,x,y-.63*r,t,x-r*.38,y,t)
}
function craft(p,x,y,z){
 const rose=0xa55d4b,aqua=0x506c77;
 if(p.kind===0){
  const h=y+.68;
  // Lifted envelope corners and a hand-torn seal on both sides.
  for(const j of [-1,1]){
   const F=z+.328*j,M=z+.405*j;
   air.tri(0xb98c66,x-.42,y,F,x+.42,y,F,x+.023,y+.305,M);
   air.tri(0xf4e3bf,x-.42,h,F,x+.42,h,F,x+.023,y+.305,M);
   for(const t of [-1,1]){
    const X=x+.42*t;
    air.tri(t>0?0xd3b894:0xe6caa0,X,h,F,X,y,F,x+.023,y+.305,M);
    rip(air,0xf4e4c4,X,h,F,x+.023,y+.305,M,0,-.044,.019*j,7);
    rip(air,0xd69e6f,X,y,F,X,h,F,.036*t,0,.008*j,11)
   }
   rip(air,0xf3dfb7,x-.42,h,F,x+.42,h,F,0,.05,-.02*j,14);
   air.quad(aqua,x-.012,y,M,x+.048,y,M,x+.048,h+.01,M,x-.012,h+.01,M);
   sealMark(air,x+.021,y+.29,M+.012*j,.091,rose,j)
  }
  flat(air,aqua,x+.018,h+.009,z,.03,.405);
  flat(air,0xd3b682,x+.017,h+.012,z,.004,.405)
 }else if(p.kind===1){
  // Folded roof, a pasted window and an uneven strip of coloured paper.
  panel(air,rose,x,y,z+.024,.34,.88,0);
  panel(air,straw,x,y+.23,z+.034,.17,.41,0);
  panel(air,rose,x,y+.23,z+.038,.018,.41,0);
  panel(air,rose,x,y+.42,z+.04,.17,.031,0);
  for(const j of [-1,1]){
   rip(air,rose,x+j*.34,y,z+.024,x+j*.34,y+.88,z+.024,j*.055,0,.014,12);
   rip(air,inkBlue,x+j*.64,y+.88,z,x,y+1.38,z,.044*j,.048,.014,12)
  }
  rip(air,aqua,x-.64,y+.88,z+.038,x+.64,y+.88,z+.038,0,-.12,.032,17);
  panel(air,0xc1a575,x,y+1.023,z+.056,.144,.053,0)
 }else{
  for(let j=-2;j<=2;j++){
   const X=x+j*.22,h=y+.83-j*.13;
   const k=j%2?0xbb946a:0xe0c399;
   panel(air,k,X,y,z+.04,.087,h-y,0);
   rip(air,k,X-.087,h,z+.04,X+.087,h,z+.04,0,.08,.023,5);
   rip(air,k,X+.087,y,z+.04,X+.087,h,z+.04,.034,0,.026,6)
  }
  air.quad(aqua,x-.65,y+.34,z+.085,x+.65,y+.27,z+.085,x+.65,y+.406,z+.085,x-.65,y+.455,z+.085);
  rip(air,aqua,x-.65,y+.34,z+.085,x+.65,y+.27,z+.085,0,-.047,.008,20);
  sealMark(air,x-.15,y+.348,z+.09,.075,rose,1)
 }
}
// The sky is two sheets. #sky holds only the wash of light, which never slides
// sideways; #far is a single wide cut-paper panorama of ridges, clouds and the
// sun. The panorama is drawn once per change of light, then pushed sideways by
// hand, so every landmark keeps a fixed world bearing and swings smoothly as
// the player turns instead of jumping a notch at a time.
const farLayer=$('far');
let farKey='',farWidth=0;
function panorama(mode,step){
 // The sheet is 360 degrees wide at the same pixels-per-degree as the screen,
 // so nothing stretched: 4096 px across, and as tall as a 17% band of view.
 const W=4096,Hh=117;
 if(!panorama.cv){panorama.cv=document.createElement('canvas');panorama.cv.width=W;panorama.cv.height=Hh}
 const a=panorama.cv,g=a.getContext('2d');
 g.clearRect(0,0,W,Hh);
 const dark=mode==='#262932'||mode==='#3a3450',rain=mode==='#cfd8d5',dusk=step===1&&!dark&&!rain;
 const horizon=mode||'#f8f3e9';
 // Loose clouds, painted three times so the ring has no seam where it wraps.
 const puff=(X,Y,s,k)=>{
  g.beginPath();
  for(let i=0;i<26;i++){
   const A=i*TAU/26,Q=s*(.62+.34*cos(A*3+.4)+.14*cos(A*7));
   g.lineTo(X+cos(A)*Q*1.7+(rnd(i+X)*2-1)*1.4,Y+sin(A)*Q*.62+(rnd(i*3+X)*2-1)*1.2)
  }
  g.closePath();g.fillStyle=k;g.shadowColor='#36435922';g.shadowBlur=4;g.fill();
  g.shadowColor='transparent';g.strokeStyle='#fff6';g.lineWidth=1;g.stroke()
 };
 const cloud=dusk?'#ffe1c4':rain?'#aeb9c0':'#fff5ce';
 for(let i=0;i<36;i++){
  const X=W*(i+.24*rnd(i*3.1))/36,Y=Hh*(.14+.18*rnd(i*7.7)),s=Hh*(.05+.034*rnd(i*3.3));
  const k=dark?'#3d4764':cloud;
  puff(X,Y,s,k);
  if(X<W*.06)puff(X+W,Y,s,k);
  if(X>W*.94)puff(X-W,Y,s,k)
 }
 // The sun is a punched disc on the eastern bearing, haloed in warm paper dust.
 if(!dark&&!rain){
  const X=W*.25,Y=Hh*.45,r=Hh*.125;
  const halo=g.createRadialGradient(X,Y,r*.8,X,Y,r*4.2);
  halo.addColorStop(0,dusk?'#ffb87766':'#ffefaf66');halo.addColorStop(1,'#fff2bf00');
  g.fillStyle=halo;g.fillRect(X-r*4.4,Y-r*4.4,r*8.8,r*8.8);
  g.beginPath();
  for(let i=0;i<120;i++){const A=i*TAU/120;g.lineTo(X+r*cos(A)+(rnd(i)*2-1)*.7,Y+r*sin(A)+(rnd(i*3)*2-1)*.7)}
  g.closePath();g.fillStyle=dusk?'#ffd49a':'#ffefd6';g.fill();g.strokeStyle='#fff8';g.lineWidth=1;g.stroke()
 }
 // Mist swallows the feet of the furthest ridge, then the whole sheet fades to
 // nothing so the layer can meet whatever wash sits underneath without a seam.
 const mist=g.createLinearGradient(0,Hh*.6,0,Hh);
 mist.addColorStop(0,'#ffffff00');mist.addColorStop(.55,horizon+'cc');mist.addColorStop(1,horizon);
 g.fillStyle=mist;g.fillRect(0,Hh*.6,W,Hh*.4);
 const gone=g.createLinearGradient(0,Hh*.7,0,Hh);
 gone.addColorStop(0,'#000');gone.addColorStop(1,'#fff');
 g.globalCompositeOperation='destination-out';
 g.fillStyle=gone;g.fillRect(0,Hh*.7,W,Hh*.3);
 g.globalCompositeOperation='source-over';
 farLayer.style.backgroundImage='url('+a.toDataURL()+')';
 const w=view.clientWidth,h=view.clientHeight;
 farWidth=w*360/(2*Math.atan(Math.tan(C.fov*rad/2)*(w/h))/rad);
 farLayer.style.backgroundSize=farWidth+'px 100%'
}
function backdrop(mode,fade){
 const w=view.clientWidth,h=view.clientHeight;
 if(!w||!h)return;
 const step=fade>.82?2:fade>.5?1:0;
 const key=mode+' '+w+' '+h+' '+step;
 if(sky.dataset.mode!==key){
  sky.dataset.mode=key;
  const scale=min(2,1800/w,1800/h),u=min(w,h);
  const sw=round(w*scale),sh=round(h*scale);
  if(sky.width!==sw||sky.height!==sh){sky.width=sw;sky.height=sh}
  const g=sky.getContext('2d');g.setTransform(scale,0,0,scale,0,0);g.clearRect(0,0,w,h);
  const dark=mode==='#262932'||mode==='#3a3450',rain=mode==='#cfd8d5';
  const horizon=mode||'#f8f3e9';
  const grad=g.createLinearGradient(0,0,0,h*.34);
  grad.addColorStop(0,dark?'#172039':rain?'#899fac':'#839fb6');
  grad.addColorStop(.64,dark?'#363b56':rain?'#c2ced1':'#f3e2d7');
  grad.addColorStop(1,horizon);
  g.fillStyle=grad;g.fillRect(0,0,w,h);
  const mist=g.createLinearGradient(0,h*.18,0,h*.38);
  mist.addColorStop(0,'#ffffff00');mist.addColorStop(1,horizon);
  g.fillStyle=mist;g.fillRect(0,h*.18,w,h*.44);
  g.globalAlpha=.34;g.fillStyle=g.createPattern(papers[1].image,'repeat');g.globalCompositeOperation='multiply';g.fillRect(0,0,w,h*.45);
  g.globalAlpha=1;g.globalCompositeOperation='source-over';
  panorama(mode,step)
 }
 // Half a turn of travel is a whole panorama width, so this is a plain ratio.
 if(farWidth)farLayer.style.backgroundPositionX=(w*.5-(viewYaw()/TAU)*farWidth)+'px'
}
// A flower assembled from five overlapping paper petals and a pair of folded leaves.
function blossom(x,z,s,n){
 const y=groundAt(x,z)+.01,r=s*.095,U=x+s*(rnd(n)-.45)*.22,Y=y+s*.49;
 const petal=n%3===0?0xc98f83:n%3===1?0xe6c589:0xfff7df;
 air.quad(0x639187,x-.012,y,z,x+.012,y,z,U+.009,Y,z,U-.009,Y,z);
 for(let j=-1;j<2;j+=2){
  const X=x+j*.21*s,D=z+j*.089,E=y+s*(j>0?.19:.285);
  air.tri(0x678b7a,x,y,z,X,E,D,x+j*.108*s,y+.19*s,z);
  air.tri(0x9eb8a2,x,y,z,X,E,D,x+j*.144*s,y+.078*s,z+.026)
 }
 for(let j=0;j<5;j++){
  const a=j*TAU/5+n*.23,d=r*(.86+.26*rnd(j+n));
  const A=a-.56,B=a+.56;
  air.quad(petal,U,Y,z+.02,U+d*cos(A)*.64,Y+d*sin(A)*.64,z+.03,U+d*cos(a),Y+d*sin(a),z-.017,U+d*cos(B)*.69,Y+d*sin(B)*.69,z+.045)
 }
 air.quad(0xfca75b,U-.032,Y+.027,z+.053,U+.02,Y+.034,z+.053,U+.033,Y-.022,z+.053,U-.016,Y-.033,z+.053)
}
