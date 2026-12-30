/* 掌心对决 PALM DUEL —— 摄像头读手的石头剪刀布
   玩法：手跟着往下点三下（像真的数 1 2 3），我在旁边跟你一起数；
   数到三就出，我在你出手的同一帧读完你的手形，然后出克制你的那一手 —— 100%，不掷骰子。
   v2 */
const $ = (s) => document.querySelector(s);
const cv = $('#stage'), ctx = cv.getContext('2d');
const video = $('#cam');
const UI = {
  big: $('#big'), sub: $('#sub'), taunt: $('#taunt'), stat: $('#stat'),
  sYou: $('#sYou'), sAi: $('#sAi'), bar: $('#bar > i'), hud: $('#hud'),
  btnStart: $('#btnStart'), btnCam: $('#btnCam'), err: $('#err'), hint: $('#hint'),
  beats: $('#beats')
};

const GEST = { rock: '石头', paper: '布', scissors: '剪刀', unknown: '—' };
const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };   /* key 赢 value */
const COUNTER = { rock: 'paper', paper: 'scissors', scissors: 'rock' }; /* 克 key 的 */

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
const d2 = (a, b) => Math.hypot((a.x-b.x)*(video.videoHeight?video.videoWidth/video.videoHeight:1),a.y-b.y);

function fingerExtended(lm, name) {
  const w = lm[0], tip = lm[TIP[name]], pip = lm[PIP[name]], mcp = lm[MCP[name]];
  const dTip = d2(w, tip), dPip = d2(w, pip), dMcp = d2(w, mcp);
  /* 伸直 = 指尖明显比第二关节更远离手腕，且明显超出掌指关节 */
  return dTip > dPip * 1.06 && dTip > dMcp * 1.22;
}

/* 返回 {g, conf, fingers:[bool x4], thumb, openness} */
function classify(lm) {
  if (!XZInput.valid(lm,21)||d2(lm[0],lm[9])<.008) return { g: 'unknown', conf: 0, fingers: [], openness: 0 };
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
  const openness = Math.min(4.5, n + (f.thumb ? .5 : 0)) / 4.5;
  let g = 'unknown', conf = 0;
  if (n === 0) g = 'rock';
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

/* ---------------- 数拍：手腕上下点 ---------------- */
/* 手腕（和中指根）的纵向位置，取最近 0.9 秒的最高/最低当摆幅，中间值做中位线。
   这样手在画面上下哪个位置都行，只认“来回点”的动作，静静举着不会误报。 */
function makeBob() { return { ybuf: [], down: false, beats: 0, last: -1e9, amp: 0, base: 0, span: 0 }; }
function bobReset(b) { b.ybuf.length = 0; b.down = false; b.beats = 0; b.last = -1e9; b.amp = 0; b.base = 0; b.span = 0; }
function bobFeed(b, lm, now) {
  const palm = d2(lm[0], lm[9]);
  if (!(palm > 0.012)) return 0;
  const y = (lm[0].y * 0.6 + lm[9].y * 0.4);
  b.ybuf.push({ t: now, y });
  while (b.ybuf.length && now - b.ybuf[0].t > 900) b.ybuf.shift();
  let mn = 1e9, mx = -1e9;
  for (const o of b.ybuf) { if (o.y < mn) mn = o.y; if (o.y > mx) mx = o.y; }
  b.span = mx - mn;
  b.base = (mn + mx) / 2;
  /* 摆幅太小（手静静举着、或只是轻微抖）不算数 */
  if (b.span < 0.022) { b.down = false; b.amp = 0; return 0; }
  const h = Math.max(0.006, b.span * 0.16);
  b.amp = (y - b.base) / b.span;
  let beat = 0;
  if (!b.down && y > b.base + h) b.down = true;
  else if (b.down && y < b.base - h) {
    b.down = false;
    if (now - b.last > 130) { b.last = now; b.beats++; beat = 1; }
  }
  return beat;
}

/* ---------------- 摄像头 + 识别 ---------------- */
let stream = null, landmarker = null, hands = [], lastDetect = 0, camReady = false, modelErr = null;
let handSeenAt = 0;

let opening=false;
async function startCam() {
  if(opening||camReady)return;
  opening=true;
  try{ await connectCamera() }finally{opening=false}
}
async function connectCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
    });
    video.srcObject = stream;
    await video.play();
    camReady = true;
    UI.stat.textContent = '摄像头已开';
    UI.btnCam.textContent='关闭摄像头';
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
    landmarker = await XZInput.model(vision.HandLandmarker,fileset, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU'
      },
      runningMode: 'VIDEO', numHands: 1, minHandDetectionConfidence: .5, minTrackingConfidence: .5
    });
    UI.stat.textContent = camReady ? '待机' : '摄像头未开';
    if (S.state === 'idle') UI.sub.textContent = IDLE_SUB;
  } catch (e) {
    modelErr = e;
    UI.stat.textContent = '识别模型加载失败';
    showErr('手部识别模型没加载起来（可能是网络/CDN 被挡）：<br>' +
      String(e && e.message || e).slice(0, 200) +
      '<br><br>游戏本身还在，可以用键盘 <b>R / P / S</b> 出拳先试流程。');
  }
}

function showErr(html) {
  const zh=true;
  const model=/模型|model/i.test(html);
  UI.err.textContent=model ? (zh?'手势模型加载失败，请检查网络':'Hand tracking offline. Check your connection.') : (zh?'摄像头未开启，请检查权限':'Camera unavailable. Check permissions.');
  if(model)UI.err.textContent+=false?(zh?' · 可触屏瞄准':' · Touch to aim'):(zh?' · 键盘 R / P / S':' · Keys R / P / S');
  document.getElementById('row').appendChild(UI.err);
  UI.err.title=html.replace(/<[^>]+>/g,' ');
  UI.err.style.display='block';
}

/* ---------------- 游戏状态 ---------------- */
const S = {
  state: 'idle',              /* idle | sync | throw | result */
  t: 0, round: 0, you: 0, ai: 0,
  samples: [],                /* 倒数/出拳期间采样 {t,g,conf} */
  pred: null, predConf: 0,
  youG: null, aiG: null, verdict: '',
  history: []
};
const BOB = makeBob();
const IDLE_SUB = '手跟着往下点三下，数到三就出。你出的那一下我全看得见——所以我总能出克你的。';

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

function setBeats(n) {
  const dots = UI.beats ? UI.beats.querySelectorAll('i') : [];
  dots.forEach((d, i) => d.classList.toggle('on', (i % 3) < n));
}

function startRound() {
  if (S.state === 'sync' || S.state === 'throw') { toThrow(); return; }
  if (!camReady || !landmarker) { UI.sub.textContent = '等摄像头和识别模型准备好再开始…'; return; }
  if (S.state === 'result') return;
  S.state = 'sync'; S.t = 0; S.t0 = performance.now();
  S.samples = []; S.pred = null; S.predConf = 0;
  S.youG = null; S.aiG = null; S.verdict = '';
  bobReset(BOB);
  UI.btnStart.disabled = false;
  UI.btnStart.textContent = '直接出';
  UI.big.textContent = '3';
  UI.sub.textContent = '手跟着往下点三下：一、二、三，数到三就出';
  UI.taunt.textContent = '';
  UI.bar.style.width = '0%';
  UI.beats.style.opacity = '1';
  S.beats = 0;
  setBeats(0);
}

function toThrow() {
  if (S.state === 'throw' || S.state === 'result') return;
  UI.btnStart.disabled=true;
  S.state = 'throw'; S.t = 0; S.t0 = performance.now(); S.samples = [];
  UI.big.textContent = '出！';
  UI.sub.textContent = '';
  UI.taunt.textContent = '';
  setBeats(3);
}

/* 我这一手：100% 克制你 */
function decideAI(youG) {
  if (!youG || youG === 'unknown') return ['rock', 'paper', 'scissors'][(Math.random() * 3) | 0];
  return COUNTER[youG];
}

function resolve() {
  const win = dominant(S.samples.filter(s => s.g !== 'unknown'));
  S.youG = win ? win.g : 'unknown';
  S.aiG = decideAI(S.youG);
  S.pred = S.youG;
  S.state = 'result'; S.t = 0; S.t0 = performance.now();
  if (S.youG === 'unknown') {
    S.verdict = 'none';
  } else if (S.youG === S.aiG) S.verdict = 'draw';
  else if (BEATS[S.youG] === S.aiG) { S.verdict = 'win'; S.you++; }
  else { S.verdict = 'lose'; S.ai++; }
  UI.sYou.textContent = S.you; UI.sAi.textContent = S.ai;
  if (S.youG === 'unknown') {
    UI.taunt.textContent = '没看清你的手，这一把不算';
  } else {
    UI.taunt.textContent = '我看你出「' + GEST[S.youG] + '」，就出「' + GEST[S.aiG] + '」——这一手克制你';
  }
  if (S.verdict === 'win') { UI.big.textContent = '你赢'; UI.sub.textContent = '我出 ' + GEST[S.aiG] + '，你出 ' + GEST[S.youG]; }
  else if (S.verdict === 'lose') { UI.big.textContent = '我赢'; UI.sub.textContent = '我出 ' + GEST[S.aiG] + '，你出 ' + GEST[S.youG]; }
  else if (S.verdict === 'draw') { UI.big.textContent = '平'; UI.sub.textContent = '都是 ' + GEST[S.aiG]; }
  else { UI.big.textContent = '没看清'; UI.sub.textContent = '手要在画面里、五指分开一点'; }
  UI.bar.style.width = '100%';
  UI.beats.style.opacity = '0';
  S.beats = 0;
  setBeats(0);
}

/* 键盘兜底（模型挂了也能试流程）：按一下直接出 */
const KEYS = { KeyR: 'rock', KeyP: 'paper', KeyS: 'scissors' };
window.addEventListener('keydown', (e) => {
  if (KEYS[e.code]) {
    window.__CAM = window.__CAM || {};
    window.__CAM.fakeGesture = { g: KEYS[e.code], conf: 1, openness: 1 };
    if (S.state === 'idle') { startRound(); toThrow(); }
  }
  if (e.code === 'Space' && S.state === 'idle') startRound();
});

UI.btnStart.onclick = () => startRound();
UI.btnCam.onclick = async () => {
  if(camReady){
    if(stream)stream.getTracks().forEach(t=>t.stop());
    camReady=false;video.srcObject=stream=null;capture.clear();dropHand();S.state='idle';
    UI.btnStart.disabled=false;UI.btnStart.textContent='开始一局';UI.btnCam.textContent='打开摄像头';
    UI.big.textContent='—';UI.sub.textContent='';UI.err.style.display='none';
  }else await startCam();
};

/* 双击画面：收起/展开角落预览 */
cv.addEventListener('dblclick', () => UI.hud.classList.toggle('full'));

/* ---------------- 主循环 ---------------- */
let last = performance.now();
const capture=XZInput.camera(video),track=XZInput.handTrack();
let lastSample=0;
function dropHand(){
  hands=[];track.clear();lastSample=0;
  
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){dropHand();capture.clear()}});
window.addEventListener('pagehide',()=>{dropHand();capture.clear();
  if(stream)stream.getTracks().forEach(t=>t.stop());
  video.srcObject=stream=null;camReady=false;
});
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  /* 识别（限速 ~22fps，省电） */
  const manual=window.__CAM;
  let fresh=!!(manual&&(manual.lockHands||manual.fakeHand||manual.fakeGesture));
  let sampleDt=0;
  if(!fresh&&landmarker&&camReady&&capture.ready(now,32)){
    const gap=now-lastSample;
    if(gap>230)dropHand();
    sampleDt=lastSample?gap/1000:0;
    lastSample=now;fresh=true;
    try{
      const res=landmarker.detectForVideo(video,now);
      const a=track.update(res?.landmarks?.[0],now,video.videoHeight?video.videoWidth/video.videoHeight:1);
      if(a){hands=[a];handSeenAt=now}
      else dropHand();
    }catch(e){dropHand()}
  }else if(!fresh&&capture.stale(now)&&hands.length)dropHand();
  else if(fresh)sampleDt=dt;
  draw(now);
  tick(dt, now, fresh);
  requestAnimationFrame(loop);
}

// A transparent optical grid cached at display size, behind all interactive markers.
let scopePlate;
function drawScope(){
  if(!scopePlate||scopePlate.width!==Math.floor(W)||scopePlate.height!==Math.floor(H)){
    const c=scopePlate=document.createElement('canvas'); c.width=W;c.height=H;
    const q=c.getContext('2d'),w=W/2,h=H/2,a=Math.min(w,h);
    const range=false, rgb=range?'255,183,96':'95,244,214';
    const wash=q.createRadialGradient(w,h,0,w,h,Math.max(w,h)*1.3);
    wash.addColorStop(0,range?'#311f2105':'#00383c0a');wash.addColorStop(.7,'#06112396');wash.addColorStop(1,'#030b19db');
    q.fillStyle=wash;q.fillRect(0,0,W,H);
    q.strokeStyle='rgba('+rgb+',.15)';q.lineWidth=1;
    q.fillStyle='rgba('+rgb+',.20)';
    for(let i=0;i<W;i+=34)for(let j=0;j<H;j+=34)q.fillRect(i,j,1,1);
    q.translate(w,h);
    if(!range){
      for(let i=0;i<4;i++){
        q.beginPath();q.arc(0,0,a*(.58+i*.11),.15,Math.PI*2-.15);
        q.stroke();q.rotate(Math.PI/2);
      }
      for(let i=0;i<96;i++){q.fillRect(a*.77,0,i%8?3:10,1);q.rotate(Math.PI/48)}
    }
    for(let i=-1;i<=1;i+=2)for(let j=-1;j<=1;j+=2){
      const x=i*w*.90,y=j*h*.58;
      q.beginPath();q.moveTo(x-i*17,y);q.lineTo(x,y);q.lineTo(x,y-j*17);q.stroke();
    }
  }
  ctx.drawImage(scopePlate,0,0,W,H);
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
  drawScope();
  const lm = window.__CAM && window.__CAM.fakeGesture ? null : hands[0];
  if (lm && S.state !== 'result' && !(window.__CAM && window.__CAM.hideSkel)) drawHand(lm, vw, vh);
}

const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function drawHand(lm, vw, vh) {
  /* 把手归一化坐标装进屏幕中下方的一个方框里，跟手在画面哪一侧无关 */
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

function tick(dt, now, fresh) {
  if (S.state === 'idle') {
    const seen = hands.length && performance.now() - handSeenAt < 600;
    if (!camReady) { UI.stat.textContent = '摄像头未开'; return; }
    if (!landmarker) return;
    UI.stat.textContent = seen ? '看见手了' : '没看到手';
    if (S.you || S.ai) UI.hint.textContent = '再来一局？点「开始一局」或按空格';
    return;
  }
  if (S.state === 'sync') {
    S.t = (performance.now() - S.t0) / 1000;
    const g = gestureNow();
    const lm = hands[0];
    if (fresh && lm) bobFeed(BOB, lm, now);
    const nBeats = BOB.beats;
    if (nBeats !== S.beats) {
      S.beats = nBeats;
      setBeats(Math.min(3, nBeats));
      tweakBeatPulse();
      UI.big.textContent = String(Math.min(3, nBeats));
      UI.sub.textContent = nBeats >= 3 ? '出！' : '跟着点，还差 ' + (3 - nBeats) + ' 下';
      if (nBeats >= 3) { toThrow(); return; }
    }
    /* 随读随显示 */
    const d = dominant(S.samples.slice(-22));
    if (fresh && g.g !== 'unknown') S.samples.push({ t: S.t, g: g.g, conf: g.conf || 0 });
    if (S.samples.length > 60) S.samples.splice(0, S.samples.length - 60);
    if (d && d.share > .4) {
      UI.taunt.textContent = '我在读你的手：' + GEST[d.g] + '（' + Math.round(d.share * 100) + '%），出什么我都接得住';
    }
    if (S.t > 5 && BOB.beats === 0) UI.sub.textContent = '手跟着往下点三下就行；不想数就再点一下按钮直接出';
    return;
  }
  if (S.state === 'throw') {
    S.t = (performance.now() - S.t0) / 1000;
    const g = gestureNow();
    if (fresh && g.g !== 'unknown') S.samples.push({ t: S.t, g: g.g, conf: g.conf || 0 });
    if (S.t >= 0.85) {
      /* 前 0.22 秒还在挥手，丢掉，只看定住的那一段 */
      const steady = S.samples.filter(s => s.t > 0.22);
      if (steady.length >= 3) S.samples = steady;
      resolve();
    }
    return;
  }
  if (S.state === 'result') {
    S.t = (performance.now() - S.t0) / 1000;
    if (S.t >= 1.9) {
      S.state = 'idle';
      UI.btnStart.disabled = false;
      UI.btnStart.textContent = '开始一局';
      UI.big.textContent = (S.you > S.ai ? '你领先' : S.you < S.ai ? '我领先' : '咬得很紧');
      UI.sub.textContent = '比分 ' + S.you + ' : ' + S.ai + ' · 点「开始一局」继续';
      UI.bar.style.width = '0%';
    }
  }
}

/* 打拍时界面抖一下 */
function tweakBeatPulse() {
  UI.big.animate([{ transform: 'translateY(0) scale(1)' }, { transform: 'translateY(6px) scale(1.06)' }, { transform: 'translateY(0) scale(1)' }],
    { duration: 180, easing: 'ease-out' });
}

/* 调试口：没有摄像头也能灌关键点/手势 */
window.__CAM = window.__CAM || {};
window.__CAM.classify = classify;
window.__CAM.feed = (lm) => { hands = [lm]; handSeenAt = performance.now(); };
window.__CAM.state = () => ({ ...S, hands: hands.length, bob: { beats: BOB.beats, amp: BOB.amp, down: BOB.down } });
window.__CAM.start = startRound;
window.__CAM.ready = () => { const ok = !!(camReady && landmarker); return ok; };
window.__CAM.throw = toThrow;
window.__CAM.bob = { reset: () => bobReset(BOB), feed: (lm, t) => bobFeed(BOB, lm, t === undefined ? performance.now() : t) };

/* 启动 */
(async function boot() {
  resize();
  requestAnimationFrame(loop);
  await startCam();
  await startModel();
})();
