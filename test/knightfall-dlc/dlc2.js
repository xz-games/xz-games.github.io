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
    const { sx, sy, f } = enemyPose(e);
    const t = performance.now() * .004;
    const walk = e.state === 'walk' ? Math.sin(t * 6) * 3 : 0;
    ctx.save();
    // 地面冷气
    ctx.globalCompositeOperation = 'lighter';
    const g0 = ctx.createRadialGradient(sx, sy, 2, sx, sy, 52);
    g0.addColorStop(0, 'rgba(150,220,255,.20)'); g0.addColorStop(1, 'rgba(120,200,255,0)');
    ctx.fillStyle = g0; ctx.fillRect(sx - 52, sy - 26, 104, 46);
    ctx.globalCompositeOperation = 'source-over';
    // 腿
    ctx.fillStyle = '#14202c';
    ctx.fillRect(sx - 12 + walk, sy - 18, 9, 18); ctx.fillRect(sx + 3 - walk, sy - 18, 9, 18);
    // 躯干：厚甲
    ctx.fillStyle = '#22394b'; ctx.fillRect(sx - 16, sy - 58, 32, 42);
    ctx.fillStyle = '#2f4c60'; ctx.fillRect(sx - 16, sy - 58, 32, 10);
    // 甲片
    ctx.fillStyle = 'rgba(190,240,255,.22)';
    for (let i = 0; i < 3; i++) ctx.fillRect(sx - 14, sy - 50 + i * 12, 28, 2);
    // 头
    ctx.fillStyle = '#1b2f3d'; ctx.fillRect(sx - 9 + f * 2, sy - 74, 18, 17);
    ctx.fillStyle = 'rgba(190,240,255,.9)'; ctx.fillRect(sx - 5 + f * 5, sy - 66, 8, 3);
    // 冰盾（正面招牌）
    const side = f > 0 ? 1 : -1;
    ctx.fillStyle = '#2b4d63';
    ctx.fillRect(sx + side * 14 - 4, sy - 60, 8, 44);
    ctx.fillStyle = 'rgba(190,240,255,.32)';
    ctx.fillRect(sx + side * 14 - 3, sy - 58, 6, 40);
    ctx.strokeStyle = 'rgba(200,245,255,.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(sx + side * 14 - 4.5, sy - 60.5, 9, 45);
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

  const baseDrawEnemy = drawEnemy;
  drawEnemy = function (e) {
    if (e.k === 'frostbinder') return drawFrostbinder(e);
    if (e.k === 'pendulum') return drawPendulum(e);
    if (e.k === 'mirror') return drawMirror(e);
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
  function p2Tick(dt) {
    if (!T.duo || !T.on) return;
    if (p2.dead) {
      p2.respawn -= dt;
      if (p2.respawn <= 0) { p2Reset(); floatText(p2.x, p2.y - 90, TR('回来了', 'BACK'), '#bfe6ff', 14); }
      return;
    }
    p2.invT = Math.max(0, p2.invT - dt);
    p2.atkCD = Math.max(0, p2.atkCD - dt);
    const mv = (held('Comma') ? -1 : 0) + (held('Period') ? 1 : 0);
    if (mv) { p2.vx = mv * 232; p2.face = mv; } else p2.vx *= .78;
    const gy = L().plats[0].y;
    if (tapped('Slash') && (p2.grounded || p2.coyote > 0)) { p2.vy = -620; p2.grounded = false; p2.coyote = 0; }
    if (!held('Slash') && p2.vy < -240) p2.vy = -240;
    p2.vy += 1500 * dt;
    p2.x = clamp(p2.x + p2.vx * dt, 24, ARENA.w - 24);
    p2.y += p2.vy * dt;
    if (p2.y >= gy) { p2.y = gy; p2.vy = 0; p2.grounded = true; p2.coyote = .1; }
    else { p2.grounded = false; p2.coyote = Math.max(0, p2.coyote - dt); }
    // 砍
    if (tapped('KeyP') && p2.atkCD <= 0) {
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
  function cineEnd() { T.cine.on = false; T.cine.done = true; pressed.clear(); vpressed.clear(); cineHud(false); }
  function cineTick(dt) {
    const c = T.cine;
    c.t += dt;
    if (pressed.size > 0 || (c.t >= c.dur)) { cineEnd(); return; }
    if (vpressed.size > 0) cineEnd();
  }

  // 砖墙：给镜头里的石墙用，带勾缝与顶部受光
  function cineBrick(x, y, w, h, bw, bh, base, seam, top) {
    ctx.fillStyle = base; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = seam; ctx.lineWidth = 1;
    let row = 0;
    ctx.beginPath();
    for (let ry = y; ry < y + h; ry += bh, row++) {
      ctx.moveTo(x, ry + .5); ctx.lineTo(x + w, ry + .5);
      const off = (row % 2) * (bw / 2);
      for (let rx = x - off; rx < x + w; rx += bw) { ctx.moveTo(rx + .5, ry); ctx.lineTo(rx + .5, Math.min(ry + bh, y + h)); }
    }
    ctx.stroke();
    if (top) { ctx.fillStyle = 'rgba(196,210,232,' + top + ')'; ctx.fillRect(x, y, w, 1.3); }
  }

  // 拱：先给路径，后面拿来裁切、描边、算券石
  function cineArchAdd(cx, gy, w, h) {
    ctx.moveTo(cx - w / 2, gy);
    ctx.lineTo(cx - w / 2, gy - h * .62);
    ctx.quadraticCurveTo(cx, gy - h * 1.06, cx + w / 2, gy - h * .62);
    ctx.lineTo(cx + w / 2, gy);
    ctx.closePath();
  }
  function cineArch(cx, gy, w, h) {
    ctx.beginPath();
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

  function cineDraw() {
    const c = T.cine;
    const p = clamp(c.t / c.dur, 0, 1);
    const q = c.dir > 0 ? p : 1 - p;
    const en = settings.lang === 'en';
    const tms = performance.now();
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // ══ 一、城外 · 入夜 ══
    const fadeA = clamp((q - 0) / .09, 0, 1) * (1 - clamp((q - .28) / .07, 0, 1));
    if (fadeA > .01) {
      ctx.globalAlpha = fadeA;
      const ka = clamp(q / .30, 0, 1);
      const pan = 260 * ka;
      const sk = ctx.createLinearGradient(0, 0, 0, VH);
      sk.addColorStop(0, '#03050b'); sk.addColorStop(.34, '#081020');
      sk.addColorStop(.62, '#0d1622'); sk.addColorStop(1, '#04060c');
      ctx.fillStyle = sk; ctx.fillRect(0, 0, VW, VH);
      for (let i = 0; i < 110; i++) {
        const sx2 = (i * 137.5) % VW, sy2 = (i * 79.3) % (VH * .46);
        const tw = .5 + .5 * Math.sin(tms / 900 + i);
        ctx.fillStyle = 'rgba(212,228,252,' + (.08 + tw * .16).toFixed(3) + ')';
        ctx.fillRect(sx2, sy2, i % 7 === 0 ? 2 : 1.4, i % 7 === 0 ? 2 : 1.4);
      }
      // 月
      const mx = VW * .80 - pan * .10, my = VH * .17;
      ctx.globalCompositeOperation = 'lighter';
      const mg = ctx.createRadialGradient(mx, my, 6, mx, my, 104);
      mg.addColorStop(0, 'rgba(220,234,255,.30)'); mg.addColorStop(.35, 'rgba(198,218,255,.11)');
      mg.addColorStop(1, 'rgba(190,212,255,0)');
      ctx.fillStyle = mg; ctx.fillRect(mx - 106, my - 106, 212, 212);
      ctx.globalCompositeOperation = 'source-over';
      ctx.save();
      ctx.beginPath(); ctx.arc(mx, my, 27, 0, 6.2832); ctx.clip();
      ctx.fillStyle = '#dfe8f7'; ctx.fillRect(mx - 28, my - 28, 56, 56);
      ctx.fillStyle = 'rgba(158,176,203,.42)';
      ctx.beginPath(); ctx.arc(mx - 8, my - 7, 7.5, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 9, my - 2, 4.4, 0, 6.2832); ctx.fill();
      ctx.beginPath(); ctx.arc(mx + 2, my + 10, 5.6, 0, 6.2832); ctx.fill();
      ctx.fillStyle = 'rgba(120,140,170,.30)';
      ctx.beginPath(); ctx.arc(mx - 12, my + 8, 2.4, 0, 6.2832); ctx.fill();
      const sh = ctx.createLinearGradient(mx - 27, my - 27, mx + 27, my + 27);
      sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(4,8,16,.62)');
      ctx.fillStyle = sh; ctx.fillRect(mx - 28, my - 28, 56, 56);
      ctx.restore();
      // 远塔
      ctx.fillStyle = '#070b12';
      for (const [tx, tw2, th] of [[54, 40, .30], [176, 30, .24], [286, 26, .20]]) {
        const bx = tx - pan * .22;
        ctx.fillRect(bx, VH * .30, tw2, VH * th);
        ctx.beginPath(); ctx.moveTo(bx - 7, VH * .30); ctx.lineTo(bx + tw2 / 2, VH * .30 - 34); ctx.lineTo(bx + tw2 + 7, VH * .30); ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,196,120,.30)';
      ctx.fillRect(64 - pan * .22, VH * .36, 2, 3); ctx.fillRect(186 - pan * .22, VH * .33, 2, 3);
      // 城墙
      const wallY = VH * .34, wallB = VH * .84;
      cineBrick(0, wallY, VW, wallB - wallY, 68, 23, '#151c27', 'rgba(5,8,14,.6)', .10);
      // 墙面斑驳：整行整块砖的明暗，不画成贴片
      ctx.save(); ctx.beginPath(); ctx.rect(0, wallY, VW, wallB - wallY); ctx.clip();
      const rows = 9, rh = (wallB - wallY) / rows;
      for (let r = 0; r < rows; r++) {
        const ry = wallY + r * rh;
        for (let c = 0; c < 10; c++) {
          const n = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
          const f = n - Math.floor(n);
          if (f > .72) {
            ctx.fillStyle = 'rgba(2,4,8,' + (.05 + (f - .72) * .35).toFixed(3) + ')';
            ctx.fillRect(c * 96 + (r % 2) * 48, ry, 96, rh);
          } else if (f < .12) {
            ctx.fillStyle = 'rgba(150,172,200,' + (.03 + (.12 - f) * .5).toFixed(3) + ')';
            ctx.fillRect(c * 96 + (r % 2) * 48, ry, 96, rh);
          }
        }
      }
      ctx.restore();
      const wl = ctx.createLinearGradient(0, wallY, VW * .9, wallB);
      wl.addColorStop(0, 'rgba(120,150,190,.10)'); wl.addColorStop(.55, 'rgba(90,115,150,.03)'); wl.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wl; ctx.fillRect(0, wallY, VW, wallB - wallY);
      // 墙基：一层更大的石
      cineBrick(0, wallB - 30, VW, 30, 108, 30, '#1a222e', 'rgba(4,6,10,.75)', .12);
      // 城垛
      for (let bx = 0; bx < VW; bx += 58) {
        ctx.fillStyle = '#1b232f'; ctx.fillRect(bx, wallY - 19, 34, 19);
        ctx.fillStyle = 'rgba(150,172,200,.12)'; ctx.fillRect(bx, wallY - 19, 34, 1.5);
      }
      // 城门
      const gw = 120 + 236 * ka, gh = 152 + 226 * ka;
      const gx = VW * .52 - pan * .5, gyB = wallB;
      ctx.save();
      cineArch(gx, gyB, gw, gh); ctx.clip();
      const inG = ctx.createLinearGradient(0, gyB - gh, 0, gyB);
      inG.addColorStop(0, '#05070c'); inG.addColorStop(.5, '#100d09'); inG.addColorStop(1, '#3a2616');
      ctx.fillStyle = inG; ctx.fillRect(gx - gw, gyB - gh * 1.1, gw * 2, gh * 1.2);
      // 门里往上走的石阶（露三级）
      for (let i = 0; i < 4; i++) {
        const sy = gyB - 8 - i * (gh * .052);
        ctx.fillStyle = 'rgba(255,206,150,' + (.10 - i * .015).toFixed(3) + ')';
        ctx.fillRect(gx - gw * .21, sy, gw * .42, 2.5);
        ctx.fillStyle = 'rgba(0,0,0,.25)';
        ctx.fillRect(gx - gw * .21, sy + 2.5, gw * .42, 3);
      }
      const fl = ctx.createRadialGradient(gx, gyB - gh * .05, 4, gx, gyB - gh * .05, gw * .60);
      fl.addColorStop(0, 'rgba(255,182,100,.38)'); fl.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = fl; ctx.fillRect(gx - gw, gyB - gh, gw * 2, gh);
      // 两扇木门（左扇半掩）
      const lw = gw * .40, th = gh * .72;
      ctx.fillStyle = '#241a13'; ctx.fillRect(gx - gw / 2 + 2, gyB - th, lw, th);
      ctx.strokeStyle = 'rgba(9,6,4,.9)'; ctx.lineWidth = 1;
      for (let i = 1; i < 5; i++) { ctx.beginPath(); ctx.moveTo(gx - gw / 2 + 2 + lw * i / 5, gyB - th); ctx.lineTo(gx - gw / 2 + 2 + lw * i / 5, gyB); ctx.stroke(); }
      ctx.fillStyle = 'rgba(255,190,120,.06)'; ctx.fillRect(gx - gw / 2 + 2, gyB - th, lw, 3);
      ctx.fillStyle = '#1b1310'; ctx.fillRect(gx + gw / 2 - lw * .32, gyB - th, lw * .32, th);
      ctx.strokeStyle = 'rgba(9,6,4,.9)';
      for (let i = 1; i < 3; i++) { const px = gx + gw / 2 - lw * .32 + lw * .32 * i / 3; ctx.beginPath(); ctx.moveTo(px, gyB - th); ctx.lineTo(px, gyB); ctx.stroke(); }
      ctx.fillStyle = 'rgba(74,76,82,.5)';
      for (const yy of [.16, .50, .84]) {
        ctx.fillRect(gx - gw / 2 + 2, gyB - th + th * yy, lw, 3);
        ctx.fillRect(gx + gw / 2 - lw * .32, gyB - th + th * yy, lw * .32, 3);
      }
      ctx.restore();
      // 券石
      const nV = 11;
      for (let i = 0; i < nV; i++) {
        const t0 = i / nV, t1 = (i + 1) / nV;
        const p0 = archPt(gx, gyB, gw, gh, (t0 + t1) / 2);
        ctx.save(); ctx.translate(p0.x, p0.y); ctx.rotate(p0.a);
        const seg = (Math.PI * gw * .52) / nV;
        ctx.fillStyle = i % 2 ? '#2b3340' : '#242c38';
        ctx.fillRect(-seg * .44, -4, seg * .88, 15);
        ctx.fillStyle = 'rgba(168,184,208,.16)'; ctx.fillRect(-seg * .44, -4, seg * .88, 1.2);
        ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(-seg * .44, 10, seg * .88, 1);
        ctx.restore();
      }
      ctx.fillStyle = '#1e252f';
      ctx.fillRect(gx - gw / 2 - 9, gyB - gh * .64, 9, gh * .64);
      ctx.fillRect(gx + gw / 2, gyB - gh * .64, 9, gh * .64);
      // 火把
      for (const sgn of [-1, 1]) {
        const fx = gx + sgn * (gw / 2 + 30), fy = gyB - gh * .46;
        const fl2 = .84 + .16 * Math.sin(tms / 88 + sgn);
        ctx.fillStyle = '#241c15'; ctx.fillRect(fx - 2, fy, 4, 24);
        ctx.fillStyle = '#3a2c20'; ctx.fillRect(fx - 4, fy - 3, 8, 4);
        ctx.globalCompositeOperation = 'lighter';
        const fg2 = ctx.createRadialGradient(fx, fy - 6, 2, fx, fy - 6, 62 * fl2);
        fg2.addColorStop(0, 'rgba(255,196,110,.50)'); fg2.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = fg2; ctx.fillRect(fx - 64, fy - 70, 128, 128);
        ctx.fillStyle = 'rgba(255,236,186,' + (.92 * fl2).toFixed(2) + ')';
        ctx.beginPath(); ctx.moveTo(fx - 3.4, fy - 3); ctx.quadraticCurveTo(fx, fy - 20 * fl2, fx + 3.4, fy - 3); ctx.fill();
        ctx.fillStyle = 'rgba(255,176,80,.7)';
        ctx.beginPath(); ctx.moveTo(fx - 2, fy - 3); ctx.quadraticCurveTo(fx, fy - 12 * fl2, fx + 2, fy - 3); ctx.fill();
        ctx.globalCompositeOperation = 'source-over';
      }
      // 石板路：越近越暗，缝越疏
      const ry0 = wallB;
      const rg = ctx.createLinearGradient(0, ry0, 0, VH);
      rg.addColorStop(0, '#131a24'); rg.addColorStop(.3, '#0b1119'); rg.addColorStop(1, '#04060a');
      ctx.fillStyle = rg; ctx.fillRect(0, ry0, VW, VH - ry0);
      let yy = ry0 + 7, gap = 4.5;
      while (yy < VH) {
        ctx.strokeStyle = 'rgba(132,152,182,.11)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, yy + .5); ctx.lineTo(VW, yy + .5); ctx.stroke();
        yy += gap; gap *= 1.30;
      }
      for (let i = -13; i <= 13; i++) {
        if (i === 0) continue;
        const bx = gx + i * (gw * .105), ex = gx + i * (gw * .105) * 3.6;
        ctx.strokeStyle = 'rgba(132,152,182,.075)';
        ctx.beginPath(); ctx.moveTo(bx, ry0); ctx.lineTo(ex, VH); ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
      const pool = ctx.createRadialGradient(gx, ry0 + 14, 6, gx, ry0 + 14, gw * .92);
      pool.addColorStop(0, 'rgba(255,178,96,.20)'); pool.addColorStop(1, 'rgba(255,150,60,0)');
      ctx.fillStyle = pool; ctx.fillRect(gx - gw, ry0 - 30, gw * 2, (VH - ry0) + 60);
      ctx.globalCompositeOperation = 'source-over';
      const fog = ctx.createLinearGradient(0, wallB - 54, 0, wallB + 34);
      fog.addColorStop(0, 'rgba(120,140,170,0)'); fog.addColorStop(.5, 'rgba(120,140,170,.05)'); fog.addColorStop(1, 'rgba(120,140,170,0)');
      ctx.fillStyle = fog; ctx.fillRect(0, wallB - 54, VW, 88);
      ctx.fillStyle = 'rgba(236,226,204,.86)'; ctx.font = '13px "Microsoft YaHei"'; ctx.textAlign = 'center';
      ctx.fillText(en ? 'THE CITY GATE · NIGHT' : '城门外 · 入夜', VW / 2, VH - 58);
    }

    // ══ 二、城门洞：一条石拱甬道，一圈圈往里收 ══
    const fadeB = clamp((q - .26) / .07, 0, 1) * (1 - clamp((q - .58) / .07, 0, 1));
    if (fadeB > .01) {
      ctx.globalAlpha = fadeB;
      ctx.fillStyle = '#0a0c10'; ctx.fillRect(0, 0, VW, VH);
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
      const da = ctx.createLinearGradient(0, farY - farH, 0, farY);
      da.addColorStop(0, '#14110c'); da.addColorStop(.62, '#1d1811'); da.addColorStop(1, '#241c13');
      ctx.fillStyle = da;
      cineArch(VP.x, farY, farW, farH); ctx.fill();
      // 洞里：上面漏下来的一道光 + 几级看不见尽头的台阶
      ctx.save();
      cineArch(VP.x, farY, farW, farH); ctx.clip();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(VP.x, farY - farH * .78, 2, VP.x, farY - farH * .78, farW * .95);
      glow.addColorStop(0, 'rgba(255,206,140,.30)'); glow.addColorStop(.45, 'rgba(255,180,100,.10)'); glow.addColorStop(1, 'rgba(255,160,80,0)');
      ctx.fillStyle = glow; ctx.fillRect(VP.x - farW, farY - farH * 1.3, farW * 2, farH * 1.6);
      ctx.globalCompositeOperation = 'source-over';
      for (let i = 0; i < 5; i++) {
        const sy2 = farY - i * (farH * .13) - 4;
        const ww = farW * (.62 - i * .02);
        ctx.fillStyle = 'rgba(255,196,132,' + (.10 - i * .015).toFixed(3) + ')';
        ctx.fillRect(VP.x - ww / 2, sy2, ww, 2);
        ctx.fillStyle = 'rgba(0,0,0,.35)';
        ctx.fillRect(VP.x - ww / 2, sy2 + 2, ww, farH * .05);
      }
      // 洞口四角压暗，别让它是块平板
      const eg = ctx.createLinearGradient(0, farY - farH, 0, farY);
      eg.addColorStop(0, 'rgba(0,0,0,.55)'); eg.addColorStop(.45, 'rgba(0,0,0,.05)'); eg.addColorStop(1, 'rgba(0,0,0,.42)');
      ctx.fillStyle = eg; ctx.fillRect(VP.x - farW, farY - farH * 1.2, farW * 2, farH * 1.4);
      ctx.restore();
      for (let j = n - 2; j >= 0; j--) {
        const a1 = rings[j], a2 = rings[j + 1];
        const w1 = 620 / a1.d, h1 = 560 / a1.d, y1 = VP.y + 250 / a1.d;
        const w2 = 620 / a2.d, h2 = 560 / a2.d, y2 = VP.y + 250 / a2.d;
        const t = j / (n - 1);              // 0 近 → 1 远
        const v = Math.round(11 + 24 * t);
        ctx.beginPath();
        cineArchAdd(VP.x, y1, w1, h1); cineArchAdd(VP.x, y2, w2, h2);
        ctx.fillStyle = 'rgb(' + (v + 5) + ',' + (v + 6) + ',' + (v + 9) + ')';
        ctx.fill('evenodd');
        // 环上的石缝：径向砖缝
        ctx.save();
        ctx.beginPath();
        cineArchAdd(VP.x, y1, w1, h1); cineArchAdd(VP.x, y2, w2, h2);
        ctx.clip('evenodd');
        ctx.strokeStyle = 'rgba(4,5,8,.55)'; ctx.lineWidth = 1;
        const nSeg = 9;
        for (let k = 0; k <= nSeg; k++) {
          const tt = k / nSeg;
          const pA = archPt(VP.x, y1, w1, h1, tt), pB = archPt(VP.x, y2, w2, h2, tt);
          ctx.beginPath(); ctx.moveTo(pA.x, pA.y); ctx.lineTo(pB.x, pB.y); ctx.stroke();
        }
        // 立壁上的横缝
        for (const sgn of [-1, 1]) {
          let yy2 = y1 - h1 * .62;
          let step = (y1 - (y1 - h1 * .62)) / 4;
          for (let k = 0; k < 4; k++) {
            const ry = y1 - k * (h1 * .62 / 4);
            ctx.beginPath();
            ctx.moveTo(VP.x + sgn * w1 / 2, ry);
            ctx.lineTo(VP.x + sgn * w2 / 2, ry + (y2 - y1) * 0);
            ctx.stroke();
          }
        }
        // 环的内沿受光
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255,206,150,' + (.05 + .10 * (1 - t)).toFixed(3) + ')';
        ctx.lineWidth = 1.6;
        cineArch(VP.x, y2, w2, h2); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        // 拱顶楔石（裁在环带里）
        const pm = archPt(VP.x, y1, w1, h1, .5);
        const pm2 = archPt(VP.x, y2, w2, h2, .5);
        ctx.fillStyle = 'rgba(' + Math.round(52 + 40 * t) + ',' + Math.round(50 + 38 * t) + ',' + Math.round(47 + 34 * t) + ',.38)';
        ctx.beginPath();
        ctx.moveTo(pm.x - w1 * .030, pm.y - h1 * .006); ctx.lineTo(pm.x + w1 * .030, pm.y - h1 * .006);
        ctx.lineTo(pm2.x + w2 * .030, pm2.y - h2 * .006); ctx.lineTo(pm2.x - w2 * .030, pm2.y - h2 * .006);
        ctx.closePath(); ctx.fill();
        ctx.restore();
      }
      // 地面：一层被门洞照亮的地
      const fd = ctx.createLinearGradient(0, VH * .74, 0, VH);
      fd.addColorStop(0, 'rgba(60,44,30,0)'); fd.addColorStop(1, 'rgba(96,68,40,.22)');
      ctx.fillStyle = fd; ctx.fillRect(0, VH * .74, VW, VH * .26);
      // 两壁壁灯
      for (const sgn of [-1, 1]) {
        const lx = VW / 2 + sgn * (150 + kb * 220), ly = VH * .44;
        ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 74);
        lg.addColorStop(0, 'rgba(255,190,110,.34)'); lg.addColorStop(1, 'rgba(255,150,70,0)');
        ctx.fillStyle = lg; ctx.fillRect(lx - 76, ly - 76, 152, 152);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(255,214,150,.72)'; ctx.fillRect(lx - 3, ly - 4, 6, 8);
        ctx.fillStyle = 'rgba(32,26,20,.9)'; ctx.fillRect(lx - 5, ly + 4, 10, 3);
      }
      // 浮尘
      for (let i = 0; i < 44; i++) {
        const dx2 = (i * 211 + tms * .012 * (1 + i % 3)) % VW;
        const dy2 = (i * 97 + Math.sin(tms / 1600 + i) * 26 + VH * .46) % VH;
        ctx.fillStyle = 'rgba(228,218,200,' + (.04 + (i % 4) * .028).toFixed(2) + ')';
        ctx.fillRect(dx2, dy2, 1.6, 1.6);
      }
      const vg = ctx.createRadialGradient(VW / 2, VH * .52, VH * .30, VW / 2, VH * .52, VH * .95);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.62)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, VW, VH);
      ctx.fillStyle = 'rgba(236,226,204,.8)'; ctx.font = '13px "Microsoft YaHei"'; ctx.textAlign = 'center';
      ctx.fillText(en ? 'INSIDE THE GATE' : '门洞 · 一路往里', VW / 2, VH - 58);
    }

    // ══ 三、石阶一路往上 ══
    const fadeC = clamp((q - .56) / .07, 0, 1) * (1 - clamp((q - .88) / .06, 0, 1));
    if (fadeC > .01) {
      ctx.globalAlpha = fadeC;
      ctx.fillStyle = '#04060b'; ctx.fillRect(0, 0, VW, VH);
      const kc = clamp((q - .56) / .32, 0, 1);
      const cx3 = VW / 2;
      const scroll = kc * 6.2;
      const VP = { x: cx3, y: VH * .30 };
      // 顶上漏下来的光：软，不能是硬边梯形
      ctx.globalCompositeOperation = 'lighter';
      const shaft = ctx.createRadialGradient(cx3, -VH * .18, 20, cx3, -VH * .18, VH * 1.28);
      shaft.addColorStop(0, 'rgba(255,208,146,.22)'); shaft.addColorStop(.45, 'rgba(255,190,120,.09)'); shaft.addColorStop(1, 'rgba(255,180,110,0)');
      ctx.fillStyle = shaft; ctx.fillRect(0, 0, VW, VH);
      const poolTop = ctx.createLinearGradient(0, VP.y, 0, VH);
      poolTop.addColorStop(0, 'rgba(255,196,124,.10)'); poolTop.addColorStop(1, 'rgba(255,180,110,0)');
      ctx.fillStyle = poolTop; ctx.fillRect(cx3 - 300, VP.y, 600, VH - VP.y);
      ctx.globalCompositeOperation = 'source-over';
      // 两侧墙
      for (const sgn of [-1, 1]) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(VP.x, VP.y);
        ctx.lineTo(sgn > 0 ? VW : 0, VH);
        ctx.lineTo(sgn > 0 ? VW : 0, VH * .16);
        ctx.closePath(); ctx.clip();
        cineBrick(sgn > 0 ? VP.x : 0, VP.y * .6, VW / 2, VH, 54, 26, sgn > 0 ? '#0c1119' : '#0a0e15', 'rgba(4,6,10,.75)', .05);
        ctx.restore();
      }
      // 台阶
      for (let j = 11; j >= 0; j--) {
        const t = (j + scroll) / 12;
        if (t < -.15 || t > 1.2) continue;
        const tt = clamp(t, 0, 1.2);
        const y = VP.y + Math.pow(tt, 2.1) * (VH - VP.y) * .96;
        const w = 90 + Math.pow(tt, 1.5) * 760;
        const riser = 5 + Math.pow(tt, 1.6) * 26;
        const g2 = ctx.createLinearGradient(0, y - riser, 0, y);
        g2.addColorStop(0, '#1c2432'); g2.addColorStop(1, '#0d131d');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.moveTo(cx3 - w / 2, y);
        ctx.lineTo(cx3 + w / 2, y);
        ctx.lineTo(cx3 + w * .46, y - riser);
        ctx.lineTo(cx3 - w * .46, y - riser);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = 'rgba(196,212,236,' + (.17 - tt * .06).toFixed(3) + ')';
        ctx.fillRect(cx3 - w / 2, y - 1.4, w, 1.4);
        ctx.fillStyle = '#070b12';
        ctx.fillRect(cx3 - w / 2, y, w, riser * .55);
      }
      // 两侧火把
      for (const sgn of [-1, 1]) {
        for (let i = 0; i < 2; i++) {
          const tt = .30 + i * .34 + kc * .10;
          if (tt > 1.05) continue;
          const y = VP.y + Math.pow(tt, 2.1) * (VH - VP.y) * .96 - (24 + tt * 96);
          const x = cx3 + sgn * (64 + Math.pow(tt, 1.5) * 300);
          const fl3 = .8 + .2 * Math.sin(tms / 95 + i + sgn);
          ctx.fillStyle = '#241c15'; ctx.fillRect(x - 1.5, y, 3, 16);
          ctx.globalCompositeOperation = 'lighter';
          const tg = ctx.createRadialGradient(x, y - 4, 1, x, y - 4, 52 * fl3);
          tg.addColorStop(0, 'rgba(255,190,110,.42)'); tg.addColorStop(1, 'rgba(255,150,60,0)');
          ctx.fillStyle = tg; ctx.fillRect(x - 54, y - 58, 108, 108);
          ctx.fillStyle = 'rgba(255,232,180,' + (.9 * fl3).toFixed(2) + ')';
          ctx.beginPath(); ctx.moveTo(x - 2.4, y - 2); ctx.quadraticCurveTo(x, y - 15 * fl3, x + 2.4, y - 2); ctx.fill();
          ctx.globalCompositeOperation = 'source-over';
        }
      }
      // 头顶拱肋
      ctx.strokeStyle = 'rgba(122,128,138,.22)'; ctx.lineWidth = 6;
      for (let i = 0; i < 3; i++) {
        const tt = .18 + i * .30 + kc * .10;
        if (tt > 1) continue;
        const y = VP.y + Math.pow(tt, 2.1) * (VH - VP.y) * .96;
        const w = 120 + Math.pow(tt, 1.5) * 700;
        ctx.beginPath(); ctx.moveTo(cx3 - w / 2, y - 10); ctx.quadraticCurveTo(cx3, y - 84 - tt * 86, cx3 + w / 2, y - 10); ctx.stroke();
      }
      // 顶上压暗一层，别让漏光变成一块"棕色的天"
      const topD = ctx.createLinearGradient(0, 0, 0, VH * .34);
      topD.addColorStop(0, 'rgba(4,6,11,.72)'); topD.addColorStop(.55, 'rgba(4,6,11,.28)'); topD.addColorStop(1, 'rgba(4,6,11,0)');
      ctx.fillStyle = topD; ctx.fillRect(0, 0, VW, VH * .34);
      ctx.fillStyle = 'rgba(236,226,204,.78)'; ctx.font = '13px "Microsoft YaHei"'; ctx.textAlign = 'center';
      ctx.fillText(en ? 'UP THE STAIR' : '石阶还在往上', VW / 2, VH * .14);
    }

    // ══ 四、门在身后合上 ══
    const fadeD = clamp((q - .84) / .07, 0, 1);
    if (fadeD > .01) {
      ctx.globalAlpha = fadeD;
      ctx.fillStyle = '#03050a'; ctx.fillRect(0, 0, VW, VH);
      const kd = clamp((q - .84) / .16, 0, 1);
      const gap = 210 * (1 - kd);
      // 门缝的光先打在两扇门上
      if (gap > 3) {
        ctx.globalCompositeOperation = 'lighter';
        const lg = ctx.createLinearGradient(0, 0, 0, VH);
        lg.addColorStop(0, 'rgba(255,200,130,.26)'); lg.addColorStop(.55, 'rgba(255,190,120,.16)'); lg.addColorStop(1, 'rgba(255,170,100,0)');
        ctx.fillStyle = lg; ctx.fillRect(VW / 2 - gap, 0, gap * 2, VH);
        // 门板被缝光扫到的一片
        for (const sgn of [-1, 1]) {
          const ex = VW / 2 + sgn * gap;
          const ng = ctx.createLinearGradient(ex, 0, ex + sgn * 240, 0);
          ng.addColorStop(0, 'rgba(255,196,124,.22)'); ng.addColorStop(1, 'rgba(255,190,120,0)');
          ctx.fillStyle = ng; ctx.fillRect(sgn < 0 ? ex - 240 : ex, 0, 240, VH);
        }
        ctx.globalCompositeOperation = 'source-over';
      }
      // 两扇门板
      for (const sgn of [-1, 1]) {
        const x0 = sgn < 0 ? 0 : VW / 2 + gap;
        const w = VW / 2 - gap;
        const pg = ctx.createLinearGradient(0, 0, 0, VH);
        pg.addColorStop(0, '#2c2319'); pg.addColorStop(.55, '#221a12'); pg.addColorStop(1, '#171209');
        ctx.fillStyle = pg; ctx.fillRect(x0, 0, w, VH);
        // 板缝 + 每块板受光
        for (let i = 0; i < 8; i++) {
          const px = x0 + w * i / 8;
          ctx.fillStyle = 'rgba(10,7,4,.75)';
          ctx.fillRect(px, 0, 1.6, VH);
          ctx.fillStyle = 'rgba(168,132,88,.055)';
          ctx.fillRect(px + 1.6, 0, w / 8 - 1.6, VH);
        }
        // 木纹
        ctx.strokeStyle = 'rgba(126,96,62,.10)'; ctx.lineWidth = 1;
        for (let i = 0; i < 14; i++) {
          const gy2 = (i * 97) % VH;
          ctx.beginPath();
          ctx.moveTo(x0 + 4, gy2);
          ctx.bezierCurveTo(x0 + w * .35, gy2 + 6, x0 + w * .7, gy2 - 5, x0 + w - 4, gy2 + 3);
          ctx.stroke();
        }
        // 铁箍
        for (const yy of [VH * .18, VH * .46, VH * .74]) {
          ctx.fillStyle = 'rgba(58,60,66,.92)';
          ctx.fillRect(x0, yy, w, 6);
          ctx.fillStyle = 'rgba(168,170,176,.26)'; ctx.fillRect(x0, yy, w, 1.4);
          ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(x0, yy + 5, w, 1);
          // 铆钉
          ctx.fillStyle = 'rgba(130,132,138,.35)';
          for (let i = 0; i < 9; i++) ctx.fillRect(x0 + w * (i + .5) / 9 - 1.4, yy + 2, 2.8, 2.8);
        }
        // 门轴
        ctx.fillStyle = 'rgba(34,36,40,.95)';
        const hx = sgn < 0 ? w - 12 : x0 + 4;
        for (const yy of [VH * .22, VH * .50, VH * .78]) {
          ctx.fillRect(hx, yy, 8, 26);
          ctx.fillStyle = 'rgba(150,150,156,.18)'; ctx.fillRect(hx, yy, 1.4, 26);
          ctx.fillStyle = 'rgba(34,36,40,.95)';
        }
      }
      if (gap > 3) {
        ctx.fillStyle = 'rgba(255,196,120,.26)';
        ctx.fillRect(VW / 2 - gap - 2, 0, 2, VH);
        ctx.fillRect(VW / 2 + gap, 0, 2, VH);
      }
      if (kd > .9) {
        const la = clamp((kd - .9) / .1, 0, 1);
        ctx.globalCompositeOperation = 'lighter';
        const ug = ctx.createLinearGradient(0, VH * .86, 0, VH);
        ug.addColorStop(0, 'rgba(255,190,118,0)');
        ug.addColorStop(1, 'rgba(255,190,118,' + (.18 * la).toFixed(3) + ')');
        ctx.fillStyle = ug; ctx.fillRect(VW * .18, VH * .86, VW * .64, VH * .14);
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = 'rgba(255,206,148,' + (.34 * la).toFixed(3) + ')';
        ctx.fillRect(VW * .18, VH - 3, VW * .64, 2);
      }
      if (kd > .88) {
        ctx.fillStyle = 'rgba(232,220,196,' + Math.min(1, (kd - .88) * 8).toFixed(2) + ')';
        ctx.font = '700 21px "Microsoft YaHei"'; ctx.textAlign = 'center';
        ctx.fillText(en ? 'the door closes behind you' : '门在你身后合上了', VW / 2, VH * .52);
      }
    }

    // 遮幅 + 淡入淡出
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, 46); ctx.fillRect(0, VH - 46, VW, 46);
    const fadeP = Math.min(1, c.t / .8, (c.dur - c.t) / .8);
    if (fadeP < 1) { ctx.fillStyle = 'rgba(0,0,0,' + (1 - fadeP).toFixed(2) + ')'; ctx.fillRect(0, 0, VW, VH); }
    if (c.t > .8) {
      ctx.globalAlpha = .45 + .28 * Math.sin(tms / 420);
      ctx.fillStyle = '#cfd8e4'; ctx.font = '12px "Microsoft YaHei"'; ctx.textAlign = 'right';
      ctx.fillText(en ? 'any key to skip' : '按任意键跳过', VW - 22, VH - 20);
    }
    ctx.restore();
  }

  // ═══════════════════ 六、挂到主循环上 ═══════════════════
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
    for (const e of enemies) if (e.k === 'frostbinder' || e.k === 'pendulum' || e.k === 'mirror') newEnemyTick(e, dt);
    sigTick(dt);
    sinTick(dt);
    p2Tick(dt);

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

  // 调试
  D.sin = () => sinStart();
  D.cine = (dir, dur) => cineStart(dir || 1, dur || 30);
  D.duo = (v) => { T.duo = !!v; if (T.duo) p2Reset(); return T.duo; };
  D.p2 = p2;
  D.sig = SIG;
})();
