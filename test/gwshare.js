/* gwshare.js —— 引力井「公共大厅」：玩家造好的关直接存到云端，谁打开游戏都能看到、直接点开玩。
   后端沿用站里评论那套 Google Apps Script（同一个 /exec 地址，读写都不用登录）：
     · 每关拆成若干条记录，name = `关卡id|M`（信息）或 `关卡id|序号|总段数`（正文段），game 用来区分 2D / 3D。
     · 因为后端一条只收 400 字，所以按 350 字一段切开存；读回来再拼。
   本地 localStorage 只做缓存（打开就有一份上次的名单），断网也能看到。
   用法：
     GWShare.publish(kind, {title, by}, code)   → 返回 {id, n}
     GWShare.list(kind, cb)                     → cb(err, [{id, ts, title, by, code}])
     GWShare.verify(kind, id, cb)               → cb(ok)
*/
(function (global) {
  'use strict';
  var API = 'https://script.google.com/macros/s/AKfycbzqEXX_0oX1HO9LMY_PTI1VRN-vfr87hBzG0paqotOs7DPGcAo88Flrwf7m8fX3lHOO/exec';
  var CACHE = 'gwshare.cache.v1';
  var CHUNK = 350;

  function rid() {
    return 'L' + Date.now().toString(36) + Math.floor(Math.random() * 46656).toString(36);
  }
  function post(entry) {
    try {
      fetch(API, {
        method: 'POST', mode: 'no-cors', cache: 'no-store',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(entry)
      }).catch(function () {});
    } catch (e) {}
  }
  function raw() {
    return fetch(API + '?t=' + Date.now(), { cache: 'no-store', redirect: 'follow' })
      .then(function (r) { return r.text(); })
      .then(function (t) { return JSON.parse(t); });
  }

  /* ---------- 打包成若干条记录 ---------- */
  function makeEntries(kind, meta, code) {
    var id = rid(), ts = Date.now();
    var n = Math.max(1, Math.ceil(code.length / CHUNK));
    var out = [{
      game: kind, name: id + '|M', score: 0, ts: ts,
      text: JSON.stringify({ t: String(meta.title || '').slice(0, 60), b: String(meta.by || '').slice(0, 24), n: n }).slice(0, 399)
    }];
    for (var i = 0; i < n; i++) {
      out.push({ game: kind, name: id + '|' + i + '|' + n, score: 0, ts: ts, text: code.slice(i * CHUNK, (i + 1) * CHUNK) });
    }
    return { id: id, ts: ts, n: n, entries: out };
  }

  /* ---------- 把一堆记录拼回关卡 ---------- */
  function scan(rows, kind) {
    var by = {}, out = [];
    (rows || []).forEach(function (r) {
      if (!r || r.game !== kind || typeof r.name !== 'string' || r.name.indexOf('|') < 0) return;
      var k = r.name.indexOf('|'), id = r.name.slice(0, k), tag = r.name.slice(k + 1);
      var g = by[id] || (by[id] = { id: id, ts: +r.ts || 0, meta: null, parts: {}, n: 0 });
      if (tag === 'M') {
        try { g.meta = JSON.parse(r.text || '{}'); } catch (e) { g.meta = null; }
      } else {
        var mm = tag.split('|');
        g.parts[+mm[0]] = String(r.text == null ? '' : r.text);
        g.n = +mm[1] || g.n;
      }
    });
    Object.keys(by).forEach(function (id) {
      var g = by[id];
      if (!g.meta || !g.n) return;
      var code = '';
      for (var i = 0; i < g.n; i++) { if (g.parts[i] == null) return; code += g.parts[i]; }
      out.push({ id: id, ts: g.ts, title: g.meta.t || '', by: g.meta.b || '', code: code });
    });
    out.sort(function (a, b) { return b.ts - a.ts; });
    var seen = {}, keep = [];
    out.forEach(function (x) {
      var kk = (x.by || '') + '|' + (x.title || '');
      if (seen[kk] || !x.code) return;
      seen[kk] = 1; keep.push(x);
    });
    return keep;
  }

  /* ---------- 本地缓存 ---------- */
  function readCache() {
    try { return JSON.parse(localStorage.getItem(CACHE) || '{}') || {}; } catch (e) { return {}; }
  }
  function writeCache(obj) {
    try { localStorage.setItem(CACHE, JSON.stringify(obj)); } catch (e) {}
  }
  function cached(kind) {
    var c = readCache();
    return Array.isArray(c[kind]) ? c[kind] : [];
  }
  function remember(kind, item) {
    var c = readCache();
    var list = (c[kind] || []).filter(function (x) { return x && x.title + '|' + x.by !== item.title + '|' + item.by; });
    list.unshift(item);
    c[kind] = list.slice(0, 40);
    writeCache(c);
  }
  function merge(kind, server) {
    var have = {};
    server.forEach(function (x) { have[x.title + '|' + x.by] = 1; });
    var extra = cached(kind).filter(function (x) { return x && !have[x.title + '|' + x.by]; });
    return server.concat(extra).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
  }

  /* ---------- 对外 ---------- */
  function publish(kind, meta, code) {
    var p = makeEntries(kind, meta, code);
    p.entries.forEach(post);
    remember(kind, { id: p.id, ts: p.ts, title: meta.title || '', by: meta.by || '', code: code });
    return p;
  }
  function list(kind, cb) {
    raw().then(function (rows) {
      cb(null, merge(kind, scan(rows, kind)));
    }).catch(function (e) {
      var local = cached(kind);
      cb(local.length ? null : e, local);
    });
  }
  /* 发布后确认真的到服务器了；没齐就补发缺的那几段 */
  function verify(kind, p, cb, tries) {
    tries = tries == null ? 0 : tries;
    raw().then(function (rows) {
      var got = {}, ids = {};
      (rows || []).forEach(function (r) {
        if (!r || r.game !== kind || typeof r.name !== 'string') return;
        if (r.name.indexOf(p.id + '|') === 0) got[r.name.slice(p.id.length + 1)] = String(r.text || '');
        if (r.name === p.id + '|M') ids.M = 1;
      });
      var miss = [];
      p.entries.forEach(function (e) {
        var tag = e.name.slice(p.id.length + 1);
        if (got[tag] !== e.text) miss.push(e);
      });
      if (!miss.length) return cb(true);
      if (tries >= 2) return cb(false, miss.length);
      miss.forEach(post);
      setTimeout(function () { verify(kind, p, cb, tries + 1); }, 1800);
    }).catch(function () {
      if (tries >= 2) return cb(false, -1);
      setTimeout(function () { verify(kind, p, cb, tries + 1); }, 1800);
    });
  }

  global.GWShare = {
    publish: publish, list: list, verify: verify, scan: scan,
    cached: cached, remember: remember, clearCache: function () { writeCache({}); },
    API: API
  };
})(window);
