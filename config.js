const CONFIG = {
  url: 'https://fymfzpmalfrydcfdgwku.supabase.co',
  anonKey: 'sb_publishable_M0HC9EJOYGjwTdslDhvwgg_xGUh0FkV', // Project Settings > API Keys > Publishable key
  bucket: 'LIGA',
  inscricaoUrl: '' // link do formulário de inscrição
};
let db = null, configError = '';
if (!window.supabase) configError = 'O SDK do Supabase não carregou. Verifique a conexão ou bloqueadores.';
else if (!/^(eyJ|sb_publishable_)/.test(CONFIG.anonKey)) configError = 'Falta colar a chave publishable (sb_publishable_...) em config.js.';
else db = window.supabase.createClient(CONFIG.url, CONFIG.anonKey, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
if (configError) console.error(configError);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[c]));

const safeUrl = u => {
  if (!u) return '';
  const s = String(u).trim();
  if (/^https?:\/\//i.test(s) || /^(\.\/|\/)/.test(s)) return s;
  return '';
};
