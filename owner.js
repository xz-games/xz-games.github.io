/* owner.js —— 设备“永久记住我”（同域所有页面共用一份）
   token 同时存在 4 个地方：Cookie（10 年）/ localStorage / IndexedDB / sessionStorage。
   任何一处被清掉，只要还有一处活着，下次打开页面会把其它几处自动补回来（heal）。
   旧版本只写了 localStorage 的 xzOwnerV1='1'，这里仍然认它，第一次打开就会升级成 token。 */
(function () {
  'use strict';
  var CK = 'xzo', LSK = 'xzOwnerTok', SSK = 'xzOwnerTok', DB = 'xzowner', STORE = 'kv', DBKEY = 'tok';
  var MAXAGE = 315360000;                 // 10 年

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
  function cSet(v) { try { document.cookie = CK + '=' + encodeURIComponent(v) + '; path=/; max-age=' + MAXAGE + '; SameSite=Lax'; } catch (e) { } }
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
  function legacy() { try { return localStorage.getItem('xzOwnerV1') === '1'; } catch (e) { return false; } }
  function anyToken() { return cGet() || lsGet() || ssGet() || idbVal; }
  function heal(v) {
    if (!v) return;
    if (cGet() !== v) cSet(v);
    if (lsGet() !== v) lsSet(v);
    ssSet(v);
    idbSet(v);
    try { localStorage.setItem('xzOwnerV1', '1'); } catch (e) { }   // 兼容旧页面
  }

  var API = {
    token: function () {
      var v = anyToken();
      if (!v && legacy()) v = gen();
      if (v) heal(v);
      return v;
    },
    has: function () { return !!(anyToken() || legacy()); },
    set: function () {
      var v = anyToken();
      if (!v) { v = gen(); if (!idbLoaded) pendingTok = v; }   // IndexedDB 还没读完，先记住这个临时身份
      heal(v);
      return v;
    },
    clear: function () {
      try { document.cookie = CK + '=; path=/; max-age=0'; } catch (e) { }
      try { localStorage.removeItem(LSK); localStorage.removeItem('xzOwnerV1'); } catch (e) { }
      try { sessionStorage.removeItem(SSK); } catch (e) { }
      idbSet('');
    }
  };
  window.XZOwner = API;

  // 开机自愈：IndexedDB 是异步的，读完再补一次，确保 4 处都有值
  idbGet(function (v) {
    idbLoaded = true;
    idbVal = v || null;
    // 页面刚启动时用过 set()、临时令牌和仓库里存的老令牌不一样：认老的，保持“这台设备”身份不变
    if (pendingTok && idbVal && idbVal !== pendingTok) { heal(idbVal); return; }
    var tok = anyToken();
    if (!tok && legacy()) tok = gen();
    if (tok) heal(tok);
  });
})();
