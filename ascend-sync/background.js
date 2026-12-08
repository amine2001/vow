// Ascend Sync — service worker : connexion Supabase + écriture dans la base Ascend.
// Utilise uniquement la clé publique (publishable) + la session de l'utilisateur : la sécurité RLS s'applique.
const SB_URL = 'https://ieuniombabjkoinwhroj.supabase.co';
const SB_KEY = 'sb_publishable_L6MvmPvC4aaKOXPZK2UChg_C5NfDc1i';

/* ---------- Session ---------- */
async function authCall(grant, body){
  const r = await fetch(`${SB_URL}/auth/v1/token?grant_type=${grant}`, {
    method:'POST', headers:{ apikey:SB_KEY, 'Content-Type':'application/json' }, body:JSON.stringify(body)
  });
  const j = await r.json().catch(() => ({}));
  if(!r.ok) throw new Error(j.error_description || j.msg || j.message || `Connexion refusée (${r.status})`);
  return j;
}
async function saveSession(d, email){
  const s = {
    access_token: d.access_token,
    refresh_token: d.refresh_token,
    expires_at: d.expires_at || Math.floor(Date.now()/1000) + (d.expires_in || 3600),
    email: d.user?.email || email || ''
  };
  await chrome.storage.local.set({ session:s });
  return s;
}
async function getSession(){
  const { session } = await chrome.storage.local.get('session');
  if(!session) return null;
  if(session.expires_at*1000 - Date.now() < 60_000){
    try { return await saveSession(await authCall('refresh_token', { refresh_token:session.refresh_token }), session.email); }
    catch { await chrome.storage.local.remove('session'); return null; }
  }
  return session;
}

/* ---------- REST ---------- */
async function api(path, { method='GET', body, prefer } = {}){
  const s = await getSession();
  if(!s) throw new Error('NOT_LOGGED_IN');
  const r = await fetch(`${SB_URL}/rest/v1/${path}`, {
    method,
    headers:{ apikey:SB_KEY, Authorization:`Bearer ${s.access_token}`, 'Content-Type':'application/json', ...(prefer ? { Prefer:prefer } : {}) },
    body: body ? JSON.stringify(body) : undefined
  });
  const txt = await r.text(); let j = null;
  try { j = txt ? JSON.parse(txt) : null; } catch {}
  if(!r.ok){
    const m = j?.message || txt || r.statusText;
    if(/external_id/.test(m)) throw new Error('Base pas à jour : exécute migration_v4.sql dans Supabase.');
    if(/programs|courses|lessons/.test(m) && /not find|does not exist/.test(m)) throw new Error('Base pas à jour : exécute migration_v3.sql puis migration_v4.sql dans Supabase.');
    throw new Error(m);
  }
  return j;
}

/* ---------- Sync ---------- */
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function multiMap(rows, keyFn){
  const m = new Map();
  for(const r of rows){ const k = keyFn(r); if(!k) continue; if(!m.has(k)) m.set(k, []); m.get(k).push(r); }
  return { take(k){ const a = m.get(k); return a && a.length ? a.shift() : null; }, drop(row){ for(const a of m.values()){ const i = a.indexOf(row); if(i >= 0) a.splice(i, 1); } } };
}

async function sync(data, programId, newProgram){
  if(!data?.slug || !data.items?.length) throw new Error('Aucun élément à synchroniser.');
  let pid = programId;
  if(!pid && newProgram){
    const [p] = await api('programs', { method:'POST', body:{ title:newProgram, provider:'Coursera', color:'#FF375F', icon:'graduation', url:data.url }, prefer:'return=representation' });
    pid = p.id;
  }
  if(!pid) throw new Error('Choisis une certification.');

  // 1. Cours : par identifiant Coursera, sinon par lien, sinon création.
  let [course] = await api(`courses?external_id=eq.${encodeURIComponent(data.slug)}&select=*`);
  let created = false;
  if(!course){
    const byUrl = await api(`courses?url=ilike.${encodeURIComponent('*/learn/' + data.slug + '*')}&select=*`);
    course = byUrl[0];
    if(course) await api(`courses?id=eq.${course.id}`, { method:'PATCH', body:{ external_id:data.slug } });
  }
  if(!course){
    const existing = await api(`courses?program_id=eq.${pid}&select=id`);
    [course] = await api('courses', { method:'POST', body:{ program_id:pid, title:data.title, url:data.url, position:existing.length, external_id:data.slug }, prefer:'return=representation' });
    created = true;
  }

  // 2. Leçons : on relie, on ajoute ce qui manque, on coche ce qui est terminé sur Coursera (jamais l'inverse).
  const lessons = await api(`lessons?course_id=eq.${course.id}&select=id,module_no,title,external_id,done&limit=5000`);
  const byExt = multiMap(lessons, l => l.external_id);
  const byKey = multiMap(lessons, l => l.module_no + '|' + norm(l.title));
  const doneIds = new Set(data.completed || []);
  const now = new Date().toISOString(), toInsert = [], toDone = [], extPatches = [];

  for(const it of data.items){
    let l = it.external_id ? byExt.take(it.external_id) : null;
    if(l) byKey.drop(l); else { l = byKey.take(it.module_no + '|' + norm(it.title)); if(l) byExt.drop(l); }
    const isDone = !!it.external_id && doneIds.has(it.external_id);
    if(l){
      if(it.external_id && !l.external_id) extPatches.push([l.id, it.external_id]);
      if(isDone && !l.done) toDone.push(l.id);
    } else {
      toInsert.push({ course_id:course.id, module_no:it.module_no, module_title:it.module_title, title:it.title, kind:it.kind, minutes:it.minutes,
        optional:!!it.optional, position:it.position, external_id:it.external_id || null, done:isDone, done_at:isDone ? now : null });
    }
  }
  for(let i = 0; i < toInsert.length; i += 300) await api('lessons', { method:'POST', body:toInsert.slice(i, i+300) });
  for(let i = 0; i < toDone.length; i += 100) await api(`lessons?id=in.(${toDone.slice(i, i+100).join(',')})`, { method:'PATCH', body:{ done:true, done_at:now } });
  for(let i = 0; i < extPatches.length; i += 8) await Promise.all(extPatches.slice(i, i+8).map(([id, ext]) => api(`lessons?id=eq.${id}`, { method:'PATCH', body:{ external_id:ext } })));

  await chrome.storage.local.set({ ['prog_' + data.slug]: pid });
  return { course:course.title, created, total:data.items.length, added:toInsert.length,
    markedDone: toDone.length + toInsert.filter(x => x.done).length, completedSeen: doneIds.size };
}

/* ---------- Messages (popup + bouton flottant) ---------- */
chrome.runtime.onMessage.addListener((msg, _sender, send) => {
  (async () => {
    switch(msg.type){
      case 'session': { const s = await getSession(); return { email: s?.email || null }; }
      case 'login': { const s = await saveSession(await authCall('password', { email:msg.email, password:msg.password }), msg.email); return { email:s.email }; }
      case 'logout': { await chrome.storage.local.remove('session'); return {}; }
      case 'programs': return { programs: await api('programs?select=id,title,status&order=created_at.asc') };
      case 'lastProgram': { const k = 'prog_' + msg.slug; const o = await chrome.storage.local.get(k); return { programId: o[k] || null }; }
      case 'sync': return await sync(msg.data, msg.programId, msg.newProgram);
      default: throw new Error('Message inconnu');
    }
  })().then(r => send({ ok:true, ...r })).catch(e => send({ ok:false, error:e.message }));
  return true;
});
