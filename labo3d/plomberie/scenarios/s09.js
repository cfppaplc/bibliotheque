/* s09 — Siphonnage induit par une décharge à l'étage (livre C8).
   Contexte : maison à deux niveaux, une seule colonne de chute 3".
   Rez-de-chaussée : salle d'eau, LAVABO (siphon ABS 1-1/2", évent 1-1/4" raccordé à la colonne).
   Étage : salle de bain, TOILETTE (sortie 3" au plancher, branchement 3" sous le plancher vers un té sanitaire).
   Toit : membrane, pontage et chevrons en coupe (decorToit). La vue est raccourcie en hauteur.
   Conforme : la colonne se prolonge au-dessus du toit (tuyau de ventilation de colonne, solin).
   Non conforme : colonne bouchée sous le toit ; l'évent du lavabo, raccordé à cette colonne, n'a plus d'air.
   Physique [E] : Plomb3D.physics.createModel. Conforme : profil d'origine (≈ 56 mm CE dans la colonne, ×0,1 au siphon
   grâce à l'évent). Non conforme : colonne sans ventilation (physics.colonne : −40 à −100 mm CE), aucune atténuation. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics;
  var DEB_WC = 26 + 7.62;   // niveau de débordement de la toilette de l'étage (rebord de la cuvette, F.toilette)
  var SL = .0208, COL = 14, VX = 5.6, VENT_Y = 37, ETAGE = 26, TOIT = 47, XW = 24, YCW = 22.6, BOUCHON_Y = 44.2;
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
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
    // vitesses et épaisseurs RÉELLES (PHYSIQUE_VISUELLE §2.5–2.7) : chasse de toilette 2,2 L/s
    var QWC = 2.2, fcW = PH.filmColonne({ dn: '3', debitLs: QWC }), cS = MG.cumulS(etPts), sPied = cS.s[etPts.length - 2];
    var pied = MG.profilPied(PH, { debitLs: QWC, coude: 'grand', sPied: sPied, longueur: cS.L, ri: P3.ri });
    var rBr = PH.ecoulementPente({ dn: '3', pente: SL, debitLs: QWC });
    var fEt = function (s) { return s > sPied ? pied.f(s) : rBr.remplissage; };          // vertical : l'épaisseur vient de film
    var vEt = function (s) { return s > sPied ? pied.vit(s) : PH.vitesseVisuelle(Math.max(rBr.vitesseMs, fcW.vitesseTerminaleMs * .8)); };
    var pRoof = W.chemin([[COL, yTop + .4], [COL, G.yW + 1]]);
    var pAir = W.chemin([[COL, VENT_Y + 3], [COL, VENT_Y], ref.tc.mouth].concat(ref.elV.pts.slice().reverse(), [ref.teV.mouth, [VX, G.armY(VX)], [VX + 2.6, G.armY(VX + 2.6) + F.spec('1-1/2').ri * .55]]));   // l'air descend l'évent, puis vers l'aval
    var iBas = 0; sip.pts.forEach(function (p, i) { if (p.y < sip.pts[iBas].y) iBas = i; });
    var pBub = W.chemin(sip.pts.slice(iBas).concat([[G.ARM0 + .6, G.yo + F.spec('1-1/2').ri * .55], [4.4, G.armY(4.4) + F.spec('1-1/2').ri * .55]]));   // l'air monte la branche de SORTIE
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
      if (etat.air) { E(fl.air, 'r', 12, dt, pRoof, PH.vitesseVisuelle(.9), .8); E(fl.airV, 'v', 15, dt, pAir, PH.vitesseVisuelle(PH.airEvent({ debitEauLs: 1 }).vitesseMs), .25); }
      if (m.airFlow > 0) E(fl.bulle, 'b', 6 + 6 * Math.min(1, m.airFlow / 40), dt, pBub, PH.vitesseVisuelle(.3), .1);
      if (m.gasFlow > 0) E(fl.gaz, 'gb', Math.min(30, 6 + m.gasFlow * .5), dt, pGasB, PH.vitesseVisuelle(PH.GAZ.VITESSE_BULLES_MS), .3);
      else if (m.gasOpen()) E(gazP, 'g', 6, dt, pGas, 2.2, .14);
      seal.maj(m.hIn, m.hOut);
      etat.ouvert = m.gasOpen();
      if (etat.ouvert && !etat.gazRempli) { W.remplir(gazP, pGas, 45, 2.2, .14); etat.gazRempli = true; }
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

  Plomb3D.register({
    id: 's09', livre: 'C8',
    titre: "Siphon vidé par une chasse à l'étage",
    article: {
      no: '2.5.4.1 1)',
      court: 'Toute colonne se termine en haut par un tuyau de ventilation de colonne',
      texte: "Le haut de chaque colonne de chute doit se prolonger par un tuyau de ventilation de colonne. C'est par là que l'air entre pour remplacer l'air que l'eau entraîne en descendant."
    },
    montages: { conforme: 'Colonne ventilée', nonConforme: 'Colonne fermée' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, nc = ctx.montage === 'nonConforme';
      st.model = modele(ctx.montage);
      if (!ctx.R) { st.val = MG.etiquettesSiphon(ctx, { stub: true }); return; }
      var R = ctx.R, M = st.M = maison(ctx, { rdc: 'lavabo', ventile: !nc, sortieH: 4 });
      st.val = MG.etiquettesSiphon(ctx, { siphon: M.siphon, ARM0: M.ARM0, armY: M.armY });
      R.articleScene('2.5.4.1 1)', [27, 40.5]);
      if (nc) { R.croix([COL, BOUCHON_Y - 1.6], 1.6); R.etiquette('Colonne fermée sous le toit', [COL - 1.6, BOUCHON_Y - .4], { classe: 'val r mal', tag: 'croix' }); }
      else R.surligner([[COL, ETAGE + 6], [COL, M.yTop]], 'air', { texte: 'Tuyau de ventilation de colonne', posTexte: [COL - 1.4, TOIT + 2.6] });
      [['Lavabo (rez-de-chaussée)', [-5.4, 18]], ['Toilette (étage)', [XW - 2, ETAGE + 15.5]], ['Colonne de chute', [COL + 2.6, 4]], ['Évent du lavabo', [VX + 1.6, 16.4]]].forEach(function (l) { R.etiquette(l[0], l[1]); });
      R.vues({
        maison: { label: 'La maison (vue raccourcie)', boite: [-7, -3, 31, TOIT + 5], marge: .05 },
        etage: { label: 'Étage et toit', boite: [6, ETAGE - 4, 31, TOIT + 8] },
        coupe: { label: 'Siphon du lavabo (en coupe, de face)', boite: [-3.2, 6.4, 5.6, 13.8], face: true, profondeur: 0, marge: .25 },
        colonne: { label: 'Rez-de-chaussée et colonne', boite: [-6, -13, 31, 22] },
        evtWc: { label: 'Évent du lavabo et toilette', boite: [2, ETAGE - 2, 31, VENT_Y + 3] }
      });
      R.ombres(12, 16, 40);
    },
    step: function (dt, ctx) {
      var st = ctx.state, m = st.model; m.advance(dt);
      if (st.M) st.M.animer(m, dt);
      st.val.maj(m);
    },
    etapes: function (ctx) {
      var m = ctx.state.model, nc = ctx.montage === 'nonConforme', g = function () { return Math.round(m.restSeal()); };
      var ZS = [-1.4, 6.6, 3.6, 13.2];
      var pieces = { camera: 'maison', duree: 8, etiquettes: ['noms'],
        legende: "Maison à deux niveaux : lavabo au rez-de-chaussée, toilette à l'étage, une seule colonne de chute de 3 po." };
      var event = { camera: 'evtWc', duree: 9, etiquettes: ['debord'],
        legende: "L'évent du lavabo monte plus haut que le niveau de débordement de la toilette avant de rejoindre la colonne (2.5.6.4 1))." };
      var M = ctx.state.M, decharge = { camera: 'etage', duree: 7, ralenti: .4, etiquettes: nc ? [] : ['air'], debut: function () { if (M) M.etat.chasse = 7; },
        legende: nc ? "On tire la chasse à l'étage. L'eau descend collée à la paroi du tuyau et entraîne l'air du centre vers le bas."
          : "On tire la chasse à l'étage. L'eau entraîne de l'air vers le bas… et de l'air neuf entre par le toit." };
      var auSiphon = { camera: 'coupe', duree: 12, ralenti: .3, etiquettes: ['garde', 'pression'], proteger: ZS, debut: function () { m.start('up'); },
        legende: nc ? "Pendant ce temps, au lavabo du rez-de-chaussée : aucun air n'arrive par le haut. Ça aspire et ça tire sur la garde d'eau."
          : "Au lavabo, ça aspire à peine : la colonne et l'évent amènent l'air qu'il faut.",
        step: function (dt, c) { if (nc && m.stats.rupture) c.ui.legende("Gloup! Ça aspire plus fort que la garde ne peut tenir : l'air de la pièce traverse le siphon. C'est le siphonnage induit (un siphon vidé par l'eau d'un autre appareil)."); } };
      var fini = false, attente = { camera: 'coupe', duree: 5, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy(); }, legende: "L'eau de la chasse passe. L'eau du siphon bouge, puis se calme.",
        step: function (dt, c) { if (!fini && !m.busy()) { fini = true; c.ui.legende(g() > 0 ? 'La chasse est passée : il reste ' + g() + " mm d'eau dans le siphon." : 'La chasse est passée : le siphon est vide.'); } } };
      if (nc) return [
        pieces, event,
        { camera: 'etage', duree: 9, etiquettes: ['article', 'croix'],
          legende: "La colonne est fermée sous le toit : pas de tuyau de ventilation de colonne (2.5.4.1 1)). L'évent du lavabo se branche dessus." },
        decharge, auSiphon, attente,
        { camera: 'coupe', duree: 10, etiquettes: ['passage'], proteger: ZS,
          legende: function () { return g() > 0 ? MG.phraseGarde(g()) + '. Chaque chasse en enlève encore.' : "Passage ouvert : il ne reste qu'une petite flaque au fond du siphon. Les odeurs d'égout (en vert) entrent dans la pièce."; } },
        { camera: 'colonne', duree: 8, etiquettes: ['passage'], legende: "Les odeurs montent de l'égout par la colonne et le bras, traversent le siphon vide et entrent dans la salle d'eau." },
        { camera: 'etage', duree: 8, etiquettes: ['croix'], legende: "Solution : prolonger la colonne au-dessus du toit (tuyau de ventilation de colonne). Voir « Colonne ventilée »." }
      ];
      return [
        pieces, event,
        { camera: 'etage', duree: 9, etiquettes: ['article', 'surlignage'], legende: "La colonne se prolonge au-dessus du toit : c'est le tuyau de ventilation de colonne (2.5.4.1 1))." },
        decharge, auSiphon, attente,
        { camera: 'coupe', duree: 8, etiquettes: ['garde'], proteger: ZS, legende: function () { return MG.phraseGarde(g()) + ". La garde d'eau tient."; } }
      ];
    }
  });
})();
