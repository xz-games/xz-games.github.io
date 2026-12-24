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

const H = () => window.__CLIMB_HOOKS;
const state = {
  ready: false, world: null, worldId: '', born: 0,
  W: 0, H: 0, dpr: 1, cx: 0, cy: 0, zoom: 60,
  built: false, yaw: 0, pitch: 0
};

/* ---------- three 基础 ---------- */
const canvas = document.getElementById('cv3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
renderer.setClearAlpha(0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 400);

const sun = new THREE.DirectionalLight(0xfff3e2, 2.18);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0009;
sun.shadow.normalBias = 0.05;
sun.shadow.radius = 2.2;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xa7bdd2, 0x2b241d, 1.72));
const fill = new THREE.DirectionalLight(0xb9c9dc, 0.92);
/* 轮廓光：从墙壁背后上方打过来，人和岩壁之间有一道亮边，不再糊成一团 */
const rim = new THREE.DirectionalLight(0xffe6c4, 0.55);
scene.add(rim);
fill.position.set(6, -3, 8);
scene.add(fill);

/* 背景（原版那张天空 / 岩馆照片） */
const bgGeo = new THREE.PlaneGeometry(1, 1);
const bgMat = new THREE.MeshBasicMaterial({ fog: false, depthWrite: false });
const bgMesh = new THREE.Mesh(bgGeo, bgMat);
bgMesh.position.z = -80;
bgMesh.scale.set(360, 220, 1);
scene.add(bgMesh);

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
      /* 树脂点：整条凸起来（岩馆的造型点），中间被手抠出一小条浅坑 */
      ridge(x1, y1, x2, y2, 0, r * 1.25, 0.062);
      carve(x1, y1, x2, y2, r * 0.34, -0.022);
    } else {
      /* 天然缝：挖一道有深度的槽，槽口两侧堆起一圈磨亮的唇 */
      carve(x1, y1, x2, y2, r, -0.085);
      ridge(x1, y1, x2, y2, r * 1.05, r * 2.15, 0.016);
    }
  }  /* 4) 裂缝：沿折线挖成沟 */
  for (const pts of seamPolylines(w)) {
    for (let k = 0; k < pts.length - 1; k++) {
      const p0 = pts[k], p1 = pts[k + 1];
      carve(p0.x, p0.y, p1.x, p1.y, 0.072, -0.118);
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
function makeGroundTex(indoor) {
  const S = 512, c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  if (indoor) {
    g.fillStyle = '#2b2f35'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const v = 38 + Math.random() * 26;
      g.fillStyle = `rgba(${v},${v + 2},${v + 6},.55)`;
      g.fillRect(Math.random() * S, Math.random() * S, 2 + Math.random() * 3, 2 + Math.random() * 3);
    }
    g.strokeStyle = 'rgba(8,10,13,.55)'; g.lineWidth = 2;
    for (let i = 0; i <= S; i += 128) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, S); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(S, i); g.stroke();
    }
  } else {
    /* 室外地面：原来是一片冷灰水泥色，跟暖色岩壁像两块地方拼在一起。
       改成暖砂砾土坡，颗粒也跟着偏褐，才像野外岩场的坡脚 */
    g.fillStyle = '#9c9282'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      const t = Math.random();
      const v = 104 + t * 74;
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
function makeBackdrop(env) {
  if (backdropCache[env]) return backdropCache[env];
  const W = 1024, H2 = 512;
  const c = document.createElement('canvas');
  c.width = W; c.height = H2;
  const g = c.getContext('2d');
  const pal = env === 'indoor'
    ? { top: '#171c28', mid: '#2b3040', low: '#6b5f66', hor: '#a67f66', ridgeA: '#3a4150', ridgeB: '#252b36', stars: 0 }
    : env === 'outdoor'
      ? { top: '#121a29', mid: '#1e2a3d', low: '#3c4a5e', hor: '#5d6a7a', ridgeA: '#2b3745', ridgeB: '#1a232e', stars: 40 }
      : { top: '#0a0e16', mid: '#111725', low: '#1e2735', hor: '#33404f', ridgeA: '#1b2430', ridgeB: '#0f151d', stars: 110 };
  const sky = g.createLinearGradient(0, 0, 0, H2);
  sky.addColorStop(0, pal.top);
  sky.addColorStop(.42, pal.mid);
  sky.addColorStop(.70, pal.low);
  sky.addColorStop(.86, pal.hor);
  sky.addColorStop(1, pal.mid);
  g.fillStyle = sky; g.fillRect(0, 0, W, H2);

  /* 星点：只在高处，稀疏 */
  for (let i = 0; i < pal.stars; i++) {
    const a = .18 + Math.random() * .45;
    g.fillStyle = `rgba(255,248,235,${a})`;
    const r = Math.random() < .12 ? 1.7 : 1;
    g.fillRect(Math.random() * W, Math.random() * H2 * .55, r, r);
  }
  /* 云层：几条水平拉长的软椭圆，压低对比，别在角落拉出棕色斜条 */
  g.globalAlpha = .035;
  for (let i = 0; i < 5; i++) {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(120 + i * 210, 96 + i * 26, 150 + Math.random() * 120, 5 + Math.random() * 5, 0, 0, 6.2832);
    g.fill();
  }
  g.globalAlpha = 1;

  /* 两层山脊：远处淡、近处实 */
  const ridge = (base, amp, color, seed, alpha) => {
    g.globalAlpha = alpha === undefined ? 1 : alpha;
    g.beginPath(); g.moveTo(0, H2);
    for (let x = 0; x <= W; x += 6) {
      const n = Math.sin((x + seed) * .0058) * .5 + Math.sin((x + seed) * .0143) * .3 + Math.sin((x + seed) * .0031) * .2;
      g.lineTo(x, base - amp * (n * .5 + .5));
    }
    g.lineTo(W, H2); g.closePath();
    g.fillStyle = color; g.fill();
    g.globalAlpha = 1;
  };
  ridge(330, 120, pal.ridgeA, 30, .85);
  ridge(400, 90, pal.ridgeB, 260, 1);

  /* 山脚的霾：把山脊和地面接起来 */
  const haze = g.createLinearGradient(0, 330, 0, H2);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(.55, 'rgba(120,120,130,.16)');
  haze.addColorStop(1, 'rgba(60,62,70,.42)');
  g.fillStyle = haze; g.fillRect(0, 330, W, H2 - 330);

  backdropCache[env] = c;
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

function buildWorld3D(w, forced) {
  for (let i = wallGroup.children.length - 1; i >= 0; i--) {
    const o = wallGroup.children[i];
    wallGroup.remove(o);
    disposeObject(o);
  }
  const hook = H();
  /* 贴图分辨率按岩壁实际宽度算：宽壁才不会被拉糊；
     同时卡住总像素——高壁上超 4096 就没法上传成一张贴图了 */
  const wantPx = Math.round(w.width * 200);
  const capPx = Math.floor(4096 * w.width / w.height);
  const bake = hook.bakeWall(Math.max(1024, Math.min(3072, wantPx, capPx)));
  if (!bake) return false;

  /* 岩点凹口：把「手能抓的每个口子」在图上补一层接触阴影，形状跟缝一致（长条 + 斜角）。
     网格再密也抓不住 3cm 的细缝，这层阴影配合法线贴图负责把「凹」读出来。 */
  try {
    const bc = bake.canvas, bg2 = bc.getContext('2d');
    const sc2 = bc.width / w.width;
    for (const h of (w.holds || [])) {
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

  wallTex = new THREE.CanvasTexture(bake.canvas);
  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  state.world = w;
  state.depth = buildDepth(w, bake.worldW);

  const SEG_X = 300, SEG_Y = Math.max(96, Math.round(SEG_X * w.height / w.width));
  const geo = new THREE.PlaneGeometry(w.width, w.height, SEG_X, SEG_Y);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) + w.width / 2;   /* 世界坐标 0..w */
    const y = pos.getY(i) + w.height / 2;
    pos.setXYZ(i, pos.getX(i), pos.getY(i), -depthAt(x, y));
  }
  geo.computeVertexNormals();
  geo.translate(0, 0, 0);

  const mat = addRockDetail(new THREE.MeshStandardMaterial({
    map: wallTex, roughness: .95, metalness: 0,
    normalMap: buildNormalMap(state.depth, w.height / w.width),
    normalScale: new THREE.Vector2(0.95, 0.95),
    side: THREE.FrontSide
  }));
  wallMesh = new THREE.Mesh(geo, mat);
  wallMesh.position.set(w.width / 2, w.height / 2, 0);
  wallMesh.castShadow = true;
  wallMesh.receiveShadow = true;
  wallGroup.add(wallMesh);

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
  const bodyMat = addRockDetail(new THREE.MeshStandardMaterial({ color: 0x6f767c, roughness: 1, flatShading: true, side: THREE.DoubleSide }));
  bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.copy(wallMesh.position);
  wallGroup.add(bodyMesh);

  const skirtOf = (pts) => {
    const v = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      v.push(a.x, a.y, a.z, b.x, b.y, b.z, b.x, b.y, b.z - T);
      v.push(a.x, a.y, a.z, b.x, b.y, b.z - T, a.x, a.y, a.z - T);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, bodyMat);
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
  skirtOf(L); skirtOf(R); skirtOf(Tp); skirtOf(Bm);

  /* 地面 / 地垫（碎石 vs 岩馆地垫，带贴图与贴墙阴影带） */
  const indoor = w.env === 'indoor';
  sun.intensity = indoor ? 2.12 : 2.16;
  sun.color.set(indoor ? 0xfff1e2 : 0xfff3e2);
  const groundGeo = new THREE.PlaneGeometry(w.width * 3 + 24, 26, 24, 8);
  const gpos = groundGeo.attributes.position;
  for (let i = 0; i < gpos.count; i++) {
    const gx2 = gpos.getX(i), gy2 = gpos.getY(i);
    gpos.setZ(i, (Math.random() - .5) * (indoor ? 0.006 : 0.02) + (indoor ? 0 : -Math.abs(gx2) * 0.0006));
  }
  groundGeo.computeVertexNormals();
  const groundMat = new THREE.MeshStandardMaterial({
    map: makeGroundTex(indoor), roughness: 1, metalness: 0
  });
  groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(w.width / 2, -0.03, 8);
  groundMesh.receiveShadow = true;
  wallGroup.add(groundMesh);

  /* 墙脚接地阴影带：贴墙最暗、向外渐隐 */
  const aoMat = new THREE.MeshBasicMaterial({
    map: makeAOStripTex(),
    color: indoor ? 0x0a0d11 : 0x4a3b2e,
    transparent: true, opacity: indoor ? .62 : .44, depthWrite: false
  });
  const aoGeo = new THREE.PlaneGeometry(w.width * 1.02, 1.25, 1, 1);
  const aoMesh = new THREE.Mesh(aoGeo, aoMat);
  aoMesh.rotation.x = -Math.PI / 2;
  aoMesh.position.set(w.width / 2, 0.004, 0.62);
  wallGroup.add(aoMesh);

  /* 室内：补两面侧墙 + 一条顶部框，转视角时不会看见「悬空一张板」
     房间比岩壁每侧再宽出 RM：环绕半径 6.2m，房间太窄相机会被甩到墙外（一片全黑） */
  if (indoor) {
    const RM = 3.4, roomL = -RM, roomR = w.width + RM, roomD = 18, roomZ = 8;
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x414852, roughness: .98, side: THREE.DoubleSide });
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
    const kbGeo = new THREE.BoxGeometry(w.width, 0.34, 0.18);
    const kbMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: .95 });
    const kb = new THREE.Mesh(kbGeo, kbMat);
    kb.position.set(w.width / 2, 0.17, 0.09);
    kb.castShadow = true; kb.receiveShadow = true;
    wallGroup.add(kb);

    /* 两侧高窗：暮色天光 + 远山剪影，转视角时房间才「有窗外」 */
    const winTex = new THREE.CanvasTexture(makeWindowTex());
    winTex.colorSpace = THREE.SRGBColorSpace;
    winTex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    const winMat = new THREE.MeshBasicMaterial({ map: winTex, fog: false, side: THREE.DoubleSide });
    const winW = 15, winH = w.height * 0.56;
    for (const sx of [roomL, roomR]) {
      const wm = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), winMat);
      wm.rotation.y = Math.PI / 2;
      wm.position.set(sx + (sx === roomL ? .06 : -.06), w.height * 0.62, 7.4);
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
      new THREE.PlaneGeometry(w.width * 1.5, 9),
      new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .5, fog: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(w.width / 2, 0.012, 3.6);
    wallGroup.add(pool);

    seedDust(w);
  } else {
    dust.visible = false;
  }

  /* 背景 */
  const art = (window.CLIMB_ART || {});
  const img = indoor ? art.gym : art.sky;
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
  rg.addColorStop(0, 'rgba(0,0,0,.52)');
  rg.addColorStop(.55, 'rgba(0,0,0,.22)');
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.86, 1.18),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .6 })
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
    g.fillStyle = '#dd7434'; g.fillRect(0, 0, S, S);
    weave(g, S, 3, .020);
    grain(g, S, 14000, .06);
    /* 沿长度方向的褶皱：宽的明暗带 + 细的压痕，全部竖向走，贴到胳膊腿上不会变成一圈圈 */
    for (let i = 0; i < 26; i++) {
      const x = Math.random() * S, w = S * (.008 + Math.random() * .035);
      const dark = Math.random() < .55;
      g.fillStyle = dark
        ? 'rgba(92,34,8,' + (.05 + Math.random() * .10).toFixed(3) + ')'
        : 'rgba(255,206,158,' + (.04 + Math.random() * .07).toFixed(3) + ')';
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
      g.strokeStyle = 'rgba(70,28,6,' + (.03 + Math.random() * .05).toFixed(3) + ')';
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
    g.fillStyle = '#33414f'; g.fillRect(0, 0, S, S);
    weave(g, S, 3, .028);
    grain(g, S, 14000, .08);
    for (let i = 0; i < 24; i++) {
      const x = Math.random() * S;
      g.strokeStyle = (Math.random() < .6)
        ? 'rgba(10,18,28,' + (.05 + Math.random() * .10).toFixed(3) + ')'
        : 'rgba(122,142,164,' + (.03 + Math.random() * .06).toFixed(3) + ')';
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
    g.fillStyle = '#f2eee0'; g.fillRect(0, 0, S, S);
    grain(g, S, 1200, .05);
    g.fillStyle = 'rgba(28,30,34,.5)';
    for (let k = 0; k < 6; k++) {
      g.beginPath();
      g.ellipse(k / 6 * S + S * .06, S * .32, S * .026, S * .07, 0, 0, 6.3);
      g.fill();
    }
    g.fillStyle = 'rgba(20,22,26,.28)';
    g.fillRect(0, S * .47, S, S * .025);
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(0, S * .06, S, S * .03);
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

function stdMat(color, rough, map) {
  return new THREE.MeshStandardMaterial({ color: color, roughness: rough, metalness: .02, map: map || null });
}
function bumpIt(m, k) { m.bumpMap = BUMP; m.bumpScale = k; return m; }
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
  jacket: bumpIt(stdMatV(0xffffff, .88, TEX.jacket), 0.010),
  jacketDark: bumpIt(stdMatV(0xc9713c, .90, TEX.jacket), 0.010),
  pants: bumpIt(stdMatV(0xffffff, .92, TEX.pants), 0.009),
  skin: bumpIt(stdMatV(0xffffff, .74, TEX.skin), 0.0045),
  skinP: bumpIt(stdMat(0xd9a97f, .74, TEX.skin), 0.0045),
  skinChalk: bumpIt(stdMatV(0xe6ded2, .80, TEX.skin), 0.0045),
  helmet: bumpIt(stdMat(0xd2ccbe, .56, TEX.helmet), 0.004),
  harness: stdMat(0x3a4448, .74),
  strap: stdMat(0x262e33, .78),
  chalk: stdMat(0xe9e6dc, 1),
  shoe: stdMatV(0x31363c, .84),
  rubber: stdMat(0x1b1f25, .95),
  hair: stdMat(0x8a6a52, .85)
};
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
  return g;
})();
const sph = whiteColors(new THREE.SphereGeometry(1, 16, 12));
const helmGeo = whiteColors(new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.72));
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
    idx.push(a, c, b, b, c, d);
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
  const parts = [];
  const add = (g, x, y, z, rx, ry, rz) => {
    g.applyMatrix4(new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)),
      new THREE.Vector3(1, 1, 1)));
    parts.push(g);
  };
  add(new THREE.BoxGeometry(.072, .084, .034), 0, .042, 0, 0, 0, 0);
  for (let i = 0; i < 4; i++) add(new THREE.BoxGeometry(.0155, .054, .026), -.0255 + i * .017, .100, -.012, -0.9, 0, 0);
  add(new THREE.BoxGeometry(.019, .046, .024), -.042, .054, -.004, -.3, 0, .85);
  return mergeGeos(parts);
}
const handG = handGeo();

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
  climber.position.z = -minD + 0.028;

  /* 先把四条肢体的骨骼点解出来（和 2.5D 用的是同一个 limbRig） */
  const rigs = [];
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i];
    let r = null;
    if (L) { try { r = hook.rig(L); } catch (e) { r = null; } }
    rigs.push(r);
  }
  const ZS = 0.66;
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

  /* ---- 躯干：有胸、有腰、有胯的体块，外套贴图带背中缝、育克和反光条 ---- */
  const torso = slot(FIG.torso, MAT.jacket);
  torso.position.copy(hip);
  torso.quaternion.copy(basisQuat(up, FROM_WALL));
  torso.scale.set(1, tlen * 0.94, 0.78);

  /* ---- 骨盆 ---- */
  ball(hip.clone().addScaledVector(up, 0.004).addScaledVector(TO_WALL, 0.020), 0.072, MAT.pants, .92, 1.02, .82);

  /* ---- 安全带：腰带 + 两条腿环（贴着腿，不是套一圈呼啦圈） ---- */
  const belt = slot(torusGeo, MAT.harness);
  belt.position.copy(hip).addScaledVector(up, 0.035);
  belt.quaternion.setFromUnitVectors(FROM_WALL, up);
  belt.scale.set(0.132, 0.126, 0.026);
  /* 腿环不再画成环：直接从腿根到胯拉两根扁织带，藏在裤缝里 */
  for (let i = 2; i < 4; i++) {
    if (!rigs[i]) continue;
    const A = V(rigs[i], 'a');
    seg(hip.clone().addScaledVector(up, 0.01).addScaledVector(side, (A.x > b.x ? 1 : -1) * 0.045), A, 0.016, MAT.strap, torch);
  }

  /* ---- 粉袋（挂在腰侧后下方，不挡裆） ---- */
  const bagP = hip.clone().addScaledVector(up, -0.075).addScaledVector(side, 0.148).addScaledVector(TO_WALL, 0.062);
  const bag = ball(bagP, 0.032, MAT.chalk, 1.30, 1, .78);
  bag.quaternion.copy(basisQuat(up, TO_WALL));
  ball(bagP.clone().addScaledVector(up, 0.048).addScaledVector(TO_WALL, 0.008), 0.024, MAT.strap, 1.7, 1.15, 1);

  /* ---- 脖子 / 头 / 头发 / 头盔 ---- */
  const neck = sh.clone().addScaledVector(up, 0.01);
  seg(neck, neck.clone().addScaledVector(up, 0.058), 0.046, MAT.skinP, torch);
  const hc0 = rigs[0] ? rigs[0].c[1] : 0, hc1 = rigs[1] ? rigs[1].c[1] : 0;
  const upHand = hc0 < hc1 ? -1 : 1;            /* 抬得更高的那只手在哪一侧 */
  const head = sh.clone().addScaledVector(up, 0.198).addScaledVector(TO_WALL, 0.01)
    .addScaledVector(side, -upHand * 0.032).addScaledVector(FROM_WALL, 0.022);
  const hd = slot(FIG.head, MAT.skin);
  hd.position.copy(head);
  hd.quaternion.copy(basisQuat(up, FROM_WALL));
  hd.scale.set(1.06, 1.05, 1.02);
  /* 发际：只在盔沿下面露一小片后颈，不是一整个黑球 */
  /* 后颈只留一点皮肤和盔沿的阴影，不再放棕色球 */
  const helm = slot(helmGeo, MAT.helmet);
  helm.position.copy(head).addScaledVector(up, 0.008).addScaledVector(TO_WALL, 0.004);
  helm.quaternion.copy(basisQuat(up, FROM_WALL));
  helm.scale.set(0.082, 0.086, 0.088);
  /* 盔沿：一圈很薄的裙边，不做成一个外凸的环，免得在脑后压出一道黑箍 */
  const brim = slot(sph, MAT.helmet);
  brim.position.copy(head).addScaledVector(up, 0.012).addScaledVector(TO_WALL, 0.002);
  brim.quaternion.copy(basisQuat(up, FROM_WALL));
  brim.scale.set(0.084, 0.050, 0.087);
  /* 下颌带 */
  seg(head.clone().addScaledVector(side, -0.082).addScaledVector(up, -0.005),
    head.clone().addScaledVector(side, -0.05).addScaledVector(up, -0.085), 0.008, MAT.strap, torch);
  seg(head.clone().addScaledVector(side, 0.082).addScaledVector(up, -0.005),
    head.clone().addScaledVector(side, 0.05).addScaledVector(up, -0.085), 0.008, MAT.strap, torch);

  /* ---- 肩窝 ---- */
  for (let i = 0; i < 2; i++) if (rigs[i]) {
    const p = V(rigs[i], 'a');
    ball(p, 0.054, MAT.jacket, 1, 1, .98);
    /* 肩与躯干的交界压一层暗，胳膊才像长在身上 */
    const o = occl(p.clone().addScaledVector(FROM_WALL, 0.088), 0.22);
    o.material = occlMat;
  }
  for (let i = 2; i < 4; i++) if (rigs[i]) {
    occl(V(rigs[i], 'a').addScaledVector(FROM_WALL, 0.075), 0.19);
  }

  /* ---- 四肢 ---- */
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i], rig = rigs[i];
    if (!L || !rig) continue;
    const hand = L.kind === 'hand';
    const A = V(rig, 'a'), B = V(rig, 'b'), C = V(rig, 'c');
    const wz = L.hold ? depthAt(L.hold.x, L.hold.y) : depthAt(C.x, C.y);
    /* climber 组整体在 z = -minD + 0.028；要让手脚落在该点壁面前 2cm，
       局部 z 应为 (minD - wz) - 0.006，且只能往里收、不能往外推 */
    C.z = Math.min(C.z, minD - wz - 0.006);

    if (hand) {
      /* 肘按解剖重解：向外、向下、离壁一点，不再做成“横向撑开的鸡翅” */
      const L1 = A.distanceTo(B), L2 = B.distanceTo(C);
      const outward = new THREE.Vector3(Math.sign(A.x - b.x) || 1, 0, 0);
      const pole = outward.clone().multiplyScalar(.10)
        .add(new THREE.Vector3(0, -.95, 0)).addScaledVector(FROM_WALL, .30);
      const elbow = ikJoint(A, C, L1, L2, pole.normalize(), new THREE.Vector3());
      bonePart(FIG.armU, A, elbow, MAT.jacket);
      ball(elbow, 0.040, MAT.jacket, .95, 1.0, .95);
      const wrist = C.clone().addScaledVector(C.clone().sub(elbow).normalize(), -0.028);
      bonePart(FIG.armL, elbow, wrist, MAT.jacketDark);
      const dir = new THREE.Vector3().subVectors(C, elbow).normalize();
      /* 手掌顺着手臂的方向扣上去，只往里压一点 */
      const fingerDir = dir.clone().multiplyScalar(.62).addScaledVector(TO_WALL, .62).add(new THREE.Vector3(0, -.12, 0)).normalize();
      const hnd = slot(FIG.hand, MAT.skinChalk);
      hnd.position.copy(C).addScaledVector(TO_WALL, 0.006);
      hnd.quaternion.copy(basisQuat(fingerDir, FROM_WALL));
      hnd.scale.set(1.04, 1.04, 1.02);
    } else {
      /* 膝盖按解剖重建：膝盖往外前，别照抄 2.5D 那种外八的极向量 */
      const legLen = A.distanceTo(C);
      const dirAC = new THREE.Vector3().subVectors(C, A).normalize();
      const outward = new THREE.Vector3(Math.sign(A.x - b.x) || 1, 0, 0);
      const bendDir = outward.clone().multiplyScalar(.92).addScaledVector(FROM_WALL, .26).normalize();
      const tucked = !!G.dyno && !!(rig && rig.lead === false);
      const knee = A.clone()
        .addScaledVector(dirAC, tucked ? legLen * .44 : legLen * .5)
        .addScaledVector(bendDir, tucked ? Math.min(.105, legLen * .15) : Math.min(.028, legLen * .035));
      bonePart(FIG.thigh, A, knee, MAT.pants, 0.90);
      ball(knee, 0.043, MAT.pants, .94, 1.0, .94);
      bonePart(FIG.shin, knee, C, MAT.pants, 0.90);
      /* 鞋：顺着小腿方向伸出去，脚尖点壁 */
      const toeDir = new THREE.Vector3().subVectors(C, knee).normalize()
        .multiplyScalar(tucked ? 1 : .78)
        .addScaledVector(TO_WALL, tucked ? .12 : .42)
        .addScaledVector(up, tucked ? -.45 : 0).normalize();
      const shoe = slot(FIG.shoe, MAT.shoe);
      shoe.position.copy(C).addScaledVector(toeDir, -0.024);
      shoe.quaternion.copy(basisQuat(toeDir, FROM_WALL));
      shoe.scale.set(1, 1.0, 1);
    }
  }

  /* 贴壁的柔和落影：让人真的压在墙上，而不是飘着 */
  if (aoQuad) {
    aoQuad.visible = true;
    aoQuad.position.set(b.x, b.y - 0.02, 0.014);
  }

  /* 多余的网格收起来 */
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
  d.textContent = '3D v22';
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
  sun.position.set(cx - halfW * 0.78, cy + halfH * 0.92, d * 1.35);
  rim.position.set(cx + halfW * 0.9, cy + halfH * 0.7, -d * 0.9);
  rim.target.position.set(cx, cy, 0);
  rim.target.updateMatrixWorld();
  sun.target.position.set(cx, cy, 0);
  sun.target.updateMatrixWorld();
  sun.shadow.normalBias = 0.02 + 0.02 * (halfH / 8);
}

/* ---------- 对外：每帧 ---------- */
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
    renderer.setPixelRatio(Math.min(dpr, 1.75));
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
  fill.position.copy(camera.position).addScaledVector(UP, 1.4).addScaledVector(new THREE.Vector3(1, 0, 0), 1.2);
  fill.target.position.copy(climber.position);
  fill.target.updateMatrixWorld();
  syncClimber(G);
  const now = performance.now();
  const dtms = state.lastT ? Math.min(64, now - state.lastT) : 16;
  state.lastT = now;
  updateDust(dtms / 1000);
  /* 背景贴片跟随相机（转视角时始终铺满视野） */
  const bd = 80, bh = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * bd;
  const dir = new THREE.Vector3();
  camera.getWorldDirection(dir);
  bgMesh.position.copy(camera.position).addScaledVector(dir, bd);
  bgMesh.quaternion.copy(camera.quaternion);
  bgMesh.scale.set(bh * camera.aspect * 1.25, bh * 1.25, 1);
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
  resetOrbit: () => { state.yaw = 0; state.pitch = 0; },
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











