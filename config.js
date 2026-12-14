const CONFIG = {
  url: 'https://lmjstoayjwldpmvxbpys.supabase.co',
  anonKey: 'COLE_AQUI_A_CHAVE_ANON_eyJ', // Settings > API Keys > Legacy
  bucket: 'LIGA',
  inscricaoUrl: '' // link do formulário de inscrição
};
let db = null, configError = '';
if (!window.supabase) configError = 'O SDK do Supabase não carregou. Verifique a conexão ou bloqueadores.';
else if (!CONFIG.anonKey.startsWith('eyJ')) configError = 'Falta colar a chave anon (eyJ...) em config.js.';
else db = window.supabase.createClient(CONFIG.url, CONFIG.anonKey);
if (configError) console.error(configError);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
