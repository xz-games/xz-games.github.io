'use strict';
// Shared botanical study. Closed rosebud, curled open petals and gilded
// leaves are sampled from the same garden as the wildflowers on the plateau.
const petalArt=(()=>{
 const {buffer,wrap,quad,surface}=inkwork;
 function bulb(b,x,y,z,k=1){
  wrap(b,[[0,0,0,763,866,869],[.11,.17,.16,756,855,884],[.38,.275,.27,740,849,886],
   [.66,.23,.222,722,850,880],[.74,.24,.246,715,848,881],[.84,.09,.1,708,857,873],[.97,0,0,695,859,861]],
   2,9,(v,u,h,d)=>v.push(x+k*u,y+k*h,z+k*d),1.2)
 }
 function disc(b,x,y,z,r,open=1){
  const n=8;
  for(let j=0;j<12;j++){
   const a=j*2.4,co=cos(a),si=sin(a),k=(1-j*.043),c=j%3===0;
   for(let h=0;h<=6;h++)for(let i=0;i<=n;i++){
    const t=h/6,u=i*2/n-1,wide=Math.max(0,sin(t*2.92))**.54,edge=1-.16*u*u;
    const p=b.v.length/3,w=k*.44*u*wide,along=(.12+edge*t)*k*open;
    const up=.11+(1.2-open)*.31*t+.21*t*t+.07*u*u*wide+.035*sin(a*7+u*12)*t+(1-k)*t;
    b.v.push(x+r*(co*w+si*along),y+r*up,z+r*(co*along-si*w));
    const sample=t*edge;
    b.uv.push(c?782+83*sample+u*wide*7:744+u*44*wide,c?623-19*sample+u*25*wide:612-86*sample+4*u);
    const shade=.57+.73*t+.17*cos(a+u);
    b.rgb.push(shade,shade,shade);
    if(i&&h)quad(b,p-n-2,n+1)
   }
  }
  wrap(b,[[.03,0,0,625,734,775],[.19,.21,.21,618,728,779],[.31,.114,.114,601,738,767],[.333,0,0,595,752,755]],
    2,9,(v,u,h,d)=>v.push(x+r*u,y+r*h,z+r*d),1.58)
 }
 function leaf(b,x,y,z,a,s=1,height=1){
  const co=cos(a),si=sin(a);
  for(let i=0;i<=10;i++)for(let j=0;j<=4;j++){
   const t=i*.1,u=(j-2)*.5,p=b.v.length/3,w=Math.pow(sin(t*PI),.78),d=w*u*.27;
   const h=s*(height*t+.21*w-.095*w*Math.abs(u));
   b.v.push(x+s*(co*d+si*t),y+h,z+s*(co*t-si*d));
   b.uv.push(738-112*t+28*u*w,942-72*t-26*w+21*u*w);
   const k=1.05-.19*Math.abs(u)+.14*t;
   b.rgb.push(k,k,k);if(i&&j)quad(b,p-6,5)
  }
 }
 function flower(g,r,stem=false,key=''){
  const b=buffer(),h=stem?r*.81:0;
  if(stem){
   wrap(b,[[-.13,.17,.17,976,738,764],[h*.32,.12,.12,905,738,767],[h*.75,.115,.115,773,726,741],[h+.18*r,.2,.2,675,740,766]],3,5);
   for(let j=0;j<7;j++)leaf(b,0,0,0,j*2.4,r*.84,.4+.16*(j%3))
  }
  disc(b,0,h,0,r);return surface(g,b,'hearth',false,'lotus'+r+stem+key)
 }
 function stand(g,b,x,z){
  for(let i=0;i<7;i++)leaf(b,x,0,z,i*2.4,.72+(i%2)*.56);
  wrap(b,[[-.07,.32,.32,983,172,379],[.12,.43,.43,957,161,383],[.27,.26,.26,866,202,346],
   [1.01,.21,.21,739,217,329],[1.42,.29,.29,682,226,329],[1.55,.24,.24,629,239,313]],
    3,7,(v,u,h,d)=>v.push(x+u,h,z+d));
  bulb(b,x,1.49,z,1.1)
 }
 function cage(g){
  const b=buffer();
  for(let i=0;i<8;i++){
   const a=i*PI/4;
   wrap(b,[[-.12,.16,.14,979,735,770],[.71,.124,.121,867,737,758],[1.3,.18,.15,755,725,739],[1.9,.12,.12,707,730,743],[2.24,0,0,677,753,757]],2,6,(v,u,h,d)=>{
    const r=1.41+d-.107*h*h,angle=a+.26*sin(h*1.61);
    v.push(sin(angle)*r+cos(angle)*u,h,cos(angle)*r-sin(angle)*u)
   });
   const x=sin(a)*1.42,z=cos(a)*1.42;
   leaf(b,x,.36,z,a+.83,.75,1.55);leaf(b,x,1.17,z,a-2.1,.55,1.48);
   bulb(b,sin(a)*.99,1.79,cos(a)*.99,.54)
  }
  const vines=surface(g,b,'hearth');vines.material=vines.material.clone();vines.material.color.setHex(0xe1a4ff)
 }
 function falling(g){
  const b=buffer();
  wrap(b,[[-.9,0,0,962,1248,1250],[-.28,.47,.47,812,1199,1304],[0,.62,.62,736,1160,1340],
    [.42,.48,.48,666,1198,1302],[.68,0,0,516,1247,1250]],4,6);
  const o=surface(g,b,'hearth');o.material=o.material.clone();o.material.color.multiplyScalar(1.76);
  const flame=buffer();
  for(let j=0;j<5;j++){
   const a=j*2.4;
   wrap(flame,[[0,.27,.3,317,695,829],[.26,.24,.2,277,716,809],[.6,.17,.12,233,732,776],[.83,.07,.06,189,752,792],[1,0,0,152,771,775]],
   2,6,(v,x,h,z)=>{const r=.43+.36*sin(h*5+j);v.push(x+r*sin(a),.23+h*(5-j*.64),z+r*cos(a))})
  }
  const fire=surface(g,flame,'hearth');fire.material=fire.material.clone();fire.material.color.multiplyScalar(2)
 }
 return {bulb,disc,leaf,stand,cage,flower,falling}
})();
