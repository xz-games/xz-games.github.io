/* orient.js —— 横屏 / 全屏按钮 + 转屏重排看门狗
 * 作用：
 *  1) 给每个游戏右下角加一个极简「⛶」按钮：点一下进全屏并尝试锁定横屏（安卓 Chrome 支持）；
 *     系统自动旋转关了也能横过来；再点一下退出全屏。
 *  2) 转屏后连发几次 resize，防止某些内嵌浏览器 orientationchange 事件来得太晚或干脆不来，
 *     导致「手机横过来了，画面还是老样子」。
 */
(function () {
  if (window.__XZ_ORIENT__) return; window.__XZ_ORIENT__ = 1;
  var D = document, W = window;

  var busy = false;
  function fire() {
    if (busy) return;            // 防止自己触发的 resize 再触发自己
    busy = true;
    try { W.dispatchEvent(new Event('resize')); } catch (e) { }
    busy = false;
  }
  function refit() { fire(); setTimeout(fire, 120); setTimeout(fire, 420); }

  W.addEventListener('orientationchange', refit);
  W.addEventListener('pageshow', refit);
  W.addEventListener('load', refit);
  if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', refit);
  D.addEventListener('visibilitychange', function () { if (!D.hidden) refit(); });

  var css = ''
    + '#xzOrientBtn{position:fixed;right:calc(10px + env(safe-area-inset-right));bottom:calc(46px + env(safe-area-inset-bottom));'
    + 'z-index:2147483000;width:32px;height:32px;padding:0;margin:0;border-radius:9px;border:1px solid rgba(160,190,220,.26);'
    + 'background:rgba(10,16,26,.40);color:#c3d6ea;font:600 13px/1 "Microsoft YaHei",system-ui,sans-serif;'
    + 'display:flex;align-items:center;justify-content:center;opacity:.42;transition:opacity .22s,background .22s;'
    + 'backdrop-filter:blur(3px);-webkit-backdrop-filter:blur(3px);touch-action:manipulation;'
    + '-webkit-tap-highlight-color:transparent;cursor:pointer;text-shadow:0 1px 2px rgba(0,0,0,.5)}'
    + 'body.xz-fullscreen #xzOrientBtn{opacity:.22}'
    + 'body.xz-fullscreen #xzOrientBtn:hover{opacity:.9}'
    + '#xzOrientBtn:active{opacity:1;background:rgba(22,34,50,.9)}'
    + '#xzOrientTip{position:fixed;left:50%;top:calc(14px + env(safe-area-inset-top));transform:translateX(-50%);'
    + 'z-index:2147483001;color:#c9dbea;background:rgba(8,14,24,.86);border:1px solid rgba(160,190,220,.18);'
    + 'padding:7px 14px;border-radius:999px;font:500 12.5px/1.2 "Microsoft YaHei",system-ui,sans-serif;'
    + 'opacity:0;transition:opacity .28s;pointer-events:none;white-space:nowrap;max-width:92vw}'
    + '#xzOrientTip.on{opacity:1}';
  var st = D.createElement('style'); st.textContent = css;
  (D.head || D.documentElement).appendChild(st);

  var btn = D.createElement('button');
  btn.id = 'xzOrientBtn'; btn.type = 'button'; btn.title = '全屏 / 横屏';
  btn.innerHTML = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M16 21h3a2 2 0 0 0 2-2v-3M8 21H5a2 2 0 0 1-2-2v-3"/></svg>';

  var tip = D.createElement('div'); tip.id = 'xzOrientTip';
  function toast(msg) {
    tip.textContent = msg; tip.classList.add('on');
    clearTimeout(tip._t); tip._t = setTimeout(function () { tip.classList.remove('on'); }, 2600);
  }

  function isFs() { return !!(D.fullscreenElement || D.webkitFullscreenElement); }
  function syncFs() { D.body.classList.toggle('xz-fullscreen', isFs()); }

  function onTap() {
    var el = D.documentElement;
    if (!isFs()) {
      var req = el.requestFullscreen || el.webkitRequestFullscreen || el.webkitRequestFullScreen;
      if (!req) { toast('把手机横过来即可'); return; }
      try {
        var p = req.call(el, { navigationUI: 'hide' });
        if (p && p.then) {
          p.then(function () {
            if (screen.orientation && screen.orientation.lock) {
              try {
                var lp = screen.orientation.lock('landscape');
                if (lp && lp.catch) lp.catch(function () { toast('已全屏 · 把手机横过来'); });
              } catch (e) { toast('已全屏 · 把手机横过来'); }
            }
            syncFs(); refit();
          }).catch(function () { toast('这个浏览器不给全屏 · 把手机横过来'); });
        } else { syncFs(); refit(); }
      } catch (e) { toast('把手机横过来即可'); }
    } else {
      try { if (screen.orientation && screen.orientation.unlock) screen.orientation.unlock(); } catch (e) { }
      var ex = D.exitFullscreen || D.webkitExitFullscreen;
      try { if (ex) ex.call(D); } catch (e) { }
      syncFs(); refit();
    }
  }
  btn.addEventListener('click', onTap);
  D.addEventListener('fullscreenchange', function () { syncFs(); refit(); });
  D.addEventListener('webkitfullscreenchange', function () { syncFs(); refit(); });

  function mount() {
    if (!D.body) return;
    D.body.appendChild(btn); D.body.appendChild(tip);
    // 桌面（精确指针）也用得上全屏，只是压得更淡一点
    if (matchMedia('(pointer:fine)').matches) btn.style.opacity = '.24';
  }
  if (D.body) mount(); else D.addEventListener('DOMContentLoaded', mount);
})();
