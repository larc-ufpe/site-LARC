(function () {
  var k = 'larc-tema', r = document.documentElement;
  function ler() { try { return localStorage.getItem(k); } catch (e) { return null; } }
  r.dataset.tema = ler() === 'claro' ? 'claro' : 'escuro';
  document.addEventListener('DOMContentLoaded', function () {
    var b = document.getElementById('tema');
    if (!b) return;
    function rotulo() { b.textContent = r.dataset.tema === 'claro' ? 'Modo escuro' : 'Modo claro'; }
    rotulo();
    b.addEventListener('click', function () {
      r.dataset.tema = r.dataset.tema === 'claro' ? 'escuro' : 'claro';
      try { localStorage.setItem(k, r.dataset.tema); } catch (e) {}
      rotulo();
    });
  });
})();
