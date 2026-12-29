/* ==========================================================================
   疾走 · DASH —— 2D 跑酷，用摄像头读上半身动作来玩
     两手来回上下摆  → 往前跑（摆得越快跑得越快）
     两手平摊抬到肩以上 → 跳
     两手手心朝下往下压 → 滑铲
   键盘兜底：空格/↑ 跳　↓/S 滑铲　→/D 加速　R 重来
   ========================================================================== */
(function () {
  'use strict';

  /* ---------------- 文案 ---------------- */
  var LANG = 'en';
  try { var ls = localStorage.getItem('xzLang2'); if (ls === 'zh' || ls === 'en') LANG = ls; } catch (e) { }

  var TXT = {
    zh: {
      kicker: '摄像头体感 · 2D 跑酷',
      title: '疾走', sub: 'DASH RUN · 用身体跑',
      ctl: '两手来回上下摆 → <b>往前跑</b>，摆得越快跑得越快<br>两手平摊抬到肩膀以上 → <b>跳</b><br>两手手心朝下往下压 → <b>滑铲</b>',
      btnCam: '开摄像头，用身体玩 ▸',
      btnKey: '先用键盘试试',
      note: '摄像头画面只在你自己的设备上算，不上传。第一次要下身体/手部模型（约 10MB）。',
      loading: '正在打开摄像头、下载模型…',
      camFail: '摄像头没打开：',
      camNote: '先在右下角小窗里对着镜头站好，两只手都露出来最好。',
      countdown: '准备',
      scoreLine: '这一局跑了 <b>%m%</b> 米　最好 <b>%b%</b> 米',
      again: '再来一局',
      over: '摔了一跤',
      bestTag: '最好成绩',
      pTitle: '体感输入',
      run: '跑', jump: '跳', slide: '滑',
      jumpOn: '抬手中', jumpOff: '待抬',
      slideOn: '下压中', slideOff: '待压',
      camOn: '正在读你的动作',
      camNo: '没看到人：站远一点、上半身入镜',
      keyHint: '空格跳　↓ 滑铲　→ 加速　R 重来',
      tJump: '跳', tSlide: '滑铲',
      menuHint: '按空格或点一下开始'
    },
    en: {
      kicker: 'CAMERA MOTION · 2D RUNNER',
      title: 'DASH', sub: 'run with your body',
      ctl: 'Swing both hands up and down → <b>run</b>, faster swing = faster run<br>Raise both hands flat above your shoulders → <b>jump</b><br>Palms down, push both hands down → <b>slide</b>',
      btnCam: 'Start camera, play with your body ▸',
      btnKey: 'Try it with the keyboard',
      note: 'The camera video never leaves your device. First run downloads the body/hand models (~10 MB).',
      loading: 'Opening the camera and loading models…',
      camFail: 'Camera failed: ',
      camNote: 'Stand in front of the camera in the corner panel, both hands visible.',
      countdown: 'Ready',
      scoreLine: 'You ran <b>%m%</b> m　best <b>%b%</b> m',
      again: 'Run again',
      over: 'You wiped out',
      bestTag: 'best',
      pTitle: 'MOTION',
      run: 'RUN', jump: 'JUMP', slide: 'SLIDE',
      jumpOn: 'arms up', jumpOff: 'ready',
      slideOn: 'pushing', slideOff: 'ready',
      camOn: 'reading your body',
      camNo: 'nobody in frame — step back so your upper body shows',
      keyHint: 'space jump　↓ slide　→ boost　R restart',
      tJump: 'JUMP', tSlide: 'SLIDE',
      menuHint: 'press space or tap to start'
    }
  };
  var T = TXT[LANG] || TXT.en;

  var $ = function (id) { return document.getElementById(id); };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };

  /* ---------------- 画布 ---------------- */
  var VW = 960, VH = 540, GROUND = 430, PX = 210;
  var cv = $('cv'), ctx = cv.getContext('2d');
  var DPR = 1, SC = 1, OX = 0, OY = 0, WINW = 0, WINH = 0;

  function resize() {
    WINW = window.innerWidth; WINH = window.innerHeight;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(WINW * DPR);
    cv.height = Math.round(WINH * DPR);
    SC = Math.min(WINW / VW, WINH / VH);
    OX = (WINW - VW * SC) / 2;
    OY = (WINH - VH * SC) / 2;
  }
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
  resize();

  /* ---------------- 游戏状态 ---------------- */
  var GRAV = 2300, JUMPV = 790;
  var W_STAND = 34, H_STAND = 86, H_SLIDE = 44;
  var BEAM_BOTTOM = GROUND - 70, CRATE_H = 52;

  var G = {
    mode: 'menu',        // menu | loading | count | play | over
    t: 0, dist: 0, speed: 0, hearts: 3, inv: 0, shake: 0, flash: 0,
    countdown: 0, spawn: 700, obs: [], parts: [], msg: '',
    p: { y: 0, vy: 0, air: false, slide: 0, phase: 0 },
    best: 0
  };
  try { G.best = parseFloat(localStorage.getItem('dashBest') || '0') || 0; } catch (e) { }

  function reset() {
    G.t = 0; G.dist = 0; G.speed = 240; G.hearts = 3; G.inv = 0; G.shake = 0; G.flash = 0;
    G.spawn = 780; G.obs = []; G.parts = []; G.msg = '';
    G.p = { y: 0, vy: 0, air: false, slide: 0, phase: 0 };
  }

  /* ---------------- 输入：键盘 / 触屏 ---------------- */
  var keys = {};

  function doJump() {
    if (G.mode !== 'play') return;
    var p = G.p;
    if (p.air) return;
    p.air = true; p.vy = JUMPV; p.slide = 0;
    burst(PX, GROUND, 8, '#f6c98a');
  }
  function doSlide() {
    if (G.mode !== 'play') return;
    var p = G.p;
    if (p.air) return;
    p.slide = 0.66;
    burst(PX + 10, GROUND, 6, '#cfd6e6');
  }
  function doBoost(on) { kbBoost = !!on; }
  var kbBoost = false;

  window.addEventListener('keydown', function (e) {
    var k = e.key;
    if (k === ' ' || k === 'Spacebar' || k === 'ArrowUp' || k === 'w' || k === 'W') {
      e.preventDefault();
      if (G.mode === 'menu') startWith(false);
      else if (G.mode === 'over') restart();
      else doJump();
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
      e.preventDefault(); doSlide();
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      doBoost(true);
    } else if (k === 'r' || k === 'R') {
      restart();
    }
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key;
    if (k === 'ArrowRight' || k === 'd' || k === 'D') doBoost(false);
  });

  var touch = $('touch');
  var IS_TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
  if (IS_TOUCH) {
    touch.className = '';
    $('tJump').textContent = T.tJump;
    $('tSlide').textContent = T.tSlide;
    $('tJump').addEventListener('touchstart', function (e) { e.preventDefault(); if (G.mode === 'menu') startWith(false); else doJump(); }, { passive: false });
    $('tSlide').addEventListener('touchstart', function (e) { e.preventDefault(); doSlide(); }, { passive: false });
  }
  cv.addEventListener('pointerdown', function () {
    if (G.mode === 'menu') startWith(false);
    else if (G.mode === 'over') restart();
  });

  /* ---------------- 体感输入 ---------------- */
  var M = {
    on: false, ready: false, err: '', pose: null, hands: [],
    run: 0, amp: 0, relL: 0, relR: 0, dvel: 0, rel: 0, lastRel: 0, lastT: 0,
    jumpArmed: true, slideCool: 0, fps: 0, seen: 0, histL: [], histR: []
  };

  var vid = $('vid'), pc = $('pc'), pctx = pc.getContext('2d');
  var panel = $('panel');
  $('pTitle').textContent = T.pTitle;
  $('labRun').textContent = T.run;
  $('labJump').textContent = T.jump;
  $('labSlide').textContent = T.slide;
  $('pMin').onclick = function () { panel.classList.toggle('min'); };
  panel.style.display = 'none';

  function openCam(onOk) {
    M.err = '';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      M.err = 'no getUserMedia';
      if (onOk) onOk(false); return;
    }
    navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
    }).catch(function () {
      return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }).then(function (s) {
      M.stream = s;
      vid.srcObject = s;
      return vid.play();
    }).then(function () {
      panel.style.display = 'block';
      return loadModels();
    }).then(function () {
      M.on = true; M.ready = true;
      if (onOk) onOk(true);
    }).catch(function (e) {
      M.on = false; M.err = String((e && e.message) || e);
      if (onOk) onOk(false);
    });
  }

  function loadModels() {
    return import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs')
      .then(function (vision) {
        return vision.FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
        ).then(function (fs) {
          var common = { delegate: 'GPU' };
          return Promise.all([
            vision.PoseLandmarker.createFromOptions(fs, {
              baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task', delegate: 'GPU' },
              runningMode: 'VIDEO', numPoses: 1,
              minPoseDetectionConfidence: .5, minPosePresenceConfidence: .5, minTrackingConfidence: .5
            }),
            vision.HandLandmarker.createFromOptions(fs, {
              baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' },
              runningMode: 'VIDEO', numHands: 2,
              minHandDetectionConfidence: .5, minHandPresenceConfidence: .5, minTrackingConfidence: .5
            })
          ]);
        });
      }).then(function (arr) { M.poseModel = arr[0]; M.handModel = arr[1]; });
  }

  var lastDetect = 0, tick = 0;
  function detect(now) {
    if (!M.ready || now - lastDetect < 62 || vid.readyState < 2) return;
    lastDetect = now; tick++;
    var ts = Math.round(now);
    try {
      var pr = M.poseModel.detectForVideo(vid, ts);
      M.pose = (pr && pr.landmarks && pr.landmarks[0]) || null;
    } catch (e) { }
    try {
      if (tick % 2 === 0) {
        var hr = M.handModel.detectForVideo(vid, ts + 1);
        M.hands = (hr && hr.landmarks) || [];
      }
    } catch (e) { }
    motionDrive(now);
  }

  function pushHist(arr, v, now) {
    arr.push({ v: v, t: now });
    while (arr.length && now - arr[0].t > 900) arr.shift();
  }
  function histAmp(arr) {
    if (arr.length < 5) return 0;
    var mn = 9e9, mx = -9e9;
    for (var i = 0; i < arr.length; i++) { if (arr[i].v < mn) mn = arr[i].v; if (arr[i].v > mx) mx = arr[i].v; }
    return mx - mn;
  }

  function motionDrive(now) {
    var pl = M.pose;
    if (!pl || pl.length < 25) {
      M.run *= 0.86; M.rel = 0; M.amp = 0; return;
    }
    M.seen = now;
    var lsh = pl[11], rsh = pl[12], wl = pl[15], wr = pl[16];
    var swid = Math.hypot(lsh.x - rsh.x, lsh.y - rsh.y);
    if (!(swid > 0.02)) { M.run *= 0.86; return; }
    var shY = (lsh.y + rsh.y) / 2;
    M.relL = (shY - wl.y) / swid;      // 手比肩高多少（以肩宽为单位，正数=在手肩以上）
    M.relR = (shY - wr.y) / swid;

    pushHist(M.histL, M.relL, now);
    pushHist(M.histR, M.relR, now);
    M.amp = Math.max(histAmp(M.histL), histAmp(M.histR));
    var want = clamp((M.amp - 0.30) / 0.60, 0, 1);
    M.run += (want - M.run) * 0.35;

    /* 跳：两手都抬到肩膀以上，抬起来只触发一次，落回肩下再重置 */
    if (M.relL > 0.55 && M.relR > 0.55) {
      if (M.jumpArmed) { M.jumpArmed = false; doJump(); }
    } else if (M.relL < 0.25 && M.relR < 0.25) {
      M.jumpArmed = true;
    }

    /* 滑铲：两手都在肩下、并且一起往下压得快 */
    var rel = (M.relL + M.relR) / 2;
    if (M.lastT && now - M.lastT > 8) {
      M.dvel = (rel - M.lastRel) / ((now - M.lastT) / 1000);
    }
    M.lastRel = rel; M.lastT = now;
    M.rel = rel;
    M.slideCool = Math.max(0, M.slideCool - 16);
    if (M.dvel < -1.5 && rel < 0.30 && M.slideCool <= 0) {
      M.slideCool = 420;
      doSlide();
    }
  }

  /* ---------------- 粒子 ---------------- */
  function burst(x, y, n, col) {
    for (var i = 0; i < n; i++) {
      G.parts.push({
        x: x + rnd(-10, 10), y: y - rnd(0, 8),
        vx: rnd(-90, 90), vy: rnd(-260, -40), life: rnd(.25, .55), age: 0, col: col
      });
    }
  }

  /* ---------------- 更新 ---------------- */
  function hit() {
    G.hearts--; G.inv = 1.4; G.shake = 14; G.flash = 1;
    G.speed *= 0.45;
    burst(PX, GROUND - 40, 17, '#ff8f6b');
    if (G.hearts <= 0) gameOver();
  }

  function gameOver() {
    G.mode = 'over';
    if (G.dist > G.best) {
      G.best = Math.floor(G.dist);
      try { localStorage.setItem('dashBest', String(G.best)); } catch (e) { }
    }
    showOver();
  }

  function spawnObstacle() {
    var r = Math.random(), o;
    if (r < 0.45) { o = { type: 'crate', x: VW + 90, w: 48 }; }
    else if (r < 0.80) { o = { type: 'beam', x: VW + 90, w: 78 }; }
    else { o = { type: 'pit', x: VW + 90, w: 112 }; }
    G.obs.push(o);
    G.spawn = G.speed * rnd(0.95, 1.6);
  }

  function update(dt) {
    if (G.mode === 'count') {
      G.countdown -= dt;
      if (G.countdown <= 0) { G.mode = 'play'; }
      return;
    }
    if (G.mode !== 'play') {
      /* 结束画面：粒子继续飘一下 */
      for (var i = G.parts.length - 1; i >= 0; i--) {
        var q = G.parts[i]; q.age += dt;
        q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 900 * dt;
        if (q.age > q.life) G.parts.splice(i, 1);
      }
      G.shake *= 0.9;
      return;
    }

    var p = G.p;
    G.t += dt;
    G.inv = Math.max(0, G.inv - dt);
    G.flash = Math.max(0, G.flash - dt * 2.5);
    G.shake *= 0.88;

    /* 速度：摆臂越起劲越快，另外随距离缓慢加难 */
    var camBoost = M.on ? M.run * 300 : 0;
    var target = 240 + camBoost + (kbBoost ? 110 : 0) + Math.min(140, G.dist * 0.05);
    G.speed += (target - G.speed) * Math.min(1, dt * 3.2);
    G.dist += G.speed * dt * 0.062;

    /* 跑姿相位 */
    p.phase += dt * (5.2 + G.speed / 130);

    /* 竖直物理 */
    if (p.air) {
      p.vy -= GRAV * dt;
      p.y += p.vy * dt;
      if (p.y <= 0) {
        p.y = 0; p.vy = 0; p.air = false;
        burst(PX, GROUND, 7, '#cfd6e6');
      }
    }
    if (p.slide > 0) p.slide = Math.max(0, p.slide - dt);
    if (p.slide > 0) G.dist += G.speed * dt * 0.02;

    /* 障碍 */
    G.spawn -= G.speed * dt;
    if (G.spawn <= 0) spawnObstacle();

    for (var k = G.obs.length - 1; k >= 0; k--) {
      var o = G.obs[k];
      o.x -= G.speed * dt;
      if (o.x + o.w < -80) { G.obs.splice(k, 1); continue; }
      if (G.inv > 0) continue;
      var overlapX = (PX + W_STAND / 2 > o.x) && (PX - W_STAND / 2 < o.x + o.w);
      if (!overlapX) continue;
      if (o.type === 'pit') {
        if (p.y <= 2) hit();
      } else if (o.type === 'crate') {
        if (p.y < CRATE_H) hit();
      } else {
        var hh = (p.slide > 0 && !p.air) ? H_SLIDE : H_STAND;
        var top = GROUND - p.y - hh;
        if (top < BEAM_BOTTOM) hit();
      }
    }

    /* 粒子 */
    for (var j = G.parts.length - 1; j >= 0; j--) {
      var c = G.parts[j]; c.age += dt;
      c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 900 * dt;
      if (c.age > c.life) G.parts.splice(j, 1);
    }

    /* 滑铲拖尘 */
    if (p.slide > 0 && Math.random() < 0.35) burst(PX - 16, GROUND - 6, 1, '#7a6a8a');
  }

  /* ---------------- 背景 ---------------- */
  function ridge(off, baseY, amp, seed, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(-20, VH);
    for (var x = -20; x <= VW + 20; x += 10) {
      var u = (x + off) * 0.0038;
      var y = baseY - (Math.sin(u + seed) * 0.55 + Math.sin(u * 2.3 + seed * 1.7) * 0.3 + Math.sin(u * 4.4 + seed * 2.9) * 0.15) * amp;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(VW + 20, VH); ctx.closePath(); ctx.fill();
  }

  function drawSky() {
    var g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#1a1330');
    g.addColorStop(0.34, '#45203f');
    g.addColorStop(0.62, '#9c4438');
    g.addColorStop(0.82, '#d97a44');
    g.addColorStop(1, '#efab63');
    ctx.fillStyle = g; ctx.fillRect(-40, -40, VW + 80, VH + 80);

    /* 落日 */
    var sx = 690, sy = 330;
    var rg = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
    rg.addColorStop(0, 'rgba(255,226,170,.85)');
    rg.addColorStop(0.28, 'rgba(250,190,120,.35)');
    rg.addColorStop(1, 'rgba(250,190,120,0)');
    ctx.fillStyle = rg; ctx.fillRect(sx - 200, sy - 200, 400, 400);
    ctx.fillStyle = '#ffd9a0';
    ctx.beginPath(); ctx.arc(sx, sy, 62, 0, 6.3); ctx.fill();

    /* 云带 */
    ctx.save();
    ctx.globalAlpha = 0.16; ctx.fillStyle = '#ffe6c4';
    for (var i = 0; i < 4; i++) {
      var cy = 120 + i * 46, w = 240 + i * 90, off = (G.dist * (6 + i * 3)) % (VW + 400);
      ctx.fillRect(VW - off - w * 0.3, cy, w, 5);
    }
    ctx.restore();
  }

  function drawWorld() {
    drawSky();
    ridge(G.dist * 3.2, 352, 66, 1.2, '#3b2344');
    ridge(G.dist * 6.5, 388, 52, 3.4, '#2a1732');
    ridge(G.dist * 11, 412, 34, 5.6, '#1a0f22');

    /* 地面 */
    ctx.fillStyle = '#140d1c';
    ctx.fillRect(-40, GROUND, VW + 80, VH - GROUND + 40);
    ctx.fillStyle = '#c0432f';
    ctx.fillRect(-40, GROUND - 3, VW + 80, 3);

    /* 地面速度线 */
    var step = 120, off = (G.dist * 11) % step;
    ctx.fillStyle = 'rgba(200,170,220,.22)';
    for (var x = -off; x < VW + step; x += step) {
      ctx.fillRect(x, GROUND + 20, 46, 2);
      ctx.fillRect(x + 60, GROUND + 42, 22, 2);
    }
    /* 高速时的速度线 */
    if (G.speed > 430) {
      ctx.save();
      ctx.globalAlpha = Math.min(0.34, (G.speed - 430) / 700);
      ctx.strokeStyle = '#ffd9a0'; ctx.lineWidth = 2;
      for (var s = 0; s < 7; s++) {
        var yy = 90 + ((s * 61 + G.dist * 5) % 320);
        var xx = (VW - ((G.t * (900 + s * 130)) % (VW + 300)));
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 60 + s * 8, yy); ctx.stroke();
      }
      ctx.restore();
    }
  }

  /* ---------------- 障碍 ---------------- */
  function drawObstacles() {
    for (var i = 0; i < G.obs.length; i++) {
      var o = G.obs[i];
      if (o.type === 'crate') {
        var top = GROUND - CRATE_H;
        ctx.fillStyle = '#241a2e';
        ctx.fillRect(o.x, top, o.w, CRATE_H);
        ctx.fillStyle = '#3a2a48';
        ctx.fillRect(o.x, top, o.w, 6);
        ctx.fillStyle = '#b3372c';
        ctx.fillRect(o.x + 4, top + 16, o.w - 8, 8);
        ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(o.x + 6, top + 6); ctx.lineTo(o.x + o.w - 6, GROUND - 6); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(o.x + o.w - 6, top + 6); ctx.lineTo(o.x + 6, GROUND - 6); ctx.stroke();
      } else if (o.type === 'beam') {
        var bTop = BEAM_BOTTOM - 96;
        /* 吊索 */
        ctx.strokeStyle = 'rgba(190,160,215,.30)'; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(o.x + 12, 0); ctx.lineTo(o.x + 12, bTop); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(o.x + o.w - 12, 0); ctx.lineTo(o.x + o.w - 12, bTop); ctx.stroke();
        /* 横梁本体 */
        ctx.fillStyle = '#2b2038';
        ctx.fillRect(o.x, bTop, o.w, 96 - 16);
        ctx.fillStyle = 'rgba(255,255,255,.07)';
        ctx.fillRect(o.x, bTop, o.w, 5);
        /* 警示条 */
        ctx.save();
        ctx.beginPath(); ctx.rect(o.x, BEAM_BOTTOM - 18, o.w, 16); ctx.clip();
        ctx.fillStyle = '#d9a24a'; ctx.fillRect(o.x, BEAM_BOTTOM - 18, o.w, 16);
        ctx.fillStyle = '#22182c';
        for (var k = -16; k < o.w + 16; k += 20) ctx.fillRect(o.x + k, BEAM_BOTTOM - 18, 10, 16);
        ctx.restore();
        /* 底面高光，提示「这儿要低头」 */
        ctx.strokeStyle = 'rgba(255,206,140,.75)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(o.x, BEAM_BOTTOM); ctx.lineTo(o.x + o.w, BEAM_BOTTOM); ctx.stroke();
      } else {
        /* 坑 */
        ctx.fillStyle = '#07050b';
        ctx.fillRect(o.x, GROUND - 3, o.w, VH - GROUND + 40);
        ctx.fillStyle = '#c0432f';
        ctx.fillRect(o.x - 6, GROUND - 6, 8, 6);
        ctx.fillRect(o.x + o.w - 2, GROUND - 6, 8, 6);
        ctx.strokeStyle = 'rgba(255,140,90,.35)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(o.x, GROUND - 8); ctx.lineTo(o.x + o.w, GROUND - 8); ctx.stroke();
      }
    }
  }

  /* ---------------- 小人 ---------------- */
  function limb(x1, y1, x2, y2, w, col) {
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function drawRunner() {
    var p = G.p, y = GROUND - p.y;
    var sliding = p.slide > 0 && !p.air;

    /* 影子 */
    ctx.save();
    ctx.globalAlpha = 0.3 * (1 - Math.min(0.7, p.y / 200));
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(PX, GROUND + 5, Math.max(12, 24 - p.y * 0.05), 6, 0, 0, 6.3);
    ctx.fill();
    ctx.restore();

    var ink = '#140e1e', rim = '#f0a06a', red = '#c8432d', redDark = '#7e2517';

    ctx.save();
    ctx.translate(PX, y);
    ctx.scale(1.2, 1.2);
    if (G.inv > 0 && Math.floor(G.inv * 12) % 2 === 0) ctx.globalAlpha = 0.55;

    /* 两节肢体（带膝盖/肘），bow 为关节横向偏移 */
    function bent(x1, y1, x2, y2, bow, w, col) {
      var mx = (x1 + x2) / 2 + bow, my = (y1 + y2) / 2;
      limb(x1, y1, mx, my, w, col);
      limb(mx, my, x2, y2, w * 0.86, col);
    }

    var ph = p.phase, s = Math.sin(ph);
    var air = p.air;
    var bob = air ? 0 : Math.abs(s) * 3;
    var hipY = -44 - bob, shoY = -78 - bob, headY = -92 - bob;

    function body(pad, col) {
      if (sliding) {
        /* 滑铲：脚在前、人后仰、一只手撑地 */
        bent(2, -26, 26, -20, 10, 10 + pad, col);      // 前大腿
        bent(26, -20, 56, -12, 3, 9 + pad, col);       // 前小腿
        bent(-2, -26, 12, -34, 8, 10 + pad, col);      // 后腿（抬起）
        bent(12, -34, 32, -27, 2, 9 + pad, col);
        limb(0, -28, -16, -42, 15 + pad, col);         // 躯干后仰
        limb(-15, -40, -22, -14, 6.5 + pad, col);      // 撑地的手
        limb(-13, -38, 2, -30, 6.5 + pad, col);        // 前手收在胸前
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(-26, -47, 9.5 + pad * 0.6, 0, 6.3); ctx.fill();
        return;
      }
      /* 腿：一前一后，膝盖朝前 */
      var f1 = air ? [-18, -12] : [s * 26, -Math.max(0, s) * 20];
      var f2 = air ? [16, -20] : [-s * 26, -Math.max(0, -s) * 20];
      bent(0, hipY, f1[0], f1[1], 14, 9.5 + pad, col);
      bent(-1, hipY, f2[0], f2[1], 14, 9.5 + pad, col);
      /* 躯干（前倾） */
      limb(-1, hipY, 5, shoY, 15 + pad, col);
      /* 手臂：一前一后，肘朝后 */
      var h1 = air ? [-16, shoY - 14] : [4 + s * 22, shoY + 18 - s * 14];
      var h2 = air ? [20, shoY - 10] : [4 - s * 22, shoY + 18 + s * 14];
      bent(4, shoY + 2, h1[0], h1[1], -7, 7 + pad, col);
      bent(6, shoY + 2, h2[0], h2[1], -7, 7 + pad, col);
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(6, headY, 9.5 + pad * 0.55, 0, 6.3); ctx.fill();
    }

    /* 围巾：几段渐小的圆，随节奏甩动 */
    function scarf(col, pad) {
      ctx.fillStyle = col;
      var bx, by;
      if (sliding) { bx = -31; by = -52; }
      else { bx = -1; by = headY + 12; }
      for (var i = 0; i < 4; i++) {
        var w = 6.4 - i * 1.05 + pad * 0.35;
        var xx = bx - i * 6.5;
        var yy = by + Math.sin(ph * 2 + i * 0.8) * (0.8 + i * 0.5) - i * 2.2;
        ctx.beginPath(); ctx.arc(xx, yy, w, 0, 6.3); ctx.fill();
      }
    }

    body(1.9, rim);
    scarf(redDark, 1.9);
    body(0, ink);
    scarf(red, 0);

    if (sliding) {
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.fillRect(-30, -7, 88, 6);
    }
    ctx.restore();
  }

  /* ---------------- HUD ---------------- */
  function drawHUD() {
    ctx.save();
    /* 米数 */
    var dTxt = String(Math.floor(G.dist));
    ctx.font = '600 44px "Kaiti SC","KaiTi",serif';
    ctx.fillStyle = 'rgba(255,240,220,.94)';
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    var dw = ctx.measureText(dTxt).width;
    ctx.fillText(dTxt, 34, 58);
    ctx.font = '13px "Kaiti SC","KaiTi",serif';
    ctx.fillStyle = 'rgba(255,220,190,.6)';
    ctx.fillText(LANG === 'zh' ? '米' : 'm', 42 + dw, 86);

    /* 心（放在分数下面） */
    for (var i = 0; i < 3; i++) {
      var hx = 46 + i * 30, hy = 128;
      ctx.beginPath();
      ctx.globalAlpha = i < G.hearts ? 1 : 0.22;
      ctx.fillStyle = '#e0553c';
      ctx.moveTo(hx, hy + 6);
      ctx.bezierCurveTo(hx - 12, hy - 6, hx - 6, hy - 14, hx, hy - 7);
      ctx.bezierCurveTo(hx + 6, hy - 14, hx + 12, hy - 6, hx, hy + 6);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* 速度条 */
    var bw = 190, bx = 34, by = VH - 42;
    ctx.fillStyle = 'rgba(255,255,255,.14)';
    ctx.fillRect(bx, by, bw, 5);
    ctx.fillStyle = '#e0a35c';
    ctx.fillRect(bx, by, bw * clamp((G.speed - 200) / 500, 0, 1), 5);

    /* 动作标签 */
    var label = '';
    if (G.p.air) label = LANG === 'zh' ? '空中' : 'air';
    else if (G.p.slide > 0) label = LANG === 'zh' ? '滑铲' : 'slide';
    if (label) {
      ctx.font = '15px "Kaiti SC","KaiTi",serif';
      ctx.fillStyle = 'rgba(255,225,190,.85)';
      ctx.fillText(label, bx, by - 24);
    }
    ctx.restore();
  }

  /* ---------------- 主渲染 ---------------- */
  function render() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.fillStyle = '#0b0810';
    ctx.fillRect(0, 0, WINW, WINH);

    ctx.save();
    ctx.translate(OX + (Math.random() - 0.5) * G.shake, OY + (Math.random() - 0.5) * G.shake);
    ctx.scale(SC, SC);
    ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.clip();

    drawWorld();
    drawObstacles();

    /* 粒子（在人物后面） */
    for (var i = 0; i < G.parts.length; i++) {
      var q = G.parts[i], a = 1 - q.age / q.life;
      ctx.globalAlpha = Math.max(0, a);
      ctx.fillStyle = q.col;
      ctx.fillRect(q.x, q.y, 3, 3);
    }
    ctx.globalAlpha = 1;

    drawRunner();

    if (G.flash > 0) {
      ctx.fillStyle = 'rgba(255,90,70,' + (G.flash * 0.28) + ')';
      ctx.fillRect(0, 0, VW, VH);
    }

    drawHUD();

    if (G.mode === 'count') {
      var n = Math.ceil(G.countdown);
      ctx.save();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = '#ffe6c2';
      ctx.font = '600 150px "Kaiti SC","KaiTi",serif';
      ctx.fillText(n > 0 ? String(n) : 'GO', VW / 2, VH / 2 - 10);
      ctx.font = '18px "Kaiti SC","KaiTi",serif';
      ctx.fillStyle = 'rgba(255,230,200,.8)';
      ctx.fillText(T.countdown, VW / 2, VH / 2 + 90);
      ctx.restore();
    }
    ctx.restore();

    /* 摄像机面板小窗 */
    drawPanel();
  }

  function drawPanel() {
    if (panel.style.display === 'none') return;
    var w = pc.width = pc.clientWidth || 220;
    var h = pc.height = Math.round((pc.clientWidth || 220) * 0.75);
    pctx.clearRect(0, 0, w, h);
    var pl = M.pose;
    if (pl) {
      var EDGE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
      pctx.strokeStyle = 'rgba(150,225,255,.9)'; pctx.lineWidth = 2;
      EDGE.forEach(function (e) {
        var a = pl[e[0]], b = pl[e[1]]; if (!a || !b) return;
        pctx.beginPath(); pctx.moveTo((1 - a.x) * w, a.y * h); pctx.lineTo((1 - b.x) * w, b.y * h); pctx.stroke();
      });
      pctx.fillStyle = '#8fe6ff';
      [0, 11, 12, 13, 14, 15, 16].forEach(function (i) {
        var q = pl[i]; if (!q) return;
        pctx.beginPath(); pctx.arc((1 - q.x) * w, q.y * h, 3, 0, 6.3); pctx.fill();
      });
      /* 肩线（判断抬手用） */
      if (pl[11] && pl[12]) {
        pctx.strokeStyle = 'rgba(255,210,140,.6)'; pctx.lineWidth = 1.5;
        pctx.setLineDash([6, 5]);
        pctx.beginPath();
        pctx.moveTo((1 - pl[11].x) * w, pl[11].y * h);
        pctx.lineTo((1 - pl[12].x) * w, pl[12].y * h);
        pctx.stroke();
        pctx.setLineDash([]);
      }
    }
    for (var i = 0; i < M.hands.length; i++) {
      var lm = M.hands[i];
      pctx.strokeStyle = 'rgba(255,225,140,.9)'; pctx.lineWidth = 1.5;
      [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
      [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]].forEach(function (e) {
        var a = lm[e[0]], b = lm[e[1]]; if (!a || !b) return;
        pctx.beginPath(); pctx.moveTo((1 - a.x) * w, a.y * h); pctx.lineTo((1 - b.x) * w, b.y * h); pctx.stroke();
      });
    }

    /* 三条状态 */
    $('barRun').style.width = Math.round(M.run * 100) + '%';
    $('valRun').textContent = Math.round(M.run * 100) + '%';
    var jv = clamp(Math.min(M.relL, M.relR) / 0.55, 0, 1);
    $('barJump').style.width = Math.round(jv * 100) + '%';
    $('valJump').textContent = jv > 0.95 ? T.jumpOn : T.jumpOff;
    var sv = clamp(-M.dvel / 3.0, 0, 1);
    $('barSlide').style.width = Math.round(sv * 100) + '%';
    $('valSlide').textContent = sv > 0.5 ? T.slideOn : T.slideOff;

    var live = M.pose && (performance.now() - M.seen < 700);
    $('pNote').textContent = live ? T.camOn : T.camNo;
  }

  /* ---------------- 主循环 ---------------- */
  var last = 0;
  function loop(ts) {
    if (!last) last = ts;
    var dt = Math.min(0.05, (ts - last) / 1000);
    last = ts;
    detect(ts);
    update(dt);
    render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  /* ---------------- 界面切换 ---------------- */
  var ov = $('ov'), ovKicker = $('ovKicker'), ovTitle = $('ovTitle'), ovCtl = $('ovCtl'),
    ovNote = $('ovNote'), ovScore = $('ovScore'), btnMain = $('btnMain'), btnAlt = $('btnAlt');

  function showMenu() {
    G.mode = 'menu';
    ov.className = 'ov';
    ovKicker.textContent = T.kicker;
    ovTitle.innerHTML = T.title + '<small>' + T.sub + '</small>';
    ovCtl.innerHTML = T.ctl;
    ovScore.style.display = 'none';
    btnMain.textContent = T.btnCam;
    btnAlt.textContent = T.btnKey;
    btnAlt.style.display = '';
    ovNote.textContent = T.note;
  }

  function showOver() {
    ovKicker.textContent = T.over;
    ovTitle.innerHTML = T.title + '<small>' + T.bestTag + ' ' + Math.floor(G.best) + ' ' + (LANG === 'zh' ? '米' : 'm') + '</small>';
    ovCtl.innerHTML = '';
    ovScore.style.display = '';
    ovScore.innerHTML = T.scoreLine.replace('%m%', String(Math.floor(G.dist))).replace('%b%', String(Math.floor(G.best)));
    btnMain.textContent = T.again;
    btnAlt.textContent = T.btnKey;
    btnAlt.style.display = 'none';
    ovNote.textContent = M.on ? '' : T.note;
    ov.className = 'ov';
  }

  function startWith(cam) {
    ov.className = 'ov off';
    reset();
    if (cam) {
      G.mode = 'loading';
      btnMain.disabled = true;
      panel.style.display = 'block';
      openCam(function (ok) {
        btnMain.disabled = false;
        if (!ok) {
          G.mode = 'menu';
          showMenu();
          ovNote.textContent = T.camFail + M.err;
          return;
        }
        countdown();
      });
    } else {
      countdown();
    }
  }

  function countdown() {
    reset();
    G.mode = 'count';
    G.countdown = 3.2;
  }

  function restart() {
    ov.className = 'ov off';
    countdown();
  }

  btnMain.addEventListener('click', function () {
    if (G.mode === 'over') { restart(); return; }
    if (G.mode === 'menu') startWith(true);
  });
  btnAlt.addEventListener('click', function () {
    if (M.on || true) startWith(false);
  });

  /* 语言切换 */
  var langBtn = $('langBtn');
  function applyLangBtn() { langBtn.textContent = LANG === 'zh' ? 'EN' : '中文'; }
  applyLangBtn();
  langBtn.addEventListener('click', function () {
    LANG = LANG === 'zh' ? 'en' : 'zh';
    try { localStorage.setItem('xzLang2', LANG); } catch (e) { }
    T = TXT[LANG] || TXT.en;
    applyLangBtn();
    $('pTitle').textContent = T.pTitle;
    $('labRun').textContent = T.run;
    $('labJump').textContent = T.jump;
    $('labSlide').textContent = T.slide;
    $('tJump').textContent = T.tJump;
    $('tSlide').textContent = T.tSlide;
    if (G.mode === 'menu') showMenu();
    else if (G.mode === 'over') showOver();
  });

  /* ---------------- 调试口（自测用） ---------------- */
  window.__DASH = {
    G: G, M: M,
    state: function () {
      return {
        mode: G.mode, dist: +G.dist.toFixed(1), speed: Math.round(G.speed), hearts: G.hearts,
        y: +G.p.y.toFixed(1), air: G.p.air, slide: +G.p.slide.toFixed(2),
        obs: G.obs.length, run: +M.run.toFixed(2), relL: +M.relL.toFixed(2), relR: +M.relR.toFixed(2),
        dvel: +M.dvel.toFixed(2), cam: M.on, err: M.err
      };
    },
    start: function (cam) { startWith(!!cam); },
    jump: doJump, slide: doSlide,
    setPose: function (p, h) { M.pose = p; M.hands = h || []; motionDrive(performance.now()); },
    clearPose: function () { M.pose = null; M.hands = []; },
    spawn: spawnObstacle
  };

  showMenu();
})();
