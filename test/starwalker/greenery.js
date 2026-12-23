'use strict';
// The silhouettes share the same world coordinates and seed as the collision layer.
const greenery=(()=>{
 const {wrap,buffer,surface,quad}=inkwork;
 const place=(x,y,z,s=1,ang=0)=>{
  const ca=s*cos(ang),sa=s*sin(ang);
  return (v,u,h,d)=>v.push(x+u*ca+d*sa,y+h*s,z+d*ca-u*sa)
 };
 function granite(g,stones){
  if(!stones.length)return;
  const b=buffer();
  for(const [x,y,z,s,ice] of stones){
   const first=b.rgb.length;
   wrap(b,[[-.39,.68,.66,1045,55,364],[.04,.99,.91,995,28,393],[.35,.89,.83,899,51,361],[.57,.65,.58,842,98,304,.04, null,-.09],[.73,.42,.35,809,146,243,.04,null,-.15],[.8,0,0,797,178,190,.06,null,-.18]],2,5,place(x,y,z,s,x+z));
   if(ice)for(let j=first;j<b.rgb.length;j+=3){b.rgb[j]*=1.05;b.rgb[j+1]*=1.21;b.rgb[j+2]*=1.58}
  }
  surface(g,b,'meadow').castShadow=true
 }
 // All plants are rooted in the tile. Bark, boughs and caps stay put as the camera circles.
 function grove(g,items){
  if(!items.length)return;
  const wood=buffer(),leaf=buffer(),stone=buffer(),spruce=buffer();
  for(const [x,y,z,s,a,j] of items){
   const angle=x*.41+z*1.21,at=place(x,y,z,s,angle);
   const column=(out,rows,panels=3,steps=3,tf=at,light=1)=>wrap(out,rows.map(([h,r,v,l,u])=>[h,r,r,v,l,u]),panels,steps,tf,light);
   if(a===lanternWood||a===luma){
    const big=a===luma&&j%6===0,h=a===luma?(big?10.4:3.5):5.11,w=big?3.33:a===luma?1.66:2.34;
    column(stone,[[-.49,.68,676,607,651],[h*.52,.37,662,606,650],[h-.25,.42,643,610,648],[h,.78,620,583,679],[h+.04,w,612,462,799],[h+.28,w*.99,596,451,804],[h+.88,w*.69,522,528,738],[h+1.5,w*.25,465,600,682],[h+1.58,0,448,621,637]],3,4);
    continue
   }
   if(a===badland&&j%6||a===crags&&j%6){
    column(stone,[[-.26,.268,709,989,1086],[1.01,.321,567,989,1080],[2.09,.267,453,988,1081],[2.34,.176,423,995,1055],[2.57,0,389,1004,1043]]);
    for(const d of [-1,1]){
     const delta=d*.19;
     wrap(stone,[[.76+delta,.134,.14,619,941,963,0,null,d*.231],[1.13+delta,.193,.17,579,893,963,0,null,d*.49],[1.71+delta,.155,.166,516,873,929,0,null,d*.535],[1.91+delta,0,0,485,881,925,0,null,d*.551]],2,3,at)
    }
    continue
   }
   if(a===cinderRise||a===copper||a===badland||a===crags||a===glassVale&&j%3||a.i===4||a.i===2&&j%3===1){
    const fire=a===cinderRise,gem=a===glassVale||a.i===2;
    const height=fire?(j%3?4.86:9.2):a===copper?(j%6===0?8.6:3.12):a===badland||a===crags?5.87:gem?5.73:3.05;
    const w=fire?1.29:a===copper?.95:gem?.84:.965;
    const shape=gem?[[0,1,1176,900,1177],[.47,.9,961,976,1130],[.8,.67,846,983,1081],[1,0,772,1019,1029]]:
     fire?[[0,1,1189,101,342],[.28,.948,1081,97,316],[.42,1,1003,100,317],[.72,.93,907,101,327],[.78,.8,834,124,263],[.91,.78,795,132,285],[1,0,768,241,263]]:
     [[0,1,1199,489,747],[.22,.8,1147,504,707],[.36,.96,1092,493,711],[.49,.72,1026,518,716],[.57,1,964,508,726],[.63,.74,936,507,705],[.7,1,891,503,672],[.8,.663,858,518,668],[.9,.972,830,543,730],[1,0,771,555,607]];
    column(stone,shape.map(([h,r,...rest])=>[(h*1.08-.08)*height,r*w,...rest]));
    if(a===copper&&j%6===0)column(stone,[[8.12,.53,1093,965,1114],[8.94,.513,873,980,1082],[9.67,0,784,1022,1041]]);
    continue
   }
   const pine=a===auroraSteppe||a===frostShelf||![0,3,5,6,7].includes(a.i)&&![violetHills,orchard,moor,terraces,pasture,amber,umbra,blossomRise,loomVale,petalVale].includes(a);
   const bamboo=a===umbra;
   const height=bamboo?8.48:a===orchard?(j%4?5.5:7.63):a===pasture?5.48:a===moor?5.03:a===violetHills||a===loomVale||a===petalVale?6.56:5.85;
   const slender=a===pasture||a===amber&&j%6;
   const broad=slender?.59:bamboo?.88:1.11+.171*sin(angle);
   const limb=place(x,y,z,s,angle);
   column(wood,[[-.36,.39,1207,191,259],[.36,.271,1173,202,250],[1.39,.211,1128,193,230],[height*(bamboo?.93:.67),.126,1004,206,238]],2,4,limb);
   if(pine){
    // Each bough descends away from its branch. Snow catches the upper edges.
    const whorls=5,wedges=12;
    for(let t=0;t<whorls;t++){
     const h=.81+t*1.095,phi=t*.79+angle;
     const w=(1.87-.29*t)*(1+.08*sin(x+3*t));
     const top=t===4;
     const v=top?752:1110-t*65;
     for(let row=0;row<3;row++)for(let j=0;j<=wedges;j++){
      const theta=TAU*j/wedges,k=theta+phi,n=wood.v.length/3;
      const edge=.89+.13*cos(5*theta)+.075*sin(3*k);
      const drop=(edge-.89)*1.25+.06*cos(k+angle);
      const radius=row===0?.135:row===1?w*edge:top?.015:.22;
      const py=row===0?.18:row===1?.17-drop:top?1.412:1.637;
      at(wood.v,sin(k)*radius,h+py,cos(k)*radius);
      const a=theta*3,lum=(row===0?.46:row===1?.856:1.053)+.07*sin(k);
      wood.rgb.push(lum*.95,lum,lum*1.069);
      wood.uv.push(634+sin(a)*(top?(row===2?4:38):(row===1?96-10*t:42)),
       v+(row===0?41:row===1?8:top?-74:-95)+6*cos(k));
      if(j&&row)quad(wood,n-wedges-2,wedges+1)
     }
    }
    // Split the snow-tipped outline across fixed, bowed planes at different angles.
    for(let i=0;i<6;i++){
     const a=i*TAU/6,sa=sin(a),ca=cos(a),tip=i%2?.18:0;
     for(let j=0;j<=5;j++)for(let k=-1;k<=1;k++){
      const n=spruce.v.length/3,r=1-j*.164,d=r*(k===0?1.91:1.05),w=r*1.375;
      at(spruce.v,sa*d+ca*k*w,.514+j*1.226+tip+.11*k,ca*d-sa*k*w);
      spruce.uv.push(633+179*k,1209-j*117);
      const l=.857+.032*j+.073*sin(a+angle);
      spruce.rgb.push(l*.92,l,l*1.095);
      if(j&&k> -1)quad(spruce,n-4,3)
     }
    }
    continue
   }
   const kind=bamboo?3:a===petalVale?(j%6?2:1):a===loomVale?(j%6?1:2):a===blossomRise?(j%6?2:0):a===orchard||a===terraces&&j%4<2?2:a===moor||a===violetHills||a===pasture&&j%6||a===amber&&!slender?1:0;
   const u=[210,625,1036,215][kind],v=bamboo?370:0;
   if(!bamboo){
    for(const side of [-1,1]){
     const dy=height*.27,off=side*broad;
     wrap(wood,[[dy,.15,.141,1071,217,248],[dy+.66,.108,.114,1016,217,241,.21*off,null,.33*off],[height*.59,.061,.069,936,211,231,.41*off,null,1.48*off]],2,3,at)
    }
    const h=height*.67,w=broad*1.54;
    column(leaf,[[height*.398,.41*w,298,u-99,u+87],[h-.53,w,215,u-159,u+148],[h+.144,w*.975,151,u-145,u+144],[height*.85,w*.56,86,u-83,u+72],[height*.916,0,55,u-8,u+7]],3,4,at,.86);
   }
   if(!bamboo){
    // Smaller curved clusters beneath fine leaf sprays hide radial seams at the tips.
    for(let i=0;i<4;i++){
     const t=angle+i*1.57+.24*sin(i+x),r=(.84+.17*cos(i*2))*broad;
     const h=height*(.61+.1*sin(t*4.5))+.18*sin(i+z);
     const w=1.11*broad*(1+.1*cos(z+i*3)),v0=1.04+.11*sin(x+i);
     const where=place(x+s*sin(t)*r,y+s*h,z+s*cos(t)*r,s,t);
     wrap(leaf,[
      [-v0*.97,0,0,332,u-8,u+9],
      [-v0*.67,.69*w,.63*w,271,u-125,u+119],
      [-v0*.18,w,.88*w,206,u-183,u+177],
      [v0*.39,w*.91,.8*w,125,u-161,u+157,.03],
      [v0*.77,w*.611,w*.49,77,u-99,u+102,-.09],
      [v0,0,0,41,u-15,u+24,-.16,null,.09]
     ],2,4,where,.909+.069*sin(i+x))
    }
   }
   // Each spray curves around a branch and leans in at the top.
   const count=bamboo?7:10;
   for(let i=0;i<count;i++){
    const high=i>=(bamboo?4:6),theta=angle+(bamboo?i*2.4:high?i*1.57:i*1.047)+.21*sin(i+x),ca=cos(theta),sa=sin(theta);
    const w=(bamboo?1.36:high?1.23:1.21)*broad,r=(bamboo?high?.63:1.17:high?.8:1.465)*broad;
    const height0=height*(bamboo?.67+i*.047:high?.787:.579)+.28*sin(i*4.2+angle);
    for(let row=0;row<3;row++)for(let k=-1;k<=1;k++){
     const q=leaf.v.length/3,depth=r+(k===0?.62:.03)*broad-(row===2?.65:row===0?.19:0);
     const dy=(row-1)*(bamboo?.92:high?1.032:1.22)*(1-.23*Math.abs(k));
     leaf.v.push(x+s*(ca*k*w+sa*depth),y+s*(height0+dy+k*.26*sin(i)),z+s*(ca*depth-sa*k*w));
     leaf.uv.push(u+k*204,v+[372,181,bamboo?43:0][row]);
     const light=.767+.124*row+.061*sin(theta);
     leaf.rgb.push(light,light,light+.029);
     if(k> -1&&row)quad(leaf,q-4,3)
    }
   }
  }
  if(wood.idx.length)surface(g,wood,'starland').castShadow=true;
  if(spruce.idx.length)surface(g,spruce,'starland',true).castShadow=true;
  if(leaf.idx.length)surface(g,leaf,'wildwood',true).castShadow=true;
  if(stone.idx.length)surface(g,stone,'wildwood').castShadow=true
 }
 function chest(g){
  const b=buffer();
  wrap(b,[[.02,0,0,1036,452,783],[.02,.806,.558,1044,441,794],[.64,.812,.573,899,441,794],[.75,.84,.58,878,441,794],[.92,.799,.52,832,449,788],[1.11,.767,.32,790,468,766],[1.15,.724,0,785,477,757]],2,10,(v,x,y,z)=>v.push(Math.sign(x)*Math.pow(Math.abs(x),.55)*.91,y,Math.sign(z)*Math.pow(Math.abs(z),.54)*.77));
  surface(g,b,'meadow',false,'lockbox').castShadow=true
 }
 function booth(g,x,z,rot){
  const b=buffer(),pivot=group(g,x,0,z);pivot.rotation.y=rot+PI;
  // Recessed shelves behind the counter, stitched curved awning and corner posts.
  const panel=(rows,depth=1)=>{
   wrap(b,rows,2,20,(v,x,y,z)=>v.push(x,y,Math.sign(z)*Math.pow(Math.abs(z),.43)*depth))
  };
  panel([[0,1.73,.87,1103,853,1224],[1.11,1.73,.87,998,853,1224],[1.14,1.69,.4,982,853,1224],[1.4,1.69,.29,951,853,1224],[2.02,1.69,.29,901,853,1224],[2.7,1.69,.35,819,853,1224]],.82);
  panel([[2.62,1.79,.43,833,849,1227],[2.64,1.91,1.3,819,847,1227],[2.94,1.89,1.12,793,846,1225],[3.29,1.62,.62,752,884,1193],[3.57,.94,.21,720,945,1124],[3.76,0,0,710,1033,1043]]);
  for(const d of [-1,1]){
   const l=d<0?1199:851;
   wrap(b,[[0,.152,.148,1095,l,l+28],[2.88,.123,.131,812,l,l+28],[3.1,.17,.165,793,l,l+28],[3.45,.049,.05,783,l,l+28]],2,5,place(d*1.59,0,-.76))
  }
  surface(pivot,b,'meadow',false,'bookstall').castShadow=true
 }
 return {grove,granite,booth,chest}
})();
