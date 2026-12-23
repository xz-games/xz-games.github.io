'use strict';
// Coordinate atlas for mounts and familiars. Models have their own rigid and articulated surfaces.
const mantles=(()=>{
 const {wrap,surface,buffer,quad}=inkwork;
 const tr=(x,y,z,d=1)=>(v,u,h,w)=>v.push(x+d*u,y+h,z+w);
 function skin(g,b,id,color){
  const mesh=surface(g,b,'companions',false,'companion'+id);
  if(color){mesh.material=mesh.material.clone();mesh.material.color.setHex(color)}
  mesh.castShadow=true;return mesh
 }
 function outfit(hide,head){
  const coat=buffer();
  wrap(coat,[[-.47,.14,.56,336,239,279],[-.319,.325,.881,305,212,287],[-.11,.417,1.04,271,205,311],[.2,.446,1.02,247,207,303],[.352,.389,.91,219,218,297],[.445,.15,.69,195,240,270]].map(r=>[...r,0,[325,370,r[3]]]),2,15);
  wrap(coat,[[.21,.473,.58,295,318,380],[.411,.465,.585,246,314,375],[.529,.373,.49,213,311,345],[.552,0,0,209,343,346]],2,12);
  skin(hide,coat,'coat');
  const b=buffer();
  wrap(b,[[-.197,.355,.341,271,201,302],[.014,.344,.319,242,218,303,-.101],[.29,.25,.242,191,226,282,-.216],[.532,.196,.226,162,230,280,-.321],[.564,.15,.31,149,235,279,-.48],[.612,.145,.314,138,235,277,-.502],[.698,.21,.259,122,231,283,-.421],[.75,.222,.251,114,232,282,-.368],[.896,.153,.178,99,238,275,-.343],[.935,0,0,93,254,266,-.343]].map(r=>[...r.slice(0,6),r[6]||0,[233,282,305]]),2,15);
  for(const k of [-1,1])wrap(b,[[.746,.071,.081,116,203,219],[.854,.121,.067,107,207,226,.09,null,.119*k],[1.02,0,0,95,206,216,.141,null,.284*k]],2,7,tr(.149*k,0,-.346));
  skin(head,b,'hart')
 }
 // Each primary sweeps back independently. A flattened elliptical cross-section
 // gives the wing thickness when seen edge-on, and a tapered rounded tip.
 function feathers(g,k,big=false,night=false,blue=false){
  const b=buffer(),count=big?10:7;
  for(let j=0;j<count;j++){
   const f=j/(count-1),q=big?2.29:1;
   const x=q*(.023+f*1.09),h=q*(.031+f*.352),len=q*(.728+.169*sin(PI*f)+f*.133);
   const u=(big?840:1309)+f*(big?168:174),v=(big?182:687)-f*(big?132:88);
   const width=q*.183,origin=f*f*q*.372;
   wrap(b,[[0,.31,.35,v+2,u-7,u+8],[.24,.91,.87,v+74,u-13,u+16],[.68,.81,.6,v+145,u-13,u+13],[.96,.36,.32,v+181,u-7,u+9],[1.025,0,0,v+185,u,u]],2,5,(a,w,t,d)=>{
    a.push(k*(x+w*width+t*f*q*.78),h+d*q*.088-.154*t*q+q*.133*sin(PI*t),origin+(t-.31)*len)
   },.97+.079*sin(f*18))
  }
  return skin(g,b,'wing'+k+big,night?0x82599e:blue?0x85efff:null)
 }
 // The two faces of each plume meet on a fine, raised shaft. Its ridges
 // follow the hand-painted eagle and pigeon wings, including their gilt tips.
 function quill(b,blue,transform,light=1){
  const cols=8;
  for(let face of [-1,1])for(let j=0;j<=16;j++)for(let i=0;i<=cols;i++){
   const t=j/16,s=i/cols*2-1,k=b.v.length/3;
   const w=Math.pow(sin(t*PI),.7)*(.83+.32*t);
   const rib=(1-Math.abs(s))*w;
   const split=j===5&&s>0||j===11&&s<0||j===7&&s<0;
   const x=.32*s*w*(split?1-.45*Math.abs(s):1)+t*t*.32;
   transform(b.v,x,t*1.94-.82,face*(.078*rib+.024*w*(1-s*s))+.092*sin(t*PI));
   const a=t+.069*w*Math.abs(s),d=13*w*s;
   if(blue)b.uv.push(936+85*a+sin(a*PI)*12+d,89-70*a+sin(a*PI)*7+d);
   else b.uv.push(1316+7*a+d*1.4,848+84*a-13*Math.abs(s));
   const l=light*(i===4?1.79:1.1+.21*s+.12*cos(69*a));
   b.rgb.push(l*(blue?.84:1.56),l*(blue?1.76:1.05),l*(blue?1.8:.42));
   if(i&&j)quad(b,k-cols-2,cols+1)
  }
 }
 function bird(g,kind,hostile=false){
  const b=buffer(),owl=kind==='owl',eagle=kind==='eagle';
  const rows=eagle?[
   [.67,.32,.54,373,733,817],[.92,.686,.956,288,714,830],[1.53,1.07,1.276,217,704,842],[1.946,1.064,1.171,174,721,821],[2.268,.683,.847,153,738,807,-.372],[2.472,.638,.729,123,737,811,-.809],[2.602,.714,.738,101,738,811,-.809],[2.783,.66,.63,89,737,809,-.821],[3.07,.461,.51,79,748,798,-.794],[3.342,0,0,61,771,775,-.754]
  ]:owl?[
   [.49,.113,.151,422,1261,1309],[.841,.425,.402,354,1218,1364],[1.335,.582,.479,257,1201,1371],[1.625,.63,.47,193,1181,1392],[1.82,.639,.481,145,1206,1363],[1.943,.637,.524,115,1202,1368],[2.087,.62,.446,93,1212,1361],[2.298,.306,.34,72,1240,1341],[2.36,0,0,68,1278,1290]
  ]:[
   [-.389,.203,.311,806,1267,1323],[-.251,.346,.603,772,1233,1321],[0,.412,.735,715,1221,1311],[.167,.363,.681,679,1226,1293],[.229,.241,.376,644,1245,1284,-.552],[.323,.267,.285,622,1244,1283,-.598],[.502,.184,.208,611,1251,1276,-.56],[.538,0,0,609,1260,1268,-.55]
  ];
  wrap(b,rows.map(r=>[...r.slice(0,6),r[6]||0,owl?[1213,1263,257]:eagle?[872,943,178]:[1327,1372,723]]),2,16);
  if(owl)for(const i of [-1,1])wrap(b,[[2,.157,.133,102,1338,1362],[2.306,.092,.109,67,1355,1374,0,null,.128*i],[2.661,0,0,41,1373,1376,0,null,.26*i]],2,6,tr(i*.374,0,0));
  const beak=eagle?[0,2.489,-1.437,.94,772,111]:owl?[0,1.83,-.494,.39,1286,143]:[0,.257,-.837,.427,1262,633];
  const [x,y,z,s,u,v]=beak;
  wrap(b,[[-.33,0,0,v+14,u,u,-.363],[-.078,.168,.291,v+6,u-5,u+5,-.195],[.104,.168,.274,v-3,u-7,u+7,-.1],[.153,.04,.123,v-6,u-3,u+3]],2,6,(out,a,h,d)=>out.push(x+a*s,y+h*s,z+d*s));
  if(!owl)for(let k=-2;k<=2;k++)wrap(b,[[0,.155,.085,0,0,1],[.76,.181,.071,0,0,1],[1,0,0,0,0,1]].map(([t,w,d])=>[t,w,d,eagle?289+109*t:834+t*92,eagle?690:1231,eagle?744:1298]),2,4,(out,a,t,d)=>{
   const q=eagle?2.214:1;
   out.push(q*(a+k*(.053+.095*t)),(eagle?1.609:0)+(d-.177*t)*q,q*(.311+t*1.21))
  });
  const m=skin(g,b,kind,hostile?0x80558c:null);if(owl)m.rotation.y=PI
 }
 // The ray is modelled, not painted: a lofted body, two real airfoil wings
 // (twin sheets that meet at the tips), pronged cephalic fins, eyes and a whip
 // tail with a barb. It carries no atlas art at all — one tiny noise texture for
 // hide grain, and every bit of form comes from light worked into vertex colour,
 // so the unlit material still reads as a solid animal against the sky.
 let raySkinMat=null;
 function raySkin(){
  if(raySkinMat)return raySkinMat;
  const c=document.createElement('canvas');c.width=c.height=128;
  const x=c.getContext('2d');
  x.fillStyle='#ffffff';x.fillRect(0,0,128,128);
  for(let i=0;i<3200;i++){
   const g=238+Math.floor(Math.random()*17);
   x.fillStyle='rgba('+(g-10)+','+(g-7)+','+(g-2)+',.20)';
   x.beginPath();x.arc(Math.random()*128,Math.random()*128,.35+Math.random()*1.05,0,TAU);x.fill()
  }
  const t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2.4,2.4);
  t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;
  raySkinMat=new T.MeshBasicMaterial({map:t,vertexColors:true,side:T.DoubleSide});
  return raySkinMat
 }
 function curve(K,u){
  for(let i=1;i<K.length;i++)if(u<=K[i][0]){
   const a=K[i-1],b=K[i],t=(u-a[0])/(b[0]-a[0]),f=t*t*(3-2*t);
   return a[1]+(b[1]-a[1])*f
  }
  return K[K.length-1][1]
 }
 const SUN=[.30,.84,-.45],SUNL=Math.hypot(SUN[0],SUN[1],SUN[2]);
 function tone(nx,ny,nz,c,up){
  const d=Math.max(0,(nx*SUN[0]+ny*SUN[1]+nz*SUN[2])/SUNL);
  const s=.40+.82*d+.10*up*(ny>0?1:0)+.06*up*(ny<0?1:0);
  return [c[0]*s,c[1]*s,c[2]*s]
 }
 function shell(g,b){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(b.v,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
  geo.setAttribute('color',new T.Float32BufferAttribute(b.rgb,3));
  geo.setIndex(b.idx);geo.computeVertexNormals();
  const m=new T.Mesh(geo,raySkin());g.add(m);m.castShadow=true;return m
 }
 function sheet(b,nu,nv,at,col){
  const s=b.v.length/3,e=1e-3;
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
   const u=i/nu,v=j/nv,p=at(u,v),q=b.v.length/3;
   b.v.push(p[0],p[1],p[2]);b.uv.push(u*3.1,v*3.1);
   const pa=at(Math.min(1,u+e),v),pb=at(Math.max(0,u-e),v),pc=at(u,Math.min(1,v+e)),pd=at(u,Math.max(0,v-e));
   let ax=pa[0]-pb[0],ay=pa[1]-pb[1],az=pa[2]-pb[2];
   let bx=pc[0]-pd[0],by=pc[1]-pd[1],bz=pc[2]-pd[2];
   let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx;
   const L=Math.hypot(nx,ny,nz)||1;
   const c=col(u,v,nx/L,ny/L,nz/L);
   b.rgb.push(c[0],c[1],c[2]);
   if(j&&i)quad(b,q-nu-2,nu+1)
  }
  return s
 }
 function ray(root){
  const wings=[];
  const BW=[[0,.07],[.08,.24],[.24,.44],[.44,.56],[.60,.585],[.76,.545],[.88,.46],[.95,.32],[1,.035]]
   ,BH=[[0,.042],[.08,.10],[.24,.17],[.44,.22],[.60,.228],[.76,.208],[.88,.165],[.95,.12],[1,.022]]
   ,BY=[[0,.10],[.2,.055],[.46,.02],[.72,.04],[.9,.055],[1,.045]];
  const body=buffer(),dark=[.072,.132,.212],pale=[.33,.325,.305],side=[.34,.45,.50];
  sheet(body,44,22,(u,v)=>{
   const a=v*TAU,cz=Math.cos(a),sz=Math.sin(a);
   const w=curve(BW,u),h=curve(BH,u)*1.05,y=curve(BY,u);
   return [w*Math.sign(cz)*Math.pow(Math.abs(cz),.74),
     y+h*Math.sign(sz)*Math.pow(Math.abs(sz),.92)*(sz>0?1:.60),
     1.52-2.64*u]
  },(u,v,nx,ny,nz)=>{
   const t=Math.max(0,Math.min(1,(ny+.22)/.5));
   let c=[mix(pale[0],dark[0],t),mix(pale[1],dark[1],t),mix(pale[2],dark[2],t)];
   const q=Math.sin(u*61.3+v*97.1)*43758.5453,f=q-Math.floor(q);
   if(t>.55&&f>.83){c=[c[0]+.09,c[1]+.10,c[2]+.10]}
   if(u>.9&&t>.3)c=[c[0]*.9,c[1]*.93,c[2]*1.02];
   return tone(nx,ny,nz,c,1)
  });
  // the pair of cephalic horns that make a manta read as a manta
  for(const k of [-1,1])sheet(body,14,9,(u,v)=>{
   const a=v*TAU,r=.058*(1-.52*u)+.004;
   const cx=k*(.165+.135*u),cy=-.05-.07*u,cz=-1.00-.56*u;
   return [cx+Math.cos(a)*r*1.15,cy+Math.sin(a)*r*.85,cz]
  },(u,v,nx,ny,nz)=>tone(nx,ny,nz,[dark[0]*1.3,dark[1]*1.25,dark[2]*1.25],1));
  sheet(body,8,8,(u,v)=>{ // low ridge where the whip joins the back
   const t=u,w=(.045+.05*Math.sin(PI*t))*(1-Math.abs(v*2-1)*.92);
   return [(v-.5)*w,.145+w*.55,.60+.42*t]
  },(u,v,nx,ny,nz)=>tone(nx,ny,nz,[dark[0]*.9,dark[1]*.95,dark[2]],1));
  shell(root,body);
  for(const k of [-1,1]){
   const g=group(root,k*.05,0,0),fin=buffer();
   const chord=u=>1.56*Math.pow(1-u,1.05)*(1+.34*u);
   const zLE=u=>-.52+.95*Math.pow(u,2.1);
   const ymid=u=>-.02-.44*Math.pow(u,1.85)+.05*Math.sin(u*4.4);
   const th=u=>.152*(1-.80*u)+.008;
   const at=(u,v,s)=>{
    const ch=chord(u),z=zLE(u)+v*ch;
    const f=Math.sin(PI*Math.pow(v,.92));
    const camber=-.085*ch*Math.sin(PI*v);
    return [k*(.05+3.26*u),ymid(u)+s*th(u)*f+camber,z]
   };
   for(const s of [1,-1])sheet(fin,26,13,(u,v)=>at(u,v,s),(u,v,nx,ny,nz)=>{
    if(s>0){
     const le=Math.pow(1-v,2.6)*.55,tip=Math.pow(u,2.4)*.42;
     let c=[dark[0]*(1+le-tip)+.008,dark[1]*(1+le-tip)+.012,dark[2]*(1+le*.7-tip)+.02];
     const q=Math.sin(u*83.1+v*41.7)*24634.6345,f=q-Math.floor(q);
     if(f>.88&&v>.15&&v<.85)c=[c[0]*1.35,c[1]*1.35,c[2]*1.4];
     return tone(nx,ny,nz,c,1)
    }
    const tip=1-Math.pow(u,3)*.58,chord=1.02-.30*Math.cos(PI*v)+.22*Math.pow(Math.sin(PI*v),.6);
    const rib=1-.055*Math.max(0,Math.sin(u*37))*Math.pow(Math.sin(PI*v),2);
    const sh=.54*(.90+.13*(Math.sin(u*63.7+v*29.3)*18734.23%1))*tip*chord*rib;
    return tone(nx,-ny*.55,-nz,[sh,sh*.975,sh*.925],1)
   })
   shell(g,fin);wings.push({wing:g,k})
  }
  put(root,new T.SphereGeometry(1,12,9),basic(0x080a0d),.232,.075,-.90,.031,.028,.031);
  put(root,new T.SphereGeometry(1,12,9),basic(0x080a0d),-.232,.075,-.90,.031,.028,.031);
  const tail=group(root,0,.01,1.44),t=buffer();
  sheet(t,34,10,(u,v)=>{
   const a=v*TAU,r=(.062*(1-u)+.005)*(1+.5*Math.pow(Math.sin(PI*u),1.5));
   const z=u*1.78,x=.085*Math.sin(u*3.4)*u,y=-.03*u*u+.02*Math.sin(u*7);
   return [x+Math.cos(a)*r,y+Math.sin(a)*r*.85,z]
  },(u,v,nx,ny,nz)=>{
   const t2=Math.max(0,Math.min(1,(ny+.3)/.6));
   return tone(nx,ny,nz,[mix(.80,.15,t2),mix(.79,.24,t2),mix(.75,.33,t2)],1)
  });
  sheet(t,8,6,(u,v)=>{ // barbed spine under the whip
   const z=.52+u*.30,w=(.030+.05*Math.sin(PI*u))*(1-Math.abs(v*2-1));
   return [(v-.5)*.012,-.02-w*(1-u*.5)-u*.03,z]
  },(u,v,nx,ny,nz)=>tone(nx,ny,nz,[.42,.44,.46],1));
  shell(tail,t);
  root.visible=false;return {root,wings,tail}
 }
 function giant(g,arms){
  const b=buffer();
  wrap(b,[[.41,1,1,832,710,837],[1.274,1.312,1.127,776,686,848],[1.555,1.138,1.106,713,706,839],[1.971,1.581,1.46,651,675,851],[2.844,1.878,1.468,601,686,843],[3.237,1.497,1.31,584,711,821],[3.441,.858,.817,581,738,795],[3.744,.835,.754,552,735,792,0,[609,660,777]],[4.073,.788,.782,537,742,789],[4.361,0,0,522,759,779]],2,16);
  for(const i of [-1,1]){
   wrap(b,[[.013,.638,.861,981,629,731],[.262,.592,.79,929,644,722],[.494,.491,.541,871,664,713],[.851,.38,.414,823,673,723]],2,9,tr(i*.823,0,-.121));
   const p=group(g,2.24*i,2.74,0),arm=buffer();arms.push(p);
   wrap(arm,[[-2.01,.352,.431,867,579,614],[-1.68,.88,.94,809,550,634],[-1.236,.913,.936,768,568,644],[-.866,.871,.877,703,584,635],[-.642,.568,.609,669,604,646],[-.395,.918,.934,626,603,684],[.11,1.029,1.01,586,606,679],[.762,.625,.626,552,642,683],[.916,0,0,549,654,669]],2,12);
   skin(p,arm,'brass-arm')
  }
  skin(g,b,'brass-body')
 }
 return {outfit,bird,feathers,quill,ray,giant}
})();
