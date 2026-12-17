'use strict';
/* 后处理：先渲进离屏缓冲，再做高光提取、模糊、ACES 与色彩分级。
   目的不是加滤镜，而是让阳光、火焰、水面真的有光晕，暗部有层次。 */
const PostFX=(()=>{
 const VS=`varying vec2 vUv;void main(){vUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
 const BRIGHT=`varying vec2 vUv;uniform sampler2D tDiffuse;uniform float threshold,knee;
  void main(){vec3 c=texture2D(tDiffuse,vUv).rgb;float l=max(max(c.r,c.g),c.b);
   float w=smoothstep(threshold,threshold+knee,l);gl_FragColor=vec4(c*w,1.);}`;
 const BLUR=`varying vec2 vUv;uniform sampler2D tDiffuse;uniform vec2 dir,texel;
  void main(){vec3 s=texture2D(tDiffuse,vUv).rgb*0.2270270270;
   s+=(texture2D(tDiffuse,vUv+dir*texel*1.3846).rgb+texture2D(tDiffuse,vUv-dir*texel*1.3846).rgb)*0.3162162162;
   s+=(texture2D(tDiffuse,vUv+dir*texel*3.2308).rgb+texture2D(tDiffuse,vUv-dir*texel*3.2308).rgb)*0.0702702703;
   gl_FragColor=vec4(s,1.);}`;
 const COMP=`varying vec2 vUv;uniform sampler2D tScene,tBloom;
  uniform float bloom,exposure,sat,contrast,vig,grain,time,warm,sharp;uniform vec2 res;
  vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  void main(){
   vec3 base=texture2D(tScene,vUv).rgb;
   vec3 glow=texture2D(tBloom,vUv).rgb;
   vec2 px=1./res;
   vec3 nb=texture2D(tScene,vUv+vec2(px.x,0.)).rgb+texture2D(tScene,vUv-vec2(px.x,0.)).rgb+texture2D(tScene,vUv+vec2(0.,px.y)).rgb+texture2D(tScene,vUv-vec2(0.,px.y)).rgb;
   base=base+(base-nb*.25)*sharp;
   vec3 c=base+glow*bloom;
   c=aces(c*exposure);
   c=pow(c,vec3(1./2.2));
   // 暖色倾向：亮部偏金，暗部偏青，像黄昏的海岛
   c=mix(c,c*vec3(1.035,1.0,.945),warm);
   float l=dot(c,vec3(.299,.587,.114));
   c=mix(vec3(l),c,sat);
   c=(c-.5)*contrast+.5;
   float v=2.05-length((vUv-.5)*vec2(1.06,1.));v=smoothstep(1.62,1.02,v);
   c=mix(c,c*mix(.74,1.,v),vig);
   float n=fract(sin(dot(vUv*vec2(1271.3,913.7)+time*.37,vec2(12.9898,78.233)))*43758.5453);
   c+=(n-.5)*grain;
   gl_FragColor=vec4(clamp(c,0.,1.),1.);
  }`;
 function create(renderer,T){
  const opt={minFilter:T.LinearFilter,magFilter:T.LinearFilter,stencilBuffer:false,format:T.RGBAFormat};
  const scene=new T.WebGLRenderTarget(2,2,Object.assign({depthBuffer:true,samples:renderer.capabilities.isWebGL2?4:0},opt));
  const bright=new T.WebGLRenderTarget(2,2,Object.assign({depthBuffer:false},opt));
  const blurA=new T.WebGLRenderTarget(2,2,Object.assign({depthBuffer:false},opt));
  const blurB=new T.WebGLRenderTarget(2,2,Object.assign({depthBuffer:false},opt));
  const quadScene=new T.Scene(),quadCam=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2));quad.frustumCulled=false;quadScene.add(quad);
  const brightMat=new T.ShaderMaterial({uniforms:{tDiffuse:{value:null},threshold:{value:1.02},knee:{value:.5}},vertexShader:VS,fragmentShader:BRIGHT,depthTest:false,depthWrite:false});
  const blurMat=new T.ShaderMaterial({uniforms:{tDiffuse:{value:null},dir:{value:new T.Vector2(1,0)},texel:{value:new T.Vector2()}},vertexShader:VS,fragmentShader:BLUR,depthTest:false,depthWrite:false});
  const compMat=new T.ShaderMaterial({uniforms:{tScene:{value:scene.texture},tBloom:{value:blurA.texture},
    bloom:{value:.38},exposure:{value:1.02},sat:{value:1.18},contrast:{value:1.1},vig:{value:.68},grain:{value:.016},time:{value:0},warm:{value:1},sharp:{value:.55},res:{value:new T.Vector2(1280,800)}},
    vertexShader:VS,fragmentShader:COMP,depthTest:false,depthWrite:false});
  let w=0,h=0;
  function resize(){
   const dpr=renderer.getPixelRatio(),c=renderer.domElement;
   const nw=Math.max(2,Math.floor(c.width*dpr/1)),nh=Math.max(2,Math.floor(c.height*dpr/1));
   if(nw===w&&nh===h)return;
   w=nw;h=nh;scene.setSize(w,h);
   const bw=Math.max(2,Math.round(w*.5)),bh=Math.max(2,Math.round(h*.5));
   bright.setSize(bw,bh);blurA.setSize(bw,bh);blurB.setSize(bw,bh);
   blurMat.uniforms.texel.value.set(1/bw,1/bh);
   compMat.uniforms.res.value.set(w,h);
  }
  function draw(mat,target){quad.material=mat;renderer.setRenderTarget(target);renderer.render(quadScene,quadCam)}
  return {
   uniforms:compMat.uniforms,resize,
   // 主画面（含手持武器）都进离屏，后面统一分级
   render(scene3,cam,after){
    resize();
    renderer.setRenderTarget(scene);
    renderer.autoClear=true;renderer.render(scene3,cam);
    if(after)after(true);
    brightMat.uniforms.tDiffuse.value=scene.texture;draw(brightMat,bright);
    blurMat.uniforms.tDiffuse.value=bright.texture;blurMat.uniforms.dir.value.set(1,0);draw(blurMat,blurA);
    blurMat.uniforms.tDiffuse.value=blurA.texture;blurMat.uniforms.dir.value.set(0,1);draw(blurMat,blurB);
    blurMat.uniforms.tDiffuse.value=blurB.texture;blurMat.uniforms.dir.value.set(1.7,0);draw(blurMat,blurA);
    blurMat.uniforms.tDiffuse.value=blurA.texture;blurMat.uniforms.dir.value.set(0,1.7);draw(blurMat,blurB);
    compMat.uniforms.tBloom.value=blurB.texture;
    compMat.uniforms.time.value=(compMat.uniforms.time.value+1)%1000;
    renderer.setRenderTarget(null);draw(compMat,null);
   }
  };
 }
 return {create};
})();