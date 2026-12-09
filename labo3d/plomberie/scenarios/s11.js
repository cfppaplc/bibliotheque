/* s11 — Té sanitaire couché à l'horizontale (interdit) et Y (livre C7).
   Décor : salle de bain vue en coupe par le plafond du sous-sol (plancher de céramique, sous-plancher, solives 2 x 10).
   Une toilette et une base de douche (receveur 36 x 36 po, siphon 2" entre les solives) se vident dans un collecteur
   ABS 3" (pente 1/50) suspendu sous les solives ; il se raccorde à la colonne par un té sanitaire (horizontal → vertical : permis).
   Non conforme : la branche de la douche entre par un té sanitaire couché sur le dos dans le tuyau horizontal (2.2.4.2 1)).
   Conforme : « Y » + coude 45° : la branche arrive à 45° dans le sens de l'écoulement.
   Physique : Plomb3D.physics.ecoulementPente (Manning) pour la hauteur d'eau ; remous au raccord = perte de charge
   K·v²/2g avec K ≈ 1,2 (raccord à 90°) et K ≈ 0,25 (Y à 45°) : ordres de grandeur, ESTIMATION. */
(function () {
  'use strict';
  var PH = Plomb3D.physics, CODE = Plomb3D.code, ABS = Plomb3D.ABS;
  var U_MM = 50.8, SL = CODE.PENTE_MIN_DN3;
  var R3 = ABS['3'].de / 4, RI3 = ABS['3'].di / 4, RI2 = ABS['2'].di / 4, D_MM = ABS['3'].di * 25.4;
  var RAD_GR = 4.0625 / 2, X_COL = 31, Y_COUDE = -10, XJ = 23.5, X_MOUTH = X_COL - (R3 + .15);
  var XD = 15, Y_SOL = -1.35, Y_SOLIVE = -5.95, SOLIVES = [-4, 4, 12, 28];   // drain de la douche ; dessous du sous-plancher ; dessous des solives
  var Q_WC = 1.5, Q_DOUCHE = .6;                                // L/s : chasse de toilette (typique), base de douche qui se vide (estimation)
  var K = { nonConforme: 1.2, conforme: .25 };                  // coefficient de perte au raccord (estimation)
  var fmt = function (v, d) { return v.toLocaleString('fr-CA', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  var xy = function (p) { return p.x !== undefined ? [p.x, p.y] : p; };
  var k0 = 1 / Math.sqrt(1 + SL * SL), P2 = [RAD_GR * k0, Y_COUDE - SL * RAD_GR * k0];
  var yM = function (x) { return P2[1] - SL * (x - P2[0]); };           // axe du collecteur
  var AXE = [-k0, SL * k0], COTE = [SL * k0, k0];                       // corps du raccord : vers l'amont ; côté : vers le haut

  function physique(montage) {
    var tot = PH.ecoulementPente({ dn: '3', pente: SL, debitLs: Q_WC + Q_DOUCHE });
    var hn = tot.remplissage * D_MM, dh = K[montage] * Math.pow(tot.vitesseMs, 2) / (2 * 9.81) * 1000, hj = hn + dh;
    return { tot: tot, hnMm: hn, dhMm: dh, hjMm: hj, plein: hj >= D_MM, remonteMm: Math.max(0, hj - D_MM), fracJ: Math.min(1, hj / D_MM) };
  }
  function cumul(pts) { var c = [0]; for (var i = 1; i < pts.length; i++) { var a = xy(pts[i - 1]), b = xy(pts[i]); c.push(c[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); } return c; }

  /* ---------- Montage en DONNÉES (JSON pur) : salle de bain, toilette, douche, collecteur, colonne ---------- */
  function donnees(nc) {
    var p = [
      { type: 'sol', y: -14 },
      { type: 'decorSalleBain', x0: -8, x1: 34, y: 0, hauteur: 12, profondeur: 9 },
      { type: 'toilette', x: 0, y: 0, alimentation: false, nom: 'Toilette (sortie 3" au plancher)' },
      { id: 'rd', type: 'receveurDouche', x: XD, y: 0, sens: 1, nom: 'Base de douche 36" x 36" (drain 2")' },
      { id: 'cF', type: 'coude', centre: [0, Y_COUDE], de: [0, -1], vers: [1, -SL], dn: '3', rayon: 'grand', nom: 'Coude 90° grand rayon ABS 3" CF (sous la toilette)' },
      { type: 'tuyau', de: [0, -.3], a: 'cF.p1', dn: '3', nom: 'Tuyau ABS 3" — descente de la toilette' },
      { id: 'j', type: nc ? 'teSanitaire' : 'y', centre: [XJ, r4(yM(XJ))], axe: AXE, cote: COTE, dn: '3', dnb: '2', sweep: .9,
        nom: nc ? 'Té sanitaire ABS 3" x 3" x 2" CF COUCHÉ dans un tuyau horizontal (interdit)' : '« Y » ABS 3" x 3" x 2" CF (dans le tuyau horizontal)' },
      { type: 'tuyau', de: 'cF.p2', a: 'j.haut', dn: '3', nom: 'Tuyau ABS 3" — collecteur (pente 1/50)' },
      { id: 'san', type: 'teSanitaire', centre: [X_COL, r4(yM(X_MOUTH))], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '3', sweep: .9,
        nom: 'Té sanitaire ABS 3" x 3" x 3" CF (horizontal → vertical : permis)' },
      { type: 'tuyau', de: 'j.bas', a: 'san.branche', dn: '3', nom: 'Tuyau ABS 3" — collecteur (pente 1/50)' },
      { type: 'tuyau', de: 'san.haut', a: [X_COL, 8], dn: '3', nom: 'Tuyau ABS 3" — colonne (vers la ventilation au toit)', bout: true },
      { type: 'tuyau', de: 'san.bas', a: [X_COL, -13.4], dn: '3', nom: 'Tuyau ABS 3" — colonne de chute (vers le pied de colonne)', bout: true },
      { type: 'brideColonne', x: X_COL, y: 0, dn: '3' },
      { type: 'crochet', en: [7, r4(yM(7))], dn: '3', yAppui: Y_SOLIVE },
      { type: 'crochet', en: [17, r4(yM(17))], dn: '3', yAppui: Y_SOLIVE },
      { type: 'crochet', en: [27.6, r4(yM(27.6))], dn: '3', yAppui: Y_SOLIVE }
    ];
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }
  /* Branche de la douche : sortie du siphon 2" → bras → coude 90° vers le bas → (coude 45°) → raccord */
  function donneesBranche(nc, b) {
    var p = [
      { id: 'cv', type: 'coude', centre: [r4(b.xDrop), r4(b.yArm)], de: [1, -SL], vers: [0, -1], dn: '2', rayon: 'grand', nom: 'Coude 90° grand rayon ABS 2" CF' },
      { type: 'tuyau', de: 'rd.sortie', a: 'cv.p1', dn: '2', nom: 'Tuyau ABS 2" — bras de siphon de la douche' }
    ];
    if (nc) p.push({ type: 'tuyau', de: 'cv.p2', a: [r4(b.mouth[0]), r4(b.mouth[1])], dn: '2', nom: 'Tuyau ABS 2" — descente de la douche' });
    else p.push(
      { id: 'cb', type: 'coude', centre: [r4(b.c8[0]), r4(b.c8[1])], de: [0, -1], vers: b.din, dn: '2', rayon: '1/8', nom: 'Coude 45° ABS 2" CF' },
      { type: 'tuyau', de: 'cb.p2', a: [r4(b.mouth[0]), r4(b.mouth[1])], dn: '2', nom: 'Tuyau ABS 2" — bout entre le coude 45° et le « Y »' },
      { type: 'tuyau', de: 'cv.p2', a: 'cb.p1', dn: '2', nom: 'Tuyau ABS 2" — descente de la douche' });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  Plomb3D.register({
    id: 's11', livre: 'C7',
    titre: "Té sanitaire couché à l'horizontale (interdit) et Y",
    article: {
      no: '2.2.4.2 1)',
      court: 'Pas de té sanitaire dans un tuyau horizontal',
      texte: "Le té sanitaire est interdit dans un tuyau d'évacuation horizontal, même s'il a une petite pente (sauf pour brancher un évent). Il est permis pour passer de l'horizontal au vertical, par exemple quand un bras de siphon entre dans une colonne."
    },
    montages: { conforme: '« Y » + 45°', nonConforme: 'Té couché' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, nc = ctx.montage === 'nonConforme';
      st.nc = nc; st.ph = physique(ctx.montage);
      st.e = { t: -1, qm: 0, qb: 0, surge: 0, hjMax: 0, frU: 0, frD: 0 };
      if (!ctx.R) return;
      var R = ctx.R, F = ctx.F, W = ctx.water, THREE = ctx.THREE, P3 = F.spec('3'), P2s = F.spec('2');
      var res = F.reseau(donnees(nc)), r = res.parId, j = r.j, rd = r.rd;

      /* ---------- Solives 2 x 10 coupées (plancher vu par-dessous) ---------- */
      var bois = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xd9b98a), roughness: .85 })), gS = R.part('Solives de plancher 2 x 10 (aux 16 po)');
      SOLIVES.forEach(function (x) { F.boxPart(x - .375, x + .375, Y_SOLIVE, Y_SOL, 7, bois, R.sec.Bo, gS); });

      /* ---------- Branche de la douche (calculée à partir du raccord) ---------- */
      var mouth = j.mouth, din = j.cl[j.cl.length - 1].clone().sub(j.cl[0]).normalize(), b = { mouth: [mouth.x, mouth.y], yArm: rd.sortie.y - SL * 2.2 };
      if (nc) b.xDrop = mouth.x;
      else { var rad = .75, c8 = mouth.clone().addScaledVector(din, -(rad + .55)); b.c8 = [c8.x, c8.y]; b.din = [r4(din.x), r4(din.y)]; b.xDrop = c8.x; }
      b.yArm = rd.sortie.y - SL * (b.xDrop - rd.sortie.x);
      var rb = F.reseau(donneesBranche(nc, b), { refs: { rd: rd } }).parId;
      st.xBr = b.xDrop;
      var br = [rd.sortie].concat(rb.cv.pts.slice(nc ? 0 : 0), nc ? [] : rb.cb.pts, [mouth], j.cl.slice(1));
      var last = br[br.length - 1]; br.push([last.x + 1.2, yM(last.x + 1.2)]);
      st.nB = W.nappe(br, RI2, { pas: .12, vitesse: 8 });
      var cb = cumul(br); st.brYs = [];
      for (var i = 0; i <= 100; i++) { var d = i / 100 * cb[cb.length - 1], k = 1; while (k < cb.length - 1 && cb[k] < d) k++; var A = xy(br[k - 1]), B = xy(br[k]), f = (d - cb[k - 1]) / ((cb[k] - cb[k - 1]) || 1); st.brYs.push(A[1] + (B[1] - A[1]) * f); }
      st.sip = W.eauSiphon(rd.siphon); st.sip.maj(50, 50);

      /* ---------- Eau : descente de la toilette, collecteur, colonne (3 nappes enchaînées) ---------- */
      st.nD = W.nappe([[0, -.3], r.cF.p1], P3.ri, { vitesse: 12 });
      var main = r.cF.pts.slice().concat([[XJ, yM(XJ)], [X_MOUTH, yM(X_MOUTH)]], r.san.cl.slice(1));
      st.nM = W.nappe(main, P3.ri, { pas: .16, vitesse: 12 });
      var cum = cumul(main), iJ = r.cF.pts.length, Ltot = cum[cum.length - 1];
      st.sP2 = cum[iJ - 1] / Ltot; st.sJ = cum[iJ] / Ltot; st.sEnd = cum[iJ + 1] / Ltot; st.LM = Ltot;
      var lc = r.san.cl[r.san.cl.length - 1];
      st.nC = W.nappe([lc, [X_COL, -13.2]], P3.ri, { vitesse: 9 });
      st.xDe = function (s) { return P2[0] + (s - st.sP2) / (st.sEnd - st.sP2) * (X_MOUTH - P2[0]); };
      st.yJ = function () { return yM(XJ) - RI3 + st.e.surge * D_MM / U_MM; };

      /* ---------- Langage visuel ---------- */
      R.articleScene('2.2.4.2 1)', [XD + 1, -7.4]);
      if (nc) { R.croix([XJ, yM(XJ)], 2.2); R.etiquette('Té sanitaire couché sur le dos : interdit', [XJ - 3, yM(XJ) - 2.8], { classe: 'val mal', tag: 'croix' }); }
      else R.etiquette('« Y » + coude 45° : la branche entre à 45°', [XJ - 3, yM(XJ) - 2.8], { classe: 'val ok', tag: 'raccord' });
      R.etiquette('Té sanitaire permis : de l\'horizontal au vertical', [X_COL - 4.5, yM(X_MOUTH) - 2.6], { classe: 'val ok', tag: 'te' });
      R.diametre('2"', [st.xBr + 1, rb.cv.p2.y - .8], { tag: 'dn' }); R.diametre('3"', [9.5, yM(9.5) - 1.5], { tag: 'dn' });
      R.etiquette('Solive 2 x 10', [-4, -3.6], { tag: 'noms' });
      st.labJ = R.etiquette('', [XJ - 5.5, yM(XJ) - 2.9], { classe: nc ? 'val mal' : 'val ok', tag: 'eau', visible: function () { return st.e.surge > .2; } });
      R.vues({
        intro: { label: 'Douche et raccord', boite: [XD - 3, -12, XJ + 4, 2.5], marge: .06 },
        salle: { label: 'Salle de bain (coupe)', boite: [-8, -13.5, 34, 9], marge: .03 },
        raccord: { label: 'Le raccord (coupe)', boite: [XJ - 5.5, -12.2, XJ + 3.5, -4.6], marge: .06, face: true, profondeur: 0 },
        colonne: { label: 'Té sanitaire et colonne', boite: [X_COL - 7, -13.6, X_COL + 2.5, -5.5], marge: .08 }
      });
      R.ombres(13, -3, 28);

      /* ---------- Remplissages ---------- */
      var e = st.e;
      st.fM = function (s) {
        var on = st.nM.dans(s), v = 0;
        /* 9 déc. : en amont du raccord, il n'y a QUE l'eau de la toilette : elle s'en va (queue e.uA) quand la chasse est finie.
           Avant, le coude sous la toilette restait à 35 % tant que la douche coulait (plus bas), avec un trou sec entre les deux,
           et l'eau du collecteur disparaissait d'un coup à la fin des débits. */
        if (s < st.sP2) return on && s >= e.uA - 1e-6 ? .35 : 0;
        if (s >= st.sP2 && s <= st.sEnd) {
          var fr = s < st.sJ ? (s >= e.uA - 1e-6 ? e.frUm : 0) : e.frDm;
          if (on && fr > 0) v = fr;
          if (e.surge > 0) {     // remous autour du raccord
            var x = st.xDe(s), dx = x - XJ, fond = yM(x) - RI3, lvl = st.yJ() - (dx > 0 ? dx * .35 : 0), w = dx < 0 ? Math.exp(dx / 2.2) : 1;
            var vr = Math.min(1, (lvl - fond) / (2 * RI3)) * w + (1 - w) * v; if (vr > v) v = vr;
          }
          return v;
        }
        return on ? .35 : 0;
      };
      st.fB = function (s) {
        var y = st.brYs[Math.round(s * 100)], v = st.nB.dans(s) ? .3 : 0;
        if (e.surge > 0 && y < st.yJ()) v = 1;   // l'eau du raccord monte dans la branche jusqu'au niveau du remous
        return v;
      };
      st.fV = function (n) { return function (s) { return n.dans(s) ? .4 : 0; }; };
      st.fDv = st.fV(st.nD); st.fCv = st.fV(st.nC);
    },

    step: function (dt, ctx) {
      var st = ctx.state, e = st.e, ph = st.ph;
      if (e.t >= 0) {
        e.t += dt;
        e.qm = e.t < 4.4 ? Q_WC * Math.min(1, e.t / .4) : 0;                               // chasse : 6 L
        var tb = e.t - 1.0; e.qb = tb > 0 && tb < 5.5 ? Q_DOUCHE * Math.min(1, tb / .6) : 0;   // douche, 1 s plus tard
        // remous seulement quand les DEUX eaux sont au raccord (fronts des nappes ; sans 3D : horaire)
        var ici = st.nM ? st.nM.dans(st.sJ) && (e.uA || 0) < st.sJ - 1e-3 && st.nB.fenetre().b > .97 && e.qb > .1 : e.qm > .1 && e.qb > .1;   // 9 déc. : … et tant que l'eau de la toilette passe encore au raccord
        var cible = ici ? ph.hjMm / D_MM : 0;
        if (st.nc && cible > 0) cible *= 1 + .08 * Math.sin(e.t * 4);                       // remous qui ballotte (lent)
        e.surge += (cible - e.surge) * Math.min(1, dt / .35);
        if (e.surge < .01 && cible === 0) e.surge = 0;
        e.hjMax = Math.max(e.hjMax, e.surge * D_MM);
        if (e.t > 12 && e.surge === 0) { e.t = -1; e.fini = true; }
      }
      if (!st.nM) return;
      e.frU = e.qm > .02 ? PH.ecoulementPente({ dn: '3', pente: SL, debitLs: e.qm }).remplissage : 0;
      e.frD = e.qm + e.qb > .02 ? PH.ecoulementPente({ dn: '3', pente: SL, debitLs: e.qm + e.qb }).remplissage : 0;
      // mémoire des remplissages : à la fin d'un débit, la nappe s'amincit (queue) au lieu de disparaître d'un coup (9 déc.)
      e.frUm = e.qm > .02 ? e.frU : Math.max(.1, (e.frUm || 0) * Math.exp(-dt / .6));
      e.frDm = e.qm + e.qb > .02 ? e.frD : Math.max(.1, (e.frDm || 0) * Math.exp(-dt / .6));
      if (e.t < 0 && !st.nM.fenetre().b || e.qm > .02 || st.nD.livre()) e.uA = 0; else e.uA = Math.min(st.sJ, (e.uA || 0) + 12 * dt / st.LM);
      var plein = function (n) { return n.fenetre().b >= .995; };
      st.nD.couler(e.qm > .02, dt); st.nB.couler(e.qb > .02, dt);
      st.nM.couler(plein(st.nD) || plein(st.nB), dt); st.nC.couler(plein(st.nM), dt);
      st.nD.maj(st.fDv, dt); st.nM.maj(st.fM, dt); st.nB.maj(st.fB, dt); st.nC.maj(st.fCv, dt);
      st.labJ.setTexte(st.nc ? "Raccord plein : l'eau remonte d'environ " + fmt(ph.remonteMm) + ' mm dans la branche (estimation)'
        : 'Plus haut niveau : environ ' + fmt(ph.fracJ * 100) + ' % du diamètre (estimation)');
    },

    etapes: function (ctx) {
      var st = ctx.state, nc = st.nc, ph = st.ph, e = st.e;
      var go = function () { e.t = 0; e.fini = false; };
      var fin = { camera: 'raccord', duree: 7, etiquettes: [], attendre: function () { return !!e.fini; } };
      if (nc) return [
        { camera: 'intro', duree: 10, etiquettes: ['article', 'croix'], legende: "Sous la salle de bain, la douche se branche sur le collecteur (le gros tuyau couché) par un té sanitaire couché. C'est interdit dans un tuyau horizontal (2.2.4.2 1))." },
        { camera: 'raccord', duree: 7, ralenti: .4, etiquettes: [], debut: go, legende: "On tire la chasse : l'eau de la toilette arrive dans le collecteur. Une seconde plus tard, la douche se vide." },
        { camera: 'raccord', duree: 12, ralenti: .3, etiquettes: ['eau'], legende: "Les deux eaux se frappent à angle droit. Le raccord se remplit et l'eau remonte dans la branche de la douche." },
        Object.assign(fin, { legende: "Ce remous revient chaque fois que l'eau passe. Les déchets s'arrêtent au raccord et finissent par le boucher." }),
        { camera: 'colonne', duree: 9, etiquettes: ['te'], legende: "Le té sanitaire reste permis pour passer de l'horizontal au vertical, comme ici à la colonne (2.2.4.2 1))." },
        { camera: 'salle', duree: 9, etiquettes: ['croix'], legende: "Dans un tuyau horizontal, il faut un « Y » et un coude 45°. Voir « Y » + 45°." }
      ];
      return [
        { camera: 'intro', duree: 10, etiquettes: ['article', 'raccord'], legende: "Montage conforme : la branche de la douche entre dans le collecteur par un « Y » et un coude 45° (2.2.4.2 1))." },
        { camera: 'raccord', duree: 7, ralenti: .4, etiquettes: [], debut: go, legende: "Même essai : la chasse de la toilette, puis la douche. La branche arrive à 45°, dans le sens de l'écoulement." },
        { camera: 'raccord', duree: 12, ralenti: .3, etiquettes: ['eau'], legende: "Les deux eaux se rejoignent en douceur. La couche d'eau s'épaissit, mais rien ne remonte dans la branche." },
        Object.assign(fin, { legende: function () { return "Juste après le « Y », l'eau monte un court instant à environ " + fmt(ph.fracJ * 100) + " % du diamètre (estimation). Les déchets continuent leur chemin."; } }),
        { camera: 'colonne', duree: 9, etiquettes: ['te'], legende: "À la colonne, le té sanitaire est permis : il fait passer l'eau de l'horizontal au vertical (2.2.4.2 1))." },
        { camera: 'salle', duree: 8, etiquettes: ['raccord'], legende: "Toilette et douche se vident sans remous : le « Y » garde le collecteur propre." }
      ];
    }
  });
})();
