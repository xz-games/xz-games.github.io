/* ==========================================================================
   星野行者 · 体感控制 motion.js  v6
   —— 识别全部交给全站共用的 js/motion-core.js（那个才是要优化的地方）
   这一层只做「把信号接到游戏上」：
     · 扭头      → 转向
     · 两臂摆动  → 往前走（按住手掌施法时不走）
     · 手掌按住  → 施法键（另一只手画符才放技能，防跑动误触）
     · 画符      → 圈=烬火 三角=霜羽 闪电=奔雷 小树=森息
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
      nosupport: '这个浏览器不支持摄像头'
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
      nosupport: 'This browser has no camera support'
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

  /* ---------- 识别引擎（全站共用） ---------- */
  var eng = MotionCore.create({ video: vid });
  var drawn = '', drawnAt = 0, lastSigCount = 0, lastWalkAt = 0, castTick = 0;

  function setBadge(txt, mode) {
    var b = $('mvBadge'); b.textContent = txt;
    b.className = 'mv-badge' + (mode === 'cast' ? ' cast' : mode ? ' ok' : '');
  }
  function setErr(txt) {
    var e = $('mvErr');
    if (!txt) { e.style.display = 'none'; return; }
    e.style.display = 'block'; e.textContent = txt;
  }
  function renderRows(turn, walking, gOn, sname) {
    $('mvTurn').innerHTML = '转向 <b>' + (turn < -.12 ? t.turnL : turn > .12 ? t.turnR : t.center) + '</b>';
    $('mvWalk').innerHTML = '脚步 <b>' + (walking ? t.walking : t.still) + '</b>';
    $('mvGate').innerHTML = '施法 <b class="' + (gOn ? 'on' : '') + '">' + (gOn ? t.gateOn : t.gateOff) + '</b>';
    $('mvSig').innerHTML = t.sigil + ' <b>' + (sname || t.noSigil) + '</b>';
  }
  function highlight(name) {
    var kids = leg.children;
    for (var i = 0; i < kids.length; i++) kids[i].className = (kids[i].dataset.g === name) ? 'on' : '';
  }

  /* ---------- 每帧：把信号接到游戏上 ---------- */
  var lastStepT = 0;
  eng.onFrame(function (s) {
    var playing = (typeof mode !== 'undefined' && mode === 'play');
    var now = performance.now();
    var dt = lastStepT ? Math.min(4, (now - lastStepT) / 62) : 1;
    lastStepT = now;

    /* 转向 */
    var turn = s.head.turn || 0;
    if (playing && turn) yaw += turn * 2.1 * (1 / 16) * dt;

    /* 走（按住手掌施法时不走） */
    var walking = s.arms.walk && !s.gate.on;
    if (playing) {
      if (walking) { sticky.z = -1; lastWalkAt = now; }
      else if (now - lastWalkAt > 120) sticky.z = 0;
    }

    /* 画符 → 换魔法 + 放 */
    if (s.scribble.sigilCount !== lastSigCount) {
      lastSigCount = s.scribble.sigilCount;
      var name = s.scribble.sigil, sp = MotionCore.SIG[name];
      drawn = name; drawnAt = now;
      if (playing && sp != null) {
        try { if (school !== sp) selectSchool(sp); } catch (e) { }
        try { cast(); } catch (e) { }
        castTick = now;
        setBadge(t.castOk + ' · ' + name, 'cast');
      }
    }
    if (now - castTick > 900 && eng.state.ready) {
      setBadge(s.gate.on ? t.gateOn : (LANG === 'zh' ? '识别中' : 'tracking'), s.gate.on ? 'cast' : true);
    }

    renderRows(turn, walking, s.gate.on, (drawn && now - drawnAt < 2600) ? t.legend[MotionCore.SIG[drawn]][1] : '');
    highlight((drawn && now - drawnAt < 2600) ? drawn : null);
    draw(s);
  });

  /* ---------- 小窗画面 ---------- */
  function draw(s) {
    var w = cv.width = cv.clientWidth || 232, h = cv.height = Math.round((cv.clientWidth || 232) * .75);
    c2d.clearRect(0, 0, w, h);
    if (s.pose) {
      var EDGE = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
      c2d.strokeStyle = 'rgba(140,220,255,.85)'; c2d.lineWidth = 2;
      EDGE.forEach(function (e) {
        var a = s.pose[e[0]], b = s.pose[e[1]]; if (!a || !b) return;
        c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
      });
      c2d.fillStyle = '#9be8ff';
      [0, 11, 12, 13, 14, 15, 16].forEach(function (i) {
        var p = s.pose[i]; if (!p) return;
        c2d.beginPath(); c2d.arc((1 - p.x) * w, p.y * h, 3, 0, 6.3); c2d.fill();
      });
    }
    (s.handsOut || []).forEach(function (hl) {
      var gate = s.gate.on && hl.idx === s.gate.handIdx;
      var lm = hl.lm;
      c2d.strokeStyle = gate ? 'rgba(120,255,180,.95)' : 'rgba(255,220,120,.9)';
      c2d.lineWidth = gate ? 2.2 : 1.6;
      [[0, 1], [1, 2], [2, 3], [3, 4], [0, 5], [5, 6], [6, 7], [7, 8], [5, 9], [9, 10], [10, 11], [11, 12],
      [9, 13], [13, 14], [14, 15], [15, 16], [13, 17], [17, 18], [18, 19], [19, 20], [0, 17]].forEach(function (e) {
        var a = lm[e[0]], b = lm[e[1]]; if (!a || !b) return;
        c2d.beginPath(); c2d.moveTo((1 - a.x) * w, a.y * h); c2d.lineTo((1 - b.x) * w, b.y * h); c2d.stroke();
      });
    });
    var tr = s.scribble.trail;
    if (tr && tr.length > 1) {
      c2d.strokeStyle = 'rgba(255,140,90,.95)'; c2d.lineWidth = 2.4; c2d.lineCap = 'round';
      c2d.beginPath();
      for (var i = 0; i < tr.length; i++) {
        var p = tr[i];
        if (i === 0) c2d.moveTo((1 - p.x) * w, p.y * h);
        else c2d.lineTo((1 - p.x) * w, p.y * h);
      }
      c2d.stroke();
    }
    if (s.gate.on) {
      c2d.strokeStyle = 'rgba(120,255,180,.55)'; c2d.lineWidth = 2;
      c2d.strokeRect(2, 2, w - 4, h - 4);
    }
  }

  /* ---------- 开关 ---------- */
  function startCam() {
    setBadge(t.loading);
    eng.start().then(function () {
      $('mvCal').disabled = false;
      setErr('');
      setBadge(LANG === 'zh' ? '识别中' : 'tracking', true);
    }).catch(function (e) {
      setBadge(LANG === 'zh' ? '摄像头关' : 'camera off');
      setErr(t.err + String((e && e.message) || e));
    });
  }
  $('mvCal').onclick = function () { eng.calibrateHead(); };
  $('mvOff').onclick = function () {
    eng.stop();
    if (typeof mode !== 'undefined' && mode === 'play') { try { sticky.z = 0; } catch (e) { } }
    root.style.display = 'none';
    if (typeof pause === 'function' && mode === 'play') { try { pause(); } catch (e) { } }
  };
  var view = root.querySelector('.mv-view');
  view.style.cursor = 'pointer';
  view.onclick = function () { if (!eng.state.on) startCam(); };
  setBadge(t.on);
  setErr(t.need);
  renderRows(0, false, false, '');

  /* ---------- 调试 / 测试口 ---------- */
  window.__MOTION = {
    open: startCam, eng: eng,
    cal: function () { eng.calibrateHead(); },
    state: function () {
      var s = eng.state;
      return {
        run: s.on, base: null, gate: s.gate.on, gateIdx: s.gate.handIdx, sigil: s.scribble.sigil,
        drawn: drawn, trLen: s.scribble.trail.length, yawTurn: s.head.turn, arm: s.arms.ampRawL,
        hands: s.handsOut.length, pose: !!s.pose, fps: s.fps, fire: s.fire.count
      };
    },
    setLandmarks: function (p, h) { eng.feed(p, h, performance.now()); },
    test: function (p, h) {
      eng.feed(p, h, performance.now());
      var s = eng.state;
      return { gate: s.gate.on, sigil: s.scribble.sigil, trLen: s.scribble.trail.length, drawn: drawn, yaw: s.head.turn, arm: s.arms.ampRawL };
    },
    classify: function (pts) {
      var P = pts.map(function (p) { return { x: p[0], y: p[1] }; });
      return MotionCore.classifyShape(P);
    },
    reset: function () {
      eng.reset(); drawn = ''; lastSigCount = 0;
    }
  };
})();
