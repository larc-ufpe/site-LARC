
const $ = id => document.getElementById(id);
const VIEWS = { visao: 'Visão geral', reunioes: 'Reuniões', projetos: 'Projetos', disp: 'Disponibilidade', okrs: 'OKRs', docs: 'Documentos' };
const ICON = { visao: 'M3 11l9-8 9 8v9H3z', reunioes: 'M3 7h12v10H3zM15 11l6-4v10l-6-4', projetos: 'M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z',
  disp: 'M4 5h16v15H4zM4 10h16M9 5v15M15 5v15', okrs: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 8a4 4 0 000 8 4 4 0 000-8z', docs: 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h7' };
const AREAS = ['Geral', 'SCARA PRR / Digital Twin', 'Seguidor de Linha', 'Braço Robótico', 'Gestão & Extensão', 'Mentoria'];
const PROJ = AREAS.slice(1, 5);
const COLS = [['a_fazer', 'A Fazer'], ['em_andamento', 'Em Andamento'], ['em_revisao', 'Em Revisão'], ['concluido', 'Concluído']];
const TAGS = ['Alta', 'Média', 'Baixa', 'Robótica', 'Controle', 'Automação'];
const CATS = ['Estatuto', 'Atas', 'Outros'];
let eu = null, membros = [], proj = PROJ[0], ciclo = null, okMembro = null, dAba = 'oficial';

const msg = (t, erro) => { $('aviso').textContent = t; $('aviso').className = erro ? 'erro' : ''; };
function tentarTravando(form, fn) {
  const bs = [...form.querySelectorAll('button:not([type=button])')];
  bs.forEach(b => { b.disabled = true; });
  return tentar(fn).finally(() => bs.forEach(b => { b.disabled = false; }));
}
async function tentar(f) {
  try { if (!db) throw new Error(configError); await f(); }
  catch (e) { console.error(e); msg('Erro: ' + e.message, true); }
}
const ok = ({ data, error }) => { if (error) throw error; return data; };
const hoje = () => new Date().toLocaleDateString('sv');
const fmt = d => d ? new Date(d).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '';
const sel = (n, ops, v) => `<select name="${n}" aria-label="${n}">${ops.map(o => `<option ${o === v ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
const inp = (n, ph, t = 'text', req) => `<input name="${n}" type="${t}" placeholder="${ph}" aria-label="${ph}" ${req ? 'required' : ''} ${t === 'number' ? 'step="any"' : ''}>`;
const del = (t, id) => `<button type="button" class="alt" data-del="${t}:${id}" aria-label="Excluir">×</button>`;
const nada = '<p>Nada por aqui ainda.</p>';
const abrirLink = (u, t) => safeUrl(u) ? `<a href="${esc(safeUrl(u))}" target="_blank" rel="noopener">${t}</a>` : '';
const val = f => Object.fromEntries([...f.elements].filter(e => e.name).map(e => [e.name, e.type === 'checkbox' ? e.checked : e.value.trim()]));
const camposCad = (v = {}) => `
<label>Nome completo<input name="full_name" required value="${esc(v.full_name)}" autocomplete="name"></label>
<label>Celular (WhatsApp, com DDD)<input name="phone" type="tel" required value="${esc(v.phone)}" autocomplete="tel" placeholder="(81) 90000-0000"></label>
<label>Curso<input name="course" value="${esc(v.course)}"></label>
<label>Período<input name="period" value="${esc(v.period)}" placeholder="ex.: 7º"></label>
<label>Equipe${sel('team', ['Controle', 'Robótica', 'Ainda não definida'], v.team)}</label>
<label class="chk"><input type="checkbox" name="notify_email" ${v.notify_email ? 'checked' : ''}> Aceito receber avisos da liga por e-mail</label>
<label class="chk"><input type="checkbox" name="notify_phone" ${v.notify_phone ? 'checked' : ''}> Aceito receber avisos por celular (WhatsApp)</label>
<small>Seus dados ficam visíveis só para você e para a diretoria e servem apenas para a gestão da liga.</small>`;

const VERSAO_POLITICA = '2026-12';
const CAPTCHA = (typeof CONFIG !== 'undefined' && CONFIG.captchaSiteKey) || '';
const widgets = {};
let recuperando = !!window.__recuperacao;
const pode = o => eu && (eu.role === 'admin' || o.created_by === eu.id);
function montarCaptcha(id) {
  if (!CAPTCHA || widgets[id] !== undefined) return;
  const render = () => { const el = $(id); if (el && widgets[id] === undefined) widgets[id] = window.turnstile.render(el, { sitekey: CAPTCHA, theme: 'auto' }); };
  if (window.turnstile) { render(); return; }
  if (!document.getElementById('cf-ts')) {
    const s = document.createElement('script');
    s.id = 'cf-ts'; s.async = true; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    document.head.appendChild(s);
  }
  const t = setInterval(() => { if (window.turnstile) { clearInterval(t); render(); } }, 200);
}
function tokenCaptcha(id) {
  if (!CAPTCHA) return undefined;
  const tk = widgets[id] !== undefined ? window.turnstile.getResponse(widgets[id]) : '';
  if (!tk) throw new Error('Confirme a verificação de segurança antes de continuar.');
  return tk;
}
async function comCaptcha(id, fn) {
  try { return await fn(tokenCaptcha(id)); }
  finally { if (CAPTCHA && widgets[id] !== undefined) window.turnstile.reset(widgets[id]); }
}
function fluxo(nome) {
  ['login', 'cadastro', 'esqueci'].forEach(id => { $(id).hidden = id !== nome; });
  document.querySelectorAll('.entrada-main .barra [data-lt]').forEach(x => x.classList.toggle('alt', x.dataset.lt !== (nome === 'esqueci' ? 'login' : nome)));
  montarCaptcha('cap-' + nome);
}
$('cadastro').innerHTML = `<label>E-mail<input name="email" type="email" required autocomplete="email"></label>
<label>Senha (mínimo 8 caracteres)<input name="password" type="password" required minlength="8" autocomplete="new-password"></label>${camposCad()}<label class="chk"><input type="checkbox" name="consent" required> <span>Li e aceito a <a href="./privacidade.html" target="_blank" rel="noopener">política de privacidade</a>.</span></label><div style="position:absolute;left:-9999px" aria-hidden="true"><input name="website" tabindex="-1" autocomplete="off"></div><div id="cap-cadastro" class="captcha"></div><button>Enviar cadastro</button>`;
$('rail').innerHTML = Object.entries(VIEWS).map(([k, n]) =>
  `<a href="#${k}" data-v="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg><span>${n}</span></a>`).join('');
$('meet').href = (typeof CONFIG !== 'undefined' && safeUrl(CONFIG.meetUrl)) ? safeUrl(CONFIG.meetUrl) : 'https://meet.google.com/';

async function rVisao() {
  const [av, re, ev, ta] = (await Promise.all([
    db.from('announcements').select('*').order('created_at', { ascending: false }).limit(30),
    db.from('meetings').select('*').gte('scheduled_at', new Date().toISOString()).order('scheduled_at').limit(5),
    db.from('events').select('*').gte('event_date', hoje()).order('event_date').limit(5),
    db.from('kanban_tasks').select('id').eq('assignee', eu.nome).neq('status', 'concluido')])).map(ok);
  $('vista').innerHTML = `<div class="duas"><div><h2>Mural de avisos</h2>
  <form class="card barra" data-t="announcements" data-x="${esc(JSON.stringify({ author_name: eu.nome }))}">${inp('title', 'Título', 'text', 1)}<textarea name="body" rows="3" placeholder="Comunicado" aria-label="Comunicado" style="width:100%"></textarea><button>Publicar</button></form>
  ${av.map(a => `<article class="card item"><strong>${esc(a.title)}</strong> ${eu.role === 'admin' || a.author_id === eu.id ? del('announcements', a.id) : ''}<br><small>${esc(a.author_name)} · ${fmt(a.created_at)}</small><p>${esc(a.body)}</p></article>`).join('') || nada}</div>
  <div><h2>Próximas reuniões</h2>${re.map(m => `<div class="card item">${esc(m.title)}<br><small>${fmt(m.scheduled_at)}</small> ${abrirLink(m.meet_url, 'Entrar')}</div>`).join('') || nada}
  <h2>Próximos eventos</h2>${ev.map(e => `<div class="card item">${esc(e.title)}<br><small>${esc(e.event_date)}</small></div>`).join('') || nada}
  <h2>Suas tarefas</h2><p>${ta.length} em aberto no quadro de projetos.</p></div></div>`;
}

function baixarIcs(m) {
  const f = d => new Date(d).toISOString().replace(/[-:]|\.\d{3}/g, '');
  const ini = new Date(m.scheduled_at), fim = new Date(+ini + 36e5);
  const t = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//LARC UFPE//PT', 'BEGIN:VEVENT', 'UID:m' + m.id + '@larc-ufpe', 'DTSTAMP:' + f(new Date()),
    'DTSTART:' + f(ini), 'DTEND:' + f(fim), 'SUMMARY:' + String(m.title || '').replace(/[,;\n]/g, ' '), 'DESCRIPTION:' + (m.meet_url || ''),
    'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Reunião da LARC', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([t], { type: 'text/calendar' }));
  a.download = 'reuniao-larc.ics';
  a.click();
}
async function rReun() {
  const d = window.__reun = ok(await db.from('meetings').select('*').order('scheduled_at', { ascending: false }));
  $('vista').innerHTML = `<h2>Reuniões</h2>
  <form class="card barra" data-t="meetings">${inp('title', 'Título', 'text', 1)}${sel('team_area', AREAS)}<input name="scheduled_at" type="datetime-local" required aria-label="Data e hora">${inp('meet_url', 'Link do Meet (https://meet.google.com/...)', 'url')}<button>Agendar</button></form>
  ${d.map(m => `<article class="card item ${new Date(m.scheduled_at) < new Date() ? 'passada' : ''}"><strong>${esc(m.title)}</strong> <span class="tag">${esc(m.team_area)}</span> ${pode(m) ? del('meetings', m.id) : ''}<br><small>${fmt(m.scheduled_at)}</small>
  <div class="barra">${safeUrl(m.meet_url) ? `<a class="btn" href="${esc(safeUrl(m.meet_url))}" target="_blank" rel="noopener">Entrar (Google Meet)</a><button type="button" class="alt" data-copy="${esc(safeUrl(m.meet_url))}">Copiar link</button>` : ''}<button type="button" class="alt" data-ics="${m.id}">Adicionar ao calendário</button></div>
  <details><summary>Pauta e ata</summary><textarea id="n${m.id}" rows="3" aria-label="Pauta e ata" style="width:100%">${esc(m.notes)}</textarea><button type="button" class="alt" data-ata="${m.id}">Salvar pauta/ata</button></details></article>`).join('') || nada}`;
}

async function rProj() {
  const d = ok(await db.from('kanban_tasks').select('*').eq('project_name', proj).order('position'));
  $('vista').innerHTML = `<div class="barra"><h2>Projetos</h2><select id="proj" aria-label="Projeto">${PROJ.map(p => `<option ${p === proj ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select></div>
  <form class="card barra" data-t="kanban_tasks" data-x="${esc(JSON.stringify({ project_name: proj }))}">${inp('title', 'Título da tarefa', 'text', 1)}${inp('description', 'Descrição')}<select name="assignee" aria-label="Responsável"><option value="">Responsável</option>${membros.map(m => `<option>${esc(m.name)}</option>`).join('')}</select>${sel('tag', TAGS)}<input name="due_date" type="date" aria-label="Prazo"><button>Adicionar</button></form>
  <div class="cols">${COLS.map(([s, n], i) => { const l = d.filter(t => t.status === s); return `<section class="col"><h3>${n} (${l.length})</h3>${l.map(t => `<article class="card item"><strong>${esc(t.title)}</strong> ${pode(t) ? del('kanban_tasks', t.id) : ''}<br><small>${esc(t.description)}</small><br><small>${esc(t.assignee)}</small> <span class="tag">${esc(t.tag)}</span> ${t.due_date ? `<small class="${t.due_date < hoje() && s !== 'concluido' ? 'atraso' : ''}">${esc(t.due_date)}</small>` : ''}
  <div class="barra">${i > 0 ? `<button type="button" class="alt" data-mv="${t.id}:${COLS[i - 1][0]}" aria-label="Mover para ${COLS[i - 1][1]}">←</button>` : ''}${i < 3 ? `<button type="button" class="alt" data-mv="${t.id}:${COLS[i + 1][0]}" aria-label="Mover para ${COLS[i + 1][1]}">→</button>` : ''}</div></article>`).join('')}</section>`; }).join('')}</div>`;
  $('proj').onchange = e => { proj = e.target.value; rota(); };
}

async function rDisp() {
  const [of, mine] = (await Promise.all([
    db.from('availability_official').select('*').order('member_name'),
    db.from('availability_submissions').select('*').eq('user_id', eu.id).order('created_at', { ascending: false }).limit(1)])).map(ok);
  const ult = mine[0], meuOf = of.find(o => o.user_id === eu.id), base = ult?.grid || meuOf?.grid || {};
  const abas = `<div class="barra"><h2>Disponibilidade</h2><button type="button" class="${dAba === 'oficial' ? '' : 'alt'}" data-dab="oficial">Planilha oficial</button><button type="button" class="${dAba === 'meus' ? '' : 'alt'}" data-dab="meus">Meus horários</button></div>`;
  if (dAba === 'oficial') { $('vista').innerHTML = abas + painelDisp(of) + consultaDisp(); return; }
  $('vista').innerHTML = abas + `<p>${ult ? `Última solicitação: <strong>${esc(ult.status)}</strong> em ${fmt(ult.created_at)}.${ult.note ? ' Observação: ' + esc(ult.note) : ''}` : 'Você ainda não enviou seus horários.'} Marque quando está livre e envie para análise da diretoria.</p>
  <div class="barra">${sel('team', EQUIPES, ult?.team || meuOf?.team)}<button type="button" data-envia="1">Enviar para análise</button></div>
  <div style="overflow-x:auto"><table class="tg"><tr><th></th>${SLOTS.map(s => `<th>${s}</th>`).join('')}</tr>${DIAS.map(di => `<tr><th>${di}</th>${SLOTS.map(s => {
    const k = di + '|' + s;
    return `<td><button type="button" class="${base[k] ? 'eu' : ''}" data-tg="${k}" aria-pressed="${!!base[k]}" aria-label="${di} ${s}"></button></td>`;
  }).join('')}</tr>`).join('')}</table></div>`;
}
async function enviarDisp() {
  const grid = {};
  document.querySelectorAll('[data-tg].eu').forEach(b => { grid[b.dataset.tg] = true; });
  const o = { member_name: eu.nome, team: document.querySelector('#vista [name=team]').value, grid };
  const pend = ok(await db.from('availability_submissions').select('id').eq('user_id', eu.id).eq('status', 'pendente'));
  if (pend.length) ok(await db.from('availability_submissions').update({ ...o, created_at: new Date().toISOString() }).eq('id', pend[0].id).select());
  else ok(await db.from('availability_submissions').insert(o).select());
  msg('Enviado para análise da diretoria.');
  rota();
}

function calcOkr() {
  document.querySelectorAll('[data-sem]').forEach(s => {
    let D = 0, G = 0;
    s.querySelectorAll('[data-r]').forEach(r => {
      const d = +r.querySelector('[data-okc$=":done"]').value || 0, g = +r.querySelector('[data-okc$=":goal"]').value || 0;
      D += d; G += g;
      r.querySelector('.p').textContent = (g ? Math.round(d / g * 100) : 0) + '%';
    });
    s.querySelector('.ps').textContent = (G ? Math.round(D / G * 100) : 0) + '%';
  });
}
async function rOkrs() {
  ciclo = ciclo || hoje().slice(0, 7);
  const d = ok(await db.from('okr_atividades').select('*').eq('cycle', ciclo).order('activity_date', { nullsFirst: false }).order('id'));
  const nomes = [...new Set(membros.map(m => m.name))].filter(Boolean).sort();
  okMembro = nomes.includes(okMembro) ? okMembro : nomes.includes(eu.nome) ? eu.nome : nomes[0];
  const pct = l => { const g = l.reduce((s, o) => s + Number(o.goal || 0), 0); return g ? Math.round(l.reduce((s, o) => s + Number(o.done || 0), 0) / g * 100) : 0; };
  const resumo = nomes.filter(n => d.some(o => o.member_name === n)).map(n => {
    const m = d.filter(o => o.member_name === n);
    return `<tr class="item"><td>${esc(n)}</td>${[1, 2, 3, 4].map(w => `<td>${pct(m.filter(o => o.week === w))}%</td>`).join('')}<td><strong>${pct(m)}%</strong></td></tr>`;
  }).join('');
  const meus = d.filter(o => o.member_name === okMembro);
  $('vista').innerHTML = `<div class="barra"><h2>OKRs</h2><input type="month" id="ciclo" value="${esc(ciclo)}" aria-label="Mês"><select id="okm" aria-label="Membro">${nomes.map(n => `<option ${n === okMembro ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
  <div class="okgrid">
  <section class="card mod" style="grid-column:1/-1"><h3>Resumo do mês</h3><div style="overflow-x:auto"><table><tr><th>Membro</th><th>Sem. 1</th><th>Sem. 2</th><th>Sem. 3</th><th>Sem. 4</th><th>Mês</th></tr>${resumo || '<tr><td colspan="6">Nenhuma atividade neste mês.</td></tr>'}</table></div></section>
  ${[1, 2, 3, 4].map(w => { const l = meus.filter(o => o.week === w); return `<section class="card mod" data-sem="${w}"><div class="barra" style="justify-content:space-between"><h3>Semana ${w}</h3><span class="tag ps">0%</span></div>${l.length ? `<div class="atv cab"><span>Data</span><span>Concl.</span><span>Obj.</span><span>%</span><span></span></div>${l.map(o => `<div class="atv item" data-r><input class="at" value="${esc(o.activity)}" data-okc="${o.id}:activity" placeholder="Atividade" aria-label="Atividade"><input type="date" value="${esc(o.activity_date)}" data-okc="${o.id}:activity_date" aria-label="Data"><input type="number" step="any" value="${esc(o.done)}" data-okc="${o.id}:done" aria-label="Concluído"><input type="number" step="any" value="${esc(o.goal)}" data-okc="${o.id}:goal" aria-label="Objetivo"><span class="p">0%</span>${del('okr_atividades', o.id)}</div>`).join('')}` : '<p>Sem atividades nesta semana.</p>'}<button type="button" class="alt" data-addok="${w}">+ Atividade</button></section>`; }).join('')}
  </div>`;
  $('ciclo').onchange = e => { ciclo = e.target.value || ciclo; rota(); };
  $('okm').onchange = e => { okMembro = e.target.value; rota(); };
  calcOkr();
}

async function rDocs() {
  const [internos, resPart] = await Promise.all([
    db.from('internal_docs').select('*').order('created_at', { ascending: false }).then(ok),
    db.from('documents').select('*').eq('audience', 'participante').order('title')
  ]);
  const d = internos;
  const docsPart = resPart.error ? [] : (resPart.data || []);
  const adm = eu.role === 'admin';
  const blocoPart = docsPart.length
    ? `<h3>Documentos para participantes</h3>${docsPart.map(x => `<div class="card item barra"><strong>${esc(x.title)}</strong>${x.description ? `<small>${esc(x.description)}</small>` : ''}${String(x.file_url || '').startsWith('private:') ? `<button type="button" class="alt" data-doc="${esc(String(x.file_url).slice(8))}">Abrir</button>` : abrirLink(x.file_url, 'Abrir')}</div>`).join('')}`
    : '';
  $('vista').innerHTML = `<h2>Documentos</h2>${adm ? `<form id="docf" class="card barra"><input name="title" placeholder="Título" required aria-label="Título">${sel('category', CATS)}<input name="file" type="file" required aria-label="Arquivo"><button>Enviar documento</button></form>` : ''}
  ${blocoPart}
  ${CATS.map(c => { const l = d.filter(x => x.category === c); return l.length ? `<h3>${c}</h3>${l.map(x => `<div class="card item barra"><strong>${esc(x.title)}</strong><small>${fmt(x.created_at)}</small><button type="button" class="alt" data-doc="${esc(x.file_path)}">Abrir</button>${adm ? `<button type="button" class="alt" data-deldoc="${x.id}:${esc(x.file_path)}" aria-label="Excluir">×</button>` : ''}</div>`).join('')}` : ''; }).join('') || (!docsPart.length ? nada : '')}`;
}
async function rPerfil() {
  const d = ok(await db.from('member_details').select('*').eq('user_id', eu.id).maybeSingle()) || {};
  $('vista').innerHTML = `<h2>Meu cadastro</h2><p>${esc(eu.email)}</p><form id="perfilf" class="card" style="display:grid;gap:.7rem;max-width:28rem">${camposCad(d)}<button>Salvar</button></form><h3 style="margin-top:2rem">Privacidade</h3><p><a href="./privacidade.html" target="_blank" rel="noopener">Política de privacidade</a></p><button type="button" class="alt" data-excluir-conta="1">Excluir minha conta e meus dados</button>`;
}

const R = { visao: rVisao, reunioes: rReun, projetos: rProj, disp: rDisp, okrs: rOkrs, docs: rDocs, perfil: rPerfil };
function filtrar() {
  const q = $('busca').value.toLowerCase();
  document.querySelectorAll('#vista .item').forEach(e => e.hidden = !!q && !e.textContent.toLowerCase().includes(q));
}
function rota() {
  if (!eu) return;
  const v = R[location.hash.slice(1)] ? location.hash.slice(1) : 'visao';
  document.querySelectorAll('#rail a').forEach(a => a.classList.toggle('on', a.dataset.v === v));
  tentar(async () => { await R[v](); filtrar(); });
}
addEventListener('hashchange', () => { msg(''); rota(); });
$('busca').oninput = filtrar;

document.addEventListener('submit', e => {
  const f = e.target;
  if (f.id === 'cadastro') {
    e.preventDefault();
    return tentarTravando(f, async () => {
      const { email, password, website, ...dados } = val(f);
      if (website) return;
      dados.consent_version = VERSAO_POLITICA;
      const r = ok(await comCaptcha('cap-cadastro', t => db.auth.signUp({ email, password, options: { data: dados, captchaToken: t } })));
      f.reset();
      if (r.session) { msg('Cadastro enviado.'); await iniciar(); }
      else msg('Cadastro enviado. Confirme seu e-mail (veja também o spam) e depois entre. A diretoria precisa aprovar seu acesso.');
    });
  }
  if (f.id === 'esqueci') {
    e.preventDefault();
    return tentarTravando(f, async () => {
      const email = f.elements.email.value.trim();
      ok(await comCaptcha('cap-esqueci', t => db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname, captchaToken: t })));
      f.reset();
      msg('Se o e-mail estiver cadastrado, enviamos um link para criar uma nova senha. Veja também o spam.');
    });
  }
  if (f.id === 'novaf') {
    e.preventDefault();
    return tentarTravando(f, async () => {
      const a = f.elements.s1.value, b = f.elements.s2.value;
      if (a.length < 8) throw new Error('Use pelo menos 8 caracteres.');
      if (a !== b) throw new Error('As senhas não são iguais.');
      ok(await db.auth.updateUser({ password: a }));
      recuperando = false; f.reset();
      msg('Senha alterada. Você já está dentro.');
      await iniciar();
    });
  }
  if (f.id === 'perfilf') {
    e.preventDefault();
    return tentarTravando(f, async () => {
      const v = val(f);
      ok(await db.from('member_details').upsert({ user_id: eu.id, email: eu.email, ...v, updated_at: new Date().toISOString() }, { onConflict: 'user_id' }).select());
      if (v.full_name) eu.nome = v.full_name;
      msg('Cadastro atualizado.');
    });
  }
  if (f.id === 'docf') {
    e.preventDefault();
    return tentarTravando(f, async () => {
      const el = f.elements, arq = el.file.files[0];
      const path = `${el.category.value.toLowerCase()}/${Date.now()}-${arq.name.normalize('NFD').replace(/[^\w.-]+/g, '')}`;
      ok(await db.storage.from('INTERNO').upload(path, arq));
      try { ok(await db.from('internal_docs').insert({ title: el.title.value.trim(), category: el.category.value, file_path: path }).select()); }
      catch (err) { await db.storage.from('INTERNO').remove([path]); throw err; }
      msg('Documento enviado.'); rota();
    });
  }
  if (!f.dataset.t) return;
  e.preventDefault();
  tentarTravando(f, async () => {
    const o = {};
    for (const el of f.elements) {
      if (!el.name) continue;
      const v = el.value.trim();
      o[el.name] = v === '' ? null : el.type === 'number' ? Number(v) : el.type === 'datetime-local' ? new Date(v).toISOString() : v;
    }
    Object.assign(o, JSON.parse(f.dataset.x || '{}'));
    if (f.dataset.t === 'kanban_tasks') o.position = Date.now();
    ok(await db.from(f.dataset.t).insert(o).select());
    msg('Salvo.');
    rota();
  });
});
document.addEventListener('click', e => {
  const b = e.target.closest('button'), d = b?.dataset;
  if (!d) return;
  if (d.lt) fluxo(d.lt);
  if (d.excluirConta && confirm('Isso apaga sua conta e seus dados cadastrais e não pode ser desfeito. Continuar?') && confirm('Confirmação final: excluir a conta definitivamente?')) tentar(async () => {
    ok(await db.rpc('excluir_minha_conta'));
    await db.auth.signOut({ scope: 'local' });
    limpar(); msg('Conta excluída.');
    await iniciar();
  });
  if (b.classList.contains('sair')) tentar(sair);
  if (d.del && confirm('Excluir este item?')) tentar(async () => {
    const [t, id] = d.del.split(':');
    if (!ok(await db.from(t).delete().eq('id', id).select()).length) throw new Error('Nada foi excluído (sem permissão).');
    msg('Excluído.'); rota();
  });
  if (d.deldoc && confirm('Excluir este documento?')) tentar(async () => {
    const i = d.deldoc.indexOf(':'), id = d.deldoc.slice(0, i), path = d.deldoc.slice(i + 1);
    if (!ok(await db.from('internal_docs').delete().eq('id', id).select()).length) throw new Error('Nada foi excluído (sem permissão).');
    await db.storage.from('INTERNO').remove([path]);
    msg('Documento excluído.'); rota();
  });
  if (d.doc) tentar(async () => {
    const w = window.open('', '_blank');
    try { w.location = ok(await db.storage.from('INTERNO').createSignedUrl(d.doc, 300)).signedUrl; }
    catch (err) { w.close(); throw err; }
  });
  if (d.copy) tentar(async () => { await navigator.clipboard.writeText(d.copy); msg('Link copiado.'); });
  if (d.ics) { const m = (window.__reun || []).find(x => String(x.id) === d.ics); if (m) baixarIcs(m); }
  if (d.ata) tentar(async () => { ok(await db.from('meetings').update({ notes: $('n' + d.ata).value }).eq('id', d.ata).select()); msg('Pauta/ata salva.'); });
  if (d.mv) tentar(async () => {
    const [id, s] = d.mv.split(':');
    ok(await db.from('kanban_tasks').update({ status: s, position: Date.now() }).eq('id', id).select());
    rota();
  });
  if (d.dab) { dAba = d.dab; rota(); }
  if (d.tg) { b.classList.toggle('eu'); b.setAttribute('aria-pressed', b.classList.contains('eu')); }
  if (d.envia) tentar(enviarDisp);
  if (d.addok) tentar(async () => {
    ok(await db.from('okr_atividades').insert({ cycle: ciclo, member_name: okMembro, week: Number(d.addok), activity_date: hoje(), done: 0, goal: 1 }).select());
    rota();
  });
});
document.addEventListener('change', e => {
  const t = e.target, c = t.dataset.okc;
  if (!c) return;
  const [id, campo] = c.split(':'), num = campo === 'done' || campo === 'goal';
  calcOkr();
  tentar(async () => {
    const v = t.value.trim();
    ok(await db.from('okr_atividades').update({ [campo]: num ? Number(v || 0) : v || null }).eq('id', id).select());
    msg('Salvo.');
  });
});

function limpar() { eu = null; membros = []; okMembro = null; ciclo = null; proj = PROJ[0]; dAba = 'oficial'; $('vista').innerHTML = ''; }
async function sair() {
  const { error } = await db.auth.signOut();
  if (error) throw error;
  limpar(); msg('');
  await iniciar();
}
async function iniciar() {
  const { session } = ok(await db.auth.getSession());
  if (recuperando) {
    $('entrada').hidden = true; $('app').hidden = true; $('pendente').hidden = true;
    if (session) { $('nova').hidden = false; return; }
    recuperando = false; $('entrada').hidden = false; montarCaptcha('cap-login');
    msg('O link expirou ou já foi usado. Peça um novo em "Esqueci minha senha".', true);
    return;
  }
  $('entrada').hidden = !!session; $('app').hidden = true; $('pendente').hidden = true; $('nova').hidden = true;
  if (!session) { limpar(); montarCaptcha('cap-login'); return; }
  const p = ok(await db.from('profiles').select('*').eq('id', session.user.id).maybeSingle());
  if (!p) throw new Error('Perfil não encontrado. A diretoria precisa rodar o supabase_intranet.sql.');
  eu = { id: session.user.id, nome: p.name || session.user.email, role: p.role, email: session.user.email };
  if (p.aprovado === false && p.role !== 'admin') { $('pendente').hidden = false; return; }
  membros = ok(await db.from('profiles').select('id,name').order('name'));
  $('app').hidden = false;
  $('usuario').textContent = eu.nome;
  $('adminlink').hidden = eu.role !== 'admin';
  rota();
}
$('login').addEventListener('submit', e => {
  e.preventDefault();
  tentarTravando($('login'), async () => {
    const f = $('login').elements;
    ok(await comCaptcha('cap-login', t => db.auth.signInWithPassword({ email: f.email.value.trim(), password: f.password.value, options: { captchaToken: t } })));
    $('login').reset(); msg('');
    await iniciar();
    if (eu && eu.role === 'admin') location.replace('./admin.html');
  });
});
if (db) db.auth.onAuthStateChange(ev => {
  if (ev === 'PASSWORD_RECOVERY') {
    recuperando = true;
    $('entrada').hidden = true; $('app').hidden = true; $('pendente').hidden = true; $('nova').hidden = false;
  }
});
tentar(iniciar);

document.addEventListener('click', e => { if (e.target.closest('.pular')) { e.preventDefault(); $('conteudo').focus(); } });
