'use strict';
/* ═══════════════════════════════════════════════════════════════
   定罪之厅 · 霜冠残响 —— 二期第二批（dlc2.js，在 dlc.js 之后加载）
   ① 三种新怪：冰缚行者 / 钟摆魔 / 镜影
   ② 老 Boss 二番战：八个老 Boss 各多一招
   ③ 隐藏层「原罪」：第 6 层的墙缝，连着五次完美格挡且不掉血才开
   ④ 双人 · 第二把剑（同屏，可选）
   ⑤ 三十秒一镜到底：城门外 → 塔门 → 门在身后合上（可跳过）
   ═══════════════════════════════════════════════════════════════ */
(function () {
  if (window.__noDLC || !window.DLC || !window.DLC.tower) return;
  const D = window.DLC, T = D.tower;
  const TR = (zh, en) => (settings.lang === 'en' ? en : zh);
  const FLOORS = D.FLOORS || 12;
  const LVS = D.LEVELS || LEVELS;

  // ═══════════════════ 一、三种新怪 ═══════════════════
  ENEMY_DEF.frostbinder = {
    hp: 300, speed: 62, reach: 98, dmg: 15, tele: .74, w: 36, h: 62,
    color: '#26465c', glow: '#bfeaff', name: '冰缚行者',
    guardDir: true, frontGuard: .3,
    shot: { kind: 'ice', speed: 300, dmg: 12, n: 2, spread: .28, range: 520, cd0: 1.9, cd1: 2.9, tele: .62 },
  };
  ENEMY_DEF.pendulum = {
    hp: 190, speed: 82, reach: 84, dmg: 14, tele: .50, w: 30, h: 34,
    color: '#3a2b1c', glow: '#ffd06a', name: '钟摆魔', fly: true,
    shot: { kind: 'shock', speed: 300, dmg: 12, n: 2, spread: .26, range: 620, cd0: 1.7, cd1: 2.6, tele: .48 },
  };
  ENEMY_DEF.mirror = {
    hp: 150, speed: 158, reach: 74, dmg: 13, tele: .38, w: 26, h: 48,
    color: '#16303c', glow: '#9ff0ff', name: '镜影', fly: true,
    shot: { kind: 'dart', speed: 430, dmg: 10, n: 2, spread: .18, range: 560, cd0: 1.4, cd1: 2.2, tele: .36 },
  };
  // 塞进第 9/10/11 层的第二波
  (function () {
    const add = (fi, wi, kind, n) => {
      const lv = LVS[fi]; if (!lv || !lv.waves[wi]) return;
      lv.waves[wi].push({ k: kind, n });
    };
    add(8, 1, 'frostbinder', 2);
    add(9, 1, 'pendulum', 2);
    add(10, 1, 'mirror', 2);
    add(8, 1, 'rootbinder', 2);
    add(9, 2, 'rootbinder', 2);
    add(10, 2, 'rootbinder', 2);
    add(11, 1, 'rootbinder', 2);
  })();

  // 钟摆魔：挂在锚点上左右摆；镜影：每 3.4 秒换成你的镜像位置
  function newEnemyTick(e, dt) {
    if (e.k === 'pendulum') {
      if (e.ax === undefined) { e.ax = e.x; e.ay = e.y - 38; e.sw = Math.random() * 6; }
      e.sw += dt * 1.35;
      const ang = Math.sin(e.sw) * .92;
      const R = 116;
      e.x = e.ax + Math.sin(ang) * R;
      e.y = e.ay + Math.cos(ang) * R;
      e.face = player.x < e.x ? -1 : 1;
    } else if (e.k === 'mirror') {
      if (e.mt === undefined) e.mt = 2.6;
      e.mt -= dt;
      if (e.mt <= 0) {
        e.mt = 3.4;
        const nx = clamp(ARENA.w - player.x, 60, ARENA.w - 60);
        const ny = clamp(player.y, 120, 470);
        ringFx(e.x, e.y - 20, 70, '160,240,255', .3, 4);
        e.x = nx; e.y = ny;
        ringFx(e.x, e.y - 20, 70, '160,240,255', .3, 4);
        floatText(e.x, e.y - 70, TR('镜像', 'MIRROR'), '#9ff0ff', 13);
      }
    }
  }

  // ── 美术：跟同一套骨架语言，只是材质不同 ──
  function enemyPose(e) {
    return { sx: e.x - camera.x, sy: e.y - camera.y, f: (e.face || -1) };
  }
  function drawFrostbinder(e) {
    const sx = Math.round(e.x - camera.x), sy = Math.round(e.y - camera.y);
    const f = (e.face >= 0 ? 1 : -1);
    const t = performance.now();
    const flash = e.flash > 0;
    const tele = e.state === 'tele';
    const pulse = tele ? (.5 + .5 * Math.sin(t * .03)) : 0;
    const glow = .55 + .45 * Math.sin(t / 520);
    const OUT = '#08131c';
    const DK = '#14364a', MD = '#27597a', LT = '#3f82a3', HI = '#5fa9c6';
    const ICE = '#8fd9f5', ICEB = '#e6faff';
    const mixW = c => (flash ? '#eef9ff' : c);
    const X = sx, Y = sy;
    // 描边块：先铺一圈暗边，再填本色 —— 和玩家同一种“厚描边”画法
    const P = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(X + x, Y + y, w, h); };
    const B = (x, y, w, h, c) => { P(x - 2, y - 2, w + 4, h + 4, OUT); P(x, y, w, h, mixW(c)); };
    const tri = (pts, c) => {
      ctx.fillStyle = mixW(c); ctx.beginPath();
      ctx.moveTo(X + pts[0], Y + pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(X + pts[i], Y + pts[i + 1]);
      ctx.closePath(); ctx.fill();
    };
    ctx.save();
    // 地面影子
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath(); ctx.ellipse(X, Y + 1, 20, 5, 0, 0, 6.2832); ctx.fill();

    // 披风（身后，下摆参差）
    const sway = Math.round(Math.sin(t / 900) * 2);
    ctx.fillStyle = '#0a1b26';
    ctx.beginPath();
    ctx.moveTo(X - f * 6, Y - 56);
    ctx.lineTo(X - f * 26 + sway, Y - 10);
    ctx.lineTo(X - f * 20 + sway, Y - 6);
    ctx.lineTo(X - f * 15 + sway, Y - 12);
    ctx.lineTo(X - f * 5, Y - 30);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(120,200,235,.22)';
    ctx.fillRect(X - f * 26 + sway - (f > 0 ? 1 : 0), Y - 12, 2, 6);

    // 长枪（后手）
    const gx = X - f * 26;
    P(-f * 26 - 1, -62, 2, 58, '#1f3444');
    P(-f * 26 - 3, -46, 6, 2, '#4a6c80');
    P(-f * 26 - 3, -26, 6, 2, '#4a6c80');
    tri([-f * 26 - 3, -66, -f * 26 + 3, -66, -f * 26, -80], ICE);
    tri([-f * 26 - 1, -68, -f * 26 + 1, -68, -f * 26, -78], ICEB);

    // 腿 + 靴
    const step = e.state === 'walk' ? Math.round(Math.sin(t * .006) * 2) : 0;
    B(-10, -20 + step, 8, 12, DK);
    B(2, -20 - step, 8, 12, DK);
    B(-11, -8 + step, 10, 7, '#0e2634');
    B(2, -8 - step, 10, 7, '#0e2634');
    P(-11, -6 + step, 10, 1, 'rgba(200,240,255,.3)');
    P(2, -6 - step, 10, 1, 'rgba(200,240,255,.3)');

    // 甲裙
    B(-12, -30, 24, 10, DK);
    P(-4, -30, 1, 10, OUT); P(4, -30, 1, 10, OUT);
    tri([-12, -22, -4, -22, -8, -16], DK);
    tri([4, -22, 12, -22, 8, -16], DK);
    P(-12, -29, 24, 1, 'rgba(190,235,255,.28)');

    // 腰带
    P(-11, -34, 22, 4, '#0c2331');
    P(-2, -34, 4, 4, ICE);

    // 躯干
    B(-12, -52, 24, 19, MD);
    P(-12, -52, 24, 2, LT);
    P(-11, -50, 22, 1, HI);
    P(-11, -44, 22, 2, '#102c3c');
    P(-10, -38, 20, 2, '#102c3c');
    P(-12, -35, 24, 2, '#102c3c');
    // 中缝符文
    P(-2, -48, 4, 10, 'rgba(150,230,255,' + (.18 + .28 * glow).toFixed(2) + ')');
    P(-1, -46, 2, 5, 'rgba(235,252,255,' + (.5 + .4 * glow).toFixed(2) + ')');
    P(-12, -52, 2, 19, '#0b2433');

    // 肩甲：外扩 + 冰棱
    for (const sgn of [-1, 1]) {
      const x0 = sgn < 0 ? -22 : 12;
      B(x0, -53, 10, 11, '#23506c');
      P(sgn < 0 ? -22 : 12, -53, 10, 2, HI);
      tri([sgn < 0 ? -18 : 18, -53, sgn < 0 ? -26 : 26, -53, sgn < 0 ? -22 : 22, -66], ICE);
      tri([sgn < 0 ? -16 : 18, -56, sgn < 0 ? -20 : 22, -56, sgn < 0 ? -18 : 20, -63], ICEB);
      tri([sgn < 0 ? -10 : 20, -53, sgn < 0 ? -16 : 26, -53, sgn < 0 ? -13 : 23, -60], ICE);
    }

    // 头盔：箱形 + 面缝 + 冠
    B(-12, -70, 24, 18, MD);
    P(-12, -70, 24, 2, LT);
    P(-11, -68, 22, 1, HI);
    P(-12, -70, 2, 18, DK); P(10, -70, 2, 18, DK);
    // 面缝暗槽
    P(-9, -63, 18, 8, '#08131c');
    // 冷光眼缝
    const ex = f > 0 ? -6 : -4;
    P(ex, -62, 10, 2, 'rgba(190,240,255,' + (.55 + .4 * glow).toFixed(2) + ')');
    P(ex + (f > 0 ? 5 : 0), -62, 4, 3, ICEB);
    P(ex + (f > 0 ? 6 : 1), -59, 2, 3, ICE);
    P(-7, -58, 14, 1, 'rgba(120,200,235,.25)');
    // 冠：中央薄刃 + 两侧短刺
    tri([-3, -70, 3, -70, 0, -84], ICE);
    tri([-1, -70, 1, -70, 0, -82], ICEB);
    tri([-12, -70, -6, -70, -9, -78], ICE);
    tri([6, -70, 12, -70, 9, -78], ICE);
    // 盔侧霜
    P(-11, -66, 2, 2, 'rgba(200,240,255,.45)');
    P(9, -60, 2, 2, 'rgba(200,240,255,.3)');

    // 手臂：从肩甲连到盾背
    B(f > 0 ? 11 : -19, -47, 8, 12, DK);

    // 冰盾（朝人那侧）：尖顶尖底的六边形，冰面 + 棱线 + 裂纹 + 下垂冰锥
    const scx = f * 23, scy = -30;
    const shieldPath = () => {
      ctx.beginPath();
      ctx.moveTo(X + scx - 9, Y + scy - 16);
      ctx.lineTo(X + scx + 4, Y + scy - 16);
      ctx.lineTo(X + scx + 11, Y + scy - 6);
      ctx.lineTo(X + scx + 9, Y + scy + 8);
      ctx.lineTo(X + scx, Y + scy + 17);
      ctx.lineTo(X + scx - 9, Y + scy + 8);
      ctx.closePath();
    };
    ctx.fillStyle = OUT; shieldPath(); ctx.fill();
    ctx.save();
    shieldPath(); ctx.clip();
    ctx.fillStyle = '#163949';
    ctx.fillRect(X + scx - 14, Y + scy - 20, 28, 40);
    ctx.fillStyle = '#204f68';
    ctx.fillRect(X + scx - 14, Y + scy - 20, 28, 20);
    ctx.fillStyle = 'rgba(143,217,245,.9)';
    ctx.fillRect(X + scx - 13, Y + scy - 14, 26, 14);
    ctx.fillStyle = ICEB;
    ctx.fillRect(X + scx - 11, Y + scy - 14, 5, 14);
    ctx.fillStyle = 'rgba(11,44,62,.5)';
    ctx.fillRect(X + scx + 2, Y + scy - 6, 1, 8);
    ctx.fillRect(X + scx + 3, Y + scy - 3, 6, 1);
    ctx.fillRect(X + scx - 6, Y + scy + 3, 7, 1);
    ctx.fillStyle = 'rgba(230,250,255,.85)';
    ctx.fillRect(X + scx - 2, Y + scy + 1, 4, 4);
    ctx.restore();
    ctx.strokeStyle = 'rgba(190,240,255,.6)'; ctx.lineWidth = 1;
    shieldPath(); ctx.stroke();
    // 下垂冰锥
    tri([scx - 8, scy + 14, scx - 3, scy + 14, scx - 5.5, scy + 24], ICE);
    tri([scx + 2, scy + 14, scx + 7, scy + 14, scx + 4.5, scy + 21], ICE);

    // 冰屑
    for (let i = 0; i < 7; i++) {
      const ph = ((t / 820) + i * .31) % 1;
      if (ph > .62) continue;
      const bx2 = Math.sin(t / 950 + i * 2.1) * 17 + (i - 3) * 6;
      const by2 = -30 - ph * 46;
      ctx.fillStyle = i % 2 ? 'rgba(214,246,255,.85)' : 'rgba(127,208,240,.5)';
      ctx.fillRect(Math.round(X + bx2), Math.round(Y + by2), 2, 2);
    }
    const br = (t / 2400) % 1;
    if (br < .5) {
      ctx.fillStyle = 'rgba(200,240,255,' + (.4 * (1 - br * 2)).toFixed(2) + ')';
      ctx.fillRect(X + f * 9, Y - 58, 2, 2);
      ctx.fillRect(X + f * 12, Y - 55, 2, 2);
    }
    // 出手前摇：面缝与枪头一起发亮
    if (tele) {
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(170,230,255,' + (.16 + .26 * pulse).toFixed(2) + ')';
      ctx.beginPath(); ctx.ellipse(X + f * 3, Y - 59, 18, 10, 0, 0, 6.2832); ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
  function drawPendulum(e) {
    const { sx, sy } = enemyPose(e);
    const ax = (e.ax || e.x) - camera.x, ay = (e.ay || e.y - 38) - camera.y;
    ctx.save();
    // 链
    ctx.strokeStyle = 'rgba(150,148,130,.55)'; ctx.lineWidth = 1.6;
    for (let i = 0; i < 7; i++) {
      const k = i / 7, k2 = (i + 1) / 7;
      ctx.beginPath();
      ctx.moveTo(ax + (sx - ax) * k, ay + (sy - ay) * k);
      ctx.lineTo(ax + (sx - ax) * k2, ay + (sy - ay) * k2);
      ctx.stroke();
    }
    // 摆锤本体：一段钟形
    ctx.fillStyle = '#2a2118';
    ctx.beginPath();
    ctx.moveTo(sx - 15, sy - 18); ctx.lineTo(sx + 15, sy - 18);
    ctx.lineTo(sx + 9, sy); ctx.lineTo(sx - 9, sy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3d3122'; ctx.fillRect(sx - 16, sy - 22, 32, 5);
    const gl = .55 + .45 * Math.sin(performance.now() * .008);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(255,208,120,' + (.5 * gl).toFixed(2) + ')';
    ctx.fillRect(sx - 10, sy - 14, 20, 3);
    ctx.fillStyle = 'rgba(255,190,90,.9)';
    ctx.fillRect(sx - 2, sy - 8, 4, 4);
    ctx.globalCompositeOperation = 'source-over';
    ctx.restore();
  }
  function drawMirror(e) {
    const { sx, sy, f } = enemyPose(e);
    ctx.save();
    ctx.globalAlpha = .82;
    // 竖着一片玻璃：左半是冷光边
    ctx.fillStyle = 'rgba(140,220,245,.14)';
    ctx.fillRect(sx - 12, sy - 52, 24, 52);
    ctx.strokeStyle = 'rgba(190,245,255,.7)'; ctx.lineWidth = 1.4;
    ctx.strokeRect(sx - 12.5, sy - 52.5, 25, 53);
    // 裂纹
    ctx.strokeStyle = 'rgba(220,250,255,.6)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx - 2, sy - 52); ctx.lineTo(sx + 4, sy - 34);
    ctx.lineTo(sx - 3, sy - 22); ctx.lineTo(sx + 2, sy - 4);
    ctx.stroke();
    // 里面的骑士剪影
    ctx.fillStyle = 'rgba(14,32,42,.92)';
    ctx.fillRect(sx - 7, sy - 46, 14, 30);
    ctx.fillRect(sx - 6, sy - 56, 12, 11);
    ctx.fillStyle = 'rgba(190,245,255,.95)';
    ctx.fillRect(sx - 4 + f * 3, sy - 50, 5, 2);
    ctx.restore();
  }

  // 残敌标记是按 e.h 算高度的，新怪美术比碰撞盒高，画的时候临时加高一点
  if (typeof drawStragglers === 'function') {
    const baseStragglers = drawStragglers;
    drawStragglers = function () {
      const lifted = [];
      for (const e of enemies) if (e.k === 'frostbinder' || e.k === 'pendulum' || e.k === 'mirror' || e.k === 'rootbinder') { lifted.push([e, e.h]); e.h += 16; }
      try { baseStragglers(); } finally { for (const p of lifted) p[0].h = p[1]; }
    };
  }

  const baseDrawEnemy = drawEnemy;
  drawEnemy = function (e) {
    if (e.k === 'frostbinder') return drawFrostbinder(e);
    if (e.k === 'pendulum') return drawPendulum(e);
    if (e.k === 'mirror') return drawMirror(e);
    if (e.k === 'rootbinder') return drawRootbinder(e);
    if (e.k === 'sinvow') return drawSinVow(e);
    return baseDrawEnemy(e);
  };

  // ═══════════════════ 二、老 Boss 各多一招 ═══════════════════
  const SIG = {
    warden: { name: '铁誓 · 三柱', cd: 7.5, fire: (e) => {
      for (let i = -1; i <= 1; i++) {
        const x = player.x + i * 120;
        shoot('shock', x, 470, -Math.PI / 2, 300, 16, 0, 'e');
        ringFx(x, 470, 46, '170,220,255', .34, 3);
      }
      shake = Math.max(shake, 2.5);
    } },
    oath: { name: '叛誓 · 剑雨', cd: 7.0, fire: (e) => {
      for (let i = 0; i < 5; i++) {
        const x = player.x + (i - 2) * 62;
        shoot('rift', x, 60, Math.PI / 2, 460, 14, 0, 'e');
        ringFx(x, 90, 26, '255,157,176', .22, 2);
      }
    } },
    golem: { name: '熔核 · 熔环', cd: 8.0, fire: (e) => {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        shoot('meteor', e.x, e.y - 44, a, 250, 15, 0, 'e');
      }
      ringFx(e.x, e.y - 44, 90, '255,176,112', .3, 4); shake = Math.max(shake, 2.2);
    } },
    frostfang: { name: '霜牙 · 冰墙', cd: 6.4, fire: (e) => {
      for (let i = -2; i <= 2; i++) {
        shoot('ice', e.x, e.y - 40, Math.atan2(player.y - 40 - (e.y - 40), player.x - e.x) + i * .13, 380, 13, 0, 'e');
      }
      e.vx = (player.x < e.x ? -1 : 1) * 320;
    } },
    brood: { name: '兽群 · 孵化', cd: 8.5, fire: (e) => {
      for (let i = 0; i < 3; i++) {
        const en = spawnAt('imp', e.x + (i - 1) * 46, e.y, e.pid, 1);
        en.hp = en.maxhp = Math.round(en.maxhp * 1.2);
        kick(en.x, en.y - 20, 8, { c: '#d39bff', sp0: 60, sp1: 200, grav: 60 });
      }
      floatText(e.x, e.y - 110, TR('孵化', 'HATCH'), '#d39bff', 15);
    } },
    ferryman: { name: '摆渡 · 魂潮', cd: 7.0, fire: (e) => {
      const dir = player.x < e.x ? -1 : 1;
      for (let i = 0; i < 6; i++) {
        shoot('spirit', e.x, e.y - 50 + i * 12, dir > 0 ? 0 : Math.PI, 300, 12, 0, 'e');
      }
      shake = Math.max(shake, 2.0);
    } },
    boss: { name: '执刑 · 天罚', cd: 8.0, fire: (e) => {
      for (let i = -1; i <= 1; i++) shoot('meteor', player.x + i * 100, 40, Math.PI / 2, 420, 18, 0, 'e');
      for (let i = 0; i < 6; i++) shoot('shock', e.x, e.y - 50, (i / 6) * Math.PI * 2, 260, 14, 0, 'e');
      shake = Math.max(shake, 3.5);
    } },
    boss2: { name: '君主 · 冰封环', cd: 6.6, fire: (e) => {
      const cx2 = e.x, cy2 = e.y - (e.headUp || 300) + 20;
      for (let i = 0; i < 14; i++) shoot('ice', cx2, cy2, (i / 14) * Math.PI * 2, 300, 17, 0, 'e');
      ringFx(cx2, cy2, 160, '170,220,255', .45, 6); shake = Math.max(shake, 4);
    } },
  };

  function sigTick(dt) {
    for (const e of enemies) {
      if (e.dead) continue;
      const s = SIG[e.k];
      if (!s) continue;
      if (e.sigT === undefined) {
        e.sigT = s.cd * .7;
        if (!T.sigSeen) T.sigSeen = {};
        if (!T.sigSeen[e.k]) {
          T.sigSeen[e.k] = true;
          T.banner = { main: s.name, sub: TR('它把你没见过的招式拿出来了', 'a move you have not seen'), t: 1.8, col: '#ffd0a8' };
        }
      }
      e.sigT -= dt;
      if (e.sigT <= 0) {
        e.sigT = s.cd;
        if (run.phase === 'wave' || run.phase === 'intro') {
          try { s.fire(e); } catch (err) { }
          arcFx(e.x, e.y - 46, 0, 56, Math.PI, { life: .3, c: '255,214,150' });
        }
      }
    }
  }

  // ═══════════════════ 三、隐藏层「原罪」 ═══════════════════
  ENEMY_DEF.sinvow = {
    hp: 1500, speed: 128, reach: 148, dmg: 22, tele: .46, w: 34, h: 66,
    color: '#2a4a52', glow: '#bfe6ff', name: '守誓人 · 原罪',
    shot: { kind: 'shock', speed: 320, dmg: 16, n: 3, spread: .34, range: 999, cd0: 1.3, cd1: 2.1, tele: .46 },
  };

  function sinStart() {
    if (T.inHidden) return;
    T.inHidden = true;
    T.sinT = 0;
    T.sinHp0 = 0;
    enemies.length = 0;
    clearShots();
    run.wave = 0; run.phase = 'wave'; run.t = 0;
    const gy = L().plats[0].y;
    const e = spawnAt('sinvow', clamp(player.x + player.face * 220, 120, ARENA.w - 120), gy, null, 1);
    e.sin = true;
    T.banner = { main: TR('原罪', 'ORIGINAL SIN'), sub: TR('墙上那道缝里，站着一个守誓人', 'something kept its vow behind the wall'), t: 2.6, col: '#e8c8ff' };
    T.sinHp0 = e.maxhp;
    shake = Math.max(shake, 4);
  }

  function sinWin() {
    T.inHidden = false;
    const b = (function () {
      try { return JSON.parse(localStorage.getItem('knight2d.dlc.best') || '{}') || {}; } catch (e) { return {}; }
    })();
    const first = !b.orig;
    b.orig = true;
    try { localStorage.setItem('knight2d.dlc.best', JSON.stringify(b)); } catch (e) { }
    T.banner = { main: TR('原罪之印', 'THE SEAL OF SIN'), sub: first ? TR('往后再爬塔，起手就带誓约 I', 'from now on you start at Vow I') : TR('你已经拿过了', 'already taken'), t: 3.0, col: '#e8c8ff' };
    D.vowAdd(60);
    D.floor(7);
  }

  function sinTick(dt) {
    if (!T.inHidden) {
      // 进入条件：第 6 层，连续五次完美格挡且这一层没掉过血
      if (T.floor === 6 && run.phase === 'wave') {
        if (T._pk === undefined) T._pk = T.perfect;
        if (T._fd === undefined) T._fd = T.floorDamage;
        if (T.floorDamage > T._fd + 0.01) { T.pStreak = 0; T._fd = T.floorDamage; }
        if (T.perfect > T._pk) { T.pStreak = (T.pStreak || 0) + (T.perfect - T._pk); T._pk = T.perfect; }
        if ((T.pStreak || 0) >= 5) { T.pStreak = 0; sinStart(); }
      } else { T.pStreak = 0; T._pk = T.perfect; T._fd = T.floorDamage; }
      return;
    }
    T.sinT += dt;
    // 打赢了：守誓人倒下就算（不看敌人数组，免得塔的波次又塞人进来）
    const sv = enemies.find(e => e.k === 'sinvow');
    if (T.sinT > 1.0 && (!sv || sv.dead)) { sinWin(); return; }
  }

  function drawCrack() {
    if (T.inHidden || T.floor !== 6) return;
    const x = 176 - camera.x, y = L().plats[0].y - camera.y;
    if (x < -60 || x > VW + 60) return;
    const k = Math.min(1, (T.pStreak || 0) / 5);
    ctx.save();
    ctx.strokeStyle = 'rgba(200,170,255,' + (.25 + .5 * k).toFixed(2) + ')';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x - 6, y - 132); ctx.lineTo(x + 4, y - 96);
    ctx.lineTo(x - 5, y - 70); ctx.lineTo(x + 6, y - 34);
    ctx.lineTo(x - 2, y - 2);
    ctx.stroke();
    if (k > 0) {
      ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createLinearGradient(x, y - 132, x, y);
      g.addColorStop(0, 'rgba(200,170,255,0)');
      g.addColorStop(1, 'rgba(220,190,255,' + (.28 * k).toFixed(2) + ')');
      ctx.fillStyle = g; ctx.fillRect(x - 7, y - 132, 14, 132);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (k > 0) {
      ctx.fillStyle = 'rgba(232,208,255,.9)';
      ctx.font = '11px "Microsoft YaHei", system-ui';
      ctx.textAlign = 'center';
      ctx.fillText(TR('墙缝 · ' + Math.floor(k * 5) + '/5', 'CRACK ' + Math.floor(k * 5) + '/5'), x, y - 142);
    }
    ctx.restore();
  }

  // 守誓人（原罪）：用玩家同一套骨架画，冷钢色
  function drawSinVow(e) {
    const sx = e.x - camera.x, sy = e.y - camera.y;
    const f = e.face || -1;
    const t = performance.now() * .004;
    ctx.save();
    ctx.globalAlpha = .96;
    // 脚底光
    ctx.globalCompositeOperation = 'lighter';
    const g0 = ctx.createRadialGradient(sx, sy, 2, sx, sy, 70);
    g0.addColorStop(0, 'rgba(170,225,240,.22)'); g0.addColorStop(1, 'rgba(150,210,235,0)');
    ctx.fillStyle = g0; ctx.fillRect(sx - 70, sy - 30, 140, 56);
    ctx.globalCompositeOperation = 'source-over';
    const walk = e.state === 'walk' ? Math.sin(t * 6) * 3 : 0;
    // 腿
    ctx.fillStyle = '#14222a';
    ctx.fillRect(sx - 9 + walk, sy - 22, 8, 22); ctx.fillRect(sx + 2 - walk, sy - 22, 8, 22);
    // 躯干
    ctx.fillStyle = '#27414b'; ctx.fillRect(sx - 12, sy - 60, 24, 40);
    ctx.fillStyle = '#1b2f38'; ctx.fillRect(sx - 12, sy - 60, 24, 7);
    // 披风
    ctx.fillStyle = 'rgba(12,24,28,.9)';
    ctx.beginPath();
    ctx.moveTo(sx - 12, sy - 58); ctx.lineTo(sx - 22 - f * 3, sy - 12);
    ctx.lineTo(sx - 6, sy - 20); ctx.lineTo(sx, sy - 58); ctx.fill();
    // 头盔
    ctx.fillStyle = '#2f4a54'; ctx.fillRect(sx - 8, sy - 76, 16, 17);
    ctx.fillStyle = '#4a6b76'; ctx.fillRect(sx - 8, sy - 76, 16, 4);
    ctx.fillStyle = 'rgba(190,240,255,.95)'; ctx.fillRect(sx - 3 + f * 4, sy - 68, 7, 3);
    // 剑
    ctx.save();
    ctx.translate(sx + f * 16, sy - 44);
    ctx.scale(f, 1);
    ctx.rotate(-.35 + Math.sin(t * 2) * .05);
    ctx.fillStyle = '#dff2ff'; ctx.fillRect(0, -2, 52, 4);
    ctx.fillStyle = 'rgba(190,230,255,.5)'; ctx.fillRect(0, -1, 52, 1);
    ctx.restore();
    // 盾
    ctx.fillStyle = '#22323a';
    ctx.beginPath(); ctx.ellipse(sx - f * 14, sy - 44, 7, 15, 0, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = 'rgba(190,235,255,.6)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
    // 血条（只在隐藏层，短一条）
    if (e.hp > 0 && !e.dead) {
      const bw = 220, bx = VW / 2 - bw / 2, by = VH - 96;
      ctx.save();
      ctx.fillStyle = 'rgba(6,9,14,.78)'; ctx.fillRect(bx - 3, by - 3, bw + 6, 12);
      ctx.fillStyle = 'rgba(200,170,255,.85)';
      ctx.fillRect(bx, by, bw * Math.max(0, e.hp / e.maxhp), 6);
      ctx.fillStyle = 'rgba(230,215,255,.8)'; ctx.font = '11px "Microsoft YaHei"'; ctx.textAlign = 'center';
      ctx.fillText(TR('原罪', 'ORIGINAL SIN'), VW / 2, by - 8);
      ctx.restore();
    }
  }

  // ═══════════════════ 四、双人 · 第二把剑 ═══════════════════
  const p2 = {
    x: 200, y: 470, vx: 0, vy: 0, face: 1, grounded: true,
    hp: 80, maxhp: 80, invT: 0, atkCD: 0, atkT: 0, dashT: 0, combo: 0, comboT: 0,
    shellUp: false, gLock: 0, dead: false, respawn: 0, coyote: 0, jumpHold: 0, jumpT: 0, cutDone: true,
  };
  function p2Reset() {
    p2.x = clamp(player.x - 46, 60, ARENA.w - 60);
    p2.y = L().plats[0].y;
    p2.vx = p2.vy = 0; p2.hp = p2.maxhp; p2.dead = false; p2.invT = 0; p2.atkCD = 0;
  }
  // 双人：方向键归第二个人（第一人还是 A/D、Space、鼠标）
  // held/tapped 在主程序里是 const，改不了，所以在捕获阶段先截走方向键
  const P2K = new Set();
  const P2ARROW = { ArrowLeft: 1, ArrowRight: 1, ArrowUp: 1, ArrowDown: 1 };
  window.addEventListener('keydown', function (e) {
    if (!(T.on && T.duo) || !P2ARROW[e.code]) return;
    P2K.add(e.code);
    e.stopPropagation(); e.preventDefault();
  }, true);
  window.addEventListener('keyup', function (e) {
    if (P2ARROW[e.code]) P2K.delete(e.code);
    if (T.on && T.duo && P2ARROW[e.code]) { e.stopPropagation(); }
  }, true);

  function p2Tick(dt) {
    if (!T.duo || !T.on) return;
    if (p2.dead) {
      p2.respawn -= dt;
      if (p2.respawn <= 0) { p2Reset(); floatText(p2.x, p2.y - 90, TR('回来了', 'BACK'), '#bfe6ff', 14); }
      return;
    }
    p2.invT = Math.max(0, p2.invT - dt);
    p2.atkCD = Math.max(0, p2.atkCD - dt);
    const mv = (P2K.has('ArrowLeft') || held('Comma') ? -1 : 0) + (P2K.has('ArrowRight') || held('Period') ? 1 : 0);
    if (mv) { p2.vx = mv * 232; p2.face = mv; } else p2.vx *= .78;
    const gy = L().plats[0].y;
    const upHeld = P2K.has('ArrowUp') || held('Slash');
    if ((upHeld && !p2._upHeld || tapped('Slash')) && (p2.grounded || p2.coyote > 0)) { p2.vy = -620; p2.grounded = false; p2.coyote = 0; }
    p2._upHeld = upHeld;
    if (!upHeld && p2.vy < -240) p2.vy = -240;
    p2.vy += 1500 * dt;
    p2.x = clamp(p2.x + p2.vx * dt, 24, ARENA.w - 24);
    p2.y += p2.vy * dt;
    if (p2.y >= gy) { p2.y = gy; p2.vy = 0; p2.grounded = true; p2.coyote = .1; }
    else { p2.grounded = false; p2.coyote = Math.max(0, p2.coyote - dt); }
    // 砍
    if ((tapped('KeyP') || tapped('Slash') || tapped('Enter')) && p2.atkCD <= 0) {
      p2.atkCD = .42; p2.atkT = .22;
      arcFx(p2.x + p2.face * 26, p2.y - 44, p2.face > 0 ? -.3 : Math.PI + .3, 62, .9, { life: .2, c: '190,235,255' });
      let hit = false;
      for (const e of enemies) {
        if (e.dead) continue;
        if (Math.abs(e.x - p2.x) < 92 + (e.w || 20) / 2 && Math.abs(e.y - p2.y) < 84) {
          damageEnemy(e, 12 + T.vow * 2, p2.face * 130, false, true, false);
          hit = true;
        }
      }
      if (hit) { impact(1.4); }
    }
    p2.atkT = Math.max(0, p2.atkT - dt);
    // 挨打：贴身的怪会碰伤他
    for (const e of enemies) {
      if (e.dead || p2.invT > 0) continue;
      if (Math.abs(e.x - p2.x) < 30 + (e.w || 20) / 2 && Math.abs(e.y - p2.y) < 50) {
        p2.hp -= (e.dmg || 10) * .34;
        p2.invT = 1.1;
        p2.vx += Math.sign(p2.x - e.x || 1) * 220;
        floatText(p2.x, p2.y - 96, '-' + Math.round((e.dmg || 10) * .34), '#ff9db0', 13);
        if (p2.hp <= 0) {
          p2.dead = true; p2.respawn = 18;
          ringFx(p2.x, p2.y - 30, 80, '160,220,255', .5, 5);
          floatText(p2.x, p2.y - 110, TR('倒了 · 等一等', 'DOWN'), '#9fd8ff', 15);
        }
        break;
      }
    }
  }
  function drawP2() {
    if (!T.duo || !T.on) return;
    if (p2.dead) {
      // 一地冷光，等复活
      const sx = p2.x - camera.x, sy = p2.y - camera.y;
      ctx.save(); ctx.globalCompositeOperation = 'lighter';
      const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, 44);
      g.addColorStop(0, 'rgba(150,220,255,.20)'); g.addColorStop(1, 'rgba(150,220,255,0)');
      ctx.fillStyle = g; ctx.fillRect(sx - 44, sy - 22, 88, 44);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.globalAlpha = .78;
    const npc = p2;
    drawPlayer(npc);
    ctx.restore();
    // 头顶「Ⅱ」和血条
    const sx = p2.x - camera.x, sy = p2.y - camera.y;
    ctx.save();
    ctx.fillStyle = 'rgba(6,10,16,.7)'; ctx.fillRect(sx - 14, sy - 104, 28, 4);
    ctx.fillStyle = 'rgba(160,220,255,.9)'; ctx.fillRect(sx - 14, sy - 104, 28 * Math.max(0, p2.hp / p2.maxhp), 4);
    ctx.fillStyle = 'rgba(190,235,255,.9)'; ctx.font = '700 10px "Microsoft YaHei"'; ctx.textAlign = 'center';
    ctx.fillText('Ⅱ', sx, sy - 108);
    ctx.restore();
  }

  // ═══════════════════ 五、三十秒一镜到底 ═══════════════════
  T.cine = { on: false, t: 0, dur: 30, dir: 1, done: false };

  function cineHud(v) {
    const el = document.getElementById('hud');
    if (el) el.style.opacity = v ? '0' : '';
  }
  function cineStart(dir, dur) {
    T.cine = { on: true, t: 0, dur: dur || 30, dir: dir || 1 };
    pressed.clear(); vpressed.clear();
    cineHud(true);
  }
  function cineEnd() { T.cine.on = false; T.cine.done = true; cineTap = false; pressed.clear(); vpressed.clear(); cineHud(false); }
  function cineTick(dt) {
    const c = T.cine;
    c.t += dt;
    if (pressed.size > 0 || cineTap || (c.t >= c.dur)) { cineEnd(); return; }
    if (vpressed.size > 0) cineEnd();
  }
  /* 手机上没键盘：点一下屏幕任意位置就跳过。开演 0.6s 内不认，免得"刚点进去就跳过" */
  let cineTap = false;
  (function () {
    const tap = () => { if (T.cine && T.cine.on && T.cine.t > 0.6) cineTap = true; };
    window.addEventListener('pointerdown', tap, true);
    window.addEventListener('touchstart', tap, { capture: true, passive: true });
  })();

  let CG = ctx;
  // 砖墙：给镜头里的石墙用，带勾缝与顶部受光
  function cineBrick(x, y, w, h, bw, bh, base, seam, top) {
    CG.fillStyle = base; CG.fillRect(x, y, w, h);
    CG.strokeStyle = seam; CG.lineWidth = 1;
    let row = 0;
    CG.beginPath();
    for (let ry = y; ry < y + h; ry += bh, row++) {
      CG.moveTo(x, ry + .5); CG.lineTo(x + w, ry + .5);
      const off = (row % 2) * (bw / 2);
      for (let rx = x - off; rx < x + w; rx += bw) { CG.moveTo(rx + .5, ry); CG.lineTo(rx + .5, Math.min(ry + bh, y + h)); }
    }
    CG.stroke();
    if (top) { CG.fillStyle = 'rgba(196,210,232,' + top + ')'; CG.fillRect(x, y, w, 1.3); }
  }

  // 拱：先给路径，后面拿来裁切、描边、算券石
  function cineArchAdd(cx, gy, w, h) {
    CG.moveTo(cx - w / 2, gy);
    CG.lineTo(cx - w / 2, gy - h * .62);
    CG.quadraticCurveTo(cx, gy - h * 1.06, cx + w / 2, gy - h * .62);
    CG.lineTo(cx + w / 2, gy);
    CG.closePath();
  }
  function cineArch(cx, gy, w, h) {
    CG.beginPath();
    cineArchAdd(cx, gy, w, h);
  }
  function archPt(cx, gy, w, h, t) {   // 二次贝塞尔上的点 + 切线角
    const x0 = cx - w / 2, y0 = gy - h * .62, x1 = cx, y1 = gy - h * 1.06, x2 = cx + w / 2, y2 = gy - h * .62;
    const u = 1 - t;
    const px = u * u * x0 + 2 * u * t * x1 + t * t * x2;
    const py = u * u * y0 + 2 * u * t * y1 + t * t * y2;
    const dx = 2 * u * (x1 - x0) + 2 * t * (x2 - x1);
    const dy = 2 * u * (y1 - y0) + 2 * t * (y2 - y1);
    return { x: px, y: py, a: Math.atan2(dy, dx) };
  }

  const CINE_W = 480, CINE_H = 270;   // 480×270：放回 960×540 只放大 2 倍，比原来 320×180（放大 3 倍）细一档，画面看得清是什么
  let cineBuf = null, cineG2 = null;
  function cineCtx() {
    if (!cineBuf) {
      cineBuf = document.createElement('canvas');
      cineBuf.width = CINE_W; cineBuf.height = CINE_H;
      cineG2 = cineBuf.getContext('2d');
    }
    return cineG2;
  }
  function cineDraw() {
    const g = cineCtx();
    const CG0 = CG; CG = g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#000'; g.fillRect(0, 0, CINE_W, CINE_H);
    const caps = [];
    g.save();
    g.scale(CINE_W / VW, CINE_H / VH);
    const c = T.cine;
    const p = clamp(c.t / c.dur, 0, 1);
    const q = c.dir > 0 ? p : 1 - p;
    const en = settings.lang === 'en';
    const tms = performance.now();
    /* 手持呼吸：整幅分镜极轻微起伏（±1.5 世界单位，缩放后约 1.5 显示像素），
       静态的一张画也像有个人端着机器在呼吸，不是死画面 */
    g.translate(Math.sin(tms / 1520) * 1.5 + Math.sin(tms / 640) * .5,
                Math.cos(tms / 1240) * 1.2 + Math.sin(tms / 780) * .4);
    g.save();

    // ══ 一、城外 · 入夜 ══
    const fadeA = clamp((q - 0) / .09, 0, 1) * (1 - clamp((q - .28) / .07, 0, 1));
    if (fadeA > .01) {
      g.globalAlpha = fadeA;
      const ka = clamp(q / .30, 0, 1);
      const pan = 260 * ka;
      const sk = g.createLinearGradient(0, 0, 0, VH);
      sk.addColorStop(0, '#03050b'); sk.addColorStop(.34, '#081020');
      sk.addColorStop(.62, '#0d1622'); sk.addColorStop(1, '#04060c');
      g.fillStyle = sk; g.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 110; i++) {
        const sx2 = (i * 137.5) % VW, sy2 = (i * 79.3) % (VH * .46);
        const tw = .5 + .5 * Math.sin(tms / 900 + i);
        g.fillStyle = 'rgba(212,228,252,' + (.08 + tw * .16).toFixed(3) + ')';
        g.fillRect(sx2, sy2, i % 7 === 0 ? 2 : 1.4, i % 7 === 0 ? 2 : 1.4);
      }
      // 月
      const mx = VW * .80 - pan * .10, my = VH * .17;
      g.globalCompositeOperation = 'lighter';
      const mg = g.createRadialGradient(mx, my, 6, mx, my, 104);
      mg.addColorStop(0, 'rgba(220,234,255,.30)'); mg.addColorStop(.35, 'rgba(198,218,255,.11)');
      mg.addColorStop(1, 'rgba(190,212,255,0)');
      g.fillStyle = mg; g.fillRect(mx - 106, my - 106, 212, 212);
      g.globalCompositeOperation = 'source-over';
      g.save();
      g.beginPath(); g.arc(mx, my, 27, 0, 6.2832); g.clip();
      g.fillStyle = '#dfe8f7'; g.fillRect(mx - 28, my - 28, 56, 56);
      g.fillStyle = 'rgba(158,176,203,.42)';
      g.beginPath(); g.arc(mx - 8, my - 7, 7.5, 0, 6.2832); g.fill();
      g.beginPath(); g.arc(mx + 9, my - 2, 4.4, 0, 6.2832); g.fill();
      g.beginPath(); g.arc(mx + 2, my + 10, 5.6, 0, 6.2832); g.fill();
      g.fillStyle = 'rgba(120,140,170,.30)';
      g.beginPath(); g.arc(mx - 12, my + 8, 2.4, 0, 6.2832); g.fill();
      const sh = g.createLinearGradient(mx - 27, my - 27, mx + 27, my + 27);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(4,8,16,.62)');
      g.fillStyle = sh; g.fillRect(mx - 28, my - 28, 56, 56);
      g.restore();
      // 远塔
      g.fillStyle = '#070b12';
      for (const [tx, tw2, th] of [[54, 40, .30], [176, 30, .24], [286, 26, .20]]) {
        const bx = tx - pan * .22;
        g.fillRect(bx, VH * .30, tw2, VH * th);
        g.beginPath(); g.moveTo(bx - 7, VH * .30); g.lineTo(bx + tw2 / 2, VH * .30 - 34); g.lineTo(bx + tw2 + 7, VH * .30); g.fill();
      }
      g.fillStyle = 'rgba(255,196,120,.30)';
      g.fillRect(64 - pan * .22, VH * .36, 2, 3); g.fillRect(186 - pan * .22, VH * .33, 2, 3);
      // 城墙
      const wallY = VH * .34, wallB = VH * .84;
      cineBrick(0, wallY, VW, wallB - wallY, 68, 23, '#151c27', 'rgba(5,8,14,.6)', .10);
      // 墙面斑驳：整行整块砖的明暗，不画成贴片
      g.save(); g.beginPath(); g.rect(0, wallY, VW, wallB - wallY); g.clip();
      const rows = 9, rh = (wallB - wallY) / rows;
      for (let r = 0; r < rows; r++) {
        const ry = wallY + r * rh;
        for (let c = 0; c < 10; c++) {
          const n = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
          const f = n - Math.floor(n);
          if (f > .72) {
            g.fillStyle = 'rgba(2,4,8,' + (.05 + (f - .72) * .35).toFixed(3) + ')';
            g.fillRect(c * 96 + (r % 2) * 48, ry, 96, rh);
          } else if (f < .12) {
            g.fillStyle = 'rgba(150,172,200,' + (.03 + (.12 - f) * .5).toFixed(3) + ')';
            g.fillRect(c * 96 + (r % 2) * 48, ry, 96, rh);
          }
        }
      }
      g.restore();
      const wl = g.createLinearGradient(0, wallY, VW * .9, wallB);
      wl.addColorStop(0, 'rgba(120,150,190,.10)'); wl.addColorStop(.55, 'rgba(90,115,150,.03)'); wl.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = wl; g.fillRect(0, wallY, VW, wallB - wallY);
      // 墙基：一层更大的石
      cineBrick(0, wallB - 30, VW, 30, 108, 30, '#1a222e', 'rgba(4,6,10,.75)', .12);
      // 城垛
      for (let bx = 0; bx < VW; bx += 58) {
        g.fillStyle = '#1b232f'; g.fillRect(bx, wallY - 19, 34, 19);
        g.fillStyle = 'rgba(150,172,200,.12)'; g.fillRect(bx, wallY - 19, 34, 1.5);
      }
      // 城门
      const gw = 120 + 236 * ka, gh = 152 + 226 * ka;
      const gx = VW * .52 - pan * .5, gyB = wallB;
      g.save();
      cineArch(gx, gyB, gw, gh); g.clip();
      const inG = g.createLinearGradient(0, gyB - gh, 0, gyB);
      inG.addColorStop(0, '#05070c'); inG.addColorStop(.5, '#100d09'); inG.addColorStop(1, '#3a2616');
      g.fillStyle = inG; g.fillRect(gx - gw, gyB - gh * 1.1, gw * 2, gh * 1.2);
      // 门里往上走的石阶（露三级）
      for (let i = 0; i < 4; i++) {
        const sy = gyB - 8 - i * (gh * .052);
        g.fillStyle = 'rgba(255,206,150,' + (.10 - i * .015).toFixed(3) + ')';
        g.fillRect(gx - gw * .21, sy, gw * .42, 2.5);
        g.fillStyle = 'rgba(0,0,0,.25)';
        g.fillRect(gx - gw * .21, sy + 2.5, gw * .42, 3);
      }
      const fl = g.createRadialGradient(gx, gyB - gh * .05, 4, gx, gyB - gh * .05, gw * .60);
      fl.addColorStop(0, 'rgba(255,182,100,.38)'); fl.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = fl; g.fillRect(gx - gw, gyB - gh, gw * 2, gh);
      // 两扇木门（左扇半掩）
      const lw = gw * .40, th = gh * .72;
      g.fillStyle = '#241a13'; g.fillRect(gx - gw / 2 + 2, gyB - th, lw, th);
      g.strokeStyle = 'rgba(9,6,4,.9)'; g.lineWidth = 1;
      for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(gx - gw / 2 + 2 + lw * i / 5, gyB - th); g.lineTo(gx - gw / 2 + 2 + lw * i / 5, gyB); g.stroke(); }
      g.fillStyle = 'rgba(255,190,120,.06)'; g.fillRect(gx - gw / 2 + 2, gyB - th, lw, 3);
      g.fillStyle = '#1b1310'; g.fillRect(gx + gw / 2 - lw * .32, gyB - th, lw * .32, th);
      g.strokeStyle = 'rgba(9,6,4,.9)';
      for (let i = 1; i < 3; i++) { const px = gx + gw / 2 - lw * .32 + lw * .32 * i / 3; g.beginPath(); g.moveTo(px, gyB - th); g.lineTo(px, gyB); g.stroke(); }
      g.fillStyle = 'rgba(74,76,82,.5)';
      for (const yy of [.16, .50, .84]) {
        g.fillRect(gx - gw / 2 + 2, gyB - th + th * yy, lw, 3);
        g.fillRect(gx + gw / 2 - lw * .32, gyB - th + th * yy, lw * .32, 3);
      }
      g.restore();
      // 券石
      const nV = 11;
      for (let i = 0; i < nV; i++) {
        const t0 = i / nV, t1 = (i + 1) / nV;
        const p0 = archPt(gx, gyB, gw, gh, (t0 + t1) / 2);
        g.save(); g.translate(p0.x, p0.y); g.rotate(p0.a);
        const seg = (Math.PI * gw * .52) / nV;
        g.fillStyle = i % 2 ? '#2b3340' : '#242c38';
        g.fillRect(-seg * .44, -4, seg * .88, 15);
        g.fillStyle = 'rgba(168,184,208,.16)'; g.fillRect(-seg * .44, -4, seg * .88, 1.2);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-seg * .44, 10, seg * .88, 1);
        g.restore();
      }
      g.fillStyle = '#1e252f';
      g.fillRect(gx - gw / 2 - 9, gyB - gh * .64, 9, gh * .64);
      g.fillRect(gx + gw / 2, gyB - gh * .64, 9, gh * .64);
      // 火把
      for (const sgn of [-1, 1]) {
        const fx = gx + sgn * (gw / 2 + 30), fy = gyB - gh * .46;
        const fl2 = .84 + .16 * Math.sin(tms / 88 + sgn);
        g.fillStyle = '#241c15'; g.fillRect(fx - 2, fy, 4, 24);
        g.fillStyle = '#3a2c20'; g.fillRect(fx - 4, fy - 3, 8, 4);
        g.globalCompositeOperation = 'lighter';
        const fg2 = g.createRadialGradient(fx, fy - 6, 2, fx, fy - 6, 62 * fl2);
        fg2.addColorStop(0, 'rgba(255,196,110,.50)'); fg2.addColorStop(1, 'rgba(255,150,60,0)');
        g.fillStyle = fg2; g.fillRect(fx - 64, fy - 70, 128, 128);
        g.fillStyle = 'rgba(255,236,186,' + (.92 * fl2).toFixed(2) + ')';
        g.beginPath(); g.moveTo(fx - 3.4, fy - 3); g.quadraticCurveTo(fx, fy - 20 * fl2, fx + 3.4, fy - 3); g.fill();
        g.fillStyle = 'rgba(255,176,80,.7)';
        g.beginPath(); g.moveTo(fx - 2, fy - 3); g.quadraticCurveTo(fx, fy - 12 * fl2, fx + 2, fy - 3); g.fill();
        g.globalCompositeOperation = 'source-over';
      }
      // 石板路：越近越暗，缝越疏
      const ry0 = wallB;
      const rg = g.createLinearGradient(0, ry0, 0, VH);
      rg.addColorStop(0, '#131a24'); rg.addColorStop(.3, '#0b1119'); rg.addColorStop(1, '#04060a');
      g.fillStyle = rg; g.fillRect(0, ry0, VW, VH - ry0);
      let yy = ry0 + 7, gap = 4.5;
      while (yy < VH) {
        g.strokeStyle = 'rgba(132,152,182,.11)'; g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, yy + .5); g.lineTo(VW, yy + .5); g.stroke();
        yy += gap; gap *= 1.30;
      }
      for (let i = -13; i <= 13; i++) {
        if (i === 0) continue;
        const bx = gx + i * (gw * .105), ex = gx + i * (gw * .105) * 3.6;
        g.strokeStyle = 'rgba(132,152,182,.075)';
        g.beginPath(); g.moveTo(bx, ry0); g.lineTo(ex, VH); g.stroke();
      }
      g.globalCompositeOperation = 'lighter';
      const pool = g.createRadialGradient(gx, ry0 + 14, 6, gx, ry0 + 14, gw * .92);
      pool.addColorStop(0, 'rgba(255,178,96,.20)'); pool.addColorStop(1, 'rgba(255,150,60,0)');
      g.fillStyle = pool; g.fillRect(gx - gw, ry0 - 30, gw * 2, (VH - ry0) + 60);
      g.globalCompositeOperation = 'source-over';
      const fog = g.createLinearGradient(0, wallB - 54, 0, wallB + 34);
      fog.addColorStop(0, 'rgba(120,140,170,0)'); fog.addColorStop(.5, 'rgba(120,140,170,.05)'); fog.addColorStop(1, 'rgba(120,140,170,0)');
      g.fillStyle = fog; g.fillRect(0, wallB - 54, VW, 88);
      caps.push({ t: en ? 'THE CITY GATE · NIGHT' : '城门外 · 入夜', y: VH - 58 });
    }

    // ══ 二、城门洞：一条石拱甬道，一圈圈往里收 ══
    const fadeB = clamp((q - .26) / .07, 0, 1) * (1 - clamp((q - .58) / .07, 0, 1));
    if (fadeB > .01) {
      g.globalAlpha = fadeB;
      g.fillStyle = '#0a0c10'; g.fillRect(0, 0, VW, VH);
      const kb = clamp((q - .26) / .32, 0, 1);
      const VP = { x: VW / 2, y: VH * .50 };
      const n = 8;
      const rings = [];
      for (let i = 0; i < n; i++) {
        const d = 1.12 + i * .34 - kb * 1.00;
        rings.push({ d: Math.max(.55, d), i: i });
      }
      // 由远到近：先铺尽头的洞，再一圈圈铺石环带（evenodd 只填环）
      const far = rings[n - 1];
      const farW = 620 / far.d, farH = 560 / far.d, farY = VP.y + 250 / far.d;
      const da = g.createLinearGradient(0, farY - farH, 0, farY);
      da.addColorStop(0, '#14110c'); da.addColorStop(.62, '#1d1811'); da.addColorStop(1, '#241c13');
      g.fillStyle = da;
      cineArch(VP.x, farY, farW, farH); g.fill();
      // 洞里：上面漏下来的一道光 + 几级看不见尽头的台阶
      g.save();
      cineArch(VP.x, farY, farW, farH); g.clip();
      g.globalCompositeOperation = 'lighter';
      const glow = g.createRadialGradient(VP.x, farY - farH * .78, 2, VP.x, farY - farH * .78, farW * .95);
      glow.addColorStop(0, 'rgba(255,206,140,.30)'); glow.addColorStop(.45, 'rgba(255,180,100,.10)'); glow.addColorStop(1, 'rgba(255,160,80,0)');
      g.fillStyle = glow; g.fillRect(VP.x - farW, farY - farH * 1.3, farW * 2, farH * 1.6);
      g.globalCompositeOperation = 'source-over';
      // 台阶：一级级往上收窄，踏面吃光、竖面沉黑（原来画成横条像铁栅）
      for (let i = 0; i < 6; i++) {
        const ww = farW * (.78 - i * .095);
        const hh = farH * .085;
        const sy2 = farY - 6 - i * hh * 1.45;
        g.fillStyle = '#0a0806';
        g.fillRect(VP.x - ww / 2, sy2 - hh, ww, hh);
        g.fillStyle = 'rgba(255,198,134,' + (.16 - i * .02).toFixed(3) + ')';
        g.fillRect(VP.x - ww / 2, sy2 - hh, ww, 1.6);
      }
      // 洞口四角压暗，别让它是块平板
      const eg = g.createLinearGradient(0, farY - farH, 0, farY);
      eg.addColorStop(0, 'rgba(0,0,0,.55)'); eg.addColorStop(.45, 'rgba(0,0,0,.05)'); eg.addColorStop(1, 'rgba(0,0,0,.42)');
      g.fillStyle = eg; g.fillRect(VP.x - farW, farY - farH * 1.2, farW * 2, farH * 1.4);
      g.restore();
      for (let j = n - 2; j >= 0; j--) {
        const a1 = rings[j], a2 = rings[j + 1];
        const w1 = 620 / a1.d, h1 = 560 / a1.d, y1 = VP.y + 250 / a1.d;
        const w2 = 620 / a2.d, h2 = 560 / a2.d, y2 = VP.y + 250 / a2.d;
        const t = j / (n - 1);              // 0 近 → 1 远
        const v = Math.round(11 + 24 * t);
        g.beginPath();
        cineArchAdd(VP.x, y1, w1, h1); cineArchAdd(VP.x, y2, w2, h2);
        g.fillStyle = 'rgb(' + (v + 5) + ',' + (v + 6) + ',' + (v + 9) + ')';
        g.fill('evenodd');
        // 环上的石缝：径向砖缝
        g.save();
        g.beginPath();
        cineArchAdd(VP.x, y1, w1, h1); cineArchAdd(VP.x, y2, w2, h2);
        g.clip('evenodd');
        g.strokeStyle = 'rgba(4,5,8,.55)'; g.lineWidth = 1;
        const nSeg = 9;
        for (let k = 0; k <= nSeg; k++) {
          const tt = k / nSeg;
          const pA = archPt(VP.x, y1, w1, h1, tt), pB = archPt(VP.x, y2, w2, h2, tt);
          g.beginPath(); g.moveTo(pA.x, pA.y); g.lineTo(pB.x, pB.y); g.stroke();
        }
        // 立壁上的横缝
        for (const sgn of [-1, 1]) {
          let yy2 = y1 - h1 * .62;
          let step = (y1 - (y1 - h1 * .62)) / 4;
          for (let k = 0; k < 4; k++) {
            const ry = y1 - k * (h1 * .62 / 4);
            g.beginPath();
            g.moveTo(VP.x + sgn * w1 / 2, ry);
            g.lineTo(VP.x + sgn * w2 / 2, ry + (y2 - y1) * 0);
            g.stroke();
          }
        }
        // 环的内沿受光
        g.globalCompositeOperation = 'lighter';
        g.strokeStyle = 'rgba(255,206,150,' + (.05 + .10 * (1 - t)).toFixed(3) + ')';
        g.lineWidth = 1.6;
        cineArch(VP.x, y2, w2, h2); g.stroke();
        g.globalCompositeOperation = 'source-over';
        // 拱顶楔石（裁在环带里）
        const pm = archPt(VP.x, y1, w1, h1, .5);
        const pm2 = archPt(VP.x, y2, w2, h2, .5);
        g.fillStyle = 'rgba(' + Math.round(52 + 40 * t) + ',' + Math.round(50 + 38 * t) + ',' + Math.round(47 + 34 * t) + ',.38)';
        g.beginPath();
        g.moveTo(pm.x - w1 * .030, pm.y - h1 * .006); g.lineTo(pm.x + w1 * .030, pm.y - h1 * .006);
        g.lineTo(pm2.x + w2 * .030, pm2.y - h2 * .006); g.lineTo(pm2.x - w2 * .030, pm2.y - h2 * .006);
        g.closePath(); g.fill();
        g.restore();
      }
      // 地面：一层被门洞照亮的地
      const fd = g.createLinearGradient(0, VH * .74, 0, VH);
      fd.addColorStop(0, 'rgba(60,44,30,0)'); fd.addColorStop(1, 'rgba(96,68,40,.22)');
      g.fillStyle = fd; g.fillRect(0, VH * .74, VW, VH * .26);
      // 两壁壁灯
      for (const sgn of [-1, 1]) {
        const lx = VW / 2 + sgn * (150 + kb * 220), ly = VH * .44;
        g.globalCompositeOperation = 'lighter';
        const lg = g.createRadialGradient(lx, ly, 1, lx, ly, 74);
        lg.addColorStop(0, 'rgba(255,190,110,.34)'); lg.addColorStop(1, 'rgba(255,150,70,0)');
        g.fillStyle = lg; g.fillRect(lx - 76, ly - 76, 152, 152);
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = 'rgba(255,214,150,.72)'; g.fillRect(lx - 3, ly - 4, 6, 8);
        g.fillStyle = 'rgba(32,26,20,.9)'; g.fillRect(lx - 5, ly + 4, 10, 3);
      }
      // 浮尘
      for (let i = 0; i < 44; i++) {
        const dx2 = (i * 211 + tms * .012 * (1 + i % 3)) % VW;
        const dy2 = (i * 97 + Math.sin(tms / 1600 + i) * 26 + VH * .46) % VH;
        g.fillStyle = 'rgba(228,218,200,' + (.04 + (i % 4) * .028).toFixed(2) + ')';
        g.fillRect(dx2, dy2, 1.6, 1.6);
      }
      const vg = g.createRadialGradient(VW / 2, VH * .52, VH * .30, VW / 2, VH * .52, VH * .95);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)');
      g.fillStyle = vg; g.fillRect(0, 0, VW, VH);
      caps.push({ t: en ? 'INSIDE THE GATE' : '门洞 · 一路往里', y: VH - 58 });
    }

    // ══ 三、石阶一路往上 ══
    const fadeC = clamp((q - .56) / .07, 0, 1) * (1 - clamp((q - .88) / .06, 0, 1));
    if (fadeC > .01) {
      g.globalAlpha = fadeC;
      g.fillStyle = '#04060b'; g.fillRect(0, 0, VW, VH);
      const kc = clamp((q - .56) / .32, 0, 1);
      const cx3 = VW / 2;
      const scroll = kc * 6.2;
      const VP = { x: cx3, y: VH * .30 };
      // 顶上漏下来的光：软，不能是硬边梯形
      g.globalCompositeOperation = 'lighter';
      const shaft = g.createRadialGradient(cx3, -VH * .18, 20, cx3, -VH * .18, VH * 1.28);
      shaft.addColorStop(0, 'rgba(255,208,146,.22)'); shaft.addColorStop(.45, 'rgba(255,190,120,.09)'); shaft.addColorStop(1, 'rgba(255,180,110,0)');
      g.fillStyle = shaft; g.fillRect(0, 0, VW, VH);
      const poolTop = g.createLinearGradient(0, VP.y, 0, VH);
      poolTop.addColorStop(0, 'rgba(255,196,124,.10)'); poolTop.addColorStop(1, 'rgba(255,180,110,0)');
      g.fillStyle = poolTop; g.fillRect(cx3 - 300, VP.y, 600, VH - VP.y);
      g.globalCompositeOperation = 'source-over';
      // 两侧墙
      for (const sgn of [-1, 1]) {
        g.save();
        g.beginPath();
        g.moveTo(VP.x, VP.y);
        g.lineTo(sgn > 0 ? VW : 0, VH);
        g.lineTo(sgn > 0 ? VW : 0, VH * .16);
        g.closePath(); g.clip();
        cineBrick(sgn > 0 ? VP.x : 0, VP.y * .6, VW / 2, VH, 54, 26, sgn > 0 ? '#0c1119' : '#0a0e15', 'rgba(4,6,10,.75)', .05);
        g.restore();
      }
      // 台阶
      for (let j = 11; j >= 0; j--) {
        const t = (j + scroll) / 12;
        if (t < -.15 || t > 1.2) continue;
        const tt = clamp(t, 0, 1.2);
        const y = VP.y + Math.pow(tt, 2.1) * (VH - VP.y) * .96;
        const w = 90 + Math.pow(tt, 1.5) * 760;
        const riser = 5 + Math.pow(tt, 1.6) * 26;
        const g2 = g.createLinearGradient(0, y - riser, 0, y);
        g2.addColorStop(0, '#1c2432'); g2.addColorStop(1, '#0d131d');
        g.fillStyle = g2;
        g.beginPath();
        g.moveTo(cx3 - w / 2, y);
        g.lineTo(cx3 + w / 2, y);
        g.lineTo(cx3 + w * .46, y - riser);
        g.lineTo(cx3 - w * .46, y - riser);
        g.closePath(); g.fill();
        g.fillStyle = 'rgba(196,212,236,' + (.17 - tt * .06).toFixed(3) + ')';
        g.fillRect(cx3 - w / 2, y - 1.4, w, 1.4);
        g.fillStyle = '#070b12';
        g.fillRect(cx3 - w / 2, y, w, riser * .55);
      }
      // 两侧火把
      for (const sgn of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const tt = .30 + i * .34 + kc * .10;
          if (tt > 1.05) continue;
          const y = VP.y + Math.pow(tt, 2.1) * (VH - VP.y) * .96 - (24 + tt * 96);
          const x = cx3 + sgn * (64 + Math.pow(tt, 1.5) * 300);
          const fl3 = .8 + .2 * Math.sin(tms / 95 + i + sgn);
          g.fillStyle = '#241c15'; g.fillRect(x - 1.5, y, 3, 16);
          g.globalCompositeOperation = 'lighter';
          const tg = g.createRadialGradient(x, y - 4, 1, x, y - 4, 52 * fl3);
          tg.addColorStop(0, 'rgba(255,190,110,.42)'); tg.addColorStop(1, 'rgba(255,150,60,0)');
          g.fillStyle = tg; g.fillRect(x - 54, y - 58, 108, 108);
          g.fillStyle = 'rgba(255,232,180,' + (.9 * fl3).toFixed(2) + ')';
          g.beginPath(); g.moveTo(x - 2.4, y - 2); g.quadraticCurveTo(x, y - 15 * fl3, x + 2.4, y - 2); g.fill();
          g.globalCompositeOperation = 'source-over';
        }
      }
      // 头顶拱肋
      g.strokeStyle = 'rgba(122,128,138,.22)'; g.lineWidth = 6;
      for (let i = 0; i < 3; i++) {
        const tt = .18 + i * .30 + kc * .10;
        if (tt > 1) continue;
        const y = VP.y + Math.pow(tt, 2.1) * (VH - VP.y) * .96;
        const w = 120 + Math.pow(tt, 1.5) * 700;
        g.beginPath(); g.moveTo(cx3 - w / 2, y - 10); g.quadraticCurveTo(cx3, y - 84 - tt * 86, cx3 + w / 2, y - 10); g.stroke();
      }
      // 顶上压暗一层，别让漏光变成一块"棕色的天"
      const topD = g.createLinearGradient(0, 0, 0, VH * .34);
      topD.addColorStop(0, 'rgba(4,6,11,.72)'); topD.addColorStop(.55, 'rgba(4,6,11,.28)'); topD.addColorStop(1, 'rgba(4,6,11,0)');
      g.fillStyle = topD; g.fillRect(0, 0, VW, VH * .34);
      caps.push({ t: en ? 'UP THE STAIR' : '石阶还在往上', y: VH * .14 });
    }

    // ══ 四、门在身后合上 ══
    const fadeD = clamp((q - .84) / .07, 0, 1);
    if (fadeD > .01) {
      g.globalAlpha = fadeD;
      g.fillStyle = '#03050a'; g.fillRect(0, 0, VW, VH);
      const kd = clamp((q - .84) / .16, 0, 1);
      const gap = 210 * (1 - kd);
      // 门缝的光先打在两扇门上
      if (gap > 3) {
        g.globalCompositeOperation = 'lighter';
        const lg = g.createLinearGradient(0, 0, 0, VH);
        lg.addColorStop(0, 'rgba(255,200,130,.26)'); lg.addColorStop(.55, 'rgba(255,190,120,.16)'); lg.addColorStop(1, 'rgba(255,170,100,0)');
        g.fillStyle = lg; g.fillRect(VW / 2 - gap, 0, gap * 2, VH);
        // 门板被缝光扫到的一片
        for (const sgn of [-1, 1]) {
          const ex = VW / 2 + sgn * gap;
          const ng = g.createLinearGradient(ex, 0, ex + sgn * 240, 0);
          ng.addColorStop(0, 'rgba(255,196,124,.22)'); ng.addColorStop(1, 'rgba(255,190,120,0)');
          g.fillStyle = ng; g.fillRect(sgn < 0 ? ex - 240 : ex, 0, 240, VH);
        }
        g.globalCompositeOperation = 'source-over';
      }
      // 两扇门板
      for (const sgn of [-1, 1]) {
        const x0 = sgn < 0 ? 0 : VW / 2 + gap;
        const w = VW / 2 - gap;
        const pg = g.createLinearGradient(0, 0, 0, VH);
        pg.addColorStop(0, '#2c2319'); pg.addColorStop(.55, '#221a12'); pg.addColorStop(1, '#171209');
        g.fillStyle = pg; g.fillRect(x0, 0, w, VH);
        // 板缝 + 每块板受光
        for (let i = 0; i < 8; i++) {
          const px = x0 + w * i / 8;
          g.fillStyle = 'rgba(10,7,4,.75)';
          g.fillRect(px, 0, 1.6, VH);
          g.fillStyle = 'rgba(168,132,88,.055)';
          g.fillRect(px + 1.6, 0, w / 8 - 1.6, VH);
        }
        // 木纹
        g.strokeStyle = 'rgba(126,96,62,.10)'; g.lineWidth = 1;
        for (let i = 0; i < 14; i++) {
          const gy2 = (i * 97) % VH;
          g.beginPath();
          g.moveTo(x0 + 4, gy2);
          g.bezierCurveTo(x0 + w * .35, gy2 + 6, x0 + w * .7, gy2 - 5, x0 + w - 4, gy2 + 3);
          g.stroke();
        }
        // 铁箍
        for (const yy of [VH * .18, VH * .46, VH * .74]) {
          g.fillStyle = 'rgba(58,60,66,.92)';
          g.fillRect(x0, yy, w, 6);
          g.fillStyle = 'rgba(168,170,176,.26)'; g.fillRect(x0, yy, w, 1.4);
          g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(x0, yy + 5, w, 1);
          // 铆钉
          g.fillStyle = 'rgba(130,132,138,.35)';
          for (let i = 0; i < 9; i++) g.fillRect(x0 + w * (i + .5) / 9 - 1.4, yy + 2, 2.8, 2.8);
        }
        // 门轴
        g.fillStyle = 'rgba(34,36,40,.95)';
        const hx = sgn < 0 ? w - 12 : x0 + 4;
        for (const yy of [VH * .22, VH * .50, VH * .78]) {
          g.fillRect(hx, yy, 8, 26);
          g.fillStyle = 'rgba(150,150,156,.18)'; g.fillRect(hx, yy, 1.4, 26);
          g.fillStyle = 'rgba(34,36,40,.95)';
        }
      }
      if (gap > 3) {
        g.fillStyle = 'rgba(255,196,120,.26)';
        g.fillRect(VW / 2 - gap - 2, 0, 2, VH);
        g.fillRect(VW / 2 + gap, 0, 2, VH);
      }
      if (kd > .9) {
        const la = clamp((kd - .9) / .1, 0, 1);
        g.globalCompositeOperation = 'lighter';
        const ug = g.createLinearGradient(0, VH * .86, 0, VH);
        ug.addColorStop(0, 'rgba(255,190,118,0)');
        ug.addColorStop(1, 'rgba(255,190,118,' + (.18 * la).toFixed(3) + ')');
        g.fillStyle = ug; g.fillRect(VW * .18, VH * .86, VW * .64, VH * .14);
        g.globalCompositeOperation = 'source-over';
        g.fillStyle = 'rgba(255,206,148,' + (.34 * la).toFixed(3) + ')';
        g.fillRect(VW * .18, VH - 3, VW * .64, 2);
      }
      if (kd > .88) {
        g.fillStyle = 'rgba(232,220,196,' + Math.min(1, (kd - .88) * 8).toFixed(2) + ')';
        g.font = '700 21px "Microsoft YaHei"'; g.textAlign = 'center';
        g.fillText(en ? 'the door closes behind you' : '门在你身后合上了', VW / 2, VH * .52);
      }
    }
    g.restore();
    /* ── 后处理：只留一圈很淡的暗角 ──
       上一版撒的胶片颗粒放大后变成一块块大像素，把画面糊住了 —— 去掉。
       暗角按缓冲尺寸算，以后改分辨率也不会错位。 */
    const vg = g.createRadialGradient(CINE_W * .5, CINE_H * .5, CINE_W * .16, CINE_W * .5, CINE_H * .5, CINE_W * .72);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(.66, 'rgba(0,0,0,.07)');
    vg.addColorStop(1, 'rgba(0,0,0,.40)');
    g.fillStyle = vg; g.fillRect(0, 0, CINE_W, CINE_H);
    CG = CG0;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = 1;
    ctx.drawImage(cineBuf, 0, 0, VW, VH);
    ctx.restore();
    // —— 整分辨率：字和遮幅不跟着像素化
    if (caps.length) {
      ctx.save();
      ctx.fillStyle = 'rgba(236,226,204,.9)';
      ctx.font = '13px "Microsoft YaHei"'; ctx.textAlign = 'center';
      const cp = caps[caps.length - 1];
      ctx.fillText(cp.t, VW / 2, cp.y);
      ctx.restore();
    }
    ctx.save();
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, 46); ctx.fillRect(0, VH - 46, VW, 46);
    const fadeP = Math.min(1, c.t / .8, (c.dur - c.t) / .8);
    if (fadeP < 1) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - fadeP).toFixed(2) + ')'; ctx.fillRect(0, 0, VW, VH); }
    if (c.t > .8) {
      ctx.globalAlpha = .45 + .28 * Math.sin(tms / 420);
      ctx.fillStyle = '#cfd8e4'; ctx.font = '12px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(settings.lang === 'en' ? 'tap or press any key to skip' : '点一下屏幕（或按任意键）跳过', VW - 22, VH - 20);
    }
    ctx.restore();
  }



  // ═══════════════════ 五·五 霜冠化：塔的前 3 层整片换掉 ═══════════════════
  // 只在塔里生效（自由模式不受影响）。雪、垂冰、冰柱、冷雾 + 冰缚行者提前出现，
  // 目的是一进门就能看出"这是买过的版本"，而不是同一张图换了个名字。
  const frostOn = () => T.on && T.floor >= 1 && T.floor <= 3;
  // 冷度：越往上越淡，避免第 3 层一过就突然变回原样
  const frostAmt = () => {
    if (!T.on) return 0;
    const f = T.floor;
    // v0.8：冰层的塔段（霜蚀回廊 9 / 残响核心 12 一带）也整片换成冰，之前只有前 5 层有雪
    if (f >= 8 && f <= 10) return .92;
    if (f === 11 || f === 12) return .72;
    return f <= 2 ? 1 : f === 3 ? .78 : f === 4 ? .52 : f === 5 ? .3 : 0;
  };

  // 背景冰柱：一串高度不一的冰棱 + 冻住的瀑布，压在地形后面
  const PILLARS = [96, 300, 520, 742, 962, 1180, 1390];
  const FALLS = [{ x: 210, w: 74 }, { x: 680, w: 96 }, { x: 1120, w: 62 }];
  function frostBack() {
    const amt = frostAmt(); if (!amt) return;
    const t = performance.now();
    ctx.save(); ctx.globalAlpha = amt;
    // 冻住的瀑布：从顶上垂下来的冰壁
    for (let i = 0; i < FALLS.length; i++) {
      const F = FALLS[i];
      const sx = Math.round(F.x - camera.x * .78);
      if (sx < -140 || sx > VW + 140) continue;
      const g = ctx.createLinearGradient(0, FLOOR - 300, 0, FLOOR);
      g.addColorStop(0, 'rgba(150,220,245,.16)');
      g.addColorStop(.55, 'rgba(120,190,225,.10)');
      g.addColorStop(1, 'rgba(90,150,195,.03)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, FLOOR - 300, F.w, 300);
      // 冰壁里的竖棱
      ctx.fillStyle = 'rgba(200,240,255,.10)';
      for (let k = 8; k < F.w; k += 13) ctx.fillRect(sx + k, FLOOR - 300 + (k % 40), 2, 300 - (k % 40));
      // 顶部的冰凌
      ctx.fillStyle = 'rgba(214,246,255,.35)';
      for (let k = 4; k < F.w; k += 11) ctx.fillRect(sx + k, FLOOR - 300, 3, 6 + (k % 9));
      // 底部积冰
      ctx.fillStyle = 'rgba(190,235,255,.14)';
      ctx.fillRect(sx - 4, FLOOR - 20, F.w + 8, 20);
    }
    // 冰柱
    for (let i = 0; i < PILLARS.length; i++) {
      const wx = PILLARS[i] + Math.sin(i * 2.3) * 22;
      const sx = Math.round(wx - camera.x * .86);
      if (sx < -60 || sx > VW + 60) continue;
      const hgt = 170 + ((i * 37) % 110);
      const top = FLOOR - hgt;
      ctx.fillStyle = 'rgba(72,126,158,.55)';
      ctx.beginPath();
      ctx.moveTo(sx - 11, FLOOR); ctx.lineTo(sx - 6, top + 26);
      ctx.lineTo(sx, top); ctx.lineTo(sx + 6, top + 24); ctx.lineTo(sx + 11, FLOOR);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(160,225,248,.5)';
      ctx.beginPath();
      ctx.moveTo(sx - 7, FLOOR); ctx.lineTo(sx - 3, top + 28); ctx.lineTo(sx, top + 8);
      ctx.lineTo(sx + 2, FLOOR); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(232,250,255,' + (.45 + .25 * Math.sin(t / 900 + i)).toFixed(2) + ')';
      ctx.fillRect(sx - 1, top, 3, 12);
      // 柱脚的冰堆
      ctx.fillStyle = 'rgba(200,240,255,.16)';
      ctx.fillRect(sx - 14, FLOOR - 6, 28, 6);
    }
    // 贴地的冷雾
    const fg = ctx.createLinearGradient(0, FLOOR - 56, 0, FLOOR + 8);
    fg.addColorStop(0, 'rgba(120,180,220,0)');
    fg.addColorStop(1, 'rgba(130,195,235,.22)');
    ctx.fillStyle = fg;
    ctx.fillRect(0, FLOOR - 56, VW, 64);
    ctx.restore();
  }

  // 前景：平台顶上积雪、下沿垂冰
  function frostFront() {
    const amt = frostAmt(); if (!amt) return;
    const lv = L();
    ctx.save(); ctx.globalAlpha = amt;
    for (const p of lv.plats) {
      const sx = Math.round(p.x - camera.x), sy = Math.round(p.y - camera.y);
      if (sx > VW + 100 || sx + p.w < -100) continue;
      // 积雪
      ctx.fillStyle = 'rgba(226,246,255,.82)';
      ctx.fillRect(sx, sy - 3, p.w, 2);
      for (let i = 0; i < p.w; i += 9) {
        const hh = 1 + ((i * 7 + (p.x | 0)) % 3);
        ctx.fillRect(sx + i, sy - 3 - hh, 5, hh);
      }
      ctx.fillStyle = 'rgba(150,210,240,.35)';
      ctx.fillRect(sx, sy - 1, p.w, 1);
      // 下沿垂冰
      const bot = sy + (p.h > 60 ? 40 : p.h);
      for (let i = 5; i < p.w - 3; i += 21) {
        const hh = 3 + ((i * 11 + (p.x | 0)) % 6);
        ctx.fillStyle = 'rgba(178,228,248,.8)';
        ctx.fillRect(sx + i, bot, 2, hh);
        ctx.fillStyle = 'rgba(238,252,255,.9)';
        ctx.fillRect(sx + i, bot, 1, 2);
      }
      // 阳面结霜的冷光
      ctx.fillStyle = 'rgba(190,235,255,.10)';
      ctx.fillRect(sx, sy, 6, p.h > 60 ? 40 : p.h);
    }
    ctx.restore();
  }

  // 飘雪：铺在角色前面，会随镜头有视差
  const SNOW = [];
  for (let i = 0; i < 170; i++) {
    SNOW.push({
      x: Math.random() * VW, y: Math.random() * VH,
      r: Math.random() < .3 ? 3 : Math.random() < .55 ? 2 : 1,
      vy: 16 + Math.random() * 44,
      ph: Math.random() * 6.28,
      k: .25 + Math.random() * .8,
    });
  }
  let snowLast = performance.now();
  function frostSnow() {
    const amt = frostAmt(); if (!amt) return;
    const now = performance.now();
    ctx.save(); ctx.globalAlpha = amt;
    const dt = Math.min(.05, (now - snowLast) / 1000);
    snowLast = now;
    // 冷色调：整层压一点青蓝，跟自由模式一眼就分得开
    ctx.fillStyle = 'rgba(92,168,214,.12)';
    ctx.fillRect(0, 0, VW, VH);
    // 蓝边暗角
    const vg = ctx.createRadialGradient(VW * .5, VH * .45, VH * .42, VW * .5, VH * .45, VH * 1.05);
    vg.addColorStop(0, 'rgba(10,30,56,0)');
    vg.addColorStop(1, 'rgba(10,30,56,.55)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, VW, VH);
    for (const f of SNOW) {
      f.y += f.vy * dt;
      f.x += Math.sin(now / 900 + f.ph) * 14 * dt + 8 * dt;
      if (f.y > VH + 4) { f.y = -4; f.x = Math.random() * VW; }
      if (f.x > VW + 4) f.x = -4;
      ctx.fillStyle = f.r > 2 ? 'rgba(240,252,255,.9)' : f.r > 1 ? 'rgba(226,246,255,.7)' : 'rgba(200,232,250,.5)';
      ctx.fillRect(Math.round(f.x - camera.x * .04 * f.k), Math.round(f.y), f.r, f.r);
    }
    ctx.restore();
  }

  const basePlats = drawPlats;
  drawPlats = function () {
    const amt = frostAmt();
    if (amt) frostBack();
    basePlats();
    if (amt) frostFront();
  };
  const baseFx = drawFx;
  drawFx = function () {
    baseFx();
    frostSnow();
  };

  // 前 3 层的波次里塞冰缚行者：一进门就有没见过的东西
  const baseStartWave = startWave;
  startWave = function () {
    baseStartWave();
    if (!frostOn()) return;
    const fl = T.floor;
    const n = fl === 1 ? 1 : 2;
    const hp = fl === 1 ? 140 : fl === 2 ? 190 : 240;
    const used = [];
    for (let i = 0; i < n; i++) {
      const sp = spawnPoint('frostbinder', used);
      used.push(sp.x);
      const e = spawnAt('frostbinder', sp.x, sp.y, sp.p, waveTune());
      if (e) { e.hp = e.maxhp = Math.round(hp * (run.phase === 'wave' ? 1 : 1)); }
    }

  };

  // ═══════════════════ 五·六 缚根者：一发子弹都不打，只会从地里长东西 ═══════════════════
  // 为什么要它：DLC 之前的新怪全是"换个颜色/换个角度射同一颗弹"，看着像敷衍。
  // 这只怪一套子弹都没有，三招全是地面机制：缠脚（定身）／蔓沼（拖慢＋跳跃变矮）／荆棘（扎脚）。
  ENEMY_DEF.rootbinder = {
    hp: 260, speed: 74, reach: 84, dmg: 13, tele: .46, w: 34, h: 54,
    color: '#243a24', glow: '#9fe08a', name: '缚根者',
    // 注意：没有 shot —— 它不发射任何东西
  };

  function rootbinderTick(e, dt) {
    if (e.rbT === undefined) { e.rbT = rand(1.6, 2.4); e.rbI = 0; }
    if (e.stun > 0 || e.hp <= 0) return;
    e.rbT -= dt;
    e.face = player.x < e.x ? -1 : 1;
    if (e.rbT > 0) return;
    const dist = Math.abs(player.x - e.x);
    if (dist > 640) { e.rbT = .5; return; }              // 太远就先走过来，别隔半个屏幕长草
    e.rbI++;
    const gy = player.y;                                 // 长在你脚下那块地上
    if (e.rbI % 3 === 1) {
      // ① 缠脚藤蔓：脚下并排三片一起窜，先亮芽再抽出藤
      for (let i = -1; i <= 1; i++) {
        const vx = clamp(player.x + i * 74, 40, ARENA.w - 40);
        spawnHazard(vx, gy, { kind: 'vine', c: '120,200,120', dmg: 0, w: 40, tele: .72, life: 2.8 });
      }
      ringFx(e.x, e.y - 30, 62, '120,200,130', .34, 5);
      floatText(e.x, e.y - e.h - 12, TR('缚 根', 'ROOTBIND'), '#9fe0a0', 14);
      e.rbT = rand(2.6, 3.2);
    } else if (e.rbI % 3 === 2) {
      // ② 蔓沼：整片地面变泥沼，踩上去走不动（出圈才恢复）
      spawnHazard(player.x, gy, { kind: 'bog', c: '90,150,90', dmg: 0, w: 96, tele: .85, life: 4.6, slow: true });
      ringFx(e.x, e.y - 24, 56, '110,180,110', .3, 4);
      floatText(e.x, e.y - e.h - 12, TR('蔓 沼', 'MIRE'), '#a8d98a', 14);
      e.rbT = rand(2.8, 3.4);
    } else {
      // ③ 荆棘：从它脚下一路窜到你脚下（一排错开时间，得往侧边挪开）
      const n = 4;
      for (let i = 0; i < n; i++) {
        const tx = e.x + (player.x - e.x) * (i / (n - 1));
        spawnHazard(clamp(tx, 40, ARENA.w - 40), gy,
          { kind: 'thorn', c: '150,170,120', dmg: Math.round(e.dmg * .8), w: 34, tele: .55 + i * .07, life: .95 });
      }
      e.rbT = rand(2.2, 2.9);
    }
  }

  function drawRootbinder(e) {
    const { sx, sy, f } = enemyPose(e);
    const t = performance.now();
    const flash = e.flash > 0;
    const OUT = '#0a120c', DK = '#22331f', MD = '#33492c', LT = '#4d6a3c', LEAF = '#a8d47a';
    const X = Math.round(sx), Y = Math.round(sy);
    const P = (x, y, w, h, c) => { ctx.fillStyle = flash ? '#e8ffd8' : c; ctx.fillRect(X + x, Y + y, w, h); };
    const B = (x, y, w, h, c) => { ctx.fillStyle = OUT; ctx.fillRect(X + x - 2, Y + y - 2, w + 4, h + 4); P(x, y, w, h, c); };
    ctx.save();
    // 影
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.beginPath(); ctx.ellipse(X, Y + 1, 21, 5, 0, 0, TAU); ctx.fill();
    // 脚下一摊蔓延的根须（走起来会抽动）
    const wob = Math.sin(t * .004) * 2;
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = i % 2 ? '#2a3d24' : '#1d2b1a'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(X + i * 6, Y - 7);
      ctx.quadraticCurveTo(X + i * 12, Y - 1, X + i * 20 + wob, Y + 1); ctx.stroke();
    }
    // 腿：树根卷成的两根
    B(-9, -19, 7, 13, DK); B(2, -19, 7, 13, DK);
    P(-9, -8, 11, 2, '#101a10'); P(2, -8, 11, 2, '#101a10');
    // 躯干：老树瘤
    B(-13, -46, 26, 29, MD);
    P(-11, -44, 4, 12, LT); P(7, -42, 3, 16, LT);
    P(-13, -46, 26, 2, '#5d7c45');
    // 年轮纹
    ctx.strokeStyle = 'rgba(18,28,16,.7)'; ctx.lineWidth = 1;
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.ellipse(X + 0, Y - 33, 9 - i * 3, 7 - i * 2, 0, 0, 6.2832);
      ctx.stroke();
    }
    // 头：一截树桩 + 两只绿眼
    B(-9, -62, 18, 16, LT);
    P(-9, -62, 18, 2, '#658f4c');
    const eye = .55 + .45 * Math.sin(t * .006);
    ctx.fillStyle = `rgba(190,255,140,${eye})`;
    ctx.fillRect(X - 6, Y - 56, 4, 3); ctx.fillRect(X + 3, Y - 56, 4, 3);
    ctx.fillStyle = 'rgba(60,90,40,.9)';
    ctx.fillRect(X - 7, Y - 50, 14, 2);
    // 肩上的嫩枝 + 叶子（会晃）
    const sway = Math.sin(t * .0025) * 3;
    ctx.strokeStyle = '#3f5a33'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(X - f * 8, Y - 44);
    ctx.quadraticCurveTo(X - f * 16 + sway, Y - 58, X - f * 12 + sway * 1.6, Y - 70); ctx.stroke();
    ctx.fillStyle = LEAF;
    ctx.beginPath(); ctx.ellipse(X - f * 12 + sway * 1.6, Y - 72, 6, 3, -.6, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(X - f * 12 + sway * 1.6, Y - 74, 5, 2.6, .8, 0, TAU); ctx.fill();
    // 手里垂着的一把藤（抬手时甩出去）
    const raise = e.state === 'tele' ? 1 : 0;
    ctx.strokeStyle = 'rgba(120,190,110,.9)'; ctx.lineWidth = 2.2;
    for (let i = 0; i < 4; i++) {
      const bx2 = X + f * 13 + i * 2, by2 = Y - 34 - raise * 10;
      ctx.beginPath(); ctx.moveTo(bx2, by2);
      ctx.quadraticCurveTo(bx2 + f * 6, by2 + 12 + i * 3, bx2 + f * 2 + Math.sin(t * .003 + i) * 3, by2 + 22 + i * 4);
      ctx.stroke();
    }
    // 蓄力：脚下一圈绿光（放招前给你看清楚它在起手）
    if (raise) {
      const k = .4 + .6 * Math.abs(Math.sin(t * .008));
      ctx.strokeStyle = `rgba(150,230,130,${.5 * k})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(X, Y, 30 + 6 * k, 9 + 2 * k, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  // ═══════════════════ 五·七 精锐小队：三只不打子弹、专门"组队打你"的怪 ═══════════════════
  // 用户要求：别来人海，一层四五只，每只技能都不一样，而且会互相配合。
  // ① 缚索者 gaoler ：把玩家甩到离它最近的同伙脸上（落地就吃冲锋）
  // ② 裂隙使者 porter：把同伙直接搬到你面前（远程怪一眨眼贴脸）
  // ③ 锁链使 chainer ：链住你，半径 265 内跑不掉，逼你先解决它
  ENEMY_DEF.gaoler = {
    hp: 300, speed: 66, reach: 92, dmg: 16, tele: .50, w: 30, h: 58,
    color: '#2b2438', glow: '#c9a6ff', name: '缚索者',
  };
  ENEMY_DEF.porter = {
    hp: 240, speed: 72, reach: 86, dmg: 12, tele: .55, w: 32, h: 54,
    color: '#1d3340', glow: '#8fe6ff', name: '裂隙使者',
  };
  ENEMY_DEF.chainer = {
    hp: 280, speed: 74, reach: 88, dmg: 14, tele: .48, w: 28, h: 56,
    color: '#33261c', glow: '#ffc98a', name: '锁链使',
  };

  const aliveOthers = e => enemies.filter(o => o !== e && o.hp > 0 && !o.boss);

  // ① 缚索者：起手 0.85 秒（看得见它抬手），然后把你拽到最近的同伙旁边
  function gaolerTick(e, dt) {
    if (e.gT === undefined) e.gT = rand(3.4, 4.6);
    if (e.hp <= 0 || e.stun > 0) { e.cast = 0; return; }
    e.face = player.x < e.x ? -1 : 1;
    if (e.cast > 0) {
      e.cast -= dt;
      if (e.cast <= 0) {
        let tgt = null, bd = 1e9;
        for (const o of aliveOthers(e)) {
          const d = Math.abs(o.x - player.x);
          if (d < bd) { bd = d; tgt = o; }
        }
        const anchor = tgt || e;
        const side = Math.sign(player.x - anchor.x) || 1;
        const tx = clamp(anchor.x + side * 66, 40, ARENA.w - 40);
        const p = platAt(tx) || platAt(anchor.x) || L().plats[0];
        player.x = tx; player.y = p.y; player.vy = 0; player.grounded = true;
        player.hp = Math.max(2, player.hp - e.dmg * .5);
        floatText(tx, p.y - 96, TR('牵 引', 'YANKED'), '#d9c2ff', 15);
        ringFx(tx, p.y - 10, 70, '190,160,255', .35, 5);
        kick(tx, p.y - 6, 14, { c: '#c9a6ff', sp0: 90, sp1: 340 });
        e.gT = rand(6.5, 8.2);
      }
      return;
    }
    if (Math.abs(player.x - e.x) > 1000) return;
    e.gT -= dt;
    e.state = 'idle';
    if (e.gT <= 0) {
      e.cast = .85; e.state = 'tele';
      ringFx(e.x, e.y - 30, 66, '190,160,255', .30, 5);
      floatText(e.x, e.y - e.h - 12, TR('缚 索', 'HOOK'), '#c9a6ff', 14);
    }
  }

  // ② 裂隙使者：起手 0.75 秒，然后把最近的两只同伙搬到玩家左右两侧
  function porterTick(e, dt) {
    if (e.pT === undefined) e.pT = rand(2.6, 3.6);
    if (e.hp <= 0 || e.stun > 0) { e.cast = 0; return; }
    e.face = player.x < e.x ? -1 : 1;
    if (e.cast > 0) {
      e.cast -= dt;
      if (e.cast <= 0) { riftBring(e); e.pT = rand(7.4, 8.8); }
      return;
    }
    if (Math.abs(player.x - e.x) > 1100) return;
    e.pT -= dt;
    e.state = e.pT < .6 ? 'tele' : 'idle';
    if (e.pT <= 0) {
      e.cast = .75;
      ringFx(e.x, e.y - 30, 60, '140,225,255', .30, 5);
      floatText(e.x, e.y - e.h - 12, TR('裂 隙', 'RIFT'), '#8fe6ff', 14);
    }
  }
  function riftBring(e) {
    const pool = aliveOthers(e).filter(o => Math.abs(o.x - player.x) > 150);
    if (!pool.length) return;
    pool.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x));
    const take = pool.slice(0, 2), spots = [-1, 1];
    for (let i = 0; i < take.length; i++) {
      const o = take[i];
      const tx = clamp(player.x + spots[i] * rand(95, 155), 40, ARENA.w - 40);
      const p = platAt(tx) || L().plats[0];
      ringFx(o.x, o.y - 28, 46, '120,200,255', .30, 4);
      o.x = tx; o.y = p.y - (o.fly ? 90 : 0); o.vx = 0; o.vy = 0; o.stun = .12; o.state = 'idle';
      if (o.ax !== undefined) { o.ax = tx; o.ay = o.y - 38; }   // 钟摆魔要重挂锚点，不然会飞回去
      ringFx(tx, p.y - 20, 58, '150,225,255', .34, 5);
      kick(tx, p.y - 10, 10, { c: '#9fe6ff', sp0: 60, sp1: 260 });
    }
    floatText(player.x, player.y - 112, TR('搬 到 你 面 前', 'BROUGHT TO YOU'), '#9fe6ff', 14);
  }

  // ③ 锁链使：链住玩家 5.4 秒，半径 265 内跑不掉（它的同伙正好围上来）
  const LEASH_R = 265;
  function chainerTick(e, dt) {
    if (e.cT === undefined) e.cT = rand(2.8, 4.2);
    if (e.hp <= 0 || e.stun > 0) { e.chainT = 0; return; }
    e.face = player.x < e.x ? -1 : 1;
    if (e.chainT > 0) {
      e.chainT -= dt;
      const dx = player.x - e.x;
      if (Math.abs(dx) > LEASH_R) {
        player.x = e.x + Math.sign(dx) * LEASH_R;
        if (player.vx) player.vx *= .2;
      }
      if (e.chainT <= 0) floatText(e.x, e.y - e.h - 12, TR('链 断', 'CHAIN SNAPPED'), '#ffd8a0', 13);
      return;
    }
    e.cT -= dt;
    e.state = e.cT < .6 ? 'tele' : 'idle';
    if (e.cT <= 0) {
      if (Math.abs(player.x - e.x) < 620) {
        e.chainT = 5.4;
        ringFx(e.x, e.y - 30, 72, '255,190,120', .34, 6);
        floatText(e.x, e.y - e.h - 12, TR('锁 住', 'CHAINED'), '#ffce96', 14);
      }
      e.cT = rand(9, 11);
    }
  }

  // ── 美术：和缚根者同一套像素块画法（整数矩形，不用描边椭圆）──
  function pxBox(X, Y, flash, o) {
    const P = (x, y, w, h, c) => { ctx.fillStyle = flash ? '#ffffff' : c; ctx.fillRect(X + x, Y + y, w, h); };
    const B = (x, y, w, h, c) => { ctx.fillStyle = '#07080c'; ctx.fillRect(X + x - 2, Y + y - 2, w + 4, h + 4); P(x, y, w, h, c); };
    return { P, B };
  }
  function shad(X, Y, w) {
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.fillRect(X - w, Y - 2, w * 2, 5);
  }

  // 美术统一走"阶梯轮廓"：肩膀收窄、下摆张开、部件之间留一道暗缝，
  // 不做成一个大方盒（方盒在像素游戏里最显廉价）
  function drawGaoler(e) {
    const { sx, sy, f } = enemyPose(e);
    const X = Math.round(sx), Y = Math.round(sy), flash = e.flash > 0;
    const { P, B } = pxBox(X, Y, flash);
    const t = performance.now();
    ctx.save();
    shad(X, Y, 13);
    // 腿
    B(-7, -12, 5, 12, '#171422'); B(2, -12, 5, 12, '#171422');
    // 长袍：下摆宽 22、腰 16、肩 18，一层层收
    B(-9, -22, 18, 12, '#241e33');   // 下摆
    P(-11, -16, 22, 4, '#1b1728');
    B(-8, -34, 16, 13, '#2b2438');   // 腰
    B(-9, -40, 18, 7, '#332a44');    // 肩
    P(-6, -32, 3, 10, '#3b3150');    // 衣褶亮面
    // 兜帽：尖顶，脸是黑的，只露两点光
    B(-8, -54, 16, 15, '#2f2740');
    P(-8, -54, 16, 2, '#443a5c');
    P(-8, -40, 16, 2, '#1d1829');
    ctx.fillStyle = 'rgba(4,3,8,.95)';
    ctx.fillRect(X - 6, Y - 50, 12, 7);
    const eye = .5 + .5 * Math.sin(t * .005);
    ctx.fillStyle = `rgba(212,176,255,${.6 + .4 * eye})`;
    ctx.fillRect(X - 5, Y - 48, 3, 2); ctx.fillRect(X + 2, Y - 48, 3, 2);
    // 手上的索钩 + 拖到地上的一串链环
    const raise = e.state === 'tele' ? 1 : 0;
    P(f > 0 ? 8 : -12, -30 - raise * 6, 4, 4, '#8e7cb8');
    ctx.strokeStyle = 'rgba(150,134,190,.9)'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X + f * 10, Y - 28 - raise * 6);
    ctx.quadraticCurveTo(X + f * 24, Y - 18 - raise * 4, X + f * 26, Y - 2);
    ctx.stroke();
    for (let i = 1; i <= 4; i++) {
      const k = i / 5;
      ctx.strokeStyle = 'rgba(190,170,225,.75)'; ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(X + f * (10 + 16 * k), Y - 28 + 26 * k - raise * 6 * (1 - k), 2, 0, TAU);
      ctx.stroke();
    }
    if (raise) {
      const k = .4 + .6 * Math.abs(Math.sin(t * .01));
      ctx.strokeStyle = `rgba(200,164,255,${.45 * k})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(X, Y, 30 + 8 * k, 9, 0, 0, TAU); ctx.stroke();
    }
    ctx.restore();
  }

  function drawPorter(e) {
    const { sx, sy, f } = enemyPose(e);
    const X = Math.round(sx), Y = Math.round(sy), flash = e.flash > 0;
    const { P, B } = pxBox(X, Y, flash);
    const t = performance.now();
    ctx.save();
    // 悬浮：底下不落地，脚下压一团发亮的裂隙
    const hover = Math.round(Math.sin(t * .003) * 2);
    ctx.fillStyle = 'rgba(90,200,255,.16)';
    ctx.fillRect(X - 14, Y - 5 + hover, 28, 5);
    if (e.state === 'tele') {
      const k = .4 + .6 * Math.abs(Math.sin(t * .012));
      ctx.strokeStyle = `rgba(150,235,255,${.5 * k})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(X, Y - 26, 28 + 8 * k, 15 + 4 * k, 0, 0, TAU); ctx.stroke();
    }
    // 下摆是撕开的布条，不是平底
    B(-9, -30 + hover, 18, 14, '#1d3340');
    for (let i = 0; i < 5; i++) {
      const x2 = -8 + i * 3.6;
      P(x2, -17 + hover + (i % 2) * 3, 3, 4 - (i % 2) * 2, '#16303c');
    }
    // 肩 + 胸：中间一道竖直的亮裂
    B(-9, -40 + hover, 18, 11, '#26495c');
    P(-9, -40 + hover, 18, 2, '#3a6a82');
    ctx.fillStyle = `rgba(150,240,255,${.55 + .45 * Math.sin(t * .008)})`;
    ctx.fillRect(X - 1, Y - 38 + hover, 2, 20);
    // 头：面罩，一道横缝发光
    B(-7, -54 + hover, 14, 15, '#20394a');
    ctx.fillStyle = 'rgba(4,10,14,.95)';
    ctx.fillRect(X - 5, Y - 50 + hover, 10, 5);
    ctx.fillStyle = `rgba(160,240,255,${.7 + .3 * Math.sin(t * .009)})`;
    ctx.fillRect(X - 4, Y - 49 + hover, 8, 2);
    // 两把悬浮的裂隙碎片（起手时往外张开）
    const spread = e.state === 'tele' ? 4 : 0;
    for (const s of [-1, 1]) {
      ctx.fillStyle = 'rgba(150,225,255,.9)';
      ctx.fillRect(X + s * (13 + spread) - 1, Y - 36 + hover, 2, 7);
      ctx.fillRect(X + s * (13 + spread) - 3, Y - 33 + hover, 6, 2);
    }
    ctx.restore();
  }

  function drawChainer(e) {
    const { sx, sy, f } = enemyPose(e);
    const X = Math.round(sx), Y = Math.round(sy), flash = e.flash > 0;
    const { P, B } = pxBox(X, Y, flash);
    const t = performance.now();
    ctx.save();
    shad(X, Y, 15);
    // 粗腿（外八）＋铁靴
    B(-11, -14, 8, 14, '#3a2b1c'); B(3, -14, 8, 14, '#3a2b1c');
    P(-11, -3, 8, 3, '#20160f'); P(3, -3, 8, 3, '#20160f');
    // 躯干：上宽下窄的厚甲
    B(-10, -40, 20, 26, '#4a3626');
    B(-12, -42, 24, 5, '#5d4531');
    P(-8, -38, 4, 20, '#62492f'); P(5, -36, 3, 17, '#553f2b');
    P(-12, -42, 24, 2, '#7a5c42');
    // 缠在身上的链子（斜着一环环）
    for (let i = 0; i < 5; i++) {
      const lx = -10 + i * 5, ly = -36 + i * 4;
      ctx.strokeStyle = 'rgba(196,168,124,.8)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(X + lx, Y + ly, 2.2, 0, TAU); ctx.stroke();
    }
    // 头盔：横缝里两团火，两边是护颊
    B(-8, -56, 16, 16, '#3a2b1c');
    P(-8, -56, 16, 2, '#57402c');
    P(-8, -44, 16, 2, '#241a11');
    ctx.fillStyle = 'rgba(6,4,2,.95)';
    ctx.fillRect(X - 6, Y - 50, 12, 5);
    ctx.fillStyle = `rgba(255,196,132,${.65 + .35 * Math.sin(t * .007)})`;
    ctx.fillRect(X - 5, Y - 49, 4, 2); ctx.fillRect(X + 1, Y - 49, 4, 2);
    // 手里的链锤：链环 + 铁球
    const raise = e.state === 'tele' ? 1 : 0;
    const bx = X + f * 16, by = Y - 30 - raise * 8;
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = 'rgba(196,168,124,.85)'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(bx + f * i * 3, by + i * 5, 2, 0, TAU); ctx.stroke();
    }
    ctx.fillStyle = flash ? '#fff' : '#6a5038';
    ctx.fillRect(bx + f * 9 - 4, by + 15, 9, 9);
    ctx.fillStyle = '#3f2d1d';
    ctx.fillRect(bx + f * 9 - 1, by + 18, 3, 3);
    // 链住时：一条像素链甩到玩家身上
    if (e.chainT > 0) {
      const px0 = X, py0 = Y - 30;
      const px1 = Math.round(player.x - camera.x), py1 = Math.round(player.y - 34);
      const seg = 8;
      ctx.strokeStyle = 'rgba(255,206,150,.55)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(px0, py0);
      for (let i = 1; i <= seg; i++) {
        const k = i / seg, sag = Math.sin(k * Math.PI) * 16;
        ctx.lineTo(px0 + (px1 - px0) * k, py0 + (py1 - py0) * k + sag);
      }
      ctx.stroke();
      for (let i = 1; i < seg; i++) {
        const k = i / seg, sag = Math.sin(k * Math.PI) * 16;
        ctx.strokeStyle = 'rgba(255,238,206,.9)'; ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(Math.round(px0 + (px1 - px0) * k), Math.round(py0 + (py1 - py0) * k + sag), 2.4, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 新怪接进渲染
  const _de2 = drawEnemy;
  drawEnemy = function (e) {
    if (e.k === 'gaoler') return drawGaoler(e);
    if (e.k === 'porter') return drawPorter(e);
    if (e.k === 'chainer') return drawChainer(e);
    return _de2(e);
  };
  if (typeof drawStragglers === 'function') {
    const _str2 = drawStragglers;
    drawStragglers = function () {
      const lifted = [];
      for (const e of enemies) if (e.k === 'gaoler' || e.k === 'porter' || e.k === 'chainer') { lifted.push([e, e.h]); e.h += 16; }
      try { _str2(); } finally { for (const p of lifted) p[0].h = p[1]; }
    };
  }

  // ═══════════════════ 五·八 塔内改成"精锐小队"：每波最多 4 只，血厚一点 ═══════════════════
  // 人海很无聊：数量砍到 4 只以内，但同一层的怪技能互不重复，靠血量和配合撑难度
  const _L0 = L;
  const _lvCache = new WeakMap();
  window.L = function () {
    const lv = _L0();
    if (!T.on) return lv;
    let c = _lvCache.get(lv);
    if (c) return c;
    const waves = lv.waves.map(w => {
      const out = []; let n = 0;
      for (const g of w) {
        if (n >= 4) break;
        const take = Math.min(g.n || 1, 4 - n);
        if (take > 0) { out.push({ k: g.k, n: take }); n += take; }
      }
      return out.length ? out : w.slice(0, 1);
    });
    c = Object.assign(Object.create(Object.getPrototypeOf(lv)), lv, { waves });
    _lvCache.set(lv, c);
    return c;
  };

  const _spawnAt0 = spawnAt;
  spawnAt = function (kind, x, y, pid, tune) {
    const e = _spawnAt0.apply(this, arguments);
    if (T.on && e && !e.boss) {
      // 少了一半的杂兵，就得每只都能打：血量随层数长，伤害固定 +12%
      const k = 1 + Math.min(.55, .05 * Math.max(0, (T.floor || 1) - 1));
      e.maxhp = Math.round(e.maxhp * k); e.hp = e.maxhp;
      if (typeof e.dmg === 'number') e.dmg *= 1.12;
      if (e.elite && D.toast) D.toast('精英 · ' + e.name, '#ffd08a');
    }
    return e;
  };

  // 塔的 9~12 层改成手写的"一组四五只、各个不同"的编成（前 8 层是原作关卡，只做上面的收敛）
  (function () {
    const setW = (fi, waves) => { const lv = LVS[fi]; if (lv) lv.waves = waves; };
    setW(8, [
      [{ k: 'gaoler', n: 1 }, { k: 'charger', n: 2 }, { k: 'husk', n: 1 }],
      [{ k: 'porter', n: 1 }, { k: 'brute', n: 1 }, { k: 'wraith', n: 1 }],
      [{ k: 'frostfang', n: 1 }],
    ]);
    setW(9, [
      [{ k: 'chainer', n: 1 }, { k: 'mirror', n: 2 }],
      [{ k: 'gaoler', n: 1 }, { k: 'porter', n: 1 }, { k: 'brute', n: 1 }],
      [{ k: 'rootbinder', n: 1 }, { k: 'wing', n: 2 }, { k: 'vigil', n: 1 }],
    ]);
    setW(10, [
      [{ k: 'chainer', n: 1 }, { k: 'bell', n: 1 }, { k: 'skyshot', n: 1 }],
      [{ k: 'gaoler', n: 1 }, { k: 'porter', n: 1 }, { k: 'pendulum', n: 2 }],
      [{ k: 'brute', n: 1 }, { k: 'bell', n: 1 }, { k: 'limb', n: 2 }],
    ]);
    setW(11, [
      [{ k: 'gaoler', n: 1 }, { k: 'chainer', n: 1 }, { k: 'vigil', n: 2 }],
      [{ k: 'frostfang', n: 1 }],
      [{ k: 'boss2', n: 1 }],
    ]);
  })();

  // ═══════════════════ 六、挂到主循环上 ═══════════════════
  // 自由模式（不进塔）到第 8 关打完就收尾，9~12 层留给 DLC
  const baseNext = enterNextLevel;
  enterNextLevel = function () {
    if (!T.on && run.level >= 7) { run.phase = 'win'; return; }
    return baseNext();
  };

  // 底部提示条：双人时换成两套键位
  let duoHintOn = false;
  function refreshDuoHint() {
    const el = document.getElementById('hud');
    if (!el) return;
    if (T.on && T.duo) {
      const txt = settings.lang === 'en'
        ? 'P2 ←→ move · ↑ jump · / slash ｜ P1 A/D · Space · mouse · Q'
        : '二号 ←→ 走 · ↑ 跳 · / 砍 ｜ 一号 A/D · Space · 鼠标 · Q';
      if (el.textContent !== txt) el.textContent = txt;
      duoHintOn = true;
    } else if (duoHintOn) {
      duoHintOn = false;
      if (typeof syncHint === 'function') syncHint();
    }
  }

  const baseUpdate = update;
  update = function (dt) {
    // 一镜到底期间：世界停住，只走镜头
    if (T.cine && T.cine.on) { cineTick(dt); return; }

    // 塔刚开：第一次进塔放 30 秒开场
    if (T.on && !T._prevOn) {
      T._prevOn = true;
      T._winCine = false;
      if (!T._introCine) { T._introCine = true; cineStart(1, 30); return; }
    }
    if (!T.on) T._prevOn = false;

    baseUpdate(dt);
    if (!T.on) return;

    // 新怪 + 老 Boss 新招 + 隐藏层 + 第二把剑
    for (const e of enemies) {
      if (e.k === 'frostbinder' || e.k === 'pendulum' || e.k === 'mirror') newEnemyTick(e, dt);
      else if (e.k === 'rootbinder') rootbinderTick(e, dt);
      else if (e.k === 'gaoler') gaolerTick(e, dt);
      else if (e.k === 'porter') porterTick(e, dt);
      else if (e.k === 'chainer') chainerTick(e, dt);
    }
    sigTick(dt);
    sinTick(dt);
    p2Tick(dt);
    refreshDuoHint();

    // 通关：反向镜头（只放一次）
    if (run.phase === 'win' && !T._winCine) { T._winCine = true; cineStart(-1, 16); }
  };

  const baseHud = drawHUD;
  drawHUD = function () {
    baseHud();
    if (T.cine && T.cine.on) cineDraw();
  };

  const baseRender = render;
  render = function () {
    baseRender();
    if (T.on && T.duo) drawP2();
    if (T.on) drawCrack();
    if (T.cine && T.cine.on) cineDraw();
  };

  // 被藤蔓缠住时挥刀：一刀减 0.3 秒，三刀就挣脱（不砍就只能干等）
  const baseMeleeAtk = meleeAttack;
  meleeAttack = function () {
    if (player.rootT > 0) {
      player.rootT = Math.max(0, player.rootT - .3);
      if (player.rootT === 0) {
        floatText(player.x, player.y - 100, TR('挣 脱', 'BROKE FREE'), '#dff7c8', 15);
        ringFx(player.x, player.y - 18, 54, '150,230,170', .3, 4);
        kick(player.x, player.y - 6, 12, { c: '#a8e88a', sp0: 80, sp1: 300, grav: 120 });
      }
    }
    return baseMeleeAtk.apply(this, arguments);
  };

  // ═══════════════════ 五·九 精英近战：堵路 / 截击 / 处刑 ═══════════════════
  // 用户要的是"少而强"，不是人海也不是再加一堆辅助怪：
  // 个头比小怪大一号、比 Boss 小一号，一眼能看出是精英；三只各有一套压迫方式
  //   ① 截道者 vanguard ：看你往哪跑，直接冲到你前头站住当墙，一锤把你砸回去
  //   ② 影逐者 stalker  ：你一转身逃，它瞬移到你逃跑路线前面，短起手后突刺
  //   ③ 处刑者 headsman ：慢，但一斧子范围极大，命中把你砸翻，两侧裂地要跳
  ENEMY_DEF.vanguard = {
    hp: 350, speed: 92, reach: 104, dmg: 20, tele: .58, w: 72, h: 134,
    color: '#2c313c', glow: '#ffce8a', name: '截道者', elite: true,
  };
  ENEMY_DEF.stalker = {
    hp: 265, speed: 130, reach: 84, dmg: 17, tele: .40, w: 54, h: 110,
    color: '#241d33', glow: '#c795ff', name: '影逐者', elite: true,
  };
  ENEMY_DEF.headsman = {
    hp: 410, speed: 56, reach: 116, dmg: 26, tele: .90, w: 76, h: 138,
    color: '#332420', glow: '#ff9068', name: '处刑者', elite: true,
  };

  const eliteLive = e => !!e && !e.dead && e.hp > 0;
  const runDir = () => (player.vx > 18 ? 1 : player.vx < -18 ? -1 : 0);

  // 挡路：站进它身体就会被挤出去 —— 它就是一面会走的墙
  function bodyBlock(e) {
    if (!eliteLive(e) || e.stun > 0) return;
    const half = e.w * .56 + 14;
    const dx = player.x - e.x;
    if (Math.abs(dx) >= half) return;
    if (player.y < e.y - e.h * .92 || player.y > e.y + 30) return;
    player.x = clamp(e.x + (dx >= 0 ? half : -half), 26, ARENA.w - 26);
  }

  // 精英不会傻站在别的台子上够不着你：你换了层，它就踩着台边下来（带落地尘）
  function eliteFollow(e, dt, delay) {
    const pp = platAt(player.x);
    if (!pp || !e.pid || pp === e.pid) { e.followT = 0; return false; }
    if (Math.abs(player.x - e.x) > 520) { e.followT = 0; return false; }
    e.followT = (e.followT || 0) + dt;
    if (e.followT < (delay || 0)) return false;
    e.followT = 0;
    ringFx(e.x, e.y - 8, 54, '190,175,150', .28, 4);
    e.x = clamp(e.x, pp.x + 24, pp.x + pp.w - 24);
    e.pid = pp; e.y = pp.y; e.homeY = pp.y; e.vy = 0; e.vgHop = null;
    ringFx(e.x, e.y - 8, 78, '220,200,170', .32, 5);
    kick(e.x, e.y - 4, 16, { c: '#c5b49a', sp0: 100, sp1: 380, flat: true });
    return true;
  }

  // ── ① 截道者：算你 0.3 秒后的位置 → 冲过去站住 → 一锤 ──
  function vanguardTick(e, dt) {
    if (!eliteLive(e)) return;
    if (e.stun > 0) { e.vgPh = ''; e.state = 'idle'; return; }
    e.face = player.x < e.x ? -1 : 1;
    const dist = Math.abs(player.x - e.x);
    if (e.vgPh === 'wind') {
      e.state = 'tele'; e.atkT = 9; e.vgT -= dt;
      if (e.vgT <= 0) {
        e.vgPh = 'dash'; e.vgT = .34; e.state = 'charge';
        ringFx(e.x, e.y - 8, 64, '255,196,120', .3, 5);
        kick(e.x, e.y - 4, 20, { c: '#ffc47a', dir: e.face > 0 ? 0 : Math.PI, sp0: 180, sp1: 520, flat: true, grav: 40 });
        impact(1.6);
      }
      return;
    }
    if (e.vgPh === 'dash') {
      e.vgT -= dt;
      const d = e.vgTx - e.x;
      const lo = e.pid ? e.pid.x + 16 : 32, hi = e.pid ? e.pid.x + e.pid.w - 16 : ARENA.w - 32;
      e.x = clamp(e.x + clamp(d, -1500 * dt, 1500 * dt), Math.min(lo, hi), Math.max(lo, hi));
      if (Math.random() < .75) parts.push({ x: e.x - e.face * 12, y: e.y - rand(2, 16), vx: -e.face * rand(60, 170), vy: -rand(20, 90), t: 0, life: rand(.2, .45), r: rand(1.2, 3), c: '#b9a488', grav: 180, drag: .9 });
      if (Math.abs(d) < 26 || e.vgT <= 0) vanguardSlam(e);
      return;
    }
    if (e.vgPh === 'rest') {
      e.state = 'strike'; e.atkT = 9; e.vgT -= dt;
      if (e.vgT <= 0) { e.vgPh = ''; e.state = 'idle'; e.atkT = 0; e.cd = rand(3.2, 4.4); }
      return;
    }
    if (!e.vgPh) eliteFollow(e, dt, .2);
    if (e.vgCd === undefined) e.vgCd = rand(1.2, 2.0);
    e.vgCd -= dt;
    if (e.vgCd > 0) return;
    if (dist > 580) { e.vgCd = .5; return; }
    const rd = runDir();
    const away = rd && Math.sign(rd) === Math.sign(e.x - player.x);
    // 你换平台跑了？它就踩着台子跳下去追（带落地尘，不是凭空传送）
    const pp = platAt(player.x);
    e.vgHop = (pp && e.pid && pp !== e.pid) ? pp : null;
    if (dist > 120) {
      const dir = rd || (player.x > e.x ? 1 : -1);
      const lo = e.pid ? e.pid.x + 20 : 44, hi = e.pid ? e.pid.x + e.pid.w - 20 : ARENA.w - 44;
      e.vgTx = clamp(clamp(player.x + dir * (away ? 150 : 96), 44, ARENA.w - 44), Math.min(lo, hi), Math.max(lo, hi));
      e.vgPh = 'wind'; e.vgT = away ? .32 : .44; e.vgTot = e.vgT; e.state = 'tele'; e.atkT = 9;
      ringFx(e.x, e.y - e.h * .5, 54, '255,200,130', .3, 4);
      floatText(e.x, e.y - e.h - 14, TR('截 路', 'CUT OFF'), '#ffce8a', 14);
    } else {
      e.vgTx = e.x; e.vgPh = 'wind'; e.vgT = .46; e.vgTot = .46; e.state = 'tele'; e.atkT = 9;
    }
  }

  function vanguardSlam(e) {
    // 跳到玩家那层落的：先落地
    if (e.vgHop) {
      ringFx(e.x, e.y - 6, 64, '200,180,150', .3, 5);      e.pid = e.vgHop; e.y = e.vgHop.y; e.homeY = e.vgHop.y; e.vgHop = null;
      ringFx(e.x, e.y - 6, 88, '255,200,150', .32, 6);
      kick(e.x, e.y - 4, 20, { c: '#c9b48e', sp0: 120, sp1: 460, flat: true });
      shake = Math.max(shake, 3.5);
    }
    const dx = player.x - e.x, dy = player.y - e.y;
    arcFx(e.x, e.y - e.h * .42, e.face > 0 ? 0 : Math.PI, 170, 2.3, { c: '255,180,110', w: 22, life: .26 });
    arcFx(e.x, e.y - e.h * .42, e.face > 0 ? 0 : Math.PI, 150, 2.1, { c: '255,255,255', w: 8, life: .16 });
    ringFx(e.x, e.y - 10, 120, '255,190,120', .34, 7);
    kick(e.x, e.y - 8, 26, { c: '#ffbf7a', sp0: 180, sp1: 640, flat: true, grav: 260 });
    shake = Math.max(shake, 7); impact(3.2);
    if (Math.abs(dx) < 168 && Math.abs(dy) < 108) {
      hurtPlayer(e.dmg, e.x);
      hitBurst(player.x, player.y - 44, e.face > 0 ? 0 : Math.PI, 2.4, '255,190,120');
      player.x = clamp(player.x + Math.sign(dx || 1) * 44, 26, ARENA.w - 26);
      floatText(player.x, player.y - 96, TR('被 砸 回', 'KNOCKED BACK'), '#ffce8a', 14);
    } else {
      floatText(player.x, player.y - 90, TR('躲 开', 'DODGED'), '#ffd9a8', 13);
    }
    e.vgPh = 'rest'; e.vgT = .62; e.state = 'strike'; e.atkT = 9;
    e.vgCd = rand(3.4, 4.6);
  }

  // ── ② 影逐者：你一逃，它先到你逃跑路线前面，再突刺 ──
  function stalkerTick(e, dt) {
    if (!eliteLive(e)) return;
    if (e.stun > 0) { e.stPh = ''; e.state = 'idle'; return; }
    e.face = player.x < e.x ? -1 : 1;
    const dist = Math.abs(player.x - e.x);
    if (e.stPh === 'wind') {
      e.state = 'tele'; e.atkT = 9; e.stT -= dt;
      if (e.stT <= 0) { e.stPh = 'lunge'; e.stT = .30; e.stHit = false; e.stDx = Math.sign(player.x - e.x) || 1; e.state = 'charge'; }
      return;
    }
    if (e.stPh === 'lunge') {
      e.stT -= dt;
      e.x = clamp(e.x + e.stDx * 1150 * dt, 28, ARENA.w - 28);
      if (Math.random() < .7) parts.push({ x: e.x, y: e.y - rand(6, 62), vx: -e.stDx * rand(20, 90), vy: rand(-24, 24), t: 0, life: rand(.16, .36), r: rand(1, 2.4), c: '#b98cff', grav: 20, drag: .92 });
      if (!e.stHit && Math.abs(player.x - e.x) < 62 && Math.abs(player.y - e.y) < 108) {
        e.stHit = true;
        hurtPlayer(e.dmg, e.x);
        hitBurst(player.x, player.y - 46, e.stDx > 0 ? 0 : Math.PI, 2.2, '210,150,255');
        kick(e.x, e.y - 40, 22, { c: '#c795ff', sp0: 160, sp1: 520 });
        shake = Math.max(shake, 4); impact(2.2);
      }
      if (e.stT <= 0) { e.stPh = 'rest'; e.stT = .40; e.state = 'strike'; e.atkT = 9; }
      return;
    }
    if (e.stPh === 'rest') {
      e.stT -= dt;
      if (e.stT <= 0) { e.stPh = ''; e.state = 'idle'; e.atkT = 0; e.cd = rand(3.6, 4.8); }
      return;
    }
    if (!e.stPh) eliteFollow(e, dt, .35);
    if (e.stCd === undefined) e.stCd = rand(1.0, 1.8);
    e.stCd -= dt;
    if (e.stCd > 0) return;
    if (dist > 700) { e.stCd = .6; return; }
    const rd = runDir();
    const fleeing = rd && Math.sign(rd) === Math.sign(e.x - player.x);
    if (!fleeing && dist < 150) { e.stCd = .5; return; }     // 贴脸就别瞬移，交给普通挥砍
    let dir = rd || (player.x > e.x ? 1 : -1);
    let tx = clamp(player.x + dir * 118, 48, ARENA.w - 48);
    if (Math.abs(tx - player.x) < 84) { dir = -dir; tx = clamp(player.x + dir * 118, 48, ARENA.w - 48); }
    const p = platAt(tx) || e.pid || L().plats[0];
    ringFx(e.x, e.y - e.h * .5, 52, '190,140,255', .3, 4);
    e.x = tx; e.y = p.y; e.pid = p; e.homeY = p.y; e.vx = 0; e.vy = 0;
    ringFx(e.x, e.y - e.h * .5, 64, '200,150,255', .34, 6);
    kick(e.x, e.y - e.h * .4, 16, { c: '#c795ff', sp0: 60, sp1: 280, grav: -40 });
    floatText(e.x, e.y - e.h - 14, TR('截 影', 'STALKED'), '#c795ff', 14);
    e.stPh = 'wind'; e.stT = .34; e.state = 'tele'; e.atkT = 9;
    e.stCd = rand(4.6, 6.2);
  }

  // ── ③ 处刑者：慢、起手长，但一斧子连地面一起劈开 ──
  function headsmanTick(e, dt) {
    if (!eliteLive(e)) return;
    if (e.stun > 0) { e.hmPh = ''; e.state = 'idle'; return; }
    e.face = player.x < e.x ? -1 : 1;
    const dist = Math.abs(player.x - e.x);
    if (e.hmPh === 'raise') {
      e.state = 'tele'; e.atkT = 9; e.hmT -= dt;
      if (e.hmT <= 0) headsmanSlam(e);
      return;
    }
    if (e.hmPh === 'rest') {
      e.state = 'strike'; e.atkT = 9; e.hmT -= dt;
      if (e.hmT <= 0) { e.hmPh = ''; e.state = 'idle'; e.atkT = 0; e.cd = rand(2.6, 3.4); }
      return;
    }
    if (!e.hmPh) eliteFollow(e, dt, .9);
    if (e.hmCd === undefined) e.hmCd = rand(1.6, 2.4);
    e.hmCd -= dt;
    if (e.hmCd > 0) return;
    if (dist > 235) { e.hmCd = .4; return; }
    e.hmPh = 'raise'; e.hmT = .88; e.state = 'tele'; e.atkT = 9;
    ringFx(e.x, e.y - 8, 90, '255,140,100', .32, 5);
    floatText(e.x, e.y - e.h - 16, TR('处 刑', 'EXECUTE'), '#ff9a76', 15);
  }

  function headsmanSlam(e) {
    const dx = Math.abs(player.x - e.x), dy = Math.abs(player.y - e.y);
    arcFx(e.x, e.y - e.h * .5, Math.PI / 2, 190, 1.5, { c: '255,140,100', w: 26, life: .3 });
    ringFx(e.x, e.y - 8, 210, '255,150,110', .4, 9);
    ringFx(e.x, e.y - 8, 120, '255,245,230', .22, 4);
    scorches.push({ x: e.x, y: e.y, t: 0, life: 1.8, r: 150 });
    kick(e.x, e.y - 6, 32, { c: '#ff9a6a', sp0: 220, sp1: 760, grav: -40, flat: true });
    shake = Math.max(shake, 10); impact(4.2); chroma = Math.max(chroma, .8);
    if (dx < 178 && dy < 112) {
      hurtPlayer(e.dmg, e.x);
      hitBurst(player.x, player.y - 46, Math.PI / 2, 3, '255,150,110');
      player.rootT = Math.max(player.rootT || 0, .30);       // 砸翻：半秒站不起来
      player.slowT = Math.max(player.slowT || 0, .5);
      floatText(player.x, player.y - 104, TR('被 砸 倒', 'CRUSHED DOWN'), '#ffb08a', 15);
    }
    // 两侧门形裂地：站原地会挨一下，跳过去就没事
    for (const o of [-168, 168]) {
      const hx = clamp(e.x + o, 44, ARENA.w - 44);
      const p2 = platAt(hx) || e.pid || L().plats[0];
      spawnHazard(hx, p2.y, { kind: 'fire', c: '255,150,100', dmg: Math.round(e.dmg * .5), w: 40, tele: .16, life: .95 });
    }
    e.hmPh = 'rest'; e.hmT = 1.15; e.state = 'strike'; e.atkT = 9;
    e.hmCd = rand(3.4, 4.4);
  }

  // ── 美术：精英统一带"头顶角标 + 血条名条"，一眼看得出不是杂兵 ──
  // 精英脚下的光环：一眼分清"这是一只精英"，不是杂兵
  function eliteAura(X, Y, rgb) {
    const k = .5 + .5 * Math.sin(performance.now() * .004);
    ctx.save();
    ctx.strokeStyle = `rgba(${rgb},${.20 + .18 * k})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(X, Y - 2, 48, 13, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(X, Y - 2, 32 + 6 * k, 9 + 2 * k, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }

  function eliteTag(e, X, topY, rgb, glowCol) {
    const t = performance.now();
    const bob = Math.round(Math.sin(t * .004) * 2);
    const y = topY - 20 + bob;
    if (e.hp < e.maxhp) {
      const w = 54, k = Math.max(0, e.hp / e.maxhp);
      ctx.fillStyle = 'rgba(5,7,10,.85)'; ctx.fillRect(X - w / 2 - 1, y - 1, w + 2, 6);
      ctx.fillStyle = '#0d1116'; ctx.fillRect(X - w / 2, y, w, 4);
      ctx.fillStyle = `rgb(${rgb})`; ctx.fillRect(X - w / 2, y, Math.round(w * k), 4);
    }
    ctx.fillStyle = glowCol;
    ctx.beginPath();
    ctx.moveTo(X - 12, y + 9); ctx.lineTo(X - 6, y + 2); ctx.lineTo(X, y + 9);
    ctx.moveTo(X + 1, y + 9); ctx.lineTo(X + 7, y + 2); ctx.lineTo(X + 13, y + 9);
    ctx.fill();
  }

  function drawVanguard(e) {
    const { sx, sy, f } = enemyPose(e);
    const SX = Math.round(sx), SY = Math.round(sy), flash = e.flash > 0;
    const t = performance.now();
    const K = 1.5;                        // 精英：整体放大，比小怪高一头、比 Boss 矮一头
    eliteAura(SX, SY, '255,206,138');
    ctx.save();
    ctx.translate(SX, SY); ctx.scale(K, K);
    const X = 0, Y = 0;
    const { P, B } = pxBox(X, Y, flash);
    shad(X, Y, 24);
    // 腿：粗短，铁靴压地
    B(-13, -24, 10, 24, '#242830'); B(3, -24, 10, 24, '#242830');
    P(-13, -7, 10, 7, '#14171c'); P(3, -7, 10, 7, '#14171c');
    // 甲裙
    B(-14, -42, 28, 20, '#2c313c');
    P(-14, -42, 28, 3, '#404754');
    for (let i = -2; i <= 2; i++) P(i * 5 - 1, -24, 2, 4, '#1d2028');
    // 胸甲
    B(-13, -62, 26, 22, '#333a46');
    P(-13, -62, 26, 3, '#4b5464');
    P(-2, -60, 3, 18, '#232830');
    // 肩甲：比胸还宽一圈
    B(-21, -66, 11, 10, '#3c4453'); B(10, -66, 11, 10, '#3c4453');
    P(-21, -66, 11, 2, '#5a6578'); P(10, -66, 11, 2, '#5a6578');
    // 头盔 + 琥珀光缝
    B(-9, -80, 18, 15, '#3a4250');
    P(-9, -80, 18, 3, '#59647a');
    ctx.fillStyle = 'rgba(6,8,12,.96)'; ctx.fillRect(X - 7, Y - 75, 14, 5);
    const eye = .55 + .45 * Math.sin(t * .007);
    ctx.fillStyle = `rgba(255,196,120,${eye})`;
    ctx.fillRect(X - 6, Y - 74, 4, 2); ctx.fillRect(X + 2, Y - 74, 4, 2);
    P(-3, -87, 6, 8, '#8a4a34');                       // 盔顶鬃
    // 塔盾（立在自己身前，盾面有竖筋和铆钉）
    const bx = X + f * 14;
    ctx.fillStyle = '#07080c'; ctx.fillRect(bx - 10, Y - 68, 20, 64);
    ctx.fillStyle = flash ? '#ffffff' : '#4a5260'; ctx.fillRect(bx - 8, Y - 66, 16, 60);
    ctx.fillStyle = flash ? '#ffffff' : '#5f6a7a'; ctx.fillRect(bx - 8, Y - 66, 16, 4);
    ctx.fillStyle = '#2b313b'; ctx.fillRect(bx - 1, Y - 62, 2, 52);
    ctx.fillStyle = '#8f6a3a'; ctx.fillRect(bx - 6, Y - 42, 12, 3);
    for (let i = 0; i < 4; i++) { ctx.fillStyle = '#6d7787'; ctx.fillRect(bx - 7, Y - 60 + i * 13, 2, 2); ctx.fillRect(bx + 5, Y - 60 + i * 13, 2, 2); }
    // 锤：起手抬高，冲刺时拖在身后（带凸齿的锤头，不是一块灰砖）
    const lift = e.vgPh === 'wind' ? 1 : 0;
    const hx = X - f * 16, hy = Y - 60 - lift * 14;
    ctx.strokeStyle = '#14171c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - f * 4, hy - 26); ctx.stroke();
    const mx = hx - f * 4, my = hy - 41;
    ctx.fillStyle = flash ? '#ffffff' : '#7b8494';
    ctx.fillRect(mx - 8, my + 6, 16, 10);
    ctx.fillStyle = flash ? '#ffffff' : '#9aa4b4';
    for (let i = 0; i < 3; i++) ctx.fillRect(mx - 10 + i * 7, my + 2, 4, 7);
    ctx.fillStyle = '#39404b'; ctx.fillRect(mx - 8, my + 15, 16, 3);
    // 起手：把"它要冲到哪"画在地上（红带 + 竖线）——画在世界坐标里，和判定范围对得上
    ctx.restore();
    if (e.vgPh === 'wind') {
      const tx = e.vgTx - camera.x, k = clamp(1 - e.vgT / (e.vgTot || .42), 0, 1);
      ctx.fillStyle = `rgba(255,120,90,${.05 + .10 * k})`;
      ctx.fillRect(tx - 34, SY - e.h, 68, e.h);
      ctx.fillStyle = `rgba(255,160,120,${.35 + .3 * k})`;
      ctx.fillRect(tx - 34, SY - e.h, 2, e.h);
      ctx.fillRect(tx + 32, SY - e.h, 2, e.h);
      ctx.fillRect(tx - 20, SY - 5, 40, 5);
    }
    eliteTag(e, SX, SY - e.h, '255,206,138', '#ffce8a');
  }

  function drawStalker(e) {
    const { sx, sy, f } = enemyPose(e);
    const SX = Math.round(sx), SY = Math.round(sy), flash = e.flash > 0;
    const t = performance.now();
    const K = 1.34;
    eliteAura(SX, SY, '199,149,255');
    ctx.save();
    ctx.translate(SX, SY); ctx.scale(K, K);
    const X = 0, Y = 0;
    const { P, B } = pxBox(X, Y, flash);
    shad(X, Y, 15);
    // 突刺残影
    if (e.stPh === 'lunge') {
      for (let i = 1; i <= 3; i++) {
        const gx = X - e.stDx * i * 20;
        ctx.fillStyle = `rgba(180,130,255,${.16 / i})`;
        ctx.fillRect(gx - 11, Y - 78, 22, 78);
      }
    }
    // 细长腿
    B(-8, -22, 6, 22, '#1b1526'); B(3, -22, 6, 22, '#1b1526');
    P(-8, -6, 6, 6, '#0f0b16'); P(3, -6, 6, 6, '#0f0b16');
    // 长袍下摆撕成四条
    B(-10, -46, 20, 26, '#241d33');
    for (let i = 0; i < 4; i++) P(-9 + i * 5, -22 + (i % 2) * 4, 3, 8 - (i % 2) * 4, '#191326');
    // 躯干
    B(-9, -64, 18, 20, '#2c2440');
    P(-9, -64, 18, 2, '#40345c');
    ctx.fillStyle = `rgba(190,150,255,${.5 + .5 * Math.sin(t * .008)})`;
    ctx.fillRect(X - 1, Y - 60, 2, 14);
    // 兜帽 + 两点紫光
    B(-9, -82, 18, 20, '#2a2238');
    ctx.fillStyle = 'rgba(4,3,8,.96)'; ctx.fillRect(X - 7, Y - 78, 14, 11);
    const eye = .5 + .5 * Math.sin(t * .009);
    ctx.fillStyle = `rgba(206,160,255,${.6 + .4 * eye})`;
    ctx.fillRect(X - 5, Y - 74, 3, 2); ctx.fillRect(X + 2, Y - 74, 3, 2);
    // 双刃：刃尖朝前，起手时往后拉
    const back = e.stPh === 'wind' ? 1 : 0;
    ctx.strokeStyle = '#cbb6ea'; ctx.lineWidth = 2;
    for (const s of [0, 1]) {
      const ox = X + f * (10 + s * 4 - back * 6), oy = Y - 52 + s * 9;
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + f * 22, oy - 6); ctx.stroke();
    }
    // 起手：脚下一圈紫环（短，但看得见）
    ctx.restore();
    if (e.stPh === 'wind') {
      const k = .4 + .6 * Math.abs(Math.sin(t * .012));
      ctx.strokeStyle = `rgba(190,140,255,${.55 * k})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(SX, SY - 4, 46 + 8 * k, 14 + 3 * k, 0, 0, TAU); ctx.stroke();
    }
    eliteTag(e, SX, SY - e.h, '199,149,255', '#c795ff');
  }

  function drawHeadsman(e) {
    const { sx, sy, f } = enemyPose(e);
    const SX = Math.round(sx), SY = Math.round(sy), flash = e.flash > 0;
    const t = performance.now();
    const K = 1.42;
    eliteAura(SX, SY, '255,144,104');
    ctx.save();
    ctx.translate(SX, SY); ctx.scale(K, K);
    const X = 0, Y = 0;
    const { P, B } = pxBox(X, Y, flash);
    shad(X, Y, 28);
    // 粗腿 + 铁靴
    B(-15, -26, 11, 26, '#2a1f1a'); B(4, -26, 11, 26, '#2a1f1a');
    P(-15, -8, 11, 8, '#14100e'); P(4, -8, 11, 8, '#14100e');
    // 皮围裙（下摆参差）
    B(-11, -54, 22, 30, '#3a2a22');
    P(-11, -54, 22, 3, '#54402f');
    for (let i = 0; i < 4; i++) P(-11 + i * 6, -26 + (i % 2) * 3, 5, 4, '#241a15');
    // 躯干
    B(-16, -76, 32, 24, '#33241f');
    P(-16, -76, 32, 4, '#4a352b');
    P(-2, -74, 4, 20, '#241a16');
    // 肩甲 + 垂下来的链子
    B(-25, -82, 12, 12, '#3d2c25'); B(13, -82, 12, 12, '#3d2c25');
    P(-25, -82, 12, 3, '#5b4335'); P(13, -82, 12, 3, '#5b4335');
    ctx.strokeStyle = 'rgba(150,120,90,.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath(); ctx.arc(X - 19, Y - 68 + i * 7, 3, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(X + 19, Y - 68 + i * 7, 3, 0, TAU); ctx.stroke();
    }
    // 兜帽 + 红光
    B(-11, -98, 22, 22, '#2b1f1b');
    P(-11, -98, 22, 3, '#402e26');
    ctx.fillStyle = 'rgba(4,3,3,.96)'; ctx.fillRect(X - 9, Y - 94, 18, 13);
    const ey = .5 + .5 * Math.sin(t * .006);
    ctx.fillStyle = `rgba(255,120,90,${.55 + .45 * ey})`;
    ctx.fillRect(X - 7, Y - 90, 4, 2); ctx.fillRect(X + 3, Y - 90, 4, 2);
    // 巨斧：起手抬过头，落斧后压到地面
    const lift = e.hmPh === 'raise' ? 1 : 0;
    const drop = e.hmPh === 'rest' ? 1 : 0;
    const ax0 = X + f * 16, ay0 = Y - 84 - lift * 18 + drop * 34;
    ctx.strokeStyle = '#1a1310'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(ax0, ay0); ctx.lineTo(ax0 + f * 12, ay0 - 34 - lift * 4); ctx.stroke();
    // 斧刃：刃背厚、刃口亮，不是一块白板
    const bx0 = ax0 + f * 12, by0 = ay0 - 38 - lift * 4;
    ctx.fillStyle = flash ? '#ffffff' : '#3a3d44';
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(bx0 + f * 26, by0 - 11);
    ctx.lineTo(bx0 + f * 31, by0 + 17);
    ctx.lineTo(bx0 + f * 4, by0 + 25);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = flash ? '#ffffff' : '#c9d3df';
    ctx.beginPath();
    ctx.moveTo(bx0 + f * 26, by0 - 11);
    ctx.lineTo(bx0 + f * 31, by0 + 17);
    ctx.lineTo(bx0 + f * 20, by0 + 12);
    ctx.lineTo(bx0 + f * 18, by0 - 6);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#5b636e';
    ctx.fillRect(bx0 - 1, by0 - 6, 5, 12);
    ctx.restore();
    // 起手：整片地面先亮红，告诉你这一斧子有多宽（世界坐标，跟判定一致）
    if (e.hmPh === 'raise') {
      const k = clamp(1 - e.hmT / .88, 0, 1);
      ctx.fillStyle = `rgba(255,110,80,${.07 + .15 * k})`;
      ctx.fillRect(SX - 178, SY - e.h, 356, e.h);
      ctx.strokeStyle = `rgba(255,140,110,${.30 + .45 * k})`; ctx.lineWidth = 3;
      ctx.strokeRect(SX - 178, SY - e.h, 356, e.h);
      ctx.fillStyle = `rgba(255,150,110,${.5 + .4 * k})`;
      ctx.fillRect(SX - 178, SY - 6, 356, 6);
    }
    eliteTag(e, SX, SY - e.h, '255,144,104', '#ff9068');
  }

  // 新精英接进渲染
  const _de3 = drawEnemy;
  drawEnemy = function (e) {
    if (e.k === 'vanguard') return drawVanguard(e);
    if (e.k === 'stalker') return drawStalker(e);
    if (e.k === 'headsman') return drawHeadsman(e);
    return _de3(e);
  };
  if (typeof drawStragglers === 'function') {
    const _str3 = drawStragglers;
    drawStragglers = function () {
      const lifted = [];
      for (const e of enemies) {
        if (e.k === 'vanguard' || e.k === 'stalker' || e.k === 'headsman') { lifted.push([e, e.h]); e.h += 24; }
      }
      try { _str3(); } finally { for (const p of lifted) p[0].h = p[1]; }
    };
  }

  // 精英行为挂在主循环上（base 的走动/普通挥砍照旧，特殊招在它之后盖上去）
  const _u3 = update;
  update = function (dt) {
    _u3.apply(this, arguments);
    if (!T.on) return;
    if (run.phase !== 'wave' && run.phase !== 'intro') return;
    for (const e of enemies) {
      if (e.k === 'vanguard') { vanguardTick(e, dt); bodyBlock(e); }
      else if (e.k === 'stalker') stalkerTick(e, dt);
      else if (e.k === 'headsman') { headsmanTick(e, dt); bodyBlock(e); }
    }
  };

  // 精英入塔：一层一只，放在队首（"一队最多 4 只"的裁剪不会把它裁掉）
  (function () {
    const add = (fi, wi, list) => {
      const lv = LVS[fi];
      if (!lv || !lv.waves || !lv.waves[wi]) return;
      lv.waves[wi].unshift.apply(lv.waves[wi], list);
    };
    add(8, 0, [{ k: 'vanguard', n: 1 }]);
    add(8, 1, [{ k: 'stalker', n: 1 }]);
    add(9, 0, [{ k: 'headsman', n: 1 }]);
    add(9, 1, [{ k: 'vanguard', n: 1 }]);
    add(10, 0, [{ k: 'vanguard', n: 1 }, { k: 'stalker', n: 1 }]);
    add(10, 1, [{ k: 'headsman', n: 1 }]);
  })();

  // ═══════════════════ 五·十 冰层：寒气 / 冻结 / 破冰 ═══════════════════
  // 用户要的"公平的冻结"：冻住不是等死 —— 按得越快冰壳碎得越快；
  // 破冰还会把贴脸的怪震开，给你反打窗口；冻结期间伤害减半。
  const FRZ = { t: 0, max: 0, mash: 0, cd: 0, imm: 0, ix: 0, iy: 0, src: '' };
  const CHILL = { n: 0, t: 0 };                    // 寒气 0~3 段，满 3 段冻住
  D.frz = FRZ; D.chill = CHILL;
  D.freeze = s => mxFreeze(s || 1.8, 'test');
  D.addChill = n => addChill(n || 1);

  const frostBossLive = () => enemies.some(e => !e.dead && e.hp > 0 && e.k === 'frostfang');

  function mxFreeze(sec, src) {
    if (FRZ.t > 0 || FRZ.cd > 0 || FRZ.imm > 0) return false;
    if (typeof cheat !== 'undefined' && cheat.god) return false;
    if (run.phase !== 'wave' && run.phase !== 'intro') return false;
    FRZ.t = sec; FRZ.max = sec; FRZ.mash = 0; FRZ.src = src || '';
    FRZ.cd = src === 'boss' ? 12 : 7;
    FRZ.ix = player.x; FRZ.iy = player.y;
    CHILL.n = 0; CHILL.t = 0;
    ringFx(player.x, player.y - 46, 96, '170,225,255', .3, 6);
    impact(2.2); shake = Math.max(shake, 3.4);
    floatText(player.x, player.y - 108, TR('冻住了 · 连点解冻', 'FROZEN · MASH TO BREAK'), '#cfeeff', 15);
    return true;
  }

  function frzBreakByMash() {
    const px = player.x, py = player.y;
    FRZ.t = 0; FRZ.mash = 0; FRZ.imm = 3.2;
    player.invT = Math.max(player.invT, .6);
    ringFx(px, py - 44, 158, '195,238,255', .34, 9);
    ringFx(px, py - 44, 96, '255,255,255', .22, 4);
    kick(px, py - 40, 26, { c: '#d8f2ff', sp0: 190, sp1: 660, grav: 150 });
    // 碎冰把围上来的怪震开（只推不伤，给你反打窗口）
    for (const e of enemies) {
      if (e.dead) continue;
      const d = e.x - px;
      if (Math.abs(d) < 170 && Math.abs(e.y - py) < 126) {
        e.vx += Math.sign(d || 1) * 240;
        e.stun = Math.max(e.stun || 0, e.boss ? .12 : .28);
        ringFx(e.x, e.y - e.h * .5, 40, '190,235,255', .26, 3);
      }
    }
    floatText(px, py - 106, TR('破 冰', 'SHATTERED'), '#e2f6ff', 17);
    impact(2.6); shake = Math.max(shake, 4.6);
  }

  // 寒气：每段单独计时，3.2 秒不续上就慢慢散掉
  function addChill(n) {
    if (FRZ.t > 0 || FRZ.imm > 0) return;
    CHILL.n = Math.min(3, CHILL.n + (n || 1)); CHILL.t = 3.2;
    if (CHILL.n >= 3) { mxFreeze(1.8, 'chill'); }
    else floatText(player.x, player.y - 100, CHILL.n >= 2 ? TR('寒 气 ②/③', 'CHILL 2/3') : TR('寒 气 ①/③', 'CHILL 1/3'), '#bfeaff', 12);
  }

  // 连点解冻：键盘按一次 13%，触屏点一下 13%，满 100% 立刻破冰
  const MASH_KEY = /^(KeyA|KeyD|KeyW|KeyS|ArrowLeft|ArrowRight|ArrowUp|ArrowDown|Space|KeyJ|KeyK|KeyL|KeyQ|KeyE|KeyF|ShiftLeft|ShiftRight)$/;
  addEventListener('keydown', ev => {
    if (FRZ.t <= 0 || ev.repeat) return;
    if (!MASH_KEY.test(ev.code || '')) return;
    FRZ.mash = Math.min(1, FRZ.mash + .13);
  }, true);
  addEventListener('pointerdown', () => {
    if (FRZ.t > 0) FRZ.mash = Math.min(1, FRZ.mash + .13);
  }, true);

  function frzTick(dt) {
    if (FRZ.cd > 0) FRZ.cd -= dt;
    if (FRZ.imm > 0) FRZ.imm -= dt;
    if (CHILL.t > 0) { CHILL.t -= dt; if (CHILL.t <= 0) CHILL.n = 0; }
    if (run.phase !== 'wave' && run.phase !== 'intro') { FRZ.t = 0; FRZ.mash = 0; return; }
    if (FRZ.t <= 0) return;
    FRZ.t -= dt;
    if (FRZ.mash >= 1 || FRZ.t <= 0) frzBreakByMash();
  }

  // 任何伤害进来都先过这里：冻结时伤害减半；冰 Boss 在场时，挨打就冻（时间更长）
  const _hurtP0 = hurtPlayer;
  hurtPlayer = function (d, srcX) {
    const hp0 = player.hp;
    const half = FRZ.t > 0 ? .5 : 1;
    _hurtP0.call(this, d * half, srcX);
    if (player.hp < hp0 && frostBossLive()) mxFreeze(2.4, 'boss');
  };

  // ── 霜守：冰层精英，不打远程，靠一口气把你冻住 ──
  ENEMY_DEF.frostward = {
    hp: 340, speed: 76, reach: 98, dmg: 18, tele: .72, w: 68, h: 128,
    color: '#1b3648', glow: '#bfeaff', name: '霜守', elite: true,
  };

  function frostwardTick(e, dt) {
    if (!eliteLive(e)) return;
    if (e.stun > 0) { e.fwPh = ''; e.state = 'idle'; return; }
    e.face = player.x < e.x ? -1 : 1;
    const dist = Math.abs(player.x - e.x);
    if (e.fwPh === 'breath') {
      e.state = 'tele'; e.atkT = 9; e.fwT -= dt;
      if (e.fwT <= 0) frostBreath(e);
      return;
    }
    if (e.fwPh === 'rest') {
      e.state = 'strike'; e.atkT = 9; e.fwT -= dt;
      if (e.fwT <= 0) { e.fwPh = ''; e.state = 'idle'; e.atkT = 0; e.cd = rand(1.8, 2.6); }
      return;
    }
    if (!e.fwPh) eliteFollow(e, dt, .55);
    if (e.state !== 'idle') return;          // 普通挥砍/受击交给 base，别抢它的招
    if (e.fwCd === undefined) e.fwCd = rand(1.6, 2.4);
    e.fwCd -= dt;
    if (e.fwCd > 0) return;
    if (dist > 260 || dist < 40) { e.fwCd = .5; return; }
    e.fwPh = 'breath'; e.fwT = .74; e.state = 'tele'; e.atkT = 9;
    e.fwCd = rand(6.0, 7.2);
    ringFx(e.x, e.y - 8, 72, '150,220,255', .3, 4);
    floatText(e.x, e.y - e.h - 14, TR('寒 雾', 'FROST BREATH'), '#bfeaff', 14);
  }

  function frostBreath(e) {
    const f = e.face, reach = 300, half = 96;
    arcFx(e.x + f * 26, e.y - e.h * .45, f > 0 ? 0 : Math.PI, reach, .42, { c: '190,235,255', w: 54, life: .34 });
    arcFx(e.x + f * 26, e.y - e.h * .45, f > 0 ? 0 : Math.PI, reach * .82, .38, { c: '255,255,255', w: 16, life: .2 });
    ringFx(e.x, e.y - 6, 110, '180,230,255', .3, 5);
    kick(e.x + f * 30, e.y - 30, 24, { c: '#cfeeff', dir: f > 0 ? 0 : Math.PI, sp0: 180, sp1: 620, grav: 40 });
    for (let i = 0; i < 12; i++) {
      parts.push({ x: e.x + f * rand(20, 260), y: e.y - rand(10, 96), vx: f * rand(20, 70), vy: -rand(6, 30),
        t: 0, life: rand(.22, .5), r: rand(1, 2.6), c: i % 3 ? '#bfeaff' : '#ffffff', grav: -20, drag: .93 });
    }
    const dx = (player.x - e.x) * f, dy = Math.abs(player.y - e.y);
    // 吐完的地面结了一层冰：站上去会滑（这就是"冰面滑地"的来处）
    addSlick(f > 0 ? e.x + 6 : e.x - 166, 160, e.y, 4.4);
    if (dx > -14 && dx < reach && dy < half + 20) {
      hurtPlayer(Math.round(e.dmg * .45), e.x);
      addChill(1);
      hitBurst(player.x, player.y - 44, f > 0 ? 0 : Math.PI, 2, '190,235,255');
      kick(player.x, player.y - 40, 16, { c: '#cfeeff', sp0: 120, sp1: 420, grav: 60 });
    } else {
      floatText(player.x, player.y - 92, TR('躲 开', 'DODGED'), '#bfeaff', 13);
    }
    e.fwPh = 'rest'; e.fwT = .95; e.state = 'strike'; e.atkT = 9;
  }

  function drawFrostward(e) {
    const { sx, sy, f } = enemyPose(e);
    const SX = Math.round(sx), SY = Math.round(sy), flash = e.flash > 0;
    const t = performance.now();
    const K = 1.42;
    eliteAura(SX, SY, '150,215,255');
    ctx.save();
    ctx.translate(SX, SY); ctx.scale(K, K);
    const X = 0, Y = 0;
    const { P, B } = pxBox(X, Y, flash);
    const tri = (pts, c) => {
      ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]);
      for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
      ctx.closePath(); ctx.fill();
    };
    shad(X, Y, 20);
    const ice = flash ? '#ffffff' : '#2b5f80';
    const iceL = flash ? '#ffffff' : '#5f9fc4';
    const iceD = flash ? '#ffffff' : '#16394f';
    // 腿：粗短，冰甲片压在外面
    B(-12, -26, 9, 26, '#14283a'); B(3, -26, 9, 26, '#14283a');
    P(-12, -8, 9, 8, '#1d3c52'); P(3, -8, 9, 8, '#1d3c52');
    P(-12, -22, 9, 3, iceD); P(3, -22, 9, 3, iceD);
    // 冰甲下摆：一溜冰棱
    B(-16, -50, 32, 26, '#1c3f57');
    for (let i = 0; i < 5; i++) tri([-16 + i * 7, -24, -9 + i * 7, -24, -12.5 + i * 7, -14], ice);
    // 胸甲 + 冰面裂纹
    B(-16, -70, 32, 24, ice);
    P(-16, -70, 32, 3, iceL);
    ctx.strokeStyle = 'rgba(230,250,255,.55)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-9, -66); ctx.lineTo(-4, -58); ctx.lineTo(-8, -52); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(7, -68); ctx.lineTo(3, -60); ctx.lineTo(9, -54); ctx.stroke();
    // 肩甲：冰刺朝上，比胸宽一圈
    B(-25, -76, 12, 12, iceL); B(13, -76, 12, 12, iceL);
    tri([-25, -76, -19, -76, -22, -88], '#e8faff');
    tri([13, -76, 19, -76, 16, -88], '#e8faff');
    // 头盔 + 两条冰蓝光缝
    B(-11, -92, 22, 18, iceD);
    P(-11, -92, 22, 3, iceL);
    ctx.fillStyle = 'rgba(3,8,14,.96)'; ctx.fillRect(X - 9, Y - 86, 18, 7);
    const eye = .55 + .45 * Math.sin(t * .008);
    ctx.fillStyle = `rgba(191,234,255,${eye})`;
    ctx.fillRect(X - 7, Y - 84, 5, 2); ctx.fillRect(X + 3, Y - 84, 5, 2);
    // 手臂 + 拳（前手举锤，后手垂着）
    const lift = e.fwPh === 'breath' ? 3 : 0;
    B(-27, -62, 9, 26, '#173a52');
    const fx0 = f > 0 ? 18 : -27;
    B(fx0, -62 - lift, 9, 26, '#173a52');
    P(f < 0 ? -28 : 17, -40 - lift, 11, 9, iceL);
    // 冰锤：锤柄从拳头里伸出去，起手时抬得更高
    const hx = X + f * 22, hy = Y - 40 - lift * 4;
    ctx.strokeStyle = '#0e2433'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + f * 3, hy - 30); ctx.stroke();
    const bx = hx + f * 3;
    ctx.fillStyle = iceL; ctx.fillRect(bx - 8, hy - 48, 16, 18);
    ctx.fillStyle = '#eafaff';
    for (let i = 0; i < 3; i++) ctx.fillRect(bx - 9 + i * 7, hy - 53, 4, 7);
    ctx.fillStyle = iceD; ctx.fillRect(bx - 8, hy - 32, 16, 3);
    // 嘴边的白气
    ctx.fillStyle = `rgba(200,240,255,${.2 + .25 * Math.abs(Math.sin(t * .006))})`;
    ctx.fillRect(X + f * 12, Y - 78, f * 7, 3);
    ctx.restore();
    // 蓄气：地上画出这口气的扇形（和判定一致，能看准了往两侧闪）
    if (e.fwPh === 'breath') {
      const k = clamp(1 - e.fwT / .74, 0, 1);
      const cx = SX + f * 26, cy = SY - e.h * .45, R = 300;
      const a0 = f > 0 ? -.42 : Math.PI - .42;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a0 + .84); ctx.closePath();
      ctx.fillStyle = `rgba(150,225,255,${.05 + .12 * k})`; ctx.fill();
      ctx.strokeStyle = `rgba(195,240,255,${.28 + .45 * k})`; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = `rgba(220,245,255,${.4 + .4 * k})`;
      ctx.fillRect(cx - 2, cy - 2, 4, 4);
    }
    eliteTag(e, SX, SY - e.h, '191,234,255', '#bfeaff');
  }

  // 霜守接进渲染 + 接进主循环
  const _de4 = drawEnemy;
  drawEnemy = function (e) {
    if (e.k === 'frostward') return drawFrostward(e);
    return _de4(e);
  };

  // 冻结的画面：冰壳 + 解冻进度 + 头顶寒气（画在世界层，跟人贴在一起）
  const _fx4 = drawFx;
  drawFx = function () {
    _fx4.apply(this, arguments);
    const px = Math.round(player.x - camera.x), py = Math.round(player.y - camera.y);
    if (CHILL.n > 0 && FRZ.t <= 0) {
      for (let i = 0; i < CHILL.n; i++) {
        const a = .45 + .25 * Math.sin(performance.now() * .006 + i);
        ctx.fillStyle = `rgba(191,234,255,${a})`;
        ctx.fillRect(px - 9 + i * 7, py - 108, 3, 5);
        ctx.fillRect(px - 10 + i * 7, py - 104, 5, 2);
      }
    }
    if (FRZ.t <= 0) return;
    const w = 22, h = 84, x = px - w, y = py - h;
    ctx.globalAlpha = .82;
    const g = ctx.createLinearGradient(x, y, x + w * 2, y + h);
    g.addColorStop(0, 'rgba(200,240,255,.58)');
    g.addColorStop(.5, 'rgba(140,205,240,.42)');
    g.addColorStop(1, 'rgba(215,245,255,.62)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w * 2, h);
    // 冰面切面：几道斜的高光，让冰壳看起来是"块冰"而不是一层蓝膜
    ctx.globalAlpha = .5;
    ctx.fillStyle = 'rgba(240,253,255,.5)';
    ctx.beginPath();
    ctx.moveTo(x, y + h * .30); ctx.lineTo(x + w * .62, y); ctx.lineTo(x + w * .62, y + h * .26);
    ctx.lineTo(x, y + h * .56); ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + w * 1.42, y + h * .48); ctx.lineTo(x + w * 2, y + h * .30);
    ctx.lineTo(x + w * 2, y + h * .62); ctx.lineTo(x + w * 1.42, y + h * .78); ctx.closePath(); ctx.fill();
    ctx.globalAlpha = 1;
    // 冰棱边缘
    ctx.strokeStyle = 'rgba(235,252,255,.85)'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const yy = y + (h / 6) * i, xx = x + (i % 2 ? 3 : 0);
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const yy = y + (h / 6) * i, xx = x + w * 2 - (i % 2 ? 3 : 0);
      if (i === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    // 解冻进度条（按得越快长得越快）
    const bw = 46, bx = px - bw / 2, by = py - h - 16;
    ctx.fillStyle = 'rgba(6,14,20,.72)'; ctx.fillRect(bx - 2, by - 2, bw + 4, 8);
    ctx.fillStyle = 'rgba(191,234,255,.95)'; ctx.fillRect(bx, by, bw * clamp(FRZ.mash, 0, 1), 4);
    ctx.fillStyle = 'rgba(255,255,255,.75)';
    ctx.fillRect(bx, by, 1, 4); ctx.fillRect(bx + bw - 1, by, 1, 4);
  };

  // 精英 tick 里补上霜守；冻结期间让杂兵上来围殴
  const _u4 = update;
  update = function (dt) {
    if (FRZ.t > 0) {
      // 冻住 = 真的动不了：清掉这一帧的输入，位置和速度也钉住（世界不暂停，敌人照样动）
      keys.clear(); pressed.clear();
      if (typeof vkeys !== 'undefined') { vkeys.clear(); vpressed.clear(); }
      mouse.down = false; mouse.clicked = false; mouse.next = false; mouse.dash = false;
    }
    _u4.apply(this, arguments);
    if (!T.on) return;
    frzTick(dt);
    if (FRZ.t > 0) {
      player.vx = 0; player.vy = 0;
      player.x = FRZ.ix; player.y = FRZ.iy;
      // 敌人不傻等：贴身怪往前挤、出手更勤，让你真的想快点敲碎冰
      for (const e of enemies) {
        if (e.dead || e.boss) continue;
        if (Math.abs(e.y - player.y) > 64) continue;
        const d = player.x - e.x;
        if (Math.abs(d) > 34) {
          const lo = e.pid ? e.pid.x + 14 : 24, hi = e.pid ? e.pid.x + e.pid.w - 14 : ARENA.w - 24;
          e.x = clamp(e.x + Math.sign(d) * e.speed * 1.3 * dt, lo, hi);
          e.face = Math.sign(d) || e.face;
        }
        if (e.state === 'idle') e.cd = Math.min(e.cd, .1);
      }
      const fb = enemies.find(e => !e.dead && e.hp > 0 && e.k === 'frostfang');
      if (fb && fb.blinkT !== undefined) fb.blinkT = Math.min(fb.blinkT, .3);
    }
    if (run.phase !== 'wave' && run.phase !== 'intro') return;
    for (const e of enemies) {
      if (e.k === 'frostward') { frostwardTick(e, dt); bodyBlock(e); }
    }
  };

  // 霜守入塔：霜蚀回廊（第 9 层）第二波，冰层里专治站原地射
  (function () {
    const add = (fi, wi, list) => {
      const lv = LVS[fi];
      if (!lv || !lv.waves || !lv.waves[wi]) return;
      lv.waves[wi].unshift.apply(lv.waves[wi], list);
    };
    add(8, 1, [{ k: 'frostward', n: 1 }]);
    add(11, 0, [{ k: 'frostward', n: 1 }]);
  })();

  // ═══════════════════ 五·十一 冰面 / 冰锥 / 冰柱囚笼 ═══════════════════
  // ① 冰面滑地：站上去会滑，松手还会往前搓一段（不冻人，纯失位）
  // ② 冰锥投掷：慢速追踪，能被攻击打碎，碎地留一小片减速冰渣
  // ③ 冰柱囚笼：霜牙半血时召冰柱把一小片地围起来，逼你贴身
  const SLICK = { list: [], vx: 0 };
  const CONES = [];
  const SLOWZ = [];
  let CAGE = null;
  D.slick = SLICK; D.cones = CONES; D.cage = () => CAGE;
  D.slickAdd = (x, w, y) => addSlick(x, w, y === undefined ? player.y : y, 5);
  D.coneAt = () => { const e = enemies.find(n => n.k === 'frostward'); if (e) throwCone(e); };

  // ── ① 冰面 ──
  function addSlick(x, w, y, life) {
    SLICK.list.push({ x: clamp(x, 30, ARENA.w - 30), y: y, w: clamp(w, 60, 300), t: 0, life: life || 4.2 });
    if (SLICK.list.length > 4) SLICK.list.shift();
  }
  const onSlick = () => SLICK.list.some(s => Math.abs(player.y - s.y) < 26 && player.x > s.x && player.x < s.x + s.w);

  // ── ② 冰锥 ──
  function throwCone(e) {
    const ax = player.x - e.x, ay = (player.y - 40) - (e.y - e.h * .55);
    const ang = Math.atan2(ay, ax);
    CONES.push({ x: e.x + e.face * 20, y: e.y - e.h * .55, vx: Math.cos(ang) * 210, vy: Math.sin(ang) * 210,
      t: 0, life: 3.4, dmg: Math.round(e.dmg * .6) });
    ringFx(e.x + e.face * 20, e.y - e.h * .55, 42, '190,235,255', .22, 3);
    kick(e.x + e.face * 20, e.y - e.h * .55, 10, { c: '#cfeeff', dir: ang, sp0: 120, sp1: 380, grav: 30, l0: .1, l1: .3 });
    if (CONES.length > 6) CONES.shift();
  }
  function coneShatter(c, byBlade) {
    ringFx(c.x, c.y, 58, '200,240,255', .26, 4);
    kick(c.x, c.y, 14, { c: '#dff4ff', sp0: 140, sp1: 480, grav: 90, l0: .1, l1: .4 });
    SLOWZ.push({ x: c.x, y: c.y + 26, w: 116, t: 0, life: 1.5 });
    if (SLOWZ.length > 4) SLOWZ.shift();
    if (byBlade) floatText(c.x, c.y - 16, TR('打 碎', 'SHATTERED'), '#cfeeff', 12);
  }

  // ── ③ 冰柱囚笼 ──
  function riseCage(e) {
    const pp = platAt(player.x) || e.pid || L().plats[0];
    const half = 132;
    const x0 = clamp(player.x - half, pp.x + 24, pp.x + pp.w - 24);
    const x1 = clamp(player.x + half, pp.x + 24, pp.x + pp.w - 24);
    if (x1 - x0 < 150) return false;
    CAGE = { x0: x0, x1: x1, y: pp.y, t: 0, life: 6.4, warn: .55 };
    fsWarn('150,220,255', TR('冰柱合围', 'ICE CAGE'), .9);
    floatText(e.x, e.y - e.h - 20, TR('冰 柱 囚 笼', 'ICE CAGE'), '#bfeaff', 17);
    impact(2.4); shake = Math.max(shake, 4);
    return true;
  }

  // ── 主循环：滑地 / 冰锥 / 囚笼 ──
  const _u5 = update;
  update = function (dt) {
    _u5.apply(this, arguments);
    if (!T.on) return;
    const live = run.phase === 'wave' || run.phase === 'intro';

    // 冰面
    for (const s of SLICK.list) s.t += dt;
    SLICK.list = SLICK.list.filter(s => s.t < s.life);
    if (FRZ.t <= 0 && live) {
      if (onSlick()) {
        // 同向加速跟得上，松手/掉头才打滑（不然刚从冰上起步就先卡半秒，手感像卡了）
        const tgt = player.vx || 0;
        let k;
        if (tgt === 0) k = 3.0;
        else if (SLICK.vx * tgt < 0) k = 1.2;
        else k = Math.abs(tgt) > Math.abs(SLICK.vx) ? 9 : 4;
        SLICK.vx += (tgt - SLICK.vx) * Math.min(1, dt * k);
        player.x = clamp(player.x + (SLICK.vx - tgt) * dt, 40, ARENA.w - 40);
      } else {
        SLICK.vx += (0 - SLICK.vx) * Math.min(1, dt * 9);
      }
    }

    // 冰锥
    for (const c of CONES) {
      c.t += dt;
      const want = Math.atan2((player.y - 40) - c.y, player.x - c.x);
      const cur = Math.atan2(c.vy, c.vx);
      const sp = Math.hypot(c.vx, c.vy) || 1;
      let d = want - cur;
      while (d > Math.PI) d -= Math.PI * 2;
      while (d < -Math.PI) d += Math.PI * 2;
      const a = cur + clamp(d, -.5, .5) * .9 * dt;
      c.vx = Math.cos(a) * sp; c.vy = Math.sin(a) * sp;
      c.x += c.vx * dt; c.y += c.vy * dt;
      // 玩家自己的弹能把它打碎
      for (const b of blades) {
        if (c.dead || b.side !== 'p' || b.t >= b.life) continue;
        if (Math.hypot(b.x - c.x, b.y - c.y) < 34) { c.dead = true; coneShatter(c, true); break; }
      }
      if (c.dead) continue;
      if (Math.abs(c.x - player.x) < 24 && Math.abs(c.y - (player.y - 40)) < 44) {
        c.dead = true;
        hurtPlayer(c.dmg, c.x);
        addChill(1);
        hitBurst(player.x, player.y - 42, 0, 1.8, '190,235,255');
        coneShatter(c, false);
      }
      if (c.t > c.life || c.x < -40 || c.x > ARENA.w + 40) c.dead = true;
    }
    for (let i = CONES.length - 1; i >= 0; i--) if (CONES[i].dead) CONES.splice(i, 1);

    // 冷渣减速区（复用主循环的 slowT，别再自己算一套）
    for (const z of SLOWZ) z.t += dt;
    for (let i = SLOWZ.length - 1; i >= 0; i--) if (SLOWZ[i].t > SLOWZ[i].life) SLOWZ.splice(i, 1);
    if (live) for (const z of SLOWZ) {
      if (Math.abs(player.y - z.y) < 30 && Math.abs(player.x - z.x) < z.w * .5) player.slowT = Math.max(player.slowT, .18);
    }

    // 冰柱囚笼：霜牙半血触发一次，关住你和它
    for (const e of enemies) {
      if (e.dead || e.k !== 'frostfang' || e.caged) continue;
      if (e.hp > e.maxhp * .5) continue;
      if (riseCage(e)) e.caged = true;
    }
    if (CAGE) {
      CAGE.t += dt;
      if (CAGE.t > CAGE.life) CAGE = null;
      else if (CAGE.t > CAGE.warn) {
        player.x = clamp(player.x, CAGE.x0 + 12, CAGE.x1 - 12);
        for (const e of enemies) {
          if (e.dead || !e.boss) continue;
          if (Math.abs(e.y - CAGE.y) > 90) continue;
          e.x = clamp(e.x, CAGE.x0 + 30, CAGE.x1 - 30);
        }
      }
    }

    // 霜守：离得远就扔冰锥（寒雾够不到），近了才是寒雾
    for (const e of enemies) {
      if (e.dead || e.k !== 'frostward') continue;
      if (e.coWind > 0) {                 // 举锥子的读招，给玩家时间侧移
        e.coWind -= dt; e.state = 'tele'; e.atkT = 9;
        if (e.coWind <= 0) { throwCone(e); e.state = 'idle'; e.atkT = 0; }
        continue;
      }
      if (e.coCd === undefined) e.coCd = rand(2.4, 3.2);
      e.coCd -= dt;
      if (e.coCd > 0) continue;
      const d = Math.abs(player.x - e.x);
      if (d < 300 || e.state !== 'idle' || e.stun > 0) { e.coCd = .4; continue; }
      e.coCd = rand(5.0, 6.4);
      e.coWind = .5;
      ringFx(e.x + e.face * 16, e.y - e.h * .55, 40, '190,235,255', .26, 3);
    }
  };

  // 画：冰面 / 冰锥 / 冷渣 / 冰柱（都在世界层，跟墙地面同坐标）
  const _fx5 = drawFx;
  drawFx = function () {
    _fx5.apply(this, arguments);
    const CX = camera.x, CY = camera.y;
    for (const s of SLICK.list) {
      const k = 1 - s.t / s.life;
      const sx = s.x - CX, sy = s.y - CY;
      ctx.globalAlpha = .30 + .35 * k;
      ctx.fillStyle = 'rgba(150,215,245,.75)';
      ctx.fillRect(sx, sy - 4, s.w, 6);
      ctx.globalAlpha = .55 + .4 * k;
      ctx.fillStyle = 'rgba(235,252,255,.75)';
      for (let i = 0; i < 5; i++) ctx.fillRect(sx + 8 + i * (s.w - 16) / 4, sy - 3, 10, 1);
      ctx.globalAlpha = 1;
    }
    for (const z of SLOWZ) {
      const k = 1 - z.t / z.life;
      const sx = z.x - CX, sy = z.y - CY;
      ctx.globalAlpha = .22 + .3 * k;
      ctx.fillStyle = 'rgba(170,225,250,.8)';
      ctx.fillRect(sx - z.w * .5, sy - 3, z.w, 5);
      ctx.globalAlpha = 1;
    }
    // 举锥子的预警：一条细虚线指向你（看得见才躲得开）
    for (const e of enemies) {
      if (e.dead || e.k !== 'frostward' || !(e.coWind > 0)) continue;
      const ax = e.x + e.face * 16 - CX, ay = e.y - e.h * .55 - CY;
      const bx = player.x - CX, by = player.y - 40 - CY;
      ctx.save();
      ctx.strokeStyle = 'rgba(190,235,255,' + (.35 + .35 * Math.abs(Math.sin(performance.now() * .012))) + ')';
      ctx.lineWidth = 1.4; ctx.setLineDash([6, 7]);
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      ctx.restore();
    }
    for (const c of CONES) {
      const sx = c.x - CX, sy = c.y - CY;
      const a = Math.atan2(c.vy, c.vx);
      ctx.save();
      ctx.translate(sx, sy); ctx.rotate(a);
      ctx.fillStyle = 'rgba(120,200,235,.35)';
      ctx.beginPath(); ctx.moveTo(-20, -6); ctx.lineTo(2, -8); ctx.lineTo(2, 8); ctx.lineTo(-20, 6); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#e8fbff';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-8, -7); ctx.lineTo(-3, 0); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#7fc9e8';
      ctx.beginPath(); ctx.moveTo(16, 0); ctx.lineTo(-3, 0); ctx.lineTo(-8, 7); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    if (CAGE) {
      const k = CAGE.t < CAGE.warn ? CAGE.t / CAGE.warn : (CAGE.t > CAGE.life - .6 ? Math.max(0, (CAGE.life - CAGE.t) / .6) : 1);
      const top = CAGE.y - CY, hh = 96;
      for (const cx of [CAGE.x0, CAGE.x1]) {
        const sx = cx - CX;
        ctx.globalAlpha = .85 * k;
        ctx.fillStyle = 'rgba(120,195,235,.85)';
        ctx.fillRect(sx - 7, top - hh * k, 14, hh * k);
        ctx.fillStyle = 'rgba(225,248,255,.9)';
        ctx.fillRect(sx - 7, top - hh * k, 4, hh * k);
        ctx.fillStyle = 'rgba(60,130,175,.9)';
        ctx.fillRect(sx + 3, top - hh * k, 4, hh * k);
        // 顶端冰尖
        ctx.fillStyle = 'rgba(235,252,255,.95)';
        ctx.beginPath();
        ctx.moveTo(sx - 8, top - hh * k);
        ctx.lineTo(sx, top - hh * k - 16 * k);
        ctx.lineTo(sx + 8, top - hh * k);
        ctx.closePath(); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  };

  // ═══════════════════ 六、v0.9：怪太弱 → 血量按玩家的实际输出定 ═══════════════════
  // 上一版方向搞反了：最基础的远程攻击一两下就把怪打死，战斗没过程。
  // 现在每只怪生成时看玩家最近一下能打多少，按"小怪 7 下 / 精英 13 下 / Boss 22 下"的血量出场，
  // 换更强的技能也照样耐打；想整体再硬/再软，只改 HITS 这三个数字。
  const HITSTAT = { avg: 0 };
  const _dmg9 = damageEnemy;
  damageEnemy = function (e, dmg, kx, crit, headOk, final) {
    if (e && !e.dead && typeof dmg === 'number' && dmg > 0 && dmg < 1e6) {
      // v0.15：以前这里取 min(dmg, e.maxhp)，打小怪时采样永远被对方的血量截断，
      // 于是后面所有小怪的血量也被压低 —— 这就是"两下打死一只"的根因。现在取真实单击伤害。
      // 采样要跟 damageEnemy 内部一样的结算口径（角色系数 / Boss 技倍数），否则会少算两三成。
      let v = dmg;
      if (!final) {
        try {
          if (typeof CH === 'function') v *= CH().dmg;
          if (typeof bsDmgK === 'function') v *= bsDmgK();
        } catch (_) { }
      }
      HITSTAT.avg = HITSTAT.avg > 0 ? HITSTAT.avg * .90 + v * .10 : v;
    }
    return _dmg9.apply(this, arguments);
  };

  const HITS = { normal: 10, elite: 17, boss: 28 };
  const MOB_HP = { normal: 1.25, elite: 1.2, boss: 1.05 };   // 底线：至少比原来耐打这么多
  const HITS_SEED = 16;                                       // 还没打过任何东西时的默认单击伤害

  const _spawn9 = spawnAt;
  spawnAt = function (kind, x, y, pid, tune) {
    const e = _spawn9.apply(this, arguments);
    if (!e || !e.maxhp) return e;
    const tier = (e.boss || kind === 'boss' || kind === 'boss2') ? 'boss' : (e.elite ? 'elite' : 'normal');
    const floorHp = e.maxhp * MOB_HP[tier];
    const per = HITSTAT.avg > 0 ? HITSTAT.avg : HITS_SEED;
    const wantHp = per * HITS[tier];
    // v0.15：去掉原来的 floorHp*14 上限 —— 高伤流派会被上限压回"三下打死"，上限一去掉才真的按"几下"算
    const hp = Math.round(Math.max(floorHp, wantHp));
    e.maxhp = Math.max(1, hp); e.hp = e.maxhp;
    return e;
  };
  D.hitStat = HITSTAT;   // 调试用：看最近的平均单击伤害

  // 塔里挨打留一点点缓冲（怪血厚了、围上来更久，别一被包就秒）
  // 另外加一道"防连击"闸：0.45 秒内第二次挨打只算一半 —— 就算哪天冒出绕过无敌帧的高频伤害，
  // 也绝不可能变成"每一帧都掉血"的真伤。
  const HURTGAP = .45;
  let lastHurtAt = -9;
  const _hurt9 = hurtPlayer;
  hurtPlayer = function (d, srcX) {
    const hp0 = player.hp;
    const now = performance.now() / 1000;
    let dd = T.on ? d * .85 : d;
    if (now - lastHurtAt < HURTGAP) dd *= .5;
    _hurt9.call(this, dd, srcX);
    if (player.hp < hp0 - .01) lastHurtAt = now;
  };

  // 怪的攻击间隔加长（之前 1.9~2.9 秒一轮，太快了）
  ENEMY_DEF.frostbinder.shot.cd0 = 3.4;
  ENEMY_DEF.frostbinder.shot.cd1 = 4.6;
  ENEMY_DEF.pendulum.shot.cd0 = 2.6; ENEMY_DEF.pendulum.shot.cd1 = 3.8;
  ENEMY_DEF.mirror.shot.cd0 = 2.2; ENEMY_DEF.mirror.shot.cd1 = 3.2;

  // ⑦ 更浓的冰：极光 / 远处冰峰 / 顶端垂冰 / 平台冰晶闪点
  const _frostBack8 = frostBack;
  frostBack = function () {
    const amt = frostAmt(); if (!amt) return;
    const t = performance.now();
    ctx.save();
    // 极光带：三条缓慢起伏的光
    const cols = ['130,215,255', '150,240,220', '100,170,240'];
    const als = [.05, .042, .055], sps = [.00017, .00026, .00011];
    for (let bi = 0; bi < 3; bi++) {
      ctx.globalAlpha = amt * als[bi];
      ctx.fillStyle = 'rgb(' + cols[bi] + ')';
      const baseY = 20 + bi * 26;
      ctx.beginPath();
      ctx.moveTo(0, baseY);
      for (let x = 0; x <= VW; x += 14) {
        ctx.lineTo(x, baseY + Math.sin(x * .0055 + t * sps[bi] + bi * 2) * 15
          + Math.sin(x * .017 - t * sps[bi] * 1.6) * 6);
      }
      ctx.lineTo(VW, -6); ctx.lineTo(0, -6); ctx.closePath(); ctx.fill();
    }
    // 远处冰峰剪影（视差 .3）
    ctx.globalAlpha = amt * .45;
    ctx.fillStyle = 'rgba(24,54,84,.55)';
    const span = VW + 300;
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 240 - camera.x * .3) % span + span) % span - 150;
      const pw = 150 + (i % 3) * 40, ph = 118 + (i % 2) * 48;
      ctx.beginPath();
      ctx.moveTo(bx - pw / 2, FLOOR);
      ctx.lineTo(bx - pw * .12, FLOOR - ph);
      ctx.lineTo(bx + pw * .18, FLOOR - ph * .72);
      ctx.lineTo(bx + pw / 2, FLOOR);
      ctx.closePath(); ctx.fill();
    }
    _frostBack8.call(this, arguments);
    // 顶端垂冰
    ctx.globalAlpha = amt * .5;
    const span2 = VW + 140;
    for (let i = 0; i < 13; i++) {
      const bx = ((i * 131 - camera.x * .1) % span2 + span2) % span2 - 70;
      const hh = 26 + ((i * 47) % 52);
      ctx.fillStyle = 'rgba(196,236,255,.42)';
      ctx.beginPath();
      ctx.moveTo(bx - 5, -4); ctx.lineTo(bx + 5, -4); ctx.lineTo(bx, hh);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(240,252,255,.7)';
      ctx.fillRect(Math.round(bx) - 1, 0, 2, Math.round(hh * .5));
    }
    // 平台上的冰晶闪点
    const plats = (typeof L === 'function' && L().plats) || [];
    for (let pi = 0; pi < plats.length; pi++) {
      const pl = plats[pi];
      for (let i = 0; i < pl.w; i += 74) {
        const wx = pl.x + i + 18, sx = Math.round(wx - camera.x);
        if (sx < -6 || sx > VW + 6) continue;
        const k = Math.sin(t / 380 + (wx | 0) + pi * 2.1);
        if (k < .55) continue;
        ctx.fillStyle = 'rgba(236,252,255,' + (.6 * (k - .55) / .45).toFixed(2) + ')';
        ctx.fillRect(sx, Math.round(pl.y - 7), 3, 1);
        ctx.fillRect(sx + 1, Math.round(pl.y - 9), 1, 1);
      }
    }
    ctx.restore();
  };

  // 冰屑：前面再飘一层细冰碴，风一吹会横着走
  const _frostSnow8 = frostSnow;
  const CRYS = [];
  for (let i = 0; i < 16; i++) {
    CRYS.push({ x: Math.random() * VW, y: Math.random() * VH, r: 9 + Math.random() * 14,
      ph: Math.random() * 6.28, vy: 12 + Math.random() * 22 });
  }
  let crysLast = performance.now();
  frostSnow = function () {
    const amt = frostAmt(); if (!amt) { _frostSnow8(); return; }
    _frostSnow8();
    const now = performance.now();
    const dt = Math.min(.05, (now - crysLast) / 1000); crysLast = now;
    ctx.save(); ctx.globalAlpha = amt * .55;
    for (const c of CRYS) {
      c.y += c.vy * dt;
      c.x += (Math.sin(now / 1100 + c.ph) * 10 + 16) * dt;
      if (c.y > VH + 12) { c.y = -12; c.x = Math.random() * VW; }
      if (c.x > VW + 12) c.x = -12;
      const sx = Math.round(c.x - camera.x * .06), sy = Math.round(c.y);
      ctx.fillStyle = 'rgba(214,246,255,.7)';
      ctx.fillRect(sx, sy, 2, Math.max(2, Math.round(c.r * .5)));
      ctx.fillStyle = 'rgba(255,255,255,.85)';
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.restore();
  };

  // ⑧ 大件冰景：冰封拱门 / 冰壳地面 / 漂浮冰晶 / 更密的雪
  for (let i = 0; i < 90; i++) {
    SNOW.push({ x: Math.random() * VW, y: Math.random() * VH,
      r: Math.random() < .3 ? 3 : Math.random() < .55 ? 2 : 1,
      vy: 16 + Math.random() * 44, ph: Math.random() * 6.28, k: .25 + Math.random() * .8 });
  }

  const ARCHES = [150, 560, 1010, 1420];
  const _frostBack9 = frostBack;
  frostBack = function () {
    const amt = frostAmt(); if (!amt) return;
    ctx.save(); ctx.globalAlpha = amt * .78;
    for (let i = 0; i < ARCHES.length; i++) {
      const sx = Math.round(ARCHES[i] - camera.x * .5);
      if (sx < -180 || sx > VW + 180) continue;
      const hh = 210 + (i % 2) * 60;
      // 两根冰柱
      ctx.fillStyle = 'rgba(96,168,210,.62)';
      ctx.fillRect(sx - 96, FLOOR - hh, 22, hh);
      ctx.fillRect(sx + 74, FLOOR - hh, 22, hh);
      ctx.fillStyle = 'rgba(196,238,255,.4)';
      ctx.fillRect(sx - 96, FLOOR - hh, 7, hh);
      ctx.fillRect(sx + 74, FLOOR - hh, 7, hh);
      // 拱顶：小方块拼弧
      ctx.fillStyle = 'rgba(96,168,210,.62)';
      for (let k = 0; k <= 10; k++) {
        const ang = Math.PI * (k / 10);
        const px = sx - 85 + Math.cos(ang) * 85;
        const py = FLOOR - hh - Math.sin(ang) * 52;
        ctx.fillRect(Math.round(px) - 8, Math.round(py), 16, 12);
      }
      // 拱沿垂冰
      ctx.fillStyle = 'rgba(226,248,255,.5)';
      for (let k = 1; k < 10; k += 2) {
        const ang = Math.PI * (k / 10);
        const px = sx - 85 + Math.cos(ang) * 85;
        const py = FLOOR - hh - Math.sin(ang) * 52 + 12;
        ctx.fillRect(Math.round(px) - 1, Math.round(py), 2, 5 + (k % 4) * 3);
      }
    }
    ctx.restore();
    _frostBack9.call(this);
  };

  // 冰壳地面 + 漂浮冰晶（画在平台之后、角色之前）
  const _frostFront9 = frostFront;
  frostFront = function () {
    _frostFront9.call(this);
    const amt = frostAmt(); if (!amt) return;
    const t = performance.now();
    const lv = L();
    ctx.save();
    for (const p of lv.plats) {
      const sx = Math.round(p.x - camera.x), sy = Math.round(p.y - camera.y);
      if (sx > VW + 100 || sx + p.w < -100) continue;
      ctx.globalAlpha = amt;
      const g = ctx.createLinearGradient(0, sy, 0, sy + 18);
      g.addColorStop(0, 'rgba(198,238,255,.40)');
      g.addColorStop(1, 'rgba(150,212,248,.05)');
      ctx.fillStyle = g;
      ctx.fillRect(sx, sy, p.w, 18);
      // 会缓慢移过的反光条
      for (let i = 0; i < p.w; i += 54) {
        const ox = (i + (t * .02) % 54) | 0;
        ctx.fillStyle = 'rgba(240,253,255,.14)';
        ctx.fillRect(sx + ox, sy + 2, 16, 1);
      }
      // 冰裂纹
      ctx.strokeStyle = 'rgba(214,244,255,.18)';
      ctx.lineWidth = 1;
      for (let i = 14; i < p.w; i += 61) {
        ctx.beginPath();
        ctx.moveTo(sx + i, sy + 3);
        ctx.lineTo(sx + i + 8, sy + 9);
        ctx.lineTo(sx + i + 3, sy + 15);
        ctx.stroke();
      }
    }
    // 漂浮冰晶
    for (let i = 0; i < 10; i++) {
      const cx2 = ((i * 173 + t * .018 * (i % 2 ? 1 : -1)) % (VW + 80) + VW + 80) % (VW + 80) - 40;
      const cy = 96 + ((i * 97) % Math.max(120, VH - 200)) + Math.sin(t / 700 + i) * 10;
      const tw = .45 + .55 * Math.abs(Math.sin(t / 500 + i * 2));
      ctx.globalAlpha = amt * .55 * tw;
      ctx.fillStyle = 'rgba(226,248,255,.95)';
      ctx.fillRect(Math.round(cx2), Math.round(cy) - 4, 2, 8);
      ctx.fillRect(Math.round(cx2) - 2, Math.round(cy) - 1, 6, 2);
      ctx.fillStyle = 'rgba(255,255,255,.9)';
      ctx.fillRect(Math.round(cx2), Math.round(cy) - 4, 2, 2);
    }
    ctx.restore();
  };

  // ⑨ Boss 细节层：剪影和厚重感保留，身上补甲片 / 铆钉 / 肩甲 / 胸口核心 / 磨损 / 甲裙
  const ICE_BOSS = { frostfang: 1, boss2: 1 };
  function bossDetail(e) {
    const sx = Math.round(e.x - camera.x), sy = Math.round(e.y - camera.y);
    const w = e.w, h = e.h, t = performance.now();
    const ice = !!ICE_BOSS[e.k];
    const ph = e.phase || 1;
    ctx.save();
    // 跟原剪影同一条轮廓裁一下，细节不会跑到身体外面
    ctx.beginPath();
    ctx.moveTo(sx - w * .5, sy);
    ctx.lineTo(sx - w * .38, sy - h * .78);
    ctx.quadraticCurveTo(sx, sy - h - 6, sx + w * .38, sy - h * .78);
    ctx.lineTo(sx + w * .5, sy);
    ctx.closePath();
    ctx.clip();
    const LI = ice ? '220,246,255' : '255,214,196';
    const DK = ice ? '20,52,82' : '34,8,16';
    // 甲片横缝：分段（不是一条通到底的条纹），每段上沿提亮、下沿压暗
    const seams = [.22, .42, .62];
    const segs = [[-.46, -.17], [-.10, .12], [.17, .46]];
    for (const k of seams) {
      const yy = Math.round(sy - h * k);
      for (const [a, b] of segs) {
        const x0 = Math.round(sx + w * a), x1 = Math.round(sx + w * b);
        ctx.fillStyle = 'rgba(0,0,0,.34)'; ctx.fillRect(x0, yy, x1 - x0, 2);
        ctx.fillStyle = `rgba(${LI},.10)`; ctx.fillRect(x0, yy - 1, x1 - x0, 1);
      }
    }
    // 竖向甲缝：把正面分成三块板
    for (const vx of [-.13, .13]) {
      ctx.fillStyle = 'rgba(0,0,0,.24)';
      ctx.fillRect(Math.round(sx + w * vx), Math.round(sy - h * .72), 1, Math.round(h * .4));
    }
    // 竖向中缝
    ctx.fillStyle = 'rgba(0,0,0,.22)';
    ctx.fillRect(sx - 1, Math.round(sy - h * .74), 2, Math.round(h * .74));
    // 铆钉
    for (const k of seams) {
      const yy = Math.round(sy - h * k) + 5;
      for (let i = -2; i <= 2; i++) {
        const xx = Math.round(sx + i * w * .17);
        ctx.fillStyle = `rgba(${LI},.5)`;
        ctx.fillRect(xx, yy, 2, 2);
        ctx.fillStyle = 'rgba(0,0,0,.45)';
        ctx.fillRect(xx, yy + 2, 2, 1);
      }
    }
    // 肩甲（斜切的一块板，带边光）
    const shY = sy - h * .79;
    for (const s of [-1, 1]) {
      const bx = sx + s * w * .28;
      ctx.fillStyle = ice ? 'rgba(112,182,220,.55)' : 'rgba(112,34,56,.6)';
      ctx.beginPath();
      ctx.moveTo(bx, shY - h * .05);
      ctx.lineTo(bx + s * w * .18, shY - h * .01);
      ctx.lineTo(bx + s * w * .15, shY + h * .09);
      ctx.lineTo(bx - s * w * .02, shY + h * .07);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = `rgba(${LI},.42)`; ctx.lineWidth = 1; ctx.stroke();
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.fillRect(Math.round(bx + s * w * .02), Math.round(shY + h * .075), Math.round(w * .12), 2);
    }
    // 胸口核心：菱形符文，按阶段亮几格
    const cy = sy - h * .5;
    const pulse = .5 + .5 * Math.sin(t * .004);
    ctx.fillStyle = ice ? `rgba(180,235,255,${(.32 + pulse * .3).toFixed(2)})`
      : `rgba(255,86,116,${(.28 + pulse * .3).toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(sx, cy - h * .075); ctx.lineTo(sx + w * .11, cy);
    ctx.lineTo(sx, cy + h * .075); ctx.lineTo(sx - w * .11, cy);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillRect(sx - 1, cy - 1, 2, 2);
    for (let i = 0; i < ph; i++) {
      ctx.fillStyle = ice ? 'rgba(200,240,255,.85)' : 'rgba(255,150,170,.85)';
      ctx.fillRect(sx - w * .06 + i * 5, cy + h * .09, 3, 2);
    }
    // 磨损刮痕
    ctx.strokeStyle = ice ? 'rgba(226,248,255,.16)' : 'rgba(255,206,210,.13)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const xx = Math.round(sx - w * .3 + ((i * 37) % Math.max(8, Math.round(w * .6))));
      const yy = Math.round(sy - h * (.18 + ((i * 13) % Math.max(2, Math.round(h * .45)))));
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + 7, yy + 4); ctx.stroke();
    }
    // 甲裙：下摆垂下来的一片片铁叶
    for (let i = -3; i <= 3; i++) {
      const cx3 = sx + i * w * .13;
      const bw = w * .075, bh = h * (.09 + ((i * 7) % 4) * .018);
      ctx.fillStyle = `rgba(${DK},.85)`;
      ctx.beginPath();
      ctx.moveTo(cx3 - bw, sy - h * .17);
      ctx.lineTo(cx3 + bw, sy - h * .17);
      ctx.lineTo(cx3 + bw * .62, sy - h * .17 + bh);
      ctx.lineTo(cx3 - bw * .68, sy - h * .17 + bh * .82);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = `rgba(${LI},.10)`;
      ctx.fillRect(Math.round(cx3 - bw), Math.round(sy - h * .17), Math.round(bw * 2), 1);
    }
    // 冰系 Boss：甲片缝里长出碎冰
    if (ice) {
      for (let i = 0; i < 6; i++) {
        const xx = Math.round(sx - w * .38 + ((i * 43) % Math.max(8, Math.round(w * .76))));
        const yy = Math.round(sy - h * (.24 + (i % 3) * .19));
        ctx.fillStyle = 'rgba(224,246,255,.34)';
        ctx.fillRect(xx, yy, 3, 5);
        ctx.fillRect(xx + 1, yy + 5, 1, 3);
      }
    }
    // 体积感：左亮右暗的侧光 + 顶部顶光，身体不再是一块平涂
    const vg = ctx.createLinearGradient(sx - w * .5, 0, sx + w * .5, 0);
    vg.addColorStop(0, `rgba(${LI},.15)`);
    vg.addColorStop(.30, `rgba(${LI},.04)`);
    vg.addColorStop(.70, 'rgba(0,0,0,.12)');
    vg.addColorStop(1, 'rgba(0,0,0,.32)');
    ctx.fillStyle = vg; ctx.fillRect(sx - w, sy - h, w * 2, h);
    const tg = ctx.createLinearGradient(0, sy - h, 0, sy - h * .58);
    tg.addColorStop(0, `rgba(${LI},.17)`); tg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tg; ctx.fillRect(sx - w, sy - h, w * 2, h * .45);
    // 左右轮廓内侧各压一道暗边，形体更实
    const eg = ctx.createLinearGradient(sx - w * .5, 0, sx + w * .5, 0);
    eg.addColorStop(0, 'rgba(0,0,0,.22)'); eg.addColorStop(.14, 'rgba(0,0,0,0)');
    eg.addColorStop(.86, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,.26)');
    ctx.fillStyle = eg; ctx.fillRect(sx - w * .5, sy - h, w, h);

    // 配件①：腰带 + 金属带扣
    const beltY = Math.round(sy - h * .30);
    const beltH = Math.max(4, Math.round(h * .034));
    ctx.fillStyle = ice ? 'rgba(22,42,62,.88)' : 'rgba(28,12,18,.88)';
    ctx.fillRect(Math.round(sx - w * .35), beltY, Math.round(w * .70), beltH);
    ctx.fillStyle = `rgba(${LI},.16)`;
    ctx.fillRect(Math.round(sx - w * .35), beltY, Math.round(w * .70), 1);
    const bk = Math.max(6, Math.round(w * .075));
    ctx.fillStyle = ice ? 'rgba(150,206,236,.75)' : 'rgba(206,162,80,.78)';
    ctx.fillRect(Math.round(sx - bk * .5), beltY - 1, bk, beltH + 2);
    ctx.fillStyle = 'rgba(0,0,0,.55)';
    ctx.fillRect(sx - 1, beltY + 1, 2, beltH - 1);
    // 腰带下垂的三条挂链
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    for (const dx of [-.26, -.20, .22]) {
      const lx = Math.round(sx + w * dx);
      for (let i = 0; i < 4; i++) ctx.fillRect(lx + (i % 2), beltY + beltH + i * 4, 2, 3);
    }
    // 配件②：斜挎胸带，压住胸口到右腰
    const sx1 = sx - w * .28, sy1 = sy - h * .775, sx2 = sx + w * .24, sy2 = sy - h * .33;
    ctx.save();
    ctx.lineCap = 'butt';
    ctx.strokeStyle = ice ? 'rgba(28,56,80,.85)' : 'rgba(36,14,20,.85)';
    ctx.lineWidth = Math.max(3, Math.round(w * .05));
    ctx.beginPath(); ctx.moveTo(sx1, sy1); ctx.lineTo(sx2, sy2); ctx.stroke();
    ctx.strokeStyle = `rgba(${LI},.20)`; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(sx1, sy1 - 1); ctx.lineTo(sx2, sy2 - 1); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const u = (i + .5) / 5;
      ctx.fillStyle = `rgba(${LI},.42)`;
      ctx.fillRect(Math.round(sx1 + (sx2 - sx1) * u), Math.round(sy1 + (sy2 - sy1) * u), 2, 2);
    }
    ctx.restore();
    // 配件③：立起来的护颈 + 胸口护板外圈金属环
    ctx.fillStyle = ice ? 'rgba(64,116,156,.62)' : 'rgba(74,22,36,.72)';
    ctx.fillRect(Math.round(sx - w * .25), Math.round(sy - h * .825), Math.round(w * .50), Math.max(3, Math.round(h * .028)));
    ctx.fillStyle = `rgba(${LI},.14)`;
    ctx.fillRect(Math.round(sx - w * .25), Math.round(sy - h * .825), Math.round(w * .50), 1);
    ctx.strokeStyle = ice ? 'rgba(196,238,255,.42)' : 'rgba(228,178,104,.40)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, cy - h * .098); ctx.lineTo(sx + w * .138, cy);
    ctx.lineTo(sx, cy + h * .098); ctx.lineTo(sx - w * .138, cy);
    ctx.closePath(); ctx.stroke();

    // 下半身压暗，重心更沉
    const bgd = ctx.createLinearGradient(0, sy - h * .3, 0, sy);
    bgd.addColorStop(0, 'rgba(0,0,0,0)'); bgd.addColorStop(1, 'rgba(0,0,0,.36)');
    ctx.fillStyle = bgd; ctx.fillRect(sx - w, sy - h * .3, w * 2, h * .3);
    ctx.restore();
    // 轮廓内缘光：让身体从背景里立起来，不再像贴纸
    const rimPath = () => {
      ctx.beginPath();
      ctx.moveTo(sx - w * .5, sy);
      ctx.lineTo(sx - w * .38, sy - h * .78);
      ctx.quadraticCurveTo(sx, sy - h - 6, sx + w * .38, sy - h * .78);
      ctx.lineTo(sx + w * .5, sy);
      ctx.closePath();
    };
    rimPath();
    ctx.strokeStyle = ice ? 'rgba(196,238,255,.32)' : 'rgba(255,206,184,.20)';
    ctx.lineWidth = 2; ctx.stroke();
    rimPath();
    ctx.strokeStyle = ice ? 'rgba(120,190,230,.18)' : 'rgba(0,0,0,.35)';
    ctx.lineWidth = 1; ctx.stroke();
    // 冰甲：斜向棱面，玻璃冰壳才有层次
    if (ice) {
      ctx.strokeStyle = 'rgba(224,248,255,.16)'; ctx.lineWidth = 1;
      for (let i = 0; i < 4; i++) {
        const y0 = sy - h * (.30 + i * .14);
        ctx.beginPath();
        ctx.moveTo(sx - w * .34, y0);
        ctx.lineTo(sx + w * .10, y0 - h * .10);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(150,215,245,.20)';
      ctx.beginPath();
      ctx.moveTo(sx - w * .30, sy - h * .18); ctx.lineTo(sx - w * .30, sy - h * .66);
      ctx.stroke();
    }
    // 配件④：肩甲外沿竖起来的尖刺（贴在肩头，画在轮廓外才真的凸出去）
    const spY = sy - h * .705;
    for (const s of [-1, 1]) {
      const bx = sx + s * w * .375;
      for (let i = 0; i < 2; i++) {
        const bw2 = Math.max(3, Math.round(w * .024));
        ctx.beginPath();
        ctx.moveTo(bx + s * i * 4, spY + h * .020 - i * 3);
        ctx.lineTo(bx + s * (bw2 + i * 3), spY - h * .040 - i * 2);
        ctx.lineTo(bx + s * (bw2 * 1.9 + i * 2), spY + h * .030 - i * 2);
        ctx.closePath();
        ctx.fillStyle = ice ? 'rgba(214,242,255,.85)' : 'rgba(188,150,96,.85)';
        ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.fillRect(Math.round(bx + s * (bw2 * 1.3)), Math.round(spY - h * .012 - i * 2), 2, Math.max(3, Math.round(h * .03)));
      }
      // 冰系：肩甲下沿挂冰凌
      if (ice) {
        for (let i = 0; i < 3; i++) {
          const ix = sx + s * (w * .24 + i * w * .05);
          const iy = spY + h * .075;
          const ih = h * (.05 + (i % 2) * .03);
          ctx.fillStyle = 'rgba(214,242,255,.70)';
          ctx.beginPath();
          ctx.moveTo(ix - 2, iy); ctx.lineTo(ix + 2, iy); ctx.lineTo(ix, iy + ih);
          ctx.closePath(); ctx.fill();
        }
      }
    }
    // 眉骨 + 下颌板（盖在眼睛上下，脸才不是一块平铁）
    ctx.fillStyle = 'rgba(0,0,0,.45)';
    ctx.fillRect(Math.round(sx - w * .24), Math.round(sy - h * .9), Math.round(w * .48), 2);
    ctx.fillStyle = `rgba(${LI},.16)`;
    ctx.fillRect(Math.round(sx - w * .24), Math.round(sy - h * .9) - 1, Math.round(w * .48), 1);
    ctx.fillStyle = 'rgba(0,0,0,.4)';
    ctx.fillRect(Math.round(sx - w * .18), Math.round(sy - h * .77), Math.round(w * .36), 2);
  }
  const _de10 = drawEnemy;
  drawEnemy = function (e) {
    _de10.apply(this, arguments);
    if (e && !e.dead && e.boss && !e.giant) bossDetail(e);
  };

  // ⑩ 普通地图细节：石砖墙裙 / 挂下来的铁链 / 墙上的火把 / 地面碎石（冰层不加，冰层有自己那套）
  const _bg10 = drawBg;
  drawBg = function () {
    _bg10.apply(this, arguments);
    if (frostAmt() > .6) return;         // 大雪层走冰景，薄雪层照样补普通地图细节
    const t = performance.now();
    const lv = L();
    ctx.save();
    // 石砖墙裙：贴地一层一层的砖，越靠地越暗
    const px = camera.x * .6;
    const top = FLOOR - camera.y - 250;
    for (let row = 0; row < 7; row++) {
      const yy = top + row * 34;
      if (yy > VH) break;
      const off = (row % 2 ? 26 : 0) - (px % 52);
      for (let i = -1; i < Math.ceil(VW / 52) + 1; i++) {
        const xx = Math.round(off + i * 52);
        ctx.fillStyle = `rgba(24,30,44,${.30 + row * .03})`;
        ctx.fillRect(xx, Math.round(yy), 50, 30);
        ctx.fillStyle = 'rgba(255,255,255,.028)';
        ctx.fillRect(xx, Math.round(yy), 50, 1);
      }
    }
    // 铁链：从顶上垂下来的两条，会轻微摆
    for (const ch of [{ x: 260, len: 210, p: .35 }, { x: 980, len: 300, p: .45 }]) {
      const cx4 = ch.x - camera.x * ch.p + Math.sin(t * .0007 + ch.x) * 6;
      for (let i = 0; i < ch.len; i += 9) {
        const yy = -6 + i;
        ctx.fillStyle = 'rgba(14,18,26,.55)';
        ctx.fillRect(Math.round(cx4 - 2 + Math.sin(i * .3) * 1.5), Math.round(yy), 4, 7);
        ctx.fillStyle = 'rgba(160,190,220,.10)';
        ctx.fillRect(Math.round(cx4 - 2 + Math.sin(i * .3) * 1.5), Math.round(yy), 1, 7);
      }
    }
    // 墙上火把：托架 + 跳动的火苗 + 一小圈暖光
    for (const tc of [{ x: 520, p: .5 }, { x: 1180, p: .5 }, { x: 60, p: .5 }]) {
      const bx = Math.round(tc.x - camera.x * tc.p), by = Math.round(FLOOR - camera.y - 176);
      if (bx < -40 || bx > VW + 40) continue;
      ctx.fillStyle = 'rgba(12,10,10,.75)';
      ctx.fillRect(bx - 2, by, 4, 26);
      ctx.fillRect(bx - 5, by - 2, 10, 3);
      const fl = .7 + .3 * Math.sin(t * .012 + tc.x);
      ctx.globalCompositeOperation = 'lighter';
      const lg = ctx.createRadialGradient(bx, by - 6, 2, bx, by - 6, 46);
      lg.addColorStop(0, `rgba(255,190,110,${.22 * fl})`); lg.addColorStop(1, 'transparent');
      ctx.fillStyle = lg; ctx.fillRect(bx - 46, by - 52, 92, 92);
      ctx.fillStyle = `rgba(255,205,120,${.85 * fl})`;
      ctx.fillRect(bx - 2, by - 8, 4, 6);
      ctx.fillStyle = `rgba(255,130,60,${.7 * fl})`;
      ctx.fillRect(bx - 3, by - 4, 6, 4);
      ctx.fillStyle = 'rgba(255,246,220,.9)';
      ctx.fillRect(bx - 1, by - 6, 2, 3);
      ctx.globalCompositeOperation = 'source-over';
    }
    // 地面碎石和裂缝
    for (const p of lv.plats) {
      const sx5 = Math.round(p.x - camera.x), sy5 = Math.round(p.y - camera.y);
      if (sx5 > VW + 40 || sx5 + p.w < -40) continue;
      ctx.fillStyle = 'rgba(8,10,16,.5)';
      for (let i = 12; i < p.w; i += 37) {
        const h6 = 2 + ((i + (p.x | 0)) % 3);
        ctx.fillRect(sx5 + i, sy5 - h6, 4, h6);
      }
      ctx.strokeStyle = 'rgba(255,255,255,.05)';
      for (let i = 24; i < p.w; i += 63) {
        ctx.beginPath(); ctx.moveTo(sx5 + i, sy5 + 4); ctx.lineTo(sx5 + i + 11, sy5 + 9); ctx.stroke();
      }
    }
    ctx.restore();
  };

  // 调试
  D.sin = () => sinStart();
  D.cine = (dir, dur) => cineStart(dir || 1, dur || 30);
  D.duo = (v) => { T.duo = !!v; if (T.duo) p2Reset(); return T.duo; };
  D.p2 = p2;
  D.sig = SIG;
})();
