/* ---------- Auth: login, detailed signup, email code (OTP) ---------- */
let authMode = location.hash === '#signup' ? 'signup' : 'login', authEmail = '', resendAt = 0, resendTick = null;
const signupDraft = {};
const COUNTRY_TOP = ['MA', 'FR', 'DZ', 'TN', 'BE', 'CH', 'CA', 'SN', 'CI'];
let countryCache = null;
function countryList(){
  if(countryCache) return countryCache;
  let dn; try { dn = new Intl.DisplayNames(['fr'], { type:'region', fallback:'none' }); } catch { return countryCache = COUNTRY_TOP.map(c => [c, c]); }
  const skip = new Set(['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ', 'AC', 'CP', 'DG', 'EA', 'IC', 'TA', 'CQ']), out = [];
  for(let i = 65; i < 91; i++) for(let j = 65; j < 91; j++){
    const c = String.fromCharCode(i, j); if(skip.has(c)) continue;
    let n; try { n = dn.of(c); } catch { n = null; }
    if(n && n !== c) out.push([c, n]);
  }
  return countryCache = out.sort((a, b) => a[1].localeCompare(b[1], 'fr'));
}
const countryName = c => (countryList().find(x => x[0] === c) || [c, c])[1];
const guessCountry = () => { const m = (navigator.language || '').match(/-([A-Z]{2})$/i); const c = m ? m[1].toUpperCase() : ''; return countryList().some(x => x[0] === c) ? c : ''; };
function countryOptions(sel){
  const all = countryList(), top = COUNTRY_TOP.filter(c => all.some(x => x[0] === c));
  const o = c => `<option value="${c}"${c === sel ? ' selected' : ''}>${esc(countryName(c))}</option>`;
  return `<option value="">Choisis ton pays</option><optgroup label="Fréquents">${top.map(o).join('')}</optgroup><optgroup label="Tous les pays">${all.map(x => o(x[0])).join('')}</optgroup>`;
}
const GENDERS = [['homme', 'Homme'], ['femme', 'Femme'], ['autre', 'Autre'], ['na', 'Je préfère ne pas dire']];
const ageOf = d => { const b = new Date(d + 'T12:00:00'), n = new Date(); let a = n.getFullYear() - b.getFullYear(); if(n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--; return a; };
/* Clean identity fields (from the form or from the account metadata) into a member_info row. */
function cleanInfo(m){
  const s = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '') || null;
  const bd = /^\d{4}-\d{2}-\d{2}$/.test(m.birth_date || '') && ageOf(m.birth_date) >= 13 && ageOf(m.birth_date) <= 110 ? m.birth_date : null;
  const c = (m.country || '').toUpperCase();
  return { first_name:s(m.first_name, 40), last_name:s(m.last_name, 60), country:/^[A-Z]{2}$/.test(c) ? c : null, birth_date:bd, gender:GENDERS.some(g => g[0] === m.gender) ? m.gender : null };
}
const AUTH_ERR = {
  'Invalid login credentials':'E-mail ou mot de passe incorrect.',
  'Email not confirmed':'Ton compte n\'est pas encore confirmé.',
  'User already registered':'Un compte existe déjà avec cet e-mail. Connecte-toi.',
  'Anonymous sign-ins are disabled':'Entre une adresse e-mail et un mot de passe.',
  'Token has expired or is invalid':'Code incorrect ou expiré.',
  'Error sending confirmation email':'L\'e-mail n\'a pas pu partir. Vérifie la configuration SMTP (Brevo) dans Supabase.',
  'Email rate limit exceeded':'Trop d\'e-mails envoyés. Réessaie dans quelques minutes.',
};
const authErr = m => toast(AUTH_ERR[m] || (/only request this after (\d+) seconds/.exec(m) ? `Attends ${RegExp.$1} secondes avant de redemander un code.` : /password should be/i.test(m) ? 'Mot de passe trop faible : 6 caractères minimum.' : m), 'err');
const emailOk = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const busy = async (btn, fn) => { btn.disabled = true; btn.setAttribute('aria-busy', 'true'); try { await fn(); } catch(e){ toast(e.message || 'Erreur', 'err'); } finally { btn.disabled = false; btn.removeAttribute('aria-busy'); } };
function fieldErr(id, msg){ const el = $('#' + id); toast(msg, 'err'); if(el){ el.setAttribute('aria-invalid', 'true'); el.focus(); el.addEventListener('input', () => el.removeAttribute('aria-invalid'), { once:true }); } return false; }

function renderAuth(mode = authMode){
  authMode = mode; clearInterval(resendTick);
  if(mode === 'signup') return authSignup();
  if(mode === 'otp') return authOtp();
  $('#root').innerHTML = `<div class="auth"><div class="box">
    ${appIcon(84)}
    <h2 class="wordmark" style="font-size:38px">VOW<i></i></h2>
    <p>Objectifs, habitudes, planning, journal et coach IA.<br>Tout au même endroit.</p>
    <form id="alog" novalidate>
      <div class="group"><input id="ae" type="email" placeholder="Adresse e-mail" autocomplete="email" aria-label="Adresse e-mail" value="${esc(authEmail)}"><input id="ap" type="password" placeholder="Mot de passe" autocomplete="current-password" aria-label="Mot de passe"></div>
      <div style="margin-top:18px;display:flex;flex-direction:column;gap:10px"><button class="btn" id="ain">Se connecter</button><button class="btn gray" type="button" id="aup">Créer un compte</button></div>
    </form>
  </div></div>`;
  $('#aup').onclick = () => { const e = $('#ae').value.trim(); if(e) signupDraft.email = e; renderAuth('signup'); };
  $('#alog').onsubmit = e => { e.preventDefault();
    const email = $('#ae').value.trim(), password = $('#ap').value;
    if(!emailOk(email)) return fieldErr('ae', 'Entre une adresse e-mail valide.');
    if(!password) return fieldErr('ap', 'Entre ton mot de passe.');
    busy($('#ain'), async () => {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if(!error) return;
      if(error.message === 'Email not confirmed'){
        authEmail = email;
        const r = await sb.auth.resend({ type:'signup', email });
        toast(r.error ? 'Ton compte n\'est pas encore confirmé. Entre le code reçu par e-mail.' : 'Ton compte n\'est pas encore confirmé. On t\'a renvoyé un code.');
        if(!r.error) resendAt = Date.now() + 60000;
        return renderAuth('otp');
      }
      authErr(error.message);
    });
  };
}

/* Birth-date wheel: three swipeable columns (day, month, year). The .wheel element's .value is 'YYYY-MM-DD', or '' until all three are chosen. */
const MONTHS_S = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'], WH = 40;
function dateWheel(id, label, val){
  const yMax = new Date().getFullYear() - 13, [Y, M, D] = (val || '').split('-').map(Number);
  const col = (name, items, cur) => `<div class="wcol" role="spinbutton" tabindex="0" aria-label="${name}" data-cur="${cur || ''}"><div class="wit ph" data-v="" aria-hidden="true">${name}</div>${items.map(([v, t]) => `<div class="wit" data-v="${v}" aria-hidden="true">${t}</div>`).join('')}</div>`;
  return `<span class="lbl" id="${id}-l">${label}</span><div class="wheel" id="${id}" role="group" aria-labelledby="${id}-l" tabindex="-1" data-val="${esc(val || '')}">
    ${col('Jour', Array.from({ length:31 }, (_, i) => [i + 1, i + 1]), D)}${col('Mois', MONTHS_S.map((t, i) => [i + 1, t]), M)}${col('Année', Array.from({ length:98 }, (_, i) => [yMax - i, yMax - i]), Y)}</div>`;
}
function bindWheels(){
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  $$('.wheel').forEach(w => {
    const cols = [...w.querySelectorAll('.wcol')], at = c => Math.max(0, Math.min(c.children.length - 1, Math.round(c.scrollTop / WH)));
    const go = (c, i, anim) => c.scrollTo({ top:Math.max(0, Math.min(c.children.length - 1, i)) * WH, behavior:anim && smooth ? 'smooth' : 'instant' });
    const sync = () => {
      cols.forEach(c => { const i = at(c); [...c.children].forEach((x, j) => x.classList.toggle('on', j === i)); c.setAttribute('aria-valuetext', i ? c.children[i].textContent : 'non choisi'); });
      const [d, m, y] = cols.map(c => +c.children[at(c)].dataset.v || 0);
      if(d && m && y && d > new Date(y, m, 0).getDate()) return go(cols[0], new Date(y, m, 0).getDate(), true);
      const v = d && m && y ? `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}` : '';
      if(v !== w.value){ w.value = v; w.dispatchEvent(new Event('input')); }
    };
    w.value = w.dataset.val;
    cols.forEach(c => {
      go(c, [...c.children].findIndex(x => x.dataset.v === c.dataset.cur), false);
      let t; c.addEventListener('scroll', () => { clearTimeout(t); t = setTimeout(sync, 70); }, { passive:true });
      c.addEventListener('click', e => { const it = e.target.closest('.wit'); if(it) go(c, [...c.children].indexOf(it), true); });
      c.addEventListener('keydown', e => { const n = { ArrowDown:1, ArrowUp:-1, PageDown:5, PageUp:-5, Home:-999, End:999 }[e.key];
        if(n){ e.preventDefault(); go(c, at(c) + n, true); } });
    });
    sync();
  });
}
function authSignup(){
  const d = signupDraft;
  $('#root').innerHTML = `<div class="auth"><div class="box wide">
    ${appIcon(56)}
    <h2>Créer ton compte</h2>
    <p>Quelques infos pour personnaliser VOW. Elles restent privées.</p>
    <form id="asign" class="af" novalidate>
      <div class="row2">
        <div><label for="sf">Prénom</label><input id="sf" autocomplete="given-name" maxlength="40" value="${esc(d.first_name || '')}" required></div>
        <div><label for="sl">Nom <span class="opt">(facultatif)</span></label><input id="sl" autocomplete="family-name" maxlength="60" value="${esc(d.last_name || '')}"></div>
      </div>
      <div><label for="sc">Pays</label><select id="sc" autocomplete="country" required>${countryOptions(d.country ?? guessCountry())}</select></div>
      <div>${dateWheel('sbd', 'Date de naissance', d.birth_date)}</div>
      <div><span class="lbl" id="sgl">Genre <span class="opt">(facultatif)</span></span><div class="gpick" role="group" aria-labelledby="sgl">${[['homme', 'male', 'Homme'], ['femme', 'female', 'Femme']].map(([v, i, t]) => `<button type="button" class="gbtn" data-g="${v}" aria-label="${t}" aria-pressed="${d.gender === v}">${ic(i, 22, 2)}</button>`).join('')}</div></div>
      <div><label for="se">Adresse e-mail</label><input id="se" type="email" autocomplete="email" value="${esc(d.email || '')}" required></div>
      <div><label for="sp">Mot de passe <span class="opt">(6 caractères minimum)</span></label><input id="sp" type="password" autocomplete="new-password" minlength="6" required></div>
      <button class="btn" id="sgo" style="margin-top:6px">Recevoir mon code</button>
      <button class="tlink" type="button" id="sback">J'ai déjà un compte</button>
    </form>
  </div></div>`;
  const read = () => Object.assign(signupDraft, { first_name:$('#sf').value.trim(), last_name:$('#sl').value.trim(), country:$('#sc').value, birth_date:$('#sbd').value, gender:$('.gbtn[aria-pressed=true]')?.dataset.g || '', email:$('#se').value.trim() });
  $('#sback').onclick = () => { read(); authEmail = signupDraft.email; renderAuth('login'); };
  bindWheels();
  $$('.gbtn').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; $$('.gbtn').forEach(x => x.setAttribute('aria-pressed', x === b && on)); });
  $('#sf').focus();
  $('#asign').onsubmit = e => { e.preventDefault();
    const v = read(), password = $('#sp').value;
    if(!v.first_name) return fieldErr('sf', 'Entre ton prénom.');
    if(!v.country) return fieldErr('sc', 'Choisis ton pays.');
    if(!v.birth_date) return fieldErr('sbd', 'Entre ta date de naissance.');
    const age = ageOf(v.birth_date);
    if(!(age >= 13)) return fieldErr('sbd', 'Il faut avoir au moins 13 ans pour utiliser VOW.');
    if(age > 110) return fieldErr('sbd', 'Vérifie ta date de naissance.');
    if(!emailOk(v.email)) return fieldErr('se', 'Entre une adresse e-mail valide.');
    if(password.length < 6) return fieldErr('sp', 'Le mot de passe doit faire au moins 6 caractères.');
    busy($('#sgo'), async () => {
      const info = cleanInfo(v);
      const { data, error } = await sb.auth.signUp({ email:v.email, password, options:{ data:info, emailRedirectTo:location.origin + location.pathname } });
      if(error) return authErr(error.message);
      authEmail = v.email;
      if(data.session) return;                                   // email confirmation is off: already signed in
      if(data.user && Array.isArray(data.user.identities) && !data.user.identities.length){
        toast('Un compte existe déjà avec cet e-mail. Connecte-toi.', 'err'); return renderAuth('login');
      }
      resendAt = Date.now() + 60000;
      renderAuth('otp');
    });
  };
}

function authOtp(){
  $('#root').innerHTML = `<div class="auth"><div class="box">
    ${appIcon(56)}
    <h2>Vérifie ta boîte mail</h2>
    <p>On a envoyé un code à <b>${esc(authEmail)}</b>.<br>Entre-le ici pour activer ton compte.</p>
    <form id="aotp" class="af" novalidate>
      <div><label for="oc" class="sr">Code reçu par e-mail</label><input id="oc" class="otp-in" inputmode="numeric" autocomplete="one-time-code" maxlength="10" placeholder="••••••" aria-describedby="ohint"></div>
      <p class="small muted" id="ohint" style="margin:0;text-align:center">Pas reçu ? Regarde dans tes spams.</p>
      <button class="btn" id="ogo">Valider</button>
      <div class="otp-links"><button class="tlink" type="button" id="ore"></button><button class="tlink" type="button" id="oback">Changer d'adresse</button></div>
    </form>
  </div></div>`;
  const inp = $('#oc'), re = $('#ore');
  inp.focus();
  inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, 10); };
  const tick = () => { const s = Math.ceil((resendAt - Date.now()) / 1000); re.disabled = s > 0; re.textContent = s > 0 ? `Renvoyer le code (${s} s)` : 'Renvoyer le code'; if(s <= 0) clearInterval(resendTick); };
  clearInterval(resendTick); resendTick = setInterval(tick, 1000); tick();
  re.onclick = () => busy(re, async () => {
    const { error } = await sb.auth.resend({ type:'signup', email:authEmail });
    if(error) return authErr(error.message);
    resendAt = Date.now() + 60000; tick(); toast('Nouveau code envoyé.');
  });
  $('#oback').onclick = () => { signupDraft.email = authEmail; renderAuth('signup'); };
  $('#aotp').onsubmit = e => { e.preventDefault();
    const token = inp.value;
    if(token.length < 6) return fieldErr('oc', 'Entre le code complet reçu par e-mail.');
    busy($('#ogo'), async () => {
      let { error } = await sb.auth.verifyOtp({ email:authEmail, token, type:'email' });
      if(error) ({ error } = await sb.auth.verifyOtp({ email:authEmail, token, type:'signup' }));
      if(error) return authErr(error.message);
      clearInterval(resendTick); toast('Compte activé. Bienvenue !');   // onAuthStateChange takes over
    });
  };
}

