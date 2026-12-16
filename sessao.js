// Sessão só na aba aberta: ao fechar a aba ou o navegador, é preciso entrar de novo.
(function () {
  try { Object.keys(localStorage).filter(function (k) { return /^sb-.*-auth-token/.test(k); }).forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
  if (typeof CONFIG === 'undefined' || !window.supabase || !/^(eyJ|sb_publishable_)/.test(CONFIG.anonKey)) return;
  try {
    db = window.supabase.createClient(CONFIG.url, CONFIG.anonKey, {
      auth: { storage: window.sessionStorage, storageKey: 'larc-sessao', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
    });
  } catch (e) { console.error(e); }
})();
