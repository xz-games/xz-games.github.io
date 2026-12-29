/* ==========================================================================
   星野行者 · 体感控制 motion.js  v6
   —— 用摄像头驱动《星野行者》，不改游戏本体逻辑，只借它的全局变量：
        yaw / pitch / sticky / keys / mode / school / cast() / selectSchool()
   进入方式：starwalker/?v=6&motion=1

   做什么：
     · 两臂前后交替摆动  → 往前走
     · 头往左/右扭       → 转视角
     · 一只手张开手掌对着镜头「按住」（施法键）
       另一只手用食指在空中画符 → 释放对应魔法
         圈   → 烬火 Ember
         三角 → 霜羽 Frost
         闪电 → 奔雷 Thunder
         小树 → 森息 Verdant
   按住手掌的时候不走路（站着施法），松手就回到正常跑动。
   静态手势（握拳/剪刀/食指）不再直接换魔法 —— 那是误触的来源，已经去掉。
   ========================================================================== */
(function () {
  // 同一份版本化脚本同时作为经典 Worker 入口。每轮只处理一帧，不积压旧图像。
  async function loadPair(background){
    var vision=await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    var fs=await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    async function make(type,path,options){
      async function create(delegate){
        var opts=Object.assign({},options,{runningMode:'VIDEO',baseOptions:{
          delegate:delegate,modelAssetPath:'https://storage.googleapis.com/mediapipe-models/'+path
        }});
        if(background)opts.canvas=new OffscreenCanvas(1,1);
        return type.createFromOptions(fs,opts);
      }
      try{return await create('GPU');}catch(err){return create('CPU');}
    }
    var body=await make(vision.PoseLandmarker,'pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',{
      numPoses:1,minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5
    });
    try{
      var fingers=await make(vision.HandLandmarker,'hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',{
        numHands:2,minHandDetectionConfidence:.5,minHandPresenceConfidence:.5,minTrackingConfidence:.5
      });
      return [body,fingers];
    }catch(err){body.close();throw err;}
  }
  function infer(models,source,job,send){
    if(job.body){
      var poseResult=models[0].detectForVideo(source,job.t);
      send({kind:'pose',id:job.id,points:poseResult.landmarks[0]||null});
    }
    if(job.hand){
      var fingerResult=models[1].detectForVideo(source,job.t);
      send({kind:'hand',id:job.id,points:fingerResult.landmarks||[]});
    }
  }
  if(typeof document==='undefined'){
    var models;
    self.onmessage=async function(e){
      var job=e.data;
      try{
        if(job.kind==='load'){
          models=await loadPair(true);self.postMessage({kind:'ready'});
        }else{
          infer(models,job.bitmap,job,function(msg){self.postMessage(msg);});
          self.postMessage({kind:'done',id:job.id});
        }
      }catch(err){self.postMessage({kind:'failed',id:job.id});}
      finally{if(job.bitmap)job.bitmap.close();}
    };
    return;
  }
  if(new URLSearchParams(location.search).get('motion')!=='1'||window.__MOTION)return;
  var engineURL=document.currentScript.src;
  var LANG = 'zh';
  try { var ls = localStorage.getItem('xzLang2'); if (ls === 'zh' || ls === 'en') LANG = ls; } catch (e) { }

  var T = {
    zh: {
      body:'请让双肩入镜',head:'请让脸部入镜',arms:'请露出两只手腕',small:'请靠近一点',
      centering:'面向镜头 • 保持正视',tracked:'已对准',hold:'保持张掌',stopped:'画面中断',flip:'反转左右',restore:'恢复左右',
      title: '体感控制', on: '开启摄像头', off: '关闭体感', cal: '重新对准',
      loading: '加载模型…', wait: '允许摄像头后就能用',
      hint: '交替摆臂前进，转头转向。<br>一手张掌，另一手用食指画符，停笔施法。',
      legend: [['circle', '画圈', '烬火'], ['triangle', '三角', '霜羽'], ['bolt', '闪电', '奔雷'], ['tree', '小树', '森息']],
      walking: '在走', still: '站住', turnL: '左转', turnR: '右转', center: '正前',
      gateOn: '按住中 · 画符', gateOff: '松手',
      sigil: '符', noSigil: '—', castOk: '已识别',
      err: '摄像头打不开：', need: '第一次要下载身体/手部模型（约 10MB）',
      startHint: '张开手掌对着镜头按住，另一只手画个圈试试', nosupport: '这个浏览器不支持摄像头'
    },
    en: {
      body:'Show both shoulders',head:'Keep face in view',arms:'Show both wrists',small:'Move closer',
      centering:'Face forward briefly',tracked:'Tracking',hold:'Hold palm open',stopped:'Stream ended',flip:'Flip turn',restore:'Reset turn',
      title: 'MOTION CONTROL', on: 'Start camera', off: 'Stop motion', cal: 'Recenter',
      loading: 'Loading model…', wait: 'Allow the camera to begin',
      hint: 'Swing arms alternately to walk. Turn your head to steer. Hold one palm open, draw with the other index finger and pause to cast.',
      legend: [['circle', 'circle', 'Ember'], ['triangle', 'triangle', 'Frost'], ['bolt', 'bolt', 'Thunder'], ['tree', 'tree', 'Verdant']],
      walking: 'walking', still: 'standing', turnL: 'left', turnR: 'right', center: 'centre',
      gateOn: 'held · drawing', gateOff: 'released',
      sigil: 'sigil', noSigil: '—', castOk: 'Detected',
      err: 'Camera failed: ', need: 'First run downloads body/hand models (~10 MB)',
      startHint: 'Hold a palm to the camera and draw a circle with the other hand', nosupport: 'This browser has no camera support'
    }
  };
  var t = T[LANG] || T.zh;

  /* ---------- 面板 ---------- */
  var css = ''
    + '#mvp,#mvp *{box-sizing:border-box}'
    + '#mvp{position:fixed;right:14px;bottom:14px;z-index:2147483000;width:250px;max-width:calc(100vw - 28px);'
    + 'font-family:"Kaiti SC","KaiTi","Songti SC",serif;font-weight:400;text-align:left;'
    + 'background:rgba(10,14,24,.9);color:#eaf2ff;border:1px solid rgba(150,200,255,.35);border-radius:10px;'
    + 'box-shadow:0 8px 26px rgba(0,0,0,.45);overflow:hidden;user-select:none;line-height:1.5}'
    + '#mvp .mv-hd{display:flex;align-items:center;justify-content:space-between;font-size:11px;letter-spacing:.16em;'
    + 'color:#9fc6ff;padding:7px 9px;border-bottom:1px solid rgba(150,200,255,.18)}'
    + '#mvp .mv-view{position:relative;width:100%;aspect-ratio:4/3;background:#0a0d14;overflow:hidden}'
    + '#mvp .mv-view video,#mvp .mv-view canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block}'
    + '#mvp .mv-view video{transform:scaleX(-1);object-fit:contain;opacity:.62}'
    + '#mvp .mv-badge{position:absolute;left:6px;bottom:6px;font-size:10.5px;letter-spacing:.06em;padding:2px 8px;border-radius:999px;'
    + 'background:rgba(8,12,20,.74);border:1px solid rgba(150,200,255,.28);color:#bfe0ff;white-space:nowrap}'
    + '#mvp .mv-badge.ok{color:#8affc0;border-color:rgba(120,255,180,.4)}'
    + '#mvp .mv-badge.cast{color:#ffe08a;border-color:rgba(255,220,120,.55)}'
    + '#mvp .mv-rows{padding:8px 10px 4px;font-size:12.5px}'
    + '#mvp .mv-rows>div{white-space:nowrap}'
    + '#mvp .mv-rows b{color:#fff;font-weight:400}'
    + '#mvp .mv-rows b.on{color:#8affc0}'
    + '#mvp .mv-leg{display:flex;flex-wrap:wrap;gap:5px;padding:2px 10px 8px}'
    + '#mvp .mv-leg span{font-size:10.5px;padding:2px 7px;border-radius:999px;border:1px solid rgba(150,200,255,.25);color:#b9d3f2;white-space:nowrap}'
    + '#mvp .mv-leg span.on{background:rgba(120,190,255,.24);color:#fff;border-color:rgba(160,215,255,.75)}'
    + '#mvp .mv-hint{padding:0 10px 8px;font-size:12px;line-height:1.55;color:#b6cae6}'
    + '#mvp .mv-btns{display:flex;gap:6px;padding:0 10px 10px}'
    + '#mvp button{flex:1;font-family:inherit;font-size:12px;line-height:1.2;padding:7px 4px;border-radius:6px;cursor:pointer;'
    + 'color:#dcebff;background:rgba(120,170,255,.16);border:1px solid rgba(150,200,255,.4)}'
    + '#mvp button:hover{background:rgba(120,170,255,.28)}'
    + '#mvp button:disabled{opacity:.45;cursor:default}'
    + '#mvp .mv-err{display:none;padding:0 10px 9px;font-size:11px;line-height:1.55;color:#ffb0a8}'
    + '#mvp.min .mv-rows,#mvp.min .mv-leg,#mvp.min .mv-hint{display:none}'
    + '#mvp .mv-hd .mv-x{cursor:pointer;color:#8ea6c4;font-size:13px;letter-spacing:0}';

  css+='#mvp .mv-btns button{min-height:34px}#mvp .mv-x{padding:4px 7px;margin:-4px -5px}'+
    '#mvp .mv-rows{display:grid;grid-template-columns:1fr 1fr;gap:3px}#mvp .mv-rows>div{white-space:normal}'+
    '#mvp.min{width:185px}#mvp.min .mv-view{aspect-ratio:2/1}#mvp.min button{font-size:11px}'+
    '#mvp{max-height:calc(100dvh - 28px);overflow:auto}'+
    '@media(max-height:540px){#mvp{width:211px}#mvp .mv-view{aspect-ratio:16/9}#mvp .mv-rows{font-size:11.5px}}';
  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  var root = document.createElement('div');
  root.id = 'mvp';
  root.innerHTML = ''
    + '<div class="mv-hd"><span id="mvTitle"></span><span class="mv-x" id="mvMin">—</span></div>'
    + '<div class="mv-view"><video id="mvVid" playsinline muted></video><canvas id="mvCv"></canvas>'
    + '<span class="mv-badge" id="mvBadge"></span></div>'
    + '<div class="mv-rows"><div><span id="mvTurn"></span></div><div><span id="mvWalk"></span></div>'
    + '<div><span id="mvGate"></span></div><div><span id="mvSig"></span></div></div>'
    + '<div class="mv-leg" id="mvLeg"></div>'
    + '<div class="mv-hint" id="mvHint"></div>'
    + '<div class="mv-err" id="mvErr"></div>'
    + '<div class="mv-btns"><button id="mvCal"></button><button id="mvFlip" aria-pressed="false"></button><button id="mvOff"></button></div>';
  document.documentElement.appendChild(root);

  var $ = function (id) { return document.getElementById(id); };
  var vid = $('mvVid'), cv = $('mvCv'), c2d = cv.getContext('2d');
  $('mvTitle').textContent = t.title;
  $('mvHint').innerHTML = t.hint;
  $('mvCal').textContent = t.cal;
  $('mvCal').disabled = true;
  $('mvOff').textContent=t.off;$('mvFlip').textContent=t.flip;
  $('mvBadge').textContent = t.on;
  var leg = $('mvLeg');
  t.legend.forEach(function (row) {
    var s = document.createElement('span'); s.dataset.g = row[0];
    s.textContent = row[1] + ' · ' + row[2];
    leg.appendChild(s);
  });
  $('mvMin').onclick = function () { this.textContent=root.classList.toggle('min')?'+':'—';dirty=true; };

  function setBadge(txt, mode) {
    var b = $('mvBadge'); b.textContent = txt;
    b.className = 'mv-badge' + (mode === 'cast' ? ' cast' : mode ? ' ok' : '');
  }
  function setErr(txt) {
    var e = $('mvErr');
    if (!txt) { e.style.display = 'none'; return; }
    e.style.display = 'block'; e.textContent = txt;
  }

  /* ---------- 面板文本 ---------- */
  function renderRows(turnV, walkV, gOn, sname) {
    $('mvTurn').innerHTML = (LANG==='zh'?'转向':'Turn')+' <b>' + (turnV < -.12 ? t.turnL : turnV > .12 ? t.turnR : t.center) + '</b>';
    $('mvWalk').innerHTML = (LANG==='zh'?'脚步':'Move')+' <b>' + (walkV ? t.walking : t.still) + '</b>';
    $('mvGate').innerHTML = (LANG==='zh'?'施法':'Cast')+' <b class="' + (gOn ? 'on' : '') + '">' + (gOn ? t.gateOn : t.gateOff) + '</b>';
    $('mvSig').innerHTML = t.sigil + ' <b>' + (sname || t.noSigil) + '</b>';
  }

  var worker=null, pair=null, busy=null, loading=false, session=0, epoch=0;
  var raf=0,vfc=0,frameNo=0,lastFrame=-1,reqId=0,lastSubmit=-Infinity;
  var lastHand=-Infinity,lastBody=-Infinity,aspect=1,fps=0,rateStart=0,count=0;
  var handSeen=-Infinity,failures=0,fallingBack=false;
  function closeModels(p){ if(p)p.forEach(function(m){try{m.close();}catch(e){}}); }
  function dispose(){
    if(worker)worker.terminate();
    worker=null;busy=null;closeModels(pair);pair=null;
  }
  function release(){
    session++;running=loading=fallingBack=false;
    cancelAnimationFrame(raf);
    if(vfc && vid.cancelVideoFrameCallback)vid.cancelVideoFrameCallback(vfc);
    vfc=frameNo=0;lastFrame=-1;
    if(stream)stream.getTracks().forEach(function(tr){tr.stop();});
    stream=null;vid.srcObject=null;
    dispose();clearInput(true);$('mvCal').disabled=true;
  }
  function failed(e){
    release();setBadge(t.on);setErr(t.err+String((e&&e.message)||e));
  }
  function ready(id){
    if(id!==session)return;
    loading=fallingBack=false;running=true;failures=0;
    $('mvCal').disabled=false;setErr('');lastBadge='';setBadge(t.centering);
    rateStart=performance.now();count=0;
    lastHand=lastBody=lastSubmit=-Infinity;
    function next(){
      if(id!==session || !running)return;
      frameNo++;vfc=vid.requestVideoFrameCallback(next);
    }
    if(vid.requestVideoFrameCallback)vfc=vid.requestVideoFrameCallback(next);
    raf=requestAnimationFrame(loop);
  }
  async function useMain(id){
    if(id!==session||fallingBack)return;
    fallingBack=true;dispose();clearInput(false);setBadge(t.loading);
    try{
      var loaded=await loadPair(false);
      if(session!==id){closeModels(loaded);return;}
      pair=loaded;dbg.engine='main';
      if(!running)ready(id);
      else {fallingBack=false;failures=0;lastBadge='';dirty=true;}
    }catch(e){if(id===session)failed(e);}
  }
  function launch(id){
    if(window.Worker&&window.createImageBitmap&&window.OffscreenCanvas){
      try{
        var w=worker=new Worker(engineURL);
        w.onerror=function(e){e.preventDefault();if(w===worker)useMain(id);};
        w.onmessage=function(e){
          if(id!==session||w!==worker)return;
          var m=e.data;
          if(m.kind==='ready'){dbg.engine='worker';ready(id);}
          else if(m.kind==='failed')useMain(id);
          else receive(m);
        };
        w.postMessage({kind:'load'});return;
      }catch(e){}
    }
    useMain(id);
  }
  async function openCam(){
    if(running||loading)return;
    if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){setErr(t.nosupport);return;}
    var id=++session;loading=true;root.style.display='';
    setBadge(t.loading);setErr('');
    try{
      var source=await navigator.mediaDevices.getUserMedia({
        video:{facingMode:'user',width:{ideal:960},height:{ideal:540},frameRate:{ideal:30}},audio:false
      });
      if(id!==session){source.getTracks().forEach(function(tr){tr.stop();});return;}
      stream=source;vid.srcObject=source;
      source.getVideoTracks()[0].onended=function(){if(id===session)failed(t.stopped);};
      await vid.play();if(id===session)launch(id);
    }catch(e){if(id===session)failed(e);}
  }
  function receive(msg){
    var job=busy;
    if(!job||msg.id!==job.id)return;
    if(msg.kind==='done'){busy=null;failures=0;return;}
    var now=performance.now();
    if(job.epoch!==epoch||document.hidden||now-job.t>240||job.play!==playing())return;
    dbg.lag=Math.round(now-job.t);
    if(msg.kind==='pose'){
      onBody(msg.points,job.t);
      count++;if(now-rateStart>=1000){fps=Math.round(count*1000/(now-rateStart));rateStart=now;count=0;}
    }else if(msg.kind==='hand')onHands(msg.points,job.t);
    updateControls(now);dirty=true;
  }
  function submit(now){
    if(busy||fallingBack||vid.readyState<2||!vid.videoWidth||!vid.videoHeight)return;
    var frame=frameNo||vid.currentTime;
    if(frame===lastFrame||now-lastSubmit<(worker?31:38))return;
    var ratio=vid.videoWidth/vid.videoHeight;
    if(Math.abs(aspect-ratio)>.01){aspect=ratio;clearInput(true);}
    var signing=gateOn||gateSince!==null;
    var bodyDue=now-lastBody>=(signing?62:30);
    var handDue=now-lastHand>=(signing?30:82);
    if(!bodyDue&&!handDue)return;
    // 兼容模式尽量错开两项推理，避免同一游戏帧做两次同步推理。
    if(!worker&&bodyDue&&handDue&&now-lastSubmit<60){
      if(signing ? now-lastBody<100 : now-lastHand>=95)bodyDue=false;
      else handDue=false;
    }
    var job=busy={id:++reqId,t:Math.round(now),epoch:epoch,play:playing(),body:bodyDue,hand:handDue};
    lastSubmit=now;lastFrame=frame;
    if(bodyDue)lastBody=now;
    if(handDue)lastHand=now;
    if(worker){
      var current=worker;
      createImageBitmap(vid).then(function(bitmap){
        if(current!==worker||busy!==job||epoch!==job.epoch||performance.now()-job.t>180){
          bitmap.close();if(busy===job)busy=null;return;
        }
        try{current.postMessage(Object.assign({bitmap:bitmap},job),[bitmap]);}
        catch(e){bitmap.close();useMain(session);}
      }).catch(function(){if(current===worker)useMain(session);});
    }else if(pair){
      try{infer(pair,vid,job,receive);receive({kind:'done',id:job.id});}
      catch(e){
        busy=null;clearInput(false);
        if(++failures>=3)failed(e);
      }
    }else busy=null;
  }
  var lastAnim=0,priorMode='',dirty=true;
  function loop(){
    if(!running)return;
    raf=requestAnimationFrame(loop);
    var now=performance.now(),dt=lastAnim?Math.min(175,now-lastAnim):0;lastAnim=now;
    if(priorMode!==mode){priorMode=mode;clearInput(false);}
    if(document.hidden||mode==='menu')return;
    if(worker&&busy&&now-busy.t>1400)useMain(session);
    if(fallingBack)return;
    updateControls(now);
    if(playing()&&dbg.yaw)yaw+=dbg.yaw*2.1*dt*.001;
    submit(now);
    if(dirty){dirty=false;draw();showStatus(now);}
  }
  // 水平和深度坐标按原视频宽高比换算。后续距离统一用肩宽表示。
  function inFrame(p){
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) &&
      p.x>=0 && p.y>=0 && p.x<=1 && p.y<=1;
  }
  function valid(p){
    return inFrame(p) &&
      (p.visibility==null || p.visibility>=.52) && (p.presence==null || p.presence>=.5);
  }
  function bodyTracker(){
    var span=0, last=-Infinity, calibration=[], lastDirection=0, history=[];
    var b={base:null,turn:0,until:0,arm:0,nose:0,reason:'body',time:-Infinity};
    function resetWalk(){
      history.length=0;b.until=0;b.arm=0;
    }
    function reset(recenter){
      span=0;last=b.time=-Infinity;lastDirection=b.turn=0;resetWalk();
      calibration=[];if(recenter)b.base=null;
      b.reason='body';
    }
    function median(key){
      var a=calibration.map(function(d){return d[key];}).filter(Number.isFinite);
      a.sort(function(a,b){return a-b;});
      return a.length>=3?a[a.length>>1]:null;
    }
    function head(p,ratio,now,dt){
      var nose=p[0],left=p[11],right=p[12];
      if(!valid(nose)){
        b.turn=lastDirection=0;calibration=[];return false;
      }
      function offset(a,c){
        if(!valid(a)||!valid(c))return null;
        var dx=(a.x-c.x)*ratio,dy=a.y-c.y,len=Math.hypot(dx,dy);
        if(len<span*.065 || Math.abs(dx)<.55*len)return null;
        // 投影到两耳/眼睛连线，降低歪头、左右平移的干扰。
        return (((nose.x-(a.x+c.x)/2)*ratio*dx+(nose.y-(a.y+c.y)/2)*dy)*Math.sign(dx))/(len*span);
      }
      var mid=(nose.x-(left.x+right.x)/2)*ratio/span;
      var face={mid:mid,ears:offset(p[7],p[8]),eyes:offset(p[2],p[5]),t:now};
      b.nose=mid;
      if(!b.base){
        if(calibration.length && Math.abs(mid-calibration[0].mid)>.065)calibration.length=0;
        calibration.push(face);
        if(calibration.length>=4 && now-calibration[0].t>=145){
          b.base={mid:median('mid'),ears:median('ears'),eyes:median('eyes')};
          calibration=[];
        }
        b.turn=lastDirection=0;return true;
      }
      var delta=mid-b.base.mid;
      if(face.ears!=null && b.base.ears!=null){
        delta=.22*delta+.78*(face.ears-b.base.ears)*1.25;
      }else if(face.eyes!=null && b.base.eyes!=null){
        delta=.35*delta+.65*(face.eyes-b.base.eyes)*3;
      }
      // 前置摄像头原图未镜像。人物向右看时鼻尖在原图中向左，游戏正 yaw 向右。
      var dir=Math.abs(delta)>(b.turn ? .042 : .054)?-Math.sign(delta):0;
      if(!dir || dir!==lastDirection)b.turn=0;
      else{
        var demand=dir*clamp((Math.abs(delta)-.034)/.17,0,1);
        b.turn+=(demand-b.turn)*(1-Math.exp(-dt/34));
      }
      lastDirection=dir;
      return true;
    }
    function step(p,ratio,now,blocked){
      var dt=now-last;
      if(dt<=0)return;
      if(dt>235)reset(false);
      last=b.time=now;
      if(!p||!valid(p[11])||!valid(p[12])){
        reset(false);return;
      }
      var w=Math.hypot((p[11].x-p[12].x)*ratio,p[11].y-p[12].y);
      if(w<.095 || (span && (w>span*1.55 || w<span*.62))){
        reset(false);b.reason=w<.095?'small':'body';return;
      }
      span=span?span+(w-span)*(1-Math.exp(-dt/115)):w;
      var hasHead=head(p,ratio,now,dt);
      b.reason=!hasHead?'head':!b.base?'center':'ok';
      if(!valid(p[15]) || !valid(p[16])){
        if(b.reason==='ok')b.reason='arms';
        resetWalk();return;
      }
      if(blocked || !b.base){resetWalk();return;}
      function arm(i){
        var shoulder=p[11+i],wrist=p[15+i];
        var depth=Number.isFinite(shoulder.z)&&Number.isFinite(wrist.z)?
          clamp((shoulder.z-wrist.z)*ratio/span,-1.3,1.6):0;
        return {height:(shoulder.y-wrist.y)/span,depth:depth};
      }
      var cur={t:now,l:arm(0),r:arm(1)},prev=history[history.length-1];
      // 低帧率下要保留至少两段位移，同时限制最老样本的年龄。
      var horizon=clamp(dt*3.15,255,550);
      while(history.length && now-history[0].t>horizon)history.shift();
      // 两臂必须相向运动，前后摆或上下摆均可。用原始连续样本排除孤立的错误腕点。
      function swing(key,threshold){
        var best=0;
        // 低帧率下，相邻两段摆动可能已经过了波峰。检查两段是否都有双臂对摆。
        if(history.length>=2 && now-prev.t>105){
          var ref=history[history.length-2];
          var a=prev.l[key]-ref.l[key],b1=prev.r[key]-ref.r[key];
          var c=cur.l[key]-prev.l[key],d=cur.r[key]-prev.r[key];
          var half=Math.min(Math.abs(a-b1),Math.abs(c-d));
          var total=Math.abs(a-b1)+Math.abs(c-d);
          var before=history[history.length-3];
          if(now>b.until+dt && before && a*b1<0 &&
             Math.min((prev.l[key]-before.l[key])*Math.sign(a),(prev.r[key]-before.r[key])*Math.sign(b1))>.28*threshold &&
             Math.min(Math.abs(a),Math.abs(b1))>.42*threshold &&
             Math.min(Math.abs(a+c),Math.abs(b1+d))>.35*threshold &&
             Math.max(Math.abs(c),Math.abs(d))<threshold*.36)best=Math.abs(a-b1)/threshold;
          if(a*b1<0 && c*d<0 && half>.32*threshold &&
             Math.min(Math.abs(a)+Math.abs(c),Math.abs(b1)+Math.abs(d))>.51*threshold &&
             Math.min(Math.abs(a),Math.abs(b1),Math.abs(c),Math.abs(d))>.10*threshold &&
             Math.max(Math.abs(a),Math.abs(b1),Math.abs(c),Math.abs(d))<2.1*threshold &&
             (now<b.until || Math.abs(a+c-b1-d)>.24*threshold))best=total/threshold;
          // 采样恰好落在波峰两侧，第一段会几乎静止。已确认在走时允许跨过这一帧。
          if(b.until && now<b.until+dt && c*d<0 && Math.min(Math.abs(c),Math.abs(d))>.36*threshold &&
             Math.max(Math.abs(c),Math.abs(d))<2.15*threshold)best=Math.max(best,Math.abs(c-d)/threshold);
        }
        for(var i=0;i<history.length-1;i++){
          var old=history[i],age=now-old.t;
          if(age<55 || age>Math.max(255,dt*2.45))continue;
          var l=cur.l[key]-old.l[key],r=cur.r[key]-old.r[key];
          var dl=prev.l[key]-old.l[key],dr=prev.r[key]-old.r[key];
          var next=history[i+1];
          if(Math.abs(next.l[key]-old.l[key])>threshold*1.95 ||
             Math.abs(next.r[key]-old.r[key])>threshold*1.95)continue;
          if(l*r>=0 || Math.min(Math.abs(l),Math.abs(r))<threshold*.28 ||
             l*dl<=0 || r*dr<=0 || Math.abs(dl-dr)<threshold*.28)continue;
          var end=history[history.length-1];
          for(var j=history.length-2;j>=i && now-end.t<62;j--)end=history[j];
          var tailL=cur.l[key]-end.l[key],tailR=cur.r[key]-end.r[key];
          if(tailL*l<=0 || tailR*r<=0 || Math.abs(tailL-tailR)<threshold*.30)continue;
          best=Math.max(best,Math.abs(l-r)/threshold);
        }
        return best;
      }
      var motion=Math.max(swing('height',.235),swing('depth',.39));
      b.arm=motion;
      if(motion>=1)b.until=now+clamp(dt+35,165,215);
      history.push(cur);
    }
    return {state:b,step:step,reset:reset,resetWalk:resetWalk};
  }
  /* ---------- 几何小工具 ---------- */
  function d2(a, b) { return Math.hypot((a.x - b.x)*aspect, a.y - b.y); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* ---------- 手势 ---------- */
  var FING = { index: [8, 6, 5], middle: [12, 10, 9], ring: [16, 14, 13], pinky: [20, 18, 17] };
  function classifyHand(lm) {
    var w = lm[0], ext = {}, k;
    for (k in FING) {
      var f = FING[k], dt = d2(w, lm[f[0]]), dp = d2(w, lm[f[1]]), dm = d2(w, lm[f[2]]);
      ext[k] = dt > dp * 1.05 && dt > dm * 1.24;
    }
    /* 拇指单算：离掌心远就算张开 */
    var tm = d2(lm[4], lm[17]) / (d2(lm[0], lm[9]) || 1e-6);
    ext.thumb = tm > 1.15;
    var n = (ext.index ? 1 : 0) + (ext.middle ? 1 : 0) + (ext.ring ? 1 : 0) + (ext.pinky ? 1 : 0);
    var name = 'other';
    if (n === 0) name = 'fist';
    else if (n === 4) name = 'palm';
    else if (ext.index && ext.middle && !ext.ring && !ext.pinky) name = 'peace';
    else if (ext.index && !ext.middle && !ext.ring && !ext.pinky) name = 'point';
    return { name: name, n: n, palmWide: palmWide(lm), facing: palmFacing(lm), size: d2(lm[0], lm[9]) };
  }

  /* 手掌是不是「手心朝着镜头」：
     ① 掌面法向量的 z 分量够大（掌面平行于画面）
     ② 或者手掌在画面里的投影够宽（侧着的时候会明显变窄） */
  function palmFacing(lm) {
    var a = { x: lm[5].x - lm[0].x, y: lm[5].y - lm[0].y, z: (lm[5].z || 0) - (lm[0].z || 0) };
    var b = { x: lm[17].x - lm[0].x, y: lm[17].y - lm[0].y, z: (lm[17].z || 0) - (lm[0].z || 0) };
    a.x*=aspect;a.z*=aspect;b.x*=aspect;b.z*=aspect;
    var nx = a.y * b.z - a.z * b.y, ny = a.z * b.x - a.x * b.z, nz = a.x * b.y - a.y * b.x;
    var len = Math.hypot(nx, ny, nz);
    return len > 1e-9 ? Math.abs(nz) / len : 0;
  }
  function palmWide(lm) {
    var d = d2(lm[0], lm[9]) || 1e-6;
    return d2(lm[5], lm[17]) / d;          // 食指根到小指根 / 掌心长度
  }

  /* ============ 画符识别 ============
     用食指指尖在镜头前画一笔，看轨迹是什么形状：
       圈 → 烬火 / 三角 → 霜羽 / 闪电（折线）→ 奔雷 / 小树（竖干+上面一团）→ 森息
     轨迹按「归一化画面坐标」记录，跟手在画面哪个位置无关。 */
  var SIG = { circle: 0, triangle: 1, bolt: 2, tree: 3 };
  var TR = [], TR_LOCK = 0, trLastAdd = 0, drawn = '', drawnAt = 0;
  var MIN_LEN = .40, MIN_DUR = 210, TR_IDLE = 175, TR_GAP = 225;

  function trPush(p, now) {
    if (now < TR_LOCK) return;
    var last = TR[TR.length - 1];
    if (last && now - last.t > TR_GAP) TR.length = 0;
    if (TR.length && now - TR[0].t > 2400) TR.length = 0;
    if (last && TR.length && d2(p,last) < .010) return;
    TR.push({ x: p.x, y: p.y, t: now });
    if (TR.length > 240) TR.shift();
    trLastAdd = now;
  }
  function trPath(P) {
    var L = 0;
    for (var i = 1; i < P.length; i++) L += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
    return L;
  }
  function resample(P, n) {
    var L = trPath(P);
    if (!(L > 0)) return P.slice();
    var step = L / (n - 1), out = [{ x: P[0].x, y: P[0].y }];
    var i = 1, acc = 0, cur = { x: P[0].x, y: P[0].y };
    while (i < P.length && out.length < n) {
      var b = P[i], seg = Math.hypot(b.x - cur.x, b.y - cur.y);
      if (seg < 1e-6) { i++; continue; }
      if (acc + seg >= step) {
        var r = (step - acc) / seg;
        cur = { x: cur.x + (b.x - cur.x) * r, y: cur.y + (b.y - cur.y) * r };
        out.push({ x: cur.x, y: cur.y });
        acc = 0;
      } else { acc += seg; cur = b; i++; }
    }
    while (out.length < n) out.push({ x: P[P.length - 1].x, y: P[P.length - 1].y });
    return out;
  }
  function segDist(p, a, b) {
    var vx = b.x - a.x, vy = b.y - a.y, l2 = vx * vx + vy * vy;
    if (l2 < 1e-9) return Math.hypot(p.x - a.x, p.y - a.y);
    var t2 = ((p.x - a.x) * vx + (p.y - a.y) * vy) / l2;
    t2=clamp(t2,0,1);
    return Math.hypot(p.x - (a.x + vx * t2), p.y - (a.y + vy * t2));
  }
  function rdp(P, eps) {
    if (P.length < 3) return P.slice();
    var a = P[0], b = P[P.length - 1], idx = -1, dm = -1, i, d;
    for (i = 1; i < P.length - 1; i++) { d = segDist(P[i], a, b); if (d > dm) { dm = d; idx = i; } }
    if (dm <= eps || idx < 1) return [a, b];
    var l = rdp(P.slice(0, idx + 1), eps), r = rdp(P.slice(idx), eps);
    return l.slice(0, l.length - 1).concat(r);
  }
  function turnAngles(P) {
    var out = [], i, ax, ay, bx, by, la, lb;
    for (i = 1; i < P.length - 1; i++) {
      ax = P[i].x - P[i - 1].x; ay = P[i].y - P[i - 1].y;
      bx = P[i + 1].x - P[i].x; by = P[i + 1].y - P[i].y;
      la = Math.hypot(ax, ay); lb = Math.hypot(bx, by);
      if (la < 1e-6 || lb < 1e-6) { out.push(0); continue; }
      out.push(Math.atan2((ax * by - ay * bx) / (la * lb), (ax * bx + ay * by) / (la * lb)));
    }
    return out;
  }
  function polyArea(V) {
    var a = 0;
    for (var i = 0; i < V.length; i++) {
      var p = V[i], q = V[(i + 1) % V.length];
      a += p.x * q.y - q.x * p.y;
    }
    return a / 2;
  }
  function classifyShape(points,L){
    if(points.length<5||!(L>0))return null;
    var s=resample(points,41);
    // 以弧长重采样后再轻微平滑，避免帧率和指尖抖动改变折角数。
    var path=s.map(function(p,i){
      if(!i || i===s.length-1)return p;
      return {x:p.x*.6+(s[i-1].x+s[i+1].x)*.2,y:p.y*.6+(s[i-1].y+s[i+1].y)*.2};
    });
    var len=trPath(path),start=path[0],end=path[path.length-1];
    function distance(a,b){return Math.hypot(a.x-b.x,a.y-b.y);}
    var gap=distance(start,end)/len;
    var area=Math.abs(polyArea(path))/(len*len);
    var vertices=rdp(path,len*.039);
    if(gap<.145 && area>.027){
      // 闭合轨迹的起笔点可能在边中间。看三条直边能否覆盖轮廓。
      var corners=[];
      for(var i=0;i<40;i++){
        var a=path[(i+36)%40],b=path[i],c=path[(i+4)%40];
        var bend=Math.abs(turnAngles([a,b,c])[0]||0);
        if(bend>1.10)corners.push({i:i,b:bend});
      }
      var hits=[];
      corners.sort(function(a,b){return b.b-a.b;}).forEach(function(p){
        if(hits.every(function(j){var d=Math.abs(j-p.i);return Math.min(d,40-d)>5;}))hits.push(p.i);
      });
      if(hits.length===3 || (hits.length>=2 && area<.058))return 'triangle';
      if(area>.049 && hits.length<3)return 'circle';
      return null;
    }
    // 小树由竖直树干和同一端的树冠组成，允许倒序画。闪电则连续向同一方向推进。
    function tree(p){
      for(var k=7;k<=23;k++){
        var first=p[0],top=p[k],stem=distance(first,top);
        if(first.y-top.y<stem*.80 || stem<len*.15)continue;
        var straight=true;
        for(var j=1;j<k;j++)if(segDist(p[j],first,top)>len*.042){straight=false;break;}
        if(!straight)continue;
        var tail=p.slice(k),h=trPath(tail);
        if(distance(top,tail[tail.length-1])>h*.36)continue;
        if(Math.abs(polyArea(tail))>h*h*.024 && tail.every(function(q){return q.y<first.y-stem*.28;}))return true;
      }
      return false;
    }
    if(tree(path)||tree(path.slice().reverse()))return 'tree';
    var angles=turnAngles(vertices).filter(function(a){return Math.abs(a)>.66;});
    if(gap>.18 && angles.length>=2 && angles.length<=4 &&
       angles.some(function(a,i){return i>0&&a*angles[i-1]<0;}))return 'bolt';
    return null;
  }
  function trFinal(now){
    var pts=TR;TR=[];
    if(pts.length<6 || pts[pts.length-1].t-pts[0].t<MIN_DUR)return;
    var P=pts.map(function(p){return {x:p.x*aspect,y:p.y};});
    var L=trPath(P);
    if(L<MIN_LEN)return;
    var name=classifyShape(P,L);dbg.sigil=name||'';
    if(!name||!playing())return;
    drawn=name;drawnAt=now;
    if(school!==SIG[name])selectSchool(SIG[name]);
    cast();
    TR_LOCK=now+160;
  }
  function highlight(name) {
    var kids = leg.children;
    for (var i = 0; i < kids.length; i++) kids[i].className = (kids[i].dataset.g === name) ? 'on' : '';
  }

  /* ---------- 画面 ---------- */
  function draw() {
    var W=cv.clientWidth||232,H=cv.clientHeight||174;
    if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H;}
    c2d.setTransform(1,0,0,1,0,0);c2d.clearRect(0,0,W,H);
    var w=Math.min(W,H*aspect),h=w/aspect;
    c2d.translate((W-w)/2,(H-h)/2);
    if (poseLand) {
      var EDGE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
      c2d.strokeStyle = 'rgba(140,220,255,.85)'; c2d.lineWidth = 2;
      EDGE.forEach(function (e) {
        var a = poseLand[e[0]], b = poseLand[e[1]]; if (!valid(a)||!valid(b))return;
        c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
      });
      c2d.fillStyle = '#9be8ff';
      [0, 11, 12, 13, 14, 15, 16].forEach(function (i) {
        var p = poseLand[i]; if (!valid(p))return;
        c2d.beginPath(); c2d.arc((1 - p.x) * w, p.y * h, 3, 0, 6.3); c2d.fill();
      });
    }
    if (hands && hands.length) {
      hands.forEach(function (lm, hi) {
        var isGate = gateOn && hi === gateHandIdx;
        c2d.strokeStyle = isGate ? 'rgba(120,255,180,.95)' : 'rgba(255,220,120,.9)';
        c2d.lineWidth = isGate ? 2.2 : 1.6;
        [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
        [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]].forEach(function (e) {
          var a = lm[e[0]], b = lm[e[1]]; if (!inFrame(a)||!inFrame(b))return;
          c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
        });
      });
    }
    /* 正在画的轨迹 */
    if (TR.length > 1) {
      c2d.strokeStyle = 'rgba(255,140,90,.95)'; c2d.lineWidth = 2.4; c2d.lineCap = 'round';
      c2d.beginPath();
      for (var i = 0; i < TR.length; i++) {
        var p = TR[i];
        if (i === 0) c2d.moveTo((1 - p.x) * w, p.y * h);
        else c2d.lineTo((1 - p.x) * w, p.y * h);
      }
      c2d.stroke();
    }
    if (gateOn) {
      c2d.strokeStyle = 'rgba(120,255,180,.55)'; c2d.lineWidth = 2;
      c2d.strokeRect(2, 2, w - 4, h - 4);
    }
  }

  var tracker=bodyTracker(),body=tracker.state,owned=false,gateWrist=null,gateFrames=0;
  var inverted=false,gateSince=null,gateOn=false,gateHandIdx=-1,gateLast=-Infinity;
  var dbg={yaw:0,nose:0,arm:0,gate:false,sigil:'',walking:false,hands:0,lag:0,engine:''};
  var poseLand=null,hands=[],running=false,stream=null;
  var GATE_HOLD=145,GATE_GRACE=135;
  function playing(){return typeof mode!=='undefined' && mode==='play';}
  function stopWalk(){
    if(owned && (typeof stickId==='undefined'||stickId===null) && sticky.z===-1)sticky.z=0;
    owned=false;dbg.walking=false;
  }
  function releaseGate(){
    gateSince=null;gateLast=-Infinity;gateFrames=0;gateWrist=null;gateHandIdx=-1;
    gateOn=dbg.gate=false;TR=[];dirty=true;
  }
  function clearInput(center){
    epoch++;tracker.reset(center);releaseGate();stopWalk();
    dbg.yaw=dbg.arm=dbg.nose=dbg.hands=0;dbg.sigil=drawn='';
    poseLand=null;hands=[];handSeen=-Infinity;TR_LOCK=0;lastAnim=0;dirty=true;
  }
  function onBody(p,now){
    poseLand=p;
    tracker.step(p,aspect,now,gateOn||gateSince!==null||!playing());
    dbg.arm=body.arm;dbg.nose=body.nose;
  }
  function onHands(list,now){
    if(now-handSeen>230)releaseGate();
    hands=list.filter(function(lm){
      return lm&&lm.length===21&&lm.every(function(p){return p&&Number.isFinite(p.x)&&Number.isFinite(p.y);})
        &&inFrame(lm[0])&&inFrame(lm[9]);
    });
    handSeen=now;dbg.hands=hands.length;
    var info=hands.map(classifyHand),best=-1,index=-1;
    for(var i=0;i<info.length;i++){
      var c=info[i];
      if(c.name!=='palm'||c.size<.038||c.palmWide<.49||c.facing<.34)continue;
      var shift=gateWrist?d2(hands[i][0],gateWrist):0;
      if(gateWrist&&shift>.31)continue;
      var score=c.facing+Math.min(c.palmWide,1)+c.size-shift*5;
      if(score>best){best=score;index=i;}
    }
    // 每帧重新按腕点匹配，不能把检测数组的顺序当作左右手。
    gateHandIdx=index;
    if(index<0){
      if(gateSince===null)return;
      if(!gateOn){releaseGate();return;}
      if(hands.length===2 && hands.some(function(lm){return d2(lm[0],gateWrist)<.19;})){
        if(TR.length)trFinal(now);
        releaseGate();
      }else if(now-gateLast>GATE_GRACE)releaseGate();
      return;
    }
    if(gateSince===null){gateSince=now;tracker.resetWalk();stopWalk();}
    gateLast=now;gateWrist=hands[index][0];gateFrames++;
    if(gateFrames>=2 && now-gateSince>=GATE_HOLD)gateOn=true;
    dbg.gate=gateOn;
    var other=1-index,pointer=info[other],lm=hands[other];
    if(!playing()){TR=[];return;}
    if(lm && (pointer.name==='point'||pointer.name==='peace') && inFrame(lm[8])){
      // 确认张掌期间就开始缓存首笔。只有确认后才能真正施法。
      var tip=lm[8],wrist=lm[0];
      trPush({x:tip.x*.92+wrist.x*.08,y:tip.y*.92+wrist.y*.08},now);
    }
    if(gateOn && TR.length && lm && now-trLastAdd>=TR_IDLE)trFinal(now);
    if(!lm && now-trLastAdd>TR_GAP)TR=[];
  }
  function updateControls(now){
    if(now-handSeen>230&&(hands.length||gateSince!==null)){
      hands=[];dbg.hands=0;releaseGate();
    }else if(gateSince!==null && gateHandIdx<0 && now-gateLast>GATE_GRACE)releaseGate();
    if(now-body.time>220 && poseLand){
      tracker.reset(false);poseLand=null;dbg.arm=0;dirty=true;
    }
    if(drawn&&now-drawnAt>1800){drawn='';dirty=true;}
    var walk=playing() && gateSince===null && now<body.until && now-body.time<=215 &&
      (typeof stickId==='undefined'||stickId===null);
    var turn=playing() && now-body.time<=180?body.turn*(inverted?-1:1):0;
    if(dbg.yaw!==turn||dbg.walking!==walk)dirty=true;
    dbg.yaw=turn;
    if(walk){sticky.z=-1;owned=dbg.walking=true;}
    else stopWalk();
  }
  var rowKey='',lastBadge='';
  function showStatus(now){
    var key=[Math.sign(dbg.yaw),dbg.walking,gateOn,drawn].join('/');
    if(key!==rowKey){
      rowKey=key;
      renderRows(Math.sign(dbg.yaw),dbg.walking,gateOn,drawn?t.legend[SIG[drawn]][1]:'');
      highlight(drawn);
    }
    var label=drawn&&now-drawnAt<650?t.castOk+' · '+t.legend[SIG[drawn]][2]:
      gateOn?t.gateOn:gateSince!==null?t.hold:
      body.reason==='ok'?(dbg.walking?t.walking:t.tracked):t[body.reason==='center'?'centering':body.reason];
    if(label!==lastBadge){setBadge(label,gateOn?'cast':body.reason==='ok');lastBadge=label;}
  }
  $('mvFlip').onclick=function(){
    inverted=!inverted;
    this.setAttribute('aria-pressed',String(inverted));
    this.textContent=inverted?t.restore:t.flip;
    dbg.yaw=0;dirty=true;
  };
  function recenter(){clearInput(true);lastBadge='';setBadge(t.centering);}
  $('mvCal').onclick=recenter;
  $('mvOff').onclick=function(){
    release();root.style.display='none';
    if(playing()&&typeof pause==='function')pause();
  };
  document.addEventListener('visibilitychange',function(){if(running)clearInput(false);});
  window.addEventListener('pagehide',function(){if(running||loading){release();setBadge(t.on);}});
  var view=root.querySelector('.mv-view');
  view.style.cursor='pointer';view.onclick=openCam;
  setBadge(t.on);setErr(t.need);renderRows(0,0,false,'');
  window.__MOTION={
    open:openCam,cal:recenter,dbg:dbg,
    state:function(){
      return {run:running,base:body.base&&body.base.mid,gate:gateOn,gateIdx:gateHandIdx,sigil:dbg.sigil,
        drawn:drawn,trLen:TR.length,yawTurn:dbg.yaw,arm:dbg.arm,walking:dbg.walking,hands:hands.length,
        pose:!!poseLand,fps:fps,engine:dbg.engine,lag:dbg.lag,reason:body.reason};
    },
    setLandmarks:function(p,h){poseLand=p;hands=h||[];},
    test:function(p,h,ratio){
      var now=performance.now();
      if(ratio>0)aspect=ratio;
      onBody(p,now);onHands(h||[],now);updateControls(now);showStatus(now);
      return {gate:gateOn,sigil:dbg.sigil,trLen:TR.length,drawn:drawn,yaw:dbg.yaw,arm:dbg.arm};
    },
    classify:function(pts){
      var p=pts.map(function(a){return {x:a[0],y:a[1]};}),len=trPath(p);
      return {len:len,shape:classifyShape(p,len)};
    },
    reset:function(){clearInput(true);}
  };
})();
