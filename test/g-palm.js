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

/* ---------------- 语言 / language ----------------
   跟首页共用 localStorage 的 'xzLang2'：首页选中文 → 这里也是中文；
   没选过 / 选的是英文 → 默认英文。 */
const TXT = {
  en: {
    docTitle: 'Palm Duel — a webcam game you cannot win',
    docDesc: 'Rock paper scissors with your webcam: it reads your hand every frame and throws the exact counter. You cannot win.',
    hint: 'Raise your hand into the frame and throw — it waits for you to settle',
    hintOff: 'Camera stopped — nothing is captured now. Tap "Turn camera on" to bring it back',
    you: 'YOU', it: 'IT',
    bigIdle: 'PALM DUEL',
    subIdle: 'It reads your hand every frame: how many fingers are out, how far the fingertips sit from the palm. The moment you commit, it throws what beats you.',
    btnStart: 'Start a round', btnCam: 'Turn camera on', btnStop: 'Turn camera off',
    note: 'The video is processed on your device only and never uploaded; hand tracking runs in your browser (MediaPipe).',
    badge: '● CAMERA ON', badgeOff: '● CAMERA OFF',
    rock: 'Rock', paper: 'Paper', scissors: 'Scissors',
    camOn: 'Camera on', camOff: 'Camera off', camClosed: 'Camera off',
    loading: 'Loading model…', idle: 'Idle', see: 'Hand detected', noHand: 'No hand',
    modelFail: 'Model failed to load',
    loadingSub: 'First load downloads the hand model (~10 MB), a few seconds — keep this tab open…',
    waitReady: 'Waiting for the camera and the model…',
    watching: 'Watching…',
    startSub: 'Raise your hand, give it a little shake, then hold still — the moment you settle counts as your throw',
    unknown: "Couldn't read", unknownSub: 'Keep your hand in frame with the fingers spread a bit',
    lose: 'You lose', win: 'You win (it let you)',
    resultSub: 'It throws {ai} · you threw {you}',
    tauntRes: 'I saw your {you} and played {ai} — that beats you',
    reading: 'Reading: {g}', steady: ' (held {s}s)',
    moving: "Moving… I'm watching", settling: 'Held still — let me look closer…', locked: "Locked — that's your throw",
    raiseHand: 'Put your hand in the frame',
    again: 'Again? Tap “Start a round” or press Space',
    next: 'Again — shake once, then hold still',
    errCam: "Can't open the camera: {e}<br><br>It needs HTTPS or localhost, and permission to use the camera.",
    errModel: "The hand model didn't load (CDN blocked?):<br>{e}<br><br>The game still runs — press <b>R / P / S</b> to throw with the keyboard.",
    tagline: 'PALM DUEL · ROCK PAPER SCISSORS',
    langBtn: '中文'
  },
  zh: {
    docTitle: '掌心对决 PALM DUEL —— 用摄像头玩石头剪刀布',
    docDesc: '用摄像头玩石头剪刀布：它每帧都在读你的手，你一出它就出克制你的那一手。你赢不了。',
    hint: '把手抬到镜头前，随便出——它自己在等你定住',
    hintOff: '摄像头关掉了，画面不再采集。想看再点「打开摄像头」',
    you: '你', it: '我',
    bigIdle: '掌心对决',
    subIdle: '它每帧都在读你的手：四指张没张开、指尖离掌心多远。你一出手，它就出克制你的那一手。',
    btnStart: '开始一局', btnCam: '打开摄像头', btnStop: '关闭摄像头',
    note: '画面只在你自己的设备上算，不上传；手部识别在浏览器里跑（MediaPipe）。',
    badge: '● 摄像头使用中', badgeOff: '● 摄像头未开',
    rock: '石头', paper: '布', scissors: '剪刀',
    camOn: '摄像头已开', camOff: '摄像头未开', camClosed: '摄像头已关闭',
    loading: '加载识别模型…', idle: '待机', see: '看见手了', noHand: '没看到手',
    modelFail: '识别模型加载失败',
    loadingSub: '第一次要下载手部识别模型（约 10MB），大概几秒，别关页面…',
    waitReady: '等摄像头和识别模型准备好…',
    watching: '盯着呢…',
    startSub: '手抬起来，抖两下再定住——你定住那一刻就是“出”',
    unknown: '没看清', unknownSub: '手要在画面里、五指分开一点',
    lose: '你输了', win: '你赢了（它让的）',
    resultSub: '我出{ai}，你出{you}',
    tauntRes: '我看你出「{you}」，就出「{ai}」——这一手克制你',
    reading: '我在读：{g}', steady: '（稳住了 {s}s）',
    moving: '手在动…我盯着呢', settling: '定住了，再看清一点…', locked: '定住了——这就是你要出的',
    raiseHand: '把手抬到画面里',
    again: '再来一局？点「开始一局」或按空格',
    next: '再来——手抖一下再定住',
    errCam: '打不开摄像头：{e}<br><br>需要 HTTPS 或 localhost，并允许浏览器使用摄像头。',
    errModel: '手部识别模型没加载起来（可能是网络/CDN 被挡）：<br>{e}<br><br>游戏本身还在，可以用键盘 <b>R / P / S</b> 出拳先试流程。',
    tagline: 'PALM DUEL · 石头剪刀布',
    langBtn: 'EN'
  }
};
let LANG = 'en';
try { if (localStorage.getItem('xzLang2') === 'zh') LANG = 'zh'; } catch (e) { }

function t(k, v) {
  let s = (TXT[LANG] && TXT[LANG][k] != null) ? TXT[LANG][k] : (TXT.en[k] != null ? TXT.en[k] : k);
  if (v) for (const key in v) s = s.split('{' + key + '}').join(v[key]);
  return s;
}
function G(g) { return g === 'unknown' ? '—' : t(g); }

/* 开始按钮的可用状态：摄像头和识别模型都好了才放开。
   摄像头 / 模型是异步来的，所以每次它们就绪都要回来同步一次，否则按钮会一直灰着。 */
function syncStart() {
  if (S.state !== 'idle') return;
  UI.btnStart.disabled = !(camReady && landmarker);
  UI.btnStart.textContent = t('btnStart');
}
/* 角标跟着摄像头的真实状态走：没开就别写着 CAMERA ON */
function syncBadge() {
  const el = $('#cambadge');
  if (!el) return;
  el.textContent = camReady ? t('badge') : (TXT[LANG] && TXT[LANG].badgeOff ? t('badgeOff') : t('badge'));
}

function applyLang() {
  document.documentElement.lang = LANG === 'zh' ? 'zh-CN' : 'en';
  document.title = t('docTitle');
  const md = document.querySelector('meta[name="description"]');
  if (md) md.setAttribute('content', t('docDesc'));
  const tg = document.getElementById('tagline');
  if (tg) tg.textContent = t('tagline');
  $('#hint').textContent = t('hint');
  $('#lblYou').textContent = t('you');
  $('#lblIt').textContent = t('it');
  syncBadge();
  $('#note').textContent = t('note');
  UI.btnCam.textContent = t('btnCam');
  UI.btnStop.textContent = t('btnStop');
  const lb = $('#langBtn');
  if (lb) lb.textContent = t('langBtn');
  if (S.state === 'idle') {
    UI.big.textContent = t('bigIdle');
    UI.sub.textContent = t('subIdle');
    syncStart();
    UI.stat.textContent = !camReady ? t('camOff') : (!landmarker ? t('loading') : (hands.length ? t('see') : t('noHand')));
  } else if (S.state === 'result') {
    UI.btnStart.textContent = t('watching');
    UI.sub.textContent = t('resultSub', { ai: G(S.aiG), you: G(S.youG) });
    UI.taunt.textContent = t('tauntRes', { you: G(S.youG), ai: G(S.aiG) });
    UI.big.textContent = S.verdict === 'win' ? t('win') : (S.verdict === 'lose' ? t('lose') : t('unknown'));
  }
}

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
const d2 = (a, b) => Math.hypot((a.x-b.x)*(video.videoHeight?video.videoWidth/video.videoHeight:1),a.y-b.y);

function fingerExtended(lm, name) {
  const w = lm[0], tip = lm[TIP[name]], pip = lm[PIP[name]], mcp = lm[MCP[name]];
  const dTip = d2(w, tip), dPip = d2(w, pip), dMcp = d2(w, mcp);
  return dTip > dPip * 1.06 && dTip > dMcp * 1.22;
}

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

let opening=false;
async function startCam() {
  if(opening||camReady)return;
  opening=true;
  try{ await connectCamera() }finally{opening=false}
}
async function connectCamera() {
  let e0 = null;
  /* 先按 1280×720 要；有些浏览器/设备不接受这组约束（报 NotSupportedError），退到最宽松的 video:true 再试一次 */
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false
    });
  } catch (e1) {
    e0 = e1;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      e0 = null;
    } catch (e2) { e0 = e2; }
  }
  try {
    if (!stream) throw e0 || new Error('no stream');
    video.srcObject = stream;
    await video.play();
    camReady = true;
    UI.stat.textContent = t('camOn');
    UI.btnCam.disabled = true;
    UI.btnCam.style.display = 'none';
    UI.btnStop.style.display = '';
    UI.camwrap.classList.remove('off');
    UI.err.style.display = 'none';
    syncBadge();
    syncStart();
  } catch (e) {
    showErr(t('errCam', { e: (e && e.message ? e.message : e) }));
  }
}
function stopCam() {
  capture.clear();dropHand();
  try {
    if (stream) stream.getTracks().forEach(t => t.stop());
  } catch (e) { }
  stream = null; video.srcObject = null;
  camReady = false; hands = [];
  if (S.state !== 'idle') toIdle();
  UI.stat.textContent = t('camClosed');
  UI.hint.textContent = t('hintOff');
  UI.btnCam.disabled = false;
  UI.btnCam.style.display = '';
  UI.btnStop.style.display = 'none';
  UI.camwrap.classList.add('off');
  syncBadge();
  syncStart();
}

async function startModel() {
  UI.stat.textContent = t('loading');
  UI.sub.textContent = t('loadingSub');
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
    UI.stat.textContent = camReady ? t('idle') : t('camOff');
    if (S.state === 'idle') UI.sub.textContent = t('subIdle');
    syncStart();
  } catch (e) {
    UI.stat.textContent = t('modelFail');
    showErr(t('errModel', { e: String(e && e.message || e).slice(0, 200) }));
  }
}

function showErr(html) {
  const zh=LANG==='zh';
  const model=/模型|model/i.test(html);
  UI.err.textContent=model ? (zh?'手势模型加载失败，请检查网络':'Hand tracking offline. Check your connection.') : (zh?'摄像头未开启，请检查权限':'Camera unavailable. Check permissions.');
  if(model)UI.err.textContent+=false?(zh?' · 可触屏瞄准':' · Touch to aim'):(zh?' · 键盘 R / P / S':' · Keys R / P / S');
  document.getElementById('row').appendChild(UI.err);
  UI.err.title=html.replace(/<[^>]+>/g,' ');
  UI.err.style.display='block';
}

/* ---------------- 状态 ---------------- */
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
  if (!lm) { ybuf.length = 0; return { short: 1, long: 0, n: 0 }; }
  const y = (lm[0].y * 0.6 + lm[9].y * 0.4);
  ybuf.push({ t: now, y });
  while (ybuf.length && now - ybuf[0].t > 500) ybuf.shift();
  let s0 = 1e9, s1 = -1e9, l0 = 1e9, l1 = -1e9, ns = 0;
  for (const o of ybuf) {
    if (now - o.t <= 160) { ns++; if (o.y < s0) s0 = o.y; if (o.y > s1) s1 = o.y; }
    if (o.y < l0) l0 = o.y; if (o.y > l1) l1 = o.y;
  }
  /* 采样太少（卡帧 / 刚开始）不当作“停住”，否则会提前出手 */
  const short = ns < 3 ? 1 : (s1 - s0);
  return { short, long: l1 - l0, n: ns };
}

function toIdle() {
  S.state = 'idle';
  syncStart();
  UI.bar.style.width = '0%';
}

function startRound() {
  if (!camReady || !landmarker) { UI.sub.textContent = t('waitReady'); return; }
  S.state = 'read';
  S.you = S.you; S.ai = S.ai;
  S.verdict = ''; S.youG = null; S.aiG = null;
  S.prevG = 'unknown'; S.stable = 0; S.cool = 0.4; S.moved = false; S.stillFor = 0;
  ybuf.length = 0;
  UI.btnStart.disabled = true;
  UI.btnStart.textContent = t('watching');
  UI.big.textContent = '—';
  UI.bar.style.width = '0%';
  UI.sub.textContent = t('startSub');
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
    UI.big.textContent = t('unknown');
    UI.sub.textContent = t('unknownSub');
    UI.taunt.textContent = '';
  } else {
    UI.big.textContent = S.verdict === 'win' ? t('win') : t('lose');
    UI.sub.textContent = t('resultSub', { ai: G(S.aiG), you: G(g) });
    UI.taunt.textContent = t('tauntRes', { you: G(g), ai: G(S.aiG) });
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
const capture=XZInput.camera(video),track=XZInput.handTrack();
let lastSample=0;
function dropHand(){
  hands=[];track.clear();lastSample=0;
  S.stable=S.stillFor=0;S.prevG="unknown";ybuf.length=0;
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){dropHand();capture.clear()}});
window.addEventListener('pagehide',()=>{dropHand();capture.clear();
  if(stream)stream.getTracks().forEach(t=>t.stop());
  video.srcObject=stream=null;camReady=false;
});
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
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
  // Game animations use display time. A hand must actually stay in view to accumulate evidence.
  if(S.state!=='read'||fresh||!hands.length)tick(S.state==='read'&&fresh?sampleDt:dt,now);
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
    ctx.fillText(G(cur.g), sx(p), sy(p) - 26);
  }
}

function tick(dt, now) {
  const g = gestureNow();
  lastGesture = g;

  if (S.state === 'idle') {
    const seen = hands.length && performance.now() - handSeenAt < 600;
    if (!camReady) { UI.stat.textContent = t('camOff'); return; }
    if (!landmarker) return;
    UI.stat.textContent = seen ? t('see') : t('noHand');
    if (S.you || S.ai) UI.hint.textContent = t('again');
    return;
  }

  if (S.state === 'read') {
    if (S.cool > 0) S.cool -= dt;
    const mo = motionNow(now);
    if (mo.long > 0.02) S.moved = true;
    S.stillFor = mo.short < 0.012 ? S.stillFor + dt : 0;
    const still = S.stillFor >= 0.28;   /* 真的停住了（抖一下的瞬间不算） */
    const settled = still && mo.long < 0.018;  /* 最近半秒整体也不晃了 */
    /* 手形稳定计时 */
    if (g.g !== 'unknown' && g.g === S.prevG) S.stable += dt;
    else { S.stable = 0; S.prevG = g.g; }
    S.lastG = g.g === 'unknown' ? S.lastG : g.g;

    if (g.g !== 'unknown') {
      UI.big.textContent = G(g.g);
      UI.taunt.textContent = t('reading', { g: G(g.g) }) +
        (S.stable > 0.12 ? t('steady', { s: S.stable.toFixed(1) }) : '');
    } else {
      UI.big.textContent = '—';
      UI.taunt.textContent = '';
    }
    if (!still) UI.sub.textContent = t('moving');
    else if (S.moved && S.stable < 0.26) UI.sub.textContent = t('settling');
    else if (S.stable >= 0.26) UI.sub.textContent = t('locked');

    /* 抖过 → 手停住 → 手形定住，这三点凑齐就算你“出”了 */
    const fired = g.g !== 'unknown' && S.cool <= 0 &&
      ((S.moved && settled && S.stable >= 0.26) || S.stable >= 1.8);
    if (fired) { fire(); return; }
    /* 一直没动也没手形，提示一下 */
    if (!hands.length && performance.now() - handSeenAt > 1500) UI.sub.textContent = t('raiseHand');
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
      UI.sub.textContent = t('next');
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
window.__CAM.lang = (v) => { LANG = v === 'zh' ? 'zh' : 'en'; applyLang(); return LANG; };
$('#langBtn').onclick = () => {
  LANG = LANG === 'zh' ? 'en' : 'zh';
  try { localStorage.setItem('xzLang2', LANG); } catch (e) { }
  applyLang();
};

(async function boot() {
  resize();
  applyLang();
  await startCam();
  await startModel();
  requestAnimationFrame(loop);
})();
