'use strict';
const land=new Batch(60000,mat,false),air=new Batch(5200,mat),light=new Batch(1600,bright);
const sky=$('sky'),fogColor=new T.Color(),dayColor=new T.Color(0xf8f3e9),wetColor=new T.Color(0xcfd8d5),darkColor=new T.Color(0x262932);
const field=new T.Vector3(),cutaway=new T.Vector3();
land.layer=1;
for(const m of [mat,edgeMat,bright,shade]){
 m.onBeforeCompile=s=>{
  s.uniforms.uField={value:field};
  if(m===mat||m===edgeMat){
   s.uniforms.uCut={value:cutaway};
   s.vertexShader='attribute float layer; varying vec3 vPage;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvPage=vec3(layer,position.y,-mvPosition.z);');
   // The eye is pulled clear of every wall instead of the wall being punched
   // through: geometry that got cut away read as a house vanishing in mid-air
   // whenever the camera swung past it.
   s.fragmentShader='varying vec3 vPage; uniform vec3 uCut;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\n');
  }
  if(m===mat)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(vPage.x< -0.5)diffuseColor.rgb*=1.26;');
  s.vertexShader='uniform vec3 uField;\n'+s.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\n#ifdef USE_FOG\nif(uField.y>0.) vFogDepth=length(position.xz-uField.xz);\n#endif')
 }
}
const river=z=>-4+clamp(z/144,0,1)*12+sin(z*.033)*2;
const width=z=>1.9+clamp((z+155)/400,0,1)*3.4;
const pathX=z=>clamp(z/144,0,1)*12-12+clamp((z-144)/144,0,1)*8;
const bank=x=>clamp((x-15)/127,0,1)*6;
const rim=(x,z)=>.65*(sin(x*.82)+sin(z*.74));
function inside(x,z){
 let r=rim(x,z),b=C.bounds;return x>b[0]+r&&x<b[1]+r&&z>b[2]+r&&z<b[3]+r
}
function shapeHeight(x,z){
 let h=bank(x);
 for(let j=0;j<C.summits.length;j++){
  const k=C.summits[j],a=abs(x-k[0]),b=abs(z-k[1])*(k[5]||1);
  const d=max(a,b)+.44*min(a,b);
  // Twenty-three folds have to cost what two used to, so a ridge that cannot
  // reach this cell is skipped before it is allowed to pay for its sine.
  if(d>k[2]+1.2)continue;
  h+=max(0,1-(d+sin(x*.34+z*.25+(k[4]||0)*2.3))/k[2])*k[3]
 }
 for(let j=0;j<5;j++){
  const v=C.towns[j];let d=abs(x-v[0]-16)+abs(z-v[1]+12);
  h+=max(0,10-d)*.38
 }
 return h
}
function height(x,z){
 if(x<C.bounds[0]||x>C.bounds[1])return shapeHeight(x,z);
 const X=floor(x/5)*5,Z=floor(z/5)*5,u=(x-X)/5,v=(z-Z)/5;
 const a=shapeHeight(X,Z),b=shapeHeight(X+5,Z+5);
 return u>v?a*(1-u)+b*v+shapeHeight(X+5,Z)*(u-v):a*(1-v)+b*u+shapeHeight(X,Z+5)*(v-u)
}
function makeProps(){
 const put=(x,z,n,k)=>S.props.push({x,z,kind:k,item:n%10<3?-1:[8,0,1,3,4][n%5],gone:false});
 for(let i=0;i<24;i++){if(i===9)continue;
  const z=-193+i*22;put(pathX(z)+(i%2?-1:1)*1.22,z,i+7,i%3)
 }
 for(let i=0;i<16;i++)put(14+i*21,144+(i%2?-1:1)*1.1,i+24,i%3);
 for(let i=0;i<5;i++){
  const v=C.towns[i],c=C.camps[i];
  put(v[0]-.94,v[1]+8.25,9+i,0);
  for(let t=1;t<4;t++)put(v[0]+(c[0]-v[0])*t/4,v[1]+(c[1]-v[1])*t/4,i*3+t,t%3)
 }
}
let lastX=Infinity,lastZ=Infinity,lastTier=-1,refresh=true;
const straw=0xffe5b7,umber=0x998775,ruby=0xac725d,inkBlue=0x506c79,cream=0xf4ebd9,reed=0x8c9b8e,paperLeaf=0xdce5d6;
function panel(b,k,x,y,z,w,h,d){
 b.quad(k,x-w,y,z-d,x+w,y,z+d,x+w,y+h,z+d,x-w,y+h,z-d);
 // Every standing sheet is a piece of cut paper: a lit rim along the top and a
 // dark lip along the bottom, which is what makes a stack of panels read as a
 // stack of sheets instead of one painted billboard.
 const q=y+h*.055,t=y+h*.962;
 b.quad(dim(k,.72),x-w,y,z-d,x+w,y,z+d,x+w,q,z+d,x-w,q,z-d);
 b.quad(dim(k,1.07),x-w,t,z-d,x+w,t,z+d,x+w,y+h,z+d,x-w,y+h,z-d)
}
function pole(b,k,x,y,z,h,w=.07){
 panel(b,k,x,y,z,w,h,0);panel(b,k,x,y,z,0,h,w)
}
function flat(b,k,x,y,z,w,d){
 b.quad(k,x-w,y,z-d,x+w,y,z-d,x+w,y,z+d,x-w,y,z+d)
}
// Grass reads as paper only if it is a cut sheet with a torn notch along its top
// edge instead of a painted triangle, so each blade is a narrow quad plus one
// notch triangle. Two triangles per blade keeps a three-blade tuft inside the
// vertex budget the old three flat triangles already used.
function blade(b,k,x,y,z,h,lean,seed){
 const w=.072+seed*.045,tz=z-.016,tx=x+lean,tz2=tz-.012;
 b.quad(k,x-w,y,z,x+w,y,z,tx+w*.28,y+h,tz2,tx-w*.40,y+h,tz2);
 b.tri(dim(k,.86),tx-w*.40,y+h,tz2,tx+w*.28,y+h,tz2,tx-w*.06,y+h*.87,tz2-.014)
}
// A wall only reads as a cut sheet once its rim escapes the straight line, so
// the three visible borders are handed to the same torn-strip builder the roofs
// already use. Kept to the walls the player can actually walk up to.
function tornWall(b,k,x,y,z,w,h,dir=1){
 const n=7,o=.042*dir;
 rip(b,k,x-w,y+h,z,x+w,y+h,z,0,.055,o,n);
 rip(b,k,x-w,y,z,x-w,y+h,z,-.05,0,o,n);
 rip(b,k,x+w,y,z,x+w,y+h,z,.05,0,o,n)
}
// A soft contact crease under static paper models, baked with the local terrain.
function contact(x,z,w,d,len){
 if(hypot(x-H.x,z-H.z)>40)return;
 const y=groundAt(x,z)+.014;
 const m=x+w,n=z-d;
 land.quad(0x869596,x-w,y,n,m,y,n,m,y,z+d,x-w,y,z+d);
 land.quad(0xadb8af,x-w,y,n,m,y,n,m+len,y,n-len,x-w+len,y,n-len);
 land.quad(0xafc3bf,m,y,n,m,y,z+d,m+len,y,z+d-len,m+len,y,n-len)
}
function hut(x,z,s,ruin,rich=false){
 const y=height(x,z),w=C.houseW*s,d=C.houseD*s,h=(ruin?C.ruinH:C.houseH)*s,k=ruin?0x988b7d:cream;
 const top=y+h,roof=rich?0x718491:inkBlue;
 contact(x,z,w+.53,d+.43,1.15);
 flat(land,0xa6a69a,x,y+.027,z,w+.4,d+.38);
 for(let j=-1;j<=1;j+=2){
  panel(land,k,x,y-.36,z+j*d,w,h+.36,0);
  if(hypot(x-H.x,z-H.z)<30)tornWall(land,k,x,y-.36,z+j*d,w,h+.36,j);
  panel(land,0x958a7d,x,y+h*.83,z+j*(d+.016),w,h*.17,0);
  panel(land,0xfff2ce,x,y+h*.834,z+j*(d+.029),w,.043,0);
  panel(land,ruin?0x897f75:0xdad9cd,x+j*w,y-.36,z,0,h+.36,d);
  panel(land,umber,x,y,z+j*(d+.02),w,.32,0);
  panel(land,inkBlue,x,y,z+j*(d+.04),.49,h*.79,0);
  if(!ruin&&hypot(x-H.x,z-H.z)<20){
   const F=z+j*(d+.065);
   panel(land,0x839c9a,x,y,F,.401,h*.754,0);
   panel(land,0xf3c574,x+.253,y+.78,F+.024*j,.042,.084,0);
   // Recessed door panels, thin wooden lattice.
   for(let l=-1;l<=1;l+=2){
    panel(land,inkBlue,x+l*.17,y+.89*s,F+.028*j,.136,.70*s,0);
    panel(land,0xe2ceaa,x+l*.17,y+.95*s,F+.036*j,.108,.59*s,0);
    for(let q=1;q<=3;q++)panel(land,inkBlue,x+l*.17,y+(.957+q*.141)*s,F+.046*j,.124,.014,0)
   }
   for(let n=-2;n<=2;n+=4){
    const X=x+n*w*.31;
    panel(land,umber,X,y+h*.523,F+.031*j,.34,.032,0);
    panel(land,0xf2ca8c,X,y+h*.349,F+.041*j,.41,.042,0)
   }
  }
  panel(land,inkBlue,x+j*(w+.03),y,z,0,h*.75,.47);
  for(let n=-1;n<=1;n+=2){
   const X=x+n*w;
   pole(land,umber,X,y,z+j*d,h,.105);
   panel(land,umber,x+n*w*.62,y+h*.38,z+j*(d+.05),.34,h*.32,0);
   panel(land,straw,x+n*w*.62,y+h*.42,z+j*(d+.06),.29,h*.23,0);
   pole(land,umber,x+n*w*.62,y+h*.38,z+j*(d+.08),h*.32,.026)
  }
  if(ruin){flat(land,k,x,top,z,w,d);continue}
  const r=d+.32*s,a=w+.34*s,t=top+1.23*s;
  land.tri(k,x+j*w,top,z-d,x+j*w,top,z+d,x+j*w,t,z);
  land.quad(roof,x-a,top,z+r*j,x+a,top,z+r*j,x+w,t,z,x-w,t,z);
  land.quad(0x455965,x-a,top,z+r*j,x+a,top,z+r*j,x+a,top-.18,z+r*j,x-a,top-.18,z+r*j);
  if(hypot(x-H.x,z-H.z)<24&&land.n<64000){
   rip(land,roof,x-a,top-.16,z+r*j,x+a,top-.16,z+r*j,0,-.083,.035*j,42);
   for(const dir of [-1,1]){
    rip(land,roof,x+a*dir,top,z+r*j,x+w*dir,t,z,.104*dir,.084,.028*j,14)
   }
   const X=x+w*.62*j;
   rip(land,straw,X-.29,y+h*.65,z+j*(d+.067),X+.29,y+h*.65,z+j*(d+.067),0,.048,.008*j,9)
  }
  if(hypot(x-H.x,z-H.z)<40){
   for(let n=-4;n<=4;n++){
    const U=x+a*n/5,V=x+w*n/5;
    land.quad(0x879e9e,U-.048,top+.018,z+r*j,V-.04,t+.019,z,V+.04,t+.019,z,U+.048,top+.018,z+r*j)
   }
  }
  land.tri(roof,x+a*j,top,z-r,x+a*j,top,z+r,x+w*j,t,z);
  land.tri(roof,x+a*j,top,z-r,x+a*j,top,z+r,x+a*j,top+.26*s,z)
 }
 if(!ruin)panel(land,umber,x,top+1.21*s,z,w+.1,.15,0)
}
function gate(x,z,k){
 const layer=land.layer;land.layer=0;
 const y=height(x,z);
 for(let j=-1;j<=1;j+=2){
  contact(x+j*2,z,.24,.24,1.2);
  const X=x+j*2;
  pole(land,k,X,y,z,3.66,.155);
  land.quad(0xa56e57,X-.155,y,z,X,y,z+.16,X,y+3.63,z+.16,X-.155,y+3.63,z);
  land.quad(0xdeb484,X+.155,y,z,X,y,z+.16,X,y+3.63,z+.16,X+.155,y+3.63,z);
  panel(land,0x6d554d,X,y+2.87,z+.17,.17,.16,0);
  pole(land,inkBlue,x+j*2,y,z,.61,.215);
  panel(land,straw,x+j*2,y+2.7,z+.03,.22,.18,0);
  land.tri(inkBlue,x,y+3.78,z-.05,x+j*3.2,y+4.12,z-.05,x+j*2.76,y+3.54,z-.05)
 }
 panel(land,k,x,y+3.03,z,2.5,.16,0);
 panel(land,k,x,y+3.49,z,2.88,.27,0);
 if(hypot(x-H.x,z-H.z)<22){
  rip(land,k,x-2.88,y+3.49,z,x+2.88,y+3.49,z,0,-.065,.014,50);
  rip(land,k,x-2.5,y+3.03,z,x+2.5,y+3.03,z,0,-.046,.018,48);
  for(let j=-1;j<=1;j+=2){
   const X=x+2*j;
   rip(land,k,X+j*.155,y+.56,z,X+j*.155,y+3.34,z,.041*j,0,.03,24);
   // Fine brass lines and a silk tassel on the paper lantern.
   panel(land,0xd8b683,x+j*1.38,y+3.093,z+.024,1.01,.023,0);
   panel(land,0xb18054,x+j*1.52,y+2.28,z+.169,.012,.35,0);
   panel(land,0xa46350,x+j*1.52,y+1.91,z+.011,.031,.155,0)
  }
 }
 panel(land,inkBlue,x,y+3,z+.14,.33,.67,0);
 panel(land,0x33495a,x,y+3.025,z+.15,.295,.61,0);
 land.tri(0xffffff,x,y+3.565,z+.17,x-.207,y+3.332,z+.17,x,y+3.108,z+.17);
 land.tri(0xd2c4a3,x,y+3.565,z+.17,x+.207,y+3.332,z+.17,x,y+3.108,z+.17);
 land.tri(0x43585c,x-.04,y+3.336,z+.19,x+.04,y+3.324,z+.19,x+.13,y+3.51,z+.19);
 land.tri(0x43585c,x-.04,y+3.336,z+.19,x+.04,y+3.324,z+.19,x-.13,y+3.16,z+.19);
 land.layer=layer
}
function tree(x,z,h,n){
 const y=height(x,z),red=n>.79,far=hypot(H.x-x,H.z-z)>45;
 const k=red?0xbc967d:n>.4?0x598384:0x76948b,l=red?0xe5cbaf:0xa9c6b9;
 if(far){
  // At range only the silhouette survives, so it is mixed toward the mist.
  const a=red?0xd8bda6:n>.4?0xc2ccc7:0xcbd3cc,b=red?0xf0e0ca:0xdfe6de;
  land.tri(a,x-h*.29,y+.47,z,x+h*.28,y+.47,z,x,y+h,z);
  land.tri(b,x,y+.47,z-h*.31,x,y+.47,z+h*.31,x,y+h,z);return
 }
 if(y<.25)contact(x,z,.3,.3,1.37);
 pole(land,umber,x,y,z,h*.65,.09*h/4);
 for(let j=0;j<(far?1:3);j++){
  const r=h*(.32-.064*j),a=y+h*(.23+j*.21),t=a+h*.53;
  land.tri(k,x-r,a,z-r/2,x+r,a,z-r/2,x,t,z);
  land.tri(l,x-r,a,z-r/2,x-r*.4,a+r*.095,z+r*.4,x,t,z);
  land.tri(red?0xa27d64:0x57747a,x-r*.4,a+r*.095,z+r*.4,x,a-r*.15,z+r,x,t,z);
  land.tri(k,x+r,a,z-r/2,x,a-r*.15,z+r,x,t,z);
  if(hypot(H.x-x,H.z-z)<22&&land.n<64000){
   rip(land,k,x+r,a,z-r/2,x,a-r*.15,z+r,.02,-r*.095,.035,8);
   rip(land,l,x-r,a,z-r/2,x-r*.4,a+r*.095,z+r*.4,-r*.03,-r*.07,.02,7);
   rip(land,k,x+r,a,z-r/2,x,t,z,.079,.02,.012,9)
  }
 }
}
function charred(x,z){
 for(let j=0;j<S.charred.length;j++)if(hypot(S.charred[j].x-x,S.charred[j].z-z)<8)return true;
 return false
}
function terrain(){
 land.n=0;land.layer=0;refresh=false;lastX=H.x;lastZ=H.z;lastTier=tier;
 const b=C.bounds,r=C.far[tier]+10,d=5,x0=max(b[0],floor((H.x-r)/d)*d),z0=max(b[2],floor((H.z-r)/d)*d);
 const endX=min(b[1],H.x+r),endZ=min(b[3],H.z+r);
 for(let x=x0;x<endX;x+=d)for(let z=z0;z<endZ;z+=d){
  const X=min(b[1],x+d),Z=min(b[3],z+d),l=shapeHeight(x,z),a=shapeHeight(X,z),e=shapeHeight(X,Z),f=shapeHeight(x,Z);
  let n=rnd(x+z*349),cold=l>bank(x)+.3;
  const k=cold?0xcfd9c7:n>.68?0xdde4d3:n>.34?0xe7ead9:0xd8ded0;
  land.tri(k,x,l,z,X,a,z,X,e,Z);
  land.tri(cold?0xb9c8bd:0xd3dac9,x,l,z,X,e,Z,x,f,Z);
  // Two sheets of ground paper never meet flush: a lit lip of the lower sheet
  // shows along one edge of every cell. Without it the ground is a painted
  // green surface no matter what colour it is given.
  if(!cold&&hypot(x-H.x,z-H.z)<42){
   if(n>.62)land.quad(0xf7f2e3,x,l+.028,z,X,a+.028,z,X,a+.028,z+.32,x,l+.028,z+.32);
   else if(n<.22)land.quad(0xb4bfaa,x,l+.026,z,X,a+.026,z,X,a+.026,z+.26,x,l+.026,z+.26)
  }
  if(cold&&abs(l-e)>1){
   for(let j=1;j<3;j++){
    let t=j/3,y=l+(f-l)*t,Y=a+(e-a)*t;
    land.quad(0xffffff,x,y+.055,z+d*t,X,Y+.055,z+d*t,X,Y+.12,z+d*t,x,y+.12,z+d*t)
   }
  }
  if(n<.33&&!charred(x,z)&&abs(x-pathX(z))>4&&abs(x-river(z))>width(z)+1&&abs(z-144)>4&&(!nearTown(x,z,13))&&!nearCamp(x,z,10)&&hypot(x-H.x,z-H.z)<r){
   land.layer=1;tree(x,z,3+rnd(x*531+z)*5,rnd(z+x*62));land.layer=0
  }
 }
 land.layer=1;
 // Ragged, upturned margins of the paper.
 for(let j=0;j<4;j++){
  const h=j<2,p=b[j],sign=j%2?-1:1;
  for(let l=h?z0:x0;l<(h?endZ:endX);l+=2){
   if(abs(p-(h?H.x:H.z))>r)break;
   const a=h?p:l,c=h?l:p,X=h?p:l+2,Z=h?l+2:p;
   const t=rnd(l)*.9+.21,y=height(a,c);
   land.tri(cream,a,y+.08,c,X,y+.08,Z,a+(h?t*sign:1),y+t,c+(h?1:t*sign))
  }
 }
 land.layer=0;
 for(let z=z0;z<endZ;z+=2){
  const Z=z+2,x=pathX(z),X=pathX(Z),u=river(z),U=river(Z),w=width(z),W=width(Z);
  land.quad(0xe6d9c6,x-2,.04,z,x+2,.04,z,X+2,.04,Z,X-2,.04,Z);
  land.quad(0x80aebc,u-w,.047,z,u+w,.047,z,U+W,.047,Z,U-W,.047,Z);
  for(let j=-1;j<=1;j+=2)land.quad(0xd0e3de,u+j*w,.05,z,u+j*(w-.42),.05,z,U+j*(W-.42),.05,Z,U+j*W,.05,Z);
  const h=rnd(z)*2;
  flat(land,0xe0d2be,x+h-1,.048,z,.4,.075);
  // A narrow torn paper lip on either side of the path.
  if(abs(H.z-z)<17&&abs(H.x-x)<17)for(let j=-1;j<=1;j+=2){
   rip(land,j<0?0xbcab94:0xf5ead7,x+2*j,.041,z,X+2*j,.041,Z,.095*j,-.007,0,12)
  }
 }
 if(abs(H.z-144)<r)for(let x=max(-65,x0);x<min(endX,318);x+=2){
  const y=bank(x)+.094,Y=bank(x+2)+.094;
  land.quad(abs(x-8)<7?umber:0xe6d9c6,x,y,141.4,x,y,146.6,x+2,Y,146.6,x+2,Y,141.4)
 }
 land.layer=1;
 for(let i=0;i<5;i++){
  const t=S.villages[i],x=t.x,z=t.z,y=height(x,z),ruin=t.ash||t.cash<=0;
  if(dist(H,t)>r+15)continue;
  gate(x,z+5,ruin?umber:ruby);
  if(!ruin)for(let s=-1;s<=1;s+=2){
   land.layer=0;
   const X=x+s*1.52;
   pole(land,umber,X,y+2.59,z+5,.47,.021);
   pole(land,0xffdd97,X,y+2.23,z+5,.49,.156);
   pole(land,straw,X,y+2.29,z+5,.05,.17);
   pole(land,straw,X,y+2.59,z+5,.05,.17);
   pole(land,umber,X,y+2.02,z+5,.22,.024);land.layer=1
  }
  for(let f=0;f<6;f++)tree(x-10-rnd(f)*3,z-f*4,5+rnd(f+2)*5,rnd(f*9));
  pole(land,umber,x+2.4,y,z+3,2.7);
  panel(land,umber,x+2.4,y+2.43,z+3,.7,.11,0);
  if(i===0){
   for(let n=0;n<4;n++){
    let X=x+3+n*.84;
    for(let j=-1;j<=1;j+=2)pole(land,umber,X,y,z+2+2*j,2.1);
    panel(land,umber,X,y+2,z+2,0,.08,2.2)
   }
   flat(land,0xadcac4,x-4,y+.1,z+5,1.8,1.4);
   if(dist(H,t)<16)for(const j of [-1,1]){
    rip(land,0xa7ccc7,x-5.8,y+.1,z+5+1.4*j,x-2.2,y+.1,z+5+1.4*j,0,-.05,.26*j,21);
    for(let n=0;n<3;n++)flat(land,0xe2efe1,x-4+j*rnd(n),y+.11,z+5+j*(.2+n*.37),.21,.023)
   }
  }
  if(i===1||i===4)pole(land,umber,x+4,y,z-.25,i===1?2.6:5,.24);
  if(i===2){
   for(let n=0;n<12;n++){
    flat(land,umber,x+2+n*.52,y+.19,z+2,.245,1.2);
    if(n%3===0)pole(land,inkBlue,x+2+n*.52,y,z+3,1.12)
   }
   for(let n=0;n<12;n++)panel(land,straw,x-6,.05,z+6+n*.47,4,.72,0)
  }
 }
 for(let i=0;i<S.camps.length;i++){
  let c=S.camps[i],x=c.x,z=c.z,y=height(x,z);
  if(dist(H,c)>r+14)continue;
  if(c.ash){flat(land,0x66676b,x,y+.13,z,7,5);continue}
  gate(x,z+5,inkBlue);
  for(let n=-5;n<=5;n++){
   if(abs(n)>1)pole(land,umber,x-6,y,z+n,1.5+rnd(n),.31);
   pole(land,umber,x+n,y,z-7,1.5+rnd(n+4),.29)
  }
  flat(land,umber,x+3,y+.7,z-2,1,.56);

 }
 // Walls never participate in the foreground foliage cutout.
 land.layer=0;
 for(let j=0;j<lotCount;j++){
  const b=lots[j];
  if(dist(H,b)<r+10)hut(b.x,b.z,b.s,b.ruin,b.rich)
 }
 for(let j=0;j<S.charred.length;j++){let p=S.charred[j];flat(land,0xa5a9ae,p.x,height(p.x,p.z)+.1,p.z,5,5)}
 litter();
 land.end()
}
// Scraps are the signature of a world made of paper: every verge is dusted with
// torn corners. Seeded on a fixed world grid, so they sit still under the feet.
function litter(){
 const b=C.bounds,r=min(C.far[tier]+6,58),d=7;
 const x0=max(b[0],floor((H.x-r)/d)*d),z0=max(b[2],floor((H.z-r)/d)*d);
 for(let gx=x0;gx<H.x+r;gx+=d)for(let gz=z0;gz<H.z+r;gz+=d){
  const s=gx*1.73+gz*.37,n=rnd(s);
  if(n>.44)continue;
  const x=gx+rnd(s+1)*d,z=gz+rnd(s+2)*d;
  if(!inside(x,z)||abs(x-river(z))<width(z)+.3||abs(x-pathX(z))<2.1||abs(z-144)<2.2)continue;
  const y=groundAt(x,z)+.019,k=[0xfbf2e2,0xf2e6d0,0xe2d4ba,0xcdbca2][floor(n*9)%4];
  const w=.085+rnd(s+3)*.2,h=.06+rnd(s+4)*.15,skew=(rnd(s+5)-.5)*.6;
  land.quad(k,x-w,y,z-h,x+w*(1+skew*.2),y,z+h*.82,x+w,y,z+h,x-w*(1-skew*.2),y,z-h*.62);
  land.tri(dim(k,.74),x-w,y-.004,z-h,x+w,y-.004,z+h,x-w*(1-skew*.2),y-.004,z-h*.62)
 }
}
function flag(x,y,z,k,h=2.4){
 const f=.22*sin(tick*4+x*3);
 pole(air,umber,x,y,z,h,.036);
 air.quad(k,x,y+h,z,x+.98,y+h-.17+f,z+f,x+.82,y+h-.64+f,z+f,x,y+h-.56,z);
 air.tri(cream,x+.21,y+h-.18,z+.02,x+.52,y+h-.31,z+f*.54+.018,x+.17,y+h-.44,z+.024)
}
// Fire is three stacked layers of coloured paper: a deep orange-red outer petal,
// a saturated orange body, a gold tongue and a pale hot core, so it reads as a
// real flame instead of the grey-white shards it used to be.
function flame(x,y,z,s){
 const tint=[0xe0481d,0xff7b17,0xffb02e,0xffe6a0];
 for(let i=0;i<4;i++){
  let r=(tick*1.21+i/4)%1,d=(i-2)*.11*s,t=s*(1+r);
  light.tri(tint[i],x+d-.21*s,y,z-d,x+d+.21*s,y,z+d,x+.17*sin(tick*7+i),y+t*.6,z+d)
 }
 flat(light,0xffb64a,x,y+.04,z,s*.23,s*.23)
 flat(light,0xfff2c6,x,y+.06,z,s*.11,s*.11)
 for(let i=0;i<3;i++){
  const r=(tick*.83+i/3)%1,u=(i-1)*.17*s,v=y+(.55+r*1.05)*s;
  light.tri(0xffc451,x+u,v,z+s*.09,x+u-.045*s,v-.1*s,z,x+u+.04*s,v-.05*s,z)
 }
}
function wheel(x,y,z,r,n){
 for(let j=0;j<n;j++){
  const a=j*TAU/n+tick*.68,c=cos(a),s=sin(a);
  if(n===12){
   const b=a+TAU/n,X=cos(b),Y=sin(b);
   air.quad(umber,x+c*r,y+s*r,z+.05,x+X*r,y+Y*r,z+.05,x+X*(r-.17),y+Y*(r-.17),z+.05,x+c*(r-.17),y+s*(r-.17),z+.05)
  }
  air.quad(umber,x,y,z,x+c*r,y+s*r,z,x+c*r-s*.13,y+s*r+c*.13,z,x-s*.06,y+c*.06,z);
  air.quad(n===4?cream:straw,x+c*r*.48,y+s*r*.48,z+.02,x+c*r,y+s*r,z+.02,x+c*r-s*.51,y+s*r+c*.51,z+.02,x+c*r*.48-s*.23,y+s*r*.48+c*.23,z+.02)
 }
}
function signs(){
 for(let j=0;j<5;j++){
  const t=S.villages[j],x=t.x,z=t.z,y=height(x,z),d=dist(t,H);
  if(d>C.far[tier]+12)continue;
  if(t.ash)continue;
  if(night||t.fire>0)flame(x+1.6,y+.16,z+1,t.fire?2:.73);
  else for(let i=0;i<5;i++){
   let a=(tick*.23+i*.2)%1;air.tri(0xfff8e7,x-5+a*1.1,y+3.5+a*3,z+1,x-4.8+a*1.1,y+3.58+a*3,z+.9,x-5+.22*sin(tick+i)+a*1.1,y+3.74+a*3,z+1.13)
  }
  const w=.16*sin(tick*3);
  panel(air,j===3?straw:ruby,x+2.4,y+1.22,z+3,.43,1.21,w);
  panel(air,cream,x+2.4,y+1.6,z+3.03,.14,.3,w*.31);
  if(j===0&&d<45)for(let n=0;n<4;n++)for(let i=0;i<12;i++)for(let l=0;l<3;l++){
   const X=x+3+n*.84,Z=z+.1+i*.33,Y=y+2-l*.56-.04*rnd(i+n),f=.13*sin(tick*4+i*.4+n);
   air.quad([0xe9dec1,0xfff0e1,0xbaccce,0xe1c3b6][(n+l+floor(i/3))%4],X,Y,Z,X,Y,Z+.297,X+f,Y-.45,Z+.29,X+f,Y-.48,Z);
   if(l===2&&hypot(H.x-X,H.z-Z)<15)rip(air,cream,X+f,Y-.48,Z,X+f,Y-.45,Z+.29,.012,-.058,0,4)
  }
  if(j===1||j===4)wheel(x+4,y+(j===1?2.2:5),z,2.18,j===1?12:4);
  if(j===2)for(let i=0;i<4;i++)panel(air,umber,x+2.78+i*1.56,y+.91+w,z+3,.8,.04,w);
  if(j===3)flag(x-2,y,z+3,ruby);
 }
 for(let j=0;j<S.camps.length;j++){
  const c=S.camps[j];if(c.ash||dist(c,H)>C.far[tier])continue;
  const y=height(c.x,c.z);
  if(!c.clear)flag(c.x-3,y,c.z-2,0xbe7359,4);
  if(c.fire||night&&!c.clear)flame(c.x,y+.21,c.z,c.fire?3:.9);
  // A column of grey sheets drifts up all day, so a live camp reads from the
  // road long before anyone is close enough to be seen.
  if(!c.clear)for(let i=0;i<5;i++){
   const a=(tick*.27+i*.2)%1,s=.55+a*.95,X=c.x+a*.62,Z=c.z-a*.42;
   air.tri(0x9ba1a9,X,y+.7+a*6.5,Z,X+s*.34,y+.7+a*6.5,Z,X+s*.15,y+.7+a*6.5+s*.55,Z)
  }
  if(c.stock[0]+c.stock[5]>0)pole(air,cream,c.x+3,y+.75,c.z-2,.38,.19)
 }
}
function scenery(){
 if(refresh||lastTier!==tier||hypot(lastX-H.x,lastZ-H.z)>5)if(refresh||lastTier!==tier||hypot(lastX-H.x,lastZ-H.z)>5)terrain();
 air.n=light.n=actors.n=edges.n=shadow.n=0;
 const t=S.time%C.day,fade=clamp(min(t,C.dusk-t)/C.fade,0,1);
 field.set(H.x,night?1:0,H.z);
 scene.fog.color.copy(fogColor.copy(raining?wetColor:dayColor).lerp(darkColor,1-fade));
 scene.fog.near=night?3:camera.far*.205;scene.fog.far=night?H.torch?C.torch:C.night:camera.far;
 sun.intensity=fade*(raining?.89:1.69);ambient.intensity=night?.88:1.61+fade*.16;
 const mode=fade<.3?'#262932':fade<.72?'#3a3450':raining?'#cfd8d5':'';
 backdrop(mode,fade);
 signs();
 for(let i=0;i<64;i++){
  const z=H.z-50+(i*7.13+tick*(H.z<0?2.4:.94))%92;
  const x=river(z)+(rnd(i)-.5)*width(z)*1.8;
  light.tri(0xffffff,x,.073,z,x+.13,.073,z,x+.03,.073,z+.85)
 }
 for(let i=0;i<115;i++){
  const x=floor(H.x/6)*6+(rnd(i*5)-.5)*40,z=floor(H.z/6)*6+(rnd(i+4)-.5)*40;
  if(abs(z-144)<2.7||abs(x-pathX(z))<2||abs(x-river(z))<width(z)||!inside(x,z))continue;
  const y=height(x,z),f=sin(tick*2+x)*.13;
  blade(air,reed,x,y,z,.53+f*.7,f*.85,rnd(i*3));
  blade(air,paperLeaf,x+.035,y,z-.03,.45+f*.6,-f*.65,rnd(i*7));
  blade(air,straw,x-.045,y,z+.025,.38+f*.5,f*1.15,rnd(i*11))
 }
 // Little clusters along the ribbon road, rooted in fixed world positions.
 if(abs(H.x-pathX(H.z))<16)for(let q=-5;q<=5;q++){
  const n=floor(H.z/3)+q,j=n%2?1:-1,z=n*3+rnd(n)*1.16;
  if(abs(z-144)<3||!inside(pathX(z),z))continue;
  for(let f=0;f<3;f++){
   const Z=z+f*.206,X=pathX(Z)+j*(2.28+f*.23+.225*rnd(n+f));
   if(abs(X-river(Z))>width(Z)&&air.n<air.cap-5100)blossom(X,Z,.56+rnd(n*3+f)*.53,abs(n)+f)
  }
 }
 for(let i=0;i<(raining?210:36);i++){
  const x=H.x+(rnd(i)-.5)*21+cos(tick+i)*.65,z=H.z+(rnd(i*7)-.5)*21;
  let y=H.y+7-((tick*(raining?9:.55)+i*1.3)%8);
  if(raining)light.tri(0xe5e6e8,x,y,z,x+.015,y,z,x+.09,y+.33,z);
  else if(i%4===0){
   let r=.02+.018*sin(i+tick*1.3);
   light.quad(0xffe0a3,x-r,y,z,x,y+r,z,x+r,y,z,x,y-r,z)
  }
  else air.tri(i%3?cream:0xdfbaa7,x,y,z,x+.1,y+.05,z,x+.13,y+.08*sin(i+tick*4),z+.09)
 }
 for(let i=0;i<S.props.length;i++){
  const p=S.props[i];if(p.gone||dist(p,H)>40)continue;
  const x=p.x,z=p.z,y=groundAt(x,z)+.014;
  if(tier<2)disk(shadow,x+.12,y-.005,z-.08,.65,.48);
  if(p.kind===0){
   panel(air,0xe1c196,x,y,z+.32,.42,.68,0);
   panel(air,umber,x,y,z-.32,.42,.68,0);
   for(let s=-1;s<=1;s+=2)panel(air,straw,x+s*.42,y,z,0,.68,.32);
   air.tri(0xfff1ca,x-.42,y+.68,z+.324,x+.42,y+.68,z+.324,x,y+.294,z+.378);
   air.tri(0xc1a47e,x-.42,y,z+.324,x+.42,y,z+.324,x,y+.294,z+.378);
   flat(air,straw,x,y+.68,z,.42,.32);if(dist(p,H)>13)panel(air,0x679e9e,x,y,z+.382,.041,.68,0)
  }else if(p.kind===1){
   pole(air,ruby,x,y,z,.91,.23);air.tri(inkBlue,x-.64,y+.88,z,x+.64,y+.88,z,x,y+1.38,z);panel(air,cream,x,y+.34,z+.06,.13,.32,0)
  }else{
   for(let j=-2;j<=2;j++)pole(air,umber,x+j*.22,y,z,.83-j*.13,.085);
   panel(air,straw,x,y+.34,z+.02,.65,.12,0)
  }
  if(dist(p,H)<=20&&air.n<air.cap-2400)craft(p,x,y,z)
 }
 for(let i=0;i<S.flags.length;i++){
  const f=S.flags[i];if(dist(f,H)<camera.far)flag(f.x,height(f.x,f.z),f.z,0xffffff)
 }
 for(let i=0;i<S.loot.length;i++){
  const p=S.loot[i];if(dist(H,p)>26)continue;
  const y=height(p.x,p.z)+.19+sin(tick*3+i)*.052;
  air.quad(p.manual?0xffffff:(p.pack?ruby:cream),p.x-.21,y,p.z-.15,p.x+.18,y+.14,p.z-.16,p.x+.16,y+.18,p.z+.15,p.x-.16,y,p.z+.18);
  if(dist(H,p)<9&&air.n<air.cap-1650){rip(air,p.pack?ruby:cream,p.x-.16,y,p.z+.18,p.x+.16,y+.18,p.z+.15,0,-.038,.026,7);sealMark(air,p.x,y+.16,p.z+.18,.052,0xa16b54,1)}
 }
 if(H.torch)flame(H.x+.33,H.y+1,H.z,.56)
}
function groundAt(px,pz){
 const y=height(px,pz);return y+((abs(pz-144)<2.61&&px>-65&&px<318)?.095:abs(px-river(pz))<width(pz)?.052:abs(px-pathX(pz))<2?.042:0)
}
function disk(b,x,y,z,r,d){
 for(let n=0;n<8;n++){
  const a=n*PI/4,t=a+PI/4;
  b.tri(undefined,x,y,z,x+cos(a)*r,y,z+sin(a)*d,x+cos(t)*r,y,z+sin(t)*d)
 }
}
function display(){
 scenery();
 for(let j=-1;j<S.people.length;j++){
  const a=j<0?H:S.people[j],d=dist(H,a);
  // Night shrinks how far the eye reaches, but a raider still shows as a red
  // cut-paper spike out to a few times that, so the gang is never lost.
  if((!a.alive&&a.fall>=C.wind+.7)||d>camera.far||night&&d>((H.torch?C.torch:C.night)+2)*3.2)continue;
  if(j>=0&&d>6&&cos(angle(H,a)-viewYaw())<(night?-.62:-.13))continue;
  const x=a.x+(!a.alive?max(0,a.fall-C.wind)*15:0),y=groundAt(a.x,a.z);
  if((tier<2||j<0)&&d<28){
   disk(shadow,x+.12,y+.016,a.z-.13,a.scale*.53,a.scale*.26);
   if(d>9||!a.legs||!a.alive||a.duck||a.repair)disk(shadow,x,y+.02,a.z,a.scale*.335,a.scale*.107)
  }
  actors.layer=edges.layer=j<0?-1:-2;
  if(d<30&&actors.n<52000&&edges.n<19000||j<0)sheetPose(a,x,y,a.z);
  else{
   const k=hostile(a)?ruby:inkBlue;
   air.tri(k,x,y+.19,a.z-.34,x,y+.19,a.z+.34,x,y+1.6,a.z);
   air.tri(k,x-.36,y+.19,a.z,x+.36,y+.19,a.z,x,y+1.6,a.z);
   pole(air,cream,x,y+1.15,a.z,.38,.16)
  }
  if(a.role==='cart')panel(air,straw,x,y+.5,a.z,.57,.53,0)
 }
 actors.layer=edges.layer=0;drawCombat();
 land.mesh.visible=true;actors.end();edges.end();air.end();light.end();shadow.end()
}
