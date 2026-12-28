/* 掌心对决 PALM DUEL —— 摄像头读手的石头剪刀布（正式版 v3）
   玩法：随你在镜头前抖几下、什么时候定住都行——它自己判断你「出手了」的那一刻，
   读到你的手形之后出克制你的那一手，100%，不掷骰子。这一版是演示，玩家赢不了。
   v3 */
const $ = (s) => document.querySelector(s);
const cv = $('#stage'), ctx = cv.getContext('2d');
const video = $('#cam');
const UI = {
  big: $('#big'), sub: $('#sub'), taunt: $('#taunt'), stat: $('#stat'),
  sYou: $('#sYou'), sAi: $('#sAi'), bar: $('#bar > i'), hud: $('#hud'),
  btnStart: $('#btnStart'), btnCam: $('#btnCam'), btnStop: $('#btnStopCam'),
  err: $('#err'), hint: $('#hint'), camwrap: $('#camwrap')
};

const GEST = { rock: '石头', paper: '布', scissors: '剪刀', unknown: '—' };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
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
  return dTip > dPip * 1.06 && dTip > dMcp * 1.22;
}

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
  if (n === 0) g = 'rock';
  else if (n >= 4) g = 'paper';
  else if (n === 2 && f.index && f.middle) g = 'scissors';
  else if (n === 2 && f.ring && f.pinky) g = 'scissors';
  else if (n === 1 && f.index) g = 'unknown';
  if (g !== 'unknown') {
    const margin = openMargin(lm, palm, g);
    conf = Math.max(.35, Math.min(1, margin));
  }
  return { g, conf, fingers: four.map(k => f[k]), thumb: f.thumb, openness };
}
function openMargin(lm, palm, g) {
  const c = lm[9];
  const tips = g === 'paper' ? [8, 12, 16, 20] : g === 'scissors' ? [8, 12] : [];
  if (!tips.length) return .9;
  let s = 0;
  for (const t of tips) s += d2(c, lm[t]) / palm;
  return Math.min(1, (s / tips.length) / 1.7);
}

/* ---------------- 摄像头 + 识别 ---------------- */
let stream = null, landmarker = null, hands = [], lastDetect = 0, camReady = false;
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
    UI.btnCam.style.display = 'none';
    UI.btnStop.style.display = '';
    UI.camwrap.classList.remove('off');
  } catch (e) {
    showErr('打不开摄像头：' + (e && e.message ? e.message : e) +
      '<br><br>需要 HTTPS 或 localhost，并允许浏览器使用摄像头。');
  }
}
function stopCam() {
  try {
    if (stream) stream.getTracks().forEach(t => t.stop());
  } catch (e) { }
  stream = null; video.srcObject = null;
  camReady = false; hands = [];
  if (S.state !== 'idle') toIdle();
  UI.stat.textContent = '摄像头已关闭';
  UI.hint.textContent = '摄像头关掉了，画面不再采集。想看再点「打开摄像头」';
  UI.btnCam.disabled = false;
  UI.btnCam.style.display = '';
  UI.btnStop.style.display = 'none';
  UI.camwrap.classList.add('off');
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
    if (S.state === 'idle') UI.sub.textContent = IDLE_SUB;
  } catch (e) {
    UI.stat.textContent = '识别模型加载失败';
    showErr('手部识别模型没加载起来（可能是网络/CDN 被挡）：<br>' +
      String(e && e.message || e).slice(0, 200) +
      '<br><br>游戏本身还在，可以用键盘 <b>R / P / S</b> 出拳先试流程。');
  }
}

function showErr(html) { UI.err.innerHTML = html; UI.err.style.display = 'block'; }

/* ---------------- 状态 ---------------- */
const IDLE_SUB = '它每帧都在读你的手：四指张没张开、指尖离掌心多远。你一出手，它就出克制你的那一手。';
const S = {
  state: 'idle',            /* idle | read | result */
  t: 0, you: 0, ai: 0,
  youG: null, aiG: null, verdict: '',
  prevG: 'unknown', stable: 0,     /* 同一个手形保持了多久 */
  cool: 0,                          /* 冷却（秒） */
  moved: false,                     /* 这一轮里手有没有动过 */
  stillFor: 0,                      /* 连续不动了多久 */
  predConf: 0, lastG: null
};
/* 手腕纵向位置的短窗，用来判断“手在动” */
const ybuf = [];
let lastGesture = { g: 'unknown', conf: 0 };

function gestureNow() {
  if (window.__CAM && window.__CAM.fakeGesture) return window.__CAM.fakeGesture;
  const lm = hands[0];
  if (!lm) return { g: 'unknown', conf: 0, openness: 0 };
  return classify(lm);
}

/* 手的纵向摆幅：short = 最近 160ms（还在动吗），long = 最近 500ms（抖过没有） */
function motionNow(now) {
  const lm = hands[0];
  if (!lm) { ybuf.length = 0; return { short: 0, long: 0 }; }
  const y = (lm[0].y * 0.6 + lm[9].y * 0.4);
  ybuf.push({ t: now, y });
  while (ybuf.length && now - ybuf[0].t > 500) ybuf.shift();
  let s0 = 1e9, s1 = -1e9, l0 = 1e9, l1 = -1e9;
  for (const o of ybuf) {
    if (now - o.t <= 160) { if (o.y < s0) s0 = o.y; if (o.y > s1) s1 = o.y; }
    if (o.y < l0) l0 = o.y; if (o.y > l1) l1 = o.y;
  }
  return { short: s1 - s0, long: l1 - l0 };
}

function toIdle() {
  S.state = 'idle';
  UI.btnStart.disabled = false;
  UI.btnStart.textContent = '开始一局';
  UI.bar.style.width = '0%';
}

function startRound() {
  if (!camReady || !landmarker) { UI.sub.textContent = '等摄像头和识别模型准备好…'; return; }
  S.state = 'read';
  S.you = S.you; S.ai = S.ai;
  S.verdict = ''; S.youG = null; S.aiG = null;
  S.prevG = 'unknown'; S.stable = 0; S.cool = 0.4; S.moved = false; S.stillFor = 0;
  ybuf.length = 0;
  UI.btnStart.disabled = true;
  UI.btnStart.textContent = '盯着呢…';
  UI.big.textContent = '—';
  UI.bar.style.width = '0%';
  UI.sub.textContent = '手抬起来，抖两下再定住——你定住那一刻就是“出”';
  UI.taunt.textContent = '';
}

/* 我这一手：永远克制你 */
function decideAI(youG) {
  if (!youG || youG === 'unknown') return ['rock', 'paper', 'scissors'][(Math.random() * 3) | 0];
  return COUNTER[youG];
}

function fire() {
  const g = S.lastG;
  S.youG = g;
  S.aiG = decideAI(g);
  S.state = 'result'; S.t = 0;
  if (g === 'unknown') S.verdict = 'none';
  else if (g === S.aiG) S.verdict = 'draw';
  else if (BEATS[g] === S.aiG) { S.verdict = 'win'; S.you++; }
  else { S.verdict = 'lose'; S.ai++; }
  UI.sYou.textContent = S.you; UI.sAi.textContent = S.ai;
  if (g === 'unknown') {
    UI.big.textContent = '没看清';
    UI.sub.textContent = '手要在画面里、五指分开一点';
    UI.taunt.textContent = '';
  } else {
    UI.big.textContent = S.verdict === 'win' ? '你赢了（它让的）' : '你输了';
    UI.sub.textContent = '我出 ' + GEST[S.aiG] + '，你出 ' + GEST[g];
    UI.taunt.textContent = '我看你出「' + GEST[g] + '」，就出「' + GEST[S.aiG] + '」——这一手克制你';
  }
  UI.bar.style.width = '100%';
}

/* 键盘兜底 */
const KEYS = { KeyR: 'rock', KeyP: 'paper', KeyS: 'scissors' };
window.addEventListener('keydown', (e) => {
  if (KEYS[e.code]) {
    window.__CAM = window.__CAM || {};
    window.__CAM.fakeGesture = { g: KEYS[e.code], conf: 1, openness: 1 };
    if (S.state === 'idle') startRound();
    S.moved = true; S.stable = 1; S.lastG = KEYS[e.code]; S.cool = 0;
  }
  if (e.code === 'Space' && S.state === 'idle') startRound();
});

UI.btnStart.onclick = () => { if (S.state === 'idle') startRound(); };
UI.btnCam.onclick = () => { startCam(); };
UI.btnStop.onclick = () => { stopCam(); };

/* 双击画面：收起/展开角落预览 */
cv.addEventListener('dblclick', () => UI.hud.classList.toggle('full'));

/* ---------------- 主循环 ---------------- */
let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (landmarker && camReady && video.readyState >= 2 && now - lastDetect > 45) {
    lastDetect = now;
    try {
      const res = landmarker.detectForVideo(video, now);
      if (!(window.__CAM && window.__CAM.lockHands)) hands = res && res.landmarks && res.landmarks.length ? res.landmarks : [];
      if (hands.length) handSeenAt = now;
    } catch (e) { }
  }
  draw(now);
  tick(dt, now);
  requestAnimationFrame(loop);
}

function draw(now) {
  ctx.clearRect(0, 0, W, H);
  const vw = video.videoWidth, vh = video.videoHeight;
  if (camReady && vw) {
    const scale = Math.max(W / vw, H / vh);
    const dw = vw * scale, dh = vh * scale;
    ctx.save();
    ctx.translate(W, 0); ctx.scale(-1, 1);
    ctx.globalAlpha = .55;
    ctx.drawImage(video, (W - dw) / 2, (H - dh) / 2, dw, dh);
    ctx.restore();
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, 'rgba(8,12,16,.72)');
    g.addColorStop(.5, 'rgba(8,12,16,.35)');
    g.addColorStop(1, 'rgba(8,12,16,.82)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  } else {
    ctx.fillStyle = '#0a0f14'; ctx.fillRect(0, 0, W, H);
  }
  const lm = window.__CAM && window.__CAM.fakeGesture ? null : hands[0];
  if (lm && S.state !== 'result' && !(window.__CAM && window.__CAM.hideSkel)) drawHand(lm, vw, vh);
}

const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function drawHand(lm, vw, vh) {
  let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (const p of lm) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const bw = Math.max(1e-3, x1 - x0), bh = Math.max(1e-3, y1 - y0);
  const boxW = Math.min(W * 0.62, H * 0.30), boxH = boxW * 1.15;
  const k = Math.min(boxW / bw, boxH / bh);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const tx = W / 2, ty = H * 0.68;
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
  if (cur.g !== 'unknown') {
    const p = lm[9];
    ctx.font = '600 17px system-ui,PingFang SC';
    ctx.fillStyle = 'rgba(94,224,196,.95)';
    ctx.textAlign = 'center';
    ctx.fillText(GEST[cur.g], sx(p), sy(p) - 26);
  }
}

function tick(dt, now) {
  const g = gestureNow();
  lastGesture = g;

  if (S.state === 'idle') {
    const seen = hands.length && performance.now() - handSeenAt < 600;
    if (!camReady) { UI.stat.textContent = '摄像头未开'; return; }
    if (!landmarker) return;
    UI.stat.textContent = seen ? '看见手了' : '没看到手';
    if (S.you || S.ai) UI.hint.textContent = '再来一局？点「开始一局」或按空格';
    return;
  }

  if (S.state === 'read') {
    if (S.cool > 0) S.cool -= dt;
    const mo = motionNow(now);
    if (mo.long > 0.02) S.moved = true;
    S.stillFor = mo.short < 0.012 ? S.stillFor + dt : 0;
    const still = S.stillFor >= 0.30;   /* 真的停住了（抖一下的瞬间不算） */
    /* 手形稳定计时 */
    if (g.g !== 'unknown' && g.g === S.prevG) S.stable += dt;
    else { S.stable = 0; S.prevG = g.g; }
    S.lastG = g.g === 'unknown' ? S.lastG : g.g;

    if (g.g !== 'unknown') {
      UI.big.textContent = GEST[g.g];
      UI.taunt.textContent = '我在读：' + GEST[g.g] +
        (S.stable > 0.12 ? '（稳住了 ' + S.stable.toFixed(1) + 's）' : '');
    } else {
      UI.big.textContent = '—';
      UI.taunt.textContent = '';
    }
    if (!still) UI.sub.textContent = '手在动…我盯着呢';
    else if (S.moved && S.stable < 0.26) UI.sub.textContent = '定住了，再看清一点…';
    else if (S.stable >= 0.26) UI.sub.textContent = '定住了——这就是你要出的';

    /* 抖过 → 手停住 → 手形定住，这三点凑齐就算你“出”了 */
    const fired = g.g !== 'unknown' && S.cool <= 0 &&
      ((S.moved && still && S.stable >= 0.26) || S.stable >= 1.6);
    if (fired) { fire(); return; }
    /* 一直没动也没手形，提示一下 */
    if (!hands.length && performance.now() - handSeenAt > 1500) UI.sub.textContent = '把手抬到画面里';
    return;
  }

  if (S.state === 'result') {
    S.t += dt;
    if (S.t >= 1.7) {
      if (!camReady) { toIdle(); return; }
      S.state = 'read'; S.t = 0;
      S.youG = null; S.aiG = null; S.verdict = '';
      S.prevG = 'unknown'; S.stable = 0; S.moved = false; S.cool = 0.5; S.stillFor = 0;
      ybuf.length = 0;
      UI.bar.style.width = '0%';
      UI.big.textContent = '—';
      UI.sub.textContent = '再来——手抖一下再定住';
      UI.taunt.textContent = '';
    }
    return;
  }
}

/* 调试口 */
window.__CAM = window.__CAM || {};
window.__CAM.classify = classify;
window.__CAM.feed = (lm) => { hands = [lm]; handSeenAt = performance.now(); };
window.__CAM.state = () => ({ ...S, hands: hands.length, gesture: lastGesture.g, conf: lastGesture.conf });
window.__CAM.start = startRound;
window.__CAM.stopCam = stopCam;
window.__CAM.ready = () => !!(camReady && landmarker);

(async function boot() {
  resize();
  await startCam();
  await startModel();
  requestAnimationFrame(loop);
})();
