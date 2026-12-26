/* ==========================================================================
   引力井 · 中英文双语层（GW i18n）
   --------------------------------------------------------------------------
   做法：所有界面文字（DOM 文本 / 画布手写字）在"出口"统一过一遍 T()。
   中文原文永远留在源码里；英文只是查表替换，切回中文就还原，不改任何玩法。
   切换：右上角 / 页脚那颗 EN · 中文 小钮；也支持 ?lang=en / ?lang=zh，
   选择存在 localStorage 的 gw.lang。
   ========================================================================== */
(function () {
  'use strict';
  if (window.GW_I18N) return;

  var KEY = 'gw.lang';

  /* ---------- 语言状态 ---------- */
  function readParam() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q) { q = q.toLowerCase(); if (q === 'en' || q === 'zh') return q; }
    } catch (e) {}
    return null;
  }
  var LANG = (function () {
    var p = readParam();
    if (p) return p;
    try {
      var s = localStorage.getItem(KEY);
      if (s === 'en' || s === 'zh') return s;
    } catch (e) {}
    return 'zh';
  })();

  /* ---------- 词表：中文原文 → 英文 ---------- */
  var EN = {
    /* — 顶栏 / 面板 — */
    '核：引力': 'Core: pull',
    '核：斥力': 'Core: push',
    '发射': 'Launch',
    '四倍速': '4× speed',
    '预演': 'Preview',
    '重来': 'Reset',
    '清空': 'Clear',
    '菜单': 'Menu',
    '体积 = 引力': 'Size = pull',
    '换极性 (F)': 'Flip (F)',
    '换回引力 (F)': 'Back to pull (F)',
    '换成斥力 (F)': 'Make it push (F)',
    '删掉这颗 (X)': 'Delete (X)',

    /* — 结果页 — */
    '准': 'HIT',
    '命中': 'Hit',
    '教学 · 过关': 'Tutorial · cleared',
    '会了': 'Got it',
    '就是这么回事：核不能动，体积就是引力。接下来每一页都在这上面加花样。':
      'That is the whole trick: a core never moves on its own — its size is the pull. Every page from here adds one more twist.',
    '进第一页': 'Page one',
    '进第一页<kbd>space</kbd>': 'Page one<kbd>space</kbd>',
    '试玩 · 通过': 'Test run · passed',
    '这关通了': 'Page cleared',
    '打得中，就有资格发出去。回去按「发布」，会给你一条链接。':
      'A clean hit means it is good enough to share. Go back and press Publish — you will get a link.',
    '回造关': 'Back to build',
    '回造关<kbd>space</kbd>': 'Back to build<kbd>space</kbd>',
    '别人的关 · 结果': "Someone else's page · result",
    '打穿了': 'Solved',
    '别人做的这一页，被你解开了。': 'Someone else built this page, and you cracked it.',
    '回菜单': 'Back to menu',
    '回菜单<kbd>space</kbd>': 'Back to menu<kbd>space</kbd>',
    '本子写完了': 'The notebook is full',
    '实验记录 · 结果': 'Lab notes · result',
    '记录本用完了。想再来一轮就从第一页重新摆，或者去「造关」写自己的页。':
      'The notebook is finished. Start again from page one, or go build a page of your own.',
    '下一关': 'Next page',
    '从头再来': 'Start over',
    '再来一次': 'Again',
    '知道了': 'Got it',
    '复制': 'Copy',
    '关掉': 'Close',
    '分享': 'Share',
    '回主菜单': 'Back to menu',
    '别人做的关': "someone else's page",
    '别人的关': "someone else's page",

    /* — 主菜单 — */
    '引力井': 'Gravity Well',
    '引力井 · 实验记录': 'Gravity Well · Lab Notes',
    '一本潦草的物理实验记录本。放下<i>引力核</i>把球拽弯，让它砸在靶心上。':
      'A scribbled notebook of physics experiments. Drop a <i>gravity core</i>, bend the ball, and land it on the target.',
    '挑战': 'Challenge',
    '教学关 + 11 关实验记录': ' Tutorial + 11 lab pages',
    '造关': 'Build',
    '自己画墙、放核、定靶心，做完了发链接给人玩':
      ' Draw walls, place cores, set the target — then share a link',
    '我的关卡': 'My pages',
    '还没有存过': ' Nothing saved yet',
    '导入分享码': 'Import a code',
    '怎么玩': 'How to play',

    /* — 列表 — */
    '实验记录': 'Lab notes',
    '实验记录 00 — 11': 'Lab notes 00 — 11',
    '从教学关开始。每页都会多一个花样，打不通就照上一发的红线改。':
      'Start with the tutorial. Every page adds one twist; if a shot misses, work from the red line the last one left.',
    '第一步 · 教你放核、改体积、发射': 'Step one · place, size, launch',
    '未通关': 'Unsolved',
    '已通关': 'Cleared',
    '再玩': 'Play',
    '开始': 'Start',
    '我的': 'Mine',
    '都存在这台机器的浏览器里。点「发链接」能把它发给别人玩。':
      'They all live in this browser. Hit “Share link” to hand one to somebody else.',
    '还没有存过关卡。去「造关」画一页，试玩通过后就能存下来。':
      'Nothing saved yet. Go to Build, draw a page, clear a test run, and it is kept.',
    '没起名的一页': 'Untitled page',
    '未命名的一页': 'Untitled page',
    '匿名': 'anonymous',
    '玩': 'Play',
    '改': 'Edit',
    '发链接': 'Share link',
    '这关的链接': 'Link to this page',
    '发出去，别人点开就能玩你造的这关。':
      'Send it out — whoever opens it plays the page you built.',
    '复制链接': 'Copy link',
    '删掉了': 'Deleted',

    /* — 公共大厅 — */
    '公共大厅': 'Community',
    '别人造好的关，点开就能玩': ' Pages other people built — tap to play',
    '大厅': 'HALL',
    '这些都是别人造的关，存在网上，点开就能玩。自己造的关在「造关」里按「发布」也会出现在这儿。':
      'Pages other people built, kept online — tap to play. Publish yours in Build and it shows up here too.',
    '正在从网上取名单…': 'Fetching the list…',
    '大厅还空着。去「造关」造一关，按「发布」就能放上来。':
      'The hall is empty. Build a page and hit Publish to put it here.',
    '没连上（可能没网）。': 'No connection (maybe offline). ',
    '都存在这台机器的浏览器里。按「发布」能把它送到公共大厅，别人打开游戏就能看到。':
      'They live in this browser. Hit Publish to send one to the community hall for everyone.',
    '还没有存过关卡。去「造关」画一页，试玩通过后就能存下来。':
      'Nothing saved yet. Go to Build, draw a page, clear a test run, and it is kept.',
    '发布': 'Publish',
    '正在上传…': 'Uploading…',
    '已发到公共大厅': 'Posted to the community hall',
    '已经发到公共大厅': 'Posted to the community hall',
    '别人打开游戏，在「公共大厅」里就能看到并直接玩你这关。':
      'Anyone opening the game can see and play this page from the Community list.',
    '发布 · 公共大厅': 'Publish · Community',
    '已经存到网上。<b>别人打开游戏，「公共大厅」里就能看到、直接点开玩</b>，不用你发链接。<br>想单独发给谁，就把下面这条链接复制过去。':
      'Saved online. <b>Anyone opening the game can see and play it from the Community list</b> — no link needed.<br>To send it to one person, copy the link below.',
    '这条链接也能直接发人。<span style="color:#8f4738">刚才网有点慢，大厅可能还没收到，过会儿再按一次「发布」。</span><br>想单独发给谁，就把下面这条链接复制过去。':
      'You can still send this link directly to someone. <span style="color:#8f4738">The network was slow, so the hall may not have it yet — press Publish again in a moment.</span><br>To send it to one person, copy the link below.',
    '自己画墙、放核、定靶心，做完了发给别人玩':
      ' Draw walls, place cores, set the target — then publish it',
    '存了 3 关，能玩、能改、能发布': '3 saved — play, edit, publish',

    /* — 小窗 / 提示 — */
    '复制好了，发给谁谁能打开': 'Copied — send it to anyone.',
    '没复制成功，手动全选复制一下': 'Copy failed — select the text and copy it by hand.',
    '这串码看不懂，检查一下有没有复制全':
      'That code will not parse — check that you copied all of it.',
    '这个链接的关卡读不出来，可能没复制全':
      'This link will not load its page — it may be cut short.',
    '挑战 · 造关 · 我的关卡 —— 先挑一个':
      'Challenge · Build · My pages — pick one',
    '把别人发你的链接或那串码粘进来。': 'Paste a link, or the code someone sent you.',
    '打开这关': 'Open this page',
    '这条链接发给谁，谁点开就能玩你这关。':
      'Send this link to anyone and they can play your page.',
    '现在还没有公共大厅，链接就是“发布”。':
      'There is no public lobby yet — the link <i>is</i> the publish.',

    /* — 怎么玩 — */
    '1. 点空白处放<i>引力核</i>；体积就是引力，滚轮或底部纸条改。':
      '1. Tap empty paper to drop a <i>gravity core</i>; its size is its pull — wheel or the strip below.',
    '2. 核不能自己动，只能拖位置——球靠它拐弯。':
      '2. A core never moves itself, you can only drag it — the ball curves around it.',
    '3. 按<b>空格</b>发射，球砸到靶心就算过。':
      '3. Press <b>space</b> to launch; land the ball on the target to clear the page.',
    '4. 偏了会留下一条红线（上一发的真实弹道），照着它改。':
      '4. A miss leaves a red line — the real path of your last shot. Work from it.',
    '5. 选中核，点右下角红色 × 删掉；<b>Ctrl+Z</b> 撤销。':
      '5. Select a core and tap the red × at its lower right to delete it; <b>Ctrl+Z</b> undoes.',
    '6. 墙可以弹无数次，撞不坏；画着<b>红叉</b>的<i>死墙</i>一碰就碎，绕着走。':
      '6. Walls bounce forever and never break; a <i>kill wall</i> with a <b>red X</b> shatters on touch — go around.',
    '7. 发射筒朝向由关卡定死，玩的时候转不了，只有造关能转。':
      '7. The launcher is fixed by the level — you can only aim it while building.',
    '8. 造关里画墙、定靶心、定发射筒，试玩通过才能发布。':
      '8. In Build you draw walls, set the target and the launcher. Clear a test run before publishing.',

    /* — 造关 — */
    '墙': 'Wall',
    '死墙': 'Kill wall',
    '靶心': 'Target',
    '发射筒': 'Launcher',
    '传送门': 'Portal',
    '擦掉': 'Erase',
    '名字': 'Name',
    '去到': 'Goes to',
    '删掉这门': 'Delete portal',
    '撤销': 'Undo',
    '重做': 'Redo',
    '按住在纸上拖，画一堵墙': 'Drag on the paper to draw a wall',
    '关卡名': 'Page name',
    '比如 三重门 2': 'e.g. Triple gate 2',
    '昵称': 'Nickname',
    '不填就匿名': 'blank = anonymous',
    '提示': 'Hint',
    '选填': 'optional',
    '核数': 'Cores',
    '试玩': 'Test run',
    '存下': 'Save',
    '发布': 'Publish',
    '退出': 'Exit',
    '（不通）': '(none)',
    '拖动画墙 · 点一下挪靶心 · 按住发射筒不放可以转朝向':
      'Drag to draw · tap to move the target · hold the launcher to aim',
    '拖一面死墙 —— 球一碰到就碎，得绕着走':
      'Drag a kill wall — the ball shatters on it, so route around',
    '点一下，靶心就挪到那儿': 'Tap and the target moves there',
    '点一下挪发射筒；按住筒身不放，抓住后手指拖到哪，炮管就朝哪':
      'Tap to move the launcher; hold its body and the barrel follows your finger',
    '点空白放一道新门；点已有的门可以改名字、改它通向哪一道':
      'Tap empty paper for a new portal; tap one to rename it or change where it leads',
    '点一面墙（或一个门），把它擦掉': 'Tap a wall (or a portal) to erase it',
    '没得撤了': 'Nothing to undo',
    '没得重做了': 'Nothing to redo',
    '第一道门放好了。再点一下放第二道门':
      'First portal placed. Tap again for the second one',
    '新门放好了，上面可以改名字和它通向哪一道':
      'New portal placed — rename it or pick its exit up top',
    '那儿没东西可擦': 'Nothing there to erase',
    '墙太小了，拖长一点': 'That wall is too small — drag it longer',
    '一堵墙都没有，直接试玩？': 'No walls at all — test run anyway?',
    '试玩：砸中靶心就算过': 'Test run: hit the target to pass',
    '先按「试玩」，打中一次靶心才能发布':
      'Run a test first — one clean hit before you can publish',
    '发布 · 分享链接': 'Publish · share link',
    '存好了，在「我的关卡」里': 'Saved — it is in My pages',
    '撤回一步': 'Undid one step',
    '又回到第一页，继续。': 'Back to page one — keep going.',
    '我的关': 'My page',

    /* — 玩的时候的提示 — */
    '球被引力核吞了 —— 挪远点，或把体积调小':
      'The core swallowed the ball — move it further away or make it smaller',
    '撞上死墙了 —— 画红叉的墙一碰就碎，绕着走':
      'That was a kill wall — red-X walls shatter on touch, go around',
    '偏了。上一发的红线还留着，照着它改位置或体积':
      'Missed. The last red line is still there — move the core or change its size',
    '现在放的是排斥核：会把球往外推': 'Now placing push cores: they shove the ball outward',
    '现在放的是引力核：会把球往里拽': 'Now placing pull cores: they drag the ball inward',
    '四倍速 S：发射后不用干等': '4× speed (S) — no waiting for the shot to play out',
    '回到 1× 真实速度': 'Back to 1× real time',
    '预演 T：虚线是这一发的完整路线': 'Preview (T): the dashed line is the full flight path',
    '预演关掉了': 'Preview off',
    '炮管抓住了 —— 手指往哪拖，炮管就朝哪':
      'Barrel grabbed — it follows your finger',
    '发射筒的朝向是关卡定死的，只有造关时能转':
      'The launcher is fixed by the level — only aimable in Build',

    /* — 教学关 / 提示条 — */
    '先学怎么下手': 'First, how it works',
    '这是教学关：在纸上点一下，放一颗<i>引力核</i>。球经过它旁边就会被拽弯。':
      'This is the tutorial: tap the paper to drop a <i>gravity core</i>. The ball bends as it passes.',
    '在纸上点一下，放一颗<i>引力核</i>。球经过它旁边会被拽弯。':
      'Tap the paper to drop a <i>gravity core</i>. The ball bends as it goes past.',
    '滚轮（或底部纸条）改体积：越大拽得越狠。摆好了按<b>空格</b>发射。':
      'Wheel (or the strip below) sets the size: bigger pulls harder. Then press <b>space</b>.',
    '偏了没关系。上一发的红线就是你的手稿，照着它挪一点，或者改体积。':
      'A miss is fine. That red line is your draft — nudge the core, or change its size.',
    '先随便放一颗，看看球怎么被拽': 'drop one anywhere and watch the ball bend',

    /* — 页边批注（画布） — */
    '球会朝这边拐 ↷': 'the ball bends this way ↷',
    '往下压 ↓': 'push it down ↓',
    '从上面绕过去': 'over the top',
    '缝只有这么宽 ⇕': 'the gap is this wide ⇕',
    '别靠太近，会吸进去': 'not too close — it swallows',
    '贴地走，别撞顶': 'hug the floor, mind the ceiling',
    '等它下来再打 ↕': 'wait for it to drop ↕',
    '一路往上再往下': 'up, then back down',
    '排斥核：朝外推 ↗': 'push core: shoves outward ↗',
    'A 进 B 出，再往上抬': 'in A, out B, then lift',
    '红叉墙：碰了就死': 'red-X wall: instant death',
    '试试放这儿': 'try it here',
    '死': 'DEAD',
    '备注：': 'note: ',
    '拖我 · 滚轮改大小 · F 换极性 · 叉号删掉':
      'drag · wheel: size · F: flip · ×: delete',
    '被吞': 'swallowed',
    '撞死墙': 'kill wall',
    '出界': 'out',

    /* — 关卡标题 — */
    '先让它拐个弯': 'Bend it',
    '压到下面去': 'Down low',
    '翻过那堵墙': 'Over the wall',
    '从缝里钻': 'Through the gap',
    '两颗核': 'Two cores',
    '贴地滑行': 'Skim the floor',
    '会动的靶心': 'Moving target',
    '三重门': 'Triple gate',
    '推开它': 'Shove it',
    '钻过去': 'Tunnel through',
    '别碰红叉': 'Mind the red X',

    /* — 关卡提示 — */
    '点空白处放一个<i>引力核</i>，球经过时会被拽弯。滚轮或下面的纸条改体积。':
      'Drop a <i>gravity core</i> on empty paper and the ball bends as it passes. Wheel or the strip below changes its size.',
    '靶心在低处。把核放在球的下方，让引力把它往下拽。':
      'The target sits low. Put the core below the ball and let the pull drag it down.',
    '直着走会撞墙。把核架在墙上方，整条弹道会被抬过去。':
      'Straight on, the ball hits the wall. Hang the core above it and the whole arc lifts over.',
    '墙中间留了道缝。先让球穿过去，再在墙后放核把它拎上来。':
      'There is a gap in the middle of the wall. Get the ball through it, then use a core behind the wall to lift it.',
    '靠太近会把球吞掉。核放墙的另一侧，先压到墙下沿再托上去。':
      'Too close and the core swallows the ball. Put it on the far side of the wall: press low, then lift.',
    '出口是下面那条窄缝。先把球压到低空，出了缝再托起来。':
      'The way out is the narrow slot below. Keep the ball low, then lift it once it is through.',
    '靶心在上下浮动。路线搭好，等它飘进弹道再按发射。':
      'The target drifts up and down. Set the path up, then fire when it floats into the arc.',
    '三道墙，三个转折，三颗核。没有预览线——照上一发的红线慢慢改。':
      'Three walls, three turns, three cores. No preview line — work from the red line of your last shot.',
    '这是<i>排斥核</i>——和引力反着来，会把球往外推。放在球路下面，把球顶上去。':
      'This is a <i>push core</i> — the opposite of pull; it shoves the ball outward. Put it under the path to lift the ball.',
    '墙上没缝。<i>传送门</i>：从 A 进去，从 B 原样出来，方向不变。出来了还得抬一下。':
      'No gap in this wall. <i>Portal</i>: in at A, out at B, same direction, same speed. After that you still need a lift.',
    '画着红叉的是<i>死墙</i>——球一碰就碎，不是弹回来。这条平路正好压在它上面，把球从上面抬过去。':
      'The red X marks a <i>kill wall</i> — the ball shatters instead of bouncing. The flat route runs straight through it: lift the ball over.'
  };

  /* ---------- 会变数字的句子 ---------- */
  function pl(n, one, many) { return (String(n) === '1' || n === 1) ? one : many; }
  var EN_HELP =
    '1. Tap empty paper to drop a <i>gravity core</i>; its size is its pull — wheel or the strip below.<br>' +
    '2. A core never moves itself, you can only drag it — the ball curves around it.<br>' +
    '3. Press <b>space</b> to launch; land the ball on the target to clear the page.<br>' +
    '4. A miss leaves a red line — the real path of your last shot. Work from it.<br>' +
    '5. Select a core and tap the red × at its lower right to delete it; <b>Ctrl+Z</b> undoes.<br>' +
    '6. Walls bounce forever; a <i>kill wall</i> with a <b>red X</b> shatters on touch — go around.<br>' +
    '7. The launcher is fixed by the level — you can only aim it while building.<br>' +
    '8. In Build you draw walls, set the target and the launcher. Clear a test run before publishing.';
  var RULES = [
    [/^1\. 点空白处放/, function () { return EN_HELP; }],
    [/^存了 (\d+) 关，能玩、能改、能发布$/, function (m) {
      return m[1] + ' saved — play, edit, publish';
    }],
    [/^(\d+) 堵墙 · (\d+) 个门 · 最多 (\d+) 颗核 · (.+)$/, function (m) {
      return m[1] + ' ' + pl(m[1], 'wall', 'walls') + ' · ' + m[2] + ' ' + pl(m[2], 'door', 'doors') +
        ' · up to ' + m[3] + ' ' + pl(m[3], 'core', 'cores') + ' · ' + lookup(m[4]);
    }],
    [/^刚刚$/, function () { return 'just now'; }],
    [/^(\d+) 分钟前$/, function (m) { return m[1] + ' min ago'; }],
    [/^(\d+) 小时前$/, function (m) { return m[1] + ' h ago'; }],
    [/^(\d+) 天前$/, function (m) { return m[1] + ' d ago'; }],
    [/^发了 (\d+) 段，网有点慢，可能没传全$/, function (m) {
      return 'Sent ' + m[1] + ' parts; the network was slow, so it may be incomplete.';
    }],
    [/^删掉「(.+)」？删了找不回来$/, function (m) {
      return 'Delete “' + m[1] + '”? This cannot be undone.';
    }],
    [/^打开了：(.+)$/, function (m) { return 'Opened: ' + m[1]; }],
    [/^这是别人分享的关：(.+) 做的$/, function (m) {
      return 'A shared page, made by ' + m[1];
    }],
    [/^朝向 (-?\d+)° · 手指往哪拖，炮管就朝哪$/, function (m) {
      return 'Aim ' + m[1] + '° · the barrel follows your finger';
    }],
    [/^朝向定好了：(-?\d+)°$/, function (m) { return 'Aim set: ' + m[1] + '°'; }],
    [/^这一关最多 (\d+) 颗引力核$/, function (m) {
      return 'This page allows ' + m[1] + ' ' + pl(m[1], 'core', 'cores');
    }],
    [/^(\d+) 堵墙 · 最多 (\d+) 颗核$/, function (m) {
      return m[1] + ' ' + pl(m[1], 'wall', 'walls') + ' · up to ' + m[2] + ' ' + pl(m[2], 'core', 'cores');
    }],
    [/^(\d+) 页全打穿$/, function (m) {
      return 'All ' + m[1] + ' pages cracked';
    }],
    [/^只用了 (\d+) 颗核，跟标准答案一样省。$/, function (m) {
      return 'Only ' + m[1] + ' ' + pl(m[1], 'core', 'cores') + ' — as frugal as the answer key.';
    }],
    [/^过了。想拿满星就用 (\d+) 颗核以内再打一次。$/, function (m) {
      return 'Cleared. For three stars, do it again with ' + m[1] + ' ' + pl(m[1], 'core', 'cores') + ' or fewer.';
    }],
    [/^(引力|斥力) ([\d.]+)×$/, function (m) {
      return (m[1] === '引力' ? 'pull ' : 'push ') + m[2] + '×';
    }],
    [/^备注：(.+)$/, function (m) { return 'note: ' + lookup(m[1]); }]
  ];

  var cache = new Map();
  function miss(s) {
    if (!window.__gwMiss) window.__gwMiss = { n: 0, list: [] };
    if (window.__gwMiss.list.indexOf(s) < 0) { window.__gwMiss.list.push(s); window.__gwMiss.n++; }
  }
  function lookup(s) {
    var v = EN[s];
    if (v !== undefined) return v;
    for (var i = 0; i < RULES.length; i++) {
      var m = s.match(RULES[i][0]);
      if (m) return RULES[i][1](m);
    }
    return null;
  }
  function T(s) {
    if (LANG !== 'en' || typeof s !== 'string') return s;
    if (!s || !/[\u4e00-\u9fff]/.test(s)) return s;   // 没有汉字就不动
    var v = cache.get(s);
    if (v === undefined) {
      var r = lookup(s);
      if (r === null && /<[a-zA-Z\/!]/.test(s)) r = THTML(s, true);   // 带标签的长句：逐段翻译
      v = (r === null || r === s) ? null : r;
      cache.set(s, v);
    }
    if (v === null) { miss(s); return s; }
    return v;
  }
  /* 把一段 HTML 里的纯文本段逐段翻译（标签原样保留） */
  function THTML(html, strict) {
    if (EN[html] !== undefined) return EN[html];
    var out = '', i = 0, n = html.length;
    while (i < n) {
      var lt = html.indexOf('<', i);
      if (lt < 0) {
        var seg = html.slice(i), r2 = lookup(seg);
        if (r2 === null) { miss(seg); out += seg; } else out += r2;
        break;
      }
      if (lt > i) out += T(html.slice(i, lt));
      var gt = html.indexOf('>', lt);
      if (gt < 0) { out += html.slice(lt); break; }
      out += html.slice(lt, gt + 1);
      i = gt + 1;
    }
    return (strict && out === html) ? null : out;
  }

  /* ---------- DOM 出口改造 ---------- */
  var NTC = Object.getOwnPropertyDescriptor(Node.prototype, 'textContent');
  var EIH = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
  var guard = 0;

  Object.defineProperty(Node.prototype, 'textContent', {
    configurable: true, enumerable: NTC.enumerable, get: NTC.get,
    set: function (v) {
      if (typeof v === 'string' && LANG === 'en' && !guard) {
        this.__gwS = v;
        guard++; try { NTC.set.call(this, T(v)); } finally { guard--; }
        if (this.firstChild && this.childNodes.length === 1) {
          try { this.firstChild.__gwZ = v; } catch (e) {}
        }
        return;
      }
      this.__gwS = (typeof v === 'string') ? v : undefined;
      NTC.set.call(this, v);
    }
  });

  Object.defineProperty(Element.prototype, 'innerHTML', {
    configurable: true, enumerable: EIH.enumerable, get: EIH.get,
    set: function (v) {
      if (typeof v === 'string' && LANG === 'en' && !guard) {
        this.__gwH = v;
        guard++; try { EIH.set.call(this, T(v) || v); } finally { guard--; }
        this.__gwN = this.childNodes.length;
        return;
      }
      // 空串（清空容器）不能当成"整块 HTML 快照"，否则切语言时会把动态塞进去的子节点抹掉
      this.__gwH = (typeof v === 'string' && v.trim()) ? v : undefined;
      this.__gwN = undefined;
      EIH.set.call(this, v);
      if (this.__gwH != null) this.__gwN = this.childNodes.length;
    }
  });

  /* 画布手写字 */
  var FT = CanvasRenderingContext2D.prototype.fillText;
  var ST = CanvasRenderingContext2D.prototype.strokeText;
  CanvasRenderingContext2D.prototype.fillText = function (t, x, y, w) {
    return arguments.length > 3 ? FT.call(this, T(t), x, y, w) : FT.call(this, T(t), x, y);
  };
  CanvasRenderingContext2D.prototype.strokeText = function (t, x, y, w) {
    return arguments.length > 3 ? ST.call(this, T(t), x, y, w) : ST.call(this, T(t), x, y);
  };

  /* confirm / alert */
  try {
    var _cf = window.confirm, _al = window.alert;
    window.confirm = function (m) { return _cf.call(window, typeof m === 'string' ? T(m) : m); };
    window.alert = function (m) { return _al.call(window, typeof m === 'string' ? T(m) : m); };
  } catch (e) {}

  /* ---------- 全量刷一遍 ---------- */
  var ATTRS = ['placeholder', 'title', 'aria-label'];
  function doAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i], v = el.getAttribute && el.getAttribute(a);
      if (v == null) continue;
      el.__gwA = el.__gwA || {};
      if (el.__gwA[a] == null) el.__gwA[a] = v;
      var zh = el.__gwA[a];
      el.setAttribute(a, LANG === 'en' ? T(zh) : zh);
    }
  }
  function walk(node) {
    for (var c = node.firstChild; c; c = c.nextSibling) {
      if (c.nodeType === 3) {
        if (c.__gwZ == null) c.__gwZ = c.nodeValue;
        var zh = c.__gwZ, want = LANG === 'en' ? T(zh) : zh;
        if (c.nodeValue !== want) c.nodeValue = want;
      } else if (c.nodeType === 1) {
        if (c.__gwH != null) {
          // 整个 innerHTML 交给这里管。游戏有时写完整块 HTML 后再 appendChild（比如关卡行末尾的按钮），
          // 这些追加节点要原样留住，所以先摘出来、重设 HTML 再挂回尾巴。
          var wantH = LANG === 'en' ? (T(c.__gwH) || c.__gwH) : c.__gwH;
          var extra = (c.__gwN != null && c.childNodes.length > c.__gwN)
            ? Array.prototype.slice.call(c.childNodes, c.__gwN) : null;
          if (EIH.get.call(c) !== wantH || extra) {
            guard++; try { EIH.set.call(c, wantH); } finally { guard--; }
            if (extra) for (var k = 0; k < extra.length; k++) {
              var x = extra[k];
              c.appendChild(x);
              if (x.nodeType === 1) {
                // 追加进来的按钮（开始 / 再玩）也要跟着切语言
                if (x.__gwS != null && x.childNodes.length === 1 &&
                    x.firstChild.nodeType === 3) x.firstChild.__gwZ = x.__gwS;
                walk(x);
              }
            }
          }
          c.__gwN = c.childNodes.length - (extra ? extra.length : 0);
          doAttrs(c);
          continue;
        }
        doAttrs(c);
        walk(c);
      }
    }
  }
  function applyAll() {
    guard++;
    try { walk(document.body); } finally { guard--; }
    document.title = LANG === 'en' ? T('引力井 · 实验记录') : '引力井 · 实验记录';
  }

  /* ---------- 切换钮 ---------- */
  var btns = [];
  function label() { btns.forEach(function (b) { b.textContent = LANG === 'en' ? '中文' : 'EN'; }); }
  function setLang(l) {
    LANG = (l === 'en') ? 'en' : 'zh';
    try { localStorage.setItem(KEY, LANG); } catch (e) {}
    document.documentElement.lang = LANG === 'en' ? 'en' : 'zh-CN';
    document.body.classList.toggle('gw-en', LANG === 'en');
    applyAll();
    label();
    try { fixHud(); } catch (e) {}
    try { window.dispatchEvent(new CustomEvent('gw:lang', { detail: LANG })); } catch (e) {}
  }
  function makeBtn(tag) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'gw-lang';
    b.setAttribute('data-gw-lang', '1');
    b.textContent = LANG === 'en' ? '中文' : 'EN';
    b.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      setLang(LANG === 'en' ? 'zh' : 'en');
    });
    btns.push(b);
    return b;
  }

  /* ---------- 样式 ---------- */
  function css() {
    var s = document.createElement('style');
    s.textContent =
      '.gw-lang{font-family:ui-monospace,Consolas,monospace!important;font-size:.74em!important;' +
      'letter-spacing:.12em;padding:.34em .62em .26em!important;opacity:.78}' +
      '.gw-lang:hover{opacity:1}' +
      '.mfoot .gw-lang,#editBottom .gw-lang{margin-left:auto}' +
      'body.gw-en button{letter-spacing:.01em}' +
      'body.gw-en .seal span{font-size:.52em;letter-spacing:.01em}' +
      'body.gw-en .mbig small,body.gw-en .lrow *{letter-spacing:.01em}' +
      'body.gw-en .sub,body.gw-en .lead,body.gw-en h1,body.gw-en h2{' +
      'font-family:"Iowan Old Style",Georgia,"Times New Roman",serif}';
    document.head.appendChild(s);
  }

  /* ---------- 顶栏放不下时把标题往下让一让（英文比中文宽） ---------- */
  function fixHud() {
    var tl = document.querySelector('.tl'), tr = document.querySelector('.tr');
    if (!tl || !tr) return;
    if (document.body.dataset.screen !== 'play' || !tr.offsetWidth) {
      if (tl.style.top) tl.style.top = '';
      return;
    }
    var kids = [document.getElementById('title'), tl.querySelector('.sub')].filter(Boolean);
    var btns = tr.querySelectorAll('button');
    var hit = false;
    for (var i = 0; i < btns.length && !hit; i++) {
      var b = btns[i].getBoundingClientRect();
      if (!b.width) continue;
      for (var j = 0; j < kids.length; j++) {
        var k = kids[j].getBoundingClientRect();
        if (b.left < k.right - 2 && b.right > k.left + 2 && b.top < k.bottom - 2 && b.bottom > k.top + 2) { hit = true; break; }
      }
    }
    var want = hit ? Math.round(tr.getBoundingClientRect().bottom + 10) + 'px' : '';
    if (tl.style.top !== want) tl.style.top = want;
  }
  window.addEventListener('resize', fixHud);
  try {
    new MutationObserver(fixHud).observe(document.body, { attributes: true, attributeFilter: ['data-screen'] });
    var tEl = document.getElementById('title');
    if (tEl) new MutationObserver(fixHud).observe(tEl, { childList: true, characterData: true, subtree: true });
  } catch (e) {}
  setInterval(fixHud, 900);

  /* ---------- 挂钮 ---------- */
  function mount() {
    css();
    /* 带 <i>/<b>/<br> 的整句（词表里有整句英文的）交给 innerHTML 那一支统一管，
       免得被拆成半句话翻译 */
    var all = document.querySelectorAll('body *');
    for (var i = 0; i < all.length; i++) {
      var e = all[i];
      if (e.__gwH != null || !e.children.length) continue;
      if (EN[e.innerHTML] !== undefined) e.__gwH = e.innerHTML;
    }
    var tr = document.querySelector('.tr');
    if (tr) tr.appendChild(makeBtn());
    var mf = document.querySelector('#menu .mfoot');
    if (mf) mf.appendChild(makeBtn());
    var lf = document.querySelector('#list .mfoot');
    if (lf) lf.appendChild(makeBtn());
    var eb = document.getElementById('editBottom');
    if (eb) eb.appendChild(makeBtn());
  }

  /* ---------- 启动 ---------- */
  window.GW_I18N = { get lang() { return LANG; }, set: setLang, T: T, apply: applyAll, dict: EN, rules: RULES };
  window.GW_T = T;
  window.GW_LANG = LANG;
  Object.defineProperty(window, 'GW_LANG', { configurable: true, get: function () { return LANG; } });

  mount();
  if (LANG === 'en') {
    document.documentElement.lang = 'en';
    document.body.classList.add('gw-en');
    applyAll();
  } else {
    document.documentElement.lang = 'zh-CN';
  }
})();
