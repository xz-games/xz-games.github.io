'use strict';
// All sizes are in metres. Art rows describe a silhouette at a given height.
// Each row has a horizontal radius, depth, source image Y, left & right U,
// optional Z offset and back-view paint. The art stays in object space.
const inkwork=(()=>{
 const loadMap=name=>{
  const map=new T.TextureLoader().load(window.starInk[name]||CARD_ART['foe-'+name]);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=name==="wildwood"||name==="meadow"?1:2;return map
 };
 const maps={companions:loadMap("companions"),hearth:loadMap("hearth"),wildwood:loadMap("wildwood"),guild:loadMap("guild"),meadow:loadMap('meadow'),traveller:loadMap('traveller'),highcourt:loadMap('highcourt'),starland:illustration};
 const sizes={companions:[1536,1024],hearth:[1536,1024],wildwood:1254,guild:1254,meadow:1254,traveller:1254,highcourt:1254,starland:1254};
 for(const [k,width] of Object.entries({eye:531,lord:512,spirit:476,beetle:709})){
  maps[k]=loadMap(k);sizes[k]=[width,520]
 }
 const materials=new Map(),patterns=new Map();
 function paint(name,cut=false){
  const key=name+cut;
  if(!materials.has(key))materials.set(key,new T.MeshBasicMaterial({map:maps[name],vertexColors:true,side:T.DoubleSide,alphaTest:cut?.35:0}));
  return materials.get(key)
 }
 function buffer(){return {v:[],uv:[],rgb:[],idx:[]}}
 function surface(g,b,name='traveller',cut=false,key=null){
  let geo=key&&patterns.get(key);
  if(!geo){
   geo=new T.BufferGeometry();
   const wh=sizes[name],m=1/(wh[0]||wh),n=1/(wh[1]||wh);
   for(let j=0;j<b.uv.length;j+=2){b.uv[j]*=m;b.uv[j+1]=1-b.uv[j+1]*n}
   for(const [attr,arr] of [['position',b.v],['uv',b.uv],['color',b.rgb]])geo.setAttribute(attr,new T.Float32BufferAttribute(arr,attr==='uv'?2:3));
   geo.setIndex(b.idx);
   // Tile foliage and grass have baked paint, vertex tints and an unlit
   // material. They never enter the normal-dependent character merge pass.
   if(key||!g.userData.terrainInk)geo.computeVertexNormals();
   if(key)patterns.set(key,geo)
  }
  const o=new T.Mesh(geo,paint(name,cut));g.add(o);return o
 }
 function quad(b,i,n){b.idx.push(i,i+1,i+n,i+1,i+n+1,i+n)}
 function wrap(b,rows,panels=2,steps=12,transform=null,shade=1){
  for(let side=0;side<panels;side++){
   const center=TAU*side/panels;
   for(let j=0;j<rows.length;j++){
    const [y,w,d,v,left,right,z=0,reverse,shift=0]=rows[j];
    let [l,r,t]=side%2&&reverse?reverse:[left,right,v];
    for(let i=0;i<=steps;i++){
     const f=i/steps-.5,a=center+TAU*f/panels;
     const x=w*sin(a)+shift,depth=z-d*cos(a);
     const q=b.v.length/3;
     if(transform)transform(b.v,x,y,depth);else b.v.push(x,y,depth);
     b.uv.push(mix(r,l,.5+.97*mix(f,.5*sin(TAU*f/panels)/sin(PI/panels),panels===2?.66:.23)),t);
     const light=shade*(.83+.17*cos(a*2)+.06*sin(a));
     b.rgb.push(light,light,light+.023);
     if(j&&i)quad(b,q-steps-2,steps+1)
    }
   }
  }
  return b
 }
 function part(g,rows,key=null,orientation=0,steps=12){
  const m=surface(g,wrap(buffer(),rows,2,steps),'traveller',false,key);
  m.rotation.y=orientation;return m
 }
 function traveller(){
  const g=group(scene),body=group(g),head=group(body,0,1.64,0);
  const arms=[],legs=[],knees=[],ribbons=[];
  // Real front, back and profile. The portrait ends at the hairline for a separate hat brim.
  const face=buffer();
  const features=[
   [-.035,.086,.092,288,178,259,566,688,1009,1091],
   [.044,.112,.131,273,167,267,551,700,993,1111],
   [.105,.146,.159,251,154,281,544,721,975,1126],
   [.148,.162,.17,228,151,292,532,729,970,1129],
   [.195,.169,.173,204,144,298,547,739,963,1134],
   [.251,.181,.184,182,124,309,552,751,958,1142],
   [.298,.174,.172,160,127,315,555,750,965,1135],
   [.36,.12,.11,148,151,280,586,728,970,1122]
  ];
  for(let side=0;side<4;side++){
   const n=10;
   for(let j=0;j<features.length;j++){
    const [y,w,d,v,l,r,sl,sr,bl,br]=features[j];
    for(let i=0;i<=n;i++){
     const f=i/n,a=side*PI/2+(f-.5)*PI/2,q=face.v.length/3;
     const sn=sin(a),cs=cos(a),tip=Math.max(0,1-Math.abs(y-.148)/.05)*Math.max(0,1-Math.abs(sn)*6)*Math.max(cs,0);
     face.v.push(sn*w,y,-cs*d-.021*tip);
     const u=side===0?mix(r,l,f):side===2?mix(bl,br,f):mix(sl+.39*(sr-sl),sr-.17*(sr-sl),side===1?f:1-f);
     face.uv.push(u,side===2?Math.max(v,233):v);
     let light=1.10-.28*sn*sn;face.rgb.push(light,light,light);
     if(j&&i)quad(face,q-n-2,n+1)
    }
   }
  }
  surface(head,face);
  part(head,[
   [.277,0,0,192,68,68,0,[933,933,210]],[.28,.535,.495,206,34,391,0,[871,1224,213]],
   [.294,.572,.53,196,27,396,0,[865,1231,202]],[.318,.564,.526,181,45,372,0,[875,1222,194]],
   [.426,.318,.305,112,116,299,0,[939,1161,123]],[.445,.304,.296,106,118,290,0,[953,1148,114]],
   [.48,.274,.27,92,137,289,0,[961,1135,97]],[.59,.131,.13,55,189,238,0,[1029,1074,56]],
   [.635,.057,.06,37,201,226,0,[1043,1057,38]],[.673,.049,.048,27,206,221,0,[1045,1059,29]],
   [.709,0,0,20,213,213,0,[1052,1052,20]]
  ],'cap',0,20);
  // Draped coat, lined collar, embossed belt. Torso and knees overlap while striding.
  part(body,[
   [.627,.344,.225,716,96,344,.025,[510,740,713]],[.701,.328,.219,679,113,327,.018,[512,738,683]],
   [1.014,.233,.172,583,144,286,0,[546,712,577]],[1.055,.248,.178,570,148,285,0,[542,712,567]],
   [1.134,.242,.17,544,150,285,0,[549,710,547]],[1.35,.269,.211,455,139,296,0,[539,719,453]],
   [1.456,.30,.205,415,126,308,0,[527,730,421]],[1.519,.246,.19,390,136,290,0,[550,706,394]],
   [1.584,.233,.195,369,160,270,0,[566,691,367]],[1.65,.166,.154,346,169,263,0,[575,681,346]],
   [1.65,0,0,349,211,211]
  ],'coat');
  for(const sign of [-1,1]){
   const l=group(body,sign*.126,.859,0),knee=group(l,0,-.422,0);
   legs.push(l);knees.push(knee);
   part(l,[[.03,.114,.114,819,173,264],[-.17,.124,.12,891,177,260],[-.36,.108,.113,957,176,261],[-.45,.089,.085,997,186,243]],'trouser',PI/2,8);
   part(knee,[
    [.061,.092,.092,955,184,260],[0,.109,.106,994,192,247],
    [-.039,.135,.119,1018,187,265],[-.099,.127,.105,1060,186,269],
    [-.24,.098,.089,1131,192,261],[-.31,.129,.098,1166,172,263,0,null,.026],
    [-.355,.198,.107,1190,136,264,0,null,.084],[-.405,.208,.114,1214,117,265,0,null,.09],
    [-.433,.199,.103,1220,120,250,0,null,.09],[-.435,0,0,1217,192,192]
   ],'boot',PI/2,9);
   const arm=group(body,sign*.308,1.377,0);arms.push(arm);
   part(arm,[
    [.119,0,0,360,1046,1046],[.087,.103,.119,387,1011,1086],
    [-.059,.145,.153,453,970,1105],[-.083,.14,.14,464,981,1111],
    [-.108,.097,.102,501,1002,1078],[-.25,.108,.102,575,996,1066,-.018],
    [-.31,.093,.086,602,1007,1060,-.032],[-.354,.084,.09,630,1008,1060,-.041],
    [-.477,.067,.075,687,1022,1070,-.083],[-.506,.076,.079,706,1025,1085,-.09],
    [-.582,.072,.081,740,1036,1075,-.1],[-.605,0,0,746,1054,1054,-.1]
   ],'sleeve',0,8)
  }
  const sword=group(arms[1],0,-.55,-.1);
  part(sword,[
   [-.24,0,0,1219,627,627],[-.21,.078,.079,1201,609,645],[-.136,.056,.05,1187,612,642],
   [.15,.036,.04,1117,619,637],[.192,.12,.065,1099,608,645],[.232,.252,.072,1081,568,687],
   [.287,.24,.065,1075,571,681],[.32,.122,.036,1057,603,651],
   [.413,.09,.031,1031,608,650],[1.345,.075,.024,859,613,643],[1.615,0,0,797,627,627]
  ],'blade',PI*.44,7);
  const focusGem=put(sword,gemGeo,basic(0xffa432),0,.261,-.073,.042,.053,.039);
  attachShimmer(focusGem);
  const shield=group(arms[0],-.116,-.379,-.169);
  const plate=buffer();
  for(let j=0;j<=10;j++)for(let i=0;i<=36;i++){
   const a=TAU*i/36,r=j/10,u=r*cos(a),v=r*sin(a),n=plate.v.length/3;
   plate.v.push(-.11*(1-r*r)-.04*Math.max(0,1-r*4),.378*v,.378*u);
   plate.uv.push(1033+152*u,1003-152*v);plate.rgb.push(1,1,1);
   if(i&&j)quad(plate,n-38,37)
  }
  surface(shield,plate);shield.rotation.y=-.48;
  const tail=group(body,.09,1.52,.197);
  let next=tail;ribbons.push([]);
  for(let i=0;i<5;i++){
   const joint=group(next,0,0,i?.156:0);next=joint;ribbons[0].push(joint);
   const w=.079-i*.004;
   part(joint,[[.01,w,.021,409+i*39,634,675],[-.166,w,.018,452+i*39,633,672]],'tail'+i,0,4).rotation.x=-PI/2
  }
  return {g,body,head,legs,knees,arms,sword,shield,focusGem,ribbons}
 }
 return {traveller,wrap,part,buffer,surface,paint,maps,sizes,quad}
})();
