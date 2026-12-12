
let lastDay = localDate();
setInterval(() => {
  if(!user || !$('#main')) return;
  const d = localDate();
  if(d !== lastDay){ if(selDay===lastDay) selDay = d; if(jDay===lastDay){ jDay = d; jMonth = d.slice(0,7); } lastDay = d; render(); return; }
  const busy = $('#overlay').classList.contains('on') || window._askDone || ['INPUT','TEXTAREA','SELECT'].includes(document.activeElement?.tagName);
  if(view==='today' && !busy) render();
}, 60000);
document.addEventListener('visibilitychange', () => { if(document.visibilityState==='visible' && T.running) tick(); });

boot();
