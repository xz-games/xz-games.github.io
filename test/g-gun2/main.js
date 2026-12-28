/* 指尖手枪 II —— 按“手指朝向的角度”瞄准（v1 原型）
   和第一版最大的区别：
   1) 屏幕上不显示摄像头画面，只显示游戏本体（敌人 / 靶子）。
   2) 准星不是“指尖在画面里的位置”，而是“手腕→食指指尖这条线指向哪里（yaw/pitch 角度）”。
      所以手可以停在画面中间不动，只靠转手腕就能扫到全屏。
   3) 开枪 = 快速把“枪口”往上一抬（角度速率），不是手往上平移——平移再也不会误开枪。
   4) 校准改成标定角度：让人指屏幕上的 3 个点，把角度 → 屏幕坐标 拟合成一条线性映射。
      这样不用知道设备型号、摄像头/屏幕的相对位置，量一次就够。 */

const $ = (s) => document.querySelector(s);
const cv = $('#stage'), ctx = cv.getContext('2d'), video = $('#cam');
const UI = {
  big: $('#big'), sub: $('#sub'), center: $('#center'), stat: $('#stat'), hint: $('#hint'),
  sScore: $('#sScore'), sTime: $('#sTime'), bar: $('#bar > i'), dev: $('#dev'),
  btnPlay: $('#btnPlay'), btnCal: $('#btnCal'), btnStop: $('#btnStop'), btnLang: $('#langBtn'), btnMode: $('#btnMode'),
  tagline: $('#tagline'), lblScore: $('#lblScore'), lblTime: $('#lblTime'),
  note: $('#note'), err: $('#err'),
  camBox: $('#camBox'), preview: $('#preview'), camTag: $('#camTag')
};

/* ---------------- 语言 ---------------- */
const TXT = {
  en: {
    docTitle: 'Hand Gun II — aim by angle',
    docDesc: 'A webcam shooting range where the angle of your finger aims, and a quick upward snap fires.',
    tagline: 'HAND GUN II · ANGLE AIM',
    taglinePos: 'HAND GUN II · FINGERTIP AIM',
    hint: 'Rotate your hand — the dot sweeps the screen. Snap it up to fire.',
    hintPos: 'Point at the target with your fingertip — the dot follows it. Snap the barrel up to fire.',
    lblScore: 'HITS', lblTime: 'SEC',
    btnCal: 'Calibrate', btnPlay: 'Start round', btnStop: 'Camera off',
    modePos: 'Aim: fingertip', modeAng: 'Aim: angle',
    note: 'Nothing is recorded or uploaded; hand tracking runs in your browser. The little window bottom-right is just for you to see your hand.',
    camTag: 'CAM',
    idleBig: 'HAND GUN II',
    idleSub: 'Hold your hand roughly in place and just rotate it: the red dot is driven by the angle your finger points, not by where your hand sits in the frame.',
    playSub: 'Rotate to aim · snap the barrel up to fire',
    playSubPos: 'Point at the target with your fingertip · snap the barrel up to fire',
    calibBig: 'CALIBRATE',
    calibSub: 'Point your finger gun at the dot and hold still until it locks. Three dots: upper-left, upper-right, lower-middle. Keep your hand about where it is now — you only rotate.',
    calibHold: 'Hold it…',
    calibDone: 'Calibrated',
    calibNone: 'Not calibrated: the dot still moves, but aim will be rough. Tap Calibrate.',
    overBig: 'Time!',
    overSub: 'Hits {h} · shots {s} · best {b}',
    boot: 'Getting ready', camOff: 'Camera off', loading: 'Loading model…', idle: 'Idle',
    see: 'Hand ready', noHand: 'No hand', notGun: 'Make a finger gun',
    langBtn: '中文',
    dev: '{kind} · {w}×{h}',
    errCam: "Can't open the camera: {e}<br><br>It needs HTTPS or localhost, and permission to use the camera.",
    errModel: "The hand model didn't load (CDN blocked?):<br>{e}"
  },
  zh: {
    docTitle: '指尖手枪 II —— 用角度瞄准',
    docDesc: '摄像头靶场：用手指的朝向角度瞄准，手往上快速一抬就开枪。',
    tagline: '指尖手枪 II · 角度瞄准',
    taglinePos: '指尖手枪 II · 指尖瞄准',
    hint: '转手腕——准星就扫过全屏。手往上快速一抬＝开枪。',
    hintPos: '用指尖指着靶子，准星就跟着指尖走；枪口往上一抬就是开枪。',
    lblScore: '命中', lblTime: '秒',
    btnCal: '校准', btnPlay: '开始一轮', btnStop: '关闭摄像头',
    modePos: '瞄准：指尖位置', modeAng: '瞄准：角度',
    note: '不录、不上传；手部识别在你自己的浏览器里跑。右下角小窗只是给你自己对一下手的位置。',
    camTag: '摄像头',
    idleBig: '指尖手枪 II',
    idleSub: '手大致停在原处，只转手腕：红点由你手指指向的角度决定，不由手在画面里的位置决定。',
    playSub: '转手腕瞄准 · 把枪口往上一抬开枪',
    playSubPos: '用指尖指着靶子 · 枪口往上一抬开枪',
    calibBig: '校准',
    calibSub: '用你的手枪手势指向红点，停住别动，等它收下。三个点：左上、右上、下方中间。手大致停在现在的位置，只转手腕。',
    calibHold: '别动，正在收…',
    calibDone: '校准好了',
    calibNone: '还没校准：红点会动，但瞄准会比较粗。点「校准」。',
    overBig: '时间到',
    overSub: '命中 {h} · 开枪 {s} · 最好 {b}',
    boot: '准备中', camOff: '摄像头已关', loading: '加载识别模型…', idle: '待机',
    see: '手就位', noHand: '没看到手', notGun: '比成手枪手势',
    langBtn: 'EN',
    dev: '{kind} · {w}×{h}',
    errCam: '打不开摄像头：{e}<br><br>需要 HTTPS 或 localhost，并允许浏览器使用摄像头。',
    errModel: '手部识别模型没加载起来（可能是网络/CDN 被挡）：<br>{e}'
  }
};
let LANG = 'en';
try { if (localStorage.getItem('xzLang2') === 'zh') LANG = 'zh'; } catch (e) { }
function t(k, v) {
  let s = (TXT[LANG] && TXT[LANG][k] != null) ? TXT[LANG][k] : (TXT.en[k] != null ? TXT.en[k] : k);
  if (v) for (const key in v) s = s.split('{' + key + '}').join(v[key]);
  return s;
}

/* ---------------- 设备 ----------------
   浏览器读不到“机型”这种系统信息，但能读到平台/触屏/屏幕尺寸，
   足够区分 iPad / 手机 / 电脑，用来给一个合理的初始灵敏度和默认摆法说明。 */
function deviceProfile() {
  const ua = navigator.userAgent || '';
  const touch = (navigator.maxTouchPoints || 0) > 0;
  const iPad = /iPad/.test(ua) || (/Macintosh/.test(ua) && touch);
  const iPhone = /iPhone|iPod/.test(ua);
  const android = /Android/.test(ua);
  const mac = !touch && /Macintosh|Mac OS X/.test(ua);
  const win = /Windows/.test(ua);
  let kind = 'desktop';
  if (iPad) kind = 'iPad';
  else if (iPhone) kind = 'iPhone';
  else if (android) kind = 'Android';
  else if (mac) kind = 'Mac';
  else if (win) kind = 'PC';
  return { kind, touch, w: Math.round(window.innerWidth), h: Math.round(window.innerHeight) };
}
const DEV = deviceProfile();

/* ---------------- 画布 ---------------- */
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);

/* ---------------- 手势 ---------------- */
const TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
const PIP = { thumb: 3, index: 6, middle: 10, ring: 14, pinky: 18 };
const MCP = { thumb: 2, index: 5, middle: 9, ring: 13, pinky: 17 };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
/* 手指伸直判定要用三维距离：手指正对镜头时在画面里是“缩成一截”的，只用 xy 会误判成没伸 */
function extended(lm, name) {
  const w = lm[0], tip = lm[TIP[name]], pip = lm[PIP[name]], mcp = lm[MCP[name]];
  const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0));
  return d3(w, tip) > d3(w, pip) * 1.06 && d3(w, tip) > d3(w, mcp) * 1.22;
}

/* 手腕 → 食指指尖 的朝向，换成 yaw/pitch（度）。
   yaw 右正、pitch 上正；两者的零点都很粗，靠校准定。 */
function pointing(lm) {
  if (!lm || lm.length < 21) return null;
  const w = lm[0], t = lm[8];
  const vw = video.videoWidth || 640, vh = video.videoHeight || 480;
  const ax = vw / vh;                       /* 把 y 归一化到和 x 同尺度 */
  let vx = (t.x - w.x);
  let vy = (t.y - w.y) * (1 / ax);
  let vz = (t.z - w.z);
  const L = Math.hypot(vx, vy, vz) || 1e-6;
  vx /= L; vy /= L; vz /= L;
  const yaw = Math.atan2(vx, -vz) * 180 / Math.PI;      /* 手指指向偏离镜头轴的水平角 */
  const pitch = Math.atan2(vy, -vz) * -180 / Math.PI;   /* 往上为正 */
  const f = {
    index: extended(lm, 'index'), middle: extended(lm, 'middle'),
    ring: extended(lm, 'ring'), pinky: extended(lm, 'pinky')
  };
  const gun = f.index && !f.middle && !f.ring && !f.pinky;
  const size = d2(w, lm[9]) || .1;                       /* 手的“大小”，当距离用 */
  const degen = Math.hypot(vx, vy) < .06;                /* 手指几乎正对镜头：方向不可靠，沿用上一次 */
  const px = 1 - t.x, py = t.y;                          /* 指尖在画面里的位置（镜像，正着用） */
  return { yaw, pitch, gun, size, degen, px, py };
}

/* ---------------- 摄像头 + 模型 ---------------- */
let stream = null, landmarker = null, hands = [], lastDetect = 0, camReady = false;

async function startCam() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
    });
    video.srcObject = stream;
    await video.play();
    /* 右下角小窗：同一个流再挂一份，给你自己看嘴角动作 */
    if (UI.preview) {
      UI.preview.srcObject = stream;
      UI.preview.play().catch(() => { });
      UI.camBox.classList.add('on');
    }
    camReady = true;
    UI.btnStop.style.display = '';
  } catch (e) {
    showErr(t('errCam', { e: (e && e.message ? e.message : e) }));
  }
}
function stopCam() {
  try { if (stream) stream.getTracks().forEach(x => x.stop()); } catch (e) { }
  stream = null; video.srcObject = null; camReady = false; hands = []; pitchHist.length = 0; angBuf.length = 0;
  if (UI.preview) { UI.preview.srcObject = null; UI.camBox.classList.remove('on'); }
  UI.btnStop.style.display = 'none';
}
async function startModel() {
  try {
    const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
    const fileset = await vision.FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
    landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU'
      },
      runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .5, minTrackingConfidence: .5
    });
  } catch (e) {
    showErr(t('errModel', { e: String(e && e.message || e).slice(0, 200) }));
  }
}
function showErr(html) { UI.err.innerHTML = html; UI.err.style.display = 'block'; }

/* ---------------- 校准（按角度） ---------------- */
const CAL_MARKS = [{ x: .2, y: .26 }, { x: .8, y: .30 }, { x: .5, y: .78 }];
const CAL_KEY = 'xg.gun2.cal.v2';
function loadCal() {
  try { const o = JSON.parse(localStorage.getItem(CAL_KEY) || 'null'); if (o && isFinite(o.ax)) return o; } catch (e) { }
  return null;
}
function saveCal(c) { try { localStorage.setItem(CAL_KEY, JSON.stringify(c)); } catch (e) { } }
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

/* 默认（没校准）的粗略映射：±42° / ±34° 撑满屏幕 */
const DEFAULT_GAIN_X = DEV.touch ? 34 : 30, DEFAULT_GAIN_Y = DEV.touch ? 28 : 24;
function mapAngle(yaw, pitch, size) {
  const c = S.cal;
  const k = c && c.size0 ? clamp(c.size0 / (size || c.size0), .7, 1.4) : 1;
  if (!c) {
    return { x: clamp01(.5 + (yaw * k) / (DEFAULT_GAIN_X * 2)),
             y: clamp01(.5 - (pitch * k) / (DEFAULT_GAIN_Y * 2)) };
  }
  return { x: clamp01(c.ax * yaw * k + c.bx), y: clamp01(c.ay * pitch * k + c.by) };
}
function fitCal(pts, size0) {
  const n = pts.length;
  const fit = (k1, k2) => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const p of pts) { const a = p[k1], b = p[k2]; sx += a; sy += b; sxx += a * a; sxy += a * b; }
    const den = n * sxx - sx * sx;
    if (Math.abs(den) < 1e-9) return { a: 0, b: .5 };
    const a = (n * sxy - sx * sy) / den, b = (sy - a * sx) / n;
    if (!isFinite(a) || !isFinite(b) || Math.abs(a) < 1e-4) return { a: 0, b: .5 };
    return { a, b };
  };
  const X = fit('yaw', 'tx'), Y = fit('pitch', 'ty');
  const PX = fit('px', 'tx'), PY = fit('py', 'ty');
  return { ax: X.a, bx: X.b, ay: Y.a, by: Y.b, size0,
           pax: PX.a, pbx: PX.b, pay: PY.a, pby: PY.b };
}

/* 位置映射：指尖在画面里的位置 → 屏幕坐标（校准过就用校准结果，没校准就直接用归一化位置） */
function mapPos(px, py) {
  const c = S.cal;
  if (!c || !isFinite(c.pax)) return { x: clamp01(px), y: clamp01(py) };
  return { x: clamp01(c.pax * px + c.pbx), y: clamp01(c.pay * py + c.pby) };
}

/* ---------------- 状态 ---------------- */
const S = {
  mode: 'idle',           /* idle | calib | play | over */
  time: 30, score: 0, shots: 0, hits: 0, best: 0,
  aim: { x: .5, y: .5 }, aimS: { x: .5, y: .5 },
  yawS: 0, pitchS: 0, gun: false, size: 0,
  posS: { x: .5, y: .5 },
  aimMode: (function () { try { return localStorage.getItem('xg.gun2.aim') === 'ang' ? 'ang' : 'pos'; } catch (e) { return 'pos'; } })(),
  cool: 0, flash: 0, kick: 0,
  calIdx: 0, calHold: 0, calFrom: null, calDraft: [], calSizes: [],
  cal: loadCal(),
  targets: [], tracer: null
};
try { S.best = parseInt(localStorage.getItem('xg.gun2.best') || '0', 10) || 0; } catch (e) { }

/* 角度历史：用来判断“枪口往上一抬” */
const pitchHist = [];
const angBuf = [];   /* 最近几帧的原始角度，用中值滤波剔毛刺 */
const posBuf = [];   /* 最近几帧的指尖位置，同样做中值+静止锁 */
function pushPitch(now, p) {
  pitchHist.push({ t: now, p });
  while (pitchHist.length && now - pitchHist[0].t > 400) pitchHist.shift();
}
function valAt(hist, now, age) {
  if (!hist.length) return null;
  const target = now - age;
  let best = null, bd = 1e9;
  for (const h of hist) { const d = Math.abs(h.t - target); if (d < bd) { bd = d; best = h; } }
  return best;
}
/* 枪口角度（正 = 往上）在 now-age 时刻的值 */
function pitchAt(now, age) {
  const h = valAt(pitchHist, now, age);
  return h ? h.p : null;
}
/* 准星在 now-age 时刻的位置：开枪瞬间用它，抬枪口就不会把子弹带偏 */
const aimHist = [];
function aimAt(now, age) {
  const h = valAt(aimHist, now, age);
  return h ? { x: h.x, y: h.y } : null;
}

/* ---------------- 目标 ---------------- */
function spawn() {
  S.targets.push({
    x: .2 + Math.random() * .6, y: .18 + Math.random() * .44,
    vx: (Math.random() * 2 - 1) * .05, vy: (Math.random() * 2 - 1) * .03,
    r: .045 + Math.random() * .02, hit: false, pop: 0, spin: Math.random() * 6.28
  });
}
function resetTargets() { S.targets = []; for (let i = 0; i < 3; i++) spawn(); }
function updateTargets(dt) {
  for (const g of S.targets) {
    if (g.hit) { g.pop += dt * 3.2; continue; }
    g.x += g.vx * dt; g.y += g.vy * dt; g.spin += dt * 1.4;
    if (g.x < g.r + .03) { g.x = g.r + .03; g.vx = Math.abs(g.vx); }
    if (g.x > .97 - g.r) { g.x = .97 - g.r; g.vx = -Math.abs(g.vx); }
    if (g.y < .12 + g.r) { g.y = .12 + g.r; g.vy = Math.abs(g.vy); }
    if (g.y > .74 - g.r) { g.y = .74 - g.r; g.vy = -Math.abs(g.vy); }
  }
  S.targets = S.targets.filter(g => !(g.hit && g.pop > 1));
  while (S.targets.filter(g => !g.hit).length < 3) spawn();
}

/* ---------------- 开火 ---------------- */
function fire(aimPt) {
  if (S.mode !== 'play' || S.cool > 0) return false;
  S.cool = .32; S.flash = .13; S.kick = 1; S.shots++;
  const past = aimPt || aimAt(performance.now(), 150);
  const ax = past ? past.x : S.aimS.x, ay = past ? past.y : S.aimS.y;
  let hit = null;
  for (const g of S.targets) {
    if (g.hit) continue;
    if (Math.hypot(g.x - ax, g.y - ay) < g.r + .012) { hit = g; break; }
  }
  if (hit) { hit.hit = true; S.hits++; S.score++; }
  S.tracer = { x: ax, y: ay, t: 0, hit: !!hit };
  return !!hit;
}

/* ---------------- 主循环 ---------------- */
let last = performance.now(), lastStat = '';
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (landmarker && camReady && video.readyState >= 2 && now - lastDetect > 45) {
    lastDetect = now;
    try {
      const res = landmarker.detectForVideo(video, now);
      if (!(window.__G2 && window.__G2.lockHands)) hands = res && res.landmarks && res.landmarks.length ? res.landmarks : [];
    } catch (e) { }
  }
  readHand(now);
  if (S.mode === 'play') {
    S.time -= dt;
    if (S.time <= 0) { S.time = 0; endRound(); }
    updateTargets(dt);
  }
  if (S.cool > 0) S.cool -= dt;
  if (S.flash > 0) S.flash -= dt;
  S.kick = Math.max(0, S.kick - dt * 6);
  UI.sScore.textContent = S.score;
  UI.sTime.textContent = Math.max(0, Math.ceil(S.time));
  UI.bar.style.width = (S.mode === 'play' ? (S.time / 30 * 100) : 0) + '%';
  statLine();
  draw(dt);
  requestAnimationFrame(loop);
}

function readHand(now) {
  const lm = window.__G2 && window.__G2.fakeHand ? window.__G2.fakeHand() : hands[0];
  const p = pointing(lm);
  if (!p) { S.gun = false; pitchHist.length = 0; angBuf.length = 0; posBuf.length = 0; return; }
  if (p.degen && S.aimMode !== 'pos') { S.gun = !!p.gun; return; }   /* 角度模式下手指正对镜头不可靠：沿用上一次 */

  /* 抗抖三件套：
     ① 中值滤波——手明明没动，MediaPipe 也会给出几度的孤立跳点，中值直接把这些毛刺剔掉；
     ② 自适应平滑——几乎不动时用很小的系数（跟得慢、不抖），真在挥动时系数变大（不拖泥带水）；
     ③ 死区——角度变化小于 0.18° 就完全不动，静止时准星像钉住一样。 */
  angBuf.push({ y: p.yaw, p: p.pitch });
  if (angBuf.length > 7) angBuf.shift();
  /* 指尖位置的同等滤波：位置瞄准是默认模式，靠的就是它 */
  posBuf.push({ x: p.px, y: p.py });
  if (posBuf.length > 9) posBuf.shift();
  const pm = { x: 0, y: 0 };
  {
    const xs = posBuf.map(o => o.x).sort((a, b) => a - b);
    const ys = posBuf.map(o => o.y).sort((a, b) => a - b);
    pm.x = xs[xs.length >> 1]; pm.y = ys[ys.length >> 1];
    const spanX = xs[xs.length - 1] - xs[0], spanY = ys[ys.length - 1] - ys[0];
    const quietP = posBuf.length >= 6 && spanX < .006 && spanY < .006;
    let tx = pm.x, ty = pm.y;
    if (quietP) {   /* 手没动：目标取这段均值，跟随系数压到很小，准星钉住 */
      tx = xs.reduce((a, b) => a + b, 0) / xs.length;
      ty = ys.reduce((a, b) => a + b, 0) / ys.length;
    }
    const dxp = tx - S.posS.x, dyp = ty - S.posS.y;
    const sp2 = Math.hypot(dxp, dyp);
    const ap = quietP ? Math.min(.18, .05 + sp2 * 1.2) : Math.min(.72, .2 + sp2 * 9);
    if (!quietP || sp2 > .0015) { S.posS.x += dxp * ap; S.posS.y += dyp * ap; }
  }
  const med = (k) => {
    const v = angBuf.map(o => o[k]).sort((x, z) => x - z);
    return v[v.length >> 1];
  };
  const my = med('y'), mp = med('p');

  /* ④ 手没动时用极小的跟随系数（目标取这段的均值，等于再做一次平均），
     手真在动时系数立刻变大，跟得上。两条路共用一个变量，不会来回跳。 */
  const win = angBuf.slice(-9);
  const avg = (k) => win.reduce((a, o) => a + o[k], 0) / win.length;
  let quiet = false;
  if (win.length >= 6) {
    const ys = win.map(o => o.y), ps = win.map(o => o.p);
    quiet = (Math.max(...ys) - Math.min(...ys)) < 3 && (Math.max(...ps) - Math.min(...ps)) < 3;
  }
  const tgtY = quiet ? avg('y') : my;
  const tgtP = quiet ? avg('p') : mp;
  const dy = tgtY - S.yawS, dp = tgtP - S.pitchS;
  const sp = Math.hypot(dy, dp);
  const a = quiet ? Math.min(.22, .06 + sp * .04) : Math.min(.62, .16 + sp * .07);
  if (!quiet || sp > .05) {
    S.yawS += dy * a;
    S.pitchS += dp * a;
  }

  S.gun = !!p.gun;
  S.size = p.size;
  S.pFire = (S.pFire == null || !isFinite(S.pFire)) ? mp : S.pFire + (mp - S.pFire) * .7;
  pushPitch(now, S.pFire);

  const m = S.aimMode === 'pos' ? mapPos(S.posS.x, S.posS.y) : mapAngle(S.yawS, S.pitchS, S.size);
  S.aim = { x: m.x, y: m.y };
  S.aimS.x += (m.x - S.aimS.x) * .5;
  S.aimS.y += (m.y - S.aimS.y) * .5;

  if (S.mode === 'calib' && S.calIdx < CAL_MARKS.length) {
    /* 每打到一个点，必须先把手指“挪开”一段，才允许记下一个点，
       否则你一直停在同一个点上会把后面两个点也一起记成同一个位置。 */
    if (S.calWait) {
      const far = S.aimMode === 'pos'
        ? Math.hypot(S.posS.x - S.calAt.x, S.posS.y - S.calAt.z) * 100 > 3.5
        : Math.hypot(S.yawS - S.calAt.y, S.pitchS - S.calAt.p) > 8;
      if (far) { S.calWait = false; S.calFrom = null; S.calHold = 0; }
      return;
    }
    const hold = S.calHold;
    if (!S.calFrom) { S.calFrom = { y: S.yawS, p: S.pitchS, x: S.posS.x, z: S.posS.y }; S.calHold = 0; }
    /* 按当前瞄准模式判断“你停住了没有”：位置模式看指尖在画面里稳不稳，角度模式看角度稳不稳 */
    const drift = S.aimMode === 'pos'
      ? Math.hypot(S.posS.x - S.calFrom.x, S.posS.y - S.calFrom.z) * 100
      : Math.hypot(S.yawS - S.calFrom.y, S.pitchS - S.calFrom.p);
    const lim = S.aimMode === 'pos' ? 1.6 : 4;
    if (drift > lim) { S.calFrom = { y: S.yawS, p: S.pitchS, x: S.posS.x, z: S.posS.y }; S.calHold = 0; }
    else S.calHold = Math.min(.7, hold + 1 / 60);
    if (S.calHold >= .7) {
      const mark = CAL_MARKS[S.calIdx];
      S.calDraft.push({ yaw: S.yawS, pitch: S.pitchS, px: S.posS.x, py: S.posS.y, tx: mark.x, ty: mark.y });
      S.calSizes.push(S.size);
      S.calIdx++; S.calFrom = null; S.calHold = 0;
      S.calWait = true;
      S.calAt = { x: S.posS.x, z: S.posS.y, y: S.yawS, p: S.pitchS };
      if (S.calIdx >= CAL_MARKS.length) {
        const size0 = S.calSizes.slice().sort((a, b) => a - b)[Math.floor(S.calSizes.length / 2)] || S.size;
        S.cal = fitCal(S.calDraft, size0); saveCal(S.cal);
        S.mode = 'idle'; toIdle(); startPlay();
      }
    }
    return;
  }

  aimHist.push({ t: now, x: S.aimS.x, y: S.aimS.y });
  while (aimHist.length && now - aimHist[0].t > 400) aimHist.shift();

  /* 开枪判定：只看“枪口角度的变化形状”，不看手指在画面里的位置，所以平移绝对不触发。
     条件 = ①160ms 内上抬 ≥ 9°（突然抬枪）；②早前 160ms 基本没转（不是一直在扫）；
            ③ 抬到顶点后停住/回收（时长 ≤ 300ms 且总幅度 ≤ 36°）。
     于是：慢慢转手腕瞄准 —— 不触发；快速连续扫过一段 —— 不触发；猛地一抬随即停 —— 开火。 */
  if (S.mode === 'play' && S.gun) {
    const p0 = pitchAt(now, 0), pa = pitchAt(now, 100), pb = pitchAt(now, 260);
    if (p0 != null && pa != null) {
      if (!S.snap) {
        if (p0 - pa >= 11 && (pb == null || Math.abs(pa - pb) < 8)) {
          S.snap = { start: pa, peak: p0, t0: now, tp: now, aim: aimAt(now, 120) };
        }
      } else {
        if (p0 > S.snap.peak + .35) { S.snap.peak = p0; S.snap.tp = now; }   /* 只认明显的新高，忽略收尾的零点几度漂移 */
        const total = S.snap.peak - S.snap.start;
        if (now - S.snap.t0 > 380 || total > 28) {
          S.snap = null;                                  /* 这是一段持续扫视，不是抬枪 */
        } else if (now - S.snap.tp > 55 && S.snap.peak - p0 < 3.5) {
          const pt = S.snap.aim; S.snap = null;
          if (S.cool <= 0) fire(pt);
        }
      }
    }
  }
}

/* ---------------- 轮次 ---------------- */
function startPlay() {
  S.mode = 'play'; S.time = 30; S.score = 0; S.shots = 0; S.hits = 0; S.cool = .5;
  S.aimS = { x: S.aim.x, y: S.aim.y };
  resetTargets(); pitchHist.length = 0; S.snap = null;
  UI.center.style.opacity = '0';
  UI.sub.textContent = t(S.aimMode === 'pos' ? 'playSubPos' : 'playSub');
  UI.btnPlay.disabled = true;
}
function endRound() {
  S.mode = 'over'; UI.center.style.opacity = '1';
  if (S.score > S.best) { S.best = S.score; try { localStorage.setItem('xg.gun2.best', String(S.best)); } catch (e) { } }
  UI.big.textContent = t('overBig');
  UI.sub.textContent = t('overSub', { h: S.hits, s: S.shots, b: S.best });
  UI.btnPlay.disabled = false;
}
function toIdle() {
  UI.center.style.opacity = '1';
  UI.btnPlay.disabled = false;
  UI.big.textContent = t('idleBig');
  UI.sub.textContent = S.cal ? t('idleSub') : t('calibNone');
}

/* ---------------- 绘制 ---------------- */
function draw(dt) {
  /* 背景：没有摄像头画面，只有场地 */
  const bg = ctx.createRadialGradient(W * .5, H * .42, 0, W * .5, H * .42, Math.max(W, H) * .8);
  bg.addColorStop(0, '#141a1f');
  bg.addColorStop(.55, '#0b0f13');
  bg.addColorStop(1, '#05070a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  /* 地面参考线 */
  ctx.strokeStyle = 'rgba(255,220,180,.05)'; ctx.lineWidth = 1;
  const hy = H * .72;
  for (let i = 0; i < 7; i++) {
    const y = hy + (H - hy) * Math.pow(i / 7, 1.7);
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
  }
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath(); ctx.moveTo(W / 2 + i * W * .12, hy); ctx.lineTo(W / 2 + i * W * .42, H); ctx.stroke();
  }

  if (S.mode === 'play' || S.mode === 'over') drawTargets();
  if (S.mode === 'calib') drawCalib();
  if (S.mode !== 'over') drawAim();

  if (S.tracer) {
    S.tracer.t += dt;
    const k = Math.min(1, S.tracer.t / .22);
    ctx.save();
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = S.tracer.hit ? 'rgba(121,224,180,.9)' : 'rgba(255,150,120,.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(W / 2, H * .98);
    ctx.lineTo(S.tracer.x * W, S.tracer.y * H);
    ctx.stroke();
    ctx.restore();
    if (S.tracer.t > .22) S.tracer = null;
  }
}

function drawTargets() {
  for (const g of S.targets) {
    const x = g.x * W, y = g.y * H, r = g.r * Math.min(W, H) * 1.08;
    if (g.hit) {
      const k = Math.min(1, g.pop), rr = r * (1 + k * 1.1);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = 'rgba(121,224,180,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = 1; continue;
    }
    ctx.save();
    /* 六边形“敌人”，带自转的外圈和核心 */
    ctx.translate(x, y);
    ctx.shadowColor = 'rgba(255,95,77,.35)'; ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = g.spin + i * Math.PI / 3;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(38,20,18,.72)'; ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255,120,90,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
    /* 内环 */
    ctx.beginPath(); ctx.arc(0, 0, r * .62, 0, 6.283);
    ctx.strokeStyle = 'rgba(255,190,150,.22)'; ctx.lineWidth = 1.2; ctx.stroke();
    /* 核心 */
    const pulse = .5 + .5 * Math.sin(performance.now() / 260 + g.spin);
    ctx.beginPath(); ctx.arc(0, 0, r * (.2 + .04 * pulse), 0, 6.283);
    ctx.fillStyle = 'rgba(255,95,77,' + (.65 + .3 * pulse) + ')'; ctx.fill();
    ctx.restore();
  }
}

function drawAim() {
  const x = S.aimS.x * W, y = S.aimS.y * H + S.kick * 8;
  ctx.save();
  ctx.globalAlpha = S.gun ? 1 : .5;
  const rr = 16 + S.kick * 10;
  ctx.strokeStyle = 'rgba(255,95,77,.78)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - rr - 9, y); ctx.lineTo(x - rr + 3, y);
  ctx.moveTo(x + rr - 3, y); ctx.lineTo(x + rr + 9, y);
  ctx.moveTo(x, y - rr - 9); ctx.lineTo(x, y - rr + 3);
  ctx.moveTo(x, y + rr - 3); ctx.lineTo(x, y + rr + 9);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,95,77,.98)';
  ctx.beginPath(); ctx.arc(x, y, 3.2, 0, 6.283); ctx.fill();
  if (S.flash > 0) {
    const k = 1 - S.flash / .13;
    ctx.globalAlpha = (1 - k) * .9;
    ctx.fillStyle = 'rgba(255,214,120,.95)';
    ctx.beginPath(); ctx.arc(x, y, 8 + k * 20, 0, 6.283); ctx.fill();
  }
  ctx.restore();
}

function drawCalib() {
  const mark = CAL_MARKS[Math.min(S.calIdx, CAL_MARKS.length - 1)];
  const x = mark.x * W, y = mark.y * H;
  ctx.save();
  ctx.fillStyle = 'rgba(255,179,71,.16)'; ctx.beginPath(); ctx.arc(x, y, 42, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 42, 0, 6.283); ctx.stroke();
  const p = Math.min(1, S.calHold / .7);
  ctx.strokeStyle = 'rgba(121,224,180,.95)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y, 42, -Math.PI / 2, -Math.PI / 2 + p * 6.283); ctx.stroke();
  ctx.fillStyle = 'rgba(255,179,71,.95)';
  ctx.beginPath(); ctx.arc(x, y, 5.5, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(242,236,226,.72)';
  ctx.font = '600 12px ui-monospace,monospace'; ctx.textAlign = 'center';
  ctx.fillText((S.calIdx + 1) + ' / ' + CAL_MARKS.length, x, y + 64);
  if (S.calHold > .1) {
    ctx.fillStyle = 'rgba(121,224,180,.9)';
    ctx.fillText(t('calibHold'), x, y - 58);
  }
  /* 校准过程中也给一点当前准星，让人知道它在读 */
  ctx.strokeStyle = 'rgba(255,95,77,.5)'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(S.aimS.x * W, S.aimS.y * H, 10, 0, 6.283); ctx.stroke();
  ctx.restore();
}

function statLine() {
  let s;
  if (!camReady) s = t('camOff');
  else if (!landmarker) s = t('loading');
  else if (hands.length) s = S.gun ? t('see') : t('notGun');
  else s = t('noHand');
  if (s !== lastStat) { lastStat = s; UI.stat.textContent = s; }
}

/* ---------------- 交互 ---------------- */
function startCalib() {
  S.mode = 'calib'; S.calIdx = 0; S.calHold = 0; S.calFrom = null; S.calWait = false; S.calAt = null;
  S.calDraft = []; S.calSizes = [];
  UI.big.textContent = t('calibBig');
  UI.sub.textContent = t('calibSub');
  UI.center.style.opacity = '1';
  UI.btnPlay.disabled = true;
}
UI.btnCal.onclick = () => startCalib();
if (UI.btnMode) UI.btnMode.onclick = () => {
  S.aimMode = S.aimMode === 'pos' ? 'ang' : 'pos';
  try { localStorage.setItem('xg.gun2.aim', S.aimMode === 'ang' ? 'ang' : 'pos'); } catch (e) { }
  angBuf.length = 0; posBuf.length = 0; pitchHist.length = 0; S.snap = null;
  UI.btnMode.textContent = S.aimMode === 'pos' ? t('modePos') : t('modeAng');
  UI.hint.textContent = t(S.aimMode === 'pos' ? 'hintPos' : 'hint');
  UI.tagline.textContent = t(S.aimMode === 'pos' ? 'taglinePos' : 'tagline');
  UI.sub.textContent = t(S.aimMode === 'pos' ? 'playSubPos' : 'playSub');
};
UI.btnPlay.onclick = () => {
  if (S.mode === 'play') return;
  if (!camReady || !landmarker) { UI.sub.textContent = t('loading'); return; }
  startPlay();
};
UI.btnStop.onclick = () => stopCam();
UI.btnLang.onclick = () => {
  LANG = LANG === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem('xzLang2', LANG); } catch (e) { }
  applyLang();
};
cv.addEventListener('pointerdown', (e) => {
  if (S.mode === 'play') { S.aimS = { x: e.clientX / innerWidth, y: e.clientY / innerHeight }; fire(); }
});

function applyLang() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';
  document.title = t('docTitle');
  const md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute('content', t('docDesc'));
  UI.tagline.textContent = t(S.aimMode === 'pos' ? 'taglinePos' : 'tagline');
  UI.hint.textContent = t(S.aimMode === 'pos' ? 'hintPos' : 'hint');
  UI.lblScore.textContent = t('lblScore');
  UI.lblTime.textContent = t('lblTime');
  UI.note.textContent = t('note');
  if (UI.camTag) UI.camTag.textContent = t('camTag');
  UI.btnCal.textContent = t('btnCal');
  UI.btnPlay.textContent = t('btnPlay');
  UI.btnStop.textContent = t('btnStop');
  if (UI.btnMode) UI.btnMode.textContent = S.aimMode === 'pos' ? t('modePos') : t('modeAng');
  UI.btnLang.textContent = t('langBtn');
  UI.dev.textContent = t('dev', { kind: DEV.kind, w: DEV.w, h: DEV.h });
  if (S.mode === 'idle') toIdle();
  else if (S.mode === 'calib') { UI.big.textContent = t('calibBig'); UI.sub.textContent = t('calibSub'); }
  else if (S.mode === 'over') {
    UI.big.textContent = t('overBig');
    UI.sub.textContent = t('overSub', { h: S.hits, s: S.shots, b: S.best });
  } else if (S.mode === 'play') { UI.sub.textContent = t(S.aimMode === 'pos' ? 'playSubPos' : 'playSub'); }
}

/* ---------------- 调试 ---------------- */
window.__G2 = {
  state: () => ({ mode: S.mode, time: S.time, score: S.score, hits: S.hits, shots: S.shots,
    aim: { x: +S.aimS.x.toFixed(3), y: +S.aimS.y.toFixed(3) },
    yaw: +S.yawS.toFixed(2), pitch: +S.pitchS.toFixed(2), gun: S.gun, pf: +(S.pFire || 0).toFixed(1), aimMode: S.aimMode, posS: { x: +S.posS.x.toFixed(4), y: +S.posS.y.toFixed(4) },
    snap: S.snap ? { s: +S.snap.start.toFixed(1), p: +S.snap.peak.toFixed(1) } : null, cool: +S.cool.toFixed(2),
    cal: S.cal, calIdx: S.calIdx, best: S.best,
    targets: S.targets.map(g => ({ x: +g.x.toFixed(3), y: +g.y.toFixed(3), r: +g.r.toFixed(3), hit: g.hit })) }),
  feed: (lm) => { hands = [lm]; },
  ready: () => !!(camReady && landmarker),
  start: startPlay, calibrate: startCalib, fire,
  spawnAt: (x, y, r) => { S.targets.push({ x, y, vx: 0, vy: 0, r: r || .05, hit: false, pop: 0, spin: 0 }); },
  clearTargets: () => { S.targets = []; },
  device: DEV,
  dbg: () => { const n = performance.now(); return { p0: pitchAt(n, 0), pa: pitchAt(n, 160), pb: pitchAt(n, 330), n: pitchHist.length, snap: S.snap }; },
  lang: (v) => { LANG = v === 'zh' ? 'zh' : 'en'; applyLang(); return LANG; },
  setMode: (m) => { S.aimMode = m === 'ang' ? 'ang' : 'pos'; angBuf.length = 0; posBuf.length = 0; pitchHist.length = 0; S.snap = null; if (UI.btnMode) UI.btnMode.textContent = S.aimMode === 'pos' ? t('modePos') : t('modeAng'); return S.aimMode; }
};

/* ---------------- 启动 ---------------- */
(async function boot() {
  resize();
  applyLang();
  await startCam();
  await startModel();
  requestAnimationFrame(loop);
})();
