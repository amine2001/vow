/* ---------- Habit logic (schedules, skips, streaks) ---------- */
let LIDX = null;
function logsChanged(){ LIDX = null; }
function logOf(hid, d){ if(!LIDX){ LIDX = new Map(); for(const l of S.logs) LIDX.set(l.habit_id+'|'+l.log_date, l); } return LIDX.get(hid+'|'+d); }
const activeHabits = () => S.habits.filter(h => !h.archived);
const hDays = h => Array.isArray(h.days) && h.days.length ? h.days : [0,1,2,3,4,5,6];
const sched = (h, d) => hDays(h).includes(dow(d));
const createdOn = h => localDate(new Date(h.created_at));
function hStatus(h, d){ const l = logOf(h.id, d); if(l) return l.skipped ? 'skip' : 'done'; if(!sched(h,d) || d < createdOn(h)) return 'off'; return 'miss'; }
const isDone = (hid, d=localDate()) => { const l = logOf(hid, d); return !!l && !l.skipped; };
const habitById = id => S.habits.find(h => h.id===id);
function streak(hid){
  const h = habitById(hid); if(!h) return 0;
  let d = localDate(), n = 0; const c = createdOn(h);
  for(let i=0; i<500; i++){
    const s = hStatus(h, d);
    if(s==='done') n++; else if(s==='miss' && i>0) break;
    d = addDays(d,-1); if(d < c && !logOf(h.id,d)) break;
  }
  return n;
}
function bestStreak(hid){
  const h = habitById(hid); if(!h) return 0;
  const today = localDate(); let d = createdOn(h);
  const first = S.logs.find(l => l.habit_id===hid); if(first && first.log_date < d) d = first.log_date;
  let best = 0, cur = 0;
  for(let i=0; d<=today && i<800; i++, d=addDays(d,1)){ const s = hStatus(h,d); if(s==='done'){ cur++; best = Math.max(best,cur); } else if(s==='miss' && d!==today) cur = 0; }
  return best;
}
function rate(h, days=30){ const today = localDate(); let tot=0, ok=0; for(let i=0;i<days;i++){ const d = addDays(today,-i); const s = hStatus(h,d); if(s==='done'){ok++;tot++;} else if(s==='miss' && d!==today) tot++; } return tot ? Math.round(ok/tot*100) : 0; }
const doneCount = hid => S.logs.filter(l => l.habit_id===hid && !l.skipped).length;
function completionRate(date){
  const hs = activeHabits().filter(h => createdOn(h) <= date && sched(h,date) && hStatus(h,date)!=='skip');
  if(!hs.length) return null; return hs.filter(h => isDone(h.id,date)).length / hs.length;
}
const freqLabel = h => { const d = hDays(h); if(d.length===7) return 'Tous les jours'; if(d.length===5 && [1,2,3,4,5].every(x=>d.includes(x))) return 'En semaine'; if(d.length===2 && d.includes(0) && d.includes(6)) return 'Le week-end'; return WEEK_ORDER.filter(x=>d.includes(x)).map(x=>DOWS[x]).join(' · '); };

/* ---------- Goals ---------- */
function goalMs(gid){ return S.milestones.filter(m => m.goal_id===gid); }
function goalProgress(g){ if(g.status==='done') return 100; const ms = goalMs(g.id); return ms.length ? Math.round(ms.filter(m=>m.done).length/ms.length*100) : (g.progress||0); }
function pace(g){
  if(g.status!=='active' || !g.target_date) return null;
  const start = localDate(new Date(g.created_at)), today = localDate();
  const total = Math.max(1, daysBetween(start, g.target_date)), el = daysBetween(start, today);
  const expected = Math.max(0, Math.min(100, Math.round(el/total*100))), p = goalProgress(g), diff = p - expected;
  const st = diff >= 8 ? ['ahead','En avance','var(--blue)','trendUp'] : diff >= -8 ? ['on','Dans les temps','var(--green)','check'] : ['behind','En retard','var(--red)','trendDown'];
  return { expected, diff, key:st[0], label:st[1], color:st[2], icon:st[3] };
}

/* ---------- Stats ---------- */
function focusMinutes(days){ const lim = addDays(localDate(), -(days-1)); return S.focus.filter(f => localDate(new Date(f.created_at)) >= lim).reduce((a,f)=>a+f.minutes,0); }
const focusOn = d => S.focus.filter(f => localDate(new Date(f.created_at))===d).reduce((a,f)=>a+f.minutes,0);
const focusGoal = () => +(S.profile.settings?.focus_goal) || 60;
/* ---------- Points et rangs VOW ----------
   Barème (affiché dans « Les rangs VOW ») et 8 rangs, chacun en 3 niveaux I / II / III (sauf Vœu éternel). */
const XP_RULES = [
  ['Habitude cochée', 10, 'max 5 / jour'], ['Envie forte vaincue', 10, 'max 3 / jour'],
  ['Minute de focus', 1, 'max 120 min / jour'], ['Tâche terminée', 15, 'max 4 / jour, 15 min ou plus'],
  ['Journal du soir', 5, '1 / jour'], ['Objectif atteint', 100, '1 / semaine, créé depuis 7 jours'],
  ["Étape d'objectif", 20, 'max 2 / jour'], ['Leçon terminée', 10, 'max 3 / jour'],
];
/* Must stay identical to vow_xp() in migration_v7.sql (the server is the reference for the leaderboard). */
const XP_CAPS = { habit:[10,5], task:[15,4], urge:[10,3], journal:[5,1], milestone:[20,2], lesson:[10,3] };
const XP_DAY_MAX = 250, XP_FOCUS_MAX = 120, XP_SESSION_MAX = 180;
const XP_PTS = { habit:10, urge:10, focusMin:1, task:15, journal:5, goal:100, milestone:20, lesson:10 };
const RANKS = [
  ['Étincelle', 0, '#9AA0A6'], ['Braise', 300, '#D0844F'], ['Flamme', 900, '#C9D3DE'], ['Brasier', 2000, '#EDB23A'],
  ['Foyer', 4000, '#2EC4B0'], ['Phénix', 7000, '#8E6CF2'], ['Soleil', 12000, '#F26A4B'], ['Vœu éternel', 20000, '#C6F432'],
];
const RANK_STAGES = ['Débutant', 'Régulier', 'Discipliné', 'Légende'];
const ROMAN = ['I', 'II', 'III'];
function xpCalc(since){
  const L = t => t ? localDate(new Date(t)) : null, now = new Date().toISOString(), day = {};
  const bump = (d, k, n = 1) => { if(!d || (since && d < since)) return; (day[d] ||= {}); day[d][k] = (day[d][k] || 0) + n; };
  S.logs.forEach(l => { if(l.skipped) return; const g = daysBetween(l.log_date, L(l.created_at || now)); if(g >= 0 && g <= 1) bump(l.log_date, 'habit'); });
  S.tasks.forEach(t => { if(!t.done || (t.duration ?? 30) < 15) return; const da = t.done_at ? L(t.done_at) : t.task_date, g = daysBetween(t.task_date, da); if(g >= -1 && g <= 1) bump(da, 'task'); });
  S.focus.forEach(f => bump(L(f.created_at), 'focus', Math.min(+f.minutes || 0, XP_SESSION_MAX)));
  (S.profile.settings?.nofap?.ul || []).forEach(u => bump(L(u), 'urge'));
  S.journal.forEach(j => { const g = daysBetween(j.entry_date, L(j.created_at || now)); if(g >= 0 && g <= 1) bump(j.entry_date, 'journal'); });
  S.milestones.forEach(m => { if(m.done) bump(L(m.done_at || m.created_at), 'milestone'); });
  S.lessons.forEach(l => { if(l.done && l.done_at) bump(L(l.done_at), 'lesson'); });
  let total = 0;
  Object.values(day).forEach(p => { let x = Math.min(p.focus || 0, XP_FOCUS_MAX); Object.entries(XP_CAPS).forEach(([k, [pts, cap]]) => x += Math.min(p[k] || 0, cap) * pts); total += Math.min(x, XP_DAY_MAX); });
  const weeks = new Set();
  S.goals.forEach(g => { if(g.status !== 'done' || !g.completed_at || new Date(g.completed_at) - new Date(g.created_at) < 7*864e5) return; const d = L(g.completed_at); if(since && d < since) return; weeks.add(mondayOf(d)); });
  return total + weeks.size * XP_PTS.goal;
}
/* The server total is the reference; local changes since the last sync are added on top for instant feedback. */
function xp(){ const c = xpCalc(); return S.srv ? Math.max(0, S.srv.xp + c - S.srv.base) : c; }
const tzName = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'; } catch { return 'UTC'; } };
async function xpSync(){
  try { const { data, error } = await sb.rpc('vow_my_stats', { p_tz: tzName() }); if(error) throw error; S.srv = { xp:+data.xp || 0, base:xpCalc(), stats:data }; renderSide(); }
  catch { S.srv = null; }
}
function rankOf(x){
  x = Math.max(0, +x || 0);
  let i = RANKS.length - 1; while(i > 0 && x < RANKS[i][1]) i--;
  const [name, start, color] = RANKS[i];
  if(i === RANKS.length - 1) return { i, tier:0, name, short:name, color, lvl:i*3 + 1, pct:100, toNext:0, nextName:null, start };
  const end = RANKS[i+1][1], span = (end - start) / 3, tier = Math.min(2, Math.floor((x - start) / span));
  const tStart = Math.round(start + span*tier), tEnd = tier < 2 ? Math.round(start + span*(tier+1)) : end;
  return { i, tier, name:`${name} ${ROMAN[tier]}`, short:name, color, lvl:i*3 + tier + 1, pct:Math.round((x - tStart) / (tEnd - tStart) * 100), toNext:tEnd - x, nextName: tier < 2 ? `${name} ${ROMAN[tier+1]}` : `${RANKS[i+1][0]}${i+1 < RANKS.length-1 ? ' I' : ''}`, start };
}
function levelInfo(){ const x = xp(), r = rankOf(x); return { xp:x, ...r }; }
let rbSeq = 0;
function rankBadge(i, size = 40){
  const [, , c] = RANKS[i], id = 'rb' + (++rbSeq), dark = '#15171C';
  const hex = r => [-90,-30,30,90,150,210].map(a => `${(60 + r*Math.cos(a*Math.PI/180)).toFixed(1)},${(60 + r*Math.sin(a*Math.PI/180)).toFixed(1)}`).join(' ');
  const wing = side => { const m = side < 0 ? '' : ' transform="translate(120,0) scale(-1,1)"';
    const sp = i >= 6; return `<g fill="${c}"${m}><path d="M25 44 L${sp?0:3} ${sp?30:36} L20 52 Z" opacity=".95"/><path d="M22 56 L${sp?-2:1} 54 L19 64 Z" opacity=".85"/><path d="M24 68 L${sp?2:6} 78 L25 76 Z" opacity=".75"/>${sp?'<path d="M30 36 L14 22 L27 44 Z" opacity=".9"/>':''}</g>`; };
  let g = '';
  if(i >= 5) g += `<circle cx="60" cy="60" r="58" fill="url(#${id}g)"/>`;
  if(i >= 4) g += wing(-1) + wing(1);
  if(i === 2 || i === 3) g += `<path d="M6 60 L14 55 L14 65 Z M114 60 L106 55 L106 65 Z" fill="${c}" opacity=".8"/>`;
  if(i >= 3) g += `<path d="M60 4 L55 16 L65 16 Z" fill="${c}"/>`;
  if(i === 0) g += `<circle cx="60" cy="60" r="40" fill="${dark}" stroke="${c}" stroke-width="7" opacity=".95"/>`;
  else {
    g += `<polygon points="${hex(44)}" fill="${dark}" stroke="${c}" stroke-width="7" stroke-linejoin="round"/>`;
    if(i >= 2) g += `<polygon points="${hex(33)}" fill="none" stroke="${c}" stroke-width="2" opacity=".55"/>`;
    g += `<path d="M60 100 L67 108 L60 116 L53 108 Z" fill="${c}"/>`;
  }
  g += `<g transform="translate(60 61) scale(.5) translate(-60 -64)"><path fill="url(#${id}f)" d="M60 108 C34 108 22 88 26 66 C30 48 44 40 46 18 C58 30 64 42 62 56 C70 50 74 42 74 34 C90 50 98 70 92 86 C88 100 76 108 60 108 Z"/><path fill="${i===7?'#5F7D00':dark}" opacity="${i===7?.9:.75}" d="M60 104 C50 104 45 96 47 88 C49 80 56 76 58 68 C66 76 72 84 70 94 C69 100 65 104 60 104 Z"/></g>`;
  return `<svg class="rbadge" width="${size}" height="${size}" viewBox="-4 -4 128 128" aria-hidden="true"><defs><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="${id}g"><stop offset="0" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>${g}</svg>`;
}
function rankInfo(){
  const L = levelInfo(), fmt = n => n.toLocaleString('fr-FR');
  const card = (r, i) => { const end = RANKS[i+1]?.[1], cur = i === L.i, locked = L.xp < r[1];
    return `<div class="rk ${cur?'cur':''} ${locked?'locked':''}" style="--rc:${r[2]}">${rankBadge(i, 74)}<b>${r[0]}</b><span>${fmt(r[1])}${end ? ' – ' + fmt(end - 1) : ' +'} XP</span><i class="rk-bars">${end ? '<u></u><u></u><u></u>' : '<u class="full"></u>'}</i>${cur ? '<em>Ton rang</em>' : ''}</div>`; };
  openSheet('Les rangs VOW', `<div class="rinfo">
    <p class="muted">Chaque habitude tenue, chaque minute de focus et chaque envie vaincue te rapportent des XP. Plus tu tiens tes vœux, plus ta flamme grandit.</p>
    <div class="rk-me" style="--rc:${L.color}">${rankBadge(L.i, 56)}<div style="flex:1;min-width:0"><div class="row between"><b>${L.name}</b><span class="muted small num">${fmt(L.xp)} XP</span></div>
      <div class="bar" style="margin:8px 0 6px;height:6px"><i style="width:${L.pct}%;background:var(--rc)"></i></div>
      <div class="muted small">${L.nextName ? `${fmt(L.toNext)} XP avant ${L.nextName}` : 'Rang maximum atteint. Respect.'}</div></div></div>
    <div class="rk-grid">${RANKS.map(card).join('')}</div>
    <div class="rk-stages">${RANK_STAGES.map(t => `<span>${t}</span>`).join('')}</div>
    <div class="rk-cols">
      <div class="rk-box"><h4>3 niveaux par rang</h4><div class="rk-tiers">${ROMAN.map((t, k) => `<div><i class="rk-bars" style="--rc:${RANKS[3][2]}">${[0,1,2].map(n => `<u class="${n<=k?'on':''}"></u>`).join('')}</i><b>Brasier ${t}</b><small>${['Tu entres dans le rang','Tu progresses','Prêt à monter'][k]}</small></div>`).join('')}</div>
        <p class="muted small">Chaque rang se divise en I, II et III. Le dernier rang, Vœu éternel, est unique.</p></div>
      <div class="rk-box"><h4>Comment gagner des XP</h4><div class="rk-rules">${XP_RULES.map(([l, p, c]) => `<div><span>${l}<small>${c}</small></span><b>+${p}</b></div>`).join('')}</div>
        <p class="muted small">Pour que ce soit juste entre tous : seules les actions faites <b>le jour même</b> comptent, et une journée rapporte au maximum <b>${XP_DAY_MAX} XP</b>. Les points sont calculés par le serveur.</p></div>
    </div></div>`);
  $('#modal').classList.add('wide');
}

function journalStreak(){ const set = new Set(S.journal.map(j=>j.entry_date)); let d = localDate(); if(!set.has(d)) d = addDays(d,-1); let n=0; while(set.has(d)){ n++; d = addDays(d,-1); } return n; }
function badges(){
  const maxStreak = Math.max(0, ...S.habits.map(h => bestStreak(h.id)));
  const totalFocus = S.focus.reduce((a,f)=>a+f.minutes,0), L = levelInfo().lvl, today = localDate();
  const perfect = [...Array(30)].some((_,i)=>completionRate(addDays(today,-i))===1);
  return [
    ['target','Premier objectif','#FF9F0A', S.goals.length>0],
    ['trophy','Objectif atteint','#FFD60A', S.goals.some(g=>g.status==='done')],
    ['flame','Série de 7 jours','#FF453A', maxStreak>=7],
    ['zap','Série de 30 jours','#FF375F', maxStreak>=30],
    ['star','Journée parfaite','#30D158', perfect],
    ['book','10 entrées journal','#BF5AF2', S.journal.length>=10],
    ['timer','10 h de focus','#40C8E0', totalFocus>=600],
    ['today','50 tâches faites','#0A84FF', S.tasks.filter(t=>t.done).length>=50],
    ['compass','Roue de la vie','#5E5CE6', Object.keys(S.profile.life_wheel||{}).length>0],
    ['rocket','Rang Braise','#AC8E68', L>=4],
    ['graduation','Cours terminé','#FF375F', S.courses.some(c=>{ const ls = S.lessons.filter(l=>l.course_id===c.id && !l.optional); return ls.length && ls.every(l=>l.done); })],
    ['award','Certification obtenue','#FFD60A', S.programs.some(p=>p.status==='done')],
  ];
}

