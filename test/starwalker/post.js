'use strict';
// The map accepts deliveries to any marked location. Keep only route progress in the save.
// Each dive locks a predicted intercept, so changing course after the flash is a real dodge.
let mailDive=null;
function buildPost(s,g){
 // The centre line stays clear in both directions. Doorsteps face the courier.
 const keep=group(scene);
 for(const side of [-1,1]){
  for(let n=0;n<3;n++){
   const x=s.x+10-n*12,z=s.z+side*(9+n*2);
   if(n===1)parish.queue(keep,'cottage',x,z,side>0?PI:0,1.06,2);
   else parish.queue(keep,'tower',x,z,10+n*2.4,2.73,n===2)
  }
 }
 parish.settle(keep);s.houses=keep;
 const hall=group(g,-8,0,0);
 parish.portal(hall,s.x-8,s.z,4.9,1.31,PI/2);
 brocade.pair(hall,5.42,5.85,2.12,4.48,3);
 s.spinner=group(g,-7.1,9,0);
 const fan=inkwork.buffer();
 for(let k=0;k<6;k++){
  const a=k*PI/3;
  mantles.quill(fan,!(k%2),(v,x,y,z)=>{
   const r=y+1.19;
   v.push(z+.4*x,r*cos(a)-x*sin(a),r*sin(a)+x*cos(a))
  })
 }
 inkwork.surface(s.spinner,fan,'companions');
 const pivot=group(s.spinner);pivot.rotation.z=PI/2;
 hearthArt.medallion(pivot,.54,0);
 hearthArt.medallion(g,3.25,.08)
}
function birdArt(hostile){
 const root=group(scene),body=group(root),wings=[];
 mantles.bird(root,'pigeon',hostile);
 for(const k of [-1,1]){
  const g=group(root,k*.23,.09,0);wings.push({k,g});mantles.feathers(g,k,false,hostile)
 }
 if(!hostile){
  const bag=inkwork.buffer();
  inkwork.wrap(bag,[[-.56,.27,.106,823,1280,1339],[-.53,.345,.153,819,1279,1340],[-.31,.341,.18,796,1277,1339],[-.1,.322,.133,775,1276,1335],[-.089,.304,0,772,1276,1334]],2,16,
   (v,x,y,z)=>v.push(Math.sign(x)*Math.pow(Math.abs(x),.77)*.8,y+.11*x,z+.41));
  inkwork.surface(body,bag,'companions')
 }
 root.visible=false;return {root,wings}
}
const courier=birdArt(false),rook=birdArt(true),sight=ring(scene,glow(0xff9868),0,0,0,1.52,.048);
sight.visible=false;sight.rotation.x=-PI/2;
const plumage=group(scene);
{
 const b=inkwork.buffer();
 for(let j=0;j<12;j++){
  const a=j*TAU/12;
  mantles.quill(b,!!(j%2),(v,x,y,z)=>{
   const u=x-.24*y,r=1.52+z;
   v.push(r*sin(a)+u*cos(a),y,r*cos(a)-u*sin(a))
  },1.23)
 }
 inkwork.surface(plumage,b,'companions');plumage.visible=false
}
function wingGuard(){
 if(!progress.wings||P.quillCd>0||P.diving||race||linkTrial||duel)return;
 P.quill=1.16;P.inv=Math.max(P.inv,1.16);P.quillCd=9;P.folds=0;
 P.vy=Math.max(P.vy,5.5);P.surf=1.18;
 pulse(P,0xffeaad,2.12,.32);beep(502,.32,'sine',951)
}
function dropMail(){
 mailDive=null;progress.mail=null;rook.root.visible=courier.root.visible=sight.visible=false
}
function mailMap(s){
 const btn=$('mail'),m=progress.mail;
 btn.hidden=!m&&(flat(P,s)<100||mapUnsafe());
 if(m){
  $('warp').disabled=$('recall').disabled=true;
  $('markPin').hidden=true;
  $('tip').textContent='送往 '+sites[m.id].name+' · 封蜡 '+m.seals+'/3。送达或取消后可传送。';
  btn.textContent='取消捎信';btn.onclick=()=>{dropMail();persist();showMap()};return
 }
 const info=progress.letters?.[s.id];
 btn.textContent='捎信'+(info?' · 最佳 '+info.stars+'/3':'');
 btn.onclick=()=>beginMail(s)
}
function beginMail(s){
 if(mapUnsafe()||progress.mail||flat(P,s)<100)return;
 const length=flat(P,s);
 progress.mail={id:s.id,seals:3,length,next:length-Math.min(52,.34*length),count:0,parried:0};
 if(flat(P,postHouse)<7&&!finished(postHouse))finish(postHouse);
 returnGame=null;resume();persist();chime();
 say('飞信 · '+s.name+'　临近时格挡或侧移躲过猎鸦',3.3)
}
function visitPost(){
 if(progress.mail){showMap();return}
 const routes=[sites.find(s=>s.area===violetHills&&s.z===180),caravan,ranch];
 panel('绯羽林道 · 已送 '+(progress.deliveries||0)+' 封','飞羽邮馆',
  '选一条邮路，或在地图上给任意相距百米的地点捎信。猎鸦俯冲时横移、跳起，或者在最后半秒按格挡。\n\n保住至少一枚封蜡就能解锁羽盾，飞信进度会随游戏保存。途中若想传送，先在地图上取消捎信。',
  [['离开',resume],...routes.map(s=>[s.name+' · '+Math.round(flat(P,s))+'米',()=>beginMail(s)]),['自选地点',showMap]])
}
function mailAlert(){
 return '猎鸦 '+mailDive.left.toFixed(1)+' 秒 · '+(mailDive.left<.5?(touch?'点格挡！':'按 K 格挡！'):'准备横移或跳跃')
}
function receiveMail(s,m){
 const stars=m.seals,first=!progress.wings;
 const results=progress.letters??={};
 results[s.id]={stars:Math.max(stars,results[s.id]?.stars||0),n:(results[s.id]?.n||0)+1};
 progress.deliveries=(progress.deliveries||0)+1;
 if(stars)progress.wings=true;
 if(s===tracked)tracked=null;
 if(stars===3){P.st=maxmp();progress.lifts=Math.min(finished(eyrie)?2:1,progress.lifts+1)}
 P.wind=Math.max(P.wind,stars*15);dropMail();pulse(P,plumeGold,3,.38);persist();chime();
 say((stars?'送达 · 封蜡 '+stars+'/3':'信件受损 · 再试一次')+(first&&stars?'　学会羽盾 · 跳起时格挡':stars===3?'　乘岚充能，疾行 45 秒':stars?'　疾行 '+stars*15+' 秒':''),3.5)
}
function mailStep(dt){
 const m=progress.mail;if(!m)return;
 const s=sites[m.id],d=flat(P,s);
 if(race||linkTrial||spar||duel||tether||P.diving||returnGame||skyChase?.lesson){mailDive=null;return}
 if(d<10&&Math.abs(P.y-s.y)<6){receiveMail(s,m);return}
 if(soaring){mailDive=null;return}
 if(!mailDive){
  if(d>m.next||d<16||active.some(e=>visible(e)&&flat(P,e)<24))return;
  const side=(m.id+m.count++)%2?1:-1;
  mailDive={left:1.84,side,x:P.x+sin(yaw)*13+cos(yaw)*side*9,y:P.y+10,z:P.z-cos(yaw)*13+sin(yaw)*side*9};
  beep(928,.28,'triangle',430);return
 }
 const q=mailDive;q.left-=dt;
 if(!q.lock&&q.left<.65){
  const v=moveVec(),speed=P.mounted?P.pace:P.jet?34:P.wind?19.98:13.5;
  const x=P.x+v.x*speed*.62,z=P.z+v.z*speed*.62;
  q.lock={x,z,y:ground(x,z)+1};q.origin={x:q.x,y:q.y,z:q.z};
  beep(550,.17,'triangle',900)
 }
 if(q.left<=0){
  const guard=P.quill>0||q.guarded;
  const dodge=flat(P,q.lock)>2.42||P.y-ground(P.x,P.z)>1.35||P.roll>0;
  if(guard){
   m.seals=Math.min(3,m.seals+1);m.parried++;P.wind=Math.max(P.wind,6);arc(point(P),q,plumeBlue);
   say('挡开猎鸦 · 封蜡 '+m.seals+'/3',1.3)
  }else if(dodge)say('避开俯冲',.75);
  else{m.seals=Math.max(0,m.seals-1);say('丢失封蜡 · '+m.seals+'/3',1.1)}
  burst(q.lock,guard||dodge?plumeBlue:0xff754e);
  m.next=d-124-(s.id+m.count*23)%69;mailDive=null;persist()
 }
}
function drawPost(){
 const m=progress.mail,d=mailDive,out=!!m&&!rally&&!flight&&!spar&&!duel;
 plumage.visible=P.quill>0;
 if(plumage.visible){plumage.position.set(P.x,P.y+1,P.z);plumage.rotation.y=clock*3.6}
 courier.root.visible=out;rook.root.visible=out&&!!d&&!soaring;sight.visible=false;
 if(!out)return;
 const a=yaw,p=courier.root;
 p.scale.setScalar(.6);
 p.position.set(P.x-2.4*cos(a)+.42*sin(a),P.y+2.45+(P.mounted?1:0)+.17*sin(4*clock),P.z-2.4*sin(a)-.42*cos(a));p.rotation.y=-a;
 for(const {k,g} of courier.wings)g.rotation.z=k*(.14+.55*sin(clock*13));
 if(!d||soaring)return;
 if(!d.lock){
  d.x=P.x+sin(a)*13+cos(a)*d.side*9;d.z=P.z-cos(a)*13+sin(a)*d.side*9;
  d.y=Math.max(P.y+5.3,ground(d.x,d.z)+3)+.58*cos(clock*4)
 }else{
  const k=clamp(1-d.left/.65,0,1);
  for(const ax of ['x','y','z'])d[ax]=mix(d.origin[ax],d.lock[ax],k);
  d.y+=sin(PI*k)*1.5;
  sight.visible=true;sight.position.set(d.lock.x,d.lock.y-.56,d.lock.z);
  sight.scale.setScalar(2.51-k*.86);sight.material=glow(d.guarded?plumeBlue:0xff824a)
 }
 const b=rook.root;b.position.set(d.x,d.y,d.z);b.scale.setScalar(1.33);
 b.rotation.set(d.lock?-.51:.12,-heading(d,d.lock||P),-.21*d.side,'YXZ');
 for(const {k,g}of rook.wings)g.rotation.z=k*.44*sin(clock*12)
}
