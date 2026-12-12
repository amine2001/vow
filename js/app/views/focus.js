/* ---------- Focus ---------- */
const T = Object.assign({ total:25*60, left:25*60, running:false, mode:'focus', label:'', focusMin:25, breakMin:5, endAt:0 }, (()=>{ try { return JSON.parse(ls.get('timer')||'{}'); } catch { return {}; } })());
T.iv = null;
function saveTimer(){ const { iv, ...rest } = T; ls.set('timer', JSON.stringify(rest)); }
function tick(){ T.left = Math.max(0, Math.round((T.endAt - Date.now())/1000)); drawTimer(); if(T.left<=0){ pauseTimer(); finishPhase(true); } }
function resumeTimer(){ if(!T.running) return; if(T.endAt > Date.now()){ clearInterval(T.iv); T.iv = setInterval(tick, 500); tick(); } else { T.left = 0; T.running = false; finishPhase(true); } }
const RING_R = 130, RING_C = 2*Math.PI*RING_R;
/* ---------- Discipline (NoFap) ---------- */
const NF_STEPS = [1,3,7,14,21,30,60,90,180,365];
const nfData = () => S.profile.settings?.nofap || {};
const nfDays = (start = nfData().start, end = Date.now()) => start ? Math.max(0, Math.floor((new Date(end) - new Date(start)) / 864e5)) : 0;
let nfTimer = null;
async function nfSave(patch){
  const prev = S.profile.settings || {};
  const settings = { ...prev, nofap:{ ...(prev.nofap||{}), ...patch } };
  S.profile.settings = settings; render();
  try { const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); S.profile = { ...S.profile, ...d }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; }
  catch { S.profile.settings = prev; render(); }
}
function nfStartForm(){
  openModal('Commencer', `<p class="muted small" style="margin-top:14px">Le compteur démarre maintenant, ou à la date de ta dernière fois si tu as déjà commencé.</p>
    <label class="f">Depuis le</label><input type="date" name="d" value="${localDate()}" max="${localDate()}">
    <label class="f">Pourquoi tu le fais (facultatif)</label><textarea name="why" rows="3" placeholder="Ex : plus d'énergie, plus de focus, respect de moi-même…">${esc(nfData().why||'')}</textarea>`,
    async f => {
      const start = f.d && f.d !== localDate() ? new Date(f.d + 'T00:00:00').toISOString() : new Date().toISOString();
      await nfSave({ start, why:(f.why||'').trim() });
      toast('C\'est parti');
    }, 'Commencer');
}
function nfWhyForm(){
  openModal('Ma raison', `<label class="f" style="margin-top:14px">Pourquoi tu le fais</label><textarea name="why" rows="4" placeholder="Ex : plus d'énergie, plus de focus…">${esc(nfData().why||'')}</textarea>`,
    async f => { await nfSave({ why:(f.why||'').trim() }); }, 'Enregistrer');
}
function nfSos(){
  const why = nfData().why;
  openSheet('Envie forte', `<div class="nfsos">
    <div class="nfbreath"><i></i><span id="nfbTxt">Inspire</span></div>
    <p class="muted small" style="text-align:center">Respire avec le cercle. L'envie passe en général en 10 à 15 minutes.</p>
    ${why ? `<div class="nfwhy">${ic('flag',16)}<span>${esc(why)}</span></div>` : ''}
    <div class="group" style="margin-top:14px">${[['droplet','Douche froide ou eau sur le visage'],['dumbbell','20 pompes, maintenant'],['run','Sors marcher 10 minutes'],['users','Appelle ou écris à quelqu\'un'],['moon','Téléphone hors de la chambre']].map(([i,l]) => `<div class="cell"><span class="ni" style="color:var(--text2)">${ic(i,19)}</span><span class="lab">${l}</span></div>`).join('')}</div>
    <button class="btn" id="nfWon" style="width:100%;margin-top:18px;padding:13px;background:var(--text);color:var(--bg)">${ic('check',16,2.4)}J'ai tenu bon</button>
  </div>`);
  $('#nfWon').onclick = nfWon;
  let k = 0; const txt = ['Inspire','Bloque','Expire','Bloque'];
  clearInterval(nfTimer); nfTimer = setInterval(() => { const el = $('#nfbTxt'); if(!el || !$('#overlay').classList.contains('on')) return clearInterval(nfTimer); el.textContent = txt[++k % 4]; }, 4000);
}
const NF_TRIG = ['Ennui','Stress','Seul la nuit','Téléphone / réseaux','Fatigue','Solitude','Autre'];
const nfSlot = iso => { const h = new Date(iso).getHours(); return h < 5 || h >= 23 ? 'la nuit' : h < 12 ? 'le matin' : h < 18 ? "l'après-midi" : 'le soir'; };
function nfRelapse(){
  openModal('Nouveau départ', `<p class="muted small" style="margin-top:14px">Pas de culpabilité. Ta série est gardée dans l'historique et le compteur repart à zéro.</p>
    <label class="f">Qu'est-ce qui l'a déclenché ?</label>
    <div class="nftrig">${NF_TRIG.map(x => `<label><input type="radio" name="t" value="${x}"><span>${x}</span></label>`).join('')}</div>`,
    async f => {
      const d = nfData(), days = nfDays(), now = new Date().toISOString();
      const hist = [{ s:d.start, e:now, n:days, t:f.t || null }, ...(d.hist||[])].slice(0, 200);
      await nfSave({ start:now, best:Math.max(d.best||0, days), hist });
      toast('Nouveau départ');
    }, 'Recommencer');
}
async function nfWon(){
  const d = nfData(), ul = [new Date().toISOString(), ...(d.ul||[])].slice(0, 300);
  closeModal(); sb.from('urge_logs').insert({}).then(() => {}, () => {}); await nfSave({ urges:(d.urges||0) + 1, ul });
  toast('Bien joué. Une envie de moins.');
}
function nfInsights(d){
  const hist = d.hist || [], ul = d.ul || [];
  if(hist.length + ul.length < 2) return '';
  const lines = [];
  const tc = {}; hist.forEach(h => h.t && (tc[h.t] = (tc[h.t]||0) + 1));
  const top = Object.entries(tc).sort((a,b) => b[1]-a[1]);
  if(top.length) lines.push(['zap', `Déclencheur principal : <b>${esc(top[0][0])}</b> <span class="muted">(${top[0][1]} fois${top[1] ? ` · puis ${esc(top[1][0])}` : ''})</span>`]);
  const sc = {}; [...hist.map(h => h.e), ...ul].forEach(x => { const s = nfSlot(x); sc[s] = (sc[s]||0) + 1; });
  const ts = Object.entries(sc).sort((a,b) => b[1]-a[1])[0];
  if(ts) lines.push(['clock', `Moment à risque : <b>${ts[0]}</b> <span class="muted">(${ts[1]} sur ${hist.length + ul.length} envies et rechutes)</span>`]);
  if(hist.length >= 2){ const avg = Math.round(hist.reduce((a,h) => a + h.n, 0) / hist.length); lines.push(['trendUp', `Série moyenne : <b>${avg} jour${avg>1?'s':''}</b>`]); }
  return `<div class="mday" style="margin:22px 6px 8px">Ce que tes données disent</div><div class="group">${lines.map(([i,l]) => `<div class="cell"><span class="ni" style="color:var(--text2)">${ic(i,18)}</span><span class="lab" style="font-size:14px">${l}</span></div>`).join('')}</div>`;
}
VIEWS.nofap = () => {
  const d = nfData();
  if(!d.start){
    $('#main').innerHTML = `<div class="mwrap"><h1>Discipline</h1>
      <div class="nfhero"><span class="nfic">${ic('shield',34,1.6)}</span><b style="font-size:22px;display:block;margin-top:14px">Reprends le contrôle</b>
      <p class="muted" style="max-width:380px;margin:8px auto 20px">Un compteur de jours sans rechute. Un bouton si l'envie arrive. Rien d'autre.</p>
      <button class="btn" id="nfGo">Commencer</button></div></div>`;
    $('#nfGo').onclick = nfStartForm; return;
  }
  const days = nfDays(), best = Math.max(d.best||0, days);
  const ms = Date.now() - new Date(d.start), hrs = Math.floor(ms / 36e5) % 24;
  const next = NF_STEPS.find(s => s > days) || (Math.floor(days/365)+1)*365, prevS = [...NF_STEPS].reverse().find(s => s <= days) || 0;
  const pct = Math.round((days - prevS) / (next - prevS) * 100);
  // last 35 days: clean / relapse / before start
  const today = localDate(), relapseDays = new Set((d.hist||[]).map(h => localDate(new Date(h.e))));
  const firstStart = [d.start, ...(d.hist||[]).map(h=>h.s)].map(s => localDate(new Date(s))).sort()[0];
  const cells = Array.from({ length:35 }, (_, i) => { const dd = addDays(today, i - 34);
    const cls = relapseDays.has(dd) ? 'r' : dd < firstStart ? '' : 'ok';
    return `<i class="${cls} ${dd===today?'td':''}" title="${fmtDate(dd)}"></i>`; }).join('');
  $('#main').innerHTML = `<div class="mwrap">
    <div class="row between"><h1>Discipline</h1><button class="btn sm gray" id="nfWhy">${ic('flag',14)}Ma raison</button></div>
    <div class="mhero nfmain"><small>Série en cours</small><b class="num">${days} <span class="nfu">jour${days>1?'s':''}</span></b>
      <span>${days < 1 ? `${Math.floor(ms/36e5)} h` : `+ ${hrs} h`} · depuis le ${fmtDate(localDate(new Date(d.start)), { day:'numeric', month:'long' })}</span></div>
    <div class="card nfnext"><div class="row between"><span>Prochain palier : <b>${next} jour${next>1?'s':''}</b></span><span class="muted small num">encore ${next - days} j</span></div><div class="bar" style="margin-top:10px;height:6px"><i style="width:${pct}%;background:var(--text)"></i></div></div>
    <div class="row nfbtns"><button class="btn" id="nfSos">${ic('zap',16)}Envie forte</button><button class="btn gray" id="nfRel">${ic('shuffle',16)}J'ai rechuté</button></div>
    <div class="nfstats"><div><b class="num">${best}</b><small>Record</small></div><div><b class="num">${d.urges||0}</b><small>Envies vaincues</small></div><div><b class="num">${(d.hist||[]).length + 1}</b><small>Tentatives</small></div></div>
    ${nfInsights(d)}
    <div class="mday" style="margin:22px 6px 8px">35 derniers jours</div>
    <div class="card"><div class="nfcal">${cells}</div><div class="nfleg"><span><i class="ok"></i>Propre</span><span><i class="r"></i>Rechute</span></div></div>
    ${(d.hist||[]).length ? `<details class="nfhist"><summary>Séries passées <span class="muted">(${d.hist.length})</span>${ic('chevD',15)}</summary><div class="dlist group" style="margin-top:8px">${d.hist.slice(0,30).map(h => `<div class="drow"><div class="t"><b>${h.n} jour${h.n>1?'s':''}</b><span>${fmtDate(localDate(new Date(h.s)),{day:'numeric',month:'short'})} → ${fmtDate(localDate(new Date(h.e)),{day:'numeric',month:'short'})}${h.t ? ' · ' + esc(h.t) : ''}</span></div></div>`).join('')}</div></details>` : ''}
    <div style="text-align:center;margin:26px 0 10px"><button class="link small" id="nfReset" style="color:var(--text2)">Réinitialiser le suivi</button></div>
  </div>`;
  $('#nfSos').onclick = nfSos; $('#nfRel').onclick = nfRelapse; $('#nfWhy').onclick = nfWhyForm;
  $('#nfReset').onclick = async () => { if(!await ask('Tout effacer ?', 'Le compteur, le record et l\'historique seront supprimés.')) return;
    const prev = S.profile.settings || {}; const settings = { ...prev }; delete settings.nofap; S.profile.settings = settings; render();
    try { const r = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); S.profile = { ...S.profile, ...r }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; } catch { S.profile.settings = prev; render(); } };
};

VIEWS.focus = () => {
  const today = localDate(), fm = focusOn(today), goal = focusGoal();
  $('#main').innerHTML = `
  ${head('Focus', "Sessions de concentration. Chaque minute rapporte de l'XP.")}
  <div class="grid g-side">
    <div class="card" style="padding:26px 20px 30px">
      <div style="text-align:center"><div class="seg">${[[25,5],[50,10],[90,15]].map(([a,b])=>`<button data-pm="${a},${b}" class="${T.focusMin===a?'on':''}">${a} / ${b} min</button>`).join('')}</div></div>
      <div class="tring"><svg width="100%" height="100%" viewBox="0 0 290 290"><circle cx="145" cy="145" r="${RING_R}" fill="none" stroke="var(--fill2)" stroke-width="9"/><circle id="tarc" cx="145" cy="145" r="${RING_R}" fill="none" stroke-width="9" stroke-linecap="round" stroke-dasharray="${RING_C}" style="transition:stroke-dashoffset 1s linear,stroke .3s"/></svg>
        <div class="in"><div class="timer" id="tdisp"></div><div class="tmode" id="tmode"></div></div></div>
      <input id="tlabel" placeholder="Sur quoi tu travailles ?" value="${esc(T.label)}" style="max-width:340px;display:block;margin:14px auto 0;text-align:center">
      ${S.programs.some(p=>p.status==='active') ? `<select id="tprog" style="max-width:340px;display:block;margin:10px auto 0" aria-label="Formation liée"><option value="">Aucune formation liée</option>${S.programs.filter(p=>p.status==='active').map(p=>`<option value="${p.id}" ${T.program===p.id?'selected':''}>${esc(p.title)}</option>`).join('')}</select>` : ''}
      <div class="ctrls"><button class="rb g" id="treset">Réinit.</button><button class="rb" id="tgo"></button><button class="rb g" id="tskip">Passer</button></div>
    </div>
    <div class="grid" style="align-content:start">
      <div class="card"><div class="rings">${ringsSvg([[fm/goal,cv('--accent')]],110,14)}<div class="legend"><div><div class="k">Aujourd'hui</div><div class="v">${fm}<small> / ${goal} MIN</small></div></div><div class="muted small">${fm>=goal?'Objectif quotidien atteint.':`Encore ${goal-fm} min pour l'objectif.`}</div></div></div></div>
      <div class="card"><div class="ch"><h3>7 derniers jours</h3><span class="meta num">${focusMinutes(7)} min</span></div><div class="cbox" style="height:190px"><canvas id="cFocus"></canvas></div></div>
      <div class="card"><div class="ch"><h3>Sessions récentes</h3></div><div class="list" style="max-height:280px;overflow:auto">${S.focus.slice(0,20).map(f=>`<div class="lrow"><span class="ico" style="--c:var(--teal)">${ic('timer',17)}</span><div class="t"><b>${esc(f.label||'Session')}</b><span>${new Date(f.created_at).toLocaleString('fr-FR',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span></div><b class="num">${f.minutes} min</b></div>`).join('') || `<div class="empty">${ic('timer',28)}Aucune session pour l'instant.</div>`}</div></div>
    </div>
  </div>`;
  drawTimer();
  $$('[data-pm]').forEach(b => b.onclick = () => { if(T.running) return toast('Mets le minuteur en pause pour changer de durée','err'); const [a,c]=b.dataset.pm.split(',').map(Number); T.focusMin=a; T.breakMin=c; T.mode='focus'; T.total=T.left=a*60; saveTimer(); render(); });
  $('#tlabel').oninput = e => { T.label = e.target.value; saveTimer(); drawTimer(); };
  if($('#tprog')) $('#tprog').onchange = e => { T.program = e.target.value || null; saveTimer(); };
  $('#tgo').onclick = () => { T.running ? pauseTimer() : startTimer(); };
  $('#treset').onclick = () => { pauseTimer(); T.left=T.total; saveTimer(); drawTimer(); };
  $('#tskip').onclick = () => { pauseTimer(); finishPhase(false); };
  const days = [...Array(7)].map((_,i)=>addDays(today,i-6));
  charts.f = new Chart($('#cFocus'), { type:'bar', data:{ labels: days.map(d=>cap(new Date(d+'T12:00').toLocaleDateString('fr-FR',{weekday:'short'}))), datasets:[{ data: days.map(focusOn), backgroundColor: days.map(d=>d===today?cv('--teal'):hexA(cv('--teal'),.45)), borderRadius:6, borderSkipped:false, maxBarThickness:26 }] }, options:{ plugins:{legend:{display:false}}, scales:{ y:{ticks:{callback:v=>v+' min',maxTicksLimit:5},border:{display:false}}, x:{grid:{display:false},border:{display:false}} } } });
};
function drawTimer(){
  const m = String(Math.floor(T.left/60)).padStart(2,'0'), s = String(T.left%60).padStart(2,'0');
  document.title = T.running ? `${m}:${s} · ${T.mode==='focus'?'Focus':'Pause'} — VOW` : 'VOW';
  if(!$('#tdisp')) return;
  $('#tdisp').textContent = `${m}:${s}`; $('#tmode').textContent = T.mode==='focus' ? (T.label || 'Concentration') : 'Pause';
  const arc = $('#tarc'); arc.style.stroke = T.mode==='focus' ? 'var(--accent)' : 'var(--text2)'; arc.style.strokeDashoffset = RING_C*(1 - T.left/T.total);
  const b = $('#tgo'); b.className = 'rb ' + (T.running ? 'ps' : 'go'); b.textContent = T.running ? 'Pause' : (T.left<T.total ? 'Reprendre' : 'Démarrer');
}
function startTimer(){ if(T.left<=0) T.left = T.total; T.running = true; T.endAt = Date.now() + T.left*1000; if('Notification' in window && Notification.permission==='default') Notification.requestPermission(); clearInterval(T.iv); T.iv = setInterval(tick, 500); saveTimer(); drawTimer(); }
function pauseTimer(){ if(T.running) T.left = Math.max(0, Math.round((T.endAt - Date.now())/1000)); T.running = false; clearInterval(T.iv); saveTimer(); drawTimer(); }
async function finishPhase(natural){
  beep();
  if(T.mode==='focus'){
    const mins = Math.round((T.total - T.left)/60);
    if(mins>=1){ try{ const d = await q(sb.from('focus_sessions').insert({minutes:mins,label:T.label||null,...(T.program?{program_id:T.program}:{})}).select().single()); S.focus.unshift(d); toast(`Session de ${mins} min enregistrée`);}catch{} }
    if(natural && 'Notification' in window && Notification.permission==='granted') new Notification('VOW', { body:'Session terminée. Prends une pause.' });
    T.mode='break'; T.total=T.left=T.breakMin*60;
  } else { T.mode='focus'; T.total=T.left=T.focusMin*60; }
  saveTimer();
  if(view==='focus') render(); else { drawTimer(); renderSide(); }
}
function beep(){ try{ const a = new (window.AudioContext||window.webkitAudioContext)(); [0,0.18,0.36].forEach((t,i)=>{ const o=a.createOscillator(), g=a.createGain(); o.type='sine'; o.frequency.value=[880,1108,1318][i]; o.connect(g); g.connect(a.destination); g.gain.setValueAtTime(0.0001,a.currentTime+t); g.gain.exponentialRampToValueAtTime(0.18,a.currentTime+t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,a.currentTime+t+0.35); o.start(a.currentTime+t); o.stop(a.currentTime+t+0.36); }); }catch{} }

