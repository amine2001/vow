/* ---------- Onboarding (once, after the first sign-in) ---------- */
const OB_FOCUS = [['sport', 'Sport et forme', 'dumbbell'], ['etudes', 'Études', 'graduation'], ['travail', 'Travail et projets', 'briefcase'], ['sommeil', 'Sommeil', 'bed'], ['argent', 'Argent', 'wallet'], ['discipline', 'Discipline et envies', 'shield'], ['mental', 'Mental et calme', 'leaf'], ['lecture', 'Lecture', 'bookOpen']];
const OB_OBST = [['procrastination', 'Je repousse à plus tard', 'clock'], ['telephone', 'Téléphone et réseaux', 'phone'], ['motivation', 'La motivation retombe vite', 'trendDown'], ['temps', 'Pas assez de temps', 'timer'], ['plan', 'Pas de plan clair', 'compass'], ['fatigue', 'Fatigue et sommeil', 'coffee']];
const OB_LEVEL = [[1, 'Au plus bas'], [2, 'Fragile'], [3, 'Moyen'], [4, 'Solide'], [5, 'Inarrêtable']];
const OB_HEARD = [['tiktok', 'TikTok', 'tiktok'], ['instagram', 'Instagram', 'instagram'], ['youtube', 'YouTube', 'youtube'], ['linkedin', 'LinkedIn', 'linkedin'], ['ami', 'Un ami', 'users'], ['autre', 'Autre', 'more']];
/* Icons the app set lacks, drawn on the same 24px grid, 1.9 stroke, round caps as ic(). */
const OB_SVG = {
  phone:'<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  instagram:'<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01"/>',
  youtube:'<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="m10.5 9.5 4 2.5-4 2.5z"/>',
  linkedin:'<rect x="3.5" y="3.5" width="17" height="17" rx="3.5"/><path d="M8 10.5V16M8 7.5v.01M11.5 16v-5.5M11.5 13c0-1.8 1-2.7 2.3-2.7S16 11.2 16 13v3"/>',
  tiktok:'<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.4 2.6 2.1 4.3 5 4.6"/>',
};
const obIc = (n, s = 20) => I[n] ? ic(n, s, 1.9) : `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${OB_SVG[n] || ''}</svg>`;
/* Discipline level as a 5-bar meter: n bars filled, the rest faint. */
const obMeter = (n, s = 22) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">${[1, 2, 3, 4, 5].map(i => `<path d="M${i * 4} 20V${20 - i * 3}"${i > n ? ' opacity=".28"' : ''}/>`).join('')}</svg>`;
const OB_CAT = { sport:'Santé', sommeil:'Santé', etudes:'Apprentissage', lecture:'Apprentissage', travail:'Carrière', argent:'Finances', mental:'Personnel', discipline:'Personnel' };

/* Returns null when migration_v8 is not applied (the app never blocks on it). */
async function obState(){
  const [o, m] = await Promise.all([
    sb.from('onboarding').select('user_id,wake_time,sleep_time').eq('user_id', user.id).maybeSingle(),
    sb.from('member_info').select('*').eq('user_id', user.id).maybeSingle(),
  ]);
  if(o.error || m.error) return null;
  if(o.data) S.rhythm = { wake:o.data.wake_time, sleep:o.data.sleep_time };
  let info = m.data;
  if(!info){
    const row = cleanInfo(user.user_metadata || {});
    if(row.first_name){ const r = await sb.from('member_info').upsert(row).select().maybeSingle(); if(!r.error) info = r.data; }
  }
  if(info?.first_name && !dispName()){
    const r = await sb.from('profiles').update({ display_name:info.first_name }).eq('id', user.id).select().single();
    if(!r.error) S.profile = { ...r.data, life_wheel:r.data.life_wheel || {}, settings:r.data.settings || {} };
  }
  return { done:!!o.data, info };
}

function renderOnboarding(info, done){
  const A = { focus:[], obstacle:'', level:0, wake:'07:00', sleep:'23:00', goal:'', addGoal:true, heard:'' };
  const me = { ...(info || cleanInfo(user.user_metadata || {})) };
  const steps = [...(info?.first_name && info?.country && info?.birth_date ? [] : ['me']), 'focus', 'obstacle', 'level', 'rhythm', 'goal', 'heard'];
  let k = 0;
  const opt = (val, label, on, icon) => `<button type="button" class="ob-opt" data-v="${esc(String(val))}" aria-pressed="${on}"><span class="ob-ic" aria-hidden="true">${icon}</span><span class="ob-l">${esc(label)}</span><span class="ob-tick" aria-hidden="true">${ic('check', 13, 3)}</span></button>`;
  const name = () => esc(me.first_name || dispName() || '');
  const Q = {
    me: () => ({ t:'Faisons connaissance', s:'Ces infos restent privées.', h:`<div class="af">
      <div class="row2"><div><label for="of">Prénom</label><input id="of" maxlength="40" autocomplete="given-name" value="${esc(me.first_name || dispName() || '')}"></div>
      <div><label for="ol">Nom <span class="opt">(facultatif)</span></label><input id="ol" maxlength="60" autocomplete="family-name" value="${esc(me.last_name || '')}"></div></div>
      <div><label for="oco">Pays</label><select id="oco">${countryOptions(me.country || guessCountry())}</select></div>
      <div class="row2"><div><label for="ob">Date de naissance</label><input id="ob" type="date" max="${addDays(localDate(), -13 * 365.25 | 0)}" value="${esc(me.birth_date || '')}"></div>
      <div><label for="og">Genre <span class="opt">(facultatif)</span></label><select id="og"><option value="">—</option>${GENDERS.map(g => `<option value="${g[0]}"${me.gender === g[0] ? ' selected' : ''}>${g[1]}</option>`).join('')}</select></div></div></div>`,
      read: () => Object.assign(me, { first_name:$('#of').value.trim(), last_name:$('#ol').value.trim(), country:$('#oco').value, birth_date:$('#ob').value, gender:$('#og').value }),
      ok: () => !me.first_name ? fieldErr('of', 'Entre ton prénom.') : !me.country ? fieldErr('oco', 'Choisis ton pays.') : !me.birth_date ? fieldErr('ob', 'Entre ta date de naissance.') : !(ageOf(me.birth_date) >= 13 && ageOf(me.birth_date) <= 110) ? fieldErr('ob', 'Vérifie ta date de naissance (13 ans minimum).') : true }),
    focus: () => ({ t:`${name() ? name() + ', q' : 'Q'}u'est-ce que tu veux améliorer ?`, s:'Choisis tout ce qui compte pour toi en ce moment.', h:`<div class="ob-opts" role="group" aria-label="Domaines à améliorer">${OB_FOCUS.map(([v, l, i]) => opt(v, l, A.focus.includes(v), obIc(i))).join('')}</div>`,
      pick: v => { A.focus = A.focus.includes(v) ? A.focus.filter(x => x !== v) : [...A.focus, v]; }, ok: () => A.focus.length ? true : (toast('Choisis au moins un domaine.', 'err'), false) }),
    obstacle: () => ({ t:'Qu\'est-ce qui te freine le plus ?', s:'Ton coach s\'en servira pour t\'aider au bon moment.', h:`<div class="ob-opts" role="group" aria-label="Principal frein">${OB_OBST.map(([v, l, i]) => opt(v, l, A.obstacle === v, obIc(i))).join('')}</div>`,
      pick: v => { A.obstacle = v; }, ok: () => A.obstacle ? true : (toast('Choisis une réponse.', 'err'), false) }),
    level: () => ({ t:'Ta discipline aujourd\'hui ?', s:'Sois honnête : c\'est ton point de départ, pas une note.', h:`<div class="ob-opts ob-scale" role="group" aria-label="Niveau de discipline">${OB_LEVEL.map(([v, l]) => opt(v, `${v} · ${l}`, A.level === v, obMeter(v))).join('')}</div>`,
      pick: v => { A.level = +v; }, ok: () => A.level ? true : (toast('Choisis un niveau.', 'err'), false) }),
    rhythm: () => ({ t:'Quel est ton rythme ?', s:'Pour placer tes journées au bon moment dans le planning.', h:`<div class="af"><div class="row2">
      <div><label for="ow" class="ob-lab">${obIc('sunrise', 16)}Je me lève vers</label><input id="ow" type="time" value="${A.wake}"></div>
      <div><label for="osl" class="ob-lab">${obIc('moon', 16)}Je me couche vers</label><input id="osl" type="time" value="${A.sleep}"></div></div></div>`,
      read: () => { A.wake = $('#ow').value || ''; A.sleep = $('#osl').value || ''; }, ok: () => true }),
    goal: () => ({ t:'Ton objectif n°1 pour les 3 prochains mois ?', s:'Une phrase suffit. Tu pourras le découper en étapes avec le coach.', h:`<div class="af">
      <div class="ob-field"><label for="ogl" class="sr">Objectif principal</label><span class="ob-fic" aria-hidden="true">${obIc('flag', 18)}</span><input id="ogl" maxlength="200" placeholder="Ex. Courir un 10 km, réussir mon semestre…" value="${esc(A.goal)}"></div>
      <label class="ob-check"><input type="checkbox" id="oadd"${A.addGoal ? ' checked' : ''}> L'ajouter à mes objectifs VOW</label></div>`,
      read: () => { A.goal = $('#ogl').value.trim(); A.addGoal = $('#oadd').checked; }, ok: () => true }),
    heard: () => ({ t:'Comment as-tu connu VOW ?', s:'Dernière question.', h:`<div class="ob-opts" role="group" aria-label="Origine">${OB_HEARD.map(([v, l, i]) => opt(v, l, A.heard === v, obIc(i))).join('')}</div>`,
      pick: v => { A.heard = v; }, ok: () => true }),
  };
  async function finish(skipped){
    if(steps.includes('me') && cleanInfo(me).first_name){
      const r = await sb.from('member_info').upsert({ ...cleanInfo(me), updated_at:new Date().toISOString() }).select().maybeSingle();
      if(r.error) return toast(r.error.message, 'err');
      if(!dispName() || !info){ const p = await sb.from('profiles').update({ display_name:cleanInfo(me).first_name }).eq('id', user.id).select().single(); if(!p.error) S.profile = { ...p.data, life_wheel:p.data.life_wheel || {}, settings:p.data.settings || {} }; }
    }
    const row = skipped ? { skipped:true } : { focus_areas:A.focus, main_obstacle:A.obstacle || null, discipline_level:A.level || null, wake_time:A.wake || null, sleep_time:A.sleep || null, main_goal:A.goal || null, heard_from:A.heard || null, skipped:false };
    const r = await sb.from('onboarding').upsert({ ...row, completed_at:new Date().toISOString() });
    if(r.error) return toast(r.error.message, 'err');
    if(!skipped) S.rhythm = { wake:A.wake || null, sleep:A.sleep || null };
    if(!skipped && A.goal && A.addGoal){
      try { S.goals.unshift(await q(sb.from('goals').insert({ title:A.goal, category:OB_CAT[A.focus[0]] || 'Personnel' }).select().single())); } catch {}
    }
    toast(skipped ? 'Tu pourras compléter ton profil plus tard.' : 'C\'est parti. Tiens tes vœux !');
    done();
  }
  let pct = 0, dir = '';
  function paint(){
    const id = steps[k], st = Q[id](), was = pct; pct = (k + 1) / steps.length * 100;
    $('#root').innerHTML = `<div class="ob">
      <div class="ob-top">
        <button type="button" class="ob-back" id="obk" ${k ? '' : 'style="visibility:hidden"'} aria-label="Question précédente">${ic('chevL', 18, 2.4)}</button>
        <div class="ob-bar" role="progressbar" aria-valuemin="1" aria-valuemax="${steps.length}" aria-valuenow="${k + 1}" aria-label="Étape ${k + 1} sur ${steps.length}"><i style="width:${was}%"></i></div>
        <span class="ob-count" aria-hidden="true">${k + 1}/${steps.length}</span>
        ${id === 'me' ? '' : '<button type="button" class="tlink" id="oskip">Passer</button>'}
      </div>
      <form class="ob-body ${dir}" id="obf" novalidate>
        <h2 id="obt" tabindex="-1">${st.t}</h2>
        <p class="sub">${st.s}</p>
        ${st.h}
        <button class="btn ob-next" id="obn">${k === steps.length - 1 ? 'Terminer' : 'Continuer'}</button>
      </form>
    </div>`;
    requestAnimationFrame(() => requestAnimationFrame(() => { const bar = $('.ob-bar i'); if(bar) bar.style.width = pct + '%'; }));
    $('#obt').focus({ preventScroll:true });
    $$('.ob-opt').forEach(b => b.onclick = () => { st.pick(b.dataset.v); const multi = id === 'focus';
      $$('.ob-opt').forEach(x => x.setAttribute('aria-pressed', multi ? A.focus.includes(x.dataset.v) : x === b)); });
    $('#obk').onclick = () => { st.read?.(); k = Math.max(0, k - 1); dir = 'back'; paint(); };
    const sk = $('#oskip'); if(sk) sk.onclick = () => busy(sk, () => finish(true));
    $('#obf').onsubmit = e => { e.preventDefault(); st.read?.(); if(st.ok() !== true) return;
      if(k < steps.length - 1){ k++; dir = 'fwd'; paint(); } else busy($('#obn'), () => finish(false)); };
  }
  paint();
}

async function start(){
  $('#root').innerHTML = `<div class="empty" style="padding-top:42vh"><div class="loader"></div>Chargement</div>`;
  try { await loadAll(); }
  catch(e){
    const mig = /tasks|skipped|time_of_day|icon|days|column|schema cache|programs|courses|lessons|program_id|money_tx|money_recurring/i.test(e.message||'');
    $('#root').innerHTML = `<div class="auth"><div class="box">${appIcon(64)}<h2 style="font-size:24px">Base à mettre à jour</h2><p>${esc(e.message)}</p>
      <p class="small">${mig ? 'Exécute les fichiers <b>migration_v…sql</b> pas encore appliqués (le plus récent : <b>migration_v5.sql</b>) dans Supabase → SQL Editor, puis recharge la page.' : 'Vérifie que <b>supabase_schema.sql</b> a bien été exécuté dans le SQL Editor.'}</p>
      <button class="btn gray" id="mOut">Se déconnecter</button></div></div>`;
    $('#mOut').onclick = () => sb.auth.signOut();
    return;
  }
  try { await ensureRecurring(); } catch {}
  const enter = () => { { const hv = viewFromHash(); if(hv) view = hv; } renderShell(); render(); resumeTimer(); askName(); };
  let ob = null; try { ob = await obState(); } catch {}
  if(ob && !ob.done) return renderOnboarding(ob.info, enter);
  enter();
}

async function loadAll(){
  const since = addDays(localDate(), -400);
  const [goals, ms, habits, logs, journal, focus, chat, tasks, programs, courses, lessons, money, recurring, prof] = await Promise.all([
    q(sb.from('goals').select('*').order('created_at',{ascending:false})),
    qAll(() => sb.from('milestones').select('*').order('position').order('created_at').order('id')),
    q(sb.from('habits').select('*').order('created_at')),
    qAll(() => sb.from('habit_logs').select('id,habit_id,log_date,skipped,created_at').gte('log_date', since).order('log_date').order('id')),
    q(sb.from('journal_entries').select('*').order('entry_date',{ascending:false}).limit(1000)),
    q(sb.from('focus_sessions').select('*').order('created_at',{ascending:false}).limit(1000)),
    q(sb.from('ai_messages').select('*').order('created_at').limit(200)),
    qAll(() => sb.from('tasks').select('*').gte('task_date', addDays(localDate(), -120)).order('task_date').order('id')),
    q(sb.from('programs').select('*').order('created_at')),
    q(sb.from('courses').select('*').order('position').order('created_at')),
    qAll(() => sb.from('lessons').select('*').order('module_no').order('position').order('id')),
    qAll(() => sb.from('money_tx').select('*').gte('tx_date', addDays(localDate(), -400)).order('tx_date',{ascending:false}).order('created_at',{ascending:false}).order('id')),
    q(sb.from('money_recurring').select('*').order('day_of_month').order('created_at')),
    q(sb.from('profiles').select('*').eq('id', user.id).maybeSingle())
  ]);
  Object.assign(S, { goals, milestones:ms, habits, logs, journal, focus, chat, tasks, programs, courses, lessons, money, recurring });
  logsChanged();
  S.profile = prof || await q(sb.from('profiles').insert({ id:user.id, display_name:null }).select().single());
  S.profile.life_wheel ||= {}; S.profile.settings ||= {};
  xpSync();
}

