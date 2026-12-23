'use strict';
// Four stops, any order. Every successful cast extends the chain, without requiring another key.
const weave=(()=>{
 const learned='织星 · 2.5 秒内换系对同一目标施法，回复 8 魔力';
 const flowers=[[0,8],[-8,0],[0,-8],[8,0]].map(([dx,dz],i)=>({i,dx,dz,x:loom.x+dx,z:loom.z+dz,y:loom.y}));
 const chain=[];
 let left=0,record=null,petals;
 function build(g){
  hearthArt.medallion(g,3.5,.09);
  for(const f of flowers){
   const p=group(g,f.dx,.052,f.dz);
   hearthArt.medallion(p,1.81,0);
   f.bouquet=group(p);hearthArt.garden(f.bouquet);f.bouquet.scale.setScalar(.84);
   f.lamp=group(p,0,1.91,0);
   const c=allColors[f.i];
   const light=put(f.lamp,gemGeo,basic(c),0,0,0,.215,.369,.215);
   attachShimmer(light);
   const mark=ring(f.lamp,glow(c),0,0,0,.496,.029);mark.rotation.x=.27;
   f.halo=ring(p,glow(c),0,.09,0,1.913,.057);f.halo.rotation.x=PI/2;
   f.thread=group(g);f.thread.visible=false;
   link(f.thread,c,[f.dx,.17,f.dz],[0,.17,0],.045,.021)
  }
  const trees=[];
  for(let i=0;i<16;i++){
   const a=i*TAU/16;
   if(i%4===0)continue;
   const x=16*sin(a),z=16*cos(a);
   trees.push([x,0,z,1.25+.22*sin(i*2),blossomRise,i+1]);
   solid(loom.x+x,loom.z+z,.35,5.2)
  }
  greenery.grove(g,trees);
  // One batch of small curled petals drifting down from the canopies.
  const b=inkwork.buffer(),scatter=inkwork.buffer(),centers=[];
  function petal(buf,x,y,z,a,w){
   const q=buf.v.length/3,c=cos(a)*w,s=sin(a)*w;
   for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){
    const d=k*(j===0?.65:.22);
    if(buf===b)centers.push(y);
    buf.v.push(x+c*j-s*d,y+(j*j*.255+k*.18)*w,z+c*d+s*j);
    buf.uv.push(1032+12*k,159+12*j);buf.rgb.push(1.12,1.03,1.05);
    if(j>-1&&k>-1)inkwork.quad(buf,q+(j+1)*3+k-3,3)
   }
  }
  for(let i=0;i<170;i++){
   const a=i*2.4,r=11.8+4.85*sin(i*.173)+1.33*cos(i*2.74);
   petal(scatter,r*cos(a),.034,r*sin(a),i*1.45,.045+.03*(1+sin(i*1.4)));
   if(i<64)petal(b,r*sin(a),i*.103,r*cos(a),i,.059+.022*cos(i))
  }
  inkwork.surface(g,scatter,'wildwood');
  petals=inkwork.surface(g,b,'wildwood');
  petals.geometry.setAttribute('fallCenter',new T.Float32BufferAttribute(centers,1));
  petals.material=petals.material.clone();
  const drift={value:0};
  petals.userData.drift=drift;
  petals.material.onBeforeCompile=shader=>{
   shader.uniforms.drift=drift;
   shader.vertexShader='uniform float drift; attribute float fallCenter;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
    vec3 transformed=position;
    transformed.y+=mod(fallCenter-drift*.54,6.6)-fallCenter;
    transformed.x+=.73*sin(position.z+drift*1.44)+.28*sin(drift*.61);
    transformed.z+=.34*cos(position.x+drift*1.08);`)
  }
 }
 const near=()=>flowers.find(f=>flat(P,f)<3.65);
 function draw(t){
  const done=finished(loom);petals.userData.drift.value=t;
  for(const f of flowers){
   const on=done||chain.includes(f);
   f.lamp.rotation.y=t*1.3+f.i;
   f.lamp.position.y=(on?2.68:1.94)+.12*sin(2*t+f.i*1.4);
   f.bouquet.scale.y=on?1.31:.88+.03*sin(t*2+f.i);
   f.thread.visible=on;
   f.halo.scale.setScalar(on?.56:1+.051*sin(3*t+f.i))
  }
 }
 function hint(key){
  if(finished(loom))return learned;
  const f=near();
  const action=!f||chain.includes(f)?'去下一个发光花台':(f.i===school?key+' 或施法':(f.i+1)+' '+spells[f.i].name+' · 切换后施法');
  return '染星花廊 '+chain.length+'/4　'+action+(left>0?'　'+left.toFixed(1)+' 秒':'')
 }
 function play(){
  if(finished(loom)){tell(learned,3);return}
  const f=near();if(!f||chain.includes(f)){tell('跑向还没有金线的花台',1.2);return}
  if(school!==f.i){tell('换成 '+spells[f.i].name+'，再施法',1);return}
  chain.push(f);left=6;P.cast=.36;P.cool=.28;
  igniteGlyph(P,P.a,school);pulse(f,allColors[f.i],2.1,.45);beep(310+chain.length*109,.25);
  if(chain.length===4){
   for(const p of flowers)arc(point(p),point(loom),allColors[p.i]);
   pulse(loom,gold,10,.7);finish(loom);reset()
  }
 }
 function reset(){chain.length=0;left=0;record=null}
 function tick(dt){
  if(!chain.length)return;
  left-=dt;
  if(left<=0||flat(P,loom)>26){reset();tell('花光散去 · 可从任意花台重新开始',1.5)}
 }
 function pair(enemy,element){
  if(!finished(loom))return;
  if(record&&record.enemy===enemy&&record.element!==element&&clock-record.t<=2.5){
   record=null;const refund=Math.min(8,maxmp()-P.st);P.st+=refund;
   arc(point(enemy),point(P),0xffd47f);burst(point(P),allColors[element]);say('织星 · 回魔 +'+Math.round(refund),.84)
  }else record={enemy,element,t:clock}
 }
 return {build,draw,play,hint,pair,tick,reset,learned}
})();
