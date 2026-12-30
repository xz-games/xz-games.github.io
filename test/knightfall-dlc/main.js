'use strict';
// 2D 动作战斗 · 骑士 vs 恶魔（v3 · 双人分控）
// 单人：A/D 移动 · Space/W/↑ 跳跃 · S/↓ 快落 · Shift 闪避 · 1~9 选远程 · 左键近战（滚轮换 6 把）
// 双人（设置里可开）：腿位=方向键/WASD+Space+Shift，手位=鼠标+Q+1~9+右键/滚轮

const cvs = document.getElementById('c');
let ctx = cvs.getContext('2d');
const VW = 960, VH = 540;
// 世界层按 1/PS 分辨率绘制再放大 → 像素风；HUD 仍全分辨率清晰
const PS = 2;
const pv = document.createElement('canvas'); pv.width = Math.round(VW / PS); pv.height = Math.round(VH / PS);
const pctx = pv.getContext('2d');
const FLOOR = 470;              // 基准地面线
const ARENA = { w: 1700 };

function viewSize() {
  // iOS/安卓浏览器工具栏会让 innerHeight 抖动，优先用 visualViewport
  const vv = window.visualViewport;
  const w = vv ? vv.width : innerWidth;
  const h = vv ? vv.height : innerHeight;
  return { w: Math.round(w), h: Math.round(h) };
}
function fit() {
  const { w, h } = viewSize();
  const portrait = h > w;
  document.body.classList.toggle('portrait', portrait);
  // 竖屏时底部要留出 HUD 两行的位置，别让操作说明压在画布上
  const reserve = portrait ? 74 : 0;
  const s = Math.min(w / VW, (h - reserve) / VH);
  cvs.style.width = (VW * s) + 'px';
  cvs.style.height = (VH * s) + 'px';
}
addEventListener('resize', fit);
addEventListener('orientationchange', () => setTimeout(fit, 120));
if (window.visualViewport) visualViewport.addEventListener('resize', fit);
fit();

// ── 输入 ────────────────────────────────────────────────────────
// ── 启动动画（游戏名 + 作者，随时可跳过）────────────────────────
const SPLASH_DUR = 3.6;
const splash = { t: 0, active: !window.__noSplash, skipped: false };
function splashSkip() {
  if (!splash.active) return;
  splash.active = false; splash.skipped = true;
  pressed.clear(); vpressed.clear();
  mouse.clicked = mouse.down = mouse.dash = mouse.next = mouse.aiming = false;
}
// Layered pixel skyline. No game RNG or per-frame texture allocation.
let cathedralPlate;
function cathedral(frost){
  if(cathedralPlate)return cathedralPlate;
  const c=cathedralPlate=document.createElement('canvas'); c.width=480;c.height=270;
  const q=c.getContext('2d'), seed=i=>Math.abs(Math.sin(i*192.17+1)*30171)%1;
  function rect(x,y,w,h,t){q.fillStyle=t;q.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h))}
  const amber=frost?'#a5f1ff':'#ffd280',fire=frost?'#377aaa':'#c8542c';
  const halo=q.createRadialGradient(240,212,2,240,212,230);
  halo.addColorStop(0,frost?'#549edbbd':'#e37344a1');halo.addColorStop(.48,frost?'#3158796e':'#6b3d596e');halo.addColorStop(1,'#16203900');
  rect(0,0,480,270,halo);
  for(let i=0;i<130;i++)rect(seed(i)*480,seed(230+i)*180,1,1,i%4?'#bfdffe4f':'#ffedc587');
  for(let i=0;i<33;i++)rect(seed(i)*470-20,130+seed(i+4)*101,20+seed(i+7)*85,1+seed(i)*2,'#fad49b10');
  for(let layer=0;layer<3;layer++){
    const shade=['#20253ed9','#13182bef','#080c17'][layer];
    for(let i=0;i<43;i++){
      let x=i*12-9,y=164+layer*32+26*Math.sin(i*.46+layer)+24*seed(i+31*layer);
      rect(x,y,16,270-y,shade);
      for(let k=1;k<=6;k++)rect(x+k,y-k,16-2*k,1,shade);
    }
    for(const side of [-1,1])for(let i=0;i<5;i++){
      const dist=(i*46+38+layer*26),x=240+side*dist, h=198+layer*25-dist*.39-38*seed(i+layer*3+side),w=6+layer*3;
      rect(x-w,h,w*2,270-h,shade);rect(x-w-2,h-2,w*2+4,4,shade);
      const height=16+Math.floor(seed(i+side)*22)+layer*9;
      for(let j=0;j<height;j++){
        const half=Math.ceil((w+2)*(1-j/height)**1.7);
        rect(x-half,h-2-j,half*2+1,1,shade);
      }
      rect(x,h-height-10,1,12,shade);
      rect(x-2,h-height-6,5,1,shade);
      rect(x-side*w,h+3,1,90,'#ffd6aa17');
      for(let row=0;row<3;row++)for(let k=-1;k<=1;k++){
         const wy=h+6+row*13;
         rect(x+k*3,wy,1,7,seed(i*7+11*k+row)<.35?amber:fire);
      }
    }
  }
  for(const x of [0,448]){
    rect(x,0,32,270,'#080b13');rect(x+3,0,2,270,'#2f3445');
    for(let i=0;i<12;i++)rect(x,21*i,32,1,'#0005');
    for(const y of [38,43,200,213,230]){rect(x-6,y,44,6,'#0b101b');rect(x-6,y,44,1,'#3d3c47')}
  }
  for(let j=0;j<480;j++){
    const h=Math.floor(62*Math.max(0,1-Math.min(j,479-j)/132)**2);
    rect(j,0,1,h,'#080b13');
  }
  for(const x of [50,430]){
    for(let i=0;i<30;i++)rect(x-(i%2),i*3,2,4,'#080b13');
    rect(x-5,91,11,14,'#060811');rect(x-3,93,7,9,fire);rect(x-1,94,3,7,amber);rect(x,104,1,5,'#060811');
    const a=q.createRadialGradient(x,97,0,x,97,28);a.addColorStop(0,frost?'#5abaff6a':'#ff782c73');a.addColorStop(1,'#00000000');rect(x-28,69,56,56,a);
  }
  return c;
}
function cathedralPaint(alpha){
  ctx.save();ctx.imageSmoothingEnabled=false;ctx.globalAlpha=alpha;
  ctx.drawImage(cathedral(true),0,0,VW,VH);ctx.restore();
}
function drawSplash() {
  if (!splash.active) return;
  const t = splash.t, en = settings.lang === 'en';
  const ease = x => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const fadeOut = t > SPLASH_DUR - .45 ? Math.min(1, (t - (SPLASH_DUR - .45)) / .45) : 0;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#04060a'; ctx.fillRect(0, 0, VW, VH);
  // 背景：中心冷光 + 底部血色余晖
  const g1 = ctx.createRadialGradient(VW / 2, VH * .42, 30, VW / 2, VH * .42, VW * .62);
  g1.addColorStop(0, 'rgba(58,92,146,.40)'); g1.addColorStop(.55, 'rgba(20,30,50,.20)'); g1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g1; ctx.fillRect(0, 0, VW, VH);
  const g2 = ctx.createLinearGradient(0, VH, 0, VH * .55);
  g2.addColorStop(0, 'rgba(46,105,180,.32)'); g2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, VW, VH);
  cathedralPaint(1);
  // 上升的火星（固定伪随机，不抖）
  for (let i = 0; i < 46; i++) {
    const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 78.233) * 12345.6789) % 1;
    const sp = .25 + r2 * .9;
    const y = VH - ((t * sp * 78 + r1 * VH) % VH);
    const x = r1 * VW + Math.sin(t * .8 + i) * 12;
    const a = (y / VH) * .55 * Math.min(1, t / .6);
    ctx.fillStyle = 'rgba(255,' + (170 + (i % 5) * 12) + ',120,' + a.toFixed(3) + ')';
    ctx.fillRect(x, y, 2, 2);
  }
  // 一道斜向刀光（0.15s ~ 0.85s）
  const sw = (t - .15) / .7;
  if (sw >= 0 && sw <= 1) {
    const x = -80 + sw * (VW + 160), y = VH * .58 - sw * 40;
    ctx.save(); ctx.globalAlpha = Math.sin(sw * Math.PI) * .95;
    ctx.strokeStyle = 'rgba(190,230,255,.95)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(x - 150, y - 62); ctx.lineTo(x + 150, y + 62); ctx.stroke();
    ctx.strokeStyle = 'rgba(120,180,255,.35)'; ctx.lineWidth = 12;
    ctx.beginPath(); ctx.moveTo(x - 150, y - 62); ctx.lineTo(x + 150, y + 62); ctx.stroke();
    ctx.restore();
  }
  // 主标题：KNIGHTFALL
  const ta = ease((t - .18) / .55);
  if (ta > 0) {
    const sc = 1.18 - .18 * ta;
    ctx.save(); ctx.translate(VW / 2, VH * .44); ctx.scale(sc, sc);
    ctx.textAlign = 'center';
    ctx.globalAlpha = ta * .55;
    ctx.fillStyle = '#8fb6ff'; ctx.font = '700 60px "Microsoft YaHei"';
    ctx.fillText('KNIGHTFALL', 3, 3);
    ctx.globalAlpha = ta;
    ctx.fillStyle = '#f2dda8'; ctx.font = '700 60px "Microsoft YaHei"';
    ctx.fillText('KNIGHTFALL', 0, 0);
    ctx.restore();
  }
  // 副标题
  const sa = ease((t - .62) / .5);
  if (sa > 0) {
    ctx.globalAlpha = sa;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(190,214,244,.92)'; ctx.font = '600 17px "Microsoft YaHei"';
    ctx.fillText('H A L L   O F   C O N V I C T I O N', VW / 2, VH * .44 + 34);
    ctx.strokeStyle = 'rgba(230,200,140,' + (.55 * sa).toFixed(2) + ')'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(VW / 2 - 120 * sa, VH * .44 + 52); ctx.lineTo(VW / 2 + 120 * sa, VH * .44 + 52); ctx.stroke();
  }
  // 作者
  const aa = ease((t - 1.05) / .55);
  if (aa > 0) {
    ctx.globalAlpha = aa; ctx.textAlign = 'center';
    ctx.fillStyle = '#cfe0f5'; ctx.font = '500 20px "Microsoft YaHei"';
    ctx.fillText(en ? 'A game by Xiaoshan Zhong' : '制作：钟晓山', VW / 2, VH * .44 + 88);
    ctx.fillStyle = 'rgba(150,185,225,.7)'; ctx.font = '500 13px "Microsoft YaHei"';
    ctx.fillText(en ? '2D dark-fantasy pixel action' : '2D 暗黑像素动作', VW / 2, VH * .44 + 114);
  }
  // 跳过提示（右下角，呼吸）
  const ka = ease((t - .7) / .4);
  if (ka > 0) {
    ctx.globalAlpha = ka * (.55 + .45 * Math.sin(t * 5) * .5 + .22);
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(210,232,255,.95)'; ctx.font = '700 15px "Microsoft YaHei"';
    ctx.fillText(en ? 'SKIP  ▸' : '跳过  ▸', VW - 22, VH - 24);
    ctx.textAlign = 'center';
    ctx.globalAlpha = ka * .62;
    ctx.font = '500 12px "Microsoft YaHei"';
    ctx.fillText(en ? 'Tap anywhere / press any key' : '点一下屏幕或按任意键即跳过', VW / 2, VH - 24);
  }
  ctx.globalAlpha = 1; ctx.textAlign = 'left';
  if (fadeOut > 0) { ctx.fillStyle = 'rgba(4,6,10,' + fadeOut.toFixed(3) + ')'; ctx.fillRect(0, 0, VW, VH); }
}

const keys = new Set(), pressed = new Set();
addEventListener('keydown', e => {
  if (splash.active) { splashSkip(); return; }          // 启动动画：按任意键跳过
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab'].includes(e.code)) e.preventDefault();
  // 右 Shift 兜底：个别键盘/输入法只报 key+location，不报 code
  let code = e.code;
  if (!code && e.key === 'Shift') code = e.location === 2 ? 'ShiftRight' : 'ShiftLeft';
  if (e.key === 'Shift' && e.location === 2) { code = 'ShiftRight'; }
  if (!e.repeat) pressed.add(code);
  keys.add(code);
});
addEventListener('keyup', e => keys.delete(e.code));
// 虚拟按键（iPad 触控按钮写进来的）：和真键盘完全并行，PC 模式下永远是空的
const vkeys = new Set(), vpressed = new Set();
let vMelee = false;          // 触控「近战」键按住 = 鼠标左键按住
const held = c => keys.has(c) || vkeys.has(c), tapped = c => pressed.has(c) || vpressed.has(c);
// 双人分控：腿位/手位的活跃计时（用于 HUD 灯与共鸣加成）
let legAct = 0, handAct = 0, coop = 0, dashBuf = 0, lastEchoX = -999;

// 鼠标（换算到内部 960×540 逻辑坐标）
const mouse = { x: VW * .7, y: 260, down: false, clicked: false, right: false, mid: false,
  next: false, dash: false, aiming: false, aimT: 0, fireR: false };
function toLogical(ev) {
  const r = cvs.getBoundingClientRect();
  return { x: (ev.clientX - r.left) / r.width * VW, y: (ev.clientY - r.top) / r.height * VH };
}
// 嵌在 iframe（itch.io 等）里时，键盘只发给「有焦点的那一层」。
// 以前 mousedown 里直接 preventDefault，会吞掉浏览器默认的焦点转移，
// 结果点得动鼠标、键盘却全无效。所以点画布时先把焦点主动收进游戏。
cvs.tabIndex = 0;
function grabFocus() { try { cvs.focus({ preventScroll: true }); window.focus(); } catch (e) {} }
document.addEventListener('pointerdown', grabFocus, true);
// iPad 上手指一碰，浏览器会同时发 pointerdown 和「模拟鼠标」的 mousedown；
// 两个都把 mouse.clicked 置 true，结果点一下齿轮「开了又立刻关」。
// 所以记一下最近一次真手指的时间，模拟出来的鼠标事件直接丢掉。
let lastTouchAt = 0;
cvs.addEventListener('mousemove', ev => { const p = toLogical(ev); mouse.x = p.x; mouse.y = p.y; handAct = .5; });
cvs.addEventListener('mousedown', ev => {
  if (ipadMode() && performance.now() - lastTouchAt < 900) return;   // 手指模拟出来的鼠标：不理
  grabFocus();
  Object.assign(mouse, toLogical(ev));
  handAct = .5;
  if (ev.button === 0) { mouse.down = true; mouse.clicked = true; }      // 左键：近战砍
  else if (ev.button === 2) { mouse.right = true; mouse.aiming = true; mouse.aimT = 0; }  // 右键：按住瞄准
  else if (ev.button === 1) { mouse.mid = true; mouse.dash = true; }     // 中键：闪避
  ev.preventDefault();
});
addEventListener('mouseup', ev => {
  if (ev.button === 0) mouse.down = false;
  if (ev.button === 2 && mouse.right) { mouse.right = false; mouse.aiming = false; mouse.fireR = true; } // 松开右键：发射
  if (ev.button === 1) mouse.mid = false;
});
cvs.addEventListener('auxclick', e => e.preventDefault());
cvs.addEventListener('contextmenu', e => e.preventDefault());
// 滚轮：按住右键时切远程技能，否则切近战武器
cvs.addEventListener('wheel', e => {
  e.preventDefault();
  if (settingsOpen || window.hubMageActive) return;
  handAct = .5;
  const dir = e.deltaY > 0 ? 1 : e.deltaY < 0 ? -1 : 0;
  if (!dir) return;
  if (mouse.right) { player.slot = (player.slot + dir + SKILLS.length) % SKILLS.length; }
  else { meleeIdx = (meleeIdx + dir + MELEE.length) % MELEE.length; }
}, { passive: false });

// ── 设置（存 localStorage）──────────────────────────────────────
const settings = { aimLine: true, shakeLv: 'std', panelBg: true, assist: true, duo: false, fx: 'max', hud: 'top', lang: 'en', diff: 'std', ctrl: 'auto' };
try {
  Object.assign(settings, JSON.parse(localStorage.getItem('knight2d.settings') || '{}'));
} catch (e) { }
if (settings.fx !== 'max' && settings.fx !== 'std' && settings.fx !== 'lite') settings.fx = 'max';
if (settings.shakeLv !== 'strong' && settings.shakeLv !== 'std' && settings.shakeLv !== 'lite' && settings.shakeLv !== 'off') settings.shakeLv = 'std';
if (!['top', 'topR', 'bot', 'botR'].includes(settings.hud)) settings.hud = 'top';
if (settings.lang !== 'en' && settings.lang !== 'zh') settings.lang = 'en';   // 默认英文（itch.io 版），玩家切成中文后会被 localStorage 记住
// 站点语言优先：首页右上角那个开关切过语言的话，游戏开局就按那个语言来
try { const xzL = localStorage.getItem('xzLang2'); if (xzL === 'en' || xzL === 'zh') settings.lang = xzL; } catch (e) { }
if (!['easy', 'std', 'hard'].includes(settings.diff)) settings.diff = 'std';
// 触控按钮大小：手机上键太小按不着，所以给四档自己挑（默认 1.25×）
const BTN_SIZES = [1, 1.25, 1.5, 1.8];
if (BTN_SIZES.indexOf(settings.btnSize) < 0) settings.btnSize = 1.25;
function btnSizeLabel() { return String(settings.btnSize) + '×'; }
function cycleBtnSize() {
  const i = BTN_SIZES.indexOf(settings.btnSize);
  settings.btnSize = BTN_SIZES[(i + 1) % BTN_SIZES.length];
  applyBtnSize();
}
// ── 设备操作模式：PC（鼠标瞄准）/ iPad（触控按钮 + 自动瞄准）───────
// 默认自动判定：iPad / 手机 / 任何「粗指针（手指）」设备 → iPad 触控模式，否则 PC
function detectCtrl() {
  try {
    const ua = navigator.userAgent || '';
    const ios = /iPad|iPhone|iPod|Macintosh/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (navigator.maxTouchPoints > 0 && ios) return 'ipad';
    if (navigator.maxTouchPoints > 1 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return 'ipad';
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0) return 'ipad';
  } catch (e) { }
  return 'pc';
}
if (settings.ctrl !== 'ipad' && settings.ctrl !== 'pc') settings.ctrl = detectCtrl();
function ipadMode() { return settings.ctrl === 'ipad'; }
function ctrlLabel() { return ipadMode() ? 'iPad（触控）' : 'PC（鼠标）'; }
function ctrlLabelEn() { return ipadMode() ? 'iPad (touch)' : 'PC (mouse)'; }
function cycleCtrl() {
  settings.ctrl = ipadMode() ? 'pc' : 'ipad';
  if (ipadMode()) ipadHintShow();     // 切到 iPad 触控就弹「电脑上更爽」那张卡
  syncHint();
}
function saveSettings() { try { localStorage.setItem('knight2d.settings', JSON.stringify(settings)); } catch (e) { } }
function assistOn() { return settings.assist !== false; }
function duoOn() { return settings.duo === true; }
// 特效强度：满级（默认）/ 标准 / 精简 —— 只影响画面，判定不变
function fxK() { return settings.fx === 'lite' ? .45 : settings.fx === 'std' ? .72 : 1; }
function fxLabel() { return settings.fx === 'lite' ? '精简' : settings.fx === 'std' ? '标准' : '满级'; }
function cycleFx() { settings.fx = settings.fx === 'max' ? 'std' : settings.fx === 'std' ? 'lite' : 'max'; }
// 震动强度：强 / 标准（默认）/ 轻微 / 关
function shakeK() { return settings.shakeLv === 'strong' ? .38 : settings.shakeLv === 'std' ? .19 : settings.shakeLv === 'lite' ? .05 : 0; }
function shakeLabel() { return settings.shakeLv === 'strong' ? '强' : settings.shakeLv === 'std' ? '标准' : settings.shakeLv === 'lite' ? '轻微' : '关'; }
function hudLabel() { return settings.hud === 'topR' ? '顶部·远程上' : settings.hud === 'bot' ? '底部·近战上' : settings.hud === 'botR' ? '底部·远程上' : '顶部·近战上'; }
function cycleHud() { settings.hud = settings.hud === 'top' ? 'topR' : settings.hud === 'topR' ? 'bot' : settings.hud === 'bot' ? 'botR' : 'top'; }
function cycleShake() { settings.shakeLv = settings.shakeLv === 'strong' ? 'std' : settings.shakeLv === 'std' ? 'lite' : settings.shakeLv === 'lite' ? 'off' : 'strong'; shake = Math.max(shake, 13); }
const HINT_ONE = '左键 近战（滚轮换 6 把） · Q 射击 · 1~9 选远程 · 右键 按住瞄准/松开发射 · F 护盾 · Shift 闪避 · A/D 移动 · Space 跳跃 · Esc 设置（iPad 模式：设置 → 操作）';
const HINT_DUO = '双人分控 ｜ 腿位：方向键/WASD · Space 跳 · S 快落 · Shift 闪避 ｜ 手位：鼠标瞄准 · 左键近战 · Q 射击 · 右键按住瞄准/滚轮换远程/松开发射 · 1~9 选技能 · F 举盾';
const HINT_ONE_EN = 'LMB melee · Q shoot · 1~9 ranged · RMB aim · F shield · Shift dash · A/D move · Space jump · Esc settings (iPad mode: Settings → Controls)';
const HINT_DUO_EN = 'Split ｜ Feet: arrows/WASD · Space · Shift dash ｜ Hands: mouse aim · LMB melee · Q shoot · 1~9 skills · F shield';
const HINT_IPAD = '左下 ← / → 走 · 右下 跳 / 冲刺 / 举盾 · 点战场＝挥刀，按住＝连射 · 技能与换刀点上排技能条 · 按住 1 秒再滑＝滑动式攻击 · 1 秒内直接滑＝移动画面 · 换回电脑：设置 → 操作';
const HINT_IPAD_EN = 'Keys bottom-left: ←/→ · Jump/Dash/Melee/Shield/Swap/Shoot · skills 1~3 · tap = slash, hold = fire · hold 1s + slide = swipe attack · slide <1s = move view · PC: Settings → Controls';
function syncHint() {
  const el = document.getElementById('hud');
  if (!el) return;
  const en = settings.lang === 'en';
  if (ipadMode()) { el.textContent = en ? HINT_IPAD_EN : HINT_IPAD; return; }
  el.textContent = duoOn() ? (en ? HINT_DUO_EN : HINT_DUO) : (en ? HINT_ONE_EN : HINT_ONE);
}

// ── 新手引导 / Tutorial ─────────────────────────────────────────
// 首次进游戏先弹一张卡（Start / Skip tutorial），Skip 写 localStorage 不再弹；
// 之后是 8 步“做到才前进”的提示，不打断战斗，只贴在画面下方。
const TUT_KEY = 'knight2d.tutorialSeen';       // 跟 knight2d.settings 并存，互不覆盖
function tutSeen() { try { return localStorage.getItem(TUT_KEY) === '1'; } catch (e) { return false; } }
function tutMarkSeen() { try { localStorage.setItem(TUT_KEY, '1'); } catch (e) { } }
function tutClearSeen() { try { localStorage.removeItem(TUT_KEY); } catch (e) { } }

// 顺序固定 1→8：每一步都真的检测到动作才进下一步
const TUT_STEPS = [
  { id: 'move', cn: 'A / D 左右移动', en: 'A / D to move',
    hcn: '按住 A 或 D 走起来（方向键 ← → 也行）', hen: 'Hold A or D to walk (arrow keys work too)' },
  { id: 'jump', cn: 'Space 跳跃', en: 'Space to jump',
    hcn: '按一下空格起跳（W / ↑ 也行），按住跳得更高', hen: 'Tap Space to jump (W / ↑ work too) — hold for a higher jump' },
  { id: 'dash', cn: 'Shift 冲刺', en: 'Shift to dash',
    hcn: '冲刺能穿过弹幕，还带一小段无敌帧', hen: 'Dash slips through bullets and has a short invincible window' },
  { id: 'melee', cn: '左键 近战', en: 'LMB melee',
    hcn: '鼠标指哪边就打哪边，弧线跟着准星走（滚轮换武器）', hen: 'Your blade swings toward the cursor — the arc follows it (wheel swaps blades)' },
  { id: 'ranged', cn: 'Q 灵矢 · 1~9 技能', en: 'Q bolt · 1~9 skills',
    hcn: 'Q 放灵矢（按住连射）；数字键 1~9 直接施放对应技能', hen: 'Q fires the bolt (hold to auto-fire); keys 1~9 cast the matching skill' },
  { id: 'shield', cn: 'F 举盾 · 右键 瞄准', en: 'F shield · RMB aim',
    hcn: 'F 举盾挡正面来的弹；右键按住瞄准、松开才发射', hen: 'F raises the shield against frontal shots; hold RMB to aim, release to fire' },
  { id: 'settings', cn: 'Esc 设置', en: 'Esc settings',
    hcn: '里面能切语言 / 难度 / 操作方式（PC·iPad）/ 屏幕震动', hen: 'Language, difficulty, controls (PC / iPad) and screen shake all live in there' },
  { id: 'perk', cn: 'Boss 能力永久保留', en: 'Boss powers are permanent',
    hcn: '这个能力永久跟着你：学得越多，血量和伤害越高（7 招 = 双倍）', hen: 'This power stays forever — the more you learn, the more HP and damage you get (7 = double)' },
];
const tut = { card: false, active: false, step: 0, done: false, flash: 0, t: 0 };
function tutOnBeginRun() {                       // 选人页点开始、第 1 关开局前：第一次才弹
  if (tutSeen() || tut.active) return;
  tut.card = true; tut.step = 0; tut.done = false; tut.flash = 0;
}
function tutStart() { tut.card = false; tut.active = true; tut.step = 0; tut.done = false; tut.flash = .4; }
function tutSkip() { tut.card = false; tut.active = false; tut.done = true; tutMarkSeen(); }
// 设置里点「新手引导」：立刻从第 1 步重播；不写 seen 标记（seen 保持原样，别把玩家辛苦攒的进度记录改掉）
function tutReplay() { settingsOpen = false; levelPick = false; orderEdit = null; tut.card = false; tut.active = true; tut.step = 0; tut.done = false; tut.flash = .5; }
// 卡片按钮几何（画和点击共用一套）
// 现在只留一个「开始」按钮：这张卡不能跳过 —— 谁都不能一键略过键位学习
const TC = { w: 700, h: 470, x: (VW - 700) / 2, y: 48 };
function tutBtnRect(k) { return { x: TC.x + TC.w / 2 - 150, y: TC.y + TC.h - 74, w: 300, h: 50 }; }
function tutCardClick(x, y) {
  const b0 = tutBtnRect(0);
  if (x > b0.x && x < b0.x + b0.w && y > b0.y && y < b0.y + b0.h) { tutStart(); return true; }
  return false;
}
// 每帧检查“这一步的动作做了没”
function tutTick() {
  if (!tut.active || tut.card || tut.done) return;
  const s = TUT_STEPS[tut.step];
  if (!s) { tut.active = false; return; }
  let hit = false;
  switch (s.id) {
    case 'move': hit = held('KeyA') || held('KeyD') || held('ArrowLeft') || held('ArrowRight'); break;
    case 'jump': hit = tapped('Space') || tapped('KeyW') || tapped('ArrowUp'); break;
    case 'dash': hit = tapped('ShiftLeft') || tapped('ShiftRight') || tapped('KeyK') || mouse.dash || vpressed.has('ShiftLeft'); break;
    case 'melee': hit = mouse.down || vMelee || player.atkCD > 0; break;
    case 'ranged': hit = player.rCD > 0 || player.cd.some(v => v > 0); break;
    case 'shield': hit = !!player.shellUp || mouse.aiming || mouse.right; break;
    case 'settings': hit = settingsOpen; break;
    case 'perk': hit = player.bs.length > 0; break;
  }
  if (!hit) return;
  tut.step++; tut.flash = .45;
  if (tut.step >= TUT_STEPS.length) { tut.active = false; tut.done = true; tutMarkSeen(); }
}

// ── 语言：中文 / English（只这两种）────────────────────────────────
// 画到画布上的字统一过一张字典，所以不用逐个改 fillText；拼出来的长句另用 T(中, 英)
const EN = {
  // 通用
  '开': 'ON', '关': 'OFF', '强': 'STRONG', '标准': 'STD', '轻微': 'LITE', '满级': 'MAX', '精简': 'LITE',
  '设置 · SETTINGS': 'SETTINGS', 'Esc 关闭': 'Esc closes', 'Esc 也可关闭': 'Esc also closes',
  // 选人
  '选 择 你 的 骑 士': 'C H O O S E   Y O U R   K N I G H T',
  '三个角色血、伤害、移速、冷却与被动都不同；选过之后下次打开沿用': 'Each knight differs in HP, damage, speed, cooldown and passive · your pick is remembered',
  'A / D 或 ← → 切换   ·   Enter 或 左键 确认   ·   1~3 直接选': 'A / D or ← →  switch   ·   Enter or click  confirm   ·   1~3  pick',
  '按 Enter 或点这张卡出发': 'Press Enter or click this card to begin', '上次': 'LAST',
  '生命': 'HP', '伤害': 'DMG', '移速': 'SPD', '冷却': 'COOL',
  // 角色
  '苍蓝骑士': 'AZURE', '霜誓骑士': 'FROST', '赤誓骑士': 'CRIMSON',
  '均衡 · 蓝焰': 'Balanced · Blue Flame', '迅捷 · 冷白': 'Swift · Cold White', '重装 · 暗红': 'Heavy · Dark Red',
  '五维最稳，适合先熟悉手感': 'Most balanced — best for learning the feel',
  '跑得快、冷却短，脆一点': 'Fast, short cooldowns, a little fragile',
  '血厚伤害高，动作稍慢': 'Tanky and hard-hitting, a bit slower',
  '闪现冷却 −30%': 'Dash cooldown −30%', '受到的伤害 −12%': 'Damage taken −12%', '击杀额外 +2 充能': 'Kills grant +2 extra charge',
  // 关卡
  '断罪回廊': 'HALL OF CONVICTION', '骑士誓约': 'THE KNIGHT’S OATH', '熔炉地牢': 'FORGE DUNGEON',
  '冰封断桥': 'FROZEN SPAN', '群魔回廊': 'DEMON GALLERY', '深渊王座': 'THRONE OF THE ABYSS',
  '冥河渡口': 'STYX CROSSING', '终末圣所': 'SANCTUM OF NIGHT',
  // 技能 / 武器
  '灵矢': 'BOLT', '裂空': 'RIFT', '陨星': 'METEOR', '万刃': 'EDGE',
  '血月': 'MOON', '霜矛': 'FROST', '焰浪': 'FLAME', '影袭': 'SHADE', '天罚': 'JUDGE',
  '远程连射': 'Rapid bolts', '三道剑气': 'Three sword waves', '天降落雷': 'Call down lightning',
  '18 把追魂刃': '18 homing blades', '需充能满': 'Needs full charge', '穿透冰矛': 'Piercing ice spear',
  '七发火球': 'Seven fireballs', '八枚追踪暗弹': 'Eight homing dark bolts', '准星落光柱': 'Pillar at cursor',
  '长剑': 'SWORD', '巨剑': 'GREAT', '旋刃': 'WHIRL', '长枪': 'SPEAR', '双刃': 'TWIN', '战锤': 'MAUL',
  '三段连斩 · 第三斩放剑气': '3-hit combo · 3rd sends a wave', '重砸 · 强击退 · 双向冲击': 'Heavy slam · knockback',
  '回旋 · 打到身后 · 扫清弹幕': 'Spin · hits behind · clears shots', '远刺 · 前冲 · 贯穿': 'Thrust · lunge · pierce',
  '极速四连': 'Fast 4-hit', '裂地 · 范围震': 'Ground split · quake',
  // 设置行
  '双人分控': 'Two-player split', '难度': 'Difficulty',
  '易 / 中 / 难（中 = 原来的手感，默认）': 'Easy / Normal / Hard (Normal = original balance)', '易': 'EASY', '中': 'NORMAL', '难': 'HARD',
  '点一关直接跳过去：满血、重刷这关，牢门在你背后关上': 'Click a level to jump straight there: full HP, fresh waves, door slams behind you',
  '当前': 'NOW', '牢 门 锁 死': 'CELL LOCKED',
  '牢门已开 · 走进去': 'GATE OPEN · WALK THROUGH', '牢门正在升起……': 'THE CELL DOOR IS RISING', '特效强度': 'Effects level', '技能栏位置': 'Skill bar layout',
  '远程技能排序': 'Ranged order', '近战武器排序': 'Melee order', '准星吸附': 'Aim assist',
  '瞄准虚线': 'Aim guide line', '震动强度': 'Screen shake', '返回游戏': 'Resume game', '语言 / Language': 'Language',
  '中文 / English（右上角按钮或按 L 也能切）': '中文 / English (top-right button or press L)',
  '滚轮': 'WHEEL',
  '近战 · 滚轮换 · 左键砍': 'MELEE · wheel · LMB', '远程 · 1~9 选 · Q 射击': 'RANGED · 1~9 · Q',
  '强化': 'ENRAGED', '打': 'HIT', '重': 'HEAVY', '格弹': 'PARRY', '斩 · 回充': 'HIT · RECHARGE', '打断': 'INTERRUPT',
  '坠 落': 'FALL', '共鸣': 'RESONANCE', '抓': 'GRAB', '砸': 'SLAM', '伸': 'REACH', '烧': 'BURN', '手': 'HAND',
  '腿位：方向键/Space/Shift ｜ 手位：鼠标/Q/1~9': 'Feet: arrows/Space/Shift ｜ Hands: mouse/Q/1~9',
  '满级（默认，光效最猛）/ 标准 / 精简': 'Max (default, strongest) / Std / Lite',
  '技能栏与武器栏放哪、谁在上（点头切换）': 'Where the bars sit and which one is on top (click to switch)',
  '点开：先点一格，再点另一格就交换（1~9 跟着走）': 'Open: click one slot, then another, to swap (keys 1~9 follow)',
  '点开：滚轮切换顺序按你排的来': 'Open: wheel order follows your layout',
  '准星附近有敌人时微调弹道': 'Nudges your shots toward nearby foes',
  '角色到准星的虚线': 'Dashed line from knight to cursor',
  '强 / 标准 / 轻微 / 关（改小可护眼）': 'Strong / Std / Lite / Off (lower is easier on the eyes)',
  '顶部·近战上': 'Top · melee first', '顶部·远程上': 'Top · ranged first',
  '底部·近战上': 'Bottom · melee first', '底部·远程上': 'Bottom · ranged first',
  '远程技能排序 · 1~9 键位': 'Ranged order · keys 1~9', '近战武器排序 · 滚轮顺序': 'Melee order · wheel',
  '先点一格，再点另一格交换': 'Click one slot, then another, to swap', '还原默认': 'Reset defaults', '完成': 'Done',
  // 战斗提示
  '肃 清 一 切': 'C L E A R   T H E M   A L L', '区 域 已 肃 清': 'A R E A   C L E A R', '正在深入……': 'Going deeper…',
  '堕 入 深 渊': 'F A L L E N   I N T O   T H E   A B Y S S', '深 渊 已 静': 'T H E   A B Y S S   I S   Q U I E T',
  'Enter 重来 · C 换角色': 'Enter retry · C change knight', 'Enter 再来一遍 · C 换角色': 'Enter again · C change knight',
  'WARNING · 全屏攻击': 'WARNING · FULL-SCREEN ATTACK',
  '全屏落雨': 'RAIN OF BLADES', '全屏光柱': 'PILLAR BARRAGE', '全屏审判': 'FINAL JUDGMENT', '全屏爆环': 'NOVA RING',
  '贴地冲击墙（跳过去）': 'GROUND WALL (jump over it)',
  '免疫 · 打头': 'IMMUNE · HIT THE HEAD', '格挡': 'BLOCK', '盾 破': 'SHIELD BROKEN', '盾 破 · 修复中': 'BROKEN · REPAIRING',
  '血月充能满（按住右键选 5 后松开发射）': 'Blood Moon charged (hold RMB, pick 5, release to fire)',
  '共鸣 · 冷却 ×1.3': 'RESONANCE · COOLDOWN ×1.3',
  '腿位 P2': 'FEET P2', '手位 P1': 'HANDS P1',
  '←→ 移动 · Space 跳 · Shift 闪避': '←→ move · Space jump · Shift dash',
  '鼠标 · 左键近战 · Q 射击 · 1~9': 'mouse · LMB melee · Q shoot · 1~9',
  '腿位 P2：方向键 / WASD 移动 · Space 跳 · S 快落 · Shift 闪避': 'FEET P2: arrows / WASD · Space jump · S fast-fall · Shift dash',
  '手位 P1：鼠标瞄准 · 左键近战 · Q 射击 · 右键按住瞄准 · 1~9 选技能': 'HANDS P1: mouse aim · LMB melee · Q shoot · RMB hold aim · 1~9 skills',
  '两人同时动手会触发「共鸣」：技能与闪避冷却回得更快': 'Acting together triggers RESONANCE: skills and dash recharge faster',
  // 怪 / Boss
  '腐躯': 'HUSK', '狂徒': 'CHARGER', '祭徒': 'ACOLYTE', '小魔': 'IMP', '屠夫': 'BUTCHER', '骨翼': 'BONEWING',
  '咒像': 'HEX IDOL', '浮空魔': 'SKYFIEND', '守夜人': 'NIGHTWATCH', '裂肢': 'CRAWLER', '钟卫': 'BELLWARD',
  '幽魂': 'WRAITH', '抛弹手': 'LOBBER', '深渊执刑者': 'ABYSS EXECUTIONER', '霜冠君主': 'FROSTCROWN',
  '铁誓守门人': 'IRON WARDEN', '叛誓骑士': 'OATHBREAKER', '熔铸巨像': 'MOLTEN COLOSSUS', '霜牙': 'FROSTFANG',
  '万魔之母': 'BROODMOTHER', '冥河摆渡人': 'FERRYMAN',
  // 战斗飘字 / 短标签
  '冰封': 'FROZEN', '破冰': 'THAW', '破冰 · 减速': 'THAW · SLOWED', '减速': 'SLOWED', '灼烧': 'BURN', '燃烧': 'BURNING',
  '烧尽': 'BURNT OUT', '爱心': 'HEART', '金币': 'COIN', '水晶': 'CRYSTAL', '钻石': 'DIAMOND',
  '瞬移落点': 'TELEPORT', '钩': 'HOOK', '生命已满': 'HP FULL', '扑空': 'MISS', '闪开': 'DODGED',
  '被粘住': 'STUCK', '甲壳扛住': 'SHELL HELD', '打头': 'HEADSHOT', '连带': 'CHAIN', '第1格：': 'SLOT 1:',
};
function tr(s) { return settings.lang === 'en' ? (EN[s] || s) : s; }
function T(zh, en) { return settings.lang === 'en' ? en : zh; }
function langLabel() { return settings.lang === 'en' ? 'EN' : '中文'; }
function toggleLang() {
  settings.lang = settings.lang === 'en' ? 'zh' : 'en'; saveSettings(); syncHint();
  // 游戏里切语言也同步回站点，回到首页就是同一种语言
  try { localStorage.setItem('xzLang2', settings.lang); } catch (e) { }
}

// ── 难度：易 / 中 / 难（中 = 原来的手感，默认）──────────────────────
// php 角色血量倍率 · take 受伤倍率 · ehp 怪血量 · edmg 怪伤害 · ecd 怪出手间隔（越大越慢）
const DIFF = {
  easy: { label: '易', php: 1.35, take: .70, ehp: .85, edmg: .80, ecd: 1.30 },
  std: { label: '中', php: 1.00, take: 1.00, ehp: 1.00, edmg: 1.00, ecd: 1.00 },
  hard: { label: '难', php: .88, take: 1.30, ehp: 1.18, edmg: 1.20, ecd: .78 },
};
function diffK() { return DIFF[settings.diff] || DIFF.std; }
function diffLabel() { return tr(diffK().label); }
function charMaxHp() { return Math.round(CH().hp * diffK().php * perkK()); }
function cycleDiff() {
  settings.diff = settings.diff === 'std' ? 'hard' : settings.diff === 'hard' ? 'easy' : 'std';
  // 当场重算血上限，按原比例留血（防止切难度回血/爆血）
  if (player && player.maxhp > 0) {
    const ratio = clamp(player.hp / player.maxhp, 0, 1);
    player.maxhp = charMaxHp();
    player.hp = clamp(ratio * player.maxhp, 1, player.maxhp);
  }
  saveSettings();
}
// 画布文字统一翻译：不改任何一处 fillText 调用
function hookText(c) {
  if (c.__i18n) return; c.__i18n = true;
  const orig = c.fillText.bind(c);
  c.fillText = (t, x, y, w) => orig(tr(String(t)), x, y, w);
}
syncHint();
hookText(ctx); hookText(pctx);
let settingsOpen = false;
let resetConfirm = false;   // “重新开始”二次确认弹窗
let levelPick = false;                   // 测试选关面板
let orderEdit = null, orderSel = -1;     // 排序子面板：'skill' | 'melee' | null；orderSel 选中格

// ── 小工具 ──────────────────────────────────────────────────────
const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - Math.pow(1 - t, 3);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
// '#rrggbb' → 'r,g,b'（烟团要往 rgba 里塞颜色，直接存十六进制更好写）
const hexRgb = h => {
  if (!h || h[0] !== '#') return h || '60,50,44';
  const v = parseInt(h.slice(1), 16);
  return `${(v >> 16) & 255},${(v >> 8) & 255},${v & 255}`;
};
// 火焰/烟用的小贴图：一帧要画几十上百团火，每团都 createRadialGradient 太贵，
// 预渲染成 64×64 的软光斑，之后只 drawImage + globalAlpha，边缘也自然柔和，不会有硬三角
const _sprCache = {};
function spr(key, stops) {
  if (_sprCache[key]) return _sprCache[key];
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g2 = c.getContext('2d');
  const grd = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
  for (const s of stops) grd.addColorStop(s[0], s[1]);
  g2.fillStyle = grd; g2.fillRect(0, 0, 64, 64);
  _sprCache[key] = c;
  return c;
}
const sprFireHot = () => spr('fhot', [[0, 'rgba(255,255,242,1)'], [.22, 'rgba(255,236,180,.95)'], [.55, 'rgba(255,150,60,.5)'], [1, 'rgba(255,60,10,0)']]);
const sprFireMid = () => spr('fmid', [[0, 'rgba(255,226,160,.95)'], [.3, 'rgba(255,160,60,.72)'], [.65, 'rgba(255,85,22,.32)'], [1, 'rgba(200,40,8,0)']]);
const sprFireRed = () => spr('fred', [[0, 'rgba(255,160,70,.8)'], [.4, 'rgba(255,95,30,.45)'], [1, 'rgba(150,25,8,0)']]);
const sprSmoke = () => spr('smk', [[0, 'rgba(52,38,30,.55)'], [.45, 'rgba(40,30,24,.3)'], [.75, 'rgba(30,22,18,.1)'], [1, 'rgba(24,17,14,0)']]);
// 贴图绘制：一张软光斑按目标尺寸拉伸 + 旋转，省掉每帧新建渐变
function drawBlob(img, x, y, rw, rh, rot, alpha, lighter) {
  ctx.save();
  if (lighter) ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(alpha, 0, 1);
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.drawImage(img, -rw, -rh, rw * 2, rh * 2);
  ctx.restore();
}
// 一簇火苗：底宽热、中橙、尖细，多段错开叠出弯的火焰轮廓（比一条三角好看太多）
// 每段都带一点高频抖动，火就会"舔"，不会像一摞固定的椭圆
function drawFlame(x, y, h, w, ph, alpha, sway) {
  const sw = sway === undefined ? Math.sin(ph * 7) * w * .55 : sway;
  const jit = (o) => (Math.sin(ph * 11 + o) * .5 + Math.sin(ph * 23.7 + o * 2.3) * .34) * w * .16;
  // 火根：压扁的一团橙，先铺住地面
  drawBlob(sprFireMid(), x + sw * .04, y - h * .07, w * 1.1, h * .2, 0, alpha * .95, true);
  // 白心：只留很小一颗，别糊成一片白纸
  drawBlob(sprFireHot(), x + sw * .1, y - h * .16, w * .46, h * .2, 0, alpha * .6, true);
  // 腰：主焰，比根部收三成，往上错半拍
  drawBlob(sprFireMid(), x + sw * .26 + jit(0), y - h * .36, w * .74, h * .3, 0, alpha * .88, true);
  // 肩：再收一圈，开始变细
  drawBlob(sprFireMid(), x + sw * .54 + jit(1), y - h * .58, w * .46, h * .28, 0, alpha * .7, true);
  // 尖：一条细长的红焰，末梢一晃一晃地收掉
  drawBlob(sprFireRed(), x + sw * .8 + jit(2), y - h * .8, w * .24, h * .26, 0, alpha * .55, true);
  // 舌：飘在外面的一小片碎火，让轮廓不是一条平滑的锥子
  drawBlob(sprFireRed(), x + sw * 1.02 + jit(3), y - h * .96, w * .15, h * .17, 0, alpha * .34, true);
}

// ── 粒子与特效 ──────────────────────────────────────────────────
const parts = [], arcs = [], rings = [], bolts = [], blades = [], texts = [], echoes = [], scorches = [], pendingFx = [], hazards = [], corpses = [];
// 敌人新增的两种"不是子弹也不是柱子"的招：横贯全场的烧线、连着你不放的吸魂线
const beams = [], tethers = [];
// 陨星：下落的陨石本体、落点符文圈、落点留下的"灭不掉的火"地带
const meteors = [], flames = [];
let meteorMark = null;
let picks = [];                            // 怪物掉落物：金币 / 水晶 / 钻石
const wallet = { coin: 0, crystal: 0, diamond: 0 };   // 钱包（跨局存盘，买皮肤先用它）
try {
  const w0 = JSON.parse(localStorage.getItem('knight2d.wallet') || 'null');
  if (w0) for (const k in wallet) wallet[k] = Math.max(0, Math.round(w0[k] || 0));
} catch (e) {}
function saveWallet() { try { localStorage.setItem('knight2d.wallet', JSON.stringify(wallet)); } catch (e) {} }
let slowT = 0;
function kick(x, y, n, cfg) {
  cfg = cfg || {};
  for (let i = 0; i < n; i++) {
    if (parts.length > 1200) break;
    const a = cfg.dir !== undefined ? cfg.dir + rand(-.7, .7) : rand(0, TAU);
    const sp = rand(cfg.sp0 || 120, cfg.sp1 || 420);
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * (cfg.flat ? .35 : 1),
      life: rand(cfg.l0 || .18, cfg.l1 || .5), t: 0, r: rand(cfg.r0 || 1.2, cfg.r1 || 3.4),
      c: cfg.c || '#ffd9a0', grav: cfg.grav !== undefined ? cfg.grav : 220, drag: cfg.drag || .9 });
  }
}
function floatText(x, y, s, c, size) {
  texts.push({ x: x + rand(-8, 8), y: y - rand(0, 18), s, c: c || '#ffe6c4', size: size || 20, t: 0, life: .85, vy: -46 });
}
let hitstop = 0, shake = 0, flash = 0, chroma = 0, zoom = 0;
function impact(power) {
  hitstop = Math.max(hitstop, Math.min(.12, .03 + power * .016));
  shake = Math.max(shake, 2.2 + power * 1.7);
  chroma = Math.max(chroma, power * .3);
  zoom = Math.max(zoom, Math.min(.028, power * .008));
  if (power > 2) flash = Math.max(flash, Math.min(.07, power * .012));
}

// 死亡特效：残影 + 魂柱 + 上飘魂火 + 碎裂 + 冲击环（Boss 额外慢镜与超环）
function killFx(e) {
  const boss = !!e.boss;
  const tint = e.k === 'skyshot' ? '150,212,255' : e.k === 'caster' || e.k === 'hex' ? '190,150,255'
    : e.k === 'imp' ? '255,120,190' : boss ? '255,80,115' : '255,110,140';
  const cx = e.x, cy = e.y - e.h * .5;
  // ① 残影：原地留一个会下沉、压扁、淡出的剪影
  corpses.push({ x: e.x, y: e.y, w: e.w, h: e.h, c: e.color, tint, t: 0,
    life: boss ? 1.7 : .95, boss, sink: boss ? 16 : 10 });
  // ② 魂柱：从头顶冲上天的细光柱
  boltFx(cx, e.y - e.h - (boss ? 210 : 120), cx, e.y, tint, 10, boss ? .5 : .34);
  // ③ 上飘魂火：慢慢升、越飘越散
  for (let i = 0; i < (boss ? 46 : 18); i++) {
    const a = rand(0, TAU), sp = rand(20, 120);
    parts.push({ x: cx + rand(-e.w * .5, e.w * .5), y: cy + rand(-e.h * .5, e.h * .4),
      vx: Math.cos(a) * sp, vy: -rand(60, 200), t: 0, life: rand(.55, 1.25),
      r: rand(1.4, 3.2), c: i % 3 ? 'rgb(' + tint + ')' : '#ffffff', grav: -70, drag: .94 });
  }
  // ④ 碎裂：身体碎块向外炸开再落地
  const nd = boss ? 46 : 16;
  for (let i = 0; i < nd; i++) {
    const a = rand(0, TAU), sp = rand(140, boss ? 620 : 380);
    parts.push({ x: cx + rand(-e.w * .4, e.w * .4), y: cy + rand(-e.h * .4, e.h * .4),
      vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(80, 300), t: 0,
      life: rand(.5, 1.1), r: rand(2, 4.6), c: i % 2 ? e.color : 'rgb(' + tint + ')',
      grav: 540, drag: .84, deb: true, rot: rand(0, TAU), spin: rand(-12, 12) });
  }
  // ⑤ 冲击环：由内向外三圈 + 一团核心白光
  parts.push({ x: cx, y: cy, vx: 0, vy: 0, t: 0, life: .3, r: (boss ? 90 : 42) + e.w, c: '255,255,255', grav: 0, drag: 0, bloom: true });
  ringFx(cx, cy, boss ? 300 : 110, '255,255,255', boss ? .5 : .3, boss ? 12 : 5);
  ringFx(cx, cy, boss ? 420 : 150, tint, boss ? .7 : .42, boss ? 22 : 9);
  ringFx(cx, e.y, boss ? 340 : 90, tint, boss ? .6 : .36, boss ? 14 : 6);
  kick(cx, cy, boss ? 90 : 26, { c: 'rgb(' + tint + ')', sp0: 200, sp1: boss ? 900 : 560, grav: 260, l0: .25, l1: .9 });
  // ⑥ Boss：慢镜 + 大震 + 爆光，收尾更有分量
  if (boss) {
    slowT = Math.max(slowT, .55);
    impact(4.6); chroma = Math.max(chroma, 1.6); zoom = Math.max(zoom, .05);
    shake = Math.max(shake, 10);
    flash = Math.max(flash, .22);
  } else {
    impact(2.2); zoom = Math.max(zoom, .022);
  }
}

// 命中火花：白热核心 + 三环 + 斩线十字 + 拖尾火星 + 碎屑（越重越猛）
function hitBurst(x, y, ang, power, rgb) {
  const c = rgb || '255,235,220';
  const pw = clamp(power, .6, 5);
  // 白热核心：一层快速炸开的光团
  parts.push({ x, y, vx: 0, vy: 0, t: 0, life: .14, r: 16 + pw * 12, c: '255,255,255', grav: 0, drag: 0, bloom: true });
  parts.push({ x, y, vx: 0, vy: 0, t: 0, life: .26, r: 30 + pw * 22, c: c, grav: 0, drag: 0, bloom: true });
  // 冲击环：内白 / 中彩 / 外细
  ringFx(x, y, 34 + pw * 26, c, .3 + pw * .05, 4 + pw * 2.4);
  ringFx(x, y, 16 + pw * 11, '255,255,255', .16, 3);
  ringFx(x, y, 66 + pw * 40, c, .4, 1.6);
  // 斩线：主方向重斩 + 两侧交叉细线（十字爆闪）
  arcFx(x, y, ang, 34 + pw * 24, 1.7, { c, w: 12 + pw * 8, life: .2 });
  arcFx(x, y, ang + 1.9, 24 + pw * 16, 1.2, { c: '255,255,255', w: 5 + pw * 3, life: .14 });
  arcFx(x, y, ang - 1.9, 24 + pw * 16, 1.2, { c: '255,255,255', w: 5 + pw * 3, life: .14 });
  // 拖尾火星（细长流光，比圆点更"打"）
  const ns = Math.round(12 + pw * 9);
  for (let i = 0; i < ns; i++) {
    const a = ang + rand(-1.45, 1.45), sp = rand(500, 1180) * (.6 + pw * .3);
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(0, 150), t: 0,
      life: rand(.28, .55), r: rand(1.8, 3.6), c: i % 3 ? '#ffffff' : 'rgb(' + c + ')',
      grav: 240, drag: .9, streak: true });
  }
  // 碎屑方块：翻滚的实体碎片
  const nd = Math.round(9 + pw * 7);
  for (let i = 0; i < nd; i++) {
    const a = ang + rand(-1.7, 1.7), sp = rand(200, 520) * (.7 + pw * .3);
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(80, 300), t: 0,
      life: rand(.6, 1.1), r: rand(2.2, 5.4), c: i % 2 ? '#ffd9a0' : 'rgb(' + c + ')',
      grav: 520, drag: .82, deb: true, rot: rand(0, TAU), spin: rand(-11, 11) });
  }
  // 悬浮余烬：慢慢上飘、拉长命中后的存在感
  for (let i = 0; i < Math.round(5 + pw * 4); i++) {
    const a = rand(0, TAU), sp = rand(40, 180);
    parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(40, 140), t: 0,
      life: rand(.75, 1.3), r: rand(1.3, 2.8), c: i % 2 ? '#fff3d6' : 'rgb(' + c + ')',
      grav: -60, drag: .9 });
  }
  // 沿斩击方向喷出的主火花流
  kick(x, y, Math.round(22 + pw * 16), { c: 'rgb(' + c + ')', dir: ang, sp0: 240 + pw * 80, sp1: 700 + pw * 240, grav: 140, l0: .12, l1: .42 });
  // 地面碎尘（横向压扁）
  kick(x, y + 4, Math.round(8 + pw * 5), { c: 'rgba(190,205,235,.55)', dir: 0, sp0: 220, sp1: 580, flat: true, grav: 60, l0: .16, l1: .4, r0: 2, r1: 5 });
}

// ── 地形：每个关卡自己的平台表 ───────────────────────────────────
// p = { x, y, w, h, kind: 'stone'|'ice'|'ember' }  y 是顶面
function plat(x, y, w, kind) { return { x, y, w, h: 320, kind: kind || 'stone' }; }

const LEVELS = [
  {
    name: '断罪回廊', sub: 'THE HALL OF CONVICTION',
    sky: ['#04070f', '#0a1728', '#03060c'], haze: '#17304d', accent: '#79b4ff', moon: '#a9ccff',
    plats: [plat(0, FLOOR, 1700), plat(520, 392, 150), plat(860, 350, 120), plat(1120, 404, 130)],
    waves: [
      [{ k: 'husk', n: 3 }], [{ k: 'husk', n: 3 }, { k: 'caster', n: 1 }],
      [{ k: 'warden', n: 1 }],                                    // 关底：铁誓守门人
    ],
  },
  {
    name: '骑士誓约', sub: 'THE KNIGHT’S OATH',
    sky: ['#050810', '#0c1a30', '#04070e'], haze: '#1b3a5c', accent: '#8fbcff', moon: '#8fb7ff',
    plats: [plat(0, FLOOR, 520), plat(600, 442, 600), plat(1290, FLOOR, 410),
            plat(300, 380, 130), plat(760, 344, 150), plat(1330, 372, 140)],
    waves: [
      [{ k: 'husk', n: 4 }, { k: 'caster', n: 1 }],
      [{ k: 'charger', n: 2 }, { k: 'husk', n: 3 }, { k: 'caster', n: 1 }, { k: 'skyshot', n: 1 }, { k: 'vigil', n: 1 }],
      [{ k: 'oath', n: 1 }],                                      // 关底：叛誓骑士
    ],
  },
  {
    name: '熔炉地牢', sub: 'THE FORGE DUNGEON',
    sky: ['#050810', '#102033', '#03060c'], haze: '#1d3550', accent: '#ff9a5c', moon: '#9ec4ff',
    lava: true,
    plats: [plat(0, FLOOR, 430, 'ember'), plat(540, 450, 420, 'ember'), plat(1090, FLOOR, 300, 'ember'),
            plat(1420, 430, 280, 'ember'), plat(380, 356, 120), plat(900, 330, 140), plat(1250, 348, 130)],
    waves: [
      [{ k: 'imp', n: 4 }, { k: 'charger', n: 2 }, { k: 'limb', n: 2 }],
      [{ k: 'imp', n: 3 }, { k: 'brute', n: 1 }, { k: 'caster', n: 2 }, { k: 'skyshot', n: 1 }, { k: 'mortar', n: 1 }],
      [{ k: 'golem', n: 1 }],                                     // 关底：熔铸巨像
    ],
  },
  {
    name: '冰封断桥', sub: 'THE FROZEN SPAN',
    sky: ['#050a14', '#0d1e36', '#03060d'], haze: '#1e3f63', accent: '#8fe6ff', moon: '#c3e8ff',
    plats: [plat(0, 470, 300, 'ice'), plat(380, 440, 200, 'ice'), plat(660, 470, 240, 'ice'),
            plat(980, 430, 240, 'ice'), plat(1310, 470, 390, 'ice'),
            plat(250, 340, 120, 'ice'), plat(700, 322, 150, 'ice'), plat(1080, 356, 140, 'ice')],
    waves: [
      [{ k: 'caster', n: 3 }, { k: 'imp', n: 2 }, { k: 'wraith', n: 2 }],
      [{ k: 'charger', n: 3 }, { k: 'caster', n: 2 }, { k: 'husk', n: 2 }, { k: 'skyshot', n: 1 }, { k: 'bell', n: 1 }, { k: 'vigil', n: 1 }],
      [{ k: 'frostfang', n: 1 }],                                 // 关底：霜牙
    ],
  },
  {
    name: '群魔回廊', sub: 'THE DEMON GALLERY',
    sky: ['#04070e', '#0a1830', '#02050b'], haze: '#14304e', accent: '#a98cff', moon: '#8ea8ff',
    plats: [plat(0, 470, 1700),
            plat(120, 372, 120), plat(420, 330, 130), plat(730, 386, 150),
            plat(1020, 336, 140), plat(1300, 380, 150), plat(1520, 320, 130)],
    waves: [
      [{ k: 'husk', n: 4 }, { k: 'imp', n: 3 }, { k: 'limb', n: 1 }],
      [{ k: 'charger', n: 3 }, { k: 'caster', n: 2 }, { k: 'brute', n: 1 }, { k: 'skyshot', n: 1 }, { k: 'vigil', n: 1 }, { k: 'mortar', n: 1 }],
      [{ k: 'brute', n: 2 }, { k: 'imp', n: 4 }, { k: 'caster', n: 2 }, { k: 'skyshot', n: 2 }, { k: 'bell', n: 1 }],
      [{ k: 'brood', n: 1 }],                                     // 关底：万魔之母
    ],
  },
  {
    name: '深渊王座', sub: 'THRONE OF THE ABYSS',
    sky: ['#03050b', '#08142a', '#02040a'], haze: '#122a4a', accent: '#7fb6ff', moon: '#7fb6ff',
    plats: [plat(0, FLOOR, 1700), plat(240, 400, 110), plat(1360, 400, 110)],
    waves: [
      [{ k: 'husk', n: 4 }, { k: 'charger', n: 2 }, { k: 'skyshot', n: 1 }, { k: 'wraith', n: 2 }, { k: 'mortar', n: 1 }],
      [{ k: 'boss', n: 1 }],
    ],
  },
  // ── 新增：第 7 关 · 冥河渡口（断桩 + 黑水，掉下去算深渊）
  {
    name: '冥河渡口', sub: 'THE STYX CROSSING',
    sky: ['#04070e', '#0a1526', '#02040a'], haze: '#1b2c4f', accent: '#8fb0ff', moon: '#a4b8ff',
    water: true, void: true,
    plats: [plat(0, 470, 360, 'ash'), plat(470, 432, 220, 'ash'), plat(760, 470, 260, 'ash'),
            plat(1100, 420, 200, 'ash'), plat(1370, 470, 330, 'ash'),
            plat(240, 352, 140, 'ash'), plat(640, 330, 150, 'ash'), plat(1010, 340, 140, 'ash'), plat(1320, 330, 150, 'ash')],
    waves: [
      [{ k: 'wing', n: 2 }, { k: 'wraith', n: 2 }, { k: 'husk', n: 3 }, { k: 'skyshot', n: 1 }, { k: 'mortar', n: 1 }],
      [{ k: 'hex', n: 2 }, { k: 'wing', n: 2 }, { k: 'caster', n: 1 }],
      [{ k: 'wing', n: 3 }, { k: 'brute', n: 1 }, { k: 'hex', n: 2 }, { k: 'skyshot', n: 2 }, { k: 'wraith', n: 2 }, { k: 'bell', n: 1 }],
      [{ k: 'ferryman', n: 1 }],                                  // 关底：冥河摆渡人
    ],
  },
  // ── 新增：第 8 关 · 终末圣所（圣坛平地 + 两侧高台，霜冠君主）
  {
    name: '终末圣所', sub: 'THE SANCTUM OF NIGHT',
    sky: ['#03040a', '#0a1022', '#010206'], haze: '#2a1d4e', accent: '#c9a8ff', moon: '#bda8ff',
    sanctum: true,
    plats: [plat(0, 470, 1700, 'holy'), plat(180, 392, 160, 'holy'), plat(1360, 392, 160, 'holy'),
            plat(740, 360, 220, 'holy')],
    waves: [
      [{ k: 'wing', n: 3 }, { k: 'hex', n: 2 }, { k: 'skyshot', n: 2 }],
      [{ k: 'frostfang', n: 1 }],                                 // 守门：霜牙再登场
      [{ k: 'boss2', n: 1 }],                                     // 终局：霜冠君主（2200 血）
    ],
  },
];

// 安全复活点：找离 x 最近的地面级平台（顶面），没找到就退回基准地面
function safeSpot(x) {
  const plats = L().plats;
  let best = null, bd = 1e9;
  const pick = (list) => {
    for (const p of list) {
      const cx = clamp(x, p.x + 56, p.x + p.w - 56);
      const d = Math.abs(cx - x) + (p.y < FLOOR - 2 ? 800 : 0);   // 优先地面级平台
      if (d < bd) { bd = d; best = { x: cx, y: p.y }; }
    }
  };
  pick(plats.filter(p => p.w >= 120));
  if (!best) pick(plats);
  return best || { x: 300, y: FLOOR };
}

// ── 敌人定义 ────────────────────────────────────────────────────
const ENEMY_DEF = {
  // 腐躯：全场最弱的那只 —— 招式多、出手勤；血 62→95（七招叠起来之后整体 ×1.5，2026-12 调）
  husk:    { hp: 95,  speed: 96,  reach: 66,  dmg: 11, tele: .5,  w: 24, h: 46, color: '#8f2438', glow: '#ff4a63', name: '腐躯',
             cdMul: .8,            // 出手勤 20%（唯一的"强化"，伤害一律不加）
             shot: { kind: 'bone',  speed: 330, dmg: 9,  n: 1, spread: .0,  range: 460, cd0: 1.5, cd1: 2.6, tele: .45 } },
  charger: { hp: 140, speed: 128, reach: 82,  dmg: 16, tele: .62, w: 30, h: 44, color: '#a3341f', glow: '#ff7a35', name: '狂徒',
             shot: { kind: 'dart',  speed: 400, dmg: 11, n: 2, spread: .22, range: 380, cd0: 1.8, cd1: 3.0, tele: .5 } },
  caster:  { hp: 70,  speed: 72,  reach: 520, dmg: 12, tele: .8,  w: 22, h: 40, color: '#3b2a72', glow: '#b57bff', name: '祭徒',
             shot: { kind: 'orb',   speed: 300, dmg: 13, n: 3, spread: .34, range: 680, cd0: 1.2, cd1: 2.0, tele: .7 } },
  imp:     { hp: 50,  speed: 168, reach: 52,  dmg: 7,  tele: .48, w: 18, h: 30, color: '#7a2450', glow: '#ff5fa8', name: '小魔',
             shot: { kind: 'spark', speed: 430, dmg: 7,  n: 1, spread: .1,  range: 360, cd0: 1.4, cd1: 2.4, tele: .3 } },
  brute:   { hp: 315, speed: 82,  reach: 104, dmg: 22, tele: .85, w: 44, h: 74, color: '#6b2036', glow: '#ff3b57', name: '屠夫',
             shot: { kind: 'shock', speed: 260, dmg: 17, n: 1, spread: .0,  range: 560, cd0: 2.2, cd1: 3.4, tele: .75 } },
  boss:    { hp: 1900, speed: 120, reach: 160, dmg: 26, tele: .55, w: 70, h: 96, color: '#5c1024', glow: '#ff2f4d', name: '深渊执刑者',
             shot: { kind: 'meteor', speed: 260, dmg: 20, n: 5, spread: 1.1, range: 999, cd0: 1.6, cd1: 2.4, tele: .6 } },
  // ── 新增怪：骨翼（飞行，绕着玩家飘，俯冲掠过）、咒像（不动的炮台，三向追踪）
  wing:    { hp: 80,  speed: 182, reach: 62,  dmg: 11, tele: .36, w: 26, h: 34, color: '#4a1f6b', glow: '#c78bff', name: '骨翼',
             fly: true,
             shot: { kind: 'dart', speed: 430, dmg: 9,  n: 2, spread: .3,  range: 520, cd0: 1.4, cd1: 2.4, tele: .34 } },
  hex:     { hp: 175, speed: 0,   reach: 660, dmg: 15, tele: .9,  w: 30, h: 58, color: '#26305c', glow: '#8fa4ff', name: '咒像',
             turret: true,
             shot: { kind: 'orb',   speed: 268, dmg: 15, n: 3, spread: .5,  range: 760, cd0: 1.4, cd1: 2.4, tele: .7 } },
  // ── 高空射手：一直悬在头顶，从天上往下打角度弹，逼你走位
  skyshot: { hp: 160, speed: 205, reach: 76, dmg: 12, tele: .52, w: 28, h: 32, color: '#18244a', glow: '#9fd6ff', name: '浮空魔',
             fly: true, sky: true,
             shot: { kind: 'orb', speed: 336, dmg: 11, n: 3, spread: .2, range: 1200, cd0: 1.5, cd1: 2.4, tele: .5 } },
  // ── 新一批普通怪：守夜人（正面持盾，侧后方才吃满伤害）、裂肢（贴地扑咬）、
  //    钟卫（死后炸成一圈弹）、幽魂（无视地形直接飘过来）、抛弹手（抛物线砸你头顶）
  vigil:   { hp: 250, speed: 76,  reach: 86, dmg: 15, tele: .70, w: 34, h: 58, color: '#2b3d61', glow: '#9fc6ff', name: '守夜人',
             guardDir: true, frontGuard: .3,
             shot: { kind: 'shock', speed: 286, dmg: 14, n: 3, spread: .30, range: 520, cd0: 1.5, cd1: 2.3, tele: .54 } },
  limb:    { hp: 85,  speed: 208, reach: 56, dmg: 13, tele: .32, w: 32, h: 22, color: '#5c2c14', glow: '#ffb14a', name: '裂肢',
             crawl: true },
  bell:    { hp: 155, speed: 92,  reach: 76, dmg: 12, tele: .54, w: 26, h: 50, color: '#3d2a1b', glow: '#ffd06a', name: '钟卫',
             boom: 8 },
  wraith:  { hp: 115, speed: 118, reach: 62, dmg: 14, tele: .38, w: 24, h: 44, color: '#1f2c4e', glow: '#a8e2ff', name: '幽魂',
             fly: true, ghost: true,
             shot: { kind: 'dark', speed: 300, dmg: 11, n: 2, spread: .22, range: 560, cd0: 1.6, cd1: 2.4, tele: .34 } },
  mortar:  { hp: 200, speed: 64,  reach: 58, dmg: 18, tele: .82, w: 32, h: 56, color: '#4a3220', glow: '#ffa04a', name: '抛弹手',
             lob: true,
             shot: { kind: 'meteor', speed: 470, dmg: 18, n: 1, spread: 0, range: 900, cd0: 1.8, cd1: 2.6, tele: .72 } },

  // ── 终局 Boss：霜冠君主 —— 背景板巨像，只有头能打，头不吃远程
  boss2:   { hp: 3800, speed: 0,   reach: 170, dmg: 32, tele: .5,  w: 150, h: 320, color: '#22325e', glow: '#a9d8ff', name: '霜冠君主',
             giant: true, headOnly: true, headR: 58, headUp: 300, boss: true,
             shot: { kind: 'ice',   speed: 330, dmg: 24, n: 5, spread: 1.25, range: 999, cd0: 1.2, cd1: 1.8, tele: .5 } },

  // ── 每关一个小 Boss（关卡最后一波登场，二阶段起放全屏招）
  warden:  { hp: 720,  speed: 104, reach: 148, dmg: 22, tele: .58, w: 58, h: 86, color: '#2e4a70', glow: '#a8d8ff', name: '铁誓守门人', boss: true, mini: true,
             shot: { kind: 'shock', speed: 300, dmg: 15, n: 3, spread: .34, range: 999, cd0: 1.4, cd1: 2.3, tele: .50 } },
  oath:    { hp: 835,  speed: 120, reach: 160, dmg: 26, tele: .50, w: 62, h: 92, color: '#5a1e2c', glow: '#ff9db0', name: '叛誓骑士', boss: true, mini: true,
             shot: { kind: 'rift',  speed: 340, dmg: 18, n: 5, spread: .90, range: 999, cd0: 1.3, cd1: 2.2, tele: .46 } },
  golem:   { hp: 965,  speed: 92,  reach: 164, dmg: 28, tele: .66, w: 66, h: 96, color: '#4a2a1e', glow: '#ffb070', name: '熔铸巨像', boss: true, mini: true,
             shot: { kind: 'meteor',speed: 280, dmg: 20, n: 4, spread: .80, range: 999, cd0: 1.5, cd1: 2.4, tele: .58 } },
  frostfang:{ hp: 1035, speed: 132, reach: 152, dmg: 25, tele: .46, w: 60, h: 84, color: '#22405e', glow: '#bfeaff', name: '霜牙', boss: true, mini: true,
             shot: { kind: 'ice',   speed: 330, dmg: 18, n: 3, spread: .70, range: 999, cd0: 1.3, cd1: 2.1, tele: .44 } },
  brood:   { hp: 1165, speed: 96,  reach: 168, dmg: 27, tele: .60, w: 68, h: 94, color: '#3a1a4e', glow: '#d39bff', name: '万魔之母', boss: true, mini: true,
             shot: { kind: 'dark',  speed: 300, dmg: 18, n: 4, spread: .70, range: 999, cd0: 1.4, cd1: 2.2, tele: .50 } },
  ferryman:{ hp: 1370, speed: 112, reach: 158, dmg: 26, tele: .55, w: 62, h: 96, color: '#1e3352', glow: '#9fd0ff', name: '冥河摆渡人', boss: true, mini: true,
             shot: { kind: 'spirit',speed: 320, dmg: 17, n: 3, spread: .50, range: 999, cd0: 1.3, cd1: 2.2, tele: .50 } },
};

// ── 玩家 ────────────────────────────────────────────────────────
const player = {
  x: 300, y: FLOOR, vx: 0, vy: 0, face: 1, grounded: true, coyote: 0, jumpHold: 0, jumpT: 0, cutDone: true,
  hp: 165, maxhp: 165, r: 18,
  combo: 0, comboT: 0, atkCD: 0, rCD: 0, dashT: 0, dashCD: 0, invT: 0, hurtT: 0, hpT: 0, hpOld: 1,
  cd: new Array(9).fill(0),      // 九个远程技能的冷却
  ult: 0, slot: 0,
  // 护盾「壳」：只挡正面远程弹，举盾时不能出手、走得慢
  guard: 100, gmax: 100, gregen: 16, gblockK: 1,
  shellUp: false, gHitT: 0, shellBreakT: 0, gLock: 0, gDelay: 0, lockT: 0,
  slowT: 0,                      // 被粘网/浆糊糊住时 > 0，移动打折
  rootT: 0,                      // 被藤蔓缠住时 > 0：站着动不了（挥刀可提前挣脱）
  bs: [],                        // 已习得的 Boss 技 id（打赢关底 Boss 就学它那一招）
};
const GRAV = 760, MOVE_SPEED = 300, JUMP_V = 540, DASH_SPEED = 1150, DASH_TIME = .23;
// 敌人整体出手频率（越小越凶）：调这一个数就能全怪加速，别到处改 rand 里的数
const ECOOLD = .58;

// ── 技能表（左手 1~9 选择，右键瞄准方向）────────────────────────
const SKILLS = [
  { key: '1', name: '灵矢', cdMax: .16, color: '#dff2ff', desc: '远程连射' },
  { key: '2', name: '裂空', cdMax: 2.5, color: '#ff8ba4', desc: '三道剑气' },
  { key: '3', name: '陨星', cdMax: 6.4, color: '#ff9a4d', desc: '天降陨石 · 灭不掉的火' },
  { key: '4', name: '万刃', cdMax: 4.8, color: '#a8e4ff', desc: '18 把追魂刃' },
  { key: '5', name: '血月', cdMax: 7.5, color: '#ffd36b', desc: '需充能满' },
  { key: '6', name: '霜矛', cdMax: 3.1, color: '#bfeaff', desc: '穿透冰矛' },
  { key: '7', name: '焰浪', cdMax: 3.5, color: '#ffb066', desc: '七发火球' },
  { key: '8', name: '影袭', cdMax: 4.2, color: '#c9a4ff', desc: '八枚追踪暗弹' },
  { key: '9', name: '天罚', cdMax: 8.2, color: '#ffe79a', desc: '准星落光柱' },
];

// ── Boss 技：打赢哪只关底 Boss，就学它那一招（七只 Boss 七招）──────────
// main.js 只管「什么时候问、问到什么」，每招具体怎么打由模块实现：
// 模块把对象注册到 window.BOSS_MODULES['<id>']，可用字段（都可省）：
//   dmgK()→伤害倍率   rangeK()→攻击距离倍率   onHit(e,dmg,kx,r)→命中后加料
//   onCastBolt(cx,cy,ang)→放灵矢时加料   tick(dt)→每帧   reset()→换关/重开
const BOSS_SKILLS = [
  { id: 'warden',   boss: 'warden',    name: '铁誓', en: 'IRON OATH',  owner: '铁誓守门人', ownerEn: 'IRON WARDEN',
    rgb: '168,216,255', hex: '#a8d8ff',
    desc: '伤害 ×2 · 攻击距离 ×2 · 只打中目标本身（不溅射）',
    descEn: 'x2 damage · x2 reach · hits only the target (no splash)' },
  { id: 'oath',     boss: 'oath',      name: '叛誓', en: 'OATHBREAK',  owner: '叛誓骑士',   ownerEn: 'OATHBREAKER',
    rgb: '255,157,176', hex: '#ff9db0',
    desc: '放灵矢时额外 2 发全屏锁敌弹 · 每发 15',
    descEn: 'Spirit Arrow also fires 2 full-screen homing bolts · 15 each' },
  { id: 'golem',    boss: 'golem',     name: '熔核', en: 'MOLTEN CORE', owner: '熔铸巨像',  ownerEn: 'MOLTEN COLOSSUS',
    rgb: '255,176,112', hex: '#ffb070',
    desc: '任何攻击命中，脚下立刻起一根岩浆柱（17 伤）',
    descEn: 'every hit erupts a lava pillar at the target (17 dmg)' },
  { id: 'frostfang', boss: 'frostfang', name: '冰锁', en: 'FROSTLOCK',  owner: '霜牙',      ownerEn: 'FROSTFANG',
    rgb: '191,234,255', hex: '#bfeaff',
    desc: '近战砍中即冰封 5 秒（Boss 1.5 秒）· 破冰再减速 10 秒（Boss 3 秒）',
    descEn: 'melee hits freeze 5s (boss 1.5s) · then slow 10s (boss 3s)' },
  { id: 'brood',    boss: 'brood',     name: '兽群', en: 'BROOD',      owner: '万魔之母',  ownerEn: 'BROODMOTHER',
    rgb: '211,155,255', hex: '#d39bff', mode: 'until',
    desc: '点一下立刻召出 2 只猎犬随你打 · 没有时限 · 两只全死才进 20 秒冷却',
    descEn: 'summons 2 hounds at once · no timer · cooldown starts when both die' },
  { id: 'abyss',    boss: 'boss',      name: '焚刑', en: 'EXECUTION',  owner: '深渊执刑者', ownerEn: 'ABYSS EXECUTIONER',
    rgb: '255,120,140', hex: '#ff788c',
    desc: '近战砍中 = 永久灼烧（10%，烧不死）+ 落 5 发小陨石',
    descEn: 'melee hit = permanent burn (10%, never lethal) + 5 mini meteors' },
  { id: 'ferryman', boss: 'ferryman',  name: '渡魂', en: 'FERRY',      owner: '冥河摆渡人', ownerEn: 'STYX FERRYMAN',
    rgb: '159,208,255', hex: '#9fd0ff',
    desc: '每次攻击 5% 概率补一发秒杀弹 · 命中即秒非 Boss',
    descEn: '5% chance per attack: an instakill round (non-boss only)' },
];
const BOSS_BY_ID = {}, BOSS_KIND_TO_ID = {};
for (const s of BOSS_SKILLS) { BOSS_BY_ID[s.id] = s; BOSS_KIND_TO_ID[s.boss] = s.id; }
let bsToastT = 0, bsToastId = null;      // 刚学到那一招：右下角那块牌亮一下
function bsHas(id) { return player.bs.indexOf(id) >= 0; }
function bsMod(id) {
  if (!bsHas(id)) return null;
  const m = window.BOSS_MODULES && window.BOSS_MODULES[id];
  return m || null;
}
// ── v0.19：Boss 技按按钮主动开，两种形态 ───────────────────────────
//  'window'（默认，6 招）：点一下开 BS_DUR 秒，时间到自动关并进 BS_CD 秒冷却。
//  'until'（兽群）：点一下立刻召出两只狗，没有 10 秒时限；两只狗全死那一刻才进冷却。
// 同一时间只能开一招。学会的招还在（player.bs 不变），成长加成 perkK 也不变。
const BS_DUR = 10;      // 定时窗口：持续 10 秒
const BS_CD = 20;       // 结束后的冷却秒数（两种形态共用）
const bsState = { active: null, mode: 'window', t: 0, cd: {} };
function bsMode(id) { const d = BOSS_BY_ID[id]; return (d && d.mode) || 'window'; }
// 'until' 形态还剩几个活着（兽群 = 活着的狗数）
function bsAlive(id) {
  const m = window.BOSS_MODULES && window.BOSS_MODULES[id];
  if (!m || typeof m.alive !== 'function') return 0;
  try { return m.alive() | 0; } catch (e) { return 0; }
}
function bsActiveOn() { return !!bsState.active; }
function bsCdLeft(id) { return bsState.cd[id] || 0; }
function bsEndNow() {
  const id = bsState.active;
  if (!id) return;
  bsState.active = null; bsState.t = 0;
  bsState.cd[id] = BS_CD;
  const m = window.BOSS_MODULES && window.BOSS_MODULES[id];
  if (m && m.reset) { try { m.reset(); } catch (e) { } }   // 收工：把招留下的东西清掉
}
function bsActivate(id) {
  if (!bsHas(id)) return false;
  if (bsState.active === id) return false;
  if ((bsState.cd[id] || 0) > 0) return false;
  if (bsState.active) {            // 中途换招：旧招立刻收，吃半 CD
    const prev = bsState.active;
    bsState.active = null; bsState.t = 0;
    bsState.cd[prev] = BS_CD * .5;
    const mp = window.BOSS_MODULES && window.BOSS_MODULES[prev];
    if (mp && mp.reset) { try { mp.reset(); } catch (e) { } }
  }
  const mode = bsMode(id);
  bsState.active = id; bsState.mode = mode;
  bsState.t = mode === 'until' ? Infinity : BS_DUR;
  const m0 = window.BOSS_MODULES && window.BOSS_MODULES[id];
  if (m0) { const f = m0.cast || m0.reset; if (f) { try { f(); } catch (e) { } } }
  bsToastId = id; bsToastT = 1.2;
  impact(.8);
  return true;
}
function bsClock(dt) {
  if (bsState.active) {
    if (bsState.mode === 'until') {
      if (bsAlive(bsState.active) <= 0) bsEndNow();   // 狗全死光：这时候才开始冷却
    } else {
      bsState.t -= dt;
      if (bsState.t <= 0) bsEndNow();
    }
  }
  for (const k in bsState.cd) {
    if (bsState.cd[k] > 0) { bsState.cd[k] -= dt; if (bsState.cd[k] < 0) bsState.cd[k] = 0; }
  }
}
// 只有"正开着的那一招"生效；其余学会的招在冷却里躺着
function bsEach(fn) {
  if (!bsState.active) return;
  const m = bsMod(bsState.active);
  if (m) fn(m);
}
function bsDmgK() {
  let k = 1; bsEach(m => { if (m.dmgK) { const v = m.dmgK(); if (v > 0) k *= v; } }); return k;
}
function bsRangeK() {
  let k = 1; bsEach(m => { if (m.rangeK) { const v = m.rangeK(); if (v > 0) k *= v; } }); return k;
}
function bsOnHit(e, dmg, kx, r, tag, b) {
  bsEach(m => { if (m.onHit) m.onHit(e, dmg, kx, r || 18, tag || 'proj', b || null); });
}
function bsOnCastBolt(cx, cy, ang) { bsEach(m => { if (m.onCastBolt) m.onCastBolt(cx, cy, ang); }); }
// ── 成长曲线：学到的 Boss 技越多，角色越强 ───────────────────────
// 每学会 1 招：最大生命 +1/7、造成伤害 +1/7；7 招全学 = 生命 ×2、伤害 ×2（重复 id 不算数，封顶 2）
function perkK() {
  const seen = new Set();
  for (const id of player.bs) if (BOSS_BY_ID[id]) seen.add(id);
  return Math.min(2, 1 + seen.size / 7);
}
function perkN() {
  const seen = new Set();
  for (const id of player.bs) if (BOSS_BY_ID[id]) seen.add(id);
  return seen.size;
}
function perkPct() { return Math.round((perkK() - 1) * 100); }
let perkOnLoadPending = false;   // bsLoad 在脚本早期执行，此时 CH()/CHARACTERS 还没就绪；留到首帧后再重算
function perkOnLoad() {
  if (!perkOnLoadPending) return;
  perkOnLoadPending = false;
  try { perkRefreshMaxHp(); } catch (e) { }   // 读档后按加成重算上限，比例保血
}
// 学招/读档时把血上限按新值重算，但按原比例留血（学完技能不会反而"血条变短"）
function perkRefreshMaxHp(keepRatio) {
  if (!player || !(player.maxhp > 0)) return;
  const ratio = clamp(player.hp / player.maxhp, 0, 1);
  const oldMax = player.maxhp, newMax = charMaxHp();
  player.maxhp = newMax;
  if (keepRatio === 'grow') player.hp = Math.min(newMax, player.hp + Math.max(0, newMax - oldMax));
  else player.hp = clamp(Math.round(ratio * newMax), 1, newMax);
}
// 每次「玩家真的打了一下」（近战一刀 / 一个远程技能落地）都会通知一次：第 7 招靠它摇 5%
function bsOnAttack(tag) { bsEach(m => { if (m.onAttack) m.onAttack(tag); }); }
// 减速：敌人每帧的有效移速倍率（第 4 招破冰后用）
function bsSlowK(e) {
  let k = 1; bsEach(m => { if (m.slowK) { const v = m.slowK(e); if (v > 0) k *= v; } }); return k;
}
function bsTick(dt) { bsEach(m => { if (m.tick) m.tick(dt); }); }
// 招式自己的画面（狗、岩浆柱、冻结冰壳…）画在玩家之后、主特效之前
function bsDraw(c) { bsEach(m => { if (m.draw) m.draw(c || ctx); }); }
function bsReset() {
  // 换关 / 重开：每招都收干净（不只是正开着的那招），再把状态与冷却清空
  for (const id of player.bs) {
    const m = window.BOSS_MODULES && window.BOSS_MODULES[id];
    if (m && m.reset) { try { m.reset(); } catch (e) { } }
  }
  bsState.active = null; bsState.mode = 'window'; bsState.t = 0;
  for (const k in bsState.cd) delete bsState.cd[k];
}
function bsSave() { try { localStorage.setItem('knight2d.perks', JSON.stringify(player.bs)); } catch (e) { } }
function bsLoad() {
  try {
    const a = JSON.parse(localStorage.getItem('knight2d.perks') || '[]');
    if (Array.isArray(a)) player.bs = a.filter(id => !!BOSS_BY_ID[id]);
  } catch (e) { }
  // 注意：这里不能立刻调 perkRefreshMaxHp() —— bsLoad 在脚本初始化早期就执行，
  // 那时 CHARACTERS / CH() 还没初始化（TDZ 会直接抛错把整局加载搞挂）。
  // 读档加成由两处兜住：① 角色初始化时 player.maxhp = charMaxHp()（已含 perkK）；
  // ② 每关开局 / 死亡重算时的 charMaxHp()；③ 真要立刻重算时由 perkOnLoad() 在首帧之后做。
  perkOnLoadPending = true;
}
bsLoad();
// 击杀关底 → 学招。只有真的写好的招才给（3~7 待实装，先不给也不提示）
function bsLearn(kind) {
  const id = BOSS_KIND_TO_ID[kind] || (BOSS_BY_ID[kind] ? kind : null);   // 传 Boss 种类或技能 id 都行
  if (!id || bsHas(id)) return false;
  const d = BOSS_BY_ID[id];
  if (!d || !(window.BOSS_MODULES && window.BOSS_MODULES[id])) return false;  player.bs.push(id); bsSave();
  perkRefreshMaxHp('grow');                    // 立刻补上新增的那一截血（按比例保血，不让血条变短）
  bsToastT = 2.4; bsToastId = id;
  const pp = perkPct();
  floatText(player.x, player.y - 112, T('习得 Boss 技 · ' + d.name + ' · 生命+' + pp + '% 攻击+' + pp + '%',
    'BOSS SKILL · ' + d.en + ' · HP+' + pp + '% ATK+' + pp + '%'), d.hex, 26);
  ringFx(player.x, player.y - 46, 140, d.rgb, .5, 8);
  ringFx(player.x, player.y - 46, 280, '255,255,255', .8, 16);
  boltFx(player.x, -30, player.x, player.y - 24, d.rgb, 12, .55);
  kick(player.x, player.y - 46, 34, { c: 'rgb(' + d.rgb + ')', sp0: 160, sp1: 640, grav: 60, l0: .3, l1: 1 });
  flash = Math.max(flash, .16); chroma = Math.max(chroma, .8); slowT = Math.max(slowT, .16);
  impact(3.4);
  return true;
}

let enemies = [];

// ── 近战武器（滚轮切换，左键出招）──────────────────────────────
const MELEE = [
  { name: '长剑', desc: '三段连斩 · 第三斩放剑气', reach: 90, dmg: [16, 19, 38], cd: [.22, .24, .40],
    push: [260, 300, 760], color: '235,245,255', arc: 1.10, shake: 1.2, wave: .55 },
  { name: '巨剑', desc: '重砸 · 强击退 · 双向冲击', reach: 118, dmg: [44, 72], cd: [.60, .82],
    push: [560, 1180], color: '255,214,150', arc: .88, shake: 2.8 },
  { name: '旋刃', desc: '回旋 · 打到身后 · 扫清弹幕', reach: 104, dmg: [22, 34], cd: [.46, .60],
    push: [200, 380], color: '190,235,255', arc: Math.PI * 2, shake: 1.8 },
  { name: '长枪', desc: '远刺 · 前冲 · 贯穿', reach: 150, dmg: [30, 46], cd: [.42, .56],
    push: [600, 860], color: '255,238,196', arc: .40, shake: 1.4, lunge: 30 },
  { name: '双刃', desc: '极速四连', reach: 84, dmg: [11, 12, 13, 27], cd: [.15, .15, .18, .34],
    push: [140, 160, 180, 360], color: '205,235,255', arc: 1.15, shake: 1 },
  { name: '战锤', desc: '裂地 · 范围震', reach: 112, dmg: [50, 82], cd: [.72, .96],
    push: [680, 1300], color: '255,196,130', arc: .80, shake: 3.4, quake: true },
];
let meleeIdx = 0, meleeStage = 0, meleeT = 0;
// 近战做成「远程玩家的续航工具」：命中就喂远程冷却、顺手扫掉敌弹、打断蓄力
const MELEE_CD_CUT = .34;      // 每次命中砍掉所有远程冷却 0.34s
const MELEE_ULT = 3;           // 每次命中回 3 点大招（终结段 ×2）

// ── 技能栏排序（你自己排顺序，存本地设置）────────────────────────
const DEFAULT_SORDER = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const DEFAULT_MORDER = [0, 1, 2, 3, 4, 5];
function orderValid(a, n) {
  if (!Array.isArray(a) || a.length !== n) return false;
  const seen = new Set(a);
  if (seen.size !== n) return false;
  for (const v of a) if (!Number.isInteger(v) || v < 0 || v >= n) return false;
  return true;
}
settings.order = orderValid(settings.order, SKILLS.length) ? settings.order.slice() : DEFAULT_SORDER.slice();
settings.morder = orderValid(settings.morder, MELEE.length) ? settings.morder.slice() : DEFAULT_MORDER.slice();
// slot 是键位第几格（1~9 / 滚轮第几把），内部换成真正的技能/武器
function skillOf(slot) { return SKILLS[settings.order[slot]] || SKILLS[0]; }
function meleeOf(slot) { return MELEE[settings.morder[slot]] || MELEE[0]; }
function swapOrder(kind, a, b) {
  const arr = kind === 'melee' ? settings.morder : settings.order;
  if (a < 0 || b < 0 || a >= arr.length || b >= arr.length || a === b) return false;
  const t = arr[a]; arr[a] = arr[b]; arr[b] = t;
  player.slot = Math.min(player.slot, arr.length - 1);
  saveSettings(); return true;
}

// ── 角色（开局三选一）────────────────────────────────────────────
const CHARACTERS = [
  { name: '苍蓝骑士', sub: '均衡 · 蓝焰', hp: 165, dmg: 1, spd: 1, cd: 1, trim: '#8fd8ff', glow: '90,190,255',
    passive: '击杀额外 +2 充能', pkey: 'ult', bio: '五维最稳，适合先熟悉手感',
    skin: { style: 'crest', bw: 15, sw: 30,
      armL: '#4a608c', armM: '#2a3c5e', armD: '#111827', hi: 'rgba(160,215,255,.55)',
      trim: '#c9a153', trimD: '#7c6128', tabard: '#1a2743', emblem: '#c9a153',
      boot: '#35496f', bootTop: '#22344f', cape: '#070f1e', capeIn: '96,165,255',
      echo: '110,190,255', eye: '120,225,255', blade: ['240,252,255', '110,195,255'],
      helm: '#2b3d61', helmTop: '#46608e', plume: '#3f7fd0', plume2: '#8ec4ff',
      guard: 100, regen: 16, blockK: 1 } },
  { name: '霜誓骑士', sub: '迅捷 · 冷白', hp: 140, dmg: .92, spd: 1.14, cd: .8, trim: '#d8f3ff', glow: '175,235,255',
    passive: '闪现冷却 −30%', pkey: 'dash', bio: '跑得快、冷却短，脆一点',
    skin: { style: 'hood', bw: 12, sw: 26,
      armL: '#dbe9f7', armM: '#93a9c2', armD: '#465a72', hi: 'rgba(255,255,255,.62)',
      trim: '#bfeaff', trimD: '#7d9fbd', tabard: '#27405c', emblem: '#bfeaff',
      boot: '#9fb8d0', bootTop: '#6f8aa4', cape: '#16324a', capeIn: '200,235,255',
      echo: '190,235,255', eye: '238,252,255', blade: ['255,255,255', '150,225,255'],
      helm: '#c3d7e8', helmTop: '#eef8ff', plume: '#dff4ff', plume2: '#ffffff',
      guard: 84, regen: 24, blockK: 1.15 } },
  { name: '赤誓骑士', sub: '重装 · 暗红', hp: 215, dmg: 1.2, spd: .9, cd: 1.08, trim: '#ff9db0', glow: '255,120,150',
    passive: '受到的伤害 −12%', pkey: 'dr', bio: '血厚伤害高，动作稍慢',
    skin: { style: 'horn', bw: 17, sw: 34,
      armL: '#8c3a42', armM: '#5a2229', armD: '#2a1013', hi: 'rgba(255,170,150,.45)',
      trim: '#e0b061', trimD: '#8a6a2a', tabard: '#3a1016', emblem: '#e0b061',
      boot: '#6b2a2e', bootTop: '#41161a', cape: '#160a0d', capeIn: '255,110,120',
      echo: '255,140,120', eye: '255,138,90', blade: ['255,236,220', '255,140,120'],
      helm: '#4a2226', helmTop: '#743039', horn: '#c8b1a0', plume: '#ff7a55', plume2: '#ffb08a',
      guard: 132, regen: 11, blockK: .84 } },
];
let charIdx = 0, selIdx = 0, selT = 0, selecting = true;
function CH() { return CHARACTERS[charIdx]; }
try {
  const saved = parseInt(localStorage.getItem('knight2d.char'), 10);
  if (saved >= 0 && saved < CHARACTERS.length) { charIdx = selIdx = saved; player.maxhp = charMaxHp(); player.hp = player.maxhp; }
} catch (e) { }

// 选人界面（1 号分工的设计，直接做进 main.js）
function initSelect() { selecting = true; selT = 0; selIdx = charIdx; }
function applyCharacter(i) {
  charIdx = clamp(i | 0, 0, CHARACTERS.length - 1);
  selIdx = charIdx;
  player.maxhp = charMaxHp(); player.hp = player.maxhp; player.hpT = 0; player.hpOld = 1;
  resetShell();
  try { localStorage.setItem('knight2d.char', String(charIdx)); } catch (e) { }
}
// 护盾数值随角色走：赤誓盾最厚但回得慢，霜誓薄但回得快，苍蓝居中
function resetShell() {
  const s = CH().skin;
  player.gmax = s.guard; player.guard = s.guard;
  player.gregen = s.regen; player.gblockK = s.blockK;
  player.shellUp = false; player.gHitT = 0; player.shellBreakT = 0;
  player.gLock = 0; player.gDelay = 0; player.lockT = 0;
}
const SEL_CARD = { w: 246, h: 306, gap: 22, y: 116 };
function selCardRect(i) {
  const total = CHARACTERS.length * SEL_CARD.w + (CHARACTERS.length - 1) * SEL_CARD.gap;
  return { x: (VW - total) / 2 + i * (SEL_CARD.w + SEL_CARD.gap), y: SEL_CARD.y, w: SEL_CARD.w, h: SEL_CARD.h };
}
// 选人输入：返回 true 表示已确认（Enter / Space / 左键点卡 / 数字 1~3）
function selectInput() {
  let pick = -1, confirm = false;
  if (tapped('KeyA') || tapped('ArrowLeft')) selIdx = (selIdx + CHARACTERS.length - 1) % CHARACTERS.length;
  if (tapped('KeyD') || tapped('ArrowRight')) selIdx = (selIdx + 1) % CHARACTERS.length;
  for (let i = 0; i < CHARACTERS.length; i++) {
    if (tapped('Digit' + (i + 1)) || tapped('Numpad' + (i + 1))) { selIdx = i; confirm = true; }
  }
  if (tapped('Enter') || tapped('Space') || tapped('NumpadEnter')) confirm = true;
  if (tapped('KeyL')) toggleLang();
  if (mouse.clicked && langHit(mouse.x, mouse.y)) { toggleLang(); mouse.clicked = false; return false; }
  if (mouse.clicked) {
    for (let i = 0; i < CHARACTERS.length; i++) {
      const r = selCardRect(i);
      if (mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h) { selIdx = i; confirm = true; }
    }
  }
  if (!confirm) return false;
  applyCharacter(selIdx);
  beginRun();
  return true;
}

function drawSelect() {
  // 底：深蓝夜色 + 细网格 + 两盏冷光
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, '#04070f'); g.addColorStop(.55, '#0a1728'); g.addColorStop(1, '#02040a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  ctx.globalCompositeOperation = 'lighter';
  for (const [cx, cy, rr, col] of [[VW * .18, 150, 260, '90,150,255'], [VW * .82, 470, 320, '120,90,255']]) {
    const rg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rr);
    rg.addColorStop(0, `rgba(${col},.16)`); rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg; ctx.fillRect(cx - rr, cy - rr, rr * 2, rr * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = 'rgba(90,140,205,.08)'; ctx.lineWidth = 1;
  for (let x = 0; x < VW; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, VH); ctx.stroke(); }
  for (let y = 0; y < VH; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(VW, y); ctx.stroke(); }

  ctx.textAlign = 'center';
  const enSel = settings.lang === 'en';
  ctx.fillStyle = 'rgba(226,244,255,.96)'; ctx.font = enSel ? '900 30px "Microsoft YaHei"' : '900 34px "Microsoft YaHei"';
  // 英文默认（itch.io 版）：大标题统一用游戏英文名 KNIGHTFALL
  ctx.fillText(enSel ? 'KNIGHTFALL' : '选 择 你 的 骑 士', VW / 2, 62);
  ctx.fillStyle = 'rgba(150,200,240,.6)'; ctx.font = '11px "Microsoft YaHei"';
  ctx.fillText(enSel ? 'H A L L   O F   C O N V I C T I O N   ·   C H O O S E   Y O U R   K N I G H T'
    : 'C H O O S E   Y O U R   K N I G H T', VW / 2, 84);
  ctx.fillStyle = 'rgba(255,120,150,.55)'; ctx.fillRect(VW / 2 - 120, 92, 240, 1);

  const pulse = .55 + .45 * Math.sin(selT * 4.2);
  for (let i = 0; i < CHARACTERS.length; i++) {
    const c = CHARACTERS[i], r = selCardRect(i);
    const on = selIdx === i;
    const hov = mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h;
    const yy = r.y - (on ? 4 + pulse * 3 : 0);

    // 卡底
    const bgc = on ? 'rgba(16,36,62,.95)' : 'rgba(10,23,40,.8)';
    ctx.fillStyle = bgc; ctx.fillRect(r.x, yy, r.w, r.h);
    // 选中：外发光 + 描边脉冲
    if (on) {
      ctx.globalCompositeOperation = 'lighter';
      const gl = ctx.createRadialGradient(r.x + r.w / 2, yy + r.h / 2, 40, r.x + r.w / 2, yy + r.h / 2, r.w * .95);
      gl.addColorStop(0, `rgba(${c.glow},${.16 + pulse * .12})`); gl.addColorStop(1, 'transparent');
      ctx.fillStyle = gl; ctx.fillRect(r.x - 60, yy - 40, r.w + 120, r.h + 80);
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.strokeStyle = on ? c.trim : hov ? 'rgba(150,200,240,.5)' : 'rgba(60,96,140,.45)';
    ctx.lineWidth = on ? 2 : 1;
    ctx.strokeRect(r.x + .5, yy + .5, r.w - 1, r.h - 1);
    if (on) { ctx.strokeStyle = `rgba(${c.glow},${.35 + pulse * .35})`; ctx.lineWidth = 4; ctx.strokeRect(r.x + 2.5, yy + 2.5, r.w - 5, r.h - 5); }

    // 编号 + 定位
    ctx.fillStyle = on ? c.trim : 'rgba(120,160,200,.5)'; ctx.font = '700 11px "Microsoft YaHei"';
    ctx.textAlign = 'left';
    ctx.fillText('0' + (i + 1), r.x + 14, yy + 22);
    ctx.fillStyle = 'rgba(190,215,240,.8)'; ctx.font = '700 21px "Microsoft YaHei"';
    ctx.fillText(c.name, r.x + 14, yy + 52);
    ctx.fillStyle = 'rgba(140,180,225,.7)'; ctx.font = '11px "Microsoft YaHei"';
    ctx.fillText(c.sub, r.x + 14, yy + 70);

    // 骑士徽记（盾 + 剑，颜色跟角色走）
    const ex = r.x + r.w - 58, ey = yy + 56;
    ctx.save(); ctx.translate(ex, ey);
    ctx.globalCompositeOperation = 'lighter';
    const eg = ctx.createRadialGradient(0, 0, 2, 0, 0, 40);
    eg.addColorStop(0, `rgba(${c.glow},.35)`); eg.addColorStop(1, 'transparent');
    ctx.fillStyle = eg; ctx.fillRect(-40, -40, 80, 80);
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(0, -24); ctx.lineTo(17, -14); ctx.lineTo(17, 8); ctx.lineTo(0, 24); ctx.lineTo(-17, 8); ctx.lineTo(-17, -14);
    ctx.closePath();
    ctx.fillStyle = 'rgba(12,24,42,.9)'; ctx.fill();
    ctx.strokeStyle = c.trim; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = `rgba(${c.glow},.9)`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(0, 12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-8, -2); ctx.lineTo(8, -2); ctx.stroke();
    ctx.restore();

    // 五维条
    const bars = [
      ['生命', c.hp / 150, `${c.hp}`],
      ['伤害', c.dmg / 1.35, '×' + c.dmg.toFixed(2)],
      ['移速', c.spd / 1.25, '×' + c.spd.toFixed(2)],
      ['冷却', clamp((1.3 - c.cd) / .55, .08, 1), '×' + c.cd.toFixed(2)],
    ];
    let by = yy + 92;
    for (const [label, v, txt] of bars) {
      ctx.fillStyle = 'rgba(150,185,220,.62)'; ctx.font = '11px "Microsoft YaHei"'; ctx.textAlign = 'left';
      ctx.fillText(label, r.x + 14, by + 8);
      ctx.fillStyle = 'rgba(6,12,22,.8)'; ctx.fillRect(r.x + 48, by + 1, r.w - 96, 8);
      const bw = (r.w - 96) * clamp(v, 0, 1);
      const bgr = ctx.createLinearGradient(r.x + 48, 0, r.x + 48 + bw, 0);
      bgr.addColorStop(0, on ? c.trim : 'rgba(120,180,240,.7)');
      bgr.addColorStop(1, `rgba(${c.glow},.9)`);
      ctx.fillStyle = bgr; ctx.fillRect(r.x + 48, by + 1, bw, 8);
      ctx.fillStyle = 'rgba(215,235,255,.8)'; ctx.font = '10px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(txt, r.x + r.w - 12, by + 9);
      by += 20;
    }
    // 被动
    ctx.textAlign = 'left';
    ctx.fillStyle = on ? `rgba(${c.glow},.95)` : 'rgba(140,180,220,.7)'; ctx.font = '700 11px "Microsoft YaHei"';
    ctx.fillText(T('被动 · ', 'Passive · ') + tr(c.passive), r.x + 14, yy + 190);
    ctx.fillStyle = 'rgba(150,180,210,.6)'; ctx.font = '11px "Microsoft YaHei"';
    ctx.fillText(c.bio, r.x + 14, yy + 210);
    if (on) {
      ctx.fillStyle = `rgba(${c.glow},.85)`; ctx.font = '700 11px "Microsoft YaHei"'; ctx.textAlign = 'center';
      ctx.fillText('按 Enter 或点这张卡出发', r.x + r.w / 2, yy + r.h - 14);
    }
    // 上次选择标记
    if (i === charIdx) {
      ctx.fillStyle = 'rgba(255,215,130,.75)'; ctx.font = '10px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText('上次', r.x + r.w - 14, yy + 22);
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(210,232,255,.85)'; ctx.font = '700 13px "Microsoft YaHei"';
  ctx.fillText('A / D 或 ← → 切换   ·   Enter 或 左键 确认   ·   1~3 直接选', VW / 2, 462);
  ctx.fillStyle = 'rgba(140,175,210,.5)'; ctx.font = '11px "Microsoft YaHei"';
  ctx.fillText('三个角色血、伤害、移速、冷却与被动都不同；选过之后下次打开沿用', VW / 2, 486);
  ctx.textAlign = 'left';
  drawLangBtn();
  drawGearBtn();          // 选人界面右上角同样有齿轮，点它或按 Esc 开设置
}

const run = { level: 0, wave: 0, phase: 'intro', t: 0, kills: 0, bossKills: 0, siegeLogged: false };

function L() { return LEVELS[run.level]; }

// 脚下可站的所有平台顶面
function topsUnder(x) {
  const out = [];
  for (const p of L().plats) if (x >= p.x + 4 && x <= p.x + p.w - 4) out.push(p.y);
  return out;
}
// 从 fromY 落到 toY 的过程中是否踩到台面（取最高的那个）
function landOn(x, fromY, toY) {
  let best = null;
  for (const t of topsUnder(x)) {
    if (t >= fromY - .5 && t <= toY + .5 && (best === null || t < best)) best = t;
  }
  return best;
}
// 准星落点所在的地面高度
function topNear(x, y) {
  const tops = topsUnder(x);
  if (!tops.length) return FLOOR;
  let best = tops[0];
  for (const t of tops) if (Math.abs(t - y) < Math.abs(best - y)) best = t;
  return best;
}

function spawnOn(kind, p, x) {
  const d = ENEMY_DEF[kind];
  const px = x === undefined ? rand(p.x + 30, p.x + p.w - 30) : x;
  enemies.push({
    ...d, k: kind, x: px, y: p.y, hp: d.hp, maxhp: d.hp, vx: 0,
    pid: p, t: 0, state: 'idle', atkT: 0, cd: rand(.25, .8), flash: 0, hitT: 0, stun: 0,
    face: -1, boss: kind === 'boss', decis: 'melee',
  });
}

// 波次血量微调：第 4 关起每波 +8%，最高 1.35 倍
function waveTune() {
  if (run.level < 3) return 1;
  return 1 + Math.min(.35, run.wave * .08 + (run.level - 3) * .04);
}

// ── 牢门：每关就是一间牢房。清完场右门升起，走进去进下一关；进去后背后的门砸下来把你锁里头 ──
const gate = { side: 'left', open: 1, state: 'closing' };
function gateX() { return gate.side === 'right' ? ARENA.w - 58 : 66; }
function gateBase() {
  let best = FLOOR;
  for (const p of L().plats) if (gateX() >= p.x && gateX() <= p.x + p.w) best = Math.min(best, p.y);
  return best;
}
function gateReset(side) {
  gate.side = side || 'left'; gate.open = 1; gate.state = 'closing';
}
function gateTick(dt) {
  if (run.phase === 'clear' && run.t > .85 && gate.state === 'locked') {
    gate.state = 'opening'; gate.side = 'right';      // 通关：门换成右门并开始升起
  }
  if (gate.state === 'opening') {
    gate.open = Math.min(1, gate.open + dt * 1.7);
    if (gate.open >= 1) {
      gate.state = 'open';
      ringFx(gateX(), gateBase() - 118, 200, '255,214,150', .5, 8);
      kick(gateX(), gateBase() - 10, 22, { c: '#ffd7a0', sp0: 70, sp1: 320, grav: 200, flat: true });
      shake = Math.max(shake, 3.4);
    }
  } else if (gate.state === 'closing') {
    gate.open = Math.max(0, gate.open - dt * 3.2);
    if (gate.open <= 0) {
      gate.state = 'locked';
      impact(2.6); shake = Math.max(shake, 8.5); flash = Math.max(flash, .05);
      ringFx(gateX(), gateBase() - 24, 175, '170,195,230', .42, 6);
      kick(gateX(), gateBase() - 12, 30, { c: '#c4d3e8', sp0: 90, sp1: 380, grav: 300, dir: -Math.PI / 2, flat: true });
      floatText(gateX(), gateBase() - 150, T('牢 门 锁 死', 'CELL LOCKED'), '#b9c8dd', 18);
    }
  }
}
// 关卡切换时把上一关残留的子弹/陷阱/延迟结算全部清掉（不然换关后旧弹还挂在半空）
function clearShots() {
  blades.length = 0; hazards.length = 0; beams.length = 0; tethers.length = 0;
  pendingFx.length = 0; corpses.length = 0; scorches.length = 0; picks.length = 0;
}
// 牢门实心：门关着 = 一整根墙（连同门楣上方的石墙），门开着才准从门洞走过去
function gateSolid(p, prevX) {
  const gx = gateX(), base = gateBase(), W = 76, H = 236;
  const x0 = gx - W / 2, doorTop = base - H;
  const half = 13, outer = 13;                        // 骑士半宽 / 石柱厚
  const open = gate.open > .92;
  if (gate.side === 'left') {
    const face = x0 + W + outer + half;               // 门整体右外沿
    if (p.x < face && !(open && p.y > doorTop + 14)) p.x = face;
  } else {
    const face = x0 - outer - half;                   // 门整体左外沿
    if (p.x > face && !(open && p.y > doorTop + 14)) p.x = face;
  }
}
// 站在门洞里 → 进下一关（只在门开满、人确实走进门框内才触发）
function gateEntered() {
  if (run.phase !== 'clear' || gate.open < .92) return false;
  const gx = gateX(), base = gateBase(), doorTop = base - 236;
  return Math.abs(player.x - gx) < 30 && player.y > doorTop + 14;
}

function enterNextLevel() {
  if (run.level >= LEVELS.length - 1) { run.phase = 'win'; run.t = 0; onFullClear(); return; }
  run.level++; run.wave = 0; run.phase = 'intro'; run.t = 0;
  player.x = 280; player.y = LEVELS[run.level].plats[0].y; player.vy = 0; player.vx = 0;
  player.dashT = 0;
  camera.x = 0; camera.y = 0;
  texts.length = 0; echoes.length = 0;
  clearShots();
  gateReset('left');                                  // 新牢房：门在左边砸下来
}

// ── 掉落物：小怪掉金币/水晶/钻石，吸到身边就进钱包 ──
const LOOT = [
  { k: 'coin', c: '255,206,110', name: '金币', en: 'GOLD' },
  { k: 'crystal', c: '120,215,255', name: '水晶', en: 'CRYSTAL' },
  { k: 'diamond', c: '210,240,255', name: '钻石', en: 'DIAMOND' },
  { k: 'heart', c: '255,120,170', name: '爱心', en: 'HEART' },
];
function lootDef(k) { return LOOT.find(l => l.k === k) || LOOT[0]; }
function rollLoot(boss) {
  if (boss) return Math.random() < .45 ? 'diamond' : 'crystal';
  const r = Math.random();
  return r < .14 ? 'diamond' : r < .46 ? 'crystal' : 'coin';
}
function dropLoot(e) {
  const boss = !!e.boss;
  let n = boss ? 5 : 1;
  if (!boss && Math.random() < .38) n++;
  if (e.maxhp >= 300 && !boss) n++;
  for (let i = 0; i < n; i++) {
    picks.push({ x: e.x + rand(-16, 16), y: e.y - e.h * .55, vx: rand(-130, 130), vy: rand(-340, -190),
      t: rand(0, 1.2), mag: false, k: rollLoot(boss) });
  }
}
function collectPick(it) {
  const d = lootDef(it.k);
  if (it.k === 'heart') {                       // Boss 掉的血心：一口回满
    const heal = player.maxhp - player.hp;
    player.hp = player.maxhp; player.hpT = .55; player.hpOld = 1;
    player.invT = Math.max(player.invT, .6);
    ringFx(player.x, player.y - 40, 150, d.c, .5, 8);
    ringFx(player.x, player.y - 40, 80, '255,240,246', .32, 4);
    kick(player.x, player.y - 40, 22, { c: 'rgb(' + d.c + ')', sp0: 80, sp1: 320, grav: -90, l0: .25, l1: .8 });
    floatText(player.x, player.y - 108, heal > 0 ? T(`生命回满 +${Math.round(heal)}`, `FULL HEAL +${Math.round(heal)}`) : T('生命已满', 'HEALTH FULL'), 'rgb(' + d.c + ')', 18);
    flash = Math.max(flash, .05); shake = Math.max(shake, 2.6);
    return;
  }
  wallet[it.k] = (wallet[it.k] || 0) + 1;
  saveWallet();
  ringFx(it.x, it.y, 40, d.c, .26, 3);
  kick(it.x, it.y, 8, { c: 'rgb(' + d.c + ')', sp0: 60, sp1: 230, grav: -40, l0: .2, l1: .5 });
  floatText(it.x, it.y - 28, '+1 ' + T(d.name, d.en), 'rgb(' + d.c + ')', 15);
}
function tickPicks(dt) {
  for (let i = picks.length - 1; i >= 0; i--) {
    const it = picks[i];
    it.t += dt;
    const dx = player.x - it.x, dy = (player.y - 34) - it.y, d = Math.hypot(dx, dy) || .001;
    if (it.mag || d < 140) {
      it.mag = true;
      const sp = 300 + (140 - Math.min(d, 140)) * 5;
      it.x += dx / d * sp * dt; it.y += dy / d * sp * dt;
      if (d < 26) { collectPick(it); picks.splice(i, 1); }
      continue;
    }
    const prevY = it.y;
    it.vy += 520 * dt;
    it.x += it.vx * dt; it.y += it.vy * dt;
    it.vx *= 1 - Math.min(1, .9 * dt);
    if (it.x < 44) { it.x = 44; it.vx = Math.abs(it.vx) * .5; }
    if (it.x > ARENA.w - 44) { it.x = ARENA.w - 44; it.vx = -Math.abs(it.vx) * .5; }
    if (it.vy > 0) {
      const gy = landOn(it.x, prevY, it.y);
      if (gy !== null) { it.y = gy - 7; it.vy *= -.42; if (Math.abs(it.vy) < 70) it.vy = 0; }
    }
    if (it.y > FLOOR + 260) picks.splice(i, 1);
  }
}
function drawPicks() {
  for (const it of picks) {
    const x = it.x - camera.x, y = it.y - camera.y + Math.sin(it.t * 4.2) * 3;
    const d = lootDef(it.k);
    if (it.k === 'heart') {                     // 血心：底下打一根粉色光柱，一眼看见
      const beam = ctx.createLinearGradient(0, y - 150, 0, y + 6);
      beam.addColorStop(0, 'rgba(255,90,140,0)');
      beam.addColorStop(1, `rgba(255,110,155,${.22 + Math.sin(it.t * 5) * .06})`);
      ctx.fillStyle = beam; ctx.fillRect(x - 16, y - 150, 32, 156);
    }
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(it.k === 'heart' ? 1.95 : 1.55, it.k === 'heart' ? 1.95 : 1.55);   // 掉落物整体放大，别在满屏特效里看不见
    const gl = ctx.createRadialGradient(0, 0, 2, 0, 0, 20);
    gl.addColorStop(0, 'rgba(' + d.c + ',.5)'); gl.addColorStop(1, 'rgba(' + d.c + ',0)');
    ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
    if (it.k === 'heart') {
      const sp2 = 1 + Math.sin(it.t * 6) * .08;
      ctx.scale(sp2, sp2);
      ctx.fillStyle = 'rgba(255,70,120,.95)';
      const hg2 = ctx.createLinearGradient(0, -9, 0, 9);
      hg2.addColorStop(0, '#ff8fb4'); hg2.addColorStop(1, '#e01b48');
      ctx.fillStyle = hg2;
      ctx.beginPath();
      ctx.arc(-4, -3.4, 4.8, Math.PI, 0); ctx.arc(4, -3.4, 4.8, Math.PI, 0);
      ctx.lineTo(0, 9.5); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.beginPath(); ctx.arc(-4.6, -4.6, 1.6, 0, TAU); ctx.fill();
    } else if (it.k === 'coin' || it.k === 'crystal') {
      drawPixelCurrency(it.k, 0, 0, 20);
    } else {
      const r2 = it.t * 2;
      ctx.rotate(Math.sin(r2) * .22);
      ctx.fillStyle = 'rgba(228,247,255,.95)';
      ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(8, 0); ctx.lineTo(0, 9); ctx.lineTo(-8, 0); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(140,205,255,.9)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -9); ctx.lineTo(0, 9); ctx.stroke();
    }
    ctx.restore();
  }
}

// 牢门绘制（世界层，跟着摄像机走）
function drawGate() {
  const gx = gateX() - camera.x, base = gateBase() - camera.y;
  const W = 76, H = 236, x0 = gx - W / 2, y0 = base - H;
  const dir = gate.side === 'right' ? -1 : 1;
  ctx.save();
  // 门洞深处：接近纯黑
  const hole = ctx.createLinearGradient(0, y0, 0, base);
  hole.addColorStop(0, 'rgba(1,2,5,.99)'); hole.addColorStop(.55, 'rgba(5,9,16,.94)'); hole.addColorStop(1, 'rgba(1,2,5,.99)');
  ctx.fillStyle = hole; ctx.fillRect(x0, y0, W, H);
  // 开门时门洞里透出暖光 + 门口地面光斑
  if (gate.open > .05) {
    const warm = ctx.createLinearGradient(0, base, 0, y0);
    warm.addColorStop(0, `rgba(255,196,120,${.32 * gate.open})`);
    warm.addColorStop(.45, `rgba(255,170,90,${.10 * gate.open})`);
    warm.addColorStop(1, 'rgba(255,150,80,0)');
    ctx.fillStyle = warm; ctx.fillRect(x0 + 2, y0, W - 4, H);
    const beam = ctx.createLinearGradient(0, base, 0, y0 + 26);
    beam.addColorStop(0, `rgba(255,218,158,${.42 * gate.open})`);
    beam.addColorStop(1, 'rgba(255,218,158,0)');
    ctx.fillStyle = beam; ctx.fillRect(x0 + 9, y0 + 26, W - 18, H - 26);
    const glow = ctx.createRadialGradient(gx, base - 4, 4, gx, base - 4, 104);
    glow.addColorStop(0, `rgba(255,200,130,${.32 * gate.open})`);
    glow.addColorStop(1, 'rgba(255,190,120,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.ellipse(gx, base - 4, 104, 24, 0, 0, TAU); ctx.fill();
  }
  // 铁栅：整扇门用裁剪，升上去的部分就看不见了
  ctx.save();
  ctx.beginPath(); ctx.rect(x0, y0 - 2, W, H + 4); ctx.clip();
  const lift = gate.open * (H + 40);
  ctx.translate(0, -lift);
  for (let i = 0; i < 6; i++) {
    const bx = x0 + 7 + i * 11.4;
    const bg2 = ctx.createLinearGradient(bx, 0, bx + 5, 0);
    bg2.addColorStop(0, '#16202f'); bg2.addColorStop(.4, '#4a6079'); bg2.addColorStop(.7, '#243347'); bg2.addColorStop(1, '#0e1621');
    ctx.fillStyle = bg2; ctx.fillRect(bx, y0, 5, H);
    ctx.fillStyle = 'rgba(200,225,255,.18)'; ctx.fillRect(bx + 1, y0, 1, H);
  }
  // 横撑两道 + 铆钉
  for (const ry of [y0 + H * .3, y0 + H * .72]) {
    const hb = ctx.createLinearGradient(0, ry, 0, ry + 9);
    hb.addColorStop(0, '#243347'); hb.addColorStop(.45, '#4d637c'); hb.addColorStop(1, '#141d29');
    ctx.fillStyle = hb; ctx.fillRect(x0 + 4, ry, W - 8, 9);
    ctx.fillStyle = 'rgba(220,238,255,.22)'; ctx.fillRect(x0 + 4, ry + 1, W - 8, 1.4);
  }
  ctx.fillStyle = 'rgba(190,215,245,.35)';
  for (let i = 0; i < 6; i++) ctx.fillRect(x0 + 9 + i * 11.4, y0 + H * .3 + 4, 2, 2);
  ctx.restore();
  // 门框：两根石柱 + 门楣 + 顶刺
  const stone = (bx, by, bw, bh) => {
    const sg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    sg.addColorStop(0, '#1d2836'); sg.addColorStop(.35, '#3c4d61'); sg.addColorStop(.75, '#232f3e'); sg.addColorStop(1, '#111922');
    ctx.fillStyle = sg; ctx.fillRect(bx, by, bw, bh);
  };
  stone(x0 - 13, y0 - 26, 13, H + 26); stone(x0 + W, y0 - 26, 13, H + 26);
  stone(x0 - 22, y0 - 44, W + 44, 20);
  ctx.fillStyle = 'rgba(214,232,255,.18)'; ctx.fillRect(x0 - 22, y0 - 44, W + 44, 2);
  ctx.fillStyle = '#2a3849';
  for (let i = 0; i < 3; i++) {
    const sx2 = x0 - 12 + i * (W + 12) / 2;
    ctx.beginPath(); ctx.moveTo(sx2, y0 - 44); ctx.lineTo(sx2 + 6, y0 - 58); ctx.lineTo(sx2 + 12, y0 - 44); ctx.fill();
  }
  // 门槛：一条亮线
  ctx.fillStyle = 'rgba(150,190,235,.28)'; ctx.fillRect(x0 - 20, base - 3, W + 40, 3);
  // 通关、门开满：门口上方挂一个会呼吸的箭头 + 一行字，第一次玩的人也知道该往里走
  if (gate.open > .9 && run.phase === 'clear') {
    const pu = .5 + .5 * Math.sin(performance.now() / 420);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,226,160,' + (.55 + .45 * pu).toFixed(3) + ')';
    ctx.font = '700 13px "Microsoft YaHei"';
    ctx.fillText(T('走进门 ▸', 'WALK IN ▸'), gx, y0 - 66);
    ctx.font = '700 16px "Microsoft YaHei"';
    ctx.fillText('▼', gx, y0 - 48 + 5 * pu);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}


function jumpToLevel(i) {
  i = clamp(i | 0, 0, LEVELS.length - 1);
    if (selecting) { applyCharacter(charIdx); selecting = false; }
  run.level = i; run.wave = 0; run.phase = 'intro'; run.t = 0;
  enemies.length = 0; clearShots(); texts.length = 0; echoes.length = 0;
  player.x = 280; player.y = LEVELS[i].plats[0].y; player.vy = 0; player.vx = 0;
  player.maxhp = charMaxHp(); player.hp = player.maxhp; player.hpT = 0; player.hpOld = 1;
  player.invT = 0; player.hurtT = 0; player.dashT = 0; player.slamT = 0;
  camera.x = 0; camera.y = 0;
  gateReset('left');
  levelPick = false; settingsOpen = false; orderEdit = null;
}

// 出怪点：在“够站人”的平台上找一个离玩家远、地面级优先的落点
function spawnPoint(kind, used) {
  const d = ENEMY_DEF[kind];
  const plats = L().plats;
  let list = plats.filter(p => p.w >= 110);
  if (d.boss) list = plats.filter(p => p.w >= 300);
  if (!list.length) list = plats;
  let best = null, bestScore = -1e9;
  for (const p of list) {
    for (let k = 0; k < 6; k++) {
      const x = clamp(p.x + 40 + (p.w - 80) * ((k + .5) / 6) + rand(-22, 22), 40, ARENA.w - 40);
      const dxToP = Math.abs(x - player.x);
      // 目标：离玩家 300px 上下（够远不贴脸，又不用等它走过来）
      let score = -Math.abs(dxToP - 300) + rand(-70, 70);
      if (p.y >= FLOOR - 30) score += 110;              // 地面级优先（玩家不用跳也能打）
      if (dxToP < 170) score -= 900;                    // 别刷在玩家脸上
      if (used && used.some(u => Math.abs(u - x) < 90)) score -= 520;   // 同一波别叠在一起
      if (d.boss) score = dxToP * 1.6 + rand(-40, 40);   // Boss 站最远处登场
      if (score > bestScore) { bestScore = score; best = { x, y: p.y, p }; }
    }
  }
  return best || { x: Math.max(160, ARENA.w - 220), y: FLOOR, p: plats[0] };
}

// ── Boss 血量成长 ───────────────────────────────────────────────
// 本轮每打完一只关底 Boss，后面出场的 Boss 血量 +1/7（打完 7 只正好 ×2）；
// 整轮通关（最终巨像倒下）后再记一次「轮回」并存盘，之后所有 Boss 再 ×1.5（最多叠 2 段）
const SIEGE_KEY = 'knight2d.siege';
let siege = 0;
try { siege = Math.max(0, Math.min(2, parseInt(localStorage.getItem(SIEGE_KEY) || '0', 10) || 0)); } catch (e) {}
function saveSiege() { try { localStorage.setItem(SIEGE_KEY, String(siege)); } catch (e) {} }
function siegeK() { return Math.pow(1.5, siege); }
function bossHpK() { return (1 + Math.min(7, run.bossKills || 0) / 7) * siegeK(); }
function onFullClear() {
  if (run.siegeLogged) return;
  run.siegeLogged = true;
  siege = Math.min(2, siege + 1); saveSiege();
  floatText(player.x, player.y - 130, '轮回 ' + (siege > 0 ? toRoman(siege) : ''), '#ffd166', 28);
}
function toRoman(n) { return ['', 'I', 'II', 'III'][n] || String(n); }

function spawnAt(kind, x, y, pid, tune) {
  const d = ENEMY_DEF[kind];
  const isBoss = !!(d.boss || kind === 'boss' || kind === 'boss2');
  // Boss 血量按设计值 × 成长倍率，不吃波次加成（否则血条刻度对不上）；难度则全体一起缩
  const k = diffK();
  const hp = Math.round(d.hp * (isBoss ? bossHpK() : (tune || 1)) * k.ehp);
  const e = {
    ...d, k: kind, x, y: d.fly ? y - 120 : y, hp, maxhp: hp, vx: 0,
    dmg: typeof d.dmg === 'number' ? d.dmg * k.edmg : d.dmg,
    pid: pid || L().plats[0], t: 0, state: 'idle', atkT: 0, cd: rand(.25, .8),
    flash: 0, hitT: 0, stun: 0, face: -1, boss: !!(d.boss || kind === 'boss' || kind === 'boss2'),
    decis: 'melee', phase: 1, homeY: y, hitDone: false,
    blinkT: rand(1.6, 2.6), slamT: 0, immuT: 0, guardFxT: 0, faceLag: 0,
  };
  // 巨像型 Boss：只有头部是有效命中点
  if (e.headOnly) e.headY = e.y - (e.headUp || 300);
  enemies.push(e);
  return e;
}
function spawnOn(kind, p, x) {
  const px = x === undefined ? rand(p.x + 30, p.x + p.w - 30) : x;
  return spawnAt(kind, px, p.y, p);
}

// 普通怪的专属招式：冲锋 / 砸地 / 俯冲 / 弹幕 / 突刺
function pickSpecial(e, dist, rr) {
  const r = rr === undefined ? Math.random() : rr;
  //#MS-C-PICK-BEGIN
  if (e.k === 'caster' && r >= .66 && r < .78) return 'c_spiral';
  if (e.k === 'caster' && r >= .78 && r < .90) return 'c_runes';
  if (e.turret && e.k === 'hex' && r >= .62 && r < .86) return 'c_prism';
  if (e.k === 'mortar' && r >= .62 && r < .86) return 'c_airburst';
  //#MS-C-PICK-END
  //#MS-C-PICK2-BEGIN
  // 第二排"不是弹幕、也不是地面柱子"的招：烧线 / 吸魂线 / 双向地裂 / 钩爪 / 粘网
  if (e.k === 'hex' && r >= .88) return 'c_beam';           // 咒像：锁一条线烧过来
  if (e.k === 'skyshot' && r >= .80) return 'c_beam';       // 浮空魔：从天上斜劈一道光
  if (e.k === 'caster' && r >= .96) return 'c_tether';      // 祭徒：抽魂线
  if (e.k === 'wraith' && r >= .80) return 'c_tether';      // 幽魂：吸魂线
  if (e.k === 'vigil' && r >= .84) return 'c_hook';         // 守夜人：钩爪把人拽过来
  if (e.k === 'charger' && r >= .90) return 'c_hook';
  if (e.k === 'brute' && r >= .70) return 'c_quake';        // 屠夫：左右双向地裂
  if (e.k === 'bell' && r >= .62) return 'c_quake';         // 钟卫：钟声震地
  if (e.k === 'mortar' && r >= .90) return 'c_web';         // 抛弹手：抛一坨粘网
  if (e.k === 'limb' && r >= .90) return 'c_web';
  //#MS-C-PICK2-END
  if (e.turret) return r < .34 ? 'barrage' : r < .62 ? 'sweep' : null;      // 咒像：弹幕 + 横扫光带
  if (e.k === 'charger') return dist > 160 && dist < 640 && r < .62 ? 'charge' : null;
  if (e.k === 'brute') return dist < 420 && r < .55 ? 'slam' : null;
  if (e.k === 'imp' || e.k === 'wing') {
    if (e.k === 'wing' && dist > 200 && r > .62) return 'ringshot';         // 骨翼：原地放射骨刺
    if (e.k === 'imp') return dist > 70 && dist < 460 && r < .55 ? 'dive' : null;   // 小魔：贴太近就不飞扑（免得变成瞬发）
    return dist < 460 && r < .55 ? 'dive' : null;
  }
  if (e.k === 'caster') {                                                    // 祭徒：弹幕 / 闪身换侧
    if (dist > 150 && r < .40) return 'barrage';
    if (r < .66) return 'blink';
    return null;
  }
  if (e.k === 'skyshot') return r < .58 ? 'bomb' : null;                     // 浮空魔：高空砸落重弹
  if (e.k === 'wraith') return r < .46 ? 'phase' : null;                     // 幽魂：虚化绕背
  if (e.k === 'mortar') return r < .62 ? 'triple' : null;                    // 抛弹手：三连抛
  if (e.k === 'vigil') return dist < 300 && r < .55 ? 'bash' : null;         // 守夜人：举盾撞人
  // 腐躯（最弱那只）：五套低伤小招轮着上 —— 抓拽 / 滑铲 / 骨刺 / 突刺 / 普通骨弹
  // 腐躯（最弱那只）：四套低伤小招轮着上 —— 抓拽 / 滑铲 / 骨刺 / 突刺（距离不合适就顺延下一招）
  if (e.k === 'husk') {
    e.mvI = ((e.mvI || 0) + 1) % 4;
    for (let t = 0; t < 4; t++) {
      const id = ['grab', 'slide', 'spit', 'lunge'][(e.mvI + t) % 4];
      if (id === 'grab' && dist >= 130) continue;
      if (id === 'slide' && (dist <= 50 || dist >= 330)) continue;
      if (id === 'spit' && dist <= 140) continue;
      if (id === 'lunge' && dist >= 380) continue;
      return id;
    }
    return null;
  }
  // 裂肢：压身一扑，落地砸出小冲击（比冲锋更讨厌，因为它是跳过来的）
  if (e.k === 'limb') return dist > 60 && dist < 360 && r < .72 ? 'leap' : null;
  return null;
}

function startWave() {
  const w = L().waves[run.wave];
  if (!w) return;
  const tune = waveTune();
  const used = [];
  for (const g of w) for (let i = 0; i < g.n; i++) {
    const s = spawnPoint(g.k, used);
    used.push(s.x);
    spawnAt(g.k, s.x, s.y, s.p, tune);
  }
  for (let i = 0; i < 22; i++) {
    const x = rand(60, ARENA.w - 60);
    rings.push({ x, y: FLOOR, t: 0, life: .5, r0: 4, r1: 40, c: '120,170,255', w: 2 });
  }
}

function advance() {
  run.wave++;
  if (run.wave >= L().waves.length) {
    if (run.level >= LEVELS.length - 1) { run.phase = 'win'; onFullClear(); return; }
    run.phase = 'clear'; run.t = 0;
  } else { run.phase = 'intro'; run.t = 0; }
}

function restart() {
  meteorMark = null;
  enemies = []; parts.length = arcs.length = rings.length = bolts.length = blades.length = texts.length = echoes.length = scorches.length = corpses.length = 0;
  hazards.length = 0; pendingFx.length = 0; beams.length = 0; tethers.length = 0;
  run.level = 0; run.wave = 0; run.phase = 'intro'; run.t = 0; run.kills = 0; run.bossKills = 0; run.siegeLogged = false;
  player.maxhp = charMaxHp(); player.hp = player.maxhp; player.hpT = 0; player.hpOld = 1;
  player.x = 300; player.y = LEVELS[0].plats[0].y; player.vy = 0; player.vx = 0; player.grounded = true;
  player.jumpT = 0; player.cutDone = true; player.dashT = 0; player.dashCD = 0;
  player.ult = 0; player.slot = 0; player.cd = new Array(SKILLS.length).fill(0);
  resetShell();
  player.dashCD = player.atkCD = player.rCD = 0; player.invT = player.hurtT = 0; player.combo = 0;
  player.corruptT = 0; player.corruptBoom = false;
  combatArt.reset(); meleeStage = 0; meleeT = 0; dashBuf = 0; legAct = handAct = 0; coop = 0;
  hitstop = shake = flash = chroma = zoom = 0; slowT = 0;
  bsReset(); bsToastT = 0; bsToastId = null;      // Boss 技：清掉上一局的招式临时状态（学会的保留）
  camera.x = 0; camera.y = 0;
  gateReset('left');           // 开局：牢门在背后砸下来
  picks.length = 0;
}
function beginRun() {
  applyCharacter(charIdx);
  selecting = false;
  restart();
  tutOnBeginRun();                 // 第一次进游戏：第 1 关开局前先弹引导卡
}
function setCd(i) { player.cd[i] = SKILLS[i].cdMax * CH().cd; }

// ── 瞄准 ────────────────────────────────────────────────────────
// iPad 模式自动瞄准：找「最近 + 同一高度」的敌人；没目标就朝面朝方向（不用鼠标也能打）
const autoAim = { x: 0, y: 0, has: false };
// iPad 手动瞄准：手指按住战场任意位置 —— 点一下朝那挥刀，长按朝那连射（优先于自动瞄准）
const touchAim = { x: 0, y: 0, has: false, t0: 0, id: null };
// 手势状态：按住满 1 秒后再滑 = 滑动式攻击；不到 1 秒就滑 = 移动画面
const touchGesture = { mode: 'none', id: null, sx: 0, sy: 0, x: 0, y: 0, moved: 0, holdT: 0, swipeCD: 0, swipeDir: 0 };
const TOUCH_TAP_MS = 220;
const TOUCH_HOLD_MS = 1000;    // 按住满 1 秒 = 进入「滑动式攻击」模式
const TOUCH_SLIDE_PX = 26;     // 滑动超过这个距离才算「滑」
function autoAimUpdate() {
  if (!ipadMode() || selecting) { autoAim.has = false; return; }
  const px = player.x, py = player.y - 52;
  let best = null, bestD = 1e9;
  for (const e of enemies) {
    if (e.dead) continue;
    if (Math.abs(e.y - player.y) > 132) continue;            // 只认同一高度的（别对着天花板/坑里的怪自动锁）
    const d = Math.hypot(e.x - px, e.y - py);
    if (d > 430) continue;                                   // 只锁近中距离：站角落也打不到全场，超出必须自己瞄
    if (d < bestD) { bestD = d; best = e; }
  }
  if (best) {
    autoAim.x = best.x; autoAim.y = best.y - (best.h || 40) * .55;   // 对准身上中部
    autoAim.has = true;
  } else autoAim.has = false;
}
function aimAngle(actor = player) {
  const px = actor.x - camera.x, py = actor.y - 52 - camera.y;
  if (actor === player && ipadMode()) {
    if (touchAim.has) return Math.atan2(touchAim.y - (actor.y - 52), touchAim.x - actor.x);   // 手指点的方向优先
    if (autoAim.has) return Math.atan2(autoAim.y - camera.y - py, autoAim.x - camera.x - px);
    return player.face >= 0 ? 0 : Math.PI;                   // 没目标：朝面朝方向平挥
  }
  return Math.atan2(mouse.y - py, mouse.x - px);
}
function aimWorld() {
  if (ipadMode()) {                                          // 指向型技能：手指点哪就落哪
    if (touchAim.has) return { x: touchAim.x, y: touchAim.y };
    if (autoAim.has) return { x: autoAim.x, y: autoAim.y };
    return { x: player.x + (player.face >= 0 ? 200 : -200), y: player.y - 52 };
  }
  return { x: mouse.x + camera.x, y: mouse.y + camera.y };
}

// ── 战斗 ────────────────────────────────────────────────────────
function arcFx(x, y, ang, radius, spread, opts) {
  opts = opts || {};
  arcs.push({ x, y, ang, spread, r: radius, t: 0, life: opts.life || .26,
    c: opts.c || '235,245,255', w: opts.w || 16 });
}
function ringFx(x, y, r1, c, life, w) { rings.push({ x, y, t: 0, life: life || .4, r0: 8, r1, c, w: w || 6 }); }
function boltFx(x0, y0, x1, y1, c, segs, life) {
  const pts = [];
  for (let i = 0; i <= (segs || 8); i++) {
    const t = i / (segs || 8);
    const off = (i === 0 || i === segs) ? 0 : rand(-18, 18);
    pts.push([lerp(x0, x1, t) + off * .4, lerp(y0, y1, t) + off * .9]);
  }
  bolts.push({ pts, t: 0, life: life || .24, c: c || '175,225,255', w: 3 });
}

function damageEnemy(e, dmg, kx, crit, headOk, final) {
  if (e.dead) return;
  // 巨像型 Boss：只有打头才算（headOk 由近战打头判定传入），远程一律被甲壳弹开
  if (e.headOnly && !headOk) {
    if (!(e.immuT > 0)) {
      e.immuT = .45;
      ringFx(e.x, e.y - e.h * .5, 52, '170,200,230', .22, 2);
      floatText(e.x + rand(-24, 24), e.headY - 16, '免疫 · 打头', '#9fc8f0', 18);
      impact(.5);
    }
    return;
  }
  // final=true 表示 dmg 已经是「结算后」的数（Boss 技扩散伤害用），不再乘系数
  if (!final) dmg *= CH().dmg * bsDmgK();       // 角色伤害系数 + Boss 技倍数（铁誓 ×2）
  // 守夜人：盾挡住它面朝的那一侧 —— 从正面打只吃 30%，绕到背后 / 越过它跳下来才吃满
  if (e.frontGuard) {
    const from = (kx > 0 ? 1 : -1);
    if (Math.abs(kx) > .01 && from === -e.face) {
      dmg = Math.max(1, Math.round(dmg * e.frontGuard));
      if (e.guardFxT === undefined) e.guardFxT = 0;
      if (e.guardFxT <= 0) {
        e.guardFxT = .26;
        const gx = e.x + e.face * e.w * .44, gy = e.y - e.h * .55;
        ringFx(gx, gy, 46, '170,210,255', .24, 4);
        arcFx(gx, gy, e.face > 0 ? 0 : Math.PI, 40, 1.2, { c: '190,225,255', w: 8, life: .16 });
        floatText(e.x + rand(-8, 8), e.y - e.h - 10, '格挡', '#a9c8ff', 15);
        kick(gx, gy, 8, { c: '#a9c8ff', dir: e.face > 0 ? 0 : Math.PI, sp0: 80, sp1: 260, grav: 60 });
        impact(.6);
      }
    }
  }
  const power = clamp(dmg / 16, .5, 3.6);
  const dir = kx ? Math.atan2(-60, Math.sign(kx) || 1) : -Math.PI / 2;
  const hx = e.headOnly ? e.x + rand(-12, 12) : e.x;
  const hy = e.headOnly ? e.headY : e.y - e.h * .55;
  e.hp -= dmg; e.flash = .3; e.hitT = .26; e.vx += (kx || 0) / (e.boss ? 3 : 1);
  floatText(hx, e.headOnly ? e.headY - 22 : e.y - e.h - 10, crit ? Math.round(dmg) + '!' : Math.round(dmg),
    crit ? '#ffd166' : '#ffe6c4', crit ? 32 : 22 + Math.min(7, power * 2.2));
  hitBurst(hx, hy, dir, power * .62, crit ? '255,210,130' : '255,120,150');
  // 第二层：细白斩线 + 脚下小环，命中像“切开”而不是“糊上去”
  arcFx(hx, hy, dir, 20 + power * 22, 1.05, { c: '255,255,255', w: 5 + power * 3, life: .12 });
  ringFx(hx, e.y, 26 + power * 22, crit ? '255,220,150' : '255,150,175', .22, 2.5);
  if (crit) zoom = Math.max(zoom, Math.min(.06, .012 + power * .013));
  impact(1.05 + power * .85);
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; run.kills++;
    const gain = (e.boss ? 45 : 9) + (CH().pkey === 'ult' ? 2 : 0);
    player.ult = Math.min(100, player.ult + gain);
    killFx(e);
    dropLoot(e);                                   // 掉金币/水晶/钻石
    if (e.boss) {                                  // 每关 Boss 阵亡 → 掉一颗爱心（吃到全血回满）
      run.bossKills = Math.min(8, (run.bossKills || 0) + 1);   // 后面的 Boss 更肉（每只 +1/7）
      picks.push({ x: e.x, y: e.y - e.h * .55, vx: rand(-40, 40), vy: -260, t: 0, mag: false, k: 'heart' });
      ringFx(e.x, e.y - e.h * .5, 120, '255,130,180', .5, 6);
      bsLearn(e.k);                                // 打赢关底 → 学它的招
    }
    if (e.boom) {
      // 钟卫：钟体先鼓一圈预警，.26s 后才炸成一圈碎钟弹（贴脸补刀不再是必吃）
      const n = e.boom, cy = e.y - e.h * .5, cd2 = Math.round(e.dmg * .62);
      ringFx(e.x, cy, 96, '255,208,120', .26, 5);
      ringFx(e.x, cy, 168, '255,200,110', .3, 9);
      floatText(e.x, cy - 26, '钟裂！', '#ffd06a', 15);
      pendingFx.push({ t: .26, fn: () => {
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU + rand(-.06, .06);
          shoot('spark', e.x + Math.cos(a) * 20, cy + Math.sin(a) * 20, a, 330, cd2, 0, 'e', { r: 13, life: 1.6 });
        }
        ringFx(e.x, cy, 168, '255,200,110', .44, 10);
        ringFx(e.x, cy, 88, '255,248,220', .3, 5);
        kick(e.x, cy, 30, { c: '#ffcf7a', sp0: 200, sp1: 660, grav: 60 });
        shake = Math.max(shake, 7); flash = Math.max(flash, .1); impact(2.8);
      } });
    }
    if (CH().pkey === 'ult' && !e.boss) {
      // 苍蓝被动：击杀时补一圈蓝色魂火，充能马上看得见
      ringFx(e.x, e.y - e.h * .5, 52, '120,205,255', .3, 3);
      kick(e.x, e.y - e.h * .5, 8, { c: '#8fd8ff', sp0: 60, sp1: 260, grav: -60, l0: .2, l1: .5 });
    }
  }
  if (e.boss && !e.dead) bossPhaseUp(e);
}

// Boss 阶段：≤70% 进二阶段，≤35% 进三阶段（换全屏闪 + 震屏 + 招式表）
function bossPhaseUp(e) {
  const r = e.hp / e.maxhp;
  const want = r <= .35 ? 3 : r <= .7 ? 2 : 1;
  if (want <= (e.phase || 1)) return;
  e.phase = want; e.stun = Math.max(e.stun, .55); e.flash = .5; e.cd = .28;
  flash = Math.max(flash, .2); shake = Math.max(shake, 7);
  chroma = Math.max(chroma, 1.4); slowT = Math.max(slowT, .18); impact(4.6);
  ringFx(e.x, e.y - e.h * .5, 260, '255,120,150', .8, 14);
  ringFx(e.x, e.y - e.h * .5, 150, '255,240,240', .55, 7);
  kick(e.x, e.y - e.h * .5, 60, { c: '#ff5d7d', sp0: 200, sp1: 720, grav: 40, l0: .3, l1: .9 });
  floatText(e.x, e.y - e.h - 34, T('第 ' + want + ' 阶段', 'PHASE ' + want), '#ffd7a0', 24);
  // 阶段一换就召唤两只小魔围上来，别让空场太干净
  if (want >= 2) {
    for (let i = 0; i < 2; i++) {
      const s = spawnPoint('imp');
      const m = spawnAt('imp', s.x, s.y, s.p, 1);
      m.cd = .5;
    }
  }
}

// ══ Boss 招式系统 ═══════════════════════════════════════════════
// 每关一个 Boss；招式按阶段解锁，二阶段起有「全屏」招（落雨 / 全排光柱 / 爆环 / 贴地冲击墙）
const BOSS_MOVES = {
  warden:   [{ id: 'shot', w: 3 }, { id: 'pillar', w: 2 }, { id: 'melee', w: 2 }, { id: 'grid', w: 2, p2: true },
             { id: 'c_quake', w: 2, p2: true }],
  oath:     [{ id: 'shot', w: 3 }, { id: 'ring', w: 2 }, { id: 'melee', w: 2 }, { id: 'rain', w: 2, p2: true },
             { id: 'c_beam', w: 2, p2: true }],
  golem:    [{ id: 'shot', w: 3 }, { id: 'ring', w: 2 }, { id: 'pillar', w: 2 }, { id: 'rain', w: 3, p2: true },
             { id: 'c_quake', w: 2, p2: true }],
  frostfang:[{ id: 'shot', w: 3 }, { id: 'pillar', w: 2 }, { id: 'melee', w: 2 }, { id: 'nova', w: 2, p2: true },
             { id: 'c_beam', w: 2, p2: true }],
  brood:    [{ id: 'summon', w: 3 }, { id: 'ring', w: 2 }, { id: 'rain', w: 3, p2: true },
             { id: 'c_tether', w: 2, p2: true }, { id: 'c_web', w: 1, p3: true }],
  boss:     [{ id: 'shot', w: 3 }, { id: 'melee', w: 2 }, { id: 'ring', w: 2, p2: true },
             { id: 'pillar', w: 2, p2: true }, { id: 'rain', w: 2, p2: true }, { id: 'summon', w: 1, p3: true },
             { id: 'c_beam', w: 2, p2: true }, { id: 'c_tether', w: 1, p3: true }],
  ferryman: [{ id: 'shot', w: 3 }, { id: 'pillar', w: 2 }, { id: 'wall', w: 3, p2: true }, { id: 'rain', w: 2, p3: true },
             { id: 'c_tether', w: 2, p2: true }],
  boss2:    [{ id: 'melee', w: 1 }, { id: 'shot', w: 3 }, { id: 'slap', w: 3 }, { id: 'slam', w: 2 },
             { id: 'summon', w: 1, p2: true },
             { id: 'pillar', w: 2, p2: true }, { id: 'nova', w: 2, p3: true }, { id: 'rain', w: 2, p3: true },
             { id: 'c_beam', w: 2, p3: true }],
};

// 全屏招的屏幕级预警：一圈红边 + 中央大字
let fsT = 0, fsC = '255,90,120', fsTxt = '全屏审判';
function fsWarn(rgb, txt, dur) {
  fsC = rgb || '255,90,120'; fsTxt = txt || '全屏审判';
  fsT = Math.max(fsT, dur || 1.1);
  flash = Math.max(flash, .1); impact(2.2);
}

// 挑下一招：阶段过滤 → 近身才劈 → 按权重摇
function bossPickMove(e, dist) {
  const ph = e.phase || 1;
  const list = BOSS_MOVES[e.k] || BOSS_MOVES.boss;
  const cand = []; let total = 0;
  for (const m of list) {
    if (m.p2 && ph < 2) continue;
    if (m.p3 && ph < 3) continue;
    if (m.id === 'melee' && dist > e.reach * 1.05) continue;
    cand.push(m); total += m.w || 1;
  }
  let r = Math.random() * (total || 1), pick = cand[0] || { id: 'shot' };
  for (const m of cand) { r -= (m.w || 1); if (r <= 0) { pick = m; break; } }
  const id = pick.id;
  const fs = id === 'rain' || id === 'grid' || id === 'nova' || id === 'wall';
  e.state = 'tele'; e.decis = id;
  e.atkT = (id === 'melee' ? e.tele
    : id === 'slap' ? .78 : id === 'slam' ? .92
    : id === 'c_beam' ? .58 : id === 'c_tether' ? .44
    : id === 'c_quake' ? .46 : id === 'c_web' ? .48
    : Math.max(.3, e.shot.tele - (ph >= 2 ? .1 : 0))) + (fs ? .3 : 0);
  e.telc = id === 'pillar' ? '255,150,80' : id === 'summon' ? '190,140,255'
    : id === 'ring' ? '255,90,120'
    : id === 'rain' ? '255,205,120' : id === 'grid' ? '150,220,255'
    : id === 'nova' ? '205,150,255' : id === 'wall' ? '120,235,255'
    : id === 'c_beam' ? '255,145,95' : id === 'c_tether' ? '255,80,140'
    : id === 'c_quake' ? '255,165,90' : id === 'c_web' ? '170,200,255'
    : id === 'slap' ? '185,215,255' : id === 'slam' ? '255,160,120'
    : '255,120,150';
  if (id === 'slap' || id === 'slam') e.state = 'tele';   // 巨像的手 / 头蓄势
  if (fs) fsWarn(e.telc, fsLabelOf(id), e.atkT + .25);
  return id;
}

function fsLabelOf(id) {
  return id === 'rain' ? '全屏落雨' : id === 'grid' ? '全屏光柱'
    : id === 'nova' ? '全屏爆环' : '贴地冲击墙（跳过去）';
}

// ── Boss 瞬移：躲到远处就贴过来，逼你近身 ────────────────────────
function platAt(x) {
  for (const pp of L().plats) if (x >= pp.x + 6 && x <= pp.x + pp.w - 6) return pp;
  return null;
}
let blinkN = 0;
function blinkDestination(e) {
  const side = Math.random() < .5 ? -1 : 1;
  const gap = e.giant ? rand(50, 140) : rand(120, 210);
  const x = clamp(player.x + side * gap, 70, ARENA.w - 70);
  const platform = platAt(x) || e.pid;
  const y = e.giant ? FLOOR : (platform ? platform.y : topNear(x, FLOOR));
  return { x, y, platform };
}
function bossBlink(e, destination) {
  blinkN++;
  const oldX = e.x, oldY = e.y;
  const target = destination || blinkDestination(e);
  const tx = target.x;
  const pp = target.platform;
  // 巨像永远站在地面：它太高了，站上高台头会飘出画面，玩家根本够不到
  const ty = target.y;
  e.x = tx; e.y = ty; e.homeY = ty;
  if (pp && !e.giant) e.pid = pp;
  e.vy = 0;
  if (e.headOnly) e.headY = ty - (e.headUp || 300);
  e.face = player.x > tx ? 1 : -1;
  // 出：原地塌缩一环 + 碎光；入：落点白光双环 + 电光残线
  ringFx(oldX, oldY - e.h * .4, 116, e.telc || '255,140,170', .3, 7);
  kick(oldX, oldY - e.h * .35, 22, { c: 'rgb(160,110,220)', sp0: 200, sp1: 640, grav: -20 });
  ringFx(tx, ty - 6, 152, '255,255,255', .32, 9);
  ringFx(tx, ty - 6, 88, e.telc || '255,140,170', .4, 5);
  boltFx(oldX, oldY - e.h * .45, tx, ty - e.h * .45, '195,205,255', 6, .3);
  kick(tx, ty - 14, 26, { c: 'rgb(225,230,255)', sp0: 220, sp1: 720, grav: -40, flat: true });
  shake = Math.max(shake, 6); impact(2.6);
  e.cd = Math.min(e.cd, .28);
  e.blinkT = e.mini ? rand(2.6, 4.0) : rand(2.0, 3.2);
}

// 全屏招的实发；返回 true 表示这一招已经处理完（不再走旧的扇射/环形分支）
function bossFsCast(e, ang, sd) {
  const kind = sd ? sd.kind : 'shock';
  const dmg = sd ? sd.dmg : 20;
  if (e.decis === 'rain') {
    // 全屏落雨：整条场地均匀落弹，逼着不停走位（Boss 少、大 Boss 多）
    const n = e.mini ? 8 : 11;
    for (let i = 0; i < n; i++) {
      const x = clamp(90 + (i + .5) * (ARENA.w - 180) / n + rand(-46, 46), 40, ARENA.w - 40);
      ringFx(x, FLOOR, 46, e.telc, .32, 2);
      pendingFx.push({ t: i * .07, fn: () => {
        shoot(kind, x, -60 - rand(0, 50), Math.PI / 2, 420 + rand(-40, 60),
          Math.round(dmg * .62), 0, 'e', { r: 15, life: 4.2, grav: 110 });
      } });
    }
    ringFx(e.x, e.y - e.h * .5, 210, e.telc, .42, 8);
    kick(e.x, e.y - e.h * .6, 26, { c: 'rgb(' + e.telc + ')', sp0: 200, sp1: 720, grav: -40 });
    impact(2.6);
    return true;
  }
  if (e.decis === 'grid') {
    // 全屏光柱：整场排一排柱，中间留缝（站位不对就吃满）
    const n = 7;
    for (let i = 0; i < n; i++) {
      const x = clamp(110 + i * (ARENA.w - 220) / (n - 1), 60, ARENA.w - 60);
      pendingFx.push({ t: i * .05, fn: () => {
        spawnHazard(x, topNear(x, FLOOR), { c: e.telc, kind: kind === 'ice' ? 'ice' : 'fire',
          dmg: Math.round(dmg * .8), w: 46, tele: .34, life: 1.3 });
      } });
    }
    ringFx(e.x, e.y - e.h * .5, 160, e.telc, .38, 6);
    impact(2.4);
    return true;
  }
  if (e.decis === 'nova') {
    // 全屏爆环：26 发整圈 + 两层白光环
    // 环一律压成"贴地的一条腰带"：全部同一高度平推、不带上下散 —— 一整圈都靠跳过去，站着才吃
    // 先亮一圈收束光 .28s 再把环推出去：给的就是"看见就起跳"的那点时间
    const cy = FLOOR - 84;
    ringFx(e.x, cy, 260, e.telc, .34, 10);
    pendingFx.push({ t: .28, fn: () => {
      for (let i = 0; i < 26; i++) {
        const a = i / 26 * TAU + rand(-.05, .05);
        shoot(kind, e.x + Math.cos(a) * 44, cy, a,
          sd ? sd.speed * .95 : 300, Math.round(dmg * .7), 0, 'e', { r: 15, life: 3.4 });
        const band = blades[blades.length - 1]; if (band) { band.vy = 0; band.y = cy; }
      }
    } });
    ringFx(e.x, e.y - e.h * .5, 340, e.telc, .6, 14);
    ringFx(e.x, e.y - e.h * .5, 180, '255,255,255', .38, 6);
    muzzle(e.x, e.y - e.h * .6, ang, e.telc, 3);
    impact(3.4);
    return true;
  }
  if (e.decis === 'wall') {
    // 贴地冲击墙：横扫全场的低墙，站着必吃，跳过去才安全
    const dir = player.x >= e.x ? 1 : -1;
    shoot('wall', e.x + dir * 70, FLOOR, dir > 0 ? 0 : Math.PI,
      520, Math.round(dmg * .8), 0, 'e', { r: 30, life: (ARENA.w + 240) / 520 });
    ringFx(e.x + dir * 70, FLOOR, 96, e.telc, .34, 6);
    kick(e.x + dir * 70, FLOOR - 28, 26, { c: 'rgb(' + e.telc + ')', sp0: 220, sp1: 640, grav: 40, flat: true });
    impact(2.8);
    return true;
  }
  return false;
}

// 发射一枚投射物（玩家/敌人共用）
function shoot(kind, x, y, ang, speed, dmg, pierce, side, opts) {
  opts = opts || {};
  // 玩家自己的输出乘「学招成长」；Boss 技模块自己发的弹（opts.rawDmg）和已经算过成长的剑气不再二次乘
  if (side === 'p' && !opts.rawDmg) dmg = dmg * perkK();
  blades.push({
    x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed,
    // 玩家这边的弹（含近战剑气）：Boss 技「铁誓」把射程乘上去（寿命 ×倍率，速度不变）
    t: 0, life: (opts.life || 1.4) * (side === 'p' ? bsRangeK() : 1), dmg, pierce, kind, side,
    r: opts.r || 18, hits: new Set(), tail: [], ang, turn: opts.turn || 0, grav: opts.grav || 0,
  });
}
// 枪口效果
function muzzle(x, y, ang, color, power) {
  arcFx(x, y, ang, 46, 1.1, { c: color, w: 14, life: .16 });
  ringFx(x + Math.cos(ang) * 8, y + Math.sin(ang) * 8, 34, color, .18, 3);
  kick(x + Math.cos(ang) * 16, y + Math.sin(ang) * 16, 8,
    { c: 'rgb(' + color + ')', dir: ang, sp0: 90, sp1: 320, grav: 0, l0: .1, l1: .3 });
  shake = Math.max(shake, power || 1.4);
}

// 施法统一前缀：一圈爆环 + 一道收束弧 + 前推碎光（每个远程技能都叠这一层）
function castFlare(x, y, ang, rgb, power) {
  ringFx(x, y, 70 + power * 34, rgb, .3, 4 + power);
  ringFx(x + Math.cos(ang) * 24, y + Math.sin(ang) * 24, 34 + power * 16, '255,255,255', .18, 2.4);
  arcFx(x, y, ang, 96 + power * 40, 1.5 + power * .3, { c: rgb, w: 14 + power * 4, life: .2 });
  kick(x + Math.cos(ang) * 36, y + Math.sin(ang) * 36, 10 + Math.round(power * 5),
    { c: 'rgb(' + rgb + ')', dir: ang, sp0: 140 + power * 40, sp1: 460 + power * 90, grav: 40, l0: .1, l1: .42 });
  zoom = Math.max(zoom, Math.min(.06, .008 + power * .008));
  chroma = Math.max(chroma, .35 + power * .16);
}

// 近战范围整体放大系数：玩家三把近战武器的弧与判定、怪的近身招一起 ×1.3（弧到哪就打到哪）


// 近身劈的统一「反应窗」：先亮弧，.09s 之后才按那时的站位结算一次 —— 有反应就躲得掉（别再把近战做成瞬发）
function swingHit(e, extraR, mul) {
  const reach = e.reach + (extraR === undefined ? 14 : extraR);
  const dmg = Math.round((mul === undefined ? 1 : mul) * (e.dmg || 0));
  pendingFx.push({ t: .09, fn: () => {
    if (e.dead || (run.phase !== 'wave' && run.phase !== 'intro')) return;
    if (Math.abs(player.x - e.x) < reach && Math.abs(player.y - e.y) < 76) {
      hurtPlayer(dmg, e.x);
    } else {
      floatText(player.x, player.y - 84, '闪开', '#bfe8ff', 14);   // 空挥也给你个反馈：这一下真的躲掉了
    }
  } });
}

// 点到线段的距离：烧线 / 吸魂线的命中判定都靠它（判定跟画面对得上）
function segDist(px, py, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0;
  const L2 = dx * dx + dy * dy || 1;
  let tt = ((px - x0) * dx + (py - y0) * dy) / L2;
  tt = clamp(tt, 0, 1);
  return Math.hypot(px - (x0 + dx * tt), py - (y0 + dy * tt));
}

// 锁定烧线：先虚线锁定（warm），再整条烧成实光（fire），只结算一次
function spawnBeam(x0, y0, x1, y1, opts) {
  opts = opts || {};
  const warm = opts.warm || .34, fire = opts.fire || .24;
  beams.push({ x0, y0, x1, y1, t: 0, warm, fire, life: warm + fire + .12,
    dmg: opts.dmg || 14, w: opts.w || 16, c: opts.c || '255,140,90', hitDone: false });
}

// 抽魂线：每 .34s 抽一次血补给它自己，被打断（近身砍它 / 跑出 460 / 它死）就断
function spawnTether(e, opts) {
  opts = opts || {};
  tethers.push({ e, t: 0, dur: opts.dur || 2.6, dmg: opts.dmg || 4,
    step: .34, next: .34, c: opts.c || '255,80,140' });
}

// 危险柱：先在地面亮预警圈，人到点炸一柱（Boss 的火柱 / 冰柱都用它）
function spawnHazard(x, y, opts) {
  opts = opts || {};
  hazards.push({
    x, y, t: 0, life: opts.life || 1.15, w: opts.w || 44, dmg: opts.dmg || 18,
    c: opts.c || '255,150,80', kind: opts.kind || 'fire', tele: opts.tele || .45, hit: false,
    slow: !!opts.slow,                     // 粘网：只减速、不扣血（kind 只影响画法）
  });
}

// 近战：左键出招（滚轮换武器，三把各有节奏）
function meleeAttack() {
  if (player.atkCD > 0) return;
  const m = meleeOf(meleeIdx);
  const stage = Math.min(meleeStage, m.dmg.length - 1);
  const big = stage === m.dmg.length - 1;
  // 硬上限：任何一段（含终结段）单次近战伤害不超过 50；成长再高也压不住这条线
  const dmg = Math.max(1, Math.min(50, Math.round(m.dmg[stage] * .78 * perkK())));
  const push = m.push[stage];
  const ang = aimAngle();
  const cx = player.x, cy = player.y - 52;
  player.face = Math.cos(ang) >= 0 ? 1 : -1;
  combatArt.slash();
  player.atkCD = m.cd[stage] * CH().cd;
  meleeStage = (meleeStage + 1) % m.dmg.length; meleeT = .75;
  const rgb = m.color;
  const rch = m.reach * bsRangeK();                 // 原始 reach；Boss 技「铁誓」×2 照样把弧、判定、前冲一起放大
  arcFx(cx, cy, ang, rch * (big ? 1.15 : 1), m.arc, { c: rgb, w: big ? 30 : 18, life: big ? .26 : .18 });
  // 斩击更"重"：外层宽弧 + 里层白热芯 + 起手一道亮线
  arcFx(cx, cy, ang, rch * (big ? 1.02 : .92), m.arc * .92, { c: '255,255,255', w: big ? 11 : 6, life: big ? .2 : .13 });
  if (big) {
    arcFx(cx, cy, ang, rch * 1.3, m.arc * 1.08, { c: rgb, w: 7, life: .34 });
    chroma = Math.max(chroma, .9); slowT = Math.max(slowT, .07);
  }
  if (big) ringFx(cx + Math.cos(ang) * rch * .4, cy + Math.sin(ang) * rch * .4, rch, rgb, .3, 4);
  // 刀锋劈风：一道顺着斩向的细白线，砍空也看得见
  boltFx(cx + Math.cos(ang) * 16, cy + Math.sin(ang) * 16,
    cx + Math.cos(ang) * rch * 1.1, cy + Math.sin(ang) * rch * 1.1,
    '235,250,255', 5, big ? .2 : .13);

  // 扫弹幕：只劈「最基础的子弹」，一刀最多 3 发，优先劈离刀心最近的几发
  const DEFLECT_MAX = 3;
  // 基础弹：小、不穿透、不是墙/环盘/陨石/冲击波这类大招
  const basicShot = b => b.side === 'e' && b.t < b.life && b.r <= 20 && !(b.pierce > 0)
    && b.kind !== 'wall' && b.kind !== 'orb' && b.kind !== 'meteor' && b.kind !== 'shock';
  let deflect = 0, deflectedAll = 0;
  {
    const picked = [];
    for (const b of blades) {
      if (!basicShot(b)) continue;
      const bx = b.x - cx, by = b.y - cy;
      const bd = Math.hypot(bx, by);
      if (bd > rch * 1.25 + 12) continue;
      const inArc = m.arc > Math.PI * 1.9 ? true : Math.abs(angDiff(Math.atan2(by, bx), ang)) < m.arc * .62 + .3;
      if (!inArc) continue;
      picked.push({ b, d: bd });
    }
    deflectedAll = picked.length;
    picked.sort((a, c) => a.d - c.d);
    for (const { b } of picked.slice(0, DEFLECT_MAX)) {
      b.t = b.life;
      deflect++;
      ringFx(b.x, b.y, b.r * 1.5 + 8, '220,245,255', .18, 3);
      kick(b.x, b.y, 8, { c: '#d8f4ff', dir: ang + Math.PI, sp0: 90, sp1: 300, grav: 40 });
    }
  }
  if (deflect) { impact(1.1); floatText(cx + Math.cos(ang) * 30, cy - 30, deflectedAll > deflect ? '格弹 ' + deflect + '/' + deflectedAll : '格弹', '#cfeeff', 14); }

  // 长枪：收招前冲一小段，戳得更远
  if (m.lunge && big) {
    const nx = clamp(player.x + Math.cos(ang) * m.lunge, 40, ARENA.w - 40);
    echoes.push({ x: player.x, y: player.y, face: player.face, t: 0, life: .26 });
    player.x = nx;
    kick(cx + Math.cos(ang) * 40, cy + Math.sin(ang) * 40, 14,
      { c: 'rgb(' + rgb + ')', dir: ang, sp0: 120, sp1: 420, grav: 30, l0: .12, l1: .34 });
    boltFx(player.x, cy, player.x + Math.cos(ang) * 190, cy + Math.sin(ang) * 190, rgb, 6, .18);
  }
  // 长剑：第三斩顺着剑光飞出一道剑气（近战也够得着远处）
  if (m.wave && big) {
    shoot('wave', cx + Math.cos(ang) * 46, cy + Math.sin(ang) * 46, ang, 780,
      Math.round(dmg * m.wave), 3, 'p', { r: 30, life: .5, rawDmg: true });   // dmg 已经含近战成长，别再乘
    ringFx(cx + Math.cos(ang) * 46, cy + Math.sin(ang) * 46, 42, rgb, .2, 4);
  }
  // 巨剑：重砸出双向冲击波（身前身后都推一下）
  if (m.name === '巨剑' && big) {
    for (const s of [1, -1]) arcFx(cx, cy, ang + (s > 0 ? 0 : Math.PI), rch * 1.2, 1.1,
      { c: '255,230,190', w: 20, life: .3 });
    ringFx(cx, cy, rch * 1.35, '255,225,180', .34, 7);
    kick(cx, cy, 26, { c: '#ffd9a0', sp0: 200, sp1: 700, grav: 40, flat: true });
  }
  // 战锤：最后一锤砸地，地面冲击环 + 焦痕
  if (m.quake && big) {
    const gy = topNear(cx + Math.cos(ang) * 40, cy);
    ringFx(cx + Math.cos(ang) * 40, gy, 262, '255,180,120', .36, 10);
    ringFx(cx + Math.cos(ang) * 40, gy, 140, '255,240,210', .28, 6);
    scorches.push({ x: cx + Math.cos(ang) * 40, y: gy, t: 0, life: 2.4, r: 96 });
    kick(cx + Math.cos(ang) * 40, gy, 30, { c: '#ffc98a', sp0: 200, sp1: 680, grav: 280, flat: true });
    boltFx(cx + Math.cos(ang) * 40 - 90, gy, cx + Math.cos(ang) * 40 + 90, gy, '255,205,150', 7, .26);
    shake = Math.max(shake, 6.5); hitstop = Math.max(hitstop, .07);
  }
  kick(cx + Math.cos(ang) * rch * .45, cy + Math.sin(ang) * rch * .45, big ? 22 : 10,
    { c: 'rgb(' + rgb + ')', dir: ang, sp0: 140, sp1: big ? 720 : 400, grav: 70, l0: .14, l1: .42 });
  let hit = false, interrupted = 0;
  for (const e of enemies) {
    if (e.dead) continue;
    // 巨像只吃打头：判定点换成头部，命中半径换成头的大小（所以必须跳起来打）
    const hy = e.headOnly ? e.headY : (e.y - e.h * .5);
    const hR = e.headOnly ? (e.headR || 60) : 0;
    const dx = e.x - cx, dy = hy - cy;
    const d = Math.hypot(dx, dy);
    const diff = Math.abs(angDiff(Math.atan2(dy, dx), ang));
    const inArc = m.arc > Math.PI * 1.9 ? true : diff < m.arc * .55;
    if (d < rch * 1.1 + 14 + hR && inArc) {
      // 近战对 Boss（含 mini / giant）减伤 0.72：杂兵照旧，Boss 别被贴脸砍成纸
      const mdmg = e.boss ? Math.max(1, Math.round(dmg * 0.72)) : dmg;
      damageEnemy(e, mdmg, Math.cos(ang) * push, big, true);
      // 铁誓：砍中一只，双倍范围内其余的一起吃（半径按刀身长度取）
      bsOnHit(e, Math.round(mdmg * CH().dmg * bsDmgK()), Math.cos(ang) * push, rch, 'melee', null);
      hit = true;
      // 打断：普通怪正在蓄力的招被一刀打断（Boss 不吃这套）
      if (!e.boss && !e.dead && e.state === 'tele') {
        e.state = 'idle'; e.atkT = 0; e.cd = Math.max(e.cd, .5);
        e.stun = Math.max(e.stun, .12);
        interrupted++;
      }
    }
  }
  if (hit) {
    impact(m.shake + (big ? 2.6 : 1.3));
    player.atkCD *= .85;                                  // 砍中略收招更快（原来 .72，别让连砍变成无限攻速）
    // 斩击回充：近战命中直接喂远程冷却 + 攒大招
    let fed = 0;
    for (let i = 0; i < player.cd.length; i++) {
      if (player.cd[i] > 0) {
        player.cd[i] = Math.max(0, player.cd[i] - MELEE_CD_CUT);
        fed++;
      }
    }
    player.ult = Math.min(100, player.ult + MELEE_ULT * (big ? 2 : 1));
    if (big && fed) {                                    // 只在终结段飘字，别刷屏
      floatText(cx + Math.cos(ang) * 26, cy - 60, '斩 · 回充', '#9fe8ff', 15);
      ringFx(cx, cy, 58, '150,225,255', .22, 4);
    }
    if (interrupted) floatText(cx + Math.cos(ang) * 20, cy - 30, '打断', '#ffd9a0', 15);
  } else {
    shake = Math.max(shake, 1.4);
  }
  bsOnAttack('melee');           // 第 7 招：每次真的挥出一刀，摇一次 5%
}

// 技能 1：灵矢（远程普攻，按住连射）
function castBolt() {
  if (player.rCD > 0) return;
   player.rCD = .18 * CH().cd;
  let ang = aimAngle();
  const cx = player.x + Math.cos(ang) * 30, cy = player.y - 52 + Math.sin(ang) * 30;
  // 轻度吸附：准星附近 7° 内有敌人就微调过去（设置里可关）
  if (assistOn()) {
    let bestA = null, bestD = 1e9;
    for (const e of enemies) {
      if (e.dead) continue;
      const dx = e.x - cx, dy = (e.y - e.h * .5) - cy, d = Math.hypot(dx, dy);
      if (d > 420) continue;
      const diff = Math.abs(angDiff(Math.atan2(dy, dx), ang));
      if (diff < .12 && d < bestD) { bestD = d; bestA = Math.atan2(dy, dx); }
    }
    if (bestA !== null) ang = bestA + rand(-.012, .012);
  }
  ang += rand(-.03, .03);
  // 灵矢：射程砍到约 900px（打不到全图）、弹道不再自动拐弯追人、单发 12 穿透 1
  shoot('arrow', cx, cy, ang, 1120, 12, 1, 'p', { r: 20, life: .8, turn: 0 });
  muzzle(cx, cy, ang, '200,240,255', 1.5);
  ringFx(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18, 30, '215,245,255', .15, 2.2);
  // 三颗顺着弹道拉出去的速度星，连射时像一串流星
  for (let i = 0; i < 3; i++) {
    const d = 8 + i * 16;
    parts.push({ x: cx + Math.cos(ang) * d + rand(-3, 3), y: cy + Math.sin(ang) * d + rand(-3, 3),
      vx: Math.cos(ang) * rand(120, 260) + rand(-20, 20), vy: Math.sin(ang) * rand(120, 260) + rand(-20, 20),
      t: 0, life: rand(.16, .3), r: rand(1.4, 2.8), c: '#e8f8ff', grav: 0, drag: .86 });
  }
  bsOnCastBolt(cx, cy, ang);      // Boss 技「叛誓」：每放一发灵矢，额外补两发锁敌弹
  bsOnAttack('bolt');             // 第 7 招：每次真的射出一发灵矢，摇一次 5%
}

// 技能 2：裂空（三发弧形剑气，边飞边拉出长尾；0.12s 后再补三发更宽的）
function castRift() {
  if (player.cd[1] > 0) return;
  setCd(1); bsOnAttack('skill');          // 第 7 招：每次技能真的放出来，摇一次 5%
  const ang = aimAngle(), cx = player.x, cy = player.y - 52;
  player.invT = Math.max(player.invT, .2);
  for (let i = 0; i < 3; i++) {
    const a = ang + (i - 1) * .22 + rand(-.03, .03);
    const sp = 760 + (i === 1 ? 80 : 0);
    shoot('rift', cx + Math.cos(a) * 34 + rand(-8, 8), cy + Math.sin(a) * 34 + (i - 1) * 24, a, sp, 42, 3, 'p',
      { r: i === 1 ? 66 : 52, life: .9, turn: .04 });
  }
  // 施法时的爆开光 + 三圈错位冲击环
  castFlare(cx, cy, ang, '255,130,160', 2.4);
  ringFx(cx, cy, 150, '255,130,160', .34, 6);
  arcFx(cx, cy, ang, 160, 2.4, { c: '255,190,205', w: 26, life: .26 });
  arcFx(cx, cy, ang, 90, 3.4, { c: '255,255,255', w: 10, life: .18 });
  kick(cx + Math.cos(ang) * 34, cy + Math.sin(ang) * 34, 52,
    { c: '#ff8fa8', dir: ang, sp0: 300, sp1: 780, grav: 30, l1: .7 });
  // 余波：0.12s 后一圈更宽的半月扩散（打空气也好看，打到人有第二段判定）
  pendingFx.push({ t: .12, fn: () => {
    const a2 = ang;
    for (let i = 0; i < 3; i++) {
      const a = a2 + (i - 1) * .5;
      shoot('rift', cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, a, 520, 26, 2, 'p', { r: 58, life: .5, turn: .02 });
    }
    ringFx(cx, cy, 210, '255,170,195', .3, 5);
    arcFx(cx, cy, a2, 220, 3, { c: '255,200,215', w: 14, life: .18 });
  } });
  const gx = cx + Math.cos(ang) * 120;
  scorches.push({ x: clamp(gx, 60, ARENA.w - 60), y: topNear(gx, cy), t: 0, life: 1.6, r: 90 });
  impact(3);
}

// 技能 3：雷狱（准星落点天降落雷，再在敌人之间链式传导，留焦痕）
function castStorm() {
  if (player.cd[2] > 0) return;
  setCd(2);
  const w = aimWorld();
  const tx = clamp(w.x, 60, ARENA.w - 60);
  const ty = topNear(tx, w.y);
  scorches.push({ x: tx, y: ty, t: 0, life: 4.5, r: 130 });
  // 先兆：地面聚光 + 头顶压下来的雷云环
  ringFx(tx, ty, 280, '150,220,255', .35, 4);
  ringFx(tx, ty - 150, 200, '120,190,255', .3, 3);
  for (let i = 0; i < 12; i++) {
    const x = tx + rand(-170, 170);
    const delay = i * .028;
    pendingFx.push({ t: delay, fn: () => {
      boltFx(x, -20, x, ty, i % 3 === 0 ? '225,248,255' : '150,220,255', 11, .3);
      ringFx(x, ty, 56, '190,240,255', .3, 3);
      kick(x, ty, 12, { c: '#bfefff', sp0: 200, sp1: 560, grav: 300 });
      if (i % 4 === 0) arcFx(x, ty - 10, Math.PI / 2, 60, 1.9, { c: '215,245,255', w: 8, life: .16 });
    } });
  }
  // 三道主雷柱，把落点砸得更实
  for (let i = 0; i < 3; i++) {
    const dx = tx + (i - 1) * 46;
    pendingFx.push({ t: .06 + i * .04, fn: () => {
      boltFx(dx, -60, dx, ty, '240,252,255', 16, .38);
      ringFx(dx, ty, 120, '225,248,255', .34, 7);
      ringFx(dx, ty, 60, '255,255,255', .24, 4);
      kick(dx, ty, 22, { c: '#dff4ff', sp0: 260, sp1: 700, grav: 340 });
    } });
  }
  // 链式
  let prev = { x: tx, y: ty - 20 };
  const near = enemies.filter(e => !e.dead && Math.hypot(e.x - tx, e.y - ty) < 340).slice(0, 6);
  near.forEach((e, i) => {
    boltFx(prev.x, prev.y, e.x, e.y - e.h * .6, i % 2 ? '215,240,255' : '150,220,255', 10, .36);
    boltFx(e.x, e.y - e.h * .6, e.x + rand(-40, 40), e.y - e.h * .6 + rand(-40, 40), '255,255,255', 5, .2);
    prev = { x: e.x, y: e.y - e.h * .6 };
    damageEnemy(e, Math.round(36 * perkK()), 130, true); e.stun = .65;
  });
  // 收尾：整片地面再闪一层蓝白电纹
  pendingFx.push({ t: .3, fn: () => {
    ringFx(tx, ty, 330, '170,230,255', .3, 3);
    kick(tx, ty - 30, 20, { c: '#b8ecff', sp0: 240, sp1: 520, grav: 120, flat: true });
  } });
  flash = Math.max(flash, .34); impact(3.8);
}

// 技能 3：陨星（准星落点砸下一颗陨石：高额范围伤害 + 浇不灭的灼烧）
const METEOR_DMG = 210, METEOR_R = 190;
// 灼烧：沾上就一直烧到烧完为止 —— 冰、水、距离都灭不掉；再砸一颗会把层数叠上去（最多 3 层）
function applyBurn(e, stacks) {
  if (!e || e.dead) return;
  const add = stacks || 1;
  e.burnStack = Math.min(3, (e.burnStack || 0) + add);
  e.burnT = Math.max(e.burnT || 0, 5.2);
  e.burnTick = Math.min(e.burnTick === undefined ? .35 : e.burnTick, .35);
  ringFx(e.x, e.y - e.h * .5, 46, '255,140,60', .3, 3);
  floatText(e.x + rand(-10, 10), e.y - e.h - 14, e.burnStack > 1 ? '燃烧 x' + e.burnStack : '燃烧', '#ffb066', 16);
}
function castMeteor() {
  if (player.cd[2] > 0) return;
  setCd(2); bsOnAttack('skill');
  const w = aimWorld();
  const tx = clamp(w.x, 60, ARENA.w - 60);
  const ty = topNear(tx, w.y);
  const dur = .52;
  // 斜着擦进来的入射角：从左上方的天空斜着压下来，起点放近一点，才能看见它在天上划一段
  const sx = tx - 520, sy = -270;
  const ang = Math.atan2(ty - sy, tx - sx);
  // 施法：抬手向天，天顶先撕开一道橙光（落点范围交给"烧红的地面 + 火苗 + 烟"去表示，不画圈）
  castFlare(player.x, player.y - 96, -Math.PI / 2, '255,150,80', 2.4);
  // 天空裂口顺着入射方向拉一条，看得出是有角度的
  boltFx(sx + Math.cos(ang) * 60, sy + Math.sin(ang) * 60, tx, ty, '255,170,90', 18, .5);
  boltFx(sx + Math.cos(ang) * 60 - 26, sy + Math.sin(ang) * 60 - 20, tx - 10, ty - 6, '255,230,180', 8, .42);
  meteorMark = { x: tx, y: ty, r: METEOR_R, t: 0, dur };
  meteors.push({ x: sx, y: sy, sx, sy, tx, ty, ang, t: 0, dur, r: 42 });
  // 拖在天上的火线：沿着入射线一路往落点烧下来
  for (let i = 0; i < 16; i++) {
    pendingFx.push({ t: i * .026, fn: () => {
      const k = i / 16, x = sx + (tx - sx) * k, y = sy + (ty - sy) * k;
      kick(x, y, 4, { c: i % 2 ? '#ff8a3d' : '#ffd08a', sp0: 60, sp1: 260, grav: -30, l0: .25, l1: .7 });
      // 沿入射线的余辉：一团软光，不要小圆环（圆环在深色背景上会像一串粉色气泡）
      parts.push({ x, y, vx: 0, vy: -18, t: 0, life: .24, r: 14, c: '255,168,86', grav: -20, drag: .9, bloom: true });
    } });
  }
  // 落地：全屏白闪 + 三层火球 + 范围用烟/火/火花铺满 + 二段爆 + 范围内重击 + 点火
  pendingFx.push({ t: dur, fn: () => {
    flash = Math.max(flash, .55); shake = Math.max(shake, 18); chroma = Math.max(chroma, 2.6);
    impact(7);
    // 爆心：不是一颗光滑的大圆光，而是一簇大小不一的火团叠出来的翻滚火球
    for (let i = 0; i < 30; i++) {
      const a = rand(0, TAU), rr0 = Math.pow(Math.random(), .55) * 86;
      const px0 = Math.cos(a) * rr0, py0 = Math.sin(a) * rr0 * .8;
      parts.push({ x: tx + px0, y: ty - 34 + py0, vx: px0 * rand(.9, 1.7), vy: -rand(20, 150),
        t: 0, life: rand(.35, .95), r: rand(16, 44) * (1 - rr0 / 220),
        c: i < 5 ? '255,250,230' : (i % 4 === 0 ? '255,225,165' : i % 3 === 0 ? '255,160,70' : '255,120,45'),
        grav: -30, drag: .9, bloom: true });
    }
    // 白热小核：只留一颗很小的，负责"最亮的那点"
    parts.push({ x: tx, y: ty - 40, vx: 0, vy: -6, t: 0, life: .3, r: 42, c: '255,255,240', grav: 0, drag: .9, bloom: true });
    // 冲击线：从爆心往外抽的十几道流光，爆炸"蹬"出去的那一下
    for (let i = 0; i < 16; i++) {
      const a = rand(0, TAU), sp = rand(520, 1150);
      parts.push({ x: tx + Math.cos(a) * 14, y: ty - 34 + Math.sin(a) * 14,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .82, t: 0, life: rand(.15, .32),
        r: rand(2, 4.2), c: '255,240,205', grav: 0, drag: .82, streak: true, add: true });
    }
    // 原地还在烧的一团（慢慢往上收），爆炸中心不会一秒就空
    for (let i = 0; i < 20; i++) {
      const a = rand(0, TAU), sp = rand(20, 170);
      parts.push({ x: tx + Math.cos(a) * rand(0, 60), y: ty - rand(10, 90),
        vx: Math.cos(a) * sp, vy: -rand(40, 200),
        t: 0, life: rand(.55, 1.25), r: rand(18, 40),
        c: Math.random() < .5 ? '255,210,130' : '255,135,50', grav: -40, drag: .95, add: true, bloom: true });
    }
    // 沿圆周甩出去的火团：把"范围有多大"用一片火说清楚
    for (let i = 0; i < 28; i++) {
      const a = i / 28 * TAU + rand(-.1, .1), sp = rand(240, 660);
      const rr = rand(0, METEOR_R * .5);
      parts.push({ x: tx + Math.cos(a) * rr, y: ty + Math.sin(a) * rr * .5 - 30,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .5 - rand(30, 190),
        t: 0, life: rand(.5, 1.1), r: rand(15, 34),
        c: Math.random() < .3 ? '255,230,170' : Math.random() < .6 ? '255,145,55' : '255,85,22',
        grav: 40, drag: .9, add: true, bloom: true });
    }
    // 贴地铺开的一圈低烟：从爆点往四周"滚"出去的尘浪
    for (let i = 0; i < 30; i++) {
      const a = i / 30 * TAU + rand(-.1, .1), sp = rand(260, 720);
      parts.push({ x: tx + Math.cos(a) * METEOR_R * .35, y: ty + rand(-14, 8),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .18 - rand(10, 60),
        t: 0, life: rand(.8, 1.7), r: rand(20, 46),
        c: Math.random() < .5 ? '#3a2b22' : '#2a1f19', grav: -10, drag: .95, smoke: true });
    }
    // 中心翻滚上天的浓烟柱
    for (let i = 0; i < 22; i++) {
      parts.push({ x: tx + rand(-70, 70), y: ty - rand(0, 60), vx: rand(-70, 70), vy: -rand(80, 260),
        t: 0, life: rand(1.0, 2.1), r: rand(26, 54),
        c: Math.random() < .5 ? '#33261f' : '#241a15', grav: -18, drag: .96, smoke: true });
    }
    // 火星：高速四散（带拖尾），还有一批翻滚的黑碎屑
    kick(tx, ty, 92, { c: '#ff8f45', sp0: 300, sp1: 1250, grav: 300, l0: .35, l1: 1.5 });
    kick(tx, ty - 30, 40, { c: '#ffe3b0', sp0: 150, sp1: 840, grav: 180, l0: .25, l1: 1.0 });
    // 砸开：外壳裂成一堆带棱的三角石片，里面塞满发光的岩浆块，一起崩出去
    for (let i = 0; i < 38; i++) {
      const a = rand(-Math.PI, 0) + (i % 2 ? .35 : -.35), sp = rand(260, 1080);
      parts.push({ x: tx + rand(-26, 26), y: ty - rand(0, 52), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(60, 320),
        t: 0, life: rand(.55, 1.45), r: rand(2.4, 6.4),
        c: Math.random() < .5 ? '#1b100b' : '#3d2a1f',
        grav: 330, drag: .9, shard: true, rot: rand(0, TAU), spin: rand(-16, 16) });
    }
    // 熔块：还在发红的岩浆碎块，跟黑石片混着飞
    for (let i = 0; i < 18; i++) {
      const a = rand(-Math.PI * .95, -.05), sp = rand(200, 880);
      parts.push({ x: tx + rand(-24, 24), y: ty - rand(0, 46), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(40, 220),
        t: 0, life: rand(.4, .95), r: rand(2.2, 5.2), c: Math.random() < .5 ? '255,190,90' : '255,130,50',
        grav: 300, drag: .91, shard: true, add: true, rot: rand(0, TAU), spin: rand(-14, 14) });
    }
    for (let i = 0; i < 32; i++) {
      const a = rand(-Math.PI, 0), sp = rand(180, 820);
      const px0 = tx + rand(-40, 40), py0 = ty - rand(0, 60);
      parts.push({ x: px0, y: py0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(80, 340),
        t: 0, life: rand(.45, 1.1), r: rand(3, 9), c: Math.random() < .5 ? '255,170,80' : '255,120,45',
        grav: 240, drag: .92, add: true, bloom: true });
    }
    // 从裂缝里往外爆的一圈亮粒子（往里炸开那一下的"内容物"）
    for (let i = 0; i < 44; i++) {
      const a = rand(0, TAU), sp = rand(120, 700);
      parts.push({ x: tx + rand(-20, 20), y: ty - rand(20, 80),
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp * .8 - rand(20, 140),
        t: 0, life: rand(.35, .9), r: rand(1.6, 5), c: Math.random() < .5 ? '#ffe7bd' : '#ffa055',
        grav: 120, drag: .93, streak: true, add: true });
    }
    for (let i = 0; i < 24; i++) {
      const a = rand(0, TAU), sp = rand(240, 900);
      parts.push({ x: tx + rand(-40, 40), y: ty - rand(0, 40), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(120, 340),
        t: 0, life: rand(.7, 1.4), r: rand(3, 8.5), c: Math.random() < .5 ? '#20140f' : '#3a2a22',
        grav: 300, drag: .9, deb: true, rot: rand(0, TAU), spin: rand(-10, 10) });
    }
    flames.push({ x: tx, y: ty, r: METEOR_R * .92, t: 0, life: 6, tick: 0 });
    // 二段爆：一层更小的火星从地面掀起来，爆炸不是"一下就没了"
    pendingFx.push({ t: .17, fn: () => {
      shake = Math.max(shake, 8); chroma = Math.max(chroma, 1.4);
      kick(tx, ty, 34, { c: '#ffb066', sp0: 200, sp1: 760, grav: 260, l0: .3, l1: 1.1 });
      for (let i = 0; i < 10; i++) {
        const a = rand(0, TAU);
        parts.push({ x: tx + Math.cos(a) * METEOR_R * .55, y: ty + rand(-8, 4),
          vx: Math.cos(a) * rand(180, 460), vy: -rand(30, 120),
          t: 0, life: rand(.7, 1.3), r: rand(18, 34), c: '#31241d', grav: -12, drag: .96, smoke: true });
      }
      parts.push({ x: tx + rand(-30, 30), y: ty - 60, vx: 0, vy: 0, t: 0, life: .34, r: 74, c: '255,190,110', grav: 0, drag: .9, bloom: true });
    } });
    for (const e of enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - tx, e.y - ty) < METEOR_R) {
        // 巨像那种"只吃打头"的甲壳怪：天火砸在壳上也疼，但打折、且点不着（给"跳起来打头"留位置）
        if (e.headOnly) {
          damageEnemy(e, Math.round(METEOR_DMG * .55 * perkK()), (e.x - tx) * .8, true, true);
          if (!e.dead) floatText(e.x, e.headY - 26, '甲壳扛住', '#a9c8ff', 16);
        } else {
          damageEnemy(e, Math.round(METEOR_DMG * perkK()), (e.x - tx) * 1.5, true, true);
          if (!e.dead) applyBurn(e, 2);
        }
      }
    }
    meteorMark = null;
  } });
}

// 技能 4：万刃（魂刃自玩家两侧成扇形倾泻，飞行中微幅追瞄最近的敌人）
function castBlades() {
  if (player.cd[3] > 0) return;
  setCd(3); bsOnAttack('skill');
  const ang = aimAngle();
  for (let i = 0; i < 18; i++) {
    const a = ang + rand(-.7, .7);
    shoot('spirit', player.x + rand(-34, 34), player.y - rand(18, 112), a,
      rand(580, 860), 31, 2, 'p', { r: 27, life: 1.05, turn: .07 });
  }
  castFlare(player.x, player.y - 60, ang, '160,220,255', 2.2);
  // 环绕周身的三层旋转刃环（0.1s 间隔错开，飞出去也有轨迹感）
  for (let i = 0; i < 3; i++) {
    pendingFx.push({ t: i * .07, fn: () => {
      const a0 = ang + i * 2.1;
      arcFx(player.x, player.y - 56, a0, 150 - i * 26, 2.6, { c: '190,230,255', w: 16, life: .2 });
      ringFx(player.x, player.y - 56, 120 + i * 40, '150,215,255', .28, 4);
    } });
  }
  kick(player.x, player.y - 62, 60, { c: '#a8dcff', sp0: 60, sp1: 420, grav: 40, l1: 1.0 });
  ringFx(player.x, player.y - 56, 210, '140,200,255', .42, 10);
  impact(2.6);
}

// 技能 5：血月审判（全屏环 + 朝准星的血刃雨 + 短暂子弹时间）
function castBlood() {
  if (player.cd[4] > 0 || player.ult < 100) return;
  setCd(4); bsOnAttack('skill'); player.ult = 0; player.invT = 1.4;
  flash = Math.max(flash, .34); chroma = Math.max(chroma, 1.6); slowT = .5;
  shake = Math.max(shake, 10);
  ringFx(player.x, player.y - 60, 580, '255,60,90', 1.0, 24);
  ringFx(player.x, player.y - 60, 340, '255,180,200', .7, 14);
  ringFx(player.x, player.y - 60, 130, '255,240,240', .45, 8);
  // 头顶那轮血月：三层压下来的大环，给“审判”一个视线焦点
  for (let i = 0; i < 3; i++) {
    pendingFx.push({ t: i * .08, fn: () => {
      ringFx(player.x, player.y - 250, 420 - i * 90, '255,70,100', .5, 3);
      arcFx(player.x, player.y - 250, Math.PI / 2, 300 - i * 60, 3.2, { c: '255,120,150', w: 6, life: .34 });
    } });
  }
  const ang = aimAngle();
  // 血刃雨：从天上落到玩家瞄准的那片区域
  for (let i = 0; i < 38; i++) {
    const tx = player.x + Math.cos(ang) * rand(-80, 560) + rand(-100, 100);
    const ty = player.y + Math.sin(ang) * rand(40, 340) + rand(-80, 70);
    const sx = tx + rand(-50, 50), sy = ty - rand(220, 480);
    const a = Math.atan2(ty - sy, tx - sx) + rand(-.06, .06);
    shoot('blood', sx, sy, a, rand(620, 900), 48, 3, 'p', { r: 34, life: 1.3, turn: .03 });
  }
  for (const e of enemies) {
    if (e.dead) continue;
    if (Math.hypot(e.x - player.x, e.y - player.y) < 560) {
      damageEnemy(e, Math.round(100 * perkK()), (e.x - player.x) * 1.4, true); e.stun = .95;
    }
  }
  // 天降血雨（短促雨线，不横跨全屏）
  for (let i = 0; i < 40; i++) {
    const rx = player.x + rand(-440, 440), ry = player.y - rand(-30, 320);
    boltFx(rx, ry - rand(60, 160), rx + rand(-6, 6), ry, '255,70,105', 2.2, .3);
  }
  // 落地溅开的血花
  for (let i = 0; i < 6; i++) {
    const rx = player.x + rand(-380, 380);
    pendingFx.push({ t: rand(.1, .5), fn: () => {
      const gy = topNear(rx, player.y);
      ringFx(rx, gy, 70, '255,60,90', .34, 4);
      kick(rx, gy, 12, { c: '#ff5a78', sp0: 120, sp1: 460, grav: 260, flat: true });
    } });
  }
  impact(5.6);
}

// 技能 6：霜矛（一根贯穿冰矛，穿透一整排，沿途冻痕；两侧再甩两根细冰棱）
function castFrost() {
  if (player.cd[5] > 0) return;
  setCd(5); bsOnAttack('skill');
  const ang = aimAngle(), cx = player.x, cy = player.y - 52;
  shoot('frost', cx + Math.cos(ang) * 30, cy + Math.sin(ang) * 30, ang, 1020, 60, 4, 'p',
    { r: 36, life: 1.25, turn: 0 });
  for (let i = 0; i < 2; i++) {
    const a = ang + (i ? .16 : -.16);
    shoot('frost', cx + Math.cos(a) * 24, cy + Math.sin(a) * 24 + (i ? 8 : -8), a, 880, 30, 2, 'p',
      { r: 24, life: 1.0, turn: 0 });
  }
  castFlare(cx, cy, ang, '170,225,255', 2.4);
  arcFx(cx, cy, ang, 130, .9, { c: '190,235,255', w: 24, life: .24 });
  arcFx(cx, cy, ang, 190, .5, { c: '255,255,255', w: 6, life: .2 });
  ringFx(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26, 84, '170,225,255', .26, 5);
  // 碎冰棱：沿弹道甩出一串冰晶
  for (let i = 0; i < 10; i++) {
    const d = rand(30, 130), a2 = ang + rand(-.5, .5);
    parts.push({ x: cx + Math.cos(a2) * d, y: cy + Math.sin(a2) * d, vx: Math.cos(a2) * rand(140, 380),
      vy: Math.sin(a2) * rand(140, 380), t: 0, life: rand(.2, .45), r: rand(1.6, 3.4), c: i % 2 ? '#ffffff' : '#bfeaff',
      grav: 120, drag: .9 });
  }
  kick(cx + Math.cos(ang) * 30, cy + Math.sin(ang) * 30, 32,
    { c: '#bfeaff', dir: ang, sp0: 260, sp1: 760, grav: 20, l0: .12, l1: .55 });
  const gx = cx + Math.cos(ang) * 180;
  scorches.push({ x: clamp(gx, 60, ARENA.w - 60), y: topNear(gx, cy), t: 0, life: 2.8, r: 120 });
  impact(2.8);
}

// 技能 7：焰浪（七发火球扇形压过去，沿途铺火痕，落点留灼痕）
function castFlame() {
  if (player.cd[6] > 0) return;
  setCd(6); bsOnAttack('skill');
  const ang = aimAngle(), cx = player.x, cy = player.y - 52;
  for (let i = 0; i < 7; i++) {
    const a = ang + (i - 3) * .14 + rand(-.02, .02);
    shoot('flame', cx + Math.cos(a) * 26, cy + Math.sin(a) * 26 + (i - 3) * 5, a,
      660 + rand(-40, 70), 27, 2, 'p', { r: 31, life: 1.15, turn: .03 });
  }
  castFlare(cx, cy, ang, '255,175,110', 2.6);
  const w = aimWorld();
  const lx = clamp(w.x, 60, ARENA.w - 60), ly = topNear(w.x, w.y);
  scorches.push({ x: lx, y: ly, t: 0, life: 2.6, r: 130 });
  // 火舌推进：0.1/0.2/0.3s 沿弹道连续爆开三团
  for (let i = 1; i <= 3; i++) {
    pendingFx.push({ t: i * .1, fn: () => {
      const d = 70 + i * 78, px2 = cx + Math.cos(ang) * d, py2 = cy + Math.sin(ang) * d;
      ringFx(px2, py2, 60 + i * 16, '255,150,80', .26, 4);
      arcFx(px2, py2, ang, 40 + i * 12, 2.0, { c: '255,200,130', w: 9, life: .18 });
      kick(px2, py2, 10 + i * 4, { c: '#ffc07a', dir: ang, sp0: 140, sp1: 420, grav: 90, l0: .15, l1: .45 });
      const gy = topNear(px2, py2);
      if (Math.random() < .7) scorches.push({ x: px2, y: gy, t: 0, life: 1.4, r: 70 });
    } });
  }
  ringFx(cx + Math.cos(ang) * 30, cy + Math.sin(ang) * 30, 110, '255,175,110', .32, 6);
  kick(cx + Math.cos(ang) * 34, cy + Math.sin(ang) * 34, 44,
    { c: '#ffb066', dir: ang, sp0: 240, sp1: 700, grav: 40, l1: .7 });
  impact(2.9);
}

// 技能 8：影袭（八枚追踪暗弹，绕过去咬人；出手时脚下裂开一圈暗刺）
function castDark() {
  if (player.cd[7] > 0) return;
  setCd(7); bsOnAttack('skill');
  const ang = aimAngle(), cx = player.x, cy = player.y - 52;
  for (let i = 0; i < 8; i++) {
    const a = ang + rand(-.8, .8);
    shoot('dark', cx + rand(-28, 28), cy + rand(-64, 28), a, rand(520, 660), 23, 2, 'p',
      { r: 26, life: 1.6, turn: .18 });
  }
  castFlare(cx, cy, ang, '175,130,255', 2.2);
  ringFx(cx, cy, 170, '175,130,255', .32, 7);
  // 六根暗刺从脚下地面窜出来，纯视觉，但把“影”的感觉做实
  const gy = topNear(cx, cy);
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * TAU + rand(-.2, .2);
    pendingFx.push({ t: i * .02, fn: () => {
      boltFx(cx, gy, cx + Math.cos(a) * rand(50, 120), gy - rand(30, 90), '190,140,255', 5, .26);
      ringFx(cx + Math.cos(a) * 60, gy, 26, '175,130,255', .2, 2.6);
    } });
  }
  kick(cx, cy, 48, { c: '#b48cff', sp0: 100, sp1: 560, grav: -30, l0: .3, l1: .85 });
  impact(2.4);
}

// 技能 9：天罚（准星落点砸下五道光柱，范围重击 + 眩晕 + 二段余震）
function castJudge() {
  if (player.cd[8] > 0) return;
  setCd(8); bsOnAttack('skill');
  const w = aimWorld();
  const tx = clamp(w.x, 60, ARENA.w - 60);
  const ty = topNear(tx, w.y);
  scorches.push({ x: tx, y: ty, t: 0, life: 4, r: 170 });
  ringFx(tx, ty, 360, '255,225,150', .5, 9);
  ringFx(tx, ty, 190, '255,250,225', .34, 5);
  // 地面圣纹：两圈反向旋转的刻度弧
  arcFx(tx, ty, 0, 150, TAU, { c: '255,230,170', w: 3, life: .5 });
  arcFx(tx, ty, .4, 190, TAU, { c: '255,210,140', w: 2, life: .6 });
  for (let i = 0; i < 5; i++) {
    const dx = tx + (i - 2) * 30;
    pendingFx.push({ t: i * .04, fn: () => {
      boltFx(dx, ty - 440, dx, ty, i === 2 ? '255,250,235' : '255,220,150', 13, .36);
      ringFx(dx, ty, 100, '255,235,190', .28, 5);
      arcFx(dx, ty - 20, Math.PI / 2, 80 + i * 10, 2.0, { c: '255,245,215', w: 7, life: .18 });
      kick(dx, ty, 18, { c: '#ffe4a8', sp0: 240, sp1: 700, grav: 320 });
    } });
  }
  for (const e of enemies) {
    if (e.dead) continue;
    if (Math.hypot(e.x - tx, e.y - ty) < 175) {
      damageEnemy(e, Math.round(115 * perkK()), (e.x - tx) * 1.6, true); e.stun = 1.3;
    }
  }
  // 余震：0.22s 后地面再炸一圈，把倒地的人补一刀
  pendingFx.push({ t: .22, fn: () => {
    ringFx(tx, ty, 240, '255,230,170', .34, 8);
    ringFx(tx, ty, 110, '255,255,240', .26, 4);
    kick(tx, ty, 30, { c: '#ffe8b8', sp0: 260, sp1: 760, grav: 300, flat: true });
    scorches.push({ x: tx, y: ty, t: 0, life: 3, r: 150 });
    for (const e of enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - tx, e.y - ty) < 175) damageEnemy(e, Math.round(42 * perkK()), (e.x - tx) * 1.1, false);
    }
    shake = Math.max(shake, 5);
  } });
  flash = Math.max(flash, .36); impact(5);
}

const CASTERS = [castBolt, castRift, castMeteor, castBlades, castBlood, castFrost, castFlame, castDark, castJudge];
function selectSlot(i) { if (i >= 0 && i < SKILLS.length) player.slot = i; }
function nextSkill() { player.slot = (player.slot + 1) % SKILLS.length; }
function prevSkill() { player.slot = (player.slot + SKILLS.length - 1) % SKILLS.length; }
function castSelected() { combatArt.request(); }
function doDash(dir) {
  const p = player;
  if (p.dashCD > 0 || p.dashT > 0) return;
  if (dir) p.face = dir;
  if (!window.XZ_OFFICIAL) window.__dashN = (window.__dashN || 0) + 1;
  // 霜誓被动：闪现冷却 −30%
  p.dashCD = .44 * (CH().pkey === 'dash' ? .7 : 1);
  p.dashT = DASH_TIME; p.invT = DASH_TIME + .2; lastEchoX = p.x;
  // 闪现感：起始白闪 + 三道残影 + 加速环
  for (let i = 0; i < 3; i++) echoes.push({ x: p.x - p.face * i * 14, y: p.y, face: p.face, t: -i * .012, life: .3 });
  ringFx(p.x, p.y - 40, 74, '150,215,255', .28, 5);
  arcFx(p.x, p.y - 44, p.face > 0 ? 0 : Math.PI, 56, 1.3, { c: '190,235,255', w: 12, life: .16 });
  kick(p.x, p.y - 40, 18, { c: '#8ecbff', sp0: 90, sp1: 300, grav: 40, dir: p.face > 0 ? 0 : Math.PI });
  chroma = Math.max(chroma, .9);
}

function hurtPlayer(d, srcX) {
  if (cheat.god) { player.invT = Math.max(player.invT, .3); return; }   // 作弊：无敌
  if (player.invT > 0) return;
  // 举盾挡正面来的近战/接触伤害：<=20 点永久挡住，>20 点直接破盾 10 秒（背后来的照样挨打）
  if (srcX != null && player.shellUp && player.gLock <= 0 &&
      (srcX - player.x) * player.face >= -22) {
    shellHit(d, srcX, player.y - 46, 26);
    return;
  }
  d *= diffK().take;                            // 难度：易 -30%，难 +30%
  if (CH().pkey === 'dr') d *= .88;             // 赤誓被动：受到伤害 −12%
  player.hpOld = player.hp / player.maxhp; player.hpT = .5;
  player.hp -= d; player.hurtT = .45; player.invT = .7;
  hitBurst(player.x, player.y - 50, -Math.PI / 2, 2.4, '255,90,120');
  kick(player.x, player.y - 50, 30, { c: '#ff5570', sp0: 140, sp1: 520, grav: 200 });
  impact(3.9); chroma = Math.max(chroma, .7); shake = Math.max(shake, 6.5);
  if (player.hp <= 0) {
    player.hp = 0; run.phase = 'dead'; run.t = 0;
    player.invT = 0; player.corruptBoom = false; player.corruptT = 0;   // 死亡演出从这里起算
    // 阵亡：留一具跪倒的残影 + 血色魂柱 + 慢镜，随后屏幕才慢慢黑下去
    corpses.push({ x: player.x, y: player.y, w: 36, h: 74, c: '#2b3d63', tint: '255,90,120', t: 0, life: 2.4, sink: 8 });
    boltFx(player.x, player.y - 40 - 260, player.x, player.y - 30, '255,80,110', 12, .6);
    for (let i = 0; i < 28; i++) {
      const a = rand(0, TAU), sp = rand(30, 160);
      parts.push({ x: player.x + rand(-14, 14), y: player.y - rand(10, 66), vx: Math.cos(a) * sp,
        vy: -rand(50, 220), t: 0, life: rand(.6, 1.4), r: rand(1.4, 3.4),
        c: i % 3 ? '#ff6a86' : '#ffffff', grav: -60, drag: .94 });
    }
    ringFx(player.x, player.y - 46, 190, '255,235,240', .5, 8);
    ringFx(player.x, player.y - 46, 340, '255,60,90', .8, 18);
    kick(player.x, player.y - 40, 50, { c: '#ff3d5c', sp0: 180, sp1: 760, grav: 260, l0: .3, l1: 1.1 });
    slowT = Math.max(slowT, .9); impact(5); chroma = Math.max(chroma, 1.4);
  }
}

// 护盾判定：只挡「正面」且高度对得上的远程弹（背后来的、贴地的都挡不住）
function shellBlocks(b) {
  const p = player;
  if (!p.shellUp || p.gLock > 0) return false;
  if ((b.x - p.x) * p.face < -22) return false;   // 命中判定在 ±20 内触发，别因为差几像素漏挡
  return Math.abs(b.y - (p.y - 46)) < 84;
}
function shellTake(b) { shellHit(b.dmg, b.x, b.y, b.r); }
// 护盾结算：远程弹、近身砍、砸地、火柱都走这一条（x/y 是撞击点，用来出环和火星）
const SHIELD_MAX_DMG = 20;      // 单发伤害不超过这个数：随便挡
const SHIELD_BREAK_T = 10;      // 单发超过这个数：破盾，10 秒后才能再举
function shellHit(dmg, x, y, r) {
  const p = player, S = CH().skin;
  const d = dmg || 0;
  p.gDelay = 1.1; p.gHitT = .26;
  if (d > SHIELD_MAX_DMG) {
    // 重击：盾直接崩掉，10 秒内完全不能举
    p.guard = 0; p.shellUp = false; p.gLock = SHIELD_BREAK_T;
    p.shellBreakT = 1.1; p.lockT = .6; p.gDelay = 1.6;
    floatText(p.x, p.y - 96, T('盾 破 · 10s', 'SHIELD BREAK · 10s'), '#ff9db0', 18);
    ringFx(x, y, Math.max(36, (r || 0) * 2.4), '255,90,120', .3, 5);
    ringFx(p.x, p.y - 46, 140, '255,200,215', .45, 8);
    kick(p.x, p.y - 46, 30, { c: '#cfeaff', sp0: 130, sp1: 560, grav: 140 });
    impact(2.6); shake = Math.max(shake, 5); chroma = Math.max(chroma, .8);
    return;
  }
  // 小弹：永久挡下，不耗盾值
  p.guard = p.gmax;
  ringFx(x, y, Math.max(30, (r || 0) * 2.2), S.echo, .26, 4);
  kick(x, y, 12, { c: 'rgb(' + S.echo + ')', sp0: 70, sp1: 300, grav: 70 });
  floatText(p.x, p.y - 98, T('格 挡', 'BLOCKED'), '#e6f3ff', 15);
}

// ── 更新 ────────────────────────────────────────────────────────
let dustT = 0;
function update(dt) {
  // 摆位模式：世界冻住，只让拖拽动（Esc 收工；提前 return 了，所以 Esc 必须在这里判）
  if (btnEdit) {
    if (tapped('Escape')) { btnEdit = false; saveLayout(); pressed.clear(); }
    return;
  }
  // 右下角小点：点一下就开（iPad 没键盘也能进；没解锁就先要口令）
  if (mouse.clicked && Math.hypot(mouse.x - (VW - 20), mouse.y - (VH - 118)) < 26) {
    mouse.clicked = false; keys.clear(); pressed.clear();
    if (!ownerNow()) { cheat.open = true; cheat.typing = true; cheat.buf = ''; cheat.err = 0; cheat.tip = ''; }
    else cheat.open = !cheat.open;
  }
  // 测试台开着：游戏冻住，只处理面板自己的点击
  if (cheat.open) {
    keys.clear(); pressed.clear();
    if (mouse.clicked) {
      mouse.clicked = false;
      if (!cheat.typing) {
        let hit = -1;
        for (let i = 0; i < CHEAT_ROWS.length; i++) {
          const r = cheatRowRect(i);
          if (mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h) { hit = i; break; }
        }
        if (hit >= 0) cheatRun(hit);
        else if (mouse.y < CP.y || mouse.y > CP.y + CP.h || mouse.x < CP.x || mouse.x > CP.x + CP.w) cheat.open = false;
      }
    }
    mouse.down = false;
    return;
  }
  if (splash.active) { splash.t += dt; if (splash.t >= SPLASH_DUR) splash.active = false; return; }   // 启动动画期间冻住画面
  // 作弊：技能 / 冲刺 / 近战 / 远程冷却一直清零，大招常满
  if (cheat.infSkill) {
    if (player.cd) for (let i = 0; i < player.cd.length; i++) player.cd[i] = 0;
    player.dashCD = 0; player.atkCD = 0; player.rCD = 0;
    player.ult = 100;
  }
  if (selecting) {
    if (run.phase !== 'practice') {
      restart();
      run.phase = 'practice';
      player.x = 700; player.y = 400; player.ult = 100;
    }
    selT += dt;
    // 设置面板在选人界面也能开：齿轮点一下 / 按 Esc；打开时就吞掉所有输入（别一按 Enter 就进游戏）
    if (tapped('Escape') && !window.hubMageActive) {
      if (settingsOpen && orderEdit) orderEdit = null;          // 先关排序子面板
      else if (settingsOpen && levelPick) levelPick = false;
      else { settingsOpen = !settingsOpen; if (!settingsOpen) { levelPick = false; orderEdit = null; } }
      pressed.clear(); mouse.clicked = mouse.dash = mouse.next = mouse.down = false;
      return;
    }
    if (mouse.clicked && gearHit(mouse.x, mouse.y)) {
      settingsOpen = !settingsOpen;
      if (!settingsOpen) { levelPick = false; orderEdit = null; }
      mouse.clicked = false; pressed.clear();
      return;
    }
    if (settingsOpen) {
      if (mouse.clicked) { settingsClick(mouse.x, mouse.y); mouse.clicked = false; }
      mouse.next = mouse.dash = mouse.down = false;
      pressed.clear();
      return;
    }
    if (selectInput() !== 'practice') {
      pressed.clear();
      mouse.dash = mouse.next = mouse.clicked = mouse.down = mouse.fireR = mouse.right = mouse.aiming = false;
      return;
    }
  }
  // 引导卡开着：世界先冻住，只认卡上的两个按钮（Start / Skip tutorial）
  if (tut.card) {
    if (mouse.clicked) tutCardClick(mouse.x, mouse.y);
    mouse.clicked = mouse.down = mouse.fireR = mouse.right = mouse.aiming = false;
    mouse.dash = mouse.next = false;
    pressed.clear(); vpressed.clear();
    return;
  }
  const freeze = hitstop > 0;
  hitstop = Math.max(0, hitstop - dt);
  if (slowT > 0) { slowT = Math.max(0, slowT - dt); dt *= .32; }   // 大招子弹时间
  shake *= Math.pow(.0018, dt);
  zoom *= Math.pow(.0009, dt);
  flash = Math.max(0, flash - dt * (flash > .5 ? 3.2 : 6));
  chroma = Math.max(0, chroma - dt * 6);

  run.t += dt;
  bsTick(dt);                                      // Boss 技自己的计时器
  bsClock(dt);                                     // Boss 技：持续 10 秒 / 冷却 20 秒
  if (bsToastT > 0) bsToastT -= dt;
  if (tut.flash > 0) tut.flash -= dt * 2.4;   // 引导卡换步时的那下高亮
  // 死亡演出：骑士被黑气侵染 —— 0.9s 里眼睛烧成猩红、全身压成剪影，最后一记深紫爆散
  if (run.phase === 'dead') {
    player.corruptT = (player.corruptT || 0) + dt;
    if (!player.corruptBoom && run.t > .82) {
      player.corruptBoom = true;
      ringFx(player.x, player.y - 44, 220, '120,50,190', .5, 10);
      ringFx(player.x, player.y - 44, 98, '255,60,90', .34, 5);
      for (let i = 0; i < 30; i++) {
        const a = rand(0, TAU), sp = rand(40, 190);
        parts.push({ x: player.x + rand(-16, 16), y: player.y - rand(8, 70), vx: Math.cos(a) * sp,
          vy: -rand(30, 150), t: 0, life: rand(.5, 1.2), r: rand(1.2, 3.2),
          c: i % 4 ? '#3a1058' : '#8f2b6a', grav: -50, drag: .92 });
      }
      chroma = Math.max(chroma, .9); shake = Math.max(shake, 3.2);
    }
  }
  // ── 设置面板：打开时暂停世界
  if (!selecting && tapped('Escape')) { if (settingsOpen && resetConfirm) { resetConfirm = false; pressed.clear(); return; }
    if (settingsOpen && orderEdit) orderEdit = null;      // 先关排序子面板
    else settingsOpen = !settingsOpen;
    mouse.clicked = false; mouse.dash = false; mouse.next = false;
  }
  if (!selecting && mouse.clicked && gearHit(mouse.x, mouse.y)) { settingsOpen = !settingsOpen; mouse.clicked = false; }
  if (mouse.clicked && langHit(mouse.x, mouse.y)) { toggleLang(); mouse.clicked = false; }
  if (tapped('KeyL')) { toggleLang(); pressed.delete('KeyL'); }
  tutTick();                                     // 新手引导：检测这一步的动作（设置面板也要能算一步，所以放在下面 return 之前）
  // iPad 提示卡开着：先吃点击（Esc 也能关），别让下面的设置面板再抢一次
  if (IPAD_HINT.on) {
    if (tapped('Escape')) { ipadHintHide(); pressed.delete('Escape'); }
    else if (mouse.clicked) ipadHintClick(mouse.x, mouse.y);
    mouse.clicked = mouse.down = mouse.right = mouse.aiming = mouse.fireR = false;
    mouse.next = mouse.dash = false; pressed.clear();
    return;
  }
  if (settingsOpen) {
    if (mouse.clicked) { settingsClick(mouse.x, mouse.y); mouse.clicked = false; }
    mouse.next = false; mouse.dash = false; mouse.down = false;
    pressed.clear();
    return;
  }
  // 死亡/通关界面按 Enter 重开，按 C 回选人（必须在清空 pressed 之前判断）
  if ((run.phase === 'dead' || run.phase === 'win') && tapped('Enter')) {
    restart(); pressed.clear(); return;
  }
  if ((run.phase === 'dead' || run.phase === 'win') && tapped('KeyC')) {
    initSelect(); pressed.clear(); return;
  }
  if (run.phase === 'intro' && run.t > .9) { run.phase = 'wave'; startWave(); }
  // 牢门：开/关动画；开满之后由玩家自己走过去，走进门洞才进下一关（不自动跑）
  if (!selecting) gateTick(dt);
  if (run.phase === 'clear' && gateEntered()) enterNextLevel();

  if (!freeze && (selecting || run.phase === 'wave' || run.phase === 'intro' || run.phase === 'clear')) {
    const p = player;

    // —— 水平移动 / 闪避
    let prevX = p.x;
    if (p.dashT > 0 && p.rootT <= 0) {
      p.dashT -= dt; p.x += p.face * DASH_SPEED * dt;
      if (Math.abs(p.x - lastEchoX) > 16) { lastEchoX = p.x; echoes.push({ x: p.x, y: p.y, face: p.face, t: 0, life: .24 }); }
    } else {
      const ax = p.rootT > 0 ? 0 : (held('KeyA') || held('ArrowLeft') ? -1 : 0) + (held('KeyD') || held('ArrowRight') ? 1 : 0);
      if (ax) p.face = ax;
      p.vx = ax * MOVE_SPEED * (p.shellUp ? .46 : 1) * (p.slowT > 0 ? .48 : 1);
      p.x += p.vx * dt;
      if (ax) legAct = .5;
    }
    p.x = clamp(p.x, 40, ARENA.w - 40);
    if (selecting) p.x = clamp(p.x,500,866);
    else gateSolid(p, prevX);                 // 铁门 + 门上的石墙：实心，撞上去就停

    // —— 跳跃（Space / W / ↑ 都行，按住更高，松手截断）
    p.jumpT += dt;
    const jumpDown = held('Space') || held('KeyW') || held('ArrowUp');
    if (p.rootT <= 0 && (tapped('Space') || tapped('KeyW') || tapped('ArrowUp')) && (p.grounded || p.coyote > 0)) {
      p.vy = -JUMP_V; p.grounded = false; p.coyote = 0; p.jumpT = 0; p.cutDone = false;
      legAct = .5;
      kick(p.x, p.y, 14, { c: '#b9d8ff', sp0: 60, sp1: 260, grav: 120 });
    }
    if (!jumpDown && p.vy < 0 && p.jumpT > .06 && !p.cutDone) {
      p.vy *= .42; p.cutDone = true;       // 松手矮跳（只截一次）
    }
    // —— 快速下落（S / ↓）：空中按下去，落得更快，方便腿位抢落点
    if ((held('KeyS') || held('ArrowDown')) && p.vy > 0) {
      p.vy += GRAV * .95 * dt; if (p.vy > 1150) p.vy = 1150;
      legAct = .5;
    }

    // —— 重力 + 落地
    p.vy += GRAV * dt;
    if (p.vy > 900) p.vy = 900;
    const prevY = p.y;
    p.y += p.vy * dt;
    p.grounded = false;
    if (p.vy >= 0) {
      const top = selecting ? (p.y >= 400 ? 400 : null) : landOn(p.x, prevY, p.y);
      if (top !== null) { p.y = top; p.vy = 0; p.grounded = true; p.coyote = .12; }
    }
    p.coyote = Math.max(0, p.coyote - dt);
    if (p.y > FLOOR + 300) {          // 掉进深渊/熔岩：回到最近的安全平台顶
      const s = safeSpot(p.x);
      p.x = s.x; p.y = s.y; p.vy = 0; p.dashT = 0;
      // 先扣血再给无敌帧（顺序反了这次掉落会白扣）
      const keepInv = p.invT; p.invT = 0;
      hurtPlayer(16);
      p.invT = Math.max(keepInv, p.invT, .9);
      ringFx(p.x, p.y, 96, '255,120,140', .5, 5);
      floatText(p.x, p.y - 72, '坠 落', '#ff8a9c', 16);
    }

    // —— 双人分工：活跃衰减 + 共鸣判定（两人同时动手 → 冷却回得快）
    legAct = Math.max(0, legAct - dt); handAct = Math.max(0, handAct - dt);
    const wasCoop = coop;
    coop = (duoOn() && legAct > 0 && handAct > 0) ? 1 : 0;
    if (coop && !wasCoop) {
      ringFx(p.x, p.y - 34, 78, 'rgba(130,220,255,.85)', .5, 5);
      floatText(p.x, p.y - 96, '共鸣', '#9fe8ff', 17);
      kick(p.x, p.y - 34, 10, { c: '#8fd8ff', sp0: 40, sp1: 220, grav: -20 });
    }
    const cdK = coop ? 1.3 : 1;

    // —— 计时器
    p.atkCD -= dt * cdK; p.rCD -= dt * cdK; p.dashCD -= dt * cdK; p.invT -= dt; p.hurtT -= dt;
    p.slowT = Math.max(0, p.slowT - dt);
    p.rootT = Math.max(0, p.rootT - dt);   // 藤蔓缠脚：掉到 0 才重新能动
    for (let i = 0; i < p.cd.length; i++) if (p.cd[i] > 0) p.cd[i] -= dt * cdK;
    meleeT = Math.max(0, meleeT - dt); if (meleeT <= 0) meleeStage = 0;

    // —— 护盾「壳」：按住 F 举盾（正面挡弹），松手/破盾后按角色回能
    p.gLock = Math.max(0, p.gLock - dt);
    p.lockT = Math.max(0, p.lockT - dt);
    p.gHitT = Math.max(0, p.gHitT - dt);
    p.shellBreakT = Math.max(0, p.shellBreakT - dt);
    p.shellUp = held('KeyF') && p.gLock <= 0;
    if (p.shellUp) { legAct = Math.max(legAct, .2); handAct = Math.max(handAct, .2); p.guard = p.gmax; }
    else { p.guard = p.gLock > 0 ? 0 : p.gmax; p.gDelay = Math.max(0, p.gDelay - dt); }

    // —— 输入分发：左键砍 / 右键按住瞄准·松开发射 / 滚轮切换
    autoAimUpdate();   // iPad：自动瞄准目标（每帧刷一次，鼠标模式直接跳过）
    for (let i = 0; i < SKILLS.length; i++) if (tapped('Digit' + (i + 1))) { selectSlot(i); if (!p.shellUp) castSelected(); handAct = .5; }
    if (tapped('KeyQ') && !p.shellUp) { castSelected(); handAct = .5; }   // Q：射击（点按放一发，技能照冷却）
    else if (held('KeyQ') && settings.order[player.slot] === 0 && !p.shellUp) { castSelected(); handAct = .5; }  // 按住 Q：灵矢连射
    mouse.clicked = false;
    if ((mouse.down || vMelee) && !mouse.right && !p.shellUp && p.lockT <= 0) meleeAttack();      // 左键 / 触控近战键：近战（举盾时不砍）
    // iPad 战场手势：① 按住超过 220ms 就朝手指方向连射（灵矢），松开停火
    if (touchAim.has && fieldPts.size && !p.shellUp && p.lockT <= 0
        && performance.now() - touchAim.t0 > TOUCH_TAP_MS && p.rCD <= 0) {
      castBolt(); handAct = .5;
    }
    // iPad 战场手势：② 按住满 1 秒后再滑动 = 滑动式攻击（朝滑动方向挥一刀）
    // 主判定在 pointermove（立刻出手）；这里兜底：用真实时间切模式、冷却照常递减
    if (touchGesture.mode === 'press' && touchGesture.id !== null) {
      touchGesture.holdT = Math.max(touchGesture.holdT + dt, (performance.now() - (fieldPts.get(touchGesture.id) ? fieldPts.get(touchGesture.id).t0 : performance.now())) / 1000);
      if (touchGesture.holdT >= 1) { touchGesture.mode = 'swipe'; touchGesture.swipeCD = 0; touchGesture.x = touchAim.x - camera.x; touchGesture.y = touchAim.y - camera.y; }
    } else if (touchGesture.mode === 'swipe') {
      const fp = fieldPts.get(touchGesture.id);
      if (!fp) { touchGesture.mode = 'none'; }
      else {
        touchGesture.swipeCD -= dt;
        const dx = fp.x - touchGesture.x, dy = fp.y - touchGesture.y, d = Math.hypot(dx, dy);
        if (d >= 14) {
          touchGesture.x = fp.x; touchGesture.y = fp.y;
          if (touchGesture.swipeCD <= 0 && !p.shellUp && p.lockT <= 0) {
            touchGesture.swipeCD = .16;                       // 一次滑动最多挥一刀
            player.face = (fp.x + camera.x) >= player.x ? 1 : -1;   // fp 是屏幕坐标，比朝向要换回世界坐标
            meleeAttack();
            handAct = .5;
          }
        }
      }
    }
    if (mouse.fireR) { mouse.fireR = false; if (!p.shellUp) castSelected(); }
    combatArt.tick(dt);  // 松开右键：发远程
    // 闪避：Shift（左右都行）/ 中键，带 0.18s 输入缓冲，冷却刚结束也能吃上
    const moveDir = (held('KeyA') || held('ArrowLeft') ? -1 : 0) + (held('KeyD') || held('ArrowRight') ? 1 : 0);
    if (mouse.dash) { dashBuf = .18; mouse.dash = false; }
    if (tapped('ShiftLeft') || tapped('ShiftRight') || tapped('KeyK')) { dashBuf = .18; legAct = .5; }
    dashBuf = Math.max(0, dashBuf - dt);
    if (dashBuf > 0 && p.dashCD <= 0 && !p.shellUp) { doDash(moveDir || null); dashBuf = 0; legAct = .5; }
    if (mouse.right) mouse.aimT += dt; else mouse.aimT = 0;

    // 玩家魂火
    dustT += dt;
    if (dustT > .06) {
      dustT = 0;
      parts.push({ x: p.x + rand(-16, 16), y: p.y - rand(10, 70), vx: rand(-30, 30), vy: -rand(30, 90),
        life: rand(.4, .9), t: 0, r: rand(1, 2.6), c: '#6fd0ff', grav: -40, drag: .92 });
    }

    // —— 敌人
    for (const e of enemies) {
      if (e.dead) continue;
      e.t += dt; e.flash = Math.max(0, e.flash - dt); e.hitT = Math.max(0, e.hitT - dt);
      e.stun = Math.max(0, e.stun - dt);
      // 陨星灼烧：沾上就一直烧，谁也灭不掉；每 .5s 结算一次，层数越高越疼
      if (e.burnT > 0) {
        e.burnT -= dt;
        e.burnTick -= dt;
        if (e.burnTick <= 0) {
          e.burnTick = .5;
          const bd = 11 * Math.max(1, e.burnStack || 1);
          damageEnemy(e, bd, 0, false, true);
          if (e.dead) continue;
          ringFx(e.x + rand(-e.w * .5, e.w * .5), e.y - e.h * .5, 26, '255,140,60', .22, 2);
          if (e.burnT <= 0) { e.burnStack = 0; floatText(e.x, e.y - e.h - 12, '烧尽', '#9c9c9c', 14); }
        }
      }
      if (e.slamT > 0) e.slamT -= dt;                 // 巨像头砸的动画计时
      if (e.immuT > 0) e.immuT -= dt;                 // 「打头」免疫提示的节流
      if (e.guardFxT > 0) e.guardFxT -= dt;           // 守夜人格挡特效节流
      e.x += e.vx * dt; e.vx *= Math.pow(.0015, dt);
      // 击退也可能把人推出平台：地上怪硬夹回自己那块板，别飘在虚空里
      if (!e.fly) {
        const lo = Math.max(18, e.pid.x + 14), hi = Math.min(ARENA.w - 18, e.pid.x + e.pid.w - 14);
        e.x = clamp(e.x, lo, hi);
      }
      // 牢门对怪物同样实心：别让怪站在铁栅里面
      if (gate.open < .92) {
        if (gate.side === 'left' && e.x < 132) e.x = 132;
        if (gate.side === 'right' && e.x > ARENA.w - 132) e.x = ARENA.w - 132;
      }
      if (e.boss) bossPhaseUp(e);
      // Boss 技「冰锁」的减速：留一份基础速度，还原后再乘倍率（别的地方改 e.speed 不受影响）
      if (e.spdBase === undefined) e.spdBase = e.speed;
      e.speed = e.spdBase * bsSlowK(e);
      if (e.stun > 0) continue;
      if (e.blinkTarget) {
        e.blinkTarget.remaining -= dt;
        if (e.blinkTarget.remaining <= 0) {
          const destination = e.blinkTarget;
          e.blinkTarget = null;
          bossBlink(e, destination);
        }
        continue;
      }

      const dx = p.x - e.x, dy = p.y - e.y;
      const sameLevel = e.ghost ? true : (e.fly ? (e.sky ? true : Math.abs(dy) < 150) : Math.abs(dy) < 46);
      // 守夜人转身慢：绕到它背后能吃到满伤害（0.55s 才会转过来）
      e.faceLag = (e.faceLag || 0) + dt;
      if (!e.guardDir) e.face = dx > 0 ? 1 : -1;
      else if (e.faceLag > .55 || e.faceT === undefined) { e.face = dx > 0 ? 1 : -1; e.faceLag = 0; e.faceT = 1; }
      const dist = Math.abs(dx);
      const inPlat = x => x > e.pid.x + 14 && x < e.pid.x + e.pid.w - 14;

      // 骨翼：悬在玩家斜上方，围着转；放弹前会压下来一点（预警时更近）
      if (e.sky) {
        // 浮空魔：一直吊在玩家头顶 230~300 的高空，前后飘着换角度，偶尔压低扫射
        const dip = e.state === 'tele' ? 26 : Math.sin(e.t * 1.6) * 22;
        const targetY = clamp(p.y - 272 + dip, -10, FLOOR - 210);
        const wantX = clamp(p.x - e.face * 250, 60, ARENA.w - 60);
        e.x += clamp(wantX - e.x, -1, 1) * e.speed * dt;
        e.y += clamp(targetY - e.y, -1, 1) * Math.min(1, dt * 2.8) * 210;
        e.x = clamp(e.x, 26, ARENA.w - 26);
        e.y = clamp(e.y, -10, FLOOR - 210);
      } else if (e.ghost) {
        // 幽魂：无视地形，直接飘到你身边（影子都留不住）
        const wantX = clamp(p.x - e.face * 96, 26, ARENA.w - 26);
        const wantY = p.y - 66 + Math.sin(e.t * 2.4) * 10;
        e.x += clamp(wantX - e.x, -1, 1) * e.speed * dt;
        e.y += clamp(wantY - e.y, -1, 1) * Math.min(1, dt * 2.6) * 170;
        e.x = clamp(e.x, 20, ARENA.w - 20); e.y = clamp(e.y, -20, FLOOR - 12);
      } else if (e.fly && e.state !== 'dive') {
        const drop = e.state === 'tele' ? 46 : 0;
        const targetY = p.y - 126 - Math.sin(e.t * 2.2) * 12 + drop;
        const wantX = p.x - e.face * 156;
        e.x += clamp(wantX - e.x, -1, 1) * e.speed * dt;
        e.y += clamp(targetY - e.y, -1, 1) * Math.min(1, dt * 3.4) * 240;
        e.x = clamp(e.x, 24, ARENA.w - 24);
        e.y = clamp(e.y, -30, FLOOR - 6);
        // 起飞高度下限：平时比自己的台面高 78 以上（别贴地飞）；要放招时可以压到 60
        e.y = Math.min(e.y, e.homeY - (e.state === 'tele' ? 60 : 78));
      }

      if (e.state === 'idle') {
        e.cd -= dt / diffK().ecd;     // 难：cd 掉得快 = 出手更勤；易：掉得慢
        if (e.boss) {
          // Boss：躲远了会瞬移贴脸；贴身按阶段 + 权重挑招式
          if (e.blinkT === undefined) e.blinkT = rand(1.6, 2.6);
          e.blinkT -= dt;
          if (dist > 380) e.blinkT = Math.min(e.blinkT, .28);   // 站远处蒙射会被追
          if (e.blinkT <= 0 && dist > (e.giant ? 130 : 170)) {
            e.blinkTarget = blinkDestination(e);
            e.blinkTarget.remaining = .9;
            e.vx = 0;
          } else if (e.cd <= 0) {
            bossPickMove(e, dist);
          } else if (dist > e.reach * .65 && !e.giant) {
            const nx = e.x + e.face * e.speed * dt * .8;
            if (inPlat(nx)) e.x = nx;
          }
        } else {
          const shotRange = e.shot && sameLevel ? e.shot.range : 0;
          const sp = e.cd <= 0 && sameLevel ? pickSpecial(e, dist) : null;
          if (sp) {
            e.state = 'tele'; e.decis = sp; e.hitDone = false;
            e.atkT = sp === 'charge' ? .5 : sp === 'slam' ? .72 : sp === 'dive' ? .4
              : sp === 'barrage' ? .62 : sp === 'leap' ? .42
              : sp === 'grab' ? .50 : sp === 'slide' ? .42 : sp === 'spit' ? .56
              : sp === 'sweep' ? .78 : sp === 'blink' ? .44 : sp === 'bomb' ? .66
              : sp === 'phase' ? .40 : sp === 'triple' ? .62 : sp === 'ringshot' ? .48
              : sp === 'bash' ? .46 : sp === 'c_beam' ? .60 : sp === 'c_tether' ? .44
              : sp === 'c_quake' ? .44 : sp === 'c_hook' ? .40 : sp === 'c_web' ? .50 : .45;
            e.telc = sp === 'charge' ? '255,170,90' : sp === 'slam' ? '255,110,90'
              : sp === 'dive' ? '255,160,210' : sp === 'barrage' ? '200,150,255'
              : sp === 'leap' ? '255,175,70'
              : sp === 'grab' ? '255,80,120' : sp === 'slide' ? '255,135,85' : sp === 'spit' ? '255,150,190'
              : sp === 'sweep' ? '255,150,110' : sp === 'blink' ? '178,128,255'
              : sp === 'bomb' ? '255,196,120' : sp === 'phase' ? '150,200,255'
              : sp === 'triple' ? '255,170,95' : sp === 'ringshot' ? '200,150,255'
              : sp === 'bash' ? '195,225,255'
              : sp === 'c_beam' ? '255,145,95' : sp === 'c_tether' ? '255,80,140'
              : sp === 'c_quake' ? '255,165,90' : sp === 'c_hook' ? '255,208,130'
              : sp === 'c_web' ? '170,200,255' : '255,120,140';
          } else if (e.cd <= 0 && sameLevel && e.shot && dist > e.reach * 1.15 && dist < shotRange) {
            e.state = 'tele'; e.atkT = e.shot.tele; e.decis = 'shot';
            e.telc = '255,120,150';
          } else if (e.cd <= 0 && sameLevel && dist < e.reach) {
            e.state = 'tele'; e.atkT = e.tele; e.decis = 'melee';
            e.telc = '255,70,90';
          } else if (!e.fly) {
            // 远程怪太近会往后撤，保持在中距离放弹（炮台不动）
            const tooClose = e.shot && dist < Math.min(210, e.shot.range * .45);
            const dir = tooClose ? -e.face : e.face;
            if (tooClose || dist > e.reach - 8) {
              const nx = e.x + dir * e.speed * dt * (tooClose ? .65 : 1);
              if (inPlat(nx)) e.x = nx;                     // 不走出自己的平台
            }
          }
        }
      } else if (e.state === 'tele') {
        e.atkT -= dt;
        if (e.atkT <= 0) {
          e.state = 'strike'; e.atkT = .24;
          const ang = Math.atan2((p.y - 44) - (e.y - e.h * .6), p.x - e.x);
          const sd = e.shot;
          if (bossFsCast(e, ang, sd)) {
            // 全屏招已处理（落雨 / 光柱 / 爆环 / 冲击墙）
          //#MS-C-DECIS-BEGIN
          } else if (e.decis === 'c_spiral') {
            // 旋臂弹幕：8 发按 .07s 间隔依次出膛，出膛角随时间旋转，低速留缝可穿
            const sx = e.x, sy = e.y - e.h * .62;
            const sa = Math.atan2((p.y - 44) - (e.y - e.h * .6), p.x - e.x);
            for (let i = 0; i < 8; i++) {
              pendingFx.push({ t: i * .07, fn: () => {
                const a = sa + i * .34 + e.t * 1.1;
                shoot('orb', sx + Math.cos(a) * 20, sy + Math.sin(a) * 20, a, 168,
                  Math.max(3, Math.round(e.dmg * .8)), 0, 'e', { r: 14, life: 2.4 });
              } });
            }
            ringFx(sx, sy, 96, '190,150,255', .3, 5);
            muzzle(sx, sy, sa, '190,150,255', 1.8);
            kick(sx, sy, 18, { c: '#b98cff', dir: sa, sp0: 120, sp1: 420, grav: 40 });
            impact(1.6);
          } else if (e.decis === 'c_runes') {
            // 符文连爆：脚下 + 左右三枚符文，错 0.15s 依次炸，追着你三连
            const runeDmg = Math.max(3, Math.round(e.dmg * .8));
            for (let i = 0; i < 3; i++) {
              const rx = clamp(p.x + (i - 1) * 110, 56, ARENA.w - 56);
              const ry = topNear(rx, p.y + 30);
              pendingFx.push({ t: i * .15, fn: () => {
                spawnHazard(rx, ry, { c: '150,120,220', kind: 'fire', dmg: runeDmg, w: 46, tele: .45, life: 1.05 });
              } });
            }
            ringFx(e.x, e.y - e.h * .5, 120, '150,120,220', .32, 6);
            impact(1.8);
          } else if (e.decis === 'c_airburst') {
            // 空爆弹：按抛弹手抛物线手感抛一发，0.5s 后在高空炸成 4 发垂直落雨
            const dirA = p.x >= e.x ? 1 : -1;
            const aA = -Math.PI / 2 + dirA * .34;
            shoot('meteor', e.x + dirA * 14, e.y - e.h * .9, aA, 470, Math.round(e.dmg * .6), 0, 'e', { r: 18, life: 2.4, grav: 540 });
            const ab = blades[blades.length - 1];
            pendingFx.push({ t: .5, fn: () => {
              if (!ab || ab.t >= ab.life) return;
              const ax = ab.x, ay = ab.y;
              ab.t = ab.life;
              ringFx(ax, ay, 70, '255,190,120', .28, 5);
              for (let i = 0; i < 4; i++) {
                shoot('dart', ax + (i - 1.5) * 24, ay, Math.PI / 2, 250,
                  Math.max(3, Math.round(e.dmg * .7)), 0, 'e', { r: 13, life: 2.2, grav: 300 });
              }
            } });
            ringFx(e.x, e.y - e.h * .6, 54, '255,180,110', .3, 4);
            kick(e.x, e.y - e.h * .6, 18, { c: '#ffab5a', dir: aA, sp0: 120, sp1: 400, grav: 60 });
            impact(1.7);
          } else if (e.decis === 'c_prism') {
            // 棱镜折射：一发大弹半途分成 3 发，左右各偏折一道
            const pa = Math.atan2((p.y - 44) - (e.y - e.h * .6), p.x - e.x);
            shoot('orb', e.x, e.y - e.h * .62, pa, 260, Math.round(e.dmg * .8), 0, 'e', { r: 22, life: 2.6 });
            const pb = blades[blades.length - 1];
            pendingFx.push({ t: .55, fn: () => {
              if (!pb || pb.t >= pb.life) return;
              const px0 = pb.x, py0 = pb.y, pvx = pb.vx, pvy = pb.vy;
              pb.t = pb.life;
              ringFx(px0, py0, 64, '140,170,255', .26, 5);
              const pv = Math.atan2(pvy, pvx);
              for (let i = 0; i < 3; i++) {
                shoot('orb', px0, py0, pv + (i - 1) * .2, 240,
                  Math.max(3, Math.round(e.dmg * .6)), 0, 'e', { r: 15, life: 2.2 });
              }
            } });
            muzzle(e.x, e.y - e.h * .62, pa, '140,170,255', 2.2);
            ringFx(e.x, e.y - e.h * .5, 80, '140,170,255', .28, 5);
            impact(1.6);
          //#MS-C-DECIS-END
          //#MS-C-DECIS2-BEGIN
          } else if (e.decis === 'c_beam') {
            // 锁定烧线：从它身上拉一条穿过你当前位置的直线，虚线亮 0.34s 后整条烧成实光 —— 挪开这条线就安全
            const bb0 = e.y - e.h * .55;
            const bAng = Math.atan2((p.y - 44) - bb0, p.x - e.x);
            const bLen = 900;
            spawnBeam(e.x + Math.cos(bAng) * 18, bb0 + Math.sin(bAng) * 18,
              e.x + Math.cos(bAng) * bLen, bb0 + Math.sin(bAng) * bLen,
              { dmg: Math.round(e.dmg * .85), c: '255,145,95', w: (e.boss || e.mini) ? 24 : 16 });
            ringFx(e.x, bb0, 62, '255,150,100', .28, 4);
            muzzle(e.x, bb0, bAng, '255,150,100', 2);
            impact(1.8);
          } else if (e.decis === 'c_tether') {
            // 抽魂线：一根连着你不放的线，一截一截往它身上抽血，打它 / 跑远了才断
            spawnTether(e, { dmg: Math.max(2, Math.round(e.dmg * .30)), dur: (e.boss || e.mini) ? 3.2 : 2.6 });
            ringFx(e.x, e.y - e.h * .55, 74, '255,80,140', .3, 5);
            kick(e.x, e.y - e.h * .55, 14, { c: '#ff7fa8', sp0: 100, sp1: 340, grav: 30 });
            impact(1.5);
          } else if (e.decis === 'c_quake') {
            // 双向地裂：左右各推一道贴地冲击，站着必吃，跳起来就过
            for (const dq of [-1, 1]) {
              shoot('shock', e.x + dq * 34, e.y - 18, dq > 0 ? 0 : Math.PI, 470,
                Math.round(e.dmg * .8), 0, 'e', { r: 26, life: ARENA.w / 470 + .6 });
            }
            scorches.push({ x: e.x, y: e.y, t: 0, life: 1.5, r: 120 });
            ringFx(e.x, e.y - 8, 170, '255,160,90', .34, 8);
            kick(e.x, e.y - 6, 30, { c: '#ff9f5e', sp0: 200, sp1: 640, grav: -40, flat: true });
            shake = Math.max(shake, 7); impact(3);
          } else if (e.decis === 'c_hook') {
            // 钩爪：甩一条铁链直钩，钩中就朝它拖 150px —— 专治"站远了蒙射"
            const dh = p.x >= e.x ? 1 : -1;
            const hx = e.x + dh * 40, hy = e.y - e.h * .55;
            const hLen = 470, htx = hx + dh * hLen;
            for (let i = 1; i <= 12; i++) {
              const kx2 = hx + (htx - hx) * (i / 12);
              ringFx(kx2, hy + Math.sin(i * 1.2) * 3, 9, '255,205,135', .18, 2);
            }
            boltFx(hx, hy, htx, hy, '255,190,120', 10, .22);
            const inLine = Math.abs(p.y - e.y) < 96 && Math.abs(p.x - e.x) < hLen && Math.sign(p.x - e.x) === dh;
            if (inLine) {
              const pull = clamp(Math.abs(p.x - e.x) - 70, 0, 150);
              p.x = clamp(p.x - dh * pull, 40, ARENA.w - 40);
              hurtPlayer(Math.max(3, Math.round(e.dmg * .5)), e.x);
              floatText(p.x, p.y - 96, '钩', '#ffd08a', 17);
              kick(p.x, p.y - 40, 20, { c: '#ffcf8a', dir: dh > 0 ? Math.PI : 0, sp0: 140, sp1: 460, grav: 60 });
            }
            ringFx(htx, hy, 42, '255,205,135', .26, 4);
            impact(1.8);
          } else if (e.decis === 'c_web') {
            // 粘网：在两块地面上各铺一坨，踩上去移动打折（不扣血，但会把你粘在原地挨打）
            for (let i = 0; i < 2; i++) {
              const wx = clamp(p.x + (i ? 96 : -56), 60, ARENA.w - 60);
              spawnHazard(wx, topNear(wx, FLOOR + 20),
                { c: '170,200,255', kind: 'web', w: 64, tele: .30 + i * .12, life: 2.8, slow: true, dmg: 0 });
            }
            ringFx(e.x, e.y - e.h * .6, 74, '170,200,255', .3, 4);
            kick(e.x, e.y - e.h * .6, 16, { c: '#a8c8ff', dir: p.x >= e.x ? 0 : Math.PI, sp0: 120, sp1: 400, grav: 80 });
            impact(1.5);
          //#MS-C-DECIS2-END
          } else if (e.decis === 'slap') {
            // 巨像巴掌：一只大手贴着地面横扫全场，只能跳起来躲
            const dir = player.x >= e.x ? 1 : -1;
            const px0 = e.x + dir * 120, py0 = e.y - e.h * .42;
            e.slamT = .55;
            arcFx(px0, py0, dir > 0 ? 0 : Math.PI, 220, 1.5, { c: '200,230,255', w: 28, life: .24 });
            ringFx(px0, py0, 128, '185,215,255', .34, 9);
            shoot('hand', px0, FLOOR, dir > 0 ? 0 : Math.PI, 560, Math.round(e.dmg * .8), 0, 'e',
              { r: 46, life: (ARENA.w + 300) / 560 });
            shake = Math.max(shake, 8); impact(3);
          } else if (e.decis === 'slam') {
            // 巨像头砸：脑袋连着大嘴朝你砸下来，落点先亮预警圈，砸中扣血 + 大震屏
            const tx = clamp(player.x, 70, ARENA.w - 70);
            const ty = topNear(tx, FLOOR);
            e.slamT = 1.1; e.slamX = tx;
            for (let i = 0; i < 3; i++) pendingFx.push({ t: i * .05, fn: () => {
              ringFx(tx, ty, 70 + i * 34, '255,175,130', .3, 3 + i);
            } });
            spawnHazard(tx, ty, { c: '255,165,120', kind: 'ice', dmg: Math.round(e.dmg * .9), w: 74, tele: .32, life: 1.0 });
            pendingFx.push({ t: .32, fn: () => {
              ringFx(tx, ty, 268, '255,205,150', .5, 14);
              ringFx(tx, ty, 142, '255,255,255', .3, 5);
              boltFx(tx, ty - 380, tx, ty, '255,190,150', 12, .35);
              kick(tx, ty, 46, { c: 'rgb(255,180,130)', sp0: 260, sp1: 860, grav: 260, flat: true });
              shake = Math.max(shake, 12); impact(3.6);
              if (Math.abs(player.x - tx) < 120 && Math.abs(player.y - ty) < 90) hurtPlayer(Math.round(e.dmg * 1.1), tx);
            } });
            shake = Math.max(shake, 6);
          } else if (e.decis === 'ring' && sd) {
            // 环形弹幕：12 发均分一圈 + 2 发朝人补射
            for (let i = 0; i < 12; i++) {
              const a = i / 12 * TAU + rand(-.06, .06);
              shoot(sd.kind, e.x + Math.cos(a) * 30, e.y - e.h * .62 + Math.sin(a) * 30,
                a, sd.speed * .82, Math.round(sd.dmg * .72), 0, 'e', { r: 15, life: 2.8 });
            }
            for (let i = 0; i < 2; i++) {
              shoot(sd.kind, e.x, e.y - e.h * .7, ang + (i ? .18 : -.18), sd.speed * 1.05, sd.dmg, 0, 'e', { r: 18, life: 3 });
            }
            ringFx(e.x, e.y - e.h * .5, 210, '255,90,120', .42, 9);
            ringFx(e.x, e.y - e.h * .5, 110, '255,235,240', .3, 4);
            muzzle(e.x, e.y - e.h * .6, ang, '255,110,140', 2.4);
            kick(e.x, e.y - e.h * .5, 30, { c: '#ff6f8c', sp0: 180, sp1: 560, grav: 30 });
            impact(3.2);
          } else if (e.decis === 'pillar') {
            // 地面火柱/冰柱：玩家脚下 + 左右各一根，先亮预警圈
            const ice = sd && sd.kind === 'ice';
            for (const o of [-110, 0, 110]) {
              const hx = clamp(p.x + o, 60, ARENA.w - 60);
              spawnHazard(hx, topNear(hx, p.y + 40), { c: ice ? '150,220,255' : '255,150,80', kind: ice ? 'ice' : 'fire', dmg: 17, w: 40, tele: .38, life: 1.2 });
            }
            ringFx(e.x, e.y - e.h * .5, 150, ice ? '150,220,255' : '255,150,80', .34, 6);
            impact(2.2);
          } else if (e.decis === 'summon') {
            for (let i = 0; i < 2; i++) {
              const s = spawnPoint('imp');
              const m = spawnAt('imp', s.x, s.y, s.p, 1);
              m.cd = rand(.7, 1.4);
              ringFx(s.x, s.y, 60, '190,140,255', .4, 4);
            }
            ringFx(e.x, e.y - e.h * .5, 200, '190,140,255', .48, 7);
            kick(e.x, e.y - e.h * .4, 34, { c: '#c9a4ff', sp0: 160, sp1: 520, grav: 40 });
            impact(2.4);
          } else if (e.decis === 'charge') {
            // 狂徒冲锋：低身起跑，撞到人扣血
            e.state = 'charge'; e.atkT = .42; e.hitDone = false;
            ringFx(e.x, e.y - 12, 52, '255,160,80', .26, 3);
            kick(e.x, e.y, 16, { c: '#ff9a5c', sp0: 120, sp1: 380, grav: 40, dir: e.face > 0 ? 0 : Math.PI });
            impact(1.6);
          } else if (e.decis === 'slam') {
            // 屠夫砸地：脚下焦痕 + 五道地火
            for (const o of [-96, -48, 0, 48, 96]) {
              const hx = clamp(e.x + o, 44, ARENA.w - 44);
              spawnHazard(hx, topNear(hx, e.y + 30), { c: '255,145,80', kind: 'fire', dmg: 16, w: 34, tele: .3, life: 1.1 });
            }
            ringFx(e.x, e.y, 140, '255,120,90', .4, 8);
            ringFx(e.x, e.y, 66, '255,240,225', .22, 3);
            scorches.push({ x: e.x, y: e.y, t: 0, life: 1.4, r: 82 });
            kick(e.x, e.y, 26, { c: '#ff8f6a', sp0: 200, sp1: 620, grav: -30, flat: true });
            impact(3.0);
          } else if (e.decis === 'dive') {
            // 飞行怪俯冲：落点先在地上亮一个准星（锁的是你现在的站位），飞过去才结算 —— 飞的过程中走开就完全躲掉
            e.state = 'dive'; e.atkT = .62; e.hitDone = false;
            e.diveTx = p.x; e.diveTy = p.y - 20;
            ringFx(e.x, e.y - e.h * .4, 56, '255,150,210', .24, 3);
            spawnHazard(e.diveTx, topNear(e.diveTx, FLOOR), { c: '255,160,215', kind: 'mark', dmg: 0, w: 52, tele: .36, life: 1.05 });
          } else if (e.decis === 'barrage' && sd) {
            // 祭徒/咒像弹幕：五发扇形 + 两发直瞄
            for (let i = 0; i < 5; i++) {
              const a = ang + (i - 2) * .21 + rand(-.03, .03);
              shoot(sd.kind, e.x + Math.cos(a) * 24, e.y - e.h * .6 + Math.sin(a) * 24,
                a, sd.speed * .9, Math.round(sd.dmg * .82), 0, 'e', { r: 15, life: 2.6 });
            }
            for (let i = 0; i < 2; i++) {
              shoot(sd.kind, e.x, e.y - e.h * .7, ang + (i ? .1 : -.1), sd.speed * 1.08, sd.dmg, 0, 'e', { r: 17, life: 2.4 });
            }
            muzzle(e.x, e.y - e.h * .6, ang, '200,150,255', 2.2);
            kick(e.x, e.y - e.h * .6, 20, { c: '#b98cff', dir: ang, sp0: 150, sp1: 460, grav: 40 });
            impact(1.9);
          } else if (e.decis === 'spit') {
            // 腐躯骨刺：三发短程低伤（每发 4 点），纯粹逼你挪一下脚
            for (let i = 0; i < 3; i++) {
              const a = ang + (i - 1) * .18 + rand(-.04, .04);
              shoot('bone', e.x + Math.cos(a) * 22, e.y - e.h * .62 + Math.sin(a) * 22,
                a, 296, Math.max(3, Math.round(e.dmg * .4)), 0, 'e', { r: 11, life: 1.9 });
            }
            muzzle(e.x, e.y - e.h * .62, ang, '255,150,190', 1.4);
            kick(e.x, e.y - e.h * .6, 12, { c: '#ff96be', dir: ang, sp0: 90, sp1: 280, grav: 40 });
            impact(1.1);
          } else if (e.decis === 'slide') {
            // 腐躯滑铲：矮身贴地窜一段，撞上只削 5 点，跳一下就能过去
            e.state = 'slide'; e.atkT = .34; e.hitDone = false;
            ringFx(e.x, e.y - 6, 40, '255,140,90', .2, 3);
            kick(e.x, e.y - 4, 12, { c: '#ff9a64', dir: e.face > 0 ? 0 : Math.PI, sp0: 110, sp1: 320, grav: 80, flat: true });
            impact(1.3);
          } else if (e.decis === 'grab') {
            // 腐躯抓拽：伸出骨爪抓人，抠 6 点血并把你往它那边拖半步（爪亮出来后 .09s 内挪出范围就是躲掉）
            const gx = e.x + e.face * 66;
            arcFx(gx, e.y - e.h * .5, e.face > 0 ? 0 : Math.PI, 78, 1.95, { c: '255,80,120', w: 9, life: .26 });
            ringFx(gx, e.y - e.h * .5, 58, '255,90,130', .26, 4);
            pendingFx.push({ t: .09, fn: () => {
              if (e.dead || (run.phase !== 'wave' && run.phase !== 'intro')) return;
              if (!(Math.abs(player.x - gx) < 86 && Math.abs(player.y - e.y) < 80)) return;
              const want = player.x - e.face * 34;
              const land = topNear(clamp(want, 30, ARENA.w - 30), player.y - 6);
              if (Math.abs(land.y - player.y) < 40) { player.x = land.x; player.y = land.y; player.grounded = true; }
              hurtPlayer(Math.max(3, Math.round(e.dmg * .5)), e.x);
              floatText(player.x, player.y - 94, '抓', '#ff86a8', 15);
            } });
            kick(gx, e.y - e.h * .5, 16, { c: '#ff6f95', dir: e.face > 0 ? 0 : Math.PI, sp0: 80, sp1: 260, grav: 60 });
            impact(1.4);
          } else if (e.decis === 'sweep') {
            // 咒像横扫光带：贴着胸口高度的一道长光贴地扫过来，只能跳过去
            const dir = p.x >= e.x ? 1 : -1;
            const by = e.y - e.h * .55;
            const x0 = e.x + dir * 26;
            shoot('shock', x0, by, dir > 0 ? 0 : Math.PI, 540, Math.round(e.dmg * .85), 0, 'e',
              { r: 30, life: (ARENA.w + 280) / 540 });
            arcFx(x0, by, dir > 0 ? 0 : Math.PI, 130, 1.5, { c: '255,150,110', w: 16, life: .18 });
            ringFx(x0, by, 72, '255,160,120', .28, 5);
            muzzle(x0, by, dir > 0 ? 0 : Math.PI, '255,150,110', 2.6);
            impact(1.9);
          } else if (e.decis === 'blink') {
            // 祭徒闪身：挪到你另一侧，落地立刻补一发（比原地站着放弹难缠得多）
            const oldX = e.x;
            const side = Math.random() < .5 ? -1 : 1;
            const lo = e.pid.x + 16, hi = e.pid.x + e.pid.w - 16;
            let want = clamp(p.x + side * 140, lo, hi);
            if (Math.abs(want - p.x) < 90) want = clamp(p.x - side * 150, lo, hi);
            ringFx(oldX, e.y - e.h * .5, 64, '170,120,255', .3, 5);
            e.x = want;
            ringFx(e.x, e.y - e.h * .5, 80, '190,140,255', .34, 6);
            kick(e.x, e.y - e.h * .4, 22, { c: '#c9a4ff', sp0: 120, sp1: 420, grav: 40 });
            const sd2 = e.shot;
            const a4 = Math.atan2((p.y - 44) - (e.y - e.h * .62), p.x - e.x);
            shoot(sd2.kind, e.x + Math.cos(a4) * 22, e.y - e.h * .62 + Math.sin(a4) * 22, a4,
              sd2.speed, Math.round(sd2.dmg * .8), 0, 'e', { r: 15, life: 2.4 });
            muzzle(e.x, e.y - e.h * .62, a4, '190,140,255', 1.8);
            impact(1.5);
          } else if (e.decis === 'bomb') {
            // 浮空魔投弹：从高空砸一颗重弹，落点先亮预警圈
            const tx3 = clamp(p.x, 60, ARENA.w - 60);
            spawnHazard(tx3, topNear(tx3, FLOOR), { c: '255,190,110', kind: 'fire', dmg: Math.round(e.dmg * .9), w: 52, tele: .62, life: .9 });
            shoot('meteor', e.x, e.y - 7, Math.PI / 2, 210, Math.round(e.dmg * .6), 0, 'e', { r: 18, life: 2.2 });
            ringFx(e.x, e.y, 62, '255,200,130', .28, 4);
            kick(e.x, e.y, 16, { c: '#ffc07a', dir: Math.PI / 2, sp0: 100, sp1: 340, grav: 60 });
            impact(1.6);
          } else if (e.decis === 'phase') {
            // 幽魂虚化：一闪身绕到你背后，再从背后来一发暗弹
            const ox = e.x, oy = e.y;
            e.x = clamp(p.x - (p.x >= e.x ? 110 : -110), 30, ARENA.w - 30);
            e.y = p.y - 72;
            ringFx(ox, oy - 20, 58, '150,200,255', .32, 4);
            ringFx(e.x, e.y - 20, 76, '168,226,255', .36, 5);
            kick(e.x, e.y - 20, 18, { c: '#a8e2ff', sp0: 100, sp1: 380, grav: 30 });
            const sd3 = e.shot;
            const a5 = Math.atan2((p.y - 44) - (e.y - e.h * .6), p.x - e.x);
            shoot(sd3.kind, e.x + Math.cos(a5) * 20, e.y - e.h * .6 + Math.sin(a5) * 20, a5,
              sd3.speed, Math.round(sd3.dmg * .85), 0, 'e', { r: 16, life: 2.5 });
            impact(1.4);
          } else if (e.decis === 'triple') {
            // 抛弹手三连抛：三个落点前后错开，逼你连着挪两次位
            const sd4 = e.shot;
            for (let i = 0; i < 3; i++) {
              const tx4 = clamp(p.x + (i - 1) * 92, 50, ARENA.w - 50);
              const d4 = tx4 >= e.x ? 1 : -1;
              const a6 = -Math.PI / 2 + d4 * .34;
              const sp4 = sd4.speed * (.9 + i * .05);
              pendingFx.push({ t: i * .13, fn: () => {
                shoot('meteor', e.x + d4 * 14, e.y - e.h * .9, a6, sp4, Math.round(sd4.dmg * .7), 0, 'e', { r: 17, life: 2.4, grav: 540 });
                muzzle(e.x + d4 * 14, e.y - e.h * .9, a6, '255,170,90', 2);
              } });
            }
            ringFx(e.x, e.y - e.h * .6, 54, '255,180,110', .3, 4);
            kick(e.x, e.y - e.h * .6, 18, { c: '#ffab5a', dir: -Math.PI / 2, sp0: 120, sp1: 400, grav: 60 });
            impact(1.7);
          } else if (e.decis === 'ringshot') {
            // 骨翼放射：原地朝四周射一圈骨刺，贴脸才会被扎到
            const sd5 = e.shot;
            for (let i = 0; i < 6; i++) {
              const a7 = i / 6 * TAU + rand(-.1, .1);
              shoot(sd5.kind, e.x + Math.cos(a7) * 18, e.y - e.h * .5 + Math.sin(a7) * 18, a7,
                sd5.speed * .8, Math.round(sd5.dmg * .55), 0, 'e', { r: 12, life: 1.8 });
            }
            ringFx(e.x, e.y - e.h * .5, 96, '200,150,255', .34, 6);
            kick(e.x, e.y - e.h * .5, 26, { c: '#c78bff', sp0: 140, sp1: 480, grav: 30 });
            impact(1.9);
          } else if (e.decis === 'bash') {
            // 守夜人举盾撞人：低头抬盾往前顶，撞到就被顶着走（伤害不高，但会把你挤进弹道）
            e.state = 'charge'; e.atkT = .34; e.hitDone = false;
            arcFx(e.x + e.face * 28, e.y - e.h * .5, e.face > 0 ? 0 : Math.PI, 62, 1.4, { c: '195,225,255', w: 10, life: .22 });
            ringFx(e.x + e.face * 28, e.y - e.h * .5, 62, '195,225,255', .26, 4);
            kick(e.x + e.face * 20, e.y - 6, 14, { c: '#bcd8ff', dir: e.face > 0 ? 0 : Math.PI, sp0: 110, sp1: 340, grav: 60 });
            impact(1.5);
          } else if (e.decis === 'lunge') {
            // 腐躯突刺：短距前冲 + 挥击
            const nx = e.x + e.face * 92;
            if (inPlat(nx)) e.x = nx;
            arcFx(e.x, e.y - e.h * .55, ang, e.reach * .85, 1.6, { c: '255,95,115', w: 11, life: .2 });
            if (Math.abs(p.x - e.x) < e.reach + 34 && sameLevel) swingHit(e, 34, .9);
            kick(e.x, e.y - 8, 10, { c: '#ff6f8c', dir: e.face > 0 ? 0 : Math.PI, sp0: 90, sp1: 300, grav: 60 });
            impact(1.5);
          } else if (e.decis === 'leap') {
            // 裂肢扑咬：先压身，再整只朝你跳过去（空中能被打下来）
            e.state = 'leap'; e.atkT = .55; e.hitDone = false;
            e.vx = clamp(p.x - e.x, -300, 300) * 2.1;
            e.vy = -420;
            ringFx(e.x, e.y - 4, 44, '255,170,80', .26, 4);
            kick(e.x, e.y - 6, 12, { c: '#ffb15a', dir: e.face > 0 ? 0 : Math.PI, sp0: 90, sp1: 300, grav: 120 });
            impact(1.5);
          } else if (e.decis === 'shot' && sd && e.lob) {
            // 抛弹手：往斜上方抛一发，靠重力砸到你头顶（躲开落点才安全）
            const dir = p.x >= e.x ? 1 : -1;
            const a2 = -Math.PI / 2 + dir * .34;
            shoot(sd.kind, e.x + dir * 14, e.y - e.h * .9, a2, sd.speed, sd.dmg, 0, 'e',
              { r: 18, life: 2.4, grav: 540 });
            muzzle(e.x + dir * 14, e.y - e.h * .9, a2, '255,170,90', 2.4);
            ringFx(e.x + dir * 14, e.y - e.h * .9, 40, '255,190,110', .22, 4);
            kick(e.x + dir * 14, e.y - e.h * .9, 18, { c: '#ffab5a', dir: a2, sp0: 160, sp1: 520, grav: 60 });
            shake = Math.max(shake, 2.2); impact(1.6);
          } else if (e.decis === 'shot' && sd) {
            for (let i = 0; i < sd.n; i++) {
              const a = ang + (sd.n > 1 ? (i - (sd.n - 1) / 2) * sd.spread : 0) + rand(-.04, .04);
              const bx = e.x + Math.cos(a) * 26, by = e.y - e.h * .6 + Math.sin(a) * 26;
              shoot(sd.kind, bx, by, a, sd.speed, sd.dmg, 0, 'e', { r: sd.kind === 'shock' ? 26 : 16, life: 2.4 });
            }
            muzzle(e.x, e.y - e.h * .6, ang, '255,120,150', 1.6);
            kick(e.x, e.y - e.h * .6, 14, { c: '#ff6f8c', dir: ang, sp0: 120, sp1: 380, grav: 40 });
          } else {
            arcFx(e.x, e.y - e.h * .55, ang, e.reach * .9, 1.7, { c: '255,70,90', w: 12, life: .22 });
            if (e.giant) {
              // 巨像的近身招：抬脚跺地，脚下一圈冲击把贴脸的骑士掀开
              ringFx(e.x, FLOOR - 8, 196, '255,180,140', .34, 9);
              kick(e.x, FLOOR - 6, 24, { c: '#ffb27c', dir: 0, sp0: 90, sp1: 340, grav: 40 });
              shake = Math.max(shake, 9);
            }
            if (dist < e.reach + 18 && sameLevel) swingHit(e, 18);
            impact(e.giant ? 2.4 : 1.3);
          }
        }
      } else if (e.state === 'charge') {
        e.atkT -= dt;
        const cx = e.x + e.face * 520 * dt;
        if (inPlat(cx)) e.x = cx; else e.atkT = 0;
        if (Math.random() < .5) parts.push({ x: e.x - e.face * 10, y: e.y - rand(2, 14), vx: -e.face * rand(30, 90), vy: -rand(10, 60), life: rand(.18, .45), t: 0, r: rand(1, 3), c: '#c98a5a', grav: 140, drag: .9 });
        if (!e.hitDone && dist < 46 && sameLevel) {
          e.hitDone = true;
          hurtPlayer(Math.round(e.dmg * 1.05), e.x);
          impact(2.6); hitBurst(p.x, p.y - 40, e.face > 0 ? 0 : Math.PI, 2.2, '255,150,110');
          e.atkT = 0;
        }
        if (e.atkT <= 0) { e.state = 'strike'; e.atkT = .2; e.cd = rand(.35, .8); }
      } else if (e.state === 'slide') {
        // 腐躯滑铲：只在自己那块板上矮身窜，不飞、不下坠
        e.atkT -= dt;
        const sx = e.x + e.face * 360 * dt;
        if (inPlat(sx)) e.x = sx; else e.atkT = 0;
        e.y = e.homeY;
        if (Math.random() < .6) parts.push({ x: e.x - e.face * 8, y: e.y - rand(2, 12), vx: -e.face * rand(40, 120), vy: -rand(6, 40), life: rand(.16, .4), t: 0, r: rand(1, 2.6), c: '#a1424f', grav: 120, drag: .9 });
        if (!e.hitDone && Math.abs(p.x - e.x) < 40 && Math.abs(p.y - e.y) < 34) {
          e.hitDone = true;
          hurtPlayer(Math.max(3, Math.round(e.dmg * .45)), e.x);
          impact(1.5); hitBurst(p.x, p.y - 34, e.face > 0 ? 0 : Math.PI, 1.3, '255,120,90');
          e.atkT = 0;
        }
        if (e.atkT <= 0) { e.state = 'strike'; e.atkT = .16; e.cd = rand(.5, 1.0); }
      } else if (e.state === 'leap') {
        // 裂肢在空中：带重力，落地砸一圈，落在你身上就咬
        e.atkT -= dt;
        e.vy += GRAV * dt;
        e.x += e.vx * dt; e.y += e.vy * dt;
        e.x = clamp(e.x, 20, ARENA.w - 20);
        if (Math.random() < .5) parts.push({ x: e.x + rand(-8, 8), y: e.y - rand(2, 10), vx: rand(-40, 40), vy: -rand(10, 50), life: rand(.15, .4), t: 0, r: rand(1, 2.4), c: '#ffb15a', grav: 120, drag: .9 });
        if (e.vy > 0 && e.y >= e.homeY) {
          e.y = e.homeY; e.vy = 0; e.vx = 0;
          ringFx(e.x, e.y - 4, 62, '255,185,110', .28, 5);
          kick(e.x, e.y - 4, 16, { c: '#ffb76a', sp0: 120, sp1: 380, grav: 220 });
          shake = Math.max(shake, 3); impact(2.1);
          if (!e.hitDone && Math.abs(p.x - e.x) < 64 && Math.abs(p.y - e.y) < 78) {
            e.hitDone = true;
            hurtPlayer(Math.round(e.dmg * 1.1), e.x);
            hitBurst(p.x, p.y - 34, e.face > 0 ? 0 : Math.PI, 1.9, '255,170,90');
          }
          e.state = 'strike'; e.atkT = .18; e.cd = rand(.45, .95);
        }
        if (e.y > FLOOR + 120 || e.atkT < -1.4) {         // 兜底：别让它在虚空里飘
          e.y = e.homeY; e.vy = 0; e.vx = 0; e.state = 'idle'; e.cd = rand(.6, 1.1);
        }
      } else if (e.state === 'dive') {
        e.atkT -= dt;
        const dx2 = e.diveTx - e.x, dy2 = e.diveTy - e.y;
        const dd = Math.hypot(dx2, dy2) || 1;
        const diveSp = 520;                       // 640 → 520：给它留出"看得见"的速度，也给你留反应时间
        if (dd > 6) { e.x += dx2 / dd * diveSp * dt; e.y += dy2 / dd * diveSp * dt; }
        if (Math.random() < .5) parts.push({ x: e.x, y: e.y, vx: rand(-30, 30), vy: rand(-10, 30), t: 0, life: .26, r: rand(1, 2.4), c: '#ff9ad0', grav: 60, drag: .92 });
        if (dd < 26 || e.atkT <= 0 || dd <= 6) {
          ringFx(e.x, e.y, 72, '255,150,205', .3, 5);
          kick(e.x, e.y, 22, { c: '#ff9ad0', sp0: 160, sp1: 500, grav: 90 });
          // 只在落地这一帧结算：你在它飞的过程中挪开，这一下就落空
          if (!e.hitDone) {
            e.hitDone = true;
            if (Math.abs(p.x - e.x) < 48 && Math.abs(p.y - e.y) < 62) { hurtPlayer(e.dmg, e.x); impact(2.2); }
            else floatText(e.x, e.y - 40, '扑空', '#ffb9dd', 15);
          }
          e.y = Math.min(e.y, e.homeY - 96);
          e.state = 'strike'; e.atkT = .22; e.cd = rand(.55, 1.05);
        }
      } else if (e.state === 'strike') {
        e.atkT -= dt;
        if (e.atkT <= 0) {
          e.state = 'idle';
          const sc = e.shot || { cd0: .9, cd1: 1.9 };
          if (e.boss) e.cd = (e.phase >= 3) ? rand(.26, .55) : rand(.4, .8);
          else e.cd = rand(sc.cd0 * .85, sc.cd1) * ECOOLD * (e.cdMul || 1);
        }
      }
    }

    // —— 危险柱（Boss 火柱 / 冰柱）
    for (let i = hazards.length - 1; i >= 0; i--) {
      const h = hazards[i];
      h.t += dt;
      if (h.kind === 'mark') {                  // 准星（俯冲落点）：只画，不炸、不结算
        if (h.t >= h.life) hazards.splice(i, 1);
        continue;
      }
      if (h.t >= h.tele) {
        if (!h.hit) {
          h.hit = true;
          ringFx(h.x, h.y, h.w * 2.4, h.c, .36, 6);
          ringFx(h.x, h.y, h.w, '255,255,255', .22, 3);
          boltFx(h.x + rand(-10, 10), h.y - 220, h.x, h.y, h.c, 7, .32);
          kick(h.x, h.y, 30, { c: 'rgb(' + h.c + ')', sp0: 200, sp1: 660, grav: -50, flat: true });
          if (h.kind === 'fire') scorches.push({ x: h.x, y: h.y, t: 0, life: 1.6, r: 70 });
          shake = Math.max(shake, 5);
        }
        // 站在柱子里持续受伤：每 0.28s 结算一次，别只算落地那一帧
        if (h.slow) {
          // 粘网：不扣血，只把人粘住（出圈就恢复，p.slowT 一掉就没事）
          if (Math.abs(p.x - h.x) < h.w && Math.abs(p.y - h.y) < 96) {
            p.slowT = Math.max(p.slowT, .22);
            if (!h.stuck) { h.stuck = true; floatText(p.x, p.y - 96, '被粘住', '#a9d0ff', 15); }
          }
        } else if (h.kind === 'vine') {
          // 藤蔓：窜出地面那一瞬抓脚 —— 抓住就钉在原地（挥刀能提前挣脱）
          if (!h.grabbed && Math.abs(p.x - h.x) < h.w * .95 && Math.abs(p.y - h.y) < 110) {
            h.grabbed = true;
            p.rootT = Math.max(p.rootT, 1.15);
            p.slowT = Math.max(p.slowT, .3);
            floatText(p.x, p.y - 100, T('缠住 · 挥刀挣脱', 'BOUND · SLASH TO BREAK'), '#a8e88a', 15);
            ringFx(p.x, p.y - 16, 46, '130,210,130', .3, 4);
            shake = Math.max(shake, 2.2);
          }
        } else if (h.t >= (h.next || 0) && Math.abs(p.x - h.x) < h.w && Math.abs(p.y - h.y) < 96) {
          h.next = h.t + .28;
          hurtPlayer(h.dmg, h.x);
        }
      }
      if (h.t >= h.life) hazards.splice(i, 1);
    }

    // —— 锁定烧线：虚线期只预警，烧起来那 0.24s 才判定一次（挪开线就没事）
    for (let i = beams.length - 1; i >= 0; i--) {
      const bm = beams[i];
      bm.t += dt;
      if (bm.t >= bm.warm && !bm.hitDone) {
        bm.hitDone = true;
        ringFx(bm.x0, bm.y0, 48, bm.c, .24, 4);
        for (let k = 0; k < 10; k++) {
          const kx2 = lerp(bm.x0, bm.x1, k / 9), ky2 = lerp(bm.y0, bm.y1, k / 9);
          kick(kx2, ky2, 6, { c: 'rgb(' + bm.c + ')', sp0: 90, sp1: 340, grav: 40, l0: .12, l1: .34, flat: true });
        }
        shake = Math.max(shake, 5); impact(2.6);
      }
      if (bm.t >= bm.warm && bm.t <= bm.warm + bm.fire && !bm.hurtDone && p.invT <= 0 &&
          segDist(p.x, p.y - 40, bm.x0, bm.y0, bm.x1, bm.y1) < bm.w + 12) {
        bm.hurtDone = true;
        hurtPlayer(bm.dmg, bm.x0);
      }
      if (bm.t >= bm.life) beams.splice(i, 1);
    }

    // —— 抽魂线：每 .34s 抽一次，近身砍它 / 跑出 460 / 它倒下 就断
    for (let i = tethers.length - 1; i >= 0; i--) {
      const th = tethers[i], tg = th.e;
      th.t += dt;
      const broken = !tg || tg.dead || th.t >= th.dur ||
        Math.hypot(p.x - tg.x, p.y - tg.y) > 460 ||
        (Math.abs(p.x - tg.x) < 64 && Math.abs(p.y - tg.y) < 86);   // 贴到它身上（也就是砍到它）就断
      if (broken) {
        if (tg && !tg.dead) {
          ringFx(tg.x, tg.y - tg.h * .55, 54, '255,90,140', .3, 4);
          floatText(tg.x, tg.y - tg.h - 12, '线 断', '#ff9db8', 16);
        }
        tethers.splice(i, 1);
        continue;
      }
      if (th.t >= th.next) {
        th.next += th.step;
        const ax = tg.x, ay = tg.y - tg.h * .55;
        hurtPlayer(th.dmg, tg.x);                        // 自带无敌帧，别在这里再叠伤害
        tg.hp = Math.min(tg.maxhp, tg.hp + th.dmg * .8);
        tg.flash = Math.max(tg.flash, .2);
        floatText(ax, ay - 28, '+' + Math.round(th.dmg * .8), '#7dffb0', 15);
        ringFx(p.x, p.y - 40, 34, '255,110,150', .22, 3);
        for (let k = 0; k < 4; k++) {
          const mx = lerp(ax, p.x, k / 4), my = lerp(ay, p.y - 40, k / 4);
          parts.push({ x: mx, y: my, vx: (ax - p.x) * .22, vy: -rand(10, 60), t: 0, life: .3,
            r: rand(1.2, 2.4), c: '#ff7fa0', grav: 0, drag: .9 });
        }
      }
    }
    for (let i = 0; i < enemies.length; i++) for (let j = i + 1; j < enemies.length; j++) {
      const a = enemies[i], b = enemies[j];
      if (a.dead || b.dead) continue;
      const d = b.x - a.x;
      if (Math.abs(d) < 26) { const s = (26 - Math.abs(d)) * .5 * Math.sign(d || 1); a.x -= s; b.x += s; }
    }

    // —— 投射物（p = 玩家发射，e = 敌人发射）
    for (const b of blades) {
      b.t += dt;
      // 追瞄：玩家投射物带一点转向
      if (b.side === 'p' && b.turn > 0) {
        let best = null, bd = 1e9;
        for (const e of enemies) {
          if (e.dead) continue;
          const d = Math.hypot(e.x - b.x, (e.y - e.h * .5) - b.y);
          if (d < bd) { bd = d; best = e; }
        }
        if (best && bd < 420) {
          const want = Math.atan2((best.y - best.h * .5) - b.y, best.x - b.x);
          const d2 = angDiff(want, b.ang || 0);
          const sp = Math.hypot(b.vx, b.vy);
          b.ang = (b.ang || 0) + clamp(d2, -.9, .9) * b.turn * dt * 30;
          b.vx = Math.cos(b.ang) * sp; b.vy = Math.sin(b.ang) * sp;
        }
      }
      if (b.kind === 'spirit' || b.kind === 'blood') b.vy += 120 * dt;
      if (b.grav) { b.vy += b.grav * dt; b.ang = Math.atan2(b.vy, b.vx); }   // 抛弹手：抛物线
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.tail.push({ x: b.x, y: b.y });
      if (b.tail.length > (b.side === 'e' ? 6 : 20)) b.tail.shift();

      if (b.side === 'e') {
        if (p.shellUp && shellBlocks(b)) {           // 举盾正面挡下：不扣血；<=20 点永久挡，>20 点破盾 10 秒
          shellTake(b);
          b.t = b.life;
          continue;
        }
        if (Math.abs(b.x - p.x) < 20 + b.r * .45 && Math.abs(b.y - (p.y - 42)) < 58 && p.invT <= 0) {
          hurtPlayer(b.dmg);
          const a = Math.atan2(b.vy, b.vx);
          ringFx(b.x, b.y, b.r * 1.8, '255,90,120', .22, 3);
          kick(b.x, b.y, 14, { c: '#ff7d96', dir: a, sp0: 100, sp1: 320, grav: 80 });
          b.t = b.life;
        }
      } else {
        for (const e of enemies) {
          if (e.dead || b.hits.has(e)) continue;
          if (Math.hypot(e.x - b.x, (e.y - e.h * .5) - b.y) < b.r + (e.w + e.h) * .26) {
            b.hits.add(e);
            damageEnemy(e, b.dmg, Math.sign(b.vx || 1) * 320, true);
            // Boss 技「铁誓」：这一发打中之后，把双倍半径内的怪一起带走
            bsOnHit(e, Math.round(b.dmg * CH().dmg * bsDmgK()), Math.sign(b.vx || 1) * 320, b.r, 'proj', b);
            const a = Math.atan2(b.vy, b.vx);
            ringFx(b.x, b.y, b.r * 1.6, '190,235,255', .2, 3);
            kick(b.x, b.y, 12, { c: '#bfe8ff', dir: a, sp0: 120, sp1: 420, grav: 60 });
            if (--b.pierce <= 0) { b.t = b.life; break; }
          }
        }
      }
      if (b.kind !== 'bolt' && b.kind !== 'shock' && Math.random() < .95) {
        parts.push({ x: b.x, y: b.y, vx: rand(-14, 14), vy: rand(-14, 14), t: 0, life: .22,
          r: rand(1.2, 3), c: b.side === 'e' ? '#ff6f8c' : '#bfeeff', grav: 0, drag: .9 });
      }
      if (b.x < -90 || b.x > ARENA.w + 90 || b.y < -140 || b.y > FLOOR + 200) b.t = b.life;
    }

    // —— 清波
    if (run.phase === 'wave' && enemies.every(e => e.dead) && run.wave < L().waves.length) advance();
  }

  // 粒子等恒动
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.t += dt;
    if (p.t >= p.life) { parts.splice(i, 1); continue; }
    p.vy += p.grav * dt; p.vx *= Math.pow(p.drag, dt * 60); p.vy *= Math.pow(p.drag, dt * 60);
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.spin) p.rot = (p.rot || 0) + p.spin * dt;
  }
  for (let i = arcs.length - 1; i >= 0; i--) { arcs[i].t += dt; if (arcs[i].t >= arcs[i].life) arcs.splice(i, 1); }
  for (let i = rings.length - 1; i >= 0; i--) { rings[i].t += dt; if (rings[i].t >= rings[i].life) rings.splice(i, 1); }
  for (let i = bolts.length - 1; i >= 0; i--) { bolts[i].t += dt; if (bolts[i].t >= bolts[i].life) bolts.splice(i, 1); }
  for (let i = blades.length - 1; i >= 0; i--) { if (blades[i].t >= blades[i].life) blades.splice(i, 1); }
  for (let i = texts.length - 1; i >= 0; i--) { const t = texts[i]; t.t += dt; t.y += t.vy * dt; t.vy *= .92; if (t.t >= t.life) texts.splice(i, 1); }
  for (let i = echoes.length - 1; i >= 0; i--) { echoes[i].t += dt; if (echoes[i].t >= echoes[i].life) echoes.splice(i, 1); }
  for (let i = scorches.length - 1; i >= 0; i--) { scorches[i].t += dt; if (scorches[i].t >= scorches[i].life) scorches.splice(i, 1); }
  // 陨星：落点火圈、下落本体的火焰/烟/火星、落点地火（地火每 .35s 烧一次，烧不到玩家自己身上）
  if (meteorMark) {
    const mm = meteorMark;
    mm.t += dt;
    // 范围不用画线表示：沿圆周不停冒火苗 + 中间翻上来的浓烟，一眼就知道会烧到哪儿
    mm.acc = (mm.acc || 0) + dt;
    while (mm.acc > .02) {
      mm.acc -= .02;
      for (let i = 0; i < 3; i++) {
        const a = Math.random() * TAU;
        const ex = mm.x + Math.cos(a) * mm.r * (.94 + Math.random() * .08);
        const ey = mm.y + Math.sin(a) * mm.r * .34 * (.9 + Math.random() * .2);
        parts.push({ x: ex, y: ey, vx: Math.cos(a) * rand(8, 46), vy: -rand(60, 170), t: 0, life: rand(.28, .6),
          r: rand(3, 7.5), c: Math.random() < .6 ? '#ff8a3d' : '#ffd08a', grav: -40, drag: .93, streak: true, add: true });
      }
      if (Math.random() < .55) parts.push({ x: mm.x + rand(-mm.r * .7, mm.r * .7), y: mm.y - rand(0, 16),
        vx: rand(-30, 30), vy: -rand(24, 70), t: 0, life: rand(.7, 1.3), r: rand(16, 32),
        c: Math.random() < .5 ? '#3a2c24' : '#4a352a', grav: -22, drag: .96, smoke: true });
    }
    if (mm.t >= mm.dur) meteorMark = null;
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i]; m.t += dt;
    const k = Math.min(1, m.t / m.dur), e2 = Math.pow(k, 1.1);
    m.x = m.sx + (m.tx - m.sx) * e2; m.y = m.sy + (m.ty - m.sy) * e2;
    // 陨石本体：按时间定量喷 —— 火团、碎火、岩浆滴、浓烟一起，比帧率稳定也更密
    const vx0 = Math.cos(m.ang), vy0 = Math.sin(m.ang);
    const nx = -vy0, ny = vx0;
    m.acc = (m.acc || 0) + dt;
    while (m.acc > .007) {
      m.acc -= .007;
      const dd = rand(-m.r * .95, m.r * .95);
      const px0 = m.x + nx * dd, py0 = m.y + ny * dd;
      // 火团（大、慢、发光）
      parts.push({ x: px0 + rand(-8, 8), y: py0 + rand(-8, 8),
        vx: -vx0 * rand(30, 130) + rand(-40, 40), vy: -vy0 * rand(30, 130) + rand(-40, 40),
        t: 0, life: rand(.22, .45), r: rand(6, 14), c: Math.random() < .5 ? '255,135,55' : '255,185,95',
        grav: -20, drag: .9, add: true });
      // 碎火（小、快、顺着来向往后甩）
      parts.push({ x: px0, y: py0, vx: -vx0 * rand(120, 420) + rand(-90, 90), vy: -vy0 * rand(120, 420) + rand(-90, 90),
        t: 0, life: rand(.16, .42), r: rand(1.8, 4.8), c: Math.random() < .5 ? '#ffe0a8' : '#ff7a30',
        grav: 20, drag: .93, streak: true, add: true });
      // 岩浆滴：会往后掉、带重力，落下去还在烧
      if (Math.random() < .5) parts.push({ x: px0, y: py0,
        vx: -vx0 * rand(40, 160) + rand(-60, 60), vy: -vy0 * rand(20, 120) + rand(-30, 30),
        t: 0, life: rand(.4, .9), r: rand(2.4, 6.5), c: Math.random() < .5 ? '255,170,70' : '255,110,40',
        grav: 150, drag: .95, streak: true, add: true });
      // 浓烟（落在后面，越飘越大）
      if (Math.random() < .85) parts.push({ x: m.x - vx0 * rand(10, 90) + rand(-14, 14), y: m.y - vy0 * rand(10, 90) + rand(-14, 14),
        vx: -vx0 * rand(10, 70), vy: -vy0 * rand(10, 50) - rand(0, 30), t: 0, life: rand(.8, 1.7), r: rand(18, 42),
        c: Math.random() < .5 ? '#2a201a' : '#3a2b22', grav: -16, drag: .97, smoke: true });
    }
    if (m.t >= m.dur) meteors.splice(i, 1);
  }
  for (let i = flames.length - 1; i >= 0; i--) {
    const f = flames[i]; f.t += dt; f.tick -= dt;
    // 火星 + 烟往上飘
    f.acc = (f.acc || 0) + dt;
    while (f.acc > .016) {
      f.acc -= .016;
      parts.push({ x: f.x + rand(-f.r * .85, f.r * .85), y: f.y - rand(0, 26),
        vx: rand(-30, 30), vy: -rand(110, 260), t: 0, life: rand(.35, .8), r: rand(1.8, 4.6),
        c: Math.random() < .5 ? '#ffb066' : '#ffe3b0', grav: -30, drag: .93, streak: true, add: true });
      if (Math.random() < .22) parts.push({ x: f.x + rand(-f.r * .6, f.r * .6), y: f.y - rand(10, 70),
        vx: rand(-24, 24), vy: -rand(20, 60), t: 0, life: rand(1.1, 2.0), r: rand(16, 34),
        c: '#33261f', grav: -14, drag: .97, smoke: true });
    }
    if (f.tick <= 0) {
      f.tick = .35;
      for (const e of enemies) {
        if (e.dead) continue;
        if (Math.abs(e.x - f.x) < f.r && Math.abs(e.y - f.y) < 130) damageEnemy(e, 9, 0, false, true);
      }
    }
    if (f.t >= f.life) flames.splice(i, 1);
  }

  for (let i = corpses.length - 1; i >= 0; i--) { corpses[i].t += dt; if (corpses[i].t >= corpses[i].life) corpses.splice(i, 1); }
  for (let i = pendingFx.length - 1; i >= 0; i--) {
    const q = pendingFx[i]; q.t -= dt;
    if (q.t <= 0) { pendingFx.splice(i, 1); q.fn(); }
  }
  enemies = enemies.filter(e => !e.dead);
  tickPicks(dt);                             // 掉落物：落地弹跳 + 吸到身边
  if (fsT > 0) fsT -= dt;                    // 全屏招预警计时
  // 命中定格期间不清输入：0.19s 的定格里按下的键，解除后会补发一次
  if (!freeze) { pressed.clear(); vpressed.clear(); }

  // 摄像机
  if (selecting) {
    player.x = clamp(player.x,500,866);
    if (player.y < 180) { player.y = 180; player.vy = Math.max(0,player.vy); }
    camera.x = camera.y = 0;
    return;
  }
  camera.x = lerp(camera.x, clamp(player.x - VW * .42, 0, ARENA.w - VW), 1 - Math.pow(.002, dt));
  camera.y = lerp(camera.y, clamp(player.y - 380, -180, 60), 1 - Math.pow(.004, dt));
}

const camera = { x: 0, y: 0 };

// ── 绘制 ────────────────────────────────────────────────────────
function drawBg() {
  const lv = L();
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, lv.sky[0]); g.addColorStop(.55, lv.sky[1]); g.addColorStop(1, lv.sky[2]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);

  const mx = VW * .74 - camera.x * .04, my = 118 - camera.y * .06;
  cathedralPaint(.65);
  // 远景柱廊
  for (let layer = 0; layer < 3; layer++) {
    const p = [.16, .34, .58][layer];
    const off = camera.x * p;
    const baseY = [400, 434, 458][layer] - camera.y * p;
    const alpha = [.62, .46, .34][layer];
    ctx.fillStyle = `rgba(5,9,17,${alpha})`;
    for (let i = -1; i < 14; i++) {
      const x = i * 220 - (off % 220);
      const h = [300, 250, 200][layer];
      ctx.fillRect(x, baseY - h, 46, h);
      ctx.fillRect(x + 78, baseY - h, 46, h);
      ctx.beginPath();
      ctx.moveTo(x + 36, baseY - h);
      ctx.quadraticCurveTo(x + 62, baseY - h - 78, x + 88, baseY - h);
      ctx.lineTo(x + 36, baseY - h); ctx.fill();
    }
    const fg = ctx.createLinearGradient(0, baseY - 70, 0, baseY + 40);
    fg.addColorStop(0, 'transparent'); fg.addColorStop(.6, lv.haze + '55'); fg.addColorStop(1, 'transparent');
    ctx.fillStyle = fg; ctx.fillRect(0, baseY - 70, VW, 110);
  }
  // 月
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(mx, my, 4, mx, my, 150);
  rg.addColorStop(0, lv.moon + '88'); rg.addColorStop(.32, lv.moon + '2a'); rg.addColorStop(1, 'transparent');
  ctx.fillStyle = rg; ctx.fillRect(mx - 150, my - 150, 300, 300);
  ctx.globalCompositeOperation = 'source-over';
  const disc = ctx.createRadialGradient(mx - 14, my - 14, 3, mx, my, 48);
  disc.addColorStop(0, lv.moon); disc.addColorStop(.72, lv.moon); disc.addColorStop(1, '#0d2350');
  ctx.fillStyle = disc; ctx.beginPath(); ctx.arc(mx, my, 46, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(16,36,68,.5)';
  for (const [ox, oy, rr] of [[-12, -8, 17], [10, 6, 12], [-4, 18, 9], [18, -14, 8]]) {
    ctx.beginPath(); ctx.arc(mx + ox, my + oy, rr, 0, TAU); ctx.fill();
  }
  // 灰尘
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 40; i++) {
    const t = performance.now() * .00006;
    const x = (i * 137 + camera.x * .2 + Math.sin(t + i) * 30) % VW;
    const y = (i * 89 + Math.cos(t * 1.6 + i) * 40) % (VH - 100);
    ctx.fillStyle = 'rgba(145,190,255,.14)';
    ctx.beginPath(); ctx.arc(x, y + 40 - camera.y * .2, 1.4, 0, TAU); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // 熔岩底光
  if (lv.lava) {
    const lg = ctx.createLinearGradient(0, VH - 90, 0, VH);
    lg.addColorStop(0, 'transparent'); lg.addColorStop(1, 'rgba(255,110,40,.45)');
    ctx.fillStyle = lg; ctx.fillRect(0, VH - 90, VW, 90);
  }
  // 冥河黑水：断桩下面一整片会晃的暗水 + 反向倒影
  if (lv.water) {
    const wy = FLOOR + 236 - camera.y;
    const wg = ctx.createLinearGradient(0, wy, 0, VH);
    wg.addColorStop(0, 'rgba(10,26,48,.0)');
    wg.addColorStop(.18, 'rgba(12,34,66,.85)');
    wg.addColorStop(.7, 'rgba(6,14,30,.95)');
    wg.addColorStop(1, '#02040a');
    ctx.fillStyle = wg; ctx.fillRect(0, wy, VW, Math.max(0, VH - wy));
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const yy = wy + 10 + i * ((VH - wy) / 14);
      const a = .05 + .05 * Math.sin(performance.now() * .0011 + i);
      ctx.strokeStyle = `rgba(110,175,255,${a})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let x = 0; x <= VW; x += 24) {
        const y2 = yy + Math.sin((x + camera.x * .3) * .026 + i * .8 + performance.now() * .0016) * 2.6;
        x ? ctx.lineTo(x, y2) : ctx.moveTo(x, y2);
      }
      ctx.stroke();
    }
    // 对岸的幽幽鬼火
    for (let i = 0; i < 5; i++) {
      const gx = ((i * 260 + 120 - camera.x * .5) % (VW + 200)) - 100;
      const gy = wy + 18 + Math.sin(performance.now() * .0012 + i) * 7;
      const fg = ctx.createRadialGradient(gx, gy, 1, gx, gy, 26);
      fg.addColorStop(0, 'rgba(150,220,255,.5)'); fg.addColorStop(1, 'transparent');
      ctx.fillStyle = fg; ctx.fillRect(gx - 26, gy - 26, 52, 52);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // 终末圣所：远处一圈巨大圆坛光环 + 两排立柱剪影
  if (lv.sanctum) {
    const cxs = VW * .5 - camera.x * .06, cys = 330 - camera.y * .1;
    ctx.globalCompositeOperation = 'lighter';
    const ag = ctx.createRadialGradient(cxs, cys, 10, cxs, cys, 420);
    ag.addColorStop(0, 'rgba(140,110,255,.16)'); ag.addColorStop(.5, 'rgba(120,90,240,.05)'); ag.addColorStop(1, 'transparent');
    ctx.fillStyle = ag; ctx.fillRect(cxs - 420, cys - 420, 840, 840);
    ctx.globalCompositeOperation = 'source-over';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) {
        const x = cxs + s * (150 + i * 96) - camera.x * .04;
        const h = 250 - i * 20;
        ctx.fillStyle = `rgba(9,9,22,${.5 - i * .06})`;
        ctx.fillRect(x - 15, cys - h, 30, h + 120);
        ctx.fillStyle = `rgba(180,160,255,${.12 - i * .015})`;
        ctx.fillRect(x - 15, cys - h, 30, 4);
      }
    }
    // 地上一圈符文环
    ctx.globalCompositeOperation = 'lighter';
    const rrg = ctx.createRadialGradient(cxs, cys + 150, 20, cxs, cys + 150, 300);
    rrg.addColorStop(0, 'rgba(150,120,255,.1)'); rrg.addColorStop(1, 'transparent');
    ctx.fillStyle = rrg; ctx.fillRect(cxs - 300, cys - 150, 600, 600);
    ctx.globalCompositeOperation = 'source-over';
  }
}

function drawPlats() {
  const lv = L();
  for (const p of lv.plats) {
    const sx = p.x - camera.x, sy = p.y - camera.y;
    if (sx > VW + 100 || sx + p.w < -100) continue;
    const grad = ctx.createLinearGradient(0, sy, 0, sy + 34);
    if (p.kind === 'ice') { grad.addColorStop(0, '#2b4a6b'); grad.addColorStop(1, '#0e1c2c'); }
    else if (p.kind === 'ember') { grad.addColorStop(0, '#3a2630'); grad.addColorStop(1, '#150b10'); }
    else if (p.kind === 'ash') { grad.addColorStop(0, '#2a2440'); grad.addColorStop(1, '#0a0816'); }
    else if (p.kind === 'holy') { grad.addColorStop(0, '#2c2a52'); grad.addColorStop(1, '#0b0a1c'); }
    else { grad.addColorStop(0, '#1b2a41'); grad.addColorStop(1, '#080d16'); }
    ctx.fillStyle = grad;
    ctx.fillRect(sx, sy, p.w, p.h > 60 ? 40 : p.h);
    // 顶面高光
    const edge = p.kind === 'ember' ? 'rgba(255,120,60,.55)'
      : p.kind === 'ice' ? 'rgba(160,235,255,.62)'
      : p.kind === 'ash' ? 'rgba(150,140,255,.42)'
      : p.kind === 'holy' ? 'rgba(210,190,255,.6)' : lv.accent + '99';
    ctx.fillStyle = edge; ctx.fillRect(sx, sy - 1.5, p.w, 3);
    // 砖缝
    ctx.strokeStyle = 'rgba(110,160,220,.14)'; ctx.lineWidth = 1;
    const step = 64;
    for (let x = Math.ceil((camera.x - p.x) / step) * step; x < p.w; x += step) {
      ctx.beginPath(); ctx.moveTo(sx + x, sy + 4); ctx.lineTo(sx + x - 22, sy + 60); ctx.stroke();
    }
  }
}

function drawPlayer(p = player) {
  const sx = p.x - camera.x, sy = p.y - camera.y;
  if (p.invT > 0 && Math.floor(p.invT * 20) % 2 === 0) return;
  const S = CH().skin, f = Math.cos(aimAngle(p)) >= 0 ? 1 : -1;

  // 残影（每套皮肤用自己的颜色）
  ctx.globalCompositeOperation = 'lighter';
  for (const e of p === player ? echoes : []) {
    const k = Math.max(0, 1 - e.t / e.life);
    const ex = e.x - camera.x, ey0 = e.y - camera.y - 70;
    const g = ctx.createLinearGradient(ex, ey0, ex, ey0 + 70);
    g.addColorStop(0, `rgba(${S.echo},${k * .42})`);
    g.addColorStop(.55, `rgba(${S.echo},${k * .2})`);
    g.addColorStop(1, `rgba(${S.echo},0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(ex - 8, ey0, 16, 70, 8); else ctx.rect(ex - 8, ey0, 16, 70);
    ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';

  // 脚下光
  const rg = ctx.createRadialGradient(sx, sy, 2, sx, sy, 54);
  rg.addColorStop(0, `rgba(${S.echo},.28)`); rg.addColorStop(1, 'transparent');
  ctx.fillStyle = rg; ctx.fillRect(sx - 54, sy - 22, 108, 42);

  const tt = performance.now() * .004;
  const sway = Math.sin(tt) * 2;
  const walking = p.grounded && Math.abs(p.vx) > 30;
  const stride = walking ? Math.sin(performance.now() * .018) : 0;
  const st = stride * 7;
  const liftLeft = Math.max(0, stride) * 4, liftRight = Math.max(0, -stride) * 4;
  const BW = S.bw, SW = S.sw;

  // ── 披风（苍蓝/赤誓）或长围巾（霜誓）
  if (S.style === 'hood') {
    const w2 = Math.sin(tt * 1.7) * 5;
    ctx.fillStyle = S.cape;
    ctx.beginPath();
    ctx.moveTo(sx - 9, sy - 66);
    ctx.lineTo(sx - 30 - Math.abs(sway) * 2 + w2 * .4, sy - 54);
    ctx.lineTo(sx - 44 - Math.abs(sway) * 3 + w2, sy - 26 + w2);
    ctx.lineTo(sx - 36 - Math.abs(sway) * 2 + w2 * .8, sy - 22 + w2 * .9);
    ctx.lineTo(sx - 11, sy - 44);
    ctx.fill();
    ctx.fillStyle = `rgba(${S.capeIn},.5)`;
    ctx.beginPath();
    ctx.moveTo(sx - 10, sy - 64);
    ctx.lineTo(sx - 30 - Math.abs(sway) * 2 + w2 * .4, sy - 52);
    ctx.lineTo(sx - 40 - Math.abs(sway) * 3 + w2, sy - 30 + w2);
    ctx.fill();
  } else {
    ctx.fillStyle = S.cape;
    ctx.beginPath();
    ctx.moveTo(sx - BW - 1, sy - 70);
    ctx.lineTo(sx - (SW + 4 + sway), sy - 34);
    ctx.lineTo(sx - (SW - 3 + sway), sy - 0);
    ctx.lineTo(sx - 5, sy - 16);
    ctx.lineTo(sx + BW - 1, sy - 70);
    ctx.fill();
    ctx.fillStyle = `rgba(${S.capeIn},.32)`;
    ctx.beginPath();
    ctx.moveTo(sx - BW, sy - 68);
    ctx.lineTo(sx - (SW + sway), sy - 36);
    ctx.lineTo(sx - (SW - 6 + sway), sy - 6);
    ctx.lineTo(sx - 8, sy - 18);
    ctx.fill();
  }

  // ── 腿 + 铁靴
  ctx.fillStyle = S.armD;
  ctx.fillRect(sx - BW + st, sy - 20, 11, 16);
  ctx.fillRect(sx + BW - 11 - st, sy - 20, 11, 16);
  ctx.fillStyle = S.boot;
  ctx.fillRect(sx - BW - 2 + st, sy - 6 - liftLeft, 15, 6);
  ctx.fillRect(sx + BW - 13 - st, sy - 6 - liftRight, 15, 6);
  ctx.fillStyle = S.bootTop;
  ctx.fillRect(sx - BW - 2 + st, sy - 6 - liftLeft, 15, 2);
  ctx.fillRect(sx + BW - 13 - st, sy - 6 - liftRight, 15, 2);

  // ── 躯干
  const bg = ctx.createLinearGradient(sx - BW, sy - 52, sx + BW, sy - 16);
  bg.addColorStop(0, S.armL); bg.addColorStop(.42, S.armM); bg.addColorStop(1, S.armD);
  ctx.fillStyle = bg; ctx.fillRect(sx - BW, sy - 52, BW * 2, 36);
  ctx.fillStyle = S.hi; ctx.fillRect(sx - BW + 2, sy - 50, 5, 30);
  ctx.fillStyle = 'rgba(6,10,18,.8)'; ctx.fillRect(sx + BW - 3, sy - 52, 3, 36);
  ctx.fillStyle = S.trim; ctx.fillRect(sx - BW, sy - 21, BW * 2, 5);
  ctx.fillStyle = S.trimD; ctx.fillRect(sx - 3, sy - 21, 6, 5);
  // 甲裙
  ctx.fillStyle = S.tabard;
  ctx.beginPath();
  ctx.moveTo(sx - BW + 4, sy - 16); ctx.lineTo(sx + BW - 4, sy - 16);
  ctx.lineTo(sx + BW - 7, sy - 1); ctx.lineTo(sx - BW + 7, sy - 1);
  ctx.fill();
  ctx.fillStyle = S.emblem; ctx.fillRect(sx - 2, sy - 13, 4, 9);

  // ── 肩甲
  for (const s of [-1, 1]) {
    ctx.fillStyle = S.armM;
    ctx.beginPath();
    ctx.moveTo(sx + s * (BW - 2), sy - 55);
    ctx.lineTo(sx + s * SW, sy - 50);
    ctx.lineTo(sx + s * (SW - 3), sy - 39);
    ctx.lineTo(sx + s * (BW - 2), sy - 42);
    ctx.fill();
    ctx.fillStyle = S.hi;
    ctx.beginPath();
    ctx.moveTo(sx + s * (BW - 2), sy - 55); ctx.lineTo(sx + s * SW, sy - 50);
    ctx.lineTo(sx + s * (SW - 1), sy - 47); ctx.lineTo(sx + s * (BW - 2), sy - 52); ctx.fill();
    ctx.fillStyle = S.trim;
    ctx.fillRect(sx + s * (SW - 3) - (s > 0 ? 3 : 0), sy - 50, 3, 11);
    if (S.style === 'horn') {           // 赤誓肩上的弯刺
      ctx.beginPath();
      ctx.moveTo(sx + s * (SW - 4), sy - 51);
      ctx.lineTo(sx + s * (SW + 3), sy - 65);
      ctx.lineTo(sx + s * (SW - 1), sy - 49);
      ctx.fill();
    }
  }

  // ── 头盔（三套完全不同）
  const HY = sy - 74;
  if (S.style === 'crest') {
    ctx.fillStyle = S.helm; ctx.fillRect(sx - 12, HY, 24, 21);
    ctx.fillStyle = S.helmTop; ctx.fillRect(sx - 12, HY, 24, 4);
    ctx.fillStyle = '#0a1120'; ctx.fillRect(sx - 10, HY + 8, 20, 8);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${S.eye},.95)`; ctx.fillRect(sx - 7, HY + 10, 5, 3); ctx.fillRect(sx + 2, HY + 10, 5, 3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = S.helmTop; ctx.fillRect(sx - 8, HY + 18, 16, 3);
    ctx.fillStyle = S.hi; ctx.fillRect(sx - 12, HY + 4, 3, 14);
    ctx.fillStyle = S.plume;
    ctx.beginPath();
    ctx.moveTo(sx - 3, HY); ctx.lineTo(sx + 3, HY); ctx.lineTo(sx - 2 - f * 4, HY - 15); ctx.lineTo(sx - 9 - f * 4, HY - 12);
    ctx.fill();
    ctx.fillStyle = S.plume2;
    ctx.beginPath(); ctx.moveTo(sx - 3, HY); ctx.lineTo(sx + 1, HY); ctx.lineTo(sx - 3 - f * 4, HY - 14); ctx.fill();
  } else if (S.style === 'hood') {
    // 兜帽：尖顶、脸完全在阴影里，只有两条冷白眼光
    ctx.fillStyle = S.helm;
    ctx.beginPath();
    ctx.moveTo(sx - 13, HY + 20);
    ctx.lineTo(sx - 12, HY + 4);
    ctx.lineTo(sx - 3, HY - 9);
    ctx.lineTo(sx + 3, HY - 12);
    ctx.lineTo(sx + 12, HY + 3);
    ctx.lineTo(sx + 13, HY + 20);
    ctx.fill();
    ctx.fillStyle = S.helmTop;
    ctx.beginPath();
    ctx.moveTo(sx - 12, HY + 5); ctx.lineTo(sx - 3, HY - 8); ctx.lineTo(sx + 2, HY - 10);
    ctx.lineTo(sx + 6, HY - 2); ctx.lineTo(sx - 6, HY + 2);
    ctx.fill();
    ctx.fillStyle = '#050a14'; ctx.fillRect(sx - 10, HY + 7, 20, 10);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${S.eye},.95)`; ctx.fillRect(sx - 6, HY + 11, 6, 3); ctx.fillRect(sx + 1, HY + 11, 6, 3);
    ctx.globalCompositeOperation = 'source-over';
    // 兜帽前沿的冰晶冠
    for (const s of [-1, 1]) {
      ctx.fillStyle = `rgba(${S.echo},.92)`;
      ctx.beginPath();
      ctx.moveTo(sx + s * 4, HY - 9); ctx.lineTo(sx + s * 12, HY - 26); ctx.lineTo(sx + s * 8, HY - 7);
      ctx.fill();
    }
  } else {
    // 双角重盔：粗、扁、没有盔缨
    ctx.fillStyle = S.helm; ctx.fillRect(sx - 14, HY + 2, 28, 20);
    ctx.fillStyle = S.helmTop; ctx.fillRect(sx - 14, HY + 2, 28, 4);
    for (const s of [-1, 1]) {
      ctx.fillStyle = S.horn;
      ctx.beginPath();
      ctx.moveTo(sx + s * 11, HY + 7);
      ctx.lineTo(sx + s * 20, HY + 9);
      ctx.lineTo(sx + s * 25, HY - 11);
      ctx.lineTo(sx + s * 16, HY - 6);
      ctx.fill();
    }
    ctx.fillStyle = '#0a0507'; ctx.fillRect(sx - 12, HY + 9, 24, 9);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(${S.eye},.95)`; ctx.fillRect(sx - 8, HY + 12, 6, 3); ctx.fillRect(sx + 2, HY + 12, 6, 3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = S.helmTop;
    for (let i = 0; i < 3; i++) ctx.fillRect(sx - 5 + i * 4, HY + 18, 2, 3);
    ctx.fillStyle = S.trim; ctx.fillRect(sx - 15, HY + 6, 2, 15);
  }

  // Directional visor and blink make the aim direction legible on every helmet.
  const blink = performance.now() % 4200 < 130;
  ctx.fillStyle = '#09121d';
  ctx.fillRect(sx - 10, HY + 9, 20, 7);
  ctx.fillStyle = `rgb(${S.eye})`;
  ctx.fillRect(sx + f * 4 - 3, HY + 11, 7, blink ? 1 : 3);
  ctx.fillStyle = S.helmTop;
  ctx.fillRect(sx + f * 10 - (f > 0 ? 0 : 3), HY + 7, 3, 10);
  ctx.fillStyle = S.trim;
  ctx.fillRect(sx + f * 10 - (f > 0 ? 0 : 3), HY + 6, 4, 2);

  // Arm reaches toward the weapon; pulling back while aiming suggests drawing a bow.
  const aim = aimAngle(p), drawing = mouse.aiming ? Math.min(1, mouse.aimT * 5) : 0;
  const handX = sx + Math.cos(aim) * (20 - drawing * 5);
  const handY = sy - 52 + Math.sin(aim) * (20 - drawing * 5);
  ctx.strokeStyle = S.armD; ctx.lineWidth = 10; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(sx + f * 12, sy - 46); ctx.lineTo(handX, handY); ctx.stroke();
  ctx.strokeStyle = S.armL; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(sx + f * 12, sy - 48); ctx.lineTo(handX, handY - 1); ctx.stroke();
  ctx.lineCap = 'butt';

  // ── 剑（指向准星，看得出瞄准方向）
  const ang = aimAngle(p);
  const hx = sx + Math.cos(ang) * 20, hy = sy - 52 + Math.sin(ang) * 20;
  combatArt.weapon(hx, hy, ang, p.practice);

  // ── 护盾「壳」：只挡正面来的远程弹，举盾时不能移动太快、不能出手
  if (p.shellUp || p.gHitT > 0 || p.shellBreakT > 0) {
    const hit = p.gHitT / .26, brk = p.shellBreakT / .9;
    const gain = p.shellUp ? 1 : Math.max(hit, brk);
    const cx = sx + f * 34, cy = sy - 46, col = S.echo;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.beginPath();
    const a0 = f > 0 ? -Math.PI * .5 : Math.PI * .5;
    const a1 = f > 0 ? Math.PI * .5 : Math.PI * 1.5;
    ctx.ellipse(cx, cy, 22 + hit * 16, 70 + hit * 10, 0, a0, a1);
    const sg = ctx.createLinearGradient(cx - f * 22, cy, cx + f * 26, cy);
    sg.addColorStop(0, `rgba(${col},${.05 * gain})`);
    sg.addColorStop(.7, `rgba(${col},${.3 * gain})`);
    sg.addColorStop(1, `rgba(${col},${.72 * gain})`);
    ctx.fillStyle = sg; ctx.fill();
    ctx.strokeStyle = `rgba(${col},${.95 * gain})`; ctx.lineWidth = 2 + hit * 2;
    ctx.stroke();
    ctx.strokeStyle = `rgba(${col},${.3 * gain})`; ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) {
      const yy = cy + i * 24;
      const half = Math.sqrt(Math.max(0, 1 - Math.pow((i * 24) / (70 + hit * 10), 2))) * (22 + hit * 16);
      ctx.beginPath();
      ctx.moveTo(cx - f * half * .55, yy); ctx.lineTo(cx + f * half * .55, yy);
      ctx.stroke();
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
  }
}

// 终局巨像（霜冠君主）：整面背景板，只有头是有效命中点，头不吃远程
function drawGiant(e) {
  const sx = e.x - camera.x, sy = e.y - camera.y;
  const ph = e.phase || 1;
  const tele = e.state === 'tele';
  const pulse = tele ? (.5 + .5 * Math.sin(performance.now() * .03)) : 0;
  const windUp = tele && e.decis === 'slam';
  const drop = e.slamT > 0 ? (e.slamT / 1.1) * 240 : 0;   // 砸地时头压到地面附近，看得见"砸"
  // 砸地时头会朝落点"伸"过去（脖子被拉弯），落点危险圈和脑袋就在一处
  const dhx = (e.slamT > 0 && e.slamX !== undefined) ? clamp(e.slamX - e.x, -340, 340) * Math.min(1, e.slamT / .9) : 0;
  const hx = sx + dhx;
  const hy = e.headY - camera.y + drop + (windUp ? -34 : 0);
  const R = e.headR || 58;
  const W = Math.max(210, e.w * 1.5);
  const pc = ph >= 3 ? '255,130,120' : ph >= 2 ? '255,110,150' : '150,205,255';

  // 冷光圈：巨像自带气氛，别抢前景
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(hx, hy + 40, 30, hx, hy + 40, 460);
  rg.addColorStop(0, `rgba(${pc},${.14 + pulse * .1})`); rg.addColorStop(1, 'transparent');
  ctx.fillStyle = rg; ctx.fillRect(hx - 460, hy - 400, 920, 900);
  ctx.globalCompositeOperation = 'source-over';

  // 躯干 + 披风（从头顶下方一路铺到地面）
  const bg2 = ctx.createLinearGradient(hx, hy + R, hx, sy);
  bg2.addColorStop(0, '#2c446e'); bg2.addColorStop(.55, '#17243c'); bg2.addColorStop(1, 'rgba(7,11,21,.98)');
  ctx.fillStyle = bg2;
  ctx.beginPath();
  ctx.moveTo(hx - W * .62, sy);
  ctx.lineTo(hx - W * .46, hy + R + 150);
  ctx.quadraticCurveTo(hx - W * .34, hy + R + 46, hx - W * .18, hy + R + 30);
  ctx.lineTo(hx + W * .18, hy + R + 30);
  ctx.quadraticCurveTo(hx + W * .34, hy + R + 46, hx + W * .46, hy + R + 150);
  ctx.lineTo(hx + W * .62, sy);
  ctx.closePath(); ctx.fill();
  // 轮廓冷光 + 肩甲：深色背景上要能一眼看出这是一具巨像，不然会糊成背景
  ctx.strokeStyle = `rgba(130,200,255,${.26 + pulse * .26})`; ctx.lineWidth = 3; ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.fillStyle = 'rgba(38,58,96,.96)';
    ctx.beginPath();
    ctx.moveTo(sx + s * W * .12, hy + R + 36);
    ctx.lineTo(sx + s * W * .53, hy + R + 12);
    ctx.lineTo(sx + s * W * .60, hy + R + 102);
    ctx.lineTo(sx + s * W * .20, hy + R + 88);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(150,215,255,${.3 + pulse * .3})`; ctx.lineWidth = 2; ctx.stroke();
    // 肩上的冰棱
    for (let i = 0; i < 2; i++) {
      const bx2 = sx + s * (W * .28 + i * W * .13), by2 = hy + R + 26;
      ctx.fillStyle = `rgba(215,242,255,${.5 + pulse * .4})`;
      ctx.beginPath();
      ctx.moveTo(bx2 - 9, by2 + 14); ctx.lineTo(bx2, by2 - 26 - i * 8); ctx.lineTo(bx2 + 9, by2 + 14);
      ctx.closePath(); ctx.fill();
    }
  }
  ctx.strokeStyle = `rgba(130,195,255,${.16 + pulse * .22})`; ctx.lineWidth = 2;
  for (let i = 1; i <= 5; i++) {
    const yy = hy + R + 26 + i * 54;
    if (yy > sy - 8) break;
    ctx.beginPath();
    ctx.moveTo(sx - W * .40 + i * 6, yy); ctx.lineTo(sx + W * .40 - i * 6, yy);
    ctx.stroke();
  }
  // 胸口熔冷的冰核（跟着身体，不跟着脑袋跑）
  const cyy = hy + R + 150;
  const core = ctx.createRadialGradient(sx, cyy, 4, sx, cyy, 64);
  core.addColorStop(0, `rgba(220,248,255,${.5 + pulse * .3})`);
  core.addColorStop(.45, `rgba(${pc},.38)`);
  core.addColorStop(1, 'transparent');
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = core; ctx.fillRect(sx - 80, cyy - 80, 160, 160);
  ctx.globalCompositeOperation = 'source-over';

  // 脖子：从当前头部接回肩膀；头砸下去时脖子会被拉长
  const shoulderY = e.headY - camera.y + R + 44;
  ctx.fillStyle = '#16233c';
  ctx.beginPath();
  ctx.moveTo(hx - R * .62, hy + R * .55);
  ctx.lineTo(hx + R * .62, hy + R * .55);
  ctx.lineTo(sx + W * .17, shoulderY);
  ctx.lineTo(sx - W * .17, shoulderY);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = `rgba(140,205,255,${.22 + pulse * .24})`; ctx.lineWidth = 2; ctx.stroke();

  // 手臂：一只垂在身侧，一只抬起来准备拍
  const raise = tele && e.decis === 'slap' ? 1.35 : 1;
  for (const s of [-1, 1]) {
    const ax = sx + s * W * .50, ay = hy + R + 66;
    ctx.strokeStyle = 'rgba(24,38,64,.96)'; ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.quadraticCurveTo(ax + s * 46, ay + (s > 0 ? 50 : 130 * raise), ax + s * 34, ay + (s > 0 ? 196 : 246 * raise));
    ctx.stroke();
    ctx.strokeStyle = `rgba(120,190,255,.18)`; ctx.lineWidth = 2;
    ctx.stroke();
    // 手掌
    const hxx = ax + s * 34, hyy = ay + (s > 0 ? 196 : 246 * raise);
    ctx.fillStyle = 'rgba(18,30,52,.95)';
    ctx.beginPath(); ctx.ellipse(hxx, hyy + 14, 40, 26, s * .2, 0, TAU); ctx.fill();
    ctx.strokeStyle = `rgba(${pc},${.35 + pulse * .3})`; ctx.lineWidth = 2; ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const fx0 = hxx + s * (-24 + i * 16), fy0 = hyy + 30;
      ctx.beginPath(); ctx.moveTo(fx0, fy0); ctx.lineTo(fx0 + s * 4, fy0 + 34); ctx.stroke();
    }
  }

  // 头（唯一有效命中点：外面套一圈提示光环，玩家一眼知道往这打）
  ctx.save();
  ctx.beginPath(); ctx.arc(hx, hy, R, 0, TAU);
  const hg = ctx.createRadialGradient(hx - R * .3, hy - R * .35, 6, hx, hy, R);
  hg.addColorStop(0, '#33547f'); hg.addColorStop(.62, '#1a2a46'); hg.addColorStop(1, '#0b1526');
  ctx.fillStyle = hg; ctx.fill();
  ctx.strokeStyle = `rgba(${pc},${.5 + pulse * .4})`; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.restore();
  // 面甲 + 双眼
  ctx.fillStyle = '#0a111d';
  ctx.beginPath(); ctx.ellipse(hx, hy + 12, R * .78, R * .52, 0, 0, TAU); ctx.fill();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of [-1, 1]) {
    const eg = ctx.createRadialGradient(hx + s * 17, hy - 4, 2, hx + s * 17, hy - 4, 24);
    eg.addColorStop(0, 'rgba(245,253,255,.95)'); eg.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = eg; ctx.fillRect(hx + s * 17 - 24, hy - 28, 48, 48);
  }
  ctx.fillStyle = '#eaf8ff';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(hx + s * 17, hy - 4, 7, 4.6, s * .18, 0, TAU); ctx.fill(); }
  // 嘴：一排冰牙（砸地时会张开）
  const jaw = windUp || e.slamT > .2 ? 1.4 : 1;
  ctx.fillStyle = 'rgba(200,240,255,.55)';
  for (let i = -3; i <= 3; i++) {
    const tx2 = hx + i * 11;
    ctx.beginPath();
    ctx.moveTo(tx2 - 4, hy + R * .42); ctx.lineTo(tx2, hy + R * .42 + 14 * jaw); ctx.lineTo(tx2 + 4, hy + R * .42);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // 三尖冰冠
  for (const [dx2, hh, wd] of [[-34, 52, 13], [0, 74, 16], [34, 52, 13]]) {
    const cTop = hy - R + 8;
    const cg2 = ctx.createLinearGradient(hx + dx2, cTop, hx + dx2, cTop - hh);
    cg2.addColorStop(0, 'rgba(110,190,255,.35)');
    cg2.addColorStop(1, `rgba(240,253,255,${.85 + pulse * .15})`);
    ctx.fillStyle = cg2;
    ctx.beginPath();
    ctx.moveTo(hx + dx2 - wd, cTop); ctx.lineTo(hx + dx2, cTop - hh); ctx.lineTo(hx + dx2 + wd, cTop);
    ctx.closePath(); ctx.fill();
  }
  // 「打头」提示圈：跟着头一起晃
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255,235,170,${.22 + pulse * .3})`; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.ellipse(hx, hy, R + 14, R + 14, 0, 0, TAU); ctx.stroke();
  ctx.globalCompositeOperation = 'source-over';

  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

// ── Boss 瞬移落点：「虚空裂隙」预警（地面符环 + 竖直光柱 + 悬空菱符），只画提示不动判定 ──
function drawVoidRift(x, y, rem) {
  const k = clamp(1 - rem / .9, 0, 1);          // 0 → 刚标记；1 → 即将落下
  const now = performance.now();
  const sc = 1 - .45 * k;                       // 光晕随倒计时收缩 1.0 → .55
  const al = .22 + .42 * k;                     // 透明度反向升高
  const flash = rem <= .15;                     // 最后 .15s 整体闪白紫一次
  ctx.save();
  // 地面光晕
  ctx.globalCompositeOperation = 'lighter';
  const rg = ctx.createRadialGradient(x, y, 1, x, y, 50 * sc + 6);
  rg.addColorStop(0, 'rgba(178,128,255,' + clamp(al * (flash ? 2.2 : 1), 0, 1) + ')');
  rg.addColorStop(.5, 'rgba(140,96,255,' + (al * .55) + ')');
  rg.addColorStop(1, 'rgba(70,32,170,0)');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.ellipse(x, y, 48 * sc, 48 * sc * .34, 0, 0, TAU); ctx.fill();
  // 两道反向旋转的符环（虚线段 + 4 个符文小点）
  const spin = now * (.0020 + .0060 * k);
  for (let r = 0; r < 2; r++) {
    const rad = (30 + r * 13) * sc;
    const a0 = r ? -spin * 1.6 : spin;
    ctx.strokeStyle = 'rgba(' + (r ? '150,120,255,' : '200,160,255,') + (al * (r ? .55 : .8)) + ')';
    ctx.lineWidth = 1.6;
    ctx.setLineDash(r ? [3, 6] : [7, 6]);
    ctx.beginPath(); ctx.ellipse(x, y, rad, rad * .34, a0, 0, TAU); ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < 4; i++) {
      const a = a0 * (r ? -1 : 1) * .5 + i * Math.PI / 2 + (r ? .6 : 0);
      ctx.fillStyle = 'rgba(226,200,255,' + (al * (r ? .65 : .95)) + ')';
      ctx.beginPath(); ctx.arc(x + Math.cos(a) * rad, y + Math.sin(a) * rad * .34, r ? 1.4 : 2, 0, TAU); ctx.fill();
    }
  }
  // 竖直锥形光柱：下宽上窄，顶部渐隐
  const colH = 96 + 18 * k, bw = 26 * sc + 8;
  const lg = ctx.createLinearGradient(x, y, x, y - colH);
  lg.addColorStop(0, 'rgba(170,110,255,' + (al * .78) + ')');
  lg.addColorStop(.45, 'rgba(140,80,240,' + (al * .45) + ')');
  lg.addColorStop(1, 'rgba(90,40,190,0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.moveTo(x - bw / 2, y); ctx.lineTo(x + bw / 2, y);
  ctx.lineTo(x + bw * .22, y - colH); ctx.lineTo(x - bw * .22, y - colH);
  ctx.closePath(); ctx.fill();
  // 柱内上浮的小光点（时间驱动，不随机 → 不抖）
  for (let i = 0; i < 8; i++) {
    const ph = (now * .00055 + i / 8) % 1;
    const fy = y - 4 - ph * (colH - 10);
    const fx = x + Math.sin(i * 2.1 + now * .0011) * (bw * .28);
    ctx.fillStyle = 'rgba(232,214,255,' + (.55 * Math.sin(ph * Math.PI)) + ')';
    ctx.beginPath(); ctx.arc(fx, fy, 1.5, 0, TAU); ctx.fill();
  }
  // 柱顶悬浮菱形符文（旋转 45° 的小方块 + 发光内芯），脉动缩放
  const dy = y - colH - 6, pu = .82 + .18 * Math.sin(now * .006);
  const s = 9 * pu;
  ctx.save();
  ctx.translate(x, dy); ctx.rotate(Math.PI / 4);
  ctx.strokeStyle = 'rgba(212,182,255,' + (.75 + .25 * pu) + ')'; ctx.lineWidth = 2;
  ctx.strokeRect(-s / 2, -s / 2, s, s);
  ctx.fillStyle = 'rgba(255,246,255,' + (.55 * pu) + ')';
  ctx.fillRect(-s / 6, -s / 6, s / 3, s / 3);
  ctx.restore();
  // 最后 .15s：整体闪白紫
  if (flash) {
    const f = clamp(rem / .15, 0, 1);
    const fg = ctx.createRadialGradient(x, y - 40, 1, x, y - 40, 70);
    fg.addColorStop(0, 'rgba(246,236,255,' + (.55 * f) + ')');
    fg.addColorStop(.6, 'rgba(196,150,255,' + (.35 * f) + ')');
    fg.addColorStop(1, 'rgba(140,90,255,0)');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(x, y - 30, 62, 66, 0, 0, TAU); ctx.fill();
  }
  // 小号半透明紫白提示字，贴在菱符上方
  ctx.globalCompositeOperation = 'source-over';
  ctx.textAlign = 'center'; ctx.font = '11px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(226,210,255,' + (.42 + .34 * k) + ')';
  ctx.fillText(T('瞬移落点', 'TELEPORT'), x, dy - 16);
  ctx.textAlign = 'left';
  ctx.restore();
}

// ── 出手预警：e.state==='tele' 时，把「这一招会打哪条线 / 哪片范围」提前画出来 ──
// 只画提示、不动任何判定数值；已经有 hazard 预警的招（web/beam/quake/rain/grid/nova/wall/pillar 等）不在这里重复画
const TELE_T = { charge: .50, slam: .72, dive: .40, barrage: .62, leap: .42, grab: .50, slide: .42,
  spit: .56, sweep: .78, blink: .44, bomb: .66, phase: .40, triple: .62, ringshot: .48, bash: .46,
  c_beam: .60, c_tether: .44, c_quake: .44, c_hook: .40, c_web: .50, c_spiral: .45, c_runes: .45,
  c_airburst: .45, c_prism: .45, slap: .55 };
function teleTotal(e) {
  if (e.decis === 'melee') return e.tele || .45;
  if (e.decis === 'shot') return (e.shot && e.shot.tele) || .45;
  return TELE_T[e.decis] || .45;
}
function drawTeleWarn(e) {
  if (e.dead || e.state !== 'tele' || !e.decis) return;
  const dec = e.decis, total = teleTotal(e);
  const k = clamp(1 - e.atkT / total, 0, 1);          // 0 → 刚要出手，1 → 即将落下
  const late = e.atkT <= .10;                        // 最后 0.1s：变亮红 + 抖一下
  const C = late ? '255,90,90' : (e.telc || '255,120,140');
  const sx = e.x - camera.x, sy = e.y - camera.y;
  const face = e.face >= 0 ? 1 : -1;
  const jx = late ? rand(-2.5, 2.5) : 0, jy = late ? rand(-1.5, 1.5) : 0;
  const px = (player.x - camera.x) + jx, py = (player.y - camera.y) + jy;

  const a = k => clamp(k, 0, 1);
  const wedge = (cx, cy, r, a0, a1, alpha) => {
    ctx.fillStyle = `rgba(${C},${alpha})`;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, Math.max(1, r), a0, a1); ctx.closePath(); ctx.fill();
  };
  const rect = (x, y, w, h2, alpha) => {
    ctx.fillStyle = `rgba(${C},${alpha})`; ctx.fillRect(x, y - h2 / 2, w, h2);
  };
  const disc = (cx, cy, r, alpha) => {
    ctx.fillStyle = `rgba(${C},${alpha})`;
    ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, r), Math.max(1, r * .38), 0, 0, TAU); ctx.fill();
  };
  const discRing = (cx, cy, r, lw, alpha) => {
    ctx.strokeStyle = `rgba(${C},${alpha})`; ctx.lineWidth = lw;
    ctx.beginPath(); ctx.ellipse(cx, cy, Math.max(1, r), Math.max(1, r * .38), 0, 0, TAU); ctx.stroke();
  };
  const dash = (x0, y0, x1, y1, lw, alpha, arr) => {
    ctx.strokeStyle = `rgba(${C},${alpha})`; ctx.lineWidth = lw;
    ctx.setLineDash(arr || [10, 8]);
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.setLineDash([]);
  };
  const arrow = (x, y, dir, size, alpha, rot) => {
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.fillStyle = `rgba(${C},${alpha})`;
    ctx.beginPath(); ctx.moveTo(dir * size, 0); ctx.lineTo(-dir * size * .68, -size * .68);
    ctx.lineTo(-dir * size * .68, size * .68); ctx.closePath(); ctx.fill(); ctx.restore();
  };
  const tag = (txt, x, y, alpha) => {
    ctx.textAlign = 'center'; ctx.font = '700 12px "Microsoft YaHei"';
    ctx.fillStyle = `rgba(${C},${alpha})`; ctx.fillText(txt, x, y); ctx.textAlign = 'left';
  };

  if (dec === 'c_hook') {
    // 钩爪：一条 470px 的虚线链道 + 上下各 96 的命中带（站在这条带里就会被钩）
    const hx0 = sx + face * 40, hy0 = sy - e.h * .55;
    const L = 470 * a(.12 + .88 * k);
    const bandTop = sy - 96;                       // 命中带只铺在地面以上，别糊到地下
    rect(face > 0 ? hx0 : hx0 - L, bandTop + 51, L, 102, .10 + .14 * k);
    dash(hx0, bandTop, hx0 + face * L, bandTop, 1.2, .16 + .22 * k, [6, 10]);   // 命中带上沿
    dash(hx0, sy, hx0 + face * L, sy, 1.2, .16 + .22 * k, [6, 10]);             // 命中带下沿（贴地）
    dash(hx0, hy0, hx0 + face * L, hy0, 2.6, .40 + .50 * k, [13, 8]);
    arrow(hx0 + face * (L + 6), hy0, face, 9, .55 + .45 * k);
    tag(T('钩', 'HOOK'), hx0 + face * Math.min(L + 26, 470 + 26), hy0 - 13, .6 + .4 * k);
    if (late) { ctx.fillStyle = 'rgba(255,90,90,.9)'; ctx.fillRect(hx0 + face * L - 1, hy0 - 6, 2, 12); }
  } else if (dec === 'shot') {
    // 远程：瞄准射线 + 准星圈（射线打到胸口高度，圈随进度收紧）
    const mx = sx + face * 22, my = sy - e.h * .6;
    const cy2 = (player.y - 44 - camera.y) + jy;
    const ang = Math.atan2(cy2 - my, px - mx);
    const len = Math.min(560, (e.shot && e.shot.range) || 560, Math.hypot(px - mx, cy2 - my) + 26);
    dash(mx, my, mx + Math.cos(ang) * len, my + Math.sin(ang) * len, 2, .28 + .34 * k);
    discRing(px, cy2, 30, 2, .40 + .40 * k);
    discRing(px, cy2, Math.max(6, 26 * (1 - k)), 2, .45 + .35 * k);
    ctx.strokeStyle = `rgba(${C},${.35 + .35 * k})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(px - 34, cy2); ctx.lineTo(px - 10, cy2);
    ctx.moveTo(px + 10, cy2); ctx.lineTo(px + 34, cy2);
    ctx.moveTo(px, cy2 - 34); ctx.lineTo(px, cy2 - 10);
    ctx.moveTo(px, cy2 + 10); ctx.lineTo(px, cy2 + 34); ctx.stroke();
  } else if (dec === 'barrage' || dec === 'spit' || dec === 'ringshot') {
    // 弹幕：把每一发的弹道先描一遍（扇形张开多少一眼就看得出）
    const sd = e.shot || { n: 3, spread: .3 };
    const n = Math.max(1, sd.n || 3), sp = sd.spread || .3;
    const mx = sx + face * 18, my = sy - e.h * .6;
    const ang = Math.atan2(py - my, px - mx);
    const len = (dec === 'spit' ? 190 : 430) * a(.25 + .75 * k);
    for (let i = 0; i < n; i++) {
      const an = ang + (dec === 'ringshot' ? (i / n) * TAU : (n > 1 ? (i - (n - 1) / 2) * sp : 0));
      dash(mx, my, mx + Math.cos(an) * len, my + Math.sin(an) * len, 1.6, .22 + .30 * k, [8, 9]);
    }
    discRing(px, py, 22, 1.6, .35 + .3 * k);
  } else if (dec === 'triple') {
    // 抛弹手三连抛：三发各画一条抛物线 + 落点圈（三处都得躲）
    const mx = sx + face * 14, my = sy - e.h * .9;
    for (let i = 0; i < 3; i++) {
      const tx = clamp(player.x + (i - 1) * 92, 50, ARENA.w - 50) - camera.x;
      const ty = topNear(clamp(player.x + (i - 1) * 92, 50, ARENA.w - 50), FLOOR + 30) - camera.y;
      ctx.strokeStyle = `rgba(${C},${.22 + .28 * k})`; ctx.lineWidth = 1.6; ctx.setLineDash([8, 9]);
      ctx.beginPath(); ctx.moveTo(mx, my);
      ctx.quadraticCurveTo((mx + tx) / 2, my - 210, mx + (tx - mx) * a(.2 + .8 * k), my + (ty - my) * a(.2 + .8 * k));
      ctx.stroke(); ctx.setLineDash([]);
      disc(tx, ty, 48, .10 + .12 * k); discRing(tx, ty, 48 + (1 - k) * 26, 1.6, .30 + .30 * k);
    }
  } else if (dec === 'sweep') {
    // 横扫：胸口高度的一条长光带，贴地一道就能看出要从哪边扫过来
    const dir = player.x >= e.x ? 1 : -1;
    const by = sy - e.h * .55, L = 540 * a(.2 + .8 * k);
    dash(sx + dir * 26, by, sx + dir * (26 + L), by, 3, .35 + .4 * k, [15, 9]);
    rect(dir > 0 ? sx + 26 : sx + 26 - L, by, L, 46, .10 + .12 * k);
    arrow(sx + dir * (26 + L + 8), by, dir, 9, .5 + .4 * k);
  } else if (dec === 'melee' || dec === 'lunge') {
    // 近战：身前的扇形（半径就是它的 reach），随进度长满
    const r = e.reach * a(.35 + .65 * k);
    const ang = Math.atan2((player.y - 44 - camera.y) - (sy - e.h * .5), px - sx);
    wedge(sx, sy - e.h * .5, r, ang - .78, ang + .78, .09 + .12 * k);
    discRing(sx, sy - e.h * .5, r, 1.8, .28 + .30 * k);
    disc(sx, sy, r * .85, .07 + .08 * k);
  } else if (dec === 'bash' || dec === 'charge' || dec === 'slide') {
    // 冲撞/滑铲：向前的窄长条 —— 站在这条条里就会被顶
    const L = (dec === 'charge' ? 250 : dec === 'bash' ? 130 : 140) * a(.25 + .75 * k);
    const h2 = dec === 'slide' ? 46 : 70;
    rect(face > 0 ? sx : sx - L, sy - e.h * .35, L, h2, .10 + .12 * k);
    dash(sx, sy - e.h * .35, sx + face * L, sy - e.h * .35, 2, .30 + .30 * k, [11, 8]);
    arrow(sx + face * (L + 6), sy - e.h * .35, face, 8, .45 + .35 * k);
  } else if (dec === 'slam' || dec === 'slap') {
    // 砸地/巨掌：落点圈 + 收缩环，砸中范围一眼可读
    const tx = clamp(player.x, 70, ARENA.w - 70) - camera.x;
    const ty = topNear(clamp(player.x, 70, ARENA.w - 70), FLOOR + 30) - camera.y;
    const r = dec === 'slam' ? 96 : 160;
    disc(tx, ty, r, .08 + .11 * k);
    discRing(tx, ty, r, 2, .30 + .35 * k);
    discRing(tx, ty, r * (1 - .45 * k), 2.4, .35 + .35 * k);
    if (dec === 'slap') {      // 巨掌是横扫，再补一条从身侧出发的窄带
      const dir = player.x >= e.x ? 1 : -1;
      rect(dir > 0 ? sx : sx - 420, sy - e.h * .42, 420, 52, .06 + .08 * k);
    }
  } else if (dec === 'dive' || dec === 'leap' || dec === 'bomb') {
    // 俯冲/扑咬/投弹：落点圈（锁的是你现在的站位，走开就躲掉）
    const tx = clamp(player.x, 56, ARENA.w - 56) - camera.x;
    const ty = topNear(clamp(player.x, 56, ARENA.w - 56), FLOOR + 20) - camera.y;
    disc(tx, ty, 58, .10 + .12 * k);
    discRing(tx, ty, 58, 2, .30 + .35 * k);
    discRing(tx, ty, 58 * (1 - .5 * k), 2, .30 + .30 * k);
    dash(sx, sy - e.h * .5, tx, ty - 6, 1.6, .20 + .25 * k, [9, 9]);
    arrow(tx, ty - 10, 1, 8, .45 + .4 * k, Math.PI / 2);
  } else if (dec === 'grab') {
    // 骨爪：身前一小片圆（爪亮出来后有 .09s 挪出去就躲掉）
    const gx = sx + face * 66, gy = sy - e.h * .5;
    disc(gx, gy, 86, .09 + .11 * k);
    discRing(gx, gy, 86, 2, .28 + .34 * k);
    arrow(gx + face * 30, gy, face, 9, .45 + .4 * k);
    tag(T('抓', 'GRAB'), gx, gy - 54, .3 + .3 * k);
  } else if (dec === 'c_quake') {
    // 双向地裂：左右两条贴地冲击，跳起来就能过
    for (const d of [-1, 1]) {
      rect(sx, sy - 12, d * 520 * a(.15 + .85 * k), 40, .08 + .10 * k);
      dash(sx, sy - 12, sx + d * 520 * a(.15 + .85 * k), sy - 12, 2, .26 + .28 * k, [12, 9]);
    }
  } else if (dec === 'c_tether') {
    // 抽魂线：先虚一条连着你的线，跑远/打断它就落空
    dash(sx, sy - e.h * .55, px, py, 2, .22 + .26 * k, [10, 8]);
    discRing(px, py, 30 + (1 - k) * 18, 1.8, .28 + .30 * k);
  }
}

function drawEnemy(e) {
  const sx = e.x - camera.x + clamp((e.vx || 0) * .01, -7, 7), sy = e.y - camera.y;

  //  空中怪的地面落点投影：飞在半空也能看清要砸哪儿，抬头就能躲
  if (e.state === 'leap') {
    const k = clamp(1 - Math.abs(e.y - e.homeY) / 300, .1, 1);
    const gx = e.x - camera.x, gy = e.homeY - camera.y;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255,180,110,${.08 + .14 * k})`;
    ctx.beginPath(); ctx.ellipse(gx, gy, 58 * (1.2 - .3 * k), 13, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = `rgba(255,210,155,${.26 + .34 * k})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(gx, gy, 68 * (1.3 - .52 * k), 17 * (1.3 - .52 * k), 0, 0, 6.2832); ctx.stroke();
    ctx.restore();
  }

  const tele = e.state === 'tele';
  const pulse = tele ? (.5 + .5 * Math.sin(performance.now() * .03)) : 0;
  let tint = e.k === 'caster' ? '180,120,255'
    : e.k === 'imp' ? '255,95,168'
    : e.k === 'wing' ? '200,140,255'
    : e.k === 'hex' ? '145,165,255'
    : e.k === 'skyshot' ? '150,212,255'
    : e.k === 'boss2' ? '170,220,255'
    : e.k === 'vigil' ? '160,205,255'
    : e.k === 'limb' ? '255,180,95'
    : e.k === 'bell' ? '255,208,115'
    : e.k === 'wraith' ? '175,230,255'
    : e.k === 'mortar' ? '255,165,90'
    : '255,60,80';
  if (tele && e.telc) tint = e.telc;
  // 陨星灼烧：身上一整片跳动的火舌（浇不灭，就一直在烧）
  if (e.burnT > 0) {
    const bk = clamp(e.burnT / 5.2, 0, 1);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let bi = 0; bi < 4; bi++) {
      const ph2 = performance.now() * .011 + bi * 1.7 + e.x * .02;
      const bx2 = sx + Math.sin(ph2) * e.w * .42;
      const by2 = sy - 4;
      const fh = (e.h * .58 + 18) * (bk * .7 + .4) * (.7 + .3 * Math.abs(Math.sin(ph2 * 1.3)));
      const lg2 = ctx.createLinearGradient(bx2, by2, bx2, by2 - fh);
      lg2.addColorStop(0, 'rgba(255,238,190,.9)');
      lg2.addColorStop(.45, 'rgba(255,135,45,.55)');
      lg2.addColorStop(1, 'rgba(255,60,10,0)');
      ctx.fillStyle = lg2;
      ctx.beginPath(); ctx.moveTo(bx2 - e.w * .24, by2);
      ctx.quadraticCurveTo(bx2, by2 - fh, bx2 + e.w * .24, by2); ctx.fill();
    }
    ctx.restore();
  }

  //  Boss 阶段光环：贴地一圈按阶段变色的符文环
  if (e.boss) {
    const ph = e.phase || 1;
    const pc = ph >= 3 ? '255,120,90' : ph >= 2 ? '255,80,110' : '255,160,170';
    const rr = e.w * .95 + Math.sin(performance.now() * .004) * 4;
    ctx.globalCompositeOperation = 'lighter';
    const rg0 = ctx.createRadialGradient(sx, sy, 6, sx, sy, rr);
    rg0.addColorStop(0, `rgba(${pc},.26)`); rg0.addColorStop(1, 'transparent');
    ctx.fillStyle = rg0; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
    ctx.strokeStyle = `rgba(${pc},${.3 + pulse * .3})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy, rr, rr * .34, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < ph; i++) {
      ctx.beginPath(); ctx.ellipse(sx, sy, rr - 10 - i * 9, (rr - 10 - i * 9) * .34, 0, 0, TAU); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  if (tele) {
    const rg = ctx.createRadialGradient(sx, sy - e.h * .5, 2, sx, sy - e.h * .5, e.reach * .8);
    rg.addColorStop(0, `rgba(${tint},${.16 + pulse * .26})`); rg.addColorStop(1, 'transparent');
    ctx.fillStyle = rg; ctx.fillRect(sx - e.reach, sy - e.h - e.reach, e.reach * 2, e.reach * 2 + e.h);
    // Boss 预警柱：从它脚下一直竖到镜头外，人在天空/高台也看得见（谁要挨打一目了然）
    if (e.boss || e.mini) {
      const bah = clamp((e.y - player.y) + 240, 360, 560);
      const bw = Math.max(e.reach * .44, 40);
      const bg = ctx.createLinearGradient(sx, sy, sx, sy - bah);
      bg.addColorStop(0, `rgba(${tint},${.22 + pulse * .26})`);
      bg.addColorStop(.5, `rgba(${tint},${.10 + pulse * .15})`);
      bg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(sx - bw, sy); ctx.lineTo(sx - bw * .55, sy - bah);
      ctx.lineTo(sx + bw * .55, sy - bah); ctx.lineTo(sx + bw, sy);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${.14 + pulse * .34})`; ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {                       // 往上跑的警示箭头
        const tt = ((e.t * 1.9 + i * .33) % 1);
        const ay = sy - tt * bah, aw = bw * (.62 - tt * .2);
        ctx.beginPath();
        ctx.moveTo(sx - aw, ay); ctx.lineTo(sx, ay - 13); ctx.lineTo(sx + aw, ay);
        ctx.stroke();
      }
    }
  }
  // 影子（飞行怪把影子打在它起飞的地面上，别糊在半空）
  const shy = e.fly ? (e.homeY - camera.y) : sy + 2;
  ctx.fillStyle = `rgba(0,0,0,${e.fly ? .35 : .5})`;
  ctx.beginPath(); ctx.ellipse(sx, shy, e.w * (e.fly ? .5 : .7), 6, 0, 0, TAU); ctx.fill();

  // 幽魂：身下一缕缕飘带（穿墙飘过来的时候一眼能认出来）
  if (e.ghost) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const sw = Math.sin(e.t * 3 + i * 1.6) * 8;
      const x0 = sx - e.w * .34 + i * e.w * .22;
      const lg = ctx.createLinearGradient(x0, sy - e.h * .5, x0, sy + 22);
      lg.addColorStop(0, `rgba(${tint},.32)`);
      lg.addColorStop(1, `rgba(${tint},0)`);
      ctx.strokeStyle = lg; ctx.lineWidth = 3 - i * .3;
      ctx.beginPath();
      ctx.moveTo(x0, sy - e.h * .45);
      ctx.quadraticCurveTo(x0 + sw, sy + 2, x0 - sw * .6, sy + 26 + i * 3);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // 骨翼：两片会扇的骨膜翼，攻前张开（幽魂只有飘带，不长翅膀）
  if (e.fly && !e.ghost) {
    const flap = Math.sin(e.t * 9) * .5 + .5;
    const open = tele ? 1.35 : 1;
    ctx.globalCompositeOperation = 'lighter';
    for (const s of [-1, 1]) {
      ctx.fillStyle = `rgba(${tint},.16)`;
      ctx.beginPath();
      ctx.moveTo(sx, sy - e.h * .72);
      ctx.quadraticCurveTo(sx + s * (34 + flap * 16) * open, sy - e.h * 1.25, sx + s * (58 + flap * 22) * open, sy - e.h * .34);
      ctx.quadraticCurveTo(sx + s * 28, sy - e.h * .52, sx, sy - e.h * .58);
      ctx.fill();
      ctx.strokeStyle = `rgba(${tint},.7)`; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx, sy - e.h * .72);
      ctx.quadraticCurveTo(sx + s * (34 + flap * 16) * open, sy - e.h * 1.25, sx + s * (58 + flap * 22) * open, sy - e.h * .34);
      ctx.stroke();
      // 翼骨
      for (let i = 1; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(sx + s * 4, sy - e.h * .68);
        ctx.lineTo(sx + s * (20 + i * 16) * open, sy - e.h * (.95 - i * .18));
        ctx.strokeStyle = `rgba(${tint},.35)`; ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // 浮空魔：脚下悬着一圈缓慢转动的法环 + 一束朝下的聚能光锥，蓄力时变亮
  if (e.sky) {
    const charge = e.state === 'tele' ? (.5 + .5 * Math.sin(performance.now() * .02)) : 0;
    ctx.globalCompositeOperation = 'lighter';
    const hr = e.w * 1.25;
    const hg2 = ctx.createLinearGradient(sx - hr, sy - 10, sx + hr, sy + 34);
    hg2.addColorStop(0, `rgba(${tint},0)`);
    hg2.addColorStop(.5, `rgba(${tint},${.22 + charge * .3})`);
    hg2.addColorStop(1, `rgba(${tint},0)`);
    ctx.strokeStyle = hg2; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(sx, sy + 12, hr, 7, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(sx, sy + 12, hr * .72, 4.6, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = performance.now() * .0011 + i / 4 * TAU;
      ctx.fillStyle = `rgba(${tint},${.5 + charge * .45})`;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * hr, sy + 12 + Math.sin(a) * 7, 2.2, 0, TAU); ctx.fill();
    }
    // 朝下的光锥（越接近出手越亮、越实）
    const w0 = 3 + charge * 6;
    const lg2 = ctx.createLinearGradient(sx, sy + 16, sx, sy + 66);
    lg2.addColorStop(0, `rgba(240,250,255,${.25 + charge * .55})`);
    lg2.addColorStop(1, `rgba(${tint},0)`);
    ctx.fillStyle = lg2;
    ctx.beginPath();
    ctx.moveTo(sx - w0, sy + 16); ctx.lineTo(sx + w0, sy + 16);
    ctx.lineTo(sx + w0 * 2.2, sy + 66); ctx.lineTo(sx - w0 * 2.2, sy + 66);
    ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  // 咒像：底下压一圈固定的暗紫法阵 + 身上的符文条
  if (e.turret) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${tint},${.28 + pulse * .4})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(sx, sy, e.w * 1.1, 9, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(sx, sy, e.w * .72, 6, 0, 0, TAU); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const a = performance.now() * .0009 + i / 5 * TAU;
      ctx.fillStyle = `rgba(${tint},.8)`;
      ctx.beginPath(); ctx.arc(sx + Math.cos(a) * e.w * 1.05, sy + Math.sin(a) * 8, 2.2, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  // 霜冠君主：披风 + 上挑的冰棱肩甲（画在身体前，先把轮廓撑起来）
  if (e.k === 'boss2') {
    ctx.fillStyle = 'rgba(8,12,26,.92)';
    ctx.beginPath();
    ctx.moveTo(sx - e.w * .40, sy - e.h * .66);
    ctx.lineTo(sx - e.w * .68, sy + 2);
    ctx.lineTo(sx + e.w * .68, sy + 2);
    ctx.lineTo(sx + e.w * .40, sy - e.h * .66);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(120,190,255,.3)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(150,215,255,.42)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(sx + s * e.w * .26, sy - e.h * .70);
      ctx.lineTo(sx + s * e.w * .66, sy - e.h * .97);
      ctx.lineTo(sx + s * e.w * .54, sy - e.h * .52);
      ctx.closePath(); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }

  const bgr = ctx.createLinearGradient(sx, sy - e.h, sx, sy);
  bgr.addColorStop(0, e.color);
  bgr.addColorStop(1, 'rgba(16,5,10,.92)');
  ctx.fillStyle = bgr;
  const bodyPath = () => {
    ctx.beginPath();
    ctx.moveTo(sx - e.w * .5, sy);
    ctx.lineTo(sx - e.w * .38, sy - e.h * .78);
    ctx.quadraticCurveTo(sx, sy - e.h - 6, sx + e.w * .38, sy - e.h * .78);
    ctx.lineTo(sx + e.w * .5, sy);
  };
  bodyPath(); ctx.fill();
  // 受击：叠加式白光，保留剪影轮廓（不再是实心白块）
  if (e.flash > 0) {
    const fk = Math.min(1, e.flash / .24);
    ctx.globalCompositeOperation = 'lighter';
    bodyPath();
    const fg = ctx.createLinearGradient(sx, sy - e.h, sx, sy);
    fg.addColorStop(0, `rgba(255,255,255,${.18 + fk * .52})`);
    fg.addColorStop(.6, `rgba(255,240,245,${.08 + fk * .36})`);
    fg.addColorStop(1, `rgba(255,190,210,${.03 + fk * .16})`);
    ctx.fillStyle = fg; ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.strokeStyle = e.flash > 0 ? 'rgba(255,240,246,.85)' : `rgba(${tint},${tele ? .35 + pulse * .45 : .26})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx - e.w * .5, sy);
  ctx.lineTo(sx - e.w * .38, sy - e.h * .78);
  ctx.quadraticCurveTo(sx, sy - e.h - 6, sx + e.w * .38, sy - e.h * .78);
  ctx.lineTo(sx + e.w * .5, sy);
  ctx.stroke();

  ctx.strokeStyle = e.flash > 0 ? 'rgba(255,225,230,.9)' : 'rgba(0,0,0,.5)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(sx - e.w * .3, sy - e.h * (.25 + i * .2));
    ctx.lineTo(sx + e.w * .3, sy - e.h * (.22 + i * .2));
    ctx.stroke();
  }
  if (e.k === 'vigil') {
    // 守夜人：面朝方向举着一面寒铁大盾（转背就是你要抓的空门）
    const fx2 = sx + e.face * e.w * .40, shW = e.w * .46, shH = e.h * .82;
    const sg = ctx.createLinearGradient(fx2 - shW, sy - e.h, fx2 + shW, sy);
    sg.addColorStop(0, 'rgba(38,58,94,.98)'); sg.addColorStop(.55, 'rgba(20,32,58,.98)'); sg.addColorStop(1, 'rgba(10,16,32,.98)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(fx2 - shW, sy - e.h * .94);
    ctx.lineTo(fx2 + shW, sy - e.h * .94);
    ctx.lineTo(fx2 + shW * .84, sy - e.h * .10);
    ctx.lineTo(fx2, sy + 3);
    ctx.lineTo(fx2 - shW * .84, sy - e.h * .10);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = `rgba(${tint},.75)`; ctx.lineWidth = 2; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(${tint},.95)`; ctx.lineWidth = 2.6;
    ctx.beginPath();                                    // 盾面十字徽
    ctx.moveTo(fx2 - shW * .52, sy - e.h * .72); ctx.lineTo(fx2 + shW * .52, sy - e.h * .72);
    ctx.moveTo(fx2, sy - e.h * .86); ctx.lineTo(fx2, sy - e.h * .16);
    ctx.stroke();
    ctx.strokeStyle = `rgba(200,235,255,${.35 + pulse * .5})`; ctx.lineWidth = 1.4;
    ctx.beginPath();                                    // 上沿一道寒光
    ctx.moveTo(fx2 - shW * .7, sy - e.h * .90); ctx.lineTo(fx2 + shW * .7, sy - e.h * .90); ctx.stroke();
    const gsh = ctx.createRadialGradient(fx2, sy - e.h * .55, 2, fx2, sy - e.h * .55, 46);
    gsh.addColorStop(0, `rgba(${tint},${.22 + pulse * .3})`); gsh.addColorStop(1, 'transparent');
    ctx.fillStyle = gsh; ctx.fillRect(fx2 - 46, sy - e.h * .55 - 46, 92, 92);
    ctx.globalCompositeOperation = 'source-over';
  }
  if (e.k === 'limb') {
    // 裂肢：四条节肢钩腿撑着地面爬 + 前面两只短螯
    ctx.strokeStyle = e.flash > 0 ? 'rgba(255,235,215,.95)' : `rgba(${tint},.8)`;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      const dir = i < 2 ? -1 : 1, k = i % 2;
      const bx2 = sx + dir * e.w * (.12 + k * .12);
      const spread = (14 + k * 13) * dir;
      const wob = Math.sin(e.t * 11 + i * 1.4) * 4;
      ctx.beginPath();
      ctx.moveTo(bx2, sy - e.h * .62);
      ctx.lineTo(bx2 + spread * .62 + wob, sy - e.h * 1.0);   // 抬起的膝关节
      ctx.lineTo(bx2 + spread, sy + 1);                        // 落地钩足
      ctx.stroke();
    }
    ctx.strokeStyle = e.flash > 0 ? 'rgba(255,225,200,.9)' : 'rgba(255,140,60,.85)';
    ctx.lineWidth = 2.2;
    for (const s2 of [-1, 1]) {                              // 两只朝前的短螯
      const mx = sx + e.face * e.w * .52, my = sy - e.h * .55;
      ctx.beginPath();
      ctx.moveTo(mx, my + 3 * s2);
      ctx.quadraticCurveTo(mx + e.face * 12, my + 6 * s2, mx + e.face * 17, my - 4 * s2);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, e.w * .62, 4.5, 0, 0, TAU); ctx.fill();
  }
  if (e.k === 'bell') {
    // 钟卫：身上扣着一口铜钟 —— 钟肩 + 钟口 + 会摆的钟舌
    const bTop = sy - e.h * 1.06, bW = e.w * .78;
    ctx.fillStyle = 'rgba(58,40,24,.55)';
    ctx.beginPath();
    ctx.moveTo(sx - bW * .5, sy - e.h * .14);
    ctx.quadraticCurveTo(sx - bW * .95, sy - e.h * .78, sx, bTop);
    ctx.quadraticCurveTo(sx + bW * .95, sy - e.h * .78, sx + bW * .5, sy - e.h * .14);
    ctx.lineTo(sx + bW * .62, sy - e.h * .12);
    ctx.lineTo(sx - bW * .62, sy - e.h * .12);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = e.flash > 0 ? 'rgba(255,240,200,.85)' : `rgba(${tint},.55)`; ctx.lineWidth = 1.7; ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const sw2 = Math.sin(e.t * 5.5) * 7;
    ctx.strokeStyle = `rgba(${tint},.75)`; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(sx, sy - e.h * .30); ctx.lineTo(sx + sw2, sy - e.h * .04); ctx.stroke();
    ctx.fillStyle = `rgba(${tint},${.75 + pulse * .25})`;
    ctx.beginPath(); ctx.arc(sx + sw2, sy - e.h * .01, 3.4, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  if (e.k === 'mortar') {
    // 抛弹手：背上一根上翘的抛筒，筒口一直冒着火星
    const a3 = -Math.PI * .34, x0 = sx + e.face * e.w * .1, y0 = sy - e.h * .42;
    const tL = 30, tW = 6;
    ctx.save(); ctx.translate(x0, y0); ctx.rotate(a3 * e.face + (e.face < 0 ? Math.PI : 0));
    ctx.fillStyle = 'rgba(24,16,10,.95)'; ctx.fillRect(-tW, -tL, tW * 2, tL);
    ctx.strokeStyle = e.flash > 0 ? 'rgba(255,235,210,.8)' : `rgba(${tint},.6)`; ctx.lineWidth = 1.6;
    ctx.strokeRect(-tW, -tL, tW * 2, tL);
    ctx.globalCompositeOperation = 'lighter';
    const mg = ctx.createRadialGradient(0, -tL, 1, 0, -tL, 13);
    mg.addColorStop(0, `rgba(255,220,150,${.55 + pulse * .4})`); mg.addColorStop(1, 'transparent');
    ctx.fillStyle = mg; ctx.fillRect(-13, -tL - 13, 26, 26);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
    for (let i = 0; i < 3; i++) {                    // 飘出来的烟
      const tt = (performance.now() * .0016 + i * .33) % 1;
      ctx.fillStyle = `rgba(190,150,110,${.22 * (1 - tt)})`;
      ctx.beginPath();
      ctx.arc(x0 + e.face * (6 + tt * 16), y0 - 18 - tt * 26, 3 + tt * 5, 0, TAU);
      ctx.fill();
    }
  }
  if (e.mini || e.k === 'warden' || e.k === 'oath' || e.k === 'golem'
    || e.k === 'frostfang' || e.k === 'brood' || e.k === 'ferryman') drawBossSigil(e, sx, sy, pulse);
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = e.glow;
  const ey = sy - e.h * .82;
  ctx.beginPath(); ctx.arc(sx + e.face * 4 - 4, ey, tele ? 3.6 : 2.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(sx + e.face * 4 + 4, ey, tele ? 3.6 : 2.2, 0, TAU); ctx.fill();
  const g2 = ctx.createRadialGradient(sx, ey, 2, sx, ey, 26);
  g2.addColorStop(0, `rgba(${tint},.3)`); g2.addColorStop(1, 'transparent');
  ctx.fillStyle = g2; ctx.fillRect(sx - 26, ey - 26, 52, 52);

  // 霜冠君主：头顶三尖冰冠 + 身周上浮的碎霜（阶段越高越亮）
  if (e.k === 'boss2') {
    const ph = e.phase || 1;
    const cTop = sy - e.h + 5, up = 17 + ph * 4;
    for (const [dx, hh, wd] of [[-17, up - 3, 7], [0, up + 9, 9], [17, up - 3, 7]]) {
      const cg2 = ctx.createLinearGradient(sx + dx, cTop, sx + dx, cTop - hh);
      cg2.addColorStop(0, 'rgba(110,190,255,.3)');
      cg2.addColorStop(1, `rgba(235,252,255,${.8 + pulse * .2})`);
      ctx.fillStyle = cg2;
      ctx.beginPath();
      ctx.moveTo(sx + dx - wd, cTop);
      ctx.lineTo(sx + dx, cTop - hh);
      ctx.lineTo(sx + dx + wd, cTop);
      ctx.closePath(); ctx.fill();
    }
    const cgl = ctx.createRadialGradient(sx, cTop, 2, sx, cTop, 40);
    cgl.addColorStop(0, `rgba(190,235,255,${.22 + pulse * .18})`); cgl.addColorStop(1, 'transparent');
    ctx.fillStyle = cgl; ctx.fillRect(sx - 40, cTop - 40, 80, 80);
    for (let i = 0; i < 7; i++) {
      const t2 = performance.now() * .0012 + i * .9;
      const span = e.h * 1.15;
      const fall = (t2 * 50 + i * 16) % span;
      ctx.fillStyle = `rgba(200,240,255,${.10 + .20 * (1 - fall / span)})`;
      ctx.beginPath();
      ctx.arc(sx + Math.sin(t2 * 1.6 + i) * e.w * .82, sy - e.h * .05 - fall, 2.1, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  // 只有普通怪在头顶画这一条血条；Boss（含 mini 小 Boss 与巨像）统一交给屏幕最顶部的 drawBossBar
  if (!e.boss && e.hp < e.maxhp) {
    const bw = 62, bh = 7;
    const hpr = clamp(e.hp / e.maxhp, 0, 1);
    const bx = sx - bw / 2, by = sy - e.h - 26;
    // 外框 + 底
    ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(bx - 2, by - 2, bw + 4, bh + 4);
    ctx.strokeStyle = 'rgba(255,170,190,.32)'; ctx.lineWidth = 1;
    ctx.strokeRect(bx - 1.5, by - 1.5, bw + 3, bh + 3);
    // 血条本体：低血变亮红
    const ebg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    if (hpr < .3) { ebg.addColorStop(0, '#ff2f4d'); ebg.addColorStop(1, '#ffb0bb'); }
    else { ebg.addColorStop(0, '#a81b38'); ebg.addColorStop(1, '#ff6a83'); }
    ctx.fillStyle = ebg; ctx.fillRect(bx, by, bw * hpr, bh);
    ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(bx, by, bw * hpr, Math.max(1.5, bh * .3));
    // 刻度（每 25%）
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    for (let i = 1; i < 4; i++) ctx.fillRect(bx + bw * (i / 4) - .5, by, 1, bh);
    // 右上角挂一个数字，知道还剩多少
    ctx.fillStyle = 'rgba(255,230,236,.9)'; ctx.font = '700 10px "Microsoft YaHei"'; ctx.textAlign = 'left';
    ctx.fillText(Math.ceil(e.hp) + '/' + e.maxhp, bx, by - 5);
  }
}

// 小 Boss 的识别特征（盾 / 断剑 / 熔核 / 冰爪 / 三眼 / 兜帽提灯）
function drawBossSigil(e, sx, sy, pulse) {
  const f = e.face >= 0 ? 1 : -1, ph = e.phase || 1;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  if (e.k === 'warden') {
    // 塔盾（十字纹 + 边缘冷光）：挡在身前
    const cx = sx + f * (e.w * .46), cy = sy - e.h * .44;
    ctx.fillStyle = 'rgba(16,28,50,.95)';
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 36); ctx.lineTo(cx + 12, cy - 36);
    ctx.lineTo(cx + 14, cy + 12); ctx.lineTo(cx, cy + 32); ctx.lineTo(cx - 14, cy + 12);
    ctx.closePath(); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(150,215,255,${.40 + pulse * .35})`; ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = `rgba(205,240,255,${.55 + pulse * .2})`; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(cx, cy - 28); ctx.lineTo(cx, cy + 24); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - 9, cy - 8); ctx.lineTo(cx + 9, cy - 8); ctx.stroke();
    for (let i = 0; i < 3; i++) {                       // 盾面余烬
      ctx.fillStyle = `rgba(180,235,255,${.5 - i * .12})`;
      ctx.beginPath(); ctx.arc(cx - f * 2, cy - 20 + i * 14, 1.8, 0, TAU); ctx.fill();
    }
  } else if (e.k === 'oath') {
    // 断剑 + 背后红披风
    ctx.fillStyle = 'rgba(120,20,38,.55)';
    ctx.beginPath();
    ctx.moveTo(sx - f * (e.w * .3), sy - e.h * .72);
    ctx.quadraticCurveTo(sx - f * (e.w * 1.05), sy - e.h * .1, sx - f * (e.w * .52), sy + 2);
    ctx.lineTo(sx - f * (e.w * .18), sy - e.h * .5);
    ctx.closePath(); ctx.fill();
    const bx2 = sx + f * (e.w * .56), by2 = sy - e.h * .30;
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = `rgba(255,150,170,${.5 + pulse * .4})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(bx2, by2 + 26); ctx.lineTo(bx2 + f * 6, by2 - 22); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,240,245,.7)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(bx2 + f * 6, by2 - 22); ctx.lineTo(bx2 + f * 12, by2 - 34); ctx.stroke();
    // 断口
    ctx.strokeStyle = `rgba(255,120,140,${.7 + pulse * .3})`;
    ctx.beginPath(); ctx.moveTo(bx2 - 7, by2 + 2); ctx.lineTo(bx2 + 7, by2 - 4); ctx.stroke();
  } else if (e.k === 'golem') {
    // 胸口熔核 + 环绕碎石
    const cy = sy - e.h * .60;
    const core = ctx.createRadialGradient(sx, cy, 2, sx, cy, 30);
    core.addColorStop(0, `rgba(255,250,220,${.85 + pulse * .15})`);
    core.addColorStop(.35, `rgba(255,170,70,${.7 + pulse * .2})`);
    core.addColorStop(1, 'rgba(255,90,20,0)');
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = core; ctx.fillRect(sx - 30, cy - 30, 60, 60);
    ctx.fillStyle = 'rgba(255,240,200,.9)';
    ctx.beginPath(); ctx.arc(sx, cy, 6, 0, TAU); ctx.fill();
    for (let i = 0; i < 3; i++) {
      const a = performance.now() * .0016 + i * TAU / 3;
      const rx = sx + Math.cos(a) * (e.w * .95), ry = cy + Math.sin(a) * 20;
      ctx.fillStyle = 'rgba(70,40,28,.9)';
      ctx.beginPath(); ctx.moveTo(rx - 5, ry + 4); ctx.lineTo(rx + 1, ry - 7); ctx.lineTo(rx + 6, ry + 3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(255,150,70,.45)'; ctx.lineWidth = 1; ctx.stroke();
    }
  } else if (e.k === 'frostfang') {
    // 冰晶爪 + 兽耳
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const cxx = sx + f * (e.w * .32 + i * 9), cyy = sy - 2;
      const g4 = ctx.createLinearGradient(cxx, cyy, cxx + f * 14, cyy - 26);
      g4.addColorStop(0, `rgba(150,225,255,${.5 + pulse * .2})`);
      g4.addColorStop(1, 'rgba(255,255,255,.95)');
      ctx.fillStyle = g4;
      ctx.beginPath();
      ctx.moveTo(cxx - 3, cyy); ctx.lineTo(cxx + f * 13, cyy - 26); ctx.lineTo(cxx + 3, cyy);
      ctx.closePath(); ctx.fill();
    }
    for (const s of [-1, 1]) {                         // 兽耳
      const ex = sx + s * e.w * .30, ey = sy - e.h * .98;
      ctx.fillStyle = 'rgba(120,205,245,.85)';
      ctx.beginPath();
      ctx.moveTo(ex - 5, ey + 8); ctx.lineTo(ex + s * 4, ey - 16); ctx.lineTo(ex + 6, ey + 6);
      ctx.closePath(); ctx.fill();
    }
    for (let i = 0; i < 4; i++) {                      // 寒气
      const t2 = performance.now() * .001 + i * .7;
      ctx.fillStyle = `rgba(200,240,255,${.12 + .16 * Math.abs(Math.sin(t2))})`;
      ctx.beginPath(); ctx.arc(sx + f * (e.w * .5 + (i % 2) * 10) + Math.sin(t2) * 6, sy - e.h * (.3 + i * .14), 2.4, 0, TAU); ctx.fill();
    }
  } else if (e.k === 'brood') {
    // 三眼 + 触手
    ctx.globalCompositeOperation = 'lighter';
    const ey = sy - e.h * .82;
    for (const [dx, dy, rr, cc] of [[0, -7, 4.5, '255,120,230'], [-13, 2, 3, '205,150,255'], [13, 2, 3, '205,150,255']]) {
      const g5 = ctx.createRadialGradient(sx + dx, ey + dy, 1, sx + dx, ey + dy, rr * 4);
      g5.addColorStop(0, `rgba(${cc},${.9})`); g5.addColorStop(1, `rgba(${cc},0)`);
      ctx.fillStyle = g5; ctx.fillRect(sx + dx - rr * 4, ey + dy - rr * 4, rr * 8, rr * 8);
      ctx.fillStyle = 'rgba(255,240,255,.95)';
      ctx.beginPath(); ctx.arc(sx + dx, ey + dy, rr, 0, TAU); ctx.fill();
    }
    // Layered beetle wing cases with an inset metallic rim.
    ctx.globalCompositeOperation = 'source-over';
    for (const side of [-1, 1]) {
      ctx.save(); ctx.translate(sx, sy-e.h*.58); ctx.scale(side*e.w,e.h);
      ctx.fillStyle='#302942'; ctx.beginPath(); ctx.moveTo(.02,0);
      ctx.lineTo(.24,-.09); ctx.lineTo(.44,.04); ctx.lineTo(.39,.31);
      ctx.lineTo(.12,.43); ctx.lineTo(.02,.21); ctx.fill();
      ctx.fillStyle='#796783';ctx.beginPath();ctx.moveTo(.04,.01);ctx.lineTo(.24,-.09);
      ctx.lineTo(.44,.04);ctx.lineTo(.25,-.035);ctx.fill();ctx.restore();
    }
  } else if (e.k === 'ferryman') {
    // 兜帽 + 长杖提灯
    ctx.fillStyle = 'rgba(9,16,32,.95)';
    ctx.beginPath();
    ctx.moveTo(sx - e.w * .40, sy - e.h * .60);
    ctx.quadraticCurveTo(sx, sy - e.h * 1.12, sx + e.w * .40, sy - e.h * .60);
    ctx.quadraticCurveTo(sx, sy - e.h * .78, sx - e.w * .40, sy - e.h * .60);
    ctx.fill();
    const stx = sx - f * (e.w * .62), sy0 = sy, sy1 = sy - e.h * 1.05;
    ctx.strokeStyle = 'rgba(120,175,220,.65)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(stx, sy0); ctx.lineTo(stx + f * 4, sy1); ctx.stroke();
    ctx.globalCompositeOperation = 'lighter';
    const lx = stx + f * 4, ly = sy1 + 10;
    const lg5 = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24 * (1 + pulse * .2));
    lg5.addColorStop(0, 'rgba(255,240,190,.95)');
    lg5.addColorStop(.4, `rgba(255,200,110,${.6 + pulse * .2})`);
    lg5.addColorStop(1, 'rgba(255,170,60,0)');
    ctx.fillStyle = lg5; ctx.fillRect(lx - 26, ly - 26, 52, 52);
    for (let i = 0; i < 3; i++) {                       // 引魂残火
      const t2 = performance.now() * .0012 + i * 1.1;
      ctx.fillStyle = `rgba(160,215,255,${.2 + .2 * Math.abs(Math.sin(t2))})`;
      ctx.beginPath(); ctx.arc(lx + Math.sin(t2 * 2) * 14, ly + 6 + Math.cos(t2) * 10, 2, 0, TAU); ctx.fill();
    }
  }
  ctx.globalCompositeOperation = 'lighter';
  ctx.restore();
}

// 全屏招预警：四边内发光 + 中央大字（画面级，不受震屏/缩放影响）
function drawFsWarn() {
  if (fsT <= 0) return;
  const fade = Math.min(1, fsT / .55);
  const pulse = .55 + .45 * Math.sin(performance.now() * .022);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const tw = 30;
  const gt = ctx.createLinearGradient(0, 0, 0, tw);
  gt.addColorStop(0, `rgba(${fsC},${(.85 * fade)})`); gt.addColorStop(1, `rgba(${fsC},0)`);
  ctx.fillStyle = gt; ctx.fillRect(0, 0, VW, tw);
  const gb = ctx.createLinearGradient(0, VH, 0, VH - tw);
  gb.addColorStop(0, `rgba(${fsC},${(.85 * fade)})`); gb.addColorStop(1, `rgba(${fsC},0)`);
  ctx.fillStyle = gb; ctx.fillRect(0, VH - tw, VW, tw);
  const gl = ctx.createLinearGradient(0, 0, tw, 0);
  gl.addColorStop(0, `rgba(${fsC},${(.85 * fade)})`); gl.addColorStop(1, `rgba(${fsC},0)`);
  ctx.fillStyle = gl; ctx.fillRect(0, 0, tw, VH);
  const gr2 = ctx.createLinearGradient(VW, 0, VW - tw, 0);
  gr2.addColorStop(0, `rgba(${fsC},${(.85 * fade)})`); gr2.addColorStop(1, `rgba(${fsC},0)`);
  ctx.fillStyle = gr2; ctx.fillRect(VW - tw, 0, tw, VH);
  // 四角括号 + 中央文字
  ctx.strokeStyle = `rgba(255,255,255,${(.5 + pulse * .4) * fade})`; ctx.lineWidth = 3;
  const cl = 46;
  for (const [cx2, cy2, dx2, dy2] of [[10, 10, 1, 1], [VW - 10, 10, -1, 1], [10, VH - 10, 1, -1], [VW - 10, VH - 10, -1, -1]]) {
    ctx.beginPath();
    ctx.moveTo(cx2, cy2 + dy2 * cl); ctx.lineTo(cx2, cy2); ctx.lineTo(cx2 + dx2 * cl, cy2);
    ctx.stroke();
  }
  const txt = fsTxt, ty = 132;
  ctx.textAlign = 'center';
  ctx.font = '800 30px "Microsoft YaHei"';
  ctx.fillStyle = `rgba(${fsC},${(.35 + pulse * .25) * fade})`;
  ctx.fillText(txt, VW / 2 + 2, ty + 2);
  ctx.fillStyle = `rgba(255,245,250,${(.75 + pulse * .25) * fade})`;
  ctx.fillText(txt, VW / 2, ty);
  ctx.font = '600 13px "Microsoft YaHei"';
  ctx.fillStyle = `rgba(255,235,245,${.6 * fade})`;
  ctx.fillText('WARNING · 全屏攻击', VW / 2, ty - 30);
  ctx.textAlign = 'left';
  ctx.restore();
}

// 技能特效整体缩放：只改画面尺寸，不改命中判定（设置里可切满级/标准/精简）
function drawFx() {
  const FXS = fxK();
  // 尸体残影：向下沉、横向压扁、逐渐透明
  for (const c of corpses) {
    const k = clamp(c.t / c.life, 0, 1);
    const a = Math.pow(1 - k, 1.35);
    const sx = c.x - camera.x, base = c.y - camera.y - c.sink * ease(k) * .5;
    const sq = 1 - .3 * ease(k);
    const hh = c.h * sq, ww = c.w * (1 + .22 * ease(k));
    ctx.globalAlpha = a * .92;
    const cg = ctx.createLinearGradient(sx, base - hh, sx, base);
    cg.addColorStop(0, c.c);
    cg.addColorStop(.55, `rgba(${c.tint},.45)`);
    cg.addColorStop(1, 'rgba(10,4,8,.96)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(sx - ww * .5, base);
    ctx.lineTo(sx - ww * .38, base - hh * .78);
    ctx.quadraticCurveTo(sx, base - hh - 4, sx + ww * .38, base - hh * .78);
    ctx.lineTo(sx + ww * .5, base);
    ctx.closePath(); ctx.fill();
    // 刚死的 0.3s：边缘还带一层白，像身体还在发光
    // 轮廓：常亮一层魂色描边，刚死的 0.3s 再叠白
    ctx.globalAlpha = a * .4;
    ctx.strokeStyle = `rgb(${c.tint})`; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(sx - ww * .5, base);
    ctx.lineTo(sx - ww * .38, base - hh * .78);
    ctx.quadraticCurveTo(sx, base - hh - 4, sx + ww * .38, base - hh * .78);
    ctx.lineTo(sx + ww * .5, base);
    ctx.stroke();
    if (c.t < .3) {
      ctx.globalAlpha = (1 - c.t / .3) * .8;
      ctx.strokeStyle = 'rgba(255,245,248,.9)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - ww * .5, base);
      ctx.lineTo(sx - ww * .38, base - hh * .78);
      ctx.quadraticCurveTo(sx, base - hh - 4, sx + ww * .38, base - hh * .78);
      ctx.lineTo(sx + ww * .5, base);
      ctx.stroke();
    }
    // 魂气：一小团从胸口往上飘
    if (c.t < c.life * .8) {
      ctx.globalAlpha = a * .55;
      ctx.globalCompositeOperation = 'lighter';
      const sy = base - hh - 6 - k * 34;
      const gg = ctx.createRadialGradient(sx, sy, 1, sx, sy, 12);
      gg.addColorStop(0, `rgba(${c.tint},.85)`);
      gg.addColorStop(1, 'transparent');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(sx, sy, 12, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }
    ctx.globalAlpha = 1;
  }
  ctx.globalCompositeOperation = 'lighter';
  // 斩击弧（按瞄准角度旋转）
  for (const a of arcs) {
    const k = a.t / a.life, fade = 1 - k;
    const r = a.r * FXS * (0.72 + 0.28 * ease(k));
    const w = a.w * FXS;
    ctx.save();
    ctx.translate(a.x - camera.x, a.y - camera.y);
    ctx.rotate(a.ang);
    const grd = ctx.createLinearGradient(0, 0, r, 0);
    grd.addColorStop(0, `rgba(${a.c},0)`);
    grd.addColorStop(.55, `rgba(${a.c},${.4 * fade})`);
    grd.addColorStop(1, `rgba(${a.c},0)`);
    ctx.strokeStyle = grd; ctx.lineWidth = w * (0.4 + fade * 0.9);
    ctx.beginPath(); ctx.arc(0, 0, r, -a.spread / 2, a.spread / 2); ctx.stroke();
    ctx.strokeStyle = `rgba(255,255,255,${.62 * fade})`; ctx.lineWidth = w * .2;
    ctx.beginPath(); ctx.arc(0, 0, r * .96, -a.spread / 2 * .96, a.spread / 2 * .96); ctx.stroke();
    ctx.restore();
  }
  for (const r of rings) {
    const k = r.t / r.life, fade = 1 - k;
    const rad = lerp(r.r0, r.r1, ease(k)) * FXS;
    ctx.strokeStyle = `rgba(${r.c},${fade * .55})`;
    ctx.lineWidth = r.w * FXS * fade;
    ctx.beginPath(); ctx.arc(r.x - camera.x, r.y - camera.y, rad, 0, TAU); ctx.stroke();
  }
  for (const b of bolts) {
    const fade = 1 - b.t / b.life;
    ctx.lineWidth = b.w * 1.4 * FXS * fade + .6;
    ctx.strokeStyle = `rgba(${b.c},${fade})`;
    ctx.beginPath();
    b.pts.forEach((p, i) => i ? ctx.lineTo(p[0] - camera.x, p[1] - camera.y) : ctx.moveTo(p[0] - camera.x, p[1] - camera.y));
    ctx.stroke();
    ctx.lineWidth = 1; ctx.strokeStyle = `rgba(255,255,255,${fade})`; ctx.stroke();
  }
  for (const b of blades) {
    const k = b.t / b.life, fade = 1 - k;
    const sx = b.x - camera.x, sy = b.y - camera.y;
    const ang = b.ang !== undefined ? b.ang : Math.atan2(b.vy, b.vx);
    const col = b.kind === 'blood' ? '255,45,70'
      : b.kind === 'rift' ? '255,150,175'
      : b.kind === 'frost' ? '175,230,255'
      : b.kind === 'ice' ? '150,215,255'
      : b.kind === 'flame' ? '255,150,70'
      : b.kind === 'dark' ? '165,110,255'
      : b.kind === 'oath' ? '255,150,175'
      : b.side === 'e' ? '255,105,135'
      : b.kind === 'spirit' ? '150,225,255'
      : '200,240,255';

    // 玩家的投射物都带一圈柔光，飞行时更"烧"画面
    if (b.side === 'p') {
      const R2 = b.r * 2.1 * FXS;
      const halo = ctx.createRadialGradient(sx, sy, 1, sx, sy, R2);
      halo.addColorStop(0, `rgba(${col},${fade * .22})`);
      halo.addColorStop(.55, `rgba(${col},${fade * .08})`);
      halo.addColorStop(1, 'transparent');
      ctx.fillStyle = halo; ctx.fillRect(sx - R2, sy - R2, R2 * 2, R2 * 2);
    }

    // 拖尾光带（所有投射物）
    if (b.tail && b.tail.length > 2) {
      ctx.lineCap = 'round';
      for (let i = 1; i < b.tail.length; i++) {
        const t0 = i / b.tail.length;
        ctx.strokeStyle = `rgba(${col},${fade * .3 * t0})`;
        ctx.lineWidth = b.r * .24 * FXS * t0;
        ctx.beginPath();
        ctx.moveTo(b.tail[i - 1].x - camera.x, b.tail[i - 1].y - camera.y);
        ctx.lineTo(b.tail[i].x - camera.x, b.tail[i].y - camera.y);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
    }

    if (b.kind === 'bone' || b.kind === 'dart' || b.kind === 'spark') {
      // 敌方弹丸：发光球 + 尖刺 + 短拖尾
      const rr = 14;
      const gg = ctx.createRadialGradient(sx, sy, 1, sx, sy, rr);
      gg.addColorStop(0, `rgba(255,235,240,${fade})`);
      gg.addColorStop(.4, `rgba(${col},${fade * .95})`);
      gg.addColorStop(1, 'transparent');
      ctx.fillStyle = gg; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
      ctx.fillStyle = `rgba(255,245,250,${fade})`;
      ctx.beginPath();
      ctx.moveTo(12, 0); ctx.lineTo(0, -5); ctx.lineTo(-8, 0); ctx.lineTo(0, 5); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (b.kind === 'bolt' || b.kind === 'orb' || b.kind === 'meteor') {
      const rr = b.kind === 'meteor' ? 26 : 20;
      const g = ctx.createRadialGradient(sx, sy, 1, sx, sy, rr);
      g.addColorStop(0, `rgba(255,225,240,${fade})`);
      g.addColorStop(.45, `rgba(${col},${fade * .85})`);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.fillRect(sx - rr, sy - rr, rr * 2, rr * 2);
      ctx.fillStyle = `rgba(255,245,250,${fade})`;
      ctx.beginPath(); ctx.arc(sx, sy, b.kind === 'meteor' ? 11 : 6.5, 0, TAU); ctx.fill();
    } else if (b.kind === 'shock') {
      // 地面冲击波：半月形贴地
      ctx.save(); ctx.translate(sx, sy);
      ctx.strokeStyle = `rgba(${col},${fade * .8})`; ctx.lineWidth = 5 * FXS * fade + 1;
      ctx.beginPath(); ctx.ellipse(0, 0, b.r * 1.25, b.r * .6, 0, Math.PI, TAU); ctx.stroke();
      ctx.restore();
    } else if (b.kind === 'arrow') {
      // 能量箭：外发光 + 尖头 + 侧鳍
      const R = 26 * FXS;
      const gg = ctx.createRadialGradient(sx, sy, 1, sx, sy, R);
      gg.addColorStop(0, `rgba(${col},${fade * .55})`); gg.addColorStop(1, 'transparent');
      ctx.fillStyle = gg; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.scale(FXS, FXS);
      const lg = ctx.createLinearGradient(-52, 0, 12, 0);
      lg.addColorStop(0, `rgba(${col},0)`);
      lg.addColorStop(.55, `rgba(${col},${fade * .9})`);
      lg.addColorStop(1, `rgba(255,255,255,${fade})`);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(-52, 0); ctx.lineTo(-8, -3.4); ctx.lineTo(10, -2.6);
      ctx.lineTo(10, 2.6); ctx.lineTo(-8, 3.4); ctx.closePath(); ctx.fill();
      // 箭头
      ctx.fillStyle = `rgba(255,255,255,${fade})`;
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(8, -8); ctx.lineTo(8, 8); ctx.closePath(); ctx.fill();
      // 侧鳍
      ctx.fillStyle = `rgba(${col},${fade * .8})`;
      ctx.beginPath(); ctx.moveTo(2, -3); ctx.lineTo(-14, -11); ctx.lineTo(-6, -3); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(2, 3); ctx.lineTo(-14, 11); ctx.lineTo(-6, 3); ctx.closePath(); ctx.fill();
      ctx.restore();
    } else if (b.kind === 'oath') {
      // 叛誓锁敌弹：赤红矛芯 + 一圈转动的金环，「被它盯上了」的感觉
      const R = 32 * FXS;
      const gg4 = ctx.createRadialGradient(sx, sy, 1, sx, sy, R);
      gg4.addColorStop(0, `rgba(255,246,232,${fade})`);
      gg4.addColorStop(.38, `rgba(${col},${fade * .92})`);
      gg4.addColorStop(1, 'rgba(255,90,120,0)');
      ctx.fillStyle = gg4; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.scale(FXS, FXS);
      ctx.fillStyle = `rgba(${col},${fade * .9})`;
      ctx.beginPath(); ctx.moveTo(-2, -6); ctx.lineTo(-32, -2); ctx.lineTo(-32, 2); ctx.lineTo(-2, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,240,216,${fade})`;
      ctx.beginPath(); ctx.moveTo(24, 0); ctx.lineTo(-2, -7); ctx.lineTo(-14, 0); ctx.lineTo(-2, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.strokeStyle = `rgba(255,214,150,${fade * .85})`;
      ctx.lineWidth = 2 * FXS;
      ctx.beginPath(); ctx.arc(sx, sy, 15 * FXS, b.t * 9, b.t * 9 + Math.PI * 1.3); ctx.stroke();
      ctx.lineWidth = 1;
    } else if (b.kind === 'frost') {
      // 霜矛：长锥冰枪 + 碎冰棱
      const R = 34 * FXS;
      const gg = ctx.createRadialGradient(sx, sy, 1, sx, sy, R);
      gg.addColorStop(0, `rgba(${col},${fade * .6})`); gg.addColorStop(1, 'transparent');
      ctx.fillStyle = gg; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.scale(FXS, FXS);
      const lg2 = ctx.createLinearGradient(-84, 0, 26, 0);
      lg2.addColorStop(0, `rgba(${col},0)`);
      lg2.addColorStop(.5, `rgba(${col},${fade * .8})`);
      lg2.addColorStop(1, `rgba(255,255,255,${fade})`);
      ctx.fillStyle = lg2;
      ctx.beginPath();
      ctx.moveTo(38, 0); ctx.lineTo(-2, -9); ctx.lineTo(-84, -2.5);
      ctx.lineTo(-84, 2.5); ctx.lineTo(-2, 9); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${fade * .9})`;
      ctx.beginPath(); ctx.moveTo(34, 0); ctx.lineTo(4, -4); ctx.lineTo(4, 4); ctx.closePath(); ctx.fill();
      // 碎冰棱
      for (let i = 0; i < 3; i++) {
        const px2 = -20 - i * 22;
        ctx.fillStyle = `rgba(${col},${fade * .55})`;
        ctx.beginPath(); ctx.moveTo(px2 + 10, 0); ctx.lineTo(px2 - 8, -10 - i * 2); ctx.lineTo(px2 - 2, 0); ctx.closePath(); ctx.fill();
        ctx.beginPath(); ctx.moveTo(px2 + 10, 0); ctx.lineTo(px2 - 8, 10 + i * 2); ctx.lineTo(px2 - 2, 0); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    } else if (b.kind === 'flame') {
      // 火球：橙红光团 + 跳动火舌
      const R = 34 * FXS, pulse = 1 + Math.sin(b.t * 26) * .12;
      const g2 = ctx.createRadialGradient(sx, sy, 1, sx, sy, R * pulse);
      g2.addColorStop(0, `rgba(255,245,215,${fade})`);
      g2.addColorStop(.35, `rgba(${col},${fade * .95})`);
      g2.addColorStop(1, `rgba(255,90,30,0)`);
      ctx.fillStyle = g2; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang + Math.sin(b.t * 30) * .1);
      ctx.fillStyle = `rgba(255,220,160,${fade * .8})`;
      ctx.beginPath();
      ctx.moveTo(R * .55, 0); ctx.quadraticCurveTo(0, -R * .3, -R * .5, 0);
      ctx.quadraticCurveTo(0, R * .3, R * .55, 0); ctx.fill();
      ctx.restore();
    } else if (b.kind === 'dark') {
      // 暗弹：黑紫核心 + 外圈魔纹
      const R = 28 * FXS;
      const g3 = ctx.createRadialGradient(sx, sy, 1, sx, sy, R);
      g3.addColorStop(0, `rgba(230,200,255,${fade})`);
      g3.addColorStop(.4, `rgba(${col},${fade * .9})`);
      g3.addColorStop(1, `rgba(60,20,110,0)`);
      ctx.fillStyle = g3; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(b.t * 9);
      ctx.strokeStyle = `rgba(215,180,255,${fade * .7})`; ctx.lineWidth = 2 * FXS;
      ctx.beginPath(); ctx.arc(0, 0, R * .55, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, R * .85, .6, 2.2); ctx.stroke();
      ctx.restore();
    } else if (b.kind === 'ice') {
      // 冰晶枪：六棱冰锥 + 寒气拖尾（Boss 二阶段的环形弹幕用）
      const R = 26 * FXS;
      const gg = ctx.createRadialGradient(sx, sy, 1, sx, sy, R);
      gg.addColorStop(0, `rgba(${col},${fade * .65})`); gg.addColorStop(1, 'transparent');
      ctx.fillStyle = gg; ctx.fillRect(sx - R, sy - R, R * 2, R * 2);
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.scale(FXS, FXS);
      ctx.fillStyle = `rgba(${col},${fade * .85})`;
      ctx.beginPath(); ctx.moveTo(22, 0); ctx.lineTo(-6, -8); ctx.lineTo(-14, 0); ctx.lineTo(-6, 8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(255,255,255,${fade})`;
      ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(2, -3.4); ctx.lineTo(2, 3.4); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(215,245,255,${fade * .8})`; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-34, -5); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(-30, 7); ctx.stroke();
      ctx.restore();
    } else if (b.kind === 'hand') {
      // 巨像巴掌：一只冰蓝大手贴着地面横扫，只能跳起来躲
      const dirS = b.vx >= 0 ? 1 : -1, S2 = 1.5 * FXS;
      const R3 = 118 * FXS;
      const g8 = ctx.createRadialGradient(sx, sy - 26, 6, sx, sy - 26, R3);
      g8.addColorStop(0, `rgba(210,242,255,${fade * .5})`);
      g8.addColorStop(.45, `rgba(150,205,255,${fade * .3})`);
      g8.addColorStop(1, 'transparent');
      ctx.fillStyle = g8; ctx.fillRect(sx - R3, sy - 26 - R3, R3 * 2, R3 * 2);
      ctx.save(); ctx.translate(sx, sy - 22); ctx.scale(dirS * S2, S2);
      // 手掌：深色掌心 + 冰蓝描边，才看得出是"手"而不是一团白光
      ctx.fillStyle = `rgba(40,74,120,${fade * .95})`;
      ctx.beginPath();
      ctx.moveTo(-30, -22); ctx.lineTo(26, -26); ctx.lineTo(38, 6);
      ctx.lineTo(6, 30); ctx.lineTo(-32, 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(200,240,255,${fade * .95})`; ctx.lineWidth = 2.6; ctx.stroke();
      // 四根手指（朝前）
      ctx.fillStyle = `rgba(52,92,146,${fade * .95})`;
      for (let i = 0; i < 4; i++) {
        const ty0 = -18 + i * 12;
        ctx.beginPath();
        ctx.moveTo(22, ty0); ctx.lineTo(56 + (i === 1 || i === 2 ? 8 : 0), ty0 - 4);
        ctx.lineTo(56, ty0 + 9); ctx.lineTo(22, ty0 + 11); ctx.closePath();
        ctx.fill(); ctx.stroke();
      }
      // 手腕残光
      ctx.strokeStyle = `rgba(150,215,255,${fade * .85})`; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-30, -18); ctx.lineTo(-64, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-30, 8); ctx.lineTo(-62, 14); ctx.stroke();
      // 掌心冰纹 + 中心一点白
      ctx.strokeStyle = `rgba(235,252,255,${fade})`; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(3, 3, 11, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-6, -6); ctx.lineTo(12, 12); ctx.moveTo(12, -8); ctx.lineTo(-6, 12); ctx.stroke();
      ctx.restore();
    } else if (b.kind === 'wall') {
      // 贴地冲击墙（全屏招）：一堵横扫全场的竖直能量墙，只能跳过去
      const hgt = 104 * FXS, wid = 20 * FXS;
      const lgw = ctx.createLinearGradient(sx, sy - hgt, sx, sy);
      lgw.addColorStop(0, `rgba(${col},0)`);
      lgw.addColorStop(.3, `rgba(${col},${fade * .5})`);
      lgw.addColorStop(.82, `rgba(${col},${fade * .9})`);
      lgw.addColorStop(1, `rgba(255,255,255,${fade})`);
      ctx.fillStyle = lgw; ctx.fillRect(sx - wid, sy - hgt, wid * 2, hgt);
      // 内芯白光 + 顶部锯齿
      ctx.fillStyle = `rgba(255,255,255,${fade * .8})`;
      ctx.fillRect(sx - wid * .3, sy - hgt * .86, wid * .6, hgt * .86);
      ctx.strokeStyle = `rgba(${col},${fade * .85})`; ctx.lineWidth = 2 * FXS;
      for (let i = 0; i < 4; i++) {
        const yy = sy - hgt * (.2 + i * .22);
        ctx.beginPath(); ctx.moveTo(sx - wid, yy); ctx.lineTo(sx, yy - 12); ctx.lineTo(sx + wid, yy); ctx.stroke();
      }
      // 地面碎石
      ctx.fillStyle = `rgba(${col},${fade * .55})`;
      ctx.beginPath(); ctx.ellipse(sx, sy, wid * 2.2, 7, 0, 0, TAU); ctx.fill();
    } else {
      const L = b.r * 1.5, W = b.r * .52;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang); ctx.scale(FXS, FXS);
      ctx.shadowColor = `rgba(${col},${fade})`; ctx.shadowBlur = 9;
      const lg = ctx.createLinearGradient(-L * .5, 0, L, 0);
      lg.addColorStop(0, `rgba(${col},${fade * .12})`);
      lg.addColorStop(.45, `rgba(${col},${fade * .85})`);
      lg.addColorStop(1, `rgba(255,255,255,${fade * .9})`);
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(-L * .55, 0);
      ctx.quadraticCurveTo(L * .1, -W, L, 0);          // 外弧
      ctx.quadraticCurveTo(L * .06, W * .16, -L * .55, 0); // 内凹（薄）
      ctx.closePath(); ctx.fill();
      // 高光内芯
      ctx.shadowBlur = 0;
      ctx.fillStyle = `rgba(255,255,255,${fade * .75})`;
      ctx.beginPath();
      ctx.moveTo(L * .05, 0);
      ctx.quadraticCurveTo(L * .5, -W * .35, L * .93, 0);
      ctx.quadraticCurveTo(L * .45, W * .05, L * .05, 0);
      ctx.fill();
      // 光晕尾焰
      const tg = ctx.createLinearGradient(-L * 1.5, 0, L * .2, 0);
      tg.addColorStop(0, 'transparent'); tg.addColorStop(1, `rgba(${col},${fade * .18})`);
      ctx.fillStyle = tg; ctx.fillRect(-L * 1.5, -W * .5, L * 1.7, W);
      ctx.restore();
    }
  }
  // 雷狱焦痕
  for (const s of scorches) {
    const a = Math.max(0, 1 - s.t / s.life);
    const rr = s.r * .7 * FXS;
    const g = ctx.createRadialGradient(s.x - camera.x, s.y - camera.y, 4, s.x - camera.x, s.y - camera.y, rr);
    g.addColorStop(0, `rgba(110,190,255,${a * .26})`); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.ellipse(s.x - camera.x, s.y - camera.y, rr, rr * .34, 0, 0, TAU); ctx.fill();
  }
  // 陨星地火：先把地面烧黑，再压一层跳动的橙焰
  for (const f of flames) {
    const fa = Math.max(0, 1 - f.t / f.life);
    const fx1 = f.x - camera.x, fy1 = f.y - camera.y;
    // 焦黑的地面（给火焰一个暗底，才看得出"烧"）
    const dg = ctx.createRadialGradient(fx1, fy1, 4, fx1, fy1, f.r * FXS);
    dg.addColorStop(0, `rgba(18,6,2,${.75 * (fa * .8 + .2)})`);
    dg.addColorStop(.7, `rgba(26,8,3,${.55 * (fa * .8 + .2)})`);
    dg.addColorStop(1, 'rgba(30,10,4,0)');
    ctx.fillStyle = dg;
    ctx.beginPath(); ctx.ellipse(fx1, fy1, f.r * FXS, f.r * .42 * FXS, 0, 0, TAU); ctx.fill();
    // 地面热光
    const fg = ctx.createRadialGradient(fx1, fy1, 6, fx1, fy1, f.r * .9 * FXS);
    fg.addColorStop(0, `rgba(255,170,90,${fa * .34})`);
    fg.addColorStop(.5, `rgba(255,90,25,${fa * .18})`);
    fg.addColorStop(1, 'transparent');
    ctx.fillStyle = fg;
    ctx.beginPath(); ctx.ellipse(fx1, fy1, f.r * .9 * FXS, f.r * .36 * FXS, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const nF = 28;
    for (let i = 0; i < nF; i++) {
      const ph = f.t * 8 + i * 1.9;
      // 内外两圈错开烧 + 稳定的伪随机尺寸，免得排成一排等高的火烛
      const ring = i % 2 ? .58 : .95;
      const rnd = Math.abs(Math.sin(i * 12.9898)) * .5 + Math.abs(Math.sin(i * 7.13)) * .5;
      const hx = f.x + Math.sin(ph * .7 + i * 2.3) * f.r * ring * .55 + ((i % 5) - 2) * f.r * .11;
      const hh = (14 + Math.abs(Math.sin(ph * 1.1 + i)) * (40 + rnd * 66) + rnd * 22) * (fa * .9 + .22);
      const wt = (8 + rnd * 14) * FXS;
      const px2 = hx - camera.x, py2 = f.y - camera.y + 4;
      drawFlame(px2, py2, hh * FXS, wt, ph, fa * (.6 + rnd * .3), Math.sin(ph * .9 + i * 2) * wt * 1.25);
    }
    // 火场里的亮点：一小撮往上飘的余烬，撒开了火才不"平"
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 14; i++) {
      const ph = f.t * 1.9 + i * 2.7;
      const ex = f.x + Math.sin(i * 4.1) * f.r * .9;
      const ey = f.y - ((ph * 56) % (52 + (i % 3) * 26));
      const er = (1.4 + (i % 3) * .8) * FXS;
      ctx.fillStyle = `rgba(255,${170 + (i % 4) * 20},110,${(fa * .8) * (1 - ((ph * 56) % 90) / 90)})`;
      ctx.beginPath(); ctx.arc(ex - camera.x, ey - camera.y, er, 0, TAU); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // 落点范围：不画任何圈线，用"烤红的地面 + 一圈窜起来的火苗 + 翻上来的浓烟"来说范围
  if (meteorMark) {
    const mm = meteorMark, mx = mm.x - camera.x, my = mm.y - camera.y;
    const mk = clamp(mm.t / mm.dur, 0, 1), mr = mm.r * FXS;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // 三团错开的热光，叠出"整片地面都烫"的感觉（不是规整圆环）
    for (let i = 0; i < 3; i++) {
      const ox = [0, -mr * .42, mr * .38][i], oy = [0, mr * .07, -mr * .05][i];
      const rgx = (mr * [1.02, .72, .66][i]) * (1 + Math.sin(mm.t * 12 + i) * .04);
      const gg = ctx.createRadialGradient(mx + ox, my + oy, 2, mx + ox, my + oy, rgx);
      gg.addColorStop(0, `rgba(255,150,70,${(.04 + mk * .14) * (i ? .7 : 1)})`);
      gg.addColorStop(.5, `rgba(255,80,25,${(.03 + mk * .11) * (i ? .6 : 1)})`);
      gg.addColorStop(1, 'rgba(255,50,10,0)');
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.ellipse(mx + ox, my + oy, rgx, rgx * .34, 0, 0, TAU); ctx.fill();
    }
    // 边缘一圈火舌：真的火苗在烧，看得出边界，又不是一条线
    ctx.globalCompositeOperation = 'source-over';
    const cg = ctx.createRadialGradient(mx, my, 4, mx, my, mr * 1.02);
    cg.addColorStop(0, `rgba(12,4,2,${.22 + mk * .3})`);
    cg.addColorStop(.72, `rgba(20,7,3,${.18 + mk * .26})`);
    cg.addColorStop(1, 'rgba(26,9,4,0)');
    ctx.fillStyle = cg;
    ctx.beginPath(); ctx.ellipse(mx, my, mr * 1.02, mr * .35, 0, 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'lighter';
    const nB = 30, spread = 1 + mk * .3;
    for (let i = 0; i < nB; i++) {
      // 位置错开一点，别排成一圈规矩的等距火烛
      const a = i / nB * TAU + mm.t * .35 + Math.sin(i * 3.1) * .12;
      const bx = mx + Math.cos(a) * mr * .95 * spread + Math.sin(i * 2.2) * 8;
      const by = my + Math.sin(a) * mr * .32 * spread + Math.cos(i * 1.7) * 5;
      const hh = (12 + Math.abs(Math.sin(mm.t * 13 + i * 2.1)) * (12 + mk * 24) + (i % 3) * 5) * FXS;
      const wt = (11 + (i % 3) * 7) * FXS;
      drawFlame(bx, by, hh, wt, mm.t * 5 + i * 1.7, .42 + mk * .3, Math.sin(mm.t * 7 + i * 2.4) * wt * 1.1);
    }
    ctx.restore();
  }
  // 下落的陨石本体：斜向浓烟尾 + 一条火焰粒子带 + 摩擦火星 + 空气撕裂 + 熔岩核
  for (const st of meteors) {
    const sx1 = st.x - camera.x, sy1 = st.y - camera.y, sr = st.r * FXS;
    const ca = Math.cos(st.ang), sa = Math.sin(st.ang);   // 入射方向（右下）
    const bx0 = -ca, by0 = -sa;                          // 尾巴方向（左上）
    const tail = 340 * FXS;
    // ① 烟尾：软烟贴图沿反向铺开，越远越大越淡（近岩核那几团更实，尾巴才接得住石头）
    for (let i = 13; i >= 0; i--) {
      const d = (i + 1) / 14;
      const jw = Math.sin(st.t * 9 + i * 2.1) * 18 * FXS * d;
      const x = sx1 + bx0 * tail * d - sa * jw;
      const y = sy1 + by0 * tail * d + ca * jw;
      const r = (30 + d * 88) * FXS;
      drawBlob(sprSmoke(), x, y, r, r * .9, 0, (1 - d) * .72 + .2, false);
    }
    // ①b 尾上甩出去的熔岩碎块：几片自己转的小三角，把烟尾"打毛"
    for (let i = 0; i < 9; i++) {
      const ph = (st.t * 1.7 + i / 9) % 1;
      const d = .1 + ph * .95;
      const jw = Math.sin(st.t * 13 + i * 2.7) * sr * 1.15 * d;
      const x = sx1 + bx0 * tail * d - sa * jw, y = sy1 + by0 * tail * d + ca * jw;
      const cs = (3 + (i % 3) * 2.2) * FXS * (1 - ph * .5);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ph * 9 + i);
      ctx.fillStyle = i % 2 ? '#2a1a12' : '#150d09';
      ctx.beginPath(); ctx.moveTo(0, -cs); ctx.lineTo(cs * .9, cs * .55); ctx.lineTo(-cs * .7, cs * .6); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(255,${120 + i * 8},60,${.5 * (1 - ph)})`; ctx.lineWidth = 1.2 * FXS; ctx.stroke();
      ctx.restore();
    }
    // ② 尾焰：分 5 段一路往尾巴拽出去的红色辉光，越远越窄越淡，把整条轨迹连成一道火尾
    for (let i = 0; i < 5; i++) {
      const d0 = .06 + i * .19;                 // 段位置：0.06 → 0.82
      const wRatio = 1.05 - i * .17;            // 越往后越细
      const al = (.62 - i * .09);
      drawBlob(sprFireRed(), sx1 + bx0 * tail * d0, sy1 + by0 * tail * d0,
        tail * .34 * wRatio, sr * (2.4 - i * .3), st.ang, al, true);
    }
    // ③ 火焰粒子带：50 颗沿尾巴递减的火团，密度够就自己连成一条火带
    //    （靠近岩核压暗，别把石头糊成一颗光球；外面几颗用偏红的贴图，避免叠在暗蓝背景上泛粉）
    for (let i = 0; i < 50; i++) {
      const d = (i + 1) / 50;
      const wob = Math.sin(st.t * 20 + i * 1.9) * sr * .62 * d;
      const x = sx1 + bx0 * tail * d - sa * wob;
      const y = sy1 + by0 * tail * d + ca * wob;
      const r = sr * (1.8 - d * 1.45) * (1 + Math.sin(st.t * 26 + i) * .18);
      const al = Math.pow(1 - d, 1.15) * .46 * (1 + Math.sin(st.t * 22 + i * 2.3) * .22);
      drawBlob(d < .1 ? sprFireMid() : sprFireRed(), x, y, r, r * .82, st.ang, al * (d < .1 ? .5 : 1), true);
    }
    // ④ 机身火团：一圈各自抖动的小软光斑，糊出"整颗石头在烧"的感觉
    for (let i = 0; i < 16; i++) {
      const a = i / 16 * TAU + st.t * 5 + Math.sin(i * 2.7) * .22;
      const rr = sr * (1.0 + Math.sin(st.t * 17 + i * 3.1) * .2);
      const x = sx1 + Math.cos(a) * rr, y = sy1 + Math.sin(a) * rr * .95;
      const r = sr * (.34 + Math.abs(Math.sin(st.t * 21 + i)) * .3);
      drawBlob(i % 3 === 0 ? sprFireHot() : sprFireMid(), x, y, r, r, 0, .5, true);
    }
    // ⑤ 摩擦火星：一串被风扯出来的短线，越远越细
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const ph = (st.t * 2.6 + i / 18) % 1;
      const d = .16 + ph * 1.0;
      const jw = Math.sin(st.t * 15 + i * 2.3) * sr * .9;
      const x0 = sx1 + bx0 * tail * d - sa * jw, y0 = sy1 + by0 * tail * d + ca * jw;
      const len = 28 * FXS * (1 - ph);
      ctx.strokeStyle = `rgba(255,${185 + Math.round(55 * (1 - ph))},${130 + Math.round(70 * (1 - ph))},${.6 * (1 - ph)})`;
      ctx.lineWidth = 2.4 * FXS * (1 - ph * .6);
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + bx0 * len, y0 + by0 * len); ctx.stroke();
    }
    // ⑥ 空气撕裂：两条很淡的长线，一闪就淡掉
    for (let i = 0; i < 2; i++) {
      const off = (i ? 1 : -1) * sr * 1.5;
      ctx.strokeStyle = `rgba(255,238,220,${.16 - i * .04})`;
      ctx.lineWidth = (7 - i * 3.5) * FXS;
      ctx.beginPath(); ctx.moveTo(sx1 - sa * off, sy1 + ca * off);
      ctx.lineTo(sx1 + bx0 * tail * .88 - sa * off * 2.1, sy1 + by0 * tail * .88 + ca * off * 2.1); ctx.stroke();
    }
    ctx.restore();
    // ⑦ 熔岩核：一块斜着飞的黑石，边缘烧红、缝里漏岩浆
    ctx.save(); ctx.translate(sx1, sy1); ctx.rotate(st.ang + st.t * 2.2);
    ctx.fillStyle = '#140a07';
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * TAU, rr3 = sr * (.92 + (i % 2 ? .16 : -.04));
      const px3 = Math.cos(a) * rr3, py3 = Math.sin(a) * rr3 * .9;
      if (i === 0) ctx.moveTo(px3, py3); else ctx.lineTo(px3, py3);
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(255,150,60,.95)'; ctx.lineWidth = 4 * FXS; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,205,120,.95)'; ctx.lineWidth = 2.2 * FXS;
    ctx.beginPath(); ctx.moveTo(-sr * .6, -sr * .26); ctx.lineTo(-sr * .12, sr * .06); ctx.lineTo(sr * .28, -sr * .3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, sr * .55); ctx.lineTo(sr * .2, -sr * .12); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-sr * .34, sr * .3); ctx.lineTo(-sr * .08, sr * .5); ctx.stroke();
    ctx.restore();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,240,200,.75)';
    ctx.beginPath(); ctx.arc(sx1, sy1, sr * .18 * (1 + Math.sin(st.t * 30) * .12), 0, TAU); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  // 烟先画、火后画：不然一层烟盖上去，爆炸就成了"一团灰土"，看不到火
  for (const pass of [1, 0]) {
  for (const p of parts) {
    if ((pass === 1) !== !!p.smoke) continue;
    const a = 1 - p.t / p.life;
    const px = p.x - camera.x, py = p.y - camera.y;
    if (p.bloom) {
      // 白热核心：径向炸开的光团
      const rr = p.r * (.55 + (1 - a) * 1.35) * FXS;
      const g = ctx.createRadialGradient(px, py, 1, px, py, rr);
      g.addColorStop(0, `rgba(255,255,255,${a * .95})`);
      g.addColorStop(.35, `rgba(${p.c},${a * .55})`);
      g.addColorStop(1, `rgba(${p.c},0)`);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      continue;
    }
    if (p.smoke) {
      // 烟团：松松垮垮的一团，越老越大越淡，叠在一起才有爆炸后的糊感
      const rr = p.r * (.8 + (1 - a) * 2.1) * FXS;
      const gs = ctx.createRadialGradient(px, py, 1, px, py, rr);
      gs.addColorStop(0, `rgba(${hexRgb(p.c)},${a * .34})`);
      gs.addColorStop(.55, `rgba(${hexRgb(p.c)},${a * .17})`);
      gs.addColorStop(1, `rgba(${hexRgb(p.c)},0)`);
      ctx.fillStyle = gs;
      ctx.beginPath(); ctx.arc(px, py, rr, 0, TAU); ctx.fill();
      continue;
    }
    if (p.add) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = a;
    if (p.streak) {
      // 拖尾火星：画成一小段流光
      const tx = px - p.vx * .022, ty = py - p.vy * .022;
      ctx.strokeStyle = p.c; ctx.lineWidth = p.r * .9 * FXS;
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(px, py); ctx.stroke();
    } else if (p.deb) {
      // 翻滚碎屑
      ctx.save(); ctx.translate(px, py); ctx.rotate(p.rot || 0);
      const s = p.r * 1.5 * FXS * (0.7 + a * .5);
      ctx.fillStyle = p.c; ctx.fillRect(-s * .5, -s * .3, s, s * .6);
      ctx.restore();
    } else if (p.shard) {
      // 石片：三角碎块 + 烧红的边，比小方块更像"砸开的外壳"
      ctx.save(); ctx.translate(px, py); ctx.rotate(p.rot || 0);
      const s = p.r * 1.35 * FXS * (0.75 + a * .4);
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * .82, s * .5); ctx.lineTo(-s * .66, s * .62);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(255,130,50,${a * .55})`; ctx.lineWidth = 1.4 * FXS; ctx.stroke();
      ctx.restore();
    } else {
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(px, py, p.r * .75 * FXS * (0.6 + a * .6), 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (p.add) ctx.globalCompositeOperation = 'source-over';
  }
  }
  // 危险柱（Boss 火柱 / 冰柱）：先预警圈，再立一柱
  // 锁定烧线：虚线期是一条往下跑的细虚线，烧起来是白芯彩边的实光
  for (const bm of beams) {
    const bx0 = bm.x0 - camera.x, by0 = bm.y0 - camera.y;
    const bx1 = bm.x1 - camera.x, by1 = bm.y1 - camera.y;
    ctx.lineCap = 'round';
    if (bm.t < bm.warm) {
      const chg = clamp(bm.t / bm.warm, 0, 1);
      ctx.save();
      ctx.setLineDash([14, 10]); ctx.lineDashOffset = -bm.t * 110;
      ctx.strokeStyle = `rgba(${bm.c},${.16 + .5 * chg})`;
      ctx.lineWidth = 1.6 + chg * 2.6;
      ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
      ctx.setLineDash([]); ctx.restore();
      for (const e2 of [[bx0, by0], [bx1, by1]]) {
        ctx.fillStyle = `rgba(255,244,244,${.22 + .5 * chg})`;
        ctx.beginPath(); ctx.arc(e2[0], e2[1], 4 + chg * 4, 0, TAU); ctx.fill();
      }
    } else {
      const k2 = clamp(1 - (bm.t - bm.warm) / Math.max(.01, bm.fire), 0, 1);
      const wbig = bm.w * (0.45 + k2 * 0.9);
      ctx.strokeStyle = `rgba(${bm.c},${.55 * k2})`; ctx.lineWidth = wbig;
      ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${.78 * k2})`; ctx.lineWidth = Math.max(2, wbig * .3);
      ctx.beginPath(); ctx.moveTo(bx0, by0); ctx.lineTo(bx1, by1); ctx.stroke();
    }
  }
  // 抽魂线：一条蛇形歪扭的线，血珠一路往它身上跑
  for (const th of tethers) {
    const tg = th.e;
    if (!tg || tg.dead) continue;
    const ax = tg.x - camera.x, ay = tg.y - tg.h * .55 - camera.y;
    const px2 = player.x - camera.x, py2 = player.y - 40 - camera.y;
    const nseg = 9, pts = [];
    for (let i = 0; i <= nseg; i++) {
      const tt = i / nseg, wav = Math.sin(tt * Math.PI);
      pts.push([lerp(ax, px2, tt) + Math.sin(th.t * 9 - i * .8) * 10 * wav,
        lerp(ay, py2, tt) + Math.cos(th.t * 7 + i) * 7 * wav]);
    }
    ctx.lineCap = 'round';
    ctx.strokeStyle = `rgba(${th.c},.55)`; ctx.lineWidth = 3.4;
    ctx.beginPath(); pts.forEach((pt, i) => i ? ctx.lineTo(pt[0], pt[1]) : ctx.moveTo(pt[0], pt[1])); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,236,246,.72)'; ctx.lineWidth = 1.2; ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const tt = ((th.t * 1.5 + i / 3) % 1);
      const pt = pts[Math.min(nseg, Math.floor(tt * nseg))];
      ctx.fillStyle = `rgba(255,120,150,${.45 + .4 * (1 - tt)})`;
      ctx.beginPath(); ctx.arc(pt[0], pt[1], 3.4, 0, TAU); ctx.fill();
    }
  }
  for (const h of hazards) {
    const sxh = h.x - camera.x, syh = h.y - camera.y;
    if (h.kind === 'mark') {
      // 俯冲准星：一圈实环 + 一圈虚线 + 十字，告诉你"它要落在这一格"，越接近落地越亮
      const k4 = clamp(h.t / h.life, 0, 1), puls = 1 + Math.sin(h.t * 18) * .08;
      const rr = h.w * (.55 + .45 * Math.min(1, h.t / h.tele)) * puls;
      ctx.strokeStyle = `rgba(${h.c},${.35 + .5 * k4})`; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(sxh, syh, rr, rr * .34, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([8, 8]);
      ctx.strokeStyle = `rgba(255,240,255,${.25 + .4 * k4})`;
      ctx.beginPath(); ctx.ellipse(sxh, syh, rr * .62, rr * .21, 0, 0, TAU); ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = `rgba(255,240,255,${.32 + .45 * k4})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(sxh - 11, syh); ctx.lineTo(sxh + 11, syh);
      ctx.moveTo(sxh, syh - 6); ctx.lineTo(sxh, syh + 6); ctx.stroke();
      continue;
    }
    if (h.kind === 'web') {
      // 粘网：一坨青蓝的胶 + 五道放射丝，踩上去只变慢、不扣血
      const k3 = clamp(h.t / h.tele, 0, 1), spin = performance.now() * .001;
      const rw = h.w * (h.t < h.tele ? .55 + .45 * k3 : 1) * (1 + Math.sin(spin * 6) * .05);
      ctx.fillStyle = `rgba(150,190,255,${.12 + .18 * k3})`;
      ctx.beginPath(); ctx.ellipse(sxh, syh, rw, rw * .34, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = `rgba(120,170,255,${.16 + .22 * k3})`;
      ctx.beginPath(); ctx.ellipse(sxh, syh - 6, rw * .7, rw * .24, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(205,230,255,${.32 + .38 * k3})`; ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        const a2 = i / 5 * TAU + spin;
        ctx.beginPath();
        ctx.moveTo(sxh, syh - 4);
        ctx.lineTo(sxh + Math.cos(a2) * rw * .8, syh - 4 + Math.sin(a2) * rw * .3);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(255,255,255,${.18 + .24 * k3})`;
      ctx.beginPath(); ctx.ellipse(sxh, syh - 9, rw * .28, rw * .09, 0, 0, TAU); ctx.fill();
      continue;
    }
    // ── 地面系（DLC 二期）：藤蔓 / 蔓沼 / 荆棘 —— 全从地里长出来，不是子弹 ──
    // 这三样按"格子"画：坐标取整成整数格（一格 3px），没有曲线、没有抗锯齿椭圆，
    // 跟本体像素密度一致；不然放到实机上就像贴上去的一块廉价贴图。
    if (h.kind === 'vine') {
      const C = 3;
      const k5 = clamp(h.t / h.tele, 0, 1), after = h.t >= h.tele;
      const bx = Math.round(sxh / C) * C, by = Math.round(syh / C) * C;
      const tn = performance.now() * .001;
      // 地面：台阶状土堆（边缘一格一格，不用 ellipse）
      const rw = Math.round(h.w * (after ? 1 : .55 + .45 * k5) * 2 / C) * C;
      ctx.fillStyle = `rgba(16,26,18,${.55 + .2 * k5})`;
      ctx.fillRect(bx - rw / 2 + C, by - C, rw - C * 2, C);
      ctx.fillRect(bx - rw / 2, by - C * 2, rw, C);
      ctx.fillStyle = `rgba(48,74,44,${.45 + .2 * k5})`;
      ctx.fillRect(bx - rw / 2 + C * 2, by - C * 3, rw - C * 4, C);
      if (after) {
        const grow = clamp((h.t - h.tele) / .2, 0, 1);
        const fade = clamp(1 - (h.t - h.tele - 1.9) / .75, 0, 1);
        const N = 5;
        for (let s = 0; s < N; s++) {
          const base = Math.round((s - (N - 1) / 2) * (h.w * .36));
          const tall = Math.max(1, Math.round((12 + (s % 3) * 5) * grow));
          const ph = s * 1.7;
          for (let i = 0; i < tall; i++) {
            // 像素摆动：整格跳，不做平滑正弦
            const off = base + Math.round(Math.sin(i * .5 + tn * 1.6 + ph) * 1.6) * C;
            const yy = by - C * (i + 1);
            ctx.fillStyle = `rgba(16,40,22,${.95 * fade})`;
            ctx.fillRect(bx + off - C, yy, C, C);
            ctx.fillStyle = `rgba(58,112,58,${.95 * fade})`;
            ctx.fillRect(bx + off, yy, C, C);
            ctx.fillStyle = `rgba(96,164,86,${.95 * fade})`;
            ctx.fillRect(bx + off + C, yy, C, C);
            if (i % 3 === 2) {
              ctx.fillStyle = `rgba(150,208,124,${.92 * fade})`;
              ctx.fillRect(bx + off + C, yy, C, C);
            }
          }
          // 叶子：2×3 格的像素叶，尖端缺一个角
          const tipOff = base + Math.round(Math.sin((tall - 1) * .5 + tn * 1.6 + ph) * 1.6) * C;
          const lx = bx + tipOff + (s % 2 ? C : -C * 2);
          const ly = by - C * Math.max(2, Math.round(tall * .62));
          ctx.fillStyle = `rgba(88,156,80,${.92 * fade})`;
          ctx.fillRect(lx, ly, C * 2, C);
          ctx.fillRect(lx, ly + C, C * 2, C);
          ctx.fillRect(lx + (s % 2 ? C : 0), ly + C * 2, C, C);
          ctx.fillStyle = `rgba(126,190,104,${.85 * fade})`;
          ctx.fillRect(lx + (s % 2 ? 0 : C), ly, C, C);
          // 梢头卷须：一格一格往上勾
          ctx.fillStyle = `rgba(120,186,100,${.88 * fade})`;
          const tx = bx + tipOff, ty = by - C * tall, sd = s % 2 ? 1 : -1;
          ctx.fillRect(tx + sd * C, ty - C, C, C);
          ctx.fillRect(tx + sd * C * 2, ty - C, C, C);
          ctx.fillRect(tx + sd * C * 2, ty - C * 2, C, C);
        }
        if (h.grabbed) {
          // 抓住脚：脚下一圈像素活扣（一格格拼的环，不是椭圆描边）
          const px2 = Math.round((player.x - camera.x) / C) * C, py2 = by - C * 2;
          const wob = Math.round(Math.sin(tn * 8)) * C;
          ctx.fillStyle = 'rgba(176,238,150,.95)';
          for (const s2 of [-7, -5, -3, 2, 4, 6]) ctx.fillRect(px2 + s2 * C + wob, py2, C, C);
          ctx.fillRect(px2 - C * 6 + wob, py2 + C, C, C); ctx.fillRect(px2 + C * 5 + wob, py2 + C, C, C);
          ctx.fillRect(px2 - C * 6 + wob, py2 - C, C, C); ctx.fillRect(px2 + C * 5 + wob, py2 - C, C, C);
        }
      }
      continue;
    }
    if (h.kind === 'bog') {
      const C = 3;
      const k5 = clamp(h.t / h.tele, 0, 1), after = h.t >= h.tele;
      const grow = after ? clamp(1 - (h.t - h.tele - (h.life - 1.1)) / 1.1, 0, 1) : 0;
      const kk = after ? grow : k5;
      const rr = Math.round(h.w * (after ? 1 : .5 + .5 * k5) / C) * C;
      const bx = Math.round(sxh / C) * C, by = Math.round(syh / C) * C;
      // 池子：8 行像素按椭圆宽度一层层堆，边缘是台阶不是圆弧
      const rows = 8;
      for (let i = 0; i < rows; i++) {
        const k8 = (i - (rows - 1) / 2) / (rows / 2);
        const w2 = Math.round(rr * Math.sqrt(Math.max(.05, 1 - k8 * k8 * .82)) / C) * C;
        const y = by - C * (rows - i);
        ctx.fillStyle = i < 2 ? `rgba(12,24,16,${.55 + .32 * kk})`
          : i < 5 ? `rgba(30,54,34,${.55 + .32 * kk})`
            : `rgba(46,76,44,${.5 + .3 * kk})`;
        ctx.fillRect(bx - w2, y, w2 * 2, C);
        if (i % 2) ctx.fillRect(bx - w2 - C, y, C, C);   // 参差毛边
        else ctx.fillRect(bx + w2, y, C, C);
      }
      // 水面：三排断开的像素纹在挪（满屏点阵会看着像砂纸）
      const ph = performance.now() * .0018;
      for (let i = 0; i < 3; i++) {
        const yy = by - C * (5 + i);
        const span = Math.round(rr * (.7 - i * .12) / C);
        const segLen = 5 - i, period = 9 - i * 2;
        const shift = Math.round(ph * (2 + i)) % period;
        for (let j = -span; j <= span; j++) {
          if ((((j + shift) % period) + period) % period >= segLen) continue;
          ctx.fillStyle = `rgba(150,214,132,${(.2 + .34 * grow) * (1 - i * .18)})`;
          ctx.fillRect(bx + j * C, yy, C, C);
        }
      }
      // 气泡：一格一格往上冒
      for (let i = 0; i < 4; i++) {
        const p2 = ((performance.now() * .00035 + i * .27) % 1);
        const bx2 = bx + Math.round(Math.sin(i * 2.3) * rr * .45 / C) * C;
        ctx.fillStyle = `rgba(180,226,158,${.65 * (1 - p2) * grow})`;
        ctx.fillRect(bx2, by - C * (rows + 1) - Math.round(p2 * 5) * C, C, C);
      }
      continue;
    }
    if (h.kind === 'thorn') {
      const C = 3;
      const pre2 = h.t < h.tele;
      const chg2 = pre2 ? clamp(h.t / h.tele, 0, 1) : 1;
      const out = pre2 ? 0 : clamp((h.t - h.tele) / .12, 0, 1);
      const fade = pre2 ? 1 : clamp(1 - (h.t - h.tele - .34) / .36, 0, 1);
      const bx = Math.round(sxh / C) * C, by = Math.round(syh / C) * C;
      const rw = Math.round(h.w * 2 / C) * C;
      // 土：像素台阶
      ctx.fillStyle = `rgba(22,18,14,${.5 + .3 * chg2})`;
      ctx.fillRect(bx - rw / 2 + C, by - C, rw - C * 2, C);
      ctx.fillRect(bx - rw / 2, by - C * 2, rw, C);
      if (pre2) {
        ctx.fillStyle = `rgba(150,190,130,${.2 + .3 * chg2})`;
        for (let j = -3; j <= 3; j++) ctx.fillRect(bx + j * C * 2, by - C * 2, C, C);
      } else {
        for (let i = 0; i < 7; i++) {
          const ox = Math.round((i - 3) * (h.w * .26) / C) * C;
          const hh = Math.round((11 + (i % 2) * 7) * out);
          for (let j = 0; j < hh; j++) {
            const wCells = Math.max(1, Math.round((hh - j) / 4));   // 台阶：越往上越细
            const yy = by - C * (j + 1);
            ctx.fillStyle = `rgba(40,52,34,${.95 * fade})`;
            ctx.fillRect(bx + ox - wCells * C, yy, wCells * C * 2, C);
            ctx.fillStyle = `rgba(232,246,214,${.9 * fade})`;
            ctx.fillRect(bx + ox, yy, C, C);
          }
        }
      }
      continue;
    }
    const pre = h.t < h.tele;
    const chg = pre ? clamp(h.t / h.tele, 0, 1) : 1;
    const k = pre ? 1 : clamp(1 - (h.t - h.tele) / Math.max(.01, h.life - h.tele), 0, 1);
    const col = h.c;
    ctx.strokeStyle = `rgba(${col},${pre ? .3 + .55 * chg : .7 * k})`;
    ctx.lineWidth = pre ? 2 + chg * 3 : 3;
    ctx.beginPath(); ctx.ellipse(sxh, syh, h.w * (pre ? .5 + .5 * chg : 1), h.w * .3, 0, 0, TAU); ctx.stroke();
    if (pre) {
      // 预警光柱：从地面一直拉到玩家头顶以上 —— 人在天上/高台上也一眼看见
      const tall = clamp((h.y - player.y) + 190, 320, 480);
      const wcol = h.w * .82;
      const lgw = ctx.createLinearGradient(sxh, syh, sxh, syh - tall);
      lgw.addColorStop(0, `rgba(${col},${.08 + .26 * chg})`);
      lgw.addColorStop(.55, `rgba(${col},${.04 + .15 * chg})`);
      lgw.addColorStop(.86, `rgba(255,240,245,${.03 + .10 * chg})`);
      lgw.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = lgw;
      ctx.beginPath();
      ctx.moveTo(sxh - wcol, syh);
      ctx.lineTo(sxh - wcol * .48, syh - tall);
      ctx.lineTo(sxh + wcol * .48, syh - tall);
      ctx.lineTo(sxh + wcol, syh);
      ctx.closePath(); ctx.fill();
      // 柱边两道往上跑的警示线
      ctx.strokeStyle = `rgba(${col},${.22 + .45 * chg})`; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sxh - wcol * .92, syh); ctx.lineTo(sxh - wcol * .44, syh - tall * .92);
      ctx.moveTo(sxh + wcol * .92, syh); ctx.lineTo(sxh + wcol * .44, syh - tall * .92);
      ctx.stroke();
      // 往上飘的楔形箭头（越接近落地跑得越快）
      const spd = 1.4 + chg * 2.6;
      for (let i = 0; i < 4; i++) {
        const tt = ((h.t * spd + i * .25) % 1);
        const ay = syh - tt * tall, aw = wcol * (.5 - tt * .18);
        ctx.fillStyle = `rgba(255,255,255,${(.10 + .55 * chg) * (1 - tt)})`;
        ctx.beginPath();
        ctx.moveTo(sxh - aw, ay); ctx.lineTo(sxh, ay - 12); ctx.lineTo(sxh + aw, ay);
        ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = `rgba(${col},${.08 + .2 * chg})`;
      ctx.beginPath(); ctx.ellipse(sxh, syh, h.w * .82, h.w * .24, 0, 0, TAU); ctx.fill();
    } else {
      const hh = 250;
      const lg = ctx.createLinearGradient(sxh, syh, sxh, syh - hh);
      lg.addColorStop(0, `rgba(255,252,240,${.85 * k})`);
      lg.addColorStop(.3, `rgba(${col},${.72 * k})`);
      lg.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = lg;
      const wb = h.w * (1 - .28 * (1 - k));
      ctx.beginPath();
      ctx.moveTo(sxh - wb * .55, syh);
      ctx.quadraticCurveTo(sxh - wb * .34, syh - hh * .55, sxh, syh - hh);
      ctx.quadraticCurveTo(sxh + wb * .34, syh - hh * .55, sxh + wb * .55, syh);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(255,255,255,${.5 * k})`; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sxh, syh); ctx.quadraticCurveTo(sxh + rand(-6, 6), syh - hh * .5, sxh + rand(-4, 4), syh - hh * .8);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';

  // 准星 & 瞄准线（iPad 触控模式没有鼠标：整段不画，改用自动瞄准）
  const ang = aimAngle();
  if (!ipadMode()) {
  if (settings.aimLine) {
    ctx.strokeStyle = 'rgba(150,215,255,.22)'; ctx.lineWidth = 1;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(player.x - camera.x, player.y - camera.y - 52);
    ctx.lineTo(mouse.x, mouse.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  const pulse = 1 + Math.sin(performance.now() * .008) * .12;
  ctx.strokeStyle = 'rgba(190,235,255,.9)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(mouse.x, mouse.y, 9 * pulse, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(mouse.x - 14, mouse.y); ctx.lineTo(mouse.x - 5, mouse.y);
  ctx.moveTo(mouse.x + 5, mouse.y); ctx.lineTo(mouse.x + 14, mouse.y);
  ctx.moveTo(mouse.x, mouse.y - 14); ctx.lineTo(mouse.x, mouse.y - 5);
  ctx.moveTo(mouse.x, mouse.y + 5); ctx.lineTo(mouse.x, mouse.y + 14);
  ctx.stroke();
  } else if (touchAim.has) {
    // iPad：手指按在战场上 —— 从人身上拉一条虚线到手指位置，末端一个圈（这就是这一刀/这一串子弹的方向）
    ctx.strokeStyle = 'rgba(150,215,255,.34)'; ctx.lineWidth = 1.2;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(player.x - camera.x, player.y - camera.y - 52);
    ctx.lineTo(touchAim.x - camera.x, touchAim.y - camera.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(200,240,255,.85)'; ctx.lineWidth = 1.6;
    const rr = 11 + Math.sin(performance.now() * .01) * 2;
    ctx.beginPath(); ctx.arc(touchAim.x - camera.x, touchAim.y - camera.y, rr, 0, TAU); ctx.stroke();
    // 已按住满 1 秒：进入「滑动式攻击」模式，画一圈会转的提示圈
    if (touchGesture.mode === 'swipe') {
      const gx = touchAim.x - camera.x, gy = touchAim.y - camera.y;
      const sw = Math.sin(performance.now() * .012);
      ctx.strokeStyle = 'rgba(255,215,140,.9)'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.arc(gx, gy, 22 + sw * 3, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,215,140,.55)'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = performance.now() * .006 + i * Math.PI / 2;
        ctx.beginPath();
        ctx.arc(gx, gy, 30, a - .5, a + .5);
        ctx.stroke();
      }
    }
  } else if (autoAim.has) {
    // iPad：没有准星，只给自动瞄准的目标套一个很淡的方框，让你知道这一下会打谁
    ctx.strokeStyle = 'rgba(160,225,255,.5)'; ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    const rr = 16 + Math.sin(performance.now() * .006) * 2;
    ctx.strokeRect(autoAim.x - camera.x - rr, autoAim.y - camera.y - rr, rr * 2, rr * 2);
    ctx.setLineDash([]);
  }

  for (const t of texts) {
    const a = 1 - t.t / t.life;
    // 出场 0.1s 内放大弹出，末尾缩小淡出
    const pop = t.t < .09 ? 1 + (1 - t.t / .09) * .55 : 1 + Math.max(0, (t.t - .09) * .25);
    ctx.save();
    ctx.globalAlpha = a;
    ctx.translate(t.x - camera.x, t.y - camera.y);
    ctx.scale(pop, pop);
    ctx.font = `900 ${Math.round(t.size * 1.15)}px "Microsoft YaHei"`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.fillText(t.s, 2, 3);
    ctx.shadowColor = t.c; ctx.shadowBlur = 12;
    ctx.fillStyle = t.c;
    ctx.fillText(t.s, 0, 0);
    ctx.shadowBlur = 0;
    ctx.restore();
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
}

// ── HUD ────────────────────────────────────────────────────────
let vignette = null;
function post() {
  if (!vignette) {
    vignette = ctx.createRadialGradient(VW / 2, VH / 2, VH * .35, VW / 2, VH / 2, VH * .95);
    vignette.addColorStop(0, 'transparent'); vignette.addColorStop(1, 'rgba(0,0,0,.78)');
  }
  ctx.fillStyle = vignette; ctx.fillRect(0, 0, VW, VH);
  const ck = chroma * shakeK();
  if (ck > .02) {
    ctx.globalCompositeOperation = 'screen';
    ctx.fillStyle = `rgba(255,40,80,${ck * .03})`; ctx.fillRect(-ck * 1.6, 0, VW, VH);
    ctx.fillStyle = `rgba(60,180,255,${ck * .03})`; ctx.fillRect(ck * 1.6, 0, VW, VH);
    ctx.globalCompositeOperation = 'source-over';
  }
  const fl = flash * Math.max(.3, shakeK());
  if (fl > .02) { ctx.fillStyle = `rgba(240,246,255,${Math.min(.1, fl * .2)})`; ctx.fillRect(0, 0, VW, VH); }
  if (player.hurtT > 0) {
    const a = player.hurtT / .35 * .5;
    const hg = ctx.createRadialGradient(VW / 2, VH / 2, VH * .3, VW / 2, VH / 2, VH * .9);
    hg.addColorStop(0, 'transparent'); hg.addColorStop(1, `rgba(170,10,30,${a})`);
    ctx.fillStyle = hg; ctx.fillRect(0, 0, VW, VH);
  }
}

// Boss 技小牌：右下角一排（学到哪招就亮哪块，刚学会的那块会闪一下）
// 技能条几何（HUD 与触控命中用同一套数，别各算一份）
const SKB = { CW: 42, CH2: 34, GAP: 3 };
function skillBarY() {
  const ipad = ipadMode();
  const hudBot = !ipad && (settings.hud === 'bot' || settings.hud === 'botR');   // iPad：固定顶部，底部让给触控键
  const hudSwap = settings.hud === 'topR' || settings.hud === 'botR';
  const yA = hudBot ? VH - 108 : 110, yB = hudBot ? VH - 62 : 158;
  return { meleeY: hudSwap ? yB : yA, rangeY: hudSwap ? yA : yB };
}

// ── 自己摆位置：触控按钮 / 近战格 / 远程技能格都能单独拖 ──────────────
// 默认左边拇指区很挤、惯用技能离手又远，所以把「摆位」交给你：拖一次就记住，
// 下次开游戏还是你摆的位置；不想摆了点「复位全部」回出厂。
const LAYOUT_KEY = 'knight2d.touchLayout';
const layout = { btns: {}, quick: {}, slots: {}, melee: {} };
function loadLayout() {
  try {
    const o = JSON.parse(localStorage.getItem(LAYOUT_KEY) || 'null');
    if (!o) return;
    for (const k of ['btns', 'quick', 'slots', 'melee']) if (o[k] && typeof o[k] === 'object') layout[k] = o[k];
  } catch (e) {}
}
function saveLayout() { try { localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout)); } catch (e) {} }
function resetLayout() { layout.btns = {}; layout.quick = {}; layout.slots = {}; layout.melee = {}; saveLayout(); }
loadLayout();
// 远程技能格（9 个）：默认顺着技能条排；拖过的那个单独用自己的坐标，其余不动
function rangeRect(i) {
  const { CW, CH2, GAP } = SKB, c = layout.slots[i];
  return c ? { x: c.x, y: c.y, w: CW, h: CH2 } : { x: 20 + i * (CW + GAP), y: skillBarY().rangeY, w: CW, h: CH2 };
}
// 近战武器格：同上
function meleeRect(i) {
  const { CW, CH2, GAP } = SKB, c = layout.melee[i];
  return c ? { x: c.x, y: c.y, w: CW, h: CH2 } : { x: 20 + i * (CW + GAP), y: skillBarY().meleeY, w: CW, h: CH2 };
}

const bsButtons = [];      // 这一帧的按钮矩形（给点击判定用）
function drawBossSkills() {
  bsButtons.length = 0;
  const n = player.bs.length;
  if (!n) return;
  const W = n >= 6 ? 72 : (n >= 4 ? 80 : 88), H = 44, GAP = 4;   // 学得多就自动变窄，别顶到左边的层级条
  const x1 = VW - 14, y0 = ipadMode() ? VH - 208 : VH - 54;   // iPad 模式往上挪一格，别被触控按钮压住
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(150,190,225,.6)'; ctx.font = '10px "Microsoft YaHei"';
  ctx.fillText(T('Boss 技 · 点一下开始 · 铁誓等 10 秒 / 兽群打到狗全死', 'BOSS SKILLS · TAP TO ARM'), x1, y0 - 6);
  for (let i = 0; i < n; i++) {
    const d = BOSS_BY_ID[player.bs[i]];
    if (!d) continue;
    const bx = x1 - (i + 1) * (W + GAP) + GAP, by = y0;
    const on = bsState.active === d.id;
    const cd = bsCdLeft(d.id);
    const until = bsMode(d.id) === 'until';
    const hot = bsToastT > 0 && bsToastId === d.id;
    // 底
    ctx.fillStyle = on ? 'rgba(' + d.rgb + ',.20)' : (cd > 0 ? 'rgba(8,11,18,.80)' : 'rgba(10,16,26,.66)');
    ctx.fillRect(bx, by, W, H);
    ctx.strokeStyle = 'rgba(' + d.rgb + ',' + (on ? '.95' : (cd > 0 ? '.20' : (hot ? '.95' : '.5'))) + ')';
    ctx.lineWidth = on || hot ? 2 : 1;
    ctx.strokeRect(bx + .5, by + .5, W - 1, H - 1);
    ctx.textAlign = 'center';
    const fit = (txt, maxW, w0, sz) => {
      let s = sz;
      ctx.font = (w0 || '') + s + 'px "Microsoft YaHei"';
      while (s > 7 && ctx.measureText(txt).width > maxW) { s -= 1; ctx.font = (w0 || '') + s + 'px "Microsoft YaHei"'; }
      return s;
    };
    const nm = T(d.name, d.en), ow = T(d.owner, d.ownerEn);
    ctx.fillStyle = cd > 0 ? 'rgba(' + d.rgb + ',.42)' : d.hex;
    fit(nm, W - 8, '700 ', 12);
    ctx.fillText(nm, bx + W / 2, by + 16);
    ctx.fillStyle = 'rgba(186,212,238,.62)';
    if (!on && cd <= 0) {
      fit(ow, W - 8, '', 9);
      ctx.fillText(ow, bx + W / 2, by + 28);
    }
    // 开着：窗口类显示剩余时间条 + 读秒；不限时类显示还剩几只。冷却中：中间盖倒计时
    if (on) {
      if (until) {
        const al = bsAlive(d.id);
        ctx.fillStyle = 'rgba(' + d.rgb + ',.85)';
        ctx.fillRect(bx + 2, by + H - 5, W - 4, 3);
        ctx.fillStyle = 'rgba(255,255,255,.30)'; ctx.font = '8px "Microsoft YaHei"';
        ctx.fillText(T('生效中', 'ACTIVE'), bx + W / 2, by + 26);
        ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = '11px "Microsoft YaHei"';
        ctx.fillText(T('猎犬 ' + al + ' 只', 'HOUNDS ' + al), bx + W / 2, by + 37);
      } else {
        const p2 = clamp(bsState.t / BS_DUR, 0, 1);
        ctx.fillStyle = 'rgba(' + d.rgb + ',.85)';
        ctx.fillRect(bx + 2, by + H - 5, (W - 4) * p2, 3);
        ctx.fillStyle = 'rgba(255,255,255,.30)'; ctx.font = '8px "Microsoft YaHei"';
        ctx.fillText(T('生效中', 'ACTIVE'), bx + W / 2, by + 26);
        ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.font = '11px "Microsoft YaHei"';
        ctx.fillText(Math.max(0, bsState.t).toFixed(1) + 's', bx + W / 2, by + 37);
      }
    } else if (cd > 0) {
      ctx.fillStyle = 'rgba(255,255,255,.30)'; ctx.font = '8px "Microsoft YaHei"';
      ctx.fillText(T('冷却', 'COOLDOWN'), bx + W / 2, by + 26);
      ctx.fillStyle = 'rgba(255,255,255,.60)'; ctx.font = '700 13px "Microsoft YaHei"';
      ctx.fillText(Math.ceil(cd) + 's', bx + W / 2, by + 38);
    } else {
      ctx.fillStyle = 'rgba(' + d.rgb + ',.55)'; ctx.font = '9px "Microsoft YaHei"';
      ctx.fillText(T('点开', 'TAP'), bx + W / 2, by + 40);
    }
    ctx.textAlign = 'right';
    bsButtons.push({ x: bx, y: by, w: W, h: H, id: d.id });
  }
  ctx.textAlign = 'left';
}
// 点按钮：拦截在游戏出手之前，点按钮不会顺便打一刀
addEventListener('pointerdown', function (ev) {
  if (!bsButtons.length) return;
  const r = cvs.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const x = (ev.clientX - r.left) * (VW / r.width);
  const y = (ev.clientY - r.top) * (VH / r.height);
  for (const b of bsButtons) {
    if (x >= b.x - 2 && x <= b.x + b.w + 2 && y >= b.y - 2 && y <= b.y + b.h + 2) {
      bsActivate(b.id);
      ev.stopPropagation(); ev.preventDefault();
      return;
    }
  }
}, true);

// 屏幕最顶的大血条：当前活着的那只 Boss（mini 小 Boss / 巨像都算）
// 内容 = 名字 + 第 N 阶段 + 阶段阈值刻度（70% / 35%）+ 血量数字；暗红→亮红渐变，低血更亮
function drawBossBar() {
  const b = enemies.find(e => e.boss && !e.dead);
  if (!b) return;
  const w = 620, h = 16, x = (VW - w) / 2, y = 4;
  const r = clamp(b.hp / b.maxhp, 0, 1), ph = b.phase || 1, low = r < .35;
  ctx.fillStyle = 'rgba(3,5,9,.86)'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.strokeStyle = low ? 'rgba(255,120,150,.8)' : 'rgba(255,150,175,.45)'; ctx.lineWidth = 1;
  ctx.strokeRect(x - 2.5, y - 2.5, w + 5, h + 5);
  ctx.fillStyle = 'rgba(48,8,18,.92)'; ctx.fillRect(x, y, w, h);
  const g2 = ctx.createLinearGradient(x, 0, x + w, 0);
  g2.addColorStop(0, low ? '#ff1e3c' : '#7a0f1e');
  g2.addColorStop(.55, low ? '#ff6a80' : '#c81b34');
  g2.addColorStop(1, low ? '#ffd2da' : '#ff5c72');
  ctx.fillStyle = g2; ctx.fillRect(x, y, w * r, h);
  ctx.fillStyle = low ? `rgba(255,255,255,${.20 + .10 * Math.sin(performance.now() / 90)})` : 'rgba(255,255,255,.14)';
  ctx.fillRect(x, y, w * r, 4);
  // 阶段阈值刻度（70% / 35%）
  ctx.fillStyle = 'rgba(255,238,242,.62)';
  for (const t of [.7, .35]) ctx.fillRect(x + w * t, y - 2, 1.5, h + 4);
  // 文字：名字（左）/ 血量数字（中）/ 阶段（右），先描一层黑再压亮色
  const nm = tr(b.name), phTxt = T('第 ' + ph + ' 阶段', 'PHASE ' + ph), hpTxt = Math.ceil(b.hp) + ' / ' + b.maxhp;
  ctx.font = '700 12px "Microsoft YaHei"';
  ctx.fillStyle = 'rgba(0,0,0,.6)';
  ctx.textAlign = 'left'; ctx.fillText(nm, x + 11, y + 13);
  ctx.textAlign = 'center'; ctx.fillText(hpTxt, x + w / 2 + 1, y + 13);
  ctx.textAlign = 'right'; ctx.fillText(phTxt, x + w - 9, y + 13);
  ctx.fillStyle = '#ffe4ea'; ctx.textAlign = 'left'; ctx.fillText(nm, x + 10, y + 12);
  ctx.fillStyle = 'rgba(255,250,252,.95)'; ctx.textAlign = 'center'; ctx.fillText(hpTxt, x + w / 2, y + 12);
  ctx.fillStyle = low ? '#ffb6c4' : '#ffd9a0'; ctx.textAlign = 'right'; ctx.fillText(phTxt, x + w - 10, y + 12);
  ctx.textAlign = 'left';
  // 巨像：只有打头才算伤害，顺手在条下面提一句
  if (b.giant) {
    ctx.textAlign = 'right'; ctx.fillStyle = '#ffc9d6'; ctx.font = '700 11px "Microsoft YaHei"';
    ctx.fillText(T('打头', 'HIT THE HEAD'), x + w, y + h + 14); ctx.textAlign = 'left';
  }
}

function drawHUD() {
  const lv = L();
  // 血条
  const hpW = 320, hp = player.hp / player.maxhp;
  // 外框 + 渐层底色
  ctx.fillStyle = 'rgba(0,0,0,.68)'; ctx.fillRect(22, 20, hpW + 8, 26);
  ctx.strokeStyle = 'rgba(255,190,205,.45)'; ctx.lineWidth = 1;
  ctx.strokeRect(22.5, 20.5, hpW + 7, 25);
  ctx.fillStyle = 'rgba(60,10,22,.85)'; ctx.fillRect(26, 24, hpW, 18);
  const hg = ctx.createLinearGradient(26, 0, 26 + hpW, 0);
  hg.addColorStop(0, hp < .3 ? '#ff2f4d' : '#b3173a');
  hg.addColorStop(1, hp < .3 ? '#ff9fae' : '#ff6a83');
  ctx.fillStyle = hg; ctx.fillRect(26, 24, hpW * hp, 18);
  // 顶部高光 + 每 10% 一格刻度
  ctx.fillStyle = 'rgba(255,255,255,.16)'; ctx.fillRect(26, 24, hpW * hp, 5);
  ctx.fillStyle = 'rgba(0,0,0,.35)';
  for (let i = 1; i < 10; i++) ctx.fillRect(26 + hpW * (i / 10) - .5, 24, 1, 18);
  // 掉血残影（受伤后 0.5s 内，血条末尾拖一段暗红，看得出刚掉了多少）
  if (player.hpT > 0) {
    const old = player.hpOld || hp;
    ctx.fillStyle = 'rgba(255,120,140,.55)';
    ctx.fillRect(26 + hpW * hp, 24, hpW * Math.max(0, old - hp), 18);
    player.hpT -= 1 / 120;
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffdde3'; ctx.font = '700 12px "Microsoft YaHei"';
  ctx.fillText(T(`生命 ${Math.ceil(player.hp)} / ${player.maxhp}`, `HP ${Math.ceil(player.hp)} / ${player.maxhp}`), 28, 62);
  // 当前角色（换人会立刻看出来）
  ctx.textAlign = 'right';
  ctx.fillStyle = CH().trim; ctx.font = '700 12px "Microsoft YaHei"';
  ctx.fillText(CH().name, 26 + hpW, 62);
  ctx.textAlign = 'left';

  // 护盾条（血条正下方一条细条，跟着角色换色；破盾时闪红）
  const gk = clamp(player.guard / Math.max(1, player.gmax), 0, 1);
  ctx.fillStyle = 'rgba(0,0,0,.72)'; ctx.fillRect(24, 46, hpW + 4, 11);
  ctx.fillStyle = 'rgba(10,26,42,.9)'; ctx.fillRect(26, 48, hpW, 7);
  const gg = ctx.createLinearGradient(26, 0, 26 + hpW, 0);
  const gcol = player.gLock > 0 ? '#ff5a6e' : CH().skin.trim;
  gg.addColorStop(0, gcol); gg.addColorStop(1, 'rgba(215,242,255,.95)');
  ctx.fillStyle = gg; ctx.fillRect(26, 48, hpW * gk, 7);
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(26, 48, hpW * gk, 2);
  ctx.fillStyle = 'rgba(0,0,0,.4)';
  for (let i = 1; i < 5; i++) ctx.fillRect(26 + hpW * (i / 5) - .5, 48, 1, 7);

  // 大招槽
  const uw = 320, u = player.ult / 100;
  ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillRect(26, 70, uw, 9);
  const ug = ctx.createLinearGradient(26, 0, 26 + uw, 0);
  ug.addColorStop(0, '#7a1030'); ug.addColorStop(1, u >= 1 ? '#ffd36b' : '#c02a55');
  ctx.fillStyle = ug; ctx.fillRect(26, 70, uw * u, 9);
  ctx.fillStyle = u >= 1 ? '#ffd36b' : '#8e6a75'; ctx.font = '11px "Microsoft YaHei"';
  ctx.fillText(u >= 1 ? T('血月充能满（按住右键选 5 后松开发射）', 'Blood Moon charged (hold RMB, pick 5, release to fire)') : T(`血月 ${Math.floor(player.ult)}%`, `MOON ${Math.floor(player.ult)}%`), 28, 92);
  // 盾值数字挂在同一行右端（不额外占地方）
  ctx.textAlign = 'right';
  ctx.fillStyle = player.gLock > 0 ? '#ff8a9c' : player.shellUp ? CH().skin.trim : 'rgba(190,220,245,.75)';
  ctx.font = '700 11px "Microsoft YaHei"';
  ctx.fillText(player.gLock > 0 ? T('盾 破 · ' + Math.ceil(player.gLock) + 's', 'BROKEN · ' + Math.ceil(player.gLock) + 's') : T(`护盾 ${Math.ceil(player.guard)}/${player.gmax} · F`, `SHIELD ${Math.ceil(player.guard)}/${player.gmax} · F`), 26 + uw, 92);
  ctx.textAlign = 'left';

  drawWalletHud();   // 右上角：金币 / 水晶 / 钻石
  drawBossSkills();  // 右下角：学到的 Boss 技
  drawBossBar();     // 屏幕最顶：当前 Boss 的大血条（普通怪不在这里，头顶那一条就够了）

  // ── 紧凑技能条：两排小方块，几乎不占画面
  const { CW, CH2, GAP } = SKB;
  // 布局：顶部/底部 × 近战上/远程上（设置里可切；iPad 模式固定顶部，把底部留给触控按钮）
  const { meleeY, rangeY } = skillBarY();
  // 上排：近战（滚轮换，左键砍）
  ctx.fillStyle = 'rgba(150,190,225,.6)'; ctx.font = '10px "Microsoft YaHei"';
  ctx.fillText('近战 · 滚轮换 · 左键砍', 20, meleeY - 4);
  for (let i = 0; i < MELEE.length; i++) {
    const mr2 = meleeRect(i), bx0 = mr2.x, by0 = mr2.y, on = meleeIdx === i;
    ctx.fillStyle = on ? 'rgba(58,105,160,.9)' : 'rgba(10,16,26,.62)';
    ctx.fillRect(bx0, by0, CW, CH2);
    ctx.strokeStyle = on ? 'rgba(170,225,255,.9)' : 'rgba(90,125,170,.28)';
    ctx.lineWidth = on ? 1.6 : 1; ctx.strokeRect(bx0 + .5, by0 + .5, CW - 1, CH2 - 1);
    ctx.fillStyle = on ? '#eaf7ff' : '#8798ab'; ctx.font = '700 11px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText(meleeOf(i).name, bx0 + CW / 2, by0 + 22);
    ctx.textAlign = 'left';
  }
  // 下排：远程 1~9
  ctx.fillStyle = 'rgba(150,190,225,.6)'; ctx.font = '10px "Microsoft YaHei"';
  ctx.fillText('远程 · 1~9 选 · Q 射击', 20, rangeY - 4);
  let tipSlot = null;
  for (let i = 0; i < SKILLS.length; i++) {
    const si = settings.order[i], s = SKILLS[si], cd = player.cd[si], ready = cd <= 0;
    const sel = player.slot === i;
    const needUlt = si === 4 && player.ult < 100;
    const rr2 = rangeRect(i), bx0 = rr2.x, by0 = rr2.y;
    const ratio = needUlt ? 1 : clamp(cd / s.cdMax, 0, 1);
    ctx.fillStyle = sel ? 'rgba(40,80,130,.9)' : 'rgba(10,16,26,.62)';
    ctx.fillRect(bx0, by0, CW, CH2);
    if (ratio > 0) {
      ctx.fillStyle = 'rgba(0,0,0,.5)';
      ctx.fillRect(bx0 + 1, by0 + 1, (CW - 2) * ratio, CH2 - 2);
    }
    ctx.strokeStyle = sel ? ((ready && !needUlt) ? 'rgba(150,220,255,.95)' : 'rgba(255,190,120,.9)') : 'rgba(90,130,180,.28)';
    ctx.lineWidth = sel ? 1.8 : 1; ctx.strokeRect(bx0 + .5, by0 + .5, CW - 1, CH2 - 1);
    // 键位（左上小号）+ 名称（居中偏下）
    ctx.fillStyle = ready && !needUlt ? 'rgba(190,225,255,.75)' : 'rgba(140,165,190,.55)';
    ctx.font = '700 9px "Microsoft YaHei"';
    ctx.fillText(String(i + 1), bx0 + 4, by0 + 10);
    ctx.fillStyle = ready && !needUlt ? '#dff2ff' : '#6d7f92'; ctx.font = '700 11px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText(s.name, bx0 + CW / 2, by0 + 25);
    ctx.textAlign = 'left';
    if (!ready && !needUlt) {
      ctx.fillStyle = 'rgba(190,220,245,.7)'; ctx.font = '8px "Microsoft YaHei"';
      ctx.textAlign = 'center';
      ctx.fillText(cd.toFixed(cd < 1 ? 1 : 0), bx0 + CW / 2, by0 + 33);
      ctx.textAlign = 'left';
    }
    const hov = mouse.x > bx0 && mouse.x < bx0 + CW && mouse.y > by0 && mouse.y < by0 + CH2;
    if (hov) tipSlot = i;
  }
  // 悬浮说明（技能太多，名称短，靠它看全）
  if (tipSlot !== null) {
    const si = settings.order[tipSlot], s = SKILLS[si], cd = player.cd[si];
    const w = 200, h = 42;
    let tx = mouse.x + 12, ty = mouse.y + 14;
    if (tx + w > VW - 8) tx = mouse.x - w - 12;
    if (ty + h > VH - 8) ty = mouse.y - h - 14;
    ctx.fillStyle = 'rgba(6,12,22,.9)'; ctx.fillRect(tx, ty, w, h);
    ctx.strokeStyle = 'rgba(120,180,235,.5)'; ctx.lineWidth = 1; ctx.strokeRect(tx + .5, ty + .5, w - 1, h - 1);
    ctx.fillStyle = s.color; ctx.font = '700 12px "Microsoft YaHei"';
    ctx.fillText(String(tipSlot + 1) + ' · ' + tr(s.name), tx + 10, ty + 17);
    ctx.fillStyle = 'rgba(170,200,225,.75)'; ctx.font = '11px "Microsoft YaHei"';
    ctx.fillText(tr(s.desc) + (cd > 0 ? T(' · 冷却 ', ' · CD ') + cd.toFixed(1) + 's' : T(' · 就绪', ' · READY')), tx + 10, ty + 33);
  }

  // 关卡名
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,240,246,.92)'; ctx.font = settings.lang === 'en' ? '700 18px "Microsoft YaHei"' : '700 22px "Microsoft YaHei"';
  ctx.fillText(lv.name, VW / 2, 42);
  ctx.fillStyle = 'rgba(180,200,230,.55)'; ctx.font = '11px "Microsoft YaHei"';
  ctx.fillText(lv.sub, VW / 2, 60);
  ctx.fillStyle = 'rgba(200,220,245,.65)'; ctx.font = '12px "Microsoft YaHei"';
  ctx.fillText(T(`第 ${run.level + 1} / ${LEVELS.length} 关 · 波次 ${Math.min(run.wave + 1, lv.waves.length)} / ${lv.waves.length}`,
    `LEVEL ${run.level + 1} / ${LEVELS.length} · WAVE ${Math.min(run.wave + 1, lv.waves.length)} / ${lv.waves.length}`), VW / 2, 80);
  ctx.textAlign = 'left';

  // 右上角语言按钮（齿轮左边，点一下切 中文 / English）
  drawLangBtn();
  // 右上角设置按钮（点击或 Esc 打开）
  drawGearBtn();

  // 双人分控：右上角分工牌（灯亮=这一位刚在动手；两人同时=共鸣）
  if (duoOn()) {
    const bx = VW - 238, bw = 218;
    const rows = [
      { t: '腿位 P2', h: '←→ 移动 · Space 跳 · Shift 闪避', on: legAct > 0, c: '120,225,175' },
      { t: '手位 P1', h: '鼠标 · 左键近战 · Q 射击 · 1~9', on: handAct > 0, c: '130,200,255' },
    ];
    for (let i = 0; i < rows.length; i++) {
      const by2 = 62 + i * 40;
      ctx.fillStyle = 'rgba(8,14,24,.66)'; ctx.fillRect(bx, by2, bw, 36);
      ctx.strokeStyle = rows[i].on ? `rgba(${rows[i].c},.75)` : 'rgba(90,130,180,.3)';
      ctx.lineWidth = 1; ctx.strokeRect(bx + .5, by2 + .5, bw - 1, 35);
      ctx.fillStyle = rows[i].on ? `rgba(${rows[i].c},.95)` : 'rgba(120,150,180,.35)';
      ctx.beginPath(); ctx.arc(bx + 11, by2 + 12, rows[i].on ? 4 : 3, 0, TAU); ctx.fill();
      if (rows[i].on) {
        ctx.fillStyle = `rgba(${rows[i].c},.16)`;
        ctx.beginPath(); ctx.arc(bx + 11, by2 + 12, 8, 0, TAU); ctx.fill();
      }
      ctx.fillStyle = '#cfe6ff'; ctx.font = '700 11px "Microsoft YaHei"';
      ctx.fillText(rows[i].t, bx + 20, by2 + 16);
      ctx.fillStyle = 'rgba(150,190,220,.66)'; ctx.font = '10px "Microsoft YaHei"';
      ctx.fillText(rows[i].h, bx + 20, by2 + 30);
    }
    if (coop) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#9fe8ff'; ctx.font = '700 11px "Microsoft YaHei"';
      ctx.fillText('共鸣 · 冷却 ×1.3', bx + bw, 150);
      ctx.textAlign = 'left';
    }
  }

  if (run.phase === 'intro') {
    const a = clamp(run.t / .3, 0, 1) * clamp((1 - run.t) / .25, 0, 1);
    ctx.globalAlpha = clamp(a, 0, 1); ctx.textAlign = 'center';
    ctx.fillStyle = '#eaf4ff'; ctx.font = settings.lang === 'en' ? '900 32px "Microsoft YaHei"' : '900 44px "Microsoft YaHei"';
    ctx.fillText(lv.name, VW / 2, VH / 2 - 16);
    ctx.fillStyle = 'rgba(150,205,255,.85)'; ctx.font = '14px "Microsoft YaHei"';
    ctx.fillText('肃 清 一 切', VW / 2, VH / 2 + 22);
    if (duoOn()) {
      ctx.fillStyle = 'rgba(4,8,15,.62)'; ctx.fillRect(120, VH / 2 + 34, VW - 240, 88);
      ctx.strokeStyle = 'rgba(110,165,220,.28)'; ctx.lineWidth = 1;
      ctx.strokeRect(120.5, VH / 2 + 34.5, VW - 241, 87);
      ctx.fillStyle = 'rgba(120,225,175,.9)'; ctx.font = '700 13px "Microsoft YaHei"';
      ctx.fillText('腿位 P2：方向键 / WASD 移动 · Space 跳 · S 快落 · Shift 闪避', VW / 2, VH / 2 + 58);
      ctx.fillStyle = 'rgba(140,205,255,.9)'; ctx.font = '700 13px "Microsoft YaHei"';
      ctx.fillText('手位 P1：鼠标瞄准 · 左键近战 · Q 射击 · 右键按住瞄准 · 1~9 选技能', VW / 2, VH / 2 + 84);
      ctx.fillStyle = 'rgba(160,190,220,.6)'; ctx.font = '11px "Microsoft YaHei"';
      ctx.fillText('两人同时动手会触发「共鸣」：技能与闪避冷却回得更快', VW / 2, VH / 2 + 110);
    }
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
  if (run.phase === 'clear') {
    ctx.globalAlpha = clamp(run.t / .3, 0, 1); ctx.textAlign = 'center';
    ctx.fillStyle = '#d8f0ff'; ctx.font = '900 40px "Microsoft YaHei"';
    ctx.fillText('区 域 已 肃 清', VW / 2, VH / 2 - 6);
    ctx.fillStyle = 'rgba(180,220,255,.7)'; ctx.font = '13px "Microsoft YaHei"';
    ctx.fillText(gate.open > .9 ? T('牢门已开 · 走进去', 'GATE OPEN · WALK THROUGH') : T('牢门正在升起……', 'THE CELL DOOR IS RISING'),
      VW / 2, VH / 2 + 26);
    ctx.textAlign = 'left'; ctx.globalAlpha = 1;
  }
  if (run.phase === 'dead' || run.phase === 'win') {
    // 先让黑气侵染的演出走完：1.0s 后才开始压暗，1.8s 压到底（不然看不清骑士被吞掉的过程）
    const t0 = run.t, fadeIn = clamp((t0 - 1.0) / .8, 0, 1);
    const rise = (1 - fadeIn) * 18;
    ctx.fillStyle = `rgba(3,5,10,${.84 * fadeIn})`; ctx.fillRect(0, 0, VW, VH);
    // 死亡：底部压一层血色渐变；胜利：压一层暖金
    if (fadeIn > .01) {
      const vg = ctx.createLinearGradient(0, VH * .45, 0, VH);
      if (run.phase === 'dead') {
        vg.addColorStop(0, 'rgba(120,6,26,0)');
        vg.addColorStop(1, `rgba(120,6,26,${.5 * fadeIn})`);
      } else {
        vg.addColorStop(0, 'rgba(150,110,40,0)');
        vg.addColorStop(1, `rgba(150,110,40,${.32 * fadeIn})`);
      }
      ctx.fillStyle = vg; ctx.fillRect(0, VH * .45, VW, VH * .55);
    }
    ctx.textAlign = 'center';
    const a2 = clamp((t0 - .9) / .45, 0, 1);
    if (fadeIn > .05) {
      ctx.globalAlpha = fadeIn;
      if (run.phase === 'dead') {
        ctx.fillStyle = '#ff4d68'; ctx.font = settings.lang === 'en' ? '900 30px "Microsoft YaHei"' : '900 46px "Microsoft YaHei"';
        ctx.fillText('堕 入 深 渊', VW / 2, VH / 2 - 14 + rise);
        ctx.fillStyle = 'rgba(230,180,190,.85)'; ctx.font = '14px "Microsoft YaHei"';
        ctx.fillText(T(`击杀 ${run.kills} · 第 ${run.level + 1} 关 · `, `KILLS ${run.kills} · LEVEL ${run.level + 1} · `) + tr(CH().name), VW / 2, VH / 2 + 26 + rise);
      } else {
        ctx.fillStyle = '#ffe9b0'; ctx.font = settings.lang === 'en' ? '900 30px "Microsoft YaHei"' : '900 46px "Microsoft YaHei"';
        ctx.fillText('深 渊 已 静', VW / 2, VH / 2 - 14 + rise);
        ctx.fillStyle = 'rgba(255,230,190,.85)'; ctx.font = '14px "Microsoft YaHei"';
        ctx.fillText(T(`总击杀 ${run.kills} · `, `TOTAL KILLS ${run.kills} · `) + tr(CH().name), VW / 2, VH / 2 + 26 + rise);
      }
      if (a2 > 0) {
        ctx.globalAlpha = a2;
        ctx.fillStyle = 'rgba(180,205,235,.7)'; ctx.font = '12px "Microsoft YaHei"';
        ctx.fillText(ipadMode() ? T('点一下画面重来', 'Tap anywhere to retry')
          : (run.phase === 'dead' ? 'Enter 重来 · C 换角色' : 'Enter 再来一遍 · C 换角色'), VW / 2, VH / 2 + 54 + rise);
      }
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left';
  }
}

// ── 设置面板 ────────────────────────────────────────────────────
const SP = { w: 580, h: 540, x: 190, y: 6, rowY: 44, rowH: 25, rowGap: 0 };
const SET_ROWS = [
  { id: 'ctrl', label: '操作', en: 'Controls', hint: 'PC（鼠标瞄准）/ iPad（触控按钮 + 自动瞄准）· 点了立刻生效', hintEn: 'PC (mouse aim) / iPad (touch buttons + auto-aim) · applies instantly' },
  { id: 'tutorial', label: '新手引导', en: 'Tutorial', hint: '点一下重播新手引导（不写 seen，重开后还会弹）', hintEn: 'Click to replay the tutorial from step 1 (does not set the seen flag)' },
  { id: 'duo', label: '双人分控', en: 'Two-player split', hint: '腿位：方向键/Space/Shift ｜ 手位：鼠标/Q/1~9', hintEn: 'Feet: arrows / Space / Shift ｜ Hands: mouse / Q / 1~9' },
  { id: 'diff', label: '难度', en: 'Difficulty', hint: '易 / 中 / 难（中 = 原来的手感，默认）', hintEn: 'Easy / Normal / Hard (Normal = original feel, default)' },
  { id: 'fx', label: '特效强度', en: 'Effects level', hint: '满级（默认，光效最猛）/ 标准 / 精简', hintEn: 'Max (default, loudest) / Standard / Lite' },
  { id: 'hud', label: '技能栏位置', en: 'Skill bar layout', hint: '技能栏与武器栏放哪、谁在上（点头切换）', hintEn: 'Which bar goes where, and which one sits on top (click to cycle)' },
  { id: 'editlay', label: '按钮布局（可拖动）', en: 'Button layout (drag)', hint: '点开：拖动任意按钮 / 技能格换位置，松手自动记住', hintEn: 'Open it: drag any button or skill slot to reposition; saved automatically' },
  { id: 'bsize', label: '按钮大小', en: 'Button size', hint: '手机上的触控键太小就调大：1× / 1.25× / 1.5× / 1.8×', hintEn: 'Touch buttons too small? Scale them: 1x / 1.25x / 1.5x / 1.8x' },
  { id: 'order', label: '远程技能排序', en: 'Ranged order', hint: '点开：先点一格，再点另一格就交换（1~9 跟着走）', hintEn: 'Open it: click one slot, then another, to swap them (1~9 follow)' },
  { id: 'morder', label: '近战武器排序', en: 'Melee order', hint: '点开：滚轮切换顺序按你排的来', hintEn: 'Open it: the wheel cycles in your custom order' },
  { id: 'assist', label: '准星吸附', en: 'Aim assist', hint: '准星附近有敌人时微调弹道', hintEn: 'Nudges your shot when an enemy is near the cursor' },
  { id: 'aim', label: '瞄准虚线', en: 'Aim guide line', hint: '角色到准星的虚线', hintEn: 'Dashed line from knight to cursor' },
  { id: 'shake', label: '震动强度', en: 'Screen shake', hint: '强 / 标准 / 轻微 / 关（改小可护眼）', hintEn: 'Strong / Standard / Lite / Off (lower it to rest your eyes)' },
  { id: 'lang', label: '语言', en: 'Language', hint: '中文 / English（右上角按钮或按 L 也能切）', hintEn: '中文 / English (top-right button or L also switches)' },
  { id: 'reset', label: '重新开始（清空存档）', en: 'Start over (erase save)', hint: '技能 / 皮肤 / 关卡进度 / 金币 全部删除，会先弹窗确认', hintEn: 'Erases skills, skins, level progress and coins — asks first' },
  { id: 'close', label: '返回游戏', en: 'Resume game', hint: 'Esc 也可关闭', hintEn: 'Esc also closes' },
];
function setRowRect(i) { return { x: SP.x + 24, y: SP.rowY + i * (SP.rowH + SP.rowGap), w: SP.w - 48, h: SP.rowH }; }
function gearHit(x, y) { return x > VW - 60 && x < VW - 16 && y > 12 && y < 56; }
// 语言按钮（右上角，齿轮左边）：点一下就在 中文 / English 之间切
const LANG_BTN = { x: VW - 152, y: 18, w: 74, h: 32 };
function langHit(x, y) {
  return x > LANG_BTN.x && x < LANG_BTN.x + LANG_BTN.w && y > LANG_BTN.y && y < LANG_BTN.y + LANG_BTN.h;
}
// 钱包：右上角三格（金币 / 水晶 / 钻石），买皮肤以后直接读这里
function drawWalletHud() {
  const items = [['coin', '255,206,110'], ['crystal', '120,215,255'], ['diamond', '210,240,255']];
  const cw = 58, hgap = 6, hh = 22;
  let x = VW - 16 - (items.length * cw + (items.length - 1) * hgap);
  const y = 62;
  for (const [k, c] of items) {
    ctx.fillStyle = 'rgba(4,10,18,.62)'; ctx.fillRect(x, y, cw, hh);
    ctx.strokeStyle = 'rgba(' + c + ',.42)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + .5, y + .5, cw - 1, hh - 1);
    const cx = x + 13, cy = y + hh / 2;
    drawPixelCurrency(k, cx, cy, 15);
    ctx.fillStyle = '#e6f4ff'; ctx.font = '700 12px "Microsoft YaHei"'; ctx.textAlign = 'right';
    const n = wallet[k] || 0;
    ctx.fillText(n > 999 ? '999+' : String(n), x + cw - 7, y + 15);
    ctx.textAlign = 'left';
    x += cw + hgap;
  }
}

function drawLangBtn() {
  const r = LANG_BTN, hv = langHit(mouse.x, mouse.y);
  ctx.fillStyle = hv ? 'rgba(50,95,150,.9)' : 'rgba(16,28,46,.75)';
  ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = hv ? 'rgba(160,225,255,.9)' : 'rgba(95,140,190,.5)';
  ctx.lineWidth = 1; ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
  // 小地球图标
  ctx.strokeStyle = '#a9dcff'; ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(r.x + 15, r.y + r.h / 2, 7, 0, TAU); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(r.x + 8, r.y + r.h / 2); ctx.lineTo(r.x + 22, r.y + r.h / 2); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(r.x + 15, r.y + r.h / 2, 3.2, 7, 0, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#dff2ff'; ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText(langLabel(), r.x + 48, r.y + 21);
  ctx.textAlign = 'left';
}

// 设置齿轮按钮（右上角、语言按钮右边）：热区与 gearHit 对齐（VW-56 起、36×36）
function drawGearBtn() {
  const hv = gearHit(mouse.x, mouse.y), on = hv || settingsOpen;
  const x = VW - 56, y = 16, s = 36;
  ctx.fillStyle = on ? 'rgba(50,95,150,.92)' : 'rgba(16,28,46,.75)';
  ctx.fillRect(x, y, s, s);
  ctx.strokeStyle = on ? 'rgba(160,225,255,.9)' : 'rgba(95,140,190,.5)';
  ctx.lineWidth = 1; ctx.strokeRect(x + .5, y + .5, s - 1, s - 1);
  ctx.strokeStyle = '#a9dcff'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    const yy = y + 10 + i * 8;
    ctx.beginPath(); ctx.moveTo(x + 9, yy); ctx.lineTo(x + 27, yy); ctx.stroke();
    ctx.fillStyle = '#cfeaff';
    ctx.beginPath(); ctx.arc(x + 12 + i * 7, yy, 2.4, 0, TAU); ctx.fill();
  }
}

// 排序子面板几何（远程 9 格 / 近战 6 格，同一套布局）
const OP = { w: 620, h: 214, x: 170, y: 162 };
function orderChipRect(i) {
  const n = orderEdit === 'melee' ? MELEE.length : SKILLS.length;
  const cw = Math.min(60, Math.floor((OP.w - 40 - (n - 1) * 6) / n));
  return { x: OP.x + 20 + i * (cw + 6), y: OP.y + 54, w: cw, h: 74 };
}
function orderBtnRect(k) { return { x: OP.x + (k ? OP.w - 136 : 20), y: OP.y + OP.h - 46, w: 116, h: 32 }; }
function orderClick(x, y) {
  if (!orderEdit) return false;
  if (x < OP.x || x > OP.x + OP.w || y < OP.y || y > OP.y + OP.h) { orderEdit = null; orderSel = -1; return true; }
  const n = orderEdit === 'melee' ? MELEE.length : SKILLS.length;
  for (let i = 0; i < n; i++) {
    const r = orderChipRect(i);
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;
    if (orderSel < 0) orderSel = i;
    else if (orderSel === i) orderSel = -1;
    else { swapOrder(orderEdit, orderSel, i); orderSel = -1; }
    return true;
  }
  let r = orderBtnRect(0);
  if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) {        // 还原默认
    if (orderEdit === 'melee') settings.morder = DEFAULT_MORDER.slice();
    else settings.order = DEFAULT_SORDER.slice();
    saveSettings(); orderSel = -1; return true;
  }
  r = orderBtnRect(1);
  if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) { orderEdit = null; orderSel = -1; return true; }
  return true;
}
function lpChipRect(i) {
  const cols = 4, cw = 122, chh = 46, gx2 = 12, gy2 = 10;
  const left = LP.x + (LP.w - (cols * cw + (cols - 1) * gx2)) / 2;
  return { x: left + (i % cols) * (cw + gx2), y: LP.y + 68 + Math.floor(i / cols) * (chh + gy2), w: cw, h: chh };
}
// 测试 · 选关（网页版保留这个作弊入口：难度高，自己想练哪关就跳哪关）
const LP = { w: 568, h: 190, x: 196, y: 182 };
// 选关面板（只由作弊口令面板「选关」打开，设置标题栏不再放按钮）
function levelPickClick(x, y) {
  if (x < LP.x || x > LP.x + LP.w || y < LP.y || y > LP.y + LP.h) { levelPick = false; return; }
  for (let i = 0; i < LEVELS.length; i++) {
    const r = lpChipRect(i);
    if (x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) { jumpToLevel(i); levelPick = false; return; }
  }
}
function drawLevelPanel() {
  ctx.fillStyle = 'rgba(3,6,12,.74)'; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(12,22,38,.98)'; ctx.fillRect(LP.x, LP.y, LP.w, LP.h);
  ctx.strokeStyle = 'rgba(150,210,255,.7)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(LP.x + .5, LP.y + .5, LP.w - 1, LP.h - 1);
  ctx.fillStyle = '#dff2ff'; ctx.font = '700 15px "Microsoft YaHei"';
  ctx.fillText(T('测试 · 选关（作弊）', 'TEST · LEVEL SELECT (CHEAT)'), LP.x + 16, LP.y + 26);
  ctx.fillStyle = 'rgba(160,200,235,.65)'; ctx.font = '11px "Microsoft YaHei"';
  ctx.fillText(T('点一关直接跳过去：满血、重刷这关（自己练手用）', 'Click a level to jump straight there: full HP, fresh run'), LP.x + 16, LP.y + 48);
  for (let i = 0; i < LEVELS.length; i++) {
    const r = lpChipRect(i), hv = mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h;
    const cur = i === run.level;
    ctx.fillStyle = cur ? 'rgba(60,120,180,.82)' : hv ? 'rgba(40,80,130,.85)' : 'rgba(16,28,46,.85)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = cur ? 'rgba(170,230,255,.9)' : 'rgba(110,160,210,.45)'; ctx.lineWidth = 1;
    ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
    ctx.fillStyle = '#dceeff'; ctx.font = '700 12px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText((i + 1) + '. ' + (settings.lang === 'en' ? LEVELS[i].sub : LEVELS[i].name), r.x + r.w / 2, r.y + 27, r.w - 8);
    ctx.textAlign = 'left';
  }
}


function wipeSave() {
  for (const k of ['knight2d.perks', 'knight2d.wallet', 'knight2d.char', 'knight2d.skins.v1', 'knight2d.mage-trades.v1', 'knight2d.siege', 'knight2d.tutorialSeen', 'knight2d.checkpoint.v1']) {
    try { localStorage.removeItem(k); } catch (e) { }
  }
  try { localStorage.setItem('knight2d.wiped', '1'); } catch (e) { }
  location.reload();
}
function resetDlgRect() { const w = Math.min(520, VW - 80), h = 236; return { x: (VW - w) / 2, y: (VH - h) / 2, w, h }; }
function resetBtnRect(k) { const r = resetDlgRect(); const w = 190, h = 42; return { x: r.x + (k ? r.w - 24 - w : 24), y: r.y + r.h - 62, w, h }; }
function drawResetConfirm() {
  const r = resetDlgRect();
  ctx.fillStyle = 'rgba(2,4,8,.86)'; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(24,14,20,.98)'; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(255,120,140,.75)'; ctx.lineWidth = 2; ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  ctx.fillStyle = '#ffd0d8'; ctx.font = '700 20px "Microsoft YaHei"';
  ctx.fillText(T('确定要重新开始吗？', 'Start over from scratch?'), r.x + 26, r.y + 40);
  ctx.font = '13px "Microsoft YaHei"'; ctx.fillStyle = '#c9b9c0';
  ctx.fillText(T('这一步会永久删除：', 'This permanently erases:'), r.x + 26, r.y + 70);
  ctx.fillStyle = '#ffafb8';
  ctx.fillText(T('· 所有 Boss 技能（七技全清）', '· every boss skill you learned'), r.x + 26, r.y + 94);
  ctx.fillText(T('· 所有皮肤 / 已解锁角色 / 法师交易', '· all skins, unlocked characters and mage trades'), r.x + 26, r.y + 114);
  ctx.fillText(T('· 全部关卡进度、轮回层数、金币水晶钻石', '· all level progress, run count and coins / crystals / diamonds'), r.x + 26, r.y + 134);
  ctx.fillStyle = '#8f7f88'; ctx.fillText(T('删掉就找不回来了。', 'There is no undo.'), r.x + 26, r.y + 158);
  const labels = [T('取消', 'Cancel'), T('确认清空 · Erase', 'Erase everything')];
  for (let k = 0; k < 2; k++) {
    const b = resetBtnRect(k), hv = mouse.x > b.x && mouse.x < b.x + b.w && mouse.y > b.y && mouse.y < b.y + b.h;
    ctx.fillStyle = k ? (hv ? 'rgba(190,50,70,.95)' : 'rgba(120,30,44,.9)') : (hv ? 'rgba(40,80,130,.9)' : 'rgba(16,28,46,.9)');
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = k ? 'rgba(255,140,160,.8)' : 'rgba(120,175,230,.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(b.x + .5, b.y + .5, b.w - 1, b.h - 1);
    ctx.fillStyle = '#f2eef0'; ctx.font = '700 14px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText(labels[k], b.x + b.w / 2, b.y + 27); ctx.textAlign = 'left';
  }
}
function settingsClick(x, y) {
  if (resetConfirm) {
    const c0 = resetBtnRect(0), c1 = resetBtnRect(1);
    const hit = (b) => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h;
    if (hit(c1)) { resetConfirm = false; wipeSave(); return; }
    if (hit(c0)) resetConfirm = false;
    return;
  }
  if (IPAD_HINT.on) { if (ipadHintClick(x, y)) saveSettings(); return; }   // 提示卡开着：只认卡上两个按钮
  // 面板外面 → 直接关掉（iPad 上点一下别处就回到游戏，不用去找「返回游戏」按钮）
  if (x < SP.x || x > SP.x + SP.w || y < SP.y || y > SP.y + SP.h) {
    settingsOpen = false; levelPick = false; orderEdit = null;
    return;
  }
  if (orderEdit) { orderClick(x, y); return; }
  if (levelPick) { levelPickClick(x, y); return; }
  for (let i = 0; i < SET_ROWS.length; i++) {
    const r = setRowRect(i);
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;
    const id = SET_ROWS[i].id;
    if (id === 'ctrl') cycleCtrl();
    if (id === 'tutorial') { tutReplay(); return; }   // 重播：立刻从头开始，且不写 seen 标记
    if (id === 'duo') { settings.duo = !duoOn(); syncHint(); }
    if (id === 'reset') { resetConfirm = true; return; }
    if (id === 'diff') cycleDiff();
    if (id === 'level') { levelPick = true; orderSel = -1; }
    if (id === 'fx') cycleFx();
    if (id === 'hud') cycleHud();
    if (id === 'editlay') {                    // 拖的是触控按钮：不在 iPad 模式就先切过去
      if (!ipadMode()) { settings.ctrl = 'ipad'; saveSettings(); syncHint(); }
      saveSettings(); resetConfirm = false; btnEditStart(); return;
    }
    if (id === 'bsize') cycleBtnSize();
    if (id === 'order') { orderEdit = 'skill'; orderSel = -1; }
    if (id === 'morder') { orderEdit = 'melee'; orderSel = -1; }
    if (id === 'assist') settings.assist = !assistOn();
    if (id === 'aim') settings.aimLine = !settings.aimLine;
    if (id === 'shake') cycleShake();
    if (id === 'lang') toggleLang();
    if (id === 'close') settingsOpen = false;
    saveSettings();
    return;
  }
}
function drawSettings() {
  if (resetConfirm) { drawResetConfirm(); return; }
  ctx.fillStyle = 'rgba(3,6,12,.82)'; ctx.fillRect(0, 0, VW, VH);
  // 面板
  ctx.fillStyle = 'rgba(12,22,38,.96)';
  ctx.fillRect(SP.x, SP.y, SP.w, SP.h);
  ctx.strokeStyle = 'rgba(140,205,255,.65)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(SP.x + .5, SP.y + .5, SP.w - 1, SP.h - 1);
  ctx.fillStyle = 'rgba(140,205,255,.12)'; ctx.fillRect(SP.x, SP.y, SP.w, 44);
  ctx.fillStyle = '#dff2ff'; ctx.font = '700 18px "Microsoft YaHei"';
  ctx.fillText('设置 · SETTINGS', SP.x + 24, SP.y + 29);
  ctx.fillStyle = 'rgba(160,200,235,.6)'; ctx.font = '12px "Microsoft YaHei"';
  ctx.fillText('Esc 关闭', SP.x + SP.w - 76, SP.y + 29);

  for (let i = 0; i < SET_ROWS.length; i++) {
    const r = setRowRect(i), row = SET_ROWS[i];
    const hover = mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h;
    ctx.fillStyle = hover ? 'rgba(40,80,130,.75)' : 'rgba(16,28,46,.75)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = hover ? 'rgba(150,225,255,.8)' : 'rgba(80,120,170,.35)';
    ctx.lineWidth = 1; ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
    // 「返回」这行在选人界面叫「返回选人」，进游戏后叫「返回游戏」；「操作」行中英各一份
    ctx.fillStyle = '#cfe6ff'; ctx.font = '700 14px "Microsoft YaHei"';
    const labelTxt = row.id === 'close' ? (selecting ? T('返回选人', 'Back to select') : T('返回游戏', 'Back to game')) : T(row.label, row.en);
    ctx.fillText(labelTxt, r.x + 14, r.y + 13.5);
    ctx.fillStyle = 'rgba(150,185,215,.6)'; ctx.font = '10.5px "Microsoft YaHei"';
    ctx.fillText(T(row.hint, row.hintEn), r.x + 14, r.y + 22.5);
    if (row.id === 'ctrl') {
      ctx.fillStyle = ipadMode() ? '#9fe8ff' : '#8fa8c4'; ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(T(ctrlLabel(), ctrlLabelEn()), r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'tutorial') {
      ctx.fillStyle = '#ffd98a'; ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(T('▸ 重播', '▸ Replay'), r.x + r.w - 14, r.y + 19); ctx.textAlign = 'left';
    } else if (row.id === 'fx') {
      ctx.fillStyle = settings.fx === 'max' ? '#ffd98a' : settings.fx === 'std' ? '#9fe8ff' : '#8fa8c4';
      ctx.font = '700 14px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(fxLabel(), r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'hud') {
      ctx.fillStyle = '#9fe8ff'; ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(hudLabel(), r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'shake') {
      const k = shakeK();
      ctx.fillStyle = k >= .6 ? '#7fe0a8' : k > 0 ? '#ffd98a' : '#7a8798';
      ctx.font = '700 14px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(shakeLabel(), r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'aim' || row.id === 'assist' || row.id === 'duo') {
      const on = row.id === 'aim' ? settings.aimLine : row.id === 'assist' ? assistOn() : duoOn();
      ctx.fillStyle = on ? '#7fe0a8' : '#7a8798'; ctx.font = '700 15px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(on ? '开' : '关', r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'diff') {
      const k2 = settings.diff;
      ctx.fillStyle = k2 === 'hard' ? '#ff8a72' : k2 === 'easy' ? '#7fe0a8' : '#9fe8ff';
      ctx.font = '700 15px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(diffLabel(), r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'lang') {
      ctx.fillStyle = '#9fe8ff'; ctx.font = '700 15px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(settings.lang === 'en' ? 'English' : '中文', r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'reset') {
      ctx.fillStyle = '#ff8fa0'; ctx.font = '700 12px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(T('▸ 清空', '▸ wipe'), r.x + r.w - 14, r.y + 20); ctx.textAlign = 'left';
    } else if (row.id === 'bsize') {
      ctx.fillStyle = '#9fe8ff'; ctx.font = '700 14px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(btnSizeLabel() + '  ▸', r.x + r.w - 14, r.y + 19); ctx.textAlign = 'left';
    } else if (row.id === 'order' || row.id === 'morder') {
      const first = tr(row.id === 'order' ? skillOf(0).name : meleeOf(0).name);
      ctx.fillStyle = '#9fe8ff'; ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(T('第1格：', 'Slot 1: ') + first + '  ▸', r.x + r.w - 14, r.y + 17); ctx.textAlign = 'left';
    } else if (row.id === 'editlay') {
      ctx.fillStyle = '#9fe8ff'; ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(T('▸ 摆位', '▸ drag'), r.x + r.w - 14, r.y + 17); ctx.textAlign = 'left';
    }
  }
  // 成长曲线（只读）：学到的 Boss 技越多，生命与伤害越高（7 技满 = ×2）
  const pkPct = perkPct();
  ctx.fillStyle = pkPct > 0 ? 'rgba(255,225,150,.9)' : 'rgba(140,180,215,.5)';
  ctx.font = '12px "Microsoft YaHei"';
  ctx.fillText(T('已学 Boss 技 ' + perkN() + '/7 · 生命 +' + pkPct + '% · 攻击 +' + pkPct + '%',
    'Boss skills ' + perkN() + '/7 · HP +' + pkPct + '% · ATK +' + pkPct + '%'), SP.x + 24, SP.y + SP.h - 56);
  // 页脚两行：上面这行是已解锁的 Boss 技（打赢对应关底永久解锁，存在 localStorage 的 knight2d.perks），下面那行是当前按键
  const bsNames = BOSS_SKILLS.filter(s => player.bs.indexOf(s.id) >= 0).map(s => T(s.name, s.en));
  ctx.fillStyle = bsNames.length ? 'rgba(180,220,255,.75)' : 'rgba(140,180,215,.45)';
  ctx.font = '12px "Microsoft YaHei"';
  ctx.fillText(T('Boss 技 ', 'Boss skills ') + bsNames.length + '/' + BOSS_SKILLS.length
    + T('：', ': ') + (bsNames.length ? bsNames.join(' · ') : T('（还没解锁，打赢关底就学会）', '(none yet — beat a boss to learn)')),
    SP.x + 24, SP.y + SP.h - 38);
  ctx.fillStyle = 'rgba(140,180,215,.55)'; ctx.font = '12px "Microsoft YaHei"';
  ctx.fillText(T('当前按键 ', 'Current key ') + (player.slot + 1) + T('：', ': ') + tr(skillOf(player.slot).name), SP.x + 24, SP.y + SP.h - 20);
  if (orderEdit) drawOrderPanel();
  if (levelPick) drawLevelPanel();
}

// ── 新手引导的两种卡：开局引导卡 + 战斗中分步小卡 ──────────────────
function drawTutCard() {
  const T2 = (cn, en) => T(cn, en);
  const en = settings.lang === 'en';
  ctx.fillStyle = 'rgba(2,5,10,.62)'; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(10,20,36,.97)'; ctx.fillRect(TC.x, TC.y, TC.w, TC.h);
  ctx.strokeStyle = 'rgba(150,210,255,.75)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(TC.x + .5, TC.y + .5, TC.w - 1, TC.h - 1);
  ctx.fillStyle = 'rgba(140,205,255,.12)'; ctx.fillRect(TC.x, TC.y, TC.w, 52);
  ctx.fillStyle = 'rgba(255,206,110,.5)'; ctx.fillRect(TC.x, TC.y + 52, TC.w, 1);
  ctx.fillStyle = '#eaf6ff'; ctx.font = '900 24px "Microsoft YaHei"'; ctx.textAlign = 'left';
  ctx.fillText(T2('TUTORIAL · 键位', 'TUTORIAL · CONTROLS'), TC.x + 30, TC.y + 35);
  ctx.fillStyle = 'rgba(255,196,120,.9)'; ctx.font = '700 11px "Microsoft YaHei"'; ctx.textAlign = 'right';
  ctx.fillText(T2('必读 · 不能跳过', 'REQUIRED · CANNOT SKIP'), TC.x + TC.w - 30, TC.y + 34);
  ctx.textAlign = 'left';
  // 键位一览：PC 和 iPad 各自一份，按当前模式显示
  const iPadK = ipadMode();
  const rows = iPadK
    ? [['左下按键', 'Bottom-left keys', '← → 走（只管走路，不会再按到跳/冲刺）',
        '←/→ walk only (no jump/dash mis-taps)'],
       ['右下按键', 'Bottom-right keys', '跳 / 冲刺 / 举盾 · 举盾按住不放才挡',
        'Jump / Dash / Shield · hold the shield to keep it up'],
       ['换刀与技能', 'Blades & skills', '换刀点顶部近战条 · 换远程 / 放技能点顶部远程条',
        'Tap the top melee bar to swap blades · top ranged bar to switch or cast'],
       ['战场手势', 'Battlefield gestures', '点一下＝挥刀 · 按住＝连射 · 按住 1 秒再滑＝滑动攻击',
        'Tap = slash · hold = auto-fire · hold 1s then slide = swipe attack'],
       ['移动画面', 'Move the view', '1 秒内直接滑＝拖动画面（不是攻击）',
        'Slide within 1s = drag the view (not an attack)'],
       ['设置', 'Settings', '右上齿轮点一下就开；点面板外面一下就关',
        'Gear at top-right opens it; tap anywhere outside to close']]
    : [['移动', 'Move', 'A / D 左右走 · Space（或 W/↑）跳 · Shift 冲刺',
        'A / D walk · Space (or W/↑) jump · Shift dash'],
       ['近战', 'Melee', '左键挥刀 · 滚轮换 6 把武器 · 第三斩放剑气',
        'LMB swings · wheel swaps the 6 blades · 3rd hit sends a wave'],
       ['射击', 'Shoot', 'Q 灵矢（按住连射）· 右键按住瞄准、松开发射',
        'Q fires the bolt (hold = auto-fire) · hold RMB to aim, release to fire'],
       ['技能', 'Skills', '数字键 1~9 直接施放 · F 举盾（正面挡弹）',
        'Keys 1~9 cast directly · F raises the shield (blocks frontal shots)'],
       ['其它', 'Else', 'Esc / 右上齿轮 设置 · L 中英切换 · Enter 确认 / 重来',
        'Esc / top-right gear = settings · L switches language · Enter = confirm / retry']];
  rows.forEach((r, i) => {
    const y = TC.y + 84 + i * 46;
    ctx.fillStyle = 'rgba(120,185,255,.16)'; ctx.fillRect(TC.x + 24, y - 4, TC.w - 48, 40);
    ctx.fillStyle = '#8fd6ff'; ctx.font = '700 13px "Microsoft YaHei"';
    ctx.fillText(T2(r[0], r[1]), TC.x + 34, y + 14);
    ctx.fillStyle = '#dceeff'; ctx.font = '12.5px "Microsoft YaHei"';
    ctx.fillText(en ? r[3] : r[2], TC.x + 150, y + 14);
  });
  ctx.fillStyle = 'rgba(255,206,110,.85)'; ctx.font = '700 12px "Microsoft YaHei"';
  ctx.fillText(T2('接下来 8 步：每一步真的做了那个动作才会前进（不打断战斗）。',
    'Then 8 steps: each advances only when you actually do that action (the fight keeps going).'),
    TC.x + 30, TC.y + 84 + rows.length * 46 + 6);
  const b0 = tutBtnRect(0);
  const hv = mouse.x > b0.x && mouse.x < b0.x + b0.w && mouse.y > b0.y && mouse.y < b0.y + b0.h;
  ctx.fillStyle = hv ? 'rgba(74,150,220,.95)' : 'rgba(46,108,172,.9)';
  ctx.fillRect(b0.x, b0.y, b0.w, b0.h);
  ctx.strokeStyle = 'rgba(170,230,255,.95)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(b0.x + .5, b0.y + .5, b0.w - 1, b0.h - 1);
  ctx.fillStyle = '#f4fbff'; ctx.font = '900 18px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText(T2('我学会了 · 开始', 'GOT IT · START'), b0.x + b0.w / 2, b0.y + 32);
  ctx.textAlign = 'left';
}
function drawTutStepCard() {
  const s = TUT_STEPS[tut.step];
  if (!s) return;
  const w = 540, h = 70, x = (VW - w) / 2, y = ipadMode() ? VH - 214 : VH - 108;
  const fl = Math.max(0, Math.min(1, tut.flash));
  ctx.fillStyle = 'rgba(6,13,24,.82)'; ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = 'rgba(' + (150 + fl * 80) + ',' + (205 + fl * 40) + ',255,' + (.5 + fl * .45) + ')';
  ctx.lineWidth = 1.5; ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
  ctx.fillStyle = 'rgba(255,206,110,' + (.55 + fl * .45) + ')'; ctx.fillRect(x, y, 3, h);
  ctx.fillStyle = 'rgba(255,214,130,.9)'; ctx.font = '700 10px "Microsoft YaHei"';
  ctx.fillText('TUTORIAL ' + (tut.step + 1) + ' / ' + TUT_STEPS.length, x + 16, y + 18);
  // 8 个进度点
  for (let i = 0; i < TUT_STEPS.length; i++) {
    const dx = x + w - 16 - (TUT_STEPS.length - i) * 13;
    ctx.fillStyle = i < tut.step ? 'rgba(140,215,255,.9)' : i === tut.step ? 'rgba(255,214,130,.95)' : 'rgba(90,120,160,.45)';
    ctx.fillRect(dx, y + 11, 8, 8);
  }
  ctx.fillStyle = '#eaf6ff'; ctx.font = '900 16px "Microsoft YaHei"';
  ctx.fillText(T(s.cn, s.en), x + 16, y + 40);
  ctx.fillStyle = 'rgba(176,206,232,.8)'; ctx.font = '11.5px "Microsoft YaHei"';
  ctx.fillText(T(s.hcn, s.hen), x + 16, y + 58, w - 32);
}

// ── iPad 模式提示卡 ─────────────────────────────────────────
// 只在「切到 iPad 触控模式」的那一刻弹一次：告诉玩家电脑上更爽，并给一键切回来
const IPAD_HINT = { on: false, t: 0 };
function ipadHintShow() { IPAD_HINT.on = true; IPAD_HINT.t = 0; }
function ipadHintHide() { IPAD_HINT.on = false; }
function ipadHintRect() {
  const w = Math.min(660, VW - 48), h = 322;
  return { x: (VW - w) / 2, y: (VH - h) / 2, w, h };
}
function ipadHintBtnRect(i) {
  const r = ipadHintRect(), bw = (r.w - 68) / 2;
  return { x: r.x + 34 + i * (bw + 24), y: r.y + r.h - 70, w: bw, h: 46 };
}
function ipadHintClick(x, y) {
  for (let i = 0; i < 2; i++) {
    const b = ipadHintBtnRect(i);
    if (x < b.x || x > b.x + b.w || y < b.y || y > b.y + b.h) continue;
    if (i === 0) { settings.ctrl = 'pc'; saveSettings(); syncHint(); }   // 切回电脑模式
    ipadHintHide();
    return true;
  }
  return false;
}
function drawIpadHint() {
  const r = ipadHintRect();
  ctx.fillStyle = 'rgba(2,5,10,.72)'; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(10,20,36,.97)'; ctx.fillRect(r.x, r.y, r.w, r.h);
  ctx.strokeStyle = 'rgba(255,206,110,.8)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
  ctx.fillStyle = 'rgba(255,206,110,.14)'; ctx.fillRect(r.x, r.y, r.w, 52);
  ctx.fillStyle = 'rgba(255,206,110,.6)'; ctx.fillRect(r.x, r.y + 52, r.w, 1);
  ctx.fillStyle = '#ffe8b6'; ctx.font = '900 21px "Microsoft YaHei"'; ctx.textAlign = 'left';
  ctx.fillText(T('建议用电脑玩', 'PLAY ON A COMPUTER'), r.x + 30, r.y + 34);
  ctx.fillStyle = 'rgba(160,205,240,.7)'; ctx.font = '700 11px "Microsoft YaHei"'; ctx.textAlign = 'right';
  ctx.fillText(T('iPad 触控模式', 'iPad TOUCH MODE'), r.x + r.w - 30, r.y + 33);
  ctx.textAlign = 'left';
  const lines = settings.lang === 'en'
    ? ["You just switched to iPad touch mode.",
       'Same save file — a computer plays much better: the mouse aims where you',
       'point, keys cast faster, the picture is bigger and nothing drops frames.',
       'Switch back any time: Esc → Controls → PC.']
    : ['你刚切到了 iPad 触控模式。',
       '存档是同一个，但电脑上明显更爽：鼠标指哪打哪，技能键更跟手，',
       '画面更大、不掉帧。想回到键鼠，随时一键切回。',
       '位置：Esc → 操作 → PC（就是刚才那一行）。'];
  ctx.font = '13.5px "Microsoft YaHei"';
  for (let i = 0; i < lines.length; i++) {
    ctx.fillStyle = i === 1 || i === 2 ? '#d8ecff' : 'rgba(176,206,232,.8)';
    ctx.fillText(lines[i], r.x + 30, r.y + 86 + i * 24, r.w - 60);
  }
  const btns = [[T('切回电脑模式 · Back to PC', 'Back to PC'), true], [T('继续用触控 · Keep touch', 'Keep touch'), false]];
  for (let k = 0; k < 2; k++) {
    const b = ipadHintBtnRect(k), acc = btns[k][1];
    const hv = mouse.x > b.x && mouse.x < b.x + b.w && mouse.y > b.y && mouse.y < b.y + b.h;
    ctx.fillStyle = acc ? (hv ? 'rgba(196,150,74,.95)' : 'rgba(150,110,52,.9)') : (hv ? 'rgba(40,72,110,.85)' : 'rgba(20,36,58,.8)');
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = acc ? 'rgba(255,220,150,.95)' : 'rgba(110,150,195,.55)'; ctx.lineWidth = 1.5;
    ctx.strokeRect(b.x + .5, b.y + .5, b.w - 1, b.h - 1);
    ctx.fillStyle = acc ? '#fff6e2' : 'rgba(200,225,245,.85)';
    ctx.font = acc ? '900 15px "Microsoft YaHei"' : '700 14px "Microsoft YaHei"';
    ctx.textAlign = 'center';
    ctx.fillText(btns[k][0], b.x + b.w / 2, b.y + 29, b.w - 16);
    ctx.textAlign = 'left';
  }
}
function drawTutorial() {
  if (tut.card) { drawTutCard(); return; }
  if (tut.active && !selecting && !settingsOpen) drawTutStepCard();
}

// 排序子面板：点两格交换，改完立刻生效并存盘
function drawOrderPanel() {
  const melee = orderEdit === 'melee';
  ctx.fillStyle = 'rgba(3,6,12,.7)'; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(12,22,38,.98)'; ctx.fillRect(OP.x, OP.y, OP.w, OP.h);
  ctx.strokeStyle = 'rgba(140,205,255,.75)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(OP.x + .5, OP.y + .5, OP.w - 1, OP.h - 1);
  ctx.fillStyle = 'rgba(140,205,255,.12)'; ctx.fillRect(OP.x, OP.y, OP.w, 40);
  ctx.fillStyle = '#dff2ff'; ctx.font = '700 17px "Microsoft YaHei"';
  ctx.fillText(melee ? '近战武器排序 · 滚轮顺序' : '远程技能排序 · 1~9 键位', OP.x + 20, OP.y + 27);
  ctx.fillStyle = 'rgba(160,200,235,.55)'; ctx.font = '11px "Microsoft YaHei"';
  ctx.fillText(orderSel < 0 ? T('先点一格，再点另一格交换', 'Click one slot, then another, to swap')
    : T('已选中第 ', 'Selected slot ') + (orderSel + 1) + T(' 格，点另一格交换', ' — click another to swap'),
    OP.x + 20, OP.y + 50 - 0);

  const n = melee ? MELEE.length : SKILLS.length;
  const arr = melee ? settings.morder : settings.order;
  for (let i = 0; i < n; i++) {
    const r = orderChipRect(i), s = melee ? MELEE[arr[i]] : SKILLS[arr[i]];
    const sel = orderSel === i;
    const hov = mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h;
    ctx.fillStyle = sel ? 'rgba(255,180,90,.30)' : hov ? 'rgba(40,80,130,.8)' : 'rgba(16,28,46,.85)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = sel ? 'rgba(255,205,130,.95)' : hov ? 'rgba(150,225,255,.8)' : 'rgba(80,120,170,.4)';
    ctx.lineWidth = sel ? 2 : 1; ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
    ctx.fillStyle = sel ? '#ffe1b0' : 'rgba(190,225,255,.8)'; ctx.font = '700 10px "Microsoft YaHei"';
    ctx.fillText(melee ? String(i + 1) : String(i + 1), r.x + 5, r.y + 13);
    ctx.textAlign = 'center';
    ctx.fillStyle = sel ? '#fff6e6' : '#dff2ff'; ctx.font = '700 12px "Microsoft YaHei"';
    // 名字长的（4 字）缩小一点塞进格子
    ctx.fillText(s.name, r.x + r.w / 2, r.y + 40, r.w - 8);
    ctx.fillStyle = melee ? 'rgba(255,200,150,.6)' : (s.color || 'rgba(190,225,255,.7)');
    ctx.font = '9px "Microsoft YaHei"';
    ctx.fillText(melee ? tr('滚轮') : T('键 ', 'KEY ') + (i + 1), r.x + r.w / 2, r.y + 60, r.w - 6);
    ctx.textAlign = 'left';
  }
  // 按钮
  const b0 = orderBtnRect(0), b1 = orderBtnRect(1);
  for (const [b, txt, cc] of [[b0, '还原默认', 'rgba(90,130,180,.28)'], [b1, '完成', 'rgba(120,220,170,.45)']]) {
    const hov = mouse.x > b.x && mouse.x < b.x + b.w && mouse.y > b.y && mouse.y < b.y + b.h;
    ctx.fillStyle = hov ? 'rgba(40,80,130,.9)' : 'rgba(16,28,46,.9)';
    ctx.fillRect(b.x, b.y, b.w, b.h);
    ctx.strokeStyle = hov ? 'rgba(170,235,255,.9)' : cc;
    ctx.lineWidth = 1; ctx.strokeRect(b.x + .5, b.y + .5, b.w - 1, b.h - 1);
    ctx.fillStyle = hov ? '#eaf8ff' : 'rgba(205,230,250,.85)';
    ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText(txt, b.x + b.w / 2, b.y + 21);
    ctx.textAlign = 'left';
  }
}

// 残敌标记：场上只剩 5 只以内时，给每只画箭头 + 名字 + 血量；
// 跑到画面外的，就在屏幕边上画一个指向它的箭头（附距离），不用满地找
function drawStragglers() {
  const live = enemies.filter(e => !e.dead);
  if (!live.length || live.length > 5) return;
  if (run.phase !== 'wave' && run.phase !== 'intro') return;
  const now = performance.now();
  const pulse = .5 + .5 * Math.sin(now * .006);
  for (const e of live) {
    const wx = e.x - camera.x;
    const wy = e.y - e.h - camera.y;
    const on = wx > 26 && wx < VW - 26 && wy > 96 && wy < VH - 34;
    const tint = e.boss ? '255,120,140' : e.k === 'skyshot' ? '150,212,255'
      : e.k === 'caster' || e.k === 'hex' ? '190,160,255' : e.k === 'imp' ? '255,140,205' : '255,150,170';
    if (on) {
      // 头顶浮动的指示箭头
      const bob = Math.sin(now * .005 + e.x * .05) * 4;
      const ty = wy - 22 + bob;
      ctx.globalAlpha = .55 + pulse * .45;
      ctx.fillStyle = `rgb(${tint})`;
      ctx.beginPath();
      ctx.moveTo(wx, ty + 7); ctx.lineTo(wx - 8, ty - 4); ctx.lineTo(wx + 8, ty - 4);
      ctx.closePath(); ctx.fill();
      ctx.globalAlpha = 1;
      // 名字
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(${tint},.95)`; ctx.font = '700 11px "Microsoft YaHei"';
      ctx.fillText(e.name, wx, ty - 9);
      // 血条不在这画了：头顶血条只有 drawEnemy 那一条，Boss 走 drawBossBar
      ctx.textAlign = 'left';
    } else {
      // 屏幕边缘的指向箭头
      const cx = VW / 2, cy = VH / 2;
      let dx = wx - cx, dy = (e.y - e.h * .5 - camera.y) - cy;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) dy = -1;
      const ang = Math.atan2(dy, dx);
      const ax = clamp(cx + Math.cos(ang) * (VW / 2 - 44), 34, VW - 34);
      const ay = clamp(cy + Math.sin(ang) * (VH / 2 - 44), 96, VH - 36);
      ctx.save();
      ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.globalAlpha = .6 + pulse * .4;
      ctx.fillStyle = `rgb(${tint})`;
      ctx.beginPath();
      ctx.moveTo(13, 0); ctx.lineTo(-6, -8); ctx.lineTo(-3, 0); ctx.lineTo(-6, 8);
      ctx.closePath(); ctx.fill();
      ctx.restore();
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.fillStyle = `rgba(${tint},.9)`; ctx.font = '700 10px "Microsoft YaHei"';
      ctx.fillText(e.name, ax, ay + (ay > VH - 70 ? -12 : 18));
      ctx.textAlign = 'left';
    }
  }
}

// 阵亡演出：骑士被黑气吞掉 —— 颜色被一点点抽走，最后只剩剪影和两点猩红
function drawCorrupt() {
  const k = clamp((run.t - .18) / .8, 0, 1);
  if (k <= 0) return;
  const p = player, sx = p.x - camera.x, sy = p.y - camera.y;
  const wall = performance.now() * .001;

  // ⓪ 先在身后铺一层冷紫雾，剪影压上去才有轮廓
  const halo = ctx.createRadialGradient(sx, sy - 40, 8, sx, sy - 40, 92);
  halo.addColorStop(0, `rgba(104,28,158,${.38 * k})`);
  halo.addColorStop(.58, `rgba(58,10,98,${.2 * k})`);
  halo.addColorStop(1, 'transparent');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 96, sy - 136, 192, 192);

  // ① 同一套精灵再画一遍，只是亮度打到 0 —— 用一条自下而上的裁剪，让黑色是从脚往上「长」的
  const topY = sy - 84 * k;
  ctx.save();
  ctx.beginPath(); ctx.rect(sx - 74, topY, 148, (sy + 10) - topY); ctx.clip();
  if ('filter' in ctx) ctx.filter = 'brightness(0) saturate(0)';
  ctx.globalAlpha = 1;
  const keepInv = p.invT; p.invT = 0;
  drawPlayer();
  p.invT = keepInv;
  if ('filter' in ctx) ctx.filter = 'none';
  ctx.restore();

  // ② 黑气从脚底顺着身子往上爬（用发光紫画，黑夜里才看得见它在缠人）
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const ph = wall * 1.7 + i * 1.7;
    ctx.beginPath();
    for (let s = 0; s <= 1.001; s += .07) {
      const y = sy - s * 76 * k;
      const x = sx + Math.sin(ph + s * 5.2) * (10 + i * 2) * s * k;
      if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(${i % 2 ? '96,36,180' : '150,58,226'},${(.34 + .28 * k) * k})`;
    ctx.lineWidth = 5 - i * .5;
    ctx.stroke();
  }
  ctx.restore();

  // ③ 胸腔裂开一团深紫核，随心跳鼓动
  const pul = .55 + .45 * Math.sin(wall * 9);
  const rg = ctx.createRadialGradient(sx, sy - 46, 2, sx, sy - 46, 28 + 24 * k);
  rg.addColorStop(0, `rgba(190,26,72,${.5 * k * pul})`);
  rg.addColorStop(.55, `rgba(72,10,52,${.42 * k})`);
  rg.addColorStop(1, 'transparent');
  ctx.fillStyle = rg;
  ctx.beginPath(); ctx.arc(sx, sy - 46, 28 + 24 * k, 0, TAU); ctx.fill();

  // ④ 最后眼睛烧成两点猩红
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const eyeY = sy - 60, ek = clamp((k - .25) / .75, 0, 1);
  for (const dx of [-5, 5]) {
    const eg = ctx.createRadialGradient(sx + dx, eyeY, 0, sx + dx, eyeY, 5 + 8 * ek);
    eg.addColorStop(0, `rgba(255,66,74,${.9 * ek})`);
    eg.addColorStop(.5, `rgba(200,20,50,${.5 * ek})`);
    eg.addColorStop(1, 'transparent');
    ctx.fillStyle = eg;
    ctx.fillRect(sx + dx - 14, eyeY - 14, 28, 28);
  }
  ctx.restore();
}

// ── 渲染 ────────────────────────────────────────────────────────
function beginPixelWorld() {
  ctx = pctx;
  ctx.setTransform(1 / PS, 0, 0, 1 / PS, 0, 0);
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, VW, VH);
  const amp = Math.min(7, shake) * shakeK();
  const sx = rand(-1, 1) * amp, sy = rand(-1, 1) * amp;
  ctx.save();
  ctx.translate(sx, sy);
  const zk = shakeK();
  if (zoom * zk > .001) {
    ctx.translate(VW / 2, VH / 2); ctx.scale(1 + zoom * zk, 1 + zoom * zk); ctx.translate(-VW / 2, -VH / 2);
  }
}
function render() {
  const mainCtx = ctx;
  if (selecting) {                       // 选人界面：整屏全分辨率
    mainCtx.setTransform(1, 0, 0, 1, 0, 0);
    mainCtx.clearRect(0, 0, VW, VH);
    drawSelect();
    if (settingsOpen) drawSettings();    // 选人界面的设置面板（同一个 drawSettings）
    else drawGearBtn();                  // 右上角齿轮：语言按钮右边的设置入口（trial-hub 换掉 drawSelect 时也照样画上）
    if (IPAD_HINT.on) drawIpadHint();    // 刚切到 iPad 模式：提示电脑上更爽
    drawSplash();                        // 启动动画（标题 + 作者）
    drawCheat();                         // F8 作弊台（最上层，不受缩放影响）
    return;
  }
  // 世界层：半分辨率画到 pv，再整数放大 → 像素块
  beginPixelWorld();
  drawBg();
  for (const e of enemies) if (e.giant) drawGiant(e);   // 终局巨像：背景板，压在地形后面
  drawPlats();
  for (const e of enemies) {
    if (!e.dead && e.blinkTarget) {
      drawVoidRift(e.blinkTarget.x - camera.x, e.blinkTarget.y - camera.y, e.blinkTarget.remaining);
    }
    if (!e.giant) drawEnemy(e);
    drawTeleWarn(e);             // 出手预警：这招会打哪条线 / 哪片范围（贴地在怪脚下，画在角色下面）
  }
  drawPicks();                 // 掉落物（金币/水晶/钻石/爱心）
  drawPlayer();
  bsDraw(ctx);                 // Boss 技自己的画面（狗 / 岩浆柱 / 冰壳…）
  drawGate();                  // 牢门：贴着这关的出口 / 入口
  if (run.phase === 'dead') drawCorrupt();     // 阵亡：黑气侵染的死亡演出
  drawFx();                    // 特效画在最上层（满级时铺满，受不了可在设置里降到精简）
  ctx.restore();
  drawFsWarn();                // 全屏招预警：四边红光 + 中央大字
  post();
  // 主画布：像素放大 + 全分辨率 HUD
  ctx = mainCtx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, VW, VH);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(pv, 0, 0, VW, VH);
  ctx.imageSmoothingEnabled = true;
  drawHUD();
  drawStragglers();
  drawTouchControls();   // iPad：左下走路 + 右下 跳/冲刺/举盾（技能与换刀点上排技能条）
  drawTutorial();        // 新手引导：开局引导卡 / 战斗中的分步小卡
  if (settingsOpen) drawSettings();
  if (IPAD_HINT.on) drawIpadHint();     // 刚切到 iPad 模式：提示电脑上更爽
  drawSplash();          // 启动动画（标题 + 作者）
  drawCheat();           // F8 作弊台（最上层）
}

// ── iPad 触控（设备操作模式）────────────────────────────────────
// 按钮按 960×540 逻辑坐标画，跟画布一起缩放；用 Pointer Events，天然支持多点触控
// 布局：左下只放走路（左手拇指），右下只放 跳 / 冲刺 / 举盾（右手拇指），中间大片留空防误触
// 换刀、换远程技能、技能施放都在顶部技能条上点，不再在底部重复做键
const TOUCH_BTNS = [
  // 左下：走路（大按钮，好按也不用找）
  { id: 'left', x: 18, y: 438, w: 100, h: 84, label: '←', key: 'KeyA', hold: true, fs: 30 },
  { id: 'right', x: 128, y: 438, w: 100, h: 84, label: '→', key: 'KeyD', hold: true, fs: 30 },
  // 右下：三个动作键，彼此隔开 12px，跳 / 冲刺 / 举盾
  { id: 'jump', x: 610, y: 438, w: 104, h: 84, label: '跳', labelEn: 'JUMP', key: 'Space', hold: false, fs: 22 },
  { id: 'dash', x: 726, y: 438, w: 104, h: 84, label: '冲刺', labelEn: 'DASH', key: 'ShiftLeft', hold: false, fs: 18 },
  { id: 'shield', x: 842, y: 438, w: 104, h: 84, label: '举盾', labelEn: 'SHIELD', key: 'KeyF', hold: true, fs: 20 },
];
// 按钮的「出厂位置」：复位时回到这里；拖过的按存盘的坐标来
const BTN_HOME = TOUCH_BTNS.map(b => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h, fs: b.fs || 14 }));
// 出厂矩形（或玩家拖过的位置）+ 出厂尺寸：缩放永远按这一份算，来回调不会越缩越小
function btnBase(b) {
  const h = BTN_HOME.find(o => o.id === b.id) || b;
  const c = layout.btns[b.id];
  return { x: c ? c.x : h.x, y: c ? c.y : h.y, w: h.w, h: h.h, fs: h.fs || 14 };
}
// 按钮大小：尺寸按倍数长、底边往上长；走路键贴左、动作键贴右，放大后不会撞在一起
function applyBtnSize() {
  const k = settings.btnSize || 1;
  const byId = {};
  for (const b of TOUCH_BTNS) {
    const s = btnBase(b);
    // 宽度按倍数长，高度长得慢一点，放大到 1.8× 才不会吃掉半个画面
    b.w = Math.round(s.w * k);
    b.h = Math.round(s.h * (1 + (k - 1) * 0.5));
    b.y = Math.round(VH - 6 - b.h);
    // 字号放得比按钮保守一点，1.8× 也不会把字挤爆
    b.fs = Math.max(10, Math.round(s.fs * (1 + (k - 1) * 0.5)));
    b.x = Math.round(s.x + s.w / 2 - b.w / 2);
    byId[b.id] = b;
  }
  const dragged = id => {
    const h = BTN_HOME.find(o => o.id === id), c = layout.btns[id];
    return !!(c && h && Math.abs(c.x - h.x) > 0.5);
  };
  const G1 = ['left', 'right'], G2 = ['jump', 'dash', 'shield'];
  if (!G1.some(dragged)) {
    let x = 6;
    for (const id of G1) { const b = byId[id]; b.x = Math.round(x); x += b.w + 6; }
  }
  if (!G2.some(dragged)) {
    let r = VW - 6;
    for (const id of G2.slice().reverse()) { const b = byId[id]; b.x = Math.round(r - b.w); r -= b.w + 6; }
  }
  // 玩家自己拖过的位置优先，只做"别叠上、别出界"的兜底
  const list = TOUCH_BTNS.slice().sort((a, b) => a.x - b.x);
  let right = -1e9;
  for (const b of list) { if (b.x < right + 6) b.x = right + 6; right = b.x + b.w; }
  const over = right - (VW - 4);
  if (over > 0) for (const b of list) b.x -= over;
  let minX = 1e9;
  for (const b of list) minX = Math.min(minX, b.x);
  if (minX < 4) for (const b of list) b.x += 4 - minX;
  for (const b of list) b.x = Math.round(b.x);
}
function applyBtnLayout() {
  for (const b of TOUCH_BTNS) {
    const h = BTN_HOME.find(o => o.id === b.id), c = layout.btns[b.id];
    if (h) { b.x = h.x; b.y = h.y; b.w = h.w; b.h = h.h; b.fs = h.fs; }
    if (c) { b.x = c.x; b.y = c.y; }
  }
  applyBtnSize();
}
applyBtnLayout();
const touchPts = new Map();     // pointerId -> 按钮（一个指针按一个键，互不干扰）
const fieldPts = new Map();     // pointerId -> 战场上的手指（点=挥刀 / 按住=连射）
const touchLit = {};            // id -> 高亮剩余时间（点一下就亮一下）
function touchAt(x, y) {
  if (!ipadMode()) return null;
  for (let i = TOUCH_BTNS.length - 1; i >= 0; i--) {          // 后画的在上面，先命中
    const b = TOUCH_BTNS[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b;
  }
  return null;
}
function skillSlotAt(x, y) {
  if (!ipadMode()) return -1;
  for (let i = 0; i < SKILLS.length; i++) {
    const r = rangeRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}
// ── 摆位模式：设置里点「按钮布局」进来，拖按钮 / 近战格 / 技能格，松手就记住 ──
// 世界冻结，画面上所有能拖的东西描一圈虚线；点空白处收工，右上「复位全部」回出厂。
let btnEdit = false, dragItem = null;
function editResetRect() { return { x: 660, y: 42, w: 120, h: 30 }; }
function editItems() {
  const list = [];
  for (const b of TOUCH_BTNS) list.push({ g: 'btns', id: b.id, x: b.x, y: b.y, w: b.w, h: b.h });
  for (let i = 0; i < MELEE.length; i++) { const r = meleeRect(i); list.push({ g: 'melee', id: i, x: r.x, y: r.y, w: r.w, h: r.h }); }
  for (let i = 0; i < SKILLS.length; i++) { const r = rangeRect(i); list.push({ g: 'slots', id: i, x: r.x, y: r.y, w: r.w, h: r.h }); }
  return list;
}
function dragTargetAt(x, y) {
  const items = editItems();
  for (let i = items.length - 1; i >= 0; i--) {
    const it = items[i];
    if (x >= it.x && x <= it.x + it.w && y >= it.y && y <= it.y + it.h) return it;
  }
  return null;
}
function btnEditStart() {
  btnEdit = true; dragItem = null;
  settingsOpen = false; orderEdit = null; levelPick = false;
  clearTouchInput(); pressed.clear(); mouse.clicked = false; mouse.down = false;
}
function btnEditDown(ev) {
  const p = toLogical(ev);
  const rb = editResetRect();
  if (p.x >= rb.x && p.x <= rb.x + rb.w && p.y >= rb.y && p.y <= rb.y + rb.h) {
    resetLayout(); applyBtnLayout(); dragItem = null;
    floatText(player.x, player.y - 76, T('已复位', 'Reset'), '#9fe8ff', 16);
    return;
  }
  const it = dragTargetAt(p.x, p.y);
  if (!it) { btnEdit = false; saveLayout(); return; }        // 点空白：收工
  dragItem = { it, ox: p.x - it.x, oy: p.y - it.y };
  try { cvs.setPointerCapture(ev.pointerId); } catch (e) {}
}
function btnEditMove(ev) {
  if (!dragItem) return;
  const p = toLogical(ev), it = dragItem.it;
  const nx = Math.round(clamp(p.x - dragItem.ox, 0, VW - it.w));
  const ny = Math.round(clamp(p.y - dragItem.oy, 0, VH - it.h));
  if (it.g === 'btns') {          // 按钮按「放大前」的坐标存，换个倍数也不会跳位
    const bh = BTN_HOME.find(o => o.id === it.id) || it;
    layout.btns[it.id] = { x: Math.round(nx + it.w / 2 - bh.w / 2), y: Math.round(ny + it.h / 2 - bh.h / 2) };
    applyBtnLayout();
  } else {
    layout[it.g][it.id] = { x: nx, y: ny };
  }
  it.x = nx; it.y = ny;                                      // 拖动中立刻跟手
}
function btnEditUp() { if (dragItem) { dragItem = null; saveLayout(); } }
function touchDown(b) {
  touchLit[b.id] = .2;
  if (b.quick != null) { selectSlot(b.quick); if (!player.shellUp) castSelected(); handAct = .5; return; }
  if (b.swapMelee) {                                  // 没有滚轮：点一下换下一把刀
    meleeIdx = (meleeIdx + 1) % MELEE.length; meleeStage = 0;
    floatText(player.x, player.y - 70, tr(meleeOf(meleeIdx).name), '#cfe6ff', 15);
    return;
  }
  if (b.melee) { vMelee = true; handAct = .5; return; }
  if (b.hold) { vkeys.add(b.key); legAct = .5; return; }
  vpressed.add(b.key);
  if (b.key === 'ShiftLeft') legAct = .5;
  if (b.key === 'KeyQ') handAct = .5;
}
function touchUp(b) {
  if (!b) return;
  if ([...touchPts.values()].some(other => other.id === b.id)) return;
  if (b.melee) { vMelee = false; return; }
  if (b.hold && b.key) vkeys.delete(b.key);
}
function touchRelease(ev) {
  if (btnEdit) { btnEditUp(); return; }        // 摆位模式：抬手就存盘
  const fp = fieldPts.get(ev.pointerId);
  if (fp) {                                    // 战场上抬起手指：短按 = 朝那挥一刀；长按 = 停火
    fieldPts.delete(ev.pointerId);
    if (touchAim.id === ev.pointerId) touchAim.has = false;
    const nowMs = performance.now();
    const held = nowMs - fp.t0;
    const wasPan = touchGesture.mode === 'pan' && touchGesture.id === ev.pointerId;
    const wasSwipe = touchGesture.mode === 'swipe' && touchGesture.id === ev.pointerId;
    if (touchGesture.id === ev.pointerId) touchGesture.mode = 'none';
    if (ev.type !== 'pointerup') return; // Losing capture is never an attack.
    if (wasPan) return;                        // 移动画面：抬手不算攻击
    if (wasSwipe) return;                      // 滑动式攻击：攻击已经在滑动时打出去了
    // 按住满 1 秒（即便低帧率下计时没跟上）= 已经是滑动式攻击，抬手不再补一刀
    if (held >= TOUCH_HOLD_MS) return;
    if (held < TOUCH_TAP_MS && !player.shellUp && player.lockT <= 0) {
      // 极短的点按（按下即抬）也强制朝手指方向，不依赖自动瞄准
      // fp 是屏幕逻辑坐标，touchAim 存的是世界坐标，必须补上相机偏移（少这一步方向会整体偏左上）
      touchAim.x = fp.x + camera.x; touchAim.y = fp.y + camera.y; touchAim.has = true;
      player.face = touchAim.x >= player.x ? 1 : -1;
      meleeAttack();
      touchAim.has = false;
    }
    return;
  }
  const b = touchPts.get(ev.pointerId);
  if (!b) return;
  touchPts.delete(ev.pointerId);
  touchUp(b);
}
cvs.addEventListener('pointerdown', ev => {
  if (ev.pointerType !== 'mouse') lastTouchAt = performance.now();
  if (splash.active) { splashSkip(); ev.preventDefault(); return; }   // 启动动画：点一下跳过
  if (btnEdit) { ev.preventDefault(); btnEditDown(ev); return; }   // 摆位模式：鼠标/手指都能拖
  // 兜底：真手指（粗指针设备）第一次碰到画面，就自动切成 iPad 触控模式 —— 平板上没有键盘也没有鼠标
  if (!ipadMode() && ev.pointerType !== 'mouse' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) {
    settings.ctrl = 'ipad'; saveSettings(); syncHint(); ipadHintShow();
  }
  if (!ipadMode()) return;                      // PC 模式：这里完全不管，鼠标手感照旧
  if (ev.pointerType === 'mouse') return;
  ev.preventDefault();
  const p = toLogical(ev);
  if (IPAD_HINT.on) { mouse.x = p.x; mouse.y = p.y; mouse.clicked = true; return; }   // 提示卡开着：只当卡上的点击
  if (settingsOpen || window.hubMageActive) { mouse.x=p.x; mouse.y=p.y; mouse.clicked=true; return; }
  if (selecting) { mouse.x = p.x; mouse.y = p.y; mouse.clicked = true; return; }   // 选人界面：点卡片/按钮
  if (tut.card) { mouse.x = p.x; mouse.y = p.y; mouse.clicked = true; return; }    // 引导卡开着：只当 UI 点击（别顺手按下虚拟键）
  // 钟：靠近钟时右下动作键上方有单独按钮，命中就敲钟（这次点按不再当挥刀）
  if (window.XZ_BELL_AT && window.XZ_BELL_AT(p.x, p.y)) { ev.preventDefault(); return; }
  const b = touchAt(p.x, p.y);
  if (b) {
    ev.preventDefault();
    touchPts.set(ev.pointerId, b);
    touchDown(b);
    try { cvs.setPointerCapture(ev.pointerId); } catch (e) { }
    return;
  }
  const s = skillSlotAt(p.x, p.y);              // 技能槽 1~9 直接点（等于按数字键）
  if (s >= 0) {
    ev.preventDefault();
    selectSlot(s); if (!player.shellUp) castSelected(); handAct = .5;
    touchLit['slot' + s] = .2;
    return;
  }
  //  其它区域：点是「朝那挥一刀」，按住不放是「朝那连射」
  if (gearHit(p.x, p.y) || langHit(p.x, p.y)) { mouse.x = p.x; mouse.y = p.y; mouse.clicked = true; return; }  // 右上角齿轮/语言：纯 UI 点击
  // 测试台小点（右下侧、举盾键上方）：iPad 没键盘也能开；没解锁就先要口令
  if (Math.hypot(p.x - (VW - 20), p.y - (VH - 118)) < 24) { mouse.x = p.x; mouse.y = p.y; mouse.clicked = true; return; }
  if (run.phase === 'dead' || run.phase === 'win') {    // 没有键盘也要能重开：点一下画面 = Enter
    pressed.add('Enter');
    return;
  }
  ev.preventDefault();
  if (fieldPts.size) return; // only one aiming finger
  fieldPts.set(ev.pointerId, { t0: performance.now(), x: p.x, y: p.y });
  touchAim.has = true; touchAim.id = ev.pointerId; touchAim.t0 = performance.now();
  touchAim.x = p.x + camera.x; touchAim.y = p.y + camera.y;
  // 手势起点：先按住不动 1 秒 → 之后滑动是「滑动式攻击」；1 秒内就滑 → 「移动画面」
  touchGesture.mode = 'press'; touchGesture.id = ev.pointerId;
  touchGesture.sx = p.x; touchGesture.sy = p.y; touchGesture.x = p.x; touchGesture.y = p.y;
  touchGesture.moved = 0; touchGesture.holdT = 0; touchGesture.swipeCD = 0; touchGesture.swipeDir = 0;
  try { cvs.setPointerCapture(ev.pointerId); } catch (e) { }
  return;
});
// 按住在战场上滑动：改方向（朝手指指的那边打）
cvs.addEventListener('pointermove', ev => {
  if (btnEdit) { btnEditMove(ev); return; }
  // Roll a thumb between the two movement keys without releasing shield/jump.
  const held = touchPts.get(ev.pointerId);
  if (held && (held.id === 'left' || held.id === 'right')) {
    const pos = toLogical(ev), next = touchAt(pos.x, pos.y);
    if (next && next !== held && (next.id === 'left' || next.id === 'right')) {
      touchPts.set(ev.pointerId, next);
      touchUp(held); touchDown(next);
    }
    return;
  }        // 摆位模式：拖着走
  if (!ipadMode()) return;
  const fp = fieldPts.get(ev.pointerId);
  if (!fp) return;
  const p = toLogical(ev);
  fp.x = p.x; fp.y = p.y;
  touchAim.x = p.x + camera.x; touchAim.y = p.y + camera.y;
  // 手势跟踪：未满 1 秒就滑动 → 移动画面（拖动视角）；满 1 秒后滑动 → 滑动式攻击
  const heldMs = performance.now() - fp.t0;
  if (touchGesture.mode === 'press' && touchGesture.id === ev.pointerId) {
    const dx = p.x - touchGesture.sx, dy = p.y - touchGesture.sy;
    const d = Math.hypot(dx, dy);
    if (d > touchGesture.moved) touchGesture.moved = d;
    touchGesture.x = p.x; touchGesture.y = p.y;
    if (d > TOUCH_SLIDE_PX) {
      if (heldMs >= TOUCH_HOLD_MS || touchGesture.holdT >= 1) {
        touchGesture.mode = 'swipe'; touchGesture.swipeCD = 0;
        touchGesture.x = p.x; touchGesture.y = p.y;
        if (!player.shellUp && player.lockT <= 0) {
          touchGesture.swipeCD = .16;
          player.face = (p.x + camera.x) >= player.x ? 1 : -1;
          meleeAttack(); handAct = .5;
        }
      } else {
        touchGesture.mode = 'pan';
        camera.x = clamp(camera.x - dx, 0, Math.max(0, ARENA.w - VW));
        touchGesture.sx = p.x; touchGesture.sy = p.y;
      }
    }
  } else if (touchGesture.mode === 'pan' && touchGesture.id === ev.pointerId) {
    const dx = p.x - touchGesture.sx, dy = p.y - touchGesture.sy;
    camera.x = clamp(camera.x - dx, 0, Math.max(0, ARENA.w - VW));
    touchGesture.sx = p.x; touchGesture.sy = p.y;
  } else if (touchGesture.mode === 'swipe' && touchGesture.id === ev.pointerId) {
    // 满 1 秒后的滑动：立刻朝滑动方向挥一刀（不必等下一帧 update）
    const dx = p.x - touchGesture.x, dy = p.y - touchGesture.y, d = Math.hypot(dx, dy);
    if (d >= 14) {
      touchGesture.x = p.x; touchGesture.y = p.y;
      if (touchGesture.swipeCD <= 0 && !player.shellUp && player.lockT <= 0) {
        touchGesture.swipeCD = .16;
        player.face = (p.x + camera.x) >= player.x ? 1 : -1;
        meleeAttack(); handAct = .5;
      }
    }
  }
});
function clearTouchInput() {
  touchPts.clear(); fieldPts.clear(); touchAim.has = false; touchAim.id = null;
  touchGesture.mode = 'none'; touchGesture.id = null; touchGesture.holdT = 0;
  vkeys.clear(); vpressed.clear(); vMelee=false;
}
XZInput.onCancel(clearTouchInput);
document.addEventListener('visibilitychange', () => { if(document.hidden) clearTouchInput(); });
cvs.addEventListener('lostpointercapture', touchRelease);
cvs.addEventListener('pointerup', touchRelease);
cvs.addEventListener('pointercancel', touchRelease);
cvs.addEventListener('pointerleave', touchRelease);
function drawTouchControls() {
  if (!ipadMode()) return;
  if (!btnEdit && (settingsOpen || selecting || tut.card)) return;   // 引导卡开着时别把触控键画在卡上（摆位模式照画）
  const en = settings.lang === 'en';
  for (const k in touchLit) touchLit[k] -= 1 / 120;
  const down = id => { for (const b of touchPts.values()) if (b.id === id) return true; return touchLit[id] > 0; };
  const rr = (x, y, w, h) => {   // 圆角矩形
    const r = Math.min(12, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  };
  const pad = (x, y, w, h, on, label, fs) => {
    ctx.fillStyle = on ? 'rgba(62,124,186,.82)' : 'rgba(10,18,30,.46)';
    rr(x, y, w, h); ctx.fill();
    ctx.strokeStyle = on ? 'rgba(185,235,255,.95)' : 'rgba(150,205,255,.42)';
    ctx.lineWidth = on ? 2 : 1.2; rr(x + .5, y + .5, w - 1, h - 1); ctx.stroke();
    ctx.fillStyle = on ? '#ffffff' : 'rgba(215,235,255,.82)';
    ctx.font = `700 ${fs || 15}px "Microsoft YaHei"`;
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + (fs || 15) * .36, w - 8);
    ctx.textAlign = 'left';
  };
  for (const b of TOUCH_BTNS) pad(b.x, b.y, b.w, b.h, down(b.id), en && b.labelEn ? b.labelEn : b.label, b.fs || 13);
  // 竖屏提示（横屏优先，但竖屏也能玩）
  if (innerHeight > innerWidth) {
    ctx.fillStyle = 'rgba(180,215,245,.55)'; ctx.font = '700 12px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText(T('把 iPad 横过来，视野更宽（竖屏也能玩）', 'Rotate to landscape for a wider view (portrait still works)'), VW / 2, 236);
    ctx.textAlign = 'left';
  }
  drawEditOverlay();
}

// 摆位模式的提示层：顶部说明 + 「复位全部」+ 每个可拖元素一圈虚线
function drawEditOverlay() {
  if (!btnEdit) return;
  const rb = editResetRect();
  // 顶部说明（压在 Boss 血条下面一行，别遮住血条和标题）
  const tipW = 340, tipX = VW / 2 - 170, tipY = 42;
  ctx.fillStyle = 'rgba(8,14,24,.9)';
  ctx.fillRect(tipX, tipY, tipW, 30);
  ctx.strokeStyle = 'rgba(150,220,255,.7)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(tipX + .5, tipY + .5, tipW - 1, 29);
  ctx.fillStyle = '#dff2ff'; ctx.font = '700 13px "Microsoft YaHei"'; ctx.textAlign = 'center';
  ctx.fillText(T('拖动摆位 · 点空白处完成', 'Drag to place · tap empty space to finish'), tipX + tipW / 2, tipY + 20);
  // 复位
  ctx.fillStyle = 'rgba(64,28,38,.92)'; ctx.fillRect(rb.x, rb.y, rb.w, rb.h);
  ctx.strokeStyle = 'rgba(255,150,170,.85)'; ctx.lineWidth = 1.2;
  ctx.strokeRect(rb.x + .5, rb.y + .5, rb.w - 1, rb.h - 1);
  ctx.fillStyle = '#ffd0d8'; ctx.font = '700 12px "Microsoft YaHei"';
  ctx.fillText(T('复位全部', 'RESET ALL'), rb.x + rb.w / 2, rb.y + 20);
  // 可拖元素：虚线框
  ctx.save();
  ctx.setLineDash([5, 4]); ctx.strokeStyle = 'rgba(140,225,255,.85)'; ctx.lineWidth = 1.4;
  for (const it of editItems()) ctx.strokeRect(it.x + .5, it.y + .5, it.w - 1, it.h - 1);
  ctx.setLineDash([]);
  if (dragItem) {
    const it = dragItem.it;
    ctx.strokeStyle = 'rgba(255,232,150,.98)'; ctx.lineWidth = 2.4;
    ctx.strokeRect(it.x - 1.5, it.y - 1.5, it.w + 3, it.h + 3);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

// ── F8 作弊（口令解锁 · 只认这台设备）────────────────────────────
// 第一次按 F8 要输口令；输对之后 localStorage 记住，这台设备以后 F8 直接出面板
const CHEAT_KEY = 'xzOwnerV1', CHEAT_PIN = 'xz88kz9';
const cheat = { owner: false, open: false, typing: false, buf: '', tip: '', err: 0, god: false, infSkill: false };
try {
  // 永久记住：owner.js 的 token（cookie 10 年 + IndexedDB + localStorage 冗余）；旧标记也认
  if (window.XZOwner && XZOwner.has()) cheat.owner = true;
  if (localStorage.getItem(CHEAT_KEY) === '1') cheat.owner = true;
} catch (e) {}
// 懒判定：owner.js 的 IndexedDB 是异步自愈的，按 F8 的时候再问一次，避免开机那一下没认到就要重输口令
function ownerNow() {
  if (cheat.owner) return true;
  try { if (window.XZOwner && XZOwner.has()) { cheat.owner = true; return true; } } catch (e) {}
  try { if (localStorage.getItem(CHEAT_KEY) === '1') { cheat.owner = true; return true; } } catch (e) {}
  return false;
}
const CP = { w: 470, h: 292, x: (VW - 470) / 2, y: (VH - 292) / 2 };
const CHEAT_ROWS = [
  { id: 'god', label: '无敌（不掉血）', en: 'Invincible · take no damage' },
  { id: 'infSkill', label: '无限技能（冷却清零 · 大招常满）', en: 'Skills always ready' },
  { id: 'heal', label: '满血', en: 'Full heal' },
  { id: 'pick', label: '选关（跳到任意一关）', en: 'Level select' },
  { id: 'close', label: '关闭面板', en: 'Close' },
];
function cheatRowRect(i) { return { x: CP.x + 22, y: CP.y + 84 + i * 36, w: CP.w - 44, h: 32 }; }
function cheatRun(i) {
  const r = CHEAT_ROWS[i]; if (!r) return;
  if (r.id === 'god') { cheat.god = !cheat.god; cheat.tip = cheat.god ? T('无敌：开', 'Invincible: ON') : T('无敌：关', 'Invincible: OFF'); }
  else if (r.id === 'infSkill') { cheat.infSkill = !cheat.infSkill; cheat.tip = cheat.infSkill ? T('无限技能：开', 'Skills: ON') : T('无限技能：关', 'Skills: OFF'); }
  else if (r.id === 'heal') { player.hp = player.maxhp; player.hpOld = 1; player.hpT = .5; player.invT = Math.max(player.invT, 1.2); cheat.tip = T('已回满血', 'Healed'); }
  else if (r.id === 'pick') { cheat.open = false; settingsOpen = true; levelPick = true; }
  else if (r.id === 'close') cheat.open = false;
}
function drawCheat() {
  const c = ctx;
  c.save();
  c.setTransform(1, 0, 0, 1, 0, 0);
  // 右下角小圆点：iPad 没键盘也能开（很淡，别人基本不会注意到）
  c.strokeStyle = 'rgba(140,190,235,.22)'; c.lineWidth = 1;
  c.beginPath(); c.arc(VW - 20, VH - 118, 7, 0, TAU); c.stroke();
  if (!cheat.open) { c.restore(); return; }
  c.fillStyle = 'rgba(3,6,10,.66)'; c.fillRect(0, 0, VW, VH);
  c.fillStyle = 'rgba(9,14,22,.96)'; c.fillRect(CP.x, CP.y, CP.w, CP.h);
  c.strokeStyle = 'rgba(120,185,240,.65)'; c.lineWidth = 1.6;
  c.strokeRect(CP.x + .5, CP.y + .5, CP.w - 1, CP.h - 1);
  c.textAlign = 'left';
  c.fillStyle = '#cfe8ff'; c.font = '700 20px "Microsoft YaHei"';
  c.fillText(T('测试台 · TEST DECK', 'TEST DECK'), CP.x + 22, CP.y + 38);
  c.fillStyle = 'rgba(160,195,225,.72)'; c.font = '12px "Microsoft YaHei"';
  c.fillText(T('F8 / T / 右下角小点 开关 · 数字键 1–5 执行 · Esc 关', 'F8, T or the corner dot toggles · keys 1–5 run · Esc closes'), CP.x + 22, CP.y + 60);
  if (cheat.typing) {
    c.font = '14px "Microsoft YaHei"'; c.fillStyle = 'rgba(175,210,240,.9)';
    c.fillText(T('输入口令解锁（只解锁这一台设备）', 'Enter the code — it unlocks this device only'), CP.x + 22, CP.y + 100);
    const bx = CP.x + 22, by = CP.y + 114, bw = CP.w - 44, bh = 46;
    c.fillStyle = 'rgba(2,5,9,.92)'; c.fillRect(bx, by, bw, bh);
    c.strokeStyle = cheat.err ? 'rgba(255,120,130,.95)' : 'rgba(255,205,120,.85)'; c.lineWidth = 1.6;
    c.strokeRect(bx + .5, by + .5, bw - 1, bh - 1);
    const caret = (Math.floor(performance.now() / 480) % 2) ? '▌' : ' ';
    c.fillStyle = '#ffe9b0'; c.font = '700 20px Consolas, "Microsoft YaHei"';
    c.fillText(cheat.buf + caret, bx + 16, by + 31);
    c.fillStyle = 'rgba(160,195,225,.82)'; c.font = '12px "Microsoft YaHei"';
    c.fillText(cheat.tip || T('Enter 确认 · Esc 取消 · 输对一次，这台设备以后都免输',
      'Enter to submit · Esc to cancel · once correct this device skips the code'), CP.x + 22, by + bh + 24);
  } else {
    for (let i = 0; i < CHEAT_ROWS.length; i++) {
      const r = CHEAT_ROWS[i], q = cheatRowRect(i);
      const on = r.id === 'god' ? cheat.god : r.id === 'infSkill' ? cheat.infSkill : false;
      c.fillStyle = on ? 'rgba(90,200,140,.16)' : 'rgba(255,255,255,.04)';
      c.fillRect(q.x, q.y, q.w, q.h);
      c.strokeStyle = on ? 'rgba(110,230,170,.55)' : 'rgba(120,160,200,.22)'; c.lineWidth = 1;
      c.strokeRect(q.x + .5, q.y + .5, q.w - 1, q.h - 1);
      c.fillStyle = 'rgba(145,180,210,.9)'; c.font = '700 12px "Microsoft YaHei"';
      c.fillText(String(i + 1), q.x + 12, q.y + 21);
      c.fillStyle = on ? '#9df2c8' : '#dfeaf7'; c.font = '700 14px "Microsoft YaHei"';
      c.fillText(T(r.label, r.en), q.x + 34, q.y + 22);
      if (r.id === 'god' || r.id === 'infSkill') {
        c.textAlign = 'right'; c.font = '700 12px "Microsoft YaHei"';
        c.fillStyle = on ? '#7ef0b4' : 'rgba(150,175,200,.6)';
        c.fillText(on ? 'ON' : 'OFF', q.x + q.w - 12, q.y + 21); c.textAlign = 'left';
      }
    }
    c.fillStyle = 'rgba(160,195,225,.7)'; c.font = '12px "Microsoft YaHei"';
    c.fillText(cheat.tip || T('这台设备已授权', 'This device is unlocked'), CP.x + 22, CP.y + CP.h - 18);
  }
  c.restore();
}
function cheatKey(ev) {
  const code = ev.code;
  if (code === 'KeyF8' || (code === 'KeyT' && !cheat.typing)) {
    ev.preventDefault(); ev.stopPropagation();
    keys.clear(); pressed.clear();
    if (!ownerNow()) { cheat.open = true; cheat.typing = true; cheat.buf = ''; cheat.err = 0; cheat.tip = ''; }
    else { cheat.open = !cheat.open; cheat.typing = false; }
    return;
  }
  if (!cheat.open) return;
  ev.stopPropagation(); keys.clear(); pressed.clear();
  if (cheat.typing) {
    ev.preventDefault();
    if (code === 'Escape') { cheat.open = false; cheat.typing = false; cheat.buf = ''; return; }
    if (code === 'Backspace') { cheat.buf = cheat.buf.slice(0, -1); return; }
    if (code === 'Enter' || code === 'NumpadEnter') {
      if (cheat.buf.trim().toLowerCase() === CHEAT_PIN) {
        cheat.owner = true; cheat.typing = false; cheat.buf = ''; cheat.err = 0; cheat.tip = '';
        try { if (window.XZOwner) XZOwner.set(); } catch (e) {}
        try { localStorage.setItem(CHEAT_KEY, '1'); } catch (e) {}
        cheat.tip = T('解锁成功 · 这台设备以后都能作弊', 'Unlocked · this device now remembers you');
      } else { cheat.err = 1; cheat.buf = ''; cheat.tip = T('口令不对，再试一次', 'Wrong code — try again'); }
      return;
    }
    const ch = ev.key && ev.key.length === 1 ? ev.key : '';
    if (ch && cheat.buf.length < 16) { cheat.buf += ch; cheat.err = 0; }
    return;
  }
  ev.preventDefault();
  if (/^Digit[1-5]$/.test(code)) { cheatRun(+code.slice(5) - 1); return; }
  if (code === 'Escape') cheat.open = false;
}
addEventListener('keydown', cheatKey, true);

// ── 主循环 ──────────────────────────────────────────────────────
let last = performance.now(), acc = 0;
const STEP = 1 / 120;
function loop(now) {
  perkOnLoad();   // 首帧才做「读档后按加成重算血上限」，避开初始化期 CH()/CHARACTERS 的 TDZ
  const dt = Math.min(.06, (now - last) / 1000); last = now;
  acc += dt * (ipadMode() ? 0.85 : 1);
  while (acc >= STEP) { update(STEP); acc -= STEP; }
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// 调试 / 截图钩子
// 调试 / 截图钩子（自动化脚本用：__start() 跳过选人界面）
function ensureStarted() { if (selecting) beginRun(); }
// 回归脚本用：默认跳过新手引导，别让一张卡把 play2d / levels8 卡住
function ensureStartedSkipTut() { if (!tut.done || tut.card || tut.active) tutSkip(); ensureStarted(); }


// ══════════════════════════════════════════
// 它们只往 window.BOSS_MODULES 注册行为；伤害/射程/命中/放灵矢/每次出手这些回调入口在文件上半部分的骨架里
// ══════════════════════════════════════════

// ══════════════════════════════════════════
// Boss 技模块区：7 个模块（7 个子智能体各写一段，我只负责合并）
// 它们只往 window.BOSS_MODULES 注册行为；伤害/射程/命中/放灵矢/每次出手这些回调入口在文件上半部分的骨架里
// ══════════════════════════════════════════

// ── 1 「铁誓」(warden) ────────────────────────
// Boss 技 1 · 铁誓（铁誓守门人 warden）
// 伤害 ×2 · 攻击距离 ×2 · 命中落点为心、双倍半径内其它敌人一起吃伤害（AoE 溅射）
// 本文件只注册 window.BOSS_MODULES['warden']，不改动 main.js / index.html。
(function () {
  'use strict';

  var M1_MIN_R = 120;        // 溅射半径下限（px）
  var M1_LABEL_CD = 1.2;      // 同一只怪头顶「连带」小字的冷却（秒）
  var M1_labelAt = new WeakMap(); // 敌人 -> 上次浮「连带」的时刻（performance.now()/1000）

  // 怪的判定中心 y：巨像取头部点，其余取身体中心
  function M1_topY(e) {
    return e.headOnly ? e.headY : e.y - (e.h || 40) * .5;
  }

  function M1_alive() {
    var out = [];
    if (typeof enemies === 'undefined' || !enemies) return out;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e && !e.dead) out.push(e);
    }
    return out;
  }

  var MOD = {
    // 伤害倍率：×2
    dmgK: function () { return 2; },

    // 攻击距离倍率：×2（main.js 用它乘弹寿命、近战 reach/弧/判定）
    rangeK: function () { return 2; },

    // 命中回调：玩家弹命中（tag==='proj'）或近战砍中（tag==='melee'）之后
    // e 落点怪；dmg 已是结算后的数（含角色系数与 dmgK）；r 弹半径 / 刀身 reach；kx 击退方向力
    onHit: function (e, dmg, kx, r, tag, b) {
      if (!e || e.dead) return;
      // v0.17：取消扩散 —— 打中哪只就只算哪只，旁边的怪不再连带掉血。
      // 只留一圈贴身的命中闪光（半径跟着弹丸走，不再是"双倍范围扩散环"）。
      var R = Math.min(64, Math.max(34, (r || 18) * .9));
      var cx = e.x, cy = M1_topY(e);
      ringFx(cx, cy, R, '168,216,255', .32, 4);
      ringFx(cx, cy, R * .55, '255,246,220', .20, 2);
      kick(cx, cy, 8, { c: '#a8d8ff', sp0: 100, sp1: 320, grav: 60, flat: true });
    },

    // 每帧：清理已死亡怪的标签冷却记录
    tick: function (dt) {
      if (typeof enemies === 'undefined' || !enemies) return;
      for (var i = 0; i < enemies.length; i++) {
        if (enemies[i].dead && M1_labelAt.has(enemies[i])) M1_labelAt.delete(enemies[i]);
      }
    },

    // 换关 / 重开：清空冷却记录
    reset: function () { M1_labelAt = new WeakMap(); }
  };

  // 调试钩子：harness 读取场上活着的敌人
  MOD._debug = { alive: M1_alive };

  (window.BOSS_MODULES = window.BOSS_MODULES || {})['warden'] = MOD;
})();

// ── 2 「叛誓」(oath) ────────────────────────
// Boss 技 2 · 叛誓（oath）
// 每次放出灵矢（castBolt）后，最多补 2 发锁敌弹，每发 15（打 Boss 减半 8）；不耗 CD、不改玩家基础数值。
// 收窄（2026-12）：① 0.9s 节流，连射也只补一组；② 同一目标 2s 内只吃一发；
//   ③ 全场锁敌（屏外也追），靠 1.2s 寿命兜住射程；④ 弹寿命 1.2s，飞不到就消失。
// 弹型 'oath'（赤红矛芯 + 转动金环）由 main.js 绘制；本文件只负责选目标、发射与轻量枪口反馈。
(function () {
  'use strict';

  // ── 常量（前缀 M2_）─────────────────────────────────────────────
  var M2_DMG = 15;          // 每发锁敌弹固定伤害（随引擎结算，不再叠加任何系数）
  var M2_BOSS_DMG = 8;      // 打 Boss（含 mini / giant）：砍半
  var M2_SPEED_MIN = 900;   // 速度区间 900–1200
  var M2_SPEED_MAX = 1150;
  var M2_LIFE = 1.2;        // 寿命上限：飞不到就消失，不许跨整关飞
  var M2_R = 16;            // 弹半径
  var M2_TURN = 9;          // 自主追踪转向速率（rad/s）
  var M2_CD = 0.9;          // 节流：两组之间至少隔 0.9s
  var M2_LOCK = 2.0;        // 同一目标 2s 内只吃一发追击弹

  // 进行中的锁敌弹：{ b: 弹对象, target: 指定目标 }
  var M2_flight = [];
  // 最近命中记录（自测读：{ dmg, x }）；不参与任何结算
  var M2_hits = [];
  // 最近一次发射的目标引用（自测读）
  var M2_lastTargets = [null, null];
  // 发射流水（自测读：{ t, n } 每次补了几发）
  var M2_snapshot = [];
  // 模块内计时：节流 cd + 目标锁定时间戳（不用 performance.now，跟游戏暂停/倍速一致）
  var M2_now = 0, M2_cd = 0;

  function M2_alive() {
    var out = [];
    if (typeof enemies === 'undefined' || !enemies) return out;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e && !e.dead) out.push(e);
    }
    return out;
  }

  // 可锁的目标：活着 + 不在 2s 锁定窗口（全场任意位置都追，屏外也追，靠 1.2s 寿命兜住射程）
  function M2_lockable() {
    var out = [], all = M2_alive();
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.m2T !== undefined && M2_now - e.m2T < M2_LOCK) continue;
      out.push(e);
    }
    return out;
  }

  function M2_centerY(e) { return e.y - (e.h || 60) * .5; }

  function M2_diff(a, b) {
    var d = (a - b) % TAU;
    if (d > Math.PI) d -= TAU;
    if (d < -Math.PI) d += TAU;
    return d;
  }

  // 全场挑最近的一只；exclude 是上一发已锁的目标（避免两发锁同一只，除非只剩一只）
  function M2_pickNearest(list, cx, cy, exclude) {
    var best = null, bd = Infinity;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (exclude && e === exclude) continue;
      var dx = e.x - cx, dy = M2_centerY(e) - cy;
      var d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  // 自主追踪：每帧把弹的朝向拉向自己绑定的目标（引擎通用追踪只挑全场最近，会把第二发也拽回第一只）
  function M2_steer(b, target, dt) {
    if (!target || target.dead) return;
    var want = Math.atan2(M2_centerY(target) - b.y, target.x - b.x);
    var d = M2_diff(want, b.ang || 0);
    var nd = clamp(d, -M2_TURN * dt, M2_TURN * dt);
    var sp = Math.hypot(b.vx, b.vy) || 1000;
    b.ang = (b.ang || 0) + nd;
    b.vx = Math.cos(b.ang) * sp;
    b.vy = Math.sin(b.ang) * sp;
  }

  // 发一发锁敌弹：有目标就直接朝它；没目标按传入瞄向空放（不吞弹）
  function M2_spawn(cx, cy, ang, target, spread) {
    var dir = ang;
    if (target) dir = Math.atan2(M2_centerY(target) - cy, target.x - cx);
    dir += spread;
    var sp = rand(M2_SPEED_MIN, M2_SPEED_MAX);
    var dmg = (target && target.boss) ? M2_BOSS_DMG : M2_DMG;   // Boss 吃一半
    shoot('oath', cx, cy, dir, sp, dmg, 1, 'p', {
      r: M2_R, life: M2_LIFE, turn: 0, rawDmg: true      // Boss 技自身伤害不吃个人成长
    });
    var b = blades[blades.length - 1];
    if (b) {
      b.m2Target = target || null;
      M2_flight.push({ b: b, target: target || null });
    }
    // 轻量枪口反馈：小金环 + 少量金红碎光（两发叠起来也不糊屏）
    ringFx(cx, cy, 26, '255,214,150', .16, 3);
    kick(cx + Math.cos(dir) * 10, cy + Math.sin(dir) * 10, 4, {
      c: '255,190,150', dir: dir, sp0: 80, sp1: 260, grav: 30, l0: .08, l1: .24
    });
  }

  var MOD = {
    // 每成功放出一发灵矢后调用（cx/cy 枪口世界坐标，ang 瞄向）
    onCastBolt: function (cx, cy, ang) {
      if (M2_cd > 0) return;                       // 0.9s 内连射：只补一组
      var list = M2_lockable();                    // 全场锁敌（屏外也追，靠 1.2s 寿命兜住射程）
      if (!list.length) return;
      var t1 = M2_pickNearest(list, cx, cy, null);
      var t2 = M2_pickNearest(list, cx, cy, t1);   // 只剩一只时不补第二发（省得同一只瞬间吃两下）
      M2_lastTargets = [t1, t2];
      if (t1) t1.m2T = M2_now;
      if (t2) t2.m2T = M2_now;
      M2_cd = M2_CD;
      M2_spawn(cx, cy, ang, t1, rand(-.05, .05));
      if (t2) M2_spawn(cx, cy, ang, t2, rand(-.05, .05));
      M2_snapshot.push({ t: +M2_now.toFixed(2), n: t2 ? 2 : 1 });
      if (M2_snapshot.length > 40) M2_snapshot.shift();
    },
    // 命中记录：只记本招的 oath 弹（dmg 为引擎结算后的值），供自测核对
    onHit: function (e, dmg, kx, r, tag, b) {
      if (b && b.kind === 'oath') M2_hits.push({ dmg: Math.round(dmg), x: Math.round(e.x) });
    },
    // 每帧：推进模块计时（节流 cd / 锁定时间戳），并追踪进行中的锁敌弹
    tick: function (dt) {
      M2_now += dt;
      if (M2_cd > 0) M2_cd -= dt;
      for (var i = M2_flight.length - 1; i >= 0; i--) {
        var f = M2_flight[i], b = f.b;
        if (!b || b.t >= b.life || b.side !== 'p' || b.kind !== 'oath') {
          M2_flight.splice(i, 1);
          continue;
        }
        if (f.target && !f.target.dead) M2_steer(b, f.target, dt);
      }
    },
    // 换关/重开：清掉进行中的追踪记录与命中记录，节流也归零
    reset: function () { M2_flight.length = 0; M2_hits.length = 0; M2_snapshot.length = 0; M2_now = 0; M2_cd = 0; },
    // 自测读取：最近命中记录数组
    get lastHits() { return M2_hits; },
    // 自测读取：最近一次发射的目标引用 [t1, t2]
    get lastTargets() { return M2_lastTargets; },
    // 自测读取：发射流水 [{t,n}]（每次补了几发）
    get shots() { return M2_snapshot.slice(); },
    // 自测读取：节流状态
    get cdLeft() { return M2_cd; }
  };

  (window.BOSS_MODULES = window.BOSS_MODULES || {})['oath'] = MOD;
})();

// ── 3 「熔核」(golem) ────────────────────────
// Boss 技 3「熔核」（熔铸巨像 golem）
// 任何玩家攻击（普攻/技能/子弹）命中敌人时，在该敌人脚下立刻生成一根岩浆柱：
// 极短预热后向上冲，对这只怪结算 17 伤（final=true，不再乘系数、不再触发 onHit，避免连锁）。
// 柱子数组自维护，不碰打玩家的 hazards；同屏最多 12 根，寿命约 0.7s。
(function () {
  'use strict';

  var MAX_PILLARS = 12;      // 同屏柱子上限：灵矢连射一秒十根，超出直接删最老的
  var DAMAGE = 17;           // 与 main.js 火柱对玩家的伤害一致
  var LIFE = 0.7;            // 整根柱子寿命（含预热）
  var COLUMN_H = 176;        // 柱高（世界像素）
  var COLUMN_W = 34;         // 柱身底宽

  var pillars = [];

  function spawnPillar(e, kx) {
    if (!e || e.dead) return;
    var x = e.x;
    var y = topNear(x, e.y);                       // 柱脚贴在脚下地面
    var push = clamp(kx || 0, -70, 70);            // 轻推力，别把怪轰飞
    pillars.push({
      x: x, y: y, t: 0,
      warm: rand(0.12, 0.18),                      // 预热：地面裂痕/亮点
      life: LIFE, dealt: false, e: e, push: push,
      seed: rand(0, 1000),
      w: COLUMN_W, h: COLUMN_H
    });
    if (pillars.length > MAX_PILLARS) pillars.splice(0, pillars.length - MAX_PILLARS);
  }

  function erupt(p) {
    p.dealt = true;
    var e = p.e;
    if (e && !e.dead) {
      e.hot = DAMAGE;                              // 标记：这根柱子已经结算过
      // 第 6 参 final=true：17 是结算值，不乘伤害系数、不再回触发 onHit，防止无限套娃
      // headOk=false：巨像「只吃打头」由 damageEnemy 自己判
      damageEnemy(e, DAMAGE, p.push, false, false, true);
    }
    // 地面焦痕（复用主循环的 scorches 数组，绘制由 main.js 负责）
    scorches.push({ x: p.x, y: p.y, t: 0, life: 1.4, r: rand(26, 36) });
    ringFx(p.x, p.y, p.w * 2.2, '255,176,112', 0.3, 5);
    ringFx(p.x, p.y, p.w * 0.9, '255,255,255', 0.18, 3);
    // 上冲碎屑
    kick(p.x, p.y, 16, {
      c: '#ffb070', dir: -Math.PI / 2,
      sp0: 160, sp1: 560, grav: -40, l0: 0.15, l1: 0.45
    });
  }

  var MOD = {
    // 玩家弹（tag==='proj'）或近战（tag==='melee'）命中一只怪之后
    onHit: function (e, dmg, kx, r, tag, b) {
      if (!e || e.dead) return;
      spawnPillar(e, kx);
    },

    tick: function (dt) {
      for (var i = pillars.length - 1; i >= 0; i--) {
        var p = pillars[i];
        p.t += dt;
        if (!p.dealt && p.t >= p.warm) erupt(p);
        if (p.t >= p.life) pillars.splice(i, 1);
      }
    },

    reset: function () { pillars.length = 0; },

    draw: function (ctx) {
      if (!pillars.length) return;
      var camX = camera.x, camY = camera.y;
      for (var i = 0; i < pillars.length; i++) {
        var p = pillars[i];
        var sx = p.x - camX, sy = p.y - camY;
        var pre = p.t < p.warm;

        if (pre) {
          // 预热期：地面裂痕 + 越来越亮的亮点
          var k = clamp(p.t / p.warm, 0, 1);
          var puls = 1 + Math.sin(p.t * 26) * 0.1;
          var rr = p.w * (0.55 + 0.45 * k) * puls;
          ctx.strokeStyle = 'rgba(255,120,50,' + (0.25 + 0.4 * k) + ')';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(sx, sy, rr, rr * 0.32, 0, 0, TAU);
          ctx.stroke();
          // 放射状裂痕
          ctx.strokeStyle = 'rgba(255,170,80,' + (0.3 + 0.45 * k) + ')';
          ctx.lineWidth = 1.4;
          for (var c = 0; c < 4; c++) {
            var a = c / 4 * TAU + p.seed;
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(sx + Math.cos(a) * rr * 1.15, sy + Math.sin(a) * rr * 0.4);
            ctx.stroke();
          }
          // 地面亮核
          ctx.fillStyle = 'rgba(255,235,180,' + (0.35 + 0.5 * k) + ')';
          ctx.beginPath();
          ctx.ellipse(sx, sy - 2, rr * 0.34, rr * 0.13, 0, 0, TAU);
          ctx.fill();
          continue;
        }

        // 喷发期：柱身上冲 → 顶亮核 → 余烬上飘 → 淡出
        var age = p.t - p.warm;
        var rise = clamp(age / 0.1, 0, 1);
        var fade = clamp(1 - age / (p.life - p.warm), 0, 1);
        var ease = 1 - (1 - rise) * (1 - rise);
        var h = p.h * ease;
        var w = p.w * (0.8 + 0.2 * rise);
        var topY = sy - h;

        // 外层岩浆柱（橙红）
        var grad = ctx.createLinearGradient(sx, sy, sx, topY);
        grad.addColorStop(0, 'rgba(255,110,40,' + (0.85 * fade) + ')');
        grad.addColorStop(0.6, 'rgba(220,60,30,' + (0.55 * fade) + ')');
        grad.addColorStop(1, 'rgba(180,40,20,' + (0.1 * fade) + ')');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(sx - w, sy);
        ctx.lineTo(sx - w * 0.45, topY);
        ctx.lineTo(sx + w * 0.45, topY);
        ctx.lineTo(sx + w, sy);
        ctx.closePath();
        ctx.fill();

        // 内层白热熔芯
        ctx.fillStyle = 'rgba(255,210,120,' + (0.7 * fade) + ')';
        ctx.beginPath();
        ctx.moveTo(sx - w * 0.45, sy);
        ctx.lineTo(sx - w * 0.2, topY + h * 0.12);
        ctx.lineTo(sx + w * 0.2, topY + h * 0.12);
        ctx.lineTo(sx + w * 0.45, sy);
        ctx.closePath();
        ctx.fill();

        // 顶部亮核
        ctx.fillStyle = 'rgba(255,245,200,' + (0.9 * fade) + ')';
        ctx.beginPath();
        ctx.ellipse(sx, topY, w * 0.5, w * 0.2, 0, 0, TAU);
        ctx.fill();

        // 柱内上飘余烬
        ctx.fillStyle = 'rgba(255,190,90,' + (0.8 * fade) + ')';
        for (var d = 0; d < 4; d++) {
          var tt = ((p.t * 2.6 + d / 4) % 1);
          var ey = sy - h * tt;
          var ex = sx + Math.sin(p.seed + d * 2.1 + tt * 5) * w * 0.3;
          ctx.beginPath();
          ctx.arc(ex, ey, 1.6 + (1 - tt) * 1.4, 0, TAU);
          ctx.fill();
        }
      }
    }
  };

  // 调试钩子：harness 读取同屏柱子数量
  MOD._debug = {
    count: function () { return pillars.length; },
    list: function () { return pillars.slice(); }
  };

  (window.BOSS_MODULES = window.BOSS_MODULES || {})['golem'] = MOD;
})();

// ── 4 「冰锁」(frostfang) ────────────────────────
// Boss 技 4「冰锁」(frostfang)
// 只有「近战砍中」才上冻：被砍中那只立刻套冰壳冻 5 秒（Boss 只冻 1.5 秒），破冰后再减速 10 秒（Boss 3 秒）。
// 纯前端、无库；只注册 window.BOSS_MODULES['frostfang']。
(function () {
  'use strict';

  var FREEZE_TIME = 5;      // 普通怪冻结秒数（自己维护计时，e.stun 只用来让 main.js 跳过敌人）
  var BOSS_FREEZE_TIME = 1.5;   // Boss（含 mini / giant）：冻太久会变木桩，砍短
  var SLOW_TIME = 10;           // 普通怪破冰后减速秒数
  var BOSS_SLOW_TIME = 3;       // Boss 破冰后减速秒数
  var SLOW_K = 0.45;            // 减速期间移速倍率
  var FOG_STEP = 0.15;          // 霜气粒子节流间隔（秒）

  // 冻上的一瞬间：冰壳炸开 + 一圈冰屑 + 飘字「冰封」
  function FF_burst(e) {
    var cx = e.x, cy = e.y - (e.h || 64) * 0.5;
    var w = e.w || 36, h = e.h || 64;
    ringFx(cx, cy, w + 12, '226,247,255', .4, 5);
    ringFx(cx, cy, w + 40, '160,220,255', .24, 3);
    kick(cx, cy, 16, { c: '#dff4ff', sp0: 130, sp1: 500, grav: 240, l0: .18, l1: .5 });
    for (var i = 0; i < 12; i++) {
      var a = rand(0, TAU), sp = rand(110, 420);
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        t: 0, life: rand(.28, .55), r: rand(1.4, 3), c: '#e8f8ff', grav: 260, drag: .9 });
    }
    floatText(cx, cy - h * 0.92 - 6, T('冰封', 'FROZEN'), '#d8f3ff', 16);
  }

  // 破冰：碎冰爆散 + 飘字「破冰 · 减速」
  function FF_shatter(e) {
    var cx = e.x, cy = e.y - e.h * 0.5;
    var w = e.w || 36, h = e.h || 64;
    ringFx(cx, cy, w + 26, '191,234,255', .45, 6);
    ringFx(cx, cy, w + 52, '255,255,255', .3, 3);
    kick(cx, cy, 14, { c: '#cfefff', sp0: 140, sp1: 520, grav: 260, l0: .2, l1: .55 });
    for (var i = 0; i < 10; i++) {
      var a = rand(0, TAU), sp = rand(90, 360);
      parts.push({ x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 60,
        t: 0, life: rand(.3, .6), r: rand(1.6, 3.2), c: '#e6f7ff', grav: 300, drag: .9 });
    }
    floatText(cx, cy - h * 0.92 - 6, T('破冰 · 减速', 'SHATTER · SLOW'), '#e8fbff', 16);
  }

  var MOD = {
    // 只认近战：挥砍 / 冲刺斩这类 tag==='melee' 的命中才上冻，远程弹不再送冰晶
    onHit: function (e, dmg, kx, r, tag, b) {
      if (tag !== 'melee') return;
      if (!e || e.dead) return;
      var boss = !!e.boss;
      if (e.bsFreeze === undefined || e.bsFreeze <= 0) e.bsSlow = 0;   // 新冻上：清残留减速，破冰再给减速
      e.bsFreeze = boss ? BOSS_FREEZE_TIME : FREEZE_TIME;
      e.bsSlowOn = boss ? BOSS_SLOW_TIME : SLOW_TIME;
      e.bsFogT = 0;
      FF_burst(e);
    },

    // 每帧移速倍率：减速期 0.45，其余正常
    slowK: function (e) {
      if (!e || e.dead) return 1;
      if (e.bsSlow > 0 && e.bsFreeze <= 0) return SLOW_K;
      return 1;
    },

    tick: function (dt) {
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (!e || e.dead) continue;
        if (e.bsFreeze > 0) {
          e.bsFreeze -= dt;
          // main.js 里 e.stun > 0 会整体跳过敌人行动：每帧续上，不能动也不能出手
          e.stun = Math.max(e.stun, 0.4);
          if (e.bsFreeze <= 0) {
            e.bsFreeze = 0;
            FF_shatter(e);
            e.bsSlow = e.bsSlowOn || SLOW_TIME;
          }
        } else if (e.bsSlow > 0) {
          e.bsSlow -= dt;
          if (e.bsSlow < 0) e.bsSlow = 0;
          e.bsFogT = (e.bsFogT || 0) - dt;
          if (e.bsFogT <= 0) {
            e.bsFogT = FOG_STEP;
            parts.push({ x: e.x + rand(-e.w * .4, e.w * .4), y: e.y - rand(2, 8),
              vx: rand(-16, 16), vy: -rand(20, 50), t: 0, life: rand(.4, .7),
              r: rand(1.4, 2.6), c: '#bfe6ff', grav: -30, drag: .94 });
          }
        }
      }
    },

    draw: function (ctx) {
      if (!ctx) return;
      for (var i = 0; i < enemies.length; i++) {
        var e = enemies[i];
        if (!e || e.dead) continue;
        var w = e.w || 36, h = e.h || 64;
        var sx = e.x - camera.x, sy = e.y - h * 0.5 - camera.y;
        var rx = w * 0.5 + 8, ry = h * 0.5 + 6;
        if (e.bsFreeze > 0) {
          // 冰壳：半透明白蓝 + 裂纹
          ctx.save();
          var g = ctx.createRadialGradient(sx, sy, 2, sx, sy, Math.max(rx, ry));
          g.addColorStop(0, 'rgba(226,247,255,0.42)');
          g.addColorStop(1, 'rgba(150,210,255,0.22)');
          ctx.fillStyle = g;
          ctx.beginPath(); ctx.ellipse(sx, sy, rx, ry, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(235,250,255,0.75)';
          ctx.lineWidth = 1.6;
          ctx.stroke();
          // 裂纹（按敌人坐标取伪随机，避免每帧抖动）
          ctx.strokeStyle = 'rgba(255,255,255,0.55)';
          ctx.lineWidth = 1;
          for (var c = 0; c < 3; c++) {
            var a = (c / 3) * TAU + Math.sin(e.x * 0.7) * 0.4;
            var x0 = sx + Math.cos(a) * rx * 0.25, y0 = sy + Math.sin(a) * ry * 0.25;
            var x1 = sx + Math.cos(a) * rx * 0.85, y1 = sy + Math.sin(a) * ry * 0.85;
            ctx.beginPath();
            ctx.moveTo(x0, y0);
            ctx.lineTo((x0 + x1) * 0.5 + Math.sin(e.x + c * 9) * 4, (y0 + y1) * 0.5 + Math.cos(e.x + c * 7) * 4);
            ctx.lineTo(x1, y1);
            ctx.stroke();
          }
          ctx.restore();
        } else if (e.bsSlow > 0) {
          // 脚下淡淡霜气圈
          ctx.save();
          ctx.fillStyle = 'rgba(175,220,255,0.16)';
          ctx.beginPath();
          ctx.ellipse(sx, e.y - camera.y - 4, rx * 0.9, ry * 0.28, 0, 0, TAU);
          ctx.fill();
          ctx.restore();
        }
      }
    },

    reset: function () {
      // 敌人实体随关卡重建；模块自身无全局缓存需要清
    }
  };

  (window.BOSS_MODULES = window.BOSS_MODULES || {})['frostfang'] = MOD;
})();

// ── 5 「兽群」(brood) ────────────────────────
// Boss 技 5「兽群」(brood · 万魔之母)
// 学会后常驻 2 只小恶魔狗随玩家作战：独立血量、撕咬最近的怪；
// 狗只吃敌方子弹与危险区伤害，不替玩家挡刀；死亡后 30 秒冷却，重生回满血。
(function () {
  'use strict';

  // ── 数值（取舍见 分工稿/Boss技-5-说明.md）─────────────────────────
  var DOG_HP = 33;          // 每只狗独立血量（60 × 55% ≈ 33：普通杂兵能打死它）
  var AGGRO = 420;          // 索敌范围 px
  var BITE_MIN = 5, BITE_MAX = 6;            // 每口伤害（原 12–16 的 40%，四舍五入，最低 3）
  var BITE_CD_MIN = 1.6, BITE_CD_MAX = 1.6;  // 撕咬间隔 s（原 .6–.8 拉长到 1.6：狗只当帮手，不替你清场）
  var DEATH_CD = 30;        // 死亡到重生冷却 s
  var SIDE_ANCHOR = 46;     // 待机时贴在玩家两侧的距离
  var CHASE_SPEED = 280, FOLLOW_SPEED = 230;
  var BITE_X = 46, BITE_Y = 72;              // 咬住判定范围
  var BODY_LEN = 30, BODY_H = 12;

  var COLORS = [
    { main: '#8a5cc9', dark: '#2c1d40', glow: '#c98bff', eye: '#f0d2ff', rgb: '201,139,255' },
    { main: '#3f93a8', dark: '#173a44', glow: '#7de8ff', eye: '#d8f8ff', rgb: '125,232,255' }
  ];

  var dogs = [];
  var lastLevel = -1;
  var M5 = { dogs: dogs };
  M5.kill = function (i) { if (dogs[i]) killDog(dogs[i]); return dogs[i] ? dogs[i].coolT : null; };   // 测试/截图用：直接让某只狗进 CD

  // ── 狗的创建 / 重置 ────────────────────────────────────────────
  function makeDog(slot) {
    var side = slot === 0 ? -1 : 1;
    return {
      slot: slot, side: side,
      state: 'alive',            // alive / dead / spawn
      x: player.x + side * SIDE_ANCHOR, y: topNear(player.x + side * SIDE_ANCHOR, player.y),
      hp: DOG_HP, maxhp: DOG_HP,
      face: side,
      coolT: 0, respawnT: 0,
      biteT: rand(.2, .6), biteAnim: 0,
      stepT: rand(0, TAU), fxT: 0, hurtT: 0, hazardT: 0,
      target: null
    };
  }
  function initDogs() {
    dogs.length = 0;
    dogs.push(makeDog(0), makeDog(1));
    lastLevel = run.level;
  }

  // ── 索敌：最近的活着的敌人（420px 内）────────────────────────────
  function pickTarget(d) {
    var best = null, bd = AGGRO * AGGRO;
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.dead) continue;
      var cy = e.y - (e.h || 40) * .55;
      var dx = e.x - d.x, dy = cy - (d.y - 12);
      var dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; best = e; }
    }
    return best;
  }

  // ── 伤害结算（final=true：不再被角色/Boss 技倍率二次放大）─────────
  function biteEnemy(d, t) {
    var dmg = Math.round(rand(BITE_MIN, BITE_MAX));
    var kx = d.face * 220;
    damageEnemy(t, dmg, kx, false, false, true);
    d.biteAnim = .18;
    d.biteT = rand(BITE_CD_MIN, BITE_CD_MAX);
    var hy = t.y - (t.h || 40) * .55;
    ringFx(t.x, hy, 22, COLORS[d.slot].rgb, .18, 3);
    kick(t.x, hy, 6, { c: COLORS[d.slot].glow, dir: d.face > 0 ? 0 : Math.PI, sp0: 80, sp1: 260, grav: 120 });
  }

  // ── 狗吃敌方子弹：贴近即扣血，子弹消失（不碰玩家血）────────────────
  function absorbBullets(d) {
    var cy = d.y - 12;
    for (var i = 0; i < blades.length; i++) {
      var b = blades[i];
      if (b.side !== 'e' || b.t >= b.life) continue;
      var dx = b.x - d.x, dy = b.y - cy;
      var rr = (b.r || 12) + 14;
      if (dx * dx + dy * dy < rr * rr) {
        b.t = b.life;                                   // 子弹消散
        var dm = Math.max(4, Math.round((b.dmg || 10) * .7));
        hurtDog(d, dm, b.x, b.y);
        ringFx(b.x, b.y, 18, COLORS[d.slot].rgb, .16, 2);
      }
    }
  }

  // ── 狗贴身吃危险柱（火/冰），粘网与标记不吃；0.5s 一个结算周期 ─────
  function absorbHazards(d, dt) {
    if (d.hazardT > 0) { d.hazardT -= dt; return; }
    for (var i = 0; i < hazards.length; i++) {
      var h = hazards[i];
      if (h.slow || h.kind === 'mark' || h.t < h.tele) continue;
      if (Math.abs(d.x - h.x) < h.w && Math.abs(d.y - h.y) < 96) {
        d.hazardT = .5;
        hurtDog(d, Math.max(4, Math.round((h.dmg || 12) * .6)), d.x, d.y - 12);
        break;
      }
    }
  }

  function hurtDog(d, amt, x, y) {
    d.hp -= amt; d.hurtT = .25;
    kick(x, y, 5, { c: COLORS[d.slot].glow, sp0: 60, sp1: 200, grav: 160 });
    if (d.hp <= 0) killDog(d);
  }

  function killDog(d) {
    if (d.state !== 'alive') return;
    d.state = 'dead'; d.coolT = DEATH_CD; d.hp = 0;
    ringFx(d.x, d.y - 10, 56, COLORS[d.slot].rgb, .4, 4);
    kick(d.x, d.y - 8, 16, { c: COLORS[d.slot].glow, sp0: 80, sp1: 320, grav: 200 });
  }

  function spawnFx(d) {
    ringFx(d.x, d.y, 70, COLORS[d.slot].rgb, .5, 5);
    kick(d.x, d.y - 10, 18, { c: COLORS[d.slot].glow, sp0: 60, sp1: 240, grav: -60, l0: .2, l1: .6 });
  }

  // ── 每帧更新 ────────────────────────────────────────────────────
  function updateDog(d, dt) {
    d.stepT += dt;
    if (d.hurtT > 0) d.hurtT -= dt;
    if (d.biteAnim > 0) d.biteAnim -= dt;
    if (d.fxT > 0) d.fxT -= dt;

    if (d.state === 'dead') {
      // v0.19：不自动重生了。狗死了就躺着，等玩家再点一次「兽群」重新召（点了 reins 才回满血）
      return;
    }
    if (d.state === 'spawn') {
      d.respawnT -= dt;
      if (d.respawnT <= 0) {
        d.state = 'alive'; d.hp = d.maxhp;
        d.x = player.x + d.side * SIDE_ANCHOR;
        d.y = topNear(d.x, player.y);
        ringFx(d.x, d.y, 60, COLORS[d.slot].rgb, .4, 4);
      }
      return;
    }

    var t = pickTarget(d);
    if (t) {
      var cy = t.y - (t.h || 40) * .55;
      var dx = t.x - d.x, dy = cy - (d.y - 12);
      var standX = t.x + (d.slot === 0 ? -30 : 30);   // 左狗从左侧咬，右狗从右侧咬，避免叠在一起
      if (Math.abs(dx) < BITE_X && Math.abs(dy) < BITE_Y) {
        d.face = dx >= 0 ? 1 : -1;
        d.biteT -= dt;
        if (d.biteT <= 0) biteEnemy(d, t);
      } else {
        d.x += clamp(standX - d.x, -CHASE_SPEED * dt, CHASE_SPEED * dt);
        d.face = standX >= d.x ? 1 : -1;
      }
    } else {
      var hx = player.x + d.side * SIDE_ANCHOR;
      d.x += clamp(hx - d.x, -FOLLOW_SPEED * dt, FOLLOW_SPEED * dt);
      d.face = player.face || d.side;
    }

    // 地面跟随：不飞、不掉出平台
    d.x = clamp(d.x, 20, ARENA.w - 20);
    d.y = topNear(d.x, player.y);

    absorbBullets(d);
    absorbHazards(d, dt);
    if (d.hp <= 0) killDog(d);
  }

  function tick(dt) {
    if (run.level !== lastLevel) { initDogs(); return; }   // 换层：狗跟到新层（只在开着的时候才会 tick）
    if (run.phase === 'dead' || run.phase === 'win') return;   // 演出阶段不抢戏
    for (var i = 0; i < dogs.length; i++) updateDog(dogs[i], dt);
  }

  function reset() { dogs.length = 0; lastLevel = run.level; }   // 收工：狗全部撤掉（不重生）
  function cast() { initDogs(); }                               // 点按钮：立刻召 2 只满血狗
  function aliveCount() {
    var n = 0;
    for (var i = 0; i < dogs.length; i++) if (dogs[i].state !== 'dead') n++;
    return n;
  }
  M5.aliveCount = aliveCount;

  // ── 绘制 ───────────────────────────────────────────────────────
  function drawDog(ctx, d) {
    var C = COLORS[d.slot];
    var sx = d.x - camera.x, sy = d.y - camera.y;

    if (d.state === 'dead') {
      // 尸体：压扁的暗色团块
      ctx.fillStyle = C.dark;
      ctx.beginPath();
      ctx.ellipse(sx, sy - 3, 14, 5, 0, 0, TAU);
      ctx.fill();
      // v0.19：不自动重生，所以不画冷却环，只留尸体
      return;
    }

    var spawnK = d.state === 'spawn' ? clamp(1 - d.respawnT / .6, 0, 1) : 1;
    if (d.state === 'spawn') {
      // 紫黑气 + 环：重生演出
      ctx.strokeStyle = C.glow; ctx.lineWidth = 2;
      ctx.globalAlpha = .6 + .4 * Math.sin(d.stepT * 18);
      ctx.beginPath(); ctx.arc(sx, sy - 10, 16 * spawnK + 6, 0, TAU); ctx.stroke();
      ctx.globalAlpha = 1;
    }

    var bob = Math.sin(d.stepT * 10) * 1.2;
    var bodyY = sy - 12 + bob;
    var f = d.face;

    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(spawnK, spawnK);

    // 四条腿（步态交替）
    ctx.strokeStyle = C.dark; ctx.lineWidth = 3; ctx.lineCap = 'round';
    var legOff = [-11, -4, 4, 11];
    for (var i = 0; i < 4; i++) {
      var ph = Math.sin(d.stepT * 12 + i * Math.PI) * 3;
      ctx.beginPath();
      ctx.moveTo(legOff[i], -10);
      ctx.lineTo(legOff[i] + ph, 0);
      ctx.stroke();
    }

    // 身体
    ctx.fillStyle = C.main;
    ctx.beginPath();
    ctx.ellipse(0, -12 + bob, BODY_LEN / 2, BODY_H / 2, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = C.dark;
    ctx.beginPath();
    ctx.ellipse(0, -9 + bob, BODY_LEN / 2.6, 3, 0, 0, TAU);
    ctx.fill();

    // 尾巴
    ctx.strokeStyle = C.main; ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-f * 13, -14 + bob);
    ctx.lineTo(-f * 19, -19 + bob + Math.sin(d.stepT * 8) * 2);
    ctx.stroke();

    // 头（撕咬时前探）
    var lunge = d.biteAnim > 0 ? f * 5 : 0;
    var hx = f * 13 + lunge, hy = -17 + bob;
    ctx.fillStyle = C.main;
    ctx.beginPath(); ctx.arc(hx, hy, 7, 0, TAU); ctx.fill();
    // 耳朵
    ctx.fillStyle = C.dark;
    ctx.beginPath();
    ctx.moveTo(hx - 4, hy - 5); ctx.lineTo(hx - 2, hy - 11); ctx.lineTo(hx + 1, hy - 5);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx + 2, hy - 5); ctx.lineTo(hx + 4, hy - 11); ctx.lineTo(hx + 5, hy - 5);
    ctx.closePath(); ctx.fill();
    // 发光眼
    ctx.fillStyle = C.eye;
    ctx.beginPath(); ctx.arc(hx + f * 2.5, hy - 1, 1.8, 0, TAU); ctx.fill();
    ctx.fillStyle = C.glow;
    ctx.beginPath(); ctx.arc(hx + f * 2.5, hy - 1, 3.2, 0, TAU);
    ctx.globalAlpha = .35; ctx.fill(); ctx.globalAlpha = 1;

    // 受伤闪白
    if (d.hurtT > 0) {
      ctx.globalAlpha = .5;
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.ellipse(0, -12 + bob, BODY_LEN / 2, BODY_H / 2, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 头顶小血条（宽 26，血少变红）
    if (d.state === 'alive') {
      var bw = 26, bx = sx - bw / 2, by = sy - 34;
      ctx.fillStyle = 'rgba(0,0,0,.55)';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 5);
      var ratio = clamp(d.hp / d.maxhp, 0, 1);
      ctx.fillStyle = ratio > .5 ? '#7dff9e' : '#ff6b6b';
      ctx.fillRect(bx, by, bw * ratio, 3);
    }
  }

  function draw(ctx) {
    for (var i = 0; i < dogs.length; i++) drawDog(ctx, dogs[i]);
  }

  var MOD = { tick: tick, draw: draw, reset: reset, cast: cast, alive: aliveCount, kill: M5.kill };
  (window.BOSS_MODULES = window.BOSS_MODULES || {})['brood'] = MOD;
})();

// ── 6 「焚刑」(abyss) ────────────────────────
// Boss 技 6「焚刑」（深渊执刑者 · abyss）
// 只有近战砍中（tag==='melee'）才给敌人上永久火：每 0.4s 结算这一刀伤害的 10%，
// 烧不死（血永远 ≥1）；命中瞬间在落点 ±70px 内砸下 5 发不追踪小陨石，落地半径 46 结算 22 伤。
// 子弹/远程技能命中（tag==='proj'）本招完全不管。陨石数组自维护，不碰 main.js 的 meteors。
(function () {
  'use strict';

  // ── 数值（取舍见 分工稿/Boss技-6-说明.md）─────────────────────────
  var BURN_INTERVAL = 0.40;     // 灼烧结算节奏 s（0.35~0.5 之间）
  var BURN_RATE_K = 0.10;       // 每次结算 = 命中伤害 ×10%
  var METEOR_N = 5;             // 命中瞬间落下的小陨石数量
  var METEOR_SPREAD = 70;       // 落点相对命中点 ±70px
  var METEOR_DMG = 22;          // 每发落地伤害（final=true，不乘系数）
  var METEOR_R = 46;            // 落地爆点半径 px
  var METEOR_MAX = 40;          // 同屏陨石上限，超出丢最老的
  var FALL_MIN = 0.50, FALL_MAX = 0.62;   // 下落时长 s
  var BOOM_LIFE = 0.28;         // 落地爆点停留 s
  var FIRE_FX_T = 0.40;         // 身上小火/火星节流
  var FIRE_TEXT_T = 0.80;       // 灼烧小橙字节流

  var meteors = [];

  // ── 陨石生成：落点固定、不追踪，从上方落下 ───────────────────────
  function spawnMeteors(e) {
    for (var i = 0; i < METEOR_N; i++) {
      var tx = clamp(e.x + rand(-METEOR_SPREAD, METEOR_SPREAD), 30, ARENA.w - 30);
      var ty = topNear(tx, e.y);
      var sx = tx + rand(-24, 24), sy = -140 - rand(0, 90);
      meteors.push({
        sx: sx, sy: sy,
        cx: sx, cy: sy,           // 出生就带上当前位置：本帧还没来得及 tick 就画，也不会拿到 undefined
        tx: tx, ty: ty,
        dur: rand(FALL_MIN, FALL_MAX), t: 0, boom: -1,
        seed: rand(0, 1000), dmg: METEOR_DMG, r: METEOR_R
      });
    }
    if (meteors.length > METEOR_MAX) meteors.splice(0, meteors.length - METEOR_MAX);
  }

  // ── 落地爆点：范围内敌人结算伤害（final=true，不再乘系数、不再回触发 onHit）──
  function explode(m) {
    ringFx(m.tx, m.ty, m.r * 1.1, '255,140,70', .30, 5);
    ringFx(m.tx, m.ty, m.r * 0.55, '255,235,190', .18, 3);
    scorches.push({ x: m.tx, y: m.ty, t: 0, life: 1.3, r: m.r * 0.8 });
    kick(m.tx, m.ty, 14, {
      c: '#ffb070', dir: -Math.PI / 2,
      sp0: 160, sp1: 560, grav: 260, l0: .14, l1: .42
    });
    for (var i = 0; i < enemies.length; i++) {
      var o = enemies[i];
      if (o.dead) continue;
      var cy = o.y - (o.h || 40) * 0.5;
      var dx = o.x - m.tx, dy = cy - m.ty;
      if (dx * dx + dy * dy <= m.r * m.r) {
        var kx = dx >= 0 ? 1 : -1;
        damageEnemy(o, m.dmg, kx * 160, false, false, true);
      }
    }
  }

  // ── 灼烧结算：烧不死，结算前把伤害夹到 e.hp - 1，为 0 就跳过 ──────
  function settleBurn(e, b) {
    var allowed = Math.max(0, e.hp - 1);
    if (allowed <= 0) return;
    var dmg = Math.min(Math.max(0, Math.round(b.rate)), allowed);
    if (dmg <= 0) return;
    damageEnemy(e, dmg, 0, false, false, true);
  }

  function tick(dt) {
    // 灼烧结算 + 身上小火节流
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.dead || !e.bsBurn) continue;
      var b = e.bsBurn;
      b.tickT += dt;
      b.fxT -= dt; b.textT -= dt;
      if (b.tickT >= BURN_INTERVAL) {
        b.tickT = 0;
        settleBurn(e, b);
      }
      var cy = e.y - (e.h || 40) * 0.5;
      if (b.fxT <= 0) {
        b.fxT = FIRE_FX_T;
        kick(e.x, cy, 3, { c: '#ff9a4d', dir: -Math.PI / 2, sp0: 60, sp1: 220, grav: -60, l0: .16, l1: .38 });
      }
      if (b.textT <= 0) {
        b.textT = FIRE_TEXT_T;
        floatText(e.x, e.y - (e.h || 40) - 8, Math.max(1, Math.round(b.rate)), '#ffab66', 15);
      }
    }

    // 陨石推进
    for (var j = meteors.length - 1; j >= 0; j--) {
      var m = meteors[j];
      if (m.boom < 0) {
        m.t += dt;
        var k = Math.min(1, m.t / m.dur), ease = k * k;
        m.cx = m.sx + (m.tx - m.sx) * ease;
        m.cy = m.sy + (m.ty - m.sy) * ease;
        if (m.t >= m.dur) { m.boom = 0; explode(m); }
      } else {
        m.boom += dt;
        if (m.boom >= BOOM_LIFE) meteors.splice(j, 1);
      }
    }
  }

  function reset() {
    meteors.length = 0;
    for (var i = 0; i < enemies.length; i++) enemies[i].bsBurn = null;
  }

  // ── 绘制：陨石预警/本体/爆点 + 敌人身上持续小火 ───────────────────
  function draw(ctx) {
    var camX = camera.x, camY = camera.y;

    // 敌人身上的火（节流粒子之外，画一层持续跳动的火舌）
    for (var i = 0; i < enemies.length; i++) {
      var e = enemies[i];
      if (e.dead || !e.bsBurn) continue;
      var sx = e.x - camX, sy = e.y - (e.h || 40) * 0.5 - camY;
      var hgt = (e.h || 40) * 0.55;
      for (var t = 0; t < 3; t++) {
        var ph = performance.now() / 90 + t * 2.1 + e.x;
        var off = (t - 1) * (e.w || 24) * 0.28;
        var tongue = hgt * (0.72 + 0.28 * Math.sin(ph));
        ctx.fillStyle = t === 1 ? 'rgba(255,120,50,.85)' : 'rgba(220,70,35,.7)';
        ctx.beginPath();
        ctx.moveTo(sx + off - 5, sy + 6);
        ctx.lineTo(sx + off, sy - tongue);
        ctx.lineTo(sx + off + 5, sy + 6);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,200,110,.85)';
      ctx.beginPath(); ctx.arc(sx, sy - hgt * 0.3, 2.4 + Math.sin(ph) * 0.8, 0, TAU); ctx.fill();
    }

    // 陨石
    for (var j = 0; j < meteors.length; j++) {
      var m = meteors[j];
      if (m.boom < 0) {
        // 落点预警：地面阴影 + 收缩的虚线环
        var wx = m.tx - camX, wy = m.ty - camY;
        var wk = clamp(m.t / m.dur, 0, 1);
        ctx.strokeStyle = 'rgba(255,150,80,' + (0.30 + 0.35 * wk) + ')';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.ellipse(wx, wy, m.r * (1.15 - 0.15 * wk), m.r * 0.34 * (1.15 - 0.15 * wk), 0, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(255,120,50,' + (0.12 + 0.18 * wk) + ')';
        ctx.beginPath();
        ctx.ellipse(wx, wy, m.r * 0.5, m.r * 0.16, 0, 0, TAU);
        ctx.fill();

        // 本体：火尾 + 白热心 + 岩核
        var mx = (m.cx === undefined ? m.sx : m.cx) - camX;
        var my = (m.cy === undefined ? m.sy : m.cy) - camY;
        if (!isFinite(mx) || !isFinite(my)) continue;      // 双保险：坐标异常时这一帧先不画，别把整帧画崩
        ctx.globalCompositeOperation = 'lighter';
        var tail = 96;
        var tg = ctx.createLinearGradient(mx, my, mx - tail * 0.4, my - tail);
        tg.addColorStop(0, 'rgba(255,235,190,.95)');
        tg.addColorStop(.4, 'rgba(255,150,60,.7)');
        tg.addColorStop(1, 'rgba(255,60,10,0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.moveTo(mx, my - 12);
        ctx.lineTo(mx - tail * 0.4, my - tail);
        ctx.lineTo(mx - tail * 0.3, my - tail * 0.86);
        ctx.lineTo(mx, my + 12);
        ctx.closePath();
        ctx.fill();
        ctx.globalCompositeOperation = 'source-over';

        ctx.fillStyle = '#5a2a1a';
        ctx.beginPath(); ctx.arc(mx, my, 11, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff8a3d';
        ctx.beginPath(); ctx.arc(mx, my, 7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff2cf';
        ctx.beginPath(); ctx.arc(mx, my - 1, 3.4, 0, TAU); ctx.fill();
      } else {
        // 落地爆点：扩散火团 + 余焰
        var bk = clamp(m.boom / BOOM_LIFE, 0, 1);
        var bx = m.tx - camX, by = m.ty - camY;
        var br = m.r * (0.5 + 0.7 * bk);
        var bg = ctx.createRadialGradient(bx, by, 2, bx, by, br);
        bg.addColorStop(0, 'rgba(255,245,210,' + (0.9 * (1 - bk)) + ')');
        bg.addColorStop(.5, 'rgba(255,140,60,' + (0.6 * (1 - bk)) + ')');
        bg.addColorStop(1, 'rgba(200,60,20,0)');
        ctx.fillStyle = bg;
        ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); ctx.fill();
        ctx.strokeStyle = 'rgba(255,200,120,' + (0.7 * (1 - bk)) + ')';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.ellipse(bx, by, br, br * 0.32, 0, 0, TAU); ctx.stroke();
      }
    }
  }

  var MOD = {
    // 只有 tag==='melee' 才上永久火；proj（子弹/远程技能）直接忽略
    onHit: function (e, dmg, kx, r, tag, b) {
      if (tag !== 'melee') return;
      if (!e || e.dead) return;
      var prev = e.bsBurn ? e.bsBurn.rate : 0;
      var rate = Math.max(prev, Math.max(0, dmg * BURN_RATE_K));
      e.bsBurn = {
        rate: rate, tickT: 0, fxT: 0, textT: 0,
        seed: rand(0, 1000),
        dead: false
      };
      spawnMeteors(e);
    },
    tick: tick,
    draw: draw,
    reset: reset
  };


  (window.BOSS_MODULES = window.BOSS_MODULES || {})['abyss'] = MOD;
})();

// ── 7 「渡魂」(ferryman) ────────────────────────
// Boss 技 7「渡魂」（冥河摆渡人 · ferryman）
// 每次玩家真的出手（近战一刀 / 一发灵矢 / 一个远程技能）摇一次 5%，
// 命中就补一发「死神弹」：不穿透、一次性；命中非 Boss 直接秒杀，打 Boss 只吃 30 点有限伤害。
// 不改玩家/关卡基础数值；弹型复用 main.js 的 'spirit'，靠 b.bsKill 标记认出自己这发。
(function () {
  'use strict';

  // ── 数值（取舍见 分工稿/Boss技-7-说明.md）─────────────────────────
  var M7_CHANCE = 0.05;      // 每次出手的秒杀弹概率（真 5%，Math.random 独立摇）
  var M7_SPEED = 1400;      // 死神弹飞行速度 px/s
  var M7_LIFE = 1.2;        // 寿命 s（连射也不会把同屏弹堆爆）
  var M7_R = 20;            // 弹半径
  var M7_BOSS_DMG = 30;     // 对 Boss 的有限伤害（final=true，不乘任何系数，绝不秒 Boss）
  var M7_SOUL_RGB = '159,208,255';
  var M7_SOUL_HEX = '#9fd0ff';

  var M7_flight = [];       // 进行中的秒杀弹引用（拖尾粒子 / 画面叠加用）
  var M7_hits = [];         // 命中记录（自测读，不参与结算）
  var M7_fires = 0;         // 累计发出的秒杀弹数量（自测读）

  function M7_alive(b) {
    return b && b.side === 'p' && b.bsKill && b.t < b.life;
  }

  // 从玩家胸前/枪口朝当前瞄向补一发死神弹
  function M7_spawn() {
    var ang = aimAngle();
    var cx = player.x + Math.cos(ang) * 30;
    var cy = player.y - 52 + Math.sin(ang) * 30;
    shoot('spirit', cx, cy, ang, M7_SPEED, 1, 1, 'p', { r: M7_R, life: M7_LIFE, rawDmg: true });
    var b = blades[blades.length - 1];
    if (!b) return;
    b.bsKill = true;          // 靠这个标记在 onHit 里认出「这发是我的秒杀弹」
    b.soulWisp = 0;
    M7_flight.push(b);
    M7_fires++;
    // 枪口冷蓝魂火：小环 + 几缕散魂（不糊屏）
    ringFx(cx, cy, 30, M7_SOUL_RGB, .2, 3);
    kick(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12, 5, {
      c: M7_SOUL_HEX, dir: ang, sp0: 90, sp1: 300, grav: -40, l0: .1, l1: .32
    });
  }

  // 命中结算：只认自己挂了 bsKill 标记的 proj 弹；b.hits 已挡重复命中
  function M7_onHit(e, dmg, kx, r, tag, b) {
    if (!b || !b.bsKill || tag !== 'proj') return;
    if (!e || e.dead) return;
    var cy = e.y - (e.h || 40) * .5;
    if (!e.boss) {
      // 非 Boss：直接带走（final=true，不再乘角色/技倍数）；e.hp+1 保证干净死
      damageEnemy(e, e.hp + 1, kx, false, false, true);
      // 一圈冷蓝魂火 + 飘字「渡魂」
      ringFx(e.x, cy, 64, M7_SOUL_RGB, .38, 5);
      ringFx(e.x, cy, 34, '235,248,255', .22, 3);
      kick(e.x, cy, 12, { c: M7_SOUL_HEX, sp0: 80, sp1: 320, grav: -60, l0: .2, l1: .5 });
      floatText(e.x, e.y - (e.h || 40) - 12, '渡魂', M7_SOUL_HEX, 22);
      M7_hits.push({ kind: 'kill', x: Math.round(e.x), boss: false });
    } else {
      // Boss：魂魄难入，只吃有限伤害 30，绝不秒
      damageEnemy(e, M7_BOSS_DMG, kx, false, false, true);
      ringFx(e.x, cy, 48, M7_SOUL_RGB, .3, 4);
      kick(e.x, cy, 8, { c: M7_SOUL_HEX, sp0: 70, sp1: 260, grav: -30, l0: .16, l1: .38 });
      floatText(e.x, e.y - (e.h || 40) - 12, '渡魂', M7_SOUL_HEX, 18);
      M7_hits.push({ kind: 'boss', dmg: M7_BOSS_DMG, x: Math.round(e.x), boss: true });
    }
  }

  // 每帧：节流补一缕向上飘的冷蓝幽火作拖尾
  function M7_tick(dt) {
    for (var i = M7_flight.length - 1; i >= 0; i--) {
      var b = M7_flight[i];
      if (!M7_alive(b)) { M7_flight.splice(i, 1); continue; }
      b.soulWisp -= dt;
      if (b.soulWisp <= 0) {
        b.soulWisp = 0.03;
        parts.push({
          x: b.x + rand(-4, 4), y: b.y + rand(-4, 4),
          vx: rand(-24, 24), vy: rand(-40, -8),
          t: 0, life: rand(.22, .4), r: rand(1.6, 3),
          c: M7_SOUL_HEX, grav: -30, drag: .88
        });
      }
    }
  }

  // 换关/重开：清掉进行中的引用与命中记录
  function M7_reset() { M7_flight.length = 0; M7_hits.length = 0; M7_fires = 0; }

  // 画面：秒杀弹外圈叠一层冷蓝魂晕 + 两道绕弹幽火弧（主弹体仍由 main.js 画在上层）
  function M7_draw(ctx) {
    var camX = camera.x, camY = camera.y;
    for (var i = 0; i < M7_flight.length; i++) {
      var b = M7_flight[i];
      if (!M7_alive(b)) continue;
      var sx = b.x - camX, sy = b.y - camY;
      var fade = 1 - b.t / b.life;
      var R = b.r * 2.4;
      var g = ctx.createRadialGradient(sx, sy, 2, sx, sy, R);
      g.addColorStop(0, 'rgba(' + M7_SOUL_RGB + ',' + (0.34 * fade) + ')');
      g.addColorStop(.55, 'rgba(' + M7_SOUL_RGB + ',' + (0.14 * fade) + ')');
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx, sy, R, 0, TAU); ctx.fill();
      var ph = performance.now() / 120 + i;
      ctx.strokeStyle = 'rgba(235,248,255,' + (0.5 * fade) + ')';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(sx, sy, b.r * 1.25, ph, ph + 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(sx, sy, b.r * 1.25, ph + Math.PI, ph + Math.PI + 1.5); ctx.stroke();
    }
  }

  var MOD = {
    // 每次玩家真的打了一下（melee / bolt / skill）都摇一次 5%
    onAttack: function (tag) {
      if (Math.random() < M7_CHANCE) M7_spawn();
    },
    onHit: M7_onHit,
    tick: M7_tick,
    draw: M7_draw,
    reset: M7_reset
  };


  (window.BOSS_MODULES = window.BOSS_MODULES || {})['ferryman'] = MOD;
})();

// ════ Boss 技模块结束 ════
