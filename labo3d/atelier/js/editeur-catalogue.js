/* =====================================================================
   Atelier 3D — banque de raccords : chargement, normalisation, recherche, vignettes.
   Source : catalogue/catalogue.json (banque complète) ; sinon catalogue-essai.json (15 entrées ABS d'essai).
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v;
  var SOURCES = ['catalogue/catalogue.json', 'catalogue-essai.json'];
  var FAMILLES = { coude: 'Coudes', te: 'Tés', y: 'Y', reduction: 'Réductions', adaptateur: 'Adaptateurs', siphon: 'Siphons', regard: 'Regards',
    bouchon: 'Bouchons', robinet: 'Robinets', appareil: 'Appareils', support: 'Supports', tuyau: 'Tuyaux' };
  var USAGES = { evacuation: 'Évacuation', ventilation: 'Ventilation', egout: 'Égout', alimentation: 'Alimentation' };
  var MATERIAUX = ['ABS', 'PVC-BNQ', 'cuivre', 'PEX'];

  /* débordement des appareils (mm au-dessus du plancher), lu sur fittings.js (debordementY) [E pour la laveuse] */
  var DEBORDEMENT = { lavabo: 817.9, toilette: 387, evierCuisine: 914.4, baignoire: 304.8, receveurDouche: 81.3, bacALaver: 863.6, colonneLaveuse: 1067, avaloirSol: 0, urinoir: 610, evierLaveVaisselle: 914.4, vidoir: 254 };
  /* entrée brute → entrée normalisée (ne modifie pas l'original). Ports ramenés au POINT DE JONCTION (voir outils.compat) ;
     « bouche » = position d'origine (embouchure), pour l'affichage des points orange. */
  function normaliser(e) {
    if (!e || !e.id) return null;
    var dn = O.normDn(e.dn), mat = O.famMat(e.materiau || 'ABS');
    var c = e.construire || {}, prm = c.params || {}, nomMin = (e.nom || '').toLowerCase();
    var fnBrut = String(c.fonction || e.famille || ''), src = /^fittings\./.test(fnBrut) ? 'fittings' : /^Atelier\.raccords\./.test(fnBrut) ? 'raccords' : '';
    var fn = fnBrut.replace(/^fittings\.|^Atelier\.raccords\./, '');
    var ports = (e.ports || []).map(function (p, i) {
      var pdn = O.normDn(p.dn || dn), rac = p.raccord || 'CF', d = v.norm(v.arr(p.dir || [0, 1, 0])), bouche = v.arr(p.pos || [0, 0, 0]);
      var emb = p.emboiture !== undefined ? +p.emboiture : (O.estFemelle(rac) ? O.dimMm(mat, pdn).emb : 0);
      var jonction = O.estMale(rac) ? bouche : v.sub(bouche, v.mul(d, emb));
      var cle = prm[p.nom] && typeof prm[p.nom].cle === 'string' ? prm[p.nom].cle.split(':')[0] : null;
      var pm = cle ? ({ ABS: 'ABS', BNQ: 'PVC-BNQ', CU: 'cuivre', PEX: 'PEX', NPT: 'NPT' }[cle] || O.matPort(mat, rac))
        : /^filet/.test(rac) ? 'NPT' : fn === 'adaptateurBNQ' ? (rac === 'CM' ? 'ABS' : 'PVC-BNQ') : O.matPort(mat, rac);
      return { nom: p.nom || ('p' + (i + 1)), pos: jonction, bouche: bouche, dir: d, dn: pdn, raccord: rac, emboiture: emb, materiau: pm,
        usage: (e.famille === 'appareil' && (pm === 'cuivre' || pm === 'PEX' || /^E[FC]$/.test(p.nom))) ? 'alimentation' : (e.usage || 'evacuation') };
    });
    var rayon = prm.rayon || (/grand/.test(nomMin) ? 'grand' : /court/.test(nomMin) ? 'court' : /1\/8|45/.test(nomMin) ? '1/8' : null);
    var app = e.famille === 'appareil';
    var integre = e.siphonIntegre !== undefined ? !!e.siphonIntegre : (app && fn !== 'lavabo' && prm.siphon !== false);
    var deb = e.debordement !== undefined ? +e.debordement : (prm.debordement !== undefined ? +prm.debordement : (app && DEBORDEMENT[fn] !== undefined ? DEBORDEMENT[fn] : null));
    return Object.freeze({ id: String(e.id), nom: e.nom || e.id, materiau: mat, famille: e.famille || 'adaptateur', usage: e.usage || 'evacuation', dn: dn,
      ports: ports, construire: { fonction: fn, source: src, params: prm }, codeNotes: e.codeNotes || null, magasin: e.magasin || null,
      rayon: rayon, sanitaire: /sanitaire/i.test(fn) || /sanitaire/.test(nomMin), siphonIntegre: integre, debordement: deb,
      cherche: (e.nom + ' ' + e.id + ' ' + mat + ' ' + (FAMILLES[e.famille] || '') + ' ' + O.dnTxt(dn) + ' ' + (e.magasin || '')).toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, ''), brut: e });
  }

  function creer(liste, source) {
    var parId = {}, tout = [];
    (liste || []).forEach(function (e) { var n = normaliser(e); if (n && !parId[n.id]) { parId[n.id] = n; tout.push(n); } });
    function get(id) { return parId[id] || null; }
    /* filtrer({texte, materiau, usage, famille}) */
    function filtrer(f) {
      f = f || {}; var mots = (f.texte || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/\s+/).filter(Boolean);
      return tout.filter(function (e) {
        if (f.materiau && e.materiau !== f.materiau) return false;
        if (f.usage && e.usage !== f.usage) return false;
        if (f.famille && e.famille !== f.famille) return false;
        return mots.every(function (m) { return e.cherche.indexOf(m) >= 0; });
      });
    }
    /* trouver({famille, materiau, dn, rayon, sanitaire, fonction, texte}) → première entrée qui correspond (exemples) */
    function trouver(c) {
      return tout.filter(function (e) {
        return Object.keys(c).every(function (k) {
          if (k === 'texte') return e.cherche.indexOf(c.texte.toLowerCase()) >= 0;
          if (k === 'fonction') return String(e.construire.fonction).toLowerCase() === c.fonction.toLowerCase();
          if (k === 'dn') return e.dn === O.normDn(c.dn);
          if (k === 'dnb') return e.ports.some(function (p) { return p.dn === O.normDn(c.dnb); });
          return e[k] === c[k];
        });
      })[0] || null;
    }
    /* entrée « tuyau » pour un matériau et un diamètre (créée au besoin) */
    function tuyau(mat, dn) {
      dn = O.normDn(dn);
      var t = tout.filter(function (e) { return e.famille === 'tuyau' && O.famMat(e.materiau) === O.famMat(mat) && e.dn === dn; })[0];
      return t || { id: 'tuyau-' + mat + '-' + dn, nom: 'Tuyau ' + mat + ' ' + O.dnTxt(dn), materiau: mat, famille: 'tuyau', usage: 'evacuation', dn: dn, ports: [], construire: { fonction: 'tuyau', params: {} } };
    }
    return { tout: tout, get: get, filtrer: filtrer, trouver: trouver, tuyau: tuyau, source: source || '' };
  }

  /* charger(rappel(cat, message)) : banque complète si elle existe, sinon catalogue d'essai */
  function charger(rappel) {
    var i = 0;
    function essai() {
      if (i >= SOURCES.length) { rappel(creer([], ''), "La banque de raccords n'a pas pu être chargée (ouvre l'app depuis le site, pas comme fichier)."); return; }
      var src = SOURCES[i++];
      if (typeof fetch !== 'function') return essai();
      fetch(src + '?v=' + Date.now(), { cache: 'no-store' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
        .then(function (j) {
          var l = Array.isArray(j) ? j : (j && (j.entrees || j.raccords || j.pieces)) || [];
          if (!l.length) throw new Error('vide');
          rappel(creer(l, src), null);
        }).catch(function () { essai(); });
    }
    essai();
  }

  /* ---------- Vignettes SVG (48 × 48), couleur selon le matériau ---------- */
  var COUL = { ABS: '#1c1e20', 'PVC-BNQ': '#2e9a4c', cuivre: '#c77a4a', PEX: '#c0392b' };
  function vignette(e) {
    var c = COUL[e.materiau] || '#1c1e20', g = '#a9b0b7', fn = String(e.construire.fonction || '').toLowerCase();
    var t = function (d, w, col) { return '<path d="' + d + '" fill="none" stroke="' + (col || c) + '" stroke-width="' + (w || 7) + '" stroke-linecap="butt" stroke-linejoin="round"/>'; };
    var hub = function (x, y, rot) { return '<rect x="' + (x - 6) + '" y="' + (y - 3) + '" width="12" height="6" rx="1.5" fill="' + g + '" transform="rotate(' + (rot || 0) + ' ' + x + ' ' + y + ')"/>'; };
    var s = '';
    switch (e.famille) {
      case 'coude':
        if (e.rayon === '1/8' || /45|1\/8/.test(e.nom)) s = t('M14 6 V22 L32 40', 7) + hub(14, 8) + hub(30, 38, 45);
        else s = t('M12 6 V24 Q12 36 24 36 H42', 7) + hub(12, 8) + hub(40, 36, 90); break;
      case 'te': s = t('M18 4 V44', 8) + (e.sanitaire ? t('M22 24 Q30 24 30 30 V30 M22 22 H42', 6) : t('M22 24 H42', 6)) + hub(18, 6) + hub(18, 42) + hub(40, 24, 90); break;
      case 'y': s = t('M18 4 V44', 8) + t('M20 26 L38 10', 6) + hub(18, 42) + hub(36, 12, 45); break;
      case 'reduction': s = '<path d="M14 6 H34 V18 L28 28 V42 H20 V28 L14 18 Z" fill="' + c + '"/>' + hub(24, 8); break;
      case 'adaptateur': s = '<path d="M14 8 H34 V22 H30 V42 H18 V22 H14 Z" fill="' + c + '"/><rect x="16" y="30" width="16" height="4" fill="' + g + '"/>'; break;
      case 'siphon': s = t('M12 4 V26 A9 9 0 0 0 30 26 V22 H44', 6) + hub(40, 22, 90); break;
      case 'regard': s = t('M18 4 V44', 8) + '<rect x="24" y="17" width="14" height="14" rx="2" fill="' + g + '"/>'; break;
      case 'bouchon': s = '<rect x="14" y="14" width="20" height="22" rx="3" fill="' + c + '"/><rect x="12" y="12" width="24" height="5" rx="2" fill="' + g + '"/>'; break;
      case 'robinet': s = t('M6 30 H42', 6) + '<rect x="18" y="18" width="12" height="14" rx="2" fill="' + g + '"/>' + t('M24 18 V8 M16 8 H32', 3, '#46526a'); break;
      case 'support': s = t('M24 4 V22', 2.5, '#46526a') + '<circle cx="24" cy="30" r="9" fill="none" stroke="#46526a" stroke-width="3"/>'; break;
      case 'tuyau': s = '<rect x="4" y="19" width="40" height="10" rx="2" fill="' + c + '"/>'; break;
      case 'appareil':
        if (/toilette/.test(fn)) s = '<path d="M10 22 H34 Q34 34 24 36 V42 H16 V36 Q10 32 10 22 Z" fill="#f7f4ee" stroke="#46526a" stroke-width="2"/><rect x="32" y="8" width="8" height="20" rx="2" fill="#f7f4ee" stroke="#46526a" stroke-width="2"/>';
        else if (/baignoire/.test(fn)) s = '<path d="M4 18 H44 V28 Q44 36 36 36 H12 Q4 36 4 28 Z" fill="#f7f4ee" stroke="#46526a" stroke-width="2"/>';
        else if (/douche|avaloir/.test(fn)) s = '<rect x="6" y="26" width="36" height="8" rx="2" fill="#f7f4ee" stroke="#46526a" stroke-width="2"/><circle cx="24" cy="30" r="2.5" fill="#46526a"/>';
        else s = '<path d="M6 16 H42 Q40 32 24 32 Q8 32 6 16 Z" fill="#f7f4ee" stroke="#46526a" stroke-width="2"/>' + t('M24 32 V44', 4, '#a9b0b7');
        break;
      default: s = '<circle cx="24" cy="24" r="12" fill="' + c + '"/>';
    }
    return '<svg viewBox="0 0 48 48" width="48" height="48" aria-hidden="true">' + s + '</svg>';
  }

  A.catalogue = Object.freeze({ charger: charger, creer: creer, normaliser: normaliser, vignette: vignette, FAMILLES: FAMILLES, USAGES: USAGES, MATERIAUX: MATERIAUX, SOURCES: SOURCES });
})(Atelier);
