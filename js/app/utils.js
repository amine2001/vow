/* ---------- Utils ---------- */
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const safeUrl = u => /^https?:\/\//i.test((u ?? '').toString().trim()) ? u.toString().trim() : '';  // blocks javascript: links
const esc = s => (s ?? '').toString().replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ls = { get:k=>{try{return localStorage.getItem(k)}catch{return null}}, set:(k,v)=>{try{localStorage.setItem(k,v)}catch{}}, del:k=>{try{localStorage.removeItem(k)}catch{}} };
function localDate(d = new Date()){ const z = new Date(d.getTime() - d.getTimezoneOffset()*60000); return z.toISOString().slice(0,10); }
function addDays(dateStr, n){ const d = new Date(dateStr+'T12:00:00'); d.setDate(d.getDate()+n); return localDate(d); }
function daysBetween(a, b){ return Math.round((new Date(b+'T12:00:00') - new Date(a+'T12:00:00'))/86400000); }
function daysUntil(dateStr){ return dateStr ? daysBetween(localDate(), dateStr) : null; }
const dow = d => new Date(d+'T12:00:00').getDay();
function fmtDate(s, o={day:'numeric',month:'short',year:'numeric'}){ if(!s) return ''; return new Date(s.length>10?s:s+'T12:00:00').toLocaleDateString('fr-FR',o); }
const cap = s => s ? s[0].toUpperCase()+s.slice(1) : s;
const toMin = t => +t.slice(0,2)*60 + +t.slice(3,5);
const fromMin = m => String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const fmtTime = t => t ? t.slice(0,5) : '';
const durLabel = m => m>=60 ? `${Math.floor(m/60)} h${m%60?' '+String(m%60).padStart(2,'0'):''}` : `${m} min`;
const cv = n => getComputedStyle(document.body).getPropertyValue(n).trim();
const uc = () => cv('--accent'); /* brand: every item uses the accent color */
function hexA(hex, a){ const h = (hex||'#8E8E93').replace('#',''); const n = parseInt(h.length===3?h.split('').map(c=>c+c).join(''):h,16); return `rgba(${n>>16&255},${n>>8&255},${n&255},${a})`; }
function toast(msg, type='', action=null){ const d=document.createElement('div'); d.className=type; d.setAttribute('role','status'); d.innerHTML = ic(type==='err'?'alert':'check',16,2.4)+`<span>${esc(msg)}</span>`; if(action){ const b=document.createElement('button'); b.type='button'; b.textContent=action.label; b.onclick=()=>{ action.fn(); d.remove(); }; d.appendChild(b); d.classList.add('act'); } $('#toast').appendChild(d); setTimeout(()=>{ d.style.transition='opacity .3s,transform .3s'; d.style.opacity='0'; d.style.transform='translateY(-10px)'; setTimeout(()=>d.remove(),300); }, action ? 5000 : 3400); }
function md(t){
  let h = esc(t||'');
  h = h.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(^|\n)#{1,4} (.+)/g,'$1<b>$2</b>');
  h = h.replace(/(^|\n)[-•*] (.+)/g,'$1• $2');
  return h.trim().split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g,'<br>')}</p>`).join('');
}

/* ---------- Constants ---------- */
const CATS = ['Santé','Carrière','Finances','Relations','Apprentissage','Personnel','Loisirs','Spiritualité'];
const CAT_ICON = {'Santé':'heart','Carrière':'briefcase','Finances':'wallet','Relations':'users','Apprentissage':'graduation','Personnel':'user','Loisirs':'palette','Spiritualité':'leaf'};
const CAT_COLOR = {'Santé':'#FF375F','Carrière':'#0A84FF','Finances':'#30D158','Relations':'#FF9F0A','Apprentissage':'#5E5CE6','Personnel':'#8E8E93','Loisirs':'#BF5AF2','Spiritualité':'#40C8E0'};
const WHEEL = ['Santé','Carrière','Finances','Relations','Développement','Loisirs','Environnement','Spiritualité'];
const COLORS = ['#0A84FF','#30D158','#FF9F0A','#FF375F','#BF5AF2','#5E5CE6','#40C8E0','#FF453A','#FFD60A','#AC8E68'];
const ICONS = ['check','flag','clock','calendar','droplet','bookOpen','dumbbell','run','bed','coffee','leaf','heart','bulb','code','music','pencil','wallet','users','sun','moon','timer','target','star','flame','graduation','briefcase','palette'];
const TOD = [['morning','Matin','sunrise'],['afternoon','Après-midi','sun'],['evening','Soir','sunset'],['any','À tout moment','clock']];
const DOWS = ['Dim','Lun','Mar','Mer','Jeu','Ven','Sam'];
const WEEK_ORDER = [1,2,3,4,5,6,0];
const MOODS = [['mood1','Difficile','#FF453A'],['mood2','Bof','#FF9F0A'],['mood3','Neutre','#FFD60A'],['mood4','Bien','#64D2FF'],['mood5','Excellent','#30D158']];
const ENERGY = [['bat1','Épuisé'],['bat2','Bas'],['bat3','Correct'],['bat4','Bon'],['bat5','Au top']];

/* ---------- Theme ---------- */
function applyTheme(){
  const t = ls.get('theme') || 'auto';
  const light = t==='light' || (t==='auto' && matchMedia('(prefers-color-scheme: light)').matches);
  document.body.classList.toggle('light', light);
  document.querySelector('meta[name=theme-color]').content = light ? '#FAFAF7' : '#0E0F12';
}
applyTheme();

