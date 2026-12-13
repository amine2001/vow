const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
let FR = false;
const L = (en, fr) => FR ? fr : en;
const tx = a => FR ? a[1] : a[0];
const fmt = n => Math.round(n).toLocaleString(FR ? 'fr-FR' : 'en-US');
const pc = n => n + (FR ? ' %' : '%');
const hr = h => { const H = Math.floor(h), m = Math.round((h - H) * 60), mm = m ? String(m).padStart(2, '0') : '';
  return FR ? `${H}h${mm}` : `${H % 12 || 12}${mm ? ':' + mm : ''}${H < 12 ? 'am' : 'pm'}`; };
$('#yr').textContent = new Date().getFullYear();

/* nav edge */
const top_ = $('#top');
addEventListener('scroll', () => top_.classList.toggle('edge', scrollY > 8), { passive:true });

/* segmented controls: sliding thumb by transform only */
function segSet(seg, idx){
  seg.querySelector('.thumb').style.transform = `translateX(${idx * 100}%)`;
}

/* ---------- Ranks (same thresholds and badge drawing as the app) ---------- */
const RANKS = [
  ['Étincelle', 0, '#9AA0A6', 'Spark'], ['Braise', 300, '#D0844F', 'Ember'], ['Flamme', 900, '#C9D3DE', 'Flame'], ['Brasier', 2000, '#EDB23A', 'Blaze'],
  ['Foyer', 4000, '#2EC4B0', 'Hearth'], ['Phénix', 7000, '#8E6CF2', 'Phoenix'], ['Soleil', 12000, '#F26A4B', 'Sun'], ['Vœu éternel', 20000, '#C6F432', 'Eternal Vow'],
];
const rname = i => L(RANKS[i][3], RANKS[i][0]);
const ROMAN = ['I', 'II', 'III'];
function rankOf(x){
  x = Math.max(0, +x || 0);
  let i = RANKS.length - 1; while(i > 0 && x < RANKS[i][1]) i--;
  const [, start, color] = RANKS[i], name = rname(i);
  if(i === RANKS.length - 1) return { i, name, color, pct:100, toNext:0, nextName:null };
  const end = RANKS[i+1][1], span = (end - start) / 3, tier = Math.min(2, Math.floor((x - start) / span));
  const tStart = Math.round(start + span*tier), tEnd = tier < 2 ? Math.round(start + span*(tier+1)) : end;
  return { i, name:`${name} ${ROMAN[tier]}`, color, pct:Math.round((x - tStart) / (tEnd - tStart) * 100), toNext:tEnd - x,
    nextName: tier < 2 ? `${name} ${ROMAN[tier+1]}` : `${rname(i+1)}${i+1 < RANKS.length-1 ? ' I' : ''}` };
}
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
  return `<svg width="${size}" height="${size}" viewBox="-4 -4 128 128" aria-hidden="true"><defs><linearGradient id="${id}f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="${c}"/></linearGradient><radialGradient id="${id}g"><stop offset="0" stop-color="${c}" stop-opacity=".35"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>${g}</svg>`;
}

/* ---------- Hero demo: today + leaderboard ---------- */
const VOWS = [
  { t:['Meditate 10 min', 'Méditer 10 min'], m:['Habit · 20-day streak', 'Habitude · 20 j de suite'], xp:10 },
  { t:['Deep work', 'Deep work'], m:['9:30 – 11:00am · 1h30', '09:30 – 11:00 · 1 h 30'], xp:15 },
  { t:['Workout', 'Séance sport'], m:['6 – 7pm · 1h', '18:00 – 19:00 · 1 h'], xp:15 },
  { t:['Read 20 pages', 'Lire 20 pages'], m:['Habit · 6-day streak', 'Habitude · 6 j de suite'], xp:10 },
];
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const done = VOWS.map(() => false);
const M = [
  { n:'Lina', k:21, t:23, xp:470, tot:3400 },
  { n:'Yanis', k:18, t:23, xp:520, tot:2650 },
  { n:'Inès', k:13, t:17, xp:380, tot:1500 },
  { n:'Sami', me:true, k:8, t:11, xp:300, tot:655 },
  { n:'Karim', k:11, t:21, xp:740, tot:6900 },
];
const me = M.find(m => m.me);
const base = { k:me.k, t:me.t, xp:me.xp, tot:me.tot };
let lbKey = 'reg';
const list = $('#lbList');
M.forEach(m => {
  const li = document.createElement('li');
  li.className = 'row' + (m.me ? ' me' : '');
  li.innerHTML = `<span class="pos num"></span><span class="av">${m.n[0]}</span><span class="nm"><b></b><small class="num"></small></span><span class="sc num"><b></b><small></small></span>`;
  m.el = li; list.appendChild(li);
});
const ratio = m => m.k / m.t;
const ordEN = n => n + ({ 1:'st', 2:'nd', 3:'rd' }[n] || 'th');
function renderLB(animate){
  const sorted = [...M].sort((a, b) => lbKey === 'reg' ? ratio(b) - ratio(a) : b.xp - a.xp);
  const first = new Map(M.map(m => [m, m.el.getBoundingClientRect().top]));
  sorted.forEach((m, p) => {
    list.appendChild(m.el);
    m.el.querySelector('.pos').textContent = p + 1;
    m.el.querySelector('.nm b').innerHTML = m.n + (m.me ? ` <em>${L('(you)', '(toi)')}</em>` : '');
    m.el.querySelector('.nm small').textContent = `${rankOf(m.tot).name} · ${m.k}/${m.t}`;
    m.el.querySelector('.sc b').textContent = lbKey === 'reg' ? pc(Math.round(ratio(m) * 100)) : fmt(m.xp);
    m.el.querySelector('.sc small').textContent = lbKey === 'reg' ? `${m.k}/${m.t}` : 'XP';
  });
  if(animate && !RM){
    M.forEach(m => {
      const d = first.get(m) - m.el.getBoundingClientRect().top;
      if(!d) return;
      m.el.style.transition = 'none';
      m.el.style.transform = `translateY(${d}px)`;
      m.el.offsetHeight;
      m.el.style.transition = 'transform 300ms var(--ease-io)';
      m.el.style.transform = '';
    });
  }
  const pos = sorted.indexOf(me) + 1;
  const foot = $('#lbFoot');
  if(lbKey === 'xp') foot.innerHTML = L(`In XP, <strong>Karim leads</strong>: he maxed out Monday and Tuesday, 250 XP a day. Switch to Consistency: he's last.`,
    `En XP, <strong>Karim mène</strong> : il a fait le plein lundi et mardi, 250 XP par jour. Passe en Régularité : il est dernier.`);
  else if(pos === 1) foot.innerHTML = L(`Your position: <strong>1st</strong>.`, `Ta position : <strong>1<sup>er</sup></strong>.`);
  else {
    const ahead = sorted[pos - 2], all = done.every(Boolean);
    foot.innerHTML = FR
      ? `Ta position : <strong>${pos}<sup>e</sup></strong> sur ${M.length}. ` + (all ? `Journée tenue. Pour dépasser ${ahead.n}, il faudra une semaine sans faute.` : `Coche tes vœux du jour pour dépasser ${ahead.n}.`)
      : `Your position: <strong>${ordEN(pos)}</strong> of ${M.length}. ` + (all ? `Day kept. To pass ${ahead.n}, you'll need a perfect week.` : `Check off today's vows to pass ${ahead.n}.`);
  }
}
$$('#lbSeg button').forEach((b, i) => b.addEventListener('click', () => {
  lbKey = b.dataset.k;
  $$('#lbSeg button').forEach(x => x.setAttribute('aria-pressed', x === b));
  segSet($('#lbSeg'), i);
  renderLB(true);
}));

const vowsEl = $('#vows');
function renderVows(){
  vowsEl.innerHTML = VOWS.map((v, i) => `<li class="vow${done[i] ? ' done' : ''}" data-i="${i}"><button type="button" class="ck" aria-pressed="${done[i]}" aria-label="${L(`Mark “${tx(v.t)}” as done`, `Marquer « ${tx(v.t)} » comme fait`)}">${CHECK}</button><span class="t"><b>${tx(v.t)}</b><small class="num">${tx(v.m)}</small></span><span class="xp num">+${v.xp} XP</span></li>`).join('');
}
const subTxt = () => { const n = done.filter(Boolean).length; return L(`Wednesday · ${n} of 4 done`, `Mercredi · ${n} sur 4 faits`); };

let popTimer;
function popXP(xp){
  const p = $('#xpPop');
  clearTimeout(popTimer);
  p.textContent = `+${xp} XP`;
  p.classList.remove('go', 'fade'); p.offsetHeight;
  p.classList.add('go');
  popTimer = setTimeout(() => p.classList.add('fade'), 650);
}
function bump(){
  me.el.classList.add('bump');
  setTimeout(() => me.el.classList.remove('bump'), 900);
}
function nowText(i){
  $('#nowTitle').textContent = i === -1 ? L('Day kept.', 'Journée tenue.') : tx(VOWS[i].t);
  $('#nowMeta').textContent = i === -1 ? L('4 of 4 · all your vows for today are done', '4 sur 4 · tous tes vœux du jour sont faits') : tx(VOWS[i].m);
}
let nowIdx = -2;
function renderNow(){
  const i = done.indexOf(false);
  if(i === nowIdx) return;
  const first = nowIdx === -2; nowIdx = i;
  const apply = () => {
    nowText(i);
    const hadFocus = document.activeElement === $('#doneBtn');
    $('#doneBtn').hidden = i === -1;
    $('#resetBtn').hidden = i !== -1;
    if(hadFocus && i === -1) $('#resetBtn').focus();
  };
  if(first || RM){ apply(); return; }
  const s = $('#nowSwap');
  s.classList.add('out');
  setTimeout(() => { apply(); s.classList.remove('out'); }, 200);
}
function setVow(i, val){
  if(done[i] === val) return;
  done[i] = val;
  const li = vowsEl.children[i];
  li.classList.toggle('done', val);
  li.querySelector('.ck').setAttribute('aria-pressed', val);
  const s = val ? 1 : -1;
  me.k += s; me.t += s; me.xp += s * VOWS[i].xp; me.tot += s * VOWS[i].xp;
  if(val){ popXP(VOWS[i].xp); bump(); }
  $('#todaySub').textContent = subTxt();
  $('#todayMeter').style.transform = `scaleX(${done.filter(Boolean).length / 4})`;
  renderNow();
  renderLB(true);
}
vowsEl.addEventListener('click', e => {
  const li = e.target.closest('.vow'); if(!li) return;
  const i = +li.dataset.i;
  setVow(i, !done[i]);
});
$('#doneBtn').addEventListener('click', () => { const i = done.indexOf(false); if(i > -1) setVow(i, true); });
$('#resetBtn').addEventListener('click', () => {
  done.fill(false); Object.assign(me, base);
  $$('.vow').forEach(li => { li.classList.remove('done'); li.querySelector('.ck').setAttribute('aria-pressed', 'false'); });
  $('#todaySub').textContent = subTxt();
  $('#todayMeter').style.transform = 'scaleX(0)';
  renderNow(); renderLB(true);
  $('#doneBtn').focus();
});

/* ---------- Regularity vs volume ---------- */
const KARIM = [250,250,250,250,250,0,0,0,180,0,0,0,0,250,0,0,0,0,0,0,120,0,0,0,0,0,90,0];
const INES  = [60,75,55,80,65,0,70,60,85,55,70,65,0,60,75,80,55,70,65,0,75,60,70,65,55,80,70,60];
const duel = $('#duel');
function member(name, desc, data, winReg){
  const kept = data.filter(Boolean).length, xp = data.reduce((a, b) => a + b, 0), reg = Math.round(kept / data.length * 100);
  const el = document.createElement('div');
  el.className = 'who' + (winReg ? ' win-reg' : '');
  el.innerHTML = `<div class="id"><b>${name}</b><span>${desc}</span></div>
    <div class="cols" role="img" aria-label="${L(`${name}: ${kept} days kept out of 28, ${fmt(xp)} XP in total.`, `${name} : ${kept} jours tenus sur 28, ${fmt(xp)} XP au total.`)}">
      <div class="cap" aria-hidden="true"><span>${L('250 XP / day max', '250 XP / jour max')}</span></div>
      ${data.map((v, d) => `<i class="${v ? '' : 'miss'}" style="height:${v ? Math.max(6, v / 250 * 100) : 0}%;transition-delay:${RM ? 0 : Math.round(d * 18 + (d % 3) * 6)}ms"></i>`).join('')}
    </div>
    <div class="res num"><div><span>${L('Total XP', 'XP total')}</span><b>${fmt(xp)}</b></div><div class="reg"><span>${L('Consistency', 'Régularité')}</span><b>${pc(reg)}</b></div></div>`;
  duel.appendChild(el);
}
function renderDuel(){
  $$('#duel .who').forEach(el => el.remove());
  member('Adam', L('All of it, right now', 'Tout, tout de suite'), KARIM, false);
  member('Nora', L('A little, every day', 'Un peu, chaque jour'), INES, true);
}
const io = new IntersectionObserver(es => es.forEach(e => {
  if(!e.isIntersecting) return;
  e.target.classList.remove('pre'); io.unobserve(e.target);
}), { threshold:.35 });
io.observe(duel);

/* ---------- The day 20h → 20h ---------- */
const H0 = 20, pct = h => ((h - H0 + 24) % 24) / 24 * 100;
const SLOTS = [
  [20, 22, ['Study', 'Révisions']], [23, 7, ['Sleep', 'Sommeil'], 'sleep'], [7, 8, ['Workout', 'Sport']],
  [9, 12, ['Deep work', 'Deep work']], [14, 18, ['Work', 'Travail']], [18.5, 19.5, ['Reading', 'Lecture']],
];
function renderLane(){
  $('#hours').innerHTML = Array.from({ length:13 }, (_, k) => `<span style="left:${k * 2 / 24 * 100}%">${hr((H0 + k * 2) % 24)}</span>`).join('');
  $('#lane').innerHTML = SLOTS.map(([a, b, n, c], k) => {
    const l = pct(a), w = (pct(b) || 100) - l, short = ((b - a + 24) % 24) <= 1;
    const t = `${hr(a)} – ${hr(b)}` + (c ? L(' · one slot', ' · un seul créneau') : '');
    return short
      ? `<div class="slot short" style="left:calc(${l}% + 2px);width:calc(${w}% - 4px);transition-delay:${k * 90}ms"></div><div class="slot-lbl" style="left:calc(${l}% + 2px)">${tx(n)}<small>${t}</small></div>`
      : `<div class="slot ${c || ''}" style="left:calc(${l}% + 2px);width:calc(${w}% - 4px);transition-delay:${k * 90}ms"><b>${tx(n)}</b><span>${t}</span></div>`;
  }).join('') + `<div class="midnight" style="left:${pct(0)}%"><span>${L('midnight', 'minuit')}</span></div><div class="nowline" id="nowline"><span id="nowlbl"></span></div>`;
  tick();
}
function tick(){
  const d = new Date(), h = d.getHours() + d.getMinutes() / 60;
  const hh = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  $('#nowline').style.left = pct(h) + '%';
  $('#nowlbl').textContent = L('Now · ', 'Maintenant · ') + hh;
  let left = (20 - h + 24) % 24; if(left === 0) left = 24;
  const lh = Math.floor(left), lm = Math.round((left - lh) * 60), dur = `${lh ? lh + ' h ' : ''}${String(lm).padStart(lh ? 2 : 1, '0')} min`;
  $('#clock span').innerHTML = L(`Your VOW day ends in <b>${dur}</b>, at 8pm.`, `Ta journée VOW se termine dans <b>${dur}</b>, à 20h.`);
}
setInterval(tick, 30000);
const io2 = new IntersectionObserver(es => es.forEach(e => {
  if(!e.isIntersecting) return;
  e.target.classList.remove('pre'); io2.unobserve(e.target);
}), { threshold:.4 });
io2.observe($('#track'));

/* ---------- App tour ---------- */
const TOUR = [
  [['Today', 'Aujourd\'hui'], 'app-today', ['Your day at a glance: what to do now, your vows from morning to night, and the members\' leaderboard.', 'Ta journée en un coup d\'œil : ce qu\'il faut faire maintenant, tes vœux du matin au soir, et le classement des membres.']],
  [['Planning', 'Planning'], 'app-planning', ['The week in slots, from 8pm the night before to 8pm. Each day\'s free hours, and what overflows in red.', 'La semaine en créneaux, de 20h la veille à 20h. Les heures disponibles de chaque jour, et ce qui déborde en rouge.']],
  [['Goals', 'Objectifs'], 'app-goals', ['Each goal broken into steps, with the next action always in sight.', 'Chaque objectif découpé en étapes, avec la prochaine action toujours visible.']],
  [['Habits', 'Habitudes'], 'app-habits', ['Your habit streaks, day after day. Shown here in light theme: the app follows your device\'s theme.', 'Tes séries d\'habitudes, jour après jour. Ici en thème clair : l\'app suit le thème de ton appareil.']],
  [['Discipline', 'Discipline'], 'app-discipline', ['The day counter, the urges you\'ve beaten, and an emergency mode to hold on ten more minutes.', 'Le compteur de jours, les envies vaincues, et un mode urgence pour tenir dix minutes de plus.']],
  [['AI coach', 'Coach IA'], 'app-coach', ['The coach reads your planning, habits and goals, then acts: finding a slot, breaking down a goal, rescheduling.', 'Le coach lit ton planning, tes habitudes et tes objectifs, puis agit : trouver un créneau, découper un objectif, replanifier.']],
  [['Ranks', 'Rangs'], 'app-ranks', ['Your rank, your tier, and what\'s left before the next one.', 'Ton rang, ton palier, et ce qu\'il te reste avant le suivant.']],
];
const tabs = $('#tabs'), stage = $('#stage');
tabs.insertAdjacentHTML('beforeend', TOUR.map((t, i) => `<button type="button" role="tab" id="tab${i}" aria-selected="${i === 0}" aria-pressed="${i === 0}" aria-controls="stage" tabindex="${i ? -1 : 0}"></button>`).join(''));
stage.innerHTML = TOUR.map((t, i) => `<img src="landing/img/${t[1]}.jpg" width="2880" height="1800" alt="" class="${i ? '' : 'on'}" ${i ? 'loading="lazy"' : ''} />`).join('');
function renderTour(){
  $$('#tabs [role=tab]').forEach((b, i) => b.textContent = tx(TOUR[i][0]));
  $$('#stage img').forEach((im, i) => im.alt = L(`Screenshot of VOW's ${tx(TOUR[i][0])} screen`, `Capture de l'écran ${tx(TOUR[i][0])} de VOW`));
  showTab(cur);
}
let cur = 0;
function showTab(i, focus){
  cur = (i + TOUR.length) % TOUR.length;
  $$('#tabs [role=tab]').forEach((b, k) => { b.setAttribute('aria-selected', k === cur); b.setAttribute('aria-pressed', k === cur); b.tabIndex = k === cur ? 0 : -1; });
  segSet(tabs, cur);
  $$('#stage img').forEach((im, k) => im.classList.toggle('on', k === cur));
  stage.setAttribute('aria-labelledby', 'tab' + cur);
  if(innerWidth <= 700) stage.scrollLeft = Math.round(1000 * 443 / 2420) + 1;
  $('#tourCap').textContent = tx(TOUR[cur][2]);
  $('#tourNote').textContent = L('Real screenshot · ', 'Capture réelle · ') + tx(TOUR[cur][0]);
  const b = $$('#tabs [role=tab]')[cur];
  if(focus) b.focus();
  const w = $('.tabs-wrap');
  if(w.scrollWidth > w.clientWidth) w.scrollTo({ left: b.offsetLeft - w.clientWidth / 2 + b.offsetWidth / 2, behavior: RM ? 'auto' : 'smooth' });
}
tabs.addEventListener('click', e => { const b = e.target.closest('[role=tab]'); if(b) showTab(+b.id.slice(3)); });
tabs.addEventListener('keydown', e => {
  const k = { ArrowRight:1, ArrowLeft:-1 }[e.key];
  if(k){ e.preventDefault(); showTab(cur + k, true); }
  if(e.key === 'Home'){ e.preventDefault(); showTab(0, true); }
  if(e.key === 'End'){ e.preventDefault(); showTab(TOUR.length - 1, true); }
});

/* ---------- Ranks: ladder + simulator ---------- */
function renderLadder(){
  $('#ladder').innerHTML = RANKS.map((r, i) => `<li><button type="button" data-i="${i}" aria-label="${L(`${rname(i)}, from ${fmt(r[1])} XP. Set the simulator to this rank.`, `${rname(i)}, à partir de ${fmt(r[1])} XP. Régler le simulateur sur ce rang.`)}">${rankBadge(i, 56)}<b>${rname(i)}</b><span class="num">${fmt(r[1])} XP</span></button></li>`).join('');
}
const xpd = $('#xpd'), days = $('#days');
function sim(){
  const d = +xpd.value, n = +days.value, x = d * n, r = rankOf(x);
  $('#xpdO').textContent = d;
  $('#daysO').textContent = n + (n > 1 ? L(' days', ' jours') : L(' day', ' jour'));
  [xpd, days].forEach(el => el.style.setProperty('--p', (el.value - el.min) / (el.max - el.min) * 100 + '%'));
  $('#simBadge').innerHTML = rankBadge(r.i, 76);
  $('#simName').textContent = r.name;
  $('#simName').style.color = r.color;
  const dl = Math.ceil(r.toNext / d);
  $('#simMeta').textContent = r.nextName
    ? L(`${fmt(x)} XP · ${fmt(r.toNext)} XP to go, about ${dl} ${dl > 1 ? 'days' : 'day'}, until ${r.nextName}`, `${fmt(x)} XP · encore ${fmt(r.toNext)} XP, soit ${dl} j, avant ${r.nextName}`)
    : L(`${fmt(x)} XP · top rank`, `${fmt(x)} XP · rang maximum`);
  $('#simBar').style.transform = `scaleX(${r.pct / 100})`;
  $$('#ladder button').forEach((b, k) => { b.classList.toggle('reached', k <= r.i); b.classList.toggle('cur', k === r.i); });
}
xpd.addEventListener('input', sim); days.addEventListener('input', sim);
$('#ladder').addEventListener('click', e => {
  const b = e.target.closest('button'); if(!b) return;
  const need = RANKS[+b.dataset.i][1], d = +xpd.value;
  days.value = Math.min(365, Math.max(1, Math.ceil(need / d))); sim();
});

/* ---------- Join dialog: sign in here (same Supabase session as the app), then open /vow ---------- */
const join = $('#join'), jmsg = $('#jmsg');
let sbP = null;
const sbLoad = () => sbP ||= new Promise((ok, ko) => {
  const s = document.createElement('script');
  s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.0/dist/umd/supabase.js';
  s.integrity = 'sha384-52qrr4g2otI6DO3GY9aVkrMvpcIQmZsUFXzMF3SqV/x7cWDxfdXmNBaNj1lio1MV'; s.crossOrigin = 'anonymous';
  s.onload = () => ok(supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY));
  s.onerror = () => { sbP = null; s.remove(); ko(); };
  document.head.append(s);
});
function say(msg, err = true, field){
  jmsg.textContent = msg; jmsg.classList.toggle('err', err);
  if(field){ field.setAttribute('aria-invalid', 'true'); field.focus(); field.addEventListener('input', () => field.removeAttribute('aria-invalid'), { once:true }); }
}
$$('.join-open').forEach(b => b.addEventListener('click', () => { say(''); join.showModal(); sbLoad().catch(() => {}); }));
$('#jx').addEventListener('click', () => join.close());
join.addEventListener('click', e => { const r = join.getBoundingClientRect();
  if(e.target === join && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) join.close(); });
$('#jg').addEventListener('click', () => say(L('Google sign-in is coming soon. Use your email for now.', 'La connexion avec Google arrive bientôt. Utilise ton e-mail pour l\'instant.'), false));
$('#jform').addEventListener('submit', async e => {
  e.preventDefault();
  const em = $('#je'), pw = $('#jp'), go = $('#jgo'), email = em.value.trim();
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return say(L('Enter a valid email address.', 'Entre une adresse e-mail valide.'), true, em);
  if(!pw.value) return say(L('Enter your password.', 'Entre ton mot de passe.'), true, pw);
  go.disabled = true; say(L('Signing in…', 'Connexion…'), false);
  try {
    const { error } = await (await sbLoad()).auth.signInWithPassword({ email, password:pw.value });
    if(!error) return location.assign('/vow');
    say(error.code === 'invalid_credentials' || error.message === 'Invalid login credentials' ? L('Wrong email or password.', 'E-mail ou mot de passe incorrect.')
      : error.code === 'email_not_confirmed' || error.message === 'Email not confirmed' ? L('Your account is not confirmed yet. Open VOW and sign in to get a new code.', 'Ton compte n\'est pas encore confirmé. Ouvre VOW et connecte-toi pour recevoir un nouveau code.')
      : L('Sign-in failed. Try again in a moment.', 'Connexion impossible. Réessaie dans un instant.'));
  } catch { say(L('Network problem. Check your connection and try again.', 'Problème de réseau. Vérifie ta connexion et réessaie.')); }
  go.disabled = false;
});

/* ---------- Language: English in the markup, French in data-fr attributes ---------- */
const ORIG = new Map();
const orig = (el, k, v) => { const o = ORIG.get(el) || {}; if(!(k in o)) o[k] = v; ORIG.set(el, o); return o[k]; };
function setLang(l){
  FR = l === 'fr';
  document.documentElement.lang = l;
  try { localStorage.setItem('vow-lang', l); } catch {}
  $$('.lang button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === l));
  $$('[data-fr]').forEach(el => { const en = orig(el, 'html', el.innerHTML); el.innerHTML = FR ? el.dataset.fr : en; });
  for(const a of ['alt', 'aria-label', 'content'])
    $$(`[data-fr-${a}]`).forEach(el => { const en = orig(el, a, el.getAttribute(a)); el.setAttribute(a, FR ? el.getAttribute('data-fr-' + a) : en); });
  renderVows();
  $('#todaySub').textContent = subTxt();
  nowText(done.indexOf(false));
  renderLB(false);
  renderDuel();
  renderLane();
  renderTour();
  renderLadder(); sim();
}
$$('.lang button').forEach(b => b.addEventListener('click', () => setLang(b.dataset.l)));
let saved = new URLSearchParams(location.search).get('lang'); try { saved ||= localStorage.getItem('vow-lang'); } catch {}
setLang(saved === 'fr' ? 'fr' : 'en');
renderNow();
