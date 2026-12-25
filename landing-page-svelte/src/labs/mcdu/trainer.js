// MCDU trainer page: hardware, screen, guide panel and exercises. The model is in engine.js (pure), the exercises in levels.js.
// Language: /en/... (or ?lang=en in local dev) = English; anything else = Spanish. Spanish copy lives in the HTML and in
// engine.js, English overrides in i18n.js; exercises carry both languages.
import {S,E,P,SC,BX,draw,onActive,put,plan,clone,reset,restore,snapshot,lsk,key,clrAll as clearAll} from './engine.js'
import {AP,APPRS} from './navdb.js'
import {UIS,KEY_HELP,KEY_EX,STATIC_EN,HELP_EN,KEY_HELP_EN,KEY_EX_EN} from './i18n.js'
import {GLOSSES} from './glossary.js'
import {LEVELS,GROUPS,fill,rng,taskOf,count,loadLevel} from './levels.js'
import {grade,PASS,PER_ERROR,MAX_ERRORS,PER_HINT} from './score.js'
import {parse,expand,press,play} from './demo.js'
import {holdNm} from './pages-air.js'
import * as store from './progress.js'

const LANG=/^\/en(\/|$)/.test(location.pathname)||new URLSearchParams(location.search).get('lang')==='en'?'en':'es';
const UI=UIS[LANG], GLOSS=GLOSSES[LANG];

const FKEYS=[['DIR','DIR'],['PROG','PROG'],['PERF','PERF'],['INIT','INIT'],['DATA','DATA'],[null,''],['BRT','BRT'],
 ['FPLN','F-PLN'],['RADNAV','RAD<br>NAV'],['FUELPRED','FUEL<br>PRED'],['SECFPLN','SEC<br>F-PLN'],['ATC','ATC<br>COMM'],['MENU','MCDU<br>MENU'],['DIM','DIM']];

function buildHardware(){
  const lL=document.getElementById('lskL'), lR=document.getElementById('lskR');
  for(let n=1;n<=6;n++){ for(const [side,col] of [['L',lL],['R',lR]]){ const b=document.createElement('button'); b.className='lsk'; b.dataset.lsk=side+n; b.style.gridRow=String(2*n+1); b.setAttribute('aria-label','LSK '+side+n); col.appendChild(b); } }
  const fk=document.getElementById('fkeys');
  FKEYS.forEach(([k,l])=>{ const b=document.createElement('button'); b.className='key fn'+(k?'':' blank'); if(k){ b.dataset.k=k; b.innerHTML=l; b.setAttribute('aria-label',KEY_HELP[k][0]); } else b.tabIndex=-1; fk.appendChild(b); });
  const p3=document.getElementById('pad3');
  const L3=[['AIRPORT','AIR<br>PORT','fn'],[null],[null],['LEFT','←','arrow'],['UP','↑','arrow'],[null],['RIGHT','→','arrow'],['DOWN','↓','arrow'],[null],
    ['1','1','ch'],['2','2','ch'],['3','3','ch'],['4','4','ch'],['5','5','ch'],['6','6','ch'],['7','7','ch'],['8','8','ch'],['9','9','ch'],['.','.','ch'],['0','0','ch'],['+/-','+/-','ch sm']];
  L3.forEach(([k,l,c])=>{ const b=document.createElement('button'); b.className='key '+(k?c:'blank'); if(k){ b.dataset.k=k; b.innerHTML=l; b.setAttribute('aria-label',KEY_HELP[k]?KEY_HELP[k][0]:k); } else b.tabIndex=-1; p3.appendChild(b); });
  const p5=document.getElementById('pad5');
  const an=document.createElement('div'); an.className='annun'; an.innerHTML='<span class="light" id="lFail">FAIL</span><span class="light" id="lFm">FM</span><span class="light" id="lInd">IND</span><span class="light on-g" id="lRdy">RDY</span><span class="light">FM1</span><span class="light">FM2</span>'; p5.appendChild(an);
  'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').concat(['/','SP','OVFY','CLR']).forEach(k=>{ const b=document.createElement('button'); b.className='key ch'+(k.length>1?' sm':''); b.dataset.k=k; b.textContent=k; b.setAttribute('aria-label',k==='/'?UI.slash:k); p5.appendChild(b); });
}

/* =========================================================
   INPUT
   ========================================================= */
let demoing=false;
function pressLSK(k){
  if(S.explain){ explainLSK(k,true); return; }
  const pg=P[S.page]; lsk(k); countError(); if(E.has) explainLSK(k,false,pg);
  after();
}
function pressKey(k){ if(S.explain){ explainKey(k,true); return; } key(k); countError(); after(); }
function clrAll(){ if(S.explain) return; clearAll(); after(); }

/* =========================================================
   RENDER
   ========================================================= */
const rowsEl=document.getElementById('rows');
function esc(c){ return c==='<'?'&lt;':c==='>'?'&gt;':c==='&'?'&amp;':c; }
const escText=t=>String(t).replace(/[<>&]/g,esc);

// Longest alias first, so "SEC F-PLN" wins over "F-PLN" and "COST INDEX" over "CI".
const GLOSS_ALIAS=Object.entries(GLOSS).flatMap(([id,g])=>g.a.map(a=>[a,id])).sort((x,y)=>y[0].length-x[0].length);
const GLOSS_ID=new Map(GLOSS_ALIAS);
// No letter/digit before; no letter after (so FL350, VOR1 and ILS08R still match, FLEX does not match FL).
const GLOSS_RE=new RegExp(`(?<![\\p{L}\\p{N}])(${GLOSS_ALIAS.map(([a])=>a.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')})(?!\\p{L})`,'gu');
// Escapes plain text and turns the first mention of each glossary term into a tooltip button.
function gloss(text){
  text=String(text); const seen=new Set(); let out='', last=0;
  for(const m of text.matchAll(GLOSS_RE)){
    const id=GLOSS_ID.get(m[1]);
    out+=escText(text.slice(last,m.index));
    out+=seen.has(id)?escText(m[1]):`<button type="button" class="term" data-term="${id}">${escText(m[1])}</button>`;
    seen.add(id); last=m.index+m[1].length;
  }
  return out+escText(text.slice(last));
}
function render(){
  draw();
  // scratchpad
  if(S.msg) put(13,0,S.msg.t.slice(0,24),S.msg.c||'w'); else if(S.scratch) put(13,0,S.scratch,S.scratch==='CLR'?'w':'w');
  let h='';
  for(const row of SC){ h+='<div class="row">'; for(const c of row){ if(c.c===BX) h+=`<span class="c bx k-${c.k}"></span>`; else h+=`<span class="c k-${c.k}${c.s?' s':''}">${esc(c.c)}</span>`; } h+='</div>'; }
  rowsEl.innerHTML=h; rowsEl.style.filter=`brightness(${S.brt})`;
  document.getElementById('lFm').className='light'+(S.msg?' on-a':'');
  renderPageHelp(); renderTaskbar();
}

/* =========================================================
   GUIDE PANEL
   ========================================================= */
const insp=document.getElementById('inspector');
function setInspector(tag,title,sub,body,ex){
  insp.innerHTML=`<h3>${tag?`<span class="tag">${tag}</span>`:''}${title}${sub?` <span style="color:var(--muted);font-weight:400;font-size:13px">· ${sub}</span>`:''}</h3><p>${body}</p>${ex?`<p class="ex">${ex}</p>`:''}`;
}
function idleInspector(){ setInspector('',UI.inspTitle,'', S.explain?UI.inspExplain:UI.inspIdle, ''); }
function explainKey(k,open){ const h=KEY_HELP[k]; if(h) setInspector(UI.keyTag,h[0],h[1],h[2],KEY_EX[k]||''); else if(/^[A-Z0-9]$/.test(k)) setInspector(UI.keyTag,k,UI.keyboard,UI.typeChar(k),''); if(open) openPanel('guide'); }
function explainLSK(key,open,pg=P[S.page]){ const t=escText((pg.help&&pg.help[key])||UI.noFn); setInspector(key,UI.lskName(key[0],key[1]),pg.name,t,''); if(open) openPanel('guide'); }
let lastHelpPage=null;
function renderPageHelp(){
  if(lastHelpPage===S.page) return; lastHelpPage=S.page;
  const pg=P[S.page];
  document.getElementById('pgTitle').textContent=UI.thisPage+' · '+pg.name;
  document.getElementById('pgDesc').innerHTML=gloss(pg.help.d);
  const ul=document.getElementById('pgFields'); ul.innerHTML='';
  const keys=['L1','R1','L2','R2','L3','R3','L4','R4','L5','R5','L6','R6'].filter(k=>pg.help[k]);
  if(pg.slew) keys.push('←→'); if(pg.scroll) keys.push('↑↓');
  keys.forEach(k=>{ const li=document.createElement('li'); const txt=k==='←→'?(P[S.page]===P.INITA?UI.toInitB:UI.toInitA):k==='↑↓'?UI.scrollList:pg.help[k];
    li.innerHTML=`<span class="lk">${k}</span><span>${gloss(txt)}</span>`; li.dataset.lk=k;
    li.addEventListener('mouseenter',()=>hl(k,true)); li.addEventListener('mouseleave',()=>hl(k,false)); ul.appendChild(li); });
  syncTip();
}
function hl(k,on){ let sel=null; if(/^[LR]\d$/.test(k)) sel=`[data-lsk="${k}"]`; else if(k==='←→') sel='[data-k="LEFT"],[data-k="RIGHT"]'; else if(k==='↑↓') sel='[data-k="UP"],[data-k="DOWN"]'; if(sel) document.querySelectorAll(sel).forEach(b=>b.classList.toggle('hl',on)); }

/* =========================================================
   EXERCISES
   ========================================================= */
// run: the exercise being done. {i: level, at: task, d: data, solo: without hints, errors, helped, snap: state at the start of the task,
// answered: the question about the message; in graded flights, results: [{right,total}], failed: names of the entries that did not match, hints}
let run=null, viewing=0, hintOpen=false, whyOpen=false;
const tx=o=>typeof o==='object'&&o?o[LANG]:String(o);
const T=o=>gloss(fill(tx(o),run?.d));
const best=store.load();
const lv=()=>run&&LEVELS[run.i];
const cur=()=>taskOf(lv(),run.at,run.d);

async function startLevel(i,{solo=false,at=0}={}){
  stopDemo(); const L=LEVELS[i]; if(L.graded&&!L.tasks) try{ await loadLevel(L); }catch{ toast(UI.loadError,true); return; }
  const d=solo&&L.vary?L.vary(rng(Date.now()%2147483647)):L.data||{};
  reset({explain:S.explain,brt:S.brt}); L.setup(d);
  run={i,at:-1,d,solo,errors:0,helped:at>0&&!!best[L.id]?.aid,hints:0,results:[]}; nextTask(); run.snap=snapshot(); viewing=i; hintOpen=whyOpen=false; lastHelpPage=null;
  while(run.at<at) solveNow();
  after(); renderLevels(); toast(`${UI.lvl(i+1)}: ${tx(L.name)}`,true);
  if(window.matchMedia('(max-width: 980px)').matches){ closePanel(); document.getElementById('taskbar').scrollIntoView({block:'start'}); }
}
/** Solves the current task silently, from the state in which it began. */
function solveNow(){ restoreTask(); play(fill(cur().demo,run.d)); nextTask(); run.snap=snapshot(); }
/** One task further; `pre` moves the aircraft to where the next one starts. */
function nextTask(){ run.at++; run.answered=false; run.failed=run.wrong=null; const T=cur(); if(T?.pre) onActive(()=>T.pre(run.d)); }
function restoreTask(){ const {explain,brt}=S; restore(run.snap); S.explain=explain; S.brt=brt; }
function countError(){ if(run&&!demoing&&E.error&&run.at<count(lv())) run.errors++; }
function checkTasks(){
  if(!run||demoing||lv().graded) return; const n=count(lv()); let adv=false;
  while(run.at<n&&(!cur().ask||run.answered)&&onActive(()=>cur().ok(run.d))){ nextTask(); adv=true; }
  if(adv) advanced();
}
function advanced(){
  const L=lv(), n=L.tasks.length, end=run.at===n; run.snap=snapshot(); hintOpen=whyOpen=false;
  if(!L.graded) store.save(best,L.id,run.at,{solo:end&&run.solo&&!run.errors,own:end&&!run.helped,aid:run.helped}); else if(end) store.save(best,L.id,n,{grade:grade(run).score});
  toast(end?UI.lvlDone(run.i+1):UI.taskDone); renderLevels();
  document.dispatchEvent(new CustomEvent('mcdu:task-complete'));
}

/* "Show me": back to the start of the task, then its keys one by one, each one lit. */
let demoT=null;
function stopDemo(){ clearTimeout(demoT); if(demoing){ demoing=false; document.body.classList.remove('demoing'); } }
function showMe(){
  if(!run||demoing||S.explain) return; restoreTask(); demoing=true; run.helped=true; run.answered=true; if(lv().graded) shown(); document.body.classList.add('demoing');
  const toks=parse(fill(cur().demo,run.d)); let q=[];
  if(window.matchMedia('(max-width: 980px)').matches){ closePanel(); document.getElementById('taskbar').scrollIntoView({block:'start'}); }
  const step=()=>{
    while(!q.length&&toks.length) q=expand(toks.shift());
    if(!q.length){ stopDemo(); after(); return; }
    const k=q.shift(), isL=/^[LR][1-6]$/.test(k), pg=P[S.page];
    flash(isL?`[data-lsk="${k}"]`:`[data-k="${CSS.escape(k)}"]`,420); press(k); if(isL) explainLSK(k,false,pg); else explainKey(k,false);
    after(); demoT=setTimeout(step,k.length===1?260:900);
  };
  after(); demoT=setTimeout(step,500);
}
function skipTask(){ stopDemo(); run.helped=true; if(lv().graded) shown(); solveNow(); advanced(); after(); }

/* Graded flights: nothing advances by itself. Check compares every entry of the phase; only the first one counts. */
const items=()=>cur().items;
const shown=()=>{ run.results[run.at]??={right:0,total:items().length}; };
function checkPhase(){
  const bad=onActive(()=>items().filter(x=>!x.ok(run.d))); run.results[run.at]??={right:items().length-bad.length,total:items().length};
  if(bad.length){ run.failed=bad.map(x=>x.n); renderTaskbar(); renderLevels(); return; }
  nextTask(); advanced(); after();
}
/** The question about the message: a wrong answer counts as an error. */
function answer(k){ const ok=k===cur().ask.a; if(ok){ run.answered=true; run.wrong=null; } else { run.errors++; run.wrong=k; } after(); renderLevels(); }
const pts=n=>n.toFixed(n%1?1:0);
function gradeHtml(){
  const g=grade(run), rows=run.results.map((r,i)=>`<li>${UI.phase(i+1)}: ${UI.ofItems(r.right,r.total)}</li>`).join('');
  return `<div class="grade ${g.score>=PASS?'pass':'fail'}"><b>${g.score}</b><span>${UI.gradeText(g.score>=PASS,PASS)}</span></div><ul class="grade-rows"><li>${UI.gradeData(g.right,g.total)}</li><li>${UI.gradeErrors(run.errors,g.lost.errors)}</li><li>${UI.gradeHints(run.hints,g.lost.hints)}</li></ul><details class="sheet"><summary>${UI.byPhase}</summary><ul class="grade-rows">${rows}</ul></details>`;
}

/* Plain-data copy of the visible flight plan for the 3D map tab (fpln3d/tab.js), sent after every interaction. */
function planSnapshot(){
  const items=clone(plan()).map(x=>x.t==='hold'?{...x,nm:holdNm(x)}:x), dest=items.find(x=>x.kind==='dest')?.id;
  const appr=S.arr.appr&&dest?(APPRS[dest]||[]).find(a=>a.n===S.arr.appr):null;
  const ids=[...new Set(items.filter(x=>x.kind==='orig'||x.kind==='dest').map(x=>x.id))].filter(id=>AP[id]);
  return {items,tmpy:!!S.tmpy,crz:S.air&&/DES|APPR|GA/.test(S.air.phase)?S.air.alt/100:S.init.crz,steps:clone(S.steps),startAlt:S.air?S.air.alt:null,depRwy:S.dep.rwy,arrRwy:appr?appr.rwy:null,airports:Object.fromEntries(ids.map(id=>[id,clone(AP[id])]))};
}
function publishPlan(){ const snap=onActive(planSnapshot); window.__mcduPlan=snap; document.dispatchEvent(new CustomEvent('mcdu:plan',{detail:snap})); }
function after(){ checkTasks(); render(); syncTip(); publishPlan(); }

const tb=document.getElementById('taskbar');
let sheetOpen=true;
const sheetHtml=()=>{ const f=cur().sheet||lv().sheet; if(!f) return ''; const rows=f(run.d).map(([k,v])=>`<div><dt>${escText(tx(k))}</dt><dd>${escText(tx(v))}</dd></div>`).join('');
  return `<details class="sheet"${sheetOpen?' open':''}><summary>${UI.sheet}</summary><dl>${rows}</dl></details>`; };
const resultText=()=>run.solo?(run.errors?UI.soloErrors(run.errors):UI.soloClean):'';
const askHtml=q=>`<div class="ask"><p>${UI.askQ}</p>${q.opts.map((o,k)=>`<button class="btn${run.wrong===k?' wrong':''}" data-ans="${k}">${escText(tx(o))}</button>`).join('')}${run.wrong!=null?`<p class="ask-no">${UI.askNo}</p>`:''}</div>`;
const gradedHtml=()=>`${run.failed?`<div class="failed" role="status"><p>${UI.failed(run.failed.length)}</p><ul>${run.failed.map(x=>`<li>${escText(fill(tx(x),run.d))}</li>`).join('')}</ul></div>`:''}<div class="tb-btns"><button class="btn primary" id="tbCheck">${UI.check}</button>${run.failed?`<button class="btn" id="tbFix">${UI.fixIt}</button>`:''}</div>`;
function renderTaskbar(){
  if(!run){ tb.className='taskbar free'; tb.innerHTML=`<div class="tb-head"><span class="lvl">${UI.free}</span><button class="linkbtn" data-open="ex">${UI.pickEx}</button></div><div class="task">${UI.freeTask}</div>`; return; }
  const L=lv(), i=run.at, n=count(L), a=run.i, last=a===LEVELS.length-1;
  tb.className='taskbar'+(demoing?' demo':'');
  if(i>=n){
    tb.innerHTML=`<div class="tb-head"><span class="lvl">${UI.lvl(a+1)} · ${tx(L.name)} · ${UI.completed}</span><button class="linkbtn" data-open="ex">${UI.viewLevels}</button></div>${L.graded?gradeHtml():''}<div class="task">${L.graded?'':run.solo?resultText():last?UI.lastDone:UI.nextUp(a+2,tx(LEVELS[a+1].name))}</div><div class="tb-btns">${last?'':`<button class="btn primary" id="nextLv">${UI.startNext(a+2)}</button>`}<button class="btn" id="soloLv">${L.graded?UI.again:UI.solo}</button></div>`;
    const nb=document.getElementById('nextLv'); if(nb) nb.onclick=()=>startLevel(a+1);
    document.getElementById('soloLv').onclick=()=>startLevel(a,{solo:true}); return; }
  const K=cur(), G=L.graded;
  const links=demoing?`<button class="linkbtn" id="tbStop">${UI.stopDemo}</button>`:run.solo&&!G?`<span class="tb-solo">${UI.soloTag}</span>`:`<button class="linkbtn" id="tbHint">${hintOpen?UI.hideHint:UI.hint}</button>${G?'':`<button class="linkbtn" id="tbWhy">${whyOpen?UI.hideWhy:UI.why}</button>`}<button class="linkbtn" id="tbShow">${UI.showMe}</button>`;
  tb.innerHTML=`<div class="tb-head"><span class="lvl">${UI.lvl(a+1)} · ${G?UI.phaseOf(i+1,n):UI.taskOf(i+1,n)}</span><span class="tb-links">${links}</span></div><div class="task">${T(K.t)}</div>${hintOpen?`<div class="hint">${T(K.h)}</div>`:''}${whyOpen||(G&&run.failed)?`<div class="why">${T(K.w)}</div>`:''}${K.ask&&!run.answered&&!demoing?askHtml(K.ask):''}${sheetHtml()}${G&&!demoing?gradedHtml():''}`;
  tb.querySelectorAll('[data-ans]').forEach(b=>b.onclick=()=>answer(+b.dataset.ans));
  const on=(id,f)=>{ const b=document.getElementById(id); if(b) b.onclick=f; };
  on('tbCheck',checkPhase); on('tbFix',skipTask);
  on('tbHint',()=>{ hintOpen=!hintOpen; if(G&&hintOpen&&run.hinted!==run.at){ run.hinted=run.at; run.hints++; } renderTaskbar(); renderLevels(); }); on('tbWhy',()=>{ whyOpen=!whyOpen; renderTaskbar(); renderLevels(); });
  on('tbShow',showMe); on('tbStop',()=>{ stopDemo(); restoreTask(); after(); });
  const sh=tb.querySelector('.sheet'); if(sh) sh.ontoggle=()=>{ sheetOpen=sh.open; };
  syncTip();
}
function renderLevels(){
  const box=document.getElementById('levels'); box.innerHTML=''; let group=null, grid=null;
  LEVELS.forEach((L,i)=>{
    if(L.group!==group){ group=L.group; const h=document.createElement('h3'); h.className='lv-group'; h.textContent=tx(GROUPS[group]); grid=document.createElement('div'); grid.className='levels'; box.append(h,grid); }
    const act=run?.i===i, n=count(L), b=best[L.id]||{}, d=Math.max(b.done||0,act?run.at:0), el=document.createElement('button');
    el.className='lv'+(act?' active':''); el.setAttribute('aria-current',viewing===i?'true':'false');
    el.innerHTML=`<span class="n"><span>${UI.lvl(i+1)}</span><span>${act&&run.at<n?UI.inProgress:L.graded&&b.grade!=null?b.grade+'/100':d>=n?(b.solo?'★ ✓':'✓'):d+'/'+n}</span></span><span class="t">${tx(L.name)}</span><span class="bar"><i style="width:${d/n*100}%"></i></span>`;
    if(b.solo) el.title=UI.soloBadge;
    el.onclick=()=>{ viewing=i; renderLevels(); document.getElementById('lvcard').scrollIntoView({block:'nearest'}); }; grid.appendChild(el); });
  const L=LEVELS[viewing], c=document.getElementById('lvcard'), isAct=run?.i===viewing, n=count(L), saved=best[L.id]?.done||0, done=isAct?run.at:saved, d=isAct?run.d:L.data;
  const G=o=>gloss(fill(tx(o),d||{}));
  let h=`<h3>${UI.lvl(viewing+1)} · ${tx(L.name)}</h3><p class="intro">${G(L.intro)}</p><div class="actions">`;
  h+=isAct?`<button class="btn" id="lvRestart">${UI.restartLv}</button><button class="btn ghost" id="lvFree">${UI.exitFree}</button>`
    :(saved>0&&saved<n&&!L.graded?`<button class="btn primary" id="lvResume">${UI.resume(saved+1)}</button><button class="btn" id="lvStart">${UI.fromStart}</button>`:`<button class="btn primary" id="lvStart">${UI.startLv(viewing+1)}</button>`);
  if((L.vary||L.graded)&&!(isAct&&(run.solo||L.graded)&&done<n)) h+=`<button class="btn" id="lvSolo">${L.graded?UI.otherData:UI.solo}</button>`;
  h+='</div>';
  if(isAct&&done>=n) h+=`<div class="complete">${UI.lvComplete} ${run.solo?resultText():viewing<LEVELS.length-1?UI.lvMore:UI.allDone}</div>`;
  if(L.graded) h+=`<p class="note">${UI.gradeNote(PASS,PER_ERROR,MAX_ERRORS,PER_HINT)}</p>`;
  h+='<ol class="tasks">';
  // A flight does not show the phases ahead: the clearances come one at a time.
  if(!L.graded||isAct) L.tasks.forEach((_,j)=>{ if(L.graded&&j>done) return; const K=taskOf(L,j,d), st=j<done?'done':(isAct&&j===done?'cur':''); h+=`<li class="${st}"><span class="st">${j<done?'✓':(st==='cur'?'▸':j+1)}</span><div><div>${G(K.t)}</div>`;
    if(st==='cur'&&!run.solo&&!L.graded){ h+=hintOpen?`<div class="h">${G(K.h)}</div>`:''; h+=whyOpen?`<div class="w">${G(K.w)}</div>`:''; h+=`<div class="row-actions"><button class="linkbtn" data-act="hint">${hintOpen?UI.hideHint:UI.showHint}</button><button class="linkbtn" data-act="why">${whyOpen?UI.hideWhy:UI.why}</button><button class="linkbtn" data-act="show">${UI.showMe}</button><button class="linkbtn" data-act="skip">${UI.skip}</button></div>`; }
    h+='</div></li>'; });
  h+='</ol>';
  if(!isAct) h+=`<p class="note">${L.graded?UI.coldNote:UI.startNote(viewing>1)} ${L.vary&&!L.graded?UI.soloNote:''}</p>`;
  c.innerHTML=h;
  const on=(id,f)=>{ const b=document.getElementById(id); if(b) b.onclick=f; };
  on('lvStart',()=>startLevel(viewing)); on('lvRestart',()=>startLevel(viewing,{solo:run.solo})); on('lvResume',()=>startLevel(viewing,{at:saved})); on('lvSolo',()=>startLevel(viewing,{solo:true}));
  on('lvFree',()=>{ stopDemo(); run=null; renderLevels(); render(); });
  const acts={hint:()=>{ hintOpen=!hintOpen; renderLevels(); renderTaskbar(); },why:()=>{ whyOpen=!whyOpen; renderLevels(); renderTaskbar(); },show:showMe,skip:skipTask};
  c.querySelectorAll('[data-act]').forEach(b=>b.onclick=acts[b.dataset.act]);
  syncTip();
}

/* =========================================================
   PANEL, TOAST, EVENTS
   ========================================================= */
const panel=document.getElementById('panel');
function setTab(t){
  const tabs={guide:['tabGuide','guideBody'],ex:['tabEx','exBody'],map:['tabMap','mapBody']};
  for(const [k,[tab,body]] of Object.entries(tabs)){ document.getElementById(tab).setAttribute('aria-selected',k===t); document.getElementById(body).hidden=k!==t; }
  document.dispatchEvent(new CustomEvent('mcdu:tab',{detail:t}));
}
function openPanel(t){ setTab(t); panel.classList.add('open'); }
function closePanel(){ panel.classList.remove('open'); }
document.getElementById('tabGuide').onclick=()=>setTab('guide');
document.getElementById('tabEx').onclick=()=>setTab('ex');
document.getElementById('tabMap').onclick=()=>setTab('map');
document.getElementById('closeSheet').onclick=closePanel;
document.addEventListener('click',e=>{ const o=e.target.closest('[data-open]'); if(o) openPanel(o.dataset.open); });

let toastT;
function toast(msg,neutral){ const t=document.getElementById('toast'); t.textContent=msg; t.style.background=neutral?'var(--cyan)':'var(--green)'; t.classList.add('show'); clearTimeout(toastT); toastT=setTimeout(()=>t.classList.remove('show'),1800); }

const mcdu=document.getElementById('mcdu');
let holdT=null, held=false;
mcdu.addEventListener('pointerdown',e=>{ const b=e.target.closest('[data-k="CLR"]'); if(!b) return; held=false; holdT=setTimeout(()=>{ held=true; if(!demoing) clrAll(); },550); });
['pointerup','pointerleave','pointercancel'].forEach(ev=>mcdu.addEventListener(ev,()=>{ clearTimeout(holdT); }));
mcdu.addEventListener('click',e=>{
  if(demoing) return;
  const l=e.target.closest('[data-lsk]'); if(l){ pressLSK(l.dataset.lsk); return; }
  const k=e.target.closest('[data-k]'); if(k){ if(k.dataset.k==='CLR'&&held){ held=false; return; } pressKey(k.dataset.k); }
});
const fine=window.matchMedia('(hover: hover) and (pointer: fine)');

/* Glossary tooltip: one floating element shared by every .term button (hover/focus on desktop, tap on touch). */
const tip=document.createElement('div'); tip.id='glossTip'; tip.className='gloss-tip'; tip.setAttribute('role','tooltip'); tip.hidden=true; document.body.appendChild(tip);
let tipFor=null, tipAt=0;
function showTip(btn){
  const g=GLOSS[btn.dataset.term]; if(!g) return;
  if(tipFor&&tipFor!==btn) tipFor.removeAttribute('aria-describedby');
  tipFor=btn; tipAt=Date.now(); btn.setAttribute('aria-describedby','glossTip');
  tip.innerHTML=`<b>${escText(g.n)}</b><span>${escText(g.d)}</span>`; tip.hidden=false;
  const r=btn.getBoundingClientRect(), w=tip.offsetWidth, h=tip.offsetHeight, vw=document.documentElement.clientWidth;
  tip.style.left=Math.max(16,Math.min(r.left+r.width/2-w/2,vw-16-w))+'px';
  tip.style.top=(r.bottom+8+h>innerHeight&&r.top-8-h>0?r.top-8-h:r.bottom+8)+'px';
}
function hideTip(){ if(tipFor) tipFor.removeAttribute('aria-describedby'); tipFor=null; tip.hidden=true; }
function syncTip(){ if(tipFor&&!tipFor.isConnected) hideTip(); }
document.addEventListener('mouseover',e=>{ if(!fine.matches) return; const t=e.target.closest('.term'); if(t) showTip(t); });
document.addEventListener('mouseout',e=>{ if(!fine.matches) return; const t=e.target.closest('.term'); if(t&&t===tipFor&&document.activeElement!==t) hideTip(); });
document.addEventListener('focusin',e=>{ const t=e.target.closest?.('.term'); if(t) showTip(t); });
document.addEventListener('focusout',e=>{ if(e.target===tipFor) hideTip(); });
document.addEventListener('click',e=>{
  const t=e.target.closest('.term');
  // A tap may already have shown it through focus; only a later tap on the same term closes it.
  if(t){ if(t===tipFor&&!fine.matches&&Date.now()-tipAt>400) hideTip(); else showTip(t); return; }
  if(tipFor) hideTip();
});
document.addEventListener('keydown',e=>{ if(e.key==='Escape'&&tipFor) hideTip(); });

/* Glossary panel: the whole GLOSS, alphabetical, with an accent/case-insensitive filter. */
const glDialog=document.getElementById('glDialog'), glSearch=document.getElementById('glSearch'), glList=document.getElementById('glList');
const fold=t=>t.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const glItems=Object.values(GLOSS).map(g=>{
  const [, name]=g.n.split(' — '), el=document.createElement('div'); el.className='gl-item';
  el.innerHTML=`<dt>${escText(g.a[0])}${name?` <span>${escText(name)}</span>`:''}</dt><dd>${escText(g.d)}</dd>`;
  return {el, key:fold([...g.a,g.n,g.d].join(' ')), sort:fold(g.a[0])};
}).sort((x,y)=>x.sort.localeCompare(y.sort));
glItems.forEach(it=>glList.appendChild(it.el));
function filterGlossary(){
  const q=fold(glSearch.value.trim()); let n=0;
  glItems.forEach(it=>{ const show=!q||it.key.includes(q); it.el.hidden=!show; if(show) n++; });
  document.getElementById('glCount').textContent=UI.terms(n,glItems.length);
  document.getElementById('glEmpty').hidden=n>0;
}
glSearch.addEventListener('input',filterGlossary);
document.getElementById('glossaryBtn').onclick=()=>{ hideTip(); filterGlossary(); glDialog.showModal(); glSearch.focus(); };
document.getElementById('glClose').onclick=()=>glDialog.close();
// The dialog box itself only receives the click when it lands on the backdrop (content sits in .gl-body).
glDialog.addEventListener('click',e=>{ if(e.target===glDialog) glDialog.close(); });
addEventListener('scroll',()=>{ if(tipFor) hideTip(); },true);
addEventListener('resize',()=>{ if(tipFor) hideTip(); });
mcdu.addEventListener('mouseover',e=>{ if(!fine.matches) return; const l=e.target.closest('[data-lsk]'); if(l){ explainLSK(l.dataset.lsk,false); return; } const k=e.target.closest('[data-k]'); if(k) explainKey(k.dataset.k,false); });
mcdu.addEventListener('focusin',e=>{ const l=e.target.closest('[data-lsk]'); if(l){ explainLSK(l.dataset.lsk,false); return; } const k=e.target.closest('[data-k]'); if(k) explainKey(k.dataset.k,false); });

function flash(sel,ms=110){ const b=document.querySelector(sel); if(!b) return; b.classList.add('pressed'); if(ms>200) b.classList.add('hl'); setTimeout(()=>b.classList.remove('pressed','hl'),ms); }
document.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey) return;
  if(document.getElementById('fbDialog')?.open||glDialog.open) return; // typing in a panel must not drive the MCDU
  const tag=(e.target.tagName||'').toLowerCase(); if(tag==='input'||tag==='textarea') return;
  if((e.key===' '||e.key==='Enter')&&(tag==='button'||tag==='summary')) return;
  if(demoing) return;
  const map={ArrowLeft:'LEFT',ArrowRight:'RIGHT',ArrowUp:'UP',ArrowDown:'DOWN',Backspace:'CLR',' ':'SP','-':'+/-'};
  let k=map[e.key];
  if(e.key==='Delete'){ e.preventDefault(); clrAll(); return; }
  if(!k&&e.key.length===1&&/[a-zA-Z0-9./]/.test(e.key)) k=e.key.toUpperCase();
  if(e.key==='+'){ e.preventDefault(); if(S.explain) explainKey('+/-',true); else { key('+/-'); key('+/-'); after(); } return; }
  if(!k) return; e.preventDefault(); flash(`[data-k="${CSS.escape(k)}"]`); pressKey(k);
});

const exBtn=document.getElementById('explainBtn');
exBtn.onclick=()=>{ S.explain=!S.explain; exBtn.setAttribute('aria-pressed',S.explain); idleInspector(); if(S.explain) openPanel('guide'); };
document.getElementById('resetBtn').onclick=()=>{ stopDemo(); lastHelpPage=null; if(run) startLevel(run.i,{solo:run.solo}); else { reset({explain:S.explain}); after(); } toast(UI.mcduReset,true); };

/* =========================================================
   I18N — English overrides (Spanish is the inline default)
   ========================================================= */
function applyLanguage(){
  if(LANG!=='en') return;
  const lang=document.getElementById('langLink'), back=document.getElementById('backLink');
  for(const k in HELP_EN) P[k].help=HELP_EN[k];
  for(const k in KEY_HELP_EN) KEY_HELP[k][2]=KEY_HELP_EN[k];
  Object.assign(KEY_EX,KEY_EX_EN);
  // <head> metadata for /en/ is written statically at build time (scripts/localize-heads.mjs).
  document.documentElement.lang='en';
  document.querySelectorAll('[data-i18n]').forEach(el=>{ el.textContent=STATIC_EN[el.dataset.i18n]; });
  document.querySelectorAll('[data-i18n-html]').forEach(el=>{ el.innerHTML=STATIC_EN[el.dataset.i18nHtml]; });
  document.querySelectorAll('[data-i18n-attr]').forEach(el=>{ const [attr,key]=el.dataset.i18nAttr.split(':'); el.setAttribute(attr,STATIC_EN[key]); });
  lang.href='/labs/mcdu-trainer/'; lang.lang='es'; lang.textContent='ES'; lang.setAttribute('aria-label','Cambiar a español');
  back.href='/en/labs/';
  document.getElementById('ldgLink').href='/en/labs/landing-trainer/';
}

applyLanguage(); buildHardware(); idleInspector(); renderLevels(); after();
