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
    var t = document.createElement('span'); t.className = 'tete'; t.textContent = ph[0] + ' '; el.appendChild(t);
    var l = document.createElement('span'); l.className = 'pts' + (ph.length === 2 ? ' un' : '');
    for (var i = 1; i < ph.length; i++) { var p = document.createElement('span'); p.className = 'pt'; p.textContent = ph[i] + ' '; l.appendChild(p); }
    el.appendChild(l);
    return el;
  };
})();

/* 9 déc. (2) : titre d'étape en deux morceaux (pastille + titre) et valeurs en étiquettes séparées. Se fait tout seul sur le bandeau .leg. */
(function () {
  'use strict';
  function sp(c, t) { var e = document.createElement('span'); e.className = c; e.textContent = t; return e; }
  function titre(n) {
    if (n.querySelector('.num, .tit')) return;
    var t = n.textContent; if (!t) return;
    var m = /^(Étape \d+(?:\s\/\s\d+)?|En marche \d+\/\d+|Fiche)(?:\s·\s(.+))?$/.exec(t);
    n.textContent = '';
    if (m) { n.appendChild(sp('num', m[1])); if (m[2]) n.appendChild(sp('tit', m[2])); }
    else n.appendChild(sp('tit', t));
  }
  function valeurs(v) {
    if (v.querySelector('.ch')) return;
    var t = v.textContent; if (!t || (t.indexOf(' ; ') < 0 && !/à valider/i.test(t))) return;
    var note = '';
    var parts = t.split(/\s;\s/).map(function (x) {
      return x.replace(/\(?\s*(à valider[^;()]*)\)?\s*$/i, function (m, a) { if (!note) note = a.trim().replace(/[.\s]+$/, ''); return ''; })
              .replace(/[\s:(—–-]+$/, '').replace(/^\s+/, '');
    }).filter(function (x) { return x; });
    if (!parts.length && !note) return;
    v.textContent = '';
    parts.forEach(function (x) { v.appendChild(sp('ch', x)); });
    if (note) v.appendChild(sp('ch av', note.charAt(0).toUpperCase() + note.slice(1)));
    v.classList.add('chips');
  }
  function passe(leg) {
    var n = leg.querySelector('.n'); if (n) titre(n);
    var vs = leg.querySelectorAll('.val'); for (var i = 0; i < vs.length; i++) valeurs(vs[i]);
  }
  function demarrer() {
    if (!document.querySelector) return;
    var leg = document.querySelector('.leg'); if (!leg || !window.MutationObserver) return;
    var o = new MutationObserver(function () { o.disconnect(); try { passe(leg); } catch (e) {} o.observe(leg, { childList: true, subtree: true, characterData: true }); });
    passe(leg); o.observe(leg, { childList: true, subtree: true, characterData: true });
  }
  if (typeof document === 'undefined') return;
  if (document.readyState === 'loading' && document.addEventListener) document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
