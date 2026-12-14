const $ = id => document.getElementById(id);

// Cinemática inversa de 2 elos
const L1 = 100, L2 = 90, B = { x: 200, y: 250 };
function mover(x, y) {
  const dx = x - B.x, dy = y - B.y;
  const d = Math.min(L1 + L2, Math.max(L1 - L2, Math.hypot(dx, dy)));
  const c = Math.max(-1, Math.min(1, (d*d - L1*L1 - L2*L2) / (2*L1*L2)));
  const q2 = (dx < 0 ? -1 : 1) * Math.acos(c);
  const q1 = Math.atan2(dy, dx) - Math.atan2(L2*Math.sin(q2), L1 + L2*Math.cos(q2));
  const c1 = { x: B.x + L1*Math.cos(q1), y: B.y + L1*Math.sin(q1) };
  const p = { x: c1.x + L2*Math.cos(q1+q2), y: c1.y + L2*Math.sin(q1+q2) };
  const set = (id, o) => Object.entries(o).forEach(([k, v]) => $(id).setAttribute(k, v));
  set('elo1', { x1: B.x, y1: B.y, x2: c1.x, y2: c1.y });
  set('elo2', { x1: c1.x, y1: c1.y, x2: p.x, y2: p.y });
  set('cotovelo', { cx: c1.x, cy: c1.y });
  set('ponta', { cx: p.x, cy: p.y });
  const graus = r => Math.round(r * 180 / Math.PI);
  $('angulos').textContent = `θ1 = ${graus(-q1)}°   θ2 = ${graus(-q2)}°`;
}
mover(300, 130);
addEventListener('pointermove', e => {
  const m = $('braco').getScreenCTM();
  if (!m) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  mover(p.x, p.y);
});

if (CONFIG.inscricaoUrl) { $('inscricao').href = CONFIG.inscricaoUrl; $('inscricao').hidden = false; }

const link = (u, t) => safeUrl(u) ? `<a href="${safeUrl(u)}" target="_blank" rel="noopener">${t}</a>` : '';
const img = (u, alt) => safeUrl(u) ? `<img src="${safeUrl(u)}" alt="${esc(alt)}" loading="lazy">` : '';

async function carregar(tabela, ordem, alvo, render) {
  const el = $(alvo);
  try {
    if (!db) throw new Error(configError);
    const { data, error } = await db.from(tabela).select('*').order(ordem);
    if (error) throw error;
    render(data, el);
  } catch (e) {
    console.error(tabela, e);
    el.innerHTML = `<p class="erro">Erro ao carregar "${tabela}": ${esc(e.message)}</p>`;
  }
}
const vazio = '<p>Nada publicado por enquanto.</p>';

carregar('team', 'sort_order', 'lista-equipe', (d, el) => el.innerHTML = d.map(m =>
  `<article class="card">${img(m.photo_url, m.name)}<h3>${esc(m.name)}</h3><p>${esc(m.role)}</p></article>`).join('') || vazio);

let projetos = [], filtro = 'Todos';
function mostrarProjetos() {
  const lista = projetos.filter(p => filtro === 'Todos' || p.area === filtro);
  const grupos = [...new Set(lista.map(p => p.category || 'Outros'))];
  $('lista-projetos').innerHTML = grupos.map(g => `<h3>${esc(g)}</h3><div class="grid">${
    lista.filter(p => (p.category || 'Outros') === g).map(p =>
      `<article class="card">${img(p.image_url, p.title)}<h3>${esc(p.title)}</h3><p>${esc(p.description)}</p>${link(p.link_url, 'Abrir link')}${link(p.file_url, 'Baixar documento')}</article>`
    ).join('')}</div>`).join('') || vazio;
}
carregar('projects', 'id', 'lista-projetos', d => { projetos = d; mostrarProjetos(); });
$('filtros').addEventListener('click', e => {
  if (e.target.tagName !== 'BUTTON') return;
  filtro = e.target.textContent;
  [...$('filtros').children].forEach(b => b.setAttribute('aria-pressed', b === e.target));
  mostrarProjetos();
});

carregar('documents', 'title', 'lista-documentos', (d, el) => el.innerHTML = d.map(x =>
  `<li><strong>${esc(x.title)}</strong> ${link(x.file_url, 'Abrir PDF')}<br>${esc(x.description)}</li>`).join('') || `<li>${vazio}</li>`);

carregar('events', 'event_date', 'lista-eventos', (d, el) => {
  const hoje = new Date().toLocaleDateString('sv');
  el.innerHTML = d.map(x => {
    const data = x.event_date ? String(x.event_date).slice(0, 10).split('-').reverse().join('/') : 'A definir';
    const passou = x.event_date && String(x.event_date) < hoje;
    return `<li class="${passou ? 'passado' : ''}"><strong>${esc(data)}: ${esc(x.title)}</strong>${passou ? ' (encerrado)' : ''}<br>${esc(x.location)} ${esc(x.description)}</li>`;
  }).join('') || `<li>${vazio}</li>`;
});
