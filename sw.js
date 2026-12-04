const CACHE="sqlsandbox-v2";
const CDN="https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.13.0/";
const FILES=["./","index.html","data.js","editor.js","app.js","extras.js","manifest.webmanifest","icon-192.png","icon-512.png","apple-touch-icon.png",CDN+"sql-wasm.js",CDN+"sql-wasm.wasm"];
self.addEventListener("install",e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:"reload"})))).then(()=>self.skipWaiting())));
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith("sqlsandbox-")&&n!==CACHE).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener("fetch",e=>{
  const u=e.request.url;
  if(e.request.method!=="GET"||!(u.startsWith(self.registration.scope)||u.startsWith(CDN)))return;
  const cache=caches.open(CACHE);
  const hit=cache.then(c=>c.match(e.request,{ignoreSearch:true,ignoreVary:true}));
  const net=hit.then(h=>h&&u.startsWith(CDN)?h:fetch(e.request,{cache:"no-cache"}).then(async r=>{if(r.ok)await(await cache).put(e.request,r.clone());return r;}));
  e.respondWith(hit.then(h=>h||net));
  e.waitUntil(net.catch(()=>{}));
});
