// 앱 화면 파일을 기기에 저장해 통신이 없어도 바로 열리게 한다. 화면 파일을 고치면 아래 버전을 올린다.
// 새 버전은 뒤에서 모두 받은 다음 한꺼번에 바뀐다. (같은 주소를 쓰는 다른 앱의 저장분은 건드리지 않는다)
const V='muk-v10',F=['./','index.html','style.css','config.js','store.js','unzip.js','viewer.js','proc.js','defect.js','app.js','manifest.webmanifest','icon-192.png','icon-512.png'];
const fill=()=>caches.open(V).then(c=>c.addAll(F.map(f=>new Request(f,{cache:'reload'}))));
self.addEventListener('install',e=>e.waitUntil(fill().then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('muk-')&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/data/'))return;
  e.respondWith(caches.open(V).then(async c=>{const h=await c.match(e.request,{ignoreSearch:true});if(h)return h;
    if(e.request.mode==='navigate'){const i=await c.match('index.html');if(i)return i}
    const r=await fetch(e.request);e.waitUntil(fill().catch(()=>{}));return r}))});
