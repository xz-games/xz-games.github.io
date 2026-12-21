/* playtime.js —— 记录"每个游戏真正玩了多久"
   放在站点根目录，游戏页面用 <script src="../playtime.js"></script> 引入。
   只在自己浏览器里存一个秒数（xsz.play.<游戏>），不上传、不含任何个人信息。
   用来判断"三个游戏都各玩够 1 分钟"，够了才弹喜欢的那个投票。 */
(function () {
  var p = location.pathname;
  var id = '';
  if (/\/g-climb\//i.test(p)) id = 'climb';
  else if (/\/knightfall/i.test(p)) id = 'knightfall';
  else if (/\/mistbell/i.test(p)) id = 'mistbell';
  if (!id) return;

  var KEY = 'xsz.play.' + id, CAP = 3600;   // 最多记 1 小时，够用了
  var acc = 0;
  try { acc = parseFloat(localStorage.getItem(KEY) || '0') || 0; } catch (e) { }

  var vis = !document.hidden, t0 = Date.now(), last = 0;
  function flush() {
    if (vis) {
      acc += (Date.now() - t0) / 1000;
      if (acc > CAP) acc = CAP;
    }
    t0 = Date.now();
    var now = Math.round(acc);
    if (now !== last) {
      last = now;
      try { localStorage.setItem(KEY, String(now)); } catch (e) { }
    }
  }
  document.addEventListener('visibilitychange', function () {
    flush();
    vis = !document.hidden;
    t0 = Date.now();
  });
  window.addEventListener('pagehide', flush);
  setInterval(flush, 4000);
})();
