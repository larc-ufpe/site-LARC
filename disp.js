const DIAS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'];
const SLOTS = ['08h-10h', '10h-12h', '12h-14h', '14h-16h', '16h-18h', '18h-20h', '20h-21h'];
const EQUIPES = ['Controle', 'Robótica'];

// Painel de contagem (horários x dias). rows = linhas de availability_official
function painelDisp(rows) {
  window.__disp = rows;
  const nomes = (d, s) => rows.filter(r => r.grid?.[d + '|' + s]);
  const mx = Math.max(1, ...DIAS.flatMap(d => SLOTS.map(s => nomes(d, s).length)));
  return `<div style="overflow-x:auto"><table class="heat"><tr><th>Horário</th>${DIAS.map(d => `<th>${d}</th>`).join('')}</tr>${
    SLOTS.map(s => `<tr><th>${s}</th>${DIAS.map(d => {
      const l = nomes(d, s), a = l.length / mx;
      return `<td class="cel" style="--a:${(a * .9).toFixed(2)};color:var(--${a > .45 ? 'fundo' : 'titulo'})" title="${esc(l.map(r => r.member_name).join(', '))}">${l.length}</td>`;
    }).join('')}</tr>`).join('')}</table></div>`;
}
function consultaDisp() {
  return `<div class="barra" data-cb><select aria-label="Dia">${DIAS.map(d => `<option>${d}</option>`).join('')}</select><select aria-label="Horário">${SLOTS.map(s => `<option>${s}</option>`).join('')}</select><button type="button" class="alt" data-cons>Ver quem está disponível</button><span data-out></span></div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-cons]');
  if (!b) return;
  const box = b.closest('[data-cb]'), [d, s] = [...box.querySelectorAll('select')].map(x => x.value);
  const l = (window.__disp || []).filter(r => r.grid?.[d + '|' + s]);
  box.querySelector('[data-out]').innerHTML = l.length
    ? `${l.length} disponíveis: ${l.map(r => esc(r.member_name) + ' (' + esc(r.team || '') + ')').join(', ')}`
    : 'Ninguém disponível neste horário.';
});
