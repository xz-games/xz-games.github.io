/* vote.js —— 三个游戏各玩够 1 分钟后，问一句"你最喜欢哪个"
   只在首页和三个详情页引入。判定、弹窗、计数都在这里，样式自带，不依赖页面 CSS。
   计数走本站原来那个免费接口（无账号、无 Cookie），投票结果在 stats.html 里看。 */
(function () {
  var NS = 'xszgames', API = 'https://abacus.jasoncameron.dev';
  var NEED = 60;                                   // 每个游戏至少 60 秒
  var GAMES = ['knightfall', 'mistbell', 'climb'];

  function rd(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function wr(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function hit(key) {
    try {
      fetch(API + '/hit/' + NS + '/' + encodeURIComponent(key), { mode: 'cors', keepalive: true })['catch'](function () { });
    } catch (e) { }
  }

  if (rd('xsz.voted') || rd('xsz.voteSkip')) return;
  for (var i = 0; i < GAMES.length; i++) {
    var t = parseFloat(rd('xsz.play.' + GAMES[i]) || '0') || 0;
    if (t < NEED) return;                          // 还有没玩够的，先不问
  }

  var zh = rd('xzLang2') === 'zh';   // 和站点一致：默认英文，点过中文才算中文
  var T = zh ? {
    k: '一句话，投个票',
    h: '三个你都试过了 —— 哪个最好玩？',
    skip: '跳过',
    note: '点一下只记一个数字：哪个游戏多了一票。不记你是谁，也不用登录。',
    tip: '选完不再打扰你。',
    names: { knightfall: 'Knightfall · 定罪之厅', mistbell: '雾钟群岛', climb: '裂隙线 · 一线天' },
    tags: { knightfall: '2D 像素骑士', mistbell: '3D 海岛', climb: '2.5D 攀岩' }
  } : {
    k: 'One question',
    h: 'You have tried all three — which one was the best?',
    skip: 'Skip',
    note: 'One tap records one number: a vote for that game. No name, no login.',
    tip: 'Asked once, then never again.',
    names: { knightfall: 'Knightfall', mistbell: 'Mistbell Archipelago', climb: 'The Sliver' },
    tags: { knightfall: '2D pixel knight', mistbell: '3D island', climb: '2.5D climbing' }
  };

  var CSS = ''
    + '#xzVote{position:fixed;inset:0;z-index:80;display:none;align-items:center;justify-content:center;padding:18px;background:rgba(30,24,16,.5)}'
    + '#xzVote.on{display:flex}'
    + '#xzVote .vw{width:min(460px,100%);background:#f7f0e0;color:#2b3340;border:1.8px solid #2b3340;border-radius:5px 11px 6px 10px;'
    + 'box-shadow:8px 10px 0 rgba(43,51,64,.22);padding:24px 22px 18px;position:relative;transform:rotate(-.4deg);'
    + 'font-family:"Songti SC","STSong","SimSun",serif}'
    + '#xzVote .vw::before{content:"";position:absolute;top:-11px;left:50%;margin-left:-40px;width:80px;height:20px;background:rgba(206,186,142,.65);border:1px solid rgba(160,140,100,.35);transform:rotate(1.6deg)}'
    + '#xzVote .vk{font-family:"Kaiti SC","KaiTi",serif;font-size:12px;letter-spacing:.16em;color:#b3372c}'
    + '#xzVote .vh{font-family:"Kaiti SC","KaiTi",serif;font-size:21px;line-height:1.4;margin:9px 0 16px}'
    + '#xzVote button{display:block;width:100%;text-align:left;margin:0 0 9px;padding:12px 14px;cursor:pointer;'
    + 'background:#fbf5e6;border:1.5px solid rgba(43,51,64,.75);border-radius:4px 9px 5px 8px;color:#2b3340;'
    + 'font-family:"Kaiti SC","KaiTi",serif;font-size:16px;box-shadow:2px 2px 0 rgba(43,51,64,.14);transition:transform .1s}'
    + '#xzVote button:hover{background:#fff9ec;transform:translateX(2px)}'
    + '#xzVote button span{display:block;font-family:"Songti SC",serif;font-size:12px;color:#7a6c58;margin-top:3px;letter-spacing:.02em}'
    + '#xzVote .vskip{width:auto;display:inline-block;margin:6px 0 0;padding:7px 14px;font-size:13px;background:transparent;border:1.4px solid rgba(43,51,64,.45);color:#6d6252}'
    + '#xzVote .vn{margin-top:14px;padding-top:10px;border-top:1px dashed rgba(90,70,45,.35);font-family:"Songti SC",serif;font-size:12.5px;line-height:1.7;color:#7a6c58}'
    + '#xzVote .vs{font-family:"Kaiti SC","KaiTi",serif;font-size:12px;color:#b3372c;margin-top:8px;min-height:16px}';

  var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);

  var box = document.createElement('div');
  box.id = 'xzVote';
  var btns = GAMES.map(function (g) {
    return '<button data-g="' + g + '">' + T.names[g] + '<span>' + T.tags[g] + '</span></button>';
  }).join('');
  box.innerHTML = '<div class="vw"><div class="vk">' + T.k + '</div><div class="vh">' + T.h + '</div>'
    + btns + '<button class="vskip" data-g="">' + T.skip + '</button>'
    + '<div class="vn">' + T.note + '</div><div class="vs"></div></div>';
  document.body.appendChild(box);

  var st2 = box.querySelector('.vs');
  box.addEventListener('click', function (e) {
    var b = e.target.closest ? e.target.closest('button') : null;
    if (!b) return;
    var g = b.getAttribute('data-g');
    if (g) {
      hit('vote-' + g);
      hit('vote-total');
      wr('xsz.voted', g);
    } else {
      wr('xsz.voteSkip', '1');
    }
    st2.textContent = g ? T.tip : '';
    setTimeout(function () { box.classList.remove('on'); }, g ? 700 : 0);
  });

  setTimeout(function () { box.classList.add('on'); }, 1600);
})();
