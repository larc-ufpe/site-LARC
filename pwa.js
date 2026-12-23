// Permite instalar o site como aplicativo e abrir as telas já visitadas mesmo sem internet.
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  navigator.serviceWorker.register('./sw.js').catch(function (e) { console.warn('Modo offline indisponível:', e); });
}
