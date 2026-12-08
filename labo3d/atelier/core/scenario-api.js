/* =====================================================================
   Plomb3D — espace de noms global unique + registre des situations.
   Chargé EN PREMIER (avant physics.js, render.js, …, scenarios/*.js).
   Scripts classiques (pas de modules ES) : compatibilité iPad / artefact.
   Voir SCENARIO_API.md pour la documentation complète.
   ===================================================================== */
var Plomb3D = (typeof Plomb3D !== 'undefined') ? Plomb3D : {};
(function (P) {
  'use strict';

  /* ---------- Unités ----------
     Scène 3D : 1 unité = 2 po = 50,8 mm. Axes : x = horizontal (vers la droite),
     y = vertical (vers le haut), z = vers l'observateur. La tuyauterie est
     dessinée dans le plan z = 0 (plan de la vue en coupe). */
  P.U_MM = 50.8;
  P.unites = Object.freeze({
    mm: function (v) { return v / 50.8; },          // mm réels → unités 3D
    po: function (v) { return v / 2; },             // pouces → unités 3D
    m: function (v) { return v * 1000 / 50.8; },    // mètres → unités 3D
    versMm: function (u) { return u * 50.8; }       // unités 3D → mm
  });

  /* ---------- Registre des situations ---------- */
  var registre = {};
  var LIVRES = { C7: 'C7 — Évacuation', C8: 'C8 — Ventilation' };
  P.LIVRES = LIVRES;

  function erreur(id, t) { throw new Error('Plomb3D.register(' + (id || '?') + ') : ' + t); }

  P.register = function (s) {
    if (!s || typeof s !== 'object') erreur('', 'objet attendu');
    if (!/^s\d\d$/.test(s.id || '')) erreur(s.id, "id attendu de la forme 's01'");
    if (registre[s.id]) erreur(s.id, 'situation déjà enregistrée (un seul fichier par id)');
    if (!LIVRES[s.livre]) erreur(s.id, "livre attendu : 'C7' ou 'C8'");
    if (!s.titre) erreur(s.id, 'titre manquant');
    if (!s.article || !s.article.no || !s.article.texte) erreur(s.id, 'article {no, texte} manquant');
    if (typeof s.build !== 'function') erreur(s.id, 'build(ctx) manquant');
    ['step', 'etapes', 'dispose'].forEach(function (k) {
      if (s[k] !== undefined && typeof s[k] !== 'function') erreur(s.id, k + ' doit être une fonction');
    });
    if (s.article.court === undefined) erreur(s.id, 'article.court (résumé d\'une ligne pour la barre) manquant');
    var d = Object.assign({
      montages: { conforme: 'Montage conforme', nonConforme: 'Montage non conforme' },
      montageInitial: 'nonConforme', boucle: false, vues: null, enConstruction: false
    }, s);
    d.no = parseInt(s.id.slice(1), 10);
    registre[s.id] = Object.freeze(d);
    return d;
  };
  P.get = function (id) { return registre[id] || null; };
  P.liste = function () {
    return Object.keys(registre).sort().map(function (k) { return registre[k]; });
  };
  P._resetRegistre = function () { registre = {}; };   // tests seulement

  /* ---------- Squelette « En construction » ----------
     Utilisé par les fichiers squelettes ; à remplacer par une vraie situation. */
  P.squelette = function (def) {
    return P.register(Object.assign({
      enConstruction: true,
      build: function (ctx) {
        ctx.ui.legende("En construction : l'animation de cette situation sera ajoutée bientôt. Touche l'article pour lire l'exigence.");
      }
    }, def));
  };

  /* ---------- Petits outils partagés ---------- */
  P.util = Object.freeze({
    clamp: function (x, a, b) { return Math.max(a, Math.min(b, x)); },
    lerp: function (a, b, t) { return a + (b - a) * t; },
    fmt: function (x, dec) {
      return Number(x).toLocaleString('fr-CA', { maximumFractionDigits: dec === undefined ? 1 : dec });
    }
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(Plomb3D);
