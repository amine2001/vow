// Ascend Sync — lit la page Coursera (programme du cours + éléments terminés).
(() => {
  if(window.__ascendSync) return; window.__ascendSync = true;

  const slugOf = () => (location.pathname.match(/^\/learn\/([^/]+)/) || [])[1] || null;

  /* ---------- Types Coursera -> Ascend ---------- */
  function kindOf(type, name){
    const t = String(type || '').toLowerCase();
    if(t === 'lecture') return 'video';
    if(t === 'supplement') return 'reading';
    if(/peer/.test(t)) return 'peer';
    if(/lab|lti|workspace|notebook|ungradedprogramming/.test(t)) return 'lab';
    if(/exam|quiz|staffgraded|programming|assessment|assignment/.test(t)) return 'quiz';
    if(/discussion|widget|plugin|prompt/.test(t)) return 'other';
    return guessKind(name) || 'other';
  }

  /* ---------- 1) API Coursera (avec la session de l'utilisateur) ---------- */
  async function cjson(url){
    const r = await fetch(url, { credentials:'include', headers:{ accept:'application/json' } });
    if(!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  async function courseTitle(slug){
    try { const j = await cjson(`/api/onDemandCourses.v1?q=slug&slug=${encodeURIComponent(slug)}&fields=name`); if(j.elements?.[0]?.name) return j.elements[0].name; } catch {}
    const h1 = document.querySelector('h1')?.textContent?.trim();
    return h1 || document.title.split('|')[0].trim() || slug;
  }
  async function fromApi(slug){
    const fields = [
      'moduleIds',
      'onDemandCourseMaterialModules.v1(name,slug,timeCommitment,lessonIds,optional)',
      'onDemandCourseMaterialLessons.v1(name,slug,timeCommitment,elementIds,itemIds,optional,trackId,moduleId)',
      'onDemandCourseMaterialItems.v2(name,slug,timeCommitment,contentSummary,isLocked,trackId,lessonId,moduleId)'
    ].join(',');
    const j = await cjson(`/api/onDemandCourseMaterials.v2/?q=slug&slug=${encodeURIComponent(slug)}&includes=modules,lessons,items&fields=${encodeURIComponent(fields)}&showLockedItems=true`);
    const L = j.linked || {};
    const mods = L['onDemandCourseMaterialModules.v1'] || [];
    const lessons = L['onDemandCourseMaterialLessons.v1'] || [];
    const items = L['onDemandCourseMaterialItems.v2'] || L['onDemandCourseMaterialItems.v1'] || [];
    const modMap = new Map(mods.map(m => [m.id, m])), lessonMap = new Map(lessons.map(l => [l.id, l])), itemMap = new Map(items.map(i => [i.id, i]));
    const order = j.elements?.[0]?.moduleIds || mods.map(m => m.id);
    const out = [], seen = new Set();
    const push = (it, mi, m, l, pos) => {
      if(!it || seen.has(it.id)) return; seen.add(it.id);
      out.push({
        external_id: it.id, module_no: mi + 1, module_title: (m?.name || `Module ${mi + 1}`).trim(), title: String(it.name || '').trim(),
        kind: kindOf(it.contentSummary?.typeName, it.name), minutes: Math.round((it.timeCommitment || 0) / 60000),
        optional: !!(m?.optional || l?.optional || it.trackId === 'honors' || /^\(?optional/i.test(it.name || '')), position: pos
      });
    };
    order.forEach((mid, mi) => {
      const m = modMap.get(mid); if(!m) return; let pos = 0;
      (m.lessonIds || []).forEach(lid => {
        const l = lessonMap.get(lid); if(!l) return;
        const ids = l.itemIds || (l.elementIds || []).map(e => String(typeof e === 'object' ? (e.id || '') : e).split('~').pop());
        ids.forEach(iid => push(itemMap.get(iid), mi, m, l, pos++));
      });
    });
    if(!out.length && items.length){ // structure sans lessonIds : regroupe par moduleId
      const counters = {};
      items.forEach(it => { const mi = Math.max(0, order.indexOf(it.moduleId)); counters[mi] = counters[mi] || 0; push(it, mi, modMap.get(it.moduleId), lessonMap.get(it.lessonId), counters[mi]++); });
    }
    return out.filter(i => i.title);
  }

  /* ---------- 2) Repli : lecture du texte de la page (même lecteur qu'Ascend) ---------- */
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

  /* ---------- Éléments terminés visibles sur la page ---------- */
  const ITEM_RX = /\/learn\/[^/]+\/(?:lecture|supplement|exam|quiz|peer|programming|ungradedLab|gradedLab|lab|discussionPrompt|ungradedWidget|widget|ungradedLti|gradedLti|lti|assignment-submission|gradedProgramming|ungradedProgramming|notebook|workspace|item)\/([A-Za-z0-9_-]+)/;
  const DONE_RX = /\b(completed|terminée?s?|complétée?s?|réussie?s?|passed)\b/i;
  const NOT_DONE_RX = /\b(not completed|non terminé|incomplete|à faire|not started|en cours|in progress)\b/i;
  function completedFromDom(){
    const ids = new Set();
    for(const a of document.querySelectorAll('a[href*="/learn/"]')){
      const m = (a.getAttribute('href') || '').match(ITEM_RX); if(!m) continue;
      let el = a;
      for(let i = 0; i < 4 && el; i++, el = el.parentElement){
        if(el !== a && el.querySelectorAll('a[href*="/learn/"]').length > 1) break;
        const labels = [el.getAttribute('aria-label'), el.getAttribute('title'), ...[...el.querySelectorAll('[aria-label],[title],[data-testid]')].map(x => (x.getAttribute('aria-label') || '') + ' ' + (x.getAttribute('title') || '') + ' ' + (x.getAttribute('data-testid') || ''))].join(' ');
        const text = labels + ' ' + (el.innerText || '');
        if(NOT_DONE_RX.test(text)) break;
        if(DONE_RX.test(text) || /complet(ed)?-?icon|check-?circle.*(fill|success)/i.test(labels)){ ids.add(m[1]); break; }
      }
    }
    return ids;
  }

  async function scan(){
    const slug = slugOf();
    if(!slug) throw new Error('NOT_COURSE');
    let items = [], source = 'api';
    try { items = await fromApi(slug); } catch {}
    if(!items.length){ source = 'page'; items = parseSyllabus(document.body.innerText).items.map(i => ({ ...i, external_id:null })); }
    if(!items.length) throw new Error("Impossible de lire le programme. Ouvre la page du cours, attends le chargement complet puis réessaie.");
    return { slug, url:`https://www.coursera.org/learn/${slug}`, title: await courseTitle(slug), items, completed:[...completedFromDom()], source };
  }

  chrome.runtime.onMessage.addListener((m, _s, send) => {
    if(m.type === 'scan'){ scan().then(data => send({ ok:true, data })).catch(e => send({ ok:false, error:e.message })); return true; }
  });

  /* ---------- Bouton flottant ---------- */
  const ICON = '<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 20 6.5-11 4 6 2.5-3.5L21 20z" fill="currentColor"/></svg>';
  let resetT = null;
  function setFab(state, text){
    const b = document.getElementById('ascend-sync-fab'); if(!b) return;
    b.dataset.state = state; b.querySelector('span').textContent = text;
    clearTimeout(resetT);
    if(state !== 'busy') resetT = setTimeout(() => { b.dataset.state = ''; b.querySelector('span').textContent = 'Sync Ascend'; }, 6000);
  }
  const bg = m => new Promise(res => chrome.runtime.sendMessage(m, r => res(r || { ok:false, error:chrome.runtime.lastError?.message || 'Extension indisponible' })));
  async function onFab(){
    const b = document.getElementById('ascend-sync-fab'); if(b.dataset.state === 'busy') return;
    setFab('busy', 'Lecture du cours…');
    try {
      const data = await scan();
      const last = await bg({ type:'lastProgram', slug:data.slug });
      if(!last.programId){ setFab('warn', "Ouvre l'extension pour choisir la certification"); return; }
      setFab('busy', 'Synchronisation…');
      const r = await bg({ type:'sync', data, programId:last.programId });
      if(!r.ok) throw new Error(r.error);
      setFab('ok', `${r.total} éléments · ${r.added} nouveaux · ${r.markedDone} cochés`);
    } catch(e){
      setFab('err', e.message === 'NOT_LOGGED_IN' ? "Connecte-toi dans l'extension" : e.message);
    }
  }
  function ensureFab(){
    const on = !!slugOf(), b = document.getElementById('ascend-sync-fab');
    if(on && !b){
      const n = document.createElement('button');
      n.id = 'ascend-sync-fab'; n.type = 'button'; n.title = 'Synchroniser ce cours avec Ascend';
      n.innerHTML = ICON + '<span>Sync Ascend</span>'; n.onclick = onFab;
      document.body.appendChild(n);
    } else if(!on && b) b.remove();
  }
  ensureFab(); setInterval(ensureFab, 1500); // Coursera change de page sans recharger
})();
