/* Métier+ — textes en points (9 déc.) : la première phrase en tête, les suivantes en points courts sur deux colonnes.
   mpPoints(el, texte) remplit el et le retourne. Un texte d'une seule phrase reste tel quel. */
(function () {
  'use strict';
  function phrases(t) {
    return String(t == null ? '' : t).replace(/([.!?…])\s+(?=[A-ZÀÂÉÈÊÎÔÇ«0-9])/g, function (m, p, i, s) {
      /* ne pas couper après une abréviation (p. ex., env., po.) ni au milieu d'un nombre */
      var av = s.slice(Math.max(0, i - 4), i + 1);
      if (/(^|\s)(p|ex|env|art|no|max|min|po|pi)\.$/i.test(av)) return m;
      return p + '\n';
    }).split('\n').filter(function (x) { return x.trim(); });
  }
  window.mpPoints = function (el, texte) {
    var ph = phrases(texte);
    el.textContent = '';
    if (ph.length < 3) { el.textContent = texte == null ? '' : texte; if (el.classList) el.classList.remove('en-points'); return el; }
    if (el.classList) el.classList.add('en-points');
    var t = document.createElement('span'); t.className = 'tete'; t.textContent = ph[0]; el.appendChild(t);
    var l = document.createElement('span'); l.className = 'pts' + (ph.length === 2 ? ' un' : '');
    for (var i = 1; i < ph.length; i++) { var p = document.createElement('span'); p.className = 'pt'; p.textContent = ph[i]; l.appendChild(p); }
    el.appendChild(l);
    return el;
  };
})();
