/* s12 — Coude court au pied de colonne et coude à grand rayon (livre C7).
   Décor : colonne de chute de deux étages qui descend au sous-sol ; le pied est SOUS la dalle de béton (coupe : dalle,
   pierre concassée, mur de fondation) et le collecteur PVC BNQ vert est enfoui.
   Non conforme : coude 90° court au pied (rayon d'axe < diamètre) → la nappe qui descend frappe le coude,
   remplit la section (ressaut) et comprime l'air : surpression au pied.
   Conforme : coude 90° à grand rayon (rayon d'axe ≥ diamètre) → l'eau tourne et se couche au fond du collecteur.
   Colonne : nappe annulaire mince, noyau d'air au centre (jamais pleine) ; pleine section SEULEMENT au coude et dans le ressaut.
   Physique : Plomb3D.physics.piedColonne (surpression [E]), vitesseTerminale (Wyly & Eaton [V]), filmColonne, ressaut [E]. */
(function () {
  'use strict';
  var SLOPE = .0208;                 // 1/4 po/pi ≈ 2 % (2.4.8.1 1))
  var Q = 2.2;                       // pointe d'une chasse de toilette dans une colonne 3 po [E] (spec §2.7)
  var FOOT = [0, -6.6], TEE_Y = 30, END_X = 31, BR_X = 9, Y_E1 = 20, Y_E2 = 34, X_MUR = 24;
  // Rayon d'axe (u) : coude court < DN (3 po = 1,5 u) ; grand rayon ≥ DN (rayon de courbure ≈ 0,71 × longueur de pose)
  var RAYON = { nonConforme: 1.3, conforme: 3.0 };
  var nf = function (v, d) { return v.toLocaleString('fr-CA', { maximumFractionDigits: d || 0 }); };
  var xy = function (p) { return p.x !== undefined ? [p.x, p.y] : p; };
  function cumul(pts) { var c = [0]; for (var i = 1; i < pts.length; i++) { var a = xy(pts[i - 1]), b = xy(pts[i]); c.push(c[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return c; }

  /* Décharge : enveloppe du débit (0..1) en secondes de physique [E] */
  var RISE = .4, HOLD = 7.5, FALL = 1.5;   // 9 déc. : HOLD 5,5 → 7,5 s : la chasse finissait pendant l'étape 3 ; l'étape 4 (« La chasse se termine ») montrait un tuyau déjà vide
  function enveloppe(t) {
    if (t < 0) return 0; if (t < RISE) return t / RISE; if (t < RISE + HOLD) return 1;
    var u = t - RISE - HOLD; return u < FALL ? 1 - u / FALL : 0;
  }
  var lisse = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  /* Montage en DONNÉES (JSON pur) */
  function donnees(montage, P3rh) {
    var court = montage === 'nonConforme', trou = [{ x: 0, r: P3rh + .08 }];
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
      { type: 'sol', y: -9.5 },
      { type: 'decorSousSol', x0: -10, x1: X_MUR, y: 0, hauteur: 18, trous: trou },
      { type: 'dalle', y: Y_E1, epaisseur: .3, x0: -10, x1: X_MUR + 4, trous: trou },
      { type: 'dalle', y: Y_E2, epaisseur: .3, x0: -10, x1: X_MUR + 4, trous: trou },
      { type: 'brideColonne', x: 0, y: Y_E1, dn: '3' }, { type: 'brideColonne', x: 0, y: Y_E2, dn: '3' },
      { id: 'san', type: 'teSanitaire', centre: [0, TEE_Y], axe: [0, 1], cote: [1, 0], dn: '3', dnb: '3', sweep: .9 },
      { id: 'br', type: 'tuyau', de: 'san.branche', a: { depuis: 'san.branche', dir: [1, SLOPE], jusquaX: BR_X }, dn: '3', role: "branchement de la toilette de l'étage", bout: true },
      { type: 'tuyau', de: 'san.haut', a: [0, 40], dn: '3', role: 'colonne (vers la ventilation de colonne au toit)', bout: true },
      { id: 'el', type: 'coude', centre: FOOT, de: [0, -1], vers: [1, -SLOPE], dn: '3', rayon: RAYON[montage],
        nom: court ? 'Coude 90° court ABS 3" CF (rayon d\'axe < diamètre : interdit au pied de colonne)' : 'Coude 90° grand rayon ABS 3" CF (rayon d\'axe ≥ diamètre)' },
      { type: 'tuyau', de: 'el.p1', a: 'san.bas', dn: '3', nom: 'Tuyau ABS 3" — colonne de chute (traverse la dalle du sous-sol)' },
      { id: 'ad', type: 'adaptateurBNQ', en: 'el.p2', dir: [1, -SLOPE], nom: 'Adaptateur ABS 3" CM x 3" CF BNQ (sous la dalle)' },
      { type: 'tuyau', de: 'ad.bout', a: { depuis: 'el.p2', dir: [1, -SLOPE], jusquaX: END_X }, dn: 'bnq3', role: "collecteur principal enfoui (pente 2 %, vers l'égout)", bout: true },
      { type: 'crochet', en: { depuis: 'san.branche', dir: [1, SLOPE], jusquaX: 6 }, dn: '3', yAppui: Y_E2 - .3 }
    ] };
  }

  Plomb3D.register({
    id: 's12', livre: 'C7',
    titre: "Coude court au pied de colonne et coude à grand rayon",
    article: {
      court: "Coude à grand rayon au pied de colonne",
      no: "2.2.4.3 1) et 2)",
      texte: "Un coude 90° de 4 po ou moins à courbe serrée (rayon, mesuré au centre du tuyau, plus petit que le diamètre) ne peut pas relier deux tuyaux d'évacuation. Exceptions : passer de l'horizontal au vertical dans le sens de l'écoulement, l'entrée d'un bras de siphon dans un mur, ou le cas de 2.5.6.3 2). Au pied de colonne (du vertical à l'horizontal), il faut un coude à grand rayon ou 2 coudes de 45°."
    },
    montages: { conforme: 'Grand rayon', nonConforme: 'Coude court' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var court = ctx.montage === 'nonConforme', PH = ctx.physics, S = ctx.state;
      S.pc = PH.piedColonne({ coude: court ? 'court' : 'grand', debitLs: Q });
      S.pcAutre = PH.piedColonne({ coude: court ? 'grand' : 'court', debitLs: Q });
      S.vt = PH.vitesseTerminale(Q);
      S.rs = PH.ressaut({ debitLs: Q, coude: court ? 'court' : 'grand' }); S.film = PH.filmColonne({ dn: '3', debitLs: Q }).epaisseurSurRayon * 1.5;
      S.VV = PH.vitesseVisuelle;
      S.t = -1; S.p = 0; S.pMax = 0; S.arrive = false; S.court = court;
      if (!ctx.R) return;
      var R = ctx.R, F = ctx.F, W = ctx.water, P3 = F.spec('3'), PB = F.spec('bnq3');
      var r = F.reseau(donnees(ctx.montage, P3.rh)).parId, san = r.san, el = r.el;
      // remblai sous la dalle (sable compacté, translucide) : le collecteur est ENFOUI
      var sable = R.cm(new ctx.THREE.MeshStandardMaterial({ color: R.C(0xd8c49a), roughness: .95, transparent: true, opacity: .28, depthWrite: false }));
      F.boxPart(-10, X_MUR + 4, -9.5, -3.2, 4, sable, null, R.part('Remblai de sable compacté sous la dalle'));
      var yBr = san.branche.y + SLOPE * (BR_X - san.branche.x), yEnd = el.p2.y - SLOPE * (END_X - el.p2.x);

      /* ---------- Eau : (1) branchement + colonne : nappe annulaire, (2) coude + collecteur : surface libre / ressaut ---------- */
      var ptsC = [[BR_X - .2, yBr], san.branche].concat(san.cl.slice(1), [[0, san.bas.y - .4], el.p1]);
      var nC = W.nappe(ptsC, P3.ri, { vitesse: 14, pas: .2 });
      var cC = cumul(ptsC), sCol = cC[2] / cC[cC.length - 1];
      var ptsP = el.pts.slice(0, -1).concat([el.p2, [END_X - .2, yEnd]]);
      var radP = ptsP.map(function (p, i) { return i >= ptsP.length - 1 ? PB.ri : P3.ri; });
      var nP = W.nappe(ptsP, radP, { vitesse: 9, pas: .15 });
      var cP = cumul(ptsP), LP = cP[cP.length - 1], sP2 = cP[el.pts.length - 1] / LP, u = 1 / LP;
      S.nC = nC; S.nP = nP;
      var temps = 0;
      S.fC = function (s) { if (!nC.dans(s)) return 0; return s < sCol ? .45 : .32 + .06 * (S.e || 0); };   // branchement : surface libre ; colonne : film mince
      S.fP = function (s) {
        if (!nP.dans(s)) return 0;
        var e = S.e || 0, p = S.arrive ? S.p / Math.max(1, S.pc.piedMm) : 0;
        if (court) {
          var jump = (3.2 + .6 * Math.sin(temps * 2.6) + .3 * Math.sin(temps * 4.1)) * p;   // longueur du ressaut (u), pulsation lente
          if (p > .05 && s <= sP2 + jump * u) return 1;                                     // coude + ressaut : pleine section
          if (p > .05 && s <= sP2 + (jump + 4) * u) return Math.max(.36, 1 - .64 * lisse(sP2 + jump * u, sP2 + (jump + 4) * u, s));
          return .36 + .1 * e;
        }
        // grand rayon : jet couché sur rs.distanceM, puis ressaut plus loin et plus doux (rs.plein : la section se remplit brièvement)
        var rs = S.rs, U_M = PH.VISU.U_PAR_M, D3 = 2 * P3.ri * 1000 / U_M, rN = Math.max(.3, rs.remplissageNormal);
        if (!(p > .05)) return rN;
        var jit = .5 * 2 * P3.ri * Math.sin(temps * 2 * Math.PI * .7), sJ = sP2 + (rs.distanceM * U_M + jit) * u, sR = sJ + 2 * P3.ri * u, sF = sJ + rs.longueurM * U_M * u;
        var hC = rs.plein ? 1 : Math.min(.95, rs.hConjugueeMm / D3), hJ = Math.min(.9, rs.hEntreeMm / D3);
        if (s <= sJ) return hJ;
        if (s <= sR) return hJ + (hC - hJ) * lisse(sJ, sR, s);
        if (s <= sF) return hC * p + rN * (1 - p);
        return Math.max(rN, hC - (hC - rN) * lisse(sF, sF + 4 * u, s));
      };
      S.avance = function (dt) { temps += dt; };

      /* ---------- Air (points blancs) et air comprimé (bulles) ---------- */
      var fl = W.flux(); S.fl = fl;
      S.airDesc = W.chemin(court ? [[0, san.bas.y - .6], [0, el.p1.y + 1.6]]
        : [[0, san.bas.y - .6], el.p1].concat(el.pts.map(function (q, k) { var t = k / (el.pts.length - 1); return [q.x - .35 * Math.sin(Math.PI * t) + .3 * t, q.y + .3 * Math.sin(Math.PI * t) + .45 * t]; }), [[END_X - 1, yEnd + .5]]));
      S.airMonte = W.chemin([[0, el.p1.y + .2], [0, 8]]);

      /* ---------- Étiquettes et langage visuel ---------- */
      var mid = el.pts[Math.floor(el.pts.length / 2)];
      R.articleScene('2.2.4.3', [-6, 3.2]);
      if (court) {
        R.croix([mid.x, mid.y], 2.1);
        R.etiquette("Coude court : rayon plus petit que le diamètre", [6.5, -8.6], { classe: 'val mal', tag: 'croix' });
      } else R.surligner(el.pts, 'ok', { epaisseur: .14, texte: "Grand rayon : rayon au moins égal au diamètre", posTexte: [7, -8.8] });
      R.etiquette('Colonne de chute ABS 3" (2 étages)', [-5, 12]);
      R.etiquette("Branchement d'une toilette de l'étage", [11, TEE_Y + 2.2]);
      R.etiquette('Collecteur enfoui PVC BNQ (pente 2 %)', [17, yEnd - 1.8]);
      R.etiquette('Dalle de béton du sous-sol', [-6.5, -1]);
      R.etiquette('Mur de fondation', [X_MUR + 2, 10]);
      R.diametre('3"', [1.3, 10]); R.diametre('3" BNQ', [14, yEnd + 1.4]);
      S.labV = R.etiquette('', [-4.6, 15.5], { classe: 'val', tag: 'vitesse', visible: function () { return S.e > .05; } });
      S.labP = R.etiquette('', [-5.2, -5.6], { classe: court ? 'val mal' : 'val ok', tag: 'pression', visible: function () { return S.p > 1 || S.bilan; } });
      R.ombres(10, 12, 32);
      R.vues({
        intro: { label: 'Le coude au pied (coupe)', boite: [-5, -9.6, 9.5, 1.5], marge: .06, face: true, profondeur: 0 },
        colonne: { label: 'La colonne', boite: [-9, -9, 13, 24], marge: .03 },
        pied: { label: 'Pied de colonne (coupe)', boite: [-4.5, -9, 11, -.5], marge: .06, face: true, profondeur: 0 },
        sousSol: { label: 'Sous-sol', boite: [-10, -9.6, 29, 9], marge: .04 }
      });
    },

    step: function (dt, ctx) {
      var S = ctx.state;
      if (S.t >= 0) S.t += dt;
      S.e = enveloppe(S.t);
      if (S.nC) { S.nC.couler(S.e > .02, dt, S.VV(S.vt)); S.nP.couler(S.nC.fenetre().b >= .995, dt, S.VV(S.rs.vitesseEntreeMs)); S.avance(dt); }   // vitesses réelles
      // Surpression au pied : apparaît quand le front de la nappe atteint le coude [E] (piedColonne)
      if (!S.arrive && S.t >= 0) S.arrive = S.nC ? S.nC.fenetre().b >= .995 : S.t > 2.5;
      var cible = S.arrive ? S.pc.piedMm * S.e : 0;
      S.p += (cible - S.p) * Math.min(1, dt / .25); if (S.p < .5 && cible === 0) S.p = Math.max(0, S.p - dt);
      S.pMax = Math.max(S.pMax, S.p);
      if (!ctx.R) return;
      S.nC.maj(S.fC, dt, { film: S.film }); S.nP.maj(S.fP, dt);
      var E = ctx.water.emettre;
      if (S.e > .05) E(S.fl.air, 'a', 16 * S.e, dt, S.airDesc, 7, .5);
      if (S.court && S.p > .25 * S.pc.piedMm) E(S.fl.bulle, 'b', 8 * S.p / S.pc.piedMm, dt, S.airMonte, 2.4, .45);
      S.labV.setTexte('Eau sur la paroi : environ ' + nf(S.vt, 1) + ' m/s (estimation)');
      S.labP.setTexte(S.bilan ? 'Poussée max. au pied : ' + Math.round(S.pMax) + " mm d'eau (estimation)" : 'Poussée au pied : ' + Math.round(S.p) + " mm d'eau");
    },

    etapes: function (ctx) {
      var S = ctx.state, court = ctx.montage === 'nonConforme';
      var P0 = Math.round(S.pc.piedMm), P1 = Math.round(S.pcAutre.piedMm);
      var demarrer = function () { S.t = 0; S.pMax = 0; S.arrive = false; };
      var decharge = { camera: 'colonne', duree: 9, ralenti: .5, debut: demarrer, etiquettes: ['vitesse'],
        legende: "Chasse d'une toilette à l'étage (environ " + nf(Q, 1) + " L/s, estimation). L'eau descend collée à la paroi. Le centre du tuyau reste plein d'air." };
      var fin = { camera: 'pied', duree: 7, ralenti: .35, attendre: function () { return S.t > RISE + HOLD + FALL + 1.5; }, etiquettes: ['pression'],
        legende: "La chasse se termine. Il passe moins d'eau et la poussée au pied revient à zéro." };
      if (court) return [
        { camera: 'intro', duree: 10, etiquettes: ['article', 'croix'],
          legende: "Sous la dalle du sous-sol, la colonne tourne vers le collecteur par un coude 90° court. C'est interdit au pied de colonne (2.2.4.3)." },
        decharge,
        { camera: 'pied', duree: 12, ralenti: .35, etiquettes: ['pression'], proteger: [-2, -9, 9, -3],
          legende: "Au coude court, l'eau frappe le dessus du coude au lieu de tourner. Elle remplit tout le tuyau : c'est le ressaut (un bouchon d'eau).",
          step: function (dt, c) { if (S.p > .8 * S.pc.piedMm) c.ui.legende("Ressaut : l'air que l'eau entraîne est coincé et comprimé (jusqu'à environ " + P0 + " mm d'eau, estimation). Des bulles remontent."); } },
        fin,
        { camera: 'sousSol', duree: 11, debut: function () { S.bilan = true; }, etiquettes: ['pression', 'croix'],
          legende: function () { return 'Poussée max. : environ ' + Math.round(S.pMax) + " mm d'eau, contre environ " + P1 + " avec un grand rayon (estimation). C'est assez pour vider des siphons près du pied."; } }
      ];
      return [
        { camera: 'intro', duree: 10, etiquettes: ['article', 'surlignage'],
          legende: "Montage conforme : sous la dalle, un coude 90° à grand rayon (rayon au moins égal au diamètre), comme l'exige 2.2.4.3." },
        decharge,
        { camera: 'pied', duree: 12, ralenti: .35, etiquettes: ['pression'], proteger: [-2, -9, 9, -3],
          legende: "L'eau suit la grande courbe et se couche au fond. Le ressaut se forme plus loin et plus doucement. La poussée au pied est bien plus faible." },
        fin,
        { camera: 'sousSol', duree: 10, debut: function () { S.bilan = true; }, etiquettes: ['pression', 'surlignage'],
          legende: function () { return 'Poussée max. : environ ' + Math.round(S.pMax) + " mm d'eau, contre environ " + P1 + ' avec un coude court (estimation). Deux coudes de 45° sont aussi acceptés.'; } }
      ];
    }
  });
})();
