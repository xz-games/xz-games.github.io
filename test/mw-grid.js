'use strict';
// Seven columns, nine rows. Deck, equipment and upper storage are independent.
const GridKit=(()=>{
 const maxArmor=4,N=63,range=Array.from({length:N},(_,i)=>i),X=i=>i%7,Z=i=>Math.floor(i/7),name=i=>'ABCDEFG'[X(i)]+(Z(i)+1);
 const near=(i,j)=>Math.abs(X(i)-X(j))+Math.abs(Z(i)-Z(j))===1;
 const around=i=>range.filter(j=>near(i,j));
 const list=(b,t)=>range.filter(i=>b[i]?.[t]);
 const at=(b,t)=>range.filter(i=>b[i]?.part===t);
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
  const connected=new Set([start]);
  for(const i of connected)for(const j of group)if(near(i,j))connected.add(j);
  return connected
 }
 function audit(b,L){
  const armor=list(b,'armor'),deck=list(b,'deck'),wheels=list(b,'wheel'),bins=range.filter(i=>b[i]?.bin!==undefined);
  const fuel=bins.reduce((n,i)=>n+b[i].bin,0),mass=deck.length+2*wheels.length+range.filter(i=>b[i]?.part).length*2+bins.length*2+fuel*.25;
  let issues=[],power=[],pair=[],flow=[],spans=[],connected=[];
  const error=(group,text)=>issues.push({group,text});
  if(!deck.length)error(0,L('点空格铺车架，给各部件留出位置。','Tap cells to lay a connected chassis.'));
  else if(flood(deck[0],deck).size!==deck.length)error(0,L('车架有断点，沿边接起来。','Connect the separate deck sections edge to edge.'));
  const rows=[...new Set(wheels.map(Z))].sort((a,b)=>a-b);
  for(const z of rows){
   const row=wheels.filter(i=>Z(i)===z);
   if(row.length!==2||X(row[1])-X(row[0])<2||!range.filter(i=>i>row[0]&&i<row[1]).every(i=>b[i]?.deck)){
    error(0,L('第 '+(z+1)+' 行需要左右车轮，中间铺满车架。','Row '+(z+1)+' needs two wheels with deck between.'));continue
   }
   spans.push(row)
  }
  if(rows.length<2||rows.at(-1)-rows[0]<2)error(0,L('前后各一对轮，至少隔开一行。','Add front and rear wheel pairs at least two rows apart.'));
  if(!at(b,'seat').length)error(0,L('需要驾驶座和方向盘。','Fit a steering cockpit.'));
  const motor=at(b,'motor')[0],out=at(b,'out')[0],axle=at(b,'axle')[0];
  if(motor==null)error(1,L('放一台动力核心，顶部是进料位。','Fit the motor. Its inlet is on top.'));
  else{
   if(!b[motor].inlet)error(1,L('在核心 '+name(motor)+' 顶部装进料口。','Fit the inlet on '+name(motor)+'.'));
   if(out==null||!near(motor,out))error(1,L('输出口要紧贴核心的一条边。','The output must share an edge with the motor.'));
  }
  if(axle==null||!spans.some(([a,c])=>Z(a)===rows.at(-1)&&a<axle&&axle<c))error(1,L('驱动桥要放在最后一对轮之间。','Set the drive axle between the rearmost wheels.'));
  const gears=range.filter(i=>gear(b[i]?.part)),shafts=at(b,'shaft');
  if(gears.length!==2)error(2,L('选两个相邻的齿轮，主动轮贴输出口。','Place two adjacent gears, first next to the output.'));
  else if(!near(...gears)||!gears.some(i=>near(i,out)))error(2,L('主动轮贴输出口，从动轮紧靠主动轮。','Connect output → driver → driven, edge to edge.'));
  else{
   pair=gears[0]!==undefined&&near(out,gears[0])?gears:gears.slice().reverse();
   power=pair.map(i=>gear(b[i].part));
   if(power[0]+power[1]!==40)error(2,L('轴距固定，齿数之和必须是 40。','Fixed spacing requires 40 teeth in total.'));
   flow=[motor,out,...pair];
   if(shafts.length&&axle!=null){
    const last=pair[1],queue=[[last]],seen=new Set([last]);
    for(const path of queue){
     let end=path.at(-1);
     if(end!==last&&near(end,axle)){connected=path.slice(1);break}
     for(const j of shafts)if(!seen.has(j)&&near(end,j)){seen.add(j);queue.push([...path,j])}
    }
   }
   if(!connected.length)error(2,L('用至少一节传动轴连接从动轮和驱动桥。','Bridge the driven gear to the axle with one or more shaft cells.'));
   else if(connected.length!==shafts.length)error(2,L('移除多余的轴段，保留一条连续路线。','Remove unused shaft segments to leave one path.'));
   flow.push(...connected,axle)
  }
  if(!bins.length)error(3,L('在进料口旁放储能箱，继续拼接可扩容。','Add a storage cell beside the inlet. Join more for capacity.'));
  else if(motor==null||!b[motor].inlet||flood(motor,bins).size!==bins.length+1)error(3,L('所有箱格都要沿边连到进料口。','Join all storage cells to the inlet by edges.'));
  if(!fuel)error(3,L('选爆能块，再点箱格装填。','Select charge, then tap a storage cell to load.'));
  const tool=tools.findIndex(t=>at(b,t).length)+1;
  const r=power.length?power[1]/power[0]:1;
  return {armor,deck,wheels,bins,fuel,mass,issues,pair,power,flow,spans,connected,tool,ratio:r,motor,axle,rows}
 }
 function place(b,i,t,L){
  const a=b[i]||{},c={...a};
  const no=(z,e)=>({error:L(z,e)});
  if(t==='armor'){
   if(c.wheel)return no('车轮不能加装护板。','Choose a deck tile, not a wheel.');
   if(c.armor)delete c.armor;
   else{
    if(list(b,'armor').length>=maxArmor)return no('护板已满。点蓝色护板可换回普通板。','Guard limit reached. Tap a blue tile to free a slot.');
    c.deck=true;c.armor=true
   }
  }else if(t==='erase'){
   if(c.bin>0)c.bin--;
   else if(c.bin!==undefined)delete c.bin;
   else if(c.inlet)delete c.inlet;
   else if(c.part)delete c.part;
   else if(c.armor)delete c.armor;
   else if(c.deck||c.wheel){const out={...b};delete out[i];return {out}}
   else return no('这里是空的。','Empty cell.')
  }else if(lower.includes(t)){
   if(a.deck||a.wheel)return no('此格已占用，先用拆除。','Occupied. Remove the old part first.');
   if(t==='wheel'){
    if(!around(i).some(j=>Z(j)===Z(i)&&b[j]?.deck))return no('轮胎要贴在车架左侧或右侧的空格。','Place wheels on empty cells left or right of a deck.');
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
   if(!c.deck||c.bin!==undefined||c.part)return no('箱格要装在空车架上方。','Storage needs a clear deck cell.');
   c.bin=0
  }else if(equip.includes(t)){
   if(!c.deck||c.part||c.bin!==undefined)return no('先铺车架，再点空车架放零件。','Choose a free deck cell.');
   if(gear(t)&&range.filter(j=>gear(b[j]?.part)).length>=2)return no('已有两个齿轮，先拆掉一个。','Remove a gear before fitting another.');
   if(tools.includes(t)&&tools.some(u=>at(b,u).length))return no('已有挂件，先拆下再换。','Remove the existing attachment first.');
   if(!gear(t)&&t!=='shaft'&&at(b,t).length)return no('此部件只能装一个。','Only one per chassis.');
   c.part=t
  }else return no('未知部件','Unknown part');
  return {out:{...b,[i]:c}}
 }
 function valid(b){
  if(!b||typeof b!=='object'||Array.isArray(b))return false;
  if(!Object.entries(b).every(([key,c])=>range.includes(+key)&&String(+key)===key&&c&&Object.keys(c).every(k=>['wheel','deck','part','inlet','bin','armor'].includes(k))&&
    (c.wheel===true?Object.keys(c).length===1:c.deck===true&&(c.armor===undefined||c.armor===true)&&(!c.part||equip.includes(c.part))&&(!c.inlet||c.part==='motor')&&(c.bin===undefined||(!c.part&&Number.isInteger(c.bin)&&c.bin>=0&&c.bin<=4)))))return false;
  return list(b,'armor').length<=maxArmor&&['motor','out','seat','axle'].every(t=>at(b,t).length<=1)&&tools.reduce((a,t)=>a+at(b,t).length,0)<=1&&range.filter(i=>gear(b[i]?.part)).length<=2
 }
 return {maxArmor,range,X,Z,name,near,around,list,at,gear,tools,equip,upper,lower,sample,audit,place,valid}
})();
