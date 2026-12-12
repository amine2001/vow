/* =====================================================================
   COACH IA (Groq) — agent avec outils
   ===================================================================== */
function getModel(){ return ls.get('groq_model') || CONFIG.DEFAULT_MODEL; }
/* Every Groq call goes through the Supabase Edge Function "coach", which holds the one shared key (secret GROQ_API_KEY). */
async function coachFetch(payload){
  const { data:{ session } } = await sb.auth.getSession();
  return fetch(`${CONFIG.SUPABASE_URL}/functions/v1/coach`, { method:'POST', headers:{ 'Content-Type':'application/json', apikey:CONFIG.SUPABASE_ANON_KEY, Authorization:'Bearer '+(session?.access_token || '') }, body:JSON.stringify(payload) });
}
async function groqModels(){
  const r = await coachFetch({ action:'models' });
  if(!r.ok) return [];
  return ((await r.json()).data || []).filter(m => m.active !== false && !/whisper|guard|tts|playai|orpheus|distil|compound|allam/i.test(m.id)).map(m => m.id).sort();
}
async function pickModel(exclude){
  const ids = (await groqModels()).filter(id => id !== exclude); if(!ids.length) return null;
  const prefs = ['gpt-oss-120b','llama-4-maverick','kimi-k2','llama-4-scout','70b','qwen3','gpt-oss-20b','8b-instant'];
  for(const p of prefs){ const f = ids.find(id => id.includes(p)); if(f) return f; }
  return ids[0];
}
let groqIds = null;
async function backupModel(exclude){
  try { if(!groqIds) groqIds = await groqModels(); } catch { return null; }
  for(const p of ['gpt-oss-20b','llama-3.3-70b','llama-4-scout','llama-4-maverick','qwen3','8b-instant']){ const f = groqIds.find(id => id.includes(p) && id !== exclude); if(f) return f; }
  return null;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function groq(messages, tools, json=false, retried=false, model=null){
  const body = { model:model || getModel(), messages, temperature:0.6, max_tokens:1000 };
  if(tools){ body.tools = tools; body.tool_choice = 'auto'; }
  if(json) body.response_format = { type:'json_object' };
  const r = await coachFetch({ body });
  if(!r.ok){
    const t = await r.text(); let msg = t; try{ msg = JSON.parse(t).error.message }catch{}
    if(!retried && (r.status===404 || /model.*(not exist|decommissioned|not found|access)/i.test(msg))){
      const m = await pickModel(body.model);
      if(m){ ls.set('groq_model', m); toast(`Modèle indisponible, passage à ${m}`); return groq(messages, tools, json, true); }
    }
    if(r.status===429 && /"daily_limit"/.test(t)) throw new Error(msg);
    if(r.status===429 && retried!=='wait'){
      const wait = Math.ceil(parseFloat((msg.match(/try again in (?:(\d+)m)?([\d.]+)s/i)||[])[2]||20) + 60*(+(msg.match(/try again in (\d+)m/i)||[])[1]||0));
      if(!model){ const alt = await backupModel(body.model); if(alt){ try { return await groq(messages, tools, json, true, alt); } catch {} } }
      if(wait <= 60){ toast(`Limite Groq atteinte : nouvel essai dans ${wait} s`); await sleep(wait*1000 + 500); return groq(messages, tools, json, 'wait', model); }
      throw new Error(`Limite Groq atteinte. Réessaie dans ${Math.ceil(wait/60)} min.`);
    }
    try{ const er = JSON.parse(t).error; if(er?.code==='tool_use_failed' && er.failed_generation) return { content: er.failed_generation }; }catch{}
    throw new Error(`Groq (${r.status}) : ${msg}`.slice(0,300));
  }
  return (await r.json()).choices[0].message;
}

const TOOLS = [
  { type:'function', function:{ name:'find_free_slots', description:"Trouver des créneaux libres de l'utilisateur : heures éveillées hors occupations (page Planning) et hors tâches. À utiliser avant de proposer des horaires.", parameters:{ type:'object', properties:{ minutes:{type:'number', description:'Durée de chaque créneau en minutes'}, count:{type:'number', description:'Nombre de créneaux voulus (défaut 3)'}, from:{type:'string', description:"YYYY-MM-DD, défaut aujourd'hui"}, to:{type:'string', description:'YYYY-MM-DD, défaut 6 jours après from'} }, required:['minutes'] } } },
  { type:'function', function:{ name:'create_goal', description:"Créer un nouvel objectif pour l'utilisateur, avec éventuellement des étapes.", parameters:{ type:'object', properties:{ title:{type:'string'}, description:{type:'string'}, why:{type:'string'}, category:{type:'string', enum:CATS}, priority:{type:'string', enum:['haute','moyenne','basse']}, target_date:{type:'string', description:'YYYY-MM-DD'}, milestones:{type:'array', items:{type:'string'}} }, required:['title'] } } },
  { type:'function', function:{ name:'add_milestones', description:'Ajouter des étapes à un objectif existant.', parameters:{ type:'object', properties:{ goal_id:{type:'string'}, milestones:{type:'array', items:{type:'string'}} }, required:['goal_id','milestones'] } } },
  { type:'function', function:{ name:'complete_milestone', description:'Marquer une étape comme faite.', parameters:{ type:'object', properties:{ milestone_id:{type:'string'} }, required:['milestone_id'] } } },
  { type:'function', function:{ name:'update_goal', description:"Modifier un objectif : titre, description, pourquoi, catégorie, priorité, progression (0-100), statut (active/paused/done) ou date cible. N'envoie que les champs à changer.", parameters:{ type:'object', properties:{ goal_id:{type:'string'}, title:{type:'string'}, description:{type:'string'}, why:{type:'string'}, category:{type:'string', enum:CATS}, priority:{type:'string', enum:['haute','moyenne','basse']}, progress:{type:'integer'}, status:{type:'string', enum:['active','paused','done']}, target_date:{type:'string', description:'YYYY-MM-DD'} }, required:['goal_id'] } } },
  { type:'function', function:{ name:'delete_goal', description:"Supprimer un objectif et ses étapes, immédiatement, quand l'utilisateur le demande.", parameters:{ type:'object', properties:{ goal_id:{type:'string'} }, required:['goal_id'] } } },
  { type:'function', function:{ name:'create_habit', description:'Créer une habitude.', parameters:{ type:'object', properties:{ name:{type:'string'}, category:{type:'string', enum:CATS}, time_of_day:{type:'string', enum:['morning','afternoon','evening','any']}, icon:{type:'string', enum:ICONS}, days:{type:'array', items:{type:'integer'}, description:'Jours planifiés, 0=dimanche … 6=samedi. Défaut : tous les jours.'} }, required:['name'] } } },
  { type:'function', function:{ name:'log_habit', description:"Cocher une habitude comme faite pour aujourd'hui (ou une date).", parameters:{ type:'object', properties:{ habit_id:{type:'string'}, date:{type:'string', description:"YYYY-MM-DD, défaut aujourd'hui"} }, required:['habit_id'] } } },
  { type:'function', function:{ name:'update_task', description:"Modifier une tâche : titre, date, heure, durée, ou la cocher / décocher. start_time vide (\"\") retire l'heure. N'envoie que les champs à changer.", parameters:{ type:'object', properties:{ task_id:{type:'string'}, title:{type:'string'}, date:{type:'string', description:'YYYY-MM-DD'}, start_time:{type:'string', description:'HH:MM, ou "" pour retirer'}, duration:{type:'integer', description:'minutes'}, done:{type:'boolean'} }, required:['task_id'] } } },
  { type:'function', function:{ name:'delete_task', description:"Supprimer une tâche, immédiatement, quand l'utilisateur le demande.", parameters:{ type:'object', properties:{ task_id:{type:'string'} }, required:['task_id'] } } },
  { type:'function', function:{ name:'create_task', description:"Ajouter une tâche au planning (timeline) de l'utilisateur, avec heure optionnelle.", parameters:{ type:'object', properties:{ title:{type:'string'}, date:{type:'string', description:"YYYY-MM-DD, défaut aujourd'hui"}, start_time:{type:'string', description:'HH:MM (optionnel)'}, duration:{type:'integer', description:'minutes, défaut 30'}, icon:{type:'string', enum:ICONS} }, required:['title'] } } },
  { type:'function', function:{ name:'complete_lesson', description:"Marquer une leçon d'une certification comme faite (utilise l'id de next_lesson).", parameters:{ type:'object', properties:{ lesson_id:{type:'string'} }, required:['lesson_id'] } } },
  { type:'function', function:{ name:'add_transaction', description:"Enregistrer une dépense ou un revenu dans la page Argent.", parameters:{ type:'object', properties:{ amount:{type:'number'}, type:{type:'string', enum:['expense','income']}, category:{type:'string', enum:[...MCATS_EXP, ...MCATS_INC].map(c=>c[0])}, note:{type:'string'}, date:{type:'string', description:"YYYY-MM-DD, défaut aujourd'hui"} }, required:['amount'] } } },
  { type:'function', function:{ name:'add_journal_entry', description:"Enregistrer l'entrée de journal du jour (humeur/énergie 1-5).", parameters:{ type:'object', properties:{ mood:{type:'integer'}, energy:{type:'integer'}, gratitude:{type:'string'}, content:{type:'string'} } } } },
];
const isDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s||'');
const TOOL_IMPL = {
  async find_free_slots(a){ const slots = plFindSlots(a.minutes, a.count, a.from, a.to); return slots.length ? { slots } : { slots:[], note:"Aucun créneau libre assez long : ses heures éveillées sont prises par ses occupations et ses tâches." }; },
  async create_goal(a){
    const row = { title:a.title, description:a.description||null, why:a.why||null, category:CATS.includes(a.category)?a.category:'Personnel', priority:['haute','moyenne','basse'].includes(a.priority)?a.priority:'moyenne', target_date:isDate(a.target_date)?a.target_date:null };
    const g = await q(sb.from('goals').insert(row).select().single()); S.goals.unshift(g);
    for(const t of (a.milestones||[]).slice(0,15)) await addMilestone(g.id, t);
    return { ok:true, goal_id:g.id, summary:`Objectif « ${g.title} » créé${a.milestones?.length?` avec ${a.milestones.length} étape${a.milestones.length>1?'s':''}`:''}` };
  },
  async add_milestones(a){ if(!S.goals.find(g=>g.id===a.goal_id)) return {error:'goal_id inconnu'}; for(const t of (a.milestones||[]).slice(0,15)) await addMilestone(a.goal_id, t); return { ok:true, summary:`${(a.milestones||[]).length} étape${(a.milestones||[]).length>1?'s ajoutées':' ajoutée'}` }; },
  async complete_milestone(a){ const m = S.milestones.find(x=>x.id===a.milestone_id); if(!m) return {error:'milestone_id inconnu'}; if(!m.done){ Object.assign(m, await q(sb.from('milestones').update({done:true}).eq('id',m.id).select().single())); await syncProgress(m.goal_id); } return { ok:true, summary:`Étape « ${m.title} » terminée` }; },
  async update_goal(a){
    const g = S.goals.find(x=>x.id===a.goal_id); if(!g) return {error:'goal_id inconnu'};
    const row = {}; if(a.title?.trim()) row.title = a.title.trim().slice(0,200); if(a.description != null) row.description = a.description || null; if(a.why != null) row.why = a.why || null;
    if(CATS.includes(a.category)) row.category = a.category; if(['haute','moyenne','basse'].includes(a.priority)) row.priority = a.priority;
    if(a.progress!=null) row.progress = Math.max(0,Math.min(100,a.progress|0)); if(a.status) { row.status=a.status; row.completed_at = a.status==='done'?new Date().toISOString():null; } if(isDate(a.target_date)) row.target_date=a.target_date;
    if(!Object.keys(row).length) return {error:'rien à mettre à jour'};
    Object.assign(g, await q(sb.from('goals').update(row).eq('id',g.id).select().single())); return { ok:true, summary:`Objectif « ${g.title} » mis à jour` };
  },
  async create_habit(a){
    const days = Array.isArray(a.days) && a.days.length ? a.days.filter(x=>x>=0&&x<=6) : [0,1,2,3,4,5,6];
    const h = await q(sb.from('habits').insert({ name:a.name, category:CATS.includes(a.category)?a.category:'Personnel', color:COLORS[S.habits.length%COLORS.length], icon:ICONS.includes(a.icon)?a.icon:'check', time_of_day:['morning','afternoon','evening','any'].includes(a.time_of_day)?a.time_of_day:'any', days: days.length?days:[0,1,2,3,4,5,6] }).select().single());
    S.habits.push(h); return { ok:true, habit_id:h.id, summary:`Habitude « ${h.name} » créée` };
  },
  async log_habit(a){
    const h = habitById(a.habit_id); if(!h) return {error:'habit_id inconnu'}; const d = isDate(a.date)?a.date:localDate();
    if(!isDone(h.id,d)){ const ex = logOf(h.id,d); if(ex){ await q(sb.from('habit_logs').delete().eq('id',ex.id)); S.logs = S.logs.filter(l=>l!==ex); } S.logs.push(await q(sb.from('habit_logs').insert({habit_id:h.id, log_date:d}).select('id,habit_id,log_date,skipped,created_at').single())); logsChanged(); }
    return { ok:true, summary:`« ${h.name} » cochée (${d})` };
  },
  async delete_goal(a){
    const g = S.goals.find(x=>x.id===a.goal_id); if(!g) return {error:'goal_id inconnu'};
    const ms = S.milestones.filter(m=>m.goal_id===g.id);
    await q(sb.from('goals').delete().eq('id',g.id)); S.goals = S.goals.filter(x=>x.id!==g.id); S.milestones = S.milestones.filter(m=>m.goal_id!==g.id);
    // no confirm dialog (the user wants orders executed), but one tap restores the goal and its steps with their ids
    toast(`Objectif « ${g.title} » supprimé`, '', { label:'Annuler', fn: async () => { try {
      S.goals.unshift(await q(sb.from('goals').insert(g).select().single()));
      if(ms.length) S.milestones.push(...await q(sb.from('milestones').insert(ms.map(m => ({ ...m, _busy:undefined }))).select()));
      render(); toast('Objectif restauré'); } catch {} } });
    return { ok:true, summary:`Objectif « ${g.title} » supprimé` };
  },
  async update_task(a){
    const t = S.tasks.find(x=>x.id===a.task_id); if(!t) return {error:'task_id inconnu'};
    const row = {}; if(a.title?.trim()) row.title = a.title.trim().slice(0,200); if(isDate(a.date)) row.task_date = a.date;
    if(a.start_time === '') row.start_time = null; else if(/^\d{1,2}:\d{2}$/.test(a.start_time||'')) row.start_time = a.start_time.padStart(5,'0');
    if(a.duration) row.duration = Math.max(5,Math.min(600,a.duration|0)); if(typeof a.done === 'boolean') row.done = a.done;
    if(!Object.keys(row).length) return {error:'rien à mettre à jour'};
    Object.assign(t, await q(sb.from('tasks').update(row).eq('id',t.id).select().single()));
    return { ok:true, summary:`Tâche « ${t.title} » modifiée` };
  },
  async delete_task(a){
    const t = S.tasks.find(x=>x.id===a.task_id); if(!t) return {error:'task_id inconnu'};
    await q(sb.from('tasks').delete().eq('id',t.id)); S.tasks = S.tasks.filter(x=>x.id!==t.id);
    toast(`« ${t.title} » supprimée`, '', { label:'Annuler', fn: async () => { try { S.tasks.push(await q(sb.from('tasks').insert({ ...t, _busy:undefined }).select().single())); render(); toast('Tâche restaurée'); } catch {} } });
    return { ok:true, summary:`Tâche « ${t.title} » supprimée` };
  },
  async create_task(a){
    const st = /^\d{1,2}:\d{2}$/.test(a.start_time||'') ? a.start_time.padStart(5,'0') : null;
    const t = await q(sb.from('tasks').insert({ title:a.title, task_date:isDate(a.date)?a.date:localDate(), start_time:st, duration:Math.max(5,Math.min(600,(a.duration|0)||30)), icon:ICONS.includes(a.icon)?a.icon:'flag', color:COLORS[S.tasks.length%COLORS.length] }).select().single());
    S.tasks.push(t); return { ok:true, task_id:t.id, summary:`Tâche « ${t.title} » planifiée${st?` à ${st}`:''}` };
  },
  async complete_lesson(a){ const l = S.lessons.find(x=>x.id===a.lesson_id); if(!l) return {error:'lesson_id inconnu'}; if(!l.done) await toggleLesson(l.id, true); return { ok:true, summary:`Leçon « ${l.title} » terminée` }; },
  async add_transaction(a){ const amount = +a.amount; if(!(amount>0)) return {error:'montant invalide'}; const type = a.type==='income' ? 'income' : 'expense'; const all = [...MCATS_EXP, ...MCATS_INC].map(c=>c[0]); const g = guessMoneyCat(a.note); const category = all.includes(a.category) ? a.category : (g.cat || (type==='income' ? 'Autre revenu' : 'Autres')); const tx = await q(sb.from('money_tx').insert({ tx_date:isDate(a.date)?a.date:localDate(), amount, type, category, note:a.note||null }).select().single()); S.money.unshift(tx); S.money.sort((x,y)=>y.tx_date.localeCompare(x.tx_date)); return { ok:true, summary:`${type==='income'?'Revenu':'Dépense'} de ${fmtMoney(amount)} (${category}) enregistré` }; },
  async add_journal_entry(a){
    const today = localDate(), cur = S.journal.find(j=>j.entry_date===today);
    const clamp = v => v==null?null:Math.max(1,Math.min(5,v|0));
    const row = { entry_date:today, mood:clamp(a.mood) ?? cur?.mood ?? null, energy:clamp(a.energy) ?? cur?.energy ?? null, gratitude:a.gratitude ?? cur?.gratitude ?? null, content:a.content ?? cur?.content ?? null };
    if(cur) Object.assign(cur, await q(sb.from('journal_entries').update(row).eq('id',cur.id).select().single()));
    else S.journal.unshift(await q(sb.from('journal_entries').insert(row).select().single()));
    return { ok:true, summary:'Journal du jour enregistré' };
  }
};

function snapshot(){
  const today = localDate();
  return {
    date: today, weekday: DOWS[dow(today)], now: fmtTime(new Date().toTimeString().slice(0,5)), level: levelInfo(),
    goals: S.goals.filter(g=>g.status!=='done' || (g.completed_at||'')>=addDays(today,-30)).map(g=>({ id:g.id, title:g.title, category:g.category, priority:g.priority, status:g.status, progress:goalProgress(g), pace:pace(g)?.label, target_date:g.target_date, why:g.why, milestones:goalMs(g.id).map(m=>({id:m.id,title:m.title,done:m.done})) })),
    habits: activeHabits().map(h=>({ id:h.id, name:h.name, time_of_day:h.time_of_day, days:hDays(h), streak:streak(h.id), best:bestStreak(h.id), done_today:isDone(h.id), rate_30d:rate(h) })),
    tasks_today: S.tasks.filter(t=>t.task_date===today).map(t=>({id:t.id,title:t.title,start:fmtTime(t.start_time),duration:t.duration,done:t.done})),
    tasks_next_30_days: S.tasks.filter(t=>t.task_date>today && t.task_date<=addDays(today,30)).sort((a,b)=>(a.task_date+(a.start_time||'')).localeCompare(b.task_date+(b.start_time||''))).slice(0,60).map(t=>({id:t.id,date:t.task_date,title:t.title,start:fmtTime(t.start_time),duration:t.duration,done:t.done})),
    overdue_tasks: S.tasks.filter(t=>t.task_date<today && !t.done).slice(0,20).map(t=>({id:t.id,date:t.task_date,title:t.title})),
    journal_last7: S.journal.filter(j=>j.entry_date>=addDays(today,-6)).map(j=>({date:j.entry_date,mood:j.mood,energy:j.energy,note:(j.content||'').slice(0,200)})),
    certifications: S.programs.filter(p=>p.status!=='done').map(p=>{ const s = progStats(p); return { id:p.id, title:p.title, provider:p.provider, progress_pct:s.pct, lessons_done:s.doneCount, lessons_total:s.count, minutes_left:s.left, minutes_this_week:s.weekMin, weekly_goal_minutes:p.weekly_minutes, target_date:p.target_date, pace:s.pace?.label, estimated_finish:s.eta, next_lesson: s.next ? { id:s.next.id, title:s.next.title, kind:s.next.kind, minutes:s.next.minutes, where:lessonWhere(s.next) } : null }; }),
    money_this_month: (() => { const ym = today.slice(0,7), s = monthStats(ym), db = dailyBudget(ym), sv = savingsInfo(); return { currency:currency(),
      solde_du_mois:Math.round(s.income - s.spent), revenus_recus:Math.round(s.income), depenses_du_mois:Math.round(s.spent),
      revenus_prevus:Math.round(db.income), charges_fixes:Math.round(db.fixed), objectif_epargne:db.save, depenses_variables:Math.round(db.variable),
      reste_a_depenser_fin_du_mois:Math.floor(db.available), jours_restants:db.daysLeft, budget_par_jour:Math.floor(db.perDay),
      depenses_variables_aujourdhui:Math.round(db.todaySpent), reste_budget_aujourdhui:Math.floor(db.leftToday), epargne_totale: sv ? Math.round(sv.total) : null,
      budget_total_categories:s.budgetTotal, top_categories:Object.entries(s.byCat).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([c,v])=>({ category:c, spent:Math.round(v), budget:s.budgets[c]||null })), fixed_charges_list:S.recurring.filter(r=>r.active).map(r=>({ name:r.name, amount:+r.amount, type:r.type, day:r.day_of_month })) }; })(),
    planning_7_jours: plCoachView(),
    focus_minutes_today: focusOn(today), focus_goal: focusGoal(), focus_minutes_7d: focusMinutes(7), life_wheel: S.profile.life_wheel
  };
}
function coachPrompt(){
  const st = S.profile.settings || {};
  return `Tu es ${st.coach_name||'Olivia'}, coach personnel de développement personnel de ${dispName()||"l'utilisateur"} dans l'app VOW.
Style : ${st.coach_style||'chaleureux, direct et motivant, orienté action'}.
Règles :
- Réponds dans la langue de son DERNIER message (anglais s'il écrit en anglais, darija s'il écrit en darija, sinon français). Les titres que tu crées suivent aussi cette langue. N'utilise pas d'emojis.
- Appuie-toi sur ses VRAIES données ci-dessous : cite ses séries, objectifs, rythme (pace) et chiffres.
- Sois concret : prochaines actions précises, petites et datées. Réponses courtes (< 200 mots) sauf demande de plan détaillé.
- Quand il te demande une action (créer, modifier, cocher, supprimer une tâche ou un objectif, etc.), fais-la tout de suite avec l'outil, sans lui redemander la permission ni lui proposer de le faire. Ne supprime que ce qu'il demande. Utilise les id exacts fournis. Confirme ensuite en une phrase ce que tu as fait.
- Il dicte souvent à la voix : ses messages peuvent contenir des hésitations, des mots mal transcrits et des corrections en cours de phrase (« non, pas X », « je veux dire », « I mean », « not X »). Comprends ce qu'il VEUT DIRE et applique la dernière version : la correction remplace ce qu'elle corrige, et elle ne fait jamais partie du résultat. Corrige l'orthographe des noms quand elle est évidente (la version qu'il corrige l'emporte).
- Titres de tâches et d'objectifs : courts et propres (2 à 6 mots), sans les formules de politesse, la date, l'heure ni ses corrections. Exemple : « crée une réunion avec Zacario demain à 20 h, appelle-la réunion marketing, non pas marketing, réunion budget avec Zacharya » → titre « Réunion budget avec Zacharya ».
- Dates et heures : calcule-les depuis date (aujourd'hui), weekday et now (heure actuelle). « demain » = date + 1 jour, « lundi » = le prochain lundi, « ce soir » = aujourd'hui, « dans 2 h » = now + 2 h. Heures en 24 h (« 8 pm » = 20:00). S'il ne donne pas d'heure, n'en invente pas. Durée : celle qu'il dit, sinon 60 min pour une réunion ou un rendez-vous, 30 min pour le reste.
- Plusieurs demandes dans un message : fais-les toutes, puis résume-les en une ou deux phrases.
- Modifier ou supprimer : retrouve l'élément dans tasks_today, tasks_next_30_days, overdue_tasks ou goals par son titre, sa date et son heure. Si plusieurs éléments correspondent vraiment, pose UNE question courte en les listant (titre, date, heure). S'il n'est dans aucune liste, dis-le simplement.
- « Décale », « repousse », « avance » = update_task avec la nouvelle date ou heure, jamais supprimer puis recréer.
- Si la nouvelle tâche tombe pendant une occupation ou une autre tâche, crée-la quand même puis signale le chevauchement en une phrase.
- Pour une activité qui se répète (« tous les lundis », « chaque matin »), crée une habitude avec ses jours plutôt que plusieurs tâches.
- N'annonce jamais une action que tu n'as pas faite avec un outil. Si un outil renvoie une erreur, dis-le en une phrase et propose la solution.
- S'il demande quelque chose qu'aucun outil ne permet (supprimer une habitude, une dépense ou une entrée du journal, changer ses réglages…), dis-le franchement et indique la page de l'app où il peut le faire.
- Après une action, réponds court : ce que tu as fait, en une phrase. Pas de conseils ni de questions en plus, sauf s'il en demande.
- Les actions passent UNIQUEMENT par le mécanisme d'appel d'outils. N'écris jamais de JSON, de code, d'id ni de nom d'outil (comme log_habit ou add_transaction) dans ta réponse : l'utilisateur ne doit voir que des phrases normales.
- Pour planifier sa journée, crée des tâches avec heure (create_task).
- Planning : planning_7_jours donne pour chaque jour occupe = ses occupations (travail, cours… : il n'est PAS disponible) et libre = tout le reste de ses heures éveillées (de ${fromMin(plRhythm().w % 1440)} à ${fromMin(plRhythm().z % 1440)}) moins ses occupations et ses tâches. Un jour sans occupation est donc libre, pas indisponible. Quand il demande combien de temps il a, additionne les plages de libre. Une journée du planning va de 20:00 la veille à 20:00 ; un horaire précédé d'une date est sur ce jour-là (ex. la nuit). Pour proposer des créneaux, appelle find_free_slots puis propose les horaires obtenus ; s'il accepte, crée les tâches avec create_task. Ne propose jamais un horaire pendant une occupation, une tâche ou son sommeil.
- Argent : aide-le à tenir son budget (catégories qui dérapent, charges fixes, épargne). Montants dans sa devise. Tu peux enregistrer une dépense ou un revenu.
- Chiffres d'argent : utilise UNIQUEMENT les valeurs de money_this_month, sans rien recalculer, avec ces définitions :
  • solde_du_mois = revenus reçus ce mois − toutes les dépenses du mois (c'est le « Vous avez » de la page Argent).
  • reste_a_depenser_fin_du_mois = revenus prévus − charges fixes − objectif d'épargne − dépenses variables déjà faites.
  • budget_par_jour = ce qu'il peut dépenser chaque jour jusqu'à la fin du mois.
  • reste_budget_aujourdhui = budget_par_jour − dépenses variables d'aujourd'hui. S'il est négatif, il a dépassé son budget du jour de ce montant.
  N'emploie jamais l'expression « solde du jour ». Nomme toujours le chiffre que tu cites (solde du mois, reste pour le mois, budget du jour). Si deux chiffres semblent se contredire, explique la différence avec ces définitions.
- Certifications : aide-le à équilibrer plusieurs formations en parallèle (rythme, date cible, prochaine leçon, temps restant). Propose des créneaux d'étude concrets.
- Pour un nouvel objectif, rends-le SMART et propose 3 à 7 étapes.
- Sois honnête : si un objectif est en retard sur son rythme ou une série cassée, dis-le avec bienveillance et propose un plan de rattrapage.
Données actuelles (JSON) :
${JSON.stringify(snapshot())}`;
}
/* The model sometimes writes its tool calls as text (JSON, <function=...>, functions.x {...}).
   Detect them, run them, and never show code to the user. */
const toolNames = () => TOOLS.map(t => t.function.name);
function grabJson(str, i){
  let d = 0, inS = false, e = false;
  for(let j = i; j < str.length; j++){ const c = str[j];
    if(inS){ if(e) e = false; else if(c === '\\') e = true; else if(c === '"') inS = false; continue; }
    if(c === '"') inS = true; else if(c === '{') d++; else if(c === '}'){ d--; if(!d) return str.slice(i, j+1); } }
  return null;
}
function scrubCode(t){
  const names = toolNames(), nameRe = new RegExp(`(?:functions\\.)?\\b(?:${names.join('|')})\\b(?:\\s*\\(\\s*\\))?`, 'g');
  return (t || '')
    .replace(/```[a-z]*\s*```/gi, '')
    .replace(/```[\s\S]*?```/g, blk => /"\w+"\s*:/.test(blk) || names.some(n => blk.includes(n)) ? '' : blk)
    .replace(/<\|[^|]*\|>/g, '').replace(/<\/?function[^>]*>/g, '').replace(/<\/?tool_call>/g, '')
    .replace(nameRe, '').replace(/`\s*`/g, '').replace(/\(\s*\)/g, '')
    .replace(/[ \t]+([.,])/g, '$1').replace(/[ \t]{2,}/g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
function textToolCalls(text){
  const names = toolNames(), calls = [], cuts = []; let clean = text || '';
  if(!clean.includes('{')) return { calls, clean: scrubCode(clean) };
  const parseArgs = v => { if(typeof v === 'string'){ try{ v = JSON.parse(v); }catch{ v = {}; } } return v && typeof v === 'object' ? v : {}; };
  const inCut = i => cuts.some(([x, y]) => i >= x && i < y);
  // 1) whole objects: {"name":"log_habit","arguments":{...}}
  for(let i = clean.indexOf('{'); i >= 0; i = clean.indexOf('{', i + 1)){
    const js = grabJson(clean, i); if(!js) continue;
    let o; try{ o = JSON.parse(js); }catch{ continue; }
    const nm = o?.name || o?.function?.name || o?.tool;
    if(names.includes(nm)){ calls.push({ name:nm, args:parseArgs(o.arguments ?? o.parameters ?? o.function?.arguments ?? o.args) }); cuts.push([i, i + js.length]); i += js.length - 1; }
  }
  // 2) a name followed by its arguments: log_habit {...}, <function=x>{...}, functions.x({...})
  const re = new RegExp(`(?:<function=|functions\\.|\\b)(${names.join('|')})\\b`, 'g'); let m;
  while((m = re.exec(clean))){
    if(inCut(m.index) || clean[m.index - 1] === '"') continue;
    const end = m.index + m[0].length, k = clean.indexOf('{', end);
    if(k < 0 || k - end > 40 || inCut(k)) continue;
    const js = grabJson(clean, k); if(!js) continue;
    let o; try{ o = JSON.parse(js); }catch{ continue; }
    if(o && (o.arguments || o.parameters) && Object.keys(o).length <= 2) o = o.arguments || o.parameters;
    let stop = k + js.length; const tail = clean.slice(stop).match(/^\s*\)/); if(tail) stop += tail[0].length;
    calls.push({ name:m[1], args:parseArgs(o) }); cuts.push([m.index, stop]); re.lastIndex = stop;
  }
  cuts.sort((x, y) => y[0] - x[0]).forEach(([x, y]) => clean = clean.slice(0, x) + clean.slice(y));
  return { calls, clean: scrubCode(clean) };
}
const coachClean = t => textToolCalls(t).clean;
async function runTool(name, args, actions){
  let res; try{ res = TOOL_IMPL[name] ? await TOOL_IMPL[name](args || {}) : { error:'outil inconnu' }; }catch(e){ res = { error:e.message }; }
  if(res.summary) actions.push(res.summary);
  return res;
}
async function runAgent(userText){
  const hist = S.chat.slice(-8).map(m=>({role:m.role, content: m.role==='assistant' ? coachClean(m.content) : m.content}));
  const msgs = [{role:'system', content:coachPrompt()}, ...hist, {role:'user', content:userText}];
  const actions = []; let noTools = false;
  for(let i=0;i<6;i++){
    const m = await groq(msgs, noTools ? null : TOOLS);
    if(m.tool_calls?.length && !noTools){
      msgs.push({ role:'assistant', content:m.content||'', tool_calls:m.tool_calls });
      for(const tc of m.tool_calls){
        let args = {}; try{ args = JSON.parse(tc.function.arguments||'{}'); }catch{}
        const res = await runTool(tc.function.name, args, actions);
        msgs.push({ role:'tool', tool_call_id:tc.id, content:JSON.stringify(res) });
      }
      continue;
    }
    const { calls, clean } = textToolCalls(m.content);
    if(calls.length && !noTools){
      const results = [];
      for(const c of calls) results.push({ action:c.name, resultat: await runTool(c.name, c.args, actions) });
      msgs.push({ role:'assistant', content: clean || 'Je m\'en occupe.' });
      msgs.push({ role:'user', content:`[Message automatique de l'app, pas de l'utilisateur] Résultat des actions : ${JSON.stringify(results)}. Réponds maintenant à l'utilisateur en phrases simples : confirme ce qui a été fait ou explique ce qui a échoué. N'écris aucun JSON, aucun code et aucun nom d'outil.` });
      noTools = true;
      continue;
    }
    return { text: clean || (actions.length ? "C'est fait." : '…'), actions };
  }
  return { text:"J'ai effectué les actions demandées.", actions };
}

function coachSuggestions(){
  const today = localDate(), s = [];
  const late = S.tasks.filter(t => t.task_date<today && !t.done).length;
  if(late) s.push(['history', `J'ai ${late} tâche${late>1?'s':''} en retard, aide-moi à replanifier`]);
  const behind = S.goals.find(g => pace(g)?.key==='behind');
  if(behind) s.push(['target', `Plan de rattrapage pour « ${behind.title} »`]);
  s.push(['today', 'Planifie ma journée']);
  if(S.programs.some(p => p.status==='active')) s.push(['graduation', 'Organise mes formations cette semaine']);
  if(S.money.length) s.push(['wallet', 'Fais le point sur mon budget du mois']);
  s.push(['chart', 'Fais ma revue de la semaine']);
  if(!S.habits.length) s.push(['repeat', 'Crée-moi une routine du matin en 3 habitudes']);
  return s.slice(0, 4);
}
