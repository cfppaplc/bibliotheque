/* Atelier 3D — cellulaire : la 3D en plein écran, la banque et le panneau en volets (barre du bas : Pièces · 3D · Détails). */
(function () {
  'use strict';
  var mq = window.matchMedia('(max-width:700px)'), nav = document.querySelector('.nav-mob');
  if (!nav) return;
  function ouvrir(f) {
    document.body.classList.toggle('feuille-banque', f === 'banque');
    document.body.classList.toggle('feuille-panneau', f === 'panneau');
    nav.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.f === (f || ''))); });
  }
  nav.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var f = b.dataset.f, deja = f && document.body.classList.contains('feuille-' + f);
    ouvrir(deja ? '' : f);
  });
  document.addEventListener('click', function (e) {
    if (!mq.matches) return;
    if (e.target.closest('.ctrl .onglet-btn')) ouvrir('panneau');
    else if (e.target.closest('#liste .carte')) setTimeout(function () { ouvrir(''); }, 200);
    else if (e.target.closest('#bDessiner')) ouvrir('');
  });
  /* un point orange touché dans la 3D : la banque s'ouvre pour choisir la pièce à emboîter */
  document.addEventListener('pointerup', function (e) {
    if (!mq.matches || !e.target.closest || !e.target.closest('.pt')) return;
    setTimeout(function () {
      var A = window.Atelier && Atelier.app, s = A && A.ui.sel && A.ui.sel();
      if (s && s.type === 'port') ouvrir('banque');
    }, 250);
  });
  mq.addEventListener ? mq.addEventListener('change', function () { if (!mq.matches) ouvrir(''); }) : null;
})();
