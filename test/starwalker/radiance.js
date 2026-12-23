'use strict';
// Tileable paint field. Its random stream is independent of world generation.
function pigment(){
 let r=348987;
 const rng=()=>((r=Math.imul(r,1664525)+1013904223>>>0)/4294967296);
 const size=256,bytes=new Uint8Array(size*size*4);
 for(let i=0;i<bytes.length;i+=4){
  bytes[i]=rng()*255;bytes[i+1]=rng()*255;bytes[i+2]=rng()*255;bytes[i+3]=255
 }
 const map=new T.DataTexture(bytes,size,size);
 map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;
 map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
 return map
}
const grainMap=pigment();
const landPaint=new T.MeshLambertMaterial({vertexColors:true});
const breeze={value:0};
landPaint.onBeforeCompile=s=>{
 s.uniforms.stipples={value:grainMap};s.uniforms.tiles={value:atlas()};s.uniforms.hour=breeze;
 s.vertexShader='attribute float road;varying vec3 field;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfield=vec3(position.xz,road);');
 s.fragmentShader='uniform sampler2D stipples,tiles;uniform float hour;varying vec3 field;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
 vec2 p=field.xy;
 vec3 coarse=texture2D(stipples,p*.0025).rgb-.5;
 vec3 fine=texture2D(stipples,p*.026).rgb-.5;
 float clouds=texture2D(stipples,p*.00021+hour*vec2(.00039,.0001)).r;
 float roadMask=smoothstep(.28,.75,field.z+coarse.x*.26+fine.y*.08);
 // Mirror the interior of each painted swatch to avoid hard tile boundaries.
 vec2 a=p+coarse.yz*.14+fine.xy*.011;
 vec2 grass=.009+.232*abs(fract((a+vec2(a.y,-a.x)*.3)*.219)*2.-1.);
 vec2 lane=.009+.232*abs(fract(a*.176)*2.-1.);
 vec3 blades=texture2D(tiles,grass).rgb;
 vec3 stones=texture2D(tiles,lane+vec2(.25,0.)).rgb;
 float fade=1.-smoothstep(23.,85.,length(cameraPosition.xz-p));
 vec3 tint=vec3(.94,1.,.97)+coarse.y*vec3(.25,.15,.04)+fine.x*.14;
 tint*=mix(vec3(1.),vec3(.77,.82,.79)+blades*vec3(.67,.51,1.12),fade);
 tint=mix(tint,vec3(.61,.65,.72)+stones*vec3(.8,.85,.86),roadMask*mix(.41,.95,fade));
 tint*=mix(vec3(.67,.77,.9),vec3(1.09,1.05,1.),smoothstep(.15,.68,clouds));
 diffuseColor.rgb*=tint*(1.+fine.z*.086);
 `)
};
// Two craggy overlapping ridge lines. Lit faces and irregular snow line share the same vertices.
function peaksBeyond(g,layer){
 const v=[],rgb=[],n=520,R=layer?494:587;
 const pt=(i,j)=>{
  const a=TAU*i/n,b=a+layer*2;
  let h=70+23*sin(9*b)+14*cos(18*b)+14*sin(27*b)+7*sin(72*b)+3*cos(171*b);
  if(layer)h=h*.72-11;else h+=9;
  const k=[0,.6,.85+.068*sin(89*b),1][j],r=R-(1-k)*(65+21*cos(b*39));
  return [r*sin(a),mix(-55,h,k),r*cos(a)]
 };
 for(let i=0;i<n;i++)for(let j=0;j<3;j++){
  let a=pt(i,j),b=pt(i+1,j),c=pt(i,j+1),d=pt(i+1,j+1);
  for(const tri of [[a,b,c],[b,d,c]]){
   const shade=clamp(.51+(c[1]-d[1])*.03+.3*cos(TAU*i/n*6),0,1);
   const col=new T.Color(layer?0x5b6b9a:0xa290b6).lerp(new T.Color(layer?0x92b6c8:0xffcfae),shade*.74);
   if(j===2&&!layer)col.setHex(0xd3cdee).lerp(new T.Color(0xfff4df),shade);
   for(let p of tri){
    const t=col.clone().lerp(new T.Color(0xffdabc),.68*clamp(1-p[1]/83,0,1));
    v.push(...p);rgb.push(t.r,t.g,t.b)
   }
  }
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false});
 const mesh=new T.Mesh(geo,mat);g.add(mesh);return mesh
}
const paintedSky=`
 uniform sampler2D grain;
 uniform float grove,sunset,night,hour;
 varying vec3 dir;
 float noiseAt(vec2 uv){return texture2D(grain,uv).x;}
 void main(){
 vec3 n=normalize(dir);float h=clamp(n.y,0.,1.);
 vec3 c=mix(vec3(1.,.85,.7),vec3(.23,.73,.87),smoothstep(-.04,.32,h));
 c=mix(c,vec3(.1,.23,.59),smoothstep(.16,.68,h));
 vec3 sunDir=normalize(vec3(.53,.235,-1.));
 float d=length(n-sunDir);
 c+=vec3(.47,.24,.08)*exp(-4.*d);
 c=mix(c,vec3(1.,.984,.81),1.-smoothstep(.030,.032,d));
 c+=.18*exp(-86.*abs(d-.057));
 // A striped satellite and an inclined double orbit, partially hidden behind the clouds.
 vec3 axis=normalize(vec3(.282,.271,-1.));
 vec3 right=normalize(cross(axis,vec3(0.,1.,0.)));
 vec2 q=vec2(dot(n,right),dot(n,cross(right,axis)))*7.7;
 float r=length(q);
 if(dot(axis,n)>.93){
  float z=sqrt(max(0.,1.-r*r));
  float lit=max(0.,dot(vec3(q,z),vec3(.93,.26,-.25)));
  vec2 v=mat2(.93,-.367,.367,.93)*q;
  float lines=noiseAt(vec2(.6+v.x*.008,.1+v.y*.052+z*.018));
  vec3 moon=mix(vec3(.35,.59,.81),vec3(1.,.93,.72),pow(lit,.63));
  moon+=.09*lines+.22*pow(1.-z,4.);
  c=mix(c,moon,(1.-smoothstep(.985,1.,r))*.89);
  float orbit=length(v*vec2(.63,3.5));
  float arcs=1.-smoothstep(.006,.024,abs(orbit-1.));
  arcs+=.5*(1.-smoothstep(.002,.014,abs(orbit-1.09)));
  if(r>1.||v.y<0.)c=mix(c,vec3(1.,.97,.79),arcs*.88);
 }
 if(sunset>.001){
  float a=length(n-normalize(vec3(-.29,.17,1.)));
  vec3 sky=mix(vec3(1.,.67,.39),vec3(.19,.505,.675),smoothstep(.0,.49,h));
  sky=mix(sky,vec3(1.,.86,.51),.77*exp(-3.8*a));
  sky=mix(sky,vec3(1.,.98,.80),1.-smoothstep(.072,.075,a));
  c=mix(c,sky,sunset);
 }
 if(night>.001){
  float t=hour*.13;
  float u=n.x*1.25+n.z*.31;
  vec3 ice=mix(vec3(.22,.36,.56),vec3(.016,.038,.154),smoothstep(.0,.38,h));
  for(int j=0;j<2;j++){
   float k=float(j);
   float f=u+.37*k;
   float y=h-.122-.08*k-.078*sin(f*6.+t)-.033*sin(f*18.-t*.83);
   float amount=smoothstep(-.012,.025,y)*(1.-smoothstep(.025,.3,y));
   float wav=.64+.26*sin(f*95.+sin(f*34.+t)*3.)+.10*sin(f*215.+t);
   ice+=mix(vec3(.02,.69,.51),vec3(.39,.15,.78),clamp(y*5.+k*.37,.0,1.))*amount*wav*(.9-.4*k);
  }
  ice+=vec3(.07,.08,.14)*exp(-9.*d);
  ice=mix(ice,vec3(.94,.97,1.),1.-smoothstep(.036,.038,d));
  c=mix(c,ice,night);
 }
 if(grove>.001){
  vec3 purple=mix(vec3(.42,.36,.65),vec3(.037,.085,.22),smoothstep(.0,.54,h));
  float orb=length(n-normalize(vec3(-1.,.227,.31)));
  purple+=vec3(.26,.86,.77)*exp(-6.*orb);
  purple=mix(purple,vec3(.84,1.,.93),1.-smoothstep(.043,.046,orb));
  c=mix(c,purple,grove);
 }

 vec2 uv=n.xz/(.29+h)*vec2(.015,.027)+vec2(hour*.00026,.0);
 float a=noiseAt(uv)+.47*noiseAt(uv*2.4)+.21*noiseAt(uv*5.6)+.08*noiseAt(uv*13.);
 float bank=smoothstep(.89,1.01,a)*smoothstep(.035,.105,h)*(1.-smoothstep(.34,.82,h));
 vec3 shade=mix(vec3(.77,.74,.83),vec3(1.,.969,.867),smoothstep(.96,1.22,a));
 shade=mix(shade,vec3(.98,.68,.6),.67*sunset);
 shade=mix(shade,vec3(.41,.54,.85),grove*.85);
 shade=mix(shade,vec3(.16,.25,.51),night);
 c=mix(c,shade,bank*(.87-.5*night));
 c+=vec3(.26,.16,.051)*exp(-11.*d)*(1.-night)*(1.-grove);
 gl_FragColor=vec4(c,1.);}`;

// Cache a local light-space projection. Moving play actors have their own contact shadows.
renderer.shadowMap.enabled=true;
renderer.shadowMap.type=T.PCFSoftShadowMap;
sun.castShadow=true;scene.add(sun.target);
const shadeCam=sun.shadow.camera;
Object.assign(shadeCam,{near:1,far:187,left:-48,right:48,bottom:-48,top:48});
shadeCam.updateProjectionMatrix();sun.shadow.mapSize.set(1536,1536);
sun.shadow.bias=-.00025;sun.shadow.normalBias=.085;
sun.shadow.autoUpdate=false;
let shadeX=Infinity,shadeZ=Infinity,shadeY=Infinity;
function daylight(p,t){
 breeze.value=t;
 if(Math.abs(shadeX-p.x)>7||Math.abs(shadeZ-p.z)>7||Math.abs(shadeY-p.y)>9){
  shadeX=Math.round(p.x);shadeY=Math.round(p.y);shadeZ=Math.round(p.z);
  sun.target.position.set(shadeX,shadeY,shadeZ);
  sun.position.set(shadeX+49,shadeY+68,shadeZ-53);
  sun.shadow.needsUpdate=true
 }
}
// Small leaf sprays on the actual canopy, batched by terrain tile.
function leavesTexture(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=192;
 const c=canvas.getContext('2d');
 for(let j=0;j<230;j++){
  let a=j*2.399963,r=79*Math.sqrt((j*317%341)/341),x=96+r*cos(a),y=96+r*sin(a);
  c.save();c.translate(x,y);c.rotate(a+.8*sin(j*21.31));
  const v=185+Math.round(70*((j*151)%31)/30);c.fillStyle='rgb('+[v,v,v]+')';
  c.beginPath();c.moveTo(-12,0);c.quadraticCurveTo(0,-9,13,0);c.quadraticCurveTo(1,10,-12,0);c.fill();
  c.restore()
 }
 return new T.CanvasTexture(canvas)
}
const leafSpray=new T.MeshLambertMaterial({vertexColors:true,map:leavesTexture(),side:T.DoubleSide,alphaTest:.45});
leafSpray.onBeforeCompile=s=>{
 s.uniforms.hour=breeze;
 s.vertexShader='uniform float hour;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
 transformed.x+=.078*sin(hour*1.78+position.x*.77+position.z*.32)*uv.y;
 transformed.y+=.042*sin(hour*2.72+position.z*1.51+position.x)*uv.x;`)
};
function leafBatch(g,trees){
 if(!trees.length)return;
 const pos=[],norm=[],rgb=[],uv=[],index=[],springTint=new T.Color(0xffec63);
 for(let [x,y,z,s,c] of trees){
  const color=new T.Color(c),rotation=x*.31+z*.63;
  for(let i=0;i<65;i++){
   const a=i*2.39996+rotation,v=(i+.5)/32.5-1,r=Math.sqrt(1-v*v);
   const u=cos(a),w=sin(a),size=1.03+.21*sin(38.3*i+x),l=i%3;
   const dx=[0,1.13,-1][l],dy=[3.57,3.24,4.23][l],dz=[0,.64,-.39][l];
   const reach=([1.72,1.12,1.23][l]+.14*cos(i*1.6))*r;
   const xx=x+s*(dx+u*reach),yy=y+s*(dy+v*(l?1:1.25)),zz=z+s*(dz+w*reach);
   const t=color.clone().lerp(springTint,Math.max(0,(v+.4)* .14+.03*sin(23*i))).multiplyScalar(1.04+.24*v+.1*sin(74*i));
   const base=pos.length/3;
   for(const [b,d] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
    pos.push(xx+s*size*(w*b-u*v*d),yy+s*size*r*d,zz+s*size*(-u*b-w*v*d));
    norm.push(u*r,v,w*r);rgb.push(t.r,t.g,t.b);uv.push((b+1)/2,(d+1)/2)
   }
   index.push(base,base+1,base+2,base,base+2,base+3)
  }
 }
 const geo=new T.BufferGeometry();
 for(const [name,arr] of [['position',pos],['color',rgb],['normal',norm],['uv',uv]])geo.setAttribute(name,new T.Float32BufferAttribute(arr,name==='uv'?2:3));
 geo.setIndex(index);g.add(new T.Mesh(geo,leafSpray))
}

function swayMeadow(mat){
 mat.onBeforeCompile=s=>{
  s.uniforms.hour=breeze;
  s.vertexShader='uniform float hour;attribute float tip;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float closeness=1.-smoothstep(21.,32.,distance(position.xz,cameraPosition.xz));
    transformed.y-=(1.-closeness)*tip*.97;
    transformed.x+=tip*.073*sin(2.45*hour+position.z*.76+position.x*.95);
    transformed.z+=tip*.033*sin(hour*2.+position.x*.9+position.z*.36);`)
 }
}
// Each school is drawn once to an alpha texture. Casting reuses its meshes and buffers.
function litInk(draw){
 const c=document.createElement('canvas');c.width=c.height=384;
 const ctx=c.getContext('2d');ctx.translate(192,192);draw(ctx);
 return new T.CanvasTexture(c)
}
const sparkInk=litInk(c=>{
 const a=c.createRadialGradient(0,0,0,0,0,191);
 for(const [stop,white] of [[0,1],[.08,.88],[.27,.35],[.56,.12],[1,0]])a.addColorStop(stop,'rgba(255,255,255,'+white+')');
 c.fillStyle=a;c.fillRect(-192,-192,384,384)
});
function attachShimmer(gem){
 const m=new T.SpriteMaterial({map:sparkInk,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.77});
 m.color=gem.material.color;
 const glow=new T.Sprite(m);gem.add(glow);
 glow.scale.set(9,5.12,8.38)
}
const spellWheels=[3,6,4,5].map((count,i)=>litInk(c=>{
 c.strokeStyle=c.fillStyle='#ffffff';c.shadowColor='#ffffff';c.shadowBlur=6;
 function curve(r,w,lo=0,hi=TAU){
  c.lineWidth=w;c.beginPath();c.arc(0,0,r,lo,hi);c.stroke()
 }
 function mark(x,y,a,b){
  c.beginPath();c.moveTo(x-a,y);c.lineTo(x,y+b);c.lineTo(x+a,y);c.lineTo(x,y-b);c.closePath();c.fill()
 }
 curve(135,2);curve(101,2);curve(95,3);
 const da=TAU/count;
 for(let j=0;j<count;j++){
  c.rotate(da);curve(156,4,.096,da-.096);mark(161,0,23,8);
  for(let k=0;k<6;k++){
   c.rotate(da/6);mark(118,0,5+6*(k%2),3)
  }
  c.lineWidth=4;c.beginPath();c.moveTo(31,0);
  if(i===0)c.bezierCurveTo(40,-57,114,42,84,-56);
  if(i===1){
   c.lineTo(91,0);c.moveTo(51,27);c.lineTo(73,0);c.lineTo(51,-27)
  }
  if(i===2){c.lineTo(58,-32);c.lineTo(54,-4);c.lineTo(86,-39)}
  if(i===3){c.quadraticCurveTo(82,-43,91,0);c.quadraticCurveTo(69,33,31,0)}
  c.stroke()
 }
}));
const runePlate=new T.PlaneGeometry(1,1);
const glyphs=spellWheels.map((map,i)=>{
 const ink=new T.Color([0xff5e15,0x37eeff,0xc079ff,0x4bff8a][i]);
 const wheel=group(scene);
 for(const k of [0,1]){
  const m=new T.MeshBasicMaterial({map,color:k?0xfff7cb:ink,transparent:true,depthWrite:false,side:T.DoubleSide,blending:k?T.AdditiveBlending:T.NormalBlending});
  const sigil=new T.Mesh(runePlate,m);sigil.position.z=.012*k;wheel.add(sigil)
 }
 wheel.visible=false;wheel.userData.fired=-100;return wheel
});
// Upload the four seals and their shared shader while the title is up.
// Render the two material variants off screen to warm up the driver as well.
let prepFrame=0;
function prepareSeals(){
 if(prepFrame>=spellWheels.length)return;
 renderer.initTexture(spellWheels[prepFrame]);
 if(prepFrame===0){
  const g=glyphs[0];g.visible=true;g.position.set(0,-4000,0);
  for(const mesh of g.children)mesh.frustumCulled=false
 }else if(prepFrame===1){
  for(const mesh of glyphs[0].children)mesh.frustumCulled=true
 }
 prepFrame++
}
function igniteGlyph(p,angle,i){
 const g=glyphs[i];g.userData.fired=clock;g.rotation.y=-angle;
 // 第一人称里法阵摆在眼前会糊满屏，往后推远并缩小
 const d=fpView?4.6:1.78;
 g.userData.k=fpView?.34:1;
 g.position.set(p.x+sin(angle)*d,p.y+(fpView?1.2:1.45),p.z-cos(angle)*d)
}
function magicAir(p,t){
 for(const g of glyphs){
  const u=(t-g.userData.fired)/.53;
  g.visible=u>=0&&u<1&&mode==='play';
  if(!g.visible)continue;
  const size=((1-(1-Math.min(1,u*4.6))**3)*3.75+.44*u)*(g.userData.k||1);
  for(let k=0;k<2;k++){
   const plate=g.children[k];
   plate.scale.setScalar(size*(k?.74:1));
   plate.rotation.z=k?-.74*u:.84*u;
   plate.material.opacity=(k?.81:1)*Math.min(1,1.83*(1-u))
  }
 }
 const pos=stardust.geometry.attributes.position;
 for(let i=0;i<pos.count;i++){
  const x=(i*13.395+t*.5-p.x+3000)%30-15,z=(i*5.835+t*.26-p.z+3000)%30-15;
  const y=(i*3.29+.81*sin(i+t*.65)-p.y+3000)%12-4;
  pos.setXYZ(i,x,y,z)
 }
 pos.needsUpdate=true;stardust.position.set(p.x,p.y,p.z)
}
const stardust=(()=>{
 const pos=new T.BufferGeometry();pos.setAttribute('position',new T.BufferAttribute(new Float32Array(192*3),3).setUsage(T.DynamicDrawUsage));
 const dust=new T.Points(pos,new T.PointsMaterial({size:.145,map:sparkInk,color:0xffe68b,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
 dust.frustumCulled=false;scene.add(dust);return dust
})();
