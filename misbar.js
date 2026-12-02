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
const QZ_T=[["complete","Complete the ayah"],["next","Next ayah"],["prev","Previous ayah"],["surah","Which surah?"],["missing","Missing word"],["order","Put the ayahs in order"],["page","How does the page start?"],["juz","How does the juz start?"],["similar","Similar ayahs: which surah?"],["arrange","Arrange the words"],["where","Where is it on the page?"],
  ["sstart","How does the surah start?"],["send","How does the surah end?"],["count","How many ayahs?"],["snum","Surah order in the mushaf"],["after","Which surah comes next?"]];
// a fixed "random" for the question of the day: the same question all day for a class
function qzSeeded(seed){let h=2166136261;for(const ch of seed)h=Math.imul(h^ch.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
const qzWithSeed=(seed,f)=>{const r=Math.random;Math.random=qzSeeded(seed);try{return f()}finally{Math.random=r}};
// where an ayah starts in the mushaf: right page (odd) or left page (even), and the top, middle or bottom third of the page
function ayahSpot(g){const w=MUS.a[g],p=pageOfWord(w),a=bsr(MUS.l,MUS.p[p-1]),b=p<604?bsr(MUS.l,MUS.p[p]-1):MUS.l.length-1,li=bsr(MUS.l,w),f=(li-a)/Math.max(1,b-a+1);return {p,side:p%2?"R":"L",part:f<1/3?1:f<2/3?2:3}}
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
    if(t==="juz"){const js=[];for(let j=1;j<=30;j++)if(P.has(wordAyah(MUS.p[JUZ_START[j-1]-1])))js.push(j);if(js.length<1)continue;const j=qzRnd(js),f=q=>qzCut(mw().slice(MUS.p[q-1],MUS.p[q-1]+6),5),ans=f(JUZ_START[j-1]);
      const cand=qzShuf([...js.filter(x=>x!==j).map(x=>JUZ_START[x-1]),...[...new Set(pool.map(g=>pageOfWord(MUS.a[g])))].filter(p=>!JUZ_START.includes(p))]),o=[];for(const q of cand){if(o.length>=2)break;const v=f(q);if(v!==ans&&!o.includes(v))o.push(v)}if(o.length<2)continue;
      const ar=typeof AR!=="undefined"&&AR;return {t,g:wordAyah(MUS.p[JUZ_START[j-1]-1]),text:ar?`الجزء ${toAr(j)}`:`Juz ${j}`,opts:qzShuf([ans,...o]),ans}}
    if(t==="similar"){const sm=simMap(),c=pool.filter(g=>(sm.get(g)||[]).some(x=>x.m.some(y=>AY_SURAH[y]!==AY_SURAH[g])));if(!c.length)continue;const g=qzRnd(c),s0=AY_SURAH[g],ans=qN(s0);
      const o=[...new Set((sm.get(g)||[]).flatMap(x=>x.m).map(y=>AY_SURAH[y]).filter(x=>x!==s0))].slice(0,2).map(qN);
      for(let k=0;o.length<2&&k<50;k++){const v=qN(AY_SURAH[qzRnd(pool)]);if(v!==ans&&!o.includes(v))o.push(v)}for(let x=113;o.length<2&&x>=0;x--){const v=qN(x);if(v!==ans&&!o.includes(v))o.push(v)}
      return {t,g,text:qzCut(ayWords(g),12),opts:qzShuf([ans,...o]),ans,names:true}}
    if(t==="arrange"){const c=pool.filter(g=>ayWords(g).length>=4);if(!c.length)continue;const g=qzRnd(c),all=ayWords(g),words=all.slice(0,7);let tiles=qzShuf(words.map((_,i)=>i));if(tiles.every((x,i)=>x===i))tiles=tiles.reverse();return {t,g,words,tiles,more:all.length>7}}
    if(t==="where"){const g=qzRnd(pool),sp=ayahSpot(g);return {t,g,text:qzCut(ayWords(g),12),ans:sp.side+sp.part,page:sp.p}}
    // questions about whole surahs: how they start and end, how many ayahs, their order, which comes next
    const ar=typeof AR!=="undefined"&&AR,nm=x=>ar?toAr(x):String(x),pS=[...new Set(pool.map(g=>AY_SURAH[g]))],sName=x=>ar?`سورة ${SURAH_AR[x]}`:`Surah ${SURAH_NAMES[x]}`,ALLS=[...Array(114).keys()];
    if(t==="sstart"||t==="send"){const last=x=>SURAH_FIRST[x]+QD.verses[x]-1,ss=pS.filter(x=>P.has(t==="sstart"?SURAH_FIRST[x]:last(x)));if(!ss.length)continue;
      const f=t==="sstart"?x=>qzCut(ayWords(SURAH_FIRST[x]),5):x=>{const w=ayWords(last(x));return (w.length>5?"… ":"")+w.slice(-5).join(" ")};
      const s0=qzRnd(ss),ans=f(s0),o=[];for(const x of [...qzShuf(pS),...qzShuf(ALLS)]){if(o.length>=2)break;const v=f(x);if(x!==s0&&v!==ans&&!o.includes(v))o.push(v)}
      return {t,g:t==="sstart"?SURAH_FIRST[s0]:last(s0),text:sName(s0),opts:qzShuf([ans,...o]),ans,plain:true}}
    if(t==="count"||t==="snum"){const s0=qzRnd(pS),n=t==="count"?QD.verses[s0]:s0+1,o=[];for(const d of qzShuf([-3,-2,-1,1,2,3,4,5])){if(o.length>=2)break;const v=n+d;if(v>0&&(t==="count"||v<=114)&&!o.includes(v))o.push(v)}
      return {t,g:SURAH_FIRST[s0],text:t==="count"?(ar?`كم آية في سورة ${SURAH_AR[s0]}؟`:`How many ayahs are in Surah ${SURAH_NAMES[s0]}?`):(ar?`ما ترتيب سورة ${SURAH_AR[s0]} في المصحف؟`:`What is the number of Surah ${SURAH_NAMES[s0]} in the mushaf?`),opts:qzShuf([n,...o]).map(nm),ans:nm(n),plain:true,names:true}}
    if(t==="after"){const ss=pS.filter(x=>x<113);if(!ss.length)continue;const s0=qzRnd(ss),ans=qN(s0+1),o=[];for(const x of qzShuf([s0-1,s0+2,s0+3,s0-2].filter(x=>x>=0&&x<114&&x!==s0))){if(o.length>=2)break;o.push(qN(x))}
      return {t,g:SURAH_FIRST[s0],text:ar?`ما السورة التي بعد سورة ${SURAH_AR[s0]}؟`:`Which surah comes after Surah ${SURAH_NAMES[s0]}?`,opts:qzShuf([ans,...o]),ans,plain:true,names:true}}
    if(t==="surah"){const g=qzRnd(pool),ans=qN(AY_SURAH[g]),o=others(g,x=>qN(AY_SURAH[x]));if(o.length<2)continue;return {t,g,text:qzCut(ayWords(g),14),opts:qzShuf([ans,...o]),ans,names:true}}
    if(t==="missing"){const c=pool.filter(g=>ayWords(g).length>=3);if(!c.length)continue;const g=qzRnd(c),w=ayWords(g),i=1+Math.floor(Math.random()*(w.length-1)),ans=w[i];
      const o=others(g,x=>{const v=ayWords(x);return v[Math.floor(Math.random()*v.length)]});if(o.length<2)continue;return {t,g,text:w.map((x,j)=>j===i?"_____":x).join(" "),opts:qzShuf([ans,...o]),ans}}
    if(t==="order"){const c=pool.filter(g=>P.has(g+1)&&P.has(g+2)&&AY_SURAH[g+2]===AY_SURAH[g]);if(!c.length)continue;const g=qzRnd(c);
      return {t,g,order:qzShuf([0,1,2]).map(k=>({k,text:qzCut(ayWords(g+k),10)}))}}
  }return null}
let QZ=null;
// Team battle (2 or 3 teams, first to 10) and the name wheel (who answers) are for the class quiz on the projector.
const QZ_WIN=10;
function renderQuiz(el,sub){const st=view.sid?allStudents.find(s=>s.id===view.sid):null,c=st?null:classes.find(x=>x.id===view.id);if(!st&&!c){view={name:"list"};return render(true)}injectFont();busy=true;
  const key=st?"s:"+st.id:"c:"+c.id;if(!QZ||QZ.key!==key)QZ={key,type:"mix",i:0,n:10,q:null,show:false,pick:null,ord:[],right:0,teams:null,win:null,who:null,picked:[],timer:false,pool:st?stPool(st):quizPool(c)};
  const reset=()=>{QZ.q=null;QZ.show=false;QZ.pick=null;QZ.ord=[];QZ.who=null;QZ.whoId=null;QZ.whoPts=false;QZ.timeUp=false;QZ.tEnd=0};
  const kids=c?students.filter(s=>s.cls===c.id):[];
  sub.textContent=st?"Quiz · "+st.name:"Class quiz · "+c.name;
  el.innerHTML=`${st?backBtn(esc(st.name),{name:"student",id:st.id}):backBtn("Class screen",{name:"screen",id:c.id})}<div class="filters" id="qzT"><button type="button" class="fbtn" data-qzt="mix">All kinds</button>${QZ_T.map(([k,l])=>`<button type="button" class="fbtn" data-qzt="${k}">${l}</button>`).join("")}</div>
    <div class="actions qzctl"><button id="qzFull">Full screen</button><button type="button" class="fbtn" id="qzTimer">⏱ 15 s</button>${c?`<span class="qztm"><span class="small">Teams:</span> <button type="button" class="fbtn" data-qtm="0">Off</button><button type="button" class="fbtn" data-qtm="2">2</button><button type="button" class="fbtn" data-qtm="3">3</button></span>${kids.length?`<button type="button" id="qzSpin">🎡 Who answers?</button>`:""}`:""}</div><div class="scr qz" id="qzBox"></div>`;
  wireBack(el);const box=el.querySelector("#qzBox"),ar=typeof AR!=="undefined"&&AR,L=ar?["أ","ب","ج"]:["A","B","C"],num=n=>ar?toAr(n):String(n);
  // was the question answered, and right?
  const answered=q=>q.t==="order"?QZ.ord.length===3:q.t==="arrange"?QZ.ord.length===q.words.length:QZ.pick!=null;
  const isRight=q=>q.t==="order"?QZ.ord.every((k,i)=>k===i):q.t==="arrange"?QZ.ord.every((k,i)=>q.words[k]===q.words[i]):q.t==="where"?QZ.pick===q.ans:q.opts[QZ.pick]===q.ans;
  const done=q=>{QZ.show=true;if(isRight(q))QZ.right++};
  const body=q=>{
    if(q.t==="order")return `<p class="small">Tap the ayahs in their order.</p><div class="qzord">${q.order.map((o,i)=>{const p=QZ.ord.indexOf(o.k);return `<button type="button" class="qzo${QZ.show?(p===o.k?" ok":" bad"):p>=0?" picked":""}" data-qo="${o.k}"><b data-noar>${p>=0?num(p+1):L[i]}</b> <span class="qzq" dir="rtl" data-noar>${esc(o.text)}</span>${QZ.show?` <span class="chip ok" data-noar>${num(o.k+1)}</span>`:""}</button>`}).join("")}</div>`;
    if(q.t==="arrange")return `<p class="small">Tap the words in their order.</p><div class="qzans qzq" dir="rtl" data-noar>${QZ.ord.map((k,i)=>`<button type="button" class="qzw on${QZ.show?(q.words[k]===q.words[i]?" ok":" bad"):""}" data-qwr="${i}">${esc(q.words[k])}</button>`).join("")}</div>
      <div class="qztiles qzq" dir="rtl" data-noar>${QZ.show?"":q.tiles.filter(k=>!QZ.ord.includes(k)).map(k=>`<button type="button" class="qzw" data-qw="${k}">${esc(q.words[k])}</button>`).join("")}</div>${QZ.show?`<div class="qzt qzq" dir="rtl" data-noar>${esc(q.words.join(" "))}${q.more?" …":""}</div>`:""}`;
    if(q.t==="where"){const P=["Top","Middle","Bottom"],bands=sd=>[1,2,3].map(k=>{const id=sd+k;return `<button type="button" class="qzband${QZ.show?(id===q.ans?" ok":QZ.pick===id?" bad":""):""}" data-qp="${id}">${P[k-1]}</button>`}).join("");
      return `<div class="qzt qzq" dir="rtl" data-noar>${esc(q.text)}</div><div class="qzspread" dir="ltr"><div class="qzpg"><span>Left page</span>${bands("L")}</div><div class="qzpg"><span>Right page</span>${bands("R")}</div></div>${QZ.show?`<p class="small qzref" data-noar>${ar?"صفحة "+toAr(q.page):"Page "+q.page}</p>`:""}`}
    return `<div class="qzt${q.plain?" qzplain":" qzq"}" dir="${q.plain?"auto":"rtl"}" data-noar>${esc(q.text)}</div><div class="qzopts">${q.opts.map((o,i)=>`<button type="button" class="qzopt${QZ.show?(o===q.ans?" ok":QZ.pick===i?" bad":" no"):""}" data-qa="${i}"><b data-noar>${L[i]}</b> <span class="${q.names?"":"qzq"}" dir="${q.names?"auto":"rtl"}" data-noar>${esc(o)}</span></button>`).join("")}</div>`};
  // the timer: 15 seconds a question; when the time is up the answer shows
  const QT=15000;let tmI=null;
  const tickT=()=>{const b=box.querySelector(".qztime");if(view.name!=="quiz"||!b||QZ.show||!QZ.timer){clearInterval(tmI);tmI=null;return}const left=Math.max(0,QZ.tEnd-Date.now());
    b.querySelector("i").style.width=(left/QT*100)+"%";b.querySelector("span").textContent=ar?toAr(Math.ceil(left/1000)):String(Math.ceil(left/1000));if(!left){QZ.show=true;QZ.timeUp=true;draw()}};
  const pts=async(sid,n,why,btn)=>{if(btn)btn.disabled=true;try{await db.collection("events").add({sid,type:"points",date:iso(today()),t:Date.now(),pts:n,reason:why,...stampRec()});if(btn)btn.textContent=ar?"أُضيفت ✓":"Added ✓"}catch(_){if(btn)btn.disabled=false;errToast("Not saved. Try again.")}};
  const draw=()=>{clearInterval(tmI);tmI=null;const T=QZ.teams;el.querySelector("#qzTimer").classList.toggle("on",!!QZ.timer);if(!QZ.q&&(T||QZ.i<QZ.n)&&QZ.win==null)QZ.q=quizQ(QZ.pool,QZ.type);const q=QZ.q;
    el.querySelectorAll("[data-qzt]").forEach(b=>b.classList.toggle("on",b.dataset.qzt===QZ.type));
    el.querySelectorAll("[data-qtm]").forEach(b=>b.classList.toggle("on",Number(b.dataset.qtm)===(T?T.length:0)));
    const board=T?`<div class="qzteams">${T.map((v,i)=>`<div class="qzteam t${i}"><span>Team ${num(i+1)}</span><b data-noar>${num(v)}</b></div>`).join("")}</div>`:"";
    const who=QZ.who?`<div class="qzwho">🎡 <b>${esc(QZ.who)}</b> <span>answers</span></div>`:"";
    box.innerHTML=!QZ.pool.length?'<p>No memorized ayahs in this class yet.</p>':QZ.win!=null?`${board}<div class="qzwin t${QZ.win}"><span>🏆 Team ${num(QZ.win+1)} wins!</span> <button type="button" class="primary" id="qzAgain">New game</button></div>`
      :!T&&QZ.i>=QZ.n?`<div class="qzdone"><b>Round done</b> <span><span>Right answers:</span> <b data-noar>${num(QZ.right)} / ${num(QZ.n)}</b></span> ${st&&QZ.right>0&&!adultSt(st.id)?`<button type="button" id="qzPts">Add ${num(QZ.right)} points to his record</button>`:""} <button type="button" class="primary" id="qzAgain">New round</button></div>`
      :!q?`${board}<p>Not enough memorized ayahs for this kind of question. Choose another.</p>`:
      `${board}<div class="qzwheel" id="qzWheel" hidden></div>${who}<div class="qzh"><span>${esc(QZ_T.find(x=>x[0]===q.t)[1])}</span><span>${T?`Question ${num(QZ.i+1)}`:`Question ${QZ.i+1} of ${QZ.n}`}</span><span class="qzsc">✓ <b data-noar>${num(QZ.right)}</b></span></div>
      ${QZ.timer&&!QZ.show?`<div class="qztime"><div class="qztb"><i style="width:100%"></i></div><span data-noar>${num(15)}</span></div>`:""}
      ${body(q)}
      ${QZ.timeUp?`<p class="qzres bad">Time is up</p>`:""}
      ${QZ.show&&QZ.whoId&&answered(q)&&isRight(q)&&!adultSt(QZ.whoId)?`<p class="qzres"><button type="button" id="qzWhoPts">+1 point for ${esc(QZ.who)}</button></p>`:""}
      ${QZ.show&&answered(q)?`<p class="qzres ${isRight(q)?"ok":"bad"}">${isRight(q)?"Right!":"Not this time"}</p>`:""}
      ${QZ.show?`<p class="small qzref" data-noar>${esc(qN(AY_SURAH[q.g]))} ${num(q.g-SURAH_FIRST[AY_SURAH[q.g]]+1)}</p>`:""}
      ${QZ.show&&T?`<div class="qzaward"><span class="small">Point to:</span> ${T.map((_,i)=>`<button type="button" class="t${i}" data-tm="${i}">Team ${num(i+1)} +1</button>`).join("")}<button type="button" data-tm="-1">Nobody</button></div>`:""}
      <div class="actions">${QZ.show?(T?"":`<button type="button" class="primary" id="qzNext">Next question</button>`):`<button type="button" class="primary" id="qzShow">Show answer</button>`}</div>`;
    const on=(sel,f)=>box.querySelectorAll(sel).forEach(b=>b.onclick=()=>f(b));
    on("#qzShow",()=>{QZ.show=true;draw()});
    on("#qzPts",b=>pts(st.id,QZ.right,`Quiz: ${QZ.right} of ${QZ.n} right`,b));
    on("#qzWhoPts",b=>{if(QZ.whoPts)return;QZ.whoPts=true;pts(QZ.whoId,1,"Class quiz: right answer",b)});
    if(QZ.timer&&q&&!QZ.show&&box.querySelector(".qztime")){if(!QZ.tEnd)QZ.tEnd=Date.now()+QT;tmI=setInterval(tickT,200);tickT()}
    on("#qzNext",()=>{QZ.i++;reset();draw()});
    on("#qzAgain",()=>{QZ.i=0;QZ.right=0;QZ.win=null;if(QZ.teams)QZ.teams=QZ.teams.map(()=>0);reset();draw()});
    on("[data-tm]",b=>{const i=Number(b.dataset.tm);if(i>=0){QZ.teams[i]++;if(QZ.teams[i]>=QZ_WIN)QZ.win=i}QZ.i++;reset();draw()});
    on("[data-qa]",b=>{if(QZ.show)return;QZ.pick=Number(b.dataset.qa);done(q);draw()});
    on("[data-qp]",b=>{if(QZ.show)return;QZ.pick=b.dataset.qp;done(q);draw()});
    on("[data-qo]",b=>{if(QZ.show)return;const k=Number(b.dataset.qo),i=QZ.ord.indexOf(k);if(i>=0)QZ.ord.splice(i,1);else QZ.ord.push(k);if(QZ.ord.length===3)done(q);draw()});
    on("[data-qw]",b=>{if(QZ.show)return;QZ.ord.push(Number(b.dataset.qw));if(QZ.ord.length===q.words.length)done(q);draw()});
    on("[data-qwr]",b=>{if(QZ.show)return;QZ.ord.splice(Number(b.dataset.qwr),1);draw()})};
  el.querySelectorAll("[data-qzt]").forEach(b=>b.onclick=()=>{QZ.type=b.dataset.qzt;QZ.i=0;QZ.right=0;reset();draw()});
  el.querySelectorAll("[data-qtm]").forEach(b=>b.onclick=()=>{const n=Number(b.dataset.qtm);QZ.teams=n?Array(n).fill(0):null;QZ.win=null;QZ.i=0;QZ.right=0;reset();draw()});
  // the name wheel: the names run fast, slow down and stop on a student not picked lately
  const sp=el.querySelector("#qzSpin");if(sp)sp.onclick=()=>{const w=box.querySelector("#qzWheel");if(!w||sp.disabled)return;const names=kids.map(s=>s.name);
    let pool=kids.filter(s=>!QZ.picked.includes(s.id));if(!pool.length){QZ.picked=[];pool=kids}const pick=qzRnd(pool);QZ.picked.push(pick.id);
    sp.disabled=true;w.hidden=false;let k=0;const steps=[50,50,50,60,60,70,80,90,110,130,160,200,250,320];
    const tick=()=>{if(k<steps.length){w.textContent=names[(k+Math.floor(Math.random()*names.length))%names.length];setTimeout(tick,steps[k++])}else{w.hidden=true;QZ.who=pick.name;QZ.whoId=pick.id;QZ.whoPts=false;sp.disabled=false;draw()}};tick()};
  el.querySelector("#qzTimer").onclick=()=>{QZ.timer=!QZ.timer;QZ.tEnd=0;draw()};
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
  for(let j=1;j<=30;j++){const a=JUZ_START[j-1],b=j===30?604:JUZ_START[j]-1;let cells="";for(let p=a;p<=b;p++){const k=kind(p);if(k!=="none")any=true;cells+=`<button type="button" class="pm ${k}" data-pg="${p}" aria-label="${p}"></button>`}rows.push(`<div class="pmr"><span>${j}</span>${cells}</div>`)}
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

// ----- 5. daily reminders at home: a calendar file the teacher sends to the family; the phone reminds the student every day -----
// Nothing is stored in the school's records: the times are kept on this device only, to fill the form next time.
const RM_K=[["hifz","New hifz","الحفظ الجديد","Time for today's new hifz","حان وقت الحفظ الجديد"],["rev","Review","المراجعة","Time for today's review","حان وقت المراجعة"],["read","Reading","القراءة","Time for today's reading","حان وقت القراءة"]];
const rmGet=st=>{try{return JSON.parse(localStorage.getItem("hifz.remind."+st.id)||"null")||{}}catch(_){return {}}};
function remindHTML(st){const v=rmGet(st),ar=typeof AR!=="undefined"&&AR,lang=v.lang||(ar?"ar":"en");
  return `<div class="panel" id="rmP"><h3>Daily reminders at home</h3><p class="small muted">Choose the times, then send the file to the family. Opened once on their phone, it adds the reminders to the calendar and the phone reminds the student every day.</p>
    <div class="fields">${RM_K.map(([k,l])=>`<label>${l}<input type="time" id="rm_${k}" value="${esc(v[k]||"")}"></label>`).join("")}</div>
    <div class="fields"><label>Days<select id="rm_days"><option value="all">Every day</option><option value="cls" ${v.days==="cls"?"selected":""}>Class days only</option></select></label>
      <label>Language of the reminders<select id="rm_lang"><option value="ar" ${lang==="ar"?"selected":""}>العربية</option><option value="en" ${lang==="en"?"selected":""}>English</option></select></label></div>
    <div class="actions"><button type="button" class="primary" id="rmGo">Send to the family</button><span class="small muted" id="rm_msg"></span></div></div>`}
function remindICS(st,v){const ar=v.lang==="ar",BY=["SU","MO","TU","WE","TH","FR","SA"],days=v.days==="cls"&&(st.days||[]).length?st.days:null;
  const tx=s=>String(s).replace(/\\/g,"\\\\").replace(/([,;])/g,"\\$1").replace(/\n/g,"\\n"),d0=iso(addDays(today(),1)).replace(/-/g,""),now=new Date().toISOString().replace(/[-:]/g,"").replace(/\.\d+/,"");
  const L=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Hifz Tracker//Reminders//EN","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  for(const [k,en,a,den,dar] of RM_K){const t=v[k];if(!/^\d\d:\d\d$/.test(t||""))continue;const title=(ar?"متابعة الحفظ · "+a:"Hifz Tracker · "+en)+" · "+st.name;
    L.push("BEGIN:VEVENT",`UID:hifz-${st.id}-${k}@hifz-tracker`,`DTSTAMP:${now}`,`DTSTART:${d0}T${t.replace(":","")}00`,"DURATION:PT20M",days?`RRULE:FREQ=WEEKLY;BYDAY=${days.map(d=>BY[d]).join(",")}`:"RRULE:FREQ=DAILY",
      `SUMMARY:${tx(title)}`,`DESCRIPTION:${tx(ar?dar:den)}`,"BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${tx(title)}`,"TRIGGER:PT0M","END:VALARM","END:VEVENT")}
  L.push("END:VCALENDAR");return L.join("\r\n")+"\r\n"}
function wireRemind(el,st){const b=el.querySelector("#rmGo");if(!b)return;const m=el.querySelector("#rm_msg");
  el.querySelectorAll("#rmP input,#rmP select").forEach(x=>{x.addEventListener("focus",()=>busy=true);x.addEventListener("change",()=>busy=true)});
  b.onclick=async()=>{const v={lang:el.querySelector("#rm_lang").value,days:el.querySelector("#rm_days").value};for(const [k] of RM_K)v[k]=el.querySelector("#rm_"+k).value;
    if(!RM_K.some(([k])=>v[k])){m.textContent="Choose at least one time.";return}
    try{localStorage.setItem("hifz.remind."+st.id,JSON.stringify(v))}catch(_){}
    const name=`reminders-${fileSafe(st.name)}.ics`,blob=new Blob([remindICS(st,v)],{type:"text/calendar"});
    try{const f=typeof File==="function"?new File([blob],name,{type:"text/calendar"}):null;
      if(f&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:name});m.textContent="Sent.";busy=false;return}}catch(e){if(e&&e.name==="AbortError")return}
    if(!downloads){m.textContent="Downloads are not available in this window.";return}
    try{await downloads.save({filename:name,data:blob});m.textContent="Saved. Send the file to the family on WhatsApp.";busy=false}catch(e){m.textContent=e&&e.code==="declined"?"":"Download failed. Try again."}}}

// ----- 6. question of the day: one question a day for each class, the same all day, on Today and on the class screen -----
const QOTD={};
function qotdQ(c){const k=iso(today())+"|"+c.id;if(k in QOTD)return QOTD[k];const pool=quizPool(c),T=["complete","next","prev","surah","similar","sstart","send","count"];
  return QOTD[k]=pool.length?qzWithSeed(k,()=>{for(let i=0;i<10;i++){const x=quizQ(pool,T[Math.floor(Math.random()*T.length)]);if(x&&x.opts)return x}return null}):null}
function qotdHTML(c,big){const q=qotdQ(c);if(!q)return "";const ar=typeof AR!=="undefined"&&AR,L=ar?["أ","ب","ج"]:["A","B","C"],n=q.g-SURAH_FIRST[AY_SURAH[q.g]]+1;
  return `<div class="panel qotd${big?" big":""}"><div class="head"><h3>Question of the day</h3><span class="small muted">${esc(QZ_T.find(x=>x[0]===q.t)[1])}</span></div>
    <div class="qotdt${q.plain?"":" qzq"}" dir="${q.plain?"auto":"rtl"}" data-noar>${esc(q.text)}</div><div class="qotdo">${q.opts.map((o,i)=>`<button type="button" class="qdo" data-qdo="${o===q.ans?1:0}"><b data-noar>${L[i]}</b> <span class="${q.names?"":"qzq"}" dir="${q.names?"auto":"rtl"}" data-noar>${esc(o)}</span></button>`).join("")}</div>
    <p class="small qotdr" data-noar>${esc(qN(AY_SURAH[q.g]))} ${ar?toAr(n):n}</p></div>`}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-qdo]");if(!b)return;const box=b.closest(".qotd");if(!box||box.classList.contains("done"))return;box.classList.add("done");b.classList.add(b.dataset.qdo==="1"?"ok":"bad")});

// ----- 7. "What's new" on Today, once for each device: the features added in December 2026, with a button to try them -----
const WN_KEY="hifz.new.2026-12";
function whatsNewHTML(){try{if(localStorage.getItem(WN_KEY)==="1")return ""}catch(_){return ""}const c=classes.find(x=>students.some(s=>s.cls===x.id)),st=students[0];
  return `<div class="panel wnew"><div class="head"><h3>What's new</h3><button type="button" class="sm" data-wn="ok">Got it</button></div><ul class="wnl">
    <li><b>Class quiz and games</b> <span>on the class screen: teams, a name wheel, a timer, and ${QZ_T.length} kinds of question.</span>${c?` <button type="button" class="link" data-wn="quiz" data-c="${c.id}">Try it</button>`:""}</li>
    <li><b>Question of the day</b> <span>for each class, on its Today page and on the class screen.</span></li>
    <li><b>On the student page</b> <span>a quiz from his hifz, a page map, the last 7 days, kinds of mistakes, and daily reminders to send to the family.</span>${st?` <button type="button" class="link" data-wn="st" data-s="${st.id}">See a student</button>`:""}</li>
    <li><b>Recording</b> <span>letter and vowel mistakes in the mushaf; review counts only when you mark it; "Review only" pauses new hifz for one student.</span></li>
    <li><b>Plan sheets</b> <span>a month fits on one page for each student.</span></li></ul></div>`}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-wn]");if(!b)return;try{localStorage.setItem(WN_KEY,"1")}catch(_){}
  const k=b.dataset.wn;if(k==="quiz"){QZ=null;go({name:"quiz",id:b.dataset.c})}else if(k==="st")go({name:"student",id:b.dataset.s});else{const n=b.closest(".wnew");if(n)n.remove()}});
