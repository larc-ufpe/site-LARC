const $ = id => document.getElementById(id);
// Preencha os links das redes (vazio = o link fica escondido)
const LINKS = { instagram: '', github: 'https://github.com/larc-ufpe', linkedin: '', email: 'larc.dee@ufpe.br' };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

// Navegação por páginas (#/projetos, #/selecao, #/documentos, #/eventos)
const ROTAS = { '/projetos': 'projetos', '/selecao': 'selecao', '/inscricao': 'inscricao', '/documentos': 'documentos', '/eventos': 'eventos' };
const TITULOS = { home: 'LARC UFPE | Liga Acadêmica de Robótica e Controle', projetos: 'Atividades e projetos | LARC UFPE', selecao: 'Processo seletivo | LARC UFPE', inscricao: 'Inscrição | LARC UFPE', documentos: 'Documentos | LARC UFPE', eventos: 'Calendário e eventos | LARC UFPE' };
let primeiraRota = true;
function rota() {
  const p = ROTAS[location.hash.replace(/^#/, '')] || 'home';
  document.title = TITULOS[p];
  document.querySelectorAll('.pagina').forEach(s => { s.hidden = s.dataset.p !== p; });
  document.querySelectorAll('nav a[data-p]').forEach(a => a.setAttribute('aria-current', a.dataset.p === p || (p === 'inscricao' && a.dataset.p === 'selecao') ? 'page' : 'false'));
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

// ---- Processo seletivo (ciclo ativo e formulário de inscrição)
let cicloSel = null;
const dataBR = d => new Date(d).toLocaleDateString('pt-BR');
const VERSAO_INSC = 'selecao-2026-12';
function mostrarCiclo() {
  const agora = Date.now(), c = cicloSel;
  const aberto = !!c && agora >= new Date(c.opens_at) && agora <= new Date(c.closes_at);
  const edital = c && safeUrl(c.edital_url) ? ` <a href="${esc(safeUrl(c.edital_url))}" target="_blank" rel="noopener">Ver edital</a>` : '';
  if (aberto) {
    $('sel-status').innerHTML = `<div class="sel-faixa"><p><strong>Inscrições abertas</strong> até ${dataBR(c.closes_at)}${c.vagas ? ` · ${c.vagas} vagas` : ''}.${edital}</p></div>`;
    $('inscricao').hidden = false;
    $('insc-intro').textContent = `Preencha o formulário até ${dataBR(c.closes_at)}. Leva cerca de 5 minutos.`;
    $('insc-form').hidden = $('insc-ok').hidden ? false : true;
  } else if (!c && CONFIG.inscricaoUrl) {
    $('sel-status').innerHTML = '';
    $('inscricao').href = CONFIG.inscricaoUrl; $('inscricao').target = '_blank'; $('inscricao').rel = 'noopener'; $('inscricao').hidden = false;
    $('insc-intro').textContent = 'As inscrições são feitas em formulário externo.';
  } else {
    $('sel-status').innerHTML = '<div class="sel-faixa"><p><strong>Inscrições encerradas no momento.</strong> Acompanhe nosso Instagram e e-mail para o próximo processo seletivo.</p></div>';
    $('inscricao').hidden = true;
    $('insc-intro').textContent = 'As inscrições não estão abertas no momento.';
    $('insc-form').hidden = true;
  }
}
async function carregarCiclo() {
  try {
    if (!db) throw new Error(configError);
    const { data, error } = await db.from('selection_cycles').select('*').eq('is_active', true).maybeSingle();
    if (error) throw error;
    cicloSel = data;
  } catch (e) {
    console.error('selection_cycles', e);
    repetir['sel-status'] = carregarCiclo;
    $('sel-status').innerHTML = erroAmigavel('sel-status');
    $('insc-intro').textContent = 'Não foi possível verificar as inscrições agora. Tente de novo em instantes.';
    return;
  }
  mostrarCiclo();
}
function erroInscricao(err) {
  const m = String(err && err.message || '');
  if (err && err.code === '23505') return 'Já recebemos uma inscrição com este e-mail neste processo seletivo.';
  if (err && err.code === '42501') return 'As inscrições não estão abertas no momento.';
  if (/Muitas inscrições|Limite de inscrições/.test(m)) return m;
  if (err && err.code === '23514') return 'Confira os campos: algum valor está fora do permitido.';
  return 'Não foi possível enviar agora. Tente de novo em instantes.';
}
$('insc-form').addEventListener('submit', async e => {
  e.preventDefault();
  const f = e.target, v = Object.fromEntries(new FormData(f)), botao = f.querySelector('button'), aviso = $('insc-msg');
  if (v.website) return;
  const areas = [...f.querySelectorAll('[name=areas]:checked')].map(x => x.value);
  if (!areas.length) { aviso.className = 'erro'; aviso.textContent = 'Escolha pelo menos uma área de interesse.'; return; }
  if (!cicloSel) { aviso.className = 'erro'; aviso.textContent = 'As inscrições não estão abertas no momento.'; return; }
  botao.disabled = true; aviso.className = ''; aviso.textContent = 'Enviando…';
  try {
    const id = crypto.randomUUID();
    const { error } = await db.from('applications').insert({
      id, cycle_id: cicloSel.id, full_name: v.full_name.trim(), email: v.email.trim().toLowerCase(), phone: v.phone.trim(),
      course: v.course.trim() || null, period: v.period.trim() || null, areas, weekly_hours: Number(v.weekly_hours),
      motivation: v.motivation.trim(), experience: v.experience.trim() || null, links: v.links.trim() || null, consent_version: VERSAO_INSC });
    if (error) throw error;
    f.reset(); f.hidden = true; aviso.textContent = '';
    $('protocolo').textContent = id.slice(0, 8).toUpperCase();
    $('insc-ok').hidden = false; scrollTo(0, 0);
  } catch (err) {
    console.error('applications', err);
    aviso.className = 'erro'; aviso.textContent = erroInscricao(err); botao.disabled = false;
  }
});
carregarCiclo();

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
  $('pastas').innerHTML = l.map(p => { const fs = fotosDe(p), capa = safeUrl(p.image_url) || (fs[0] && fs[0].thumb); return `<article class="pasta" tabindex="0" role="button" data-id="${p.id}">${fs.length > 1 ? `<span class="pasta-fotos">${fs.length} fotos</span>` : ''}${capa ? `<img src="${esc(capa)}" alt="" loading="lazy">` : `<span class="sub">${esc(p.area)}</span>`}<h3>${esc(p.title)}</h3></article>`; }).join('') || vazio;
}
function abrirPasta(id) {
  const p = projetos.find(x => String(x.id) === String(id));
  if (!p) return;
  const fotos = fotosDe(p);
  gal = { fotos, i: 0, titulo: p.title };
  const midiaHtml = fotos.length > 1
    ? `<div class="gal"><div class="gal-palco"><button type="button" class="gal-btn gal-ant" data-gal="-1" aria-label="Foto anterior">‹</button><img id="gal-img" alt="" draggable="false"><button type="button" class="gal-btn gal-prox" data-gal="1" aria-label="Próxima foto">›</button></div>
       <p id="gal-leg" class="gal-leg" aria-live="polite"></p>
       <div class="gal-tiras">${fotos.map((f, k) => `<button type="button" class="gal-tira" data-foto="${k}" aria-label="Foto ${k + 1}"><img src="${esc(f.thumb)}" alt="" loading="lazy"></button>`).join('')}</div></div>`
    : fotos.length ? `<img src="${esc(fotos[0].url)}" alt="${esc(p.title)}">` : '';
  $('modal').classList.toggle('largo', fotos.length > 1);
  $('modal-corpo').innerHTML = `<h3>${esc(p.title)}</h3>${midiaHtml}<p>${esc(p.description)}</p>
  <div class="acoes">${safeUrl(p.link_url) ? `<a class="btn" href="${esc(safeUrl(p.link_url))}" target="_blank" rel="noopener">Abrir link</a>` : ''}${safeUrl(p.file_url) ? `<a class="btn sec" href="${esc(safeUrl(p.file_url))}" target="_blank" rel="noopener">Baixar documento</a>` : ''}</div>`;
  $('modal').showModal();
  if (fotos.length > 1) mostrarFoto(0);
}
$('modal').addEventListener('click', e => {
  const g = e.target.closest('[data-gal]'), t = e.target.closest('[data-foto]');
  if (g) mostrarFoto(gal.i + Number(g.dataset.gal));
  if (t) mostrarFoto(Number(t.dataset.foto));
});
$('modal').addEventListener('keydown', e => {
  if (gal.fotos.length > 1 && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); mostrarFoto(gal.i + (e.key === 'ArrowRight' ? 1 : -1)); }
});
let xIni = null;
$('modal').addEventListener('pointerdown', e => { xIni = e.target.closest('.gal-palco') && !e.target.closest('button') ? e.clientX : null; });
$('modal').addEventListener('pointerup', e => {
  if (xIni === null) return;
  const dx = e.clientX - xIni; xIni = null;
  if (Math.abs(dx) > 50) mostrarFoto(gal.i + (dx < 0 ? 1 : -1));
});
let midia = {};
async function carregarMidia() {
  try {
    if (!db) return;
    const { data, error } = await db.from('project_media').select('id,project_id,url,thumb_url,caption,position').order('position').order('id');
    if (error) throw error;
    midia = {};
    for (const m of data) (midia[m.project_id] = midia[m.project_id] || []).push(m);
    mostrarProjetos();
  } catch (e) { console.warn('project_media', e); }
}
function fotosDe(p) {
  const l = (midia[p.id] || []).filter(m => safeUrl(m.url)).map(m => ({ url: safeUrl(m.url), thumb: safeUrl(m.thumb_url) || safeUrl(m.url), legenda: m.caption || '' }));
  const capa = safeUrl(p.image_url);
  if (capa && !l.some(f => f.url === capa)) l.unshift({ url: capa, thumb: capa, legenda: '' });
  return l;
}
let gal = { fotos: [], i: 0, titulo: '' };
function mostrarFoto(i) {
  const n = gal.fotos.length;
  if (!n) return;
  gal.i = (i + n) % n;
  const f = gal.fotos[gal.i], img = $('gal-img');
  img.src = f.url; img.alt = f.legenda || `${gal.titulo}, foto ${gal.i + 1}`;
  $('gal-leg').textContent = `${gal.i + 1} / ${n}${f.legenda ? ' · ' + f.legenda : ''}`;
  document.querySelectorAll('.gal-tira').forEach((b, k) => b.setAttribute('aria-current', k === gal.i ? 'true' : 'false'));
  new Image().src = gal.fotos[(gal.i + 1) % n].url;
}
carregar('projects', 'id', 'pastas', d => { projetos = d; mostrarProjetos(); carregarMidia(); });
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
