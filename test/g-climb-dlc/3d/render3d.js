/* =========================================================
   CRACKLINE · 3D 渲染层
   界面、关卡、体力、输入全部沿用 ../game.js（原版逻辑 + DLC）。
   这一层只做一件事：把「地图」换成真 3D ——
     1) 岩壁：先用原版那套绘制函数把整幅岩壁烘成一张图，贴到位移网格上，
        所以颜色、裂缝、层理、岩点和 2.5D 版一模一样；
     2) 网格按 world.relief / 岩点 / 噪声真的鼓出来、陷进去，配方向光 + 阴影；
     3) 攀爬者用 game.js 里的 limbRig（本来就给出三维骨骼点）搭成立体模型。
   ========================================================= */
/* 3D 渲染层：three 用普通脚本引入（file:// 双击也能跑，不需要本地服务器） */
const THREE = window.THREE;
/* 每帧都要用的向量：一开始就建好重复用，别在 frame() 里每帧 new（手机上会一直触发 GC 小停顿） */
const AXIS_X = new THREE.Vector3(1, 0, 0);
const V_SCRATCH = new THREE.Vector3();

const H = () => window.__CLIMB_HOOKS;
const state = {
  ready: false, world: null, worldId: '', born: 0,
  W: 0, H: 0, dpr: 1, cx: 0, cy: 0, zoom: 60,
  built: false, yaw: 0, pitch: 0
};

/* ---------- three 基础 ---------- */
const canvas = document.getElementById('cv3d');
/* ---------- 画质档位 ----------
   同一份代码要在手机和高配电脑上都跑得动：手机上阴影贴图小一档、像素比封顶 1.5；
   如果连续掉帧，再自动降一档（像素比/阴影/尘埃），不用玩家自己去设置里挑。 */
const COARSE = (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)
  || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
const QUAL = { dpr: COARSE ? 1.5 : 1.6, shadow: COARSE ? 2048 : 2560, step: 0, slow: 0, fast: 0, ema: 16 };
function applyQuality(step) {
  QUAL.step = step;
  /* 先砍阴影、再砍尘埃，最后才动像素比：一上来就降分辨率，画面会先变糊，
     那比掉几帧更让人难受 */
  const dprCap = step <= 1 ? (COARSE ? 1.5 : 1.6) : 1.15;
  const sh = step === 0 ? (COARSE ? 2048 : 2560) : (step === 1 ? 1280 : 1024);
  QUAL.dpr = dprCap;
  QUAL.shadow = sh;
  if (sun.shadow.mapSize.x !== sh) {
    sun.shadow.mapSize.set(sh, sh);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  }
  if (typeof dust !== 'undefined' && dust && dust.material) dust.material.opacity = step >= 1 ? 0 : 1;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap));
  if (state.W) renderer.setSize(state.W, state.H, false);
}
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearAlpha(0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 400);

const sun = new THREE.DirectionalLight(0xfff3e2, 2.18);
/* 夜间把主光挪到侧上方：正面平打会把整面岩壁照成一块均匀的灰板，
   斜过来才有左暗右亮、岩体才有起伏 */
let CUR_NIGHT = false;
sun.castShadow = true;
sun.shadow.mapSize.set(QUAL.shadow, QUAL.shadow);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.012;
sun.shadow.radius = 1.4;
scene.add(sun);
const hemi = new THREE.HemisphereLight(0xa7bdd2, 0x2b241d, 1.72);
scene.add(hemi);
const fill = new THREE.DirectionalLight(0xb9daf9, 0.44);
/* 轮廓光：从墙壁背后上方打过来，人和岩壁之间有一道亮边，不再糊成一团 */
const rim = new THREE.DirectionalLight(0xffd9a6, 0.84);
scene.add(rim);
/* 人物专属聚光：跟着镜头偏上左，光斑只罩住攀爬者，人物在任何关卡都有明暗结构 */
const charKey = new THREE.SpotLight(0xfff0dd, 27, 30, 0.34, 0.80, 1.3);
charKey.castShadow = false;
scene.add(charKey);
scene.add(charKey.target);
fill.position.set(6, -3, 8);
scene.add(fill);

/* 背景（原版那张天空 / 岩馆照片） */
const bgGeo = new THREE.PlaneGeometry(1, 1);
const bgMat = new THREE.MeshBasicMaterial({ fog: false, depthWrite: false });
const bgMesh = new THREE.Mesh(bgGeo, bgMat);
bgMesh.position.z = -80;
bgMesh.scale.set(360, 220, 1);
scene.add(bgMesh);

/* 户外 / 夜间的天球：一张等距柱状贴图包住相机。
   原来户外用的是 2D 天空照片贴在一块 360×220 的平板上，图上的太阳、山脊
   被拉得看不出形状，而且只能朝一个方向看。 */
const skyDome = new THREE.Mesh(
  new THREE.SphereGeometry(300, 40, 20),
  new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false })
);
skyDome.visible = false;
skyDome.renderOrder = -10;
scene.add(skyDome);

/* ---------- 岩壁 ---------- */
const wallGroup = new THREE.Group();
scene.add(wallGroup);
let wallMesh = null, wallTex = null, bodyMesh = null, groundMesh = null;

function seamPointsOf(w) {
  const out = [];
  for (const s of w.seams || []) {
    const pts = s.pts || s.points || s.pt;
    if (Array.isArray(pts)) for (const p of pts) if (p && typeof p.x === 'number') out.push(p);
  }
  return out;
}

/* 位移场：把「岩壁的体块」真的做出来，不是贴一张图
   —— 大块隆起/凹陷、每颗抓手是凹进去的岩囊（口沿还微微凸起一圈）、
      每条裂缝沿数据里的折线挖成沟槽；室外天然口袋是凹的，室内树脂点是凸的。 */
function seamPolylines(w) {
  const out = [];
  for (const s of w.seams || []) {
    const pts = s.pts || s.points || s.pt;
    if (Array.isArray(pts) && pts.length > 1) out.push(pts);
  }
  return out;
}

/* 值噪声 + fBm：不规则，不会像正弦那样到处出现同一条波纹 */
function hash2(i, j) {
  let h = i * 374761393 + j * 668265263;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) & 0x7fffffff) / 0x7fffffff;
}
function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi), b = hash2(xi + 1, yi), c2 = hash2(xi, yi + 1), d2 = hash2(xi + 1, yi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c2 * (1 - u) + d2 * u) * v;
}
function fbm(x, y, oct) {
  let s = 0, amp = 0.5, f = 1, norm = 0;
  for (let o = 0; o < (oct || 3); o++) {
    s += (vnoise(x * f, y * f) - 0.5) * 2 * amp;
    norm += amp; amp *= 0.5; f *= 2.07;
  }
  return s / (norm || 1);
}

function buildDepth(w, W) {
  const indoor = w.env === 'indoor';
  const gx = Math.max(320, Math.min(620, Math.round(w.width * 52)));
  const gy = Math.max(220, Math.min(1100, Math.round(gx * w.height / w.width)));
  const nx = gx + 1, ny = gy + 1;
  const D = new Float32Array(nx * ny);
  const cw = w.width / gx, ch = w.height / gy;
  const at = (i, j) => j * nx + i;

  /* 1) 低频体积：用分形噪声代替正弦，岩面才不会出现周期性「皱布」纹 */
  for (let j = 0; j < ny; j++) {
    const y = j * ch;
    for (let i = 0; i < nx; i++) {
      const x = i * cw;
      let v = fbm(x * 0.42, y * 0.42, 3) * 0.028;   /* 大起伏：岩壁本身有厚薄 */
      v += (1 - Math.abs(fbm(x * 0.95 + 3.1, y * 0.95, 2))) * 0.008; /* 脊：岩层的棱 */
      v -= 0.014;
      D[at(i, j)] = v;
    }
  }

  /* 高斯鼓包：以米为单位，就地累加 */
  const bump = (cx, cy, rx, ry, amp, k) => {
    if (!amp) return;
    const i0 = Math.max(0, Math.floor((cx - rx) / cw)), i1 = Math.min(gx, Math.ceil((cx + rx) / cw));
    const j0 = Math.max(0, Math.floor((cy - ry) / ch)), j1 = Math.min(gy, Math.ceil((cy + ry) / ch));
    for (let j = j0; j <= j1; j++) {
      const qy = (j * ch - cy) / ry;
      for (let i = i0; i <= i1; i++) {
        const qx = (i * cw - cx) / rx;
        const q = qx * qx + qy * qy;
        if (q > 1) continue;
        D[at(i, j)] += amp * Math.exp(-q * (k || 1.2));
      }
    }
  };
  /* 沿线段挖沟：取最深的那条，重叠处不会越挖越深 */
  const carve = (ax, ay, bx, by, r, amp) => {
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r) / cw)), i1 = Math.min(gx, Math.ceil((Math.max(ax, bx) + r) / cw));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by) - r) / ch)), j1 = Math.min(gy, Math.ceil((Math.max(ay, by) + r) / ch));
    const vx = bx - ax, vy = by - ay, vl = vx * vx + vy * vy || 1e-6;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = i * cw - ax, py = j * ch - ay;
        let t = (px * vx + py * vy) / vl;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        const dx = px - vx * t, dy = py - vy * t;
        const q = (dx * dx + dy * dy) / (r * r);
        if (q >= 1) continue;
        const v = D[at(i, j)] + amp * (1 - q) * (1 - q);
        if (v < D[at(i, j)]) D[at(i, j)] = v;
      }
    }
  };

  /* 2) 大块隆起 / 凹陷 */
  for (const r of w.relief || []) {
    bump(r.x, r.y, (r.rx || 1) * 1.7, (r.ry || 1) * 1.7,
      (r.a || 0.14) * (r.lit >= 0 ? 1 : -1) * 1.45, 1.15);
  }

  /* 3) 抓手：数据里每个点其实是一条有长度、有角度的缝。
        室外 = 手指插进去的凹槽（槽口一圈还被磨微凸），室内 = 凸起的树脂点。 */
  const ridge = (ax, ay, bx, by, r0, r1, amp) => {
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx) - r1) / cw)), i1 = Math.min(gx, Math.ceil((Math.max(ax, bx) + r1) / cw));
    const j0 = Math.max(0, Math.floor((Math.min(ay, by) - r1) / ch)), j1 = Math.min(gy, Math.ceil((Math.max(ay, by) + r1) / ch));
    const vx = bx - ax, vy = by - ay, vl = vx * vx + vy * vy || 1e-6;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = i * cw - ax, py = j * ch - ay;
        let t = (px * vx + py * vy) / vl;
        t = t < 0 ? 0 : (t > 1 ? 1 : t);
        const dx = px - vx * t, dy = py - vy * t;
        const d = Math.sqrt(dx * dx + dy * dy);
        if (d <= r0 || d >= r1) continue;
        const q = (d - r0) / (r1 - r0);
        D[at(i, j)] += amp * (1 - q) * (1 - q);
      }
    }
  };
  for (const h of w.holds || []) {
    const L = Math.max(0.06, h.len || (h.w || 30) * 0.02);
    const a = h.ang || 0;
    const dx = Math.cos(a) * L / 2, dy = Math.sin(a) * L / 2;
    const x1 = h.x - dx, y1 = h.y - dy, x2 = h.x + dx, y2 = h.y + dy;
    const r = Math.max(0.05, (h.w || 30) * 0.0017);
    if (indoor) {
      /* 树脂点现在是真几何（buildHoldField），墙面这里必须留平，不然岩点跟隆起叠成两层 */
    } else {
      /* 天然缝：挖一道有深度的槽，槽口两侧堆起一圈磨亮的唇 */
      carve(x1, y1, x2, y2, r * 1.85, -0.035);
      ridge(x1, y1, x2, y2, r * 1.05, r * 2.15, 0.012);
    }
  }  /* 4) 裂缝：沿折线挖成沟 */
  for (const pts of seamPolylines(w)) {
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[k], p1 = pts[k + 1];
      carve(p0.x, p0.y, p1.x, p1.y, 0.150, -0.040);
    }
  }

  /* 5) 四边收平，跟地面接得上 */
  for (let j = 0; j < ny; j++) {
    const y = j * ch;
    const my = Math.max(0, Math.min(1, Math.min(y, w.height - y) / (w.height * 0.012)));
    for (let i = 0; i < nx; i++) {
      const x = i * cw;
      const mx = Math.max(0, Math.min(1, Math.min(x, w.width - x) / (w.width * 0.018)));
      D[at(i, j)] *= Math.min(mx, my);
    }
  }
  return { D, gx, gy };
}

/* 用同一套位移场烘一张法线贴图：几何之外再补一层细碎凹凸，
   近看石头有砂粒和凿痕，不是一张平照片 */
function buildNormalMap(m, ratio) {
  const nx = m.gx + 1, ny = m.gy + 1, D = m.D;
  const wpx = 1024, hpx = Math.max(96, Math.min(1536, Math.round(wpx * ratio)));
  const c = document.createElement('canvas');
  c.width = wpx; c.height = hpx;
  const g = c.getContext('2d');
  const img = g.createImageData(wpx, hpx);
  const at = (i, j) => D[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))];
  const stx = Math.max(1, Math.round(m.gx / wpx)), sty = Math.max(1, Math.round(m.gy / hpx));
  for (let py = 0; py < hpx; py++) {
    const j = Math.round((1 - py / hpx) * (ny - 1));
    for (let px = 0; px < wpx; px++) {
      const i = Math.round(px / wpx * (nx - 1));
      const l = at(i - stx, j), r = at(i + stx, j), dn = at(i, j - sty), up = at(i, j + sty);
      let nX = (l - r) * 4.4, nY = (dn - up) * 4.4, nZ = 1;
      const len = Math.sqrt(nX * nX + nY * nY + 1) || 1;
      const o = (py * wpx + px) * 4;
      img.data[o] = (nX / len * .5 + .5) * 255;
      img.data[o + 1] = (nY / len * .5 + .5) * 255;
      img.data[o + 2] = (nZ / len * .5 + .5) * 255;
      img.data[o + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return t;
}

/* 世界坐标 (x,y) → 位移场高度（双线性，别让网格出现台阶） */
function depthAt(x, y) {
  const m = state.depth; if (!m) return 0;
  const fx = Math.max(0, Math.min(m.gx, x / state.world.width * m.gx));
  const fy = Math.max(0, Math.min(m.gy, y / state.world.height * m.gy));
  const i = Math.floor(fx), j = Math.floor(fy);
  const tx = fx - i, ty = fy - j;
  const ix = j * (m.gx + 1) + i;
  const a = m.D[ix] || 0, b = m.D[ix + 1] || 0;
  const c = m.D[ix + (m.gx + 1)] || 0, d = m.D[ix + (m.gx + 1) + 1] || 0;
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}
state.depthAt = depthAt;

/* 地面贴图：户外碎石坡 / 室内橡胶地垫 */

/* ---------- 海面 ----------
   海崖关的脚下不该是一片沙地：铺一层带横向波纹的海面，
   低粗糙度 + 一点点金属度，让夕阳在水面上拉出一条高光。 */
function makeSeaTex() {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#1b3f4b'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    const y = Math.random() * S, w = 30 + Math.random() * 190, x = Math.random() * S;
    const a = .03 + Math.random() * .10;
    g.strokeStyle = Math.random() < .5 ? 'rgba(150,205,215,' + a.toFixed(3) + ')' : 'rgba(6,26,34,' + a.toFixed(3) + ')';
    g.lineWidth = .8 + Math.random() * 2.2;
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + w * .3, y - 3, x + w * .7, y + 3, x + w, y);
    g.stroke();
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = 'rgba(190,230,235,' + (.02 + Math.random() * .10).toFixed(3) + ')';
    g.fillRect(Math.random() * S, Math.random() * S, 1 + Math.random() * 3, 1);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function makeGroundTex(indoor) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (indoor) {
    /* 室内是橡胶地垫，不是水泥地：底色偏冷偏暗，颗粒细而密，
       每 1m 一块拼块，缝是一条暗线 + 一条微高光 —— 之前一片亮灰的平面
       读成停车场，人站在上面没有「馆」的感觉 */
    g.fillStyle = '#2b3037'; g.fillRect(0, 0, S, S);
    /* 大尺度斑驳：地垫踩久了有深浅不匀的块 */
    for (let i = 0; i < 26; i++) {
      const px = Math.random() * S, py = Math.random() * S, pr = 40 + Math.random() * 110;
      const rg2 = g.createRadialGradient(px, py, 0, px, py, pr);
      const dk = Math.random() < .5;
      rg2.addColorStop(0, dk ? 'rgba(12,15,19,.16)' : 'rgba(120,134,150,.07)');
      rg2.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg2; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
    }
    /* 橡胶颗粒 */
    for (let i = 0; i < 7200; i++) {
      const v = 30 + Math.random() * 46;
      g.fillStyle = `rgba(${v},${v + 2},${v + 7},${(.22 + Math.random() * .40).toFixed(3)})`;
      const w = .7 + Math.random() * 2.0;
      g.fillRect(Math.random() * S, Math.random() * S, w, w);
    }
    /* 拼块（S=512 对应 4m，每 128px 一块 = 1m） */
    for (let i = 0; i <= S; i += 128) {
      g.fillStyle = 'rgba(9,11,15,.62)'; g.fillRect(i, 0, 2.4, S);
      g.fillStyle = 'rgba(150,164,180,.07)'; g.fillRect(i + 2.4, 0, 1.2, S);
      g.fillStyle = 'rgba(9,11,15,.62)'; g.fillRect(0, i, S, 2.4);
      g.fillStyle = 'rgba(150,164,180,.07)'; g.fillRect(0, i + 2.4, S, 1.2);
    }
  } else {
    /* 室外地面：原来是一片冷灰水泥色，跟暖色岩壁像两块地方拼在一起。
       改成暖砂砾土坡，颗粒也跟着偏褐，才像野外岩场的坡脚 */
    g.fillStyle = '#b39274'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      const t = Math.random();
      const v = 120 + t * 78;
      g.fillStyle = `rgba(${v},${Math.round(v * .93) + t * 8},${Math.round(v * .80)},${.32 + t * .48})`;
      const r = .8 + Math.random() * 3.4;
      g.beginPath(); g.arc(Math.random() * S, Math.random() * S, r, 0, 6.2832); g.fill();
    }
    for (let i = 0; i < 1100; i++) {
      g.fillStyle = `rgba(${72 + Math.random() * 26},${60 + Math.random() * 22},${44 + Math.random() * 16},.5)`;
      g.beginPath(); g.arc(Math.random() * S, Math.random() * S, .8 + Math.random() * 2, 0, 6.2832); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 3);
  return t;
}

/* 墙脚落影带：贴墙一侧最暗、向外渐隐到全透明。
   以前是整片同色透明面，边缘是一条能看出来的硬线，一眼就露「贴上去」的假影。 */
let aoStripCache = null;
function makeAOStripTex() {
  if (aoStripCache) return aoStripCache;
  const c = document.createElement('canvas');
  c.width = 4; c.height = 96;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 96);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(.28, 'rgba(255,255,255,.72)');
  gr.addColorStop(.62, 'rgba(255,255,255,.26)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 4, 96);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.shared = true;   /* 跨关复用，换关清理时不要 release 它 */
  aoStripCache = t;
  return t;
}

/* 侧墙高窗的贴图：暮色天光 + 两层远山剪影 + 玻璃反光 + 窗框，一张 512 就够 */
let winCanvasCache = null;
function makeWindowTex() {
  if (winCanvasCache) return winCanvasCache;
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, S);
  sky.addColorStop(0, '#26334d');
  sky.addColorStop(.26, '#41536f');
  sky.addColorStop(.52, '#7d7887');
  sky.addColorStop(.70, '#c08e6a');
  sky.addColorStop(.84, '#eeb98c');
  sky.addColorStop(1, '#f6d3ac');
  g.fillStyle = sky; g.fillRect(0, 0, S, S);
  /* 几道横向云带，让窗里不是一块纯渐变 */
  g.globalAlpha = .085; g.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.ellipse(110 + i * 96, 120 + i * 40, 150 - i * 12, 9, 0, 0, 6.2832);
    g.fill();
  }
  g.globalAlpha = 1;
  const ridge = (base, amp, color, seed, rim) => {
    g.beginPath(); g.moveTo(0, S);
    for (let x = 0; x <= S; x += 6) {
      const n = Math.sin((x + seed) * .0132) * .5 + Math.sin((x + seed) * .0304) * .3 + Math.sin((x + seed) * .0071) * .2;
      g.lineTo(x, base - amp * (n * .5 + .5));
    }
    g.lineTo(S, S); g.closePath();
    g.fillStyle = color; g.fill();
    /* 山脊上的一道暖色镶边：暮色下逆光的轮廓才立得起来 */
    if (rim) {
      g.beginPath();
      for (let x = 0; x <= S; x += 6) {
        const n = Math.sin((x + seed) * .0132) * .5 + Math.sin((x + seed) * .0304) * .3 + Math.sin((x + seed) * .0071) * .2;
        const y = base - amp * (n * .5 + .5);
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.strokeStyle = rim; g.lineWidth = 2.2; g.stroke();
    }
  };
  ridge(348, 100, '#48525f', 10, 'rgba(255,214,172,.30)');
  ridge(408, 76, '#2f3742', 137, 'rgba(255,198,148,.18)');
  /* 山脚到窗台的暖霾：窗口下半段不能是一块黑，不然像没擦干净的玻璃 */
  const glow = g.createLinearGradient(0, S * .52, 0, S);
  glow.addColorStop(0, 'rgba(255,228,192,0)');
  glow.addColorStop(.55, 'rgba(255,222,184,.26)');
  glow.addColorStop(1, 'rgba(255,238,212,.58)');
  g.fillStyle = glow; g.fillRect(0, S * .52, S, S * .48);
  /* 玻璃斜反光 */
  const sheen = g.createLinearGradient(0, 0, S, S);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(.40, 'rgba(255,255,255,.11)');
  sheen.addColorStop(.47, 'rgba(255,255,255,0)');
  sheen.addColorStop(.63, 'rgba(255,255,255,.07)');
  sheen.addColorStop(.71, 'rgba(255,255,255,0)');
  g.fillStyle = sheen; g.fillRect(0, 0, S, S);
  /* 窗框：外框 + 两根竖挺 + 一道横档 */
  g.strokeStyle = '#151a20'; g.lineWidth = 18;
  g.strokeRect(0, 0, S, S);
  g.lineWidth = 9;
  g.beginPath(); g.moveTo(S / 3, 0); g.lineTo(S / 3, S); g.stroke();
  g.beginPath(); g.moveTo(S * 2 / 3, 0); g.lineTo(S * 2 / 3, S); g.stroke();
  g.beginPath(); g.moveTo(0, S * .60); g.lineTo(S, S * .60); g.stroke();
  winCanvasCache = c;
  return c;
}

/* 侧墙贴图：岩馆的板墙 + 一排贴着胶带的彩色胶点。
   原来侧墙是一整块 0x414852 的死灰，一环绕视角就是两片黑板，房间没有边界。
   这里按 2.44m（一块标准板宽）平铺：板缝、竖向木纹、t-nut 孔、几颗岩点和路线胶带。 */
let sideWallCanvas = null, sideWallTex = null;
function sideWallTexOf() {
  if (sideWallTex) return sideWallTex;
  if (!sideWallCanvas) {
    const S = 512, cc = document.createElement('canvas');
    cc.width = cc.height = S;
    const g = cc.getContext('2d');
    const PX = S / 2.44;                     /* 一个像素多少米 */
    /* 底色：喷漆夹板，比远墙亮一档，房间才有前后关系 */
    g.fillStyle = '#454d59'; g.fillRect(0, 0, S, S);
    /* 竖木纹 */
    for (let i = 0; i < 90; i++) {
      const x = Math.random() * S, lw = 1 + Math.random() * 5;
      g.strokeStyle = (Math.random() < .55 ? 'rgba(24,29,36,' : 'rgba(160,172,188,') + (.03 + Math.random() * .07).toFixed(3) + ')';
      g.lineWidth = lw;
      g.beginPath(); g.moveTo(x, 0);
      g.bezierCurveTo(x + (Math.random() - .5) * 14, S * .35, x + (Math.random() - .5) * 14, S * .7, x + (Math.random() - .5) * 8, S);
      g.stroke();
    }
    /* 板缝：一块板高 1.22m，横缝落在图的中线 */
    g.fillStyle = 'rgba(12,16,21,.55)';
    g.fillRect(0, 0, S, Math.max(2, .006 * PX));
    g.fillRect(0, S / 2 - 1, S, Math.max(2, .006 * PX));
    g.fillStyle = 'rgba(255,255,255,.03)'; g.fillRect(0, 2, S, S / 2 - 4);
    g.fillStyle = 'rgba(0,0,0,.06)'; g.fillRect(0, S / 2 + 2, S, S / 2 - 4);
    /* t-nut 孔：0.2m 网格，压得很淡 */
    for (let x = .1; x < 2.44; x += .2) for (let y = .1; y < 2.44; y += .2) {
      g.fillStyle = 'rgba(10,13,18,.30)';
      g.beginPath(); g.arc(x * PX, y * PX, Math.max(1, .006 * PX), 0, 6.2832); g.fill();
    }
    /* 几颗岩点：尺寸 6~15cm，颜色沿用原版那套岩点色 */
    const pal = ['#c9553e', '#d99339', '#3d938a', '#5a76b8', '#9a6cb8', '#c2b143'];
    for (let i = 0; i < 14; i++) {
      const px = (.16 + Math.random() * 2.1) * PX;
      const py = (.2 + Math.random() * 1.9) * PX;
      const r = (.03 + Math.random() * .045) * PX;
      const col = pal[(Math.random() * pal.length) | 0];
      g.save();
      g.translate(px, py);
      g.rotate(Math.random() * 6.28);
      g.fillStyle = 'rgba(6,8,11,.42)';
      g.beginPath(); g.ellipse(0, r * .30, r * 1.12, r * 1.02, 0, 0, 6.2832); g.fill();
      g.fillStyle = col;
      g.beginPath();
      const nn = 9;
      for (let k = 0; k <= nn; k++) {
        const th = k / nn * 6.2832;
        const rr = r * (.78 + .30 * ((Math.sin(th * 3 + i) * .5 + .5)));
        k ? g.lineTo(Math.cos(th) * rr, Math.sin(th) * rr) : g.moveTo(Math.cos(th) * rr, Math.sin(th) * rr);
      }
      g.closePath(); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.20)'; g.lineWidth = Math.max(1, r * .12);
      g.beginPath(); g.arc(0, 0, r * .90, Math.PI * 1.10, Math.PI * 1.90); g.stroke();
      g.restore();
    }
    /* 路线胶带：两段斜贴的彩带 */
    for (let i = 0; i < 2; i++) {
      g.save();
      g.translate((.5 + i * 1.1) * PX, (.9 + i * .5) * PX);
      g.rotate(-.5 + i * .7);
      g.fillStyle = i ? 'rgba(232,196,92,.62)' : 'rgba(122,192,214,.55)';
      g.fillRect(-.22 * PX, -.018 * PX, .44 * PX, .036 * PX);
      g.restore();
    }
    /* 顶部一条暖色反光：灯带打到墙上的那一带 */
    const lg = g.createLinearGradient(0, 0, 0, S * .18);
    lg.addColorStop(0, 'rgba(255,232,196,.16)');
    lg.addColorStop(1, 'rgba(255,232,196,0)');
    g.fillStyle = lg; g.fillRect(0, 0, S, S * .18);
    /* 底部压暗，贴到地上不悬空 */
    const vg = g.createLinearGradient(0, 0, 0, S);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(.78, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.34)');
    g.fillStyle = vg; g.fillRect(0, 0, S, S);
    sideWallCanvas = cc;
  }
  const t = new THREE.CanvasTexture(sideWallCanvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.userData.shared = true;
  sideWallTex = t;
  return t;
}

/* ---------- 空中的镁粉颗粒：一个 Points，一次 draw call ---------- */
const DUST_N = 200;
const dustPos = new Float32Array(DUST_N * 3);
const dustVel = new Float32Array(DUST_N * 3);
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
/* 圆形的柔光点：不贴图的话 Points 是硬边方块，近了就是一片白方片 */
const dustSprite = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(32, 32, 0, 32, 32, 31);
  rg.addColorStop(0, 'rgba(255,252,246,1)');
  rg.addColorStop(.45, 'rgba(255,245,230,.55)');
  rg.addColorStop(1, 'rgba(255,240,220,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
const dustMat = new THREE.PointsMaterial({
  map: dustSprite, color: 0xfff1d9, size: 0.04, transparent: true, opacity: .26,
  blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true
});
const dust = new THREE.Points(dustGeo, dustMat);
dust.frustumCulled = false;
dust.visible = false;
scene.add(dust);
let dustBox = { w: 12, h: 12 };
let dustT = 0;

function seedDust(w) {
  dustBox.w = w.width; dustBox.h = w.height;
  for (let i = 0; i < DUST_N; i++) {
    dustPos[i * 3] = Math.random() * w.width;
    dustPos[i * 3 + 1] = Math.random() * w.height;
    dustPos[i * 3 + 2] = 2.2 + Math.random() * 3.0;
    dustVel[i * 3] = (Math.random() - .5) * .05;
    dustVel[i * 3 + 1] = .02 + Math.random() * .07;
    dustVel[i * 3 + 2] = (Math.random() - .5) * .03;
  }
  dustGeo.attributes.position.needsUpdate = true;
  dust.visible = true;
}

function updateDust(dt) {
  if (!dust.visible) return;
  dustT += dt;
  const { w, h } = dustBox;
  for (let i = 0; i < DUST_N; i++) {
    const ix = i * 3;
    dustPos[ix] += (dustVel[ix] + Math.sin(dustT * .7 + i) * .03) * dt;
    dustPos[ix + 1] += dustVel[ix + 1] * dt;
    dustPos[ix + 2] += dustVel[ix + 2] * dt;
    if (dustPos[ix + 1] > h) { dustPos[ix + 1] = 0; dustPos[ix] = Math.random() * w; }
    if (dustPos[ix] < 0) dustPos[ix] += w;
    if (dustPos[ix] > w) dustPos[ix] -= w;
    if (dustPos[ix + 2] < 2.1) dustPos[ix + 2] = 2.1 + Math.random() * .3;
    if (dustPos[ix + 2] > 5.2) dustPos[ix + 2] = 5.0;
  }
  dustGeo.attributes.position.needsUpdate = true;
}

/* 3D 背景板：CLIMB_ART 里没有照片时，原来只剩一块纯深灰，房间外就是黑洞。
   这里按存档环境画一张暮色山景（渐变色带 + 两层山脊 + 霾带 + 少数星点），
   和 2.5D 那片天的调子一致。每个环境只画一次，缓存着。 */
const backdropCache = {};

/* 岩馆大厅背景：顶棚灯槽 + 远墙 + 地垫。
   原来是拿一张山景/别家岩馆的照片当背景板，透视和这块墙完全对不上，
   一转视角就露出“两块空间拼在一起”的怪感。这里改成程序画的一间屋子。 */
function makeGymBackdrop() {
  const W = 1024, H2 = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H2;
  const g = c.getContext('2d');
  /* 顶棚 */
  const ceil = g.createLinearGradient(0, 0, 0, H2 * 0.52);
  ceil.addColorStop(0, '#1a2029');
  ceil.addColorStop(.55, '#232a32');
  ceil.addColorStop(1, '#2d343d');
  g.fillStyle = ceil; g.fillRect(0, 0, W, H2 * 0.55);
  /* 顶棚桁架：几条横向暗梁，带一点点上亮下暗 */
  for (let i = 0; i < 4; i++) {
    const y = 22 + i * 46 + i * i * 5;
    const hgt = 6 + i * 3;
    g.fillStyle = 'rgba(8,10,13,.85)';
    g.fillRect(0, y, W, hgt);
    g.fillStyle = 'rgba(148,160,176,.10)';
    g.fillRect(0, y, W, 1);
  }
  /* 灯槽：远小近大，越靠下越宽 */
  for (let i = 0; i < 3; i++) {
    const y = 96 + i * 52;
    const len = 150 + i * 66;
    const cx2 = W * (0.30 + i * 0.19);
    const grd = g.createLinearGradient(0, y, 0, y + 12 + i * 5);
    grd.addColorStop(0, 'rgba(255,236,198,.30)');
    grd.addColorStop(.5, 'rgba(255,232,190,.14)');
    grd.addColorStop(1, 'rgba(255,226,180,0)');
    g.fillStyle = grd;
    g.fillRect(cx2 - len / 2, y, len, 12 + i * 5);
    g.fillStyle = 'rgba(255,246,226,' + (0.90 - i * 0.10).toFixed(2) + ')';
    g.fillRect(cx2 - len * 0.46, y, len * 0.92, 3 + i * 0.6);
  }
  /* 远墙：一层深灰的板墙，带竖向板缝 */
  const wall = g.createLinearGradient(0, H2 * 0.5, 0, H2 * 0.86);
  wall.addColorStop(0, '#3b4351');
  wall.addColorStop(1, '#2b323c');
  g.fillStyle = wall; g.fillRect(0, H2 * 0.5, W, H2 * 0.36);
  g.strokeStyle = 'rgba(8,10,13,.55)'; g.lineWidth = 2;
  for (let x = 0; x < W; x += 74) { g.beginPath(); g.moveTo(x, H2 * 0.5); g.lineTo(x, H2 * 0.86); g.stroke(); }
  /* 远墙上的一道暖光：灯照到墙面的那块亮，房间才有纵深 */
  const glow = g.createRadialGradient(W * 0.46, H2 * 0.62, 20, W * 0.46, H2 * 0.62, W * 0.42);
  glow.addColorStop(0, 'rgba(255,214,158,.20)');
  glow.addColorStop(1, 'rgba(255,200,140,0)');
  g.fillStyle = glow; g.fillRect(0, H2 * 0.44, W, H2 * 0.48);
  /* 远墙上的岩点：只是一片暗暗的色斑，够读出「那边还有一面墙」 */
  const bpal = ['#7d4136', '#8a6432', '#37635e', '#41547e', '#6a4a80', '#867a34'];
  for (let i = 0; i < 74; i++) {
    const px = Math.random() * W;
    const py = H2 * (0.52 + Math.random() * 0.30);
    const r = 4 + Math.random() * 7;
    g.fillStyle = 'rgba(0,0,0,.30)';
    g.beginPath(); g.ellipse(px + 1.2, py + r * .35, r * 1.05, r * .55, 0, 0, 6.2832); g.fill();
    g.fillStyle = bpal[(Math.random() * bpal.length) | 0];
    g.globalAlpha = .52;
    g.beginPath(); g.arc(px, py, r, 0, 6.2832); g.fill();
    g.globalAlpha = 1;
    g.fillStyle = 'rgba(255,255,255,.08)';
    g.beginPath(); g.arc(px - r * .28, py - r * .30, r * .48, 0, 6.2832); g.fill();
  }
  /* 灯带打到墙上的三道光柱：远墙不只一块平色，纵向有明暗 */
  for (let i = 0; i < 3; i++) {
    const lx = W * (0.22 + i * 0.28);
    const lg2 = g.createLinearGradient(lx, H2 * 0.46, lx, H2 * 0.86);
    lg2.addColorStop(0, 'rgba(255,226,182,.17)');
    lg2.addColorStop(.55, 'rgba(255,220,175,.08)');
    lg2.addColorStop(1, 'rgba(255,214,166,0)');
    g.fillStyle = lg2;
    g.fillRect(lx - 26, H2 * 0.46, 52, H2 * 0.42);
  }
  /* 地垫 */
  const floor = g.createLinearGradient(0, H2 * 0.84, 0, H2);
  floor.addColorStop(0, '#3b424c');
  floor.addColorStop(1, '#272c34');
  g.fillStyle = floor; g.fillRect(0, H2 * 0.84, W, H2 * 0.16);
  g.fillStyle = 'rgba(150,168,188,.09)';
  g.fillRect(0, H2 * 0.84, W, 2);
  /* 地垫上一道灯带的反射：地面不是一块死板 */
  const refl = g.createLinearGradient(0, H2 * 0.85, 0, H2);
  refl.addColorStop(0, 'rgba(255,226,186,.10)');
  refl.addColorStop(.45, 'rgba(255,226,186,.03)');
  refl.addColorStop(1, 'rgba(255,226,186,0)');
  g.fillStyle = refl; g.fillRect(W * 0.18, H2 * 0.85, W * 0.64, H2 * 0.15);
  /* 暗角：边缘压暗，中间亮 */
  const vig = g.createRadialGradient(W * 0.5, H2 * 0.52, H2 * 0.18, W * 0.5, H2 * 0.52, W * 0.66);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,.26)');
  g.fillStyle = vig; g.fillRect(0, 0, W, H2);
  return c;
}

/* ---------- 天球贴图（等距柱状）----------
   户外原来用的是 CLIMB_ART 里那张 2D 天空照片，贴在一块 360×220 的平面上，
   图上的太阳和山脊被拉得看不出形状；换一块天球之后，抬头是天顶、平视是地平线、
   脚下是远处的地面，绕一整圈都接得上（所有山脊频率取整数周期，接缝处不打架）。 */
const skyTexCache = {};
/* 天球的配色跟岩石是一套的：花岗岩配冷灰天，海崖配海雾，石灰岩洞是阴天，
   长裂缝/岩塔是落日，风口和湿岩是阴冷的湿天。null 表示用原来的暖色落日。 */
const SKY_COLS = {
  'out-1': null,
  'out-2': { top: '#1b2838', a: '#44576b', b: '#8593a0', c: '#b6c1c8', hor: '#d3dade', low: ['#cfd6d8', '#98a0a2', '#5b6165'], ridges: ['#9aa3ac', '#7b858e', '#5b656e', '#3d454d'], buttes: ['#8b9199', '#7d838b', '#6d747c', '#636a72', '#5a6169', '#525960', '#4a5158'], lit: '#a9b2ba', mist: '212,222,228', cloud: '214,222,230', sunA: 0.55 },
  'out-3': { top: '#132c40', a: '#3d6478', b: '#7fa2ae', c: '#b0c4c8', hor: '#d2dbdb', low: ['#b9c4c6', '#83999c', '#495c60'], ridges: ['#93a4aa', '#72858c', '#54666d', '#37464c'], buttes: ['#7d8a8c', '#71807f', '#64736f', '#5a6865', '#515f5c', '#485654', '#414e4c'], lit: '#a9b7b6', mist: '206,218,218', cloud: '218,226,228', sunA: 0.5 },
  'out-4': { top: '#5a6668', a: '#7d8a88', b: '#a5b0ac', c: '#c9cfc6', hor: '#e0e1d6', low: ['#cfccbf', '#a5a294', '#6f6f62'], ridges: ['#a8aca4', '#8d9189', '#717570', '#565a57'], buttes: ['#9a9e94', '#8d9187', '#80847b', '#757a71', '#6b7068', '#62675f', '#595e57'], lit: '#c3c7bb', mist: '226,226,215', cloud: '228,230,224', sunA: 0.35 },
  'out-5': { top: '#2a2230', a: '#5b4a4a', b: '#96776a', c: '#c99578', hor: '#e3b189', low: ['#e0bd9a', '#a8855f', '#5b4a3c'], ridges: ['#a09394', '#857878', '#6a5e60', '#463f42'], buttes: ['#8a766c', '#7a675e', '#6d5a4f', '#645046', '#5a463d', '#523f36', '#493830'], lit: '#cf9f80', mist: '236,198,166', cloud: '250,208,174', sunA: 0.9 },
  'out-6': { top: '#22304a', a: '#4f5168', b: '#93706b', c: '#c98d70', hor: '#ecb489', low: ['#efc39a', '#b58a63', '#6a513c'], ridges: ['#a3908f', '#877475', '#6c5b5c', '#473c3d'], buttes: ['#a07862', '#8f6a57', '#7d5c4c', '#6f5143', '#64493c', '#5a4136', '#503a30'], lit: '#dda67f', mist: '240,190,155', cloud: '255,214,180', sunA: 0.95 },
  'out-7': { top: '#14232f', a: '#39505f', b: '#6a818c', c: '#9fb2b7', hor: '#c5d1d2', low: ['#c8d2d2', '#93a2a3', '#57666a'], ridges: ['#96a4a9', '#78868c', '#5a676d', '#3d474d'], buttes: ['#879598', '#7a888b', '#6d7b7e', '#626f72', '#586467', '#4f5b5e', '#475356'], lit: '#aebbbd', mist: '206,218,220', cloud: '216,224,228', sunA: 0.45 },
  'out-8': { top: '#1a2324', a: '#38494a', b: '#62746f', c: '#8d9c93', hor: '#adb9ae', low: ['#b3bdb2', '#87938b', '#4d5750'], ridges: ['#8b9791', '#717d78', '#57635f', '#3b4441'], buttes: ['#78837e', '#6c7772', '#606b66', '#56605c', '#4d5652', '#454d49', '#3d4541'], lit: '#9fac9f', mist: '196,208,198', cloud: '204,214,208', sunA: 0.3 }
};
function rockSky(w) { return SKY_COLS[w.id] || null; }

/* 各关岩石的贴图后处理滤镜（去饱和/明度），null 表示保留原样 */
const ROCK_FILTER = {
  'out-1': null,
  'out-2': 'saturate(0.26) brightness(1.12) contrast(1.10)',
  'out-3': 'saturate(0.30) brightness(1.02) contrast(1.08)',
  'out-4': 'saturate(0.14) brightness(2.10) contrast(0.94)',
  'out-5': 'saturate(0.72) brightness(1.00) contrast(1.06)',
  'out-6': 'saturate(1.00) brightness(1.06) contrast(1.04)',
  'out-7': 'saturate(0.24) brightness(1.04) contrast(1.06)',
  'out-8': 'saturate(0.40) brightness(0.90) contrast(1.10)',
};
function rockFilter(w) { return ROCK_FILTER[w.id] || null; }

function makeSkyDomeTex(env, P0) {
  const ckey = env + (P0 ? ':' + (P0.top || '') : '');
  if (skyTexCache[ckey]) return skyTexCache[ckey];
  const night = env !== 'outdoor';
  const W = 2048, H2 = 1024, HZ = H2 * 0.5;
  const c = document.createElement('canvas');
  c.width = W; c.height = H2;
  const g = c.getContext('2d');

  /* 天空：顶部 -> 地平线 */
  const sky = g.createLinearGradient(0, 0, 0, HZ);
  if (night) {
    sky.addColorStop(0.00, '#04060b');
    sky.addColorStop(0.36, '#0a111d');
    sky.addColorStop(0.68, '#152437');
    sky.addColorStop(0.90, '#233a52');
    sky.addColorStop(1.00, '#33526d');
  } else if (P0) {
    sky.addColorStop(0.00, P0.top);
    sky.addColorStop(0.32, P0.a);
    sky.addColorStop(0.58, P0.b);
    sky.addColorStop(0.78, P0.c);
    sky.addColorStop(0.92, P0.hor);
    sky.addColorStop(1.00, P0.hor);
  } else {
    sky.addColorStop(0.00, '#1d2b44');
    sky.addColorStop(0.32, '#41536f');
    sky.addColorStop(0.58, '#7b7488');
    sky.addColorStop(0.78, '#bd8b78');
    sky.addColorStop(0.92, '#e8b58c');
    sky.addColorStop(1.00, '#f7d5ad');
  }
  g.fillStyle = sky; g.fillRect(0, 0, W, HZ);

  /* 脚下：地平线以下，被地面遮住大半，绕视角时露出来的部分要和地面同色系 */
  const low = g.createLinearGradient(0, HZ, 0, H2);
  if (night) { low.addColorStop(0, '#34506a'); low.addColorStop(0.07, '#22374a'); low.addColorStop(0.30, '#16232f'); low.addColorStop(1, '#080b10'); }
  else if (P0 && P0.low) { low.addColorStop(0, P0.low[0]); low.addColorStop(0.10, P0.low[1]); low.addColorStop(0.42, P0.low[1]); low.addColorStop(1, P0.low[2]); }
  else { low.addColorStop(0, '#e6c4a2'); low.addColorStop(0.06, '#c3a37c'); low.addColorStop(0.16, '#a68d6e'); low.addColorStop(0.42, '#86735c'); low.addColorStop(1, '#5c503f'); }
  g.fillStyle = low; g.fillRect(0, HZ, W, H2 - HZ);

  /* 星 / 云 */
  if (night) {
    for (let i = 0; i < 900; i++) {
      const y = Math.pow(Math.random(), 1.35) * HZ * 0.94;
      const a = 0.10 + Math.random() * 0.66 * (1 - y / HZ * 0.55);
      g.fillStyle = 'rgba(226,236,255,' + a.toFixed(3) + ')';
      const r = Math.random() < 0.90 ? 1 : 1.8;
      g.beginPath(); g.arc(Math.random() * W, y, r * 0.7, 0, 6.2832); g.fill();
    }
    /* 银河：一条横贯的淡带（沿经度方向，首尾接得上） */
    for (let i = 0; i < 3; i++) {
      const hy = HZ * (0.30 + i * 0.05);
      const grd = g.createLinearGradient(0, hy - 90, 0, hy + 90);
      grd.addColorStop(0, 'rgba(160,182,232,0)');
      grd.addColorStop(0.5, 'rgba(176,196,240,' + (0.040 - i * 0.008).toFixed(3) + ')');
      grd.addColorStop(1, 'rgba(160,182,232,0)');
      g.fillStyle = grd; g.fillRect(0, hy - 90, W, 180);
    }
    /* 月亮 + 月晕 */
    const mx = W * 0.20, my = HZ * 0.52, mr = 30;
    const mg = g.createRadialGradient(mx, my, mr * 0.9, mx, my, mr * 8);
    mg.addColorStop(0, 'rgba(214,228,255,.28)');
    mg.addColorStop(0.3, 'rgba(190,210,250,.09)');
    mg.addColorStop(1, 'rgba(180,200,245,0)');
    g.fillStyle = mg; g.fillRect(0, 0, W, HZ);
    g.fillStyle = '#eff4ff';
    g.beginPath(); g.arc(mx, my, mr, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(196,206,226,.40)';
    g.beginPath(); g.arc(mx - 9, my - 7, 7, 0, 6.2832); g.fill();
    g.beginPath(); g.arc(mx + 8, my + 9, 4.5, 0, 6.2832); g.fill();
  } else {
    /* 云：一团一团的，不是一排细线。靠近地平线的地方按纬度拉宽，
       否则等距柱状图一压，圆团就被挤成一条横线。 */
    for (let i = 0; i < 20; i++) {
      /* 贴图上方靠近球极，等距柱状图在那里被横向压成一条竖丝 —— 云不带去那里，
         画面上方那几根「飘在天上的黑线」就是云被压细的结果 */
      const cy = H2 * (0.24 + Math.random() * 0.30);
      const lat = (0.5 - cy / H2) * Math.PI;
      const stretch = Math.min(6, 1 / Math.max(0.17, Math.cos(lat)));
      const cx0 = Math.random() * W;
      const baseR = 14 + Math.random() * 30;
      const cc = cy > H2 * 0.30 ? ((P0 && P0.cloud) || '255,206,166') : '206,216,238';
      const ca = 0.10 + Math.random() * 0.09;
      for (let j = 0; j < 6; j++) {
        const ox = (j - 2.5) * baseR * 1.25 * stretch;
        const oy = Math.sin(j * 1.7 + i) * baseR * 0.34;
        const r = baseR * (0.62 + Math.random() * 0.55);
        const qx = cx0 + ox, qy = cy + oy;
        const rg = g.createRadialGradient(qx, qy, 0, qx, qy, Math.max(2, r * stretch));
        rg.addColorStop(0, 'rgba(' + cc + ',' + (ca * 0.85).toFixed(3) + ')');
        rg.addColorStop(0.55, 'rgba(' + cc + ',' + (ca * 0.40).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(' + cc + ',0)');
        g.fillStyle = rg;
        g.beginPath();
        g.ellipse(qx, qy, r * stretch, r * 0.72, 0, 0, 6.2832);
        g.fill();
      }
    }
    g.globalAlpha = 1;
    /* 太阳：低垂在地平线上方，三层光晕 */
    const sx = W * 0.63, sy = HZ - H2 * 0.055;
    const halo = g.createRadialGradient(sx, sy, 4, sx, sy, W * 0.20);
    const sunA = (P0 && P0.sunA != null) ? P0.sunA : 1;
    halo.addColorStop(0, 'rgba(255,248,220,' + (0.95 * sunA).toFixed(2) + ')');
    halo.addColorStop(0.06, 'rgba(255,232,182,' + (0.62 * sunA).toFixed(2) + ')');
    halo.addColorStop(0.20, 'rgba(255,198,136,' + (0.24 * sunA).toFixed(2) + ')');
    halo.addColorStop(0.50, 'rgba(242,164,112,' + (0.09 * sunA).toFixed(2) + ')');
    halo.addColorStop(1, 'rgba(220,140,100,0)');
    g.fillStyle = halo; g.fillRect(0, 0, W, HZ);
    g.fillStyle = 'rgba(255,253,240,' + (0.96 * sunA).toFixed(2) + ')';
    g.beginPath(); g.arc(sx, sy, 17, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(255,255,250,' + (0.50 * sunA).toFixed(2) + ')';
    g.beginPath(); g.arc(sx, sy, 30, 0, 6.2832); g.fill();
  }

  /* 山脊：三层，整数周期，绕一圈闭合 */
  const ridgePath = (amp, seed, freq) => {
    g.beginPath(); g.moveTo(0, HZ);
    for (let x = 0; x <= W; x += 3) {
      const u = x / W;
      const n = Math.sin(u * 6.2832 * 3 + seed) * 0.46
        + Math.sin(u * 6.2832 * 7 + seed * 1.7) * 0.28
        + Math.sin(u * 6.2832 * 13 + seed * 2.3) * 0.16
        + Math.sin(u * 6.2832 * 23 + seed * 3.1) * 0.10;
      g.lineTo(x, HZ - amp * (n * 0.5 + 0.5));
    }
    g.lineTo(W, HZ); g.closePath();
  };
  const ridges = night
    ? [[H2 * 0.052, 0.9, '#16243500', 0.90], [H2 * 0.040, 2.1, '#0e1723', 0.95], [H2 * 0.028, 4.4, '#060a11', 1]]
    : (P0 && P0.ridges
      ? [[H2 * 0.062, 0.7, P0.ridges[0], 0.40], [H2 * 0.050, 2.1, P0.ridges[1], 0.60], [H2 * 0.040, 4.4, P0.ridges[2], 0.84], [H2 * 0.030, 6.2, P0.ridges[3], 1]]
      : [[H2 * 0.062, 0.7, '#a2a8b8', 0.40], [H2 * 0.050, 2.1, '#7e8598', 0.60], [H2 * 0.040, 4.4, '#575f73', 0.84], [H2 * 0.030, 6.2, '#343a49', 1]]);
  for (const [amp, seed, col, alpha] of ridges) {
    g.globalAlpha = alpha;
    ridgePath(amp, seed, 0);
    g.fillStyle = col; g.fill();
    g.globalAlpha = 1;
  }

  /* 夜间地平线柔化：天空渐变末端和地面渐变起始色本来是两个色值，
     直接相接会在山脚留一条偏硬的亮边，远看像贴片。这里压一层厚雾把接缝吃掉。 */
  if (night) {
    const band = g.createLinearGradient(0, HZ - 74, 0, HZ + 44);
    band.addColorStop(0.00, 'rgba(58,88,116,0)');
    band.addColorStop(0.42, 'rgba(62,94,122,0.26)');
    band.addColorStop(0.56, 'rgba(70,104,132,0.40)');
    band.addColorStop(0.74, 'rgba(52,74,94,0.20)');
    band.addColorStop(1.00, 'rgba(30,44,58,0)');
    g.fillStyle = band; g.fillRect(0, HZ - 74, W, 118);
    /* 谷底再留一点冷光，让地平线不是一刀切 */
    const gl = g.createLinearGradient(0, HZ - 6, 0, HZ + 30);
    gl.addColorStop(0, 'rgba(96,132,164,0.18)');
    gl.addColorStop(1, 'rgba(96,132,164,0)');
    g.fillStyle = gl; g.fillRect(0, HZ - 6, W, 36);
  }

  /* 地平线上的台地 / 岩塔：背景要有「石头」的形，不能只剩几条软波浪。
     全部画在缝合线以外，绕一圈接得上。 */
  if (!night) {
    const butte = (u, wt, wb, hgt, col, alpha) => {
      const x = u * W, baseY = HZ + 1;
      g.globalAlpha = alpha; g.fillStyle = col;
      g.beginPath();
      g.moveTo(x - wb / 2, baseY);
      g.lineTo(x - wt / 2 - wb * 0.05, baseY - hgt * 0.52);
      g.lineTo(x - wt / 2, baseY - hgt);
      g.lineTo(x + wt / 2, baseY - hgt);
      g.lineTo(x + wt / 2 + wb * 0.05, baseY - hgt * 0.52);
      g.lineTo(x + wb / 2, baseY);
      g.closePath(); g.fill();
      /* 迎光的一侧略亮：岩塔才有体积，不是一块剪影 */
      g.globalAlpha = alpha * 0.5; g.fillStyle = (P0 && P0.lit) || '#c9a68a';
      g.beginPath();
      g.moveTo(x + wt / 2, baseY - hgt);
      g.lineTo(x + wt / 2 + wb * 0.05, baseY - hgt * 0.52);
      g.lineTo(x + wb / 2, baseY);
      g.lineTo(x + wb / 2 - wb * 0.10, baseY);
      g.closePath(); g.fill();
      g.globalAlpha = 1;
    };
    const BC = (P0 && P0.buttes) || ['#8a766c', '#7a675e', '#6d5a4f', '#645046', '#5a463d', '#523f36', '#493830'];
    const B = [
      [0.055, 56, 158, 92, BC[0], .50], [0.165, 34, 98, 60, BC[1], .58],
      [0.300, 74, 198, 108, BC[2], .66], [0.455, 46, 126, 76, BC[3], .72],
      [0.610, 28, 84, 52, BC[4], .78], [0.775, 62, 176, 96, BC[5], .84],
      [0.905, 40, 108, 66, BC[6], .88]
    ];
    for (const [u, wt, wb, hgt, col, a] of B) butte(u, wt, wb, hgt, col, a);
    /* 地平线薄雾：把岩塔的脚压进雾里，远近才分得开 */
    const hz = g.createLinearGradient(0, HZ - 46, 0, HZ + 6);
    const MC = (P0 && P0.mist) || '240,206,176';
    hz.addColorStop(0, 'rgba(' + MC + ',0)');
    hz.addColorStop(1, 'rgba(' + MC + ',.42)');
    g.fillStyle = hz; g.fillRect(0, HZ - 46, W, 52);
  }

  /* 最前一层山脊上的林线 + （夜里）谷底灯火 */
  if (night) {
    for (let i = 0; i < 70; i++) {
      const px = Math.random() * W;
      const a = 0.24 + Math.random() * 0.5;
      g.fillStyle = 'rgba(255,206,138,' + a.toFixed(3) + ')';
      g.beginPath(); g.arc(px, HZ + 2 + Math.random() * 16, 0.9 + Math.random() * 1.4, 0, 6.2832); g.fill();
    }
  } else {
    /* 远景林线：v0.20 压淡。远处那排小三角是「画」的，一浓就跟 3D 的树、
       远山不是一家；留一层淡淡的、贴着色板最亮那档的剪影就够了 */
    const treeCol = (P0 && P0.ridges) ? P0.ridges[2] : '#3d454d';
    g.globalAlpha = .30;
    g.fillStyle = treeCol;
    for (let i = 0; i < 190; i++) {
      const u = Math.random();
      const n = Math.sin(u * 6.2832 * 3 + 6.2) * 0.46
        + Math.sin(u * 6.2832 * 7 + 6.2 * 1.7) * 0.28
        + Math.sin(u * 6.2832 * 13 + 6.2 * 2.3) * 0.16
        + Math.sin(u * 6.2832 * 23 + 6.2 * 3.1) * 0.10;
      const y = HZ - H2 * 0.030 * (n * 0.5 + 0.5) + 2;
      const hgt = 4 + Math.random() * 8, wid = hgt * 0.44;
      g.beginPath(); g.moveTo(u * W, y - hgt); g.lineTo(u * W + wid, y + 2); g.lineTo(u * W - wid, y + 2);
      g.closePath(); g.fill();
    }
    g.globalAlpha = 1;
    /* 飞鸟 */
    g.strokeStyle = 'rgba(36,34,38,.50)';
    g.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const bx = Math.random() * W, by = H2 * (0.16 + Math.random() * 0.24), s = 4 + Math.random() * 5;
      g.beginPath();
      g.moveTo(bx - s, by + s * .30);
      g.quadraticCurveTo(bx - s * .45, by - s * .34, bx, by + s * .06);
      g.quadraticCurveTo(bx + s * .45, by - s * .34, bx + s, by + s * .30);
      g.stroke();
    }
  }

  /* 地平线雾带：把山、天、地缝在一起 */
  const haze = g.createLinearGradient(0, HZ - H2 * 0.018, 0, HZ + H2 * 0.018);
  if (night) { haze.addColorStop(0, 'rgba(60,92,124,0)'); haze.addColorStop(0.5, 'rgba(74,108,142,.20)'); haze.addColorStop(1, 'rgba(40,62,84,.10)'); }
  else { haze.addColorStop(0, 'rgba(248,214,178,0)'); haze.addColorStop(0.5, 'rgba(248,214,178,.46)'); haze.addColorStop(1, 'rgba(226,196,166,.34)'); }
  g.fillStyle = haze; g.fillRect(0, HZ - H2 * 0.018, W, H2 * 0.036);

  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.userData.shared = true;
  skyTexCache[ckey] = t;
  return t;
}

function makeBackdrop(env) {
  if (backdropCache[env]) return backdropCache[env];
  if (env === 'indoor') return (backdropCache.indoor = makeGymBackdrop());
  const c = env === 'outdoor' ? makeOutdoorBackdrop() : makeNightBackdrop();
  backdropCache[env] = c;
  return c;
}

/* ---------- 户外：黄昏山谷 ----------
   以前 outdoor 只有「天空渐变 + 两条很淡的山脊 + 一层灰霾」，一块岩壁孤零零挂在
   一片蓝灰色里。这里按真实黄昏分层：天光 -> 云 -> 太阳 -> 四层山脊（越近越暗越实）
   -> 树线 -> 谷底雾 -> 飞鸟。层数多、对比低，读起来才有纵深，而不是一张背景图。 */
function makeOutdoorBackdrop() {
  const W = 1536, H2 = 768;
  const c = document.createElement('canvas');
  c.width = W; c.height = H2;
  const g = c.getContext('2d');

  /* 天空：紫蓝 -> 玫瑰 -> 暖橙 -> 地平线奶白 */
  const sky = g.createLinearGradient(0, 0, 0, H2 * 0.86);
  sky.addColorStop(0.00, '#232f47');
  sky.addColorStop(0.26, '#43546f');
  sky.addColorStop(0.46, '#7a7286');
  sky.addColorStop(0.62, '#b98a78');
  sky.addColorStop(0.76, '#e0ab82');
  sky.addColorStop(0.88, '#f4cfa6');
  sky.addColorStop(1.00, '#f9dcbd');
  g.fillStyle = sky; g.fillRect(0, 0, W, H2);

  /* 高空稀薄云：横向拉长的椭圆，越靠下越暖 */
  for (let i = 0; i < 26; i++) {
    const cy = H2 * (0.10 + Math.random() * 0.42);
    const cx = Math.random() * W;
    const rx = 60 + Math.random() * 210;
    const ry = 3 + Math.random() * 7;
    const warm = cy / H2;
    g.globalAlpha = 0.05 + Math.random() * 0.07;
    g.fillStyle = warm > 0.34 ? 'rgba(255,214,178,1)' : 'rgba(206,216,236,1)';
    g.beginPath(); g.ellipse(cx, cy, rx, ry, (Math.random() - .5) * .06, 0, 6.2832); g.fill();
  }
  g.globalAlpha = 1;

  /* 太阳：低垂在右后方，三层光晕 + 亮核 */
  const sx = W * 0.70, sy = H2 * 0.615;
  const halo = g.createRadialGradient(sx, sy, 6, sx, sy, W * 0.30);
  halo.addColorStop(0, 'rgba(255,246,214,.95)');
  halo.addColorStop(0.05, 'rgba(255,232,180,.70)');
  halo.addColorStop(0.18, 'rgba(255,196,132,.26)');
  halo.addColorStop(0.46, 'rgba(240,160,110,.10)');
  halo.addColorStop(1, 'rgba(220,140,100,0)');
  g.fillStyle = halo; g.fillRect(0, 0, W, H2);
  g.fillStyle = 'rgba(255,252,236,.95)';
  g.beginPath(); g.arc(sx, sy, 15, 0, 6.2832); g.fill();
  g.fillStyle = 'rgba(255,255,248,.55)';
  g.beginPath(); g.arc(sx, sy, 26, 0, 6.2832); g.fill();

  /* 四层山脊：远 -> 近，颜色越来越暗、越来越实 */
  const ridge = (base, amp, color, seed, alpha) => {
    g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(0, H2);
    for (let x = 0; x <= W; x += 4) {
      const n = Math.sin((x + seed) * .0041) * .46
        + Math.sin((x + seed) * .0129 + 1.7) * .28
        + Math.sin((x + seed) * .0301 + 0.4) * .16
        + Math.sin((x + seed) * .0061 + 3.1) * .10;
      g.lineTo(x, base - amp * (n * .5 + .5));
    }
    g.lineTo(W, H2); g.closePath();
    g.fillStyle = color; g.fill();
    g.globalAlpha = 1;
  };
  ridge(H2 * 0.615, 118, '#9aa4b4', 17, 0.62);
  ridge(H2 * 0.680, 96, '#6f7d90', 213, 0.82);
  ridge(H2 * 0.745, 74, '#455061', 511, 0.94);
  ridge(H2 * 0.815, 52, '#2b3442', 733, 1);

  /* 最前一层山脊上的针叶林剪影：一墙小三角，让山有「林线」而不是一条光边 */
  g.fillStyle = '#1b2430';
  for (let i = 0; i < 240; i++) {
    const x = Math.random() * W;
    const y = H2 * 0.815 - 52 * ((Math.sin((x + 733) * .0041) * .46 + Math.sin((x + 733) * .0129 + 1.7) * .28 + Math.sin((x + 733) * .0301 + 0.4) * .16 + Math.sin((x + 733) * .0061 + 3.1) * .10) * .5 + .5) + 2;
    const hgt = 5 + Math.random() * 13;
    const wid = hgt * 0.34;
    g.beginPath(); g.moveTo(x, y - hgt); g.lineTo(x + wid, y + 2); g.lineTo(x - wid, y + 2); g.closePath(); g.fill();
  }

  /* 谷底雾：横向一条，把山脚和近景地面连起来 */
  const fog = g.createLinearGradient(0, H2 * 0.72, 0, H2);
  fog.addColorStop(0, 'rgba(246,214,182,0)');
  fog.addColorStop(0.34, 'rgba(246,214,182,.30)');
  fog.addColorStop(0.66, 'rgba(232,196,168,.20)');
  fog.addColorStop(1, 'rgba(150,124,106,.34)');
  g.fillStyle = fog; g.fillRect(0, H2 * 0.72, W, H2 * 0.28);

  /* 飞鸟：小的 V 形笔画，只在天空里 */
  g.strokeStyle = 'rgba(36,34,38,.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const bx = W * (0.16 + Math.random() * 0.62);
    const by = H2 * (0.14 + Math.random() * 0.26);
    const s = 4 + Math.random() * 5;
    g.beginPath();
    g.moveTo(bx - s, by + s * .30);
    g.quadraticCurveTo(bx - s * .45, by - s * .34, bx, by + s * .06);
    g.quadraticCurveTo(bx + s * .45, by - s * .34, bx + s, by + s * .30);
    g.stroke();
  }
  return c;
}

/* ---------- 无尽：深夜山谷 ----------
   原来只有一层深蓝渐变 + 一百来颗方点。这里补银河带、分大小和亮度的星、
   一圈月晕、三层几乎全黑的山脊，还有谷底一小簇灯火 —— 夜里才有「远处还有地方」的感觉。 */
function makeNightBackdrop() {
  const W = 1536, H2 = 768;
  const c = document.createElement('canvas');
  c.width = W; c.height = H2;
  const g = c.getContext('2d');

  const sky = g.createLinearGradient(0, 0, 0, H2 * 0.88);
  sky.addColorStop(0.00, '#05070d');
  sky.addColorStop(0.34, '#0b1220');
  sky.addColorStop(0.62, '#16233a');
  sky.addColorStop(0.82, '#243a55');
  sky.addColorStop(1.00, '#33506b');
  g.fillStyle = sky; g.fillRect(0, 0, W, H2);

  /* 银河：几条斜向的极淡宽带，叠一点颗粒感 */
  g.save();
  g.translate(W * 0.5, H2 * 0.34);
  g.rotate(-0.42);
  for (let i = 0; i < 5; i++) {
    const bw = 60 + i * 46;
    const grd = g.createLinearGradient(0, -bw, 0, bw);
    grd.addColorStop(0, 'rgba(150,172,224,0)');
    grd.addColorStop(0.5, 'rgba(168,188,232,' + (0.045 - i * 0.006).toFixed(3) + ')');
    grd.addColorStop(1, 'rgba(150,172,224,0)');
    g.fillStyle = grd;
    g.fillRect(-W * 0.9, -bw, W * 1.8, bw * 2);
  }
  /* 银河里的密集暗星 */
  for (let i = 0; i < 420; i++) {
    const px = (Math.random() - .5) * W * 1.6;
    const py = (Math.random() - .5) * 190;
    g.fillStyle = 'rgba(214,226,255,' + (0.04 + Math.random() * 0.13).toFixed(3) + ')';
    g.fillRect(px, py, 1.2, 1.2);
  }
  g.restore();

  /* 星：大小、亮度都分层；最亮的几颗带十字光 */
  for (let i = 0; i < 260; i++) {
    const px = Math.random() * W, py = Math.random() * H2 * 0.62;
    const t = Math.random();
    const r = t < 0.86 ? 1 : (t < 0.97 ? 1.7 : 2.4);
    g.fillStyle = 'rgba(232,240,255,' + (0.22 + Math.random() * 0.62).toFixed(3) + ')';
    g.beginPath(); g.arc(px, py, r * .62, 0, 6.2832); g.fill();
    if (t > 0.985) {
      g.strokeStyle = 'rgba(220,232,255,.30)';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(px - 7, py); g.lineTo(px + 7, py); g.stroke();
      g.beginPath(); g.moveTo(px, py - 7); g.lineTo(px, py + 7); g.stroke();
    }
  }

  /* 月亮：左上一枚，外圈月晕 + 一点表面暗斑 */
  const mx = W * 0.22, my = H2 * 0.20, mr = 26;
  const moonGlow = g.createRadialGradient(mx, my, mr * 0.9, mx, my, mr * 7);
  moonGlow.addColorStop(0, 'rgba(214,228,255,.30)');
  moonGlow.addColorStop(0.30, 'rgba(190,210,250,.10)');
  moonGlow.addColorStop(1, 'rgba(180,200,245,0)');
  g.fillStyle = moonGlow; g.fillRect(0, 0, W, H2);
  g.fillStyle = '#eef3ff';
  g.beginPath(); g.arc(mx, my, mr, 0, 6.2832); g.fill();
  g.fillStyle = 'rgba(196,206,226,.42)';
  g.beginPath(); g.arc(mx - 8, my - 6, 6, 0, 6.2832); g.fill();
  g.beginPath(); g.arc(mx + 7, my + 8, 4, 0, 6.2832); g.fill();

  /* 三层山脊，几乎全黑 */
  const ridge = (base, amp, color, seed, alpha) => {
    g.globalAlpha = alpha;
    g.beginPath(); g.moveTo(0, H2);
    for (let x = 0; x <= W; x += 4) {
      const n = Math.sin((x + seed) * .0047) * .46
        + Math.sin((x + seed) * .0137 + 1.2) * .28
        + Math.sin((x + seed) * .0313 + 2.6) * .16
        + Math.sin((x + seed) * .0067 + 0.9) * .10;
      g.lineTo(x, base - amp * (n * .5 + .5));
    }
    g.lineTo(W, H2); g.closePath();
    g.fillStyle = color; g.fill();
    g.globalAlpha = 1;
  };
  ridge(H2 * 0.700, 104, '#101a27', 61, 0.9);
  ridge(H2 * 0.775, 78, '#0a111b', 421, 0.96);
  ridge(H2 * 0.845, 54, '#05090f', 897, 1);

  /* 谷底灯火：一小簇一小簇暖点，越靠下越亮 */
  for (let i = 0; i < 46; i++) {
    const px = W * (0.08 + Math.random() * 0.84);
    const py = H2 * (0.845 + Math.random() * 0.10);
    const a = 0.30 + Math.random() * 0.55;
    g.fillStyle = 'rgba(255,206,138,' + a.toFixed(3) + ')';
    g.beginPath(); g.arc(px, py, 0.9 + Math.random() * 1.3, 0, 6.2832); g.fill();
  }

  /* 底部薄雾：让夜空和地面接在一起 */
  const fog = g.createLinearGradient(0, H2 * 0.78, 0, H2);
  fog.addColorStop(0, 'rgba(90,120,150,0)');
  fog.addColorStop(0.55, 'rgba(90,120,150,.16)');
  fog.addColorStop(1, 'rgba(60,80,104,.30)');
  g.fillStyle = fog; g.fillRect(0, H2 * 0.78, W, H2 * 0.22);
  return c;
}

/* 换关时把上一张岩壁的几何体、材质、贴图全部还给 GPU。
   以前只 dispose 了 geometry，材质上的 CanvasTexture 一直留在显存里：
   实测连续换 10 关会多攒 53 张贴图、16MB 堆——手机上玩久了就是卡和崩。
   dispose 本身幂等，共享材质被多次调用也不会出问题。 */
function disposeMaterial(m) {
  if (!m) return;
  for (const k in m) {
    const v = m[k];
    if (v && v.isTexture && !(v.userData && v.userData.shared)) v.dispose();
  }
  if (m.dispose) m.dispose();
}
function disposeObject(o) {
  if (o.geometry) o.geometry.dispose();
  if (o.material) {
    if (Array.isArray(o.material)) o.material.forEach(disposeMaterial);
    else disposeMaterial(o.material);
  }
  const kids = o.children;
  if (kids) for (let i = 0; i < kids.length; i++) disposeObject(kids[i]);
}

/* ---------- 室内墙面重绘 ----------
   烘焙出来的是“竖纹木条 + 满墙等距螺丝”，远看像一排木栅栏，岩馆的墙不长这样。
   这里在烘焙图上重画：涂装胶合板、横向板缝、稀疏 T 型螺母、镁粉手印。
   颜色取岩馆最常见的浅木／米色，跟原来的暖调一致，只是把“栅栏感”拿掉。 */
function repaintGymWall(cv, w) {
  const g = cv.getContext('2d');
  const W = cv.width, H = cv.height;
  const px = W / w.width, py = H / w.height;
  g.clearRect(0, 0, W, H);
  /* 底色：浅色涂装板，上亮下略暗，中间一圈灯光的暖调 */
  const base = g.createLinearGradient(0, 0, 0, H);
  base.addColorStop(0, '#cbb79b');
  base.addColorStop(0.42, '#d6c3a6');
  base.addColorStop(1, '#b7a084');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  const glow = g.createRadialGradient(W * 0.5, H * 0.62, W * 0.05, W * 0.5, H * 0.62, W * 0.62);
  glow.addColorStop(0, 'rgba(255,232,196,.16)');
  glow.addColorStop(1, 'rgba(255,226,186,0)');
  g.fillStyle = glow; g.fillRect(0, 0, W, H);
  /* 木纹：横向拉长、极淡的丝流，不是一根根竖条 */
  for (let i = 0; i < 5200; i++) {
    const y0 = Math.random() * H, x0 = Math.random() * W;
    const len = (0.05 + Math.random() * 0.22) * px;
    const a = 0.006 + Math.random() * 0.013;
    g.strokeStyle = (Math.random() < 0.45 ? 'rgba(122,98,72,' : 'rgba(255,248,236,') + a.toFixed(3) + ')';
    g.lineWidth = 0.5 + Math.random() * 1.3;
    g.beginPath(); g.moveTo(x0, y0);
    g.bezierCurveTo(x0 + len * .34, y0 + (Math.random() - .5) * 2.2,
      x0 + len * .68, y0 + (Math.random() - .5) * 2.2, x0 + len, y0);
    g.stroke();
  }
  /* 板缝：1.22m × 2.44m 的标准板，缝一条暗线 + 一条高光 */
  const seamV = (x) => {
    g.strokeStyle = 'rgba(52,40,28,.26)'; g.lineWidth = Math.max(1, px * 0.005);
    g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke();
    g.strokeStyle = 'rgba(255,248,236,.20)'; g.lineWidth = Math.max(1, px * 0.003);
    g.beginPath(); g.moveTo(x + Math.max(1, px * 0.005), 0); g.lineTo(x + Math.max(1, px * 0.005), H); g.stroke();
  };
  const seamH = (y) => {
    g.strokeStyle = 'rgba(52,40,28,.24)'; g.lineWidth = Math.max(1, py * 0.005);
    g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke();
    g.strokeStyle = 'rgba(255,248,236,.18)'; g.lineWidth = Math.max(1, py * 0.003);
    g.beginPath(); g.moveTo(0, y + Math.max(1, py * 0.005)); g.lineTo(W, y + Math.max(1, py * 0.005)); g.stroke();
  };
  for (let x = 1.22; x < w.width - 0.02; x += 1.22) seamV(x * px);
  for (let y = 2.44; y < w.height - 0.02; y += 2.44) seamH(y * py);
  /* 每张板一点点色差，整面墙才不是一张纯色塑料板 */
  const nC = Math.ceil(w.width / 1.22), nR = Math.ceil(w.height / 2.44);
  for (let i = 0; i < nC; i++) for (let j = 0; j < nR; j++) {
    const hv = ((i * 37 + j * 91) % 17) / 17;
    g.fillStyle = hv > 0.5 ? 'rgba(255,244,226,' + ((hv - 0.5) * 0.05).toFixed(3) + ')'
      : 'rgba(72,54,34,' + ((0.5 - hv) * 0.05).toFixed(3) + ')';
    g.fillRect(i * 1.22 * px, j * 2.44 * py, 1.22 * px, 2.44 * py);
  }
  /* T 型螺母：20cm 网格，拧着岩点的地方被岩点挡掉，剩下的小点只当质感 */
  const step = 0.2032;
  for (let y = step * 0.5; y < w.height; y += step) {
    for (let x = step * 0.5; x < w.width; x += step) {
      const X = x * px, Y = H - y * py;
      g.fillStyle = 'rgba(58,44,30,.30)';
      g.beginPath(); g.arc(X, Y, Math.max(1, px * 0.008), 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(255,250,240,.24)';
      g.beginPath(); g.arc(X - Math.max(0.6, px * 0.003), Y - Math.max(0.6, px * 0.004), Math.max(0.6, px * 0.0035), 0, 6.2832); g.fill();
    }
  }
  /* 镁粉手印：抓过的地方会留一片白，墙上才有“有人爬过”的痕迹 */
  for (let i = 0; i < 70; i++) {
    const X = Math.random() * W, Y = Math.random() * H;
    const r = (0.04 + Math.random() * 0.13) * px;
    const rg2 = g.createRadialGradient(X, Y, 0, X, Y, r);
    rg2.addColorStop(0, 'rgba(250,248,242,' + (0.05 + Math.random() * 0.07).toFixed(3) + ')');
    rg2.addColorStop(0.6, 'rgba(248,246,240,' + (0.04 + Math.random() * 0.05).toFixed(3) + ')');
    rg2.addColorStop(1, 'rgba(248,246,240,0)');
    g.fillStyle = rg2;
    g.beginPath(); g.ellipse(X, Y, r, r * (0.7 + Math.random() * 0.6), Math.random() * 3, 0, 6.2832); g.fill();
  }
  /* 边角压暗，墙面有体积 */
  const vig = g.createLinearGradient(0, 0, 0, H);
  vig.addColorStop(0, 'rgba(40,30,20,.16)');
  vig.addColorStop(0.18, 'rgba(40,30,20,0)');
  vig.addColorStop(0.86, 'rgba(40,30,20,0)');
  vig.addColorStop(1, 'rgba(40,30,20,.26)');
  g.fillStyle = vig; g.fillRect(0, 0, W, H);
}

/* 每种室外岩壁的岩石配色。砂岩暖褐、花岗岩冷灰、海崖潮灰蓝、石灰岩浅奶灰、
   长裂缝与岩塔偏红褐、风口与潮湿岩壁是冷调玄武/湿岩。
   wall 是给烘焙贴图乘的色调，其余是岩体/碎石/雾/太阳/半球光/天球。 */
const ROCK_PAL = {
  'out-1': { wall: 0xffffff, massA: 0x8a6547, massB: 0x77543c, rockA: 0x8a7159, rockB: 0x6a5c4c, screeA: 0x8c7964, screeB: 0x9a8874, screeC: 0x6b5e50, ground: 0xf4ddbe, fog: 0xe6c4a2, sun: 0xffe0b6, hemi: 0xa7bdd2, sky: 0xffffff, ridge1: 0x6f6a7d, ridge2: 0x565268 },
  'out-2': { wall: 0xdfe4e8, massA: 0x8d8e8a, massB: 0x71736c, rockA: 0x9a9b95, rockB: 0x6e716b, screeA: 0x8f918b, screeB: 0xa0a29c, screeC: 0x6c6f69, ground: 0xd7d8d2, fog: 0xdadfe2, sun: 0xfffbf2, hemi: 0xb6c7d8, sky: 0xd6e2ec, ridge1: 0x6d747c, ridge2: 0x565d66 },
  'out-3': { wall: 0xc9d1d5, massA: 0x6d7274, massB: 0x565c5f, rockA: 0x757b7e, rockB: 0x4f5659, screeA: 0x6f7578, screeB: 0x7e8588, screeC: 0x51585b, ground: 0xb8bec0, fog: 0xc4ced6, sun: 0xfff4e6, hemi: 0x9db8cd, sky: 0xc6dae8, ridge1: 0x5d6b78, ridge2: 0x495663 },
  'out-4': { wall: 0xe9e4d7, massA: 0xa29b8d, massB: 0x857e6e, rockA: 0x9f9686, rockB: 0x7c7464, screeA: 0x9a9282, screeB: 0xa8a090, screeC: 0x79715f, ground: 0xd8d2c3, fog: 0xc0c1b3, sun: 0xfff5e2, hemi: 0x93a0a0, sky: 0xaab5b4, ridge1: 0x6b6a63, ridge2: 0x555650 },
  'out-5': { wall: 0xe8d8c8, massA: 0x7c5b45, massB: 0x614431, rockA: 0x836851, rockB: 0x5d4a38, screeA: 0x7b6350, screeB: 0x8a7160, screeC: 0x5b4636, ground: 0xefd1b1, fog: 0xdbbea2, sun: 0xffdcb0, hemi: 0xa89a8a, sky: 0xf1dfc7, ridge1: 0x74594a, ridge2: 0x5b4538 },
  'out-6': { wall: 0xf0d9c8, massA: 0x996148, massB: 0x784933, rockA: 0x9b6a4f, rockB: 0x734b36, screeA: 0x94684f, screeB: 0xa3775c, screeC: 0x6c4630, ground: 0xf6d7bc, fog: 0xe7c7ab, sun: 0xffdbb6, hemi: 0xbaa08c, sky: 0xf7dfc5, ridge1: 0x8a6a58, ridge2: 0x6d5344 },
  'out-7': { wall: 0xd7dee2, massA: 0x75797a, massB: 0x5c6163, rockA: 0x81868a, rockB: 0x585f62, screeA: 0x767b7e, screeB: 0x858b8e, screeC: 0x545a5d, ground: 0xcdd5d9, fog: 0xcfd8de, sun: 0xf2f8ff, hemi: 0xa9c2d8, sky: 0xcfe0ec, ridge1: 0x63707d, ridge2: 0x4d5a66 },
  'out-8': { wall: 0xbcc4c2, massA: 0x59605d, massB: 0x454b48, rockA: 0x606864, rockB: 0x414845, screeA: 0x5c635f, screeB: 0x69716c, screeC: 0x3f4643, ground: 0xa9b3b0, fog: 0xb9c4c4, sun: 0xe8f2f6, hemi: 0x8fa6a8, sky: 0xb9c9cc, ridge1: 0x4e5b5d, ridge2: 0x3c4749 }
};
function rockPalette(w) {
  return ROCK_PAL[w.id] || ROCK_PAL['out-1'];
}

function buildWorld3D(w, forced) {
  for (let i = wallGroup.children.length - 1; i >= 0; i--) {
    const o = wallGroup.children[i];
    wallGroup.remove(o);
    disposeObject(o);
  }
  const hook = H();
  /* 贴图分辨率按岩壁实际宽度算：宽壁才不会被拉糊；
     同时卡住总像素——高壁上超 4096 就没法上传成一张贴图了 */
  const indoorW = w.env === 'indoor';
  const PAL = rockPalette(w);
  const TEXK = COARSE ? 0.72 : 1;
  const wantPx = Math.round(w.width * (indoorW ? 260 : 200) * TEXK);
  const capPx = Math.floor(4096 * w.width / w.height);
  /* 室内：墙上不再画岩点（岩点改真几何），贴图只留木板本身，所以可以多给点像素 */
  const bake = hook.bakeWall(Math.max(1024, Math.min(3584, wantPx, capPx)), indoorW ? { noHolds: true } : null);
  if (!bake) return false;

  /* 岩点凹口：把「手能抓的每个口子」在图上补一层接触阴影，形状跟缝一致（长条 + 斜角）。
     网格再密也抓不住 3cm 的细缝，这层阴影配合法线贴图负责把「凹」读出来。 */
  try {
    const bc = bake.canvas, bg2 = bc.getContext('2d');
    const sc2 = bc.width / w.width;
    for (const h of (indoorW ? [] : (w.holds || []))) {
      const L = Math.max(0.06, h.len || (h.w || 30) * 0.02);
      const r = Math.max(0.05, (h.w || 30) * 0.0017);
      const px = h.x * sc2;
      const py = bc.height / 2 - (h.y - w.height * 0.42) * sc2;
      /* 落影半径不再跟着岩点长度走：长条岩点原先影长 ≈ 岩点本身，被拉成一条横向拖尾像油渍。
         现在长度只吃 30% 权重，影子收成环着岩点的一圈，读作「洞口的一圈暗」 */
      const rx = Math.max(3, (L * 0.30 + r * 2.55) * sc2);
      const ry = Math.max(2.2, (r * 2.5 + L * 0.06) * sc2);
      bg2.save();
      bg2.translate(px, py);
      bg2.rotate(-(h.ang || 0));          /* 画布 y 朝下，角度反号 */
      bg2.scale(1, ry / rx);
      /* 接触阴影：以前压得太黑太硬（.60/.42/.14），岩点像贴了片带黑边的贴纸。
         压到 .46/.30/.09 并把半径放大，改成柔和的落影，配合更硬的法线读成「嵌进去」 */
      const rg = bg2.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
      rg.addColorStop(0, 'rgba(8,6,3,.46)');
      rg.addColorStop(.40, 'rgba(10,8,5,.29)');
      rg.addColorStop(.74, 'rgba(12,10,7,.09)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      bg2.fillStyle = rg;
      bg2.beginPath(); bg2.arc(0, 0, rx, 0, Math.PI * 2); bg2.fill();
      /* 槽口上缘一道磨亮的口沿（原来 .14 会绕成一整圈白边，看着像贴纸勾边，
         收到 .09 只剩受光的上缘一点反光） */
      bg2.beginPath();
      bg2.arc(0, 0, rx * 0.99, Math.PI * 1.06, Math.PI * 1.94);
      bg2.strokeStyle = 'rgba(232,214,184,.09)';
      bg2.lineWidth = Math.max(1, rx * 0.05);
      bg2.stroke();
      bg2.restore();
    }
  } catch (e) { }

  if (indoorW) { try { repaintGymWall(bake.canvas, w); } catch (e) { } }
  /* 室外：先把烘焙出来的砂岩底图按这关的岩石去色/调亮，再交给材质上色 */
  if (!indoorW) {
    const filt = rockFilter(w);
    if (filt) {
      try {
        const c0 = bake.canvas;
        const c1 = document.createElement('canvas');
        c1.width = c0.width; c1.height = c0.height;
        const cx = c1.getContext('2d');
        cx.filter = filt;
        cx.drawImage(c0, 0, 0);
        cx.filter = 'none';
        bake.canvas = c1;
      } catch (e) { }
    }
  }
  wallTex = new THREE.CanvasTexture(bake.canvas);
  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  state.world = w;
  state.depth = buildDepth(w, bake.worldW);

  const SEG_X = COARSE ? 190 : 250, SEG_Y = Math.max(96, Math.round(SEG_X * w.height / w.width));
  const geo = new THREE.PlaneGeometry(w.width, w.height, SEG_X, SEG_Y);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + w.width / 2;   /* 世界坐标 0..w */
    const y = pos.getY(i) + w.height / 2;
    pos.setXYZ(i, pos.getX(i), pos.getY(i), -depthAt(x, y));
  }
  geo.computeVertexNormals();
  geo.translate(0, 0, 0);

  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex, roughness: indoorW ? .88 : .95, metalness: 0,
    normalMap: buildNormalMap(state.depth, w.height / w.width),
    normalScale: new THREE.Vector2(indoorW ? 0.45 : 0.60, indoorW ? 0.45 : 0.60),
    side: THREE.FrontSide
  });
  if (!indoorW) wallMat.color.setHex(PAL.wall);   /* 同一张烘焙贴图换色调，花岗岩/石灰岩/湿岩各有各的石头色 */
  const mat = indoorW ? addGymDetail(wallMat) : addRockDetail(wallMat);
  wallMesh = new THREE.Mesh(geo, mat);
  wallMesh.position.set(w.width / 2, w.height / 2, 0);
  wallMesh.castShadow = false;   /* 一整面墙不需要给自己投影，阴影贴图那一遍省一整个 14 万顶点的绘制 */
  wallMesh.receiveShadow = true;
  wallGroup.add(wallMesh);
  if (indoorW) buildHoldField(w);

  /* 岩体厚度：背后一层壳 + 四边裙，侧面看是一块有厚度的岩体
     背壳看不见细节，用低精度网格，省一半三角形 */
  const T = 1.1;
  const bodyGeo = new THREE.PlaneGeometry(w.width, w.height, Math.max(24, SEG_X >> 2), Math.max(16, SEG_Y >> 2));
  const bp = bodyGeo.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const bx = bp.getX(i) + w.width / 2, by = bp.getY(i) + w.height / 2;
    bp.setZ(i, -depthAt(bx, by) - T);
  }
  bodyGeo.computeVertexNormals();
  /* 岩馆是包板做的，侧面露出的是整块胶合板的切口（浅木色），不是一块灰石头 */
  /* 岩壁本体只画朝外那一面（背面永远朝墙里，看不见，双面等于白算一遍）。
     四条裙边各有朝向，仍用双面材质单独画。 */
  const bodyMat = addRockDetail(new THREE.MeshStandardMaterial({
    color: w.env === 'indoor' ? 0x9a7b56 : 0x6f767c,
    roughness: 1, flatShading: true, side: THREE.FrontSide
  }));
  bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.copy(wallMesh.position);
  wallGroup.add(bodyMesh);

  /* 底边那条裙从下面看只有半球环境光（几乎全黑），
     给它的正面/背面颜色里掺一点岩壁自身的暖色，并加很轻的自发光，
     即使从低角度看见，也是一块处在阴影里的岩体侧面。 */
  const underMat = bodyMat.clone(); underMat.side = THREE.DoubleSide;
  if (underMat.emissive) {
    underMat.emissive.setHex(w.env === 'indoor' ? 0x1d1710 : 0x342a1e);
    underMat.emissiveIntensity = 1;
  }
  underMat.color.set(w.env === 'indoor' ? 0x6f5942 : 0x6a6456);
  const skirtOf = (pts, mat) => {
    const v = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      v.push(a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y, b.z - T);
      v.push(a.x, a.y, a.z, b.x, b.y, b.z - T, a.x, a.y, a.z - T);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat || bodyMat);
    m.position.copy(wallMesh.position);
    wallGroup.add(m);
  };
  const L = [], R = [], Tp = [], Bm = [];
  for (let y = 0; y <= w.height; y += 0.4) {
    L.push(new THREE.Vector3(-w.width / 2, y - w.height / 2, -depthAt(0, y)));
    R.push(new THREE.Vector3(w.width / 2, y - w.height / 2, -depthAt(w.width, y)));
  }
  for (let x = 0; x <= w.width; x += 0.4) {
    Tp.push(new THREE.Vector3(x - w.width / 2, w.height / 2, -depthAt(x, w.height)));
    Bm.push(new THREE.Vector3(x - w.width / 2, -w.height / 2, -depthAt(x, 0)));
  }
  skirtOf(L, underMat); skirtOf(R, underMat); skirtOf(Tp); skirtOf(Bm, underMat);

  /* 地面 / 地垫（碎石 vs 岩馆地垫，带贴图与贴墙阴影带） */
  const indoor = w.env === 'indoor';
  /* 户外换成黄昏：主光更低更暖，天光压下去一档，岩壁侧面才有逆光的红边 */
  /* 夜间（无尽/极限那一档）不是「白天的光调暗」，是换一套光：
     月亮从侧后方来、强度低、偏青蓝，半球光整体压下去 */
  const nightW = !indoor && w.env !== 'outdoor';
  CUR_NIGHT = nightW;
  sun.intensity = indoor ? 2.12 : (nightW ? 1.62 : 2.02);
  sun.color.set(indoor ? 0xfff1e2 : (nightW ? 0xb6d0f5 : 0xffe0b6));
  if (w.env === 'outdoor') { sun.color.setHex(PAL.sun); }
  if (!indoor && typeof hemi !== 'undefined' && hemi) { if (w.env === 'outdoor' && hemi.color) hemi.color.setHex(PAL.hemi); hemi.intensity = nightW ? 1.02 : 1.42; hemi.groundColor.setHex(nightW ? 0x121821 : 0x6d5844); if (hemi.color) hemi.color.setHex(nightW ? 0x3f6288 : 0xa7bdd2); }
  /* 地面原来只有 26m 深，绕到侧面看就是一块断在半空的板，后面直接露出天球，
     读成一道奶油色的墙。铺到 240m，接上远处大气雾，坡脚就真的连到地平线。 */
  const groundGeo = new THREE.PlaneGeometry(w.width * 4 + 170, 320, 40, 88);
  const gpos = groundGeo.attributes.position;
  for (let i = 0; i < gpos.count; i++) {
    const gx2 = gpos.getX(i), gy2 = gpos.getY(i);
    gpos.setZ(i, (Math.random() - .5) * (indoor ? 0.006 : 0.02) + (indoor ? 0 : -Math.abs(gx2) * 0.0006));
  }
  groundGeo.computeVertexNormals();
  /* 室外补一层距离雾：80m 内完全不动（岩壁近景不受影响），
     到 340m 处彻底融进天球的地平线颜色，缝就看不见了。室内不挂雾，馆里那块远墙本来就有压暗。 */
  if (indoor) {
    if (scene.fog) scene.fog = null;
  } else {
    const fogCol = w.env === 'outdoor' ? PAL.fog : 0x2c4560;
    scene.fog = new THREE.Fog(fogCol, 60, 300);
  }

  const groundMat = new THREE.MeshStandardMaterial({
    map: makeGroundTex(indoor), roughness: .99, metalness: 0, color: indoor ? 0xcdd2d7 : (nightW ? 0x7d8593 : PAL.ground)
  });
  if (groundMat.map) groundMat.map.repeat.set(Math.max(16, Math.round((w.width * 4 + 170) / 4)), 108);
  /* 海崖关（out-3）：脚下是海，不是沙地 */
  const SEA = !indoor && w.id === 'out-3';
  if (SEA) {
    groundMat.map = makeSeaTex();
    groundMat.map.repeat.set(18, 96);
    /* 没有环境贴图时纯深色水会读成一个黑洞：给一点天空色的自发光当“反射” */
    groundMat.color.setHex(nightW ? 0x27414d : 0x467b8a);
    groundMat.emissive = new THREE.Color(nightW ? 0x101f27 : 0x1d3d4a);
    groundMat.emissiveIntensity = 1;
    groundMat.roughness = .28;
    groundMat.metalness = .05;
  }
  groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(w.width / 2, -0.03, 145);
  groundMesh.receiveShadow = true;
  wallGroup.add(groundMesh);

  /* 墙脚接地阴影带：贴墙最暗、向外渐隐 */
  const aoMat = new THREE.MeshBasicMaterial({
    map: makeAOStripTex(),
    color: indoor ? 0x0a0d11 : 0x4a3b2e,
    transparent: true, opacity: indoor ? .62 : .30, depthWrite: false
  });
  const aoGeo = new THREE.PlaneGeometry(w.width * 1.02, 1.25, 1, 1);
  const aoMesh = new THREE.Mesh(aoGeo, aoMat);
  aoMesh.rotation.x = -Math.PI / 2;
  aoMesh.position.set(w.width / 2, 0.004, 0.62);
  wallGroup.add(aoMesh);


  /* 户外：脚边的巨石、草丛和远处的针叶树。
     不参与碰撞、不进玩法，只是让这块岩壁「站在一个地方」而不是悬在空中。 */
  if (!indoor) {
    /* 远山：真正的低多边形山体，不再只靠背后那张贴图 ——
       转到侧面也立得住。v0.20：把山从 175~270m 拉到 45~150m、加高加宽，
       最近的几道山脊正好从岩壁顶后面探出来，岩壁是「这道山脉的一截」，
       而不是悬在一片平地上；再远的交给雾，天际线才是石头，不是一张画。 */
    {
      const ridgeMat = new THREE.MeshStandardMaterial({ color: nightW ? 0x1d2430 : new THREE.Color(PAL.ridge1).multiplyScalar(.68), roughness: 1, flatShading: true });
      const ridgeMat2 = new THREE.MeshStandardMaterial({ color: nightW ? 0x141a22 : new THREE.Color(PAL.ridge2).multiplyScalar(.68), roughness: 1, flatShading: true });
      const RN = 12;
      /* ① 山脉顺着岩壁往山里延伸：一串大岩块从岩体背后往 -z 走、越来越矮，
            侧面看的时候，攀爬面只是这道山脊的前脸 —— 这是「墙和背景连起来」的关键，
            比在远处单独摆几座圆锥更像一整片地形。 */
      {
        /* 色调往雾里靠一档：脊是「远处的山」，不能比近景的岩壁还黑，
           否则侧看就是一块突兀的黑楔子 */
        const spineTint = nightW ? .34 : .40;
        const farTone = new THREE.Color(w.env === 'outdoor' ? PAL.fog : 0x2c4560);
        const spineBase = new THREE.Color(PAL.massA).lerp(farTone, spineTint);
        const spineBase2 = new THREE.Color(PAL.massB).lerp(farTone, spineTint + .06);
        const spineMat = addRockDetail(new THREE.MeshStandardMaterial({ color: spineBase, roughness: .99, flatShading: true }));
        const spineMat2 = addRockDetail(new THREE.MeshStandardMaterial({ color: spineBase2, roughness: .99, flatShading: true }));
        for (let si = 0; si < 9; si++) {
          const t = si / 8;
          const sp = new THREE.Mesh(rockBlob(0.16, 21.3 + si * 2.7), si % 2 ? spineMat2 : spineMat);
          sp.position.set(
            w.width / 2 + (Math.random() - .5) * (3 + t * 14),
            w.height * 0.20 * (1 - t * 0.5) + 0.6,
            -11 - t * 62
          );
          sp.scale.set(7.5 - t * 3.0, w.height * 0.26 * (1 - t * 0.55), 10 - t * 3.0);
          sp.rotation.set((Math.random() - .5) * .2, Math.random() * 6.28, 0);
          sp.matrixAutoUpdate = false; sp.updateMatrix();
          wallGroup.add(sp);
        }
      }
      /* ② 中远景山脊：比岩壁远一档，从墙顶后面露头 */
      for (let ri = 0; ri < RN; ri++) {
        const rr = 22 + Math.random() * 26, rh = 24 + Math.random() * 26;
        const rg = new THREE.ConeGeometry(rr, rh, 5 + (ri % 3), 1);
        const rp = rg.attributes.position;
        for (let k = 0; k < rp.count; k++) {
          rp.setX(k, rp.getX(k) * (0.82 + ((k * 31) % 13) / 22));
          rp.setZ(k, rp.getZ(k) * (0.82 + ((k * 47) % 11) / 20));
        }
        rg.computeVertexNormals();
        const rm = new THREE.Mesh(rg, ri % 2 ? ridgeMat2 : ridgeMat);
        rm.position.set(w.width / 2 + (ri / (RN - 1) - .5) * (w.width * 4.2) + (Math.random() - .5) * 40,
          rh / 2 - 4 - Math.random() * 3,
          120 + Math.random() * 80);
        rm.rotation.y = Math.random() * Math.PI;
        rm.scale.set(1 + Math.random() * .5, 1, 1 + Math.random() * .5);
        rm.matrixAutoUpdate = false; rm.updateMatrix();
        wallGroup.add(rm);
      }
      /* ③ 远处丘陵带（v0.20）：四周一圈低矮圆丘，把地平线从一条直线变成起伏的山影，
         左右两侧也有东西，不会只在岩壁正后方立一座山、两边空成一片沙 */
      const hillMat = new THREE.MeshStandardMaterial({ color: nightW ? 0x1b2431 : new THREE.Color(PAL.ridge2).multiplyScalar(.86), roughness: 1, flatShading: true });
      for (let hi = 0; hi < 14; hi++) {
        const ang = (hi / 14) * Math.PI * 2 + 0.3;
        /* 半径要大于「丘半径 × 缩放」，否则相机会钻进球里，看到一片平板的背面 */
        const rad = 165 + Math.random() * 70;
        const hh = 10 + Math.random() * 12;
        const hg = new THREE.ConeGeometry(34 + Math.random() * 24, hh, 6 + (hi % 3), 1);
        const hp = hg.attributes.position;
        for (let k = 0; k < hp.count; k++) {
          hp.setX(k, hp.getX(k) * (0.8 + ((k * 29) % 13) / 20));
          hp.setZ(k, hp.getZ(k) * (0.8 + ((k * 43) % 11) / 18));
        }
        hg.computeVertexNormals();
        const hm = new THREE.Mesh(hg, hillMat);
        hm.position.set(w.width / 2 + Math.sin(ang) * rad, hh / 2 - 3.6, Math.cos(ang) * rad - 8);
        hm.rotation.y = Math.random() * Math.PI;
        hm.scale.set(1.3 + Math.random() * .7, 1, 1.3 + Math.random() * .7);
        hm.matrixAutoUpdate = false; hm.updateMatrix();
        wallGroup.add(hm);
      }
    }
    const rockMat = addRockDetail(new THREE.MeshStandardMaterial({ color: PAL.rockA, roughness: .96, flatShading: true }));
    const rockMat2 = addRockDetail(new THREE.MeshStandardMaterial({ color: PAL.rockB, roughness: .98, flatShading: true }));
    const mossMat = new THREE.MeshStandardMaterial({ color: 0x4c5a3a, roughness: 1, flatShading: true });
    /* 底边那条裙已经换成暗部材质（暖褐 + 极轻自发光），
       低角度看是一块处在阴影里的岩体侧面，不再需要额外铺一层坡带 ——
       之前那条坡在近景里比地面亮一截，读成一条水泥坡道。 */

    /* 坡带上的碎石：小、贴地、不投影（投影会把坡面压成一块黑），串在坡上来回 */
    const screeMat = addRockDetail(new THREE.MeshStandardMaterial({ color: PAL.screeA, roughness: .95, flatShading: true }));
    const screeMat2 = new THREE.MeshStandardMaterial({ color: PAL.screeB, roughness: .93, flatShading: true });
    const screeMat3 = addRockDetail(new THREE.MeshStandardMaterial({ color: PAL.screeC, roughness: .98, flatShading: true }));
    const NSCR = Math.max(14, Math.round(w.width * 0.75));
    /* 碎石：原来每颗都新建几何体 + 独立 mesh，近景几十个 draw call；
       现在一个扰动过的二十面体 + 三桶 InstancedMesh，形状差异靠非均匀缩放和转角给 */
    {
      const base = new THREE.IcosahedronGeometry(1, 0);
      const bp = base.attributes.position;
      for (let k = 0; k < bp.count; k++) {
        bp.setXYZ(k,
          bp.getX(k) * (1.0 + ((k * 37) % 11) / 18),
          bp.getY(k) * (0.38 + ((k * 53) % 7) / 30),
          bp.getZ(k) * (1.0 + ((k * 71) % 13) / 21));
      }
      base.computeVertexNormals();
      const buckets = [[], [], []], gmats = [screeMat, screeMat2, screeMat3];
      for (let i = 0; i < NSCR; i++) {
        const sx = (i + 0.5) / NSCR * w.width + (Math.random() - .5) * 0.8;
        const sc = 0.10 + Math.random() * 0.19;
        const outward = 0.20 + Math.random() * 0.55;
        buckets[i % 4 === 0 ? 2 : (i % 3 === 0 ? 1 : 0)].push({
          x: sx, y: -0.02 + sc * 0.30, z: outward * 1.05,
          sx: sc * (0.85 + Math.random() * 0.35), sy: sc, sz: sc * (0.85 + Math.random() * 0.35),
          rx: Math.random() * .35, ry: Math.random() * 6.28, rz: Math.random() * .35
        });
      }
      const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
            _p = new THREE.Vector3(), _s = new THREE.Vector3();
      for (let b = 0; b < 3; b++) {
        const arr = buckets[b]; if (!arr.length) continue;
        const im = new THREE.InstancedMesh(base, gmats[b], arr.length);
        for (let i = 0; i < arr.length; i++) {
          const o = arr[i];
          _e.set(o.rx, o.ry, o.rz); _q.setFromEuler(_e);
          _p.set(o.x, o.y, o.z); _s.set(o.sx, o.sy, o.sz);
          _m4.compose(_p, _q, _s); im.setMatrixAt(i, _m4);
        }
        im.instanceMatrix.needsUpdate = true;
        im.receiveShadow = true;
        wallGroup.add(im);
      }
    }

    /* 墙根接地：岩壁在沙地上是「插进去的一块板」，交界一条生硬直线。
       ① 沿墙脚压一条纵向渐隐的暗带（假接触遮蔽）② 攀爬面这一侧再撒一层贴脚碎石，
       墙脚就落进地里了。两者都极便宜，不投影、不进 shadow map */
    {
      const cv = document.createElement('canvas');
      cv.width = 4; cv.height = 128;
      const g2 = cv.getContext('2d');
      const lg = g2.createLinearGradient(0, 128, 0, 0);
      lg.addColorStop(0, 'rgba(0,0,0,.66)');
      lg.addColorStop(.22, 'rgba(0,0,0,.34)');
      lg.addColorStop(.62, 'rgba(0,0,0,.10)');
      lg.addColorStop(1, 'rgba(0,0,0,0)');
      g2.fillStyle = lg; g2.fillRect(0, 0, 4, 128);
      const bt = new THREE.CanvasTexture(cv);
      bt.colorSpace = THREE.SRGBColorSpace;
      const band = new THREE.Mesh(
        new THREE.PlaneGeometry(w.width, 1.5),
        new THREE.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, side: THREE.DoubleSide })
      );
      band.position.set(w.width / 2, 0.75, -0.022);
      band.renderOrder = 1;
      wallGroup.add(band);

      const NB = 58;
      const bb = new THREE.IcosahedronGeometry(1, 0);
      const bpos = bb.attributes.position;
      for (let k = 0; k < bpos.count; k++) {
        bpos.setXYZ(k, bpos.getX(k) * (0.8 + ((k * 29) % 9) / 14),
          bpos.getY(k) * (0.34 + ((k * 41) % 7) / 26),
          bpos.getZ(k) * (0.8 + ((k * 61) % 11) / 16));
      }
      bb.computeVertexNormals();
      const im = new THREE.InstancedMesh(bb, screeMat2, NB);
      const m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), ee = new THREE.Euler(),
            pp = new THREE.Vector3(), ss = new THREE.Vector3();
      for (let i = 0; i < NB; i++) {
        const sc = 0.07 + Math.random() * 0.15;
        ee.set(Math.random() * .3, Math.random() * 6.28, Math.random() * .3);
        qq.setFromEuler(ee);
        pp.set((i + 0.5) / NB * w.width + (Math.random() - .5) * 0.9,
          -0.015 + sc * 0.26,
          -(0.05 + Math.random() * 0.62));
        ss.set(sc * (0.85 + Math.random() * .4), sc, sc * (0.85 + Math.random() * .4));
        m4.compose(pp, qq, ss); im.setMatrixAt(i, m4);
      }
      im.instanceMatrix.needsUpdate = true;
      im.receiveShadow = true;
      wallGroup.add(im);
    }

    for (let i = 0; i < 7; i++) {
      const sgn = i % 2 ? 1 : -1;
      const bx = sgn * (w.width / 2 + 0.6 + Math.random() * 2.6) + w.width / 2;
      const bz = 0.45 + Math.random() * 0.65;
      const sc = 0.16 + Math.random() * 0.22;
      const gg = new THREE.IcosahedronGeometry(sc, 0);
      const gp = gg.attributes.position;
      for (let k = 0; k < gp.count; k++) {
        gp.setXYZ(k, gp.getX(k) * (0.8 + Math.random() * .5), gp.getY(k) * (0.62 + Math.random() * .4), gp.getZ(k) * (0.8 + Math.random() * .5));
      }
      gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, i % 3 ? rockMat : rockMat2);
      m.position.set(bx, sc * 0.32, bz);
      m.rotation.set(Math.random() * .4, Math.random() * 6.28, Math.random() * .4);
      m.castShadow = true; m.receiveShadow = true;
      wallGroup.add(m);
      if (i % 2 === 0) {
        const moss = new THREE.Mesh(new THREE.IcosahedronGeometry(sc * 0.46, 0), mossMat);
        moss.position.set(bx + sc * 0.3, sc * 0.52, bz + sc * 0.22);
        moss.scale.set(1.2, 0.4, 1.2);
        wallGroup.add(moss);
      }
    }
    /* 草丛：几片交叉的窄三角，风一吹会动的是 2.5D 那边，这里只做剪影层 */
    const grassMat = new THREE.MeshStandardMaterial({ color: 0x5a6440, roughness: 1, side: THREE.DoubleSide, flatShading: true });
    /* 草丛：同一片交叉三角，16 株塞进一个 InstancedMesh（高度差异靠 y 缩放） */
    {
      const gg2 = new THREE.BufferGeometry();
      gg2.setAttribute('position', new THREE.Float32BufferAttribute([
        -0.055, 0, 0, 0.02, 1.0, 0, 0.075, 0, 0,
        0, 0, -0.05, 0, 0.86, 0.03, 0, 0, 0.06
      ], 3));
      gg2.computeVertexNormals();
      const im = new THREE.InstancedMesh(gg2, grassMat, 16);
      const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
            _p = new THREE.Vector3(), _s = new THREE.Vector3();
      for (let i = 0; i < 16; i++) {
        const sgn = i % 2 ? 1 : -1;
        const gx3 = w.width / 2 + sgn * (w.width / 2 + 0.3 + Math.random() * 4.2);
        const gz3 = 0.6 + Math.random() * 6.4;
        const hgt = 0.20 + Math.random() * 0.26;
        _e.set(0, Math.random() * 6.28, 0); _q.setFromEuler(_e);
        _p.set(gx3, 0.005, gz3);
        _s.set(0.9 + Math.random() * 0.3, hgt, 0.9 + Math.random() * 0.3);
        _m4.compose(_p, _q, _s); im.setMatrixAt(i, _m4);
      }
      im.instanceMatrix.needsUpdate = true;
      wallGroup.add(im);
    }
    /* 远处两棵针叶树：只在侧面，做一个高度参照 */
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2f26, roughness: 1 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x2a362f, roughness: 1, flatShading: true });
    {
      /* 树干 + 四层锥：两个 InstancedMesh 搞定。锥要窄高，
         之前半径 0.92、高 0.50 是「宽扁三角」，远看像路牌不像杉树。 */
      const NTR = 4, LAY = 4;
      const trunkGeo = new THREE.CylinderGeometry(0.048, 0.092, 0.60, 6);
      const coneGeo = new THREE.ConeGeometry(0.60, 1.02, 9);
      const imT = new THREE.InstancedMesh(trunkGeo, trunkMat, NTR);
      const imC = new THREE.InstancedMesh(coneGeo, leafMat, NTR * LAY);
      const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
            _p = new THREE.Vector3(), _s = new THREE.Vector3();
      let ci = 0;
      for (let i = 0; i < NTR; i++) {
        const sgn = i % 2 ? 1 : -1;
        const tx = w.width / 2 + sgn * (w.width / 2 + 2.4 + i * 1.25);
        const tz = 3.6 + i * 1.15;
        const th = 2.55 + Math.random() * 1.45;
        _e.set(0, 0, 0); _q.setFromEuler(_e);
        _p.set(tx, th * 0.155, tz); _s.set(1, th * 0.86, 1);
        _m4.compose(_p, _q, _s); imT.setMatrixAt(i, _m4);
        for (let k = 0; k < LAY; k++) {
          /* 四层锥从下往上收：半径差拉开、高度错开、每层错半个角，
             轮廓才有杉树那种锯齿边，而不是一个光滑的尖锥。 */
          _e.set(0, k * 0.38 + i * 0.7, 0); _q.setFromEuler(_e);
          _p.set(tx, th * (0.235 + k * 0.196), tz);
          const rr = 1 - k * 0.225;
          _s.set(rr, th * (0.72 - k * 0.075), rr);
          _m4.compose(_p, _q, _s); imC.setMatrixAt(ci++, _m4);
        }
      }
      imT.instanceMatrix.needsUpdate = true; imC.instanceMatrix.needsUpdate = true;
      wallGroup.add(imT); wallGroup.add(imC);
    }

    /* ─── 岩壁要「长在山里」：背后一大块岩体、两侧肩部、脚下乱石 ───
       之前从侧面看就是一块薄板立在空地上，边缘齐得像切过的木板。 */
    function rockBlob(amp, seed) {
      const g = new THREE.IcosahedronGeometry(1, 2);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        const n = 1 + amp * (Math.sin(x * 3.1 + seed) * 0.5 + Math.sin(y * 4.3 + seed * 1.7) * 0.32 + Math.sin(z * 2.7 + seed * 2.3) * 0.2)
                    + amp * 0.34 * Math.sin(x * 9.1 + y * 7.3 + z * 5.7 + seed * 3.3);
        p.setXYZ(i, x * n, y * n, z * n);
      }
      g.computeVertexNormals();
      return g;
    }
    const massMat = addRockDetail(new THREE.MeshStandardMaterial({ color: PAL.massA, roughness: .97, flatShading: true }));
    const massMat2 = addRockDetail(new THREE.MeshStandardMaterial({ color: PAL.massB, roughness: .98, flatShading: true }));

    /* 壁背后的主体岩块：全部压在 z<0，不挡抓点 */
    const MASS_D = 5.8, MASS_W = w.width + 2.4, MASS_H = w.height + 2.6;
    const bg = new THREE.BoxGeometry(MASS_W, MASS_H, MASS_D, 34, 46, 14);
    {
      const bp2 = bg.attributes.position, bn2 = bg.attributes.normal;
      for (let i = 0; i < bp2.count; i++) {
        const vx = bp2.getX(i), vy = bp2.getY(i), vz = bp2.getZ(i);
        if (vz > MASS_D / 2 - 0.001) continue;   /* 前脸保持平：它是贴墙那面 */
        const n1 = Math.sin(vx * 0.6 + vy * 1.1) * 0.44 + Math.sin(vy * 1.9 + vz * 1.3) * 0.24
                 + Math.sin(vx * 2.6 + vz * 1.9) * 0.16 + Math.sin(vx * 5.3 + vy * 4.1 + vz * 3.1) * 0.10
                 + Math.sin(vx * 11.7 + vy * 9.3 + vz * 7.7) * 0.05;
        const off = n1 * 0.42;
        bp2.setXYZ(i, vx + bn2.getX(i) * off, vy + bn2.getY(i) * off, vz + bn2.getZ(i) * off);
      }
      bg.computeVertexNormals();
    }
    const core = new THREE.Mesh(bg, massMat);
    core.position.set(w.width / 2, w.height * 0.5 + 0.10, -0.32 - MASS_D / 2);
    core.castShadow = true; core.receiveShadow = true;
    wallGroup.add(core);

    const foot = new THREE.Mesh(rockBlob(0.20, 4.4), massMat2);
    foot.position.set(w.width / 2, -0.48, -0.72);
    foot.scale.set(w.width * 0.5 + 0.75, 0.88, 1.62);
    foot.receiveShadow = true;
    wallGroup.add(foot);

    /* 两侧肩部：把薄板的左右边缘埋进岩体，转视角不再是一条直边 */
    for (const sgn of []) {
      const sh = new THREE.Mesh(rockBlob(0.17, 2.9 + sgn * 1.3), massMat2);
      sh.position.set(w.width / 2 + sgn * (w.width * 0.50 + 1.05), w.height * 0.22, -2.15);
      sh.scale.set(1.15, w.height * 0.40, 1.50);
      sh.castShadow = true; sh.receiveShadow = true;
      wallGroup.add(sh);
      /* 肩部顶上再压一块，轮廓才不是个规整的球 */
      const cap3 = new THREE.Mesh(rockBlob(0.22, 5.1 + sgn), massMat);
      cap3.position.set(w.width / 2 + sgn * (w.width * 0.45 + 0.95), w.height * 0.50, -1.95);
      cap3.scale.set(0.95, 0.85, 1.2);
      wallGroup.add(cap3);
    }

    /* 脚下乱石：比之前大、有投影，踩在地上的东西才不是贴纸 */
    for (let i = 0; i < 24; i++) {
      const side = i % 2 ? 1 : -1;
      const sc = 0.07 + Math.random() * 0.13;
      const rx = w.width / 2 + side * (2.1 + Math.random() * w.width * 0.55);
      const rz = 0.30 + Math.random() * 0.95;
      /* 人物正下方这一片留空，也不能往相机那一侧铺：脚前一颗 0.5m 的石头能挡掉半个屏幕 */
      if (Math.abs(rx - w.width / 2) < 1.95) continue;
      const b = new THREE.Mesh(rockBlob(0.24, i * 1.9), i % 3 ? rockMat : rockMat2);
      b.position.set(rx, sc * 0.34, rz);
      b.scale.set(sc * (1 + Math.random() * .5), sc * (0.55 + Math.random() * .4), sc * (1 + Math.random() * .5));
      b.rotation.set(Math.random() * .5, Math.random() * 6.28, Math.random() * .5);
      b.castShadow = true; b.receiveShadow = true;
      wallGroup.add(b);
    }

    /* 墙的左右边缘用一摞岩块包住：不然从侧面看就是一块切得笔直的板 */
    for (const sgn of []) {
      for (let k = 0; k < 9; k++) {
        const yy = 0.25 + (w.height - 0.6) * k / 8 + (Math.random() - .5) * 0.22;
        const rr = 0.48 + Math.random() * 0.46;
        const edge = new THREE.Mesh(rockBlob(0.26, k * 3.1 + sgn * 1.7 + yy), k % 2 ? massMat : massMat2);
        edge.position.set(
          w.width / 2 + sgn * (w.width * 0.5 + rr * 0.26 + Math.random() * 0.12),
          yy,
          -1.25 - Math.random() * 0.45
        );
        edge.scale.set(rr * 0.95, rr * (1.0 + Math.random() * .5), rr * 0.85);
        edge.rotation.set(Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28);
        edge.castShadow = true;
        wallGroup.add(edge);
      }
    }

    /* 转角：正面看是岩体绕过去的鼓包，侧面看正好盖住「一块薄板」的直边 */
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const yy = w.height * (0.16 + 0.30 * k) + (Math.random() - .5) * 0.5;
        const m3 = new THREE.Mesh(rockBlob(0.20, 3.4 + k * 2.7 + sgn * 1.9), k % 2 ? massMat : massMat2);
        m3.position.set(
          w.width / 2 + sgn * (w.width * 0.5 + 0.18),
          yy,
          -1.05
        );
        m3.scale.set(1.55 + Math.random() * 0.25, w.height * 0.20, 1.75);
        m3.rotation.set((Math.random() - .5) * .35, Math.random() * 6.28, (Math.random() - .5) * .35);
        m3.castShadow = true; m3.receiveShadow = true;
        wallGroup.add(m3);
      }
    }

    /* ─── 岩壁 ↔ 地形：墙脚和两端要「长进」地面里（v0.20）────────────
       之前墙是一块板立在平沙上：脚下一条直线、左右两端两刀切边，
       背后直接接一张画出来的远景，所以怎么看都突兀。现在补两样：
       ① 墙脚一整条低矮碎岩基，把墙根埋进地里（中间高、两端散）；
       ② 两端各一列扶壁，从墙端斜着落到地面再向外伸，墙成了山体的一截。 */
    {
      if (!indoor) {
        const apronMat = [massMat, massMat2, massMat];
        /* ① 墙脚岩基：一排被压扁的低岩，前缘只压到离墙 0.5m 的碎石带里，
              高度控制在膝盖以下 —— 再大就变成挡人的大石头了 */
        for (let i = 0; i < 7; i++) {
          const b2 = new THREE.Mesh(rockBlob(0.14, 7.3 + i * 1.7), apronMat[i % 3]);
          b2.position.set(w.width * ((i + 0.5) / 7), 0.02 + Math.random() * 0.03,
                          0.10 + Math.random() * 0.20);
          b2.scale.set(w.width * 0.11, 0.15 + Math.random() * 0.07, 0.30 + Math.random() * 0.12);
          b2.rotation.y = (Math.random() - .5) * .7;
          b2.castShadow = true; b2.receiveShadow = true;
          wallGroup.add(b2);
        }
        /* ② 扶壁：每侧三段，从墙端往外、往下，越往外越矮越散，末端落进地面 */
        for (const sgn of [-1, 1]) {
          for (let k = 0; k < 3; k++) {
            const bt = new THREE.Mesh(rockBlob(0.18, 11.2 + k * 2.3 + sgn * 0.7), apronMat[(k + 1) % 3]);
            bt.position.set(
              w.width / 2 + sgn * (w.width * 0.5 + 0.35 + k * 0.85),
              0.22 - k * 0.03 + Math.random() * 0.06,
              -0.25 + k * 0.22
            );
            bt.scale.set(0.90 - k * 0.18, 0.80 - k * 0.22, 1.15 - k * 0.18);
            bt.rotation.set((Math.random() - .5) * .2, Math.random() * 6.28, sgn * 0.15);
            bt.castShadow = true; bt.receiveShadow = true;
            wallGroup.add(bt);
          }
        }
        /* ③ 岩肩坡：墙的两端不再是「一刀切」的竖边，而是一段从墙面斜下来的岩坡，
              一路落到沙地上 —— 这是「岩壁长在地形里」最直接的读法 */
        for (const sgn of [-1, 1]) {
          for (let k = 0; k < 4; k++) {
            const t = k / 3;
            const sh2 = new THREE.Mesh(rockBlob(0.15, 31.7 + k * 1.9 + sgn * 1.1), k % 2 ? massMat2 : massMat);
            sh2.position.set(
              w.width / 2 + sgn * (w.width * 0.5 + 0.35 + t * 2.9),
              w.height * (0.30 - t * 0.255) + 0.30,
              -0.55 + t * 0.55
            );
            sh2.scale.set(2.35 - t * 0.95, w.height * (0.15 - t * 0.10) + 0.55, 1.95 - t * 0.55);
            sh2.rotation.set((Math.random() - .5) * .18, Math.random() * 6.28, sgn * 0.10);
            sh2.castShadow = true; sh2.receiveShadow = true;
            wallGroup.add(sh2);
          }
        }
      }
    }

    /* 岩体左右两侧各压一排大石：不填这一段，绕着看过去岩体就是一条笔直的竖切边 */
    for (const sgn of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const yy = w.height * (0.06 + 0.88 * k / 5) + (Math.random() - .5) * 0.34;
        const sc = 0.62 + Math.random() * 0.55;
        const m2 = new THREE.Mesh(rockBlob(0.22, k * 4.3 + sgn * 2.1), k % 2 ? massMat : massMat2);
        m2.position.set(
          w.width / 2 + sgn * (MASS_W / 2 - 0.30 + Math.random() * 0.22),
          yy,
          -0.95 - Math.random() * 1.55
        );
        m2.scale.set(sc * 1.18, sc * (0.85 + Math.random() * .55), sc * 1.30);
        m2.rotation.set((Math.random() - .5) * .7, Math.random() * 6.28, (Math.random() - .5) * .7);
        m2.castShadow = true; m2.receiveShadow = true;
        wallGroup.add(m2);
      }
    }

    /* 墙顶一道岩檐：绕着往上看，顶边不再是切齐的一条线 */
    const crest = new THREE.Mesh(rockBlob(0.16, 8.8), massMat);
    crest.position.set(w.width / 2, w.height * 0.985, -1.05);
    crest.scale.set(w.width * 0.5 + 0.35, 1.15, 1.75);
    crest.castShadow = true;
    wallGroup.add(crest);

    /* 墙脚乱石堆：把墙和地面接上，别让墙像插在地上的一块板 */
    for (let i = 0; i < 14; i++) {
      const tt = (i + 0.5) / 14;
      const bx2 = w.width * (tt * 0.98 + 0.01) + (Math.random() - .5) * 0.6;
      const sc2 = 0.26 + Math.random() * 0.34;
      const bl = new THREE.Mesh(rockBlob(0.22, 11 + i * 1.7), i % 2 ? massMat : massMat2);
      bl.position.set(bx2, sc2 * 0.30 - 0.10, -0.18 - Math.random() * 0.55);
      bl.scale.set(sc2 * (1.1 + Math.random() * .5), sc2 * (0.52 + Math.random() * .30), sc2 * (1.0 + Math.random() * .4));
      bl.rotation.set(Math.random() * .5, Math.random() * 6.28, Math.random() * .5);
      bl.castShadow = true; bl.receiveShadow = true;
      wallGroup.add(bl);
    }

    /* 远处另一座岩塔：从侧面看过去有「山」的层次，不是一大片空天 */
    const farMat = new THREE.MeshBasicMaterial({ color: PAL.rockA, fog: false });
    for (let i = 0; i < 3; i++) {
      const t = new THREE.Mesh(rockBlob(0.18, 7.3 + i * 2.1), farMat);
      t.position.set(w.width / 2 + (i - 1) * (w.width * 0.9 + 6), 6 + i * 2.4, -38 - i * 16);
      t.scale.set(11 + i * 4, 15 + i * 6, 11 + i * 4);
      wallGroup.add(t);
    }
  }

  /* 室内：补两面侧墙 + 一条顶部框，转视角时不会看见「悬空一张板」
     房间比岩壁每侧再宽出 RM：环绕半径 6.2m，房间太窄相机会被甩到墙外（一片全黑） */
  if (indoor) {
    const RM = 3.4, roomL = -RM, roomR = w.width + RM, roomD = 18, roomZ = 8;
    /* 侧墙换成带板缝、木纹、胶点和胶带的板墙贴图：环绕视角时房间才有边界 */
    const sTex = sideWallTexOf();
    sTex.repeat.set(roomD / 2.44, (w.height * 1.15) / 2.44);
    const sideMat = new THREE.MeshStandardMaterial({ map: sTex, roughness: .96, side: THREE.DoubleSide, emissive: 0x171c24, emissiveIntensity: 1 });
    const wainMat = new THREE.MeshStandardMaterial({ color: 0x2f353d, roughness: 1, side: THREE.DoubleSide });
    for (const sx of [roomL, roomR]) {
      const sg = new THREE.PlaneGeometry(roomD, w.height * 1.15);
      const sm = new THREE.Mesh(sg, sideMat);
      sm.rotation.y = Math.PI / 2;
      sm.position.set(sx, w.height * 0.5, roomZ);
      sm.receiveShadow = true;
      wallGroup.add(sm);
      /* 侧墙也有一条踢脚：整面墙不会是一整块死黑 */
      const wain = new THREE.Mesh(new THREE.PlaneGeometry(roomD, 1.0), wainMat);
      wain.rotation.y = Math.PI / 2;
      wain.position.set(sx + (sx === roomL ? .03 : -.03), 0.5, roomZ);
      wallGroup.add(wain);
    }
    const capGeo = new THREE.PlaneGeometry(w.width + RM * 2, roomD);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x2b3037, roughness: 1, side: THREE.DoubleSide });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(w.width / 2, w.height * 1.02, roomZ);
    wallGroup.add(cap);
    /* 墙脚踢脚线（岩馆墙板都有这一条） */
    const kbGeo = new THREE.BoxGeometry(w.width, 0.52, 0.24);
    const kbMat = new THREE.MeshStandardMaterial({ color: 0x323940, roughness: .95 });
    const kb = new THREE.Mesh(kbGeo, kbMat);
    kb.position.set(w.width / 2, 0.26, 0.12);
    kb.castShadow = true; kb.receiveShadow = true;
    wallGroup.add(kb);

    /* 岩壁左右两根立柱 + 顶帽：把这块墙「装进」岩馆里。
       之前两侧直接看到背景板的最外圈（一片压黑的深灰），墙像是悬在半空的板子。 */
    for (const sgn of [-1, 1]) {
      const postMat = new THREE.MeshStandardMaterial({ color: 0x3b424b, roughness: .92 });
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.44, w.height * 1.08, 1.2), postMat);
      post.position.set(w.width / 2 + sgn * (w.width / 2 + 0.36), w.height * 0.54, 0.42);
      post.castShadow = true; post.receiveShadow = true;
      wallGroup.add(post);
      const capMat = new THREE.MeshStandardMaterial({ color: 0x565e66, roughness: .88 });
      const cap2 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.13, 1.34), capMat);
      cap2.position.set(post.position.x, w.height * 1.06, 0.42);
      wallGroup.add(cap2);
    }

    /* 两侧高窗：暮色天光 + 远山剪影，转视角时房间才「有窗外」 */
    const winTex = new THREE.CanvasTexture(makeWindowTex());
    winTex.colorSpace = THREE.SRGBColorSpace;
    winTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const winMat = /* 窗原来是一整块没压暗的天光，15m 宽的高窗在环绕视角里变成两大片青绿三角，
       抢过岩壁；收小、压暗，只当房间背后的光源 */
    new THREE.MeshBasicMaterial({ map: winTex, fog: false, side: THREE.DoubleSide, color: 0x8d9aa9 });
    const winW = 6.5, winH = w.height * 0.34;
    for (const sx of [roomL, roomR]) {
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), winMat);
      wm.rotation.y = Math.PI / 2;
      wm.position.set(sx + (sx === roomL ? .06 : -.06), w.height * 0.70, 7.4);
      wallGroup.add(wm);
    }

    /* 顶棚灯条 + 两盏无阴影点光：让壁面有从上往下的明暗层次 */
    const lightMat = new THREE.MeshBasicMaterial({ color: 0xfff3de, fog: false });
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0x1b1f24, roughness: .9 });
    for (const lz of [3.2, 6.2, 9.2]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w.width * 0.60, 0.07, 0.26), lightMat);
      bar.position.set(w.width / 2, w.height * 1.02 - 0.30, lz);
      wallGroup.add(bar);
      const shade = new THREE.Mesh(new THREE.BoxGeometry(w.width * 0.64, 0.10, 0.40), shadeMat);
      shade.position.set(w.width / 2, w.height * 1.02 - 0.22, lz);
      wallGroup.add(shade);
    }
    for (const fl of [[0.22, 0.28, 2.0, 5.0, 5.5], [0.78, 0.28, 2.0, 5.0, 5.5]]) {
      const pf = new THREE.PointLight(0xffe8cc, 5.2, 16, 2);
      pf.position.set(w.width * fl[0], fl[2], fl[4]);
      wallGroup.add(pf);
    }
    for (const fx of [0.28, 0.72]) {
      const pl = new THREE.PointLight(0xffe6c4, 14, 24, 2);
      pl.position.set(w.width * fx, w.height * 0.94, 4.6);
      wallGroup.add(pl);
    }

    /* 地面光池：灯下的暖色落光，地垫不再是一块均匀的灰 */
    const poolCv = document.createElement('canvas');
    poolCv.width = 256; poolCv.height = 128;
    const pg2 = poolCv.getContext('2d');
    const prg = pg2.createRadialGradient(128, 64, 4, 128, 64, 124);
    prg.addColorStop(0, 'rgba(255,226,182,.55)');
    prg.addColorStop(.45, 'rgba(255,214,164,.20)');
    prg.addColorStop(1, 'rgba(255,200,150,0)');
    pg2.fillStyle = prg; pg2.fillRect(0, 0, 256, 128);
    const poolTex = new THREE.CanvasTexture(poolCv);
    poolTex.colorSpace = THREE.SRGBColorSpace;
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(w.width * 1.8, 13),
      new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .52, fog: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(w.width / 2, 0.012, 4.2);
    wallGroup.add(pool);

    /* ─── 把「一块墙」变成「一个馆」：摔跤垫、地上道具、钢架射灯 ───
       原来岩壁下面就是一大片空地板，转视角只有墙和地，读成一块板子立在空场里。 */
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x333b43, roughness: .58, metalness: .42 });
    const matCv = document.createElement('canvas');
    matCv.width = matCv.height = 128;
    const mg2 = matCv.getContext('2d');
    mg2.fillStyle = '#2b3540'; mg2.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 3200; i++) {
      const v = Math.random();
      mg2.fillStyle = v > .5 ? 'rgba(255,255,255,' + (0.018 + Math.random() * 0.05).toFixed(3) + ')'
                             : 'rgba(0,0,0,' + (0.03 + Math.random() * 0.09).toFixed(3) + ')';
      mg2.fillRect(Math.random() * 128, Math.random() * 128, 1 + Math.random() * 1.6, 1 + Math.random() * 1.4);
    }
    const matTex = new THREE.CanvasTexture(matCv);
    matTex.wrapS = matTex.wrapT = THREE.RepeatWrapping;
    matTex.repeat.set(2.2, 1.7);
    matTex.colorSpace = THREE.SRGBColorSpace;
    const matMat = new THREE.MeshStandardMaterial({ map: matTex, color: 0xffffff, roughness: .99 });
    const matTopMat = new THREE.MeshStandardMaterial({ map: matTex, color: 0x9aa6b2, roughness: .97 });

    /* 摔跤垫：贴墙一排，接缝错开 */
    for (let i = 0; i < 3; i++) {
      const mw = 1.85, md = 1.35, mx = 0.55 + i * (mw + 0.04);
      if (mx + mw > w.width - 0.35) break;
      const m = new THREE.Mesh(new THREE.BoxGeometry(mw, 0.15, md), matMat);
      m.position.set(mx + mw / 2, 0.075, 0.42 + md / 2);
      m.castShadow = true; m.receiveShadow = true;
      wallGroup.add(m);
      const mt = new THREE.Mesh(new THREE.BoxGeometry(mw - 0.06, 0.028, md - 0.06), matTopMat);
      mt.position.set(m.position.x, 0.158, m.position.z);
      wallGroup.add(mt);
    }

    /* 地上：粉袋桶、刷子杯、水壶、盘起来的绳 */
    const gearMat = new THREE.MeshStandardMaterial({ color: 0xe4e7e9, roughness: .72 });
    const gearDark = new THREE.MeshStandardMaterial({ color: 0x3d4a56, roughness: .84 });
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xb8552f, roughness: .93 });
    const chalkBucket = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.145, 0.30, 14), gearMat);
    chalkBucket.position.set(1.05, 0.15, 1.62); chalkBucket.castShadow = true; wallGroup.add(chalkBucket);
    const bucketRim = new THREE.Mesh(new THREE.TorusGeometry(0.168, 0.018, 6, 16), gearDark);
    bucketRim.rotation.x = Math.PI / 2; bucketRim.position.set(1.05, 0.30, 1.62); wallGroup.add(bucketRim);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.36, 12), gearDark);
    cup.position.set(1.46, 0.18, 1.80); cup.castShadow = true; wallGroup.add(cup);
    for (let i = 0; i < 3; i++) {
      const hdy = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.013, 0.40, 6), new THREE.MeshStandardMaterial({ color: 0xc9ae86, roughness: .9 }));
      hdy.position.set(1.46 + Math.cos(i * 2.1) * 0.035, 0.40, 1.80 + Math.sin(i * 2.1) * 0.035);
      hdy.rotation.z = Math.cos(i * 2.1) * 0.22; hdy.rotation.x = Math.sin(i * 2.1) * 0.22;
      wallGroup.add(hdy);
    }
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.23, 12), new THREE.MeshStandardMaterial({ color: 0x2f6f8f, roughness: .5, metalness: .1 }));
    bottle.position.set(1.78, 0.115, 1.60); bottle.castShadow = true; wallGroup.add(bottle);
    const bottleCap = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.05, 10), gearDark);
    bottleCap.position.set(1.78, 0.25, 1.60); wallGroup.add(bottleCap);
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.055, 7, 18), ropeMat);
    coil.rotation.x = Math.PI / 2; coil.position.set(w.width - 1.25, 0.06, 1.85);
    coil.castShadow = true; wallGroup.add(coil);

    /* 顶部钢架：横梁 + 吊杆 + 三盏射灯，岩壁是「装上墙的」，不是立在空场里的 */
    const beamY = w.height * 1.045;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(w.width + 1.0, 0.17, 0.17), steelMat);
    beam.position.set(w.width / 2, beamY, 0.66); beam.castShadow = true; wallGroup.add(beam);
    for (let i = 0; i <= 6; i++) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.40, 6), steelMat);
      rod.position.set(0.30 + (w.width - 0.60) * i / 6, beamY - 0.28, 0.66);
      wallGroup.add(rod);
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 6), steelMat);
      nut.position.set(rod.position.x, beamY - 0.09, 0.66);
      wallGroup.add(nut);
    }
    const spotBody = new THREE.MeshStandardMaterial({ color: 0x252b31, roughness: .66, metalness: .45 });
    const spotGlow = new THREE.MeshBasicMaterial({ color: 0xfff1da, fog: false });
    for (let i = 0; i < 3; i++) {
      const sx = w.width * (0.20 + i * 0.30);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.36, 6), steelMat);
      arm.position.set(sx, beamY - 0.46, 0.90); arm.rotation.x = 0.42; wallGroup.add(arm);
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.165, 0.27, 14), spotBody);
      head.position.set(sx, beamY - 0.64, 1.06); head.rotation.x = 0.60;
      head.castShadow = true; wallGroup.add(head);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.132, 14), spotGlow);
      lens.position.set(sx, beamY - 0.75, 1.16); lens.rotation.x = -Math.PI / 2 + 0.60;
      wallGroup.add(lens);
    }

    seedDust(w);
  } else {
    dust.visible = false;
  }

  /* 背景 */
  const art = (window.CLIMB_ART || {});
  /* 室内不再用那张“别的岩馆照片”：它跟这块墙的透视对不上，一转视角就是“背景好奇怪”。
     改成程序画的岩馆大厅（顶棚灯槽 + 远墙 + 地垫）。 */
  const useDome = !indoor;
  const img = null;
  /* 背景板每次重建都新造一张 CanvasTexture，旧的一定要先还掉，否则换关一路涨 */
  if (bgMat.map) { bgMat.map.dispose(); bgMat.map = null; }
  if (img && img.complete !== false && img.width) {
    const t = new THREE.CanvasTexture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    bgMat.map = t; bgMat.color.set(indoor ? 0x9aa0a6 : 0xffffff); bgMat.needsUpdate = true;
  } else {
    const t = new THREE.CanvasTexture(makeBackdrop(w.env));
    t.colorSpace = THREE.SRGBColorSpace;
    bgMat.map = t; bgMat.color.set(0xffffff); bgMat.needsUpdate = true;
  }

  /* 室内留那块跟在相机后面的平板（岩馆大厅本身就是一张图）；户外换天球 */
  skyDome.visible = useDome;
  bgMesh.visible = !useDome;
  if (useDome) {
    skyDome.material.map = makeSkyDomeTex(w.env === 'outdoor' ? 'outdoor' : 'night', w.env === 'outdoor' ? rockSky(w) : null);
    skyDome.material.color.setHex(0xffffff);
    skyDome.material.needsUpdate = true;
  }

  state.built = true;
  state.born = performance.now();
  return true;
}

/* ---------- 攀爬者 ---------- */
const climber = new THREE.Group();
scene.add(climber);

/* 贴壁的柔和接触影：一层径向渐变，压在壁面上，人就不会像贴纸浮着 */
const aoQuad = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  rg.addColorStop(0, 'rgba(0,0,0,.60)');
  rg.addColorStop(.55, 'rgba(0,0,0,.26)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 1.14),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .20 })
  );
  m.renderOrder = -1;
  climber.add(m);
  return m;
})();
/* 贴图：衣服、裤子、头盔、皮肤各有一张画出来的布面／漆面贴图，
   近看是织纹、缝线、褶皱和反光条，不再是纯色塑料块 */
function texCanvas(S, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  draw(g, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function grain(g, S, n, a) {
  for (let i = 0; i < n; i++) {
    const v = Math.random() < .5 ? 0 : 255;
    g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (a * Math.random()).toFixed(3) + ')';
    const w = .8 + Math.random() * 1.8;
    g.fillRect(Math.random() * S, Math.random() * S, w, w);
  }
}
function vignette(g, S, amt) {
  const lg = g.createLinearGradient(0, 0, 0, S);
  lg.addColorStop(0, 'rgba(0,0,0,' + amt + ')');
  lg.addColorStop(.14, 'rgba(0,0,0,0)');
  lg.addColorStop(.74, 'rgba(0,0,0,0)');
  lg.addColorStop(1, 'rgba(0,0,0,' + (amt * .8).toFixed(3) + ')');
  g.fillStyle = lg; g.fillRect(0, 0, S, S);
}
function weave(g, S, step, a) {
  g.fillStyle = 'rgba(255,255,255,' + a + ')';
  for (let y = 0; y < S; y += step) g.fillRect(0, y, S, 1);
  g.fillStyle = 'rgba(0,0,0,' + (a * .8) + ')';
  for (let x = 0; x < S; x += step) g.fillRect(x, 0, 1, S);
}

const TEX = {
  jacket: texCanvas(512, (g, S) => {
    g.fillStyle = '#c9602f'; g.fillRect(0, 0, S, S);
    weave(g, S, 3, .020);
    grain(g, S, 14000, .06);
    /* 沿长度方向的褶皱：宽的明暗带 + 细的压痕，全部竖向走，贴到胳膊腿上不会变成一圈圈 */
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * S, w = S * (.006 + Math.random() * .018);
      const dark = Math.random() < .55;
      g.fillStyle = dark
        ? 'rgba(92,34,8,' + (.020 + Math.random() * .040).toFixed(3) + ')'
        : 'rgba(255,206,158,' + (.014 + Math.random() * .030).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (Math.random() - .5) * S * .10, S * .33, x + (Math.random() - .5) * S * .10, S * .66, x, S);
      g.lineWidth = w;
      g.strokeStyle = g.fillStyle;
      g.stroke();
    }
    /* 细压痕 */
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * S;
      g.strokeStyle = 'rgba(70,28,6,' + (.028 + Math.random() * .045).toFixed(3) + ')';
      g.lineWidth = 1 + Math.random() * 2;
      g.beginPath();
      g.moveTo(x, S * Math.random() * .3);
      g.bezierCurveTo(x + (Math.random() - .5) * 20, S * .4, x + (Math.random() - .5) * 20, S * .7, x + (Math.random() - .5) * 10, S * (.7 + Math.random() * .3));
      g.stroke();
    }
    /* 一道侧缝 + 下摆反光条（只在躯干上读得对，腿上是袖口的观感） */
    g.strokeStyle = 'rgba(120,48,8,.26)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(S * .5, 0); g.lineTo(S * .5, S); g.stroke();
    g.fillStyle = 'rgba(212,224,230,.26)'; g.fillRect(0, S * .885, S, S * .014);
    g.fillStyle = 'rgba(70,32,10,.16)'; g.fillRect(0, S * .903, S, 1);
    g.fillStyle = '#c9541a'; g.fillRect(S * .44, S * .42, S * .12, S * .055);
    g.fillStyle = 'rgba(255,255,255,.42)'; g.fillRect(S * .455, S * .445, S * .09, 2);
    vignette(g, S, .22);
  }),
  pants: texCanvas(512, (g, S) => {
    g.fillStyle = '#4a5b6d'; g.fillRect(0, 0, S, S);
    weave(g, S, 3, .028);
    grain(g, S, 14000, .08);
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * S;
      g.strokeStyle = (Math.random() < .6)
        ? 'rgba(10,18,28,' + (.020 + Math.random() * .042).toFixed(3) + ')'
        : 'rgba(122,142,164,' + (.012 + Math.random() * .024).toFixed(3) + ')';
      g.lineWidth = S * (.006 + Math.random() * .03);
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + (Math.random() - .5) * S * .09, S * .3, x + (Math.random() - .5) * S * .09, S * .68, x, S);
      g.stroke();
    }
    g.strokeStyle = 'rgba(18,30,42,.26)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(S * .5, 0); g.lineTo(S * .5, S); g.stroke();
    vignette(g, S, .22);
  }),
  helmet: texCanvas(256, (g, S) => {
    /* 一整块浅灰蓝的壳，只在正面开两排细长通气孔。
       以前那排又圆又黑的孔，缩到手机上就变成一颗高尔夫球 */
    g.fillStyle = '#d9e0e5'; g.fillRect(0, 0, S, S);
    grain(g, S, 900, .035);
    g.fillStyle = 'rgba(86,100,112,.55)';
    for (let k = 0; k < 5; k++) {
      const x = S * (.10 + k * .055);
      g.fillRect(x, S * .26, S * .022, S * .20);
    }
    g.fillStyle = 'rgba(120,134,146,.35)';
    for (let k = 0; k < 4; k++) {
      g.fillRect(S * (.13 + k * .06), S * .50, S * .016, S * .12);
    }
    /* 底部一圈暗边 = 盔沿的影子 */
    g.fillStyle = 'rgba(60,72,82,.30)';
    g.fillRect(0, S * .86, S, S * .14);
    g.fillStyle = 'rgba(255,255,255,.30)';
    g.fillRect(0, S * .04, S, S * .02);
  }),
  skin: texCanvas(128, (g, S) => {
    g.fillStyle = '#eec49b'; g.fillRect(0, 0, S, S);
    grain(g, S, 900, .05);
    vignette(g, S, .16);
  })
};

const BUMP = (function () {
  const S = 128, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const n = 128 + (Math.random() - .5) * 78 +
      Math.sin(x * .55) * 9 + Math.cos(y * .42) * 8;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = n;
    im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
})();


/* ---------- 岩壁细节层 ----------
   烘焙出来的那张大图只有“大块的岩层走势”，细节全靠它一张图拉伸铺满整面墙，
   靠近了就是「一张图糊在墙上」。这里再叠两层按世界坐标平铺的细节：
   一层是明暗颗粒（石粒、麻点、盐霜），一层是细起伏的法线（微小的坑洼）。
   平铺周期 0.9m / 0.13m 两种尺度混在一起，看不出重复。 */
const ROCK = (function () {
  const S = 512;
  const sizes = [8, 16, 32, 64, 128];
  const wts = [0.46, 0.26, 0.15, 0.08, 0.05];
  const grids = [];
  for (let gi = 0; gi < sizes.length; gi++) {
    const n = sizes[gi], a = new Float32Array(n * n);
    let sd = 97 + n * 131;
    for (let i = 0; i < a.length; i++) { sd = (sd * 16807) % 2147483647; a[i] = sd / 2147483647; }
    grids.push({ a: a, n: n });
  }
  const sm = (t) => t * t * (3 - 2 * t);
  function smp(a, n, x, y) {
    x -= Math.floor(x / n) * n; y -= Math.floor(y / n) * n;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = sm(x - x0), fy = sm(y - y0);
    const x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    const t = a[y0 * n + x0] * (1 - fx) + a[y0 * n + x1] * fx;
    const b = a[y1 * n + x0] * (1 - fx) + a[y1 * n + x1] * fx;
    return t * (1 - fy) + b * fy;
  }
  const hgt = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    let v = 0;
    for (let o = 0; o < grids.length; o++) {
      const g = grids[o];
      v += wts[o] * smp(g.a, g.n, x / S * g.n, y / S * g.n);
    }
    /* 石粒：细密的硬颗粒，读作砂岩的砂 */
    const g2 = grids[3];
    const gr = smp(g2.a, g2.n, x / S * g2.n * 4.0, y / S * g2.n * 4.0) - .5;
    hgt[y * S + x] = v + gr * 0.10;
  }

  /* 明暗贴图：以 128 为中性灰，形成 ±30 的斑驳 + 颗粒 */
  const ca = document.createElement('canvas'); ca.width = ca.height = S;
  const ga = ca.getContext('2d');
  const ia = ga.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const v = hgt[i];
    const lum = 176 + (v - .5) * 96 + (Math.random() - .5) * 14;
    const tint = (Math.random() - .5) * 6;
    ia.data[i * 4] = Math.max(0, Math.min(255, lum + tint));
    ia.data[i * 4 + 1] = Math.max(0, Math.min(255, lum));
    ia.data[i * 4 + 2] = Math.max(0, Math.min(255, lum - tint));
    ia.data[i * 4 + 3] = 255;
  }
  ga.putImageData(ia, 0, 0);

  /* 法线贴图：由同一张高度场求差 */
  const cn = document.createElement('canvas'); cn.width = cn.height = S;
  const gn = cn.getContext('2d');
  const inn = gn.createImageData(S, S);
  const at = (x, y) => hgt[((y + S) % S) * S + ((x + S) % S)];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 2.6;
    const dy = (at(x, y + 1) - at(x, y - 1)) * 2.6;
    let nx = -dx, ny = -dy, nz = 1;
    const l = Math.hypot(nx, ny, nz) || 1;
    const i = (y * S + x) * 4;
    inn.data[i] = (nx / l * .5 + .5) * 255;
    inn.data[i + 1] = (ny / l * .5 + .5) * 255;
    inn.data[i + 2] = (nz / l * .5 + .5) * 255;
    inn.data[i + 3] = 255;
  }
  gn.putImageData(inn, 0, 0);

  const mk = (cv, srgb) => {
    const t = new THREE.CanvasTexture(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    t.needsUpdate = true;
    return t;
  };
  return { albedo: mk(ca, true), normal: mk(cn, false), ready: true };
})();


/* 树脂岩点的细节层：世界坐标的细颗粒 + 粉笔灰，近看是模压塑料，不是一块橡皮泥 */
function addResinDetail(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rockA = { value: ROCK.albedo };
    sh.vertexShader = 'varying vec3 vHWorld;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vHWorld = (modelMatrix * vec4(position, 1.0)).xyz;'
    );
    sh.fragmentShader =
      'uniform sampler2D rockA;\nvarying vec3 vHWorld;\n' +
      sh.fragmentShader
        .replace('#include <map_fragment>',
          '#include <map_fragment>\n' +
          '  vec3 g1 = texture2D(rockA, vHWorld.xy * 42.0 + vHWorld.z * 9.0).rgb;\n' +
          '  vec3 g2 = texture2D(rockA, vHWorld.xy * 130.0).rgb;\n' +
          '  diffuseColor.rgb *= mix(vec3(1.0), g1, 0.30) * mix(vec3(1.0), g2, 0.17);\n' +
          '  float ch = texture2D(rockA, vHWorld.xy * 5.5).r;\n' +
          '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.94, 0.93, 0.90), smoothstep(0.55, 0.92, ch) * 0.30);\n' +
          /* 手常抓的那一圈被粉笔磨得发白：靠摩擦把树脂的亮面提起来 */
          '  float rub = smoothstep(0.42, 1.02, texture2D(rockA, vHWorld.xy * 3.30 + 0.41).r);\n' +
          '  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.16 + 0.045, rub * 0.34);\n')
        .replace('#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n' +
          '  vec3 hn = texture2D(rockA, vHWorld.xy * 90.0).rgb * 2.0 - 1.0;\n' +
          '  normal = normalize(normal + (viewMatrix * vec4(hn.xy * 0.15, 0.0, 0.0)).xyz);\n');
  };
  mat.customProgramCacheKey = () => 'resindetail-v2';
  return mat;
}

/* 把细节层挂到岩壁材质上：世界坐标 uv，两张图按 0.9m / 0.32m 叠加，弱一点的第二层做法线 */
function addRockDetail(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rockA = { value: ROCK.albedo };
    sh.uniforms.rockN = { value: ROCK.normal };
    sh.vertexShader = 'varying vec2 vRockXZ;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vRockXZ = (modelMatrix * vec4(position, 1.0)).xy;'
    );
    sh.fragmentShader =
      'uniform sampler2D rockA;\nuniform sampler2D rockN;\nvarying vec2 vRockXZ;\n' +
      sh.fragmentShader
        .replace('#include <map_fragment>',
          '#include <map_fragment>\n' +
          '  vec3 rA = texture2D(rockA, vRockXZ * 1.11).rgb;\n' +
          '  vec3 rB = texture2D(rockA, vRockXZ * 3.05 + vec2(0.37, 0.61)).rgb;\n' +
          '  vec3 rC = texture2D(rockA, vRockXZ * 7.9 + vec2(0.73, 0.19)).rgb;\n' +
          '  diffuseColor.rgb *= mix(vec3(1.0), rA, 0.55) * mix(vec3(1.0), rB, 0.34) * mix(vec3(1.0), rC, 0.20);\n')
        .replace('#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n' +
          '  vec3 rN1 = texture2D(rockN, vRockXZ * 2.2).xyz * 2.0 - 1.0;\n' +
          '  vec3 rN2 = texture2D(rockN, vRockXZ * 6.6 + vec2(0.21, 0.55)).xyz * 2.0 - 1.0;\n' +
          '  vec2 rNxy = rN1.xy * 0.72 + rN2.xy * 0.42;\n' +
          '  normal = normalize(normal + (viewMatrix * vec4(rNxy, 0.0, 0.0)).xyz);\n');
  };
  mat.customProgramCacheKey = () => 'rockdetail-v1';
  return mat;
}

/* ---------- 室内：合板墙的细节层 ----------
   烘焙图给的只是“整块木板的大调子”，一块 9×10m 的墙面用它铺满，近看就是被拉开的糊。
   这里按世界坐标再叠三样东西：沿板长方向的木纹、1.22×2.44 的板缝、0.2m 一个的螺栓孔。
   全部跟着真实米数走，镜头贴到脸上也不会变形。 */
function addGymDetail(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.rockA = { value: ROCK.albedo };
    sh.uniforms.rockN = { value: ROCK.normal };
    sh.vertexShader = 'varying vec2 vRockXZ;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n  vRockXZ = (modelMatrix * vec4(position, 1.0)).xy;'
    );
    sh.fragmentShader =
      'uniform sampler2D rockA;\nuniform sampler2D rockN;\nvarying vec2 vRockXZ;\n' +
      sh.fragmentShader
        .replace('#include <map_fragment>',
          '#include <map_fragment>\n' +
          '  vec2 wp = vRockXZ;\n' +
          '  vec3 gA = texture2D(rockA, vec2(wp.x * 0.28, wp.y * 5.4)).rgb;\n' +
          '  vec3 gB = texture2D(rockA, vec2(wp.x * 1.10 + 0.37, wp.y * 15.0 + 0.61)).rgb;\n' +
          '  vec3 gC = texture2D(rockA, vec2(wp.x * 0.06, wp.y * 1.7)).rgb;\n' +
          '  float grain1 = pow(clamp(gC.r, 0.0, 1.0), 3.2);\n' +
          '  float grain2 = pow(clamp(texture2D(rockA, vec2(wp.x * 0.03 + 0.4, wp.y * 4.4)).r, 0.0, 1.0), 4.0);\n' +
          '  diffuseColor.rgb *= 1.0 - grain1 * 0.30 - grain2 * 0.18;\n' +
          '  float sand = texture2D(rockA, wp * 74.0).r;\n' +
          '  diffuseColor.rgb *= 0.97 + sand * 0.06;\n' +
          '  float chalk = smoothstep(0.62, 0.96, texture2D(rockA, wp * 2.3 + vec2(0.13, 0.77)).r);\n' +
          '  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.90, 0.89, 0.85), chalk * 0.22);\n' +
          '  vec3 gD = texture2D(rockA, vec2(wp.x * 0.55 + 0.21, wp.y * 58.0)).rgb;\n' +
          '  diffuseColor.rgb *= mix(vec3(1.0), gA, 0.18) * mix(vec3(1.0), gB, 0.10) * mix(vec3(1.0), gC, 0.16) * mix(vec3(1.0), gD, 0.09);\n' +
          '  float sx = abs(fract(wp.x / 1.22 + 0.5) - 0.5) * 1.22;\n' +
          '  float sy = abs(fract(wp.y / 2.44 + 0.5) - 0.5) * 2.44;\n' +
          '  float seam = min(1.0, smoothstep(0.0060, 0.0, sx) + smoothstep(0.0060, 0.0, sy));\n' +
          '  diffuseColor.rgb *= 1.0 - seam * 0.46;\n' +
          '  vec2 sheet = floor(wp / vec2(1.22, 2.44));\n' +
          '  float shv = fract(sin(dot(sheet, vec2(12.9898, 78.233))) * 43758.5453);\n' +
          '  diffuseColor.rgb *= 0.955 + 0.09 * shv;\n' +
          '  vec2 tg = abs(fract(wp / 0.2 + 0.5) - 0.5) * 0.2;\n' +
          '  float tn = smoothstep(0.0056, 0.0, length(tg));\n' +
          '  diffuseColor.rgb *= 1.0 - tn * 0.13;\n')
        .replace('#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n' +
          '  vec3 rN1 = texture2D(rockN, vec2(vRockXZ.x * 0.75, vRockXZ.y * 4.2)).xyz * 2.0 - 1.0;\n' +
          '  vec3 rN2 = texture2D(rockN, vRockXZ * 6.0 + vec2(0.21, 0.55)).xyz * 2.0 - 1.0;\n' +
          '  vec2 rNxy = rN1.xy * 0.34 + rN2.xy * 0.24;\n' +
          '  normal = normalize(normal + (viewMatrix * vec4(rNxy, 0.0, 0.0)).xyz);\n');
  };
  mat.customProgramCacheKey = () => 'gymdetail-v1';
  return mat;
}

/* ---------- 室内岩点：真几何 ----------
   以前岩点是画进墙贴图里的一团颜色 + 一圈软阴影，靠近就是“一张被拉伸的糊图”，
   而且法线跟它没关系，光从哪来都不变。这里按原版同一套轮廓（hook.holdOutline）
   把每个点做成有厚度、有倒角的树脂件：离壁面 3~4cm，边缘收到 0，颜色沿用原版 8 色。 */
const HOLD_PALETTE = ['#e2563c', '#ef9f3a', '#3fa89b', '#5b7fd0', '#a86fd0', '#d9c53c', '#dd7896', '#79a83c'];
const _hc = new THREE.Color();
let holdMesh = null;
/* 抓点高度（米）：手脚要落在它前面，不能插进树脂里 */
function holdTop(h) {
  return 0.020 + 0.012 * hash2(h.x * 3.1 + 7, h.y * 5.7 + 2);
}
/* 把 13 个点的折线轮廓插值成闭合的平滑曲线：树脂点是圆润的，不能有棱角 */
/* 按角度重采样轮廓半径：树脂点的边是圆润的，不能有多边形的尖角和凹口 */
function resampleRadial(pts, N) {
  const arr = pts.map(p => [Math.hypot(p[0], p[1]), Math.atan2(p[1], p[0])]);
  arr.sort((a, b) => a[1] - b[1]);
  const M = arr.length;
  let r = arr.map(a => a[0]);
  const rMax = Math.max.apply(null, r);
  r = r.map(v => Math.max(v, rMax * 0.80));
  let rMean = 0;
  for (const v of r) rMean += v;
  rMean /= M;
  r = r.map(v => v * 0.62 + rMean * 0.38);
  for (let k = 0; k < 4; k++) {
    const n2 = r.slice();
    for (let i = 0; i < M; i++) n2[i] = (r[(i - 1 + M) % M] + 2 * r[i] + r[(i + 1) % M]) / 4;
    r = n2;
  }
  /* 用平滑的参数化轮廓替代逐点插值：原画轮廓上的拇指窝是内凹的，
     绕一圈采样会把它绕成一个楔形缺口（看着像被咬掉一口）。这里只取它的
     平均半径做尺度，形状用两三个周期很低的谐波叠出来 —— 不规则但不缺口。 */
  const ph1 = (rMean * 37.13) % 6.283;
  const ph2 = (rMean * 91.7) % 6.283;
  const out = [];
  for (let i = 0; i < N; i++) {
    const th = i / N * Math.PI * 2;
    let rt = 1
      + 0.085 * Math.sin(3 * th + ph1)
      + 0.050 * Math.sin(5 * th + ph2)
      + 0.040 * Math.cos(2 * th + ph1 * 0.5);
    rt = Math.max(0.84, Math.min(1.18, rt)) * rMean;
    out.push([Math.cos(th) * rt, Math.sin(th) * rt]);
  }
  return out;
}
/* 轮廓半径做两遍邻域平均：保留手绘的不规则，但去掉星形的尖角 */
function smoothRadial(pts, passes) {
  const n = pts.length;
  let cx = 0, cy = 0;
  for (const p of pts) { cx += p[0]; cy += p[1]; }
  cx /= n; cy /= n;
  let cur = pts.map(p => [p[0] - cx, p[1] - cy]);
  for (let k = 0; k < (passes || 2); k++) {
    const nxt = [];
    for (let i = 0; i < n; i++) {
      const a = cur[(i - 1 + n) % n], b = cur[i], c = cur[(i + 1) % n];
      const la = Math.hypot(a[0], a[1]), lb = Math.hypot(b[0], b[1]), lc = Math.hypot(c[0], c[1]);
      const l = (la + lb * 2 + lc) / 4;
      const d = lb > 1e-6 ? [b[0] / lb, b[1] / lb] : [1, 0];
      nxt.push([d[0] * l, d[1] * l]);
    }
    cur = nxt;
  }
  return cur.map(p => [p[0] + cx, p[1] + cy]);
}
function smoothOutline(pts, mult) {
  const n = pts.length, out = [];
  const at = (i) => pts[((i % n) + n) % n];
  for (let i = 0; i < n; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    for (let k = 0; k < mult; k++) {
      const t = k / mult, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}
const _ht = new THREE.Color();
function holdTint(h) {
  const col = _ht.set(HOLD_PALETTE[Math.min(7, Math.floor(hash2(h.x, h.y) * 8))]);
  /* 原版那 8 个纯色直接当漫反射会亮得像糖霜，把饱和度和明度各压一点，
     色相不动 —— 还是原来那套颜色，只是读成喷砂树脂而不是塑料糖 */
  col.offsetHSL(0, -0.23, -0.058);
  return col;
}
function buildHoldField(w) {
  const hook = H();
  if (!hook || !hook.holdOutline) return;
  const PP = [], CC = [], II = [];
  for (const h of (w.holds || [])) {
    if (h.sample) continue;
    let sh = null;
    try { sh = hook.holdOutline(h, true); } catch (e) { sh = null; }
    if (!sh || !sh.pts || sh.pts.length < 6) continue;
    const ca = Math.cos(sh.angle || 0), sa = Math.sin(sh.angle || 0);
    const ptsA = sh.pts.map(p => [p[0] * ca - p[1] * sa, p[0] * sa + p[1] * ca]);
    let ox = 0, oy = 0;
    for (const p of ptsA) { ox += p[0]; oy += p[1]; }
    ox /= ptsA.length; oy /= ptsA.length;
    const HOLD_R = 0.62;
    const pts = resampleRadial(ptsA.map(p => [p[0] - ox, p[1] - oy]), 44).map(p => [p[0] * HOLD_R, p[1] * HOLD_R]);
    const cx = 0, cy = 0;
    const top = holdTop(h);
    /* 岩点覆盖的那一圈里，壁面自己是有起伏的。只按中心点取基准深度，
       只要旁边有一处比它更凸，岩壁就会从点中间穿出来，把一颗树脂点切成两半
       （截图里那些「被三角形切掉一角的岩点」就是这个）。
       基准取覆盖范围内最靠外的那一处（depthAt 越小越凸），整颗点从最凸的壁面起算。 */
    const dMinHolds = (function () {
      let rr2 = 0;
      for (const p of pts) { const dd = p[0] * p[0] + p[1] * p[1]; if (dd > rr2) rr2 = dd; }
      const R = Math.sqrt(rr2) * 1.05;
      let d = depthAt(h.x, h.y);
      for (let k = 0; k < 16; k++) {
        const a = k * Math.PI / 8;
        const d2 = depthAt(h.x + Math.cos(a) * R * 0.9, h.y + Math.sin(a) * R * 0.9);
        if (d2 < d) d = d2;
      }
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4 + 0.4;
        const d2 = depthAt(h.x + Math.cos(a) * R * 0.5, h.y + Math.sin(a) * R * 0.5);
        if (d2 < d) d = d2;
      }
      return d;
    })();
    _hc.set(holdTint(h));
    const base = PP.length / 3;
    const wx = h.x - w.width / 2, wy = h.y - w.height / 2;
    /* 中心的螺栓窝只用顶点色画：一颗平的暗圆盘 + 一圈受光的孔口亮边。
       两个要点：孔底必须是一整片同色（中心点与第一圈同色），否则 44 个三角
       从圆心散开时各自的明暗梯度方向不同，顶面会拉出一圈「包子褶」 */
    PP.push(wx, wy, -dMinHolds + top * 1.00);
    CC.push(_hc.r * 0.72, _hc.g * 0.72, _hc.b * 0.72);
    /* 每个点长得不一样：腰圈外凸、顶面鼓起各按自身坐标取一个数，
       不然一墙都是同一个模子倒出来的圆包 */
    /* 一颗颗的明度差：一墙点如果都是同一个色号，远看就是一套贴纸 */
    const toneK = 0.86 + 0.28 * hash2(h.x * 2.3 + 3.7, h.y * 5.9 + 1.3);
    const idA = hash2(h.x * 4.7 + 1.9, h.y * 3.3 + 6.2);
    const idB = hash2(h.x * 7.1 + 5.5, h.y * 2.3 + 4.4);
    const bulge = 0.87 + 0.25 * idA;
    const dome = 0.90 + 0.18 * idB;
    /* 孔底盘 → 孔口亮边 → 顶面 → 肩、腰、边的圆倒角。
       hole 标记的圈不参与外形随机，孔口尺寸才稳定。 */
    const rings = [
      { r: 0.045, z: 1.000, k: 0.60, hole: 1 },
      { r: 0.062, z: 1.002, k: 1.18, hole: 1 },
      /* 顶面 k 几乎不变（1.02→0.96）：一整片受光均匀的平顶。
         之前按球面均匀降 k，一墙点就成了一堆彩色气球 —— 树脂件的明暗
         变化几乎全挤在边缘那 8%~15% 的圆倒角里。 */
      { r: 0.20, z: 1.000, k: 1.020 },
      { r: 0.35, z: 0.999, k: 1.014 },
      { r: 0.50, z: 0.995, k: 1.004 },
      { r: 0.64, z: 0.981, k: 0.992 },
      { r: 0.76, z: 0.948, k: 0.966 },
      { r: 0.855, z: 0.880, k: 0.930 },
      { r: 0.925, z: 0.735, k: 0.860 },
      { r: 0.968, z: 0.490, k: 0.780 },
      { r: 0.980, z: 0.072, k: 0.690 },
      { r: 1.000, z: 0.008, k: 0.520 }
    ];
    const N = pts.length;
    /* 顶面与侧面统一用一个基准深度：树脂点是从壁面上凸出来的一整块，
       顶面跟着岩壁的起伏一起皱，就会拉出一圈放射褶（「包子褶」的真因）。
       只有最外那一圈贴壁裙边才用各自的壁面深度。 */
    const dBase = dMinHolds;
    for (const rg of rings) {
      const rr = rg.hole ? rg.r : (rg.r > 0.99 ? rg.r : rg.r * bulge);
      const zz = rg.hole || rg.r > 0.99 ? rg.z : 1 + (rg.z - 1) * dome;
      for (let j = 0; j < N; j++) {
        const lx = cx + (pts[j][0] - cx) * rr;
        const ly = cy + (pts[j][1] - cy) * rr;
        const X = h.x + lx, Y = h.y + ly;
        const dUse = rg.r > 0.99 ? depthAt(X, Y) : dBase;
        PP.push(X - w.width / 2, Y - w.height / 2, -dUse + top * zz);
        CC.push(_hc.r * rg.k * toneK, _hc.g * rg.k * toneK, _hc.b * rg.k * toneK);
      }
    }
    for (let j = 0; j < N; j++) {
      const a = base + 1 + j, b = base + 1 + (j + 1) % N;
      II.push(base, a, b);
    }
    for (let r2 = 0; r2 < rings.length - 1; r2++) {
      const o1 = base + 1 + r2 * N, o2 = base + 1 + (r2 + 1) * N;
      for (let j = 0; j < N; j++) {
        const a = o1 + j, b = o1 + (j + 1) % N, c = o2 + j, d = o2 + (j + 1) % N;
        II.push(a, c, d, a, d, b);
      }
    }
  }
  if (!II.length) return;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(PP, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(CC, 3));
  g.setIndex(II);
  g.computeVertexNormals();
  /* 粗糙度 0.48 时高光斑又宽又亮，一整墙读成糖霜/塑料气球。
     提到 0.86、金属度归零，高光收成一小片哑光树脂的反光，才有「磨砂模压件」的手感 */
  const m = addResinDetail(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .91, metalness: 0 }));
  holdMesh = new THREE.Mesh(g, m);
  /* 一墙岩点进 shadow map 只是多渲一遍几十万面，投影本身在 1cm 岩点上根本看不出来 */
  holdMesh.castShadow = false;
  holdMesh.receiveShadow = true;
  holdMesh.position.set(w.width / 2, w.height / 2, 0);
  wallGroup.add(holdMesh);
}


function stdMat(color, rough, map) {
  return new THREE.MeshStandardMaterial({ color: color, roughness: rough, metalness: .02, map: map || null });
}
function bumpIt(m, k) { m.bumpMap = BUMP; m.bumpScale = k; return m; }
/* 边缘光（菲涅尔）：人物每个件在轮廓上多一圈冷色反光，
   石墙再花也压不扁他，人立刻从背景里「立」出来。不增加任何 draw call */
function rimIt(m, k) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <dithering_fragment>',
      `#include <dithering_fragment>
       float _rimF = 1.0 - clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
       gl_FragColor.rgb += vec3(0.34, 0.52, 0.78) * pow(_rimF, 2.7) * ${k.toFixed(3)};`
    );
  };
  m.customProgramCacheKey = () => 'rim' + k;
  return m;
}
function stdMatV(color, rough, map) {
  return new THREE.MeshStandardMaterial({ color: color, roughness: rough, metalness: .02, map: map || null, vertexColors: true });
}
/* 给基础几何补一条全白顶点色，这样顶点色材质也能用它们（关节球、织带等） */
function whiteColors(g) {
  const n = g.attributes.position.count;
  if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  return g;
}
/* 离线 SDF 雕刻的人物部件：base64 量化数据 → BufferGeometry */
const FIG = (function () {
  const src = window.FIGMESH || {}, out = {};
  const bytes = (str) => { const bin = atob(str), n = bin.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return u; };
  for (const k in src) {
    const d = src[k], n = d.n;
    const pb = bytes(d.pos), nb = bytes(d.nrm), ub = bytes(d.uv), cb = bytes(d.col), ib = bytes(d.idx);
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3);
    const pi = new Int16Array(pb.buffer, 0, n * 3), ni = new Int8Array(nb.buffer, 0, n * 3), ui = new Uint16Array(ub.buffer, 0, n * 2);
    for (let i = 0; i < n * 3; i++) { pos[i] = pi[i] / 1000; nor[i] = ni[i] / 127; col[i] = cb[i] / 255; }
    for (let i = 0; i < n * 2; i++) uv[i] = ui[i] / 65535;
    const ix = new Uint16Array(ib.buffer.slice(ib.byteOffset, ib.byteOffset + ib.length));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(ix), 1));
    out[k] = g;
  }
  return out;
})();
/* 有肉的手臂：等径圆柱是“塑料管”感的根源。
   沿 +y 0..1 采一排截面，半径按解剖走：三角肌鼓包 → 肱二头肌 → 收细到肘；
   前臂从肘后略宽 → 前臂肌腹 → 收细到腕。截面略扁（前后比左右窄一点）。
   控制点用平滑插值，避免在关键点出现折角。keys: [半径, 前后压扁比, 段长权重] */
function limbTube(keys, radial, rings) {
  const n = keys.length - 1, w = [0];
  for (let i = 0; i < n; i++) w.push(w[i] + keys[i][2]);
  const total = w[n] || 1;
  const at = t => {
    let k = 0;
    while (k < n - 1 && t * total > w[k + 1]) k++;
    const a = keys[k], b = keys[k + 1];
    const span = (w[k + 1] - w[k]) || 1;
    const u = Math.min(1, Math.max(0, (t * total - w[k]) / span));
    const e = u * u * (3 - 2 * u);
    return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e];
  };
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings, p = at(t);
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2;
      pos.push(Math.sin(a) * p[0], t, Math.cos(a) * p[0] * p[1]);
      uv.push(j / radial, t);
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + 1, c = a + radial + 1, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return whiteColors(g);
}
/* 上臂：肩头三角肌最粗，肱二头肌一个缓鼓，到肘收到最细 */
const armUG = limbTube([
  [0.0365, 0.98, 0.05],
  [0.0455, 0.96, 0.10],
  [0.0440, 0.94, 0.14],
  [0.0405, 0.93, 0.16],
  [0.0375, 0.92, 0.16],
  [0.0335, 0.92, 0.12],
  [0.0310, 0.93, 0.06]
], 18, 26);
/* 前臂：肘后一点肉，前臂肌腹鼓一下，到腕最细 */
const armLG = limbTube([
  [0.0335, 0.90, 0.06],
  [0.0385, 0.89, 0.13],
  [0.0378, 0.88, 0.15],
  [0.0330, 0.86, 0.14],
  [0.0280, 0.85, 0.12],
  [0.0228, 0.86, 0.07]
], 18, 26);

/* 大腿：根粗、髌上收细（暂未启用） */
const thighG = limbTube([
  [0.062, 0.96, 0.07],
  [0.066, 0.96, 0.15],
  [0.061, 0.95, 0.16],
  [0.053, 0.95, 0.14],
  [0.048, 0.96, 0.09]
], 18, 24);
/* 小腿：膝下略宽，小腿肚一个鼓包，收细到踝 */
const shinG = limbTube([
  [0.045, 0.92, 0.05],
  [0.049, 0.92, 0.11],
  [0.045, 0.91, 0.14],
  [0.034, 0.90, 0.12],
  [0.026, 0.92, 0.08]
], 18, 24);

/* 腿：髋部最粗、膝上收、膝下小腿肚再鼓一下、踝最细 */
const legUpG = limbTube([
  [0.076, 0.94, 0.10],
  [0.079, 0.94, 0.18],
  [0.070, 0.93, 0.20],
  [0.059, 0.94, 0.18],
  [0.053, 0.95, 0.12]
], 20, 26);
const legLoG = limbTube([
  [0.055, 0.94, 0.08],
  [0.060, 0.93, 0.14],
  [0.054, 0.92, 0.18],
  [0.042, 0.92, 0.16],
  [0.034, 0.92, 0.10]
], 20, 26);

/* 把一根“骨头”从 a 摆到 b：雕刻件是沿 +y 0..1 归一化烘的，y 缩放即骨长 */
function bonePart(geo, a, b, mat, rScale) {
  const m = slot(geo, mat);
  const v = new THREE.Vector3().subVectors(b, a);
  const len = v.length() || 1e-4;
  m.position.copy(a);
  m.scale.set(rScale || 1, len, rScale || 1);
  m.quaternion.copy(basisQuat(v.multiplyScalar(1 / len), FROM_WALL));
  return m;
}
const MAT = {
  jacket: bumpIt(stdMatV(0xffffff, .90, TEX.jacket), 0.0055),
  jacketDark: bumpIt(stdMatV(0xc9beb2, .90, TEX.jacket), 0.010),
  pants: bumpIt(stdMatV(0xffffff, .92, TEX.pants), 0.009),
  /* 头用的是雕刻件，它自带烘进去的顶点色（头发/阴影），
     直接用会把脸画成一块褐色，所以这里用不带顶点色的皮肤 */
  skin: bumpIt(stdMat(0xd2a482, .64, TEX.skin), 0.0038),
  /* 手是合并几何，没有顶点色 → 必须用非顶点色材质，否则整只手是全黑的 */
  hand: bumpIt(stdMat(0xd6bda6, .78, TEX.skin), 0.0040),
  /* 肤色在暖光下会发橙发亮，往土黄压一档；粗糙度别太高，皮肤要有一点点油光 */
  skinP: bumpIt(stdMat(0xcb9c78, .68, TEX.skin), 0.0038),
  /* 镁粉手原本接近纯白，正面受光时读成两根白棍子；
     压到暖灰、粗糙度提到 .88 —— 粉是干涩不反光的 */
  skinChalk: bumpIt(stdMatV(0xd3c1ad, .80, TEX.skin), 0.0040),
  helmet: bumpIt(stdMat(0x3f4a54, .46, TEX.helmet), 0.0028),
  helmetDark: stdMat(0x3b444c, .62),
  eyeWhite: stdMat(0xf4f1ea, .34),
  brow: stdMat(0x2b211c, .86),
  harness: stdMat(0x3a4448, .74),
  strap: stdMat(0x262e33, .78),
  chalk: stdMat(0xe9e6dc, 1),
  shorts: bumpIt(stdMatV(0x3a4550, .90, TEX.pants), 0.010),
  shoe: stdMatV(0x59626d, .74),
  rubber: stdMat(0x2b3036, .92),
  hair: stdMat(0x3a2b22, .88),
  eye: stdMat(0x17100c, .34),
  lip: stdMat(0xa9705f, .62),
  skinTube: bumpIt(stdMat(0xd7a276, .80), 0.0045),
  sleeveTube: bumpIt(stdMat(0xbd6531, .93), 0.006),
  shortsTube: bumpIt(stdMat(0x333d4a, .93), 0.010),
  shoeUp: stdMat(0x2b3238, .76)
};
/* 全体人物件统一上边缘光：皮肤弱一点、布面强一点，眼睛不吃 */
for (const _mk in MAT) {
  const _k = (_mk === 'eye' || _mk === 'chalk') ? 0 : (_mk.indexOf('skin') === 0 ? .34 : .52);
  if (_k) rimIt(MAT[_mk], _k);
}
const torch = whiteColors(new THREE.CylinderGeometry(1, 1, 1, 12, 1, true));
const limbG = (function () {
  /* 沿 y 轴 0..1 的旋转体：下端圆帽 -> 中段最粗 -> 向上收细 -> 上端圆帽。
     圆柱的硬边和等径是“塑料管”感的根源，这里用连续曲率把肌肉的收放做出来 */
  const p = [new THREE.Vector2(0.001, 0)];
  for (let i = 1; i <= 5; i++) {
    const a = i / 5 * Math.PI / 2;
    p.push(new THREE.Vector2(Math.sin(a) * 0.945, (1 - Math.cos(a)) * 0.100));
  }
  p.push(new THREE.Vector2(1.000, 0.28));
  p.push(new THREE.Vector2(0.998, 0.52));
  p.push(new THREE.Vector2(0.975, 0.72));
  p.push(new THREE.Vector2(0.930, 0.86));
  for (let i = 1; i <= 5; i++) {
    const a = i / 5 * Math.PI / 2;
    p.push(new THREE.Vector2(Math.cos(a) * 0.895, 0.900 + Math.sin(a) * 0.100));
  }
  p.push(new THREE.Vector2(0.001, 1.0));
  const g = new THREE.LatheGeometry(p, 16);
  g.translate(0, -0.5, 0);
  return whiteColors(g);
})();
const sph = whiteColors(new THREE.SphereGeometry(1, 16, 12));
const helmGeo = whiteColors(new THREE.SphereGeometry(1, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.435));
const torusGeo = whiteColors(new THREE.TorusGeometry(1, 0.22, 8, 20));

/* 躯干：一圈一圈的截面拉出来，有胸、有腰、有胯的体块
   （不是一块挤出板；镜头在背后时看得到背、侧腰和肩的转折） */
function trunkGeo() {
  const rings = [
    [-0.52, 0.076, 0.070, -0.004],
    [-0.42, 0.093, 0.085, 0.002],
    [-0.22, 0.098, 0.094, 0.010],
    [0.02, 0.110, 0.101, 0.014],
    [0.20, 0.130, 0.106, 0.010],
    [0.33, 0.144, 0.101, 0.002],
    [0.42, 0.140, 0.089, -0.004],
    [0.485, 0.116, 0.070, -0.010],
    [0.53, 0.068, 0.046, -0.013]
  ];
  const N = 20, pos = [], uv = [], idx = [];
  for (let i = 0; i < rings.length; i++) {
    const r = rings[i], y = r[0], hw = r[1], hd = r[2], zo = r[3];
    for (let j = 0; j < N; j++) {
      const t = j / N * Math.PI * 2;
      pos.push(Math.sin(t) * hw, y, Math.cos(t) * hd + zo);
      uv.push(j / N, i / (rings.length - 1));
    }
  }
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < N; j++) {
    const a = i * N + j, b = i * N + (j + 1) % N, c = (i + 1) * N + j, d = (i + 1) * N + (j + 1) % N;
    idx.push(a, b, c, b, d, c);
  }
  const cap = (y, hw, hd, zo, flip) => {
    const base = pos.length / 3;
    pos.push(0, y, zo); uv.push(.5, flip ? 0 : 1);
    for (let j = 0; j < N; j++) {
      const t = j / N * Math.PI * 2;
      pos.push(Math.sin(t) * hw, y, Math.cos(t) * hd + zo);
      uv.push(j / N, flip ? 0 : 1);
    }
    for (let j = 0; j < N; j++) {
      const a = base, b = base + 1 + j, c = base + 1 + (j + 1) % N;
      if (flip) idx.push(a, b, c); else idx.push(a, c, b);
    }
  };
  cap(0.53, 0.070, 0.044, -0.013, false);
  cap(-0.52, 0.080, 0.055, -0.004, true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const trunkG = trunkGeo();

/* 合并几个 Box 成一只手：掌心 + 四根扣在点上的指头 + 拇指 */
function mergeGeos(list) {
  let vc = 0, ic = 0;
  for (const g of list) { vc += g.attributes.position.count; ic += g.index.count; }
  const pos = new Float32Array(vc * 3), nor = new Float32Array(vc * 3), uv = new Float32Array(vc * 2);
  const idx = new Uint16Array(ic);
  let vo = 0, io = 0;
  for (const g of list) {
    pos.set(g.attributes.position.array, vo * 3);
    nor.set(g.attributes.normal.array, vo * 3);
    uv.set(g.attributes.uv.array, vo * 2);
    const ix = g.index.array;
    for (let i = 0; i < ix.length; i++) idx[io + i] = ix[i] + vo;
    vo += g.attributes.position.count; io += ix.length;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
function handGeo() {
  /* 抓点的手握成拳头：拳头是圆的，从任何角度看都读得出来是一只抓住点的手；
     之前做成张开的手掌 + 手指，正面只看到一块薄片，反而更像塑料勺。
     形状全部合成一个网格：掌心 + 四个指节鼓包 + 蜷起的手指 + 压在点上的拇指。 */
  const parts = [];
  const M = (g, pos, quat, scale) => {
    g.applyMatrix4(new THREE.Matrix4().compose(pos, quat || new THREE.Quaternion(), scale || new THREE.Vector3(1, 1, 1)));
    parts.push(g);
    return g;
  };
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const S = (p, r, sr) => M(new THREE.SphereGeometry(1, 12, 8), p, null, sr || V3(r, r, r));
  const JOINT = (a, b, ra, rb) => {
    const d = b.clone().sub(a), len = d.length();
    if (len < 1e-5) return;
    const g = new THREE.CylinderGeometry(rb, ra, len, 8, 1, false);
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    M(g, a.clone().add(b).multiplyScalar(0.5), q);
    S(a, ra); S(b, rb);
  };
  /* 手腕（接前臂） */
  JOINT(V3(0, -0.036, 0.002), V3(0, -0.008, 0), 0.028, 0.031);
  /* 掌心 / 手背：一个略扁的团 */
  S(V3(0, 0.006, 0.000), 1, V3(0.040, 0.040, 0.033));
  /* 指节一排（朝壁面那一侧拱起来） */
  for (let i = 0; i < 4; i++) {
    const x = -0.026 + i * 0.0173;
    S(V3(x, 0.036, -0.012), 1, V3(0.0115, 0.0125, 0.0135));
    /* 蜷起来的中节指骨：从指节往下前方包住岩点 */
    JOINT(V3(x, 0.034, -0.016), V3(x * 1.05, 0.012, -0.030), 0.0105, 0.0092);
    JOINT(V3(x * 1.05, 0.012, -0.030), V3(x * 1.06, -0.008, -0.026), 0.0092, 0.0080);
  }
  /* 拇指压在岩点侧面 */
  JOINT(V3(-0.032, -0.004, 0.008), V3(-0.040, 0.020, -0.014), 0.0125, 0.0105);
  JOINT(V3(-0.040, 0.020, -0.014), V3(-0.030, 0.034, -0.026), 0.0105, 0.0085);
  return mergeGeos(parts);
}
const handG = handGeo();

/* ==========================================================================
   解剖重建：照成年攀岩者的真实测量值做体块
   （肩-胯 0.50m、上臂 0.32、前臂 0.27、手 0.19、大腿 0.44、小腿 0.42、脚 0.26；
     肩宽 0.42、胸厚 0.24、腰宽 0.28、臀宽 0.34、头高 0.235、头宽 0.155）
   截面用超椭圆放样：躯干略带方感（背阔、肩胛、臀都有平面），四肢是椭圆。
   所有半径单位是“米”，整具身体再按 tlen/0.50 统一缩放。
   ========================================================================== */
function superPt(a, rx, rz, n) {
  const c = Math.cos(a), s = Math.sin(a), pw = 2 / (n || 2);
  return [Math.sign(c) * Math.pow(Math.abs(c), pw) * rx,
    Math.sign(s) * Math.pow(Math.abs(s), pw) * rz];
}
/* 沿 y 放样：secs = [{y, rx, rz, cx, cz, n, rzf, rzb}]，y 单调递增
   rzf / rzb = 前半（-z，胸腹面）/ 后半（+z，背面）各自的进深，
   让人体不是一根对称的香肠：胸往前鼓、背往后鼓、腰腹收、臀往后坐 */
function loftGeo(secs, radial, sub, capA, capB) {
  for (const s of secs) { if (s.rzf == null) s.rzf = s.rz; if (s.rzb == null) s.rzb = s.rz; }
  const m = secs.length, R = radial;
  const P = i => secs[Math.max(0, Math.min(m - 1, i))];
  const rings = [];
  for (let i = 0; i < m - 1; i++) {
    const s0 = P(i - 1), s1 = P(i), s2 = P(i + 1), s3 = P(i + 2);
    const f = (k, t) => {
      const p0 = s0[k] || 0, p1 = s1[k] || 0, p2 = s2[k] || 0, p3 = s3[k] || 0, t2 = t * t, t3 = t2 * t;
      return .5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
    };
    for (let k = 0; k < sub; k++) {
      const t = k / sub;
      rings.push({ y: f('y', t), rx: f('rx', t), rz: f('rz', t), cx: f('cx', t), cz: f('cz', t), n: Math.max(2, f('n', t) || 2) });
    }
  }
  rings.push({ y: secs[m - 1].y, rx: secs[m - 1].rx, rz: secs[m - 1].rz, cx: secs[m - 1].cx || 0, cz: secs[m - 1].cz || 0, n: Math.max(2, secs[m - 1].n || 2) });
  const spt = (s, a) => {
    const c = Math.cos(a), sn = Math.sin(a), pw = 2 / (s.n || 2);
    const rz = sn >= 0 ? (s.rzb == null ? s.rz : s.rzb) : (s.rzf == null ? s.rz : s.rzf);
    return [Math.sign(c) * Math.pow(Math.abs(c), pw) * s.rx,
      Math.sign(sn) * Math.pow(Math.abs(sn), pw) * rz];
  };
  const pos = [], uv = [], idx = [], NR = rings.length;
  for (let i = 0; i < NR; i++) {
    const s = rings[i];
    for (let j = 0; j <= R; j++) {
      const p = spt(s, j / R * Math.PI * 2);
      pos.push(p[0] + s.cx, s.y, p[1] + s.cz); uv.push(j / R, i / (NR - 1));
    }
  }
  for (let i = 0; i < NR - 1; i++) for (let j = 0; j < R; j++) {
    const a = i * (R + 1) + j, b = a + 1, c = a + R + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const cap = (s, flip) => {
    const base = pos.length / 3;
    pos.push(s.cx, s.y, s.cz); uv.push(.5, flip ? 0 : 1);
    for (let j = 0; j <= R; j++) {
      const p = spt(s, j / R * Math.PI * 2);
      pos.push(p[0] + s.cx, s.y, p[1] + s.cz); uv.push(j / R, flip ? 0 : 1);
    }
    for (let j = 0; j < R; j++) {
      const a = base, b = base + 1 + j, c = base + 2 + j;
      if (flip) idx.push(a, b, c); else idx.push(a, c, b);
    }
  };
  if (capA) cap(rings[0], true);
  if (capB) cap(rings[NR - 1], false);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return whiteColors(g);
}

/* ---- 躯干：胯(-0.17) → 腰 → 肋 → 胸 → 斜方 → 颈根 ----
   背面朝镜头，所以背阔的展开、肩胛的隆起、脊柱那道浅沟都要做出来。
   y 以“肩-胯距”为单位（0 = 胯，1 = 肩），半径是真实米数（按 0.55m 肩胯距） */
const BODY_G = (function () {
  /* rzf = 前面（胸腹，-z）进深，rzb = 后面（背、臀，+z）进深。
     胸往前鼓、肩胛和臀往后鼓、腰腹收，截面不再是左右对称的椭圆。 */
  const g = loftGeo([
    { y: -0.175, rx: 0.092, rzf: 0.064, rzb: 0.074, cz: 0.012, n: 2.30 },  /* 裆底 */
    { y: -0.105, rx: 0.150, rzf: 0.092, rzb: 0.128, cz: 0.010, n: 2.25 },  /* 臀（往后坐） */
    { y: -0.020, rx: 0.170, rzf: 0.098, rzb: 0.116, cz: 0.008, n: 2.20 },  /* 大转子（最宽） */
    { y: 0.100, rx: 0.162, rzf: 0.094, rzb: 0.104, cz: 0.004, n: 2.15 },
    { y: 0.220, rx: 0.127, rzf: 0.092, rzb: 0.094, cz: 0.000, n: 2.15 },   /* 腰最细（腰窝） */
    { y: 0.340, rx: 0.140, rzf: 0.098, rzb: 0.102, cz: -0.002, n: 2.15 },
    { y: 0.460, rx: 0.164, rzf: 0.112, rzb: 0.116, cz: -0.004, n: 2.15 },  /* 下肋 */
    { y: 0.580, rx: 0.191, rzf: 0.116, rzb: 0.128, cz: -0.004, n: 2.15 },  /* 背阔最厚 */
    { y: 0.700, rx: 0.196, rzf: 0.142, rzb: 0.118, cz: -0.004, n: 2.20 },  /* 胸（前凸最多） */
    { y: 0.820, rx: 0.206, rzf: 0.120, rzb: 0.132, cz: -0.002, n: 2.25 },  /* 肩胛（后凸最鼓） */
    { y: 0.920, rx: 0.200, rzf: 0.100, rzb: 0.118, cz: 0.000, n: 2.25 },   /* 锁骨 */
    { y: 1.000, rx: 0.170, rzf: 0.082, rzb: 0.096, cz: 0.004, n: 2.20 },   /* 肩峰 / 斜方 */
    { y: 1.060, rx: 0.116, rzf: 0.068, rzb: 0.078, cz: 0.008, n: 2.15 },
    { y: 1.120, rx: 0.072, rzf: 0.058, rzb: 0.062, cz: 0.010, n: 2.10 }    /* 颈根 */
  ], 44, 4, true, false);
  /* 表面雕刻：后面（脊柱沟、竖脊肌、肩胛、臀沟），前面（胸肌、胸骨沟、腹肌、腹沟）。
     同时把这些凹处压暗一点顶点色，做出"肉不是一块板"的体积感 */
  const p = g.attributes.position, col = g.attributes.color;
  const G2 = (a, b) => Math.exp(-Math.pow(a / b, 2));
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), bx = Math.abs(x);
    let shade = 1;
    if (z > 0.02) {
      /* 背面 */
      const furrow = G2(bx, 0.030) * Math.exp(-Math.pow((y - 0.55) / 0.34, 2));          /* 脊柱沟 */
      const erector = G2(bx - 0.052, 0.032) * Math.exp(-Math.pow((y - 0.50) / 0.30, 2)); /* 竖脊肌 */
      const lat = G2(bx - 0.118, 0.045) * Math.exp(-Math.pow((y - 0.500) / 0.115, 2));   /* 背阔外沿 */
      const scap = G2(bx - 0.086, 0.055) * Math.exp(-Math.pow((y - 0.790) / 0.075, 2));  /* 肩胛 */
      const spineTop = G2(bx, 0.028) * Math.exp(-Math.pow((y - 0.93) / 0.09, 2));        /* 颈后沟 */
      const glute = G2(bx - 0.058, 0.050) * Math.exp(-Math.pow((y + 0.095) / 0.070, 2)); /* 臀部两瓣 */
      const crease = G2(x, 0.026) * Math.exp(-Math.pow((y + 0.045) / 0.075, 2));         /* 臀沟 */
      const dz = -0.020 * furrow + 0.011 * erector + 0.011 * lat + 0.016 * scap
        - 0.007 * spineTop + 0.013 * glute - 0.013 * crease;
      p.setZ(i, z + dz * (z > 0.05 ? 1 : z / 0.05));
      shade = 1 - 0.40 * furrow - 0.34 * spineTop - 0.40 * crease;
    } else if (z < -0.02) {
      /* 正面（胸腹）：z 越负越朝前，凸起就是 z 更负 */
      const pec = G2(bx - 0.064, 0.048) * Math.exp(-Math.pow((y - 0.722) / 0.068, 2));   /* 胸肌 */
      const pecLow = G2(bx - 0.058, 0.050) * Math.exp(-Math.pow((y - 0.655) / 0.045, 2));/* 胸肌下缘饱满 */
      const sternum = G2(bx, 0.017) * Math.exp(-Math.pow((y - 0.745) / 0.115, 2));        /* 胸骨沟 */
      const absU = G2(bx - 0.036, 0.032) * Math.exp(-Math.pow((y - 0.360) / 0.058, 2));  /* 上腹 */
      const absL = G2(bx - 0.038, 0.034) * Math.exp(-Math.pow((y - 0.235) / 0.050, 2));  /* 下腹 */
      const linea = G2(bx, 0.014) * Math.exp(-Math.pow((y - 0.300) / 0.150, 2));          /* 腹白线 */
      const obl = G2(bx - 0.108, 0.040) * Math.exp(-Math.pow((y - 0.290) / 0.120, 2));    /* 腹外斜 */
      const ribs = G2(bx - 0.090, 0.055) * Math.exp(-Math.pow((y - 0.480) / 0.075, 2));   /* 下部肋骨 */
      const dz = 0.017 * pec + 0.010 * pecLow - 0.008 * sternum + 0.008 * absU
        + 0.006 * absL - 0.006 * linea + 0.006 * obl + 0.005 * ribs;
      p.setZ(i, z - dz * (z < -0.05 ? 1 : -z / 0.05));
      shade = 1 - 0.34 * sternum - 0.30 * linea;
    }
    /* 越靠侧面的地方压暗一点，背才不是一块平涂的板 */
    const rxHere = 0.10 + 0.10 * Math.min(1, Math.max(0, (y + 0.18) / 1.0));
    const sideT = Math.min(1, Math.pow(bx / rxHere, 3));
    shade *= 1 - 0.16 * sideT;
    if (col) { const c = col.getX(i) * shade; col.setXYZ(i, c, c, c); }
  }
  p.needsUpdate = true;
  if (col) col.needsUpdate = true;
  g.computeVertexNormals();
  return g;
})();

/* 攀岩短裤：罩住胯和腿根，压在外套下摆外面（外套塞进裤子，露出一圈裤腰） */
const SHORTS_G = loftGeo([
  { y: -0.200, rx: 0.092, rz: 0.074, cz: 0.014, n: 2.4 },
  { y: -0.120, rx: 0.126, rz: 0.094, cz: 0.014, n: 2.5 },
  { y: -0.020, rx: 0.138, rz: 0.098, cz: 0.010, n: 2.4 },
  { y: 0.075, rx: 0.140, rz: 0.096, cz: 0.005, n: 2.3 },
  { y: 0.160, rx: 0.136, rz: 0.092, cz: 0.002, n: 2.3 }
], 22, 3, true, false);

/* ---- 四肢：肩→肘、肘→腕、髋→膝、膝→踝。y 归一化 0..1，半径按真实米数 ---- */
const UPPER_ARM_G = loftGeo([
  { y: 0, rx: 0.049, rz: 0.046, n: 2.2 },      /* 三角肌下缘 */
  { y: 0.10, rx: 0.052, rz: 0.048, n: 2.2 },   /* 三角肌最粗 */
  { y: 0.30, rx: 0.046, rz: 0.043, n: 2.1 },   /* 肱二头肌 */
  { y: 0.52, rx: 0.043, rz: 0.040, n: 2.1 },
  { y: 0.76, rx: 0.038, rz: 0.036, n: 2.1 },
  { y: 0.93, rx: 0.032, rz: 0.031, n: 2.0 },   /* 肘上收细 */
  { y: 1, rx: 0.030, rz: 0.030, n: 2.0 }
], 16, 3, false, false);
const FORE_ARM_G = loftGeo([
  { y: 0, rx: 0.031, rz: 0.030, n: 2.0 },      /* 肘 */
  { y: 0.16, rx: 0.040, rz: 0.036, n: 2.1 },   /* 前臂肌腹 */
  { y: 0.38, rx: 0.041, rz: 0.035, n: 2.1 },
  { y: 0.62, rx: 0.034, rz: 0.030, n: 2.05 },
  { y: 0.84, rx: 0.026, rz: 0.023, n: 2.0 },
  { y: 1, rx: 0.022, rz: 0.019, n: 2.0 }       /* 腕 */
], 16, 3, false, false);
const THIGH_G = loftGeo([
  { y: 0, rx: 0.086, rz: 0.092, n: 2.2 },      /* 腿根 */
  { y: 0.18, rx: 0.082, rz: 0.088, n: 2.2 },
  { y: 0.42, rx: 0.072, rz: 0.078, n: 2.15 },
  { y: 0.72, rx: 0.060, rz: 0.064, n: 2.1 },
  { y: 0.94, rx: 0.052, rz: 0.055, n: 2.05 },  /* 髌上 */
  { y: 1, rx: 0.050, rz: 0.052, n: 2.05 }
], 18, 3, false, false);
const SHIN_G = loftGeo([
  { y: 0, rx: 0.052, rz: 0.054, n: 2.05 },     /* 膝下 */
  { y: 0.14, rx: 0.055, rz: 0.060, n: 2.1 },   /* 小腿肚 */
  { y: 0.34, rx: 0.050, rz: 0.058, n: 2.1 },
  { y: 0.62, rx: 0.038, rz: 0.042, n: 2.05 },
  { y: 0.88, rx: 0.028, rz: 0.030, n: 2.0 },
  { y: 1, rx: 0.024, rz: 0.026, n: 2.0 }       /* 踝 */
], 16, 3, false, false);
/* 袖子：比上臂粗 6mm，只包到上臂 62% */
const SLEEVE_G = loftGeo([
  { y: 0, rx: 0.055, rz: 0.052, n: 2.3 },
  { y: 0.12, rx: 0.059, rz: 0.055, n: 2.3 },
  { y: 0.40, rx: 0.053, rz: 0.050, n: 2.2 },
  { y: 0.62, rx: 0.049, rz: 0.046, n: 2.2 },
  { y: 0.64, rx: 0.048, rz: 0.045, n: 2.2 }
], 16, 3, false, false);
/* 裤腿：大腿一段、小腿一段，踝口收一圈（攀岩裤是收口的，不拖地） */
const PANT_UP_G = loftGeo([
  { y: 0, rx: 0.096, rz: 0.101, n: 2.0 },
  { y: 0.18, rx: 0.093, rz: 0.097, n: 2.0 },
  { y: 0.42, rx: 0.083, rz: 0.089, n: 2.0 },
  { y: 0.72, rx: 0.070, rz: 0.074, n: 2.0 },
  { y: 0.94, rx: 0.059, rz: 0.062, n: 2.0 },
  { y: 1, rx: 0.057, rz: 0.059, n: 2.0 }
], 18, 3, true, true);
const PANT_LO_G = loftGeo([
  { y: 0, rx: 0.057, rz: 0.059, n: 2.0 },
  { y: 0.12, rx: 0.059, rz: 0.064, n: 2.0 },
  { y: 0.34, rx: 0.054, rz: 0.059, n: 2.0 },
  { y: 0.62, rx: 0.043, rz: 0.047, n: 2.0 },
  { y: 0.86, rx: 0.033, rz: 0.036, n: 2.0 },
  { y: 1, rx: 0.030, rz: 0.032, n: 2.0 }
], 18, 3, true, true);

/* ---- 攀岩鞋：脚跟→足弓→前掌→下勾的鞋头，鞋底另做一层橡胶 ---- */
const SHOE_G = (function () {
  const secs = [
    { y: -0.082, rx: 0.024, rz: 0.026, cz: 0.030, n: 2.4 },  /* 脚跟底 */
    { y: -0.050, rx: 0.032, rz: 0.034, cz: 0.034, n: 2.4 },
    { y: -0.010, rx: 0.034, rz: 0.038, cz: 0.038, n: 2.4 },  /* 踝下最厚 */
    { y: 0.035, rx: 0.030, rz: 0.028, cz: 0.026, n: 2.5 },   /* 足背凹 */
    { y: 0.085, rx: 0.042, rz: 0.024, cz: 0.020, n: 2.5 },   /* 前掌最宽 */
    { y: 0.135, rx: 0.040, rz: 0.020, cz: 0.016, n: 2.5 },
    { y: 0.175, rx: 0.030, rz: 0.015, cz: 0.012, n: 2.5 },   /* 鞋头 */
    { y: 0.196, rx: 0.014, rz: 0.009, cz: 0.008, n: 2.4 }    /* 鞋尖（下勾） */
  ];
  const g = loftGeo(secs, 18, 2, true, true);
  /* 底部压平：鞋底是平的，不是一根香肠 */
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) < 0.03 && p.getZ(i) < 0.012) p.setZ(i, 0.004);
  }
  p.needsUpdate = true; g.computeVertexNormals();
  /* 把原点挪到“鞋尖踏面”：鞋尖在 y=0.196 处 */
  g.translate(0, -0.196, -0.010);
  return g;
})();
const SOLE_G = (function () {
  const g = loftGeo([
    { y: -0.078, rx: 0.022, rz: 0.010, cz: -0.002, n: 2.6 },
    { y: -0.040, rx: 0.030, rz: 0.011, cz: -0.002, n: 2.6 },
    { y: 0.020, rx: 0.028, rz: 0.010, cz: -0.002, n: 2.6 },
    { y: 0.080, rx: 0.040, rz: 0.010, cz: -0.002, n: 2.6 },
    { y: 0.140, rx: 0.038, rz: 0.009, cz: -0.002, n: 2.6 },
    { y: 0.180, rx: 0.028, rz: 0.008, cz: -0.002, n: 2.6 },
    { y: 0.200, rx: 0.012, rz: 0.006, cz: -0.002, n: 2.4 }
  ], 16, 2, true, true);
  g.translate(0, -0.196, -0.004);
  return g;
})();

/* ---- 头：颅骨放样（下巴→下颌角→颧→额→颅顶），前脸平、后脑鼓。
   y 用 ±1 表示下巴/颅顶，实例上按 头宽16.5 / 高23.5 / 深18.5cm 缩放 ---- */
const HEAD_G = loftGeo([
  { y: -1.00, rx: 0.26, rz: 0.32, cz: 0.045, n: 2.2 },   /* 下巴尖 */
  { y: -0.90, rx: 0.50, rz: 0.55, cz: 0.038, n: 2.3 },
  { y: -0.78, rx: 0.68, rz: 0.71, cz: 0.026, n: 2.5 },   /* 下颌角 */
  { y: -0.60, rx: 0.80, rz: 0.83, cz: 0.014, n: 2.6 },   /* 腮 */
  { y: -0.35, rx: 0.90, rz: 0.92, cz: 0.004, n: 2.7 },   /* 颧 */
  { y: -0.10, rx: 0.97, rz: 0.97, cz: -0.002, n: 2.7 },
  { y: 0.15, rx: 1.00, rz: 0.99, cz: -0.006, n: 2.7 },   /* 额 */
  { y: 0.38, rx: 0.96, rz: 0.96, cz: -0.006, n: 2.6 },
  { y: 0.62, rx: 0.83, rz: 0.85, cz: -0.004, n: 2.4 },
  { y: 0.84, rx: 0.58, rz: 0.62, cz: 0.000, n: 2.2 },
  { y: 0.96, rx: 0.28, rz: 0.32, cz: 0.004, n: 2.0 },
  { y: 1.00, rx: 0.07, rz: 0.09, cz: 0.006, n: 2.0 }
], 26, 4, true, true);

/* ---- 手：抓点的手是“手指扣住岩点边缘、掌根压住点面”，不是一颗拳头的球。
   local: +Y 从腕指向指根，+Z 指向镜头（手背），-Z 朝墙（掌心） ---- */
function tubeBetween(a, b, r1, r2, seg) {
  const d = new THREE.Vector3().subVectors(b, a), len = d.length();
  if (len < 1e-5) return null;
  const g = new THREE.CylinderGeometry(r2, r1, len, seg || 8, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  g.applyMatrix4(new THREE.Matrix4().compose(
    new THREE.Vector3().addVectors(a, b).multiplyScalar(.5), q, new THREE.Vector3(1, 1, 1)));
  return g;
}
function ballGeo(p, r, sx, sy, sz) {
  const g = new THREE.SphereGeometry(1, 10, 8);
  g.applyMatrix4(new THREE.Matrix4().compose(p, new THREE.Quaternion(), new THREE.Vector3(r * (sx || 1), r * (sy || 1), r * (sz || 1))));
  return g;
}
/* side = +1 右手 / -1 左手（镜子只翻 x，几何三角形绕向一并翻） */
function handGeoGrip(side) {
  const parts = [];
  const V = (x, y, z) => new THREE.Vector3(side * x, y, z);
  /* 掌：腕 2.2cm 厚 → 指根 2.8cm 厚，宽 4.6 → 9.2cm */
  const palm = loftGeo([
    { y: 0, rx: 0.023, rz: 0.019, n: 2.9 },
    { y: 0.030, rx: 0.034, rz: 0.021, n: 2.9 },
    { y: 0.062, rx: 0.042, rz: 0.023, n: 2.9 },
    { y: 0.088, rx: 0.044, rz: 0.024, n: 2.8 },
    { y: 0.100, rx: 0.042, rz: 0.022, n: 2.8 }
  ], 14, 2, true, true);
  /* 掌根往 -Z 压一点（掌心贴住岩点正面） */
  palm.translate(0, 0, -0.004);
  parts.push(palm);
  /* 四指：从指根起分三段往 -Z、再往下钩，勾住岩点上沿 */
  const F = [
    { x: 0.033, len: [0.030, 0.024, 0.020], r: 0.0088, a: [58, 96, 132] },
    { x: 0.011, len: [0.033, 0.026, 0.021], r: 0.0090, a: [54, 92, 128] },
    { x: -0.011, len: [0.031, 0.025, 0.020], r: 0.0086, a: [60, 98, 134] },
    { x: -0.032, len: [0.026, 0.020, 0.017], r: 0.0076, a: [64, 102, 138] }
  ];
  for (const f of F) {
    let p0 = V(f.x, 0.098, -0.004);
    let dir = 0;
    for (let k = 0; k < 3; k++) {
      dir += f.a[k];
      const rad = dir * Math.PI / 180;
      /* 沿着 Y 起算，绕 X 轴往 -Z 卷 */
      const p1 = p0.clone().add(new THREE.Vector3(0, Math.cos(rad) * f.len[k], -Math.sin(rad) * f.len[k]));
      const g = tubeBetween(p0, p1, f.r * (1 - k * 0.12), f.r * (1 - (k + 1) * 0.12), 7);
      if (g) parts.push(g);
      parts.push(ballGeo(p1, f.r * (1 - (k + 1) * 0.12) * 1.05));
      p0 = p1;
    }
  }
  /* 拇指：从掌根外侧斜着压到岩点侧面 */
  {
    const a0 = V(0.040, 0.012, -0.006);
    const a1 = V(0.054, 0.040, -0.028);
    const a2 = V(0.040, 0.070, -0.048);
    const g1 = tubeBetween(a0, a1, 0.0125, 0.0105, 8); if (g1) parts.push(g1);
    const g2 = tubeBetween(a1, a2, 0.0105, 0.0088, 8); if (g2) parts.push(g2);
    parts.push(ballGeo(a1, 0.0112), ballGeo(a2, 0.0092));
  }
  return mergeGeos(parts);
}
function handGeoOpen(side) {
  const parts = [];
  const V = (x, y, z) => new THREE.Vector3(side * x, y, z);
  const palm = loftGeo([
    { y: 0, rx: 0.023, rz: 0.018, n: 2.9 },
    { y: 0.032, rx: 0.035, rz: 0.019, n: 2.9 },
    { y: 0.064, rx: 0.043, rz: 0.020, n: 2.9 },
    { y: 0.090, rx: 0.045, rz: 0.020, n: 2.8 },
    { y: 0.100, rx: 0.043, rz: 0.018, n: 2.8 }
  ], 14, 2, true, true);
  parts.push(palm);
  const F = [
    { x: 0.033, len: [0.032, 0.024, 0.019], a: [12, 30, 26] },
    { x: 0.011, len: [0.035, 0.026, 0.020], a: [8, 26, 22] },
    { x: -0.012, len: [0.033, 0.025, 0.019], a: [10, 28, 24] },
    { x: -0.033, len: [0.027, 0.020, 0.016], a: [14, 32, 28] }
  ];
  for (const f of F) {
    let p0 = V(f.x, 0.098, 0.0), dir = 0;
    for (let k = 0; k < 3; k++) {
      dir += f.a[k];
      const rad = dir * Math.PI / 180;
      const p1 = p0.clone().add(new THREE.Vector3(0, Math.cos(rad) * f.len[k], -Math.sin(rad) * f.len[k]));
      const g = tubeBetween(p0, p1, 0.0088 * (1 - k * 0.12), 0.0088 * (1 - (k + 1) * 0.12), 7);
      if (g) parts.push(g);
      parts.push(ballGeo(p1, 0.0092 * (1 - (k + 1) * 0.12)));
      p0 = p1;
    }
  }
  {
    const a0 = V(0.038, 0.014, 0.004), a1 = V(0.056, 0.040, -0.006), a2 = V(0.046, 0.066, -0.016);
    const g1 = tubeBetween(a0, a1, 0.0125, 0.0105, 8); if (g1) parts.push(g1);
    const g2 = tubeBetween(a1, a2, 0.0105, 0.0088, 8); if (g2) parts.push(g2);
    parts.push(ballGeo(a1, 0.0112), ballGeo(a2, 0.0092));
  }
  return mergeGeos(parts);
}
const HAND_R_GRIP = handGeoGrip(1), HAND_L_GRIP = handGeoGrip(-1);
const HAND_R_OPEN = handGeoOpen(1), HAND_L_OPEN = handGeoOpen(-1);

/* 头颅的实际尺寸（FIG.head 是归一化烘出来的，按包围盒缩到真实头高） */
const HEAD_BOX = (function () {
  const b = new THREE.Box3().setFromBufferAttribute(FIG.head.attributes.position);
  return { size: b.getSize(new THREE.Vector3()), center: b.getCenter(new THREE.Vector3()) };
})();

/* 关节接触影：一张径向渐变的暗片，压在手/腿与躯干的交界处 */
const occlTex = (function () {
  const S = 64, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 1, S / 2, S / 2, S / 2);
  rg.addColorStop(0, 'rgba(0,0,0,.62)');
  rg.addColorStop(.55, 'rgba(0,0,0,.26)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, S, S);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();
const occlGeo = new THREE.PlaneGeometry(1, 1);
const occlMat = new THREE.MeshBasicMaterial({ map: occlTex, transparent: true, depthWrite: false, opacity: .55 });
const occlPool = [];
let occlI = 0;
function occl(p, size) {
  let m = occlPool[occlI];
  if (!m) { m = new THREE.Mesh(occlGeo, occlMat); m.renderOrder = 3; climber.add(m); occlPool.push(m); }
  m.visible = true;
  m.position.copy(p);
  m.scale.set(size, size, 1);
  occlI++;
  return m;
}

/* 网格池：每帧复用同一批 mesh，避免每帧 new/dispose 造成卡顿与 GC */
const pool = [];
let poolI = 0;
function slot(geo, mat) {
  let m = pool[poolI];
  if (!m) { m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = false; /* 只投影，不接收：避免岩壁沟槽把自己人整个遮黑 */ climber.add(m); pool.push(m); }
  else { if (m.geometry !== geo) m.geometry = geo; m.material = mat; }
  m.visible = true; m.rotation.set(0, 0, 0);
  poolI++;
  return m;
}
function seg(a, b, r, mat, geo) {
  const m = slot(geo || torch, mat);
  const v = new THREE.Vector3().subVectors(b, a);
  const len = v.length() || 1e-4;
  m.position.copy(a).addScaledVector(v, .5);
  m.scale.set(r * 1.05, len, r * 0.94);
  m.quaternion.setFromUnitVectors(UP, v.normalize());
  return m;
}
function ball(p, r, mat, sy, sx, sz) {
  const m = slot(sph, mat);
  m.position.copy(p); m.quaternion.identity();
  m.scale.set(r * (sx || 1), (sy || 1) * r, r * (sz || 1));
  return m;
}
/* 按给定朝向摆一个体块：手、鞋都用它，免得再靠雕刻件的默认朝向 */
function oball(geo, mat, p, yDir, zHint, sx, sy, sz) {
  const m = slot(geo, mat);
  m.position.copy(p);
  m.quaternion.copy(basisQuat(yDir, zHint));
  m.scale.set(sx, sy, sz);
  return m;
}
const UP = new THREE.Vector3(0, 1, 0);
const TO_WALL = new THREE.Vector3(0, 0, -1);      /* 指向岩壁 */
const FROM_WALL = new THREE.Vector3(0, 0, 1);     /* 背离岩壁（朝镜头） */
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
const _q1 = new THREE.Quaternion();
const _mBasis = new THREE.Matrix4();
const _bX = new THREE.Vector3(), _bY = new THREE.Vector3(), _bZ = new THREE.Vector3();

/* 用“某个轴朝哪、某个面朝哪”算朝向：四肢、手、鞋都靠它摆正 */
function basisQuat(yDir, zHint) {
  _bY.copy(yDir).normalize();
  _bZ.copy(zHint).addScaledVector(_bY, -zHint.dot(_bY));
  if (_bZ.lengthSq() < 1e-6) _bZ.set(0, 0, 1).addScaledVector(_bY, -_bY.z);
  _bZ.normalize();
  _bX.crossVectors(_bY, _bZ).normalize();
  _mBasis.makeBasis(_bX, _bY, _bZ);
  return _q1.setFromRotationMatrix(_mBasis);
}

function ikJoint(A, C, L1, L2, poleDir, out) {
  const dir = new THREE.Vector3().subVectors(C, A);
  const d = Math.max(1e-4, dir.length());
  dir.multiplyScalar(1 / d);
  const a = (d * d + L1 * L1 - L2 * L2) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  const pole = poleDir.clone().addScaledVector(dir, -poleDir.dot(dir));
  if (pole.lengthSq() < 1e-8) pole.set(0, -1, 0);
  pole.normalize();
  return out.copy(A).addScaledVector(dir, a).addScaledVector(pole, h);
}


/* ---------- 连续肢体：把肩→肘→腕、髋→膝→踝各做成一整根管 ----------
   以前每段骨头都是一个独立的旋转体，肘和膝靠一个球盖住接缝，
   放大以后就是“塑料管 + 球形关节”的人偶。这里沿骨骼点做一次放样：
   Catmull-Rom 取脊线、半径沿骨长平滑插值、平行传输定截面朝向，
   一整根管子从肩长到腕，皮肉是连续的。袖子、短裤是同法的一层壳。
   注意：管子的几何没有 color 属性，必须配非 vertexColors 的材质。 */
function syncClimber(G) {
  const hook = H();
  poolI = 0;
  occlI = 0;
  if (!G || !G.body || !G.limbs || !G.limbs.length) {
    for (const m of pool) m.visible = false;
    for (const m of occlPool) m.visible = false;
    if (aoQuad) aoQuad.visible = false;
    return;
  }

  const b = G.body;
  /* rig 给的 z 本身就是“离壁多少厘米”（肩 19cm / 髋 25cm），
     所以整个人直接贴在壁面上 —— 之前多顶出去的 28cm 就是“浮在墙前”的元凶 */
  let minD = depthAt(b.x, b.y);
  for (let ix = -2; ix <= 2; ix++) for (let iy = -2; iy <= 2; iy++) {
    const d = depthAt(b.x + ix * 0.16, b.y + iy * 0.22);
    if (d < minD) minD = d;
  }
  climber.position.z = -minD + 0.014;

  /* 先把四条肢体的骨骼点解出来（和 2.5D 用的是同一个 limbRig） */
  const rigs = [];
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i];
    let r = null;
    if (L) { try { r = hook.rig(L); } catch (e) { r = null; } }
    rigs.push(r);
  }
  const ZS = 0.56;
  const V = (r, k) => new THREE.Vector3(b.x + r[k][0] / 100, b.y - r[k][1] / 100, r[k][2] / 100 * ZS);

  /* 肩 = 两只手根部；髋 = 两只脚根部 */
  let sh = new THREE.Vector3(b.x, b.y + 0.26, 0.19);
  let hip = new THREE.Vector3(b.x, b.y - 0.16, 0.25);
  if (rigs[0] && rigs[1]) sh = V(rigs[0], 'a').add(V(rigs[1], 'a')).multiplyScalar(.5);
  if (rigs[2] && rigs[3]) hip = V(rigs[2], 'a').add(V(rigs[3], 'a')).multiplyScalar(.5);

  const axis = new THREE.Vector3().subVectors(sh, hip);
  const tlen = Math.max(0.26, axis.length());
  const up = axis.clone().normalize();
  const side = new THREE.Vector3().crossVectors(up, TO_WALL).normalize();

  /* ---- 体型比例：所有横向尺寸都由“肩-胯距”推出来，人才不会被拉成玩具 ---- */
  const BS = tlen / 0.55;
  if (window.__DBG_FIT !== false) {
    window.__FIT = {
      tlen: +tlen.toFixed(3), BS: +BS.toFixed(3),
      arm: rigs[0] ? +V(rigs[0], 'a').distanceTo(V(rigs[0], 'c')).toFixed(3) : null,
      leg: rigs[2] ? +V(rigs[2], 'a').distanceTo(V(rigs[2], 'c')).toFixed(3) : null,
      headH: +(0.236 * BS).toFixed(3)
    };
  }

  /* ---- 躯干：胯→腰→肋→胸→斜方一体放样，背阔/肩胛/脊柱沟都雕在网格里 ---- */
  const torso = slot(BODY_G, MAT.jacket);
  torso.position.copy(hip);
  torso.quaternion.copy(basisQuat(up, FROM_WALL));
  torso.scale.set(BS, tlen, BS);

  /* ---- 攀岩短裤：罩住胯与腿根，外套下摆塞进裤腰 ---- */
  const shorts = slot(SHORTS_G, MAT.pants);
  shorts.position.copy(hip);
  shorts.quaternion.copy(basisQuat(up, FROM_WALL));
  shorts.scale.set(BS, tlen, BS);

  /* ---- 安全带：腰带贴着裤腰，不是套一圈呼啦圈 ---- */
  const belt = slot(torusGeo, MAT.harness);
  belt.position.copy(hip).addScaledVector(up, 0.045 * tlen);
  belt.quaternion.setFromUnitVectors(FROM_WALL, up);
  belt.scale.set(0.150 * BS, 0.132 * BS, 0.024 * BS);
  /* 腿环：从腰侧斜着绕到腿根，贴着裤子 */
  for (let i = 2; i < 4; i++) {
    if (!rigs[i]) continue;
    const A = V(rigs[i], 'a');
    seg(hip.clone().addScaledVector(up, 0.012).addScaledVector(side, (A.x > b.x ? 1 : -1) * 0.052 * BS), A, 0.013 * BS, MAT.strap, torch);
  }

  /* ---- 粉袋（挂在腰侧后下方，不挡裆） ---- */
  const bagP = hip.clone().addScaledVector(up, -0.085 * tlen).addScaledVector(side, 0.152 * BS).addScaledVector(TO_WALL, 0.055 * BS);
  const bag = ball(bagP, 0.033 * BS, MAT.chalk, 1.30, 1, .78);
  bag.quaternion.copy(basisQuat(up, TO_WALL));
  ball(bagP.clone().addScaledVector(up, 0.048 * tlen).addScaledVector(TO_WALL, 0.008), 0.024 * BS, MAT.strap, 1.7, 1.15, 1);

  /* ---- 脖子 / 头 / 头盔 ----
     头略朝镜头转 26°：是「回头瞥一眼」，不是把五官画在脑后 —— 之前所有五官都摆在
     FROM_WALL 方向，等于后脑勺上长了一张脸，怎么调都像戴护目镜。 */
  const neckB = sh.clone().addScaledVector(up, 0.010);
  const neckT = sh.clone().addScaledVector(up, 0.092 * BS);
  seg(neckB, neckT, 0.050 * BS, MAT.skinP, torch);
  /* 立领：领口一圈布边，脖子不是直接插在肩膀上 */
  {
    const collar = slot(torusGeo, MAT.jacketDark);
    collar.position.copy(neckB).addScaledVector(up, 0.004 * BS);
    collar.quaternion.setFromUnitVectors(FROM_WALL, up);
    collar.scale.set(0.060 * BS, 0.052 * BS, 0.008 * BS);
  }
  /* 斜方肌的坡：从颈根斜着落到两侧肩头，脖子不是插在肩上的一根管 */
  for (const sgn of [-1, 1]) {
    const a = sh.clone().addScaledVector(side, sgn * 0.062 * BS).addScaledVector(up, 0.026 * BS);
    ball(a, 0.050 * BS, MAT.jacket, .82, 1.02, .94);
  }

  const headC = sh.clone().addScaledVector(up, 0.183 * BS).addScaledVector(TO_WALL, 0.002);
  /* 人在爬墙，脸本来就该朝着墙。以前把五官冲着镜头，等于把脸画在后脑勺上；
     现在脸朝墙、只转 0.30 rad（抬头看下一个点的角度），从后面看得到侧脸和耳朵。 */
  const faceDir = TO_WALL.clone().applyAxisAngle(up, 0.30).normalize();
  const sideH = new THREE.Vector3().crossVectors(up, faceDir).normalize();
  const qHead = basisQuat(up, faceDir);
  /* 真实头：宽 16.5 / 高 23.5 / 深 18.5cm，由肩胯距推出来。
     之前用雕刻头，颅骨偏窄长、又带着一圈暗色“兜帽”，侧脸看像戴头套；
     现在改用和身体同一套放样：颅骨、下颌、颧骨是连续的，光也在同一个方向上。 */
  const hrx = 0.0825 * BS, hry = 0.1175 * BS, hrz = 0.0925 * BS;
  const hd = slot(HEAD_G, MAT.skin);
  hd.quaternion.copy(qHead);
  hd.scale.set(hrx, hry, hrz);
  hd.position.copy(headC);
  /* 短发：后半个颅骨的壳（半球朝后），发际线落在耳前，不会盖到脸 */
  {
    const hair = slot(helmGeo, MAT.hair);
    hair.position.copy(headC).addScaledVector(up, hry * 0.02).addScaledVector(faceDir, -hrz * 0.02);
    hair.quaternion.copy(basisQuat(faceDir.clone().negate(), up));
    hair.scale.set(hrx * 1.030, hrz * 1.00, hry * 0.97);
  }

  /* 头盔：包住颅顶，边缘压在眉弓上方（尺寸必须按头的实际半径给，不能按 BS） */
  const helm = slot(helmGeo, MAT.helmet);
  helm.position.copy(headC).addScaledVector(up, -0.010 * hry);
  helm.quaternion.copy(qHead);
  helm.scale.set(hrx * 1.17, hry * 1.21, hrz * 1.19);
  helm.castShadow = false; helm.userData.noShadow = true;
  /* 盔沿：贴着盔口一圈稍暗的边，落在眉线以上 */
  const brim = slot(torusGeo, MAT.helmetDark);
  brim.position.copy(headC).addScaledVector(up, hry * 0.20);
  brim.quaternion.copy(qHead);
  brim.scale.set(hrx * 1.19, hrz * 1.21, hry * 0.050);
  brim.castShadow = false; brim.userData.noShadow = true;
  /* 头盔上的通风槽 */
  for (const sgn of [-1, 1]) {
    seg(headC.clone().addScaledVector(up, hry * 0.72).addScaledVector(sideH, sgn * hrx * 0.34).addScaledVector(faceDir, -hrz * 0.30),
      headC.clone().addScaledVector(up, hry * 0.52).addScaledVector(sideH, sgn * hrx * 0.38).addScaledVector(faceDir, hrz * 0.46),
      hrx * 0.055, MAT.helmetDark, torch).castShadow = false;
  }
  /* 头发：一层贴着后脑的短发（盔沿下露出来），正面不盖脸 */
  {
    const hairCap = null;




  }
  /* 后颈露出的一小撮 */
  {
    const hairB = slot(sph, MAT.hair);
    hairB.position.copy(headC).addScaledVector(up, -hry * 0.62).addScaledVector(faceDir, -hrz * 0.52);
    hairB.quaternion.copy(qHead);
    hairB.scale.set(hrx * 0.58, hry * 0.22, hrz * 0.40);
  }
  /* 耳朵 */
  for (const sgn of [-1, 1]) {
    const ear = slot(sph, MAT.skinP);
    ear.position.copy(headC).addScaledVector(sideH, sgn * hrx * 0.95).addScaledVector(up, -hry * 0.04).addScaledVector(faceDir, -hrz * 0.14);
    ear.quaternion.copy(qHead);
    ear.scale.set(hrx * 0.14, hry * 0.26, hrz * 0.22);
  }

  /* ---- 五官：按 23.5cm 头高的真实比例贴在新颅骨表面（眼在头中线、瞳距 6.4cm） ---- */
  {
    const FH = (du, ds, df) => headC.clone()
      .addScaledVector(up, du * hry).addScaledVector(sideH, ds * hrx).addScaledVector(faceDir, df * hrz);
    for (const sgn of [-1, 1]) {
      /* 眼白 + 虹膜 + 高光 */
      const ew = oball(sph, MAT.eyeWhite, FH(0.04, sgn * 0.38, 0.955), up, faceDir, hrx * 0.20, hry * 0.095, hrz * 0.075);
      ew.castShadow = false;
      const ir = oball(sph, MAT.eye, FH(0.04, sgn * 0.38, 1.005), up, faceDir, hrx * 0.088, hry * 0.052, hrz * 0.030);
      ir.castShadow = false;
      const hl = oball(sph, MAT.chalk, FH(0.062, sgn * 0.405, 1.008), up, faceDir, hrx * 0.030, hry * 0.026, hrz * 0.012);
      hl.castShadow = false;
      /* 上眼睑：一道压下去的阴影，眼睛才有厚度 */
      seg(FH(0.085, sgn * 0.22, 0.955), FH(0.088, sgn * 0.55, 0.900), hrx * 0.045, MAT.skinP, torch);
      /* 眉毛：细、往外略上扬 */
      seg(FH(0.175, sgn * 0.18, 0.935), FH(0.200, sgn * 0.56, 0.860), hrx * 0.048, MAT.brow, torch);
      /* 颧骨：一点点体积，正面才不是一张平板 */
      const cheek = oball(sph, MAT.skin, FH(-0.10, sgn * 0.62, 0.80), up, faceDir, hrx * 0.20, hry * 0.14, hrz * 0.14);
      cheek.castShadow = false;
    }
    /* 鼻：鼻梁一路收到鼻头 */
    seg(FH(0.100, 0, 1.000), FH(-0.060, 0, 1.055), hrx * 0.085, MAT.skinP, torch);
    const nose = oball(sph, MAT.skinP, FH(-0.075, 0, 1.035), up, faceDir, hrx * 0.15, hry * 0.09, hrz * 0.13);
    nose.castShadow = false;
    /* 嘴：一道压进去的唇线 + 一点下唇 */
    seg(FH(-0.300, -0.24, 0.985), FH(-0.305, 0.24, 0.985), hrx * 0.042, MAT.lip, torch);
    const lip = oball(sph, MAT.lip, FH(-0.335, 0, 0.975), up, faceDir, hrx * 0.24, hry * 0.045, hrz * 0.06);
    lip.castShadow = false;
  }
  /* 下颌带：从盔沿沿着腮边到下巴，只在耳前露出两小段 */
  for (const sgn of [-1, 1]) {
    seg(headC.clone().addScaledVector(sideH, sgn * hrx * 0.88).addScaledVector(up, hry * 0.12).addScaledVector(faceDir, hrz * 0.14),
      headC.clone().addScaledVector(sideH, sgn * hrx * 0.60).addScaledVector(up, -hry * 0.52).addScaledVector(faceDir, hrz * 0.40),
      hrx * 0.05, MAT.strap, torch);
  }

  /* 胯裆：短裤下摆到两条腿之间不能露出墙（之前那块 V 形空隙就是这么来的） */
  ball(hip.clone().addScaledVector(up, -0.055 * BS).addScaledVector(TO_WALL, -0.004),
    0.066 * BS, MAT.pants, 1.06, 0.90, 0.94);

  /* ---- 三角肌：肩头的圆帽，把手臂和躯干缝在一起 ---- */
  for (let i = 0; i < 4; i++) if (rigs[i]) {
    const p = V(rigs[i], 'a');
    const sgn = (p.x > b.x ? 1 : -1);
    if (i < 2) {
      /* 肩帽：半径放大、往肩关节上收，把「手臂根部」和「躯干侧壁」一起包住；
         之前帽太小、又偏内，肩窝那里就剩一道缝，看起来胳膊是后接上去的 */
      const d = ball(p.clone().addScaledVector(side, -sgn * 0.008 * BS).addScaledVector(up, -0.006 * BS).addScaledVector(TO_WALL, 0.010 * BS),
        0.069 * BS, MAT.jacket, 1.04, 1.10, 1.00);
      d.castShadow = true;
      occl(p.clone().addScaledVector(FROM_WALL, 0.086), 0.22);
    } else {
      occl(p.clone().addScaledVector(FROM_WALL, 0.075), 0.19);
    }
  }

  /* ---- 四肢 ---- */
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i], rig = rigs[i];
    if (!L || !rig) continue;
    const hand = L.kind === 'hand';
    const A = V(rig, 'a'), B = V(rig, 'b'), C = V(rig, 'c');

    /* 腿是从骨盆下面长出来的，不是挂在腰两侧 —— rig 给的“腿根”偏外，
       先把腿根往骨盆中轴收 45%，人就不是乐高机器人了 */
    const pelvisP = hip.clone().addScaledVector(up, -0.012 * BS);
    if (!hand) A.lerp(pelvisP, 0.45);

    /* 桥：四肢是独立的管子，管口和躯干之间一定会漏出一块墙 —— 这是之前
       “胳膊跟身体没连着”“胯下一个大空”的真正原因。每根肢体都从躯干上
       长出一段肌肉把它接上，接缝埋在体块里。 */
    /* 肩窝：手臂必须从肩上长出来。之前为了堵住"胳膊和身体没连上"的缝，
       从胸口横向拉了一截袖子形状的桥接到肩膀，侧面看就是"三节胳膊"。
       现在上臂的根部直接钉在肩窝（A 往躯干里收 5.8cm），那颗横桥只留
       一颗埋在三角肌里的球，不外露。 */
    const shoulderRoot = hand
      ? A.clone()
        .addScaledVector(side, -(A.x > b.x ? 1 : -1) * 0.058 * BS)
        .addScaledVector(up, 0.010 * BS)
      : null;
    {
      const sgnA = (A.x > b.x ? 1 : -1);
      if (hand) {
        ball(shoulderRoot.clone().addScaledVector(side, -sgnA * 0.012 * BS).addScaledVector(up, 0.006 * BS),
          0.058 * BS, MAT.jacket, 1.10, 1.02, 1.00);
      } else {
        const anchor = pelvisP.clone().addScaledVector(side, sgnA * 0.030 * BS);
        seg(anchor, A, 0.078 * BS, MAT.pants, torch);
        ball(A, 0.070 * BS, MAT.pants, 1.0, 1.04, 0.98);
      }
    }
    const wz = L.hold ? depthAt(L.hold.x, L.hold.y) : depthAt(C.x, C.y);
    /* 室内岩点是立体的树脂件：手要落在它顶面之前，不能插进树脂里；
       室外抓的是凹槽，按壁面算即可 */
    const surf = (L.hold && state.world && state.world.env === 'indoor') ? holdTop(L.hold) : 0;
    /* 接触点双向约束：既不许穿进壁面，也不许浮在外头 */
    C.z = Math.min(C.z, minD - wz + surf + (hand ? 0.026 : 0.004), 0.026);

    if (hand) {
      /* 肘按解剖重解：向外、向下、离壁一点 */
      const L1 = A.distanceTo(B), L2 = B.distanceTo(C);
      const outward = new THREE.Vector3(Math.sign(A.x - b.x) || 1, 0, 0);
      const pole = outward.clone().multiplyScalar(.10)
        .add(new THREE.Vector3(0, -.95, 0)).addScaledVector(FROM_WALL, .30);
      const elbow = ikJoint(A, C, L1, L2, pole.normalize(), new THREE.Vector3());
      /* 上臂：先画皮肤，再套一层短袖（袖口在上臂 62% 处）。
         两端各探出肘点一点，让两段在肘球里重叠，接缝才不会露成一道折痕 */
      const armDir = new THREE.Vector3().subVectors(elbow, shoulderRoot).normalize();
      bonePart(UPPER_ARM_G, shoulderRoot, elbow.clone().addScaledVector(armDir, 0.012 * BS), MAT.skinP, BS * 1.14);
      const sleeveEnd = shoulderRoot.clone().addScaledVector(new THREE.Vector3().subVectors(elbow, shoulderRoot), 0.64);
      bonePart(SLEEVE_G, shoulderRoot, sleeveEnd, MAT.jacket, BS * 1.14);
      /* 袖口压一圈深色布边 */
      {
        const ax = new THREE.Vector3().subVectors(elbow, shoulderRoot).normalize();
        const cuff = slot(torusGeo, MAT.jacketDark);
        cuff.position.copy(sleeveEnd);
        cuff.quaternion.setFromUnitVectors(FROM_WALL, ax);
        cuff.scale.set(0.052 * BS, 0.049 * BS, 0.0042 * BS);
      }
      /* 肘：一颗和两端一样粗的球，把接缝整个埋住（比两端小就会露出台阶） */
      ball(elbow, 0.030 * BS * 1.14, MAT.skinP, 1.02, 1.04, .99);
      /* 前臂一直到腕 */
      const foreDir = new THREE.Vector3().subVectors(C, elbow).normalize();
      const wrist = C.clone().addScaledVector(foreDir, -0.014 * BS);
      bonePart(FORE_ARM_G, elbow.clone().addScaledVector(foreDir, -0.012 * BS), wrist, MAT.skinP, BS * 1.14);
      /* 护腕 */
      {
        const ax2 = new THREE.Vector3().subVectors(C, elbow).normalize();
        const band = slot(torusGeo, MAT.strap);
        band.position.copy(wrist).addScaledVector(ax2, 0.016 * BS);
        band.quaternion.setFromUnitVectors(FROM_WALL, ax2);
        band.scale.set(0.0272 * BS, 0.0272 * BS, 0.0072 * BS);
      }
      /* 手：抓点时手指勾在岩点上沿、掌根压住点面；够不到点时才张开 */
      const gripping = !!L.hold;
      const fingerDir = up.clone().multiplyScalar(.96)
        .addScaledVector(side, Math.sign(A.x - b.x) * .12)
        .addScaledVector(TO_WALL, -.18).normalize();
      const geoH = gripping
        ? (Math.sign(A.x - b.x) > 0 ? HAND_L_GRIP : HAND_R_GRIP)
        : (Math.sign(A.x - b.x) > 0 ? HAND_L_OPEN : HAND_R_OPEN);
      const hnd = slot(geoH, MAT.hand);
      hnd.castShadow = true;
      hnd.position.copy(C).addScaledVector(FROM_WALL, 0.006).addScaledVector(fingerDir, -(gripping ? 0.055 : 0.063) * BS);
      hnd.quaternion.copy(basisQuat(fingerDir, FROM_WALL));
      hnd.scale.setScalar(BS * 1.30);
    } else {
      /* 膝：向外前方，别照抄 2.5D 那种外八的极向量 */
      const legLen = A.distanceTo(C);
      const dirAC = new THREE.Vector3().subVectors(C, A).normalize();
      const outward = new THREE.Vector3(Math.sign(A.x - b.x) || 1, 0, 0);
      const bendDir = outward.clone().multiplyScalar(.92).addScaledVector(FROM_WALL, .26).normalize();
      const tucked = !!G.dyno && !!(rig && rig.lead === false);
      const knee = A.clone()
        .addScaledVector(dirAC, tucked ? legLen * .44 : legLen * .5)
        .addScaledVector(bendDir, tucked ? Math.min(.105, legLen * .15) : Math.min(.028, legLen * .035));
      /* 攀岩鞋：鞋尖踏面正好落在接触点上。
         先定鞋尖朝向，再按“鞋里的踝口在哪”反推踝点 —— 顺序反了鞋就会和裤腿脱开，飘在半空 */
      const toeDir = new THREE.Vector3().subVectors(C, knee).normalize()
        .multiplyScalar(tucked ? 1 : .34)
        .addScaledVector(TO_WALL, tucked ? .10 : .78)
        .addScaledVector(up, tucked ? -.45 : -.36)
        .addScaledVector(side, (A.x > b.x ? 1 : -1) * (tucked ? 0 : .26)).normalize();
      const shoeS = BS * 1.24;
      /* 踝口在鞋局部 y=-0.030 处（鞋尖是原点），换到世界就是沿 -toeDir 走这么长 */
      const ankle = C.clone().addScaledVector(toeDir, -0.105 * shoeS);
      /* 裤腿：大腿一段、小腿一段，膝上一颗球接住 */
      bonePart(PANT_UP_G, A, knee, MAT.pants, BS * 1.05, Math.max(0.12, A.distanceTo(knee) / 1));
      ball(knee, 0.058 * BS, MAT.pants, .96, 1.0, .96);
      bonePart(PANT_LO_G, knee, ankle, MAT.pants, BS);
      /* 安全带腿环：一圈贴在裤腿上，把大腿和胯连成一件事（同时也盖住裤腿的接缝） */
      {
        const legAx = new THREE.Vector3().subVectors(knee, A).normalize();
        const loop = slot(torusGeo, MAT.harness);
        loop.position.copy(A).addScaledVector(legAx, 0.062 * BS);
        loop.quaternion.setFromUnitVectors(FROM_WALL, legAx);
        loop.scale.set(0.088 * BS, 0.088 * BS, 0.014 * BS);
      }
      /* 鞋的“上方”：世界 up 投到垂直于 toeDir 的平面上（不能用踝→趾的方向，那两者几乎共线） */
      const footUp = up.clone().addScaledVector(toeDir, -up.dot(toeDir)).normalize();
      const shoe = slot(SHOE_G, MAT.shoe);
      shoe.position.copy(C).addScaledVector(FROM_WALL, 0.012);
      shoe.quaternion.copy(basisQuat(toeDir, footUp));
      shoe.scale.setScalar(shoeS);
      const sole = slot(SOLE_G, MAT.rubber);
      sole.position.copy(shoe.position);
      sole.quaternion.copy(shoe.quaternion);
      sole.scale.setScalar(shoeS);
      /* 鞋口一圈橡胶护条（压在踝口） */
      const rand = slot(torusGeo, MAT.rubber);
      rand.position.copy(ankle).addScaledVector(FROM_WALL, 0.004);
      rand.quaternion.copy(basisQuat(toeDir, footUp));
      rand.scale.set(0.044 * BS, 0.040 * BS, 0.013 * BS);
    }
  }

  /* 贴壁的柔和落影：让人真的压在墙上，而不是飘着 */
  if (aoQuad) {
    aoQuad.visible = true;
    /* 岩点凸出壁面 5~8cm，影贴 1.4cm 时会被一墙岩点切成碎片；
       抬到 5.2cm、压淡，变成人周围的一层暗气 */
    aoQuad.position.set(b.x, b.y - 0.02, 0.052);
  }

  /* 多余的网格收起来
     投影：四肢/衣物都是几千面，进 shadow map 很便宜，必须投——不投影人物会像贴纸；
     只有那颗 44 万面的雕刻头不开投影，否则每帧多渲一遍整颗头 */
  for (let i = 0; i < poolI; i++) {
    const q = pool[i];
    if (q) q.castShadow = q.geometry !== FIG.head && !q.userData.noShadow;
  }
  for (let i = poolI; i < pool.length; i++) pool[i].visible = false;
  for (let i = occlI; i < occlPool.length; i++) occlPool[i].visible = false;
}

/* 环绕状态指示：左下角一枚小药丸，实时显示偏航/俯仰角 */
const orbitTag = (function () {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;left:10px;bottom:calc(96px + env(safe-area-inset-bottom,0px));padding:4px 9px;border-radius:999px;' +
    'background:rgba(10,15,20,.55);color:#cfe3ea;font:11px/1.45 system-ui,-apple-system,"PingFang SC",sans-serif;' +
    'letter-spacing:.04em;opacity:0;transition:opacity .16s;pointer-events:none;z-index:30;white-space:nowrap';
  document.body.appendChild(d);
  return d;
})();
const buildTag = (function () {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;right:10px;top:62px;font:10px/1 system-ui;color:rgba(226,238,244,.34);pointer-events:none;z-index:30';
  d.textContent = '3D v78';
  document.body.appendChild(d);
  return d;
})();

/* ---------- 相机：与 2.5D 的 proj/scaleAt 严格对齐 ---------- */
function syncCamera(G, cam, zoom, W, H2) {
  const d = (H() && H().CAM_D) || 6.2;
  const k0 = zoom;                       // 岩壁平面（z=0）每米像素
  const halfH = (H2 / 2) / k0;           // z=0 处的半高（米）
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfH / d));
  camera.aspect = W / H2;
  const cx = cam.x - (cam.shakeX || 0) / k0;
  const cy = cam.y + (H2 * 0.08) / k0 - (cam.shakeY || 0) / k0;
  /* 环视支点 = 人物自己（不平移画面，人物钉在画面这个位置，岩壁绕着转） */
  const pvx = (G && G.body) ? G.body.x : cx;
  const yaw = state.yaw || 0, pitch = state.pitch || 0;
  if (Math.abs(yaw) < 1e-4 && Math.abs(pitch) < 1e-4) {
    camera.position.set(pvx, cy, d);
  } else {
    /* 绕攀爬者做真正的球面环绕：能看见岩壁凸起、厚度和地面 */
    const cp = Math.cos(pitch);
    camera.position.set(pvx + d * cp * Math.sin(yaw), cy + d * Math.sin(pitch), d * cp * Math.cos(yaw));
  }
  camera.lookAt(pvx, cy, 0);
  /* 角度指示 */
  const yawDeg = Math.round((state.yaw || 0) * 57.2958);
  const pitDeg = Math.round((state.pitch || 0) * 57.2958);
  const looking = Math.abs(state.yaw || 0) > 0.012 || Math.abs(state.pitch || 0) > 0.012 || window.__R3D && window.__R3D.look;
  orbitTag.style.opacity = looking ? '1' : '0';
  if (looking) {
    orbitTag.style.color = (window.__R3D && window.__R3D.look) ? '#ffd9a0' : '#cfe3ea';
    orbitTag.textContent = (window.__R3D && window.__R3D.look ? '视角模式 · ' : '环绕 ') +
      '左右 ' + (yawDeg > 0 ? '+' : '') + yawDeg + '°' +
      (Math.abs(pitDeg) > 2 ? ' · 俯仰 ' + (pitDeg > 0 ? '+' : '') + pitDeg + '°' : '');
  }
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();
  /* 阴影相机跟着视野走 */
  const s = sun.shadow.camera;
  const halfW = halfH * camera.aspect;
  s.left = -halfW * 1.35; s.right = halfW * 1.35;
  s.top = halfH * 1.35; s.bottom = -halfH * 1.35;
  s.near = 0.6; s.far = d * 5 + 60;
  s.updateProjectionMatrix();
  sun.position.set(CUR_NIGHT ? cx + halfW * 1.05 : cx - halfW * 0.78, cy + halfH * (CUR_NIGHT ? 1.12 : 0.92), d * (CUR_NIGHT ? 0.55 : 1.35));
  rim.position.set(cx + halfW * 0.9, cy + halfH * 0.7, -d * 0.9);
  rim.target.position.set(cx, cy, 0);
  rim.target.updateMatrixWorld();
  sun.target.position.set(cx, cy, 0);
  sun.target.updateMatrixWorld();
  sun.shadow.normalBias = 0.02 + 0.02 * (halfH / 8);
}

/* ---------- 对外：每帧 ---------- */

/* ---------- “这只手脚现在能抓到哪儿” ----------
   选中/拖动某只手或某只脚时，把它现在真的能抓到的岩点标出来：
   一圈呼吸的圆环贴在点上，手是青色、脚是琥珀色，当前指向的那一颗变白变粗。
   判定直接用 game.js 的 planGrab，规则跟 2.5D 完全一致，不另写一套。 */
const candGroup = new THREE.Group();
scene.add(candGroup);
const candPool = [];
let candMeshes = [];
const candLast = { t: 0, drag: -99, bx: 0, by: 0, n: 0 };
function ringTex() {
  const S = 160, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2, R = S * 0.42;
  /* 只画一圈环：环内留空才能透出岩点本来的颜色，不会被染成脏底色 */
  g.strokeStyle = '#ffffff';
  g.lineWidth = S * 0.075;
  g.beginPath(); g.arc(cx, cx, R, 0, Math.PI * 2); g.stroke();
  /* 环上四个小缺口，读起来像“准心”，比整圈死环好看 */
  g.globalCompositeOperation = 'destination-out';
  g.lineWidth = S * 0.10;
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    g.beginPath();
    g.arc(cx, cx, R, a - 0.10, a + 0.10);
    g.stroke();
  }
  g.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const candMatHand = new THREE.MeshBasicMaterial({ map: ringTex(), color: 0x66dcff, transparent: true, depthWrite: false, depthTest: false, opacity: 0.95 });
const candMatFoot = new THREE.MeshBasicMaterial({ map: candMatHand.map, color: 0xffc65e, transparent: true, depthWrite: false, depthTest: false, opacity: 0.95 });
const candMatHot = new THREE.MeshBasicMaterial({ map: candMatHand.map, color: 0xffffff, transparent: true, depthWrite: false, depthTest: false, opacity: 1 });
const candGeo = new THREE.PlaneGeometry(1, 1);
for (let i = 0; i < 48; i++) {
  const m = new THREE.Mesh(candGeo, candMatHand);
  m.visible = false;
  m.renderOrder = 6;
  m.frustumCulled = false;
  candGroup.add(m);
  candPool.push(m);
}
function hideCands() {
  for (const m of candPool) m.visible = false;
  candMeshes.length = 0;
}
function syncCandidates(G, w, now) {
  const hook = H();
  if (!hook || !hook.planGrab || !G || !w || !w.holds) { hideCands(); return; }
  const drag = (typeof G.dragging === 'number') ? G.dragging : -1;
  if (drag < 0 || G.falling) { hideCands(); candLast.drag = -1; return; }
  const b = G.body;
  const moved = Math.abs(b.x - candLast.bx) + Math.abs(b.y - candLast.by);
  const stale = (now - candLast.t > 220) || drag !== candLast.drag || moved > 0.06;
  if (stale) {
    candLast.t = now; candLast.drag = drag; candLast.bx = b.x; candLast.by = b.y;
    const indoor = w.env === 'indoor';
    const hot = G.hoverHold;
    let n = 0;
    for (const h of w.holds) {
      if (n >= candPool.length) break;
      if (h.sample) continue;
      if (Math.abs(h.y - b.y) > 2.2 || Math.abs(h.x - b.x) > 2.2) continue;
      let ok = null;
      try { ok = hook.planGrab(drag, h); } catch (e) { ok = null; }
      if (!ok) continue;
      const m = candPool[n++];
      const top = indoor ? holdTop(h) : 0;
      m.position.set(h.x, h.y, -depthAt(h.x, h.y) + top + 0.055);
      m.material = (hot && hot.x === h.x && hot.y === h.y) ? candMatHot : (drag < 2 ? candMatHand : candMatFoot);
      m.visible = true;
      candMeshes.push(m);
    }
    candLast.n = n;
    for (let k = n; k < candPool.length; k++) candPool[k].visible = false;
  }
  /* 呼吸 + 朝向镜头：这是“可抓”的提示层，不做成贴在墙上的贴花才不会随视角变扁 */
  const t = now * 0.004;
  for (let k = 0; k < candMeshes.length; k++) {
    const m = candMeshes[k];
    const s = 0.30 + 0.030 * Math.sin(t + k * 0.13);
    const big = (m.material === candMatHot) ? 1.34 : 1;
    m.scale.set(s * big, s * big, 1);
    m.quaternion.copy(camera.quaternion);
    m.material.opacity = 0.86 + 0.12 * Math.sin(t * 1.3 + k * 0.13);
  }
}

function frame(G, w, info) {
  if (!w) return false;
  if (!state.built || state.worldId !== (w.id + w.env + (w.def ? w.def.h : ''))) {
    state.worldId = w.id + w.env + (w.def ? w.def.h : '');
    state.yaw = 0; state.pitch = 0; state.vyaw = 0; state.vpitch = 0;
    if (!buildWorld3D(w)) { state.ready = false; return false; }
  }
  const W = info.W, H2 = info.H, dpr = info.DPR || 1;
  if (state.W !== W || state.H !== H2 || state.dpr !== dpr) {
    state.W = W; state.H = H2; state.dpr = dpr;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUAL.dpr));
    renderer.setSize(W, H2, false);
    canvas.style.width = W + 'px';
    canvas.style.height = H2 + 'px';
  }
  /* 环绕惯性：松手后余速衰减，别一停就硬刹车 */
  if (performance.now() - (state.lastOrbitT || 0) > 90) {
    if (Math.abs(state.vyaw || 0) > 6e-4) {
      state.yaw = Math.max(-1.08, Math.min(1.08, (state.yaw || 0) + state.vyaw));
      state.vyaw *= 0.90;
    } else state.vyaw = 0;
    if (Math.abs(state.vpitch || 0) > 6e-4) {
      state.pitch = Math.max(-0.62, Math.min(0.62, (state.pitch || 0) + state.vpitch));
      state.vpitch *= 0.90;
    } else state.vpitch = 0;
  }
  syncCamera(G, info.cam, info.zoom, W, H2);
  /* 补光跟着镜头：镜头转到哪，人脸和身体朝镜头那面就有一点结构光 */
  fill.position.copy(camera.position).addScaledVector(UP, 1.4).addScaledVector(AXIS_X, 1.2);
  fill.target.position.copy(climber.position);
  fill.target.updateMatrixWorld();
  /* 只落在人物身上的小聚光（夜里/暗洞里也能看出肌肉起伏，不把整面墙照亮） */
  {
    const torsoP = climber.position.clone().addScaledVector(UP, 0.32 * (window.__FIT ? window.__FIT.tlen : 0.5));
    charKey.position.copy(camera.position).addScaledVector(UP, 2.0).addScaledVector(AXIS_X, -1.6);
    charKey.target.position.copy(torsoP);
    charKey.target.updateMatrixWorld();
  }
  syncClimber(G);
  syncCandidates(G, w, performance.now());
  const now = performance.now();
  const dtms = state.lastT ? Math.min(64, now - state.lastT) : 16;
  state.lastT = now;
  /* 自适应画质：EMA 连续偏高才降档，最多降到第 2 档，不回弹（避免来回抖） */
  QUAL.ema = QUAL.ema * 0.9 + dtms * 0.1;
  if (QUAL.ema > (QUAL.step === 0 ? 26 : 30)) {
    if (++QUAL.slow > (QUAL.step === 0 ? 55 : 90) && QUAL.step < 2) { QUAL.slow = 0; applyQuality(QUAL.step + 1); }
  } else QUAL.slow = 0;
  if (document.hidden) return true;
  updateDust(dtms / 1000);
  /* 背景：天球跟着相机走（球心永远在眼睛上），否则那是那块平板 */
  if (skyDome.visible) {
    skyDome.position.copy(camera.position);
  } else {
    const bd = 80, bh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * bd;
    const dir = V_SCRATCH;
    camera.getWorldDirection(dir);
    bgMesh.position.copy(camera.position).addScaledVector(dir, bd);
    bgMesh.quaternion.copy(camera.quaternion);
    bgMesh.scale.set(bh * camera.aspect * 1.6, bh * 1.6, 1);
  }
  renderer.render(scene, camera);
  return true;
}

/* 屏幕坐标 → 岩壁平面世界坐标（相机转到任何角度都能对上） */
function unproject(px, py) {
  const w = canvas.clientWidth || state.W, h = canvas.clientHeight || state.H2;
  if (!w || !h) return null;
  camera.updateMatrixWorld();
  const v = new THREE.Vector3((px / w) * 2 - 1, -(py / h) * 2 + 1, 0.5).unproject(camera);
  const dir = v.sub(camera.position).normalize();
  if (Math.abs(dir.z) < 1e-4) return null;
  const t = -camera.position.z / dir.z;
  if (!(t > 0)) return null;
  return { x: camera.position.x + dir.x * t, y: camera.position.y + dir.y * t };
}

window.__R3D = {
  ready: true, frame, scene, camera, renderer, unproject,
  state,
  /* 是否正在环绕视角（2D 叠加层要靠它换算法） */
  orbited: () => Math.abs(state.yaw || 0) > 1e-4 || Math.abs(state.pitch || 0) > 1e-4,
  /* 世界坐标 → 屏幕 CSS 像素（调试用） */
  toScreen: (x, y, z) => {
    const v = new THREE.Vector3(x, y, z || 0).project(camera);
    const w = canvas.clientWidth || state.W, h = canvas.clientHeight || state.H2;
    return { x: (v.x * .5 + .5) * w, y: (-v.y * .5 + .5) * h };
  },
  /* 拖空白：绕攀爬者转视角（松手后带惯性） */
  orbitBy: (dx, dy) => {
    const y0 = state.yaw || 0, p0 = state.pitch || 0;
    state.yaw = Math.max(-1.08, Math.min(1.08, y0 - dx * 0.006));
    state.pitch = Math.max(-0.62, Math.min(0.62, p0 + dy * 0.005));
    state.vyaw = state.yaw - y0;
    state.vpitch = state.pitch - p0;
    state.lastOrbitT = performance.now();
  },
  resetOrbit: () => { state.yaw = state.pitch = state.vyaw = state.vpitch = 0; },
  /* 调试：换个角度看岩壁厚度 */
  orbit: (deg, pitch) => {
    state.yaw = deg; state.pitch = pitch || 0;
  }
};

/* 尺寸兜底：CSS 各占一半 */
function fitCanvas() {
  const el = document.getElementById('cv');
  if (!el) return;
  canvas.style.position = 'absolute';
  canvas.style.left = '0';
  canvas.style.top = '0';
  canvas.style.zIndex = '0';
  el.style.position = 'relative';
  el.style.zIndex = '1';
}
fitCanvas();











