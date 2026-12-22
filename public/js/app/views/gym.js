/* ---------- Gym: weight tracker + a fixed 7-day training plan (Monday → Sunday).
   Saved in profiles.settings: gym = [7 × { g, n, s, d }], weight = [{ d:'YYYY-MM-DD', kg }] sorted by date. ---------- */
const GYM_DAYS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const GYM_GROUPS = [['pecs', 'Pectoraux'], ['dos', 'Dos'], ['epaules', 'Épaules'], ['bras', 'Bras'], ['jambes', 'Jambes'], ['abdos', 'Abdos'], ['cardio', 'Cardio'], ['full', 'Full body'], ['repos', 'Repos']];
const GYM_DUR = [30, 45, 60, 75, 90, 105, 120, 150, 180];
const GYM_TIMES = Array.from({ length:76 }, (_, k) => { const m = 300 + k * 15; return `${String(m / 60 | 0).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }); // 05:00 → 23:45
const gymDur = m => m < 60 ? `${m} min` : `${m / 60 | 0} h${m % 60 ? ' ' + (m % 60) : ''}`;
const gymPlan = () => {
  const g = S.profile.settings?.gym;
  return GYM_DAYS.map((_, i) => { const d = Array.isArray(g) ? g[i] || {} : {};
    return { g:(Array.isArray(d.g) ? d.g : []).filter(k => GYM_GROUPS.some(x => x[0] === k)), n:typeof d.n === 'string' ? d.n.slice(0, 600) : '',
      s:/^([01]\d|2[0-3]):[0-5]\d$/.test(d.s) ? d.s : '', d:GYM_DUR.includes(+d.d) ? +d.d : 60 }; });
};
/* Text of a day's session ('' if nothing chosen), used by the Planning page. */
const gymLabel = d => d.g.includes('repos') ? 'Repos' : d.g.map(k => GYM_GROUPS.find(x => x[0] === k)[1]).join(' · ');

/* Weight entries, cleaned: one per date, 20–400 kg, oldest first. */
const W_MIN = 20, W_MAX = 400;
const gymWeights = () => {
  const w = S.profile.settings?.weight, seen = new Map();
  (Array.isArray(w) ? w : []).forEach(x => { const kg = Math.round(+x?.kg * 10) / 10; if(isDate(x?.d) && kg >= W_MIN && kg <= W_MAX) seen.set(x.d, kg); });
  return [...seen].map(([d, kg]) => ({ d, kg })).sort((a, b) => a.d.localeCompare(b.d));
};
const kgFmt = (n, sign) => (sign && n > 0 ? '+' : sign && n < 0 ? '−' : '') + Math.abs(n).toLocaleString('fr-FR', { minimumFractionDigits:1, maximumFractionDigits:1 });
const W_RANGES = [['1m', '1 mois', 30], ['3m', '3 mois', 91], ['1a', '1 an', 365], ['all', 'Tout', 0]];
let gymRange = '3m';

let gymTimer = null, gymChain = Promise.resolve();
function gymPersist(patch, later){
  S.profile.settings = { ...(S.profile.settings || {}), ...patch };
  clearTimeout(gymTimer);
  const st = $('#gstat'); if(st) st.textContent = 'Enregistrement…';
  const run = () => { gymChain = gymChain.then(async () => {
    try { await q(sb.from('profiles').update({ settings:S.profile.settings }).eq('id', user.id)); const s = $('#gstat'); if(s) s.textContent = 'Enregistré'; }
    catch { const s = $('#gstat'); if(s) s.textContent = 'Non enregistré'; }
  }); };
  if(later) gymTimer = setTimeout(run, 700); else run();
}
const gymSave = (plan, later) => gymPersist({ gym:plan }, later);

function gymWeightCard(){
  const all = gymWeights(), today = localDate(), last = all.at(-1), prev = all.at(-2);
  const days = (W_RANGES.find(r => r[0] === gymRange) || W_RANGES[1])[2];
  const pts = days ? all.filter(x => x.d > addDays(today, -days)) : all;
  const trend = (a, b) => b > a ? 'up' : b < a ? 'down' : 'flat';
  const delta = last && prev ? Math.round((last.kg - prev.kg) * 10) / 10 : null;
  const span = pts.length > 1 ? Math.round((pts.at(-1).kg - pts[0].kg) * 10) / 10 : null;
  const arrow = t => t === 'flat' ? '' : ic(t === 'up' ? 'trendUp' : 'trendDown', 16, 2.4);
  const dateOpts = Array.from({ length:30 }, (_, k) => { const d = addDays(today, -k);
    return `<option value="${d}">${k === 0 ? "Aujourd'hui" : k === 1 ? 'Hier' : cap(fmtDate(d, { weekday:'short', day:'numeric', month:'short' }))}</option>`; }).join('');
  const recent = all.slice(-4).reverse();
  return `<section class="card gw" aria-labelledby="gwT">
    <div class="gw-top">
      <div class="gw-now">
        <h2 id="gwT">Poids</h2>
        ${last ? `<div class="gw-kg num">${kgFmt(last.kg)}<small>kg</small></div>
        ${delta !== null ? `<div class="gw-delta ${trend(prev.kg, last.kg)}">${arrow(trend(prev.kg, last.kg))}<span class="num">${kgFmt(delta, true)} kg · ${kgFmt(delta / prev.kg * 100, true)} %</span><span class="gw-since">depuis le ${fmtDate(prev.d, { day:'numeric', month:'short' })}</span></div>` : `<div class="gw-delta flat"><span class="gw-since">Ajoute une 2ᵉ pesée pour voir l'évolution</span></div>`}` : `<p class="gw-empty">Ajoute ta première pesée pour voir ta courbe.</p>`}
      </div>
      ${all.length > 1 ? `<div class="seg gw-rng" role="group" aria-label="Période de la courbe">${W_RANGES.map(([k, l]) => `<button type="button" data-wr="${k}" class="${k === gymRange ? 'on' : ''}" aria-pressed="${k === gymRange}">${l}</button>`).join('')}</div>` : ''}
    </div>
    <div class="gw-body">
      <div class="gw-chart">${pts.length > 1 ? `<canvas id="cWeight" role="img" aria-label="Courbe du poids, ${pts.length} pesées${span !== null ? `, ${kgFmt(span, true)} kg sur la période` : ''}"></canvas>${span !== null ? `<p class="gw-span ${trend(0, span)}">${arrow(trend(0, span))}<span class="num">${kgFmt(span, true)} kg</span> sur la période</p>` : ''}`
        : `<div class="gw-ph">${ic('trendUp', 22, 1.8)}<span>${all.length ? 'Pas assez de pesées sur cette période' : 'Ta courbe apparaîtra ici'}</span></div>`}</div>
      <div class="gw-side">
        <form id="gwForm" class="gw-form" novalidate>
          <label class="sr" for="gwD">Date de la pesée</label><select id="gwD">${dateOpts}</select>
          <div class="gw-in"><label class="sr" for="gwK">Poids en kilos</label><input id="gwK" type="text" inputmode="decimal" autocomplete="off" placeholder="${last ? kgFmt(last.kg) : '75,0'}"><span aria-hidden="true">kg</span></div>
          <button class="btn" id="gwGo">Ajouter</button>
        </form>
        ${recent.length ? `<ul class="gw-list" aria-label="Dernières pesées">${recent.map(x => `<li><span>${x.d === today ? "Aujourd'hui" : cap(fmtDate(x.d, { weekday:'short', day:'numeric', month:'short' }))}</span><b class="num">${kgFmt(x.kg)} kg</b><button type="button" class="gw-x" data-wd="${x.d}" aria-label="Supprimer la pesée du ${fmtDate(x.d, { day:'numeric', month:'long' })}">${ic('x', 14, 2.4)}</button></li>`).join('')}</ul>` : ''}
      </div>
    </div>
  </section>`;
}
function gymWeightChart(){
  const el = $('#cWeight'); if(!el) return;
  const all = gymWeights(), days = (W_RANGES.find(r => r[0] === gymRange) || W_RANGES[1])[2];
  const pts = days ? all.filter(x => x.d > addDays(localDate(), -days)) : all;
  const col = cv(pts.at(-1).kg >= pts[0].kg ? '--green' : '--red');
  charts.wt?.destroy();
  charts.wt = new Chart(el, { type:'line',
    data:{ labels:pts.map(x => fmtDate(x.d, { day:'numeric', month:'short' })), datasets:[{ data:pts.map(x => x.kg), borderColor:col, backgroundColor:hexA(col, .12), fill:true, tension:.3, borderWidth:2.5, pointRadius:pts.length > 40 ? 0 : 3, pointHoverRadius:5, pointBackgroundColor:col }] },
    options:{ animation:matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration:400 }, plugins:{ legend:{ display:false }, tooltip:{ displayColors:false, callbacks:{ label:c => `${kgFmt(c.parsed.y)} kg` } } },
      scales:{ y:{ grace:'10%', border:{ display:false }, ticks:{ maxTicksLimit:5, callback:v => `${kgFmt(v)} kg` } }, x:{ grid:{ display:false }, border:{ display:false }, ticks:{ maxRotation:0, autoSkipPadding:14 } } } } });
}
function gymWeightBind(){
  $$('[data-wr]').forEach(b => b.onclick = () => { gymRange = b.dataset.wr; VIEWS.gym(); $(`[data-wr="${gymRange}"]`)?.focus(); });
  $('#gwForm').onsubmit = e => { e.preventDefault();
    const inp = $('#gwK'), kg = Math.round(parseFloat(inp.value.replace(',', '.')) * 10) / 10, d = $('#gwD').value;
    if(!(kg >= W_MIN && kg <= W_MAX)) return fieldErr('gwK', `Entre un poids entre ${W_MIN} et ${W_MAX} kg, par exemple 72,5.`);
    if(!isDate(d)) return;
    const had = gymWeights().find(x => x.d === d);
    gymPersist({ weight:[...gymWeights().filter(x => x.d !== d), { d, kg }].sort((a, b) => a.d.localeCompare(b.d)) });
    VIEWS.gym(); toast(had ? `Pesée du ${fmtDate(d, { day:'numeric', month:'short' })} mise à jour` : 'Pesée ajoutée'); $('#gwK')?.focus();
  };
  $$('[data-wd]').forEach(b => b.onclick = () => {
    const before = gymWeights(), d = b.dataset.wd;
    gymPersist({ weight:before.filter(x => x.d !== d) }); VIEWS.gym();
    toast('Pesée supprimée', '', { label:'Annuler', fn:() => { gymPersist({ weight:before }); if(view === 'gym') VIEWS.gym(); } });
  });
  gymWeightChart();
}

/* Edit one day in a sheet (the week list only shows the result). */
function gymEdit(i){
  const d = gymPlan()[i], day = GYM_DAYS[i].toLowerCase();
  openModal(GYM_DAYS[i], `
    <label class="f" id="gmL">Groupes musculaires</label>
    <div class="gchips" role="group" aria-labelledby="gmL">${GYM_GROUPS.map(([k, l]) => `<button type="button" class="gchip" data-k="${k}" aria-pressed="${d.g.includes(k)}">${l}</button>`).join('')}</div>
    <div class="gm-time" ${d.g.includes('repos') ? 'hidden' : ''}>
      <div><label class="f" for="gmS">Heure</label><select id="gmS" name="s"><option value="">Sans heure</option>${GYM_TIMES.map(t => `<option value="${t}"${t === d.s ? ' selected' : ''}>${t.replace(':', 'h')}</option>`).join('')}</select></div>
      <div><label class="f" for="gmD">Durée</label><select id="gmD" name="d">${GYM_DUR.map(m => `<option value="${m}"${m === d.d ? ' selected' : ''}>${gymDur(m)}</option>`).join('')}</select></div>
    </div>
    <label class="f" for="gmN">Exercices</label>
    <textarea id="gmN" name="n" maxlength="600" rows="4" placeholder="Développé couché 4 × 8, tractions 3 × 10…">${esc(d.n)}</textarea>`,
    async f => {
      const g = [...document.querySelectorAll('#mform .gchip[aria-pressed=true]')].map(b => b.dataset.k), p = gymPlan();
      p[i] = { g, n:(f.n || '').slice(0, 600), s:g.includes('repos') ? '' : f.s || '', d:+f.d || 60 };
      gymSave(p);
    }, 'OK');
  const chips = [...document.querySelectorAll('#mform .gchip')];
  chips.forEach(b => b.onclick = () => {
    const k = b.dataset.k, on = b.getAttribute('aria-pressed') !== 'true';
    chips.forEach(x => { if(x === b) x.setAttribute('aria-pressed', on); else if(on && (k === 'repos' || x.dataset.k === 'repos')) x.setAttribute('aria-pressed', false); });
    $('#mform .gm-time').hidden = $('#mform .gchip[data-k=repos]').getAttribute('aria-pressed') === 'true';
  });
  setTimeout(() => chips[0]?.focus(), 70);
}

VIEWS.gym = () => {
  const plan = gymPlan(), today = (new Date().getDay() + 6) % 7;
  const train = plan.filter(d => d.g.length && !d.g.includes('repos')).length, rest = plan.filter(d => d.g.includes('repos')).length;
  const sub = `${train} séance${train > 1 ? 's' : ''} · ${rest} jour${rest > 1 ? 's' : ''} de repos`;
  $('#main').innerHTML = `${head('Gym', sub, '<span class="muted small" id="gstat" role="status"></span>')}
  ${gymWeightCard()}
  <h2 class="gsec">Programme de la semaine</h2>
  <div class="card gtab-wrap"><table class="gtab">
    <thead><tr><th scope="col">Jour</th><th scope="col">Séance</th><th scope="col">Heure</th><th scope="col" class="gt-dur">Durée</th><th scope="col" class="gt-ex">Exercices</th><th scope="col"><span class="sr">Modifier</span></th></tr></thead>
    <tbody>${plan.map((d, i) => {
      const off = d.g.includes('repos'), empty = !d.g.length, timed = d.s && !off, dash = '<span class="gt-none" aria-label="aucune">—</span>';
      return `<tr class="${i === today ? 'today' : ''}${off || empty ? ' quiet' : ''}" data-gd="${i}">
        <th scope="row">${GYM_DAYS[i]}${i === today ? `<i aria-hidden="true"></i><span class="sr"> (aujourd'hui)</span>` : ''}</th>
        <td class="gt-s">${empty ? dash : esc(gymLabel(d))}</td>
        <td class="num">${timed ? d.s.replace(':', 'h') : dash}</td>
        <td class="num gt-dur">${timed ? gymDur(d.d) : dash}</td>
        <td class="gt-ex">${d.n.trim() ? esc(d.n.trim()) : dash}</td>
        <td class="gt-ed"><button type="button" class="btn sm gray icon" data-gde="${i}" aria-label="Modifier ${GYM_DAYS[i].toLowerCase()}">${ic('pencil', 14, 2)}</button></td>
      </tr>`; }).join('')}</tbody>
  </table></div>`;
  gymWeightBind();
  $$('tr[data-gd]').forEach(r => r.onclick = () => gymEdit(+r.dataset.gd));
  $$('[data-gde]').forEach(b => b.onclick = e => { e.stopPropagation(); gymEdit(+b.dataset.gde); });
};
