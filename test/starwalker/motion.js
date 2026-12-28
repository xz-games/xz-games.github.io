/* ==========================================================================
   星野行者 · 体感控制 motion.js
   —— 用摄像头驱动《星野行者》，不改游戏本体逻辑，只借它的全局变量：
        yaw / pitch / sticky / keys / mode / school / cast() / selectSchool()
   进入方式：starwalker/?motion=1
   做什么：
     · 两臂前后交替摆动  → 往前走（sticky.z = -1）
     · 头往左/右扭       → 转视角（yaw += …）
     · 手比不同手势      → 换对应的魔法并施法（cast()）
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
      hint: '两臂前后交替摆 = 往前走　·　头往左右扭 = 转身　·　手势决定放哪个魔法',
      legend: [['fist', '握拳', '烬火'], ['palm', '张开掌', '霜羽'], ['peace', '剪刀', '奔雷'], ['point', '食指', '森息']],
      walking: '在走', still: '站住', turnL: '左转', turnR: '右转', center: '正前',
      err: '摄像头打不开：', need: '第一次要下载身体/手部模型（约 10MB）',
      startHint: '对着镜头抬手，比个手势试试', nosupport: '这个浏览器不支持摄像头'
    },
    en: {
      title: 'MOTION CONTROL', on: 'Start camera', off: 'Stop motion', cal: 'Recenter',
      loading: 'Loading model…', wait: 'Allow the camera to begin',
      hint: 'Swing both arms alternately = walk　·　turn your head = turn　·　hand gesture picks the spell',
      legend: [['fist', 'fist', 'Ember'], ['palm', 'open palm', 'Frost'], ['peace', 'V sign', 'Thunder'], ['point', 'index', 'Verdant']],
      walking: 'walking', still: 'standing', turnL: 'left', turnR: 'right', center: 'centre',
      err: 'Camera failed: ', need: 'First run downloads body/hand models (~10 MB)',
      startHint: 'Raise your hand to the camera and throw a gesture', nosupport: 'This browser has no camera support'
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
    + '#mvp .mv-rows{padding:8px 10px 4px;font-size:12.5px}'
    + '#mvp .mv-rows>div{white-space:nowrap}'
    + '#mvp .mv-rows b{color:#fff;font-weight:400}'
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
    + '<div class="mv-rows"><div><span id="mvTurn"></span></div><div><span id="mvWalk"></span></div></div>'
    + '<div class="mv-leg" id="mvLeg"></div>'
    + '<div class="mv-hint" id="mvHint"></div>'
    + '<div class="mv-err" id="mvErr"></div>'
    + '<div class="mv-btns"><button id="mvCal"></button><button id="mvOff"></button></div>';
  document.documentElement.appendChild(root);

  var $ = function (id) { return document.getElementById(id); };
  var vid = $('mvVid'), cv = $('mvCv'), c2d = cv.getContext('2d');
  $('mvTitle').textContent = t.title;
  $('mvHint').textContent = t.hint;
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
  var gName = null, gHold = 0;            // 手势稳定计时
  var castTick = 0;
  var lastWalkAt = 0;
  var dbg = { yaw: 0, nose: 0, arm: 0, gest: '', fps: 0 };

  function setBadge(txt, ok) {
    var b = $('mvBadge'); b.textContent = txt;
    b.className = 'mv-badge' + (ok ? ' ok' : '');
  }
  function setErr(txt) {
    var e = $('mvErr');
    if (!txt) { e.style.display = 'none'; return; }
    e.style.display = 'block'; e.textContent = txt;
  }

  /* ---------- 面板文本 ---------- */
  function renderRows(turnV, walkV) {
    $('mvTurn').innerHTML = '转向 <b>' + (turnV < -.12 ? t.turnL : turnV > .12 ? t.turnR : t.center) + '</b>';
    $('mvWalk').innerHTML = '脚步 <b>' + (walkV ? t.walking : t.still) + '</b>';
  }
  renderRows(0, 0);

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
  var FING = { index: [8, 6, 5], middle: [12, 10, 9], ring: [16, 14, 13], pinky: [20, 18, 17], thumb: [4, 3, 2] };
  function classifyHand(lm) {
    var w = lm[0], ext = {};
    for (var k in FING) {
      var f = FING[k], dt = d2(w, lm[f[0]]), dp = d2(w, lm[f[1]]), dm = d2(w, lm[f[2]]);
      ext[k] = dt > dp * 1.05 && dt > dm * 1.24;
    }
    var n = (ext.index ? 1 : 0) + (ext.middle ? 1 : 0) + (ext.ring ? 1 : 0) + (ext.pinky ? 1 : 0);
    var name = 'other';
    if (n === 0) name = 'fist';
    else if (n === 4) name = 'palm';
    else if (ext.index && ext.middle && !ext.ring && !ext.pinky) name = 'peace';
    else if (ext.index && !ext.middle && !ext.ring && !ext.pinky) name = 'point';
    return { name: name, n: n };
  }
  var G2SPELL = { fist: 0, palm: 1, peace: 2, point: 3 };

  /* ---------- 主循环 ---------- */
  var lastT = 0, tick = 0, fpsT = 0, fpsN = 0, fps = 0;
  function loop() {
    if (!running) return;
    var now = performance.now();
    /* 每帧都算，但模型只按 ~15fps 跑，游戏本体不掉帧 */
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

    /* --- 头：左右扭 → 转向 --- */
    var turn = 0;
    if (poseLand && poseLand.length >= 13) {
      var nose = poseLand[0], lsh = poseLand[11], rsh = poseLand[12];
      var swid = d2(lsh, rsh);
      if (swid > .05 && nose) {
        var mid = (lsh.x + rsh.x) / 2;
        var noseOff = (nose.x - mid) / swid;      // 正对镜头≈0，往左扭 → 负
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
      /* --- 手臂：两腕上下/左右来回摆 → 往前走 --- */
      var wl = poseLand[15], wr = poseLand[16];
      pushSwing(yHist.l, wl, swid);
      pushSwing(yHist.r, wr, swid);
      var ampL = swingAmp(yHist.l), ampR = swingAmp(yHist.r);
      var thr = .085 * (swid > .05 ? 1 : 1.4);
      var walking = (ampL > thr || ampR > thr);
      dbg.arm = Math.max(ampL, ampR);
      if (playing) {
        if (walking) { sticky.z = -1; lastWalkAt = now; }
        else if (now - lastWalkAt > 120) sticky.z = 0;
      }
      if (playing && turn) yaw += turn * 2.1 * (1 / 16);
      if (walking && playing) { /* 走过的路留点体感：手臂摆动幅度随速度 */ }
      renderRows(turn, walking);
      dbg.yaw = turn;
    } else {
      if (typeof mode !== 'undefined' && mode === 'play' && performance.now() - lastWalkAt > 300) sticky.z = 0;
    }

    /* --- 手：手势 → 换魔法 + 施法 --- */
    var best = null, bestScore = 0;
    for (var i = 0; i < hands.length; i++) {
      var lm = hands[i];
      if (!lm) continue;
      var r = classifyHand(lm);
      var area = Math.abs(lm[0].x - lm[9].x) + Math.abs(lm[0].y - lm[9].y);
      var score = (r.name === 'other' ? 0 : 1) * 100 + area + (lm[0].y < .78 ? 40 : 0);
      if (score > bestScore) { bestScore = score; best = r.name; }
    }
    dbg.gest = best || '';
    if (best && G2SPELL[best] != null) {
      if (best === gName) gHold += 1; else { gName = best; gHold = 0; }
      if (gHold >= 3) {                        // 约 0.18s 稳定才算
        if (playing) {
          if (school !== G2SPELL[best]) selectSchool(G2SPELL[best]);
          if (now - castTick > 210) { castTick = now; try { cast(); } catch (e) { } }
        }
        highlight(best);
      }
    } else {
      gName = null; gHold = 0; highlight(null);
    }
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
      /* 上半身关键点，镜像画 */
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
      c2d.strokeStyle = 'rgba(255,220,120,.9)'; c2d.lineWidth = 1.6;
      hands.forEach(function (lm) {
        [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
        [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]].forEach(function (e) {
          var a = lm[e[0]], b = lm[e[1]]; if (!a || !b) return;
          c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
        });
      });
    }
    if (gName) {
      var lab = { fist: '✊', palm: '✋', peace: '✌', point: '☝' }[gName] || '';
      c2d.font = '22px serif'; c2d.fillStyle = '#fff';
      c2d.fillText(lab, 8, h - 12);
    }
  }

  /* ---------- 按钮 ---------- */
  $('mvCal').onclick = function () { base = null; baseBuf = []; };
  $('mvOff').onclick = function () {
    running = false;
    try { if (stream) stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { }
    stream = null; vid.srcObject = null;
    if (typeof mode !== 'undefined' && mode === 'play') { try { sticky.z = 0; } catch (e) { } }
    root.style.display = 'none';
    if (typeof pause === 'function' && mode === 'play') { try { pause(); } catch (e) { } }
  };

  /* 点摄像头那一条就开 */
  var view = root.querySelector('.mv-view');
  view.style.cursor = 'pointer';
  view.onclick = function () { if (!running) openCam(); };
  setBadge(t.on);
  setErr(LANG === 'zh' ? t.need : t.need);

  /* 体感模式下不再抢鼠标锁（否则鼠标一动视角就乱） */
  var realm = document.getElementById('realm');
  if (realm) realm.requestPointerLock = function () { };

  window.__MOTION = {
    open: openCam, cal: function () { base = null; baseBuf = []; }, dbg: dbg,
    state: function () {
      return { run: running, base: base, gest: gName, yawTurn: dbg.yaw, arm: dbg.arm, fps: fps, hands: hands.length, pose: !!poseLand };
    },
    setLandmarks: function (p, h) { poseLand = p; hands = h || []; },   // 测试用：塞入合成骨架
    test: function (p, h) {                                             // 测试用：塞骨架并跑一次判定
      poseLand = p; hands = h || [];
      drive(performance.now());
      return { yaw: yaw, stickyZ: sticky.z, turn: dbg.yaw, arm: dbg.arm, gest: dbg.gest, base: base };
    }
  };
})();
