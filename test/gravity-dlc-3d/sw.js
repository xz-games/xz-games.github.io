/* 引力井 · 深空 3D 的缓存策略
   —— 只做「静态库走缓存、页面与游戏逻辑先走网络」这一件事，绝不把旧版本锁住。
   规则：
     · lib/three.global.js、图标这类几百年不变的 → cache-first
     · index.html、game.js、sw.js → network-first，失败才回落到缓存
     · 其它（gwshare.js、input.js 等共享注入层）→ 直接放行，交给浏览器 */
const CACHE = 'gw3d-static-v1';
const IMMUTABLE = [/\/lib\/three\.global\.js$/];
const NETWORK_FIRST = [/\/game\.js$/, /\/index\.html$/, /\/$/, /\/sw\.js$/];

self.addEventListener('install', e => {
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;

  if (IMMUTABLE.some(re => re.test(url.pathname))) {
    e.respondWith((async () => {
      const hit = await caches.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
      return res;
    })());
    return;
  }

  if (NETWORK_FIRST.some(re => re.test(url.pathname))) {
    e.respondWith((async () => {
      try {
        const res = await fetch(req, { cache: 'no-store' });
        return res;
      } catch (err) {
        const hit = await caches.match(req);
        if (hit) return hit;
        throw err;
      }
    })());
  }
});
