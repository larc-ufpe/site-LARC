const $ = id => document.getElementById(id);
const AREAS = ['Todas', 'Robótica', 'Controle', 'Automação'];
const CATS = ['Congressos', 'Plantas Didáticas', 'Apresentações Internas'];
let projetos = [], filtroArea = 'Todas', filtroBusca = '';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => {
  if (!u) return '';
  const s = String(u).trim();
  if (/^https?:\/\//i.test(s) || /^\.?\//i.test(s)) return s;
  return '';
};
const safeEmail = em => {
  const s = String(em || '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
};

function aplicarContatos() {
  const ig = safeUrl(CONFIG?.instagram);
  const li = safeUrl(CONFIG?.linkedin);
  const gh = safeUrl(CONFIG?.github);
  const em = safeEmail(CONFIG?.email);

  if ($('ln-instagram')) {
    if (ig) { $('ln-instagram').href = ig; $('ln-instagram').hidden = false; }
    else $('ln-instagram').hidden = true;
  }
  if ($('ln-linkedin')) {
    if (li) { $('ln-linkedin').href = li; $('ln-linkedin').hidden = false; }
    else $('ln-linkedin').hidden = true;
  }
  if ($('ln-github')) {
    if (gh) { $('ln-github').href = gh; $('ln-github').hidden = false; }
    else $('ln-github').hidden = true;
  }
  if ($('ln-email')) {
    if (em) { $('ln-email').href = `mailto:${em}`; $('ln-email').textContent = em; $('ln-email').hidden = false; }
    else $('ln-email').hidden = true;
  }
}

function renderPilulas() {
  if (!$('pilulas')) return;
  $('pilulas').innerHTML = AREAS.map(a =>
    `<button type="button" class="pilula ${a === filtroArea ? 'ativa' : ''}" data-area="${esc(a)}" aria-pressed="${a === filtroArea}">${esc(a)}</button>`
  ).join('');
}

function renderPastas() {
  if (!$('pastas')) return;
  const q = filtroBusca.trim().toLowerCase();
  const itens = projetos.filter(p => {
    const okArea = filtroArea === 'Todas' || (p.area || '').toLowerCase() === filtroArea.toLowerCase();
    const okBusca = !q || `${p.title || ''} ${p.description || ''} ${p.area || ''} ${p.category || ''}`.toLowerCase().includes(q);
    return okArea && okBusca;
  });

  $('pastas').innerHTML = CATS.map(cat => {
    const lista = itens.filter(p => (p.category || 'Congressos') === cat);
    return `<section class="pasta">
      <h3>${esc(cat)} (${lista.length})</h3>
      ${lista.length ? `<div class="grade-cards">${lista.map(p => {
        const img = safeUrl(p.image_url);
        return `<article class="card-projeto" data-proj-id="${esc(p.id)}" tabindex="0" role="button" aria-label="Ver detalhes de ${esc(p.title)}">
          ${img ? `<div class="thumb" style="background-image:url('${esc(img)}')"></div>` : '<div class="thumb sem-img"></div>'}
          <div class="corpo">
            <span class="badge">${esc(p.area || 'Geral')}</span>
            <h4>${esc(p.title)}</h4>
            <p>${esc(p.description || '')}</p>
          </div>
        </article>`;
      }).join('')}</div>` : '<p class="vazio">Nenhum item nesta categoria.</p>'}
    </section>`;
  }).join('');
}

function abrirModalProjeto(id) {
  const p = projetos.find(x => String(x.id) === String(id));
  if (!p || !$('modal') || !$('modal-corpo')) return;
  const img = safeUrl(p.image_url);
  const link = safeUrl(p.link_url);
  const doc = safeUrl(p.file_url);
  $('modal-corpo').innerHTML = `
    ${img ? `<img src="${esc(img)}" alt="${esc(p.title)}" class="modal-img">` : ''}
    <span class="badge">${esc(p.area || 'Geral')} · ${esc(p.category || '')}</span>
    <h3>${esc(p.title)}</h3>
    <p>${esc(p.description || '')}</p>
    <div class="barra">
      ${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">Abrir link externo</a>` : ''}
      ${doc ? `<a class="btn alt" href="${esc(doc)}" target="_blank" rel="noopener" download>Baixar documento</a>` : ''}
    </div>`;
  $('modal').hidden = false;
}

function renderEventos(ev = []) {
  if (!$('lista-eventos')) return;
  $('lista-eventos').innerHTML = ev.length ? ev.map(e => `
    <article class="card">
      <strong>${esc(e.title)}</strong>
      ${e.event_date ? `<small> · ${esc(e.event_date)}</small>` : ''}
      ${e.location ? `<small> · ${esc(e.location)}</small>` : ''}
      ${e.description ? `<p>${esc(e.description)}</p>` : ''}
    </article>
  `).join('') : '<p class="vazio">Nenhum evento cadastrado no momento.</p>';
}

function renderDocumentos(docs = []) {
  if (!$('lista-documentos')) return;
  $('lista-documentos').innerHTML = docs.length ? docs.map(d => {
    const url = safeUrl(d.file_url);
    return `<article class="card">
      <strong>${esc(d.title)}</strong>
      ${d.description ? `<p>${esc(d.description)}</p>` : ''}
      ${url ? `<a class="btn alt" href="${esc(url)}" target="_blank" rel="noopener">Abrir PDF</a>` : ''}
    </article>`;
  }).join('') : '<p class="vazio">Nenhum documento público disponível.</p>';
}

function renderEquipe(team = []) {
  if (!$('lista-direcao')) return;
  const ordenados = [...team].sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || Number(a.id) - Number(b.id));
  $('lista-direcao').innerHTML = ordenados.length ? ordenados.map(m => {
    const foto = safeUrl(m.photo_url);
    return `<article class="membro-card">
      ${foto ? `<img src="${esc(foto)}" alt="${esc(m.name)}" class="foto-membro">` : '<div class="foto-membro sem-img"></div>'}
      <strong>${esc(m.name)}</strong>
      <span>${esc(m.role || '')}</span>
    </article>`;
  }).join('') : '<p class="vazio">Direção ainda não cadastrada.</p>';
}

async function carregarTudo() {
  aplicarContatos();
  renderPilulas();
  renderPastas();
  renderEventos([]);
  renderDocumentos([]);
  renderEquipe([]);

  if (!db) {
    console.warn(configError);
    return;
  }

  const [resProj, resEv, resDocs, resTeam] = await Promise.allSettled([
    db.from('projects').select('*').order('id', { ascending: false }),
    db.from('events').select('*').order('event_date', { ascending: true }),
    db.from('documents').select('*').order('id', { ascending: false }),
    db.from('team').select('*')
  ]);

  if (resProj.status === 'fulfilled' && !resProj.value.error) {
    projetos = resProj.value.data || [];
    renderPastas();
  }
  if (resEv.status === 'fulfilled' && !resEv.value.error) {
    renderEventos(resEv.value.data || []);
  }
  if (resDocs.status === 'fulfilled' && !resDocs.value.error) {
    const docsPublicos = (resDocs.value.data || []).filter(d => (d.audience || 'publico') === 'publico');
    renderDocumentos(docsPublicos);
  }
  if (resTeam.status === 'fulfilled' && !resTeam.value.error) {
    renderEquipe(resTeam.value.data || []);
  }
}

if ($('pilulas')) {
  $('pilulas').addEventListener('click', e => {
    const btn = e.target.closest('[data-area]');
    if (!btn) return;
    filtroArea = btn.dataset.area;
    renderPilulas();
    renderPastas();
  });
}

if ($('busca-projetos')) {
  $('busca-projetos').addEventListener('input', e => {
    filtroBusca = e.target.value;
    renderPastas();
  });
}

if ($('pastas')) {
  $('pastas').addEventListener('click', e => {
    const card = e.target.closest('[data-proj-id]');
    if (card) abrirModalProjeto(card.dataset.projId);
  });
  $('pastas').addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      const card = e.target.closest('[data-proj-id]');
      if (card) { e.preventDefault(); abrirModalProjeto(card.dataset.projId); }
    }
  });
}

if ($('modal-fechar')) {
  $('modal-fechar').addEventListener('click', () => { $('modal').hidden = true; });
}
if ($('modal')) {
  $('modal').addEventListener('click', e => {
    if (e.target === $('modal')) $('modal').hidden = true;
  });
}

carregarTudo();
