'use strict';
// Cut the blue and gold standard out of the same illustration used on the palace.
// The top row is sewn to the crossbar, the hem moves freely. Only the blue dye changes.
const brocade=(()=>{
 const dyes=[0xf63c13,0x26c9f2,0xae64fe,0x14c784,0xffb42b,0x165396];
 const mats=new Map(),time={value:0};
 function threadMaterial(n){
  if(!mats.has(n)){
   const m=inkwork.paint('highcourt').clone();
   m.onBeforeCompile=s=>{
    s.uniforms.windClock=time;
    s.uniforms.dye={value:new T.Color(dyes[n])};
    s.vertexShader='uniform float windClock;attribute vec2 fold;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     vec3 transformed=position;
     float flutter=fold.x*sin(fold.y+windClock*2.32+fold.x*7.3);
     transformed.x+=flutter*.16+fold.x*.085*sin(windClock*3.41+fold.y*1.73);
     transformed.y+=flutter*.044;
    `);
    s.fragmentShader='uniform vec3 dye;\n'+s.fragmentShader.replace('#include <map_fragment>',`
     #include <map_fragment>
     float blueInk=smoothstep(.012,.063,diffuseColor.b-diffuseColor.r);
     vec3 colour=mix(diffuseColor.rgb,dye*(.33+diffuseColor.b*3.7),blueInk);
     diffuseColor.rgb=colour;
    `)
   };
   m.customProgramCacheKey=()=> 'star-silk';
   mats.set(n,m)
  }
  return mats.get(n)
 }
 function pair(g,span,top,width,height,n,offset=0){
  const b=inkwork.buffer(),fold=[];
  for(const side of [-1,1])for(let j=0;j<=10;j++)for(let i=0;i<=6;i++){
   const t=j/10,u=i/6,f=u-.5,idx=b.v.length/3,shade=.9+.18*cos(u*PI*3+t)+.06*t;
   const sag=t*(1-.21*Math.abs(f*2)**1.4);
   const x=.12*sin(u*PI*3+t)*(.24+t)+t*t*.19;
   b.v.push(x,top-height*sag,side*(span+(u-.035)*width));
   b.uv.push(836+u*38,864+sag*138);
   b.rgb.push(shade,shade,shade);fold.push(t,t*1.8+u*4+side*.53+offset);
   if(i&&j)inkwork.quad(b,idx-8,7)
  }
  const m=inkwork.surface(g,b,'highcourt');
  m.geometry.setAttribute('fold',new T.Float32BufferAttribute(fold,2));m.material=threadMaterial(n);
  // Draw rods as a single static cluster. The attachment shares its local origin with the silk.
  const rods=group(g);
  for(const side of [-1,1]){
   const end=side*(span+width*1.03);
   link(rods,gold,[0,top,side*span],[0,top,end],.069,.066);
   stone(rods,gold,0,top,end,.135)
  }
  merge(rods);return m
 }
 return {pair,threadMaterial,update:t=>{time.value=t}}
})();
