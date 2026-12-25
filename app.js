/* 화면과 규칙 */
const App=(()=>{
  const $=(s,r=document)=>r.querySelector(s),app=$('#app'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let M=null,trade='muk',dong='101',V=null,cur=null,metaVer='',adTab='now',Proc=null,Def=null,eye=0;
  const master=()=>Store.sess&&Store.sess.role==='master',admin=()=>Store.sess&&(Store.sess.role==='admin'||master());
  /* 일반관리자 권한: y 바로 가능, r 마스터 승인 필요, n 불가 (기록 cfg|site 의 perm) */
  const PERM=[['prog','공정 상태 입력','작업중·완료·대기를 골구도에 넣기','y'],['undo','공정 완료 되돌리기','완료를 작업중이나 대기로 바꾸기 (본인이 10분 안에 넣은 것은 제외)','r'],['cfg','공정 설정','공정 추가, 순서, 색, 선행 공정','r'],['fin','끝난 체크 풀기','모두 체크한 세대의 체크를 풀기','r'],['opt','옵션 정정','세대의 도면 옵션 바꾸기','r'],['line','체크 항목 편집','라인 전체의 체크 대상 빼기·넣기','r'],['lin','인방 높이','문별 인방 높이 입력','r'],['var','변화층','변화층 등록·수정·삭제','r'],['def','하자 수정·삭제·재접수','남이 접수한 하자를 고치거나 지우고, 처리한 하자를 다시 열기 (접수와 처리 완료 요청은 누구나 가능)','y'],['dok','하자 최종 확인','처리한 내용을 확인해 최종 완료하거나 재처리로 돌려보내기','y'],['data','도면 자료 올리기','새 도면으로 바꾸기','n']],TWO=['def','dok','data'];
  // 기본 권한(새로 등록할 때 받는 것)과 개인 권한. 개인 권한은 서버가 로그인과 동기화 때 알려 준다
  const permFix=(s,b)=>Object.fromEntries(PERM.map(p=>[p[0],s&&/^[yrn]$/.test(s[p[0]])?s[p[0]]:b?b[p[0]]:p[3]]));
  const permDef=()=>{let s={};try{s=JSON.parse((Store.rec('cfg|site').perm||[])[0]||'{}')}catch(e){}return permFix(s)},perms=()=>permFix(Store.sess&&Store.sess.perm,permDef());
  const can=id=>master()?'y':admin()?perms()[id]||'n':'n';
  const RN={master:'마스터관리자',admin:'일반관리자',worker:'작업자'};
  const time=t=>{const d=new Date(t),p=n=>String(n).padStart(2,'0');return `${d.getMonth()+1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`};
  let tt;const toast=(m,ms=2200)=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),ms)};
  const sheet=html=>{const s=$('#sheet');s.innerHTML='<section role="dialog" aria-modal="true">'+html+'</section>';s.hidden=false;s.onclick=e=>{if(e.target===s)closeSheet()};return $('section',s)};
  const closeSheet=()=>{$('#sheet').hidden=true;$('#sheet').innerHTML=''};
  const ask=(title,body,yes,danger)=>new Promise(r=>{const s=sheet(`<h2>${esc(title)}</h2><p>${esc(body)}</p><div class="row"><button data-n>취소</button><button data-y class="${danger?'danger':'pri'}">${esc(yes)}</button></div>`);$('[data-y]',s).onclick=()=>{closeSheet();r(true)};$('[data-n]',s).onclick=()=>{closeSheet();r(false)}});
  /* 중대한 변경: 마스터는 바로 반영, 일반관리자는 승인요청 */
  function change(title,body,ev,yes='반영',id){const k0=ev[0].k;id=id||(/^(opt|line|lin|var|cfg)\|/.test(k0)?k0.split('|')[0]:'fin');const lv=can(id);if(lv==='n'){toast('이 작업은 권한이 없습니다. 마스터관리자에게 문의하세요.',2800);return Promise.resolve(false)}return new Promise(r=>{const m=lv==='y';const s=sheet(`<h2>${esc(title)}</h2><p>${esc(body)}</p>${m?'':'<p class="note">마스터관리자가 승인하면 반영됩니다.</p><label for="wy">요청 사유</label><textarea id="wy" rows="2" maxlength="200"></textarea>'}<p class="err"></p><div class="row"><button data-n>취소</button><button data-y class="pri">${m?esc(yes):'승인 요청'}</button></div>`);
    $('[data-n]',s).onclick=()=>{closeSheet();r(false)};$('[data-y]',s).onclick=async()=>{if(m){closeSheet();Store.putMany(ev);r(true);return}const w=$('#wy').value.trim();if(!w){$('.err',s).textContent='사유를 적어 주세요';return}const b=$('[data-y]',s);b.disabled=true;
      try{await Store.request(title+' · '+body,w,ev);closeSheet();toast('승인을 요청했습니다',2600);r(false)}catch(e){$('.err',s).textContent='요청을 보내지 못했습니다. '+e.message;b.disabled=false}}})}

  /* ── 데이터 ── */
  const embed=id=>{const e=document.getElementById('embed-'+id);return e?JSON.parse(e.textContent):null};
  async function loadMeta(force){
    let m=embed('meta');if(m&&m.z)m=unz(m.z);
    if(!m&&Store.api){const c=await Store.get('meta');if(c&&!force){M=c.m;metaVer=c.v;return}
      try{const r=await Store.call('meta');m=r.meta;metaVer=r.metaVer;await Store.set('meta',{m,v:metaVer})}catch(e){if(e.code==='auth')throw e;if(!c)throw e;m=c.m;metaVer=c.v}}
    else if(!m){const r=await fetch('data/meta.json');if(!r.ok)throw new Error('도면 자료를 불러올 수 없습니다');m=await r.json()}
    M=m;cache.clear();
  }
  async function checkMeta(v){if(!v||!metaVer||v===metaVer)return;metaVer=v;try{await loadMeta(true);toast('도면·옵션 자료가 새 버전으로 바뀌었습니다 ('+M.rev+')',4000);render();fill()}catch(e){metaVer=''}}
  const mem=new Map();
  async function pack(id,quiet){
    const key='pack:'+id,v=M.K[id].v,h=mem.get(id);if(h)return h;
    const keep=z=>{const p=unz(z);if(!quiet){mem.set(id,p);if(mem.size>8)mem.delete(mem.keys().next().value)}return p};
    const c=await Store.get(key);if(c&&c.v===v)return quiet?1:keep(c.z);
    let p=embed(id);if(p)return keep(p.z);
    if(Store.api)p=(await Store.call('pack',{id})).pack;else{const r=await fetch(`data/${id}.json`);if(!r.ok)throw new Error('도면을 불러올 수 없습니다');p=await r.json()}
    try{await Store.set(key,{v,z:p.z})}catch(e){if(!quiet)toast('저장공간이 부족해 도면을 기기에 저장하지 못했습니다')}
    return quiet?1:keep(p.z);
  }
  /* 전체 도면을 기기에 저장: 로그인하면 저절로 받고, 도면이 바뀌면 바뀐 것만 다시 받는다 */
  const DL={n:0,all:0,on:false,err:false};
  const dlText=()=>!Store.api||!M?'':DL.on?`도면 받는 중 ${DL.n} / ${DL.all}`:DL.err?`도면 ${DL.all-DL.n}장을 아직 못 받았습니다`:DL.all&&DL.n===DL.all?`전체 도면 저장됨 (${M.rev})`:'';
  function paintDl(){document.querySelectorAll('[data-dl]').forEach(e=>{const show=e.dataset.dl==='full'||DL.on||DL.err;e.hidden=!show;if(!show)return;e.innerHTML=`<span>${esc(dlText())}${DL.on?' · 다 받으면 통신 없이도 열립니다':DL.err?' · 통신이 되면 이어서 받습니다':''}</span>${DL.on?`<i style="width:${DL.all?DL.n/DL.all*100:0}%"></i>`:''}`})}
  async function fill(){if(!Store.api||!M||!Store.sess||DL.on)return;DL.on=true;const m=M,ids=Object.keys(m.K);let have;try{have=await Store.get('have')||{}}catch(e){DL.on=false;return}const todo=ids.filter(i=>have[i]!==m.K[i].v);DL.all=ids.length;DL.n=ids.length-todo.length;DL.err=false;
    if(!todo.length){DL.on=false;paintDl();if(M!==m)return fill();return}paintDl();
    const lot=[];let w=0;for(const i of todo){const kb=m.K[i].kb||100;if(!lot.length||lot[lot.length-1].length>=8||w+kb>1500){lot.push([]);w=0}lot[lot.length-1].push(i);w+=kb}
    const work=async()=>{while(lot.length&&M===m&&!DL.err){const b=lot.shift();try{const r=await Store.call('packs',{ids:b});for(const i of b){await Store.set('pack:'+i,{v:m.K[i].v,z:r.packs[i].z});have[i]=m.K[i].v;DL.n++}await Store.set('have',have);paintDl()}catch(e){DL.err=true}}};
    await Promise.all([work(),work()]);DL.on=false;if(M!==m){DL.err=false;return fill()}
    if(!DL.err){for(const i in have)if(!m.K[i])delete have[i];await Store.set('have',have);await Store.wipe('pack:',i=>!!m.K[i])}
    paintDl()}
  const uid=k=>k.split('|')[1],UK=(u,t=trade)=>t+'|'+u,TR=id=>M.trades.find(t=>t.id===id);
  const LV=['L0','L1','L2','L3','B1','B2','B3','K1','K2'],PK=['L1','L2','B1','B2'];
  const combo=u=>{const o=Store.rec('opt|'+u).o;return o&&o[0]!==null?o[0]:[M.U[u][2],M.U[u][4]].filter(Boolean).join('+')};
  const std=u=>combo(u).split('+').filter(k=>k&&!LV.includes(k));
  const pid=(u,t=trade)=>{const l=M.L[M.U[u][0]];return l&&l.p[t]||null};
  const mirOf=(u,t=trade)=>{const l=M.L[M.U[u][0]];return l.m[t]||0};
  /* 변화층: 층 범위에서만 생기는 항목 */
  const extra=(u,t)=>(M.L[M.U[u][0]].x||[]).filter(x=>x.t===t&&fl(u)>=x.a&&fl(u)<=x.b);
  const cache=new Map(); // 도면+호라인+조합 -> 항목 목록
  function active(u,t=trade){const D=M.K[pid(u,t)],w=combo(u).split('+').concat(t==='cei'&&M.CX&&M.CX[u]||[]),a=['jm','bb','al','sb','kt','jd',...LV].filter(k=>D.O.includes(k)&&w.includes(k)),lv=a.filter(k=>LV.includes(k)),s=a.filter(k=>!LV.includes(k));if(!s.includes('kt')){const j=s.indexOf('jd');if(j>=0)s.splice(j,1)}
    let k=[...s,...lv].join('+');if(!(k in D.C))k=s.join('+');if(!(k in D.C))k='';return k?k.split('+'):[]}
  function lineset(u,t=trade){const p=pid(u,t);if(!p)return null;const ln=M.U[u][0],ac=active(u,t).join('+'),xs=extra(u,t),key=t+'|'+ln+'|'+ac+'|'+xs.map(x=>x.a).join();let r=cache.get(key);if(r)return r;
    const D=M.K[p],mir=mirOf(u,t),ov=Store.rec('line|'+t+'|'+ln),X=x=>mir?D.w-x:x,Y=y=>D.h-y;let ids=D.C[''];if(ac){const [rm,ad]=D.C[ac],s=new Set(rm);ids=ids.filter(i=>!s.has(i)).concat(ad)}
    let src=ids.map(q=>D.I[q]).concat(xs.flatMap(x=>x.I));
    // 철골은 러너(위아래)를 먼저 박고 스터드를 세우므로 벽마다 두 단계로 나눈다
    if(t==='stl')src=src.flatMap(i=>i[0][0]==='w'?[['r'+i[0].slice(1),...i.slice(1)],i]:[i]);
    r=src.map(q=>{const [id,g,label,kind]=q,x=ov[id]&&ov[id][0]==='x';return{id,c:id[0],label,kind,on:!x,g:g.map(e=>e.length<4?[X(e[0]),Y(e[1])]:[X(e[0]),Y(e[1]),X(e[2]),Y(e[3])])}});
    cache.set(key,r);return r}
  const checked=(R,id)=>{const o=R[id],s=R['*'];if(o&&(!s||o[1]>s[1]))return!!o[0];return s&&s[0]?true:!!(o&&o[0])};
  const NO={st:'no',n:0,d:0};
  function status(u,t=trade){const L=lineset(u,t);if(!L)return NO;const R=Store.rec(t+'|'+u);let d=0,n=0,last=0,who='';
    const any=Object.keys(R).length;for(const l of L)if(l.on){n++;if(any&&checked(R,l.id)){d++;const e=R[l.id]&&(!R['*']||R[l.id][1]>R['*'][1])?R[l.id]:R['*']||R[l.id];if(e&&e[1]>last){last=e[1];who=e[2]}}}
    return{st:!d?'todo':d===n?'done':'ing',n,d,last,who}}
  function summary(k){const [t,u]=k.split('|');if(!M||!M.U[u]||!TR(t))return null;const s=status(u,t);return{type:M.U[u][1],opt:optText(u),n:s.n,d:s.d,st:{todo:'체크 전',ing:'체크중',done:'체크 완료',no:'도면없음'}[s.st],who:s.who,last:s.last,tr:TR(t).name}}
  const optText=(u,all)=>{const c=combo(u).split('+').filter(k=>k&&(all||!LV.includes(k)));return c.length?c.map(x=>M.optName[x]).join(', '):'기본형'};
  const unitsOf=d=>Object.keys(M.U).filter(u=>u.startsWith(d+'-'));
  const nm=u=>{const [d,h]=u.split('-');return `${d}동 ${h}호`},fl=u=>Math.floor(u.split('-')[1]/100),lnm=l=>l.endsWith('PH')?l.split('-')[0]+'동 펜트하우스':l.replace('-','동 ')+'호 라인';
  /* 완료 잠금: 마지막 체크를 한 사람은 10분 안에 스스로 되돌릴 수 있다 */
  const locked=(u,t=trade)=>{const f=Store.rec(UK(u,t)).fin;return!!(f&&f[0])&&can('fin')!=='y'&&!(f[2]===Store.sess.name&&Date.now()-f[1]<6e5)};

  /* ── 층고 변화층 ── */
  function rules(){const R=Store.rec('var|site'),o=M.V.map(r=>({...r,base:1})).filter(r=>!(r.id in R));for(const i in R)if(R[i][0])try{o.push({id:i,...JSON.parse(R[i][0])})}catch(e){}return o.sort((a,b)=>a.d-b.d||b.a-a.a)}
  const vars=(u,t=trade)=>{const d=+u.split('-')[0],f=fl(u),l=M.U[u][0]+'';return rules().filter(r=>(!r.d||r.d===d)&&f>=r.a&&f<=r.b&&(!r.l||!r.l.length||r.l.includes(l.split('-')[1]))&&(!t||!r.tr||!r.tr.length||r.tr.includes(t)))};
  const vText=r=>`${r.d?r.d+'동 ':'전체 동 '}${r.a===r.b?r.a+'층':r.a+'~'+r.b+'층'}${r.l&&r.l.length&&!(r.d&&Object.keys(M.L).filter(k=>k.startsWith(r.d+'-')&&!k.endsWith('PH')).every(k=>r.l.includes(k.split('-')[1])))?' '+r.l.map(x=>x==='PH'?'펜트하우스':x+'호').join('·')+' 라인':''}`;
  /* ── 인방 높이 ── */
  function lin(u,l){const a=Store.rec('lin|'+u)[l.id],b=Store.rec('lin|'+M.U[u][0])[l.id],c=Store.rec('lin|all')[l.label];
    for(const [r,s] of[[a,'이 세대'],[b,'호 라인'],[c,'현장 공통']])if(r&&r[0]!==null&&r[0]!=='')return{v:r[0],s};const d=M.LH[l.kind];return d?{v:d,s:'도면'}:null}
  const linTag=x=>x?'허리먹 +'+Number(x.v).toLocaleString():'인방 협의 필요';

  /* ── 화면 ── */
  const ME='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/></svg>';
  const net=()=>net0().replace('data-net>','data-net title="내 계정과 저장 상태">'+ME);
  const net0=()=>{if(!Store.api)return'<button class="net" data-net><b></b>체험 모드</button>';const q=Store.pending;
    return Store.err||(!Store.online&&!Store.busy)?`<button class="net off" data-net><b></b>${q?'전송 대기 '+q:Store.err?'확인 필요':'오프라인'}</button>`:q||Store.busy?`<button class="net wait" data-net><b></b>보내는 중</button>`:'<button class="net" data-net><b></b>저장됨</button>'};
  const out=()=>'<button class="lo" data-lo>로그아웃</button>';
  async function doOut(){const w=Store.pending;if(!await ask(w?'보내지 않은 기록이 있습니다':'로그아웃할까요?',w?`기록 ${w}건은 이 기기에 남지만, 같은 기기에서 다시 로그인해야 전송됩니다.`:Store.api?'다시 들어오려면 통신이 되는 곳에서 이름과 비밀번호를 넣어야 합니다.':'기록은 이 기기에 남습니다.','로그아웃',!!w))return;await Store.logout();location.hash='';render()}
  document.addEventListener('click',e=>{if(e.target.closest('[data-lo]')){closeSheet();doOut()}});
  const paintNet=()=>{const e=$('[data-net]');if(e){e.outerHTML=net();$('[data-net]').onclick=netInfo}};
  /* 큰 메뉴. 새 기능은 여기에 한 칸을 더하고, 그 안의 작은 탭은 TABS 에 더한다 */
  const NAV=()=>[['','도면'],...(admin()?[['proc','공정']]:[]),['def','하자',Def.todo()],...(admin()?[['admin','관리',master()?Store.rq:0]]:[])];
  const nav=on=>`<nav class="nav" aria-label="메뉴">${NAV().map(([k,n,c])=>`<a href="#${k}" ${k===on?'aria-current="page"':''}>${n}${c?`<em>${c>99?'99+':c}</em>`:''}</a>`).join('')}</nav>`;
  const paintNav=()=>{const e=$('.nav');if(e){const h=nav((e.querySelector('[aria-current]')||{getAttribute:()=>'#'}).getAttribute('href').slice(1));if(e.outerHTML!==h)e.outerHTML=h}};
  function netInfo(){sheet(`<h2>내 계정과 저장 상태</h2>${Store.api&&dlText()?`<p>${esc(dlText())}</p>`:''}<p>${Store.api?(Store.pending?`이 기기에 저장된 기록 ${Store.pending}건이 전송을 기다리고 있습니다. 통신이 되면 자동으로 보냅니다.`:'모든 기록이 서버에 저장되었습니다.'):'체험 모드입니다. 체크한 내용은 이 기기에만 저장되고 다른 사람과 공유되지 않습니다.'}</p>${Store.err?`<p class="err">${esc(Store.err)}</p>`:''}
    <dl><dt>사용자</dt><dd>${esc(Store.sess.name)} (${RN[Store.sess.role]})</dd><dt>도면</dt><dd>${esc(M.src.dwg)}</dd><dt>옵션표</dt><dd>${esc(M.src.opt)}</dd><dt>자료 생성</dt><dd>${esc(M.rev)}</dd></dl>
    <div class="row">${Store.api?'<button class="pri" id="sy">지금 보내기</button>':''}<button data-lo>로그아웃</button></div>`);
    if($('#sy'))$('#sy').onclick=()=>{closeSheet();Store.sync()};
  }

  const pinIn=(id,l,ac='current-password')=>`<label for="${id}">${l}</label><input id="${id}" type="password" autocapitalize="off" autocomplete="${ac}" maxlength="20" required>`;
  function vLogin(){const site=esc(M?M.site:'');
    if(Store.api){app.innerHTML=`<form class="login"><h1>내장 시공도면</h1><p>${site} 현장 작업용</p><label for="n">이름</label><input id="n" autocomplete="username" required>${pinIn('p','비밀번호')}<p class="err"></p><button class="pri">들어가기</button></form>`;
      $('form').onsubmit=async e=>{e.preventDefault();const b=$('.pri'),er=$('.err');b.disabled=true;er.textContent='';try{await Store.login($('#n').value.trim(),$('#p').value);try{await loadMeta(true)}catch(z){if(!master())throw z}render();fill()}catch(x){er.textContent=x.message}b.disabled=false};return}
    app.innerHTML=`<form class="login"><h1>내장 시공도면</h1><p>${site}<br>체험 모드: 기록은 이 기기에만 저장됩니다.</p><label for="n">이름</label><input id="n" placeholder="예: 김반장"><button class="pri">작업자로 들어가기</button><button type="button" id="am">관리자로 들어가기</button></form>`;
    $('form').onsubmit=async e=>{e.preventDefault();await Store.login($('#n').value.trim(),'','worker');render()};$('#am').onclick=vAdminLogin}
  async function vAdminLogin(){const r=await Store.call('boot'),first=!r.hasMaster;
    app.innerHTML=`<form class="login"><h1>${first?'마스터 비밀번호 정하기':'관리자 로그인'}</h1><p>${first?'이 기기에서 처음 여는 관리자 화면입니다. 여기서 정한 비밀번호는 마스터관리자만 바꿀 수 있습니다.':'관리자는 비밀번호가 있어야 들어갈 수 있습니다.'}</p>${first?pinIn('p','비밀번호 (영문·숫자·기호 4~20자)','new-password')+pinIn('p2','한 번 더','new-password'):`<label for="n">이름</label><select id="n">${r.admins.map(a=>`<option>${esc(a)}</option>`).join('')}</select>${pinIn('p','비밀번호')}`}<p class="err"></p><button class="pri">${first?'정하고 들어가기':'들어가기'}</button><button type="button" id="bk">돌아가기</button></form>`;
    $('#bk').onclick=vLogin;$('form').onsubmit=async e=>{e.preventDefault();const er=$('.err'),p=$('#p').value;try{if(first){if(!/^[!-~]{4,20}$/.test(p))throw new Error('영문·숫자·기호로 4~20자, 띄어쓰기 없이 정해 주세요');if(p!==$('#p2').value)throw new Error('두 번 입력한 비밀번호가 다릅니다');await Store.call('setMaster',{pin:p})}
      await Store.login(first?'마스터':$('#n').value,p,'admin');render()}catch(x){er.textContent=x.message}}}

  /* 골구도: 색은 관리자가 정한 공정 상태, 아래 가는 줄은 작업팀이 도면에서 체크한 양 */
  const isPH=u=>!!M.U[u]&&(M.U[u][0]+'').endsWith('PH');
  function vHome(){
    const ds=dongs();if(!ds.includes(dong)&&dong!=='all')dong=ds[0];const vr=rules().filter(r=>(dong==='all'||!r.d||r.d===+dong)&&(!r.tr||!r.tr.length||r.tr.includes(trade)));
    app.innerHTML=`<header class="hm">${nav('')}<form class="quick"><input id="q" inputmode="numeric" enterkeyhint="go" placeholder="${dong==='all'?'동호 1011503':'호수 1503'}" aria-label="호수 바로가기"><button>열기</button></form>${net()}${out()}</header>
      <div class="trs" role="tablist" aria-label="공종">${M.trades.map(t=>`<button role="tab" data-t="${t.id}" aria-selected="${t.id===trade}">${esc(t.name)}</button>`).join('')}</div>
      <div class="dongs" role="tablist" aria-label="동"><button role="tab" data-d="all" aria-selected="${dong==='all'}">전체<small></small></button>${ds.map(d=>`<button role="tab" data-d="${d}" aria-selected="${d===dong}">${d}<small></small></button>`).join('')}</div>
      <div class="key"><span><i style="background:var(--okbg)"></i>완료 <b></b></span><span><i style="background:var(--ing)"></i>작업중 <b></b></span><span><i style="background:#fff"></i>대기 <b></b></span><span><i class="kw"></i>작업팀 체크</span>${vr.length?'<span><i class="kv"></i>변화층</span>':''}${dong==='all'?'':'<span><i class="d"></i>옵션</span>'}</div>
      <div class="dlb" data-dl hidden></div><div class="hbox"><div class="fbox"></div></div>${can('prog')!=='n'?'<div class="pbar"></div>':''}`;
    $('[data-net]').onclick=netInfo;
    document.querySelectorAll('.trs button').forEach(b=>b.onclick=()=>{trade=b.dataset.t;Store.set('trade',trade);vHome()});const on=$('.trs [aria-selected=true]');if(on)$('.trs').scrollLeft=on.offsetLeft-60;
    document.querySelectorAll('.dongs button').forEach(b=>b.onclick=()=>goDong(b.dataset.d));
    paintDl();$('.quick').onsubmit=e=>{e.preventDefault();const h=$('#q').value.replace(/\D/g,'').replace(/^0+/,'');if(dong==='all'){const d=h.slice(0,3),r=h.slice(3);return M.U[d+'-'+r]?location.hash='u-'+d+'-'+r:toast('동과 호를 이어서 적어 주세요. 예: 1011503')}M.U[dong+'-'+h]?location.hash='u-'+dong+'-'+h:toast(`${dong}동에 ${h||'그'}호가 없습니다`)};
    paintGrid()}
  const goDong=d=>{dong=d;Store.set('dong',dong);vHome()};
  function paintGrid(){const g=$('.hbox .fbox');if(!g)return;const ds=dong==='all'?dongs():[dong],b=$('.pbar');
    if(b)Proc.bar(b,{p:()=>trade,ds,redo:paintGrid,reports:()=>Proc.reportList(trade,ds)});
    Proc.frame(g,{ds,mode:'one',p:trade,work:true,paint:can('prog')!=='n'?()=>trade:null,dong:goDong,tap:(u,cw)=>dong==='all'&&cw<16?goDong(u.split('-')[0]):location.hash='u-'+u});
    const z=$('.hbox .zm');if(z)z.remove();if(dong==='all')$('.hbox').append(Proc.zoomBtns(paintGrid));
    const c=[0,0,0];ds.flatMap(unitsOf).forEach(u=>c[Proc.st(u,trade).s]++);document.querySelectorAll('.key b').forEach((e,i)=>e.textContent=c[2-i].toLocaleString());
    document.querySelectorAll('.dongs button').forEach(b=>{const s=b.dataset.d==='all'?Object.keys(M.U):unitsOf(b.dataset.d),d=s.filter(u=>Proc.st(u,trade).s===2).length;$('small',b).textContent=(d&&d/s.length<.01?1:Math.floor(d/s.length*100))+'%'})}

  /* ── 세대 도면 ── */
  /* 공종 도면 목록. 철골 첫 장은 먹매김 도면의 치수를 그대로 쓴다 */
  function viewsOf(u){const D=M.K[pid(u)],L=M.L[M.U[u][0]],v=D.n.map((n,i)=>({n,i}));if(trade!=='stl'||!L.p.muk)return v;
    return[{n:'치수 도면(러너)',i:0,muk:1,g:'r'},...v.map(x=>({...x,g:'wcl'}))]}
  const curG=()=>cur.grp||(cur.vw&&cur.vw[cur.vi]||{}).g||null;
  const COL=['#f25c05','#b5179e','#0b62d6','#7a4b00'];
  async function vUnit(u){
    if(V){V.destroy();V=null}const t=M.U[u],T=TR(trade);cur={u,hinted:cur&&cur.hinted,mode:cur&&cur.mode||'line',swipe:false,undo:[],raw:false,edit:false,vi:0,grp:null};
    const head=`<header><button id="bk" aria-label="뒤로">←</button><h1>${nm(u)}<small>${esc(t[1])}</small></h1>${net()}<select id="tr" aria-label="공종">${M.trades.map(x=>`<option value="${x.id}" ${x.id===trade?'selected':''}>${esc(x.name)}</option>`).join('')}</select></header>`;
    const wire=()=>{$('#bk').onclick=back;$('[data-net]').onclick=netInfo;$('#tr').onchange=e=>{trade=e.target.value;Store.set('trade',trade);vUnit(u)}};
    const id=pid(u);if(!id){app.innerHTML=head+`<div class="pad"><h2>이 세대는 ${esc(T.name)} 도면이 없습니다</h2><p>확정 샵도면(26.04.21)에 이 공종 도면이 들어 있지 않습니다.</p></div>`;wire();return}
    const D=M.K[id],VW=viewsOf(u);cur.vw=VW;const ic={rot:'<path d="M20 11a8 8 0 1 0-2.3 6M20 4v7h-7"/>',fit:'<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',eye:'<path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.8"/>',more:'<path d="M5 7h14M5 12h14M5 17h14"/>'};
    app.innerHTML=head+`<div class="prog"><b></b><div class="bar"><i></i></div><button id="nx" hidden>위층 같은 호</button></div><div class="chips"></div><div class="warn" hidden></div>
      <div class="grps"></div><div class="view"><div class="side"><button id="mn" aria-label="세대 메뉴"><svg viewBox="0 0 24 24">${ic.more}</svg></button><button id="ft" aria-label="전체 보기"><svg viewBox="0 0 24 24">${ic.fit}</svg></button><button id="rt" aria-label="도면 돌리기"><svg viewBox="0 0 24 24">${ic.rot}</svg></button><button id="ey"><svg viewBox="0 0 24 24">${ic.eye}<path class="sl" d="M4 20L20 4"/></svg><small></small></button></div><div class="hint">도면을 여는 중…</div></div>
      ${VW.length>1?`<div class="vws" role="tablist" aria-label="도면 종류">${VW.map(({n},i)=>`<button role="tab" data-v="${i}" aria-selected="${!i}">${esc(n)}</button>`).join('')}</div>`:''}<div class="tools"></div>`;
    wire();$('#mn').onclick=unitMenu;$('#ft').onclick=()=>V.fit();const rk='rot:'+t[0];$('#rt').onclick=()=>{V.rotate();Store.set(rk,V.r)};
    $('#nx').onclick=()=>{const [d,h]=u.split('-');location.hash='u-'+d+'-'+(+h+100)};
    document.querySelectorAll('.vws button').forEach(b=>b.onclick=async()=>{cur.vi=+b.dataset.v;document.querySelectorAll('.vws button').forEach(x=>x.setAttribute('aria-selected',x===b));const w=V.whole;cur.grp=null;await paintDoc();paintUnit();if(w!==V.whole)V.fit()});
    V=new Viewer($('.view'),{tap,swipe,swipeEnd});const me=V;setEye(eye);$('#ey').onclick=()=>{setEye((eye+1)%3);toast(['체크 표시를 모두 보여 줍니다','완료한 표시를 숨겼습니다','표시를 모두 숨기고 도면만 보여 줍니다'][eye],1800)};V.D={w:D.w,h:D.h,mir:mirOf(u)};
    paintUnit();paintTools();V.r=await Store.get(rk)||0;if(me!==V)return;V.size();V.fit();
    try{await paintDoc();if(me===V&&!me.dead){V.fit();hint(cur.hinted?'':{muk:'작업한 먹줄을 누르면 초록색으로 체크됩니다. 자주색은 문자리 먹입니다.',stl:'치수 도면에서 러너를, 스터드 배치도에서 스터드·보강·인방을 체크합니다.',ins:lineset(u).some(l=>l.c==='x')?'자주색은 변화층이라 이 층에만 추가되는 단열(150T)입니다. 복합단열은 합지에서 체크합니다.':'작업한 구간을 누르면 체크됩니다. 복합단열은 합지에서 체크합니다.',brd:'석고면과 철판·합판 보강을 각각 눌러 체크합니다.',cei:'실별 천장틀·석고와 타공·보강 자리를 눌러 체크합니다.'}[trade]||'작업한 구간을 누르면 초록색으로 체크됩니다.')}}
    catch(e){if(me===V){hint('도면을 받지 못했습니다. 통신이 되는 곳에서 다시 열어 주세요. ('+e.message+')');console.warn(e)}}
  }
  const hint=m=>{const h=$('.hint');if(!h)return;h.textContent=m;h.hidden=!m;if(m&&!m.includes('못했'))setTimeout(()=>{if($('.hint')===h)h.hidden=true},6000)};
  async function paintDoc(){const u=cur.u,D=M.K[pid(u)],me=V,vw=cur.vw[cur.vi],id=vw.muk?pid(u,'muk'):pid(u),P=await pack(id);if(V!==me||!cur||cur.u!==u)return;me.whole=/입면/.test(vw.n);const Q=M.K[id],pv=P.V[vw.i];
    me.setDoc({w:me.whole?pv.w:Q.w,h:me.whole?pv.h:Q.h,mir:me.whole?0:mirOf(u,vw.muk?'muk':trade),off:vw.muk?M.L[M.U[u][0]].ms:null},P,vw.i,cur.raw?[]:active(u,vw.muk?'muk':trade));me.D={w:D.w,h:D.h}}
  function setEye(n){eye=n;if(V){V.eye=n;V.draw()}const b=$('#ey');if(b){b.className='e'+n;$('small',b).textContent=['표시','완료 숨김','도면만'][n];b.setAttribute('aria-label','체크 표시: '+['모두 보임','완료 숨김','모두 숨김'][n])}}
  const deco=l=>{if(l.c!=='l')return{};const x=lin(cur.u,l);return{tag:linTag(x),bad:!x}};
  function paintUnit(){const u=cur.u,L=lineset(u),R=Store.rec(UK(u)),s=status(u),G=TR(trade).g,col=c=>COL[Math.max(0,G.findIndex(g=>g[0].includes(c)))];
    V.tags=cur.grp==='l';V.lines=L.filter(l=>(cur.edit||l.on)&&(cur.edit||l.c!=='r'||curG()&&curG().includes('r'))&&(!curG()||curG().includes(l.c))).map(l=>({...l,...deco(l),col:col(l.c),st:!l.on?'off':checked(R,l.id)&&!cur.edit?'done':'todo'}));V.draw();
    const P=$('.prog');const q=Proc.st(u,trade);P.classList.toggle('done',s.st==='done');$('b',P).textContent=s.st==='done'?`모두 체크 · ${s.who} ${time(s.last)}`:`${s.d} / ${s.n}`;let pb=$('.ps',P);if(!pb){pb=document.createElement('button');pb.className='ps';pb.onclick=()=>admin()?Proc.unit(cur.u):toast('공정 상태는 관리자가 현장을 확인하고 정합니다');P.append(pb)}pb.className='ps s'+q.s;pb.textContent=q.s?Proc.ST[q.s]+(q.d?' '+Proc.md(q.d):''):s.st==='done'?'확인 전':'대기';pb.setAttribute('aria-label','공정 상태 '+pb.textContent);$('.bar i',P).style.width=s.d/s.n*100+'%';
    const [d,h]=u.split('-');$('#nx').hidden=!(s.st==='done'&&M.U[d+'-'+(+h+100)]);
    const c=active(u),memo=R.memo&&R.memo[0],all=std(u),no=all.filter(k=>!c.includes(k));$('.chips').innerHTML=(c.length?c.map(x=>`<span>${esc(M.optName[x])}</span>`).join(''):'<span class="base">기본형</span>')+no.map(x=>`<span class="base">${esc(M.optName[x])} (이 도면에 상세 없음)</span>`).join('')+(cur.raw?'<span class="base">옵션 그림 끔</span>':'');
    $('.grps').innerHTML=G.length>1?`<button aria-pressed="${!cur.grp}" data-g="">${cur.vw&&cur.vw[cur.vi].g?'이 도면':'전체'}</button>`+G.map(([k,n],i)=>{const A=L.filter(l=>l.on&&k.includes(l.c)),q=A.filter(l=>checked(R,l.id)).length;return A.length?`<button data-g="${k}" aria-pressed="${cur.grp===k}"><i style="background:${COL[i]}"></i>${esc(n)} <small>${q}/${A.length}</small></button>`:''}).join(''):'';
    document.querySelectorAll('.grps button').forEach(b=>b.onclick=async()=>{const g=b.dataset.g||null;if(g)await viewFor(g);cur.grp=g;paintUnit()});
    const w=[...vars(u).map(r=>`변화층 · ${r.t}: ${r.x}`),...(trade==='cei'&&M.U[u][5]&&!/[LB][23]/.test(combo(u))?[M.U[u][5]]:[]),...(memo?['메모: '+memo]:[])];$('.warn').hidden=!w.length;const df=Def.left(u);if(df.length)$('.warn').hidden=false;$('.warn').innerHTML=w.map(x=>`<div>${esc(x)}</div>`).join('')+(df.length?`<button class="dfb">잔여 하자 ${df.length}건 보기</button>`:'');if(df.length)$('.dfb').onclick=()=>Def.unit(u)}
  function paintTools(){const T=$('.tools');if(cur.edit){T.innerHTML='<button class="pri edit" style="grid-column:span 4">편집 끝내기<small style="color:#dbe8fb">뺄 항목을 누르면 회색 점선이 됩니다</small></button>';$('button',T).onclick=editEnd;return}
    const mk=trade==='muk';
    T.innerHTML=(mk?`<button id="m1" aria-pressed="${cur.mode==='wall'}">${cur.mode==='wall'?'벽 단위':'한 줄씩'}<small>누르면 전환</small></button>`:'')+`<button id="m0">일괄 체크<small>전체·종류별</small></button><button id="m2" aria-pressed="${cur.swipe}">쓸어서 체크<small>${cur.swipe?'켜짐':'꺼짐'}</small></button><button id="m3">남은 곳<small>찾아가기</small></button><button id="m4">되돌리기<small>방금 체크</small></button>`;
    if(mk)$('#m1').onclick=()=>{cur.mode=cur.mode==='wall'?'line':'wall';paintTools();toast(cur.mode==='wall'?'벽 양쪽 먹줄을 한 번에 체크합니다':'먹줄을 한 줄씩 체크합니다')};$('#m0').onclick=vList;T.classList.toggle('n5',mk);
    $('#m2').onclick=()=>{cur.swipe=V.swipe=!cur.swipe;if(cur.swipe&&eye===2)setEye(0);paintTools();toast(cur.swipe?'도면을 손가락으로 쓸면 체크됩니다. 이동은 두 손가락으로 하세요.':'한 손가락으로 도면을 이동합니다')};
    $('#m3').onclick=nextTodo;$('#m4').onclick=undo}
  async function setView(i){if(cur.vi===i)return;cur.vi=i;document.querySelectorAll('.vws button').forEach((x,k)=>x.setAttribute('aria-selected',k===i));await paintDoc()}
  /* 그 항목이 보이는 도면으로 바꾼다 */
  async function viewFor(c){const v=cur.vw;if(v[cur.vi].g&&!v[cur.vi].g.includes(c[0])){const i=v.findIndex(x=>x.g.includes(c[0]));if(i>=0)await setView(i)}}
  async function toPlan(){if(V.whole){cur.vi=0;document.querySelectorAll('.vws button').forEach((x,i)=>x.setAttribute('aria-selected',!i));await paintDoc();V.fit()}}
  let ti=0;
  async function nextTodo(){hint('');if(eye===2)setEye(0);await toPlan();let T=V.lines.filter(l=>l.st==='todo');if(!T.length){const R=Store.rec(UK(cur.u)),o=lineset(cur.u).find(l=>l.on&&!checked(R,l.id));if(!o)return toast('남은 곳이 없습니다');cur.grp=null;await viewFor(o.c);paintUnit();T=V.lines.filter(l=>l.st==='todo');if(!T.length)return}const l=T[ti++%T.length];show([l],`남은 곳 ${T.length} · ${desc(l)}`)}
  function show(ls,m){if(eye===2)setEye(0);const b=[1e9,1e9,-1e9,-1e9];ls.forEach(l=>Viewer.bb(l,b));V.flash=ls;V.zoomTo([b[0]-1100,b[1]-1100,b[2]+1100,b[3]+1100],.16);if(m)toast(m,2600);clearTimeout(show.t);const me=V;show.t=setTimeout(()=>{me.flash=null;me.draw()},2600)}
  const len=l=>{const e=l.g[0];return e.length<4?0:Math.round(Math.hypot(e[2]-e[0],e[3]-e[1])/5)*5};
  const GN=l=>{const g=TR(trade).g.find(g=>g[0].includes(l.c));return g?g[1]:''};
  const desc=l=>l.c==='w'&&trade==='muk'?`${l.label} 벽 먹줄 ${len(l).toLocaleString()}mm`:l.c==='d'?`문자리 ${l.label} · 폭 ${len(l).toLocaleString()}`:l.c==='l'?`인방 ${l.label} · 폭 ${len(l).toLocaleString()} · ${linTag(lin(cur.u,l))}`:l.g[0].length<4?l.label:`${l.label} · ${len(l).toLocaleString()}mm`;
  function wall(l){if(l.c!=='w'||trade!=='muk')return[l];const e=l.g[0],h=e[1]===e[3],t=parseInt(l.label),r=V.lines.find(m=>{if(m===l||!m.on||m.c!=='w'||m.label!==l.label)return false;const f=m.g[0];if((f[1]===f[3])!==h)return false;return h?f[0]===e[0]&&f[2]===e[2]&&Math.abs(Math.abs(f[1]-e[1])-t)<6:f[1]===e[1]&&f[3]===e[3]&&Math.abs(Math.abs(f[0]-e[0])-t)<6});return r?[l,r]:[l]}
  function apply(ls,v,noUndo){const u=cur.u,k=UK(u),R=Store.rec(k),ch=ls.filter(l=>checked(R,l.id)!==!!v);if(!ch.length)return 0;const was=status(u).st;if(!noUndo)cur.undo.push(ch.map(l=>[l.id,v?0:1]));
    const ev=ch.map(l=>({k,i:l.id,v:v?1:0}));if(!v&&R.fin&&R.fin[0])ev.push({k,i:'fin',v:0});Store.putMany(ev);const s=status(u);
    if(s.st==='done'&&was!=='done'){Store.put(k,'fin',1);toast(`${nm(u)} ${TR(trade).name} 모두 체크했습니다`,3500);if(navigator.vibrate)try{navigator.vibrate([60,60,120])}catch(e){}}return ch.length}
  /* 완료된 세대의 체크 풀기 */
  async function unlock(g){const u=cur.u,k=UK(u);if(!admin()){await ask('모두 체크한 세대입니다','체크를 풀려면 관리자에게 요청하세요. 현장과 다른 점은 메뉴의 메모로 남길 수 있습니다.','확인');return}
    await change(`${nm(u)} ${TR(trade).name} 체크 풀기`,`모두 체크한 세대의 체크 ${g.length}곳을 풉니다.`,[...g.map(l=>({k,i:l.id,v:0})),{k,i:'fin',v:0}],'체크 풀기')}
  async function tap(X,Y){hint('');cur.hinted=true;if(V.whole||!V.lines.length)return;if(eye===2)return toast('표시를 숨긴 상태입니다. 눈 모양 단추를 누르면 다시 체크할 수 있습니다.',2600);
    const h=V.near(X,Y,22,l=>cur.edit||l.on);if(!h.length)return;
    // 멀리서 두 곳이 붙어 보이면 잘못 누르지 않도록 먼저 확대한다
    const amb=h.length>1&&h[1][0]-h[0][0]<5&&V.s<.075;const same=amb&&cur.mode==='wall'&&wall(h[0][1]).includes(h[1][1]);
    if(amb&&!same){V.zoomAt(X,Y,.1/V.s);const c=V.toM(X,Y),p=V.toS(...c);V.tx+=V.W/2-p[0];V.ty+=V.H/2-p[1];V.draw();return toast('확대했습니다. 체크할 곳을 눌러 주세요')}
    // 겹친 자리에서는 아직 안 한 것을 먼저 고른다
    const l=(!cur.edit&&h[0][1].st==='done'&&(h.find(e=>e[1].st==='todo'&&e[0]-h[0][0]<7)||[])[1])||h[0][1];
    if(cur.edit){const e=cur.ed;e.has(l.id)?e.delete(l.id):e.set(l.id,l.on?'x':'');l.on=!l.on;l.st=l.on?'todo':'off';V.draw();return toast(l.on?'체크 대상에 넣음':'체크 대상에서 뺌',1200)}
    const g=cur.mode==='wall'?wall(l):[l],v=l.st!=='done';
    if(!v&&locked(cur.u))return unlock(g);
    if(!v&&status(cur.u).st==='done'&&!await ask('모두 체크한 세대입니다','체크를 풀면 빠진 곳으로 다시 표시됩니다.','체크 풀기'))return;
    if(v&&l.bad&&!await ask('인방 높이가 정해지지 않았습니다',`${l.label} (폭 ${len(l)})은 도면에 인방 높이가 없어 현장 협의가 필요합니다. 그래도 시공 완료로 체크할까요?`,'체크'))return;
    apply(g,v);if(status(cur.u).st!=='done')toast(v?'체크 · '+(g.length>1?'벽 양쪽 · ':'')+desc(l):'체크를 풀었습니다',1500)}
  let sw=null;
  function swipe(a,b){sw=sw||new Map();const n=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/5));for(let i=0;i<=n;i++){const e=V.near(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n,9,l=>l.on&&!l.bad&&(l.st==='todo'||sw.has(l.id)));if(e.length){const g=cur.mode==='wall'?wall(e[0][1]):[e[0][1]];for(const l of g)if(l.st==='todo'){l.st='done';sw.set(l.id,l)}}}V.draw()}
  function swipeEnd(){hint('');if(sw&&sw.size){const n=apply([...sw.values()],1);if(n&&status(cur.u).st!=='done')toast(n+'곳 체크',1200)}sw=null}
  function undo(){const x=cur.undo.pop();if(!x)return toast('되돌릴 체크가 없습니다');if(x[0][1]===0&&locked(cur.u))return toast('모두 체크한 세대는 관리자 승인으로만 풀 수 있습니다');const k=UK(cur.u),R=Store.rec(k),ev=x.map(([i,v])=>({k,i,v}));if(R.fin&&R.fin[0]&&x[0][1]===0)ev.push({k,i:'fin',v:0});Store.putMany(ev);toast('되돌렸습니다',1200)}
  /* 일괄 체크: 세대 전체, 묶음, 종류 단위로 남은 곳을 한 번에 체크한다 */
  function vList(){hint('');const R=Store.rec(UK(cur.u)),L=lineset(cur.u).filter(l=>l.on),G=TR(trade).g,left=a=>a.filter(l=>!checked(R,l.id));const by=new Map();for(const l of L){const k=l.c+'|'+l.label;(by.get(k)||by.set(k,[]).get(k)).push(l)}
    const sets=new Map(),btn=(id,a,t,c='')=>{sets.set(id,[a,t]);const n=left(a).length;return n?`<button data-c="${esc(id)}" class="${c}">${n===a.length?'체크':'나머지 '+n}</button>`:'<span class="okc">완료</span>'};
    const rows=G.map(([k,n])=>{const E=[...by].filter(([q])=>k.includes(q[0]));if(!E.length)return'';const A=E.flatMap(e=>e[1]);return`<div class="gh"><b>${esc(n)} <small>${A.length-left(A).length}/${A.length}</small></b>${btn('g:'+k,A,n,'pri')}</div>${E.length>1?`<table>${E.map(([q,a])=>`<tr><td><button class="lk" data-w="${esc(q)}">${esc(a[0].label)}</button></td><td class="n">${a.length-left(a).length}/${a.length}</td><td class="n">${btn('k:'+q,a,a[0].label)}</td></tr>`).join('')}</table>`:''}`}).join('');
    const n=left(L).length,s=sheet(`<h2>${nm(cur.u)} ${esc(TR(trade).name)} 일괄 체크</h2><p>시공을 마친 만큼 한 번에 체크합니다. 잘못 눌렀으면 아래 '되돌리기'로 되돌립니다.</p>${n?`<button class="pri wide" data-c="all">남은 ${n}곳 모두 체크</button>`:'<p class="okc">모두 체크했습니다.</p>'}${rows}<div class="row"><button data-n>닫기</button></div>`);sets.set('all',[L,'세대 전체']);
    s.onclick=async e=>{const w=e.target.closest('[data-w]'),c=e.target.closest('[data-c]');if(e.target.closest('[data-n]'))return closeSheet();if(w){const a=by.get(w.dataset.w);closeSheet();cur.grp=null;await toPlan();await viewFor(a[0].c);paintUnit();show(V.lines.filter(l=>a.some(x=>x.id===l.id)),a[0].label+' '+a.length+'곳')}
      if(c){const [a,t]=sets.get(c.dataset.c),A=left(a),bad=A.filter(l=>l.c==='l'&&!lin(cur.u,l)).length;closeSheet();if(await ask(`${t} ${A.length}곳 체크`,bad?`인방 높이가 정해지지 않은 문이 ${bad}곳 있습니다. 그래도 모두 체크할까요?`:'모두 시공한 것으로 체크합니다.','체크')&&cur){const k=apply(A,1);if(status(cur.u).st!=='done'){toast(k+'곳을 체크했습니다',1500);vList()}}}}}

  function unitMenu(){const u=cur.u,s=status(u),I=M.U[u][3],D=M.K[pid(u)];
    const m=sheet(`<h2>${nm(u)} <span style="font-weight:500">${esc(M.U[u][1])}</span></h2><dl><dt>도면 적용 옵션</dt><dd>${esc(optText(u,trade==='cei'))}${Store.rec('opt|'+u).o&&Store.rec('opt|'+u).o[0]!==null?' (정정됨)':''}</dd><dt>계약 옵션 전체</dt><dd>${I.length?I.map(i=>esc(M.N[i])).join(', '):'없음'}</dd></dl>
      <div class="menu">${trade==='stl'?'<button data-a="lin">인방 높이표<small>이 세대의 문별 인방 높이를 봅니다.</small></button>':''}<button data-a="def">하자 접수·확인${Def.left(u).length?` (${Def.left(u).length}건)`:''}<small>이 세대의 하자를 사진과 함께 접수하고 처리합니다.</small></button><button data-a="memo">메모 남기기<small>도면과 현장이 다를 때 적어 두면 모두에게 보입니다.</small></button><button data-a="log">작업 기록 보기</button>${D.O.length?`<button data-a="raw">${cur.raw?'옵션 그림 다시 켜기':'기본형 도면으로 비교'}<small>그림만 바뀌고 체크 항목은 그대로입니다.</small></button>`:''}
      ${admin()?`<button data-a="prc">공정 상태 정하기<small>이 세대의 전 공정을 대기, 작업중, 완료로 바꿉니다.</small></button>${can('opt')==='n'?'':`<button data-a="opt">옵션 정정<small>옵션표와 실제가 다를 때 이 세대만 바꿉니다.</small></button>`}${can('line')==='n'?'':`<button data-a="edit">체크 항목 편집<small>${esc(lnm(M.U[u][0]))} 전체 세대에 적용됩니다.</small></button>`}${can('fin')!=='n'&&s.d?'<button data-a="all">체크 모두 지우기<small>도면 체크만 바뀝니다. 공정 완료는 따로 정합니다.</small></button>':''}${master()?'':'<p class="note">권한이 \'승인 필요\'인 것은 마스터관리자 승인 후 반영됩니다.</p>'}`:''}</div><div class="row"><button data-x>닫기</button></div>`);
    m.onclick=async e=>{if(e.target.closest('[data-x]'))return closeSheet();const b=e.target.closest('[data-a]');if(!b)return;const a=b.dataset.a;closeSheet();
      if(a==='raw'){cur.raw=!cur.raw;paintUnit();paintDoc()}
      if(a==='def')Def.unit(u);
      if(a==='prc')Proc.unit(u);
      if(a==='lin')linTable(u);
      if(a==='edit'){await toPlan();if(trade==='stl')await setView(1);cur.edit=true;cur.ed=new Map();cur.grp=null;paintTools();paintUnit();toast('뺄 항목을 누르세요. 다시 누르면 되돌아옵니다.',3500)}
      if(a==='memo'){const f=sheet(`<h2>${nm(u)} ${esc(TR(trade).name)} 메모</h2><textarea id="mm" rows="4" maxlength="300">${esc((Store.rec(UK(u)).memo||[''])[0])}</textarea><div class="row"><button data-n>취소</button><button class="pri" data-y>저장</button></div>`);$('[data-n]',f).onclick=closeSheet;$('[data-y]',f).onclick=()=>{Store.put(UK(u),'memo',$('#mm').value.trim());closeSheet()}}
      if(a==='log'){const R=Store.rec(UK(u)),by={};for(const l of lineset(u))if(l.on&&checked(R,l.id)){const e=R[l.id]&&(!R['*']||!R['*'][0]||R[l.id][1]>R['*'][1])?R[l.id]:R['*'];const z=by[e[2]]||(by[e[2]]={n:0,a:1e15,b:0});z.n++;z.a=Math.min(z.a,e[1]);z.b=Math.max(z.b,e[1])}
        const f=sheet(`<h2>${nm(u)} ${esc(TR(trade).name)} 기록</h2>${Object.keys(by).length?`<table><tr><th>작업자</th><th class="n">체크</th><th>처음</th><th>마지막</th></tr>${Object.entries(by).map(([n,z])=>`<tr><td>${esc(n)}</td><td class="n">${z.n}</td><td>${time(z.a)}</td><td>${time(z.b)}</td></tr>`).join('')}</table>`:'<p>아직 체크한 곳이 없습니다.</p>'}<div class="row"><button>닫기</button></div>`);$('.row button',f).onclick=closeSheet}
      if(a==='all'){const k=UK(u),R=Store.rec(k);await change(`${nm(u)} ${TR(trade).name} 체크 모두 지우기`,'이 세대의 체크가 모두 풀립니다.',[{k,i:'*',v:0},{k,i:'fin',v:0},...lineset(u).filter(l=>R[l.id]).map(l=>({k,i:l.id,v:0}))],'모두 풀기')}
      if(a==='opt')optEdit(u)}}
  async function editEnd(){const e=cur.ed,ln=M.U[cur.u][0];cur.edit=false;const ev=[...e].map(([i,v])=>({k:'line|'+trade+'|'+ln,i,v}));if(ev.length)await change(`${lnm(ln)} ${TR(trade).name} 체크 항목 편집`,`${ev.filter(x=>x.v==='x').length}곳을 빼고 ${ev.filter(x=>x.v!=='x').length}곳을 다시 넣습니다. 이 라인 전체 세대에 적용됩니다.`,ev);if(cur){cache.clear();paintTools();paintUnit()}}
  function optEdit(u){const c=combo(u).split('+'),t=M.L[M.U[u][0]].t,av=[...new Set(Object.values(M.L[M.U[u][0]].p).flatMap(p=>M.K[p].O))],S=['jm','bb','al','sb','kt','jd'].filter(k=>av.includes(k)),L=LV.filter(k=>av.includes(k)&&k[0]!=='K'),KI=['K1','K2'].filter(k=>av.includes(k));
    if(!av.length)return toast('이 세대는 옵션 상세가 없는 도면입니다');
    const f=sheet(`<h2>${nm(u)} 옵션 정정</h2><p>옵션표 원본: ${esc([M.U[u][2],M.U[u][4]].filter(Boolean).join('+').split('+').filter(Boolean).map(x=>M.optName[x]).join(', ')||'기본형')}</p><div class="opts">${S.map(k=>`<label><input type="checkbox" value="${k}" ${c.includes(k)?'checked':''}>${esc(M.optName[k])}</label>`).join('')}</div>${L.length?`<label for="lv">거실·주방 천장</label><select id="lv"><option value="">기본</option>${L.map(k=>`<option value="${k}" ${c.includes(k)?'selected':''}>${esc(M.optName[k])}</option>`).join('')}</select>`:''}${KI.length?`<label for="ki">프리미엄키친 아일랜드</label><select id="ki"><option value="">해당 없음</option>${KI.map(k=>`<option value="${k}" ${c.includes(k)?'selected':''}>${esc(M.optName[k])}</option>`).join('')}</select>`:''}<p class="err"></p><div class="row"><button data-n>취소</button><button data-o>원본대로</button><button class="pri" data-y>다음</button></div>`);
    const go=async v=>{closeSheet();if(await change(`${nm(u)} 옵션 정정`,v===null?'옵션표 원본으로 되돌립니다.':'도면 옵션을 '+(v?v.split('+').map(x=>M.optName[x]).join(', '):'기본형')+'(으)로 바꿉니다. 전 공종 도면과 체크 항목이 바뀝니다.',[{k:'opt|'+u,i:'o',v}])&&cur){paintUnit();paintDoc()}};$('[data-n]',f).onclick=closeSheet;$('[data-o]',f).onclick=()=>go(null);
    $('[data-y]',f).onclick=()=>{const v=S.filter(k=>$(`[value=${k}]`,f).checked);if(v.includes('jd')&&!v.includes('kt')){$('.err',f).textContent='주방장식장은 주방특화/프리미엄키친과 함께만 적용됩니다.';return}const lv=$('#lv')&&$('#lv').value,ki=$('#ki')&&$('#ki').value;if(KI.length&&PK.includes(lv)&&!ki){$('.err',f).textContent='프리미엄키친은 아일랜드 종류를 골라 주세요.';return}if(ki&&!PK.includes(lv)){$('.err',f).textContent='아일랜드는 프리미엄키친이 들어간 천장과 함께만 적용됩니다.';return}if(lv)v.push(lv);if(ki)v.push(ki);go(v.join('+'))}}
  function linTable(u){const L=lineset(u,'stl').filter(l=>l.c==='l');
    const s=sheet(`<h2>${nm(u)} 인방 높이</h2><p>허리먹(천장고에서 1,000 내린 먹) 위로 올리는 높이입니다.</p><table><tr><th>문</th><th class="n">폭</th><th class="n">허리먹 +</th><th></th></tr>${L.map((l,i)=>{const x=lin(u,l);return`<tr><td><button class="lk" data-w="${i}">${esc(l.label)}</button></td><td class="n">${len(l).toLocaleString()}</td><td class="n">${x?`<b>${Number(x.v).toLocaleString()}</b> <small>${x.s}</small>`:'<b class="bad">협의 필요</b>'}</td><td class="n">${admin()?`<button data-e="${i}">입력</button>`:''}</td></tr>`}).join('')}</table><div class="row"><button data-n>닫기</button></div>`);
    s.onclick=async e=>{if(e.target.closest('[data-n]'))return closeSheet();const w=e.target.closest('[data-w]'),b=e.target.closest('[data-e]');if(w){const l=L[w.dataset.w];closeSheet();await toPlan();await viewFor('l');paintUnit();show(V.lines.filter(q=>q.id===l.id),desc(l))}if(b)linEdit(u,L[b.dataset.e])}}
  function linEdit(u,l){const x=lin(u,l),ln=M.U[u][0];const f=sheet(`<h2>${esc(l.label)} 인방 높이</h2><p>폭 ${len(l).toLocaleString()} · 지금 값 ${x?'허리먹 +'+Number(x.v).toLocaleString()+' ('+x.s+')':'없음'}</p><label for="lv">허리먹 + (mm)</label><input id="lv" type="number" inputmode="numeric" min="0" max="2000" value="${x?x.v:''}"><label for="ls">적용 범위</label><select id="ls"><option value="all">현장 전체의 같은 문 (${esc(l.label)})</option><option value="${ln}">${esc(lnm(ln))} 전체의 이 문</option><option value="${u}">${nm(u)}의 이 문만</option></select><p class="err"></p><div class="row"><button data-n>취소</button><button class="pri" data-y>다음</button></div>`);
    $('[data-n]',f).onclick=closeSheet;$('[data-y]',f).onclick=async()=>{const v=$('#lv').value.trim(),sc=$('#ls').value;if(v!==''&&!(+v>0&&+v<=2000)){$('.err',f).textContent='1~2,000 사이 숫자로 적어 주세요. 비우면 값을 지웁니다.';return}closeSheet();await change(`${l.label} 인방 높이 ${v===''?'지우기':'허리먹 +'+v}`,`적용 범위: ${sc==='all'?'현장 전체의 같은 문':sc===u?nm(u)+'의 이 문':lnm(sc)+' 전체의 이 문'}`,[{k:'lin|'+sc,i:sc==='all'?l.label:l.id,v:v===''?'':+v}])}}

  /* ── 관리 ── */
  const bar=(a,b,n)=>`<span class="b"><i style="width:${a/n*100}%"></i><u style="width:${b/n*100}%"></u></span>`;
  /* 큰 메뉴 안의 작은 탭: [이름, 제목, 그리는 함수, 화면을 꽉 채우는지] */
  const TABS=()=>({proc:[['now','현황',aNow],['map','공정 골구도',Proc.page,1],['bulk','층 범위 입력',aBulk],['out','내보내기',aOut]],
    def:[['todo','처리할 하자',el=>Def.list(el,0),,Def.at(0).length],['wait','확인 대기',el=>Def.list(el,1),,Def.at(1).length],['past','지난 하자',el=>Def.list(el,2)],['dmap','하자 골구도',Def.map,1]]});
  /* 관리: 갈래별 목록에서 골라 들어간다 */
  const ADMIN=()=>[['사람과 권한',[['req','승인 요청','일반관리자가 올린 중대한 변경을 승인하거나 반려합니다',aReq,Store.rq],...(master()?[['usr','사용자','등록, 비밀번호, 개인별 권한, 삭제',aUsr],['perm','일반관리자 기본 권한','새로 등록할 때 받는 권한과 일괄 변경',aPerm]]:[['perm','내 권한','마스터관리자가 정한 내 권한을 봅니다',aPerm]])]],
    ['현장 기준',[['cfg','공정 설정','공정 추가, 순서, 색, 선행 공정',Proc.config],['var','변화층','층에 따라 시공이 달라지는 곳',aVar],['lin','인방 높이','문별 인방 높이',aLin]]],
    ...(can('data')==='y'&&Store.api?[['도면',[['data','도면 자료 올리기','새 도면으로 바꾸면 모든 기기에 반영됩니다',aUp]]]]:[])];
  let secTab={proc:'now',def:'todo'};
  function vSec(k){const T=TABS()[k];let t=T.find(x=>x[0]===secTab[k])||T[0];adTab=t[0];
    app.innerHTML=`<header class="hm">${nav(k)}<span class="sp"></span>${net()}${out()}</header><div class="trs" role="tablist">${T.map(([i,n,,,c])=>`<button role="tab" data-t="${i}" aria-selected="${i===t[0]}">${n}${c?` ${c}`:''}</button>`).join('')}</div>${t[3]?'<div class="ppage" id="ap"></div>':'<div class="scroll"><div class="pad" id="ap"></div></div>'}`;
    $('[data-net]').onclick=netInfo;document.querySelectorAll('.trs button').forEach(b=>b.onclick=()=>{secTab[k]=b.dataset.t;Proc.brush=null;vSec(k)});t[2]($('#ap'))}
  function vAdmin(id){const G=ADMIN();if(!id&&innerWidth>760)id=G[0][1][0][0];const t=G.flatMap(g=>g[1]).find(x=>x[0]===id);adTab=t?id:'menu';
    app.innerHTML=`<header class="hm">${nav('admin')}<span class="sp"></span>${net()}${out()}</header><div class="adm${t?' in':''}"><aside>${G.map(([g,L])=>`<h2>${g}</h2>${L.map(([i,n,d,,c])=>`<a href="#admin/${i}" ${i===id?'aria-current="page"':''}><b>${n}${c?` <em>${c}</em>`:''}</b><small>${d}</small></a>`).join('')}`).join('')}</aside><div class="scroll"><div class="pad">${t?'<a class="up" href="#admin">← 관리 목록</a>':''}<div id="ap">${t?'':'<p class="none">왼쪽에서 항목을 고르세요.</p>'}</div></div></div></div>`;
    $('[data-net]').onclick=netInfo;if(t)t[3]($('#ap'))}
  const dongs=()=>[...new Set(Object.keys(M.U).map(u=>u.split('-')[0]))],goBtns=el=>el.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>{const [t,u]=b.dataset.go.split('|');trade=t;location.hash='u-'+u});
  function aNow(el){const day=new Date();day.setHours(0,0,0,0);const by={},memos=[],ks=M.trades.map(t=>t.id);for(const k in Store.all()){const [t,u]=k.split('|');if(!ks.includes(t)||!M.U[u])continue;const R=Store.rec(k);if(R.memo&&R.memo[0])memos.push(k);for(const i in R)if(!['memo','*','fin'].includes(i)&&R[i][0]&&R[i][1]>=+day){const q=R[i][2]+'|'+t,z=by[q]||(by[q]={n:0,u:new Set()});z.n++;z.u.add(u)}}
    el.innerHTML=Proc.board()+`
      <h2 class="t">오늘 작업팀 체크</h2><div class="box">${Object.keys(by).length?`<table><tr><th>작업자</th><th>공종</th><th class="n">체크</th><th class="n">세대</th></tr>${Object.entries(by).sort((a,b)=>b[1].n-a[1].n).map(([q,z])=>`<tr><td>${esc(q.split('|')[0])}</td><td>${esc(TR(q.split('|')[1]).name)}</td><td class="n">${z.n}</td><td class="n">${z.u.size}</td></tr>`).join('')}</table>`:'오늘 체크한 기록이 없습니다.'}</div>
      ${memos.length?`<h2 class="t">현장 메모 ${memos.length}건</h2><div class="box"><table>${memos.map(k=>`<tr><td><button data-go="${esc(k)}">${nm(uid(k))}</button></td><td>${esc(TR(k.split('|')[0]).name)}</td><td>${esc(Store.rec(k).memo[0])}</td></tr>`).join('')}</table></div>`:''}`;goBtns(el);
    el.onclick=e=>{const b=e.target.closest('[data-rep]');if(b)Proc.reports({p:()=>b.dataset.rep,redo:()=>{}})}}
  async function aReq(el){el.innerHTML='<p>불러오는 중…</p>';let r;try{r=await Store.call('reqList')}catch(e){el.innerHTML=`<p>승인 목록은 통신이 될 때 볼 수 있습니다. (${esc(e.message)})</p>`;return}
    if(!el.isConnected)return;const w=r.reqs.filter(x=>x.st==='wait'),d=r.reqs.filter(x=>x.st!=='wait');
    const row=x=>`<div class="rq"><b>${esc(x.title)}</b><p>${esc(x.why)}</p><small>${esc(x.by)} · ${time(x.t)} · 변경 ${x.n}건${x.st!=='wait'?` · ${x.st==='ok'?'승인':'반려'} ${esc(x.act)} ${time(x.at)}${x.note?' · '+esc(x.note):''}`:''}</small>${x.st==='wait'&&master()?`<div class="row"><button data-no="${esc(x.id)}">반려</button><button class="pri" data-ok="${esc(x.id)}">승인</button></div>`:''}</div>`;
    el.innerHTML=`<h2 class="t">승인 대기 ${w.length}건</h2><div class="box">${w.map(row).join('')||'대기 중인 요청이 없습니다.'}</div>${master()?'':'<p class="note">승인은 마스터관리자만 할 수 있습니다.</p>'}${d.length?`<h2 class="t">처리된 요청</h2><div class="box">${d.map(row).join('')}</div>`:''}`;
    el.onclick=async e=>{const a=e.target.closest('[data-ok]'),b=e.target.closest('[data-no]');if(!a&&!b)return;let note='';if(b){note=await new Promise(z=>{const s=sheet('<h2>요청 반려</h2><label for="nt">반려 사유</label><input id="nt" maxlength="100"><div class="row"><button data-n>취소</button><button class="danger" data-y>반려</button></div>');$('[data-n]',s).onclick=()=>{closeSheet();z(null)};$('[data-y]',s).onclick=()=>{const v=$('#nt').value.trim();closeSheet();z(v)}});if(note===null)return}
      try{await Store.call('reqAct',{id:(a||b).dataset[a?'ok':'no'],ok:!!a,note});toast(a?'승인했습니다. 변경이 반영됩니다.':'반려했습니다');await Store.sync()}catch(x){toast(x.message)}if($('#ap'))aReq($('#ap'))}}
  function aVar(el){const R=rules();el.innerHTML=`<h2 class="t">변화층</h2><p>옆 라인이 먼저 끝나 없던 외벽이 생기는 층처럼, 기준층 도면과 시공이 달라지는 층입니다. 등록하면 해당 세대 도면 위에 안내가 뜨고 골구도에 표시됩니다.</p><div class="box">${R.map((r,i)=>`<div class="rq"><b>${esc(vText(r))} · ${esc(r.t)}</b><p>${esc(r.x)}</p><small>${r.tr&&r.tr.length?r.tr.map(t=>esc(TR(t).name)).join(', '):'전 공종'}${r.base?' · 주동평면도(A3-101~159) 기준 기본 등록':''}</small><div class="row"><button data-d="${i}">삭제</button><button data-e="${i}">수정</button></div></div>`).join('')||'등록된 변화층이 없습니다.'}</div><div class="row1"><button class="pri" data-e="new">변화층 추가</button></div>`;
    el.onclick=async e=>{const b=e.target.closest('[data-e]'),d=e.target.closest('[data-d]');if(d){const r=R[d.dataset.d];if(await change(`변화층 삭제: ${vText(r)}`,r.t+' 안내를 없앱니다.',[{k:'var|site',i:r.id,v:''}],'삭제'))aVar(el)}if(b)varEdit(b.dataset.e==='new'?null:R[b.dataset.e],()=>$('#ap')&&adTab==='var'&&aVar($('#ap')))}}
  function varEdit(r,done){const x=r||{id:'v'+Date.now().toString(36),d:0,l:[],a:'',b:'',t:'',x:'',tr:['ins']};
    const f=sheet(`<h2>변화층 ${r?'수정':'추가'}</h2><div class="g3"><div><label for="vd">동</label><select id="vd"><option value="0">전체</option>${dongs().map(d=>`<option ${+d===x.d?'selected':''}>${d}</option>`).join('')}</select></div><div><label for="va">시작 층</label><input id="va" type="number" inputmode="numeric" value="${x.a}"></div><div><label for="vb">끝 층</label><input id="vb" type="number" inputmode="numeric" value="${x.b}"></div></div>
      <label for="vl">호 라인 (비우면 전체)</label><input id="vl" value="${esc((x.l||[]).join(', '))}" placeholder="예: 1, 2, 5"><label for="vt">제목</label><input id="vt" maxlength="40" value="${esc(x.t)}" placeholder="예: 층고 3,000 구간"><label for="vx">달라지는 내용</label><textarea id="vx" rows="3" maxlength="300" placeholder="예: 측벽 단열 150T 상부 100 추가">${esc(x.x)}</textarea>
      <label>적용 공종</label><div class="opts2">${M.trades.map(t=>`<label><input type="checkbox" value="${t.id}" ${!x.tr||!x.tr.length||x.tr.includes(t.id)?'checked':''}>${esc(t.name)}</label>`).join('')}</div><p class="err"></p><div class="row"><button data-n>취소</button><button class="pri" data-y>다음</button></div>`);
    $('[data-n]',f).onclick=closeSheet;$('[data-y]',f).onclick=async()=>{const a=+$('#va').value,b=+($('#vb').value||a),t=$('#vt').value.trim(),q=$('#vx').value.trim(),tr=[...f.querySelectorAll('.opts2 input:checked')].map(i=>i.value);const er=$('.err',f);if(!a||b<a)return er.textContent='층 범위를 확인해 주세요';if(!t||!q)return er.textContent='제목과 달라지는 내용을 적어 주세요';if(!tr.length)return er.textContent='적용 공종을 하나 이상 고르세요';
      const n={d:+$('#vd').value,l:$('#vl').value.toUpperCase().split(/[^0-9PH]+/).filter(Boolean),a,b,t,x:q,tr};closeSheet();if(await change(`변화층 ${r?'수정':'추가'}: ${vText(n)}`,`${t}: ${q}`,[{k:'var|site',i:x.id,v:JSON.stringify(n)}]))done()}}
  function aLin(el){const A=new Map();for(const l in M.L){const p=M.L[l].p.stl;if(p)for(const [id,g,lb,kd] of M.K[p].I)if(id[0]==='l'){const z=A.get(lb)||A.set(lb,{kd,w:new Set()}).get(lb);z.w.add(Math.round(Math.hypot(g[0][2]-g[0][0],g[0][3]-g[0][1])/5)*5)}}
    const R=Store.rec('lin|all'),L=[...A].sort();
    el.innerHTML=`<h2 class="t">현장 공통 인방 높이</h2><p>허리먹(천장고에서 1,000 내린 먹) 위로 올리는 높이입니다. 분합창·터닝도어·방화문은 도면 값이고, 목문은 도면에 값이 없어 현장 협의 후 넣어야 합니다.</p><div class="box"><table><tr><th>문</th><th>개구 폭</th><th class="n">허리먹 +</th><th></th></tr>${L.map(([lb,z],i)=>{const r=R[lb]&&R[lb][0],v=r!==undefined&&r!==''&&r!==null?r:M.LH[z.kd];return`<tr><td>${esc(lb)}</td><td>${[...z.w].sort((a,b)=>a-b).slice(0,4).map(x=>x.toLocaleString()).join(', ')}${z.w.size>4?' 등':''}</td><td class="n">${v?`<b>${Number(v).toLocaleString()}</b>`:'<b class="bad">협의 필요</b>'}</td><td class="n"><button data-e="${i}">입력</button></td></tr>`}).join('')}</table></div><p class="note">특정 라인이나 세대만 다르면 그 세대의 철골 도면 메뉴에서 '인방 높이표'를 여세요.</p>`;
    el.onclick=e=>{const b=e.target.closest('[data-e]');if(!b)return;const [lb]=L[b.dataset.e],c=R[lb]&&R[lb][0];const f=sheet(`<h2>${esc(lb)}</h2><label for="lv">허리먹 + (mm)</label><input id="lv" type="number" inputmode="numeric" value="${c??''}"><p class="err"></p><div class="row"><button data-n>취소</button><button class="pri" data-y>다음</button></div>`);$('[data-n]',f).onclick=closeSheet;
      $('[data-y]',f).onclick=async()=>{const v=$('#lv').value.trim();if(v!==''&&!(+v>0&&+v<=2000)){$('.err',f).textContent='1~2,000 사이 숫자로 적어 주세요';return}closeSheet();if(await change(`${lb} 인방 높이 ${v===''?'지우기':'허리먹 +'+v}`,'현장 전체의 같은 문에 적용합니다.',[{k:'lin|all',i:lb,v:v===''?'':+v}])&&adTab==='lin'&&$('#ap'))aLin($('#ap'))}}}
  function aBulk(el){const ds=dongs();el.innerHTML=`<h2 class="t">층 범위로 공정 입력</h2><div class="box"><p style="margin:0">골구도에서 끌어 칠하는 대신 층 번호로 한 번에 넣습니다.</p><div class="g3"><div><label for="bt">공정</label><select id="bt">${Proc.procs().map(t=>`<option value="${t.id}" ${t.id===trade?'selected':''}>${esc(t.n)}</option>`).join('')}</select></div><div><label for="bs">상태</label><select id="bs"><option value="2">완료</option><option value="1">작업중</option><option value="0">대기</option></select></div><div><label for="by">날짜</label><select id="by"><option value="">날짜 모름</option><option value="t">오늘</option></select></div></div><div class="g3"><div><label for="bd">동</label><select id="bd">${ds.map(d=>`<option>${d}</option>`).join('')}</select></div><div><label for="b1">시작 층</label><input id="b1" type="number" inputmode="numeric" min="1"></div><div><label for="b2">끝 층</label><input id="b2" type="number" inputmode="numeric" min="1"></div></div><button class="pri" id="bg" style="margin-top:12px">입력</button></div>`;
    $('#bg').onclick=async()=>{const d=$('#bd').value,a=+$('#b1').value,b=+$('#b2').value;if(!a||!b||a>b)return toast('층 범위를 확인해 주세요');const us=unitsOf(d).filter(u=>fl(u)>=a&&fl(u)<=b);if(!us.length)return toast('그 층에 세대가 없습니다');await Proc.setAt(us,$('#bt').value,+$('#bs').value,$('#by').value==='t'?null:'')};}
  function aOut(el){el.innerHTML=`<h2 class="t">엑셀로 내보내기</h2><div class="box"><p style="margin:0 0 10px">세대별 공정 상태와 날짜, 작업팀 체크율을 표로 복사해 엑셀에 바로 붙여넣습니다.</p><button id="cp">표 복사</button></div>`;
    $('#cp').onclick=async()=>{const S=['','작업중','완료'],P=Proc.procs(),t=['동\t호\t타입\t도면 옵션\t'+P.map(p=>p.n+'\t'+p.n+' 날짜').join('\t')+'\t'+M.trades.map(t=>t.name+' 체크').join('\t'),...Object.keys(M.U).map(u=>{const [d,h]=u.split('-');return[d,h,M.U[u][1],optText(u),...P.flatMap(p=>{const q=Proc.st(u,p.id);return[S[q.s],q.d?q.d.replace(/(....)(..)(..)/,'$1-$2-$3'):'']}),...M.trades.map(t=>{const s=status(u,t.id);return s.d?Math.floor(s.d/s.n*100)+'%':''})].join('\t')})].join('\n');try{await navigator.clipboard.writeText(t);toast('복사했습니다. 엑셀에 붙여넣으세요.')}catch(e){toast('이 브라우저에서는 복사할 수 없습니다')}}}
  /* 도면 자료 올리기 (마스터): 도면 파일을 먼저 보내고 meta.json 을 마지막에 보내 한꺼번에 바뀌게 한다 */
  const upSent=new Set();
  function aUp(el){el.innerHTML=`<h2 class="t">도면 자료 올리기</h2><div class="box"><p style="margin:0">${M?`지금 자료: ${esc(M.rev)}. `:'아직 올린 도면이 없습니다. '}'3_도면자료' 폴더의 파일을 모두 고르세요. 바뀐 파일만 올라가고, 다 올라가면 통신이 되는 기기부터 저절로 새 도면을 받습니다.</p><label for="uf">도면 파일 (.json)</label><input id="uf" type="file" accept=".json,application/json" multiple><p id="us" role="status"></p></div>`;
    $('#uf').onchange=async e=>{const inp=e.target,fs=[...inp.files],say=(t,bad)=>{const s=$('#us');if(s){s.textContent=t;s.className=bad?'err':''}};if(!fs.length)return;inp.disabled=true;
      try{const mf=fs.find(f=>f.name==='meta.json'),meta=mf?JSON.parse(await mf.text()):null,cur=await Store.call('meta').then(r=>r.meta,()=>null),names=new Set((await Store.call('dataList')).names),same=i=>names.has(i+'.json')&&cur&&meta&&cur.K[i]&&cur.K[i].v===meta.K[i].v;
        const P=fs.filter(f=>f!==mf&&/^[a-z]{3}-[A-Z0-9]{2,6}-\d\.json$/.test(f.name)).filter(f=>!(meta&&(!meta.K[f.name.slice(0,-5)]||same(f.name.slice(0,-5)))));
        if(!mf&&!P.length)throw new Error('도면 자료 파일이 아닙니다');
        if(meta){const got=new Set(P.map(f=>f.name.slice(0,-5))),no=Object.keys(meta.K).filter(i=>!got.has(i)&&!same(i)&&!upSent.has(i+meta.K[i].v)&&!(upSent.has(i)&&names.has(i+'.json')));if(no.length)throw new Error(`도면 파일 ${no.length}개가 빠졌습니다 (${no.slice(0,3).join(', ')}${no.length>3?' 등':''}). 폴더의 파일을 모두 골라 주세요.`)}
        let n=0;const q=[...P],one=async()=>{while(q.length){const f=q.shift(),t=await f.text();for(let k=0;;k++)try{await Store.call('dataPut',{name:f.name,text:t});break}catch(x){if(k>=2){q.length=0;throw x}await new Promise(r=>setTimeout(r,1500))}upSent.add(f.name.slice(0,-5));n++;say(`올리는 중 ${n} / ${P.length}`)}};
        say(`올리는 중 0 / ${P.length}`);await Promise.all([one(),one(),one()]);
        if(mf){await Store.call('dataPut',{name:'meta.json',text:await mf.text()});upSent.clear();const first=!M;await loadMeta(true);if(first){toast('도면을 올렸습니다',3000);render()}else say(`올렸습니다. 새 자료: ${M.rev} (바뀐 도면 ${P.length}장)`);fill()}
        else say(`도면 ${P.length}장을 올렸습니다. meta.json까지 올려야 적용됩니다.`)
      }catch(x){say(x.message,true)}inp.disabled=false;inp.value=''}}
  const PT={y:'바로 가능',r:'승인 필요',n:'불가'};
  const permRows=(P,edit)=>PERM.map(([id,n,d])=>`<div class="pm"><div><b>${n}</b><small>${d}</small></div>${edit?`<span class="sg" data-pm="${id}">${(TWO.includes(id)?['y','n']:['y','r','n']).map(v=>`<button data-v="${v}" aria-pressed="${P[id]===v}">${PT[v]}</button>`).join('')}</span>`:`<b class="pv ${P[id]}">${PT[P[id]]}</b>`}</div>`).join('');
  const permTap=(root,P)=>e=>{const b=e.target.closest('[data-v]');if(!b)return false;const g=b.closest('[data-pm]');P[g.dataset.pm]=b.dataset.v;g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));return true};
  async function aPerm(el){if(!master()){el.innerHTML=`<h2 class="t">내 권한</h2><p>마스터관리자가 정한 내 권한입니다.</p><div class="box">${permRows(perms())}</div><p class="note">도면 보기, 체크, 메모, 하자 접수와 처리 완료 요청은 모든 사용자가 할 수 있습니다.</p>`;return}
    const P=permDef(),was=JSON.stringify(P);
    el.innerHTML=`<h2 class="t">일반관리자 기본 권한</h2><p>일반관리자를 새로 등록하면 이 권한을 받습니다. 이미 등록한 사람은 그대로이고, 사람마다 다르게 하려면 <a href="#admin/usr">사용자</a>에서 바꾸세요.</p><div class="box">${permRows(P,1)}</div><div class="row1 two"><button data-def>처음 설정으로</button><button class="pri" data-sv disabled>기본 권한 저장</button></div>
      <h2 class="t">지금 일반관리자 한꺼번에 바꾸기</h2><div class="box"><p style="margin:0 0 10px">위 표의 권한을 지금 등록된 일반관리자 모두에게 적용합니다. 따로 정해 둔 개인별 권한도 덮어씁니다.</p><button data-all>모든 일반관리자에게 적용</button></div>
      <p class="note">사용자 등록·삭제, 비밀번호 변경, 요청 승인, 권한 설정은 마스터관리자만 할 수 있습니다.</p>`;
    const tap=permTap(el,P),dirty=()=>$('[data-sv]',el).disabled=JSON.stringify(P)===was;
    el.onclick=async e=>{if(tap(e))return dirty();if(e.target.closest('[data-def]')){PERM.forEach(p=>P[p[0]]=p[3]);$('.box',el).innerHTML=permRows(P,1);return dirty()}
      const save=()=>{if(JSON.stringify(P)!==was)Store.put('cfg|site','perm',JSON.stringify(P))};
      if(e.target.closest('[data-sv]')){save();toast('기본 권한을 저장했습니다');return aPerm(el)}
      if(e.target.closest('[data-all]')){let U;try{U=(await Store.call('users')).users.filter(u=>u.role==='admin')}catch(x){return toast(x.message)}if(!U.length)return toast('등록된 일반관리자가 없습니다');
        if(!await ask(`일반관리자 ${U.length}명 일괄 변경`,`${U.map(u=>u.name).join(', ')} 의 권한을 위 표와 똑같이 바꿉니다.`,'적용'))return;try{save();await Store.call('userPerm',{perm:P});toast(`${U.length}명에게 적용했습니다`);aPerm(el)}catch(x){toast(x.message)}}}}
  async function aUsr(el){el.innerHTML='<p>불러오는 중…</p>';let r;try{r=await Store.call('users')}catch(e){el.innerHTML=`<p>사용자 목록은 통신이 될 때 볼 수 있습니다. (${esc(e.message)})</p>`;return}if(!el.isConnected)return;
    const D=JSON.stringify(permDef()),R=['master','admin','worker'],U=r.users.sort((a,b)=>R.indexOf(a.role)-R.indexOf(b.role)||a.name.localeCompare(b.name));
    el.innerHTML=`<h2 class="t">사용자 ${U.length}명</h2><p>비밀번호와 권한은 마스터관리자만 바꿀 수 있습니다.</p><div class="row1" style="margin:0 0 12px"><button class="pri" data-e="new">사용자 추가</button></div><div class="box ul">${U.map((x,i)=>`<div class="ur"><div><b>${esc(x.name)}</b>${x.on?'':' <span class="nok">중지</span>'}<small>${RN[x.role]}${x.role==='admin'?JSON.stringify(permFix(x.perm,permDef()))===D?' · 기본 권한':' · 개인별 권한':''}</small></div><span>${x.role==='admin'?`<button data-p="${i}">권한</button>`:''}<button data-e="${i}">수정</button><button class="danger" data-d="${i}" ${x.name===Store.sess.name?'disabled':''}>삭제</button></span></div>`).join('')}</div>${Store.api?'':'<p class="note">체험 모드의 작업자는 비밀번호 없이 이름만 적고 들어갑니다.</p>'}`;
    const redo=()=>$('#ap')&&adTab==='usr'&&aUsr($('#ap'));
    el.onclick=async e=>{const b=e.target.closest('[data-e]'),d=e.target.closest('[data-d]'),p=e.target.closest('[data-p]');
      if(d){const x=U[d.dataset.d];if(!await ask(`${x.name} 삭제`,'이 이름으로 더는 들어올 수 없고, 그 기기에 저장된 도면도 다음에 연결될 때 지워집니다. 지금까지 체크한 기록은 남습니다.','삭제',true))return;try{await Store.call('userDel',{name:x.name});toast(`${x.name} 사용자를 삭제했습니다`)}catch(z){toast(z.message,3000)}return redo()}
      if(p)return permEdit(U[p.dataset.p],redo);
      if(!b)return;const nw=b.dataset.e==='new',x=nw?{name:'',role:'worker',on:true}:U[b.dataset.e];
      const f=sheet(`<h2>${nw?'사용자 추가':esc(x.name)}</h2><label for="un">이름</label><input id="un" value="${esc(x.name)}" ${nw?'':'readonly'} maxlength="20"><label for="ur">구분</label><select id="ur">${['worker','admin','master'].map(k=>`<option value="${k}" ${k===x.role?'selected':''}>${RN[k]}</option>`).join('')}</select><p class="note" id="urn"></p><label for="up">비밀번호 (영문·숫자·기호 4~20자)${nw?'':' · 바꿀 때만 입력'}</label><input id="up" type="password" autocapitalize="off" autocomplete="new-password" maxlength="20"><div class="opts"><label><input type="checkbox" id="uo" ${x.on?'checked':''}>사용 중</label></div><p class="err"></p><div class="row"><button data-n>취소</button><button class="pri" data-y>저장</button></div>`);
      const nt=()=>$('#urn').textContent=$('#ur').value==='admin'&&x.role!=='admin'?'기본 권한으로 등록됩니다. 저장한 뒤 목록의 \'권한\'에서 이 사람만 다르게 바꿀 수 있습니다.':'';$('#ur').onchange=nt;nt();
      $('[data-n]',f).onclick=closeSheet;$('[data-y]',f).onclick=async()=>{const y=$('[data-y]',f);y.disabled=true;try{await Store.call('userSave',{user:{name:$('#un').value.trim(),role:$('#ur').value,on:$('#uo').checked,pin:$('#up').value,isNew:nw}});closeSheet();toast('저장했습니다');redo()}catch(z){$('.err',f).textContent=z.message;y.disabled=false}}}}
  function permEdit(x,done){const P=permFix(x.perm,permDef()),f=sheet(`<h2>${esc(x.name)} 권한</h2><p>이 사람에게만 적용됩니다.</p><div class="pl">${permRows(P,1)}</div><p class="err"></p><div class="row"><button data-b>기본 권한으로</button><button data-n>취소</button><button class="pri" data-y>저장</button></div>`),tap=permTap(f,P);
    f.onclick=async e=>{if(tap(e))return;if(e.target.closest('[data-n]'))return closeSheet();if(e.target.closest('[data-b]')){Object.assign(P,permDef());$('.pl',f).innerHTML=permRows(P,1);return}const y=e.target.closest('[data-y]');if(y){y.disabled=true;try{await Store.call('userPerm',{names:[x.name],perm:P});closeSheet();toast(`${x.name} 권한을 저장했습니다`);done()}catch(z){$('.err',f).textContent=z.message;y.disabled=false}}}}

  let from='';const back=()=>{location.hash=from};
  function render(){closeSheet();if(Proc)Proc.brush=null;if(V){V.destroy();V=null}if(!Store.sess){cur=null;return vLogin()}if(!M){if(Store.api&&master()){app.innerHTML='<div class="scroll"><div class="pad" id="ap"></div></div>';return aUp($('#ap'))}app.innerHTML='<p class="boot">도면 자료가 없습니다. 통신이 되는 곳에서 다시 열어 주세요.</p>';return}
    const h=location.hash.slice(1);if(!/^u-/.test(h))from=h;const ad=h.match(/^admin(?:\/(\w+))?$/);if(ad&&admin()){cur=null;return vAdmin(ad[1])}if(h==='proc'&&admin()||h==='def'){cur=null;return vSec(h)}const m=h.match(/^u-(\d+-\d+)$/);if(m&&M.U[m[1]]){if(dong!=='all')dong=m[1].split('-')[0];return vUnit(m[1])}cur=null;vHome()}
  let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(()=>{if($('.hbox'))paintGrid();else if($('.ppage'))(adTab==='dmap'?Def.map:Proc.page)($('#ap'))},200)});
  let rt;Store.on(k=>{if(!k||/^line\|/.test(k))cache.clear();if(!k||/^def\|/.test(k))Def.drop();paintNet();if(M&&Store.sess)paintNav();if(!M||!Store.sess)return;
    if(cur&&V&&!V.swiping&&!cur.edit&&pid(cur.u)){if(!k||k.endsWith('|'+cur.u)||/^(line|lin|var|def)/.test(k)){const a=active(cur.u).join();paintUnit();if(cur.ac!==undefined&&cur.ac!==a)paintDoc();cur.ac=a}}
    else{clearTimeout(rt);rt=setTimeout(repaint,60)}});
  let lastPerm,lastDef='';
  // 끌어서 칠하는 중에는 화면을 다시 그리지 않는다
  const DT={todo:0,wait:1,past:2};
  function repaint(){if(cur)return;if(adTab in DT||adTab==='dmap')for(const [i,n,,,c] of TABS().def){const b=$(`.trs [data-t=${i}]`);if(b)b.textContent=n+(c?' '+c:'')}if(Proc.dragging()){rt=setTimeout(repaint,300);return}const q=JSON.stringify(perms()),ch=lastPerm!==undefined&&lastPerm!==q;lastPerm=q;if(ch&&!master()&&$('#sheet').hidden)return render();if($('.hbox'))paintGrid();else if($('.ppage'))(adTab==='dmap'?Def.map:Proc.page)($('#ap'));else if(adTab in DT&&$('#sheet').hidden&&document.activeElement!==$('#dq')){const h=JSON.stringify(Def.all());if(h!==lastDef){lastDef=h;const s=$('.scroll'),y=s.scrollTop;Def.list($('#ap'),DT[adTab]);s.scrollTop=y}}else if(adTab==='now'&&$('#ap')){const s=$('.scroll'),y=s.scrollTop;aNow($('#ap'));s.scrollTop=y}}
  Proc=window.Proc({esc,dongs:()=>dongs(),unitsOf,fl,nm,M:()=>M,TR,work:status,std,rules,isPH,master,can,change,toast,sheet,closeSheet,time,open:u=>{if(location.hash==='#u-'+u)return;location.hash='u-'+u}});
  Def=window.Defect({esc,dongs:()=>dongs(),unitsOf,nm,M:()=>M,admin,can,ask,toast,sheet,closeSheet,time,trade:()=>trade,procs:()=>Proc.procs(),frame:(...a)=>Proc.frame(...a),zoomBtns:r=>Proc.zoomBtns(r),redraw:()=>{lastDef='';clearTimeout(rt);rt=setTimeout(repaint,30)},openAt:(u,p)=>{if(TR(p)){trade=p;Store.set('trade',p)}if(location.hash==='#u-'+u)return vUnit(u);location.hash='u-'+u}});
  async function boot(){await Store.init();dong=await Store.get('dong')||'101';trade=await Store.get('trade')||'muk';Def.load(await Store.get('defView'));
    if(!Store.api||Store.sess)try{await loadMeta()}catch(e){if(e.code==='auth')await Store.logout();else if(!Store.api){app.innerHTML=`<p class="boot">${esc(e.message)}</p>`;return}}
    if(M&&!TR(trade))trade=M.trades[0].id;
    addEventListener('hashchange',render);render();Store.sync();fill();addEventListener('online',fill);setInterval(()=>{if(DL.err&&!document.hidden)fill()},45000);
    if('serviceWorker'in navigator&&/^https?:$/.test(location.protocol)&&!window.MUK_NOSW)swStart()}
  /* 앱 화면이 새로 올라오면 통신이 될 때 받아 두고, 입력 중이 아닐 때 새 화면으로 바꾼다 */
  function swStart(){const sw=navigator.serviceWorker,had=!!sw.controller;let going=false;
    sw.register('sw.js',{updateViaCache:'none'}).then(g=>{const up=()=>navigator.onLine!==false&&g.update().catch(()=>{});setInterval(up,6e5);document.addEventListener('visibilitychange',()=>document.hidden||up());addEventListener('online',up)}).catch(()=>{});
    sw.addEventListener('controllerchange',()=>{if(!had||going)return;going=true;const go=()=>{const a=document.activeElement;if(!$('#sheet').hidden||Proc.dragging()||DL.on||(a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName)&&a.value))return setTimeout(go,3000);location.reload()};go()})}
  return{boot,get Proc(){return Proc},get Def(){return Def},summary,checkMeta,status,combo,lineset,active,rules,vars,lin,get M(){return M},get V(){return V},get cur(){return cur},set trade(t){trade=t},get trade(){return trade}};
})();
window.App=App;App.boot();
