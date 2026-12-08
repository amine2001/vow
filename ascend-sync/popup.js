const $ = s => document.querySelector(s);
const bg = m => new Promise(res => chrome.runtime.sendMessage(m, r => res(r || { ok:false, error:chrome.runtime.lastError?.message || 'Extension indisponible' })));
const show = id => ['login','notCourse','course','loading'].forEach(x => $('#'+x).hidden = x !== id);
const dur = m => m >= 60 ? `${Math.floor(m/60)} h${m%60 ? ' ' + String(m%60).padStart(2,'0') : ''}` : `${m} min`;
let scanned = null;

async function init(){
  show('loading');
  const s = await bg({ type:'session' });
  if(!s.email) return loginView();
  $('#who').textContent = s.email; $('#logout').hidden = false;
  mainView();
}

function loginView(){
  show('login'); $('#who').textContent = ''; $('#logout').hidden = true;
  $('#loginForm').onsubmit = async e => {
    e.preventDefault(); const b = $('#loginBtn'); b.disabled = true; b.textContent = 'Connexion…';
    const r = await bg({ type:'login', email:$('#email').value.trim(), password:$('#password').value });
    b.disabled = false; b.textContent = 'Se connecter';
    if(!r.ok){ alertBox(r.error); return; }
    init();
  };
}
function alertBox(msg){ let el = $('#loginErr'); if(!el){ el = document.createElement('div'); el.id = 'loginErr'; el.className = 'result err'; $('#loginForm').after(el); } el.textContent = msg; }

async function mainView(){
  const [tab] = await chrome.tabs.query({ active:true, currentWindow:true });
  if(!tab?.url || !/^https:\/\/www\.coursera\.org\/learn\/[^/]+/.test(tab.url)) return show('notCourse');
  show('loading');
  const r = await new Promise(res => chrome.tabs.sendMessage(tab.id, { type:'scan' }, x => res(x || { ok:false, error:'RELOAD' })));
  if(!r.ok){
    $('#notCourseMsg').innerHTML = r.error === 'RELOAD' ? "Recharge la page Coursera (F5) puis clique à nouveau sur l'extension." : r.error;
    return show('notCourse');
  }
  scanned = r.data;
  const req = scanned.items.filter(i => !i.optional), mins = req.reduce((a,i) => a + (i.minutes||0), 0), mods = new Set(scanned.items.map(i => i.module_no)).size;
  $('#cTitle').textContent = scanned.title;
  $('#cStats').innerHTML = [`${mods} modules`, `${scanned.items.length} éléments`, dur(mins), scanned.completed.length ? `<span class="ok">${scanned.completed.length} terminés détectés</span>` : null, scanned.source === 'page' ? 'lu depuis la page' : null]
    .filter(Boolean).map(x => x.startsWith('<span') ? x : `<span>${x}</span>`).join('');

  const [pr, last] = await Promise.all([bg({ type:'programs' }), bg({ type:'lastProgram', slug:scanned.slug })]);
  if(!pr.ok){ if(pr.error === 'NOT_LOGGED_IN') return loginView(); showResult(pr.error, true); }
  const progs = (pr.programs || []).filter(p => p.status !== 'done' || p.id === last.programId);
  const sel = $('#prog');
  sel.innerHTML = progs.map(p => `<option value="${p.id}">${escapeHtml(p.title)}</option>`).join('') + `<option value="__new">+ Nouvelle certification…</option>`;
  sel.value = last.programId && progs.some(p => p.id === last.programId) ? last.programId : (progs[0]?.id || '__new');
  const onSel = () => { const n = sel.value === '__new'; $('#newProg').hidden = !n; if(n && !$('#newProg').value) $('#newProg').value = scanned.title; };
  sel.onchange = onSel; onSel();
  show('course');
  $('#syncBtn').onclick = doSync;
}

async function doSync(){
  const b = $('#syncBtn'), isNew = $('#prog').value === '__new';
  if(isNew && !$('#newProg').value.trim()) return showResult('Donne un nom à la certification.', true);
  b.disabled = true; b.textContent = 'Synchronisation…'; $('#result').hidden = true;
  const r = await bg({ type:'sync', data:scanned, programId: isNew ? null : $('#prog').value, newProgram: isNew ? $('#newProg').value.trim() : null });
  b.disabled = false; b.textContent = 'Synchroniser avec Ascend';
  if(!r.ok) return showResult(r.error === 'NOT_LOGGED_IN' ? 'Session expirée : reconnecte-toi.' : r.error, true);
  showResult(`${r.created ? 'Cours ajouté' : 'Cours mis à jour'} · ${r.total} éléments · ${r.added} nouveaux · ${r.markedDone} cochés`, false);
  if(isNew){ const p = await bg({ type:'lastProgram', slug:scanned.slug }); mainView().then(() => { if(p.programId) $('#prog').value = p.programId; }); }
}
function showResult(msg, err){ const el = $('#result'); el.hidden = false; el.className = 'result ' + (err ? 'err' : 'ok'); el.textContent = msg; }
const escapeHtml = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

$('#logout').onclick = async () => { await bg({ type:'logout' }); loginView(); };
init();
