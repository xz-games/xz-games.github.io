/* owner.js —— 设备“永久记住我” v3（同域所有页面共用一份）
   记忆分四层，任何一层还活着，其它几层下次打开会自动补齐（heal）：
     ① 网址本身：?k=口令 或 #k=口令   ← 不依赖任何浏览器存储，缓存/无痕/清数据都清不掉
     ② Cookie      xzo        有效期 10 年
     ③ localStorage xzOwnerTok (+ 旧标记 xzOwnerV1)
     ④ IndexedDB   xzowner/kv/tok    （sessionStorage 再写一份）
   所以：只要把“带 ?k= 的网址”收藏成书签/桌面快捷方式/浏览器首页，就永远不会再问口令；
   即使某天浏览器把 Cookie、缓存、站点数据全清了，从那个收藏打开也会当场把四层全部补齐。
   旧版本只写过 localStorage 的 xzOwnerV1='1'，这里仍然认它，第一次打开就升级成 token。 */
(function () {
  'use strict';
  var CODE = 'xz88kz9';                            // 口令：真的写进网址就行
  var CK = 'xzo', LSK = 'xzOwnerTok', SSK = 'xzOwnerTok', DB = 'xzowner', STORE = 'kv', DBKEY = 'tok';
  var LEGACY = 'xzOwnerV1';
  var MAXAGE = 315360000;                          // 10 年

  function cookies() {
    var out = {};
    (document.cookie || '').split(';').forEach(function (p) {
      var i = p.indexOf('=');
      if (i > 0) {
        var k = p.slice(0, i).trim(), v = p.slice(i + 1).trim();
        try { out[k] = decodeURIComponent(v); } catch (e) { out[k] = v; }
      }
    });
    return out;
  }
  function ok(v) { return (typeof v === 'string' && v.length >= 16) ? v : null; }
  function cGet() { return ok(cookies()[CK]); }
  function cSet(v) {
    try {
      document.cookie = CK + '=' + encodeURIComponent(v) + '; path=/; max-age=' + MAXAGE + '; SameSite=Lax' +
        (/^https:$/.test(location.protocol) ? '; Secure' : '');
    } catch (e) { }
  }
  function lsGet() { try { return ok(localStorage.getItem(LSK)); } catch (e) { return null; } }
  function lsSet(v) { try { localStorage.setItem(LSK, v); } catch (e) { } }
  function ssGet() { try { return ok(sessionStorage.getItem(SSK)); } catch (e) { return null; } }
  function ssSet(v) { try { sessionStorage.setItem(SSK, v); } catch (e) { } }

  var idbVal = null, idbLoaded = false, pendingTok = null;
  function idbOpen(cb) {
    try {
      var rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = function () { try { rq.result.createObjectStore(STORE); } catch (e) { } };
      rq.onsuccess = function () { cb(rq.result); };
      rq.onerror = function () { cb(null); };
    } catch (e) { cb(null); }
  }
  function idbGet(cb) {
    idbOpen(function (db) {
      if (!db) return cb(null);
      try {
        var g = db.transaction(STORE, 'readonly').objectStore(STORE).get(DBKEY);
        g.onsuccess = function () { cb(ok(g.result)); };
        g.onerror = function () { cb(null); };
      } catch (e) { cb(null); }
    });
  }
  function idbSet(v) {
    idbOpen(function (db) {
      if (!db) return;
      try { db.transaction(STORE, 'readwrite').objectStore(STORE).put(v, DBKEY); } catch (e) { }
    });
  }
  function gen() {
    var a = new Uint8Array(24), i, s = '';
    try { crypto.getRandomValues(a); } catch (e) { for (i = 0; i < 24; i++) a[i] = Math.floor(Math.random() * 256); }
    for (i = 0; i < 24; i++) s += (a[i] % 16).toString(16);
    return s;
  }
  function legacy() { try { return localStorage.getItem(LEGACY) === '1'; } catch (e) { return false; } }
  function anyToken() { return cGet() || lsGet() || ssGet() || idbVal; }
  function heal(v) {
    if (!v) return;
    if (cGet() !== v) cSet(v);
    if (lsGet() !== v) lsSet(v);
    ssSet(v);
    idbSet(v);
    try { localStorage.setItem(LEGACY, '1'); } catch (e) { }   // 兼容旧页面
  }

  /* 网址里的口令：?k=xxx 或 #k=xxx（?k 优先）。这是“被清掉也不怕”的那一层。 */
  function urlCode() {
    var raw = '', hash = '';
    try { raw = (location.search || ''); hash = (location.hash || '').replace(/^#/, ''); } catch (e) { return ''; }
    var m = /[?&]k=([^&]*)/.exec(raw + '&' + hash);
    if (!m) return '';
    var v = m[1] || '';
    try { v = decodeURIComponent(v); } catch (e) { }
    return v.trim().toLowerCase();
  }
  function origin() {
    var o = '';
    try { o = location.origin || ''; } catch (e) { }
    return (o && o !== 'null') ? o : 'https://xz-games.github.io';
  }

  var viaUrl = false;
  try {
    if (urlCode() === CODE) { viaUrl = true; heal(anyToken() || gen()); }
  } catch (e) { }

  var API = {
    CODE: CODE,
    token: function () {
      var v = anyToken();
      if (!v && legacy()) v = gen();
      if (v) heal(v);
      return v;
    },
    has: function () { return viaUrl || !!(anyToken() || legacy()); },
    /** 刚才是靠网址里的口令进来的（不依赖本地存储） */
    fromUrl: function () { return viaUrl; },
    set: function () {
      var v = anyToken();
      if (!v) { v = gen(); if (!idbLoaded) pendingTok = v; }   // IndexedDB 还没读完，先记住这个临时身份
      heal(v);
      return v;
    },
    /** 四层现在还活着几层，给“自检”用 */
    layers: function () {
      return { url: viaUrl, cookie: !!cGet(), local: !!lsGet(), session: !!ssGet(), indexdb: !!idbVal };
    },
    /** 生成一条“永久网址”：口令在网址里，收藏它就永远不会再问码 */
    link: function (p) {
      var path = p || '/o-x7q39/index.html';
      return origin() + path + (path.indexOf('?') >= 0 ? '&' : '?') + 'k=' + CODE;
    },
    /** 把当前地址栏改成带口令的永久网址（收藏/恢复会话都能带上） */
    sticky: function () {
      try {
        var u = new URL(location.href);
        if (u.searchParams.get('k') === CODE) return;
        u.searchParams.set('k', CODE);
        history.replaceState(null, '', u.toString());
      } catch (e) { }
    },
    clear: function () {
      try { document.cookie = CK + '=; path=/; max-age=0'; } catch (e) { }
      try { localStorage.removeItem(LSK); localStorage.removeItem(LEGACY); } catch (e) { }
      try { sessionStorage.removeItem(SSK); } catch (e) { }
      idbSet('');
      viaUrl = false;
    }
  };
  window.XZOwner = API;

  // 开机自愈：IndexedDB 是异步的，读完再补一次，确保四层都有值
  idbGet(function (v) {
    idbLoaded = true;
    idbVal = v || null;
    // 页面刚启动时用过 set()、临时令牌和仓库里存的老令牌不一样：认老的，保持“这台设备”身份不变
    if (pendingTok && idbVal && idbVal !== pendingTok) { heal(idbVal); return; }
    var tok = anyToken();
    if (!tok && (legacy() || viaUrl)) tok = gen();
    if (tok) heal(tok);
  });
})();
