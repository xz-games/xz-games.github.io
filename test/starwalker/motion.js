/* ==========================================================================
   星野行者 · 体感控制 motion.js  v5
   —— 用摄像头驱动《星野行者》，不改游戏本体逻辑，只借它的全局变量：
        yaw / pitch / sticky / keys / mode / school / cast() / selectSchool()
   进入方式：starwalker/?motion=1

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
  if (!/[?&]motion/.test(location.search)) return;
  if (window.__MOTION) return;

  var LANG = 'zh';
  try { var ls = localStorage.getItem('xzLang2'); if (ls === 'zh' || ls === 'en') LANG = ls; } catch (e) { }

  var T = {
    zh: {
      title: '体感控制', on: '开启摄像头', off: '关闭体感', cal: '重新对准',
      loading: '加载模型…', wait: '允许摄像头后就能用',
      hint: '一只手张开手掌对着镜头 <b>按住</b>（这就是施法键），另一只手用食指在空中画符：圈=烬火、三角=霜羽、闪电=奔雷、小树=森息。松手就回到跑动。',
      legend: [['circle', '画圈', '烬火'], ['triangle', '三角', '霜羽'], ['bolt', '闪电', '奔雷'], ['tree', '小树', '森息']],
      walking: '在走', still: '站住', turnL: '左转', turnR: '右转', center: '正前',
      gateOn: '按住中 · 画符', gateOff: '松手',
      sigil: '符', noSigil: '—', castOk: '放出去了',
      err: '摄像头打不开：', need: '第一次要下载身体/手部模型（约 10MB）',
      startHint: '张开手掌对着镜头按住，另一只手画个圈试试', nosupport: '这个浏览器不支持摄像头'
    },
    en: {
      title: 'MOTION CONTROL', on: 'Start camera', off: 'Stop motion', cal: 'Recenter',
      loading: 'Loading model…', wait: 'Allow the camera to begin',
      hint: 'Hold one <b>open palm</b> toward the camera (that is the cast key), then draw with the index finger of the other hand: circle=Ember, triangle=Frost, bolt=Thunder, tree=Verdant. Release to run again.',
      legend: [['circle', 'circle', 'Ember'], ['triangle', 'triangle', 'Frost'], ['bolt', 'bolt', 'Thunder'], ['tree', 'tree', 'Verdant']],
      walking: 'walking', still: 'standing', turnL: 'left', turnR: 'right', center: 'centre',
      gateOn: 'held · drawing', gateOff: 'released',
      sigil: 'sigil', noSigil: '—', castOk: 'cast',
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
    + '#mvp .mv-view video{transform:scaleX(-1);opacity:.62}'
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
    + '#mvp .mv-hint{padding:0 10px 8px;font-size:10.5px;line-height:1.6;color:#8ea6c4}'
    + '#mvp .mv-btns{display:flex;gap:6px;padding:0 10px 10px}'
    + '#mvp button{flex:1;font-family:inherit;font-size:12px;line-height:1.2;padding:7px 4px;border-radius:6px;cursor:pointer;'
    + 'color:#dcebff;background:rgba(120,170,255,.16);border:1px solid rgba(150,200,255,.4)}'
    + '#mvp button:hover{background:rgba(120,170,255,.28)}'
    + '#mvp button:disabled{opacity:.45;cursor:default}'
    + '#mvp .mv-err{display:none;padding:0 10px 9px;font-size:11px;line-height:1.55;color:#ffb0a8}'
    + '#mvp.min .mv-rows,#mvp.min .mv-leg,#mvp.min .mv-hint{display:none}'
    + '#mvp .mv-hd .mv-x{cursor:pointer;color:#8ea6c4;font-size:13px;letter-spacing:0}';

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
    + '<div class="mv-btns"><button id="mvCal"></button><button id="mvOff"></button></div>';
  document.documentElement.appendChild(root);

  var $ = function (id) { return document.getElementById(id); };
  var vid = $('mvVid'), cv = $('mvCv'), c2d = cv.getContext('2d');
  $('mvTitle').textContent = t.title;
  $('mvHint').innerHTML = t.hint;
  $('mvCal').textContent = t.cal;
  $('mvCal').disabled = true;
  $('mvOff').textContent = t.off;
  $('mvBadge').textContent = t.on;
  var leg = $('mvLeg');
  t.legend.forEach(function (row) {
    var s = document.createElement('span'); s.dataset.g = row[0];
    s.textContent = row[1] + ' · ' + row[2];
    leg.appendChild(s);
  });
  $('mvMin').onclick = function () { root.classList.toggle('min'); };

  /* ---------- 状态 ---------- */
  var pose = null, hand = null, stream = null, running = false;
  var poseLand = null, hands = [];        // 最近一次识别结果
  var base = null, baseBuf = [];          // 头部基准（正对镜头）
  var castTick = 0, lastWalkAt = 0;
  var dbg = { yaw: 0, nose: 0, arm: 0, gate: false, sigil: '', fps: 0, hands: 0 };

  /* 施法闸门：一只手掌心朝镜头按住 */
  var gateOn = false, gateSince = 0, gateLostAt = 0, gateHandIdx = -1;
  var GATE_HOLD = 260;      // 连续按住多久算「按住」（ms）
  var GATE_GRACE = 180;     // 丢一两帧不算松手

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
    $('mvTurn').innerHTML = '转向 <b>' + (turnV < -.12 ? t.turnL : turnV > .12 ? t.turnR : t.center) + '</b>';
    $('mvWalk').innerHTML = '脚步 <b>' + (walkV ? t.walking : t.still) + '</b>';
    $('mvGate').innerHTML = '施法 <b class="' + (gOn ? 'on' : '') + '">' + (gOn ? t.gateOn : t.gateOff) + '</b>';
    $('mvSig').innerHTML = t.sigil + ' <b>' + (sname || t.noSigil) + '</b>';
  }

  /* ---------- 摄像头 ---------- */
  function openCam() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setErr(t.nosupport); return Promise.reject(new Error('no gum'));
    }
    setBadge(t.loading);
    return navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
    }).catch(function () {
      return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }).then(function (s) {
      stream = s;
      vid.srcObject = s;
      return vid.play();
    }).then(function () {
      setBadge(t.loading);
      return loadModels();
    }).then(function () {
      running = true; $('mvCal').disabled = false;
      setErr('');
      setBadge(LANG === 'zh' ? '识别中' : 'tracking', true);
      loop();
    }).catch(function (e) {
      running = false;
      setBadge(LANG === 'zh' ? '摄像头关' : 'camera off');
      setErr(t.err + String((e && e.message) || e));
    });
  }

  function loadModels() {
    return import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs')
      .then(function (vision) {
        return vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        ).then(function (fileset) {
          var common = { delegate: 'GPU' };
          return Promise.all([
            vision.PoseLandmarker.createFromOptions(fileset, {
              baseOptions: Object.assign({ modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task' }, common),
              runningMode: 'VIDEO', numPoses: 1,
              minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5
            }),
            vision.HandLandmarker.createFromOptions(fileset, {
              baseOptions: Object.assign({ modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task' }, common),
              runningMode: 'VIDEO', numHands: 2,
              minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5
            })
          ]);
        });
      }).then(function (arr) { pose = arr[0]; hand = arr[1]; });
  }

  /* ---------- 几何小工具 ---------- */
  function d2(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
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
  var MIN_LEN = .40, MIN_DUR = 240, TR_IDLE = 300, TR_GAP = 520;

  function trPush(p, now) {
    if (now < TR_LOCK) return;
    var last = TR[TR.length - 1];
    if (last && now - last.t > TR_GAP) TR.length = 0;
    if (TR.length && now - TR[0].t > 2400) TR.length = 0;
    if (last && TR.length && Math.hypot(p.x - last.x, p.y - last.y) < .008) return;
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
  function polyArea(V) {
    var a = 0;
    for (var i = 0; i < V.length; i++) {
      var p = V[i], q = V[(i + 1) % V.length];
      a += p.x * q.y - q.x * p.y;
    }
    return a / 2;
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
  function classifyShape(P, L) {
    var s = resample(P, 40), n = s.length, i;
    var closeD = Math.hypot(s[0].x - s[n - 1].x, s[0].y - s[n - 1].y) / L;
    var V2 = simplify(P, L);
    if (V2.length > 2 && Math.hypot(V2[0].x - V2[V2.length - 1].x, V2[0].y - V2[V2.length - 1].y) < L * .07) V2.pop();

    if (closeD < .45 && V2.length >= 3) {
      var A = Math.abs(polyArea(s)) / (L * L);
      var ang = turnAngles(s), mt = 0;
      for (i = 0; i < ang.length; i++) if (Math.abs(ang[i]) > mt) mt = Math.abs(ang[i]);
      if (A > .015) {
        if (mt > 1.15 || A < .055) return 'triangle';
        return 'circle';
      }
    }
    var va = turnAngles(V2), turns = 0;
    for (i = 0; i < va.length; i++) if (Math.abs(va[i]) > .55) turns++;
    if (V2.length >= 4 && turns >= 2) return isTree(P, L) ? 'tree' : 'bolt';
    if (V2.length === 3 && closeD > .50) return 'bolt';
    return null;
  }

  function trFinal(now) {
    if (!TR.length) return;
    var pts = TR, at = pts[0].t;
    TR = [];
    if (pts.length < 8 || now - at < MIN_DUR) return;
    var P = pts.map(function (p) { return { x: p.x, y: p.y }; });
    var L = trPath(P);
    if (L < MIN_LEN) return;
    var name = classifyShape(P, L);
    dbg.sigil = name || '';
    if (!name) return;
    drawn = name; drawnAt = now;
    var playing = (typeof mode !== 'undefined' && mode === 'play');
    if (playing) {
      try { if (school !== SIG[name]) selectSchool(SIG[name]); } catch (e) { }
      try { cast(); } catch (e) { }
      castTick = now;
      setBadge(t.castOk + ' · ' + name, 'cast');
      setTimeout(function () { if (running) setBadge(LANG === 'zh' ? '识别中' : 'tracking', true); }, 900);
    }
  }

  /* ---------- 主循环 ---------- */
  var lastT = 0, tick = 0, fpsT = 0, fpsN = 0, fps = 0;
  function loop() {
    if (!running) return;
    var now = performance.now();
    if (now - lastT > 62 && vid.readyState >= 2) {
      lastT = now;
      tick++;
      var ts = Math.round(now);
      try {
        var pr = pose.detectForVideo(vid, ts);
        poseLand = (pr && pr.landmarks && pr.landmarks[0]) || null;
      } catch (e) { }
      try {
        if (tick % 2 === 0) {
          var hr = hand.detectForVideo(vid, ts + 1);
          hands = (hr && hr.landmarks) || [];
        }
      } catch (e) { }
      drive(now);
      draw();
      fpsN++; if (now - fpsT > 1000) { fps = fpsN; fpsN = 0; fpsT = now; }
    }
    requestAnimationFrame(loop);
  }

  /* ---------- 把识别结果变成操作 ---------- */
  var yHist = { l: [], r: [] };

  function drive(now) {
    var playing = (typeof mode !== 'undefined' && mode === 'play');
    var turn = 0, walking = false;

    /* --- 头：左右扭 → 转向 --- */
    if (poseLand && poseLand.length >= 13) {
      var nose = poseLand[0], lsh = poseLand[11], rsh = poseLand[12];
      var swid = d2(lsh, rsh);
      if (swid > .05 && nose) {
        var mid = (lsh.x + rsh.x) / 2;
        var noseOff = (nose.x - mid) / swid;
        dbg.nose = noseOff;
        if (base === null) {
          baseBuf.push(noseOff);
          if (baseBuf.length >= 12) {
            baseBuf.sort(function (a, b) { return a - b; });
            base = baseBuf[Math.floor(baseBuf.length / 2)];
            baseBuf = [];
          }
        } else {
          var dv = noseOff - base;
          turn = clamp((Math.abs(dv) < .08 ? 0 : (dv - Math.sign(dv) * .08)) / .20, -1, 1);
        }
      }
      var wl = poseLand[15], wr = poseLand[16];
      pushSwing(yHist.l, wl, swid);
      pushSwing(yHist.r, wr, swid);
      var ampL = swingAmp(yHist.l), ampR = swingAmp(yHist.r);
      var thr = .085 * (swid > .05 ? 1 : 1.4);
      walking = (ampL > thr || ampR > thr);
      dbg.arm = Math.max(ampL, ampR);
    }

    /* --- 手：一只手掌「按住」当施法键，另一只手画符 --- */
    var hInfo = [], i, lm, c;
    for (i = 0; i < hands.length; i++) {
      lm = hands[i];
      if (!lm || !lm[9]) { hInfo.push(null); continue; }
      c = classifyHand(lm);
      c.i = i;
      hInfo.push(c);
    }
    dbg.hands = hands.length;

    /* 选「按住」的那只手：张开手掌 + 掌心朝镜头 + 够大 */
    var gateIdx = -1, gateBest = 0;
    for (i = 0; i < hInfo.length; i++) {
      c = hInfo[i]; if (!c) continue;
      if (c.name !== 'palm') continue;
      if (c.size < .045) continue;                       // 太小＝离得远，不算
      var sky = hInfo.length > 1 ? 1 : .8;
      var score = c.facing * 1.4 + Math.min(1, c.palmWide / 1.1) + c.size * 3 * sky;
      if (c.facing > .30 || c.palmWide > .78) {
        if (score > gateBest) { gateBest = score; gateIdx = c.i; }
      }
    }
    /* 按下需要稳住一会儿，松开有一点点宽容 */
    if (gateIdx >= 0) {
      if (!gateOn) { if (!gateSince) gateSince = now; }
      if (!gateOn && now - gateSince >= GATE_HOLD) { gateOn = true; }
      gateHandIdx = gateIdx; gateLostAt = 0;
    } else {
      if (gateOn) {
        if (!gateLostAt) gateLostAt = now;
        if (now - gateLostAt > GATE_GRACE) { gateOn = false; gateSince = 0; gateHandIdx = -1; gateLostAt = 0; }
      } else { gateSince = 0; gateLostAt = 0; gateHandIdx = -1; }
    }
    dbg.gate = gateOn;

    /* 画符的那只手：必须是另一只手的食指（point） */
    var drawLm = null, drawBest = 0;
    if (gateOn) {
      for (i = 0; i < hInfo.length; i++) {
        c = hInfo[i]; if (!c) continue;
        if (c.i === gateHandIdx) continue;
        if (c.name !== 'point' && c.name !== 'peace') continue;
        if (c.size > drawBest) { drawBest = c.size; drawLm = hands[i]; }
      }
    }
    if (gateOn && drawLm) {
      var tip = drawLm[8], hw = drawLm[0];
      trPush({ x: tip.x * .78 + hw.x * .22, y: tip.y * .78 + hw.y * .22 }, now);
    }
    if (TR.length && (now - trLastAdd > TR_IDLE || !gateOn)) trFinal(now);

    /* 按住手掌的时候站着施法，不跟着甩胳膊走 */
    if (playing) {
      if (!gateOn && walking) { sticky.z = -1; lastWalkAt = now; }
      else if (now - lastWalkAt > 120) sticky.z = 0;
      if (turn) yaw += turn * 2.1 * (1 / 16);
    } else if (typeof mode !== 'undefined' && mode === 'play') {
      if (performance.now() - lastWalkAt > 300) sticky.z = 0;
    }

    renderRows(turn, walking && !gateOn, gateOn, (drawn && now - drawnAt < 2600) ? t.legend[SIG[drawn]][1] : '');
    highlight((drawn && now - drawnAt < 2600) ? drawn : (gateOn ? null : null));
    if (running) {
      if (now - castTick > 900) setBadge(gateOn ? t.gateOn : (LANG === 'zh' ? '识别中' : 'tracking'), gateOn ? 'cast' : true);
    }
    dbg.yaw = turn;
  }

  function pushSwing(arr, wrist, swid) {
    if (!wrist || (wrist.visibility != null && wrist.visibility < .4)) { arr.push(null); }
    else arr.push({ y: wrist.y, x: wrist.x });
    while (arr.length > 22) arr.shift();
  }
  function swingAmp(arr) {
    var ys = [], i, v;
    for (i = 0; i < arr.length; i++) { v = arr[i]; if (v) ys.push(v.y); }
    if (ys.length < 6) return 0;
    var mn = 1e9, mx = -1e9;
    for (i = 0; i < ys.length; i++) { if (ys[i] < mn) mn = ys[i]; if (ys[i] > mx) mx = ys[i]; }
    return mx - mn;
  }

  function highlight(name) {
    var kids = leg.children;
    for (var i = 0; i < kids.length; i++) kids[i].className = (kids[i].dataset.g === name) ? 'on' : '';
  }

  /* ---------- 画面 ---------- */
  function draw() {
    var w = cv.width = cv.clientWidth || 232, h = cv.height = Math.round((cv.clientWidth || 232) * .75);
    c2d.clearRect(0, 0, w, h);
    if (poseLand) {
      var EDGE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
      c2d.strokeStyle = 'rgba(140,220,255,.85)'; c2d.lineWidth = 2;
      EDGE.forEach(function (e) {
        var a = poseLand[e[0]], b = poseLand[e[1]]; if (!a || !b) return;
        c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
      });
      c2d.fillStyle = '#9be8ff';
      [0, 11, 12, 13, 14, 15, 16].forEach(function (i) {
        var p = poseLand[i]; if (!p) return;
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
          var a = lm[e[0]], b = lm[e[1]]; if (!a || !b) return;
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

  /* ---------- 按钮 ---------- */
  $('mvCal').onclick = function () { base = null; baseBuf = []; };
  $('mvOff').onclick = function () {
    running = false;
    try { if (stream) stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { }
    stream = null; vid.srcObject = null;
    gateOn = false; gateSince = 0; TR = [];
    if (typeof mode !== 'undefined' && mode === 'play') { try { sticky.z = 0; } catch (e) { } }
    root.style.display = 'none';
    if (typeof pause === 'function' && mode === 'play') { try { pause(); } catch (e) { } }
  };

  /* 点摄像头那一条就开 */
  var view = root.querySelector('.mv-view');
  view.style.cursor = 'pointer';
  view.onclick = function () { if (!running) openCam(); };
  setBadge(t.on);
  setErr(t.need);
  renderRows(0, 0, false, '');

  window.__MOTION = {
    open: openCam, cal: function () { base = null; baseBuf = []; }, dbg: dbg,
    state: function () {
      return {
        run: running, base: base, gate: gateOn, gateIdx: gateHandIdx, sigil: dbg.sigil,
        drawn: drawn, trLen: TR.length, yawTurn: dbg.yaw, arm: dbg.arm, hands: hands.length, pose: !!poseLand, fps: fps
      };
    },
    setLandmarks: function (p, h) { poseLand = p; hands = h || []; },
    test: function (p, h) {
      poseLand = p; hands = h || [];
      drive(performance.now());
      return { gate: gateOn, sigil: dbg.sigil, trLen: TR.length, drawn: drawn, yaw: dbg.yaw, arm: dbg.arm };
    },
    /* 测试用：直接喂一指轨迹，看分类结果 */
    classify: function (pts) {
      var P = pts.map(function (p) { return { x: p[0], y: p[1] }; });
      var L = trPath(P);
      return { len: L, shape: classifyShape(P, L) };
    },
    reset: function () { gateOn = false; gateSince = 0; gateLostAt = 0; gateHandIdx = -1; TR = []; drawn = ''; }
  };
})();
