'use strict';
const illustration=new T.TextureLoader().load(starlandURI);
illustration.colorSpace=T.SRGBColorSpace;
function paintedRange(g){
 const geo=new T.CylinderGeometry(570,570,310,160,1,true,PI*.9);
 const uv=geo.attributes.uv;
 for(let i=0;i<uv.count;i++){
  const u=uv.getX(i)*6;
  uv.setXY(i,.005+.99*Math.abs(u%2-1),1-(uv.getY(i)?1:557)/1254)
 }
 const m=new T.Mesh(geo,new T.MeshBasicMaterial({map:illustration,side:T.BackSide,transparent:true,fog:false,depthWrite:false}));
 m.position.y=-27;m.renderOrder=-10;g.add(m);return m
}
