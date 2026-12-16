/* reviews.js —— 评分 + 评论（全网共享：数据存在 Google Apps Script 后端）
   读：JSONP（GET ?callback=xxx）；写：POST text/plain（no-cors）。
   本地 localStorage 只做缓存/离线兜底。 */
(function () {
  'use strict';
  var MAX = 5, STEP = 0.5;
  var GAME = window.GAME_ID || 'game';
  var KEY = 'xsz.reviews.' + GAME;
  var API = 'https://script.google.com/macros/s/AKfycbzqEXX_0oX1HO9LMY_PTI1VRN-vfr87hBzG0paqotOs7DPGcAo88Flrwf7m8fX3lHOO/exec';

  var cache = [];
  try { cache = JSON.parse(localStorage.getItem(KEY) || 'null') || []; } catch (e) { cache = []; }

  var Store = {
    seq: 0,
    all: function () {
      return cache.filter(function (r) { return !r.game || r.game === GAME; });
    },
    load: function (cb) {
      var done = false;
      function finish() { if (done) return; done = true; if (cb) cb(); }
      var name = 'xszcb' + (++Store.seq);
      window[name] = function (data) {
        if (Array.isArray(data)) {
          cache = data;
          try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { }
        }
        try { delete window[name]; } catch (e) { window[name] = undefined; }
        finish();
      };
      var sc = document.createElement('script');
      sc.src = API + '?callback=' + name + '&t=' + Date.now();
      sc.onerror = function () { finish(); };
      document.head.appendChild(sc);
      setTimeout(finish, 9000);
    },
    push: function (entry) {
      cache.push(entry);
      try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { }
      try {
        fetch(API, {
          method: 'POST', mode: 'no-cors', cache: 'no-store',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(entry)
        }).catch(function () { });
      } catch (e) { }
      setTimeout(function () { Store.load(render); }, 1800);
      setTimeout(function () { Store.load(render); }, 5000);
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
    if (diff < 60) return 'just now';
    if (diff < 3600) return Math.floor(diff / 60) + ' min ago';
    if (diff < 86400) return Math.floor(diff / 3600) + ' h ago';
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
      if (picked < 0) pickEl.innerHTML = 'Tap a star — left half = .5, right half = whole. Or press <b>0 / 5</b> to give zero.';
      else pickEl.innerHTML = 'Your rating: <b>' + fmtScore(picked) + '</b> / 5';
    }
  }

  function render() {
    var list = Store.all();
    var total = list.length;
    var sum = list.reduce(function (a, r) { return a + (r.score || 0); }, 0);
    var avg = total ? sum / total : 0;
    avgEl.textContent = total ? (Math.round(avg * 10) / 10).toFixed(1) : '—';
    avgStarsEl.textContent = total ? starStr(Math.round(avg * 2) / 2) : '☆☆☆☆☆';
    avgMetaEl.textContent = total ? total + (total > 1 ? ' ratings' : ' rating') : 'no ratings yet';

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
      return '<div class="barrow"><span>' + fmtScore(b.s) + ' ★</span><span class="bar"><i style="width:' + w + '%"></i></span><span>' + b.n + ' p</span></div>';
    }).join('');

    if (!list.length) {
      listEl.innerHTML = '<p class="empty">No comments yet — write the first one below.</p>';
      return;
    }
    listEl.innerHTML = list.slice().sort(function (a, b) { return b.ts - a.ts; }).map(function (r) {
      return '<div class="item"><div class="head"><div><span class="name">' + esc(r.name) + '</span>' +
        '<span class="rate">' + starStr(r.score) + '</span><span class="score">' + fmtScore(r.score) + ' / 5</span></div>' +
        '<span class="when">' + when(r.ts) + '</span></div>' +
        '<p>' + esc(r.text || '') + '</p></div>';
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
    if (!name) { alert('Please write your name first.'); nameEl.focus(); return; }
    if (picked < 0) { alert('Please pick a score (0 – 5).'); return; }
    if (!text) { alert('Please write a short comment.'); textEl.focus(); return; }
    var entry = { name: name.slice(0, 24), score: picked, text: text.slice(0, 400), ts: Date.now(), game: GAME };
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
    if (form) form.addEventListener('submit', submit);
    render();
    Store.load(render);
  });
})();
