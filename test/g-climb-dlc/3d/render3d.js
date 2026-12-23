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
scene.add(new THREE.HemisphereLight(0xa7bdd2, 0x2b241d, 2.0));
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

/* 位移：岩壁本身的隆起（relief）、岩点处的小凹坑、层理噪声 */
function buildDepth(w, W) {
  const indoor = w.env === 'indoor';
  const gx = 200, gy = Math.max(60, Math.round(200 * w.height / w.width));
  const cell = w.width / gx;
  const D = new Float32Array((gx + 1) * (gy + 1));
  const relief = (w.relief || []).slice();
  const holds = (w.holds || []);
  /* 岩点按行分桶，避免逐点扫全部 */
  const bandH = w.height / 60, bands = Array.from({ length: 62 }, () => []);
  for (const h of holds) {
    const b = Math.max(0, Math.min(61, Math.floor(h.y / bandH)));
    bands[b].push(h);
  }
  for (let j = 0; j <= gy; j++) {
    const y = w.height * j / gy;
    const near = [];
    const b0 = Math.max(0, Math.floor(y / bandH) - 1), b1 = Math.min(61, b0 + 2);
    for (let b = b0; b <= b1; b++) for (const h of bands[b]) near.push(h);
    for (let i = 0; i <= gx; i++) {
      const x = w.width * i / gx;
      let d = 0;
      /* 低频起伏：让整面岩壁有体积，不是一张纸 */
      d += (Math.sin(x * 0.55 + 1.2) * Math.cos(y * 0.42 + 0.4) * 0.072)
        + (Math.sin(x * 1.31 + y * 0.87) * 0.038)
        + (Math.sin(y * 2.1 + x * 0.3) * 0.02);
      for (const r of relief) {
        const dx = (x - r.x) / (r.rx || 1), dy = (y - r.y) / (r.ry || 1);
        const q = dx * dx + dy * dy;
        if (q > 3.2) continue;
        const f = Math.exp(-q * 1.25);
        d += (r.a || 0.14) * (r.lit >= 0 ? 1 : -1) * f * 1.18;
      }
      for (const h of near) {
        const hw = Math.max(0.12, h.w * 0.055);
        const dx = (x - h.x) / (hw * 1.5), dy = (y - h.y) / (hw * 1.15);
        const q = dx * dx + dy * dy;
        if (q > 3.4) continue;
        /* 室内是钉在板上的树脂点（凸），室外是天然口袋（凹） */
        d += (indoor ? 1 : -1) * 0.055 * Math.exp(-q * 2.1);
      }
      /* 四边收平：岩壁边缘不能鼓出唇边，要跟地面接得平 */
      const mx = Math.min(x, w.width - x) / (w.width * 0.018);
      const my = Math.min(y, w.height - y) / (w.height * 0.012);
      d *= Math.max(0, Math.min(1, Math.min(mx, my)));
      D[j * (gx + 1) + i] = d;
    }
  }
  return { D, gx, gy };
}

function depthAt(x, y) {
  const m = state.depth; if (!m) return 0;
  const fx = Math.max(0, Math.min(m.gx, x / state.world.width * m.gx));
  const fy = Math.max(0, Math.min(m.gy, y / state.world.height * m.gy));
  const i = Math.round(fx), j = Math.round(fy);
  return m.D[j * (m.gx + 1) + i] || 0;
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
  const bake = hook.bakeWall(2048);
  if (!bake) return false;

  wallTex = new THREE.CanvasTexture(bake.canvas);
  wallTex.colorSpace = THREE.SRGBColorSpace;
  wallTex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  state.world = w;
  state.depth = buildDepth(w, bake.worldW);

  const SEG_X = 190, SEG_Y = Math.max(64, Math.round(SEG_X * w.height / w.width));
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
  sun.intensity = indoor ? 1.72 : 1.95;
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
const MAT = {
  jacket: new THREE.MeshStandardMaterial({ color: 0xff872e, roughness: .82 }),
  pants: new THREE.MeshStandardMaterial({ color: 0x3e5b71, roughness: .88 }),
  skin: new THREE.MeshStandardMaterial({ color: 0xffd9ab, roughness: .75 }),
  helmet: new THREE.MeshStandardMaterial({ color: 0xf4f1e4, roughness: .45 }),
  harness: new THREE.MeshStandardMaterial({ color: 0x4e9c98, roughness: .7 }),
  chalk: new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 1 })
};
const torch = new THREE.CylinderGeometry(1, 1, 1, 8, 1, true);
const sph = new THREE.SphereGeometry(1, 10, 8);
const helmGeo = new THREE.SphereGeometry(1, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56);
const torusGeo = new THREE.TorusGeometry(1, 0.22, 6, 16);

/* 外套轮廓：肩宽、腰窄，挤出一个有厚度的壳 —— 比一个球更像原版那个小人 */
function jacketGeo() {
  const s = new THREE.Shape();
  const P = [[-.10, -.5], [-.115, -.16], [-.152, .06], [-.188, .30], [-.163, .455],
  [-.062, .5], [.062, .5], [.163, .455], [.188, .30], [.152, .06], [.115, -.16], [.10, -.5]];
  s.moveTo(P[0][0], P[0][1]);
  for (let i = 1; i < P.length; i++) s.lineTo(P[i][0], P[i][1]);
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: .30, bevelEnabled: true, bevelSize: .026, bevelThickness: .026, bevelSegments: 2, curveSegments: 2 });
  g.translate(0, 0, -.15);
  g.computeVertexNormals();
  return g;
}
const jacketG = jacketGeo();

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
function seg(a, b, r, mat) {
  const m = slot(torch, mat);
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
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();

function syncClimber(G) {
  const hook = H();
  poolI = 0;
  if (!G || !G.body || !G.limbs || !G.limbs.length) {
    for (const m of pool) m.visible = false;
    return;
  }

  const b = G.body;
  /* 岩壁在 z=0，凸起会顶到正 z；人贴着壁上，别被吃掉也别浮太远 */
  climber.position.z = -depthAt(b.x, b.y) + 0.28;

  /* 先把四条肢体的骨骼点解出来（和 2.5D 用的是同一个 limbRig） */
  const rigs = [];
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i];
    let r = null;
    if (L) { try { r = hook.rig(L); } catch (e) { r = null; } }
    rigs.push(r);
  }
  const V = (r, k) => new THREE.Vector3(b.x + r[k][0] / 100, b.y - r[k][1] / 100, r[k][2] / 100);

  /* 肩 = 两只手上端点；髋 = 两只脚下端点 */
  let sh = new THREE.Vector3(b.x, b.y + 0.26, 0.15);
  let hip = new THREE.Vector3(b.x, b.y - 0.16, 0.14);
  if (rigs[0] && rigs[1]) sh = V(rigs[0], 'a').add(V(rigs[1], 'a')).multiplyScalar(.5);
  if (rigs[2] && rigs[3]) hip = V(rigs[2], 'a').add(V(rigs[3], 'a')).multiplyScalar(.5);
  const chest = sh.clone().lerp(hip, .34);
  const neck = sh.clone().add(new THREE.Vector3(0, .06, .01));

  /* 躯干：挤出的橙色外套壳，沿 髋→肩 立起来 */
  const torso = slot(jacketG, MAT.jacket);
  const tv = _v1.subVectors(sh, hip);
  const tlen = tv.length() || .45;
  torso.position.copy(hip).addScaledVector(tv, .5);
  torso.quaternion.setFromUnitVectors(UP, _v2.copy(tv).normalize());
  /* 外套横截面按身高微调，别显得像根柱子 */
  torso.scale.set(.95, tlen * .94, .95);
  /* 脖子 */
  ball(neck, 0.048, MAT.skin, 1.1, 1, 1);
  /* 肩窝 */
  if (rigs[0]) ball(V(rigs[0], 'a'), 0.068, MAT.jacket, 1, .95, .95);
  if (rigs[1]) ball(V(rigs[1], 'a'), 0.068, MAT.jacket, 1, .95, .95);
  /* 髋 / 裤腰 */
  ball(hip, 0.1, MAT.pants, .78, 1.2, .62);
  /* 粉袋 */
  ball(hip.clone().add(new THREE.Vector3(0.105, 0.012, 0.1)), 0.062, MAT.chalk, .82);
  /* 头 + 盔 */
  const head = neck.clone().add(new THREE.Vector3(0, 0.108, 0.006));
  ball(head, 0.09, MAT.skin, 1.04, 1, 1);
  const helm = slot(helmGeo, MAT.helmet);
  helm.position.copy(head).add(new THREE.Vector3(0, 0.012, 0));
  helm.scale.set(0.107, 0.107, 0.107);
  const brim = slot(torusGeo, MAT.helmet);
  brim.position.copy(head).add(new THREE.Vector3(0, 0.002, 0.014));
  brim.rotation.x = Math.PI / 2 - 0.16;
  brim.scale.set(0.1, 0.1, 0.07);
  /* 安全带 */
  const belt = slot(torusGeo, MAT.harness);
  belt.position.copy(hip).add(new THREE.Vector3(0, 0.024, 0));
  belt.rotation.x = Math.PI / 2;
  belt.scale.set(0.088, 0.088, 0.1);

  /* 四肢 */
  for (let i = 0; i < 4; i++) {
    const L = G.limbs[i], rig = rigs[i];
    if (!L || !rig) continue;
    const hand = L.kind === 'hand';
    const mat = hand ? MAT.jacket : MAT.pants;
    const A = V(rig, 'a'), B = V(rig, 'b'), C = V(rig, 'c');
    const wz = L.hold ? depthAt(L.hold.x, L.hold.y) : depthAt(C.x, C.y);
    C.z = Math.max(C.z, -wz + 0.045);
    seg(A, B, hand ? 0.05 : 0.064, mat);
    seg(B, C, hand ? 0.041 : 0.053, mat);
    ball(C, hand ? 0.045 : 0.052, hand ? MAT.skin : MAT.pants, .9);
    ball(B, hand ? 0.046 : 0.055, mat, .95);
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
  s.near = 0.4; s.far = d * 4 + 40;
  s.updateProjectionMatrix();
  sun.position.set(cx - halfW * 0.8, cy + halfH * 1.1, d + 3.2);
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
    state.yaw = Math.max(-1.25, Math.min(1.25, (state.yaw || 0) - dx * 0.006));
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