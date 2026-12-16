/* stats.js —— 极简访问统计（无需账号、无 Cookie、无 Google 依赖）
   每次页面打开往 abacus.jasoncameron.dev 计数一次；数据看 stats.html。
   微信 / iPad / 国内网络都能加载，失败也不影响页面本身。 */
(function () {
  var NS = 'xz-games';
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
})();
