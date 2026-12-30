'use strict';
function yardArt(A){
 const {T,PI,tau,vec,box,cyl,hoop,link,bolt,mesh,group,dynamic,unlit,bake,discard,geo,texture,plate,sign,decal,wheel,gear,shadeMat,car,unit,scene,field,iron,rubber,edge,ink,silver,nickel,copper,gold,red,white,teal,lamp,signal,cyan,shadowTex}=A;
 const G=GridKit,{X,Y,Z,range,around,near,move}=G,step=.77,x=i=>(X(i)-3)*step,z=i=>(Z(i)-4)*step,y=i=>Y(i)*step;
 const board=group(scene),cursor=group(board),holo=group(board),guides=group(board);
 let body=group(unit),animate=[],current={},drive=false,preview=false,chargeIndex=0;
 let level=0,area=-1,plane,section,routeOn=true,marks=group(board),Nodes=[];
 const trace=unlit(0x62ffdc),amber=unlit(0xffb436);
 const gridMat=new T.LineBasicMaterial({color:0x70edff,transparent:true,opacity:.41,depthWrite:false});
 const edgeBox=geo('gridCage',()=>new T.EdgesGeometry(new T.BoxGeometry(.752,.752,.752)));
 const border=col=>new T.LineBasicMaterial({color:col,transparent:true,opacity:.96,depthTest:false,depthWrite:false});
 const yes=border(0x69ffdf),no=border(0xff7561),goal=border(0xffcd48);
 const wire=new T.LineSegments(edgeBox,yes);cursor.add(wire);wire.renderOrder=14;
 const beacon=new T.LineSegments(edgeBox,goal);guides.add(beacon);beacon.renderOrder=12;beacon.visible=false;
 const selection=new T.MeshBasicMaterial({color:0x56ffe0,opacity:.31,transparent:true,depthWrite:false});
 box(cursor,selection,.743,.743,.743);cursor.visible=false;
 const spindle=group(cursor),dial=hoop(spindle,trace,1,.048,0,0,0,'z',32);
 const pin=cyl(spindle,lamp,.034,.925,0,0,0,'z');
 for(const mesh of [dial,pin])mesh.castShadow=false;
 const maps=[];
 function resize(n){
  if(n===area)return;
  area=n;
  if(plane)plane.visible=false;
  const [w,d]=G.sizes[n],px=n?80:128,u=(w+1)*px,v=(d+1)*px;
  if(!maps[n]){
   const map=texture(u,v,c=>{
    c.fillStyle='#1c3240';c.fillRect(0,0,u,v);
    c.textAlign='center';
    for(let row=0;row<d;row++)for(let col=0;col<w;col++){
     const a=(col+.5)*px,b=(row+.5)*px;
     c.fillStyle=(row+col)%2?'#32505f':'#365665';c.fillRect(a+2,b+2,px-4,px-4);
     c.strokeStyle='#70909e';c.lineWidth=2;c.strokeRect(a+2,b+2,px-4,px-4);
     c.fillStyle='#bed3db';c.font='bold '+px*.25+'px Consolas';c.fillText(G.name(G.id(col,row)),a+px*.5,b+px*.59);
     c.fillStyle='#87a9b0';for(let l of [.08,.9])for(let k of [.08,.9])c.fillRect(a+px*l,b+px*k,px*.035,px*.035)
    }
    c.fillStyle='#ffca43';c.font='bold '+px*.28+'px Arial';c.fillText('▲     FRONT     ▲',u/2,.35*px);
    c.fillStyle='#85adae';c.fillText(w+'  ×  '+d+'  ×  '+G.H+'    /    TW–04',u/2,v-.13*px)
   });
   const tile=group(board);
   if(n){
    // A dedicated extended workbench keeps the garage walls out of the build volume.
    const stage=group(tile,(w-7)*step/2,-.12,(d-9)*step/2),r=Math.hypot(w+1,d+1)*step*.5+.31;
    const ground=new T.MeshBasicMaterial({map:texture(512,512,c=>{
     c.fillStyle='#283e49';c.fillRect(0,0,512,512);
     c.strokeStyle='#314a55';c.lineWidth=6;c.strokeRect(0,0,512,512);
     c.fillStyle='#51646a';c.fillRect(14,14,14,14)
    })});
    ground.map.repeat.set(144,144);
    plate(stage,ground,330,330,0,-.47,0);
    cyl(stage,ink,r+.16,.35,0,-.251,0,'y',96);
    cyl(stage,0x445d6c,r,.126,0,.009,0,'y',96);
    hoop(stage,gold,r-.22,.043,0,.069,0,'y',96);
    hoop(stage,nickel,r-.61,.014,0,.071,0,'y',96);
    box(stage,iron,(w+1)*step+.12,.08,(d+1)*step+.12,0,.116,0);
    for(let k=0;k<120;k++){
     const stick=group(stage);stick.rotation.y=k*tau/120;
     box(stick,k%5?nickel:gold,k%5?.038:.09,.017,k%5?.2:.35,0,.08,r-.455)
    }
    bake(stage);stage.traverse(o=>{if(o.isMesh)o.castShadow=false})
   }
   plate(tile,new T.MeshBasicMaterial({map}),step*(w+1),step*(d+1),(w-7)*step/2,.045,(d-9)*step/2);
   const pts=[];
   for(let i=0;i<=w;i++)pts.push((i-3.5)*step,0,-4.5*step,(i-3.5)*step,0,(d-4.5)*step);
   for(let i=0;i<=d;i++)pts.push(-3.5*step,0,(i-4.5)*step,(w-3.5)*step,0,(i-4.5)*step);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
   const grid=new T.LineSegments(g,gridMat);tile.add(grid);maps[n]=[tile,grid]
  }
  [plane,section]=maps[n];plane.visible=true
 }
 resize(0);
 function configure(n,h,show,point=-1){
  resize(n);level=h;section.visible=h>0;section.position.y=yPlane(h);
  routeOn=show;cursor.visible=false;
  for(const part of body.children)part.visible=part.userData.layer==null||part.userData.layer<=level;
  marks.visible=show;
  for(const p of marks.children)p.visible=p.userData.layer<=level;
  beacon.visible=point>=0&&Y(point)===level;
  if(beacon.visible)beacon.position.set(x(point),y(point)+.926,z(point))
 }
 const yPlane=h=>h?step*h+.53:.045;
 const stripe=new T.MeshBasicMaterial({color:0x57edd5,transparent:true,opacity:.24});
 function guide(on){
  holo.visible=on;
  if(on&&!holo.children.length){
   for(const [i,t] of Object.entries(GridKit.sample)){
    box(holo,stripe,.702,.015,.702,x(i),.069,z(i));
    const tag=t.wheel?'WHL':t.bin!==undefined?'BOX':({motor:'ENG',seat:'CAB',out:'OUT',small:'12 T',large:'28 T',shaft:'DRV',axle:'AXL',pulse:'ORB'})[t.part];
    if(tag)plate(holo,decal(tag,'#0c3c47','#9dffdf',160),.586,.29,x(i),.081,z(i)).userData.index=i
   }
  }
  updateGuide()
 }
 function updateGuide(){
  for(const part of holo.children){
   const i=part.userData.index;if(i===undefined)continue;
   const deck=current[i];
   part.visible=!deck||!!deck.deck&&!deck.part&&deck.bin===undefined;
   part.position.y=deck?.deck ? .792 : .081
  }
 }
 function makeGun(p,t){
  cyl(p,iron,.31,.14,0,.14,0);cyl(p,silver,.245,.088,0,.222,0);
  if(t==='pulse'){
   box(p,edge,.52,.27,.54,0,.393,0,.055);
   for(let s of [-1,1])box(p,teal,.09,.253,.681,.227*s,.476,0,.023);
   const core=mesh(p,geo('orb',()=>new T.IcosahedronGeometry(.198,1)),cyan,0,.597,0);
   hoop(p,gold,.253,.033,0,.626,0,'y');animate.push((a,tm)=>{core.rotation.y=tm*2;core.position.y=.655+.044*Math.sin(tm*3)})
  }else if(t==='magnet'){
   box(p,red,.64,.33,.18,0,.362,.127,.034);
   for(let s of [-1,1]){box(p,red,.186,.332,.618,.224*s,.362,-.162,.029);box(p,cyan,.19,.34,.097,.224*s,.362,-.453)}
  }else{
   const spin=dynamic(p,0,.391,0);
   cyl(spin,gold,.279,.398,0,0,.112,'z',12);
   cyl(spin,silver,.233,.981,0,0,-.592,'z',16,.016);
   for(let j=0;j<39;j++){
    const a=group(spin);a.rotation.z=j*.5;
    box(a,edge,.061,.104,.045,.241-j*.0054,0,-.112-j*.024).rotation.x=-.34
   }
   animate.push(a=>spin.rotation.z=a.drill)
  }
 }
 // Swap two small, baked skins. Only trial state changes, never the saved deck.
 function guard(p,i,clear){
  const live=dynamic(p),worn=dynamic(p);
  for(const skin of [live,worn]){
   const on=skin===live;
   box(skin,on?0x1776b7:0x3c4951,.739,.084,.739,0,.725,0,.021);
   for(const s of [-1,1]){
    const band=on?0x70efff:0x7b807e;
    box(skin,band,.045,.024,.67,.334*s,.775,0);
    box(skin,band,.67,.024,.045,0,.775,.334*s);
   }
  }
  if(clear){
   const points=[[-.175,-.15],[0,-.2],[.175,-.15],[.14,.06],[0,.186],[-.14,.06],[-.175,-.15]];
   const crack=[[-.13,-.31],[-.043,-.12],[-.12,-.06],[.045,.032],[-.016,.15],[.163,.319]];
   if(i%2)for(const point of crack)point[0]*=-1;
   for(const line of [points,crack]){
    const on=line===points;
    for(let n=1;n<line.length;n++){
     const [a,b]=line[n-1],[c,d]=line[n];
     link(on?live:worn,on?0xd3fcff:0xff9756,.024,[a,.775,b],[c,.775,d],6)
    }
   }
  }
  worn.visible=false;
  animate.push((a,t,v)=>{
   const hit=drive?!!v?.spent?.includes(i):preview;
   worn.visible=hit;live.visible=!hit
  })
 }
 function shape(b,info,i,p){
  const c=b[i],t=c.part;
  if(c.wheel){
   const [a,d]=info.spans.find(row=>row.includes(i))||[];
   const side=a===i?-1:d===i?1:X(i)<3?-1:1;
   const w=group(p,0,.6,0);w.scale.setScalar(.857);
   const {swivel,spin}=wheel(w,side,2);
   animate.push(a=>{spin.rotation.x=drive?a.roll:info.driving&&info.rear?.includes(i)?-a.crank/info.ratio:0;swivel.rotation.y=Z(i)===info.rows[0]?a.turn:0});
   plate(p,shadeMat,1,1.65,0,.059,0);return
  }
  const below=b[move(i,0,0,-1)],above=b[move(i,0,0,1)];
  const upright=q=>G.gear(q?.part)&&G.axis(q)!=='y';
  const open=upright(c)||upright(below);
  if(Y(i)){
   for(const u of [-1,1])for(const v of [-1,1]){
    box(p,iron,.076,.762,.076,.329*u,.375,.329*v);
    box(p,nickel,.085,.097,.085,.329*u,.063,.329*v);
   }
   if(!below?.part&&below?.bin===undefined){
    box(p,0x3b5662,.649,.531,.65,0,.285,0,.023);
    for(const s of [-1,1]){
     link(p,0xd19932,.033,[-.278,.045,.337*s],[.278,.523,.337*s],6);
     link(p,0xd19932,.033,[.337*s,.045,.278],[.337*s,.523,-.278],6)
    }
   }
  }
  if(!open){
   box(p,ink,.76,.16,.76,0,.613,0,.036);
   if(c.armor)guard(p,i,!t&&c.bin===undefined);
   else box(p,t?edge:0xb07727,.739,.084,.739,0,.725,0,.018)
  }else{
   const dir=G.axis(upright(c)?c:below);
   for(const s of [-1,1])box(p,c.armor?teal:iron,dir==='x'?.112:.756,.117,dir==='x'?.756:.112,dir==='x'?s*.315:0,.693,dir==='x'?0:s*.315)
  }
  if(c.bridge||t==='axle'){
   box(p,teal,.3,.224,.36,0,.664,0,.041);
   cyl(p,iron,.122,.632,0,.866,0);
   for(const s of [-1,1]){
    cyl(p,teal,.087,.321,s*.219,.864,0,'x',10);
    box(p,cyan,.087,.068,.284,s*.341,.876,0)
   }
  }
  for(const u of [-1,1])for(const v of [-1,1])bolt(p,.285*u,.775,.285*v,'y',.033);
  for(const [dx,dz] of [[1,0],[-1,0],[0,-1],[0,1]]){
   const j=move(i,dx,dz);if(open)continue;
   if(!near(i,j)||!b[j]?.deck){
    box(p,c.armor?0x204e66:gold,dx?.062:.714,.184,dx?.714:.062,.347*dx,.717,.347*dz,.018);
    if(dz)box(p,dz<0?lamp:signal,.391,.069,.041,0,.692,.382*dz)
   }
  }
  const mount=group(p,0,.774,0);
  if(above&&!G.gear(t)&&t!=='shaft')mount.scale.y=.51;
  if(t==='motor'){
   box(mount,iron,.67,.615,.66,0,.33,0,.048);
   for(let s of [-1,1]){
    for(let j=-1;j<=1;j++)cyl(mount,copper,.077,.455,.315*s,.316,.164*j);
    box(mount,gold,.58,.093,.049,0,.402,.333*s);
    box(mount,silver,.57,.059,.047,0,.218,.336*s)
   }
   box(mount,gold,.701,.111,.697,0,.661,0,.037);
   cyl(mount,ink,.231,.031,0,.727,0);
   if(c.inlet){cyl(mount,teal,.281,.196,0,.811,0,'y',12,.195);cyl(mount,ink,.218,.026,0,.914,0);hoop(mount,cyan,.25,.032,0,.921,0,'y',16);
    const glow=mesh(mount,geo('port',()=>new T.IcosahedronGeometry(.16,1)),cyan,0,.943,0);
    animate.push((a,tm,v)=>{glow.visible=drive&&v?.started&&v.battery>0;glow.scale.setScalar(.72+.25*Math.sin(tm*12));glow.rotation.y=tm*4})
   }
   else plate(mount,decal('IN','#192d36','#66ffe9'),.333,.161,0,.746,0)
  }else if(t==='seat'){
   box(mount,ink,.491,.179,.486,0,.214,.025,.057);
   box(mount,rubber,.518,.68,.18,0,.445,.249,.064);
   for(let s of [-1,1]){
    box(mount,red,.057,.479,.043,.118*s,.483,.145);
    link(mount,iron,.039,[.296*s,.048,.31],[.296*s,.934,.251]);
    link(mount,iron,.038,[.296*s,.934,.251],[.296*s,.1,-.348])
   }
   box(mount,gold,.702,.089,.244,0,.938,.199,.021);
   link(mount,silver,.035,[0,.034,-.326],[0,.546,-.204]);
   const steering=dynamic(mount,0,.55,-.19);steering.rotation.x=-.58;hoop(steering,ink,.188,.033,0,0,0);box(steering,gold,.37,.034,.038);
   animate.push(a=>steering.rotation.z=a.turn*2.72)
  }else if(GridKit.tools.includes(t))makeGun(mount,t);
  else if(GridKit.gear(t)){
   const teeth=G.gear(t),dir=G.axis(c),axis=group(mount,0,.367,0);
   if(dir==='y')axis.rotation.x=-PI/2;
   else if(dir==='x')axis.rotation.y=PI/2;
   axis.scale.setScalar(step/.72);
   const driveRate=info.source?info.spin[i]||0:0;
   const d=gear(axis,teeth,driveRate>0?gold:driveRate<0?copper:0x8fa3af);
   const hub=group(mount,0,.367,0);
   cyl(hub,silver,.079,dir==='y'?.725:.754,0,0,0,dir);
   if(dir!=='y')for(const s of [-1,1]){
    const u=dir==='x'?s*.306:0,w=dir==='z'?s*.306:0;
    box(hub,teal,.093,.357,.093,u,-.185,w);
    cyl(hub,iron,.114,.084,u,0,w,dir,12)
   }
   animate.push(a=>d.rotation.z=driveRate*a.crank+(driveRate<0?PI/teeth:0));
  }else if(t==='shaft'){
   const axis=G.axis(c);
   if(axis==='auto'){
    box(mount,iron,.365,.34,.365,0,.367,0,.067);
    for(const dir of ['x','y','z'])cyl(mount,silver,.105,.476,0,.367,0,dir,8);
    hoop(mount,cyan,.128,.023,0,.579,0,'y',12)
   }else{
    cyl(mount,silver,.107,.75,0,.367,0,axis,12);
    cyl(mount,teal,.164,.323,0,.367,0,axis,10);
    if(axis!=='y')box(mount,iron,.188,.349,.184,0,.174,0)
   }
  }else if(t){
   cyl(mount,t==='out'?teal:nickel,.224,.253,0,.182,0,'y',8);
   cyl(mount,iron,.177,.082,0,.329,0,'y',8);bolt(mount,0,.384,0,'y',.104);
   if(t==='out')hoop(mount,cyan,.192,.029,0,.36,0,'y',16);
   if(t==='axle')cyl(mount,iron,.113,.577,0,.126,0,'x')
  }
  if(c.bin!==undefined){
   box(mount,teal,.694,.159,.694,0,.089,0,.027);
   for(let s of [-1,1]){
    for(let h of [.192,.64]){
     box(mount,silver,.705,.058,.052,0,h,s*.322);
     box(mount,silver,.05,.058,.689,s*.321,h,0)
    }
    for(let j of [-1,1])box(mount,teal,.073,.592,.074,s*.32,.382,j*.32)
   }
   for(let j=0;j<4;j++){
    const u=(j%2-.5)*.279,v=(Math.floor(j/2)-.5)*.279;
    box(mount,ink,.239,.066,.245,u,.18,v,.03);
    if(j<c.bin){
     const pack=dynamic(mount),num=++chargeIndex;animate.push((a,t,v)=>{pack.visible=!drive||!v||num<=Math.ceil(v.battery/20)});
     cyl(pack,0x14bfba,.122,.343,u,.372,v,'y',6);
     cyl(pack,cyan,.098,.166,u,.603,v,'y',6,.128);
     hoop(pack,silver,.119,.017,u,.385,v,'y',12)
    }
   }
  }
 }
 function draw(b,info,onRoad=false){
  chargeIndex=0;preview=false;current=b;updateGuide();arena.visible=false;
  discard(body);body=group(unit);animate=[];board.visible=!onRoad;cursor.visible=false;drive=onRoad;
  discard(marks);marks=group(board);Nodes=[];
  const ids=G.ids(b),cx=(Math.max(...ids.map(x))+Math.min(...ids.map(x)))/2||0,cz=(Math.max(...ids.map(z))+Math.min(...ids.map(z)))/2||0;
  if(onRoad)body.position.set(-cx,0,-cz);
  const layers={},pipes={};
  function atLevel(collection,h){
   if(!collection[h]){const p=group(body);p.userData.layer=h;collection[h]=p}
   return collection[h]
  }
  for(const i of ids){
   const p=group(atLevel(layers,Y(i)),x(i),y(i),z(i));p.userData.cell=i;
   const c=b[i];
   if(ids.length>180&&!c.part&&!c.armor&&!c.wheel&&c.bin===undefined){
    box(p,0x394d5b,.752,Y(i)?.72:.184,.752,0,Y(i)?.388:.625,0);
    box(p,gold,.725,.04,.725,0,.755,0)
   }else shape(b,info,i,p);
   if(!onRoad){
    const low=c.wheel?.03:Y(i)?y(i):.53,hi=y(i)+(c.wheel?1.19:c.part||c.bin!==undefined?1.522:.79);
    Nodes.push([i,new T.Box3(vec(x(i)-.382,low,z(i)-.382),vec(x(i)+.382,hi,z(i)+.382))])
   }
  }
  for(const p of Object.values(layers))bake(p);
  const base=atLevel(pipes,0);
  for(const [a,d] of info.spans){
   const powered=info.axle!=null&&info.rear?.[0]===a;
   cyl(base,powered?copper:nickel,.083,x(d)-x(a),(x(d)+x(a))/2,.572,z(a),'x');
   if(powered)for(const i of [a,d])cyl(base,teal,.14,.19,x(i)+(i===a?.29:-.29),.581,z(a),'x',10)
  }
  const path=info.links.slice();
  if(info.motor!=null&&info.flow.length>=2&&near(info.motor,info.flow[1]))path.push([info.motor,info.flow[1]]);
  function glow(a,j,from,to){
   if(onRoad)return;
   const layer=Math.max(Y(a),Y(j)),p=group(marks);p.userData.layer=layer;
   const active=info.driving;
   const col=active?trace:amber;
   link(p,col,.014,from,to,6);
   if(!info.source||marks.children.length>80)return;
   const dot=mesh(p,geo('dot-radius',()=>new T.IcosahedronGeometry(.052,1)),lamp);
   const start=vec(...from),end=vec(...to);
   animate.push((a,t)=>{if(routeOn)dot.position.lerpVectors(start,end,(t*1.16)%1)})
  }
  for(const [a,j] of path){
   const h=Math.max(Y(a),Y(j)),links=atLevel(pipes,h);
   const mix=(f,rise=0)=>[x(a)*(1-f)+x(j)*f,1.141+y(a)*(1-f)+y(j)*f+rise,z(a)*(1-f)+z(j)*f];
   if(!(G.gear(b[a].part)&&G.gear(b[j].part)&&G.along(a,j)!==G.axis(b[a]))){
    link(links,silver,.074,mix(0),mix(1));link(links,teal,.107,mix(.425),mix(.575))
   }
   const rise=i=>b[i]?.part==='motor'?.68:G.gear(b[i].part)&&G.axis(b[i])!=='y'?.59:.313;
   glow(a,j,mix(0,rise(a)),mix(1,rise(j)))
  }
  if(info.driving){
   for(const i of info.rear)glow(info.axle,i,[x(info.axle),1.448,z(i)],[x(i),1.261,z(i)])
  }
  if(info.motor!=null&&b[info.motor].inlet)for(const i of info.bins){
   for(const j of around(i))if(j===info.motor||i<j&&b[j]?.bin!==undefined)link(atLevel(pipes,Math.max(Y(i),Y(j))),cyan,.043,[x(i),y(i)+1.221,z(i)],[x(j),y(j)+(j===info.motor?1.59:1.221),z(j)])
  }
  for(const p of Object.values(pipes))bake(p);
  unit.updateMatrixWorld(true)
 }
 // Use the active construction plane for precise cell selection. In orbit
 // mode a tap on an exposed chassis face extends the vehicle in that direction.
 function cell(ray,mode='plane'){
  const r=ray.ray,hit=vec();
  if(mode==='face'||mode==='solid'){
   let best=Infinity,key=-1,pt=vec();
   for(const [i,box] of Nodes){
    if(Y(i)!==level||!r.intersectBox(box,hit))continue;
    const d=hit.distanceToSquared(r.origin);
    if(d<best){pt.copy(hit);best=d;key=i}
   }
   if(key>=0){
    if(mode==='solid'||current[key].wheel)return key;
    const dx=pt.x-x(key),dz=pt.z-z(key);
    const side=Math.abs(dx)>.381?move(key,Math.sign(dx)):Math.abs(dz)>.381?move(key,0,Math.sign(dz)):null;
    if(side!=null)return G.inside(side,area)&&!current[side]?side:-2;
    return move(key,0,0,1)===-1?-3:move(key,0,0,1)
   }
  }
  const target=r.intersectPlane(new T.Plane(vec(0,1,0),-yPlane(level)),hit);
  if(!target)return -1;
  const i=G.id(Math.round(target.x/step)+3,Math.round(target.z/step)+4,level);
  return G.inside(i,area)?i:-1
 }
 function hover(i,ok=true,rotation,teeth){
  cursor.visible=i>=0;
  if(i>=0){
   wire.material=ok?yes:no;selection.color.setHex(ok?0x56ffe0:0xff6850);
   cursor.position.set(x(i),y(i)+.917,z(i));
   spindle.visible=!!rotation&&rotation!=='auto';
   if(spindle.visible){
    spindle.position.y=.236;spindle.rotation.set(rotation==='y'?PI/2:0,rotation==='x'?PI/2:0,0);
    dial.scale.setScalar(teeth?teeth*.01925:.133);dial.material=ok?trace:amber
   }
  }
 }
 function reset(){board.visible=false;body.visible=false;arena.visible=false;animate=[]}
 board.visible=false;
// Arena visuals
 const arena=group(field);arena.visible=false;
 const enemies=[],shots=[],rings=[],pickups=[];
 function fight(){
  arena.visible=true;
  if(!enemies.length){
   for(let j=0;j<3;j++){
    const bot=group(arena);enemies.push(bot);
    box(bot,iron,2.368,.641,3.89,0,.786,0,.155);
    box(bot,red,2.2,.498,3.64,0,1.228,0,.127);
    box(bot,ink,1.8,.74,1.658,0,1.718,.326,.187);
    box(bot,red,1.99,.162,1.888,0,2.086,.321,.059);
    for(let s of [-1,1]){
     box(bot,signal,1.268,.145,.21,0,1.756,.326+s*.818);
     for(let f of [-1,1]){
      cyl(bot,rubber,.642,.56,s*1.187,.637,f*1.265,'x',18);
      cyl(bot,edge,.42,.149,s*1.465,.637,f*1.265,'x',14);
      cyl(bot,red,.211,.121,s*1.547,.637,f*1.265,'x',8);
      box(bot,lamp,.427,.139,.091,.722*s,1.22,1.819*f)
     }
    }
    plate(bot,shadeMat,4.9,6,0,.028,0);bake(bot);
    const gauge=dynamic(bot,0,2.73,0);box(gauge,ink,2.74,.288,.22);
    const fill=box(gauge,signal,2.62,.172,.253);
    bot.userData={gauge,fill}
   }
   for(let i=0;i<24;i++){
    const bal=group(arena);bal.visible=false;shots.push(bal);
    const gem=mesh(bal,geo('yball',()=>new T.IcosahedronGeometry(.325,1)),cyan);
    const ring=hoop(bal,white,.431,.044,0,0,0,'y');
    bal.userData={gem,ring}
   }
   for(let i=0;i<10;i++){const wave=group(arena);wave.visible=false;rings.push(wave);hoop(wave,cyan,1,.037,0,0,0,'y');hoop(wave,cyan,.754,.018,0,.05,0,'y')}
   for(let i=0;i<5;i++){
    const gem=group(arena);pickups.push(gem);hoop(gem,cyan,1.404,.081,0,.053,0,'y');cyl(gem,teal,.705,.953,0,1,0,'y',6);
    cyl(gem,cyan,.013,.626,0,1.781,0,'y',6,.686);
    cyl(gem,cyan,.685,.136,0,1.041,0,'y',6)
   }
  }
 }
 function update(v,t){
  if(!v?.foes)return;
  enemies.forEach((o,i)=>{
   const e=v.foes[i];o.visible=e.hp>0;o.position.set(e.x,0,e.z);o.rotation.y=e.a;o.userData.gauge.quaternion.copy(o.quaternion).invert().multiply(A.camera.quaternion);
   o.userData.fill.scale.x=2.62*e.hp/3
  });
  shots.forEach((o,i)=>{
   const s=v.shots[i];o.visible=!!s;
   if(s){o.position.set(s.x,s.y,s.z);o.rotation.set(t*4,t*2,0);o.userData.gem.material=s.enemy?signal:cyan}
  });
  rings.forEach((o,i)=>{
   const w=v.rings[i];o.visible=!!w;
   if(w){o.position.set(w.x,.27,w.z);o.scale.setScalar(.13+w.age*10);o.children.forEach(m=>m.material=w.enemy?signal:cyan)}
  });
  pickups.forEach((o,i)=>{let s=v.pickups[i];o.visible=!s.used;o.position.set(s.x,0,s.z);o.rotation.y=t*2})
 }
 return {draw,hover,guide,cell,reset,fight,configure,wear(on){preview=on},tick(a,t,v){animate.forEach(fn=>fn(a,t,v));if(beacon.visible)beacon.scale.setScalar(1.018+.053*Math.sin(5*t));if(arena.visible)update(v,t)}}
}
