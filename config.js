const CONFIG = {
  url: 'https://fymfzpmalfrydcfdgwku.supabase.co',
  anonKey: 'COLE_AQUI_A_CHAVE_sb_publishable', // Project Settings > API Keys > Publishable key
  bucket: 'LIGA',
  inscricaoUrl: '' // link do formulário de inscrição
};
let db = null, configError = '';
if (!window.supabase) configError = 'O SDK do Supabase não carregou. Verifique a conexão ou bloqueadores.';
else if (!/^(eyJ|sb_publishable_)/.test(CONFIG.anonKey)) configError = 'Falta colar a chave publishable (sb_publishable_...) em config.js.';
else db = window.supabase.createClient(CONFIG.url, CONFIG.anonKey);
if (configError) console.error(configError);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const safeUrl = u => /^https?:\/\//i.test(u || '') ? esc(u) : '';
