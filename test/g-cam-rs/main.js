/* 掌心对决 PALM DUEL —— 摄像头读手的石头剪刀布
   思路：MediaPipe HandLandmarker 给 21 个手部关键点 → 算每根手指伸直度 → 判拳/掌/剪；
   出拳前（倒数 3 秒）持续采样，用它猜你「要出什么」，再决定我出什么。
   v1 */
const $ = (s) => document.querySelector(s);
const cv = $('#stage'), ctx = cv.getContext('2d');
const video = $('#cam');
const UI = {
  big: $('#big'), sub: $('#sub'), taunt: $('#taunt'), stat: $('#stat'),
  sYou: $('#sYou'), sAi: $('#sAi'), bar: $('#bar > i'), hud: $('#hud'),
  btnStart: $('#btnStart'), btnCam: $('#btnCam'), err: $('#err'), hint: $('#hint')
};

const GEST = { rock: '石头', paper: '布', scissors: '剪刀', unknown: '—' };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };   // key 赢 value
const COUNTER = { rock: 'paper', paper: 'scissors', scissors: 'rock' };

/* ---------------- 画布 ---------------- */
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize); resize();

/* ---------------- 手部 → 手势 ---------------- */
const TIP = { thumb: 4, index: 8, middle: 12, ring: 16, pinky: 20 };
const PIP = { thumb: 3, index: 6, middle: 10, ring: 14, pinky: 18 };
const MCP = { thumb: 2, index: 5, middle: 9, ring: 13, pinky: 17 };
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function fingerExtended(lm, name) {
  const w = lm[0], tip = lm[TIP[name]], pip = lm[PIP[name]], mcp = lm[MCP[name]];
  const dTip = d2(w, tip), dPip = d2(w, pip), dMcp = d2(w, mcp);
  /* 伸直 = 指尖明显比第二关节更远离手腕，且明显超出掌指关节 */
  return dTip > dPip * 1.06 && dTip > dMcp * 1.22;
}

/* 返回 {g, conf, fingers:[bool x5], openness} */
function classify(lm) {
  if (!lm || lm.length < 21) return { g: 'unknown', conf: 0, fingers: [], openness: 0 };
  const f = {
    thumb: fingerExtended(lm, 'thumb'),
    index: fingerExtended(lm, 'index'),
    middle: fingerExtended(lm, 'middle'),
    ring: fingerExtended(lm, 'ring'),
    pinky: fingerExtended(lm, 'pinky')
  };
  const four = ['index', 'middle', 'ring', 'pinky'];
  const n = four.filter(k => f[k]).length;
  const palm = d2(lm[0], lm[9]) || 1e-6;
  const openness = Math.min(1.5, n + (f.thumb ? .5 : 0)) / 4.5;
  let g = 'unknown', conf = 0;
  if (n === 0 && !f.thumb) g = 'rock';
  else if (n === 0 && f.thumb) g = 'rock';
  else if (n >= 4) g = 'paper';
  else if (n === 2 && f.index && f.middle) g = 'scissors';
  else if (n === 2 && f.ring && f.pinky) g = 'scissors';   /* 手背朝镜头时 */
  else if (n === 1 && f.index) g = 'unknown';              /* 指人，不算数 */
  if (g !== 'unknown') {
    const margin = openMargin(lm, palm, g);
    conf = Math.max(.35, Math.min(1, margin));
  }
  return { g, conf, fingers: four.map(k => f[k]), thumb: f.thumb, openness };
}
/* 指尖离掌心的“张开程度”，用来给置信度打分（越舒展越确定） */
function openMargin(lm, palm, g) {
  const c = lm[9];
  const tips = g === 'paper' ? [8, 12, 16, 20] : g === 'scissors' ? [8, 12] : [];
  if (!tips.length) return .9;
  let s = 0;
  for (const t of tips) s += d2(c, lm[t]) / palm;
  return Math.min(1, (s / tips.length) / 1.7);
}

/* ---------------- 摄像头 + 识别 ---------------- */
let stream = null, landmarker = null, hands = [], lastDetect = 0, camReady = false, modelErr = null;
let handSeenAt = 0;

async function startCam() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
    });
    video.srcObject = stream;
    await video.play();
    camReady = true;
    UI.stat.textContent = '摄像头已开';
    UI.btnCam.disabled = true;
  } catch (e) {
    showErr('打不开摄像头：' + (e && e.message ? e.message : e) +
      '<br><br>需要 HTTPS 或 localhost，并允许浏览器使用摄像头。');
  }
}

async function startModel() {
  UI.stat.textContent = '加载识别模型…';
  UI.sub.textContent = '第一次要下载手部识别模型（约 10MB），大概几秒，别关页面…';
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
    UI.stat.textContent = camReady ? '待机' : '摄像头未开';
  } catch (e) {
    modelErr = e;
    UI.stat.textContent = '识别模型加载失败';
    showErr('手部识别模型没加载起来（可能是网络/CDN 被挡）：<br>' +
      String(e && e.message || e).slice(0, 200) +
      '<br><br>游戏本身还在，可以用键盘 <b>R / P / S</b> 出拳先试流程。');
  }
}

function showErr(html) { UI.err.innerHTML = html; UI.err.style.display = 'block'; }

/* ---------------- 游戏状态 ---------------- */
const S = {
  state: 'idle',              // idle | count | shoot | result
  t: 0, round: 0, you: 0, ai: 0,
  samples: [],                // 倒数期间的采样 {t,g,conf}
  pred: null, predConf: 0,
  youG: null, aiG: null, verdict: '', locked: false,
  history: []
};

function gestureNow() {
  if (window.__CAM && window.__CAM.fakeGesture) return window.__CAM.fakeGesture;
  const lm = hands[0];
  if (!lm) return { g: 'unknown', conf: 0, openness: 0 };
  return classify(lm);
}

function dominant(list) {
  const cnt = {};
  for (const s of list) if (s.g && s.g !== 'unknown') cnt[s.g] = (cnt[s.g] || 0) + 1;
  let best = null, n = 0, tot = 0;
  for (const k in cnt) { tot += cnt[k]; if (cnt[k] > n) { n = cnt[k]; best = k; } }
  return best ? { g: best, share: n / tot } : null;
}

function startRound() {
  if (S.state === 'count' || S.state === 'shoot') return;
  S.state = 'count'; S.t = 0; S.t0 = performance.now(); S.samples = []; S.pred = null; S.predConf = 0;
  S.youG = null; S.aiG = null; S.verdict = '';
  UI.btnStart.disabled = true;
  UI.big.textContent = '3';
  UI.sub.textContent = '举手、别急着变——我在看你手腕怎么沉';
  UI.taunt.textContent = '';
  UI.bar.style.width = '0%';
}

function decideAI() {
  const pred = dominant(S.samples);
  const readIt = pred && Math.random() < 0.62;
  let ai;
  if (readIt) ai = COUNTER[pred.g];
  else ai = ['rock', 'paper', 'scissors'][(Math.random() * 3) | 0];
  S.pred = pred ? pred.g : null;
  S.predConf = pred ? pred.share : 0;
  S.readIt = !!readIt;
  return ai;
}

function resolve() {
  const win = dominant(S.samples.filter(s => s.g !== 'unknown'));
  S.youG = win ? win.g : 'unknown';
  S.aiG = decideAI();
  S.state = 'result'; S.t = 0; S.t0 = performance.now();
  if (S.youG === 'unknown') {
    S.verdict = 'none';
  } else if (S.youG === S.aiG) S.verdict = 'draw';
  else if (BEATS[S.youG] === S.aiG) { S.verdict = 'win'; S.you++; }
  else { S.verdict = 'lose'; S.ai++; }
  UI.sYou.textContent = S.you; UI.sAi.textContent = S.ai;
  if (S.pred) {
    UI.taunt.textContent = (S.readIt ? '我读到你要出「' + GEST[S.pred] + '」（' +
      Math.round(S.predConf * 100) + '% 把握），所以出「' + GEST[S.aiG] + '」' :
      '你手上没露底，我就随便出「' + GEST[S.aiG] + '」');
  } else {
    UI.taunt.textContent = '没读到你蓄拳的样子，随便出「' + GEST[S.aiG] + '」';
  }
  if (S.verdict === 'win') { UI.big.textContent = '你赢'; UI.sub.textContent = '我出 ' + GEST[S.aiG] + '，你出 ' + GEST[S.youG]; }
  else if (S.verdict === 'lose') { UI.big.textContent = '我赢'; UI.sub.textContent = '我出 ' + GEST[S.aiG] + '，你出 ' + GEST[S.youG]; }
  else if (S.verdict === 'draw') { UI.big.textContent = '平'; UI.sub.textContent = '都是 ' + GEST[S.aiG]; }
  else { UI.big.textContent = '没看清'; UI.sub.textContent = '手要在画面里、五指分开一点'; }
  UI.bar.style.width = '100%';
}

/* 键盘兜底（模型挂了也能试流程） */
const KEYS = { KeyR: 'rock', KeyP: 'paper', KeyS: 'scissors' };
window.addEventListener('keydown', (e) => {
  if (KEYS[e.code]) {
    window.__CAM = window.__CAM || {};
    window.__CAM.fakeGesture = { g: KEYS[e.code], conf: 1, openness: 1 };
    if (S.state === 'idle') startRound();
  }
  if (e.code === 'Space' && S.state === 'idle') startRound();
});

UI.btnStart.onclick = () => startRound();
UI.btnCam.onclick = () => { startCam(); };

/* 双击画面：收起/展开角落预览 */
cv.addEventListener('dblclick', () => UI.hud.classList.toggle('full'));

/* ---------------- 主循环 ---------------- */
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  /* 识别（限速 ~22fps，省电） */
  if (landmarker && camReady && video.readyState >= 2 && now - lastDetect > 45) {
    lastDetect = now;
    try {
      const res = landmarker.detectForVideo(video, now);
      if (!(window.__CAM && window.__CAM.lockHands)) hands = res && res.landmarks && res.landmarks.length ? res.landmarks : [];
      if (hands.length) handSeenAt = now;
    } catch (e) { }
  }
  draw(now);
  tick(dt);
  requestAnimationFrame(loop);
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  /* 背景：镜头画面铺满，左右镜像 */
  const vw = video.videoWidth, vh = video.videoHeight;
  if (camReady && vw) {
    const scale = Math.max(W / vw, H / vh);
    const dw = vw * scale, dh = vh * scale;
    ctx.save();
    ctx.translate(W, 0); ctx.scale(-1, 1);
    ctx.globalAlpha = .55;
    ctx.drawImage(video, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
    /* 压暗，让文字看得清 */
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(8,12,16,.72)');
    g.addColorStop(.5, 'rgba(8,12,16,.35)');
    g.addColorStop(1, 'rgba(8,12,16,.82)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = '#0a0f14'; ctx.fillRect(0, 0, W, H);
  }
  /* 手骨架：只在待机/倒数/出拳时显示，结果页让位给文字 */
  const lm = window.__CAM && window.__CAM.fakeGesture ? null : hands[0];
  if (lm && S.state !== 'result' && !(window.__CAM && window.__CAM.hideSkel)) drawHand(lm, vw, vh);
  /* 倒数进度条 */
  if (S.state === 'count' || S.state === 'shoot') UI.bar.style.width = Math.min(100, (S.t / 3) * 100) + '%';
}

const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function drawHand(lm, vw, vh) {
  /* 把手归一化坐标装进屏幕中下方的一个方框里，跟手在画面哪一侧无关 */
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (const p of lm) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const bw = Math.max(1e-3, x1 - x0), bh = Math.max(1e-3, y1 - y0);
  const boxW = Math.min(W * 0.62, H * 0.36), boxH = boxW * 1.15;
  const k = Math.min(boxW / bw, boxH / bh);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const tx = W / 2, ty = H * 0.68;
  /* 归一化坐标 → 屏幕（横向镜像） */
  const sx = (p) => tx - (p.x - cx) * k, sy = (p) => ty + (p.y - cy) * k;
  const cur = classify(lm);
  ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.strokeStyle = cur.g === 'unknown' ? 'rgba(150,190,205,.55)' : 'rgba(94,224,196,.95)';
  ctx.shadowColor = 'rgba(94,224,196,.5)'; ctx.shadowBlur = 10;
  ctx.beginPath();
  for (const [a, b] of BONES) {
    ctx.moveTo(sx(lm[a]), sy(lm[a]));
    ctx.lineTo(sx(lm[b]), sy(lm[b]));
  }
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(240,255,252,.92)';
  for (const p of lm) { ctx.beginPath(); ctx.arc(sx(p), sy(p), 4, 0, 6.283); ctx.fill(); }
  /* 手势标签贴在掌心旁边 */
  if (cur.g !== 'unknown') {
    const p = lm[9];
    ctx.font = '600 17px system-ui,PingFang SC';
    ctx.fillStyle = 'rgba(94,224,196,.95)';
    ctx.textAlign = 'center';
    ctx.fillText(GEST[cur.g], sx(p), sy(p) - 26);
  }
}

function tick(dt) {
  if (S.state === 'idle') {
    const seen = hands.length && performance.now() - handSeenAt < 600;
    if (!camReady) { UI.stat.textContent = '摄像头未开'; return; }
    if (!landmarker) return;
    UI.stat.textContent = seen ? '看见手了' : '没看到手';
    if (S.you || S.ai) {
      UI.hint.textContent = '再来一局？点「开始一局」或按空格';
    }
    return;
  }
  if (S.state === 'count') {
    const prev = S.t; S.t = (performance.now() - S.t0) / 1000;
    const g = gestureNow();
    S.samples.push({ t: S.t, g: g.g, conf: g.conf || 0 });
    const n = Math.ceil(3 - S.t);
    if (n !== Math.ceil(3 - prev) && n > 0) {
      UI.big.textContent = String(n);
      if (n === 2) UI.sub.textContent = '别抖了，我已经在读了';
      if (n === 1) UI.sub.textContent = '……要出了';
    }
    /* 随读随显示（不剧透最终判定，只给压力） */
    const d = dominant(S.samples.filter(s => s.t > 1.2));
    if (d && d.share > .45 && S.t > 1.4) {
      UI.taunt.textContent = '读到手形：' + GEST[d.g] + '（' + Math.round(d.share * 100) + '%…我再看看）';
    }
    if (S.t >= 3) { S.state = 'shoot'; S.t = 0; S.t0 = performance.now(); UI.big.textContent = '出！'; UI.sub.textContent = ''; UI.taunt.textContent = ''; }
    return;
  }
  if (S.state === 'shoot') {
    S.t = (performance.now() - S.t0) / 1000;
    const g = gestureNow();
    S.samples.push({ t: 3 + S.t, g: g.g, conf: g.conf || 0 });
    if (S.t >= 0.55) resolve();
    return;
  }
  if (S.state === 'result') {
    S.t = (performance.now() - S.t0) / 1000;
    if (S.t >= 1.9) {
      S.state = 'idle';
      UI.btnStart.disabled = false;
      UI.big.textContent = (S.you > S.ai ? '你领先' : S.you < S.ai ? '我领先' : '咬得很紧');
      UI.sub.textContent = '比分 ' + S.you + ' : ' + S.ai + ' · 点「开始一局」继续';
      UI.bar.style.width = '0%';
    }
  }
}

/* 调试口：没有摄像头也能灌关键点/手势 */
window.__CAM = window.__CAM || {};
window.__CAM.classify = classify;
window.__CAM.feed = (lm) => { hands = [lm]; handSeenAt = performance.now(); };
window.__CAM.state = () => ({ ...S, hands: hands.length });
window.__CAM.start = startRound;

/* 启动 */
(async function boot() {
  resize();
  await startCam();
  await startModel();
  requestAnimationFrame(loop);
})();
