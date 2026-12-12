/* ---------- Habitudes ---------- */
VIEWS.habits = () => {
  const hs = activeHabits(), arch = S.habits.filter(h=>h.archived), today = localDate();
  const week = [...Array(7)].map((_,i)=>addDays(today,i-6));
  const due = hs.filter(h=>sched(h,today) && createdOn(h)<=today && hStatus(h,today)!=='skip'), dn = due.filter(h=>isDone(h.id)).length;
  $('#main').innerHTML = `
  ${head('Habitudes', hs.length ? `${dn} sur ${due.length} faites aujourd'hui` : 'Commence petit. Les séries font le reste.', `<button class="btn" id="newHabit">${ic('plus',17,2.4)}Habitude</button>`)}
  ${hs.length ? TOD.map(([k,l,i])=>{ const g = hs.filter(h=>(h.time_of_day||'any')===k); if(!g.length) return '';
    return `<div class="eyebrow row" style="gap:7px">${ic(i,15)}${l}</div><div class="card" style="padding:4px 18px"><div class="list">${g.map(h=>{ const c = uc(), st = hStatus(h,today);
      return `<div class="lrow"><button class="ico" style="--c:${c};width:42px;height:42px" data-hview="${h.id}">${ic(h.icon||'check',20)}</button>
        <div class="t tap" data-hview="${h.id}"><b>${esc(h.name)}</b><span>${freqLabel(h)} · ${ic('flame',12)} ${streak(h.id)} j · record ${bestStreak(h.id)} · ${rate(h)} %</span></div>
        <div class="dots" style="--c:${c}">${week.map(d=>`<button class="dot ${hStatus(h,d)} ${d===today?'today':''}" data-tog="${h.id}" data-date="${d}" title="${cap(fmtDate(d,{weekday:'long',day:'numeric',month:'short'}))}" aria-label="${esc(h.name)}, ${fmtDate(d,{weekday:'long',day:'numeric',month:'long'})}"></button>`).join('')}</div>
        ${st==='skip'?`<span class="pill">Sauté</span>`:(st==='off' && createdOn(h)<=today)?`<span class="pill">Repos</span>`:chk(isDone(h.id),`data-tog="${h.id}"`,c)}</div>`; }).join('')}</div></div>`; }).join('')
  : `<div class="card empty">${ic('repeat',34)}Commence petit : « Lire 10 pages », « Boire 2 L d'eau », « 20 min d'anglais ».<br><br><button class="btn" id="newHabit2">${ic('plus',16,2.4)}Créer ma première habitude</button></div>`}
  ${hs.length?`<div class="legend-dots"><span><i style="background:var(--blue)"></i>Fait</span><span><i style="background:var(--fill2)"></i>Pas fait</span><span><i style="box-shadow:inset 0 0 0 1.5px var(--fill)"></i>Repos</span><span><i style="background:repeating-linear-gradient(45deg,var(--fill),var(--fill) 3px,transparent 3px,transparent 6px)"></i>Sauté</span></div>`:''}
  ${hs.length?`<div class="card" style="margin-top:22px"><div class="ch"><h3>Réalisations par habitude</h3><span class="meta">30 jours</span></div><div class="cbox" style="height:${Math.max(110, hs.length*42+36)}px"><canvas id="cHab"></canvas></div></div>`:''}
  ${arch.length?`<div class="eyebrow">Archivées</div><div class="card" style="padding:4px 18px"><div class="list">${arch.map(h=>`<div class="lrow"><span class="ico" style="--c:var(--gray)">${ic(h.icon||'check',18)}</span><div class="t"><b class="muted">${esc(h.name)}</b></div><button class="btn sm gray" data-hedit="${h.id}">Gérer</button></div>`).join('')}</div></div>`:''}`;
  bindCommon();
  $('#newHabit').onclick = () => habitForm();
  if($('#newHabit2')) $('#newHabit2').onclick = () => habitForm();
  $$('[data-hedit]').forEach(b => b.onclick = () => habitForm(habitById(b.dataset.hedit)));
  if($('#cHab')){ const lim = addDays(today,-29);
    charts.hb = new Chart($('#cHab'), { type:'bar', data:{ labels: hs.map(h=>h.name), datasets:[{ data: hs.map(h=>S.logs.filter(l=>l.habit_id===h.id && !l.skipped && l.log_date>=lim).length), backgroundColor: uc(), borderRadius:6, borderSkipped:false, maxBarThickness:20 }] }, options:{ indexAxis:'y', plugins:{legend:{display:false}}, scales:{ x:{min:0,max:30,border:{display:false}}, y:{grid:{display:false},border:{display:false}} } } }); }
};
function habitForm(h){
  const days = h ? hDays(h) : [0,1,2,3,4,5,6];
  openModal(h?"Modifier l'habitude":'Nouvelle habitude', `
    <label class="f">Nom</label><input name="name" required value="${esc(h?.name)}" placeholder="Ex : 30 min de Power BI">
    <label class="f">Moment de la journée</label><div class="seg" style="display:flex">${TOD.map(([k,l])=>`<label style="flex:1;text-align:center"><input type="radio" name="time_of_day" value="${k}" ${(h?.time_of_day||'any')===k?'checked':''}><span>${l}</span></label>`).join('')}</div>
    <label class="f">Jours</label><div class="days">${WEEK_ORDER.map(d=>`<label><input type="checkbox" name="days" value="${d}" ${days.includes(d)?'checked':''}><span>${DOWS[d]}</span></label>`).join('')}</div>
    <label class="f">Icône</label>${iconPicker('icon', h?.icon)}
    ${colorPicker('color', h?.color)}
    <label class="f">Catégorie</label><select name="category">${CATS.map(c=>`<option ${h?.category===c?'selected':''}>${c}</option>`).join('')}</select>
    ${h?`<div class="grid g2" style="gap:10px;margin-top:22px"><button type="button" class="btn gray" id="hArch">${h.archived?'Désarchiver':'Archiver'}</button><button type="button" class="btn red" id="hDel">${ic('trash',16)}Supprimer</button></div>`:''}`,
    async (f, fd) => {
      const ds = fd.getAll('days').map(Number); if(!ds.length) throw new Error('Choisis au moins un jour');
      const row = { name:f.name.trim(), category:f.category, color:f.color, icon:f.icon||'check', time_of_day:f.time_of_day||'any', days:ds };
      if(h){ Object.assign(h, await q(sb.from('habits').update(row).eq('id',h.id).select().single())); toast('Habitude mise à jour'); }
      else { S.habits.push(await q(sb.from('habits').insert(row).select().single())); toast('Habitude créée'); }
    }, h ? 'OK' : 'Créer');
  if(h){
    $('#hArch').onclick = async () => { await q(sb.from('habits').update({archived:!h.archived}).eq('id',h.id)); h.archived=!h.archived; closeModal(); render(); };
    $('#hDel').onclick = async () => { if(!await ask("Supprimer l'habitude ?",'Tout son historique sera effacé. Cette action est définitive.')) return; await q(sb.from('habits').delete().eq('id',h.id)); S.habits=S.habits.filter(x=>x.id!==h.id); S.logs=S.logs.filter(l=>l.habit_id!==h.id); logsChanged(); closeModal(); render(); };
  }
}
let hdMonth = null;
function habitDetail(h, keepMonth){
  if(!h) return; if(!keepMonth) hdMonth = localDate().slice(0,7);
  const today = localDate(), c = uc(), st = hStatus(h,today);
  openSheet(h.name, `
    <div class="row" style="gap:14px;margin-top:16px"><span class="ico" style="--c:${esc(c)};width:54px;height:54px">${ic(h.icon||'check',26)}</span><div><b style="font-size:17px">${esc(h.name)}</b><div class="muted small">${freqLabel(h)} · ${TOD.find(t=>t[0]===(h.time_of_day||'any'))?.[1]||''} · ${esc(h.category)}</div></div></div>
    <div class="stat4"><div><b style="color:${esc(c)}">${streak(h.id)}</b><span>Série</span></div><div><b>${bestStreak(h.id)}</b><span>Record</span></div><div><b>${rate(h)}%</b><span>30 jours</span></div><div><b>${doneCount(h.id)}</b><span>Total</span></div></div>
    <div class="card">${monthCal(hdMonth, d => { const s = hStatus(h,d); return { cls: s==='done'?'full':s==='skip'?'skipd':'', c, attr:`data-ctog="${d}"` }; })}</div>
    <div class="muted small" style="margin:10px 4px 0">Touche un jour pour le cocher ou le décocher.</div>
    <div class="grid g2" style="gap:10px;margin-top:18px">
      ${sched(h,today) && st!=='done' ? `<button class="btn gray" id="hSkip">${ic('skip',15)}${st==='skip'?'Annuler le saut':"Sauter aujourd'hui"}</button>` : '<span></span>'}
      <button class="btn tint" id="hEdit">${ic('pencil',15)}Modifier</button></div>`);
  $$('[data-cal]').forEach(b => b.onclick = () => { const [y,m] = hdMonth.split('-').map(Number); const d = new Date(y, m-1+(+b.dataset.cal), 1); hdMonth = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`; habitDetail(h, true); });
  $$('[data-ctog]').forEach(b => b.onclick = async () => { if(b.dataset.ctog > today) return; toggleHabit(h.id, b.dataset.ctog, true); habitDetail(h, true); render(); });
  $('#hEdit').onclick = () => { closeModal(); setTimeout(()=>habitForm(h), 50); };
  if($('#hSkip')) $('#hSkip').onclick = async () => { try { await skipHabit(h.id, today); } catch {} habitDetail(h, true); render(); };
}
function monthCal(ym, fn, sel){
  const [y,m] = ym.split('-').map(Number), first = new Date(y, m-1, 1), n = new Date(y, m, 0).getDate(), off = (first.getDay()+6)%7, today = localDate();
  let cells = '';
  for(let i=0;i<off;i++) cells += `<span class="d out"></span>`;
  for(let i=1;i<=n;i++){ const d = `${ym}-${String(i).padStart(2,'0')}`; const r = fn(d) || {};
    cells += `<button type="button" class="d ${r.cls||''} ${d===today?'today':''} ${d>today?'fut':''} ${d===sel?'sel':''}" style="--c:${r.c||'var(--blue)'}" ${r.attr||''}>${i}</button>`; }
  return `<div class="row between" style="margin-bottom:10px"><b style="font-size:16px">${cap(first.toLocaleDateString('fr-FR',{month:'long',year:'numeric'}))}</b><div class="row" style="gap:4px"><button type="button" class="btn sm gray icon" data-cal="-1" aria-label="Mois précédent">${ic('chevL',16)}</button><button type="button" class="btn sm gray icon" data-cal="1" aria-label="Mois suivant">${ic('chevR',16)}</button></div></div>
    <div class="cal">${['L','M','M','J','V','S','D'].map(x=>`<span class="h">${x}</span>`).join('')}${cells}</div>`;
}
const pendingToggles = new Set();
async function toggleHabit(hid, date, noRender){
  date = date || localDate(); if(date > localDate()) return;
  const key = hid+'|'+date; if(pendingToggles.has(key)) return;
  pendingToggles.add(key);
  const ex = logOf(hid, date);
  const tmp = ex ? null : { id:'tmp-'+Date.now(), habit_id:hid, log_date:date, skipped:false };
  if(ex) S.logs = S.logs.filter(l=>l!==ex); else S.logs.push(tmp);
  logsChanged(); if(!noRender) render();
  if(tmp){ const s = streak(hid); if(s>0 && s%7===0) toast(`Série de ${s} jours`); }
  try {
    if(ex) await q(sb.from('habit_logs').delete().eq('id',ex.id));
    else Object.assign(tmp, await q(sb.from('habit_logs').insert({habit_id:hid, log_date:date}).select('id,habit_id,log_date,skipped,created_at').single()));
  } catch {
    if(ex) S.logs.push(ex); else S.logs = S.logs.filter(l=>l!==tmp);
    logsChanged(); render();
  } finally { pendingToggles.delete(key); }
}
async function skipHabit(hid, date){
  const ex = logOf(hid, date);
  if(ex && ex.skipped){ await q(sb.from('habit_logs').delete().eq('id',ex.id)); S.logs = S.logs.filter(l=>l!==ex); }
  else if(ex){ Object.assign(ex, await q(sb.from('habit_logs').update({skipped:true}).eq('id',ex.id).select('id,habit_id,log_date,skipped,created_at').single())); }
  else { S.logs.push(await q(sb.from('habit_logs').insert({habit_id:hid, log_date:date, skipped:true}).select('id,habit_id,log_date,skipped,created_at').single())); toast('Jour sauté — ta série est préservée'); }
  logsChanged();
}

