/* reviews.js —— 评分 + 评论（当前为本机演示版：数据存在浏览器 localStorage）
   后端接好后只需改 Store.read / Store.write 两个函数即可全网共享。 */
(function () {
  'use strict';
  var MAX = 5, STEP = 0.5;
  var KEY = 'xsz.reviews.' + (window.GAME_ID || 'game');

  var Store = {
    read: function () {
      try { return JSON.parse(localStorage.getItem(KEY) || 'null') || []; } catch (e) { return []; }
    },
    write: function (list) {
      try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (e) { }
    },
  };

  var stars = [];
  var picked = 0;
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
    if (pickEl) pickEl.innerHTML = picked ? 'Your rating: <b>' + fmtScore(picked) + '</b> / 5' : 'Tap a star — left half = .5, right half = whole';
  }

  function render() {
    var list = Store.read();
    var total = list.length;
    var sum = list.reduce(function (a, r) { return a + (r.score || 0); }, 0);
    var avg = total ? sum / total : 0;
    avgEl.textContent = total ? (Math.round(avg * 10) / 10).toFixed(1) : '—';
    avgStarsEl.textContent = total ? starStr(Math.round(avg * 2) / 2) : '☆☆☆☆☆';
    avgMetaEl.textContent = total ? total + (total > 1 ? ' ratings' : ' rating') : 'no ratings yet';

    var buckets = [];
    for (var s = MAX; s >= STEP; s -= STEP) buckets.push({ s: s, n: 0 });
    list.forEach(function (r) {
      var sc = Math.round((r.score || 0) * 2) / 2;
      if (sc <= 0) return;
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
    if (!picked) { alert('Please pick a score (0.5 – 5).'); return; }
    if (!text) { alert('Please write a short comment.'); textEl.focus(); return; }
    var list = Store.read();
    list.push({ name: name.slice(0, 24), score: picked, text: text.slice(0, 400), ts: Date.now() });
    Store.write(list);
    textEl.value = '';
    picked = 0;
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
  });
})();
