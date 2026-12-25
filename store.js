/* 저장·동기화
 * 모든 기록은 (k, i) -> {v, t, u} 한 가지 모양. 같은 칸은 나중 시각이 이긴다.
 *   k = "muk|101-1503"   i = 항목ID / "*"(일괄완료) / "memo" / "fin"(완료 잠금)
 *   k = "opt|101-1503"   i = "o"      옵션 정정
 *   k = "line|muk|101-1" i = 항목ID    체크 대상 제외(x)/되돌림(o)
 *   k = "lin|all" / "lin|101-1" / "lin|101-1503"   인방 높이 (현장 전체 / 호 라인 / 세대)
 *   k = "var|site"       i = 규칙ID    층고 변화층
 *   k = "prg|ins-103"  i = 호수      공정 상태(관리자 입력)   k = "cfg|site" 공정 설정   (형식은 proc.js)
 *   k = "def|번호"      i = n 접수 / f 처리 / h 재접수 이력 / del   하자 (형식은 defect.js)
 * opt·line·lin·var·cfg·일괄완료·완료 취소는 마스터관리자만 바로 반영되고, 일반관리자는 승인요청으로 보낸다. */
/* sha-256 (체험 모드 비밀번호용) */
function sha256(m){const R=(x,n)=>x>>>n|x<<32-n,K=[],H=[];let p=2,i=0;const f=x=>(x-Math.floor(x))*4294967296|0;while(i<64){let q=true;for(let d=2;d*d<=p;d++)if(p%d===0){q=false;break}if(q){if(i<8)H[i]=f(Math.sqrt(p));K[i++]=f(Math.cbrt(p))}p++}
  const b=[...new TextEncoder().encode(m)],l=b.length*8;b.push(128);while(b.length%64!==56)b.push(0);for(let j=7;j>=0;j--)b.push(j>3?0:l>>>j*8&255);
  for(let o=0;o<b.length;o+=64){const w=[];for(let t=0;t<64;t++){if(t<16)w[t]=b[o+t*4]<<24|b[o+t*4+1]<<16|b[o+t*4+2]<<8|b[o+t*4+3];else{const x=w[t-15],y=w[t-2];w[t]=(R(y,17)^R(y,19)^y>>>10)+w[t-7]+(R(x,7)^R(x,18)^x>>>3)+w[t-16]|0}}
    let[a,c,d,e,g,h,k,n]=H;for(let t=0;t<64;t++){const x=n+(R(g,6)^R(g,11)^R(g,25))+(g&h^~g&k)+K[t]+w[t]|0,y=(R(a,2)^R(a,13)^R(a,22))+(a&c^a&d^c&d)|0;n=k;k=h;h=g;g=e+x|0;e=d;d=c;c=a;a=x+y|0}
    [a,c,d,e,g,h,k,n].forEach((v,j)=>H[j]=H[j]+v|0)}return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('')}
const Store=(()=>{
  const api=(window.MUK_CONFIG||{}).api||'';
  let idb=null,mem={},S={},Q=[],rev=0,sess=null,busy=false,timer=0,err='',rq=0;const subs=[];
  const open=()=>new Promise(r=>{try{const q=indexedDB.open('siteplan',1);q.onupgradeneeded=()=>q.result.createObjectStore('kv');q.onsuccess=()=>{idb=q.result;r()};q.onerror=()=>r();q.onblocked=()=>r()}catch(e){r()}});
  const get=k=>idb?new Promise(r=>{const q=idb.transaction('kv').objectStore('kv').get(k);q.onsuccess=()=>r(q.result);q.onerror=()=>r()}):Promise.resolve(mem[k]);
  const set=(k,v)=>idb?new Promise((r,j)=>{const t=idb.transaction('kv','readwrite');t.objectStore('kv').put(v,k);t.oncomplete=r;t.onerror=()=>j(t.error);t.onabort=()=>j(t.error)}):(mem[k]=v,Promise.resolve());
  // 앞글자로 시작하는 값을 모두 지운다 (도면 회수, 옛 도면 정리)
  const wipe=(p,keep)=>idb?new Promise(r=>{const t=idb.transaction('kv','readwrite'),o=t.objectStore('kv'),q=o.openKeyCursor(IDBKeyRange.bound(p,p+'\uffff'));q.onsuccess=()=>{const c=q.result;if(!c)return;if(!keep||!keep(c.key.slice(p.length)))o.delete(c.key);c.continue()};t.oncomplete=r;t.onerror=r;t.onabort=r}):(Object.keys(mem).forEach(k=>k.startsWith(p)&&!(keep&&keep(k.slice(p.length)))&&delete mem[k]),Promise.resolve());
  // 신호가 약해 응답이 오지 않으면 끊고 다음에 다시 보낸다
  const post=async(b,ms=70000)=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),ms);try{const r=await fetch(api,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(b),redirect:'follow',signal:c.signal});return await r.json()}catch(e){throw new Error('서버에 연결할 수 없습니다')}finally{clearTimeout(t)}};
  const emit=k=>subs.forEach(f=>f(k));
  const persist=k=>Promise.all([set('s:'+k,S[k]),set('q',Q)]).catch(()=>{err='이 기기 저장공간이 부족합니다';emit()});
  /* 체험 모드: 서버가 하는 일을 이 기기 안에서 흉내낸다 */
  const hash=(salt,pin)=>{let h=salt+'|'+pin;for(let i=0;i<300;i++)h=sha256(h);return h};
  async function demo(a,q){const U=await get('users')||[],R=await get('reqs')||[],no=m=>{throw new Error(m)};
    if(a==='boot')return{hasMaster:U.some(u=>u.role==='master'),admins:U.filter(u=>u.role!=='worker'&&u.on).map(u=>u.name)};
    if(a==='setMaster'){if(U.some(u=>u.role==='master'))no('마스터관리자가 이미 있습니다');const salt=Math.random().toString(36).slice(2);U.push({name:'마스터',role:'master',on:true,salt,hash:hash(salt,q.pin)});await set('users',U);return{}}
    if(a==='login'){const f=await get('fail')||{n:0,t:0};if(f.n>=5&&Date.now()-f.t<6e5)no('비밀번호를 여러 번 틀렸습니다. 10분 뒤에 다시 시도하세요.');const u=U.find(u=>u.name===q.name&&u.on);
      if(!u||hash(u.salt,q.pin)!==u.hash){await set('fail',{n:(f.n>=5?0:f.n)+1,t:Date.now()});no('이름 또는 비밀번호가 맞지 않습니다')}await set('fail',null);return{name:u.name,role:u.role,perm:u.perm}}
    const me=sess&&sess.role;if(me!=='master'&&me!=='admin')no('관리자만 할 수 있습니다');
    if(a==='reqNew'){R.unshift({id:'R'+Date.now().toString(36),t:Date.now(),by:sess.name,title:q.title,why:q.why,ev:q.ev,st:'wait'});await set('reqs',R);return{}}
    if(a==='reqList')return{reqs:R.slice(0,60).map(({ev,...r})=>({...r,n:ev.length}))};
    if(me!=='master')no('마스터관리자만 할 수 있습니다');
    if(a==='reqAct'){const r=R.find(r=>r.id===q.id);if(!r||r.st!=='wait')no('이미 처리된 요청입니다');r.st=q.ok?'ok':'no';r.act=sess.name;r.at=Date.now();r.note=q.note||'';await set('reqs',R);if(q.ok)putMany(r.ev,r.by+' (승인 '+sess.name+')');return{}}
    if(a==='users')return{users:U.map(({name,role,on,perm})=>({name,role,on,perm}))};
    if(a==='userDel'){const o=U.find(u=>u.name===q.name);if(!o)no('없는 사용자입니다');if(o.name===sess.name)no('지금 로그인한 본인은 삭제할 수 없습니다');U.splice(U.indexOf(o),1);await set('users',U);return{}}
    if(a==='userPerm'){let n=0;for(const u of U)if(u.role==='admin'&&(!q.names||q.names.includes(u.name))){u.perm=q.perm;n++}if(!n)no('해당하는 일반관리자가 없습니다');await set('users',U);return{n}}
    if(a==='userSave'){const x=q.user,o=U.find(u=>u.name===x.name);if(!/^[가-힣A-Za-z0-9 ]{1,20}$/.test(x.name))no('이름은 한글·영문·숫자 20자까지 쓸 수 있습니다');if(x.isNew&&o)no('같은 이름이 이미 있습니다');if((x.isNew||x.pin)&&!/^[!-~]{4,20}$/.test(x.pin||''))no('비밀번호는 영문·숫자·기호로 4~20자, 띄어쓰기 없이 정해 주세요');
      const n=o||{name:x.name};if(o&&o.role==='master'&&(x.role!=='master'||!x.on)&&U.filter(u=>u.role==='master'&&u.on).length<2)no('마스터관리자는 한 명 이상 있어야 합니다');if(x.role==='admin'&&(n.role!=='admin'||!n.perm))try{n.perm=JSON.parse((S['cfg|site']||{}).perm[0])}catch(e){n.perm=undefined}n.role=x.role;n.on=!!x.on;if(x.pin){n.salt=Math.random().toString(36).slice(2);n.hash=hash(n.salt,x.pin)}if(!o)U.push(n);await set('users',U);return{}}
    no('알 수 없는 요청')}
  async function call(a,body={}){
    if(!api)return demo(a,body);
    const j=await post({a,token:sess&&sess.token,...body}); if(!j.ok){const e=new Error(j.error||'서버 오류');e.code=j.code;throw e} return j;
  }
  function put(k,i,v,t=Date.now(),u=sess?sess.name:''){ // 로컬 반영 + 전송 대기
    const m=S[k]||(S[k]={}),o=m[i]; if(o&&o[1]>=t)t=o[1]+1;
    m[i]=[v,t,u]; if(api){Q=Q.filter(q=>!(q.k===k&&q.i===i));Q.push({k,i,v,t})}
    persist(k); emit(k); if(api){clearTimeout(timer);timer=setTimeout(sync,2500)}
  }
  function putMany(list,who){const ks=new Set();const t0=Date.now();
    for(const {k,i,v} of list){const m=S[k]||(S[k]={});const t=Math.max(t0,m[i]?m[i][1]+1:0);m[i]=[v,t,who||sess.name];ks.add(k);if(api)Q.push({k,i,v,t})}
    if(api){const s=new Map();for(const q of Q)s.set(q.k+'\u0001'+q.i,q);Q=[...s.values()]}
    ks.forEach(k=>set('s:'+k,S[k]).catch(()=>{}));set('q',Q).catch(()=>{});emit();if(api){clearTimeout(timer);timer=setTimeout(sync,800)}
  }
  function merge(k,d){const m=S[k]||(S[k]={});let c=0;for(const i in d)if(!m[i]||m[i][1]<d[i][1]||(m[i][1]===d[i][1]&&m[i][2]!==d[i][2])){m[i]=d[i];c=1}return c}
  async function sync(){
    if(!api||!sess||busy)return; busy=true;emit();let ok=false;
    try{
      let more=true,redo={};
      while(more){
        const send=Q.slice(0,400);
        const sums=redo;redo={}; if(window.App)for(const k of new Set(send.map(q=>q.k)))if(!/^(opt|line|lin|var|prg|cfg|def)\|/.test(k))sums[k]=App.summary(k);
        const r=await call('sync',{rev,ev:send,sums});
        const sent=new Set(send); Q=Q.filter(q=>!sent.has(q));
        const ch=[];for(const k in r.data)if(merge(k,r.data[k]))ch.push(k);
        for(const k in r.fix||{}){S[k]=r.fix[k];for(const q of Q)if(q.k===k)S[k][q.i]=[q.v,q.t,sess.name];await set('s:'+k,S[k]);ch.push(k)}
        if(r.rq!==undefined)rq=r.rq;
        if(r.perm&&JSON.stringify(r.perm)!==JSON.stringify(sess.perm)){sess.perm=r.perm;await set('sess',sess);emit()}
        for(const k of Object.keys(r.data))await set('s:'+k,S[k]);
        if(window.App)for(const k in sums){const n=App.summary(k);if(n&&(n.d!==(sums[k]||{}).d||n.st!==(sums[k]||{}).st))redo[k]=n}
        if(window.App&&sess.role==='master')for(const k of ch)if(/^[a-z]{3}\|\d/.test(k)&&!/^(opt|lin|var)\|/.test(k)&&Object.values(S[k]).some(e=>/\(승인 /.test(e[2])&&Date.now()-e[1]<864e5)){const n=App.summary(k);if(n)redo[k]=n}
        rev=r.rev;await set('rev',rev);await set('q',Q);
        if(r.rejected&&r.rejected.length)err='완료된 세대이거나 권한이 없어 반영되지 않은 기록 '+r.rejected.length+'건';else err='';
        if(ch.length)emit(ch.length===1?ch[0]:undefined);
        if(r.metaVer&&window.App)App.checkMeta(r.metaVer);
        more=Q.length>0||r.more||Object.keys(redo).length>0;
      } ok=true;
    }catch(e){ if(e.code==='auth'){busy=false;await wipe('pack:');await set('have',{});await set('meta',null);await logout();location.reload();return} err=navigator.onLine===false?'':(e.message||'연결 실패') }
    busy=false;Store.online=ok;emit();if(ok)sendPhotos();
  }
  /* 사진: 찍은 것은 기기에 먼저 저장하고, 통신이 될 때 한 장씩 올린다. 받아 본 사진은 최근 200장까지 기기에 둔다 */
  let PQ=[],pbusy=false;
  async function photoAdd(id,data){await set('ph:'+id,data);if(api){PQ.push(id);await set('phq',PQ);emit();sendPhotos()}}
  async function sendPhotos(){if(!api||!sess||pbusy||!PQ.length)return;pbusy=true;try{while(PQ.length){const id=PQ[0],d=await get('ph:'+id);if(d)await call('photoPut',{id,data:d});PQ=PQ.filter(x=>x!==id);await set('phq',PQ);await keep([id]);emit()}}catch(e){if(/너무 큽니다|형식이|번호/.test(e.message)){PQ.shift();await set('phq',PQ)}}pbusy=false}
  async function keep(ids){let L=(await get('phc')||[]).filter(x=>!ids.includes(x)).concat(ids);while(L.length>200)await wipe('ph:'+L.shift());await set('phc',L)}
  async function photos(ids){const o={},need=[];for(const i of ids){const d=await get('ph:'+i);if(d)o[i]=d;else need.push(i)}
    if(need.length&&api)for(let k=0;k<need.length;k+=6)try{const r=await call('photoGet',{ids:need.slice(k,k+6)}),g=Object.keys(r.photos);for(const i of g){o[i]=r.photos[i];await set('ph:'+i,r.photos[i])}if(g.length)await keep(g)}catch(e){break}
    return o}
  async function init(){
    await open(); sess=await get('sess')||null;rev=await get('rev')||0;Q=await get('q')||[];PQ=await get('phq')||[];
    if(idb)await new Promise(r=>{const q=idb.transaction('kv').objectStore('kv').openCursor(IDBKeyRange.bound('s:','s:\uffff'));q.onsuccess=()=>{const c=q.result;if(c){S[c.key.slice(2)]=c.value;c.continue()}else r()};q.onerror=()=>r()});
    try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}catch(e){}
    if(api){let n=0;setInterval(()=>{n++;if(!document.hidden&&(Q.length||PQ.length||n%2===0||(sess&&sess.role!=='worker')))sync()},30000);addEventListener('online',sync);document.addEventListener('visibilitychange',()=>document.hidden||sync())}
  }
  async function login(name,pin,role){
    if(api){const r=await post({a:'login',name,pin}).catch(()=>{throw new Error('서버에 연결할 수 없습니다. 처음 들어갈 때는 통신이 되어야 합니다.')});
      if(!r.ok)throw new Error(r.error);sess={name:r.name,role:r.role,token:r.token,perm:r.perm}}
    else if(role==='worker')sess={name:name||'작업자',role};
    else{const r=await demo('login',{name,pin});sess={name:r.name,role:r.role,perm:r.perm}}
    await set('sess',sess);sync();return sess;
  }
  async function logout(){sess=null;await set('sess',null)}
  return{api,get,set,wipe,put,putMany,sync,init,login,logout,call,on:f=>subs.push(f),online:false,
    rec:k=>S[k]||{},all:()=>S,get sess(){return sess},get pending(){return Q.length+PQ.length},get photoWait(){return PQ},photoAdd,photos,get records(){return Q.length},get busy(){return busy},get err(){return err},get rq(){return rq},request:(title,why,ev)=>call('reqNew',{title,why,ev})};
})();
