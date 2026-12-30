'use strict';
function yardArt(A){
 const {T,PI,tau,vec,box,cyl,hoop,link,bolt,mesh,group,dynamic,unlit,bake,discard,geo,texture,plate,sign,decal,wheel,gear,shadeMat,car,unit,scene,field,iron,rubber,edge,ink,silver,nickel,copper,gold,red,white,teal,lamp,signal,cyan,shadowTex}=A;
 const {X,Z,range,around,near}=GridKit,step=.77,x=i=>(X(i)-3)*step,z=i=>(Z(i)-4)*step;
 const board=group(scene),cursor=group(board),holo=group(board);
 let body=group(unit),animate=[],current={},drive=false,preview=false,chargeIndex=0;
 const map=texture(1024,1280,c=>{
  c.fillStyle='#203644';c.fillRect(0,0,1024,1280);
  for(let i of range){
   let u=(X(i)+.5)*128,v=(Z(i)+.5)*128;
   c.fillStyle=(i%2?'#335260':'#365665');c.fillRect(u+2,v+2,124,124);
   c.strokeStyle='#82a5b1';c.lineWidth=2;c.strokeRect(u+2,v+2,124,124);
   c.fillStyle='#d0e3e7';c.font='bold 32px Consolas';c.textAlign='center';c.fillText(GridKit.name(i),u+64,v+76);
   c.fillStyle='#8bb4bc';for(let a of [10,112])for(let b of [10,112])c.fillRect(u+a,v+b,5,5)
  }
  c.fillStyle='#ffca43';c.font='bold 36px Arial';c.fillText('▲      FRONT      ▲',512,46);
  c.fillStyle='#85adae';c.fillText('7   ×   9    /    TW–03',512,1262)
 });
 const mat=new T.MeshBasicMaterial({map});
 plate(board,mat,step*8,step*10,0,.045,0);
 const selection=new T.MeshBasicMaterial({color:0x56ffe0,opacity:.46,transparent:true,depthWrite:false});
 box(cursor,selection,.745,.018,.745,0,.09,0);cursor.visible=false;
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
   animate.push(a=>{spin.rotation.x=a.roll;swivel.rotation.y=Z(i)===info.rows[0]?a.turn:0});
   plate(p,shadeMat,1,1.65,0,.059,0);return
  }
  box(p,ink,.76,.16,.76,0,.613,0,.036);
  if(c.armor)guard(p,i,!t&&c.bin===undefined);
  else box(p,t?edge:0xb07727,.739,.084,.739,0,.725,0,.018);
  for(const u of [-1,1])for(const v of [-1,1])bolt(p,.285*u,.775,.285*v,'y',.033);
  for(const [dx,dz] of [[1,0],[-1,0],[0,-1],[0,1]]){
   const j=i+dx+7*dz;
   if(!near(i,j)||!b[j]?.deck){
    box(p,c.armor?0x204e66:gold,dx?.062:.714,.184,dx?.714:.062,.347*dx,.717,.347*dz,.018);
    if(dz)box(p,dz<0?lamp:signal,.391,.069,.041,0,.692,.382*dz)
   }
  }
  const mount=group(p,0,.774,0);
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
   const teeth=GridKit.gear(t),axis=group(mount,0,.403,0);axis.rotation.x=-PI/2;axis.scale.setScalar(step/.72);
   const first=i===info.pair[0];const d=gear(axis,teeth,first?gold:copper);
   cyl(mount,silver,.092,.561,0,.282,0);
   const other=info.pair.find(j=>j!==i),line=other===undefined?0:Math.atan2(z(i)-z(other),x(other)-x(i));
   animate.push(a=>d.rotation.z=line+(first?a.crank:(-a.crank/info.ratio+PI/teeth)));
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
  chargeIndex=0;preview=false;current=b;updateGuide();arena.visible=false;discard(body);body=group(unit);animate=[];board.visible=!onRoad;cursor.visible=false;drive=onRoad;
  let ids=Object.keys(b).map(Number);
  const cx=(Math.max(...ids.map(x))+Math.min(...ids.map(x)))/2||0;
  const cz=(Math.max(...ids.map(z))+Math.min(...ids.map(z)))/2||0;
  if(onRoad)body.position.set(-cx,0,-cz);
  for(const i of ids){
   const p=group(body,x(i),0,z(i));p.userData.cell=i;shape(b,info,i,p);bake(p)
  }
  const links=group(body);
  for(const [a,d] of info.spans)cyl(links,nickel,.083,x(d)-x(a),(x(d)+x(a))/2,.572,z(a),'x');
  for(let h=1;h<info.flow.length;h++){
   const a=info.flow[h-1],j=info.flow[h];
   if(a==null||j==null||!near(a,j)||h===3)continue;
   link(links,silver,.096,[x(a),.987,z(a)],[x(j),.987,z(j)]);
   link(links,teal,.123,[x(a)*.58+x(j)*.42,.987,z(a)*.58+z(j)*.42],[x(a)*.42+x(j)*.58,.987,z(a)*.42+z(j)*.58])
  }
  if(info.motor!=null&&b[info.motor].inlet)for(const i of info.bins){
   for(const j of around(i))if(j===info.motor||i<j&&b[j]?.bin!==undefined)link(links,cyan,.043,[x(i),1.221,z(i)],[x(j),j===info.motor?1.59:1.221,z(j)])
  }
  bake(links);unit.updateMatrixWorld(true)
 }
 function cell(ray,flat=false){
  if(!flat){
   const hits=ray.intersectObjects(body.children,true);
   for(const h of hits){
    let p=h.object;while(p&&p.userData.cell==null)p=p.parent;
    if(p)return p.userData.cell
   }
  }
  const target=ray.ray.intersectPlane(new T.Plane(vec(0,1,0),-.045),vec());
  if(!target)return -1;
  const c=Math.round(target.x/step)+3,r=Math.round(target.z/step)+4;
  return c>=0&&c<=6&&r>=0&&r<=8?c+7*r:-1
 }
 function hover(i){cursor.visible=i>=0;if(i>=0)cursor.position.set(x(i),0,z(i))}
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
 return {draw,hover,guide,cell,reset,fight,wear(on){preview=on},tick(a,t,v){animate.forEach(fn=>fn(a,t,v));if(arena.visible)update(v,t)}}
}
