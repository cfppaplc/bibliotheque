/* s17 — Maison complète : le réseau d'évacuation et de ventilation (livre C7, aussi C8).
   Vitrine : maison à étage avec sous-sol, en coupe (vue raccourcie en hauteur et, pour la cuisine, en largeur).
   Étage : salle de bain (baignoire, lavabo, toilette). Rez-de-chaussée : évier de cuisine double.
   Sous-sol : bac à laver et avaloir de sol. Une colonne de chute ABS 3" qui se termine au toit (une seule sortie),
   un « Y » avec regard au pied, un coude 90° grand rayon sous la dalle, un adaptateur ABS x BNQ et le collecteur
   principal en PVC BNQ jusqu'à la rue. Chaque appareil a son siphon, son bras et son évent. Lavabo et baignoire : évent
   raccordé à la partie ventilation de la colonne. Évier et bac à laver : évent commun qui monte dans le mur extérieur et
   rejoint l'évent de la baignoire au-dessus du débordement de tous les appareils (aucun évent raccordé sur une partie de drain).
   Toilette : branchement 3" directement sur la colonne.
   Non conforme : 3 défauts de chantier dans la même maison, révélés un à un par l'animation :
     1) contre-pente du collecteur sous la dalle (2.4.8.1 1)) ;
     2) té sanitaire couché au branchement de l'avaloir (2.2.4.2 1)) ;
     3) évier sans évent : bras de 2,4 m jusqu'à la colonne (2.5.6.3 4), tableau 2.5.6.3 ; exigence générale à confirmer).
   Physique [E] : Plomb3D.physics.createModel pour chaque siphon (évier, lavabo, baignoire, bac, avaloir) ; ecoulementPente
   pour les bras, le branchement de toilette et le collecteur ; colonne / vitesseTerminale pour la colonne ; piedColonne. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics, CODE = Plomb3D.code;
  var SL = .0208, CP = .01, ETAGE = 32, TOIT = 60, YSS = -24, YP = -32, XEND = 54, SORTIE_H = 4;
  var XK = -14, XL = 9, XB = -13, XW = 22, XBAC = -14, XA = 25, XJ = 38, YCW = ETAGE - 7.5;
  var EV = { k: { x: -5.4, y: 21 }, l: { x: 3.0, y: ETAGE + 19 }, b: { x: -4.2, y: ETAGE + 21 }, c: { x: -6.0, y: -4.5 } };
  /* évent commun de l'évier et du bac : monte dans le mur extérieur (XV) puis rejoint l'évent de la baignoire à YJ,
     au-dessus du débordement de tous les appareils (lavabo 48,1 u, toilette ≈ 39,6 u) : pas de raccord sur une partie de drain */
  var XV = -41.3, YJ = ETAGE + 18.2;
  var VOL = { ev: 7, lav: 7, bain: 12, bac: 10 };
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  var nf = function (v, d) { return v.toLocaleString('fr-CA', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var U_MM = Plomb3D.U_MM || 50.8;

  /* ---------- Physique (aussi sans Three.js) ---------- */
  function modeles(nc) {
    var d15 = PH.diMm('1-1/2'), col = PH.colonne({ ventilee: true, debitLs: 1.5 });
    var evEvent = nc ? Object.assign({}, PH.eventSelonBras({ longueurM: 2.4 }), { kInd: 1, kBack: 1 }) : PH.eventSelonBras({ longueurM: .3 });
    var mk = function (ev, L, o) { return PH.createModel(Object.assign({ event: ev, gardeMm: 50, diSiphonMm: d15, diBrasMm: d15, vasqueL: L }, o || {})); };
    return {
      ev: mk(evEvent, VOL.ev, { induitMm: -col.depressionMm }),
      lav: mk(PH.eventSelonBras({ longueurM: .17 }), VOL.lav),
      bain: mk(PH.eventSelonBras({ longueurM: .14 }), VOL.bain),
      bac: mk(PH.eventSelonBras({ longueurM: .27 }), VOL.bac),
      av: PH.createModel({ event: 'on', gardeMm: 50, diSiphonMm: PH.diMm('3'), contrePressionMm: 40 })
    };
  }
  /* Chasse de toilette : 6 L à ≈ 1,5 L/s [E] (rampe 0,3 s, palier, fin 0,7 s) */
  function debitChasse(t) { return t < 0 ? 0 : t < .3 ? 1.5 * t / .3 : t < 4.15 ? 1.5 : t < 4.85 ? 1.5 * (4.85 - t) / .7 : 0; }
  /* Eau immobile dans un collecteur en contre-pente : segment circulaire intégré sur la longueur [calcul] */
  function volumeStagnant(x0, x1, riU) {
    var D = 2 * riU * U_MM / 1000, n = 80, V = 0;
    for (var i = 0; i < n; i++) {
      var x = x0 + (i + .5) * (x1 - x0) / n, h = Math.min(D, CP * (x1 - x) * U_MM / 1000);
      var th = 2 * Math.acos(Math.max(-1, 1 - 2 * h / D)), A = D * D / 8 * (th - Math.sin(th));
      V += A * (x1 - x0) / n * U_MM / 1000;
    }
    return V * 1000;
  }

  /* ---------- Décors ---------- */
  /* Plancher du noyau (decorSalleBain), percé là où passent les tuyaux (le décor n'a pas d'option trous) */
  function decorTrous(ctx, o) {
    var F = ctx.F, R = ctx.R, THREE = ctx.THREE;
    var d = F.decorSalleBain({ x0: o.x0, x1: o.x1, y: o.y, profondeur: o.profondeur, hauteur: o.hauteur, nom: o.nom }), g = d.g;
    var seg = [[o.x0, o.x1]];
    (o.trous || []).forEach(function (h) { var out = []; seg.forEach(function (q) { if (h.x - h.r > q[0]) out.push([q[0], Math.min(q[1], h.x - h.r)]); if (h.x + h.r < q[1]) out.push([Math.max(q[0], h.x + h.r), q[1]]); }); seg = out; });
    var pl = g.children[0], zp = 2 * (o.profondeur || 9);
    g.children.filter(function (c) { return c.type === 'Group'; }).slice(0, 2).forEach(function (sc) { R.liberer(sc); });
    seg.forEach(function (q) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(q[1] - q[0], .35, zp), pl.material); m.position.set((q[0] + q[1]) / 2, o.y - .175, 0); m.receiveShadow = true; g.add(m);
      R.secMesh(R.shapeGeo([[q[0], o.y - .35], [q[1], o.y - .35], [q[1], o.y], [q[0], o.y]]), R.sec.G, null, g);
      R.secMesh(R.shapeGeo([[q[0], o.y - 1.35], [q[1], o.y - 1.35], [q[1], o.y - .35], [q[0], o.y - .35]]), R.sec.Bo, null, g);
    });
    g.remove(pl); pl.geometry.dispose();
    return d;
  }
  /* Eau dans une cuve rectangulaire (boîte coupée + face bleue en coupe) — évier, baignoire, bac */
  function eauCuve(R, THREE, cx, y0, w, d, hMax) {
    var g = R.groupe(), m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b8cff), transparent: true, opacity: .72, roughness: .1 })));
    g.add(m); var s = R.secMesh(R.shapeGeo([[cx - w / 2, 0], [cx + w / 2, 0], [cx + w / 2, 1], [cx - w / 2, 1]]), R.sec.W, null, g);
    return { maj: function (f) { var h = Math.max(.001, f * hMax); g.visible = f > .01; m.scale.y = h; m.position.set(cx, y0 + h / 2, 0); s.scale.y = h; s.position.y = y0; } };
  }

  /* ---------- Réseau en DONNÉES (JSON pur) ----------
     G : positions lues sur les appareils (sorties de siphon). nc : montage non conforme. */
  var NOMS = {
    k: { app: "l'évier", bras: 'Tuyau ABS 1-1/2" — bras de siphon de l\'évier (pente 2 %)' },
    l: { app: 'du lavabo', bras: 'Tuyau ABS 1-1/2" — bras de siphon du lavabo (pente 2 %)' },
    b: { app: 'de la baignoire', bras: 'Tuyau ABS 1-1/2" — bras de siphon de la baignoire (pente 2 %)' },
    c: { app: 'du bac à laver', bras: 'Tuyau ABS 1-1/2" — bras de siphon du bac à laver (pente 2 %)' }
  };
  function brasJSON(k, S, sg, avecEvent) {
    var yo = S.y, armY = function (x) { return r4(yo - SL * Math.abs(x - S.x)); }, a1 = -sg * 1.325, e = EV[k], p = [], mur = k === 'k' || k === 'c';
    var nomT = 'Té sanitaire ABS 3" x 3" x 1-1/2" CF (bras ' + NOMS[k].app + ')';
    p.push({ id: k + 'T', type: 'teSanitaire', centre: [0, armY(a1)], axe: [0, 1], cote: [-sg, 0], dn: '3', dnb: '1-1/2', sweep: .9, nom: nomT });
    if (avecEvent) {
      var NE = 'Tuyau ABS 1-1/4" — évent ' + NOMS[k].app;
      p.push({ id: k + 'V', type: 'teVentilation', centre: [e.x, armY(e.x)], axe: [sg, -SL], cote: [sg * SL, 1], dn: '1-1/2', dnb: '1-1/4' },
        { type: 'tuyau', de: [r4(S.x), r4(S.y)], a: k + 'V.bas', dn: '1-1/2', nom: NOMS[k].bras },
        { type: 'tuyau', de: k + 'V.haut', a: k + 'T.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — vidange ' + NOMS[k].app + " (après l'évent)" },
        { id: k + 'E', type: 'coude', centre: { depuis: k + 'V.branche', dir: [0, 1], jusquaY: e.y }, de: [0, 1], vers: [mur ? -1 : sg, 0], dn: '1-1/4', rayon: 'court' });
      if (k === 'b') p.push({ id: 'bJ', type: 'te', centre: { depuis: 'bV.branche', dir: [0, 1], jusquaY: YJ }, axe: [0, 1], cote: [-1, 0], dn: '1-1/4', dnb: '1-1/4', nom: 'Té ABS 1-1/4" CF (évent commun : évier et bac à laver)' },
        { type: 'tuyau', de: 'bV.branche', a: 'bJ.bas', dn: '1-1/4', nom: NE }, { type: 'tuyau', de: 'bJ.haut', a: 'bE.p1', dn: '1-1/4', nom: 'Tuyau ABS 1-1/4" — évent commun (baignoire, évier, bac à laver)' });
      else p.push({ type: 'tuyau', de: k + 'V.branche', a: k + 'E.p1', dn: '1-1/4', nom: NE });
      if (!mur) p.push({ id: k + 'C', type: 'te', centre: [0, e.y], axe: [0, 1], cote: [-sg, 0], dn: '3', dnb: '1-1/4', nom: 'Té ABS 3" x 3" x 1-1/4" CF (raccord de l\'évent ' + NOMS[k].app + ')' },
        { type: 'tuyau', de: k + 'E.p2', a: k + 'C.branche', dn: '1-1/4', nom: NE });
    } else p.push({ type: 'tuyau', de: [r4(S.x), r4(S.y)], a: k + 'T.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — bras de siphon de l\'évier SANS évent (2,4 m jusqu\'à la colonne)' });
    return p;
  }
  function donnees(G, nc) {
    var slope = nc ? CP : -SL, ycol = function (x) { return r4(YP + slope * x); }, p = [];
    p = p.concat(brasJSON('k', G.k, 1, !nc), brasJSON('l', G.l, -1, true), brasJSON('b', G.b, 1, true), brasJSON('c', G.c, 1, true));
    var yW = r4(YCW - SL * (XW - 2.4)), NV = 'Tuyau ABS 1-1/4" — évent commun dans le mur (évier, bac à laver)';
    p.push({ id: 'vB', type: 'coude', centre: [XV, EV.c.y], de: [-1, 0], vers: [0, 1], dn: '1-1/4', rayon: 'court' },
      { type: 'tuyau', de: 'cE.p2', a: 'vB.p1', dn: '1-1/4', nom: NV },
      { id: 'vT', type: 'coude', centre: [XV, YJ], de: [0, 1], vers: [1, 0], dn: '1-1/4', rayon: 'court' },
      { type: 'tuyau', de: 'vT.p2', a: 'bJ.branche', dn: '1-1/4', nom: NV });
    if (nc) p.push({ type: 'tuyau', de: 'vB.p2', a: 'vT.p1', dn: '1-1/4', nom: NV });
    else p.push({ id: 'vK', type: 'te', centre: [XV, EV.k.y], axe: [0, 1], cote: [1, 0], dn: '1-1/4', dnb: '1-1/4', nom: 'Té ABS 1-1/4" CF (évent de l\'évier sur l\'évent commun)' },
      { type: 'tuyau', de: 'vB.p2', a: 'vK.bas', dn: '1-1/4', nom: NV }, { type: 'tuyau', de: 'vK.haut', a: 'vT.p1', dn: '1-1/4', nom: NV },
      { type: 'tuyau', de: 'kE.p2', a: 'vK.branche', dn: '1-1/4', nom: 'Tuyau ABS 1-1/4" — évent de l\'évier' });
    p.push(
      { id: 'cW', type: 'coude', centre: [XW, YCW], de: [0, -1], vers: [-1, -SL], dn: '3', rayon: 'grand' },
      { type: 'tuyau', de: [XW, ETAGE - 1.2], a: 'cW.p1', dn: '3', nom: 'Tuyau ABS 3" — descente de la toilette' },
      { id: 'wT', type: 'teSanitaire', centre: [0, yW], axe: [0, 1], cote: [1, 0], dn: '3', dnb: '3', sweep: .9, nom: 'Té sanitaire ABS 3" CF (branchement de la toilette)' },
      { type: 'tuyau', de: 'cW.p2', a: 'wT.branche', dn: '3', nom: 'Tuyau ABS 3" — branchement de toilette (pente 2 %)' },
      { type: 'crochet', en: [12, r4(YCW - SL * (XW - 12))], dn: '3', yAppui: ETAGE - 1.35 },
      { id: 'yF', type: 'y', centre: [0, -21.3], axe: [0, 1], cote: [1, 0], dn: '3', dnb: '3', nom: '« Y » ABS 3" CF (pied de colonne, avec regard)' },
      { type: 'regardDansBranche', te: 'yF', dn: '3' },
      { id: 'elF', type: 'coude', centre: [0, YP], de: [0, -1], vers: [1, slope], dn: '3', rayon: 'grand' },
      { id: 'ad', type: 'adaptateurBNQ', en: 'elF.p2', dir: [1, slope] },
      nc ? { id: 'J', type: 'teSanitaire', centre: [XJ, ycol(XJ)], axe: [-1, -slope], cote: [-slope, 1], dn: 'bnq3', dnb: 'bnq3', sweep: .9, nom: 'Té sanitaire PVC BNQ 3" — COUCHÉ dans le collecteur (interdit)' }
        : { id: 'J', type: 'y', centre: [XJ, ycol(XJ)], axe: [-1, -slope], cote: [-slope, 1], dn: 'bnq3', dnb: 'bnq3', nom: '« Y » PVC BNQ 3" (branchement de l\'avaloir)' },
      { type: 'tuyau', de: 'ad.bout', a: 'J.haut', dn: 'bnq3', nom: 'Tuyau PVC BNQ 3" vert — collecteur principal' + (nc ? ' (contre-pente)' : ' (pente 2 %)') },
      { type: 'tuyau', de: 'J.bas', a: [XEND, ycol(XEND)], dn: 'bnq3', role: "collecteur principal vers l'égout de la rue", bout: true },
      { type: 'brideColonne', x: 0, y: 0, dn: '3' }, { type: 'brideColonne', x: 0, y: ETAGE, dn: '3' });
    /* colonne : morceaux entre les raccords, du pied au toit */
    var ids = ['yF', 'cT', 'kT', 'wT', 'bT', 'lT', 'lC', 'bC'];
    var yDe = { yF: -21.3, cC: EV.c.y, kC: EV.k.y, lC: EV.l.y, bC: EV.b.y, wT: yW,
      cT: G.c.y - SL * Math.abs(-1.325 - G.c.x), kT: G.k.y - SL * Math.abs(-1.325 - G.k.x), bT: G.b.y - SL * Math.abs(-1.325 - G.b.x), lT: G.l.y - SL * Math.abs(1.325 - G.l.x) };
    ids.sort(function (a, b) { return yDe[a] - yDe[b]; });
    p.push({ type: 'tuyau', de: 'elF.p1', a: 'yF.bas', dn: '3', nom: 'Tuyau ABS 3" — colonne de chute (sous la dalle)' });
    for (var i = 0; i < ids.length - 1; i++) {
      var vent = yDe[ids[i]] >= yDe.lT - .01;
      p.push({ type: 'tuyau', de: ids[i] + '.haut', a: ids[i + 1] + '.bas', dn: '3', nom: vent ? 'Tuyau ABS 3" — ventilation de colonne' : 'Tuyau ABS 3" — colonne de chute' });
    }
    p.push({ type: 'tuyau', de: ids[ids.length - 1] + '.haut', a: [0, TOIT + SORTIE_H], dn: '3', role: 'ventilation de colonne (sortie au toit)', bout: true },
      { type: 'solin', x: 0, y: TOIT, dn: '3', collet: 1.6 });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }
  /* Branche de l'avaloir : Y + coude 45° (conforme) ou coude 90° + té couché (non conforme). Ports reçus : av, J. */
  function donneesAvaloir(A, nc) {
    var ys = r4(A.sortie.y), b = A.branche, p = [{ id: 'ad2', type: 'adaptateurBNQ', en: 'av.sortie', dir: [1, 0], nom: 'Adaptateur ABS 3" CM x 3" CF BNQ (avaloir)' }];
    if (nc) p.push({ id: 'cA', type: 'coude', centre: [r4(b.x), ys], de: [1, 0], vers: [0, -1], dn: 'bnq3', rayon: 1, nom: 'Coude 90° PVC BNQ 3" (branche de l\'avaloir)' });
    else p.push({ id: 'cA', type: 'coude', centre: [r4(b.x - (ys - b.y)), ys], de: [1, 0], vers: [.7071, -.7071], dn: 'bnq3', rayon: .9, nom: 'Coude 45° PVC BNQ 3" (branche de l\'avaloir)' });
    p.push({ type: 'tuyau', de: 'ad2.bout', a: 'cA.p1', dn: 'bnq3', nom: 'Tuyau PVC BNQ 3" — branche de l\'avaloir de sol' },
      { type: 'tuyau', de: 'cA.p2', a: 'J.branche', dn: 'bnq3', nom: 'Tuyau PVC BNQ 3" — branche de l\'avaloir de sol' });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  /* ---------- Construction 3D ---------- */
  function maison(ctx, st, nc) {
    var R = ctx.R, F = ctx.F, W = ctx.water, THREE = ctx.THREE;
    var P15 = F.spec('1-1/2'), P3 = F.spec('3'), PB = F.spec('bnq3'), PT15 = F.spec('tub1-1/2'), PT125 = F.spec('tub1-1/4'), trou = r4(P3.rh + .08);
    /* décors : planchers percés, dalle, toit, murs extérieurs */
    decorTrous(ctx, { x0: -42, x1: 44, y: 0, profondeur: 9, hauteur: ETAGE - 1.4, trous: [{ x: 0, r: trou }, { x: XV, r: .6 }], nom: 'Rez-de-chaussée : plancher et mur de la cuisine' });
    decorTrous(ctx, { x0: -42, x1: 44, y: ETAGE, profondeur: 9, hauteur: TOIT - ETAGE - 5.2,
      trous: [{ x: 0, r: trou }, { x: XW, r: 1.15 }, { x: XB, r: .7 }, { x: XB + 3.25, r: .7 }, { x: EV.b.x, r: .6 }, { x: XV, r: .6 }], nom: "Étage : plancher de céramique et mur de la salle de bain" });
    var beton = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xbfc2c4), roughness: .95 }));
    F.boxPart(-46, -42, YSS - 4, 0, 18, beton, R.sec.C, R.part('Mur de fondation en béton (8 po)'));
    F.reseau({ unite: 'u', pieces: [
      { type: 'decorSousSol', x0: -42, x1: 44, y: YSS, hauteur: -YSS, trous: [{ x: 0, r: trou }, { x: XA, r: 2.5 }], nom: 'Sous-sol : dalle de béton, pierre concassée et mur de fondation' },
      { type: 'decorToit', x0: -46, x1: 48, y: TOIT, trous: [{ x: 0, r: trou }] },
      { type: 'mur', x0: 44, x1: 45.4, y0: 0, y1: TOIT - 5.1, nom: 'Mur extérieur (montants et gypse)' },
      { type: 'mur', x0: -43.4, x1: -42, y0: 0, y1: TOIT - 5.1, nom: 'Mur extérieur (montants et gypse)' }
    ] });
    /* appareils */
    var A = F.reseau({ unite: 'u', pieces: [
      { type: 'decorCuisine', x: XK - 3.95, y: 0, largeur: 23.6 },
      { id: 'ev', type: 'evierCuisine', x: XK, y: 0 },
      { id: 'lav', type: 'lavabo', x: XL, y: ETAGE },
      { id: 'sL', type: 'siphonP', entree: [XL, ETAGE + 10], dn: '1-1/2', gardeMm: 50, sens: -1 },
      { id: 'bain', type: 'baignoire', x: XB, y: ETAGE },
      { id: 'wc', type: 'toilette', x: XW, y: ETAGE, alimentation: false, nom: "Toilette (W.-C.) de l'étage" },
      { id: 'bac', type: 'bacALaver', x: XBAC, y: YSS },
      { id: 'av', type: 'avaloirSol', x: XA, y: YSS }
    ] }).parId;
    var sip = { k: A.ev.siphon, l: A.sL, b: A.bain.siphon, c: A.bac.siphon };
    var G = { k: A.ev.sortie, l: A.sL.sortie, b: A.bain.sortie, c: A.bac.sortie };
    var ref = F.reseau(donnees(G, nc)).parId;
    var ref2 = F.reseau(donneesAvaloir({ sortie: A.av.sortie, branche: ref.J.branche }, nc), { refs: { av: A.av, J: ref.J } }).parId;
    var elF = ref.elF, slope = nc ? CP : -SL, ycol = function (x) { return YP + slope * x; };

    /* ---- eau ---- */
    var etat = { stag: 0, back: 0, backPart: false, airDemo: false, airOn: false };
    var fl = W.flux(), xEndCol = XEND;
    var colPts = [elF.p1].concat(elF.pts.slice(1), [[xEndCol, ycol(xEndCol)]]);
    var nCol = W.nappe(colPts, colPts.map(function (q, i) { return i < elF.pts.length ? P3.ri : PB.ri; }), { vitesse: 9, pas: .3 });
    var cSCol = MG.cumulS(colPts), sPiedCol = cSCol.s[elF.pts.length - 1];   // fin du coude du pied (ressaut au-delà)
    var x0Col = elF.p2.x, sAuJ = function () { return (XJ - x0Col) / (xEndCol - x0Col); };
    var fx = {}, defs = {
      k: { m: st.m.ev, sg: 1, x: XK, about: function (s) { return [[XK, A.ev.fondY - .1], [XK, s.entreeHaut.y + .1]]; }, rA: PT15.ri,
        cuve: eauCuve(R, THREE, XK, A.ev.fondY + .02, 6.8, 7.8, VOL.ev / (.3556 * .4064) / U_MM), V: VOL.ev },
      l: { m: st.m.lav, sg: -1, x: XL, about: function (s) { return [[XL, A.lav.fondY - .1], [XL, s.entreeHaut.y + .1]]; }, rA: PT125.ri, vasque: W.vasque(A.lav), V: VOL.lav },
      b: { m: st.m.bain, sg: 1, x: XB, about: function (s) { return [[XB, A.bain.fondY - .1], [XB, ETAGE - 2], [XB + 3.25, ETAGE - 2], [XB + 3.25, s.entreeHaut.y + .1]]; }, rA: P15.ri,
        cuve: eauCuve(R, THREE, XB + 2.6 - 15, A.bain.fondY + .02, 29.2, 14.2, VOL.bain / (1.483 * .721) / U_MM), V: VOL.bain },
      c: { m: st.m.bac, sg: 1, x: XBAC, about: function (s) { return [[XBAC, A.bac.fondY - .1], [XBAC, s.entreeHaut.y + .1]]; }, rA: P15.ri,
        cuve: eauCuve(R, THREE, XBAC, A.bac.fondY + .02, 11.5, 9.5, VOL.bac / (.584 * .483) / U_MM), V: VOL.bac }
    };
    Object.keys(defs).forEach(function (k) {
      var d = defs[k], s = sip[k], S = G[k], T = ref[k + 'T'], x1 = T.mouth.x, Lb = Math.abs(x1 - S.x);
      var armY = function (x) { return S.y - SL * Math.abs(x - S.x); }, aEv = !!ref[k + 'V'];
      var o = { m: d.m, sip: s, sg: d.sg, Lb: Lb, armY: armY, V: d.V, cuve: d.cuve, vasque: d.vasque,
        sV: aEv ? Math.max(.1, (Math.abs(EV[k].x - S.x) - .35) / Lb) : 1,
        seal: W.eauSiphon(s, k === 'l' ? {} : { aboutHaut: s.entreeHaut.y + 3, rTuyauAbout: d.rA }) };
      o.nAbout = W.nappe(d.about(s), d.rA, { vitesse: 6 });
      o.nBras = W.nappe([S, [x1, armY(x1)]], P15.ri, { vitesse: 3 });
      o.nChute = W.nappe(T.cl.concat([[0, elF.p1.y]]), T.cl.map(function () { return P15.ri; }).concat([P3.ri]), { vitesse: 14, pas: .3 });
      // bulles de rupture : l'air passe sous le dip et monte la branche de SORTIE, puis glisse sous la voûte du bras
      var iBas = 0; s.pts.forEach(function (p, i) { if (p.y < s.pts[iBas].y) iBas = i; });
      var trapP = s.pts.slice(iBas).map(function (p) { return [p.x, p.y]; }), rV = P15.ri * .55;
      o.pBub = W.chemin(trapP.concat([[S.x + d.sg * .6, S.y + rV], [S.x + d.sg * 1.6, armY(S.x + d.sg * 1.6) + rV]]));
      if (aEv) {
        var V = ref[k + 'V'], E = ref[k + 'E'], C = ref[k + 'C'], xv = EV[k].x;
        o.pAir = C ? W.chemin([[0, EV[k].y + 3], [0, EV[k].y], C.mouth].concat(E.pts.slice().reverse(), [V.mouth, [xv, armY(xv)], [xv + d.sg * 2.6, armY(xv + d.sg * 2.6) + P15.ri * .55]]))
          : W.chemin([[ref.bJ.haut.x, YJ + 2.5], [ref.bJ.haut.x, YJ], [XV, YJ], [XV, EV[k].y]].concat(k === 'k' ? [] : [[XV, EV.c.y]], [[xv, EV[k].y], V.mouth, [xv, armY(xv)], [xv + d.sg * 2.6, armY(xv + d.sg * 2.6) + P15.ri * .55]]));   // l'air descend l'évent puis vers l'aval
      }
      o.traceBras = [[S.x, S.y], aEv ? [EV[k].x, armY(EV[k].x)] : [x1, armY(x1)]];
      /* garde d'eau : étiquette à côté du U */
      var gx = d.sg > 0 ? s.entreeHaut.x - .9 : s.entreeHaut.x + .9;
      o.lg = R.etiquette('Garde 50 mm', [gx, (s.dipY + s.weirY) / 2 - .8], { classe: d.sg > 0 ? 'val r ok' : 'val ok', tag: 'g' + k });
      o.gDer = -1;
      fx[k] = o;
    });
    /* toilette */
    var wT = ref.wT, cW = ref.cW;
    var nWc1 = W.nappe([[XW, ETAGE + .2], cW.p1].concat(cW.pts.slice(1), [wT.mouth]), P3.ri, { vitesse: 10, pas: .3 });
    var nWc2 = W.nappe(wT.cl.concat([[0, elF.p1.y]]), P3.ri, { vitesse: 14, pas: .3 });
    /* collecteur NC : eau immobile (contre-pente) et refoulement dans la branche de l'avaloir */
    var nStag = null, nBack = null;
    if (nc) {
      var yInvFin = ycol(xEndCol) - PB.ri;
      nStag = W.nappe([elF.p2, [xEndCol, ycol(xEndCol)]], PB.ri, { vitesse: 40, calme: true, chainer: false, opacite: .7 });
      nStag.prof = function (s) { var x = x0Col + s * (xEndCol - x0Col); return Math.max(0, Math.min(1, (yInvFin - (ycol(x) - PB.ri)) / (2 * PB.ri))); };
      var cA = ref2.cA;
      nBack = W.nappe([ref.J.branche, cA.p2].concat(cA.pts.slice().reverse().slice(1), [ref2.ad2.bout, A.av.sortie]), PB.ri, { vitesse: 3, chainer: false });
    }
    var sealAv = W.eauSiphon(A.av.siphon, {});
    /* air et chemins */
    var pRoof = W.chemin([[0, TOIT + SORTIE_H + .4], [0, EV.l.y - 2]]);
    /* étiquettes de valeurs (une par sujet ; tags filtrés par étape) */
    var L = {
      debit: R.etiquette('', [0, 0], { classe: 'val', tag: 'debit' }),
      vit: R.etiquette('', [1.6, 12], { classe: 'val', tag: 'vit' }),
      air: R.etiquette("L'air entre par le toit", [2.2, TOIT + 5.6], { classe: 'val', tag: 'air', visible: function () { return etat.airOn; } }),
      gAv: R.etiquette('Garde 50 mm', [XA - .9, (A.av.siphon.dipY + A.av.siphon.weirY) / 2 - .6], { classe: 'val r ok', tag: 'gAv' })
    };
    R.diametre('3"', [1.3, 14]); R.diametre('3"', [12, YCW + 1.4]); R.diametre('1-1/2"', [G.k.x + 2, G.k.y + .9]); R.diametre('1-1/4"', [EV.k.x - 1, 16]);
    R.diametre('3" BNQ', [20, ycol(20) - 1.5]);
    [['Salle de bain (étage)', [-26, ETAGE + 15]], ['Cuisine (rez-de-chaussée)', [-26, 23.5]], ['Buanderie (sous-sol)', [-26, -4]],
      ['Colonne de chute 3"', [2.4, 4]], ['Ventilation de colonne', [2.4, ETAGE + 24]], ['Collecteur principal (PVC BNQ)', [20, YP - 3.4]], ['Évent commun (évier, bac)', [XV + 2, ETAGE - 4]],
      ["Vers l'égout de la rue", [XEND - 1, ycol(XEND) + 2.2]], ['Avaloir de sol', [XA, YSS + 2]]].forEach(function (l) { R.etiquette(l[0], l[1]); });
    /* surlignages, articles, croix */
    var S = st.S = {};
    S.coll = R.surligner([[elF.p2.x, ycol(elF.p2.x)], [XEND, ycol(XEND)]], nc ? 'mal' : 'ok',
      { tag: nc ? 'd3' : 'sColl', texte: nc ? 'Contre-pente : le tuyau remonte de ' + nf(CP * (XEND - elF.p2.x) * U_MM) + ' mm vers la rue' : 'Collecteur PVC BNQ : pente 2 % (1/4 po/pi)', posTexte: [22, YP - 4.4] });
    S.av = R.surligner([[0, YP - .9], [XJ, ycol(XJ) - .9]], 'acc', { tag: 'sAv', epaisseur: .07, texte: 'Branchement à ' + nf(XJ * U_MM / 1000, 1) + ' m du pied (1,5 m ou plus)', posTexte: [XJ - 16, YP - 6.6] });
    S.niv = R.surligner([[XL - 5.2, A.lav.debordementY], [EV.l.x - .8, A.lav.debordementY]], 'acc', { tag: 'niv', epaisseur: .07, texte: 'Niveau de débordement du lavabo', posTexte: [XL + 1, A.lav.debordementY + 1.4] });
    S.bras = R.surligner(fx.k.traceBras, nc ? 'mal' : 'ok', { tag: nc ? 'd1' : 'sBras',
      texte: nc ? 'Aucun évent : bras de 2,4 m jusqu\'à la colonne (vue raccourcie)' : 'Bras de siphon : 0,3 m jusqu\'à l\'évent', posTexte: [XK + 4, 6.2] });
    R.articleScene('2.5.4.1 1)', [-11, TOIT + 4.5], { tag: 'a1' });
    R.articleScene('2.4.8.1 1)', [10, YP - 7.5], { tag: 'a2' });
    R.articleScene('2.2.4.2 1)', [XJ + 3, YSS + 5], { tag: 'a3' });
    R.articleScene('Tableau 2.5.6.3', [XK - 9, 3.5], { tag: 'a4' });
    R.articleScene('2.2.4.3', [-6, YP + 1], { tag: 'a5', classe: 'art3d r' });
    R.articleScene('2.4.7.1 7)', [10, -16.5], { tag: 'a6' });
    R.articleScene('2.5.6.4 1)', [XL + 8, ETAGE + 22], { tag: 'a7' });
    R.articleScene('2.4.2.1 2)', [XJ - 2, YSS + 5], { tag: 'a8' });
    if (nc) {
      st.X = { d1: R.croix([EV.k.x, 13], 1.6), d2: R.croix([XJ, ycol(XJ) + 2.6], 1.6), d3: R.croix([13, ycol(13) + 2.4], 1.6) };
      Object.keys(st.X).forEach(function (k) { st.X[k].montrer(false); });
      R.etiquette('Té sanitaire couché : interdit à l\'horizontale', [XJ + 2.4, ycol(XJ) - 2.4], { classe: 'val mal', tag: 'd2' });
      L.stag = R.etiquette('', [14, YP + 2.6], { classe: 'val mal', tag: 'stag' });
    }
    L.bilan = R.etiquette(nc ? '3 défauts' : 'Toutes les gardes : 38 mm ou plus', [20, 12], { classe: nc ? 'val mal' : 'val ok', tag: 'bilan' });
    L.sortie = R.etiquette('Sortie : ' + Math.round(SORTIE_H * U_MM) + ' mm au-dessus du toit (150 mm ou plus)', [2.4, TOIT + 2.4], { classe: 'val ok', tag: 'sortie' });

    /* ---- vues (boîtes) ---- */
    R.vues({
      maison: { label: 'La maison en coupe (vue raccourcie)', boite: [-46, YP - 11, XEND + 1, TOIT + 7], marge: .02, face: true, profondeur: 0 },
      etage: { label: 'Salle de bain (étage)', boite: [-41, ETAGE - 9, 29, TOIT + 6] },
      toit: { label: 'Colonne et sortie au toit', boite: [-16, ETAGE + 12, 16, TOIT + 8] },
      wc: { label: 'Toilette et colonne', boite: [-3, ETAGE - 10, 29, ETAGE + 17] },
      lavabo: { label: 'Lavabo et évent', boite: [-2, ETAGE + 4, 15, ETAGE + 24] },
      bain: { label: 'Baignoire', boite: [-41, ETAGE - 9, 2, ETAGE + 24] },
      cuisine: { label: 'Évier de cuisine', boite: [-31, 3, 3, 25] },
      coupeEv: { label: "Siphon de l'évier (en coupe, de face)", boite: [XK - 3.2, 6.4, XK + 5.6, 13.8], face: true, profondeur: 0, marge: .22 },
      buanderie: { label: 'Buanderie (sous-sol)', boite: [-22, YSS - 2, 4, 1] },
      pied: { label: 'Pied de colonne', boite: [-10, YP - 8, 16, -10] },
      sousSol: { label: 'Sous-sol et collecteur', boite: [-22, YP - 6, XEND + 1, 1] },
      collecteur: { label: 'Collecteur sous la dalle', boite: [-3, YP - 8, XEND + 1, YSS + 6] },
      avaloir: { label: "Branchement de l'avaloir", boite: [XA - 5, YP - 6, XJ + 12, YSS + 6] }
    });
    R.ombres(4, 14, 62);

    /* ---- animation (chaque image) ---- */
    function animer(dt, Qwc) {
      var E = W.emettre, Qcol = 0, enChute = false, Qsrc = Qwc;
      Object.keys(fx).forEach(function (k) { Qsrc += fx[k].m.qIn; });
      etat.qMem = Math.max(Qsrc, (etat.qMem || 0) * Math.exp(-dt / 6)); etat.qWc = Math.max(Qwc, (etat.qWc || 0) * Math.exp(-dt / 4));
      Object.keys(fx).forEach(function (k) {
        var o = fx[k], m = o.m, coule = m.qIn > .004;
        if (o.cuve) o.cuve.maj(m.basinL / o.V); else o.vasque.maj(m.basinL / o.V, m.vortex || 0);
        // vitesses et remplissages RÉELS (PHYSIQUE_VISUELLE §0, §2.2–2.6)
        var plein = m.aboutPlein !== undefined ? m.aboutPlein : m.qIn > .5;
        o.nAbout.couler(coule, dt, PH.vitesseVisuelle(plein ? (m.vitesseAboutMs || 1.2) : PH.vitesseChute(.3)));
        o.nAbout.maj(function (s) { return o.nAbout.dans(s) ? (plein ? 1 : .5) : 0; }, dt, { film: .05 + .10 * Math.min(1, m.qIn / .5) });
        var fr = m.remplissageBras !== undefined ? m.remplissageBras : (coule ? PH.ecoulementPente({ dn: '1-1/2', pente: SL, debitLs: m.qIn }).remplissage : 0);
        var s0 = .35 / o.Lb, len = (o.sV - s0) * m.phi, a0 = m.releasing ? o.sV - len : s0, a1 = a0 + len, vB = m.vitesseBrasMs > 0 ? m.vitesseBrasMs : .6;
        var passe = coule && !(m.hOut < m.W - 1.5);   // 9 déc. : siphon pas plein → le filet remplit le U, rien ne passe dans le bras
        o.nBras.couler(passe || m.phi > .02, dt, PH.vitesseVisuelle(m.phi > .02 ? PH.K.FRONT_SPEED_MS : vB));
        o.nBras.maj(function (s) { if (m.phi > .02 && s >= a0 && s <= a1) return 1; return o.nBras.dans(s) ? Math.max(.03, fr) : 0; }, dt, { vit: PH.vitesseVisuelle(vB) });
        var livre = (passe || m.phi > .02) && o.nBras.fenetre().b > .98, fcB = PH.filmColonne({ dn: '3', debitLs: Math.max(.1, m.qIn) });
        o.nChute.couler(livre, dt, PH.vitesseVisuelle(fcB.vitesseTerminaleMs));
        o.nChute.maj(function (s) { return o.nChute.dans(s) ? Math.max(.05, fr) : 0; }, dt, { film: fcB.epaisseurSurRayon * 1.5 });
        if (livre && o.nChute.fenetre().b > .98) { Qcol += m.qIn; enChute = true; }
        if (o.pAir && (m.phi > .05 || (coule && m.qIn > .2) || etat.airDemo)) E(fl.airV, 'v' + o.sg + o.Lb.toFixed(1), etat.airDemo ? 10 : 15, dt, o.pAir, PH.vitesseVisuelle(PH.airEvent({ debitEauLs: Math.max(.3, m.qIn) }).vitesseMs), .25);
        if (m.airFlow > 0) E(fl.bulle, 'b' + o.Lb.toFixed(1), 6 + 6 * Math.min(1, m.airFlow / 40), dt, o.pBub, PH.vitesseVisuelle(.3), .1);
        o.seal.maj(m.hIn, m.hOut);
        var g = Math.round(m.seal());
        if (g !== o.gDer) { o.gDer = g; o.lg.setTexte('Garde ' + g + ' mm'); var c2 = 'lab val ' + (o.sg > 0 ? 'r ' : '') + (g >= 38 ? 'ok' : g >= 25 ? '' : 'mal'); if (o.lg.e.className !== c2) o.lg.e.className = c2; }
      });
      var eW = PH.ecoulementPente({ dn: '3', pente: SL, debitLs: Math.max(.3, etat.qWc) }), fcW = PH.filmColonne({ dn: '3', debitLs: Math.max(.3, etat.qWc) });
      nWc1.couler(Qwc > .05, dt, PH.vitesseVisuelle(eW.vitesseMs));
      var fw = etat.qWc > .05 ? Math.max(.15, PH.ecoulementPente({ dn: '3', pente: SL, debitLs: etat.qWc }).remplissage) : 0;
      nWc1.maj(function (s) { return nWc1.dans(s) ? fw : 0; }, dt);
      var livreW = Qwc > .05 && nWc1.fenetre().b > .98;
      nWc2.couler(livreW, dt, PH.vitesseVisuelle(fcW.vitesseTerminaleMs)); nWc2.maj(function (s) { return nWc2.dans(s) ? .3 : 0; }, dt, { film: fcW.epaisseurSurRayon * 1.5 });
      if (livreW && nWc2.fenetre().b > .98) { Qcol += Qwc; enChute = true; }
      etat.Qcol = Qcol;
      var pied = MG.profilPied(PH, { debitLs: Math.max(Qcol, etat.qMem, .3), coude: 'grand', sPied: sPiedCol, longueur: cSCol.L, ri: P3.ri });
      nCol.couler(enChute && Qcol > .05, dt, PH.vitesseVisuelle(pied.rs.vitesseNormaleMs));
      var qv = Math.max(Qcol, etat.qMem), fc = qv > .05 ? Math.max(.12, PH.ecoulementPente({ dn: '3', pente: SL, debitLs: qv }).remplissage) : .12;
      var mouille = function (s) { return nCol.dans(s) && nCol.fenetre().b > s; };
      nCol.maj(function (s) { return nCol.dans(s) ? (nc ? fc : (s > sPiedCol ? Math.max(fc, pied.f(s)) : fc)) : 0; }, dt, { vit: function (s) { return pied.vit(s); } });
      if (nc) {
        if (mouille(.9)) etat.stag = Math.min(1, etat.stag + dt / 3.5);
        nStag.couler(etat.stag > 0, dt); nStag.maj(function (s) { return nStag.dans(s) ? nStag.prof(s) * etat.stag : 0; }, dt, { calme: true });
        /* 9 déc. : le refoulement suit le débit qui passe au té (0 sous 0,25 L/s, plein à 0,6 L/s). Avant : tout ou rien avec
           une mémoire de 6 s : l'eau restait à 62 % dans la branche alors qu'il ne passait plus qu'un filet. */
        var auJ = mouille(sAuJ() + .02) && etat.qMem > .25, cibleB = auJ ? Math.min(1, (Math.max(Qcol, etat.qMem) - .2) / .4) : 0;
        etat.back = etat.back < cibleB ? Math.min(cibleB, etat.back + dt / 1.5) : Math.max(cibleB, etat.back - dt / 1.5);
        if (etat.back > .5 && !etat.backPart) { etat.backPart = true; st.m.av.start('back'); }
        if (etat.back < .05) etat.backPart = false;
        // l'eau monte dans la branche en proportion du refoulement, puis REDESCEND (avant : la queue de la nappe continuait de monter vers l'avaloir)
        nBack.maj(function (s) { return etat.back > .04 && s <= etat.back ? .3 + .32 * etat.back : 0; }, dt);
      }
      sealAv.maj(st.m.av.hIn, st.m.av.hOut);
      var ga = Math.round(st.m.av.seal()); L.gAv.setTexte('Garde ' + ga + ' mm');
      var air = nCol.fenetre().b > 0 || Qwc > .05 || etat.airDemo || Object.keys(fx).some(function (k) { return fx[k].m.qIn > .05; });
      if (air) E(fl.air, 'roof', etat.airDemo ? 16 : 10, dt, pRoof, PH.vitesseVisuelle(.9), .7);
      etat.airOn = air;
    }
    return { animer: animer, etat: etat, fx: fx, L: L, volStag: nc ? volumeStagnant(x0Col, xEndCol, PB.ri) : 0 };
  }

  /* ---------- Narration ---------- */
  function cam(ctx, nom) { if (ctx.R && !ctx.R.utilisateurABouge) ctx.R.goView(nom); }
  function poserDebit(ctx, p) { var M = ctx.state.M; if (M) { M.L.debit.setPos(p); } }

  Plomb3D.register({
    id: 's17', livre: 'C7',
    titre: "Maison complète : le réseau d'évacuation et de ventilation",
    article: {
      no: '2.4.8.1 1), 2.2.4.2 1), 2.5.6.3 4)',
      court: 'Pente 1/50, pas de té sanitaire couché, bras de siphon de 1,8 m au plus (1-1/2)',
      texte: "Tuyaux d'évacuation de 3 po ou moins : pente d'au moins 1/50 (2.4.8.1 1)). Pas de té sanitaire dans un tuyau horizontal, même avec une petite pente (2.2.4.2 1)). " +
        "Bras de siphon en 1-1/2 : 1,8 m au plus jusqu'à l'évent (2.5.6.3 4), tableau 2.5.6.3). Aussi : tuyau de ventilation de colonne au toit (2.5.4.1 1)), évent plus haut que le niveau de débordement (2.5.6.4 1)), " +
        "coude à grand rayon au pied (2.2.4.3), regard de nettoyage (2.4.7.1 7)), branchement à 1,5 m ou plus du pied (2.4.2.1 2)), garde d'eau de 38 mm ou plus (2.2.3.1 1)a)).",
      aConfirmer: "L'article général qui exige la ventilation de chaque siphon n'a pas été relevé : article à confirmer."
    },
    montages: { conforme: 'Conforme', nonConforme: 'Non conforme' },
    montageInitial: 'conforme',

    build: function (ctx) {
      var st = ctx.state, nc = ctx.montage === 'nonConforme';
      st.m = modeles(nc); st.wcT = -1;
      /* 9 déc. : les appareils qu'on va vider sont pleins (bonde fermée) dès le départ. Avant, la cuve passait de vide à pleine
         d'un coup au début de l'étape où on la vide. */
      (nc ? ['bain', 'ev'] : ['lav', 'bain', 'ev', 'bac']).forEach(function (k) { st.m[k].vasquePleine(); });
      if (!ctx.R) return;
      st.M = maison(ctx, st, nc);
    },
    step: function (dt, ctx) {
      var st = ctx.state, m = st.m;
      Object.keys(m).forEach(function (k) { m[k].advance(dt); });
      if (st.wcT >= 0) st.wcT += dt;
      var Qwc = debitChasse(st.wcT);
      if (st.M) st.M.animer(dt, Qwc);
      ctx.ui.alerte(m.ev.gasOpen() ? "Gaz d'égout dans la pièce!" : null);
      if (st.M && st.actif) {
        var q = st.actif === 'wc' ? Qwc : m[st.actif].qIn;
        st.M.L.debit.setTexte(st.actif === 'wc' ? 'Chasse : 6 L, ' + nf(q, 1) + ' L/s (estimation)' : 'Débit ' + nf(q, 2) + ' L/s');
      }
    },
    etapes: function (ctx) {
      var st = ctx.state, m = st.m, nc = ctx.montage === 'nonConforme', M = st.M;
      var g = function (k) { return Math.round(m[k].restSeal()); };
      var vT = PH.colonne({ ventilee: true, debitLs: 1.5 }).vitesseTerminaleMs, eC = PH.ecoulementPente({ dn: '3', pente: SL, debitLs: 1.5 });
      var pied = PH.piedColonne({ coude: 'grand', debitLs: 1.5 });
      var montrerX = function (k) { if (st.X) st.X[k].montrer(true); };
      var chasse = function (c) { st.wcT = 0; st.actif = 'wc'; poserDebit(c, [XW + 6.5, ETAGE + 9]); if (M) M.L.vit.setTexte('Colonne : environ ' + nf(vT, 1) + ' m/s (estimation)'); m.ev.start('up'); };
      var vider = function (k, p) { return function (c) { m[k].vasquePleine(); m[k].start('sink'); st.actif = k; poserDebit(c, p); }; };
      var suivre = function (plan) { var fait = {}; return function (dt, c, t) { plan.forEach(function (q) { if (t >= q[0] && !fait[q[0]]) { fait[q[0]] = true; cam(c, q[1]); } }); }; };
      var fin = function (k) { return function () { return m[k].qIn < .06; }; };
      var piecesEt = { camera: 'maison', duree: 10, etiquettes: ['noms'],
        legende: nc ? "Même maison, mais trois erreurs de chantier se cachent dans le réseau. Suis l'eau : elle va les révéler une à une."
          : "Maison à étage avec sous-sol, en coupe. Chaque appareil se vide dans la colonne de chute 3 po, puis dans le collecteur, jusqu'à la rue." };
      var toilette = { camera: 'wc', duree: 13, ralenti: .5, etiquettes: ['debit', 'vit'], debut: chasse, step: suivre([[3.5, 'maison'], [9, 'sousSol']]),
        legende: "On tire la chasse de la toilette. L'eau suit le branchement 3 po, descend la colonne collée à la paroi et file vers la rue." };
      if (!nc) return [
        piecesEt,
        toilette,
        { camera: 'lavabo', duree: 12, ralenti: .6, etiquettes: ['gl', 'debit'], debut: vider('lav', [XL + 5.5, ETAGE + 19]), step: suivre([[6, 'etage']]),
          legende: "On vide le lavabo. L'eau passe le siphon, le court bras de siphon, puis entre dans la colonne. L'évent laisse entrer l'air derrière elle." },
        { camera: 'bain', duree: 13, etiquettes: ['gb', 'debit'], attendre: fin('bain'), debut: vider('bain', [XB - 8, ETAGE + 12]), step: suivre([[8, 'maison']]),
          legende: "On vide la baignoire (environ 12 L, estimation). Le siphon est sous le plancher; son évent monte jusqu'à la colonne." },
        { camera: 'cuisine', duree: 12, etiquettes: ['gk', 'sBras'], debut: vider('ev', [XK - 8, 21]), step: suivre([[7, 'maison']]),
          legende: "Au rez-de-chaussée, l'évier double se vide. Le bras de siphon mesure 0,3 m jusqu'à l'évent : moins que 1,8 m (tableau 2.5.6.3)." },
        { camera: 'buanderie', duree: 12, etiquettes: ['gc', 'debit'], debut: vider('bac', [XBAC + 8, YSS + 17]), step: suivre([[6, 'sousSol']]),
          legende: "Au sous-sol, le bac à laver se vide dans la colonne, juste au-dessus du pied. Toute l'eau de la maison finit au même endroit." },
        { camera: 'toit', duree: 10, etiquettes: ['air', 'a1'], debut: function () { if (M) M.etat.airDemo = true; },
          legende: "L'air entre par la sortie au toit : la colonne se termine par un tuyau de ventilation de colonne (2.5.4.1 1))." },
        { camera: 'etage', duree: 10, etiquettes: ['niv', 'a7'],
          legende: "L'air descend et entre dans chaque évent. Chaque évent monte plus haut que le niveau de débordement de son appareil avant de rejoindre la colonne (2.5.6.4 1))." },
        { camera: 'pied', duree: 10, etiquettes: ['a5', 'a6'], debut: function () { if (M) M.etat.airDemo = false; },
          legende: "Au pied de la colonne : un « Y » avec regard de nettoyage (2.4.7.1 7)), puis un coude 90° à grand rayon sous la dalle (2.2.4.3)." },
        { camera: 'collecteur', duree: 11, etiquettes: ['sColl', 'vit'], debut: function (c) { chasse(c); if (M) M.L.vit.setPos([24, YP - 1.6]); if (M) M.L.vit.setTexte('Collecteur : environ ' + nf(eC.vitesseMs, 1) + ' m/s (estimation)'); },
          legende: "Un adaptateur relie l'ABS au PVC BNQ. Puis le collecteur principal descend avec une pente de 2 % (2.4.8.1 1)). L'eau file et emporte les déchets vers la rue." },
        { camera: 'avaloir', duree: 10, etiquettes: ['sAv', 'a8'],
          legende: "L'avaloir se branche par un « Y » et un coude 45°, à 1,9 m du pied (1,5 m ou plus, 2.4.2.1 2)). Il est loin de la poussée du pied (environ " + pied.piedMm + " mm d'eau, estimation)." },
        { camera: 'maison', duree: 10, etiquettes: ['bilan'],
          legende: function () { var mn = Math.min(g('ev'), g('lav'), g('bain'), g('bac')); return 'Bilan : garde la plus basse ' + mn + ' mm, ' + MG.verdictGarde(mn) + ". L'air circule, l'eau file vers la rue : réseau conforme."; } }
      ];
      var vol = M ? M.volStag : 0;
      return [
        piecesEt,
        Object.assign({}, toilette, { step: suivre([[3.5, 'maison'], [8.5, 'collecteur']]), legende: "On tire la chasse de la toilette, à l'étage. L'eau descend la colonne… et arrive dans le collecteur, sous la dalle." }),
        { camera: 'collecteur', duree: 11, etiquettes: ['d3', 'a2', 'croix'], debut: function () { montrerX('d3'); },
          legende: "Défaut 1 sur 3 : le collecteur remonte vers la rue (contre-pente). L'eau ne sort pas au complet. Il faut une pente d'au moins 1/50 (2.4.8.1 1))." },
        { camera: 'collecteur', duree: 9, etiquettes: ['stag', 'croix'], debut: function () { if (M) M.L.stag.setTexte('Eau immobile : environ ' + nf(vol, 1) + ' L (calcul)'); },
          legende: "L'eau reste dans le collecteur entre les chasses. Les déchets s'y déposent : odeurs, puis bouchon sous la dalle." },
        { camera: 'bain', duree: 8, etiquettes: ['gb', 'croix'], debut: vider('bain', [XB - 8, ETAGE + 12]), step: suivre([[4.5, 'maison']]),
          legende: "On vide la baignoire (environ 12 L, estimation). Suis l'eau jusqu'au sous-sol." },
        { camera: 'avaloir', duree: 11, ralenti: .5, etiquettes: ['d2', 'a3', 'croix'], debut: function () { montrerX('d2'); },
          legende: "Défaut 2 sur 3 : l'avaloir se branche par un té sanitaire couché. C'est interdit dans un tuyau horizontal (2.2.4.2 1))." },
        { camera: 'avaloir', duree: 10, etiquettes: ['gAv', 'croix'], attendre: fin('bain'),
          legende: "L'eau du collecteur frappe le té et remonte dans la branche de l'avaloir. Les débris s'y déposent et la bouchent. Il faut un « Y » et un coude 45°." },
        { camera: 'cuisine', duree: 10, etiquettes: ['d1', 'a4', 'croix'], debut: function () { montrerX('d1'); },
          legende: "Défaut 3 sur 3 : l'évier n'a pas d'évent. Tout le tuyau jusqu'à la colonne compte donc comme bras de siphon : 2,4 m, plus que 1,8 m (tableau 2.5.6.3)." },
        { camera: 'cuisine', duree: 9, etiquettes: ['gk', 'debit', 'croix'], debut: vider('ev', [XK - 8, 21]), attendre: function () { return m.ev.qIn < .45; },
          legende: "On vide l'évier. L'eau remplit tout le long tuyau et descend d'un bloc, comme un piston. Derrière elle, ça aspire." },
        { camera: 'coupeEv', duree: 9, ralenti: .35, etiquettes: ['gk'], debut: function () { st.tR = -1; }, attendre: function () { return st.tR > 4 || !m.ev.busy(); },
          legende: "Tant que l'évier envoie de l'eau, le siphon reste plein. À la fin, le tuyau se met à aspirer l'eau du siphon.",
          step: function (dt, c) { if (m.ev.stats.rupture && st.tR < 0) { st.tR = 0; c.ui.legende("Gloup! Le tuyau aspire fort (" + Math.round(-m.ev.stats.pMinDisp) + " mm d'eau). L'air de la pièce traverse le siphon en bulles et emporte de l'eau."); } else if (st.tR >= 0) st.tR += dt; } },
        { camera: 'coupeEv', duree: 7, etiquettes: ['gk'], attendre: function () { return !m.ev.busy(); },
          legende: "La fin de la vidange retombe dans le siphon, puis l'eau se calme.",
          step: function (dt, c) { if (!m.ev.busy() && !st.dit) { st.dit = true; c.ui.legende(MG.phraseGarde(g('ev')) + ". Il faut un évent près du siphon."); } } },
        { camera: 'maison', duree: 11, etiquettes: ['croix', 'bilan'],
          legende: "3 défauts : contre-pente (2.4.8.1 1)), té sanitaire couché (2.2.4.2 1)), évier sans évent (tableau 2.5.6.3). Voir « Conforme »." }
      ];
    }
  });
})();
