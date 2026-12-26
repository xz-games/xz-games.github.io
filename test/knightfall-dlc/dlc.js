'use strict';
/* ═══════════════════════════════════════════════════════════════
   定罪之厅 · 霜冠残响 —— DLC 测试版 v0.1
   在 main.js 之后加载。只做「追加」和「包裹」：
   1) 追加 4 张新关卡 + 第 4 位骑士（守誓人，塔专属）
   2) 包裹 update / render / drawHUD / drawSelect / restart / initSelect / shellHit / onFullClear
   3) 新增：残响塔 12 层、剥夺、誓约刻度、完美格挡、战报、钟声
   不改 main.js 一行原逻辑（原文件里只有 3 处极小的挂钩注释除外）
   ═══════════════════════════════════════════════════════════════ */
(function () {
  if (window.__noDLC) return;
  const D = window.DLC = window.DLC || {};
  D.version = '0.1.0';

  // ═══════════════════ 一、4 张新关（塔的第 9~12 层）═══════════════════
  const NEW_LEVELS = [
    {
      name: '霜蚀回廊', sub: 'THE FROST-EATEN GALLERY',
      sky: ['#04070f', '#0b1a2e', '#02050b'], haze: '#1b3a5e', accent: '#9fe4ff', moon: '#cfeaff',
      plats: [plat(0, 470, 340, 'ice'), plat(410, 436, 260, 'ice'), plat(740, 470, 300, 'ice'),
              plat(1110, 434, 240, 'ice'), plat(1410, 470, 290, 'ice'),
              plat(250, 342, 130, 'ice'), plat(700, 320, 150, 'ice'), plat(1180, 344, 140, 'ice')],
      waves: [
        [{ k: 'caster', n: 3 }, { k: 'wraith', n: 2 }, { k: 'imp', n: 2 }],
        [{ k: 'charger', n: 3 }, { k: 'vigil', n: 2 }, { k: 'skyshot', n: 2 }, { k: 'husk', n: 3 }],
        [{ k: 'frostfang', n: 1 }],
      ],
    },
    {
      name: '冥河栈道', sub: 'THE STYX BOARDWALK',
      sky: ['#04060e', '#091426', '#01030a'], haze: '#172a4c', accent: '#8fb0ff', moon: '#a4b8ff',
      water: true, void: true,
      plats: [plat(0, 470, 260, 'ash'), plat(360, 452, 180, 'ash'), plat(640, 470, 210, 'ash'),
              plat(950, 440, 170, 'ash'), plat(1220, 470, 200, 'ash'), plat(1500, 452, 200, 'ash'),
              plat(300, 336, 120, 'ash'), plat(820, 352, 130, 'ash'), plat(1330, 330, 140, 'ash')],
      waves: [
        [{ k: 'wing', n: 2 }, { k: 'hex', n: 2 }, { k: 'wraith', n: 2 }],
        [{ k: 'hex', n: 2 }, { k: 'wing', n: 3 }, { k: 'bell', n: 1 }, { k: 'mortar', n: 1 }],
        [{ k: 'brute', n: 1 }, { k: 'wing', n: 3 }, { k: 'skyshot', n: 2 }, { k: 'wraith', n: 2 }],
      ],
    },
    {
      name: '钟楼', sub: 'THE BELL TOWER',
      sky: ['#05070f', '#101a2c', '#02040a'], haze: '#233453', accent: '#ffd79a', moon: '#ffe6b8',
      plats: [plat(0, 470, 380), plat(470, 412, 180), plat(760, 356, 170), plat(1060, 300, 170),
              plat(1350, 396, 180), plat(1560, 470, 140),
              plat(240, 302, 130), plat(620, 250, 140), plat(1000, 196, 150)],
      waves: [
        [{ k: 'vigil', n: 2 }, { k: 'bell', n: 2 }, { k: 'skyshot', n: 2 }],
        [{ k: 'bell', n: 2 }, { k: 'vigil', n: 2 }, { k: 'charger', n: 2 }, { k: 'caster', n: 2 }],
        [{ k: 'brute', n: 1 }, { k: 'bell', n: 2 }, { k: 'skyshot', n: 3 }, { k: 'limb', n: 2 }],
      ],
    },
    {
      name: '残响核心', sub: 'THE ECHO CORE',
      sky: ['#03040b', '#0b0d22', '#010206'], haze: '#2a1d4e', accent: '#c9a8ff', moon: '#bda8ff',
      sanctum: true,
      plats: [plat(0, 470, 1700, 'holy'), plat(150, 386, 170, 'holy'), plat(1380, 386, 170, 'holy'),
              plat(700, 348, 260, 'holy')],
      waves: [
        [{ k: 'wing', n: 3 }, { k: 'hex', n: 2 }, { k: 'skyshot', n: 2 }, { k: 'wraith', n: 2 }],
        [{ k: 'frostfang', n: 1 }],
        [{ k: 'boss2', n: 1 }],
      ],
    },
  ];
  for (const lv of NEW_LEVELS) LEVELS.push(lv);
  const FLOORS = LEVELS.length;   // 12

  // ═══════════════════ 二、守誓人（塔专属骑士）═══════════════════
  const KNIGHT4 = {
    name: '守誓人', sub: '峙守 · 冷钢',
    hp: 190, dmg: .95, spd: .95, cd: 1.05,
    trim: '#a8c0c8', glow: '170,210,215',
    passive: '完美格挡（举盾 0.16s 内接住伤害）', pkey: 'dr',
    bio: '举盾读招，格挡成功再打回去',
    skin: {
      style: 'crest', bw: 16, sw: 32,
      armL: '#6d7f88', armM: '#41525c', armD: '#1a242b', hi: 'rgba(210,235,240,.5)',
      trim: '#9fb6bd', trimD: '#5e7379', tabard: '#1d3a3d', emblem: '#b8c8a8',
      boot: '#4a5b63', bootTop: '#2c3a41', cape: '#0a1416', capeIn: '150,200,205',
      echo: '168,208,214', eye: '190,235,240',
      blade: ['240,250,252', '150,205,212'],
      helm: '#43545d', helmTop: '#6e838d', plume: '#2e6b64', plume2: '#7fc0b4',
      guard: 160, regen: 18, blockK: .7,
    },
  };
  const BASE_CHARS = CHARACTERS.length;   // 原版 6 位（characters-skins.js 已经加过三位）
  const TOWER_CHAR_INDEX = BASE_CHARS;    // 守誓人固定追加在最后

  // ═══════════════════ 三、塔的状态 ═══════════════════
  const T = D.tower = {
    on: false, floor: 0, floorT: 0,
    mode: 'normal',            // normal | timed | iron
    vow: 0, vowP: 0, perfect: 0,
    parryT: 0,
    locked: [],                // 被封的远程槽
    noDashDelay: 0,            // 闪现延迟（秒）
    hpCap: 1,                  // 血上限系数
    lockMelee: null,           // 锁死的近战下标
    deprive: [],               // 已经发生的剥夺
    kills: 0, t: 0, startedAt: 0,
    floorDamage: 0, cleanFloors: 0,
    timeLeft: 0,
    banner: null, toast: null,
    prevShell: false,
    reportT: 0, savedReport: false,
    muted: false,
  };

  const TR = (zh, en) => (settings.lang === 'en' ? en : zh);   // 注意：不要把这里叫 T，T 是塔的状态对象
  const SAVE_KEY = 'knight2d.dlc.best';
  function loadBest() { try { return JSON.parse(localStorage.getItem(SAVE_KEY) || '{}') || {}; } catch (e) { return {}; } }
  function saveBest(o) { try { localStorage.setItem(SAVE_KEY, JSON.stringify(o)); } catch (e) { } }

  // ═══════════════════ 四、音效（钟声）═══════════════════
  let ac = null;
  function bell(floor) {
    if (T.muted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ac) ac = new AC();
      if (ac.state === 'suspended') ac.resume();
      const t0 = ac.currentTime;
      const f0 = 176 * Math.pow(0.945, Math.max(0, floor - 1));
      const amps = [0.13, 0.055, 0.03, 0.016];
      [1, 2.02, 3.01, 4.23].forEach((m, i) => {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f0 * m;
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(amps[i], t0 + 0.014);
        g.gain.exponentialRampToValueAtTime(0.0008, t0 + 2.4 + i * 0.2);
        o.connect(g); g.connect(ac.destination);
        o.start(t0); o.stop(t0 + 3);
      });
    } catch (e) { }
  }

  // ═══════════════════ 五、塔的内部工具 ═══════════════════
  function toast(s, col) { T.toast = { s, t: 1.9, col: col || '#ffd9a8' }; }
  function banner(main, sub, col) { T.banner = { main, sub, t: 2.0, col: col || '#e8f2ff' }; }

  function resetTower() {
    T.floor = 0; T.floorT = 0; T.vow = 0; T.vowP = 0; T.perfect = 0;
    T.parryT = 0; T.locked = []; T.noDashDelay = 0; T.hpCap = 1; T.lockMelee = null;
    T.deprive = []; T.kills = 0; T.t = 0; T.startedAt = performance.now();
    T.floorDamage = 0; T.cleanFloors = 0; T.banner = null; T.toast = null;
    T.reportT = 0; T.savedReport = false;
  }

  function deprive(name) {
    if (T.deprive.indexOf(name) < 0) T.deprive.push(name);
    toast('残响夺走了 · ' + name, '#ff9db0');
    banner('剥夺', name, '#ff9db0');
  }

  function applyFloor(f) {
    T.floor = f; T.floorT = 0; T.floorDamage = 0;
    const lv = LEVELS[clamp(f - 1, 0, LEVELS.length - 1)];
    bell(f);                                    // 层名由游戏自己的过场卡播，这里不重复
    if (T.mode === 'timed') T.timeLeft = (lv.waves.length >= 2 && /boss|golem|warden|oath|frostfang|brood|ferryman/.test(lv.waves[lv.waves.length - 1][0].k)) ? 150 : 90;
    ensureDeprive(f);
  }

  // 剥夺是累加的：走到第 N 层，前面所有该收走的都已经收走了
  function ensureDeprive(f) {
    if (f >= 4 && !T.locked.some(v => v)) {          // ① 远程被封四格
      const pool = [];
      for (let i = 1; i < SKILLS.length; i++) pool.push(i);
      let n = 0;
      while (n < 4 && pool.length) {
        const k = Math.floor(Math.random() * pool.length);
        T.locked[pool[k]] = true; pool.splice(k, 1); n++;
      }
      if (T.locked[player.slot]) { let s = 0; while (s < SKILLS.length && T.locked[s]) s++; player.slot = s; }
      deprive('远程 · 封四格');
    }
    if (f >= 7 && T.noDashDelay === 0) { T.noDashDelay = 1.0; deprive('闪现 · 延迟一秒'); }
    if (f >= 10 && T.hpCap > .8) { T.hpCap = .8; applyHpCap(); deprive('生命上限 · −20%'); }
    if (f >= 12 && T.lockMelee == null) {
      T.lockMelee = Math.floor(Math.random() * MELEE.length);
      meleeIdx = T.lockMelee; meleeStage = 0;
      deprive('近战 · 只留一把「' + MELEE[T.lockMelee].name + '」');
    }
  }

  function applyHpCap() {
    const want = Math.max(40, Math.round(charMaxHp() * T.hpCap));
    if (player.maxhp !== want) {
      player.maxhp = want;
      if (player.hp > want) player.hp = want;
    }
  }

  function vowAdd(n) {
    if (T.vow >= 3) return;
    T.vowP += n;
    while (T.vow < 3 && T.vowP >= (T.vow + 1) * 100) {
      T.vow++;
      banner('誓约 ' + ['', 'I', 'II', 'III'][T.vow], ['', '格挡回血翻倍 · 盾反冲击波', '冲击波伤敌 · 击退', '完美格挡 · 全技能冷却归零'][T.vow], '#ffe6a8');
      impact(2.2); ringFx(player.x, player.y - 46, 210, '255,232,170', .5, 7);
      floatText(player.x, player.y - 118, '誓约 ' + ['', 'I', 'II', 'III'][T.vow], '#ffe6a8', 20);
    }
  }

  // 完美格挡结算
  function doParry(dmg, x, y) {
    T.parryT = 0;
    T.perfect++;
    player.invT = Math.max(player.invT, .18);
    const heal = T.vow >= 1 ? 6 : 3;
    player.hp = Math.min(player.maxhp, player.hp + heal);
    hitstop = Math.max(hitstop, .07);
    impact(1.8);
    shake = Math.max(shake, 3.2);
    chroma = Math.max(chroma, .5);
    ringFx(x || player.x, y || player.y - 46, 92, '255,246,214', .22, 5);
    ringFx(player.x, player.y - 46, 150, '190,240,255', .34, 3);
    kick(player.x + player.face * 26, player.y - 48, 16, { c: '#fff0c0', sp0: 140, sp1: 420, grav: 120 });
    floatText(player.x, player.y - 108, TR('完美格挡', 'PERFECT'), '#fff0c0', 18);
    vowAdd(14);

    // 誓约 I：盾反冲击波（推怪）
    if (T.vow >= 1) {
      for (const e of enemies) {
        if (e.dead) continue;
        const dx = e.x - player.x;
        if (Math.abs(dx) > 130 || Math.abs(e.y - player.y) > 90) continue;
        e.vx += Math.sign(dx || 1) * 260;
        if (T.vow >= 2) damageEnemy(e, 26, Math.sign(dx || 1) * 240, false, false, true);
      }
    }
    // 誓约 III：冷却全清
    if (T.vow >= 3) {
      for (let i = 0; i < player.cd.length; i++) player.cd[i] = 0;
      floatText(player.x, player.y - 132, TR('冷却归零', 'COOLDOWN PURGED'), '#bfe6ff', 15);
    }
  }

  // ═══════════════════ 六、开始 / 结束 ═══════════════════
  function startTower() {
    ekReset();
    const prevSaved = (() => { try { return localStorage.getItem('knight2d.char'); } catch (e) { return null; } })();
    if (CHARACTERS.length <= TOWER_CHAR_INDEX) CHARACTERS.push(KNIGHT4);
    charIdx = TOWER_CHAR_INDEX;
    applyCharacter(TOWER_CHAR_INDEX);
    try { if (prevSaved != null) localStorage.setItem('knight2d.char', prevSaved); } catch (e) { }
    selecting = false;
    T.on = true;
    resetTower();
    base.restart();
    pressed.clear(); vpressed.clear();
    mouse.clicked = mouse.down = mouse.right = mouse.mid = mouse.aiming = mouse.fireR = mouse.dash = mouse.next = false;
    toast('残响塔 · 十二层 · ' + (T.mode === 'timed' ? '限时' : T.mode === 'iron' ? '一命' : '普通'), '#dfe9ff');
  }

  function jumpFloor(n) {
    if (!T.on) { T.on = true; selecting = false; if (CHARACTERS.length <= TOWER_CHAR_INDEX) CHARACTERS.push(KNIGHT4); charIdx = TOWER_CHAR_INDEX; applyCharacter(TOWER_CHAR_INDEX); }
    n = clamp(n | 0, 1, FLOORS);
    run.level = n - 1; run.wave = 0; run.phase = 'intro'; run.t = 0;
    enemies.length = 0; clearShots(); texts.length = 0; echoes.length = 0;
    player.x = 280; player.y = LEVELS[run.level].plats[0].y; player.vy = 0; player.vx = 0;
    player.maxhp = charMaxHp(); player.hp = player.maxhp;
    camera.x = 0; camera.y = 0;
    gateReset('left');
    applyFloor(n);
  }

  // ═══════════════════ 七、包裹原函数 ═══════════════════
  const base = {
    update, render, drawHUD, drawSelect, initSelect, restart, shellHit, onFullClear, collectPick,
  };

  // 完美格挡：举盾 0.16s 内接住的伤害全部免掉（含重击破盾）
  shellHit = function (dmg, x, y, r) {
    if (T.on && T.parryT > 0) { doParry(dmg, x, y); return; }
    return base.shellHit(dmg, x, y, r);
  };

  restart = function () {
    if (T.on) resetTower();
    base.restart();
  };

  onFullClear = function () {
    if (T.on) return;              // 塔里不通关不改「轮回」
    base.onFullClear();
  };

  initSelect = function () {
    T.on = false; T.floor = 0;
    if (CHARACTERS.length > BASE_CHARS) CHARACTERS.length = BASE_CHARS;   // 把守誓人收回，选人页只留原版 6 位
    if (charIdx >= BASE_CHARS) charIdx = 0;
    base.initSelect();
  };

  // 一命模式：爱心不回血（只算收集）
  collectPick = function (it) {
    if (T.on && T.mode === 'iron' && it && it.k === 'heart') it.k = 'crystal';
    return base.collectPick(it);
  };

  update = function (dt) {
    if (T.on) towerPre(dt);
    if (selecting && !T.on) selectStripPre(dt);
    base.update(dt);
    if (T.on) towerPost(dt);
  };

  render = function () {
    base.render();
    if (T.on) drawTowerOverlay();
    else if (selecting) drawSelectStrip();
  };

  drawHUD = function () {
    base.drawHUD();
    if (!T.on) return;
    drawTowerHUD();
  };

  // ═══════════════════ 八、每帧逻辑 ═══════════════════
  function towerPre(dt) {
    // 举盾那一瞬间开格挡窗口
    if (tapped('KeyF') && player.gLock <= 0) T.parryT = T.vow >= 3 ? 0.22 : 0.16;
    if (T.parryT > 0) T.parryT = Math.max(0, T.parryT - dt);
    if (tapped('KeyM')) { T.muted = !T.muted; toast(T.muted ? '钟声 关' : '钟声 开'); }
  }

  function towerPost(dt) {
    // 层切换
    if (!T.inHidden && run.level + 1 !== T.floor && run.phase !== 'dead') applyFloor(run.level + 1);

    T.t += dt; T.floorT += dt;
    if (T.toast) { T.toast.t -= dt; if (T.toast.t <= 0) T.toast = null; }
    if (T.banner) { T.banner.t -= dt; if (T.banner.t <= 0) T.banner = null; }

    // 剥夺：近战锁
    if (T.lockMelee != null && meleeIdx !== T.lockMelee) meleeIdx = T.lockMelee;
    // 剥夺：血上限
    if (T.hpCap < 1) applyHpCap();

    // 无伤清层：进 clear 那一刻结算
    if (run.phase === 'clear' && !T._clearCounted) {
      T._clearCounted = true;
      if (T.floorDamage <= 0.01) { T.cleanFloors++; vowAdd(30); toast('无伤通过 · 誓约 +30', '#a8e6c0'); }
      else vowAdd(8);
    }
    if (run.phase !== 'clear') T._clearCounted = false;

    // 限时模式
    if (T.mode === 'timed' && (run.phase === 'wave' || run.phase === 'intro') && T.timeLeft > 0) {
      T.timeLeft -= dt;
      if (T.timeLeft <= 0) {
        T.hpCap = Math.max(.55, T.hpCap - .08);
        applyHpCap();
        floatText(player.x, player.y - 120, TR('超时 · 上限 −8%', 'TIME OUT · −8% MAX HP'), '#ff9db0', 18);
        T.timeLeft = 60;
      }
    }

    // 第 12 层：残响骑士
    if (T.floor === FLOORS) echoTick(dt); else if (EK.e) ekReset();

    // 统计：击杀 + 受伤
    T.kills = run.kills || T.kills;
    if (player.hp < (T._lastHp == null ? player.hp : T._lastHp)) T.floorDamage += Math.max(0, (T._lastHp - player.hp));
    T._lastHp = player.hp;

    // 死亡：进战报
    if (run.phase === 'dead') {
      T.reportT += dt;
      if (tapped('KeyS')) saveReport();
    }
    if (run.phase === 'win') {
      if (tapped('KeyS')) saveReport();
    }
  }

  // ═══════════════════ 九、选人页的入口（场景里封着的第二道门） ═══════════════════
  // 选人页右边本身就是一个石头房间：左边是试炼之门，右边墙上再有一道封死的拱门 = 残响塔。
  // 不在版面上另外挂浮条，门就长在墙里，跟场景一个质感。
  const DOOR = { x: 838, y: 300, w: 56, h: 110 };
  const PANEL = { x: 296, y: 120, w: 368, h: 330 };
  const MODES = [
    { k: 'normal', zh: '普通', en: 'NORMAL', d: '十二层，按自己的节奏走。死了从第一层重来。' },
    { k: 'timed', zh: '限时', en: 'TIMED', d: '每层 90 秒。超时削血上限，不重来。' },
    { k: 'iron', zh: '一命', en: 'IRON', d: '一次死亡结束全塔，爱心不回血。' },
  ];

  function hitRect(x, y, r) { return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h; }
  function modeRect(i) { return { x: PANEL.x + 18, y: PANEL.y + 92 + i * 50, w: PANEL.w - 36, h: 42 }; }
  function closeRect() { return { x: PANEL.x + PANEL.w - 30, y: PANEL.y + 12, w: 18, h: 18 }; }

  function selectStripPre() {
    if (settingsOpen || IPAD_HINT.on) return;
    if (T.panel) {
      if (tapped('Escape') || (mouse.clicked && hitRect(mouse.x, mouse.y, closeRect()))) {
        T.panel = false; mouse.clicked = false; return;
      }
      for (let i = 0; i < MODES.length; i++) {
        if (tapped('Digit' + (i + 1)) ||
            (mouse.clicked && hitRect(mouse.x, mouse.y, modeRect(i)))) {
          T.mode = MODES[i].k; T.panel = false; mouse.clicked = false; startTower(); return;
        }
      }
      // 第四行：双人 · 第二把剑（开关，不开面板）
      if (tapped('Digit4') || (mouse.clicked && hitRect(mouse.x, mouse.y, modeRect(3)))) {
        T.duo = !T.duo; mouse.clicked = false;
        toast(T.duo ? '双人 · 第二把剑 开' : '双人 · 第二把剑 关', '#bfe6ff');
        return;
      }
      if (mouse.clicked) mouse.clicked = false;   // 面板开着：吞掉点击，别去误触别的按钮
      return;
    }
    if (tapped('KeyT')) { startTower(); return; }
    if (!mouse.clicked) return;
    if (hitRect(mouse.x, mouse.y, DOOR)) { T.panel = true; mouse.clicked = false; }
  }

  // 启动动画（标题）期间先别把门摆出来
  function splashShowing() {
    try { return typeof splash !== 'undefined' && splash.active; } catch (e) { return false; }
  }
  function drawSelectStrip() {
    if (settingsOpen) return;
    if (splashShowing()) return;
    drawTowerDoorFront();
    if (T.panel) drawTowerPanel();
  }

  // 门分两截画：砖石/门洞/铜牌板先打进像素层，压在英雄身后；字和箭头最后盖在最上层
  if (typeof drawPlayer === 'function') {
    const baseDrawPlayer = drawPlayer;
    drawPlayer = function (p) {
      if (selecting && !T.on && !settingsOpen && !T.panel && !splashShowing()) {
        try { drawTowerDoorBack(); } catch (e) { }
      }
      return baseDrawPlayer.apply(this, arguments);
    };
  }

  function archOutline(inset, fresh) {
    const d = DOOR, R = d.w / 2 + 7;
    const x0 = d.x - 7 + inset, x1 = d.x + d.w + 7 - inset;
    const rr = R - inset, topY = d.y - 7 + inset;
    if (fresh !== false) ctx.beginPath();
    ctx.moveTo(x0, d.y + d.h);
    ctx.lineTo(x0, topY + rr);
    ctx.quadraticCurveTo(x0, topY, x0 + rr, topY);
    ctx.quadraticCurveTo(x1, topY, x1, topY + rr);
    ctx.lineTo(x1, d.y + d.h);
    ctx.closePath();
  }
  function doorHover() {
    const d = DOOR;
    return !T.panel && mouse.x > d.x - 8 && mouse.x < d.x + d.w + 8 && mouse.y > d.y - 8 && mouse.y < d.y + d.h + 8;
  }

  // 砖石那一层：拱券 + 门洞 + 铁箍 + 铜牌底 + 朱封 + 拱顶霜
  function drawTowerDoorBack() {
    const d = DOOR, hov = doorHover();
    const cx = d.x + d.w / 2, R = d.w / 2 + 7;
    ctx.save();
    ctx.fillStyle = 'rgba(3,5,9,.45)';
    ctx.fillRect(d.x - 10, d.y + d.h - 3, d.w + 20, 6);
    ctx.beginPath();
    archOutline(0, false); archOutline(8, false);
    ctx.fillStyle = hov ? '#4b5574' : '#38405a';
    ctx.fill('evenodd');
    ctx.save();
    ctx.beginPath();
    archOutline(0, false); archOutline(8, false);
    ctx.clip('evenodd');
    ctx.fillStyle = 'rgba(10,13,20,.55)';
    for (let i = 0; i <= 12; i++) {
      const ang = Math.PI + (i / 12) * Math.PI;
      const px = cx + Math.cos(ang) * R, py = d.y - 7 + R + Math.sin(ang) * R;
      ctx.fillRect(px - .5, py - 14, 1, 28);
    }
    ctx.fillStyle = 'rgba(190,205,235,.10)';
    ctx.fillRect(d.x - 7, d.y + d.h - 46, 7, 46);
    ctx.fillRect(d.x + d.w + 1, d.y + d.h - 46, 6, 46);
    ctx.restore();
    ctx.strokeStyle = 'rgba(190,206,240,.30)';
    ctx.lineWidth = 1.5;
    archOutline(1); ctx.stroke();
    // 门洞
    ctx.save();
    archOutline(8); ctx.clip();
    ctx.fillStyle = '#080b12';
    ctx.fillRect(d.x - 20, d.y - 20, d.w + 40, d.h + 30);
    const gb = d.y + d.h - 40;
    const rg = ctx.createLinearGradient(0, gb, 0, d.y + d.h);
    rg.addColorStop(0, 'rgba(166,54,42,0)');
    rg.addColorStop(1, 'rgba(166,54,42,.20)');
    ctx.fillStyle = rg;
    ctx.fillRect(d.x - 20, gb, d.w + 40, 40);
    // 两道铁箍 + 铆钉
    for (const by of [d.y + Math.round(d.h * .46), d.y + Math.round(d.h * .72)]) {
      ctx.fillStyle = '#1b2029'; ctx.fillRect(d.x + 2, by, d.w - 4, 5);
      ctx.fillStyle = '#4a5164'; ctx.fillRect(d.x + 2, by, d.w - 4, 1);
      ctx.fillStyle = '#333a49';
      for (let i = d.x + 8; i < d.x + d.w - 8; i += 24) ctx.fillRect(i, by + 2, 2, 2);
    }
    ctx.restore();
    // 门楣横铜牌：压在拱顶正中当券心石
    const pl = { x: cx - 27, y: d.y - 30, w: 54, h: 19 };
    ctx.fillStyle = '#3a3226'; ctx.fillRect(pl.x, pl.y, pl.w, pl.h);
    ctx.fillStyle = '#6b5a3a'; ctx.fillRect(pl.x + 1, pl.y + 1, pl.w - 2, pl.h - 2);
    ctx.strokeStyle = 'rgba(28,24,18,.85)'; ctx.lineWidth = 1;
    ctx.strokeRect(pl.x + 1.5, pl.y + 1.5, pl.w - 3, pl.h - 3);
    ctx.fillStyle = 'rgba(28,24,18,.7)';
    ctx.fillRect(pl.x + 3, pl.y + 3, 2, 2); ctx.fillRect(pl.x + pl.w - 5, pl.y + 3, 2, 2);
    ctx.fillRect(pl.x + 3, pl.y + pl.h - 5, 2, 2); ctx.fillRect(pl.x + pl.w - 5, pl.y + pl.h - 5, 2, 2);

    // 门洞里沿一点反光，免得整扇像个黑洞
    ctx.save();
    archOutline(9); ctx.clip();
    ctx.strokeStyle = 'rgba(126,158,196,.16)'; ctx.lineWidth = 3;
    archOutline(10); ctx.stroke();
    ctx.restore();
    // 拱顶的霜
    ctx.fillStyle = 'rgba(200,240,255,.55)';
    ctx.fillRect(cx - 8, d.y - 8, 16, 2);
    ctx.fillRect(cx - 3, d.y - 12, 2, 5);
    ctx.fillRect(cx + 5, d.y - 10, 2, 4);
    ctx.restore();
  }

  // 最上层的字与箭头：全分辨率，不跟着像素层一起发糊
  function drawTowerDoorFront() {
    const d = DOOR, en = settings.lang === 'en', hov = doorHover();
    const cx = d.x + d.w / 2;
    const pu = .5 + .5 * Math.sin(performance.now() / 430);
    ctx.save();
    // 门楣铜牌上的字（横排）
    const pl = { x: cx - 27, y: d.y - 30, w: 54, h: 19 };
    ctx.fillStyle = hov ? '#fff0cd' : '#e6d3a4';
    ctx.font = '700 ' + (en ? 10 : 12) + 'px "Microsoft YaHei", system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(en ? 'ECHO' : '残响塔', cx, pl.y + pl.h / 2 + 1);
    // 门上方漂着的箭头
    const bob = Math.sin(performance.now() / 700) * 3;
    const ay = d.y - 46 + bob;
    ctx.globalAlpha = .55 + .45 * pu;
    ctx.fillStyle = hov ? '#fff0cd' : '#d8c79a';
    ctx.beginPath();
    ctx.moveTo(cx, ay + 12);
    ctx.lineTo(cx - 9, ay);
    ctx.lineTo(cx - 4, ay);
    ctx.lineTo(cx - 4, ay - 8);
    ctx.lineTo(cx + 4, ay - 8);
    ctx.lineTo(cx + 4, ay);
    ctx.lineTo(cx + 9, ay);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = hov ? 'rgba(255,232,170,.95)' : 'rgba(214,198,160,.7)';
    ctx.font = '700 11px "Microsoft YaHei", system-ui';
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(en ? 'ENTER' : '点击进入', cx, d.y + d.h + 16);
    ctx.restore();
  }

  // 点门之后的模式面板
  function drawTowerPanel() {
    const en = settings.lang === 'en';
    ctx.save();
    ctx.fillStyle = 'rgba(4,6,11,.7)'; ctx.fillRect(0, 0, VW, VH);
    const p = PANEL;
    ctx.fillStyle = '#0d1120'; ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.strokeStyle = 'rgba(176,104,88,.8)'; ctx.lineWidth = 2;
    ctx.strokeRect(p.x + 1, p.y + 1, p.w - 2, p.h - 2);
    ctx.fillStyle = '#a6362a'; ctx.fillRect(p.x, p.y, 5, p.h);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#f0cf92'; ctx.font = '700 20px "Microsoft YaHei", system-ui';
    ctx.fillText(en ? 'Echo Tower' : '残响塔', p.x + 22, p.y + 36);
    ctx.fillStyle = 'rgba(190,178,160,.78)'; ctx.font = '11px "Microsoft YaHei", system-ui';
    ctx.fillText(en ? '12 floors · deprivations · vow · Oathkeeper' : '十二层 · 四段剥夺 · 誓约刻度 · 守誓人', p.x + 22, p.y + 58);
    // 关闭
    const c = closeRect();
    ctx.strokeStyle = 'rgba(160,120,110,.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(c.x + .5, c.y + .5, c.w - 1, c.h - 1);
    ctx.fillStyle = 'rgba(210,180,170,.8)'; ctx.font = '12px "Microsoft YaHei", system-ui';
    ctx.textAlign = 'center'; ctx.fillText('×', c.x + c.w / 2, c.y + 13);
    // 三个模式
    for (let i = 0; i < MODES.length; i++) {
      const m = MODES[i], r = modeRect(i);
      const on = T.mode === m.k, h2 = mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h;
      ctx.fillStyle = on ? 'rgba(140,44,34,.85)' : h2 ? 'rgba(48,29,30,.95)' : 'rgba(17,21,33,.9)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = on ? 'rgba(255,200,180,.85)' : h2 ? 'rgba(190,130,115,.7)' : 'rgba(96,104,124,.45)';
      ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
      ctx.textAlign = 'left';
      ctx.fillStyle = on ? '#ffeade' : '#e8dfcc';
      ctx.font = '700 15px "Microsoft YaHei", system-ui';
      ctx.fillText((i + 1) + '  ' + (en ? m.en : m.zh), r.x + 12, r.y + 19);
      ctx.fillStyle = on ? 'rgba(255,225,210,.8)' : 'rgba(170,180,196,.72)';
      ctx.font = '11px "Microsoft YaHei", system-ui';
      const desc = en ? { normal: '12 floors at your own pace. Death restarts from floor 1.', timed: '90s per floor. Overtime cuts max HP — no restart.', iron: 'One death ends the run. Hearts do not heal.' }[m.k] : m.d;
      ctx.fillText(desc, r.x + 12, r.y + 34);
    }
    // 第四行：双人 · 第二把剑（可选，默认关）
    {
      const r = modeRect(3);
      const h3 = mouse.x > r.x && mouse.x < r.x + r.w && mouse.y > r.y && mouse.y < r.y + r.h;
      ctx.fillStyle = T.duo ? 'rgba(30,72,86,.9)' : h3 ? 'rgba(26,34,48,.95)' : 'rgba(15,19,30,.9)';
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeStyle = T.duo ? 'rgba(150,230,255,.85)' : h3 ? 'rgba(120,160,180,.6)' : 'rgba(84,96,116,.45)';
      ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
      ctx.textAlign = 'left';
      ctx.fillStyle = T.duo ? '#d8f6ff' : '#c8d4dd';
      ctx.font = '700 15px "Microsoft YaHei", system-ui';
      ctx.fillText('4  ' + (en ? 'Second Blade (co-op)' : '双人 · 第二把剑'), r.x + 12, r.y + 19);
      ctx.fillStyle = T.duo ? 'rgba(200,240,255,.85)' : 'rgba(150,168,186,.75)';
      ctx.font = '11px "Microsoft YaHei", system-ui';
      ctx.fillText(en ? 'a second knight on one screen · , . / P · off by default'
        : '同屏第二个骑士 · 逗号/句号 走 · 斜杠 跳 · P 砍 · 默认关', r.x + 12, r.y + 34);
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(150,140,128,.75)'; ctx.font = '11px "Microsoft YaHei", system-ui';
    ctx.fillText(en ? '1 / 2 / 3 or click · 4 co-op · Esc to close' : '点一下选模式 · 1/2/3 · 4 双人 · Esc 返回', p.x + 22, p.y + p.h - 14);
    ctx.restore();
  }

  // ═══════════════════ 十、塔内 HUD ═══════════════════
  // 位置：画面最下面那条空带。游戏的顶栏（血量/技能/金币）和地面以上的战斗区都不碰，
  // 只占 y462–508 这一条，刚好在游戏自己的操作提示（y516）上面。
  const HX = 24, HY = 460, HW = 500, HH = 48;
  function drawTowerHUD() {
    if (T.inHidden) return;
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,14,.70)';
    ctx.fillRect(HX, HY, HW, HH);
    ctx.fillStyle = 'rgba(166,54,42,.9)';
    ctx.fillRect(HX, HY, 3, HH);
    ctx.strokeStyle = 'rgba(140,152,175,.15)'; ctx.lineWidth = 1;
    ctx.strokeRect(HX + .5, HY + .5, HW - 1, HH - 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';

    // ── 第一行 y=HY+16：12 个层点 + 层名，右上角是模式/倒计时
    const dw = 16, gap = 2, d0 = HX + 62, d1 = HY + 12;
    for (let i = 0; i < FLOORS; i++) {
      const bx = d0 + i * (dw + gap), on = i + 1 === T.floor, done = i + 1 < T.floor;
      ctx.fillStyle = on ? '#ffd08a' : done ? 'rgba(128,158,198,.92)' : 'rgba(58,70,88,.9)';
      ctx.fillRect(bx, d1, dw, 5);
      if (on) { ctx.fillStyle = 'rgba(255,208,138,.30)'; ctx.fillRect(bx - 1, d1 - 3, dw + 2, 11); }
      if (i + 1 === 4 || i + 1 === 7 || i + 1 === 10 || i + 1 === 12) {
        ctx.fillStyle = on ? '#ffb0bc' : 'rgba(166,54,42,.95)';
        ctx.fillRect(bx + dw / 2 - 1, d1 + 6, 2, 3);
      }
    }
    ctx.font = '700 10px "Microsoft YaHei", system-ui';
    ctx.fillStyle = '#e8c88d';
    ctx.fillText('残响塔', HX + 13, d1 + 6);
    ctx.fillStyle = '#eaf2ff';
    ctx.fillText('第 ' + T.floor + ' / ' + FLOORS + ' 层', d0 + FLOORS * (dw + gap) + 8, d1 + 6);
    if (T.mode !== 'normal') {
      ctx.textAlign = 'right';
      ctx.fillStyle = T.mode === 'iron' ? '#ff9db0' : '#ffd08a';
      ctx.fillText(T.mode === 'iron' ? '一命' : '限时 ' + Math.max(0, Math.ceil(T.timeLeft)) + 's', HX + HW - 10, d1 + 6);
      ctx.textAlign = 'left';
    }

    // ── 第二行 y=HY+35：誓约刻度 + 完美 + 剥夺
    const vy = HY + 35, vw = 78, seg = vw / 3, lx = HX + 13;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(lx, vy - 6, vw, 6);
    const pAll = T.vow >= 3 ? 300 : T.vow * 100 + T.vowP;
    for (let i = 0; i < 3; i++) {
      const f = clamp((pAll - i * 100) / 100, 0, 1);
      ctx.fillStyle = i < T.vow ? '#ffe0a0' : 'rgba(206,172,120,.92)';
      ctx.fillRect(lx + i * seg + .5, vy - 5.5, (seg - 1) * f, 5);
      if (i > 0) { ctx.fillStyle = 'rgba(4,7,12,.95)'; ctx.fillRect(lx + i * seg - .5, vy - 6, 1, 6); }
    }
    ctx.font = '10px "Microsoft YaHei", system-ui';
    ctx.fillStyle = '#ffe0a0';
    ctx.fillText('誓约 ' + ['—', 'I', 'II', 'III'][T.vow], lx + vw + 8, vy);
    let tx = lx + vw + 64;
    ctx.fillStyle = '#cfe4ff';
    ctx.fillText('完美 ' + T.perfect, tx, vy); tx += 58;
    if (T.deprive.length) {
      ctx.fillStyle = 'rgba(255,140,150,.95)';
      ctx.fillText('剥夺 ' + T.deprive.length + ' 项', tx, vy);
    }
    ctx.textAlign = 'left';

    // 被封的技能格：盖一层暗罩 + 「封」
    if (T.locked.some(v => v)) {
      for (let i = 0; i < SKILLS.length; i++) {
        if (!T.locked[i]) continue;
        const r = rangeRect(i);
        if (!r) continue;
        ctx.fillStyle = 'rgba(12,7,9,.8)';
        ctx.fillRect(r.x, r.y, r.w, r.h);
        ctx.strokeStyle = 'rgba(166,54,42,.95)'; ctx.lineWidth = 1;
        ctx.strokeRect(r.x + .5, r.y + .5, r.w - 1, r.h - 1);
        ctx.fillStyle = 'rgba(255,170,160,.95)'; ctx.font = '700 15px "Microsoft YaHei", system-ui';
        ctx.textAlign = 'center';
        ctx.fillText('封', r.x + r.w / 2, r.y + r.h / 2 + 6);
      }
      ctx.textAlign = 'left';
    }
    ctx.restore();
  }

  // ═══════════════════ 十一、层横幅 / 提示 / 战报 / 结局 ═══════════════════
  function drawTowerOverlay() {
    ctx.save();
    ctx.textAlign = 'center';
    if (T.banner) {
      const a = Math.min(1, T.banner.t / .5);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(6,8,14,.78)';
      ctx.fillRect(VW / 2 - 200, 250, 400, 70);
      ctx.strokeStyle = 'rgba(255,210,160,.45)'; ctx.lineWidth = 1;
      ctx.strokeRect(VW / 2 - 199.5, 250.5, 399, 69);
      ctx.fillStyle = T.banner.col; ctx.font = '700 12px "Microsoft YaHei", system-ui';
      ctx.fillText(T.banner.main, VW / 2, 273);
      ctx.fillStyle = '#f2ecdf'; ctx.font = '700 24px "Microsoft YaHei", system-ui';
      ctx.fillText(T.banner.sub, VW / 2, 304);
      ctx.globalAlpha = 1;
    }
    if (T.toast) {
      const a = Math.min(1, T.toast.t / .4);
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(6,8,14,.62)';
      ctx.fillRect(VW / 2 - 170, 424, 340, 28);
      ctx.fillStyle = T.toast.col; ctx.font = '700 13px "Microsoft YaHei", system-ui';
      ctx.fillText(T.toast.s, VW / 2, 443);
      ctx.globalAlpha = 1;
    }
    if (T.floor === FLOORS) drawEchoBar();
    if (run.phase === 'dead' && T.reportT > 1.0) drawReport(false);
    if (run.phase === 'win') drawReport(true);
    ctx.restore();
  }

  function stats() {
    const sec = Math.max(1, Math.round((performance.now() - T.startedAt) / 1000));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0'), ss = String(sec % 60).padStart(2, '0');
    return {
      floor: T.floor, vow: T.vow, perfect: T.perfect, kills: run.kills | 0,
      clean: T.cleanFloors, time: mm + ':' + ss, depr: T.deprive.slice(),
    };
  }

  function drawReport(win) {
    const s = stats();
    const w = 560, h = 330, x = (VW - w) / 2, y = (VH - h) / 2 - 10;
    // 米纸底
    ctx.fillStyle = 'rgba(6,7,12,.82)'; ctx.fillRect(0, 0, VW, VH);
    ctx.fillStyle = '#f4eede'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(43,51,64,.35)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + 10.5, y + 10.5, w - 21, h - 21);
    // 网格
    ctx.strokeStyle = 'rgba(120,130,140,.12)';
    for (let i = 1; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x + i * w / 9, y); ctx.lineTo(x + i * w / 9, y + h); ctx.stroke(); }
    for (let i = 1; i < 7; i++) { ctx.beginPath(); ctx.moveTo(x, y + i * h / 7); ctx.lineTo(x + w, y + i * h / 7); ctx.stroke(); }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#2b3340';
    ctx.font = '700 22px "Microsoft YaHei", system-ui';
    ctx.fillText(win ? (T.vow >= 3 ? '钟声响了 · 你走了出去' : '塔塌了 · 你走了出去') : '止步于第 ' + s.floor + ' 层', x + 34, y + 58);
    ctx.fillStyle = '#b3372c'; ctx.font = '700 12px "Microsoft YaHei", system-ui';
    ctx.fillText('定罪之厅 · 霜冠残响　DLC 测试版 v' + D.version, x + 34, y + 82);

    const rows = [
      ['到达层数', s.floor + ' / ' + FLOORS],
      ['誓约', ['—', 'I', 'II', 'III'][s.vow]],
      ['完美格挡', s.perfect + ' 次'],
      ['击杀', s.kills],
      ['无伤通过', s.clean + ' 层'],
      ['用时', s.time],
    ];
    ctx.font = '14px "Microsoft YaHei", system-ui';
    rows.forEach((r, i) => {
      const ry = y + 118 + i * 26;
      ctx.fillStyle = '#5b6472'; ctx.fillText(r[0], x + 34, ry);
      ctx.fillStyle = '#2b3340'; ctx.font = '700 14px "Microsoft YaHei", system-ui';
      ctx.fillText(String(r[1]), x + 150, ry);
      ctx.font = '14px "Microsoft YaHei", system-ui';
    });
    // 剥夺
    ctx.fillStyle = '#b3372c'; ctx.font = '12px "Microsoft YaHei", system-ui';
    ctx.fillText('被夺走的', x + 300, y + 118);
    ctx.fillStyle = '#5b6472';
    (s.depr.length ? s.depr : ['（一层都没被夺走）']).forEach((d, i) => {
      ctx.fillText('· ' + d, x + 300, y + 142 + i * 20);
    });

    // 红章
    ctx.save();
    ctx.translate(x + w - 74, y + h - 74);
    ctx.rotate(-.12);
    ctx.strokeStyle = 'rgba(166,54,42,.85)'; ctx.lineWidth = 2;
    ctx.strokeRect(-34, -22, 68, 44);
    ctx.fillStyle = 'rgba(166,54,42,.9)'; ctx.textAlign = 'center';
    ctx.font = '700 15px "Microsoft YaHei", system-ui';
    ctx.fillText('XZ', 0, 2);
    ctx.font = '9px "Microsoft YaHei", system-ui';
    ctx.fillText('GAMES', 0, 15);
    ctx.restore();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#5b6472'; ctx.font = '12px "Microsoft YaHei", system-ui';
    ctx.fillText('Enter 重来一遍　·　S 保存战报（PNG）　·　N 生成塔志　·　C 换角色', x + w / 2, y + h - 18);
    ctx.textAlign = 'left';
  }

  // 战报 PNG（米纸底 + 网格 + 红章，站上一直用的那套）
  function saveReport() {
    const s = stats();
    const W = 900, H = 1180;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#f4eede'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,130,140,.16)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 60) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    for (let y = 0; y < H; y += 60) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
    g.strokeStyle = 'rgba(43,51,64,.35)'; g.strokeRect(30.5, 30.5, W - 61, H - 61);

    g.fillStyle = '#2b3340'; g.textAlign = 'left';
    g.font = '700 44px "Microsoft YaHei", system-ui';
    g.fillText('定罪之厅 · 霜冠残响', 72, 132);
    g.fillStyle = '#b3372c'; g.font = '700 20px "Microsoft YaHei", system-ui';
    g.fillText('KNIGHTFALL · ECHO TOWER', 72, 172);
    g.fillStyle = '#5b6472'; g.font = '18px "Microsoft YaHei", system-ui';
    g.fillText('DLC 测试版 v' + D.version + '　' + new Date().toLocaleDateString(), 72, 204);

    g.fillStyle = '#2b3340'; g.font = '700 150px "Microsoft YaHei", system-ui';
    g.fillText(String(s.floor), 72, 380);
    g.font = '700 30px "Microsoft YaHei", system-ui';
    g.fillStyle = '#5b6472';
    g.fillText('/ ' + FLOORS + ' 层', 72 + String(s.floor).length * 96, 380);

    // 见过墙缝里那位：盖一枚小印，别人一看就知道你多走了一步
    if (loadBest().orig) {
      g.save(); g.translate(W - 188, 452); g.rotate(-.075);
      g.strokeStyle = 'rgba(166,54,42,.82)'; g.lineWidth = 3;
      g.strokeRect(-80, -34, 160, 68);
      g.fillStyle = 'rgba(166,54,42,.92)'; g.textAlign = 'center';
      g.font = '700 27px "Microsoft YaHei", system-ui'; g.fillText('原罪之印', 0, 4);
      g.font = '13px "Microsoft YaHei", system-ui'; g.fillText('THE SIN UNDER THE WALL', 0, 24);
      g.restore(); g.textAlign = 'left';
    }

    const rows = [
      ['誓约等级', ['—', 'I', 'II', 'III'][s.vow]],
      ['完美格挡', s.perfect + ' 次'],
      ['击杀', String(s.kills)],
      ['无伤通过', s.clean + ' 层'],
      ['坚持', s.time],
    ];
    g.font = '22px "Microsoft YaHei", system-ui';
    rows.forEach((r, i) => {
      const y = 470 + i * 52;
      g.fillStyle = '#8a9099'; g.fillText(r[0], 72, y);
      g.fillStyle = '#2b3340'; g.font = '700 22px "Microsoft YaHei", system-ui';
      g.fillText(r[1], 260, y);
      g.font = '22px "Microsoft YaHei", system-ui';
      g.strokeStyle = 'rgba(120,130,140,.2)';
      g.beginPath(); g.moveTo(72, y + 18); g.lineTo(W - 72, y + 18); g.stroke();
    });

    g.fillStyle = '#b3372c'; g.font = '700 20px "Microsoft YaHei", system-ui';
    g.fillText('被夺走的', 72, 780);
    g.fillStyle = '#5b6472'; g.font = '20px "Microsoft YaHei", system-ui';
    (s.depr.length ? s.depr : ['一层都没被夺走']).forEach((d, i) => g.fillText('· ' + d, 72, 816 + i * 30));

    // 红章
    g.save(); g.translate(W - 170, H - 170); g.rotate(-.12);
    g.strokeStyle = 'rgba(166,54,42,.85)'; g.lineWidth = 4; g.strokeRect(-62, -40, 124, 80);
    g.fillStyle = 'rgba(166,54,42,.9)'; g.textAlign = 'center';
    g.font = '700 34px "Microsoft YaHei", system-ui'; g.fillText('XZ', 0, 6);
    g.font = '15px "Microsoft YaHei", system-ui'; g.fillText('GAMES', 0, 28);
    g.restore();

    g.fillStyle = 'rgba(90,100,110,.8)'; g.font = '15px "Microsoft YaHei", system-ui'; g.textAlign = 'left';
    g.fillText('xz-games.github.io', 72, H - 66);
    g.textAlign = 'right';
    g.fillText('想法和手感我定，代码和美术靠 ChatGPT，打磨和修 bug 靠豆包', W - 72, H - 66);

    c.toBlob(blob => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '霜冠残响-战报-第' + s.floor + '层.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, 'image/png');
    toast('战报已保存', '#a8e6c0');
  }

  // ═══════════════════ 十二、残响骑士（第 12 层 Boss） ═══════════════════
  // 设计：塔不造一个更强的自己，它把你的动作录下来再放一遍。
  // 它永远比你慢半步 —— 你刚挥完刀，它才挥；你刚跳，它才起。
  // 你越熟自己的招式，它越好打；你乱按，它就更乱，因为它照抄的就是乱按。
  ENEMY_DEF.echo = {
    hp: 2400, speed: 0, reach: 0, dmg: 0, tele: .4, w: 34, h: 64,
    color: '#0f2a3a', glow: '#9ff0ff', name: '残响骑士',
    fly: true, ghost: true,
  };
  (function () {
    const L12 = LEVELS[FLOORS - 1];
    if (!L12) return;
    L12.waves = [[{ k: 'echo', n: 1 }, { k: 'husk', n: 2 }]];
    L12.name = '残响核心';
  })();

  const EK = {
    e: null, rec: [], queue: [], trail: [], phase: 1, delay: .72,
    prevAtk: 0, prevDash: 0, prevShell: false, prevCd: [], swing: 0, say: 0,
  };

  function ekReset() {
    EK.e = null; EK.rec.length = 0; EK.queue.length = 0; EK.trail.length = 0;
    EK.phase = 1; EK.delay = .72; EK.prevAtk = 0; EK.prevDash = 0; EK.prevShell = false;
    EK.prevCd = new Array(SKILLS.length).fill(0); EK.swing = 0; EK.gy = undefined;
  }

  function ekAt(d) {
    const t0 = T.t - d;
    for (let i = EK.rec.length - 1; i >= 0; i--) if (EK.rec[i].t <= t0) return EK.rec[i];
    return EK.rec[0] || null;
  }

  function ekHit(dmg, rad) {
    const e = EK.e;
    if (!e || e.dead) return false;
    if (Math.abs(player.x - e.x) < rad && Math.abs(player.y - e.y) < 110) {
      hurtPlayer(dmg, e.x);
      return true;
    }
    return false;
  }

  // 每帧：录、追、回放
  function echoTick(dt) {
    let e = EK.e;
    if (!e || e.dead) {
      e = EK.e = enemies.find(x => x.k === 'echo' && !x.dead) || null;
      if (!e) { EK.rec.length = 0; return; }
      e.echoSpawn = T.t;
      toast('残响骑士 · 它照着你的样子站了起来', '#9ff0ff');
    }
    // ① 录：记下玩家这一刻在哪
    EK.rec.push({ t: T.t, x: player.x, y: player.y, face: player.face });
    while (EK.rec.length > 240) EK.rec.shift();

    // ② 追：走到你半步之前待的地方
    const tg = ekAt(EK.delay);
    if (tg) {
      const sp = 150 + EK.phase * 55;
      const dx = tg.x - e.x;
      e.x += Math.sign(dx) * Math.min(Math.abs(dx), sp * dt);
      e.y = player.y - 66;   // 脚底线跟玩家一致（引擎对 ghost 也是吸到这个高度）
      e.face = dx >= 0 ? 1 : -1;
    }
    // 不许贴到玩家身上：始终留出"半步"的距离，不然它整个人糊在你身上看不见
    const gap = e.x - player.x;
    if (Math.abs(gap) < 96) e.x = player.x + (gap >= 0 ? 96 : -96);
    e.x = clamp(e.x, 40, ARENA.w - 40);
    e.y = clamp(e.y, FLOOR - 230, FLOOR);

    // 引擎对 ghost 类的 y 会强制吸到 player.y - 66：换成"脚底线"再平滑一次
    const gyNow = e.y + 66;
    EK.gy = EK.gy === undefined ? gyNow : EK.gy + (gyNow - EK.gy) * Math.min(1, dt * 12);

    // 影子尾迹
    if (!EK.trail.length || T.t - EK.trail[EK.trail.length - 1].t > .05) {
      EK.trail.push({ t: T.t, x: e.x, y: e.y, face: e.face });
      while (EK.trail.length > 7) EK.trail.shift();
    }

    // ③ 录到你的动作 → 排一条 delay 之后才执行的队
    if (player.atkCD > EK.prevAtk + .04) EK.queue.push({ at: T.t + EK.delay, kind: 'slash' });
    EK.prevAtk = player.atkCD;
    if (player.dashT > EK.prevDash + .01) EK.queue.push({ at: T.t + EK.delay, kind: 'dash' });
    EK.prevDash = player.dashT;
    if (player.shellUp && !EK.prevShell) EK.queue.push({ at: T.t + EK.delay, kind: 'guard' });
    EK.prevShell = player.shellUp;
    for (let i = 0; i < SKILLS.length; i++) {
      const c = player.cd[i] || 0, p = EK.prevCd[i] || 0;
      if (c > p + .35) EK.queue.push({ at: T.t + EK.delay, kind: 'cast', slot: i });
      EK.prevCd[i] = c;
    }

    // ④ 放：到点了就照着做一遍
    for (let i = EK.queue.length - 1; i >= 0; i--) {
      if (T.t < EK.queue[i].at) continue;
      const a = EK.queue.splice(i, 1)[0];
      ekPlay(a, e);
    }

    if (e.guardT > 0) e.guardT -= dt;
    if (EK.swing > 0) EK.swing -= dt;
    if (e.dashVx) { e.x += e.dashVx * dt; e.dashVx *= Math.pow(.02, dt); if (Math.abs(e.dashVx) < 30) e.dashVx = 0; }


    // ⑤ 三段：血越少，抄得越快
    const r = e.hp / e.maxhp;
    if (r <= .66 && EK.phase === 1) { EK.phase = 2; EK.delay = .46; ekBurst(e, '它跟上了'); }
    else if (r <= .33 && EK.phase === 2) { EK.phase = 3; EK.delay = .28; ekBurst(e, '它不再落后'); }
  }

  function ekBurst(e, msg) {
    ringFx(e.x, e.y - 50, 190, '159,240,255', .5, 6);
    boltFx(e.x, e.y - 300, e.x, e.y, '159,240,255', 14, .5);
    impact(3.2); shake = Math.max(shake, 10);
    toast(msg, '#9ff0ff');
  }

  function ekPlay(a, e) {
    if (!e || e.dead) return;
    const ang = Math.atan2(player.y - 52 - (e.y - 52), player.x - e.x);
    if (a.kind === 'slash') {
      EK.swing = .26;
      arcFx(e.x, e.y - 52, ang, 126, 1.5, { c: '130,230,255', w: 22, life: .2 });
      arcFx(e.x, e.y - 52, ang, 108, 1.4, { c: '230,252,255', w: 7, life: .14 });
      boltFx(e.x + Math.cos(ang) * 18, e.y - 52, e.x + Math.cos(ang) * 130, e.y - 52, '220,250,255', 6, .14);
      ekHit(24 + EK.phase * 3, 122);
    } else if (a.kind === 'dash') {
      e.dashVx = (player.x >= e.x ? 1 : -1) * 560;
      ringFx(e.x, e.y - 30, 60, '159,240,255', .3, 3);
      for (let i = 0; i < 5; i++) EK.trail.push({ t: T.t, x: e.x, y: e.y, face: e.face });
      ekHit(16 + EK.phase * 2, 90);
    } else if (a.kind === 'guard') {
      e.guardT = .7;
      floatText(e.x, e.y - 96, TR('偏斜', 'DEFLECT'), '#9ff0ff', 15);
    } else if (a.kind === 'cast') {
      const col = (SKILLS[a.slot] && SKILLS[a.slot].color) || '#9ff0ff';
      shoot('orb', e.x + Math.cos(ang) * 26, e.y - 52 + Math.sin(ang) * 26, ang, 320, 12 + EK.phase * 2, 0, 'e', { r: 15, life: 1.5 });
      arcFx(e.x, e.y - 52, ang, 60, 1.1, { c: '159,240,255', w: 12, life: .16 });
      floatText(e.x, e.y - 104, TR('学你', 'LEARNED'), '#cfe9ff', 14);
      // 抄过来的是它自己的颜色，但形状和你的那一招一样（弹道速度/大小按招式的 cast 颜色区分）
      void col;
    }
  }

  // 画：和你同一副甲，只是甲缝里灌的是冷光
  // 骨架照玩家那套（BW13 / 躯干 −52~−16 / 头盔 −74 起），只换材质 —— 它才像"你的残响"，不是另一个物种。
  function drawEcho(e) {
    const sx = e.x - camera.x;
    const sy = (EK.gy === undefined ? e.y + 66 : EK.gy) - camera.y;
    const f = e.face >= 0 ? 1 : -1;
    const BW = 13, SW = 21, HY = sy - 74;
    const R = (dx, dy, w, h) => { ctx.fillRect(f > 0 ? sx + dx : sx - dx - w, sy + dy, w, h); };
    const P = (dx, dy) => [f > 0 ? sx + dx : sx - dx, sy + dy];

    ctx.save();
    // 塔顶的它比玩家大一号（以脚下为锚点放大，脚不离地）
    ctx.translate(sx, sy); ctx.scale(1.14, 1.14); ctx.translate(-sx, -sy);

    // 残影：只在真的在走的时候留，站着不动不画（否则会叠成一根光柱）
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < EK.trail.length; i++) {
      const g = EK.trail[i], k = (i + 1) / EK.trail.length;
      const dx = Math.abs(g.x - e.x);
      if (dx < 3) continue;
      ctx.fillStyle = 'rgba(120,215,255,' + (.016 * k + .004).toFixed(3) + ')';
      ctx.fillRect(g.x - camera.x - 10, sy - 74, 20, 74);
    }
    ctx.globalCompositeOperation = 'source-over';

    ctx.fillStyle = 'rgba(0,0,0,.38)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1, 20, 5, 0, 0, TAU); ctx.fill();

    // 冷光重影：错开半个身位的一层虚像，让它看起来"每帧都不太一样"
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(120,215,255,.13)';
    ctx.fillRect(sx - BW - f * 5, sy - 52, BW * 2, 36);
    ctx.fillRect(sx - 12 - f * 5, sy - 74, 24, 21);
    ctx.fillStyle = 'rgba(120,215,255,.07)';
    ctx.fillRect(sx - BW - f * 9, sy - 50, BW * 2, 34);
    ctx.globalCompositeOperation = 'source-over';

    const tt = T.t, sway = Math.sin(tt * 2.2) * 2;

    // 披风：黑缎，边缘一线冷青
    ctx.fillStyle = '#0a1822';
    ctx.beginPath();
    ctx.moveTo(...P(-BW - 1, -70));
    ctx.lineTo(...P(-(SW + 5 + sway), -34));
    ctx.lineTo(...P(-(SW - 2 + sway), 0));      // 下摆尖
    ctx.lineTo(...P(-(SW - 7 + sway), -10));    // 破口
    ctx.lineTo(...P(-(SW - 9 + sway), 2));
    ctx.lineTo(...P(-(SW - 15 + sway), -18));
    ctx.lineTo(...P(-5, -16));
    ctx.lineTo(...P(BW - 1, -70));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(160,225,255,.45)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(...P(-BW - 1, -70));
    ctx.lineTo(...P(-(SW + 5 + sway), -34));
    ctx.lineTo(...P(-(SW - 2 + sway), 0));
    ctx.stroke();

    // 腿 + 靴
    ctx.fillStyle = '#0d2231';
    R(-BW, -20, 11, 16); R(BW - 11, -20, 11, 16);
    ctx.fillStyle = '#1b4055';
    R(-BW - 2, -6, 15, 6); R(BW - 13, -6, 15, 6);
    ctx.fillStyle = 'rgba(180,235,255,.65)';
    R(-BW - 2, -6, 15, 2); R(BW - 13, -6, 15, 2);

    // 肩甲：冰片压着暗钢，只留一道高光
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#0e2434';
      ctx.beginPath();
      ctx.moveTo(...P(s * (BW - 2), -55));
      ctx.lineTo(...P(s * SW, -49));
      ctx.lineTo(...P(s * (SW - 2), -38));
      ctx.lineTo(...P(s * (BW - 2), -42));
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#9fc9dd';
      ctx.beginPath();
      ctx.moveTo(...P(s * (BW - 3), -55));
      ctx.lineTo(...P(s * SW, -50));
      ctx.lineTo(...P(s * (SW - 2), -46));
      ctx.lineTo(...P(s * (BW - 3), -50));
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.5)';
      ctx.beginPath();
      ctx.moveTo(...P(s * (BW - 3), -55));
      ctx.lineTo(...P(s * SW, -50));
      ctx.lineTo(...P(s * (SW - 2), -49));
      ctx.closePath(); ctx.fill();
    }

    // 躯干：深青钢，正面一条亮边
    ctx.fillStyle = '#17384b'; R(-BW, -52, BW * 2, 36);
    ctx.fillStyle = 'rgba(255,255,255,.10)'; R(-BW + 1, -52, 9, 36);
    ctx.fillStyle = '#0a1723'; R(BW - 4, -52, 4, 36);
    ctx.fillStyle = 'rgba(190,240,255,.85)'; R(BW - 4, -52, 2, 36);   // 前缘冷光
    ctx.fillStyle = 'rgba(190,240,255,.35)'; R(-BW, -52, 2, 36);
    // 胸口裂纹
    ctx.strokeStyle = 'rgba(175,240,255,.9)'; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(...P(-6, -50)); ctx.lineTo(...P(-3, -41)); ctx.lineTo(...P(-7, -33)); ctx.lineTo(...P(-4, -24));
    ctx.moveTo(...P(5, -50)); ctx.lineTo(...P(3, -42)); ctx.lineTo(...P(7, -35));
    ctx.stroke();
    ctx.fillStyle = '#2c6a8a'; R(-BW, -21, BW * 2, 5);
    ctx.fillStyle = '#9fe4ff'; R(-3, -21, 6, 5);
    // 甲裙
    ctx.fillStyle = '#0e2434';
    ctx.beginPath();
    ctx.moveTo(...P(-BW + 4, -16)); ctx.lineTo(...P(BW - 4, -16));
    ctx.lineTo(...P(BW - 7, -1)); ctx.lineTo(...P(-BW + 7, -1));
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(150,220,255,.4)'; ctx.lineWidth = 1; ctx.stroke();

    // 头盔
    ctx.fillStyle = '#173c50'; ctx.fillRect(sx - 12, HY, 24, 21);
    ctx.fillStyle = '#255f7c'; ctx.fillRect(sx - 12, HY, 24, 4);
    ctx.fillStyle = 'rgba(210,245,255,.55)'; ctx.fillRect(sx - 12, HY + 4, 2, 15);
    ctx.fillStyle = '#050c13'; ctx.fillRect(sx - 10, HY + 8, 20, 8);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(168,244,255,.95)';
    ctx.fillRect(sx - 7, HY + 9, 5, 3); ctx.fillRect(sx + 2, HY + 9, 5, 3);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#0b1c28'; ctx.fillRect(sx - 8, HY + 18, 16, 3);
    // 霜冠：一片冰鳍 + 一根小刺，往后倒
    ctx.fillStyle = '#e6f7ff';
    ctx.beginPath();
    ctx.moveTo(...P(2, -75)); ctx.lineTo(...P(6, -75)); ctx.lineTo(...P(-4, -90)); ctx.lineTo(...P(-8, -86));
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(150,210,240,.8)';
    ctx.beginPath();
    ctx.moveTo(...P(-4, -90)); ctx.lineTo(...P(-8, -86)); ctx.lineTo(...P(-6, -76));
    ctx.closePath(); ctx.fill();

    // 手臂 + 剑（剑尖对着你）
    const ang = Math.atan2((player.y - camera.y - 50) - (sy - 52), (player.x - camera.x) - sx);
    const hx = sx + Math.cos(ang) * 20, hy = sy - 52 + Math.sin(ang) * 20;
    ctx.strokeStyle = '#0b1c28'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx + f * 11, sy - 46); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = '#1f4a60'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(sx + f * 11, sy - 48); ctx.lineTo(hx, hy - 1); ctx.stroke();
    ctx.lineCap = 'butt';

    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(ang);
    ctx.fillStyle = '#0d2233'; ctx.fillRect(-7, -3, 12, 6);
    ctx.fillStyle = '#2a5d78'; ctx.fillRect(4, -5, 3, 10);
    const sw = Math.max(0, EK.swing) / .26;
    const blade = 46 - sw * 8;
    ctx.fillStyle = 'rgba(214,246,255,.92)'; ctx.fillRect(7, -2.5, blade, 5);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillRect(7, -2.5, blade, 1.6);
    ctx.fillStyle = '#7fd6f2'; ctx.fillRect(7 + blade, -2, 4, 4);
    ctx.restore();

    if (sw > 0) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = 'rgba(159,240,255,' + (.5 * sw).toFixed(3) + ')';
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(sx, sy - 52, 56, ang - .95, ang + .5); ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    }

    // 举盾
    if (e.guardT > 0) {
      const gx = sx + f * 22, gy = sy - 46;
      ctx.fillStyle = 'rgba(10,30,44,.95)';
      ctx.beginPath(); ctx.arc(gx, gy, 17, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(159,240,255,.95)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(gx, gy, 17, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(159,240,255,.32)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(gx, gy, 11, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.arc(gx, gy, 4, 0, TAU); ctx.stroke();
    }

    ctx.restore();
  }

  // 举盾时受到的伤害大幅偏斜（不是无伤，只是"抄得像"）
  const baseDamageEnemy = damageEnemy;
  damageEnemy = function (e, dmg, kx, crit, headOk, final) {
    if (e && e.k === 'echo' && e.guardT > 0 && !final) {
      dmg = Math.max(1, Math.round(dmg * .25));
      if (Math.random() < .3) floatText(e.x + rand(-20, 20), e.y - e.h - 6, '偏斜', '#9ff0ff', 13);
    }
    return baseDamageEnemy(e, dmg, kx, crit, headOk, final);
  };

  const baseDrawEnemy = drawEnemy;
  drawEnemy = function (e) {
    if (e.k === 'echo') { drawEcho(e); return; }
    return baseDrawEnemy(e);
  };

  // 第 12 层的 Boss 血条：顶部正中，游戏自己那条 LEVEL 标题下面
  function drawEchoBar() {
    const e = EK.e;
    if (!e || e.dead) return;
    const w = 380, x = (VW - w) / 2, y = 128, k = Math.max(0, e.hp / e.maxhp);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(6,10,18,.5)'; ctx.fillRect(x - 2, y - 2, w + 4, 20);
    ctx.fillStyle = 'rgba(20,32,48,.9)'; ctx.fillRect(x, y, w, 8);
    ctx.fillStyle = '#7fe0ff'; ctx.fillRect(x, y, w * k, 8);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(x, y, w * k, 2);
    for (let i = 1; i < 3; i++) { ctx.fillStyle = 'rgba(6,10,18,.85)'; ctx.fillRect(x + w * i / 3 - 1, y, 2, 8); }
    ctx.fillStyle = '#cfe9ff'; ctx.font = '700 12px "Microsoft YaHei", system-ui';
    ctx.fillText(TR('残响骑士', 'ECHO KNIGHT') + '　·　' + TR('第' + ['', '一', '二', '三'][EK.phase] + '段', 'Phase ' + ['', 'I', 'II', 'III'][EK.phase]), VW / 2, y - 8);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // ═══════════════════ 十三、背景重画（更厚的一版天、月、城） ═══════════════════
  // 原版背景是一层柱廊 + 一个光面圆月。这一版换成：
  // 星层（三层视差、各自呼吸）→ 银河带 → 远山两层 → 断城剪影（少数窗还亮着）
  // → 城根雾 → 三层柱廊（带柱头/柱基/拱，还有断柱）→ 带环形山和被云带穿过的月亮
  // → 飘尘 → 关卡自带的熔岩/冥河/圣所。
  // 颜色全部取自关卡的 sky/haze/accent/moon，画法和原版一致，只是层次多了。
  const h1 = (i, s) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x); };

    // ── 像素工具：硬边圆盘 / 缓存的两色月亮
    function pxShade(hex, k) {
      const n = parseInt(String(hex).replace('#', '').slice(0, 6), 16);
      const r = Math.min(255, Math.round(((n >> 16) & 255) * k));
      const g2 = Math.min(255, Math.round(((n >> 8) & 255) * k));
      const b2 = Math.min(255, Math.round((n & 255) * k));
      return 'rgb(' + r + ',' + g2 + ',' + b2 + ')';
    }
    function pxDisc(cx, cy, r, color) {
      ctx.fillStyle = color;
      const P2 = 3;
      for (let y = -r; y <= r; y += P2) {
        const half = Math.sqrt(Math.max(0, r * r - y * y));
        ctx.fillRect(Math.round(cx - half), Math.round(cy + y), Math.round(half * 2), P2);
      }
    }
    const moonCache = {};
    function pxMoon(cx, cy, R, hex) {
      const key = hex + '_' + R;
      let cv = moonCache[key];
      if (!cv) {
        const S = R * 2 + 6, P2 = 3;
        cv = document.createElement('canvas'); cv.width = S; cv.height = S;
        const g = cv.getContext('2d');
        for (let y = -R; y <= R; y += P2) {
          for (let x = -R; x <= R; x += P2) {
            if (x * x + y * y > R * R) continue;
            const lit = (-x * .70 + -y * .70) / R;
            g.fillStyle = lit > .10 ? hex : pxShade(hex, .70);
            g.fillRect(Math.round(R + 3 + x), Math.round(R + 3 + y), P2, P2);
          }
        }
        const cr = [[-14, -10, 7], [-2, 11, 5], [12, 4, 6], [21, -14, 4], [-24, 7, 4], [4, -19, 5], [17, 17, 4], [-6, -2, 3]];
        for (const cr1 of cr) {
          const ox = cr1[0], oy = cr1[1], rr = cr1[2];
          g.fillStyle = pxShade(hex, .52);
          for (let y = -rr; y <= rr; y += P2) {
            for (let x = -rr; x <= rr; x += P2) {
              if (x * x + y * y > rr * rr) continue;
              g.fillRect(Math.round(R + 3 + ox + x), Math.round(R + 3 + oy + y), P2, P2);
            }
          }
          g.fillStyle = 'rgba(236,245,255,.4)';
          g.fillRect(Math.round(R + 3 + ox - rr + P2), Math.round(R + 3 + oy - rr), P2, P2);
        }
        moonCache[key] = cv;
      }
      ctx.drawImage(cv, Math.round(cx - R - 3), Math.round(cy - R - 3));
    }

  drawBg = function () {
    const lv = L(), now = performance.now(), cam = camera;
    // ① 天：按关卡配色烘成 1×VH 竖条缓存，每帧只拉伸贴一次（原来每帧都新建渐变对象）
    const skyKey = 'sky' + lv.sky.join('');
    let skyCv = moonCache[skyKey];
    if (!skyCv) {
      skyCv = document.createElement('canvas'); skyCv.width = 1; skyCv.height = VH;
      const sg = skyCv.getContext('2d');
      const gg = sg.createLinearGradient(0, 0, 0, VH);
      gg.addColorStop(0, lv.sky[0]); gg.addColorStop(.55, lv.sky[1]); gg.addColorStop(1, lv.sky[2]);
      sg.fillStyle = gg; sg.fillRect(0, 0, 1, VH);
      moonCache[skyKey] = skyCv;
    }
    ctx.drawImage(skyCv, 0, 0, 1, VH, 0, 0, VW, VH);
    // 地平线一侧的月光散射：把最暗的一带提亮，剪影才立得起来（缓存成竖条，跟着镜头上下挪）
    let hazeCv = moonCache.hazeBand;
    if (!hazeCv) {
      hazeCv = document.createElement('canvas'); hazeCv.width = 1; hazeCv.height = 220;
      const hg = hazeCv.getContext('2d');
      const hgg = hg.createLinearGradient(0, 0, 0, 220);
      hgg.addColorStop(0, 'rgba(70,110,180,0)');
      hgg.addColorStop(.62, 'rgba(84,126,196,.11)');
      hgg.addColorStop(1, 'rgba(130,160,210,.02)');
      hg.fillStyle = hgg; hg.fillRect(0, 0, 1, 220);
      moonCache.hazeBand = hazeCv;
    }
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(hazeCv, 0, 0, 1, 220, 0, 250 - cam.y * .02, VW, 220);
    ctx.globalCompositeOperation = 'source-over';

    // ② 星
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 130; i++) {
      const dep = .1 + h1(i, 7) * .55, span = VW + 260;
      const x = (((h1(i, 1) * span - cam.x * dep * .16) % span) + span) % span - 130;
      const y = 8 + h1(i, 2) * 332 - cam.y * dep * .08;
      const tw = .5 + .5 * Math.sin(now * .0015 + i * 1.9);
      const a = (.09 + .34 * h1(i, 3)) * (.5 + .5 * tw);
      ctx.fillStyle = 'rgba(198,224,255,' + a.toFixed(3) + ')';
      const s = h1(i, 4) > .84 ? 1.8 : 1.2;
      ctx.fillRect(x, y, s, s);
    }
    // 银河带
    ctx.save();
    ctx.translate(VW * .44 - cam.x * .02, 92 - cam.y * .05);
    ctx.rotate(-.32);
    const mg = ctx.createLinearGradient(0, -76, 0, 76);
    mg.addColorStop(0, 'rgba(120,160,235,0)');
    mg.addColorStop(.5, 'rgba(128,168,240,.055)');
    mg.addColorStop(1, 'rgba(120,160,235,0)');
    ctx.fillStyle = mg; ctx.fillRect(-700, -76, 1400, 152);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';

    // ③ 远山两层
    for (let la = 0; la < 2; la++) {
      const p = [.06, .11][la], base = [428, 452][la] - cam.y * p;
      ctx.fillStyle = la ? 'rgba(15,23,40,.9)' : 'rgba(30,45,72,.72)';
      ctx.beginPath(); ctx.moveTo(-80, VH);
      for (let x = -80; x <= VW + 80; x += 20) {
        const t = (x + cam.x * p) * .0062 + la * 3.1;
        const y = base - (Math.sin(t) * 24 + Math.sin(t * 2.7 + 1.3) * 12 + Math.sin(t * .68 + 2.2) * 30);
        ctx.lineTo(x, y);
      }
      ctx.lineTo(VW + 80, VH); ctx.closePath(); ctx.fill();
    }

    // ④ 断城剪影：一排不齐的塔，少数窗里还亮着灯
    const rp = .12, rbb = 436 - cam.y * rp, rb = -cam.x * rp;
    const towers = [[0, 176, 44], [66, 118, 38], [126, 208, 50], [204, 96, 34], [252, 152, 42],
      [320, 236, 54], [400, 128, 40], [478, 196, 46], [556, 104, 32], [622, 172, 44],
      [702, 140, 38], [778, 214, 50], [860, 122, 36], [928, 186, 44]];
    for (let rep = -1; rep < 2; rep++) {
      for (let k = 0; k < towers.length; k++) {
        const tx = towers[k][0], th = towers[k][1], tw = towers[k][2];
        const x = rep * 966 + tx + rb;
        if (x > VW + 70 || x + tw < -70) continue;
        ctx.fillStyle = 'rgba(12,18,30,.92)';
        ctx.fillRect(x, rbb - th, tw, th);
        for (let c2 = 0; c2 < Math.floor(tw / 14); c2++) ctx.fillRect(x + 3 + c2 * 14, rbb - th - 7, 8, 7);
        ctx.fillStyle = 'rgba(4,7,13,.92)';
        ctx.fillRect(x + tw * .38, rbb - th - 3, tw * .26, 9);       // 塔顶的破口
        const win = h1(k, 9);
        if (win > .42) {
          const warm = win > .78;
          ctx.fillStyle = warm ? 'rgba(255,196,120,' + (.10 + win * .16).toFixed(2) + ')'
            : 'rgba(150,180,230,' + (.08 + win * .12).toFixed(2) + ')';
          for (let r2 = 0; r2 < 3; r2++) {
            const wy = rbb - th + 20 + r2 * 32;
            if (wy < rbb - 10) ctx.fillRect(x + tw / 2 - 3, wy, 5, 7);
          }
        }
      }
    }
    // 城根雾
    let hz0 = moonCache['haze0' + lv.haze];
    if (!hz0) {
      hz0 = document.createElement('canvas'); hz0.width = 1; hz0.height = 120;
      const h0 = hz0.getContext('2d');
      const fg0 = h0.createLinearGradient(0, 0, 0, 120);
      fg0.addColorStop(0, 'transparent');
      fg0.addColorStop(.62, lv.haze + '45');
      fg0.addColorStop(1, 'transparent');
      h0.fillStyle = fg0; h0.fillRect(0, 0, 1, 120);
      moonCache['haze0' + lv.haze] = hz0;
    }
    ctx.drawImage(hz0, 0, 0, 1, 120, 0, rbb - 96, VW, 120);

    // ⑤ 柱廊三层：柱身 / 柱基 / 柱头 / 拱 / 断柱
    for (let layer = 0; layer < 3; layer++) {
      const p = [.16, .34, .58][layer], off = cam.x * p;
      const baseY = [400, 434, 458][layer] - cam.y * p;
      const alpha = [.62, .46, .34][layer];
      const hh = [300, 250, 200][layer];
      ctx.fillStyle = `rgba(${[13, 8, 4][layer]},${[20, 13, 7][layer]},${[34, 24, 15][layer]},${alpha})`;
      for (let i = -1; i < 14; i++) {
        const x = i * 220 - (off % 220);
        const broken = layer === 2 && h1(i + layer * 31, 5) > .74;
        const ch = broken ? hh * (.42 + h1(i, 6) * .28) : hh;
        for (const bx of [x, x + 78]) {
          ctx.fillRect(bx, baseY - ch, 46, ch);
          ctx.fillRect(bx - 6, baseY - 15, 58, 15);                    // 柱基
          if (!broken || bx === x + 78) ctx.fillRect(bx - 5, baseY - ch - 12, 56, 12);  // 柱头
        }
        if (!broken) {
          // 两根柱之间的拱（实心尖拱，和原来的画法一样）
          ctx.beginPath();
          ctx.moveTo(x + 46, baseY - hh);
          ctx.quadraticCurveTo(x + 62, baseY - hh - 78, x + 78, baseY - hh);
          ctx.lineTo(x + 46, baseY - hh); ctx.fill();
        } else {
          // 断口：顶上削一截不规则的石茬
          ctx.fillRect(x + 8, baseY - ch - 6, 10, 6);
          ctx.fillRect(x + 30, baseY - ch - 11, 9, 11);
        }
      }
      let hz1 = moonCache['haze1' + lv.haze];
      if (!hz1) {
        hz1 = document.createElement('canvas'); hz1.width = 1; hz1.height = 110;
        const h1c = hz1.getContext('2d');
        const fg = h1c.createLinearGradient(0, 0, 0, 110);
        fg.addColorStop(0, 'transparent'); fg.addColorStop(.6, lv.haze + '55'); fg.addColorStop(1, 'transparent');
        h1c.fillStyle = fg; h1c.fillRect(0, 0, 1, 110);
        moonCache['haze1' + lv.haze] = hz1;
      }
      ctx.drawImage(hz1, 0, 0, 1, 110, 0, baseY - 70, VW, 110);
    }

    // ④¾ 被夺走的每一样，都在城墙上点亮一扇窗（画在近景柱廊之后，才不会被挡掉）
    if (T.on) {
      const lit = Math.min(4, T.deprive.length);
      const spots = [[132, 258], [356, 300], [596, 244], [812, 286]];
      for (let i = 0; i < lit; i++) {
        const sxw = spots[i][0] + rb * .6, syw = 436 - spots[i][1] + (cam.y * .06);
        if (sxw < 6 || sxw > VW - 6) continue;
        const pu = .74 + .26 * Math.sin(performance.now() / 820 + i * 1.7);
        ctx.globalCompositeOperation = 'lighter';
        const wg = ctx.createRadialGradient(sxw, syw, 1, sxw, syw, 34);
        wg.addColorStop(0, 'rgba(255,208,142,' + (.30 * pu).toFixed(3) + ')');
        wg.addColorStop(.45, 'rgba(255,186,116,' + (.11 * pu).toFixed(3) + ')');
        wg.addColorStop(1, 'rgba(255,170,100,0)');
        ctx.fillStyle = wg; ctx.fillRect(sxw - 34, syw - 34, 68, 68);
        ctx.fillStyle = 'rgba(255,222,168,' + (.9 * pu).toFixed(3) + ')';
        ctx.fillRect(sxw - 4, syw - 6, 8, 12);
        ctx.fillStyle = 'rgba(120,66,26,.85)';
        ctx.fillRect(sxw - 1, syw - 6, 2, 12);
        ctx.fillRect(sxw - 4, syw + 1, 8, 2);
        ctx.globalCompositeOperation = 'source-over';
      }
    }

    // ⑥ 月：像素圆盘（两色 + 环形山），光晕走阶梯环，不用径向渐变
    const mx = VW * .74 - cam.x * .04, my = 118 - cam.y * .06, R = 47;
    const haloKey = 'halo' + R;
    let halo = moonCache[haloKey];
    if (!halo) {
      const HR = R + 44, HS = HR * 2;
      halo = document.createElement('canvas'); halo.width = HS; halo.height = HS;
      const hc = halo.getContext('2d');
      for (let i = 4; i >= 1; i--) {
        const rr = R + i * 11, a = (.016 * (5 - i)).toFixed(3);
        hc.fillStyle = 'rgba(150,190,255,' + a + ')';
        for (let y = -rr; y <= rr; y += 3) {
          const half = Math.sqrt(Math.max(0, rr * rr - y * y));
          hc.fillRect(Math.round(HR - half), Math.round(HR + y), Math.round(half * 2), 3);
        }
      }
      moonCache[haloKey] = halo;
    }
    ctx.drawImage(halo, Math.round(mx - (R + 44)), Math.round(my - (R + 44)));
    pxMoon(mx, my, R, lv.moon);
    // 一片薄云斜着掠过月面：硬边的两层，不用渐变
    {
      const drift = Math.sin(now * .00006) * 14;
      ctx.save();
      ctx.beginPath(); ctx.arc(mx, my, R - .5, 0, TAU); ctx.clip();
      ctx.translate(mx, my + 6); ctx.rotate(-.09);
      ctx.fillStyle = 'rgba(9,18,33,.22)';
      ctx.fillRect(-R - 6 + drift, -6, (R + 6) * 2, 12);
      ctx.fillStyle = 'rgba(150,190,245,.07)';
      ctx.fillRect(-R - 6 + drift, 6, (R + 6) * 2, 2);
      ctx.restore();
    }

    // ⑦ 尘
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(145,190,255,.13)';
    {
      const t = now * .00006;
      for (let i = 0; i < 52; i++) {
        const x = (i * 137 + cam.x * .2 + Math.sin(t + i) * 30) % VW;
        const y = (i * 89 + Math.cos(t * 1.6 + i) * 40) % (VH - 100);
        ctx.fillRect(x - 1, y + 40 - cam.y * .2, 2, 2);
      }
    }
    ctx.globalCompositeOperation = 'source-over';

    // ⑧ 熔岩底光
    if (lv.lava) {
      const lg = ctx.createLinearGradient(0, VH - 90, 0, VH);
      lg.addColorStop(0, 'transparent'); lg.addColorStop(1, 'rgba(255,110,40,.45)');
      ctx.fillStyle = lg; ctx.fillRect(0, VH - 90, VW, 90);
    }
    // 冥河黑水：会晃的暗水 + 对岸鬼火
    if (lv.water) {
      const wy = FLOOR + 236 - cam.y;
      const wg = ctx.createLinearGradient(0, wy, 0, VH);
      wg.addColorStop(0, 'rgba(10,26,48,0)');
      wg.addColorStop(.18, 'rgba(12,34,66,.85)');
      wg.addColorStop(.7, 'rgba(6,14,30,.95)');
      wg.addColorStop(1, '#02040a');
      ctx.fillStyle = wg; ctx.fillRect(0, wy, VW, Math.max(0, VH - wy));
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 14; i++) {
        const yy = wy + 10 + i * ((VH - wy) / 14);
        const a = .05 + .05 * Math.sin(now * .0011 + i);
        ctx.strokeStyle = 'rgba(110,175,255,' + a + ')';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let x = 0; x <= VW; x += 24) {
          const y2 = yy + Math.sin((x + cam.x * .3) * .026 + i * .8 + now * .0016) * 2.6;
          x ? ctx.lineTo(x, y2) : ctx.moveTo(x, y2);
        }
        ctx.stroke();
      }
      for (let i = 0; i < 5; i++) {
        const gx = ((i * 260 + 120 - cam.x * .5) % (VW + 200)) - 100;
        const gy = wy + 18 + Math.sin(now * .0012 + i) * 7;
        let ffs = moonCache.firefly;
        if (!ffs) {
          ffs = document.createElement('canvas'); ffs.width = 52; ffs.height = 52;
          const fc = ffs.getContext('2d');
          const fg2 = fc.createRadialGradient(26, 26, 1, 26, 26, 26);
          fg2.addColorStop(0, 'rgba(150,220,255,.5)'); fg2.addColorStop(1, 'transparent');
          fc.fillStyle = fg2; fc.fillRect(0, 0, 52, 52);
          moonCache.firefly = ffs;
        }
        ctx.drawImage(ffs, Math.round(gx - 26), Math.round(gy - 26));
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    // 终末圣所：巨大圆坛光环 + 两排立柱剪影 + 地上符文环
    if (lv.sanctum) {
      const cxs = VW * .5 - cam.x * .06, cys = 330 - cam.y * .1;
      ctx.globalCompositeOperation = 'lighter';
      /* 每帧现造 840×840 / 600×600 的两个径向渐变是这里最贵的一笔；
         光晕本来就是糊的，烘成 256 的小图再拉大，肉眼看不出差别，帧时省下来 */
      if (!T._glow) T._glow = {};
      let ga = T._glow.sanc;
      if (!ga) {
        ga = document.createElement('canvas'); ga.width = ga.height = 256;
        const g2 = ga.getContext('2d');
        const rg2 = g2.createRadialGradient(128, 128, 3, 128, 128, 128);
        rg2.addColorStop(0, 'rgba(140,110,255,.16)');
        rg2.addColorStop(.5, 'rgba(120,90,240,.05)');
        rg2.addColorStop(1, 'transparent');
        g2.fillStyle = rg2; g2.fillRect(0, 0, 256, 256);
        T._glow.sanc = ga;
      }
      ctx.drawImage(ga, cxs - 420, cys - 420, 840, 840);
      ctx.globalCompositeOperation = 'source-over';
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) {
          const x = cxs + s * (150 + i * 96) - cam.x * .04;
          const h = 250 - i * 20;
          ctx.fillStyle = 'rgba(9,9,22,' + (.5 - i * .06) + ')';
          ctx.fillRect(x - 15, cys - h, 30, h + 120);
          ctx.fillStyle = 'rgba(180,160,255,' + (.12 - i * .015) + ')';
          ctx.fillRect(x - 15, cys - h, 30, 4);
        }
      }
      ctx.globalCompositeOperation = 'lighter';
      let gr = T._glow.sancRing;
      if (!gr) {
        gr = document.createElement('canvas'); gr.width = gr.height = 256;
        const g3 = gr.getContext('2d');
        const rg3 = g3.createRadialGradient(128, 128, 4, 128, 128, 128);
        rg3.addColorStop(0, 'rgba(150,120,255,.1)'); rg3.addColorStop(1, 'transparent');
        g3.fillStyle = rg3; g3.fillRect(0, 0, 256, 256);
        T._glow.sancRing = gr;
      }
      ctx.drawImage(gr, cxs - 300, cys - 150, 600, 600);
      ctx.globalCompositeOperation = 'source-over';
    }
  };

  // ═══════════════════ 十五、二期：钟 / 石阶 / 结局 / 环境音 / 关键帧 / 刻字 / 塔志 ═══════════════════

  // ── ① 听钟：每层一口钟，敲了换一波更狠的，但回一格血 ──
  function bellReset(f) {
    const lv = LEVELS[clamp(f - 1, 0, LEVELS.length - 1)];
    const p = lv.plats[0];
    T.bell = { x: Math.min(ARENA.w - 120, 720), y: p.y, rung: false, t: 0, swing: 0 };
  }
  function ringBell() {
    const b = T.bell;
    if (!b || b.rung) return;
    b.rung = true; b.swing = 1;
    bell(T.floor);
    player.hp = Math.min(player.maxhp, player.hp + 22);
    floatText(player.x, player.y - 120, TR('回了一格血', 'ONE CHUNK BACK'), '#a8e6c0', 15);
    vowAdd(6);
    // 换一波更狠的：按当前波次里已有的怪，多塞两只
    const w = L().waves[run.wave] || L().waves[0];
    if (w && (run.phase === 'wave' || run.phase === 'intro')) {
      for (let i = 0; i < 2; i++) {
        const kind = w[i % w.length].k;
        const s = spawnPoint(kind, []);
        spawnAt(kind, s.x, s.y, s.p, (typeof waveTune === 'function' ? waveTune() : 1) * 1.1);
      }
      toast(TR('钟一响，它们听见了', 'THEY HEARD IT'), '#ffd9a8');
      banner(TR('听钟', 'BELL'), TR('多来两只 · 但你回了血', 'two more came'), '#ffd9a8');
    }
    shake = Math.max(shake, 5);
  }
  function drawBell() {
    const b = T.bell;
    if (!b) return;
    const x = b.x - camera.x, y = b.y - camera.y;
    const near = Math.abs(player.x - b.x) < 76 && Math.abs(player.y - b.y) < 110;
    ctx.save();
    // 柱子
    ctx.fillStyle = '#2b2117'; ctx.fillRect(x - 26, y - 96, 7, 96);
    ctx.fillStyle = '#3a2c1e'; ctx.fillRect(x - 30, y - 100, 60, 7);
    ctx.fillStyle = 'rgba(120,96,66,.6)'; ctx.fillRect(x - 30, y - 100, 60, 2);
    // 链
    ctx.strokeStyle = '#6d6a5c'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.ellipse(x + 2, y - 84 + i * 7, 2.4, 3.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 钟身（梯形 + 下摆外翻），敲过之后带一点残余摆动
    const sw = Math.sin(performance.now() / 130) * b.swing * 5;
    ctx.save();
    ctx.translate(x + 2, y - 60);
    ctx.rotate(sw * .012);
    const warm = b.rung ? '#a8883f' : '#6b5a3a';
    ctx.fillStyle = warm;
    ctx.beginPath();
    ctx.moveTo(-9, 6); ctx.lineTo(9, 6);
    ctx.lineTo(13, 24); ctx.lineTo(-13, 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,236,190,.35)';
    ctx.fillRect(-9, 8, 3, 14);
    ctx.fillStyle = '#4a3d26';
    ctx.fillRect(-13, 24, 26, 3);
    ctx.fillStyle = '#8d7b4e';
    ctx.beginPath(); ctx.arc(0, 27, 2.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    if (b.rung) {
      ctx.globalCompositeOperation = 'lighter';
      const gg = ctx.createRadialGradient(x + 2, y - 48, 2, x + 2, y - 48, 46);
      gg.addColorStop(0, 'rgba(255,214,140,.22)');
      gg.addColorStop(1, 'rgba(255,200,120,0)');
      ctx.fillStyle = gg; ctx.fillRect(x - 46, y - 96, 92, 96);
      ctx.globalCompositeOperation = 'source-over';
    }
    if (near && !b.rung) {
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255,232,170,' + (.7 + .3 * Math.sin(performance.now() / 220)).toFixed(2) + ')';
      ctx.font = '700 11px "Microsoft YaHei", system-ui';
      ctx.fillText(TR('E · 敲钟', 'E · RING'), x, y - 108);
      ctx.textAlign = 'left';
    }
    ctx.restore();
    drawBellBtn();
  }

  /* 钟的触屏按钮：右下动作键（跳 / 冲刺）正上方单独一块，离动作键留 24px，
     手指往下摸到的是动作键、够不到这块，不容易误触。只在靠近钟、且这层还没敲过时出现。 */
  function bellBtnRect() { return { x: 646, y: 336, w: 198, h: 74 }; }
  function bellCanRing() {
    const b = T.bell;
    if (!b || b.rung) return false;
    return Math.abs(player.x - b.x) < 110 && Math.abs(player.y - b.y) < 140;
  }
  function drawBellBtn() {
    if (!bellCanRing()) return;
    if (typeof ipadMode === 'function' && !ipadMode()) return;   // 有键盘时照旧按 E
    const r = bellBtnRect();
    const pulse = .5 + .5 * Math.sin(performance.now() / 260);
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,20,.82)';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.strokeStyle = 'rgba(255,210,140,' + (.55 + pulse * .35).toFixed(2) + ')';
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,232,178,.96)';
    ctx.font = '700 24px "Microsoft YaHei", system-ui';
    ctx.fillText(TR('敲 钟', 'RING'), r.x + r.w / 2, r.y + 34);
    ctx.fillStyle = 'rgba(255,226,170,.55)';
    ctx.font = '12px "Microsoft YaHei", system-ui';
    ctx.fillText(TR('多来两只 · 回一格血', 'two more · heal'), r.x + r.w / 2, r.y + 56);
    ctx.textAlign = 'left';
    ctx.restore();
  }
  /* 给 main.js 的 pointerdown 用：命中就敲钟，并吃掉这次点按（别顺手挥刀） */
  window.XZ_BELL_AT = function (x, y) {
    if (!bellCanRing()) return false;
    if (typeof ipadMode === 'function' && !ipadMode()) return false;
    const r = bellBtnRect();
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) return false;
    ringBell();
    return true;
  };

  // ── ② 中世纪石塔：换层时那一段盘旋石阶 ──
  function drawStairIntro() {
    if (run.phase !== 'intro') return;
    const T0 = T.floorT;
    const a = clamp(Math.min(T0 / .28, (1.45 - T0) / .40), 0, 1);
    if (a <= .01) return;
    ctx.save();
    ctx.globalAlpha = a;
    // 石壁
    ctx.fillStyle = '#0a0c12'; ctx.fillRect(0, 0, VW, VH);
    for (let r = 0; r < 14; r++) {
      const yy = (r * 42 + (T0 * 26) % 42);
      ctx.fillStyle = r % 2 ? '#0e1119' : '#0b0e15';
      ctx.fillRect(0, yy, VW, 40);
      ctx.fillStyle = 'rgba(40,46,60,.5)';
      ctx.fillRect(0, yy + 40, VW, 2);
      for (let c = 0; c < 7; c++) {
        const xx = ((c * 150 + r * 47) % (VW + 150)) - 60;
        ctx.fillStyle = 'rgba(30,35,48,.65)';
        ctx.fillRect(xx, yy, 2, 40);
      }
    }
    // 一条石阶往上收，尽头是一道亮着暖光的拱门（正面全景，居中对称）
    const cxs = VW / 2;
    // 拱门：石头一圈圈垒起来的券石，门里是上一层的光
    const spY = 177, rr = 86, cyA = spY;
    const doorPath = (rad) => {
      ctx.beginPath();
      ctx.arc(cxs, cyA, rad, Math.PI, Math.PI * 2);
      ctx.lineTo(cxs + rad, spY);
      ctx.lineTo(cxs - rad, spY);
      ctx.closePath();
    };
    // 门洞里的光
    ctx.save();
    doorPath(rr);
    const og = ctx.createRadialGradient(cxs, spY - rr * .45, 6, cxs, spY - rr * .45, rr * 1.35);
    og.addColorStop(0, 'rgba(255,234,190,.95)');
    og.addColorStop(.42, 'rgba(255,198,132,.52)');
    og.addColorStop(1, 'rgba(176,116,58,.12)');
    ctx.fillStyle = og; ctx.fill();
    ctx.clip();
    ctx.fillStyle = 'rgba(96,62,30,.26)';                 // 门里往上的台阶影
    for (let k = 0; k < 5; k++) ctx.fillRect(cxs - rr, spY - 6 - k * 15, rr * 2, 6);
    ctx.restore();
    // 券石一圈
    for (let q = 0; q <= 10; q++) {
      const a0 = Math.PI + (q / 11) * Math.PI, a1 = Math.PI + ((q + 1) / 11) * Math.PI;
      ctx.beginPath();
      ctx.arc(cxs, cyA, rr + 17, a0, a1);
      ctx.arc(cxs, cyA, rr, a1, a0, true);
      ctx.closePath();
      ctx.fillStyle = q % 2 ? '#232b3b' : '#2b3446';
      ctx.fill();
      ctx.strokeStyle = 'rgba(6,9,15,.8)'; ctx.lineWidth = 1; ctx.stroke();
    }
    // 两侧门柱 + 门槛
    for (const sd of [-1, 1]) {
      const px = sd < 0 ? cxs - rr - 17 : cxs + rr;
      ctx.fillStyle = '#232b3b'; ctx.fillRect(px, cyA - 2, 17, spY - cyA + 8);
      ctx.fillStyle = 'rgba(150,168,198,.16)'; ctx.fillRect(sd < 0 ? px : px + 15, cyA - 2, 2, spY - cyA + 8);
    }
    ctx.fillStyle = '#39435a'; ctx.fillRect(cxs - rr - 19, spY, rr * 2 + 38, 5);

    // 石阶：从远（窄）到近（宽），一级一级带踏面、踢面、前缘
    for (let i = 8; i >= 0; i--) {
      const w = 668 - i * 48, y = VH - 28 - i * 41;
      const x = cxs - w / 2;
      ctx.fillStyle = i % 2 ? '#0f141f' : '#121826';        // 踢面
      ctx.fillRect(x, y, w, 42);
      ctx.fillStyle = '#1c2434';                            // 踏面
      ctx.fillRect(x, y - 7, w, 7);
      ctx.fillStyle = 'rgba(150,168,198,' + (.22 - i * .015).toFixed(2) + ')';  // 前缘
      ctx.fillRect(x, y - 7, w, 1.6);
      ctx.fillStyle = 'rgba(0,0,0,.42)';                    // 踏面与踢面的交界
      ctx.fillRect(x, y - .5, w, 1.6);
      ctx.fillStyle = 'rgba(0,0,0,.30)';                     // 两侧向内收的暗边
      ctx.fillRect(x, y, 10, 42); ctx.fillRect(x + w - 10, y, 10, 42);
      // 石头错缝
      ctx.fillStyle = 'rgba(8,11,18,.55)';
      for (let k = 1; k < 6; k++) ctx.fillRect(x + (w / 6) * k + (i % 2 ? 15 : -15), y + 2, 1.6, 38);
    }

    // 拱门的光落在台阶上
    ctx.globalCompositeOperation = 'lighter';
    let fa = T._glow && T._glow.arch;
    if (!fa) {
      if (!T._glow) T._glow = {};
      fa = document.createElement('canvas'); fa.width = fa.height = 256;
      const g4 = fa.getContext('2d');
      const rg4 = g4.createRadialGradient(128, 128, 5, 128, 128, 128);
      rg4.addColorStop(0, 'rgba(255,196,128,.20)');
      rg4.addColorStop(.55, 'rgba(255,170,100,.07)');
      rg4.addColorStop(1, 'rgba(255,160,90,0)');
      g4.fillStyle = rg4; g4.fillRect(0, 0, 256, 256);
      T._glow.arch = fa;
    }
    ctx.drawImage(fa, cxs - 210, spY - 210, 420, 420);
    ctx.globalCompositeOperation = 'source-over';

    // 两支火把 + 铁栅
    for (const tx of [VW * .18, VW * .82]) {
      ctx.fillStyle = '#3b2c1c'; ctx.fillRect(tx - 3, VH * .46, 6, 54);
      ctx.fillStyle = '#4a3a26'; ctx.fillRect(tx - 9, VH * .46 - 4, 18, 6);
      const fl = .78 + .22 * Math.sin(performance.now() / 90 + tx);
      ctx.globalCompositeOperation = 'lighter';
      const fg = ctx.createRadialGradient(tx, VH * .46 - 6, 2, tx, VH * .46 - 6, 74 * fl);
      fg.addColorStop(0, 'rgba(255,186,96,.5)');
      fg.addColorStop(.5, 'rgba(255,140,60,.16)');
      fg.addColorStop(1, 'rgba(255,120,40,0)');
      ctx.fillStyle = fg; ctx.fillRect(tx - 80, VH * .46 - 86, 160, 160);
      ctx.fillStyle = 'rgba(255,226,160,' + (.85 * fl).toFixed(2) + ')';
      ctx.beginPath();
      ctx.moveTo(tx - 4, VH * .46);
      ctx.quadraticCurveTo(tx, VH * .46 - 20 * fl - 6, tx + 4, VH * .46);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
    }

    // 铁链从顶上垂下来（升降笼的链）
    ctx.strokeStyle = 'rgba(120,118,104,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      ctx.beginPath();
      ctx.ellipse(VW * .30 + Math.sin(i * .7) * 2, 20 + i * 13 - (T0 * 40) % 13, 3.4, 5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 层数
    ctx.textAlign = 'center';
    const sg = ctx.createLinearGradient(0, VH * .46, 0, VH * .62);
    sg.addColorStop(0, 'rgba(6,8,13,0)');
    sg.addColorStop(.35, 'rgba(6,8,13,.82)');
    sg.addColorStop(.75, 'rgba(6,8,13,.82)');
    sg.addColorStop(1, 'rgba(6,8,13,0)');
    ctx.fillStyle = sg; ctx.fillRect(0, VH * .46, VW, VH * .16);
    ctx.fillStyle = 'rgba(6,8,13,.35)'; ctx.fillRect(0, VH * .50 - 34, VW, 78);
    ctx.fillStyle = '#e6dcc6'; ctx.font = '700 30px "Microsoft YaHei", system-ui';
    ctx.fillText(TR('第 ' + T.floor + ' 层', 'FLOOR ' + T.floor), VW / 2, VH * .5 + 8);
    ctx.fillStyle = 'rgba(190,178,158,.8)'; ctx.font = '12px "Microsoft YaHei", system-ui';
    ctx.fillText(TR('石阶还在往上 · 铁链一节节绷紧', 'the stair keeps going'), VW / 2, VH * .5 + 26);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  // ── ③ 环境音：风 / 铁链 / 越往上越空 ──
  function ambStart() {
    if (T.muted || T.amb) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!ac) ac = new AC();
      if (ac.state === 'suspended') ac.resume();
      const len = Math.floor(ac.sampleRate * 2);
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { last = (last + (Math.random() * 2 - 1) * .08) * .996; d[i] = last; }
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 340;
      const g = ac.createGain(); g.gain.value = 0;
      src.connect(lp); lp.connect(g); g.connect(ac.destination);
      src.start();
      g.gain.linearRampToValueAtTime(.05, ac.currentTime + 2);
      T.amb = { src, lp, g, next: 3 };
    } catch (e) { T.amb = null; }
  }
  function ambStop() {
    if (!T.amb) return;
    try { T.amb.g.gain.value = 0; T.amb.src.stop(); } catch (e) { }
    T.amb = null;
  }
  function chainClink() {
    try {
      if (!ac) return;
      const t0 = ac.currentTime;
      for (const fr of [1180, 1720, 2410]) {
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = 'triangle'; o.frequency.value = fr * (0.94 + Math.random() * .12);
        g.gain.setValueAtTime(0, t0);
        g.gain.linearRampToValueAtTime(.012, t0 + .006);
        g.gain.exponentialRampToValueAtTime(.0004, t0 + .45);
        o.connect(g); g.connect(ac.destination);
        o.start(t0); o.stop(t0 + .5);
      }
    } catch (e) { }
  }
  function ambTick(dt) {
    if (T.muted) { ambStop(); return; }
    if (!T.amb) { ambStart(); if (!T.amb) return; }
    const dep = clamp((T.floor - 1) / Math.max(1, FLOORS - 1), 0, 1);
    T.amb.g.gain.value = .040 + dep * .028;
    T.amb.lp.frequency.value = 320 + dep * 300;
    T.amb.next -= dt;
    if (T.amb.next <= 0) { chainClink(); T.amb.next = 4 + Math.random() * 7; }
  }

  // ── ④ 死亡关键帧：把死那一瞬留下来 ──
  function snapShot() {
    try {
      const c = document.createElement('canvas');
      c.width = ctx.canvas.width; c.height = ctx.canvas.height;
      c.getContext('2d').drawImage(ctx.canvas, 0, 0);
      T.snap = c;
      T.snapAt = { fx: clamp((player.x - camera.x) / VW, .06, .94), fy: clamp((player.y - camera.y - 40) / VH, .1, .9) };
    } catch (e) { T.snap = null; }
  }
  function drawSnap(x, y, w, h) {
    if (!T.snap || !T.snapAt) return;
    const c = T.snap;
    const sh = c.height * .34, sw = sh * (w / h);
    let sx = c.width * T.snapAt.fx - sw / 2, sy = c.height * T.snapAt.fy - sh / 2;
    if (sx < 0) sx = 0; if (sy < 0) sy = 0;
    if (sx + sw > c.width) sx = c.width - sw;
    if (sy + sh > c.height) sy = c.height - sh;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.drawImage(c, sx, sy, sw, sh, x, y, w, h);
    ctx.fillStyle = 'rgba(120,74,36,.20)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(244,238,222,.14)'; ctx.fillRect(x, y, w, h);
    ctx.restore();
    ctx.strokeStyle = 'rgba(43,51,64,.45)'; ctx.lineWidth = 1;
    ctx.strokeRect(x + .5, y + .5, w - 1, h - 1);
  }

  // ── ⑤ 门上的刻字：最深第几层、誓约几级 ──
  function drawDoorMark() {
    const b = loadBest();
    if (!(b.floor > 0)) return;
    const cx = DOOR.x + DOOR.w / 2;
    const y = DOOR.y + DOOR.h + 12;
    const txt = TR('最深 ' + b.floor + ' 层 · 誓约 ' + ['—', 'I', 'II', 'III'][b.vow || 0],
      'BEST ' + b.floor + ' · VOW ' + ['—', 'I', 'II', 'III'][b.vow || 0]);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '700 9px "Microsoft YaHei", system-ui';
    ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.fillText(txt, cx, y + 1);
    ctx.fillStyle = 'rgba(214,198,164,.72)'; ctx.fillText(txt, cx, y);
    ctx.restore();
  }

  // ── ⑥ 塔志：让玩家写自己的名字 ──
  function shareCard() {
    const s = stats();
    let name = '';
    try { name = (window.prompt(TR('留下你的名字，会印在塔志上（最多 12 字）', 'Your name for the record')) || '').trim().slice(0, 12); } catch (e) { name = ''; }
    if (!name) name = TR('无名', 'ANONYMOUS');
    const W = 1000, H = 1320;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#f4eede'; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,130,140,.16)'; g.lineWidth = 1;
    for (let x = 0; x < W; x += 56) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, H); g.stroke(); }
    for (let y = 0; y < H; y += 56) { g.beginPath(); g.moveTo(0, y + .5); g.lineTo(W, y + .5); g.stroke(); }
    g.strokeStyle = 'rgba(43,51,64,.35)'; g.strokeRect(34.5, 34.5, W - 69, H - 69);

    g.fillStyle = '#2b3340'; g.textAlign = 'left';
    g.font = '700 52px "Microsoft YaHei", system-ui';
    g.fillText('塔　志', 76, 138);
    g.fillStyle = '#b3372c'; g.font = '700 18px "Microsoft YaHei", system-ui';
    g.fillText('KNIGHTFALL · ECHO TOWER · RECORD', 76, 172);

    // 名字
    g.fillStyle = '#5b6472'; g.font = '18px "Microsoft YaHei", system-ui';
    g.fillText('爬塔的人', 76, 246);
    g.fillStyle = '#2b3340'; g.font = '700 46px "Microsoft YaHei", system-ui';
    g.fillText(name, 76, 300);
    g.strokeStyle = 'rgba(43,51,64,.28)';
    g.beginPath(); g.moveTo(76, 320); g.lineTo(W - 76, 320); g.stroke();

    // 数字
    g.fillStyle = '#2b3340'; g.font = '700 170px "Microsoft YaHei", system-ui';
    g.fillText(String(s.floor), 76, 500);
    g.fillStyle = '#5b6472'; g.font = '700 34px "Microsoft YaHei", system-ui';
    g.fillText('/ ' + FLOORS + ' 层', 76 + String(s.floor).length * 108, 500);

    const rows = [
      ['誓约等级', ['—', 'I', 'II', 'III'][s.vow]],
      ['完美格挡', s.perfect + ' 次'],
      ['击杀', String(s.kills)],
      ['无伤通过', s.clean + ' 层'],
      ['用时', s.time],
    ];
    g.font = '24px "Microsoft YaHei", system-ui';
    rows.forEach((r, i) => {
      const y = 590 + i * 58;
      g.fillStyle = '#8a9099'; g.fillText(r[0], 76, y);
      g.fillStyle = '#2b3340'; g.font = '700 24px "Microsoft YaHei", system-ui';
      g.fillText(r[1], 300, y);
      g.font = '24px "Microsoft YaHei", system-ui';
      g.strokeStyle = 'rgba(120,130,140,.18)';
      g.beginPath(); g.moveTo(76, y + 20); g.lineTo(W - 76, y + 20); g.stroke();
    });

    g.fillStyle = '#b3372c'; g.font = '700 20px "Microsoft YaHei", system-ui';
    g.fillText('被夺走的', 76, 930);
    g.fillStyle = '#5b6472'; g.font = '20px "Microsoft YaHei", system-ui';
    (s.depr.length ? s.depr : ['一层都没被夺走']).forEach((d, i) => g.fillText('· ' + d, 76, 966 + i * 32));

    // 红章
    g.save(); g.translate(W - 168, H - 210); g.rotate(-.12);
    g.strokeStyle = 'rgba(166,54,42,.85)'; g.lineWidth = 4; g.strokeRect(-64, -42, 128, 84);
    g.fillStyle = 'rgba(166,54,42,.9)'; g.textAlign = 'center';
    g.font = '700 34px "Microsoft YaHei", system-ui'; g.fillText('XZ', 0, 6);
    g.font = '15px "Microsoft YaHei", system-ui'; g.fillText('GAMES', 0, 30);
    g.restore();

    g.textAlign = 'right'; g.fillStyle = 'rgba(120,110,98,.85)'; g.font = '20px "Microsoft YaHei", system-ui';
    g.fillText(s.floor >= FLOORS ? '塔顶的风很静' : '塔还在那儿', W - 76, 972);
    g.font = '17px "Microsoft YaHei", system-ui';
    g.fillText(s.floor >= FLOORS ? '你把该拿的都拿回来了' : ('上面还有 ' + (FLOORS - s.floor) + ' 层'), W - 76, 1000);
    g.fillStyle = 'rgba(90,100,110,.8)'; g.font = '16px "Microsoft YaHei", system-ui'; g.textAlign = 'left';
    g.fillText('xz-games.github.io', 76, H - 70);
    g.textAlign = 'right';
    g.fillText(new Date().toLocaleDateString(), W - 76, H - 70);

    c.toBlob(blob => {
      const a2 = document.createElement('a');
      a2.href = URL.createObjectURL(blob);
      a2.download = '塔志-' + name + '.png';
      document.body.appendChild(a2); a2.click(); a2.remove();
      setTimeout(() => URL.revokeObjectURL(a2.href), 4000);
    }, 'image/png');
    toast(TR('塔志已生成', 'RECORD SAVED'), '#a8e6c0');
  }

  // 自己判边沿：主循环末尾会清 pressed，包在外面的 tick2 读不到 tapped()
  function keyEdge(code) {
    if (!T._edge) T._edge = {};
    const on = keys.has(code);
    const was = !!T._edge[code];
    T._edge[code] = on;
    return on && !was;
  }
  // ── ⑦ 每帧 ──
  function tick2(dt) {
    // 换层：重置钟，记一下最好成绩
    if (T.bellFloor !== T.floor) { T.bellFloor = T.floor; bellReset(T.floor); T.snap = null; }
    // 钟
    if (T.bell && !T.bell.rung && Math.abs(player.x - T.bell.x) < 76 && Math.abs(player.y - T.bell.y) < 110 && keyEdge('KeyE')) ringBell();
    // 环境音
    if (run.phase === 'wave' || run.phase === 'intro') ambTick(dt); else ambStop();
    // 死亡：留一张关键帧 + 记成绩
    if (run.phase === 'dead') {
      if (!T.snap) snapShot();
      if (!T._bestDead) { T._bestDead = true; noteBest2(); }
      if (keyEdge('KeyN')) shareCard();
    } else T._bestDead = false;
    if (run.phase === 'win') {
      if (!T._bestWin) { T._bestWin = true; noteBest2(); }
      if (keyEdge('KeyN')) shareCard();
    } else T._bestWin = false;
  }
  function noteBest2() {
    const b = loadBest();
    const floor = Math.max(b.floor || 0, T.floor);
    const vow = Math.max(b.vow || 0, T.vow);
    if (floor !== (b.floor || 0) || vow !== (b.vow || 0)) saveBest({ floor, vow, at: Date.now() });
  }

  // ── ⑧ 画 ──
  function drawPhaseTwo() {
    drawStairIntro();
    if (!T.inHidden && run.phase !== 'dead' && run.phase !== 'win' && !(run.phase === 'intro' && T.floorT < 1.45)) drawBell();
    if (run.phase === 'dead' && T.reportT > 1.0) drawReportExtra(false);
    if (run.phase === 'win') drawReportExtra(true);
  }
  function drawReportExtra(win) {
    const w = 560, h = 330, x = (VW - w) / 2, y = (VH - h) / 2 - 10;
    if (!win) {
      drawSnap(x + 34, y + 254, 152, 44);
      ctx.save();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#8a9099'; ctx.font = '10px "Microsoft YaHei", system-ui';
      ctx.fillText(TR('你倒下的那一瞬 · 第 ' + T.floor + ' 层', 'the moment you fell'), x + 198, y + 280);
      ctx.restore();
    } else {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = T.vow >= 3 ? '#a6362a' : '#5b6472';
      ctx.font = '700 13px "Microsoft YaHei", system-ui';
      ctx.fillText(T.vow >= 3
        ? TR('钟声长鸣 · 城墙上每一扇窗都亮了', 'THE BELLS RANG · EVERY WINDOW LIT')
        : TR('塔塌了 · 只有你一个人的脚步声', 'ONLY YOUR FOOTSTEPS'), x + w / 2, y + 262);
      ctx.restore();
    }
    // 塔志提示
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(160,150,136,.85)'; ctx.font = '11px "Microsoft YaHei", system-ui';
    ctx.fillText(TR('N · 生成塔志（写上你的名字）', 'N · RECORD CARD (write your name)'), x + w / 2, y + h + 20);
    ctx.restore();
  }

  // 挂进帧循环
  const baseUpdate2 = update;
  update = function (dt) {
    baseUpdate2(dt);
    if (T.on) tick2(dt);
  };
  const baseRender2 = render;
  render = function () {
    baseRender2();
    if (T.on) drawPhaseTwo();
    else if (selecting && false) drawDoorMark();
  };

  // ═══════════════════ 十四、调试钩子 ═══════════════════
  D.start = startTower;
  D.floor = jumpFloor;
  D.report = saveReport;
  D.knight = () => ({ name: CH().name, hp: player.hp, maxhp: player.maxhp });
  D.echo = EK;
  D.share = shareCard;
  D.toast = (s, c) => toast(s, c);
  D.banner = (a, b, c) => banner(a, b, c);
  D.vowAdd = (n) => vowAdd(n);
  D.FLOORS = FLOORS;
  D.LEVELS = LEVELS;
  window.__dlc = D;
})();
