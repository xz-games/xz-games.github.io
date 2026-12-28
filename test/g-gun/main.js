/* 指尖手枪 HAND GUN —— 摄像头手势瞄准/射击原型 v1
   玩法：手比成“枪”（食指伸出、其余收），指尖指到屏幕上哪里，红点就在哪里；
   手往上抖一下（抬枪口）＝开枪。目标会飘，打中加分。
   关键：摄像头与屏幕的相对位置各家不同，所以不求“设备型号”，改成 3 点校准，
   由玩家自己把“指尖在画面里的位置”对到“屏幕上的位置”，一次拟合就通吃所有设备。 */

const $ = (s) => document.querySelector(s);
const cv = $('#stage'), ctx = cv.getContext('2d'), video = $('#cam');
const UI = {
  big: $('#big'), sub: $('#sub'), stat: $('#stat'), hint: $('#hint'),
  sScore: $('#sScore'), sTime: $('#sTime'), bar: $('#bar > i'), camwrap: $('#camwrap'),
  btnPlay: $('#btnPlay'), btnCal: $('#btnCal'), btnStop: $('#btnStopCam'), center: $('#center'),
  err: $('#err'), note: $('#note'), camBadge: $('#cambadge'), tagline: $('#tagline'),
  lblScore: $('#lblScore'), lblTime: $('#lblTime'), lb: $('#langBtn')
};

/* ---------------- 语言 ---------------- */
const TXT = {
  en: {
    docTitle: 'Hand Gun — point with your finger, shoot with a flick',
    docDesc: 'A webcam shooting range: make a finger gun, aim it at the screen, flick your hand up to fire.',
    tagline: 'HAND GUN · CAMERA RANGE',
    hint: 'Make a finger gun and point it at the screen. Fire = flick your hand up, or snap your index finger down like a trigger',
    lblScore: 'HITS', lblTime: 'SEC',
    btnPlay: 'Start round', btnCal: 'Calibrate', btnStop: 'Camera off',
    note: 'The video is processed on your device only and never uploaded; hand tracking runs in your browser (MediaPipe).',
    badge: '● CAMERA ON',
    boot: 'Getting ready', camOn: 'Camera on', camOff: 'Camera off', camClosed: 'Camera off',
    loading: 'Loading model…', idle: 'Idle', seeHand: 'Hand ready', noHand: 'No hand', notGun: 'Make a finger gun',
    edge: 'Move back — hand at the edge',
    bigIdle: 'HAND GUN',
    subIdle: 'Point with a finger gun. The red dot is exactly where your fingertip points — the app works that out from the camera, not from what phone you own.',
    playSub: 'Point at a target. Shoot = flick your hand up, or snap your index finger down',
    calibBig: 'CALIBRATE',
    calibSub: 'Make a finger gun and hold the fingertip on the dot until it locks. Three dots: top-left, top-right, bottom-middle.',
    calibHold: 'Hold it still…',
    calibDone: 'Calibrated — now it knows your camera',
    calibNone: 'No calibration needed — the dot sits right on your fingertip',
    calCleared: 'Calibration cleared — the dot is back on your fingertip',
    startT: 'START',
    againT: 'PLAY AGAIN',
    startHint: 'aim here · flick up or pull your finger to fire',
    overBig: 'Time!',
    overSub: 'Hits {h} · shots {s} · best {b}',
    missAll: 'No hits yet — aim at a target and flick your hand up',
    langBtn: '中文',
    errCam: "Can't open the camera: {e}<br><br>It needs HTTPS or localhost, and permission to use the camera.",
    errModel: "The hand model didn't load (CDN blocked?):<br>{e}<br><br>You can still tap the screen to fire and drag to aim.",
    next: 'Again? Tap “Start round”'
  },
  zh: {
    docTitle: '指尖手枪 HAND GUN —— 用手指瞄准，抖一下开枪',
    docDesc: '摄像头打靶：比个手枪手势指向屏幕，手往上抖一下开枪。',
    tagline: '指尖手枪 · 摄像头靶场',
    hint: '比个手枪手势指向屏幕。开枪：手往上抖一下，或者食指往下一扣（像扣扳机）',
    lblScore: '命中', lblTime: '秒',
    btnPlay: '开始一轮', btnCal: '校准', btnStop: '关闭摄像头',
    note: '画面只在你自己的设备上算，不上传；手部识别在浏览器里跑（MediaPipe）。',
    badge: '● 摄像头使用中',
    boot: '准备中', camOn: '摄像头已开', camOff: '摄像头未开', camClosed: '摄像头已关闭',
    loading: '加载识别模型…', idle: '待机', seeHand: '看见手了', noHand: '没看到手', notGun: '比成手枪手势',
    edge: '往后退一点——手到画面边上了',
    bigIdle: '指尖手枪',
    subIdle: '比个手枪手势瞄准。红点就是你指尖指到的位置——它靠摄像头自己算，不管你是手机还是外接屏。',
    playSub: '对准目标。开枪：手往上抖一下，或食指往下一扣',
    calibBig: '校准',
    calibSub: '比成手枪，指尖按在红点上别动，等它收下。一共三个点：左上、右上、下方中间。',
    calibHold: '别动，正在收…',
    calibDone: '校准好了——它现在认识你的摄像头了',
    calibNone: '不用校准：红点就贴在你的指尖上',
    calCleared: '已清除校准 —— 红点又贴回你的指尖了',
    startT: '开始',
    againT: '再来一轮',
    startHint: '对准这里 · 抖一下或扣一下食指',
    overBig: '时间到',
    overSub: '命中 {h} · 开枪 {s} · 最好 {b}',
    missAll: '一发没中——先对准目标，再把手往上抖',
    langBtn: 'EN',
    errCam: '打不开摄像头：{e}<br><br>需要 HTTPS 或 localhost，并允许浏览器使用摄像头。',
    errModel: '手部识别模型没加载起来（可能是网络/CDN 被挡）：<br>{e}<br><br>还能点屏幕开枪、拖动瞄准。',
    next: '再来一轮？点「开始一轮」'
  }
};
let LANG = 'en';
try { if (localStorage.getItem('xzLang2') === 'zh') LANG = 'zh'; } catch (e) { }
function t(k, v) {
  let s = (TXT[LANG] && TXT[LANG][k] != null) ? TXT[LANG][k] : (TXT.en[k] != null ? TXT.en[k] : k);
  if (v) for (const key in v) s = s.split('{' + key + '}').join(v[key]);
  return s;
}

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

/* ---------------- 手势 → 枪 ---------------- */
const TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
const PIP = { thumb: 3, index: 6, middle: 10, ring: 14, pinky: 18 };
const MCP = { thumb: 2, index: 5, middle: 9, ring: 13, pinky: 17 };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
function extended(lm, name) {
  const w = lm[0], tip = lm[TIP[name]], pip = lm[PIP[name]], mcp = lm[MCP[name]];
  return d2(w, tip) > d2(w, pip) * 1.06 && d2(w, tip) > d2(w, mcp) * 1.22;
}
/* 手枪手：食指伸出，中指/无名指/小指收着 */
function handGun(lm) {
  if (!lm || lm.length < 21) return { ok: false };
  const f = {
    index: extended(lm, 'index'), middle: extended(lm, 'middle'),
    ring: extended(lm, 'ring'), pinky: extended(lm, 'pinky')
  };
  const ok = f.index && !f.middle && !f.ring && !f.pinky;
  const tip = lm[8], pip = lm[6];
  let dx = tip.x - pip.x, dy = tip.y - pip.y;
  const d = Math.hypot(dx, dy) || 1e-6;
  return { ok, tip, dir: { x: dx / d, y: dy / d }, f };
}

/* ---------------- 摄像头 + 模型 ---------------- */
let stream = null, landmarker = null, hands = [], lastDetect = 0, camReady = false, handSeenAt = 0;

async function startCam() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
    });
    video.srcObject = stream;
    await video.play();
    camReady = true;
    UI.stat.textContent = t('camOn');
    UI.btnStop.style.display = '';
    UI.camwrap.classList.remove('off');
  } catch (e) {
    showErr(t('errCam', { e: (e && e.message ? e.message : e) }));
  }
}
function stopCam() {
  try { if (stream) stream.getTracks().forEach(x => x.stop()); } catch (e) { }
  stream = null; video.srcObject = null; camReady = false; hands = []; hist.length = 0; tipBuf.length = 0;
  UI.stat.textContent = t('camClosed');
  UI.btnStop.style.display = 'none';
  UI.camwrap.classList.add('off');
}
async function startModel() {
  UI.stat.textContent = t('loading');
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
    UI.stat.textContent = camReady ? t('idle') : t('camOff');
  } catch (e) {
    UI.stat.textContent = t('camOff');
    showErr(t('errModel', { e: String(e && e.message || e).slice(0, 200) }));
  }
}
function showErr(html) { UI.err.innerHTML = html; UI.err.style.display = 'block'; }

/* ---------------- 校准 / 映射 ---------------- */
const CAL_MARKS = [{ x: .2, y: .26 }, { x: .8, y: .30 }, { x: .5, y: .78 }];
const CAL_KEY = 'xg.gun.cal.v2';   /* v2：默认改成「红点贴在指尖上」，旧版拟合全部作废 */

function loadCal() {
  try { const o = JSON.parse(localStorage.getItem(CAL_KEY) || 'null'); if (o && isFinite(o.ax) && isFinite(o.bx)) return o; } catch (e) { }
  return null;
}
function saveCal(c) { try { localStorage.setItem(CAL_KEY, JSON.stringify(c)); } catch (e) { } }
function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
/* 背景画面是「铺满 + 镜像」画的：把摄像头里的点按同一套变换搬到屏幕上，
   红点就会正好压在你画面里的指尖上（不是另算一套坐标）。 */
function overlayMap(cx, cy) {
  const vw = video.videoWidth || 4, vh = video.videoHeight || 3;
  const scale = Math.max(W / vw, H / vh);
  const dw = vw * scale, dh = vh * scale;
  const sx = W - ((W - dw) / 2 + cx * dw);      /* 镜像 */
  const sy = (H - dh) / 2 + cy * dh;
  return { x: clamp01(sx / W), y: clamp01(sy / H) };
}
function mapAim(cx, cy) {
  const c = S.cal;
  if (!c) return overlayMap(cx, cy);
  return { x: clamp01(c.ax * cx + c.bx), y: clamp01(c.ay * cy + c.by) };
}
function fitCal(pts) {
  const n = pts.length;
  const fit = (k1, k2) => {
    let sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const p of pts) { const a = p[k1], b = p[k2]; sx += a; sy += b; sxx += a * a; sxy += a * b; }
    const den = n * sxx - sx * sx;
    if (Math.abs(den) < 1e-9) return { a: 1, b: 0 };
    const a = (n * sxy - sx * sy) / den, b = (sy - a * sx) / n;
    if (!isFinite(a) || !isFinite(b) || Math.abs(a) < 0.12 || Math.abs(a) > 9) return { a: 1, b: 0 };
    return { a, b };
  };
  const X = fit('cx', 'tx'), Y = fit('cy', 'ty');
  return { ax: X.a, bx: X.b, ay: Y.a, by: Y.b };
}

/* ---------------- 状态 ---------------- */
const S = {
  mode: 'idle',        /* idle | calib | play | over */
  time: 30, score: 0, shots: 0, hits: 0, best: 0,
  aim: { x: .5, y: .5 }, aimS: { x: .5, y: .5 },
  cool: 0, flash: 0, recoil: 0,
  calIdx: 0, calHold: 0, calHoldFrom: null, calDraft: [],
  cal: loadCal(),
  targets: [], shootAt: null, gunOk: false, atEdge: false, dbg: []
};
try { S.best = parseInt(localStorage.getItem('xg.gun.best') || '0', 10) || 0; } catch (e) { }

/* 指尖轨迹（屏幕归一化坐标），用来识别“往上一抖” */
const hist = [];
function pushHist(now, p) {
  hist.push({ t: now, x: p.x, y: p.y });
  while (hist.length && now - hist[0].t > 420) hist.shift();
}
/* ---------------- 开枪判定 ----------------
   三条路任意一条成立就开火，都是「想开枪」的自然动作：
   ① 抬手：一帧之内指尖往上一跳（1.8% 屏高以上）—— 最快、跟帧率无关；
   ② 抬手：250ms 内整体抬了 2.2% 屏高，而且方向是往上不是横扫；
   ③ 扣扳机：食指快速弯下去（指尖到手腕的距离相对食指根缩短 30%）。
   判定用没平滑过的原始指尖，不然轻轻一抖会被中值+平滑吃掉。 */
const rawHist = [], restHist = [];
/* 识别偶尔会「跳点」：指尖突然跑到别处，再一帧跳回真指尖。
   跳回来的那一下是往上的，以前就被当成「抬枪」→ 误开火。
   所以先做一次合理性闸：一帧移动超过 16% 屏宽 = 不可能是手在动，直接丢掉这一帧，
   并在 200ms 内不许开火，等它稳回真指尖。 */
let lastGoodRaw = null, glitchUntil = 0;
/* 开枪判定看的是**手腕**（lm[0]）在屏幕上的位置，不是指尖。
   原因：手侧着的时候，手腕只要稍微转一下，指尖在画面里就会跑出很大一段（指尖离手腕远），
   以前就把这种「转手」当成「抬手」了。手腕是转轴，转手时它几乎不动，
   而真要抬手（整只手往上冲）手腕一定跟着上去。 */
function pushRaw(now, tip, wrist, q) {
  if (lastGoodRaw) {
    const d = Math.max(Math.hypot(tip.x - lastGoodRaw.x, tip.y - lastGoodRaw.y),
      Math.hypot(wrist.x - lastGoodRaw.wx, wrist.y - lastGoodRaw.wy));
    if (d > .16) {
      glitchUntil = now + 220;
      lastGoodRaw = null;          /* 重新锚定，下一帧当新的起点 */
      return;
    }
  }
  lastGoodRaw = { t: now, x: tip.x, y: tip.y, wx: wrist.x, wy: wrist.y };
  rawHist.push({ t: now, x: tip.x, y: tip.y, wx: wrist.x, wy: wrist.y, q });
  restHist.push({ t: now, x: wrist.x, y: wrist.y });
  while (rawHist.length && now - rawHist[0].t > 420) rawHist.shift();
  while (restHist.length && now - restHist[0].t > 900) restHist.shift();
}
let noFlickUntil = 0;   /* 扣扳机开完枪后，把「食指伸直回位」那一下屏蔽掉 */
function resetRaw() { rawHist.length = 0; restHist.length = 0; lastGoodRaw = null; glitchUntil = 0; }
function medOf2(arr) { const s = arr.slice().sort((a, b) => a - b); return s[s.length >> 1]; }
/* 抬手 = 从「手停着的地方」往上抬一截。
   关键是「起点必须是手真正停留的位置」：最近 0.8 秒里手停在哪（中位数），
   跟这次抬起来的起点差不多，才算真的抬手。
   识别跳点再跳回原位时，起点是那个错点，而手停着的地方是真指尖，两者差很远 → 不开火。 */
function flickUp(now) {
  if (now < noFlickUntil) return false;
  if (rawHist.length < 4) return false;
  const n = rawHist.length;
  const last = rawHist[n - 1];
  /* 找这次抬枪的起点：最近 230ms 里、比当前位置低（y 更大）至少 2.2% 的那个点。
     时间窗故意短：慢慢抬手 1 秒才升 2% 这种情况，230ms 内只升了 0.5% → 不算开枪。
     真要开枪（抖一下）2% 以上基本都在 100ms 内完成。 */
  const lastY = last.wy;
  let from = null;
  for (let i = n - 1; i >= 0; i--) {
    const b = rawHist[i];
    if (now - b.t > 230) break;
    if (b.wy - lastY >= .022) { from = b; break; }
  }
  if (!from) {
    /* 幅度够大（5%）的抬升，给到 420ms 也算 */
    for (let i = n - 1; i >= 0; i--) {
      const b = rawHist[i];
      if (now - b.t > 420) break;
      if (b.wy - lastY >= .05) { from = b; break; }
    }
  }
  if (!from) return false;
  /* 速度也要够：抬升速度得快过 11.5% 屏高/秒（慢慢把手抬起来不在这个量级） */
  const dtf = Math.max(.05, (last.t - from.t) / 1000);
  if ((last.wy - from.wy) / dtf > -.115) return false;
  /* 起点得是「刚才手停着的地方」 */
  const ys = [], xs = [];
  for (const b of restHist) {
    if (now - b.t > 800) continue;
    ys.push(b.y); xs.push(b.x);
  }
  if (ys.length < 6) return false;
  if (Math.abs(from.wy - medOf2(ys)) > .016) return false;
  /* 抬枪前那一瞬间手得是停住的：不然「手指从弯变直」这种回位动作会被当成抬手 */
  const pre = [];
  for (const b of restHist) { const d = from.t - b.t; if (d >= 0 && d <= 260) pre.push(b.y); }
  if (pre.length >= 4 && (Math.max.apply(null, pre) - Math.min.apply(null, pre)) > .012) return false;
  /* 手指在屈伸的时候（比如扣完扳机把食指伸直）指尖也会往上走，但那不是「抬手」 */
  let qLo = 9, qHi = 0;
  for (const b of rawHist) {
    if (now - b.t > 420) continue;
    if (b.q < qLo) qLo = b.q;
    if (b.q > qHi) qHi = b.q;
  }
  if (qHi - qLo > .5) return false;
  let qOld = null;
  for (let i = n - 1; i >= 0; i--) { if (now - rawHist[i].t >= 190) { qOld = rawHist[i].q; break; } }
  if (qOld != null && Math.abs(last.q - qOld) > .6) return false;
  /* 是往上，不是横扫 */
  const restX = medOf2(xs);
  if (Math.abs(last.wx - restX) > Math.abs(last.wy - from.wy) * 1.7) return false;
  return true;
}
/* 扣扳机：跟 0.2 秒前比，食指「一下子」弯了才算（慢慢把手指收起来不算） */
function triggerPull(now) {
  if (rawHist.length < 3) return false;
  const last = rawHist[rawHist.length - 1];
  let old = null;
  for (let i = rawHist.length - 1; i >= 0; i--) {
    if (now - rawHist[i].t >= 190) { old = rawHist[i]; break; }
  }
  if (!old || old === last) return false;
  if (last.y - old.y < -.008) return false;      /* 指尖在往上跑 = 是把手指伸直，不是扣 */
  return old.q > .9 && last.q < old.q * .72 && (old.q - last.q) > .4;
}
function fireIntent(now) { if (now < glitchUntil) return false; return flickUp(now) || triggerPull(now); }

/* ---- 抗抖：5 帧中值（压住单帧跳点）→ 自适应平滑（动得大跟得快）+ 死区 ---- */
const tipBuf = [];
function medOf(a) { const s = a.slice().sort((p, q) => p - q); return s[s.length >> 1]; }
function smoothTip(cx, cy) {
  tipBuf.push({ x: cx, y: cy });
  while (tipBuf.length > 5) tipBuf.shift();
  return { x: medOf(tipBuf.map(p => p.x)), y: medOf(tipBuf.map(p => p.y)) };
}
function followAim(m) {
  const dx = m.x - S.aimS.x, dy = m.y - S.aimS.y;
  const d = Math.hypot(dx, dy);
  if (d < .0035) return;                                  /* 这点抖就是手在呼吸，准星不动 */
  const k = Math.min(1, .16 + d * 4.5);
  S.aimS.x += dx * k; S.aimS.y += dy * k;
}

/* ---------------- 目标 ---------------- */
function spawn() {
  S.targets.push({
    x: .18 + Math.random() * .64, y: .16 + Math.random() * .46,
    vx: (Math.random() * 2 - 1) * .055, vy: (Math.random() * 2 - 1) * .035,
    r: .042 + Math.random() * .022, pop: 0, hit: false, born: performance.now()
  });
}
function resetTargets() {
  S.targets = [];
  for (let i = 0; i < 3; i++) spawn();
}
function updateTargets(dt) {
  for (const g of S.targets) {
    if (g.hit) { g.pop += dt * 3.4; continue; }
    g.x += g.vx * dt; g.y += g.vy * dt;
    if (g.x < g.r + .03) { g.x = g.r + .03; g.vx = Math.abs(g.vx); }
    if (g.x > .97 - g.r) { g.x = .97 - g.r; g.vx = -Math.abs(g.vx); }
    if (g.y < .10 + g.r) { g.y = .10 + g.r; g.vy = Math.abs(g.vy); }
    if (g.y > .74 - g.r) { g.y = .74 - g.r; g.vy = -Math.abs(g.vy); }
  }
  S.targets = S.targets.filter(g => !(g.hit && g.pop > 1));
  while (S.targets.filter(g => !g.hit).length < 3) spawn();
}

/* ---------------- 开火 ---------------- */
function fire() {
  if (S.mode !== 'play' || S.cool > 0) return false;
  S.cool = .24; S.flash = .12; S.recoil = 1; S.shots++; resetRaw();   /* 开完一枪重置判定轨迹，避免连发 */
  const ax = S.aimS.x, ay = S.aimS.y;
  let hit = null;
  for (const g of S.targets) {
    if (g.hit) continue;
    if (Math.hypot(g.x - ax, g.y - ay) < g.r + .012) { hit = g; break; }
  }
  if (hit) { hit.hit = true; S.hits++; S.score++; }
  S.shootAt = { x: ax, y: ay, t: 0, hit: !!hit };
  return !!hit;
}

/* ---------------- 屏幕上的「开始」靶 ---------------- */
/* 开始不用按按钮：屏幕上有个靶，对着它开一枪（或者点它）就开一轮 */
const START = { x: .5, y: .69, r: .11 };   /* r 相对 min(W,H) */
function startCircle() {
  const r = Math.max(58, Math.min(118, Math.min(W, H) * START.r));
  return { x: START.x * W, y: START.y * H, r: r };
}
function hitStart(ax, ay) {
  const c = startCircle();
  return Math.hypot(ax * W - c.x, ay * H - c.y) <= c.r + 14;
}
/* 抬枪开枪时准星已经往上飞了一截，所以按「抬枪之前」的准星位置判命中 */
function aimBack(ms) {
  if (!hist.length) return { x: S.aimS.x, y: S.aimS.y };
  const last = hist[hist.length - 1];
  for (let i = hist.length - 1; i >= 0; i--) {
    if (last.t - hist[i].t >= ms) return { x: hist[i].x, y: hist[i].y };
  }
  return { x: hist[0].x, y: hist[0].y };
}
function shootStart(px, py) {
  const ax = (px == null) ? aimBack(170) : { x: px, y: py };
  const hit = hitStart(ax.x, ax.y);
  S.flash = .12;
  if (hit) { S.shootAt = { x: ax.x, y: ax.y, t: 0, hit: true }; startPlay(); }
  else S.shootAt = { x: ax.x, y: ax.y, t: 0, hit: false };
  return hit;
}

/* ---------------- 主循环 ---------------- */
let last = performance.now();
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (landmarker && camReady && video.readyState >= 2 && now - lastDetect > 45) {
    lastDetect = now;
    try {
      const res = landmarker.detectForVideo(video, now);
      if (!(window.__GUN && window.__GUN.lockHands)) hands = res && res.landmarks && res.landmarks.length ? res.landmarks : [];
      if (hands.length) handSeenAt = now;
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
  S.recoil = Math.max(0, S.recoil - dt * 6);
  UI.sScore.textContent = S.score;
  UI.sTime.textContent = Math.max(0, Math.ceil(S.time));
  UI.bar.style.width = (S.mode === 'play' ? (S.time / 30 * 100) : 0) + '%';
  draw(dt);
  requestAnimationFrame(loop);
}

function readHand(now) {
  const lm = window.__GUN && window.__GUN.fakeHand ? window.__GUN.fakeHand() : hands[0];
  const g = handGun(lm);
  S.gunOk = !!(g.ok);
  if (!lm) { S.atEdge = false; hist.length = 0; tipBuf.length = 0; resetRaw(); return; }
  const edge = g.tip.x < .03 || g.tip.x > .97 || g.tip.y < .03 || g.tip.y > .97;
  S.atEdge = edge;

  /* 原始指尖（不平滑）：映射到屏幕，用于「开始靶」和枪口方向；手腕单独映射一份给开枪判定 */
  const rawM = mapAim(g.tip.x, g.tip.y);
  const w0 = lm[0], m5 = lm[5], t8 = lm[8];
  const rawW = mapAim(w0.x, w0.y);
  const dw = Math.max(1e-4, Math.hypot(m5.x - w0.x, m5.y - w0.y));
  const q = Math.hypot(t8.x - w0.x, t8.y - w0.y) / dw;   /* 食指伸得越直越大；扣下去就变小 */
  pushRaw(now, rawM, rawW, q);

  const tip = smoothTip(g.tip.x, g.tip.y);      /* 中值后的指尖（摄像头坐标） */
  const m = mapAim(tip.x, tip.y);               /* 映射到屏幕 */
  S.aimMed = m;
  followAim(m);                                 /* 准星只跟着真实移动走 */
  S.aim = { x: S.aimS.x, y: S.aimS.y };
  pushHist(now, m);                             /* 开始靶判定要看「抬枪之前」的准星 */

  if (S.mode === 'calib' && S.calIdx < CAL_MARKS.length) {
    const mark = CAL_MARKS[S.calIdx];
    const d = Math.hypot(tip.x - (S.calHoldFrom ? S.calHoldFrom.x : tip.x),
      tip.y - (S.calHoldFrom ? S.calHoldFrom.y : tip.y));
    if (!S.calHoldFrom) S.calHoldFrom = { x: tip.x, y: tip.y };
    if (d > .02) { S.calHoldFrom = { x: tip.x, y: tip.y }; S.calHold = 0; }
    else S.calHold += 1 / 60;
    if (S.calHold >= .7) {
      S.calDraft.push({ cx: tip.x, cy: tip.y, tx: mark.x, ty: mark.y });
      S.calIdx++; S.calHold = 0; S.calHoldFrom = null;
      if (S.calIdx >= CAL_MARKS.length) {
        S.cal = fitCal(S.calDraft); saveCal(S.cal);
        const a = mapAim(tip.x, tip.y);
        S.aimS = { x: a.x, y: a.y };
        S.mode = 'idle'; toIdleText(); startPlay();
      }
    }
    return;
  }

  /* 手在画面里就能开火（不再要求摆出完美的「手枪」姿势），这样不会因为姿势差一点就开不出枪 */
  if (S.mode === 'play' && S.cool <= 0) {
    const why = flickUp(now) ? 'flick' : (triggerPull(now) ? 'pull' : '');
    if (why) { S.why = why; if (why === 'pull') noFlickUntil = now + 700; fire(); if (S.dbg.length > 30) S.dbg.shift(); S.dbg.push({t: Math.round(now % 100000), why, q: +(rawHist.length ? rawHist[rawHist.length - 1].q : -1).toFixed(2), n: rawHist.length}); return; }
  }
  /* 待机 / 一轮结束：对着屏幕上的「开始」靶开一枪就开打 */
  if ((S.mode === 'idle' || S.mode === 'over') && S.cool <= 0 && fireIntent(now)) shootStart();
}

/* ---------------- 轮次 ---------------- */
function startPlay() {
  S.mode = 'play'; S.time = 30; S.score = 0; S.shots = 0; S.hits = 0; S.cool = .5;
  S.aimS = { x: S.aim.x, y: S.aim.y };
  S.shootAt = null; hist.length = 0; resetTargets();
  UI.center.style.opacity = '0';
  UI.big.textContent = '';
  UI.sub.textContent = S.cal ? t('playSub') : t('calibNone');
  UI.btnPlay.disabled = true;
  UI.btnPlay.textContent = t('btnPlay');
}
function endRound() {
  S.mode = 'over';
  UI.center.style.opacity = '1';
  if (S.score > S.best) { S.best = S.score; try { localStorage.setItem('xg.gun.best', String(S.best)); } catch (e) { } }
  UI.big.textContent = t('overBig');
  UI.sub.textContent = t('overSub', { h: S.hits, s: S.shots, b: S.best });
  UI.btnPlay.disabled = false;
}
function toIdleText() {
  UI.btnPlay.disabled = false;
  UI.center.style.opacity = '1';
  UI.big.textContent = t('bigIdle');
  UI.sub.textContent = S.cal ? t('subIdle') : t('calibNone');
}

/* ---------------- 绘制 ---------------- */
function draw(dt) {
  ctx.clearRect(0, 0, W, H);
  const vw = video.videoWidth, vh = video.videoHeight;
  if (camReady && vw) {
    const scale = Math.max(W / vw, H / vh);
    const dw = vw * scale, dh = vh * scale;
    ctx.save();
    ctx.translate(W, 0); ctx.scale(-1, 1);
    ctx.globalAlpha = .5;
    ctx.drawImage(video, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
    const gr = ctx.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, 'rgba(8,9,12,.80)');
    gr.addColorStop(.55, 'rgba(8,9,12,.45)');
    gr.addColorStop(1, 'rgba(8,9,12,.86)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = '#0b0d10'; ctx.fillRect(0, 0, W, H);
  }

  if (S.mode === 'play' || S.mode === 'over') drawTargets();
  if (S.mode === 'calib') drawCalib();
  if (S.mode === 'idle' || S.mode === 'over') drawStartTarget();
  drawAim();

  if (S.shootAt) {
    S.shootAt.t += dt;
    if (S.shootAt.t > .3) S.shootAt = null;
  }
}

function drawTargets() {
  for (const g of S.targets) {
    const x = g.x * W, y = g.y * H, r = g.r * Math.min(W, H) * 1.05;
    if (g.hit) {
      const k = Math.min(1, g.pop), rr = r * (1 + k * .9);
      ctx.globalAlpha = 1 - k;
      ctx.strokeStyle = 'rgba(255,95,77,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.stroke();
      ctx.globalAlpha = 1;
      continue;
    }
    ctx.save();
    ctx.shadowColor = 'rgba(255,179,71,.35)'; ctx.shadowBlur = 16;
    ctx.fillStyle = 'rgba(24,18,12,.55)'; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.fill();
    ctx.shadowBlur = 0;
    const rings = 4;
    for (let i = rings; i >= 1; i--) {
      ctx.beginPath(); ctx.arc(x, y, r * i / rings, 0, 6.283);
      ctx.fillStyle = i % 2 ? 'rgba(255,214,170,.16)' : 'rgba(255,95,77,.28)';
      ctx.fill();
    }
    ctx.beginPath(); ctx.arc(x, y, r * .18, 0, 6.283); ctx.fillStyle = 'rgba(255,95,77,.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,214,170,.35)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 6.283); ctx.stroke();
    ctx.restore();
  }
}

function drawStartTarget() {
  const c = startCircle();
  const pulse = .5 + .5 * Math.sin(performance.now() / 1000 * 2.6);
  ctx.save();
  ctx.translate(c.x, c.y);
  const g = ctx.createRadialGradient(0, 0, c.r * .2, 0, 0, c.r * 1.7);
  g.addColorStop(0, 'rgba(255,179,71,' + (.16 + .12 * pulse).toFixed(3) + ')');
  g.addColorStop(1, 'rgba(255,179,71,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, c.r * 1.7, 0, 6.283); ctx.fill();

  ctx.strokeStyle = 'rgba(255,214,170,.85)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 0, c.r, 0, 6.283); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,95,77,.62)'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.arc(0, 0, c.r * .78, 0, 6.283); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, c.r * .55, 0, 6.283); ctx.stroke();
  ctx.fillStyle = 'rgba(255,95,77,' + (.45 + .4 * pulse).toFixed(3) + ')';
  ctx.beginPath(); ctx.arc(0, 0, c.r * .2, 0, 6.283); ctx.fill();

  /* 四条刻度，看着像靶纸 */
  ctx.strokeStyle = 'rgba(255,214,170,.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * (c.r + 5), Math.sin(a) * (c.r + 5));
    ctx.lineTo(Math.cos(a) * (c.r + 15), Math.sin(a) * (c.r + 15));
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,236,214,.96)';
  ctx.font = '700 15px ui-monospace,monospace';
  ctx.fillText(S.mode === 'over' ? t('againT') : t('startT'), 0, c.r + 30);
  ctx.fillStyle = 'rgba(255,179,71,.8)';
  ctx.font = '600 11px ui-monospace,monospace';
  ctx.fillText(t('startHint'), 0, c.r + 49);
  ctx.restore();
}

function drawAim() {
  const x = S.aimS.x * W, y = S.aimS.y * H;
  const rec = S.recoil;
  ctx.save();
  ctx.globalAlpha = S.gunOk ? 1 : .45;
  if (S.atEdge) {
    ctx.fillStyle = 'rgba(255,179,71,.9)';
    ctx.font = '600 12px ui-monospace,monospace';
    ctx.textAlign = 'center';
    ctx.fillText(t('edge'), W / 2, H * .47);
  }
  /* 射线 */
  ctx.strokeStyle = 'rgba(255,95,77,.16)'; ctx.lineWidth = 1;
  ctx.setLineDash([6, 8]);
  ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x, y); ctx.stroke();
  ctx.setLineDash([]);
  /* 准星 */
  const rr = 15 + rec * 9;
  ctx.strokeStyle = 'rgba(255,95,77,.75)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(x, y, rr, 0, 6.283); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - rr - 8, y); ctx.lineTo(x - rr + 2, y);
  ctx.moveTo(x + rr - 2, y); ctx.lineTo(x + rr + 8, y);
  ctx.moveTo(x, y - rr - 8); ctx.lineTo(x, y - rr + 2);
  ctx.moveTo(x, y + rr - 2); ctx.lineTo(x, y + rr + 8);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,95,77,.98)';
  ctx.beginPath(); ctx.arc(x, y, 3.2 + rec * 2, 0, 6.283); ctx.fill();

  if (S.flash > 0) {
    const k = 1 - S.flash / .12;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = 'rgba(255,214,120,.9)';
    ctx.beginPath(); ctx.arc(x, y, 9 + k * 22, 0, 6.283); ctx.fill();
  }
  if (S.shootAt) {
    const k = Math.min(1, S.shootAt.t / .3);
    ctx.globalAlpha = 1 - k;
    ctx.strokeStyle = S.shootAt.hit ? 'rgba(127,224,176,.95)' : 'rgba(255,95,77,.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(S.shootAt.x * W, S.shootAt.y * H, 18 + k * 26, 0, 6.283);
    ctx.stroke();
  }
  ctx.restore();
}

function drawCalib() {
  const mark = CAL_MARKS[Math.min(S.calIdx, CAL_MARKS.length - 1)];
  const x = mark.x * W, y = mark.y * H;
  ctx.save();
  ctx.fillStyle = 'rgba(255,179,71,.18)'; ctx.beginPath(); ctx.arc(x, y, 44, 0, 6.283); ctx.fill();
  ctx.strokeStyle = 'rgba(255,179,71,.55)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y, 44, 0, 6.283); ctx.stroke();
  const p = Math.min(1, S.calHold / .7);
  ctx.strokeStyle = 'rgba(127,224,176,.95)'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(x, y, 44, -Math.PI / 2, -Math.PI / 2 + p * 6.283); ctx.stroke();
  ctx.fillStyle = 'rgba(255,179,71,.95)';
  ctx.beginPath(); ctx.arc(x, y, 6, 0, 6.283); ctx.fill();
  ctx.fillStyle = 'rgba(241,236,228,.8)';
  ctx.font = '600 12px ui-monospace,monospace'; ctx.textAlign = 'center';
  ctx.fillText((S.calIdx + 1) + ' / ' + CAL_MARKS.length, x, y + 66);
  if (S.calHold > .12) {
    ctx.fillStyle = 'rgba(127,224,176,.9)';
    ctx.fillText(t('calibHold'), x, y - 60);
  }
  ctx.restore();
}

/* ---------------- 交互 ---------------- */
function startCalib() {
  S.mode = 'calib'; S.calIdx = 0; S.calHold = 0; S.calHoldFrom = null; S.calDraft = [];
  UI.big.textContent = t('calibBig');
  UI.sub.textContent = t('calibSub');
  UI.btnPlay.disabled = true;
}
function clearCal() {
  S.cal = null;
  try { localStorage.removeItem(CAL_KEY); } catch (e) { }
  if (S.mode === 'calib') S.mode = 'idle';
  toIdleText();
  UI.sub.textContent = t('calCleared');
}

UI.btnPlay.onclick = () => { if (S.mode !== 'play') { if (!camReady || !landmarker) { UI.sub.textContent = t('loading'); return; } startPlay(); } };
/* 短按 = 校准；长按 0.7 秒 = 清除校准（回到「红点贴指尖」） */
let calHoldT = 0, calWasHold = false;
UI.btnCal.addEventListener('pointerdown', () => {
  calHoldT = setTimeout(() => { calHoldT = 0; calWasHold = true; clearCal(); }, 700);
});
['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => {
  UI.btnCal.addEventListener(ev, () => { if (calHoldT) { clearTimeout(calHoldT); calHoldT = 0; } });
});
UI.btnCal.onclick = () => { if (calWasHold) { calWasHold = false; return; } startCalib(); };
UI.btnStop.onclick = () => stopCam();
$('#langBtn').onclick = () => {
  LANG = LANG === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem('xzLang2', LANG); } catch (e) { }
  applyLang();
};
cv.addEventListener('pointerdown', (e) => {
  const p = { x: e.clientX / window.innerWidth, y: e.clientY / window.innerHeight };
  if (S.mode === 'play') {
    /* 没摄像头/没手时也能玩：点哪打哪 */
    S.aimS = p;
    fire();
    return;
  }
  /* 待机 / 结束：点屏幕上的「开始」靶就开始（没摄像头也能点） */
  if (S.mode === 'idle' || S.mode === 'over') { S.aimS = p; shootStart(p.x, p.y); }
});

function applyLang() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';
  document.title = t('docTitle');
  const md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute('content', t('docDesc'));
  UI.tagline.textContent = t('tagline');
  UI.hint.textContent = t('hint');
  UI.lblScore.textContent = t('lblScore');
  UI.lblTime.textContent = t('lblTime');
  UI.note.textContent = t('note');
  UI.camBadge.textContent = t('badge');
  UI.btnCal.textContent = t('btnCal');
  UI.btnPlay.textContent = t('btnPlay');
  UI.btnStop.textContent = t('btnStop');
  UI.lb.textContent = t('langBtn');
  if (S.mode === 'idle') { UI.btnPlay.textContent = t('btnPlay'); toIdleText(); }
  if (S.mode === 'calib') { UI.big.textContent = t('calibBig'); UI.sub.textContent = t('calibSub'); }
  if (S.mode === 'over') {
    UI.big.textContent = t('overBig');
    UI.sub.textContent = t('overSub', { h: S.hits, s: S.shots, b: S.best });
  }
}

/* 状态行（每帧刷，但只在文字变化时写 DOM） */
let lastStat = '';
function tickStat() {
  let s;
  if (!camReady) s = t('camOff');
  else if (!landmarker) s = t('loading');
  else if (S.mode === 'play') s = S.gunOk ? t('seeHand') : (hands.length ? t('notGun') : t('noHand'));
  else s = hands.length ? (S.gunOk ? t('seeHand') : t('notGun')) : t('noHand');
  if (s !== lastStat) { lastStat = s; UI.stat.textContent = s; }
}

/* ---------------- 调试口 ---------------- */
window.__GUN = {
  state: () => ({ mode: S.mode, time: S.time, score: S.score, hits: S.hits, shots: S.shots,
    aim: { x: +S.aimS.x.toFixed(3), y: +S.aimS.y.toFixed(3) }, gunOk: S.gunOk,
    cal: S.cal, calIdx: S.calIdx, best: S.best, dbg: S.dbg, why: S.why || '', targets: S.targets.map(g => ({ x: g.x, y: g.y, r: g.r, hit: g.hit })) }),
  feed: (lm) => { hands = [lm]; handSeenAt = performance.now(); },
  ready: () => !!(camReady && landmarker),
  start: startPlay, calibrate: startCalib, fire,
  setHand: (fn) => { window.__GUN.fakeHand = fn; },
  spawnAt: (x, y, r) => { S.targets.push({ x, y, vx: 0, vy: 0, r: r || .05, pop: 0, hit: false, born: performance.now() }); },
  startCircle: () => startCircle(),
  shootStart: (x, y) => shootStart(x, y),
  aimAt: (x, y) => { S.aimS = { x, y }; },
  intent: () => ({ flick: flickUp(performance.now()), pull: triggerPull(performance.now()) }),
  clearTargets: () => { S.targets = []; },
  setTime: (v) => { S.time = v; },
  lang: (v) => { LANG = v === 'zh' ? 'zh' : 'en'; applyLang(); return LANG; }
};

/* ---------------- 启动 ---------------- */
(async function boot() {
  resize();
  applyLang();
  setInterval(tickStat, 200);
  requestAnimationFrame(loop);      /* 先跑起来：模型慢/加载失败也不影响画面 */
  await startCam();
  await startModel();
})();
