'use strict';
// Volume first: actors stay real 3D bodies with painted surfaces, cards stay off.
const PAINTED_CARDS=false;
// The nine realms are painted, so the traveller is painted too: two hand-drawn
// views on an upright card that always turns to the camera, like the houses.
const artURL=key=>(typeof CARD_ART!=='undefined'&&CARD_ART[key])||(key+'-trim.png');
const heroCardFrames={},heroCardMats={};
let heroCardReady=0,heroCardLoaded=0;
for(const k of ['front','back']){
 const tex=new T.TextureLoader().load(artURL('hero-'+k),()=>{heroCardReady++});
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
 heroCardFrames[k]=tex;
 heroCardMats[k]=new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.32,side:T.DoubleSide,depthWrite:true});
}
const heroCard=new T.Mesh(new T.PlaneGeometry(1.36,2.02),heroCardMats.front);
heroCard.visible=false;heroCard.renderOrder=1;scene.add(heroCard);
let heroCardView='front',heroCardPhase=0,heroCardLean=0;
function heroCardTick(dt){
 if(!PAINTED_CARDS||heroCardReady<2)return;
 if(!heroCard.visible){
  heroCard.visible=true;hero.g.visible=false
 }
 const cx=camera.position.x-P.x,cz=camera.position.z-P.z;
 const d=Math.hypot(cx,cz)||1;
 const facing=(sin(P.a)*cx-cos(P.a)*cz)/d;
 if(heroCardView==='front'?facing<-.14:facing>.14)heroCardView=facing>0?'front':'back';
 heroCard.material=heroCardMats[heroCardView];
 // Square-on to the lens, then a small hand-drawn sway on top of it.
 heroCard.rotation.y=Math.atan2(cx,cz);
 const glide=hero.g.rotation.z*.9;
 heroCardPhase+=dt*(1.4+9.2*walk);
 const bob=.028*Math.abs(sin(heroCardPhase))*(walk>.04?1:0);
 heroCardLean=mix(heroCardLean,clamp((heroCardView==='back'?walk:walk*.6),0,1),Math.min(1,dt*6));
 const pop=P.mounted?1.06:1;
 heroCard.position.set(P.x,P.y+1.01*pop+bob+heroCardLean*.045,P.z);
 heroCard.rotation.z=glide*.6+.02*sin(heroCardPhase*.7)*heroCardLean;
 heroCard.scale.set(pop,pop*.995+.005*sin(heroCardPhase*1.7),pop)
}
const heroDrawPainted=heroDraw;
let heroCardLast=0;
heroDraw=function(){
 heroDrawPainted();
 const now=performance.now()/1000;
 const dt=heroCardLast?clamp(now-heroCardLast,0,.08):.016;
 heroCardLast=now;heroCardTick(dt);
 // A card follows its foe only while that foe is on stage.
 for(const card of foeCards.values())if(card.mesh.visible&&!active.includes(card.foe))card.mesh.visible=false
};
// Wandering foes are painted cards too, so combat never shows bare solids.
const foeLook={eye:['foe-eye',1.95,1.021],beetle:['foe-beetle',1.5,1.363],spirit:['foe-spirit',1.78,.915],
 lord:['foe-lord',3.3,.985],king:['foe-lord',4.6,.985]};
const foeTexCache={},foeCards=new Map();
function foeTexture(name){
 if(!foeTexCache[name]){
  const tex=new T.TextureLoader().load(artURL(name));
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;foeTexCache[name]=tex
 }
 return foeTexCache[name]
}
function foeCard(e){
 const look=PAINTED_CARDS?foeLook[e.type]:null;
 if(!look||!e.art)return;
 if(e.art.g.visible)e.art.g.visible=false;
 let card=foeCards.get(e.id);
 if(!card){
  const h=look[1],w=h*look[2];
  const mat=new T.MeshBasicMaterial({map:foeTexture(look[0]),transparent:true,alphaTest:.32,side:T.DoubleSide});
  card={mesh:new T.Mesh(new T.PlaneGeometry(w,h),mat),h,mat};
  card.mesh.renderOrder=1;scene.add(card.mesh);foeCards.set(e.id,card)
 }
 const cx=camera.position.x-e.x,cz=camera.position.z-e.z;
 card.foe=e;card.mesh.visible=true;
 card.mesh.rotation.y=Math.atan2(cx,cz);
 card.mesh.position.set(e.x,e.y+card.h*.5+.012*sin(clock*3+e.ox),e.z);
 const m=card.mat;
 if(e.flash>0)m.color.setRGB(2.2,2.2,2.2);
 else if(e.slow>0)m.color.setRGB(.5,.9,1.35);
 else if(e.root>0)m.color.setRGB(.6,1.35,.65);
 else if(e.burn>0)m.color.setRGB(1.45,1,.5);
 else m.color.setRGB(1,1,1)
}
const drawFoePainted=drawFoe;
drawFoe=function(e){drawFoePainted(e);foeCard(e)};
