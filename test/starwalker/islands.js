'use strict';
const low=-.54, high=1.47, liftLow=.32, liftHigh=3.51;
const isles=[
 {name:'白帆岬',x:0,z:18,r:9,h:2.05},
 {name:'潮心庭',x:0,z:-6,r:8.7,h:1.89},
 {name:'碎礁湾',x:-24,z:-6,r:7.4,h:1.91},
 {name:'栖风台',x:24,z:-6,r:7,h:5.05},
 {name:'日晷灯塔',x:0,z:-30,r:10,h:2.04}
];
const roads=[{x:0,z:5.7,w:4.3,d:8.1},{x:-12.65,z:-6,w:9.4,d:4},{x:0,z:-17.38,w:4.6,d:7}];
const lift={x:12.95,z:-6,w:6.66,d:5.7};
const altars=[{x:0,z:-9.8},{x:-26,z:-6},{x:26,z:-6}];
const pillars=[],vanes=[],seals=[],flags=[],gulls=[];
const aqua=0x30e6ce,limestone=0xf1ce91,pale=0xffedbb,dark=0x405567,deep=0x284354,bronze=0xb57238;
const darks=[0x694f4e,0x84594a,0x794334,0xab5d3a],greens=[0x4d933c,0x79aa30,0x9ecc3c,0x689d26];
const sky=new T.Mesh(new T.SphereGeometry(245,32,18),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 v;void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 v;
 void main(){
  vec3 n=normalize(v);
  float h=clamp(n.y*1.8,0.,1.);
  vec3 c=mix(vec3(1.,.919,.728),vec3(.28,.765,.88),smoothstep(-.08,.55,h));
  c=mix(c,vec3(.105,.464,.765),smoothstep(.22,1.,h));
  float d=length(n-normalize(vec3(.41,.256,-1.)));
  c+=vec3(.30,.145,.048)*exp(-5.*d)+vec3(.15,.12,.1)*exp(-18.*d);
  c=mix(c,vec3(1.,.994,.842),1.-smoothstep(.062,.065,d));
  gl_FragColor=vec4(c,1.);
 }`}));
sky.renderOrder=2;scene.add(sky);
const water=new T.Mesh(new T.PlaneGeometry(480,480),new T.ShaderMaterial({
 uniforms:{t:{value:0},isle:{value:isles.map(i=>new T.Vector3(i.x,i.z,i.r))}},
 vertexShader:'varying vec3 v;void main(){v=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);}',
 fragmentShader:`uniform float t;uniform vec3 isle[5];varying vec3 v;
 void main(){
  vec2 p=v.xz;
  float coast=500.;
  for(int i=0;i<5;i++){coast=min(coast,length(p-isle[i].xy)-isle[i].z);}
  vec3 ray=normalize(v-cameraPosition);
  float d=length(v-cameraPosition);
  float wav=sin(p.x*1.3+p.y*2.7+t)+sin(p.y*5.-t*1.3+sin(p.x*1.1))*.52;
  float foam=coast+.16*wav;
  vec3 col=mix(vec3(.015,.416,.596),vec3(.029,.81,.763),1.-smoothstep(.4,10.,foam));
  col=mix(col,vec3(.53,.96,.805),.74*(1.-smoothstep(.0,2.,foam)));
  col+=vec3(.09,.087,.035)*smoothstep(.62,1.53,wav);
  float edges=1.-smoothstep(.06,.16,abs(foam-.54-.15*sin(t*2.)));
  edges+=.38*(1.-smoothstep(.025,.08,abs(foam-1.35+.19*sin(t*1.8))));
  float f=sin(p.y*10.+sin(p.x*2.-t)*2.+t*1.2)+sin(p.x*2.+p.y*7.-t);
  float glint=smoothstep(1.74,1.985,f);
  float glare=smoothstep(.88,1.,dot(normalize(ray.xz),normalize(vec2(.41,-1.))));
  col+=vec3(.72,.78,.66)*(edges+glint*.53+glare*smoothstep(.57,1.8,f)*.6);
  col=mix(col,vec3(.76,.87,.84),smoothstep(32.,144.,d));
  gl_FragColor=vec4(col,1.);
 }`}));
water.rotation.x=-PI/2;scene.add(water);
const bg=group(scene);
for(let j=0;j<32;j++){
 let a=TAU*j/32,r=rand(65,113),x=sin(a)*r,z=cos(a)*r,h=rand(5,25),w=rand(5,17);
 let peak=tube(bg,pick([0x537782,0x497781,0x718783]),x,h*.34-3,z,w,w*.53,h,7);
 peak.rotation.z=rand(-.29,.29);peak.rotation.y=a;
 for(let k=0;k<4;k++)stone(bg,0x3d757a,x+rand(-w,w),1,z+rand(-w,w),w*.58,rand(4,h*.67+3),w*.53);
 if(j%3===0)tube(bg,0x517477,x,h*.83,z,1.55,1.1,7,6);
}
merge(bg);
const cloudGeo=group(scene);
for(let j=0;j<21;j++){
 let a=TAU*j/21,r=rand(97,160),x=sin(a)*r,z=cos(a)*r,y=rand(12,49);
 for(let k=-3;k<=3;k++){
  const s=4-Math.abs(k);
  stone(cloudGeo,0xfff4dd,x+cos(a)*k*5,y+rand(-.8,.8),z-sin(a)*k*5,rand(8,17),s*rand(.9,2.7),7)
 }
}
const clouds=merge(cloudGeo);clouds.material=new T.MeshBasicMaterial({color:0xfff3d7,fog:false});
const crowns=[];
function tree(g,x,y,z,s=1){
 const t=group(g,x,y,z);t.scale.setScalar(s);t.rotation.y=rand(0,TAU);
 const leaves=group(scene,x,y,z);
 leaves.scale.copy(t.scale);leaves.rotation.y=t.rotation.y;
 link(t,0x653624,[0,0,0],[.23,2.04,0],.22,.13);
 link(t,0x774227,[.23,2,0],[-.13,3.38,.18],.145,.07);
 for(let i=0;i<4;i++){
  let a=i*2.4,h=2.3+i*.35,u=sin(a)*(i===3?.27:1),v=cos(a)*(i===3?.27:1);
  link(t,0x754227,[.18,1.69+i*.34,0],[u,h,v],.105,.06);
  stone(leaves,0x215f43,u,h,v,1.42,.76,1.29);
  stone(leaves,pick(greens),u+.1,h+.35,v,1.38,.77,1.31);
  stone(leaves,0xaac834,u+.34,h+.73,v-.18,1,.42,1)
 }
 const mesh=merge(leaves);
 // Fade the crown independently when it crosses the line of sight. Keep trunks solid.
 mesh.material=baked.clone();
 crowns.push({mesh,x,y:y+3.05*s,z,s})
}
function banner(g,x,y,z,angle=0){
 link(g,leather,[x,y,z],[x,y+3.45,z],.07,.046);
 put(g,gemGeo,gold,x,y+3.56,z,.12,.21,.12);
 let f=group(scene,x,y+3.34,z);f.rotation.y=angle;flags.push(f);
 let pieces=[],q=f;
 for(let j=0;j<5;j++){
  q=group(q,j?.284:0,0,0);
  box(q,j===1?gold:cloth,.144,-.32,0,.29,.72-j*.05,.042);
  pieces.push(q);
 }
 f.userData.links=pieces
}
function column(g,x,y,z,h,r=.45){
 tube(g,bronze,x,y+.11,z,r*1.45,r*1.45,.22,8);
 tube(g,limestone,x,y+h*.5,z,r*1.1,r*.92,h,8);
 for(let a of [.14,.88,.97])tube(g,a===.88?bronze:pale,x,y+h*a,z,r*1.25,r*1.25,.15,8)
}
function ruins(a){
 const g=group(scene),{x,z,h,r}=a;
 tube(g,0x6e4134,x,h/2-1.25,z,r+.3,r-.05,h+2.26,32);
 tube(g,0xdb9358,x,h-.39,z,r-.09,r,.69,40);
 tube(g,0x85b738,x,h-.055,z,r,r,.11,64);
 const field=group(g,x,h,z);
 // The collision disk, rim and grass share the same radius and floor.
 for(let i=0;i<52;i++){
  let angle=i*TAU/52,d=r-.59+rand(-.3,.12),q=rand(.62,1.19);
  stone(field,pick(darks),sin(angle)*d,-1.75-rand(0,.55),cos(angle)*d,q,1.67,q).rotation.y=angle
 }
 for(let i=0;i<67;i++){
  let ang=rand(0,TAU),d=rand(.4,r-1.52),sz=rand(.38,1.46);
  stone(field,pick([0x87ad3d,0x79a839,0x95b838,0x62902a]),d*sin(ang),-.048,d*cos(ang),sz,.072,sz*.75)
 }
 // Broken limestone paving.
 for(let j=-Math.floor(r-1);j<=r-1;j++){
  let north=a===isles[0]||a===isles[4]||a===isles[1];
  for(let dir of (a===isles[1]?[0,1]:[north?0:1])){
   let u=rand(-.21,.21),v=j;
   box(field,pick([0xd4b36e,0xd4b878,0xe0c27c]),dir?v:u,.015,dir?u:v,dir?.89:rand(1.35,2.31),.056,dir?rand(1.45,2.3):.89).rotation.y=rand(-.075,.075)
  }
 }
 for(let j=0;j<670;j++){
  const angle=rand(0,TAU),d=Math.sqrt(rand())*(r-.24),u=d*sin(angle),v=d*cos(angle);
  if((a===isles[0]||a===isles[4])?Math.abs(u)<1.3:Math.abs(v)<1.35||(a===isles[1]&&Math.abs(u)<1.25))continue;
  const c=pick([0x95c52a,0xb4ca37,0xb7cf41,0x618c2c,0x779e28]);
  let h=rand(.09,.29);
  tube(field,c,u,h*.39,v,.065,0,h,3).rotation.z=rand(-.65,.38);
  if(j%8===0){
   link(field,0x577830,[u,0,v],[u+.045,h+.11,v],.013,.012,4);
   stone(field,pick([0xffe4ac,0xff951c,0xffe690,0xf57432]),u+.045,h+.116,v,.077,.062,.077)
  }
 }
 for(let j=0;j<13;j++){
  let angle=rand(0,TAU),u=(r-.84)*sin(angle),v=(r-.84)*cos(angle);
  if(Math.min(Math.abs(u),Math.abs(v))<2.9)continue;
  stone(field,0x919060,u,.16,v,rand(.36,.85),rand(.28,.75),.65);
 }
 merge(g);
}
for(const island of isles)ruins(island);
const stones=group(scene);
for(const [x,z,s,i] of [[-6.65,15.88,1.09,0],[5.8,18,1.5,0],[4.9,13.7,.7,0],[-4.8,22,.97,0],[-5,-10,1,1],[5,-2,.91,1],[-28,-10,.9,2],[-23,-11,1.1,2],[-27,-1.5,.96,2],[27,-10,1.17,3],[25,-1,1.18,3],[5,-36,1.3,4],[-7,-34,1,4]]){
 const y=isles[i].h;tree(stones,x,y,z,s);pillars.push({x,z,r:s*.32,y,h:3*s});shade(scene,x-s*.92,y+.054,z+.64*s,2.1*s,1.35*s)
}
for(const [x,z,h,i] of [[-3.27,10.55,1.32,0],[4.45,11.3,1.45,0],[-3,-.8,2.4,1],[3,-.8,1.3,1],[4,-11,3.5,1],[-29,-3,3.7,2],[-20,-10,3.4,2],[21,-10,4,3],[28,-5,3,3],[-6,-27,4.1,4],[6,-27,4.1,4]]){
 let y=isles[i].h;column(stones,x,y,z,h);pillars.push({x,z,y,r:.54,h});shade(scene,x-.42,y+.052,z+.21,.96,.52)
}
banner(stones,4.45,3.44,11.3);banner(stones,-3,4.21,-.8);banner(stones,21,8.98,-10);banner(stones,-20,5.27,-10);
for(const rd of roads){
 let horizontal=rd.w>rd.d;
 for(let j=-3;j<=3;j++){
  let x=rd.x+(horizontal?j*1.15:0),z=rd.z+(horizontal?0:j*1.15);
  box(stones,pick([0xe3ba76,0xedce91,0xe5bc84]),x,-.45,z,horizontal?1.12:4.16,1.36,horizontal?3.97:1.12);
  box(stones,0x9d7046,x,.239,z,horizontal?.075:3.8,.016,horizontal?3.76:.075)
 }
 for(let s of [-1,1])for(let d of [-1,1]){
  let x=rd.x+s*(horizontal?2.75:2),z=rd.z+d*(horizontal?1.94:2.75);
  tube(stones,leather,x,.24,z,.115,.11,3.25);
  tube(stones,gold,x,1.7,z,.123,.124,.18);put(stones,gemGeo,aqua,x,1.96,z,.117,.233,.117)
 }
}
const raft=group(scene,lift.x,liftLow,lift.z);
for(let i=-5;i<=5;i++)box(raft,i%2?0xb86a35:0xd59148,i*.6,-.13,0,.586,.26,5.7);
for(let x of [-2.9,2.9])box(raft,ink,x,-.36,0,.39,.4,5.71);
for(let z of [-2.55,2.55]){
 box(raft,bronze,0,-.33,z,6.55,.47,.34);
 for(let s of [-1,1]){box(raft,leather,2.92*s,.44,z,.22,1.3,.22);box(raft,gold,2.92*s,1.06,z,.29,.2,.29)}
}
ring(raft,0xffed98,0,.04,0,1.28,.038).rotation.x=-PI/2;
box(raft,aqua,0,.05,0,.74,.06,.74).rotation.y=PI/4;merge(raft);
for(let i=0;i<altars.length;i++){
 const {x,z}=altars[i],h=isles[i+1].h;
 tube(stones,deep,x,h+.08,z,1.57,1.39,.16,12);tube(stones,bronze,x,h+.17,z,1.29,1.29,.05,12);
 tube(stones,dark,x,h+.23,z,1.15,1.1,.1,12);
 const g=group(scene,x,h+1.42,z),mat=basic(0xffc045);
 const gem=put(g,gemGeo,mat,0,0,0,.36,.71,.36);
 ring(g,mat,0,0,0,.93);ring(g,mat,0,0,0,1,.015);
 seals.push({g,mat,gem});
}
// A tall open-work sun tower forms the skyline as well as the final objective.
const tower=group(stones,0,2.04,-36.4);
pillars.push({x:0,z:-36.4,r:2.37,y:2.04,h:15});
tube(tower,deep,0,1,0,3.4,2.65,2,10);tube(tower,limestone,0,6.6,0,2.38,1.41,10.8,10);
for(let y of [2,2.6,7,10.8,11.6,12.2])tube(tower,y===7?cloth:bronze,0,y,0,2.91-y*.07,2.86-y*.07,y===7?1.04:.33,10);
for(let j=0;j<10;j++){
 let s=sin(j*TAU/10),c=cos(j*TAU/10);
 link(tower,pale,[s*2.51,2,c*2.51],[s*1.61,10.8,c*1.61],.21,.135);
 column(tower,s*1.53,12.2,c*1.53,3,.17)
}
tube(tower,deep,0,15.5,0,2.67,.24,1.34,10);
tube(tower,gold,0,16.93,0,.33,0,2.15);
for(let s of [-1,1]){
 column(tower,s*4,0,0,7,.66);
 link(tower,limestone,[s*4,5.6,0],[s,9,0],.52);
 banner(stones,s*4,9,-36.4,s<0?PI:0)
}
merge(stones);
const lamp=put(scene,gemGeo,basic(0xff8448),0,15.65,-36.4,.74,1.5,.74);
const halo=ring(scene,basic(0xffbf55),0,15.68,-36.4,4.1,.018);
for(let j=0;j<12;j++){
 const a=j*PI/6;box(halo,halo.material,sin(a)*1.09,cos(a)*1.09,0,.02,.10,.03).rotation.z=-a
}
for(let j=0;j<8;j++){
 const bird=group(scene);
 for(let s of [-1,1])box(bird,0x33506b,s*.25,0,0,.54,.039,.13).rotation.z=s*.25;
 gulls.push(bird)
}
function environment(t,k,marks){
 sky.position.copy(camera.position);water.position.y=mix(low,high,k);water.material.uniforms.t.value=t;
 raft.position.y=mix(liftLow,liftHigh,k);halo.rotation.z=t*.055;lamp.rotation.y=t;
 lamp.material.color.setHex(marks===7?0x70fff6:0xff9550);
 seals.forEach(({g,mat,gem},i)=>{
  g.rotation.y=t*.98;gem.rotation.y=t*1.6;gem.position.y=.13*sin(t*2+i);
  mat.color.setHex(marks&(1<<i)?0x48fff0:0xffc345);
 });
 for(let f of flags)f.userData.links.forEach((p,i)=>p.rotation.y=.42*sin(t*3-i*1.15+f.position.x));
 gulls.forEach((b,i)=>{
  let a=t*.17+i*.35;b.position.set(sin(a)*18,9+i*.51+sin(a*3),-25+cos(a)*14);
  b.rotation.y=a;b.children.forEach((m,j)=>m.rotation.z=(j?1:-1)*(.14+.43*sin(t*5+i)))
 })
}
