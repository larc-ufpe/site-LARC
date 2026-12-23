(function () {
  var k = 'larc-tema', r = document.documentElement;
  var SOL = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var LUA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1111.2 3a7 7 0 009.8 9.8z"/></svg>';
  function ler() { try { return localStorage.getItem(k); } catch (e) { return null; } }
  var salvo = ler();
  var claroNoSistema = false;
  try { claroNoSistema = window.matchMedia('(prefers-color-scheme: light)').matches; } catch (e) {}
  r.dataset.tema = salvo ? (salvo === 'claro' ? 'claro' : 'escuro') : (claroNoSistema ? 'claro' : 'escuro');
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.createElement('button');
    b.id = 'tema'; b.type = 'button';
    function atualizar() {
      var claro = r.dataset.tema === 'claro';
      b.innerHTML = claro ? LUA : SOL;
      b.title = b.ariaLabel = claro ? 'Ativar modo escuro' : 'Ativar modo claro';
    }
    b.addEventListener('click', function () {
      r.dataset.tema = r.dataset.tema === 'claro' ? 'escuro' : 'claro';
      try { localStorage.setItem(k, r.dataset.tema); } catch (e) {}
      atualizar();
    });
    atualizar();
    document.body.appendChild(b);
  });
})();
