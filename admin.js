const $ = id => document.getElementById(id);

const CARGOS_DIRECAO = [
  'Presidente(a)',
  'Vice-Presidente(a)',
  'Secretário(a)',
  'Diretor(a) de Marketing e Comunicação',
  'Diretor(a) de Pesquisa',
  'Diretor(a) de Extensão'const $ = id => document.getElementById(id);

const CARGOS_DIRECAO = [
  'Presidente(a)',
  'Vice-Presidente(a)',
  'Secretário(a)',
  'Diretor(a) de Marketing e Comunicação',
  'Diretor(a) de Pesquisa',
  'Diretor(a) de Extensão'
];

// [coluna, rótulo, tipo, opções ou formatos aceitos]
const TABELAS = {
  projects: { nome: 'Projetos', campos: [['title','Título'],['description','Descrição','textarea'],
    ['area','Área','select',['Robótica','Controle','Automação']],
    ['category','Categoria','select',['Congressos','Plantas Didáticas','Apresentações Internas']],
    ['image_url','Imagem','file','image/*'],['link_url','Link externo','url'],['file_url','Documento','file','.pdf,.ppt,.pptx,.doc,.docx']] },
  events: { nome: 'Eventos', campos: [['title','Título'],['event_date','Data','date'],['location','Local'],['description','Descrição','textarea']] },
  documents: { nome: 'Documentos', campos: [['title','Título'],['description','Descrição','textarea'],
    ['audience','Visibilidade','select',['publico','participante']],['file_url','PDF','file','.pdf']] },
  profiles: { nome: 'Permissões', campos: [['name','Nome'],['role','Perfil','select',['participante','admin']],['aprovado','Aprovado','select',['true','false']]] },
  disp: { nome: 'Disponibilidade', campos: [], custom: true },
  com: { nome: 'Membros e avisos', campos: [], custom: true },
  team: { nome: 'Direção', campos: [['name','Nome'],['role','Cargo','select', CARGOS_DIRECAO],['sort_order','Ordem','number'],['photo_url','Foto','file','image/*']] }
};
let tabela = 'projects', editando = null, registrosAtuais = [];

// Estado do ajuste de foto (Direção)
const CROP_SIZE = 240;
let cropState = null;

function status(msg, erro) {
  $('status').textContent = msg;
  $('status').className = erro ? 'erro' : '';
}
async function tentar(acao) {
  try {
    if (!db) throw new Error(configError);
    await acao();
  } catch (e) {
    console.error(e);
    status('Erro: ' + e.message, true);
  }
}
const checar = ({ data, error }) => { if (error) throw error; return data; };

async function sessao(s) {
  if (!s) {
    location.replace('./participante.html');
    return;
  }
  const p = checar(await db.from('profiles').select('role').eq('id', s.user.id).maybeSingle());
  if (p?.role !== 'admin') {
    location.replace('./participante.html');
    return;
  }
  $('painel').hidden = $('sair').hidden = false;
  abrir(tabela);
}

function cargosOcupados(excetoId = null) {
  if (tabela !== 'team') return new Set();
  return new Set(
    registrosAtuais
      .filter(r => r.role && String(r.id) !== String(excetoId ?? ''))
      .map(r => r.role)
  );
}

function ordemDoCargo(cargo) {
  const idx = CARGOS_DIRECAO.indexOf(cargo);
  return idx >= 0 ? idx + 1 : '';
}

function desenharCrop() {
  const canvas = $('crop-canvas');
  if (!canvas || !cropState) return;
  const ctx = canvas.getContext('2d');
  const { img, scale, baseScale, x, y } = cropState;
  const totalScale = baseScale * scale;
  const dw = img.naturalWidth * totalScale;
  const dh = img.naturalHeight * totalScale;
  const maxX = Math.max(0, (dw - CROP_SIZE) / 2);
  const maxY = Math.max(0, (dh - CROP_SIZE) / 2);
  cropState.x = Math.max(-maxX, Math.min(maxX, x));
  cropState.y = Math.max(-maxY, Math.min(maxY, y));
  ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
  ctx.drawImage(
    img,
    (CROP_SIZE - dw) / 2 + cropState.x,
    (CROP_SIZE - dh) / 2 + cropState.y,
    dw,
    dh
  );
}

function gerarBlobCrop(saida = 600) {
  return new Promise((resolve, reject) => {
    if (!cropState) { resolve(null); return; }
    const c = document.createElement('canvas');
    c.width = saida;
    c.height = saida;
    const ctx = c.getContext('2d');
    const fator = saida / CROP_SIZE;
    const { img, baseScale, scale, x, y } = cropState;
    const totalScale = baseScale * scale * fator;
    const dw = img.naturalWidth * totalScale;
    const dh = img.naturalHeight * totalScale;
    ctx.drawImage(
      img,
      (saida - dw) / 2 + x * fator,
      (saida - dh) / 2 + y * fator,
      dw,
      dh
    );
    c.toBlob(blob => {
      if (!blob) return reject(new Error('Não foi possível gerar a imagem recortada.'));
      resolve(new File([blob], (cropState.nome || 'foto').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  });
}

function iniciarCropper() {
  const fileEl = $('editor').elements.namedItem('photo_url');
  const box = $('crop-box');
  const canvas = $('crop-canvas');
  const zoomEl = $('crop-zoom');
  const resetEl = $('crop-reset');
  if (!fileEl || !box || !canvas || !zoomEl || !resetEl) return;

  cropState = null;
  let arrastando = false, startX = 0, startY = 0, origX = 0, origY = 0;

  fileEl.onchange = () => {
    const file = fileEl.files[0];
    if (!file) { cropState = null; box.hidden = true; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const baseScale = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight);
        cropState = { img, baseScale, scale: 1, x: 0, y: 0, nome: file.name };
        zoomEl.value = '1';
        box.hidden = false;
        desenharCrop();
      };
      img.onerror = () => status('Não foi possível carregar a imagem selecionada.', true);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  zoomEl.oninput = () => {
    if (!cropState) return;
    cropState.scale = parseFloat(zoomEl.value) || 1;
    desenharCrop();
  };

  resetEl.onclick = () => {
    if (!cropState) return;
    cropState.scale = 1;
    cropState.x = 0;
    cropState.y = 0;
    zoomEl.value = '1';
    desenharCrop();
  };

  canvas.onpointerdown = e => {
    if (!cropState) return;
    arrastando = true;
    startX = e.clientX;
    startY = e.clientY;
    origX = cropState.x;
    origY = cropState.y;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = e => {
    if (!arrastando || !cropState) return;
    cropState.x = origX + (e.clientX - startX);
    cropState.y = origY + (e.clientY - startY);
    desenharCrop();
  };
  const parar = () => { arrastando = false; canvas.style.cursor = 'grab'; };
  canvas.onpointerup = parar;
  canvas.onpointercancel = parar;
}

function formulario(reg) {
  editando = reg || null;
  cropState = null;
  const ocupados = cargosOcupados(reg?.id);

  $('editor').innerHTML = `<h2>${reg ? 'Editar registro' : 'Novo registro'}</h2>` +
    TABELAS[tabela].campos.map(([k, rotulo, tipo = 'text', op]) => {
      const v = esc(reg?.[k] ?? (tabela === 'documents' && k === 'audience' ? 'publico' : ''));
      let campo = `<input name="${k}" type="${tipo}" value="${v}" ${k === 'title' || k === 'name' ? 'required' : ''}>`;
      if (tipo === 'textarea') campo = `<textarea name="${k}" rows="4">${v}</textarea>`;
      if (tipo === 'select') {
        if (tabela === 'team' && k === 'role') {
          const opsHtml = op.map(o => {
            const usado = ocupados.has(o);
            const sel = String(reg?.[k]) === o ? 'selected' : '';
            return `<option value="${esc(o)}" ${sel} ${usado ? 'disabled' : ''}>${esc(o)}${usado ? ' (já ocupado)' : ''}</option>`;
          }).join('');
          campo = `<select name="${k}" required><option value="" ${!reg?.[k] ? 'selected' : ''} disabled>Selecione um cargo…</option>${opsHtml}</select>`;
        } else {
          const atualVal = reg?.[k] ?? (tabela === 'documents' && k === 'audience' ? 'publico' : '');
          campo = `<select name="${k}">${op.map(o => `<option value="${esc(o)}" ${String(atualVal) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
        }
      }
      if (tipo === 'file') {
        campo = `<input name="${k}" type="file" accept="${op}">${v ? '<small>Já há um arquivo. Envie outro só para substituir.</small>' : ''}`;
        if (tabela === 'team' && k === 'photo_url') {
          campo += `<div id="crop-box" hidden style="margin-top:.75rem;padding:.75rem;border:1px solid var(--aco,#334e68);border-radius:8px;max-width:280px">
            <small style="display:block;margin-bottom:.5rem">Arraste a foto para enquadrar e ajuste o zoom:</small>
            <canvas id="crop-canvas" width="${CROP_SIZE}" height="${CROP_SIZE}" style="display:block;width:${CROP_SIZE}px;height:${CROP_SIZE}px;border-radius:10px;cursor:grab;touch-action:none;background:#0a192f"></canvas>
            <label style="display:flex;align-items:center;gap:.5rem;margin-top:.6rem">Zoom
              <input id="crop-zoom" type="range" min="1" max="3" step="0.05" value="1" style="flex:1">
            </label>
            <button type="button" class="alt" id="crop-reset" style="margin-top:.5rem">Centralizar</button>
          </div>`;
        }
      }
      if (tabela === 'team' && k === 'sort_order') {
        const ordVal = reg?.sort_order ?? (reg?.role ? ordemDoCargo(reg.role) : '');
        campo = `<input name="${k}" type="number" value="${esc(ordVal)}" readonly placeholder="Automática pelo cargo">`;
      }
      return `<label>${rotulo}${campo}</label>`;
    }).join('') +
    `<button class="btn">Salvar</button>${reg ? '<button type="button" class="alt" id="cancelar">Cancelar</button>' : ''}`;

  if (tabela === 'team') {
    const roleEl = $('editor').elements.namedItem('role');
    const sortEl = $('editor').elements.namedItem('sort_order');
    if (roleEl && sortEl) {
      roleEl.onchange = () => {
        sortEl.value = ordemDoCargo(roleEl.value);
      };
    }
    iniciarCropper();
  }
  if (reg) $('cancelar').onclick = () => formulario();
}

async function listar() {
  const atual = tabela;
  let query = db.from(atual).select('*');
  if (atual === 'team') {
    query = query.order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true });
  } else {
    query = query.order('id', { ascending: false });
  }
  const dados = checar(await query);
  if (atual !== tabela) return;
  registrosAtuais = dados;

  if (atual === 'team') {
    formulario(editando);
  }

  $('registros').innerHTML = dados.map(r => {
    const extra = r.role
      ? ` (${esc(r.role)}${r.aprovado === false ? ', pendente' : ''})`
      : (atual === 'documents' ? ` [${esc(r.audience || 'publico')}]` : '');
    return `<li>${esc(r.title || r.name)}${extra} <button type="button" data-editar="${r.id}">Editar</button> <button type="button" class="alt" data-excluir="${r.id}">Excluir</button></li>`;
  }).join('') || '<li>Nenhum registro. Use o formulário acima.</li>';
  $('registros').onclick = e => {
    const { editar, excluir } = e.target.dataset;
    const reg = dados.find(r => String(r.id) === (editar || excluir));
    if (editar) { formulario(reg); $('editor').scrollIntoView(); }
    if (excluir && confirm('Excluir este registro?')) tentar(async () => {
      const apagados = checar(await db.from(atual).delete().eq('id', reg.id).select());
      if (!apagados.length) throw new Error('Nada foi excluído. Verifique as políticas RLS.');
      await removerArquivos([reg.image_url, reg.file_url, reg.photo_url]);
      status('Registro excluído.');
      editando = null;
      await listar();
      formulario();
    });
  };
}

async function enviar(arquivo) {
  const nome = arquivo.name.normalize('NFD').replace(/[^\w.-]+/g, '');
  const caminho = `${tabela}/${Date.now()}-${nome}`;
  checar(await db.storage.from(CONFIG.bucket).upload(caminho, arquivo));
  return db.storage.from(CONFIG.bucket).getPublicUrl(caminho).data.publicUrl;
}
async function removerArquivos(urls) {
  const caminhos = urls.map(u => u?.split(`/object/public/${CONFIG.bucket}/`)[1]).filter(Boolean).map(decodeURIComponent);
  if (caminhos.length) checar(await db.storage.from(CONFIG.bucket).remove(caminhos));
}

function abrir(nova) {
  tabela = nova;
  registrosAtuais = [];
  editando = null;
  cropState = null;
  $('abas').innerHTML = Object.entries(TABELAS).map(([k, t]) =>
    `<button type="button" data-aba="${k}" aria-pressed="${k === tabela}">${t.nome}</button>`).join('');
  $('registros').innerHTML = '';
  $('custom').innerHTML = '';
  $('editor').hidden = !!TABELAS[nova].custom;
  if (TABELAS[nova].custom) { $('editor').innerHTML = ''; tentar(CUSTOM[nova]); return; }
  formulario();
  tentar(listar);
}
$('abas').onclick = e => { if (e.target.dataset.aba) { status(''); abrir(e.target.dataset.aba); } };

$('editor').addEventListener('submit', () => tentar(async () => {
  const botao = $('editor').querySelector('.btn');
  const atual = tabela, reg = editando, novos = [], antigos = [], linha = {};
  if (atual === 'profiles' && !reg) throw new Error('Crie usuários em Authentication > Users no Supabase; aqui só se altera o perfil.');

  if (atual === 'team') {
    const cargoEscolhido = $('editor').elements.namedItem('role').value.trim();
    if (!cargoEscolhido) throw new Error('Selecione um cargo.');
    const ocupados = cargosOcupados(reg?.id);
    if (ocupados.has(cargoEscolhido)) throw new Error('Este cargo já está ocupado por outro membro.');
  }

  botao.disabled = true;
  status('Salvando…');
  try {
    for (const [k, , tipo] of TABELAS[atual].campos) {
      const el = $('editor').elements.namedItem(k);
      if (tipo !== 'file') linha[k] = el.value.trim() || null;
      else if (el.files[0]) {
        const arquivo = (atual === 'team' && k === 'photo_url' && cropState)
          ? await gerarBlobCrop(600)
          : el.files[0];
        linha[k] = await enviar(arquivo);
        novos.push(linha[k]);
        antigos.push(reg?.[k]);
      }
    }
    if (atual === 'team' && linha.role) {
      linha.sort_order = ordemDoCargo(linha.role);
    }
    const q = reg ? db.from(atual).update(linha).eq('id', reg.id) : db.from(atual).insert(linha);
    const salvos = checar(await q.select());
    if (!salvos.length) throw new Error('Nada foi salvo. Verifique as políticas RLS.');
  } catch (e) {
    await removerArquivos(novos).catch(console.error);
    botao.disabled = false;
    throw e;
  }
  await removerArquivos(antigos);
  status('Registro salvo.');
  abrir(atual);
}));

$('sair').onclick = () => tentar(async () => {
  const { error } = await db.auth.signOut();
  if (error) throw error;
  location.replace('./participante.html');
});
tentar(async () => sessao(checar(await db.auth.getSession()).session));

// ---- Disponibilidade (planilha oficial editável + aprovação) ----
let disp = [];
const resumoGrid = g => DIAS.map(d => `${d.slice(0, 3)}: ${SLOTS.filter(s => g?.[d + '|' + s]).join(', ') || '—'}`).join(' · ');
async function renderDisp() {
  const [of, subs] = (await Promise.all([
    db.from('availability_official').select('*').order('member_name'),
    db.from('availability_submissions').select('*').eq('status', 'pendente').order('created_at')])).map(checar);
  disp = of;
  const eq = v => EQUIPES.map(t => `<option ${t === v ? 'selected' : ''}>${t}</option>`).join('');
  $('custom').innerHTML = `<h2>Solicitações pendentes (${subs.length})</h2>` +
    (subs.map(s => `<div class="card"><strong>${esc(s.member_name)}</strong> (${esc(s.team)}) <small>${new Date(s.created_at).toLocaleString('pt-BR')}</small><p>${esc(resumoGrid(s.grid))}</p><button type="button" data-ap="${s.id}">Aprovar</button> <button type="button" class="alt" data-rj="${s.id}">Rejeitar</button></div>`).join('') || '<p>Nenhuma solicitação pendente.</p>') +
    `<h2>Planilha oficial</h2>${painelDisp(of)}${consultaDisp()}
    <h3>Base de dados (editável)</h3>
    <form id="novo" class="barra"><input name="n" placeholder="Nome do membro" required aria-label="Nome"><select name="t" aria-label="Equipe">${eq()}</select><button>Adicionar membro</button></form>
    <div style="overflow-x:auto"><table>${of.map(o => `<tr><th colspan="${SLOTS.length + 1}"><input value="${esc(o.member_name)}" data-nm="${o.id}" aria-label="Nome"> <select data-tm="${o.id}" aria-label="Equipe">${eq(o.team)}</select> <button type="button" class="alt" data-dm="${o.id}">Excluir</button></th></tr>
    <tr><th>Dia</th>${SLOTS.map(s => `<th>${s}</th>`).join('')}</tr>${DIAS.map(d => `<tr><td>${d}</td>${SLOTS.map(s => `<td><input type="checkbox" data-g="${o.id}|${d}|${s}" ${o.grid?.[d + '|' + s] ? 'checked' : ''} aria-label="${esc(o.member_name)} ${d} ${s}"></td>`).join('')}</tr>`).join('')}`).join('')}</table></div>`;
}
async function salvarDisp(q) {
  if (!checar(await q.select()).length) throw new Error('Nada foi salvo. Verifique as políticas RLS.');
  const y = scrollY;
  await renderDisp();
  scrollTo(0, y);
  status('Salvo.');
}
async function aprovar(id) {
  const s = checar(await db.from('availability_submissions').select('*').eq('id', id).single());
  const ex = disp.find(o => o.user_id === s.user_id || o.member_name.toLowerCase() === s.member_name.toLowerCase());
  const reg = { user_id: s.user_id, member_name: s.member_name, team: s.team, grid: s.grid, updated_at: new Date().toISOString() };
  const q = ex ? db.from('availability_official').update(reg).eq('id', ex.id) : db.from('availability_official').insert(reg);
  if (!checar(await q.select()).length) throw new Error('Nada foi salvo na planilha oficial.');
  await salvarDisp(db.from('availability_submissions').update({ status: 'aprovada', reviewed_at: new Date().toISOString() }).eq('id', id));
}
$('custom').addEventListener('click', e => {
  const d = e.target.dataset;
  if (d.ap) tentar(() => aprovar(d.ap));
  if (d.rj) { const note = prompt('Motivo da rejeição (opcional):'); tentar(() => salvarDisp(db.from('availability_submissions').update({ status: 'rejeitada', note: note || null, reviewed_at: new Date().toISOString() }).eq('id', d.rj))); }
  if (d.dm && confirm('Excluir este membro da planilha oficial?')) tentar(() => salvarDisp(db.from('availability_official').delete().eq('id', d.dm)));
});
$('custom').addEventListener('change', e => {
  const t = e.target, d = t.dataset, agora = new Date().toISOString();
  if (d.g) tentar(() => {
    const [id, dia, sl] = d.g.split('|'), o = disp.find(x => String(x.id) === id);
    return salvarDisp(db.from('availability_official').update({ grid: { ...o.grid, [dia + '|' + sl]: t.checked }, updated_at: agora }).eq('id', id));
  });
  if (d.nm) tentar(() => salvarDisp(db.from('availability_official').update({ member_name: t.value.trim(), updated_at: agora }).eq('id', d.nm)));
  if (d.tm) tentar(() => salvarDisp(db.from('availability_official').update({ team: t.value, updated_at: agora }).eq('id', d.tm)));
});
$('custom').addEventListener('submit', e => {
  if (e.target.id !== 'novo') return;
  e.preventDefault();
  const f = e.target.elements;
  tentar(() => salvarDisp(db.from('availability_official').insert({ member_name: f.n.value.trim(), team: f.t.value, grid: {} })));
});

// ---- Membros, aprovação e avisos (Edge Function + cópia oculta + WhatsApp) ----
const CUSTOM = { disp: renderDisp, com: renderCom };
let det = [], tpl = {};
const tel = p => {
  const x = String(p || '').replace(/\D/g, '');
  if (!x) return '';
  if (x.startsWith('55') && (x.length === 12 || x.length === 13)) return x;
  if (x.length === 10 || x.length === 11) return '55' + x;
  return '';
};
const emailValido = em => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(em || '').trim());
const fdata = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

async function renderCom() {
  const hoje = new Date().toLocaleDateString('sv');
  const [dt, pf, re, ev, ta] = (await Promise.all([
    db.from('member_details').select('*').order('full_name'),
    db.from('profiles').select('*').order('name'),
    db.from('meetings').select('*').gte('scheduled_at', new Date().toISOString()).order('scheduled_at').limit(1),
    db.from('events').select('*').gte('event_date', hoje).order('event_date').limit(1),
    db.from('kanban_tasks').select('*').neq('status', 'concluido').not('due_date', 'is', null).order('due_date').limit(8)])).map(checar);

  const aprovadosIds = new Set(pf.filter(p => p.aprovado === true || p.role === 'admin').map(p => p.id));
  det = dt.filter(x => !x.user_id || aprovadosIds.has(x.user_id));

  tpl = {
    reuniao: re[0] ? `Reunião da LARC: ${re[0].title}, ${fdata(re[0].scheduled_at)}.${re[0].meet_url ? ' Link: ' + re[0].meet_url : ''}` : '',
    evento: ev[0] ? `Evento da LARC: ${ev[0].title}, ${ev[0].event_date}.${ev[0].location ? ' Local: ' + ev[0].location : ''}` : '',
    tarefas: ta.length ? 'Atividades com prazo próximo:\n' + ta.map(t => `- ${t.title} (${t.assignee || 'sem responsável'}, até ${t.due_date})`).join('\n') : ''
  };
  const pend = pf.filter(p => p.aprovado === false && p.role !== 'admin');
  const aprovados = pf.filter(p => p.aprovado === true || p.role === 'admin');
  const listaMembros = aprovados.map(p => {
    const x = det.find(y => y.user_id === p.id) || {};
    return {
      full_name: x.full_name || p.name || '(Sem nome)',
      email: x.email || '—',
      phone: x.phone || '—',
      course: x.course || '',
      period: x.period || '',
      team: x.team || '—',
      notify_email: !!x.notify_email,
      notify_phone: !!x.notify_phone
    };
  });

  $('custom').innerHTML = `<h2>Cadastros aguardando aprovação (${pend.length})</h2>` +
    (pend.map(p => { const x = dt.find(y => y.user_id === p.id) || {}; return `<div class="card"><strong>${esc(x.full_name || p.name)}</strong> · ${esc(x.email)} · ${esc(x.phone)} · ${esc(x.course)} ${esc(x.period)} · ${esc(x.team)}<br><button type="button" data-apm="${p.id}">Aprovar</button></div>`; }).join('') || '<p>Nenhum cadastro pendente.</p>') +
    `<h2>Enviar aviso</h2>
    <div class="barra"><select id="aud" aria-label="Público"><option>Todos</option>${EQUIPES.map(t => `<option>${t}</option>`).join('')}</select>
    <button type="button" class="alt" data-tpl="reuniao">Próxima reunião</button><button type="button" class="alt" data-tpl="evento">Próximo evento</button><button type="button" class="alt" data-tpl="tarefas">Atividades com prazo</button></div>
    <input id="assunto" value="Aviso da LARC UFPE" placeholder="Assunto do e-mail" aria-label="Assunto do e-mail" style="width:100%;margin-bottom:.5rem">
    <textarea id="txt" rows="5" style="width:100%" placeholder="Mensagem" aria-label="Mensagem"></textarea>
    <div class="barra">
      <button type="button" id="btn-enviar-email" data-enviar-email="1">Enviar e-mails agora</button>
      <button type="button" class="alt" data-gerar="1">Gerar links (e-mail / WhatsApp)</button>
      <button type="button" class="alt" data-copiar-msg="1">Copiar mensagem</button>
    </div>
    <div id="saida"></div>
    <h2>Membros (${listaMembros.length})</h2><div style="overflow-x:auto"><table><tr><th>Nome</th><th>E-mail</th><th>Celular</th><th>Curso</th><th>Equipe</th><th>Avisos</th></tr>${listaMembros.map(x => `<tr><td>${esc(x.full_name)}</td><td>${esc(x.email)}</td><td>${esc(x.phone)}</td><td>${esc(x.course)} ${esc(x.period)}</td><td>${esc(x.team)}</td><td>${x.notify_email ? 'e-mail ' : ''}${x.notify_phone ? 'WhatsApp' : ''}</td></tr>`).join('')}</table></div>`;
}

$('custom').addEventListener('click', e => {
  const d = e.target.dataset;
  if (d.apm) tentar(async () => { checar(await db.from('profiles').update({ aprovado: true }).eq('id', d.apm).select()); await renderCom(); status('Membro aprovado.'); });
  if (d.tpl) $('txt').value = tpl[d.tpl] || 'Nada agendado para este item.';
  if (d.copiarMsg) {
    const txt = $('txt').value.trim();
    if (!txt) { status('Escreva a mensagem antes de copiar.', true); return; }
    tentar(async () => {
      await navigator.clipboard.writeText(txt);
      status('Mensagem copiada.');
    });
  }
  if (d.enviarEmail) {
    const txt = $('txt').value.trim();
    const assunto = ($('assunto').value || 'Aviso da LARC UFPE').trim();
    const team = $('aud').value;
    if (!txt) { status('Escreva a mensagem antes de enviar.', true); return; }
    tentar(async () => {
      const btn = $('btn-enviar-email');
      btn.disabled = true;
      status('Enviando e-mails…');
      try {
        const { data, error } = await db.functions.invoke('enviar-aviso', {
          body: { subject: assunto, message: txt, team }
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        status(`E-mail enviado com sucesso para ${data.count} membro(s).`);
      } finally {
        btn.disabled = false;
      }
    });
  }
  if (d.gerar) {
    const txt = $('txt').value.trim();
    const assuntoRaw = ($('assunto').value || 'Aviso da LARC UFPE').trim();
    if (!txt) { status('Escreva a mensagem antes de gerar.', true); return; }
    const alvo = det.filter(x => $('aud').value === 'Todos' || (x.team || '').toLowerCase() === $('aud').value.toLowerCase());
    const em = alvo.filter(x => x.notify_email && emailValido(x.email));
    const wa = alvo.filter(x => x.notify_phone && tel(x.phone));
    const semCanal = alvo.filter(x => !(x.notify_email && emailValido(x.email)) && !(x.notify_phone && tel(x.phone)));
    const bcc = encodeURIComponent(em.map(x => x.email.trim()).join(','));
    const assunto = encodeURIComponent(assuntoRaw);
    const corpo = encodeURIComponent(txt);
    $('saida').innerHTML = `<div class="card"><p>${em.length} de ${alvo.length} aptos para e-mail; ${wa.length} de ${alvo.length} aptos para WhatsApp.</p>` +
      (em.length ? `<div class="barra"><a class="btn" href="mailto:?bcc=${bcc}&subject=${assunto}&body=${corpo}">Abrir e-mail para ${em.length} pessoas (cópia oculta)</a><button type="button" class="alt" id="copiar-bcc">Copiar e-mails</button></div>` : '<p>Nenhum membro apto para envio por e-mail neste filtro.</p>') +
      (wa.length ? `<ul class="lista">${wa.map(x => {
        const fone = tel(x.phone);
        return `<li>${esc(x.full_name)} (${esc(fone)}) <a href="https://wa.me/${fone}?text=${corpo}" target="_blank" rel="noopener">Abrir no WhatsApp</a></li>`;
      }).join('')}</ul>` : '<p>Nenhum membro apto para envio por WhatsApp neste filtro.</p>') +
      (semCanal.length ? `<p><small>Sem canal válido no filtro atual: ${esc(semCanal.map(x => x.full_name || x.email || 'Sem nome').join(', '))}</small></p>` : '') +
      `</div>`;
    if ($('copiar-bcc')) {
      $('copiar-bcc').onclick = () => tentar(async () => {
        await navigator.clipboard.writeText(em.map(x => x.email.trim()).join(', '));
        status('Lista de e-mails copiada.');
      });
    }
  }
});
];

// [coluna, rótulo, tipo, opções ou formatos aceitos]
const TABELAS = {
  projects: { nome: 'Projetos', campos: [['title','Título'],['description','Descrição','textarea'],
    ['area','Área','select',['Robótica','Controle','Automação']],
    ['category','Categoria','select',['Congressos','Plantas Didáticas','Apresentações Internas']],
    ['image_url','Imagem','file','image/*'],['link_url','Link externo','url'],['file_url','Documento','file','.pdf,.ppt,.pptx,.doc,.docx']] },
  events: { nome: 'Eventos', campos: [['title','Título'],['event_date','Data','date'],['location','Local'],['description','Descrição','textarea']] },
  documents: { nome: 'Documentos', campos: [['title','Título'],['description','Descrição','textarea'],['file_url','PDF','file','.pdf']] },
  profiles: { nome: 'Permissões', campos: [['name','Nome'],['role','Perfil','select',['participante','admin']],['aprovado','Aprovado','select',['true','false']]] },
  disp: { nome: 'Disponibilidade', campos: [], custom: true },
  com: { nome: 'Membros e avisos', campos: [], custom: true },
  team: { nome: 'Direção', campos: [['name','Nome'],['role','Cargo','select', CARGOS_DIRECAO],['sort_order','Ordem','number'],['photo_url','Foto','file','image/*']] }
};
let tabela = 'projects', editando = null, registrosAtuais = [];

// Estado do ajuste de foto (Direção)
const CROP_SIZE = 240;
let cropState = null;

function status(msg, erro) {
  $('status').textContent = msg;
  $('status').className = erro ? 'erro' : '';
}
async function tentar(acao) {
  try {
    if (!db) throw new Error(configError);
    await acao();
  } catch (e) {
    console.error(e);
    status('Erro: ' + e.message, true);
  }
}
const checar = ({ data, error }) => { if (error) throw error; return data; };

async function sessao(s) {
  if (!s) {
    location.replace('./participante.html');
    return;
  }
  const p = checar(await db.from('profiles').select('role').eq('id', s.user.id).maybeSingle());
  if (p?.role !== 'admin') {
    location.replace('./participante.html');
    return;
  }
  $('painel').hidden = $('sair').hidden = false;
  abrir(tabela);
}

function cargosOcupados(excetoId = null) {
  if (tabela !== 'team') return new Set();
  return new Set(
    registrosAtuais
      .filter(r => r.role && String(r.id) !== String(excetoId ?? ''))
      .map(r => r.role)
  );
}

function ordemDoCargo(cargo) {
  const idx = CARGOS_DIRECAO.indexOf(cargo);
  return idx >= 0 ? idx + 1 : '';
}

function desenharCrop() {
  const canvas = $('crop-canvas');
  if (!canvas || !cropState) return;
  const ctx = canvas.getContext('2d');
  const { img, scale, baseScale, x, y } = cropState;
  const totalScale = baseScale * scale;
  const dw = img.naturalWidth * totalScale;
  const dh = img.naturalHeight * totalScale;
  const maxX = Math.max(0, (dw - CROP_SIZE) / 2);
  const maxY = Math.max(0, (dh - CROP_SIZE) / 2);
  cropState.x = Math.max(-maxX, Math.min(maxX, x));
  cropState.y = Math.max(-maxY, Math.min(maxY, y));
  ctx.clearRect(0, 0, CROP_SIZE, CROP_SIZE);
  ctx.drawImage(
    img,
    (CROP_SIZE - dw) / 2 + cropState.x,
    (CROP_SIZE - dh) / 2 + cropState.y,
    dw,
    dh
  );
}

function gerarBlobCrop(saida = 600) {
  return new Promise((resolve, reject) => {
    if (!cropState) { resolve(null); return; }
    const c = document.createElement('canvas');
    c.width = saida;
    c.height = saida;
    const ctx = c.getContext('2d');
    const fator = saida / CROP_SIZE;
    const { img, baseScale, scale, x, y } = cropState;
    const totalScale = baseScale * scale * fator;
    const dw = img.naturalWidth * totalScale;
    const dh = img.naturalHeight * totalScale;
    ctx.drawImage(
      img,
      (saida - dw) / 2 + x * fator,
      (saida - dh) / 2 + y * fator,
      dw,
      dh
    );
    c.toBlob(blob => {
      if (!blob) return reject(new Error('Não foi possível gerar a imagem recortada.'));
      resolve(new File([blob], (cropState.nome || 'foto').replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }));
    }, 'image/jpeg', 0.9);
  });
}

function iniciarCropper() {
  const fileEl = $('editor').elements.namedItem('photo_url');
  const box = $('crop-box');
  const canvas = $('crop-canvas');
  const zoomEl = $('crop-zoom');
  const resetEl = $('crop-reset');
  if (!fileEl || !box || !canvas || !zoomEl || !resetEl) return;

  cropState = null;
  let arrastando = false, startX = 0, startY = 0, origX = 0, origY = 0;

  fileEl.onchange = () => {
    const file = fileEl.files[0];
    if (!file) { cropState = null; box.hidden = true; return; }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const baseScale = Math.max(CROP_SIZE / img.naturalWidth, CROP_SIZE / img.naturalHeight);
        cropState = { img, baseScale, scale: 1, x: 0, y: 0, nome: file.name };
        zoomEl.value = '1';
        box.hidden = false;
        desenharCrop();
      };
      img.onerror = () => status('Não foi possível carregar a imagem selecionada.', true);
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  zoomEl.oninput = () => {
    if (!cropState) return;
    cropState.scale = parseFloat(zoomEl.value) || 1;
    desenharCrop();
  };

  resetEl.onclick = () => {
    if (!cropState) return;
    cropState.scale = 1;
    cropState.x = 0;
    cropState.y = 0;
    zoomEl.value = '1';
    desenharCrop();
  };

  canvas.onpointerdown = e => {
    if (!cropState) return;
    arrastando = true;
    startX = e.clientX;
    startY = e.clientY;
    origX = cropState.x;
    origY = cropState.y;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
  };
  canvas.onpointermove = e => {
    if (!arrastando || !cropState) return;
    cropState.x = origX + (e.clientX - startX);
    cropState.y = origY + (e.clientY - startY);
    desenharCrop();
  };
  const parar = () => { arrastando = false; canvas.style.cursor = 'grab'; };
  canvas.onpointerup = parar;
  canvas.onpointercancel = parar;
}

function formulario(reg) {
  editando = reg || null;
  cropState = null;
  const ocupados = cargosOcupados(reg?.id);

  $('editor').innerHTML = `<h2>${reg ? 'Editar registro' : 'Novo registro'}</h2>` +
    TABELAS[tabela].campos.map(([k, rotulo, tipo = 'text', op]) => {
      const v = esc(reg?.[k]);
      let campo = `<input name="${k}" type="${tipo}" value="${v}" ${k === 'title' || k === 'name' ? 'required' : ''}>`;
      if (tipo === 'textarea') campo = `<textarea name="${k}" rows="4">${v}</textarea>`;
      if (tipo === 'select') {
        if (tabela === 'team' && k === 'role') {
          const opsHtml = op.map(o => {
            const usado = ocupados.has(o);
            const sel = String(reg?.[k]) === o ? 'selected' : '';
            return `<option value="${esc(o)}" ${sel} ${usado ? 'disabled' : ''}>${esc(o)}${usado ? ' (já ocupado)' : ''}</option>`;
          }).join('');
          campo = `<select name="${k}" required><option value="" ${!reg?.[k] ? 'selected' : ''} disabled>Selecione um cargo…</option>${opsHtml}</select>`;
        } else {
          campo = `<select name="${k}">${op.map(o => `<option ${String(reg?.[k]) === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
        }
      }
      if (tipo === 'file') {
        campo = `<input name="${k}" type="file" accept="${op}">${v ? '<small>Já há um arquivo. Envie outro só para substituir.</small>' : ''}`;
        if (tabela === 'team' && k === 'photo_url') {
          campo += `<div id="crop-box" hidden style="margin-top:.75rem;padding:.75rem;border:1px solid var(--aco,#334e68);border-radius:8px;max-width:280px">
            <small style="display:block;margin-bottom:.5rem">Arraste a foto para enquadrar e ajuste o zoom:</small>
            <canvas id="crop-canvas" width="${CROP_SIZE}" height="${CROP_SIZE}" style="display:block;width:${CROP_SIZE}px;height:${CROP_SIZE}px;border-radius:10px;cursor:grab;touch-action:none;background:#0a192f"></canvas>
            <label style="display:flex;align-items:center;gap:.5rem;margin-top:.6rem">Zoom
              <input id="crop-zoom" type="range" min="1" max="3" step="0.05" value="1" style="flex:1">
            </label>
            <button type="button" class="alt" id="crop-reset" style="margin-top:.5rem">Centralizar</button>
          </div>`;
        }
      }
      if (tabela === 'team' && k === 'sort_order') {
        const ordVal = reg?.sort_order ?? (reg?.role ? ordemDoCargo(reg.role) : '');
        campo = `<input name="${k}" type="number" value="${esc(ordVal)}" readonly placeholder="Automática pelo cargo">`;
      }
      return `<label>${rotulo}${campo}</label>`;
    }).join('') +
    `<button class="btn">Salvar</button>${reg ? '<button type="button" class="alt" id="cancelar">Cancelar</button>' : ''}`;

  if (tabela === 'team') {
    const roleEl = $('editor').elements.namedItem('role');
    const sortEl = $('editor').elements.namedItem('sort_order');
    if (roleEl && sortEl) {
      roleEl.onchange = () => {
        sortEl.value = ordemDoCargo(roleEl.value);
      };
    }
    iniciarCropper();
  }
  if (reg) $('cancelar').onclick = () => formulario();
}

async function listar() {
  const atual = tabela;
  let query = db.from(atual).select('*');
  if (atual === 'team') {
    query = query.order('sort_order', { ascending: true, nullsFirst: false }).order('id', { ascending: true });
  } else {
    query = query.order('id', { ascending: false });
  }
  const dados = checar(await query);
  if (atual !== tabela) return;
  registrosAtuais = dados;

  if (atual === 'team') {
    formulario(editando);
  }

  $('registros').innerHTML = dados.map(r =>
    `<li>${esc(r.title || r.name)}${r.role ? ' (' + esc(r.role) + (r.aprovado === false ? ', pendente' : '') + ')' : ''} <button type="button" data-editar="${r.id}">Editar</button> <button type="button" class="alt" data-excluir="${r.id}">Excluir</button></li>`
  ).join('') || '<li>Nenhum registro. Use o formulário acima.</li>';
  $('registros').onclick = e => {
    const { editar, excluir } = e.target.dataset;
    const reg = dados.find(r => String(r.id) === (editar || excluir));
    if (editar) { formulario(reg); $('editor').scrollIntoView(); }
    if (excluir && confirm('Excluir este registro?')) tentar(async () => {
      const apagados = checar(await db.from(atual).delete().eq('id', reg.id).select());
      if (!apagados.length) throw new Error('Nada foi excluído. Verifique as políticas RLS.');
      await removerArquivos([reg.image_url, reg.file_url, reg.photo_url]);
      status('Registro excluído.');
      editando = null;
      await listar();
      formulario();
    });
  };
}

async function enviar(arquivo) {
  const nome = arquivo.name.normalize('NFD').replace(/[^\w.-]+/g, '');
  const caminho = `${tabela}/${Date.now()}-${nome}`;
  checar(await db.storage.from(CONFIG.bucket).upload(caminho, arquivo));
  return db.storage.from(CONFIG.bucket).getPublicUrl(caminho).data.publicUrl;
}
async function removerArquivos(urls) {
  const caminhos = urls.map(u => u?.split(`/object/public/${CONFIG.bucket}/`)[1]).filter(Boolean).map(decodeURIComponent);
  if (caminhos.length) checar(await db.storage.from(CONFIG.bucket).remove(caminhos));
}

function abrir(nova) {
  tabela = nova;
  registrosAtuais = [];
  editando = null;
  cropState = null;
  $('abas').innerHTML = Object.entries(TABELAS).map(([k, t]) =>
    `<button type="button" data-aba="${k}" aria-pressed="${k === tabela}">${t.nome}</button>`).join('');
  $('registros').innerHTML = '';
  $('custom').innerHTML = '';
  $('editor').hidden = !!TABELAS[nova].custom;
  if (TABELAS[nova].custom) { $('editor').innerHTML = ''; tentar(CUSTOM[nova]); return; }
  formulario();
  tentar(listar);
}
$('abas').onclick = e => { if (e.target.dataset.aba) { status(''); abrir(e.target.dataset.aba); } };

$('editor').addEventListener('submit', () => tentar(async () => {
  const botao = $('editor').querySelector('.btn');
  const atual = tabela, reg = editando, novos = [], antigos = [], linha = {};
  if (atual === 'profiles' && !reg) throw new Error('Crie usuários em Authentication > Users no Supabase; aqui só se altera o perfil.');

  if (atual === 'team') {
    const cargoEscolhido = $('editor').elements.namedItem('role').value.trim();
    if (!cargoEscolhido) throw new Error('Selecione um cargo.');
    const ocupados = cargosOcupados(reg?.id);
    if (ocupados.has(cargoEscolhido)) throw new Error('Este cargo já está ocupado por outro membro.');
  }

  botao.disabled = true;
  status('Salvando…');
  try {
    for (const [k, , tipo] of TABELAS[atual].campos) {
      const el = $('editor').elements.namedItem(k);
      if (tipo !== 'file') linha[k] = el.value.trim() || null;
      else if (el.files[0]) {
        const arquivo = (atual === 'team' && k === 'photo_url' && cropState)
          ? await gerarBlobCrop(600)
          : el.files[0];
        linha[k] = await enviar(arquivo);
        novos.push(linha[k]);
        antigos.push(reg?.[k]);
      }
    }
    if (atual === 'team' && linha.role) {
      linha.sort_order = ordemDoCargo(linha.role);
    }
    const q = reg ? db.from(atual).update(linha).eq('id', reg.id) : db.from(atual).insert(linha);
    const salvos = checar(await q.select());
    if (!salvos.length) throw new Error('Nada foi salvo. Verifique as políticas RLS.');
  } catch (e) {
    await removerArquivos(novos).catch(console.error);
    botao.disabled = false;
    throw e;
  }
  await removerArquivos(antigos);
  status('Registro salvo.');
  abrir(atual);
}));

$('sair').onclick = () => tentar(async () => {
  const { error } = await db.auth.signOut();
  if (error) throw error;
  location.replace('./participante.html');
});
tentar(async () => sessao(checar(await db.auth.getSession()).session));

// ---- Disponibilidade (planilha oficial editável + aprovação) ----
let disp = [];
const resumoGrid = g => DIAS.map(d => `${d.slice(0, 3)}: ${SLOTS.filter(s => g?.[d + '|' + s]).join(', ') || '—'}`).join(' · ');
async function renderDisp() {
  const [of, subs] = (await Promise.all([
    db.from('availability_official').select('*').order('member_name'),
    db.from('availability_submissions').select('*').eq('status', 'pendente').order('created_at')])).map(checar);
  disp = of;
  const eq = v => EQUIPES.map(t => `<option ${t === v ? 'selected' : ''}>${t}</option>`).join('');
  $('custom').innerHTML = `<h2>Solicitações pendentes (${subs.length})</h2>` +
    (subs.map(s => `<div class="card"><strong>${esc(s.member_name)}</strong> (${esc(s.team)}) <small>${new Date(s.created_at).toLocaleString('pt-BR')}</small><p>${esc(resumoGrid(s.grid))}</p><button type="button" data-ap="${s.id}">Aprovar</button> <button type="button" class="alt" data-rj="${s.id}">Rejeitar</button></div>`).join('') || '<p>Nenhuma solicitação pendente.</p>') +
    `<h2>Planilha oficial</h2>${painelDisp(of)}${consultaDisp()}
    <h3>Base de dados (editável)</h3>
    <form id="novo" class="barra"><input name="n" placeholder="Nome do membro" required aria-label="Nome"><select name="t" aria-label="Equipe">${eq()}</select><button>Adicionar membro</button></form>
    <div style="overflow-x:auto"><table>${of.map(o => `<tr><th colspan="${SLOTS.length + 1}"><input value="${esc(o.member_name)}" data-nm="${o.id}" aria-label="Nome"> <select data-tm="${o.id}" aria-label="Equipe">${eq(o.team)}</select> <button type="button" class="alt" data-dm="${o.id}">Excluir</button></th></tr>
    <tr><th>Dia</th>${SLOTS.map(s => `<th>${s}</th>`).join('')}</tr>${DIAS.map(d => `<tr><td>${d}</td>${SLOTS.map(s => `<td><input type="checkbox" data-g="${o.id}|${d}|${s}" ${o.grid?.[d + '|' + s] ? 'checked' : ''} aria-label="${esc(o.member_name)} ${d} ${s}"></td>`).join('')}</tr>`).join('')}`).join('')}</table></div>`;
}
async function salvarDisp(q) {
  if (!checar(await q.select()).length) throw new Error('Nada foi salvo. Verifique as políticas RLS.');
  const y = scrollY;
  await renderDisp();
  scrollTo(0, y);
  status('Salvo.');
}
async function aprovar(id) {
  const s = checar(await db.from('availability_submissions').select('*').eq('id', id).single());
  const ex = disp.find(o => o.user_id === s.user_id || o.member_name.toLowerCase() === s.member_name.toLowerCase());
  const reg = { user_id: s.user_id, member_name: s.member_name, team: s.team, grid: s.grid, updated_at: new Date().toISOString() };
  const q = ex ? db.from('availability_official').update(reg).eq('id', ex.id) : db.from('availability_official').insert(reg);
  if (!checar(await q.select()).length) throw new Error('Nada foi salvo na planilha oficial.');
  await salvarDisp(db.from('availability_submissions').update({ status: 'aprovada', reviewed_at: new Date().toISOString() }).eq('id', id));
}
$('custom').addEventListener('click', e => {
  const d = e.target.dataset;
  if (d.ap) tentar(() => aprovar(d.ap));
  if (d.rj) { const note = prompt('Motivo da rejeição (opcional):'); tentar(() => salvarDisp(db.from('availability_submissions').update({ status: 'rejeitada', note: note || null, reviewed_at: new Date().toISOString() }).eq('id', d.rj))); }
  if (d.dm && confirm('Excluir este membro da planilha oficial?')) tentar(() => salvarDisp(db.from('availability_official').delete().eq('id', d.dm)));
});
$('custom').addEventListener('change', e => {
  const t = e.target, d = t.dataset, agora = new Date().toISOString();
  if (d.g) tentar(() => {
    const [id, dia, sl] = d.g.split('|'), o = disp.find(x => String(x.id) === id);
    return salvarDisp(db.from('availability_official').update({ grid: { ...o.grid, [dia + '|' + sl]: t.checked }, updated_at: agora }).eq('id', id));
  });
  if (d.nm) tentar(() => salvarDisp(db.from('availability_official').update({ member_name: t.value.trim(), updated_at: agora }).eq('id', d.nm)));
  if (d.tm) tentar(() => salvarDisp(db.from('availability_official').update({ team: t.value, updated_at: agora }).eq('id', d.tm)));
});
$('custom').addEventListener('submit', e => {
  if (e.target.id !== 'novo') return;
  e.preventDefault();
  const f = e.target.elements;
  tentar(() => salvarDisp(db.from('availability_official').insert({ member_name: f.n.value.trim(), team: f.t.value, grid: {} })));
});

// ---- Membros, aprovação e avisos (Edge Function + cópia oculta + WhatsApp) ----
const CUSTOM = { disp: renderDisp, com: renderCom };
let det = [], tpl = {};
const tel = p => {
  const x = String(p || '').replace(/\D/g, '');
  if (!x) return '';
  if (x.startsWith('55') && (x.length === 12 || x.length === 13)) return x;
  if (x.length === 10 || x.length === 11) return '55' + x;
  return '';
};
const emailValido = em => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(em || '').trim());
const fdata = d => new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

async function renderCom() {
  const hoje = new Date().toLocaleDateString('sv');
  const [dt, pf, re, ev, ta] = (await Promise.all([
    db.from('member_details').select('*').order('full_name'),
    db.from('profiles').select('*').order('name'),
    db.from('meetings').select('*').gte('scheduled_at', new Date().toISOString()).order('scheduled_at').limit(1),
    db.from('events').select('*').gte('event_date', hoje).order('event_date').limit(1),
    db.from('kanban_tasks').select('*').neq('status', 'concluido').not('due_date', 'is', null).order('due_date').limit(8)])).map(checar);

  const aprovadosIds = new Set(pf.filter(p => p.aprovado === true || p.role === 'admin').map(p => p.id));
  det = dt.filter(x => !x.user_id || aprovadosIds.has(x.user_id));

  tpl = {
    reuniao: re[0] ? `Reunião da LARC: ${re[0].title}, ${fdata(re[0].scheduled_at)}.${re[0].meet_url ? ' Link: ' + re[0].meet_url : ''}` : '',
    evento: ev[0] ? `Evento da LARC: ${ev[0].title}, ${ev[0].event_date}.${ev[0].location ? ' Local: ' + ev[0].location : ''}` : '',
    tarefas: ta.length ? 'Atividades com prazo próximo:\n' + ta.map(t => `- ${t.title} (${t.assignee || 'sem responsável'}, até ${t.due_date})`).join('\n') : ''
  };
  const pend = pf.filter(p => p.aprovado === false && p.role !== 'admin');
  const aprovados = pf.filter(p => p.aprovado === true || p.role === 'admin');
  const listaMembros = aprovados.map(p => {
    const x = det.find(y => y.user_id === p.id) || {};
    return {
      full_name: x.full_name || p.name || '(Sem nome)',
      email: x.email || '—',
      phone: x.phone || '—',
      course: x.course || '',
      period: x.period || '',
      team: x.team || '—',
      notify_email: !!x.notify_email,
      notify_phone: !!x.notify_phone
    };
  });

  $('custom').innerHTML = `<h2>Cadastros aguardando aprovação (${pend.length})</h2>` +
    (pend.map(p => { const x = dt.find(y => y.user_id === p.id) || {}; return `<div class="card"><strong>${esc(x.full_name || p.name)}</strong> · ${esc(x.email)} · ${esc(x.phone)} · ${esc(x.course)} ${esc(x.period)} · ${esc(x.team)}<br><button type="button" data-apm="${p.id}">Aprovar</button></div>`; }).join('') || '<p>Nenhum cadastro pendente.</p>') +
    `<h2>Enviar aviso</h2>
    <div class="barra"><select id="aud" aria-label="Público"><option>Todos</option>${EQUIPES.map(t => `<option>${t}</option>`).join('')}</select>
    <button type="button" class="alt" data-tpl="reuniao">Próxima reunião</button><button type="button" class="alt" data-tpl="evento">Próximo evento</button><button type="button" class="alt" data-tpl="tarefas">Atividades com prazo</button></div>
    <input id="assunto" value="Aviso da LARC UFPE" placeholder="Assunto do e-mail" aria-label="Assunto do e-mail" style="width:100%;margin-bottom:.5rem">
    <textarea id="txt" rows="5" style="width:100%" placeholder="Mensagem" aria-label="Mensagem"></textarea>
    <div class="barra">
      <button type="button" id="btn-enviar-email" data-enviar-email="1">Enviar e-mails agora</button>
      <button type="button" class="alt" data-gerar="1">Gerar links (e-mail / WhatsApp)</button>
      <button type="button" class="alt" data-copiar-msg="1">Copiar mensagem</button>
    </div>
    <div id="saida"></div>
    <h2>Membros (${listaMembros.length})</h2><div style="overflow-x:auto"><table><tr><th>Nome</th><th>E-mail</th><th>Celular</th><th>Curso</th><th>Equipe</th><th>Avisos</th></tr>${listaMembros.map(x => `<tr><td>${esc(x.full_name)}</td><td>${esc(x.email)}</td><td>${esc(x.phone)}</td><td>${esc(x.course)} ${esc(x.period)}</td><td>${esc(x.team)}</td><td>${x.notify_email ? 'e-mail ' : ''}${x.notify_phone ? 'WhatsApp' : ''}</td></tr>`).join('')}</table></div>`;
}

$('custom').addEventListener('click', e => {
  const d = e.target.dataset;
  if (d.apm) tentar(async () => { checar(await db.from('profiles').update({ aprovado: true }).eq('id', d.apm).select()); await renderCom(); status('Membro aprovado.'); });
  if (d.tpl) $('txt').value = tpl[d.tpl] || 'Nada agendado para este item.';
  if (d.copiarMsg) {
    const txt = $('txt').value.trim();
    if (!txt) { status('Escreva a mensagem antes de copiar.', true); return; }
    tentar(async () => {
      await navigator.clipboard.writeText(txt);
      status('Mensagem copiada.');
    });
  }
  if (d.enviarEmail) {
    const txt = $('txt').value.trim();
    const assunto = ($('assunto').value || 'Aviso da LARC UFPE').trim();
    const team = $('aud').value;
    if (!txt) { status('Escreva a mensagem antes de enviar.', true); return; }
    tentar(async () => {
      const btn = $('btn-enviar-email');
      btn.disabled = true;
      status('Enviando e-mails…');
      try {
        const { data, error } = await db.functions.invoke('enviar-aviso', {
          body: { subject: assunto, message: txt, team }
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        status(`E-mail enviado com sucesso para ${data.count} membro(s).`);
      } finally {
        btn.disabled = false;
      }
    });
  }
  if (d.gerar) {
    const txt = $('txt').value.trim();
    const assuntoRaw = ($('assunto').value || 'Aviso da LARC UFPE').trim();
    if (!txt) { status('Escreva a mensagem antes de gerar.', true); return; }
    const alvo = det.filter(x => $('aud').value === 'Todos' || (x.team || '').toLowerCase() === $('aud').value.toLowerCase());
    const em = alvo.filter(x => x.notify_email && emailValido(x.email));
    const wa = alvo.filter(x => x.notify_phone && tel(x.phone));
    const semCanal = alvo.filter(x => !(x.notify_email && emailValido(x.email)) && !(x.notify_phone && tel(x.phone)));
    const bcc = encodeURIComponent(em.map(x => x.email.trim()).join(','));
    const assunto = encodeURIComponent(assuntoRaw);
    const corpo = encodeURIComponent(txt);
    $('saida').innerHTML = `<div class="card"><p>${em.length} de ${alvo.length} aptos para e-mail; ${wa.length} de ${alvo.length} aptos para WhatsApp.</p>` +
      (em.length ? `<div class="barra"><a class="btn" href="mailto:?bcc=${bcc}&subject=${assunto}&body=${corpo}">Abrir e-mail para ${em.length} pessoas (cópia oculta)</a><button type="button" class="alt" id="copiar-bcc">Copiar e-mails</button></div>` : '<p>Nenhum membro apto para envio por e-mail neste filtro.</p>') +
      (wa.length ? `<ul class="lista">${wa.map(x => {
        const fone = tel(x.phone);
        return `<li>${esc(x.full_name)} (${esc(fone)}) <a href="https://wa.me/${fone}?text=${corpo}" target="_blank" rel="noopener">Abrir no WhatsApp</a></li>`;
      }).join('')}</ul>` : '<p>Nenhum membro apto para envio por WhatsApp neste filtro.</p>') +
      (semCanal.length ? `<p><small>Sem canal válido no filtro atual: ${esc(semCanal.map(x => x.full_name || x.email || 'Sem nome').join(', '))}</small></p>` : '') +
      `</div>`;
    if ($('copiar-bcc')) {
      $('copiar-bcc').onclick = () => tentar(async () => {
        await navigator.clipboard.writeText(em.map(x => x.email.trim()).join(', '));
        status('Lista de e-mails copiada.');
      });
    }
  }
});
