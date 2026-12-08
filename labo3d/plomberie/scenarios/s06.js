/* s06 — Changements de direction de plus de 135° dans le bras (livre C8).
   Contexte : salle de bain, BAIGNOIRE encastrée (drain + trop-plein, siphon 1-1/2" sous le plancher).
   Sous le plancher, le bras de siphon contourne l'alimentation en cuivre par un détour vers l'arrière (z < 0) :
   4 coudes de 45° (4 × 45° = 180°). La vraie VUE EN PLAN (caméra de haut) montre le détour ; le bras est coupé à
   l'horizontale (dessus enlevé) pour voir l'eau suivre les coudes (nappe 3D du noyau, hors du plan z = 0).
   Non conforme (« 4 coudes ») : l'air n'arrive qu'à la colonne ; les 180° sont dans le bras (2.5.6.3 1)c)).
   Conforme (« Évent avant ») : té de ventilation juste après le siphon ; le bras est droit ; les coudes
   sont sur le tuyau de vidange ventilé.
   Physique : Plomb3D.physics.createModel, siphon et bras ABS 1-1/2" (DI 41 mm, pente 1/50), vidange de fin de bain
   ≈ 7 L (estimation). Effet des coudes : longueur équivalente ≈ 0,6 m par coude de 45° (ESTIMATION, tables de longueurs
   équivalentes), ajoutée à la longueur réelle du bras.
   Pourquoi pas un receveur de douche 2" : avec le vrai siphon 2" (DI 52,5 mm), un receveur ne débite pas assez pour
   remplir le bras (capacité ≈ 1,1 L/s) ; même avec 4 coudes, la garde reste ≥ 42 mm (estimation) : pas de démonstration
   honnête. La baignoire (siphon 1-1/2") le montre sans tricher. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics, CODE = Plomb3D.code;
  var SL = .0208, ZD = -1.8, XB = -3.25, COL = 14, X_TE = 4.4, VENT_Y = 10.2, LEQ_45 = .6;   // LEQ_45 : estimation (m)
  var XC = [5.9, 7.7, 9.6, 11.4], ZC = [0, ZD, ZD, 0];                                  // centres des 4 coudes de 45°
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  var fmt = function (v) { return v.toLocaleString('fr-CA', { maximumFractionDigits: 1 }); };

  /* Plancher de salle de bain du noyau (decorSalleBain), percé là où passent les tuyaux (outil local : le décor n'a pas de trous) */
  function decorTrous(ctx, o, par) {
    var F = ctx.F, R = ctx.R, THREE = ctx.THREE;
    var d = F.decorSalleBain({ x0: o.x0, x1: o.x1, y: o.y, profondeur: o.profondeur, hauteur: o.hauteur, nom: o.nom, par: par }), g = d.g;
    var seg = [[o.x0, o.x1]];
    (o.trous || []).forEach(function (h) { var out = []; seg.forEach(function (q) { if (h.x - h.r > q[0]) out.push([q[0], Math.min(q[1], h.x - h.r)]); if (h.x + h.r < q[1]) out.push([Math.max(q[0], h.x + h.r), q[1]]); }); seg = out; });
    var pl = g.children[0], secs = g.children.filter(function (c) { return c.type === 'Group'; }).slice(0, 2), zp = 2 * (o.profondeur || 9);
    secs.forEach(function (s) { R.liberer(s); });
    seg.forEach(function (q) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(q[1] - q[0], .35, zp), pl.material); m.position.set((q[0] + q[1]) / 2, o.y - .175, 0); m.receiveShadow = true; g.add(m);
      R.secMesh(R.shapeGeo([[q[0], o.y - .35], [q[1], o.y - .35], [q[1], o.y], [q[0], o.y]]), R.sec.G, null, g);
      R.secMesh(R.shapeGeo([[q[0], o.y - 1.35], [q[1], o.y - 1.35], [q[1], o.y - .35], [q[0], o.y - .35]]), R.sec.Bo, null, g);
    });
    g.remove(pl); pl.geometry.dispose();
    return d;
  }

  /* ---------- Partie en DONNÉES (JSON pur) : décor, baignoire (sans siphon), colonne, cuivre, évent (conforme) ---------- */
  function donneesDecor() {
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
      { id: 'bain', type: 'baignoire', x: XB, y: 0, siphon: false }
    ] };
  }
  function donnees(G, conf) {
    var p = [
      { type: 'sol', y: -14 },
      { id: 'siphon', type: 'siphonP', entree: [G.ab.x, r4(G.ab.y)], dn: '1-1/2', gardeMm: 50 },
      { id: 'san', type: 'teSanitaire', centre: [COL, r4(G.yt)], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', sweep: G.SW },
      { type: 'tuyau', de: 'san.bas', a: [COL, -13], dn: '3', nom: 'Tuyau ABS 3" — colonne de chute (vers le pied de colonne)', bout: true },
      { type: 'tuyauCourbe', points: [[8.2, -13], [8.2, -2.6], [8.2, -1.95, .4], [8.2, -1.8, 1.4], [8.2, -1.8, 8]], dn: 'tub1-1/4', mat: 'cuivre', nom: 'Tuyau de cuivre 3/4" (eau froide du bain) — obstacle' },
      { type: 'tuyauCourbe', points: [[9.4, -13], [9.4, -2.6], [9.4, -1.95, .4], [9.4, -1.8, 1.4], [9.4, -1.8, 8]], dn: 'tub1-1/4', mat: 'cuivre', nom: 'Tuyau de cuivre 3/4" (eau chaude du bain) — obstacle' },
      { type: 'crochet', en: [conf ? 3.5 : 4.2, r4(G.armY(conf ? 3.5 : 4.2))], dn: '1-1/2', yAppui: -1.35 },
      { type: 'crochet', en: [12.6, r4(G.armY(12.6))], dn: '1-1/2', yAppui: -1.35 }
    ];
    if (conf) p.push(
      { id: 'teV', type: 'teVentilation', centre: [X_TE, r4(G.armY(X_TE))], axe: [1, -SL], cote: [SL, 1], dn: '1-1/2', dnb: '1-1/4' },
      { groupe: 'haut', id: 'elV', type: 'coude', centre: { depuis: 'teV.branche', dir: [SL, 1], jusquaY: VENT_Y }, de: [SL, 1], vers: [1, 0], dn: '1-1/4', rayon: 'court' },
      { groupe: 'haut', type: 'tuyau', de: 'teV.branche', a: 'elV.p1', dn: '1-1/4', nom: 'Tuyau ABS 1-1/4" — évent (monte plus haut que le bain)' },
      { groupe: 'haut', id: 'tc', type: 'te', centre: [COL, VENT_Y], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/4', nom: 'Té ABS 3" x 3" x 1-1/4" CF (raccord de l\'évent)' },
      { groupe: 'haut', type: 'tuyau', de: 'elV.p2', a: 'tc.branche', dn: '1-1/4', nom: 'Tuyau ABS 1-1/4" — évent' },
      { groupe: 'haut', type: 'tuyau', de: 'san.haut', a: 'tc.bas', dn: '3', nom: 'Tuyau ABS 3" — colonne de chute' },
      { groupe: 'haut', type: 'tuyau', de: 'tc.haut', a: [COL, 20], dn: '3', nom: 'Tuyau ABS 3" — colonne (ventilée au toit)', bout: true },
      { groupe: 'haut', type: 'crochet', en: [9.5, VENT_Y], dn: '1-1/4', yAppui: 13.5 });
    else p.push({ type: 'tuyau', de: 'san.haut', a: [COL, 20], dn: '3', nom: 'Tuyau ABS 3" — colonne (ventilée au toit)', bout: true });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  /* Bras hors du plan : coudes et tuyaux du noyau (directions 3D), coupés à l'HORIZONTALE (on voit l'eau de dessus).
     Les faces de coupe verticales (plan z = 0) n'ont pas de sens ici : on les retire. */
  function brasDetour(ctx, G, debut, fin, avant) {
    var R = ctx.R, F = ctx.F, THREE = ctx.THREE, V = R.V, M = R.mats;
    var yCut = (G.armY(debut.x) + G.armY(fin.x)) / 2 + .02, plan = new THREE.Plane(V(0, -1, 0), yCut);
    var mk = function (m0) { var m = R.cm(m0.clone()); m.userData = { sansCoupe: true }; m.clippingPlanes = R.cut ? [plan] : []; return m; };
    var mp = mk(M.pipe), mf = mk(M.fit), me = mk(M.edge), mats = [mp, mf, me];
    R.crochet({ cut: function (on) { mats.forEach(function (m) { m.clippingPlanes = on ? [plan] : []; m.needsUpdate = true; }); } });
    var C = XC.map(function (x, i) { return V(x, G.armY(x), ZC[i]); }), d0 = V(1, -SL, 0).normalize(), dirs = [d0];
    for (var i = 0; i < 3; i++) dirs.push(C[i + 1].clone().sub(C[i]).normalize());
    dirs.push(d0);
    var groupes = [], coudes = [], pts = [debut.clone()];
    C.forEach(function (c, k) {
      var h = F.coude(c, dirs[k], dirs[k + 1], '1-1/2', { rayon: '1/8', nom: 'Coude 45° ABS 1-1/2" CF — changement de direction n° ' + (k + 1) });
      groupes.push(h.g); coudes.push({ c: c, p1: h.p1, p2: h.p2 }); pts.push(h.p1); h.pts.slice(1, -1).forEach(function (q) { pts.push(q); }); pts.push(h.p2);
    });
    pts.push(fin.clone());
    var nom = avant ? 'Tuyau ABS 1-1/2" — tuyau de vidange ventilé (après l\'évent)' : 'Tuyau ABS 1-1/2" — bras de siphon (pente 2 %)';
    [[debut, coudes[0].p1]].concat([0, 1, 2].map(function (k) { return [coudes[k].p2, coudes[k + 1].p1]; }), [[coudes[3].p2, fin]]).forEach(function (ab) {
      groupes.push(F.tuyau(ab[0], ab[1], '1-1/2', { nom: nom }).g);
    });
    return { pts: pts, plan: plan, coudes: coudes, couper: function (gs) {
      gs.forEach(function (g) {
        g.children.filter(function (c) { return c.type === 'Group'; }).forEach(function (s) { R.liberer(s); });
        g.traverse(function (n) { if (n.material === M.pipe) n.material = mp; else if (n.material === M.fit) n.material = mf; else if (n.material === M.edge) n.material = me; });
      });
    }, groupes: groupes };
  }

  function montage(ctx, conf) {
    var R = ctx.R, F = ctx.F, W = ctx.water, THREE = ctx.THREE, K = PH.K, V = R.V;
    var P15 = F.spec('1-1/2'), P3 = F.spec('3'), G = { SW: .9 };
    /* décor : plancher de céramique percé (drain, trop-plein, évent) + baignoire, dans un groupe qu'on masque en vue en plan */
    var gD = R.groupe();
    var trous = [{ x: XB, r: 1.05 }, { x: 0, r: .75 }].concat(conf ? [{ x: X_TE + .2, r: .7 }] : []);
    decorTrous(ctx, { x0: -20, x1: COL - 1.3, y: 0, profondeur: 9, hauteur: 18, nom: 'Salle de bain : plancher de céramique, sous-plancher et mur', trous: trous }, gD);
    var bain = F.reseau(donneesDecor(), { par: gD }).parId.bain;
    G.ab = bain.about;
    var sg = F.siphonPGeom({ entree: [G.ab.x, G.ab.y], dn: '1-1/2' });
    G.ARM0 = sg.sortie.x; G.yo = sg.yo; G.armY = function (x) { return G.yo - SL * (x - G.ARM0); };
    G.ARM1 = COL + Math.min(-(P3.R + .15), -(P3.ri - P15.ri) - G.SW - .06); G.yt = G.armY(G.ARM1);
    var ref = F.reseau(donnees(G, conf), { groupes: { haut: gD } }).parId, sip = ref.siphon, san = ref.san;
    var debut = conf ? ref.teV.haut.clone() : sip.sortie.clone(), fin = san.branche.clone();
    var B = brasDetour(ctx, G, debut, fin, conf), aCouper = B.groupes.slice();
    if (conf) aCouper.push(F.tuyau(sip.sortie, ref.teV.bas, '1-1/2', { nom: 'Tuyau ABS 1-1/2" — bras de siphon (court et droit)' }).g);
    B.couper(aCouper);
    /* eau : fin de vidange du bain → drain → siphon → bras (3D, suit les coudes) → colonne */
    var seal = W.eauSiphon(sip), fl = W.flux();
    var gEau = R.groupe(), sh = F.rectArrondi(new THREE.Shape(), 29.1, 14.1, 1.8), geo = new THREE.ExtrudeGeometry(sh, { depth: 1, bevelEnabled: false, curveSegments: 10 });
    geo.rotateX(-Math.PI / 2); geo.translate(XB - 12.4, 0, 0);
    var mEau = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b8cff), transparent: true, opacity: .7, roughness: .1 }));
    gEau.add(new THREE.Mesh(geo, mEau)); R.secMesh(R.shapeGeo([[XB - 26.95, 0], [XB + 2.15, 0], [XB + 2.15, 1], [XB - 26.95, 1]]), R.sec.W, null, gEau);
    gEau.position.y = bain.fondY + .01; gD.add(gEau);
    var nDrain = W.nappe([[XB, bain.fondY], [XB, -1.1], [XB + .26, -1.74], [XB + .9, -2.0], [-.75, -2.0], [-.2, -2.3], [0, -2.9], [0, G.ab.y - .1]], P15.ri, { vitesse: 6 });
    var pathEau = (conf ? [sip.sortie.clone(), V(X_TE, G.armY(X_TE))] : []).concat(B.pts, [san.mouth.clone()]);
    var nBras = W.nappe(pathEau, P15.ri, { vitesse: 2.2, pas: .12 });
    nBras.mesh.material.userData.sansCoupe = true; nBras.mesh.material.clippingPlanes = R.cut ? [B.plan] : [];
    R.crochet({ cut: function (on) { nBras.mesh.material.clippingPlanes = on ? [B.plan] : []; nBras.mesh.material.needsUpdate = true; } });
    var nChute = W.nappe(san.cl.concat([[COL, -12.8]]), san.cl.map(function () { return P15.ri; }).concat([P3.ri]), { vitesse: 8, pas: .25 });
    var sAir = conf ? Math.min(1, (sip.sortie.distanceTo(V(X_TE, G.armY(X_TE))) + .25) / nBras.longueur) : .97;   // part du parcours avant l'arrivée d'air
    var pBub = W.chemin([[0, G.ab.y + .4]].concat(sip.pts.map(function (p) { return [p.x, Math.max(p.y, seal.niveauFlaque !== undefined ? (seal.niveauFlaque + sip.dipY) / 2 : sip.dipY)]; }), [[sip.sortie.x + 1.2, G.armY(sip.sortie.x + 1.2)]]));
    var pAir = conf ? W.chemin([[COL, 19.5], [COL, VENT_Y], ref.tc.mouth].concat(ref.elV.pts.slice().reverse(), [ref.teV.mouth, [X_TE, G.armY(X_TE)], [X_TE - 1.1, G.armY(X_TE - 1.1)]])) : null;
    var etat = { air: false };
    function animer(m, dt) {
      var E = W.emettre, coule = m.qIn > .004, fr = coule ? PH.ecoulementPente({ dn: '1-1/2', pente: 1 / 50, debitLs: m.qIn }).remplissage : 0;
      nDrain.couler(coule, dt); nDrain.maj(function (s) { return nDrain.dans(s) ? Math.min(1, .3 + m.qIn) : 0; }, dt);
      var len = m.phi * sAir, a0 = m.releasing ? sAir - len : 0, a1 = a0 + len;
      nBras.couler(coule || m.phi > .02, dt);
      nBras.maj(function (s) { if (m.phi > .02 && s >= a0 && s <= a1) return 1; return nBras.dans(s) ? Math.max(.1, fr) : 0; }, dt);
      nChute.couler(coule && nBras.fenetre().b > .98, dt);
      nChute.maj(function (s) { return nChute.dans(s) ? .3 + .4 * Math.min(1, m.qIn) : 0; }, dt);
      etat.air = conf && (m.phi > .05 || coule && m.qIn > .2);
      if (etat.air) E(fl.airV, 'v', 18, dt, pAir, 7, .2);
      if (m.airFlow > 0) E(fl.bulle, 'b', Math.min(45, 8 + m.airFlow * .6), dt, pBub, 3, .12);
      var fb = m.basinL / K.BASIN_L; gEau.visible = fb > .01; gEau.scale.y = Math.max(.01, .6 * fb);
      seal.maj(m.hIn, m.hOut);
    }
    /* noms (au toucher et à la fin) */
    [['Baignoire', [-8, 9.4]], ['Colonne de chute', [COL + 3.4, 15]], ['Alimentation en cuivre', [8.8, -9.5]]].forEach(function (l) { R.etiquette(l[0], l[1]); });
    if (conf) R.etiquette("Entrée d'air par l'évent", [X_TE + 3.2, 6.6], { classe: 'val', tag: 'air', visible: function () { return etat.air; } });
    R.diametre('3"', [COL + 1.3, -8]); R.diametre('1-1/2"', [8.6, G.armY(8.6) + .2, ZD - 1.1]);
    if (conf) R.diametre('1-1/4"', [X_TE - .9, 6]);
    /* anneaux orange aux 4 coudes */
    var mAcc = R.cm(new THREE.MeshBasicMaterial({ color: 0xEB6A22, transparent: true, opacity: .9, toneMapped: false })); mAcc.userData.sansCoupe = true; mAcc.clippingPlanes = [];
    var an = R.groupe(); B.coudes.forEach(function (k) { var t = new THREE.Mesh(new THREE.TorusGeometry(P15.R + .22, .07, 8, 32), mAcc); t.position.copy(k.c); t.rotation.x = Math.PI / 2; an.add(t); });
    R.lierTag(an, 'angles');
    var sb = sip.pts.reduce(function (a, b) { return b.y < a.y ? b : a; }).y;
    R.vues({
      piece: { label: 'Baignoire et bras', boite: [-14, sb - 1, COL + 2, 9.5] },
      plan: { label: 'Vue en plan (sous le plancher)', dessus: true, boite: [1.2, ZD - 1.6, COL + 1.2, 1.3], y: G.armY(8), marge: .1 },
      coupe: { label: 'Siphon en coupe (de face)', boite: [-2.6, sb - .5, 4.4, G.ab.y + 1], face: true, profondeur: 0, marge: .22 },
      ensemble: { label: "Vue d'ensemble", boite: [-20, -13, COL + 4, 20] }
    });
    R.ombres(0, -2, 30);
    /* développée réelle du bras (déversoir → arrivée d'air), en m */
    var dev = 0, P0 = [V(G.ARM0 - .45, G.yo)].concat(conf ? [V(X_TE, G.armY(X_TE))] : B.pts);
    for (var i = 1; i < P0.length; i++) dev += P0[i].distanceTo(P0[i - 1]);
    return { animer: animer, siphon: sip, ARM0: G.ARM0, armY: G.armY, devM: dev * Plomb3D.U_MM / 1000, coudes: B.coudes, decor: gD, G: G };
  }

  Plomb3D.register({
    id: 's06', livre: 'C8',
    titre: 'Trop de coudes dans le bras (plus de 135°)',
    article: {
      court: 'Le bras tourne de 135° au plus, en tout',
      no: '2.5.6.3 1)c) et 2)',
      texte: "Dans un bras de siphon, on additionne les angles de tous les coudes. Le total ne doit pas dépasser 135°. Pour une toilette ou un appareil à action siphonique (qui se vide par effet de siphon), la limite est 225°."
    },
    montages: { conforme: 'Évent avant', nonConforme: '4 coudes' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, conf = ctx.montage === 'conforme';
      st.angles = conf ? [] : [45, 45, 45, 45];
      st.total = st.angles.reduce(function (a, b) { return a + b; }, 0);
      st.M = ctx.R ? montage(ctx, conf) : null;
      st.devM = st.M ? st.M.devM : (conf ? .09 : .62);
      st.LM = conf ? st.devM : st.devM + LEQ_45 * st.angles.length;        // longueur équivalente [E]
      st.model = PH.createModel({ event: conf ? PH.eventSelonBras({ longueurM: Math.max(.05, st.devM) }) : { L_M: st.LM, dropMm: 0, kInd: 1, kBack: 1 } });
      st.model.vasquePleine();
      st.verdict = PH.verifierBras({ dn: '1-1/2', longueurM: st.devM, anglesDeg: st.angles }).filter(function (v) { return v.article === '2.5.6.3 1)c)'; })[0];
      st.val = MG.etiquettesSiphon(ctx, st.M ? { siphon: st.M.siphon, ARM0: st.M.ARM0, armY: st.M.armY } : { stub: true });
      if (!ctx.R) return;
      var R = ctx.R, k = st.M.coudes, G = st.M.G;
      R.articleScene('2.5.6.3 1)c)', [-9, 4.6]);
      if (!conf) R.etiquette('4 coudes de 45° = ' + st.total + '° (max. ' + CODE.BRAS_ANGLE_MAX_DEG + '°)', [k[1].c.x + 1, k[1].c.y - 1.6, ZD], { classe: 'val mal', tag: 'angles' });
      else {
        R.surligner([[G.ARM0 - .45, G.yo], [X_TE, G.armY(X_TE)]], 'ok', { texte: 'Bras : environ ' + Math.round(st.devM * 1000) + ' mm, droit (0°)', posTexte: [1.5, G.yo - 2.6] });
        R.etiquette("Après l'évent : tuyau ventilé, les coudes sont permis", [k[1].c.x + 1, k[1].c.y - 1.6, ZD], { classe: 'val', tag: 'angles' });
      }
    },
    step: function (dt, ctx) {
      var st = ctx.state, m = st.model; m.advance(dt);
      if (st.M) st.M.animer(m, dt);
      st.val.maj(m);
    },
    etapes: function (ctx) {
      var st = ctx.state, m = st.model, g = function () { return Math.round(m.restSeal()); };
      var dep = function () { return Math.round(Math.max(0, -m.stats.pMinDisp)); };
      var decor = function (v) { return function () { if (st.M) st.M.decor.visible = v; }; };
      var sb = st.M ? st.M.siphon.pts.reduce(function (a, b) { return b.y < a.y ? b : a; }).y : 0, ZS = [-1.6, sb - .4, 3.4, sb + 4.6];
      if (ctx.montage === 'nonConforme') return [
        { camera: 'piece', duree: 9, etiquettes: ['article', 'angles'], debut: decor(true),
          legende: "Sous le bain, le bras fait un détour autour du tuyau de cuivre : 4 coudes de 45° = 180°. Le maximum est 135° (2.5.6.3 1)c))." },
        { camera: 'plan', duree: 9, etiquettes: ['angles'], debut: decor(false),
          legende: "Vue d'en haut, sous le plancher : le détour autour du cuivre. Les 4 coudes sont avant la colonne, le seul endroit où l'air peut entrer." },
        { camera: 'plan', duree: 12, ralenti: .35, etiquettes: ['pression'], debut: function () { decor(false)(); m.start('sink'); },
          legende: "Fin de la vidange du bain : les derniers litres partent d'un coup. L'eau ralentit à chaque coude et remplit tout le bras.",
          step: function (dt, c) { if (m.stats.rupture) c.ui.legende("Ce bloc d'eau tire comme un piston. Derrière le siphon, ça aspire (" + dep() + " mm d'eau)."); } },
        { camera: 'coupe', duree: 9, ralenti: .5, etiquettes: ['garde'], proteger: ZS, debut: decor(true), attendre: function () { return !m.busy(); },
          legende: "Au siphon : ça aspire l'eau de la garde. Gloup! L'air de la pièce traverse le siphon en bulles." },
        { camera: 'coupe', duree: 10, etiquettes: ['garde'], proteger: ZS,
          legende: function () { return MG.phraseGarde(g()) + '. Les coudes ont ralenti l\'eau (estimation).'; } },
        { camera: 'piece', duree: 8, etiquettes: ['angles'],
          legende: "Solution : un évent avant les coudes, ou au plus 135° dans le bras (ex. 3 coudes de 45°). Voir « Évent avant »." }
      ];
      return [
        { camera: 'piece', duree: 9, etiquettes: ['article', 'surlignage'], debut: decor(true),
          legende: 'Même détour, mais un té de ventilation suit tout de suite le siphon. Le bras est droit : il ne tourne pas du tout (0°). ' + (st.verdict.ok ? 'Conforme.' : 'NON conforme.') },
        { camera: 'plan', duree: 9, etiquettes: ['angles'], debut: decor(false),
          legende: "Vue d'en haut : les 4 coudes sont après l'évent. Ce n'est plus du bras de siphon, c'est du tuyau de vidange ventilé." },
        { camera: 'plan', duree: 12, ralenti: .35, etiquettes: ['air'], debut: function () { decor(false)(); m.start('sink'); },
          legende: "Même fin de vidange. L'eau ralentit encore aux coudes, mais l'air arrive par l'évent, juste derrière le siphon." },
        { camera: 'coupe', duree: 9, ralenti: .5, etiquettes: ['garde'], proteger: ZS, debut: decor(true), attendre: function () { return !m.busy(); },
          legende: "Au siphon : rien ne tire sur la garde d'eau. Le tuyau n'aspire presque pas." },
        { camera: 'coupe', duree: 9, etiquettes: ['garde'], proteger: ZS,
          legende: function () { return MG.phraseGarde(g()) + '.'; } }
      ];
    }
  });
})();
