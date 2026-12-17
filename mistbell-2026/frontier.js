'use strict';
const Frontier = (() => {
 const T=THREE,tau=2*Math.PI;
 const sites=[
  {id:'spire',name:'折页石庭',x:-224,z:-65,rx:22,rz:22,top:10,tint:0xa5977c},
  {id:'tide',name:'潮汐星台',x:190,z:128,rx:18,rz:18,top:6,tint:0x8ca69a}
 ];
 const wolfGrove={name:'霜松狼谷',x:-119,z:98,rx:20,rz:17,top:9,tint:0x587965};
 const camps=[
  {name:'松脂哨营',x:-102,z:13,kind:'camp',roles:['archer','duelist','spear']},
  {name:'裂骨岩巢',x:119,z:-65,kind:'den',roles:['burrow','pig','fox']},
  {name:'盐草棚寨',x:92,z:104,kind:'camp',roles:['leaper','archer','warden']},
  {name:'赤齿洞庭',x:-184,z:-103,kind:'den',roles:['burrow','leaper','pig']},
  {name:'霜松狼谷',x:wolfGrove.x,z:wolfGrove.z,kind:'wolves',roles:['wolf','wolf','wolf']}
 ];
 const crags=[[-224,-67,4.7,9],[-214,-58,3.4,12],[-234,-59,3.8,14],[-77,60,4.8,9],[72,-84,5,12],[200,46,6.4,16],[21,150,5.5,15],[-145,-59,5,17],[15,-200,7,18]];
 const sides=12;
 function radius(c,a){const w=tau/sides,d=((a%w+w)%w)-w/2;return c[2]*Math.cos(w/2)/Math.cos(d)}
 function inside(c,x,z){return Math.hypot(x-c[0],z-c[1])<=radius(c,Math.atan2(z-c[1],x-c[0]))}
 function floor(x,z,base){const y=base(x,z);for(const c of crags){if(Math.abs(x-c[0])<c[2]+.01&&inside(c,x,z))return Math.max(y,base(c[0],c[1])+c[3])}return y}
 function bladeContact(hand,form,stroke,candidates,armed=true){
  hand.updateWorldMatrix(true,false);
  const heavy=['hammer','axe','club'].includes(form),ends=form==='claw'?[.58,1.5]:form==='spear'?[2.03,2.99]:heavy?[.68,1.32]:[.28,form==='royal'?2.42:1.98];
  const seg=ends.map(z=>new T.Vector3(form==='axe'?-.14:form==='saber'?-.07:0,0,z).applyMatrix4(hand.matrixWorld));
  const prev=stroke.trace||seg;stroke.trace=seg;if(!armed||stroke.hit)return null;
  const a=new T.Vector3(),b=new T.Vector3();let best=null,first=Infinity;
  const steps=Math.max(1,Math.min(24,Math.ceil(Math.max(prev[0].distanceTo(seg[0]),prev[1].distanceTo(seg[1]))/.16)));
  for(let i=0;i<=steps;i++){
   a.lerpVectors(prev[0],seg[0],i/steps);b.lerpVectors(prev[1],seg[1],i/steps);
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
   for(const f of candidates){const base=f.y,top=base+(f.height??(f.m?2.64*f.m.scale.y:2.58));let lo=0,hi=1;
    if(Math.abs(dy)<.0001){if(a.y<base||a.y>top)continue}
    else{const l=(base-a.y)/dy,h=(top-a.y)/dy;lo=Math.max(0,Math.min(l,h));hi=Math.min(1,Math.max(l,h));if(lo>hi)continue}
    const u=Math.max(lo,Math.min(hi,((f.x-a.x)*dx+(f.z-a.z)*dz)/(dx*dx+dz*dz||1)));
    const r=(f.radius??(.46*(f.m?.scale.x||1)))+(heavy?.20:.075);
    if(Math.hypot(a.x+dx*u-f.x,a.z+dz*u-f.z)<=r&&i+u*.1<first){first=i+u*.1;best=f}
   }
   if(best)break;
  }if(best)stroke.hit=true;return best;
 }
 function glider(parent,W){
  const rig=new T.Group();rig.position.set(0,2.75,-.13);parent.add(rig);let spread=0;
  const halves=[-1,1].map(side=>{const half=new T.Group();rig.add(half);
   const ends=[[.15,.06,1.23],[1.32,.29,.86],[2.48,.38,.32],[3.05,.19,-.29],[2.53,.09,-.82],[1.46,-.02,-1.07],[.25,-.11,-1.21]];
   const hub=new T.Vector3(.07*side,0,.15);
   for(let i=0;i<ends.length;i++){
    const [x,y,z]=ends[i],tip=new T.Vector3(side*x,y,z);
    const rod=W.part(half,'cyl',0xb68f62,0,0,0,.032,hub.distanceTo(tip),.032);rod.position.lerpVectors(hub,tip,.5);rod.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),tip.clone().sub(hub).normalize());
    if(!i)continue;const last=ends[i-1],v=new T.Vector3(side*last[0],last[1],last[2]),mid=tip.clone().lerp(v,.5).lerp(hub,.43);mid.y+=.22;
    const pts=[hub,v,mid,v,tip,mid,tip,hub,mid];const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts.flatMap(p=>p.toArray()),3));geo.computeVertexNormals();
    half.add(new T.Mesh(geo,new T.MeshStandardMaterial({color:[0x46716e,0x78a69a,0xe3c695,0x54857e,0x376660,0xbb955f][i-1],side:T.DoubleSide,roughness:.93})));
   }return half;
  });
  return (open,dt,t)=>{spread=Math.min(1,Math.max(0,spread+(open?1:-1)*dt*3.3));rig.visible=spread>.012;
   const eased=spread*spread*(3-2*spread);halves.forEach((half,i)=>{const side=i?1:-1;half.rotation.y=side*(1-eased)*1.26;half.rotation.z=side*(-1.22*(1-eased)+.045*Math.sin(t*3));half.scale.set(.19+.81*eased,.68+.32*eased,.67+.33*eased)});rig.position.y=2.12+.65*eased};
 }
 function make(ctx){
  const {W,scene,P,state,object,label,interactives,note,panel,resume,persist,spark,sound}=ctx;
  const bag=state.bag,history=bag.journal||(bag.journal={}),upgrades=bag.linings||(bag.linings={});
  const ores=[],lamps=[],beacons=[],fires=[],npcs=[];let trial=null,climb=null;
  function landmark(x,z,name,type){const o=object(x,z,name,type);if(type==="guide"||type==="errand"||type==="roofTree"){o.y=StoneDens.surfaceHeight(x,z,o.y);o.g.position.y=o.y}interactives.push(o);return o}
  function tag(o,h){const s=label(o.name);s.position.y=h;o.g.add(s)}
  function addOre(id,x,z){const o=object(x,z,'青纹晶脉','ore');Object.assign(o,{id,ore:true,hp:3,height:1.9,radius:.96});ores.push(o);
   W.part(o.g,'oval',0x596267,0,.39,0,1.06,.68,.93);for(let i=0;i<6;i++){const a=i*2.4,r=i?.58:0;
    W.part(o.g,'gem',i%2?0x78ab9d:0xb2d5bf,Math.cos(a)*r,.69+i%3*.16,Math.sin(a)*r,.24,.67,.25,.23*Math.sin(a),a,.28*Math.cos(a))}
   o.g.visible=Date.now()>=(bag.picked[id]||0);
  }
  [[12,-12],[-39,-18],[66,-36],[-81,62],[-224,-67],[-214,-58],[-234,-59],[85,-87],[188,118],[-110,-7],[116,-55],[21,150],[200,46],[15,-200]].forEach(([x,z],i)=>addOre('vein'+i,x,z));
  function mine(o,form){if(o.tree)return forest.hit(o,form);o.hp-=form==='hammer'?3:form==='axe'?2:1;spark(o.x,o.y+1,o.z,0xade4d1,5);
   if(o.hp>0){note('晶脉出现裂痕　'+(3-o.hp)+' / 3',.7);return}
   o.hp=3;o.g.visible=false;bag.picked[o.id]=Date.now()+240000;bag.items.crystal=(bag.items.crystal||0)+2;persist();note('青纹晶 ×2 · 岩叔可用它加固当前衣装');
  }
  const ledgeGeo=new T.BoxGeometry(1,1,1),ledge=new T.Object3D();
  for(const c of crags){const [x,z,r,h]=c,base=W.bareGround(x,z);
   const pos=[],colors=[],palette=[0x645f59,0x887b6a,0xa39580,0x796f63,0xa89b86,0x8f9476];
   function facet(a,b,d,color){pos.push(...a,...b,...d);const v=new T.Color(color);for(let n=0;n<3;n++)colors.push(v.r,v.g,v.b)}
   const levels=[-5,-.6,h*.23,h*.48,h*.62,h*.85,h];
   function point(k,j){const a=k*tau/sides,skew=.12*Math.sin(k*2.6+j*1.7),rad=r+(j<2?.38:j===6?0:skew);
    return [Math.cos(a)*rad,levels[j]+(j===6?0:.28*Math.sin(k*.9+j)),Math.sin(a)*rad]}
   for(let k=0;k<sides;k++){for(let j=0;j<levels.length-1;j++){const a=point(k,j),b=point(k+1,j),d=point(k,j+1),e=point(k+1,j+1);
     facet(a,d,b,palette[j]);facet(b,d,e,new T.Color(palette[j]).multiplyScalar(.92+.09*Math.sin(k*3+j)))}
    facet([0,h,0],point(k+1,6),point(k,6),k%3?0x8a9677:0x9aa385)}
   // Bake all footholds into the same mesh so no partial cull can detach them.
   for(let k=0;k<15;k++){
    const a=k*2.3999,d=radius(c,a);
    ledge.position.set(Math.cos(a)*d,.8+(k*.73%1)*(h-1),Math.sin(a)*d);
    ledge.rotation.set(0,-a,.08);ledge.scale.set(.54+k%2*.29,.17,.34);ledge.updateMatrix();
    const vertex=i=>new T.Vector3().fromBufferAttribute(ledgeGeo.attributes.position,ledgeGeo.index.getX(i)).applyMatrix4(ledge.matrix).toArray();
    for(let i=0;i<ledgeGeo.index.count;i+=3)facet(vertex(i),vertex(i+1),vertex(i+2),k%3?0xb3a18b:0x68776a);
   }
   const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
   const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:1,side:T.DoubleSide}));mesh.position.set(x,base,z);mesh.castShadow=mesh.receiveShadow=true;
   const group=new T.Group();group.userData.climbCrag=true;group.add(mesh);scene.add(group);
   for(const o of ores)if(inside(c,o.x,o.z))group.add(o.g);
  }
  ledgeGeo.dispose();
  function slope(x,z){
   const h=W.bareGround,dx=h(x+.5,z)-h(x-.5,z),dz=h(x,z+.5)-h(x,z-.5),grade=Math.hypot(dx,dz);
   if(grade<.84||h(x,z)<-4)return null;
   return {slope:true,x:dx/grade,z:dz/grade,grade};
  }
  function incline(){
   if(P.y-W.bareGround(P.x,P.z)>1.4)return null;
   const a=Math.sin(P.dir),b=Math.cos(P.dir);
   for(const distance of [0,.47,.94]){
    const n=slope(P.x+a*distance,P.z+b*distance);
    if(n&&n.x*a+n.z*b>.35)return n;
   }
   return null;
  }
  function nearby(){return crags.find(c=>{const dx=P.x-c[0],dz=P.z-c[1],gap=Math.hypot(dx,dz)-radius(c,Math.atan2(dz,dx));return gap>=-.15&&gap<1.42&&P.y<W.bareGround(c[0],c[1])+c[3]-.18})||incline()}
  function grab(){if(climb){climb=null;P.vy=-1;return true}const c=nearby();if(!c||P.st<7)return false;
   climb=c.slope?c:{c,a:Math.atan2(P.z-c[1],P.x-c[0])};P.glide=P.plunge=false;P.vy=0;note('攀岩　W 上攀 · S 下降 · A / D 横移 · 空格松手');return true}
  function scramble(dt,keys){if(!climb)return false;
   if(climb.slope){
    const n=slope(P.x,P.z)||climb;
    const forward=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
    const d=5*dt/Math.hypot(1,n.grade),x=P.x+forward*n.x*d-side*n.z*3.5*dt,z=P.z+forward*n.z*d+side*n.x*3.5*dt;
    const y=W.bareGround(x,z);
    if(!W.blocked(x,z,y,.42,2.48,true)&&W.ground(x,z)<=y+.05){P.x=x;P.z=z;P.y=y;P.vy=0}
    P.dir=Math.atan2(n.x,n.z);P.st=Math.max(0,P.st-dt*(forward||side?6.2:1.3));
    climb=n;
    if(!P.st||!slope(P.x,P.z)&&!incline()||forward<0&&!slope(P.x,P.z))climb=null;
    return true;
   }
   const {c}=climb,[x,z,,h]=c,base=W.bareGround(x,z);
   const v=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),side=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));
   climb.a+=side*dt*2.8/c[2];const a=climb.a,r=radius(c,a)+.37;P.x=x+Math.cos(a)*r;P.z=z+Math.sin(a)*r;P.dir=Math.atan2(x-P.x,z-P.z);P.y+=v*3.8*dt;P.vy=0;
   P.st=Math.max(0,P.st-dt*(v||side?6.2:1.3));if(P.y>=base+h-.05){P.x=x+Math.cos(a)*(r-1.18);P.z=z+Math.sin(a)*(r-1.18);P.y=W.ground(P.x,P.z);climb=null}
   else if(P.st<=0||v<0&&P.y<=W.bareGround(P.x,P.z)+.2){P.y=Math.max(P.y,W.bareGround(P.x,P.z));climb=null}return true;
  }
  function campArt(c){const g=new T.Group();g.position.set(c.x,W.ground(c.x,c.z),c.z);scene.add(g);
   function piece(shape,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){return W.part(g,shape,color,x,W.bareGround(c.x+x,c.z+z)-g.position.y+y,z,w,h,d,rx,ry,rz)}
   if(c.kind==='wolves'){
    const pine=(x,z,h)=>{
     if(StoneDens.nearby(c.x+x,c.z+z))return;
     const px=c.x+x,pz=c.z+z,y=W.ground(px,pz),treeGroup=new T.Group();
     treeGroup.position.set(px,y,pz);scene.add(treeGroup);
     ForestLife.plant(W,{x:px,y,z:pz,g:treeGroup},'wolf-pine:'+px+','+pz,'pine',h/4);
    };
    for(let i=0;i<23;i++){
     const a=i*2.39996,r=10+(i%4)*2.1;
     if(Math.cos(a)>.63&&Math.sin(a)<.52)continue;
     pine(Math.cos(a)*r,Math.sin(a)*r,5.5+(i*3.14)%5);
    }
    StoneDens.build(W,c,g);
    for(let j=0;j<3;j++){
     const x=(j-1)*2.48;
     piece('oval',0x795837,x,.07,-1.7,1.58,.11,1.26);
     for(let i=0;i<11;i++){
      const a=i*Math.PI*2/11;
      piece('box',i%3?0xbd9458:0x956942,x+Math.cos(a)*1.21,.19,-1.7+Math.sin(a),.13,.12,1.04,0,-a,.08);
     }
     piece('oval',0x863f32,x,.17,2,.48,.22,.32);
     piece('cyl',0xd7c8a4,x,.18,2,.074,1.33,.074,0,.43,Math.PI/2);
    }
    for(let i=0;i<20;i++){
     const x=i*.61+1,z=6-i*.43+(i%2?.2:-.2);
     piece('print',0x6a6048,x,.035,z,.14,.025,.11);
     for(let j=-1;j<=1;j++)piece('print',0x6a6048,x-.15+.038*j,.04,z+.073*j,.05,.021,.048);
    }
    W.batchJoint(g);return;
   }
   if(c.kind==='den'){
    StoneDens.build(W,c,g);
   }else{for(const x of [-3.4,3.4]){piece('roof',0x97654d,x,1.85,-2.3,2.4,2.05,2.3,0,.77);for(const side of [-1,1])piece('cyl',0x705842,x+side*1.45,.9,-1,.08,1.95,.08);
     W.solid(c.x+x,c.z-2.3,g.position.y-.4,g.position.y+2.9,1.22,1.16);}}   // 帐篷实心才挡人（薄片与火堆不登记）
   for(let i=0;i<7;i++){const a=i*tau/7;piece('oval',0x777465,.94*Math.cos(a),.13,.94*Math.sin(a),.36,.21,.24)}
   const fire=piece('gem',0xffae63,0,.58,0,.47,.69,.46);fires.push(fire);
   piece('box',0x79604a,0,1.65,0,3.45,.13,.14);for(const s of [-1,1])piece('cyl',0x604d39,s*1.51,.78,0,.10,1.8,.10);
   piece('oval',0x9b5742,0,1.37,.08,.55,.26,.23);
   for(const [x,z] of [[4,2],[6,3]]){piece('cyl',0x806c54,x,.48,z,.88,.96,.88);W.solid(c.x+x,c.z+z,g.position.y-.3,g.position.y+1.0,.84,.84,0,true)}
  }camps.forEach(campArt);
 if(StoneDens.buildExtras)StoneDens.buildExtras(W,scene);   // 外海三片新陆地上的石环兽巢
  for(const [i,[x,z,id]] of [[-8,3,'pine'],[-48,-18,'pine'],[-108,99,'pine'],[-134,93,'pine'],[-15,18,'willow'],[-49,29,'willow'],[40,-20,'ebony'],[110,-56,'ebony']].entries()){
   const o=landmark(x,z,'砍伐 · '+FieldGuide.items[id].name,'timber');
   ForestLife.plant(W,o,'timber'+i,id);
  }
  for(const [siteIndex,site] of camps.filter(c=>c.kind!=='camp').entries()){
   const offsets=[[-31,54],[-26,59],[14,51],[28,67],[31,73],[-10,83],[-34,96],[10,103],[20,109],[-19,119]];
   for(const [i,[dx,dz]] of offsets.entries()){
    const x=site.x+dx,z=site.z-dz;
    const o=landmark(x,z,'砍伐 · 松木','roofTree');
    o.type='timber';
    ForestLife.plant(W,o,'den-tree-'+siteIndex+'-'+i,'pine',.8+(i%4)*.12);
   }
  }
  const forest=ForestLife.setup({bag,P,spark,persist,note,ores});
  for(const site of sites){const o=landmark(site.x,site.z+8,site.name,'frontShrine');o.site=site;tag(o,3.4);
   W.part(o.g,'taper',0x829087,0,.83,0,1.32,1.65,1.32);W.part(o.g,'gem',0xd9b678,0,2,0,.47,.74,.47);
   for(let j=0;j<12;j++){if(j===2||j===3)continue;const a=j*tau/12,r=site.id==='spire'?13:16,x=site.x+Math.sin(a)*r,z=site.z+Math.cos(a)*r,y=W.bareGround(x,z),h=site.id==='spire'?2+(j%4)*.45:2.3+2.2*Math.abs(Math.sin(a));
    W.part(scene,'taper',site.id==='spire'?0x99826c:0x7c9290,x,y+h*.5,z,.62,h,.70,0,a,.07*Math.sin(a));
    W.part(scene,'box',0xd1b68d,x,y+h,z,1.63,.26,1.65,0,a);if(j%3===1)W.part(scene,'gem',0x9ab5a3,x,y+h+.46,z,.32,.51,.34)}
   if(site.id==='spire'){for(let i=0;i<3;i++){const [x,z]=crags[i],b=landmark(x+.9,z,'第'+(i+1)+'道山印','summit');b.order=i;beacons.push(b);
    W.part(b.g,'cyl',0xb99c70,0,.65,0,.22,1.3,.22);b.gem=W.part(b.g,'gem',0x8ac3ae,0,1.57,0,.38,.59,.38);tag(b,2.9)}
   }else{for(let i=0;i<3;i++){const a=i*tau/3,x=site.x+Math.cos(a)*8,z=site.z+Math.sin(a)*8,b=landmark(x,z,['岸灯','帆灯','礁灯'][i],'tideLamp');
     b.order=i;W.part(b.g,'taper',0x797d78,0,.60,0,.9,1.2,.9);b.dial=new T.Group();b.dial.position.y=1.5;b.g.add(b.dial);
     W.part(b.dial,'box',0xdfac73,0,0,.50,.13,.13,1.08);W.part(b.g,'gem',0xb3d4bc,0,1.5,1.12,.16,.28,.16);tag(b,2.9);lamps.push(b)}}
  }
  const errands=[
   {x:-192,z:-52,name:'测绘师 · 砂砾',title:'三峰的高度',info:'替我登上折页石庭的三座石峰，依次点亮山印。我想在雾季以前完成这一带的地形图。',done:()=>!!history.spire,reward:42},
   {x:64,z:-22,name:'织甲师 · 榆兰',title:'一针青石',info:'青纹晶能加固披风的搭扣。敲碎矿脉，带 4 枚青纹晶来见我。港口东北边就有一处。',done:()=>(bag.items.crystal||0)>=4,reward:28},
   {x:93,z:-53,name:'巡林人 · 离枝',title:'裂骨岩巢',info:'赤砂矿庭东北方的岩巢住进了三名掠食者。趁它们分散时逐一击破，再回来报信。',done:()=>[0,1,2].every(i=>history['hunt1_'+i]),reward:38}
  ];
  for(const [i,q] of errands.entries()){const o=landmark(q.x,q.z,q.name,'errand');o.q=q;o.key='errand'+i;tag(o,3.3);
   const m=W.actor([0x526c64,0x8b5b64,0x8a754b][i],false,false,'elder');m.rotation.y=.6-i*.65;o.g.add(m);npcs.push(m)}
  for(const [x,z,name,info] of [
   [-74,24,'追迹人 · 枫止','松脂哨营以西的风籁神庙，风巢就在祭坛东南。林兽进食时，听觉会迟钝些。'],
   [199,-31,'管轨人 · 柯岑','沿东行铁轨走。从矿车后方长按攻击一秒再松开。木闸需要足够的撞击速度。'],
   [66,-133,'制羽师 · 苇叶','三枚鸣靶走的是不同节拍。右键瞄向它们将要经过的地方，再放箭。'],
   [187,149,'渡潮人 · 眠沙','潮汐星台的铜针转速各异。先岸，次帆，最后礁。让针尖与青石重合。'],
   [-129,109,'草药商 · 芜','红浆果和香叶能在港口煮成蜜饮。攀爬前，记得备足气力。']
  ]){const o=landmark(x,z,name,'guide');o.info=info;tag(o,3.35);const model=W.actor(0x587b76,false,false,'smith');o.g.add(model);npcs.push(model);
   W.part(o.g,'cyl',0x695540,1.7,1.85,-1,.087,3.7,.087);W.part(o.g,'box',0x43847f,2.27,3.17,-1,1.12,.84,.08)}
  function reward(id){if(history[id])return;history[id]=true;state.coins+=30;bag.items.crystal=(bag.items.crystal||0)+3;trial=null;persist();note('神庙解封　青纹晶 ×3　铜铢 +30',4);sound(640,.4)}
  function interact(o){
   if(o.type==='timber'){note('用近战攻击砍倒树木后获得材料');return true}
   if(o.type==='guide'){panel('旅人',o.name,o.info,[['继续',resume]]);return true}
   if(o.type==='errand'){const q=o.q,k=o.key,stage=history[k];panel('地方委托',q.title,q.name+'\n'+(stage==='done'?'委托已经完成，多谢相助。':q.info+'\n报酬　'+q.reward+' 铜铢'),[
    ...(!stage?[['接下委托',()=>{history[k]='accepted';persist();resume()}]]:stage==='accepted'?[['交付委托',()=>{if(!q.done())return;if(k==='errand1')bag.items.crystal-=4;history[k]='done';state.coins+=q.reward;persist();resume();note('完成委托　+'+q.reward+' 铜铢')},!q.done()]]:[]),['离开',resume]]);return true}
   if(o.type==='frontShrine'){const id=o.site.id;if(history[id]){note('已解封 · 奖励已领取');return true}
    const info=id==='spire'?'在 100 秒内，按一、二、三的顺序登上石峰点亮山印。贴近岩壁按空格抓住，按 W 攀上，高处可以张翼。':'按岸灯、帆灯、礁灯的顺序点灯。铜针旋过青石标记时按 E。错过可等下一圈，按错会熄灭所有灯。限时 50 秒。';
    panel('遗迹试炼',o.name,info+'\n奖励　青纹晶 ×3、铜铢 +30',[['开启试炼',()=>{trial={id,step:0,time:id==='spire'?100:50,elapsed:0};resume();note(info,5)}],['离开',resume]]);return true}
   if(o.type==='summit'||o.type==='tideLamp'){const id=o.type==='summit'?'spire':'tide';if(trial?.id!==id){note('请先启动石庭或星台的中央祭坛');return true}
    if(o.order!==trial.step||id==='tide'&&Math.cos(o.dial.rotation.y)<.83){trial.step=0;note('印记熄灭，从第一道重试');return true}
    trial.step++;spark(o.x,o.y+1.7,o.z,0xffdf93);if(trial.step===3)reward(id);else note('印记已亮　'+trial.step+' / 3');return true}
   return false;
  }
  function tick(dt,t){if(trial){trial.time-=dt;trial.elapsed+=dt;if(trial.time<=0){trial=null;note('时间已到，可在祭坛重试')}}
   for(const o of lamps)o.dial.rotation.y=(trial?.id==='tide'?trial.elapsed:t)*(1.5+o.order*.32)+o.order*1.7;
   forest.tick(dt);
   for(const o of ores)if(!o.tree&&!o.g.visible&&Date.now()>=(bag.picked[o.id]||0))o.g.visible=true;
   for(const [i,f] of fires.entries())f.scale.y=.63+.10*Math.sin(t*5.4+i);for(const [i,n] of npcs.entries())n.userData.head.rotation.y=.21*Math.sin(t*.93+i);
  }
  // ── 四片新陆地的地标：每片一座，离平台中心 45～60 米，给神庙让出正中（纯几何，走得到的碰撞都登记）──
  function newLandArt(){
   const lands=W.newLands||[],find=id=>lands.find(l=>l.id===id);
   function grp(x,z){const g=new T.Group();g.position.set(x,W.ground(x,z),z);scene.add(g);return g}
   const plateau=find('plateau');
   if(plateau){                                  // 高处台原 · 望海石庭：六根立石半环 + 一截倒下的横梁
    const g=grp(-472,-190),gy=W.ground(-472,-190),hs=[5.2,6.4,5.6,6.8,5.4,6.0];
    for(let i=0;i<6;i++){
     const a=-1.95+i*(2.28/5),px=Math.cos(a)*11,pz=Math.sin(a)*11,h=hs[i];
     W.part(g,'box',[0x7a756a,0x6f6b62,0x847d70][i%3],px,h/2,pz,1.15,h,1.15);
     W.part(g,'box',0x938c7f,px,h+.22,pz,1.46,.32,1.46);
     W.part(g,'oval',0x57503f,px,.14,pz,1.0,.28,.95);
     W.solid(-472+px,-190+pz,gy-.5,gy+h,.695,.695);
    }
    W.part(g,'box',0x6a6459,7.4,.92,-13.6,1.35,1.75,7.6,0,.46,0);   // 倒下的横梁
    W.part(g,'gem',0x9be8ff,0,1.25,0,.36,.85,.3);                    // 台心淡蓝石
    W.batchJoint(g,true);                                            // 石类双面，贴边时不透空
   }
   const wetland=find('wetland');
   if(wetland){                                  // 雾沼湿地 · 木栈道与提灯（薄板不登记碰撞）
    const g=grp(-392,440);
    for(let k=0;k<11;k++)W.part(g,'box',k%2?0x6b5a44:0x745f47,0,.10,-k*1.55,2.25,.13,1.35);
    for(let k=0;k<5;k++)for(const s of [-1,1])W.part(g,'cyl',0x5a4a37,s*1.12,.42,-k*3.9,.10,.94,.10);
    W.part(g,'cyl',0x54432f,1.25,1.05,-17.6,.13,2.1,.13);
    W.part(g,'gem',0xffd76a,1.25,2.28,-17.6,.24,.46,.24);
    W.part(g,'gem',0x8fe3c8,-1.25,1.02,-9.4,.18,.38,.18);
    W.batchJoint(g);
   }
   const deadwood=find('deadwood');
   if(deadwood){                                 // 枯枝林 · 巨兽骨冢：五对弯肋 + 脊椎 + 头骨
    const g=grp(222,-430),gy=W.ground(222,-430);
    for(let i=0;i<5;i++)for(const s of [-1,1]){
     const len=5.2-i*.30,a=.70-i*.055;
     W.part(g,'taper',0xd7d0bd,s*(1.30+i*.16),(len/2)*.80,-i*1.55,.44,len,.38,-a,0,s*.34);
     // 白骨不是贴纸：每根弯肋按外接盒登记（10 根），站着走不过去
     W.solid(222+s*(1.30+i*.16),-430-i*1.55,gy-.2,gy+len*.86,.5,.46);
    }
    for(let k=0;k<7;k++)W.part(g,'oval',k%2?0xd2cbb8:0xc4bdab,0,.55,-.2-k*1.16,.62,.52,.72);
    W.solid(222,-430-3.7,gy-.2,gy+1.3,.58,3.6);                       // 脊椎整条一节，别让玩家钻进骨架
    W.part(g,'oval',0xe0d9c6,0,1.05,-9.4,1.95,1.62,2.5);
    W.solid(222,-430-9.4,gy-.2,gy+2.5,1.15,1.15,0,true);               // 头骨（圆）
    W.part(g,'gem',0x2b2620,-.72,1.26,-10.15,.32,.36,.3);
    W.part(g,'gem',0x2b2620,.72,1.26,-10.15,.32,.36,.3);
    W.part(g,'cone',0xd7d0bd,0,-.30,-11.4,.72,1.35,.9,-.5,0,0);
    for(let i=0;i<10;i++){const a=i*2.1,r=2.0+(i%3)*1.8;
     W.part(g,'cyl',i%2?0xcfc8b4:0xbdb6a2,Math.cos(a)*r,.18+i%2*.07,-1.5+Math.sin(a)*r,.16,1.0,.16,0,a,.30);
     if(i<4)W.solid(222+Math.cos(a)*r,-430+(Math.sin(a)*r-1.5),gy-.1,gy+.85,.34,.34,0,true);}
    W.batchJoint(g);
   }
   const canyon=find('canyon');
   if(canyon){                                   // 赤砂峡谷 · 风蚀石拱门
    const g=grp(642,390),gy=W.ground(642,390);
    for(const z of [-5.4,5.4]){
     W.part(g,'box',0xa9714b,0,3.9,z,2.7,7.6,2.3);
     W.part(g,'box',0xb98159,0,.62,z,3.2,1.2,2.7);
     W.part(g,'box',0x8d5c3c,0,7.45,z,2.9,.6,2.5);
     W.solid(642,390+z,gy-.5,gy+7.8,1.47,1.27);
    }
    W.part(g,'box',0xb27a52,0,8.05,0,2.9,1.35,12.9);
    W.part(g,'box',0xc18659,0,8.85,0,2.5,.35,11.7);
    for(let i=0;i<3;i++){const z=-12.5-i*2.6,x=i%2?4.6:0;
     W.part(g,'taper',0x9c6544,x,1.5+i*.45,z,1.0,3.0+i*1.0,.92,0,.4*i,0);
     W.solid(642+x,390+z,gy-.5,gy+3.2+i*1.0,.62,.58);
    }
    W.batchJoint(g,true);
   }
  }
  if(W.newLands)newLandArt();
  return {ores,mine,grab,scramble,nearby,interact,tick,history,upgrades,climbing:()=>!!climb,release:()=>{climb=null},objective:()=>trial?(trial.id==='spire'?'山印':'灯阵')+'　'+trial.step+' / 3　'+Math.ceil(trial.time)+' 秒':'',errands:()=>errands.map((q,i)=>q.title+'　'+({accepted:'进行中',done:'已完成'}[history['errand'+i]]||'未领取')).join('\n')};
 }
 return {sites,wolfGrove,camps,crags,floor,bladeContact,glider,make};
})();
