/* s15 — Siphons interdits (cloche, tambour) et siphon en P (livre C7).
   Décor : salle de bain ancienne vue en coupe (plancher de céramique, sous-plancher, mur carrelé).
   Non conforme : un avaloir à CLOCHE dans le plancher et un siphon à TAMBOUR sous la baignoire, en gros plans de coupe :
   grande cuve où l'eau ralentit (zone morte, dépôts), garde faible ou cloche amovible (passage direct des gaz).
   Conforme : la même baignoire avec un siphon en P 1-1/2" : même section partout, la vidange balaie le U (autonettoyant).
   Physique : vitesses = débit / section (Q ≈ 0,7 L/s : fin de vidange, ordre de grandeur BMS 126 [V] → estimation) ;
   siphon en P : Plomb3D.physics.createModel (vidange, garde résiduelle). */
(function () {
  'use strict';
  var Q = .7;                                    // L/s, fin de vidange d'un appareil (0,67–0,85 L/s, BMS 126) — estimation pour la baignoire
  var U_MM = 50.8, RC_U = 1.6, RP_U = .475;      // cuve et tuyau central du siphon à cloche (modèle 3D, u)
  var XB = 4, XT = 10.6, YT = -5.7, XC = 19.5, YC0 = -2.35, SLOPE = .0208, Y_SP = -1.35;   // baignoire ; tambour ; cloche ; dessous du sous-plancher
  var nf = function (v, d) { return v.toLocaleString('fr-CA', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); };
  var aire = function (rmm) { return Math.PI * rmm * rmm / 1e6; };               // m²
  var lisse = function (x) { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  function vitesses() {
    var A = Plomb3D.ABS;
    return {
      cloche: Q / 1000 / (aire(RC_U * U_MM) - aire(RP_U * U_MM)),
      tambour: Q / 1000 / aire(A['4'].di * 25.4 / 2),
      p: Q / 1000 / aire(A['1-1/2'].di * 25.4 / 2)
    };
  }
  function decor(x0, x1) { return { type: 'decorSalleBain', x0: x0, x1: x1, y: 0, hauteur: 12, profondeur: 9 }; }

  /* ---------------- Non conforme : avaloir à cloche + siphon à tambour sous la baignoire ---------------- */
  function construireInterdits(ctx) {
    var R = ctx.R, F = ctx.F, W = ctx.water, V = R.V, S = ctx.state, M = R.mats;
    var P15 = F.spec('1-1/2'), T = F.spec('4');
    var r0 = F.reseau({ format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
      { type: 'sol', y: -9 }, decor(-26, XC - 1.9),
      { id: 'bt', type: 'baignoire', x: XB, y: 0, siphon: false, nom: 'Baignoire encastrée (drain + trop-plein)' }
    ] }).parId;
    var ab = r0.bt.about;
    /* bout de plancher à droite de l'avaloir (le plancher est percé pour le corps de l'avaloir à cloche) */
    var gP = R.part('Plancher de céramique (percé pour l\'avaloir)');
    F.boxPart(XC + 1.9, XC + 6, -.35, 0, 9, M.ceram, R.sec.G, gP);
    R.secMesh(R.shapeGeo([[XC + 1.9, -1.35], [XC + 6, -1.35], [XC + 6, -.35], [XC + 1.9, -.35]]), R.sec.Bo, null, gP);
    /* --- siphon à tambour (dessiné ici pour que la coupe montre l'entrée basse et la sortie haute) --- */
    var xt = XT, yt = YT, H = 3.4, yin = yt + .7, yout = yt + H - .7, It = F.frame(V(xt, 0), V(0, 1));
    var gT = R.part('Siphon à tambour 4" (interdit sauf comme intercepteur)');
    F.lathe([[0, yt], [T.R, yt], [T.R, yt + H], [T.ri, yt + H], [T.ri, yt + .12], [0, yt + .12]], It, gT, { sec: null });
    var rp = P15.R + .02, B = R.sec.B;
    [[[xt - T.R, yt], [xt + T.R, yt], [xt + T.R, yt + .12], [xt - T.R, yt + .12]],
      [[xt - T.R, yt + .12], [xt - T.ri, yt + .12], [xt - T.ri, yin - rp], [xt - T.R, yin - rp]], [[xt - T.R, yin + rp], [xt - T.ri, yin + rp], [xt - T.ri, yt + H], [xt - T.R, yt + H]],
      [[xt + T.ri, yt + .12], [xt + T.R, yt + .12], [xt + T.R, yout - rp], [xt + T.ri, yout - rp]], [[xt + T.ri, yout + rp], [xt + T.R, yout + rp], [xt + T.R, yt + H], [xt + T.ri, yt + H]]]
      .forEach(function (q) { R.secMesh(R.shapeGeo(q), B, null, gT); });
    F.lathe([[0, yt + H], [T.rh + .05, yt + H], [T.rh + .05, yt + H + .3], [0, yt + H + .3]], It, R.part('Couvercle vissé du siphon à tambour (joint d\'étanchéité)'), { mat: M.metal, sec: R.sec.G });
    var r = F.reseau({ unite: 'u', pieces: [
      { id: 'cT', type: 'coude', centre: [ab.x, yin], de: [0, -1], vers: [1, 0], dn: '1-1/2', rayon: 'grand', nom: 'Coude 90° ABS 1-1/2" CF' },
      { type: 'tuyau', de: [ab.x, ab.y], a: 'cT.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — vidange de la baignoire' },
      { type: 'tuyau', de: 'cT.p2', a: [xt - T.ri, yin], dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — entrée basse du tambour' },
      { type: 'tuyau', de: [xt + T.ri, yout], a: [15.6, yout], dn: '1-1/2', role: 'sortie haute du siphon à tambour', bout: true },
      { type: 'crochet', en: [14.2, yout], dn: '1-1/2', yAppui: Y_SP }
    ] }).parId;
    var yNT = yout - P15.ri;
    W.niveauCylindre({ x: xt, rayon: T.ri - .015, yBas: yt + .12 }).maj(yNT);
    S.depT = depot(ctx, xt, yt + .12, 0, T.ri - .03);
    S.nInT = W.nappe([[ab.x, ab.y]].concat(r.cT.pts, [[xt - .3, yin]]), P15.ri, { vitesse: 2.5 });
    S.nOutT = W.nappe([[xt + .3, yout], [15.4, yout]], P15.ri, { vitesse: 2.5 });

    /* --- avaloir à cloche dans le plancher (noyau) + sortie --- */
    var c = F.siphonCloche({ centre: [XC, YC0], nom: 'Avaloir à cloche (siphon à cloche, interdit)' }), x = XC;
    var cloche = null; R.root.traverse(function (o) { if (o.userData && /^Cloche amovible/.test(o.userData.part || '')) cloche = o; });
    S.cloche = cloche;
    var rc = F.reseau({ unite: 'u', pieces: [
      { id: 'elC', type: 'coude', centre: [x, -6.4], de: [0, -1], vers: [1, -SLOPE], dn: '1-1/2', rayon: 'grand' },
      { type: 'tuyau', de: [x, c.sortie.y], a: 'elC.p1', dn: '1-1/2', role: 'sortie du siphon à cloche' },
      { type: 'tuyau', de: 'elC.p2', a: { depuis: 'elC.p2', dir: [1, -SLOPE], jusquaX: 26 }, dn: '1-1/2', role: 'vers le collecteur', bout: true },
      { type: 'crochet', en: { depuis: 'elC.p2', dir: [1, -SLOPE], jusquaX: 24 }, dn: '1-1/2', yAppui: Y_SP }
    ] }).parId;
    // eau de la cuve au repos : même niveau dehors et dedans la cloche (débordement du tuyau central) ; jamais dans la paroi de la cloche
    var I = F.frame(V(x, 0), V(0, 1)), yN = c.niveauY, yF = c.fondY, yCb = c.clocheBasY, gW = R.groupe(), op = { mat: M.water, sec: null, edges: false };
    F.lathe([[RP_U + .01, yF], [RC_U - .01, yF], [RC_U - .01, yCb], [RP_U + .01, yCb]], I, gW, op);
    F.lathe([[RP_U + .01, yCb], [.99, yCb], [.99, yN], [RP_U + .01, yN]], I, gW, op);
    F.lathe([[1.09, yCb], [RC_U - .01, yCb], [RC_U - .01, yN], [1.09, yN]], I, gW, op);
    [1, -1].forEach(function (s) {
      var X = function (rr) { return x + s * rr; };
      [[[X(RP_U), yF], [X(RC_U), yF], [X(RC_U), yCb], [X(RP_U), yCb]], [[X(RP_U), yCb], [X(1.0), yCb], [X(1.0), yN], [X(RP_U), yN]], [[X(1.08), yCb], [X(RC_U), yCb], [X(RC_U), yN], [X(1.08), yN]]]
        .forEach(function (q) { R.secMesh(R.shapeGeo(q), R.sec.W, null, gW); });
    });
    S.gW = gW;
    S.depC = depot(ctx, x, yF, RP_U + .02, RC_U - .02);
    // nappes : l'eau entre par les fentes de la grille, descend ENTRE la cloche et la cuve, ressort dans le tuyau central
    S.nInC = W.nappe([[x - 1.34, YC0 + 2.12], [x - 1.34, yN + .05]], .2, { vitesse: 2 });
    S.nOutC = W.nappe([[x, yN - .05], [x, c.sortie.y], rc.elC.p1].concat(rc.elC.pts.slice(1, -1), [rc.elC.p2, [25.8, rc.elC.p2.y - SLOPE * (25.8 - rc.elC.p2.x)]]), P15.ri, { vitesse: 4 });
    S.pGazC = W.chemin([[x, c.sortie.y - .6], [x, yN], [x + .15, .6], [x - .5, 4.5]]);
    S.clocheY0 = c.clocheBasY;

    /* --- étiquettes --- */
    S.croix = [R.croix([x, YC0 + 1.1], 2.2), R.croix([xt, yt + 1.7], 2.4)];
    R.articleScene('2.2.3.1 4) et 5)', [XC + 2, 6.5]);
    R.etiquette('Avaloir à cloche', [x + 1, 2.8]);
    R.etiquette('Siphon à tambour 4"', [xt - 1, -7.6]);
    R.etiquette('Cloche amovible', [x - 3.6, .9], { tag: 'cloche' });
    var gC = Math.round((c.niveauY - c.clocheBasY) * U_MM);
    S.gardeC = gC;
    R.etiquette('Garde : environ ' + gC + ' mm (exemple)', [x - 4, yCb + .2], { classe: 'val mal', tag: 'gardeC' });
    R.etiquette('Dans la cuve : environ ' + nf(S.v.cloche, 2) + ' m/s (estimation)', [x - 4.2, yF - 1.2], { classe: 'val mal', tag: 'vitC' });
    R.etiquette('Dépôts : zone morte', [x + 3, yF - .4], { classe: 'val', tag: 'depC' });
    R.etiquette('Sans cloche : aucune garde', [x - 4, -1.3], { classe: 'val mal', tag: 'gaz' });
    R.etiquette('Dans le tambour : environ ' + nf(S.v.tambour, 2) + ' m/s (estimation)', [xt - 4.6, yt + 1.4], { classe: 'val mal', tag: 'vitT' });
    R.etiquette('Dépôts au fond : il ne se nettoie pas tout seul', [xt + 1, yt - .9], { classe: 'val', tag: 'depT' });
    R.etiquette('Couvercle vissé : joint à garder étanche', [xt + 1.5, -.9], { classe: 'val', tag: 'couv' });
    R.diametre('1-1/2"', [ab.x - 1, yin + 1.3]); R.diametre('4"', [xt + 2, yt + .6], { tag: 'dn' });
    R.ombres(10, -2, 22);
    R.vues({
      intro: { label: 'Salle de bain ancienne', boite: [-3, -7.6, XC + 6, 8], marge: .04 },
      cloche: { label: 'Avaloir à cloche (coupe)', boite: [XC - 3.3, -4.4, XC + 4.3, 1.7], marge: .07, face: true, profondeur: 0 },
      tambour: { label: 'Siphon à tambour (coupe)', boite: [ab.x - 1.2, yt - 1.1, xt + 4.2, -.7], marge: .07, face: true, profondeur: 0 }
    });
  }

  /* Couche de dépôts (brune) au fond d'un réservoir : hauteur réglée par l'échelle (aucune géométrie recréée) */
  function depot(ctx, x, yBas, r0, r1) {
    var R = ctx.R, F = ctx.F, g = R.part('Dépôts (savon, cheveux, sable)');
    g.position.set(x, yBas, .03);   // devant la face coupée de l'eau
    var prof = r0 > 0 ? [[r0, 0], [r1, 0], [r1, 1], [r0, 1]] : [[0, 0], [r1, 0], [r1, 1], [0, 1]];
    F.lathe(prof, F.frame([0, 0], [0, 1]), g, { mat: R.mats.debris, sec: null, edges: false });
    (r0 > 0 ? [[[r0, 0], [r1, 0], [r1, 1], [r0, 1]], [[-r1, 0], [-r0, 0], [-r0, 1], [-r1, 1]]] : [[[-r1, 0], [r1, 0], [r1, 1], [-r1, 1]]])
      .forEach(function (q) { R.secMesh(R.shapeGeo(q), R.sec.D, null, g); });
    g.scale.y = .001; g.visible = false;
    return { maj: function (h) { g.visible = h > .01; g.scale.y = Math.max(.001, h); } };
  }

  /* ---------------- Conforme : la même baignoire avec un siphon en P ---------------- */
  function construireP(ctx) {
    var R = ctx.R, F = ctx.F, W = ctx.water, V = R.V, S = ctx.state, P15 = F.spec('1-1/2'), THREE = ctx.THREE;
    var r = F.reseau({ format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
      { type: 'sol', y: -9 }, decor(-26, 20),
      { id: 'bt', type: 'baignoire', x: XB, y: 0, siphon: true, nom: 'Baignoire encastrée (drain + trop-plein)' },
      { type: 'tuyau', de: 'bt.sortie', a: { depuis: 'bt.sortie', dir: [1, -SLOPE], jusquaX: 16 }, dn: '1-1/2', role: 'bras de siphon (pente 2 %)', bout: true },
      { type: 'crochet', en: { depuis: 'bt.sortie', dir: [1, -SLOPE], jusquaX: 13.5 }, dn: '1-1/2', yAppui: Y_SP }
    ] }).parId;
    var bt = r.bt, sip = bt.siphon, ab = bt.about;
    S.seal = W.eauSiphon(sip);
    // eau de la baignoire (couche mince qui baisse) : une boîte, mise à l'échelle (aucune géométrie recréée)
    var xt = XB + 2.6 - 15, gB = R.part('Eau de la baignoire');
    var mB = new THREE.Mesh(new THREE.BoxGeometry(28.6, 1, 13.6), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x4ea6ff), transparent: true, opacity: .45, roughness: .1, depthWrite: false })));
    mB.position.set(xt, bt.fondY + .5, 0); gB.add(mB); S.bain = { m: mB, y0: bt.fondY };
    var xo = XB + 2.25 + 1.0;
    S.nAbout = W.nappe([[XB, .3], [XB, -2.0], [xo, -2.0], [xo, ab.y]], P15.ri, { vitesse: 5 });
    S.nBras = W.nappe([[sip.sortie.x, sip.yo], [15.8, sip.yo - SLOPE * (15.8 - sip.sortie.x)]], P15.ri, { vitesse: 3 });
    /* 9 déc. : la nappe « nTrap » (pleine section sur tout le siphon, par-dessus l'eau du siphon) est retirée : elle restait
       pleine jusqu'à la couronne pendant le filet de fin de vidange. eauSiphon dessine déjà l'eau qui traverse le U. */
    S.vid = ctx.montages.vidange(ctx, { about: S.nAbout, bras: S.nBras, rBras: P15.ri, zone: null });
    // résidus au fond du U : petite masse brune qui sera balayée le long du siphon
    var low = 0; sip.pts.forEach(function (p, i) { if (p.y < sip.pts[low].y) low = i; });
    var path = sip.pts.slice(low).concat([V(15.4, sip.yo - SLOPE * (15.4 - sip.sortie.x))]);
    S.cheminDep = W.chemin(path.map(function (p) { return [p.x, p.y - P15.ri * .62]; }));
    var gD = R.part('Résidus (savon, cheveux) au fond du siphon'), mD = new THREE.Mesh(new THREE.SphereGeometry(P15.ri * .55, 14, 10), R.mats.debris);
    mD.scale.set(1.5, .55, 1); S.cheminDep.at(0, mD.position); gD.add(mD); gD.visible = false; S.dep = { g: gD, m: mD, t: 0 };
    S.tmp = V(0, 0);
    var yb = sip.dipY - 2 * P15.ri;
    R.articleScene('2.2.3.1 1)a)', [xo - 8, -3.5]);
    R.etiquette('Siphon en P ABS 1-1/2" CF', [xo + 4.5, yb - .6]);
    S.labG = R.etiquette('Garde 50 mm', [xo - 4.2, (sip.dipY + sip.weirY) / 2], { classe: 'val ok', tag: 'garde' });
    S.labVP = R.etiquette('Dans le siphon : environ ' + nf(S.v.p, 1) + ' m/s (estimation)', [xo + 5, sip.yo + 1.2], { classe: 'val ok', tag: 'vitP' });
    R.etiquette('Résidus au fond du siphon', [xo + 4, yb - .8], { classe: 'val', tag: 'depP' });
    R.diametre('1-1/2"', [12, sip.yo + .9]);
    R.ombres(6, -1, 18);
    R.vues({
      intro: { label: 'Baignoire et siphon en P', boite: [XB - 7, yb - 1.2, 16.5, 6], marge: .04 },
      siphon: { label: 'Siphon en P (coupe)', boite: [xo - 4.6, yb - 1.2, xo + 6.4, .6], marge: .07, face: true, profondeur: 0 }
    });
  }

  Plomb3D.register({
    id: 's15', livre: 'C7',
    titre: "Siphons interdits (cloche, tambour) et siphon en P",
    article: {
      court: "Siphon à cloche interdit; siphon à tambour interdit (sauf intercepteur)",
      no: "2.2.3.1 4) et 5)",
      texte: "Le siphon à cloche est interdit. Le siphon à tambour est interdit aussi, sauf s'il sert d'intercepteur (un appareil qui retient des déchets, comme la graisse ou le sable)."
    },
    montages: { conforme: 'Siphon en P', nonConforme: 'Cloche et tambour' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var S = ctx.state; S.v = vitesses(); S.hC = 0; S.hT = 0; S.flowC = false; S.flowT = false; S.lift = 0; S.gaz = false;
      if (ctx.montage === 'conforme') {
        S.model = ctx.physics.createModel({ event: 'pres' }); S.model.vasquePleine();
        if (ctx.R) construireP(ctx);
      } else if (ctx.R) construireInterdits(ctx);
    },

    step: function (dt, ctx) {
      var S = ctx.state;
      if (S.model) {   // ---- siphon en P ----
        var m = S.model; m.advance(dt);
        if (!ctx.R) return;
        var plein = m.qIn > .15, fb = m.basinL / ctx.physics.K.BASIN_L;
        S.bain.m.visible = fb > .01; S.bain.m.scale.y = Math.max(.01, 1.6 * fb); S.bain.m.position.y = S.bain.y0 + .8 * fb;
        S.vid.maj(m, dt);   // 9 déc. : rendu commun (vitesses réelles)
        S.seal.maj(m.hIn, m.hOut);
        var d = S.dep; d.g.visible = S.montrerDep && d.t < 1;
        if (S.montrerDep && plein && d.t < 1) d.t = Math.min(1, d.t + dt / 2.2);
        if (d.g.visible) { S.cheminDep.at(Math.min(1, d.t), S.tmp); d.m.position.copy(S.tmp); d.m.scale.set(1.5 * (1 - .7 * d.t), .55 * (1 - .6 * d.t), 1 - .6 * d.t); }
        var g = Math.round(m.seal()); S.labG.setTexte('Garde ' + g + ' mm');
        var cl = 'lab val ' + (g >= 38 ? 'ok' : ''); if (S.labG.e.className !== cl) S.labG.e.className = cl;
        return;
      }
      // ---- cloche et tambour : dépôts qui s'accumulent pendant l'écoulement lent ----
      if (S.flowC) S.hC = Math.min(.42, S.hC + dt * .045);
      if (S.flowT) S.hT = Math.min(.55, S.hT + dt * .05);
      ctx.ui.alerte(S.gaz ? "Gaz d'égout dans la pièce!" : null);
      if (!ctx.R) return;
      S.depC.maj(S.hC); S.depT.maj(S.hT);
      S.nInC.couler(S.flowC, dt); S.nInC.maj(function (s) { return S.nInC.dans(s) ? .35 : 0; }, dt);
      S.nOutC.couler(S.nInC.livre(), dt);   /* 9 déc. : la cuve déborde quand l'eau y arrive (avant : la sortie coulait en même temps que l'entrée) */
      S.nOutC.maj(function (s) { return S.nOutC.dans(s) ? .3 : 0; }, dt);
      S.nInT.couler(S.flowT, dt); S.nInT.maj(function (s) { return S.nInT.dans(s) ? .45 : 0; }, dt);
      S.nOutT.couler(S.nInT.livre(), dt);   /* 9 déc. : idem pour le tambour */
      S.nOutT.maj(function (s) { return S.nOutT.dans(s) ? .4 : 0; }, dt);
      if (S.cloche) {   // cloche : soulevée droit, déplacée de côté, puis déposée À PLAT sur le plancher (rien ne flotte)
        var l = S.lift, up = 2.9, poseY = -S.clocheY0 + .02;     // poseY : bas de la jupe sur le plancher (y = 0)
        var a = lisse(l / .35), b = lisse((l - .35) / .35), c = lisse((l - .7) / .3);
        S.cloche.position.set(3.6 * b, up * a + (poseY - up) * c, 0);
      }
      if (S.gaz) ctx.water.emettre(ctx.water.flux().gaz, 'g', 12, dt, S.pGazC, 1.5, .5);
    },

    etapes: function (ctx) {
      var S = ctx.state, v = S.v;
      var croix = function (on) { return function () { (S.croix || []).forEach(function (c) { c.montrer(on); }); }; };
      if (ctx.montage === 'nonConforme') return [
        { camera: 'intro', duree: 10, debut: croix(true), etiquettes: ['article', 'croix'],
          legende: "Salle de bain ancienne : avaloir à cloche dans le plancher, siphon à tambour sous la baignoire. Les deux sont interdits (2.2.3.1 4) et 5))." },
        { camera: 'cloche', duree: 12, debut: function () { S.flowC = true; }, etiquettes: ['gardeC'],
          legende: "L'eau passe entre la cuve et la cloche, sous le bord de la cloche, puis tombe dans le tuyau du centre. La garde est faible : environ " + (S.gardeC || 36) + " mm (exemple)." },
        { camera: 'cloche', duree: 10, etiquettes: ['vitC', 'depC'],
          legende: "Dans la grande cuve, l'eau ralentit (environ " + nf(v.cloche, 2) + " m/s, estimation). Les déchets se déposent au fond : c'est une zone morte (l'eau n'y bouge presque pas)." },
        { camera: 'cloche', duree: 12, ralenti: .6, debut: function () { S.flowC = false; S.tL = 0; },
          step: function (dt) { S.tL += dt; S.lift = Math.min(1, S.tL / 5); if (S.lift >= .35) S.gaz = true; }, etiquettes: ['gaz'],
          legende: "Pour nettoyer, on enlève la cloche : il n'y a plus de garde du tout. Les odeurs d'égout montent par le tuyau du centre." },
        { camera: 'tambour', duree: 12, debut: function () { S.gaz = false; S.flowT = true; }, etiquettes: ['vitT', 'depT'],
          legende: "Tambour : l'eau entre en bas d'un cylindre de 4 po et sort en haut. Elle y passe très lentement (environ " + nf(v.tambour, 2) + " m/s, estimation)." },
        { camera: 'tambour', duree: 9, debut: function () { S.flowT = false; }, etiquettes: ['couv'],
          legende: "Le tambour ne se nettoie pas tout seul : les dépôts restent au fond. Son couvercle vissé doit aussi rester étanche, sinon les odeurs passent." },
        { camera: 'intro', duree: 10, debut: croix(true), etiquettes: ['article', 'croix'],
          legende: "Cloche : interdite (2.2.3.1 4)). Tambour : interdit, sauf comme intercepteur (2.2.3.1 5)). Voir « Siphon en P »." }
      ];
      var m = S.model, MG = ctx.montages, reste = function () { return Math.round(m.restSeal()); };
      return [
        { camera: 'intro', duree: 9, etiquettes: ['article', 'garde'],
          legende: "Montage conforme : la baignoire se vide dans un siphon en P 1-1/2 po. Même diamètre partout, garde de 50 mm (2.2.3.1 1)a))." },
        { camera: 'siphon', duree: 7, debut: function () { S.montrerDep = true; }, etiquettes: ['depP'],
          legende: "Avec le temps, des résidus (savon, cheveux) se déposent au fond du siphon." },
        { camera: 'siphon', duree: 12, ralenti: .4, debut: function () { m.start('sink'); }, etiquettes: ['vitP'],
          legende: "On vide la baignoire. L'eau remplit le siphon et passe vite (environ " + nf(v.p, 1) + " m/s, estimation). Elle balaie le fond : le siphon se nettoie tout seul." },
        { camera: 'siphon', duree: 6, attendre: function () { return !m.busy(); }, etiquettes: ['garde'],
          legende: "Fin de la vidange : la dernière eau remplit de nouveau le siphon." },
        { camera: 'intro', duree: 9, etiquettes: ['garde', 'article'],
          legende: function () { return MG.phraseGarde(reste()) + '. Passage lisse, sans zone morte.'; } }
      ];
    }
  });
})();
