/* reviews.js —— 评分 + 评论（全网共享：数据存在 Google Apps Script 后端）
   读：优先 fetch(CORS) 拿 JSON 文本，失败退回 JSONP；写：POST text/plain（no-cors）。
   本地 localStorage 只做缓存 + 离线队列：
   只要本机缓存里有一条后端还没有的评论，下次打开这一页会自动补发（所以 iPad 上打过、
   当时没发出去的分，等这台设备再联网打开页面就会同步到服务器，电脑上也能看到）。 */
(function () {
  'use strict';
  var MAX = 5, STEP = 0.5;
  var ONLY_RATING = '（只打分）';   // 只打分不写评论时用它当占位，保证发给后端的文字非空
  var GAME = window.GAME_ID || 'game';
  // 文案跟随 <html lang>：英文页只有英文，中文页只有中文
  function L(en, zh) { return (document.documentElement.lang || '').indexOf('zh') === 0 ? zh : en; }
  var KEY = 'xsz.reviews.' + GAME;
  var API = 'https://script.google.com/macros/s/AKfycbzqEXX_0oX1HO9LMY_PTI1VRN-vfr87hBzG0paqotOs7DPGcAo88Flrwf7m8fX3lHOO/exec';

  var cache = [];
  try { cache = JSON.parse(localStorage.getItem(KEY) || 'null') || []; } catch (e) { cache = []; }
  var serverIds = {};        // 后端已确认存在的条目（id = ts + '|' + name）
  var synced = false;

  var ATT = 'xsz.att.' + GAME;                 // 每条没确认的评论尝试了几次（避免反复重发造成重复）
  var att = {};
  try { att = JSON.parse(localStorage.getItem(ATT) || 'null') || {}; } catch (e) { att = {}; }

  function idOf(r) { return String(r && r.ts) + '|' + String((r && r.name) || ''); }
  function saveCache() { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { } }
  function sameGame(r) { return r.game ? r.game === GAME : GAME === 'knightfall'; }

  function post(entry) {
    try {
      fetch(API, {
        method: 'POST', mode: 'no-cors', cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(entry)
      }).catch(function () { });
      return true;
    } catch (e) { return false; }
  }

  var Store = {
    seq: 0,
    all: function () {
      // 后端确认过的 + 本机还没确认的，合并去重（同一条只出现一次）
      var seen = {}, out = [];
      cache.filter(sameGame).forEach(function (r) {
        var k = idOf(r);
        if (seen[k]) return;
        seen[k] = 1; out.push(r);
      });
      return out;
    },
    pending: function () {
      return Store.all().filter(function (r) { return !serverIds[idOf(r)]; });
    },
    flush: function () {
      // 离线队列：只补发后端还没有、且尝试次数 < 3 的条目
      var list = Store.pending().filter(function (r) { return (att[idOf(r)] || 0) < 3; });
      if (!list.length) return 0;
      list.forEach(function (r) { att[idOf(r)] = (att[idOf(r)] || 0) + 1; post(r); });
      try { localStorage.setItem(ATT, JSON.stringify(att)); } catch (e) { }
      return list.length;
    },
    load: function (cb) {
      var done = false;
      function finish() { if (done) return; done = true; if (cb) cb(); }
      function adopt(data) {
        if (!Array.isArray(data)) return;
        serverIds = {};
        data.forEach(function (r) {
          serverIds[idOf(r)] = 1;
          if (att[idOf(r)]) delete att[idOf(r)];
        });
        try { localStorage.setItem(ATT, JSON.stringify(att)); } catch (e) { }
        // 服务器列表为准，但保留本地还没发出去的那几条（不覆盖，避免刚打的评论当场消失）
        var local = cache.filter(sameGame);
        var keep = local.filter(function (r) { return !serverIds[idOf(r)]; });
        cache = data.concat(keep);
        saveCache();
        synced = true;
      }
      // 1) 优先用 fetch（CORS 读 JSON 文本）：脚本注入式 JSONP 在部分浏览器/网络下会被拦掉
      var name = 'xszcb' + (++Store.seq);
      var url = API + '?callback=' + name + '&t=' + Date.now();
      var usedFetch = false;
      try {
        usedFetch = true;
        var opt = { mode: 'cors', cache: 'no-store' };
        try { if (AbortSignal && AbortSignal.timeout) opt.signal = AbortSignal.timeout(12000); } catch (e2) { }
        fetch(url, opt)
          .then(function (res) { return res.text(); })
          .then(function (txt) {
            var a = txt.indexOf('('), b = txt.lastIndexOf(')');
            var json = (a >= 0 && b > a) ? txt.slice(a + 1, b) : txt;
            var data = null;
            try { data = JSON.parse(json); } catch (e) { data = null; }
            if (Array.isArray(data)) { adopt(data); finish(); }
            else jsonp();                     // 返回不是数组：退回 JSONP
          })
          .catch(function () { jsonp(); });
      } catch (e) { usedFetch = false; }
      function jsonp() {
        if (done) return;
        window[name] = function (data) {
          adopt(data);
          try { delete window[name]; } catch (e) { window[name] = undefined; }
          finish();
        };
        var sc = document.createElement('script');
        sc.src = url;
        sc.onerror = function () { finish(); };
        document.head.appendChild(sc);
      }
      if (!usedFetch) jsonp();
      setTimeout(finish, 12000);
    },
    push: function (entry) {
      if (!serverIds[idOf(entry)]) cache.push(entry);
      saveCache();
      post(entry);
      // 后端读回：成功则确认这条已在服务器上；失败则本地保留，下次打开再补发
      setTimeout(function () { Store.load(render); }, 1800);
      setTimeout(function () { Store.load(render); }, 5000);
      setTimeout(function () { Store.load(render); }, 12000);
    }
  };

  var stars = [];
  var picked = -1;          // -1 = 还没选；0 = 明确打 0 分
  var zeroEl;
  var form, nameEl, textEl, listEl, avgEl, avgStarsEl, avgMetaEl, barsEl, pickEl;

  function fmtScore(s) { return (Math.round(s * 2) / 2).toFixed(1).replace(/\.0$/, ''); }
  function starStr(s) {
    var full = Math.floor(s + 0.0001), half = (s - full) >= 0.5 ? 1 : 0, out = '★'.repeat(full);
    if (half) out += '☆';
    return out + '·'.repeat(Math.max(0, MAX - full - half));
  }
  function when(ts) {
    var d = new Date(ts), now = Date.now(), diff = (now - ts) / 1000;
    if (diff < 60) return L('just now', '刚刚');
    if (diff < 3600) return L(Math.floor(diff / 60) + ' min ago', Math.floor(diff / 60) + ' 分钟前');
    if (diff < 86400) return L(Math.floor(diff / 3600) + ' h ago', Math.floor(diff / 3600) + ' 小时前');
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function buildStars() {
    stars = [];
    var box = document.querySelector('.stars');
    if (!box) return;
    box.innerHTML = '';
    for (var i = 1; i <= MAX; i++) {
      (function (level) {
        var d = document.createElement('div');
        d.className = 'star';
        d.innerHTML = '<span data-v="' + (level - 0.5) + '"></span><span data-v="' + level + '"></span><div class="glyph">★</div>';
        box.appendChild(d);
        stars.push(d);
      })(i);
    }
    // 0 分：单独的按钮，点它就是打 0 分（不是"没选"）
    zeroEl = document.createElement('button');
    zeroEl.type = 'button';
    zeroEl.className = 'zero-pick';
    zeroEl.textContent = '0 / 5';
    zeroEl.style.cssText = 'margin-left:12px;padding:3px 12px;border:1px solid #5a6b80;background:transparent;color:#c9d6e5;border-radius:999px;font-size:12px;line-height:1.4;cursor:pointer';
    box.appendChild(zeroEl);
    zeroEl.addEventListener('click', function (e) { e.stopPropagation(); picked = 0; paint(); });

    box.addEventListener('click', function (e) {
      var t = e.target.closest('span');
      if (!t) return;
      picked = parseFloat(t.getAttribute('data-v')) || 0;
      paint();
    });
    box.addEventListener('mousemove', function (e) {
      var t = e.target.closest('span');
      if (!t) return;
      var v = parseFloat(t.getAttribute('data-v')) || 0;
      paint(v);
    });
    box.addEventListener('mouseleave', function () { paint(); });
  }

  function paint(hover) {
    var v = hover === undefined ? picked : hover;
    stars.forEach(function (el, i) {
      var level = i + 1;
      el.className = 'star';
      if (v >= level) el.classList.add('on');
      else if (v >= level - 0.5) el.classList.add('half');
      el.querySelector('.glyph').style.clipPath = '';
    });
    if (zeroEl) {
      var on = (picked === 0 && hover === undefined);
      zeroEl.style.borderColor = on ? '#5fd2c0' : '#5a6b80';
      zeroEl.style.color = on ? '#5fd2c0' : '#c9d6e5';
    }
    if (pickEl) {
      if (picked < 0) pickEl.innerHTML = L('Tap a star — left half = .5, right half = whole. Or press <b>0 / 5</b> to give zero.', '点星星：左半边算 0.5 分，右半边算整分。也可以点 <b>0 / 5</b> 给零分。');
      else pickEl.innerHTML = L('Your rating: <b>' + fmtScore(picked) + '</b> / 5', '你的评分：<b>' + fmtScore(picked) + '</b> / 5');
    }
  }

  function render() {
    var list = Store.all();
    var total = list.length;
    var sum = list.reduce(function (a, r) { return a + (r.score || 0); }, 0);
    var avg = total ? sum / total : 0;
    avgEl.textContent = total ? (Math.round(avg * 10) / 10).toFixed(1) : '—';
    avgStarsEl.textContent = total ? starStr(Math.round(avg * 2) / 2) : '☆☆☆☆☆';
    var pend = Store.pending().length;
    avgMetaEl.textContent = total
      ? L(total + (total > 1 ? ' ratings' : ' rating'), total + ' 人评分') + (!synced ? L(' · offline copy', ' · 离线副本') : (pend ? L(' · ' + pend + ' syncing', ' · ' + pend + ' 条同步中') : ''))
      : L('no ratings yet', '还没有评分');

    var buckets = [];
    for (var s = MAX; s >= 0; s -= STEP) buckets.push({ s: s, n: 0 });
    list.forEach(function (r) {
      var sc = Math.round((r.score || 0) * 2) / 2;
      var b = buckets.find(function (x) { return Math.abs(x.s - sc) < 0.01; });
      if (b) b.n++;
    });
    var maxN = buckets.reduce(function (a, b) { return Math.max(a, b.n); }, 1);
    barsEl.innerHTML = buckets.map(function (b) {
      var w = b.n ? Math.max(4, (b.n / maxN) * 100) : 0;
      return '<div class="barrow"><span>' + fmtScore(b.s) + ' ★</span><span class="bar"><i style="width:' + w + '%"></i></span><span>' + L(b.n + ' p', b.n + ' 人') + '</span></div>';
    }).join('');

    if (!list.length) {
      listEl.innerHTML = '<p class="empty">' + L('No comments yet — write the first one below.', '还没有评论 — 你可以写第一条。') + '</p>';
      return;
    }
    listEl.innerHTML = list.slice().sort(function (a, b) { return b.ts - a.ts; }).map(function (r) {
      return '<div class="item"><div class="head"><div><span class="name">' + esc(r.name) + '</span>' +
        '<span class="rate">' + starStr(r.score) + '</span><span class="score">' + fmtScore(r.score) + ' / 5</span></div>' +
        '<span class="when">' + when(r.ts) + '</span></div>' +
        (r.text && r.text !== ONLY_RATING ? '<p>' + esc(r.text) + '</p>' : '<p class="rateonly">' + L('rating only', '只打了分') + '</p>') + '</div>';
    }).join('');
  }

  function esc(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function submit(e) {
    e.preventDefault();
    var name = (nameEl.value || '').trim();
    var text = (textEl.value || '').trim();
    if (!name) { alert(L('Please write your name first.', '先写个名字。')); nameEl.focus(); return; }
    if (picked < 0) { alert(L('Please pick a score (0 – 5).', '先给个分（0 – 5）。')); return; }
    var entry = { name: name.slice(0, 24), score: picked, text: text ? text.slice(0, 400) : ONLY_RATING, ts: Date.now(), game: GAME };
    Store.push(entry);
    textEl.value = '';
    picked = -1;
    paint();
    render();
  }

  document.addEventListener('DOMContentLoaded', function () {
    form = document.querySelector('.form');
    nameEl = document.querySelector('#rname');
    textEl = document.querySelector('#rtext');
    listEl = document.querySelector('#rlist');
    avgEl = document.querySelector('#ravg');
    avgStarsEl = document.querySelector('#ravgstars');
    avgMetaEl = document.querySelector('#ravgmeta');
    barsEl = document.querySelector('#rbars');
    pickEl = document.querySelector('#rpick');
    buildStars();
    paint();
    render();
    if (form) form.addEventListener('submit', submit);
    // 先读后端 → 再补发本机还没确认的条目 → 再读一次（刚补发的就能在列表里出现）
    Store.load(function () {
      render();
      if (synced) Store.flush();
      setTimeout(function () { Store.load(render); }, 3000);
    });
  });
})();
