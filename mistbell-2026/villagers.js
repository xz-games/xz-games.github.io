'use strict';
const Villagers=(()=>{
 const T=THREE,faces=new Map(),fabric=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,side:T.DoubleSide});
 const sculpt=new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:.88,side:T.DoubleSide});
 function face(smith,cloth){
  const id=cloth+'-'+smith;
  if(faces.has(id))return new T.Mesh(faces.get(id),sculpt);
  const model=new T.Group(),old=!smith,smithy=cloth===0x986245;
  const hair=old?(cloth===0x587f80?0xe8dabc:0xb7b6a5):smithy?0x56332b:0x393134;
  const dark=old?0x958773:0x352424,skin=old?0xe1a574:0xc8885e;
  const pale=old?0xffebca:0x865138;
  tailor(model,cut=>{
   // Cheekbones, jaw and brow share a continuous faceted silhouette.
   cut(skin,[[-.255,.07,.09,0,.04],[-.188,.185,.19,0,.04],[-.065,.252,.236,0,.016],[.058,.256,.237,0,.01],[.197,.244,.213],[.3,.15,.153],[.33,0,0]],0,16);
   cut(hair,[[.14,.256,.24,0,-.02],[.217,.287,.268,0,-.019],[.309,.203,.218,-.025,-.02],[.368,.064,.092,-.05,-.025],[.38,0,0,-.065,-.02]],.038,16);
   cut(dark,[[-.215,.09,.086,0,-.137],[-.12,.231,.155,0,-.12],[.1,.275,.198,0,-.1],[.215,.252,.186,0,-.085]],.032,14);
   for(let j=-3;j<=3;j++){
    const x=j*.067,z=.24-.095*Math.abs(j/3)**2;
    cut(j%3===1?pale:hair,[[.135+.04*Math.sin(j*2.13),0,0,x-.048,z],[.218,.066,.057,x,z-.016],[.298,.064,.073,x*.8+.027,z-.075],[.364,.004,.01,x*.31-.033,.01]],0,6);
   }
   for(const s of [-1,1]){
    const x=s*.103;
    cut(skin,[[-.093,.016,.02,s*.247],[-.041,.058,.052,s*.254],[.052,.048,.04,s*.264],[.075,0,0,s*.275]],0,8);
    cut(hair,[[-.095,.007,.013,s*.231,.096],[.066,.052,.096,s*.233,.094],[.197,.056,.1,s*.228,.071],[.244,0,0,s*.21,.061]],0,7);
    cut(0x512e26,[[.045,.004,.004,x,.242],[.07,.076,.028,x,.235],[.099,.067,.022,x+s*.01,.226],[.112,0,0,x+s*.05,.218]],0,8);
    cut(old?0xe2d2b2:hair,[[.068,.045,.019,x,.251],[.091,.076,.025,x,.237],[.125,.019,.013,x+s*.017,.234]],0,8);
    cut(0xffe7be,[[-.037,0,0,x,.237],[-.017,.049,.017,x,.239],[.024,.051,.019,x,.239],[.039,.026,.012,x,.238]],0,8);
    cut(0x302523,[[-.036,.006,.006,x,.254],[-.021,.029,.012,x,.254],[.025,.03,.012,x,.254],[.04,.01,.006,x,.252]],0,8);
    cut(0xfff4cd,[[.009,0,0,x-.008,.266],[.017,.009,.004,x-.008,.266],[.025,0,0,x-.008,.266]],0,5);
    cut(dark,[[-.2,.055,.05,s*.156,.155],[-.135,.071,.067,s*.179,.123],[-.069,.032,.043,s*.218,.116],[.017,0,0,s*.242,.102]],0,7);
   }
   cut(0xd68c60,[[-.098,.012,.014,0,.261],[-.075,.055,.06,0,.262],[-.047,.041,.061,0,.251],[.055,.012,.009,0,.24]],0,7);
   cut(dark,[[old?-.344:-.254,.037,.041,0,.126],[-.217,.17,.122,0,.113],[-.159,.205,.147,0,.098],[-.135,.151,.09,0,.112]],0,12);
   cut(0x502e2a,[[-.174,.05,.01,0,.245],[-.156,.094,.013,0,.249],[-.136,.048,.009,0,.25]],0,8);
   for(let j=-2;j<=2;j++){
    const x=j*.071;
    cut(j%2?hair:old?0xd5c7ae:0x472f27,[[ (old?-.36:-.267)+.036*Math.abs(j),0,0,x*.75,.183],[-.222,.064,.061,x*.94,.207-x*x*2.4],[-.164,.047,.038,x,.214-x*x*2.2]],0,7);
   }
   for(const s of [-1,1])cut(hair,[[-.172,0,0,s*.155,.212],[-.137,.071,.037,s*.083,.244],[-.103,.068,.032,s*.064,.254],[-.085,.012,.018,s*.026,.259]],0,8);
  });
  faces.set(id,model.children[0].geometry);
  return new T.Mesh(faces.get(id),sculpt);
 }
 // Join cross-sections into continuous sleeves, pleated hems and leather boots.
 function tailor(parent,draw){
  const p=[],colors=[],idx=[];
  function cut(color,rows,fold=0,n=16){
   const tint=new T.Color(color),offset=p.length/3;
   rows.forEach(([y,w,d,x=0,z=0],j)=>{
    for(let i=0;i<n;i++){
     const a=i*2*Math.PI/n,s=Math.sin(a),c=Math.cos(a),f=Math.sin(a*7+y*.65)*fold;
     p.push(x+s*w*(1+f),y,z+c*d*(1+f));
     const light=1+f*2+.055*Math.cos(3*a+y*4);
     colors.push(tint.r*light,tint.g*light,tint.b*light);
     const k=offset+j*n+i,l=offset+j*n+(i+1)%n;
     if(j)idx.push(k-n,l-n,k,k,l-n,l);
    }
   });
  }
  draw(cut);
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();
  const mesh=new T.Mesh(g,fabric);mesh.castShadow=mesh.receiveShadow=true;parent.add(mesh);
 }
 function make(role,cloth){
  const smith=role==='smith',forge=smith&&cloth===0x986245;
  const root=new T.Group(),joint=(o,x,y,z)=>{const g=new T.Group();o.add(g);g.position.set(x,y,z);return g};
  const body=joint(root,0,0,0),head=joint(body,0,2.29,.025),cape=joint(body,0,1.9,-.19);
  if(!smith)tailor(cape,cut=>{
   cut(0x234856,[[-1.39,.433,.072,0,-.26],[-1.32,.434,.073,0,-.25],[-.7,.375,.079,0,-.12],[-.21,.389,.09,0,-.065],[0,.19,.046,0,-.009]],.065,24);
   cut(0xc19a62,[[-1.36,.443,.078,0,-.26],[-1.326,.442,.079,0,-.256]],.065,24);
  });
  const leather=0x533329,gold=0xdaac62,hem=smith?.75:.28,w=smith?.435:.369;
  head.add(face(smith,cloth));
  tailor(body,cut=>{
   cut(cloth,[[hem,.48,.34],[hem+.065,.47,.33],[1.12,.333,.235],[1.28,.32,.236],[1.6,w,.28],[1.79,w+.012,.244],[1.87,.324,.21],[1.93,.15,.15]],.053,28);
   cut(gold,[[hem+.028,.486,.346],[hem+.057,.481,.341]],.053,28);
   cut(0x4d3021,[[1.04,.39,.278],[1.15,.381,.275],[1.244,.373,.269]],0,28);
   for(const y of [1.054,1.218])cut(0xac7542,[[y,.392,.281],[y+.012,.393,.282]],0,28);
   cut(gold,[[1.07,.086,.026,0,.28],[1.20,.086,.026,0,.28]],0,8);
   cut(leather,[[1.098,.059,.012,0,.302],[1.173,.059,.012,0,.302]],0,8);
   for(const s of [-1,1]){
    cut(smith?leather:0x9a7643,[[1.24,.028,.013,s*.108,.244],[1.48,.032,.017,s*.183,.262],[1.79,.046,.017,s*.33,.208]]);
    if(!smith)cut(0xbe9758,[[.33,.012,.013,s*.074,.347],[.76,.011,.015,s*.06,.295],[1.046,.012,.014,s*.05,.248]]);
   }
   cut(0x352b29,[[1.81,.33,.25],[1.92,.246,.209],[2.08,.157,.155]],.04);
   cut(smith?0x74482f:0x23505b,[[1.72,.401,.295],[1.82,.455,.285],[1.94,.261,.23],[1.98,.205,.17]],.038,24);
   cut(gold,[[1.72,.41,.3],[1.748,.427,.307]],.038,24);
   cut(gold,[[1.53,.002,.002,0,.294],[1.63,.074,.028,0,.299],[1.73,.015,.01,0,.298]],0,8);
   cut(0x56b8a8,[[1.565,.002,.001,0,.315],[1.63,.047,.02,0,.32],[1.697,.001,.001,0,.315]],0,8);
   if(smith){
    cut(leather,[[.62,.32,.044,0,.351],[.96,.315,.06,0,.303],[1.056,.255,.032,0,.253]],.025);
    for(const s of [-1,1]){
     cut(0x814a2d,[[1.23,.059,.025,s*.136,.257],[1.52,.054,.028,s*.223,.25],[1.79,.057,.026,s*.31,.22]]);
     for(const y of [.68,.93,1.48,1.67]){
      const x=s*(y<1?.24:y<1.6?.21:.275),z=y<.8?.377:y<1?.353:y<1.6?.277:.26;
      cut(0xd29a57,[[y-.021,.009,.01,x,z],[y,.022,.018,x,z],[y+.021,.008,.008,x,z]],0,6);
     }
    }
   }else{
    cut(0x224459,[[.36,.487,.35],[.455,.478,.339]],.053,28);
    cut(gold,[[.448,.481,.342],[.462,.481,.342]],.053,28);
    for(let j=-3;j<=3;j++){
     const a=j*.32,x=.492*Math.sin(a),z=.364*Math.cos(a);
     cut(gold,[[.368,.002,.006,x,z],[.404,.029,.013,x,z],[.442,.002,.006,x,z]],0,6);
    }
   }
   cut(leather,[[.83,.091,.071,.325,.135],[.91,.124,.11,.325,.135],[1.12,.104,.09,.325,.135],[1.15,.012,.015,.325,.135]]);
  });
  const legs=[],arms=[];
  for(const s of [-1,1]){
   const leg=joint(body,s*.175,1.05,0),arm=joint(body,s*w,1.78,0);legs.push(leg);arms.push(arm);
   tailor(leg,cut=>{
    cut(0x37343a,[[-.69,.119,.127],[-.52,.136,.14],[0,.155,.15]]);
    cut(leather,[[-1.05,.132,.224,0,.074],[-.967,.14,.226,0,.065],[-.851,.104,.119],[-.62,.135,.135],[-.57,.145,.142]]);
   });
   tailor(arm,cut=>{
    cut(cloth,[[-.56,.136,.14,s*.061,.14],[-.39,.145,.145,s*.084,.04],[-.225,.137,.145,s*.065],[-.068,.175,.183,s*.03],[.052,.128,.131,-s*.022],[.088,.02,.025,-s*.079]],.045);
    cut(leather,[[-.694,.092,.091,s*.05,.213],[-.55,.139,.138,s*.065,.148],[-.45,.152,.15,s*.083,.081]]);
    cut(gold,[[-.508,.15,.146,s*.075,.12],[-.487,.155,.152,s*.081,.105]]);
    if(smith)for(let k=0;k<3;k++){
     const y=-.657+k*.051,r=.112+k*.012,z=.202-k*.024;
     cut(k===0?0xb78047:0x935b38,[[y,r,r,s*.06,z],[y+.025,r+.007,r+.007,s*.06,z-.01]],0,10);
    }
    cut(0xa66846,[[-.846,.02,.032,s*.05,.26],[-.8,.081,.095,s*.05,.25],[-.71,.092,.104,s*.05,.232],[-.655,.078,.075,s*.05,.191]]);
   });
  }
  if(forge){
   const handle=new T.Mesh(new T.CylinderGeometry(.031,.042,.62,8),new T.MeshStandardMaterial({color:leather}));
   handle.rotation.x=Math.PI/2;handle.position.set(-.04,-.75,.43);arms[0].add(handle);
   const tool=new T.Mesh(new T.BoxGeometry(.31,.16,.14),new T.MeshStandardMaterial({color:0x53616b}));
   tool.position.set(-.04,-.75,.7);arms[0].add(tool);
  }
  root.userData={body,head,cape,legs,arm:arms[0],shieldArm:arms[1],hand:arms[0],shieldMount:arms[1],neck:null};
  return root;
 }
 return {make};
})();
