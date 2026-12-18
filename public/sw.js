// 야장 길잡이 서비스워커 (T159 §12) — 설치 조건 + 오프라인 기본 화면 + 알림.
// 원칙: 화면(HTML)·정적 파일은 네트워크 우선(개발 서버 화면이 옛것으로 굳지 않게), 실패할 때만 캐시.
// API·지도 타일·지도 데이터는 캐시하지 않는다. 버전이 바뀌면 옛 캐시를 지운다.
const VERSION = "yj-sw-2026-12-19a";
const PRECACHE = ["/icons/icon-192.png", "/icons/icon-512.png"];
const NO_CACHE = [/^\/api\//, /^\/tiles\//, /^\/basemap\//, /^\/boundary\//, /^\/_next\/webpack-hmr/, /\.pmtiles$/, /^\/admin/];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (NO_CACHE.some((re) => re.test(url.pathname))) return;
  const isPage = req.mode === "navigate";
  const isStatic = /^\/(_next\/static|icons|fonts)\//.test(url.pathname);
  if (!isPage && !isStatic) return;
  e.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(req, copy)); }
        return res;
      })
      .catch(async () => (await caches.match(req)) || (isPage ? offline() : Response.error())),
  );
});

function offline() {
  const html = `<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>야장 길잡이</title>
<body style="margin:0;padding:24px 16px;font:18px/1.6 system-ui,sans-serif;background:#f4f2ec;color:#1c1d1f;word-break:keep-all">
<h1 style="font-size:24px">인터넷이 끊겼어요</h1><p>연결되면 다시 열어 주세요. 이 휴대폰에 남긴 기록은 그대로 있어요.</p>
<button onclick="location.reload()" style="min-height:56px;width:100%;font-size:18px;font-weight:800;border:2px solid #1c1d1f;background:#1c1d1f;color:#f4f2ec">다시 열기</button></body></html>`;
  return new Response(html, { headers: { "content-type": "text/html; charset=utf-8" } });
}

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const target = (e.notification.data && e.notification.data.url) || "/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((cs) => {
      for (const c of cs) { if ("focus" in c) { c.navigate(target).catch(() => {}); return c.focus(); } }
      return self.clients.openWindow(target);
    }),
  );
});
