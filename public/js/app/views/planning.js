/* ---------- Planning : occupations de la semaine (le reste des heures éveillées est libre) ----------
   Stored in profiles.settings.planning = { weeks: { 'YYYY-MM-DD' (monday): [7 × [{s,e}]] } } (minutes).
   A week never edited reuses the last saved week before it; it is saved only when edited. */
/* A planning day lasts 24 h and starts at 20:00 the evening before: column D = D-1 20:00 -> D 20:00.
   Minutes are relative to 00:00 of D, so -240 = 20:00 the day before, 1320 is never used (22:00 belongs to the next column). */
const PL_START = -240, PL_END = 1200, PL_STEP = 15, PL_PX = 44/60;
const plWrap = m => ((m % 1440) + 1440) % 1440;
/* real date + clock time of minute m in column `col` */
const plReal = (col, m) => ({ date: addDays(col, Math.floor(m / 1440)), time: fromMin(plWrap(m)) });
const PL_DAYS = ['LUN','MAR','MER','JEU','VEN','SAM','DIM'], PL_DAYS_LONG = ['lundi','mardi','mercredi','jeudi','vendredi','samedi','dimanche'];
const mondayOf = d => addDays(d, -((dow(d) + 6) % 7));
let plMonday = mondayOf(localDate()), plSel = null, plSaveSeq = 0;
const plClone = x => JSON.parse(JSON.stringify(x));
let plConv = null;
function plConvertWeek(w){
  const out = [[],[],[],[],[],[],[]];
  (w || []).forEach((day, i) => (day || []).forEach(b => {
    if(b.s < PL_END) out[i].push({ ...b, e:Math.min(b.e, PL_END) });
    if(b.e > PL_END){ const x = { ...b, s:Math.max(b.s, PL_END) - 1440, e:b.e - 1440 }; out[(i + 1) % 7].push(x); }
  }));
  return out.map(d => d.filter(b => b.e - b.s >= PL_STEP).sort((a,b) => a.s - b.s));
}
function plStore(){
  const p = S.profile.settings?.planning; if(!p?.weeks) return {};
  if(p.v === 2) return p.weeks;
  if(!plConv || plConv.src !== p.weeks) plConv = { src:p.weeks, out:Object.fromEntries(Object.entries(p.weeks).map(([k, w]) => [k, plConvertWeek(w)])) };
  return plConv.out;
}
function plInherited(m){ const w = plStore(), ks = Object.keys(w).filter(k => k < m).sort(); return ks.length ? w[ks[ks.length-1]] : [[],[],[],[],[],[],[]]; }
const plWeek = (m = plMonday) => plStore()[m] || plInherited(m);
/* Slots never merge. The slot just created or moved (flag _mv) goes to the free place closest to where it was dropped;
   the others keep their place (pushed down only if they overlap, e.g. old data). */
function plMerge(list){
  const clean = b => b.n ? { s:b.s, e:b.e, n:b.n } : { s:b.s, e:b.e };
  const mv = list.find(b => b._mv), out = [];
  [...list].filter(b => b !== mv).sort((a,b) => a.s-b.s).forEach(b => { const x = clean(b), l = out[out.length-1];
    if(l && x.s < l.e){ const len = x.e - x.s; x.s = l.e; x.e = Math.min(PL_END, x.s + len); }
    if(x.e - x.s >= PL_STEP) out.push(x); });
  if(mv){
    const x = clean(mv), len = x.e - x.s; let best = null;
    const edges = [PL_START, ...out.flatMap(o => [o.s, o.e]), PL_END];
    for(let k = 0; k < edges.length; k += 2){
      const a = edges[k], z = edges[k+1], room = z - a; if(room < PL_STEP*2) continue;
      const L = Math.min(len, room), pos = Math.max(a, Math.min(z - L, x.s)), cost = Math.abs(pos - x.s) + (len - L)*2;
      if(!best || cost < best.cost) best = { s:pos, e:pos + L, cost };
    }
    if(best){ x.s = best.s; x.e = best.e; out.push(x); out.sort((a,b) => a.s-b.s); }
  }
  return out;
}
/* shades of green for several slots in one day: lime (first) to dark green (last) */
function plShade(k, n){ if(n < 2) return '#C6F432'; const t = k/(n-1), a = [0xC6,0xF4,0x32], z = [0x5F,0x7D,0x00]; return '#' + a.map((v,j) => Math.round(v + (z[j]-v)*t).toString(16).padStart(2,'0')).join(''); }
const PL_NAMES = ['Travail', 'Deep work', 'Études', 'Sport', 'Formation', 'Projet perso', 'Famille'];
function plName(day, i){
  const b = plWeek()[day]?.[i]; if(!b) return;
  const t = `${PL_DAYS_LONG[day]} · ${plFmt(b.s)} – ${plFmt(b.e)}`;
  openModal("Nommer l'occupation", `<p class="muted small" style="margin-top:12px">${cap(t)}</p>
    <label class="f">Nom ou note</label><input name="n" maxlength="40" value="${esc(b.n||'')}" placeholder="Ex : Travail, Sport, Révisions…" autocomplete="off">
    <div class="row wrap" style="gap:6px;margin-top:10px">${PL_NAMES.map(x => `<button type="button" class="pill gslot" data-pln="${esc(x)}">${esc(x)}</button>`).join('')}</div>`,
    async f => { const n = (f.n||'').trim().slice(0,40); plSel = { day, i }; plEdit(w => { const x = w[day][i]; if(!x) return; if(n) x.n = n; else Reflect.deleteProperty(x, 'n'); }); }, 'OK');
  $$('[data-pln]').forEach(c => c.onclick = () => { const inp = $('#overlay [name=n]'); inp.value = c.dataset.pln; inp.focus(); });
  setTimeout(() => $('#overlay [name=n]')?.select(), 50);
}
const plFmt = m => { const w = plWrap(m); return `${Math.floor(w/60)}h${w%60 ? String(w%60).padStart(2,'0') : ''}`; };
const plDur = m => { const h = Math.floor(m/60), r = m%60; return h ? `${h} h${r ? ' ' + String(r).padStart(2,'0') : ''}` : `${r} min`; };
const plSum = blocks => blocks.reduce((a,b) => a + b.e - b.s, 0);
const plSnap = m => Math.max(PL_START, Math.min(PL_END, Math.round(m / PL_STEP) * PL_STEP));
async function plSave(weeks){
  const prev = S.profile.settings || {}, seq = ++plSaveSeq;
  const settings = { ...prev, planning:{ ...(prev.planning || {}), weeks, v:2 } };
  S.profile.settings = settings;
  try { const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); if(seq === plSaveSeq){ S.profile = { ...S.profile, ...d }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; } }
  catch { if(seq === plSaveSeq){ S.profile.settings = prev; if(view === 'planning') render(); } }
}
function plEdit(fn){
  const weeks = plClone(plStore());
  if(!weeks[plMonday]) weeks[plMonday] = plClone(plInherited(plMonday));
  fn(weeks[plMonday]); weeks[plMonday] = weeks[plMonday].map(plMerge);
  plSave(weeks); render();
}
const plUndo = (msg, before) => toast(msg, '', { label:'Annuler', fn:() => { plSave(before); if(view === 'planning') render(); } });
function plRemove(day, i){ const before = plClone(plStore()); plSel = null; plEdit(w => w[day].splice(i, 1)); plUndo('Occupation supprimée', before); }
function plTasks(m){
  const out = [[],[],[],[],[],[],[]];
  S.tasks.forEach(t => { if(!t.start_time) return; let st = toMin(t.start_time), i = daysBetween(m, t.task_date); if(st >= PL_END){ st -= 1440; i++; } if(i < 0 || i > 6) return; out[i].push({ t, s:st, e:st + (+t.duration || 30) }); });
  return out;
}
/* Gym sessions with a time (same every week) as read-only blocks, column i = Monday + i. From 20:00 a session belongs to the next column. */
function plGym(){
  const out = [[],[],[],[],[],[],[]];
  gymPlan().forEach((d, j) => { if(!d.s || !d.g.length || d.g.includes('repos')) return;
    let s = toMin(d.s), e = s + d.d, i = j; const lab = gymLabel(d);
    if(s >= PL_END){ s -= 1440; e -= 1440; i = (j + 1) % 7; }
    out[i].push({ s, e:Math.min(e, PL_END), lab, j });
    if(e > PL_END) out[(i + 1) % 7].push({ s:PL_START, e:e - 1440, lab, j });
  });
  return out;
}
/* Green blocks are OCCUPATIONS (work, classes…). Free time = awake hours − occupations − timed tasks (− the past, today).
   Awake hours come from the onboarding rhythm (wake/sleep), 7:00–23:00 by default. */
const plOverlaps = (blocks, s, e) => blocks.some(b => b.s < e && b.e > s);
function plRhythm(){ const r = S.rhythm || {}, w = r.wake ? toMin(r.wake) : 420; let z = r.sleep ? toMin(r.sleep) : 1380; if(z <= w) z += 1440; return { w, z }; }
function plAwake(){ const { w, z } = plRhythm(); return [{ s:w - 1440, e:z - 1440 }, { s:w, e:z }].map(a => ({ s:Math.max(a.s, PL_START), e:Math.min(a.e, PL_END) })).filter(a => a.e > a.s); }
const plCut = (free, x) => free.flatMap(f => x.e <= f.s || x.s >= f.e ? [f] : [ ...(x.s > f.s ? [{ s:f.s, e:x.s }] : []), ...(x.e < f.e ? [{ s:x.e, e:f.e }] : []) ]);
function plFree(date, keepPast = false){
  const m = mondayOf(date), blocks = plWeek(m)[daysBetween(m, date)] || [];
  const n = new Date(), nowRel = keepPast ? -Infinity : Math.ceil((daysBetween(date, localDate())*1440 + n.getHours()*60 + n.getMinutes()) / PL_STEP) * PL_STEP;
  let free = plAwake().map(a => ({ s:Math.max(a.s, nowRel), e:a.e })).filter(f => f.e > f.s);
  blocks.forEach(b => { free = plCut(free, b); });
  plGym()[(dow(date) + 6) % 7].forEach(g => { free = plCut(free, g); });
  S.tasks.filter(t => t.start_time && (t.task_date === date || t.task_date === addDays(date, -1))).forEach(t => {
    let st = toMin(t.start_time); if(t.task_date !== date) st -= 1440; free = plCut(free, { s:st, e:st + (+t.duration || 30) }); });
  return free.filter(f => f.e - f.s >= PL_STEP);
}
function plFindSlots(minutes = 60, count = 3, from = localDate(), to = null){
  minutes = Math.max(15, Math.min(600, Math.round(+minutes || 60))); count = Math.max(1, Math.min(10, Math.round(+count || 3)));
  if(!isDate(from) || from < localDate()) from = localDate();
  if(!isDate(to) || to < from) to = addDays(from, 6);
  const days = []; for(let d = from; d <= addDays(to, 1) && days.length < 32; d = addDays(d, 1)) days.push({ d, free:plFree(d).filter(f => f.e - f.s >= minutes) });
  const slots = [], used = new Set();
  for(let pass = 0; pass < 2 && slots.length < count; pass++)
    for(const day of days){
      if(slots.length >= count) break;
      if(pass === 0 && used.has(day.d)) continue;
      for(const f of day.free){
        let st = f.s; while(slots.some(x => x._col === day.d && x._s < st + minutes && x._e > st)) st += PL_STEP;
        if(st + minutes <= f.e){ const r = plReal(day.d, st); slots.push({ date:r.date, jour:PL_DAYS_LONG[(dow(r.date)+6)%7], start:r.time, end:plReal(day.d, st + minutes).time, _col:day.d, _s:st, _e:st + minutes }); used.add(day.d); break; }
      }
    }
  return slots.sort((a,b) => (a.date + a.start).localeCompare(b.date + b.start)).map(({ _s, _e, _col, ...x }) => x);
}
function plCoachView(){
  const today = localDate();
  return [...Array(7)].map((_, k) => { const d = addDays(today, k), m = mondayOf(d), blocks = plWeek(m)[daysBetween(m, d)] || [];
    const span = (x, y) => { const a = plReal(d, x), z = plReal(d, y); return `${a.date === d ? '' : a.date + ' '}${a.time} → ${z.date === d ? '' : z.date + ' '}${z.time}`; };
    return { date:d, jour:PL_DAYS_LONG[(dow(d)+6)%7], journee:'de 20:00 la veille à 20:00', occupe:[...blocks.map(b => span(b.s, b.e) + (b.n ? ` (${b.n})` : '')), ...plGym()[daysBetween(m, d)].map(g => span(g.s, g.e) + ` (Gym : ${g.lab})`)], libre:plFree(d).map(f => span(f.s, f.e)) }; });
}

VIEWS.planning = () => {
  const m = plMonday, week = plWeek(m), today = localDate(), tasks = plTasks(m), H = (PL_END - PL_START) * PL_PX, sun = addDays(m, 6);
  const label = `${+m.slice(8)} ${fmtDate(m,{month:'short'})} – ${+sun.slice(8)} ${fmtDate(sun,{month:'short'})}`;
  let total = 0, out = 0;
  const gym = gymPlan(), gyms = plGym();
  const heads = week.map((b, i) => { const d = addDays(m, i), free = plSum(plFree(d, true)), g = gymLabel(gym[i]); total += free;
    const gb = g && (!gym[i].s || gym[i].g.includes('repos')) ? `<button type="button" class="pl-gym ${gym[i].g.includes('repos') ? 'off' : ''}" title="Gym : ${g}" aria-label="Séance gym du ${PL_DAYS_LONG[i]} : ${g}. Ouvrir la page Gym">${ic('dumbbell',12,2.2)}<span>${g}</span></button>` : '';
    return `<div class="pl-head ${d===today?'today':''}"><div class="dn">${PL_DAYS[i]}</div><div class="dd">${+d.slice(8)}</div><div class="tot ${free?'has':''}" title="Temps libre">${free ? plDur(free) : 'Complet'}</div>${gb}</div>`; }).join('');
  const awake = plAwake(), sleep = [], ss = [PL_START, ...awake.flatMap(a => [a.s, a.e]), PL_END];
  for(let k = 0; k < ss.length; k += 2) if(ss[k+1] > ss[k]) sleep.push(`<div class="pl-sleep" aria-hidden="true" style="top:${(ss[k]-PL_START)*PL_PX}px;height:${(ss[k+1]-ss[k])*PL_PX}px"></div>`);
  const cols = week.map((blocks, i) => {
    const d = addDays(m, i);
    const bl = blocks.map((b, bi) => { const sel = plSel && plSel.day===i && plSel.i===bi, t = `${plFmt(b.s)} – ${plFmt(b.e)}`;
      return `<div class="pl-blk ${sel?'sel':''} ${b.n?'named':''}" tabindex="0" data-d="${i}" data-i="${bi}" aria-label="Occupation ${PL_DAYS_LONG[i]} ${t}${b.n ? ', ' + esc(b.n) : ''}. Entrée pour nommer, flèches pour déplacer, Maj + flèches pour la durée, Suppr pour supprimer." style="--pc:${plShade(bi, blocks.length)};top:${(b.s-PL_START)*PL_PX}px;height:${(b.e-b.s)*PL_PX}px">${b.n ? `<span class="pl-name">${esc(b.n)}</span>` : ''}<span class="pl-time">${t}</span><button type="button" class="pl-ed" aria-label="Nommer l'occupation ${t}">${ic('pencil',12,2.4)}</button><button type="button" class="pl-x" aria-label="Supprimer le créneau ${t}">${ic('x',12,3)}</button><div class="pl-grip" aria-hidden="true"></div></div>`; }).join('');
    const tk = tasks[i].map(x => { const ok = !plOverlaps(blocks, x.s, x.e); if(!ok) out++;
      if(x.e <= PL_START || x.s >= PL_END) return '';
      const s0 = Math.max(x.s, PL_START), e0 = Math.min(x.e, PL_END);
      return `<button type="button" class="pl-task ${ok?'':'out'} ${x.t.done?'done':''}" data-plt="${x.t.id}" style="top:${(s0-PL_START)*PL_PX}px;height:${Math.max(20,(e0-s0)*PL_PX)}px" title="${esc(x.t.title)}${ok?'':' · pendant une occupation'} — modifier ou supprimer" aria-label="${esc(x.t.title)}, ${plFmt(x.s)} : modifier ou supprimer">${plFmt(x.s)} · ${esc(x.t.title)}</button>`; }).join('');
    const gk = gyms[i].map(x => `<button type="button" class="pl-gblk" style="top:${(x.s-PL_START)*PL_PX}px;height:${Math.max(22,(x.e-x.s)*PL_PX)}px" title="Gym : ${x.lab}" aria-label="Séance gym du ${PL_DAYS_LONG[x.j]}, ${plFmt(x.s)} – ${plFmt(x.e)} : ${x.lab}. Ouvrir la page Gym">${ic('dumbbell',12,2.2)}<span class="pl-name">${x.lab}</span><span class="pl-time">${plFmt(x.s)} – ${plFmt(x.e)}</span></button>`).join('');
    let now = '';
    { const n = new Date(), mm = daysBetween(d, today)*1440 + n.getHours()*60 + n.getMinutes(); if(mm >= PL_START && mm < PL_END) now = `<div class="pl-now" style="top:${(mm-PL_START)*PL_PX}px"></div>`; }
    return `<div class="pl-col" data-col="${i}" style="height:${H}px"><div class="pl-mid" style="top:${-PL_START*PL_PX}px" aria-hidden="true"></div>${sleep.join('')}${blocks.length ? '' : '<div class="pl-rest">Libre · glisse pour ajouter une occupation</div>'}${bl}${gk}${tk}${now}</div>`;
  }).join('');
  const times = [...Array((PL_END - PL_START) / 60 - 1)].map((_, k) => { const mm = PL_START + 60*(k+1); return `<span style="top:${(mm-PL_START)*PL_PX}px">${plFmt(mm)}</span>`; }).join('');
  const sub = `<b>${total ? plDur(total) : '0 h'}</b> ${total >= 120 ? 'libres' : 'libre'} cette semaine<span class="muted"> · vert = occupé, hors sommeil (${plFmt(plRhythm().z)} – ${plFmt(plRhythm().w)})</span>${out ? ` · <span class="pl-warn">${out} tâche${out>1?'s':''} pendant une occupation</span>` : ''}`;
  const nav = `<div class="pl-nav"><button type="button" class="btn sm gray icon" id="plPrev" aria-label="Semaine précédente">${ic('chevL',16)}</button><span class="pl-label" aria-live="polite">${label}</span><button type="button" class="btn sm gray icon" id="plNext" aria-label="Semaine suivante">${ic('chevR',16)}</button><button type="button" class="btn sm gray" id="plToday">Aujourd'hui</button><div class="pl-more"><button type="button" class="btn sm gray icon" id="plMore" aria-label="Plus d'options" aria-haspopup="menu" aria-expanded="false">${ic('more',18)}</button></div></div>`;
  $('#main').innerHTML = `${head('Planning', `<span class="pl-sub">${sub}</span>`, nav)}<div class="pl-wrap"><div class="pl-cal"><div class="pl-head"></div>${heads}<div class="pl-times" style="height:${H}px">${times}</div>${cols}</div></div>`;

  $('#plPrev').onclick = () => { plMonday = addDays(plMonday, -7); plSel = null; render(); };
  $('#plNext').onclick = () => { plMonday = addDays(plMonday, 7); plSel = null; render(); };
  $('#plToday').onclick = () => { plMonday = mondayOf(localDate()); plSel = null; render(); };
  $$('.pl-gym,.pl-gblk').forEach(b => { b.addEventListener('pointerdown', e => e.stopPropagation()); b.onclick = () => go('gym'); });
  $('#plMore').onclick = e => { e.stopPropagation(); $('.pl-menu') ? plMenuClose() : plMenuOpen(); };

  // tasks on the grid open their form (edit, postpone, delete)
  $$('[data-plt]').forEach(b => { b.addEventListener('pointerdown', e => e.stopPropagation()); b.onclick = () => { const t = S.tasks.find(x=>x.id===b.dataset.plt); if(t) taskForm(t); }; });
  // create: drag in a column (mouse / pen), tap = 1 h (touch keeps page scrolling)
  $$('.pl-col').forEach(col => {
    const day = +col.dataset.col; let start = null, ghost = null, y0 = 0, touch = false;
    const at = e => PL_START + (e.clientY - col.getBoundingClientRect().top) / PL_PX;
    const place = (el, a, b) => { el.style.top = (a-PL_START)*PL_PX + 'px'; el.style.height = (b-a)*PL_PX + 'px'; };
    col.addEventListener('pointerdown', e => {
      if(e.button !== 0 || e.target.closest('.pl-blk,.pl-task,.pl-gblk')) return;
      plMenuClose(); touch = e.pointerType === 'touch'; y0 = e.clientY;
      start = plSnap(at(e) - PL_STEP/2);
      if(touch) return;
      col.setPointerCapture(e.pointerId);
      ghost = document.createElement('div'); ghost.className = 'pl-blk ghost'; col.appendChild(ghost); place(ghost, start, Math.min(PL_END, start + 60));
    });
    col.addEventListener('pointermove', e => { if(start === null || touch || !ghost) return; const end = plSnap(at(e)); place(ghost, Math.min(start, end), Math.max(start, end, start + PL_STEP)); });
    const finish = e => {
      if(start === null) return;
      let a = start, b = start + 60;
      if(touch){ start = null; if(Math.abs(e.clientY - y0) > 8) return; }
      else { const end = plSnap(at(e)); a = Math.min(start, end); b = Math.max(start, end); if(b - a < 30) b = a + 60; }
      start = null; ghost?.remove(); ghost = null;
      b = Math.min(PL_END, b); if(b - a < PL_STEP) a = b - 60;
      plSel = null; plEdit(w => { w[day] = w[day].concat({ s:a, e:b, _mv:true }); });
    };
    col.addEventListener('pointerup', finish);
    col.addEventListener('pointercancel', () => { start = null; ghost?.remove(); ghost = null; });
  });

  // move / resize / select / delete a slot
  $$('.pl-blk:not(.ghost)').forEach(el => {
    const day = +el.dataset.d, i = +el.dataset.i, b = week[day][i];
    el.querySelector('.pl-x').addEventListener('pointerdown', e => e.stopPropagation());
    el.querySelector('.pl-ed').addEventListener('pointerdown', e => e.stopPropagation());
    el.querySelector('.pl-ed').onclick = e => { e.stopPropagation(); plName(day, i); };
    el.addEventListener('dblclick', e => { if(!e.target.closest('.pl-x')) plName(day, i); });
    el.querySelector('.pl-x').onclick = e => { e.stopPropagation(); plRemove(day, i); };
    el.addEventListener('pointerdown', e => {
      if(e.button !== 0 || e.target.closest('.pl-x') || e.target.closest('.pl-ed')) return;
      const wasSel = plSel && plSel.day === day && plSel.i === i;
      e.stopPropagation(); plMenuClose();
      const resize = e.target.classList.contains('pl-grip'), y0 = e.clientY; let s = b.s, en = b.e, moved = false;
      el.setPointerCapture(e.pointerId); el.classList.add('dragging');
      const move = ev => {
        const dm = Math.round((ev.clientY - y0) / PL_PX / PL_STEP) * PL_STEP;
        if(Math.abs(ev.clientY - y0) > 3) moved = true;
        if(resize){ s = b.s; en = Math.max(b.s + PL_STEP*2, Math.min(PL_END, b.e + dm)); }
        else { const len = b.e - b.s; s = Math.max(PL_START, Math.min(PL_END - len, b.s + dm)); en = s + len; }
        el.style.top = (s-PL_START)*PL_PX + 'px'; el.style.height = (en-s)*PL_PX + 'px'; el.querySelector('.pl-time').textContent = `${plFmt(s)} – ${plFmt(en)}`;
      };
      const up = () => {
        el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
        el.classList.remove('dragging');
        if(!moved){ if(wasSel && !resize) return plName(day, i); plSel = { day, i }; render(); $(`.pl-blk[data-d="${day}"][data-i="${i}"]`)?.focus(); return; }
        plSel = null; plEdit(w => { w[day].splice(i, 1, { ...b, s, e:en, _mv:true }); });
      };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
    el.addEventListener('keydown', e => {
      if(e.key === 'Delete' || e.key === 'Backspace'){ e.preventDefault(); e.stopPropagation(); return plRemove(day, i); }
      if(e.key === 'Enter' && plSel && plSel.day === day && plSel.i === i){ e.preventDefault(); return plName(day, i); }
      if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); plSel = { day, i }; render(); $(`.pl-blk[data-d="${day}"][data-i="${i}"]`)?.focus(); return; }
      const d = e.key === 'ArrowDown' ? PL_STEP : e.key === 'ArrowUp' ? -PL_STEP : 0; if(!d) return;
      e.preventDefault();
      let s = b.s, en = b.e;
      if(e.shiftKey) en = Math.max(b.s + PL_STEP*2, Math.min(PL_END, b.e + d));
      else { s = Math.max(PL_START, Math.min(PL_END - (b.e - b.s), b.s + d)); en = s + (b.e - b.s); }
      plSel = { day, i }; plEdit(w => { w[day].splice(i, 1, { ...b, s, e:en, _mv:true }); });
      const again = [...$$(`.pl-blk[data-d="${day}"]`)].find(x => x.querySelector('.pl-time').textContent === `${plFmt(s)} – ${plFmt(en)}`); again?.focus();
    });
  });
};
function plMenuClose(){ const mn = $('.pl-menu'); if(!mn) return; mn.remove(); $('#plMore')?.setAttribute('aria-expanded', 'false'); }
function plMenuOpen(){
  const wrap = $('.pl-more'); if(!wrap) return;
  wrap.insertAdjacentHTML('beforeend', `<div class="pl-menu" role="menu"><button type="button" role="menuitem" data-pm="mon">Appliquer lundi à toute la semaine de travail</button><button type="button" role="menuitem" data-pm="copy">Copier sur les semaines suivantes</button><hr><button type="button" role="menuitem" class="danger" data-pm="clear">Vider cette semaine</button></div>`);
  $('#plMore').setAttribute('aria-expanded', 'true');
  const items = [...$$('.pl-menu [role=menuitem]')]; items[0].focus();
  $('.pl-menu').onkeydown = e => { const k = items.indexOf(document.activeElement); if(e.key === 'ArrowDown' || e.key === 'ArrowUp'){ e.preventDefault(); items[(k + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus(); } if(e.key === 'Escape'){ e.stopPropagation(); plMenuClose(); $('#plMore')?.focus(); } };
  $$('[data-pm]').forEach(b => b.onclick = () => {
    const act = b.dataset.pm, before = plClone(plStore()); plMenuClose();
    if(act === 'mon'){ plEdit(w => { for(let k = 1; k < 5; k++) w[k] = plClone(w[0]); }); plUndo('Lundi appliqué du mardi au vendredi', before); }
    if(act === 'copy'){ const weeks = plClone(plStore()); Object.keys(weeks).filter(k => k > plMonday).forEach(k => delete weeks[k]); weeks[plMonday] = plClone(plWeek()); plSave(weeks); render(); plUndo('Les semaines suivantes reprennent ce planning', before); }
    if(act === 'clear'){ plEdit(w => w.forEach((_, k) => w[k] = [])); plUndo('Semaine vidée', before); }
  });
}
document.addEventListener('pointerdown', e => { if($('.pl-menu') && !e.target.closest('.pl-more')) plMenuClose(); });
document.addEventListener('keydown', e => {
  if(view !== 'planning' || !user) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase(); if(['input','textarea','select'].includes(tag)) return;
  if((e.key === 'Delete' || e.key === 'Backspace') && plSel && !document.activeElement?.classList.contains('pl-blk')){ e.preventDefault(); plRemove(plSel.day, plSel.i); }
  if(e.key === 'Escape' && plSel && !$('#overlay').classList.contains('on') && !coachIsOpen){ plSel = null; render(); }
});

