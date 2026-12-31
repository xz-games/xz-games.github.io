'use strict';
function nearest(list,x,z,r){
 let out=null;
 for(let i=0;i<list.length;i++){
  const p=list[i],d=hypot(x-p.x,z-p.z);
  if(d<r){r=d;out=p}
 }
 return out
}
const nearTown=(x,z,r=C.visit)=>nearest(S.villages,x,z,r);
const nearCamp=(x,z,r=C.visit)=>nearest(S.camps,x,z,r);
function town(i){
 return {x:C.towns[i][0],z:C.towns[i][1],i,stock:C.stock[i].slice(),cash:C.baseCash[i],trust:0,
  gift:0,sales:0,lost:0,cutoff:false,freed:false,ash:false,fire:0,job:0,deliveries:0,quote:0,defended:0,
  injured:0,raid:false,noMedic:false,robbed:false}
}
function price(v,i){
 if(i===5&&v.i!==2||i===4&&v.i!==1)return 0;
 let p=C.base[i]*(C.specialty[v.i]===i?.61:v.i===2?1.55:1.18);
 if(i===0||i===5)p*=1+v.injured*.64;
 if(v.cutoff&&i!==C.specialty[v.i])p*=1.6;
 if(i===6&&raining)p*=1.7;
 if(v.i===1&&i===1||v.i===0&&!i)p*=1.46;
 return max(1,round(p*(.89+1/max(1,v.stock[i]))/(1+.09*v.trust)))
}
function restock(v,caravan=false){
 if(v.ash||!v.cash||!v.sales)return;
 const budget=min(v.cash,v.sales),scale=min(2,budget/8);
 for(let i=0;i<9;i++){
  const n=C.stock[v.i][i];
  if(!n||v.cutoff&&!caravan&&C.specialty[v.i]!==i)continue;
  v.stock[i]=min(n*2,v.stock[i]+Math.ceil(n*.48*scale))
 }
 v.sales=0;v.cash-=floor(budget*.3);
 v.gift=min(v.trust,floor(budget/6));v.robbed=false;refresh=true
}
function consume(i,n=1){
 if(S.bag[i]<n)return false;
 S.bag[i]-=n;S.trip[i]=max(0,S.trip[i]-n);return true
}
function addGood(i,n=1){S.bag[i]+=n;S.trip[i]+=n}
function buy(v,i){
 if(v.blood)return false;
 const cost=v.gift&&i===C.specialty[v.i]?0:price(v,i);
 if(!v.stock[i]||S.coins<cost||v.ash)return false;
 if(!cost)v.gift--;
 v.stock[i]--;v.cash+=cost;v.sales+=cost;S.coins-=cost;addGood(i);refresh=true;return true
}
function requestJob(v){
 if(v.blood)return L('blood');
 const item=C.jobGoods[v.i];
 if(!v.job){v.job=1;v.quote=v.deliveries?v.cash:0;return L('accept')}
 if(!consume(item,2))return L('no');
 v.job=0;v.trust++;v.deliveries++;v.stock[item]+=2;
 const sum=v.cash;
 v.cash=0;S.coins+=sum;
 if(sum)return L('earn')+' · '+sum+' '+L('bank');
 if(v.stock[0]){v.stock[0]--;addGood(0);return L('goods')[0]}
 return L('relation')+' +1'
}
function defend(v){
 if(v.blood)return;
 const survivors=max(0,3-v.injured-v.lost);
 const reward=min(v.cash,round((v.cash/9+v.trust+1)*survivors));
 v.trust++;v.defended++;v.cash-=reward;S.coins+=reward;
 v.raid=false;if(!v.injured)v.gift+=min(1,survivors);
 toast(L('paid')+' · '+reward+' '+L('bank'))
}
function splice(a,l,glue,patch,tint){
 l.join=true;l.glue=glue;l.patch=patch;l.tint=tint;
 invalidate(a);tone(6,dist(a,H))
}
function broken(a,i){
 for(let n=a.log.length-1;n>=0;n--){
  const l=a.log[n];if(l.i===i&&!l.join&&!l.singe)return l
 }
 return null
}
function selfRepair(i,glue){
 const l=broken(H,i);if(!l)return false;
 const own=S.found[i]>0,good=glue?5:0;
 if(!S.bag[good]||!own&&!S.bag[8]&&!S.bag[1])return false;
 consume(good);
 if(own)S.found[i]--;else if(!consume(8))consume(1);
 splice(H,l,glue,!own,C.tapeTint[S.lastVillage]);return true
}
function startRepair(a,base){
 if(!a.hurt||base.noMedic||base.ash||a.repair||a.role==='boss'||!a.alive||base.patient)return false;
 const l=a.log.find(t=>!t.join&&!t.singe);if(!l)return false;
 const bag=base.stock,glue=l.i>=3&&bag[5]>0;
 const tape=glue?5:0;
 const own=a===H?S.found[l.i]:a.saved===l.i;
 if(!bag[tape]||!own&&!bag[8]&&!bag[1])return false;
 bag[tape]--;if(!own)bag[bag[8]?8:1]--;
 else if(a===H)S.found[l.i]--;else a.saved=-1;
 a.walk=false;a.swing=0;a.windup=false;a.repair=C.doctor+(4-a.hands-a.legs);
 a.order={i:l.n,base:base.i,foe:hostile(a),glue,patch:!own};
 base.patient=a.id;
 if(a===H)stopWalk();return true
}
function finishRepair(a){
 if(!a.order)return;
 const o=a.order,b=(o.foe?S.camps:S.villages)[o.base];
 b.patient=0;a.order=null;
 const l=a.log[o.i-1];
 if(!b.noMedic&&!b.ash&&l&&!l.join)splice(a,l,o.glue,o.patch,C.tapeTint[(o.base+(o.foe?l.n:0))%5])
}
function apply(i,side){
 if(i===0||i===5)return selfRepair(+side,i===5);
 if(i===2&&H[side])return false;
 if(i===4)return kindle(side);
 if(!consume(i))return false;
 if(i===2)H[side]=true;
 if(i===3)H.sharp=C.ink;
 if(i===1||i===6||i===7){H.skin=i===1?1:i-4;H.ply=1;H.fold=false}
 H.model=null;return true
}
function lostPack(){
 const pack=S.trip.slice();
 if(pack.some(Boolean)||S.found.some(Boolean)||S.flint){
  const p=dropItem(H.x,H.z,-1);p.pack=pack;p.found=S.found.slice();p.flint=S.flint;
  for(let j=0;j<9;j++)S.bag[j]-=pack[j];
  S.trip.fill(0);S.found.fill(0);S.flint=0
 }
}
// Scraps are not banked by the kill: they lie on the road until the hero goes
// and takes them, either with G near the heap or by tapping the heap itself.
function takeScrap(j){
 const p=S.loot[j];if(!p||!p.manual)return 0;
 const n=p.scrap||C.scrapDrop;
 S.scraps=(S.scraps||0)+n;S.loot.splice(j,1);
 toast(L('scrap')+' +'+n);tone(6,0);dirty=true;return n
}
function gather(){
 let n=0;
 for(let j=S.loot.length-1;j>=0;j--){
  const p=S.loot[j];
  if(!p.manual||S.time<p.ready||dist(H,p)>C.gather)continue;
  n+=p.scrap||C.scrapDrop;S.loot.splice(j,1)
 }
 if(n){S.scraps=(S.scraps||0)+n;toast(L('scrap')+' +'+n);tone(6,0);dirty=true}
 return n
}
function scrapNear(){
 for(let j=0;j<S.loot.length;j++){
  const p=S.loot[j];
  if(p.manual&&S.time>=p.ready&&dist(H,p)<=C.gather)return true
 }
 return false
}
function collect(){
 let village=nearTown(H.x,H.z);
 if(village){
  S.lastVillage=village.i;
  if(!S.inside){S.inside=true;S.trip.fill(0)}
 }else S.inside=false;
 for(let j=S.flags.length-1;j>=0;j--){
  const f=S.flags[j],d=dist(H,f);
  if(d>4)f.away=true;else if(f.away&&d<1)S.flags.splice(j,1)
 }
 for(let j=S.loot.length-1;j>=0;j--){
  let p=S.loot[j];if(p.manual||S.time<p.ready||dist(H,p)>C.loot)continue;
  if(p.pack){
   for(let i=0;i<9;i++)addGood(i,p.pack[i]);
   for(let i=0;i<5;i++)S.found[i]+=p.found[i];
   S.flint+=p.flint;toast(L('lost'))
  }else if(p.owner===H.id)S.found[p.part]++;
  else{addGood(p.i);toast(L('goods')[p.i]+' +1')}
  S.loot.splice(j,1);tone(6,0)
 }
}
function stateOf(v){
 return v.ash?4:v.raid?5:v.freed?3:v.robbed?1:v.cash>C.baseCash[v.i]?2:0
}
let tab=0,message='',noticeUntil=0;
function toast(t){
 if(paused){message=t;return}
 $('toast').textContent=t;noticeUntil=tick+C.flash
}
const btn=(k,s,on=false)=>'<button data-id="'+k+'" class="'+(on?'on':'')+'">'+s+'</button>';
const row=(s,v='')=>'<section><div>'+s+'</div>'+v+'</section>';
const title=s=>'<h3>'+s+'</h3>',hint=s=>'<small>'+s+'</small>';
// Tiny layered scraps for the same nine goods in both book tabs.
const stickers=[];
const sticker=i=>'<canvas class="scrap" aria-hidden="true" width="96" height="96" data-scrap="'+i+'"></canvas>';
function pasteStickers(){
 for(const el of book.querySelectorAll('.scrap')){
  const i=+el.dataset.scrap;
  if(!stickers[i])stickers[i]=makeSticker(i);
  el.getContext('2d').drawImage(stickers[i],0,0)
 }
}
function makeSticker(i){
 const a=document.createElement('canvas');a.width=a.height=96;
 const g=a.getContext('2d');g.scale(2,2);
 const gold='#d9b579',ochre='#ac815c',peach='#b45f4b',mint='#799e99',ink='#49656b',milk='#fff9de',sky='#a5bfcb';
 function bit(k,...pts){
  g.beginPath();let X=pts[pts.length-2],Y=pts[pts.length-1];g.moveTo(X,Y);
  for(let j=0;j<pts.length;j+=2){
   const x=pts[j],y=pts[j+1],n=1+floor(hypot(x-X,y-Y)/2);
   for(let l=1;l<n;l++)g.lineTo(X+(x-X)*l/n+rnd(l+x)-.48,Y+(y-Y)*l/n+rnd(l+y)-.48);
   g.lineTo(x,y);X=x;Y=y
  }
  g.closePath();g.fillStyle=k;g.shadowColor='#67432666';g.shadowBlur=2;g.shadowOffsetY=2.3;g.fill();
  g.shadowColor='transparent';g.strokeStyle='#fffc';g.lineWidth=.68;g.stroke()
 }
 function bead(k,x,y,r){
  g.fillStyle=k;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
 }
 if(!i){
  bit(ochre,7,16,14,9,30,9,37,14,36,30,43,34,41,40,26,36,12,37,5,30);
  bead(gold,20,21,15);bead(ochre,20,21,8);bead(milk,21,23,6.4);
  bit(gold,30,28,44,32,42,35,44,38,42,42,27,37,24,34)
 }else if(i===1||i===3||i===6||i===7){
  const k=i===6?sky:i===7?gold:i===3?ochre:milk;
  bit(i===6?mint:ink,4,11,34,5,43,34,12,43);
  bit(k,10,5,40,10,37,35,28,42,7,38);
  bit(i===1?gold:milk,28,42,28,31,37,35);
  if(i===3)for(let l=0;l<90;l++)bead(l%3?'#85502d':'#efd19a',12+rnd(l)*22,10+rnd(l+12)*19,.53);
  if(i===6)bit(ink,23,10,30,22,29,27,22,30,17,27,16,22);
  if(i===7)for(let t=11;t<27;t+=6)bit(ochre,13,t,36,t+4,35,t+5,13,t+1)
 }else if(i===2||i===5){
  bit(i===2?mint:gold,9,15,35,13,39,36,33,41,12,40,8,36);
  bit(milk,10,21,36,20,37,33,11,34);
  bit(i===2?ink:peach,8,9,35,6,38,14,9,17);
  bit(i===2?mint:ochre,23,21,28,28,25,32,20,31,19,27);
  if(i===2){bit(ochre,40,3,43,4,36,28,33,28);bit(ink,31,24,39,26,36,35,28,32)}
 }else if(i===4){
  bit(ochre,6,16,33,9,43,31,39,37,13,43);
  bit(peach,4,13,31,7,40,30,12,37);
  bit(milk,18,29,15,23,20,16,22,21,26,12,30,23,26,29);
  bit(gold,21,29,25,22,27,27,25,31)
 }else{
  bit(mint,4,10,20,5,31,21,22,33,7,27);
  bit(gold,19,21,40,10,41,28,32,35,26,27);
  bit(peach,8,39,12,21,20,25,25,21,32,40,26,38,19,43);
  bit(milk,19,16,25,12,31,21,24,26)
 }
 g.globalCompositeOperation='source-atop';g.globalAlpha=.19;
 g.drawImage(papers[2].image,0,0,48,48);return a
}
function inventory(v,c){
 let html=title(L('mats')[H.skin]+' · '+L('scar')+' '+H.log.length+' · '+L('bank')+' '+S.coins+' · '+L('scrap')+' '+(S.scraps||0));
 html+=row(L('sharp')+' · '+L('edge')[+!!H.sharp]+hint(L('weapons')[stances.indexOf(H.blade)]),
  btn('stance',L(H.blade==='sheath'?'draw':'sheathe'))+btn('flag',L('flag')));
 if(!H.fold)html+=row(L('mats')[H.skin],btn('fold',L('fold')));
 if(c&&!c.ash)html+=hint(L('fireHint'));
 if(c&&!c.ash)html+=row(L('camp'),btn('rob',L('grab')));
 if(v&&H.hurt&&!v.noMedic)html+=row(L('ready'),btn('med',L('doctor')));
 for(let i=0;i<5;i++)if(broken(H,i)){
  html+=row(L('parts')[i]+' · '+L('broken'),
   btn('u:0:'+i,L(S.found[i]?'heal':'replace'))+(i>=3?btn('u:5:'+i,L('goods')[5]):''))
 }
 for(let i=0;i<9;i++){
  let tools='';
  if(i===2)tools=btn('u:2:front',L('front'),H.front)+btn('u:2:back',L('back'),H.back);
  else if(i===4)tools=btn('u:4:torch',L('lamp'))+btn('u:4:burn',L('fire'));
  else if(i!==8&&i!==0&&i!==5)tools=btn('u:'+i,L('use'));
  html+=row(sticker(i)+L('goods')[i]+' × '+S.bag[i]+(i===4?' · '+L('kit')+' '+S.flint:'')+hint(L('desc')[i]),tools)
 }
 return html+'<p>'+L('wounds')+'</p><details><summary>'+L('help')+'</summary><p>'+L('controls')+'</p><p>'+L('keys')+'</p></details>'
}
function market(v){
 let q='';
 if(!v||v.ash)q='<p>'+L(v?'burned':'village')+'</p>';
 else{
  q=title(L('region')[v.i]+' · '+L('relation')+' '+v.trust+' · '+L('bank')+' '+S.coins);
  q+='<p>'+L('townInfo')[v.i]+' '+L('tips')+L('rumor')[v.i]+'</p>';
  q+=row(L('auftrag')+' · '+L('jobs')[v.i]+hint(v.deliveries?L('earn')+' '+(v.job?v.quote:v.cash):L('vow')),btn('job',L(v.job?'pay':'accept')));
  if(!v.noMedic)q+=row(L('wounded')+' · '+v.injured+hint(L('goods')[0]+' × '+v.stock[0]+' · '+L('goods')[5]+' × '+v.stock[5]),btn('gift',L('gift'))+btn('med',L('doctor')));
  q+=row(L('scrap')+' × '+(S.scraps||0),L(v.blood?L('blood'):L('gear')));
  if(!v.blood){
   const sale=v.i===C.gearTown,sc=n=>max(1,round(n*(sale?C.gearSale:1)));
   const ac=S.gear.armor,bl=S.gear.blade;
   q+=title(L('gear')+(sale?' · '+L('cheap'):''));
   if(ac<2)q+=row(L('armor')+' · '+L('armorLv')[ac]+hint(L('armorHint')),btn('gear:armor',sc(C.armorCost[ac][0])+' '+L('scrap')+' + '+sc(C.armorCost[ac][1])+' '+L('bank')));
   else q+=row(L('armor')+' · '+L('armorLv')[2],L('best'));
   if(bl<2)q+=row(L('blade')+' · '+L('bladeLv')[bl]+hint(L('bladeHint')),btn('gear:blade',sc(C.bladeCost[bl][0])+' '+L('scrap')+' + '+sc(C.bladeCost[bl][1])+' '+L('bank')));
   else q+=row(L('blade')+' · '+L('bladeLv')[2],L('best'));
   q+=title(L('stock'));
   for(let i=0;i<9;i++){
    const p=price(v,i);if(!p)continue;
    q+=row(sticker(i)+L('goods')[i]+' × '+v.stock[i]+hint(L('desc')[i]),v.stock[i]?btn('b:'+i,v.gift&&C.specialty[v.i]===i?L('free'):p+' '+L('bank')):L('out'))
   }
  }else q+=row(L('blood'),L('out'));
 }
 q+=title(L('report'));
 for(const v of S.villages)q+=row(L('region')[v.i]+hint(L('tips')+L('rumor')[v.i]),L('states')[stateOf(v)]);
 return q
}
function showBook(n,keep=false){
 if(H&&!H.alive)return;
 tab=n;paused=true;clearControls();cancelAnimationFrame(raf);
 const scroll=keep?book.scrollTop:0;
 let q='<nav>';
 for(let j=0;j<3;j++)q+=btn('tab:'+j,L('tabs')[j],n===j);
 q+=btn('lang',L('change'))+btn('close','×')+'</nav>';
 const v=nearTown(H.x,H.z),c=nearCamp(H.x,H.z,C.fire);
 if(S.won)q+=title(L('win'))+hint(L('after'));
 q+=row(L('volume'),'<input id="volume" type="range" aria-label="'+L('volume')+'" value="'+(muted?0:volume)+'" min="0" max="100">');
 q+=n===0?inventory(v,c):n===1?market(v):chronicle();
 q+='<div id="note">'+message+'</div>';
 q+=row(btn('save',L('save')),btn('close',L('open')));
 book.innerHTML=q;pasteStickers();if(!book.open)book.showModal();book.scrollTop=scroll;message=''
}
function closeBook(){
 if(!paused)return;
 paused=false;book.close();$('menu').blur();writeSave();resume()
}
book.oncancel=e=>{e.preventDefault();closeBook()};
book.onclick=e=>{
 const op=e.target.closest('button')?.dataset.id;if(!op)return;
 const [cmd,k,x]=op.split(':'),i=+k,v=nearTown(H.x,H.z),c=nearCamp(H.x,H.z,C.fire);
 if(cmd==='close')return closeBook();
 if(cmd==='tab')return showBook(i);
 if(cmd==='reset'){if(confirm(L('sure')))resetRun();return}
 if(cmd==='lang'){lang=lang==='en'?'zh':'en';document.documentElement.lang=lang;audioLabel();hud();writeSave();return showBook(tab,true)}
 let ok=true;
 if(cmd==='save'){message=writeSave()?L('saved'):L('error')}
 if(cmd==='flag'){S.flags.push({x:H.x,z:H.z,away:false});message=L('place')}
 if(cmd==='stance'){
  ok=!H.swing&&!!H.hands;
  if(ok)H.blade=H.blade==='sheath'?'right':'sheath'
 }
 if(cmd==='fold'){H.fold=true;H.model=null}
 if(cmd==='u')ok=!H.repair&&apply(i,x);
 if(cmd==='med'&&v){ok=startRepair(H,v);if(ok)return closeBook()}
 if(cmd==='b'&&v)ok=buy(v,i);
 if(cmd==='gear'&&v&&!v.ash&&!v.blood){
  const g=S.gear||(S.gear={armor:0,blade:0}),lv=k==='armor'?g.armor:g.blade;
  const sale=v.i===C.gearTown,sc=n=>max(1,round(n*(sale?C.gearSale:1)));
  const base=k==='armor'?C.armorCost[lv]:C.bladeCost[lv];
  const cs=sc(base[0]),cc=sc(base[1]);
  ok=lv<2&&(S.scraps||0)>=cs&&S.coins>=cc;
  if(ok){S.scraps-=cs;S.coins-=cc;if(k==='armor')g.armor=lv+1;else g.blade=lv+1;refresh=true;H.model=null}
 }
 if(cmd==='job'&&v)message=requestJob(v);
 if(cmd==='gift'&&v){ok=consume(5);if(ok){v.stock[5]++;v.trust++}}
 if(cmd==='rob'&&c){
  ok=false;for(let i=0;i<9;i++)if(c.stock[i]){addGood(i,c.stock[i]);c.stock[i]=0;ok=true}
  if(ok){S.hate++;c.grudge=true}
 }
 if(!message)message=L(ok?'used':'no');
 writeSave();showBook(tab,true)
};
