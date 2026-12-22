/* ---------- Shell ---------- */
const NAV = [
  ['today',"Aujourd'hui",'today','#FF453A'],
  ['planning','Planning','calendar','#5E5CE6'],
  ['dashboard','Statistiques','chart','#5E5CE6'],
  ['progress','Progresser','trendUp','#FF9F0A'],
  ['learn','Formations','graduation','#FF375F'],
  ['money','Argent','wallet','#30D158'],
  ['journal','Journal','book','#BF5AF2'],
  ['focus','Focus','timer','#40C8E0'],
  ['gym','Gym','dumbbell','#FF9F0A'],
  ['settings','Réglages','gear','#8E8E93'],
];
const TABS = ['today','progress','learn','money'];
/* Progresser = 3 tabs. Each one keeps its own view (goals / habits / nofap). */
const PROG = [['goals','objectifs','Objectifs','target'],['habits','habitudes','Habitudes','repeat'],['nofap','discipline','Discipline','shield']];
const isProg = v => PROG.some(t => t[0]===v);
let progLast = 'goals';
/* URLs (hash, so a reload works with a plain file server). Old URLs redirect. */
const ROUTES = { today:'aujourdhui', planning:'planning', dashboard:'statistiques', learn:'formations', money:'argent', journal:'journal', focus:'focus', gym:'gym', settings:'reglages',
  goals:'progresser/objectifs', habits:'progresser/habitudes', nofap:'progresser/discipline' };
const ROUTE_ALIASES = { '':'today', 'progresser':'goals', 'goals':'goals', 'objectifs':'goals', 'habits':'habits', 'habitudes':'habits', 'nofap':'nofap', 'discipline':'nofap', 'dashboard':'dashboard', 'stats':'dashboard', 'settings':'settings', 'money':'money', 'learn':'learn', 'today':'today', 'coach':'coach' };
function viewFromHash(){
  const h = decodeURIComponent(location.hash.replace(/^#\/?/, '')).replace(/\/+$/, '').toLowerCase();
  const hit = Object.entries(ROUTES).find(([, r]) => r === h);
  return hit ? hit[0] : (ROUTE_ALIASES[h] ?? null);
}
function syncHash(){
  const want = '#/' + (ROUTES[view] || ROUTES.today);
  if(location.hash !== want) history[location.hash ? 'pushState' : 'replaceState'](null, '', want);
}
window.addEventListener('popstate', () => { const v = viewFromHash(); if(v && user && $('#main') && v !== view){ view = v; render(); } });
function renderShell(){
  $('#root').innerHTML = `<div class="app">
    <aside class="side">
      <div class="brand">${appIcon(34)}${wordmark()}<button class="sidetg" id="sideTg" type="button"></button></div>
      ${NAV.map(([k,l,i,c])=> k==='progress'
        ? `<div class="navgrp ${ls.get('navsub_closed')?'closed':''}" role="group" aria-labelledby="nav-progress"><div class="navhead"><button class="nav grp" id="nav-progress" data-v="progress" title="${l}"><span class="ni">${ic(i,19)}</span><span>${l}</span><span class="cnt" id="cnt-progress"></span></button><button type="button" class="navchev" id="navChev" aria-controls="navSub" aria-expanded="${!ls.get('navsub_closed')}" aria-label="${ls.get('navsub_closed')?'Afficher':'Masquer'} Objectifs, Habitudes et Discipline">${ic('chevD',16)}</button></div><div class="navsub" id="navSub">${PROG.map(([pk,,pl,pi]) => `<button class="nav sub" data-v="${pk}" title="${pl}" aria-label="${pl}"><span class="ni">${ic(pi,17)}</span><span>${pl}</span>${pk==='goals' ? '<span class="cnt" id="cnt-goals"></span>' : ''}</button>`).join('')}</div></div>`
        : `<button class="nav" data-v="${k}" title="${l}" aria-label="${l}"><span class="ni">${ic(i,19)}</span><span>${l}</span><span class="cnt" id="cnt-${k}"></span></button>`).join('')}
      <div class="lvl" id="sideLvl"></div>
    </aside>
    <main class="main" id="main"></main>
    <nav class="tabbar">${TABS.map(k=>{const n=NAV.find(x=>x[0]===k);return `<button data-v="${k}">${ic(n[2],24)}${n[1]}</button>`}).join('')}<button id="tabMore">${ic('more',24)}Plus</button></nav>
    ${coachShell()}
  </div>`;
  coachBind();
  $$('[data-v]').forEach(b => b.onclick = () => go(b.dataset.v));
  $('#sideTg').onclick = toggleSide; sideTgSync();
  $('#navChev') && ($('#navChev').onclick = () => { const g = $('#navChev').closest('.navgrp'), closed = !g.classList.contains('closed'); g.classList.toggle('closed', closed); ls.set('navsub_closed', closed ? 1 : ''); $('#navChev').setAttribute('aria-expanded', String(!closed)); $('#navChev').setAttribute('aria-label', `${closed?'Afficher':'Masquer'} Objectifs, Habitudes et Discipline`); });
  $('#tabMore').onclick = () => {
    openSheet('Plus', `<div class="group" style="margin-top:14px">${NAV.filter(n=>!TABS.includes(n[0])).map(([k,l,i,c])=>`<button class="cell btnc" style="color:var(--text)" data-more="${k}"><span class="ni" style="color:var(--text2)">${ic(i,20)}</span><span class="lab">${l}</span>${ic('chevR',16)}</button>`).join('')}</div>`);
    $$('[data-more]').forEach(b => b.onclick = () => { closeModal(); go(b.dataset.more); });
  };
}
function go(v){ if(v==='progress') v = progLast; jFlush(); if(v==='learn' && view==='learn') learnSel = null; view = v; render(); window.scrollTo({top:0}); }
function renderSide(){
  const L = levelInfo(); if(!$('#sideLvl')) return;
  $('#sideLvl').innerHTML = `<button type="button" class="lvlbtn" id="sideRank" aria-label="Voir les rangs VOW : ${L.name}, ${L.xp} XP">${rankBadge(L.i, 34)}<span style="flex:1;min-width:0"><span class="row between"><b style="font-size:14px">${L.name}</b><span class="muted small num">${L.xp} XP</span></span><span class="bar" style="display:block;margin:8px 0 5px;height:6px"><i style="width:${L.pct}%;background:var(--accent)"></i></span><span class="muted" style="font-size:12px">${L.nextName ? `${L.toNext} XP avant ${L.nextName}` : 'Rang maximum'}</span></span></button>`;
  $('#sideRank').onclick = rankInfo;
  const today = localDate();
  const left = activeHabits().filter(h=>hStatus(h,today)==='miss').length + S.tasks.filter(t=>t.task_date===today && !t.done).length;
  $('#cnt-today').textContent = left || '';
  $('#cnt-progress').textContent = S.goals.filter(g=>g.status==='active').length || '';
  if($('#cnt-goals')) $('#cnt-goals').textContent = S.goals.filter(g=>g.status==='active').length || '';
  $('#cnt-learn').textContent = S.programs.filter(p=>p.status==='active').length || '';
}
function render(){
  if(view==='coach'){ view = 'today'; setTimeout(() => coachOpen(true), 60); }
  if(isProg(view)) progLast = view;
  const navKey = isProg(view) ? 'progress' : view;
  $$('[data-v]').forEach(b => { const on = b.classList.contains('grp') ? false : b.closest('.side') ? b.dataset.v===view : b.dataset.v===navKey; b.classList.toggle('on', on); b.setAttribute('aria-current', on ? 'page' : 'false'); });
  $('#nav-progress')?.classList.toggle('in', isProg(view));
  $('#tabMore')?.classList.toggle('on', !TABS.includes(navKey));
  syncHash();
  renderSide();
  const m = $('#main'); if(m && m.dataset.view !== view){ m.dataset.view = view; m.classList.remove('enter'); void m.offsetWidth; m.classList.add('enter'); }
  Object.values(charts).forEach(c => c.destroy()); for(const k in charts) delete charts[k];
  Chart.defaults.color = cv('--text2'); Chart.defaults.borderColor = cv('--sep');
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily; Chart.defaults.font.size = 12; Chart.defaults.maintainAspectRatio = false;
  (VIEWS[view] || VIEWS.today)();
  if(isProg(view) && m){
    m.insertAdjacentHTML('afterbegin', `<nav class="ptabs" aria-label="Progresser"><div class="seg" role="tablist">${PROG.map(([k,,l]) => `<button type="button" role="tab" class="${k===view?'on':''}" aria-selected="${k===view}" data-ptab="${k}">${l}</button>`).join('')}</div></nav>`);
    $$('[data-ptab]').forEach(b => b.onclick = () => go(b.dataset.ptab));
    const tl = $('.ptabs [role=tablist]');
    tl.onkeydown = e => { const i = PROG.findIndex(t => t[0]===view), d = e.key==='ArrowRight' ? 1 : e.key==='ArrowLeft' ? -1 : 0; if(!d) return; e.preventDefault(); go(PROG[(i + d + PROG.length) % PROG.length][0]); $('.ptabs [aria-selected=true]')?.focus(); };
  }
}
const head = (title, sub, right='') => `<div class="head"><div><h1>${title}</h1>${sub?`<div class="sub">${sub}</div>`:''}</div><div class="row wrap">${right}</div></div>`;

/* ---------- Modal / sheet ---------- */
function openModal(title, bodyHtml, onSubmit, submitLabel='OK'){
  $('#modal').innerHTML = `<form id="mform" novalidate><div class="mhead"><button type="button" class="link" id="mcancel">Annuler</button><b>${esc(title)}</b><button class="link strong" id="msubmit">${esc(submitLabel)}</button></div><div class="mbody">${bodyHtml}</div></form>`;
  $('#overlay').classList.add('on');
  $('#mcancel').onclick = closeModal;
  $('#mform').onsubmit = async e => {
    e.preventDefault();
    const req = [...e.target.querySelectorAll('[required]')].find(x => !x.value.trim()); if(req){ req.focus(); return toast('Champ obligatoire manquant','err'); }
    const btn = $('#msubmit'); btn.disabled = true;
    try { const fd = new FormData(e.target); await onSubmit(Object.fromEntries(fd), fd); closeModal(); render(); }
    catch(err){ if(err?.message && !err._t) toast(err.message,'err'); }
    finally { if(btn) btn.disabled = false; }
  };
  setTimeout(()=>$('#mform input:not([type=radio]):not([type=checkbox])')?.focus(), 60);
}
function openSheet(title, bodyHtml){
  $('#modal').innerHTML = `<div class="mhead"><span></span><b>${esc(title)}</b><button type="button" class="link strong" id="mclose">OK</button></div><div class="mbody">${bodyHtml}</div>`;
  $('#overlay').classList.add('on'); $('#mclose').onclick = closeModal;
}
function closeModal(){ $('#overlay').classList.remove('on'); $('#modal').classList.remove('wide'); }
$('#overlay').onclick = e => { if(e.target.id==='overlay') closeModal(); };
function ask(title, msg, ok='Supprimer', danger=true){
  return new Promise(res => {
    const ov = $('#alertOv');
    $('#alertBox').innerHTML = `<b>${esc(title)}</b><p>${esc(msg)}</p><div class="ab"><button id="aNo">Annuler</button><button id="aYes" style="${danger?'color:var(--red)':''}">${esc(ok)}</button></div>`;
    ov.classList.add('on');
    const done = v => { ov.classList.remove('on'); window._askDone = null; res(v); };
    window._askDone = done;
    $('#aNo').onclick = () => done(false); $('#aYes').onclick = () => done(true); $('#aYes').focus();
  });
}
$('#alertOv').onclick = e => { if(e.target.id==='alertOv') window._askDone?.(false); };
function sideTgSync(){ const c = document.body.classList.contains('sidec'), b = $('#sideTg'); if(!b) return;
  b.innerHTML = ic('sidebar', 18); const t = (c ? 'Afficher le menu' : 'Masquer le menu') + ' (Ctrl+B)'; b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-expanded', !c); }
function toggleSide(){ const c = document.body.classList.toggle('sidec'); ls.set('side', c ? 'c' : 'o'); sideTgSync(); }
document.body.classList.toggle('sidec', ls.get('side') === 'c');
document.addEventListener('keydown', e => {
  if((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && (e.key==='b' || e.key==='B') && $('#sideTg')){ e.preventDefault(); return toggleSide(); }
  if(e.key==='Escape'){ if(window._askDone) return window._askDone(false); if($('#overlay').classList.contains('on')) return closeModal(); if(coachIsOpen) return coachOpen(false); }
  const tag = (document.activeElement?.tagName||'').toLowerCase();
  if(!user || !$('#main') || e.ctrlKey || e.metaKey || e.altKey || ['input','textarea','select'].includes(tag) || $('#overlay').classList.contains('on') || window._askDone) return;
  if(/^[1-9]$/.test(e.key) && NAV[+e.key-1]){ e.preventDefault(); go(NAV[+e.key-1][0]); }
  else if(e.key==='n' || e.key==='N'){ e.preventDefault(); ({ today:()=>taskForm(null, selDay), goals:()=>goalForm(), habits:()=>habitForm(), learn:()=>{ const p = S.programs.find(x=>x.id===learnSel); p ? courseForm(p) : programForm(); }, money:()=>$('#mAmt')?.focus(), journal:()=>$('#jc')?.focus() }[view] || (()=>taskForm(null, localDate())))(); }
});

const iconPicker = (name, cur) => { const sel = ICONS.includes(cur) ? cur : 'check'; const list = [sel, ...ICONS.filter(n => n!==sel)];
  return `<div class="picker collapsed">${list.map(n=>`<label><input type="radio" name="${name}" value="${n}" ${sel===n?'checked':''}><span>${ic(n,19)}</span></label>`).join('')}<button type="button" class="pmore" aria-expanded="false" aria-label="Afficher toutes les icônes">${ic('chevD',18,2.2)}</button></div>`; };
document.addEventListener('click', e => { const b = e.target.closest('.pmore'); if(!b) return; const open = b.parentElement.classList.toggle('collapsed') === false; b.setAttribute('aria-expanded', open); b.setAttribute('aria-label', open ? 'Réduire' : 'Afficher toutes les icônes'); });
const colorPicker = (name, cur) => `<input type="hidden" name="${name}" value="${esc(cur || COLORS[0])}">`;

/* =====================================================================
   VIEWS
   ===================================================================== */
const VIEWS = {};

