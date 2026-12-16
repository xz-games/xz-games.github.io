/* stats.js —— 极简访问统计（无需账号、无 Cookie、无 Google 依赖）
   每次页面打开往 abacus.jasoncameron.dev 计数；离开页面时再记一次停留时长档位。
   数据在 stats.html 看。微信 / iPad / 国内网络都能加载，失败也不影响页面本身。 */
(function () {
  var NS = 'xszgames';
  var API = 'https://abacus.jasoncameron.dev';
  var page = window.STATS_PAGE || (function () {
    var p = location.pathname;
    if (/knightfall/i.test(p)) return 'knightfall';
    if (/mistbell/i.test(p)) return 'mistbell';
    return 'home';
  })();

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function ymd(d) { return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); }

  function hit(key) {
    try {
      fetch(API + '/hit/' + NS + '/' + key, { mode: 'cors', keepalive: true })['catch'](function () { });
    } catch (e) { }
  }

  var now = new Date(), today = ymd(now);
  var touch = /Mobi|Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1);

  hit(page + '-total');                       // 累计
  hit(page + '-d' + today);                   // 当天
  if (touch) hit(page + '-touch-total');      // 触屏累计
  hit(page + '-d' + today + '-h' + Math.floor(now.getHours() / 6));  // 当天时段（0/6/12/18 起）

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
