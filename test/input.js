/* XZ touch • Visual feedback never owns the game gesture. */
(function () {
  'use strict';
  const root=document.documentElement, game=document.currentScript.dataset.game;
  root.dataset.xz=game;
  const live=new Map(), active=new Map(), lost=new Set();
  function cancelAll(){
    live.clear();
    for(const b of active.keys())b.removeAttribute('data-press');
    active.clear();
    for(const fn of lost)fn();
  }
  function release(e){
    const b=live.get(e.pointerId);
    if(!b)return;
    live.delete(e.pointerId);
    if([...live.values()].includes(b))return;
    const at=active.get(b);
    if(at==null)return;
    const drop=()=>{if(active.get(b)===at){b.removeAttribute('data-press');active.delete(b)}};
    const left=80-(performance.now()-at);
    if(left>0&&e.type==='pointerup')setTimeout(drop,left);else drop();
  }
  function pulse(e){
    if(!e.target.matches('canvas')||['lab','face'].includes(game))return;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const dot=document.createElement('i');
    dot.className='xz-hit';dot.setAttribute('aria-hidden','true');
    dot.style.left=e.clientX+'px';dot.style.top=e.clientY+'px';
    document.body.appendChild(dot);
    setTimeout(()=>dot.remove(),240);
  }
  document.addEventListener('pointerdown',e=>{
    if(e.pointerType!=='touch'&&e.pointerType!=='pen')return;
    const b=e.target.closest('button,[role=button],a.card,#tstick,#pad,#pMin,#mvMin,#i18nBtn');
    if(!b){pulse(e);return}
    if(b.disabled)return;
    live.set(e.pointerId,b);active.set(b,performance.now());b.dataset.press='1';
  },true);
  for(const k of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(k,release,true);
  document.addEventListener('contextmenu',e=>{
    if(e.pointerType==='touch'&&e.target.closest('canvas,button,#tlook,#tstick,#pad'))e.preventDefault();
  },true);
  addEventListener('blur',cancelAll);
  addEventListener('pagehide',cancelAll);
  addEventListener('orientationchange',cancelAll);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)cancelAll()});

  /* Physical video frames, independent of display refresh. Never queue inference. */
  function camera(video){
    let tag=null,last=-Infinity,started=false,src,frame=null,cb=null;
    const arrived=(now,m)=>{
      frame=m.presentedFrames!=null?m.presentedFrames:m.mediaTime;
      cb=video.requestVideoFrameCallback(arrived);
    };
    function clear(){
      if(cb!=null&&video.cancelVideoFrameCallback)video.cancelVideoFrameCallback(cb);
      cb=frame=tag=null;last=-Infinity;started=false;
    }
    function ready(now,minMs){
      if(document.hidden||video.readyState<2)return false;
      if(!started||src!==video.srcObject){
        clear();src=video.srcObject;started=true;
        if(video.requestVideoFrameCallback)cb=video.requestVideoFrameCallback(arrived);
      }
      if(now-last<minMs)return false;
      const id=frame==null?video.currentTime:'f'+frame;
      if(id===tag)return false;
      tag=id;last=now;return true;
    }
    return {ready,clear,stale:now=>document.hidden||now-last>230};
  }
  const finite=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y);
  function valid(points,n){
    if(!points||points.length<n)return false;
    for(let i=0;i<n;i++)if(!finite(points[i]))return false;
    return true;
  }
  /* Dampen landmark jitter in proportion to palm size. Keep fast movement responsive. */
  function handTrack(){
    let prev=null,t=0;
    function clear(){prev=null;t=0}
    function update(a,now,aspect=1){
      if(!valid(a,21)){clear();return null}
      const dist=(p,q)=>Math.hypot((p.x-q.x)*aspect,p.y-q.y);
      const palm=Math.max(dist(a[0],a[9]),dist(a[5],a[17]));
      if(palm<.008){clear();return null}
      if(!prev||now-t>190||now<t||dist(prev[0],a[0])>palm){
        prev=a.map(p=>({...p}));
      }else{
        const dt=Math.min(100,Math.max(1,now-t));
        prev=a.map((p,i)=>{
          const q=prev[i],d=dist(p,q)/palm;
          const k=d>.09?1:1-Math.exp(-dt/(52/(1+d*45)));
          return {...p,x:q.x+(p.x-q.x)*k,y:q.y+(p.y-q.y)*k};
        });
      }
      t=now;return prev;
    }
    return {update,clear};
  }
  async function model(type,files,options){
    try{return await type.createFromOptions(files,options)}
    catch(err){
      if(options.baseOptions?.delegate!=='GPU')throw err;
      return type.createFromOptions(files,{...options,baseOptions:{...options.baseOptions,delegate:'CPU'}});
    }
  }
  window.XZInput={model,camera,handTrack,valid,onCancel(fn){lost.add(fn);return ()=>lost.delete(fn)}};
})();
