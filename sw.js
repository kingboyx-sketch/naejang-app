const V='muk-v16',F=['./','index.html','style.css','app.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const fill=()=>caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'}))));
self.addEventListener('install',e=>e.waitUntil(fill().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('muk-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/data/'))return;
  e.respondWith(caches.open(V).then(async c=>{const h=await c.match(e.request,{ignoreSearch:true});if(h)return h;
    if(e.request.mode==='navigate'){const i=await c.match('index.html');if(i)return i}
    const r=await fetch(e.request);e.waitUntil(fill().catch(()=>{}));return r}))});
