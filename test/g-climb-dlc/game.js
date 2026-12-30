if(!window.XZInput){
/* XZ touch • Visual feedback never owns the game gesture. */
(function () {
  'use strict';
  const root=document.documentElement, game='climb';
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

}
/* ===========================================================
   CRACKLINE · 裂隙线  —  game.js
   2.5D 攀岩：手脚拖拽 / 缝宽指力 / 等级经验 / 三环境三十条线 / 无尽迷宫墙
   =========================================================== */
(function () {
  'use strict';

  var D = window.CLIMB_DATA;
  var LEVELS = D.LEVELS, MAPS = D.MAPS, ENVS = D.ENVS, MODES = D.MODES;

  /* =================================================================
     DLC 扩展线路：还是同一套岩壁生成器、同一套渲染，只是多了「坡度带」。
     竖直 1 / 缓坡 0.5 / 仰角 2 / 天花板 5
     ================================================================= */
  var DLC_MAPS = [
    { id: 'dlc-in-roof', src: 'in-4', seq: 11, zh: 'DLC · 屋檐三段', en: 'DLC · Three-Pitch Roof',
      tiltBands: [{ y0: 0, y1: 4.5, mul: 1, name: '竖直' },
        { y0: 4.5, y1: 8.2, mul: 2, name: '仰角' },
        { y0: 8.2, y1: 11.8, mul: .5, name: '缓坡' },
        { y0: 11.8, y1: 999, mul: 5, name: '天花板' }] },
    { id: 'dlc-out-tilt', src: 'out-3', seq: 11, zh: 'DLC · 倾斜海岸', en: 'DLC · Tilted Coast',
      tiltBands: [{ y0: 0, y1: 6, mul: 1, name: '竖直' },
        { y0: 6, y1: 10.5, mul: .5, name: '缓坡' },
        { y0: 10.5, y1: 16.5, mul: 2, name: '仰角' },
        { y0: 16.5, y1: 22.5, mul: 1, name: '竖直' },
        { y0: 22.5, y1: 999, mul: 5, name: '天花板' }] },
    { id: 'dlc-ex-dawn', src: 'out-5', seq: 11, zh: 'DLC · 长裂缝 · 翻身', en: 'DLC · Long Crack · Turn',
      tiltBands: [{ y0: 0, y1: 8, mul: 1, name: '竖直' },
        { y0: 8, y1: 14, mul: 2, name: '仰角' },
        { y0: 14, y1: 22, mul: .5, name: '缓坡' },
        { y0: 22, y1: 30, mul: 2, name: '仰角' },
        { y0: 30, y1: 999, mul: 5, name: '天花板' }] }
  ];
  DLC_MAPS.forEach(function (d) {
    var src = null;
    for (var i = 0; i < MAPS.length; i++) if (MAPS[i].id === d.src) src = MAPS[i];
    if (!src) return;
    var c = {};
    for (var k in src) if (Object.prototype.hasOwnProperty.call(src, k)) c[k] = src[k];
    c.id = d.id; c.seq = d.seq; c.zh = d.zh; c.en = d.en;
    c.tiltBands = d.tiltBands; c.dlc = true;
    MAPS.push(c);
  });

  /* ---------------- 基础工具 ---------------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function len2(x, y) { return Math.sqrt(x * x + y * y); }
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function hash2(x, y) { return hash(x * 12.9898 + y * 78.233); }
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function hashStr(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0); }

  /* ---------------- 语言 ---------------- */
  var LANG = 'en';
  try {
    var sv = localStorage.getItem('xzLang2');
    if (sv === 'zh' || sv === 'en') LANG = sv;
  
  } catch (e) { }
  function t(k) { var d = D.TXT[LANG] || D.TXT.zh; return d[k] != null ? d[k] : (D.TXT.en[k] || k); }

  /* ---------------- 存档 ---------------- */
  var SAVE_KEY = 'xsg.climb.v1';
  var P = { xp: 0, cleared: {}, bestEndless: 0, tut: false, sfx: true, depth: true, hints: true };
  try {
    var raw = localStorage.getItem(SAVE_KEY);
    if (raw) { var o = JSON.parse(raw); for (var kk in o) if (o.hasOwnProperty(kk)) P[kk] = o[kk]; }
  } catch (e) { }
  function saveP() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(P)); } catch (e) { } }
  function levelOf(xp) {
    var l = 1;
    for (var i = 1; i < LEVELS.length; i++) if (xp >= LEVELS[i].xp) l = i + 1;
    return l;
  }
  function minMm() { return LEVELS[levelOf(P.xp) - 1].mm; }
  function lvXpNext() { var l = levelOf(P.xp); return l >= LEVELS.length ? null : LEVELS[l].xp; }

  /* ---------------- 画布 ---------------- */
  var cv = document.getElementById('cv');
  var ctx = cv.getContext('2d');
  var W = 0, H = 0, DPR = 1;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = cv.clientWidth || window.innerWidth;
    H = cv.clientHeight || window.innerHeight;
    cv.width = Math.round(W * DPR);
    cv.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (G.world) G.zoom = zoomBase() * VIEW.z;
  }
  function zoomBase() { return clamp(Math.min(H * 0.127,W / 5.0), 38, 134); }

  /* 玩家自己调的视野倍数（1 = 默认）：滚轮 / 上下键 / 双指缩放 */
  var VIEW = { z: 1 };
  function viewZoom(z, silent) {
    VIEW.z = clamp(z, 0.45, 2.6);
    if (G.world) G.zoom = zoomBase() * VIEW.z;
    window.__ZOOM_PCT = Math.round(VIEW.z * 100);
    if (silent) return;
    var now = performance.now();
    if (!viewZoom.last || now - viewZoom.last > 200) {
      viewZoom.last = now;
      if (ui && ui.toast) ui.toast((LANG === 'zh' ? '视野 ' : 'Zoom ') + Math.round(VIEW.z * 100) + '%', '');
    }
  }

  /* ---------------- 投影 ---------------- */
  var CAM_D = 6.2;
  var G = {
    state: 'menu', mode: 'race', env: 'indoor', map: null, world: null,
    body: { x: 0, y: 1.2, z: 0.30 },
    limbs: [], stamina: 100, chalk: 3,
    elapsed: 0, timeLeft: 0, timeLimit: 0,
    maxY: 0, xpRun: 0, falls: 0,
    falling: false, fallV: 0,
    zoom: 60, cam: { x: 0, y: 1.2, ox: 0, shakeX: 0, shakeY: 0 },
    fx: [], dragging: -1, hoverHold: null, hoverLimb: -1,
    lastGrab: 0, slipT: 0, mossHitFx: 0, winT: 0, tipT: 0,
    result: null, checkpointY: 0, startX: null, startY: 1.15,
    lastPt: null, panning: false, panStart: 0, panCam: 0, levelUpFx: 0,
    frozen: false, mapId: null, envOfMap: 'indoor',
    /* ---- DLC 扩展状态 ---- */
    dyno: null, oneHand: false, standing: false, tiltMul: 1, tiltName: ''
  };

  function scaleAt(z) { return G.zoom * CAM_D / (CAM_D + (z || 0)); }
  function proj(x, y, z) {
    var k = scaleAt(z);
    return { x: W * 0.5 + (x - G.cam.x) * k, y: H * 0.58 - (y - G.cam.y) * k, k: k };
  }
  function unproj(px, py, z) {
    var k = scaleAt(z);
    return { x: (px - W * 0.5) / k + G.cam.x, y: (H * 0.58 - py) / k + G.cam.y };
  }

  /* ---------------- 音效（极简 WebAudio） ---------------- */
  var AC = null;
  function beep(freq, dur, type, vol) {
    if (!P.sfx) return;
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = type || 'sine'; o.frequency.value = freq;
      g.gain.value = vol == null ? 0.05 : vol;
      g.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + dur);
      o.connect(g); g.connect(AC.destination);
      o.start(); o.stop(AC.currentTime + dur);
    } catch (e) { }
  }

  /* ===========================================================
     世界生成
     =========================================================== */
  var HOLD_TYPES = ['crack', 'crack', 'crack', 'pocket', 'jug', 'ledge', 'pod'];

  function makeHold(x, y, w, type, r) {
    return {
      x: x, y: y, z: 0.01 + hash2(x, y) * 0.045, w: w, type: type,
      ang: (r ? r() : Math.random()) * Math.PI - Math.PI / 2,
      len: 0.9 + (r ? r() : Math.random()) * 0.5,
      pop: 0, hit: 0
    };
  }

  function buildWorld(def) {
    var r = mulberry32(hashStr(def.id) ^ Math.round(def.h * 91));
    var Wd = def.w, Hd = def.h;
    var w = {
      def: def, id: def.id, env: def.env, width: Wd, height: Hd, tag: def.tag || '',
      holds: [], moss: [], relief: [], noses: [], route: [], seams: [], topY: Hd, startX: Wd / 2
    };
    var sx = Wd / 2;

    /* ==================================================================
       岩壁：几道长裂隙 + 层理 + 散布口袋。玩家自己挑线，不是一条小路。
       所有裂隙都记进 w.seams，渲染时连成整条缝，而不是一颗颗孤立的点。
       ================================================================== */
    function wAt(yy, jit) {
      var prog = clamp(yy / Hd, 0, 1);
      var base = def.maxW - (def.maxW - def.minW) * Math.pow(prog, 0.7);
      /* 下限锁在 def.minW：满级玩家刚好能把图上最细的缝也抓住，不会出现“这块根本没得抓” */
      return clamp(Math.round(base * (1 + (r() - 0.5) * (jit || 0.4)) * 10) / 10, def.minW, 64);
    }
    function push2(hx, hy, hw, tp, isMain, sys) {
      var h = makeHold(hx, hy, hw, tp, r);
      if (isMain) { h.main = true; h.sys = sys; }
      w.holds.push(h);
      return h;
    }

    /* 室内是人工岩壁：没有天然裂缝，全靠螺栓固定的岩点。室外/极限才是真岩。 */
    if (def.env !== 'indoor') {
    /* 1) 竖向长缝：从底贯到顶，宽窄随高度收，中间有鼓包和掐点 */
    var nSys = clamp(Math.round(Wd / 4.2), 2, 6);
    var sysX = [];
    for (var si = 0; si < nSys; si++) {
      sysX.push(clamp(1.1 + (Wd - 2.2) * ((si + 0.5) / nSys) + (r() - 0.5) * 1.5, 0.9, Wd - 0.9));
    }
    for (var s2 = 0; s2 < nSys; s2++) {
      var cy = 0.15 + r() * 0.4;
      var amp = 0.35 + r() * 1.0, ph = r() * 6.283, fq = 0.09 + r() * 0.13;
      var pts = [];
      while (cy < Hd + 0.2) {
        var pgr = clamp(cy / Hd, 0, 1);
        var cxp = clamp(sysX[s2] + Math.sin(cy * fq + ph) * amp * (0.4 + pgr) + Math.sin(cy * 0.9 + ph * 2) * 0.10 + (r() - 0.5) * 0.10, 0.8, Wd - 0.8);
        var wd = wAt(cy, 0.45);
        var roll = r();
        if (roll < 0.07) wd = Math.min(64, wd * 1.9);        /* 鼓包：能塞整只手 */
        else if (roll > 0.94) wd = Math.max(def.minW, wd * 0.55);   /* 掐点：只够指尖 */
        push2(cxp, cy, wd, 'crack', true, s2);
        pts.push({ x: cxp, y: cy, w: wd });
        if (r() < 0.30) {                                    /* 缝边的小凹：换手 / 落脚 */
          push2(clamp(cxp + (r() < 0.5 ? -1 : 1) * (0.36 + r() * 0.42), 0.6, Wd - 0.6),
            cy - 0.30 - r() * 0.22, wAt(cy, 0.5) * 0.85,
            r() < 0.45 ? 'pocket' : 'crack', true, s2);
        }
        cy += 0.40 + r() * 0.14;
      }
      w.seams.push({ pts: pts, v: true });
    }

    /* 1.5) 侧枝：主缝旁边斜着分叉的小裂，像真岩的爪，也让人可以斜着换线 */
    var seamSnap = w.seams.slice();
    for (var s3 = 0; s3 < seamSnap.length; s3++) {
      var sm = seamSnap[s3];
      if (!sm || !sm.v || !sm.pts || sm.pts.length < 4) continue;
      var nb = 1 + (r() < 0.55 ? 1 : 0);
      for (var bq = 0; bq < nb; bq++) {
        var idx = 1 + Math.floor(r() * (sm.pts.length - 3));
        var st = sm.pts[idx];
        if (!st) continue;
        var dir = r() < 0.5 ? -1 : 1;
        var ang0 = (0.40 + r() * 0.50) * dir;
        var bxx = st.x, byy = st.y, bp = [];
        var npt = 3 + Math.floor(r() * 3);
        for (var m2 = 0; m2 < npt; m2++) {
          bxx += Math.sin(ang0) * 0.40 * dir;
          byy += Math.cos(ang0) * 0.40;
          if (bxx < 0.7 || bxx > Wd - 0.7 || byy > Hd - 0.6) break;
          var bw = Math.max(def.minW, wAt(byy, 0.4) * 0.92);
          push2(bxx, byy, bw, 'crack', true, s3);
          bp.push({ x: bxx, y: byy, w: bw });
        }
        if (bp.length > 1) w.seams.push({ pts: bp, v: true, br: true });
      }
    }
    /* 2) 横向层理：断断续续，才像真岩的层错 */
    var layY = 1.4;
    while (layY < Hd - 0.6) {
      var layStep = 0.55 + r() * 0.55, seedL = r() * 100;
      var lpts = [];
      for (var lx = -0.2; lx < Wd + 0.3; lx += layStep) {
        var nz = hash(seedL + Math.round(lx * 100) * 0.0137);
        var ly = layY + Math.sin(lx * 0.7 + seedL) * 0.24 + Math.sin(lx * 2.35 + seedL * 1.7) * 0.10 + (hash(lx * 91.3 + seedL) - 0.5) * 0.07;
        if (nz < 0.22) continue;                              /* 断口：层理本来就断断续续 */
        var lw = wAt(ly, 0.35) * (nz > 0.74 ? 1.25 : 0.85);
        var hh = push2(lx, clamp(ly, 0.4, Hd - 0.3), lw, 'crack', true, 90);
        lpts.push({ x: lx, y: clamp(ly, 0.4, Hd - 0.3), w: lw });
      }
      if (lpts.length > 2) w.seams.push({ pts: lpts, v: false });
      layY += 1.7 + r() * 0.8;
    }

    }
    /* 2.5) 室内岩馆：岩点是人工钉满整面墙的，等距错排 + 大小不一，没有“一条线” */
    if (def.env === 'indoor') {
      var stepX = 1.28 + r() * 0.46, stepY = 1.16 + r() * 0.34, rowI = 0;
      for (var gy = 0.95; gy < Hd - 0.7; gy += stepY) {
        var rowOff = (rowI % 2) ? stepX * 0.5 : 0;
        rowI++;
        for (var gx2 = 0.75 + rowOff; gx2 < Wd - 0.55; gx2 += stepX) {
          var jx2 = gx2 + (r() - 0.5) * 0.52, jy2 = gy + (r() - 0.5) * 0.46;
          if (jx2 < 0.6 || jx2 > Wd - 0.5) continue;
          var rollP = r();
          var widP = rollP < 0.12 ? 34 + r() * 22 : (rollP < 0.52 ? 17 + r() * 13 : 8 + r() * 9);
          push2(jx2, jy2, Math.round(widP * 10) / 10,
            widP > 30 ? 'jug' : (widP > 16 ? 'pocket' : 'pod'), true, -6);
        }
      }
    }
    /* 3) 散布的口袋 / 角 / 钩：不成线，随机长在墙上 */
    var pocketN = def.env === 'indoor' ? 0 : Math.round(Hd * 0.80 * (def.dens || 1));
    for (var pk = 0; pk < pocketN; pk++) {
      var pxx = 0.8 + r() * (Wd - 1.6), pyy = 0.8 + r() * (Hd - 1.6);
      var bigRoll = r();
      var pw = bigRoll < 0.16 ? 34 + r() * 22 : (bigRoll < 0.55 ? 16 + r() * 14 : 8 + r() * 8);
      push2(pxx, pyy, pw, pw > 30 ? 'jug' : (pw > 15 ? 'pocket' : 'pod'), false, -1);
    }
    /* 4) 补缝：任何一处上面 1m 内必须有能接着抓的东西，否则那块就抓不到下一步 */
    (function fillLadder() {
      var cell = {}, added = 0, pass, i2, gx, gy, q, k;
      function key(x, y) { return Math.floor(x) + '|' + Math.floor(y); }
      for (i2 = 0; i2 < w.holds.length; i2++) {
        var h = w.holds[i2];
        if (h.deco) continue;
        k = key(h.x, h.y);
        (cell[k] = cell[k] || []).push(h);
      }
      for (pass = 0; pass < 2; pass++) {
        var snap = w.holds.slice();
        for (i2 = 0; i2 < snap.length; i2++) {
          var a = snap[i2];
          if (a.deco) continue;
          var has = false;
          for (gx = Math.floor(a.x) - 1; gx <= Math.floor(a.x) + 1 && !has; gx++) {
            for (gy = Math.floor(a.y); gy <= Math.floor(a.y) + 1 && !has; gy++) {
              var arr = cell[gx + '|' + gy];
              if (!arr) continue;
              for (q = 0; q < arr.length; q++) {
                var bb = arr[q];
                if (bb === a) continue;
                var d = bb.y - a.y;
                if (d < 0.22 || d > 0.80) continue;
                if (Math.abs(bb.x - a.x) > 0.55) continue;
                has = true; break;
              }
            }
          }
          if (has) continue;
          var nx = clamp(a.x + (r() - 0.5) * 0.9, 0.7, Wd - 0.7);
          var ny = a.y + 0.34 + r() * 0.42;
          if (ny > Hd - 0.85) continue;
          var nw = Math.max(def.minW, Math.min(a.w * 0.85, 30));
          var nh = push2(nx, ny, nw, nw > 22 ? 'pocket' : 'pod', false, -7);
          var k2 = key(nx, ny);
          (cell[k2] = cell[k2] || []).push(nh);
          added++;
          if (added > 150) break;
        }
      }
    })();
    /* 5) 补脚点：往上能抓不算完，脚下面也得踩得住，否则只能吊着耗体力 */
    (function fillDown() {
      var cell = {}, added = 0, i2, gx, gy, q, k;
      function key(x, y) { return Math.floor(x) + '|' + Math.floor(y); }
      for (i2 = 0; i2 < w.holds.length; i2++) {
        var h = w.holds[i2];
        if (h.deco) continue;
        k = key(h.x, h.y);
        (cell[k] = cell[k] || []).push(h);
      }
      var snap = w.holds.slice();
      for (i2 = 0; i2 < snap.length; i2++) {
        var a = snap[i2];
        if (a.deco || a.y < 1.2) continue;
        var has = false;
        for (gx = Math.floor(a.x) - 1; gx <= Math.floor(a.x) + 1 && !has; gx++) {
          for (gy = Math.floor(a.y) - 1; gy <= Math.floor(a.y) && !has; gy++) {
            var arr = cell[gx + '|' + gy];
            if (!arr) continue;
            for (q = 0; q < arr.length; q++) {
              var bb = arr[q];
              if (bb === a) continue;
              var d = a.y - bb.y;
              if (d < 0.24 || d > 0.86) continue;
              if (Math.abs(bb.x - a.x) > 0.58) continue;
              has = true; break;
            }
          }
        }
        if (has) continue;
        var nx = clamp(a.x + (r() - 0.5) * 0.9, 0.7, Wd - 0.7);
        var ny = a.y - (0.40 + r() * 0.34);
        if (ny < 0.45) continue;
        var nw = Math.max(def.minW, Math.min(a.w * 0.9, 30));
        var nh = push2(nx, ny, nw, nw > 22 ? 'pocket' : 'pod', false, -8);
        var k2 = key(nx, ny);
        (cell[k2] = cell[k2] || []).push(nh);
        added++;
        if (added > 150) break;
      }
    })();
    /* --- 起步点（一定够宽） --- */
    var wide = Math.max(def.maxW, 36);
    [[sx - 0.64, 1.86], [sx + 0.48, 1.66], [sx - 0.34, 0.42], [sx + 0.39, 0.30]].forEach(function (a, i) {
      var h0 = push2(a[0], a[1], wide - i * 0.5, i < 2 ? 'jug' : 'ledge', true, -2);
      h0.startHold = true;
    });
    /* --- 起步裂缝：从起步点往上一定有一条能抓的缝 --- */
    for (var sk = 0; sk < 9; sk++) {
      var sy3 = 1.95 + sk * 0.50;
      if (sy3 > Hd - 0.7) break;
      push2(clamp(sx + Math.sin(sk * 0.9) * 0.26 + (r() - 0.5) * 0.10, 0.7, Wd - 0.7), sy3,
        Math.max(def.minW, Math.min(18, def.maxW)), 'crack', true, -5);
    }
    /* --- 顶点 --- */
    var topHolds = [];
    [-1.05, 0, 1.05].forEach(function (off) {
      topHolds.push(push2(clamp(sx + off, 0.7, Wd - 0.7), Hd - 0.10 + (r() - 0.5) * 0.06,
        Math.max(def.maxW, 34), 'jug', true, -3));
    });

    /* 4) 连通性修复：够不到的地方补一串点，保证起点一定摸得到顶 */
    (function repair() {
      var GS = 1.0;
      for (var round = 0; round < 30; round++) {
        var bk = {}, key;
        for (var i = 0; i < w.holds.length; i++) {
          if (w.holds[i].deco) continue;
          var ix = Math.floor(w.holds[i].x / GS), iy = Math.floor(w.holds[i].y / GS);
          key = ix + '_' + iy;
          (bk[key] || (bk[key] = [])).push(i);
        }
        var seen = {}, stack = [], maxY = 0, hi = -1;
        for (var j = 0; j < w.holds.length; j++) if (w.holds[j].startHold) { seen[j] = 1; stack.push(j); }
        while (stack.length) {
          var cur = stack.pop(), hc = w.holds[cur];
          if (hc.y > maxY) { maxY = hc.y; hi = cur; }
          var bx = Math.floor(hc.x / GS), by = Math.floor(hc.y / GS);
          for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
            var arr = bk[(bx + dx) + '_' + (by + dy)];
            if (!arr) continue;
            for (var k = 0; k < arr.length; k++) {
              var idx = arr[k];
              if (seen[idx]) continue;
              var h2 = w.holds[idx];
              if (len2(h2.x - hc.x, h2.y - hc.y) <= 1.0) { seen[idx] = 1; stack.push(idx); }
            }
          }
        }
        if (maxY >= Hd - 1.2) return;
        /* 从最高的可达点往上搭梯子：找最近的、它够不着的上方点，中间补点 */
        var best = null, bd = 1e9;
        for (var m = 0; m < w.holds.length; m++) {
          if (seen[m] || w.holds[m].deco) continue;
          if (w.holds[m].y <= maxY + 0.55) continue;
          var dd = len2(w.holds[m].x - w.holds[hi].x, w.holds[m].y - w.holds[hi].y);
          if (dd < bd) { bd = dd; best = m; }
        }
        if (best === null) {
          push2(w.holds[hi].x, Math.min(Hd - 0.6, maxY + 0.8), Math.max(def.minW, 20), 'pocket', true, -4);
        } else {
          var A = w.holds[hi], B = w.holds[best];
          var steps = Math.min(7, Math.max(1, Math.ceil(len2(B.x - A.x, B.y - A.y) / 0.85)));
          for (var st = 1; st <= steps; st++) {
            push2(A.x + (B.x - A.x) * st / (steps + 1), A.y + (B.y - A.y) * st / (steps + 1),
              Math.max(def.minW, 18), 'pocket', true, -4);
          }
        }
      }
    })();

    /* --- 苔藓（避开路线 0.8m 内） --- */
    var mossN = def.moss || 0;
    for (var m = 0; m < mossN; m++) {
      for (var tries = 0; tries < 40; tries++) {
        var mx = 1 + r() * (Wd - 2), my = 1.5 + r() * (Hd - 3);
        var ok = true;
        for (var q = 0; q < w.holds.length; q++) {
          if (len2(w.holds[q].x - mx, w.holds[q].y - my) < 0.62) { ok = false; break; }
        }
        if (ok) { w.moss.push({ x: mx, y: my, r: 0.34 + r() * 0.5, seed: r() * 100, ph: r() * 6 }); break; }
      }
    }
    /* 苔藓下面不放点（避免玩家被逼着摸苔藓） */
    w.holds = w.holds.filter(function (h) {
      for (var i3 = 0; i3 < w.moss.length; i3++) {
        if (len2(h.x - w.moss[i3].x, h.y - w.moss[i3].y) < w.moss[i3].r * 0.62) return false;
      }
      return true;
    });

    /* --- 2.5D 起伏与前景突岩 --- */
    var nB = Math.round(Hd / 6) + 6;
    for (var b = 0; b < nB; b++) {
      w.relief.push({
        x: r() * Wd, y: r() * Hd, rx: 0.9 + r() * 2.0, ry: 1.2 + r() * 3.0,
        a: 0.07 + r() * 0.09, lit: r() < 0.5 ? 1 : -1
      });
    }
    w.noses = [];
    w.route = w.holds.filter(function (h) { return h.main; })
      .map(function (h) { return { x: h.x, y: h.y }; })
      .sort(function (a, b) { return a.y - b.y; });

    return w;
  }

  /* ---------------- 无尽墙 ---------------- */
  function buildEndless() {
    var w = {
      def: {
        id: 'endless', env: 'extreme', h: 999, w: 22, minW: 15, maxW: 30, tag: '', seq: 5,
        rock: ['#9aa0a4', '#4e545a'], sky: ['#8fa6b8', '#28323c']
      },
      id: 'endless', env: 'extreme', width: 22, height: 999, tag: '',
      holds: [], moss: [], relief: [], noses: [], route: [], seams: [], topY: 999, startX: 11,
      endless: true
    };
    w.cur = { x: 11, y: 1.2, dir: 1, gap: 0 };
    w.genY = 0;
    w.bandY = 0;
    w.checkpoints = [];
    /* 起步点 */
    var wide = 42;
    [[10.7, 1.4], [11.5, 1.5], [10.75, 0.55], [11.4, 0.5]].forEach(function (a, i) {
      const h=makeHold(a[0],a[1],wide-i,i<2?'jug':'ledge',Math.random);
      h.startHold=true;w.holds.push(h);
    });
    w.route.push({ x: 11.1, y: 1.2 });
    genEndlessTo(w, 36);
    return w;
  }
  function genEndlessTo(w, targetY) {
    var r = mulberry32((w.holds.length + 77) ^ Math.round(w.genY * 13));
    var guard = 0;
    while (w.genY < targetY && guard++ < 400) {
      var c = w.cur;
      var hgt = c.y;
      /* 每 30 米一个落脚平台 */
      if (Math.floor(hgt / 30) > Math.floor((hgt - 0.6) / 30)) {
        var ledgeY = Math.round(hgt / 30) * 30;
        w.holds.push(makeHold(clamp(c.x, 2.2, 19.8), ledgeY, 44, 'ledge', r));
        w.holds.push(makeHold(clamp(c.x - 0.9, 2, 20), ledgeY + 0.35, 40, 'jug', r));
        w.holds.push(makeHold(clamp(c.x + 0.9, 2, 20), ledgeY + 0.35, 40, 'jug', r));
        w.holds.push(makeHold(clamp(c.x, 2, 20), ledgeY - 0.7, 38, 'jug', r));
        w.checkpoints.push({ y: ledgeY, x: clamp(c.x, 3, 19) });
        c.x = clamp(c.x, 3, 19);
        c.y = ledgeY; w.genY = ledgeY;
      }
      /* 段方向：向上为主，偶尔横移或下探 */
      var roll = r();
      var mode = roll < 0.10 ? 'down' : (roll < 0.26 ? 'side' : 'up');
      var n = mode === 'up' ? 1 : (2 + Math.floor(r() * 2));
      for (var i = 0; i < n; i++) {
        if (mode === 'up') {
          c.y += Math.min(0.80, 0.50 + hgt / 260 + r() * 0.14);
          c.x = clamp(c.x + (r() - 0.5) * 0.62 + c.dir * 0.14, 1.8, 20.2);
        } else if (mode === 'side') {
          c.x = clamp(c.x + c.dir * (0.46 + r() * 0.22), 1.6, 20.4);
          if (c.x < 2.2 || c.x > 19.8) c.dir *= -1;
        } else {
          c.y -= 0.48 + r() * 0.16;
          c.x = clamp(c.x + (r() - 0.5) * 0.5, 1.8, 20.2);
        }
        if (r() < 0.22) c.dir *= -1;
        w.route.push({ x: c.x, y: c.y });
        var wd = Math.round(clamp(30 - c.y / 14, 7, 30) * 10) / 10;
        w.holds.push(makeHold(c.x, c.y, wd, HOLD_TYPES[Math.floor(r() * HOLD_TYPES.length)], r));
        /* 脚点 */
        if (r() < 0.7) w.holds.push(makeHold(clamp(c.x + (r() - 0.5) * 0.8, 1, 21), c.y - 0.55 - r() * 0.3, Math.min(32, wd + 6), 'crack', r));
        /* 备用宽点 */
        if (r() < 0.25) w.holds.push(makeHold(clamp(c.x + (r() - 0.5) * 1.6, 1, 21), c.y + (r() - 0.5) * 0.7, 38, 'jug', r));
      }
      /* ── 整面墙都能攀：每约一米铺一条横带，左右随便走，不是只有一条线 ── */
      if (w.bandY == null) w.bandY = 0;
      while (hgt - w.bandY >= 1.05) {
        w.bandY += 1.05;
        var by = w.bandY;
        var taper = clamp(1 - by / 300, 0.5, 1);        // 越往上越窄越难，但一整面都还有点
        for (var bx = 3.3; bx <= 18.7; bx += 1.24 + r() * 0.52) {
          if (r() < 0.14) continue;                      // 留少量空档，不要太满
          var bhx = clamp(bx + (r() - 0.5) * 0.5, 3.1, 18.9);
          var bhy = by + (r() - 0.5) * 0.78;
          if (bhy < 1.25) bhy = 1.25 + r() * 0.5;
          var bw = clamp(Math.round((44 - bhy / 17) * taper + 3), 15, 46);
          w.holds.push(makeHold(bhx, bhy, bw, HOLD_TYPES[Math.floor(r() * HOLD_TYPES.length)], r));
          /* 配套脚点，横移时脚也有地方踩 */
          if (r() < 0.55) w.holds.push(makeHold(clamp(bhx + (r() - 0.5) * 0.7, 3, 19), bhy - 0.62 - r() * 0.3, Math.min(43, bw + 6), 'crack', r));
        }
      }
      /* 苔藓 */
      if (r() < 0.30) {
        var mx = clamp(c.x + (r() - 0.5) * 3.2, 1.2, 20.8), my = c.y + (r() - 0.5) * 2.6;
        if (len2(mx - c.x, my - c.y) > 1.15) w.moss.push({ x: mx, y: my, r: 0.4 + r() * 0.45, seed: r() * 99, ph: r() * 6 });
      }
      if (r() < 0.7) w.relief.push({ x: r() * 22, y: c.y + r() * 4, rx: 1.3 + r() * 3, ry: 1.2 + r() * 2.6, a: 0.1 + r() * 0.15, lit: r() < 0.5 ? 1 : -1 });
      w.genY = c.y;
    }
    w.height = Math.max(w.genY + 10, 40);
    if(w.surface&&w.surface.indexed!==w.holds.length){bridgeGaps(w);w.surface.extend();}
  }

  /* ===========================================================
     开始一局
     =========================================================== */
  function findAnchors(w, x, y) {
    var mm = minMm();
    var ok = function (h) { return !h.deco && h.w >= mm - 0.01; };
    var hands = w.holds.filter(function (h) {
      return ok(h) && h.y > y - 0.15 && h.y < y + 1.35 && Math.abs(h.x - x) < 1.5;
    }).sort(function (a, b) {
      return Math.abs(a.y - (y + 0.55)) + Math.abs(a.x - x) * 0.5 - (Math.abs(b.y - (y + 0.55)) + Math.abs(b.x - x) * 0.5);
    }).slice(0, 2);
    var feet = w.holds.filter(function (h) {
      return ok(h) && h.y < y - 0.12 && h.y > y - 1.5 && Math.abs(h.x - x) < 1.2 && hands.indexOf(h) < 0;
    }).sort(function (a, b) {
      return Math.abs(a.y - (y - 0.55)) + Math.abs(a.x - x) * 0.4 - (Math.abs(b.y - (y - 0.55)) + Math.abs(b.x - x) * 0.4);
    }).slice(0, 2);
    return { hands: hands, feet: feet };
  }

  function attachStart(w, x, y) {
    var a = findAnchors(w, x, y);
    if (y===1.15 && x===w.startX) {
      const base=w.holds.filter(h=>h.startHold);
      if(base.length===4 && base.every(canGrip))a={hands:base.slice(0,2),feet:base.slice(2)};
    }
    G.limbs.forEach(L=>{L.hold=null;L.free=null;L.drag=false;});
    G.dragging=-1;G.hoverHold=null;G.unbalanced=0;ptr.id=null;ptr.origin=null;
    G.body.tilt=0;G.body.x=x;G.body.y=y;G.falling=false;G.fallV=0;
    const hs=a.hands.sort((l,r)=>l.x-r.x),fs=a.feet.sort((l,r)=>l.x-r.x);
    for(const [i,h] of [hs[0],hs[1],fs[0],fs[1]].entries()){
      if(!w.surface.accepts(h))continue;
      const trial=contacts();trial[i]=h;
      const pose=fitPose(trial,{x,y});
      if(pose){G.limbs[i].hold=h;Object.assign(G.body,pose);}
    }
    G.cam.x=G.body.x;G.cam.y=G.body.y+.2;G.cam.ox=0;
  }

  function startRun(mode, mapId) {
    G._move=0;G._bt=0;
    G.mode = mode;
    G.mapId = mapId;
    G.frozen = false;
    if (mode === 'endless') {
      G.map = { id: 'endless', env: 'extreme', h: 999, w: 22, minW: 15, maxW: 30, tag: '', seq: 3, zh: '无尽深壁', en: 'The Endless Wall', name: LANG === 'zh' ? '无尽深壁' : 'The Endless Wall' };
      G.world = buildEndless();
      G.timeLimit = 0; G.timeLeft = 0;
      G.envOfMap = 'extreme';
    } else {
      var def = null;
      for (var i = 0; i < MAPS.length; i++) if (MAPS[i].id === mapId) def = MAPS[i];
      if (!def) return;
      G.map = def; G.world = buildWorld(def);
      if (def.tiltBands) dlcLedges(G.world, def);
      var k = def.timeK || 5.2;
      G.timeLimit = Math.round(def.h * k);
      G.timeLeft = G.timeLimit;
      G.envOfMap = def.env;
    }
    G.zoom = zoomBase() * VIEW.z;
    G.body.z = 0;
    G.stamina = 100; G.chalk = 3;
    G.elapsed = 0; G.maxY = 0; G.falls = 0; G.result = null; G.xpRun = 0;
    G.fx = []; G.dragging = -1; G.checkpointY = 0; G.winT = 0; G.tipT = 0;
    G.dyno = null; G.oneHand = false; G.standing = false; G.tiltMul = 1; G.tiltName = '';
    _dlcTxt = ''; var _ds = document.getElementById('dlcState'); if (_ds) _ds.classList.add('hidden');
    G.world.surface=makeSurface(G.world);
    G.limbs=[limb('hand',-1),limb('hand',1),limb('foot',-1),limb('foot',1)];
    var sx = G.world.startX, sy = 1.15;
    attachStart(G.world, sx, sy);
    G.startX = sx; G.startY = sy;
    G.state = 'play';
    ui.showScreen(null);
    document.getElementById('screen-result').classList.add('hidden');
    ui.hud.classList.remove('hidden');
    if (!P.tut) { G.frozen = true; ui.showTut(true); }
    G.lastGrab = performance.now();
    ui.toast(t('tip1'), '');
    G.tipT = 6;
    refreshHud(true);
  }

  /* ===========================================================
     物理
     =========================================================== */
  // One world-space surface drives silhouettes, ground contact, grip tests and drawing.
  // Keep one connected sequence through the existing holds at the map's
  // entry grade. A handhold becomes a foothold two hand moves later.
  function bridgeGaps(w){
    const indoor=w.env==='indoor',sx=w.startX,anchors=w.holds.filter(h=>h.startHold);
    const line=w.traverse||(w.traverse=[anchors[2],null,null,anchors[1]]);
    const previous=line.length;
    const y0=anchors[1].y,top=w.height-.11;
    const step=w.endless?.42:(top-y0)/Math.ceil((top-y0)/.423);
    const width=w.endless?34:w.def.minW;
    const phase=hashStr(w.id)%100;
    const taken=new Set(line);
    const limit=w.endless?w.genY-2:top;
    const clean=new Set();
    let cx=w.trackX??sx;
    for(let j=line[1]?line.length:1;;j++){
      if(j===3)continue;
      const base=y0+(j-3)*step;
      if(base>limit+1e-5)break;
      const jitter=.027*(hash(phase+j*19)-.5)*2;
      const y=base+(base>=top-.02?0:jitter);
      if(j>4){
        let course=sx+Math.sin(y*.41+phase)*1.13+Math.sin(y*.16)*w.width*.155;
        if(w.endless){
          const path=w.route.find(p=>p.y>=y);
          if(path)course=path.x;
        }
        cx+=clamp(course-cx,-.083,.083);
      }
      const side=j%2?1:-1;
      const x=cx+side*(.15+.19*hash(j*7+phase));
      let point=null,best=.215;
      for(const h of w.holds){
        if(Math.abs(h.y-y)>.21||Math.abs(h.x-x)>.35||h.deco||taken.has(h))continue;
        const d=Math.hypot(h.x-x,(h.y-y)*2.35);
        if(h.w>=width&&d<best){point=h;best=d;}
      }
      if(!point){
        const mm=width+Math.round(hash(j+phase)*Math.min(5,w.def.maxW-width>0?w.def.maxW-width:3));
        point=makeHold(x,y,mm,indoor?(j%3?'jug':'ledge'):(j%4?'ledge':'pocket'),mulberry32(131*j+phase));
        point.ang=(hash(j*71)-.5)*1.2;
        w.holds.push(point);
      }
      line[j]=point;taken.add(point);
      if(!w.endless){
        for(const h of w.holds){
          if(!taken.has(h)&&!h.startHold&&Math.abs(h.y-point.y)<.48&&Math.hypot(h.x-point.x,h.y-point.y)<(indoor?.53:.30)&&(indoor||h.sys==null||h.sys<0))clean.add(h);
        }
      }
    }
    w.trackX=cx;
    if(!indoor){
      // Recess the new steps in the rock where the generator left a gap.
      for(let i=previous;i<line.length;i++){
        const p=line[i],q=line[i-1];
        if(p.type!=='ledge'||q.type!=='ledge'||hash(i+phase)<.3)continue;
        w.seams.push({pts:[q,p],v:true,br:true});
      }
    }
    if(clean.size)w.holds=w.holds.filter(h=>taken.has(h)||!clean.has(h));
    // Keep the passage clear of lichen without removing the neighbouring hazard.
    for(const m of w.moss){
      for(const h of line){
        if(!h||Math.abs(h.y-m.y)>1.35)continue;
        const margin=m.r+.56;
        if(Math.abs(m.x-h.x)<margin)m.x=h.x+(m.x<h.x?-margin:margin);
      }
    }
  }

  function makeSurface(w){
    bridgeGaps(w);
    const gym=w.env==='indoor',seed=w.def.seq*3,anchors=new Set(),bands=new Map();
    const segments=[],crackBands=new Map(),samples=new WeakSet();
    let indexed=0,stitched=0;
    function band(map,n,item){
      if(!map.has(n))map.set(n,[]);
      map.get(n).push(item);
    }
    function floorVertex(i){
      return gym?0:.07+.05*Math.sin(i*.11)+.055*hash(Math.floor(i/6))+.04*hash(i);
    }
    function floor(x){
      const i=Math.floor(x*8);
      return lerp(floorVertex(i),floorVertex(i+1),x*8-i);
    }
    // The visual crest passes just above the final lip of each route.
    function vertex(i){
      const dx=i/12-w.startX;
      const rise=clamp((Math.abs(dx)-1.2)*.32,0,1)*(.58+.39*Math.sin(dx*1.37+seed)+.23*hash(Math.floor(i/11)));
      return w.height+.16+rise+.042*Math.sin(i*.23)+.09*hash(Math.floor(i/5))+.032*hash(i);
    }
    function crest(x){
      if(w.endless)return Infinity;
      if(gym)return w.height+.21;
      const u=clamp(x,0,w.width)*12,i=Math.floor(u);
      return lerp(vertex(i),vertex(i+1),u-i);
    }
    function sideVertex(j,s){
      const h=j/6;
      if(gym)return s*w.width;
      const sign=s?1:-1;
      let edge=s*w.width;
      if(w.endless){
        const bounds=ridgeBounds(w),level=Math.floor(h),limits=s?bounds.right:bounds.left;
        edge=lerp(limits[level]??edge,limits[level+1]??edge,h-level);
      }
      // The massif broadens into the foot of the mountain.
      const skirt=1.9*Math.exp(-Math.max(0,h)*.47);
      return edge+sign*(skirt+.68+.15*Math.sin(j*.16+s)+.13*hash(j*2+s)+.46*hash(Math.floor(j/11)+s*222));
    }
    function side(y,s){
      const h=clamp(y,0,w.height)*6,j=Math.floor(h);
      return lerp(sideVertex(j,s),sideVertex(j+1,s),h-j);
    }
    function contains(x,y){
      return Number.isFinite(x)&&Number.isFinite(y)&&y>=floor(x)-1e-7&&y<=crest(x)+1e-7&&
        x>=side(y,0)-1e-7&&x<=side(y,1)+1e-7;
    }
    function extend(){
      for(;indexed<w.holds.length;indexed++){
        const h=w.holds[indexed];
        // Relief has parallax, but every contact, seam and limb shares the wall projection.
        h.z=0;
        h.y=clamp(h.y,floor(h.x)+.085,crest(h.x)-.055);
        if(!h.deco&&contains(h.x,h.y)){
          anchors.add(h);
          const n=Math.floor(h.y);
          for(let j=n-1;j<=n+1;j++)band(bands,j,h);
        }
      }
      stitch();
    }
    function stitch(){
    for(;stitched<w.seams.length;stitched++){
      const seam=w.seams[stitched];
      for(let i=1;i<seam.pts.length;i++){
        const a=seam.pts[i-1],b=seam.pts[i],dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy);
        const salt=hash2(a.x,a.y);
        if(!d||(!seam.v&&(d>1.16||salt<.22)))continue;
        // Jitter is in metres, so zooming never changes the collision line.
        const pts=[];
        for(let j=0;j<=6;j++){
          const t=j/6,offset=j===0||j===6?0:(hash(salt*92+j)-.5)*Math.min(.12,d*.25);
          const x=a.x+dx*t+offset*dy/d;
          pts.push({x,y:clamp(a.y+dy*t-offset*dx/d,floor(x)+.085,crest(x)-.055),w:lerp(a.w,b.w,t)});
        }
        const seg={a,b,salt,pts,dx,dy,d};
        segments.push(seg);
        for(let j=Math.floor(Math.min(a.y,b.y)-.9);j<=Math.floor(Math.max(a.y,b.y)+.9);j++)band(crackBands,j,seg);
      }
    }
    }
    extend();
    function onCrack(p,radius){
      let best=null;
      for(const seg of crackBands.get(Math.floor(p.y))||[]){
        if(Math.abs(seg.a.x-p.x)>radius+Math.abs(seg.dx)+.07)continue;
        for(let j=1;j<seg.pts.length;j++){
          const a=seg.pts[j-1],b=seg.pts[j],dx=b.x-a.x,dy=b.y-a.y;
          const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);
          const x=a.x+t*dx,y=a.y+t*dy,d=Math.hypot(x-p.x,y-p.y);
          if(d<radius&&contains(x,y)){
            radius=d;best={x,y,z:0,w:lerp(a.w,b.w,t),type:'crack',ang:0,sample:true};
          }
        }
      }
      if(best)samples.add(best);
      return best;
    }
    function accepts(h){
      return !!h&&(anchors.has(h)||samples.has(h))&&contains(h.x,h.y);
    }
    function hit(h,x,y,pad){
      const {pts,angle}=gripOutline(h,gym);
      const cs=Math.cos(angle),sn=Math.sin(angle),scale=1+.22*(h.pop||0);
      const u=(x*cs+y*sn)/scale,v=(y*cs-x*sn)/scale;
      let inside=false;
      for(let i=0,j=pts.length-1;i<pts.length;j=i++){
        const [ax,ay]=pts[j],[bx,by]=pts[i],dx=bx-ax,dy=by-ay;
        const t=clamp(((u-ax)*dx+(v-ay)*dy)/(dx*dx+dy*dy||1),0,1);
        if((u-ax-dx*t)**2+(v-ay-dy*t)**2<=pad*pad)return true;
        if((ay>v)!==(by>v)&&u<ax+dx*(v-ay)/dy)inside=!inside;
      }
      return inside;
    }
    return {floor,side,crest,contains,segments,onCrack,accepts,hit,extend,get indexed(){return indexed;},
      near:y=>bands.get(Math.floor(y))||[]};
  }

  const gripOutlines=new WeakMap();
  function gripOutline(h,gym){
    if(gripOutlines.has(h))return gripOutlines.get(h);
    const shape=gripShape(h,gym),pts=[],seed=hash2(h.x,h.y);
    const {a,b}=shape;
    if(gym){
      for(let j=0;j<13;j++){
        const t=j/13*2*Math.PI,s=1+hash(j+seed)*.22;
        pts.push([Math.cos(t)*s*a,Math.sin(t)*s*b+Math.sin(2*t)*seed*b*.29]);
      }
    }else{
      for(let j=0;j<17;j++){
        const ang=j*Math.PI/8,t=.73+.51*hash(seed*116+(j%16)*5);
        pts.push([a*t*Math.cos(ang),b*t*Math.sin(ang)+b*.28*Math.sin(3*ang+seed*12)]);
      }
    }
    shape.pts=pts;
    gripOutlines.set(h,shape);
    return shape;
  }

  function gripShape(h,gym){
    if(gym){
      const r=.063+h.w*.0052;
      return {a:r*(h.type==='jug'?1.23:1.06),b:r*(h.type==='pod'?1.15:.75),angle:h.ang*.48};
    }
    const seed=hash2(h.x,h.y);
    let a=.043+Math.min(58,h.w)*.0059,b=a*(.22+.2*seed);
    if(h.type==='pocket'){a*=.79;b=a*(.38+seed*.43);}
    if(h.type==='pod'){a*=.53;b=a*1.24;}
    if(h.type==='ledge')a*=1.42;
    if(h.type==='crack'){a*=1.42;b*=.57;}
    if(h.type==='crack'&&h.sys>=0){
      if(h.sys===90||seed<.28){a*=.71;b*=.71;}
      else {a=Math.max(.018,h.w*.00143)*.79;b=a*1.65;}
    }
    return {a,b,angle:h.ang*(h.type==='pocket'||h.type==='pod'?.52:.26)};
  }

  // Metres in the wall plane. Both the pose solver and the two-bone rig use these lengths.
  function limb(kind,side){
    const arm=kind==='hand';
    /* 手根（肩关节）往外挪到 ±0.215，肩线才比原来的 ±0.20 宽一档，
       手臂是从肩膀里长出来的，不是贴在胸侧 —— 光靠加粗三角肌补不出肩宽 */
    return {kind,side,ox:side*(arm?.198:.13),oy:arm?.24:-.23,reach:arm?.76:.95,
      hold:null,drag:false,free:null,sp:{x:0,y:0}};
  }
  function socket(L,body=G.body){
    const a=body.tilt||0,c=Math.cos(a),s=Math.sin(a);
    return {x:body.x+c*L.ox+s*L.oy,y:body.y+c*L.oy-s*L.ox};
  }
  function attached(){return G.limbs.filter(L=>L.hold);}
  function contacts(exclude=-1){return G.limbs.map((L,i)=>i===exclude?null:L.hold);}

  // A fixed anchor restricts the torso centre to a disk. The closest legal
  // centre lies at the desired point, one boundary, or two intersecting boundaries.
  function fitPose(holds,aim,tilt=0,ceiling=Infinity){
    const disks=[],w=G.world;
    let bottom=.5;
    for(let i=0;i<4;i++){
      const h=holds[i];if(!h)continue;
      const L=G.limbs[i],d=socket(L,{x:0,y:0,tilt});
      disks.push({x:h.x-d.x,y:h.y-d.y,r:L.reach-.004});
      if(i>=2)bottom=Math.max(bottom,h.y+.11);
    }
    const left=.12,right=w.width-.12,top=Math.min(w.height+.1,ceiling);
    if(top<bottom)return null;
    let best=null,cost=Infinity;
    function test(x,y){
      if(x<left-1e-7||x>right+1e-7||y<bottom-1e-7||y>top+1e-7)return;
      const d=(x-aim.x)**2+(y-aim.y)**2;
      if(d>=cost)return;
      for(const b of disks)if((x-b.x)**2+(y-b.y)**2>b.r*b.r+1e-8)return;
      if(!w.surface.contains(x,y))return;
      cost=d;best={x,y,tilt};
    }
    test(clamp(aim.x,left,right),clamp(aim.y,bottom,top));
    if(best)return best;
    for(let i=0;i<disks.length;i++){
      const a=disks[i],dx=aim.x-a.x,dy=aim.y-a.y,f=a.r/(Math.hypot(dx,dy)||1);
      test(a.x+dx*f,a.y+dy*f);
      for(const y of [bottom,top]){
        const d=a.r*a.r-(y-a.y)**2;
        if(d>=0){const v=Math.sqrt(d);test(a.x-v,y);test(a.x+v,y);}
      }
      for(const x of [left,right]){
        const d=a.r*a.r-(x-a.x)**2;
        if(d>=0){const v=Math.sqrt(d);test(x,a.y-v);test(x,a.y+v);}
      }
      for(let j=0;j<i;j++){
        const b=disks[j],u=b.x-a.x,v=b.y-a.y,d2=u*u+v*v;
        if(d2<1e-10||d2>(a.r+b.r)**2||d2<(a.r-b.r)**2)continue;
        const t=.5+(a.r*a.r-b.r*b.r)/(2*d2);
        const off=Math.sqrt(Math.max(0,a.r*a.r/d2-t*t));
        test(a.x+u*t-v*off,a.y+v*t+u*off);
        test(a.x+u*t+v*off,a.y+v*t-u*off);
      }
    }
    return best;
  }
  function posture(holds){
    const hands=holds.slice(0,2).filter(Boolean),feet=holds.slice(2).filter(Boolean);
    if(!hands.length&&!feet.length)return null;
    const avg=(arr,key)=>arr.reduce((v,h)=>v+h[key],0)/arr.length;
    const hx=hands.length?avg(hands,'x'):avg(feet,'x'),hy=hands.length?avg(hands,'y'):0;
    const fx=feet.length?avg(feet,'x'):hx;
    const x=lerp(hx,fx,feet.length===2?.52:.32);
    let y=hy-(hands.length===2?.65:.9);
    if(feet.length){
      const stand=avg(feet,'y')+(feet.length===2?.89:.77);
      y=hands.length?Math.max(y,Math.min(stand,hy-.44)):stand;
    }
    return {x,y,tilt:clamp((hx-fx)*.27,-.24,.24)};
  }
  function solveBodyTarget(){
    const holds=contacts(),goal=posture(holds);
    if(!goal)return null;
    const lean=lerp(G.body.tilt||0,goal.tilt,.25);
    return fitPose(holds,goal,lean)||fitPose(holds,goal,G.body.tilt);
  }

  function planGrab(i,h){
    const w=G.world,L=G.limbs[i];
    if(!L||!w.surface.accepts(h)||!canGrip(h)||G.falling)return null;
    if(Math.abs(h.y-G.body.y)>1.92||Math.abs(h.x-G.body.x)>1.98)return null;
    const holds=contacts(i);
    if(holds.some(p=>p&&Math.hypot(p.x-h.x,p.y-h.y)<.085))return null;
    const others=holds.filter(Boolean);
    if(!others.length)return null;
    const feet=holds.slice(2).filter(Boolean),hands=holds.slice(0,2).filter(Boolean);
    const arm=i<2;
    if(!arm&&h.y>G.body.y+.025)return null;
    const shoulder=socket(L);
    if(Math.hypot(h.x-shoulder.x,h.y-shoulder.y)>L.reach+(arm?.87:.54))return null;
    // Stand on the existing footholds before reaching. A dangling hand
    // cannot lift the body by using a hold it has yet to catch.
    let ceiling=G.body.y+(arm?.76:.35);
    if(arm){
      const byHands=hands.length?hands[0].y-(feet.length===2?-.18:feet.length?-.03:.43):Infinity;
      ceiling=Math.min(ceiling,byHands);
      if(feet.length)ceiling=Math.min(ceiling,Math.max(...feet.map(p=>p.y))+(feet.length===2?1.17:1.06));
      if(h.y>ceiling+1.08)return null;
    }
    holds[i]=h;
    const lean=clamp((h.x-G.body.x)*.21*(arm?1:-1),-.27,.27);
    const goal={x:G.body.x,y:G.body.y};
    return fitPose(holds,goal,G.body.tilt,ceiling)||fitPose(holds,goal,lean,ceiling)||
      fitPose(holds,goal,0,ceiling);
  }

  function updateBody(dt) {
    /* DLC：起跳飞行期间接管身体 */
    if (G.dyno) { updateDyno(dt); return; }
    const a=attached();
    /* DLC：两只脚都踩在平台/大点上，可以松手站住不耗体力 */
    const plateStand = a.length === 2 && a[0].kind === 'foot' && a[1].kind === 'foot' &&
      isPlate(a[0].hold) && isPlate(a[1].hold);
    G.standing = plateStand && !G.falling;
    if (G.oneHand && a.filter(function (L) { return L.kind === 'hand'; }).length >= 2) G.oneHand = false;
    G.unbalanced=a.some(L=>L.kind==='hand')?0:G.unbalanced+dt*(G.oneHand?0.45:1);
    if(!a.length||(G.unbalanced>.92 && !G.standing)){
      if(!G.falling){
        for(const L of G.limbs)L.hold=null;
        G.falling=true;G.fallV=0;
      }
      G.body.y-=G.fallV*dt;G.fallV+=9.81*dt;
      if(G.body.y<=G.world.surface.floor(G.body.x)+.42)respawn();
      return;
    }
    let target=solveBodyTarget();
    if(G.dragging>=0){
      const i=G.dragging,L=G.limbs[i];
      const candidate=pickHold({x:ptr.x,y:ptr.y}),preview=planGrab(i,candidate);
      G.hoverHold=preview?candidate:null;
      if(preview)target=preview;
      else if(L.free){
        const s=socket(L),d=Math.hypot(L.free.x-s.x,L.free.y-s.y)||1;
        const reach=clamp(1-L.reach*.88/d,0,.45);
        const shift={x:G.body.x+(L.free.x-s.x)*reach,y:G.body.y+(L.free.y-s.y)*reach};
        const still=contacts(),foot=still[2]||still[3];
        const cap=i<2&&!foot?(still[1-i]?.y??G.body.y)-.43:G.body.y+.24;
        target=fitPose(still,shift,G.body.tilt,cap)||target;
      }
    }
    if(!target)return;
    const speed=1-Math.exp(-dt*13);
    const next={x:lerp(G.body.x,target.x,speed),y:lerp(G.body.y,target.y,speed)};
    const pose=fitPose(contacts(),next,lerp(G.body.tilt||0,target.tilt,speed));
    if(pose)Object.assign(G.body,pose);
    if (G.body.y > G.maxY) {
      G.maxY = G.body.y;
      if (G.world.endless) {
        /* 无尽：每 30 米更新落脚点 */
        var cp = Math.floor(G.body.y / 30) * 30;
        if (cp > G.checkpointY && cp > 0) {
          G.checkpointY = cp;
          ui.toast(t('checkpoint') + ' ' + cp + ' m', 'good');
          G.xpRun += 25;
        }
      }
    }
  }

  function respawn(mossy) {
    var wasFalling = G.falling;
    G.falling = false; G.fallV = 0;
    G.dyno = null; G.oneHand = false; G.standing = false;
    const checkpoint=G.world.checkpoints?.find(c=>c.y===G.checkpointY);
    var x=checkpoint?checkpoint.x:G.startX;
    var y = G.checkpointY > 0 ? G.checkpointY + 1.15 : G.startY;
    if (!G.world.endless) { x = G.startX; y = G.startY; }
    attachStart(G.world, x, y);
    G.falls++;
    G.stamina = Math.max(G.stamina, 55);
    if (!mossy) ui.toast(t('fell'), 'bad');
    for (var i = 0; i < 16; i++) spawnDust(G.body.x, G.body.y, 0.6);
    shake(6);
  }
  function respawnAtCheckpoint() { respawn(false); }

  /* =================================================================
     DLC 扩展：起跳 / 单手 / 站立 / 坡度   （原版玩法一行没动，全是新增）
     ================================================================= */
  var DLC = { jumpCost: 50, armFactor: 3.0 };

  /* 当前高度所在的坡度系数：竖直 1、仰角 2、天花板 5、缓坡 0.5 */
  function tiltBandsOf(w) {
    if (!w) return null;
    return w.tiltBands || (w.def && w.def.tiltBands) || null;
  }
  function tiltAt(y) {
    var b = tiltBandsOf(G.world);
    if (!b) return 1;
    for (var i = 0; i < b.length; i++) if (y >= b[i].y0 && y <= b[i].y1) return b[i].mul;
    return 1;
  }
  function tiltNameAt(y) {
    var b = tiltBandsOf(G.world);
    if (!b) return '';
    for (var i = 0; i < b.length; i++) if (y >= b[i].y0 && y <= b[i].y1) return b[i].name;
    return '';
  }

  /* 平台类抓点：可以踩着站住（脚踩两个这种点就能松手） */
  function isPlate(h) {
    return !!h && (h.plate === true || h.type === 'plate' || h.type === 'jug' ||
      h.type === 'ledge' || h.w >= 40);
  }

  /* DLC：在缓坡/仰角段里，把成对挨着的两个真实抓点加宽成「平台」，
     让玩家能双脚踩上去松手歇气。只用已有抓点，不改地形也不会出现抓不到的点。 */
  function dlcLedges(w, def) {
    var bands = def.tiltBands || [];
    for (var bi = 0; bi < bands.length; bi++) {
      var b = bands[bi];
      if (b.mul > 2) continue;                       /* 天花板不给休息台 */
      var y0 = b.y0 + 1.4, y1 = Math.min(b.y1, w.height - 1.6);
      if (y1 - y0 < 1.2) continue;
      for (var y = y0; y <= y1; y += 3.0) {
        var cand = [];
        for (var i = 0; i < w.holds.length; i++) {
          var h = w.holds[i];
          if (h.deco || h.startHold) continue;
          if (h.y > y - 0.5 && h.y < y + 0.5 && h.w >= 26) cand.push(h);
        }
        var best = null, bd = 1e9;
        for (var p = 0; p < cand.length; p++) {
          for (var q = p + 1; q < cand.length; q++) {
            var a = cand[p], c = cand[q];
            var dx = Math.abs(a.x - c.x), dy = Math.abs(a.y - c.y);
            if (dx < 0.5 || dx > 1.3 || dy > 0.3) continue;
            var d = Math.abs((a.y + c.y) / 2 - y) + dx * 0.12;
            if (d < bd) { bd = d; best = [a, c]; }
          }
        }
        if (!best) continue;
        for (var z = 0; z < 2; z++) {
          var t = best[z];
          t.w = Math.max(t.w, 47); t.plate = true; t.type = 'ledge';
        }
      }
    }
  }

  /* ---- 起跳（dyno）：一次 50 体力，飞起来后必须用手接住 ---- */
  function doDyno() {
    if (G.state !== 'play' || G.frozen || G.falling || G.dyno) return;
    if (G.stamina < DLC.jumpCost) {
      ui.toast('体力不够起跳（要 ' + DLC.jumpCost + '）', 'bad');
      beep(150, 0.12, 'square', 0.04);
      return;
    }
    var target = null, bestScore = -1e9;
    for (var i = 0; i < G.world.holds.length; i++) {
      var h = G.world.holds[i];
      if (!G.world.surface.accepts(h) || !canGrip(h)) continue;
      var dy = h.y - G.body.y, dx = Math.abs(h.x - G.body.x);
      if (dy < 0.42 || dy > 1.7 || dx > 1.15) continue;
      var score = dy - dx * 0.45;
      if (score > bestScore) { bestScore = score; target = h; }
    }
    if (!target) { ui.toast('上面没有够得着的点', ''); return; }
    G.stamina -= DLC.jumpCost;
    G.oneHand = false;
    for (var k = 0; k < G.limbs.length; k++) { G.limbs[k].hold = null; G.limbs[k].drag = false; }
    G.dragging = -1;
    G.dyno = { t: 0, dur: 0.78, x0: G.body.x, y0: G.body.y, tx: target.x, ty: target.y, target: target };
    G.dynoTarget = target; G.dynoGraceUntil = 0;
    beep(320, 0.09, 'square', 0.045);
    ui.hint('飞起来了 — 现在点一下上面的点，单手合上');
  }

  function updateDyno(dt) {
    var d = G.dyno;
    d.t += dt;
    var p = Math.min(1, d.t / d.dur);
    var rise = Math.min(1, p * 1.12);
    G.body.x = lerp(d.x0, d.tx, p);
    G.body.y = d.y0 + (d.ty - d.y0) * rise + Math.sin(p * Math.PI) * 0.12;
    if (p >= 1) { G.dynoGraceUntil = performance.now() + 650; G.dyno = null; G.falling = true; G.fallV = 0.2; G.oneHand = false; }
  }

  /* 空中出手：必须点在飞过头顶那个点附近，合上才算接住 */
  function tryDynoCatch(p) {
    var d = G.dyno;
    var fallback = d ? d.target
      : (G.dynoTarget && performance.now() < (G.dynoGraceUntil || 0) ? G.dynoTarget : null);
    if (!d && !fallback) return;
    var wp = unproj(p.x - G.cam.shakeX, p.y - G.cam.shakeY, 0);
    var best = null, bd = 1e9;
    for (var i = 0; i < G.world.holds.length; i++) {
      var h = G.world.holds[i];
      if (!G.world.surface.accepts(h) || !canGrip(h)) continue;
      var dx = h.x - wp.x, dy = h.y - wp.y;
      if (Math.abs(dx) > 0.98 || Math.abs(dy) > 0.98) continue;
      var dd = Math.hypot(dx, dy);
      if (dd < bd) { bd = dd; best = h; }
    }
    /* 点到哪儿都算出手：够不到别的点就抓起跳时锁定的那个点 */
    if (!best) best = fallback;
    if (!best) return;
    var above = best.y - G.body.y, side = Math.abs(best.x - G.body.x);
    if (above < -0.15 || above > 1.3 || side > 1.15) best = fallback;
    if (!best) return;
    var li = best.x < G.body.x ? 0 : 1;
    G.dyno = null; G.dynoGraceUntil = 0; G.falling = false; G.fallV = 0;
    G.limbs[0].hold = null; G.limbs[1].hold = null;
    G.limbs[2].hold = null; G.limbs[3].hold = null;
    G.limbs[li].hold = best;
    G.body.x = best.x; G.body.y = best.y - 0.72;
    G.oneHand = true; G.lastGrab = performance.now();
    best.pop = 1;
    beep(700, 0.07, 'triangle', 0.04);
    shake(3);
    for (var q = 0; q < 8; q++) spawnDust(best.x, best.y, 0.7);
    ui.toast('单手接住！再抓一只手就稳了', 'good');
  }

  /* ---------------- 体力 ---------------- */
  function updateStamina(dt) {
    if (G.dyno) return;                       /* DLC：飞行中不按挂点结算 */
    var h = 0, f = 0, sumW = 0, cnt = 0, a = attached();
    for (var i = 0; i < a.length; i++) {
      if (a[i].kind === 'hand') h++; else f++;
      sumW += a[i].hold.w; cnt++;
    }
    if (!cnt) { h = 0; f = 0; }
    var load;
    if (h >= 2 && f >= 2) load = 0.42;
    else if (h >= 2 && f === 1) load = 0.80;
    else if (h >= 2 && f === 0) load = 1.65;
    else if (h === 1 && f >= 2) load = 0.95;
    else if (h === 1 && f === 1) load = 1.75;
    else if (h === 0) load = 2.40;
    else load = 2.10;

    var avgW = cnt ? sumW / cnt : 20;
    var thin = clamp((32 - avgW) / 24, 0, 1);
    var mul = 1 + thin * 0.72;
    if (G.world.tag === 'wet') mul *= 1.16;
    if (G.world.tag === 'icy') mul *= 1.24;
    if (G.world.tag === 'slab') mul *= 1.10;

    // Hanging to one side or spreading far from the support line loads the arms.
    const feet=a.filter(L=>L.kind==='foot').map(L=>L.hold.x);
    const imbalance=feet.length?Math.max(0,Math.min(...feet)-G.body.x,G.body.x-Math.max(...feet)-.08):0;
    const strain=a.reduce((sum,L)=>{
      const joint=socket(L);
      return sum+Math.max(0,Math.abs(joint.x-L.hold.x)/L.reach-.53);
    },0);
    mul*=1+clamp(imbalance*.34+strain*.24,0,.28);
    /* DLC：坡度系数（缓坡 0.5 / 竖直 1 / 仰角 2 / 天花板 5） */
    var tm = tiltAt(G.body.y);
    G.tiltMul = tm; G.tiltName = tiltNameAt(G.body.y);
    mul *= tm;
    /* DLC：只剩一只手挂着 —— 单手消耗是正常的 3 倍 */
    if (G.oneHand && h === 1) mul *= DLC.armFactor;
    var idle = (performance.now() - G.lastGrab) > 900 && G.dragging < 0;
    var resting = (h >= 1 && f >= 2 && idle && !G.falling);
    var standingRest = G.standing && h === 0 && !G.falling;
    if (standingRest && G.stamina < 100) {
      G.stamina = Math.min(100, G.stamina + 7.5 * dt);
    } else if (resting && G.stamina < 100) {
      G.stamina = Math.min(100, G.stamina + 4.6 * dt / (1+imbalance+strain*.48));
    } else if (!G.falling) {
      G.stamina -= load * mul * 1.42 * dt;
    }
    if (G.stamina <= 0) {
      G.stamina = 0;
      G.slipT += dt;
      if (G.slipT > 0.62) {
        G.slipT = 0;
        var arr = attached();
        if (arr.length) {
          var L = arr[Math.floor(Math.random() * arr.length)];
          L.hold = null;
          ui.toast(t('hp'), 'bad');
          beep(120, 0.16, 'sawtooth', 0.05);
          shake(4);
        }
      }
    } else G.slipT = 0;
  }

  /* ---------------- 苔藓 ---------------- */
  function checkMoss() {
    for (var i = 0; i < G.world.moss.length; i++) {
      var m = G.world.moss[i];
      if (len2(m.x - G.body.x, m.y - G.body.y) < m.r * 0.82) { hitMoss(); return; }
      for (var j = 0; j < G.limbs.length; j++) {
        var L = G.limbs[j];
        if (L.hold && len2(L.hold.x - m.x, L.hold.y - m.y) < m.r * 0.7) { hitMoss(); return; }
      }
    }
  }
  function hitMoss() {
    var lv = levelOf(P.xp);
    if (lv > 1) { P.xp = LEVELS[lv - 2].xp; saveP(); }
    G.mossHitFx = 1.2;
    G.falls++;
    G.checkpointY = 0;
    G.stamina = Math.max(G.stamina, 45);
    attachStart(G.world, G.startX, G.startY);
    ui.toast(t('mossHit'), 'bad');
    beep(90, 0.4, 'sawtooth', 0.07);
    shake(12);
    for (var i = 0; i < 26; i++) spawnDust(G.body.x, G.body.y + 0.4, 1.4, 'moss');
    refreshHud(true);
  }

  /* ---------------- 粒子 ---------------- */
  function spawnDust(x, y, spd, kind) {
    var a = Math.random() * Math.PI * 2, v = (spd || 1) * (0.4 + Math.random() * 1.2);
    G.fx.push({
      x: x, y: y, vx: Math.cos(a) * v * 0.6, vy: Math.sin(a) * v,
      life: 0.5 + Math.random() * 0.8, t: 0, r: 0.02 + Math.random() * 0.05,
      kind: kind || 'dust'
    });
  }
  function updateFx(dt) {
    for (var i = G.fx.length - 1; i >= 0; i--) {
      var p = G.fx[i];
      p.t += dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy -= 1.2 * dt; p.vx *= 0.97;
      if (p.t > p.life) G.fx.splice(i, 1);
    }
    if (G.mossHitFx > 0) G.mossHitFx = Math.max(0, G.mossHitFx - dt);
    if (G.levelUpFx > 0) G.levelUpFx = Math.max(0, G.levelUpFx - dt);
  }
  function shake(v) { G.cam.shakeX = (Math.random() - 0.5) * v; G.cam.shakeY = (Math.random() - 0.5) * v; }

  /* ---------------- 抓握 ---------------- */
  function canGrip(hold) { return hold.w >= minMm() - 0.01; }

  function tryGrab(li,hold){
    if(!G.world.surface.accepts(hold))return false;
    if(!canGrip(hold)){ui.toast(t('tooNarrow')+' · '+Math.round(hold.w)+'mm','bad');beep(160,.1,'square',.03);return false;}
    const pose=planGrab(li,hold);
    if(!pose){
      ui.toast(t(li<2?'stepUp':'tooFar'),'bad');beep(150,.1,'square',.03);return false;
    }
    Object.assign(G.body,pose);
    const L=G.limbs[li];L.hold=hold;L.free=null;
    hold.pop=1;G.lastGrab=performance.now();
    beep(L.kind==='hand'?620:420,.06,'triangle',.035);
    for(let q=0;q<5;q++)spawnDust(hold.x,hold.y,.5);
    return true;
  }

  /* ---------------- 输入：只允许一只手拖 ---------------- */
  var ptr = { id: null, mode: null, limb: -1, x: 0, y: 0, moved: false, downX: 0, downY: 0, lastX: 0, lastY: 0 };

  /* 3D 页会接管屏幕→世界的换算（相机可绕角色旋转时仍然对得上） */
  function screenWorld(px, py, z) {
    var R = window.__R3D;
    if (R && R.ready && R.unproject) {
      var q = R.unproject(px, py);
      if (q) return q;
    }
    return unproj(px - G.cam.shakeX, py - G.cam.shakeY, z);
  }
  /* 3D 转视角时，2D 叠加层（粉尘、坡度线、拾取点）也要跟着 3D 相机走 */
  function projS(x, y, z) {
    var R = window.__R3D;
    if (R && R.ready && R.orbited && R.orbited()) {
      var s = R.toScreen(x, y, z || 0);
      return { x: s.x, y: s.y, k: scaleAt(z || 0) };
    }
    return proj(x, y, z);
  }
  function orbitOn() {
    var R = window.__R3D;
    return !!(R && R.ready && R.orbited && R.orbited());
  }
  /* 肢体末端的屏幕坐标（拾取 / 悬停用） */
  function limbScreenPos(L) {
    if (orbitOn()) {
      var r = limbRig(L);
      var s = window.__R3D.toScreen(G.body.x + r.c[0] / 100, G.body.y - r.c[1] / 100, r.c[2] / 100);
      return { x: s.x, y: s.y, k: scaleAt(0) };
    }
    var sp = limbEndPos(L);
    sp.x += G.cam.shakeX; sp.y += G.cam.shakeY;
    return sp;
  }

  function canvasPos(e) {
    var r = cv.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }
  function pickLimb(p) {
    var best = -1, bd = 999;
    for (var i = 0; i < 4; i++) {
      var s = G.limbs[i].sp;
      var d = len2(s.x - p.x, s.y - p.y);
      if (d < bd) { bd = d; best = i; }
    }
    var rad = Math.max(48, Math.min(74, W * 0.07));
    return bd < rad ? best : -1;
  }
  function pickHold(p) {
    const w=G.world,wp=screenWorld(p.x,p.y,0),k=scaleAt(0);
    if(!w.surface.contains(wp.x,wp.y))return null;
    // Touch tolerance only enlarges the selection. Contact always lands on the visible feature.
    const pad=ptr.touch?23:9;
    let best=null,cost=Infinity;
    for(const h of w.surface.near(wp.y)){
      const dx=(wp.x-h.x)*k,dy=(wp.y-h.y)*k;
      if(Math.abs(dx)>k*.62+pad||Math.abs(dy)>k*.52+pad)continue;
      const d=Math.hypot(dx,dy);
      if(d<cost&&w.surface.hit(h,dx/k,dy/k,pad/k)){cost=d;best=h;}
    }
    if(cost<4)return best;
    return w.surface.onCrack(wp,Math.min(cost,pad+3)/k)||best;
  }

  function onDown(e) {
    if (G.state !== 'play' || G.frozen || ptr.id!==null) return;
    /* DLC：飞在半空时，点屏幕 = 出手去抓 */
    if (G.dyno) { tryDynoCatch(canvasPos(e)); e.preventDefault(); return; }
    /* DLC：刚飞过头还没落地，补抓窗口内再点一下也认 */
    if (G.falling && G.dynoTarget && performance.now() < (G.dynoGraceUntil || 0)) { tryDynoCatch(canvasPos(e)); e.preventDefault(); return; }
    ptr.touch=e.pointerType==='touch';
    if (!AC && P.sfx) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (err) { } }
    var p = canvasPos(e);
    var li = pickLimb(p);
    try { cv.setPointerCapture(e.pointerId); } catch (_) {}
    ptr.id = e.pointerId; ptr.x = p.x; ptr.y = p.y;
    ptr.downX = p.x; ptr.downY = p.y; ptr.moved = false;
    if (li >= 0) {
      ptr.mode = 'limb'; ptr.limb = li;
    } else {
      ptr.mode = 'pan';
      ptr.panStart = p.x; ptr.panCam = G.cam.ox;
      ptr.lastX = p.x; ptr.lastY = p.y;
      /* 双击空白 = 视角归位（转完看回正面） */
      ptr.tapAt=performance.now();
      ptr.tapX=e.clientX;ptr.tapY=e.clientY;ptr.tapCandidate=true;
    }
    /* 长按 1 秒进入视角模式：之后拖动就是绕人做三维环绕。
       手机上很容易一按就压到手脚上被抓走，只有长按才稳定拿到视角。 */
    if (ptr.lookTimer) { clearTimeout(ptr.lookTimer); ptr.lookTimer = 0; }
    if (ptr.mode==='pan' && window.__R3D && window.__R3D.orbitBy) {
      ptr.lookTimer = setTimeout(function () {
        ptr.lookTimer = 0;
        if (ptr.id === null) return;
        if (len2(ptr.x - ptr.downX, ptr.y - ptr.downY) > 120) return;
        if (ptr.moved || (ptr.mode==="pan"&&!ptr.tapCandidate)) return;
        if (ptr.mode === 'limb' && ptr.limb >= 0) {
          var LL = G.limbs[ptr.limb];
          if (LL && LL.drag) LL.drag = false;
          ptr.origin = null;
        }
        ptr.mode = 'look';
        ptr.lastX = ptr.x; ptr.lastY = ptr.y;
        window.__R3D.look = true;
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (err) { } }
        ui.toast('视角模式 · 拖动绕人环绕，松手退出', '');
      }, 1000);
    }
    e.preventDefault();
  }
  function onMove(e) {
    if (ptr.id !== e.pointerId) return;
    var p = canvasPos(e);
    ptr.x = p.x; ptr.y = p.y;
    if(Math.hypot(e.clientX-ptr.tapX,e.clientY-ptr.tapY)>9)ptr.tapCandidate=false;
    if (ptr.mode === 'look') {
      var R3l = window.__R3D;
      if (R3l && R3l.orbitBy) R3l.orbitBy(p.x - ptr.lastX, p.y - ptr.lastY);
      ptr.lastX = p.x; ptr.lastY = p.y;
      e.preventDefault();
      return;
    }
    if (ptr.mode === 'pan') {
      /* 3D 版：拖空白 = 绕着攀爬者转视角（真 3D 环绕），不是平移 */
      var R3 = window.__R3D;
      if (R3 && R3.ready && R3.orbitBy) {
        R3.orbitBy(p.x - ptr.lastX, p.y - ptr.lastY);
        ptr.lastX = p.x; ptr.lastY = p.y;
      } else {
        G.cam.ox = clamp(ptr.panCam - (p.x - ptr.panStart) / G.zoom, -7, 7);
      }
    } else if (ptr.mode === 'limb') {
      if (!ptr.moved && len2(p.x - ptr.downX, p.y - ptr.downY) > 7) {
        ptr.moved = true;
        ptr.origin=G.limbs[ptr.limb].hold;
        G.limbs[ptr.limb].hold = null;
        G.limbs[ptr.limb].drag = true;
        G.dragging = ptr.limb;
        G.hoverHold = null;
      }
      if (!ptr.moved) return;
      var L = G.limbs[ptr.limb];
      L.free=screenWorld(p.x,p.y,0);
      const cand=pickHold(p);
      G.hoverHold=planGrab(ptr.limb,cand)?cand:null;
    }
    e.preventDefault();
  }
  function onUp(e) {
    if(ptr.id!==e.pointerId)return;
    // Only two stationary taps in the same place recenter the view.
    if(ptr.mode==='pan' && ptr.tapCandidate && e.type==='pointerup' && performance.now()-ptr.tapAt<300 &&
       Math.hypot(e.clientX-ptr.tapX,e.clientY-ptr.tapY)<=9) {
      const now=performance.now();
      if(ptr.lastTap && now-ptr.lastTap<330 && Math.hypot(e.clientX-ptr.tx,e.clientY-ptr.ty)<32) {
        window.__R3D?.resetOrbit?.();ptr.lastTap=0;
      }else{ptr.lastTap=now;ptr.tx=e.clientX;ptr.ty=e.clientY}
    }else ptr.lastTap=0;
    if(ptr.mode==='limb'&&ptr.limb>=0){
      const L=G.limbs[ptr.limb];
      L.drag=false;
      if(!ptr.moved){
        if(e.type==='pointerup'&&L.hold)ui.toast(Math.round(L.hold.w)+'mm · '+(canGrip(L.hold)?'✓':'×'),'');
      }else{
        const cancel=e.type==='pointercancel'||G.state!=='play';
        const target=cancel?null:pickHold(canvasPos(e));
        // Dropping on empty space deliberately frees the limb. On a cancelled
        // or impossible grab, recover the previous anchor only if still in reach.
        if((cancel||(target&&!tryGrab(ptr.limb,target)))&&ptr.origin&&!G.falling){
          const old=contacts();old[ptr.limb]=ptr.origin;
          const pose=fitPose(old,G.body,G.body.tilt);
          if(pose&&Math.hypot(pose.x-G.body.x,pose.y-G.body.y)<.35){
            Object.assign(G.body,pose);L.hold=ptr.origin;
          }
        }
        L.free=null;G.dragging=-1;G.hoverHold=null;
      }
    }
    ptr.origin=null;
    if (ptr.lookTimer) { clearTimeout(ptr.lookTimer); ptr.lookTimer = 0; }
    if (window.__R3D) window.__R3D.look = false;
    ptr.id = null; ptr.mode = null; ptr.limb = -1; ptr.moved = false;
    try { cv.releasePointerCapture(e.pointerId); } catch (err) { }
    e.preventDefault();
  }

  /* ===========================================================
     渲染
     =========================================================== */

  // Photograph plates live in data.js so a local copy still needs just four files.
  const plates = {};
  for (const [key,src] of Object.entries(window.CLIMB_ART || {})) {
    const bitmap = new Image();
    bitmap.src = src;
    plates[key] = bitmap;
    if(key!=='vista')document.documentElement.style.setProperty('--climb-'+key, 'url("'+src+'")');
  }
  function ready(img){return img && img.complete && img.naturalWidth;}
  // The row of the panorama, stone tint, direct light and bounce all belong to the same landscape.
  const environments={
    gym:    {rock:'#a58e77', sun:'#fff4d9', shade:'#17304b'},
    coast:  {row:0,rock:'#58788a',sun:'#ffdea5',shade:'#123952'},
    canyon: {row:1,rock:'#c06236',sun:'#ffc57c',shade:'#572537'},
    cave:   {row:2,rock:'#365854',sun:'#d5efc9',shade:'#061e26'},
    ice:    {rock:'#accfe4',sun:'#eefaff',shade:'#224363'},
    alpine: {rock:'#676e78',sun:'#ffdaaa',shade:'#253452'}
  };
  function environment(w){
    if(w.env==='indoor')return environments.gym;
    if(w.id==='out-4')return environments.cave;
    if(w.id==='out-3'||w.id==='ex-9'||w.tag==='wet')return environments.coast;
    if(['out-1','out-9','out-10','ex-6'].includes(w.id))return environments.canyon;
    return w.tag==='icy'||w.id==='ex-10'?environments.ice:environments.alpine;
  }
  // Only the roof structure uses the hall plate. The windows have no
  // decorative resin holds that could be mistaken for playable anchors.
  function gymWindows(w,base){
    const k=base.k,head=Math.min(H*.28,wallTopScreen(w)*.45+H*.12);
    const sill=Math.min(H*1.24,base.y-.78*k);
    const offset=(w.startX-G.cam.x)*k;
    if(ready(plates.sky)){
      const img=plates.sky,scale=Math.max(W*1.16/img.width,H*1.18/img.height);
      const x=(W-img.width*scale)/2+clamp(offset*.055,-W*.07,W*.07);
      const y=clamp(-.18*H+G.cam.y*k*.033,H-img.height*scale,0);
      ctx.drawImage(img,x,y,img.width*scale,img.height*scale);
    }
    ctx.fillStyle=ramp(0,0,0,H,'#28455aa6','#b7d9e066','#0f2334c7');ctx.fillRect(0,0,W,H);
    const interval=1.42*k,origin=(W/2+offset*.55)%interval;
    for(let x=origin-interval;x<W+interval;x+=interval){
      ctx.fillStyle=ramp(x-5,0,x+5,0,'#8b9da4','#29333b','#111b23','#45535c');
      ctx.fillRect(x-5,0,10,H);
    }
    for(let y=sill;y>0;y-=k*1.58){
      ctx.fillStyle='#1e2b38';ctx.fillRect(0,y,W,5);
      ctx.fillStyle='#bfdff67a';ctx.fillRect(0,y+5,W,1.2);
    }
    ctx.fillStyle=ramp(0,sill,0,sill+k*.26,'#46515c','#233140','#091218');
    ctx.fillRect(0,sill,W,.28*k);
    ctx.fillStyle=ramp(0,sill+.27*k,0,H,'#172538','#485c69','#34445b');
    ctx.fillRect(0,sill+.27*k,W,Math.max(0,H-sill-.27*k));
    if(head>0){
      const img=plates.gym;
      ctx.drawImage(img,img.width*.14,0,img.width*.72,img.height*.21,0,head-.29*H,W,.29*H);
      ctx.fillStyle=ramp(0,head-6,0,head+9,'#596469','#0e1319','#203046');
      ctx.fillRect(0,head-6,W,15);
    }
    /* 玻璃墙透进来的光：顶部日晕 + 窗台上撞出的暖色反光（只加光，不改任何东西的位置） */
    ctx.save();
    ctx.globalCompositeOperation='lighter';
    const bloom=ctx.createRadialGradient(W*.5,H*.04,0,W*.5,H*.04,Math.max(W*.66,H*.54));
    bloom.addColorStop(0,'rgba(255,216,172,.16)');
    bloom.addColorStop(.42,'rgba(255,198,150,.055)');
    bloom.addColorStop(1,'rgba(255,180,130,0)');
    ctx.fillStyle=bloom;ctx.fillRect(0,0,W,H);
    const sillGlow=ctx.createLinearGradient(0,sill-k*.42,0,sill+k*.06);
    sillGlow.addColorStop(0,'rgba(255,206,162,0)');
    sillGlow.addColorStop(.70,'rgba(255,198,150,.085)');
    sillGlow.addColorStop(1,'rgba(255,192,144,.19)');
    ctx.fillStyle=sillGlow;ctx.fillRect(0,sill-k*.42,W,k*.48);
    ctx.restore();
  }

  function drawSky(w) {
    const e=environment(w),indoor=e===environments.gym,atlas=e.row!=null;
    const img=indoor?plates.gym:atlas?plates.vista:plates.sky;
    if(!ready(img)){
      ctx.fillStyle=ramp(0,0,0,H,...w.def.sky);ctx.fillRect(0,0,W,H);return;
    }
    const base=proj(0,0,0);
    if(!w.endless&&base.x<=0&&base.x+w.width*base.k>=W&&wallTopScreen(w)<0&&base.y>=H+.5*base.k)return;
    if(indoor){
      gymWindows(w,base);
      ctx.fillStyle=shade(e.shade,0,.19);ctx.fillRect(0,0,W,H);return;
    }
    const sh=atlas?img.height/3-6:img.height,sy=atlas?e.row*img.height/3+3:0;
    const zoom=Math.max(W*1.14/img.width,H*(atlas?.68:1.09)/sh);
    const width=img.width*zoom,height=sh*zoom;
    const shift=clamp((w.startX-G.cam.x)*G.zoom*.105,-W*.06,W*.06);
    const t=w.endless?1-Math.exp(-Math.max(0,G.cam.y)/60):clamp(G.cam.y/w.height,0,1);
    const focus=e===environments.cave?.30:e===environments.coast?.59:.50;
    const x=(W-width)*focus+shift;
    if(atlas){
      // Keep the horizon and mid-distance cliffs in the exposed part of the frame.
      // Only the near valley floor below the horizon needs extra vertical coverage.
      const y=-height*((e===environments.cave?.016:e===environments.coast?.165:.048)+.1*(1-t));
      const split=.75,cut=Math.floor(y+height*split);
      ctx.drawImage(img,0,sy,img.width,sh*split,x,y,width,cut-y);
      ctx.drawImage(img,0,sy+sh*split,img.width,sh*(1-split),x,cut,width,Math.max(height*.25,H-cut));
    }else{
      const y=clamp(H*.195-height*.24-H*.12*(1-t),H-height,0);
      ctx.drawImage(img,x,y,width,height);
    }
    ctx.fillStyle=shade(e.shade,0,e===environments.cave?.2:.065);
    ctx.fillRect(0,0,W,H);
  }
  function wallTopScreen(w) { var k = scaleAt(0); return H * 0.58 - (w.height - G.cam.y) * k; }


  function shade(hex, amt, alpha) {
    var n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt < 0) { r = r * (1 + amt); g = g * (1 + amt); b = b * (1 + amt); }
    else { r = r + (255 - r) * amt; g = g + (255 - g) * amt; b = b + (255 - b) * amt; }
    return 'rgba(' + Math.round(r) + ',' + Math.round(g) + ',' + Math.round(b) + ',' + (alpha == null ? 1 : alpha) + ')';
  }

  var NOISE = null;
  function noisePattern() {
    if (NOISE) return NOISE;
    var c = document.createElement('canvas'); c.width = c.height = 170;
    var cc = c.getContext('2d');
    var im = cc.createImageData(170, 170);
    for (var i = 0; i < im.data.length; i += 4) {
      var v = 118 + Math.random() * 140;
      im.data[i] = im.data[i + 1] = im.data[i + 2] = v;
      im.data[i + 3] = 255;
    }
    cc.putImageData(im, 0, 0);
    NOISE = ctx.createPattern(c, 'repeat');
    return NOISE;
  }

  function path(points) {
    ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
    ctx.closePath();
  }
  function poly(points,color){path(points);ctx.fillStyle=color;ctx.fill();}
  function oval(x,y,rx,ry,color,a=0) {
    ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,a,0,Math.PI*2);ctx.fill();
  }
  function stroke(points,width,color) {
    ctx.beginPath();ctx.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)ctx.lineTo(...points[i]);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function ramp(x,y,u,v,...colors){
    const g=ctx.createLinearGradient(x,y,u,v);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g;
  }
  function woodPanel() {
    if(woodPanel.tile)return woodPanel.tile;
    const c=document.createElement('canvas'); c.width=384;c.height=512;
    const p=c.getContext('2d'),rng=mulberry32(141);
    p.fillStyle='#c3a17b';p.fillRect(0,0,384,512);
    for(let i=0;i<900;i++){
      const x=rng()*384,y=rng()*650-145;
      p.strokeStyle=rng()<.55?'rgba(66,31,17,.09)':'rgba(255,243,202,.15)';
      p.lineWidth=rng()*2;
      p.beginPath();p.moveTo(x,y);p.bezierCurveTo(x+4,y+38,x-4,y+83,x,y+162);p.stroke();
    }
    for(let row=0;row<12;row++)for(let col=0;col<9;col++){
      const x=(col+.25+row%2*.5)*384/9,y=(row+.5)*512/12;
      for(let sign=1;sign>=0;sign--){
        p.fillStyle=sign?'#eedabc':'#412e24';p.beginPath();p.arc(x,y+sign*1.6,2.05,0,7);p.fill();
      }
    }
    woodPanel.tile=c;return c;
  }
  function gymWall(w,x,y,k,width,top,bot){
    const tile=woodPanel(),pw=2.4*k,ph=3.2*k;
    for(let row=Math.max(0,Math.floor((y-bot)/ph));row<(y-top)/ph;row++){
      for(let col=0;col<width/pw;col++){
        const a=x+pw*col,b=y-(row+1)*ph;
        if(a>W||a+pw<0)continue;
        ctx.drawImage(tile,a,b,pw+1,ph+1);
        ctx.fillStyle='rgba(34,24,16,'+hash2(row,col)*.085+')';ctx.fillRect(a,b,pw,ph);
        ctx.strokeStyle='#4d392980';ctx.lineWidth=1;ctx.strokeRect(a,b,pw,ph);
      }
    }
    for(let side of [-1,1]){
      const edge=side===-1?x:x+width;
      for(let j=Math.max(0,Math.floor((y-bot)/(k*5)));j<(y-top)/(k*5);j++){
        const at=y-j*5*k;
        const corner=edge-side*k*(1.12+hash(j+side)*1.2);
        const dy=at-k*(side>0?1.4:3);
        poly([[edge,at],[corner,dy],[edge,at-5*k]],side>0?'#155663e6':'#1d4856df');
        poly([[edge,at],[corner,dy],[edge,dy-.5*k]],'#0a223947');
        stroke([[edge,at],[corner,dy],[edge,at-k*5]],1,'#f3e0b66b');
      }
    }
    ctx.fillStyle=ramp(x,top,x+width,bot,'#ffedc844','#ffebd000','#17354e55');
    ctx.fillRect(x,top,width,bot-top);
  }
  function gymReturns(x,y,k,width,top){
    // Recessed end panels and their mitred seams connect the board to the surrounding hall.
    for(const sign of [-1,1]){
      const a=sign<0?x:x+width,b=a+sign*k*.83;
      if(Math.max(a,b)<0||Math.min(a,b)>W)continue;
      const back=h=>H*.44+(h-H*.44)*.86;
      const lo=top,hi=y;
      ctx.save();
      path([[a,lo],[b,back(lo)],[b,back(hi)],[a,hi]]);ctx.clip();
      const left=Math.min(a,b);
      const tile=woodPanel();
      for(let i=Math.floor((y-H)/(3.2*k));i<y/(3.2*k);i++){
        const v=y-i*3.2*k;
        ctx.drawImage(tile,left,v-k*3.2,.84*k,3.2*k+1);
        stroke([[a,v],[b,back(v)]],1.5,'#281b19af');
      }
      ctx.fillStyle=ramp(a,0,b,0,...(sign<0?['#1e515ec7','#184350e8','#0e2637f0']:['#3f302bd0','#342b27c8','#100f19de']));
      ctx.fillRect(left,0,k*.84,H);
      stroke([[a,lo],[a,hi]],4,sign<0?'#ffe1acb0':'#281d1ae0');
      stroke([[b,back(lo)],[b,back(hi)]],5,'#0a141dbd');
      ctx.restore();
    }
    if(top>0){
      ctx.fillStyle=ramp(0,top-k*.12,0,top,'#433932','#e0c6a0','#745b49');
      ctx.fillRect(x,top-k*.12,width,k*.13);
    }
  }
  // Feather the surplus right/bottom strips into the start of the tile once.
  // The wrap follows the grain instead of reflecting fissures at every repeat.
  let stonePattern;
  function stoneTile(){
    if(stonePattern)return stonePattern;
    if(!ready(plates.rock))return null;
    const tile=document.createElement('canvas'),size=1024,overlap=160,step=size-overlap;
    tile.width=tile.height=size;
    const g=tile.getContext('2d');
    g.drawImage(plates.rock,0,0,size,size);
    const strip=document.createElement('canvas');
    for(const vertical of [false,true]){
      const width=strip.width=vertical?size:overlap,height=strip.height=vertical?overlap:size;
      const c=strip.getContext('2d');
      c.drawImage(tile,vertical?0:step,vertical?step:0,width,height,0,0,width,height);
      const fade=c.createLinearGradient(0,0,vertical?0:overlap,vertical?overlap:0);
      fade.addColorStop(0,'#fff');fade.addColorStop(1,'#fff0');
      c.globalCompositeOperation='destination-in';c.fillStyle=fade;c.fillRect(0,0,width,height);
      g.drawImage(strip,0,0);
    }
    const out=document.createElement('canvas');out.width=out.height=step;
    out.getContext('2d').drawImage(tile,0,0);
    stonePattern={paint:ctx.createPattern(out,'repeat'),size:step};
    return stonePattern;
  }
  function stone(w,x,y,k,top,bot,aspect=1){
    const tile=stoneTile(),e=environment(w);
    if(!tile){ctx.fillStyle=e.rock;ctx.fillRect(0,top,W,bot-top);return;}
    const sx=14*k/tile.size,sy=sx*aspect;
    ctx.save();ctx.translate(x,y);ctx.scale(sx,sy);
    ctx.fillStyle=tile.paint;
    ctx.fillRect(-x/sx,(top-y)/sy,W/sx,(bot-top)/sy);
    ctx.restore();
    const opacity=e===environments.alpine?.12:e===environments.coast?.24:.36;
    ctx.fillStyle=shade(e===environments.alpine?w.def.rock[1]:e.rock,0,opacity);
    ctx.fillRect(0,top,W,bot-top);
  }
  function rockSurface(w,x,y,k,top,bot){
    const e=environment(w);
    stone(w,x,y,k,top,bot,e===environments.canyon?.64:1);
    ctx.fillStyle=ramp(0,0,W,H,shade(e.sun,0,.17),shade(e.shade,0,.04),shade(e.shade,-.35,.38));
    ctx.fillRect(0,top,W,bot-top);
    if(e===environments.cave){
      ctx.fillStyle=ramp(W*.25,0,W*.5,H,'#081c2530','#03131975');
      ctx.fillRect(0,top,W,bot-top);
    }
    if(e===environments.canyon){
      for(let j=Math.floor((y-bot)/k);j<=(y-top)/k;j++){
        const v=y-k*(j+hash(j)*.6);
        const slope=-.045+.024*hash(j+6);
        ctx.save();ctx.transform(1,slope,0,1,0,v-slope*x);
        ctx.fillStyle=ramp(0,-.14*k,0,.24*k,'#4a171100','#65241537','#ffab5212','#ffab5200');
        ctx.fillRect(0,-.14*k,W,.38*k);ctx.restore();
      }
    }
  }
  // On the endless ridge the path is much narrower than the world. Keep the
  // complete set of holds and moss inside a rock silhouette fixed to world space.
  const ridgeCache=new WeakMap();
  function ridgeBounds(w){
    const cached=ridgeCache.get(w);
    if(cached&&cached.count===w.holds.length)return cached;
    const left=[],right=[];
    function include(p,margin){
      const h=Math.floor(p.y);
      for(let j=h-5;j<=h+5;j++){
        const r=margin-Math.max(0,Math.abs(p.y-j)-1.6)*.56;
        left[j]=Math.min(left[j]??Infinity,p.x-r);
        right[j]=Math.max(right[j]??-Infinity,p.x+r);
      }
    }
    w.holds.forEach(p=>include(p,3.05));
    w.moss.forEach(p=>include(p,p.r+1.65));
    const bounds={count:w.holds.length,left,right};
    ridgeCache.set(w,bounds);return bounds;
  }
  function drawStrata(w){
    const k=scaleAt(0),e=environment(w);
    // Select the main fault lines. Their real bends define the sunlit ribs and
    // shadowed recesses of the mountain, not an unrelated background rectangle.
    for(const seam of w.seams){
      if(!seam.v||seam.br)continue;
      const pts=seam.pts;
      const a=[],b=[],c=[];
      for(let i=0;i<pts.length;i++){
        const p=pts[i],q=proj(p.x,p.y,0);
        if(q.y<-k*1.4||q.y>H+k*1.4)continue;
        const depth=.55+.23*Math.sin(p.y*.93+p.x)+.16*hash(i);
        a.push([q.x,q.y]);b.push([q.x+k*depth,q.y-.16*k]);c.push([q.x-k*depth*.53,q.y+.13*k]);
      }
      if(a.length<2||a.every(p=>p[0]<-k*1.5)||a.every(p=>p[0]>W+k*1.5))continue;
      ctx.save();
      const u=a[Math.floor(a.length/2)][0];
      path(a.concat(b.reverse()));ctx.clip();
      ctx.globalAlpha=.5;stone(w,proj(0,0,0).x+1.12*k,proj(0,0,0).y,k*.83,0,H,1.3);
      ctx.globalAlpha=1;
      ctx.fillStyle=ramp(u-.32*k,0,u+k,0,shade(e.shade,-.55,.44),shade(e.shade,-.42,.22),shade(e.shade,-.24,0));
      ctx.fillRect(0,0,W,H);ctx.restore();
      poly(a.concat(c.reverse()),shade(e.sun,0,.095));
    }
  }

  function drawRock(w) {
    const indoor=w.env==='indoor',k=scaleAt(0),base=proj(0,0,0);
    const y=base.y,x=base.x,width=w.width*k,e=environment(w);
    const top=Math.max(-80,w.endless?-80:wallTopScreen(w)),bot=Math.min(H+80,y);
    if(top>=bot)return;
    if(indoor){
      gymReturns(x,y,k,width,wallTopScreen(w)-.21*k);
      const cap=top-.21*k;
      ctx.save();ctx.beginPath();ctx.rect(x,cap,width,bot-cap);ctx.clip();
      gymWall(w,x,y,k,width,cap,bot);
      ctx.translate(x,y);ctx.globalAlpha=.07;ctx.fillStyle=noisePattern();
      ctx.fillRect(-x,cap-y,W,bot-cap);ctx.restore();return;
    }
    const sides=[[],[]],surface=w.surface;
    for(let s=0;s<2;s++){
      for(let j=Math.floor((y-bot)/k*6);j<=Math.ceil((y-top)/k*6);j++){
        const h=clamp(j/6,(y-bot)/k,(y-top)/k);
        sides[s].push([x+surface.side(h,s)*k,y-h*k]);
      }
    }
    const lip=[],summit=top>-80;
    if(summit){
      const left=surface.side(w.height,0),right=surface.side(w.height,1);
      for(const u of [left,...Array.from({length:w.width*12+1},(_,i)=>i/12),right]){
        lip.push([x+u*k,y-surface.crest(u)*k]);
      }
    }
    ctx.save();
    path(sides[0].concat(lip,sides[1].slice().reverse()));ctx.clip();
    rockSurface(w,x,y,k,Math.max(-1,top-k*1.8),bot);
    drawStrata(w);
    if(P.depth)drawRelief(w);
    if(y<H+1.5*k){
      ctx.fillStyle=ramp(0,y-1.5*k,0,y,shade(e.shade,-.5,0),shade(e.shade,-.64,.12),shade(e.shade,-.74,.66));
      ctx.fillRect(0,y-1.5*k,W,1.5*k);
    }
    if(summit){
      // Both the lit bevel and broken shadow follow the same chipped skyline.
      ctx.lineJoin='round';
      const bevel=lip.map(([u,v],i)=>[u+k*.045,v+k*(.014+.035*hash(Math.floor(i/3)))]);
      const lower=bevel.map(([u,v],i)=>[u+k*.075,v+k*(.025+.18*hash(Math.floor(i/7)))]);
      poly(lower.concat(bevel.slice().reverse()),shade(e.shade,-.6,.16));
      for(let i=0;i+1<lip.length;){
        const n=Math.min(lip.length-1,i+2+Math.floor(hash(i+1)*5));
        const [a,b]=lip[i],[c,d]=lip[n],sunlit=b>d;
        const depth=k*(.08+.24*hash(n+.6));
        const far=[a+(c-a)*.61,Math.max(b,d)+depth];
        if(c>0&&a<W){
          const face=ramp(a,b,far[0],far[1],
            sunlit?shade(e.sun,.23,.34):shade(e.shade,-.32,.4),shade(e.shade,-.6,0));
          poly(bevel.slice(i,n+1).concat([far]),face);
          poly(lip.slice(i,n+1).concat(bevel.slice(i,n+1).reverse()),
            shade(e.sun,.15,sunlit?.5:.16));
          if(sunlit)stroke(lip.slice(i,n+1),1.4,shade(e.sun,.42,.7));
        }
        i=n;
      }
      ctx.fillStyle=ramp(0,top-k*1.5,0,top+k*.92,shade(e.sun,0,.32),shade(e.sun,0,0));
      ctx.fillRect(0,top-k*1.5,W,2.42*k);
    }
    for(let side=0;side<2;side++){
      const a=sides[side],sign=side?-1:1;
      if(a.every(p=>side?p[0]>W+2*k:p[0]<-2*k))continue;
      const outer=[],inner=[];
      for(const [u,v] of a){
        const h=(y-v)/k,layer=Math.floor(h*1.42)+side*77;
        const span=.17+.23*hash(layer)+.13*Math.sin(h*1.6);
        outer.push([u+sign*k*span,v]);
        inner.push([u+sign*k*(.6+.31*Math.sin(h*.84)+.18*hash(layer+15)),v]);
      }
      ctx.save();path(a.concat(inner.slice().reverse()));ctx.clip();
      ctx.globalAlpha=.44;stone(w,x+3*k,y,k*.74,Math.max(-1,top),bot,1.58);ctx.globalAlpha=1;
      poly(a.concat(inner.slice().reverse()),side?shade(e.shade,-.4,.26):shade(e.sun,0,.105));
      poly(a.concat(outer.slice().reverse()),side?shade(e.shade,-.56,.33):shade(e.sun,0,.19));
      ctx.restore();
    }
    ctx.restore();
  }

  // Broad facets move relative to the main face. Keep the grab surfaces unobstructed.
  function drawRelief(w) {
    for (const r of w.relief) {
      const p=proj(r.x,r.y,.21),a=r.rx*p.k,b=r.ry*p.k;
      if(p.x+a<0||p.x-a>W||p.y+b<0||p.y-b>H)continue;
      ctx.save();ctx.translate(p.x,p.y);
      const f=r.lit>0?'rgba(255,244,211,.13)':'rgba(24,21,24,.16)';
      poly([[-a*.6,b*.24],[-a*.2,-b*.64],[a*.53,-b*.84],[a*.22,-b*.27],[-a*.06,b*.43]],
        ramp(-a*.36,-b*.32,a*.15,0,f,'rgba(25,21,24,0)'));
      ctx.restore();
    }
  }

  function roundRect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r);
    c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r);
    c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }

  /* 整条裂隙：把一串抓点连成一条连续的缝，而不是一颗颗孤立的点 */
  function drawSeams(w) {
    ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
    const e=environment(w);
    for(const {a,b,salt:s,pts,dx,dy,d} of w.surface.segments){
      const v=proj(a.x,a.y,0),u=proj(b.x,b.y,0);
      if(Math.min(v.y,u.y)>H+55||Math.max(v.y,u.y)<-55||
         Math.max(v.x,u.x)<-55||Math.min(v.x,u.x)>W+55)continue;
      const hi=[],lo=[],mid=[],ledge=[],shadeEdge=[];
      for(let i=0;i<pts.length;i++){
        const p=pts[i],q=proj(p.x,p.y,0);
        const r=Math.max(.64,v.k*(.004+p.w*.00079))*(.71+.46*hash(s+11*i));
        const x=q.x,y=q.y;
        mid.push([x,y]);lo.push([x-r*dy/d,y-r*dx/d]);hi.push([x+r*dy/d,y+r*dx/d]);
        const bevel=v.k*(.05+.13*hash(i+s))*(i===0||i===6?.25:1);
        ledge.push([x+bevel*dy/d,y+bevel*dx/d]);
        shadeEdge.push([x-bevel*dy/d,y-bevel*dx/d]);
      }
      // The terraces are cut along the very same polyline the player can grip.
      poly(mid.concat(shadeEdge.reverse()),shade(e.shade,-.62,.20));
      poly(mid.concat(ledge.reverse()),shade(e.sun,0,.13));
      const width=Math.max(1.3,v.k*(.008+(a.w+b.w)*.0008));
      stroke(mid,width*2.55,'#24160935');
      stroke(mid,width*1.5,'#38281d99');
      stroke(hi,width*.74,shade(e.sun,.24,.64));
      poly(hi.concat(lo.reverse()),'#171311');
      stroke(mid,width*.45,'#100f10');
    }
    ctx.restore();
  }

  function resinHold(h,k,color){
    const big=h.type==='jug';
    const shape=gripOutline(h,true),a=shape.a*k,b=shape.b*k,r=k*(.063+h.w*.0052);
    ctx.save();ctx.rotate(shape.angle);
    const pts=shape.pts.map(([x,y])=>[x*k,y*k]);
    function shell(){
      ctx.beginPath();
      ctx.moveTo((pts[12][0]+pts[0][0])*.5,(pts[12][1]+pts[0][1])*.5);
      pts.forEach(([x,y],i)=>{const q=pts[(i+1)%13];ctx.quadraticCurveTo(x,y,(x+q[0])/2,(y+q[1])/2)});
      ctx.closePath();
    }
    for(let i=3;i>0;i--){
      ctx.save();ctx.translate(i*r*.09,i*r*.15);shell();
      ctx.fillStyle=i===1?shade(color,-.69):'#140d0957';ctx.fill();ctx.restore();
    }
    shell();ctx.fillStyle=ramp(-a*.28,-b,a*.38,b,shade(color,.48),color,shade(color,-.24),shade(color,-.62));ctx.fill();
    ctx.save();ctx.clip();
    ctx.globalAlpha=.17;ctx.fillStyle=noisePattern();ctx.fillRect(-2*a,-2*b,4*a,4*b);ctx.restore();
    ctx.strokeStyle='#2b180c6b';ctx.lineWidth=.65;ctx.stroke();
    if(big){
      ctx.fillStyle=ramp(0,-b*.8,0,0,shade(color,-.69),shade(color,-.23),shade(color,.2));
      ctx.beginPath();ctx.moveTo(-a*.77,-b*.36);ctx.bezierCurveTo(-a*.5,-b,a*.62,-b*.88,a*.73,-b*.32);
      ctx.quadraticCurveTo(0,-b*.58,-a*.77,-b*.36);ctx.fill();
    }
    stroke([[-a*.77,-b*.55],[-a*.44,-b*.82],[0,-b*.88]],Math.max(.8,b*.095),'#fff3da82');
    const bolt=clamp(r*.17,1.05,3.5);
    oval(0,b*.19,bolt*1.33,bolt*1.33,'#190f0b99');
    oval(0,b*.19,bolt,bolt,ramp(0,b*.19-bolt,0,b*.19+bolt,'#4f5454','#e3e0d1'));
    oval(0,b*.19,bolt*.57,bolt*.57,'#1a1a1b');
    ctx.restore();
  }
  function naturalGrip(h,k,light){
    const s=hash2(h.x,h.y),shape=gripOutline(h,false),a=k*shape.a,b=k*shape.b;
    ctx.save();ctx.rotate(shape.angle);
    const pts=shape.pts.map(([x,y])=>[x*k,y*k]);
    const rim=pts.slice(0,9),lower=rim.map(([x,y],i)=>[x*(1.08+.5*hash(s+i)),y+b*(.37+.85*hash(i-s))]);
    ctx.lineJoin='round';
    poly(rim.concat(lower.slice().reverse()),ramp(0,b*.5,0,b*2.1,light.chalk,'#342a1b00'));
    poly(pts,ramp(0,-b,0,b,'#2a211d9c','#171310f9','#483a2ec4','#ac9b8096'));
    stroke(pts.slice(8),Math.max(.85,b*.18),'#20191885');
    stroke(rim,Math.max(.83,b*.19),light.rim);
    stroke(rim.slice(2,6),Math.max(.63,b*.1),light.glint);
    for(let i=0;i<9;i++){
      const x=hash(i+s)*1.5-.75;
      oval(x*a,b*(1.14+.54*hash(i*43+s)-.46*x*x),.28+.06*a*hash(i),.42,'#fffae47c');
    }
    ctx.restore();
  }

  function drawHolds(w) {
    var mm = minMm();
    var list = w.holds;
    var view = [];
    for (var i = 0; i < list.length; i++) {
      var h = list[i];
      var p = proj(h.x, h.y, h.z);
      if (p.x < -65 || p.x > W + 65 || p.y < -65 || p.y > H + 65) continue;
      if (!w.surface.accepts(h)) continue;
      view.push({ h: h, p: p });
    }
    for(const h of [...contacts(),G.hoverHold]){
      if(h&&h.sample)view.push({h,p:proj(h.x,h.y,0)});
    }

    var INDOOR = !!(w.def && w.def.env === 'indoor');
    const sun=environment(w).sun;
    const light={chalk:shade(sun,-.15,.56),rim:shade(sun,-.11,.65),glint:shade(sun,.45,.80)};
    var COL = ['#e2563c','#ef9f3a','#3fa89b','#5b7fd0','#a86fd0','#d9c53c','#dd7896','#79a83c'];

    for (var v = 0; v < view.length; v++) {
      var h2 = view[v].h, p2 = view[v].p;
      var k = p2.k;
      var R = Math.max(3.2, k * (0.045 + h2.w * 0.0072));
      var Rr = clamp(R * .84,10,22);   /* 状态环用固定下限，细缝也点得中 */
      var grip = h2.w >= mm - 0.01;
      var isHover = (G.hoverHold === h2);
      const reachable=G.dragging>=0&&grip&&!!planGrab(G.dragging,h2);
      var holdBy = null;
      for (var q = 0; q < 4; q++) if (G.limbs[q].hold === h2) holdBy = q;

      ctx.save();
      if (h2.deco) ctx.globalAlpha = 0.42;
      ctx.translate(p2.x, p2.y);
      /* 抓点不投影：它不是贴在墙上的东西，是墙上的凹口 */

      var sc = 1 + (h2.pop || 0) * 0.22;
      ctx.scale(sc, sc);

      if(h2.sample)oval(0,0,2,2,light.glint);
      else if(INDOOR)resinHold(h2,k,COL[Math.floor(hash2(h2.x,h2.y)*COL.length)]);
      else if(h2.type==='crack' && h2.sys>=0){
        // No additional slit over a continuous seam. Highlight the hand-sized notch.
        const notch=Math.max(1.44,k*.00143*h2.w);
        if(h2.sys===90 || h2.sys<6 && hash2(h2.x,h2.y)<.28)naturalGrip(h2,k,light);
        else oval(0,0,notch*.79,notch*1.31,'#231a15',h2.ang*.32);
        stroke([[notch*.7,notch],[notch*.88,-notch*.4]],.86,'#fff3d395');
      }else naturalGrip(h2,k,light);
      /* 状态环 */
      if (holdBy !== null) {
        ctx.restore(); ctx.save(); ctx.translate(p2.x, p2.y);
        var pulse = 0.55 + 0.45 * Math.sin(performance.now() * 0.006 + holdBy);
        ctx.strokeStyle = 'rgba(120,240,255,' + (0.45 + pulse * 0.4).toFixed(2) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, Rr, 0, 7); ctx.stroke();
      } else if (G.dragging >= 0 && (reachable || isHover || (!grip && Math.hypot(h2.x-G.body.x,h2.y-G.body.y)<1.55))) {
        if (isHover) {
          ctx.restore(); ctx.save(); ctx.translate(p2.x, p2.y);
          ctx.strokeStyle = 'rgba(120,240,255,.95)'; ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.arc(0, 0, Rr, 0, 7); ctx.stroke();
          ctx.strokeStyle = 'rgba(120,240,255,.35)'; ctx.lineWidth = 5.5;
          ctx.beginPath(); ctx.arc(0, 0, Rr, 0, 7); ctx.stroke();
          /* 缝宽标签 */
          ctx.fillStyle = 'rgba(4,8,12,.86)';
          var lbl = Math.round(h2.w) + 'mm';
          ctx.font = '600 11px "Segoe UI",sans-serif';
          var tw = ctx.measureText(lbl).width + 12;
          roundRect(ctx, -tw / 2, -Rr - 24, tw, 17, 5); ctx.fill();
          ctx.fillStyle = '#bfeaff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(lbl, 0, -Rr - 15.5);
        } else if (P.hints) {
          ctx.strokeStyle = grip ? 'rgba(99,224,168,.5)' : 'rgba(255,120,110,.34)';
          ctx.lineWidth = 1.3;
          ctx.beginPath(); ctx.arc(0, 0, Rr, 0, 7); ctx.stroke();
        }
      }
      ctx.restore();
      if (h2.pop > 0) h2.pop = Math.max(0, h2.pop - 0.06);
    }
  }

  const mossTiles=new Map();
  function lichen(seed){
    const key=Math.floor(seed*21)%12;
    if(mossTiles.has(key))return mossTiles.get(key);
    const c=document.createElement('canvas');c.width=c.height=192;
    const p=c.getContext('2d'),random=mulberry32(key+115),spots=[];
    for(let j=0;j<118;j++){
      const a=random()*6.283,d=Math.sqrt(random())*78;
      const x=96+d*Math.cos(a),y=96+d*Math.sin(a),r=4+random()*16;
      spots.push({x,y,r});
      const g=p.createRadialGradient(x,y,0,x,y,r*1.4);
      g.addColorStop(0,'#1d300fee');g.addColorStop(.7,'#273710c0');g.addColorStop(1,'#172c0a00');
      p.fillStyle=g;p.fillRect(x-r*1.4,y-r*1.4,r*2.8,r*2.8);
    }
    for(const {x,y,r} of spots){
      const h=random()*32;
      for(let i=0;i<275;i++){
        const angle=random()*6.28,dist=Math.sqrt(random())*r*1.15;
        const dx=Math.cos(angle)*dist,dy=Math.sin(angle)*dist;
        const light=clamp(31+h+random()*64-(dy+dx)*23/r,20,160);
        p.fillStyle='rgb('+light+','+(light*1.14+13)+','+(light*.37)+')';
        p.fillRect(x+dx,y+dy,1+random()*2,random()*3+1);
      }
    }
    mossTiles.set(key,c);return c;
  }
  function drawMoss(w) {
    for(const m of w.moss){
      const p=proj(m.x,m.y,0),r=m.r*p.k;
      if(p.x<-r||p.x>W+r||p.y<-r||p.y>H+r)continue;
      ctx.drawImage(lichen(m.seed),p.x-r,p.y-r,2*r,2*r);
    }
  }

  function drawFinish(w) {
    if(w.endless)return;
    const p=proj(w.startX,w.height,0);
    const labelY=p.y-(w.env==='indoor'?.63:1.04)*p.k;
    if(labelY<-20||labelY>H+20)return;
    const x=clamp(p.x,50,W-50);
    ctx.save();
    ctx.textAlign='center';ctx.font='700 11px "Segoe UI",sans-serif';
    ctx.fillStyle='#0b1c29de';roundRect(ctx,x-36,labelY-12,72,24,5);ctx.fill();
    ctx.fillStyle='#ffda90';ctx.fillText(LANG==='zh'?'终点':'TOP',x,labelY+4);
    poly([[x-5,labelY+12],[x+5,labelY+12],[x,labelY+17]],'#ffda90');
    ctx.restore();
  }

  function drawNoses(w) {
    /* 前景突岩：视差更强、边缘不规则，像从镜头边掠过的岩体 —— 2.5D 的关键 */
    for (var i = 0; i < w.noses.length; i++) {
      var n = w.noses[i];
      var p = proj(n.x, n.y, n.z);
      var k = p.k;
      var rx = n.rx * k, ry = n.ry * k;
      if (p.x < -rx * 1.6 || p.x > W + rx * 1.6) continue;
      if (p.y < -ry * 1.2 || p.y > H + ry * 1.2) continue;
      ctx.save();
      var pts = [], N = 26;
      for (var a = 0; a <= N; a++) {
        var th = a / N * Math.PI * 2;
        var wob = 1 + 0.16 * Math.sin(th * 3 + i * 2.1) + 0.09 * Math.sin(th * 7 + i);
        pts.push([p.x + Math.cos(th) * rx * wob, p.y + Math.sin(th) * ry * wob]);
      }
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var j = 1; j < pts.length; j++) ctx.lineTo(pts[j][0], pts[j][1]);
      ctx.closePath();
      var g = ctx.createLinearGradient(p.x - rx, p.y - ry, p.x + rx, p.y + ry * 0.4);
      g.addColorStop(0, 'rgba(24,20,16,.55)');
      g.addColorStop(0.55, 'rgba(14,12,10,.82)');
      g.addColorStop(1, 'rgba(6,5,4,.94)');
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = 'rgba(235,225,205,.16)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (var j2 = 1; j2 < pts.length; j2++) ctx.lineTo(pts[j2][0], pts[j2][1]);
      ctx.stroke();
      ctx.restore();
    }
  }

  function gymMat(w,x,y,k){
    const right=x+w.width*k;
    const back=y-k*.38,front=H+2;
    const project=u=>u+(u-W*.5)*(front-back)/(4.7*k);
    const a=x-1.24*k,b=right+1.24*k;
    ctx.save();
    const mat=[[a,back],[x-k*.83,back],[x,y],[right,y],[right+k*.83,back],[b,back],[project(b),front],[project(a),front]];
    path(mat);ctx.shadowColor='#040b12c0';ctx.shadowBlur=14;ctx.shadowOffsetY=6;
    ctx.fillStyle=ramp(0,back,0,y+3*k,'#293b49','#50697b','#26394b');ctx.fill();
    ctx.shadowColor='transparent';ctx.clip();
    ctx.save();ctx.translate(x,y);ctx.globalAlpha=.055;ctx.fillStyle=noisePattern();
    ctx.fillRect(-x,-k,W,H-y+k);ctx.restore();
    for(let i=-1;i<w.width/2+1;i++){
      const u=x+k*(.72+i*2);
      stroke([[u,back],[project(u),front]],2,'#0e19288c');
      stroke([[u+1.6,back],[project(u)+2,front]],1,'#d6e9f74d');
    }
    for(let i=1;i<5;i++){
      const v=back+k*(.68*i+.22*i*i);
      if(v>H)break;
      stroke([[0,v],[W,v]],2.5,'#0b192b9c');stroke([[0,v+2],[W,v+2]],1.4,'#bcd9eb4a');
    }
    const edge=mat.slice(1,5);
    ctx.shadowColor='#060e17ba';ctx.shadowBlur=k*.19;ctx.shadowOffsetY=k*.09;
    stroke(edge,.19*k,'#101d27');ctx.shadowColor='transparent';
    stroke(edge,.047*k,'#8c7453');
    ctx.restore();
    ctx.fillStyle=ramp(0,y-.28*k,0,y,'#130f0a00','#170f0a6b');
    ctx.fillRect(x,y-.28*k,w.width*k,k*.28);
  }
  function scree(w,x,y,k){
    const e=environment(w),line=[];
    for(let i=Math.floor(-x/k*8)-1;i<=Math.ceil((W-x)/k*8)+1;i++){
      const h=w.surface.floor(i/8);
      line.push([x+i*k/8,y-k*h]);
    }
    ctx.save();path(line.concat([[W,H+2],[0,H+2]]));ctx.clip();
    stone(w,x,y+k*3,k*.86,y-.5*k,H+2,.45);
    ctx.fillStyle=ramp(0,y-.4*k,0,y+2.7*k,shade(e.shade,-.79,.63),shade(e.shade,-.3,.22),shade(e.shade,-.62,.49));
    ctx.fillRect(0,y-.44*k,W,H-y+k);
    ctx.save();ctx.translate(0,.11*k);
    stroke(line,k*.15,'#0c09082d');ctx.restore();ctx.restore();
    // Deterministic clusters at the foot of the crag. Each chip samples the same rock.
    const tile=stoneTile();
    ctx.save();ctx.translate(x,y);
    for(let j=Math.floor(-x/k)-1;j<=Math.ceil((W-x)/k)+1;j++){
      const rng=mulberry32(341+j*801),center=(j+rng())*k;
      for(let i=0;i<13;i++){
        const u=center+k*(rng()-.5)*1.43,v=k*(rng()**3*3.3-.06);
        const a=k*(.021+.21*rng()**3)*(v>k*.4?.7:1.25);
        const h=a*(.34+rng()*.7),tilt=rng()*.6;
        if(v-h+y>H||u+a+x<0||u-a+x>W)continue;
        oval(u+a*.37,v+.1*h,a*1.36,h*.37,'#10111177');
        const pts=[[u-a,v],[u-a*(.7-tilt),v-h],[u+.56*a,v-h*(.95-tilt)],[u+a,v],[u+.32*a,v+.27*h],[u-.68*a,v+.15*h]];
        poly(pts,tile?tile.paint:e.rock);
        poly(pts,ramp(u-a,v-h,u+a*.2,v+h*.17,shade(e.sun,0,.36),shade(e.rock,-.18,.45),shade(e.shade,-.73,.88)));
        poly([pts[1],pts[2],[u,v-h*.32],pts[0]],shade(e.sun,0,.17));
      }
    }
    ctx.restore();
  }
  function drawGround(w) {
    const {x,y,k}=proj(0,0,0);
    if(y>H+k*.5)return;
    if(w.env==='indoor')gymMat(w,x,y,k);
    else scree(w,x,y,k);
  }

  /* Character */
  function limbEndPos(L){
    if(L.hold)return proj(L.hold.x,L.hold.y,0);
    const s=socket(L);
    let dx=L.side*.14,dy=-L.reach*.92;
    if(L.drag&&L.free){
      const p=G.hoverHold||L.free;
      dx=p.x-s.x;dy=p.y-s.y;
      const scale=Math.min(1,L.reach/(Math.hypot(dx,dy)||1));
      dx*=scale;dy*=scale;
    }
    dy=Math.max(dy,G.world.surface.floor(s.x+dx)-s.y);
    const limit=Math.min(1,L.reach/(Math.hypot(dx,dy)||1));
    return proj(s.x+dx*limit,s.y+dy*limit,0);
  }

  // Solve in centimetres, including distance from the rock. The projected
  // elbow can come forward without changing either bone length or the grip.
  function limbRig(L){
    if(G.dyno)return dynoRig(L);
    const joint=socket(L),end=limbEndPos(L),bp=proj(G.body.x,G.body.y,0);
    const side=L.side,hand=L.kind==='hand';
    const x=(joint.x-G.body.x)*100,y=(G.body.y-joint.y)*100,z=hand?19:25;
    const ex=(end.x-bp.x)*100/bp.k,ey=(end.y-bp.y)*100/bp.k;
    const dx=ex-x,dy=ey-y,d2=dx*dx+dy*dy+z*z;
    const bone=Math.hypot(L.reach*100,z)*.5;
    const bend=Math.sqrt(Math.max(0,bone*bone-d2*.25));
    // Pole vectors favour low elbows, high outward knees. Project each onto
    // the fold plane, with room for the forearm to clear the wall.
    const px=side*(hand?.76:.97),py=hand?1.06:-.74,pz=hand?1.23:1.04;
    const dot=(dx*px+dy*py-z*pz)/d2;
    let ax=px-dx*dot,ay=py-dy*dot,az=pz+z*dot;
    const length=Math.hypot(ax,ay,az)||1;
    ax/=length;ay/=length;az/=length;
    if(az*bend+z*.5<3){
      const t=(3-z*.5)/bend,plane=Math.hypot(dx,dy)||1;
      const along=z*t/plane;
      const across=Math.sqrt(Math.max(0,1-t*t-along*along))*(dx*ay-dy*ax<0?-1:1);
      ax=(dx*along-dy*across)/plane;ay=(dy*along+dx*across)/plane;az=t;
    }
    return {hand,side,held:!!L.hold,bone,a:[x,y,z],
      b:[(x+ex)*.5+bend*ax,(y+ey)*.5+bend*ay,z*.5+bend*az],c:[ex,ey,0]};
  }

  /* DLC：空中那一瞬间的姿态 —— 前手向上够、后手往下拉，一条腿蹬直、一条腿收起来 */
  function dynoRig(L){
    const joint=socket(L);
    const side=L.side,hand=L.kind==='hand';
    const x=(joint.x-G.body.x)*100,y=(G.body.y-joint.y)*100,z=hand?19:25;
    const t=(G.dyno&&G.dyno.target)||{x:G.body.x,y:G.body.y+1};
    const leadSign=(t.x-G.body.x)<0?-1:1;
    const lead=(side<0)===(leadSign<0);
    let dx,dy,dz;
    if(hand){
      if(lead){dx=leadSign*.3;dy=-.93;dz=.18;}       /* 前手朝上、略微向目标侧够 */
      else{dx=-leadSign*.3;dy=.74;dz=.5;}            /* 后手往下拉、往外让开 */
    }else{
      if(lead){dx=leadSign*.12;dy=.96;dz=.18;}       /* 前腿往下蹬直 */
      else{dx=-leadSign*.08;dy=.42;dz=.88;}          /* 后腿收起来，不横穿身体 */
    }
    const l=Math.hypot(dx,dy,dz)||1;dx/=l;dy/=l;dz/=l;
    let reach=Math.min(L.reach*100*.9,hand?64:86);
    if(!hand&&!lead)reach*=.58;          /* 收起来的那条腿贴近身体 */
    else if(hand&&!lead)reach*=.82;      /* 后手不用甩太远 */
    const ex=x+dx*reach,ey=y+dy*reach,ez=Math.max(-3,z+dz*reach*.45);
    const ddx=ex-x,ddy=ey-y,ddz=ez-z,dd=Math.hypot(ddx,ddy,ddz)||1;
    const bone=Math.hypot(L.reach*100,z)*.5;
    const bend=Math.sqrt(Math.max(0,bone*bone-dd*dd*.25));
    let ax=side*(hand?.95:.9),ay=hand?.3:.1,az=hand?1:1.15;
    const dot=(ddx*ax+ddy*ay+ddz*az)/(dd*dd);
    ax-=ddx*dot;ay-=ddy*dot;az-=ddz*dot;
    const al=Math.hypot(ax,ay,az)||1;
    return {hand,side,held:false,lead,bone,a:[x,y,z],
      b:[(x+ex)*.5+bend*ax/al,(y+ey)*.5+bend*ay/al,z*.5+bend*az/al],c:[ex,ey,ez]};
  }

  /* ---------------- 浮尘：近处大、远处小，相机一动就产生视差 ---------------- */
  var MOTES = [];
  (function () {
    for (var i = 0; i < 46; i++) {
      MOTES.push({
        x: Math.random() * 40, y: Math.random() * 26, z: 0.15 + Math.random() * 2.6,
        r: 0.004 + Math.random() * 0.016, sp: 0.02 + Math.random() * 0.05
      });
    }
  })();
  function drawMotes() {
    var spanX = 40, spanY = 26;
    for (var i = 0; i < MOTES.length; i++) {
      var m = MOTES[i];
      m.y += m.sp * 0.016;
      var vy = ((m.y - (G.cam.y - 9)) % spanY + spanY) % spanY + (G.cam.y - 9);
      var vx = ((m.x - (G.cam.x - 16)) % spanX + spanX) % spanX + (G.cam.x - 16);
      var p = proj(vx, vy, m.z);
      if (p.x < -10 || p.x > W + 10 || p.y < -10 || p.y > H + 10) continue;
      var a = 0.10 + 0.20 * (1 - m.z / 3);
      ctx.fillStyle = 'rgba(255,250,235,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.7, m.r * p.k), 0, 7); ctx.fill();
    }
  }

  // Back-facing climber. Depth is measured from the wall toward the viewer.
  // The anchoring point of a shoe or fingertip never moves with the lighting.
  const garmentPaths=new Map();
  function cloth(d,fill,edge,width=1){
    let silhouette=garmentPaths.get(d);
    if(!silhouette){silhouette=new Path2D(d);garmentPaths.set(d,silhouette);}
    if(fill){ctx.fillStyle=fill;ctx.fill(silhouette);}
    if(edge){ctx.strokeStyle=edge;ctx.lineWidth=width;ctx.stroke(silhouette);}
  }
  function dome(x,y,r,...colors){
    const g=ctx.createRadialGradient(x-r*.32,y-r*.47,r*.025,x,y,r*1.13);
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));
    return g;
  }
  function contactShadow(limbs,tilt){
    ctx.save();
    for(const spread of [1.4,.58,.1]){
      const opacity=spread>1?.11:spread>.4?.21:.26;
      const ink='rgba(11,11,19,'+opacity+')';
      for(const l of limbs){
        const trail=[l.a,l.b,l.c].map(([x,y,z])=>[x+z*.38+1,y+z*.48+1]);
        stroke(trail,(l.hand?10:13)+spread*6,ink);
        oval(l.c[0]+1,l.c[1]+2,l.hand?6:10,5,ink);
      }
      oval(9,11,20+4*spread,35+3*spread,ink,tilt);
      oval(9+tilt*42,-31,12+2*spread,12+2*spread,ink);
    }
    ctx.restore();
  }
  const climbingFabric={
    sleeve:['#ffb86a','#ff872e','#ef4810','#9b210c','#511b1b'],
    pants:['#6a8295','#3e5b71','#243952','#132136','#0b121d'],
    skin:['#ffe2b4','#efb57f','#c37b54','#914a35','#532a2a'],
    webbing:['#526675','#354553','#182532','#0c121b','#06090f']
  };
  function roundSleeve(a,b,base,tip,fabric,cuff){
    const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy);
    const radius=base*(.93+a[2]*.005),end=tip*(.93+b[2]*.005);
    const near=b[2]>a[2];
    ctx.save();ctx.translate(a[0],a[1]);ctx.rotate(Math.atan2(dy,dx)-Math.PI/2);
    const r=(radius+end)*.5,light=(dy-.72*dx)>0?-1:1;
    const paint=ramp(light*r,0,-light*r,0,...fabric);
    ctx.beginPath();ctx.moveTo(-radius,0);
    ctx.bezierCurveTo(-radius,-radius*1.15,radius,-radius*1.15,radius,0);
    ctx.bezierCurveTo(radius*1.10,d*.33,end*.89,d*.68,end,d);
    ctx.bezierCurveTo(end,d+end*1.05,-end,d+end*1.05,-end,d);
    ctx.bezierCurveTo(-end*.9,d*.74,-radius*1.18,d*.27,-radius,0);
    ctx.closePath();ctx.fillStyle=paint;ctx.fill();ctx.clip();
    ctx.fillStyle=ramp(0,near?d:0,0,near?0:d,'#ffe6ba19','#17142105','#10112073');
    ctx.fillRect(-radius*1.4,-radius,radius*2.8,d+radius+end);
    if(cuff&&d>8){
      const y=d*cuff;
      poly([[-r,y-3],[r*.44,y+1],[-r,y+2]],'#180c194c');
      stroke([[-r,y-3],[r*.16,y]],.8,'#fff1ca64');
      stroke([[-r*.5,y+4],[r,y+1]],1.3,'#0a10184a');
      stroke([[light*radius*.72,0],[light*r*.88,y*.6],[light*end*.72,d]],.82,'#fff5d54a');
    }
    ctx.restore();
  }
  function section(a,b,t){return a.map((v,i)=>lerp(v,b[i],t));}
  function drawClimberLimb(l){
    const {a,b,c,side,hand}=l,p=climbingFabric;
    if(hand){
      const rolled=section(b,c,.32);
      roundSleeve(b,c,5.9,3.5,p.skin,0);
      roundSleeve(b,rolled,6.1,5.85,p.sleeve,.54);
      roundSleeve(a,b,7.35,5.72,p.sleeve,.72);
      // Folds roll around the forearm rather than drawing a separate joint.
      ctx.save();ctx.translate(b[0],b[1]);ctx.rotate(Math.atan2(b[1]-a[1],b[0]-a[0])-Math.PI*.5);
      oval(0,0,6.45,5.7,dome(0,0,6.75,'#ffa34599','#dc4c159e','#aa2d1000'));
      cloth('M-5 -2 Q-2 1 4 1 Q2 3 -5 -2Z','#6f1d154d');
      cloth('M-5 1 Q-2 4 3 3',null,'#ffbd6869',.9);ctx.restore();
      roundSleeve(section(b,c,.79),section(b,c,.87),3.88,3.74,p.webbing,0);
    }else{
      roundSleeve(b,c,7.45,4.7,p.pants,.78);
      roundSleeve(a,b,10.5,7.2,p.pants,.72);
      roundSleeve(section(a,b,.29),section(a,b,.36),10.45,10.1,p.webbing,0);
      const br=6.7+b[2]*.026;
      oval(b[0],b[1],br,br*.99,dome(b[0],b[1],br,'#567184','#293e56d4','#13223600'));
      stroke([[b[0]-4,b[1]+2],[b[0],b[1]+4],[b[0]+4,b[1]+3]],1,'#9bb4bd5e');
    }
    ctx.save();ctx.translate(c[0],c[1]);ctx.scale(side,1);
    if(hand){
      ctx.rotate(clamp((b[0]-c[0])*side*.015,-.5,.5));
      oval(0,1,4.65,5.6,dome(0,0,5.2,'#ffe1b2','#e49564','#85402b'));
      for(let i=-2;i<2;i++){
        const u=i*2+.6;
        stroke([[u,0],[u-.4,l.held?-4:-6],[u+.4,l.held?-4.9:-8]],1.68,'#ffdfb4');
      }
      stroke([[-2,2],[-5,0],[-5,-2]],2.3,'#edad7a');
    }else{
      ctx.rotate(l.held?-.15:.45);
      cloth('M-6 -2 Q-4 -8 2 -5 Q5 -3 11 -2 Q15 0 13 3 L-4 6 Q-9 4 -6 -2Z',
        ramp(0,-6,0,5,'#647783','#192634','#090f1a','#080d13'),'#081321');
      cloth('M-5 -3 Q-4 -6 1 -5 L8 0 L-2 3Z',ramp(-3,-4,2,2,'#ffdb76','#d08216','#8d4710'));
      stroke([[-4,4],[4,3],[12,1.4]],1,'#72848b');
      stroke([[-2,-4],[1,.6],[4,-1]],1.3,'#f8edcd');
    }
    ctx.restore();
  }
  function climbingHarness(shift,swing){
    ctx.save();
    const belt=ramp(-19,9,19,18,'#141b28','#3e5364','#172637','#080d16');
    cloth('M-19 10 Q-1 16 19 10 L20 19 Q2 25 -20 19Z',belt,'#060f1d',1.2);
    cloth('M-18 12 Q0 18 18 12',null,'#95c9cb',1.2);
    cloth('M-17 17 Q1 22 18 17',null,'#b78c55',1);
    for(const s of [-1,1]){
      ctx.save();ctx.translate(s*15,17);ctx.scale(s,1);
      ctx.rotate(.3+s*swing);
      cloth('M0 -3 C9 -5 12 8 7 10 S-2 6 0 -3Z',null,'#07121a',4);
      cloth('M0 -3 C9 -5 12 8 7 10 S-2 6 0 -3Z',null,s<0?'#f5b13a':'#a4d6e3',2);
      stroke([[1,0],[3,6]],1.8,'#f9efe2');ctx.restore();
    }
    ctx.translate(shift,18);ctx.rotate(swing*.5);
    oval(2,8,10,10,'#06131db5');
    cloth('M-8 0 L-7 11 Q-5 16 5 14 Q8 13 8 0Z',
      ramp(-8,0,8,2,'#1b3844','#4e9c98','#236668','#123743'),'#101922');
    oval(0,.5,8.7,3.2,'#c6d3c2');oval(0,-.2,7.3,2.15,'#263d44');
    stroke([[-4,-.7],[0,-1.4],[5,-.5]],1.55,'#f2eedd');
    stroke([[-2,6],[3,6]],2,'#ead6ac');
    ctx.restore();
  }
  function drawJacket(turn,breath){
    // The spine stays rigid. Changing light, seams and shoulder overlap
    // suggest a turn while the shoulder and hip sockets remain locked.
    oval(0,20,20.5,13,dome(-1,18,21,'#566f86','#263e54','#0d1625'));
    const back=dome(-2+turn*3,-13,32,'#ffb34b','#ff7723','#e34a12','#9c240f','#55201a');
    const coat='M-16 14 Q-19 8 -16 4 Q-15 -3 -22 -14 Q-28 -22 -22 -28 Q-19 -31 -10 -32 L9 -33 Q21 -32 24 -26 Q28 -19 20 -12 Q15 -2 17 6 Q20 10 16 14 Q1 20 -16 14Z';
    cloth(coat,back,'#5f2015',1.12);
    ctx.save();ctx.clip(garmentPaths.get(coat));
    for(const side of [-1,1]){
      ctx.save();ctx.scale(side,1);
      cloth('M25 -23 Q21 -21 15 -14 Q11 -8 14 3 L11 15 L22 19 L28 -20Z',
        ramp(10,0,22,0,'#851f1444','#611816c9','#36141d'));
      cloth('M6 -30 Q17 -30 22 -23 Q19 -15 12 -9 Q5 -8 3 -19Z',
        dome(13-turn*4,-21,15,side<0?'#ffba5a':'#f78a36','#ff73222b','#b5290911'));
      cloth('M10 -32 Q15 -28 17 -22 Q18 -18 15 -15',null,'#feda864f',1);
      ctx.restore();
    }
    ctx.translate(turn*3,breath*.35);
    cloth('M-21 -17 Q-2 -6 20 -18 Q-2 -9 -21 -17Z','#77241b8a');
    cloth('M-17 -5 Q-8 1 6 1 L-14 2 L-7 5 L-19 2Z','#8e25176e');
    cloth('M-13 7 Q1 9 14 1 L8 7 L18 6 L1 11Z','#6d181969');
    cloth('M-9 6 L1 7 L8 5 M-16 -4 Q-9 0 -4 0',null,'#ffc27586',1.15);
    cloth('M-16 -27 C-10 -20 7 -19 13 -27 Q10 -13 1 -14 Q-11 -15 -16 -27Z',
      ramp(0,-27,0,-13,'#511c18','#9d280e','#ff7b28'));
    ctx.restore();
    cloth('M-22 -27 Q-17 -31 -11 -31 M-22 -24 L-23 -21',null,'#ffe5aaac',1.65);
    cloth('M-11 -31 L-9 -37 L9 -36 L12 -30 Q4 -22 -11 -31Z',
      ramp(-10,-33,11,-32,'#ad3417','#58221c','#301922'));
    oval(1+turn*2,-29,12,5,'#2e1519a9');
  }
  function drawHelmet(turn,look,breath){
    ctx.save();ctx.translate(turn*3.5,-41+breath);ctx.rotate(turn*.19);
    oval(0,6,9,8,'#311b17');
    oval(-9,3,2.6,4,'#b16b41');oval(9,3,2.6,4,'#b16b41');
    cloth('M-12 4 C-15 -5 -10 -13 -1 -13 C8 -14 14 -8 12 4 Q2 13 -12 4Z',
      dome(-1+turn*2,-2,13,'#ffffff','#fff7d7','#d2d2be','#717e86','#28394a'),'#28323a',1.1);
    ctx.save();ctx.translate(-turn*3,look*1.4);
    for(const s of [-1,1]){
      ctx.save();ctx.scale(s,1);
      cloth('M5 -8 Q8 -7 8 -2 L5 -1 Q4 -5 5 -8Z','#35434a','#fff6d59e',.8);
      stroke([[9,-3],[9.5,0]],1.4,'#27394a');
      ctx.restore();
    }
    cloth('M-2 -11 Q-4 -5 -2 2 L0 4 L2 2 Q0 -6 2 -11Z','#ffffff61');
    ctx.restore();
    cloth('M-12 3 Q1 8 12 3 L11 7 Q4 12 -11 7Z',
      ramp(-11,2,11,6,'#65767c','#26303c','#131c24'));
    cloth('M-11 3 Q0 7 11 3',null,'#fff5d2',1.2);
    roundRect(ctx,-3-turn*3,5,6,4,1);ctx.fillStyle='#f27520';ctx.fill();
    stroke([[-9,-6],[-6,-9],[-3,-10]],1.25,'#ffffffee');
    ctx.restore();
  }
  function drawPlayer() {
    const bp=proj(G.body.x,G.body.y,0),k=bp.k,tilt=G.body.tilt||0;
    const limbs=G.limbs.map(limbRig);
    const gaze=G.dragging>=0?limbs[G.dragging].c:limbs[limbs[0].c[1]<limbs[1].c[1]?0:1].c;
    const turn=clamp((limbs[0].c[1]-limbs[1].c[1])*.007+gaze[0]*.007,-1,1);
    const breath=.55*Math.sin(G.elapsed*(3.2+(100-G.stamina)*.014));
    const swing=.12*Math.sin(G.elapsed*4.1)*Math.exp(-Math.max(0,performance.now()-G.lastGrab)/580)-tilt*.85;
    ctx.save();ctx.translate(bp.x,bp.y);ctx.scale(k/100,k/100);
    ctx.lineCap=ctx.lineJoin='round';
    contactShadow(limbs,tilt);
    limbs.sort((a,b)=>a.b[2]-b.b[2]).forEach(drawClimberLimb);
    ctx.rotate(tilt);
    drawJacket(turn,breath);
    climbingHarness(-turn*2,swing);
    drawHelmet(turn,clamp(gaze[1]*.02,-1,1),breath);
    ctx.restore();

    /* 拖拽时的牵引线 */
    if (G.dragging >= 0) {
      var L2 = G.limbs[G.dragging];
      if (L2.free) {
        var e2 = limbEndPos(L2);
        var s2 = socket(L2);
        var sp2 = proj(s2.x, s2.y, 0);
        ctx.save();
        ctx.setLineDash([4, 6]);
        ctx.strokeStyle = G.hoverHold ? 'rgba(120,240,255,.65)' : 'rgba(255,255,255,.22)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(sp2.x, sp2.y);
        ctx.quadraticCurveTo((sp2.x + e2.x) / 2, Math.min(sp2.y, e2.y) - 18, e2.x, e2.y);
        ctx.stroke();
        ctx.restore();
        /* 够不着时画个圈 */
        if (!G.hoverHold) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255,120,110,.4)'; ctx.lineWidth = 1;
          const goal=proj(L2.free.x,L2.free.y,0);
          ctx.beginPath();ctx.moveTo(e2.x,e2.y);ctx.lineTo(goal.x,goal.y);ctx.stroke();
          ctx.beginPath();ctx.arc(goal.x,goal.y,11,0,7);ctx.stroke();
          ctx.restore();
        }
      }
    }
  }

  function drawFx() {
    for (var i = 0; i < G.fx.length; i++) {
      var p = G.fx[i];
      var s = projS(p.x, p.y, 0.2);
      var a = 1 - p.t / p.life;
      ctx.fillStyle = p.kind === 'moss' ? 'rgba(120,190,90,' + (a * 0.8).toFixed(2) + ')'
        : 'rgba(235,228,210,' + (a * 0.55).toFixed(2) + ')';
      ctx.beginPath(); ctx.arc(s.x, s.y, Math.max(0.8, s.k * p.r), 0, 7); ctx.fill();
    }
  }

  // A single light pass over the architecture, holds and climber.
  function ambientLight(w){
    const e=environment(w),gym=e===environments.gym,k=scaleAt(0);
    const left=gym?.06:e===environments.cave?.22:.09;
    const g=ctx.createRadialGradient(W*left,0,0,W*left,0,Math.max(H,W*.74));
    g.addColorStop(0,shade(e.sun,0,gym?.2:.16));
    g.addColorStop(.66,shade(e.sun,0,0));
    g.addColorStop(1,shade(e.shade,0,gym?.13:.085));
    ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    if(!gym&&e!==environments.cave)return;
    const p=proj(w.startX,0,0),stride=4*k;
    const offset=(p.x-p.y*.68)%stride;
    ctx.save();ctx.transform(1,0,.68,1,offset,0);
    const beam=ramp(0,0,k*1.55,0,shade(e.sun,0,0),shade(e.sun,0,.075),shade(e.sun,0,.08),shade(e.sun,0,0));
    ctx.fillStyle=beam;
    for(let u=-Math.ceil(H/stride+1)*stride;u<W+stride;u+=stride){
      ctx.save();ctx.translate(u,0);ctx.fillRect(0,0,k*1.55,H);ctx.restore();
    }
    ctx.restore();
  }

  /* DLC：飞起来之后在目标点上方标「可以抓住」，点一下就抓上去 */
  function drawDynoHint(){
    if(!G.dyno||!G.dyno.target)return;
    var t=G.dyno.target,s=projS(t.x,t.y,0);
    var ph=(performance.now()%1100)/1100;
    var pul=.5+.5*Math.sin(ph*Math.PI*2);
    var R=(15+7*pul)*(Math.min(1.3,Math.max(.8,G.zoomSp||1)));
    ctx.save();
    ctx.lineWidth=2;
    ctx.strokeStyle='rgba(120,232,178,'+(0.34+0.4*pul).toFixed(3)+')';
    ctx.beginPath();ctx.arc(s.x,s.y,R,0,6.2832);ctx.stroke();
    ctx.strokeStyle='rgba(120,232,178,'+(0.2+0.3*pul).toFixed(3)+')';
    ctx.beginPath();ctx.arc(s.x,s.y,R+9,0,6.2832);ctx.stroke();
    ctx.lineWidth=2.4;
    ctx.strokeStyle='rgba(120,232,178,.9)';
    ctx.beginPath();
    ctx.moveTo(s.x-R*.28,s.y);ctx.lineTo(s.x+R*.28,s.y);
    ctx.moveTo(s.x,s.y-R*.28);ctx.lineTo(s.x,s.y+R*.28);
    ctx.stroke();
    ctx.font='700 12px ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif';
    ctx.textAlign='center';ctx.textBaseline='middle';
    var tw=ctx.measureText('可以抓住').width;
    ctx.fillStyle='rgba(10,18,16,.72)';
    var bw=tw+16,bx=s.x-bw/2,by=s.y-R-30;
    ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(bx,by,bw,21,10);else ctx.rect(bx,by,bw,21);
    ctx.fill();
    ctx.fillStyle='rgba(150,240,190,'+(0.82+0.18*pul).toFixed(3)+')';
    ctx.fillText('可以抓住',s.x,by+11);
    ctx.restore();
  }

  function drawOverlay() {
    /* 暗角 */
    var g = ctx.createRadialGradient(W / 2, H * 0.5, Math.min(W, H) * 0.32, W / 2, H * 0.5, Math.max(W, H) * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    if (G.mossHitFx > 0) {
      ctx.fillStyle = 'rgba(110,200,90,' + (G.mossHitFx * 0.20).toFixed(3) + ')';
      ctx.fillRect(0, 0, W, H);
    }
    if (G.falling) {
      ctx.fillStyle = 'rgba(200,40,30,.10)';
      ctx.fillRect(0, 0, W, H);
    }
  }

  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    if (!G.world) { return; }
    /* 3D 版接管世界与攀爬者的绘制；UI/特效仍旧画在 2D 上，位置用同一套 proj */
    var r3 = window.__R3D;
    var three = !!(r3 && r3.ready && r3.frame(G, G.world, { W: W, H: H, DPR: DPR, cam: G.cam, zoom: G.zoom }));

    ctx.save();
    ctx.translate(G.cam.shakeX, G.cam.shakeY);
    if (!three) {
      drawSky(G.world);
      drawRock(G.world);
      drawGround(G.world);

      drawSeams(G.world);
      drawMoss(G.world);
      drawHolds(G.world);
      drawMotes();
      drawFinish(G.world);
      drawPlayer();
      if (P.depth) drawNoses(G.world);
      ambientLight(G.world);
    }
    drawFx();
    if (G.state === 'play') { drawTiltBands(); drawDynoHint(); }
    ctx.restore();
    drawOverlay();
    /* 缓存肢体屏幕坐标用于拾取 */
    for (var i = 0; i < 4; i++) {
      G.limbs[i].sp = limbScreenPos(G.limbs[i]);
    }
  }

  /* ===========================================================
     主循环
     =========================================================== */
  var lastT = 0;
  function loop(ts) {
    var dt = Math.min(0.045, (ts - lastT) / 1000 || 0);
    lastT = ts;
    if (G.state === 'play') {
      if (!G.frozen) { update(dt); updateDlcHud(); }
      render();
      refreshHud(false);
    } else if (G.world && (G.state === 'pause' || G.state === 'result')) {
      render();
    }
    requestAnimationFrame(loop);
  }

  /* ===========================================================
     DLC 状态条：坡度 / 单手 / 站立 / 空中
     =========================================================== */
  /* 墙上标出坡度分界线（只画虚线，不遮原画） */
  function drawTiltBands() {
    var b = tiltBandsOf(G.world);
    if (!b || !b.length) return;
    ctx.save();
    ctx.font = '600 11px ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif';
    for (var i = 0; i < b.length; i++) {
      var band = b[i];
      if (band.y0 <= 0.3) continue;
      if (orbitOn()) {
        /* 转视角时按 3D 相机把这条水平线投出去 */
        var a = window.__R3D.toScreen(0, band.y0, 0), c2 = window.__R3D.toScreen(G.world.width, band.y0, 0);
        ctx.setLineDash([7, 11]);
        ctx.lineWidth = 1;
        ctx.strokeStyle = 'rgba(232,201,135,0.22)';
        ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(c2.x, c2.y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(232,201,135,0.40)';
        ctx.fillText((band.name || '') + ' ×' + band.mul, Math.max(14, a.x + 14), Math.max(14, a.y - 7));
        continue;
      }
      var sp = proj(0, band.y0, 0);
      var py = sp.y + G.cam.shakeY;
      if (py < -30 || py > H + 30) continue;
      ctx.setLineDash([7, 11]);
      ctx.lineWidth = 1;
      ctx.strokeStyle = 'rgba(232,201,135,0.22)';
      ctx.beginPath(); ctx.moveTo(0, py); ctx.lineTo(W, py); ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(232,201,135,0.40)';
      ctx.fillText((band.name || '') + ' ×' + band.mul, 16, py - 7);
    }
    ctx.restore();
  }

  var _dlcTxt = '';
  function updateDlcHud() {
    var el = document.getElementById('dlcState');
    var jb = document.getElementById('btnJump');
    if (jb) jb.classList.toggle('off', !!G.dyno || G.stamina < DLC.jumpCost);
    if (!el) return;
    if (G.state !== 'play') { if (_dlcTxt) { el.classList.add('hidden'); _dlcTxt = ''; } return; }
    var parts = [];
    if (G.dyno) parts.push('<b>空中出手</b>');
    else if (G.oneHand) parts.push('<b>单手 ×' + DLC.armFactor + '</b>');
    else if (G.standing) parts.push('<i>站立 · 回体力</i>');
    if (G.tiltMul && G.tiltMul !== 1) parts.push('坡度 <b>×' + G.tiltMul + '</b>' + (G.tiltName ? ' ' + G.tiltName : ''));
    var txt = parts.join('　');
    if (txt !== _dlcTxt) { el.innerHTML = txt; _dlcTxt = txt; }
    if (txt) el.classList.remove('hidden'); else el.classList.add('hidden');
  }

  /* ---------------- 调试：自动驾驶（?autoplay=1） ---------------- */
  var AUTO = /autoplay/.test(location.search || '');
  function botStep(){
    const now=performance.now();
    if(now-(G._bt||0)<195||G.stamina<48)return;
    G._bt=now;
    const n=G._move||0,j=4+Math.floor((n-1)/2);
    const hand=n%2===1;
    const li=n===0?3:hand?j%2:2+j%2;
    const h=G.world.traverse[n===0?1:hand?j:j-2];
    if(!h)return;
    if(tryGrab(li,h))G._move=n+1;
  }
  function update(dt) {
    if (AUTO) botStep();
    G.elapsed += dt;
    if (G.mode === 'race') {
      G.timeLeft -= dt;
      if (G.timeLeft <= 0) { G.timeLeft = 0; endRun('timeout'); return; }
    }
    updateBody(dt);
    updateStamina(dt);
    checkMoss();
    updateFx(dt);
    /* 相机 */
    var halfW = (W * 0.5) / G.zoom;
    var minX = halfW - 1.2, maxX = G.world.width - halfW + 1.2;
    if (maxX < minX) { G.cam.x += ((G.world.width / 2) - G.cam.x) * Math.min(1, dt * 4); }
    else {
      var targetX = clamp(G.body.x + G.cam.ox, minX, maxX);
      G.cam.x += (targetX - G.cam.x) * Math.min(1, dt * 4);
    }
    var targetY = G.body.y + 0.25 - (G.stamina < 25 ? 0.1 : 0);
    G.cam.y += (targetY - G.cam.y) * Math.min(1, dt * 5);
    /* 无尽：继续往上长 */
    if (G.world.endless) genEndlessTo(G.world, G.cam.y + 34);
    /* 抖动衰减 */
    G.cam.shakeX *= 0.86; G.cam.shakeY *= 0.86;
    if (G.tipT > 0) { G.tipT -= dt; if (G.tipT <= 0) ui.hint(''); }
    /* 登顶：任意一只手抓住顶部结束点 */
    if (AUTO && (G.elapsed | 0) !== G._lastSec) {
      G._lastSec = G.elapsed | 0;
      document.title = 'AUTO y=' + G.maxY.toFixed(1) + ' b=' + G.body.y.toFixed(1) +
        ' st=' + G.stamina.toFixed(0) + ' falls=' + G.falls + ' t=' + G.elapsed.toFixed(0) +
        ' state=' + G.state;
    }
    if (!G.world.endless) {
      for (var wi = 0; wi < 2; wi++) {
        var hd = G.limbs[wi].hold;
        if (hd && G.world.surface.accepts(hd) && hd.y >= G.world.height - .23) { endRun('win'); return; }
      }
    }
  }

  /* ===========================================================
     结算
     =========================================================== */
  function endRun(reason) {
    if (G.state !== 'play') return;
    G.state = 'result';
    G.result = reason;
    var gain = 0;
    if (G.mode === 'endless') {
      gain = Math.round(G.maxY * 5);
      if (G.maxY > P.bestEndless) P.bestEndless = Math.round(G.maxY * 10) / 10;
    } else {
      var def = G.map;
      var mult = def.env === 'indoor' ? 1 : (def.env === 'outdoor' ? 1.55 : 2.15);
      gain = Math.round(G.maxY * 6 * mult);
      var key = def.id;
      var prev = P.cleared[key];
      if (reason === 'win') {
        gain += Math.round(40 + def.h * 4);
        if (!prev) P.cleared[key] = { best: Math.round(G.elapsed), ms: G.timeLimit ? Math.round(G.timeLeft) : 0 };
        else {
          if (!prev.best || G.elapsed < prev.best) prev.best = Math.round(G.elapsed);
          if (G.timeLimit && G.timeLeft > (prev.ms || 0)) prev.ms = Math.round(G.timeLeft);
          gain = Math.round(gain * 0.55);
        }
      } else if (prev) {
        gain = Math.round(gain * 0.35);
      }
    }
    var lvBefore = levelOf(P.xp);
    P.xp += gain;
    var lvAfter = levelOf(P.xp);
    G.xpRun = gain;
    saveP();
    if (lvAfter > lvBefore) { G.levelUpFx = 1.6; beep(880, 0.3, 'sine', 0.06); setTimeout(function () { beep(1320, 0.35, 'sine', 0.05); }, 120); }
    ui.showResult(reason, gain, lvBefore, lvAfter);
    ui.hud.classList.add('hidden');
    refreshHud(true);
  }

  /* ===========================================================
     界面
     =========================================================== */
  var ui = {
    hud: document.getElementById('hud'),
    hintEl: document.getElementById('hintBar'),
    toastEl: document.getElementById('toast'),
    screens: {},
    _toastT: 0,
    showScreen: function (id) {
      ['menu', 'select', 'pause', 'result', 'tut'].forEach(function (k) {
        var el = document.getElementById('screen-' + (k === 'select' ? 'select' : k));
        if (el) el.classList.toggle('hidden', id !== k);
      });
    },
    toast: function (msg, type) {
      if (!msg) return;
      var el = ui.toastEl;
      el.textContent = msg;
      el.className = 'toast on' + (type === 'bad' ? ' bad' : type === 'good' ? ' good' : '');
      clearTimeout(ui._toastT);
      ui._toastT = setTimeout(function () { el.className = 'toast'; }, 1700);
    },
    hint: function (msg) {
      ui.hintEl.textContent = msg || '';
      ui.hintEl.classList.toggle('on', !!msg);
    },
    showTut: function (on) {
      document.getElementById('screen-tut').classList.toggle('hidden', !on);
    },
    showResult: function (reason, gain, lvB, lvA) {
      var r = document.getElementById('screen-result');
      var badge = document.getElementById('resBadge');
      var title = document.getElementById('resTitle');
      document.getElementById('resXp').textContent = '+' + gain;
      var grid = document.getElementById('resGrid');
      grid.innerHTML = '';
      if (reason === 'win') { badge.textContent = 'SUMMIT'; title.textContent = t('complete'); }
      else if (reason === 'timeout') { badge.textContent = 'TIME OUT'; title.textContent = t('timeout'); }
      else if (reason === 'quit') { badge.textContent = 'RUN OVER'; title.textContent = t('giveUp'); }
      else { badge.textContent = 'RUN OVER'; title.textContent = t('fell'); }
      grid.innerHTML = '<div><span>' + t('height') + '</span><b>' + G.maxY.toFixed(1) + ' m</b></div>' +
        '<div><span>' + t('time') + '</span><b>' + fmt(G.elapsed) + '</b></div>' +
        '<div><span>' + t('falls') + '</span><b>' + G.falls + '</b></div>';
      var lvEl = document.getElementById('resLv');
      if (lvA > lvB) lvEl.innerHTML = '★ ' + t('levelUp') + ' Lv.' + lvB + ' → <b>Lv.' + lvA + '</b> · ' + t('maxGrip') + ' ' + minMm() + 'mm';
      else lvEl.textContent = 'Lv.' + lvA + ' · ' + t('maxGrip') + ' ' + minMm() + 'mm · ' + t('toNext') + ' ' + Math.max(0, (lvXpNext() || P.xp) - P.xp);
      r.classList.remove('hidden');
    }
  };

  function fmt(sec) {
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }

  var hudCache = {};
  function refreshHud(force) {
    var hEl = document.getElementById('hVal');
    var curY = G.body ? Math.max(0, G.body.y) : G.maxY;
    var hv = curY.toFixed(1);
    if (force || hudCache.h !== hv) { hEl.textContent = hv; hudCache.h = hv; }
    var mxEl = document.getElementById('hMax');
    if (mxEl) {
      var mv = G.maxY.toFixed(1);
      if (force || hudCache.mx !== mv) { mxEl.textContent = mv; hudCache.mx = mv; }
    }
    var goalEl = document.getElementById('hGoal');
    if (G.world) {
      var gv = G.world.endless ? '∞' : G.world.height.toFixed(0);
      if (goalEl.textContent !== gv) goalEl.textContent = gv;
    }
    if (G.mode === 'race') {
      var wrap = document.getElementById('timerWrap');
      wrap.classList.remove('notime');
      var frac = G.timeLimit ? G.timeLeft / G.timeLimit : 1;
      document.getElementById('timerFill').style.width = (frac * 100).toFixed(1) + '%';
      document.getElementById('timerTxt').textContent = fmt(G.timeLeft);
      wrap.classList.toggle('low', frac < 0.25);
    } else {
      var wrap2 = document.getElementById('timerWrap');
      wrap2.classList.add('notime');
      wrap2.classList.remove('low');
      document.getElementById('timerTxt').textContent = fmt(G.elapsed);
    }
    var sf = document.getElementById('stamFill');
    sf.style.width = G.stamina.toFixed(0) + '%';
    document.getElementById('stamTxt').textContent = Math.round(G.stamina);
    document.getElementById('stamFill').parentNode.classList.toggle('low', G.stamina < 26);
    var cEl = document.getElementById('chalkNum');
    cEl.textContent = G.chalk;
    document.getElementById('btnChalk').disabled = G.chalk <= 0;
    var gv2 = minMm();
    var el2 = document.getElementById('gripVal');
    if (el2.textContent !== String(gv2)) el2.textContent = gv2;
    document.getElementById('lvVal').textContent = 'Lv.' + levelOf(P.xp);
  }

  function useChalk() {
    if (G.state !== 'play' || G.chalk <= 0) return;
    G.chalk--;
    G.stamina = Math.min(100, G.stamina + 36);
    G.lastGrab = performance.now();
    for (var i = 0; i < 10; i++) spawnDust(G.body.x, G.body.y, 0.8);
    beep(320, 0.12, 'sine', 0.04);
    ui.toast('+36 ' + t('stamina'), 'good');
    refreshHud(true);
  }

  /* ---------------- 菜单构建 ---------------- */
  function buildMenu() {
    var row = document.getElementById('modeRow');
    row.innerHTML = '';
    MODES.forEach(function (m) {
      var b = document.createElement('button');
      b.className = 'mode';
      b.innerHTML = (LANG === 'zh' ? '<div class="m-en">' + m.en + '</div><div class="m-zh">' + m.zh + '</div>' : '<div class="m-zh">' + m.en + '</div>') +
        '<div class="m-sub">' + (LANG === 'zh' ? m.zhSub : '') + '</div>' +
        '<div class="m-desc">' + (LANG === 'zh' ? m.zhDesc : m.enDesc) + '</div>' +
        '<div class="m-go">' + t('select') + ' ▸</div>';
      b.onclick = function () {
        beep(660, 0.05, 'sine', 0.03);
        if (m.id === 'endless') { startRun('endless', null); return; }
        G.mode = m.id;
        openSelect(m.id, 'indoor');
      };
      row.appendChild(b);
    });

    document.getElementById('tagline').textContent = t('tagline');
    document.querySelectorAll('[data-k]').forEach(function (el) {
      var k = el.getAttribute('data-k');
      if (k) el.textContent = t(k);
    });
    document.getElementById('i18nBtn').textContent = LANG === 'zh' ? 'EN' : '中文';
    var lg = document.getElementById('logoMain');
    if (lg) lg.innerHTML = LANG === 'zh' ? '裂隙<span>线</span>' : 'CRACK<span>LINE</span>';
    document.title = t('title') + ' · ' + t('sub');
    refreshMenu();
  }

  function refreshMenu() {
    var lv = levelOf(P.xp), mm = minMm();
    document.getElementById('pLv').textContent = lv;
    document.getElementById('pGrip').textContent = mm;
    var nxt = lvXpNext();
    var prev = LEVELS[lv - 1].xp;
    var prog = nxt ? clamp((P.xp - prev) / (nxt - prev), 0, 1) : 1;
    var ring = document.getElementById('ringFg');
    var C = 2 * Math.PI * 42;
    ring.setAttribute('stroke-dasharray', (C * prog).toFixed(1) + ' ' + C);
    document.getElementById('xpFill').style.width = (prog * 100).toFixed(1) + '%';
    document.getElementById('xpTxt').textContent = nxt ? (P.xp + '/' + nxt) : (P.xp + ' MAX');
    var best = 0, cnt = 0;
    for (var k in P.cleared) { if (P.cleared.hasOwnProperty(k)) { cnt++; } }
    document.getElementById('pBest').textContent = cnt + '/' + MAPS.length;
    document.getElementById('pEnd').textContent = P.bestEndless ? P.bestEndless.toFixed(0) + 'm' : '—';
  }

  var selState = { mode: 'race', env: 'indoor' };
  function openSelect(mode, env) {
    selState.mode = mode;
    if (env) selState.env = env;
    G.state = 'select';
    ui.showScreen('select');
    ui.hud.classList.add('hidden');
    renderSelect();
  }

  function renderSelect() {
    var mode = MODES.filter(function (m) { return m.id === selState.mode; })[0];
    document.getElementById('selModeName').textContent = mode ? (LANG === 'zh' ? mode.zh : mode.en) : '';
    document.getElementById('selModeSub').textContent = (LANG === 'zh' ? mode.zhSub : mode.en) + ' · ' +
      (selState.mode === 'race' ? t('timeLimit') : t('noTimeLimit'));
    document.getElementById('selGrip').textContent = minMm();

    var tabs = document.getElementById('envTabs');
    tabs.innerHTML = '';
    ENVS.forEach(function (e) {
      var lv = levelOf(P.xp);
      var lock = lv < e.unlockLevel;
      var b = document.createElement('button');
      b.className = 'tab' + (selState.env === e.id ? ' on' : '') + (lock ? ' lock' : '');
      b.innerHTML = (LANG === 'zh' ? e.zh : e.en) + (lock ? ' · ' + t('lockedLv') + e.unlockLevel : '');
      b.onclick = function () {
        if (lock) { ui.toast(t('lockedLv') + ' ' + e.unlockLevel, 'bad'); return; }
        selState.env = e.id;
        renderSelect();
      };
      tabs.appendChild(b);
    });

    var grid = document.getElementById('mapGrid');
    grid.innerHTML = '';
    var lv = levelOf(P.xp), mm = minMm();
    MAPS.filter(function (m) { return m.env === selState.env; }).forEach(function (m) {
      var done = !!P.cleared[m.id];
      var envLv = ENVS.filter(function (e) { return e.id === m.env; })[0].unlockLevel;
      var locked = lv < envLv;
      var deny = mm > m.minW;
      var b = document.createElement('button');
      b.className = 'map' + (done ? ' done' : '') + (locked ? ' locked' : '') + (deny && !locked ? ' deny' : '');
      var tl = selState.mode === 'race' ? Math.round(m.h * m.timeK) + 's' : t('noTimeLimit');
      b.innerHTML = '<div class="m-seq">' + (LANG === 'zh' ? '线路' : 'LINE') + ' ' + String(m.seq).padStart(2, '0') +
        (m.dlc ? ' · <span style="color:#e8c987">DLC</span>' : '') + '</div>' +
        '<div class="m-name">' + (LANG === 'zh' ? m.zh : m.en) + '</div>' +
        '<div class="m-meta"><b>' + m.h + 'm</b><span>' + m.minW + '–' + m.maxW + 'mm</span><span>' + tl + '</span></div>' +
        (locked ? '<div class="m-req">' + t('lockedLv') + ' ' + envLv + '</div>'
          : (deny ? '<div class="m-req">' + t('lockedGrip') + ' (' + m.minW + 'mm)</div>' : ''));
      b.onclick = function () {
        if (locked) { ui.toast(t('lockedLv') + ' ' + envLv, 'bad'); return; }
        if (deny) { ui.toast(t('lockedGrip') + ' · ' + m.minW + 'mm', 'bad'); return; }
        startRun(selState.mode, m.id);
      };
      grid.appendChild(b);
    });
    document.getElementById('selNote').innerHTML =
      '<b>' + t('grip') + '：' + mm + 'mm</b> · ' + t('tip1');
  }

  /* ---------------- 事件 ---------------- */
  function bind() {
    function abortDrag(ev) {
      if (ptr.id===null || (ev && ev.pointerId!==ptr.id)) return;
      onUp({pointerId:ptr.id,type:'pointercancel',preventDefault(){}});
    }
    cv.addEventListener('lostpointercapture',abortDrag);
    document.addEventListener('DOMContentLoaded',()=>XZInput.onCancel(abortDrag));
    cv.addEventListener('pointerdown', e=>{if(e.pointerType!=='touch'||!touchCount())onDown(e)}, { passive: false });
    cv.addEventListener('pointermove', onMove, { passive: false });
    cv.addEventListener('pointerup', onUp, { passive: false });
    cv.addEventListener('pointercancel', function (e) { onUp(e); }, { passive: false });

    /* ---------------- 视野缩放：双指捏合 / 滚轮 / 上下键 ----------------
       双指进来时先把当前这根手指的抓点/环绕动作收掉，否则缩放和拖拽会互相抢 */
    var touches = {}, pinch = { on: false, d0: 0, z0: 1 };
    function touchCount() { var n = 0; for (var k in touches) n++; return n; }
    function pinchDist() {
      var ids = Object.keys(touches); if (ids.length < 2) return 0;
      var a = touches[ids[0]], b = touches[ids[1]];
      return Math.sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y));
    }
    function endPointerForPinch() {
      if (ptr.mode === 'limb' && ptr.limb >= 0) {
        var L = G.limbs[ptr.limb];
        if (L) { L.drag = false; L.free = null; if (ptr.origin) L.hold = ptr.origin; }
        G.dragging = -1; G.hoverHold = null;
      }
      if (ptr.lookTimer) { clearTimeout(ptr.lookTimer); ptr.lookTimer = 0; }
      if (window.__R3D) window.__R3D.look = false;
      ptr.id = null; ptr.mode = null; ptr.limb = -1; ptr.moved = false; ptr.origin = null;
    }
    cv.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'touch') return;
      if(touchCount()>=2)return;
      try { cv.setPointerCapture(e.pointerId); } catch (_) {}
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (touchCount() === 2) {
        pinch.on = true; pinch.d0 = pinchDist(); pinch.z0 = VIEW.z;
        endPointerForPinch();
        if (navigator.vibrate) { try { navigator.vibrate(8); } catch (err) { } }
      }
    }, { passive: true });
    cv.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'touch' || !touches[e.pointerId]) return;
      touches[e.pointerId] = { x: e.clientX, y: e.clientY };
      if (pinch.on) {
        var d = pinchDist();
        if (pinch.d0 > 6 && d > 0) viewZoom(pinch.z0 * (d / pinch.d0), true);
      }
    }, { passive: true });
    function dropTouch(e) {
      if (!touches[e.pointerId]) return;
      delete touches[e.pointerId];
      if (touchCount() < 2) pinch.on = false;
    }
    cv.addEventListener('pointerup', dropTouch, { passive: true });
    cv.addEventListener('pointercancel', dropTouch, { passive: true });
    cv.addEventListener('lostpointercapture',dropTouch);
    document.addEventListener('DOMContentLoaded',()=>XZInput.onCancel(()=>{
      touches={};pinch.on=false;ptr.lastTap=0;
    }));
    cv.addEventListener('wheel', function (e) {
      e.preventDefault();
      viewZoom(VIEW.z * (e.deltaY > 0 ? 0.92 : 1.0869), false);
    }, { passive: false });

    document.getElementById('btnPause').onclick = function () {
      if (G.state !== 'play') return;
      G.state = 'pause';
      ui.showScreen('pause');
      var ps = document.getElementById('pauseStats');
      ps.innerHTML = '<div><span>' + t('height') + '</span><b>' + G.maxY.toFixed(1) + ' m</b></div>' +
        '<div><span>' + t('time') + '</span><b>' + fmt(G.elapsed) + '</b></div>';
    };
    document.getElementById('btnResume').onclick = function () {
      G.state = 'play'; ui.showScreen(null);
    };
    document.getElementById('btnRestart').onclick = function () {
      G.state = 'play'; ui.showScreen(null);
      startRun(G.mode, G.mapId);
    };
    document.getElementById('btnQuit').onclick = function () {
      ui.showScreen(null);
      /* 暂停中退出也要能结算：endRun 只在 play 状态接管，否则会卡死在没按钮的暂停态 */
      if (G.state === 'pause') G.state = 'play';
      endRun('quit');
    };
    document.getElementById('btnAgain').onclick = function () {
      document.getElementById('screen-result').classList.add('hidden');
      startRun(G.mode, G.mapId);
    };
    document.getElementById('btnToSelect').onclick = function () {
      document.getElementById('screen-result').classList.add('hidden');
      G.state = 'select';
      openSelect(G.mode, G.envOfMap || 'indoor');
    };
    document.getElementById('btnChalk').onclick = useChalk;
    /* DLC：起跳 */
    var jb = document.getElementById('btnJump');
    if (jb) jb.onclick = doDyno;
    document.addEventListener('keydown', function (ev) {
      if (ev.code === 'Space' || ev.key === ' ') {
        if (G.state === 'play' && !G.frozen) { ev.preventDefault(); doDyno(); }
      }
    });
    document.getElementById('btnSelBack').onclick = function () {
      ui.showScreen('menu'); G.state = 'menu'; refreshMenu();
    };
    document.getElementById('btnTutOk').onclick = function () {
      P.tut = true; saveP(); ui.showTut(false);
      G.frozen = false; G.lastGrab = performance.now();
    };
    document.getElementById('btnReset').onclick = function () {
      if (!confirm(t('resetAsk'))) return;
      P.xp = 0; P.cleared = {}; P.bestEndless = 0; saveP();
      refreshMenu(); ui.toast(t('resetDone'), 'good');
    };
    document.getElementById('i18nBtn').onclick = function () {
      LANG = LANG === 'zh' ? 'en' : 'zh';
      try { localStorage.setItem('xzLang2', LANG); } catch (e) { }
      location.reload();
    };
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space') { e.preventDefault(); useChalk(); }
      else if (e.code === 'Escape') {
        if (G.state === 'play') document.getElementById('btnPause').click();
        else if (G.state === 'pause') document.getElementById('btnResume').click();
      } else if (e.code === 'ArrowUp' || e.code === 'Equal' || e.code === 'NumpadAdd') {
        e.preventDefault(); viewZoom(VIEW.z * 1.12, false);
      } else if (e.code === 'ArrowDown' || e.code === 'Minus' || e.code === 'NumpadSubtract') {
        e.preventDefault(); viewZoom(VIEW.z / 1.12, false);
      } else if (e.code === 'Digit0' || e.code === 'Numpad0') {
        e.preventDefault(); viewZoom(1, false);
      } else if (e.code === 'KeyR' && G.state === 'play') {
        startRun(G.mode, G.mapId);
      }
    });
    window.addEventListener('resize', resize);
    window.addEventListener('orientationchange', function () { setTimeout(resize, 200); });
  }

  /* ---------------- 启动 ---------------- */
  resize();
  bind();
  buildMenu();
  ui.showScreen('menu');
  G.state = 'menu';
  requestAnimationFrame(loop);
  /* ===========================================================
     3D 版渲染钩子
     只有 g-climb-dlc/3d 那个页面会读取这些；本页不加载 render3d.js
     时完全走原来的 2.5D 绘制，行为一点不变。
     =========================================================== */
  window.__CLIMB_HOOKS = {
    G: G, P: P, CAM_D: CAM_D, DLC: DLC,
    size: function () { return { W: W, H: H, DPR: DPR }; },
    rig: limbRig, socket: socket, limbEndPos: limbEndPos,
    /* 3D 页要用它来标出“这只手/这只脚现在能抓到哪些点”，
       规则完全沿用 2.5D 那份，不另写一套 */
    planGrab: planGrab, contacts: contacts, canGrip: canGrip,
    holdShape: gripShape, holdOutline: gripOutline,
    /* 把当前这张图的岩壁（岩体+层理+裂缝+苔+岩点+顶标）整幅烘成一张图，
       3D 页把它贴到位移网格上，所以画风和原版逐像素一致。 */
    bakeWall: function (px, opts) {
      var w = G.world; if (!w) return null;
      var ww = w.width, wh = w.height;
      px = px || 2048;
      var scale = px / ww, cw = Math.round(px), ch = Math.max(1, Math.round(wh * scale));
      var c = document.createElement('canvas'); c.width = cw; c.height = ch;
      var sc = c.getContext('2d');
      var old = { ctx: ctx, W: W, H: H, zoom: G.zoom, cam: G.cam };
      /* 烘焙时不能把“已抓/悬停”的青色状态环画进墙里 */
      var savedHolds = G.limbs.map(function (L) { return L.hold; });
      var savedDrag = G.dragging, savedHover = G.hoverHold;
      G.dragging = -1; G.hoverHold = null;
      G.limbs.forEach(function (L) { L.hold = null; });
      ctx = sc; W = cw; H = ch; G.zoom = scale;
      G.cam = { x: ww / 2, y: wh * 0.42, ox: 0, shakeX: 0, shakeY: 0 };
      sc.setTransform(1, 0, 0, 1, 0, 0);
      try {
        drawRock(w); drawSeams(w); drawMoss(w);
        if (!(opts && opts.noHolds)) drawHolds(w);
        drawFinish(w);
      } catch (e) { if (window.console) console.warn('bakeWall', e); }
      ctx = old.ctx; W = old.W; H = old.H; G.zoom = old.zoom; G.cam = old.cam;
      G.limbs.forEach(function (L, i) { L.hold = savedHolds[i]; });
      G.dragging = savedDrag; G.hoverHold = savedHover;
      return { canvas: c, w: cw, h: ch, worldW: ww, worldH: wh };
    }
  };

  window.CLIMB = { G: G, P: P, startRun: startRun, MAPS: MAPS, proj: proj, unproj: unproj, tryGrab: tryGrab, minMm: minMm, solve: solveBodyTarget, bot: botStep,
    doDyno: doDyno, tryDynoCatch: tryDynoCatch, DLC: DLC, tiltAt: tiltAt, isPlate: isPlate, openSelect: openSelect };

  /* ---------------- 调试入口：?play=in-1&mode=slow&xp=1200 ---------------- */
  try {
    var qs = new URLSearchParams(location.search);
    if (qs.get('xp')) { P.xp = +qs.get('xp'); refreshMenu(); }
    if (qs.get('play')) {
      P.tut = true;
      startRun(qs.get('mode') || 'slow', qs.get('play'));
      if (qs.get('t')) { G.frozen = false; }
    }
  } catch (e) { }

  /* ---------------- 自测（?selftest） ---------------- */
  if (location.search.indexOf('selftest') >= 0) {
    setTimeout(function () {
      var out = [];
      var mm = minMm();
      MAPS.forEach(function (m) {
        var w = buildWorld(m);
        var maxGap = 0;
        for (var i = 1; i < w.route.length; i++) {
          var d = len2(w.route[i].x - w.route[i - 1].x, w.route[i].y - w.route[i - 1].y);
          if (d > maxGap) maxGap = d;
        }
        var tooNarrow = w.holds.filter(function (h) { return h.main && h.w < mm; }).length;
        out.push(m.id + ' h=' + m.h + ' holds=' + w.holds.length + ' route=' + w.route.length +
          ' maxGap=' + maxGap.toFixed(2) + ' mainNarrow=' + tooNarrow + ' moss=' + w.moss.length);
      });
      var e = buildEndless();
      out.push('endless holds=' + e.holds.length + ' genY=' + e.genY.toFixed(1) + ' checkpoints=' + e.checkpoints.length);
      var latMin = 99, latMax = -99;
      e.holds.forEach(function (h) { if (h.x < latMin) latMin = h.x; if (h.x > latMax) latMax = h.x; });
      var rb = ridgeBounds(e);
      var ySet = [2, 10, 20, 30];
      out.push('endless lateral x=' + latMin.toFixed(1) + '..' + latMax.toFixed(1) + ' silhouette=' +
        ySet.map(function (y) {
          var l = rb.left[Math.floor(y)], r = rb.right[Math.floor(y)];
          return y + 'm:' + (l == null ? '?' : l.toFixed(1)) + '~' + (r == null ? '?' : r.toFixed(1));
        }).join(' '));
      var pre = document.createElement('pre');
      pre.id = 'selftest-out';
      pre.textContent = 'SELFTEST\n' + out.join('\n');
      pre.style.cssText = 'position:fixed;left:0;top:0;z-index:9999;background:#000;color:#0f0;font:11px monospace;padding:8px;max-height:100vh;overflow:auto';
      document.body.appendChild(pre);
    }, 300);
  }
})();

