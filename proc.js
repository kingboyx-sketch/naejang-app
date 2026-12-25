/* 공정관리: 관리자가 정하는 공식 상태와 골구도
 *   기록  k = "prg|ins-103"  i = "1503"  v = "상태|날짜|시작일"  (1 작업중, 2 완료, 빈 값 대기 / 날짜 YYYYMMDD, 비우면 모름)
 *         k = "cfg|site"     i = "proc"  v = 공정 목록 JSON
 * 작업자의 도면 체크는 스스로 빠진 곳을 찾는 용도이고, 공정 완료는 여기 기록만 센다. */
window.Proc=C=>{
  const $=(s,r=document)=>r.querySelector(s),esc=C.esc;
  const PAL=['#257de0','#f47230','#00b894','#f2a600','#ee7fac','#008a17','#6a4ce2','#ec4647','#0e3d7e','#8a5a00','#7d1f4d','#4b5563'];
  const DEF=[{id:'win',n:'외부창호',c:PAL[7],pre:[]},{id:'muk',n:'먹메김',c:PAL[5],pre:[]},{id:'ins',n:'단열',c:PAL[0],pre:['win']},{id:'stl',n:'경량틀(철골)',c:PAL[1],pre:['muk','ins']},{id:'brd',n:'경량석고',c:PAL[2],pre:['stl']},{id:'bat',n:'1차 방통',c:PAL[3],pre:[]},{id:'hap',n:'합지석고·복합단열',c:PAL[4],pre:['bat']},{id:'cei',n:'천장',c:PAL[6],pre:['hap']}];
  const ST=['대기','작업중','완료'],TO=['대기로','작업중으로','완료로'];
  const procs=()=>{const r=Store.rec('cfg|site').proc;if(r&&r[0])try{const a=JSON.parse(r[0]);if(a.length)return a}catch(e){}return DEF};
  const P=id=>procs().find(p=>p.id===id)||{id,n:id,c:'#666',pre:[]};
  const key=(p,d)=>'prg|'+p+'-'+d,raw=(u,p)=>{const [d,h]=u.split('-');return Store.rec(key(p,d))[h]};
  const st=(u,p)=>{const e=raw(u,p);if(!e||!e[0])return{s:0,d:'',b:''};const a=String(e[0]).split('|');return{s:+a[0]||0,d:a[1]||'',b:a[2]||'',t:e[1],u:e[2]}};
  const used=p=>C.dongs().some(d=>{const R=Store.rec(key(p,d));for(const i in R)if(R[i][0])return true;return false});
  const ymd=(t=new Date())=>{const d=new Date(t);return''+d.getFullYear()+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')};
  const md=s=>s?`${+s.slice(4,6)}/${+s.slice(6)}`:'날짜 모름';
  const preOf=p=>P(p).pre.filter(q=>procs().some(x=>x.id===q));
  const blockers=(u,p,U)=>preOf(p).filter(q=>(U?U[q]:used(q))&&st(u,q).s!==2);
  const usedMap=()=>Object.fromEntries(procs().map(p=>[p.id,used(p.id)]));

  /* 세대 목록 → "101동 1~3호 12~14F" */
  function ranges(us){const D={};for(const u of us){const [d,h]=u.split('-'),l=h%100;((D[d]||(D[d]={}))[l]||(D[d][l]=[])).push(C.fl(u))}
    const run=a=>{a=[...new Set(a)].sort((x,y)=>x-y);const r=[];for(const v of a){const e=r[r.length-1];e&&e[1]===v-1?e[1]=v:r.push([v,v])}return r.map(([x,y])=>x===y?''+x:x+'~'+y).join(', ')};
    return Object.keys(D).sort().map(d=>{const G={};for(const l in D[d]){const k=run(D[d][l]);(G[k]||(G[k]=[])).push(+l)}return`${d}동 `+Object.entries(G).map(([k,l])=>`${run(l)}호 ${k}층`).join(' / ')})}

  /* ── 입력 ── */
  const B={brush:null,date:null,undo:[]}; // date: null 오늘, '' 모름
  const dateNow=()=>B.date===null?ymd():B.date;
  async function set(us,p,s,quiet){const lv=C.can('prog');if(lv==='n')return C.toast('공정 상태를 입력할 권한이 없습니다');const me=Store.sess.name,now=Date.now(),dt=dateNow(),ev=[],hold=[],prev=[];
    for(const u of us){const o=st(u,p),[d,h]=u.split('-');if(o.s===s)continue;const e={k:key(p,d),i:h,v:s===0?'':s===1?'1|'+dt:'2|'+dt+'|'+(o.s===1?o.d:o.b)};
      if(o.s===2&&s<2&&C.can('undo')!=='y'&&!(o.u===me&&now-o.t<6e5))hold.push(e);else{const r=raw(u,p);prev.push({k:e.k,i:h,v:r?r[0]:''});ev.push(e)}}
    if(lv==='r'&&ev.length){await C.change(`${P(p).n} ${ev.length}세대 ${TO[s]} 변경`,ranges(ev.map(e=>e.k.split('-')[1]+'-'+e.i)).join(', '),ev.splice(0),'반영','prog');if(!hold.length)return;quiet=true}
    if(ev.length){B.undo.push(prev);if(B.undo.length>30)B.undo.shift();Store.putMany(ev)}
    const U=usedMap(),bad=s?us.filter(u=>blockers(u,p,U).length):[];
    if(!quiet&&ev.length)C.toast(`${P(p).n} ${ev.length}세대 ${ST[s]}${bad.length?` · 선행 공정이 안 끝난 세대 ${bad.length}곳 포함`:''}`,bad.length?3800:1800);
    if(!ev.length&&!hold.length&&!quiet)C.toast('바뀐 세대가 없습니다',1200);
    if(hold.length)await C.change(`${P(p).n} 완료 되돌리기 ${hold.length}세대`,`${ranges(hold.map(e=>e.k.split('-')[1]+'-'+e.i)).join(', ')} 의 완료를 ${TO[s]} 바꿉니다.`,hold,'반영','undo')}
  async function setAt(us,p,s,date){const d=B.date;B.date=date;try{await set(us,p,s)}finally{B.date=d}}
  function undo(){const x=B.undo.pop();if(!x)return C.toast('되돌릴 입력이 없습니다');Store.putMany(x);C.toast(x.length+'세대를 되돌렸습니다')}

  /* ── 골구도 ── */
  let Z={fit:false,z:1};Store.get&&Store.get('zoom').then(z=>{if(z)Z=z}).catch(()=>{});
  const tint=(p,s)=>s===2?`linear-gradient(${p.c},${p.c})`:`repeating-linear-gradient(135deg,${p.c} 0 2px,#fff 2px 5px)`;
  /* 겹친 공정 수에 맞춰 칸을 나눈다 */
  function slots(n,tall){const rows=n>=4&&tall?2:1,a=Math.ceil(n/rows),r=[];for(let i=0;i<n;i++){const top=i<a,c=top?a:n-a;r.push({x:(top?i:i-a)/c,w:1/c,y:top?0:.5,h:rows===2?.5:1})}return r}
  const bg=(ps,ss,sl)=>{const L=[];ps.forEach((p,i)=>{if(!ss[i])return;const q=sl[i],px=q.w===1?0:q.x/(1-q.w)*100,py=q.h===1?0:q.y/(1-q.h)*100;L.push(`${tint(p,ss[i])} ${px}% ${py}%/${q.w*100+.5}% ${q.h*100}% no-repeat`)});return L.length?L.join(',')+',#fff':'#fff'};
  function frame(box,o){ // o:{ds,mode,p,ps,per,work,tap}
    const ds=o.ds,all=ds.length>1,us=ds.flatMap(C.unitsOf),hi=Math.max(...us.map(C.fl)),lo=Math.min(...us.map(C.fl)),rows=hi-lo+1,nc=ds.map(d=>Math.max(...C.unitsOf(d).map(u=>u.split('-')[1]%100))),N=nc.reduce((a,b)=>a+b);
    // 동마다 판을 나누고, 5층마다 틈을 둔다
    const g5=f=>Math.ceil(f/5),ng=g5(hi)-g5(lo),W=box.clientWidth,Hh=box.clientHeight,ax=26,tight=all&&Z.fit,gap=all?(tight?(W<600?7:14):28):0,hd=all?(tight?40:54):24,gy=tight?(Hh<600?2:4):all?6:8,aw=W-ax-gap*ds.length-6,ah=Hh-hd-10-ng*gy;let cw=aw/N,ch=ah/rows;
    if(all){if(!Z.fit){cw=Math.max(31,cw)*Z.z;ch=Math.max(16,ch)*Z.z}cw=Math.min(cw,74*Z.z);ch=Math.min(ch,34*Z.z);cw=Math.max(4,cw);ch=Math.max(5,ch)}else{cw=Math.min(170,cw);ch=Math.max(32,Math.min(44,ch))}
    const fs=Math.min(all?15*Z.z:16,ch*.76,(cw-4)/2.45),num=fs>=7,X=[];let x=4;ds.forEach((d,k)=>{X.push(x);x+=nc[k]*cw+gap});const tw=x+4,Y=f=>(hi-f)*ch+(g5(hi)-g5(f))*gy+4,th=Y(lo)+ch+6;
    const U=usedMap(),vr=o.mode==='one'?C.rules().filter(r=>!r.tr||!r.tr.length||r.tr.includes(o.p)):[],sl=o.ps?slots(o.ps.length,ch>=11):null,cells=[];let h='';
    const cnt={};
    ds.forEach((d,k)=>{for(const u of C.unitsOf(d)){const no=+u.split('-')[1],f=C.fl(u),i=no%100,ph=C.isPH(u),c={u,x:X[k]+(i-1)*cw,y:Y(f),w:cw*(ph?2:1)-(cw<14?1:2),h:ch-(ch<9?1:2)};let b='#fff',cl='',sub='',ttl=C.nm(u);
      if(o.mode==='def'){const n=o.n[u]||0;cl=n?o.cls(u,n):'';b='';sub=n?`${o.lb} ${n}건`:'';ttl+=n?` ${o.lb} ${n}건`:''}
      else if(o.mode==='over'){const ss=o.ps.map(p=>st(u,p.id).s);b=bg(o.ps,ss,sl);ttl+=o.ps.map((p,j)=>` · ${p.n} ${ST[ss[j]]}`).join('')}
      else if(o.mode==='period'){const ss=o.ps.map(p=>{const q=st(u,p.id);return q.s===2&&q.d&&q.d>=o.per[0]&&q.d<=o.per[1]?2:0});b=bg(o.ps,ss,sl);if(!ss.some(Boolean)&&o.ps.some(p=>st(u,p.id).s===2))b='#dfe3e7'}
      else{const q=st(u,o.p);cl=q.s===2?'done':q.s===1?'ing':'';if(q.s===2)ttl+=` 완료 ${md(q.d)}`;else ttl+=' '+ST[q.s];
        if(o.mode==='ready'){const bl=blockers(u,o.p,U);if(q.s===0)cl=bl.length?'blk':'rdy';else if(bl.length)cl+=' iss';if(bl.length)ttl+=' · 선행 미완료: '+bl.map(z=>P(z).n).join(', ')}
        else{b='';const l=(C.M().U[u][0]+'').split('-')[1];if(vr.some(r=>(!r.d||r.d===+d)&&f>=r.a&&f<=r.b&&(!r.l||!r.l.length||r.l.includes(l))))cl+=' vc'}
        b=''}
      let wk='';if(o.work){const w=C.work(u,o.p);if(w.d){wk=`<i class="wk${w.d===w.n?' full':''}" style="width:${w.d/w.n*100}%"></i>`;sub=w.d===w.n?'체크 완료':`${w.d}/${w.n}`;ttl+=` · 작업팀 체크 ${w.d}/${w.n}`}
        if(!all&&C.std(u).length)wk+='<i class="op"></i>'}
      if(o.mode==='def'&&o.n[u]&&cw<92&&cw>=44)wk=`<i class="dn">${o.n[u]}</i>`;
      cells.push(c);h+=`<b data-c="${cells.length-1}" class="${cl}" title="${esc(ttl)}" style="left:${c.x.toFixed(1)}px;top:${c.y.toFixed(1)}px;width:${c.w.toFixed(1)}px;height:${c.h.toFixed(1)}px;${b?'background:'+b:''}">${num?`<span>${no}</span>`:''}${sub&&cw>=92?`<small>${sub}</small>`:''}${wk}</b>`}});
    const keep=[box.scrollLeft,box.scrollTop];
    box.innerHTML=`<div class="fr${B.brush!==null&&o.paint?' pt':''}" style="width:${ax+tw}px;--fs:${fs}px"><div class="fh" style="height:${hd}px"><span class="co" style="width:${ax}px;height:${hd}px"></span>${ds.map((d,k)=>`<div style="left:${ax+X[k]-4}px;width:${nc[k]*cw+7}px">${all?`<button data-dg="${d}">${d}${cw*nc[k]>70?'동':''}</button>`:''}<p style="padding-left:4px">${Array.from({length:nc[k]},(_,i)=>`<span data-ln="${d}|${i+1}" style="width:${cw}px">${i+1}${cw>=24?'호':''}${cw>=(all?26:70)?`${all?'':' '}<small${all?' class="ty"':''}>${(C.M().L[d+'-'+(i+1)]||{}).t||''}</small>`:''}</span>`).join('')}</p></div>`).join('')}</div>
      <div class="fb"><div class="ax" style="width:${ax}px;height:${th}px">${Array.from({length:rows},(_,i)=>hi-i).map(f=>`<span data-fl="${f}" class="${f%5===0||f===hi?'f5':''}" style="top:${Y(f)}px;height:${ch-1}px">${ch>=11||f%5===0?f:''}</span>`).join('')}</div><div class="ar" style="width:${tw}px;height:${th}px">${ds.map((d,k)=>{const fs=C.unitsOf(d).map(C.fl),t=Math.max(...fs),b=Math.min(...fs),w=nc[k]*cw+7;return`<div class="pn" style="left:${X[k]-4}px;top:${Y(t)-4}px;width:${w}px;height:${Y(b)+ch-Y(t)+7}px"></div>${all&&!tight?Array.from({length:Math.floor(t/5)},(_,i)=>(i+1)*5).filter(f=>f>=b).map(f=>`<u style="left:${X[k]+w-3}px;top:${Y(f)}px;height:${ch-1}px">${f}</u>`).join(''):''}`}).join('')}${h}<div class="rb" hidden></div></div></div></div>`;
    // 처음 열 때는 지금 작업하는 층이 보이도록 맞춘다
    const vk=[ds,o.mode,o.p,Z.fit].join();if(box._k===vk){box.scrollLeft=keep[0];box.scrollTop=keep[1]}else{box._k=vk;const q=o.ps?o.ps.map(p=>p.id):[o.p],w=cells.filter(c=>o.n?o.n[c.u]:q.some(p=>st(c.u,p).s)).map(c=>c.y);box.scrollTop=w.length?Math.max(0,Math.min(...w)-(Hh-hd)*.3):0;box.scrollLeft=0}
    const ar=$('.ar',box),el=[...ar.querySelectorAll('[data-c]')],F=box._f={cells,cw,ch,all,o,drag:false};
    box.onclick=e=>{const g=e.target.closest('[data-dg]'),l=e.target.closest('[data-ln]'),f=e.target.closest('[data-fl]'),c=e.target.closest('[data-c]');
      if(g&&o.dong)return o.dong(g.dataset.dg);
      if(o.paint&&B.brush!==null){if(l){const [d,i]=l.dataset.ln.split('|');return paint(C.unitsOf(d).filter(u=>u.split('-')[1]%100===+i))}if(f&&!all)return paint(us.filter(u=>C.fl(u)===+f.dataset.fl));return}
      if(c)o.tap(cells[c.dataset.c].u,cw)};
    const paint=list=>set(list,o.paint(),B.brush);
    // 끌어서 칠하기: 네모로 고른 세대를 한 번에. 두 손가락이면 화면 이동
    const pt=new Map();let s0=null,sel=[],raf=0,last=null;
    const xy=e=>{const r=ar.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
    const hit=(a,b)=>{const [x0,x1]=[Math.min(a[0],b[0]),Math.max(a[0],b[0])],[y0,y1]=[Math.min(a[1],b[1]),Math.max(a[1],b[1])];return cells.map((c,i)=>c.x<=x1&&c.x+c.w>=x0&&c.y<=y1&&c.y+c.h>=y0?i:-1).filter(i=>i>=0)};
    const show=n=>{for(const i of sel)el[i].classList.remove('sel');sel=n;for(const i of sel)el[i].classList.add('sel');const t=$('.rb',ar);t.hidden=!s0||!n.length;if(!t.hidden){const c=cells[n[0]];t.textContent=`${n.length}세대 ${ST[B.brush]}`;t.style.left=Math.max(box.scrollLeft,Math.min(last[0]-30,box.scrollLeft+W-130))+'px';t.style.top=Math.max(box.scrollTop,last[1]-46)+'px'}};
    const edge=()=>{raf=0;if(!s0||!F.drag)return;const r=box.getBoundingClientRect(),p=F.pt,m=34,dx=p[0]<r.left+m?-9:p[0]>r.right-m?9:0,dy=p[1]<r.top+m+hd?-9:p[1]>r.bottom-m?9:0;if(dx||dy){box.scrollLeft+=dx;box.scrollTop+=dy;const q=ar.getBoundingClientRect();last=[p[0]-q.left,p[1]-q.top];show(hit(s0,last))}raf=requestAnimationFrame(edge)};
    ar.onpointerdown=e=>{if(!o.paint||B.brush===null||e.button)return;pt.set(e.pointerId,[e.clientX,e.clientY]);if(pt.size>1){s0=null;F.drag=false;show([]);return}e.preventDefault();try{ar.setPointerCapture(e.pointerId)}catch(_){}s0=last=xy(e);F.pt=[e.clientX,e.clientY];F.drag=true;show(hit(s0,s0));raf=raf||requestAnimationFrame(edge)};
    ar.onpointermove=e=>{const q=pt.get(e.pointerId);if(!q)return;if(pt.size>1){box.scrollLeft-=(e.clientX-q[0])/pt.size;box.scrollTop-=(e.clientY-q[1])/pt.size;pt.set(e.pointerId,[e.clientX,e.clientY]);return}pt.set(e.pointerId,[e.clientX,e.clientY]);if(!s0)return;F.pt=[e.clientX,e.clientY];last=xy(e);show(hit(s0,last))};
    const end=ok=>e=>{if(!pt.delete(e.pointerId))return;if(!s0)return;const l=sel.map(i=>cells[i].u);s0=null;F.drag=false;show([]);if(ok&&l.length)paint(l)};
    ar.onpointerup=end(true);ar.onpointercancel=end(false);return F}
  const dragging=()=>[...document.querySelectorAll('.fbox')].some(b=>b._f&&b._f.drag);
  const zoomBtns=(redo)=>{const d=document.createElement('div');d.className='zm';d.innerHTML=`<button data-z="-" aria-label="작게">−</button><button data-z="f">${Z.fit?'호수 보기':'한 화면'}</button><button data-z="+" aria-label="크게">+</button>`;d.onclick=e=>{const b=e.target.closest('[data-z]');if(!b)return;const z=b.dataset.z;if(z==='f')Z={fit:!Z.fit,z:1};else Z={fit:false,z:Math.max(.7,Math.min(2.4,(Z.fit?1:Z.z)*(z==='+'?1.2:1/1.2)))};Store.set('zoom',Z);redo()};return d};

  /* 아래쪽 입력 막대 (관리자) */
  function bar(el,o){ // o:{p,redo,reports}
    const n=o.reports?o.reports().length:0,b=(v,t,c)=>`<button data-b="${v}" aria-pressed="${String(B.brush)===String(v)}">${c?`<i style="background:${c}"></i>`:''}${t}</button>`;
    el.innerHTML=`<div class="sg">${b(null,'보기')}${b(1,'작업중','var(--ing)')}${b(2,'완료','var(--okbg)')}${b(0,'대기','#fff')}</div><button data-dt>${B.date===null?'오늘 '+md(ymd()):B.date===''?'날짜 모름':md(B.date)}</button><button data-ud ${B.undo.length?'':'disabled'}>되돌리기</button>${n?`<button data-rp class="rp">작업팀 체크 완료 ${n}</button>`:''}`;
    el.onclick=async e=>{const q=e.target.closest('button');if(!q)return;if(q.dataset.b!==undefined){B.brush=q.dataset.b==='null'?null:+q.dataset.b;if(B.brush!==null)C.toast(`골구도를 누르거나 끌면 ${TO[B.brush]} 바뀝니다. 화면 이동은 두 손가락으로 하세요.`,2600);return o.redo()}
      if('ud'in q.dataset){undo();return}
      if('rp'in q.dataset)return reports(o);
      if('dt'in q.dataset){const s=C.sheet(`<h2>입력할 날짜</h2><p>지난 시공분을 한꺼번에 넣을 때 날짜를 모르면 '날짜 모름'을 고르세요. 기간 실적과 속도 계산에서 빠집니다.</p><div class="menu"><button data-v="t">오늘</button><button data-v="y">어제</button><button data-v="n">날짜 모름 (이전 시공분)</button></div><label for="dd">다른 날짜</label><input id="dd" type="date" max="${new Date().toISOString().slice(0,10)}"><div class="row"><button data-x>닫기</button><button class="pri" data-v="d">이 날짜로</button></div>`);
        s.onclick=z=>{if(z.target.closest('[data-x]'))return C.closeSheet();const v=z.target.closest('[data-v]');if(!v)return;const k=v.dataset.v;if(k==='d'){const x=$('#dd').value.replace(/-/g,'');if(!x)return;B.date=x}else B.date=k==='t'?null:k==='y'?ymd(Date.now()-864e5):'';C.closeSheet();o.redo()}}}}
  /* 작업팀이 모두 체크했지만 아직 완료 처리하지 않은 세대 */
  const reportList=(p,ds)=>C.TR(p)?ds.flatMap(C.unitsOf).filter(u=>st(u,p).s!==2&&(()=>{const w=C.work(u,p);return w.n&&w.d===w.n})()):[];
  function reports(o){const p=o.p(),L=reportList(p,o.ds||C.dongs());const s=C.sheet(`<h2>${esc(P(p).n)} 작업팀 체크 완료 ${L.length}세대</h2><p>작업팀이 도면을 모두 체크한 세대입니다. 현장을 확인한 뒤 완료로 바꾸세요.</p><table>${L.slice(0,80).map(u=>{const w=C.work(u,p);return`<tr><td>${C.nm(u)}</td><td>${esc(w.who)} ${C.time(w.last)}</td><td class="n"><button data-g="${u}">완료</button></td></tr>`}).join('')}</table><div class="row"><button data-x>닫기</button>${L.length?`<button class="pri" data-a>${L.length}세대 모두 완료</button>`:''}</div>`);
    s.onclick=async e=>{const g=e.target.closest('[data-g]');if(e.target.closest('[data-x]'))C.closeSheet();if(g){await set([g.dataset.g],p,2,true);g.closest('tr').remove();o.redo()}if(e.target.closest('[data-a]')){C.closeSheet();await set(L,p,2)}}}
  const seg=(u,p)=>{const q=st(u,p);return`<span class="sg3" data-u="${u}" data-p="${p}">${ST.map((t,i)=>`<button data-s="${i}" class="s${i}" aria-pressed="${q.s===i}">${t}</button>`).join('')}</span>`};
  /* 세대 하나의 전 공정 */
  function unit(u,redo){const draw=()=>{const U=usedMap(),s=C.sheet(`<h2>${C.nm(u)} 공정</h2><table class="up">${procs().map(p=>{const q=st(u,p.id),bl=blockers(u,p.id,U),w=C.TR(p.id)?C.work(u,p.id):null;return`<tr><td><i style="background:${p.c}"></i><b>${esc(p.n)}</b><small>${q.s?`${md(q.d)}${q.s===1?' 시작':' 완료'}${q.b&&q.s===2?` (시작 ${md(q.b)})`:''} · ${esc(q.u)}`:bl.length?'선행 대기: '+bl.map(z=>esc(P(z).n)).join(', '):'착수 가능'}${w&&w.d?` · 작업팀 체크 ${w.d}/${w.n}`:''}</small>${q.s&&C.can('prog')==='y'?`<input type="date" data-day="${p.id}" aria-label="${esc(p.n)} 날짜" value="${q.d.replace(/(....)(..)(..)/,'$1-$2-$3')}">`:''}</td><td class="n">${C.can('prog')==='n'?`<b>${ST[q.s]}</b>`:seg(u,p.id)}</td></tr>`}).join('')}</table><div class="row"><button data-x>닫기</button><button class="pri" data-op>도면 열기</button></div>`);
      s.onchange=e=>{const i=e.target.closest('[data-day]');if(!i||!i.value)return;const p=i.dataset.day,q=st(u,p),[d,h]=u.split('-');Store.putMany([{k:key(p,d),i:h,v:q.s+'|'+i.value.replace(/-/g,'')+(q.b?'|'+q.b:'')}]);draw()};
      s.onclick=async e=>{const b=e.target.closest('[data-s]');if(e.target.closest('[data-x]'))return C.closeSheet();if(e.target.closest('[data-op]')){C.closeSheet();return C.open(u)}if(b){await set([u],b.closest('.sg3').dataset.p,+b.dataset.s,true);redo&&redo();if(!$('#wy'))draw()}}};draw()}

  /* ── 관리 > 공정 골구도 ── */
  const G={mode:'over',on:['ins','stl'],p:'ins',dong:'all',per:'week'};
  const PER={day:'오늘',week:'이번 주',last:'지난 주',m:'최근 30일'};
  function period(k){const n=new Date(),w=(n.getDay()+6)%7,D=x=>ymd(Date.now()+x*864e5);return k==='day'?[D(0),D(0)]:k==='week'?[D(-w),D(6-w)]:k==='last'?[D(-w-7),D(-w-1)]:[D(-29),D(0)]}
  function page(el){const redo=()=>page(el),PS=procs();G.on=G.on.filter(i=>PS.some(p=>p.id===i));if(!PS.some(p=>p.id===G.p))G.p=PS[0].id;const ds=G.dong==='all'?C.dongs():[G.dong],ps=PS.filter(p=>G.on.includes(p.id)),multi=G.mode!=='ready';
    if(!el._init){el._init=1;el.innerHTML='<div class="pc"></div><div class="key"></div><div class="fbox"></div><div class="sm"></div><div class="pbar"></div>'}
    $('.pc',el).innerHTML=`<div class="r1"><div class="sg">${[['over','겹쳐보기'],['ready','착수 가능'],['period','기간 실적']].map(([k,t])=>`<button data-m="${k}" aria-pressed="${G.mode===k}">${t}</button>`).join('')}</div><select id="gd" aria-label="동"><option value="all">전체 동</option>${C.dongs().map(d=>`<option ${d===G.dong?'selected':''}>${d}</option>`).join('')}</select>${G.mode==='period'?`<select id="gp" aria-label="기간">${Object.entries(PER).map(([k,t])=>`<option value="${k}" ${k===G.per?'selected':''}>${t}</option>`).join('')}</select>`:''}<button data-img>이미지</button></div>
      <div class="r2">${PS.map(p=>`<button data-p="${p.id}" aria-pressed="${multi?G.on.includes(p.id):G.p===p.id}"><i style="background:${p.c}"></i>${esc(p.n)}</button>`).join('')}${multi?`<button data-all>${G.on.length===PS.length?'모두 끄기':'모두 켜기'}</button>`:''}</div>`;
    const sl=slots(Math.max(1,ps.length),true),per=period(G.per);
    $('.key',el).innerHTML=G.mode==='ready'?`<span><i class="rdy"></i>착수 가능</span><span><i class="blk"></i>선행 대기</span><span><i style="background:var(--ing)"></i>작업중</span><span><i style="background:var(--okbg)"></i>완료</span><span><i class="iss"></i>선행 전 착수</span><em>선행: ${preOf(G.p).map(q=>esc(P(q).n)+(used(q)?'':' (입력 없음, 제외)')).join(', ')||'없음'}</em>`
      :ps.length?`<span class="cellkey">${ps.map((p,i)=>`<b style="left:${sl[i].x*100}%;top:${sl[i].y*100}%;width:${sl[i].w*100}%;height:${sl[i].h*100}%;background:${p.c}">${i+1}</b>`).join('')}</span>${ps.map((p,i)=>`<span>${i+1} ${esc(p.n)}</span>`).join('')}${G.mode==='over'?'<em>채움 완료 · 빗금 작업중</em>':`<em>${md(per[0])}~${md(per[1])} 완료 · 회색은 그 전 완료</em>`}`:'<em>위에서 공정을 고르세요</em>';
    const paintable=G.mode!=='period'&&C.can('prog')!=='n',tg=()=>G.p;if(multi&&!G.on.includes(G.p)&&ps.length)G.p=ps[ps.length-1].id;
    frame($('.fbox',el),{ds,mode:G.mode,p:G.p,ps,per,paint:paintable?tg:null,tap:u=>unit(u,redo),dong:d=>{G.dong=d;redo()}});
    if(ds.length>1&&!$('.zm',el)){const z=zoomBtns(()=>{$('.zm',el).remove();redo()});el.append(z)}else if(ds.length===1&&$('.zm',el))$('.zm',el).remove();
    // 요약
    const S=$('.sm',el),us=ds.flatMap(C.unitsOf);let txt='';
    if(G.mode==='over')S.innerHTML=ps.map(p=>{const a=us.map(u=>st(u,p.id).s);return`<span><i style="background:${p.c}"></i>${esc(p.n)} <b>${a.filter(x=>x===2).length}</b> 완료 · ${a.filter(x=>x===1).length} 작업중</span>`}).join('');
    else{let h='';if(G.mode==='ready'){const U=usedMap(),r=us.filter(u=>!st(u,G.p).s&&!blockers(u,G.p,U).length);txt=`${P(G.p).n} 착수 가능 ${r.length}세대\n`+ranges(r).join('\n');h=`<b>착수 가능 ${r.length}세대</b> ${esc(ranges(r).slice(0,3).join('  '))}${ranges(r).length>3?' …':''}`}
      else{const a=ps.map(p=>[p,us.filter(u=>{const q=st(u,p.id);return q.s===2&&q.d&&q.d>=per[0]&&q.d<=per[1]})]);txt=`[${md(per[0])}~${md(per[1])}] 내장 완료 실적\n`+a.map(([p,l])=>`- ${p.n} ${l.length}세대${l.length?'\n  '+ranges(l).join('\n  '):''}`).join('\n');h=a.map(([p,l])=>`<span><i style="background:${p.c}"></i>${esc(p.n)} <b>${l.length}</b>세대</span>`).join('')}
      S.innerHTML=h+'<button data-cp>문구 보기</button>'}
    const bE=$('.pbar',el);bE.hidden=!paintable;if(paintable){bar(bE,{p:tg,ds,redo,reports:()=>reportList(G.p,ds)});if(multi&&ps.length){const s=document.createElement('select');s.setAttribute('aria-label','입력할 공정');s.innerHTML=ps.map(p=>`<option value="${p.id}" ${p.id===G.p?'selected':''}>${esc(p.n)}</option>`).join('');s.onchange=()=>{G.p=s.value;redo()};bE.prepend(s)}}
    $('#gd').onchange=e=>{G.dong=e.target.value;redo()};if($('#gp'))$('#gp').onchange=e=>{G.per=e.target.value;redo()};
    $('.pc',el).onclick=e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;if(d.m){G.mode=d.m;if(d.m==='period')B.brush=null;return redo()}if('img'in d)return image(ds,ps,per);if('all'in d){G.on=G.on.length===PS.length?[]:PS.map(p=>p.id);return redo()}
      if(d.p){if(!multi)G.p=d.p;else if(G.on.includes(d.p))G.on=G.on.filter(x=>x!==d.p);else{G.on.push(d.p);G.p=d.p}redo()}};
    S.onclick=e=>{if(e.target.closest('[data-cp]'))copyBox(G.mode==='ready'?'착수 가능 세대':'기간 실적 문구',txt)}}
  function copyBox(t,x){const s=C.sheet(`<h2>${t}</h2><textarea rows="10" readonly>${esc(x)}</textarea><div class="row"><button data-x>닫기</button><button class="pri" data-c>복사</button></div>`);s.onclick=async e=>{if(e.target.closest('[data-x]'))C.closeSheet();if(e.target.closest('[data-c]')){const a=$('textarea',s);try{await navigator.clipboard.writeText(x)}catch(z){a.select();document.execCommand('copy')}C.toast('복사했습니다')}}}
  /* 골구도를 그림으로: 카톡이나 보고서에 붙일 때 */
  function image(ds,ps,per){const one=ds.length===1,cw=one?72:34,ch=one?24:17,ax=26,gp=22,G5=f=>Math.ceil(f/5),nl=G.mode==='ready'?1:Math.ceil(ps.length/5),hd=84+nl*18,fz=one?13:10,us=ds.flatMap(C.unitsOf),hi=Math.max(...us.map(C.fl)),lo=Math.min(...us.map(C.fl)),nc=ds.map(d=>Math.max(...C.unitsOf(d).map(u=>u.split('-')[1]%100))),W=Math.max(ax+nc.reduce((a,b)=>a+b)*cw+gp*ds.length+16,620),Y=f=>hd+(hi-f)*ch+(G5(hi)-G5(f))*5,H=Y(lo)+ch+16,c=document.createElement('canvas');c.width=W*2;c.height=H*2;const g=c.getContext('2d');g.scale(2,2);g.fillStyle='#fff';g.fillRect(0,0,W,H);
    const F='"Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif',T=(s,x,y,f,al='left',co='#16181b')=>{g.font=f+' '+F;g.textAlign=al;g.fillStyle=co;g.fillText(s,x,y)};
    const rd=G.mode==='ready',U=usedMap(),L=rd?[['#cfe3ff','착수 가능'],['#d9dde1','선행 대기'],['#ffe14a','작업중'],['#a9dd7a','완료']]:ps.map(p=>[p.c,p.n]);
    T(`${rd?P(G.p).n+' 착수 가능 현황':G.mode==='over'?'공정 현황':'완료 실적 '+md(per[0])+'~'+md(per[1])}  ${md(ymd())} 기준`,10,22,'700 16px');if(G.mode==='over')T('채움 완료, 빗금 작업중',W-10,22,'500 12px','right','#565c64');let x=10;L.forEach(([k,n],i)=>{const y=34+Math.floor(i/5)*18;if(i%5===0)x=10;g.fillStyle=k;g.fillRect(x,y,12,12);T(n,x+16,y+11,'500 12px');x+=26+g.measureText(n).width});g.lineJoin='round';
    let X=ax+6;const sl=slots(Math.max(1,ps.length),true);for(let f=lo;f<=hi;f++)T(f,ax,Y(f)+ch*.7,(f%5?'500':'700')+' 10px','right',f%5?'#565c64':'#16181b');
    ds.forEach((d,k)=>{const top=Math.max(...C.unitsOf(d).map(C.fl)),pw=nc[k]*cw+7;g.fillStyle='#e9edf1';g.fillRect(X-4,Y(top)-4,pw,Y(lo)+ch-Y(top)+7);g.strokeStyle='#6b7480';g.lineWidth=1.2;g.strokeRect(X-4,Y(top)-4,pw,Y(lo)+ch-Y(top)+7);g.fillStyle='#16181b';g.fillRect(X-4,hd-40,pw,20);T(d+'동',X+nc[k]*cw/2,hd-25,'700 14px','center','#fff');for(let i=0;i<nc[k];i++)T(i+1+'호',X+i*cw+cw/2,hd-6,'500 10px','center','#565c64');
      for(const u of C.unitsOf(d)){const no=u.split('-')[1],w=cw*(C.isPH(u)?2:1)-1,h=ch-1,px=X+(no%100-1)*cw,py=Y(C.fl(u));g.fillStyle='#fff';g.fillRect(px,py,w,h);
        const put=(co,s,q)=>{const a=[px+q.x*w,py+q.y*h,q.w*w,q.h*h];if(s===2){g.fillStyle=co;g.fillRect(...a)}else{g.save();g.beginPath();g.rect(...a);g.clip();g.strokeStyle=co;g.lineWidth=1.6;g.beginPath();for(let z=-h;z<w;z+=4){g.moveTo(a[0]+z,a[1]+h);g.lineTo(a[0]+z+h,a[1])}g.stroke();g.restore()}};
        if(rd){const s=st(u,G.p).s,b=blockers(u,G.p,U).length;put(s===2?'#a9dd7a':s===1?'#ffe14a':b?'#d9dde1':'#cfe3ff',2,{x:0,y:0,w:1,h:1})}
        else ps.forEach((p,i)=>{const q=st(u,p.id),s=G.mode==='period'?(q.s===2&&q.d>=per[0]&&q.d<=per[1]?2:0):q.s;if(s)put(p.c,s,sl[i])});
        g.strokeStyle='#aeb5bc';g.lineWidth=1;g.strokeRect(px+.5,py+.5,w-1,h-1);g.lineWidth=2;g.strokeStyle='#ffffffd0';g.font=`600 ${fz}px `+F;g.textAlign='center';const ty=py+h/2+fz*.36;g.strokeText(no,px+w/2,ty);T(no,px+w/2,ty,`600 ${fz}px`,'center')}X+=nc[k]*cw+gp});
    const url=c.toDataURL('image/png'),s=C.sheet(`<h2>골구도 이미지</h2><p>휴대폰에서는 그림을 길게 눌러 저장하세요.</p><img alt="골구도" src="${url}" style="width:100%;border:1px solid var(--line)"><div class="row"><button data-x>닫기</button><a class="btn" download="골구도_${ymd()}.png" href="${url}">저장</a></div>`);$('[data-x]',s).onclick=C.closeSheet;
    // 클로드 안에서 열었을 때는 내려받기를 앱에 맡긴다
    if(window.claude&&window.claude.use)$('a.btn',s).onclick=async e=>{e.preventDefault();try{const d=await window.claude.use('downloads');if(!d)throw 0;await d.save({filename:`골구도_${ymd()}.png`,data:await new Promise(r=>c.toBlob(r,'image/png'))})}catch(x){C.toast('저장하지 못했습니다. 그림을 길게 누르거나 오른쪽 단추로 저장하세요.',3500)}}}

  /* ── 관리 > 현황 ── */
  function front(d,p){const F={};for(const u of C.unitsOf(d)){const f=C.fl(u);(F[f]||(F[f]=[])).push(st(u,p).s)}let t=0;for(const f of Object.keys(F).map(Number).sort((a,b)=>a-b)){if(F[f].every(s=>s===2))t=f;else break}return t}
  function board(el){const PS=procs(),ds=C.dongs(),all=Object.keys(C.M().U),wk=period('week'),d14=ymd(Date.now()-13*864e5),rows=PS.map(p=>{const a=all.map(u=>st(u,p.id)),n=a.length,dn=a.filter(q=>q.s===2),ig=a.filter(q=>q.s===1).length,w=dn.filter(q=>q.d>=wk[0]&&q.d<=wk[1]).length,dd=dn.map(q=>q.d).filter(x=>x&&x>=d14).sort(),nd=dd.length?Math.round((new Date(ymd().replace(/(....)(..)(..)/,'$1-$2-$3'))-new Date(dd[0].replace(/(....)(..)(..)/,'$1-$2-$3')))/864e5)+1:0,r=nd>0?dd.length/Math.max(1,Math.round(nd*6/7)):0;return{p,n,d:dn.length,ig,w,r,left:r?Math.ceil((n-dn.length)/r):null}}),
      rep=PS.filter(p=>C.TR(p.id)).map(p=>[p,reportList(p.id,ds)]).filter(x=>x[1].length);
    return`${rep.length?`<h2 class="t">작업팀 체크 완료, 확인 대기</h2><div class="box">${rep.map(([p,l])=>`<div class="rq"><b>${esc(p.n)} ${l.length}세대</b><p>${esc(ranges(l).join('  '))}</p><div class="row"><button data-rep="${p.id}">확인하기</button></div></div>`).join('')}</div>`:''}
      <h2 class="t">공정별 현황</h2><div class="box tw"><table class="mx"><tr><th>공정</th><th></th><th class="n">완료</th><th class="n">작업중</th><th class="n">대기</th><th class="n">이번 주</th><th class="n">하루 평균</th><th class="n">남은 근무일</th></tr>${rows.map(r=>`<tr><td><i class="dot" style="background:${r.p.c}"></i>${esc(r.p.n)}</td><td class="bw"><span class="b"><i style="width:${r.d/r.n*100}%"></i><u style="width:${r.ig/r.n*100}%"></u></span></td><td class="n"><b>${r.d.toLocaleString()}</b> <small class="in">${(r.d/r.n*100).toFixed(r.d&&r.d/r.n<.1?1:0)}%</small></td><td class="n">${r.ig}</td><td class="n">${(r.n-r.d-r.ig).toLocaleString()}</td><td class="n">${r.w}</td><td class="n">${r.r?r.r.toFixed(1):'-'}</td><td class="n">${r.left?r.left.toLocaleString()+'일':'-'}</td></tr>`).join('')}</table></div><p class="note">하루 평균은 최근 2주 완료 세대를 주 6일 근무로 나눈 값입니다(입력 시작이 2주가 안 됐으면 그 기간으로 나눔). 남은 근무일은 그 속도가 이어질 때의 계산입니다. '날짜 모름'으로 넣은 완료는 속도에서 뺍니다.</p>
      <h2 class="t">동별 완료층</h2><div class="box tw"><table class="mx"><tr><th>공정</th>${ds.map(d=>`<th class="n">${d}동</th>`).join('')}</tr>${PS.map(p=>`<tr><td><i class="dot" style="background:${p.c}"></i>${esc(p.n)}</td>${ds.map(d=>{const u=C.unitsOf(d),s=u.map(x=>st(x,p.id).s),n=s.filter(x=>x===2).length,g=s.filter(x=>x===1).length,f=front(d,p.id);return`<td class="n ${n===u.length?'dn':n||g?'ig':''}">${f?'~'+f+'층':'-'}<small>${n}/${u.length}${g?' · 작업중 '+g:''}</small></td>`}).join('')}</tr>`).join('')}</table></div><p class="note">'~12층'은 맨 아래층부터 12층까지 모든 세대가 완료됐다는 뜻입니다.</p>`}

  /* ── 관리 > 공정 설정 ── */
  function config(el){let L=procs().map(p=>({...p,pre:[...p.pre]}));const orig=JSON.stringify(L);
    const draw=()=>{el.innerHTML=`<h2 class="t">공정 설정</h2><p>순서, 색, 선행 공정을 정합니다. 선행 공정이 끝나야 '착수 가능'으로 표시됩니다. 도면이 없는 공정(외부창호, 방통 등)도 넣어 상태만 관리할 수 있습니다.</p><div class="box">${L.map((p,i)=>`<div class="cf"><input type="color" value="${p.c}" data-c="${i}" aria-label="${esc(p.n)} 색"><div><b>${esc(p.n)}</b><small>선행: ${p.pre.map(q=>esc((L.find(x=>x.id===q)||{n:''}).n)).filter(Boolean).join(', ')||'없음'}${C.TR(p.id)?' · 도면 있음':''}</small></div><button data-up="${i}" ${i?'':'disabled'} aria-label="위로">↑</button><button data-e="${i}">수정</button></div>`).join('')}</div><div class="row1"><button data-e="new">공정 추가</button> <button class="pri" data-sv ${JSON.stringify(L)===orig?'disabled':''}>저장</button></div>`};draw();
    el.oninput=e=>{const c=e.target.closest('[data-c]');if(c){L[c.dataset.c].c=c.value;$('[data-sv]',el).disabled=false}};
    el.onclick=async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.up){const i=+b.dataset.up;[L[i-1],L[i]]=[L[i],L[i-1]];return draw()}
      if('sv'in b.dataset){const v=JSON.stringify(L);if(v.length>3800)return C.toast('공정이 너무 많습니다');if(await C.change('공정 설정 변경','공정 순서·색·선행 관계를 바꿉니다: '+L.map(p=>p.n).join(' → '),[{k:'cfg|site',i:'proc',v}],'저장')){C.toast('저장했습니다');config(el)}return}
      if(b.dataset.e){const nw=b.dataset.e==='new',p=nw?{id:'',n:'',c:PAL.find(c=>!L.some(x=>x.c===c))||'#4b5563',pre:[]}:L[b.dataset.e],s=C.sheet(`<h2>공정 ${nw?'추가':'수정'}</h2><label for="pn">이름</label><input id="pn" maxlength="16" value="${esc(p.n)}"><label>선행 공정</label><div class="opts2">${L.filter(x=>x.id!==p.id).map(x=>`<label><input type="checkbox" value="${x.id}" ${p.pre.includes(x.id)?'checked':''}>${esc(x.n)}</label>`).join('')}</div><p class="err"></p><div class="row"><button data-x>취소</button>${!nw&&!C.TR(p.id)?'<button class="danger" data-d>삭제</button>':''}<button class="pri" data-y>확인</button></div>`);
        s.onclick=z=>{if(z.target.closest('[data-x]'))C.closeSheet();if(z.target.closest('[data-d]')){L=L.filter(x=>x!==p);L.forEach(x=>x.pre=x.pre.filter(q=>q!==p.id));C.closeSheet();draw()}
          if(z.target.closest('[data-y]')){const n=$('#pn').value.trim(),pre=[...s.querySelectorAll('.opts2 input:checked')].map(i=>i.value);if(!n)return $('.err',s).textContent='이름을 적어 주세요';const seen=new Set(),loop=q=>q===p.id||(!seen.has(q)&&(seen.add(q),(L.find(x=>x.id===q)||{pre:[]}).pre.some(loop)));if(p.id&&pre.some(loop))return $('.err',s).textContent='선행 공정이 서로 물려 있습니다';
            p.n=n;p.pre=pre;if(nw){let id;do id='x'+Array.from({length:2},()=>String.fromCharCode(97+Math.random()*26)).join('');while(L.some(x=>x.id===id));p.id=id;L.push(p)}C.closeSheet();draw()}}}}}
  return{procs,P,st,set,setAt,frame,bar,unit,page,board,config,reports,reportList,ranges,dragging,zoomBtns,seg,md,used,front,ST,get brush(){return B.brush},set brush(v){B.brush=v}};
};
