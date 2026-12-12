/* ---------- Coach IA : bulle flottante (toutes les pages) ---------- */
let coachIsOpen = false, coachBusy = false, coachLast = '', coachUnread = ls.get('coach_seen') !== localDate();
const coachName = () => S.profile.settings?.coach_name || 'Olivia';
const flameSvg = cls => `<svg class="${cls}" viewBox="0 0 120 120" aria-hidden="true"><path fill="currentColor" d="M60 108 C34 108 22 88 26 66 C30 48 44 40 46 18 C58 30 64 42 62 56 C70 50 74 42 74 34 C90 50 98 70 92 86 C88 100 76 108 60 108 Z"/></svg>`;
const coachShell = () => `<div class="cw" id="coachRoot">
  <section class="cw-panel" id="cwPanel" role="dialog" aria-labelledby="cwTitle" aria-hidden="true" inert>
    <header class="cw-head"><span class="cw-av">${flameSvg('')}</span><div class="cw-id"><b id="cwTitle"></b><small>Coach IA · en ligne</small></div>
      <button type="button" class="cw-ib" id="cwNew" aria-label="Nouvelle conversation" title="Nouvelle conversation">${ic('pencil',17)}</button>
      <button type="button" class="cw-ib cw-x" id="cwClose" aria-label="Fermer le coach">${ic('x',20)}</button></header>
    <div class="cw-msgs" id="cwMsgs" aria-live="polite"></div>
    <form class="cw-form" id="cwForm" autocomplete="off"><label for="cwIn" class="sr">Message</label><textarea id="cwIn" rows="1" maxlength="2000"></textarea>${SpeechRec ? `<button type="button" class="cw-mic" id="cwMic" aria-label="Parler" aria-pressed="false">${ic('mic',18,2.2)}<span class="cw-wave" aria-hidden="true"><i></i><i></i><i></i><i></i></span></button>` : ''}<button type="submit" class="cw-send" id="cwSend" aria-label="Envoyer">${ic('send',18,2.4)}</button></form>
  </section>
  <button type="button" class="cw-fab" id="cwFab" aria-label="Ouvrir le coach IA" aria-expanded="false" aria-controls="cwPanel">${flameSvg('cw-flame')}<svg class="cw-close" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg><span class="cw-dot" hidden></span></button>
</div>`;
const cwActs = a => a && a.length ? `<div class="cacts">${a.map(x => `<span>${ic('check',12,2.8)}${esc(x)}</span>`).join('')}</div>` : '';
const cwMsg = (m, a) => m.role==='user' ? `<div class="cw-m me">${esc(m.content)}</div>` : `<div class="cw-m bot">${md(coachClean(m.content))}${cwActs(a)}</div>`;
function cwDot(){ const d = $('#coachRoot .cw-dot'); if(d) d.hidden = !(coachUnread && !coachIsOpen); }
function coachRenderMsgs(){
  const box = $('#cwMsgs'); if(!box || coachBusy) return;
  const name = coachName(), hasKey = !!ls.get('groq_key'), me = dispName(), h = new Date().getHours();
  $('#cwTitle').textContent = name;
  $('#cwIn').placeholder = `Demande quelque chose à ${name}…`;
  $('#cwIn').disabled = $('#cwSend').disabled = !hasKey;
  if($('#cwMic')) $('#cwMic').disabled = !hasKey;
  $('#cwNew').hidden = !S.chat.length;
  box.innerHTML = !hasKey
    ? `<div class="cw-m bot">Pour discuter avec moi, ajoute ta clé Groq gratuite dans Réglages. Ça prend 2 minutes.<div style="margin-top:10px"><button type="button" class="btn sm" data-cwgo="settings">Ouvrir Réglages</button></div></div>`
    : S.chat.length ? S.chat.map(m => cwMsg(m)).join('')
    : `<div class="cw-m bot">Salut${me ? ' ' + esc(me) : ''} ! Tu veux qu'on avance sur quoi ${h >= 18 || h < 5 ? 'ce soir' : "aujourd'hui"} ?</div>`;
  $$('[data-cwgo]').forEach(b => b.onclick = () => { coachOpen(false); go(b.dataset.cwgo); });
  box.scrollTop = box.scrollHeight;
}
function coachOpen(open){
  if(!open) coachRec?.stop();
  const r = $('#coachRoot'); if(!r) return;
  coachIsOpen = open; r.classList.toggle('open', open);
  const p = $('#cwPanel'), f = $('#cwFab');
  p.setAttribute('aria-hidden', String(!open)); p.inert = !open;
  f.setAttribute('aria-expanded', String(open)); f.setAttribute('aria-label', open ? 'Fermer le coach IA' : 'Ouvrir le coach IA');
  if(open){ coachUnread = false; ls.set('coach_seen', localDate()); coachRenderMsgs(); setTimeout(() => $('#cwIn')?.focus(), 220); }
  else if(r.contains(document.activeElement)) f.focus();
  cwDot();
}
/* Voice input: browser speech recognition (Chrome, Edge, Safari). The button is hidden where it is missing (Firefox).
   shortcut: browser STT is weak on mixed French/Darija/English, switch to Groq Whisper if users complain. */
const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
let coachRec = null;
function coachMic(){
  if(coachRec) return coachRec.stop();
  const btn = $('#cwMic'), inp = $('#cwIn'), form = $('#cwForm'), r = coachRec = new SpeechRec(), before = inp.value.trim();
  r.lang = navigator.language || 'fr-FR'; r.interimResults = true; r.continuous = true;
  // 6 s without new words: stop and send what was said (a tap on the mic stops without sending)
  let auto = false, quiet; const hush = () => { clearTimeout(quiet); quiet = setTimeout(() => { auto = true; r.stop(); }, 6000); }; hush();
  r.onresult = e => { hush(); inp.value = [before, [...e.results].map(x => x[0].transcript).join('')].filter(Boolean).join(' '); cwGrow(); };
  r.onerror = e => { if(e.error === 'not-allowed' || e.error === 'service-not-allowed') toast("Autorise le micro dans ton navigateur pour parler à ton coach.", 'err'); else if(e.error !== 'no-speech' && e.error !== 'aborted') toast("Je n'ai pas pu t'entendre, réessaie.", 'err'); };
  r.onend = () => { clearTimeout(quiet); coachRec = null; form.classList.remove('listening'); btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', 'Parler'); inp.focus(); inp.setSelectionRange(inp.value.length, inp.value.length); if(auto && inp.value.trim() !== before) coachSend(inp.value); };
  form.classList.add('listening'); btn.setAttribute('aria-pressed', 'true'); btn.setAttribute('aria-label', "Arrêter l'écoute");
  try { r.start(); } catch { r.onend(); }
}
/* the message field grows one row at a time up to 140px, then scrolls */
function cwGrow(){ const t = $('#cwIn'); if(!t) return; t.style.height = 'auto'; t.style.height = t.scrollHeight + 2 + 'px'; t.scrollTop = t.scrollHeight; }
async function coachSend(text){
  text = (text || '').trim(); if(!text || coachBusy || !ls.get('groq_key')) return;
  coachBusy = true; coachLast = text;
  const box = $('#cwMsgs'), inp = $('#cwIn');
  coachRec?.abort(); inp.value = ''; cwGrow(); $('#cwSend').disabled = true;
  box.insertAdjacentHTML('beforeend', `<div class="cw-m me">${esc(text)}</div><div class="cw-m bot" id="cwTyping"><span class="typing" role="status" aria-label="${esc(coachName())} écrit…"><i></i><i></i><i></i></span></div>`);
  box.scrollTop = box.scrollHeight;
  try {
    const { text:reply, actions } = await runAgent(text);
    const [u, a] = await Promise.all([ q(sb.from('ai_messages').insert({role:'user',content:text}).select().single()), q(sb.from('ai_messages').insert({role:'assistant',content:reply}).select().single()) ]);
    S.chat.push(u, a);
    const t = $('#cwTyping'); if(t) t.outerHTML = cwMsg({role:'assistant', content:reply}, actions);
    $('#cwNew').hidden = false;
    if(actions.length) render(); else renderSide();
    if(!coachIsOpen){ coachUnread = true; cwDot(); }
  } catch(e){
    const t = $('#cwTyping');
    if(t){ t.removeAttribute('id'); t.innerHTML = `<span class="cerr">${esc(e.message)}</span><div style="margin-top:8px"><button type="button" class="btn sm gray" data-retry>${ic('history',14)}Réessayer</button></div>`;
      t.querySelector('[data-retry]').onclick = () => { t.previousElementSibling?.remove(); t.remove(); coachSend(coachLast); }; }
  }
  coachBusy = false;
  if($('#cwSend')) $('#cwSend').disabled = false;
  if(box) box.scrollTop = box.scrollHeight;
  if(coachIsOpen) $('#cwIn')?.focus();
}
function coachBind(){
  $('#cwFab').onclick = () => coachOpen(!coachIsOpen);
  $('#cwClose').onclick = () => coachOpen(false);
  $('#cwForm').onsubmit = e => { e.preventDefault(); coachSend($('#cwIn').value); };
  $('#cwIn').oninput = cwGrow;
  $('#cwIn').onkeydown = e => { if(e.key === 'Enter' && !e.shiftKey && !e.isComposing){ e.preventDefault(); $('#cwForm').requestSubmit(); } };
  if($('#cwMic')) $('#cwMic').onclick = coachMic;
  $('#cwNew').onclick = async () => {
    if(!await ask('Nouvelle conversation ?', "L'historique de cette discussion sera effacé. Tes données (tâches, objectifs…) ne changent pas.", 'Effacer')) return;
    try { await q(sb.from('ai_messages').delete().eq('user_id', user.id)); S.chat = []; coachRenderMsgs(); $('#cwIn')?.focus(); } catch {}
  };
  coachRenderMsgs(); cwDot();
}

async function aiBreakdown(goalId, btn){
  const g = S.goals.find(x=>x.id===goalId); btn.disabled = true; btn.innerHTML = `${ic('sparkles',15)}Réflexion…`;
  try {
    const m = await groq([{role:'system',content:"Tu es un expert en planification. Découpe l'objectif en 4 à 7 étapes concrètes, mesurables, ordonnées (chacune < 80 caractères, sans emojis). Réponds UNIQUEMENT en JSON : {\"milestones\":[\"...\"]}. Langue : celle de l'objectif."},
      {role:'user',content:JSON.stringify({title:g.title, description:g.description, why:g.why, target_date:g.target_date, today:localDate(), existing:goalMs(g.id).map(x=>x.title)})}], null, true);
    const list = JSON.parse(m.content).milestones || [];
    if(!list.length) throw new Error('Aucune étape proposée');
    for(const t of list.slice(0,10)) await addMilestone(g.id, String(t));
    toast(`${list.length} étape${list.length>1?'s ajoutées':' ajoutée'}`);
  } catch(e){ if(!e._t) toast(e.message,'err'); }
  render();
}

