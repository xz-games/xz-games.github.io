/* 引力井 · 深空 3D —— 规则版
   · 四周死墙：球一出界就死（墙透明）
   · 关卡里可放反弹墙（内部）
   · 闯关时炮台朝向和初速都固定，玩家靠摆天体改引力场，空格发射
   · 造关：三维坐标放天体，选吸引/排斥 + 强度；靶子/炮口朝向也能摆 */
(function () {
  'use strict';
  const T = THREE, V = T.Vector3;

  const HALF = 46;          // 死墙半边长：活动区 92³
  const BR = 1.4;           // 球半径
  const SUB = 1 / 240;      // 物理子步
  const TARGET_R = 4.6;
  const VLAUNCH = 26;       // 出膛速度：固定值，玩家改不了（想借力就把排斥天体摆到炮后面）

  /* ───────── 渲染底座 ───────── */
  const canvas = document.getElementById('c');
  /* 手机/平板：真机 DPR 常常是 3，按 2 倍再叠 4×MSAA 就是桌面四倍的像素量，
     手机上先要的是稳住的帧率，清晰度交给下面那层自适应慢慢加回来。 */
  const IS_TOUCH = (navigator.maxTouchPoints || 0) > 0 ||
    (window.matchMedia && matchMedia('(any-pointer: coarse)').matches);
  const DPR_CAP = IS_TOUCH ? 1.5 : 2;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, DPR_CAP));
  renderer.setSize(innerWidth, innerHeight, false);
  if ('outputColorSpace' in renderer) renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(58, innerWidth / innerHeight, 0.4, 8000);
  scene.add(new T.AmbientLight(0x405680, .82));
  scene.add(new T.HemisphereLight(0xa4ceff, 0x1a2230, .60));
  const key = new T.DirectionalLight(0xfff2dc, 3.25); scene.add(key);
  const rim = new T.DirectionalLight(0x6fa8ff, 1.15); scene.add(rim);
  const fill = new T.DirectionalLight(0x8fb4e6, .28); fill.position.set(-70, 40, 110); scene.add(fill);

  /* ───────── 轻量辉光（bloom） ─────────
     恒星、吸积盘、命中闪光以前只是「亮」，没有真正往外溢的光。
     这里做标准三步：主画面进 RT → 亮部抽出来降到 1/4 → 两次分离模糊 → 加法叠回去。
     全部自写、不依赖 three 的 examples，手机上把模糊降到 1/6 或整段关掉即可。 */
  const fsScene = new T.Scene();
  const fsCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const fsQuad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
  fsQuad.frustumCulled = false; fsScene.add(fsQuad);
  const brightMat = new T.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uTh: { value: .64 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTh; varying vec2 vUv;
      void main(){ vec4 c = texture2D(tDiffuse, vUv);
        float l = max(c.r, max(c.g, c.b));
        float k = smoothstep(uTh, uTh + .22, l);
        gl_FragColor = vec4(c.rgb * k, 1.); }`
  });
  const blurMat = new T.ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, uDir: { value: new T.Vector2(1, 0) }, uTexel: { value: new T.Vector2(1 / 4, 1 / 4) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 uDir; uniform vec2 uTexel; varying vec2 vUv;
      void main(){
        vec2 d = uDir * uTexel;
        vec3 s = texture2D(tDiffuse, vUv).rgb * .227;
        s += (texture2D(tDiffuse, vUv + d * 1.3846).rgb + texture2D(tDiffuse, vUv - d * 1.3846).rgb) * .316;
        s += (texture2D(tDiffuse, vUv + d * 3.2308).rgb + texture2D(tDiffuse, vUv - d * 3.2308).rgb) * .070;
        gl_FragColor = vec4(s, 1.);
      }`
  });
  const compMat = new T.ShaderMaterial({
    uniforms: { tScene: { value: null }, tBloom: { value: null }, uAmt: { value: .62 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
    fragmentShader: `uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uAmt; varying vec2 vUv;
      void main(){
        vec3 base = texture2D(tScene, vUv).rgb;
        vec3 bl = texture2D(tBloom, vUv).rgb;
        vec3 c = max(base + bl * uAmt, 0.);
        /* 中间缓冲是线性的，这里自己补上 sRGB 编码——
           交给浏览器直接显示线性值会让整个画面压暗一档，星空尤其明显 */
        c = mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(vec3(.0031308), c));
        gl_FragColor = vec4(c, 1.);
      }`,
    depthTest: false, depthWrite: false
  });
  let rtScene = null, rtA = null, rtB = null, bloomDiv = 4;
  function resizeBloom() {
    const w = Math.max(1, Math.floor(innerWidth * dprNow)), h = Math.max(1, Math.floor(innerHeight * dprNow));
    if (!rtScene) {
      /* samples:4 保住 MSAA——搬进 RT 之后如果不开多重采样，边缘会肉眼可见地变糊 */
      rtScene = new T.WebGLRenderTarget(w, h, { samples: IS_TOUCH ? 0 : 4, depthBuffer: true });
      rtA = new T.WebGLRenderTarget(Math.max(1, w / bloomDiv | 0), Math.max(1, h / bloomDiv | 0), { depthBuffer: false });
      rtB = new T.WebGLRenderTarget(Math.max(1, w / bloomDiv | 0), Math.max(1, h / bloomDiv | 0), { depthBuffer: false });
      /* 标成 sRGB：采样时硬件解码回线性，bloom 就在线性空间里算，最后 compMat 再编码回 sRGB。
         标成线性反而会双重编码——画面发白、颜色被冲淡，这一条是实测踩出来的。 */
      rtScene.texture.colorSpace = T.SRGBColorSpace;
    } else {
      rtScene.setSize(w, h);
      rtA.setSize(Math.max(1, w / bloomDiv | 0), Math.max(1, h / bloomDiv | 0));
      rtB.setSize(Math.max(1, w / bloomDiv | 0), Math.max(1, h / bloomDiv | 0));
    }
    blurMat.uniforms.uTexel.value.set(1 / rtA.width, 1 / rtA.height);
  }
  function renderFrame() {
    const useBloom = QL < 2;
    if (!useBloom) { renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
    if (!rtScene) resizeBloom();
    renderer.setRenderTarget(rtScene); renderer.render(scene, camera);

    fsQuad.material = brightMat;
    brightMat.uniforms.tDiffuse.value = rtScene.texture;
    renderer.setRenderTarget(rtA); renderer.render(fsScene, fsCam);

    fsQuad.material = blurMat;
    blurMat.uniforms.tDiffuse.value = rtA.texture;
    blurMat.uniforms.uDir.value.set(1, 0);
    renderer.setRenderTarget(rtB); renderer.render(fsScene, fsCam);
    blurMat.uniforms.tDiffuse.value = rtB.texture;
    blurMat.uniforms.uDir.value.set(0, 1);
    renderer.setRenderTarget(rtA); renderer.render(fsScene, fsCam);

    fsQuad.material = compMat;
    compMat.uniforms.tScene.value = rtScene.texture;
    compMat.uniforms.tBloom.value = rtA.texture;
    compMat.uniforms.uAmt.value = QL === 0 ? .44 : .30;
    renderer.setRenderTarget(null); renderer.render(fsScene, fsCam);
  }

  /* ───────── 程序化贴图 ───────── */
  function makeTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); draw(g, w, h);
    const t = new T.CanvasTexture(c);
    if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4; return t;
  }
  const TEX = {};
  TEX.glow = makeTex(256, 256, (g, w, h) => {
    const r = w / 2, grd = g.createRadialGradient(r, r, 0, r, r, r);
    grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(.18, 'rgba(255,255,255,.86)');
    grd.addColorStop(.42, 'rgba(255,255,255,.28)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  TEX.disk = makeTex(256, 256, (g, w, h) => {
    const r = w / 2, grd = g.createRadialGradient(r, r, r * .34, r, r, r);
    grd.addColorStop(0, 'rgba(255,236,196,0)'); grd.addColorStop(.30, 'rgba(255,226,170,.95)');
    grd.addColorStop(.55, 'rgba(255,158,86,.66)'); grd.addColorStop(.80, 'rgba(190,86,40,.24)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    g.beginPath(); g.arc(r, r, r * .33, 0, 7); g.fill();
  });
  TEX.ring = makeTex(512, 64, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, w, 0);
    grd.addColorStop(0, 'rgba(0,0,0,0)'); grd.addColorStop(.10, 'rgba(226,212,178,.55)');
    grd.addColorStop(.28, 'rgba(240,228,196,.86)'); grd.addColorStop(.42, 'rgba(196,176,140,.25)');
    grd.addColorStop(.52, 'rgba(240,230,200,.80)'); grd.addColorStop(.70, 'rgba(206,188,152,.42)');
    grd.addColorStop(.86, 'rgba(236,224,192,.62)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) { g.globalAlpha = .18 + Math.random() * .5; g.fillRect(Math.random() * w, 0, 1 + Math.random() * 2.4, h); }
  });
  TEX.beam = makeTex(16, 128, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0, 'rgba(255,255,255,0)'); grd.addColorStop(.35, 'rgba(255,255,255,.55)');
    grd.addColorStop(.72, 'rgba(255,255,255,.85)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
  });
  TEX.grid = makeTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = 'rgba(140,206,255,.55)'; g.lineWidth = 1.6; g.strokeRect(0, 0, w, h);
    g.globalAlpha = .28; g.lineWidth = 1;
    for (let i = 1; i < 4; i++) {
      g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * h / 4); g.lineTo(w, i * h / 4); g.stroke();
    }
  });
  TEX.grid.wrapS = TEX.grid.wrapT = T.RepeatWrapping;
  TEX.sun = makeTex(512, 256, (g, w, h) => {
    g.fillStyle = '#ffb347'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 1.6 + Math.random() * 7;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, Math.random() > .4 ? 'rgba(255,250,226,.9)' : 'rgba(206,96,26,.5)');
      grd.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    for (let i = 0; i < 300; i++) {
      g.strokeStyle = 'rgba(255,226,170,.16)'; g.lineWidth = 1 + Math.random() * 1.6;
      const x = Math.random() * w, y = Math.random() * h, l = 6 + Math.random() * 26;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * .5, y + (Math.random() - .5) * 14, x + l, y + (Math.random() - .5) * 8); g.stroke();
    }
  });
  /* 3D 值噪声：星球贴图用它生成大陆/海洋，接缝自然（球面采样） */
  function h3(x, y, z, seed) {
    let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483647) ^ Math.imul(seed, 1442695041);
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
  }
  function vn3(x, y, z, seed) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    let xf = x - xi, yf = y - yi, zf = z - zi;
    xf = xf * xf * (3 - 2 * xf); yf = yf * yf * (3 - 2 * yf); zf = zf * zf * (3 - 2 * zf);
    const c000 = h3(xi, yi, zi, seed), c100 = h3(xi + 1, yi, zi, seed), c010 = h3(xi, yi + 1, zi, seed), c110 = h3(xi + 1, yi + 1, zi, seed);
    const c001 = h3(xi, yi, zi + 1, seed), c101 = h3(xi + 1, yi, zi + 1, seed), c011 = h3(xi, yi + 1, zi + 1, seed), c111 = h3(xi + 1, yi + 1, zi + 1, seed);
    const x00 = c000 + (c100 - c000) * xf, x10 = c010 + (c110 - c010) * xf;
    const x01 = c001 + (c101 - c001) * xf, x11 = c011 + (c111 - c011) * xf;
    const y0 = x00 + (x10 - x00) * yf, y1 = x01 + (x11 - x01) * yf;
    return y0 + (y1 - y0) * zf;
  }
  function fbm3(x, y, z, seed, oct) {
    let s = 0, a = .5, f = 1, norm = 0;
    for (let i = 0; i < (oct || 5); i++) { s += vn3(x * f, y * f, z * f, seed + i * 101) * a; norm += a; a *= .5; f *= 2.07; }
    return s / norm;
  }
  const TEXC = {};   // 星球贴图缓存（同一种星球只生成一次）
  function rockyTex(seed, moonish) {
    const key = 'r' + seed + (moonish ? 'm' : '');
    if (TEXC[key]) return TEXC[key];
    /* 手机用 512×256：行星在屏幕上直径常常不到 200px，768×384 是白烧的显存带宽 */
    const W = IS_TOUCH ? 512 : 768, H = IS_TOUCH ? 256 : 384;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H), d = img.data;
    const lerp = (a, b, t) => a + (b - a) * t;
    const mix = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];
    const deep = moonish ? [52, 54, 60] : [4, 22, 62];
    const mid = moonish ? [96, 98, 104] : [9, 65, 130];
    const shallow = moonish ? [150, 152, 158] : [23, 148, 173];
    const sand = moonish ? [176, 176, 180] : [205, 155, 102];
    const grass = moonish ? [138, 140, 146] : [78, 118, 84];
    const rock = moonish ? [118, 120, 126] : [112, 106, 92];
    const snow = [238, 246, 253];
    for (let y = 0; y < H; y++) {
      const ph = Math.PI * (y + .5) / H, sp = Math.sin(ph), cp = Math.cos(ph);
      for (let x = 0; x < W; x++) {
        const th = 2 * Math.PI * (x + .5) / W;
        const px = sp * Math.cos(th) * 2.3, py = cp * 2.3, pz = sp * Math.sin(th) * 2.3;
        let n = fbm3(px, py, pz, seed, 5);
        const warp = fbm3(px * 2.6 + 11, py * 2.6, pz * 2.6, seed + 7, 3);
        n = n * .78 + warp * .22;
        const lat = Math.abs(cp);
        let col;
        if (moonish) {
          const crater = fbm3(px * 5.2, py * 5.2, pz * 5.2, seed + 31, 4);
          col = mix(deep, mid, Math.min(1, n * 1.5));
          col = mix(col, rock, Math.max(0, (crater - .52) * 2.6));
          col = mix(col, shallow, Math.max(0, (n - .62) * 1.8));
          if (lat > .93) col = mix(col, snow, Math.min(.75, (lat - .93) * 12));
        } else {
          // 海陆之间做一段过渡带，避免像素级的锯齿海岸线
          const t0 = Math.min(1, Math.max(0, (n - .468) / .034));
          const dep = Math.min(1, Math.max(0, (.485 - n) * 4.2));
          let oc = mix(shallow, mid, dep); oc = mix(oc, deep, Math.max(0, dep - .35) * 1.5);
          const land = Math.min(1, Math.max(0, (n - .485) * 3.3));
          let lc = mix(sand, grass, Math.min(1, land * 1.6));
          lc = mix(lc, rock, Math.max(0, land - .55) * 1.7);
          if (lat > .70) lc = mix(lc, snow, Math.min(.85, (lat - .70) * 3.2));
          col = mix(oc, lc, t0 * t0 * (3 - 2 * t0));
        }
        const shade = .92 + .16 * fbm3(px * 9, py * 9, pz * 9, seed + 3, 2);
        const i = (y * W + x) * 4;
        d[i] = Math.min(255, col[0] * shade); d[i + 1] = Math.min(255, col[1] * shade); d[i + 2] = Math.min(255, col[2] * shade); d[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(c);
    if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4; TEXC[key] = t; return t;
  }
  function cloudTex(seed) {
    const key = 'c' + seed;
    if (TEXC[key]) return TEXC[key];
    const W = IS_TOUCH ? 384 : 512, H = IS_TOUCH ? 192 : 256;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    const img = g.createImageData(W, H), d = img.data;
    for (let y = 0; y < H; y++) {
      const ph = Math.PI * (y + .5) / H, sp = Math.sin(ph), cp = Math.cos(ph);
      for (let x = 0; x < W; x++) {
        const th = 2 * Math.PI * (x + .5) / W;
        const px = sp * Math.cos(th) * 3.4, py = cp * 3.4, pz = sp * Math.sin(th) * 3.4;
        const n = fbm3(px, py * 2.2, pz, seed, 4);
        const a = Math.max(0, Math.min(1, (n - .52) * 3.4));
        const i = (y * W + x) * 4;
        d[i] = 255; d[i + 1] = 255; d[i + 2] = 255; d[i + 3] = a * 235;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(c);
    if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace;
    TEXC[key] = t; return t;
  }
  function bandTex(colors) {
    const key = 'b' + colors.join('');
    if (TEXC[key]) return TEXC[key];       // 换档会反复重建巨行星，贴图不能每次都新做一张
    const t = makeTex(512, 256, (g, w, h) => {
      let y = 0;
      while (y < h) { const bh = 6 + Math.random() * 22; g.fillStyle = colors[(Math.random() * colors.length) | 0]; g.globalAlpha = .55 + Math.random() * .45; g.fillRect(0, y, w, bh); y += bh; }
      g.globalAlpha = .16;
      for (let i = 0; i < 40; i++) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(Math.random() * w, Math.random() * h, 20 + Math.random() * 60, 4 + Math.random() * 10, 0, 0, 7); g.fill(); }
    });
    TEXC[key] = t; return t;
  }

  /* ───────── 星空 ─────────
     原来是一大把点子，远看像撒了把盐。现在分两层：
     ① 一张 2048×1024 的等距柱状深空图贴在天球内壁——银河的雾、尘埃暗带、
        星云色斑、成片的细星全画在图里，运行时只是贴一张球，比一万个点还便宜；
     ② 一层锐利的星点留在真 3D 里，转视角时有视差，看得出这不是一张静止壁纸。 */
  const sky = new T.Group(); scene.add(sky);
  /* 星空那张图要跑几十万次噪声，原来是在启动时一口气同步烘完的——手机上就是白屏干等。
     现在先挂一张纯深色的天球占位，让第一帧立刻能出画面，真正的星图分片烘完再换上去。 */
  /* 分片烘焙的让路：不挂 setTimeout，而是排到主循环的下一帧再继续。
     定时器在后台标签、无头浏览器里会被限流成 1 秒一次，星空要几十秒才贴得上；
     主循环本来就在 rAF 里，按帧切片既稳又不会让首帧卡住。 */
  const skyWaiters = [];
  const idleTick = () => new Promise(r => skyWaiters.push(r));
  function flushSkyWaiters() { if (skyWaiters.length) for (const r of skyWaiters.splice(0)) r(); }
  const skyPlaceholder = new T.Mesh(new T.SphereGeometry(2600, 16, 10),
    new T.MeshBasicMaterial({ color: 0x05080f, side: T.BackSide, depthWrite: false, fog: false }));
  skyPlaceholder.renderOrder = -10; sky.add(skyPlaceholder);
  (async function buildSky() {
    const W = IS_TOUCH ? 1536 : 2048, H = IS_TOUCH ? 768 : 1024;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    let skySeed=712039;
    const rnd=()=>((skySeed=Math.imul(1664525,skySeed)+1013904223>>>0)/4294967296);

    // 预烘四色「柔星」小图：之后全靠 drawImage 铺，比一个个画渐变快一个量级
    const SP = {};
    function dot(key, rgb) {
      const s = 32, cc = document.createElement('canvas'); cc.width = cc.height = s;
      const c2 = cc.getContext('2d');
      const gr = c2.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      gr.addColorStop(0, 'rgba(' + rgb + ',1)');
      gr.addColorStop(.3, 'rgba(' + rgb + ',.42)');
      gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      c2.fillStyle = gr; c2.fillRect(0, 0, s, s);
      SP[key] = cc;
    }
    dot('w', '236,243,255'); dot('b', '198,216,255'); dot('y', '255,226,198'); dot('o', '255,240,222');
    const KEYS = ['w', 'w', 'w', 'b', 'b', 'y', 'o'];
    const pick = () => KEYS[(rnd() * KEYS.length) | 0];
    function star(x, y, r, a, key) {
      g.globalAlpha = a; g.drawImage(SP[key], x - r, y - r, r * 2, r * 2); g.globalAlpha = 1;
    }
    // 贴图左右是环绕的：靠边的东西在另一侧补一份，接缝才不会露一条硬直线
    function wrapX(x, pad, fn) {
      fn(x);
      if (x < pad) fn(x + W);
      if (x > W - pad) fn(x - W);
    }

    // Seamless, seeded dust lane. Bake once, at quarter resolution, before placing stars.
    /* 只有 1/4 分辨率：这层是低频的雾带，放大插值后肉眼看不出差别，
       像素量却掉到 1/16，手机上从「一两秒」变成几十毫秒。 */
    const sw=W>>2, sh=H>>2, sc=document.createElement('canvas');
    sc.width=sw;sc.height=sh;
    const c2=sc.getContext('2d'), pixels=c2.createImageData(sw,sh), data=pixels.data;
    const lut=new Float32Array(256*256);
    for(let i=0;i<lut.length;i++)lut[i]=rnd();
    function val(x,y,n){
      let ix=Math.floor(x), iy=Math.floor(y);x-=ix;y-=iy;
      x=x*x*(3-2*x);y=y*y*(3-2*y);
      const i=ix&(n-1), j=(ix+1)&(n-1), a=(iy&255)*256, b=((iy+1)&255)*256;
      return (lut[a+i]*(1-x)+lut[a+j]*x)*(1-y)+(lut[b+i]*(1-x)+lut[b+j]*x)*y;
    }
    for(let x=0;x<sw;x++){
      if((x&127)===0) await idleTick();   // 每 128 列让出一次，总共只切几片
      const u=x/sw, angle=u*Math.PI*2;
      const band=.484+.16*Math.sin(angle+.68)+.027*Math.sin(angle*3-.1);
      const blue=.5+.5*Math.cos(angle*3-.4);
      for(let y=0;y<sh;y++){
        const v=y/sh, i=(y*sw+x)*4;
        const warp=val(u*8,4*v,8)-.5;
        const d=v-band+.095*warp+.025*(val(u*32,v*16,32)-.5);
        let f=0;
        for(let j=0,n=8;j<6;j++,n*=2)f+=(val(u*n,(v+.16*warp)*n*.7,n)-.5)/(1<<j);
        const density=Math.max(.02,.5+f);
        const veil=Math.exp(-72*d*d)*density;
        const streak=d+.026*f, halo=Math.exp(-480*streak*streak);
        const rift=1-.94*Math.exp(-4900*(d-.018*f)**2);
        const glint=halo*rift*density*density, grain=(rnd()-.5)*1.5;
        data[i]=3+veil*(24-20*blue)+glint*27+grain;
        data[i+1]=8+veil*(12+18*blue)+glint*29+grain;
        data[i+2]=20+veil*43+glint*36+grain;
        data[i+3]=255;
      }
    }
    c2.putImageData(pixels,0,0);
    g.drawImage(sc,0,0,W,H);
    g.globalCompositeOperation='lighter';
    for(let i=0;i<3900;i++){
      if((i&1023)===0) await idleTick();
      const x=rnd()*W, u=x/W*2*Math.PI;
      const y=(i<950?(.484+.16*Math.sin(u+.68)+.027*Math.sin(u*3-.1)+(rnd()+rnd()-1)*.12):rnd())*H;
      const r=.55+rnd()*.8, a=.13+rnd()*.39, k=pick();
      wrapX(x,5,xx=>star(xx,y,r,a,k));
    }
    for(let i=0;i<115;i++){
      if((i&31)===0) await idleTick();
      const x=rnd()*W,y=rnd()*H,k=pick();
      wrapX(x,16,xx=>{star(xx,y,7,.09,k);star(xx,y,1.45,.72,k)});
    }
    g.globalCompositeOperation='source-over';
    const tex = new T.CanvasTexture(cv);
    if ('colorSpace' in tex) tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = T.RepeatWrapping; tex.wrapT = T.ClampToEdgeWrapping;
    tex.minFilter = T.LinearFilter; tex.magFilter = T.LinearFilter;
    tex.generateMipmaps = false;
    const dome = new T.Mesh(
      new T.SphereGeometry(2600, IS_TOUCH ? 48 : 64, IS_TOUCH ? 30 : 40),
      new T.MeshBasicMaterial({ map: tex, side: T.BackSide, depthWrite: false, fog: false })
    );
    dome.renderOrder = -10;
    sky.add(dome);
    if (skyPlaceholder.parent) { sky.remove(skyPlaceholder); skyPlaceholder.geometry.dispose(); skyPlaceholder.material.dispose(); }

    // ⑥ 真 3D 的锐星：贴图会被放大两三倍，最亮那几十颗交给点来画才够挺
    const N = 820, pos = new Float32Array(N * 3), col = new Float32Array(N * 3), sz = new Float32Array(N), c = new T.Color();
    for (let i = 0; i < N; i++) {
      const u = rnd() * 2 - 1, th = rnd() * Math.PI * 2, s = Math.sqrt(1 - u * u), R = 1450 + rnd() * 780;
      pos[i * 3] = Math.cos(th) * s * R; pos[i * 3 + 1] = u * R; pos[i * 3 + 2] = Math.sin(th) * s * R;
      c.setHSL(.56 + (rnd() - .5) * .17, .24 + rnd() * .3, .6 + rnd() * .3);
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      sz[i] = .8 + Math.pow(rnd(), 5.5) * 3.2;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.setAttribute('asize', new T.BufferAttribute(sz, 1));
    sky.add(new T.Points(geo, new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, vertexColors: true,
      uniforms: { uPix: { value: Math.min(window.devicePixelRatio || 1, DPR_CAP) } },
      vertexShader: `attribute float asize; varying vec3 vC; uniform float uPix;
        void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=asize*uPix*1.15; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC;
        void main(){ vec2 d=gl_PointCoord-vec2(.5); float r=length(d); float a=1.-smoothstep(.05,.5,r); gl_FragColor=vec4(vC*(a*1.1),a*.9); }`
    })));

    // ⑦ 近景尘埃：半径 190~420，镜头一转就能看出自己在一片空间里，而不是贴着一张球
    {
      const DN = 235, dp = new Float32Array(DN * 3), dcol = new Float32Array(DN * 3);
      for (let i = 0; i < DN; i++) {
        const u2 = rnd() * 2 - 1, th2 = rnd() * Math.PI * 2, sr = Math.sqrt(1 - u2 * u2), R2 = 190 + rnd() * 230;
        dp[i * 3] = Math.cos(th2) * sr * R2; dp[i * 3 + 1] = u2 * R2; dp[i * 3 + 2] = Math.sin(th2) * sr * R2;
        const g3 = .5 + rnd() * .5;
        dcol[i * 3] = .5 * g3; dcol[i * 3 + 1] = .64 * g3; dcol[i * 3 + 2] = .88 * g3;
      }
      const dgeo = new T.BufferGeometry();
      dgeo.setAttribute('position', new T.BufferAttribute(dp, 3));
      dgeo.setAttribute('color', new T.BufferAttribute(dcol, 3));
      sky.add(new T.Points(dgeo, new T.PointsMaterial({ map: TEX.glow, size: 1.2, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending })));
    }
  })().catch(e => {
    /* 烘焙挂了也别白屏：留着深色天球，星点层照常出来 */
    console.warn('[sky] 星图烘焙失败，保留深色天球', e);
    window.__skyErr = String((e && e.stack) || e);
  });

  /* ───────── 死墙（透明） ───────── */
  const wallGroup = new T.Group(); scene.add(wallGroup);
  (function buildWalls() {
    const box = new T.BoxGeometry(HALF * 2, HALF * 2, HALF * 2);
    wallGroup.add(new T.LineSegments(new T.EdgesGeometry(box), new T.LineBasicMaterial({ color: 0x9ddcff, transparent: true, opacity: .5, depthWrite: false })));
    wallGroup.add(new T.Mesh(box, new T.MeshBasicMaterial({ map: TEX.grid, color: 0x8ccdff, transparent: true, opacity: .10, side: T.BackSide, depthWrite: false, blending: T.AdditiveBlending })));
    const dotMat = new T.MeshBasicMaterial({ color: 0x9fdcff, transparent: true, opacity: .75 });
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      const d = new T.Mesh(new T.SphereGeometry(.55, 8, 6), dotMat);
      d.position.set(sx * HALF, sy * HALF, sz * HALF); wallGroup.add(d);
    }
  })();

  /* ───────── 框上的坐标系（永久）：12 条棱打刻度，按轴配色 ───────── */
  const AXC = [0xff8a78, 0x8dffa8, 0x8ab8ff];   // X 红 / Y 绿 / Z 蓝
  const frameGroup = new T.Group(); scene.add(frameGroup);
  const frameLabels = [];   // 框上的字：按「棱」分组，整组一起开关
  const frameEdges = [];

  /* ── 框上数字改成「一张图集 + 一个 InstancedMesh」 ──
     原来每个数字都是一个 Sprite，60 多个 Sprite 就是 60 多次 draw call，
     占了整帧绘制数的七成。现在所有字烘进一张 2048² 图集，
     一次画完；要藏某个字就把它的实例矩阵缩成 0。 */
  const LB = { size: 2048, sw: 256, sh: 64, perRow: 8, next: 0, list: [] };
  const lbCanvas = document.createElement('canvas');
  lbCanvas.width = lbCanvas.height = LB.size;
  const lbG = lbCanvas.getContext('2d');
  const lbTex = new T.CanvasTexture(lbCanvas);
  if ('colorSpace' in lbTex) lbTex.colorSpace = T.SRGBColorSpace;

  function paintLabel(g, s, css, plate) {
    g.clearRect(0, 0, 256, 64);
    g.font = 'bold 40px "Segoe UI", system-ui, -apple-system, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (plate) {
      g.fillStyle = 'rgba(8,14,22,.62)';
      g.beginPath();
      if (g.roundRect) g.roundRect(6, 6, 244, 52, 12); else g.rect(6, 6, 244, 52);
      g.fill();
    }
    g.shadowColor = 'rgba(0,0,0,.95)'; g.shadowBlur = 12;
    // 没有底板的字（框上的坐标数字）：描一圈深色边，星星上也能看清
    if (!plate) { g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = 'rgba(3,7,13,.9)'; g.strokeText(s, 128, 34); }
    g.fillStyle = css; g.fillText(s, 128, 34); g.shadowBlur = 0;
  }
  /* 把一行字烘进图集的下一格，返回这一格的 uv 与位置信息 */
  function bakeLabel(txt, css, w, alpha, v, edge) {
    const i = LB.next++;
    const cx = (i % LB.perRow) * LB.sw, cy = ((i / LB.perRow) | 0) * LB.sh;
    if (cy + LB.sh > LB.size) return null;           // 图集满了就别画，别把别的字写花
    const c = document.createElement('canvas'); c.width = LB.sw; c.height = LB.sh;
    paintLabel(c.getContext('2d'), txt, css, false);
    lbG.drawImage(c, cx, cy);
    lbTex.needsUpdate = true;
    const ent = {
      u: cx / LB.size, v: 1 - (cy + LB.sh) / LB.size,
      su: LB.sw / LB.size, sv: LB.sh / LB.size,
      w, alpha, val: v, edge, boost: 1, show: true
    };
    LB.list.push(ent);
    return ent;
  }
  let labelMesh = null;
  function buildLabelMesh() {
    const n = LB.list.length; if (!n) return;
    const geo = new T.PlaneGeometry(1, 1);
    const uvArr = new Float32Array(n * 4), alArr = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const L = LB.list[i];
      uvArr[i * 4] = L.u; uvArr[i * 4 + 1] = L.v; uvArr[i * 4 + 2] = L.su; uvArr[i * 4 + 3] = L.sv;
      alArr[i] = L.alpha;
    }
    geo.setAttribute('aUv', new T.InstancedBufferAttribute(uvArr, 4));
    geo.setAttribute('aAlpha', new T.InstancedBufferAttribute(alArr, 1));
    const mat = new T.ShaderMaterial({
      uniforms: { map: { value: lbTex } },
      transparent: true, depthWrite: false,
      vertexShader: `
        attribute vec4 aUv; attribute float aAlpha;
        varying vec2 vUv; varying float vA;
        void main(){
          vUv = uv * aUv.zw + aUv.xy; vA = aAlpha;
          vec4 p = modelViewMatrix * instanceMatrix * vec4(position, 1.);
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: `
        uniform sampler2D map; varying vec2 vUv; varying float vA;
        void main(){ vec4 c = texture2D(map, vUv); if(c.a < .02) discard;
          gl_FragColor = vec4(c.rgb, c.a * vA); }`
    });
    labelMesh = new T.InstancedMesh(geo, mat, n);
    labelMesh.frustumCulled = false;
    labelMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    labelMesh.renderOrder = 4;
    scene.add(labelMesh);
    syncLabels();
  }
  /* 每帧把实例矩阵摆好：位置 + 始终正对镜头 + 按屏幕高度补好的字号 */
  const _lm = new T.Matrix4(), _ls = new T.Vector3();
  function syncLabels() {
    if (!labelMesh) return;
    const q = camera.quaternion;
    for (let i = 0; i < LB.list.length; i++) {
      const L = LB.list[i];
      const w = L.show ? L.w * L.boost : 0;
      _ls.set(w, w / 4, 1);
      _lm.compose(L.pos, q, _ls);
      labelMesh.setMatrixAt(i, _lm);
    }
    labelMesh.instanceMatrix.needsUpdate = true;
  }
  (function buildFrame() {
    const H = HALF;
    // 给一条棱记下「必须和镜头同号」的固定坐标（只算 x / z，y 不算：人总在上头）
    const cullSpec = (ax, a) => {
      const spec = [];
      if (ax !== 0 && a[0] !== 0) spec.push(0, a[0]);
      if (ax !== 2 && a[2] !== 0) spec.push(2, a[2]);
      return spec;
    };
    const edges = [];
    for (const s of [-1, 1]) {
      edges.push([[-H, -H, s * H], [H, -H, s * H]]);   // 沿 X（底）
      edges.push([[-H, H, s * H], [H, H, s * H]]);     // 沿 X（顶）
      edges.push([[s * H, -H, -H], [s * H, -H, H]]);   // 沿 Z（底）
      edges.push([[s * H, H, -H], [s * H, H, H]]);     // 沿 Z（顶）
      for (const t of [-1, 1]) edges.push([[s * H, -H, t * H], [s * H, H, t * H]]); // 沿 Y
    }
    const segs = [[], [], []];
    for (const [a, c] of edges) {
      const ax = a[0] !== c[0] ? 0 : (a[1] !== c[1] ? 1 : 2);
      const fx = [0, 1, 2].filter(k => k !== ax);
      const mid = [0, 1, 2].map(k => (a[k] + c[k]) / 2);
      const inw = [0, 0, 0];
      inw[fx[0]] = -(mid[fx[0]] > 0 ? 1 : -1);
      inw[fx[1]] = -(mid[fx[1]] > 0 ? 1 : -1);
      for (let s = -40; s <= 40; s += 5) {
        const p = [0, 0, 0];
        p[ax] = s; p[fx[0]] = a[fx[0]]; p[fx[1]] = a[fx[1]];
        /* 小刻度：每 5 一根短的，每 10 略长一点点；刻度本身要小，别抢数字的戏 */
        const major = s % 10 === 0;
        const L = major ? 1.9 : 1.0;
        segs[ax].push(p[0], p[1], p[2], p[0] + inw[0] * L, p[1] + inw[1] * L, p[2] + inw[2] * L);
      }
      // 这条棱上的所有字归一组：要么一起显示，要么一起藏
      const grp = { ax, mid, cull: cullSpec(ax, a), w: 13, show: 1, entries: [] };
      const edgeIdx = frameEdges.length;
      frameEdges.push(grp);
      // 轴名：放在每条棱的中点外侧
      /* 轴名不带底板：每条棱一个，带底板就是满屏黑块，把球和刻度都盖住了 */
      const nmEnt = bakeLabel('XYZ'[ax], '#' + AXC[ax].toString(16).padStart(6, '0'), 13, .85, null, edgeIdx);
      if (nmEnt) {
        nmEnt.pos = new V(mid[0] + inw[0] * 3.4, mid[1] + inw[1] * 3.4, mid[2] + inw[2] * 3.4);
        grp.entries.push(nmEnt);
      }
      // 数字：底面四条棱每 10 一个（大字号，看清天体在哪格），竖棱只标 20 的倍数（竖向太挤）
      const labelable = (ax !== 1 && a[1] === -H) || (ax === 1 && (a[0] === H || a[2] === H));
      const steps = ax === 1 ? [-40, -20, 20, 40] : [-40, -30, -20, -10, 10, 20, 30, 40];
      const fontW = ax === 1 ? 16.5 : 19;
      if (labelable) {
        grp.w = fontW;
        for (const s of steps) {
          if (s > H - 2 || s < -(H - 2)) continue;
          const p = [0, 0, 0];
          p[ax] = s; p[fx[0]] = a[fx[0]]; p[fx[1]] = a[fx[1]];
          const tgEnt = bakeLabel(String(s).replace('-', '−'), '#' + AXC[ax].toString(16).padStart(6, '0'),
            fontW, 1, Math.abs(s), edgeIdx);
          if (!tgEnt) continue;
          tgEnt.pos = new V(p[0] + inw[0] * 5.2, p[1] + inw[1] * 5.2, p[2] + inw[2] * 5.2);
          grp.entries.push(tgEnt);
        }
      }
    }
    for (let ax = 0; ax < 3; ax++) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(segs[ax], 3));
      frameGroup.add(new T.LineSegments(g, new T.LineBasicMaterial({ color: AXC[ax], transparent: true, opacity: .55, depthWrite: false })));
    }
  })();

  /* 永久的三根淡轴线 + 正方向箭头：不选中任何东西也能一眼看出 +X / +Y / +Z 朝哪边。
     原来只有「点了球」才出现中心轴，没选中的时候整个场地没有方向感 */
  const ghostAxes = new T.Group(); scene.add(ghostAxes);
  (function buildGhostAxes() {
    const L = HALF;
    const dirs = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    dirs.forEach((d, i) => {
      const col = AXC[i];
      ghostAxes.add(new T.Line(
        new T.BufferGeometry().setFromPoints([new V(-d[0] * L, -d[1] * L, -d[2] * L), new V(d[0] * L, d[1] * L, d[2] * L)]),
        new T.LineBasicMaterial({ color: col, transparent: true, opacity: .18, depthWrite: false })));
      const cone = new T.Mesh(new T.ConeGeometry(0.95, 2.9, 10),
        new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .78, depthWrite: false }));
      cone.position.set(d[0] * (L - 1.5), d[1] * (L - 1.5), d[2] * (L - 1.5));
      if (i === 0) cone.rotation.z = -Math.PI / 2;
      if (i === 2) cone.rotation.x = Math.PI / 2;
      ghostAxes.add(cone);
    });
    ghostAxes.add(new T.Mesh(new T.SphereGeometry(.75, 12, 9),
      new T.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: .55 })));
  })();

  /* 框上的字跟着视角走：
     ① 背面那几条棱整条关掉；② 棱被压扁、数字会叠在一起时也关掉（按屏幕上的实际间距算）；
     ③ 屏幕越矮（手机横屏）框越小，数字按屏幕高度补大一点。 */
  const _camDir = new T.Vector3(), _rightV = new T.Vector3(), _pa = new T.Vector3(), _pb = new T.Vector3();
  let _labelBoost = 0;
  function cullFrameLabels() {
    const cx = camera.position.x, cz = camera.position.z;
    camera.getWorldDirection(_camDir);
    const boost = Math.min(1.55, Math.max(1, 620 / Math.max(240, innerHeight)));
    const rescale = Math.abs(boost - _labelBoost) > .02;
    if (rescale) {
      _labelBoost = boost;
      for (let i = 0; i < LB.list.length; i++) LB.list[i].boost = boost;
    }
    const pxX = innerWidth / 2, pxY = innerHeight / 2;
    _rightV.setFromMatrixColumn(camera.matrixWorld, 0);
    for (let e = 0; e < frameEdges.length; e++) {
      const ed = frameEdges[e], mid = ed.mid, c = ed.cull;
      let show = 1;   // 1=全显示 2=只显示 20 的倍数 0=全藏
      if (Math.abs(_camDir.getComponent(ed.ax)) >= .8) show = 0;
      for (let k = 0; show && k < c.length; k += 2) {
        const v = c[k] === 0 ? cx : cz;
        if (v * c[k + 1] < -0.001) show = 0;
      }
      if (show) {
        // 屏幕上 10 个单位有多宽 + 一个字有多宽：太挤就隔一个藏一个，还挤就整条别显示
        _pa.set(mid[0], mid[1], mid[2]).project(camera);
        _pb.set(mid[0], mid[1], mid[2]).addScaledVector(_rightV, 1).project(camera);
        const pxPerUnit = Math.hypot((_pb.x - _pa.x) * pxX, (_pb.y - _pa.y) * pxY);
        const ax0 = ed.ax;
        _pb.set(mid[0], mid[1], mid[2]);
        _pb.setComponent(ax0, _pb.getComponent(ax0) + 10);
        _pa.set(mid[0], mid[1], mid[2]).project(camera);
        _pb.project(camera);
        const d10 = Math.hypot((_pb.x - _pa.x) * pxX, (_pb.y - _pa.y) * pxY);
        const glyphPx = ed.w * boost * pxPerUnit * .34;
        if (d10 < glyphPx * 1.15) show = 2;
        if (d10 * 2 < glyphPx * 1.15) show = 0;
      }
      ed.show = show;
      const ents = ed.entries;
      for (let i = 0; i < ents.length; i++) {
        const en = ents[i];
        en.show = show !== 0 && (show === 1 || en.val == null || en.val % 20 === 0);
      }
    }
  }

  /* ───────── 中心的坐标轴：只在点了球的时候出现 ───────── */
  function textSprite(txt, css, w, plate) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d');
    const draw = (s, col) => paintLabel(g, s, col || css, plate);
    draw(txt, css);
    const t = new T.CanvasTexture(c);
    if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    const sp = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, opacity: .92, depthWrite: false }));
    sp.scale.set(w, w / 4, 1);
    sp.userData.w = w;   // 框上的坐标数字：小屏要按屏幕高度放大，才看得清
    sp.userData.set = (s, col) => { draw(s, col); t.needsUpdate = true; };
    return sp;
  }

  const axisGroup = new T.Group(); scene.add(axisGroup); axisGroup.visible = false;
  (function buildAxes() {
    const L = HALF;
    const dirs = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], names = ['X', 'Y', 'Z'];
    dirs.forEach((d, i) => {
      const col = AXC[i], hex = '#' + col.toString(16).padStart(6, '0');
      axisGroup.add(new T.Line(
        new T.BufferGeometry().setFromPoints([new V(-d[0] * L, -d[1] * L, -d[2] * L), new V(d[0] * L, d[1] * L, d[2] * L)]),
        new T.LineBasicMaterial({ color: col, transparent: true, opacity: .5, depthWrite: false })));
      // 细圆柱当轴芯，保证任何缩放下都看得见
      const cyl = new T.Mesh(new T.CylinderGeometry(.11, .11, L * 2, 6),
        new T.MeshBasicMaterial({ color: col, transparent: true, opacity: .55, depthWrite: false }));
      cyl.position.set(0, 0, 0);
      if (i === 0) cyl.rotation.z = Math.PI / 2;
      if (i === 2) cyl.rotation.x = Math.PI / 2;
      axisGroup.add(cyl);
      const pts = [];
      for (let s = -40; s <= 40; s += 8) if (s) pts.push(new V(d[0] * s, d[1] * s, d[2] * s));
      axisGroup.add(new T.Points(new T.BufferGeometry().setFromPoints(pts),
        new T.PointsMaterial({ color: col, size: 3, sizeAttenuation: false, transparent: true, opacity: .75, depthWrite: false })));
      // 轴名放在两端，深度测试开着：挡在星球后面的那个自然被挡住
      for (const e of [1, -1]) {
        const nm = textSprite(names[i], hex, 15, true);
        nm.material.opacity = .95;
        nm.position.set(d[0] * (L + 7) * e, d[1] * (L + 7) * e, d[2] * (L + 7) * e);
        axisGroup.add(nm);
      }
      for (const s of [-40, 40]) {
        const tg = textSprite((s > 0 ? '+' : '−') + Math.abs(s), hex, 11, true);
        tg.material.opacity = .7;
        tg.position.set(d[0] * s, d[1] * s, d[2] * s).add(new V(0, 3.4, 0));
        axisGroup.add(tg);
      }
    });
    axisGroup.add(new T.Mesh(new T.SphereGeometry(.9, 10, 8),
      new T.MeshBasicMaterial({ color: 0xdfefff, transparent: true, opacity: .85 })));
  })();

  /* ───────── 天体 ───────── */
  const KIND = {
    planet: { r: 11, tag: '行星' },
    sun: { r: 15, tag: '恒星' },
    gas: { r: 13, tag: '巨行星' },
    blackhole: { r: 5.5, tag: '黑洞' },
    neutron: { r: 2.4, tag: '中子星' },
    moon: { r: 4.6, tag: '卫星' },
    whitehole: { r: 6, tag: '白洞' }
  };
  const bodyGroup = new T.Group(); scene.add(bodyGroup);
  let bodies = [];

  /* ───────── 按引力大小定「它该长成什么」 ─────────
     现实中是质量决定形态：小的是卫星/岩块，中等的撑得起大气成类地行星，
     再大压成气态巨行星，再大点燃成恒星，塌过临界就是黑洞。
     这里的阈值是按本作既有关卡的强度反推的，所以老关卡长相一个都不变：
     mu 300→卫星、1000→岩石、1250→类地、2500→巨行星、2700→恒星、3600+→黑洞。
     排斥（白洞）和脉冲星有各自的物理形态，不受这套分档影响。 */
  function visOf(cfg) {
    if (cfg.kind === 'whitehole' || cfg.kind === 'neutron') return cfg.kind;
    const a = Math.abs(cfg.mu || 0);
    if (a < 500) return 'moon';
    if (a < 1000) return 'rock';
    if (a < 2000) return 'planet';
    if (a < 2600) return 'gas';
    if (a < 3400) return 'sun';
    return 'blackhole';
  }
  const VISTAG = {
    moon: '卫星', rock: '岩石行星', planet: '类地行星', gas: '气态巨行星',
    sun: '恒星', blackhole: '黑洞', neutron: '中子星', whitehole: '白洞'
  };
  const vistag = cfg => VISTAG[visOf(cfg)] || '天体';

  /* ───────── 引力 ⇄ 半径：现实里这两件事是同一件 ─────────
     一个天体有多大，是它的质量和密度说了算，不是两个旋钮各拧各的。
     普通天体按同一种密度：mu = RHO · r³；
     黑洞走史瓦西半径 r_s = 2GM/c²，也就是 mu 和 r 成正比（线性）；
     中子星、白洞按各自的极高密度。
     所以面板上现在只剩「强度」一个旋钮，半径由它算出来并写给你看。 */
  const RHO = 1.05, K_BH = 709, K_NS = 209.8, K_WH = 8.1;
  function radiusOfMu(mu, vis) {
    const a = Math.max(1, Math.abs(mu || 0));
    if (vis === 'blackhole') return Math.max(1.6, Math.min(16, a / K_BH));
    if (vis === 'neutron') return Math.max(1.2, Math.min(16, Math.cbrt(a / K_NS)));
    if (vis === 'whitehole') return Math.max(1.8, Math.min(16, Math.cbrt(a / K_WH)));
    return Math.max(2, Math.min(16, Math.cbrt(a / RHO)));
  }
  function radiusFor(muAbs, repel, vis) {
    // vis 传进来就按那一档的密度算（黑洞线性、中子星/白洞按极高密度）
    return radiusOfMu(muAbs, vis || visOf({ kind: repel ? 'whitehole' : 'moon', mu: (repel ? -1 : 1) * muAbs }));
  }

  /* 光晕登记表：所有 additive 柔光都记在这里一次，
     ① 质量阶梯降档时整体缩小（叠加层数是手机填充率的大头）
     ② 每帧把「铺满整屏」的那种巨大光晕按屏幕尺寸压回来，避免高倍放大时糊成一片白 */
  const halos = [];
  function registerHalos(root) {
    root.traverse(o => {
      if (o.isSprite && o.userData.isGlow && !o.userData.haloReg) {
        o.userData.haloReg = true;
        halos.push({ sp: o, sx: o.scale.x, sy: o.scale.y });
      }
    });
  }
  /* ── 屏幕空间恒定粗细的折线 ──
     WebGL 里 LineBasicMaterial 的 linewidth 在绝大多数平台被忽略，线永远只有 1 像素：
     在 3 倍屏的手机上细到几乎看不见。这里把折线展开成一条面向镜头的三角带，
     每个顶点在着色器里按「屏幕像素」往法线方向撑开，所以缩放时粗细不变。 */
  const fatLines = [];
  function makeFatLine(maxPts, color, widthPx, opt) {
    opt = opt || {};
    const VN = maxPts * 2;
    const pos = new Float32Array(VN * 3), prv = new Float32Array(VN * 3), nxt = new Float32Array(VN * 3);
    const side = new Float32Array(VN), dist = new Float32Array(VN);
    for (let i = 0; i < maxPts; i++) { side[i * 2] = -1; side[i * 2 + 1] = 1; }
    const idx = new Uint32Array(Math.max(0, (maxPts - 1) * 6));
    for (let i = 0; i < maxPts - 1; i++) {
      const b = i * 6, v = i * 2;
      idx[b] = v; idx[b + 1] = v + 1; idx[b + 2] = v + 2;
      idx[b + 3] = v + 2; idx[b + 4] = v + 1; idx[b + 5] = v + 3;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aPrev', new T.BufferAttribute(prv, 3));
    geo.setAttribute('aNext', new T.BufferAttribute(nxt, 3));
    geo.setAttribute('aSide', new T.BufferAttribute(side, 1));
    geo.setAttribute('aDist', new T.BufferAttribute(dist, 1));
    geo.setIndex(new T.BufferAttribute(idx, 1));
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      blending: opt.dashed ? T.NormalBlending : T.AdditiveBlending,
      uniforms: {
        uColor: { value: new T.Color(color) },
        uW: { value: widthPx }, uOp: { value: opt.opacity === undefined ? .9 : opt.opacity },
        uRes: { value: new T.Vector2(innerWidth, innerHeight) },
        uDash: { value: opt.dashed ? new T.Vector2(opt.dashSize || 2.2, (opt.dashSize || 2.2) + (opt.gapSize || 1.35)) : new T.Vector2(0, 1) }
      },
      vertexShader: `
        uniform vec2 uRes; uniform float uW;
        attribute vec3 aPrev; attribute vec3 aNext; attribute float aSide; attribute float aDist;
        varying float vD;
        void main(){
          vD = aDist;
          vec4 c = projectionMatrix * modelViewMatrix * vec4(position, 1.);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(aPrev, 1.);
          vec4 q = projectionMatrix * modelViewMatrix * vec4(aNext, 1.);
          vec2 sc = c.xy / max(1e-4, c.w);
          vec2 sp = p.xy / max(1e-4, p.w);
          vec2 sq = q.xy / max(1e-4, q.w);
          vec2 d = (sq - sp) * uRes;
          if (dot(d, d) < 1e-12) d = vec2(1.0, 0.0);
          d = normalize(d);
          vec2 n = vec2(-d.y, d.x);
          c.xy += n * (uW * .5) * aSide * 2.0 / uRes * c.w;
          gl_Position = c;
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uOp; uniform vec2 uDash; varying float vD;
        void main(){
          if (uDash.x > 0.0 && mod(vD, uDash.y) > uDash.x) discard;
          gl_FragColor = vec4(uColor, uOp);
        }`
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false;
    if (opt.renderOrder !== undefined) mesh.renderOrder = opt.renderOrder;
    mesh.visible = opt.visible !== false;
    scene.add(mesh);
    let cnt = 0;
    function commit(n) {
      cnt = n;
      for (let i = 0; i < n; i++) {
        const a = i > 0 ? i - 1 : 0, b = i < n - 1 ? i + 1 : n - 1;
        const i3 = i * 3, a3 = a * 3, b3 = b * 3, v6 = i * 6;
        prv[v6] = pos[a3]; prv[v6 + 1] = pos[a3 + 1]; prv[v6 + 2] = pos[a3 + 2];
        nxt[v6] = pos[b3]; nxt[v6 + 1] = pos[b3 + 1]; nxt[v6 + 2] = pos[b3 + 2];
        prv[v6 + 3] = pos[a3]; prv[v6 + 4] = pos[a3 + 1]; prv[v6 + 5] = pos[a3 + 2];
        nxt[v6 + 3] = pos[b3]; nxt[v6 + 4] = pos[b3 + 1]; nxt[v6 + 5] = pos[b3 + 2];
      }
      let acc = 0;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        if (i) acc += Math.hypot(pos[i3] - pos[i3 - 3], pos[i3 + 1] - pos[i3 - 2], pos[i3 + 2] - pos[i3 - 1]);
        dist[i * 2] = acc; dist[i * 2 + 1] = acc;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.aPrev.needsUpdate = true;
      geo.attributes.aNext.needsUpdate = true;
      geo.attributes.aDist.needsUpdate = true;
      geo.setDrawRange(0, Math.max(0, (n - 1) * 6));
    }
    const api = {
      mesh, geo, mat,
      setColor(hex) { mat.uniforms.uColor.value.setHex(hex); },
      setPoints(src, n) {
        n = Math.min(n, maxPts);
        for (let i = 0; i < n * 3; i++) pos[i] = src[i];
        commit(n);
      },
      push(x, y, z) {
        if (cnt >= maxPts) return;
        pos[cnt * 3] = x; pos[cnt * 3 + 1] = y; pos[cnt * 3 + 2] = z;
        commit(cnt + 1);
      },
      setCount(n) { geo.setDrawRange(0, Math.max(0, (Math.min(n, maxPts) - 1) * 6)); },
      clear() { cnt = 0; geo.setDrawRange(0, 0); },
      resize() { mat.uniforms.uRes.value.set(innerWidth, innerHeight); },
      get visible() { return mesh.visible; },
      set visible(v) { mesh.visible = v; }
    };
    fatLines.push(api);
    return api;
  }

  function glowSprite(color, size, opacity) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: TEX.glow, color, transparent: true, opacity: opacity === undefined ? 1 : opacity, depthWrite: false, blending: T.AdditiveBlending }));
    s.scale.set(size, size, 1); s.userData.isGlow = true; return s;
  }

  /* 球体细分按屏幕大小走：远处只有几十像素的球没必要用 56×36 的网格。
     每颗球备一高一低两套几何体，镜头拉近拉远时切换，切换点带一点回差。 */
  const lodList = [];
  const _lodV = new T.Vector3();
  function lodSphere(r, segA, segB, mat) {
    const loA = Math.max(10, Math.round(segA * .45)), loB = Math.max(8, Math.round(segB * .45));
    const hi = new T.SphereGeometry(r, segA, segB), lo = new T.SphereGeometry(r, loA, loB);
    const m = new T.Mesh(hi, mat);
    m.userData.lod = { hi, lo, r, low: false };
    lodList.push(m);
    return m;
  }
  function applyLOD() {
    const focal = innerHeight * camera.projectionMatrix.elements[5] * .5;
    for (let i = 0; i < lodList.length; i++) {
      const m = lodList[i];
      if (!m.parent) continue;
      const d = camera.position.distanceTo(m.getWorldPosition(_lodV));
      const px = m.userData.lod.r * 2 * focal / Math.max(1, d);
      const wantLow = px < 70;
      if (wantLow !== m.userData.lod.low) {
        m.userData.lod.low = wantLow;
        m.geometry = wantLow ? m.userData.lod.lo : m.userData.lod.hi;
      }
    }
  }

  /* 边缘光壳：一颗比本体大 3.5% 的球，只在轮廓处发亮。
     平行光只能给明暗分界，球体看起来还是「贴了张图的塑料球」；
     加一层菲涅尔边缘光之后，球才有厚度，也才像一颗悬在真空里的天体。 */
  const RIM_TINT = {
    planet: 0x8fd0ff, gas: 0xcfe4ff, moon: 0xbcd8f5, rock: 0xffcfae,
    blackhole: 0xffc78a, sun: 0xffe4bb, whitehole: 0xdff4ff, neutron: 0xcfe8ff
  };
  function addRim(g, vis, r) {
    const col = RIM_TINT[vis]; if (!col) return;
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      uniforms: { uCol: { value: new T.Color(col) }, uP: { value: vis === 'gas' || vis === 'sun' ? .30 : .44 } },
      vertexShader: `varying vec3 vN; varying vec3 vP;
        void main(){ vN = normalize(normalMatrix * normal);
          vec4 p = modelViewMatrix * vec4(position, 1.);
          vP = p.xyz; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform vec3 uCol; uniform float uP; varying vec3 vN; varying vec3 vP;
        void main(){
          float f = 1. - abs(dot(normalize(vN), normalize(-vP)));
          float a = pow(clamp(f, 0., 1.), 2.8) * uP;
          gl_FragColor = vec4(uCol, a);
        }`
    });
    const m = new T.Mesh(new T.SphereGeometry(r * 1.035, 26, 18), mat);
    m.userData.rim = true;
    g.add(m);
  }

  function makeBody(cfg) {
    const vis = visOf(cfg);
    const kv = KIND[vis] || KIND.planet;
    const r = cfg.r || kv.r || 11;
    const mu = cfg.mu;                       // 正=吸引，负=排斥
    const g = new T.Group(); g.position.set(cfg.p[0], cfg.p[1], cfg.p[2]);
    const b = { kind: cfg.kind, vis: vis, r, r0: r, mu, pos: g.position, obj: g };

    if (vis === 'sun') {
      g.add(lodSphere(r, 48, 32, new T.MeshBasicMaterial({ map: TEX.sun, color: 0xffd9a0 })));
      g.add(glowSprite(0xffb066, r * 6, .30)); g.add(glowSprite(0xffd08a, r * 2.4, .34));
    } else if (vis === 'planet' || vis === 'moon' || vis === 'rock') {
      const isMoon = vis === 'moon', isRock = vis === 'rock';
      const tex = isMoon ? rockyTex(7, true) : (isRock ? rockyTex(11, false) : rockyTex(3, false));
      g.add(lodSphere(r, 56, 36,
        new T.MeshStandardMaterial({ map: tex, roughness: isRock ? .97 : .93, metalness: .02,
          color: isRock ? 0xd8b6a0 : 0xffffff })));
      if (!isMoon && !isRock) {
        // 云层：一层比地表略大的半透明球，跟着星球慢慢转
        const cloud = new T.Mesh(new T.SphereGeometry(r * 1.012, 48, 32),
          new T.MeshStandardMaterial({ map: cloudTex(5), transparent: true, opacity: .55, roughness: 1, depthWrite: false }));
        g.add(cloud); b.cloud = cloud;
        // 大气边缘
        const atmo = new T.Mesh(new T.SphereGeometry(r * 1.09, 40, 28),
          new T.ShaderMaterial({
            transparent:true,side:T.BackSide,depthWrite:false,blending:T.AdditiveBlending,
            vertexShader: `varying float fall; varying float lum;
              void main(){
                vec3 n=normalize(normalMatrix*normal);
                vec4 p=modelViewMatrix*vec4(position,1.);
                fall=abs(dot(n,normalize(-p.xyz)));
                lum=.32+.68*max(0.,dot(n,normalize(vec3(-.86,.62,.0))));
                gl_Position=projectionMatrix*p;
              }`,
            fragmentShader: `varying float fall;varying float lum;
              void main(){gl_FragColor=vec4(.21,.72,1.,lum*smoothstep(.04,.46,fall)*.86);}`
          }));
        g.add(atmo);
        g.add(glowSprite(0x86b6ff, r * 3.6, .16));
      } else if (isMoon) {
        // 卫星：薄薄一层无大气的边光，看着是块冷石头
        g.add(glowSprite(0xa9c6e8, r * 2.6, .10));
      } else {
        // 岩石行星：一点尘埃日冕，压暗、偏红
        g.add(glowSprite(0xd8a882, r * 2.2, .10));
      }
    } else if (vis === 'gas') {
      const tex = bandTex(['#c9a877', '#e3cfa4', '#9d7f57', '#f0e3c6', '#8a6a48']);
      g.add(lodSphere(r, 44, 30, new T.MeshStandardMaterial({ map: tex, roughness: .95 })));
      const rg = new T.RingGeometry(r * 1.55, r * 2.9, 128, 2);
      const uv = rg.attributes.uv, pp = rg.attributes.position;
      for (let i = 0; i < uv.count; i++) {
        const rr = Math.hypot(pp.getX(i), pp.getY(i));
        uv.setXY(i, (rr - r * 1.55) / (r * 1.35), .5);
      }
      const rm = new T.Mesh(rg, new T.MeshBasicMaterial({ map: TEX.ring, transparent: true, opacity: .9, side: T.DoubleSide, depthWrite: false }));
      rm.rotation.x = Math.PI / 2 - .32; rm.rotation.z = .2; g.add(rm);
    } else if (vis === 'blackhole') {
      /* 视界就是一颗纯黑的球；外面一圈极细的「光子环」，再外面才是吸积盘。
         原来的透镜环 1.02~1.30r 又宽又亮，半径一大就糊成一个发光甜甜圈，
         把黑洞最该有的「黑」全盖掉了 —— 收成 1.015~1.055 的一条线，
         吸积盘外径也按活动区尺寸封顶，不然 r=11 时盘会扫到框子外面 */
      const IN = r * 1.10, OUT = Math.min(r * 4.6, 44), SPAN = Math.max(.01, OUT - IN);
      g.add(lodSphere(r, 32, 24, new T.MeshBasicMaterial({ color: 0x000000 })));
      const rg = new T.RingGeometry(IN, OUT, 128, 2);
      const uv = rg.attributes.uv, pp = rg.attributes.position;
      for (let i = 0; i < uv.count; i++) {
        const rr = Math.hypot(pp.getX(i), pp.getY(i));
        uv.setXY(i, (rr - IN) / SPAN, .5);
      }
      const disk = new T.Mesh(rg, new T.MeshBasicMaterial({ map: TEX.disk, transparent: true, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending, color: 0xffd7a0 }));
      disk.rotation.x = Math.PI / 2 - .38; g.add(disk); b.disk = disk;
      /* 只留一条极细的光子环。再叠一层宽环就会变回「白圈靶心」，
         黑洞靠的是黑得干净，不是靠亮 */
      const photon = new T.Mesh(new T.RingGeometry(r * 1.005, r * 1.028, 96, 1),
        new T.MeshBasicMaterial({ color: 0xfff3d8, transparent: true, opacity: .52, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
      photon.rotation.x = Math.PI / 2; g.add(photon);
      g.add(glowSprite(0xffb066, Math.min(r * 4.6, 46), .16));
    } else if (vis === 'whitehole') {
      g.add(lodSphere(r, 32, 24, new T.MeshBasicMaterial({ color: 0xe8f4ff })));
      g.add(glowSprite(0xdff4ff, r * 6.4, .5)); g.add(glowSprite(0x9fe4ff, r * 2.6, .9));
      for (const s of [-1, 1]) {
        const jet = glowSprite(0xc8e8ff, r * 6.6, .30);
        jet.scale.set(r * 1.5, r * 6.6, 1);
        jet.position.y = s * r * 3.1; g.add(jet);
        const core = glowSprite(0xffffff, r * 3.4, .55);
        core.scale.set(r * .7, r * 3.6, 1);
        core.position.y = s * r * 2.1; g.add(core);
      }
      const rings = [];
      for (let i = 0; i < 3; i++) {
        const rg = new T.Mesh(new T.RingGeometry(r * 1.02, r * 1.16, 80, 1), new T.MeshBasicMaterial({ color: 0xcdefff, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false, blending: T.AdditiveBlending }));
        rg.rotation.x = Math.PI / 2; rg.userData.ph = i / 3; g.add(rg); rings.push(rg);
      }
      b.rings = rings;
    } else if (vis === 'neutron') {
      g.add(lodSphere(r, 24, 18, new T.MeshBasicMaterial({ color: 0xeaf6ff })));
      g.add(glowSprite(0xbfe0ff, r * 12, .55));
      const beamMat = new T.MeshBasicMaterial({ map: TEX.beam, color: 0x9fd0ff, transparent: true, opacity: .30, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide });
      const beams = new T.Group();
      for (const s of [-1, 1]) {
        const beam = new T.Mesh(new T.ConeGeometry(r * 1.7, r * 26, 18, 1, true), beamMat);
        beam.position.y = s * r * 13; if (s < 0) beam.rotation.x = Math.PI; beams.add(beam);
      }
      g.add(beams); b.beams = beams;
    }
    addRim(g, vis, r);
    registerHalos(g);
    bodyGroup.add(g);
    return b;
  }

  /* ───────── 反弹墙 ───────── */
  const bounceGroup = new T.Group(); scene.add(bounceGroup);
  let bounces = [];
  function makeBounce(cfg) {
    const s = cfg.size || [20, 8, 20];
    const geo = new T.BoxGeometry(s[0], s[1], s[2]);
    const m = new T.Mesh(geo, new T.MeshBasicMaterial({ map: TEX.grid, color: 0x7fe0ff, transparent: true, opacity: .30, depthWrite: false, blending: T.AdditiveBlending }));
    m.position.set(cfg.p[0], cfg.p[1], cfg.p[2]);
    m.add(new T.LineSegments(new T.EdgesGeometry(geo), new T.LineBasicMaterial({ color: 0xa8ecff, transparent: true, opacity: .55 })));
    bounceGroup.add(m);
    return {
      pos: m.position, mesh: m,
      min: new V(cfg.p[0] - s[0] / 2, cfg.p[1] - s[1] / 2, cfg.p[2] - s[2] / 2),
      max: new V(cfg.p[0] + s[0] / 2, cfg.p[1] + s[1] / 2, cfg.p[2] + s[2] / 2)
    };
  }

  /* ───────── 靶子 ───────── */
  const targetGroup = new T.Group(); scene.add(targetGroup);
  const target = { pos: new V(), r: TARGET_R };
  /* 命中光环：一圈面片，命中通过时从靶心炸开再淡掉 */
  const hitFx = new T.Mesh(new T.RingGeometry(.55, 1, 44),
    new T.MeshBasicMaterial({ color: 0xa8ecff, transparent: true, opacity: 0, side: T.DoubleSide, depthWrite: false }));
  hitFx.visible = false; scene.add(hitFx);
  let hitT = 0;
  const HIT_MS = .75;
  (function buildTarget() {
    const ring1 = new T.Mesh(new T.TorusGeometry(TARGET_R, .30, 12, 56), new T.MeshBasicMaterial({ color: 0x9dffd8, transparent: true, opacity: 1 }));
    const ring2 = ring1.clone(); ring2.rotation.y = Math.PI / 2;
    const ring3 = new T.Mesh(new T.TorusGeometry(TARGET_R, .20, 10, 48), new T.MeshBasicMaterial({ color: 0x63e6c0, transparent: true, opacity: .6 }));
    ring3.rotation.x = Math.PI / 2;
    targetGroup.add(ring1, ring2, ring3);
    targetGroup.add(new T.Mesh(new T.SphereGeometry(TARGET_R * .86, 28, 20), new T.MeshBasicMaterial({ color: 0x061a15, transparent: true, opacity: .72 })));
    targetGroup.add(new T.Mesh(new T.SphereGeometry(.62, 14, 10), new T.MeshBasicMaterial({ color: 0xf0fffa })));
    targetGroup.add(glowSprite(0x7ff0cc, TARGET_R * 5.2, .34));
    targetGroup.add(glowSprite(0xd8fff2, TARGET_R * 1.7, .55));
    const post = new T.Mesh(new T.CylinderGeometry(.09, .09, 30, 8), new T.MeshBasicMaterial({ color: 0x8ff0d0, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending }));
    post.position.y = 15; targetGroup.add(post);
    // 靶子脚下的小十字，远看也能定位
    const crossMat = new T.MeshBasicMaterial({ color: 0x9dffd8, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending });
    for (const rot of [0, Math.PI / 2]) {
      const bar = new T.Mesh(new T.BoxGeometry(TARGET_R * 3.0, .1, .1), crossMat);
      bar.rotation.z = rot; targetGroup.add(bar);
    }
  })();

  /* ───────── 炮台（朝向由关卡给定，闯关时不可调） ───────── */
  const turret = new T.Group(); scene.add(turret);
  const aimDir = new V(0, 0, 1);
  let barrel;
  (function buildTurret() {
    const metal = new T.MeshStandardMaterial({ color: 0x7d8a99, roughness: .44, metalness: .38 });
    const dark = new T.MeshStandardMaterial({ color: 0x3a4653, roughness: .62, metalness: .32 });
    const trim = new T.MeshStandardMaterial({ color: 0xa8b6c6, roughness: .3, metalness: .55 });
    const glowMat = new T.MeshStandardMaterial({ color: 0x9fe4ff, emissive: 0x3f9fd0, emissiveIntensity: 1.1, roughness: .3 });
    // 底座：六角板 + 一圈螺栓
    const plate = new T.Mesh(new T.CylinderGeometry(4.2, 4.4, .9, 6), dark);
    plate.position.y = -2.0; turret.add(plate);
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2 + Math.PI / 6;
      const bolt = new T.Mesh(new T.CylinderGeometry(.22, .22, .3, 6), trim);
      bolt.position.set(Math.cos(a) * 3.5, -1.5, Math.sin(a) * 3.5); turret.add(bolt);
    }
    // 转向座
    const ring = new T.Mesh(new T.CylinderGeometry(3.2, 3.45, 1.5, 32), metal);
    ring.position.y = -1.1; turret.add(ring);
    const collar = new T.Mesh(new T.TorusGeometry(3.22, .12, 8, 48), glowMat);
    collar.rotation.x = Math.PI / 2; collar.position.y = -.42; turret.add(collar);
    // 球壳
    const shell = new T.Mesh(new T.SphereGeometry(2.2, 32, 22), metal);
    shell.position.y = .6; turret.add(shell);
    const eye = new T.Mesh(new T.SphereGeometry(.42, 16, 12), glowMat);
    eye.position.set(0, 1.0, 2.0); turret.add(eye);
    // 炮管
    barrel = new T.Group();
    const tube = new T.Mesh(new T.CylinderGeometry(.72, .92, 7.2, 24), metal); tube.position.y = 3.6; barrel.add(tube);
    for (const y of [1.4, 3.0, 4.6, 6.2]) {
      const rib = new T.Mesh(new T.TorusGeometry(.86, .09, 8, 28), trim);
      rib.rotation.x = Math.PI / 2; rib.position.y = y; barrel.add(rib);
    }
    const strip = new T.Mesh(new T.BoxGeometry(.09, 5.4, .09), glowMat);
    strip.position.set(0, 3.9, .9); barrel.add(strip);
    const muzzle = new T.Mesh(new T.CylinderGeometry(1.02, .86, 1.0, 24), trim);
    muzzle.position.y = 7.3; barrel.add(muzzle);
    const bore = new T.Mesh(new T.SphereGeometry(.62, 16, 12), glowMat);
    bore.position.y = 7.7; barrel.add(bore);
    turret.add(barrel);
    turret.add(glowSprite(0x6fc9ff, 14, .14));
    turret.scale.setScalar(1.75);
  })();

  /* 炮口朝向指示：一根从炮口沿发射方向伸出去的细箭头。
     以前场里只有一根炮管，玩家分不清它是朝上甩还是朝下压，也不知道球出手后先往哪走 */
  const aimGuide = new T.Group(); scene.add(aimGuide);
  const AIM_LEN = 26;
  (function buildAimGuide() {
    const mkMat = (c, o) => new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, blending: T.AdditiveBlending });
    const shaft = new T.Mesh(new T.CylinderGeometry(.72, .14, AIM_LEN, 12), mkMat(0x8fe6ff, .52));
    shaft.position.y = AIM_LEN / 2; aimGuide.add(shaft);
    const head = new T.Mesh(new T.ConeGeometry(1.9, 4.2, 16), mkMat(0xd8f6ff, .82));
    head.position.y = AIM_LEN + 1.2; aimGuide.add(head);
    const tip = glowSprite(0xbfefff, 11, .55); tip.position.y = AIM_LEN + 3.0; aimGuide.add(tip);
    // 炮口一圈小环：标出球真正的出手点
    const ring = new T.Mesh(new T.TorusGeometry(.95, .07, 8, 32), mkMat(0x9fe4ff, .5));
    ring.rotation.x = Math.PI / 2; ring.position.y = .35; aimGuide.add(ring);
  })();
  function paintAimGuide() {
    aimGuide.position.copy(turret.position).addScaledVector(aimDir, 13.2);
    aimGuide.quaternion.setFromUnitVectors(new V(0, 1, 0), aimDir);
    aimGuide.visible = state.mode === 'play' || state.mode === 'edit';
    /* 标题下面直接报炮口朝哪：上扬/下压几度、朝哪个方位。
       以前只有一根炮管，玩家看不出球出手后是往上甩还是往下压 */
    const tag = document.getElementById('aimdir');
    if (tag) {
      const up = Math.round(Math.asin(Math.max(-1, Math.min(1, aimDir.y))) * 57.2958);
      const az = Math.round(((Math.atan2(aimDir.x, aimDir.z) * 57.2958) + 360) % 360);
      tag.textContent = '炮口 ' + (up >= 0 ? '上扬 ' + up + '°' : '下压 ' + (-up) + '°') + ' · 方位 ' + az + '°';
    }
  }

  /* 炮口闪光 + 炮管后坐：纯表现，发射点坐标只由 turret.position / aimDir 决定，不参与物理 */
  const muzzleFlash = glowSprite(0xd9f2ff, 1, 0);
  muzzleFlash.visible = false;
  muzzleFlash.userData.dyn = true;      // 它的尺寸每帧都在被动画改，别让光晕调度去动它
  scene.add(muzzleFlash);
  let recoil = 0, flashT = 0;
  const FLASH_MS = .26;

  /* ───────── 球 / 轨迹 ───────── */
  const ball = new T.Mesh(new T.SphereGeometry(BR, 22, 16), new T.MeshBasicMaterial({ color: 0xdcf7ff }));
  const ballGlow = glowSprite(0x8fe6ff, 12, .85);
  ball.add(ballGlow); ball.visible = false; scene.add(ball);

  const TRAIL_MAX = 1200;
  /* 实弹轨迹：屏幕空间恒定粗细（手机上 1px 线基本看不见） */
  const trail = makeFatLine(TRAIL_MAX, 0x7fdcff, 2.4, { opacity: .85 });
  let trailN = 0;
  function trailPush(p) {
    if (trailN >= TRAIL_MAX) return;
    trailN++; trail.push(p.x, p.y, p.z);
  }
  function trailClear() { trailN = 0; trail.clear(); }

  const PREV_MAX = Math.ceil(20 / SUB) + 3; // 出膛、每个子步和终点均留有空间
  const prevGeo = new T.BufferGeometry();
  prevGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(PREV_MAX * 3), 3));
  const prevLine = makeFatLine(PREV_MAX, 0x9feaff, 2.2, { opacity: .58 });
  prevLine.visible = true;

  // 轨迹上的发光小点：远处也看得清这一条飞行的路
  const dotGeo = new T.BufferGeometry();
  dotGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(PREV_MAX * 3), 3));
  const prevDots = new T.Points(dotGeo, new T.PointsMaterial({
    map: TEX.glow, color: 0xcdf4ff, size: 2.4, sizeAttenuation: true,
    transparent: true, opacity: .85, depthWrite: false, blending: T.AdditiveBlending
  }));
  prevDots.frustumCulled = false; scene.add(prevDots);

  /* ───────── 物理 ───────── */
  function accelAt(p, out) {
    out.set(0, 0, 0);
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const dx = b.pos.x - p.x, dy = b.pos.y - p.y, dz = b.pos.z - p.z;
      const r2 = dx * dx + dy * dy + dz * dz;
      if (r2 < 1e-4) continue;
      const k = b.mu / (r2 * Math.sqrt(r2));
      out.x += dx * k; out.y += dy * k; out.z += dz * k;
    }
    return out;
  }
  const k1v = new V(), k2v = new V(), k3v = new V(), k4v = new V();
  const k1p = new V(), k2p = new V(), k3p = new V(), k4p = new V();
  const tp = new V(), tv = new V();
  function rk4(st, dt) {
    accelAt(st.p, k1v); k1p.copy(st.v);
    tp.copy(st.p).addScaledVector(k1p, dt * .5); tv.copy(st.v).addScaledVector(k1v, dt * .5); accelAt(tp, k2v); k2p.copy(tv);
    tp.copy(st.p).addScaledVector(k2p, dt * .5); tv.copy(st.v).addScaledVector(k2v, dt * .5); accelAt(tp, k3v); k3p.copy(tv);
    tp.copy(st.p).addScaledVector(k3p, dt); tv.copy(st.v).addScaledVector(k3v, dt); accelAt(tp, k4v); k4p.copy(tv);
    st.p.addScaledVector(k1p, dt / 6).addScaledVector(k2p, dt / 3).addScaledVector(k3p, dt / 3).addScaledVector(k4p, dt / 6);
    st.v.addScaledVector(k1v, dt / 6).addScaledVector(k2v, dt / 3).addScaledVector(k3v, dt / 3).addScaledVector(k4v, dt / 6);
  }

  // 判定：dead(出界) / body / bounce / target
  function judge(st, reflect) {
    if (Math.abs(st.p.x) > HALF - BR || Math.abs(st.p.y) > HALF - BR || Math.abs(st.p.z) > HALF - BR) return { type: 'dead' };
    if (st.p.distanceTo(target.pos) < TARGET_R) return { type: 'target' };
    for (let i = 0; i < bodies.length; i++) {
      const b = bodies[i];
      const d = st.p.distanceTo(b.pos);
      if (d < b.r + BR) {
        if (!reflect) return { type: 'body', body: b };
        const n = st.p.clone().sub(b.pos).normalize();
        st.p.copy(b.pos).addScaledVector(n, b.r + BR + .02);
        const dot = st.v.dot(n);
        st.v.addScaledVector(n, -2 * dot).multiplyScalar(.35);
        return { type: 'body', body: b };
      }
    }
    for (let i = 0; i < bounces.length; i++) {
      const w = bounces[i], p = st.p;
      if (p.x > w.min.x - BR && p.x < w.max.x + BR && p.y > w.min.y - BR && p.y < w.max.y + BR && p.z > w.min.z - BR && p.z < w.max.z + BR) {
        if (!reflect) return { type: 'bounce' };
        const dxp = w.max.x - p.x, dxn = p.x - w.min.x, dyp = w.max.y - p.y, dyn = p.y - w.min.y, dzp = w.max.z - p.z, dzn = p.z - w.min.z;
        const m = Math.min(dxp, dxn, dyp, dyn, dzp, dzn);
        if (m === dxp) { p.x = w.max.x + BR; st.v.x = Math.abs(st.v.x) * .8; }
        else if (m === dxn) { p.x = w.min.x - BR; st.v.x = -Math.abs(st.v.x) * .8; }
        else if (m === dyp) { p.y = w.max.y + BR; st.v.y = Math.abs(st.v.y) * .8; }
        else if (m === dyn) { p.y = w.min.y - BR; st.v.y = -Math.abs(st.v.y) * .8; }
        else if (m === dzp) { p.z = w.max.z + BR; st.v.z = Math.abs(st.v.z) * .8; }
        else { p.z = w.min.z - BR; st.v.z = -Math.abs(st.v.z) * .8; }
        return { type: 'bounce' };
      }
    }
    return null;
  }

  /* ───────── 关卡 ───────── */
  // 仅供关卡回归检查。用与面板相同的强度、半径，不给玩家预放天体。
  function exampleCore(mu,p) {
    return {kind:mu<0?'whitehole':'moon',mu,p,r:radiusFor(Math.abs(mu),mu<0)};
  }
  const LEVELS = [
    {
      name: '01 · 引力绕行', hint: '炮口和初速都是定死的。摆一颗天体，让引力把球拐到靶子上。',
      turret: { p: [-36, -30, -36], dir: [0.78, 0.30, 0.55] },
      target: [35.12, -6.83, 21.39], sol: exampleCore(1800, [-24, -40, -24]),
      bodies: [{ kind: 'planet', p: [0, 0, 0], mu: 1400 }]
    },
    {
      name: '02 · 双星', hint: '两颗星本来就在拉扯。再补一颗，让路线拐第二道弯。',
      turret: { p: [-38, -28, -38], dir: [0.592, 0.624, 0.51] },
      target: [23.71, 5.98, 33.68], sol: exampleCore(3650, [-5, -9, -4]),
      bodies: [{ kind: 'planet', p: [-11, 3, 9], mu: 1250, r: 9 }, { kind: 'moon', p: [14, 8, -8], mu: 300 }]
    },
    {
      name: '03 · 巨行星与环', hint: '巨行星引力很凶，天体摆远一点，别让球被吞掉。',
      turret: { p: [0, -36, -40], dir: [0.604, 0.535, 0.59] },
      target: [34.03, 20.44, 8.74], sol: exampleCore(1800, [8, -8, -24]),
      bodies: [{ kind: 'gas', p: [0, 2, 0], mu: 2500 }]
    },
    {
      name: '04 · 恒星', hint: '碰到恒星就被烧掉。借它的引力，但保持距离。',
      turret: { p: [-34, -32, -34], dir: [0.86, 0.28, 0.44] },
      target: [34.99, 19.86, 10.61], sol: exampleCore(1800, [-8, -8, -24]),
      bodies: [{ kind: 'sun', p: [0, 0, 0], mu: 2700 }]
    },
    {
      name: '05 · 事件视界', hint: '掉进黑洞就没了。摆一颗天体，把球从视界边上拉回来。',
      turret: { p: [-38, -32, -22], dir: [0.72, 0.4, 0.56] },
      target: [29.38, 10.07, 27.87], sol: exampleCore(-1900, [-28, -17, -22]),
      bodies: [{ kind: 'blackhole', p: [0, 0, 0], mu: 3900 }]
    },
    {
      name: '06 · 黑与白', hint: '黑洞吸、白洞推。一吸一推，才能拐出这个弯。',
      turret: { p: [-40, -30, -30], dir: [0.635, 0.345, 0.691] },
      target: [28.07, 2.38, 30.93], sol: exampleCore(-2300, [-3, -9, -32]),
      bodies: [{ kind: 'blackhole', p: [8, -3, 3], mu: 3600 }, { kind: 'whitehole', p: [-14, 9, 0], mu: -1750 }]
    },
    {
      name: '07 · 中子星', hint: '中子星又小又狠。多试几个位置，差一点就万劫不复。',
      turret: { p: [-38, -32, -38], dir: [0.461, 0.433, 0.775] },
      target: [-0.7, 33.54, 25.22], sol: exampleCore(3550, [-37, -9, -22]),
      bodies: [{ kind: 'neutron', p: [0, 0, 0], mu: 2900 }]
    },
    {
      name: '08 · 反弹墙', hint: '里面有反弹墙。撞一下换个方向，再靠引力收尾。',
      turret: { p: [-36, -20, -36], dir: [0.7, 0.455, 0.55] },
      target: [28.11, 30.82, 4.54], sol: exampleCore(-2050, [-20, -21, -17]),
      bodies: [{ kind: 'planet', p: [6, -4, 6], mu: 1000, r: 9 }],
      bounces: [{ p: [0, 34, 0], size: [40, 4, 40] }]
    }
  ];

  /* ───────── 状态 ───────── */
  const cam = { yaw: .8, pitch: .15, dist: 136, bias: .22 };
  /* 双击/双击空白回到这个机位。转过视角之后想一眼回到「正对着场地」的状态 */
  const CAM_HOME = { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist };
  let glideYaw = 0, glidePitch = 0;          // 松手之后的惯性（每帧衰减）
  /* 触觉反馈：手机上一声轻震，比在屏幕上多写一行「已放置」更直接 */
  function buzz(ms) { if (IS_TOUCH && navigator.vibrate) { try { navigator.vibrate(ms); } catch (e) { } } }
  const lookAt = new V();
  const pivot = new V();
  const state = {
    mode: 'play', level: 0, phase: 'aim', placed: [],
    st: { p: new V(), v: new V() }, flight: 0, time: 0
  };
  const st = state.st;
  let curL = LEVELS[0];

  const el = {
    lv: document.getElementById('lv'), hint: document.getElementById('hint'),
    fire: document.getElementById('fire'),
    over: document.getElementById('over'), otitle: document.getElementById('otitle'),
    osub: document.getElementById('osub'), obtn: document.getElementById('obtn'),
    panel: document.getElementById('panel'), editBtn: document.getElementById('editBtn'),
    hallBtn: document.getElementById('hallBtn'),
    hall: document.getElementById('hall'), hlist: document.getElementById('hlist'), hclose: document.getElementById('hclose'),
    placeBtn: document.getElementById('placeBtn')
  };

  function clearLevel() {
    for(const group of [bodyGroup,bounceGroup]){
      group.traverse(o=>{
        if(o.geometry && !o.isSprite)o.geometry.dispose();
        // 贴图在缓存里共享，重建场地只回收材质和局部几何体。
        if(o.material)o.material.dispose();
      });
      group.clear();
    }
    bodies = []; bounces = []; pvBody = null; pickMark.visible = false;
  }

  // 场地 = 关卡自带天体 + 玩家自己摆的天体
  // lvBodies 是这一关天体的“工作副本”：改它不会污染 LEVELS 原始数据，按 R / 重来就恢复原样
  let lvBodies = [];
  function buildField() {
    dirtyBoard=true;
    clearLevel();
    state.lvObj = [];
    lvBodies.forEach((c, i) => {
      const b = makeBody(c);
      b.obj.userData.lvIndex = i;          // 关卡自带的也能点开改它自己的设置
      const hit = new T.Mesh(new T.SphereGeometry(Math.max(b.r * 1.8, 9), 12, 8),
        new T.MeshBasicMaterial({ visible: false }));
      hit.userData.isProxy = true;
      b.obj.add(hit);
      bodies.push(b);
      state.lvObj.push(b);
    });
    state.placedObj = [];
    state.placed.forEach((c, i) => {
      const b = makeBody(c);
      b.obj.userData.placedIndex = i;
      // 点选用的“大气层”：看不见，但把可点范围放大，手机上也能一点就中
      const hit = new T.Mesh(new T.SphereGeometry(Math.max(b.r * 1.8, 9), 12, 8),
        new T.MeshBasicMaterial({ visible: false }));
      hit.userData.isProxy = true;
      b.obj.add(hit);
      bodies.push(b);
      state.placedObj.push(b);
    });
    for (const c of (curL.bounces || [])) bounces.push(makeBounce(c));
    updatePreview();
    reportPlacement();
  }

  function applyLevel(L, custom, preserve=false) {
    liveQueued=false; stopAll(); endHold();
    if(!preserve)clearHistory();
    resetFlightUI(preserve && state.mode==='play');
    trail.visible=true;
    state.custom = !!custom; state.hall = false;
    curL = L;
    lvBodies = (L.bodies || []).map(b => ({ kind: b.kind, r: b.r, mu: b.mu, p: b.p.slice() }));
    state.placed = [];
    sel = -1; lvSel = -1; lockFields(false);
    turret.position.set(L.turret.p[0], L.turret.p[1], L.turret.p[2]);
    aimDir.set(L.turret.dir[0], L.turret.dir[1], L.turret.dir[2]).normalize();
    barrel.quaternion.setFromUnitVectors(new V(0, 1, 0), aimDir);
    paintAimGuide();
    /* 换关时把后坐、炮口闪光这些一次性表现清干净，别带着上一关的姿势 */
    recoil = 0; flashT = 0; barrel.position.y = 0; muzzleFlash.visible = false;
    hitT = 0; hitFx.visible = false;

    target.pos.set(L.target[0], L.target[1], L.target[2]);
    targetGroup.position.copy(target.pos);

    const out = turret.position.clone().normalize();
    // 支点放在“炮台 → 靶子”中间偏炮台一侧，好把两头顶在同一画面里
    pivot.copy(turret.position).lerp(target.pos, .45);
    // 机位垂直于“炮台→靶子”这条线，并且站在离场地中心更远的一侧，
    // 这样天体不会挡在镜头和靶子中间
    const line = new V().subVectors(target.pos, turret.position); line.y = 0;
    if (line.lengthSq() < 1e-4) line.set(out.x, 0, out.z);
    line.normalize();
    const side = new V(-line.z, 0, line.x);
    if (side.dot(pivot) < 0) side.negate();
    cam.yaw = Math.atan2(side.x, side.z);
    cam.pitch = Math.max(.12, Math.min(.42, Math.asin(out.y) + .26));
    const span = turret.position.distanceTo(target.pos);
    cam.dist = Math.max(140, Math.min(240, span * 1.25 + 46));

    st.p.copy(turret.position); st.v.set(0, 0, 0);
    ball.visible = false; trailClear();
    state.phase = 'aim'; state.flight = 0;
    el.lv.textContent = L.name || '自建关卡';
    el.hint.textContent = L.hint || '';
    el.over.classList.remove('on');
    buildField();
    seedPlacePoint();
    drag=null;
    P.add.textContent='放置';
    if(panelMode==='play'){panelScroll.scrollTop=0;updateCamera();syncDepth();paintPlaneMark();}
    renderList();
    sel = -1; paintSel();
    if (typeof syncLevelBar === 'function') syncLevelBar();
  }

  /* 瞄准、试摆、调试和发射共用出膛与积分。只在场地发生变化时重算。 */
  const routeLabel = document.getElementById('p-route');
  const routeEnd = glowSprite(0xcceeff, 5, .95);
  scene.add(routeEnd);
  const turns = new T.BufferGeometry();
  turns.setAttribute('position', new T.BufferAttribute(new Float32Array(PREV_MAX*3),3));
  const impacts = new T.Points(turns, new T.PointsMaterial({
    map:TEX.glow, color:0xffc575, size:6, depthWrite:false, transparent:true, blending:T.AdditiveBlending
  }));
  impacts.frustumCulled=false; scene.add(impacts);
  let pvSolves = 0, lastRoute = null;
  function launchState(t) {
    t.p.copy(turret.position).addScaledVector(aimDir, 13);
    t.v.copy(aimDir).multiplyScalar(VLAUNCH);
    t.elapsed = 0;
    return t;
  }
  function flightStep(t) {
    rk4(t, SUB);
    t.elapsed += SUB;
    const ev = judge(t, true);
    if (ev && ev.type !== 'bounce') return ev;
    return t.elapsed > 20 ? { type: 'timeout' } : ev;
  }
  function trace(sample) {
    const t = launchState({ p: new V(), v: new V() });
    let nearest = t.p.distanceToSquared(target.pos), walls = 0;
    if (sample) sample(t.p, 0, null);
    for (let i = 1; ; i++) {
      const ev = flightStep(t);
      nearest = Math.min(nearest, t.p.distanceToSquared(target.pos));
      if (sample) sample(t.p, i, ev);
      if (!ev) continue;
      if (ev.type === 'bounce') { walls++; continue; }
      return { hit: ev.type, body: ev.body, walls, steps: i, time: t.elapsed,
        gap: Math.max(0, Math.sqrt(nearest) - TARGET_R), p: t.p };
    }
  }

  function updatePreview() {
    if (state.phase !== 'aim') {
      P.add.classList.toggle('pending', !!pvBody);
      P.add.textContent = pvBody ? '确认放置' : sel>=0||lvSel>=0 ? '应用改动' : '放置';
      return;
    }
    pvSolves++;
    const a = prevGeo.attributes.position, d = dotGeo.attributes.position;
    let n = 0, dn = 0, tn = 0;
    // 临时天体只存在于本次预演。实弹和切换关卡都不受试摆影响。
    if (pvBody) bodies.push(pvBody);
    try {
      lastRoute = trace((p, i, ev) => {
        if (ev?.type==='bounce') turns.attributes.position.setXYZ(tn++,p.x,p.y,p.z);
        if (ev || i % 4 === 0) a.setXYZ(n++, p.x, p.y, p.z);
        if (ev || i % 16 === 0) d.setXYZ(dn++, p.x, p.y, p.z);
      });
    } finally {
      if (pvBody) bodies.pop();
    }
    a.needsUpdate = d.needsUpdate = true;
    turns.attributes.position.needsUpdate = true; turns.setDrawRange(0,tn);
    prevGeo.setDrawRange(0, n); dotGeo.setDrawRange(0, dn);
    prevLine.setPoints(a.array, n);
    showComparison();
    const r = lastRoute, ok = r.hit === 'target';
    const color = ok ? 0x7fffc0 : pvBody ? 0xffd58b : 0x9feaff;
    prevLine.setColor(color);
    prevDots.material.color.setHex(color);
    routeEnd.position.copy(r.p);
    routeEnd.material.color.setHex(ok ? 0x72ffb8 : 0xffab80);
    routeEnd.visible = true;
    const outcome = ok ? '命中' : r.hit === 'dead' ? '出界' : r.hit === 'timeout' ? '超时' :
      '撞' + vistag(r.body);
    const gap = r.gap < .1 ? '不足 0.1' : r.gap.toFixed(1);
    const note = ok ? r.time.toFixed(2) + ' 秒' : '距靶最近 ' + gap + ' 格';
    routeLabel.dataset.tone = ok ? 'hit' : pvBody ? 'draft' : 'base';
    routeLabel.textContent = (pvBody ? '试摆' : '当前') + ' · ' +
      (r.walls ? '反弹 ' + r.walls + ' 次 · ' : '') + outcome + ' · ' + note;
    el.fire.textContent = pvBody ? '按原布局发射' : touchUI()?'发射':'按空格 · 发射';
    el.fire.classList.toggle('original', !!pvBody);
    P.add.classList.toggle('pending', !!pvBody);
    P.add.textContent = pvBody ? '确认放置' : sel>=0||lvSel>=0 ? '应用改动' : '放置';
  }


  /* ───────── 发射 / 结果 ───────── */
  function fire() {
    if (state.mode !== 'play' || state.phase !== 'aim') return;
    if (liveQueued) { liveQueued = false; liveEdit(); }
    // 保留按原布局发射的规则，关闭面板时撤掉试摆球。
    closePanel();
    routeEnd.visible = false; turns.setDrawRange(0,0);
    routeLabel.dataset.tone='base';
    routeLabel.textContent='飞行中 · 试摆不施力，放置后生效';
    bucket = 0;
    /* 炮口一亮、炮管往后一顿，再慢慢退回原位 */
    recoil = 1; flashT = FLASH_MS;
    muzzleFlash.visible = true;
    muzzleFlash.position.copy(turret.position).addScaledVector(aimDir, 13.2);
    launchState(st);
    ball.position.copy(st.p); ball.visible = true;
    trailClear(); trailPush(st.p);
    state.phase = 'fly'; state.flight = 0;
    startRecording();
    prevGeo.setDrawRange(0, 0); dotGeo.setDrawRange(0, 0); prevLine.clear();
  }
  function finish(ok, why) {
    state.phase = 'done';
    liveQueued=false;drag=null;closePanel();sealRecording();
    ball.visible = false;
    /* 命中通过：靶心放一圈扩散的光环（纯表现，判定已经在上面算完了） */
    if (ok) { hitT = .75; hitFx.visible = true; hitFx.position.copy(target.pos); }
    el.otitle.textContent = ok ? '通过' : '未通过';
    buzz(ok ? 16 : 26);
    if (state.custom) {
      el.osub.textContent = ok ? '你摆的场能过。' : why;
      el.obtn.textContent = ok ? '再试一次' : '继续调整';
    } else {
      el.osub.textContent = ok ? (state.level < LEVELS.length - 1 ? '下一关。' : '八关全过。编辑器在右上角。') : why;
      el.obtn.textContent = ok ? (state.level < LEVELS.length - 1 ? '下一关' : '重玩第一关') : '继续调整';
    }
    el.over.classList.add('on');
  }

  /* ───────── 输入 ───────── */
  /* 单指手势只在离开按下点一定距离后才启动。双指接管后等手指全部离开。 */
  const fingers=new Map();
  let drag=null,pinch=null,pendingDrag=null,dragFrame=0;
  const lens=document.getElementById('touch-pos');
  const touchUI=()=>document.body.classList.contains('touch-ui');
  function stopGesture(){
    drag=null;pendingDrag=null;lens.hidden=true;
    if(dragFrame)cancelAnimationFrame(dragFrame);
    dragFrame=0;
  }
  function stopAll(){
    stopGesture();fingers.clear();pinch=null;
  }
  function fingerSpan(){
    const [a,b]=fingers.values();
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  function zoomTo(dist){
    cam.dist=Math.max(88,Math.min(280,dist));
    updateCamera();
    if(panelMode==='play')syncDepth();
  }
  function moveBody(e){
    const a=drag.grip,p=onPlane(e,a.plane);
    if(!p)return;
    if(a.pick!==undefined){if(panelMode!=='play')openPanel('play');selectBody(a.pick);delete a.pick;}
    const position=p.add(a.offset);
    const next=position.toArray().map(v=>bounded(Math.round(v)));
    if(coord.some((field,i)=>+field.value!==next[i])){putPoint(position);syncDepth();}
    if(!drag.touch)return;
    lens.textContent='X '+next[0]+'   Y '+next[1]+'   Z '+next[2];
    lens.hidden=false;
    const maxX=sidePanel()?P.panel.getBoundingClientRect().left:innerWidth;
    const maxY=bottomPanel()?P.panel.getBoundingClientRect().top:innerHeight;
    const left=Math.max(4,Math.min(maxX-lens.offsetWidth-4,e.clientX-lens.offsetWidth/2));
    const top=e.clientY<76?e.clientY+44:e.clientY-74;
    lens.style.transform='translate('+Math.round(left)+'px,'+Math.round(Math.min(maxY-38,top))+'px)';
  }
  function flushDrag(){
    dragFrame=0;
    if(drag?.grip&&pendingDrag)moveBody(pendingDrag);
    pendingDrag=null;
  }
  canvas.addEventListener('pointerdown',e=>{
    const touch=e.pointerType==='touch';
    if(e.button!==0)return;
    const x=e.clientX,y=e.clientY;
    canvas.setPointerCapture(e.pointerId);
    if(touch){
      if(fingers.size>=2)return;
      fingers.set(e.pointerId,{x,y});
      if(fingers.size>1 || !e.isPrimary){
        stopGesture();
        if(fingers.size===2)pinch={span:fingerSpan(),dist:cam.dist};
        return;
      }
    }else if(fingers.size)return;
    const hit=touch&&state.mode==='play'&&state.phase!=='replay'?touchAt(e):null;
    drag={id:e.pointerId,x,y,sx:x,sy:y,touch,hit,moved:false,grip:grip(e,hit)};
  });
  canvas.addEventListener('pointermove',e=>{
    const x=e.clientX,y=e.clientY;
    if(fingers.has(e.pointerId)){
      fingers.set(e.pointerId,{x,y});
      if(pinch){
        if(fingers.size===2)zoomTo(pinch.dist*pinch.span/fingerSpan());
        return;
      }
    }
    if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved && Math.hypot(x-drag.sx,y-drag.sy)<(drag.touch?9:5))return;
    drag.moved=true;
    if(drag.grip){
      if(drag.touch){
        pendingDrag={clientX:x,clientY:y};
        if(!dragFrame)dragFrame=requestAnimationFrame(flushDrag);
      } else moveBody(e);
    }else{
      const dy=(x-drag.x), dp=(y-drag.y);
      cam.yaw-=dy*.0052;
      cam.pitch=Math.max(-1.15,Math.min(1.15,cam.pitch+dp*.0042));
      /* 记下最后一段的速度：松手之后还会滑一点点，手感才像真手机，而不是「一松就定住」 */
      glideYaw=-dy*.0052; glidePitch=dp*.0042;
    }
    drag.x=x;drag.y=y;
  });
  function releaseFinger(e) {
    if(!fingers.delete(e.pointerId))return;
    if(!fingers.size)pinch=null;
    else if(fingers.size===2)pinch={span:fingerSpan(),dist:cam.dist};
  }
  canvas.addEventListener('pointerup',e=>{
    releaseFinger(e);
    if(!drag||e.pointerId!==drag.id)return;
    const d=drag;
    if(dragFrame)cancelAnimationFrame(dragFrame);
    // A fast flick can finish between two video frames. Use the release position.
    if(d.touch&&d.grip&&d.moved)pendingDrag={clientX:e.clientX,clientY:e.clientY};
    flushDrag();stopGesture();
    if(!d.moved && !d.grip && resetOnDoubleTap(e)) return;
    if(d.moved){
      if(panelMode==='play'){updateCamera();syncDepth();}
      return;
    }
    if(state.mode!=='play'||state.phase==='done'||state.phase==='replay')return;
    if(d.grip&&d.grip.pick===undefined)return;
    const hit=d.touch?d.hit:bodyAt(e);
    if(hit){
      if(panelMode!=='play')openPanel('play');
      if(hit.own)selectBody(hit.idx);else selectLevelBody(hit.idx);
    }else if(sel>=0||lvSel>=0)closePanel();
    else if(panelMode==='play')pickPoint(d.touch?{clientX:d.sx,clientY:d.sy}:e);
  });
  function cancelPointer(e){
    releaseFinger(e);
    if(drag?.id===e.pointerId)stopGesture();
  }
  /* 双击空白 = 回到默认机位。转了半天视角想回正面，不用再手忙脚乱地拖回去。
     触屏走「两次轻点」，鼠标直接听 dblclick。 */
  let lastTap = { t: 0, x: 0, y: 0 };
  function homeCamera() {
    cam.yaw = CAM_HOME.yaw; cam.pitch = CAM_HOME.pitch;
    glideYaw = glidePitch = 0;
    zoomTo(CAM_HOME.dist);
  }
  function resetOnDoubleTap(e) {
    const now = performance.now();
    if (now - lastTap.t < 340 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 40) {
      lastTap.t = 0; homeCamera(); return true;
    }
    lastTap = { t: now, x: e.clientX, y: e.clientY };
    return false;
  }
  canvas.addEventListener('dblclick', e => { e.preventDefault(); homeCamera(); });
  canvas.addEventListener('pointercancel',cancelPointer);
  canvas.addEventListener('lostpointercapture',cancelPointer);
  window.addEventListener('blur',stopAll);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stopAll();});
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoomTo(cam.dist+e.deltaY*.09);},{passive:false});


  el.fire.addEventListener('click', fire);
  window.addEventListener('keydown', e => {
    if(state.phase==='replay'){
      if(e.code==='Escape'){e.preventDefault();endReplay();}
      if(e.code==='Space'&&!e.target.closest?.('select,button:focus-visible')){e.preventDefault();pauseBtn.click();}
      return;
    }
    if (e.target.closest?.('input,select,textarea,[contenteditable]')) return;
    if(e.code==='Space' && e.target.closest?.('button:focus-visible'))return;
    if (e.code === 'Space') { e.preventDefault(); fire(); }
    if (e.code === 'KeyR'&&!e.ctrlKey&&!e.metaKey) resetBoard();
  });
  el.obtn.addEventListener('click', () => {
    if (state.hall) { openHall(); return; }
    /* 没通关时这颗按钮就是「继续调整」：不清场、不退回关卡原样，
       已经摆好的天体全留着，只把球收回来再给一次发射机会 */
    if (state.custom) { resumeAdjust(); return; }
    if (el.otitle.textContent === '通过' && state.level < LEVELS.length - 1) { state.level++; applyLevel(LEVELS[state.level]); }
    else if (el.otitle.textContent === '通过') { state.level = 0; applyLevel(LEVELS[0]); }
    else resumeAdjust();
    if (state.mode === 'edit') setMode('play');
  });

/* ───────── 摆天体面板（闯关 / 造关共用） ───────── */
  const P = {
    panel: document.getElementById('panel'), title: document.getElementById('p-title'), ttl: document.getElementById('p-ttl'),
    kind: document.getElementById('p-kind'), x: document.getElementById('p-x'),
    y: document.getElementById('p-y'), z: document.getElementById('p-z'),
    mu: document.getElementById('p-mu'), muv: document.getElementById('p-muv'), vis: document.getElementById('p-vis'),
    rshow: document.getElementById('p-rshow'),
    read: document.getElementById('p-read'),
    plane: document.getElementById('p-plane'),
    add: document.getElementById('p-add'), clear: document.getElementById('p-clear'),
    reset: document.getElementById('p-reset'),
    list: document.getElementById('p-list'), info: document.getElementById('p-info'),
    editOnly: document.getElementById('p-editonly'),
    tx: document.getElementById('p-tx'), ty: document.getElementById('p-ty'), tz: document.getElementById('p-tz'),
    ux: document.getElementById('p-ux'), uy: document.getElementById('p-uy'), uz: document.getElementById('p-uz'),
    play: document.getElementById('p-play'),
    pub: document.getElementById('p-pub'),
    lname: document.getElementById('p-lname'), lby: document.getElementById('p-lby')
  };
  const coord = [P.x,P.y,P.z];
  const draft = {
    bodies: [{ kind: 'planet', p: [0, 0, 0], mu: 1400 }],
    target: [34, 26, 34],
    turret: { p: [-36, -30, -36], dir: [0.62, 0.42, 0.66] }
  };
  let panelMode = null;                    // null / 'play' / 'edit'
  function num(v, d) { const n = parseFloat(v); return isFinite(n) ? n : d; }

  function maxCores() { return curL.maxCores === undefined ? 3 : curL.maxCores; }

  // 初始坐标取炮台与目标的中点。
  function seedPlacePoint() {
    const p = turret.position.clone().lerp(target.pos, .5);
    P.x.value = Math.round(p.x); P.y.value = Math.round(p.y); P.z.value = Math.round(p.z);
  }

  function rowInner(i, b) {
    const sign = b.mu >= 0 ? '吸引' : '排斥';
    return (i + 1) + '. ' + (sign + ' ' + Math.abs(b.mu)) +
      '<br><i>(' + b.p.map(n => Math.round(n)).join(', ') + ') · 半径 ' + (b.r || 4.6).toFixed(1) + '</i>';
  }

  function renderList() {
    P.list.innerHTML = '';
    const arr = panelMode === 'edit' ? draft.bodies : state.placed;
    arr.forEach((b, i) => {
      const row = document.createElement('div');
      row.className = 'erow';
      const sign = b.mu >= 0 ? '吸引' : '排斥';
      row.innerHTML = '<span>' + rowInner(i, b) + '</span>';
      const del = document.createElement('button');
      del.textContent = '删';
      del.onclick = (ev) => {
        ev.stopPropagation(); remember();
        sel = -1; lvSel = -1; P.add.textContent='放置'; paintSel();paintPlaneMark();
        if (panelMode === 'edit') { draft.bodies.splice(i, 1); renderList(); refreshDraft(); }
        else { state.placed.splice(i, 1); buildField(); renderList(); }
      };
      row.appendChild(del);
      // 点整行 = 选中它（和直接点场上那颗一样），改完点「应用改动」
      row.onclick = () => {
        if (panelMode === 'edit') {
          P.kind.value = b.mu >= 0 ? 'attract' : 'repel';
          P.mu.value = Math.abs(b.mu); P.muv.textContent = Math.abs(b.mu);
          remember(); draft.bodies.splice(i, 1); renderList(); refreshDraft();
          coord.forEach((c,i)=>{c.value=b.p[i];});
          paintVisTag();paintPlaneMark();
          P.info.textContent = '取出来了，改完坐标点「放置」。';
          return;
        }
        selectBody(i);
        P.info.textContent = '已选中第 ' + (i + 1) + ' 颗：改强度或坐标，点「应用改动」。';
      };
      P.list.appendChild(row);
    });
    if (panelMode === 'edit') {
      P.ttl.textContent = '造关 · 放天体';
      P.info.textContent = '天体 ' + draft.bodies.length + ' 个 · 靶子在（' + draft.target.map(n => Math.round(n)).join(', ') + '）';
      paintRead(null);
    } else {
      P.ttl.textContent = sel >= 0
        ? '改第 ' + (sel + 1) + ' 颗天体'
        : (touchUI()?'剩余 ':'摆天体 · 还剩 ') + Math.max(0, maxCores() - state.placed.length) + ' 颗';
      P.info.textContent = sel >= 0
        ? '改强度 / 坐标后点「应用改动」——半径会跟着强度自己变。要拆掉就在下面列表里点「删」。'
        : '初速固定 ' + VLAUNCH + '，改不了。想让球更有劲，就把排斥天体摆在炮口后面。';
      paintRead(sel >= 0 ? state.placed[sel] : null, sel);
    }
  }

  function refreshDraft() {
    applyLevel({
      name: '造关 · 试玩', hint: '这是你摆的场，初速固定 ' + VLAUNCH + '。拖动看，空格发射。',
      turret: { p: draft.turret.p.slice(), dir: draft.turret.dir.slice() },
      target: draft.target.slice(),
      bodies: draft.bodies.map(b => ({ kind: b.kind, p: b.p.slice(), mu: b.mu, r:b.r })),
      bounces: []
    }, true, state.mode==='edit');
  }

  function readRadius() {
    return radiusFor(Math.abs(num(P.mu.value, 1400)), P.kind && P.kind.value === 'repel');
  }

  // 面板顶部那行：把选中的这颗天体的一切摊开写清楚
  /* 强度滑块旁边实时写着「这个引力会长成什么」——拉到 3400 以上就会变成黑洞 */
  function paintVisTag() {
    if (!P.vis) return;
    const repel = P.kind && P.kind.value === 'repel';
    const muAbs = Math.abs(num(P.mu.value, 1400));
    const mu = (repel ? -1 : 1) * muAbs;
    const current = activeBody();
    /* 选中的是中子星 / 白洞时，它不在「卫星→黑洞」这条线上，按它自己的形态报 */
    const kindHint = current && (current.kind === 'neutron' || current.kind === 'whitehole')
      ? current.kind : (repel ? 'whitehole' : 'moon');
    const vis = visOf({ kind: kindHint, mu });
    P.vis.textContent = VISTAG[vis] || '天体';
    if (P.rshow) P.rshow.textContent = (current && current.mu===mu ? current.r : radiusFor(muAbs,repel,vis)).toFixed(1);
    paintVisChips(vis);
  }

  /* ───────── 引力 → 模型：把现有的模型按引力从小到大排成一行 ─────────
     现实里是质量定了形态：小的是卫星、岩块，中等撑起大气成类地行星，
     再大压成气态巨行星，再大点燃成恒星，塌过临界就是黑洞。
     这一行就是同一套分档的可视版：点哪一档，滑杆直接跳过去，
     场上选中的那颗天体当场换成长相 —— 同一个天体，引力不同就是不同东西。 */
  const TIERS = [
    { vis: 'moon',      name: '卫星',   full: '卫星',       mu: 300,  face: 'radial-gradient(circle at 34% 30%,#dfe7ef,#8b96a2 52%,#343c45 100%)' },
    { vis: 'rock',      name: '岩石',   full: '岩石行星',   mu: 750,  face: 'radial-gradient(circle at 34% 30%,#eec3a6,#a4634a 54%,#32201a 100%)' },
    { vis: 'planet',    name: '类地',   full: '类地行星',   mu: 1500, face: 'radial-gradient(circle at 34% 30%,#a9dcff,#2f7fb5 52%,#10303f 100%)' },
    { vis: 'gas',       name: '巨行星', full: '气态巨行星', mu: 2300, face: 'linear-gradient(180deg,#f0e3c6 0%,#c9a877 26%,#9d7f57 48%,#e3cfa4 68%,#8a6a48 100%)' },
    { vis: 'sun',       name: '恒星',   full: '恒星',       mu: 2900, face: 'radial-gradient(circle at 34% 30%,#fff2c8,#ffb066 50%,#c8601a 100%)' },
    { vis: 'blackhole', name: '黑洞',   full: '黑洞',       mu: 3800, face: 'radial-gradient(circle,#000 46%,#ffb066 62%,#2a1408 100%)' }
  ];
  let visRow = null;
  function buildVisRow() {
    const host = document.getElementById('p-visrow');
    if (!host) return;
    host.innerHTML = '<div class="cap">引力越大 → 形态越极端（点一档直接跳过去）</div><div class="chips"></div>';
    const wrap = host.querySelector('.chips');
    for (const t of TIERS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip';
      btn.dataset.vis = t.vis;
      btn.title = t.full + ' · 强度 ' + t.mu;
      btn.innerHTML = '<span class="orb" style="background:' + t.face + '"></span>' +
        '<span class="nm">' + t.name + '</span><span class="mt">' + t.mu + '</span>';
      btn.onclick = () => {
        P.mu.value = t.mu; if (P.muv) P.muv.textContent = t.mu;
        // 排斥走的是白洞那一套，不在这条线上；点档位时顺手切回吸引
        if (P.kind && P.kind.value === 'repel') P.kind.value = 'attract';
        paintVisTag(); refreshPreview(); paintPlaneMark(); queueLive();
      };
      wrap.appendChild(btn);
    }
    visRow = wrap;
  }
  function paintVisChips(vis) {
    if (!visRow) return;
    if (!vis) {
      const repel = P.kind && P.kind.value === 'repel';
      const muAbs = Math.abs(num(P.mu.value, 1400));
      vis = visOf({ kind: repel ? 'whitehole' : 'moon', mu: (repel ? -1 : 1) * muAbs });
    }
    for (const c of visRow.children) c.classList.toggle('on', c.dataset.vis === vis);
  }
  buildVisRow();
  function paintRead(b, idx, head) {
    paintVisTag();
    if (!b) { P.read.innerHTML = ''; return; }
    const sign = b.mu >= 0 ? '吸引' : '排斥';
    const name = head || ('第 ' + (idx + 1) + ' 颗');
    P.read.innerHTML = '<b>' + name + '</b> · ' + sign + ' ' + Math.abs(Math.round(b.mu)) +
      ' · <b>' + vistag({ kind: b.kind || 'planet', mu: b.mu }) + '</b>' +
      ' · 半径 ' + (b.r || 4.6).toFixed(1) +
      '<br><b>(' + b.p.map(n => Math.round(n)).join(', ') + ')</b>';
  }

  function addCore() {
    const repel = P.kind.value === 'repel';
    const muAbs = Math.abs(num(P.mu.value, 1400));
    const current = activeBody();
    const r = current && current.mu === (repel?-muAbs:muAbs) ? current.r : readRadius();
    const p = fieldsPoint().toArray();
    coord.forEach((c,i)=>{c.value=p[i];});
    const cfg = repel
      ? { kind: 'whitehole', r: r, mu: -muAbs, p: p }
      : { kind: 'moon', r: r, mu: muAbs, p: p };
    if (panelMode === 'edit') {
      remember();draft.bodies.push(cfg); renderList(); refreshDraft(); return;
    }
    // 改“关卡自带”的那颗：换强度/大小/坐标（外观按新引力那一档重画）
    if (lvSel >= 0 && lvBodies[lvSel]) {
      const k = lvSel, old = lvBodies[k];
      const kind = repel ? 'whitehole' : old.kind==='whitehole' ? 'moon' : old.kind;
      const muSigned = cfg.mu;
      const rv = radiusFor(muAbs, repel, visOf({ kind, mu: muSigned }));
      const next={kind, r: rv, mu: muSigned, p};
      if(JSON.stringify(next)!==JSON.stringify(old))remember();
      lvBodies[k] = next;
      buildField();
      paintPick(null);
      selectLevelBody(k);
      P.info.textContent = '已改关卡自带：' + vistag(lvBodies[k]) + ' → ' + (repel ? '排斥' : '吸引') + ' ' + muAbs + ' · 半径 ' + rv.toFixed(1) + '（按 R 恢复原样）';
      return;
    }
    if (sel >= 0 && state.placed[sel]) {
      const k = sel;
      if(JSON.stringify(cfg)!==JSON.stringify(state.placed[k]))remember();
      state.placed[k] = cfg;
      buildField();
      paintPick(null);
      selectBody(k);                       // 改完仍然选着它，面板上直接看新的大小和坐标
      renderList();                        // 列表里那行也跟着刷新
      P.info.textContent = '已改：第 ' + (k + 1) + ' 颗 → ' + (repel ? '排斥' : '吸引') + ' ' + muAbs + ' · 半径 ' + r.toFixed(1);
      return;
    }
    if (state.placed.length >= maxCores()) { P.info.textContent = '这一关最多摆 ' + maxCores() + ' 颗天体。'; return; }
    remember(); state.placed.push(cfg); buildField(); renderList(); paintPick(null);
    selectBody(state.placed.length - 1);   // 刚放下的这颗立刻选中，坐标/大小/位置马上看得见
    buzz(10);
  }

  P.mu.addEventListener('input', () => { P.muv.textContent = P.mu.value; paintVisTag(); refreshPreview(); paintPlaneMark(); queueLive(); });
  P.kind.addEventListener('change', () => { paintVisTag(); if (sel >= 0 || lvSel >= 0) addCore(); else refreshPreview(); });
  P.plane.addEventListener('change', () => {
    // 选到地面时镜头自己抬高一点，不然地面几乎和视线平行，点哪都跑到框边上
    if (P.plane.value === 'xz') cam.pitch = Math.max(cam.pitch, .62);
    updateCamera(); syncDepth();
    paintPlaneMark();
  });
  // 面板标题不再做「收起 / 展开」：要么开着，要么点星球以外的地方直接关掉
  [P.x, P.y, P.z].forEach(i => i.addEventListener('input', () => { refreshPreview(); paintPlaneMark(); queueLive(); }));
  coord.forEach(c=>c.addEventListener('change',()=>{c.value=bounded(num(c.value,0));syncDepth();paintPlaneMark();}));
  P.add.addEventListener('click', addCore);
  document.getElementById('p-again').onclick=()=>{
    if (panelMode!=='play')return;
    if(pvBody)remember();
    deselect();paintPick(null);paintPlaneMark();syncDepth();reportPlacement();
  };
  function resetBoard() {
    if (state.mode==='edit') { refreshDraft();return; }
    if(state.phase==='replay')return;
    if(state.placed.length || pvBody || lvBodies.some((b,i)=>{
      const src=curL.bodies[i];
      return !src || b.kind!==src.kind || b.r!==src.r || b.mu!==src.mu || b.p.some((x,k)=>x!==src.p[k]);
    }))remember();
    const hall=state.hall;
    applyLevel(curL,state.custom,true);state.hall=hall;
  }
  if(P.reset)P.reset.onclick=resetBoard;
  P.clear.addEventListener('click', () => {
    if(panelMode==='edit'?draft.bodies.length:(state.placed.length||pvBody))remember();
    if (panelMode === 'edit') { draft.bodies = []; renderList(); refreshDraft(); }
    else { state.placed = []; deselect(); buildField(); renderList(); paintPlaneMark(); }
  });
  const syncTarget = () => { remember(); draft.target = [num(P.tx.value, 0), num(P.ty.value, 0), num(P.tz.value, 0)]; renderList(); refreshDraft(); };
  [P.tx, P.ty, P.tz].forEach(i => i.addEventListener('change', syncTarget));
  const setDir = () => {
    const d = new V(num(P.ux.value, 0), num(P.uy.value, 0), num(P.uz.value, 1));
    if (d.lengthSq() < 1e-6) return;
    remember();draft.turret.dir = d.normalize().toArray(); refreshDraft();
  };
  [P.ux, P.uy, P.uz].forEach(i => i.addEventListener('change', setDir));
  P.play.addEventListener('click', () => {
    setMode('play'); refreshDraft();
  });

  function openPanel(m) {
    if(wantsTouch)enableTouchUI();
    panelMode = m;
    if (m === 'play') { sel = lvSel = -1; paintSel(); }
    P.panel.style.display = 'block';
    P.reset.hidden=m==='edit';showHistory();
    P.panel.classList.toggle('playing',m==='play');
    document.body.classList.add('placing');
    panelScroll.scrollTop=0;
    frameLayout();updateCamera();
    depthRow.hidden=m!=='play';
    placementHint.hidden=true;
    if (m==='play') { syncDepth(); P.panel.scrollTop=0; reportPlacement(); }
    P.panel.classList.remove('mini');
    P.editOnly.style.display = m === 'edit' ? 'block' : 'none';
    el.placeBtn.textContent = m === 'play' ? '收起面板' : '摆天体';
    if (m === 'edit') {
      P.tx.value = draft.target[0]; P.ty.value = draft.target[1]; P.tz.value = draft.target[2];
      P.ux.value = draft.turret.dir[0].toFixed(2); P.uy.value = draft.turret.dir[1].toFixed(2); P.uz.value = draft.turret.dir[2].toFixed(2);
    }
    renderList();
    paintPlaneMark();
  }
  function closePanel() {
    panelMode = null;stopGesture();endHold();document.body.classList.remove('placing');
    P.panel.style.display = 'none';
    frameLayout();
    P.panel.classList.remove('mini');
    el.placeBtn.textContent = '摆天体';
    sel = -1; lvSel = -1;
    lockFields(false);
    if (P.add) P.add.textContent = '放置';
    paintRead(null);
    paintPick(null);          // 连点空处留下的半透明天体、坐标、轨迹预演一起清掉
    paintSel();
    paintPlaneMark();
  }

  function setMode(m) {
    clearHistory();resetFlightUI(false);
    state.mode = m;
    el.editBtn.textContent = m === 'edit' ? '返回试玩' : '造关';
    if (m === 'edit') {
      closePanel(); openPanel('edit'); refreshDraft();
    } else {
      closePanel();
      applyLevel(LEVELS[state.level]);
    }
  }
  el.editBtn.addEventListener('click', () => setMode(state.mode === 'edit' ? 'play' : 'edit'));
  el.placeBtn.addEventListener('click', () => {
    if (state.mode === 'edit' || state.phase==='done'||state.phase==='replay') return;
    if (panelMode === 'play') closePanel(); else openPanel('play');
  });

  /* ───────── 公共大厅：造好的关直接存到网上，谁打开都能玩 ───────── */
  const HKEY = 'gw3d.author', NKEY = 'gw3d.lname';
  try {
    P.lby.value = localStorage.getItem(HKEY) || '';
    P.lname.value = localStorage.getItem(NKEY) || '';
  } catch (e) {}

  function pack3D(nm, by) {
    return {
      v: 1, n: nm, by: by, h: by + ' 造的关：炮口、靶子、天体都是他摆的。',
      tp: draft.turret.p.map(v => Math.round(v)),
      td: draft.turret.dir.map(v => +(+v).toFixed(3)),
      tg: draft.target.map(v => Math.round(v)),
      b: draft.bodies.map(b => ({ k: b.kind, m: Math.round(b.mu), p: b.p.map(v => Math.round(v)), r:b.r }))
    };
  }
  function unpack3D(o) {
    return {
      name: String(o.n || '没起名的关').slice(0, 30), hint: String(o.h || '').slice(0, 120),
      turret: { p: (o.tp || [-36, -30, -36]).slice(), dir: (o.td || [0.6, 0.4, 0.7]).slice() },
      target: (o.tg || [30, 20, 30]).slice(),
      bodies: (o.b || []).map(x => ({ kind: x.k || 'planet', mu: +x.m || 1200, r:Number.isFinite(x.r)&&x.r>=1.2&&x.r<=16 ? x.r : undefined, p: (x.p || [0, 0, 0]).map(Number) })),
      bounces: []
    };
  }
  function when3(ts) {
    const d = Math.max(0, Date.now() - (ts || 0));
    if (d < 6e4) return '刚刚';
    if (d < 36e5) return Math.floor(d / 6e4) + ' 分钟前';
    if (d < 864e5) return Math.floor(d / 36e5) + ' 小时前';
    return Math.floor(d / 864e5) + ' 天前';
  }
  function closeHall() { el.hall.classList.remove('on'); }
  function openHall() {
    el.hall.classList.add('on');
    el.hlist.innerHTML = '';
    const say = t => { const d = document.createElement('div'); d.id = 'hempty'; d.textContent = t; el.hlist.appendChild(d); };
    if (!window.GWShare) { say('大厅没加载出来，刷新一下页面。'); return; }
    say('正在从网上取名单…');
    GWShare.list('gw3d', (err, rows) => {
      el.hlist.innerHTML = '';
      if (!rows || !rows.length) {
        say((err ? '没连上（可能没网）。' : '') + '大厅还空着。点「造关」，在面板最下面填个关名，按「发布到大厅」就能放上来。');
        return;
      }
      rows.slice(0, 40).forEach(item => {
        let lv = null;
        try { lv = unpack3D(JSON.parse(item.code)); } catch (e) { return; }
        const row = document.createElement('div'); row.className = 'hrow';
        const meta = document.createElement('div'); meta.className = 'hmeta';
        meta.textContent = item.title || lv.name || '没起名的关';
        const sub = document.createElement('i');
        sub.textContent = (item.by || '匿名') + ' · ' + (lv.bodies || []).length + ' 颗天体 · ' + when3(item.ts);
        meta.appendChild(sub);
        const b = document.createElement('button'); b.textContent = '玩';
        b.onclick = () => {
          closeHall();
          if (state.mode === 'edit') setMode('play');
          applyLevel(lv, true);
          state.hall = true;
          state.level = LEVELS.length - 1;
          el.over.classList.remove('on');
        };
        row.appendChild(meta); row.appendChild(b);
        el.hlist.appendChild(row);
      });
    });
  }
  el.hallBtn.addEventListener('click', openHall);
  el.hclose.addEventListener('click', closeHall);
  el.hall.addEventListener('click', e => { if (e.target === el.hall) closeHall(); });

  P.pub.addEventListener('click', () => {
    const by = (P.lby.value || '').trim() || '匿名';
    const nm = (P.lname.value || '').trim() || '没起名的关';
    try { localStorage.setItem(HKEY, P.lby.value || ''); localStorage.setItem(NKEY, P.lname.value || ''); } catch (e) {}
    if (!window.GWShare) { P.info.textContent = '公共大厅没加载出来，刷新一下页面再试。'; return; }
    P.info.textContent = '正在上传…';
    const pr = GWShare.publish('gw3d', { title: nm, by: by }, JSON.stringify(pack3D(nm, by)));
    GWShare.verify('gw3d', pr, ok => {
      P.info.textContent = ok
        ? '已发到公共大厅 —— 别人点右上角「大厅」就能玩到这一关。'
        : '网有点慢，可能没传全；过一会儿再按一次「发布到大厅」。';
    });
  });

  /* ───────── 点屏幕：点天体＝改它，点空白＝定新位置 ───────── */
  const pickRay = new T.Raycaster();
  const pickHit = new V();
  let sel = -1;                        // 当前选中的是第几颗自己摆的天体
  let lvSel = -1;                      // 当前选中的是第几颗“关卡自带”的天体（只读）

  // 选中环（只在选中时出现，不是幽灵球）
  const selRing = new T.Mesh(new T.TorusGeometry(1, .12, 10, 64),
    new T.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: .95, depthWrite: false, blending: T.AdditiveBlending }));
  selRing.visible = false; scene.add(selRing);

  // 选中天的坐标标注：浮在它上方的坐标数字 + 三条虚线连到 X/Y/Z 轴 + 三个落点
  const selGuide = new T.Group(); scene.add(selGuide);
  const coordLab = textSprite('(0, 0, 0)', '#eaf7ff', 26, true);
  coordLab.material.depthTest = false; coordLab.renderOrder = 20;
  selGuide.add(coordLab);
  const dashLines = AXC.map(c => {
    const l = new T.Line(new T.BufferGeometry(),
      new T.LineDashedMaterial({ color: c, dashSize: 1.9, gapSize: 1.5, transparent: true, opacity: .85, depthWrite: false }));
    selGuide.add(l); return l;
  });
  const dashDots = AXC.map(c => {
    const m = new T.Mesh(new T.SphereGeometry(.75, 8, 6),
      new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .95, depthWrite: false }));
    selGuide.add(m); return m;
  });
  /* 读数牌贴在「框」的三条不同棱上，而不是挤在中心：X 贴底面前棱、
     Y 贴右侧竖棱、Z 贴右侧底棱。这样读数和框上的刻度是一条竖线对齐的，
     一眼就能在这个尺子上找到自己的球在哪。 */
  const axValLab = AXC.map(c => {
    const s = textSprite('0', '#' + c.toString(16).padStart(6, '0'), 14, true);
    s.material.opacity = 1; s.material.depthTest = false; s.renderOrder = 13;
    selGuide.add(s); return s;
  });
  function paintSelGuide(b) {
    if (!b) { selGuide.visible = false; axisGroup.visible = false; return; }
    selGuide.visible = true; axisGroup.visible = true;
    const p = b.p, r = (b.r || activeBody()?.r || 4.6);
    coordLab.position.set(p[0], p[1] + r + 7.5, p[2]);
    coordLab.userData.set('(' + p.map(n => Math.round(n)).join(', ') + ')');
    const ax = [[p[0], 0, 0], [0, p[1], 0], [0, 0, p[2]]];
    for (let i = 0; i < 3; i++) {
      dashLines[i].geometry.dispose();
      dashLines[i].geometry = new T.BufferGeometry().setFromPoints([new V(p[0], p[1], p[2]), new V(ax[i][0], ax[i][1], ax[i][2])]);
      dashLines[i].computeLineDistances();
      dashDots[i].position.set(ax[i][0], ax[i][1], ax[i][2]);
      const v = Math.round(p[i]) || 0;
      axValLab[i].userData.set('XYZ'[i] + (v >= 0 ? ' +' : ' ') + v);
      const H2 = HALF;
      if (i === 0) axValLab[i].position.set(p[0], -H2 + 3.4, H2 - 3.2);
      else if (i === 1) axValLab[i].position.set(H2 - 3.2, p[1], H2 - 3.2);
      else axValLab[i].position.set(H2 - 3.2, -H2 + 3.4, p[2]);
    }
  }

  function paintSel() {
    // 自己摆的（sel）或关卡自带的（lvSel）都能选中看它自己的设置
    const b = sel >= 0 ? state.placed[sel] : (lvSel >= 0 ? lvBodies[lvSel] : null);
    document.getElementById('p-again').textContent=b?'另摆一颗':'取消试摆';
    paintSelGuide(b);
    if (!b) { selRing.visible = false; return; }
    selRing.visible = true;
    selRing.position.set(b.p[0], b.p[1], b.p[2]);
    const r = (b.r || activeBody()?.r || 4.6) * 1.45;
    selRing.scale.setScalar(r);
  }

  // 点空白时的放置预览：半透明天体（吸引=蓝球 / 排斥=白亮球）+ 位置环 + 坐标 + 实时轨迹预演
  const pickMark = new T.Group(); scene.add(pickMark); pickMark.visible = false;
  const pickLab = textSprite('(0, 0, 0)', '#bfeaff', 20, true);
  pickLab.material.depthTest = false; pickLab.renderOrder = 14;
  pickMark.add(pickLab);
  const pickRing = new T.Mesh(new T.TorusGeometry(1.5, .075, 8, 48),
    new T.MeshBasicMaterial({ color: 0x9fe4ff, transparent: true, opacity: .6, depthWrite: false }));
  pickMark.add(pickRing);
  const pvBall = new T.Mesh(new T.SphereGeometry(1, 32, 24),
    new T.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: .26, depthWrite: false }));
  const pvWire = new T.Mesh(new T.SphereGeometry(1.004, 20, 14),
    new T.MeshBasicMaterial({ color: 0x9fe4ff, wireframe: true, transparent: true, opacity: .38, depthWrite: false }));
  const pvGlow = glowSprite(0xbfe9ff, 1, .5);
  pickMark.add(pvBall, pvWire, pvGlow);

  // 预览用的“临时天体”：只参与轨迹预演，不参与实体发射
  let pvBody = null;
  function setPreviewCfg(cfg) {
    if (!cfg) {
      if (pvBody) { pvBody = null; updatePreview(); }
    } else {
      if (!pvBody) pvBody = {pos:new V(),isPreview:true};
      pvBody.kind=cfg.kind; pvBody.r=cfg.r; pvBody.mu=cfg.mu;
      pvBody.pos.fromArray(cfg.p);
      updatePreview();
    }
    reportPlacement();
  }

  function paintPick(p) {
    if (!p) { pickMark.visible = false; setPreviewCfg(null); return; }
    const repel = P.kind.value === 'repel';
    const r = readRadius();
    const mu = (repel ? -1 : 1) * Math.abs(num(P.mu.value, 1200));
    if (!restoring && (!pvBody || pvBody.mu!==mu || !pvBody.pos.equals(p))) remember('ghost');
    pickMark.visible = true;
    pickMark.position.set(p.x, p.y, p.z);
    pickRing.position.set(0, 0, 0);
    pickRing.lookAt(camera.position);
    pickRing.scale.setScalar(r / 3.4);
    pvBall.scale.setScalar(r); pvWire.scale.setScalar(r);
    pvGlow.scale.set(r * (repel ? 7 : 4.5), r * (repel ? 7 : 4.5), 1);
    pvBall.material.color.set(repel ? 0xffffff : 0xbfe9ff);
    pvBall.material.opacity = repel ? .38 : .26;
    pvWire.material.color.set(repel ? 0xffffff : 0x9fe4ff);
    pvGlow.material.color.set(repel ? 0xffffff : 0xbfe9ff);
    pickLab.position.set(0, r + 6, 0);
    pickLab.userData.set('(' + [p.x, p.y, p.z].map(n => Math.round(n)).join(', ') + ')');
    setPreviewCfg({ kind: repel ? 'whitehole' : 'moon', r, mu, p: [p.x, p.y, p.z] });
  }

  // 改类型 / 强度 / 坐标时，预览跟着变（轨迹也重算）
  function refreshPreview() {
    if(panelMode!=='play'||state.phase==='done'||sel>=0||lvSel>=0)return;
    paintPick(fieldsPoint());
    syncDepth();
  }

  // 选中一颗天体时，拖「强度」或改坐标：场上那颗当场就变，不用先点「应用改动」
  let liveQueued = false;
  function liveEdit() {
    const isLv = lvSel >= 0 && lvBodies[lvSel];
    if (!isLv && (sel < 0 || !state.placed[sel])) return;
    const cfg = isLv ? lvBodies[lvSel] : state.placed[sel];
    const b = isLv ? (state.lvObj || [])[lvSel] : (state.placedObj || [])[sel];
    const repel = P.kind.value === 'repel';
    const muAbs = Math.abs(num(P.mu.value, 1200));
    const mu = (repel ? -1 : 1) * muAbs;
    /* 这颗引力该长成什么样：卫星 / 岩石行星 / 类地行星 / 气态巨行星 / 恒星 / 黑洞。
       外观永远取「改完强度之后」这一档，所以拖滑杆时模型就是跟着变的。
       中子星、白洞不在这条线上，它们按自己的形态走。 */
    const wantVis = visOf({ kind: repel ? 'whitehole' : cfg.kind, mu });
    const r = radiusFor(muAbs, repel, wantVis);
    const p = fieldsPoint().toArray();
    if (cfg.mu!==mu || cfg.r!==r || cfg.p.some((v,i)=>v!==p[i])) {
      remember('live');dirtyBoard=true;
    }
    cfg.mu = mu; cfg.r = r; cfg.p = p;
    if (P.rshow) P.rshow.textContent = r.toFixed(1);
    /* 分档变了就得整套换模型，光把球缩放是不够的：黑洞要长吸积盘、
       恒星要自己发光、卫星不该有大气层 —— 这些是不同几何体，只能重建。 */
    const restyle = !!b && b.vis !== wantVis;
    if (b && !restyle) {
      b.r = r; b.mu = mu; b.vis = wantVis;
      b.obj.position.set(p[0], p[1], p[2]);
      const base = b.r0 || 4.6;
      b.obj.scale.setScalar(Math.max(.2, r / base));
    }
    if (restyle) {
      const keepLv = lvSel, keepSel = sel;
      buildField();
      if (keepLv >= 0) selectLevelBody(keepLv);
      else selectBody(keepSel);
    }
    paintSel();updatePreview();reportPlacement();
    paintVisTag();
    if (isLv) {
      paintRead(cfg, lvSel, '关卡自带 · ' + vistag(cfg));
    } else {
      paintRead(cfg, sel);
    }
    const row = isLv ? null : P.list.children[sel];   // 列表那一行也跟着实时改，不用等「应用改动」
    if (row) {
      const sp = row.querySelector('span');
      if (sp) sp.innerHTML = rowInner(sel, cfg);
    }
    P.info.textContent='外观已跟着引力实时变 · 「应用改动」只是把这一步定格。';
  }
  function queueLive() {
    if (liveQueued) return;
    if (sel < 0 && lvSel < 0) return;
    liveQueued = true;
    requestAnimationFrame(() => { if(!liveQueued)return; liveQueued = false; liveEdit();syncDepth(); });
  }

  function bodyAt(e) {
    const nx = (e.clientX / innerWidth) * 2 - 1;
    const ny = -(e.clientY / innerHeight) * 2 + 1;
    pickRay.setFromCamera({ x: nx, y: ny }, camera);
    bodyGroup.updateMatrixWorld(true);
    const hits = pickRay.intersectObjects(bodyGroup.children, true);
    let proxy = null;
    for (const h of hits) {
      // 光晕 / 喷流那些 Sprite 不算可点（它们比星球大好几倍，会把整片天都抢走）
      if (h.object && h.object.isSprite) continue;
      let o = h.object;
      while (o && o.userData.placedIndex === undefined && o.userData.lvIndex === undefined) o = o.parent;
      if (!o) continue;
      const res = o.userData.placedIndex !== undefined
        ? { own: true, idx: o.userData.placedIndex }
        : { own: false, idx: o.userData.lvIndex };
      // 真几何命中优先；放大用的隐形球只当兜底，免得大星球把旁边自己摆的小球抢走
      const isProxy = !!(h.object && h.object.userData && h.object.userData.isProxy);
      if (!isProxy) return res;
      if (!proxy) proxy = res;
    }
    return proxy;
  }

  // 正对镜头时，沿穿过球心的视线调远近，切换固定平面时仅改法向坐标。
  const LIMIT = HALF - 5;
  const bounded = v => Math.min(LIMIT,Math.max(-LIMIT,v));
  const fieldsPoint = () => new V(...coord.map(c => bounded(num(c.value,0))));
  const normalAxis = () => ({xz:1,xy:2,yz:0})[P.plane.value];
  const depth = document.getElementById('p-depth');
  const depthTag = document.getElementById('depth-name');
  const depthVal = document.getElementById('depth-value');
  const placementHint = document.getElementById('p-warn');
  const depthRow = document.getElementById('depth-row');
  const activeBody = () => sel >= 0 ? state.placedObj?.[sel] : lvSel >= 0 ? state.lvObj?.[lvSel] : pvBody;
  let depthRay = null;
  function syncDepth() {
    const k = normalAxis(), pos = fieldsPoint();
    let lo = -LIMIT, hi = LIMIT, val;
    if (k !== undefined) {
      depthRay = null; val = pos.getComponent(k);
      depthTag.textContent = 'XYZ'[k] + ' 轴';
    } else {
      const dir = pos.clone().sub(camera.position).normalize();
      val = pos.dot(dir);
      const base = pos.clone().addScaledVector(dir,-val);
      lo = -Infinity; hi = Infinity;
      for(let i=0;i<3;i++) {
        const d = dir.getComponent(i), b = base.getComponent(i);
        if(Math.abs(d)<1e-8) continue;
        const u = (-LIMIT-b)/d, v = (LIMIT-b)/d;
        lo = Math.max(lo, Math.min(u,v)); hi = Math.min(hi, Math.max(u,v));
      }
      depthRay = {base,dir};
      depthTag.textContent = '近 ↔ 远';
    }
    depth.min = Math.min(Math.ceil(lo),Math.round(val));
    depth.max = Math.max(Math.floor(hi),Math.round(val));
    depth.value = Math.round(val);
    depthVal.textContent = depth.value;
    depth.setAttribute('aria-label', k === undefined ? '沿视线调远近' : 'XYZ'[k]+' 轴坐标');
  }
  function reportPlacement() {
    quickFire.disabled=!!pvBody||state.phase!=='aim';
    const obj = activeBody();
    let msg = '';
    if (obj) {
      const {pos,r} = obj;
      const muzzle = turret.position.clone().addScaledVector(aimDir,13);
      if (pvBody && state.placed.length >= maxCores()) msg = '数量已满，先移除一颗再放置';
      else if (pos.distanceTo(muzzle) < r+BR) msg = '挡住出膛位置，请移开一些';
      else if (pos.distanceTo(target.pos) < r+TARGET_R) msg = '天体与靶区重叠';
      else if (bodies.some(b=>b!==obj && b.pos.distanceTo(pos)<b.r+r)) msg = '两颗天体重叠，可调远近';
      else if (bounces.some(w=>pos.clone().clamp(w.min,w.max).distanceTo(pos)<r)) msg = '天体与反弹墙重叠';
    }
    document.getElementById('p-again').hidden = !obj || panelMode!=='play';
    placementHint.textContent = msg;
    placementHint.hidden = !msg;
  }
  function putPoint(p) {
    coord.forEach((c,i)=>{c.value = bounded(Math.round(p.getComponent(i)));});
    if (sel >= 0 || lvSel >= 0) liveEdit();
    else paintPick(fieldsPoint());
    paintPlaneMark();
  }
  function moveDepth() {
    if (panelMode !== 'play' || state.phase==='done'||state.phase==='replay') return;
    const v = +depth.value;
    depthVal.textContent = depth.value;
    if (depthRay) putPoint(depthRay.base.clone().addScaledVector(depthRay.dir,v));
    else {
      coord[normalAxis()].value=v;
      if(sel >= 0 || lvSel >= 0) liveEdit(); else paintPick(fieldsPoint());
      paintPlaneMark();
    }
  }
  depth.addEventListener('input', moveDepth);

  // 按下时保留偏移，拖动边缘时球心不会跳到手指下面。
  /* 手指遮挡补偿：拾取点抬到指尖上方一点，不然球总是被手掌盖住、点不中也看不见落点 */
  const TOUCH_LIFT = 26;
  function aimPt(e) {
    const lift = e.pointerType === 'touch' ? TOUCH_LIFT : 0;
    return { x: e.clientX, y: e.clientY - lift };
  }
  function rayFor(e) {
    const p = aimPt(e);
    camera.updateMatrixWorld();
    pickRay.setFromCamera({x:p.x/innerWidth*2-1,y:1-p.y/innerHeight*2},camera);
    return pickRay.ray;
  }
  function planeAt(p) {
    const k=normalAxis();
    const n=k===undefined ? camera.getWorldDirection(new V()) : new V().setComponent(k,1);
    return new T.Plane().setFromNormalAndCoplanarPoint(n,p);
  }
  function onPlane(e,plane) {
    const ray = rayFor(e);
    if(Math.abs(ray.direction.dot(plane.normal))<.025) return null;
    return ray.intersectPlane(plane,new V());
  }
  // 真正的球面优先。只有点在空白处，才扩展小天体的可触区域。
  function touchAt(e){
    const ap=aimPt(e);
    const ray=rayFor(e);
    const focal=innerHeight*camera.projectionMatrix.elements[5]/2;
    let best=null,score=Infinity;
    const center=new V(),sphere=new T.Sphere(),point=new V();
    for(const b of bodies){
      const depth=-center.copy(b.pos).applyMatrix4(camera.matrixWorldInverse).z;
      if(depth<=0)continue;
      sphere.set(b.pos,b.r);
      const onSurface=ray.intersectSphere(sphere,point);
      center.copy(b.pos).project(camera);
      const dist=Math.hypot((center.x+1)*innerWidth/2-ap.x,(1-center.y)*innerHeight/2-ap.y);
      if(!onSurface&&dist>Math.max(26,focal*b.r/depth+12))continue;
      const priority=onSurface?point.distanceTo(camera.position):10000+dist;
      if(priority<score){
        const {placedIndex,lvIndex}=b.obj.userData;
        score=priority;best={own:placedIndex!==undefined,idx:placedIndex??lvIndex,body:b,solid:!!onSurface};
      }
    }
    return best;
  }
  function grip(e,hit){
    if(state.mode!=='play'||state.phase!=='aim')return null;
    const touch=e.pointerType==='touch';
    let b=activeBody(),pick;
    /* 点到哪颗就拖哪颗：不用先点开面板、也不用先把它选中 */
    if(hit?.body && !pvBody && hit.body!==b){ b=hit.body; pick=hit.idx; }
    if(!b)return null;
    /* 面板没开、又没点中任何天体：这回按下是转视角，别抢成拖动 */
    if(!panelMode && !hit)return null;
    const ray=rayFor(e);
    let r=Math.max(3.5,b.r);
    if(touch){
      const depth=-b.pos.clone().applyMatrix4(camera.matrixWorldInverse).z;
      r=Math.max(b.r,52*depth/(innerHeight*camera.projectionMatrix.elements[5]));  // 手指比鼠标粗
    }
    if(!ray.intersectsSphere(new T.Sphere(b.pos,r)))return null;
    const plane=planeAt(b.pos),at=onPlane(e,plane);
    return at?{plane,offset:b.pos.clone().sub(at),pick}:null;
  }


  function pickPoint(e) {
    if (state.phase === 'done') return;
    const k=normalAxis();
    const pivot = k===undefined && !pvBody ? new V() : fieldsPoint();
    const pt=onPlane(e,planeAt(pivot));
    if(!pt){ P.info.textContent='平面正好侧对镜头，转一下视角再点。';return; }
    putPoint(pt);
    syncDepth();
  }


  // 主网格与框上的 5 格刻度同源，自由模式向底面投影，锁平面时随球心移动。
  const gridBtn=byId('grid'),guide=new T.Group();
  scene.add(guide);
  const grids={};
  function guideLines(parent,color,opacity,n) {
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(new Float32Array(n*6),3));
    const lines=new T.LineSegments(geo,new T.LineBasicMaterial({
      color,opacity,transparent:true,depthWrite:false
    }));
    lines.frustumCulled=false;
    parent.add(lines);return geo.attributes.position;
  }
  function ensureGrid(mode) {
    if(grids[mode])return grids[mode];
    const normal={xz:1,xy:2,yz:0}[mode], axes=[0,1,2].filter(i=>i!==normal);
    const g=new T.Group();guide.add(g);
    const cross=[];
    for(const axis of axes) {
      const other=axes.find(i=>i!==axis);
      const lines=guideLines(g,AXC[axis],.22,19);
      for(let k=-9;k<=9;k++){
        const p=new V().setComponent(other,k*5);
        p.setComponent(axis,-HALF).toArray(lines.array,(k+9)*6);
        p.setComponent(axis,HALF).toArray(lines.array,(k+9)*6+3);
      }
      cross.push({axis,other,line:guideLines(g,AXC[axis],.91,1)});
    }
    const foot=new T.Mesh(new T.RingGeometry(1.45,2,32),
      new T.MeshBasicMaterial({color:0xffefbf,side:T.DoubleSide,transparent:true,opacity:.95,depthWrite:false}));
    foot.quaternion.setFromUnitVectors(new V(0,0,1),new V().setComponent(normal,1));
    g.add(foot);
    return grids[mode]={g,cross,foot,normal};
  }
  const plumb=guideLines(guide,AXC[1],.94,1);
  function paintPlaneMark() {
    const mode=P.plane.value,auto=mode==='auto';
    const on=gridBtn.getAttribute('aria-pressed')==='true';
    const hint=byId('p-planehint');
    const picked=sel>=0||lvSel>=0;
    const action=panelMode==='edit'?'输入坐标后点放置。':picked?'拖动天体，实时移位。':
      auto?'点空白试摆，拖球后点放置。':'固定 '+ 'XYZ'[normalAxis()] +' 轴，拖球移位。';
    hint.textContent=action+(on?(auto?'底面投影':'平面网格')+'每格 5 单位。':'');
    byId('touch-tip').textContent=panelMode==='edit'?'输入坐标放置天体 · 双指缩放':pvBody?'拖动试摆球 · 确认放置后生效':
      picked?'拖动已选天体 · 双指缩放':'点空白试摆 · 拖动调视角 · 双指缩放';
    guide.visible=!!panelMode&&on;
    for(const {g} of Object.values(grids))g.visible=false;
    for(const line of [...dashLines,...dashDots])line.visible=!guide.visible;
    if(!guide.visible)return;
    const {g,cross,foot,normal}=ensureGrid(auto?'xz':mode);
    const pos=fieldsPoint(), base=auto?-HALF:pos.getComponent(normal);
    g.visible=true;g.position.setComponent(normal,base);
    const center=pos.clone().setComponent(normal,0);
    foot.position.copy(center);
    for(const {axis,line} of cross){
      center.clone().setComponent(axis,-HALF).toArray(line.array,0);
      center.clone().setComponent(axis,HALF).toArray(line.array,3);
      line.needsUpdate=true;
    }
    pos.toArray(plumb.array,0);
    if(auto)pos.y=base;
    pos.toArray(plumb.array,3);plumb.needsUpdate=true;
  }
  gridBtn.onclick=()=>{toggle(gridBtn);paintPlaneMark();};

  // 点场上自己摆的天体：把它现在的设置读进面板，改完点「应用改动」
  function selectBody(idx) {
    const b = state.placed[idx];
    if (!b) return;
    sel = idx; lvSel = -1;
    lockFields(false);
    P.kind.value = b.mu >= 0 ? 'attract' : 'repel';
    P.mu.value = Math.abs(b.mu); P.muv.textContent = Math.abs(b.mu);
    if (P.rshow) P.rshow.textContent = (b.r || 4.6).toFixed(1);
    coord.forEach((c,i)=>{c.value=b.p[i];});
    P.ttl.textContent = '改第 ' + (idx + 1) + ' 颗天体';
    P.add.textContent = '应用改动';
    P.info.textContent = '改强度 / 坐标后点「应用改动」——半径会跟着强度自己变。要拆掉就在下面列表里点「删」。';
    paintRead(b, idx);
    paintPick(null);
    paintSel(); syncDepth(); paintPlaneMark(); reportPlacement();
  }
  function deselect() {
    sel = -1;
    lvSel = -1;
    lockFields(false);
    paintRead(null);
    paintSel();
    P.add.textContent = '放置';
    renderList();
  }

  // 关卡自带的天体：点它就是改它自己的设置（强度 / 大小 / 坐标），改完按 R 能恢复原样
  const KINDNAME = k => ((KIND[k] || {}).tag || k);
  function lockFields(on) {
    [P.kind, P.mu, P.x, P.y, P.z].forEach(e => { if (e) e.disabled = !!on; });
    if (P.add) P.add.disabled = !!on;
  }
  function selectLevelBody(idx) {
    const cfg = lvBodies[idx];
    if (!cfg) return;
    lvSel = idx; sel = -1;
    const r = state.lvObj?.[idx]?.r || cfg.r || 4.6;
    const mu = cfg.mu || 0;
    lockFields(false);
    P.kind.value = mu >= 0 ? 'attract' : 'repel';
    P.mu.value = Math.min(4000, Math.abs(mu)); P.muv.textContent = Math.abs(mu);
    if (P.rshow) P.rshow.textContent = r.toFixed(1);
    coord.forEach((c,i)=>{c.value=cfg.p[i];});
    P.ttl.textContent = (touchUI()?'预设 · ':'改关卡自带 · ') + vistag(cfg);   // 只改标题文字，别把标题里的收起按钮冲掉
    P.add.textContent = '应用改动';
    P.info.textContent = '这是这一关自带的' + vistag(cfg) + '，现在也能改强度 / 坐标，半径按强度自己算。按 R 恢复本关原样。';
    paintRead({ kind: cfg.kind, mu: mu, r: r, p: cfg.p }, idx, '关卡自带 · ' + vistag({ kind: cfg.kind, mu: mu }));
    paintPick(null);
    paintSel(); syncDepth(); paintPlaneMark(); reportPlacement();
  }

  /* 屏幕尺寸 / 软键盘 / 横竖屏变化都走这一条：
     相机取景框、面板让位、辉光 RT、粗线的像素宽度，一次全部重算 */
  function relayout() {
    frameLayout(); updateCamera();
    if (panelMode === 'play') syncDepth();
    renderer.setSize(innerWidth, innerHeight, false);
    resizeBloom();
    for (let i = 0; i < fatLines.length; i++) fatLines[i].resize();
    refreshHalos();
  }
  window.addEventListener('resize', () => { stopAll(); endHold(); relayout(); });
  window.addEventListener('orientationchange', () => { stopAll(); endHold(); setTimeout(relayout, 120); });
  /* 手机键盘弹出时 layout viewport 不变、只有 visualViewport 变，
     不处理的话面板会被键盘压掉半截，相机取景框也不会让位。 */
  if (window.visualViewport) {
    let kvT = 0;
    const onVV = () => {
      clearTimeout(kvT);
      kvT = setTimeout(() => {
        const vv = window.visualViewport;
        document.documentElement.style.setProperty('--vvh', Math.round(vv.height) + 'px');
        document.documentElement.style.setProperty('--vvt', Math.round(vv.offsetTop) + 'px');
        relayout();
      }, 90);
    };
    window.visualViewport.addEventListener('resize', onVV);
    window.visualViewport.addEventListener('scroll', onVV);
  }

  /* 布局历史只保存数据。拖动和连续输入在松手或离开输入框后才分成下一笔。 */
  function byId(id){return document.getElementById(id);}
  const past = [], future = [];
  const undoBtn = byId('undo'), redoBtn = byId('redo');
  let editGroup = null, restoring=false;
  const boardJSON = () => JSON.stringify([lvBodies, state.placed]);
  function snapshot() {
    if (state.mode === 'edit') return {data:JSON.stringify(draft), edit:true,
      fields:[P.kind.value,P.mu.value,...coord.map(c=>c.value)]};
    const ghost = pvBody && {p:pvBody.pos.toArray(),mu:pvBody.mu};
    return {data:JSON.stringify([lvBodies,state.placed,ghost]),sel,lvSel};
  }
  function showHistory() {
    undoBtn.disabled = !past.length;
    redoBtn.disabled = !future.length;
  }
  function clearHistory() {
    past.length = future.length = 0;
    editGroup = null;
    showHistory();
  }
  function remember(key) {
    if (key && editGroup === key) return;
    editGroup = key || null;
    const s = snapshot();
    if (past[past.length-1]?.data !== s.data) past.push(s);
    if (past.length > 60) past.shift();
    future.length = 0;
    showHistory();
  }
  function flushEdit() {
    if (liveQueued) {liveQueued=false;liveEdit();}
  }
  function stepHistory(from, to) {
    if (!panelMode || state.phase==='replay' || state.phase==='done') return;
    flushEdit();
    const cur=snapshot();
    while(from.length && from[from.length-1].data===cur.data) from.pop();
    const entry=from.pop();
    editGroup=null;stopGesture();endHold();
    if (!entry) {showHistory();return;}
    to.push(cur);
    const value=JSON.parse(entry.data);
    if (entry.edit) {
      Object.assign(draft,value);
      refreshDraft(); openPanel('edit');
      [P.kind,P.mu,...coord].forEach((c,i)=>{c.value=entry.fields[i];});
      P.muv.textContent=P.mu.value;paintVisTag();
    } else {
      const [fixed,placed,ghost]=value;
      lvBodies=fixed; state.placed=placed; sel=lvSel=-1;
      buildField();deselect();
      if (ghost) {
        P.kind.value=ghost.mu<0?'repel':'attract';
        P.mu.value=Math.abs(ghost.mu);P.muv.textContent=P.mu.value;
        coord.forEach((c,i)=>{c.value=ghost.p[i];});
        restoring=true;try{paintPick(fieldsPoint());}finally{restoring=false;}paintVisTag();
      } else if (entry.sel>=0) selectBody(entry.sel);
      else if (entry.lvSel>=0) selectLevelBody(entry.lvSel);
      else seedPlacePoint();
      syncDepth();reportPlacement();
    }
    paintPlaneMark(); showHistory();
  }
  undoBtn.onclick=()=>stepHistory(past,future);
  redoBtn.onclick=()=>stepHistory(future,past);
  window.addEventListener('pointerdown',()=>{ flushEdit(); editGroup=null; },true);
  window.addEventListener('pointerup',()=>{ flushEdit();editGroup=null; });
  P.panel.addEventListener('focusout',()=>{ flushEdit();editGroup=null; });
  P.panel.addEventListener('change',()=>{ flushEdit();editGroup=null; });
  window.addEventListener('keydown', e=>{
    if (e.target.closest?.('input,select,textarea,[contenteditable]') ||
        el.hall.classList.contains('on') || !panelMode || !(e.ctrlKey||e.metaKey)) return;
    if (e.code==='KeyZ'||e.code==='KeyY') {
      e.preventDefault();
      (e.code==='KeyY'||e.shiftKey?redoBtn:undoBtn).click();
    }
  });

  /* 上一发的真实位置按物理步录制，只有场景改变才加一份天体布局。 */
  const compareBtn=byId('compare'), difference=byId('difference');
  const seek=byId('seek'),transport=byId('transport'),pauseBtn=byId('pause');
  const tape=new Float64Array(PREV_MAX*3);
  const echo=makeFatLine(PREV_MAX,0xcf9fff,2.2,{dashed:true,dashSize:2.2,gapSize:1.35,opacity:.90,renderOrder:3,visible:false});
  const echoEnd=glowSprite(0xcda0ff,5,.85);
  echoEnd.visible=false;scene.add(echoEnd);
  const playback=makeFatLine(PREV_MAX,0x87e0ff,2.2,{opacity:.87,visible:false});
  const layouts=[];
  let count=0,nearest2=Infinity,dirtyBoard=true,previousGap=null;
  let cursor=0,playing=false,boardIndex=-1,returnBoard='';
  function rememberSample() {
    if (dirtyBoard) {
      const data=boardJSON();
      if (data!==layouts[layouts.length-1]?.data) layouts.push({at:count,data});
      dirtyBoard=false;
    }
    st.p.toArray(tape,3*count++);
    nearest2=Math.min(nearest2,st.p.distanceToSquared(target.pos));
  }
  function startRecording() {
    count=0;nearest2=Infinity;layouts.length=0;dirtyBoard=true;
    rememberSample();
    document.body.classList.add('inflight');
    showComparison();
  }
  function sealRecording() {
    previousGap=Math.max(0,Math.sqrt(nearest2)-TARGET_R);
    echo.setPoints(tape,count);
    echoEnd.position.copy(st.p);
    playback.setPoints(tape,count);
    document.body.classList.remove('inflight');
    showComparison();
  }
  function showComparison() {
    const show=previousGap!==null && state.mode==='play' &&
      (state.phase==='aim'||state.phase==='fly');
    compareBtn.hidden=!show;
    echoEnd.visible=echo.visible=show&&compareBtn.getAttribute('aria-pressed')==='true';
    difference.textContent='';
    if(!echo.visible || state.phase!=='aim' || !lastRoute)return;
    const delta=previousGap-lastRoute.gap;
    const tag=lastRoute.hit==='target'?'预计命中':Math.abs(delta)<.05?'距离持平':
      (delta>0?'更近':'更远')+' '+Math.abs(delta).toFixed(1)+' 格';
    difference.textContent='· '+(pvBody?'试摆':'本次')+tag;
  }
  function toggle(btn) {
    btn.setAttribute('aria-pressed',String(btn.getAttribute('aria-pressed')!=='true'));
  }
  compareBtn.onclick=()=>{toggle(compareBtn);showComparison();};
  function resetFlightUI(keep) {
    if(!keep){previousGap=null;count=0;layouts.length=0;}
    playing=false;returnBoard='';boardIndex=-1;
    transport.hidden=true;playback.visible=false;
    document.body.classList.remove('replaying','inflight');
    forceBtn.hidden=true;vectors.setAttribute('hidden','');
  }
  function useBoard(data) {
    [lvBodies,state.placed]=JSON.parse(data);
    buildField();
  }
  function setPlaying(value) {
    playing=value;
    pauseBtn.textContent=playing?'暂停':cursor>=count-1?'重播':'播放';
  }
  const nearPt=new V();
  function scrub(step) {
    cursor=Math.max(0,Math.min(count-1,step));
    const i=Math.floor(cursor);
    let next=Math.max(0,boardIndex);
    while(next>0 && layouts[next].at>i)next--;
    while(next+1<layouts.length && layouts[next+1].at<=i)next++;
    if(next!==boardIndex){
      if(boardIndex!==-1 || layouts[next].data!==returnBoard)useBoard(layouts[next].data);
      boardIndex=next;
    }
    ball.position.fromArray(tape,3*i);
    if (i<count-1)ball.position.lerp(nearPt.fromArray(tape,3*i+3),cursor-i);
    playback.setCount(i+1);
    seek.value=i;
    const time=(cursor*SUB).toFixed(2)+' / '+((count-1)*SUB).toFixed(2)+' 秒';
    byId('stamp').textContent=time;
    seek.setAttribute('aria-valuetext',time);
    if(cursor>=count-1)setPlaying(false);
  }
  function startReplay(){
    if(state.phase!=='done'||count<2)return;
    closePanel();
    returnBoard=boardJSON();boardIndex=-1;
    state.phase='replay';drag=null;hitT=flashT=recoil=0;
    hitFx.visible=muzzleFlash.visible=false;barrel.position.y=0;
    trail.visible=false;playback.visible=ball.visible=true;
    el.over.classList.remove('on');
    document.body.classList.add('replaying');
    transport.hidden=false;seek.max=count-1;
    frameLayout();scrub(0);setPlaying(true);
  }
  function endReplay() {
    if(state.phase!=='replay')return;
    if(layouts[boardIndex].data!==returnBoard) useBoard(returnBoard);
    resetFlightUI(true);state.phase='done';
    ball.visible=false;trail.visible=true;
    ball.position.copy(st.p);el.over.classList.add('on');
    frameLayout();
  }
  byId('replay').onclick=startReplay;
  byId('return-result').onclick=endReplay;
  pauseBtn.onclick=()=>{
    if(cursor>=count-1)scrub(0);
    setPlaying(!playing);
  };
  seek.addEventListener('input',()=>{scrub(+seek.value);setPlaying(false);});
  /* 「继续调整」：结局之后回到能改的状态，场上你自己摆的天体一颗都不动，
     也不会把关卡自带的星恢复原样。只有按钮上写着「本关复原」/按 R 才是真清场。 */
  function resumeAdjust(){
    if(state.phase!=='done')return;
    closePanel();resetFlightUI(true);
    state.phase='aim';state.flight=0;hitT=0;hitFx.visible=false;trailClear();
    ball.visible=false;st.p.copy(turret.position);st.v.set(0,0,0);
    prevGeo.setDrawRange(0,0);dotGeo.setDrawRange(0,0);prevLine.clear();
    routeEnd.visible=false;turns.setDrawRange(0,0);
    el.over.classList.remove('on');
    updatePreview();openPanel('play');
    if(state.placed.length) selectBody(state.placed.length-1);
    else {seedPlacePoint();syncDepth();paintPlaneMark();}
    P.info.textContent='进度留着 · 改完强度或坐标，再按空格发射。';
  }
  byId('adjust').onclick=resumeAdjust;

  /* 把各天体对球的力投影到屏幕。箭头示方向，圈出 |μ|/r² 最大的来源。 */
  const vectors=byId('vectors'),forceBtn=byId('forces'),sourceRing=byId('source-ring');
  const forcePaths=[], ballScreen=new V(), sourceScreen=new V();
  forceBtn.onclick=()=>{toggle(forceBtn);drawForces();};
  const setAttr=(el,key,val)=>el.setAttribute(key,val);
  function drawForces() {
    const show=state.phase==='fly'||state.phase==='replay';
    forceBtn.hidden=!show;
    if(!show){if(!vectors.hasAttribute('hidden'))vectors.setAttribute('hidden','');return;}
    if(forceBtn.getAttribute('aria-pressed')!=='true'){
      vectors.setAttribute('hidden','');byId('dominant').textContent='显示受力';return;
    }
    let best=-1,peak=0;
    const p=ball.position;
    for (let i=0;i<bodies.length;i++) {
      const b=bodies[i],d2=p.distanceToSquared(b.pos);
      const amount=d2<1e-4?0:Math.abs(b.mu)/d2;
      if(amount>peak){peak=amount;best=i;}
    }
    vectors.toggleAttribute('hidden',best===-1);
    if(best===-1){byId('dominant').textContent='暂无受力';return;}
    const source=bodies[best];
    const tint=b=>b.mu<0?'#ffb465':'#62eaff';
    const name=best<lvBodies.length?'预设 '+(best+1):'已放 '+(best-lvBodies.length+1);
    const text=(bodies.length>1?'最强':'')+(source.mu<0?'排斥':'吸引')+' · '+name+' · '+vistag(source);
    if(byId('dominant').textContent!==text) byId('dominant').textContent=text;
    if(forceBtn.style.getPropertyValue('--source')!==tint(source))forceBtn.style.setProperty('--source',tint(source));
    const w=innerWidth/2,h=innerHeight/2,f=h*camera.projectionMatrix.elements[5];
    ballScreen.copy(p).project(camera);
    const x=w*(1+ballScreen.x),y=h*(1-ballScreen.y);
    const offset=2+BR*f/Math.max(1,-nearPt.copy(p).applyMatrix4(camera.matrixWorldInverse).z);
    for (let i=0;i<Math.max(bodies.length,forcePaths.length);i++) {
      if(!forcePaths[i]){
        const path=document.createElementNS('http://www.w3.org/2000/svg','path');
        setAttr(path,'fill','none');setAttr(path,'stroke-linecap','round');
        byId('force-lines').appendChild(path);forcePaths.push(path);
      }
      const path=forcePaths[i], b=bodies[i];
      if(!b || !b.mu || b.pos.distanceToSquared(p)<1e-4){setAttr(path,'d','');continue;}
      const strong=i===best, color=tint(b);
      sourceScreen.copy(b.pos).project(camera);
      const cx=w*(1+sourceScreen.x),cy=h*(1-sourceScreen.y);
      const depth=-nearPt.copy(b.pos).applyMatrix4(camera.matrixWorldInverse).z;
      const R=Math.max(8,f*b.r/Math.max(1,depth)+4);
      const dist=Math.hypot(cx-x,cy-y), s=b.mu<0?-1:1;
      const ux=(cx-x)/(dist||1),uy=(cy-y)/(dist||1);
      const ax=x+offset*ux,ay=y+offset*uy;
      setAttr(path,'stroke',color);
      setAttr(path,'opacity',strong ? .82 : .36);setAttr(path,'stroke-width',strong?1.6:1);
      setAttr(path,'stroke-dasharray',strong?'3 4':'2 6');
      setAttr(path,'d',dist>offset+R?'M'+ax+' '+ay+' L'+(cx-R*ux)+' '+(cy-R*uy):'');
      if(!strong)continue;
      setAttr(sourceRing,'cx',cx);setAttr(sourceRing,'cy',cy);setAttr(sourceRing,'r',R);
      setAttr(sourceRing,'stroke',color);
      const arrow=byId('force-vector');
      setAttr(arrow,'stroke',color);
      if(dist<2){setAttr(arrow,'d','');continue;}
      const length=Math.min(62,Math.max(20,dist*.5)), a=Math.min(9,length*.32);
      const X=x+s*ux*(offset+length),Y=y+s*uy*(offset+length);
      const rx=X-s*ux*a,ry=Y-s*uy*a;
      setAttr(arrow,'d','M'+(x+s*ux*offset)+' '+(y+s*uy*offset)+' L'+X+' '+Y+
        ' M'+(rx-uy*a*.65)+' '+(ry+ux*a*.65)+' L'+X+' '+Y+' L'+(rx+uy*a*.65)+' '+(ry-ux*a*.65));
    }
  }


  const quickFire=byId('quick-fire'),panelScroll=byId('p-scroll');
  const bottomPanel=()=>touchUI() && !!panelMode && innerHeight>=innerWidth;
  const sidePanel=()=>touchUI() && !!panelMode && innerWidth>innerHeight;
  function enableTouchUI(){
    if(touchUI())return;
    document.body.classList.add('touch-ui');
    byId('p-rshow').nextElementSibling.textContent='网格间距 5 · 上滑查看更多';
    byId('reset-row').prepend(P.clear);
    P.panel.append(byId('p-actions'));
    byId('radius-row').before(byId('power-row'));
    byId('power-row').after(byId('p-planehint'));
    for(const [select,texts] of [[P.kind,['吸引','排斥']],[P.plane,['自由','XZ · 锁 Y','XY · 锁 Z','YZ · 锁 X']]]){
      [...select.options].forEach((opt,i)=>{opt.textContent=texts[i];});
    }
    if(!pvBody)el.fire.textContent='发射';
    frameLayout();updateCamera();
  }
  let wantsTouch=navigator.maxTouchPoints>0||matchMedia('(any-pointer: coarse)').matches;
  if(wantsTouch)enableTouchUI();
  // 触控笔记本切换输入时，等面板下次开合后再调取景，按下瞬间不移动球心。
  window.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch')wantsTouch=true;
  },true);
  window.addEventListener('click',()=>{if(wantsTouch&&!panelMode)enableTouchUI();});
  byId('p-close').onclick=()=>{if(state.mode==='edit')setMode('play');else closePanel();};
  quickFire.onclick=()=>{if(!pvBody && panelMode==='play')fire();};
  // 快速拖动后的第一下轻点，在部分触屏浏览器中只有 pointerup，没有 click。
  // 只对不会关闭面板的固定按钮主动响应，保留键盘激活，过滤同一次轻点的合成 click。
  function touchButton(button){
    let press=null,handled=false;
    button.addEventListener('pointerdown',e=>{
      if(press)return;
      handled=false;
      press=e.pointerType==='touch'&&e.isPrimary&&!button.disabled
        ?{id:e.pointerId,x:e.clientX,y:e.clientY}:null;
    });
    const abort=e=>{if(!e||press?.id===e.pointerId)press=null};
    XZInput.onCancel(abort);
    button.addEventListener('pointercancel',abort);
    button.addEventListener('lostpointercapture',abort);
    button.addEventListener('pointermove',e=>{
      if(press?.id===e.pointerId && Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)press=null;
    });
    button.addEventListener('pointerup',e=>{
      if(press?.id!==e.pointerId)return;
      const start=press;press=null;
      if(!start||start.id!==e.pointerId||button.disabled)return;
      const r=button.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)return;
      handled=true;button.click();
    });
    button.addEventListener('click',e=>{
      if(handled && e.detail>0){handled=false;e.preventDefault();e.stopImmediatePropagation();}
    },true);
  }
  [undoBtn,redoBtn,gridBtn,P.add,byId('p-again')].forEach(touchButton);
  // 按住深度按钮可连续微调。松开不再补一次，整次长按只记一笔。
  let held=null;
  function endHold(){
    if(!held)return;
    clearTimeout(held.timer);held=null;
  }
  for(const step of [-1,1]){
    const button=byId(step<0?'depth-less':'depth-more');
    let repeated=false;
    const nudge=()=>{
      const start=depth.value;
      depth.value=+start+step;
      if(depth.value===start)return false;
      moveDepth();return true;
    };
    button.onpointerdown=e=>{
      if(held||e.pointerType!=='touch'||!e.isPrimary)return;
      repeated=false;
      button.setPointerCapture(e.pointerId);
      const tick=()=>{
        if(!held||held.id!==e.pointerId||panelMode!=='play'){endHold();return;}
        repeated=true;
        if(nudge())held.timer=setTimeout(tick,112);
        else endHold();
      };
      held={id:e.pointerId,timer:setTimeout(tick,390)};
    };
    button.onclick=e=>{
      if(!repeated||e.detail===0){editGroup=null;nudge();}
      repeated=false;
    };
    button.oncontextmenu=e=>e.preventDefault();
    button.onlostpointercapture=button.onpointerup=button.onpointercancel=e=>{if(held?.id===e.pointerId)endHold()};
  }
  XZInput.onCancel(()=>{endHold();stopAll()});
  document.addEventListener('visibilitychange',endHold);
  seek.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'&&state.phase==='replay')setPlaying(false);
  });
  // 收起键盘后仍可直接拖放，面板在顶层只滚动中间的表单。
  P.panel.addEventListener('focusin',e=>{
    if(touchUI() && e.target.matches('input[type=number],input[type=text]')){
      const input=e.target;
      setTimeout(()=>{if(input===document.activeElement)input.scrollIntoView({block:'nearest'});},260);
    }
  });

  /* ───────── 主循环 ───────── */
  const clock = new T.Clock();
  let bucket = 0, frameTick = 0, booted = false;
  /* 一帧里主画面要先画进 RT、再叠 4 个全屏 pass，info 自动重置会把它们算成最后一趟。
     改成手动重置：perf() 拿到的是这一帧全部的绘制开销。 */
  renderer.info.autoReset = false;

  // 自适应清晰度：手机先按屏幕真实分辨率跑；一掉帧就把像素比降一档，稳住之后再慢慢升回来。
  // 画面尺寸不变、材质不变，只是少画些像素 —— 弱机帧率能明显上来，强机还是全清晰。
  const DPR_MAX = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  let dprNow = DPR_MAX, fAcc = 0, fN = 0, goodWin = 0;
  let QL = 0;                                  // 0 全效 / 1 收光晕 / 2 省电档
  function setDPR(v) {
    v = Math.max(1, Math.min(DPR_MAX, +v.toFixed(2)));
    if (v === dprNow) return;
    dprNow = v; renderer.setPixelRatio(v); resizeBloom();
  }
  /* 光晕调度：① 质量阶梯整体缩放叠加层；② 把「铺满整屏」的巨大光晕按屏幕像素压回来。
     additive 的柔光是手机上的填充率大头，缩小它比减三角形有效得多。 */
  function refreshHalos() {
    const mul = QL <= 0 ? 1 : QL === 1 ? .78 : .55;
    const focal = innerHeight * camera.projectionMatrix.elements[5] * .5;
    const cap = innerHeight * .92;
    for (let i = 0; i < halos.length; i++) {
      const h = halos[i], sp = h.sp;
      if (!sp.parent || sp.userData.dyn) continue;
      sp.getWorldPosition(_lodV);
      const d = Math.max(1, camera.position.distanceTo(_lodV));
      const px = h.sy * mul * focal / d;
      const k = px > cap ? cap / px : 1;
      sp.scale.set(h.sx * mul * k, h.sy * mul * k, 1);
    }
  }
  function applyQuality() {
    refreshHalos();
    const grain = document.getElementById('grain');
    if (grain) grain.style.display = QL >= 2 ? 'none' : '';   // 颗粒是一层全屏混合，省电档先关它
    scene.traverse(o => {
      if (o.userData && o.userData.rim) o.visible = QL < 2;          // 省电档不要边缘光
      if (o.isPoints && o.parent === sky) o.visible = QL < 2;        // 中景/近景尘埃也先关掉
    });
  }

  function frameLayout() {
    const w=innerWidth,h=innerHeight;
    if (touchUI() && panelMode) {
      const box=P.panel.getBoundingClientRect();
      const bottom=bottomPanel(), availW=bottom?w:box.left,availH=bottom?box.top:h;
      const head=bottom?Math.min(65,availH*.2):0;
      camera.zoom=Math.min(1,availW/h*1.05,(availH-head)/h*1.27);
      camera.setViewOffset(w,h,(w-availW)*.5,(h-availH-head)*.5,w,h);
      camera.updateProjectionMatrix();return;
    }
    const bottom=w<=560 && h>=w;
    const right=panelMode && !bottom ? P.panel.offsetWidth+20 : 0;
    const top=panelMode && bottom ? Math.max(0,(h*.47-78)*.5) : 0;
    camera.zoom=Math.min(1, (w-right)/h*(bottom ? 1.04 : 1.13));
    const replay=state.phase==='replay';
    if(replay && h<500)camera.zoom*=touchUI() ? .91:.83;
    camera.setViewOffset(w,h,right*.5,replay?(h<500?20:26):top,w,h);
    camera.updateProjectionMatrix();
  }
  function updateCamera() {
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    camera.position.set(
      pivot.x + Math.sin(cam.yaw) * cp * cam.dist,
      pivot.y + sp * cam.dist,
      pivot.z + Math.cos(cam.yaw) * cp * cam.dist
    );
    camera.lookAt(pivot);
  }

  function animate() {
    requestAnimationFrame(animate);
    const raw = clock.getDelta();          // 真实帧时（没夹过），自适应清晰度按它判断
    let dt = raw > 1 / 20 ? 1 / 20 : raw;  // 物理步进用夹过的，防止卡一下球就飞出去
    /* 页面被切到后台（手机切 App、iPad 锁屏、别的标签页）：这段什么都不用画，
       直接跳过物理和渲染，省电也省发热；回来时 dt 已被夹到 1/20，不会一下飞很远 */
    if (document.hidden) { fAcc = 0; fN = 0; goodWin = 0; return; }
    flushSkyWaiters();                     // 星图烘焙的一小片，接着上一帧继续
    renderer.info.reset();
    state.time += dt;

    // 每 45 帧看一次平均帧时：太慢就降像素比，快了再升回去
    fAcc += raw; fN++;
    if (fN >= 45) {
      const avg = fAcc / fN; fAcc = 0; fN = 0;
      if (avg > 1 / 42) {
        goodWin = 0;
        /* 慢下来的处理顺序：先少画像素，像素比到底了再收叠加层，最后才进省电档。
           反过来的话，一掉帧就把画质砍掉一半，恢复时又回不来。 */
        if (dprNow > 1) setDPR(dprNow - .25);
        else if (QL < 2) { QL++; applyQuality(); }
      } else if (avg < 1 / 57) {
        if (++goodWin >= 2) {
          goodWin = 0;
          if (QL > 0) { QL--; applyQuality(); }
          else if (dprNow < DPR_MAX) setDPR(dprNow + .25);
        }
      } else goodWin = 0;
    }

    for (const b of bodies) {
      b.obj.rotation.y += dt * (b.kind === 'neutron' ? 1.4 : .2);
      if (b.disk) b.disk.rotation.z += dt * .55;
      if (b.cloud) b.cloud.rotation.y -= dt * .06;
      if (b.beams) b.beams.rotation.y += dt * 2.2;
      if (b.rings) for (const rg of b.rings) {
        const ph = (state.time * .55 + rg.userData.ph) % 1, s = 1 + ph * 3.4;
        rg.scale.set(s, s, 1); rg.material.opacity = .5 * (1 - ph);
      }
    }
    /* 炮管后坐回弹 + 炮口闪光淡出（都在表现层，物理完全不知情） */
    if (recoil > 0) {
      recoil = Math.max(0, recoil - dt * 3.1);
      barrel.position.y = -recoil * .8;
    }
    if (flashT > 0) {
      flashT = Math.max(0, flashT - dt);
      const k = flashT / FLASH_MS;
      muzzleFlash.scale.setScalar(2.4 + (1 - k) * 6.6);
      muzzleFlash.material.opacity = k * .92;
      if (flashT === 0) muzzleFlash.visible = false;
    }
    if (hitT > 0) {
      hitT = Math.max(0, hitT - dt);
      const k = hitT / HIT_MS;                 // 1 → 0
      const grow = 1 + (1 - k) * 7.5;
      hitFx.scale.setScalar(TARGET_R * grow);
      hitFx.quaternion.copy(camera.quaternion); // 永远正面朝镜头
      hitFx.material.opacity = k * k * .85;
      if (hitT === 0) hitFx.visible = false;
    }
    targetGroup.rotation.y += dt * .5;
    targetGroup.rotation.x += dt * .22;

    /* 甩动之后的那点惯性：每帧按 0.9 衰减，几帧就停，不会有漂移感 */
    if (glideYaw || glidePitch) {
      cam.yaw += glideYaw;
      cam.pitch = Math.max(-1.15, Math.min(1.15, cam.pitch + glidePitch));
      glideYaw *= .9; glidePitch *= .9;
      if (Math.abs(glideYaw) < 2e-4 && Math.abs(glidePitch) < 2e-4) glideYaw = glidePitch = 0;
    }
    updateCamera();
    /* 框上的数字不需要每帧重算：3 帧一次就够顺，省下来的时间给真正的动画 */
    frameTick = (frameTick + 1) % 60;
    if (frameTick % 3 === 1) cullFrameLabels();
    if (frameTick % 4 === 2) refreshHalos();
    if (frameTick % 15 === 3) applyLOD();
    syncLabels();
    if (pickMark.visible) pickRing.lookAt(camera.position);
    if (selGuide.visible) selGuide.children[0].quaternion.copy(camera.quaternion);
    key.position.set(-.86,.62,.43).applyQuaternion(camera.quaternion).multiplyScalar(140);
    rim.position.copy(camera.position).multiplyScalar(-1).setY(camera.position.y * -.4 - 40);

    if (state.mode === 'play') {
      if (state.phase === 'fly') {
        bucket += dt;
        while (bucket >= SUB) {
          bucket -= SUB;
          const ev = flightStep(st);
          rememberSample();
          state.flight = st.elapsed;
          if(ev?.type === 'bounce') trailPush(st.p);
          if (ev) {
            if (ev.type === 'target') { finish(true); break; }
            if (ev.type === 'dead') { finish(false, '球撞上死墙——出界即死。'); break; }
            if (ev.type === 'body') {
              const nm = vistag(ev.body);
              finish(false, '球撞在' + nm + '上。'); break;
            }
          }
          if (ev?.type === 'timeout') { finish(false, '球在场地里飞到头了。'); break; }
        }
        ball.position.copy(st.p);
        trailPush(st.p);
      } else bucket = 0;
      // 场地、试摆、面板事件才更新预测，转动镜头无需积分。
    }

    if (state.phase==='replay' && playing) scrub(cursor+dt*(+byId('speed').value)/SUB);
    if (state.phase==='fly'||state.phase==='replay')camera.updateMatrixWorld();
    drawForces();
    renderFrame();
    /* 第一帧真的画出来了，才把骨架屏撤掉——按「脚本加载完」撤会露出半张没准备好的画面 */
    if (!booted) {
      booted = true;
      const b = document.getElementById('boot');
      if (b) { b.classList.add('off'); setTimeout(() => b.remove(), 800); }
    }
  }

  /* ───────── 调试钩子 ───────── */
  function simShot() {
    const r = trace();
    return {hit:r.body ? 'body:'+r.body.kind : r.hit,t:+r.time.toFixed(4),p:r.p,walls:r.walls,steps:r.steps};
  }
  window.__G = {
    scene, camera, renderer, state, cam, LEVELS, bodies: () => bodies, draft,
    // 调试：这一帧花了多少绘制、多少三角面
    perf: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles,
      geos: renderer.info.memory.geometries, texs: renderer.info.memory.textures,
      pr: renderer.getPixelRatio(), shadows: renderer.shadowMap.enabled,
      pv: pvSolves,
      size: [renderer.domElement.width, renderer.domElement.height] }),
    load(i) { state.level = i; applyLevel(LEVELS[i]); },
    setCam(y, p, d) { cam.yaw = y; cam.pitch = p; cam.dist = d; updateCamera(); },
    fire() { fire(); },
    sim: simShot,
    // 试摆：临时加一颗天体，飞一次，再撤掉 —— 用来验证“摆在这里能不能过”
    tryAdd(cfg) {
      const b = makeBody(cfg); bodies.push(b);
      const r = simShot();
      bodies.pop(); bodyGroup.remove(b.obj);
      return r;
    },
    // 造关用：整条轨迹（每 every 步一个点）
    path(every) {
      every = every || 8;
      const pts = [];
      const r = trace((p,i,ev)=>{
        if(ev || i%every===0) pts.push(p.toArray().map(v=>+v.toFixed(3)));
      });
      pts.push(['END',r.hit]);
      return pts;
    },
    // 带一颗试摆天体的整条轨迹
    tryPath(cfg, every) {
      const b = makeBody(cfg); bodies.push(b);
      const pts = this.path(every);
      bodies.pop(); bodyGroup.remove(b.obj);
      return pts;
    },
    turretP: () => turret.position.toArray(),
    aim: () => aimDir.toArray(),
    place(cfg) { state.placed.push(cfg); buildField(); renderList(); },
    // 调试：模拟一次“点屏幕”（点天体＝选中它自己的设置，点空白＝定坐标）
    tap(cx, cy) {
      const e = { clientX: cx, clientY: cy };
      const hit = bodyAt(e);
      if (hit && hit.own) { selectBody(hit.idx); return { picked: hit.idx, kind: 'own', fields: [P.x.value, P.y.value, P.z.value], mu: P.mu.value }; }
      if (hit) { selectLevelBody(hit.idx); return { picked: hit.idx, kind: 'level', fields: [P.x.value, P.y.value, P.z.value], mu: P.mu.value }; }
      deselect(); pickPoint(e);
      return { picked: -1, kind: 'empty', fields: [P.x.value, P.y.value, P.z.value] };
    },
    // 调试：当前选中的是哪一颗、面板按钮写的是什么
    selState: () => ({
      sel: sel, lvSel: lvSel,
      addLabel: P.add.textContent, addDisabled: !!P.add.disabled,
      locked: !!P.mu.disabled, read: P.read.textContent.trim(), title: P.ttl.textContent
    }),
    // 调试：关卡自带天体现在的数值
    lvBodies: () => lvBodies.map(b => ({ kind: b.kind, mu: b.mu, r: b.r, p: b.p.slice(), vis: visOf(b) })),
    selLevel(i) { selectLevelBody(i); },
    bodiesVis: () => bodies.map(b => ({ vis: b.vis, mu: b.mu, r: +b.r.toFixed(1) })),
    openPanel(m) { openPanel(m); },
    preview: () => pvBody
      ? { kind: pvBody.kind, mu: pvBody.mu, p: [+pvBody.pos.x.toFixed(1), +pvBody.pos.y.toFixed(1), +pvBody.pos.z.toFixed(1)], mark: pickMark.visible, bodies: bodies.length }
      : { mark: pickMark.visible, bodies: bodies.length },
    pathLen: () => prevGeo.drawRange.count,
    prediction: () => lastRoute && ({hit:lastRoute.hit,walls:lastRoute.walls,steps:lastRoute.steps,
      gap:lastRoute.gap,p:lastRoute.p.clone(),draft:!!pvBody}),
    turn(rad) { cam.yaw += rad; },
    panelState: () => ({ mode: panelMode, list: state.placed.length, sel: sel, ring: selRing.visible }),
    selInfo: () => { const b = (state.placedObj || [])[sel]; return b ? { scale: +b.obj.scale.x.toFixed(2), r: +b.r.toFixed(1), p: [+b.obj.position.x.toFixed(1), +b.obj.position.y.toFixed(1), +b.obj.position.z.toFixed(1)], mu: b.mu } : null; },
    // 调试：世界坐标 → 屏幕像素（用来模拟真实点按）
    screenOf(p) {
      const v = new V(p[0], p[1], p[2]).project(camera);
      return { x: Math.round((v.x * .5 + .5) * innerWidth), y: Math.round((-v.y * .5 + .5) * innerHeight) };
    },
    clearPlaced() { state.placed = []; sel = -1; paintSel(); paintPick(null); buildField(); renderList(); },
    hud(on) {
      for (const id of ['top', 'fire', 'tip', 'editBtn', 'placeBtn']) {
        const e = document.getElementById(id); if (e) e.style.display = on ? '' : 'none';
      }
    }
  };

  /* ───────── 关卡选择小条（原来的关卡列表在 3D 里就是这个） ───────── */
  const levelBar = document.getElementById('levels');
  const levelBtns = LEVELS.map((L, i) => {
    const b = document.createElement('button');
    b.textContent = String(i + 1).padStart(2, '0');
    b.onclick = () => { state.level = i; setMode('play'); };
    levelBar.appendChild(b);
    return b;
  });
  function syncLevelBar() {
    levelBtns.forEach((b, i) => b.classList.toggle('on', !state.custom && i === state.level));
  }

  buildLabelMesh();
  frameLayout();
  applyLevel(LEVELS[0]);
  registerHalos(scene);
  applyQuality();
  syncLevelBar();
  animate();
})();
