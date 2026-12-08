/* =====================================================================
   Atelier 3D — montages de départ, construits avec les MÊMES opérations que l'enseignant
   (poser, emboîter, tirer, insérer, relier) : ils suivent la banque de raccords chargée.
   ===================================================================== */
var Atelier = (typeof Atelier !== 'undefined') ? Atelier : {};
(function (A) {
  'use strict';
  var O = A.outils, v = O.v;

  function outils(M) {
    var cat = M.cat;
    function T(c) { var e = cat.trouver(c); if (!e) throw new Error('banque : aucune pièce ' + JSON.stringify(c)); return e.id; }
    function ok(r, quoi) { if (!r || r.ok === false) throw new Error(quoi + ' : ' + ((r && r.raison) || 'échec')); return r; }
    function libre(id, f) { return M.ports(id).filter(function (p) { return !M.voisin(id, p.nom) && (!f || f(p)); })[0]; }
    function evac(id) { return libre(id, function (p) { return p.usage !== 'alimentation'; }); }
    /* tourne la pièce (crans de 45°) jusqu'à ce que son port « nom » pointe vers dir */
    function pointer(id, nom, dir) {
      for (var i = 0; i < 8; i++) { if (v.dot(M.port(id, nom).dir, dir) > .99) return; M.tourner(id, 45); }
      throw new Error('orientation impossible');
    }
    /* changement de direction vertical → horizontal comme à l'atelier : coude 45° + bout de tuyau + coude 45° (h = direction horizontale voulue) */
    function deux45(src, port, h, dn) {
      var r = Math.SQRT1_2, ref = T({ famille: 'coude', materiau: 'ABS', dn: dn, texte: 'coude 45' });
      var a = ok(M.emboiter(src, port, ref), 'premier coude 45').id;
      pointer(a, libre(a).nom, [h[0] * r, -r, h[2] * r]);
      var n = ok(M.tirerTuyau(a, libre(a).nom, 100), 'bout de tuyau entre les coudes 45').id;
      var b = ok(M.emboiter(n, 'b', ref), 'second coude 45').id;
      pointer(b, libre(b).nom, h);
      return b;
    }
    return { T: T, ok: ok, libre: libre, evac: evac, pointer: pointer, deux45: deux45 };
  }

  /* 1) Lavabo + siphon + bras + évent + colonne */
  function lavaboColonne(M) {
    var X = outils(M), T = X.T, ok = X.ok;
    var lav = ok(M.ajouter(T({ fonction: 'lavabo' }), [0, 0, 0]), 'lavabo').id;
    var sip = ok(M.emboiter(lav, X.evac(lav).nom, T({ famille: 'siphon', fonction: 'siphonP', dn: '1-1/4' })), 'siphon').id;
    var bras = ok(M.tirerTuyau(sip, 'sortie', 450), 'bras').id;
    var red = ok(M.emboiter(bras, 'b', T({ famille: 'reduction', materiau: 'ABS', dn: '1-1/2', dnb: '1-1/4', texte: 'reducteur' })), 'réducteur').id;
    var te = ok(M.emboiter(red, X.libre(red).nom, T({ famille: 'te', fonction: 'teSanitaire', dn: '3', dnb: '1-1/2' }), { port: undefined }), 'té sanitaire').id;
    ok(M.tirerTuyau(te, 'haut', 1400), 'évent (ventilation de colonne)');
    var col = ok(M.tirerTuyau(te, 'bas', 1100), 'colonne').id;
    var pied = ok(M.emboiter(col, 'b', T({ famille: 'coude', materiau: 'ABS', dn: '3', rayon: 'grand' })), 'coude du pied').id;
    ok(M.tirerTuyau(pied, X.libre(pied).nom, 1500), 'collecteur');
    M.nom = 'Lavabo, siphon, bras, évent et colonne';
  }

  /* 2) Salle de bain simple : toilette, baignoire et lavabo sur une colonne 3" ventilée */
  function salleDeBain(M) {
    var X = outils(M), T = X.T, ok = X.ok;
    // toilette : sortie 3" au plancher → coude grand rayon → bras 3" → té sanitaire 3" de la colonne
    var wc = ok(M.ajouter(T({ fonction: 'toilette' }), [-900, 0, 0]), 'toilette').id;
    var t1 = ok(M.tirerTuyau(wc, X.evac(wc).nom, 250), 'tuyau sous la toilette').id;
    var c1 = ok(M.emboiter(t1, 'b', T({ famille: 'coude', materiau: 'ABS', dn: '3', rayon: 'grand' })), 'coude').id;
    var b1 = ok(M.tirerTuyau(c1, X.libre(c1).nom, 700), 'bras de la toilette').id;
    var te = ok(M.emboiter(b1, 'b', T({ famille: 'te', fonction: 'teSanitaire', dn: '3', dnb: '3' })), 'té de la toilette').id;
    var haut = ok(M.tirerTuyau(te, 'haut', 3000), 'colonne et ventilation').id;
    var bas = ok(M.tirerTuyau(te, 'bas', 450), 'bas de colonne').id;
    var pied = ok(M.emboiter(bas, 'b', T({ famille: 'coude', materiau: 'ABS', dn: '3', rayon: 'grand' })), 'coude du pied').id;
    ok(M.tirerTuyau(pied, X.libre(pied).nom, 1500), 'collecteur');
    // baignoire (côté droit, tournée) : té sanitaire 3 x 3 x 1-1/2 inséré dans la colonne, bras 1-1/2 en pente
    var refTeB = T({ famille: 'te', fonction: 'teSanitaire', dn: '3', dnb: '1-1/2' }), eT = M.cat.get(refTeB);
    var refBain = T({ fonction: 'baignoire' }), eB = M.cat.get(refBain), pB = eB.ports.filter(function (p) { return p.usage !== 'alimentation'; })[0];
    var Lb = 600, yBranche = pB.pos[1] - Lb / 50;   // la sortie du siphon est sous le plancher
    var col = M.piece(haut), mil = (eT.ports[0].pos[1] + eT.ports[1].pos[1]) / 2;
    var teB = ok(M.insererSurTuyau(haut, refTeB, (yBranche + mil) - col.a[1]), 'té de la baignoire').id;
    X.pointer(teB, 'branche', [1, 0, 0]);
    var bain = ok(M.ajouter(refBain, [0, 0, 0]), 'baignoire').id;
    M.tourner(bain, 180);
    var pb0 = M.port(bain, X.evac(bain).nom), pBr = M.port(teB, 'branche');
    M.deplacer(bain, v.sub(v.add(pBr.pos, [Lb, Lb / 50, 0]), pb0.pos));
    ok(M.relier(bain, X.evac(bain).nom, teB, 'branche'), 'bras de la baignoire');
    // lavabo (derrière, z = −650) : siphon 1-1/4, bras vers la colonne, réducteur, té 3 x 3 x 1-1/2 tourné vers l'arrière
    var lav = ok(M.ajouter(T({ fonction: 'lavabo' }), [0, 0, -650]), 'lavabo').id;
    var sip = ok(M.emboiter(lav, X.evac(lav).nom, T({ famille: 'siphon', fonction: 'siphonP', dn: '1-1/4' })), 'siphon du lavabo').id;
    X.pointer(sip, 'sortie', [0, 0, 1]);
    var bl = ok(M.tirerTuyau(sip, 'sortie', 300), 'bras du lavabo').id;
    var red = ok(M.emboiter(bl, 'b', T({ famille: 'reduction', materiau: 'ABS', dn: '1-1/2', dnb: '1-1/4', texte: 'reducteur' })), 'réducteur').id;
    var pr = M.port(red, X.libre(red).nom), colH = M.piece(M.voisin(teB, 'haut').piece);
    var brL = eT.ports.filter(function (p) { return p.nom === 'branche'; })[0], gap = Math.abs(-brL.pos[0] - pr.pos[2]);
    var teL = ok(M.insererSurTuyau(colH.id, refTeB, (pr.pos[1] - gap / 50 - .3 + mil) - colH.a[1]), 'té du lavabo').id;
    X.pointer(teL, 'branche', [0, 0, -1]);
    // aligne le lavabo sur la branche (même hauteur de bras : on déplace l'appareil, pas la colonne)
    var pl = M.port(teL, 'branche'); pr = M.port(red, X.libre(red).nom);
    M.deplacer(lav, [pl.pos[0] - pr.pos[0], 0, 0]);
    pr = M.port(red, X.libre(red).nom);
    ok(M.relier(red, pr.nom, teL, 'branche'), 'raccord du lavabo');
    M.nom = 'Salle de bain simple (toilette, baignoire, lavabo)';
  }

  var LISTE = [
    { id: 'lavabo', nom: 'Lavabo, siphon, bras, évent et colonne', construire: lavaboColonne },
    { id: 'sdb', nom: 'Salle de bain simple', construire: salleDeBain }
  ];
  /* construire(id, catalogue) → JSON du montage (format atelier3d-montage) */
  function construire(id, cat) {
    var ex = LISTE.filter(function (x) { return x.id === id; })[0]; if (!ex) throw new Error('exemple inconnu');
    var M = A.modele.creer(cat); ex.construire(M); var j = M.json(); j.nom = M.nom; return j;
  }
  A.exemples = Object.freeze({ liste: LISTE, construire: construire });
})(Atelier);
