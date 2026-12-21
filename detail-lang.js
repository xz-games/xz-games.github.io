/* detail-lang.js —— 详情页中英切换
   规则：英文模式只有英文，中文模式只有中文。
   语言跟首页共用同一个 localStorage 键 'xzLang2'，所以首页选中文 → 进详情页也是中文。
   页内文案：元素加 data-i18n="key"（innerHTML）/ data-i18n-ph="key"（placeholder），
   页面自己用 window.PAGE_TXT = {en:{...}, zh:{...}} 提供本页专属文案，通用按钮文案在这里。 */
(function () {
  'use strict';
  var COMMON = {
    en: {
      back: '← XSZ GAMES', play: '▸ PLAY GAME',
      hint: 'Tap to play · runs in the browser, nothing to install.',
      aboutH: 'About', rateH: 'Ratings &amp; Reviews', commentsH: 'Player comments',
      nameL: 'YOUR NAME', namePh: 'e.g. Leo',
      scoreL: 'HOW TO ADD YOUR SCORE',
      scoreHint: 'Pick stars above (0.5 – 5). Name + score are required; the comment is optional.',
      textL: 'YOUR COMMENT (optional)', send: 'POST REVIEW',
      formHint: 'Reviews are shared with everyone who visits this page.'
    },
    zh: {
      back: '← 小钟游戏', play: '▸ 开始游戏',
      hint: '点一下就能玩 · 直接在浏览器里跑，不用安装。',
      aboutH: '简介', rateH: '评分 &amp; 评论', commentsH: '玩家评论',
      nameL: '你的名字', namePh: '例如：小明',
      scoreL: '怎么给分',
      scoreHint: '点上面的星星（0.5 – 5 分）。名字和评分都要填，评论可以不写。',
      textL: '你的评论（选填）', send: '发布评论',
      formHint: '评论会发给所有打开这一页的人。'
    }
  };
  var PAGE = window.PAGE_TXT || {};
  var lang = 'en';
  try { if (localStorage.getItem('xzLang2') === 'zh') lang = 'zh'; } catch (e) { }
  function put(k) {
    var p = PAGE[lang] || {}, c = COMMON[lang];
    return p[k] != null ? p[k] : c[k];
  }
  function apply() {
    document.documentElement.lang = lang === 'zh' ? 'zh-CN' : 'en';
    var t = put('title'); if (t) document.title = t;
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n]'), function (el) {
      var v = put(el.getAttribute('data-i18n'));
      if (v != null) el.innerHTML = v;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-i18n-ph]'), function (el) {
      var v = put(el.getAttribute('data-i18n-ph'));
      if (v) el.setAttribute('placeholder', v);
    });
    var b = document.getElementById('langBtn');
    if (b) b.textContent = lang === 'en' ? '中文' : 'EN';
  }
  apply();   // 先把 <html lang> 定下来，reviews.js 之后读它就够了
  document.addEventListener('DOMContentLoaded', function () {
    var top = document.querySelector('.top');
    if (top && !document.getElementById('langBtn')) {
      var b = document.createElement('button');
      b.id = 'langBtn'; b.type = 'button'; b.className = 'langbtn';
      b.addEventListener('click', function () {
        lang = lang === 'en' ? 'zh' : 'en';
        try { localStorage.setItem('xzLang2', lang); } catch (e) { }
        location.reload();
      });
      top.appendChild(b);
    }
    apply();
  });
})();
