'use strict';
// The escort can be left and rejoined at any time. Progress is measured on the road, not by elapsed time.
const wagon={x:caravan.x,z:3.2,y:0,name:'流砂商队',moving:false,rest:0};
function resetWagon(){
 const x=Number.isFinite(progress.wagonX)?progress.wagonX:caravan.x;
 wagon.x=finished(caravan)?sandEnd:clamp(x,sandEnd,caravan.x);
 wagon.y=ground(wagon.x,wagon.z);wagon.moving=false;wagon.rest=0
}
function buildRoad(g,b){
 for(let i=0;i<6;i++){
  const x=-40*i,high=i===5?8.4:i===0?6.4:3;
  for(let k of [-1,1]){
   const z=k*(i%5?16:8.5),y=ground(x+caravan.x,z)-caravan.y;
   tube(b,0x492747,x,y+high*.48,z,.36,.23,high*1.06,6);
   put(b,gemGeo,0xffd056,x,y+high,z,.46,.8,.46);
   solid(x+caravan.x,z,.32,high+.5);
   if(i%5===0){
    box(b,0x70234d,x-1.52,y+high-1.64,z,3,2.34,.13);
    box(b,gold,x-1.52,y+high-2.52,z,3,.18,.15);
    put(b,gemGeo,0xfdd88b,x-1.52,y+high-1.4,z,.67,.69,.22)
   }
  }
 }
 const village=group(scene);caravan.houses=village;
 for(let k of [-1,1]){
  house(village,sandEnd-6,k*12,k===1?PI:0,badland.roof,1.35);
  spire(village,sandEnd-14,k*20,18,2.06,0x336676)
 }
 parish.settle(village);
 const root=wagon.g=group(g),body=group(root);
 box(body,leather,0,.91,0,4.3,.41,2.41);
 box(body,0x3d5361,.29,1.66,0,3.13,1.29,2.14);
 for(const k of [-1,1]){
  for(const j of [-1,1]){
   tube(body,bronze,j*1.7,1.96,k*1.05,.09,.09,2.41,6);
   stone(body,0xffbd48,j*1.7,2.9,k*1.05,.17)
  }
  box(body,0xffbc51,0,1.58,k*1.116,3.79,.08,.067);
  put(body,gemGeo,gold,.32,1.63,k*1.18,.36,.51,.144)
 }
 for(let i=-3;i<=3;i++){
  const k=i*.34;
  box(body,i%2?0xe66838:0xffd577,0,3.31-k*k*.42,k,4.68,.16,.431).rotation.x=k*.71;
  if(i!==3&&i!==-3)box(body,0x72273c,1.86,2.18,k,.12,1.55,.36)
 }
 merge(body);
 wagon.wheels=[];
 for(let k of [-1,1])for(let j of [-1,1])wagon.wheels.push(cog(root,j*1.39,.66,k*1.27,.59));
 const driver={area:badland,element:3};mage(root,driver);
 driver.npc.scale.setScalar(.68);driver.npc.rotation.y=-PI/2;
 driver.npc.position.set(-1.65,1.07,0);wagon.driver=driver;
 wagon.light=put(root,gemGeo,basic(0x8fffdf),0,4.45,0,.27,.51,.27)
}
function caravanBlock(){
 return roadCamps.find(s=>!finished(s)&&s.x+18>=wagon.x-.05)
}
function escortNear(){return progress.escort&&!finished(caravan)&&flat(P,wagon)<54}
function wagonHint(){
 if(!progress.escort)return (touch?'互动':'E')+' · 和驭砂人同行，学习引燃术';
 const block=caravanBlock();
 if(block)return block.name+'挡路 · 先用森息缠根，再用烬火引燃';
 if(flat(P,wagon)>20)return '商队在等你 · 回到二十米内';
 return '护送商队 · 还剩 '+Math.ceil(wagon.x-sandEnd)+' 米'
}
function wagonPose(t){
 const {g,light,driver}=wagon;
 g.position.set(wagon.x-caravan.x,wagon.y-caravan.y+.054*sin(t*(wagon.moving?12:3)),wagon.z);
 for(const w of wagon.wheels)w.rotation.z=(caravan.x-wagon.x)/.63;
 light.visible=!finished(caravan);light.rotation.y=t*2;
 light.material.color.setHex(caravanBlock()?0xff6933:0x9ffddd);
 driver.cast.rotation.z=t*2.1;
 driver.npc.rotation.y=!wagon.moving&&flat(P,wagon)<12?Math.atan2(P.x-wagon.x+1.65,P.z-wagon.z):-PI/2
}
function beginEscort(){
 if(progress.escort){tracked=caravan;tell(wagonHint());persist();return}
 if(flat(P,wagon)>7){tell('靠近车上的驭砂人');return}
 panel('鸣砂古道','驭砂人 · 织焰','西边驿站在等这批药材。前面有两处伏兵，帮我打开通路。\n\n先用森息缠住敌人，趁根须还在时以烬火命中，火焰会沿着根须传给周围的敌人。\n\n我能用魔法帮你恢复生命。走远了，我就在原处等你。',[['学会引燃并出发',()=>{
  progress.escort=true;tracked=caravan;warnTime=0;persist();resume();chime();say('引燃术 · 森息后接烬火',2.3)
 }],['稍后再来',resume]])
}
function escortTick(dt){
 if(Math.abs(P.x-wagon.x)<2.57&&Math.abs(P.z-wagon.z)<1.69&&P.y<wagon.y+3.43){
  P.z=wagon.z+(P.z<wagon.z?-1.71:1.71)
 }
 if(!progress.escort||finished(caravan))return;
 const dist=flat(P,wagon),block=caravanBlock();
 wagon.moving=dist<=20&&!block;
 if(dist>54)return;
 if(wagon.moving){
  const stop=roadCamps.find(s=>!finished(s));
  const limit=stop?stop.x+18:sandEnd;
  const v=P.mounted?23:clamp(13.2+(wagon.x-P.x)*.66,7,19);
  progress.wagonX=wagon.x=Math.max(limit,wagon.x-dt*v);
  wagon.y=ground(wagon.x,wagon.z);
  if(wagon.x===limit){
   if(!stop){finish(caravan);pulse(wagon,gold,5,.37);wagon.moving=false}
   else{persist();tell(stop.name+' · 清除拦路的敌人',2)}
  }
 }
 wagon.rest-=dt;
 if(wagon.rest<=0&&dist<18&&P.hp<maxhp()){
  P.hp=Math.min(maxhp(),P.hp+9);wagon.rest=4.25;
  arc({x:wagon.x,y:wagon.y+2.48,z:wagon.z},point(P),0x8dffa0);pulse(P,0x8affda,1.51,.32)
 }
}
function ignite(origin){
 if(!progress.escort||origin.root<=0||origin.flareCd>0)return;
 const r=finished(caravan)?10:8;
 let n=0;
 for(const e of active){
  if(!visible(e)||flat(origin,e)>r||Math.abs(origin.y-e.y)>4)continue;
  e.flareCd=1.61;e.root=0;e.burn=2.9;e.ember=.4;
  if(e!==origin)arc(point(origin),point(e),0xff9946);
  strike(e,(e===origin?22:16)*might());n++
 }
 pulse(origin,0xffad55,r,.43);beep(198,.21,'triangle',56);say('引燃 · '+n+' 连锁',.91)
}
