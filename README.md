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
| `supabase/` | Scripts SQL numerados |
| `scripts/verificar.mjs` | Verificação automática antes de publicar |
| `.github/workflows/` | Verificação, versão dos arquivos e manutenção semanal |

## Banco de dados (Supabase)
Rode no SQL Editor, **na ordem**, uma consulta por arquivo: `supabase/01` → `05`.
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
