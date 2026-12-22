/* ---------- Gym: a fixed 7-day training plan (Monday → Sunday), saved in profiles.settings.gym ---------- */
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
let gymTimer = null, gymChain = Promise.resolve();
function gymSave(plan, later){
  S.profile.settings = { ...(S.profile.settings || {}), gym:plan };
  clearTimeout(gymTimer);
  const st = $('#gstat'); if(st) st.textContent = 'Enregistrement…';
  const run = () => { gymChain = gymChain.then(async () => {
    try { await q(sb.from('profiles').update({ settings:S.profile.settings }).eq('id', user.id)); const s = $('#gstat'); if(s) s.textContent = 'Enregistré'; }
    catch { const s = $('#gstat'); if(s) s.textContent = 'Non enregistré'; }
  }); };
  if(later) gymTimer = setTimeout(run, 700); else run();
}
VIEWS.gym = () => {
  const plan = gymPlan(), today = (new Date().getDay() + 6) % 7;
  const train = plan.filter(d => d.g.length && !d.g.includes('repos')).length, rest = plan.filter(d => d.g.includes('repos')).length;
  const sub = `${train} séance${train > 1 ? 's' : ''} · ${rest} jour${rest > 1 ? 's' : ''} de repos`;
  $('#main').innerHTML = `${head('Gym', sub, '<span class="muted small" id="gstat" role="status"></span>')}
  <div class="gym">${plan.map((d, i) => { const off = d.g.includes('repos'), day = GYM_DAYS[i].toLowerCase();
    return `<section class="gday${i === today ? ' today' : ''}${off ? ' off' : ''}" aria-labelledby="gd${i}">
      <div class="gtop"><h2 id="gd${i}">${GYM_DAYS[i]}</h2>${i === today ? `<span class="gnow">Aujourd'hui</span>` : ''}</div>
      <div class="gchips" role="group" aria-label="À travailler le ${day}">${GYM_GROUPS.map(([k, l]) => `<button type="button" class="gchip" data-d="${i}" data-k="${k}" aria-pressed="${d.g.includes(k)}">${l}</button>`).join('')}</div>
      ${d.g.length && !off ? `<div class="gtime"><label for="gs${i}">${ic('clock', 15, 2)}<span class="sr">Heure de la séance du ${day}</span></label><select id="gs${i}" class="gsel" data-d="${i}" data-f="s"><option value="">Heure</option>${GYM_TIMES.map(t => `<option value="${t}"${t === d.s ? ' selected' : ''}>${t.replace(':', 'h')}</option>`).join('')}</select>
        <label class="sr" for="gdu${i}">Durée de la séance du ${day}</label><select id="gdu${i}" class="gsel" data-d="${i}" data-f="d" ${d.s ? '' : 'disabled'}>${GYM_DUR.map(m => `<option value="${m}"${m === d.d ? ' selected' : ''}>${gymDur(m)}</option>`).join('')}</select></div>` : ''}
      <label class="sr" for="gn${i}">Exercices du ${day}</label>
      <textarea id="gn${i}" class="gnote" data-d="${i}" maxlength="600" rows="3" placeholder="${off ? 'Repos : marche, étirements…' : 'Exercices, séries × répétitions…'}">${esc(d.n)}</textarea>
    </section>`; }).join('')}</div>`;
  $$('.gchip').forEach(b => b.onclick = () => {
    const p = gymPlan(), d = p[+b.dataset.d], k = b.dataset.k;
    d.g = d.g.includes(k) ? d.g.filter(x => x !== k) : k === 'repos' ? ['repos'] : [...d.g.filter(x => x !== 'repos'), k];
    gymSave(p); VIEWS.gym();
    $(`.gchip[data-d="${b.dataset.d}"][data-k="${k}"]`)?.focus();
  });
  $$('.gsel').forEach(s => s.onchange = () => { const p = gymPlan(), d = p[+s.dataset.d]; if(s.dataset.f === 's') d.s = s.value; else d.d = +s.value;
    gymSave(p); const du = $(`#gdu${s.dataset.d}`); if(du) du.disabled = !d.s; });
  $$('.gnote').forEach(t => t.oninput = () => { const p = gymPlan(); p[+t.dataset.d].n = t.value.slice(0, 600); gymSave(p, true); });
};
