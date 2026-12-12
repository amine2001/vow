/* ---------- Aujourd'hui (planning + routines) ---------- */
VIEWS.today = () => {
  const today = localDate(), d = selDay, isToday = d===today, fut = d>today;
  const now = new Date(), nowMin = now.getHours()*60 + now.getMinutes();
  const hour = now.getHours(), hello = hour<5?'Bonne nuit':hour<12?'Bonjour':hour<18?'Bon après-midi':'Bonsoir';
  const name = esc(dispName());
  const strip = [...Array(7)].map((_,i)=>addDays(d,i-3));
  const items = dayItems(d), active = items.filter(i=>!i.skipped), doneN = active.filter(i=>i.done).length;
  const pct = active.length ? Math.round(doneN/active.length*100) : 0;
  const pending = active.filter(i=>!i.done);
  const late = S.tasks.filter(t=>t.task_date<today && !t.done);
  const learn = isToday ? S.programs.filter(p=>p.status==='active').map(p=>[p,progStats(p)]).filter(([,s])=>s.next) : [];
  const hero = isToday ? pickNext(pending, nowMin) : null;
  const jT = S.journal.find(j=>j.entry_date===today);
  const fresh = !S.habits.length && !S.goals.length && !S.tasks.length && !S.programs.length;
  const finished = items.filter(i=>i.done || i.skipped);
  const row = i => `<div class="drow ${i.done?'done':''} ${i.skipped?'skipped':''}">${i.skipped ? `<span class="chk" style="opacity:.35" aria-hidden="true"></span>` : chk(i.done, i.type==='task' ? `data-ttog="${i.id}"` : `data-tog="${i.id}" data-date="${d}"`, 'var(--blue)', i.type==='habit' && fut)}<div class="t tap" role="button" tabindex="0" aria-label="${i.type==='task' ? 'Modifier ou supprimer' : 'Voir'} : ${esc(i.title)}" ${i.type==='task' ? `data-tedit="${i.id}"` : `data-hview="${i.id}"`}><b>${esc(i.title)}</b><span>${i.skipped ? "Sauté aujourd'hui" : i.sub}</span></div><span class="dic">${ic(i.icon,17)}</span></div>`;
  const slots = TOD.map(([k,l,i]) => [k, l, i, pending.filter(x=>x.slot===k && x!==hero).sort((a,b)=>a.sort-b.sort)]).filter(s=>s[3].length);
  let heroHtml = '';
  if(hero) heroHtml = `<div class="hero"><small>${hero.type==='task' && hero.time ? `À ${hero.time}` : 'À faire maintenant'}</small><h2>${esc(hero.title)}</h2><p>${hero.sub}</p><div class="row wrap"><button class="btn" id="heroDone">${ic('check',16,2.6)}C'est fait</button>${hero.type==='task' ? `<button class="btn gray" id="heroLater">Reporter à demain</button><button class="btn gray" id="heroEdit">${ic('pencil',15)}Modifier ou supprimer</button>` : `<button class="btn gray" id="heroSkip">Sauter aujourd'hui</button>`}</div></div>`;
  else if(isToday && learn.length){ const [p,s] = learn[0], c = S.courses.find(x=>x.id===s.next.course_id), link = (c && c.url) || p.url;
    heroHtml = `<div class="hero"><small>Prochaine leçon · ${esc(p.title)}</small><h2>${esc(s.next.title)}</h2><p>${kindLb(s.next.kind)} · ${durLabel(s.next.minutes||0)} · ${s.pct} % de la formation</p><div class="row wrap"><button class="btn" data-lnext="${s.next.id}">${ic('check',16,2.6)}C'est fait</button>${link ? `<a class="btn gray" href="${esc(link)}" target="_blank" rel="noopener">${ic('external',15)}Ouvrir le cours</a>` : ''}</div></div>`; }
  else if(isToday && active.length) heroHtml = `<div class="hero calm"><small>Journée terminée</small><h2>Tout est fait. Bravo${name?', '+name:''}.</h2><p>Profite de ta soirée.</p></div>`;
  const ms = S.money.length ? dailyBudget(today.slice(0,7)) : null;
  const spentToday = S.money.filter(t=>t.tx_date===today && t.type==='expense').reduce((a,t)=>a+(+t.amount),0);

  $('#main').innerHTML = `<div class="today-grid"><div class="today-wrap">
  <div class="head" style="margin-bottom:14px"><div><h1>${isToday ? "Aujourd'hui" : cap(fmtDate(d,{weekday:'long'}))}</h1><div class="sub">${isToday ? `${hello}${name?', '+name:''} · ` : ''}${cap(fmtDate(d,{weekday:'long',day:'numeric',month:'long'}))}${active.length ? ` · ${doneN} sur ${active.length} faits` : ''}</div>${active.length ? `<div class="dayprog"><i style="width:${pct}%"></i></div>` : ''}</div></div>
  <div class="weeknav compact"><button class="btn sm gray icon" data-wk="-7" aria-label="Semaine précédente">${ic('chevL',16)}</button><div class="week">${strip.map(x=>`<button class="wd ${x===d?'on':''} ${x===today?'today':''}" data-day="${x}"><small>${DOWS[dow(x)]}</small><b>${+x.slice(8)}</b></button>`).join('')}</div><button class="btn sm gray icon" data-wk="7" aria-label="Semaine suivante">${ic('chevR',16)}</button></div>
  ${!isToday ? `<div style="margin:-6px 0 14px"><button class="link small" data-day="${today}">Revenir à aujourd'hui</button></div>` : ''}
  <form class="qadd" id="qadd" autocomplete="off"><span>${ic('plus',18,2.4)}</span><input id="qin" placeholder="Ajouter…  ex : Réunion 14h 1h  ·  45 dh café  ·  +3000 salaire" aria-label="Ajout rapide"></form>
  <div class="qhint" id="qhint">Écris une tâche ou une dépense, puis appuie sur Entrée.</div>
  ${fresh ? `<div class="hero"><small>Bienvenue</small><h2>Commence petit.</h2><p>Ajoute une première tâche ci-dessus, ou choisis :</p><div class="row wrap"><button class="btn gray" data-onb="habit">${ic('repeat',15)}Une habitude</button><button class="btn gray" data-onb="goal">${ic('target',15)}Un objectif</button><button class="btn gray" data-go="learn">${ic('graduation',15)}Une formation</button><button class="btn gray" data-go="coach">${ic('sparkles',15)}Le coach</button></div></div>` : heroHtml}
  ${isToday ? (jT?.mood ? `<div class="mood-done"><span style="color:var(--text2)">${ic(MOODS[jT.mood-1][0],18)}</span><span>Humeur du jour : ${MOODS[jT.mood-1][1]}</span><button class="link small" data-go="journal">Écrire dans le journal</button></div>`
     : `<div class="card checkin"><b>Comment te sens-tu aujourd'hui ?</b><div class="faces mono">${MOODS.map(([i,l],k)=>`<button type="button" class="face" data-qmood="${k+1}">${ic(i,26,1.7)}<span>${l}</span></button>`).join('')}</div></div>`) : ''}
  ${isToday && S.profile.settings?.nofap?.start ? `<div class="nfquick"><button class="mline" data-go="nofap">${ic('shield',17)}<span>Discipline · <b>${nfDays()} jour${nfDays()>1?'s':''}</b></span>${ic('chevR',15)}</button><button class="btn" id="tSos" type="button">${ic('zap',16)}Envie forte</button></div>` : ''}
  ${late.length && isToday ? `<button class="lateline" id="replan">${ic('history',15)}${late.length} tâche${late.length>1?'s':''} en retard — tout replanifier aujourd'hui</button>` : ''}
  ${slots.map(([k,l,i,list]) => `<div class="dsec"><h4>${ic(i,14)}${l}</h4><div class="dlist">${list.map(row).join('')}</div></div>`).join('')}
  ${learn.length ? `<div class="dsec"><h4>${ic('graduation',14)}Apprendre</h4><div class="dlist">${learn.slice(0,4).map(([p,s]) => `<div class="drow">${chk(false, `data-lnext="${s.next.id}"`, 'var(--blue)', false, 'Marquer la leçon comme faite')}<div class="t tap" data-learn="${p.id}"><b>${esc(s.next.title)}</b><span>${esc(p.title)} · ${durLabel(s.next.minutes||0)} · ${s.pct} %</span></div><span class="dic">${ic(kindIc(s.next.kind),17)}</span></div>`).join('')}</div></div>` : ''}
  ${!items.length && !fresh ? `<div class="empty">${ic('calendar',30)}Rien de prévu ${isToday ? "aujourd'hui" : 'ce jour-là'}.<br>Ajoute une tâche avec la barre ci-dessus.</div>` : ''}
  ${finished.length ? `<details class="dsec donebox"><summary><h4>${ic('check',14,2.4)}Terminé · ${finished.length}</h4></summary><div class="dlist">${finished.map(row).join('')}</div></details>` : ''}
  ${ms && isToday ? `<button class="mline" data-go="money">${ic('wallet',17)}<span>Vous avez <b>${(ms.st.income - ms.st.spent) < 0 ? '−' : ''}${fmtMoney(Math.abs(ms.st.income - ms.st.spent))}</b></span>${ic('chevR',15)}</button>` : ''}
  </div><aside class="today-side" id="lbBox" aria-label="Classement">${lbHtml()}</aside></div>`;

  bindCommon();
  if($('#tSos')) $('#tSos').onclick = nfSos;
  lbBind(); lbRefresh();
  $$('[data-day]').forEach(b => b.onclick = () => { selDay = b.dataset.day; render(); });
  $$('[data-wk]').forEach(b => b.onclick = () => { selDay = addDays(selDay, +b.dataset.wk); render(); });
  $$('[data-onb]').forEach(b => b.onclick = () => ({ habit:()=>habitForm(), goal:()=>goalForm() })[b.dataset.onb]());
  if($('#replan')) $('#replan').onclick = replan;
  if(hero){
    $('#heroDone').onclick = () => hero.type==='task' ? toggleTask(hero.id) : toggleHabit(hero.id, d);
    if($('#heroEdit')) $('#heroEdit').onclick = () => taskForm(S.tasks.find(x=>x.id===hero.id));
    if($('#heroLater')) $('#heroLater').onclick = async () => { const t = S.tasks.find(x=>x.id===hero.id); const nd = addDays(today,1); try { await q(sb.from('tasks').update({task_date:nd}).eq('id',t.id)); t.task_date = nd; toast('Reporté à demain'); render(); } catch {} };
    if($('#heroSkip')) $('#heroSkip').onclick = async () => { try { await skipHabit(hero.id, d); } catch {} render(); };
  }
  $$('[data-qmood]').forEach(b => b.onclick = async () => { const m = +b.dataset.qmood; jPendingFn = (r => () => saveJournal(r))({ entry_date:today, mood:m, energy:jT?.energy ?? null, gratitude:jT?.gratitude ?? null, content:jT?.content ?? null }); await jFlush(); toast('Humeur enregistrée'); render(); });
  const qin = $('#qin'), qh = $('#qhint');
  qin.oninput = () => { const r = quickParse(qin.value, d); qh.textContent = !r ? 'Écris une tâche ou une dépense, puis appuie sur Entrée.' : r.kind==='money' ? `${r.type==='income'?'Revenu':'Dépense'} · ${fmtMoney(r.amount)} · ${r.category}${r.note?' · '+r.note:''}` : `Tâche · ${r.title}${r.date!==d ? ' · '+fmtDate(r.date,{weekday:'long',day:'numeric',month:'short'}) : ''}${r.start ? ' · '+r.start : ''}${r.duration ? ' · '+durLabel(r.duration) : ''}`; };
  $('#qadd').onsubmit = async e => { e.preventDefault(); const r = quickParse(qin.value, d); if(!r) return; qin.disabled = true;
    try {
      if(r.kind==='money'){ S.money.unshift(await q(sb.from('money_tx').insert({ tx_date:today, amount:r.amount, type:r.type, category:r.category, note:r.note||null }).select().single())); toast(`${r.type==='income'?'Revenu':'Dépense'} ajoutée · ${fmtMoney(r.amount)}`); }
      else { S.tasks.push(await q(sb.from('tasks').insert({ title:r.title, task_date:r.date, start_time:r.start||null, duration:r.duration||30, icon:'flag', color:COLORS[0] }).select().single())); toast('Tâche ajoutée'); }
      render(); setTimeout(()=>$('#qin')?.focus(), 30);
    } catch {} finally { if($('#qin')) $('#qin').disabled = false; }
  };
};
function dayItems(d){
  const slotOf = t => { if(!t.start_time) return 'any'; const m = toMin(t.start_time); return m<720 ? 'morning' : m<1080 ? 'afternoon' : 'evening'; };
  const SORT = { morning:480, afternoon:840, evening:1200, any:9998 };
  return [
    ...S.tasks.filter(t=>t.task_date===d).map(t => ({ type:'task', id:t.id, title:t.title, done:t.done, slot:slotOf(t), time:fmtTime(t.start_time),
      sub: t.start_time ? `${fmtTime(t.start_time)} – ${fromMin(toMin(t.start_time)+(t.duration||30))} · ${durLabel(t.duration||30)}` : `Tâche · ${durLabel(t.duration||30)}`, icon:t.icon||'flag', sort: t.start_time ? toMin(t.start_time) : 9999 })),
    ...activeHabits().filter(h=>sched(h,d) && createdOn(h)<=d).map(h => { const st = hStatus(h,d), s = streak(h.id);
      return { type:'habit', id:h.id, title:h.name, done:st==='done', skipped:st==='skip', slot:h.time_of_day||'any', time:'', sub: s ? `Habitude · ${s} j de suite` : 'Habitude', icon:h.icon||'check', sort:SORT[h.time_of_day||'any'] }; })
  ];
}
function pickNext(pending, nowMin){
  if(!pending.length) return null;
  const cur = nowMin<720 ? 'morning' : nowMin<1080 ? 'afternoon' : 'evening', rank = { morning:0, afternoon:1, evening:2, any:3 };
  const timed = pending.filter(i=>i.type==='task' && i.time).sort((a,b)=>a.sort-b.sort);
  return timed.find(i => i.sort >= nowMin-30 && i.sort <= nowMin+90)
    || pending.filter(i => rank[i.slot] <= rank[cur]).sort((a,b) => rank[a.slot]-rank[b.slot] || a.sort-b.sort)[0]
    || timed.find(i => i.sort >= nowMin) || pending[0];
}
/* Quick add: "Réunion 14h 1h", "Sport demain 18h30 45min", "45 dh café", "café 45dh", "+3000 salaire" */
function quickParse(raw, baseDay){
  const s = (raw||'').trim(); if(!s) return null;
  let m = s.match(/^([+-])\s*(\d+(?:[.,]\d+)?)\s*(?:dh|dhs|mad|€|eur|\$)?\s*(.*)$/i) || s.match(/^(\d+(?:[.,]\d+)?)\s*(dh|dhs|mad|€|eur|\$)\s*(.*)$/i) || s.match(/^(.*?)\s+(\d+(?:[.,]\d+)?)\s*(dh|dhs|mad|€|eur|\$)\s*$/i);
  if(m){
    let sign = '', amount, note;
    if(/^[+-]/.test(s)){ sign = m[1]; amount = m[2]; note = m[3]; }
    else if(/^\d/.test(s)){ amount = m[1]; note = m[3]; }
    else { note = m[1]; amount = m[2]; }
    amount = +String(amount).replace(',','.'); if(!(amount>0)) return null;
    note = (note||'').trim(); const g = guessMoneyCat(note);
    const type = sign==='+' || (!sign && g.type==='income') ? 'income' : 'expense';
    return { kind:'money', amount, type, category: type==='income' ? (g.type==='income' ? g.cat : 'Autre revenu') : (g.type==='expense' ? g.cat : 'Autres'), note: note ? cap(note) : '' };
  }
  let t = ' '+s+' ', date = baseDay || localDate();
  if(/\s(après-demain|apres-demain|apres demain|après demain)\s/i.test(t)){ date = addDays(localDate(),2); t = t.replace(/\s(après-demain|apres-demain|apres demain|après demain)\s/i,' '); }
  else if(/\sdemain\s/i.test(t)){ date = addDays(localDate(),1); t = t.replace(/\sdemain\s/i,' '); }
  else if(/\saujourd'?hui\s/i.test(t)){ date = localDate(); t = t.replace(/\saujourd'?hui\s/i,' '); }
  let start = null, duration = null;
  const tm = t.match(/\s(?:à\s*|a\s*)?([01]?\d|2[0-3])\s*(?:h|:)\s*([0-5]\d)?(?=\s)/i);
  if(tm && +tm[1] <= 4 && !tm[2] && !/^\s*(à|a)\s/i.test(tm[0])){ duration = (+tm[1])*60; t = t.replace(tm[0],' '); } // "Gym 1h" = durée
  else if(tm){ start = String(tm[1]).padStart(2,'0')+':'+(tm[2]||'00'); t = t.replace(tm[0],' '); }
  const dm = t.match(/\s(?:pendant\s*)?(\d+)\s*(?:min|mn|minutes?)(?=\s)/i) || t.match(/\s(?:pendant\s*)?(\d)\s*h\s*(\d{2})?(?=\s)/i);
  if(dm && !duration){ duration =dm[0].match(/min|mn/i) ? +dm[1] : (+dm[1])*60 + (+(dm[2]||0)); t = t.replace(dm[0],' '); }
  const title = t.replace(/\s+/g,' ').trim(); if(!title) return null;
  return { kind:'task', title: cap(title), date, start, duration };
}

function taskRow(t){
  const h = Math.max(46, Math.min(130, 30 + (t.duration||30)*0.7));
  const st = fmtTime(t.start_time), en = fromMin(toMin(t.start_time) + (t.duration||30));
  return `<div class="tl ${t.done?'done':''}"><div class="tl-time">${st}<small>${en}</small></div><div class="tl-pin" style="--c:${uc()};height:${h}px">${ic(t.icon||'flag',19,2.1)}</div><div class="tl-body" role="button" tabindex="0" aria-label="Modifier ou supprimer : ${esc(t.title)}" data-tedit="${t.id}"><b>${esc(t.title)}</b><span>${st} – ${en} · ${durLabel(t.duration||30)}</span></div>${chk(t.done,`data-ttog="${t.id}"`,uc())}</div>`;
}
function ringsSvg(vals, size=150, w=16){
  const c = size/2; let out = '';
  vals.forEach(([v,col],i) => { const r = c - w/2 - i*(w+3); const C = 2*Math.PI*r; const p = Math.max(0, Math.min(1, v||0));
    out += `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${hexA(col,.2)}" stroke-width="${w}"/><circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${C}" stroke-dashoffset="${C*(1-p)}" transform="rotate(-90 ${c} ${c})" style="transition:stroke-dashoffset .8s cubic-bezier(.2,.8,.2,1)"/>`; });
  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${out}</svg>`;
}
function taskForm(t, date){
  openModal(t ? 'Modifier la tâche' : 'Nouvelle tâche', `
    <label class="f">Titre</label><input name="title" required value="${esc(t?.title)}" placeholder="Ex : Préparer le rapport Power BI">
    <div class="grid g3" style="gap:10px">
      <div><label class="f">Date</label><input type="date" name="task_date" value="${esc(t?.task_date||date||localDate())}"></div>
      <div><label class="f">Heure (optionnel)</label><input type="time" name="start_time" value="${esc(fmtTime(t?.start_time))}"></div>
      <div><label class="f">Durée</label><select name="duration">${[15,30,45,60,90,120,180].map(m=>`<option value="${m}" ${(t?.duration||30)===m?'selected':''}>${durLabel(m)}</option>`).join('')}</select></div>
    </div>
    <label class="f">Icône</label>${iconPicker('icon', t?.icon||'flag')}
    ${colorPicker('color', t?.color)}
    ${t ? `<div class="grid g2" style="gap:10px;margin-top:22px"><button type="button" class="btn gray" id="tDefer">${ic('chevR',16)}Reporter à demain</button><button type="button" class="btn red" id="tDel">${ic('trash',16)}Supprimer</button></div>` : ''}`,
    async f => {
      const row = { title:f.title.trim(), task_date:f.task_date||localDate(), start_time:f.start_time||null, duration:+f.duration||30, icon:f.icon||'flag', color:f.color||COLORS[0] };
      if(t){ Object.assign(t, await q(sb.from('tasks').update(row).eq('id',t.id).select().single())); toast('Tâche mise à jour'); }
      else { S.tasks.push(await q(sb.from('tasks').insert(row).select().single())); toast('Tâche ajoutée'); }
    }, t ? 'OK' : 'Ajouter');
  if(t) $('#tDefer').onclick = async () => { const nd = addDays(t.task_date > localDate() ? t.task_date : localDate(), 1); try { await q(sb.from('tasks').update({task_date:nd}).eq('id',t.id)); t.task_date = nd; closeModal(); render(); toast('Tâche reportée à demain'); } catch {} };
  if(t) $('#tDel').onclick = async () => {
    const copy = { ...t }; Reflect.deleteProperty(copy, '_busy');
    try { await q(sb.from('tasks').delete().eq('id',t.id)); } catch { return; }
    S.tasks = S.tasks.filter(x=>x.id!==t.id); closeModal(); render();
    toast(`« ${t.title} » supprimée`, '', { label:'Annuler', fn: async () => {
      try { S.tasks.push(await q(sb.from('tasks').insert(copy).select().single())); render(); toast('Tâche restaurée'); } catch {}
    } });
  };
}
async function toggleTask(id){ const t = S.tasks.find(x=>x.id===id); if(!t || t._busy) return; t._busy = true; t.done = !t.done; t.done_at = t.done ? new Date().toISOString() : null; render(); try { await q(sb.from('tasks').update({done:t.done}).eq('id',id)); } catch { t.done = !t.done; render(); } finally { delete t._busy; } }
async function replan(){
  const today = localDate(), ids = S.tasks.filter(t=>t.task_date<today && !t.done).map(t=>t.id); if(!ids.length) return;
  await q(sb.from('tasks').update({task_date:today}).in('id', ids));
  S.tasks.forEach(t => { if(ids.includes(t.id)) t.task_date = today; }); selDay = today; toast(`${ids.length} tâche${ids.length>1?'s':''} déplacée${ids.length>1?'s':''} sur aujourd'hui`); render();
}

function bindCommon(){
  $$('[data-tog]').forEach(b => b.onclick = e => { e.stopPropagation(); toggleHabit(b.dataset.tog, b.dataset.date); });
  $$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
  $$('[data-ttog]').forEach(b => b.onclick = () => toggleTask(b.dataset.ttog));
  $$('[data-tedit]').forEach(b => b.onclick = () => taskForm(S.tasks.find(t=>t.id===b.dataset.tedit)));
  $$('[data-tedit][tabindex],[data-hview][tabindex]').forEach(b => b.onkeydown = e => { if(e.key === 'Enter' || e.key === ' '){ e.preventDefault(); b.click(); } });
  $$('[data-hview]').forEach(b => b.onclick = () => habitDetail(habitById(b.dataset.hview)));
  $$('[data-lnext]').forEach(b => b.onclick = e => { e.stopPropagation(); toggleLesson(b.dataset.lnext, true); });
  $$('[data-learn]').forEach(b => b.onclick = () => { learnSel = b.dataset.learn; view = 'learn'; render(); window.scrollTo({top:0}); });
}

