# Site da LARC UFPE

Site estático (GitHub Pages) com dados e login no Supabase.
Endereço: https://larc-ufpe.github.io/site-LARC/

## Estrutura
| Arquivo | Função |
|---|---|
| `index.html`, `app.js` | Site público (páginas por `#/projetos`, `#/selecao`, `#/documentos`, `#/eventos`) |
| `participante.html`, `participante.js` | Login único (Área dos Ligantes) e portal dos membros |
| `admin.html`, `admin.js`, `disp.js` | Painel da diretoria |
| `config.js` | URL e chave **publishable** do Supabase (pública por natureza); `captchaSiteKey` opcional |
| `sessao.js` | Login só na aba aberta |
| `tema.js`, `tema.css`, `style.css` | Tema claro/escuro e estilos |
| `privacidade.html` | Política de privacidade |
| `manifest.webmanifest`, `sw.js`, `pwa.js`, `icons/` | App instalável e abertura offline das telas já visitadas (o `sw.js` nunca guarda dados do Supabase; ao mudar a lógica dele, troque `larc-v1` por `larc-v2`) |
| `og.png`, `sitemap.xml` | Imagem de pré-visualização (WhatsApp, Instagram) e mapa do site |
| `404.html` | Página de erro própria (usa o caminho `/site-LARC/`; ajuste se mudar o endereço) |
| `vendor/` | Biblioteca do Supabase hospedada aqui (atualize o nome do arquivo e as 3 páginas ao trocar de versão) |
| `supabase/` | Scripts SQL numerados (o `06` cria o processo seletivo e o `07`, a galeria de fotos dos projetos) |
| `scripts/verificar.mjs` | Verificação automática antes de publicar |
| `.github/workflows/` | Verificação, versão dos arquivos e manutenção semanal |

## Banco de dados (Supabase)
Rode no SQL Editor, **na ordem**, uma consulta por arquivo: `supabase/01` → `07`.
Os scripts podem ser repetidos sem problema. Depois, guarde aqui qualquer mudança nova de banco como um arquivo `06_...sql`.

## Configurações do Supabase que não ficam no código
- Authentication → URL Configuration: Site URL `https://larc-ufpe.github.io/site-LARC/` e Redirect URLs `https://larc-ufpe.github.io/site-LARC/**`
- Authentication → Sign In / Providers → Email: cadastro liberado, senha mínima 8 com letras e números, confirmação de e-mail (com SMTP próprio)
- Authentication → Attack Protection: CAPTCHA (Turnstile), se usado
- Edge Function `enviar-aviso`: guarde o código em `supabase/functions/enviar-aviso/` e os segredos (chave do e-mail) só no Supabase

## Rotinas do GitHub
- **Verificar site**: confere sintaxe, arquivos e ids a cada envio.
- **Versionar arquivos**: coloca `?v=` nos arquivos para ninguém ver versão antiga em cache.
- **Manutenção do Supabase**: toda segunda mantém o projeto ativo e, se existirem os segredos `SUPABASE_DB_URL` e `BACKUP_PASSPHRASE`, guarda um backup criptografado.

## Se algo der errado
- Site sem dados: abra o console do navegador (F12) e confira o erro. Projeto pausado? Reative em supabase.com/dashboard.
- Ninguém consegue entrar: confira a coluna `aprovado` em `profiles` e as configurações de Authentication.
- Perdeu o acesso de admin: no SQL Editor, `update public.profiles set role = 'admin', aprovado = true where id = (select id from auth.users where email = 'EMAIL');`

## Pessoas e acessos
Mantenha pelo menos dois admins, verificação em duas etapas no GitHub e no Supabase e a conta oficial da liga como dona dos dois.

## Compartilhamento, app instalável e busca
- A imagem `og.png` (1200x630) é a prévia do link. Se mudar o nome, o slogan ou o logo, gere outra com as mesmas medidas.
- Ao trocar o endereço do site (por exemplo, para `larc.ufpe.br`), atualize as URLs absolutas em `index.html` (canonical, og:url, og:image, dados estruturados), em `privacidade.html` e em `sitemap.xml`, além do caminho `/site-LARC/` do `404.html`.
- `robots.txt` só vale na raiz do domínio, por isso não existe em sites de projeto do GitHub Pages. As páginas `admin.html` e `participante.html` usam `noindex`.
- Para aparecer no Google, cadastre o site no Google Search Console e envie o `sitemap.xml`.

## Processo seletivo dentro do site
- A diretoria cria o ciclo (por exemplo `2027.1`, com datas e vagas) no painel, aba **Seleção**, e clica em **Abrir inscrições**. Só um ciclo fica ativo por vez.
- O formulário público fica em `#/inscricao`. Quem se inscreve recebe um protocolo; só a diretoria enxerga as inscrições.
- No painel: etapa de cada candidato, nota, observações internas, busca, filtro, exportação em CSV e geração de e-mail em cópia oculta e links de WhatsApp.
- Freios contra abuso no banco: e-mail único por ciclo, no máximo 30 inscrições a cada 10 minutos e 600 por ciclo. Se houver spam, apague as linhas na aba Seleção. Para barrar robôs de forma mais forte, o caminho é um formulário que passe por uma Edge Function com CAPTCHA.
- As inscrições com mais de 12 meses são apagadas automaticamente (precisa da extensão `pg_cron`).
- `inscricaoUrl` no `config.js` só é usada se não houver nenhum ciclo cadastrado.

## Galeria de fotos dos projetos
- No painel, aba **Galeria**: escolha o projeto, envie até 20 fotos de uma vez (JPG, PNG ou WebP), edite legendas, mude a ordem com as setas, escolha a capa e exclua. Cada foto é reduzida (até 1600 px) e ganha uma miniatura (360 px); o limite é 40 fotos por projeto.
- No site, a pasta do projeto abre uma galeria com setas, miniaturas, legenda, teclado (← →) e arrastar no celular. Pastas com várias fotos mostram o selo "N fotos".
- Ao excluir um projeto ou uma foto pelo painel, os arquivos também saem do armazenamento.
- Sem o SQL `07`, o site continua funcionando e mostra apenas a imagem de capa.
