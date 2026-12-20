/* stats.js —— 极简访问统计（无需账号、无 Cookie、无 Google 依赖）
   每次页面打开往 abacus.jasoncameron.dev 计数；离开页面时再记一次停留时长档位。
   数据在 stats.html 看，另有本地每日存档（站点-首页\数据存档）。
   微信 / iPad / 国内网络都能加载，失败也不影响页面本身。 */
(function () {
  var NS = 'xszgames';
  var API = 'https://abacus.jasoncameron.dev';
  var page = window.STATS_PAGE || (function () {
    var p = location.pathname;
    if (/knightfall/i.test(p)) return 'knightfall';
    if (/mistbell/i.test(p)) return 'mistbell';
    if (/climb|sliver/i.test(p)) return 'climb';
    return 'home';
  })();

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }
  function read(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function write(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }

  function hit(key, tries) {
    var n = tries || 2;
    try {
      fetch(API + '/hit/' + NS + '/' + key, { mode: 'cors', keepalive: true }).then(function (r) {
        if (!r.ok) { throw new Error('bad ' + r.status); }
      })['catch'](function () {
        // 这个服务一次发太密会被挡，失败就隔几秒再补一次
        if (n > 1) setTimeout(function () { hit(key, n - 1); }, 5000);
      });
    } catch (e) { }
  }

  var now = new Date(), today = ymd(now);
  var touch = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1);

  hit(page + '-total');                       // 累计访问（会含同一人多次）
  hit(page + '-d' + today);                   // 当天访问
  if (touch) hit(page + '-touch-total');      // 触屏累计
  hit(page + '-d' + today + '-h' + Math.floor(now.getHours() / 6));  // 当天时段（0/6/12/18 起）

  /* 独立访客：本地留一个随机设备号（不是 Cookie、不含个人信息）
     - 每台设备每天只记一次：page-u<yyyymmdd>       → 按天去重
     - 每台设备对这个页面只记一次：page-udev        → 去重后的设备总数
     清掉浏览器存储会重新计一份，属于已知误差。 */
  var uid = read('xsz.uid');
  if (!uid) {
    uid = '';
    try {
      var a = new Uint8Array(8); crypto.getRandomValues(a);
      for (var i = 0; i < 8; i++) uid += (a[i] % 36).toString(36);
    } catch (e) { uid = '' + Date.now() + Math.floor(Math.random() * 1e6); }
    write('xsz.uid', uid);
  }
  var dk = 'xsz.u.' + page + '.' + today;
  if (read(dk) !== '1') {
    setTimeout(function () { hit(page + '-u' + today); }, 1200);   // 错开发，别和上面那几发挤在一起
    write(dk, '1');
  }
  var ek = 'xsz.udev.' + page;
  if (read(ek) !== '1') {
    setTimeout(function () { hit(page + '-udev'); }, 2400);
    write(ek, '1');
  }

  /* 停留时长：8 档，离开页面（切后台 / 关标签 / 跳走）时记一次
     0:<10秒  1:10秒-1分  2:1-3分  3:3-5分  4:5-10分  5:10分-1小时  6:1-3小时  7:>=3小时 */
  var t0 = Date.now(), sent = false;
  function durBucket(sec) {
    if (sec < 10) return 0;
    if (sec < 60) return 1;
    if (sec < 180) return 2;
    if (sec < 300) return 3;
    if (sec < 600) return 4;
    if (sec < 3600) return 5;
    if (sec < 10800) return 6;
    return 7;
  }
  function sendDuration() {
    if (sent) return;
    var sec = (Date.now() - t0) / 1000;
    if (sec < 1) return;
    sent = true;
    hit(page + '-dur' + durBucket(sec));
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) sendDuration(); });
  window.addEventListener('pagehide', sendDuration);
})();
