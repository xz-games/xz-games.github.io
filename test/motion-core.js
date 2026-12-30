/* ============================================================================
   MotionCore v1 —— 站内所有「看人体姿势」的游戏共用的动作识别引擎
   ----------------------------------------------------------------------------
   以前每个游戏各写一套摄像头+MediaPipe+判定，改一次手感要改四处。
   现在只改这一个文件：js/motion-core.js

   它负责：
     · 开摄像头、加载 Pose + Hand 两个模型、跑检测循环（全站只加载一次）
     · 把识别结果算成一组「信号」：扭头转向、摆臂走路、手掌按住、画符、
       指尖瞄准、抬枪开火、抬手跳、下压滑铲
     · 所有阈值集中在一个 CFG 里（可被 localStorage 覆盖，试验台里能拖滑块调）

   游戏里怎么用：
     <script src="/js/motion-core.js?v=1"></script>
     var m = MotionCore.create({ video: myVideoEl });
     m.onFrame(function (s) {
       if (s.gate.on) ...            // 手掌按住
       if (s.head.turn > .3) ...     // 扭头
       if (s.arms.walk) ...          // 摆臂走路
       if (s.fire.count > last) {...} // 开了一枪
       if (s.scribble.sigil === 'circle') ...
     });
     m.start();

   试验台（调参数、看信号）：/test/motion-lab/
   ========================================================================== */
(function (global) {
  'use strict';

  var VERSION = '1.1.0';
  var CDN = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
  var BASE = 'https://storage.googleapis.com/mediapipe-models';
  var CFG_KEY = 'motionCore.cfg.v1';

  var MODELS = {
    pose: {
      lite: BASE + '/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
      full: BASE + '/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task',
      heavy: BASE + '/pose_landmarker/pose_landmarker_heavy/float16/1/pose_landmarker_heavy.task'
    },
    hand: BASE + '/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
  };

  /* ---------------- 全部阈值集中在这里 ----------------
     想改手感就改这里，或者去试验台拖滑块存下来（会覆盖这里的默认值）。   */
  var DEFAULTS = {
    camera: { width: 1280, height: 720, intervalMs: 62, handEvery: 2 },
    model: { pose: 'lite', hands: 2, delegate: 'GPU' },
    head: { dead: 0.08, span: 0.20, samples: 12, gain: 2.1 },
    arms: { ampThreshRaw: 0.085, ampThreshNorm: 0.30, ampSpanNorm: 0.60 },
    gate: { holdMs: 260, graceMs: 180, palmFacingMin: 0.30, palmWideMin: 0.78, minSize: 0.045 },
    fire: {
      flickDeg: 7.5, flickRate: 50, flickDegBig: 14, flickRateBig: 40, winMs: 230, winMsBig: 420,
      trigQOld: 0.90, trigQRatio: 0.72, trigDQ: 0.40, trigWinMs: 190,
      glitchJump: 0.16, glitchLockMs: 220, coolMs: 220, breakDeg: 70, breakJump: 0.09
    },
    aim: { medFrames: 5, dead: 0.0035, k: 0.16, kGain: 4.5, tipWristMix: 0.22 },
    scribble: {
      minLen: 0.40, minDur: 240, idleMs: 300, gapMs: 520, maxMs: 2400,
      minPoints: 8, minStep: 0.008, gateOnly: true
    },
    dash: { jumpRel: 0.55, jumpResetRel: 0.25, slideVel: -1.5, slideRel: 0.30, slideCoolMs: 420 }
  };

  /* 试验台滑块的取值范围 */
  var RANGES = {
    'camera.intervalMs': [30, 120, 1], 'camera.handEvery': [1, 4, 1],
    'head.dead': [0, 0.3, 0.005], 'head.span': [0.05, 0.6, 0.01],
    'arms.ampThreshRaw': [0.02, 0.3, 0.005], 'arms.ampThreshNorm': [0.1, 0.6, 0.01],
    'gate.holdMs': [0, 800, 10], 'gate.graceMs': [0, 600, 10],
    'gate.palmFacingMin': [0, 1, 0.01], 'gate.palmWideMin': [0, 2, 0.01],
    'gate.minSize': [0.01, 0.2, 0.005],
    'fire.flickDeg': [1, 30, 0.5], 'fire.flickRate': [10, 200, 5],
    'fire.flickDegBig': [2, 45, 0.5], 'fire.flickRateBig': [10, 200, 5],
    'fire.winMs': [80, 500, 10], 'fire.winMsBig': [200, 700, 10],
    'fire.coolMs': [0, 800, 10], 'fire.glitchJump': [0.05, 0.4, 0.01],
    'fire.breakDeg': [20, 180, 5],
    'aim.dead': [0, 0.02, 0.0005], 'aim.k': [0.02, 0.6, 0.01], 'aim.kGain': [0, 12, 0.1],
    'scribble.minLen': [0.1, 1.2, 0.01], 'scribble.idleMs': [120, 600, 10],
    'scribble.gapMs': [200, 900, 10],
    'dash.jumpRel': [0.2, 1.2, 0.01], 'dash.jumpResetRel': [0, 0.6, 0.01],
    'dash.slideVel': [-6, -0.2, 0.1], 'dash.slideRel': [0, 0.8, 0.01]
  };

  /* ---------------- 小工具 ---------------- */
  function d2(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(dst, src) {
    if (!src) return dst;
    for (var k in src) {
      if (!Object.prototype.hasOwnProperty.call(src, k)) continue;
      if (src[k] && typeof src[k] === 'object' && !Array.isArray(src[k])) {
        dst[k] = merge(dst[k] && typeof dst[k] === 'object' ? dst[k] : {}, src[k]);
      } else dst[k] = src[k];
    }
    return dst;
  }
  function getPath(o, p) {
    var a = p.split('.'), v = o;
    for (var i = 0; i < a.length && v != null; i++) v = v[a[i]];
    return v;
  }
  function setPath(o, p, v) {
    var a = p.split('.'), t = o;
    for (var i = 0; i < a.length - 1; i++) { if (!t[a[i]]) t[a[i]] = {}; t = t[a[i]]; }
    t[a[a.length - 1]] = v;
  }
  function loadSaved() {
    try { return JSON.parse(localStorage.getItem(CFG_KEY) || 'null') || {}; } catch (e) { return {}; }
  }
  /* 存的是扁平的 "gate.holdMs" 这种键，读回来要摊成嵌套对象 */
  function savedPatch() {
    var raw = loadSaved(), out = {};
    for (var k in raw) {
      if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
      setPath(out, k, raw[k]);
    }
    return out;
  }

  /* ---------------- 手势几何（全站共用一套定义） ---------------- */
  var TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
  var PIP = { thumb: 3, index: 6, middle: 10, ring: 14, pinky: 18 };
  var MCP = { thumb: 2, index: 5, middle: 9, ring: 13, pinky: 17 };
  var FING_KEYS = ['index', 'middle', 'ring', 'pinky'];

  function extended(lm, name) {
    var w = lm[0], tip = lm[TIP[name]], pip = lm[PIP[name]], mcp = lm[MCP[name]];
    return d2(w, tip) > d2(w, pip) * 1.06 && d2(w, tip) > d2(w, mcp) * 1.22;
  }

  /* 手心是不是朝着镜头：掌面法向量的 z 分量，或者手掌投影够宽（侧着会变窄） */
  function palmFacing(lm) {
    var a = { x: lm[5].x - lm[0].x, y: lm[5].y - lm[0].y, z: (lm[5].z || 0) - (lm[0].z || 0) };
    var b = { x: lm[17].x - lm[0].x, y: lm[17].y - lm[0].y, z: (lm[17].z || 0) - (lm[0].z || 0) };
    var nx = a.y * b.z - a.z * b.y, ny = a.z * b.x - a.x * b.z, nz = a.x * b.y - a.y * b.x;
    var len = Math.hypot(nx, ny, nz);
    return len > 1e-9 ? Math.abs(nz) / len : 0;
  }
  function palmWide(lm) {
    var d = d2(lm[0], lm[9]) || 1e-6;
    return d2(lm[5], lm[17]) / d;
  }

  /* 整只手的读数：形状、大小、朝向、以及「枪口」（手腕→食指根） */
  function classifyHand(lm) {
    if (!lm || lm.length < 21) return null;
    var f = {}, i, n = 0;
    for (i = 0; i < FING_KEYS.length; i++) { f[FING_KEYS[i]] = extended(lm, FING_KEYS[i]); if (f[FING_KEYS[i]]) n++; }
    f.thumb = d2(lm[4], lm[17]) / ((d2(lm[0], lm[9]) || 1e-6)) > 1.15;
    var name = 'other';
    if (n === 0) name = 'fist';
    else if (n === 4) name = 'palm';
    else if (f.index && f.middle && !f.ring && !f.pinky) name = 'peace';
    else if (f.index && !f.middle && !f.ring && !f.pinky) name = 'point';

    var w = lm[0], m5 = lm[5], t8 = lm[8];
    var dw = Math.max(1e-4, d2(w, m5));
    var ax = m5.x - w.x, ay = m5.y - w.y;
    var an = Math.hypot(ax, ay);
    return {
      name: name, fingers: f, n: n,
      tip: lm[8], wrist: w, mcp: m5,
      size: d2(w, lm[9]),
      facing: palmFacing(lm),
      palmWide: palmWide(lm),
      q: d2(t8, w) / dw,                                  /* 食指伸得越直越大，扣下去变小 */
      gun: { ok: name === 'point', dir: an > 1e-6 ? { x: ax / an, y: ay / an } : { x: 0, y: -1 }, ang: Math.atan2(-ay, ax), an: an },
      lm: lm
    };
  }

  /* ============ 画符：把一笔轨迹认成 圈 / 三角 / 闪电 / 小树 ============ */
  var SIG = { circle: 0, triangle: 1, bolt: 2, tree: 3 };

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
  function isTree(P, L) {
    var cum = [0], i;
    for (i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y));
    var total = cum[cum.length - 1];
    for (var f = .25; f <= .73; f += .04) {
      var want = total * f, cut = 0;
      while (cut < P.length - 1 && cum[cut] < want) cut++;
      if (cut < 3 || P.length - cut < 4) continue;
      var stem = P.slice(0, cut + 1), tail = P.slice(cut);
      var a = stem[0], b = stem[stem.length - 1], sl = cum[cut];
      if (sl < L * .16) continue;
      var dev = 0, d;
      for (i = 1; i < stem.length - 1; i++) { d = segDist(stem[i], a, b); if (d > dev) dev = d; }
      if (dev / sl > .17) continue;
      if (Math.abs(b.y - a.y) / sl < .70) continue;
      var ta = turnAngles(rdp(tail, L * .06)), tr = 0;
      for (i = 0; i < ta.length; i++) if (Math.abs(ta[i]) > .5) tr++;
      if (tr < 2) continue;
      var ty = 0;
      for (i = 0; i < tail.length; i++) ty += tail[i].y;
      ty /= tail.length;
      if (ty < (a.y + b.y) / 2) return true;
    }
    return false;
  }
  function simplify(P, L) {
    var eps = L * .08, V, V2, i, guard = 0;
    while (guard++ < 4) {
      V = rdp(P, eps);
      V2 = [V[0]];
      for (i = 1; i < V.length; i++) {
        if (Math.hypot(V[i].x - V2[V2.length - 1].x, V[i].y - V2[V2.length - 1].y) > L * .055) V2.push(V[i]);
        else V2[V2.length - 1] = V[i];
      }
      if (V2.length <= 5) break;
      eps *= 1.45;
    }
    return V2;
  }
  function classifyShape(P) {
    if (!P || P.length < 4) return null;
    var L = trPath(P);
    if (!(L > 0)) return null;
    var s = resample(P, 40), n = s.length, i;
    var closeD = Math.hypot(s[0].x - s[n - 1].x, s[0].y - s[n - 1].y) / L;
    var V2 = simplify(P, L);
    if (V2.length > 2 && Math.hypot(V2[0].x - V2[V2.length - 1].x, V2[0].y - V2[V2.length - 1].y) < L * .07) V2.pop();

    if (closeD < .45 && V2.length >= 3) {
      var A = Math.abs(polyArea(s)) / (L * L);
      var ang = turnAngles(s), mt = 0;
      for (i = 0; i < ang.length; i++) if (Math.abs(ang[i]) > mt) mt = Math.abs(ang[i]);
      if (A > .015) return (mt > 1.15 || A < .055) ? 'triangle' : 'circle';
    }
    var va = turnAngles(V2), turns = 0;
    for (i = 0; i < va.length; i++) if (Math.abs(va[i]) > .55) turns++;
    if (V2.length >= 4 && turns >= 2) return isTree(P, L) ? 'tree' : 'bolt';
    if (V2.length === 3 && closeD > .50) return 'bolt';
    return null;
  }

  /* ---------------- 模型只加载一次（多实例共享） ---------------- */
  var SHARED = { models: null, loading: null };
  function loadModels(cfg, onState) {
    if (SHARED.models) return Promise.resolve(SHARED.models);
    if (SHARED.loading) return SHARED.loading;
    onState && onState('loading');
    SHARED.loading = import(CDN + '/vision_bundle.mjs').then(function (vision) {
      return vision.FilesetResolver.forVisionTasks(CDN + '/wasm').then(function (fs) {
        var pc = {
          baseOptions: { modelAssetPath: MODELS.pose[cfg.model.pose] || MODELS.pose.lite, delegate: cfg.model.delegate },
          runningMode: 'VIDEO', numPoses: 1,
          minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5
        };
        var hc = {
          baseOptions: { modelAssetPath: MODELS.hand, delegate: cfg.model.delegate },
          runningMode: 'VIDEO', numHands: cfg.model.hands,
          minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5
        };
        return Promise.allSettled([
          XZInput.model(vision.PoseLandmarker,fs, pc),
          XZInput.model(vision.HandLandmarker,fs, hc)
        ]);
      });
    }).then(function (results) {
      const error=results.find(r=>r.status==='rejected');
      if(error){
        results.forEach(r=>{if(r.status==='fulfilled')r.value.close?.()});
        throw error.reason;
      }
      const arr=results.map(r=>r.value);
      SHARED.models = { pose: arr[0], hand: arr[1] };
      SHARED.loading = null;
      return SHARED.models;
    }).catch(function (e) {
      SHARED.loading = null;
      throw e;
    });
    return SHARED.loading;
  }

  /* ---------------- 一个实例 = 一路输入 ---------------- */
  function create(opts) {
    opts = opts || {};
    var cfg = merge(merge(clone(DEFAULTS), opts.cfg || {}), savedPatch());

    var video = opts.video || null;
    var ownsVideo = false;
    if (!video) {
      video = document.createElement('video');
      video.playsInline = true; video.muted = true; video.autoplay = true;
      video.style.cssText = 'position:fixed;left:-9999px;top:0;width:2px;height:2px;opacity:0;pointer-events:none';
      document.body.appendChild(video);
      ownsVideo = true;
    }

    var S = {
      on: false, ready: false, err: '', fps: 0, t: 0,
      pose: null, hands: [],
      head: { yaw: 0, turn: 0, ok: false },
      arms: { relL: 0, relR: 0, ampNorm: 0, ampRawL: 0, ampRawR: 0, walk: false, walkLevel: 0 },
      handsOut: [],
      gate: { on: false, handIdx: -1, since: 0 },
      aim: { x: .5, y: .5 },
      fire: { count: 0, reason: '', at: 0 },
      scribble: { active: false, trail: [], sigil: '', at: 0, sigilCount: 0 },
      gestures: { jump: false, slide: false, jumpArmed: true }
    };

    var sub = [],clock=XZInput.camera(video),previousHands=[],session=0,pending=null,stalled=false;
    function disconnect(){
      clock.clear();
      if(S.stream)S.stream.getTracks().forEach(function(t){t.stop()});
      S.stream=null;video.srcObject=null;
    }
    function orderHands(raw){
      const list=raw.filter(h=>XZInput.valid(h,21));
      if(previousHands.length && list.length===2){
        const d=(i,j)=>previousHands[i]?d2(previousHands[i][0],list[j][0]):0;
        if(d(0,1)+d(1,0)<d(0,0)+d(1,1))list.reverse();
      }
      previousHands=list;return list;
    }
    var raf = 0, lastDet = 0, frameNo = 0, fpsN = 0, fpsT = 0;

    /* 内部历史 */
    var headBase = null, headBuf = [];
    var relHist = { l: [], r: [] }, rawHistL = [], rawHistR = [];
    var fireHist = [], lastGoodWrist = null, glitchUntil = 0, lastFireAt = 0, noFlickUntil = 0, prevAimWrist = null, prevAimName = null;
    var tipBuf = [], aimS = { x: .5, y: .5 }, aimInit = false;
    var gateSince = 0, gateLost = 0, gateHand = -1;
    var TR = [], trLast = 0, drawn = '', drawnAt = 0;
    var dash = { lastT: 0, lastRel: 0, dvel: 0, slideCool: 0 };

    function emit(ev) { for (var i = 0; i < sub.length; i++) { try { sub[i](S, ev || ''); } catch (e) { } } }

    /* ---- 摄像头 ---- */
    function openCam() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        return Promise.reject(new Error('no getUserMedia'));
      }
      return navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: cfg.camera.width }, height: { ideal: cfg.camera.height } }, audio: false
      }).catch(function (e) {
        if(e.name==='NotAllowedError'||e.name==='SecurityError')throw e;
        return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      });
    }

    function start() {
      if (S.on) return Promise.resolve(S);
      if(pending)return pending;
      const ticket=++session;
      function check(){if(ticket!==session)throw new Error('Camera stopped')}
      S.err = '';
      emit('starting');
      pending=openCam().then(function (stream) {
        if(ticket!==session){stream.getTracks().forEach(t=>t.stop());check()}
        S.stream = stream;
        video.srcObject = stream;
        return video.play();
      }).then(function () {
        check();emit('camera');
        return loadModels(cfg, function (st) { emit(st); });
      }).then(function (models) {
        check();pending=null;frameNo=0;fpsT=performance.now();fpsN=0;stalled=false;
        S.models = models;
        S.on = true; S.ready = true;
        emit('ready');
        lastDet = 0; raf = requestAnimationFrame(tick);
        return S;
      }).catch(function (e) {
        S.on = false; S.ready = false;
        if(ticket!==session)throw e;
        pending=null;disconnect();reset();
        S.err = String((e && e.message) || e);
        emit('error');
        throw e;
      });
      return pending;
    }

    function stop() {
      ++session;pending=null;
      S.on = false; S.ready = false;
      if (raf) cancelAnimationFrame(raf), raf = 0;
      disconnect();
      reset();
      emit('stopped');
    }

    function tick() {
      if (!S.on) return;
      var now = performance.now();
      if (clock.ready(now,cfg.camera.intervalMs)) {
        if(now-lastDet>230&&lastDet)reset();
        stalled=false;
        lastDet = now; frameNo++;
        var pl = null, hs = null;
        try {
          var pr = S.models.pose.detectForVideo(video, Math.round(now));
          pl = (pr && pr.landmarks && pr.landmarks[0]) || null;
        } catch (e) { }
        if (frameNo===1 || frameNo % Math.max(1, cfg.camera.handEvery) === 0) {
          try {
            var hr = S.models.hand.detectForVideo(video, Math.round(now) + 1);
            hs = (hr && hr.landmarks) || [];
          } catch (e) { }
        }
        step(XZInput.valid(pl,25)?pl:null,hs===null?null:orderHands(hs),now);
        fpsN++;
        if (now - fpsT > 1000) { S.fps = fpsN; fpsN = 0; fpsT = now; }
      }else if(!stalled&&clock.stale(now)){
        stalled=true;reset();S.fps=0;emit('stale');
      }
      if(S.on)raf = requestAnimationFrame(tick);
    }

    /* ---- 一帧的全部信号 ---- */
    function step(pose, hands, now) {
      const elapsed=S.t?Math.max(0,now-S.t):0;
      S.t = now;
      S.gestures.jump=S.gestures.slide=false;
      S.pose = pose;
      if (hands) S.hands = hands;

      /* 手 —— 统一先算成读数 */
      var hs = [], i, c;
      for (i = 0; i < S.hands.length; i++) {
        c = classifyHand(S.hands[i]);
        if (c) { c.idx = i; hs.push(c); }
      }
      S.handsOut = hs;

      /* 头 / 手臂 */
      const visible=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&(p.visibility==null||p.visibility>=.5);
      var poseOk = !!(pose && pose.length >= 25 && visible(pose[11]) && visible(pose[12]));
      if(!poseOk||!visible(pose[0])){S.head.ok=false;S.head.turn=S.head.yaw=0}
      if(!poseOk||!visible(pose[15])||!visible(pose[16])){
        relHist.l.length=relHist.r.length=rawHistL.length=rawHistR.length=0;
        S.arms.ampRawL=S.arms.ampRawR=S.arms.relL=S.arms.relR=0;
        dash.lastT=dash.dvel=0;
      }
      S.present = poseOk;
      var swid = 0;
      if (poseOk) {
        var nose = pose[0], lsh = pose[11], rsh = pose[12], wl = pose[15], wr = pose[16];
        swid = d2(lsh, rsh);
        if (swid > .05 && visible(nose)) {
          var mid = (lsh.x + rsh.x) / 2;
          var noseOff = (nose.x - mid) / swid;
          S.head.ok = true;
          if (headBase === null) {
            headBuf.push(noseOff);
            if (headBuf.length >= cfg.head.samples) {
              headBuf.sort(function (a, b) { return a - b; });
              headBase = headBuf[Math.floor(headBuf.length / 2)];
              headBuf = [];
            }
            S.head.yaw = 0; S.head.turn = 0;
          } else {
            var dv = noseOff - headBase;
            S.head.yaw = dv;
            S.head.turn = clamp((Math.abs(dv) < cfg.head.dead ? 0 : (dv - Math.sign(dv) * cfg.head.dead)) / cfg.head.span, -1, 1);
          }
        } else { S.head.ok = false; S.head.turn = 0; }

        if (swid > .02 && visible(wl) && visible(wr)) {
          var shY = (lsh.y + rsh.y) / 2;
          var relL = (shY - wl.y) / swid, relR = (shY - wr.y) / swid;
          S.arms.relL = relL; S.arms.relR = relR;
          pushRel(relHist.l, relL, now); pushRel(relHist.r, relR, now);
          S.arms.ampNorm = Math.max(histAmp(relHist.l), histAmp(relHist.r));
          S.arms.walkLevel = clamp((S.arms.ampNorm - cfg.arms.ampThreshNorm) / cfg.arms.ampSpanNorm, 0, 1);
          pushRaw(rawHistL, wl ? wl.y : null, now); pushRaw(rawHistR, wr ? wr.y : null, now);
          S.arms.ampRawL = histAmp(rawHistL); S.arms.ampRawR = histAmp(rawHistR);
          S.arms.walk = (S.arms.ampRawL > cfg.arms.ampThreshRaw || S.arms.ampRawR > cfg.arms.ampThreshRaw)
            || S.arms.ampNorm > cfg.arms.ampThreshNorm;

          /* 跳 / 滑铲（跑酷类用） */
          if (S.arms.relL > cfg.dash.jumpRel && S.arms.relR > cfg.dash.jumpRel) {
            if (S.gestures.jumpArmed) { S.gestures.jumpArmed = false; S.gestures.jump = true; emit('jump'); }
          } else if (S.arms.relL < cfg.dash.jumpResetRel && S.arms.relR < cfg.dash.jumpResetRel) {
            S.gestures.jumpArmed = true;
          }
          var rel = (S.arms.relL + S.arms.relR) / 2;
          if (dash.lastT && now - dash.lastT > 8) dash.dvel = (rel - dash.lastRel) / ((now - dash.lastT) / 1000);
          dash.lastRel = rel; dash.lastT = now;
          dash.slideCool = Math.max(0, dash.slideCool - elapsed);
          if (dash.dvel < cfg.dash.slideVel && rel < cfg.dash.slideRel && dash.slideCool <= 0) {
            dash.slideCool = cfg.dash.slideCoolMs;
            S.gestures.slide = true; emit('slide');
          }
        } else {
          S.arms.relL = S.arms.relR = 0; S.arms.ampNorm = 0; S.arms.walk = false; S.arms.walkLevel = 0;
        }
      } else {
        S.arms.walk = false; S.arms.ampNorm = 0; S.arms.walkLevel = 0;
      }

      /* ---- 施法闸门：一只手掌心朝镜头按住 ---- */
      // A pose-only frame must not extend a hold, count as a flick or add ink.
      if(hands===null){emit('');return}
      var gateIdx = -1, gateScore = 0;
      for (i = 0; i < hs.length; i++) {
        c = hs[i];
        if (c.name !== 'palm') continue;
        if (c.size < cfg.gate.minSize) continue;
        if (!(c.facing > cfg.gate.palmFacingMin || c.palmWide > cfg.gate.palmWideMin)) continue;
        var sc = c.facing * 1.4 + Math.min(1, c.palmWide / 1.1) + c.size * 3;
        if (sc > gateScore) { gateScore = sc; gateIdx = c.idx; }
      }
      if (gateIdx >= 0) {
        if (!S.gate.on && !gateSince) gateSince = now;
        if (!S.gate.on && now - gateSince >= cfg.gate.holdMs) {
          S.gate.on = true; emit('gateon');
        }
        gateHand = gateIdx; gateLost = 0;
        S.gate.handIdx = gateIdx;
        S.gate.since = gateSince;
        S.gate.arming = !S.gate.on;            /* 手掌已经摆好、还在攒按住时间 */
      } else if (S.gate.on) {
        if (!gateLost) gateLost = now;
        if (now - gateLost > cfg.gate.graceMs) {
          S.gate.on = false; gateSince = 0; gateHand = -1; gateLost = 0;
          S.gate.handIdx = -1; S.gate.since = 0; S.gate.arming = false;
          emit('gateoff');
        }
      } else { gateSince = 0; gateLost = 0; gateHand = -1; S.gate.handIdx = -1; S.gate.arming = false; }

      /* ---- 瞄准 + 开火（手腕不动、手往上转） ---- */
      /* 两只手都在画面里时，瞄准手要在帧与帧之间保持同一只：
         优先手枪手，其次离上一帧那只手腕最近的，避免在两只手之间来回跳。 */
      var aimHand = null, bestScore = 1e9;
      for (i = 0; i < hs.length; i++) {
        c = hs[i];
        var near = prevAimWrist ? Math.hypot(c.wrist.x - prevAimWrist.x, c.wrist.y - prevAimWrist.y) : 0;
        var score = (c.gun.ok ? 0 : 1) * 10 + near;
        if (score < bestScore) { bestScore = score; aimHand = c; }
      }
      if (aimHand) {
        var mix = cfg.aim.tipWristMix;
        var tx = aimHand.tip.x * (1 - mix) + aimHand.wrist.x * mix;
        var ty = aimHand.tip.y * (1 - mix) + aimHand.wrist.y * mix;
        tipBuf.push({ x: tx, y: ty });
        while (tipBuf.length > Math.max(1, cfg.aim.medFrames | 0)) tipBuf.shift();
        var mx = med(tipBuf.map(function (p) { return p.x; })), my = med(tipBuf.map(function (p) { return p.y; }));
        if (!aimInit) { aimS.x = mx; aimS.y = my; aimInit = true; }
        var ddx = mx - aimS.x, ddy = my - aimS.y, dd = Math.hypot(ddx, ddy);
        if (dd > cfg.aim.dead) {
          var k = Math.min(1, cfg.aim.k + dd * cfg.aim.kGain);
          aimS.x += ddx * k; aimS.y += ddy * k;
        }
        S.aim.x = aimS.x; S.aim.y = aimS.y;
        S.aimRaw = { x: mx, y: my };

        /* 开火判定用没平滑的原始轴 */
        var wrist = aimHand.wrist, m5 = aimHand.mcp, t8 = aimHand.tip;
        /* 换了一只手（手腕突然跳到别处）= 不是同一个动作，历史全清，
           否则「从一只手切到另一只手」那一下会被当成抬枪/扣扳机。
           注意不能拿手势名当依据：真的扣扳机时手势本身就会从 point 变成 fist。 */
        if (prevAimWrist &&
          Math.hypot(wrist.x - prevAimWrist.x, wrist.y - prevAimWrist.y) > cfg.fire.breakJump) {
          fireHist.length = 0; lastGoodWrist = null;
          glitchUntil = Math.max(glitchUntil, now + cfg.fire.glitchLockMs * .6);
        }
        prevAimWrist = { x: wrist.x, y: wrist.y };
        if (lastGoodWrist) {
          var jump = Math.hypot(wrist.x - lastGoodWrist.x, wrist.y - lastGoodWrist.y);
          if (jump > cfg.fire.glitchJump) { glitchUntil = now + cfg.fire.glitchLockMs; lastGoodWrist = null; }
        }
        if (lastGoodWrist === null) lastGoodWrist = { x: wrist.x, y: wrist.y };
        else { lastGoodWrist.x = wrist.x; lastGoodWrist.y = wrist.y; }

        var ax2 = m5.x - wrist.x, ay2 = m5.y - wrist.y;
        var an = Math.hypot(ax2, ay2);
        var angNow = Math.atan2(-ay2, ax2);
        /* 断开闸：两只手换来换去、或识别跳点，都会让轴一下跳到别处。
           这种「一帧几十度」的突变不是手在转，先把历史清掉，别拿它当抬枪。 */
        var prevRec = fireHist[fireHist.length - 1];
        if (prevRec) {
          var jumpAng = Math.abs(angDiff(angNow, prevRec.ang)) / (Math.PI / 180);
          var jumpW = Math.hypot(wrist.x - prevRec.wx, wrist.y - prevRec.wy);
          if (jumpAng > cfg.fire.breakDeg || jumpW > cfg.fire.glitchJump) {
            fireHist.length = 0;
            glitchUntil = Math.max(glitchUntil, now + cfg.fire.glitchLockMs * .6);
            prevRec = null;
          }
        }
        fireHist.push({
          t: now, x: t8.x, y: t8.y, wx: wrist.x, wy: wrist.y,
          q: aimHand.q, ax: ax2, ay: ay2, an: an,
          ang: angNow,
          u: an > 1e-6 ? -ay2 / an : 0                     /* 这条轴「朝上的程度」 */
        });
        while (fireHist.length && now - fireHist[0].t > 460) fireHist.shift();

        /* 手掌按住的这段时间是「施法模式」：另一只手在画符，不判开火。
           不然画符时手指的伸缩会被当成扣扳机。 */
        if (S.gate.on) { fireHist.length = 0; lastGoodWrist = null; }

        if (!S.gate.on && now >= glitchUntil && now - lastFireAt > cfg.fire.coolMs) {
          var why = flickUp(now);
          if (!why) why = triggerPull(now);
          if (why) {
            lastFireAt = now;
            S.fire.count++; S.fire.reason = why; S.fire.at = now;
            if (why === 'pull') noFlickUntil = now + 700;   /* 伸直回位那一下不算抬枪 */
            emit('fire');
          }
        }
      } else {
        tipBuf.length = 0; fireHist.length = 0; lastGoodWrist = null; prevAimWrist = null; prevAimName = null; aimInit = false;
      }

      /* ---- 画符（需要闸门按住） ---- */
      var drawHand = null;
      if (!cfg.scribble.gateOnly || S.gate.on) {
        for (i = 0; i < hs.length; i++) {
          c = hs[i];
          if (c.idx === gateHand) continue;
          if (c.name === 'point' || c.name === 'peace') {
            if (!drawHand || c.size > drawHand.size) drawHand = c;
          }
        }
      }
      if (drawHand && (!cfg.scribble.gateOnly || S.gate.on)) {
        var bx = drawHand.tip.x * (1 - cfg.aim.tipWristMix) + drawHand.wrist.x * cfg.aim.tipWristMix;
        var by = drawHand.tip.y * (1 - cfg.aim.tipWristMix) + drawHand.wrist.y * cfg.aim.tipWristMix;
        trPush(bx, by, now);
      }
      if (TR.length && (now - trLast > cfg.scribble.idleMs || !S.gate.on)) trFinalize(now);
      S.scribble.trail = TR;
      S.scribble.active = TR.length > 1 && (now - trLast < 500);

      emit('');
    }

    /* 抬枪：手腕位置不动，手绕手腕往上转（看手腕→食指根这条轴的转角） */
    function flickUp(now) {
      if (now < noFlickUntil) return '';
      if (fireHist.length < 4) return '';
      var n = fireHist.length, last = fireHist[n - 1];
      if (!(last.an > .03)) return '';
      var deg = Math.PI / 180;
      function find(winMs, minDeg) {
        for (var i = n - 1; i >= 0; i--) {
          var b = fireHist[i];
          if (now - b.t > winMs) break;
          if (!(b.an > .03)) continue;
          var d = angDiff(last.ang, b.ang) / deg;
          if (Math.abs(d) >= minDeg) return { b: b, d: d };
        }
        return null;
      }
      var hit = find(cfg.fire.winMs, cfg.fire.flickDeg), rate = cfg.fire.flickRate;
      if (!hit) { hit = find(cfg.fire.winMsBig, cfg.fire.flickDegBig); rate = cfg.fire.flickRateBig; }
      if (!hit) return '';
      var from = hit.b;
      var dtf = Math.max(.05, (last.t - from.t) / 1000);
      if (Math.abs(hit.d) / dtf < rate) return '';
      var uF = from.u, uL = last.u;                 /* 朝上的程度必须真的变大 */
      var need = uF > .93 ? 0 : .02;
      if (uL - uF < need) return '';
      /* 转之前手要稳（排除识别跳点） */
      var pre = [];
      for (var j = 0; j < n; j++) { var age = from.t - fireHist[j].t; if (age >= 0 && age <= 320 && fireHist[j].an > .03) pre.push(fireHist[j].ang); }
      if (pre.length >= 4) {
        var lo = 9, hi = -9;
        for (j = 0; j < pre.length; j++) { if (pre[j] < lo) lo = pre[j]; if (pre[j] > hi) hi = pre[j]; }
        if (hi - lo > 35 * deg) return '';
      }
      return 'flick';
    }
    /* 扣扳机：食指 190ms 内一下子弯下去 */
    function triggerPull(now) {
      if (fireHist.length < 3) return '';
      var last = fireHist[fireHist.length - 1], old = null;
      for (var i = fireHist.length - 1; i >= 0; i--) {
        if (now - fireHist[i].t >= cfg.fire.trigWinMs) { old = fireHist[i]; break; }
      }
      if (!old || old === last) return '';
      if (last.y - old.y < -.008) return '';
      if (old.q > cfg.fire.trigQOld && last.q < old.q * cfg.fire.trigQRatio && (old.q - last.q) > cfg.fire.trigDQ) return 'pull';
      return '';
    }
    function angDiff(a, b) { var d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }
    function med(a) { var s = a.slice().sort(function (p, q) { return p - q; }); return s[s.length >> 1]; }

    /* ---- 画符轨迹 ---- */
    function trPush(x, y, now) {
      var last = TR[TR.length - 1];
      if (last && now - last.t > cfg.scribble.gapMs) TR.length = 0;
      if (TR.length && now - TR[0].t > cfg.scribble.maxMs) TR.length = 0;
      if (last && TR.length && Math.hypot(x - last.x, y - last.y) < cfg.scribble.minStep) return;
      TR.push({ x: x, y: y, t: now });
      if (TR.length > 240) TR.shift();
      trLast = now;
    }
    function trFinalize(now) {
      if (!TR.length) return;
      var pts = TR, at = pts[0].t;
      TR = [];
      if (pts.length < cfg.scribble.minPoints || now - at < cfg.scribble.minDur) return;
      var P = pts.map(function (p) { return { x: p.x, y: p.y }; });
      if (trPath(P) < cfg.scribble.minLen) return;
      var name = classifyShape(P);
      S.scribble.lastLen = trPath(P);
      if (!name) return;
      S.scribble.sigil = name; S.scribble.at = now; S.scribble.sigilCount++;
      drawn = name; drawnAt = now;
      emit('sigil');
    }

    /* ---- 历史窗口 ---- */
    function pushRel(arr, v, now) {
      arr.push({ v: v, t: now });
      while (arr.length && now - arr[0].t > 900) arr.shift();
    }
    function histAmp(arr) {
      if (arr.length < 5) return 0;
      var mn = 9e9, mx = -9e9;
      for (var i = 0; i < arr.length; i++) { if (arr[i].v < mn) mn = arr[i].v; if (arr[i].v > mx) mx = arr[i].v; }
      return mx - mn;
    }
    function pushRaw(arr, v, now) {
      if (v == null || !isFinite(v)) return;
      arr.push({ v: v, t: now });
      while (arr.length > 22) arr.shift();
      while (arr.length && now - arr[0].t > 700) arr.shift();
    }

    /* ---- 对外 ---- */
    function reset() {
      previousHands=[];S.pose=null;S.hands=[];S.handsOut=[];S.present=false;
      S.arms.walk=false;S.arms.walkLevel=S.arms.ampNorm=S.arms.ampRawL=S.arms.ampRawR=S.arms.relL=S.arms.relR=0;
      S.gate.since=0;S.aimRaw=null;S.t=0;
      headBase = null; headBuf = []; relHist.l.length = 0; relHist.r.length = 0;
      rawHistL.length = 0; rawHistR.length = 0; fireHist.length = 0;
      lastGoodWrist = null; glitchUntil = 0; lastFireAt = 0; noFlickUntil = 0; prevAimWrist = null;
      tipBuf.length = 0; aimInit = false; TR = []; trLast = 0;
      S.gate.on = false; S.gate.handIdx = -1; S.gate.arming = false; gateSince = 0; gateLost = 0; gateHand = -1;
      S.scribble.sigil = ''; S.scribble.trail = []; S.scribble.active = false;
      S.gestures.jump = false; S.gestures.slide = false; S.gestures.jumpArmed = true;
      S.head.yaw = 0; S.head.turn = 0; S.head.ok = false;
      dash.lastT = 0; dash.lastRel = 0; dash.dvel = 0; dash.slideCool = 0;
    }

    window.addEventListener('pagehide',()=>{if(S.on||pending)stop()});
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden&&S.on){reset();clock.clear();stalled=true;emit('stale')}
    });
    return {
      version: VERSION,
      video: video,
      cfg: cfg,
      state: S,
      start: start, stop: stop, reset: reset,
      feed: function (pose, hands, now) { step(pose, hands == null ? S.hands : hands, now == null ? performance.now() : now); return S; },
      onFrame: function (fn) { sub.push(fn); return function () { var i = sub.indexOf(fn); if (i >= 0) sub.splice(i, 1); }; },
      calibrateHead: function () { headBase = null; headBuf = []; },
      clearTrail: function () { TR = []; S.scribble.trail = []; S.scribble.active = false; },
      /* 消费掉一次跳跃/滑铲（不然会一直挂着） */
      take: function (name) {
        if (name === 'jump' && S.gestures.jump) { S.gestures.jump = false; return true; }
        if (name === 'slide' && S.gestures.slide) { S.gestures.slide = false; return true; }
        if (name === 'sigil') { var s = S.scribble.sigil; return s; }
        return false;
      },
      setConfig: function (patch) { merge(cfg, patch || {}); }
    };
  }

  /* ---------------- 坐标换算小工具 ---------------- */
  /* 摄像头画面「铺满＋镜像」映射到 W×H 的画布，指尖才能对上画面里的自己 */
  function fitCover(p, vw, vh, W, H) {
    var scale = Math.max(W / (vw || 4), H / (vh || 3));
    var dw = (vw || 4) * scale, dh = (vh || 3) * scale;
    var sx = W - ((W - dw) / 2 + p.x * dw);
    var sy = (H - dh) / 2 + p.y * dh;
    return { x: clamp01(sx / W), y: clamp01(sy / H) };
  }
  /* 三点校准拟合成 ax*cx+bx / ay*cy+by */
  function fitCal(pts) {
    var n = pts.length;
    function fit(k1, k2) {
      var sx = 0, sy = 0, sxx = 0, sxy = 0, p, a, b;
      for (var i = 0; i < n; i++) { p = pts[i]; a = p[k1]; b = p[k2]; sx += a; sy += b; sxx += a * a; sxy += a * b; }
      var den = n * sxx - sx * sx;
      if (Math.abs(den) < 1e-9) return { a: 1, b: 0 };
      a = (n * sxy - sx * sy) / den; b = (sy - a * sx) / n;
      if (!isFinite(a) || !isFinite(b) || Math.abs(a) < .12 || Math.abs(a) > 9) return { a: 1, b: 0 };
      return { a: a, b: b };
    }
    var X = fit('cx', 'tx'), Y = fit('cy', 'ty');
    return { ax: X.a, bx: X.b, ay: Y.a, by: Y.b };
  }
  function applyCal(cal, p) {
    if (!cal) return { x: clamp01(p.x), y: clamp01(p.y) };
    return { x: clamp01(cal.ax * p.x + cal.bx), y: clamp01(cal.ay * p.y + cal.by) };
  }

  global.MotionCore = {
    VERSION: VERSION,
    create: create,
    defaults: function () { return clone(DEFAULTS); },
    ranges: RANGES,
    saved: loadSaved,
    save: function (patch) {
      var cur = loadSaved();
      merge(cur, patch);
      try { localStorage.setItem(CFG_KEY, JSON.stringify(cur)); } catch (e) { }
      return cur;
    },
    clearSaved: function () { try { localStorage.removeItem(CFG_KEY); } catch (e) { } },
    getPath: getPath, setPath: setPath,
    classifyHand: classifyHand, classifyShape: classifyShape,
    palmFacing: palmFacing, palmWide: palmWide, gunShape: function (lm) { var c = classifyHand(lm); return c ? c.gun : null; },
    SIG: SIG, fitCover: fitCover, fitCal: fitCal, applyCal: applyCal, clamp01: clamp01
  };
})(window);
