/* s14 — Regard de nettoyage au pied de colonne : bouchon et débouchage (livre C7).
   Décor : sous-sol (dalle de béton 4 po, pierre concassée, remblai, mur de fondation) ; le regard est sur le « Y » au pied
   de la colonne, au-dessus de la dalle : accessible debout, avec le furet posé sur la dalle.
   Un bouchon (graisse, papier) bloque le collecteur enfoui ; l'eau s'accumule et monte dans la colonne.
   Conforme : « Y » ABS 3" + regard de nettoyage (bouchon fileté) à 0,7 m au-dessus du pied (≤ 3 m) :
   on dévisse le bouchon, le câble du furet passe par le regard et atteint le bouchon ; l'eau se vide.
   Non conforme : aucun regard accessible, le bouchon est hors d'atteinte.
   Physique : Plomb3D.physics.createBouchon (accumulation, ouvrirRegard, deboucher) [E]. */
(function () {
  'use strict';
  var SLOPE = .0208, U_PAR_M = 1000 / 50.8;
  var FOOT = [0, -6], YC = 8, XB = 22.5, XFIN = 36, YMAX = 5.4, X_MUR = 29;   // pied ; centre du Y ; bouchon ; fin ; niveau max. dans la colonne
  var L_PAR_U_COL = Math.PI * Math.pow(3.075 * 25.4 / 2000, 2) * 1000 * .0508;   // L par unité de hauteur, ABS 3" (DI 78 mm)
  var L_PAR_U_BNQ = Math.PI * Math.pow(3.03 * 25.4 / 2000, 2) * 1000 * .0508;    // PVC BNQ 3" (DI ≈ 77 mm)
  var CHASSES = [[0, 3], [4.2, 7.2]], Q = 2;       // deux chasses de toilette ≈ 6 L à ≈ 2 L/s [E] (spec §2.7)
  var nf = function (v, d) { return v.toLocaleString('fr-CA', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var lisse = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

  function donnees(conforme, P3rh) {
    var trou = [{ x: 0, r: P3rh + .08 }], p = [
      { type: 'sol', y: -10.8 },
      { type: 'decorSousSol', x0: -14, x1: X_MUR, y: 0, hauteur: 20, trous: trou },
      { type: 'dalle', y: 24, epaisseur: .3, x0: -14, x1: X_MUR + 4, trous: trou },
      { type: 'brideColonne', x: 0, y: 24, dn: '3' },
      { id: 'el', type: 'coude', centre: FOOT, de: [0, -1], vers: [1, -SLOPE], dn: '3', rayon: 3, nom: 'Coude 90° grand rayon ABS 3" CF (pied de colonne)' },
      { id: 'ad', type: 'adaptateurBNQ', en: 'el.p2', dir: [1, -SLOPE], nom: 'Adaptateur ABS 3" CM x 3" CF BNQ (sous la dalle)' },
      { type: 'tuyau', de: 'ad.bout', a: { depuis: 'el.p2', dir: [1, -SLOPE], jusquaX: XFIN }, dn: 'bnq3', role: "collecteur principal enfoui (vers l'égout)", bout: true }
    ];
    if (conforme) p.push(
      { id: 'yR', type: 'y', centre: [0, YC], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '3', nom: '« Y » ABS 3" CF (pied de colonne)' },
      { id: 'reg', type: 'regardDansBranche', te: 'yR', dn: '3', nom: 'Regard de nettoyage ABS 3" CM (bouchon fileté)' },
      { type: 'tuyau', de: 'yR.haut', a: [0, 30], dn: '3', nom: 'Tuyau ABS 3" — colonne de chute', bout: true },
      { type: 'tuyau', de: 'el.p1', a: 'yR.bas', dn: '3', nom: 'Tuyau ABS 3" — colonne de chute' });
    else p.push({ type: 'tuyau', de: 'el.p1', a: [0, 30], dn: '3', nom: 'Tuyau ABS 3" — colonne de chute (aucun regard de nettoyage)', bout: true });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  Plomb3D.register({
    id: 's14', livre: 'C7',
    titre: "Regard de nettoyage au pied de colonne : bouchon et débouchage",
    article: {
      court: "Regard de nettoyage au pied de colonne (ou 3 m ou moins avant)",
      no: "2.4.7.1 7)",
      texte: "Un regard de nettoyage, c'est une ouverture avec un bouchon vissé pour passer le furet. Une colonne doit en avoir un : à son pied, à 3 m ou moins avant le pied (en remontant le courant), ou sur le « Y » qui relie la colonne au collecteur."
    },
    montages: { conforme: 'Avec regard', nonConforme: 'Sans regard' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var S = ctx.state, conf = ctx.montage === 'conforme';
      // Volumes [E] : collecteur + coude jusqu'au bouchon, puis colonne jusqu'au niveau max. (sous le Y)
      var lColl = (XB - .6 - (FOOT[0] + 3)) + 4.7, hCol = YMAX - (FOOT[1] + 3);
      S.vColl = lColl * L_PAR_U_BNQ; S.vMax = S.vColl + hCol * L_PAR_U_COL;
      S.b = ctx.physics.createBouchon({ volumeMaxL: S.vMax, fuiteLs: .005 });
      S.t = -1; S.cable = 0; S.plug = 0; S.obs = 1; S.conf = conf;
      if (!ctx.R) return;
      var R = ctx.R, F = ctx.F, W = ctx.water, V = R.V, THREE = ctx.THREE, P3 = F.spec('3'), PB = F.spec('bnq3');
      var r = F.reseau(donnees(conf, P3.rh)).parId, el = r.el;
      var yAt = function (x) { return el.p2.y - SLOPE * (x - el.p2.x); };

      /* ---------- Bouchon (obstruction) et lit de sable ---------- */
      S.obst = W.obstruction([XB, yAt(XB)], [1, -SLOPE], 'bnq3', { nom: 'Bouchon dans le collecteur (graisse, papier, débris)' });
      var sable = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xd8c49a), roughness: .95, transparent: true, opacity: .28, depthWrite: false }));
      F.boxPart(-14, XFIN, -10.8, -3.2, 4, sable, null, R.part('Remblai de sable compacté sous la dalle'));

      /* ---------- Eau : film dans la colonne (noyau d'air), eau stagnante (colonne), coude + collecteur ---------- */
      var ri = P3.ri, yMin = yAt(XB) - PB.ri, yTop = 29.6;
      S.nCol = W.nappe([[0, yTop], el.p1], ri, { vitesse: 12 });
      S.fCol = function (s) { return S.nCol.dans(s) && yTop + s * (el.p1.y - yTop) > S.yw ? .36 : 0; };
      var yEauHaut = YMAX + .6;
      S.nEau = W.nappe([el.p1, [0, yEauHaut]], ri, { opacite: .55, calme: true });
      S.fEau = function (s) { return el.p1.y + s * (yEauHaut - el.p1.y) < S.yw ? 1 : 0; };
      var pts = el.pts.slice(0, -1).concat([el.p2, [XB - .55, yAt(XB - .55)]]);
      var P = pts.map(function (q) { return q.isVector3 ? q : V(q[0], q[1]); }), cum = [0];
      for (var i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].distanceTo(P[i - 1]));
      var L = cum[cum.length - 1];
      var yDe = function (s) { var d = s * L, k = 1; while (k < cum.length - 1 && cum[k] < d) k++; var f = (d - cum[k - 1]) / ((cum[k] - cum[k - 1]) || 1); return P[k - 1].y + (P[k].y - P[k - 1].y) * f; };
      var n = W.nappe(pts, pts.map(function (q, k) { return k <= el.pts.length - 2 ? P3.ri : PB.ri; }), { vitesse: 9, pas: .2 });
      S.n = n;
      S.niveau = function () {   // niveau de l'eau (y) selon le volume accumulé
        var v = S.b.volumeL;
        if (v <= 0) return -99;
        if (v < S.vColl) return yMin + (el.p1.y - yMin) * Math.pow(v / S.vColl, .8);
        return el.p1.y + (v - S.vColl) / L_PAR_U_COL;
      };
      S.f = function (s) {
        var yw = S.yw, y = yDe(s);
        var v = Math.max(0, Math.min(1, (yw - (y - ri)) / (2 * ri)));
        return Math.max(v, n.dans(s) ? .3 : 0);
      };
      S.optCalme = { calme: function (s) { return S.b.bloque && yDe(s) + ri < S.yw; } };
      /* 9 déc. : chainer:false — sinon la nappe d'aval se raccordait toute seule à celle d'amont (bouts à 1,15 u) et l'eau
         « traversait » le bouchon pendant que le collecteur se remplissait. Elle ne coule que quand le bouchon cède. */
      S.nAval = W.nappe([[XB + .6, yAt(XB + .6)], [XFIN - .2, yAt(XFIN - .2)]], PB.ri, { vitesse: 9, chainer: false });
      S.fAval = function (s) { return S.nAval.dans(s) ? .3 + .5 * Math.min(1, S.sortie / 2.5) : 0; };

      /* ---------- Regard : bouchon fileté animé ; furet (tambour + câble) ---------- */
      if (conf) {
        var yR = r.yR, mouth = yR.branche.clone(), dirB = mouth.clone().sub(V(0, YC)).normalize();
        S.reg = { g: r.reg.g, mouth: mouth, dirB: dirB, tmp: V(0, 0), sol: V(-4.6, .45) };
        var gF = R.part('Furet électrique (dégorgeoir à tambour) et son câble');
        var mF = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x5b6168), metalness: .5, roughness: .45 }));
        var drum = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 1.1, 36), mF); drum.rotation.x = Math.PI / 2; drum.position.set(-10, 2.1, -1.6); drum.castShadow = true; gF.add(drum);
        var base = new THREE.Mesh(new THREE.BoxGeometry(3.6, .5, 2.2), mF); base.position.set(-10, .25, -1.6); base.castShadow = true; gF.add(base);
        var cab = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x9aa2aa), metalness: .7, roughness: .3 }));
        cab.clippingPlanes = []; cab.userData.sansCoupe = true;
        var out = mouth.clone().addScaledVector(dirB, 2.6);
        var cPts = [V(-10, 2.1, -1.0), V(-8.2, 2.9, -.4), V(out.x - 1.2, out.y + .9, .12), V(out.x, out.y, .12), V(mouth.x, mouth.y, .12),
          V(-.5, YC + .2, .12), V(0, YC - 1.6, .12), V(0, 2, .12), V(0, el.p1.y, .12)].concat(el.pts.slice(1).map(function (q) { return V(q.x, q.y, .12); }),
          [V(XB - 3, yAt(XB - 3), .12), V(XB - .7, yAt(XB - .7), .12)]);
        var curve = new THREE.CatmullRomCurve3(cPts, false, 'centripetal'), NSEG = 600, RAD = 6;
        var ptA = function (t, o) { return curve.getPointAt(t, o); }, tmpB = V(0, 0);
        var tg = new THREE.TubeGeometry(curve, NSEG, .085, RAD, false); tg.setDrawRange(0, 0);
        var cable = new THREE.Mesh(tg, cab); cable.renderOrder = 6; gF.add(cable);
        var tete = new THREE.Mesh(new THREE.CylinderGeometry(.03, .2, .55, 10), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xEB6A22), metalness: .4, roughness: .4 })));
        tete.material.clippingPlanes = []; tete.material.userData.sansCoupe = true; tete.renderOrder = 7; tete.visible = false; gF.add(tete);
        // fraction du câble à partir de laquelle il entre dans le regard
        var sEntree = 0, best = 1e9; for (var k = 0; k <= 50; k++) { var q = ptA(k / 50, V(0, 0)); var dd = q.distanceTo(V(mouth.x, mouth.y, .12)); if (dd < best) { best = dd; sEntree = k / 50; } }
        var tan = V(0, 1), up = V(0, 1);
        S.furet = { maj: function (c) {   // c : 0..1 (fraction de la longueur du câble sortie du tambour)
          var seg = Math.round(NSEG * c); tg.setDrawRange(0, seg * RAD * 6); tete.visible = c > .01;
          if (c > .01) { var cc = Math.min(1, c); ptA(cc, tete.position); ptA(Math.max(0, cc - .01), tmpB); tan.copy(tete.position).sub(tmpB).normalize(); tete.quaternion.setFromUnitVectors(up, tan); }
        }, sEntree: sEntree };
        R.articleScene('2.4.7.1 7)', [-8.5, 17]);
        R.ligneCote([[4.4, FOOT[1]], [4.4, YC], [4.1, FOOT[1]], [4.7, FOOT[1]], [4.1, YC], [4.7, YC], [4.4, YC], [4.28, YC - .3], [4.4, YC], [4.52, YC - .3], [4.4, FOOT[1]], [4.28, FOOT[1] + .3], [4.4, FOOT[1]], [4.52, FOOT[1] + .3]], { tag: 'distance' });
        R.etiquette('0,7 m du pied (max. 3 m)', [5, (FOOT[1] + YC) / 2], { classe: 'val ok', tag: 'distance' });
        R.etiquette('Regard de nettoyage ABS 3" CM (bouchon fileté)', [mouth.x - 4.4, mouth.y + 2.6]);
        R.etiquette('« Y » ABS 3" CF', [2.6, YC + 1.8]);
        R.etiquette('Furet (câble rotatif)', [-10, 5.2]);
      } else {
        R.articleScene('2.4.7.1 7)', [-8.5, 12.5]);
        R.croix([0, YC], 2.2);
        R.etiquette('Aucun regard de nettoyage au pied ni dans les 3 m avant', [-5.5, YC - 2.8], { classe: 'val mal', tag: 'croix' });
        S.surl = R.surligner([[0, el.p1.y], [0, YC]], 'mal', { epaisseur: .14, tag: 'croix' });
      }
      R.etiquette('Bouchon (graisse, papier)', [XB, yAt(XB) - 3.3], { tag: 'bouchon' });
      R.etiquette('Colonne de chute ABS 3"', [3.6, 18]);
      R.etiquette('Collecteur enfoui PVC BNQ', [X_MUR - 4, yAt(X_MUR) - 2.6]);
      R.etiquette('Dalle de béton du sous-sol', [14, 1.2]);
      R.diametre('3"', [1.3, 14]); R.diametre('3" BNQ', [14, yAt(14) + 1.6]);
      S.labV = R.etiquette('', [-5, -4], { classe: 'val', tag: 'volume', visible: function () { return S.b.volumeL > .05; } });
      R.ombres(10, 6, 30);
      R.vues({
        intro: { label: 'Pied de colonne', boite: [-12, -8.5, 13, 14], marge: .04 },
        sousSol: { label: 'Sous-sol', boite: [-12, -10, XB + 4, 15], marge: .04 },
        regard: { label: 'Regard et furet', boite: [-12, -1.5, 5.5, 12.5], marge: .05 },
        bouchon: { label: 'Pied et bouchon (coupe)', boite: [-3, -9.5, XB + 3.5, 9], marge: .05, face: true, profondeur: 0 }
      });
    },

    step: function (dt, ctx) {
      var S = ctx.state, b = S.b;
      if (S.t >= 0) S.t += dt;
      var q = 0; CHASSES.forEach(function (c) { if (S.t >= c[0] && S.t < c[1]) q = Q; });
      S.entree = q;
      var v0 = b.volumeL; b.step(dt, q);
      S.sortie = Math.max(0, (v0 - b.volumeL) / Math.max(dt, 1e-6) + q);
      if (!ctx.R) return;
      S.yw = S.niveau();
      S.nCol.couler(q > 0, dt); S.nCol.maj(S.fCol, dt); S.nEau.maj(S.fEau, dt);
      S.n.couler(S.nCol.fenetre().b >= .995, dt); S.n.maj(S.f, dt, S.optCalme);
      S.nAval.couler(!b.bloque && b.volumeL > .05, dt); S.nAval.maj(S.fAval, dt);
      S.labV.setTexte('Eau accumulée : ' + nf(b.volumeL, 1) + ' L' + (b.debordement && b.bloque ? ' (max.)' : ''));
      if (S.reg) {   // bouchon du regard : 0 = vissé, 0,5 = dévissé, 1 = posé au sol
        var g = S.reg, u = S.plug, turn = lisse(u / .5), aside = lisse((u - .5) / .5);
        var th = -turn * Math.PI * 6, k = g.dirB, m0 = g.mouth, c = Math.cos(th), sn = Math.sin(th), dt0 = k.x * m0.x + k.y * m0.y + k.z * m0.z;
        // rotation de Rodrigues du point « embouchure » autour de l'axe du regard (passant par l'origine)
        g.tmp.set(m0.x * c + (k.y * m0.z - k.z * m0.y) * sn + k.x * dt0 * (1 - c), m0.y * c + (k.z * m0.x - k.x * m0.z) * sn + k.y * dt0 * (1 - c), m0.z * c + (k.x * m0.y - k.y * m0.x) * sn + k.z * dt0 * (1 - c));
        g.g.quaternion.setFromAxisAngle(g.dirB, th);
        g.g.position.copy(g.mouth).sub(g.tmp).addScaledVector(g.dirB, turn * .9);
        if (aside > 0) g.g.position.add(ctx.R.V((g.sol.x - g.mouth.x) * aside, (g.sol.y - g.mouth.y + .9) * aside, -1.6 * aside));
        S.furet.maj(S.cable);
      }
      if (S.obst) { var k = Math.max(.001, S.obs); S.obst.g.scale.setScalar(k); S.obst.g.visible = S.obs > .02; }
    },

    etapes: function (ctx) {
      var S = ctx.state, b = S.b, conf = ctx.montage === 'conforme';
      var VA = ['volume'];
      var commun = [
        { camera: 'sousSol', duree: 10, ralenti: .7, debut: function () { S.t = 0; }, etiquettes: VA,
          legende: "Un bouchon (graisse, papier) bloque le collecteur enfoui. Deux chasses à l'étage (environ 6 L chacune, estimation) : l'eau s'accumule." },
        { camera: 'bouchon', duree: 8, ralenti: .7, attendre: function () { return S.t > CHASSES[1][1] + .5; }, etiquettes: VA,
          legende: function () { return "Le collecteur se remplit, puis l'eau monte dans la colonne (" + nf(S.vMax, 1) + " L). Elle va ressortir par l'appareil le plus bas."; } }
      ];
      if (!conf) return [
        { camera: 'intro', duree: 9, etiquettes: ['article', 'croix'],
          legende: "Au sous-sol, la colonne plonge sous la dalle sans aucun regard de nettoyage, ni au pied ni dans les 3 m avant (2.4.7.1 7))." }
      ].concat(commun, [
        { camera: 'regard', duree: 11, etiquettes: ['croix'], debut: function () { if (S.surl) S.surl.montrer(true); },
          legende: "Pour déboucher, le furet doit atteindre le bouchon. Sans regard, il faudrait couper la colonne pleine d'eau d'égout ou casser la dalle." },
        { camera: 'sousSol', duree: 10, etiquettes: ['article', 'croix'],
          legende: "Il faut un regard au pied de la colonne, sur le « Y » du pied ou à 3 m ou moins avant le pied (2.4.7.1 7)). Voir « Avec regard »." }
      ]);
      return [
        { camera: 'intro', duree: 9, etiquettes: ['article', 'distance'],
          legende: "Au pied de la colonne, au-dessus de la dalle : un « Y » avec regard de nettoyage, à 0,7 m du pied (3 m ou moins, 2.4.7.1 7))." }
      ].concat(commun, [
        { camera: 'regard', duree: 9, etiquettes: [],
          debut: function () { S.tPlug = 0; },
          step: function (dt) { S.tPlug += dt; S.plug = Math.min(1, S.tPlug / 8); },
          legende: "L'eau est sous le regard : on peut l'ouvrir sans inonder le sous-sol. On dévisse le bouchon fileté et on le pose sur la dalle." },
        { camera: 'bouchon', duree: 12, ralenti: .5, etiquettes: ['bouchon'],
          debut: function () { b.ouvrirRegard(); S.tC = 0; },
          step: function (dt) { S.tC += dt; S.cable = Math.min(1, S.tC / 5.2); },
          legende: "Le câble du furet entre par le regard, descend la colonne, suit le coude grand rayon et avance jusqu'au bouchon." },
        { camera: 'bouchon', duree: 10, ralenti: .5, etiquettes: ['volume'],
          debut: function () { S.tD = 0; },
          step: function (dt, c) { S.tD += dt; S.obs = Math.max(0, 1 - S.tD / 1.6); if (S.obs <= 0 && b.bloque) { b.deboucher(); } if (!b.bloque) c.ui.legende("Le bouchon cède : l'eau accumulée se vide vers l'égout (environ 2,5 L/s, estimation). Le niveau baisse."); },
          legende: "La tête du furet tourne et défait le bouchon…" },
        { camera: 'regard', duree: 10, attendre: function () { return b.volumeL < .05; }, etiquettes: [],
          debut: function () { S.tR = 0; },
          step: function (dt) { S.tR += dt; S.cable = Math.max(0, 1 - S.tR / 4.5); S.plug = S.tR < 4.5 ? 1 : Math.max(0, 1 - (S.tR - 4.5) / 4.5); },
          legende: "On retire le câble, puis on revisse le bouchon du regard. Il doit rester étanche, sinon les odeurs d'égout passent." },
        { camera: 'sousSol', duree: 8, etiquettes: ['article', 'distance'],
          legende: "Débouché en quelques minutes, sans rien démonter : c'est le rôle du regard au pied de colonne (2.4.7.1 7))." }
      ]);
    }
  });
})();
