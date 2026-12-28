/* home-comments.js —— 首页留言板：只收意见，不打分
   数据跟游戏评分存在同一个后端（Google Apps Script），用 game:'home' 区分；
   读：fetch（CORS）拿 JSON，失败退回 JSONP；写：POST text/plain（no-cors）。
   本机缓存只放「刚发出去、服务器还没确认」的那几条：下次打开这一页会自动补发。 */
(function () {
  'use strict';
  var API = 'https://script.google.com/macros/s/AKfycbzqEXX_0oX1HO9LMY_PTI1VRN-vfr87hBzG0paqotOs7DPGcAo88Flrwf7m8fX3lHOO/exec';
  var GAME = 'home';
  var KEY = 'xz.home.cm', LAST = 'xz.home.cmLast', NAME = 'xz.home.cmName';
  var SHOW = 40, GAP = 12000;   /* 同一台设备 12 秒内只能发一条 */

  var TXT = {
    en: {
      name: 'Your name (optional)', text: 'Anything: a bug, an idea, a level that is too hard…',
      send: 'SEND', sending: 'Sending…', ok: 'Posted — thanks!',
      empty: 'Write something first.', slow: 'Give it a few seconds before the next one.',
      bad: 'Server did not answer — it is saved here and will resend next time you open this page.',
      none: 'No comments yet — write the first one.',
      count: '{n} comment', counts: '{n} comments', anon: 'anonymous'
    },
    zh: {
      name: '你的名字（可以不填）', text: '想说什么都行：bug、想法、哪一关太难……',
      send: '发出去', sending: '发送中…', ok: '发出去了，谢谢！',
      empty: '先写点什么。', slow: '隔几秒再发。',
      bad: '服务器没回应 —— 先存在这台设备上，下次打开这一页会自动补发。',
      none: '还没有留言 — 你可以写第一条。',
      count: '{n} 条留言', counts: '{n} 条留言', anon: '匿名'
    }
  };
  function lang() { return (document.documentElement.lang || '').indexOf('zh') === 0 ? 'zh' : 'en'; }
  function t(k, v) {
    var d = TXT[lang()] || TXT.en;
    var s = d[k] != null ? d[k] : (TXT.en[k] != null ? TXT.en[k] : k);
    if (v) for (var q in v) s = s.split('{' + q + '}').join(v[q]);
    return s;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function when(ts) {
    var d = new Date(ts), diff = (Date.now() - ts) / 1000, zh = lang() === 'zh';
    if (diff < 60) return zh ? '刚刚' : 'just now';
    if (diff < 3600) return zh ? Math.floor(diff / 60) + ' 分钟前' : Math.floor(diff / 60) + ' min ago';
    if (diff < 86400) return zh ? Math.floor(diff / 3600) + ' 小时前' : Math.floor(diff / 3600) + ' h ago';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  var server = [], local = [];
  try { local = JSON.parse(localStorage.getItem(KEY) || 'null') || []; } catch (e) { local = []; }
  function saveLocal() { try { localStorage.setItem(KEY, JSON.stringify(local)); } catch (e) { } }
  function idOf(r) { return String(r && r.ts) + '|' + String((r && r.name) || ''); }
  function all() {
    var seen = {}, out = [];
    server.concat(local).forEach(function (r) {
      if (!r || r.game !== GAME || !r.text) return;
      var k = idOf(r);
      if (seen[k]) return;
      seen[k] = 1; out.push(r);
    });
    return out.sort(function (a, b) { return b.ts - a.ts; });
  }

  var listEl, formEl, nameEl, textEl, statEl, sendEl, cntEl;
  function render() {
    if (!listEl) return;
    var list = all();
    if (cntEl) cntEl.textContent = list.length ? t(list.length > 1 ? 'counts' : 'count', { n: list.length }) : '';
    if (!list.length) { listEl.innerHTML = '<p class="talk-empty">' + esc(t('none')) + '</p>'; return; }
    listEl.innerHTML = list.slice(0, SHOW).map(function (r) {
      return '<div class="cm"><div class="cm-h"><span class="cm-n">' + esc(r.name || t('anon')) +
        '</span><span class="cm-w">' + esc(when(r.ts)) + '</span></div>' +
        '<p class="cm-t">' + esc(r.text) + '</p></div>';
    }).join('');
  }

  function adopt(data) {
    if (Object.prototype.toString.call(data) !== '[object Array]') return;
    server = data.filter(function (r) { return r && r.game === GAME && r.text; });
    var ids = {};
    server.forEach(function (r) { ids[idOf(r)] = 1; });
    local = local.filter(function (r) { return !ids[idOf(r)]; });
    saveLocal();
  }

  function post(entry) {
    try {
      fetch(API, {
        method: 'POST', mode: 'no-cors', cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(entry)
      }).catch(function () { });
    } catch (e) { }
  }

  var seq = 0;
  function load(cb) {
    var done = false, name = 'xzcb' + (++seq);
    function fin() { if (done) return; done = true; render(); if (cb) cb(); }
    function jsonp() {
      if (done) return;
      window[name] = function (data) { adopt(data); fin(); };
      var sc = document.createElement('script');
      sc.src = API + '?callback=' + name + '&t=' + Date.now();
      sc.onerror = fin;
      document.head.appendChild(sc);
      setTimeout(fin, 12000);
    }
    try {
      var opt = { mode: 'cors', cache: 'no-store' };
      try { if (window.AbortSignal && AbortSignal.timeout) opt.signal = AbortSignal.timeout(12000); } catch (e) { }
      fetch(API + '?callback=' + name + '&t=' + Date.now(), opt)
        .then(function (res) { return res.text(); })
        .then(function (txt) {
          var a = txt.indexOf('('), b = txt.lastIndexOf(')');
          var data = null;
          try { data = JSON.parse(a >= 0 && b > a ? txt.slice(a + 1, b) : txt); } catch (e) { data = null; }
          if (Object.prototype.toString.call(data) === '[object Array]') { adopt(data); fin(); }
          else jsonp();
        })
        .catch(jsonp);
    } catch (e) { jsonp(); }
  }

  function flush() { local.forEach(post); }

  function submit(e) {
    e.preventDefault();
    var text = (textEl.value || '').trim();
    var name = (nameEl.value || '').trim();
    var shown = name || t('anon');
    if (text.length < 2) { statEl.textContent = t('empty'); textEl.focus(); return; }
    var last = 0;
    try { last = parseInt(localStorage.getItem(LAST) || '0', 10) || 0; } catch (e) { last = 0; }
    if (Date.now() - last < GAP) { statEl.textContent = t('slow'); return; }

    var entry = { name: shown.slice(0, 24), text: text.slice(0, 400), ts: Date.now(), game: GAME };
    local.push(entry); saveLocal(); render();
    post(entry);
    try {
      localStorage.setItem(LAST, String(Date.now()));
      if (name) localStorage.setItem(NAME, name);
    } catch (e) { }
    textEl.value = '';
    statEl.textContent = t('sending');
    sendEl.disabled = true;
    setTimeout(load, 1800);
    setTimeout(function () {
      load(function () {
        sendEl.disabled = false;
        var ok = server.some(function (r) { return r.ts === entry.ts; });
        statEl.textContent = ok ? t('ok') : t('bad');
      });
    }, 6000);
  }

  function apply() {
    if (!formEl) return;
    nameEl.placeholder = t('name');
    textEl.placeholder = t('text');
    sendEl.textContent = t('send');
    render();
  }

  function init() {
    listEl = document.getElementById('cList');
    formEl = document.getElementById('cForm');
    nameEl = document.getElementById('cName');
    textEl = document.getElementById('cText');
    statEl = document.getElementById('cStat');
    sendEl = document.getElementById('cSend');
    cntEl = document.getElementById('cCount');
    if (!formEl || !listEl) return;
    try { var n = localStorage.getItem(NAME); if (n && !nameEl.value) nameEl.value = n; } catch (e) { }
    formEl.addEventListener('submit', submit);
    apply();
    load(function () { flush(); setTimeout(load, 4000); });
  }

  document.addEventListener('xz:lang', apply);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
