/* ---------- Statistiques ---------- */
VIEWS.dashboard = () => {
  const L = levelInfo(), today = localDate();
  const active = S.goals.filter(g => g.status==='active');
  const avg = active.length ? Math.round(active.reduce((a,g)=>a+goalProgress(g),0)/active.length) : 0;
  const hs = activeHabits(), topStreak = hs.reduce((m,h)=>Math.max(m,streak(h.id)),0);
  const last7 = S.journal.filter(j => j.entry_date >= addDays(today,-6) && j.mood);
  const moodAvg = last7.length ? (last7.reduce((a,j)=>a+j.mood,0)/last7.length).toFixed(1) : '–';
  const upcoming = active.filter(g=>g.target_date).sort((a,b)=>a.target_date.localeCompare(b.target_date)).slice(0,5);
  const hr = completionRate(today), tToday = S.tasks.filter(t=>t.task_date===today), tDone = tToday.filter(t=>t.done).length, fm = focusOn(today);
  const R = [cv('--accent'), cv('--text'), cv('--gray')], B = badges();

  $('#main').innerHTML = `
  ${head('Statistiques', "Ta progression, en un coup d'œil.")}
  <div class="grid g4">
    <div class="card span2"><div class="ch"><h3>Activité du jour</h3><span class="meta">${cap(fmtDate(today,{weekday:'long',day:'numeric',month:'long'}))}</span></div>
      <div class="rings">${ringsSvg([[hr||0,R[0]],[fm/focusGoal(),R[1]],[tToday.length?tDone/tToday.length:0,R[2]]],168,17)}
        <div class="legend">
          <div><div class="k">Habitudes</div><div class="v" style="color:${R[0]}">${hr===null?'–':Math.round(hr*100)}<small>%</small></div></div>
          <div><div class="k">Focus</div><div class="v" style="color:${R[1]}">${fm}<small>/${focusGoal()} MIN</small></div></div>
          <div><div class="k">Tâches</div><div class="v" style="color:${R[2]}">${tDone}<small>/${tToday.length}</small></div></div>
        </div></div></div>
    <div class="card kpi"><div class="l">${sq('rocket','#5E5CE6',24)}Rang</div><div class="v" style="font-size:24px">${L.name}</div><div class="bar" style="margin-top:10px;height:6px"><i style="width:${L.pct}%;background:var(--indigo)"></i></div><div class="s num">${L.xp} XP${L.nextName ? ` · encore ${L.toNext}` : ''}</div></div>
    <div class="card kpi"><div class="l">${sq('flame','#FF453A',24)}Série en cours</div><div class="v">${topStreak}<small>${topStreak>1?'jours':'jour'}</small></div><div class="s">La plus longue parmi tes habitudes</div></div>
    <div class="card kpi"><div class="l">${sq('target','#FF9F0A',24)}Objectifs actifs</div><div class="v">${active.length}</div><div class="s">Progression moyenne ${avg} %</div></div>
    <div class="card kpi"><div class="l">${sq('timer','#40C8E0',24)}Focus · 7 jours</div><div class="v">${Math.round(focusMinutes(7)/6)/10}<small>h</small></div><div class="s">${focusMinutes(30)} min sur 30 jours</div></div>
    <div class="card kpi"><div class="l">${sq('mood4','#64D2FF',24)}Humeur · 7 jours</div><div class="v">${moodAvg}<small>/ 5</small></div><div class="s">Série journal : ${journalStreak()} j</div></div>
    <div class="card kpi"><div class="l">${sq('today','#0A84FF',24)}Tâches · 7 jours</div><div class="v">${S.tasks.filter(t=>t.done && t.task_date>=addDays(today,-6) && t.task_date<=today).length}</div><div class="s">terminées</div></div>
  </div>
  <div class="grid g2" style="margin-top:18px">
    <div class="card"><div class="ch"><h3>Habitudes réalisées</h3><span class="meta">30 jours</span></div><div class="cbox" style="height:210px"><canvas id="cHabits"></canvas></div></div>
    <div class="card"><div class="ch"><h3>Humeur et énergie</h3><span class="meta">30 jours</span></div><div class="cbox" style="height:210px"><canvas id="cMood"></canvas></div></div>
  </div>
  <div class="grid g2" style="margin-top:18px">
    <div class="card"><div class="ch"><h3>Constance</h3><span class="meta">12 semaines</span></div><div class="heat" id="heat"></div><div class="muted small" style="margin-top:10px">Chaque case représente un jour. Plus elle est intense, plus tu as tenu tes habitudes.</div></div>
    <div class="card"><div class="ch"><h3>Roue de la vie</h3><button class="btn sm tint" id="wheelEdit">Évaluer</button></div>
      ${Object.keys(S.profile.life_wheel).length ? '<div class="cbox" style="height:260px"><canvas id="cWheel"></canvas></div>' : `<div class="empty">${ic('compass',30)}Note chaque domaine de ta vie de 1 à 10 pour voir ton équilibre.</div>`}</div>
  </div>
  <div class="grid g2" style="margin-top:18px">
    <div class="card"><div class="ch"><h3>Échéances</h3></div>
      <div class="list">${upcoming.length ? upcoming.map(g=>{const d=daysUntil(g.target_date), pc = pace(g);return `<div><div class="row between"><b style="font-weight:500">${esc(g.title)}</b><span class="pill" style="--c:${d<0?'var(--red)':d<=7?'var(--orange)':'var(--gray)'}">${d<0?`${-d} j de retard`:d===0?"Aujourd'hui":`J-${d}`}</span></div><div class="bar" style="margin-top:9px;height:6px"><i style="width:${goalProgress(g)}%;background:${pc?pc.color:'var(--blue)'}"></i>${pc?`<b class="pace" style="left:${pc.expected}%;height:12px;top:-3px"></b>`:''}</div></div>`}).join('') : `<div class="empty">${ic('flag',28)}Aucune échéance à venir.</div>`}</div></div>
    <div class="card"><div class="ch"><h3>Récompenses</h3><span class="meta">${B.filter(b=>b[3]).length}/${B.length}</span></div>
      <div class="awards">${B.map(([i,l,c,on])=>`<div class="award ${on?'on':'off'}" style="--c:${c}"><div class="medal">${ic(i,22,2.1)}</div>${l}</div>`).join('')}</div></div>
  </div>`;

  bindCommon(); $('#wheelEdit').onclick = editWheel;
  const days = [...Array(30)].map((_,i)=>addDays(today, i-29));
  charts.h = new Chart($('#cHabits'), { type:'bar', data:{ labels: days.map(d=>+d.slice(8)), datasets:[{ data: days.map(d=>{const r=completionRate(d);return r===null?0:Math.round(r*100)}), backgroundColor: cv('--green'), borderRadius:5, borderSkipped:false, maxBarThickness:14 }] }, options:{ plugins:{legend:{display:false}}, scales:{ y:{ min:0, max:100, border:{display:false}, ticks:{callback:v=>v+'%', maxTicksLimit:5} }, x:{grid:{display:false}, border:{display:false}, ticks:{maxRotation:0, autoSkipPadding:10}} } } });
  const jmap = Object.fromEntries(S.journal.map(j=>[j.entry_date,j]));
  charts.m = new Chart($('#cMood'), { type:'line', data:{ labels: days.map(d=>+d.slice(8)), datasets:[
    { label:'Humeur', data: days.map(d=>jmap[d]?.mood ?? null), borderColor:cv('--pink'), backgroundColor:cv('--pink'), spanGaps:true, tension:.4, pointRadius:3, borderWidth:2.5 },
    { label:'Énergie', data: days.map(d=>jmap[d]?.energy ?? null), borderColor:cv('--teal'), backgroundColor:cv('--teal'), spanGaps:true, tension:.4, pointRadius:3, borderWidth:2.5 } ] },
    options:{ scales:{ y:{min:1,max:5,ticks:{stepSize:1},border:{display:false}}, x:{grid:{display:false},border:{display:false},ticks:{maxRotation:0,autoSkipPadding:10}} }, plugins:{legend:{position:'bottom',labels:{usePointStyle:true,pointStyle:'circle',boxWidth:6,boxHeight:6}}} } });
  if($('#cWheel')) charts.w = new Chart($('#cWheel'), { type:'radar', data:{ labels: WHEEL, datasets:[{ data: WHEEL.map(k=>S.profile.life_wheel[k]||0), borderColor:cv('--indigo'), backgroundColor:hexA(cv('--indigo'),.2), pointBackgroundColor:cv('--indigo'), borderWidth:2 }] }, options:{ plugins:{legend:{display:false}}, scales:{ r:{ min:0, max:10, ticks:{display:false, stepSize:2}, angleLines:{color:cv('--sep')}, grid:{color:cv('--sep')} } } } });
  const heat = $('#heat'), start = addDays(today, -83 - new Date().getDay()), g = cv('--green');
  for(let i=0; i<92; i++){
    const d = addDays(start,i); if(d>today) break; const r = completionRate(d);
    const el = document.createElement('i'); el.title = `${fmtDate(d)} — ${r===null?'aucune habitude':Math.round(r*100)+' %'}`;
    if(r) el.style.background = hexA(g, 0.25 + 0.75*r); heat.appendChild(el);
  }
};
function editWheel(){
  const w = S.profile.life_wheel;
  openModal('Roue de la vie', `<p class="muted small" style="margin-top:14px">Note ta satisfaction actuelle dans chaque domaine (1 = très faible, 10 = excellent).</p>` +
    WHEEL.map(k=>`<div class="slider"><span>${k}</span><input type="range" min="1" max="10" name="${k}" value="${w[k]||5}"><b class="num">${w[k]||5}</b></div>`).join(''),
    async f => { const lw = Object.fromEntries(Object.entries(f).map(([k,v])=>[k,+v])); await q(sb.from('profiles').update({life_wheel:lw}).eq('id',user.id)); S.profile.life_wheel = lw; toast('Roue de la vie mise à jour'); });
  $$('.slider input').forEach(r => r.oninput = () => { r.nextElementSibling.textContent = r.value; });
}

/* ---------- Classement entre membres (table leaderboard, migration_v6.sql) ----------
   Partagé : nom affiché, niveau, XP total, XP de la semaine. Rien d'autre. Participation volontaire. */
const LB = { state:'idle', rows:[], at:0, tab:'reg' };
const lbJoined = () => S.profile.settings?.leaderboard === true;
const lbNoFn = e => /PGRST202|42883/.test(e?.code||'') || /could not find the function/i.test(e?.message||'');
const lbMissing = e => /42P01|PGRST205/.test(e?.code||'') || /could not find the table/i.test(e?.message||'');
const lbDenied = e => (e?.code||'') === '42501' || /permission denied/i.test(e?.message||'');
async function lbSyncMe(){
  const { data, error } = await sb.rpc('refresh_my_score', { p_tz: tzName(), p_name: (dispName() || '').slice(0, 40) || null });
  if(error) throw error;
  const row = Array.isArray(data) ? data[0] : data; if(row) S.srv = { xp:+row.xp || 0, base:xpCalc(), stats:row };
}
async function lbRefresh(force){
  if(!lbJoined() || !user) return;
  if(!force && (LB.state==='loading' || Date.now() - LB.at < 60000)) return;
  LB.state = 'loading'; LB.at = Date.now();
  try {
    await lbSyncMe();
    const { data, error } = await sb.from('leaderboard').select('user_id,display_name,xp,week_start,week_xp,kept,commitments,regularity').order('xp', { ascending:false }).limit(200);
    if(error) throw error;
    LB.rows = data || []; LB.state = 'ok';
  } catch(e){ LB.state = lbNoFn(e) ? 'needv7' : lbMissing(e) ? 'missing' : lbDenied(e) ? 'denied' : 'err'; LB.err = e?.message || ''; }
  renderSide();
  lbPaint();
}
function lbPaint(){ const box = $('#lbBox'); if(box){ box.innerHTML = lbHtml(); lbBind(); } }
function lbHtml(){
  const head = `<div class="lb-head"><h3>${ic('trophy',18)}Classement<button type="button" class="lb-info" id="lbInfo" aria-label="Les rangs VOW et comment gagner des points" title="Rangs et points">${ic('info',17)}</button></h3></div>${lbJoined() && LB.state==='ok' ? `<div class="seg lb-tabs" role="tablist" aria-label="Type de classement">${[['reg','Régularité'],['week','XP semaine'],['all','XP total']].map(([k,l]) => `<button type="button" role="tab" aria-selected="${LB.tab===k}" class="${LB.tab===k?'on':''}" data-lbtab="${k}">${l}</button>`).join('')}</div>` : ''}`;
  if(!lbJoined()) return `<div class="card lb">${head}<p class="muted small">Compare-toi aux autres membres de VOW : régularité de la semaine, XP et rang. Les points sont calculés par le serveur, avec des plafonds par jour : impossible de tricher.</p>
    <p class="muted small">Seuls ton nom, tes XP et ta régularité sont partagés. Jamais le détail de ta discipline, ton argent ni ton journal.</p>
    <button class="btn" id="lbJoin" style="width:100%">${ic('trophy',16)}Rejoindre le classement</button></div>`;
  if(LB.state==='needv7') return `<div class="card lb">${head}<p class="muted small">Le classement équitable n'est pas encore activé sur la base de données.</p><p class="small">Exécute <b>migration_v7.sql</b> dans Supabase → SQL Editor, puis recharge la page.</p><button class="btn sm gray" id="lbRetry">Réessayer</button></div>`;
  if(LB.state==='missing') return `<div class="card lb">${head}<p class="muted small">Le classement n'est pas encore activé sur la base de données.</p><p class="small">Exécute <b>migration_v6.sql</b> dans Supabase → SQL Editor, puis recharge la page.</p><button class="btn sm gray" id="lbRetry">Réessayer</button></div>`;
  if(LB.state==='denied') return `<div class="card lb">${head}<p class="muted small">La table existe, mais les membres n'ont pas encore le droit d'y accéder.</p><p class="small">Exécute dans Supabase → SQL Editor :</p><pre class="lb-sql">grant select, insert, update, delete
on public.leaderboard to authenticated;</pre><button class="btn sm gray" id="lbRetry">Réessayer</button></div>`;
  if(LB.state==='err') return `<div class="card lb">${head}<p class="muted small">Impossible de charger le classement.</p>${LB.err ? `<p class="muted small">${esc(LB.err)}</p>` : ''}<button class="btn sm gray" id="lbRetry">Réessayer</button></div>`;
  if(LB.state!=='ok') return `<div class="card lb">${head}<p class="muted small">Chargement…</p></div>`;
  const m = mondayOf(localDate()), tab = LB.tab, cur = r => r.week_start === m;
  const val = r => tab==='reg' ? (cur(r) ? r.regularity : null) : tab==='week' ? (cur(r) ? r.week_xp : 0) : r.xp;
  const rows = [...LB.rows].sort((a,b) => { const x = val(a), y = val(b); if(x === null || y === null) return (x === null) - (y === null) || b.xp - a.xp; return y - x || (tab==='reg' ? (cur(b) ? b.kept : 0) - (cur(a) ? a.kept : 0) : 0) || b.xp - a.xp; });
  const ranked = rows.filter(r => val(r) !== null), meIdx = ranked.findIndex(r => r.user_id===user.id);
  const shown = rows.slice(0, 10), me = rows.find(r => r.user_id===user.id); if(me && !shown.includes(me)) shown.push(me);
  const cell = r => { const v = val(r);
    if(tab==='reg') return v === null ? `<span class="lb-xp muted" title="Moins de 5 engagements cette semaine">—</span>` : `<span class="lb-xp num">${v}<small> %</small><i class="lb-sub">${r.kept}/${r.commitments}</i></span>`;
    return `<span class="lb-xp num">${v}<small> XP</small></span>`; };
  const row = r => { const k = ranked.indexOf(r), isMe = r.user_id===user.id, nm = esc(r.display_name||'Membre'), rk = rankOf(r.xp);
    return `<li class="lb-row ${isMe?'me':''} ${k>=0 && k<3?'top':''} ${k===0?'first':''}"><span class="lb-rank">${k>=0 ? k+1 : '–'}</span><span class="lb-av" aria-hidden="true">${esc((r.display_name||'?').trim().charAt(0).toUpperCase())}</span>
      <span class="lb-name"><b>${nm}${isMe?' <em>(toi)</em>':''}</b><small class="lb-rk">${rankBadge(rk.i, 16)}${rk.name}</small></span>${cell(r)}</li>`; };
  const n = ranked.length;
  const note = tab==='reg' ? 'Engagements tenus cette semaine (5 minimum pour être classé)' : tab==='week' ? 'Remis à zéro chaque lundi' : 'Depuis le début';
  return `<div class="card lb">${head}
    ${LB.rows.length < 2 ? `<p class="muted small">Tu es seul pour l'instant. Invite d'autres membres à rejoindre le classement.</p>` : ''}
    <ol class="lb-list">${shown.map(row).join('')}</ol>
    <p class="muted small lb-note">${note}</p>
    <div class="lb-foot"><span class="muted small">${meIdx>=0 ? `Ta position : <b>${meIdx+1}${meIdx===0?'er':'e'}</b> sur ${n}` : tab==='reg' ? 'Pas encore classé cette semaine' : ''}</span><button class="link small" id="lbLeave">Quitter</button></div></div>`;
}
function lbBind(){
  $('#lbJoin') && ($('#lbJoin').onclick = async () => {
    const settings = { ...(S.profile.settings||{}), leaderboard:true };
    try { const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); S.profile.settings = d.settings || settings; } catch { return; }
    LB.state = 'idle'; lbRefresh(true); lbPaint();
  });
  $('#lbRetry') && ($('#lbRetry').onclick = () => lbRefresh(true));
  $('#lbLeave') && ($('#lbLeave').onclick = async () => {
    if(!await ask('Quitter le classement ?', "Ton nom et tes XP ne seront plus visibles par les autres membres. Tes données dans VOW ne changent pas.", 'Quitter')) return;
    await sb.from('leaderboard').delete().eq('user_id', user.id);
    const settings = { ...(S.profile.settings||{}), leaderboard:false };
    try { const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); S.profile.settings = d.settings || settings; } catch {}
    LB.rows = []; LB.state = 'idle'; lbPaint();
  });
  $$('[data-lbtab]').forEach(b => b.onclick = () => { LB.tab = b.dataset.lbtab; lbPaint(); });
  $('#lbInfo') && ($('#lbInfo').onclick = rankInfo);
}

