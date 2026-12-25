/* 도면 뷰어: CAD 선 데이터를 그대로 그린다. 좌표 단위 mm(실치수), 화면은 y 아래 방향. */
class Viewer{
  constructor(el,cb){this.el=el;this.cb=cb;this.cv=document.createElement('canvas');el.prepend(this.cv);this.x=this.cv.getContext('2d');this.sn=document.createElement('canvas');
    this.s=.03;this.tx=0;this.ty=0;this.r=0;this.lines=[];this.p=new Map();this.swipe=false;this.flash=null;this.doc=null;this.cost=0;this.eye=0;
    this.ro=new ResizeObserver(()=>{const w=this.W;this.size();if(!w||this.fitted)this.fit();else this.draw()});this.ro.observe(el);this.bind()}
  destroy(){this.ro.disconnect();this.dead=true;clearTimeout(this.st);this.sn.width=0}
  size(){const b=this.el.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2.5);this.W=b.width;this.H=b.height;this.d=d;this.cv.width=Math.round(b.width*d);this.cv.height=Math.round(b.height*d);this.sok=false}
  /* doc:{w,h,mir}  view: 한 장의 도면  opts: 적용할 옵션 */
  setDoc(D,P,vi,opts){this.D=D;const V=P.V[vi],[sx,sy]=V.s,W=D.w,H=D.h,mir=D.mir,[ox,oy]=D.off||[0,0],fx=x=>(mir?W-(x+sx):x+sx)+ox,fy=y=>H-(y+sy)+oy;
    const paths=new Map(),T=[],F=[],K=[],m=document.createElement('canvas').getContext('2d');m.font='100px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';
    // 치수 끝: [선모양, 0 화살 1 사선 2 점, 끝점, 꼬리]
    const add=G=>{for(const [i,k,x,y,a,b] of G.M||[])K.push([i,k,fx(x),fy(y),fx(a),fy(b)]);for(const k in G.L){let p=paths.get(k);if(!p)paths.set(k,p=new Path2D());for(const a of G.L[k]){p.moveTo(fx(a[0]),fy(a[1]));for(let i=2;i<a.length;i+=2)p.lineTo(fx(a[i]),fy(a[i+1]))}}
      for(const [i,so,ps] of G.H){const p=new Path2D();for(const a of ps){p.moveTo(fx(a[0]),fy(a[1]));for(let j=2;j<a.length;j+=2)p.lineTo(fx(a[j]),fy(a[j+1]));p.closePath()}F.push([i,so,p])}
      for(const [x,y,h,r,ha,va,i,s,rm] of G.T){const L=s.split('\n'),f=h*1.22,w=Math.max(...L.map(q=>m.measureText(q).width))*f/100,Ht=h+(L.length-1)*h*1.6,t=r*Math.PI/180,c=Math.cos(t),n=Math.sin(t),u=rm?-1:1;
        const a=(ha===0?w/2:ha===2?-w/2:0),b=(va<2?Ht/2:va===3?-Ht/2:0)*u,X=x+c*a-n*b,Y=y+n*a+c*b;
        let ang=Math.atan2(-n,mir?-c:c);T.push({x:fx(X),y:fy(Y),h,f,w,L,a:ang,i})}};
    // 옵션 묶음 이름: 'B1|B2' 는 둘 중 하나, 'B1-K1' 은 B1 이면서 K1 이 아닐 때
    const hit=k=>k.split('|').some(a=>{const [o,...n]=a.split('-');return opts.includes(o)&&!n.some(x=>opts.includes(x))});
    add(V.c);for(const o in V.r)if(!hit(o))add(V.r[o]);for(const o in V.a)if(hit(o))add(V.a[o]);
    this.doc={paths:[...paths].map(([k,p])=>{const [c,w]=P.st[k];return{p,c:'#'+c,w}}),T:T.map(t=>({...t,c:'#'+P.st[t.i][0]})),F:F.map(([i,so,p])=>({p,c:'#'+P.st[i][0],a:so?.55:.13})),K:K.map(([i,...a])=>['#'+P.st[i][0],...a])};this.vw=V.w;this.vh=V.h;this.sok=false;this.draw()}
  get rc(){return [[1,0],[0,1],[-1,0],[0,-1]][this.r]}
  toS(x,y){const [c,n]=this.rc;return[(c*x-n*y)*this.s+this.tx,(n*x+c*y)*this.s+this.ty]}
  toM(X,Y){const [c,n]=this.rc,a=(X-this.tx)/this.s,b=(Y-this.ty)/this.s;return[c*a+n*b,-n*a+c*b]}
  static bb(l,b){for(const g of l.g){if(g.length<4){b[0]=Math.min(b[0],g[0]);b[1]=Math.min(b[1],g[1]);b[2]=Math.max(b[2],g[0]);b[3]=Math.max(b[3],g[1])}else{b[0]=Math.min(b[0],g[0],g[2]);b[1]=Math.min(b[1],g[1],g[3]);b[2]=Math.max(b[2],g[0],g[2]);b[3]=Math.max(b[3],g[1],g[3])}}return b}
  box(){return[-200,-200,(this.whole?this.vw:this.D?this.D.w:16000)+200,(this.whole?this.vh:this.D?this.D.h:11000)+200]}
  zoomTo(b,max=.4){const v=this.r%2,w=v?b[3]-b[1]:b[2]-b[0],h=v?b[2]-b[0]:b[3]-b[1];this.s=Math.min(this.W/w,this.H/h,max);
    const [c,n]=this.rc,mx=(b[0]+b[2])/2,my=(b[1]+b[3])/2;this.tx=this.W/2-(c*mx-n*my)*this.s;this.ty=this.H/2-(n*mx+c*my)*this.s;this.fitted=false;this.draw()}
  fit(){if(!this.W)return;this.zoomTo(this.box());this.fitted=true}
  rotate(){const m=this.toM(this.W/2,this.H/2);this.r=(this.r+1)%4;if(this.fitted)return this.fit();const p=this.toS(...m);this.tx+=this.W/2-p[0];this.ty+=this.H/2-p[1];this.draw()}
  zoomAt(X,Y,f){const s=Math.max(.006,Math.min(1.5,this.s*f));f=s/this.s;this.tx=X-(X-this.tx)*f;this.ty=Y-(Y-this.ty)*f;this.s=s;this.fitted=false;this.move()}
  move(){this.mv=true;clearTimeout(this.st);this.st=setTimeout(()=>{this.mv=false;this.draw()},140);this.draw()}
  draw(){if(this.raf||this.dead)return;this.raf=requestAnimationFrame(()=>{this.raf=0;this.paint()})}
  /* 바탕 도면: 움직이는 동안 느린 기기는 직전 화면을 늘려 쓰고, 멈추면 다시 선명하게 그린다 */
  base(g){const d=this.d,s=this.s,[c,n]=this.rc,S=this.sn;
    const key=[s,this.tx,this.ty,this.r,this.W,this.H].join();
    if(this.sok&&(key===this.sk||(this.mv&&this.cost>22&&this.sr===this.r))){const f=s/this.ss;g.setTransform(1,0,0,1,0,0);g.drawImage(S,(this.tx-this.stx*f)*d,(this.ty-this.sty*f)*d,S.width*f,S.height*f);return}
    const t0=performance.now();if(S.width!==this.cv.width||S.height!==this.cv.height){S.width=this.cv.width;S.height=this.cv.height}const q=S.getContext('2d');q.setTransform(1,0,0,1,0,0);q.fillStyle='#fff';q.fillRect(0,0,S.width,S.height);
    if(this.doc){q.setTransform(d*c*s,d*n*s,-d*n*s,d*c*s,d*this.tx,d*this.ty);q.lineJoin='round';
      for(const f of this.doc.F){q.globalAlpha=f.a;q.fillStyle=f.c;q.fill(f.p,'evenodd')}q.globalAlpha=1;
      const lw=Math.max(.7,Math.min(1.3,9*s))/s;for(const p of this.doc.paths){q.strokeStyle=p.c;q.lineWidth=Math.max(lw,p.w);q.stroke(p.p)}
      this.ends(q,d);q.textAlign='center';q.textBaseline='middle';
      for(const t of this.doc.T){const px=t.h*s;if(px<3.2)continue;const [X,Y]=this.toS(t.x,t.y),R=Math.max(t.w,t.f)*s;if(X<-R||Y<-R||X>this.W+R||Y>this.H+R)continue;
        let a=t.a+this.r*Math.PI/2;a=Math.atan2(Math.sin(a),Math.cos(a));if(a>Math.PI/2+.01||a<=-Math.PI/2-.01)a+=Math.PI;if(Math.abs(a-Math.PI/2)<.02)a-=Math.PI;
        q.setTransform(d*Math.cos(a),d*Math.sin(a),-d*Math.sin(a),d*Math.cos(a),d*X,d*Y);q.font=`${t.f*s}px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif`;q.fillStyle=t.c;const lh=t.h*1.6*s;t.L.forEach((l,i)=>q.fillText(l,0,(i-(t.L.length-1)/2)*lh))}}
    this.cost=performance.now()-t0;this.sok=true;this.sk=key;this.ss=s;this.stx=this.tx;this.sty=this.ty;this.sr=this.r;g.setTransform(1,0,0,1,0,0);g.drawImage(S,0,0)}
  /* 치수 끝 표시. 실제 크기는 37mm뿐이라 멀리서도 끝점이 보이도록 화면 크기로 키워 그린다 */
  ends(q,d){const s=this.s,z=Math.min(13,130*s);if(z<2.6)return;q.setTransform(d,0,0,d,0,0);q.lineCap='butt';const by=new Map();for(const e of this.doc.K)(by.get(e[0])||by.set(e[0],[]).get(e[0])).push(e);
    for(const [c,E] of by){q.fillStyle=q.strokeStyle=c;q.lineWidth=Math.max(1.2,z*.16);const f=new Path2D(),l=new Path2D();for(const [,k,x,y,a,b] of E){const [X,Y]=this.toS(x,y);if(X<-20||Y<-20||X>this.W+20||Y>this.H+20)continue;const [A,B]=this.toS(a,b),n=Math.hypot(A-X,B-Y)||1,u=(A-X)/n,v=(B-Y)/n;
      if(k===0){const L=Math.max(z,n),w=L*.17;f.moveTo(X,Y);f.lineTo(X+u*L-v*w,Y+v*L+u*w);f.lineTo(X+u*L+v*w,Y+v*L-u*w);f.closePath()}
      else if(k===1){const L=Math.max(z*.42,n/2),mx=(X+A)/2,my=(Y+B)/2;l.moveTo(mx-u*L,my-v*L);l.lineTo(mx+u*L,my+v*L)}
      else{const R=Math.max(z*.2,n);f.moveTo(X+R,Y);f.arc(X,Y,R,0,7)}}q.fill(f);q.stroke(l)}}
  get seen(){return this.eye===2?[]:this.eye?this.lines.filter(l=>l.st!=='done'):this.lines}
  paint(){const LN=this.seen,g=this.x,d=this.d;if(!d||this.dead)return;g.setTransform(1,0,0,1,0,0);g.fillStyle='#fff';g.fillRect(0,0,this.cv.width,this.cv.height);this.base(g);if(this.whole)return;
    const [c,n]=this.rc,s=this.s;const M=()=>g.setTransform(d*c*s,d*n*s,-d*n*s,d*c*s,d*this.tx,d*this.ty);M();
    g.lineCap='round';const w=Math.max(2.4,Math.min(8,34*s))/s,pr=Math.max(6,Math.min(17,150*s))/s;
    const go=(ls,col,wd,al,dash)=>{g.beginPath();for(const l of ls)for(const e of l.g)if(e.length>=4){g.moveTo(e[0],e[1]);g.lineTo(e[2],e[3])}g.globalAlpha=al;g.strokeStyle=col;g.lineWidth=wd;g.setLineDash(dash||[]);g.stroke();g.setLineDash([]);
      g.beginPath();for(const l of ls)for(const e of l.g)if(e.length<4){g.moveTo(e[0]+pr,e[1]);g.arc(e[0],e[1],pr,0,7)}g.globalAlpha=al*.9;g.fillStyle=dash?'#fff':col;g.fill();g.lineWidth=1.6/s;g.strokeStyle=dash?col:'#fff';g.stroke()};
    const by=new Map();for(const l of LN){const k=l.st==='done'?'done':l.st==='off'?'off':'t'+l.col;(by.get(k)||by.set(k,[]).get(k)).push(l)}
    if(by.get('off'))go(by.get('off'),'#8b9299',w*.55,.75,[w*1.6,w*1.6]);if(by.get('done'))go(by.get('done'),'#1a9e4b',w,.85);for(const [k,v] of by)if(k[0]==='t')go(v,k.slice(1),w,.82);
    g.globalAlpha=1;
    g.strokeStyle='#fff';g.lineWidth=2.4/s;g.beginPath();for(const l of LN)if(l.st==='done')for(const e of l.g)if(e.length<4){g.moveTo(e[0]-pr*.45,e[1]);g.lineTo(e[0]-pr*.1,e[1]+pr*.35);g.lineTo(e[0]+pr*.5,e[1]-pr*.4)}g.stroke();
    if(this.flash){g.beginPath();for(const l of [].concat(this.flash))for(const e of l.g){if(e.length<4){g.moveTo(e[0]+pr*1.7,e[1]);g.arc(e[0],e[1],pr*1.7,0,7)}else{g.moveTo(e[0],e[1]);g.lineTo(e[2],e[3])}}g.strokeStyle='#0b62d6';g.lineWidth=w*1.9;g.globalAlpha=.55;g.stroke();g.globalAlpha=1}
    if(s>(this.tags?.02:.06)){g.setTransform(d,0,0,d,0,0);g.font='700 13px "Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",sans-serif';g.textAlign='center';g.textBaseline='middle';
      for(const l of LN)if(l.tag){const b=Viewer.bb(l,[1e9,1e9,-1e9,-1e9]),[X,Y]=this.toS((b[0]+b[2])/2,(b[1]+b[3])/2);if(X<0||Y<0||X>this.W||Y>this.H)continue;const q=g.measureText(l.tag).width+12;g.fillStyle=l.st==='done'?'#1a9e4b':l.bad?'#c62828':'#16181b';g.beginPath();g.rect(X-q/2,Y-26,q,20);g.fill();g.fillStyle='#fff';g.fillText(l.tag,X,Y-15.5)}}
  }
  dist(l,x,y){let m=1e9;for(const e of l.g){if(e.length<4){m=Math.min(m,Math.max(0,Math.hypot(x-e[0],y-e[1])-90));continue}const dx=e[2]-e[0],dy=e[3]-e[1],L=dx*dx+dy*dy,t=L?Math.max(0,Math.min(1,((x-e[0])*dx+(y-e[1])*dy)/L)):0;m=Math.min(m,Math.hypot(x-e[0]-t*dx,y-e[1]-t*dy))}return m}
  near(X,Y,px,ok){const [x,y]=this.toM(X,Y);return this.seen.filter(ok||(()=>true)).map(l=>[this.dist(l,x,y)*this.s,l]).filter(e=>e[0]<=px).sort((a,b)=>a[0]-b[0])}
  bind(){const el=this.cv,P=this.p,pos=e=>{const b=el.getBoundingClientRect();return[e.clientX-b.left,e.clientY-b.top]};let start,moved,multi;
    el.addEventListener('pointerdown',e=>{if(e.button)return;try{el.setPointerCapture(e.pointerId)}catch(_){}P.set(e.pointerId,pos(e));if(P.size===1){start=pos(e);moved=multi=false}else{multi=true;if(this.swiping){this.swiping=false;this.cb.swipeEnd()}}});
    el.addEventListener('pointermove',e=>{const o=P.get(e.pointerId);if(!o)return;const n=pos(e);
      if(P.size===1&&!multi){if(!moved&&Math.hypot(n[0]-start[0],n[1]-start[1])<9)return;
        if(!moved){moved=true;if(this.swipe&&!this.whole){this.swiping=true;this.cb.swipe(start,start)}}
        if(this.swiping)this.cb.swipe(o,n);else{this.tx+=n[0]-o[0];this.ty+=n[1]-o[1];this.fitted=false;this.move()}}
      else if(P.size===2){const [q]=[...P].filter(z=>z[0]!==e.pointerId).map(z=>z[1]);const d0=Math.hypot(o[0]-q[0],o[1]-q[1])||1,d1=Math.hypot(n[0]-q[0],n[1]-q[1])||1;
        this.tx+=(n[0]-o[0])/2;this.ty+=(n[1]-o[1])/2;this.zoomAt((n[0]+q[0])/2,(n[1]+q[1])/2,d1/d0)}
      P.set(e.pointerId,n)});
    const up=(e,tap)=>{if(!P.delete(e.pointerId))return;if(this.swiping){this.swiping=false;this.cb.swipeEnd();return}
      if(tap&&!P.size&&!moved&&!multi)this.cb.tap(...pos(e))};
    el.addEventListener('pointerup',e=>up(e,true));el.addEventListener('pointercancel',e=>up(e,false));
    el.addEventListener('wheel',e=>{e.preventDefault();const [x,y]=pos(e);this.zoomAt(x,y,Math.exp(-e.deltaY*.0015))},{passive:false})}
}
