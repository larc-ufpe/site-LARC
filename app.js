const $ = id => document.getElementById(id);
// Preencha os links das redes (vazio = o link fica escondido)
const LINKS = { instagram: '', github: 'https://github.com/larc-ufpe', linkedin: '', email: 'larc.dee@ufpe.br' };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Navegação por páginas (#/projetos, #/selecao, #/documentos, #/eventos)
const ROTAS = { '/projetos': 'projetos', '/selecao': 'selecao', '/documentos': 'documentos', '/eventos': 'eventos' };
const TITULOS = { home: 'LARC UFPE | Liga Acadêmica de Robótica e Controle', projetos: 'Atividades e projetos | LARC UFPE', selecao: 'Processo seletivo | LARC UFPE', documentos: 'Documentos | LARC UFPE', eventos: 'Calendário e eventos | LARC UFPE' };
let primeiraRota = true;
function rota() {
  const p = ROTAS[location.hash.replace(/^#/, '')] || 'home';
  document.title = TITULOS[p];
  document.querySelectorAll('.pagina').forEach(s => { s.hidden = s.dataset.p !== p; });
  document.querySelectorAll('nav a[data-p]').forEach(a => a.setAttribute('aria-current', a.dataset.p === p ? 'page' : 'false'));
  scrollTo(0, 0);
  const h = document.querySelector(`.pagina[data-p="${p}"] h1, .pagina[data-p="${p}"] h2`);
  if (h && !primeiraRota) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
  primeiraRota = false;
}
addEventListener('hashchange', rota);
rota();

// Braço robótico de 2 elos (cinemática inversa)
const L1 = 100, L2 = 90, B = { x: 200, y: 250 };
function mover(x, y) {
  const dx = x - B.x, dy = y - B.y;
  const d = Math.min(L1 + L2, Math.max(L1 - L2, Math.hypot(dx, dy)));
  const c = Math.max(-1, Math.min(1, (d * d - L1 * L1 - L2 * L2) / (2 * L1 * L2)));
  const q2 = (dx < 0 ? -1 : 1) * Math.acos(c);
  const q1 = Math.atan2(dy, dx) - Math.atan2(L2 * Math.sin(q2), L1 + L2 * Math.cos(q2));
  const c1 = { x: B.x + L1 * Math.cos(q1), y: B.y + L1 * Math.sin(q1) };
  const p = { x: c1.x + L2 * Math.cos(q1 + q2), y: c1.y + L2 * Math.sin(q1 + q2) };
  const set = (id, o) => Object.entries(o).forEach(([k, v]) => $(id).setAttribute(k, v));
  set('elo1', { x1: B.x, y1: B.y, x2: c1.x, y2: c1.y });
  set('elo2', { x1: c1.x, y1: c1.y, x2: p.x, y2: p.y });
  set('cotovelo', { cx: c1.x, cy: c1.y });
  set('ponta', { cx: p.x, cy: p.y });
}
let alvo = { x: 300, y: 130 };
const irPara = (x, y) => { alvo = { x, y }; mover(x, y); };
irPara(300, 130);
$('braco').addEventListener('pointermove', e => {
  const m = $('braco').getScreenCTM();
  if (!m) return;
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
  irPara(p.x, p.y);
});

$('braco').addEventListener('keydown', e => {
  const passo = { ArrowLeft: [-15, 0], ArrowRight: [15, 0], ArrowUp: [0, -15], ArrowDown: [0, 15] }[e.key];
  if (!passo) return;
  e.preventDefault();
  irPara(Math.max(20, Math.min(380, alvo.x + passo[0])), Math.max(40, Math.min(262, alvo.y + passo[1])));
});
document.addEventListener('click', e => { if (e.target.closest('.pular')) { e.preventDefault(); $('paginas').focus(); } });

// Rodapé, inscrição
$('ano').textContent = new Date().getFullYear();
Object.entries(LINKS).forEach(([k, v]) => {
  const a = $('ln-' + k);
  if (v) a.href = k === 'email' ? 'mailto:' + v : v; else a.hidden = true;
});
if (CONFIG.inscricaoUrl) $('inscricao').href = CONFIG.inscricaoUrl; else $('inscricao').hidden = true;

const repetir = {};
const erroAmigavel = alvo => `<p class="erro">Não foi possível carregar esta seção agora. <button type="button" class="alt" data-retry="${alvo}">Tentar de novo</button></p>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-retry]'); if (b && repetir[b.dataset.retry]) { $(b.dataset.retry).innerHTML = 'Carregando…'; repetir[b.dataset.retry](); } });
async function carregar(tabela, ordem, alvo, render) {
  const el = $(alvo);
  try {
    if (!db) throw new Error(configError);
    const { data, error } = await db.from(tabela).select('*').order(ordem);
    if (error) throw error;
    render(data, el);
  } catch (e) {
    console.error(tabela, e);
    repetir[alvo] = () => carregar(tabela, ordem, alvo, render);
    el.innerHTML = erroAmigavel(alvo);
  }
}
const vazio = '<p>Nada publicado por enquanto.</p>';
const abrir = (u, t) => safeUrl(u) ? `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${t}</a>` : '';

carregar('team', 'sort_order', 'lista-equipe', (d, el) => el.innerHTML = d.map(m =>
  `<article><div class="foto">${safeUrl(m.photo_url) ? `<img src="${esc(safeUrl(m.photo_url))}" alt="${esc(m.name)}" loading="lazy">` : esc((m.name || '?').trim()[0])}</div><h4>${esc(m.name)}</h4><p>${esc(m.role)}</p></article>`).join('') || vazio);

// Projetos em pastas
let projetos = [], cat = null, area = 'Todas';
const ORDEM = ['Congressos', 'Plantas Didáticas', 'Apresentações Internas'];
function mostrarProjetos() {
  const cats = [...new Set(projetos.map(p => p.category || 'Outros'))].sort((a, b) => (ORDEM.indexOf(a) + 99) % 99 - (ORDEM.indexOf(b) + 99) % 99);
  if (!cats.includes(cat)) cat = cats[0];
  $('pilulas').innerHTML = cats.map(c => `<button aria-pressed="${c === cat}" data-cat="${esc(c)}">${esc(c)}</button>`).join('');
  const l = projetos.filter(p => (p.category || 'Outros') === cat && (area === 'Todas' || p.area === area));
  $('pastas').innerHTML = l.map(p => `<article class="pasta" tabindex="0" role="button" data-id="${p.id}">${safeUrl(p.image_url) ? `<img src="${esc(safeUrl(p.image_url))}" alt="" loading="lazy">` : `<span class="sub">${esc(p.area)}</span>`}<h3>${esc(p.title)}</h3></article>`).join('') || vazio;
}
function abrirPasta(id) {
  const p = projetos.find(x => String(x.id) === String(id));
  if (!p) return;
  $('modal-corpo').innerHTML = `<h3>${esc(p.title)}</h3>${safeUrl(p.image_url) ? `<img src="${esc(safeUrl(p.image_url))}" alt="${esc(p.title)}">` : ''}<p>${esc(p.description)}</p>
  <div class="acoes">${safeUrl(p.link_url) ? `<a class="btn" href="${esc(safeUrl(p.link_url))}" target="_blank" rel="noopener">Abrir link</a>` : ''}${safeUrl(p.file_url) ? `<a class="btn sec" href="${esc(safeUrl(p.file_url))}" target="_blank" rel="noopener">Baixar documento</a>` : ''}</div>`;
  $('modal').showModal();
}
carregar('projects', 'id', 'pastas', d => { projetos = d; mostrarProjetos(); });
$('pilulas').addEventListener('click', e => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; mostrarProjetos(); } });
$('area').addEventListener('change', e => { area = e.target.value; mostrarProjetos(); });
$('pastas').addEventListener('click', e => { const c = e.target.closest('.pasta'); if (c) abrirPasta(c.dataset.id); });
$('pastas').addEventListener('keydown', e => { const c = e.target.closest('.pasta'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abrirPasta(c.dataset.id); } });
$('modal').addEventListener('click', e => { if (e.target === $('modal') || e.target.closest('.fechar')) $('modal').close(); });

// Documentos públicos (audience === 'publico')
async function carregarDocumentosPublicos() {
  const el = $('lista-documentos');
  try {
    if (!db) throw new Error(configError);
    let { data, error } = await db
      .from('documents')
      .select('*')
      .eq('audience', 'publico')
      .order('title');
    if (error && /audience/i.test(error.message)) {
      ({ data, error } = await db.from('documents').select('*').order('title'));
    }
    if (error) throw error;
    const docs = (data || []).filter(x => !x.audience || x.audience === 'publico');
    el.innerHTML = docs.length
      ? docs.map(x => `<div class="linha"><span>${esc(x.title)}${x.description ? `<small>${esc(x.description)}</small>` : ''}</span><span>${abrir(x.file_url, /\.pdf($|\?)/i.test(x.file_url || '') ? 'PDF' : 'Abrir')}</span></div>`).join('')
      : `<div class="linha">${vazio}</div>`;
  } catch (e) {
    console.error('documents', e);
    repetir['lista-documentos'] = carregarDocumentosPublicos;
    el.innerHTML = erroAmigavel('lista-documentos');
  }
}
carregarDocumentosPublicos();

carregar('events', 'event_date', 'lista-eventos', (d, el) => {
  const hoje = new Date().toLocaleDateString('sv');
  const futuros = d.filter(x => !x.event_date || String(x.event_date) >= hoje), passados = d.filter(x => x.event_date && String(x.event_date) < hoje);
  el.innerHTML = [...futuros, ...passados].map(x => {
    const [, m, dia] = String(x.event_date || '').slice(0, 10).split('-');
    const passou = x.event_date && String(x.event_date) < hoje;
    return `<article class="ev ${passou ? 'passado' : ''}"><div class="dia">${dia || '--'}<span class="mes">${m ? MESES[+m - 1] : ''}</span></div><div><strong>${esc(x.title)}${passou ? ' <small>(encerrado)</small>' : ''}</strong>${esc([x.description, x.location].filter(Boolean).join(', '))}</div></article>`;
  }).join('') || vazio;
});
