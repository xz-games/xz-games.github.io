'use strict';
// Layer zero keeps the original A1–G9 save IDs. Extension cells use the
// remaining slots in each plane. All traversal is sparse and face-connected.
const GridKit=(()=>{
 const maxArmor=4,W=21,D=25,H=10,N=63,S=N+W*D,sizes=[[7,9],[13,17],[W,D]];
 const range=Array.from({length:N},(_,i)=>i);
 const Y=i=>Math.floor(i/S),X=i=>i%S<N?i%S%7:(i%S-N)%W,Z=i=>Math.floor(i%S<N?i%S/7:(i%S-N)/W);
 const id=(x,z,h=0)=>x>=0&&x<W&&z>=0&&z<D&&h>=0&&h<H?h*S+(x<7&&z<9?x+7*z:N+x+W*z):-1;
 const move=(i,x=0,z=0,h=0)=>id(X(i)+x,Z(i)+z,Y(i)+h);
 const inside=(i,size=2)=>Number.isInteger(i)&&i>=0&&id(X(i),Z(i),Y(i))===i&&X(i)<sizes[size][0]&&Z(i)<sizes[size][1];
 const ids=b=>Object.keys(b).map(Number);
 const sizeFor=b=>sizes.findIndex(([w,d])=>ids(b).every(i=>X(i)<w&&Z(i)<d));
 const name=i=>String.fromCharCode(65+X(i))+(Z(i)+1)+(Y(i)?'·L'+(Y(i)+1):'');
 const near=(i,j)=>i>=0&&j>=0&&Math.abs(X(i)-X(j))+Math.abs(Z(i)-Z(j))+Math.abs(Y(i)-Y(j))===1;
 const along=(a,b)=>X(a)!==X(b)?'x':Z(a)!==Z(b)?'z':'y';
 const around=i=>[move(i,1),move(i,-1),move(i,0,1),move(i,0,-1),move(i,0,0,1),move(i,0,0,-1)].filter(j=>j>=0);
 const list=(b,t)=>ids(b).filter(i=>b[i]?.[t]);
 const at=(b,t)=>ids(b).filter(i=>b[i]?.part===t);
 const gear=t=>({small:12,mid:20,large:28}[t]||0);
 const tools=['drill','magnet','pulse'];
 const equip=['motor','out','seat','axle','small','mid','large','shaft',...tools];
 const lower=['deck','wheel'],upper=['inlet','bin','crystal'];
 const sample={};
 for(let z=1;z<7;z++)for(let x=2;x<=4;x++)sample[z*7+x]={deck:true};
 for(const i of [15,19,43,47])sample[i]={wheel:true};
 ['motor','out','small','large','shaft','axle'].forEach((t,k)=>sample[10+7*k].part=t);
 sample[30].part='seat';sample[10].inlet=true;sample[11].part='pulse';
 for(const i of [9,16])sample[i].bin=0;
 function flood(start,group){
  const allowed=new Set(group),connected=new Set([start]);
  for(const i of connected)for(const j of around(i))if(allowed.has(j))connected.add(j);
  return connected
 }
 const axes=['y','x','z'];
 const axis=c=>c?.axis||(gear(c?.part)?'y':'auto');
 const axleAt=c=>c?.part==='axle'||c?.bridge;
 // Return a signed angular speed multiplier. A through axle turns both
 // gears together. In-plane meshes reverse rotation, using the tooth ratio.
 function joint(a,b,dir){
  const u=gear(a.part),v=gear(b.part),p=axis(a),q=axis(b);
  if(u&&v)return p!==q?0:dir===p?1:u+v===40?-u/v:0;
  if(a.part==='shaft'&&p!=='auto'&&p!==dir||b.part==='shaft'&&q!=='auto'&&q!==dir)return 0;
  // A bearing in the output or auto joint can turn the drive through 90°.
  if(u&&b.part==='shaft'&&q!=='auto'&&p!==dir||v&&a.part==='shaft'&&p!=='auto'&&q!==dir)return 0;
  return 1
 }
 function route(b,out,axle){
  const links=[],spin={},parts=new Set(ids(b).filter(i=>gear(b[i].part)||['shaft','out','axle'].includes(b[i].part)));
  const seen=[new Set(),new Set()],q=[];
  let fault,goal,tail;
  if(out!=null){
   q.push({i:out,speed:1,meshed:0,prev:null});seen[0].add(out);
   // A short bypass must not hide a working drive on another level.
   for(const node of q){
    const a=node.i;
    if(spin[a]==null){spin[a]=node.speed;if(node.prev)links.push([node.prev.i,a])}
    if(a===axle){if(!goal||node.meshed)goal=node;continue}
    if(!tail||node.meshed>=tail.meshed)tail=node;
    for(const j of around(a)){
     if(!parts.has(j)||j===out||node.prev?.i===j)continue;
     const k=joint(b[a],b[j],along(a,j));
     if(!k){if(!fault)fault=[a,j];continue}
     const m=Number(node.meshed||k<0);
     if(seen[m].has(j))continue;
     let back=node;
     while(back&&back.i!==j)back=back.prev;
     if(back)continue;
     seen[m].add(j);q.push({i:j,speed:node.speed*k,meshed:m,prev:node})
    }
   }
  }
  const path=[],train=[];
  for(let cur=goal||tail;cur;cur=cur.prev){
   spin[cur.i]=cur.speed;
   if(goal)path.unshift(cur.i);
   if(cur.prev&&joint(b[cur.prev.i],b[cur.i],along(cur.prev.i,cur.i))<0)train.unshift([cur.prev.i,cur.i])
  }
  const active=path.slice(1).map((j,n)=>[path[n],j]);
  return {links:goal?active:links,spin,path,train,fault}
 }
 function audit(b,L){
  const cells=ids(b),armor=list(b,'armor'),deck=list(b,'deck'),wheels=list(b,'wheel'),bins=cells.filter(i=>b[i].bin!==undefined);
  const fuel=bins.reduce((n,i)=>n+b[i].bin,0),mass=deck.length+2*wheels.length+cells.filter(i=>b[i].part).length*2+bins.length*2+fuel*.25;
  const issues=[],spans=[],error=(group,text,tool,cell)=>issues.push({group,text,tool,cell});
  const base=deck.find(i=>!Y(i));
  if(base==null)error(0,L('先在第 1 层铺车架。','Start a deck on layer 1.'),'deck');
  else{
   const solid=flood(base,deck),gap=deck.find(i=>!solid.has(i));
   if(gap!=null)error(0,L(name(gap)+' 车架有断点，沿边或上下接起来。','Connect deck '+name(gap)+' by a side or vertical face.'),'deck',gap)
  }
  const rows=[...new Set(wheels.map(Z))].sort((a,b)=>a-b);
  for(const z of rows){
   const row=wheels.filter(i=>Z(i)===z).sort((i,j)=>X(i)-X(j));
   const full=row.length===2&&X(row[1])-X(row[0])>=2&&Array.from({length:X(row[1])-X(row[0])-1},(_,k)=>id(k+X(row[0])+1,z)).every(i=>b[i]?.deck);
   if(!full){error(0,L('第 '+(z+1)+' 行要左右车轮，中间铺满车架。','Row '+(z+1)+' needs two wheels with deck between.'),'wheel',row[0]);continue}
   spans.push(row)
  }
  if(rows.length<2||rows.at(-1)-rows[0]<2)error(0,L('前后各一对轮，至少隔开一行。','Add front and rear wheel pairs at least two rows apart.'),'wheel');
  if(!at(b,'seat').length)error(0,L('需要驾驶座和方向盘。','Fit a steering cockpit.'),'seat');
  const motor=at(b,'motor')[0],out=at(b,'out')[0],axle=cells.find(i=>axleAt(b[i]));
  if(motor==null)error(1,L('放一台动力核心，顶部是进料位。','Fit the motor. Its inlet is on top.'),'motor');
  else{
   if(!b[motor].inlet)error(1,L('在核心 '+name(motor)+' 上装进料口。','Fit the inlet on '+name(motor)+'.'),'inlet',motor);
   if(out==null||!near(motor,out))error(1,L('输出口要紧贴核心 '+name(motor)+' 的一面。','Output must touch a face of '+name(motor)+'.'),'out',motor)
  }
  const rear=spans.find(([a])=>Z(a)===rows.at(-1)),lane=rear?deck.filter(i=>!Y(i)&&Z(i)===Z(rear[0])&&X(i)>X(rear[0])&&X(i)<X(rear[1])):[];
  const socket=lane.find(i=>gear(b[i].part)||b[i].part==='shaft')??lane.find(i=>!b[i].part&&b[i].bin===undefined);
  if(!lane.includes(axle)){
   if(axle!=null)error(1,L('先拆 '+name(axle)+' 的驱动桥，再放到最后一对轮之间。','Move the axle at '+name(axle)+' between the rear wheels.'),'erase',axle);
   else if(socket!=null)error(1,L('选驱动桥，点 '+name(socket)+' 接后轮。可与齿轮或轴共格。','Fit the drive axle at '+name(socket)+'. It can share a gear or shaft.'),'axle',socket);
   else error(1,L('后轮之间留一格装驱动桥，也可装在齿轮或轴上。','Fit an axle between the rear wheels, on a gear, shaft or bare deck.'),'axle',rear?.[0])
  }
  const gears=cells.filter(i=>gear(b[i]?.part)),{links,spin,path,train,fault}=route(b,out,axle);
  const pair=train[0]||[],power=pair.map(i=>gear(b[i].part));
  if(gears.length<2)error(2,L('需要一对相邻的齿轮，齿数合计 40。','Add adjacent gears totaling 40 teeth.'),'small');
  else if(!train.length||axle!=null&&!path.length){
   if(fault){
    const [a,j]=fault,tag=name(a)+' ↔ '+name(j);
    if(gear(b[a].part)&&gear(b[j].part)){
     const mismatch=axis(b[a])!==axis(b[j]);
     error(2,tag+L(mismatch?' 齿轮轴向不同，点齿轮调整朝向。':' 齿数之和要等于 40。',mismatch?' Match both gear axes.':' Use 40 teeth in total.'),mismatch?b[j].part:'erase',j)
    }else error(2,tag+L(' 轴向不通，改用自动轴转弯。',' Select Auto shaft for a corner.'),'shaft',b[j].part==='shaft'?j:a)
   }else if(!path.length&&axle!=null)error(2,L('用传动轴把齿轮接到 '+name(axle)+' 驱动桥，允许跨层。','Bridge the gears to the axle at '+name(axle)+' with shafts.'),'shaft',axle);
   else error(2,L('输出口到后轮的路线要经过一对啮合齿轮。同轴叠放只传递转速。','Route power through a meshed pair. Stacking along the axle only relays rotation.'),'mid')
  }
  const connected=path.filter(i=>b[i].part==='shaft');
  const flow=[...(motor==null?[]:[motor]),...(path.length?path:out==null?[]:[out,...links.map(e=>e[1])])];
  if(!bins.length)error(3,L('在进料口旁放储能箱，可往上叠。','Place storage by the inlet or above it.'),'bin');
  else if(motor==null||!b[motor].inlet||flood(motor,bins).size!==bins.length+1)error(3,L('所有箱格都要沿面连到进料口。','Connect storage cells to the inlet by faces.'),'bin');
  if(!fuel)error(3,L(bins.length?'点 '+name(bins[0])+' 储能箱装填爆能块。':'选爆能块，再点箱格装填。',bins.length?'Load a charge into storage '+name(bins[0])+'.':'Load a charge into storage.'),'crystal',bins[0]);
  const tool=tools.findIndex(t=>at(b,t).length)+1;
  const ratio=path.length&&train.length?1/Math.abs(spin[axle]):power.length?power[1]/power[0]:1;
  const top=Math.max(0,...cells.map(Y));
  const source=out!=null&&motor!=null&&near(out,motor);
  const driving=!!(source&&lane.includes(axle)&&path.length&&train.length);
  return {source,driving,armor,deck,wheels,bins,fuel,mass,issues,pair,power,flow,spans,connected,tool,ratio:Math.min(64,Math.max(1/64,ratio)),motor,axle,rows,top,links,spin,train,socket,rear}
 }
 function place(b,i,t,L,orientation='auto'){
  const no=(z,e)=>({error:L(z,e)});
  if(!inside(i))return no('已到建造范围边界。','Outside the build volume.');
  const a=b[i]||{},c={...a};
  const upperLevel=Y(i)>0;
  if(upperLevel&&!a.deck){
   if(!around(i).some(j=>b[j]?.deck))return no('接触下方或旁边的车架才能搭建。','Build against a deck below or beside this cell.');
   if(equip.includes(t)||t==='bin')c.deck=true
  }
  if(t==='armor'){
   if(c.wheel)return no('车轮不能加装护板。','Choose a deck tile, not a wheel.');
   if(c.armor)delete c.armor;
   else{
    if(list(b,'armor').length>=maxArmor)return no('护板已满。点蓝色护板可换回普通板。','Guard limit reached. Tap a blue tile to free a slot.');
    c.deck=true;c.armor=true
   }
  }else if(t==='erase'){
   if(c.bridge)delete c.bridge;
   else if(c.bin>0)c.bin--;
   else if(c.bin!==undefined)delete c.bin;
   else if(c.inlet)delete c.inlet;
   else if(c.part){delete c.part;delete c.axis}
   else if(c.armor)delete c.armor;
   else if(c.deck||c.wheel){const out={...b};delete out[i];return {out}}
   else return no('这里是空的。','Empty cell.')
  }else if(lower.includes(t)){
   if(a.deck||a.wheel)return no('此格已占用。','Occupied cell.');
   if(t==='wheel'){
    if(upperLevel)return no('车轮要落地，请切回第 1 层。','Wheels belong on layer 1.');
    if(!around(i).some(j=>along(i,j)==='x'&&b[j]?.deck))return no('轮胎要贴在车架左侧或右侧的空格。','Place wheels to the left or right of the deck.');
    if(list(b,'wheel').some(j=>X(i)===X(j)&&Math.abs(Z(i)-Z(j))===1))return no('车轮相碰，请隔开一行。','Leave one row between tires.')
   }
   c[t]=true
  }else if(t==='crystal'){
   if(c.bin===undefined)return no('点已搭好的储能箱装填。','Tap an existing storage cell.');
   if(c.bin>=4)return no('这格满了，继续扩容或换一格。','Full. Expand or use another cell.');
   c.bin++
  }else if(t==='inlet'){
   if(c.part!=='motor'||c.inlet)return no('点动力核心顶部装进料口。','Tap the motor to install its inlet.');
   c.inlet=true
  }else if(t==='bin'){
   if(!c.deck||c.bin!==undefined||c.part)return no('箱格要装在空车架上。','Storage needs a clear deck cell.');
   c.bin=0
  }else if(t==='axle'){
   if(upperLevel||!c.deck||c.bin!==undefined||c.part&&!gear(c.part)&&c.part!=='shaft')return no('驱动桥装在第 1 层的空板、齿轮或传动轴上。','Fit the axle on layer 1 on a gear, shaft or clear deck.');
   if(ids(b).some(j=>axleAt(b[j])))return no('已有驱动桥，先拆下它。','Remove the existing drive axle first.');
   if(c.part)c.bridge=true;else c.part=t
  }else if(equip.includes(t)){
   const rotary=!!gear(t)||t==='shaft';
   if(rotary&&c.part==='axle'){delete c.part;c.bridge=true}
   if(!c.deck||c.bin!==undefined||c.part&&!(rotary&&c.part===t))return no('先铺车架，再点空车架放零件。','Choose a free deck cell.');
   if(tools.includes(t)&&tools.some(u=>at(b,u).length))return no('已有挂件，先拆下再换。','Remove the existing attachment first.');
   if(!rotary&&at(b,t).length)return no('此部件只能装一个。','Only one per chassis.');
   if(rotary){
    const next=axes.includes(orientation)?orientation:gear(t)?'y':'auto';
    if(c.part===t&&axis(c)===next)return no('已是此朝向，切换轴向后再点。','Select another axis first.');
    if(next==='auto')delete c.axis;else c.axis=next
   }
   c.part=t
  }else return no('未知部件','Unknown part');
  return {out:{...b,[i]:c}}
 }
 function valid(b){
  if(!b||typeof b!=='object'||Array.isArray(b))return false;
  const allowed=['wheel','deck','part','inlet','bin','armor','axis','bridge'];
  for(const [k,c] of Object.entries(b)){
   if(!inside(+k)||String(+k)!==k||!c||typeof c!=='object'||Array.isArray(c)||Object.keys(c).some(t=>!allowed.includes(t)))return false;
   if(c.wheel===true){if(Y(+k)||Object.keys(c).length!==1)return false;continue}
   if(c.deck!==true||c.wheel!==undefined||c.part!==undefined&&!equip.includes(c.part))return false;
   if(c.inlet!==undefined&&(c.inlet!==true||c.part!=='motor')||c.armor!==undefined&&c.armor!==true)return false;
   if(c.bin!==undefined&&(c.part||!Number.isInteger(c.bin)||c.bin<0||c.bin>4))return false;
   const rotary=gear(c.part)||c.part==='shaft';
   if(c.axis!==undefined&&(!rotary||!axes.includes(c.axis)))return false;
   if(c.bridge!==undefined&&(!rotary||c.bridge!==true)||axleAt(c)&&Y(+k)>0)return false
  }
  return list(b,'armor').length<=maxArmor&&ids(b).filter(i=>axleAt(b[i])).length<=1&&['motor','out','seat'].every(t=>at(b,t).length<=1)&&tools.reduce((a,t)=>a+at(b,t).length,0)<=1
 }
 return {maxArmor,range,X,Y,Z,id,move,sizes,W,D,H,inside,ids,sizeFor,along,name,near,around,list,at,gear,axes,axis,tools,equip,upper,lower,sample,audit,place,valid}
})();
