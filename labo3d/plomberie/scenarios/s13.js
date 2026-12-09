/* s13 — Branchement trop près du pied de colonne (contre-pression) (livre C7).
   Décor : sous-sol (dalle de béton 4 po sur pierre concassée, remblai, mur de fondation). Une colonne de plusieurs étages
   se termine sous la dalle par un coude grand rayon ; un avaloir de sol (siphon 3") se branche sur le collecteur enfoui
   (PVC BNQ vert) par un « Y » PVC BNQ.
   Non conforme : branchement à 1,0 m du pied (dans la zone de surpression). Conforme : à 1,8 m (≥ 1,5 m, 2.4.2.1 2)).
   Physique : physics.piedColonne({longueurZoneM: 1.5, piedMm: K.BACK_PEAK_MM, distanceM}) [E] (zone de ressaut de 1,5 m,
   puis chute rapide) ; modèle du siphon physics.createModel (contre-pression 'back', bulles quand p ≥ ~2 × garde). */
(function () {
  'use strict';
  var SLOPE = .0208, U_PAR_M = 1000 / 50.8;
  var DIST = { nonConforme: 1.0, conforme: 1.8 };      // m, horizontalement du pied (axe de la colonne → centre du Y)
  var Q = 4;                                             // L/s au pied, plusieurs étages (≈ capacité d'une colonne de 100 mm, spec §2.7) [E]
  var FOOT = [0, -7.6], EY = -2.6, Y_E1 = 22;            // centre du coude du pied ; entrée du siphon (sous l'avaloir) ; plancher du rez-de-chaussée
  var nf = function (v, d) { return v.toLocaleString('fr-CA', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var lisse = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  var xy = function (p) { return p.x !== undefined ? [p.x, p.y] : p; };
  function cumul(pts) { var c = [0]; for (var i = 1; i < pts.length; i++) { var a = xy(pts[i - 1]), b = xy(pts[i]); c.push(c[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return c; }

  /* Montage en DONNÉES (JSON pur). g : géométrie calculée (positions du Y, du coude 45° et de l'avaloir). */
  function donnees(g, P3rh) {
    var trou = [{ x: 0, r: P3rh + .08 }, { x: g.xe, r: 2.45 }];
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
      { type: 'sol', y: -11 },
      { type: 'decorSousSol', x0: -8, x1: g.xFin + 1, y: 0, hauteur: 20, trous: trou },
      { type: 'dalle', y: Y_E1, epaisseur: .3, x0: -8, x1: g.xFin + 5, trous: [trou[0]] },
      { type: 'brideColonne', x: 0, y: Y_E1, dn: '3' },
      { type: 'tuyau', de: [0, 30], a: [0, FOOT[1] + 3], dn: '3', nom: 'Tuyau ABS 3" — colonne de chute (plusieurs étages)' },
      { id: 'el', type: 'coude', centre: FOOT, de: [0, -1], vers: [1, -SLOPE], dn: '3', rayon: 3, nom: 'Coude 90° grand rayon ABS 3" CF (pied de colonne)' },
      { id: 'ad', type: 'adaptateurBNQ', en: 'el.p2', dir: [1, -SLOPE], nom: 'Adaptateur ABS 3" CM x 3" CF BNQ (au pied de colonne)' },
      { id: 'Y', type: 'y', centre: [g.xY, g.yY], axe: [-1, SLOPE], cote: [SLOPE, 1], dn: 'bnq3', dnb: 'bnq3', nom: '« Y » PVC BNQ 3" CF (branchement de l\'avaloir)' },
      { type: 'tuyau', de: 'ad.bout', a: 'Y.haut', dn: 'bnq3', role: 'collecteur principal enfoui (pente 2 %)' },
      { type: 'tuyau', de: 'Y.bas', a: { depuis: 'Y.bas', dir: [1, -SLOPE], jusquaX: g.xFin + 4 }, dn: 'bnq3', role: "collecteur principal vers l'égout", bout: true },
      { id: 'av', type: 'avaloirSol', x: g.xe, y: 0, sens: 1, nom: 'Avaloir de sol ABS 3" (grille chromée)' },
      { id: 'ad2', type: 'adaptateurBNQ', en: 'av.sortie', dir: [1, 0], nom: 'Adaptateur ABS 3" CM x 3" CF BNQ (sortie du siphon)' },
      { id: 'c8', type: 'coude', centre: [g.cx, g.cy], de: [1, 0], vers: g.dDesc, dn: 'bnq3', rayon: .95, nom: 'Coude 45° PVC BNQ 3" CF' },
      { type: 'tuyau', de: 'ad2.bout', a: 'c8.p1', dn: 'bnq3', role: "branchement de l'avaloir" },
      { type: 'tuyau', de: 'c8.p2', a: 'Y.branche', dn: 'bnq3', role: "branchement de l'avaloir" }
    ] };
  }

  Plomb3D.register({
    id: 's13', livre: 'C7',
    titre: "Branchement trop près du pied de colonne",
    article: {
      court: "Aucun branchement à moins de 1,5 m du pied de colonne",
      no: "2.4.2.1 2)",
      texte: "Prends une colonne qui dessert plusieurs étages, ou qui reçoit 30 facteurs d'évacuation ou plus (la charge des appareils branchés). Sur le collecteur, aucun branchement ne doit se faire à moins de 1,5 m de son pied, mesuré à l'horizontale. Près du pied, l'eau qui arrive pousse l'air : c'est une zone de poussée."
    },
    montages: { conforme: 'À 1,8 m', nonConforme: 'À 1,0 m' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var PH = ctx.physics, S = ctx.state, d = DIST[ctx.montage], ZONE = ctx.code.BRANCHEMENT_PIED_MIN_M;
      var pc = PH.piedColonne({ debitLs: Q, coude: 'grand', distanceM: d, longueurZoneM: ZONE, piedMm: PH.K.BACK_PEAK_MM });
      S.d = d; S.pBr = pc.branchementMm; S.pPied = pc.piedMm;
      S.model = PH.createModel({ event: { L_M: .3, dropMm: 0, kInd: 0, kBack: 1 }, gardeMm: 50, diSiphonMm: 78, longueurMouilleeMm: 400, contrePressionMm: S.pBr });
      S.t = -1; S.lance = false; S.arrive = false;
      if (!ctx.R) return;
      var R = ctx.R, F = ctx.F, W = ctx.water, V = R.V, P3 = F.spec('3'), PB = F.spec('bnq3');

      /* ---------- Géométrie : Y à d m du pied, coude 45° sous la sortie du siphon de l'avaloir ---------- */
      var el0 = { p2: V(FOOT[0] + 3, FOOT[1] - 3 * SLOPE) }, xY = d * U_PAR_M, yY = el0.p2.y - SLOPE * (xY - el0.p2.x);
      var dirB = V(SLOPE, 1).normalize().add(V(-1, SLOPE).normalize()).normalize(), Lb = 2.86 * PB.R * 1.1;
      var gs = F.siphonPGeom({ entree: [0, EY], dn: '3' }), mouth = V(xY, yY).addScaledVector(dirB, Lb);
      var t = (gs.yo - mouth.y) / dirB.y, C = mouth.clone().addScaledVector(dirB, t);
      var xe = C.x - .95 - .35 - 2.2 - gs.sortie.x;
      var g = { xY: xY, yY: yY, cx: C.x, cy: C.y, dDesc: [-dirB.x, -dirB.y], xe: xe, xFin: Math.max(30, xY + 9) };
      var r = F.reseau(donnees(g, P3.rh)).parId, el = r.el, Y = r.Y, sip = r.av.siphon, c8 = r.c8;
      var yEnd = Y.bas.y - SLOPE * (g.xFin + 4 - Y.bas.x);
      S.geo = g; S.xRessaut = 1.2 * U_PAR_M;   // bout de la zone pleine du ressaut [E] (même valeur que S.f)
      var sable = R.cm(new ctx.THREE.MeshStandardMaterial({ color: R.C(0xd8c49a), roughness: .95, transparent: true, opacity: .28, depthWrite: false }));
      F.boxPart(-8, g.xFin + 5, -11, -3.2, 4, sable, null, R.part('Remblai de sable compacté sous la dalle'));

      /* ---------- Eau : colonne (nappe annulaire) puis coude + collecteur (ressaut seulement dans la zone) ---------- */
      S.nC = W.nappe([[0, 29.6], el.p1], P3.ri, { vitesse: 14 });
      var pts = el.pts.slice(0, -1).concat([el.p2, Y.haut, Y.bas, [g.xFin + 3.8, yEnd]]);
      var rad = pts.map(function (p, i) { return i < el.pts.length - 1 ? P3.ri : PB.ri; });
      var cum = cumul(pts), L = cum[cum.length - 1], sP2 = cum[el.pts.length - 1] / L, u = 1 / L;
      var n = W.nappe(pts, rad, { vitesse: 6, pas: .2 }), temps = 0;
      S.n = n; S.sY = cum[el.pts.length] / L;
      S.f = function (s) {
        if (!n.dans(s)) return 0;
        var k = S.kR || 0, front = sP2 + (1.2 * U_PAR_M - el.p2.x) * u * (.88 + .12 * Math.sin(temps * 2.2));   // ressaut sur ≈ 1,2 m [E]
        if (k > .05 && s <= front) return Math.max(.42, k > .5 ? 1 : .42 + .58 * k / .5);
        if (k > .05 && s <= front + 5 * u) return Math.max(.36, 1 - .64 * lisse(front, front + 5 * u, s));
        return .36;
      };
      S.fC = function (s) { return S.nC.dans(s) ? .35 : 0; };
      S.avance = function (dt) { temps += dt; };
      // eau poussée dans le branchement (du Y vers le siphon) quand la surpression est forte
      var bPts = [Y.branche, c8.p2].concat(c8.pts.slice().reverse().slice(1, -1), [c8.p1, sip.sortie]);
      S.nB = W.nappe(bPts, PB.ri, { vitesse: 2.5, pas: .15 });
      /* 9 déc. : S.ext = jusqu'où l'eau est montée dans le branchement (0..1). Elle MONTE pendant la poussée, puis REDESCEND vers
         le collecteur. Avant : une fenêtre d'eau dont la queue continuait de monter jusqu'au siphon et y disparaissait. */
      S.ext = 0;
      S.fB = function (s) { return s <= S.ext - 1e-4 ? .3 + .35 * Math.min(1, S.intens || 0) : 0; };
      S.seal = W.eauSiphon(sip);
      S.fl = W.flux();
      S.pBul = W.chemin([[sip.sortie.x - .3, sip.sortie.y]].concat(sip.pts.slice().reverse(), [[xe, -.1]]));
      S.pGaz = W.chemin([[xe, -.1], [xe - .3, 2], [xe - 1.4, 5.5]]);
      S.pAir = W.chemin([[0, 28], [0, el.p1.y + .5]]);

      /* ---------- Étiquettes, cotes, surlignage ---------- */
      var nc = ctx.montage === 'nonConforme', zoneX = ZONE * U_PAR_M;
      R.articleScene('2.4.2.1 2)', [xY * .5, 7]);
      R.surligner([[el.p2.x, el.p2.y], [zoneX, el.p2.y - SLOPE * (zoneX - el.p2.x)]], 'acc', { epaisseur: .16, tag: 'zone' });
      R.etiquette('Zone de poussée : 1,5 m du pied', [zoneX * .62, -11.4], { classe: 'val', tag: 'zone' });
      R.ligneCote([[0, 2.2], [xY, 2.2], [xY, 2.6], [xY, .3], [0, 2.6], [0, .3], [0, 2.2], [.3, 2.32], [0, 2.2], [.3, 2.08], [xY, 2.2], [xY - .3, 2.32], [xY, 2.2], [xY - .3, 2.08]], { tag: 'distance' });
      R.etiquette(nf(d, 1) + ' m du pied ' + (nc ? '(min. 1,5 m)' : '(1,5 m ou plus)'), [xY / 2, 3.4], { classe: nc ? 'val mal' : 'val ok', tag: 'distance' });
      if (nc) R.croix([xY, yY], 2.0);
      R.etiquette('Colonne de chute : plusieurs étages', [-4.5, 14]);
      R.etiquette('Avaloir de sol 3"', [xe - 2.5, 3.6]);
      R.etiquette('Collecteur enfoui PVC BNQ', [g.xFin - 5, yEnd - 1.8]);
      R.etiquette('Dalle de béton du sous-sol', [-5, -1]);
      R.diametre('3"', [1.3, 12]); R.diametre('3" BNQ', [g.xFin - 3, yEnd + 1.5]);
      S.labPied = R.etiquette('', [-5.4, -6.5], { classe: 'val', tag: 'pression', visible: function () { return S.pPiedLive > 1; } });
      S.labBr = R.etiquette('', [xY + 3, yY - 2.2], { classe: nc ? 'val mal' : 'val ok', tag: 'branchement', visible: function () { return S.pBrLive > 1 || S.bilan; } });
      S.labG = R.etiquette('Garde 50 mm', [xe - 4.8, sip.dipY + .3], { classe: 'val ok', tag: 'garde' });
      R.ombres(g.xFin / 2, 4, Math.max(30, g.xFin * .75));
      R.vues({
        intro: { label: 'Sous-sol : avaloir et colonne', boite: [-6, -10, Math.max(xY, xe + 6) + 4, 5], marge: .04 },
        colonne: { label: 'La colonne', boite: [-8, -10, 14, 27], marge: .03 },
        pied: { label: 'Pied et zone (coupe)', boite: [-4, -10.4, Math.min(xY + 3, 34), -1], marge: .05, face: true, profondeur: 0 },
        siphon: { label: "Siphon de l'avaloir (coupe)", boite: [xe - 3.4, -7.6, xe + 6, 2.6], marge: .08, face: true, profondeur: 0 }
      });
    },

    step: function (dt, ctx) {
      var S = ctx.state, m = S.model;
      if (S.t >= 0) S.t += dt;
      var coule = S.t >= 0 && S.t < 10.5;   // 9 déc. : 8,5 → 10,5 s (l'eau coule encore pendant toute la poussée au siphon)
      // l'eau atteint le pied : le ressaut se forme ; la surpression atteint le branchement quand le front du ressaut passe le Y
      if (S.t >= 0 && !S.arrive) S.arrive = S.nC ? S.nC.fenetre().b >= .995 : S.t > 2.2;
      S.kR = S.kR || 0; S.kR += ((S.arrive && coule ? 1 : 0) - S.kR) * Math.min(1, dt / .5);
      /* 9 déc. : le front du ressaut a passé le Y (S.lance) ; la poussée sur le siphon part au DÉBUT de l'étape « siphon ».
         Avant, elle partait ici, pendant la vue « pied » : quand la vue du siphon arrivait, l'eau était déjà poussée ou revenue. */
      if (S.arrive && !S.lance && (S.n ? S.n.fenetre().b >= S.sY : S.t > 4)) S.lance = true;
      m.advance(dt);
      var pb = Math.max(0, -m.pApplied);
      S.intens = pb / Math.max(1, S.pBr);
      S.pBrLive = pb; S.pPiedLive = Math.max(S.kR * S.pPied, pb * S.pPied / Math.max(1, S.pBr));
      S.pBrMax = Math.max(S.pBrMax || 0, pb);
      ctx.ui.alerte(m.gasFlow > 0 ? "Gaz d'égout dans la pièce!" : null);
      if (!ctx.R) return;
      S.avance(dt);
      S.nC.couler(coule, dt); S.nC.maj(S.fC, dt);
      S.n.couler(S.nC.fenetre().b >= .995, dt); S.n.maj(S.f, dt);
      /* 9 déc. : l'eau n'entre dans le branchement que si le Y est dans la zone pleine du ressaut (≈ 1,2 m du pied).
         Avant, elle remontait aussi à 1,8 m (intensité relative à la poussée locale), alors que le texte dit le contraire. */
      var vExt = 2.5 * dt / S.nB.longueur;
      S.ext = S.intens > .45 && S.geo.xY <= S.xRessaut ? Math.min(1, S.ext + vExt) : Math.max(0, S.ext - vExt);
      S.nB.maj(S.fB, dt);
      S.seal.maj(m.hIn, m.hOut);
      var E = ctx.water.emettre;
      if (coule) E(S.fl.air, 'a', 14, dt, S.pAir, 7, .5);
      if (m.gasFlow > 0) { E(S.fl.bulle, 'b', Math.min(30, 8 + m.gasFlow * .4), dt, S.pBul, 2.4, .4); E(S.fl.gaz, 'g', 14, dt, S.pGaz, 1.6, .7); }
      S.labPied.setTexte('Poussée au pied : ' + Math.round(S.pPiedLive) + " mm d'eau");
      S.labBr.setTexte(S.bilan ? 'Max. au branchement : environ ' + Math.round(S.pBrMax) + " mm d'eau (estimation)" : 'Au branchement : ' + Math.round(S.pBrLive) + " mm d'eau");
      var gm = Math.round(m.seal()); S.labG.setTexte('Garde ' + gm + ' mm');
      var cl = 'lab val ' + (gm >= 38 ? 'ok' : 'mal'); if (S.labG.e.className !== cl) S.labG.e.className = cl;
    },

    etapes: function (ctx) {
      var S = ctx.state, m = S.model, nc = ctx.montage === 'nonConforme', d = nf(S.d, 1), MG = ctx.montages;
      var reste = function () { return Math.round(m.restSeal()); };
      return [
        { camera: 'intro', duree: 10, etiquettes: ['article', 'distance'],
          legende: nc ? "Au sous-sol, l'avaloir de sol est branché à " + d + " m du pied de la colonne. C'est interdit à moins de 1,5 m (2.4.2.1 2))."
            : "Même sous-sol, mais l'avaloir est branché à " + d + " m du pied : plus loin que les 1,5 m exigés (2.4.2.1 2))." },
        { camera: 'colonne', duree: 8, ralenti: .5, debut: function () { S.t = 0; S.pBrMax = 0; }, etiquettes: [],
          legende: "Plusieurs étages se vident en même temps (environ " + Q + " L/s au pied, estimation). L'eau descend collée à la paroi du tuyau." },
        { camera: 'pied', duree: 9, ralenti: .35, etiquettes: ['pression', 'zone'], proteger: [-1.5, -10, 14, -4], attendre: function () { return S.lance; },
          legende: "Au pied, l'eau remplit le collecteur sur environ un mètre (estimation) : c'est le ressaut (un bouchon d'eau). L'air poussé devant est comprimé." },
        { camera: 'siphon', duree: 12, ralenti: .35, etiquettes: ['branchement', 'garde'], debut: function () { m.start('back'); },
          legende: nc ? "La poussée arrive au siphon de l'avaloir par l'arrière. L'eau recule et monte vers la grille…"
            : function () { return "À " + d + " m, la poussée a presque disparu (environ " + Math.round(S.pBr) + " mm d'eau, estimation) : la garde bouge à peine."; },
          step: function (dt, c) { if (nc && m.stats.bubbles) c.ui.legende("Gloup! L'air et les odeurs d'égout traversent le siphon en bulles et sortent par la grille."); } },
        { camera: 'siphon', duree: 6, attendre: function () { return !m.busy(); }, etiquettes: ['garde'], legende: "Les étages ont fini de se vider. L'eau du siphon se calme." },
        { camera: 'intro', duree: 11, debut: function () { S.bilan = true; }, etiquettes: ['garde', nc ? 'croix' : 'distance'],
          legende: function () { return MG.phraseGarde(reste()) + (nc ? '. Voir « À 1,8 m ».' : '.'); } }
      ];
    }
  });
})();
