/* ---------- Argent ---------- */
const MCATS_EXP = [['Alimentation','cart'],['Restaurants & café','coffee'],['Transport','car'],['Logement','home'],['Factures','receipt'],['Santé','heart'],['Shopping','bag'],['Loisirs','music'],['Abonnements','repeat'],['Éducation','graduation'],['Famille','users'],['Autres','more']];
const MCATS_INC = [['Salaire','briefcase'],['Freelance','code'],['Autre revenu','trendUp']];
const mIcon = c => ([...MCATS_EXP, ...MCATS_INC].find(x => x[0]===c) || [0,'wallet'])[1];
const MONEY_KW = [
  [/salaire|paie|paye|salary/i,'Salaire','income'], [/freelance|client|mission|projet pay/i,'Freelance','income'], [/remboursement re[cç]u|cadeau re[cç]u|prime|bonus/i,'Autre revenu','income'],
  [/caf[eé]|resto|restaurant|pizza|tacos|burger|snack|mcdo|kfc|sandwich|th[eé]\b|glace/i,'Restaurants & café','expense'],
  [/courses|march[eé]|supermarch|carrefour|marjane|bim|acima|pain|l[eé]gumes|fruits|viande|lait|epicerie|épicerie|hanout/i,'Alimentation','expense'],
  [/taxi|tram|bus|essence|carburant|gasoil|train|oncf|uber|careem|indrive|heetch|parking|p[eé]age|vignette/i,'Transport','expense'],
  [/loyer|rent|syndic|logement/i,'Logement','expense'],
  [/facture|[eé]lectricit|lydec|redal|amendis|\beau\b|internet|wifi|fibre|t[eé]l[eé]phone|inwi|orange|iam|maroc telecom|recharge|gaz|butane/i,'Factures','expense'],
  [/pharmacie|m[eé]decin|docteur|dentiste|analyse|clinique|m[eé]dicament/i,'Santé','expense'],
  [/netflix|spotify|youtube|abonnement|chatgpt|claude|coursera|icloud|google one|prime video|shahid|gym|salle de sport|fitness/i,'Abonnements','expense'],
  [/cours|livre|formation|udemy|[eé]cole|universit|fournitures/i,'Éducation','expense'],
  [/v[eê]tement|chaussure|shopping|amazon|jumia|zara|h&m|decathlon|aliexpress|temu/i,'Shopping','expense'],
  [/cin[eé]|sortie|jeu|playstation|concert|voyage|vacances|plage/i,'Loisirs','expense'],
  [/famille|maman|papa|parents|enfant|cadeau/i,'Famille','expense']
];
function guessMoneyCat(note){ const k = MONEY_KW.find(([rx]) => rx.test(note||'')); return k ? { cat:k[1], type:k[2] } : { cat:null, type:null }; }
const currency = () => S.profile.settings?.currency || 'DH';
const fmtMoney = n => `${(Math.round((+n||0)*100)/100).toLocaleString('fr-FR',{ maximumFractionDigits:2 })} ${currency()}`;
const daysInMonth = ym => { const [y,m] = ym.split('-').map(Number); return new Date(y, m, 0).getDate(); };
let mMonth = localDate().slice(0,7), mType = 'expense';
function monthStats(ym){
  const tx = S.money.filter(t => t.tx_date.slice(0,7)===ym);
  const spent = tx.filter(t => t.type==='expense').reduce((a,t) => a+(+t.amount), 0);
  const income = tx.filter(t => t.type==='income').reduce((a,t) => a+(+t.amount), 0);
  const byCat = {}; tx.filter(t => t.type==='expense').forEach(t => byCat[t.category] = (byCat[t.category]||0) + (+t.amount));
  const budgets = S.profile.settings?.budgets || {}, budgetTotal = Object.values(budgets).reduce((a,v) => a+(+v||0), 0);
  const budgetedSpent = Object.keys(budgets).reduce((a,c) => a+(byCat[c]||0), 0);
  return { tx, spent, income, byCat, budgets, budgetTotal, budgetedSpent, left: income ? income - spent : budgetTotal ? budgetTotal - budgetedSpent : -spent, saved: income - spent };
}
async function ensureRecurring(){
  const today = localDate(), ym = today.slice(0,7), day = +today.slice(8), dim = daysInMonth(ym), rows = [];
  for(const r of S.recurring.filter(r => r.active)){
    const dd = Math.min(r.day_of_month, dim);
    if(dd > day) continue;
    if(S.money.some(t => t.recurring_id===r.id && t.tx_date.slice(0,7)===ym)) continue;
    rows.push({ tx_date:`${ym}-${String(dd).padStart(2,'0')}`, amount:r.amount, type:r.type, category:r.category, note:r.name, recurring_id:r.id });
  }
  if(!rows.length) return 0;
  S.money.unshift(...await q(sb.from('money_tx').insert(rows).select()));
  S.money.sort((a,b) => b.tx_date.localeCompare(a.tx_date) || String(b.created_at).localeCompare(String(a.created_at)));
  return rows.length;
}
/* Daily allowance: (expected income − fixed charges − savings target − variable spending) spread over the days left */
function dailyBudget(ym){
  const today = localDate(), st = monthStats(ym), dim = daysInMonth(ym), day = +today.slice(8);
  const recInc = S.recurring.filter(r => r.active && r.type==='income'), recExp = S.recurring.filter(r => r.active && r.type==='expense');
  const pendingInc = recInc.filter(r => !st.tx.some(t => t.recurring_id===r.id)).reduce((a,r) => a+(+r.amount), 0);
  const pendingExp = recExp.filter(r => !st.tx.some(t => t.recurring_id===r.id)).reduce((a,r) => a+(+r.amount), 0);
  const fixedSpent = st.tx.filter(t => t.type==='expense' && t.recurring_id).reduce((a,t) => a+(+t.amount), 0);
  const income = st.income + pendingInc, fixed = fixedSpent + pendingExp, save = +(S.profile.settings?.savings_target) || 0;
  const variable = st.spent - fixedSpent;
  const todaySpent = st.tx.filter(t => t.type==='expense' && !t.recurring_id && t.tx_date===today).reduce((a,t) => a+(+t.amount), 0);
  const available = income - fixed - save - variable, daysLeft = dim - day + 1;
  const perDay = (available + todaySpent) / daysLeft;
  return { income, fixed, save, variable, available, daysLeft, perDay, leftToday: perDay - todaySpent, todaySpent, st };
}
/* Savings: amount already saved (entered once) + what was left over in each finished month since then */
function savingsInfo(){
  const s = S.profile.settings || {}; if(s.savings_base == null || s.savings_base === '') return null;
  const monthStart = localDate().slice(0,7) + '-01', from = s.savings_base_date || monthStart;
  const since = S.money.filter(t => t.tx_date > from && t.tx_date < monthStart).reduce((a,t) => a + (t.type==='income' ? +t.amount : -t.amount), 0);
  return { base:+s.savings_base, date:from, since, total:+s.savings_base + since };
}
function savingsForm(){
  const sv = savingsInfo();
  openModal('Épargne actuelle', `<p class="muted small" style="margin-top:14px">Combien as-tu déjà de côté aujourd'hui (compte épargne, cash mis de côté…) ? Ensuite, VOW ajoute chaque mois ce qui te reste à la fin du mois.</p>
    <label class="f">Montant épargné aujourd'hui (${esc(currency())})</label><input name="base" inputmode="decimal" required value="${sv ? Math.round(sv.total*100)/100 : ''}" placeholder="Ex : 10000">
    ${sv ? `<div class="footnote" style="padding:10px 2px 0">Départ : ${fmtMoney(sv.base)} le ${fmtDate(sv.date)} · ${sv.since>=0?'+':'−'}${fmtMoney(Math.abs(sv.since))} depuis. Enregistrer remet le compteur au montant saisi, à la date d'aujourd'hui.</div>
    <div style="margin-top:18px"><button type="button" class="btn red" id="svDel" style="width:100%">${ic('trash',16)}Ne plus suivre l'épargne</button></div>` : ''}`,
    async f => {
      const v = +String(f.base||'').replace(/\s/g,'').replace(',','.'); if(!(v >= 0) || f.base==='') throw new Error('Montant invalide');
      const settings = { ...(S.profile.settings||{}), savings_base:v, savings_base_date:localDate() };
      const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); S.profile = { ...S.profile, ...d }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; toast('Épargne enregistrée');
    });
  if(sv) $('#svDel').onclick = async () => { const settings = { ...(S.profile.settings||{}) }; delete settings.savings_base; delete settings.savings_base_date;
    try { const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); S.profile = { ...S.profile, ...d }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; closeModal(); render(); } catch {} };
}
function moneyParse(raw){
  const s = (raw||'').trim(); if(!s) return null;
  const m = s.match(/^([+-])?\s*(\d+(?:[.,]\d+)?)\s*(?:dh|dhs|mad|€|eur|\$)?\s*(.*)$/i) || s.match(/^(.*?)\s+([+-])?(\d+(?:[.,]\d+)?)\s*(?:dh|dhs|mad|€|eur|\$)?$/i);
  if(!m) return null;
  let sign, amount, note;
  if(/^[+-]?\s*\d/.test(s)){ sign = m[1]; amount = m[2]; note = m[3]; } else { note = m[1]; sign = m[2]; amount = m[3]; }
  amount = +String(amount).replace(',','.'); if(!(amount > 0)) return null;
  note = (note||'').trim(); const g = guessMoneyCat(note);
  const type = sign==='+' || (!sign && g.type==='income') ? 'income' : 'expense';
  return { amount, type, note: note ? cap(note) : '', category: type==='income' ? (g.type==='income' ? g.cat : 'Autre revenu') : (g.type==='expense' ? g.cat : 'Autres') };
}
VIEWS.money = () => {
  const ym = mMonth, today = localDate(), isCur = ym===today.slice(0,7), db = dailyBudget(ym), st = db.st;
  const monthName = cap(new Date(ym+'-15T12:00:00').toLocaleDateString('fr-FR',{ month:'long', year:'numeric' }));
  const dim = daysInMonth(ym);
  const byDay = {}; st.tx.forEach(t => (byDay[t.tx_date] = byDay[t.tx_date] || []).push(t));
  const dayLabel = d => d===today ? "Aujourd'hui" : d===addDays(today,-1) ? 'Hier' : cap(fmtDate(d,{ weekday:'long', day:'numeric', month:'long' }));
  const save = +(S.profile.settings?.savings_target) || 0;
  const bal = st.income - st.spent;
  const hero = `<small>${isCur ? 'Vous avez' : 'Vous aviez fin ' + monthName.toLowerCase()}</small><b class="num ${bal<0?'neg':''}">${bal<0?'−':''}${fmtMoney(Math.abs(bal))}</b>`;

  const sv = savingsInfo();
  $('#main').innerHTML = `<div class="mwrap">
  <div class="row between" style="margin-bottom:8px"><h1>Argent</h1><div class="row" style="gap:4px"><button class="btn sm gray icon" data-mm="-1" aria-label="Mois précédent">${ic('chevL',16)}</button>${!isCur ? `<button class="btn sm gray" data-mm="0">Ce mois</button>` : `<span class="muted small" style="padding:0 6px">${monthName}</span>`}<button class="btn sm gray icon" data-mm="1" aria-label="Mois suivant">${ic('chevR',16)}</button></div></div>
  <div class="mhero">${hero}${sv ? `<div class="msave">${ic('wallet',15)}<span>Épargne : <strong class="num">${fmtMoney(sv.total)}</strong></span></div>` : ''}</div>
  <form class="qadd mq" id="mq" autocomplete="off"><span>${ic('plus',18,2.4)}</span><input id="mAmt" inputmode="text" placeholder="45 café   ·   +6000 salaire" aria-label="Ajouter une dépense ou un revenu"></form>
  <div class="qhint" id="mhint">Montant + note, puis Entrée. Mets <b>+</b> devant pour un revenu.</div>
  <button class="mhist" id="mHist">${ic('history',17)}<span class="lab">Historique<small>${st.tx.length ? `${st.tx.length} opération${st.tx.length>1?'s':''} ${isCur ? 'ce mois-ci' : 'en ' + monthName.toLowerCase()}` : 'Aucune opération ce mois-ci'}</small></span>${ic('chevR',15)}</button>
  <details class="mmore" ${ls.get('money_more')==='1' ? 'open' : ''}><summary>${ic('chevR',15,2.4).replace('class="ic"','class="ic chev"')}Plus</summary>
    <div class="mkpis" style="margin-top:6px;border-top:0;padding-top:0"><div><span>Dépensé</span><b class="num">${fmtMoney(st.spent)}</b></div><div><span>Revenus</span><b class="num">${fmtMoney(st.income)}</b></div><div><span>${st.saved>=0?'Épargne':'Déficit'}</span><b class="num ${st.saved<0?'neg':''}">${fmtMoney(Math.abs(st.saved))}</b>${st.income ? `<em>${Math.round(st.saved/st.income*100)} % des revenus</em>` : ''}</div></div>
    <div class="mset">
      <button class="cell btnc" id="mSvRow" style="color:var(--text)"><span class="lab">Épargne actuelle<small>${sv ? `Départ ${fmtMoney(sv.base)} · ${sv.since>=0?'+':'−'}${fmtMoney(Math.abs(sv.since))} depuis le ${fmtDate(sv.date,{day:'numeric',month:'short'})}` : "Ce que tu as déjà de côté"}</small></span><span class="num ${sv?'':'muted'}">${sv ? fmtMoney(sv.total) : 'Ajouter'}</span>${ic('chevR',15)}</button>
      <button class="cell btnc" id="mSave" style="color:var(--text)"><span class="lab">Épargne visée chaque mois<small>Retirée avant de calculer ton budget du jour</small></span><span class="muted num">${save ? fmtMoney(save) : 'Aucune'}</span>${ic('chevR',15)}</button>
      <div class="cell rechead"><button class="rectog" id="mRecTog" aria-expanded="${ls.get('money_rec')==='1'}">${ic('chevR',15,2.4).replace('class="ic"','class="ic chev"')}<span class="lab">Charges et revenus fixes<small>${S.recurring.length ? `${S.recurring.length} · net ${(() => { const n = S.recurring.filter(r=>r.active).reduce((a,r)=>a+(r.type==='income'?+r.amount:-r.amount),0); return (n>=0?'+':'−')+fmtMoney(Math.abs(n)); })()} par mois` : 'Loyer, internet, salaire… ajoutés automatiquement'}</small></span></button><button class="btn sm gray icon" id="mRecAdd" aria-label="Ajouter une charge ou un revenu fixe">${ic('plus',15,2.4)}</button></div>
      ${S.recurring.map(r => `<button class="cell btnc sub recrow" ${ls.get('money_rec')==='1' ? '' : 'hidden'} data-rec="${r.id}" style="color:var(--text)"><span class="lab" style="${r.active?'':'color:var(--text3)'}">${esc(r.name)}<small>Le ${r.day_of_month} de chaque mois${r.active?'':' · en pause'}</small></span><span class="num ${r.type==='income'?'inc':''}">${r.type==='income'?'+':'−'}${fmtMoney(r.amount)}</span></button>`).join('')}
      <button class="cell btnc" id="mBudget" style="color:var(--text)"><span class="lab">Plafonds par type de dépense<small>Optionnel</small></span><span class="muted">${Object.keys(st.budgets).length || ''}</span>${ic('chevR',15)}</button>
    </div>
    ${st.spent ? `<div class="cbox" style="height:200px;margin-top:18px"><canvas id="cMoneyCat"></canvas></div>` : ''}
    <div class="cbox" style="height:170px;margin-top:14px"><canvas id="cMoney6"></canvas></div>
  </details>
  </div>`;

  $$('[data-mm]').forEach(b => b.onclick = () => { const k = +b.dataset.mm; if(!k) mMonth = today.slice(0,7); else { const [y,m] = mMonth.split('-').map(Number); const x = new Date(y, m-1+k, 1); mMonth = `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}`; } render(); });
  $('#mHist').onclick = historySheet;
  const inp = $('#mAmt'), hint = $('#mhint');
  inp.oninput = () => { const r = moneyParse(inp.value); hint.innerHTML = r ? `${r.type==='income'?'Revenu':'Dépense'} · <b>${fmtMoney(r.amount)}</b>${r.note?' · '+esc(r.note):''}` : 'Montant + note, puis Entrée. Mets <b>+</b> devant pour un revenu.'; };
  $('#mq').onsubmit = async e => { e.preventDefault(); const r = moneyParse(inp.value); if(!r){ inp.focus(); return toast('Écris un montant, ex : 45 café','err'); }
    inp.disabled = true;
    try { S.money.unshift(await q(sb.from('money_tx').insert({ tx_date: isCur ? today : `${ym}-${String(dim).padStart(2,'0')}`, amount:r.amount, type:r.type, category:r.category, note:r.note || null }).select().single()));
      S.money.sort((a,b) => b.tx_date.localeCompare(a.tx_date) || String(b.created_at).localeCompare(String(a.created_at)));
      toast(`${r.type==='income'?'+':'−'}${fmtMoney(r.amount)}`); render(); setTimeout(() => $('#mAmt')?.focus(), 30);
    } catch {} finally { if($('#mAmt')) $('#mAmt').disabled = false; } };
  $$('[data-tx]').forEach(b => b.onclick = () => txForm(S.money.find(t => t.id===b.dataset.tx)));
  $$('[data-rec]').forEach(b => b.onclick = () => recForm(S.recurring.find(r => r.id===b.dataset.rec)));
  $('#mRecAdd').onclick = () => recForm();
  $('#mRecTog').onclick = () => { const open = $('#mRecTog').getAttribute('aria-expanded') !== 'true'; ls.set('money_rec', open ? '1' : '0'); $('#mRecTog').setAttribute('aria-expanded', open); $$('.recrow').forEach(r => r.hidden = !open); };
  $('#mBudget').onclick = budgetForm;
  $('#mSvRow').onclick = savingsForm;
  $('#mSave').onclick = () => openModal('Épargne visée', `<p class="muted small" style="margin-top:14px">Combien veux-tu mettre de côté chaque mois ? Ce montant est retiré avant de calculer ce que tu peux dépenser par jour.</p><label class="f">Montant par mois (${esc(currency())})</label><input name="save" inputmode="decimal" value="${save || ''}" placeholder="Ex : 1000">`,
    async f => { const v = Math.max(0, +String(f.save||'').replace(/\s/g,'').replace(',','.') || 0); const settings = { ...(S.profile.settings||{}), savings_target:v };
      const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single()); S.profile = { ...S.profile, ...d }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; toast('Épargne enregistrée'); });
  const det = $('.mmore'); det.ontoggle = () => { ls.set('money_more', det.open ? '1' : '0'); if(det.open && !charts.m6) drawMoneyCharts(ym, st); };
  if(det.open) drawMoneyCharts(ym, st);
};
function historySheet(){
  let filter = 'all';
  openSheet('Historique', `<div class="hbar"><div class="search">${ic('search',16)}<input id="hq" placeholder="Rechercher : taxi, salaire, loyer…" autocomplete="off"></div>
    <div class="seg" style="display:flex;margin-top:10px">${[['all','Tout'],['expense','Dépenses'],['income','Revenus']].map(([k,l]) => `<button type="button" data-hf="${k}" class="${k==='all'?'on':''}" style="flex:1">${l}</button>`).join('')}</div></div>
    <div id="hsum" class="hsum"></div><div id="hlist"></div>`);
  const today = localDate();
  const dayLabel = d => d===today ? "Aujourd'hui" : d===addDays(today,-1) ? 'Hier' : cap(fmtDate(d,{ weekday:'long', day:'numeric', month:'long' }));
  const draw = () => {
    const qv = ($('#hq')?.value || '').trim().toLowerCase();
    const list = S.money.filter(x => (filter==='all' || x.type===filter) && (!qv || (x.note||'').toLowerCase().includes(qv) || String(+x.amount).includes(qv)));
    const tot = list.reduce((a,x) => a + (x.type==='income' ? +x.amount : -x.amount), 0);
    $('#hsum').innerHTML = list.length ? `${list.length} opération${list.length>1?'s':''} · <b class="num ${tot>0?'inc':''}">${tot>0?'+':tot<0?'−':''}${fmtMoney(Math.abs(tot))}</b>` : '';
    if(!list.length){ $('#hlist').innerHTML = `<div class="empty">${qv ? 'Aucun résultat.' : 'Aucune opération.'}</div>`; return; }
    let html = '', curM = '', curD = '';
    list.slice(0, 400).forEach(x => {
      const m = x.tx_date.slice(0,7);
      if(m !== curM){ if(curD) html += '</div>'; curD = ''; curM = m; html += `<div class="hmonth">${cap(new Date(m+'-15T12:00:00').toLocaleDateString('fr-FR',{ month:'long', year:'numeric' }))}</div>`; }
      if(x.tx_date !== curD){ if(curD) html += '</div>'; curD = x.tx_date; html += `<div class="hday">${dayLabel(curD)}</div><div class="dlist">`; }
      html += `<div class="drow tap" data-htx="${x.id}"><div class="t"><b>${esc(x.note || (x.type==='income' ? 'Revenu' : 'Dépense'))}</b>${x.recurring_id ? '<span>Fixe</span>' : ''}</div><b class="num ${x.type==='income'?'inc':''}">${x.type==='income'?'+':'−'}${fmtMoney(x.amount)}</b></div>`;
    });
    if(curD) html += '</div>';
    $('#hlist').innerHTML = html;
    $$('[data-htx]').forEach(r => r.onclick = () => { const tx = S.money.find(x => x.id===r.dataset.htx); closeModal(); setTimeout(() => txForm(tx), 60); });
  };
  $('#hq').oninput = draw;
  $$('[data-hf]').forEach(b => b.onclick = () => { filter = b.dataset.hf; $$('[data-hf]').forEach(x => x.classList.toggle('on', x===b)); draw(); });
  draw();
  setTimeout(() => $('#hq')?.focus(), 80);
}
function drawMoneyCharts(ym, st){
  const blue = cv('--blue');
  if($('#cMoneyCat')){ const ent = Object.entries(st.byCat).sort((a,b) => b[1]-a[1]);
    charts.mc = new Chart($('#cMoneyCat'), { type:'doughnut', data:{ labels: ent.map(e=>`${e[0]} · ${Math.round(e[1]/st.spent*100)} %`), datasets:[{ data: ent.map(e=>Math.round(e[1])), backgroundColor: ent.map((_,i) => hexA(blue, Math.max(.15, 1 - i*.15))), borderWidth:0 }] },
      options:{ cutout:'70%', plugins:{ legend:{ position:'right', labels:{ usePointStyle:true, pointStyle:'circle', boxWidth:7, boxHeight:7 } }, tooltip:{ callbacks:{ label: c => ` ${fmtMoney(c.parsed)}` } } } } }); }
  const months = [...Array(6)].map((_,i) => { const [y,m] = ym.split('-').map(Number); const x = new Date(y, m-1-5+i, 1); return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}`; });
  const ms = months.map(monthStats);
  charts.m6 = new Chart($('#cMoney6'), { type:'bar', data:{ labels: months.map(x => cap(new Date(x+'-15T12:00').toLocaleDateString('fr-FR',{ month:'short' }))), datasets:[
    { label:'Revenus', data: ms.map(s=>Math.round(s.income)), backgroundColor: hexA(blue, .35), borderRadius:5, borderSkipped:false, maxBarThickness:16 },
    { label:'Dépenses', data: ms.map(s=>Math.round(s.spent)), backgroundColor: blue, borderRadius:5, borderSkipped:false, maxBarThickness:16 } ] },
    options:{ plugins:{ legend:{ position:'bottom', labels:{ usePointStyle:true, pointStyle:'circle', boxWidth:6, boxHeight:6 } } }, scales:{ y:{ border:{ display:false }, ticks:{ maxTicksLimit:4 } }, x:{ grid:{ display:false }, border:{ display:false } } } } });
}
function txForm(t){
  const type = t.type;
  openModal('Transaction', `
    <label class="f">Type</label><div class="seg" style="display:flex">${[['expense','Dépense'],['income','Revenu']].map(([k,l]) => `<label style="flex:1;text-align:center"><input type="radio" name="type" value="${k}" ${type===k?'checked':''}><span>${l}</span></label>`).join('')}</div>
    <div class="grid g2" style="gap:10px">
      <div><label class="f">Montant (${esc(currency())})</label><input name="amount" inputmode="decimal" required value="${+t.amount}"></div>
      <div><label class="f">Date</label><input type="date" name="tx_date" value="${esc(t.tx_date)}"></div>
    </div>
    <label class="f">Note</label><input name="note" value="${esc(t.note)}">
    <div style="margin-top:22px"><button type="button" class="btn red" id="txDel" style="width:100%">${ic('trash',16)}Supprimer</button></div>`,
    async f => {
      const amount = +String(f.amount).replace(',','.'); if(!(amount>0)) throw new Error('Montant invalide');
      Object.assign(t, await q(sb.from('money_tx').update({ type:f.type, amount, tx_date:f.tx_date || t.tx_date, category: (f.type===t.type && f.note.trim()===(t.note||'')) ? t.category : (() => { const g = guessMoneyCat(f.note); return g.cat && g.type===f.type ? g.cat : (f.type==='income' ? 'Autre revenu' : 'Autres'); })(), note:f.note.trim() || null }).eq('id', t.id).select().single()));
      S.money.sort((a,b) => b.tx_date.localeCompare(a.tx_date)); toast('Transaction mise à jour');
    });
  $('#txDel').onclick = async () => { try { await q(sb.from('money_tx').delete().eq('id', t.id)); S.money = S.money.filter(x => x!==t); closeModal(); render(); toast('Transaction supprimée'); } catch {} };
}
function recForm(r){
  openModal(r ? 'Charge fixe' : 'Nouvelle charge fixe', `
    <label class="f">Nom</label><input name="name" required value="${esc(r?.name)}" placeholder="Ex : Loyer, Internet, Netflix, Salaire">
    <label class="f">Type</label><div class="seg" style="display:flex">${[['expense','Dépense'],['income','Revenu']].map(([k,l]) => `<label style="flex:1;text-align:center"><input type="radio" name="type" value="${k}" ${(r?.type||'expense')===k?'checked':''}><span>${l}</span></label>`).join('')}</div>
    <div class="grid g2" style="gap:10px">
      <div><label class="f">Montant (${esc(currency())})</label><input name="amount" inputmode="decimal" required value="${r ? +r.amount : ''}"></div>
      <div><label class="f">Jour du mois</label><select name="day_of_month">${[...Array(28)].map((_,i) => `<option value="${i+1}" ${(r?.day_of_month||1)===i+1?'selected':''}>${i+1}</option>`).join('')}</select></div>
    </div>
    ${r ? `<label class="row" style="gap:10px;margin-top:16px;cursor:pointer"><input type="checkbox" name="active" ${r.active?'checked':''} style="width:auto;accent-color:var(--blue)"><span>Active (ajoutée automatiquement chaque mois)</span></label>
    <div style="margin-top:22px"><button type="button" class="btn red" id="recDel" style="width:100%">${ic('trash',16)}Supprimer</button></div>` : `<div class="footnote" style="padding:10px 2px 0">Elle sera ajoutée automatiquement chaque mois, le jour choisi.</div>`}`,
    async f => {
      const amount = +String(f.amount).replace(',','.'); if(!(amount>=0) || f.amount==='') throw new Error('Montant invalide');
      const row = { name:f.name.trim(), type:f.type, amount, day_of_month:+f.day_of_month, category:(() => { const g = guessMoneyCat(f.name); return g.cat && g.type===f.type ? g.cat : (f.type==='income' ? 'Autre revenu' : 'Factures'); })(), active: r ? !!f.active : true };
      if(r) Object.assign(r, await q(sb.from('money_recurring').update(row).eq('id', r.id).select().single()));
      else S.recurring.push(await q(sb.from('money_recurring').insert(row).select().single()));
      const n = await ensureRecurring(); toast(n ? 'Charge fixe enregistrée et ajoutée ce mois' : 'Charge fixe enregistrée');
    }, r ? 'OK' : 'Ajouter');
  if(r) $('#recDel').onclick = async () => { if(!await ask('Supprimer cette charge fixe ?','Les transactions déjà enregistrées sont conservées.')) return; try { await q(sb.from('money_recurring').delete().eq('id', r.id)); S.recurring = S.recurring.filter(x => x!==r); closeModal(); render(); } catch {} };
}
function budgetForm(){
  const b = S.profile.settings?.budgets || {};
  openModal('Plafonds', `<p class="muted small" style="margin-top:14px">Optionnel : un maximum par mois pour certains types de dépenses. Laisse vide pour ne rien suivre.</p>
    ${MCATS_EXP.map(([c,i]) => `<div class="slider" style="grid-template-columns:24px 1fr 130px"><span style="color:var(--text2)">${ic(i,18)}</span><span>${esc(c)}</span><input name="b_${esc(c)}" inputmode="decimal" placeholder="—" value="${b[c] ?? ''}" style="text-align:right"></div>`).join('')}
    <label class="f">Devise</label><input name="currency" value="${esc(currency())}" maxlength="6" style="max-width:140px">`,
    async f => {
      const budgets = {}; MCATS_EXP.forEach(([c]) => { const v = +String(f['b_'+c]||'').replace(/\s/g,'').replace(',','.'); if(v > 0) budgets[c] = v; });
      const settings = { ...(S.profile.settings||{}), budgets, currency:(f.currency||'DH').trim() || 'DH' };
      const d = await q(sb.from('profiles').update({ settings }).eq('id', user.id).select().single());
      S.profile = { ...S.profile, ...d }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; toast('Budgets enregistrés');
    });
}

