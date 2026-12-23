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

const sun = new THREE.DirectionalLight(0xfff3e2, 1.95);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0009;
sun.shadow.normalBias = 0.05;
sun.shadow.radius = 2.2;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0xa7bdd2, 0x2b241d, 2.1));
const fill = new THREE.DirectionalLight(0x8fb2d6, 0.42);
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
    g.fillStyle = '#8d918f'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 5200; i++) {
      const t = Math.random();
      const v = 96 + t * 74;
      g.fillStyle = `rgba(${v},${v - 4 + t * 6},${v - 12},${.35 + t * .5})`;
      const r = .8 + Math.random() * 3.4;
      g.beginPath(); g.arc(Math.random() * S, Math.random() * S, r, 0, 6.2832); g.fill();
    }
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${58 + Math.random() * 26},${54 + Math.random() * 22},${44 + Math.random() * 18},.5)`;
      g.beginPath(); g.arc(Math.random() * S, Math.random() * S, .8 + Math.random() * 2, 0, 6.2832); g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(9, 3);
  return t;
}

function buildWorld3D(w, forced) {
  for (let i = wallGroup.children.length - 1; i >= 0; i--) {
    const o = wallGroup.children[i];
    wallGroup.remove(o);
    if (o.geometry) o.geometry.dispose();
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
      const rx = Math.max(3, (L / 2 + r * 2.3) * sc2);
      const ry = Math.max(2.2, r * 2.5 * sc2);
      bg2.save();
      bg2.translate(px, py);
      bg2.rotate(-(h.ang || 0));          /* 画布 y 朝下，角度反号 */
      bg2.scale(1, ry / rx);
      const rg = bg2.createRadialGradient(0, 0, rx * 0.10, 0, 0, rx);
      rg.addColorStop(0, 'rgba(8,6,3,.60)');
      rg.addColorStop(.40, 'rgba(10,8,5,.42)');
      rg.addColorStop(.74, 'rgba(12,10,7,.14)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      bg2.fillStyle = rg;
      bg2.beginPath(); bg2.arc(0, 0, rx, 0, Math.PI * 2); bg2.fill();
      /* 槽口上缘一道磨亮的口沿 */
      bg2.beginPath();
      bg2.arc(0, 0, rx * 0.99, Math.PI * 1.06, Math.PI * 1.94);
      bg2.strokeStyle = 'rgba(232,214,184,.14)';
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

  const mat = new THREE.MeshStandardMaterial({
    map: wallTex, roughness: .96, metalness: 0,
    normalMap: buildNormalMap(state.depth, w.height / w.width),
    normalScale: new THREE.Vector2(0.82, 0.82),
    side: THREE.FrontSide
  });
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
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x6f767c, roughness: 1, flatShading: true, side: THREE.DoubleSide });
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

  /* 墙脚接地阴影带 */
  const aoMat = new THREE.MeshBasicMaterial({
    color: indoor ? 0x0a0d11 : 0x3c3f42, transparent: true, opacity: indoor ? .55 : .38, depthWrite: false
  });
  const aoGeo = new THREE.PlaneGeometry(w.width, 0.9, 1, 1);
  const aoPos = aoGeo.attributes.position;
  for (let i = 0; i < aoPos.count; i++) aoPos.setZ(i, 0);
  const aoMesh = new THREE.Mesh(aoGeo, aoMat);
  aoMesh.rotation.x = -Math.PI / 2;
  aoMesh.position.set(w.width / 2, 0.004, 0.45);
  wallGroup.add(aoMesh);

  /* 室内：补两面侧墙 + 一条顶部框，转视角时不会看见「悬空一张板」 */
  if (indoor) {
    const sideMat = new THREE.MeshStandardMaterial({ color: 0x343a41, roughness: 1, side: THREE.DoubleSide });
    for (const sx of [0, w.width]) {
      const sg = new THREE.PlaneGeometry(16, w.height * 1.15);
      const sm = new THREE.Mesh(sg, sideMat);
      sm.rotation.y = Math.PI / 2;
      sm.position.set(sx, w.height * 0.5, 8);
      sm.receiveShadow = true;
      wallGroup.add(sm);
    }
    const capGeo = new THREE.PlaneGeometry(w.width, 16);
    const capMat = new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 1, side: THREE.DoubleSide });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(w.width / 2, w.height * 1.02, 8);
    wallGroup.add(cap);
    /* 墙脚踢脚线（岩馆墙板都有这一条） */
    const kbGeo = new THREE.BoxGeometry(w.width, 0.34, 0.18);
    const kbMat = new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: .95 });
    const kb = new THREE.Mesh(kbGeo, kbMat);
    kb.position.set(w.width / 2, 0.17, 0.09);
    kb.castShadow = true; kb.receiveShadow = true;
    wallGroup.add(kb);
  }

  /* 背景 */
  const art = (window.CLIMB_ART || {});
  const img = indoor ? art.gym : art.sky;
  if (img && img.complete !== false && img.width) {
    const t = new THREE.CanvasTexture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    bgMat.map = t; bgMat.color.set(indoor ? 0x9aa0a6 : 0xffffff); bgMat.needsUpdate = true;
  } else {
    bgMat.map = null; bgMat.color.set(indoor ? 0x2a2f34 : 0x9fb6cc); bgMat.needsUpdate = true;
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
    new THREE.PlaneGeometry(1.9, 2.2),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: .85 })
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
function weave(g, S, step, a) {
  g.fillStyle = 'rgba(255,255,255,' + a + ')';
  for (let y = 0; y < S; y += step) g.fillRect(0, y, S, 1);
  g.fillStyle = 'rgba(0,0,0,' + (a * .8) + ')';
  for (let x = 0; x < S; x += step) g.fillRect(x, 0, 1, S);
}

const TEX = {
  jacket: texCanvas(256, (g, S) => {
    g.fillStyle = '#ef7c28'; g.fillRect(0, 0, S, S);
    weave(g, S, 4, .018);
    grain(g, S, 3200, .07);
    g.strokeStyle = 'rgba(120,48,8,.30)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(S * .5, 0); g.lineTo(S * .5, S); g.stroke();
    g.strokeStyle = 'rgba(120,48,8,.20)'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, S * .24); g.lineTo(S, S * .26); g.stroke();
    g.fillStyle = 'rgba(212,224,230,.5)'; g.fillRect(0, S * .86, S, S * .04);
    g.fillStyle = 'rgba(70,32,10,.30)'; g.fillRect(0, S * .90, S, 2);
    g.fillStyle = '#c9541a'; g.fillRect(S * .44, S * .42, S * .12, S * .07);
    g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(S * .455, S * .445, S * .09, 2);
    for (let i = 0; i < 12; i++) {
      g.strokeStyle = 'rgba(90,36,6,' + (0.05 + Math.random() * 0.06).toFixed(3) + ')';
      g.lineWidth = 2 + Math.random() * 5;
      const y0 = Math.random() * S;
      g.beginPath(); g.moveTo(0, y0);
      g.bezierCurveTo(S * .3, y0 + (Math.random() - .5) * 26, S * .7, y0 + (Math.random() - .5) * 26, S, y0 + (Math.random() - .5) * 14);
      g.stroke();
    }
  }),
  pants: texCanvas(256, (g, S) => {
    g.fillStyle = '#3b5770'; g.fillRect(0, 0, S, S);
    weave(g, S, 4, .026);
    grain(g, S, 3200, .09);
    g.strokeStyle = 'rgba(18,30,42,.30)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(S * .5, 0); g.lineTo(S * .5, S); g.stroke();
    for (let i = 0; i < 16; i++) {
      g.strokeStyle = 'rgba(12,20,30,' + (0.05 + Math.random() * 0.08).toFixed(3) + ')';
      g.lineWidth = 2 + Math.random() * 6;
      const y0 = Math.random() * S;
      g.beginPath(); g.moveTo(0, y0); g.lineTo(S, y0 + (Math.random() - .5) * 18); g.stroke();
    }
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
  })
};

function stdMat(color, rough, map) {
  return new THREE.MeshStandardMaterial({ color: color, roughness: rough, metalness: .02, map: map || null });
}
const MAT = {
  jacket: stdMat(0xffffff, .88, TEX.jacket),
  pants: stdMat(0xffffff, .92, TEX.pants),
  skin: stdMat(0xffffff, .74, TEX.skin),
  helmet: stdMat(0xffffff, .42, TEX.helmet),
  harness: stdMat(0x4e9c98, .68),
  strap: stdMat(0x2f6f6b, .72),
  chalk: stdMat(0xe9e6dc, 1),
  shoe: stdMat(0x3a4048, .82),
  rubber: stdMat(0x1b1f25, .95),
  hair: stdMat(0x8a6a52, .85)
};
const torch = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
const limbG = new THREE.CylinderGeometry(0.88, 1, 1, 12, 1, true);
const sph = new THREE.SphereGeometry(1, 16, 12);
const helmGeo = new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.72);
const torusGeo = new THREE.TorusGeometry(1, 0.22, 8, 20);

/* 躯干：一圈一圈的截面拉出来，有胸、有腰、有胯的体块
   （不是一块挤出板；镜头在背后时看得到背、侧腰和肩的转折） */
function trunkGeo() {
  const rings = [
    [-0.52, 0.096, 0.074, -0.004],
    [-0.42, 0.118, 0.090, 0.002],
    [-0.22, 0.124, 0.097, 0.009],
    [0.02, 0.132, 0.101, 0.012],
    [0.24, 0.149, 0.106, 0.008],
    [0.40, 0.163, 0.099, 0.000],
    [0.50, 0.126, 0.072, -0.010]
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
      if (flip) idx.push(a, c, b); else idx.push(a, b, c);
    }
  };
  cap(0.50, 0.112, 0.058, -0.010, false);
  cap(-0.52, 0.086, 0.058, -0.004, true);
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

/* 网格池：每帧复用同一批 mesh，避免每帧 new/dispose 造成卡顿与 GC */
const pool = [];
let poolI = 0;
function slot(geo, mat) {
  let m = pool[poolI];
  if (!m) { m = new THREE.Mesh(geo, mat); m.castShadow = true; climber.add(m); pool.push(m); }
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
  m.scale.set(r, len, r);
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
  if (!G || !G.body || !G.limbs || !G.limbs.length) {
    for (const m of pool) m.visible = false;
    if (aoQuad) aoQuad.visible = false;
    return;
  }

  const b = G.body;
  /* rig 给的 z 本身就是“离壁多少厘米”（肩 19cm / 髋 25cm），
     所以整个人直接贴在壁面上 —— 之前多顶出去的 28cm 就是“浮在墙前”的元凶 */
  climber.position.z = -depthAt(b.x, b.y);

  /* 先把四条肢体的骨骼点解出来（和 2.5D 用的是同一个 limbRig） */
  const rigs = [];
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i];
    let r = null;
    if (L) { try { r = hook.rig(L); } catch (e) { r = null; } }
    rigs.push(r);
  }
  const V = (r, k) => new THREE.Vector3(b.x + r[k][0] / 100, b.y - r[k][1] / 100, r[k][2] / 100);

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
  const torso = slot(trunkG, MAT.jacket);
  torso.position.copy(hip).addScaledVector(up, tlen * 0.51);
  torso.quaternion.copy(basisQuat(up, TO_WALL));
  torso.scale.set(1, tlen / 1.02, 1);

  /* ---- 骨盆 ---- */
  ball(hip.clone().addScaledVector(up, -0.005), 0.104, MAT.pants, .9, 1.12, .82);

  /* ---- 安全带：腰带 + 两条腿环（贴着腿，不是套一圈呼啦圈） ---- */
  const belt = slot(torusGeo, MAT.harness);
  belt.position.copy(hip).addScaledVector(up, 0.035);
  belt.quaternion.setFromUnitVectors(FROM_WALL, up);
  belt.scale.set(0.112, 0.112, 0.05);
  for (let i = 2; i < 4; i++) {
    if (!rigs[i]) continue;
    const A = V(rigs[i], 'a'), C0 = V(rigs[i], 'c');
    const d = new THREE.Vector3().subVectors(C0, A).normalize();
    const lp = slot(torusGeo, MAT.harness);
    lp.position.copy(A).addScaledVector(d, 0.10);
    lp.quaternion.setFromUnitVectors(FROM_WALL, d);
    lp.scale.set(0.086, 0.086, 0.045);
  }

  /* ---- 粉袋（挂在腰侧后下方，不挡裆） ---- */
  const bagP = hip.clone().addScaledVector(up, -0.11).addScaledVector(side, 0.155).addScaledVector(FROM_WALL, 0.02);
  ball(bagP, 0.037, MAT.chalk, 1.3, 1, .95);
  ball(bagP.clone().addScaledVector(up, 0.052), 0.028, MAT.strap, 1.6, 1, 1);

  /* ---- 脖子 / 头 / 头发 / 头盔 ---- */
  const neck = sh.clone().addScaledVector(up, 0.01);
  seg(neck, neck.clone().addScaledVector(up, 0.072), 0.038, MAT.skin, torch);
  const hc0 = rigs[0] ? rigs[0].c[1] : 0, hc1 = rigs[1] ? rigs[1].c[1] : 0;
  const upHand = hc0 < hc1 ? -1 : 1;            /* 抬得更高的那只手在哪一侧 */
  const head = sh.clone().addScaledVector(up, 0.178).addScaledVector(TO_WALL, 0.01)
    .addScaledVector(side, -upHand * 0.032).addScaledVector(FROM_WALL, 0.022);
  ball(head, 0.086, MAT.skin, 1.08, .94, 1.0);
  /* 发际：只在盔沿下面露一小片后颈，不是一整个黑球 */
  ball(head.clone().addScaledVector(FROM_WALL, 0.01).addScaledVector(up, -0.046), 0.077, MAT.hair, .62, .99, 1.0);
  const helm = slot(helmGeo, MAT.helmet);
  helm.position.copy(head).addScaledVector(up, 0.016);
  helm.quaternion.copy(basisQuat(up, TO_WALL));
  helm.scale.set(0.089, 0.093, 0.094);
  /* 盔沿：一圈很薄的裙边，不做成一个外凸的环，免得在脑后压出一道黑箍 */
  const helmRim = slot(torusGeo, MAT.helmet);
  helmRim.position.copy(head).addScaledVector(up, -0.008);
  helmRim.quaternion.copy(basisQuat(up, TO_WALL));
  helmRim.scale.set(0.087, 0.087, 0.022);
  /* 下颌带 */
  seg(head.clone().addScaledVector(side, -0.082).addScaledVector(up, -0.005),
    head.clone().addScaledVector(side, -0.05).addScaledVector(up, -0.085), 0.008, MAT.strap, torch);
  seg(head.clone().addScaledVector(side, 0.082).addScaledVector(up, -0.005),
    head.clone().addScaledVector(side, 0.05).addScaledVector(up, -0.085), 0.008, MAT.strap, torch);

  /* ---- 肩窝 ---- */
  for (let i = 0; i < 2; i++) if (rigs[i]) ball(V(rigs[i], 'a'), 0.067, MAT.jacket, 1, 1, .98);

  /* ---- 四肢 ---- */
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i], rig = rigs[i];
    if (!L || !rig) continue;
    const hand = L.kind === 'hand';
    const A = V(rig, 'a'), B = V(rig, 'b'), C = V(rig, 'c');
    const wz = L.hold ? depthAt(L.hold.x, L.hold.y) : depthAt(C.x, C.y);
    C.z = Math.max(C.z, -wz + 0.045);

    if (hand) {
      /* 肘按解剖重解：向外、向下、离壁一点，不再做成“横向撑开的鸡翅” */
      const L1 = A.distanceTo(B), L2 = B.distanceTo(C);
      const outward = new THREE.Vector3(Math.sign(A.x - b.x) || 1, 0, 0);
      const pole = outward.clone().multiplyScalar(.55)
        .add(new THREE.Vector3(0, -.55, 0)).addScaledVector(FROM_WALL, .62);
      const elbow = ikJoint(A, C, L1, L2, pole.normalize(), new THREE.Vector3());
      seg(A, elbow, 0.058, MAT.jacket, limbG);
      ball(elbow, 0.05, MAT.jacket, .95);
      const wrist = C.clone().addScaledVector(C.clone().sub(elbow).normalize(), -0.03);
      seg(elbow, wrist, 0.047, MAT.jacket, limbG);
      seg(wrist, C.clone().addScaledVector(TO_WALL, .012), 0.034, MAT.skin, limbG);
      const dir = new THREE.Vector3().subVectors(C, elbow).normalize();
      /* 手掌顺着手臂的方向扣上去，只往里压一点 */
      const fingerDir = dir.clone().multiplyScalar(.62).addScaledVector(TO_WALL, .62).add(new THREE.Vector3(0, -.12, 0)).normalize();
      const hnd = slot(handG, MAT.skin);
      hnd.position.copy(C).addScaledVector(TO_WALL, 0.004);
      hnd.quaternion.copy(basisQuat(fingerDir, FROM_WALL));
      hnd.scale.set(.88, .88, .88);
    } else {
      /* 膝盖按解剖重建：膝盖往外前，别照抄 2.5D 那种外八的极向量 */
      const legLen = A.distanceTo(C);
      const dirAC = new THREE.Vector3().subVectors(C, A).normalize();
      const outward = new THREE.Vector3(Math.sign(A.x - b.x) || 1, 0, 0);
      const bendDir = outward.clone().multiplyScalar(.5).addScaledVector(FROM_WALL, .62).normalize();
      const tucked = !!G.dyno && !!(rig && rig.lead === false);
      const knee = A.clone()
        .addScaledVector(dirAC, tucked ? legLen * .44 : legLen * .5)
        .addScaledVector(bendDir, tucked ? Math.min(.105, legLen * .15) : Math.min(.028, legLen * .035));
      seg(A, knee, 0.082, MAT.pants, limbG);
      ball(knee, 0.068, MAT.pants, .96);
      seg(knee, C, 0.055, MAT.pants, limbG);
      ball(C, 0.046, MAT.pants, .95);
      /* 鞋：顺着小腿方向伸出去，脚尖点壁 */
      const toeDir = new THREE.Vector3().subVectors(C, knee).normalize()
        .multiplyScalar(tucked ? 1 : .78)
        .addScaledVector(TO_WALL, tucked ? .12 : .42)
        .addScaledVector(up, tucked ? -.45 : 0).normalize();
      const shoe = slot(sph, MAT.shoe);
      shoe.position.copy(C).addScaledVector(toeDir, 0.075);
      shoe.quaternion.copy(basisQuat(toeDir, FROM_WALL));
      shoe.scale.set(0.052, 0.112, 0.048);
      const toe = slot(sph, MAT.rubber);
      toe.position.copy(C).addScaledVector(toeDir, 0.162);
      toe.quaternion.copy(shoe.quaternion);
      toe.scale.set(0.049, 0.045, 0.044);
      /* 后跟的橡胶围条 */
      ball(C.clone().addScaledVector(toeDir, -0.012), 0.05, MAT.rubber, .8, 1, 1);
    }
  }

  /* 贴壁的柔和落影：让人真的压在墙上，而不是飘着 */
  if (aoQuad) {
    aoQuad.visible = true;
    aoQuad.position.set(b.x, b.y - 0.02, 0.014);
  }

  /* 多余的网格收起来 */
  for (let i = poolI; i < pool.length; i++) pool[i].visible = false;
}

/* ---------- 相机：与 2.5D 的 proj/scaleAt 严格对齐 ---------- */
function syncCamera(G, cam, zoom, W, H2) {
  const d = (H() && H().CAM_D) || 6.2;
  const k0 = zoom;                       // 岩壁平面（z=0）每米像素
  const halfH = (H2 / 2) / k0;           // z=0 处的半高（米）
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfH / d));
  camera.aspect = W / H2;
  const cx = cam.x - (cam.shakeX || 0) / k0;
  const cy = cam.y + (H2 * 0.08) / k0 - (cam.shakeY || 0) / k0;
  const yaw = state.yaw || 0, pitch = state.pitch || 0;
  if (Math.abs(yaw) < 1e-4 && Math.abs(pitch) < 1e-4) {
    camera.position.set(cx, cy, d);
  } else {
    /* 绕攀爬者做真正的球面环绕：能看见岩壁凸起、厚度和地面 */
    const cp = Math.cos(pitch);
    camera.position.set(cx + d * cp * Math.sin(yaw), cy + d * Math.sin(pitch), d * cp * Math.cos(yaw));
  }
  camera.lookAt(cx, cy, 0);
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
  sun.target.position.set(cx, cy, 0);
  sun.target.updateMatrixWorld();
  sun.shadow.normalBias = 0.02 + 0.02 * (halfH / 8);
}

/* ---------- 对外：每帧 ---------- */
function frame(G, w, info) {
  if (!w) return false;
  if (!state.built || state.worldId !== (w.id + w.env + (w.def ? w.def.h : ''))) {
    state.worldId = w.id + w.env + (w.def ? w.def.h : '');
    state.yaw = 0; state.pitch = 0;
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
  syncCamera(G, info.cam, info.zoom, W, H2);
  syncClimber(G);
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
  /* 拖空白：绕攀爬者转视角 */
  orbitBy: (dx, dy) => {
    state.yaw = Math.max(-1.42, Math.min(1.42, (state.yaw || 0) - dx * 0.006));
    state.pitch = Math.max(-0.95, Math.min(0.95, (state.pitch || 0) + dy * 0.005));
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











