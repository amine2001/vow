/* ---------- Supabase ---------- */
let sb = null, user = null;
const S = { goals:[], milestones:[], habits:[], logs:[], journal:[], focus:[], chat:[], tasks:[], programs:[], courses:[], lessons:[], money:[], recurring:[], profile:{life_wheel:{},settings:{}} };
let view = 'today', goalFilter = 'active', selDay = localDate(), jDay = localDate(), jMonth = localDate().slice(0,7), jSearch = '';
const charts = {};
matchMedia('(prefers-color-scheme: light)').addEventListener?.('change', () => { applyTheme(); if(user && $('#main')) render(); });

function sbConfig(){ return { url: CONFIG.SUPABASE_URL || ls.get('sb_url') || '', key: CONFIG.SUPABASE_ANON_KEY || ls.get('sb_key') || '' }; }
async function q(p){ const { data, error } = await p; if(error){ toast(error.message,'err'); error._t = true; throw error; } return data; }
async function qAll(build){ const out = []; for(let from=0;;from+=1000){ const d = await q(build().range(from, from+999)); out.push(...d); if(d.length < 1000) return out; } }

async function boot(){
  const c = sbConfig();
  if(!c.url || !c.key) return renderSetup();
  try { sb = supabase.createClient(c.url, c.key); }
  catch(e){ toast('Configuration Supabase invalide : '+e.message,'err'); return renderSetup(); }
  let started = null;
  sb.auth.onAuthStateChange((_e, s) => {
    user = s?.user || null;
    setTimeout(() => {
      if(user && started !== user.id){ started = user.id; start(); }
      else if(!user && started !== false){ started = false; renderAuth(); }
    }, 0);
  });
}

const dispName = () => { const n = (S.profile?.display_name || '').trim(); return n && n !== (user?.email || '').split('@')[0] ? n : ''; };
function askName(){
  if(dispName()) return;
  openModal('Bienvenue', `<p class="muted small" style="margin-top:14px">Comment veux-tu que VOW et ton coach t'appellent ?</p><label class="f">Prénom</label><input name="name" required maxlength="40" placeholder="Ton prénom" autocomplete="given-name">`, async f => {
    const p = await q(sb.from('profiles').update({ display_name:f.name.trim() }).eq('id', user.id).select().single());
    S.profile = { ...p, life_wheel:p.life_wheel || {}, settings:p.settings || {} };
  }, 'Enregistrer');
}
const appIcon = (s=34) => `<span class="appicon" style="width:${s}px;height:${s}px;border-radius:${Math.round(s*.22)}px"><svg viewBox="0 0 120 120" width="${Math.round(s*.66)}" height="${Math.round(s*.66)}" aria-hidden="true"><path fill="currentColor" d="M60 108 C34 108 22 88 26 66 C30 48 44 40 46 18 C58 30 64 42 62 56 C70 50 74 42 74 34 C90 50 98 70 92 86 C88 100 76 108 60 108 Z"/><path fill="var(--accent)" d="M60 100 C50 100 44 92 46 82 C48 74 56 70 58 60 C66 68 72 78 70 88 C68 96 64 100 60 100 Z"/></svg></span>`;
const wordmark = () => `<span class="wordmark">VOW</span>`;

function renderSetup(){
  $('#root').innerHTML = `<div class="auth"><div class="box">
    ${appIcon(84)}
    <h2>Connexion à la base</h2>
    <p>Supabase → bouton <b>Connect</b>. Colle l'URL du projet et la clé <b>Publishable</b>.</p>
    <div class="group"><input id="su" placeholder="https://xxxx.supabase.co" value="${esc(CONFIG.SUPABASE_URL)}"><input id="sk" placeholder="sb_publishable_..."></div>
    <div style="margin-top:18px"><button class="btn" id="sgo">Continuer</button></div>
  </div></div>`;
  $('#sgo').onclick = () => {
    const u = $('#su').value.trim().replace(/\/$/,''), k = $('#sk').value.trim();
    if(!u.startsWith('https://') || k.length < 20) return toast('URL ou clé invalide','err');
    ls.set('sb_url',u); ls.set('sb_key',k); boot();
  };
}

