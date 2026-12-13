/* ---------- Auth: login, detailed signup, email code (OTP) ---------- */
let authMode = location.hash === '#signup' ? 'signup' : 'login', authEmail = '', resendAt = 0, resendTick = null;
const signupDraft = {};
const COUNTRY_TOP = ['MA', 'FR', 'DZ', 'TN', 'BE', 'CH', 'CA', 'SN', 'CI'];
let countryCache = null;
function countryList(){
  if(countryCache) return countryCache;
  let dn; try { dn = new Intl.DisplayNames(['fr'], { type:'region', fallback:'none' }); } catch { return countryCache = COUNTRY_TOP.map(c => [c, c]); }
  // skip groupings and old codes that repeat a current country's name (FX = France, UK = Royaume-Uni, SU = Russie…)
  const skip = new Set(['EU', 'EZ', 'UN', 'QO', 'XA', 'XB', 'ZZ', 'AC', 'CP', 'DG', 'EA', 'IC', 'TA', 'CQ', 'AN', 'BU', 'CS', 'DD', 'DY', 'FX', 'HV', 'NH', 'RH', 'SU', 'TP', 'UK', 'VD', 'YD', 'YU', 'ZR']), out = [];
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
/* Sign-up screen: green storm sky drawn in SVG (fractal noise, 3 masked cloud layers, low lime glow) behind a glass card. */
const SKY_LAYERS = [
  [1, '0 0 0 0 .043  0 0 0 0 .102  0 0 0 0 .031  2.4 0 0 0 -.75', 3, [[0, '#fff'], [.5, '#000']]],
  [2, '0 0 0 0 .184  0 0 0 0 .290  0 0 0 0 .071  2.4 0 0 0 -.85', 11, [[.12, '#000'], [.5, '#fff'], [.85, '#000']]],
  [3, '1.04 0 0 0 .166  .99 0 0 0 .307  .78 0 0 0 -.069  2.6 0 0 0 -.95', 23, [[.45, '#000'], [1, '#fff']]],
];
const SKY = `<svg class="sky-bg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false"><defs>
  <linearGradient id="skyG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071105"/><stop offset=".55" stop-color="#1b2d0b"/><stop offset="1" stop-color="#4f6c17"/></linearGradient>
  <radialGradient id="skyR" cx=".5" cy=".92" r=".5"><stop offset="0" stop-color="#e4ff7a" stop-opacity=".5"/><stop offset="1" stop-color="#e4ff7a" stop-opacity="0"/></radialGradient>
  ${SKY_LAYERS.map(([n, m, seed, stops]) => `<filter id="skyF${n}" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.002 0.0055" numOctaves="6" seed="${seed}"/><feColorMatrix values="${m}"/></filter>
  <linearGradient id="skyL${n}" x1="0" y1="0" x2="0" y2="1">${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>
  <mask id="skyM${n}"><rect width="1600" height="1000" fill="url(#skyL${n})"/></mask>`).join('')}
  </defs><rect width="1600" height="1000" fill="url(#skyG)"/>${SKY_LAYERS.map(([n]) => `<rect width="1600" height="1000" filter="url(#skyF${n})" mask="url(#skyM${n})"/>`).join('')}<rect width="1600" height="1000" fill="url(#skyR)"/></svg>`;
const SOCIAL = {
  Google:'<path d="M12.48 10.92v3.28h7.84c-.24 1.84-.85 3.19-1.79 4.13-1.15 1.15-2.93 2.4-6.05 2.4-4.83 0-8.6-3.89-8.6-8.72s3.77-8.72 8.6-8.72c2.6 0 4.51 1.03 5.91 2.35l2.31-2.31C18.75 1.44 16.13 0 12.48 0 5.87 0 .31 5.39.31 12s5.56 12 12.17 12c3.57 0 6.27-1.17 8.37-3.36 2.16-2.16 2.84-5.21 2.84-7.67 0-.76-.05-1.47-.17-2.05H12.48z"/>',
  Facebook:'<path d="M9.1 23.69v-7.98H6.63v-3.67H9.1v-1.58c0-4.09 1.85-5.98 5.86-5.98.4 0 .96.04 1.47.1.41.05.81.11 1.14.2v3.32a8.6 8.6 0 0 0-.65-.03 26.8 26.8 0 0 0-.73-.01c-.71 0-1.26.1-1.68.31-.28.14-.51.35-.68.62-.26.42-.37 1-.37 1.75v1.3h3.92l-.39 2.1-.29 1.56h-3.24v8.25C19.4 23.24 24 18.18 24 12.04 24 5.42 18.63.04 12 .04S0 5.42 0 12.04c0 5.63 3.87 10.35 9.1 11.65z"/>',
  Apple:'<path d="M12.15 6.9c-.95 0-2.41-1.08-3.96-1.04-2.04.03-3.91 1.18-4.96 3.01-2.12 3.68-.55 9.1 1.52 12.09 1.01 1.45 2.21 3.09 3.79 3.04 1.52-.07 2.09-.99 3.94-.99 1.83 0 2.35.99 3.96.95 1.64-.03 2.68-1.48 3.68-2.95 1.16-1.69 1.64-3.33 1.66-3.42-.04-.01-3.18-1.22-3.22-4.86-.03-3.04 2.48-4.49 2.6-4.56-1.43-2.09-3.62-2.32-4.39-2.38-2-.16-3.68 1.09-4.61 1.09zm3.38-3.07c.84-1.01 1.4-2.43 1.25-3.83-1.21.05-2.66.81-3.53 1.82-.78.9-1.45 2.34-1.27 3.71 1.34.1 2.72-.69 3.56-1.7z"/>',
};
function authSignup(){
  const d = signupDraft, I19 = n => ic(n, 19, 1.7);
  const fld = (id, icon, ph, attrs) => `<label class="fld">${icon ? I19(icon) : ''}<span class="sr">${ph}</span><input id="${id}" placeholder="${ph}" ${attrs}></label>`;
  $('#root').innerHTML = `<div class="auth sky">${SKY}
  <header class="sky-top"><span class="sky-brand">${appIcon(40)}<span>VOW</span></span><button type="button" class="sky-link" id="slog">J'ai déjà un compte</button></header>
  <section class="box glass" aria-labelledby="sT">
    ${appIcon(68)}
    <h2 id="sT">Créer ton compte</h2>
    <p>Organise ta journée, ton argent et ton sport, et garde le cap sur tes promesses.</p>
    <form id="asign" class="af" novalidate>
      <div class="row2">
        ${fld('sf', 'user', 'Prénom', `autocomplete="given-name" maxlength="40" required value="${esc(d.first_name || '')}"`)}
        ${fld('sl', '', 'Nom (facultatif)', `autocomplete="family-name" maxlength="60" value="${esc(d.last_name || '')}"`)}
      </div>
      <div class="row2">
        <label class="fld">${I19('globe')}<span class="sr">Pays</span><select id="sc" autocomplete="country" required>${countryOptions(d.country ?? guessCountry())}</select></label>
        <button type="button" class="fld fbtn" id="sbdb" aria-expanded="false" aria-controls="sbdp">${I19('calendar')}<span class="sr">Date de naissance :</span><span id="sbdt"></span></button>
      </div>
      <div class="wpan" id="sbdp" hidden>${dateWheel('sbd', 'Date de naissance', d.birth_date)}</div>
      <div class="grow" role="group" aria-labelledby="sgl"><span class="lbl" id="sgl">Genre <span class="opt">(facultatif)</span></span>${[['homme', 'male', 'Homme'], ['femme', 'female', 'Femme']].map(([v, i, t]) => `<button type="button" class="gbtn" data-g="${v}" aria-pressed="${d.gender === v}">${ic(i, 18, 1.8)}<span>${t}</span></button>`).join('')}</div>
      ${fld('se', 'mail', 'Adresse e-mail', `type="email" autocomplete="email" required value="${esc(d.email || '')}"`)}
      <label class="fld">${I19('lock')}<span class="sr">Mot de passe</span><input id="sp" type="password" placeholder="Mot de passe (6+ caractères)" autocomplete="new-password" minlength="6" required><button type="button" class="eye" id="seye" aria-label="Afficher le mot de passe" aria-pressed="false">${I19('eyeoff')}</button></label>
      <button class="btn cta" id="sgo">Recevoir mon code</button>
      <p class="sky-or">ou continuer avec</p>
      <div class="socials">${Object.entries(SOCIAL).map(([n, p]) => `<button type="button" class="soc" data-n="${n}" aria-label="Continuer avec ${n}"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">${p}</svg></button>`).join('')}</div>
      <p class="sky-foot">Déjà membre ? <button type="button" class="sky-in" id="sback">J'ai déjà un compte</button></p>
    </form>
  </section></div>`;
  const w = $('#sbd'), pan = $('#sbdp'), db = $('#sbdb'), dt = $('#sbdt');
  const bd = () => w.value ?? w.dataset.val;
  const showDate = () => { const v = bd(); dt.textContent = v ? v.split('-').reverse().join('/') : 'jj/mm/aaaa'; dt.classList.toggle('ph', !v); };
  let bound = false;
  const openDate = (open = pan.hidden) => { pan.hidden = !open; db.setAttribute('aria-expanded', open); if(open && !bound){ bound = true; bindWheels(); } };
  w.addEventListener('input', showDate); showDate();
  db.onclick = () => openDate();
  const read = () => Object.assign(signupDraft, { first_name:$('#sf').value.trim(), last_name:$('#sl').value.trim(), country:$('#sc').value, birth_date:bd(), gender:$('.gbtn[aria-pressed=true]')?.dataset.g || '', email:$('#se').value.trim() });
  $('#sback').onclick = $('#slog').onclick = () => { read(); authEmail = signupDraft.email; renderAuth('login'); };
  $$('.gbtn').forEach(b => b.onclick = () => { const on = b.getAttribute('aria-pressed') !== 'true'; $$('.gbtn').forEach(x => x.setAttribute('aria-pressed', x === b && on)); });
  $('#seye').onclick = e => { const b = e.currentTarget, on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', on ? 'Masquer le mot de passe' : 'Afficher le mot de passe'); b.innerHTML = I19(on ? 'eye' : 'eyeoff'); $('#sp').type = on ? 'text' : 'password'; };
  $$('.soc').forEach(b => b.onclick = () => toast(`La connexion avec ${b.dataset.n} arrive bientôt. Utilise ton e-mail pour l'instant.`));
  // Chrome opens the country list upward when the field sits low; scroll first so it opens below (CSS keeps it there).
  const room = () => { const r = $('#sc').getBoundingClientRect(), need = 300 - (innerHeight - r.bottom); if(need > 0) scrollBy({ top:need, behavior:'instant' }); };
  $('#sc').addEventListener('pointerdown', room); $('#sc').addEventListener('keydown', e => { if([' ', 'Enter', 'ArrowDown', 'ArrowUp'].includes(e.key)) room(); });
  $('#sf').focus();
  const dateErr = msg => { openDate(true); return fieldErr('sbd', msg); };
  $('#asign').onsubmit = e => { e.preventDefault();
    const v = read(), password = $('#sp').value;
    if(!v.first_name) return fieldErr('sf', 'Entre ton prénom.');
    if(!v.country) return fieldErr('sc', 'Choisis ton pays.');
    if(!v.birth_date) return dateErr('Entre ta date de naissance.');
    const age = ageOf(v.birth_date);
    if(!(age >= 13)) return dateErr('Il faut avoir au moins 13 ans pour utiliser VOW.');
    if(age > 110) return dateErr('Vérifie ta date de naissance.');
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

