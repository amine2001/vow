/* ---------- Formations (certifications) ---------- */
const KINDS = { video:['video','Vidéo'], reading:['bookOpen','Lecture'], quiz:['quiz','Quiz'], peer:['users','Évaluation par les pairs'], lab:['code','Lab'], other:['flag','Élément'] };
const kindIc = k => (KINDS[k] || KINDS.other)[0], kindLb = k => (KINDS[k] || KINDS.other)[1];
let learnSel = null, learnOpt = ls.get('learn_opt') !== '0';
const openMods = new Set();
const progCourses = pid => S.courses.filter(c => c.program_id===pid).sort((a,b) => (a.position-b.position) || String(a.created_at).localeCompare(String(b.created_at)));
const courseLessons = cid => S.lessons.filter(l => l.course_id===cid).sort((a,b) => (a.module_no-b.module_no) || (a.position-b.position));
const progLessons = pid => progCourses(pid).flatMap(c => courseLessons(c.id));
function startOfWeek(){ const d = localDate(); return addDays(d, -((dow(d)+6)%7)); }
function lessonWhere(l){
  const c = S.courses.find(x => x.id===l.course_id); if(!c) return '';
  const cs = progCourses(c.program_id), ci = cs.indexOf(c);
  return `${cs.length>1 ? `Cours ${ci+1} · ` : ''}Module ${l.module_no}`;
}
function progStats(p){
  const all = progLessons(p.id), req = all.filter(l => !l.optional), base = req.length ? req : all;
  const tot = base.reduce((a,l) => a+(l.minutes||0), 0), done = base.filter(l => l.done), dm = done.reduce((a,l) => a+(l.minutes||0), 0);
  const pct = base.length ? Math.round((tot ? dm/tot : done.length/base.length)*100) : 0;
  const next = all.find(l => !l.done && !l.optional) || all.find(l => !l.done) || null;
  const doneOn = l => l.done && l.done_at ? localDate(new Date(l.done_at)) : null;
  const wk = startOfWeek(), since = addDays(localDate(), -13);
  const weekMin = all.filter(l => doneOn(l) && doneOn(l) >= wk).reduce((a,l) => a+(l.minutes||0), 0);
  const recent = all.filter(l => doneOn(l) && doneOn(l) >= since).reduce((a,l) => a+(l.minutes||0), 0);
  const left = Math.max(0, tot - dm), perDay = recent/14 || (p.weekly_minutes||0)/7;
  const eta = left<=0 || !base.length ? null : perDay>0 ? addDays(localDate(), Math.ceil(left/perDay)) : null;
  let pace = null;
  if(p.status==='active' && p.target_date && base.length){
    const start = localDate(new Date(p.created_at)), total = Math.max(1, daysBetween(start, p.target_date));
    const expected = Math.max(0, Math.min(100, Math.round(daysBetween(start, localDate())/total*100))), diff = pct - expected;
    pace = { expected, diff, ...(diff>=8 ? {label:'En avance',color:'var(--blue)',icon:'trendUp'} : diff>=-8 ? {label:'Dans les temps',color:'var(--green)',icon:'check'} : {label:'En retard',color:'var(--red)',icon:'trendDown'}) };
  }
  const focusMin = S.focus.filter(f => f.program_id===p.id).reduce((a,f) => a+f.minutes, 0);
  return { all, count:base.length, doneCount:done.length, tot, dm, left, pct, next, weekMin, eta, pace, focusMin };
}

/* Syllabus parser: text copied from a Coursera course page, or one lesson per line ("# Titre" = new module). */
const KIND_WORDS = 'vid[ée]os?|readings?|lectures?|assignments?|quiz(?:zes)?|devoirs?|peer reviews?|évaluations? par les pairs|(?:ungraded |graded )?labs?|programming assignments?|plugins?|discussion prompts?|app items?|practice assignments?|graded assignments?';
function guessKind(s){
  if(/vid[ée]o/i.test(s)) return 'video';
  if(/reading|lecture/i.test(s)) return 'reading';
  if(/peer|pairs/i.test(s)) return 'peer';
  if(/\blab/i.test(s)) return 'lab';
  if(/quiz|assignment|devoir|test|exam|retrieval practice/i.test(s)) return 'quiz';
  return null;
}
function parseSyllabus(text){
  const lines = String(text||'').split(/\r?\n/).map(s => s.replace(/ /g,' ').trim()).filter(Boolean);
  const DONE_RX = /to complete|terminer|compléter/i;
  const coursera = /to complete|terminer|compléter|total\s*\d+\s*min/i.test(text);
  const looksTitle = s => s.length <= 110 && !/[.!:;,]$/.test(s) && !/^(what'?s included|show|preview|ce qui est inclus|afficher|aperçu|module details|détails du module|there (are|is) \d+|il y a \d+)/i.test(s) && !/^\d+\s+\D+\d/.test(s);
  const items = [], titles = {}; let mod = 0, kind = null, awaitTitle = false, prevFree = '';
  const DUR = /^(.+?)\s*(?:[•·|–—:-]\s*|\(\s*)(\d+)\s*(minutes?|mins?|min|m|hours?|heures?|h)\b\.?\)?(?:\s*[•·].*)?$/i;
  const SECTION = new RegExp(`^(\\d+)\\s+(${KIND_WORDS})\\s*(?:[•·]\\s*(?:total|au total).*)?$`, 'i');
  for(let raw of lines){
    const hashed = /^#+\s*/.test(raw);
    let s = raw.replace(/^#+\s*/, '').replace(/^[*\-–•·]\s+/, '').trim();
    if(!s) continue;
    const head = s.match(/^(?:module|week|semaine)\s*(\d+)\s*(?:[•·:\-–]\s*(.*))?$/i);
    if(head && (DONE_RX.test(s) || !DUR.test(s))){
      mod = +head[1]; kind = null;
      const rest = (head[2]||'').trim();
      if(rest && !DONE_RX.test(rest) && !/^\d+\s*(hours?|heures?|h|min)/i.test(rest)){ titles[mod] = rest; awaitTitle = false; }
      else { if(prevFree && looksTitle(prevFree)) titles[mod] = prevFree; awaitTitle = true; }
      prevFree = ''; continue;
    }
    const sec = s.match(SECTION);
    if(sec){ kind = guessKind(sec[2]) || 'other'; awaitTitle = false; continue; }
    if(hashed){ mod = (mod||0) + 1; titles[mod] = s; kind = null; awaitTitle = false; continue; }
    const m = s.match(DUR);
    if(m && !DONE_RX.test(s)){
      let title = m[1].replace(/[•·|–—:-]\s*$/, '').trim(); if(!title) continue;
      let min = +m[2]; if(/^h/i.test(m[3])) min *= 60;
      if(!mod) mod = 1;
      items.push({ module_no:mod, title:title.slice(0,300), kind: kind || guessKind(title) || (coursera ? 'video' : 'other'), minutes:min, optional:/^\(?optional|facultati|optionnel/i.test(title) });
      awaitTitle = false; continue;
    }
    if(awaitTitle){ awaitTitle = false; if(looksTitle(s)){ titles[mod] = s; continue; } }
    prevFree = s;
    if(!coursera && s.length > 1){ if(!mod) mod = 1; items.push({ module_no:mod, title:s.slice(0,300), kind: guessKind(s) || 'other', minutes:0, optional:/^\(?optional|facultati|optionnel/i.test(s) }); }
  }
  const pos = {}; items.forEach(it => { pos[it.module_no] = (pos[it.module_no]||0); it.position = pos[it.module_no]++; it.module_title = titles[it.module_no] || `Module ${it.module_no}`; });
  return { items, modules: [...new Set(items.map(i => i.module_no))].length, minutes: items.reduce((a,i) => a+i.minutes, 0), optional: items.filter(i => i.optional).length };
}
async function aiParseSyllabus(text){
  const m = await groq([{role:'system', content:'Tu extrais le programme d\'un cours en ligne. Réponds UNIQUEMENT en JSON : {"modules":[{"title":"...","items":[{"title":"...","kind":"video|reading|quiz|peer|lab|other","minutes":0,"optional":false}]}]}. Garde les titres exacts, dans l\'ordre. "optional" = true si l\'élément est marqué optionnel. minutes = durée en minutes (0 si inconnue).'},
    {role:'user', content:String(text).slice(0, 24000)}], null, true);
  const mods = JSON.parse(m.content).modules || [], items = [];
  mods.forEach((md, i) => (md.items||[]).forEach((it, j) => items.push({ module_no:i+1, module_title:String(md.title||`Module ${i+1}`).slice(0,200), title:String(it.title||'').slice(0,300), kind: KINDS[it.kind] ? it.kind : 'other', minutes: Math.max(0, it.minutes|0), optional: !!it.optional, position:j })));
  return { items: items.filter(i => i.title), modules: mods.length, minutes: items.reduce((a,i) => a+i.minutes, 0), optional: items.filter(i => i.optional).length };
}

/* Lessons */
async function toggleLesson(id, val){
  const l = S.lessons.find(x => x.id===id); if(!l || l._busy) return;
  const nv = val ?? !l.done; if(nv===l.done) return;
  l._busy = true; const old = [l.done, l.done_at];
  l.done = nv; l.done_at = nv ? new Date().toISOString() : null;
  render(); celebrate(l);
  try { await q(sb.from('lessons').update({ done:l.done, done_at:l.done_at }).eq('id', id)); }
  catch { [l.done, l.done_at] = old; render(); }
  finally { delete l._busy; }
}
async function setModuleDone(courseId, no, val){
  const ls_ = courseLessons(courseId).filter(l => l.module_no===no && l.done!==val); if(!ls_.length) return;
  const at = val ? new Date().toISOString() : null, old = ls_.map(l => [l, l.done, l.done_at]);
  ls_.forEach(l => { l.done = val; l.done_at = at; }); render(); if(val) celebrate(ls_[ls_.length-1]);
  try { await q(sb.from('lessons').update({ done:val, done_at:at }).in('id', ls_.map(l => l.id))); }
  catch { old.forEach(([l,d,a]) => { l.done = d; l.done_at = a; }); render(); }
}
function celebrate(l){
  if(!l.done) return;
  const c = S.courses.find(x => x.id===l.course_id), p = c && S.programs.find(x => x.id===c.program_id); if(!p) return;
  const req = courseLessons(c.id).filter(x => !x.optional);
  if(!l.optional && req.length && req.every(x => x.done)) toast(`Cours terminé : ${c.title}`);
  if(p.status!=='done' && progStats(p).pct >= 100){
    p.status = 'done'; q(sb.from('programs').update({ status:'done' }).eq('id', p.id)).catch(()=>{});
    toast('Certification terminée. Ajoute le lien de ton certificat !'); renderSide();
  }
}

/* Forms */
function programForm(p){
  openModal(p ? 'Modifier la certification' : 'Nouvelle certification', `
    <label class="f">Nom</label><input name="title" required value="${esc(p?.title)}" placeholder="Ex : Google Data Analytics">
    <div class="grid g2" style="gap:10px">
      <div><label class="f">Plateforme</label><input name="provider" value="${esc(p?.provider ?? 'Coursera')}"></div>
      <div><label class="f">Lien (optionnel)</label><input name="url" type="url" value="${esc(p?.url)}" placeholder="https://www.coursera.org/…"></div>
      <div><label class="f">Date cible</label><input type="date" name="target_date" value="${esc(p?.target_date)}"></div>
      <div><label class="f">Objectif par semaine</label><select name="weekly_minutes">${[60,120,180,300,420,600,900].map(m => `<option value="${m}" ${(p?.weekly_minutes ?? 300)===m?'selected':''}>${durLabel(m)}</option>`).join('')}</select></div>
    </div>
    <label class="f">Icône</label>${iconPicker('icon', p?.icon || 'graduation')}
    ${colorPicker('color', p?.color || '#FF375F')}
    ${p ? `<div class="grid g2" style="gap:10px">
      <div><label class="f">Statut</label><select name="status">${[['active','En cours'],['paused','En pause'],['done','Terminée']].map(([k,l]) => `<option value="${k}" ${p.status===k?'selected':''}>${l}</option>`).join('')}</select></div>
      <div><label class="f">Lien du certificat obtenu</label><input name="certificate_url" type="url" value="${esc(p.certificate_url)}" placeholder="https://coursera.org/verify/…"></div></div>
      <div style="margin-top:22px"><button type="button" class="btn red" id="pDel" style="width:100%">${ic('trash',16)}Supprimer la certification</button></div>` : ''}`,
    async f => {
      const row = { title:f.title.trim(), provider:(f.provider||'').trim() || null, url:f.url || null, target_date:f.target_date || null, weekly_minutes:+f.weekly_minutes || 300, icon:f.icon || 'graduation', color:f.color || '#FF375F' };
      if(p){ Object.assign(row, { status:f.status || p.status, certificate_url:f.certificate_url || null }); Object.assign(p, await q(sb.from('programs').update(row).eq('id', p.id).select().single())); toast('Certification mise à jour'); }
      else { const np = await q(sb.from('programs').insert(row).select().single()); S.programs.push(np); learnSel = np.id; toast('Certification créée'); setTimeout(() => courseForm(np), 120); }
    }, p ? 'OK' : 'Créer');
  if(p) $('#pDel').onclick = async () => {
    if(!await ask('Supprimer la certification ?', 'Ses cours, leçons et notes seront supprimés. Cette action est définitive.')) return;
    try { await q(sb.from('programs').delete().eq('id', p.id)); } catch { return; }
    const cids = S.courses.filter(c => c.program_id===p.id).map(c => c.id);
    S.lessons = S.lessons.filter(l => !cids.includes(l.course_id)); S.courses = S.courses.filter(c => c.program_id!==p.id); S.programs = S.programs.filter(x => x!==p);
    learnSel = null; closeModal(); render(); toast('Certification supprimée');
  };
}
function courseForm(p, c){
  let aiResult = null;
  openModal(c ? 'Modifier le cours' : 'Ajouter un cours', `
    <label class="f">Lien du cours (optionnel)</label><input name="url" id="curl" type="url" value="${esc(c?.url)}" placeholder="https://www.coursera.org/learn/…">
    <label class="f">Titre du cours</label><input name="title" id="ctitle" required value="${esc(c?.title)}" placeholder="Ex : Learning How to Learn">
    ${c ? `<div style="margin-top:22px"><button type="button" class="btn red" id="cDel" style="width:100%">${ic('trash',16)}Supprimer ce cours et ses leçons</button></div>` : `
    <label class="f">Programme du cours</label>
    <textarea name="syllabus" id="syl" style="min-height:220px;font-size:13px" placeholder="Colle ici le programme copié depuis Coursera.&#10;&#10;Ou écris une leçon par ligne :&#10;# Module 1 : Les bases&#10;Introduction • 5 min&#10;Lecture : guide du cours • 10 min&#10;Quiz du module • 30 min"></textarea>
    <div class="footnote" style="padding:8px 2px 0">Sur la page Coursera du cours, descends jusqu'à « Il y a N modules dans ce cours », ouvre chaque module (« Détails du module »), sélectionne tout le programme puis colle-le ici. Plus rapide : l'extension Chrome <b>Ascend Sync</b> importe le cours et ta progression en un clic.</div>
    <div class="sylprev ko" id="sylPrev">${ic('layers',16)}<span>Rien de détecté pour l'instant.</span></div>
    <div style="margin-top:10px"><button type="button" class="btn sm tint" id="sylAI">${ic('sparkles',15)}Analyser avec l'IA</button></div>`}`,
    async f => {
      if(c){ Object.assign(c, await q(sb.from('courses').update({ title:f.title.trim(), url:f.url || null }).eq('id', c.id).select().single())); toast('Cours mis à jour'); return; }
      const parsed = aiResult || parseSyllabus(f.syllabus);
      const nc = await q(sb.from('courses').insert({ program_id:p.id, title:f.title.trim(), url:f.url || null, position:progCourses(p.id).length }).select().single());
      S.courses.push(nc);
      const rows = parsed.items.map(it => ({ course_id:nc.id, module_no:it.module_no, module_title:it.module_title, title:it.title, kind:it.kind, minutes:it.minutes, optional:it.optional, position:it.position }));
      for(let i = 0; i < rows.length; i += 400) S.lessons.push(...await q(sb.from('lessons').insert(rows.slice(i, i+400)).select()));
      learnSel = p.id; toast(rows.length ? `${rows.length} éléments importés` : 'Cours ajouté');
    }, c ? 'OK' : 'Ajouter');
  if(c){ $('#cDel').onclick = async () => {
    if(!await ask('Supprimer ce cours ?', 'Toutes ses leçons et notes seront supprimées.')) return;
    try { await q(sb.from('courses').delete().eq('id', c.id)); } catch { return; }
    S.lessons = S.lessons.filter(l => l.course_id!==c.id); S.courses = S.courses.filter(x => x!==c); closeModal(); render();
  }; return; }
  const prev = r => { const el = $('#sylPrev'); if(!el) return; const ok = r.items.length > 0;
    el.className = 'sylprev ' + (ok ? 'ok' : 'ko');
    el.innerHTML = ic(ok ? 'check' : 'layers', 16, ok ? 2.6 : 1.9) + `<span>${ok ? `${r.modules} module${r.modules>1?'s':''} · ${r.items.length} éléments · ${durLabel(r.minutes)}${r.optional ? ` · dont ${r.optional} optionnels` : ''}${aiResult ? ' · analysé par l\'IA' : ''}` : "Rien de détecté pour l'instant."}</span>`; };
  $('#syl').oninput = () => { aiResult = null; prev(parseSyllabus($('#syl').value)); };
  $('#curl').oninput = () => { const m = $('#curl').value.match(/\/(?:learn|professional-certificates|specializations)\/([a-z0-9-]+)/i); if(m && !$('#ctitle').dataset.touched) $('#ctitle').value = m[1].split('-').map(w => w ? w[0].toUpperCase()+w.slice(1) : w).join(' '); };
  $('#ctitle').oninput = () => { $('#ctitle').dataset.touched = '1'; };
  $('#sylAI').onclick = async e => {
    const b = e.currentTarget, txt = $('#syl').value.trim(); if(!txt) return toast('Colle d\'abord le programme du cours', 'err');
    b.disabled = true; b.innerHTML = `${ic('sparkles',15)}Analyse en cours…`;
    try { aiResult = await aiParseSyllabus(txt); prev(aiResult); } catch(err){ toast(err.message, 'err'); }
    b.disabled = false; b.innerHTML = `${ic('sparkles',15)}Analyser avec l'IA`;
  };
}
function lessonSheet(l){
  openModal('Leçon', `
    <div class="row" style="gap:12px;margin-top:16px"><span class="ico" style="--c:var(--blue);width:44px;height:44px">${ic(kindIc(l.kind),20)}</span><div style="min-width:0"><b>${esc(l.title)}</b><div class="muted small">${lessonWhere(l)} · ${kindLb(l.kind)} · ${durLabel(l.minutes||0)}</div></div></div>
    <label class="f">Mes notes</label><textarea name="note" style="min-height:150px" placeholder="Idées clés, questions, liens…">${esc(l.note)}</textarea>
    <div class="grid g2" style="gap:10px">
      <div><label class="f">Type</label><select name="kind">${Object.entries(KINDS).map(([k,[,lb]]) => `<option value="${k}" ${l.kind===k?'selected':''}>${lb}</option>`).join('')}</select></div>
      <div><label class="f">Durée (min)</label><input type="number" name="minutes" min="0" max="600" value="${l.minutes||0}"></div>
    </div>
    <label class="row" style="gap:10px;margin-top:16px;cursor:pointer"><input type="checkbox" name="optional" ${l.optional?'checked':''} style="width:auto;accent-color:var(--blue)"><span>Élément optionnel (ne compte pas dans la progression)</span></label>`,
    async f => {
      const row = { note:f.note.trim() || null, kind:f.kind, minutes:Math.max(0, +f.minutes || 0), optional:!!f.optional };
      Object.assign(l, await q(sb.from('lessons').update(row).eq('id', l.id).select().single())); toast('Leçon mise à jour');
    });
}

/* Views */
function learnTodayCard(){
  const act = S.programs.filter(p => p.status==='active').map(p => [p, progStats(p)]).filter(([,s]) => s.next);
  if(!act.length) return '';
  return `<div class="card"><div class="ch"><h3>${ic('graduation',19)}Formations</h3><button class="link small" data-go="learn">Tout voir</button></div><div class="list">${act.slice(0,4).map(([p,s]) => `<div class="lrow"><span class="ico" style="--c:${uc()}">${ic(kindIc(s.next.kind),18)}</span><div class="t tap" data-learn="${p.id}"><b>${esc(s.next.title)}</b><span>${esc(p.title)} · ${s.pct} % · ${durLabel(s.next.minutes||0)}</span></div>${chk(false, `data-lnext="${s.next.id}"`, uc(), false, 'Marquer la leçon comme faite')}</div>`).join('')}</div></div>`;
}
function progCard(p){
  const s = progStats(p), col = uc(), c = s.next && S.courses.find(x => x.id===s.next.course_id);
  const link = (c && c.url) || p.url;
  const status = p.status==='done' ? `<span class="pill" style="--c:var(--green)">${ic('award',12,2.4)}Terminée</span>` : p.status==='paused' ? `<span class="pill">En pause</span>` : s.pace ? `<span class="pill" style="--c:${s.pace.color}">${ic(s.pace.icon,12,2.4)}${s.pace.label}</span>` : '';
  return `<div class="card goal">
    <div class="pc-head">${sq(p.icon || 'graduation', col, 44)}<div class="t"><b data-learn="${p.id}">${esc(p.title)}</b><div class="row wrap" style="gap:6px;margin-top:6px">${p.provider ? `<span class="pill">${esc(p.provider)}</span>` : ''}${status}${p.target_date ? `<span class="pill">${ic('calendar',12)}${fmtDate(p.target_date,{day:'numeric',month:'short'})}</span>` : ''}</div></div><button class="btn sm gray icon" data-pedit="${p.id}" title="Modifier">${ic('more',18)}</button></div>
    <div class="rings" style="gap:20px">${ringsSvg([[s.pct/100, uc()]], 96, 12)}<div class="legend" style="gap:8px"><div><div class="v">${s.pct}<small>%</small></div></div><div class="muted small num">${s.doneCount}/${s.count} éléments · ${durLabel(s.left)} restantes</div><div class="muted small">${s.eta ? `Fin estimée : ${fmtDate(s.eta,{day:'numeric',month:'short',year:'numeric'})}` : s.count && !s.left ? 'Programme terminé' : 'Fin estimée : commence à étudier pour la calculer'}</div></div></div>
    ${s.next ? `<div class="nextl"><span class="ico" style="--c:${col}">${ic(kindIc(s.next.kind),18)}</span><div class="t"><small>Prochaine · ${lessonWhere(s.next)}</small><b>${esc(s.next.title)}</b><span>${kindLb(s.next.kind)} · ${durLabel(s.next.minutes||0)}${s.next.optional ? ' · optionnel' : ''}</span></div><button class="btn sm" data-lnext="${s.next.id}">${ic('check',14,2.6)}Fait</button></div>`
      : !s.count ? `<button class="btn tint" data-cadd="${p.id}">${ic('plus',16,2.4)}Ajouter le premier cours</button>`
      : p.certificate_url ? `<a class="btn tint" href="${esc(safeUrl(p.certificate_url))}" target="_blank" rel="noopener">${ic('award',16)}Voir mon certificat</a>` : `<button class="btn tint" data-pedit="${p.id}">${ic('award',16)}Ajouter le lien du certificat</button>`}
    ${p.status!=='done' && s.count ? `<div><div class="row between small" style="margin-bottom:7px"><span class="muted">Cette semaine</span><b class="num">${durLabel(s.weekMin)} / ${durLabel(p.weekly_minutes||0)}</b></div><div class="bar" style="height:6px"><i style="width:${Math.min(100, Math.round(s.weekMin/Math.max(1,p.weekly_minutes||1)*100))}%;background:${col}"></i></div></div>` : ''}
    <div class="row wrap" style="gap:8px"><button class="btn sm gray" data-learn="${p.id}">${ic('layers',15)}Programme</button>${link ? `<a class="btn sm gray" href="${esc(safeUrl(link))}" target="_blank" rel="noopener">${ic('external',14)}Ouvrir le cours</a>` : ''}${s.focusMin ? `<span class="muted small" style="margin-left:auto">${ic('timer',13)}</span><span class="muted small num">${durLabel(s.focusMin)} de focus</span>` : ''}</div>
  </div>`;
}
VIEWS.learn = () => {
  const sel = S.programs.find(p => p.id===learnSel);
  if(sel) return learnDetail(sel);
  learnSel = null;
  const act = S.programs.filter(p => p.status!=='done'), done = S.programs.filter(p => p.status==='done');
  const weekAll = S.programs.reduce((a,p) => a+progStats(p).weekMin, 0), goalAll = S.programs.filter(p => p.status==='active').reduce((a,p) => a+(p.weekly_minutes||0), 0);
  $('#main').innerHTML = `
  ${head('Formations', S.programs.length ? `${act.length} en cours · ${durLabel(weekAll)} étudiées cette semaine${goalAll ? ` sur ${durLabel(goalAll)}` : ''}` : 'Suis toutes tes certifications au même endroit.', `<button class="btn" id="newProg">${ic('plus',17,2.4)}Certification</button>`)}
  ${act.length ? `<div class="grid g2" style="align-items:start">${act.map(progCard).join('')}</div>` : !done.length ? `<div class="card empty">${ic('graduation',36)}<b style="display:block;color:var(--text);font-size:17px;margin-bottom:6px">Ajoute ta première certification</b>Importe le programme d'un cours Coursera en le collant, puis suis chaque vidéo, lecture et quiz.<br>VOW calcule ta prochaine leçon, le temps restant et ta date de fin.<br><br><button class="btn" id="newProg2">${ic('plus',16,2.4)}Nouvelle certification</button></div>` : ''}
  ${done.length ? `<div class="eyebrow">Terminées</div><div class="grid g2" style="align-items:start">${done.map(progCard).join('')}</div>` : ''}`;
  bindCommon();
  $('#newProg').onclick = () => programForm();
  if($('#newProg2')) $('#newProg2').onclick = () => programForm();
  $$('[data-pedit]').forEach(b => b.onclick = () => programForm(S.programs.find(p => p.id===b.dataset.pedit)));
  $$('[data-cadd]').forEach(b => b.onclick = () => courseForm(S.programs.find(p => p.id===b.dataset.cadd)));
};
function learnDetail(p){
  const s = progStats(p), cs = progCourses(p.id), col = uc();
  $('#main').innerHTML = `
  <button class="link" id="lBack" style="display:inline-flex;align-items:center;gap:2px;margin:-8px 0 10px -4px">${ic('chevL',20)}Formations</button>
  ${head(esc(p.title), `${p.provider ? esc(p.provider)+' · ' : ''}${cs.length} cours · ${s.count} éléments${s.pace ? ` · <span style="color:${s.pace.color}">${s.pace.label}</span>` : ''}`,
    `${p.url ? `<a class="btn gray" href="${esc(safeUrl(p.url))}" target="_blank" rel="noopener">${ic('external',15)}Ouvrir</a>` : ''}<button class="btn gray" id="pEdit">${ic('pencil',15)}Modifier</button><button class="btn" id="cAdd">${ic('plus',17,2.4)}Cours</button>`)}
  <div class="stat4" style="margin-top:0"><div><b style="color:${col}">${s.pct}%</b><span>Progression</span></div><div><b>${s.doneCount}/${s.count}</b><span>Éléments</span></div><div><b>${durLabel(s.left)}</b><span>Restant</span></div><div><b style="font-size:17px;line-height:26px">${s.eta ? fmtDate(s.eta,{day:'numeric',month:'short'}) : '–'}</b><span>Fin estimée</span></div></div>
  ${cs.length ? `<div class="row" style="justify-content:flex-end;margin-bottom:6px"><button class="btn sm gray" id="optTog">${ic(learnOpt ? 'check' : 'x',14,2.4)}${learnOpt ? 'Optionnels affichés' : 'Optionnels masqués'}</button></div>` : ''}
  ${cs.map((c, ci) => {
    const ls_ = courseLessons(c.id), req = ls_.filter(l => !l.optional), cdone = req.filter(l => l.done).length;
    const cmin = req.reduce((a,l) => a+(l.minutes||0),0), cdm = req.filter(l => l.done).reduce((a,l) => a+(l.minutes||0),0);
    const cpct = req.length ? Math.round((cmin ? cdm/cmin : cdone/req.length)*100) : 0;
    const mods = [...new Set(ls_.map(l => l.module_no))];
    return `<div class="card" style="margin-top:14px">
      <div class="ch" style="margin-bottom:10px"><h3 style="min-width:0">${sq('bookOpen', col, 28)}<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${cs.length>1 ? `Cours ${ci+1} · ` : ''}${esc(c.title)}</span></h3><div class="row" style="gap:6px;flex:none"><span class="meta num">${cpct} %</span>${c.url ? `<a class="btn sm gray icon" href="${esc(safeUrl(c.url))}" target="_blank" rel="noopener" title="Ouvrir le cours">${ic('external',15)}</a>` : ''}<button class="btn sm gray icon" data-cedit="${c.id}" title="Modifier le cours">${ic('more',17)}</button></div></div>
      <div class="bar" style="height:6px;margin-bottom:6px"><i style="width:${cpct}%;background:${col}"></i></div>
      ${!ls_.length ? `<div class="empty">Aucune leçon importée pour ce cours.</div>` : mods.map(no => {
        const ml = ls_.filter(l => l.module_no===no), shown = ml.filter(l => learnOpt || !l.optional || l.done), mr = ml.filter(l => !l.optional);
        const key = c.id+'|'+no, hasNext = s.next && ml.includes(s.next);
        const open = openMods.has(key) || (hasNext && !openMods.has('closed|'+key));
        const mLeft = mr.filter(l => !l.done).reduce((a,l) => a+(l.minutes||0),0), mDone = mr.length && mr.every(l => l.done);
        return `<details class="mod" data-mod="${key}" ${open?'open':''}><summary>${ic('chevR',16,2.4).replace('class="ic"','class="ic chev"')}${mDone ? `<span style="color:${col}">${ic('check',16,2.8)}</span>` : ''}<span class="mt">Module ${no}${ml[0].module_title && !/^module\s*\d+$/i.test(ml[0].module_title) ? ' · '+esc(ml[0].module_title) : ''}</span><span class="meta num">${mr.filter(l => l.done).length}/${mr.length}${mLeft ? ` · ${durLabel(mLeft)}` : ''}</span></summary>
          ${shown.map(l => `<div class="les ${l.done?'done':''} ${l.optional?'opt':''} ${s.next===l?'next':''}" style="--c:${col}">${chk(l.done, `data-les="${l.id}"`, col, false, 'Marquer comme fait')}<span class="kind" title="${kindLb(l.kind)}">${ic(kindIc(l.kind),17)}</span><div class="t tap" data-lnote="${l.id}"><b>${esc(l.title)}</b><span>${kindLb(l.kind)} · ${durLabel(l.minutes||0)}${l.optional?' · Optionnel':''}${l.note?' · Notes':''}${s.next===l?' · Prochaine':''}</span></div></div>`).join('')}
          <div class="modfoot"><button class="btn sm gray" data-modall="${key}" data-val="${mDone?0:1}">${mDone ? 'Tout décocher' : 'Tout cocher'}</button></div></details>`;
      }).join('')}</div>`;
  }).join('') || `<div class="card empty">${ic('layers',32)}Ajoute un cours et colle son programme pour commencer le suivi.<br><br><button class="btn" id="cAdd2">${ic('plus',16,2.4)}Ajouter un cours</button></div>`}`;
  bindCommon();
  $('#lBack').onclick = () => { learnSel = null; render(); window.scrollTo({top:0}); };
  $('#pEdit').onclick = () => programForm(p);
  $('#cAdd').onclick = () => courseForm(p);
  if($('#cAdd2')) $('#cAdd2').onclick = () => courseForm(p);
  if($('#optTog')) $('#optTog').onclick = () => { learnOpt = !learnOpt; ls.set('learn_opt', learnOpt ? '1' : '0'); render(); };
  $$('[data-les]').forEach(b => b.onclick = () => toggleLesson(b.dataset.les));
  $$('[data-lnote]').forEach(b => b.onclick = () => lessonSheet(S.lessons.find(l => l.id===b.dataset.lnote)));
  $$('[data-cedit]').forEach(b => b.onclick = () => courseForm(p, S.courses.find(c => c.id===b.dataset.cedit)));
  $$('[data-modall]').forEach(b => b.onclick = () => { const [cid, no] = b.dataset.modall.split('|'); setModuleDone(cid, +no, b.dataset.val==='1'); });
  $$('details.mod').forEach(d => d.ontoggle = () => { const k = d.dataset.mod; if(d.open){ openMods.add(k); openMods.delete('closed|'+k); } else { openMods.delete(k); openMods.add('closed|'+k); } });
}

