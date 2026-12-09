/* s10 — Sortie de ventilation au toit trop basse (neige, givre) (livre C8).
   Contexte : le TOIT en coupe (membrane, pontage de contreplaqué, chevrons 2 x 10 : decorToit) et la sortie de la
   colonne de chute 3" avec son solin à collet bas. Maison à deux niveaux (vue raccourcie en hauteur) : ÉVIER DE CUISINE
   au rez-de-chaussée (armoire, siphon 1-1/2", évent 1-1/4"), toilette à l'étage.
   Non conforme : sortie à 50 mm (< 150 mm, 2.5.6.5 5)a)) : le givre rétrécit l'ouverture, la neige (120 mm, exemple)
   l'enterre. Une chasse à l'étage entraîne l'air de la colonne : aucun air n'entre par le toit → siphonnage de l'évier.
   Conforme : sortie à 200 mm : elle dépasse la neige ; l'air entre par le toit.
   Physique [E] : Plomb3D.physics.createModel + colonne() comme s09 (colonne sans air : −40 à −100 mm CE). */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics;
  var DEB_WC = 26 + 7.62;   // niveau de débordement de la toilette de l'étage (rebord de la cuvette, F.toilette)
  var SL = .0208, COL = 14, VX = 5.6, VENT_Y = 37, ETAGE = 26, TOIT = 47, XW = 24, YCW = 22.6, BOUCHON_Y = 44.2;
  var U_MM = 50.8, NEIGE_U = 2.4;                                          // neige : 2,4 u ≈ 120 mm (exemple)
  var SORTIE = { conforme: 4, nonConforme: 1 }, COLLET = { conforme: 2.7, nonConforme: .6 };   // u : ≈ 200 / 50 mm ; collet 137 / 30 mm
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  var mmDe = function (u) { return Math.round(u * U_MM / 10) * 10; };
  function modele(montage) {
    if (montage === 'conforme') return PH.createModel({ event: 'on' });
    return PH.createModel({ event: { L_M: .3, dropMm: 0, kInd: 1, kBack: 1 }, induitMm: -PH.colonne({ ventilee: false, debitLs: 2.2 }).depressionMm });
  }

  /* Plancher du noyau (decorSalleBain), percé là où passent les tuyaux (outil local : le décor n'a pas de trous) */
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

  /* ---------- Réseau en DONNÉES (JSON pur) : tout sauf l'appareil du rez-de-chaussée ---------- */
  function donnees(G, o) {
    var NC = 'Tuyau ABS 3" — colonne de chute', NB = 'Tuyau ABS 1-1/2" — bras de siphon (pente 2 %)', NE = 'Tuyau ABS 1-1/4" — évent', c = COL;
    var p = [
      { type: 'sol', y: -14 },
      { id: 'sanA', type: 'teSanitaire', centre: [c, r4(G.yt)], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', sweep: .9 },
      { id: 'teV', type: 'teVentilation', centre: [VX, r4(G.armY(VX))], axe: [1, -SL], cote: [SL, 1], dn: '1-1/2', dnb: '1-1/4' },
      { type: 'tuyau', de: [r4(G.sortie.x), r4(G.sortie.y)], a: 'teV.bas', dn: '1-1/2', nom: NB },
      { type: 'tuyau', de: 'teV.haut', a: 'sanA.branche', dn: '1-1/2', nom: NB },
      { id: 'elV', type: 'coude', centre: { depuis: 'teV.branche', dir: [SL, 1], jusquaY: VENT_Y }, de: [SL, 1], vers: [1, 0], dn: '1-1/4', rayon: 'court' },
      { type: 'tuyau', de: 'teV.branche', a: 'elV.p1', dn: '1-1/4', nom: NE },
      { id: 'tc', type: 'te', centre: [c, VENT_Y], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/4', nom: 'Té ABS 3" x 3" x 1-1/4" CF (raccord de l\'évent)' },
      { type: 'tuyau', de: 'elV.p2', a: 'tc.branche', dn: '1-1/4', nom: NE },
      { id: 'wcT', type: 'teSanitaire', centre: [c, r4(G.yW)], axe: [0, 1], cote: [1, 0], dn: '3', dnb: '3', sweep: .9, nom: 'Té sanitaire ABS 3" CF (branchement de la toilette)' },
      { type: 'tuyau', de: 'sanA.haut', a: 'wcT.bas', dn: '3', nom: NC },
      { type: 'tuyau', de: 'wcT.haut', a: 'tc.bas', dn: '3', nom: NC + ' (au-dessus de la toilette : partie ventilation)' },
      { id: 'cW', type: 'coude', centre: [XW, YCW], de: [0, -1], vers: [-1, -SL], dn: '3', rayon: 'grand' },
      { type: 'tuyau', de: [XW, ETAGE - 1.2], a: 'cW.p1', dn: '3', nom: 'Tuyau ABS 3" — descente de la toilette' },
      { type: 'tuyau', de: 'cW.p2', a: 'wcT.branche', dn: '3', nom: 'Tuyau ABS 3" — branchement de toilette (pente 1/50)' },
      { type: 'crochet', en: [19, r4(YCW - SL * (XW - 19))], dn: '3', yAppui: ETAGE - 1.35 },
      { type: 'crochet', en: [10, VENT_Y], dn: '1-1/4', yAppui: TOIT - 5.1 },
      { type: 'brideColonne', x: c, y: 0, dn: '3' }, { type: 'brideColonne', x: c, y: ETAGE, dn: '3' },
      { id: 'yF', type: 'y', centre: [c, -5.8], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '3' },
      { type: 'regardDansBranche', te: 'yF', dn: '3' },
      { id: 'elF', type: 'coude', centre: [c, -11.5], de: [0, -1], vers: [1, -SL], dn: '3', rayon: 'grand' },
      { id: 'ad', type: 'adaptateurBNQ', en: 'elF.p2', dir: [1, -SL] },
      { type: 'tuyau', de: 'ad.bout', a: { depuis: 'elF.p2', dir: [1, -SL], jusquaX: 30 }, dn: 'bnq3', role: "vers l'égout", bout: true },
      { type: 'tuyau', de: 'elF.p1', a: 'yF.bas', dn: '3', nom: NC },
      { type: 'tuyau', de: 'yF.haut', a: 'sanA.bas', dn: '3', nom: NC },
      { type: 'feuillard', en: { depuis: 'elF.p2', dir: [1, -SL], jusquaX: 21 }, dn: 'bnq3', yAppui: -1.35 },
      { type: 'feuillard', en: { depuis: 'elF.p2', dir: [1, -SL], jusquaX: 27.5 }, dn: 'bnq3', yAppui: -1.35 },
      { type: 'decorToit', x0: -8, x1: 31, y: TOIT, trous: o.ventile ? [{ x: c, r: r4(G.trou) }] : [] }
    ];
    if (o.ventile) p.push({ type: 'tuyau', de: 'tc.haut', a: [c, TOIT + o.sortieH], dn: '3', role: 'ventilation de colonne (sortie au toit)', bout: true },
      { type: 'solin', x: c, y: TOIT, dn: '3', collet: o.collet });
    else p.push({ type: 'tuyau', de: 'tc.haut', a: [c, BOUCHON_Y], dn: '3', role: 'colonne sans ventilation de colonne' },
      { type: 'bouchon', en: [c, BOUCHON_Y], dir: [0, 1], dn: '3', nom: 'Bouchon ABS 3" CF (colonne fermée : aucune ventilation de colonne)' });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  /* Maison à deux niveaux : appareil du rez-de-chaussée (lavabo ou évier), toilette à l'étage, colonne, toit.
     o : {rdc:'lavabo'|'evier', ventile, sortieH (u), collet (u)}. Renvoie {animer(m, dt), siphon, ARM0, armY, yTop, etat}. */
  function maison(ctx, o) {
    var R = ctx.R, F = ctx.F, W = ctx.water, K = PH.K;
    var P15 = F.spec('1-1/2'), P3 = F.spec('3'), PB = F.spec('bnq3');
    var G = { trou: P3.rh + .08 };
    decorTrous(ctx, { x0: -8, x1: 31, y: 0, profondeur: 9, hauteur: ETAGE - 1.4, trous: [{ x: COL, r: G.trou }],
      nom: o.rdc === 'evier' ? 'Cuisine (rez-de-chaussée) : plancher et mur' : "Salle d'eau (rez-de-chaussée) : plancher de céramique et mur" });
    decorTrous(ctx, { x0: -8, x1: 31, y: ETAGE, profondeur: 9, hauteur: TOIT - ETAGE - 5.2, trous: [{ x: VX + .34, r: .65 }, { x: COL, r: G.trou }, { x: XW, r: 1.15 }],
      nom: "Salle de bain (étage) : plancher de céramique et mur" });
    var app = o.rdc === 'evier'
      ? F.reseau({ unite: 'u', pieces: [{ type: 'decorCuisine', x: -3.9, y: 0 }, { id: 'a', type: 'evierCuisine', x: 0, y: 0 }] }).parId.a
      : F.reseau({ unite: 'u', pieces: [{ id: 'a', type: 'lavabo', x: 0 }, { id: 's', type: 'siphonP', entree: [0, 10], dn: '1-1/2', gardeMm: 50 }] }).parId;
    var sip = o.rdc === 'evier' ? app.siphon : app.s, yE = sip.entreeHaut.y;
    G.sortie = sip.sortie; G.ARM0 = sip.sortie.x; G.yo = sip.yo; G.armY = function (x) { return G.yo - SL * (x - G.ARM0); };
    G.ARM1 = COL + Math.min(-(P3.R + .15), -(P3.ri - P15.ri) - .96); G.yt = G.armY(G.ARM1);
    G.yW = YCW - SL * (XW - COL - 2.4);
    var ref = F.reseau(donnees(G, o)).parId;
    F.reseau({ unite: 'u', pieces: [{ id: 'wc', type: 'toilette', x: XW, y: ETAGE, alimentation: false, nom: 'Toilette (W.-C.) de l\'étage' }] });
    var sanA = ref.sanA, wcT = ref.wcT, elF = ref.elF, yTop = o.ventile ? TOIT + o.sortieH : BOUCHON_Y;
    var sewY = function (x) { return elF.p2.y - SL * (x - elF.p2.x); };
    /* eau, air, gaz */
    var seal = W.eauSiphon(sip), fl = W.flux(), gazP = W.particules(0x5fc22a, .6, 320);
    var yPassage = seal.niveauFlaque !== undefined ? (seal.niveauFlaque + sip.dipY) / 2 + .02 : sip.dipY;
    var trapPassage = sip.pts.map(function (p) { return [p.x, Math.max(p.y, yPassage)]; });
    var basCol = [[COL, G.yt - 1.5], elF.p1].concat(elF.pts, [[30, sewY(30)]]);
    var etPts = [[XW, ETAGE + .2], ref.cW.p1].concat(ref.cW.pts.slice(1), [wcT.mouth], wcT.cl.slice(1), [[COL, G.yW - 1.4]], basCol);
    var etRad = [P3.ri, P3.ri].concat(ref.cW.pts.slice(1).map(function () { return P3.ri; }), [P3.ri], wcT.cl.slice(1).map(function () { return P3.ri; }), [P3.ri, P3.ri, P3.ri], elF.pts.map(function () { return P3.ri; }), [PB.ri]);
    var nEtage = W.nappe(etPts, etRad, { vitesse: 47, pas: .3 });
    /* 9 déc. : même chasse que s09 (vitesses et épaisseurs réelles, 2,2 L/s). Avant : front à 12 u/s (0,6 m/s) et tuyau rempli
       à 75 % : l'eau n'avait pas encore passé le branchement de l'évier quand son siphon se vidait. */
    var QWC = 2.2, fcW = PH.filmColonne({ dn: '3', debitLs: QWC }), cS = MG.cumulS(etPts), sPied = cS.s[etPts.length - 2];
    var pied = MG.profilPied(PH, { debitLs: QWC, coude: 'grand', sPied: sPied, longueur: cS.L, ri: P3.ri });
    var rBr = PH.ecoulementPente({ dn: '3', pente: SL, debitLs: QWC });
    var fEt = function (s) { return s > sPied ? pied.f(s) : rBr.remplissage; };          // vertical : l'épaisseur vient de film
    var vEt = function (s) { return s > sPied ? pied.vit(s) : PH.vitesseVisuelle(Math.max(rBr.vitesseMs, fcW.vitesseTerminaleMs * .8)); };
    var pRoof = W.chemin([[COL, yTop + .4], [COL, G.yW + 1]]);
    var pAir = W.chemin([[COL, VENT_Y + 3], [COL, VENT_Y], ref.tc.mouth].concat(ref.elV.pts.slice().reverse(), [ref.teV.mouth, [VX, G.armY(VX)], [VX - 1.2, G.armY(VX - 1.2)]]));
    var pBub = W.chemin([[0, yE + 3.4], [0, yE + .4]].concat(trapPassage, [[4.4, G.armY(4.4)]]));
    var pGas = W.chemin([[26, sewY(26)]].concat(elF.pts.slice().reverse(), [elF.p1, [COL, G.yt - 1.5]], sanA.cl.slice().reverse(), [[G.ARM1, G.yt]], trapPassage.slice().reverse(), [[0, yE + 3.4], [0, yE + 5.2], [-1.4, yE + 8.5]]));
    var pGasB = W.chemin([[4.4, G.armY(4.4)]].concat(sip.pts.slice().reverse(), [[0, yE + 3.4], [0, yE + 5.2], [-1.4, yE + 8.5]]));
    var uBas = sip.pts.reduce(function (a, b) { return b.y < a.y ? b : a; }), etat = { air: false, ouvert: false, gazRempli: false, chasse: 0 };
    R.etiquette("Passage ouvert : les odeurs d'égout entrent dans la pièce", [uBas.x - 2.6, uBas.y + .4], { classe: 'val r mal', tag: 'passage', visible: function () { return etat.ouvert; } });
    if (o.ventile) R.etiquette("L'air entre par le toit", [COL + 3.2, yTop + 1.4], { classe: 'val', tag: 'air', visible: function () { return etat.air; } });
    function animer(m, dt) {
      etat.chasse = Math.max(0, etat.chasse - dt);   // la chasse coule déjà quand la dépression arrive au siphon
      var E = W.emettre, stack = etat.chasse > 0 || m.ind.some(function (t) { return t < K.IND_RISE_S + K.IND_HOLD_S; });
      nEtage.couler(stack, dt, PH.vitesseVisuelle(fcW.vitesseTerminaleMs));
      nEtage.maj(function (s) { return nEtage.dans(s) ? fEt(s) : 0; }, dt, { vit: vEt, film: fcW.epaisseurSurRayon * 1.5 });
      etat.air = stack && o.ventile;
      if (etat.air) { E(fl.air, 'r', 12, dt, pRoof, 10, .8); E(fl.airV, 'v', 18, dt, pAir, 7, .3); }
      if (m.airFlow > 0) E(fl.bulle, 'b', Math.min(45, 8 + m.airFlow * .6), dt, pBub, 3, .12);
      if (m.gasFlow > 0) E(fl.gaz, 'gb', Math.min(40, 6 + m.gasFlow * .5), dt, pGasB, 7, .3);
      else if (m.gasOpen()) E(gazP, 'g', 14, dt, pGas, 2.2, .14);
      seal.maj(m.hIn, m.hOut);
      etat.ouvert = m.gasOpen();
      if (etat.ouvert && !etat.gazRempli) { W.remplir(gazP, pGas, 140, 2.2, .14); etat.gazRempli = true; }
      if (!etat.ouvert && etat.gazRempli) { gazP.vider(); etat.gazRempli = false; }
    }
    /* niveau de débordement de la toilette et cote : l'évent monte plus haut avant de se raccorder (2.5.6.4 1)) */
    R.surligner([[3, DEB_WC], [XW + 6, DEB_WC]], 'acc', { epaisseur: .05, tag: 'debord' });
    R.etiquette('Niveau de débordement de la toilette', [XW - 1, DEB_WC - 1.2], { classe: 'val', tag: 'debord' });
    var yBas = VENT_Y - F.spec('1-1/4').R;
    R.cote([9.5, DEB_WC], [9.5, yBas], Math.round((yBas - DEB_WC) * 50.8 / 10) * 10 + ' mm au-dessus', { decalage: -.8, classe: 'val ok', tag: 'debord', pos: [11.6, (DEB_WC + yBas) / 2] });
    R.diametre('3"', [COL + 1.3, 8]); R.diametre('3"', [19.5, YCW + 1.4]); R.diametre('1-1/2"', [G.ARM0 + 1.4, G.armY(G.ARM0 + 1.4) + .9]); R.diametre('1-1/4"', [VX + .9, 14.5]);
    return { animer: animer, siphon: sip, ARM0: G.ARM0, armY: G.armY, yTop: yTop, etat: etat, yE: yE };
  }

  /* Neige (blanc pur, face coupée blanche à filet bleu pâle) : couche de hauteur 1 mise à l'échelle en y */
  function couche(ctx, segs, y0, nom) {
    var R = ctx.R, THREE = ctx.THREE, g = R.part(nom); g.position.y = y0; g.scale.y = .001;
    var mat = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xffffff), roughness: 1, emissive: R.C(0x1a2733), emissiveIntensity: .12 }));
    var face = R.cm(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, side: THREE.DoubleSide })); face.clippingPlanes = []; face.userData.sansCoupe = true;
    var bord = R.cm(new THREE.LineBasicMaterial({ color: 0x8cc4ef, toneMapped: false })); bord.clippingPlanes = []; bord.userData.sansCoupe = true;
    var secs = R.groupe(g);
    segs.forEach(function (q) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(q[1] - q[0], 1, q[2] || 16), mat); b.position.set((q[0] + q[1]) / 2, .5, q[3] || 0); b.castShadow = b.receiveShadow = true; g.add(b);
      if (q[2]) return;
      var sg = R.shapeGeo([[q[0], 0], [q[1], 0], [q[1], 1], [q[0], 1]]), sm = new THREE.Mesh(sg, face); sm.position.z = .004; sm.renderOrder = 4; secs.add(sm);
      var l = new THREE.LineSegments(new THREE.EdgesGeometry(sg), bord); l.position.z = .006; secs.add(l);
    });
    secs.visible = R.cut; R.crochet({ cut: function (on) { secs.visible = on; } });
    return g;
  }

  Plomb3D.register({
    id: 's10', livre: 'C8',
    titre: 'Sortie de ventilation au toit trop basse (neige, givre)',
    article: {
      no: '2.5.6.5 5)a)',
      court: "La sortie de ventilation dépasse le toit d'au moins 150 mm",
      texte: "Un tuyau de ventilation qui sort par le toit doit dépasser le toit d'au moins 150 mm (ou l'eau de pluie qui peut s'y accumuler). Contre le gel, on agrandit le bout du tuyau (au moins 3 po) : source secondaire, article à confirmer.",
      aConfirmer: "La règle d'agrandissement du terminal contre le gel n'a pas été relevée dans le code : article à confirmer."
    },
    montages: { conforme: 'Sortie à 200 mm', nonConforme: 'Sortie à 50 mm' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, nc = ctx.montage === 'nonConforme', h = SORTIE[ctx.montage];
      st.h = h; st.nc = nc; st.neige = 0; st.givre = 0;
      st.model = modele(ctx.montage);
      if (!ctx.R) { st.val = MG.etiquettesSiphon(ctx, { stub: true }); return; }
      var R = ctx.R, F = ctx.F, THREE = ctx.THREE, P3 = F.spec('3'), yTop = TOIT + h;
      var M = st.M = maison(ctx, { rdc: 'evier', ventile: true, sortieH: h, collet: COLLET[ctx.montage] });
      st.val = MG.etiquettesSiphon(ctx, { siphon: M.siphon, ARM0: M.ARM0, armY: M.armY });
      /* neige sur le toit (de part et d'autre du tuyau) + chapeau de neige sur la sortie si elle est enterrée */
      var rN = P3.R + .03;
      st.gN = couche(ctx, [[-8, COL - rN], [COL + rN, 31], [COL - rN, COL + rN, 16 / 2 - rN, -(16 / 2 + rN) / 2 - rN / 2]], TOIT, 'Neige accumulée sur le toit (120 mm, exemple)');
      if (nc) st.gC = couche(ctx, [[COL - rN, COL + rN]], yTop, 'Neige qui bouche la sortie de ventilation');
      /* givre : anneau de glace qui referme l'ouverture (reconstruit par paliers) */
      var glace = null;
      st.gGivre = null; st.majGivre = function (k) {
        if (st.gGivre) R.liberer(st.gGivre);
        st.gGivre = R.part('Givre dans la sortie de ventilation');
        glace = R.cm(new THREE.MeshBasicMaterial({ color: 0xcdeeff, toneMapped: false, side: THREE.DoubleSide }));
        var ri = P3.ri - .01, rin = Math.max(.05, ri * (1 - k));
        F.lathe([[rin, yTop - .7 - .5 * k], [ri, yTop - 1.4], [ri, yTop + .02], [rin + .05, yTop + .02 - .1 * k]], F.frame([COL, 0], [0, 1]), st.gGivre, { mat: R.mats.ice, sec: glace });
      };
      /* langage visuel */
      R.articleScene('2.5.6.5 5)a)', [COL + 8, TOIT + 6.5]);
      R.cote([COL + P3.R + .4, TOIT], [COL + P3.R + .4, yTop], mmDe(h) + ' mm' + (nc ? ' (min. 150 mm)' : ' (min. 150 mm)'), { decalage: -.9, classe: nc ? 'val mal' : 'val ok', tag: 'cotes', pos: [COL + 4.6, TOIT + h / 2 + .3] });
      R.cote([COL - 4.5, TOIT], [COL - 4.5, TOIT + NEIGE_U], 'Neige : 120 mm (exemple)', { decalage: .9, classe: 'val', tag: 'neige120', pos: [COL - 9.5, TOIT + NEIGE_U / 2 + .4] });
      if (nc) {
        R.etiquette("Anneau de givre : l'ouverture rétrécit", [COL + 2.2, yTop + .9], { classe: 'val', tag: 'givre', visible: function () { return st.givre > .2; } });
        R.etiquette("Sortie enterrée : plus d'air", [COL + 3, yTop + 3.2], { classe: 'val mal', tag: 'neige', visible: function () { return st.neige > .6; } });
      }
      [['Évier de cuisine (rez-de-chaussée)', [-6.5, 20.5]], ['Toilette (étage)', [XW - 2, ETAGE + 15.5]], ['Colonne de chute', [COL + 2.6, 4]], ['Solin à collet bas', [COL - 5, TOIT + .9]]].forEach(function (l) { R.etiquette(l[0], l[1]); });
      var sb = M.siphon.pts.reduce(function (a, b) { return b.y < a.y ? b : a; }).y;
      R.vues({
        toit: { label: 'Sortie au toit', boite: [COL - 6.5, TOIT - 3.5, COL + 7, TOIT + 5.5] },
        givre: { label: 'Bout de la sortie (gros plan, en coupe)', boite: [COL - 2.2, TOIT - 1.6, COL + 2.2, yTop + 1.4], face: true, profondeur: 0, marge: .25 },
        colonne: { label: 'Étage et toit', boite: [6, ETAGE - 4, 31, TOIT + 8] },
        cuisine: { label: 'Cuisine (rez-de-chaussée)', boite: [-13, -.5, 16, 21] },
        coupe: { label: "Siphon de l'évier (en coupe, de face)", boite: [-3.2, sb - .6, 5.6, M.yE + 3.2], face: true, profondeur: 0, marge: .25 }
      });
      R.ombres(10, 20, 44);
    },

    step: function (dt, ctx) {
      var st = ctx.state, m = st.model; m.advance(dt);
      if (st.M) st.M.animer(m, dt);
      st.val.maj(m);
      if (!st.gN) return;
      st.gN.scale.y = Math.max(.001, NEIGE_U * st.neige);
      if (st.gC) { var hc = NEIGE_U * st.neige - st.h; st.gC.visible = hc > .02; st.gC.scale.y = Math.max(.001, hc); }
      if (st.nc) { var k = Math.round(st.givre * 8) / 8; if (k > 0 && k !== st.kG) { st.kG = k; st.majGivre(k * .9); } }
    },

    etapes: function (ctx) {
      var st = ctx.state, m = st.model, nc = st.nc, g = function () { return Math.round(m.restSeal()); };
      var ZS = [-1.4, 6.6, 3.6, 13.2];
      var neige = { camera: 'toit', duree: 10, step: function (dt) { st.neige = Math.min(1, st.neige + dt / 5); } };
      var decharge = { camera: 'colonne', duree: 7, ralenti: .4, etiquettes: nc ? ['debord'] : ['air', 'debord'], debut: function () { if (st.M) st.M.etat.chasse = 7; } };
      /* 9 déc. : la dépression agit sur le siphon à l'étape « coupe » (comme s09). Avant, elle partait à l'étape « cuisine » :
         le siphon était déjà vide quand la vue en coupe arrivait, et on ne voyait jamais l'eau partir. */
      var cuisine = { camera: 'cuisine', duree: 6, ralenti: .4, etiquettes: [] };
      var auSiphon = { camera: 'coupe', duree: 10, ralenti: .3, etiquettes: ['garde', 'pression'], proteger: ZS, debut: function () { m.start('up'); },
        step: function (dt, c) { if (nc && m.stats.rupture) c.ui.legende("Gloup! Ça aspire plus fort que la garde ne peut tenir : l'air de la cuisine traverse le siphon et emporte l'eau."); } };
      var fini = false, attente = { camera: 'coupe', duree: 5, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy(); }, legende: "L'eau de la chasse passe. L'eau du siphon bouge, puis se calme.",
        step: function (dt, c) { if (!fini && !m.busy()) { fini = true; c.ui.legende(g() > 0 ? 'La chasse est passée : il reste ' + g() + " mm d'eau dans le siphon." : 'La chasse est passée : le siphon est vide.'); } } };
      if (nc) return [
        { camera: 'toit', duree: 10, etiquettes: ['article', 'cotes'], legende: "La colonne sort du toit de seulement 50 mm. Le code exige au moins 150 mm au-dessus du toit (2.5.6.5 5)a))." },
        { camera: 'givre', duree: 10, etiquettes: ['givre'], step: function (dt) { st.givre = Math.min(1, st.givre + dt / 7); },
          legende: "En hiver, l'air chaud et humide des tuyaux gèle au bout du tuyau froid. Un anneau de givre rétrécit l'ouverture." },
        Object.assign(neige, { etiquettes: ['neige', 'neige120'], legende: "Tempête : 120 mm de neige (exemple). La sortie est trop basse : elle est enterrée. Plus aucun air n'entre par le toit." }),
        Object.assign(decharge, { legende: "On tire la chasse à l'étage : l'eau descend la colonne et entraîne l'air vers le bas… sans air neuf par le toit." }),
        Object.assign(cuisine, { legende: "Pendant ce temps, à l'évier de cuisine : la colonne aspire. Elle tire sur la garde d'eau par le bras." }),
        Object.assign(auSiphon, { legende: "Ça aspire l'eau du siphon de l'évier." }),
        attente,
        { camera: 'coupe', duree: 9, etiquettes: ['garde'], proteger: ZS,
          legende: function () { return g() > 0 ? MG.phraseGarde(g()) + '. Chaque chasse en enlève encore.' : "Passage ouvert : siphon vide, les odeurs d'égout entrent dans la cuisine."; } },
        { camera: 'toit', duree: 9, etiquettes: ['cotes'], legende: "Solution : sortie d'au moins 150 mm, plus haute là où il neige beaucoup. Voir « Sortie à 200 mm »." }
      ];
      return [
        { camera: 'toit', duree: 10, etiquettes: ['article', 'cotes'], legende: "La colonne sort du toit de 200 mm : plus que le minimum de 150 mm (2.5.6.5 5)a))." },
        Object.assign(neige, { etiquettes: ['neige120'], legende: "Même tempête : 120 mm de neige (exemple). La sortie dépasse encore de 80 mm : elle reste ouverte." }),
        { camera: 'givre', duree: 9, etiquettes: [], legende: "Contre le givre, on agrandit souvent le bout de la sortie (au moins 3 po) : bonne pratique, article à confirmer." },
        Object.assign(decharge, { legende: "On tire la chasse à l'étage. L'eau entraîne de l'air vers le bas… et de l'air neuf entre par la sortie au toit." }),
        Object.assign(cuisine, { legende: "Pendant ce temps, à l'évier de cuisine : l'air arrive par le toit et l'évent." }),
        Object.assign(auSiphon, { legende: "Au siphon de l'évier, ça aspire à peine." }),
        attente,
        { camera: 'coupe', duree: 8, etiquettes: ['garde'], proteger: ZS, legende: function () { return MG.phraseGarde(g()) + ". La garde d'eau tient."; } }
      ];
    }
  });
})();
