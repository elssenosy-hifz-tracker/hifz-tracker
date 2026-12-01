// ---------- ideas from Misbar Quran: a class quiz on the class screen, and a page map of memorization ----------
// (mistakes that clear after three clean recitations are in errorBook, app_en.js)
const qN=s=>typeof AR!=="undefined"&&AR?SURAH_AR[s]:SURAH_NAMES[s];
const ayWords=g=>{const a=MUS.a[g],b=g+1<MUS.a.length?MUS.a[g+1]:mw().length;return mw().slice(a,b)};
const qzRnd=a=>a[Math.floor(Math.random()*a.length)];
const qzShuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const qzCut=(w,n)=>w.slice(0,n).join(" ")+(w.length>n?" …":"");

// ----- 1. class quiz: questions from the ayahs most of the class has memorized (60%, or all memorized ayahs if that is too few) -----
function quizPool(c){const kids=students.filter(s=>s.cls===c.id),cnt=new Map();
  for(const st of kids)for(const r of memAyahs(st))for(let a=r.a1;a<=r.a2;a++){const g=SURAH_FIRST[r.s]+a-1;cnt.set(g,(cnt.get(g)||0)+1)}
  const need=Math.max(1,Math.ceil(kids.length*0.6));let pool=[...cnt].filter(([,n])=>n>=need).map(([g])=>g);if(pool.length<12)pool=[...cnt.keys()];return pool.sort((a,b)=>a-b)}
const QZ_T=[["complete","Complete the ayah"],["next","Next ayah"],["prev","Previous ayah"],["surah","Which surah?"],["missing","Missing word"],["order","Put the ayahs in order"],["page","How does the page start?"]];
// one student's quiz: the ayahs he has memorized
const stPool=st=>{const out=[];for(const r of memAyahs(st))for(let a=r.a1;a<=r.a2;a++)out.push(SURAH_FIRST[r.s]+a-1);return out.sort((a,b)=>a-b)};
function quizQ(pool,type){if(!pool.length)return null;const P=new Set(pool),long=pool.filter(g=>ayWords(g).length>=4);
  const others=(g,f,k=2)=>{const out=[],seen=new Set([f(g)]);for(const x of qzShuf(pool)){if(out.length>=k)break;const v=f(x);if(v&&!seen.has(v)){seen.add(v);out.push(v)}}return out};
  for(let tries=0;tries<40;tries++){const t=type==="mix"?qzRnd(QZ_T)[0]:type;
    if(t==="complete"&&long.length){const half=v=>Math.min(6,Math.ceil(v.length/2)),rest=x=>{const v=ayWords(x),m=half(v);return v.length>m?qzCut(v.slice(m),6):""};
      const g=qzRnd(long),w=ayWords(g),ans=rest(g);if(!ans)continue;const o=others(g,rest);if(o.length<2)continue;return {t,g,text:w.slice(0,half(w)).join(" ")+" …",opts:qzShuf([ans,...o]),ans}}
    if(t==="next"){const c=pool.filter(g=>P.has(g+1)&&AY_SURAH[g+1]===AY_SURAH[g]);if(!c.length)continue;const g=qzRnd(c),f=x=>qzCut(ayWords(x),6),ans=f(g+1),o=others(g+1,f);if(o.length<2)continue;return {t,g,text:qzCut(ayWords(g),14),opts:qzShuf([ans,...o]),ans}}
    if(t==="prev"){const c=pool.filter(g=>P.has(g-1)&&AY_SURAH[g-1]===AY_SURAH[g]);if(!c.length)continue;const g=qzRnd(c),f=x=>qzCut(ayWords(x),6),ans=f(g-1),o=others(g-1,f);if(o.length<2)continue;return {t,g,text:qzCut(ayWords(g),14),opts:qzShuf([ans,...o]),ans}}
    if(t==="page"){const pgs=[...new Set(pool.map(g=>pageOfWord(MUS.a[g])))].filter(p=>P.has(wordAyah(MUS.p[p-1])));if(pgs.length<3)continue;const p=qzRnd(pgs),f=q=>qzCut(mw().slice(MUS.p[q-1],MUS.p[q-1]+6),5),ans=f(p);
      const o=[];for(const q of qzShuf(pgs)){if(o.length>=2)break;const v=f(q);if(q!==p&&v!==ans&&!o.includes(v))o.push(v)}if(o.length<2)continue;
      const ar=typeof AR!=="undefined"&&AR;return {t,g:wordAyah(MUS.p[p-1]),text:ar?`صفحة ${toAr(p)}`:`Page ${p}`,opts:qzShuf([ans,...o]),ans}}
    if(t==="surah"){const g=qzRnd(pool),ans=qN(AY_SURAH[g]),o=others(g,x=>qN(AY_SURAH[x]));if(o.length<2)continue;return {t,g,text:qzCut(ayWords(g),14),opts:qzShuf([ans,...o]),ans,names:true}}
    if(t==="missing"){const c=pool.filter(g=>ayWords(g).length>=3);if(!c.length)continue;const g=qzRnd(c),w=ayWords(g),i=1+Math.floor(Math.random()*(w.length-1)),ans=w[i];
      const o=others(g,x=>{const v=ayWords(x);return v[Math.floor(Math.random()*v.length)]});if(o.length<2)continue;return {t,g,text:w.map((x,j)=>j===i?"_____":x).join(" "),opts:qzShuf([ans,...o]),ans}}
    if(t==="order"){const c=pool.filter(g=>P.has(g+1)&&P.has(g+2)&&AY_SURAH[g+2]===AY_SURAH[g]);if(!c.length)continue;const g=qzRnd(c);
      return {t,g,order:qzShuf([0,1,2]).map(k=>({k,text:qzCut(ayWords(g+k),10)}))}}
  }return null}
let QZ=null;
function renderQuiz(el,sub){const st=view.sid?allStudents.find(s=>s.id===view.sid):null,c=st?null:classes.find(x=>x.id===view.id);if(!st&&!c){view={name:"list"};return render(true)}injectFont();busy=true;
  const key=st?"s:"+st.id:"c:"+c.id;if(!QZ||QZ.key!==key)QZ={key,type:"mix",i:0,n:10,q:null,show:false,pick:null,ord:[],right:0,pool:st?stPool(st):quizPool(c)};
  const reset=()=>{QZ.q=null;QZ.show=false;QZ.pick=null;QZ.ord=[]};
  sub.textContent=st?"Quiz · "+st.name:"Class quiz · "+c.name;
  el.innerHTML=`${st?backBtn(esc(st.name),{name:"student",id:st.id}):backBtn("Class screen",{name:"screen",id:c.id})}<div class="filters" id="qzT"><button type="button" class="fbtn" data-qzt="mix">All kinds</button>${QZ_T.map(([k,l])=>`<button type="button" class="fbtn" data-qzt="${k}">${l}</button>`).join("")}</div>
    <div class="actions"><button id="qzFull">Full screen</button></div><div class="scr qz" id="qzBox"></div>`;
  wireBack(el);const box=el.querySelector("#qzBox"),ar=typeof AR!=="undefined"&&AR,L=ar?["أ","ب","ج"]:["A","B","C"];
  // the teacher (or a student at the board) taps an answer: right turns green, a wrong pick red; for "in order" tap the ayahs in order
  const okOrd=q=>QZ.ord.length===3&&QZ.ord.every((k,i)=>k===i);
  const draw=()=>{if(!QZ.q&&QZ.i<QZ.n)QZ.q=quizQ(QZ.pool,QZ.type);const q=QZ.q;
    el.querySelectorAll("[data-qzt]").forEach(b=>b.classList.toggle("on",b.dataset.qzt===QZ.type));
    const num=n=>ar?toAr(n):String(n);
    box.innerHTML=!QZ.pool.length?'<p>No memorized ayahs in this class yet.</p>':QZ.i>=QZ.n?`<div class="qzdone"><b>Round done</b> <span><span>Right answers:</span> <b data-noar>${num(QZ.right)} / ${num(QZ.n)}</b></span> <button type="button" class="primary" id="qzAgain">New round</button></div>`:!q?'<p>Not enough memorized ayahs for this kind of question. Choose another.</p>':
      `<div class="qzh"><span>${esc(QZ_T.find(x=>x[0]===q.t)[1])}</span><span>Question ${QZ.i+1} of ${QZ.n}</span><span class="qzsc">✓ <b data-noar>${num(QZ.right)}</b></span></div>
      ${q.t==="order"?`<p class="small">Tap the ayahs in their order.</p><div class="qzord">${q.order.map((o,i)=>{const p=QZ.ord.indexOf(o.k);return `<button type="button" class="qzo${QZ.show?(p===o.k?" ok":" bad"):p>=0?" picked":""}" data-qo="${o.k}"><b data-noar>${p>=0?num(p+1):L[i]}</b> <span class="qzq" dir="rtl" data-noar>${esc(o.text)}</span>${QZ.show?` <span class="chip ok" data-noar>${num(o.k+1)}</span>`:""}</button>`}).join("")}</div>`
        :`<div class="qzt qzq" dir="rtl" data-noar>${esc(q.text)}</div><div class="qzopts">${q.opts.map((o,i)=>`<button type="button" class="qzopt${QZ.show?(o===q.ans?" ok":QZ.pick===i?" bad":" no"):""}" data-qa="${i}"><b data-noar>${L[i]}</b> <span class="${q.names?"":"qzq"}" dir="rtl" data-noar>${esc(o)}</span></button>`).join("")}</div>`}
      ${QZ.show&&(q.t==="order"?QZ.ord.length===3:QZ.pick!=null)?`<p class="qzres ${(q.t==="order"?okOrd(q):q.opts[QZ.pick]===q.ans)?"ok":"bad"}">${(q.t==="order"?okOrd(q):q.opts[QZ.pick]===q.ans)?"Right!":"Not this time"}</p>`:""}
      ${QZ.show?`<p class="small qzref" data-noar>${esc(qN(AY_SURAH[q.g]))} ${ar?toAr(q.g-SURAH_FIRST[AY_SURAH[q.g]]+1):q.g-SURAH_FIRST[AY_SURAH[q.g]]+1}</p>`:""}
      <div class="actions">${QZ.show?`<button type="button" class="primary" id="qzNext">Next question</button>`:`<button type="button" class="primary" id="qzShow">Show answer</button>`}</div>`;
    const b1=box.querySelector("#qzShow");if(b1)b1.onclick=()=>{QZ.show=true;draw()};
    const b2=box.querySelector("#qzNext");if(b2)b2.onclick=()=>{QZ.i++;reset();draw()};
    const b3=box.querySelector("#qzAgain");if(b3)b3.onclick=()=>{QZ.i=0;QZ.right=0;reset();draw()};
    box.querySelectorAll("[data-qa]").forEach(b=>b.onclick=()=>{if(QZ.show)return;QZ.pick=Number(b.dataset.qa);QZ.show=true;if(q.opts[QZ.pick]===q.ans)QZ.right++;draw()});
    box.querySelectorAll("[data-qo]").forEach(b=>b.onclick=()=>{if(QZ.show)return;const k=Number(b.dataset.qo),i=QZ.ord.indexOf(k);if(i>=0)QZ.ord.splice(i,1);else QZ.ord.push(k);if(QZ.ord.length===3){QZ.show=true;if(okOrd(q))QZ.right++}draw()})};
  el.querySelectorAll("[data-qzt]").forEach(b=>b.onclick=()=>{QZ.type=b.dataset.qzt;QZ.i=0;QZ.right=0;reset();draw()});
  el.querySelector("#qzFull").onclick=()=>{try{(box.requestFullscreen||box.webkitRequestFullscreen).call(box)}catch(e){}};
  draw()}

// ----- 2. page map: every page of the mushaf, one row per juz, coloured by how firm it is -----
let PG_TOT=null;const pgTot=()=>{if(PG_TOT)return PG_TOT;PG_TOT=new Int16Array(606);for(let s=0;s<114;s++)for(let a=1;a<=QD.verses[s];a++)PG_TOT[pageOfAyah(s,a)]++;return PG_TOT};
function pageMapHTML(st){const tot=pgTot(),mem=new Int16Array(606),last=new Array(606).fill(""),mis=new Int16Array(606),since=iso(addDays(today(),-60));
  for(const r of memAyahs(st))for(let a=r.a1;a<=r.a2;a++)mem[pageOfAyah(r.s,a)]++;
  for(const[d,R]of heardDates(st))for(const x of R){if(x.s==null)continue;const p1=pageOfAyah(x.s,x.a1||1),p2=pageOfAyah(x.s,x.a2||QD.verses[x.s]);for(let p=p1;p<=p2;p++)if(d>last[p])last[p]=d}
  for(const m of marks)if(m.sid===st.id&&!m.fixed&&m.k!=="hesitate"&&m.date>=since)mis[pageOfWord(m.w)]++;
  for(const e of events)if(e.sid===st.id&&e.date>=since&&Array.isArray(e.errs))for(const x of e.errs)mis[pageOfAyah(x.s,x.a)]++;
  const kind=p=>mem[p]<tot[p]*0.5?"none":!last[p]||last[p]<since?"stale":mis[p]>=3?"bad":mis[p]===2?"weak":mis[p]===1?"good":"strong";
  let any=false;const rows=[];
  for(let j=1;j<=30;j++){const a=j===1?1:2+20*(j-1),b=j===30?604:1+20*j;let cells="";for(let p=a;p<=b;p++){const k=kind(p);if(k!=="none")any=true;cells+=`<button type="button" class="pm ${k}" data-pg="${p}" aria-label="${p}"></button>`}rows.push(`<div class="pmr"><span>${j}</span>${cells}</div>`)}
  if(!any)return "";
  return `<div class="panel" id="pmapP"><h3>Page map</h3><p class="small muted">Each square is a page of the mushaf, one row per juz. Tap a page to open it.</p><div class="pmap">${rows.join("")}</div>
    <p class="small pmleg"><span class="pm strong"></span> <span>firm</span> <span class="pm good"></span> <span>1 mistake</span> <span class="pm weak"></span> <span>2 mistakes</span> <span class="pm bad"></span> <span>3 or more</span> <span class="pm stale"></span> <span>not heard in 60 days</span> <span class="pm none"></span> <span>not memorized</span></p>
    <p class="small muted">Mistakes from the last 60 days.</p></div>`}

// ----- 3. kinds of mistakes: memorization (forgot, prompted, mixed up, other), pronunciation and vowels (letter, haraka), tajweed -----
const KCAT={forgot:"m",prompt:"m",mix:"m",other:"m",letter:"p",haraka:"p",tajweed:"t"};
function kindTotals(st,from){const o={m:0,p:0,t:0},add=(k,n)=>{const c=KCAT[k];if(c)o[c]+=n};
  for(const e of events){if(e.sid!==st.id||e.type!=="session"||e.date<from||!attended(e))continue;
    for(const [mk,n] of [[e.hifzMk,e.hifzMist],[e.revMk,e.revMist]]){if(mk&&typeof mk==="object"){for(const k in mk)add(k,Number(mk[k])||0)}else o.m+=Number(n)||0}} // no kinds saved: counted as memorization
  for(const m of marks)if(m.sid===st.id&&m.src!=="session"&&m.date>=from)add(m.k,1); // marks from the Mushaf page (session taps are already in the counts)
  return o}
function kindSplitHTML(st){const o=kindTotals(st,iso(addDays(today(),-30))),T=o.m+o.p+o.t;if(!T)return "";const pc=x=>Math.round(x*100/T);
  return `<div class="panel"><h3>Kinds of mistakes</h3><p class="small muted">Mistakes in the last 30 days.</p><div class="ksb"><i class="km" style="width:${pc(o.m)}%"></i><i class="kp" style="width:${pc(o.p)}%"></i><i class="kt" style="width:${pc(o.t)}%"></i></div>
    <p class="small"><span class="kd km"></span> <span>Memorization</span> <b>${o.m}</b> · <span class="kd kp"></span> <span>Pronunciation and vowels</span> <b>${o.p}</b> · <span class="kd kt"></span> <span>Tajweed</span> <b>${o.t}</b></p></div>`}

// ----- 4. the last 7 days: pages of new hifz and review heard each day -----
function week7HTML(st){const days=[];let any=false;
  for(let i=6;i>=0;i--){const d=addDays(today(),-i),k=iso(d);let h=0,r=0,att=null;for(const e of events){if(e.sid!==st.id||e.type!=="session"||e.date!==k)continue;att=att||e.att;h+=Number(e.hifzLines)||0;for(const x of e.revRows||[])r+=rowLines(x)}if(att)any=true;days.push({d,h:h/LINES,r:r/LINES,att})}
  if(!any)return "";const mx=Math.max(1,...days.map(x=>x.h+x.r)),rd=v=>Math.round(v*10)/10;
  return `<div class="panel"><h3>Last 7 days</h3><div class="w7">${days.map(x=>`<div class="w7d"><div class="w7b">${x.att==="absent"||x.att==="excused"?`<span class="w7x">${x.att==="absent"?"absent":"excused"}</span>`:`<i class="w7h" style="height:${x.h/mx*100}%"></i><i class="w7r" style="height:${x.r/mx*100}%"></i>`}</div><b>${x.att&&x.att!=="absent"&&x.att!=="excused"?rd(x.h+x.r):"—"}</b><span>${x.d.toLocaleDateString(LOC(),{weekday:"short"})}</span></div>`).join("")}</div>
    <p class="small"><span class="kd w7hk"></span> <span>new hifz</span> <span class="kd w7rk"></span> <span>review</span> <span class="muted">(pages)</span></p></div>`}
