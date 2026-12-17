'use strict';
// Preserve animated joints and the world's material hooks. One atlas for all species.
(()=>{
 const T=THREE, build=Beasts.build, cache=new WeakMap();
 const canvas=document.createElement('canvas');
 canvas.width=canvas.height=1024;
 const ctx=canvas.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,1024,1024);
 const atlas=new T.CanvasTexture(canvas);
 atlas.colorSpace=T.SRGBColorSpace;
 const image=new Image();
 image.onload=()=>{
  const size=image.naturalWidth/2;
  for(let k=0;k<4;k++){
   const x=(k%2)*512,y=(k>>1)*512;
   ctx.drawImage(image,(k%2)*size+9,(k>>1)*size+9,size-18,size-18,x,y,512,512);
   // Keep the species palette while carrying fine grain and pigment from the painting.
   const tile=ctx.getImageData(x,y,512,512),p=tile.data;
   let mean=0;
   for(let i=0;i<p.length;i+=4)mean+=.3*p[i]+.6*p[i+1]+.1*p[i+2];
   mean/=512*512;
   for(let i=0;i<p.length;i+=4){
    const l=.3*p[i]+.6*p[i+1]+.1*p[i+2];
    for(let j=0;j<3;j++)p[i+j]=Math.max(102,205+(l-mean)*1.05+(p[i+j]-l)*.48);
   }
   ctx.putImageData(tile,x,y);
  }
  ctx.fillStyle='white';ctx.fillRect(0,0,48,48);
  atlas.needsUpdate=true;
 };
 image.src=FogBeastAtlas;
 function coated(original){
  if(!cache.has(original)){
   const mat=original.clone();
   mat.onBeforeCompile=original.onBeforeCompile;
   mat.map=atlas;cache.set(original,mat);
  }
  return cache.get(original);
 }
 Beasts.build=function(world,role){
  const [,base,accent]=Beasts.kinds[role],parts=new WeakMap();
  const skin=Object.create(world);
  skin.part=function(group,shape,color,x,y,z,w,h,d,...rest){
   const mesh=world.part(group,shape,color,x,y,z,w,h,d,...rest);
   if(color!==base&&color!==accent)return mesh;
   const plate=shape==='gem';
   let tile=2;
   if(role==='pig'&&plate)tile=0;
   else if(plate&&['warden','brute','burrow'].includes(role))tile=1;
   else if(['warden','brute','burrow','archer'].includes(role)||shape==='cone')tile=3;
   parts.set(mesh,tile);
   return mesh;
  };
  skin.batchJoint=function(group){
   const items=group.children.filter(m=>m.isMesh);
   world.batchJoint(group);
   const merged=group.children.find(m=>m.isMesh);
   if(!merged)return;
   const geo=merged.geometry,colors=geo.attributes.color;
   const uv=new Float32Array(colors.count*2);
   let at=0;
   for(const mesh of items){
    const g=mesh.geometry,src=g.attributes.uv,tile=parts.get(mesh);
    const n=g.index?g.index.count:g.attributes.position.count;
    for(let i=0;i<n;i++,at++){
     const v=g.index?g.index.getX(i):i;
     if(tile===undefined||!src){uv[2*at]=.023;uv[2*at+1]=.977;continue}
     uv[2*at]=(tile%2)*.5+.055+.39*src.getX(v);
     uv[2*at+1]=(tile<2?.5:0)+.055+.39*src.getY(v);
     const tint=tile===0?[.68,1.96,.62]:[1.54,1.54,1.54];
     for(let c=0;c<3;c++)colors.array[3*at+c]*=tint[c];
    }
   }
   if(at===colors.count){
    geo.setAttribute('uv',new T.BufferAttribute(uv,2));
    merged.material=coated(merged.material);
   }
  };
  return build(skin,role);
 };
})();
