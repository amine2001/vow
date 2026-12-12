/* ---------- Objectifs ---------- */
let goalOpen = new Set();
const plur = (n, one, many) => `${n} ${n>1?many:one}`;
VIEWS.goals = () => {
  const act = S.goals.filter(g=>g.status==='active'), pcs = act.map(pace).filter(Boolean), late = pcs.filter(p=>p.key==='behind').length;
  const hasOther = S.goals.some(g=>g.status!=='active');
  if(!hasOther) goalFilter = 'active';
  const PR = {haute:0,moyenne:1,basse:2}, ST = {active:0,paused:1,done:2};
  const list = S.goals.filter(g => goalFilter==='all' || g.status===goalFilter).sort((a,b) => (ST[a.status]??0)-(ST[b.status]??0) || (PR[a.priority]??1)-(PR[b.priority]??1) || (a.target_date||'9999').localeCompare(b.target_date||'9999'));
  const sub = act.length ? `${plur(act.length,'objectif en cours','objectifs en cours')}${pcs.length ? ' · ' + (late ? `<span style="color:var(--red)">${late} en retard</span>` : (pcs.length>1?'tous dans les temps':'dans les temps')) : ''}` : 'Fixe un objectif, découpe-le en étapes, avance chaque semaine.';
  $('#main').innerHTML = `
  ${head('Objectifs', sub, `<button class="btn" id="newGoal">${ic('plus',17,2.4)}Objectif</button>`)}
  ${hasOther ? `<div class="seg" style="margin-bottom:20px">${[['active','En cours'],['paused','En pause'],['done','Atteints'],['all','Tous']].map(([k,l])=>`<button data-f="${k}" class="${goalFilter===k?'on':''}">${l} <span class="muted num">${k==='all'?S.goals.length:S.goals.filter(g=>g.status===k).length}</span></button>`).join('')}</div>` : ''}
  <div class="grid g2 goals" style="align-items:start">${list.length ? list.map(g => goalCard(g, list.length===1)).join('') : `<div class="card empty span2">${ic('target',32)}Aucun objectif ici.<br>Crée-en un, ou demande au Coach IA de t'aider à le définir.</div>`}</div>`;
  $('#newGoal').onclick = () => goalForm();
  $$('[data-f]').forEach(b => b.onclick = () => { goalFilter = b.dataset.f; render(); });
  $$('[data-gmore]').forEach(b => b.onclick = e => { e.stopPropagation(); const open = b.parentElement.querySelector('.g-menu'); gMenuClose(); if(!open) gMenuOpen(b); });
  $$('[data-ms]').forEach(b => b.onclick = () => toggleMilestone(b.dataset.ms));
  $$('[data-msnext]').forEach(b => b.onclick = () => { toggleMilestone(b.dataset.msnext); toast(`Étape faite · +${XP_PTS.milestone} XP`); });
  $$('[data-msplan]').forEach(b => b.onclick = () => planMilestone(b.dataset.msplan));
  $$('[data-msdel]').forEach(b => b.onclick = () => deleteMilestone(b.dataset.msdel));
  $$('[data-gai]').forEach(b => b.onclick = () => aiBreakdown(b.dataset.gai, b));
  $$('details[data-gsteps]').forEach(d => d.ontoggle = () => { d.open ? goalOpen.add(d.dataset.gsteps) : goalOpen.delete(d.dataset.gsteps); });
  $$('[data-msadd]').forEach(inp => inp.onkeydown = e => { if(e.key==='Enter' && inp.value.trim()){ const v = inp.value.trim(), id = inp.dataset.msadd; inp.value=''; goalOpen.add(id); addMilestone(id, v).then(()=>{ render(); $(`[data-msadd="${id}"]`)?.focus(); }).catch(()=>{}); } });
};
function goalCard(g, wide){
  const p = goalProgress(g), ms = goalMs(g.id), done = ms.filter(m=>m.done).length, d = daysUntil(g.target_date), pc = pace(g);
  const next = g.status!=='done' ? ms.find(m=>!m.done) : null;
  const prio = {haute:'<b class="gprio">Priorité haute</b>', moyenne:'Priorité moyenne', basse:'Priorité basse'}[g.priority] || '';
  const meta = [esc(g.category), prio, g.target_date ? fmtDate(g.target_date,{day:'numeric',month:'short'}) : ''].filter(Boolean).join(' · ');
  let left = '', leftC = '';
  if(g.status==='done') left = 'Atteint' + (g.completed_at ? ` le ${fmtDate(localDate(new Date(g.completed_at)),{day:'numeric',month:'long'})}` : '');
  else if(g.status==='paused') left = 'En pause';
  else if(d!==null){ left = d<0 ? `${plur(-d,'jour','jours')} de retard` : d===0 ? "Échéance aujourd'hui" : `${plur(d,'jour restant','jours restants')}`; if(d<0) leftC = 'color:var(--red)'; }
  const status = g.status==='active' && pc && pc.key!=='on' ? `<span class="gstat ${pc.key}">${pc.label}</span>` : '';
  const count = ms.length ? `<b>${done}</b> / ${plur(ms.length,'étape','étapes')}` : `<b>${p} %</b>`;
  const marker = pc && pc.expected >= 3 && pc.expected <= 97 ? `<b class="pace" style="left:${pc.expected}%" title="Où tu devrais être aujourd'hui : ${pc.expected} %"></b>` : '';
  const stepRow = m => `<div class="ms ${m.done?'done':''}">${chk(m.done,`data-ms="${m.id}"`,'var(--accent)',false,m.done?'Marquer comme à faire':'Marquer comme faite')}<span>${esc(m.title)}</span><button class="x" data-msdel="${m.id}" aria-label="Supprimer l'étape « ${esc(m.title)} »">${ic('x',15)}</button></div>`;
  const add = g.status!=='done' ? `<div class="msadd">${ic('plus',20,2.2)}<input data-msadd="${g.id}" placeholder="Ajouter une étape" aria-label="Ajouter une étape à « ${esc(g.title)} »"></div>` : '';
  const nextBox = next ? `<div class="gnext"><div class="eyebrow">Prochaine étape</div>
      <div class="gnrow">${chk(false,`data-msnext="${next.id}"`,'var(--accent)',false,`Marquer « ${esc(next.title)} » comme faite`)}<div class="gnt">${esc(next.title)}</div><button class="btn sm gray" data-msplan="${next.id}">${ic('calendar',15)}Planifier</button></div></div>`
    : (!ms.length && g.status!=='done') ? `<div class="gnext empty-step"><div class="gnt">Pas encore d'étapes</div><div class="muted small">Découpe l'objectif en petites actions : la progression se calcule toute seule.</div>
      <div class="row wrap" style="gap:8px"><button class="btn sm gray" data-gai="${g.id}">${ic('sparkles',15)}Découper avec l'IA</button></div>${add}</div>` : '';
  const steps = ms.length ? (wide ? `<div class="gsteps gs-wide"><div class="eyebrow">Toutes les étapes</div>${ms.map(stepRow).join('')}${add}</div>` : '')
      + `<details class="gsteps ${wide?'gs-narrow':''}" data-gsteps="${g.id}" ${goalOpen.has(g.id)?'open':''}><summary>${ic('chevR',15)}Voir les ${plur(ms.length,'étape','étapes')}</summary>${ms.map(stepRow).join('')}${add}</details>` : '';
  return `<div class="card goal ${g.status==='done'?'isdone':''} ${wide?'wide span2':''}">
    <div class="gmain">
      <div class="row" style="align-items:flex-start;gap:12px">${sq(CAT_ICON[g.category]||'target', 'var(--fill)', 38)}
        <div style="flex:1;min-width:0"><div class="t">${esc(g.title)}</div><div class="gmeta">${meta}</div></div>
        <div class="g-more"><button class="btn sm gray icon" data-gmore="${g.id}" aria-haspopup="menu" aria-expanded="false" aria-label="Actions pour « ${esc(g.title)} »">${ic('more',18)}</button></div></div>
      ${g.why ? `<div class="gwhy">${esc(g.why)}</div>` : ''}
      <div class="gprog"><div class="row between"><span class="gcount">${count}</span><span class="gleft" style="${leftC}">${left}</span></div>
        <div class="bar"><i style="width:${p}%;background:${pc && pc.key==='behind' ? 'var(--red)' : 'var(--accent)'}"></i>${marker}</div>${status}</div>
      ${nextBox}
    </div>${steps}</div>`;
}
function gMenuClose(){ const mn = $('.g-menu'); if(!mn) return; mn.parentElement.querySelector('[data-gmore]')?.setAttribute('aria-expanded','false'); mn.remove(); }
function gMenuOpen(btn){
  const g = S.goals.find(x=>x.id===btn.dataset.gmore); if(!g) return;
  const it = [['edit','pencil','Modifier']];
  if(g.status!=='done') it.push(['ai','sparkles', goalMs(g.id).length ? "Ajouter des étapes avec l'IA" : "Découper avec l'IA"]);
  if(g.status==='active') it.push(['pause','pause2','Mettre en pause']);
  if(g.status==='paused') it.push(['resume','play','Reprendre']);
  if(g.status!=='done') it.push(['done','check','Marquer comme atteint']); else it.push(['resume','play','Réactiver']);
  btn.insertAdjacentHTML('afterend', `<div class="g-menu" role="menu">${it.map(([k,i,l])=>`<button type="button" role="menuitem" data-ga="${k}">${ic(i,16)}${l}</button>`).join('')}</div>`);
  btn.setAttribute('aria-expanded','true');
  const items = [...$$('.g-menu [role=menuitem]')]; items[0].focus();
  $('.g-menu').onkeydown = e => { const k = items.indexOf(document.activeElement); if(e.key==='ArrowDown'||e.key==='ArrowUp'){ e.preventDefault(); items[(k + (e.key==='ArrowDown'?1:-1) + items.length) % items.length].focus(); } if(e.key==='Escape'||e.key==='Tab'){ e.stopPropagation(); gMenuClose(); btn.focus(); } };
  items.forEach(b => b.onclick = async () => {
    const a = b.dataset.ga; gMenuClose();
    if(a==='edit') return goalForm(g);
    if(a==='ai'){ toast("Découpage en cours…"); return aiBreakdown(g.id, document.createElement('button')); }
    if(a==='pause') return setGoalStatus(g.id,'paused');
    if(a==='resume') return setGoalStatus(g.id,'active');
    if(a==='done'){ const left = goalMs(g.id).filter(m=>!m.done).length;
      if(left && !await ask('Marquer comme atteint ?', `Il reste ${plur(left,'étape non faite','étapes non faites')}. Tu confirmes que l'objectif est atteint ?`, 'Oui, atteint', false)) return;
      return setGoalStatus(g.id,'done'); }
  });
}
document.addEventListener('pointerdown', e => { if($('.g-menu') && !e.target.closest('.g-more')) gMenuClose(); });
function planMilestone(id){
  const m = S.milestones.find(x=>x.id===id); if(!m) return;
  const slots = plFindSlots(60, 3), s0 = slots[0];
  const chip = x => `<button type="button" class="pill gslot" data-slot="${x.date}|${x.start}">${cap(x.jour)} ${+x.date.slice(8)} · ${x.start}</button>`;
  openModal('Planifier cette étape', `
    <p class="muted small" style="margin-top:12px">« ${esc(m.title)} » sera ajoutée à ta journée et au Planning.</p>
    ${slots.length ? `<label class="f">Créneaux libres</label><div class="row wrap" style="gap:6px">${slots.map(chip).join('')}</div>` : `<p class="muted small">Aucun créneau libre d'une heure cette semaine : tes occupations et tâches remplissent tes journées.</p>`}
    <div class="grid g3" style="gap:10px">
      <div><label class="f">Date</label><input type="date" name="task_date" value="${s0 ? s0.date : localDate()}"></div>
      <div><label class="f">Heure</label><input type="time" name="start_time" value="${s0 ? s0.start : ''}"></div>
      <div><label class="f">Durée</label><select name="duration">${[15,30,45,60,90,120,180].map(x=>`<option value="${x}" ${x===60?'selected':''}>${durLabel(x)}</option>`).join('')}</select></div>
    </div>`,
    async f => {
      const row = { title:m.title, task_date:f.task_date||localDate(), start_time:f.start_time||null, duration:+f.duration||60, icon:'target', color:COLORS[0] };
      S.tasks.push(await q(sb.from('tasks').insert(row).select().single()));
      toast(`Étape planifiée le ${fmtDate(row.task_date,{weekday:'long',day:'numeric',month:'short'})}${row.start_time?' à '+row.start_time:''}`);
    }, 'Planifier');
  $$('[data-slot]').forEach(b => b.onclick = () => { const [d, t] = b.dataset.slot.split('|'); $('#overlay [name=task_date]').value = d; $('#overlay [name=start_time]').value = t; $$('[data-slot]').forEach(x => x.classList.toggle('on', x===b)); });
  $('[data-slot]')?.classList.add('on');
}
function goalForm(g){
  const hasMs = g && goalMs(g.id).length;
  openModal(g?"Modifier l'objectif":'Nouvel objectif', `
    <label class="f">Titre</label><input name="title" required value="${esc(g?.title)}" placeholder="Ex : Obtenir la certification SQL">
    <label class="f">Description — spécifique et mesurable</label><textarea name="description" placeholder="Qu'est-ce qui prouvera que c'est atteint ?">${esc(g?.description)}</textarea>
    <label class="f">Pourquoi c'est important pour toi</label><input name="why" value="${esc(g?.why)}">
    <div class="grid g2" style="gap:10px">
      <div><label class="f">Catégorie</label><select name="category">${CATS.map(c=>`<option ${g?.category===c?'selected':''}>${c}</option>`).join('')}</select></div>
      <div><label class="f">Priorité</label><select name="priority">${['haute','moyenne','basse'].map(c=>`<option value="${c}" ${(g?.priority||'moyenne')===c?'selected':''}>${cap(c)}</option>`).join('')}</select></div>
      <div><label class="f">Date cible</label><input type="date" name="target_date" value="${esc(g?.target_date)}"></div>
      <div><label class="f">Progression manuelle (%)</label><input type="number" min="0" max="100" name="progress" value="${g?.progress||0}" ${hasMs?'disabled title="Calculée à partir des étapes"':''}></div>
    </div>
    ${g?`<div style="margin-top:22px"><button type="button" class="btn red" id="gDel" style="width:100%">${ic('trash',16)}Supprimer l'objectif</button></div>`:''}`,
    async f => {
      const row = { title:f.title.trim(), description:f.description||null, why:f.why||null, category:f.category, priority:f.priority, target_date:f.target_date||null };
      if(f.progress!==undefined) row.progress = Math.max(0,Math.min(100,+f.progress||0));
      if(g){ Object.assign(g, await q(sb.from('goals').update(row).eq('id',g.id).select().single())); toast('Objectif mis à jour'); }
      else { S.goals.unshift(await q(sb.from('goals').insert(row).select().single())); toast('Objectif créé'); }
    }, g ? 'OK' : 'Créer');
  if(g) $('#gDel').onclick = () => deleteGoal(g.id);
}
async function setGoalStatus(id, status){
  const d = await q(sb.from('goals').update({ status, completed_at: status==='done'?new Date().toISOString():null }).eq('id',id).select().single());
  Object.assign(S.goals.find(g=>g.id===id), d); if(status==='done') toast(`Objectif atteint · +${XP_PTS.goal} XP`); render();
}
async function deleteGoal(id){ if(!await ask('Supprimer cet objectif ?','Ses étapes seront aussi supprimées. Cette action est définitive.')) return; await q(sb.from('goals').delete().eq('id',id)); S.goals = S.goals.filter(g=>g.id!==id); S.milestones = S.milestones.filter(m=>m.goal_id!==id); closeModal(); render(); }
async function addMilestone(goal_id, title){ const pos = goalMs(goal_id).length; const d = await q(sb.from('milestones').insert({goal_id,title,position:pos}).select().single()); S.milestones.push(d); await syncProgress(goal_id); return d; }
async function toggleMilestone(id){ const m = S.milestones.find(x=>x.id===id); if(!m || m._busy) return; m._busy = true; m.done = !m.done; m.done_at = m.done ? new Date().toISOString() : null; render(); try { await q(sb.from('milestones').update({done:m.done}).eq('id',id)); await syncProgress(m.goal_id); } catch { m.done = !m.done; render(); } finally { delete m._busy; } }
async function deleteMilestone(id){ const m = S.milestones.find(x=>x.id===id); if(!m) return; await q(sb.from('milestones').delete().eq('id',id)); S.milestones = S.milestones.filter(x=>x.id!==id); await syncProgress(m.goal_id); render(); }
async function syncProgress(goal_id){ const g = S.goals.find(x=>x.id===goal_id); if(!g) return; const ms = goalMs(goal_id); if(!ms.length) return; const p = Math.round(ms.filter(m=>m.done).length/ms.length*100); if(p!==g.progress){ await q(sb.from('goals').update({progress:p}).eq('id',goal_id)); g.progress=p; } }

