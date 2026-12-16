const $ = id => document.getElementById(id);
// [coluna, rótulo, tipo, opções ou formatos aceitos]
const TABELAS = {
  projects: { nome: 'Projetos', campos: [['title','Título'],['description','Descrição','textarea'],
    ['area','Área','select',['Robótica','Controle','Automação']],
    ['category','Categoria','select',['Congressos','Plantas Didáticas','Apresentações Internas']],
    ['image_url','Imagem','file','image/*'],['link_url','Link externo','url'],['file_url','Documento','file','.pdf,.ppt,.pptx,.doc,.docx']] },
  events: { nome: 'Eventos', campos: [['title','Título'],['event_date','Data','date'],['location','Local'],['description','Descrição','textarea']] },
  documents: { nome: 'Documentos', campos: [['title','Título'],['description','Descrição','textarea'],['file_url','PDF','file','.pdf']] },
  profiles: { nome: 'Permissões', campos: [['name','Nome'],['role','Perfil','select',['participante','admin']]] },
  team: { nome: 'Direção', campos: [['name','Nome'],['role','Cargo'],['sort_order','Ordem','number'],['photo_url','Foto','file','image/*']] }
};
let tabela = 'projects', editando = null;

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
  if (s) {
    const p = checar(await db.from('profiles').select('role').eq('id', s.user.id).maybeSingle());
    if (p?.role !== 'admin') { location.replace('./participante.html'); return; }
  }
  $('login').hidden = !!s;
  $('painel').hidden = $('sair').hidden = !s;
  if (s) abrir(tabela);
}

function formulario(reg) {
  editando = reg || null;
  $('editor').innerHTML = `<h2>${reg ? 'Editar registro' : 'Novo registro'}</h2>` +
    TABELAS[tabela].campos.map(([k, rotulo, tipo = 'text', op]) => {
      const v = esc(reg?.[k]);
      let campo = `<input name="${k}" type="${tipo}" value="${v}" ${k === 'title' || k === 'name' ? 'required' : ''}>`;
      if (tipo === 'textarea') campo = `<textarea name="${k}" rows="4">${v}</textarea>`;
      if (tipo === 'select') campo = `<select name="${k}">${op.map(o => `<option ${reg?.[k] === o ? 'selected' : ''}>${o}</option>`).join('')}</select>`;
      if (tipo === 'file') campo = `<input name="${k}" type="file" accept="${op}">${v ? '<small>Já há um arquivo. Envie outro só para substituir.</small>' : ''}`;
      return `<label>${rotulo}${campo}</label>`;
    }).join('') +
    `<button class="btn">Salvar</button>${reg ? '<button type="button" class="alt" id="cancelar">Cancelar</button>' : ''}`;
  if (reg) $('cancelar').onclick = () => formulario();
}

async function listar() {
  const atual = tabela;
  const dados = checar(await db.from(atual).select('*').order('id', { ascending: false }));
  if (atual !== tabela) return;
  $('registros').innerHTML = dados.map(r =>
    `<li>${esc(r.title || r.name)}${r.role ? ' (' + esc(r.role) + ')' : ''} <button data-editar="${r.id}">Editar</button> <button class="alt" data-excluir="${r.id}">Excluir</button></li>`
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
      formulario();
      await listar();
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
  $('abas').innerHTML = Object.entries(TABELAS).map(([k, t]) =>
    `<button data-aba="${k}" aria-pressed="${k === tabela}">${t.nome}</button>`).join('');
  $('registros').innerHTML = '';
  formulario();
  tentar(listar);
}
$('abas').onclick = e => { if (e.target.dataset.aba) { status(''); abrir(e.target.dataset.aba); } };

$('editor').addEventListener('submit', () => tentar(async () => {
  const botao = $('editor').querySelector('.btn');
  const atual = tabela, reg = editando, novos = [], antigos = [], linha = {};
  if (atual === 'profiles' && !reg) throw new Error('Crie usuários em Authentication > Users no Supabase; aqui só se altera o perfil.');
  botao.disabled = true;
  status('Salvando…');
  try {
    for (const [k, , tipo] of TABELAS[atual].campos) {
      const el = $('editor').elements.namedItem(k);
      if (tipo !== 'file') linha[k] = el.value.trim() || null;
      else if (el.files[0]) {
        linha[k] = await enviar(el.files[0]);
        novos.push(linha[k]);
        antigos.push(reg?.[k]);
      }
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

$('login').addEventListener('submit', () => tentar(async () => {
  status('Entrando…');
  const f = $('login').elements;
  const { session } = checar(await db.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value }));
  status('');
  $('login').reset();
  sessao(session);
}));
$('sair').onclick = () => tentar(async () => {
  const { error } = await db.auth.signOut();
  if (error) throw error;
  sessao(null);
  status('Você saiu.');
});
tentar(async () => sessao(checar(await db.auth.getSession()).session));
