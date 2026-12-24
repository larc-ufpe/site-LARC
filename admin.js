const $ = id => document.getElementById(id);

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
  sel: { nome: 'Seleção', campos: [], custom: true },
  galeria: { nome: 'Galeria', campos: [], custom: true },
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
      let extras = [];
      if (atual === 'projects') {
        const m = await db.from('project_media').select('url,thumb_url').eq('project_id', reg.id);
        if (!m.error) extras = m.data.flatMap(f => [f.url, f.thumb_url]);
      }
      const apagados = checar(await db.from(atual).delete().eq('id', reg.id).select());
      if (!apagados.length) throw new Error('Nada foi excluído. Verifique as políticas RLS.');
      await removerArquivos([reg.image_url, reg.file_url, reg.photo_url, ...extras]);
      status('Registro excluído.');
      editando = null;
      await listar();
      formulario();
    });
  };
}

async function reduzirImagem(arq, max = 1600) {
  if (!/^image\/(jpeg|png|webp)$/.test(arq.type) || arq.size < 400 * 1024) return arq;
  try {
    const img = await createImageBitmap(arq);
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.82));
    if (!blob || blob.size >= arq.size) return arq;
    return new File([blob], arq.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch (e) { console.warn('Não foi possível reduzir a imagem; enviando o original.', e); return arq; }
}
async function enviar(arquivo, privado = false) {
  const nome = arquivo.name.normalize('NFD').replace(/[^\w.-]+/g, '');
  const caminho = `${tabela}/${Date.now()}-${nome}`;
  if (privado) {
    checar(await db.storage.from('INTERNO').upload(caminho, arquivo));
    return 'private:' + caminho;
  }
  checar(await db.storage.from(CONFIG.bucket).upload(caminho, arquivo));
  return db.storage.from(CONFIG.bucket).getPublicUrl(caminho).data.publicUrl;
}
async function removerArquivos(urls) {
  const privados = urls.filter(u => String(u || '').startsWith('private:')).map(u => u.slice(8));
  if (privados.length) checar(await db.storage.from('INTERNO').remove(privados));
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

$('editor').addEventListener('submit', e => e.preventDefault());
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
        linha[k] = await enviar(await reduzirImagem(arquivo), atual === 'documents' && linha.audience === 'participante');
        novos.push(linha[k]);
        antigos.push(reg?.[k]);
      }
    }
    if (atual === 'team' && linha.role) {
      linha.sort_order = ordemDoCargo(linha.role);
    }
    if (atual === 'documents' && !linha.file_url && reg?.file_url) {
      const eraPrivado = String(reg.file_url).startsWith('private:');
      if (eraPrivado !== (linha.audience === 'participante')) throw new Error('Ao mudar a visibilidade do documento, envie o arquivo de novo.');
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
const CUSTOM = { disp: renderDisp, com: renderCom, sel: renderSel, galeria: renderGaleria };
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

// ---- Processo seletivo: ciclos, inscrições, etapas, notas e mensagens ----
const ETAPAS = [['inscrito', 'Inscrito'], ['oficina', 'Oficina'], ['entrevista', 'Entrevista'], ['aprovado', 'Aprovado'], ['lista_espera', 'Lista de espera'], ['reprovado', 'Reprovado'], ['desistiu', 'Desistiu']];
const MODELOS_SEL = {
  convocacao: 'Olá! Você avançou no processo seletivo da LARC UFPE. Próxima etapa: [oficina/entrevista] em [data, horário e local]. Confirme sua presença respondendo esta mensagem.',
  aprovacao: 'Parabéns! Você foi aprovado(a) no processo seletivo da LARC UFPE. Faça seu cadastro na Área dos Ligantes (https://larc-ufpe.github.io/site-LARC/participante.html) e aguarde a aprovação do acesso pela diretoria.',
  espera: 'Olá! Você ficou na lista de espera do processo seletivo da LARC UFPE. Avisaremos assim que houver vaga. Obrigado pelo interesse!'
};
let ciclos = [], cicloId = null, inscritos = [], filtroEtapa = '', buscaSel = '';
const dia = d => d ? new Date(d).toLocaleDateString('pt-BR') : '';
const diaISO = d => d ? new Date(d).toLocaleDateString('sv') : '';
const camposCiclo = c => `<input name="name" placeholder="Nome (ex.: 2027.1)" required maxlength="40" value="${esc(c?.name)}" aria-label="Nome do ciclo">
  <label>Abre em<input name="opens" type="date" required value="${esc(diaISO(c?.opens_at))}"></label>
  <label>Fecha em<input name="closes" type="date" required value="${esc(diaISO(c?.closes_at))}"></label>
  <input name="vagas" type="number" min="0" max="500" placeholder="Vagas" value="${esc(c?.vagas)}" aria-label="Vagas">
  <input name="edital_url" type="url" placeholder="Link do edital (opcional)" value="${esc(c?.edital_url)}" aria-label="Link do edital">`;
const dadosCiclo = f => ({ name: f.name.value.trim(), opens_at: new Date(f.opens.value + 'T00:00:00').toISOString(), closes_at: new Date(f.closes.value + 'T23:59:59').toISOString(), vagas: f.vagas.value === '' ? null : Number(f.vagas.value), edital_url: f.edital_url.value.trim() || null });

async function renderSel() {
  ciclos = checar(await db.from('selection_cycles').select('*').order('created_at', { ascending: false }));
  if (!ciclos.some(c => c.id === cicloId)) cicloId = (ciclos.find(c => c.is_active) || ciclos[0])?.id ?? null;
  const c = ciclos.find(x => x.id === cicloId);
  inscritos = c ? checar(await db.from('applications').select('*').eq('cycle_id', c.id).order('created_at')) : [];
  $('custom').innerHTML = `<h2>Processo seletivo</h2>
  <details><summary>Novo ciclo</summary><form id="novo-ciclo" class="barra" style="margin:.8rem 0">${camposCiclo()}<button>Criar ciclo</button></form></details>
  ${c ? `<div class="barra" style="margin:1rem 0"><select id="ciclo-sel" aria-label="Ciclo">${ciclos.map(x => `<option value="${x.id}" ${x.id === cicloId ? 'selected' : ''}>${esc(x.name)}${x.is_active ? ' (ativo)' : ''}</option>`).join('')}</select>
    <span>${dia(c.opens_at)} a ${dia(c.closes_at)} · ${inscritos.length} inscrição(ões)</span>
    <button data-ativar="${c.id}" class="${c.is_active ? 'alt' : ''}">${c.is_active ? 'Encerrar inscrições' : 'Abrir inscrições'}</button></div>
    <details><summary>Editar dados do ciclo</summary><form id="edit-ciclo" class="barra" style="margin:.8rem 0">${camposCiclo(c)}<button>Salvar ciclo</button></form></details>
    <div id="sel-lista"></div>` : '<p>Crie o primeiro ciclo para abrir as inscrições.</p>'}`;
  if (c) listaSel();
}
function filtradosSel() {
  const q = buscaSel.toLowerCase();
  return inscritos.filter(a => (!filtroEtapa || a.status === filtroEtapa) && (!q || `${a.full_name} ${a.email} ${a.course || ''}`.toLowerCase().includes(q)));
}
function listaSel() {
  const l = filtradosSel();
  const opt = v => ETAPAS.map(([k, n]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${n}</option>`).join('');
  $('sel-lista').innerHTML = `<p>${ETAPAS.map(([k, n]) => `${n}: ${inscritos.filter(a => a.status === k).length}`).join(' · ')}</p>
  <div class="barra"><select id="f-etapa" aria-label="Filtrar por etapa"><option value="">Todas as etapas</option>${opt(filtroEtapa)}</select>
  <input id="f-busca" type="search" placeholder="Buscar nome, e-mail ou curso" value="${esc(buscaSel)}" aria-label="Buscar"><button class="alt" data-csv="1">Exportar CSV</button></div>
  <div style="overflow-x:auto"><table><tr><th>Nome</th><th>Contato</th><th>Curso</th><th>Interesse</th><th>Etapa</th><th>Nota</th><th></th></tr>${l.map(a => `<tr><td>${esc(a.full_name)}</td><td>${esc(a.email)}<br>${esc(a.phone)}</td><td>${esc(a.course)} ${esc(a.period)}</td><td>${esc((a.areas || []).join(', '))}${a.weekly_hours != null ? `<br>${esc(a.weekly_hours)}h/sem` : ''}</td>
  <td><select data-etapa="${a.id}" aria-label="Etapa">${opt(a.status)}</select></td>
  <td><input type="number" min="0" max="10" step="0.5" value="${esc(a.score)}" data-nota="${a.id}" style="width:4.5rem" aria-label="Nota"></td>
  <td><button class="alt" data-ver="${a.id}">Detalhes</button></td></tr>
  <tr data-det="${a.id}" hidden><td colspan="7"><strong>Motivação</strong><p>${esc(a.motivation)}</p>${a.experience ? `<strong>Experiência</strong><p>${esc(a.experience)}</p>` : ''}${a.links ? `<strong>Links</strong><p>${esc(a.links)}</p>` : ''}
  <label>Notas internas<textarea data-obs="${a.id}" rows="3" maxlength="4000">${esc(a.notes)}</textarea></label>
  <p><small>Protocolo ${esc(a.id.slice(0, 8).toUpperCase())} · inscrito em ${dia(a.created_at)}</small> <button class="alt" data-del-ap="${a.id}">Excluir inscrição</button></p></td></tr>`).join('') || '<tr><td colspan="7">Nenhuma inscrição neste filtro.</td></tr>'}</table></div>
  <h3>Mensagem para os ${l.length} filtrados</h3>
  <div class="barra"><button class="alt" data-modelo="convocacao">Convocação</button><button class="alt" data-modelo="aprovacao">Aprovação</button><button class="alt" data-modelo="espera">Lista de espera</button></div>
  <textarea id="txt-sel" rows="4" style="width:100%" placeholder="Mensagem" aria-label="Mensagem"></textarea>
  <div class="barra"><button data-gerar-sel="1">Gerar e-mail e WhatsApp</button></div><div id="saida-sel"></div>`;
}
async function salvarInsc(id, dados) {
  if (!checar(await db.from('applications').update(dados).eq('id', id).select()).length) throw new Error('Nada foi salvo. Verifique as permissões.');
  const a = inscritos.find(x => x.id === id); Object.assign(a, dados);
  status('Salvo.');
}
function baixarCsv() {
  const cab = ['Protocolo', 'Nome', 'E-mail', 'Celular', 'Curso', 'Período', 'Áreas', 'Horas/semana', 'Etapa', 'Nota', 'Motivação', 'Experiência', 'Links', 'Notas internas', 'Inscrito em'];
  const cel = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const linhas = filtradosSel().map(a => [a.id.slice(0, 8).toUpperCase(), a.full_name, a.email, a.phone, a.course, a.period, (a.areas || []).join('; '), a.weekly_hours, ETAPAS.find(e => e[0] === a.status)?.[1], a.score, a.motivation, a.experience, a.links, a.notes, dia(a.created_at)].map(cel).join(','));
  const url = URL.createObjectURL(new Blob(['\ufeff' + [cab.map(cel).join(','), ...linhas].join('\r\n')], { type: 'text/csv;charset=utf-8' }));
  const lk = document.createElement('a'); lk.href = url; lk.download = `inscricoes-${ciclos.find(c => c.id === cicloId)?.name || 'processo'}.csv`; lk.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('custom').addEventListener('click', e => {
  const d = e.target.dataset;
  if (d.ativar) tentar(async () => {
    const c = ciclos.find(x => String(x.id) === d.ativar);
    if (c.is_active) checar(await db.from('selection_cycles').update({ is_active: false }).eq('id', c.id).select());
    else {
      checar(await db.from('selection_cycles').update({ is_active: false }).eq('is_active', true).select());
      if (!checar(await db.from('selection_cycles').update({ is_active: true }).eq('id', c.id).select()).length) throw new Error('Não foi possível abrir as inscrições.');
    }
    await renderSel(); status(c.is_active ? 'Inscrições encerradas.' : 'Inscrições abertas.');
  });
  if (d.ver) { const r = document.querySelector(`[data-det="${d.ver}"]`); r.hidden = !r.hidden; }
  if (d.csv) baixarCsv();
  if (d.delAp && confirm('Excluir esta inscrição? Não dá para desfazer.')) tentar(async () => {
    if (!checar(await db.from('applications').delete().eq('id', d.delAp).select()).length) throw new Error('Nada foi excluído.');
    inscritos = inscritos.filter(a => a.id !== d.delAp); listaSel(); status('Inscrição excluída.');
  });
  if (d.modelo) $('txt-sel').value = MODELOS_SEL[d.modelo];
  if (d.gerarSel) {
    const txt = $('txt-sel').value.trim();
    if (!txt) { status('Escreva a mensagem antes de gerar.', true); return; }
    const l = filtradosSel(), emails = l.map(a => a.email).filter(Boolean), zaps = l.filter(a => tel(a.phone));
    const partes = []; for (let i = 0; i < emails.length; i += 30) partes.push(emails.slice(i, i + 30));
    $('saida-sel').innerHTML = `<p>${emails.length} e-mails, ${zaps.length} WhatsApp.</p>` +
      partes.map((p, i) => `<p><a class="btn" href="mailto:?bcc=${encodeURIComponent(p.join(','))}&subject=${encodeURIComponent('Processo seletivo LARC UFPE')}&body=${encodeURIComponent(txt)}">Abrir e-mail${partes.length > 1 ? ` (parte ${i + 1} de ${partes.length})` : ''}</a></p>`).join('') +
      `<ul class="lista">${zaps.map(a => `<li>${esc(a.full_name)} <a href="https://wa.me/${tel(a.phone)}?text=${encodeURIComponent(txt)}" target="_blank" rel="noopener">Abrir no WhatsApp</a></li>`).join('')}</ul>`;
  }
});
$('custom').addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'ciclo-sel') { cicloId = Number(t.value); tentar(renderSel); }
  if (t.id === 'f-etapa') { filtroEtapa = t.value; listaSel(); }
  if (d.etapa) tentar(() => salvarInsc(d.etapa, { status: t.value }));
  if (d.nota) tentar(() => salvarInsc(d.nota, { score: t.value === '' ? null : Number(t.value) }));
  if (d.obs) tentar(() => salvarInsc(d.obs, { notes: t.value.trim() || null }));
});
$('custom').addEventListener('input', e => { if (e.target.id === 'f-busca') { buscaSel = e.target.value; const pos = e.target.selectionStart; listaSel(); const n = $('f-busca'); n.focus(); n.setSelectionRange(pos, pos); } });
$('custom').addEventListener('submit', e => {
  const f = e.target;
  if (f.id === 'novo-ciclo') { e.preventDefault(); tentar(async () => { const r = checar(await db.from('selection_cycles').insert(dadosCiclo(f.elements)).select()); cicloId = r[0].id; await renderSel(); status('Ciclo criado. Clique em "Abrir inscrições" quando quiser começar.'); }); }
  if (f.id === 'edit-ciclo') { e.preventDefault(); tentar(async () => { if (!checar(await db.from('selection_cycles').update(dadosCiclo(f.elements)).eq('id', cicloId).select()).length) throw new Error('Nada foi salvo.'); await renderSel(); status('Ciclo salvo.'); }); }
});

// ---- Galeria de fotos dos projetos ----
let galProjetos = [], galProjeto = null, galFotos = [];
async function redimensionar(arq, max, qual) {
  const img = await createImageBitmap(arq);
  const k = Math.min(1, max / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, 0, 0, c.width, c.height);
  return await new Promise(r => c.toBlob(r, 'image/jpeg', qual));
}
async function renderGaleria() {
  galProjetos = checar(await db.from('projects').select('id,title,image_url').order('title'));
  if (!galProjetos.some(p => p.id === galProjeto)) galProjeto = galProjetos[0]?.id ?? null;
  if (galProjeto === null) { $('custom').innerHTML = '<h2>Galeria de fotos</h2><p>Cadastre um projeto primeiro, na aba Projetos.</p>'; return; }
  galFotos = checar(await db.from('project_media').select('*').eq('project_id', galProjeto).order('position').order('id'));
  const p = galProjetos.find(x => x.id === galProjeto);
  $('custom').innerHTML = `<h2>Galeria de fotos</h2>
  <div class="barra"><select id="gal-proj" aria-label="Projeto">${galProjetos.map(x => `<option value="${x.id}" ${x.id === galProjeto ? 'selected' : ''}>${esc(x.title)}</option>`).join('')}</select><span>${galFotos.length} foto(s)</span></div>
  <form id="gal-envio" class="barra" style="margin:1rem 0"><input id="gal-arq" type="file" accept="image/jpeg,image/png,image/webp" multiple required aria-label="Fotos"><button>Enviar fotos</button></form>
  <p><small>Até 20 fotos por envio e 40 por projeto. As imagens são reduzidas automaticamente e ganham uma miniatura.</small></p>
  <div class="gal-grade">${galFotos.map((f, i) => `<figure class="gal-item"><img src="${esc(safeUrl(f.thumb_url || f.url))}" alt="" loading="lazy">
  <input data-leg="${f.id}" value="${esc(f.caption)}" maxlength="200" placeholder="Legenda (opcional)" aria-label="Legenda">
  <div class="barra"><button type="button" class="alt" data-mover="${f.id}:-1" ${i === 0 ? 'disabled' : ''} aria-label="Mover para antes">←</button><button type="button" class="alt" data-mover="${f.id}:1" ${i === galFotos.length - 1 ? 'disabled' : ''} aria-label="Mover para depois">→</button>
  <button type="button" class="${p.image_url === f.url ? '' : 'alt'}" data-capa="${f.id}">${p.image_url === f.url ? 'Capa ✓' : 'Usar como capa'}</button><button type="button" class="alt" data-del-foto="${f.id}">Excluir</button></div></figure>`).join('')}</div>`;
}
async function enviarFotos() {
  const arqs = [...$('gal-arq').files].filter(a => /^image\/(jpeg|png|webp)$/.test(a.type)).slice(0, 20);
  if (!arqs.length) throw new Error('Escolha fotos JPG, PNG ou WebP.');
  const base = galFotos.reduce((m, f) => Math.max(m, f.position), -1) + 1;
  let feitas = 0;
  try {
    for (const [i, arq] of arqs.entries()) {
      status(`Enviando ${i + 1} de ${arqs.length}…`);
      const grande = await redimensionar(arq, 1600, .82), mini = await redimensionar(arq, 360, .75);
      if (!grande || !mini) throw new Error(`Não foi possível ler a imagem "${arq.name}".`);
      const nome = `galeria/${galProjeto}/${Date.now()}-${i}`;
      const subir = async (blob, caminho) => { checar(await db.storage.from(CONFIG.bucket).upload(caminho, blob, { contentType: 'image/jpeg' })); return db.storage.from(CONFIG.bucket).getPublicUrl(caminho).data.publicUrl; };
      const url = await subir(grande, nome + '.jpg'), thumb = await subir(mini, nome + '-t.jpg');
      const r = await db.from('project_media').insert({ project_id: galProjeto, url, thumb_url: thumb, position: base + i }).select();
      if (r.error) { await removerArquivos([url, thumb]).catch(console.error); throw r.error; }
      feitas++;
    }
  } finally { await renderGaleria(); }
  status(`${feitas} foto(s) enviada(s).`);
}
async function mudarFoto(id, dados) {
  if (!checar(await db.from('project_media').update(dados).eq('id', id).select()).length) throw new Error('Nada foi salvo. Verifique as permissões.');
}
$('custom').addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'gal-proj') { galProjeto = Number(t.value); tentar(renderGaleria); }
  if (d.leg) tentar(async () => { await mudarFoto(d.leg, { caption: t.value.trim() || null }); status('Legenda salva.'); });
});
$('custom').addEventListener('submit', e => {
  if (e.target.id !== 'gal-envio') return;
  e.preventDefault();
  const bs = e.target.querySelectorAll('button'); bs.forEach(b => { b.disabled = true; });
  tentar(enviarFotos).finally(() => bs.forEach(b => { b.disabled = false; }));
});
$('custom').addEventListener('click', e => {
  const d = e.target.dataset;
  if (d.mover) tentar(async () => {
    const [id, dir] = d.mover.split(':'), ordem = galFotos.map(f => String(f.id)), i = ordem.indexOf(id), j = i + Number(dir);
    if (j < 0 || j >= ordem.length) return;
    [ordem[i], ordem[j]] = [ordem[j], ordem[i]];
    await Promise.all(ordem.map((fid, pos) => ({ fid, pos })).filter(({ fid, pos }) => galFotos.find(f => String(f.id) === fid).position !== pos).map(({ fid, pos }) => mudarFoto(fid, { position: pos })));
    await renderGaleria();
  });
  if (d.capa) tentar(async () => {
    const f = galFotos.find(x => String(x.id) === d.capa);
    if (!checar(await db.from('projects').update({ image_url: f.url }).eq('id', galProjeto).select()).length) throw new Error('Não foi possível definir a capa.');
    await renderGaleria(); status('Capa definida.');
  });
  if (d.delFoto && confirm('Excluir esta foto?')) tentar(async () => {
    const f = galFotos.find(x => String(x.id) === d.delFoto), p = galProjetos.find(x => x.id === galProjeto);
    if (!checar(await db.from('project_media').delete().eq('id', f.id).select()).length) throw new Error('Nada foi excluído.');
    if (p.image_url === f.url) checar(await db.from('projects').update({ image_url: null }).eq('id', galProjeto).select());
    await removerArquivos([f.url, f.thumb_url]);
    await renderGaleria(); status('Foto excluída.');
  });
});
