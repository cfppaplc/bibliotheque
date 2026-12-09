/* s16 — Bâtiment de 3 étages : colonne de chute et colonne de ventilation (livre C8).
   Petit immeuble en coupe : sous-sol + rez-de-chaussée + 2e + 3e étage (hauteurs RACCOURCIES dans la vue), une salle de bain
   par étage (toilette, receveur de douche, lavabo) qui se branche par un branchement 3" (Y + coude 45°) à une colonne de chute
   ABS 3". Pied de colonne sous la dalle : regard de nettoyage (Y), coude 90° grand rayon, collecteur PVC BNQ.
   Conforme : chaque lavabo a un évent 2" (ventilation humide de la toilette et de la douche de la même salle de bain), qui
   monte au-dessus du niveau de débordement (2.5.6.4 1)) et rejoint une COLONNE DE VENTILATION 2" parallèle ; celle-ci est
   raccordée en bas à la colonne de chute juste sous le branchement le plus bas (2.5.4.2 3)) et en haut au tuyau de
   ventilation de colonne, sous le toit, au-dessus de l'appareil le plus haut. Sortie au toit avec solin.
   Non conforme : seulement le tuyau de ventilation de colonne au toit (2.5.4.1 1) respecté) ; aucun évent : les siphons des
   salles de bain ne sont protégés par aucun tuyau de ventilation (2.5.1.1 1)).
   CODE (CNP 2020, texte anglais vérifié) : la colonne de ventilation n'est OBLIGATOIRE qu'au-delà de 4 étages (2.5.4.2 1)) et
   l'évent de décharge (« yoke vent ») qu'au-delà de 11 étages (2.5.4.3 1)) : ni l'un ni l'autre n'est exigé ici, et la
   situation le dit. Le défaut montré est donc l'absence de ventilation des siphons (2.5.1.1 1)).
   PHYSIQUE [E] : deux chasses simultanées (3e et 2e, 2,2 L/s chacune). physics.colonne → pression au branchement ;
   physics.piedColonne → surpression au pied ; physics.createModel → siphons des lavabos du RDC et du 2e (garde 50 mm).
   Non conforme : kInd = kBack = 1 (aucun évent). Conforme : évent près du siphon ('on', ×0,1) et colonne ventilée. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics;
  var SL = .0208, Q = 2.2;
  var B = -30;                                                    // tout l'immeuble est descendu de 30 u (bornes de caméra du noyau : voir vueIso)
  var FL = [B + 17, B + 41, B + 65], T = B + 91, X0 = -6, X1 = 52;                 // planchers RDC, 2e, 3e ; toit ; largeur des planchers
  var XT = 9, XD = 23.5, XL = 37.5, XV = 44, XVS = 48.5;                // toilette, douche, lavabo, descente du lavabo, colonne de ventilation
  var YVB = B + 4.15, YREG = B + 1.0, YFOOT = B - 5.6, YH = FL[2] + 19.4;       // Y de la colonne de ventilation (pied), Y du regard, coude du pied, collecteur d'air sous le toit
  var NIV = ['Rez-de-chaussée', '2e étage', '3e étage'];
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  var p4 = function (p) { return [r4(p[0]), r4(p[1])]; };
  var nf = function (v, d) { return v.toLocaleString('fr-CA', { maximumFractionDigits: d || 0 }); };
  var norm = function (v) { var l = Math.hypot(v[0], v[1]); return [v[0] / l, v[1] / l]; };
  var AXE = norm([1, SL]), COTE = norm([-SL, 1]), W45 = norm([AXE[0] + COTE[0], AXE[1] + COTE[1]]);

  /* Vue ISO d'une boîte, calculée ici : le noyau borne la cible de caméra (render.js, BORNES : x −25…45, y −16…46, z ±20).
     Pour une vue plus haute ou plus basse, la cible est glissée LE LONG de l'axe de visée (même image, ortho) jusque dans les
     bornes, grâce à z. Même formule de zoom que R.vues({boite}). Calculée au build (taille de la vue à ce moment). Voir COORD.md. */
  function vueIso(R, label, b, marge) {
    var I = R.ISO ? [R.ISO.x, R.ISO.y, R.ISO.z] : norm3([1, .82, 1.25]), xA = norm3([I[2], 0, -I[0]]), yA = [I[1] * xA[2] - I[2] * xA[1], I[2] * xA[0] - I[0] * xA[2], I[0] * xA[1] - I[1] * xA[0]];
    var c = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0], mx = 0, my = 0;
    [b[0], b[2]].forEach(function (x) { [b[1], b[3]].forEach(function (y) { [-2, 2].forEach(function (z) {
      var d = [x - c[0], y - c[1], z]; mx = Math.max(mx, Math.abs(d[0] * xA[0] + d[1] * xA[1] + d[2] * xA[2])); my = Math.max(my, Math.abs(d[0] * yA[0] + d[1] * yA[1] + d[2] * yA[2]));
    }); }); });
    var el = R.renderer && R.renderer.domElement, fig = el && el.parentNode, W = (fig && fig.clientWidth) || 800, H = (fig && fig.clientHeight) || 600;
    var FH = R.cam && R.cam.top ? 2 * R.cam.top : 58, m = 1 + marge, z = Math.min(FH * (W / Math.max(1, H)) / (2 * mx * m), FH / (2 * my * m));
    z = Math.max(.35, Math.min(12, z));
    var lam = c[1] > 45.5 ? (45.5 - c[1]) / I[1] : c[1] < -15.5 ? (-15.5 - c[1]) / I[1] : 0;
    return { label: label, cible: [c[0] + lam * I[0], c[1] + lam * I[1], lam * I[2]], zoom: z };
  }
  function norm3(v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; }

  /* ---------- Physique [E] ---------- */
  function physique(montage) {
    var nc = montage === 'nonConforme';
    var c1 = PH.colonne({ ventilee: !nc, debitLs: Q, decharges: 2 }), c2 = PH.colonne({ ventilee: !nc, debitLs: Q, decharges: 1 });
    var pied = PH.piedColonne({ debitLs: 2 * Q, coude: 'grand' });
    var ev = nc ? { L_M: .3, dropMm: 0, kInd: 1, kBack: 1 } : 'on';
    return {
      c1: c1, c2: c2, pied: pied, vt: PH.vitesseTerminale(2 * Q),
      m: [PH.createModel({ event: ev, induitMm: -c1.depressionMm, contrePressionMm: pied.piedMm }),
        PH.createModel({ event: ev, induitMm: -c2.depressionMm, contrePressionMm: 0 })]
    };
  }

  /* ---------- Géométrie : Y sur le branchement + coude 45° (tout en nombres, pour les données JSON) ---------- */
  function yBr(k, x) { return FL[k] - 6.8 + SL * (x - 1.025); }                      // axe du branchement 3" de l'étage k (pente 1/50)
  function joindre(k, c) {                                                            // centre du Y tel que sa branche (45°) passe par c
    var kk = (c[1] - yBr(k, c[0])) / (W45[1] - SL * W45[0]);
    return [c[0] - kk * W45[0], c[1] - kk * W45[1]];
  }

  /* ---------- Réseau en DONNÉES (JSON pur) ---------- */
  function donnees(G, ventile) {
    var p = [], NC = 'Tuyau ABS 3" — colonne de chute', NV = 'Tuyau ABS 2" — colonne de ventilation', dnV = ventile ? '2' : '1-1/2';
    p.push({ type: 'sol', y: B - 9.5 });
    /* pied de colonne : coude grand rayon sous la dalle, Y + regard de nettoyage, collecteur PVC BNQ */
    p.push({ id: 'pied', type: 'coude', centre: [0, YFOOT], de: [0, -1], vers: [1, -SL], dn: '3', rayon: 'grand' },
      { id: 'ad', type: 'adaptateurBNQ', en: 'pied.p2', dir: [1, -SL] },
      { type: 'tuyau', de: 'ad.bout', a: { depuis: 'pied.p2', dir: [1, -SL], jusquaX: X1 + 7 }, dn: 'bnq3', role: "collecteur principal sous la dalle (pente 2 %, vers l'égout)", bout: true },
      { id: 'reg', type: 'y', centre: [0, YREG], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '3', nom: '« Y » ABS 3" CF (regard de nettoyage au pied de la colonne)' },
      { type: 'regardDansBranche', te: 'reg', dn: '3' },
      { type: 'tuyau', de: 'pied.p1', a: 'reg.bas', dn: '3', nom: NC });
    var bas = 'reg.haut';
    if (ventile) {
      p.push({ id: 'yv', type: 'y', centre: [0, YVB], axe: [0, 1], cote: [1, 0], dn: '3', dnb: '2', nom: '« Y » ABS 3" x 3" x 2" CF (pied de la colonne de ventilation)' },
        { type: 'tuyau', de: bas, a: 'yv.bas', dn: '3', nom: NC });
      bas = 'yv.haut';
    }
    for (var k = 0; k < 3; k++) {
      var F = FL[k], s = 'e' + k, g = G.etages[k];
      p.push({ id: s + 'col', type: 'teSanitaire', centre: [0, r4(yBr(k, 1.025))], axe: [0, 1], cote: [1, 0], dn: '3', dnb: '3', sweep: .9, nom: 'Té sanitaire ABS 3" CF (branchement du ' + NIV[k].toLowerCase() + ')' },
        { type: 'tuyau', de: bas, a: s + 'col.bas', dn: '3', nom: NC },
        { type: 'brideColonne', x: 0, y: F, dn: '3' });
      bas = s + 'col.haut';
      /* toilette : descente 3", coude 45°, Y 3" sur le branchement */
      p.push({ id: s + 'cT', type: 'coude', centre: p4(g.cT), de: [0, -1], vers: [-W45[0], -W45[1]], dn: '3', rayon: '1/8' },
        { type: 'tuyau', de: [XT, F - 1.2], a: s + 'cT.p1', dn: '3', nom: 'Tuyau ABS 3" — descente de la toilette' },
        { id: s + 'yT', type: 'y', centre: p4(g.yT), axe: AXE, cote: COTE, dn: '3', dnb: '3' },
        { type: 'tuyau', de: s + 'cT.p2', a: s + 'yT.branche', dn: '3' },
        /* douche : bras 2", coude 45°, Y 3" x 3" x 2" */
        { id: s + 'cD', type: 'coude', centre: p4(g.cD), de: [-1, -SL], vers: [-W45[0], -W45[1]], dn: '2', rayon: '1/8' },
        { type: 'tuyau', de: p4(g.sD), a: s + 'cD.p1', dn: '2', nom: 'Tuyau ABS 2" — bras de siphon de la douche' },
        { id: s + 'yD', type: 'y', centre: p4(g.yD), axe: AXE, cote: COTE, dn: '3', dnb: '2' },
        { type: 'tuyau', de: s + 'cD.p2', a: s + 'yD.branche', dn: '2' },
        /* lavabo : bras 1-1/2", raccord sur la descente (té sanitaire si ventilé, sinon coude), coude 45°, Y */
        { id: s + 'sL', type: 'siphonP', entree: [XL, F + 10], dn: '1-1/2', gardeMm: 50 },
        { id: s + 'cL', type: 'coude', centre: p4(g.cL), de: [0, -1], vers: [-W45[0], -W45[1]], dn: dnV, rayon: '1/8' },
        { id: s + 'yL', type: 'y', centre: p4(g.yL), axe: AXE, cote: COTE, dn: '3', dnb: dnV },
        { type: 'tuyau', de: s + 'cL.p2', a: s + 'yL.branche', dn: dnV },
        /* branchement 3" : té sanitaire de la colonne → Y toilette → Y douche → Y lavabo → bouchon de nettoyage */
        { type: 'tuyau', de: s + 'col.branche', a: s + 'yT.bas', dn: '3', nom: 'Tuyau ABS 3" — branchement du ' + NIV[k].toLowerCase() + ' (pente 1/50)' },
        { type: 'tuyau', de: s + 'yT.haut', a: s + 'yD.bas', dn: '3', nom: 'Tuyau ABS 3" — branchement du ' + NIV[k].toLowerCase() + ' (pente 1/50)' },
        { type: 'tuyau', de: s + 'yD.haut', a: s + 'yL.bas', dn: '3', nom: 'Tuyau ABS 3" — branchement du ' + NIV[k].toLowerCase() + ' (pente 1/50)' },
        { type: 'tuyau', de: s + 'yL.haut', a: { depuis: s + 'yL.haut', dir: AXE, longueur: 1.1 }, dn: '3' },
        { type: 'bouchon', en: { depuis: s + 'yL.haut', dir: AXE, longueur: 1.1 }, dir: AXE, dn: '3', nom: 'Bouchon de nettoyage ABS 3" (tête du branchement)' },
        { type: 'crochet', en: [12.5, r4(yBr(k, 12.5))], dn: '3', yAppui: F - 1.35 },
        { type: 'crochet', en: [32, r4(yBr(k, 32))], dn: '3', yAppui: F - 1.35 });
      if (ventile) {
        var yv = F + 17, yt = r4(yv + SL * (XVS - .744 - XV));
        p.push({ id: s + 'tL', type: 'teSanitaire', centre: [XV, r4(g.armY(XV - 1.074))], axe: [0, 1], cote: [-1, 0], dn: '2', dnb: '1-1/2', sweep: .9, nom: 'Té sanitaire ABS 2" x 2" x 1-1/2" CF (lavabo : vidange en bas, évent en haut)' },
          { type: 'tuyau', de: s + 'sL.sortie', a: s + 'tL.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — bras de siphon du lavabo (pente 2 %)' },
          { type: 'tuyau', de: s + 'tL.bas', a: s + 'cL.p1', dn: '2', nom: 'Tuyau ABS 2" — descente du lavabo (ventilation humide de la salle de bain)' },
          { id: s + 'cV', type: 'coude', centre: [XV, yv], de: [0, 1], vers: AXE, dn: '2', rayon: 'court', nom: 'Coude 90° ABS 2" CF (évent)' },
          { type: 'tuyau', de: s + 'tL.haut', a: s + 'cV.p1', dn: '2', nom: "Tuyau ABS 2\" — évent du lavabo (monte au-dessus du niveau de débordement)" },
          { id: s + 'tV', type: 'te', centre: [XVS, yt], axe: [0, 1], cote: [-1, 0], dn: '2', dnb: '2', nom: 'Té ABS 2" CF (évent du ' + NIV[k].toLowerCase() + ' sur la colonne de ventilation)' },
          { type: 'tuyau', de: s + 'cV.p2', a: s + 'tV.branche', dn: '2', nom: "Tuyau ABS 2\" — évent vers la colonne de ventilation" },
          { type: 'brideColonne', x: XVS, y: F, dn: '2' });
      } else {
        p.push({ id: s + 'cA', type: 'coude', centre: [XV, r4(g.armY(XV))], de: AXE.map(function (v, i) { return i ? -v : v; }), vers: [0, -1], dn: '1-1/2', rayon: 'court', nom: 'Coude 90° court ABS 1-1/2" CF (aucun évent)' },
          { type: 'tuyau', de: s + 'sL.sortie', a: s + 'cA.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — bras de siphon du lavabo (pente 2 %)' },
          { type: 'tuyau', de: s + 'cA.p2', a: s + 'cL.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — descente du lavabo (aucun évent)' });
      }
    }
    /* colonne de ventilation : pied (Y 45° → coude 45° → horizontal → coude), 3 tés, coude du haut, collecteur d'air vers le tuyau de ventilation de colonne */
    if (ventile) {
      var yTop = r4(YH - SL * (XVS - 1.025));
      p.push({ id: 'vb1', type: 'coude', centre: p4(G.cvb), de: [Math.SQRT1_2, Math.SQRT1_2], vers: AXE, dn: '2', rayon: '1/8' },
        { type: 'tuyau', de: 'yv.branche', a: 'vb1.p1', dn: '2', nom: NV + ' (raccord au pied, sous le branchement le plus bas)' },
        { id: 'vb2', type: 'coude', centre: [XVS, r4(G.cvb[1] + SL * (XVS - G.cvb[0]))], de: AXE, vers: [0, 1], dn: '2', rayon: 'court', nom: 'Coude 90° ABS 2" CF (pied de la colonne de ventilation)' },
        { type: 'tuyau', de: 'vb1.p2', a: 'vb2.p1', dn: '2', nom: NV + ' (raccord au pied)' },
        { type: 'crochet', en: [26, r4(G.cvb[1] + SL * (26 - G.cvb[0]))], dn: '2', yAppui: FL[0] - 1.35 },
        { type: 'tuyau', de: 'vb2.p2', a: 'e0tV.bas', dn: '2', nom: NV },
        { type: 'tuyau', de: 'e0tV.haut', a: 'e1tV.bas', dn: '2', nom: NV },
        { type: 'tuyau', de: 'e1tV.haut', a: 'e2tV.bas', dn: '2', nom: NV },
        { id: 'vh', type: 'coude', centre: [XVS, YH], de: [0, 1], vers: [-AXE[0], -AXE[1]], dn: '2', rayon: 'court', nom: 'Coude 90° ABS 2" CF (sommet de la colonne de ventilation)' },
        { type: 'tuyau', de: 'e2tV.haut', a: 'vh.p1', dn: '2', nom: NV },
        { id: 'th', type: 'te', centre: [0, yTop], axe: [0, 1], cote: [1, 0], dn: '3', dnb: '2', nom: 'Té ABS 3" x 3" x 2" CF (raccord du haut de la colonne de ventilation)' },
        { type: 'tuyau', de: 'vh.p2', a: 'th.branche', dn: '2', nom: NV + ' (raccord du haut, sous le toit)' },
        { type: 'crochet', en: [26, r4(yTop + SL * (26 - 1.025))], dn: '2', yAppui: T - 5.08 },
        { type: 'tuyau', de: bas, a: 'th.bas', dn: '3', nom: 'Tuyau ABS 3" — tuyau de ventilation de colonne' });
      bas = 'th.haut';
    }
    p.push({ type: 'tuyau', de: bas, a: [0, T + 4], dn: '3', role: 'tuyau de ventilation de colonne (sortie au toit)', bout: true },
      { type: 'solin', x: 0, y: T, dn: '3', collet: 2 },
      { type: 'decorToit', x0: X0 - 2, x1: X1 + 4, y: T, trous: [{ x: 0, r: G.trou3 }] },
      { type: 'decorSousSol', x0: X0 - 2, x1: X1, y: B, hauteur: r4(FL[0] - B - 1.35), trous: [{ x: 0, r: G.trou3 }] });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  /* Plancher du noyau (decorSalleBain), percé là où passent les tuyaux (outil local : le décor n'a pas encore de trous ; voir COORD.md) */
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

  /* ---------- Immeuble complet ---------- */
  function immeuble(ctx, ventile) {
    var R = ctx.R, F = ctx.F, W = ctx.water, P3 = F.spec('3'), P2 = F.spec('2'), PB = F.spec('bnq3');
    var G = { trou3: r4(P3.rh + .08), etages: [] };
    var sg = F.siphonPGeom({ entree: [XL, 10], dn: '1-1/2' }), sD = F.siphonPGeom({ entree: [XD, -1.6], dn: '2', sens: -1 });
    FL.forEach(function (Fy, k) {
      var e = {}, so = [sg.sortie.x, sg.yo + Fy];
      e.armY = function (x) { return so[1] - SL * (x - so[0]); };
      e.cT = [XT, Fy - 3.2]; e.yT = joindre(k, e.cT);
      e.sD = [sD.sortie.x, sD.yo + Fy]; e.cD = [sD.sortie.x - 2.1, sD.yo + Fy - SL * 2.1]; e.yD = joindre(k, e.cD);
      e.cL = [XV, Fy - 2.6]; e.yL = joindre(k, e.cL);
      G.etages.push(e);
    });
    G.cvb = [0, 0];
    if (ventile) {   // coude 45° au bout de la branche du Y de pied (branche à 45° vers la droite)
      var L = 2.86 * Math.max(P3.R, P2.R * 1.1), mx = Math.SQRT1_2 * L, t = 1.9;
      G.cvb = [mx + t * Math.SQRT1_2, YVB + mx + t * Math.SQRT1_2];
    }
    FL.forEach(function (Fy, k) {
      var tr = [{ x: 0, r: G.trou3 }, { x: XT, r: 1.25 }, { x: XD, r: .85 }, { x: XV, r: r4((ventile ? P2.rh : F.spec('1-1/2').rh) + .08) }];
      if (ventile) tr.push({ x: XVS, r: r4(P2.rh + .08) });
      decorTrous(ctx, { x0: X0, x1: X1, y: Fy, profondeur: 9, hauteur: 21, trous: tr, nom: 'Salle de bain du ' + NIV[k].toLowerCase() + ' : plancher de céramique et mur' });
    });
    var ref = F.reseau(donnees(G, ventile)).parId;
    var app = [];
    FL.forEach(function (Fy, k) {
      var a = F.reseau({ unite: 'u', pieces: [
        { id: 't', type: 'toilette', x: XT, y: Fy, alimentation: false, nom: 'Toilette (W.-C.) du ' + NIV[k].toLowerCase() },
        { id: 'd', type: 'receveurDouche', x: XD, y: Fy, sens: -1, nom: 'Receveur de douche du ' + NIV[k].toLowerCase() },
        { id: 'l', type: 'lavabo', x: XL, y: Fy }] }).parId;
      app.push(a);
    });
    /* ---------- Eau : chasses du 3e et du 2e ---------- */
    var foot = ref.pied, endX = X1 + 6.6, endY = foot.p2.y - SL * (endX - foot.p2.x);
    function parcours(k, jusquauPied) {
      var s = 'e' + k, F0 = FL[k], c = ref[s + 'cT'], y = ref[s + 'yT'], col = ref[s + 'col'];
      var pts = [[XT, F0 + .2], c.p1].concat(c.pts.slice(1), [y.branche], y.cl.slice(1), [y.bas, col.branche], col.cl.slice(1));
      if (jusquauPied) pts = pts.concat([[0, YREG], foot.p1], foot.pts.slice(1), [[endX, endY]]);
      else pts.push([0, col.bas.y - 1.5]);
      var rr = pts.map(function (q, i) { return jusquauPied && i === pts.length - 1 ? PB.ri : P3.ri; });
      return W.nappe(pts, rr, { vitesse: 12, pas: .3 });
    }
    var n3 = parcours(2, true), n2 = parcours(1, false);
    var seals = app.map(function (a, k) { return W.eauSiphon(ref['e' + k + 'sL']); });
    var sealsD = app.map(function (a) { return a.d.siphon ? W.eauSiphon(a.d.siphon) : null; });
    /* ---------- Air (bleu pâle : colonne de ventilation ; blanc : par le toit) et gaz ---------- */
    var fl = W.flux(), C = W.chemin, rev = function (a) { return a.slice().reverse(); };
    var pRoof = C([[0, T + 4.6], [0, FL[2] - 5]]), boucles = [], pHaut = null;
    if (ventile) {
      var yv = ref.yv, vb1 = ref.vb1, vb2 = ref.vb2;
      var monte = [[0, YVB - 1.2], yv.cl[yv.cl.length - 1]].concat(rev(yv.cl), vb1.pts, vb2.pts);
      [0, 1, 2].forEach(function (k) {
        var s = 'e' + k, tV = ref[s + 'tV'], cV = ref[s + 'cV'], tL = ref[s + 'tL'], cL = ref[s + 'cL'], yL = ref[s + 'yL'];
        boucles.push(C(monte.concat([[XVS, tV.branche.y], tV.branche], rev(cV.pts), [[XV, tL.haut.y], [XV, tL.bas.y], cL.p1], cL.pts.slice(1), [yL.branche], yL.cl.slice(1), [[XL - 6, yBr(k, XL - 6)]])));
      });
      pHaut = C([[0, T + 4.6], [0, ref.th.branche.y], ref.th.branche].concat(rev(ref.vh.pts), [[XVS, FL[2] + 8]]));
    }
    var gaz = [0, 1].map(function (k) {
      var s = 'e' + k, sip = ref[s + 'sL'], seal = seals[k], yE = sip.entreeHaut.y, yL = ref[s + 'yL'], cL = ref[s + 'cL'];
      var yP = seal.niveauFlaque !== undefined ? (seal.niveauFlaque + sip.dipY) / 2 + .02 : sip.dipY;
      var pas = sip.pts.map(function (q) { return [q.x, Math.max(q.y, yP)]; });
      var hautDesc = ventile ? [XV, ref[s + 'tL'].branche.y] : ref[s + 'cA'].p2;
      var pts = [[6, yBr(k, 6)], yL.bas, yL.cl[yL.cl.length - 1]].concat(rev(yL.cl), rev(cL.pts), [hautDesc, sip.sortie], rev(pas), [[XL, yE + 3.4], [XL, yE + 5.4], [XL - 1.6, yE + 8.6]]);
      var pBas = C([[sip.sortie.x + 1, sip.sortie.y]].concat(rev(sip.pts), [[XL, yE + 3.4], [XL, yE + 5.4], [XL - 1.6, yE + 8.6]]));
      return { p: W.particules(0x5fc22a, .6, 260), chemin: C(pts), cheminB: pBas, bulle: C([[XL, yE + 3.4], [XL, yE + .4]].concat(pas, [[sip.sortie.x + 1.2, sip.sortie.y]])), rempli: false };
    });
    var etat = { chasse: false, air: false, ouvert: [false, false] };
    function animer(st, dt) {
      var E = W.emettre;
      /* 9 déc. : vitesse réelle du film (celle de l'étiquette « Eau sur la paroi », ≈ 3 m/s) et film mince, comme s09 et s12.
         Avant : 12 u/s (0,6 m/s) : l'eau du 3e mettait 40 s à atteindre le pied, bien après les effets qu'elle cause. */
      var vF = PH.vitesseVisuelle(st.ph.vt), filmF = PH.filmColonne({ dn: '3', debitLs: 2 * Q }).epaisseurSurRayon * 1.5;
      n3.couler(etat.chasse, dt, vF); n3.maj(function (s) { return n3.dans(s) ? .42 : 0; }, dt, { film: filmF });
      n2.couler(etat.chasse, dt, vF); n2.maj(function (s) { return n2.dans(s) ? .42 : 0; }, dt, { film: filmF });
      var coule = etat.chasse || n3.dans(.98);
      etat.air = coule && ventile;
      if (coule) E(fl.air, 'roof', 12, dt, pRoof, 10, .7);
      if (etat.air) {
        boucles.forEach(function (b, k) { E(fl.airV, 'v' + k, 9, dt, b, 8, .25); });
        if (pHaut) E(fl.airV, 'vh', 7, dt, pHaut, 8, .25);
      }
      [0, 1].forEach(function (k) {
        var m = st.ph.m[k], g = gaz[k];
        seals[k].maj(m.hIn, m.hOut);
        if (m.airFlow > 0) E(fl.bulle, 'b' + k, Math.min(45, 8 + m.airFlow * .6), dt, g.bulle, 3, .12);
        if (m.gasFlow > 0) E(fl.gaz, 'gb' + k, Math.min(40, 6 + m.gasFlow * .5), dt, g.cheminB, 7, .3);
        else if (m.gasOpen()) E(g.p, 'g' + k, 12, dt, g.chemin, 2.4, .14);
        etat.ouvert[k] = m.gasOpen();
        if (etat.ouvert[k] && !g.rempli) { W.remplir(g.p, g.chemin, 120, 2.4, .14); g.rempli = true; }
        if (!etat.ouvert[k] && g.rempli) { g.p.vider(); g.rempli = false; }
      });
      seals[2].maj(50, 50); sealsD.forEach(function (s) { if (s) s.maj(50, 50); });
    }
    return { animer: animer, etat: etat, ref: ref, app: app, G: G };
  }

  /* ---------- Étiquettes ---------- */
  function etiquettes(ctx, M, ventile) {
    var R = ctx.R, st = ctx.state, ref = M.ref, labs = [];
    [0, 1].forEach(function (k) {
      var sip = ref['e' + k + 'sL'], F0 = FL[k], tag = k ? '2' : 'R';
      var lg = R.etiquette('Garde 50 mm', [XL - 3.2, (sip.dipY + sip.weirY) / 2], { classe: 'val r ok', tag: 'garde' + tag });
      var lp = R.etiquette('', [XV + 1.4, F0 + 12.2], { classe: 'val', tag: 'pression' + tag, visible: function () { return lp._on; } });
      labs.push({ g: lg, p: lp, d: -1 });
      if (!ventile) R.etiquette("Passage ouvert : les odeurs d'égout entrent dans la pièce", [XL - 2.4, sip.dipY - 1.4], { classe: 'val r mal', tag: 'passage' + tag, visible: function () { return M.etat.ouvert[k]; } });
    });
    st.maj = function () {
      [0, 1].forEach(function (k) {
        var m = st.ph.m[k], L = labs[k], g = Math.round(m.seal()), p = Math.round(m.pressure());
        if (g !== L.d) { L.d = g; L.g.setTexte('Garde ' + g + ' mm'); var c2 = 'lab val r ' + (g >= 38 ? 'ok' : g >= 25 ? '' : 'mal'); if (L.g.e.className !== c2) L.g.e.className = c2; }
        L.p._on = Math.abs(p) >= 2; L.p.setTexte((p < 0 ? 'Aspiration : ' : 'Poussée : ') + Math.abs(p) + " mm d'eau au siphon");
      });
    };
    var ph = st.ph;
    R.etiquette('Eau sur la paroi : environ ' + nf(ph.vt, 1) + ' m/s (estimation)', [-7.5, FL[1] + 12], { classe: 'val r', tag: 'vitesse' });
    R.etiquette('Poussée au pied : environ ' + Math.round(ph.pied.piedMm) + " mm d'eau (estimation)", [-1.6, B - 7.6], { classe: 'val r ' + (ventile ? '' : 'mal'), tag: 'pied' });
    R.etiquette('Colonne de ventilation exigée au-delà de 4 étages (2.5.4.2 1))', [34, T + 17], { classe: 'val', tag: 'seuils' });
    R.etiquette('Évent de décharge exigé au-delà de 11 étages (2.5.4.3 1))', [34, T + 13.5], { classe: 'val', tag: 'seuils' });
    if (ventile) R.etiquette("L'air circule par la colonne de ventilation", [XVS + 1.6, FL[1] + 8], { classe: 'val', tag: 'air', visible: function () { return M.etat.air; } });
  }

  Plomb3D.register({
    id: 's16', livre: 'C8',
    titre: 'Bâtiment de 3 étages : colonne de chute et colonne de ventilation',
    article: {
      no: '2.5.1.1 1)',
      court: 'Chaque siphon doit être protégé par un tuyau de ventilation',
      texte: "2.5.1.1 1) : chaque siphon doit être protégé par un tuyau de ventilation (sauf exceptions). 2.5.4.1 1) : le haut de chaque colonne se prolonge par un tuyau de ventilation de colonne. 2.5.4.2 1) : une colonne de ventilation (un tuyau d'air qui monte à côté de la colonne de chute) est obligatoire quand la colonne de chute reçoit des appareils sur plus de 4 étages ; 3) elle se branche sur la colonne de chute, à la hauteur du branchement le plus bas ou juste en dessous. 2.5.4.3 1) : au-delà de 11 étages, il faut un évent de décharge (« yoke vent », un tuyau qui relie les deux colonnes) à chaque groupe de 5 étages. 2.5.6.4 1) : un évent monte plus haut que le niveau de débordement avant de rejoindre un autre évent. Ici (3 étages), 2.5.4.2 n'exige pas la colonne de ventilation, mais c'est elle qui donne de l'air aux salles de bain.",
      aConfirmer: "Termes français officiels (« colonne de ventilation », « évent de décharge ») et limites de la ventilation humide sur plusieurs étages (2.5.2.1) : article à confirmer"
    },
    montages: { conforme: 'Colonne de ventilation', nonConforme: 'Aucun évent' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, ventile = ctx.montage === 'conforme';
      st.ph = physique(ctx.montage); st.tPh = [-1, -1]; st.back = false;
      st.maj = function () {};
      if (!ctx.R) return;
      var R = ctx.R, M = st.M = immeuble(ctx, ventile);
      etiquettes(ctx, M, ventile);
      /* langage visuel */
      R.articleScene('2.5.1.1 1)', [-7.5, FL[0] + 15]);
      if (ventile) {
        R.surligner([[XVS, YVB + 4.2], [XVS, YH - 1.1]], 'air', { texte: 'Colonne de ventilation ABS 2"', posTexte: [XVS + 1.4, FL[0] + 12] });
      } else {
        [0, 1, 2].forEach(function (k) { R.croix([XV, FL[k] + 14.5], 1.3); });
        R.etiquette('Aucun évent : siphons non protégés', [XV + 1.6, FL[0] + 19], { classe: 'val mal', tag: 'croix' });
      }
      [['Colonne de chute ABS 3"', [-7.5, FL[1] + 3]], ['Tuyau de ventilation de colonne', [-7.5, T + 3.5]], ['Regard de nettoyage', [-7.5, YREG + 1.6]],
        ['Collecteur PVC BNQ (sous la dalle)', [34, B - 8.2]]].forEach(function (l) { R.etiquette(l[0], l[1]); });
      if (ventile) R.etiquette('Colonne de ventilation ABS 2"', [XVS + 1.6, FL[1] + 3]);
      NIV.forEach(function (n, k) { R.etiquette(n, [X0 + .6, FL[k] + 1.6], { classe: 'dim', tag: 'noms' }); });
      R.etiquette('Sous-sol', [X0 + .6, B + 1.6], { classe: 'dim', tag: 'noms' });
      R.diametre('3"', [1.4, FL[0] + 10]); R.diametre('3"', [20, yBr(1, 20) + 1.5]);
      if (ventile) { R.diametre('2"', [XVS + 1.2, FL[2] + 6]); R.diametre('2"', [XV + 1.1, FL[1] + 15]); }
      R.diametre('1-1/2"', [XV - 1.6, FL[1] + 10.4]);
      R.vues({
        immeuble: { label: "L'immeuble (vue raccourcie)", boite: [X0 - 1, B - 3, X1 + 4, T + 5.5], marge: .02, face: true },
        rdc: { label: 'Rez-de-chaussée et sous-sol', boite: [X0, FL[0] - 10, X1 + 2, FL[0] + 21], marge: .04, face: true },
        toit: vueIso(R, 'Sous le toit', [X0, FL[2] + 8, X1 + 2, T + 10], .04),
        haut: { label: '2e et 3e étages', boite: [X0, FL[1] - 8, X1 + 2, FL[2] + 21], marge: .04, face: true },
        lav2: { label: 'Lavabo du 2e (en coupe, de face)', boite: [XL - 5, FL[1] + 4, XVS + 2.5, FL[1] + 19], face: true, profondeur: 0, marge: .1 },
        lavR: { label: 'Lavabo du rez-de-chaussée (en coupe, de face)', boite: [XL - 5, FL[0] + 4, XVS + 2.5, FL[0] + 19], face: true, profondeur: 0, marge: .1 },
        pied: vueIso(R, 'Pied de colonne', [-9, B - 9.5, 17, B + 13], .05),
        sousSol: vueIso(R, 'Sous-sol', [X0 - 2, B - 9.5, X1 + 4, FL[0] + 4], .04)
      });
      R.ombres(24, B + 45, 70);
    },

    step: function (dt, ctx) {
      var st = ctx.state, m = st.ph.m;
      m[0].advance(dt); m[1].advance(dt);
      if (st.tPh[0] >= 0) { st.tPh[0] += dt; if (!st.back && st.tPh[0] > 1.2) { st.back = true; m[0].start('back'); } }
      if (st.M) st.M.animer(st, dt);
      st.maj();
      ctx.ui.alerte(m[0].gasOpen() || m[1].gasOpen() ? "Gaz d'égout dans la pièce!" : null);
    },

    etapes: function (ctx) {
      var st = ctx.state, ph = st.ph, m = ph.m, nc = ctx.montage === 'nonConforme', M = st.M;
      var g = function (k) { return Math.round(m[k].restSeal()); };
      var chasse = function (v) { if (M) M.etat.chasse = v; };
      var ZS2 = [XL - 2, FL[1] + 5.5, XL + 4.5, FL[1] + 11], ZSR = [XL - 2, FL[0] + 5.5, XL + 4.5, FL[0] + 11];
      var dep1 = Math.round(-ph.c1.depressionMm), dep2 = Math.round(-ph.c2.depressionMm), pP = Math.round(ph.pied.piedMm);
      var pieces = { camera: 'immeuble', duree: 9, etiquettes: ['noms', 'dn'],
        legende: nc ? "Les pièces : sous-sol + 3 étages, une salle de bain par étage sur une colonne de chute ABS 3\". Aucun évent : seulement la sortie au toit."
          : "Les pièces : sous-sol + 3 étages, une salle de bain par étage sur une colonne de chute ABS 3\", et une colonne de ventilation ABS 2\" parallèle." };
      var toit = { camera: 'toit', duree: 10, etiquettes: ['seuils'], proteger: [-4, T - 4, 12, T + 6],
        legende: nc ? "Avec 3 étages, le code n'exige ni la colonne de ventilation (plus de 4 étages, 2.5.4.2) ni l'évent de décharge (plus de 11). Mais chaque siphon doit avoir son arrivée d'air."
          : "Ni la colonne de ventilation (exigée au-delà de 4 étages) ni l'évent de décharge (au-delà de 11) ne sont exigés ici. Mais la colonne de ventilation donne de l'air aux 3 salles de bain." };
      var haut = { camera: 'toit', duree: 9, etiquettes: ['surlignage'],
        legende: "En haut, la colonne de ventilation rejoint le tuyau de ventilation de colonne, au-dessus du lavabo le plus haut (2.5.6.4 1)), puis sort au toit." };
      var decharge = { camera: 'haut', duree: 10, ralenti: .45, etiquettes: nc ? ['vitesse'] : ['vitesse', 'air'], debut: function () { chasse(true); },
        legende: nc ? "On tire la chasse au 3e et au 2e en même temps. L'eau descend collée à la paroi du tuyau et entraîne l'air du centre vers le bas."
          : "Chasses au 3e et au 2e en même temps. L'air que l'eau entraîne est remplacé par l'air du toit et de la colonne de ventilation." };
      var au2 = { camera: 'lav2', duree: 12, ralenti: .3, etiquettes: ['garde2', 'pression2'], proteger: ZS2, debut: function () { m[1].start('up'); },
        legende: nc ? "Lavabo du 2e : l'eau du 3e passe devant son branchement. Ça aspire (environ " + dep2 + " mm d'eau, estimation). Aucun évent pour amener l'air."
          : "Lavabo du 2e : l'évent amène l'air juste à côté du siphon. Ça aspire à peine au siphon (quelques mm).",
        step: function (dt, c) { if (nc && m[1].stats.rupture) c.ui.legende("Gloup! Ça aspire plus fort que la garde de 50 mm ne peut tenir : l'air de la salle de bain traverse le siphon. C'est le siphonnage induit."); } };
      var auR = { camera: 'lavR', duree: 12, ralenti: .3, etiquettes: ['gardeR', 'pressionR'], proteger: ZSR, debut: function () { st.tPh[0] = 0; m[0].start('up'); },
        legende: nc ? "Rez-de-chaussée : l'eau des deux chasses passe devant le branchement (environ " + dep1 + " mm d'eau, estimation). Puis l'air comprimé au pied remonte."
          : "Rez-de-chaussée : même essai. L'évent et la colonne de ventilation gardent la pression presque normale au branchement.",
        step: function (dt, c) { if (nc && m[0].stats.bubbles) c.ui.legende("Le siphon est vide. Maintenant, la poussée du pied envoie les odeurs d'égout dans la salle de bain (bulles vertes)."); } };
      var fini = false, attente = { camera: 'lavR', duree: 6, etiquettes: nc ? ['passageR'] : ['gardeR'], proteger: ZSR, attendre: function () { return !m[0].busy() && !m[1].busy(); },
        legende: "L'eau des chasses passe. L'eau des siphons bouge, puis se calme.",
        step: function (dt, c) { if (!fini && !m[0].busy() && !m[1].busy()) { fini = true; c.ui.legende(g(0) > 0 ? 'Au rez-de-chaussée, il reste ' + g(0) + " mm d'eau dans le siphon." : "Au rez-de-chaussée, il ne reste qu'une petite flaque au fond du siphon : les odeurs d'égout passent."); } } };
      var pied = { camera: nc ? 'pied' : 'sousSol', duree: 10, etiquettes: nc ? ['pied'] : ['pied', 'air'], step: function (dt, c, t) { if (t > 5) chasse(false); },   // 9 déc. : l'eau coule encore 5 s au pied (avant : coupée au début de l'étape ; à vitesse réelle le tuyau était déjà vide)
        legende: nc ? "Au pied, l'air entraîné est comprimé (environ " + pP + " mm d'eau, estimation). Sans colonne de ventilation branchée au pied, il ressort par les siphons du bas."
          : "Au pied (environ " + pP + " mm d'eau, estimation), l'air remonte par la colonne de ventilation, branchée juste sous le branchement le plus bas (2.5.4.2 3))." };
      if (nc) return [
        pieces,
        { camera: 'rdc', duree: 10, etiquettes: ['article', 'croix'],
          legende: "Rez-de-chaussée : le bras du lavabo descend tout droit au branchement. Aucun évent : rien ne protège le siphon (2.5.1.1 1))." },
        toit, decharge, au2, auR, attente, pied,
        { camera: 'immeuble', duree: 11, etiquettes: ['gardeR', 'garde2'],
          legende: function () { return 'RDC : ' + MG.phraseGarde(g(0)).replace('Garde', 'garde') + '. 2e : ' + g(1) + ' mm. Voir « Colonne de ventilation ».'; } }
      ];
      return [
        pieces,
        { camera: 'rdc', duree: 10, etiquettes: ['article', 'surlignage'],
          legende: "Chaque lavabo a un évent qui monte plus haut que le niveau de débordement et rejoint la colonne de ventilation. Le siphon est protégé (2.5.1.1 1), 2.5.6.4 1))." },
        toit, haut, decharge, au2, auR, attente, pied,
        { camera: 'immeuble', duree: 10, etiquettes: ['gardeR', 'garde2'],
          legende: function () { return 'RDC : ' + MG.phraseGarde(g(0)).replace('Garde', 'garde') + '. 2e : ' + g(1) + ' mm. La pression reste presque normale.'; } }
      ];
    }
  });
})();
