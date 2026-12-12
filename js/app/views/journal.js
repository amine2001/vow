/* ---------- Journal ---------- */
let jTimer = null, jPendingFn = null, jChain = Promise.resolve();
function jFlush(){ clearTimeout(jTimer); const fn = jPendingFn; jPendingFn = null; if(fn) jChain = jChain.then(fn).catch(()=>{}); return jChain; }
async function saveJournal(row, silent){
  const cur = S.journal.find(j=>j.entry_date===row.entry_date);
  const empty = !row.mood && !row.energy && !row.gratitude && !row.content;
  if(!cur && empty) return;
  if(cur) Object.assign(cur, await q(sb.from('journal_entries').update(row).eq('id',cur.id).select().single()));
  else { S.journal.push(await q(sb.from('journal_entries').insert(row).select().single())); S.journal.sort((a,b)=>b.entry_date.localeCompare(a.entry_date)); if(silent) toast(`Entrée créée · +${XP_PTS.journal} XP`); renderSide(); }
  const s = $('#jstat'); if(s && view==='journal' && jDay===row.entry_date) s.textContent = 'Enregistré';
}
VIEWS.journal = () => {
  const today = localDate(), d = jDay, cur = S.journal.find(j=>j.entry_date===d) || {};
  const yr = +d.slice(0,4);
  const memo = (() => {
    const past = S.journal.filter(j => j.entry_date.slice(5)===d.slice(5) && j.entry_date<d && (j.content||j.gratitude));
    if(past.length){ const n = yr - +past[0].entry_date.slice(0,4); return [`Il y a ${n} an${n>1?'s':''}`, past[0]]; }
    for(const [n,l] of [[7,'Il y a une semaine'],[30,'Il y a un mois']]){ const j = S.journal.find(x => x.entry_date===addDays(d,-n) && (x.content||x.gratitude)); if(j) return [l, j]; }
    return null;
  })();
  const ql = jSearch.toLowerCase();
  const hist = S.journal.filter(j => j.entry_date!==d && (!ql || [j.content,j.gratitude].some(x => (x||'').toLowerCase().includes(ql))));
  const meter = (id, list, val) => `<div class="jm" id="${id}">${list.map(([i,l],k) => `<button type="button" class="jb ${val===k+1?'on':''}" data-val="${k+1}" title="${l}" aria-label="${l}" aria-pressed="${val===k+1}">${ic(i,22,1.7)}</button>`).join('')}</div>`;

  $('#main').innerHTML = `<div class="jwrap">
  <div class="row between" style="margin-bottom:6px"><h1>Journal</h1><span class="muted small">${S.journal.length} entrée${S.journal.length>1?'s':''}${journalStreak() ? ` · série de ${journalStreak()} j` : ''}</span></div>
  <div class="jday">
    <button class="btn sm gray icon" data-jnav="-1" aria-label="Jour précédent">${ic('chevL',16)}</button>
    <div><b>${d===today ? "Aujourd'hui" : cap(fmtDate(d,{weekday:'long'}))}</b><small>${cap(fmtDate(d,{day:'numeric',month:'long',year:'numeric'}))}</small></div>
    <button class="btn sm gray icon" data-jnav="1" aria-label="Jour suivant" ${d>=today?'disabled':''}>${ic('chevR',16)}</button>
  </div>
  ${d!==today ? `<div style="text-align:center;margin:-6px 0 12px"><button class="link small" id="jToday">Revenir à aujourd'hui</button></div>` : ''}
  <div class="jpaper">
    <div class="jmeters"><span class="jl">Humeur</span>${meter('mood', MOODS, cur.mood)}<span class="jl">Énergie</span>${meter('energy', ENERGY, cur.energy)}</div>
    <textarea id="jc" class="jtext" placeholder="Écris librement… une victoire, une difficulté, ce que tu as appris aujourd'hui.">${esc(cur.content)}</textarea>
    <input id="jg" class="jgrat" placeholder="Merci pour… (optionnel)" value="${esc(cur.gratitude)}">
    <div class="jfoot"><span class="saved" id="jstat" style="margin-left:0">${cur.id ? 'Enregistré' : ''}</span><span style="flex:1"></span><button class="link small" id="jai">${ic('sparkles',14).replace('class="ic"','class="ic" style="display:inline;vertical-align:-2px;margin-right:4px"')}Analyse IA</button>${cur.id ? `<button class="link small" id="jdel" style="color:var(--red);margin-left:14px">Supprimer</button>` : ''}</div>
    <div id="jaiOut" class="jai" hidden></div>
  </div>
  ${memo ? `<button class="jmemo" data-jd="${memo[1].entry_date}"><small>${memo[0]} · ${fmtDate(memo[1].entry_date,{day:'numeric',month:'long',year:'numeric'})}</small><span>${esc((memo[1].content || memo[1].gratitude).slice(0,220))}</span></button>` : ''}
  ${S.journal.length > (cur.id ? 1 : 0) ? `<div class="jhist-head"><h4>Entrées précédentes</h4><div class="search jsearch">${ic('search',15)}<input id="jsearch" placeholder="Rechercher" value="${esc(jSearch)}"></div></div>
  <div class="dlist jhist">${hist.length ? hist.slice(0,80).map(j => `<div class="drow tap" data-jd="${j.entry_date}"><span class="jmood">${j.mood ? ic(MOODS[j.mood-1][0],18,1.7) : ''}</span><div class="t"><b>${cap(fmtDate(j.entry_date,{weekday:'long',day:'numeric',month:'long'}))}${+j.entry_date.slice(0,4)!==+today.slice(0,4) ? ' '+j.entry_date.slice(0,4) : ''}</b><span>${esc(j.content || j.gratitude || '—')}</span></div></div>`).join('') : `<div class="empty">Aucun résultat.</div>`}</div>` : ''}
  </div>`;

  const collect = () => ({ entry_date:d, mood:+($('#mood .on')?.dataset.val||0)||null, energy:+($('#energy .on')?.dataset.val||0)||null, gratitude:$('#jg').value.trim()||null, content:$('#jc').value.trim()||null });
  const schedule = () => { const s = $('#jstat'); if(s) s.textContent = 'Modifications…'; clearTimeout(jTimer); jPendingFn = (r => () => saveJournal(r, true))(collect()); jTimer = setTimeout(jFlush, 1200); };
  ['mood','energy'].forEach(id => $$(`#${id} .jb`).forEach(b => b.onclick = () => { const was = b.classList.contains('on'); $$(`#${id} .jb`).forEach(x => { x.classList.remove('on'); x.setAttribute('aria-pressed','false'); }); if(!was){ b.classList.add('on'); b.setAttribute('aria-pressed','true'); } schedule(); }));
  const grow = () => { const x = $('#jc'); x.style.height = 'auto'; x.style.height = Math.max(220, x.scrollHeight) + 'px'; };
  $('#jc').oninput = () => { grow(); schedule(); }; $('#jg').oninput = schedule; grow();
  $$('[data-jnav]').forEach(b => b.onclick = () => { const nd = addDays(d, +b.dataset.jnav); if(nd > today) return; jFlush(); jDay = nd; render(); });
  if($('#jToday')) $('#jToday').onclick = () => { jFlush(); jDay = today; render(); };
  $$('[data-jd]').forEach(b => b.onclick = () => { jFlush(); jDay = b.dataset.jd; render(); window.scrollTo({top:0}); });
  if($('#jsearch')) $('#jsearch').oninput = e => { jSearch = e.target.value; clearTimeout(window._js); window._js = setTimeout(async () => { await jFlush(); render(); const i = $('#jsearch'); if(i){ i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }, 250); };
  if($('#jdel')) $('#jdel').onclick = async () => { if(!await ask('Supprimer cette entrée ?','Cette action est définitive.')) return; clearTimeout(jTimer); jPendingFn = null; await jChain; const c = S.journal.find(j=>j.entry_date===d); if(c){ try { await q(sb.from('journal_entries').delete().eq('id',c.id)); S.journal = S.journal.filter(j=>j!==c); } catch {} } render(); };
  $('#jai').onclick = async () => {
    const out = $('#jaiOut'), btn = $('#jai'); btn.disabled = true; out.hidden = false; out.innerHTML = '<span class="typing"><i></i><i></i><i></i></span>';
    try {
      await jFlush();
      const entries = S.journal.filter(j=>j.entry_date>=addDays(today,-13)).map(j=>({date:j.entry_date,mood:j.mood,energy:j.energy,gratitude:j.gratitude,note:j.content}));
      if(!entries.length) throw new Error("Pas encore d'entrées sur les 14 derniers jours.");
      const m = await groq([{role:'system',content:'Tu es un coach bienveillant et lucide. Analyse ce journal : tendances humeur/énergie, déclencheurs positifs et négatifs, 3 recommandations concrètes pour la semaine. Réponds dans la langue des entrées (français par défaut), en moins de 220 mots, sans emojis.'},{role:'user',content:JSON.stringify(entries)}]);
      out.innerHTML = md(m.content);
    } catch(e){ out.innerHTML = `<span style="color:var(--red)">${esc(e.message)}</span>`; }
    btn.disabled = false;
  };
};

