'use strict';
const land=new Batch(17300,mat,false),air=new Batch(3900,mat),light=new Batch(1600,bright);
const sky=$('sky'),fogColor=new T.Color(),dayColor=new T.Color(0xffebc8),wetColor=new T.Color(0x98b7b3),darkColor=new T.Color(0x142135);
const field=new T.Vector3(),cutaway=new T.Vector3();
land.layer=1;
for(const m of [mat,edgeMat,bright,shade]){
 m.onBeforeCompile=s=>{
  s.uniforms.uField={value:field};
  if(m===mat||m===edgeMat){
   s.uniforms.uCut={value:cutaway};
   s.vertexShader='attribute float layer; varying vec3 vPage;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\nvPage=vec3(layer,position.y,-mvPosition.z);');
   s.fragmentShader='varying vec3 vPage; uniform vec3 uCut;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(vPage.x>0.5 && vPage.y>uCut.y+0.18 && vPage.z<uCut.x)discard; if(vPage.x< -0.5 && uCut.z>0.5 && mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y)*2.,3.)<1.5)discard;');
  }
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
  let k=C.summits[j];const a=abs(x-k[0]),b=abs(z-k[1]);h+=max(0,1-(max(a,b)+.44*min(a,b)+sin(x*.34+z*.25))/k[2])*k[3]
 }
 for(let j=0;j<5;j++){
  const v=C.towns[j];let d=abs(x-v[0]-16)+abs(z-v[1]+12);
  h+=max(0,10-d)*.38
 }
 return h
}
function height(x,z){
 if(x<0||x>312)return shapeHeight(x,z);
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
const straw=0xe9b85e,umber=0x653e31,ruby=0xb83d22,inkBlue=0x1c424a,cream=0xffe9bb,reed=0x678858;
function panel(b,k,x,y,z,w,h,d){
 b.quad(k,x-w,y,z-d,x+w,y,z+d,x+w,y+h,z+d,x-w,y+h,z-d)
}
function pole(b,k,x,y,z,h,w=.07){
 panel(b,k,x,y,z,w,h,0);panel(b,k,x,y,z,0,h,w)
}
function flat(b,k,x,y,z,w,d){
 b.quad(k,x-w,y,z-d,x+w,y,z-d,x+w,y,z+d,x-w,y,z+d)
}
function hut(x,z,s,ruin,rich=false){
 const y=height(x,z),w=2.1*s,d=1.65*s,h=(ruin?.63:2.36)*s,k=ruin?0x82796a:cream;
 const top=y+h,roof=rich?0x995231:inkBlue;
 flat(land,0x797a55,x,y+.027,z,w+.4,d+.38);
 for(let j=-1;j<=1;j+=2){
  panel(land,k,x,y,z+j*d,w,h,0);
  panel(land,ruin?0x675b51:0xd5af78,x+j*w,y,z,0,h,d);
  panel(land,umber,x,y,z+j*(d+.02),w,.32,0);
  panel(land,inkBlue,x,y,z+j*(d+.04),.49,h*.79,0);
  panel(land,inkBlue,x+j*(w+.03),y,z,0,h*.75,.47);
  for(let n=-1;n<=1;n+=2){
   const X=x+n*w;
   pole(land,umber,X,y,z+j*d,h,.105);
   panel(land,umber,x+n*w*.62,y+h*.38,z+j*(d+.05),.34,h*.32,0);
   panel(land,straw,x+n*w*.62,y+h*.42,z+j*(d+.06),.29,h*.23,0);
   pole(land,umber,x+n*w*.62,y+h*.38,z+j*(d+.08),h*.32,.026)
  }
  if(ruin)continue;
  const r=d+.61*s,a=w+.55*s,t=top+1.23*s;
  land.tri(k,x+j*w,top,z-d,x+j*w,top,z+d,x+j*w,t,z);
  land.quad(roof,x-a,top,z+r*j,x+a,top,z+r*j,x+w,t,z,x-w,t,z);
  land.quad(0x344f50,x-a,top,z+r*j,x+a,top,z+r*j,x+a,top-.18,z+r*j,x-a,top-.18,z+r*j);
  land.tri(0x355c5a,x+a,top,z+r*j,x+w,t,z,x,top,z+r*j);
  land.tri(roof,x+a*j,top,z-r,x+a*j,top,z+r,x+w*j,t,z);
  land.tri(roof,x+a*j,top,z-r,x+a*j,top,z+r,x+a*j,top+.68,z)
 }
 if(!ruin)panel(land,umber,x,top+1.21*s,z,w+.1,.17,0)
}
function gate(x,z,k){
 const y=height(x,z);
 for(let j=-1;j<=1;j+=2){
  pole(land,k,x+j*2,y,z,3.66,.155);
  pole(land,inkBlue,x+j*2,y,z,.61,.215);
  panel(land,straw,x+j*2,y+2.7,z+.03,.22,.18,0);
  land.tri(inkBlue,x,y+3.78,z,x+j*3.2,y+4.12,z,x+j*2.76,y+3.54,z)
 }
 panel(land,k,x,y+3.03,z,2.5,.16,0);
 panel(land,k,x,y+3.49,z,2.88,.27,0);
 panel(land,inkBlue,x,y+3,z+.14,.33,.67,0);
 panel(land,straw,x,y+3.16,z+.15,.16,.32,0)
}
function tree(x,z,h,n){
 const y=height(x,z),red=n>.79,far=hypot(H.x-x,H.z-z)>45;
 const k=red?0xc74529:0x245755,l=red?0xee7b35:0x548971;
 if(far){
  land.tri(k,x-h*.29,y+.47,z,x+h*.28,y+.47,z,x,y+h,z);
  land.tri(l,x,y+.47,z-h*.31,x,y+.47,z+h*.31,x,y+h,z);return
 }
 pole(land,umber,x,y,z,h*.65,.09*h/4);
 for(let j=0;j<(far?1:3);j++){
  const r=h*(.32-.064*j),a=y+h*(.23+j*.21),t=a+h*.53;
  land.tri(k,x-r,a,z-r/2,x+r,a,z-r/2,x,t,z);
  land.tri(l,x-r,a,z-r/2,x,a-r*.15,z+r,x,t,z);
  land.tri(k,x+r,a,z-r/2,x,a-r*.15,z+r,x,t,z)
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
  const k=cold?0x69887a:n>.68?0xa3ae70:n>.34?0xb3ba76:0xadba78;
  land.tri(k,x,l,z,X,a,z,X,e,Z);
  land.tri(cold?0x547d73:0xb3bc7c,x,l,z,X,e,Z,x,f,Z);
  if(cold&&abs(l-e)>1){
   for(let j=1;j<4;j++){
    let t=j/4,y=l+(f-l)*t,Y=a+(e-a)*t;
    land.quad(0xe6d4a5,x,y+.055,z+d*t,X,Y+.055,z+d*t,X,Y+.12,z+d*t,x,y+.12,z+d*t)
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
 for(let z=z0;z<endZ;z+=2){
  const Z=z+2,x=pathX(z),X=pathX(Z),u=river(z),U=river(Z),w=width(z),W=width(Z);
  land.quad(0xe3c78c,x-2,.04,z,x+2,.04,z,X+2,.04,Z,X-2,.04,Z);
  land.quad(0x5eaaa1,u-w,.047,z,u+w,.047,z,U+W,.047,Z,U-W,.047,Z);
  for(let j=-1;j<=1;j+=2)land.quad(0x94d6bd,u+j*w,.05,z,u+j*(w-.42),.05,z,U+j*(W-.42),.05,Z,U+j*W,.05,Z);
  const h=rnd(z)*2;
  flat(land,0xd6b47a,x+h-1,.048,z,.4,.075);
  flat(land,0xc7a971,x-1.81,.052,z,.026,.84);flat(land,0xf7d8a2,x+1.82,.052,z,.038,.95)
 }
 if(abs(H.z-144)<r)for(let x=max(-65,x0);x<min(endX,318);x+=2){
  const y=bank(x)+.094,Y=bank(x+2)+.094;
  land.quad(abs(x-8)<7?umber:0xdfbb7e,x,y,141.4,x,y,146.6,x+2,Y,146.6,x+2,Y,141.4)
 }
 for(let i=0;i<5;i++){
  const t=S.villages[i],x=t.x,z=t.z,y=height(x,z),ruin=t.ash||t.cash<=0;
  if(dist(H,t)>r+15)continue;
  gate(x,z+5,ruin?umber:ruby);
  if(!ruin)for(let s=-1;s<=1;s+=2){
   const X=x+s*1.52;
   pole(land,umber,X,y+2.59,z+5,.47,.021);
   pole(land,0xc44022,X,y+2.23,z+5,.49,.156);
   pole(land,straw,X,y+2.29,z+5,.05,.17);
   pole(land,straw,X,y+2.59,z+5,.05,.17);
   pole(land,umber,X,y+2.02,z+5,.22,.024)
  }
  hut(x-5.5,z+1,1,ruin,false);hut(x-6,z-6,1.2,ruin,true);
  hut(x+5,z-5,.81,ruin,false);
  if(!ruin)hut(x-5,z-13,1.19,false,true);
  for(let f=0;f<6;f++)tree(x-10-rnd(f)*3,z-f*4,5+rnd(f+2)*5,rnd(f*9));
  pole(land,umber,x+2.4,y,z+3,2.7);
  panel(land,umber,x+2.4,y+2.43,z+3,.7,.11,0);
  if(i===0){
   for(let n=0;n<4;n++){
    let X=x+3+n*.84;
    for(let j=-1;j<=1;j+=2)pole(land,umber,X,y,z+2+2*j,2.1);
    panel(land,umber,X,y+2,z+2,0,.08,2.2)
   }
   flat(land,0x588882,x-4,y+.1,z+5,1.8,1.4)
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
  if(c.ash){flat(land,0x524844,x,y+.13,z,7,5);continue}
  hut(x+4,z-4,.85,c.clear);gate(x,z+5,inkBlue);
  for(let n=-5;n<=5;n++){
   if(abs(n)>1)pole(land,umber,x-6,y,z+n,1.5+rnd(n),.31);
   pole(land,umber,x+n,y,z-7,1.5+rnd(n+4),.29)
  }
  flat(land,umber,x+3,y+.7,z-2,1,.56);
  if(i===5)hut(x+10,z,2,false,true)
 }
 for(let j=0;j<S.charred.length;j++){let p=S.charred[j];flat(land,0x5c524a,p.x,height(p.x,p.z)+.1,p.z,5,5)}
 land.end()
}
function flag(x,y,z,k,h=2.4){
 const f=.22*sin(tick*4+x*3);
 pole(air,umber,x,y,z,h,.036);
 air.quad(k,x,y+h,z,x+.98,y+h-.17+f,z+f,x+.82,y+h-.64+f,z+f,x,y+h-.56,z);
 air.tri(cream,x+.21,y+h-.18,z+.02,x+.52,y+h-.31,z+f*.54+.018,x+.17,y+h-.44,z+.024)
}
function flame(x,y,z,s){
 for(let i=0;i<4;i++){
  let r=(tick*1.21+i/4)%1,d=(i-2)*.11*s,t=s*(1+r);
  light.tri(i%2?0xffc24a:0xf76326,x+d-.21*s,y,z-d,x+d+.21*s,y,z+d,x+.17*sin(tick*7+i),y+t*.6,z+d)
 }
 flat(light,0xffb13e,x,y+.05,z,s*.33,s*.33)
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
   let a=(tick*.23+i*.2)%1;panel(air,0xede3c9,x-5+a*2,y+3.5+a*3,z+1,.18+a*.29,.39,0)
  }
  const w=.16*sin(tick*3);
  panel(air,j===3?straw:ruby,x+2.4,y+1.22,z+3,.43,1.21,w);
  panel(air,cream,x+2.4,y+1.6,z+3.03,.14,.3,w*.31);
  if(j===0&&d<45)for(let n=0;n<4;n++)for(let i=0;i<12;i++)for(let l=0;l<3;l++){
   const X=x+3+n*.84,Z=z+.1+i*.33,Y=y+2-l*.56,f=.13*sin(tick*4+i*.4+n);
   air.quad(cream,X,Y,Z,X,Y,Z+.297,X+f,Y-.45,Z+.29,X+f,Y-.48,Z)
  }
  if(j===1||j===4)wheel(x+4,y+(j===1?2.2:5),z,2.18,j===1?12:4);
  if(j===2)for(let i=0;i<4;i++)panel(air,umber,x+2.78+i*1.56,y+.91+w,z+3,.8,.04,w);
  if(j===3)flag(x-2,y,z+3,ruby);
 }
 for(let j=0;j<S.camps.length;j++){
  const c=S.camps[j];if(c.ash||dist(c,H)>C.far[tier])continue;
  const y=height(c.x,c.z);
  if(!c.clear)flag(c.x-3,y,c.z-2,0x2d3139,4);
  if(c.fire||night&&!c.clear)flame(c.x,y+.21,c.z,c.fire?3:.9);
  if(c.stock[0]+c.stock[5]>0)pole(air,cream,c.x+3,y+.75,c.z-2,.38,.19)
 }
}
function scenery(){
 if(refresh||lastTier!==tier||hypot(lastX-H.x,lastZ-H.z)>5)terrain();
 air.n=light.n=actors.n=edges.n=shadow.n=0;
 const t=S.time%C.day,fade=clamp(min(t,C.dusk-t)/C.fade,0,1);
 field.set(H.x,night?1:0,H.z);
 scene.fog.color.copy(fogColor.copy(raining?wetColor:dayColor).lerp(darkColor,1-fade));
 scene.fog.near=night?3:camera.far*.27;scene.fog.far=night?H.torch?C.torch:C.night:camera.far;
 sun.intensity=fade*(raining?.65:2.05);ambient.intensity=night?.88:1.6+fade*.27;
 const mode=night?'#142135':raining?'#a1b6b5':'';
 if(sky.dataset.mode!==mode){sky.dataset.mode=mode;sky.style.background=mode;sky.firstChild.style.opacity=night?0:1}
 signs();
 for(let i=0;i<64;i++){
  const z=H.z-50+(i*7.13+tick*(H.z<0?2.4:.94))%92;
  const x=river(z)+(rnd(i)-.5)*width(z)*1.8;
  light.tri(0xbce7d2,x,.073,z,x+.13,.073,z,x+.03,.073,z+.85)
 }
 for(let i=0;i<140;i++){
  const x=floor(H.x/6)*6+(rnd(i*5)-.5)*43,z=floor(H.z/6)*6+(rnd(i+4)-.5)*43;
  if(abs(z-144)<2.7||abs(x-pathX(z))<2||abs(x-river(z))<width(z)||!inside(x,z))continue;
  const y=height(x,z),f=sin(tick*2+x)*.14;
  air.tri(reed,x-.18,y,z,x+.08,y,z-.1,x+f-.17,y+.51,z);
  air.tri(straw,x-.02,y,z,x+.19,y,z+.04,x+.19+f,y+.32,z)
 }
 for(let i=0;i<(raining?210:36);i++){
  const x=H.x+(rnd(i)-.5)*21+cos(tick+i)*.65,z=H.z+(rnd(i*7)-.5)*21;
  let y=H.y+7-((tick*(raining?9:.55)+i*1.3)%8);
  if(raining)light.tri(0xbfdedb,x,y,z,x+.015,y,z,x+.09,y+.33,z);
  else air.tri(i%3?cream:0xe66d30,x,y,z,x+.1,y+.05,z,x+.13,y+.08*sin(i+tick*4),z+.09)
 }
 for(let i=0;i<S.props.length;i++){
  const p=S.props[i];if(p.gone||dist(p,H)>40)continue;
  const x=p.x,z=p.z,y=height(x,z)+.11;
  if(p.kind===0){
   panel(air,0xb97538,x,y,z+.32,.42,.68,0);
   panel(air,umber,x,y,z-.32,.42,.68,0);
   for(let s=-1;s<=1;s+=2)panel(air,straw,x+s*.42,y,z,0,.68,.32);
   flat(air,straw,x,y+.68,z,.42,.32);panel(air,cream,x,y,z+.33,.044,.68,0)
  }else if(p.kind===1){
   pole(air,ruby,x,y,z,.91,.23);air.tri(inkBlue,x-.64,y+.88,z,x+.64,y+.88,z,x,y+1.38,z);panel(air,cream,x,y+.34,z+.06,.13,.32,0)
  }else{
   for(let j=-2;j<=2;j++)pole(air,umber,x+j*.22,y,z,.83-j*.13,.085);
   panel(air,straw,x,y+.34,z+.02,.65,.12,0)
  }
 }
 for(let i=0;i<S.flags.length;i++){
  const f=S.flags[i];if(dist(f,H)<camera.far)flag(f.x,height(f.x,f.z),f.z,0xd44125)
 }
 for(let i=0;i<S.loot.length;i++){
  const p=S.loot[i];if(dist(H,p)>26)continue;
  const y=height(p.x,p.z)+.19+sin(tick*3+i)*.052;
  air.quad(p.pack?ruby:cream,p.x-.21,y,p.z-.15,p.x+.18,y+.14,p.z-.16,p.x+.16,y+.18,p.z+.15,p.x-.16,y,p.z+.18)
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
  if((!a.alive&&a.fall>=C.wind+.7)||d>camera.far||night&&d>(H.torch?C.torch:C.night)+2)continue;
  if(j>=0&&d>6&&cos(angle(H,a)-H.a)<-.13)continue;
  const x=a.x+(!a.alive?max(0,a.fall-C.wind)*15:0),y=groundAt(a.x,a.z);
  if(tier<2&&d<28)disk(shadow,x,y+.021,a.z,a.scale*.57,a.scale*.27);
  actors.layer=edges.layer=j<0?-1:0;
  if(d<18&&actors.n<18600&&edges.n<8400&&actors.n+edges.n+air.n+land.n+shadow.n<76000||j<0)sheetPose(a,x,y,a.z);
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
