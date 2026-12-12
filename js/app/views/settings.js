/* ---------- Réglages ---------- */
VIEWS.settings = () => {
  const st = S.profile.settings || {}, theme = ls.get('theme') || 'auto', L = levelInfo();
  const styles = ['chaleureux, direct et motivant, orienté action','exigeant et sans détour, style coach sportif','calme et réfléchi, style mentor stoïcien',"fun et énergique, avec de l'humour"];
  $('#main').innerHTML = `
  ${head('Réglages', esc(user.email))}
  <div style="max-width:720px">
    <div class="eyebrow">Profil</div>
    <div class="group">
      <div class="cell">${sq('user','#8E8E93',30)}<span class="lab">Prénom</span><input id="pname" value="${esc(S.profile.display_name)}" placeholder="Ton prénom"></div>
      <div class="cell">${sq('timer','#40C8E0',30)}<span class="lab">Objectif de focus quotidien</span><select id="fgoal">${[30,45,60,90,120,180,240].map(m=>`<option value="${m}" ${focusGoal()===m?'selected':''}>${durLabel(m)}</option>`).join('')}</select></div>
    </div>
    <div class="eyebrow">Coach IA</div>
    <div class="group">
      <div class="cell">${sq('sparkles','#0A84FF',30)}<span class="lab">Nom du coach</span><input id="cname" value="${esc(st.coach_name||'Olivia')}"></div>
      <div class="cell">${sq('users','#BF5AF2',30)}<span class="lab">Style</span><select id="cstyle">${styles.map(s=>`<option value="${esc(s)}" ${st.coach_style===s?'selected':''}>${cap(s.split(',')[0])}</option>`).join('')}</select></div>
    </div>
    <div class="footnote">Les modifications sont enregistrées automatiquement.</div>

    <div class="eyebrow">Intelligence artificielle · Groq</div>
    <div class="group">
      <div class="cell">${sq('zap','#FF9F0A',30)}<span class="lab">Clé API</span><input id="gkey" type="password" value="${esc(ls.get('groq_key')||'')}" placeholder="gsk_..." style="max-width:55%"></div>
      <div class="cell">${sq('bulb','#FFD60A',30)}<span class="lab">Modèle<small id="gmodelHint">Chargement des modèles…</small></span><input id="gmodel" list="models" value="${esc(getModel())}" style="max-width:55%"><datalist id="models"></datalist></div>
    </div>
    <div class="footnote">Clé gratuite sur <a href="https://console.groq.com/keys" target="_blank" rel="noopener">console.groq.com/keys</a>. Elle reste uniquement dans ce navigateur.</div>
    <div class="row" style="margin-top:14px"><button class="btn" id="gsave" hidden>Enregistrer</button><button class="btn gray" id="gtest">${ic('zap',15)}Tester la connexion</button></div>

    <div class="eyebrow">Apparence</div>
    <div class="group"><div class="cell">${sq('moon','#5E5CE6',30)}<span class="lab">Thème</span><div class="seg">${[['auto','Auto'],['light','Clair'],['dark','Sombre']].map(([k,l])=>`<button data-theme="${k}" class="${theme===k?'on':''}">${l}</button>`).join('')}</div></div></div>
    <div class="footnote">Raccourcis clavier : <span class="kbd">1</span>–<span class="kbd">9</span> pour naviguer, <span class="kbd">N</span> pour créer, <span class="kbd">Échap</span> pour fermer.</div>

    <div class="eyebrow">Données</div>
    <div class="group">
      <button class="cell btnc" id="wheel" style="color:var(--text)">${sq('compass','#5E5CE6',30)}<span class="lab">Roue de la vie</span>${ic('chevR',16)}</button>
      <button class="cell btnc" id="export" style="color:var(--text)">${sq('download','#30D158',30)}<span class="lab">Exporter mes données (JSON)</span>${ic('chevR',16)}</button>
    </div>
    <div class="eyebrow">Compte</div>
    <div class="group"><button class="cell btnc red plain" id="logout">Se déconnecter</button></div>
    <div class="footnote" style="text-align:center;margin-top:26px">VOW · ${L.name} · ${L.xp} XP</div>
  </div>`;
  groqModels().then(ids => { if(!$('#models')) return; $('#models').innerHTML = ids.map(id=>`<option value="${esc(id)}">`).join(''); $('#gmodelHint').textContent = ids.length ? `${ids.length} modèles disponibles` : (ls.get('groq_key') ? 'Impossible de lister les modèles' : 'Ajoute une clé pour voir les modèles'); }).catch(()=>{});
  const saveProfile = async () => {
    const settings = { ...(S.profile.settings||{}), coach_name:$('#cname').value.trim()||'Olivia', coach_style:$('#cstyle').value, focus_goal:+$('#fgoal').value };
    try { const d = await q(sb.from('profiles').update({ display_name:$('#pname').value.trim(), settings }).eq('id',user.id).select().single());
      S.profile = { ...S.profile, ...d }; S.profile.settings ||= {}; S.profile.life_wheel ||= {}; toast('Enregistré'); renderSide(); } catch {}
  };
  ['#pname','#cname','#cstyle','#fgoal'].forEach(s => $(s).onchange = saveProfile);
  $('#gkey').onchange = $('#gmodel').onchange = () => $('#gsave').click();
  $('#gsave').onclick = () => { ls.set('groq_key',$('#gkey').value.trim()); ls.set('groq_model',$('#gmodel').value.trim()||CONFIG.DEFAULT_MODEL); toast('Réglages IA enregistrés'); };
  $('#gtest').onclick = async e => { const b = e.currentTarget; b.disabled = true; $('#gsave').click(); try{ await groq([{role:'user',content:'Réponds juste: OK'}]); toast(`Groq fonctionne · ${getModel()}`); }catch(err){ toast(err.message,'err'); } b.disabled = false; };
  $$('[data-theme]').forEach(b => b.onclick = () => { ls.set('theme', b.dataset.theme); applyTheme(); render(); });
  $('#wheel').onclick = editWheel;
  $('#export').onclick = () => { const blob = new Blob([JSON.stringify({exported_at:new Date().toISOString(), ...S}, null, 2)], {type:'application/json'}); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `vow-export-${localDate()}.json`; a.click(); };
  $('#logout').onclick = () => sb.auth.signOut();
};
