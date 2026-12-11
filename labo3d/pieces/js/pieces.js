/* =====================================================================
   Ventilation3D.pieces — Pièces de chauffage 3D : six petites pièces d'un
   réseau de chauffage à eau chaude, vues de près, modèles GÉNÉRIQUES
   (aucune marque) : circulateur, vase d'expansion, soupape de sûreté,
   purgeur d'air, vanne mélangeuse 3 voies, clapet antiretour,
   + deux commandes électriques (9 déc.) : aquastat à immersion, relais de commutation.
   Une seule pièce à l'écran à la fois : C3.pieces.construire(E, id).
   Repère : le plan de coupe est le plan Z = 0 (on garde Z ≤ 0, la caméra
   regarde depuis +Z). Chaque modèle est dessiné autour de l'origine d'un
   groupe G posé à la hauteur Y0 (plancher = 0). Unités libres (≈ 1 unité
   = quelques millimètres, proportions simplifiées pour l'enseignement).
   Corps creux : une « peau » pleine (face de coupe hachurée par le moteur)
   + une « doublure » (paroi intérieure du passage d'eau, vue du dedans).
   Chaque pièce : groupe E.piece(id) ; trajet d'éclatement userData.chemin =
   [[début, fin, dx, dy, dz], …] (t de 0 à 1, déplacements cumulés).
   (Espace de noms « Ventilation3D » conservé : le moteur 3D est repris de l'échangeur d'air.)
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';

  /* ---------- Outils de modelage communs ---------- */
  function outils(E, Y0) {
    var T = E.THREE, V = E.V, PI = Math.PI;
    var G = new T.Group(); G.position.y = Y0; E.root.add(G);
    var K = { T: T, V: V, PI: PI, G: G, Y0: Y0, mobiles: [], amovibles: [], libres: [], mCoupe: [], cadres: {}, ancres: [] };
    function v2(p) { return new T.Vector2(Math.max(0, p[0]), p[1]); }
    K.orienter = function (g, axe) { if (axe === 'x') g.rotateZ(-PI / 2); else if (axe === 'z') g.rotateX(PI / 2); return g; };
    /* solide de révolution : profil [[rayon, position sur l'axe], …] parcouru dans le sens antihoraire (matière à gauche) */
    K.tour = function (pts, axe, seg) { return K.orienter(new T.LatheGeometry(pts.map(v2), seg || 40), axe || 'y'); };
    K.clos = function (pts) { return pts.concat([pts[0]]); };
    K.cyl = function (r, h, axe, seg, ouvert) { return K.orienter(new T.CylinderGeometry(r, r, h, seg || 28, 1, !!ouvert), axe || 'y'); };
    K.filet = function (r, a, b, pas, prof) {   // filets : profil en dents de scie entre a et b
      var o = [], n = Math.max(2, Math.round(Math.abs(b - a) / pas)), i;
      for (i = 0; i <= n; i++) o.push([r - (i % 2 ? prof : 0), a + (b - a) * i / n]);
      return o;
    };
    K.tube = function (pts, r, seg, rad) {
      var c = new T.CatmullRomCurve3(pts.map(function (p) { return V(p[0], p[1], p[2] || 0); }), false, 'catmullrom', .3);
      return new T.TubeGeometry(c, seg || 40, r, rad || 16, false);
    };
    K.ressort = function (r, h, tours, rf) {
      var p = [], n = tours * 14, i;
      for (i = 0; i <= n; i++) { var a = i / 14 * 2 * PI; p.push(V(r * Math.cos(a), h * i / n, r * Math.sin(a))); }
      return new T.TubeGeometry(new T.CatmullRomCurve3(p), n * 2, rf, 6, false);
    };
    K.tore = function (R, r, axe, seg) { var g = new T.TorusGeometry(R, r, 10, seg || 48); if (axe === 'x') g.rotateY(PI / 2); else if (axe === 'y') g.rotateX(PI / 2); return g; };
    /* m : pièce coupée par le plan de coupe ; e : pièce laissée entière (mécanisme) */
    K.m = function (geo, type, par, o) { o = o || {}; o.plan = 'z'; return E.mesh(geo, type, par, o); };
    K.e = function (geo, type, par, o) { return E.mesh(geo, type, par, o || {}); };
    K.matiere = function (m, coupe) { K.libres.push(m); if (coupe !== false) K.mCoupe.push(m); return m; };
    var matD = {};
    K.doublure = function (geo, coul, par, pos) {   // paroi intérieure d'un passage (vue du dedans)
      if (!matD[coul]) matD[coul] = K.matiere(new T.MeshStandardMaterial({ color: new T.Color(coul).convertSRGBToLinear(), roughness: .55, metalness: .45, side: T.BackSide }));
      var m = new T.Mesh(geo, matD[coul]); m.receiveShadow = true; if (pos) m.position.set(pos[0], pos[1], pos[2]); par.add(m); return m;
    };
    K.trou = function (par, r, pos, axe) { return K.m(K.cyl(r, .06, axe, 24), 'noirMat', par, { pos: pos, aretes: false, ombre: false, cap: false }); };
    K.piece = function (id, par) { return E.piece(id, par || G); };
    K.mobile = function (g, chemin) { g.userData.chemin = chemin; g.userData.base = g.position.clone(); K.mobiles.push(g); return g; };
    K.ancre = function (g, x, y, z) { K.ancres.push([g, x, y, z || 0]); };
    /* surface de révolution (axe Y) dont le profil change pendant l'animation : n points, seg secteurs */
    K.dyn = function (n, seg) {
      var g = new T.BufferGeometry(), pos = new Float32Array(n * (seg + 1) * 3), idx = [], i, j;
      for (i = 0; i < seg; i++) for (j = 0; j < n - 1; j++) { var a = i * n + j, b = (i + 1) * n + j; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      g.setIndex(idx); g.setAttribute('position', new T.BufferAttribute(pos, 3));
      g.userData.maj = function (pts, normales) {
        var k = 0;
        for (i = 0; i <= seg; i++) { var ph = i / seg * 2 * PI, s = Math.sin(ph), c = Math.cos(ph); for (j = 0; j < n; j++) { pos[k++] = pts[j][0] * s; pos[k++] = pts[j][1]; pos[k++] = pts[j][0] * c; } }
        g.attributes.position.needsUpdate = true; if (normales) g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
      };
      return g;
    };
    K.fin = function (extra) {
      var b = new T.Box3(), mod = { K: K, G: G, Y0: Y0, mobiles: K.mobiles, amovibles: K.amovibles, libres: K.libres, mCoupe: K.mCoupe, cadres: K.cadres };
      E.root.updateMatrixWorld(true);
      K.mobiles.forEach(function (g) { b.setFromObject(g); g.userData.centre0 = g.parent.worldToLocal(b.getCenter(V(0, 0, 0))); });
      E.pieces.forEach(function (g) { b.setFromObject(g); g.userData.c0 = b.getCenter(V(0, 0, 0)); g.userData.p0 = g.getWorldPosition(V(0, 0, 0)); });
      K.ancres.forEach(function (a) { a[0].userData.c0 = V(a[1], a[2] + Y0, a[3]); });
      Object.keys(extra || {}).forEach(function (k) { mod[k] = extra[k]; });
      return mod;
    };
    return K;
  }

  /* ====================================================================
     1. CIRCULATEUR À ROTOR NOYÉ — axe du moteur = X (moteur à droite),
        tuyauterie verticale : l'eau entre par la bride du bas, sort par celle du haut.
     ==================================================================== */
  function circulateur(E) {
    var K = outils(E, 32), T = K.T, V = K.V, PI = K.PI, FONTE = 0x5c6268, i, p;
    function ovale(rx, rz, ep) {   // bride ovale à deux boulons (dans le plan XZ, épaisseur vers +Y)
      var s = new T.Shape(); s.absellipse(0, 0, rx, rz, 0, 2 * PI, false, 0);
      [-1, 1].forEach(function (k) { var h = new T.Path(); h.absarc(k * 6.3, 0, .85, 0, 2 * PI, true); s.holes.push(h); });
      var g = new T.ExtrudeGeometry(s, { depth: ep, bevelEnabled: false, curveSegments: 20 }); g.rotateX(-PI / 2); return g;
    }
    /* corps de fonte : volute, chambre d'aspiration, deux cols et leurs brides */
    var gC = K.piece('corps');
    var ASP = [[0, -16.6], [0, -13.5], [-2.2, -10.6], [-5.2, -8.2], [-6, -5.5], [-6, -4.7]];
    K.m(K.tour([[0, -4.5], [8.5, -4.5], [11, -3.4], [11.6, 0], [11, 3], [10, 4.5], [0, 4.5]], 'x', 56), 'fonte', gC);
    K.m(K.tour([[0, -11.2], [5.2, -11.2], [6.6, -9.8], [6.6, -4], [0, -4]], 'x', 40), 'fonte', gC);
    K.m(K.tube(ASP, 4.4, 40, 20), 'fonte', gC);
    K.m(K.cyl(4.4, 7.4, 'y', 32), 'fonte', gC, { pos: [0, 13, 0] });
    K.m(ovale(8.6, 5.2, 1.5), 'fonte', gC, { pos: [0, 16.5, 0] });
    K.m(ovale(8.6, 5.2, 1.5), 'fonte', gC, { pos: [0, -18, 0] });
    K.doublure(K.tour([[3.4, -3], [9.4, -3], [10.1, -1.2], [10.1, 1.5], [9.4, 3], [0, 3]], 'x', 48), FONTE, gC);
    K.doublure(K.tour([[0, -9.6], [4.6, -9.6], [4.6, -4.4], [3.4, -4], [3.4, -3]], 'x', 36), FONTE, gC);
    K.doublure(K.tube([[0, -18.2]].concat(ASP.slice(1)), 3, 40, 20), FONTE, gC);
    K.doublure(K.cyl(3, 8.8, 'y', 28, true), FONTE, gC, [0, 13.8, 0]);
    K.mobile(gC, []);
    /* contre-brides de la tuyauterie, joints plats, boulons */
    var gB = K.piece('brides');
    [1, -1].forEach(function (s) {
      var g = new T.Group(); gB.add(g); g.scale.y = s;
      K.m(ovale(8.4, 5, .55), 'joint', g, { pos: [0, 17.9, 0] });   // mord de 0,1 dans les deux brides : plus de faces confondues (scintillement)
      K.m(ovale(8.6, 5.2, 1.5), 'galva', g, { pos: [0, 18.35, 0] });
      K.m(K.cyl(3.6, 6.6, 'y', 28), 'acier', g, { pos: [0, 23.1, 0] });
      K.doublure(K.cyl(3, 8.2, 'y', 24, true), 0x8a9097, g, [0, 22.35, 0]);
      K.trou(g, 3, [0, 26.42, 0], 'y');
      [-6.3, 6.3].forEach(function (x) {
        K.e(K.cyl(.7, 6.4, 'y', 12), 'tige', g, { pos: [x, 17.9, 0] });
        K.e(K.cyl(1.35, 1, 'y', 6), 'acier', g, { pos: [x, 15.9, 0] });
        K.e(K.cyl(1.35, 1, 'y', 6), 'acier', g, { pos: [x, 20.4, 0] });
      });
      K.mobile(g, [[0, .35, 0, 9 * s, 0]]);
    });
    /* roue (impulseur) : flasque arrière, aubes, flasque avant percé au centre (l'œil) */
    var gR = K.piece('roue'), rI = new T.Group(); gR.add(rI);
    K.e(K.cyl(8.6, .6, 'x', 40), 'laiton', rI, { pos: [2.2, 0, 0] });
    K.e(K.tour(K.clos([[3.6, -2.7], [8.6, -2.7], [8.6, -2.2], [3.6, -2.2]]), 'x', 40), 'laiton', rI);
    K.e(K.cyl(1.9, 3.6, 'x', 20), 'laiton', rI, { pos: [.4, 0, 0] });
    for (i = 0; i < 7; i++) { p = new T.Group(); p.rotation.x = i / 7 * 2 * PI; rI.add(p); K.e(new T.BoxGeometry(4.2, 5.6, .45), 'laiton', p, { pos: [-.1, 5.6, 0] }).rotation.x = .75; }
    K.mobile(gR, [[.15, .9, 6, 0, 0]]);
    /* rotor et arbre (ils baignent dans l'eau), paliers de céramique */
    var gT = K.piece('rotor'), tI = new T.Group(); gT.add(tI);
    K.e(K.cyl(.8, 21.8, 'x', 16), 'tige', tI, { pos: [9.7, 0, 0] });
    K.e(K.cyl(3.5, 10, 'x', 32), 'usine', tI, { pos: [13, 0, 0] });
    for (i = 0; i < 12; i++) { p = new T.Group(); p.rotation.x = i / 12 * 2 * PI; tI.add(p); K.e(new T.BoxGeometry(9.2, .14, .5), 'cuivre', p, { pos: [13, 3.5, 0], aretes: false }); }
    K.e(K.tour(K.clos([[.8, 5.6], [2, 5.6], [2, 6.8], [.8, 6.8]]), 'x', 20), 'ceram', tI);
    K.e(K.tour(K.clos([[.8, 19.3], [1.7, 19.3], [1.7, 20.3], [.8, 20.3]]), 'x', 20), 'ceram', tI);
    K.mobile(gT, [[.15, .9, 14, 0, 0]]);
    /* joint torique */
    var gJ = K.piece('joint');
    K.m(K.tore(9.7, .45, 'x'), 'noir', gJ, { pos: [4.5, 0, 0], aretes: false });
    K.mobile(gJ, [[.15, .9, 31, 0, 0]]);
    /* chemise : sépare l'eau (dedans) du bobinage (dehors) */
    var gCh = K.piece('chemise');
    K.m(K.tour(K.clos([[1.2, 4.5], [10.4, 4.5], [10.4, 5.3], [4.5, 5.3], [4.5, 21.2], [0, 21.2], [0, 20.8], [4.1, 20.8], [4.1, 4.9], [1.2, 4.9]]), 'x', 44), 'inox', gCh);
    K.mobile(gCh, [[.15, .9, 33, 0, 0]]);
    /* stator : tôles et bobinage de cuivre */
    var gS = K.piece('stator');
    K.m(K.tour(K.clos([[4.7, 8], [8.2, 8], [8.2, 18], [4.7, 18]]), 'x', 44), 'gris', gS);
    for (i = 0; i < 8; i++) K.m(K.tour(K.clos([[8.2, 8.7 + i * 1.2], [8.3, 8.7 + i * 1.2], [8.3, 8.9 + i * 1.2], [8.2, 8.9 + i * 1.2]]), 'x', 44), 'noirMat', gS, { cap: false, ombre: false });
    K.m(K.tore(6.4, 1.45, 'x'), 'cuivre', gS, { pos: [7.2, 0, 0], aretes: false });
    K.m(K.tore(6.4, 1.45, 'x'), 'cuivre', gS, { pos: [18.8, 0, 0], aretes: false });
    K.mobile(gS, [[.15, .9, 52, 0, 0]]);
    /* carter du moteur */
    var gM = K.piece('carter');
    K.m(K.tour(K.clos([[8.5, 5.3], [11.8, 5.3], [11.8, 6.5], [9.3, 6.5], [9.3, 22], [8.6, 23], [1.1, 23], [1.1, 22.2], [8.5, 22.2]]), 'x', 48), 'peint', gM);
    for (i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2; K.m(K.cyl(.85, .9, 'x', 6), 'acier', gM, { pos: [6.95, 10.7 * Math.cos(a), 10.7 * Math.sin(a)] }); }
    K.mobile(gM, [[.15, .9, 70, 0, 0]]);
    /* vis de purge au bout du moteur */
    var gV = K.piece('vis');
    K.m(K.cyl(1.5, 1.2, 'x', 20), 'laiton', gV, { pos: [23.3, 0, 0] });
    K.m(new T.BoxGeometry(.3, 2.4, .5), 'noirMat', gV, { pos: [23.85, 0, 0], aretes: false, cap: false });
    K.mobile(gV, [[.15, .9, 78, 0, 0]]);
    /* boîte électrique */
    var gBo = K.piece('boite');
    K.e(new T.BoxGeometry(9.5, 5.6, 8.4), 'noir', gBo, { pos: [14, 12, 0] });
    K.e(new T.BoxGeometry(9.9, .6, 8.8), 'gris', gBo, { pos: [14, 15.1, 0] });
    K.e(K.cyl(1.05, 1.6, 'x', 6), 'gris', gBo, { pos: [19.5, 12.4, 1.5] });
    K.e(K.tube([[20.3, 12.4, 1.5], [24, 12.4, 1.5], [27, 11, 2.5], [28.5, 6, 3]], .55, 24, 8), 'noirMat', gBo, { aretes: false });
    K.mobile(gBo, [[.15, .9, 70, 0, 0], [.55, 1, 0, 8, 0]]);
    K.ancre(gC, -9.5, -6, 0); K.ancre(gB, 6.5, 19.2, 0); K.ancre(gCh, 15, 4.3, 0); K.ancre(gS, 13, 6.6, 0); K.ancre(gM, 16, -8.9, 0); K.ancre(gJ, 4.5, -9.7, 0);
    K.cadres.roue = [-14, -14, -8, 14, 14, 8]; K.cadres.moteur = [-2, -13, -9, 27, 17, 9];
    return K.fin({ tournants: [rI, tI] });
  }

  /* ====================================================================
     2. VASE D'EXPANSION À MEMBRANE — axe vertical, eau en haut, air en bas.
     ==================================================================== */
  function vase(E) {
    var K = outils(E, 24), T = K.T, PI = K.PI, LAI = 0xb8923f, k;
    var EXT = [[13, 1.2], [13, 7], [12.4, 10.5], [10.5, 13.6], [7, 15.6], [3, 16.3]];
    var INT = [[3, 15.8], [6.8, 15.1], [10.1, 13.2], [11.9, 10.3], [12.5, 7], [12.5, 0]];
    function coque(rt) { return [[12.5, 0], [13.7, 0], [13.7, .9]].concat(EXT, [[rt, 16.4], [rt, 15.9]], INT); }
    function miroir(p) { return p.map(function (q) { return [q[0], -q[1]]; }).reverse(); }
    /* cuve d'acier : deux demi-cuves serties sur le bord de la membrane */
    var gCu = K.piece('cuve'), haut = new T.Group(), bas = new T.Group(); gCu.add(haut, bas);
    K.m(K.tour(coque(1.9), 'y', 64), 'gris', haut);
    K.m(K.tour(K.clos([[13.7, -1.2], [14.3, -1.2], [14.3, 1.2], [13.7, 1.2]]), 'y', 64), 'acier', haut);
    K.m(K.tour(miroir(coque(.7)), 'y', 64), 'gris', bas);
    K.mobile(haut, [[0, 1, 0, 13, 0]]); K.mobile(bas, [[0, 1, 0, -13, 0]]);
    /* raccord fileté au réseau */
    var gR = K.piece('raccord');
    K.m(K.tour(K.clos([[1.2, 15.7], [1.9, 15.7], [1.9, 16.5], [3, 16.5], [3, 17.9], [2.05, 17.9]].concat(K.filet(2.05, 18, 21.4, .38, .28), [[1.2, 21.5]])), 'y', 28), 'galva', gR);
    K.mobile(gR, [[0, 1, 0, 19, 0]]);
    /* valve de gonflage (comme une valve de pneu) et son bouchon */
    var gV = K.piece('valve');
    K.m(K.tour([[0, -19.2], [.55, -19.2]].concat(K.filet(.75, -19, -17.6, .3, .2), [[1.1, -17.4], [1.1, -16.2], [0, -16.2]]), 'y', 16), 'laiton', gV);
    K.m(K.cyl(1, 1.5, 'y', 16), 'noir', gV, { pos: [0, -19.6, 0] });
    K.mobile(gV, [[0, 1, 0, -19, 0]]);
    /* membrane de caoutchouc : sa forme change (géométrie mise à jour par l'animation) */
    var R = 12.5, NM = 16;
    function yM(r, d) { var u = r / R; return d * Math.pow(Math.max(0, 1 - u * u), .75); }
    function profM(d, ep) { var o = [], i; for (i = 0; i <= NM; i++) { var r = R * i / NM; o.push([r, yM(r, d) + ep * (1 - Math.pow(r / R, 6))]); } return o; }
    var gMe = K.piece('membrane');
    var matM = K.matiere(new T.MeshStandardMaterial({ color: new T.Color(0x23272c).convertSRGBToLinear(), roughness: .85, side: T.DoubleSide }));
    var geoM = K.dyn(2 * (NM + 1), 48), mMe = new T.Mesh(geoM, matM); mMe.castShadow = true; gMe.add(mMe);
    K.m(K.tour(K.clos([[12.4, -.45], [13.6, -.45], [13.6, .45], [12.4, .45]]), 'y', 64), 'noir', gMe, { aretes: false });
    /* coussin d'air (sous la membrane) */
    var gA = K.piece('air');
    var matA = K.matiere(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    var INTB = [[0, -15.9]].concat(INT.map(function (q) { return [q[0], -q[1]]; }));   // fond de la demi-cuve du bas, du centre vers le bord
    var geoA = K.dyn(INTB.length + NM + 1, 48), mA = new T.Mesh(geoA, matA); mA.renderOrder = 4; gA.add(mA);
    var nEau = NM + 1 + INT.length + 4, geoE = K.dyn(nEau, 48);
    function retrait(q) { return [q[0] * .985, q[1] * .985]; }
    var INTV = INT.map(retrait), INTBV = INTB.map(retrait);
    function forme(d) {
      var top = profM(d, .3), bot = profM(d, -.3);
      geoM.userData.maj(top.concat(bot.slice().reverse()), true);
      /* volumes d'eau et d'air : un rien plus petits que la cuve et décollés de la membrane (sinon les surfaces se battent) */
      geoA.userData.maj(INTBV.concat(profM(d, -.38).reverse()), false);
      geoE.userData.maj(profM(d, .38).concat(INTV.slice().reverse(), [[1.8, 15.6], [1.12, 16], [1.12, 21.4], [0, 21.4]]), false);
    }
    forme(7.5);
    /* marque de la déchirure (mode « Membrane crevée ») */
    var dech = K.e(K.tore(.95, .17, 'y', 20), 'rouge', gMe, { aretes: false }); dech.visible = false;
    /* tuyau du réseau, té, manomètre */
    var gT = K.piece('tuyau');
    K.m(K.tour(K.clos([[1.8, 2.4], [2.2, 2.4], [2.2, 16], [1.8, 16]]), 'x', 28), 'cuivre', gT, { pos: [0, 25, 0] });
    K.m(K.tour(K.clos([[1.8, -16], [2.2, -16], [2.2, -2.4], [1.8, -2.4]]), 'x', 28), 'cuivre', gT, { pos: [0, 25, 0] });
    K.m(K.tour([[0, -3.6], [3, -3.6], [3, 3.6], [0, 3.6]], 'x', 28), 'laiton', gT, { pos: [0, 25, 0] });
    K.m(K.tour([[0, 20.6], [2.9, 20.6], [2.9, 25], [0, 25]], 'y', 28), 'laiton', gT);
    K.doublure(K.cyl(1.8, 7.4, 'x', 24, true), LAI, gT, [0, 25, 0]);
    K.doublure(K.cyl(1.2, 3.2, 'y', 20, true), LAI, gT, [0, 22, 0]);
    K.trou(gT, 1.8, [16.02, 25, 0], 'x'); K.trou(gT, 1.8, [-16.02, 25, 0], 'x');
    K.mobile(gT, [[0, 1, 0, 27, 0]]);
    var gMa = K.piece('mano'), C = [9, 34.2];
    K.e(K.cyl(.8, 3, 'y', 12), 'laiton', gMa, { pos: [9, 28.4, 0] });
    K.e(K.cyl(1.3, 1, 'y', 6), 'laiton', gMa, { pos: [9, 29.6, 0] });
    K.e(K.cyl(4.4, 1.8, 'z', 40), 'noir', gMa, { pos: [C[0], C[1], 0] });
    K.e(K.cyl(3.9, .1, 'z', 40), 'blanc', gMa, { pos: [C[0], C[1], .92], aretes: false });
    for (k = 0; k <= 8; k++) { var th = (120 - 30 * k) * PI / 180; K.e(new T.BoxGeometry(.24, .8, .06), 'noirMat', gMa, { pos: [C[0] - 3.2 * Math.sin(th), C[1] + 3.2 * Math.cos(th), .98], aretes: false, ombre: false }).rotation.z = th; }
    var zr = K.e(new T.TorusGeometry(3.25, .22, 6, 16, 48 * PI / 180), 'rouge', gMa, { pos: [C[0], C[1], 1], aretes: false, ombre: false }); zr.rotation.z = -30 * PI / 180;
    var aig = new T.Group(); aig.position.set(C[0], C[1], 1.08); gMa.add(aig);
    K.e(new T.BoxGeometry(.3, 3.1, .08), 'noirMat', aig, { pos: [0, 1.15, 0], aretes: false, ombre: false });
    K.e(K.cyl(.5, .16, 'z', 16), 'noirMat', aig, { aretes: false, ombre: false });
    aig.rotation.z = 48 * PI / 180;
    K.mobile(gMa, [[0, 1, 0, 27, 0]]);
    K.ancre(gCu, 12.8, 8, 0); K.ancre(gA, -6, -9, 0); K.ancre(gR, 2.6, 17.2, 0); K.ancre(gT, -10, 25, 0); K.ancre(gMe, 6, 0, 0);
    K.cadres.cuve = [-15, -21, -10, 15, 23, 10]; K.cadres.haut = [-17, 12, -8, 17, 40, 8];
    return K.fin({ forme: forme, yM: yM, geoEau: geoE, geoAir: geoA, matAir: matA, air: gA, dechirure: dech, aiguille: aig });
  }

  /* ====================================================================
     3. SOUPAPE DE SÛRETÉ — entrée en bas (chaudière), sortie de côté (décharge).
     ==================================================================== */
  function soupape(E) {
    var K = outils(E, 34), T = K.T, LAI = 0xb8923f, CUI = 0x9c5a3c;
    /* corps de laiton */
    var gC = K.piece('corps');
    K.m(K.tour([[0, -9], [2.6, -9]].concat(K.filet(2.9, -8.7, -4.3, .4, .3), [[2.9, -4], [0, -4]]), 'y', 28), 'laiton', gC);
    K.m(K.cyl(4.5, 2.4, 'y', 6), 'laiton', gC, { pos: [0, -2.9, 0] });
    K.m(K.tour([[0, -1.8], [5.6, -1.8], [6.2, -1], [6.2, 5.2], [5.2, 6.6], [0, 6.6]], 'y', 40), 'laiton', gC);
    K.m(K.tour([[0, 4], [4, 4], [4, 8.4], [0, 8.4]], 'x', 28), 'laiton', gC, { pos: [0, 2.7, 0] });
    K.m(K.cyl(4.8, 2, 'x', 6), 'laiton', gC, { pos: [9.2, 2.7, 0] });
    K.doublure(K.cyl(1.5, 9.3, 'y', 24, true), LAI, gC, [0, -4.45, 0]);
    K.doublure(K.tour([[1.5, 0], [4.9, 0], [4.9, 5.4], [.6, 5.4]], 'y', 36), LAI, gC);
    K.doublure(K.cyl(2.7, 5.8, 'x', 24, true), LAI, gC, [7.4, 2.7, 0]);
    K.mobile(gC, []);
    /* siège */
    var gS = K.piece('siege');
    K.m(K.tour(K.clos([[1.5, 0], [2.4, 0], [2.2, .9], [1.5, .9]]), 'y', 28), 'inox', gS);
    /* clapet (disque et joint) */
    var gCl = K.piece('clapet'), cI = new T.Group(); gCl.add(cI);
    K.e(K.cyl(2.6, .8, 'y', 28), 'inox', cI, { pos: [0, 1.52, 0] });
    K.e(K.cyl(2.3, .24, 'y', 28), 'noirMat', cI, { pos: [0, 1.02, 0], aretes: false });
    K.mobile(gCl, [[.1, .9, 0, 3, 0]]);
    /* tige, rondelle d'appui du ressort, écrou du haut */
    var gT = K.piece('tige'), tI = new T.Group(); gT.add(tI);
    K.e(K.cyl(.45, 14.4, 'y', 12), 'tige', tI, { pos: [0, 9.1, 0] });
    K.e(K.cyl(2.6, .5, 'y', 24), 'acier', tI, { pos: [0, 7.6, 0] });
    K.e(K.cyl(1, .8, 'y', 6), 'acier', tI, { pos: [0, 16.5, 0] });
    K.mobile(gT, [[.1, .9, 0, 7, 0]]);
    /* ressort */
    var gR = K.piece('ressort'), rI = new T.Group(); rI.position.y = 7.9; gR.add(rI);
    K.e(K.ressort(2.2, 5.2, 6, .32), 'ressort', rI, { aretes: false });
    K.mobile(gR, [[.1, .9, 0, 13, 0]]);
    /* chapeau (logement du ressort) */
    var gCh = K.piece('chapeau');
    K.m(K.tour(K.clos([[3.6, 6.6], [5.3, 6.6], [5.3, 7.6], [4.5, 7.9], [4.5, 13], [3.8, 13.9], [.7, 13.9], [.7, 13.2], [3.6, 13.2]]), 'y', 36), 'laiton', gCh);
    K.mobile(gCh, [[.1, .9, 0, 20, 0]]);
    /* levier d'essai */
    var gL = K.piece('levier'), lI = new T.Group(); lI.position.set(-2.4, 15.6, 0); gL.add(lI);
    K.e(new T.BoxGeometry(.6, 1.9, .5), 'laiton', gL, { pos: [-2.4, 14.7, 1.05] }); K.e(new T.BoxGeometry(.6, 1.9, .5), 'laiton', gL, { pos: [-2.4, 14.7, -1.05] });
    K.e(K.cyl(.3, 2.8, 'z', 10), 'tige', gL, { pos: [-2.4, 15.6, 0] });
    K.e(new T.BoxGeometry(9.6, .45, .5), 'acier', lI, { pos: [3.9, 0, .78] }); K.e(new T.BoxGeometry(9.6, .45, .5), 'acier', lI, { pos: [3.9, 0, -.78] });
    K.e(new T.BoxGeometry(1.4, .45, 2.06), 'acier', lI, { pos: [9.2, 0, 0] });
    K.e(new T.BoxGeometry(2.6, .45, 2.06), 'rouge', lI, { pos: [10.9, .55, 0] }).rotation.z = .5;
    K.mobile(gL, [[.1, .9, 0, 25, 0]]);
    /* tuyau de décharge (cuivre) : sort de côté, descend vers le plancher */
    var gD = K.piece('decharge'), DEC = [[6.5, 2.7], [11.5, 2.7], [14.2, 2.2], [15.6, .6], [16, -2], [16, -10], [16, -28]];
    K.m(K.tube(DEC, 2.3, 60, 18), 'cuivre', gD);
    K.doublure(K.tube(DEC, 1.85, 60, 16), CUI, gD);
    K.mobile(gD, [[0, .8, 13, 0, 0]]);
    /* raccord du dessus de la chaudière */
    var gRa = K.piece('raccord');
    K.m(K.cyl(4.7, 6.6, 'y', 6), 'acier', gRa, { pos: [0, -11.8, 0] });
    K.doublure(K.cyl(1.5, 6.4, 'y', 20, true), 0x8a9097, gRa, [0, -12, 0]);
    K.trou(gRa, 1.5, [0, -15.12, 0], 'y');
    K.mobile(gRa, [[0, .8, 0, -8, 0]]);
    /* flaque au plancher (visible seulement quand la soupape coule) */
    var matF = K.matiere(new T.MeshBasicMaterial({ color: new T.Color('#e5402a'), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
    var flaque = new T.Mesh(new T.CircleGeometry(8, 40), matF); flaque.rotation.x = -Math.PI / 2; flaque.position.set(16, -K.Y0 + .15, 0); flaque.raycast = function () {}; flaque.visible = false; K.G.add(flaque);
    K.ancre(gC, 5.9, -.4, 0); K.ancre(gCh, 4.9, 10.5, 0); K.ancre(gD, 16, -14, 0); K.ancre(gS, 1.9, .4, 0); K.ancre(gRa, 3.5, -12, 0);
    K.cadres.haut = [-9, -10, -7, 19, 19, 7]; K.cadres.tout = [-8, -K.Y0, -6, 22, 18, 6];   // on voit jusqu'au plancher
    return K.fin({ clapetIn: cI, tigeIn: tI, ressortIn: rI, HR: 5.2, levierIn: lI, flaque: flaque });
  }

  /* ====================================================================
     4. PURGEUR D'AIR AUTOMATIQUE À FLOTTEUR — vissé au point haut d'un tuyau.
     ==================================================================== */
  function purgeur(E) {
    var K = outils(E, 28), T = K.T, LAI = 0xb8923f;
    var gC = K.piece('corps');
    K.m(K.tour(K.clos([[.9, -10], [1.9, -10]].concat(K.filet(1.9, -9.7, -7.3, .4, .3), [[1.9, -6.8], [5, -6.8], [5.6, -6.2], [5.6, 3.8], [5.2, 3.8]], K.filet(5.2, 3.9, 5.9, .4, .25), [[4.8, 6], [4.8, -5.8], [.9, -5.8]])), 'y', 44), 'laiton', gC);
    K.m(K.cyl(3.5, 1.2, 'y', 6), 'laiton', gC, { pos: [0, -7.3, 0] });
    K.mobile(gC, []);
    /* couvercle, avec l'orifice de sortie de l'air */
    var gCo = K.piece('couvercle');
    K.m(K.tour(K.clos([[.28, 6.1], [5.7, 6.1], [5.7, 3.6], [6.4, 3.6], [6.4, 6.9], [1.5, 6.9], [1.5, 8.2]].concat(K.filet(1.5, 8.3, 9.3, .3, .2), [[.28, 9.4]])), 'y', 44), 'laiton', gCo);
    K.e(new T.BoxGeometry(.6, 1.3, .7), 'laiton', gCo, { pos: [3.3, 5.5, 1.1] }); K.e(new T.BoxGeometry(.6, 1.3, .7), 'laiton', gCo, { pos: [3.3, 5.5, -1.1] });
    K.mobile(gCo, [[0, 1, 0, 22, 0]]);
    /* capuchon de l'orifice (on le laisse desserré) */
    var gCa = K.piece('capuchon'), caI = new T.Group(); gCa.add(caI);
    K.m(K.tour(K.clos([[1.6, 8], [2.1, 8], [2.1, 10.3], [0, 10.3], [0, 9.9], [1.6, 9.9]]), 'y', 24), 'noir', caI);
    K.mobile(gCa, [[0, 1, 0, 27, 0]]);
    /* flotteur creux et sa petite tige */
    var gF = K.piece('flotteur'), fI = new T.Group(); gF.add(fI);
    K.m(K.tour([[0, -4.6], [3.6, -4.6], [4.1, -4.1], [4.1, .6], [3.6, 1.1], [0, 1.1], [0, .7], [3.5, .7], [3.7, .5], [3.7, -4], [3.5, -4.2], [0, -4.2], [0, -4.6]], 'y', 40), 'plast', fI);
    K.e(K.cyl(.16, 3.9, 'y', 8), 'inox', fI, { pos: [-2.4, 3, 0], aretes: false });
    K.mobile(gF, [[0, 1, 0, 11, 0]]);
    /* levier : pivot à droite, pointeau au milieu, tige du flotteur à gauche */
    var gL = K.piece('levier'), lI = new T.Group(); lI.position.set(3.3, 4.9, 0); gL.add(lI);
    K.e(new T.BoxGeometry(6.2, .3, 1.2), 'inox', lI, { pos: [-2.85, 0, 0] });
    K.e(K.cyl(.26, 2.9, 'z', 10), 'inox', lI, { aretes: false });
    K.mobile(gL, [[0, 1, 0, 16.5, 0]]);
    /* pointeau : ferme l'orifice */
    var gP = K.piece('pointeau', lI);
    K.e(K.cyl(.45, .55, 'y', 14), 'inox', gP, { pos: [-3.3, .42, 0] });
    K.e(new T.CylinderGeometry(.06, .45, .6, 14), 'rouge', gP, { pos: [-3.3, .98, 0], aretes: false });
    /* tuyau du réseau et té (point haut) */
    var gT = K.piece('tuyau'), YT = -13.5;
    K.m(K.tour(K.clos([[2.2, 2.6], [2.6, 2.6], [2.6, 17], [2.2, 17]]), 'x', 28), 'cuivre', gT, { pos: [0, YT, 0] });
    K.m(K.tour(K.clos([[2.2, -17], [2.6, -17], [2.6, -2.6], [2.2, -2.6]]), 'x', 28), 'cuivre', gT, { pos: [0, YT, 0] });
    K.m(K.tour([[0, -3.8], [3.4, -3.8], [3.4, 3.8], [0, 3.8]], 'x', 28), 'laiton', gT, { pos: [0, YT, 0] });
    K.m(K.tour([[0, YT], [3.1, YT], [3.1, -9.4], [0, -9.4]], 'y', 28), 'laiton', gT);
    K.doublure(K.cyl(2.2, 7.8, 'x', 24, true), LAI, gT, [0, YT, 0]);
    K.doublure(K.cyl(1.3, 1.6, 'y', 20, true), LAI, gT, [0, -10.6, 0]);
    K.trou(gT, 2.2, [17.02, YT, 0], 'x'); K.trou(gT, 2.2, [-17.02, YT, 0], 'x');
    K.mobile(gT, [[0, 1, 0, -7, 0]]);
    K.ancre(gC, 5.2, -2, 0); K.ancre(gCo, 4, 6.5, 0); K.ancre(gF, -3.9, -2, 0); K.ancre(gT, -11, YT, 0); K.ancre(gCa, 1.9, 9.6, 0);
    K.cadres.haut = [-8, 0, -6, 8, 13, 6]; K.cadres.corps = [-9, -9, -7, 9, 12, 7];
    return K.fin({ flotteurIn: fI, levierIn: lI, capuchonIn: caI, YT: YT });
  }

  /* ====================================================================
     5. VANNE MÉLANGEUSE 3 VOIES — axe du boisseau = Z (vers la caméra).
        Gauche : eau chaude de la chaudière ; bas : retour ; droite : sortie mélangée.
     ==================================================================== */
  function vanne3(E) {
    var K = outils(E, 30), T = K.T, PI = K.PI, LAI = 0xb8923f, CUI = 0x9c5a3c, i;
    var gC = K.piece('corps');
    /* corps en forme de pot (vraiment creux : on voit la chambre quand on enlève le couvercle) */
    K.m(K.tour([[0, -5.6], [6.4, -5.6], [7.3, -4.6], [7.3, 3.4], [5.6, 3.4], [5.6, -4.4], [0, -4.4], [0, -5.6]], 'z', 48), 'laiton', gC);
    var ROT = { g: PI, d: 0, b: -PI / 2 };
    function bouche(id, rz, sens) {
      var g = new T.Group(); g.rotation.z = rz; gC.add(g);
      K.m(K.tour([[0, 6], [3.9, 6], [3.9, 11.4], [3.6, 11.4]].concat(K.filet(3.6, 11.6, 15, .45, .3), [[0, 15]]), 'x', 28), 'laiton', g);
      K.doublure(K.cyl(2.8, 9.7, 'x', 24, true), LAI, g, [10.25, 0, 0]);
      /* écrou-union et bout de tuyau de cuivre */
      var gp = K.piece(id), h = new T.Group(); h.rotation.z = rz; gp.add(h);
      K.m(K.cyl(4.9, 3.6, 'x', 6), 'laiton', h, { pos: [13.1, 0, 0] });
      K.m(K.cyl(2.95, 8.4, 'x', 28), 'cuivre', h, { pos: [18.7, 0, 0] });   // entre de 0,4 dans l'écrou : plus de faces confondues
      K.doublure(K.cyl(2.5, 11.8, 'x', 24, true), CUI, h, [17, 0, 0]);
      K.trou(h, 2.5, [22.92, 0, 0], 'x');
      K.mobile(gp, [[0, .8, 10 * sens[0], 10 * sens[1], 0]]);
      return gp;
    }
    var pC = bouche('pChaud', ROT.g, [-1, 0]), pM = bouche('pMel', ROT.d, [1, 0]), pR = bouche('pRetour', ROT.b, [0, -1]);
    K.mobile(gC, []);
    /* couvercle avant (retiré en coupe) */
    var gCo = K.piece('couvercle');
    K.m(K.tour([[0, 3.4], [7.3, 3.4], [7.3, 4.8], [6.6, 5.6], [0, 5.6]], 'z', 48), 'laiton', gCo);
    for (i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2; K.m(K.cyl(.7, .7, 'z', 6), 'acier', gCo, { pos: [5.9 * Math.cos(a), 5.9 * Math.sin(a), 5.8] }); }
    K.mobile(gCo, [[.1, 1, 0, 0, 19]]); K.amovibles.push(gCo);
    /* boisseau : secteur tournant, moyeu et tige de commande */
    var gB = K.piece('boisseau'), bI = new T.Group(); gB.add(bI);
    var s = new T.Shape(), A = 40 * PI / 180; s.moveTo(3.5 * Math.cos(-A), 3.5 * Math.sin(-A)); s.absarc(0, 0, 5.45, -A, A, false); s.absarc(0, 0, 3.5, A, -A, true);
    var gs = new T.ExtrudeGeometry(s, { depth: 8.4, bevelEnabled: false, curveSegments: 24 }); gs.translate(0, 0, -4.2);
    K.m(gs, 'galva', bI);
    K.m(new T.BoxGeometry(3, 1.7, 8.4), 'galva', bI, { pos: [2.3, 0, 0] });
    K.m(K.cyl(1.5, 8.4, 'z', 24), 'galva', bI);
    K.m(K.cyl(.9, 4, 'z', 16), 'tige', bI, { pos: [0, 0, 6.2] });
    K.mobile(gB, [[.1, 1, 0, 0, 11]]);
    /* moteur (actionneur) et bouton manuel avec index */
    var gM = K.piece('moteur');
    K.m(new T.BoxGeometry(11.5, 12.5, 7), 'gris', gM, { pos: [0, 1.2, 10.4] });
    K.m(new T.BoxGeometry(10.3, 11.3, .5), 'noir', gM, { pos: [0, 1.2, 14.1] });
    for (i = 0; i <= 6; i++) { var th = (i * 15) * PI / 180; K.m(new T.BoxGeometry(.9, .22, .1), 'blanc', gM, { pos: [-4.4 * Math.cos(th), -4.4 * Math.sin(th), 14.4], aretes: false, ombre: false, cap: false }).rotation.z = th; }
    K.m(K.tube([[5.75, -3, 10.4], [9, -3, 10.4], [11.5, -5, 10.4], [12, -10, 10.4]], .55, 20, 8), 'noirMat', gM, { aretes: false, cap: false });
    K.mobile(gM, [[.1, 1, 0, 0, 27]]); K.amovibles.push(gM);
    var gBt = K.piece('bouton'), btI = new T.Group(); btI.position.z = 14.4; gBt.add(btI);
    K.m(K.cyl(2.7, 1.6, 'z', 28), 'blanc', btI, { pos: [0, 0, .8] });
    K.m(new T.BoxGeometry(2.9, .5, .3), 'rouge', btI, { pos: [1.9, 0, 1.7], aretes: false, cap: false });
    K.mobile(gBt, [[.1, 1, 0, 0, 33]]); K.amovibles.push(gBt);
    K.ancre(gC, 0, 6.3, 0); K.ancre(pC, -18, 2.6, 0); K.ancre(pM, 18, 2.6, 0); K.ancre(pR, 2.6, -18, 0);
    K.cadres.coeur = [-13, -13, -6, 13, 10, 6];
    return K.fin({ boisseauIn: bI, boutonIn: btI });
  }

  /* ====================================================================
     6. CLAPET ANTIRETOUR À BATTANT — l'eau va de gauche à droite.
     ==================================================================== */
  function clapet(E) {
    var K = outils(E, 20), T = K.T, PI = K.PI, LAI = 0xb8923f, CUI = 0x9c5a3c;
    var PX = -2.6, PY = 4.6;   // axe de la charnière
    var gC = K.piece('corps');
    K.m(K.tour([[0, -13], [4.3, -13], [4.3, -9.6], [3.7, -9.2], [3.7, -7.5], [5.8, -4.5], [6.1, 1], [5.2, 5.5], [3.7, 7.6], [3.7, 9.2], [4.3, 9.6], [4.3, 13], [0, 13]], 'x', 44), 'laiton', gC);
    K.m(K.cyl(4.9, 3.2, 'x', 6), 'laiton', gC, { pos: [-11.4, 0, 0] }); K.m(K.cyl(4.9, 3.2, 'x', 6), 'laiton', gC, { pos: [11.4, 0, 0] });
    K.m(K.tour([[0, 3.5], [3.8, 3.5], [3.8, 8], [0, 8]], 'y', 32), 'laiton', gC, { pos: [-.6, 0, 0] });
    K.doublure(K.tour([[2.7, -13], [2.7, -4.2], [4.9, -4.2], [5.1, 1], [4.2, 5], [2.7, 7.2], [2.7, 13]], 'x', 40), LAI, gC);
    K.doublure(K.tour([[2.6, 3.2], [2.6, 7.2], [0, 7.2]], 'y', 28), LAI, gC, [-.6, 0, 0]);
    /* flèche de sens moulée sur le corps (comme sur un vrai clapet) : ce n'est pas une flèche d'animation */
    var f = new T.Shape(); f.moveTo(-3, -.5); f.lineTo(.8, -.5); f.lineTo(.8, -1.4); f.lineTo(3, 0); f.lineTo(.8, 1.4); f.lineTo(.8, .5); f.lineTo(-3, .5);
    K.m(new T.ExtrudeGeometry(f, { depth: .35, bevelEnabled: false }), 'laiton', gC, { pos: [.6, -1.2, 5.75], cap: false });
    K.mobile(gC, []);
    var gS = K.piece('siege');
    K.m(K.tour(K.clos([[2.7, -4.2], [3.6, -4.2], [3.4, -3.5], [2.7, -3.5]]), 'x', 32), 'inox', gS);
    /* battant : disque, joint, bras, autour de l'axe de charnière */
    var gB = K.piece('battant'), bI = new T.Group(); bI.position.set(PX, PY, 0); gB.add(bI);
    K.e(K.cyl(3.3, .6, 'x', 32), 'inox', bI, { pos: [-.6, -PY, 0] });
    K.e(K.cyl(3, .2, 'x', 32), 'noirMat', bI, { pos: [-.98, -PY, 0], aretes: false });
    K.e(new T.BoxGeometry(.5, 4.7, 1.7), 'laiton', bI, { pos: [-.05, -2.5, 0] });
    K.e(K.cyl(.7, .7, 'x', 6), 'laiton', bI, { pos: [.05, -PY, 0] });
    K.e(K.cyl(.78, 1.9, 'z', 14), 'laiton', bI);
    K.mobile(gB, [[.15, 1, 0, 13, 0]]);
    var gA = K.piece('axe');
    K.m(K.cyl(.38, 6.4, 'z', 12), 'inox', gA, { pos: [PX, PY, 0] });
    K.mobile(gA, [[0, .6, 0, 0, 11]]);
    var gBo = K.piece('bouchon');
    K.m(K.cyl(4.4, 1.9, 'y', 6), 'laiton', gBo, { pos: [-.6, 8.95, 0] });
    K.m(K.tour([[0, 7.2], [2.6, 7.2]].concat(K.filet(2.9, 7.3, 8, .3, .2), [[0, 8]]), 'y', 28), 'laiton', gBo, { pos: [-.6, 0, 0] });
    K.mobile(gBo, [[0, 1, 0, 22, 0]]);
    /* bouts de tuyau de cuivre */
    var gT = K.piece('tuyaux');
    [-1, 1].forEach(function (sx) {
      var g = new T.Group(); g.scale.x = sx; gT.add(g);
      K.m(K.cyl(3.1, 11.5, 'x', 28), 'cuivre', g, { pos: [17.75, 0, 0] });
      K.doublure(K.cyl(2.6, 12.6, 'x', 24, true), CUI, g, [17.25, 0, 0]);
      K.trou(g, 2.6, [23.52, 0, 0], 'x');
      K.mobile(g, [[0, .8, 10 * sx, 0, 0]]);
    });
    /* saleté sur le siège (mode « Battant coincé ») */
    var sal = K.e(new T.DodecahedronGeometry(.75), 'noirMat', K.G, { pos: [-3.1, -2.95, .6], aretes: false }); sal.visible = false; sal.raycast = function () {};
    K.ancre(gC, 3, 5.6, 0); K.ancre(gS, -3.85, 3.1, 0); K.ancre(gT, -19, 2.8, 0); K.ancre(gBo, -.6, 9, 0);
    K.cadres.coeur = [-10, -7, -6, 9, 11, 6];
    return K.fin({ battantIn: bI, salete: sal });
  }

  /* ====================================================================
     Outils des pièces électriques (aquastat, relais) : boîte, fil qui s'allume, voyant.
     Le courant se montre SANS FLÈCHES : le fil prend sa couleur et une lueur quand le courant passe.
     ==================================================================== */
  var GRIS_FIL = '#59606a';
  function elec(K) {
    var T = K.T;
    K.boite = function (w, h, d) { return new T.BoxGeometry(w, h, d); };
    K.fil = function (par, pts, r, coul0, o) {   // coul0 : couleur de l'isolant au repos ; o : { courbe, seg, std } (trajet tout fait, matière ombrée)
      o = o || {};
      var c0 = new T.Color(coul0 || GRIS_FIL), c = new T.Color(), k0 = -1;
      var mat = K.matiere(o.std ? new T.MeshStandardMaterial({ color: c0.clone().convertSRGBToLinear(), roughness: .55, emissive: 0x000000 })
        : new T.MeshBasicMaterial({ color: c0.clone().convertSRGBToLinear(), toneMapped: false }), false);
      var lueur = K.matiere(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
      var n = o.seg || Math.max(24, pts.length * 12);
      function geo(rr, rad) { return o.courbe ? new T.TubeGeometry(o.courbe, n, rr, rad, false) : K.tube(pts, rr, n, rad); }
      var m = new T.Mesh(geo(r, 8), mat); m.castShadow = true; m.receiveShadow = !!o.std; par.add(m);
      var h = new T.Mesh(geo(r * (o.std ? 1.9 : 2.7), 10), lueur); h.renderOrder = 6; h.visible = false; h.raycast = function () {}; par.add(h);
      return { allumer: function (k, coul) {
        if (k === k0) return; k0 = k;
        mat.color.copy(c0).lerp(c.set(coul), k).convertSRGBToLinear();
        if (o.std) mat.emissive.set(coul).convertSRGBToLinear().multiplyScalar(.75 * k);
        lueur.color.set(coul).convertSRGBToLinear(); lueur.opacity = (o.std ? .22 : .3) * k; h.visible = k > .02;
      } };
    };
    K.voyant = function (par, r, pos, eteint) {
      var mat = K.matiere(new T.MeshBasicMaterial({ color: new T.Color(eteint).convertSRGBToLinear(), toneMapped: false }), false);
      var m = new T.Mesh(new T.CircleGeometry(r, 24), mat); m.position.set(pos[0], pos[1], pos[2]); par.add(m);
      var c0 = new T.Color(eteint), c = new T.Color();
      return { allumer: function (k, coul) { mat.color.copy(c0).lerp(c.set(coul), k).convertSRGBToLinear(); } };
    };
    /* boîtier ouvert vers l'avant (+Z) : fond + 4 côtés, coupé par le plan de coupe */
    K.bac = function (g, x0, x1, y0, y1, type) {
      var w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      K.m(K.boite(w, h, .6), type, g, { pos: [cx, cy, -4.7] });
      K.m(K.boite(w, .6, 9.4), type, g, { pos: [cx, y1 - .3, -.3] }); K.m(K.boite(w, .6, 9.4), type, g, { pos: [cx, y0 + .3, -.3] });
      K.m(K.boite(.6, h, 9.4), type, g, { pos: [x0 + .3, cy, -.3] }); K.m(K.boite(.6, h, 9.4), type, g, { pos: [x1 - .3, cy, -.3] });
    };
    /* couvercle : plaque avant (avec un trou rond facultatif) + rebords */
    K.capot = function (g, x0, x1, y0, y1, type, trou) {
      var s = new T.Shape(); s.moveTo(x0 - .6, y0 - .6); s.lineTo(x1 + .6, y0 - .6); s.lineTo(x1 + .6, y1 + .6); s.lineTo(x0 - .6, y1 + .6); s.lineTo(x0 - .6, y0 - .6);
      if (trou) { var p = new T.Path(); p.absarc(trou[0], trou[1], trou[2], 0, 2 * Math.PI, true); s.holes.push(p); }
      var geo = new T.ExtrudeGeometry(s, { depth: .6, bevelEnabled: false, curveSegments: 28 }); geo.translate(0, 0, 4.4);
      K.e(geo, type, g);
      var w = x1 - x0 + 1.2, h = y1 - y0 + 1.2, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      K.e(K.boite(w, .6, 3.4), type, g, { pos: [cx, y1 + .3, 2.7] }); K.e(K.boite(w, .6, 3.4), type, g, { pos: [cx, y0 - .3, 2.7] });
      K.e(K.boite(.6, h, 3.4), type, g, { pos: [x0 - .3, cy, 2.7] }); K.e(K.boite(.6, h, 3.4), type, g, { pos: [x1 + .3, cy, 2.7] });
    };
    K.vis = function (g, x, y, z) {
      K.e(K.cyl(.95, .6, 'z', 14), 'laiton', g, { pos: [x, y, z] });
      K.e(K.boite(1.3, .22, .12), 'noirMat', g, { pos: [x, y, z + .32], aretes: false });
    };
    return K;
  }

  /* ====================================================================
     Outils « en millimètres » (aquastat L4006A) : mêmes procédés que le relais RA832A
     (tôle à épaisseur visible, marquages estampés, fils à angles arrondis), recopiés ici
     pour ne pas toucher au relais. H.M(…, coupe) : matière coupée par le plan de coupe.
     ==================================================================== */
  function outilsMM(K) {
    var T = K.T, PI = K.PI, H = {};
    H.C = function (h) { return new T.Color(h).convertSRGBToLinear(); };
    H.mat = function (o, coupe) { return K.matiere(new T.MeshStandardMaterial(o), !!coupe); };
    /* décalque posé sur une surface (étiquette, cadran, plaque) : décalage de profondeur pour ne jamais clignoter avec son support */
    H.decal = function (o) { o.polygonOffset = true; o.polygonOffsetFactor = -2; o.polygonOffsetUnits = -4; return H.mat(o); };
    var mLigne = K.matiere(new T.LineBasicMaterial({ color: 0x1e2429, transparent: true, opacity: .28 }), false);
    var mLigneC = K.matiere(new T.LineBasicMaterial({ color: 0x1e2429, transparent: true, opacity: .28 }));
    H.M = function (geo, m, par, pos, ar, coupe) {
      var me = new T.Mesh(geo, m); me.castShadow = me.receiveShadow = true; if (pos) me.position.set(pos[0], pos[1], pos[2]); par.add(me);
      if (ar !== false) { var l = new T.LineSegments(new T.EdgesGeometry(geo, ar || 35), coupe ? mLigneC : mLigne); l.raycast = function () {}; me.add(l); }
      return me;
    };
    H.rr = function (x0, y0, x1, y1, r, trou) {
      var s = trou ? new T.Path() : new T.Shape();
      s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
      s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
    };
    H.rond = function (x, y, r) { var p = new T.Path(); p.absarc(x, y, r, 0, 2 * PI, true); return p; };
    H.ext = function (s, d, z) { var g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 8 }); g.translate(0, 0, z); return g; };
    H.toile = function (w, h, dessin) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; K.libres.push(t); return t;
    };
    H.POLICE = '"DM Sans", Arial, Helvetica, sans-serif';
    H.marque = function (par, txt, x, y, z, w, h, coul) {
      var t = H.toile(256, Math.round(256 * h / w), function (c, W, Hh) { c.font = 'bold ' + Math.round(Hh * .8) + 'px ' + H.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = coul || '#efe9d8'; c.fillText(txt, W / 2, Hh * .54); });
      var m = new T.Mesh(new T.PlaneGeometry(w, h), K.matiere(new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), false));
      m.position.set(x, y, z); m.raycast = function () {}; par.add(m);
    };
    function trajet(pts, r) {
      var A = pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2] || 0); }), o = [A[0]], j, s;
      function aj(p) { if (o[o.length - 1].distanceTo(p) > .12) o.push(p); }
      r = r || 2.2;
      for (j = 1; j < A.length - 1; j++) {
        var a = A[j - 1], b = A[j], c = A[j + 1], d1 = b.distanceTo(a), d2 = b.distanceTo(c), q = Math.min(r, d1 * .45, d2 * .45);
        var p1 = b.clone().lerp(a, q / d1), p2 = b.clone().lerp(c, q / d2);
        aj(o[o.length - 1].clone().lerp(p1, .5)); aj(p1);
        for (s = 1; s < 4; s++) { var u = s / 4; aj(p1.clone().multiplyScalar((1 - u) * (1 - u)).add(b.clone().multiplyScalar(2 * u * (1 - u))).add(p2.clone().multiplyScalar(u * u))); }
        aj(p2);
      }
      aj(o[o.length - 1].clone().lerp(A[A.length - 1], .5)); aj(A[A.length - 1]);
      return { courbe: new T.CatmullRomCurve3(o, false, 'centripetal'), seg: o.length * 3, std: true };
    }
    H.fil = function (par, pts, r, coul, ray) { return K.fil(par, null, r, coul, trajet(pts, ray)); };
    H.trajet = trajet;
    H.vis = function (par, x, y, z, r, carree) {
      if (carree) K.e(K.boite(r * 2.5, r * 2.5, .9), 'laiton', par, { pos: [x, y, z + .45] });
      else K.e(K.cyl(r * 1.45, .6, 'z', 20), 'acier', par, { pos: [x, y, z + .3], aretes: false });
      var zt = z + (carree ? .9 : .6);
      K.e(K.tour([[0, 0], [r, 0], [r, r * .32], [r * .7, r * .52], [0, r * .52]], 'z', 20), 'inox', par, { pos: [x, y, zt], aretes: false });
      var f = K.e(K.boite(r * 1.7, r * .24, .3), 'noirMat', par, { pos: [x, y, zt + r * .52], aretes: false }); f.rotation.z = .5 + x * .37;
    };
    return H;
  }

  /* ====================================================================
     7. AQUASTAT À IMMERSION L4006A (haute limite, aucune marque) — construit en MILLIMÈTRES,
        groupe à l'échelle 0,3. Montage horizontal : l'élément d'insertion sort du DOS du boîtier.
        Repère de construction « de face » (groupe tourné d'un quart de tour) :
          u = largeur (vers la droite quand on regarde le devant), y = hauteur,
          w = profondeur (0 = dos du boîtier, 54 = bord avant ; w négatif = vers la chaudière).
        Dans la scène : w = X, u = −Z. Le plan de coupe (Z = 0) passe donc par l'axe du puits
        et coupe le boîtier dans sa hauteur : on voit le mécanisme de profil.
        Boîtier 51 × 143 × 54 mm ; bulbe 10 × 73 mm. Mécanisme reconstitué (voir SOURCES.md).
     ==================================================================== */
  function aquastat(E) {
    var K = elec(outils(E, 46)), T = K.T, PI = K.PI, k = .3, H = outilsMM(K), S = new T.Group(), G = new T.Group(), i, X = 250;
    S.scale.setScalar(k); K.G.add(S); G.rotation.y = PI / 2; S.add(G);
    function P(id) { return K.piece(id, G); }
    var M = H.M, rr = H.rr, ext = H.ext, C = H.C, F = 'z';
    var mTole = H.mat({ color: C(0x8b9299), roughness: .58, metalness: .32, side: T.DoubleSide }, true);   // boîtier : tôle peinte, coupée par le plan
    var mCapot = H.mat({ color: C(0x8b9299), roughness: .58, metalness: .32 });
    var mBake = H.mat({ color: C(0x1b1b1d), roughness: .8 });
    var mIvoire = H.mat({ color: C(0xe9e4d4), roughness: .5 });

    /* ---------- bout de chaudière en coupe : paroi d'acier, manchon soudé, isolant, jaquette ---------- */
    var gCh = P('chaudiere');
    /* Scintillement (10 déc.) : deux solides coupés ne se TOUCHENT jamais par une face (la face de coupe de l'un clignotait
       avec la face de l'autre) : ils se chevauchent de 0,5 mm. */
    K.m(K.boite(96, 151, 6), 'fonte', gCh, { pos: [0, 0, -108] });
    K.m(K.boite(96, 6, 131), 'fonte', gCh, { pos: [0, 78, -170.5] }); K.m(K.boite(96, 6, 131), 'fonte', gCh, { pos: [0, -78, -170.5] });
    K.m(K.tour(K.clos([[13.2, -118], [19.5, -118], [19.5, -99], [13.2, -99]]), F, 32), 'fonte', gCh);
    K.m(K.boite(96.6, 162.8, 74.2), 'isolant', gCh, { pos: [0, 0, -68.4] });
    K.m(K.boite(98, 164, 1.2), 'tole', gCh, { pos: [0, 0, -31] });
    K.mobile(gCh, []);

    /* ---------- puits d'immersion (doigt de gant) : fileté dans le manchon, long col pour traverser l'isolant ---------- */
    var gP = P('puits');
    K.m(K.tour(K.clos([[0, -205], [7.2, -205], [8.5, -203.5], [8.5, -114.5]].concat(K.filet(13.7, -113.5, -99.5, 1.6, 1), [[9.5, -98.5], [9.5, -2], [5.8, -2], [5.8, -199.5], [0, -199.5]])), F, 32), 'laiton', gP);
    K.m(K.tour(K.clos([[5.8, -30], [15.5, -30], [15.5, -19], [5.8, -19]]), F, 6), 'laiton', gP);
    K.mobile(gP, [[.45, 1, 0, 0, 30]]);

    /* ---------- bulbe de cuivre et capillaire (élément d'insertion) ---------- */
    var gB = P('bulbe');
    K.e(K.tour([[0, -203], [4, -203], [5, -201.5], [5, -131.5], [3.4, -130], [0, -130]], F, 24), 'cuivre', gB);
    K.e(K.cyl(1, 132, F, 10), 'cuivre', gB, { pos: [0, 0, -64.5], aretes: false });
    K.mobile(gB, [[0, .4, 0, 0, X - 40]]);

    /* ---------- bride de fixation sur le puits (2 vis) ---------- */
    var gBr = P('bride');
    K.e(K.tour(K.clos([[9.9, -15], [12.2, -15], [12.2, 0], [9.9, 0]]), F, 28), 'galva', gBr);
    [1, -1].forEach(function (s) {
      K.e(K.boite(11, 7, 12), 'galva', gBr, { pos: [0, s * 15, -8.5] });
      K.e(K.cyl(2.2, 15, 'x', 12), 'acier', gBr, { pos: [0, s * 15.5, -8.5], aretes: false }); K.e(K.cyl(3.4, 2.2, 'x', 6), 'acier', gBr, { pos: [-7.6, s * 15.5, -8.5] });
    });
    K.mobile(gBr, [[0, .4, 0, 0, X - 22]]);

    /* ---------- boîtier de tôle 51 × 143 × 54, débouchures ---------- */
    var gBo = P('boitier');
    var ceinture = rr(-25.5, -71.5, 25.5, 71.5, 3); ceinture.holes.push(rr(-24.3, -70.3, 24.3, 70.3, 2.2, true));
    M(ext(ceinture, 54, 0), mTole, gBo, null, 35, true);
    var dos = rr(-25.5, -71.5, 25.5, 71.5, 3); dos.holes.push(H.rond(0, 0, 3));
    M(ext(dos, 1.2, 0), mTole, gBo, null, 35, true);
    K.e(K.cyl(11.6, 1.6, 'y', 6), 'acier', gBo, { pos: [0, -69.4, 27] });
    K.mobile(gBo, [[0, .4, 0, 0, X]]);

    /* ---------- soufflet (capsule) au dos : le liquide du bulbe le gonfle vers l'avant ---------- */
    var gSo = P('soufflet'), sI = new T.Group(); sI.position.set(0, 0, 1.5); gSo.add(sI);
    K.e(K.cyl(16.5, 1.4, F, 32), 'laiton', gSo, { pos: [0, 0, 1.6], aretes: false });
    K.e(K.tour([[0, 0], [15, 0], [15.6, 1.2], [9.5, 2.6], [15.6, 4], [9.5, 5.4], [15.6, 6.6], [6, 8.4], [3.4, 9.5], [0, 9.5]], F, 36), 'laiton', sI, { aretes: false });
    K.mobile(gSo, [[0, .4, 0, 0, X], [.45, 1, 0, 0, -34]]);

    /* ---------- levier (pivot en haut), vis de poussée, ressort de consigne ---------- */
    var gLe = P('levier'), lI = new T.Group(); lI.position.set(0, 62, 12); gLe.add(lI);
    M(K.boite(9, 110, 2.4), H.mat({ color: C(0x4a525a), roughness: .4, metalness: .75 }), lI, [0, -53, 0]);
    K.e(K.cyl(2.2, 5.5, F, 12), 'laiton', lI, { pos: [0, -102, 2.75], aretes: false });
    K.e(K.cyl(1.3, 16, 'x', 10), 'tige', gLe, { pos: [0, 62, 12], aretes: false });
    K.e(K.boite(14, 4, 30), 'galva', gLe, { pos: [0, 66, 25] });
    var rI = new T.Group(); rI.position.set(0, 30, 13.2); rI.rotation.x = PI / 2; gLe.add(rI);
    K.e(K.ressort(4.6, 19.6, 6, .75), 'ressort', rI, { aretes: false });
    K.mobile(gLe, [[0, .4, 0, 0, X], [.45, 1, -104, 16, 0]]);

    /* ---------- cadran de consigne gradué en °F (réglage de l'exemple : 180), axe fileté et appui du ressort ---------- */
    var gCd = P('cadran');
    K.e(K.boite(46, 66, 1), 'galva', gCd, { pos: [0, 36, 40] });                                         // platine
    K.e(K.cyl(6.4, 1.6, F, 20), 'acier', gCd, { pos: [0, 30, 33.6] }); K.e(K.cyl(1.7, 17, F, 10), 'tige', gCd, { pos: [0, 30, 42], aretes: false });
    M(K.cyl(21.5, 3.2, F, 56), mIvoire, gCd, [0, 30, 47.4]);
    var tCd = H.toile(512, 512, function (c) {
      c.fillStyle = '#ece7d8'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.fillStyle = '#1d2024'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (var f = 100; f <= 240; f += 5) {
        c.save(); c.rotate((f - 180) * (300 / 140) * Math.PI / 180);
        var g = f % 20 === 0; c.fillRect(g ? -3 : -1.5, -246, g ? 6 : 3, g ? 34 : (f % 10 ? 14 : 22));
        if (g) { c.font = 'bold 46px ' + H.POLICE; c.fillText(String(f), 0, -178); }
        c.restore();
      }
      c.font = 'bold 34px ' + H.POLICE; c.fillText('°F', 0, 96);
      c.beginPath(); c.arc(0, 0, 60, 0, 6.3); c.fillStyle = '#cfc9b8'; c.fill();
    });
    var fc = new T.Mesh(new T.CircleGeometry(20.6, 56), H.decal({ map: tCd, roughness: .5 })); fc.position.set(0, 30, 49.3); gCd.add(fc);
    K.e(K.cyl(5, 2.4, F, 8), 'noir', gCd, { pos: [0, 30, 50.2] });
    K.e(K.boite(2.2, 7, 1), 'rouge', gCd, { pos: [0, 55.5, 49.6], aretes: false }); K.e(K.boite(3, 3, 9), 'galva', gCd, { pos: [0, 58.5, 45] });   // index fixe
    K.mobile(gCd, [[0, .4, 0, 0, X], [.45, 1, 0, 0, 62]]);

    /* ---------- roulette du différentiel ---------- */
    var gDi = P('differentiel');
    M(K.cyl(11.5, 2.6, F, 28), mBake, gDi, [0, -6, 46.6], 20);
    var tDi = H.toile(256, 256, function (c) {
      c.fillStyle = '#26282b'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.fillStyle = '#efe9d8'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 40px ' + H.POLICE;
      [5, 10, 15, 20, 25, 30].forEach(function (d) { c.save(); c.rotate((d - 15) * 9 * Math.PI / 180); c.fillRect(-2, -122, 4, 16); c.fillText(String(d), 0, -80); c.restore(); });
    });
    var fd = new T.Mesh(new T.CircleGeometry(10.9, 40), H.decal({ map: tDi, roughness: .6 })); fd.position.set(0, -6, 48.2); gDi.add(fd);
    K.e(K.cyl(1.3, 22, F, 8), 'tige', gDi, { pos: [0, -6, 35], aretes: false });
    K.e(K.boite(2, 5, 1), 'rouge', gDi, { pos: [0, 8.2, 47.6], aretes: false });
    M(K.boite(30, 7, 1), mBake, gDi, [0, -22.5, 44.6]); H.marque(gDi, 'DIFF. °F', 0, -22.5, 45.4, 26, 5.6);
    K.mobile(gDi, [[0, .4, 0, 0, X], [.45, 1, 0, 0, 42]]);

    /* ---------- interrupteur à rupture brusque, entièrement fermé, avec son poussoir ---------- */
    var gIn = P('interrupteur'), pI = new T.Group(), bI = new T.Group(); gIn.add(pI);
    /* boîtier de bakélite : fermé de partout ; coupé par le plan de coupe, il laisse voir la lame à l'intérieur */
    var cadre = rr(24, -52, 44, -28, 1.5); cadre.holes.push(rr(26.5, -49.5, 41.5, -30.5, 1, true));
    var gc = new T.ExtrudeGeometry(cadre, { depth: 14, bevelEnabled: false, curveSegments: 6 }); gc.rotateY(-PI / 2); gc.translate(7, 0, 0);
    K.m(gc, 'noir', gIn); K.m(K.boite(2.2, 24, 20), 'noir', gIn, { pos: [7.5, -40, 34] }); K.m(K.boite(2.2, 24, 20), 'noir', gIn, { pos: [-7.5, -40, 34] });   // joues qui mordent de 0,6 mm dans le cadre (pas de faces confondues)
    [[0, -29.2, 41], [0, -50.8, 27.5]].forEach(function (p) { K.e(K.cyl(1.2, 17.8, 'x', 10), 'laiton', gIn, { pos: p, aretes: false }); });
    K.e(K.cyl(2.1, 9.8, F, 14), 'rouge', pI, { pos: [0, -40, 25.6], aretes: false });                       // poussoir : dépasse au dos, touche la lame dedans
    bI.position.set(0, -48.6, 31.2); gIn.add(bI);
    K.e(K.boite(6, 17.6, .7), 'laiton', bI, { pos: [0, 8.8, 0] }); K.e(K.cyl(1.6, 1, F, 14), 'inox', bI, { pos: [0, 16, -.8], aretes: false });   // lame mobile
    K.e(K.boite(6, 2.4, 3), 'laiton', gIn, { pos: [0, -48.6, 31.2] });
    K.e(K.cyl(1.6, 1, F, 14), 'inox', gIn, { pos: [0, -32.6, 29.4], aretes: false }); K.e(K.boite(6, 1, 2.6), 'laiton', gIn, { pos: [0, -31.2, 28.3] });   // contact fixe
    K.e(K.boite(6, 3.4, 1), 'laiton', gIn, { pos: [0, -31.6, 36.6] });                                                                            // butée
    K.mobile(gIn, [[0, .4, 0, 0, X], [.45, 1, -58, 0, 0]]);

    /* ---------- deux bornes à vis ---------- */
    var gBn = P('bornes');
    M(K.boite(42, 13.4, 14), mBake, gBn, [0, -59.3, 37]);   // 0,6 mm sous l'interrupteur (faces confondues = scintillement) M(K.boite(1.6, 12, 6), mBake, gBn, [0, -59, 46]);
    H.vis(gBn, -10.5, -59, 44, 3.1, true); H.vis(gBn, 10.5, -59, 44, 3.1, true);
    K.mobile(gBn, [[0, .4, 0, 0, X], [.45, 1, -58, -26, 0]]);

    /* ---------- conduit et câbles : arrivée (ligne) et départ vers le brûleur ---------- */
    var NOIR = '#1c1e21', ROUGE = '#93291f', GAINE = '#d9d6cb', W = { on: [], ch: [] };
    var gAl = P('alim');
    K.e(K.cyl(11.2, 8, 'y', 24), 'acier', gAl, { pos: [0, -75.6, 27] }); K.e(K.cyl(10.2, 22, 'y', 24, true), 'galva', gAl, { pos: [0, -90.5, 27] });
    W.on.push(H.fil(gAl, [[0, -100, 23.5], [0, -140, 23.5]], 3.2, GAINE, 4));
    W.on.push(H.fil(gAl, [[0, -101, 23.5], [0, -74, 24.5], [-4, -68.3, 32], [-10.5, -68.3, 46.6], [-10.5, -63, 45.7]], 1.15, NOIR, 3));
    K.mobile(gAl, [[0, .4, 0, 0, X]]);
    var gCB = P('cableBruleur');
    W.ch.push(H.fil(gCB, [[0, -100, 30.5], [0, -120, 30.5], [0, -120, 112]], 3.2, GAINE, 11));
    W.ch.push(H.fil(gCB, [[0, -101, 30.5], [0, -74, 29.5], [4, -68.3, 34], [10.5, -68.3, 46.6], [10.5, -63, 45.7]], 1.15, ROUGE, 3));
    K.mobile(gCB, [[0, .4, 0, 0, X]]);

    /* ---------- couvercle : tenu par une vis, plaque sans logo ---------- */
    var gCo = P('couvercle');
    var jupe = rr(-26.8, -72.8, 26.8, 72.8, 4); jupe.holes.push(rr(-25.6, -71.6, 25.6, 71.6, 3.2, true));
    M(ext(jupe, 20, 34), mCapot, gCo); M(ext(rr(-26.8, -72.8, 26.8, 72.8, 4), 1.2, 54), mCapot, gCo);
    var tPl = H.toile(480, 330, function (c, w, h) {
      c.fillStyle = '#d9d7cd'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2d31'; c.lineWidth = 5; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#1d2024'; c.textAlign = 'center'; c.font = 'bold 96px ' + H.POLICE; c.fillText('L4006A', w / 2, 118);
      c.font = '500 56px ' + H.POLICE; c.fillText('Aquastat', w / 2, 196); c.font = '44px ' + H.POLICE; c.fillText('haute limite', w / 2, 262);
    });
    var pl = new T.Mesh(new T.PlaneGeometry(42, 28.9), H.decal({ map: tPl, roughness: .4, metalness: .25 })); pl.position.set(0, 30, 55.5); gCo.add(pl);
    H.vis(gCo, 0, -56, 55.2, 3);
    K.amovibles.push(gCo); K.mobile(gCo, [[0, .4, 0, 0, X], [.45, 1, 0, 0, 105]]);

    function anc(g, u, y, w) { K.ancre(g, w * k, y * k, -u * k); }
    anc(gCh, 0, 78, -170); anc(gP, 0, 8.5, -150); anc(gB, 0, -5, -166); anc(gBr, 0, 19, -8); anc(gBo, 0, 71.5, 27); anc(gCo, 0, 60, 55);
    anc(gSo, 0, -14, 6); anc(gLe, 0, -20, 12); anc(gIn, 0, -46, 34); anc(gAl, 0, -130, 23.5); anc(gCB, 0, -120, 90);
    K.cadres.tout = [-238 * k, -142 * k, -48 * k, 116 * k, 84 * k, 48 * k]; K.cadres.puits = [-238 * k, -84 * k, -48 * k, 60 * k, 84 * k, 48 * k];
    K.cadres.boitier = [-6 * k, -78 * k, -27 * k, 58 * k, 76 * k, 27 * k]; K.cadres.meca = [-40 * k, -78 * k, -27 * k, 62 * k, 76 * k, 27 * k];
    return K.fin({ k: k, souffletIn: sI, levierIn: lI, ressortIn: rI, poussoir: pI, lameIn: bI, fils: W });
  }

  /* ====================================================================
     8. RELAIS DE COMMUTATION RA832A (aucune marque) — construit en MILLIMÈTRES dans un
        groupe à l'échelle 0,3. Boîtier d'acier 114 × 133 × 75 mm, ouvert vers l'avant
        (dos à z = -75, bord avant à z = 0) : rien n'est coupé, « Coupe » enlève le couvercle.
        De haut en bas : barrette T T / X X, transformateur, relais à cadre ouvert, bornier 1 2 3 4.
        Fils rangés au fond, en couloirs qui ne se croisent pas (seul le fil blanc du
        primaire passe par-dessus la barre commune de laiton). Circuit : à valider sur la notice.
     ==================================================================== */
  function relais(E) {
    var K = elec(outils(E, 42)), T = K.T, PI = K.PI, k = .3, S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    function C(h) { return new T.Color(h).convertSRGBToLinear(); }
    function mat(o) { return K.matiere(new T.MeshStandardMaterial(o), false); }
    var mLigne = K.matiere(new T.LineBasicMaterial({ color: 0x1e2429, transparent: true, opacity: .28 }), false);
    function M(geo, m, par, pos, ar) {
      var me = new T.Mesh(geo, m); me.castShadow = me.receiveShadow = true; if (pos) me.position.set(pos[0], pos[1], pos[2]); par.add(me);
      if (ar !== false) { var l = new T.LineSegments(new T.EdgesGeometry(geo, ar || 35), mLigne); l.raycast = function () {}; me.add(l); }
      return me;
    }
    function rr(x0, y0, x1, y1, r, trou) {
      var s = trou ? new T.Path() : new T.Shape();
      s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r); s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
      s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0); return s;
    }
    function rond(x, y, r) { var p = new T.Path(); p.absarc(x, y, r, 0, 2 * PI, true); return p; }
    function ext(s, d, z, bis) {
      var g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: !!bis, bevelThickness: bis || 0, bevelSize: bis || 0, bevelSegments: 3, curveSegments: 8 });
      g.translate(0, 0, z); return g;
    }
    function toile(w, h, dessin) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; K.libres.push(t); return t;
    }
    var POLICE = '"DM Sans", Arial, Helvetica, sans-serif';
    /* marquage estampé près d'une vis (lettre ou chiffre clair sur la bakélite) */
    function marque(par, txt, x, y, z, h) {
      var t = toile(96, 96, function (c) { c.font = 'bold 78px ' + POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#efe9d8'; c.fillText(txt, 48, 52); });
      var m = new T.Mesh(new T.PlaneGeometry(h, h), K.matiere(new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), false));
      m.position.set(x, y, z); m.raycast = function () {}; par.add(m);
    }
    /* trajet de fil : segments droits, angles arrondis */
    function trajet(pts, r) {
      var A = pts.map(function (p) { return new T.Vector3(p[0], p[1], p[2] || 0); }), o = [A[0]], j, s;
      function aj(p) { if (o[o.length - 1].distanceTo(p) > .12) o.push(p); }
      r = r || 2.2;
      for (j = 1; j < A.length - 1; j++) {
        var a = A[j - 1], b = A[j], c = A[j + 1], d1 = b.distanceTo(a), d2 = b.distanceTo(c), q = Math.min(r, d1 * .45, d2 * .45);
        var p1 = b.clone().lerp(a, q / d1), p2 = b.clone().lerp(c, q / d2);
        aj(o[o.length - 1].clone().lerp(p1, .5)); aj(p1);
        for (s = 1; s < 4; s++) { var u = s / 4; aj(p1.clone().multiplyScalar((1 - u) * (1 - u)).add(b.clone().multiplyScalar(2 * u * (1 - u))).add(p2.clone().multiplyScalar(u * u))); }
        aj(p2);
      }
      aj(o[o.length - 1].clone().lerp(A[A.length - 1], .5)); aj(A[A.length - 1]);
      return { courbe: new T.CatmullRomCurve3(o, false, 'centripetal'), seg: o.length * 3, std: true };
    }
    function fil(par, pts, r, coul, ray) { return K.fil(par, null, r, coul, trajet(pts, ray)); }
    /* vis à tête fendue sur sa rondelle (carrée pour le bornier, ronde pour la barrette) */
    function vis(par, x, y, z, r, carree) {
      if (carree) K.e(K.boite(r * 2.5, r * 2.5, .9), 'laiton', par, { pos: [x, y, z + .45] });
      else K.e(K.cyl(r * 1.45, .6, 'z', 20), 'acier', par, { pos: [x, y, z + .3], aretes: false });
      var zt = z + (carree ? .9 : .6);
      K.e(K.tour([[0, 0], [r, 0], [r, r * .32], [r * .7, r * .52], [0, r * .52]], 'z', 20), 'inox', par, { pos: [x, y, zt], aretes: false });
      var f = K.e(K.boite(r * 1.7, r * .24, .3), 'noirMat', par, { pos: [x, y, zt + r * .52], aretes: false }); f.rotation.z = .5 + x * .37;
    }
    var F = 'z', FOND = -72.7;

    /* ---------- matières ---------- */
    var mTole = mat({ color: C(0x8b9299), roughness: .58, metalness: .32 });                    // tôle peinte grise, satinée
    var mBake = mat({ color: C(0x1b1b1d), roughness: .82 });                                    // bakélite noire mate
    var mBrun = mat({ color: C(0x3b2a1f), roughness: .7 });                                     // joues de la bobine
    var mRuban = mat({ color: C(0xd8b85c), roughness: .78 });                                   // ruban jaune du transformateur
    var mPheno = mat({ color: C(0xa5723a), roughness: .62 });                                   // peigne isolant (phénolique)
    var mPompe = mat({ color: C(0x2f4a5c), roughness: .5, metalness: .3 });
    var mMoteur = mat({ color: C(0x24272b), roughness: .45, metalness: .35 });
    var tLam = toile(64, 8, function (c, w, h) { for (var x = 0; x < w; x += 4) { c.fillStyle = x % 8 ? '#8d949b' : '#5f666d'; c.fillRect(x, 0, 4, h); } });
    tLam.wrapS = tLam.wrapT = T.RepeatWrapping;
    var tLam2 = tLam.clone(); tLam2.needsUpdate = true; tLam2.center.set(.5, .5); tLam2.rotation = PI / 2; K.libres.push(tLam2);
    var mLamX = mat({ map: tLam, roughness: .5, metalness: .6 }), mLamY = mat({ map: tLam2, roughness: .5, metalness: .6 }), mFer = mat({ color: C(0x7d848b), roughness: .48, metalness: .7 });
    var tBob = toile(8, 128, function (c, w, h) { for (var y = 0; y < h; y += 2) { c.fillStyle = y % 4 ? '#b9692f' : '#8c4a1f'; c.fillRect(0, y, w, 2); } });
    var mBob = mat({ map: tBob, roughness: .42, metalness: .35 });

    /* ---------- boîtier : tôle pliée (épaisseur visible), coins arrondis, dos percé, débouchures ---------- */
    var gBo = P('boitier');
    var ceinture = rr(-57, -66.5, 57, 66.5, 4); ceinture.holes.push(rr(-55.8, -65.3, 55.8, 65.3, 3, true));
    M(ext(ceinture, 75, -75), mTole, gBo);
    var dos = rr(-57, -66.5, 57, 66.5, 4); dos.holes.push(rond(0, 62.3, 2.4), rond(0, -63.4, 2.4));
    M(ext(dos, 1.2, -75), mTole, gBo);
    [[-57.05, -18], [57.05, -18]].forEach(function (d) {   // débouchures des côtés (fermées)
      K.e(K.tore(10.8, .45, 'x', 40), 'noirMat', gBo, { pos: [d[0], d[1], -37], aretes: false, ombre: false });
      K.e(K.cyl(10.6, .25, 'x', 32), 'galva', gBo, { pos: [d[0] * 1.002, d[1], -37], aretes: false, ombre: false });
    });
    K.e(K.tore(3.1, 1.2, 'x', 24), 'noirMat', gBo, { pos: [-57, 52.5, -50], aretes: false });   // passe-fil du câble du thermostat
    K.mobile(gBo, []);

    /* ---------- barrette basse tension : T T à gauche, X X à droite ---------- */
    var gBT = P('bornesT'), gBX = P('bornesX');
    M(K.boite(52, 13, 21.8), mBake, gBT, [-26, 52.5, -62.9]); M(K.boite(52, 13, 21.8), mBake, gBX, [26, 52.5, -62.9]);
    [[gBT, -44, 'T', 7.5], [gBT, -26, 'T', 7.5], [gBX, 26, 'X', -7.5], [gBX, 44, 'X', -7.5]].forEach(function (b) {
      vis(b[0], b[1], 52.5, -52, 2.5); marque(b[0], b[2], b[1] + b[3], 52.5, -51.9, 6.4);
    });
    K.mobile(gBT, [[.45, 1, 0, 26, 34]]); K.mobile(gBX, [[.45, 1, 0, 26, 34]]);

    /* ---------- transformateur : noyau de tôles feuilletées + bobinage sous ruban jaune ---------- */
    var gTr = P('transfo');
    M(K.boite(52, 28, 18), [mLamX, mLamX, mLamY, mLamY, mFer, mFer], gTr, [-18, 28, -59]);
    M(ext(rr(-30, 19, -6, 37, 4), 29, -72.5, 1.4), mRuban, gTr, null, 50);
    [[-40.5, 17.5], [-40.5, 38.5], [4.5, 17.5], [4.5, 38.5]].forEach(function (p) { K.e(K.cyl(1.7, 1.2, 'z', 12), 'acier', gTr, { pos: [p[0], p[1], -49.6], aretes: false }); });
    K.e(K.boite(5, 28, 5.6), 'galva', gTr, { pos: [-40.5, 28, -70.9] }); K.e(K.boite(5, 28, 5.6), 'galva', gTr, { pos: [4.5, 28, -70.9] });
    K.mobile(gTr, [[.45, 1, -14, 6, 96]]);

    /* ---------- relais à cadre ouvert : bobine (axe horizontal) sur sa culasse ---------- */
    var gBb = P('bobine');
    var gb = K.cyl(11, 32, 'x', 40); M(gb, mBob, gBb, [-29, -13, -59], false);
    M(K.cyl(12.6, 1.6, 'x', 40), mBrun, gBb, [-45.2, -13, -59]); M(K.cyl(12.6, 1.6, 'x', 40), mBrun, gBb, [-12.8, -13, -59]);
    K.e(K.cyl(4, 37, 'x', 20), 'acier', gBb, { pos: [-28, -13, -59] });                         // noyau : face polaire à x = -9,5
    K.e(K.boite(42, 2.5, 22), 'galva', gBb, { pos: [-27.5, -26.8, -59] }); K.e(K.boite(2.5, 27, 22), 'galva', gBb, { pos: [-47.3, -14.5, -59] });
    K.e(K.boite(30, 4, 9), 'galva', gBb, { pos: [-27.5, -27.5, -69.3] });
    var mLu = K.matiere(new T.MeshBasicMaterial({ color: C('#19c56b'), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
    var lueur = new T.Mesh(K.cyl(13.4, 31, 'x', 32), mLu); lueur.position.set(-29, -13, -59); lueur.renderOrder = 6; lueur.visible = false; lueur.raycast = function () {}; gBb.add(lueur);
    K.mobile(gBb, [[.45, 1, -10, 0, 58]]);

    /* ---------- armature (charnière en bas), peigne isolant, ressort de rappel ---------- */
    var gAr = P('armature'), aI = new T.Group(); aI.position.set(-7.5, -25.5, -59); gAr.add(aI);
    K.e(K.boite(2, 28, 18), 'acier', aI, { pos: [0, 14, 0] });
    K.e(K.cyl(.9, 21, 'z', 10), 'tige', gAr, { pos: [-7.5, -25.5, -59] });
    var pg = new T.Group(); gAr.add(pg);                                                         // peigne : tire les trois lames mobiles
    M(K.boite(56.5, 3, 1.6), mPheno, pg, [21.8, -10, -52.2]);
    [18, 32, 46].forEach(function (x) { M(K.boite(1.6, 3, 9), mPheno, pg, [x + 1.3, -10, -57.4]); });
    var rs = new T.Group(); rs.position.set(8.6, 1.6, -59); rs.rotation.z = PI / 2; gAr.add(rs);
    K.e(K.ressort(1.5, 10.2, 8, .28), 'ressort', rs, { aretes: false });
    K.mobile(gAr, [[.45, 1, 4, 0, 82]]);

    /* ---------- contacts : lames de laiton, pastilles argentées. A (1→3), B (1→4), X–X (auxiliaire) ---------- */
    var gCt = P('contacts'), lames = [];
    M(K.boite(43, 5, 23.8), mBake, gCt, [29.5, -31.5, -61.9]); M(K.boite(43, 4, 23.8), mBake, gCt, [29.5, 8, -61.9]);
    K.e(K.boite(1.4, 5, 6), 'galva', gCt, { pos: [8.6, 3.4, -59] });                             // attache du ressort
    function pastille(par, x, y) { K.e(K.cyl(2.1, 1, 'x', 16), 'inox', par, { pos: [x, y, 0], aretes: false }); }
    function fixe(x, bas, yp) {      // lame fixe, pendue à la barre du haut
      K.e(K.boite(1.2, 6 - bas, 10), 'laiton', gCt, { pos: [x, (6 + bas) / 2, -59] }); K.e(K.boite(1.2, 2.6, 5), 'laiton', gCt, { pos: [x, 11.3, -59] });
      var g = new T.Group(); g.position.set(0, 0, -59); gCt.add(g); pastille(g, x + 1.1, yp);
    }
    function mobile(x, haut, yp, ang) {   // lame mobile : debout sur le socle (haut = false) ou pendue (haut = true)
      var g = new T.Group(); g.position.set(x, haut ? 6 : -29, -59); gCt.add(g);
      K.e(K.boite(.8, 29, 10), 'laiton', g, { pos: [0, haut ? -14.5 : 14.5, 0] }); pastille(g, -.9, yp - g.position.y);
      K.e(K.boite(1.2, 2.6, 5), 'laiton', gCt, { pos: [x, haut ? 11.3 : -35.3, -59] });
      lames.push({ g: g, a: ang });
    }
    fixe(39.6, -7, -3); mobile(46, false, -3, .137);      // A : bornes 1 → 3
    fixe(25.6, -7, -3); mobile(32, false, -3, .137);      // B : bornes 1 → 4
    fixe(11, -23.5, -20); mobile(18, true, -20, -.1625);  // X–X : contact auxiliaire isolé
    K.mobile(gCt, [[.45, 1, 22, 0, 58]]);

    /* ---------- capot de plastique transparent (enlevé en vue intérieure) ---------- */
    var gCp = P('capot');
    K.e(K.boite(101.5, 46, 29), 'pvc', gCp, { pos: [.75, -12, -58.5] });
    K.amovibles.push(gCp); K.mobile(gCp, [[.3, .75, -70, -8, 125]]);

    /* ---------- bornier 1 2 3 4 : grosses vis, cloisons ---------- */
    var gBn = P('bornier');
    M(K.boite(104, 15, 25.8), mBake, gBn, [0, -53.5, -60.9]);
    [-51.2, -25, 0, 25, 51.2].forEach(function (x) { M(K.boite(1.6, 11.5, 8), mBake, gBn, [x, -51.75, -44]); });
    [-37.5, -12.5, 12.5, 37.5].forEach(function (x, n) { vis(gBn, x, -53.5, -48, 3.5, true); marque(gBn, String(n + 1), x - 8.6, -49.4, -47.9, 6.6); });
    K.mobile(gBn, [[.45, 1, 0, -30, 40]]);

    /* ---------- câblage interne, plaqué au fond ---------- */
    var gCa = P('cablage'), W = { on: [], bt: [], c3: [] }, BLEU = '#2c4a86', NOIR = '#1c1e21', BLANC = '#e4e1d6', ROUGE = '#93291f', BRUN = '#6a4424', GRISX = '#878c93', LAITON = '#b88d33';
    W.bt.push(fil(gCa, [[-14, 36, -42], [-14, 44, -49.4], [-26, 44, -50.6], [-26, 50, -51.3]], .9, BLEU));                                                   // secondaire → T
    W.bt.push(fil(gCa, [[-44, 50, -51.3], [-44, 44.4, -52], [-53.5, 44.4, -60], [-53.5, 36, FOND], [-53.5, -20, FOND], [-49.5, -20, FOND], [-46.6, -20, -62]], .9, BLEU));   // T → bobine
    W.bt.push(fil(gCa, [[-22, 20, -42], [-22, 12.4, -49], [-22, 11.5, FOND], [-51, 11.5, FOND], [-51, -6, FOND], [-49.5, -6, FOND], [-46.6, -6, -62]], .9, BLEU));           // bobine → secondaire
    W.on.push(fil(gCa, [[-10, 20, -42], [-10, 12, -49], [-10, 8.5, FOND], [1.5, 8.5, FOND], [1.5, -36.5, FOND]], .9, NOIR));                                 // primaire → barre commune (borne 1)
    W.on.push(fil(gCa, [[-7, 20, -42], [-7, 13, -49], [-7, 11.5, FOND], [5, 11.5, FOND], [5, -41, -72.4], [-12.5, -41, -72.4], [-12.5, -45.3, -53], [-12.5, -50, -47]], .9, BLANC));   // primaire → borne 2
    W.on.push(fil(gCa, [[-37.5, -50, -47], [-37.5, -45.3, -53], [-37.5, -36.5, -73], [1.5, -36.5, -73]], .85, LAITON));                                      // barre commune : borne 1 →
    W.c3.push(fil(gCa, [[1.5, -36.5, -73], [32, -36.5, -73], [46, -36.5, -73]], .85, LAITON));                                                              // … → lames mobiles A et B
    W.c3.push(fil(gCa, [[39.6, 12, -60], [39.6, 13, FOND], [52, 13, FOND], [52, -40, FOND], [12.5, -40, FOND], [12.5, -45.3, -53], [12.5, -50, -47]], .9, ROUGE));        // contact A → borne 3
    fil(gCa, [[25.6, 12, -60], [25.6, 15.6, FOND], [54.4, 15.6, FOND], [54.4, -43, FOND], [37.5, -43, FOND], [37.5, -45.6, -53], [37.5, -50, -47]], .9, BRUN);            // contact B → borne 4
    fil(gCa, [[11, 12, -60], [11, 14, FOND], [11, 44, FOND], [26, 44, FOND], [26, 45.6, -55], [26, 50, -51.3]], .9, GRISX);                                 // X
    fil(gCa, [[18, 12, -60], [18, 14, FOND], [18, 41, FOND], [44, 41, FOND], [44, 45.6, -55], [44, 50, -51.3]], .9, GRISX);                                 // X

    /* ---------- thermostat mural + câble basse tension à deux fils ---------- */
    var gTh = P('thermostat');
    K.e(ext(rr(-187, -12, -113, 92, 7), 2.4, -75), 'blanc', gTh);
    K.e(ext(rr(-185, -10, -115, 90, 9), 15, -72.6, 2.2), 'plast', gTh, { angle: 50 });
    var tTh = toile(400, 176, function (c, w, h) {
      c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#23272d'; c.textAlign = 'center';
      for (var n = 0; n <= 20; n++) { var x = 40 + n * 16, g = n % 5 === 0; c.fillRect(x - (g ? 2 : 1), 96, g ? 4 : 2, g ? 44 : 26); if (g) { c.font = 'bold 34px ' + POLICE; c.fillText(String(10 + n), x, 76); } }
      c.fillStyle = '#c8362a'; c.fillRect(40 + 11 * 16 - 3, 92, 6, 62);                                   // réglage
    });
    var cad = new T.Mesh(new T.PlaneGeometry(50, 22), mat({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, map: tTh, roughness: .35 })); cad.position.set(-150, 62, -55.25); gTh.add(cad);
    for (i = 0; i < 6; i++) K.e(K.boite(40, 1.5, .8), 'gris', gTh, { pos: [-150, 10 + i * 5, -55.2], aretes: false });
    var lev = new T.Group(); gTh.add(lev);
    K.e(K.boite(7, 6, 5), 'gris', lev, { pos: [-162, 91.5, -63] }); K.e(K.boite(1, 3.4, 5.1), 'rouge', lev, { pos: [-162, 92, -63], aretes: false });
    var gFT = P('cableT'), BEIGE = '#b9aa8b';
    W.bt.push(fil(gFT, [[-150, -9, -68], [-150, -34, -68], [-98, -34, -64], [-98, 52.5, -54], [-58.6, 52.5, -50]], 2.1, BEIGE, 13));
    W.bt.push(fil(gFT, [[-57.4, 52.3, -50], [-52, 52.5, -50.6], [-46.6, 52.5, -51.3]], .75, '#a3372c', 1.5));
    W.bt.push(fil(gFT, [[-57.4, 52.9, -50], [-55, 62.4, -55], [-26, 62.4, -55], [-26, 55, -51.3]], .75, BLANC, 2.5));

    /* ---------- alimentation 120 V et câble de la charge : par la débouchure du dessous ---------- */
    var gAl = P('alim'), GAINE = '#d9d6cb';
    K.e(K.cyl(12, 1.6, 'y', 6), 'acier', gAl, { pos: [0, -64.5, -37] });                                   // contre-écrou
    K.e(K.cyl(11.4, 8, 'y', 24), 'acier', gAl, { pos: [0, -70.5, -37] });                                  // raccord
    K.e(K.cyl(10.4, 18, 'y', 24, true), 'galva', gAl, { pos: [0, -83.5, -37] });                           // bout de conduit
    W.on.push(fil(gAl, [[-3.2, -84, -37], [-3.2, -112, -37]], 3.3, GAINE, 4));
    W.on.push(fil(gAl, [[-4, -84, -37], [-4, -63.8, -40], [-37.5, -63.8, -45], [-37.5, -57.6, -46.8]], 1.1, NOIR, 2.4));       // L1 → borne 1
    W.on.push(fil(gAl, [[-1.4, -84, -37], [-1.4, -61.2, -42], [-14.2, -61.2, -45.6], [-14.2, -57.2, -46.8]], 1.1, BLANC, 2));   // L2 → borne 2
    var gFC = P('cableCharge');
    W.c3.push(fil(gFC, [[3.2, -84, -37], [3.2, -106, -37], [98, -106, -37], [98, 2.8, -24.8], [129, 2.8, -24.8]], 3.3, GAINE, 12));
    W.c3.push(fil(gFC, [[4, -84, -37], [4, -63.8, -40], [12.5, -63.8, -45], [12.5, -57.6, -46.8]], 1.1, NOIR, 2.4));           // borne 3 → charge
    W.c3.push(fil(gFC, [[1.4, -84, -37], [1.4, -58.8, -44], [-10.6, -58.8, -46.2], [-10.6, -56.6, -46.8]], 1.1, BLANC, 1.8));  // charge → borne 2

    /* ---------- circulateur (vu de face : le bouchon fendu de l'arbre tourne quand il est alimenté) ---------- */
    var gCi = P('circulateur'), cx = 150, cy = -30;
    gCi.scale.setScalar(.8); gCi.position.set(cx * .2, cy * .2, -52 * .2);   // un peu plus petit que nature : c'est le relais qui est à l'étude
    K.e(K.cyl(14, 124, 'y', 28), 'cuivre', gCi, { pos: [cx, cy, -52] });
    [-1, 1].forEach(function (s) {
      M(K.cyl(23, 7, 'y', 8), mPompe, gCi, [cx, cy + s * 44, -52]); M(K.cyl(23, 4, 'y', 8), mFer, gCi, [cx, cy + s * 49.6, -52]);
      [-1, 1].forEach(function (t) { K.e(K.cyl(2.6, 16, 'y', 6), 'acier', gCi, { pos: [cx + t * 18.5, cy + s * 46.5, -52], aretes: false }); });
    });
    M(K.tour([[0, -14], [31, -14], [38, -8], [38, 6], [31, 14], [0, 14]], F, 48), mPompe, gCi, [cx, cy, -52]);
    M(K.cyl(29, 44, F, 48), mMoteur, gCi, [cx, cy, -16]);
    [-31, -23, -15, -7, 1].forEach(function (z) { M(K.tore(29.4, 1.1, F, 48), mMoteur, gCi, [cx, cy, z], false); });
    M(K.tour([[0, 0], [29, 0], [29, 3], [21, 8.5], [0, 8.5]], F, 48), mMoteur, gCi, [cx, cy, 6]);
    var rot = new T.Group(); rot.position.set(cx, cy, 14.5); gCi.add(rot);
    K.e(K.cyl(5.6, 1.8, F, 24), 'laiton', rot, { pos: [0, 0, .9], aretes: false }); K.e(K.boite(9, 1.5, .5), 'noirMat', rot, { pos: [0, 0, 1.9], aretes: false });
    K.e(K.boite(34, 20, 30), 'gris', gCi, { pos: [cx, 9, -18] }); K.e(K.boite(35.5, 1.6, 31.5), 'gris', gCi, { pos: [cx, 19.6, -18] });
    K.e(K.cyl(5.2, 7, 'x', 16), 'acier', gCi, { pos: [cx - 20, 11, -18] });
    K.e(K.boite(20, 9, .5), 'inox', gCi, { pos: [cx, 8, -2.8], aretes: false });

    /* ---------- couvercle de tôle : se glisse par-dessus, tenu par une vis ; plaque signalétique sans logo ---------- */
    var gCo = P('couvercle');
    var jupe = rr(-58.5, -68, 58.5, 68, 5); jupe.holes.push(rr(-57.3, -66.8, 57.3, 66.8, 4.2, true));
    M(ext(jupe, 22, -22), mTole, gCo); M(ext(rr(-58.5, -68, 58.5, 68, 5), 1.2, 0), mTole, gCo);
    var tPl = toile(640, 300, function (c, w, h) {
      c.fillStyle = '#d9d7cd'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2d31'; c.lineWidth = 5; c.strokeRect(12, 12, w - 24, h - 24);
      c.fillStyle = '#1d2024'; c.textAlign = 'center'; c.font = 'bold 92px ' + POLICE; c.fillText('RA832A', w / 2, 112);
      c.font = '500 44px ' + POLICE; c.fillText('Relais de commutation', w / 2, 176);
      c.font = '30px ' + POLICE; c.fillText('120 V  ·  24 V  ·  à valider', w / 2, 240);
    });
    var pl = new T.Mesh(new T.PlaneGeometry(74, 34.7), mat({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, map: tPl, roughness: .4, metalness: .25 })); pl.position.set(0, 22, 1.28); gCo.add(pl);
    vis(gCo, 0, -57, 1.2, 3.2);
    K.amovibles.push(gCo); K.mobile(gCo, [[0, .28, 0, 0, 45], [.28, .6, 0, 190, -45]]);

    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, z * k); }
    anc(gBo, 57, 30, -37); anc(gCo, 40, 60, 1); anc(gCa, 52, -15, FOND); anc(gFT, -98, 10, -60); anc(gAl, -3, -100, -37); anc(gFC, 50, -106, -37);
    anc(gBT, -35, 59, -52); anc(gBX, 35, 59, -52); anc(gBn, 0, -61, -48); anc(gCt, 46, -14, -54); anc(gAr, -7.5, 2, -50); anc(gBb, -29, -24, -50); anc(gTr, -18, 42, -50);
    K.cadres.tout = [-188 * k, -114 * k, -75 * k, 184 * k, 94 * k, 6 * k]; K.cadres.meca = [-58 * k, -48 * k, -75 * k, 58 * k, 20 * k, -40 * k]; K.cadres.relais = [-62 * k, -72 * k, -75 * k, 62 * k, 70 * k, 0];
    return K.fin({ armIn: aI, peigne: pg, ressortIn: rs, HR: 10.2, lames: lames, lueur: lueur, fils: W, levTh: lev, rotor: rot });
  }

  /* ====================================================================
     9. VALVE DE ZONE MOTORISÉE V8043E (aucune marque) — construite en MILLIMÈTRES, groupe à
        l'échelle 0,3. Tuyau de cuivre 3/4 po le long de X ; le plan de coupe (Z = 0) passe par
        l'axe du tuyau : on voit le siège et la boule. Valve à 2 voies normalement fermée :
        une boule de caoutchouc au bout d'un bras pivote sur une tige verticale (derrière l'axe,
        à z = −14) et s'écarte du siège vers l'aval. Tête motorisée au-dessus : moteur 24 V,
        pignons et secteur denté, ressort de rappel, interrupteur de fin de course, levier manuel.
        Intérieur de la tête reconstitué (voir SOURCES.md).
     ==================================================================== */
  function valvezone(E) {
    var K = elec(outils(E, 34)), T = K.T, PI = K.PI, k = .3, H = outilsMM(K), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var M = H.M, rr = H.rr, C = H.C, LAI = 0xb8923f, CUI = 0x9c5a3c, SX = -5.9, SZ = -14;   // SX, SZ : axe de la tige
    var mBake = H.mat({ color: C(0x1b1b1d), roughness: .8 }), mCaout = H.mat({ color: C(0x2a2422), roughness: .92 });
    var mInox = H.mat({ color: C(0xd9dcdf), roughness: .22, metalness: .95 }), mMoteur = H.mat({ color: C(0x9aa0a6), roughness: .35, metalness: .8 });
    var mBob = H.mat({ color: C(0xb5622e), roughness: .45, metalness: .3 }), mOrange = H.mat({ color: C(0xd9772a), roughness: .6 });
    function debout(geo, y) { geo.rotateX(PI / 2); geo.translate(0, y, 0); return geo; }   // forme dessinée dans le plan (x, z), épaisseur vers le bas à partir de y
    function denture(R, n, a0, a1, h, y) {
      var s = new T.Shape(), plein = a1 - a0 > 6.2, N = Math.max(3, Math.round(n * (a1 - a0) / (2 * PI))) * 2, j;
      if (!plein) s.moveTo(0, 0);
      for (j = 0; j <= N - (plein ? 1 : 0); j++) { var a = a0 + (a1 - a0) * j / N, r = R + (j % 2 ? 1 : -1), x = r * Math.cos(a), z = r * Math.sin(a); if (j === 0 && plein) s.moveTo(x, z); else s.lineTo(x, z); }
      s.closePath();
      return debout(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }), y + h);
    }

    /* ---------- bouts de tuyau de cuivre 3/4 po (soudés dans le corps) ---------- */
    var gTu = P('tuyaux');
    [-1, 1].forEach(function (s) {
      K.m(K.tour(K.clos([[9.95, 24], [11.1, 24], [11.1, 104], [9.95, 104]]), 'x', 32), 'cuivre', gTu).scale.x = s;
    });
    K.mobile(gTu, []);

    /* ---------- corps de laiton : deux bouts à souder, chambre ronde, bride du dessus ---------- */
    var gC = P('corps');
    K.m(K.tour([[0, -41], [13.4, -41], [13.9, -40], [13.9, -28], [16.5, -25], [16.5, -16], [0, -16]], 'x', 40), 'laiton', gC);
    K.m(K.tour([[0, 16], [16.5, 16], [16.5, 25], [13.9, 28], [13.9, 40], [13.4, 41], [0, 41]], 'x', 40), 'laiton', gC);
    K.m(K.tour([[0, -21], [18.5, -21], [21, -18.5], [21, 17], [25, 19.5], [25, 23], [0, 23]], 'y', 44), 'laiton', gC);
    K.doublure(K.cyl(11.15, 17, 'x', 28, true), LAI, gC, [-32.5, 0, 0]); K.doublure(K.cyl(11.15, 17, 'x', 28, true), LAI, gC, [32.5, 0, 0]);
    K.doublure(K.cyl(9.95, 8, 'x', 28, true), LAI, gC, [-20.4, 0, 0]); K.doublure(K.cyl(9.95, 8, 'x', 28, true), LAI, gC, [20.4, 0, 0]);
    K.doublure(K.tour([[0, -17], [17, -17], [17, 23]], 'y', 40), LAI, gC);
    K.doublure(K.cyl(9.7, 80, 'x', 28, true), CUI, gTu, [-64, 0, 0]); K.doublure(K.cyl(9.7, 80, 'x', 28, true), CUI, gTu, [64, 0, 0]);
    K.mobile(gC, []);
    /* siège de laiton (côté arrivée) */
    var gSi = P('siege');
    K.m(K.tour(K.clos([[6.6, -18.5], [10.4, -18.5], [10.4, -11.6], [8.4, -10.6], [6.6, -12.2]]), 'x', 32), 'laiton', gSi);

    /* ---------- plaque, tige d'inox, bras et boule de caoutchouc ---------- */
    var gEq = P('equipage'), tI = new T.Group(); tI.position.set(SX, 0, SZ); gEq.add(tI);
    K.m(K.boite(86, 3.4, 57), 'laiton', gEq, { pos: [0, 24.3, 0] });   // mord de 0,4 mm dans le corps (pas de faces confondues)
    [[-37, -23], [37, -23], [-37, 23], [37, 23]].forEach(function (p) {
      K.e(K.cyl(2.9, 1.6, 'y', 6), 'acier', gEq, { pos: [p[0], 26.8, p[1]] });
    });
    M(K.cyl(2.3, 45, 'y', 14), mInox, tI, [0, 17.5, 0], false);
    M(K.boite(4.4, 3, 15), mInox, tI, [0, 0, 7]);
    M(new T.SphereGeometry(8.5, 30, 22), mCaout, tI, [0, 0, 14], false);
    K.mobile(gEq, [[.1, .95, 0, 30, 0]]);
    var gJo = P('joint');
    M(K.tore(3.6, 1.3, 'y', 28), mCaout, gJo, [SX, 21.3, SZ], false);
    K.mobile(gJo, [[.1, .95, 0, 15, 0]]);

    /* ---------- levier d'ouverture manuelle (même axe que la tige, sort par la fente du devant) ---------- */
    var gLv = P('levier'), lvI = new T.Group(); lvI.position.set(SX, 28.4, SZ); gLv.add(lvI);
    K.e(K.boite(4, 1.4, 52), 'acier', lvI, { pos: [0, 0, 26] });
    M(K.boite(6.5, 5, 7), mBake, lvI, [0, 0, 53]);
    K.mobile(gLv, [[.1, .95, 0, 36, 22]]);

    /* ---------- pignons et secteur denté ---------- */
    var gEn = P('engrenages'), aI = new T.Group(), bI = new T.Group(), mI = new T.Group(), BX = -18.6, BZ = 4, MX = 0, MZ = 0;   // moteur au centre du boîtier ; roue intermédiaire à gauche, à 19 mm du moteur et 22 mm de la tige
    aI.position.set(SX, 0, SZ); bI.position.set(BX, 0, BZ); mI.position.set(MX, 0, MZ); gEn.add(aI); gEn.add(bI); gEn.add(mI);
    K.e(denture(16, 40, 2.636 - .85, 2.636 + .85, 2.4, 31), 'laiton', aI); K.e(K.cyl(4.6, 4, 'y', 16), 'laiton', aI, { pos: [0, 32.4, 0] });
    var dg = new T.Group(); dg.rotation.y = .2; aI.add(dg); K.e(K.boite(3.2, 2, 25), 'laiton', dg, { pos: [0, 32.2, 12.5] });        // doigt qui actionne la fin de course
    K.e(denture(6, 14, 0, 2 * PI, 3, 30.6), 'laiton', bI); K.e(denture(16, 40, 0, 2 * PI, 2, 34), 'laiton', bI); K.e(K.cyl(1.4, 12, 'y', 10), 'tige', bI, { pos: [0, 33, 0], aretes: false });
    K.e(denture(3, 8, 0, 2 * PI, 3.4, 34), 'acier', mI); K.e(K.cyl(1.1, 6, 'y', 8), 'tige', mI, { pos: [0, 39, 0], aretes: false });
    K.mobile(gEn, [[.1, .95, 0, 52, 0]]);

    /* ---------- ressort de rappel ---------- */
    var gRe = P('ressort');
    K.e(K.ressort(4, 5.2, 4, .7), 'ressort', gRe, { pos: [SX, 34.6, SZ], aretes: false });
    K.e(K.boite(1.4, 1.4, 10), 'ressort', gRe, { pos: [SX + 4, 39.6, SZ - 5], aretes: false });
    K.mobile(gRe, [[.1, .95, 0, 70, 0]]);

    /* ---------- petit moteur synchrone 24 V ---------- */
    var gMo = P('moteur');
    M(K.tour([[0, 41], [15, 41], [15, 61], [13.6, 62.6], [0, 62.6]], 'y', 40), mMoteur, gMo, [MX, 0, MZ]);
    M(K.cyl(15.3, 9, 'y', 40), mBob, gMo, [MX, 51, MZ], false);
    K.e(K.cyl(17, 1.2, 'y', 36), 'galva', gMo, { pos: [MX, 40.5, MZ] });
    [[15.5, 4], [4, -15.3]].forEach(function (d) { K.e(K.cyl(1.6, 13.9, 'y', 8), 'acier', gMo, { pos: [MX + d[0], 32.95, MZ + d[1]], aretes: false }); });   // colonnettes : hors du chemin du levier, du doigt et de la roue
    K.mobile(gMo, [[.1, .95, 0, 88, 0]]);

    /* ---------- interrupteur de fin de course ---------- */
    var gFi = P('fincourse'), pI = new T.Group(); gFi.add(pI);
    M(K.boite(20, 15, 12), mBake, gFi, [30.4, 35.5, -4]);
    K.e(K.cyl(1.5, 3.4, 'x', 12), 'rouge', pI, { pos: [18.8, 32.4, -3.2], aretes: false });
    [[26, -4], [35, -4]].forEach(function (p) { K.e(K.cyl(1.2, 12.6, 'z', 8), 'laiton', gFi, { pos: [p[0], 38, p[1]], aretes: false }); });
    K.mobile(gFi, [[.1, .95, 18, 52, 0]]);

    /* ---------- fils : 2 jaunes (moteur), 2 rouges (fin de course), marettes, câbles ---------- */
    var W = { mot: [], fin: [] }, JAU = '#d2aa1e', RGE = '#b3261e', BEIGE = '#b9aa8b';
    function marette(par, x, y, z) { var m = M(K.tour([[0, 0], [2.7, 0], [2.9, 2], [1.7, 8], [0, 8]], 'x', 14), mOrange, par, [x, y, z], false); m.scale.x = x < 0 ? -1 : 1; }
    var gFM = P('filsMoteur');
    W.mot.push(H.fil(gFM, [[-12, 58, 1], [-30, 56, -1], [-44.5, 50, -2], [-60, 50, -2], [-79, 48, -2]], 1.2, JAU, 3));
    W.mot.push(H.fil(gFM, [[-13, 54, 6], [-30, 51, 3], [-44.5, 47, 2], [-60, 45.5, 3], [-79, 42, 3]], 1.2, JAU, 3));
    marette(gFM, -79, 48, -2); marette(gFM, -79, 42, 3);
    K.e(K.tore(3.4, 1.2, 'x', 20), 'noirMat', gFM, { pos: [-44.6, 48.5, 0], aretes: false });
    var gFF = P('filsFin');
    W.fin.push(H.fil(gFF, [[38, 41, -4], [42, 43, -3], [44.5, 47, -2], [60, 48, -2], [79, 46, -2]], 1.2, RGE, 3));
    W.fin.push(H.fil(gFF, [[38, 37, 0], [42, 40, 1], [44.5, 44, 2], [60, 43.5, 3], [79, 40, 3]], 1.2, RGE, 3));
    marette(gFF, 79, 46, -2); marette(gFF, 79, 40, 3);
    K.e(K.tore(3.4, 1.2, 'x', 20), 'noirMat', gFF, { pos: [44.6, 45.5, 0], aretes: false });
    W.fin.push(H.fil(gFF, [[86, 43, 0], [112, 43, 0], [124, 30, 0], [124, -62, 0]], 2.1, BEIGE, 12));       // vers le circulateur

    /* ---------- thermostat mural + câble à deux fils ---------- */
    var gTh = P('thermostat'), TX = -176, TZ = -40;
    K.e(H.ext(rr(TX - 37, 20, TX + 37, 124, 7), 2.4, TZ), 'blanc', gTh);
    var ge = new T.ExtrudeGeometry(rr(TX - 35, 22, TX + 35, 122, 9), { depth: 15, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 2.2, bevelSegments: 3, curveSegments: 8 }); ge.translate(0, 0, TZ + 2.4);
    K.e(ge, 'plast', gTh, { angle: 50 });
    var tTh = H.toile(400, 176, function (c, w, h) {
      c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#23272d'; c.textAlign = 'center';
      for (var n = 0; n <= 20; n++) { var x = 40 + n * 16, g = n % 5 === 0; c.fillRect(x - (g ? 2 : 1), 96, g ? 4 : 2, g ? 44 : 26); if (g) { c.font = 'bold 34px ' + H.POLICE; c.fillText(String(10 + n), x, 76); } }
      c.fillStyle = '#c8362a'; c.fillRect(40 + 11 * 16 - 3, 92, 6, 62);
    });
    var cad = new T.Mesh(new T.PlaneGeometry(50, 22), H.decal({ map: tTh, roughness: .35 })); cad.position.set(TX, 94, TZ + 19.75); gTh.add(cad);
    for (i = 0; i < 6; i++) K.e(K.boite(40, 1.5, .8), 'gris', gTh, { pos: [TX, 42 + i * 5, TZ + 19.8], aretes: false });
    var lev = new T.Group(); gTh.add(lev);
    K.e(K.boite(7, 6, 5), 'gris', lev, { pos: [TX - 12, 123.5, TZ + 12] }); K.e(K.boite(1, 3.4, 5.1), 'rouge', lev, { pos: [TX - 12, 124, TZ + 12], aretes: false });
    W.mot.push(H.fil(gTh, [[TX, 22, TZ + 6], [TX, 6, TZ + 6], [-128, 6, -24], [-104, 32, -8], [-86, 45, 0]], 2.1, BEIGE, 14));

    /* ---------- couvercle d'acier inoxydable, bords arrondis ; fente AUTO / MAN. OPEN ; marquage sans logo ---------- */
    var gCo = P('couvercle');
    var jupe = rr(-44.5, -30, 44.5, 30, 7); jupe.holes.push(rr(-43.5, -29, 43.5, 29, 6.2, true));
    M(debout(new T.ExtrudeGeometry(jupe, { depth: 54, bevelEnabled: false, curveSegments: 10 }), 81), mInox, gCo, null, 50);
    M(debout(new T.ExtrudeGeometry(rr(-42.5, -28, 42.5, 28, 5), { depth: 1, bevelEnabled: true, bevelThickness: 2, bevelSize: 2, bevelSegments: 3, curveSegments: 10 }), 83), mInox, gCo, null, 50);
    K.e(K.boite(40, 3.4, .6), 'noirMat', gCo, { pos: [6, 28.6, 30.05], aretes: false, ombre: false });                                       // fente du levier
    H.marque(gCo, 'AUTO', -9, 35.4, 30.12, 15, 4.6, '#23262a'); H.marque(gCo, 'MAN. OPEN', 18, 35.4, 30.12, 26, 4.6, '#23262a');
    H.marque(gCo, 'V8043E', 0, 68, 30.12, 44, 9, '#23262a'); H.marque(gCo, 'Valve de zone · 24 V · à valider', 0, 58.5, 30.12, 64, 4.4, '#23262a');
    K.amovibles.push(gCo); K.mobile(gCo, [[.1, .95, 0, 118, 0]]);

    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gTu, -80, 11, 0); anc(gC, 22, -20, 0); anc(gSi, -14.5, -10.4, 0); anc(gEq, 4, 0, 0); anc(gJo, SX, 21.3, SZ); anc(gCo, 40, 78, 0);
    anc(gFM, -62, 50, 0); anc(gFF, 62, 48, 0); anc(gMo, MX, 62, MZ); anc(gRe, SX, 46, SZ); anc(gFi, 34, 43, -4); anc(gLv, SX, 28.4, 46); anc(gEn, BX - 10, 32, BZ);
    K.cadres.tout = [-216 * k, -66 * k, -42 * k, 130 * k, 128 * k, 34 * k]; K.cadres.valve = [-96 * k, -24 * k, -30 * k, 96 * k, 66 * k, 30 * k];
    K.cadres.corps = [-50 * k, -27 * k, -26 * k, 50 * k, 30 * k, 26 * k]; K.cadres.tete = [-56 * k, 16 * k, -32 * k, 56 * k, 70 * k, 50 * k];
    return K.fin({ k: k, tigeIn: tI, secteurIn: aI, roueIn: bI, pignonIn: mI, levierIn: lvI, poussoir: pI, fils: W, levTh: lev });
  }

  /* ====================================================================
     10. CHAUDIÈRE ÉLECTRIQUE BTH Ultra (aucune marque) — forme refaite le 9 déc. d'après une photo
         fournie par Jérémy : boîtier HORIZONTAL bleu sarcelle à persiennes, 546 mm de long × 229 de
         haut × 248 de profond (dos à z = −124), bas des faces avant et arrière en biseau.
         Construite en MILLIMÈTRES, groupe à l'échelle 0,13. Le plan de coupe (Z = 0) coupe le
         boîtier et le réservoir dans leur longueur.
         Dessus : soupape (gauche), alimentation (centre), indicateur (droite). Dessous : retour, vidange.
         Dedans : réservoir horizontal isolé à gauche et au centre, 4 éléments à immersion vissés par
         le bout gauche ; compartiment électrique à droite. Intérieur et câblage reconstitués (SOURCES.md).
     ==================================================================== */
  function chaudiere(E) {
    var K = elec(outils(E, 62)), T = K.T, PI = K.PI, k = .13, H = outilsMM(K), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var M = H.M, rr = H.rr, ext = H.ext, C = H.C, FOND = -121.4, BIS = .889;
    var mBleu = H.mat({ color: C(0x256f86), roughness: .5, metalness: .25, side: T.DoubleSide }, true);
    var mPorte = H.mat({ color: C(0x256f86), roughness: .5, metalness: .25 }), mFente = H.mat({ color: C(0x174f60), roughness: .6, metalness: .2 });
    var mCloison = H.mat({ color: C(0xaab0b6), roughness: .45, metalness: .7, side: T.DoubleSide }, true);
    var mBake = H.mat({ color: C(0x1b1b1d), roughness: .8 }), mGrisF = H.mat({ color: C(0x3a3f45), roughness: .6 }), mRuban = H.mat({ color: C(0xd8b85c), roughness: .78 });
    var mFer = H.mat({ color: C(0x7d848b), roughness: .48, metalness: .7 }), mPompe = H.mat({ color: C(0x2f4a5c), roughness: .5, metalness: .3 }), mMoteur = H.mat({ color: C(0x24272b), roughness: .45, metalness: .35 });
    function fil(par, pts, r, coul, ray) { return H.fil(par, pts, r, coul, ray || 3.5); }
    function visH(par, x, y, z, r) { K.e(K.boite(r * 2.6, r * 2.6, 1.6), 'laiton', par, { pos: [x, y, z + .8] }); K.e(K.cyl(r, 3, 'z', 6), 'acier', par, { pos: [x, y, z + 3] }); }
    function persiennes(par, x, y, z, versX) { for (var n = 0; n < 7; n++) { var m = M(versX ? K.boite(2.4, 4.6, 34) : K.boite(36, 4.6, 2.4), mFente, par, [x, y - n * 12.5, z], false); m.castShadow = false; } }

    /* ---------- boîtier d'acier peint bleu sarcelle (ouvert vers l'avant), bas en biseau, cloison ---------- */
    var gBo = P('boitier');
    M(K.boite(546, 1.5, 248), mBleu, gBo, [0, 113.75, 0], 35, true); M(K.boite(546, 1.5, 192), mBleu, gBo, [0, -113.75, 0], 35, true);
    M(K.boite(546, 194.5, 1.5), mBleu, gBo, [0, 17.25, -123.25], 35, true); M(K.boite(546, 1.5, 44.4), mBleu, gBo, [0, -97.25, -110], 35, true).rotation.x = BIS;
    var sBout = new T.Shape(); [[-124, 114.5], [124, 114.5], [124, -80], [96, -114.5], [-96, -114.5], [-124, -80]].forEach(function (p, n) { if (n) sBout.lineTo(p[0], p[1]); else sBout.moveTo(p[0], p[1]); });
    [-273, 271.5].forEach(function (x) { var g = new T.ExtrudeGeometry(sBout, { depth: 1.5, bevelEnabled: false }); g.rotateY(-PI / 2); g.translate(x + 1.5, 0, 0); M(g, mBleu, gBo, null, 35, true); });
    M(K.boite(1.5, 194, 245), mCloison, gBo, [133, -1, 0], 35, true);
    persiennes(gBo, -274, 36, -62, true); persiennes(gBo, -274, 36, -14, true);
    var tDg = H.toile(320, 200, function (c, w, h) {
      c.fillStyle = '#f4f2ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8281e'; c.fillRect(8, 8, w - 16, 78); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = 'bold 62px ' + H.POLICE; c.fillText('DANGER', w / 2, 68);
      c.fillStyle = '#1d2024'; c.font = 'bold 40px ' + H.POLICE; c.fillText('Haute tension', w / 2, 142); c.font = '26px ' + H.POLICE; c.fillText('Couper le courant', w / 2, 182);
    });
    var gd = new T.PlaneGeometry(56, 35); gd.rotateY(-PI / 2); var dg = new T.Mesh(gd, H.mat({ map: tDg, roughness: .5 })); dg.position.set(-273.2, 74, 62); gBo.add(dg);
    K.mobile(gBo, []);

    /* ---------- réservoir d'acier horizontal + isolant ---------- */
    var gRe = P('reservoir');
    K.m(K.tour(K.clos([[0, -215], [85, -215], [85, 115], [0, 115], [0, 111], [81, 111], [81, -211], [0, -211]]), 'x', 36), 'fonte', gRe);
    K.m(K.tour(K.clos([[85.3, -225], [95, -225], [95, 125], [85.3, 125]]), 'x', 36), 'isolant', gRe);
    K.m(K.cyl(95, 9.6, 'x', 36), 'isolant', gRe, { pos: [-220.2, 0, 0] }); K.m(K.cyl(95, 9.6, 'x', 36), 'isolant', gRe, { pos: [120.2, 0, 0] });
    K.mobile(gRe, []);

    /* ---------- 4 éléments chauffants à immersion, vissés par le bout gauche ---------- */
    var gEl = P('elements'), elems = [], EY = [-54, -18, 18, 54];
    EY.forEach(function (y) {
      var m = H.mat({ color: C(0x777b80), roughness: .45, metalness: .7, emissive: 0x000000 });
      var g = new T.Mesh(K.tube([[-222, y - 6, 0], [76, y - 6, 0], [88, y - 4.5, 0], [93, y, 0], [88, y + 4.5, 0], [76, y + 6, 0], [-222, y + 6, 0]], 3.6, 36, 8), m); g.castShadow = true; gEl.add(g);
      K.e(K.cyl(13, 13, 'x', 16), 'laiton', gEl, { pos: [-221.5, y, 0], aretes: false }); K.e(K.cyl(15.5, 12, 'x', 6), 'laiton', gEl, { pos: [-234, y, 0] });
      K.e(K.cyl(2.4, 4, 'x', 8), 'acier', gEl, { pos: [-242, y - 6, 0], aretes: false }); K.e(K.cyl(2.4, 4, 'x', 8), 'acier', gEl, { pos: [-242, y + 6, 0], aretes: false });
      K.e(K.boite(2, 3, 24), 'laiton', gEl, { pos: [-241, y + 6, -12], aretes: false });
      elems.push(m);
    });
    K.mobile(gEl, [[.1, .95, -356, 0, 0]]);

    /* ---------- sonde de température et haute limite à immersion (par le dessus du réservoir) ---------- */
    var gSo = P('sonde');
    K.e(K.cyl(3.4, 50, 'y', 10), 'inox', gSo, { pos: [44, 76, 0], aretes: false }); K.e(K.cyl(7.5, 9, 'y', 6), 'laiton', gSo, { pos: [44, 103, 0] });
    K.mobile(gSo, [[.1, .95, 0, 80, 60]]);
    var gHL = P('hautelimite');
    K.e(K.cyl(4.4, 50, 'y', 10), 'cuivre', gHL, { pos: [76, 76, 0], aretes: false }); M(K.boite(24, 13, 28), mBake, gHL, [76, 105.5, 0]);
    K.mobile(gHL, [[.1, .95, 0, 80, 60]]);

    /* ---------- dessus : alimentation (sortie) ; dessous : retour (entrée), avec leurs tuyaux ---------- */
    var gTu = P('tuyaux');
    K.e(K.cyl(21, 34, 'y', 20), 'fonte', gTu, { pos: [-5, 112, 0] }); K.e(K.cyl(19, 12, 'y', 6), 'galva', gTu, { pos: [-5, 135, 0] }); K.e(K.cyl(16.7, 130, 'y', 20), 'galva', gTu, { pos: [-5, 206, 0] });
    K.e(K.cyl(21, 34, 'y', 20), 'fonte', gTu, { pos: [20, -112, 0] }); K.e(K.cyl(19, 12, 'y', 6), 'galva', gTu, { pos: [20, -135, 0] }); K.e(K.cyl(16.7, 190, 'y', 20), 'galva', gTu, { pos: [20, -236, 0] });
    K.mobile(gTu, []);
    /* soupape de sûreté, sur le dessus à gauche, + tuyau de décharge vers l'arrière */
    var gSp = P('soupape');
    K.e(K.cyl(14, 34, 'y', 16), 'fonte', gSp, { pos: [-185, 110, 0] });
    K.e(K.cyl(15, 40, 'y', 20), 'laiton', gSp, { pos: [-185, 146, 0] }); K.e(K.cyl(11.5, 16, 'y', 16), 'laiton', gSp, { pos: [-185, 174, 0] });
    K.e(K.boite(34, 3, 9), 'acier', gSp, { pos: [-176, 184, 0] }); K.e(K.cyl(11, 26, 'z', 16), 'laiton', gSp, { pos: [-185, 142, -22] });
    K.e(K.tube([[-185, 142, -32], [-185, 142, -120], [-185, 132, -134], [-185, 100, -138], [-185, -300, -138]], 9.5, 30, 12), 'cuivre', gSp);
    K.mobile(gSp, [[.1, .95, 0, 80, 0]]);
    /* indicateur de température et de pression, debout sur le dessus à droite */
    var gIn = P('indicateur');
    K.e(K.cyl(6, 44, 'y', 10), 'laiton', gIn, { pos: [98, 106, -6], aretes: false }); K.e(K.cyl(31, 14, 'z', 28), 'noir', gIn, { pos: [98, 156, -2] });
    var tIn = H.toile(256, 256, function (c) {
      c.fillStyle = '#f2efe6'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.fillStyle = '#1d2024'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (var n = 0; n <= 24; n++) { c.save(); c.rotate((-120 + n * 10) * Math.PI / 180); c.fillRect(-1.5, -118, 3, n % 4 ? 12 : 22); c.restore(); c.save(); c.rotate((60 + n * 5) * Math.PI / 180); if (n % 2 === 0) c.fillRect(-1.5, -118, 3, 12); c.restore(); }
      c.font = 'bold 30px ' + H.POLICE; c.fillText('°F', 0, -52); c.fillText('lb/po²', 0, 62);
      c.strokeStyle = '#c8362a'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, 0); c.lineTo(52, -62); c.stroke(); c.strokeStyle = '#1d2024'; c.beginPath(); c.moveTo(0, 0); c.lineTo(-34, 56); c.stroke();
      c.beginPath(); c.arc(0, 0, 9, 0, 6.3); c.fill();
    });
    var fi = new T.Mesh(new T.CircleGeometry(27.5, 32), H.decal({ map: tIn, roughness: .4 })); fi.position.set(98, 156, 5.2); gIn.add(fi);
    K.mobile(gIn, [[.1, .95, 0, 80, 0]]);
    /* robinet de vidange, en dessous à gauche */
    var gVi = P('vidange');
    K.e(K.cyl(12, 30, 'y', 14), 'fonte', gVi, { pos: [-170, -108, 30] }); K.e(K.cyl(9, 22, 'y', 14), 'laiton', gVi, { pos: [-170, -133, 30] });
    K.e(K.cyl(8, 30, 'z', 14), 'laiton', gVi, { pos: [-170, -140, 42] }); K.e(K.cyl(10, 9, 'z', 14), 'laiton', gVi, { pos: [-170, -140, 60] });
    K.e(K.boite(18, 3, 5), 'acier', gVi, { pos: [-161, -148, 40] });
    K.mobile(gVi, [[.1, .95, 0, -70, 0]]);

    /* ---------- circulateur sur le retour, sous la chaudière ---------- */
    var gCi = P('circulateur'), cg = new T.Group(), rot = new T.Group(); cg.position.set(20, -215, 0); cg.scale.setScalar(.72); cg.rotation.z = PI / 2; gCi.add(cg);
    [-1, 1].forEach(function (s) { M(K.cyl(23, 7, 'x', 8), mPompe, cg, [s * 44, 0, 0]); M(K.cyl(23, 4, 'x', 8), mFer, cg, [s * 49.6, 0, 0]); });
    M(K.tour([[0, -14], [31, -14], [38, -8], [38, 6], [31, 14], [0, 14]], 'z', 32), mPompe, cg);
    M(K.cyl(29, 44, 'z', 32), mMoteur, cg, [0, 0, 36]); [21, 31, 41, 51].forEach(function (z) { M(K.tore(29.4, 1.1, 'z', 32), mMoteur, cg, [0, 0, z], false); });
    M(K.tour([[0, 0], [29, 0], [29, 3], [21, 8.5], [0, 8.5]], 'z', 32), mMoteur, cg, [0, 0, 58]);
    rot.position.set(0, 0, 66.5); cg.add(rot);
    K.e(K.cyl(5.6, 1.8, 'z', 16), 'laiton', rot, { pos: [0, 0, .9], aretes: false }); K.e(K.boite(9, 1.5, .5), 'noirMat', rot, { pos: [0, 0, 1.9], aretes: false });
    K.e(K.boite(34, 20, 30), 'gris', cg, { pos: [0, -39, 34] });

    /* ---------- compartiment électrique (à droite) ---------- */
    var W = { on: [], bt: [], th: [], st: [[], [], [], []], cont: [], commun: [], pompe: [] };
    var NOIR = '#1c1e21', ROUGE = '#93291f', GRISF = '#70757c', LAITON = '#b88d33', BEIGE = '#b9aa8b', GAINE = '#d9d6cb', VERTF = '#2e7d4f';
    /* contrôleur électronique à afficheur rétroéclairé, sur la face avant */
    var gCt = P('controleur');
    M(K.boite(62, 78, 16), mBake, gCt, [73, -15, 132]); M(K.boite(56, 72, 2), mGrisF, gCt, [73, -15, 140.6]);
    var cv = document.createElement('canvas'); cv.width = 320; cv.height = 176; var cx2 = cv.getContext('2d'), tEc = new T.CanvasTexture(cv); tEc.encoding = T.sRGBEncoding; K.libres.push(tEc);
    var mEc = K.matiere(new T.MeshBasicMaterial({ map: tEc, toneMapped: false }), false);
    var ec = new T.Mesh(new T.PlaneGeometry(46, 25.3), mEc); ec.position.set(73, -2, 141.8); gCt.add(ec);
    function afficher(l1, l2, allume) {
      cx2.fillStyle = allume ? '#bfe6ff' : '#5c6f66'; cx2.fillRect(0, 0, 320, 176); cx2.fillStyle = '#10202c'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle';
      cx2.font = 'bold 84px ' + H.POLICE; cx2.fillText(l1, 160, 64); cx2.font = 'bold 40px ' + H.POLICE; cx2.fillText(l2, 160, 138); tEc.needsUpdate = true;
    }
    afficher('--', '', false);
    [58, 73, 88].forEach(function (x) { K.e(K.cyl(4, 2, 'z', 12), 'gris', gCt, { pos: [x, -32, 142.4], aretes: false }); });
    K.mobile(gCt, [[.1, .95, 0, 0, 90]]);
    /* contacteur 4 pôles (bobine 24 V) : le pont mobile descend quand la bobine tire */
    var gCo = P('contacteur'), pont = new T.Group(), PX = [168, 181, 194, 207]; gCo.add(pont);
    M(K.boite(54, 70, 56), mGrisF, gCo, [187.5, 63, -94]); M(K.boite(54, 13, 8), mBake, gCo, [187.5, 91, -62]); M(K.boite(54, 13, 8), mBake, gCo, [187.5, 35, -62]);
    PX.forEach(function (x) { H.vis(gCo, x, 91, -58, 3, true); H.vis(gCo, x, 35, -58, 3, true); });
    M(K.boite(28, 15, 5), mBake, gCo, [187.5, 63, -64]); K.e(K.boite(20, 5, 4), 'jaune', pont, { pos: [187.5, 67, -61], aretes: false });
    var mLu = K.matiere(new T.MeshBasicMaterial({ color: C('#19c56b'), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
    var lueur = new T.Mesh(K.boite(32, 19, 3), mLu); lueur.position.set(187.5, 63, -60); lueur.renderOrder = 6; lueur.visible = false; lueur.raycast = function () {}; gCo.add(lueur);
    K.mobile(gCo, [[.1, .95, 0, 0, 170]]);
    /* relais de puissance : un par stage (voyant allumé = stage en marche) */
    var gRl = P('relais'), voy = [];
    PX.forEach(function (x, n) {
      M(K.boite(11.5, 22, 30), mBake, gRl, [x, 13, -107]); H.marque(gRl, String(n + 1), x, 9.5, -91.9, 7.5, 7.5);
      voy.push(K.voyant(gRl, 2, [x, 19.5, -91.9], '#3a3f45'));
    });
    K.mobile(gRl, [[.1, .95, 0, -20, 170]]);
    /* transformateur 240 V → 24 V et fusible */
    var gTr = P('transfo');
    M(K.boite(44, 32, 24), mFer, gTr, [191, -40, -110]); M(ext(rr(179, -49, 203, -31, 4), 34, -122), mRuban, gTr, null, 50);
    M(K.boite(10, 22, 11), mBake, gTr, [218, -41, -116.5]); K.e(K.cyl(3, 18, 'y', 10), 'verre', gTr, { pos: [218, -41, -109] });
    K.mobile(gTr, [[.1, .95, 0, -40, 170]]);
    /* barrette basse tension : C R W S1 S1 PP E1 E2 AUX */
    var gBT = P('barrette'), BY = [];
    M(K.boite(31, 112, 18), mBake, gBT, [253, 48, -113]);
    ['C', 'R', 'W', 'S1', 'S1', 'PP', 'E1', 'E2', 'AUX'].forEach(function (t, n) { var y = 96 - 12 * n; BY.push(y); H.vis(gBT, 260, y, -104, 2.4); H.marque(gBT, t, 246.5, y, -103.9, t.length > 2 ? 13 : 10, 6.8); });
    /* bornier de puissance : L1, L2, mise à la terre */
    var gBP = P('bornier');
    M(K.boite(100, 28, 24), mBake, gBP, [218, -86, -110]);
    [[186, 'L1', 11], [218, 'L2', 11], [250, 'MALT', 19]].forEach(function (b) { visH(gBP, b[0], -88, -98, 4.6); H.marque(gBP, b[1], b[0] - 7 - b[2] / 2, -77, -97.9, b[2], 7); });
    /* câblage interne : couloirs au fond, sans croisement (reconstitué, simplifié) */
    var gCa = P('cablage');
    W.on.push(fil(gCa, [[186, -82, -96], [186, -64, FOND], [162, -64, FOND], [162, -107, FOND], [-236, -107, FOND], [-236, -90, -60], [-236, -64, -24]], 2, NOIR));          // L1 : commun des éléments
    W.commun.push(fil(gCa, [[-236, -64, -24], [-240, 0, -24], [-240, 62, -24]], 1.6, LAITON));
    W.on.push(fil(gCa, [[218, -82, -96], [218, -66, FOND], [230, -66, FOND], [230, 104, FOND], [207, 104, FOND], [207, 96, -62], [207, 93, -56]], 2, ROUGE));                   // L2 → contacteur
    W.on.push(fil(gCa, [[176, -64, FOND], [176, -57, -118]], 1.4, NOIR, 2)); W.on.push(fil(gCa, [[230, -26, FOND], [218, -26, FOND], [218, -30, -116]], 1.4, ROUGE, 2));         // primaire
    W.on.push(fil(gCa, [[218, -52, -116], [218, -60, FOND], [206, -60, FOND], [206, -57, -118]], 1.4, ROUGE, 2));
    W.bt.push(fil(gCa, [[104, -20, 124], [118, -21, FOND], [178, -21, FOND], [222, -21, FOND], [222, 13, FOND], [214, 13, -100]], 1.8, GRISF));                                  // faisceau 24 V et commande
    W.bt.push(fil(gCa, [[178, -21, FOND], [178, -24, -112]], 1.4, GRISF, 1.5));
    W.cmd = fil(gCa, [[222, 13, FOND], [222, 63, FOND], [215, 63, -100]], 1.8, GRISF);
    W.cont.push(fil(gCa, [[168, 93, -55], [187, 93, -55], [207, 93, -55]], 1.4, LAITON));                                                                                         // peigne des 4 pôles
    PX.forEach(function (x, n) {
      var yb = -5 - 4 * n, xg = 152 - 4 * n, yt = 110.5 - 4 * n, xd = -266 + 5 * n, ye = EY[n] - 6;
      W.st[n].push(fil(gCa, [[x, 32, -57], [x, 28, -74], [x, 24.5, -92]], 1.7, ROUGE, 2));
      W.st[n].push(fil(gCa, [[x, 1.5, -93], [x, yb, FOND], [xg, yb, FOND], [xg, yt, FOND], [xd, yt, FOND], [xd, ye + 30, -60], [xd, ye, 0], [-244, ye, 0]], 1.5, ROUGE, 3));
    });
    /* alimentation 240 V par le dessous, à droite */
    var gAl = P('alim');
    K.e(K.cyl(15, 9, 'y', 16), 'acier', gAl, { pos: [218, -119, -60] });
    W.on.push(fil(gAl, [[218, -120, -60], [218, -335, -60]], 8, GAINE, 8));
    W.on.push(fil(gAl, [[214, -112, -62], [214, -104, -88], [186, -104, -94], [186, -94, -96]], 2, NOIR, 4)); W.on.push(fil(gAl, [[218, -112, -62], [218, -103, -90], [218, -94, -96]], 2, ROUGE, 4));
    fil(gAl, [[222, -112, -62], [222, -104, -88], [250, -104, -94], [250, -94, -96]], 2, VERTF, 4);

    /* ---------- thermostat mural + câble ; câble de la pompe ---------- */
    var gTh = P('thermostat'), HX = 440, HZ = -124;
    K.e(ext(rr(HX - 37, 20, HX + 37, 124, 7), 2.4, HZ), 'blanc', gTh);
    var ge = new T.ExtrudeGeometry(rr(HX - 35, 22, HX + 35, 122, 9), { depth: 15, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 2.2, bevelSegments: 2, curveSegments: 6 }); ge.translate(0, 0, HZ + 2.4);
    K.e(ge, 'plast', gTh, { angle: 50 });
    var tTh = H.toile(400, 176, function (c, w, h) {
      c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#23272d'; c.textAlign = 'center';
      for (var n = 0; n <= 20; n++) { var x = 40 + n * 16, g = n % 5 === 0; c.fillRect(x - (g ? 2 : 1), 96, g ? 4 : 2, g ? 44 : 26); if (g) { c.font = 'bold 34px ' + H.POLICE; c.fillText(String(10 + n), x, 76); } }
      c.fillStyle = '#c8362a'; c.fillRect(40 + 11 * 16 - 3, 92, 6, 62);
    });
    var cad = new T.Mesh(new T.PlaneGeometry(50, 22), H.decal({ map: tTh, roughness: .35 })); cad.position.set(HX, 94, HZ + 19.75); gTh.add(cad);
    for (i = 0; i < 6; i++) K.e(K.boite(40, 1.5, .8), 'gris', gTh, { pos: [HX, 42 + i * 5, HZ + 19.8], aretes: false });
    var lev = new T.Group(); gTh.add(lev);
    K.e(K.boite(7, 6, 5), 'gris', lev, { pos: [HX - 12, 123.5, HZ + 12] }); K.e(K.boite(1, 3.4, 5.1), 'rouge', lev, { pos: [HX - 12, 124, HZ + 12], aretes: false });
    W.th.push(fil(gTh, [[HX, 22, HZ + 8], [HX, -6, HZ + 8], [312, -6, -108], [312, 78, -104], [274, 78, -104]], 3.4, BEIGE, 20));
    W.th.push(fil(gTh, [[273, 79, -104], [267, 84, -103.5], [263, 84, -103.2]], 1.1, '#a3372c', 2)); W.th.push(fil(gTh, [[273, 77, -104], [267, 72, -103.5], [263, 72, -103.2]], 1.1, '#e4e1d6', 2));
    var gCP = P('cablePompe');
    W.pompe.push(fil(gCP, [[263, BY[5], -103.2], [274, BY[5], -104]], 1.2, NOIR, 2));
    W.pompe.push(fil(gCP, [[274, BY[5], -104], [292, BY[5], -104], [292, -262, -30], [62, -262, 24], [62, -228, 24]], 3.4, GAINE, 22));

    /* ---------- couvercle avant amovible : persiennes, bandeau sans logo ---------- */
    var gPo = P('porte');
    M(K.boite(549, 196, 1.5), mPorte, gPo, [0, 18, 124.75]); M(K.boite(549, 1.5, 44.4), mPorte, gPo, [0, -97.25, 110.6]).rotation.x = -BIS; M(K.boite(549, 1.5, 6), mPorte, gPo, [0, 115.6, 122.5]);
    [-112, -48, 152, 212].forEach(function (x) { persiennes(gPo, x, 58, 125.9, false); });
    var tBd = H.toile(1024, 96, function (c, w, h) {
      c.fillStyle = '#f2f4f5'; c.fillRect(0, 0, w, h); c.fillStyle = '#1f4e8c'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.font = 'bold 50px ' + H.POLICE; c.fillText('Chaudière électrique', 600, 50);
      c.fillStyle = '#e8641c'; c.fillRect(640, 0, 384, h); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.font = 'bold 66px ' + H.POLICE; c.fillText('BTH ULTRA', 832, 52);
    });
    var bd = new T.Mesh(new T.PlaneGeometry(268, 25), H.decal({ map: tBd, roughness: .45 })); bd.position.set(110, 96, 125.6); gPo.add(bd);
    K.amovibles.push(gPo); K.mobile(gPo, [[.05, .45, 0, 0, 110], [.45, .95, 0, -270, 40]]);
    var tPl = H.toile(512, 200, function (c, w, h) {
      c.fillStyle = '#d9d7cd'; c.fillRect(0, 0, w, h); c.strokeStyle = '#2a2d31'; c.lineWidth = 5; c.strokeRect(8, 8, w - 16, h - 16); c.fillStyle = '#1d2024'; c.textAlign = 'center';
      c.font = 'bold 54px ' + H.POLICE; c.fillText('18 kW · 240 V', w / 2, 82); c.font = '36px ' + H.POLICE; c.fillText('4 éléments · à valider', w / 2, 146);
    });
    var gp = new T.PlaneGeometry(90, 35); gp.rotateY(PI / 2); var pl = new T.Mesh(gp, H.mat({ map: tPl, roughness: .4, metalness: .25 })); pl.position.set(273.3, 40, 30); gBo.add(pl);

    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gBo, -273, 100, 0); anc(gRe, -120, -95, 0); anc(gEl, -80, 54, 0); anc(gSo, 44, 106, 0); anc(gHL, 76, 110, 0); anc(gTu, -5, 230, 0); anc(gSp, -185, 180, 0);
    anc(gCa, 230, 0, FOND); anc(gAl, 218, -250, -60); anc(gCP, 180, -262, 0); anc(gBT, 268, 20, -104); anc(gBP, 262, -92, -98); anc(gRl, 207, 3, -92); anc(gCo, 214, 70, -66); anc(gTr, 196, -52, -100); anc(gCi, 20, -215, 60); anc(gPo, -200, -60, 125);
    K.cadres.tout = [-300 * k, -345 * k, -140 * k, 485 * k, 275 * k, 124 * k]; K.cadres.chaud = [-290 * k, -150 * k, -124 * k, 290 * k, 200 * k, 124 * k];
    K.cadres.reservoir = [-285 * k, -125 * k, -124 * k, 140 * k, 125 * k, 60 * k]; K.cadres.elec = [122 * k, -122 * k, -124 * k, 282 * k, 120 * k, 60 * k];
    return K.fin({ k: k, elems: elems, fils: W, voyants: voy, pont: pont, lueur: lueur, afficher: afficher, levTh: lev, rotor: rot });
  }

  /* ====================================================================
     11. TRANSFORMATEUR DE COMMANDE AT72D, 120 V → 24 V, 40 VA (aucune marque) — construit en
         MILLIMÈTRES, groupe à l'échelle 0,22. Boîte de jonction 4 × 4 po en bas (ouverture vers
         le haut), plaque dessus (y = 0), transformateur debout sur la plaque.
         Tôles du noyau dans des plans parallèles à YZ (empilées le long de X) ; bobine autour de
         la jambe centrale (axe Y). Le plan de coupe (Z = 0) passe par la jambe centrale : on voit
         les tôles sur la tranche et les deux enroulements l'un autour de l'autre. Les faces de
         coupe sont des plans dessinés (z = −0,1), cachés dans la matière tant qu'on ne coupe pas.
         Intérieur reconstitué (voir SOURCES.md).
     ==================================================================== */
  function transfo(E) {
    var K = elec(outils(E, 30)), T = K.T, PI = K.PI, k = .22, H = outilsMM(K), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var M = H.M, rr = H.rr, C = H.C;
    function couche(s, h, y) { var g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }); g.rotateX(-PI / 2); g.translate(0, y, 0); return g; }   // forme (x, z) épaissie vers le haut
    function anneau(a, b, c, d, r) { var s = rr(-a, -b, a, b, r); s.holes.push(rr(-c, -d, c, d, Math.max(.5, r - (a - c)), true)); return s; }
    function plan(w, h, tex, x, y, par, mat) { var m = new T.Mesh(new T.PlaneGeometry(w, h), mat || H.mat({ map: tex, roughness: .6 })); m.position.set(x, y, -.1); m.raycast = function () {}; par.add(m); return m; }
    var mGalva = H.mat({ color: C(0xb4bac0), roughness: .4, metalness: .8, side: T.DoubleSide }, true), mBake = H.mat({ color: C(0x1b1b1d), roughness: .8 });
    var mCarc = H.mat({ color: C(0xd9d2bd), roughness: .7, side: T.DoubleSide }, true), mRuban = H.mat({ color: C(0xd8b85c), roughness: .78, side: T.DoubleSide, emissive: 0x000000 }, true);
    var mOrange = H.mat({ color: C(0xd9772a), roughness: .6 }), mInox = H.mat({ color: C(0xd9dcdf), roughness: .22, metalness: .95 });
    function rayures(a, b, n, horiz) { return H.toile(horiz ? 4 : n * 8, horiz ? 8 : 4, function (c, w, h) { for (var j = 0; j < (horiz ? 2 : n * 2); j++) { c.fillStyle = j % 2 ? a : b; if (horiz) c.fillRect(0, j * 4, w, 4); else c.fillRect(j * 4, 0, 4, h); } }); }
    function points(fond, coul, r, pas, w, h) { return H.toile(w, h, function (c) { c.fillStyle = fond; c.fillRect(0, 0, w, h); c.fillStyle = coul; for (var y = pas / 2; y < h; y += pas) for (var x = pas / 2; x < w; x += pas) { c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill(); } }); }

    /* ---------- boîte de jonction 4 × 4 po, galvanisée ---------- */
    var gBo = P('boite');
    M(couche(anneau(51, 51, 49.8, 49.8, 6), 54, -55.6), mGalva, gBo, null, 35, true); M(couche(rr(-51, -51, 51, 51, 6), 1.2, -55.6), mGalva, gBo, null, 35, true);
    K.e(K.cyl(9.5, 6, 'x', 16), 'acier', gBo, { pos: [-54.5, -36, -8] }); K.e(K.cyl(11, 2, 'x', 6), 'acier', gBo, { pos: [-49, -36, -8] });
    K.e(K.cyl(2.4, 2, 'z', 8), 'acier', gBo, { pos: [-30, -36, -48.6], aretes: false });
    K.mobile(gBo, [[.1, .95, 0, -45, 0]]);
    /* plaque de montage (couvercle de la boîte) */
    var gPl = P('plaque');
    var sp = rr(-51, -51, 51, 51, 7); sp.holes.push(H.rond(33.5, 8, 5));
    M(couche(sp, 1.6, -1.6), mGalva, gPl, null, 35, true);
    [[-42, -42], [42, 42]].forEach(function (p) { var g = new T.Group(); g.rotation.x = -PI / 2; g.position.set(p[0], 0, p[1]); gPl.add(g); H.vis(g, 0, 0, 0, 3); });
    M(K.tore(5, 1.3, 'y', 16), mBake, gPl, [33.5, .4, -8], false);
    K.mobile(gPl, []);

    /* ---------- noyau de tôles feuilletées (paquet E-I), empilé le long de X ---------- */
    var gNo = P('noyau');
    var tCote = rayures('#9aa1a8', '#5f666d', 1, true); tCote.wrapS = tCote.wrapT = T.RepeatWrapping; tCote.repeat.set(1, .5);
    var mFace = H.mat({ color: C(0x7d848b), roughness: .48, metalness: .65, emissive: 0x000000 }, true), mCote = H.mat({ map: tCote, roughness: .5, metalness: .5, emissive: 0x000000 }, true);
    var sE = rr(-30, 6, 30, 56, 1.5); sE.holes.push(rr(8, 16, 22, 46, .8, true), rr(-22, 16, -8, 46, .8, true));
    var gE = new T.ExtrudeGeometry(sE, { depth: 28, bevelEnabled: false, curveSegments: 4 }); gE.rotateY(PI / 2); gE.translate(-14, 0, 0);
    M(gE, [mFace, mCote], gNo, null, 35, true);
    var mSecN = H.mat({ map: rayures('#aab1b8', '#565d64', 14), roughness: .5, metalness: .4, emissive: 0x000000 }); plan(28, 50, null, 0, 31, gNo, mSecN);
    K.e(K.cyl(1.8, 30, 'x', 8), 'acier', gNo, { pos: [0, 11, -26], aretes: false }); K.e(K.cyl(1.8, 30, 'x', 8), 'acier', gNo, { pos: [0, 51, -26], aretes: false });   // rivets (ceux du devant ne sont pas dessinés : ils cacheraient la coupe)
    K.mobile(gNo, [[.1, .95, -86, 0, 0]]);
    /* étrier d'acier : tient le noyau sur la plaque */
    var gEt = P('etrier');
    var sEt = new T.Shape(); [[-38, 0], [-38, 1.4], [-31.4, 1.4], [-31.4, 57.4], [31.4, 57.4], [31.4, 1.4], [38, 1.4], [38, 0], [30, 0], [30, 56], [-30, 56], [-30, 0]].forEach(function (p, n) { if (n) sEt.lineTo(p[0], p[1]); else sEt.moveTo(p[0], p[1]); });
    var gS = new T.ExtrudeGeometry(sEt, { depth: 12, bevelEnabled: false }); gS.rotateY(PI / 2); gS.translate(-6, 0, 0);
    M(gS, mGalva, gEt, null, 35, true);
    K.mobile(gEt, [[.1, .95, -86, 62, 0]]);

    /* ---------- carcasse de bobine, enroulement primaire (fil fin), enroulement secondaire (fil plus gros) ---------- */
    var gCa = P('carcasse');
    M(couche(anneau(15.4, 9.4, 14.2, 8.2, 1), 30, 16), mCarc, gCa, null, 35, true);
    M(couche(anneau(27, 21, 14.2, 8.2, 2), 1.4, 16), mCarc, gCa, null, 35, true); M(couche(anneau(27, 21, 14.2, 8.2, 2), 1.4, 44.6), mCarc, gCa, null, 35, true);
    K.mobile(gCa, [[.1, .95, 0, 42, 0]]);
    var gPr = P('primaire');
    var tPr = rayures('#c9793a', '#8c4a1f', 1, true); tPr.wrapS = tPr.wrapT = T.RepeatWrapping; tPr.repeat.set(1, 1.6);
    var mPr = H.mat({ map: tPr, roughness: .42, metalness: .35, side: T.DoubleSide, emissive: 0x000000 }, true);
    M(couche(anneau(20.5, 14.5, 15.5, 9.5, 2), 27, 17.5), mPr, gPr, null, false, true);
    var mSecP = H.mat({ map: points('#6b3d1a', '#e0935a', 2, 5.4, 80, 432), roughness: .5, emissive: 0x000000 });
    plan(5, 27, null, 18, 31, gPr, mSecP); plan(5, 27, null, -18, 31, gPr, mSecP);
    K.mobile(gPr, [[.1, .95, 0, 88, 0]]);
    var gSe = P('secondaire');
    var tSe = rayures('#c9793a', '#8c4a1f', 1, true); tSe.wrapS = tSe.wrapT = T.RepeatWrapping; tSe.repeat.set(1, .42);
    var mSe = H.mat({ map: tSe, roughness: .42, metalness: .35, side: T.DoubleSide, emissive: 0x000000 }, true);
    M(couche(anneau(25.9, 19.9, 21.2, 15.2, 2.5), 27, 17.5), mSe, gSe, null, false, true);
    M(couche(anneau(26.6, 20.6, 26, 20, 3), 27, 17.5), mRuban, gSe, null, 40, true);
    var mSecS = H.mat({ map: points('#6b3d1a', '#e0935a', 6.2, 14.5, 80, 432), roughness: .5, emissive: 0x000000 });
    plan(4.8, 27, null, 23.6, 31, gSe, mSecS); plan(4.8, 27, null, -23.6, 31, gSe, mSecS);
    /* étiquette claire, sans logo (sur le ruban, côté droit) */
    var tEt = H.toile(480, 300, function (c, w, h) {
      c.fillStyle = '#f1eee4'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d2024'; c.textAlign = 'center';
      c.font = 'bold 92px ' + H.POLICE; c.fillText('AT72D', w / 2, 100); c.font = 'bold 54px ' + H.POLICE; c.fillText('120 V / 24 V', w / 2, 172);
      c.font = '44px ' + H.POLICE; c.fillText('40 VA · Classe 2', w / 2, 240);
    });
    var ge = new T.PlaneGeometry(37, 23); ge.rotateY(PI / 2);
    var et = new T.Mesh(ge, K.matiere(new T.MeshStandardMaterial({ map: tEt, roughness: .6 }))); et.position.set(26.72, 31, 0); et.raycast = function () {}; gSe.add(et);
    K.mobile(gSe, [[.1, .95, 0, 134, 0]]);

    /* ---------- bornes à vis du secondaire 24 V (sur le dessus, hors de la boîte) ---------- */
    var gBn = P('bornes'), gv = new T.Group(); gv.rotation.x = -PI / 2; gv.position.set(22.5, 50.4, 0); gBn.add(gv);
    M(K.boite(15, 4.4, 28), mBake, gBn, [22.5, 48.2, 0]);
    H.vis(gv, 0, -8, 0, 2.7, true); H.vis(gv, 0, 8, 0, 2.7, true); H.marque(gv, '24 V', 0, 0, .12, 9, 4);
    K.mobile(gBn, [[.1, .95, 34, 152, 0]]);

    /* ---------- fils ---------- */
    var W = { prim: [], sec: [] }, NOIR = '#1c1e21', BLANC = '#e4e1d6', VERTF = '#2e7d4f', GAINE = '#d9d6cb', BEIGE = '#b9aa8b', ZF = -8;
    function fil(par, pts, r, coul, ray) { return H.fil(par, pts, r, coul, ray || 3); }
    function marette(par, x, y) { M(K.tour([[0, 0], [4.2, 0], [4.6, 3], [2.6, 12], [0, 12]], 'y', 14), mOrange, par, [x, y, ZF], false); }
    /* fils du primaire : ils traversent la plaque et se raccordent dans la boîte avec des marettes */
    var gFP = P('filsPrimaire');
    W.prim.push(fil(gFP, [[22, 17.5, ZF - 6], [31, 12, ZF], [31, -24, ZF], [8, -24, ZF], [2, -21, ZF]], 1.5, NOIR));
    W.prim.push(fil(gFP, [[24, 17.5, ZF - 9], [36, 12, ZF], [36, -48, ZF], [8, -48, ZF], [2, -45, ZF]], 1.5, BLANC));
    marette(gFP, 0, -22); marette(gFP, 0, -46);
    /* câble 120 V qui arrive à la boîte */
    var gAl = P('alim');
    W.prim.push(fil(gAl, [[-57, -36, ZF], [-80, -36, ZF], [-80, -112, ZF]], 5, GAINE, 14));
    W.prim.push(fil(gAl, [[-50, -35, ZF], [-40, -24, ZF], [-8, -24, ZF], [-2, -21, ZF]], 1.5, NOIR)); W.prim.push(fil(gAl, [[-50, -37, ZF], [-40, -48, ZF], [-8, -48, ZF], [-2, -45, ZF]], 1.5, BLANC));
    fil(gAl, [[-50, -36, ZF], [-36, -36, ZF - 20], [-30, -36, -47]], 1.4, VERTF);
    /* câble basse tension : des bornes 24 V vers le thermostat, puis vers la charge */
    var gBT = P('cableBT'), TX = 150, TZ = -51;
    W.sec.push(fil(gBT, [[22.5, 52.4, 8], [36, 52.4, 8], [50, 44, 2], [62, 40, 0]], 1, '#a3372c', 4)); W.sec.push(fil(gBT, [[22.5, 52.4, -8], [36, 52.4, -8], [50, 42, -2], [62, 40, 0]], 1, BLANC, 4));
    W.sec.push(fil(gBT, [[62, 40, 0], [104, 40, 0], [TX - 7, 40, TZ + 6], [TX - 7, 57, TZ + 6]], 2.6, BEIGE, 20));
    W.sec.push(fil(gBT, [[TX + 7, 57, TZ + 6], [TX + 7, 10, TZ + 6], [TX + 10, -38, -14], [TX + 10, -52, 0]], 2.6, BEIGE, 20));
    /* thermostat mural */
    var gTh = P('thermostat'); gTh.scale.setScalar(.64); gTh.position.set(TX * .36, 54 * .36, TZ * .36);   // plus petit que nature : c'est le transformateur qui est à l'étude
    K.e(H.ext(rr(TX - 37, 54, TX + 37, 158, 7), 2.4, TZ), 'blanc', gTh);
    var gth = new T.ExtrudeGeometry(rr(TX - 35, 56, TX + 35, 156, 9), { depth: 15, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 2.2, bevelSegments: 2, curveSegments: 6 }); gth.translate(0, 0, TZ + 2.4);
    K.e(gth, 'plast', gTh, { angle: 50 });
    var tTh = H.toile(400, 176, function (c, w, h) {
      c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#23272d'; c.textAlign = 'center';
      for (var n = 0; n <= 20; n++) { var x = 40 + n * 16, g = n % 5 === 0; c.fillRect(x - (g ? 2 : 1), 96, g ? 4 : 2, g ? 44 : 26); if (g) { c.font = 'bold 34px ' + H.POLICE; c.fillText(String(10 + n), x, 76); } }
      c.fillStyle = '#c8362a'; c.fillRect(40 + 11 * 16 - 3, 92, 6, 62);
    });
    var cad = new T.Mesh(new T.PlaneGeometry(50, 22), H.decal({ map: tTh, roughness: .35 })); cad.position.set(TX, 128, TZ + 19.75); gTh.add(cad);
    for (i = 0; i < 6; i++) K.e(K.boite(40, 1.5, .8), 'gris', gTh, { pos: [TX, 76 + i * 5, TZ + 19.8], aretes: false });
    /* charge : une petite valve de zone 24 V (les autres ne sont pas dessinées) */
    var gCh = P('charge'), VX = TX + 10, VY = -84;
    K.e(K.cyl(8, 96, 'x', 16), 'cuivre', gCh, { pos: [VX, VY, 0] }); K.e(K.cyl(13, 30, 'x', 20), 'laiton', gCh, { pos: [VX, VY, 0] }); K.e(K.cyl(15, 22, 'y', 20), 'laiton', gCh, { pos: [VX, VY + 3, 0] });
    var gcv = new T.ExtrudeGeometry(rr(-30, -20, 30, 20, 5), { depth: 30, bevelEnabled: true, bevelThickness: 1.2, bevelSize: 1.2, bevelSegments: 2, curveSegments: 6 }); gcv.rotateX(-PI / 2); gcv.translate(VX, VY + 15, 0);
    M(gcv, mInox, gCh, null, 50);

    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gBo, -51, -50, 0); anc(gPl, -46, 0, 0); anc(gNo, 0, 56, -2); anc(gEt, -31, 30, 0); anc(gCa, -14.8, 22, -1); anc(gPr, -18, 38, -1); anc(gSe, 26, 24, -1); anc(gBn, 22.5, 51, 0);
    anc(gFP, 36, -30, ZF); anc(gAl, -80, -80, ZF); anc(gBT, 100, 40, 0); anc(gCh, VX + 30, VY + 30, 0);
    K.cadres.tout = [-100 * k, -118 * k, -52 * k, 215 * k, 126 * k, 52 * k]; K.cadres.transfo = [-64 * k, -60 * k, -52 * k, 64 * k, 62 * k, 30 * k]; K.cadres.bobine = [-36 * k, 2 * k, -30 * k, 36 * k, 60 * k, 0];
    return K.fin({ k: k, fils: W, noyau: [mFace, mCote, mSecN], chauffe: [mRuban, mSecP, mSecS, mPr, mSe] });
  }

  /* ====================================================================
     12. COLLECTEUR DE PLANCHER RADIANT, 4 boucles (aucune marque) — construit en MILLIMÈTRES,
         groupe à l'échelle 0,13. Mur derrière (z = −70), dalle au sol devant le mur.
         Barre d'alimentation en haut (y = +90), près du mur (z = −45) : débitmètres à voyant dessus.
         Barre de retour en bas (y = −90), sur le plan de coupe (z = 0) : robinets à tête
         électrothermique dessus ; la coupe montre le clapet et le passage.
         Les tuyaux PEX descendent dans une dalle dessinée « ouverte » (béton enlevé au-dessus des
         tuyaux) pour voir les boucles en serpentin. Dimensions et intérieur reconstitués (SOURCES.md).
     ==================================================================== */
  function collecteur(E) {
    var K = elec(outils(E, 74)), T = K.T, PI = K.PI, k = .13, H = outilsMM(K), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var M = H.M, C = H.C, LAI = 0xb8923f, YA = 90, ZA = -45, YR = -90, YD = -450;
    var XS = [-87.5, -37.5, 12.5, 62.5], XR = [-62.5, -12.5, 37.5, 87.5], CZ = [-150, -50, 50, 150], ZM = [400, 300, 330, 280];
    var mBlanc = H.mat({ color: C(0xf1f1ee), roughness: .4 }), mRouge = H.mat({ color: C(0xc8322a), roughness: .45 }), mBleu = H.mat({ color: C(0x2b62c4), roughness: .45 });
    var mNoir = H.mat({ color: C(0x1b1b1d), roughness: .7 }), mPompe = H.mat({ color: C(0x2f4a5c), roughness: .5, metalness: .3 }), mMoteur = H.mat({ color: C(0x24272b), roughness: .45, metalness: .35 }), mFer = H.mat({ color: C(0x7d848b), roughness: .48, metalness: .7 });
    var mLit = H.mat({ color: C(0xb7b3aa), roughness: .92, emissive: 0x000000 }), mBeton = H.mat({ color: C(0xa9a59c), roughness: .92 }), mIsol = H.mat({ color: C(0xbfd3e6), roughness: .85 });
    function cadran(par, x, y, z) {
      var t = H.toile(128, 128, function (c) { c.fillStyle = '#f2efe6'; c.fillRect(0, 0, 128, 128); c.translate(64, 64); c.fillStyle = '#1d2024';
        for (var n = 0; n <= 12; n++) { c.save(); c.rotate((-120 + n * 20) * PI / 180); c.fillRect(-1.5, -58, 3, n % 3 ? 8 : 14); c.restore(); }
        c.strokeStyle = '#c8362a'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(-22, -34); c.stroke(); c.beginPath(); c.arc(0, 0, 5, 0, 6.3); c.fill(); });
      K.e(K.cyl(19, 9, 'z', 24), 'inox', par, { pos: [x, y, z] });
      var f = new T.Mesh(new T.CircleGeometry(16.5, 24), H.decal({ map: t, roughness: .4 })); f.position.set(x, y, z + 4.6); par.add(f);
    }

    /* ---------- dalle : isolant, lit de béton sous les tuyaux, bordures pleine épaisseur ---------- */
    var gIs = P('isolant'); M(K.boite(660, 50, 490), mIsol, gIs, [0, -525, 175]);
    var gDa = P('dalle');
    M(K.boite(660, 46, 490), mLit, gDa, [0, -477, 175]); M(K.boite(30, 54, 490), mBeton, gDa, [-315, -427, 175]); M(K.boite(30, 54, 490), mBeton, gDa, [315, -427, 175]);

    /* ---------- supports muraux ---------- */
    var gSu = P('supports');
    [-112, 112].forEach(function (x) {
      K.e(K.boite(28, 260, 2.5), 'galva', gSu, { pos: [x, 0, -68.7] });
      K.e(K.boite(28, 5, 24), 'galva', gSu, { pos: [x, YA - 20, -56] }); K.e(K.tore(18.6, 2, 'x', 24), 'galva', gSu, { pos: [x, YA, ZA], aretes: false });
      K.e(K.boite(28, 5, 68), 'galva', gSu, { pos: [x, YR - 20, -34] }); K.e(K.tore(18.6, 2, 'x', 24), 'galva', gSu, { pos: [x, YR, 0], aretes: false });
    });
    K.mobile(gSu, [[.1, .95, 0, 0, -70]]);

    /* ---------- barre d'alimentation (repère rouge), bloc de bout, robinet d'isolement ---------- */
    function bout(g, y, z, coupe) { (coupe ? K.m : K.e)(K.boite(40, 40, 38), 'laiton', g, { pos: [155, y, z] }); }
    function isolement(g, y, z, mPoignee) {
      K.e(K.cyl(17, 46, 'x', 20), 'laiton', g, { pos: [-166, y, z] }); K.e(K.cyl(20, 12, 'x', 6), 'laiton', g, { pos: [-141, y, z] }); K.e(K.cyl(20, 12, 'x', 6), 'laiton', g, { pos: [-191, y, z] });
      K.e(K.cyl(5, 14, 'y', 10), 'acier', g, { pos: [-166, y + 23, z], aretes: false }); M(K.boite(62, 5, 13), mPoignee, g, [-148, y + 32, z]);
    }
    var gBA = P('barreAlim');
    K.e(K.cyl(17, 270, 'x', 28), 'laiton', gBA, { pos: [0, YA, ZA] }); bout(gBA, YA, ZA);
    M(K.tore(17.6, 2.2, 'x', 28), mRouge, gBA, [-126, YA, ZA], false);
    XS.forEach(function (x) { K.e(K.cyl(11, 12, 'y', 16), 'laiton', gBA, { pos: [x, YA + 21, ZA] }); K.e(K.cyl(10, 12, 'y', 16), 'laiton', gBA, { pos: [x, YA - 21, ZA] }); });
    K.mobile(gBA, []);
    var gIso = P('isolement'); isolement(gIso, YA, ZA, mRouge); isolement(gIso, YR, 0, mBleu);
    K.mobile(gIso, [[.1, .95, -70, 0, 0]]);

    /* ---------- débitmètres à voyant : tube transparent gradué, flotteur rouge, bague de réglage ---------- */
    var gDe = P('debitmetres'), flot = [];
    XS.forEach(function (x) {
      K.e(K.cyl(11.5, 8, 'y', 6), 'laiton', gDe, { pos: [x, YA + 31, ZA] });
      for (var n = 0; n < 6; n++) K.e(K.cyl(7.3, .6, 'y', 16), 'noirMat', gDe, { pos: [x, YA + 39 + n * 6, ZA], aretes: false, ombre: false });
      var f = M(K.cyl(4.8, 4, 'y', 14), mRouge, gDe, [x, YA + 38, ZA], false); flot.push(f);
      K.e(K.cyl(7.6, 38, 'y', 18), 'verre', gDe, { pos: [x, YA + 54, ZA] });
      M(K.cyl(9.5, 11, 'y', 12), mNoir, gDe, [x, YA + 78.5, ZA]);
    });
    K.mobile(gDe, [[.1, .95, 0, 75, 0]]);

    /* ---------- barre de retour (repère bleu), coupée par le plan : sièges des robinets ---------- */
    var gBR = P('barreRetour');
    K.m(K.tour(K.clos([[13, -135], [17, -135], [17, 135], [13, 135]]), 'x', 28), 'laiton', gBR, { pos: [0, YR, 0] }); bout(gBR, YR, 0, true);
    K.m(K.cyl(17, 3, 'x', 28), 'laiton', gBR, { pos: [-136, YR, 0] });
    M(K.tore(17.6, 2.2, 'x', 28), mBleu, gBR, [-126, YR, 0], false);
    XR.forEach(function (x) {
      K.m(K.tour(K.clos([[3, 14], [11, 14], [11, 32], [3, 32]]), 'y', 20), 'laiton', gBR, { pos: [x, YR, 0] });                    // presse-étoupe du dessus
      K.m(K.tour(K.clos([[6, -30], [10, -30], [10, -13.5], [8, -11.6], [6, -12.6]]), 'y', 20), 'laiton', gBR, { pos: [x, YR, 0] }); // siège + départ du bas
      K.doublure(K.cyl(6, 20, 'y', 16, true), LAI, gBR, [x, YR - 21, 0]);
    });
    K.mobile(gBR, [[.1, .95, 0, 0, 90]]);
    /* clapets des robinets à tête : tige et disque (levé = ouvert) */
    var gCl = P('clapets'), clap = [];
    XR.forEach(function (x) { var g = new T.Group(); g.position.set(x, YR, 0); gCl.add(g); clap.push(g);
      K.e(K.cyl(1.8, 52, 'y', 8), 'inox', g, { pos: [0, 14, 0], aretes: false }); K.e(K.cyl(8.6, 2.6, 'y', 16), 'noirMat', g, { pos: [0, -10.4, 0], aretes: false }); K.e(K.cyl(7, 2, 'y', 16), 'inox', g, { pos: [0, -8.2, 0], aretes: false }); });
    K.mobile(gCl, [[.1, .95, 0, 38, 90]]);
    /* têtes électrothermiques 24 V + leurs fils */
    var gTe = P('tetes'), W = [];
    XR.forEach(function (x, n) {
      M(K.tour([[0, 0], [19, 0], [20, 3], [20, 44], [17, 49], [0, 49]], 'y', 24), mBlanc, gTe, [x, YR + 33, 0]); K.e(K.cyl(21, 6, 'y', 24), 'gris', gTe, { pos: [x, YR + 35, 0], aretes: false });
      W.push(H.fil(gTe, [[x + 20, YR + 62, 0], [x + 27, YR + 62, -10], [x + 27, YR + 150, -62], [x + 27, 150 + n * 4, -66], [220, 150 + n * 4, -66]], 1.6, '#d8d5cc', 8));
    });
    K.mobile(gTe, [[.1, .95, 0, 100, 90]]);

    /* ---------- purgeurs d'air automatiques, robinets de vidange / remplissage, thermomètres (bout droit) ---------- */
    var gPu = P('purgeurs'), gVi = P('vidanges'), gThm = P('thermometres');
    [[YA, ZA], [YR, 0]].forEach(function (b) {
      K.e(K.cyl(5, 8, 'y', 10), 'laiton', gPu, { pos: [155, b[0] + 24, b[1]], aretes: false }); K.e(K.cyl(12, 30, 'y', 20), 'laiton', gPu, { pos: [155, b[0] + 43, b[1]] }); M(K.cyl(4, 5, 'y', 10), mNoir, gPu, [155, b[0] + 60.5, b[1]], false);
      K.e(K.cyl(7, 16, 'y', 12), 'laiton', gVi, { pos: [155, b[0] - 28, b[1]] }); K.e(K.cyl(9.5, 10, 'y', 12), 'laiton', gVi, { pos: [155, b[0] - 41, b[1]] }); M(K.cyl(10.5, 6, 'y', 12), mNoir, gVi, [155, b[0] - 49, b[1]]);
      K.e(K.boite(16, 3, 6), 'acier', gVi, { pos: [167, b[0] - 30, b[1]] });
      cadran(gThm, 155, b[0], b[1] + 23.5);
    });
    K.mobile(gPu, [[.1, .95, 60, 40, 0]]); K.mobile(gVi, [[.1, .95, 60, -40, 0]]); K.mobile(gThm, [[.1, .95, 60, 0, 60]]);

    /* ---------- raccords à compression pour PEX 1/2 po ---------- */
    var gRa = P('raccords');
    XS.forEach(function (x) { K.e(K.cyl(13, 14, 'y', 6), 'laiton', gRa, { pos: [x, YA - 34, ZA] }); K.e(K.cyl(9.5, 6, 'y', 14), 'laiton', gRa, { pos: [x, YA - 44, ZA], aretes: false }); });
    XR.forEach(function (x) { K.m(K.tour(K.clos([[6, -46], [13, -46], [13, -32], [6, -32]]), 'y', 6), 'laiton', gRa, { pos: [x, YR, 0] }); });
    K.mobile(gRa, [[.1, .95, 0, -45, 30]]);

    /* ---------- tuyaux PEX : 4 boucles (aller derrière la barre de retour, serpentin dans la dalle, retour) ---------- */
    var gPx = P('pex'), boucles = [], eaux = [];
    var mPex = H.mat({ color: C(0xd9673a), roughness: .5, transparent: true, opacity: .62, depthWrite: false });
    var tGr = H.toile(256, 4, function (c) { var g = c.createLinearGradient(0, 0, 256, 0); g.addColorStop(0, '#e5402a'); g.addColorStop(.5, '#f59a23'); g.addColorStop(1, '#2f7dff'); c.fillStyle = g; c.fillRect(0, 0, 256, 4); });
    CZ.forEach(function (c, n) {
      var xs = XS[n], xr = XR[n], zm = ZM[n], d = n < 3, za = d ? 20 : 32, zr = d ? 32 : 20, a = c - 45, p;
      p = [[xs, YA - 46, ZA], [xs, YD + 40, ZA], [xs, YD, ZA + 30], [xs, YD, za], [a, YD, za], [a, YD, 46], [a, YD, zm], [a + 30, YD, zm], [a + 30, YD, 62], [a + 60, YD, 62], [a + 60, YD, zm], [a + 90, YD, zm], [a + 90, YD, 46],
        [a + 90, YD, zr], [xr, YD, zr], [xr, YD, 12], [xr, YD + 40, 0], [xr, YR - 46, 0]];
      var cb = H.trajet(p, 13).courbe, me = K.matiere(new T.MeshBasicMaterial({ map: tGr, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
      var eau = new T.Mesh(new T.TubeGeometry(cb, 150, 5.4, 5, false), me); eau.renderOrder = 3; eau.visible = false; eau.raycast = function () {}; gPx.add(eau); eaux.push(eau);
      var tu = new T.Mesh(new T.TubeGeometry(cb, 150, 8, 6, false), mPex); tu.renderOrder = 4; tu.castShadow = true; gPx.add(tu);
      boucles.push(p);
    });
    K.mobile(gPx, []);

    /* ---------- arrivée et départ : tuyaux de cuivre, circulateur sur l'alimentation ---------- */
    var gAr = P('arrivee'), cg = new T.Group(), rot = new T.Group(); cg.position.set(-320, YA, ZA); cg.scale.setScalar(.7); gAr.add(cg);
    K.e(K.cyl(14.3, 218, 'x', 18), 'cuivre', gAr, { pos: [-306, YA, ZA] }); K.e(K.cyl(14.3, 218, 'x', 18), 'cuivre', gAr, { pos: [-306, YR, 0] });
    [-1, 1].forEach(function (s) { M(K.cyl(23, 7, 'x', 8), mPompe, cg, [s * 44, 0, 0]); M(K.cyl(23, 4, 'x', 8), mFer, cg, [s * 49.6, 0, 0]); });
    M(K.tour([[0, -14], [31, -14], [38, -8], [38, 6], [31, 14], [0, 14]], 'z', 28), mPompe, cg);
    M(K.cyl(29, 44, 'z', 28), mMoteur, cg, [0, 0, 36]); [21, 31, 41, 51].forEach(function (z) { M(K.tore(29.4, 1.1, 'z', 28), mMoteur, cg, [0, 0, z], false); });
    M(K.tour([[0, 0], [29, 0], [29, 3], [21, 8.5], [0, 8.5]], 'z', 28), mMoteur, cg, [0, 0, 58]);
    rot.position.set(0, 0, 66.5); cg.add(rot);
    K.e(K.cyl(5.6, 1.8, 'z', 14), 'laiton', rot, { pos: [0, 0, .9], aretes: false }); K.e(K.boite(9, 1.5, .5), 'noirMat', rot, { pos: [0, 0, 1.9], aretes: false });
    K.e(K.boite(34, 20, 30), 'gris', cg, { pos: [0, 39, 34] });

    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gBA, -110, YA + 17, ZA); anc(gBR, -110, YR - 17, 0); anc(gDe, XS[3], YA + 60, ZA); anc(gTe, XR[3], YR + 60, 10); anc(gCl, XR[0], YR - 10, 0); anc(gRa, XR[3], YR - 40, 0); anc(gPu, 155, YA + 45, ZA);
    anc(gVi, 155, YR - 42, 0); anc(gThm, 155, YA, ZA + 28); anc(gIso, -166, YA + 34, ZA); anc(gSu, 112, 0, -68); anc(gPx, CZ[0] - 45, YD, 300); anc(gDa, -315, -400, 250); anc(gIs, 250, -525, 420); anc(gAr, -320, YA, ZA + 40);
    K.cadres.tout = [-420 * k, -555 * k, -70 * k, 335 * k, 185 * k, 420 * k]; K.cadres.barres = [-215 * k, -165 * k, -70 * k, 200 * k, 290 * k, 40 * k];
    K.cadres.dalle = [-335 * k, -560 * k, -70 * k, 335 * k, -330 * k, 420 * k]; K.cadres.retour = [-95 * k, -150 * k, -30 * k, 120 * k, 5 * k, 30 * k];
    return K.fin({ k: k, flotteurs: flot, YF: YA + 38, clapets: clap, fils: W, boucles: boucles, eaux: eaux, lit: mLit, rotor: rot, XS: XS, XR: XR });
  }

  /* ====================================================================
     Outils des pièces du 11 déc. (condensation, plinthe, radiateur, séparateurs, thermostat).
     Leçons appliquées : passages d'eau VRAIMENT creux (profils fermés : paroi intérieure et paroi
     extérieure d'un seul tenant, vraies ouvertures aux piquages, rien en travers du passage) ;
     pièces à comprendre ENTIÈRES en coupe (corps coupé, mécanisme entier) ; jeu de 0,3 mm entre
     deux solides coupés (jamais de faces confondues ni de chevauchement qui cache la face de coupe).
     ==================================================================== */
  function outils3(K, H) {
    var T = K.T, PI = K.PI, O = {};
    function aire(p) { var s = 0; for (var i = 0; i < p.length; i++) { var a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s; }
    /* solide de révolution à profil fermé (le sens est corrigé tout seul) */
    O.tour = function (pts, axe, seg) { if (aire(pts) < 0) pts = pts.slice().reverse(); return K.tour(K.clos(pts), axe, seg || 32); };
    /* tuyau droit creux : paroi [ri, ro] de a à b sur l'axe */
    O.tuyau = function (par, ri, ro, a, b, axe, type, pos, entier) {
      return (entier ? K.e : K.m)(O.tour([[ri, a], [ro, a], [ro, b], [ri, b]], axe, 28), type, par, { pos: pos });
    };
    /* piquage soudé sur un corps cylindrique vertical (axe X, côté s = ±1) : bossage rb, tuyau [ri, ro] jusqu'à xe ;
       il commence DANS la paroi du corps (xs) : son bout forme le rebord de l'ouverture, rien ne traverse le passage */
    O.piquage = function (par, ri, ro, rb, xs, xb, xe, s, type, pos) {
      var p = [[ri, xs], [rb, xs], [rb, xb], [ro, xb + (rb - ro)], [ro, xe], [ri, xe]];
      if (s < 0) p = p.map(function (q) { return [q[0], -q[1]]; });
      return K.m(O.tour(p, 'x', 28), type, par, { pos: pos });
    };
    /* fond bombé creux (axe Y) au bout d'un cylindre [ri, ro] : y = départ, h = hauteur (signe = sens), rt = trou central */
    O.fond = function (ri, ro, y, h, rt, type, par, pos) {
      var s = h < 0 ? -1 : 1, ha = Math.abs(h), t = ro - ri, n = 10, ext = [], int = [], i;
      for (i = 0; i <= n; i++) { var f = i / n * PI / 2, r = ro * Math.cos(f); if (r < rt) break; ext.push([r, y + s * ha * Math.sin(f)]); }
      ext.push([rt, y + s * ha * Math.sqrt(Math.max(0, 1 - rt * rt / (ro * ro)))]);
      var yi = y + s * (ha - t) * Math.sqrt(Math.max(0, 1 - rt * rt / (ri * ri)));
      for (i = n; i >= 0; i--) { var g = i / n * PI / 2, r2 = ri * Math.cos(g); if (r2 < rt) continue; int.push([r2, y + s * (ha - t) * Math.sin(g)]); }
      int.pop();
      return K.m(O.tour([[ri, y]].concat(ext, [[rt, yi]], int), 'y', 40), type, par, { pos: pos });
    };
    /* cylindre creux d'axe Y (paroi ri..ro, de y0 à y1) percé de VRAIES fenêtres pour les piquages :
       fen = [{ a: angle (0 = +X, PI = −X), y: centre, dh: demi-hauteur }]. Une seule maille fermée : paroi extérieure,
       paroi intérieure, chants des fenêtres, anneaux des bouts. */
    O.cylFen = function (ri, ro, y0, y1, fen, seg) {
      seg = seg || 56; var A = [], Y = [y0, y1], P = [], N = [], i, j;
      function w(t) { t %= 2 * PI; return t < 0 ? t + 2 * PI : t; }
      function dA(a, b) { var d = w(a - b); return d > PI ? 2 * PI - d : d; }
      for (i = 0; i < seg; i++) A.push(i / seg * 2 * PI);
      fen.forEach(function (f) { f.da = Math.asin(Math.min(.9, f.dh / ri)); A.push(w(f.a - f.da), w(f.a + f.da)); Y.push(f.y - f.dh, f.y + f.dh); });
      A.sort(function (a, b) { return a - b; }); A = A.filter(function (a, q) { return !q || a - A[q - 1] > 1e-7; }); A.push(A[0] + 2 * PI);
      Y.sort(function (a, b) { return a - b; }); Y = Y.filter(function (y, q) { return !q || y - Y[q - 1] > 1e-7; });
      function dans(t, y) { for (var q = 0; q < fen.length; q++) { var f = fen[q]; if (dA(t, f.a) < f.da && Math.abs(y - f.y) < f.dh) return true; } return false; }
      function pt(r, t, y) { return [r * Math.cos(t), y, r * Math.sin(t)]; }
      function tri(a, b, c, na, nb, nc, d) {
        var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        var n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0) { var t = b; b = c; c = t; t = nb; nb = nc; nc = t; }
        P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); N.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
      }
      function quad(a, b, c, d, na, nb, nc, nd, dir) { tri(a, b, c, na, nb, nc, dir); tri(a, c, d, na, nc, nd, dir); }
      var HA = [0, 1, 0], BA = [0, -1, 0];
      for (i = 0; i < A.length - 1; i++) {
        var t0 = A[i], t1 = A[i + 1], tm = (t0 + t1) / 2, n0 = [Math.cos(t0), 0, Math.sin(t0)], n1 = [Math.cos(t1), 0, Math.sin(t1)], nm = [Math.cos(tm), 0, Math.sin(tm)];
        var m0 = [-n0[0], 0, -n0[2]], m1 = [-n1[0], 0, -n1[2]], mm = [-nm[0], 0, -nm[2]];
        for (j = 0; j < Y.length - 1; j++) {
          var ya = Y[j], yb = Y[j + 1];
          if (dans(tm, (ya + yb) / 2)) continue;
          quad(pt(ro, t0, ya), pt(ro, t1, ya), pt(ro, t1, yb), pt(ro, t0, yb), n0, n1, n1, n0, nm);
          quad(pt(ri, t0, ya), pt(ri, t1, ya), pt(ri, t1, yb), pt(ri, t0, yb), m0, m1, m1, m0, mm);
        }
        quad(pt(ri, t0, y0), pt(ro, t0, y0), pt(ro, t1, y0), pt(ri, t1, y0), BA, BA, BA, BA, BA);
        quad(pt(ri, t0, y1), pt(ro, t0, y1), pt(ro, t1, y1), pt(ri, t1, y1), HA, HA, HA, HA, HA);
        fen.forEach(function (f) {
          if (dA(tm, f.a) >= f.da) return;
          var a0 = f.y - f.dh, a1 = f.y + f.dh;
          quad(pt(ri, t0, a0), pt(ro, t0, a0), pt(ro, t1, a0), pt(ri, t1, a0), HA, HA, HA, HA, HA);
          quad(pt(ri, t0, a1), pt(ro, t0, a1), pt(ro, t1, a1), pt(ri, t1, a1), BA, BA, BA, BA, BA);
        });
      }
      fen.forEach(function (f) {
        [w(f.a - f.da), w(f.a + f.da)].forEach(function (t, s) {
          var d = s ? [Math.sin(t), 0, -Math.cos(t)] : [-Math.sin(t), 0, Math.cos(t)];
          for (var q = 0; q < Y.length - 1; q++) {
            var ya = Y[q], yb = Y[q + 1]; if (ya < f.y - f.dh - 1e-6 || yb > f.y + f.dh + 1e-6) continue;
            quad(pt(ri, t, ya), pt(ro, t, ya), pt(ro, t, yb), pt(ri, t, yb), d, d, d, d, d);
          }
        });
      });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return g;
    };
    /* fusion de géométries (ailettes, granules) : une seule maille, peu d'appels de dessin */
    O.fusion = function (geos) {
      var P = [], N = [];
      geos.forEach(function (g) {
        var n = g.index ? g.toNonIndexed() : g, p = n.attributes.position.array, q = n.attributes.normal.array, i;
        for (i = 0; i < p.length; i++) { P.push(p[i]); N.push(q[i]); }
        if (n !== g) n.dispose(); g.dispose();
      });
      var r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(P, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); return r;
    };
    O.forme = function (pts) { var s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]); for (var i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]); s.lineTo(pts[0][0], pts[0][1]); return s; };
    O.trou = function (s, x, y, r) { var p = new T.Path(); p.absarc(x, y, r, 0, 2 * PI, true); s.holes.push(p); return s; };
    O.extZ = function (s, z0, z1, bis) {
      var g = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: !!bis, bevelThickness: bis || 0, bevelSize: bis ? bis * .8 : 0, bevelSegments: 2, curveSegments: 10 });
      g.translate(0, 0, z0); return g;
    };
    /* dalle (plancher) percée de vrais trous : x0..x1, z0..z1, épaisseur y0..y1 ; trous = [[x, z, r]] */
    O.dalle = function (x0, x1, z0, z1, y0, y1, trous) {
      var s = O.forme([[x0, -z1], [x1, -z1], [x1, -z0], [x0, -z0]]);
      (trous || []).forEach(function (t) { O.trou(s, t[0], -t[1], t[2]); });
      var g = new T.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 24 }); g.rotateX(-PI / 2); g.translate(0, y0, 0); return g;
    };
    /* plaque (mur) dans le plan x-y percée de vrais trous, épaisseur z0..z1 ; trous = [[x, y, r]] */
    O.plaque = function (x0, y0, x1, y1, z0, z1, trous) {
      var s = O.forme([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
      (trous || []).forEach(function (t) { O.trou(s, t[0], t[1], t[2]); });
      return O.extZ(s, z0, z1);
    };
    /* tuyau courbe creux : peau + doublure (paroi intérieure vue du dedans) le long d'une courbe */
    O.tubeCourbe = function (par, courbe, n, ro, ri, type, coulD, rad, sansOmbre) {
      K.m(new T.TubeGeometry(courbe, n, ro, rad || 12, false), type, par, { aretes: false, ombre: !sansOmbre });
      K.doublure(new T.TubeGeometry(courbe, n, ri, rad || 12, false), coulD, par);
    };
    /* circulateur générique (même dessin que les autres pièces), brides selon X ; rend le bouchon qui tourne */
    O.circulateur = function (par, x, y, z, sc, rz) {
      var M = H.M, C = H.C, cg = new T.Group(), rot = new T.Group();
      var mPo = H.mat({ color: C(0x2f4a5c), roughness: .5, metalness: .3 }), mMo = H.mat({ color: C(0x24272b), roughness: .45, metalness: .35 }), mFe = H.mat({ color: C(0x7d848b), roughness: .48, metalness: .7 });
      cg.position.set(x, y, z); cg.scale.setScalar(sc); cg.rotation.z = rz || 0; par.add(cg);
      [-1, 1].forEach(function (s) { M(K.cyl(23, 7, 'x', 8), mPo, cg, [s * 44, 0, 0]); M(K.cyl(23, 4, 'x', 8), mFe, cg, [s * 49.6, 0, 0]); });
      M(K.tour([[0, -14], [31, -14], [38, -8], [38, 6], [31, 14], [0, 14]], 'z', 28), mPo, cg);
      M(K.cyl(29, 44, 'z', 28), mMo, cg, [0, 0, 36]); [21, 31, 41, 51].forEach(function (zz) { M(K.tore(29.4, 1.1, 'z', 28), mMo, cg, [0, 0, zz], false); });
      M(K.tour([[0, 0], [29, 0], [29, 3], [21, 8.5], [0, 8.5]], 'z', 28), mMo, cg, [0, 0, 58]);
      rot.position.set(0, 0, 66.5); cg.add(rot);
      K.e(K.cyl(5.6, 1.8, 'z', 14), 'laiton', rot, { pos: [0, 0, .9], aretes: false }); K.e(K.boite(9, 1.5, .5), 'noirMat', rot, { pos: [0, 0, 1.9], aretes: false });
      K.e(K.boite(34, 20, 30), 'gris', cg, { pos: [0, 39, 34] });
      return rot;
    };
    return O;
  }

  /* ====================================================================
     13. PLINTHE À EAU CHAUDE (convecteur à ailettes, aucune marque) — en MILLIMÈTRES, échelle 0,1.
         La plinthe court le long du mur selon Z ; le plan de coupe (Z = 0) donne la coupe en travers :
         mur à gauche (X < 0), plancher en bas, boîtier, tube de cuivre (vraiment creux) et ailettes.
     ==================================================================== */
  function plinthe(E) {
    var K = elec(outils(E, 0)), T = K.T, PI = K.PI, k = .1, H = outilsMM(K), O = outils3(K, H), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var ZL = 300, TX = 33, TY = 83;
    /* tôle pliée : polyligne (x, y) épaissie de ep vers sa gauche */
    function epaissir(pts, ep) {
      var n = pts.length, ns = [], o = [], j;
      for (j = 0; j < n - 1; j++) { var dx = pts[j + 1][0] - pts[j][0], dy = pts[j + 1][1] - pts[j][1], l = Math.hypot(dx, dy); ns.push([-dy / l, dx / l]); }
      for (j = 0; j < n; j++) {
        var a = ns[Math.max(0, j - 1)], b = ns[Math.min(n - 2, j)], m = [a[0] + b[0], a[1] + b[1]], lm = Math.hypot(m[0], m[1]);
        m = [m[0] / lm, m[1] / lm]; var f = ep / Math.max(.3, m[0] * b[0] + m[1] * b[1]); o.push([pts[j][0] + m[0] * f, pts[j][1] + m[1] * f]);
      }
      return O.forme(pts.concat(o.reverse()));
    }
    /* plancher percé pour les tuyaux ; mur : gypse, isolant, panneau (jeux de 0,3 mm) */
    var gPl = P('plancher');
    K.m(O.dalle(-150, 260, -420, 420, -38, 0, [[TX, -345, 11.6], [TX, 345, 11.6]]), 'ceram', gPl);
    var gMu = P('mur');
    K.m(K.boite(12.4, 520, 840), 'plast', gMu, { pos: [-6.5, 260.3, 0] });
    K.m(K.boite(88.4, 520, 840), 'isolant', gMu, { pos: [-57.2, 260.3, 0] });
    K.m(K.boite(11, 520, 840), 'galva', gMu, { pos: [-107.2, 260.3, 0] });
    /* boîtier : fond vissé au mur, couvercle avant, embouts */
    var gBo = P('boitier');
    K.m(O.extZ(epaissir([[14, 211], [1.5, 211], [1.5, 26], [12, 26]], .9), -ZL, ZL), 'tole', gBo);
    var sc = O.trou(O.forme([[1.5, 26], [69, 26], [69, 182], [64.5, 197], [52, 206], [14, 212], [1.5, 212]]), TX, TY, 12);
    K.m(O.extZ(sc, -ZL - 1.3, -ZL - .3), 'tole', gBo); K.m(O.extZ(sc, ZL + .3, ZL + 1.3), 'tole', gBo);
    var gCv = P('couvercle');
    K.m(O.extZ(epaissir([[68, 30], [68, 182], [64, 196], [52, 205], [44, 205], [44, 199]], .9), -ZL, ZL), 'tole', gCv);
    K.mobile(gCv, [[.1, .9, 120, 40, 0]]);
    /* élément : tube de cuivre 3/4 po (paroi fermée : vrai passage) et ailettes d'aluminium percées */
    var gEl = P('element');
    O.tuyau(gEl, 10, 11.1, -ZL - 22, ZL + 22, 'z', 'cuivre', [TX, TY, 0]);
    var sf = O.trou(O.forme([[6, 52], [60, 52], [60, 114], [6, 114]]), TX, TY, 11.4), fins = [];
    for (var zf = -ZL + 12; zf <= ZL - 12; zf += 6.35) { var gf = new T.ExtrudeGeometry(sf, { depth: .5, bevelEnabled: false, curveSegments: 24 }); gf.translate(0, 0, zf); fins.push(gf); }
    K.m(O.fusion(fins), 'galva', gEl, { aretes: false, ombre: false });
    K.mobile(gEl, [[.1, .9, 0, 120, 0]]);
    /* volet sous la fente du haut (pivot à l'avant) */
    var gVo = P('volet'), vI = new T.Group(); vI.position.set(42.5, 202.6, 0); gVo.add(vI);
    K.m(K.boite(30, .8, 2 * ZL - 24), 'tole', vI, { pos: [-15.4, 0, 0] });
    K.e(K.cyl(1.2, 2 * ZL - 20, 'z', 8), 'acier', gVo, { pos: [42.5, 202.6, 0], aretes: false });
    K.mobile(gVo, [[.1, .9, 60, 160, 0]]);
    /* montée du plancher (bout +Z) ; té, descente et purgeur au point haut (bout −Z) */
    var gRa = P('raccords');
    O.tubeCourbe(gRa, H.trajet([[TX, -40, 345], [TX, TY, 345], [TX, TY, ZL + 22]], 20).courbe, 40, 11.1, 10, 'cuivre', 0x9c5a3c);
    K.e(K.cyl(13.5, 46, 'y', 20), 'cuivre', gRa, { pos: [TX, TY, -345] }); K.e(K.cyl(13.5, 24, 'z', 20), 'cuivre', gRa, { pos: [TX, TY, -333] });
    K.e(K.cyl(11.1, 100, 'y', 20), 'cuivre', gRa, { pos: [TX, 10, -345] });
    var gPu = P('purgeur');
    K.e(K.cyl(6, 14, 'y', 16), 'laiton', gPu, { pos: [TX, TY + 30, -345] });
    K.e(K.cyl(9, 16, 'y', 6), 'laiton', gPu, { pos: [TX, TY + 45, -345] });
    K.e(K.cyl(4, 4, 'y', 14), 'laiton', gPu, { pos: [TX, TY + 55, -345], aretes: false }); K.e(K.boite(7, 1, 1.2), 'noirMat', gPu, { pos: [TX, TY + 57.2, -345], aretes: false });
    K.e(K.cyl(2, 12, 'x', 10), 'laiton', gPu, { pos: [TX + 13, TY + 44, -345], aretes: false });
    K.mobile(gPu, [[.1, .9, 0, 60, 0]]);
    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gEl, 6, 52, -60); anc(gCv, 68, 150, -60); anc(gBo, 1.5, 180, -60); anc(gVo, 28, 203, -60); anc(gPu, TX, TY + 52, -345); anc(gRa, TX, 20, 345); anc(gMu, -60, 420, -150); anc(gPl, 150, -38, -150);
    K.cadres.tout = [-115 * k, -40 * k, -420 * k, 140 * k, 380 * k, 420 * k]; K.cadres.coupe = [-25 * k, -15 * k, -60 * k, 105 * k, 250 * k, 0];
    return K.fin({ k: k, TX: TX, TY: TY, voletIn: vI,
      air: [[66, 6], [52, 22], [40, 40], [34, 58], [33, 83], [32, 118], [29, 160], [27, 196], [30, 218], [40, 252], [58, 300], [78, 360]] });
  }

  /* ====================================================================
     14. RADIATEUR EN FONTE À COLONNES (aucune marque) — en MILLIMÈTRES, échelle 0,075.
         Huit sections, deux rangées de colonnes. La rangée arrière est centrée sur le plan de coupe (Z = 0) :
         son intérieur est un VRAI vide d'un seul tenant (passages du haut et du bas, colonnes) dessiné dans le
         plan de coupe — bandes de fonte + plaques avant/arrière, jeu de 0,3 mm, vraies ouvertures pour
         l'entrée, la sortie et le purgeur. La rangée avant (Z > 0) est enlevée en coupe.
     ==================================================================== */
  function radiateur(E) {
    var K = elec(outils(E, 0)), T = K.T, PI = K.PI, k = .075, H = outilsMM(K), O = outils3(K, H), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var NS = 8, X0 = -240, X1 = 240, YB = 80, YH = 640, EP = 5, ZC = 10.5, XC = [], FEN = [], YE = 610, YS = 110, RT = 10.4, YP = 624;
    for (i = 0; i < NS; i++) XC.push(-210 + 60 * i);
    for (i = 0; i < NS - 1; i++) FEN.push([XC[i] + 22, XC[i] + 38]);
    function rect(x0, y0, x1, y1) { return O.forme([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]); }
    function fenetres(s, d) { FEN.forEach(function (f) { s.holes.push(H.rr(f[0] - d, YB + 60 - d, f[1] + d, YH - 60 + d, 6 + d, true)); }); return s; }
    /* rangée arrière (coupée) : bandes de fonte autour du vide, anneaux autour des fenêtres, plaques avant/arrière */
    var gCo = P('colonnes');
    [[[X0, YE + RT], [X0, YH], [X1, YH], [X1, YP + 3.5], [X1 - EP, YP + 3.5], [X1 - EP, YH - EP], [X0 + EP, YH - EP], [X0 + EP, YE + RT]],
      [[X1, YP - 3.5], [X1, YS + RT], [X1 - EP, YS + RT], [X1 - EP, YP - 3.5]],
      [[X1, YS - RT], [X1, YB], [X0, YB], [X0, YE - RT], [X0 + EP, YE - RT], [X0 + EP, YB + EP], [X1 - EP, YB + EP], [X1 - EP, YS - RT]]
    ].forEach(function (b) { K.m(O.extZ(O.forme(b), -ZC, ZC), 'fonte', gCo); });
    FEN.forEach(function (f) { var s = H.rr(f[0] - EP, YB + 55, f[1] + EP, YH - 55, 8); s.holes.push(H.rr(f[0], YB + 60, f[1], YH - 60, 6, true)); K.m(O.extZ(s, -ZC, ZC), 'fonte', gCo); });
    var pl = fenetres(rect(X0, YB, X1, YH), 0);
    K.m(O.extZ(pl, ZC + .3, ZC + 4.5), 'fonte', gCo); K.m(O.extZ(pl, -ZC - 4.5, -ZC - .3), 'fonte', gCo);
    /* rangée avant (décor, enlevée en coupe) et ponts des moyeux */
    var gAv = P('colonneAvant');
    K.m(O.extZ(pl, 23.3, 47, 4), 'fonte', gAv);
    K.m(O.extZ(rect(X0, YH - 52, X1, YH - 3), ZC + 4.8, 19), 'fonte', gAv); K.m(O.extZ(rect(X0, YB + 3, X1, YB + 52), ZC + 4.8, 19), 'fonte', gAv);
    K.mobile(gAv, [[.1, .9, 0, 0, 90]]);
    var gPa = P('pattes');
    [XC[0], XC[NS - 1]].forEach(function (x) { K.e(K.boite(40, YB - .6, 60), 'fonte', gPa, { pos: [x, YB / 2, 18] }); });
    /* entrée : montée du plancher, robinet thermostatique (entier), raccord union jusqu'au radiateur */
    var gEn = P('entree');
    O.tuyau(gEn, RT, 13.4, -40, 575, 'y', 'galva', [-300, 0, 0]);
    O.tuyau(gEn, RT, 13.4, -276.5, X0 - .3, 'x', 'galva', [0, YE, 0]);
    var gRo = P('robinet');
    K.e(K.cyl(19, 62, 'y', 24), 'chrome', gRo, { pos: [-300, 606.3, 0] });
    K.e(K.cyl(14, 24, 'x', 20), 'chrome', gRo, { pos: [-288, YE, 0] });
    K.e(K.cyl(17, 10, 'x', 6), 'laiton', gRo, { pos: [-270, YE, 0] });
    K.e(O.tour([[0, 637.6], [21, 637.6], [24, 648], [24, 700], [20, 709], [0, 709]], 'y', 32), 'plast', gRo, { pos: [-300, 0, 0] });
    var tRo = H.toile(512, 64, function (c, w, h) { c.fillStyle = '#f1f0ec'; c.fillRect(0, 0, w, h); c.fillStyle = '#1d2024'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 40px ' + H.POLICE; ['*', '1', '2', '3', '4', '5'].forEach(function (t, j) { c.fillText(t, 42 + j * 85, 34); }); });
    var bd = new T.Mesh(new T.CylinderGeometry(24.2, 24.2, 14, 40, 1, true), H.decal({ map: tRo, roughness: .5 })); bd.position.set(-300, 680, 0); bd.rotation.y = -1.2; bd.raycast = function () {}; gRo.add(bd);
    K.mobile(gRo, [[.1, .9, -60, 40, 0]]);
    /* sortie : raccord union, coude (entier), descente dans le plancher */
    var gSo = P('sortie');
    O.tuyau(gSo, RT, 13.4, X1 + .3, 262, 'x', 'galva', [0, YS, 0]);
    K.e(K.cyl(17, 12, 'x', 6), 'laiton', gSo, { pos: [268, YS, 0] });
    K.e(K.tube([[274, YS, 0], [288, YS, 0], [300, YS - 12, 0], [300, YS - 36, 0]], 14.5, 24, 16), 'laiton', gSo);
    O.tuyau(gSo, RT, 13.4, -40, YS - 36.3, 'y', 'galva', [300, 0, 0]);
    /* purgeur à clé : bouchon réducteur percé (vrai trou), corps, tige carrée, buse ; la clé paraît pendant la purge */
    var gPu = P('purgeur');
    K.e(O.tour([[3.5, X1 + .3], [20, X1 + .3], [20, X1 + 9], [12, X1 + 11], [12, X1 + 20], [3.5, X1 + 20]], 'x', 24), 'laiton', gPu, { pos: [0, YP, 0] });
    K.e(K.cyl(7, 11.7, 'x', 16), 'laiton', gPu, { pos: [X1 + 26.2, YP, 0] });
    K.e(K.boite(6, 4.5, 4.5), 'acier', gPu, { pos: [X1 + 35, YP, 0] });
    K.e(K.cyl(2, 10, 'y', 10), 'laiton', gPu, { pos: [X1 + 26, YP - 11, 0], aretes: false });
    var cle = new T.Group(); cle.position.set(X1 + 40, YP, 0); gPu.add(cle);
    K.e(K.boite(9, 9, 9), 'acier', cle, { pos: [1.5, 0, 0] }); K.e(K.boite(4, 34, 4), 'acier', cle, { pos: [6, 0, 0] });
    K.mobile(gPu, [[.1, .9, 70, 30, 0]]);
    /* plancher percé, mur derrière (entier) */
    var gPl = P('plancher');
    K.m(O.dalle(-420, 420, -120, 240, -38, 0, [[-300, 0, 13.8], [300, 0, 13.8]]), 'ceram', gPl);
    var gMu = P('mur'); K.e(K.boite(840, 900, 12.4), 'blanc', gMu, { pos: [0, 450.3, -73.5] });
    /* eau et air : même vide, un peu en retrait (0,3 mm) */
    function geoEau() { return O.extZ(fenetres(rect(X0 + EP + .3, YB + EP + .3, X1 - EP - .3, YH - EP - .3), EP + .3), -ZC + .3, ZC - .3); }
    var deg = H.toile(4, 64, function (c, w, h) { var g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e5402a'); g.addColorStop(.55, '#ef6e27'); g.addColorStop(1, '#f59a23'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    deg.repeat.set(1 / 600, 1 / 550); deg.offset.set(.5, -85 / 550);
    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gCo, -90, 380, 0); anc(gAv, 120, 500, 47); anc(gPa, XC[0], 40, 48); anc(gEn, -300, 200, 0); anc(gRo, -300, 709, 0); anc(gSo, 300, 30, 0); anc(gPu, X1 + 35, YP + 6, 0); anc(gPl, -350, -38, 100); anc(gMu, -380, 820, -67);
    K.cadres.tout = [-340 * k, -40 * k, -80 * k, 320 * k, 720 * k, 60 * k]; K.cadres.coupe = [-325 * k, 40 * k, -20 * k, 320 * k, 720 * k, 20 * k];
    K.cadres.robinet = [-345 * k, 520 * k, -30 * k, -180 * k, 720 * k, 30 * k]; K.cadres.haut = [-20 * k, 450 * k, -20 * k, 300 * k, 660 * k, 20 * k];
    var chemins = [], amont = [[-300, -30], [-300, 596], [-288, YE], [-245, YE]];
    [0, 3, 7].forEach(function (c) { var x = XC[c]; chemins.push(amont.concat([[x - 10, YE], [x, YE - 15], [x, YS + 20], [x + 12, YS], [X1 + 10, YS], [292, YS], [300, YS - 20], [300, -30]])); });
    return K.fin({ k: k, geoEau: geoEau, degrade: deg, chemins: chemins, cle: cle, NZ: [X1 + 26, YP - 16],
      conv: [-110, 120].map(function (x) { return [[x, 20, 140], [x, 70, 40], [x, 330, 25], [x, 650, 25], [x, 760, 60], [x, 900, 120]]; }) });
  }

  /* ====================================================================
     15. SÉPARATEURS (aucune marque) — en MILLIMÈTRES, échelle 0,06. Au centre, la bouteille de mélange
         (séparateur hydraulique) : circuit de la chaudière à gauche, circuit du bâtiment à droite, chacun son
         circulateur. Sur le départ du bâtiment, le séparateur d'air à coalescence. Corps et tuyaux VRAIMENT
         creux (fenêtres réelles aux piquages) ; maille, purgeurs et robinets ENTIERS en coupe.
     ==================================================================== */
  function separateurs(E) {
    var K = elec(outils(E, 40)), T = K.T, PI = K.PI, k = .06, H = outilsMM(K), O = outils3(K, H), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var RN = 13.3, RON = 16.7, RB = 20.6, YN = 120, XA = 300, XPC = -300, XPB = 470, BRP = 46.7;
    /* bouteille : corps percé de 4 vraies fenêtres, fonds bombés percés (purgeur en haut, purge en bas), 4 piquages */
    var gHy = P('bouteille');
    K.m(O.cylFen(52, 57, -200, 200, [{ a: 0, y: YN, dh: RN }, { a: 0, y: -YN, dh: RN }, { a: PI, y: YN, dh: RN }, { a: PI, y: -YN, dh: RN }], 64), 'peint', gHy);
    O.fond(52, 57, 200.3, 36, 9, 'peint', gHy); O.fond(52, 57, -200.3, -36, 9, 'peint', gHy);
    var xsH = 52 * Math.cos(Math.asin(RN / 52)) - .3;
    [YN, -YN].forEach(function (y) { [1, -1].forEach(function (s) { O.piquage(gHy, RN, RON, RB, xsH, 60, 150, s, 'peint', [0, y, 0]); }); });
    var gPh = P('purgeurH');
    O.tuyau(gPh, 9, 12, 236.6, 254, 'y', 'laiton', [0, 0, 0]);
    K.e(O.tour([[0, 254.3], [20, 254.3], [22, 258], [22, 300], [16, 306], [6, 306], [6, 318], [0, 318]], 'y', 28), 'laiton', gPh);
    K.e(K.cyl(5, 6, 'y', 12), 'noir', gPh, { pos: [0, 321.3, 0] });
    K.mobile(gPh, [[.1, .9, 0, 80, 0]]);
    var gPg = P('purge');
    O.tuyau(gPg, 9, 12, -254, -236.6, 'y', 'laiton', [0, 0, 0]);
    K.e(K.cyl(15, 34, 'y', 20), 'laiton', gPg, { pos: [0, -271.3, 0] }); K.e(K.cyl(9, 18, 'y', 16), 'laiton', gPg, { pos: [0, -297.6, 0] });
    K.e(K.boite(46, 4, 8), 'rouge', gPg, { pos: [22, -264, 0] }); K.e(K.cyl(2.5, 8, 'y', 8), 'acier', gPg, { pos: [0, -258, 0], aretes: false });
    K.mobile(gPg, [[.1, .9, 0, -80, 0]]);
    /* séparateur d'air : corps percé de 2 fenêtres, fonds, piquages ; maille de coalescence entière */
    var gAs = P('separateurAir'), xsA = 41 * Math.cos(Math.asin(RN / 41)) - .3;
    K.m(O.cylFen(41, 45, 40, 240, [{ a: 0, y: YN, dh: RN }, { a: PI, y: YN, dh: RN }], 56), 'peint', gAs, { pos: [XA, 0, 0] });
    O.fond(41, 45, 240.3, 28, 8, 'peint', gAs, [XA, 0, 0]); O.fond(41, 45, 39.7, -28, 8, 'peint', gAs, [XA, 0, 0]);
    [1, -1].forEach(function (s) { O.piquage(gAs, RN, RON, RB, xsA, 48, 100, s, 'peint', [XA, YN, 0]); });
    var gMa = P('maille');
    var tMa = H.toile(64, 64, function (c) { c.clearRect(0, 0, 64, 64); c.strokeStyle = '#c98a52'; c.lineWidth = 3; for (var j = -64; j < 128; j += 16) { c.beginPath(); c.moveTo(j, 0); c.lineTo(j + 64, 64); c.stroke(); c.beginPath(); c.moveTo(j + 64, 0); c.lineTo(j, 64); c.stroke(); } });
    tMa.wrapS = tMa.wrapT = T.RepeatWrapping; tMa.repeat.set(12, 8);
    var mMa = K.matiere(new T.MeshStandardMaterial({ map: tMa, alphaTest: .5, side: T.DoubleSide, metalness: .6, roughness: .45 }), false);
    var me = new T.Mesh(new T.CylinderGeometry(34, 34, 150, 40, 1, true), mMa); me.position.set(XA, 132, 0); me.castShadow = true; gMa.add(me);
    K.e(K.tore(34, 1.6, 'y', 40), 'cuivre', gMa, { pos: [XA, 57, 0] }); K.e(K.tore(34, 1.6, 'y', 40), 'cuivre', gMa, { pos: [XA, 207, 0] });
    K.mobile(gMa, [[.1, .9, 0, 0, 110]]);
    var gPa = P('purgeurA');
    O.tuyau(gPa, 8, 11, 268.6, 282, 'y', 'laiton', [XA, 0, 0]);
    K.e(O.tour([[0, 282.3], [16, 282.3], [17, 285], [17, 318], [12, 322], [5, 322], [5, 330], [0, 330]], 'y', 28), 'laiton', gPa, { pos: [XA, 0, 0] });
    K.e(K.cyl(4, 5, 'y', 12), 'noir', gPa, { pos: [XA, 332.8, 0] });
    K.mobile(gPa, [[.1, .9, 0, 70, 0]]);
    var gVa = P('vidangeA');
    O.tuyau(gVa, 8, 11, -4, 11.4, 'y', 'laiton', [XA, 0, 0]); K.e(K.cyl(13, 9, 'y', 6), 'laiton', gVa, { pos: [XA, -8.8, 0] });
    /* tuyauterie (cuivre, creuse) et circulateurs */
    var gTC = P('tuyauxChaud'), gTB = P('tuyauxBat');
    function tu(g, x0, x1, y) { O.tuyau(g, RN, RON, x0, x1, 'x', 'cuivre', [0, y, 0]); }
    tu(gTC, XPC + BRP, -150.3, YN); tu(gTC, -460, XPC - BRP, YN); tu(gTC, -460, -150.3, -YN);
    tu(gTB, 150.3, XA - 100.3, YN); tu(gTB, XA + 100.3, XPB - BRP, YN); tu(gTB, XPB + BRP, 620, YN); tu(gTB, 150.3, 620, -YN);
    var gCc = P('circC'), gCb = P('circB');
    var rotC = O.circulateur(gCc, XPC, YN, 0, .9), rotB = O.circulateur(gCb, XPB, YN, 0, .9);
    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gHy, -57, -40, 0); anc(gPh, 0, 320, 0); anc(gPg, 22, -280, 0); anc(gAs, XA + 45, 60, 0); anc(gMa, XA - 34, 180, 0); anc(gPa, XA, 330, 0); anc(gVa, XA, -12, 0);
    anc(gTC, -420, -120 - RON, 0); anc(gTB, 560, -120 - RON, 0); anc(gCc, XPC, YN + 75, 30); anc(gCb, XPB, YN + 75, 30);
    K.cadres.tout = [-470 * k, -310 * k, -60 * k, 630 * k, 345 * k, 70 * k]; K.cadres.air = [150 * k, -15 * k, -60 * k, 450 * k, 345 * k, 60 * k];
    K.cadres.hydro = [-200 * k, -310 * k, -70 * k, 200 * k, 335 * k, 70 * k];
    return K.fin({ k: k, XA: XA, YN: YN, rotC: rotC, rotB: rotB });
  }

  /* ====================================================================
     16. THERMOSTATS (aucune marque) — en MILLIMÈTRES, échelle 0,16. Sur le même mur : à gauche, un ancien
         thermostat à bilame et ampoule de mercure ; à droite, un thermostat électronique programmable.
         « Coupe » enlève les couvercles ; les mécanismes restent ENTIERS.
     ==================================================================== */
  function thermostat(E) {
    var K = elec(outils(E, 30)), T = K.T, PI = K.PI, k = .16, H = outilsMM(K), O = outils3(K, H), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var M = H.M, C = H.C, rr = H.rr, ZM = -40, XB = -125, XE = 125, Y = 20, CX = XB + 18, CY = Y + 8;
    var gMu = P('mur'); K.e(K.boite(560, 420, 12), 'blanc', gMu, { pos: [0, -10, ZM - 6.3] });
    /* ---- bilame ---- */
    var gSb = P('socleB'); K.e(H.ext(rr(XB - 62, Y - 44, XB + 62, Y + 44, 10), 6, ZM), 'plast', gSb);
    K.e(H.ext(rr(XB - 55, Y - 26, XB + 55, Y + 38, 6), 2, ZM + 6.3), 'tole', gSb);
    var gBb = P('bornesB');
    [['R', XB - 40], ['W', XB - 18]].forEach(function (b) { H.vis(gBb, b[1], Y - 34, ZM + 6, 3); H.marque(gBb, b[0], b[1] + 8.5, Y - 34, ZM + 6.1, 7, 7, '#1d2024'); });
    /* levier de consigne : porte toute la spirale (le bout extérieur de la spirale y est fixé) */
    var gLe = P('levier'), lvI = new T.Group(); lvI.position.set(CX, CY, 0); gLe.add(lvI);
    K.e(K.boite(3, 36, 1.2), 'acier', lvI, { pos: [-20.3, 17, ZM + 15.2] }); K.e(K.boite(5, 6, 1.6), 'rouge', lvI, { pos: [-20.3, 36, ZM + 15.4] });
    var tEc = H.toile(512, 64, function (c, w, h) { c.fillStyle = '#e9e6dc'; c.fillRect(0, 0, w, h); c.fillStyle = '#23272d'; c.textAlign = 'center'; c.font = 'bold 30px ' + H.POLICE; for (var n = 0; n <= 20; n++) { var x = 26 + n * 23, g = n % 5 === 0; c.fillRect(x - (g ? 2 : 1), 34, g ? 4 : 2, g ? 24 : 14); if (g) c.fillText(String(10 + n), x, 28); } });
    M(new T.PlaneGeometry(64, 8), H.decal({ map: tEc, roughness: .6 }), gSb, [CX - 20, Y + 33, ZM + 8.6], false);
    /* spirale bilame : deux métaux (laiton, acier), jeu de 0,1 mm entre les deux */
    function spirale(d0, d1) {
      var a = [], b = [], n = 150, TT = 3.5 * 2 * PI;
      for (var j = 0; j <= n; j++) { var t = j / n * TT, r = 5 + 15 * t / TT; a.push([(r + d1) * Math.cos(t), (r + d1) * Math.sin(t)]); b.push([(r + d0) * Math.cos(t), (r + d0) * Math.sin(t)]); }
      return O.forme(a.concat(b.reverse()));
    }
    /* la spirale et l'ampoule sont des pièces DANS le levier : elles tournent avec lui (sélection et étiquettes restent justes) */
    var gSp = K.piece('spirale', lvI), sI = new T.Group(); sI.position.set(0, 0, ZM + 8.6); gSp.add(sI);
    K.e(O.extZ(spirale(.05, .55), 0, 6), 'laiton', sI); K.e(O.extZ(spirale(-.5, -.05), 0, 6), 'acier', sI);
    K.e(K.cyl(2.2, 10, 'z', 12), 'tige', gSp, { pos: [0, 0, ZM + 11] });
    var gAm = K.piece('bulbe', lvI), bI = new T.Group(); bI.position.set(0, 0, ZM + 20); gAm.add(bI);
    K.e(K.tour([[0, -15], [2.2, -14.4], [3.6, -12.6], [4.2, -10], [4.2, 10], [3.6, 12.6], [2.2, 14.4], [0, 15]], 'x', 20), 'verre', bI);
    var hg = K.e(new T.SphereGeometry(2.6, 16, 12), 'chrome', bI, { pos: [10.5, 0, 0], aretes: false });
    [1.1, -1.1].forEach(function (y) { K.e(K.cyl(.35, 8, 'x', 6), 'inox', bI, { pos: [-12, y, 0], aretes: false }); });
    K.e(K.boite(6, 9, 2), 'acier', bI, { pos: [0, 0, -4.4] });
    var FB = [];
    [1.1, -1.1].forEach(function (y, n) { FB.push(H.fil(bI, [[-15.4, y, 0], [-18, y - 2, -1], [-12, -6 - n, -2.5], [-3, -4, -3.5], [0, 0, -4.4]], .35, n ? '#e4e1d6' : '#c8322a', 2)); });
    var gFl = P('filsB');
    FB.push(H.fil(gFl, [[CX, CY - 1, ZM + 15.4], [CX - 6, CY - 14, ZM + 13], [XB - 40, Y - 24, ZM + 9], [XB - 40, Y - 33, ZM + 7]], .5, '#c8322a', 4));
    FB.push(H.fil(gFl, [[CX + 1, CY - 1, ZM + 15.2], [CX - 2, CY - 16, ZM + 12.5], [XB - 18, Y - 24, ZM + 9], [XB - 18, Y - 33, ZM + 7]], .5, '#e4e1d6', 4));
    var gAn = P('anticipateur');
    K.e(new T.TorusGeometry(9, .8, 6, 20, PI * .9), 'cuivre', gAn, { pos: [XB + 30, Y - 16, ZM + 9] }); K.e(K.boite(3, 9, 2), 'noir', gAn, { pos: [XB + 30, Y - 8, ZM + 10] });
    /* couvercle (enlevé en coupe) avec échelle et index de consigne */
    var gCb = P('couvercleB');
    var sh = rr(XB - 64, Y - 46, XB + 64, Y + 46, 14); sh.holes.push(rr(XB - 62.8, Y - 44.8, XB + 62.8, Y + 44.8, 12.8, true));
    K.e(H.ext(sh, 30, ZM + .3), 'plast', gCb); K.e(H.ext(rr(XB - 64, Y - 46, XB + 64, Y + 46, 14), 1.4, ZM + 30.6), 'plast', gCb);
    M(new T.PlaneGeometry(92, 12), H.decal({ map: tEc, roughness: .6 }), gCb, [XB, Y + 24, ZM + 32.3], false);
    var idx = K.e(K.boite(3, 9, 1.2), 'rouge', gCb, { pos: [XB, Y + 14, ZM + 32.6] });
    for (i = 0; i < 6; i++) K.e(K.boite(50, 1.5, .8), 'gris', gCb, { pos: [XB, Y - 30 + i * 4, ZM + 32.3], aretes: false });
    K.amovibles.push(gCb); K.mobile(gCb, [[.1, .9, 0, 0, 70]]);
    /* ---- électronique ---- */
    var gSe = P('socleE'); K.e(H.ext(rr(XE - 70, Y - 50, XE + 70, Y + 50, 8), 6, ZM), 'plast', gSe);
    var gBe = P('bornesE');
    ['R', 'W', 'C', 'G', 'Y'].forEach(function (t, j) { var y = Y + 28 - 13 * j; H.vis(gBe, XE - 50, y, ZM + 6, 2.6); H.marque(gBe, t, XE - 41, y, ZM + 6.1, 6.5, 6.5, '#1d2024'); });
    var mPcb = H.mat({ color: C(0x1f6b3a), roughness: .6 }), mNoir = H.mat({ color: C(0x1b1b1d), roughness: .7 });
    var gCa = P('carte'); M(H.ext(rr(XE - 30, Y - 44, XE + 62, Y + 44, 3), 1.6, ZM + 9), mPcb, gCa);
    K.e(K.boite(12, 12, 1.6), 'noirMat', gCa, { pos: [XE - 15, Y + 30, ZM + 11.5] });
    for (i = 0; i < 4; i++) K.e(K.cyl(2.5, 6.2, 'z', 10), 'gris', gCa, { pos: [XE + (i % 2 ? 56 : -24), Y + (i < 2 ? 38 : -38), ZM + 9.2] });
    var gEc = P('ecran'); M(K.boite(64, 36, 18.6), mNoir, gEc, [XE + 14, Y + 14, ZM + 20.6]);
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 144; var cx2 = cv.getContext('2d'), tLc = new T.CanvasTexture(cv); tLc.encoding = T.sRGBEncoding; tLc.anisotropy = 4; K.libres.push(tLc);
    var ecran = new T.Mesh(new T.PlaneGeometry(56, 28), K.matiere(new T.MeshBasicMaterial({ map: tLc, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), false));
    ecran.position.set(XE + 14, Y + 14, ZM + 30.0); gEc.add(ecran);
    function afficher(t, cons, ch, allume) {
      cx2.fillStyle = allume ? '#bfe3f2' : '#6e8184'; cx2.fillRect(0, 0, 256, 144); cx2.fillStyle = '#0f2230'; cx2.textBaseline = 'middle'; cx2.textAlign = 'left';
      cx2.font = 'bold 66px ' + H.POLICE; cx2.fillText(t, 14, 48); var w = cx2.measureText(t).width;
      cx2.font = 'bold 26px ' + H.POLICE; cx2.fillText('°C', 22 + w, 30);
      cx2.font = 'bold 22px ' + H.POLICE; cx2.fillText(cons, 14, 100); if (ch) { cx2.fillStyle = '#b23a12'; cx2.fillText(ch, 14, 128); }
      tLc.needsUpdate = true;
    }
    afficher('--', '', '', false);
    var gRe = P('relaisT'); M(K.boite(14, 10, 10), mNoir, gRe, [XE - 20, Y - 22, ZM + 15.7]);
    var voy = K.voyant(gRe, 1.6, [XE - 9, Y - 22, ZM + 10.8], '#2a3a2a');
    var gSd = P('sonde');
    K.e(new T.SphereGeometry(1.9, 12, 10), 'noir', gSd, { pos: [XE + 54, Y - 40, ZM + 16], aretes: false });
    [-1, 1].forEach(function (s) { K.e(K.cyl(.3, 5.4, 'z', 6), 'inox', gSd, { pos: [XE + 54 + s * .8, Y - 40, ZM + 13.2], aretes: false }); });
    var gPi = P('piles'); [Y - 28, Y - 14].forEach(function (y) { K.e(K.cyl(7, 48, 'x', 16), 'gris', gPi, { pos: [XE + 30, y + 2, ZM + 18.3] }); K.e(K.cyl(2.5, 1.6, 'x', 10), 'inox', gPi, { pos: [XE + 54.8, y + 2, ZM + 18.3], aretes: false }); });
    /* façade (enlevée en coupe) : fenêtre de l'écran, boutons */
    var gCe = P('couvercleE');
    var se = rr(XE - 72, Y - 52, XE + 72, Y + 52, 10); se.holes.push(rr(XE - 70.8, Y - 50.8, XE + 70.8, Y + 50.8, 8.8, true));
    K.e(H.ext(se, 30, ZM + .3), 'plast', gCe);
    var sf = rr(XE - 72, Y - 52, XE + 72, Y + 52, 10); sf.holes.push(rr(XE - 14, Y, XE + 42, Y + 28, 3, true));
    K.e(H.ext(sf, 1.6, ZM + 30.6), 'plast', gCe);
    [-14, 4, 22].forEach(function (x) { K.e(K.boite(12, 7, 2.4), 'gris', gCe, { pos: [XE + x + 14, Y - 26, ZM + 33.4] }); });
    K.amovibles.push(gCe); K.mobile(gCe, [[.1, .9, 0, 0, 70]]);
    /* fils de commande 24 V jusqu'en bas du mur (vers le relais ou la chaudière) */
    var gFi = P('fils'), FE = [];
    FB.push(H.fil(gFi, [[XB - 40, Y - 35, ZM + 6], [XB - 40, Y - 46, ZM + 1.4], [XB - 40, -170, ZM + 1.4], [-16, -192, ZM + 1.4]], .9, '#c8322a', 8));
    FB.push(H.fil(gFi, [[XB - 18, Y - 35, ZM + 6], [XB - 18, Y - 46, ZM + 1.4], [XB - 18, -164, ZM + 1.4], [-10, -186, ZM + 1.4]], .9, '#e4e1d6', 8));
    FE.push(H.fil(gFi, [[XE - 50, Y + 28, ZM + 6.6], [XE - 58, Y + 28, ZM + 5], [XE - 68, Y + 20, ZM + 1.4], [XE - 68, -164, ZM + 1.4], [10, -186, ZM + 1.4]], .9, '#c8322a', 8));
    FE.push(H.fil(gFi, [[XE - 50, Y + 15, ZM + 6.6], [XE - 58, Y + 15, ZM + 5], [XE - 62, Y + 9, ZM + 1.4], [XE - 62, -170, ZM + 1.4], [16, -192, ZM + 1.4]], .9, '#e4e1d6', 8));
    H.fil(gFi, [[0, -189, ZM + 3], [0, -205, ZM + 3], [0, -215, ZM + 3]], 3.2, '#b9aa8b', 4);
    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gSb, XB - 62, Y + 30, ZM + 6); anc(gBb, XB - 40, Y - 34, ZM + 7); anc(gLe, CX - 20, Y + 40, ZM + 16); anc(gSp, CX + 20, CY, ZM + 14); anc(gAm, CX + 15, CY, ZM + 20); anc(gAn, XB + 39, Y - 16, ZM + 9); anc(gCb, XB + 64, Y, ZM + 20);
    anc(gSe, XE + 70, Y - 40, ZM + 6); anc(gBe, XE - 50, Y - 24, ZM + 7); anc(gCa, XE + 62, Y, ZM + 10); anc(gEc, XE + 46, Y + 14, ZM + 28); anc(gRe, XE - 27, Y - 22, ZM + 20); anc(gSd, XE + 54, Y - 42, ZM + 17); anc(gPi, XE + 54, Y - 26, ZM + 22); anc(gCe, XE + 72, Y + 30, ZM + 20);
    anc(gFi, 0, -210, ZM + 3); anc(gFl, XB - 2, Y - 18, ZM + 10); anc(gMu, 230, 180, ZM);
    K.cadres.tout = [-205 * k, -220 * k, -55 * k, 205 * k, 80 * k, 35 * k]; K.cadres.bilame = [(XB - 70) * k, (Y - 52) * k, -55 * k, (XB + 70) * k, (Y + 52) * k, -5 * k];
    K.cadres.elec = [(XE - 78) * k, (Y - 56) * k, -55 * k, (XE + 78) * k, (Y + 56) * k, -5 * k];
    return K.fin({ k: k, spirale: sI, bulbe: bI, levier: lvI, mercure: hg, filsB: FB, filsE: FE, voyant: voy, afficher: afficher, index: idx, XB: XB, Y: Y });
  }

  /* ====================================================================
     17. CHAUDIÈRE MURALE AU GAZ À CONDENSATION (aucune marque) — en MILLIMÈTRES, échelle 0,05.
         Foyer vertical : brûleur à prémélange au centre (ENTIER en coupe), serpentin d'inox autour (tube
         VRAIMENT creux d'un seul tenant : retour → serpentin → départ), fumées qui descendent et sortent par le bas,
         évent concentrique (deux tubes creux l'un dans l'autre, l'air entre par l'espace autour), condensat :
         fond percé → siphon (U creux) → neutraliseur → avaloir (espace d'air au-dessus de la grille).
         Disposition intérieure reconstituée (voir SOURCES.md).
     ==================================================================== */
  function condensation(E) {
    var K = elec(outils(E, 0)), T = K.T, PI = K.PI, k = .05, H = outilsMM(K), O = outils3(K, H), S = new T.Group(), i, j;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var M = H.M, C = H.C, XE = -20, RC = 88, YC0 = 650, YC1 = 866, NT = 8, XF = 150, YV = 1350, YFL = 588;
    function V3(p) { return new T.Vector3(p[0], p[1], p[2] || 0); }
    /* mur (entier) percé pour l'évent ; plancher percé pour l'avaloir */
    var gMu = P('mur'); K.e(O.plaque(-520, .3, 620, 1500, -330, -180.3, [[XF, YV, 53]]), 'blanc', gMu);
    var gPl = P('plancher'); K.m(O.dalle(-520, 620, -330, 350, -40, 0, [[200, 0, 46]]), 'ceram', gPl);
    /* boîtier : dos, côtés, dessus et dessous percés de vrais trous (jeux de 0,3 mm) */
    var gBo = P('boitier');
    K.m(K.boite(440, 700, 1.5), 'tole', gBo, { pos: [0, 770, -174.25] });
    K.m(K.boite(1.5, 700, 348.2), 'tole', gBo, { pos: [-219.25, 770, .9] }); K.m(K.boite(1.5, 700, 348.2), 'tole', gBo, { pos: [219.25, 770, .9] });
    K.m(O.dalle(-218.2, 218.2, -173.2, 175, 1118.5, 1120, [[XF, 0, 52.5]]), 'tole', gBo);
    K.m(O.dalle(-218.2, 218.2, -173.2, 175, 420, 421.5, [[-185, 0, 11.4], [-185, -90, 11.4], [80, -60, 10.8], [45, 0, 10.1]]), 'tole', gBo);
    var gTa = P('tableau'); K.e(K.boite(436, 56, 5), 'gris', gTa, { pos: [0, 450, 172.5] });
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 96; var cx2 = cv.getContext('2d'), tLc = new T.CanvasTexture(cv); tLc.encoding = T.sRGBEncoding; tLc.anisotropy = 4; K.libres.push(tLc);
    var ec = new T.Mesh(new T.PlaneGeometry(96, 36), K.matiere(new T.MeshBasicMaterial({ map: tLc, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), false)); ec.position.set(0, 450, 175.1); gTa.add(ec);
    function afficher(a, b, allume) { cx2.fillStyle = allume ? '#bfe3f2' : '#56666b'; cx2.fillRect(0, 0, 256, 96); cx2.fillStyle = '#0f2230'; cx2.textAlign = 'center'; cx2.textBaseline = 'middle'; cx2.font = 'bold 44px ' + H.POLICE; cx2.fillText(a, 128, 36); cx2.font = 'bold 24px ' + H.POLICE; cx2.fillText(b, 128, 76); tLc.needsUpdate = true; }
    afficher('--', '', false);
    [-120, -95, 95, 120].forEach(function (x) { K.e(K.cyl(7, 3, 'z', 14), 'noirMat', gTa, { pos: [x, 450, 176.3], aretes: false }); });
    K.amovibles.push(gTa); K.mobile(gTa, [[.05, .9, 0, 0, 320]]);   // le tableau s'enlève avec le couvercle (il cachait le siphon en coupe)
    var gCv = P('couvercle'); K.e(K.boite(440, 640, 1.5), 'tole', gCv, { pos: [0, 800, 176.1] });
    H.marque(gCv, 'Chaudière à condensation', 0, 1060, 176.95, 260, 22, '#41505c');
    K.amovibles.push(gCv); K.mobile(gCv, [[.05, .9, 0, 0, 320]]);
    /* chambre de combustion : cylindre d'inox percé de vraies fenêtres (sorties du serpentin, sortie des fumées) */
    var gCh = P('chambre');
    K.m(O.cylFen(118, 121, 540, 900, [{ a: PI, y: YC0, dh: 11.6 }, { a: PI, y: YC1, dh: 11.6 }, { a: 0, y: YFL, dh: 30 }], 64), 'inox', gCh, { pos: [XE, 0, 0] });
    O.fond(118, 121, 539.7, -30, 10, 'inox', gCh, [XE, 0, 0]);
    K.m(O.tour([[36.5, 900.3], [121, 900.3], [121, 930], [36.5, 930]], 'y', 48), 'refract', gCh, { pos: [XE, 0, 0] });
    O.piquage(gCh, 30, 32.5, 44, 118 * Math.cos(Math.asin(30 / 118)) - .3, 125, 125, 1, 'inox', [XE, YFL, 0]);
    /* eau : retour (cuivre) → serpentin (inox) → départ (cuivre) ; un seul tube creux, bouts jointifs */
    var hel = [], NP = NT * 36;
    for (j = 0; j <= NP; j++) { var f = PI + .25 + (NT * 2 * PI - .5) * j / NP; hel.push([XE + RC * Math.cos(f), YC0 + (YC1 - YC0) * j / NP, RC * Math.sin(f)]); }
    var cSer = new T.CatmullRomCurve3([[-150, YC0, 0], [-124, YC0, -4]].concat(hel, [[-124, YC1, 4], [-150, YC1, 0]]).map(V3), false, 'centripetal');
    var cRet = H.trajet([[-185, 160, 0], [-185, 625, 0], [-172, YC0, 0], [-150, YC0, 0]], 18).courbe;
    var cDep = H.trajet([[-150, YC1, 0], [-172, YC1, -6], [-185, 845, -60], [-185, 820, -90], [-185, 160, -90]], 18).courbe;
    var gSe = P('serpentin'); O.tubeCourbe(gSe, cSer, 420, 11, 9.5, 'inox', 0xb9bec4, 10, true);
    var gRe = P('retour'); O.tubeCourbe(gRe, cRet, 60, 11, 9.5, 'cuivre', 0x9c5a3c, 10);
    var gDe = P('depart'); O.tubeCourbe(gDe, cDep, 70, 11, 9.5, 'cuivre', 0x9c5a3c, 10);
    /* brûleur à prémélange (entier) : cylindre percé, col, flamme bleue */
    var gBr = P('bruleur');
    var tBr = H.toile(64, 64, function (c) { c.fillStyle = '#d9dde1'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#4b5158'; for (var y = 4; y < 64; y += 8) for (var x = (y / 8 % 2) * 4 + 2; x < 64; x += 8) { c.beginPath(); c.arc(x, y, 1.6, 0, 6.3); c.fill(); } });
    tBr.wrapS = tBr.wrapT = T.RepeatWrapping; tBr.repeat.set(10, 6);
    var mBr = K.matiere(new T.MeshStandardMaterial({ map: tBr, roughness: .4, metalness: .7, emissive: 0x000000 }), false);
    M(K.cyl(35, 135, 'y', 32), mBr, gBr, [XE, 830, 0]);
    K.e(K.cyl(30, 51, 'y', 28), 'inox', gBr, { pos: [XE, 923.3, 0] }); K.e(K.cyl(50, 5, 'y', 32), 'inox', gBr, { pos: [XE, 933.2, 0] });
    var mFl = K.matiere(new T.MeshBasicMaterial({ color: new T.Color('#4aa8ff'), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false }), false);   // flamme bleue (mélange normal : visible sur fond clair)
    var flam = new T.Mesh(K.cyl(42, 128, 'y', 32, true), mFl); flam.position.set(XE, 830, 0); flam.renderOrder = 9; flam.raycast = function () {}; gBr.add(flam);
    var flam2 = new T.Mesh(K.cyl(38, 130, 'y', 32, true), mFl); flam2.position.set(XE, 830, 0); flam2.renderOrder = 9; flam2.raycast = function () {}; gBr.add(flam2);
    K.mobile(gBr, [[.1, .9, 0, 300, 0]]);
    /* ventilateur (entier) : volute, moteur, roue visible par l'ouïe ; robinet de gaz et venturi */
    var gVe = P('ventilateur');
    K.e(K.tour([[0, -25], [58, -25], [62, -20], [62, 20], [58, 25], [0, 25]], 'z', 40), 'gris', gVe, { pos: [XE, 1010, 0] });
    K.e(K.cyl(32, 60, 'z', 24), 'noir', gVe, { pos: [XE, 1010, -55.3] });
    K.e(K.tore(24, 2.5, 'z', 32), 'gris', gVe, { pos: [XE, 1010, 25.5] });
    var pales = new T.Group(); pales.position.set(XE, 1010, 23); gVe.add(pales);
    for (i = 0; i < 7; i++) { var pa = K.e(K.boite(17, 2, 5), 'acier', pales, { pos: [11 * Math.cos(i * 2 * PI / 7), 11 * Math.sin(i * 2 * PI / 7), 0] }); pa.rotation.z = i * 2 * PI / 7 + .5; }
    K.mobile(gVe, [[.1, .9, 0, 260, 60]]);
    var gGa = P('gaz');
    K.e(K.boite(42, 46, 44), 'gris', gGa, { pos: [95, 1006, -36] }); K.e(K.cyl(11, 32, 'x', 16), 'gris', gGa, { pos: [58, 1006, -20] });
    K.e(K.tube([[95, 982, -40], [95, 960, -60], [95, 460, -60], [80, 430, -60], [80, 300, -60]], 10.5, 40, 12), 'noir', gGa);
    K.mobile(gGa, [[.1, .9, 120, 200, 0]]);
    /* évent concentrique : tube des fumées (centre) et tube de l'air (autour), creux tous les deux */
    var gEv = P('event');
    var cFu = H.trajet([[XE + 125.3, YFL, 0], [XF, YFL, 0], [XF, 1290, 0], [XF, YV, -60], [XF, YV, -380]], 42).courbe;
    var cAi = H.trajet([[XF, 1121.3, 0], [XF, 1290, 0], [XF, YV, -60], [XF, YV, -380]], 42).courbe;
    O.tubeCourbe(gEv, cFu, 100, 32.5, 30, 'plast', 0xdfe3e6, 16, true); O.tubeCourbe(gEv, cAi, 60, 52, 49.5, 'plast', 0xdfe3e6, 20, true);
    /* condensat : tube du fond → siphon en U (creux) → neutraliseur → tuyau souple → avaloir (espace d'air) */
    var gSi = P('siphon');
    var cSi = H.trajet([[XE, 512.5, 0], [XE, 438, 0], [15, 438, 0], [15, 492, 0], [45, 492, 0], [45, 203, 0]], 16).courbe;
    O.tubeCourbe(gSi, cSi, 90, 9.7, 8, 'pvc', 0xcfe3ea, 12);
    var cU = H.trajet([[XE, 470, 0], [XE, 438, 0], [15, 438, 0], [15, 486, 0]], 16).courbe;
    var gNe = P('neutraliseur');
    K.m(O.cylFen(40, 43, 20, 200, [{ a: 0, y: 160, dh: 9 }], 40), 'pvc', gNe, { pos: [45, 0, 0] });
    K.m(O.tour([[10, 200.3], [43, 200.3], [43, 206], [10, 206]], 'y', 32), 'pvc', gNe, { pos: [45, 0, 0] });
    K.m(O.tour([[0, 14], [43, 14], [43, 19.7], [0, 19.7]], 'y', 32), 'pvc', gNe, { pos: [45, 0, 0] });
    O.piquage(gNe, 8, 9.7, 13.5, 40 * Math.cos(Math.asin(9 / 40)) - .3, 46, 70, 1, 'pvc', [45, 160, 0]);
    var gr = [], rnd = 7;
    function al() { rnd = (rnd * 9301 + 49297) % 233280; return rnd / 233280; }
    for (i = 0; i < 70; i++) { var rr2 = 5 + 3 * al(), a2 = al() * 2 * PI, rd = al() * (36 - rr2), g2 = new T.IcosahedronGeometry(rr2, 0); g2.translate(45 + rd * Math.cos(a2), 22 + rr2 + al() * 110, rd * Math.sin(a2)); gr.push(g2); }
    K.m(O.fusion(gr), 'beton', gNe, { aretes: false });
    var gTs = P('tuyauSouple');
    O.tubeCourbe(gTs, H.trajet([[115.3, 160, 0], [150, 160, 0], [192, 118, 0], [200, 70, 0], [200, 26, 0]], 22).courbe, 50, 9.7, 8, 'pvc', 0xcfe3ea, 12);
    var gAv = P('avaloir');
    var sg = new T.Shape(); sg.absarc(0, 0, 45, 0, 2 * PI, false);
    for (i = -2; i <= 2; i++) sg.holes.push(H.rr(-34 + Math.abs(i) * 4, i * 13 - 3.5, 34 - Math.abs(i) * 4, i * 13 + 3.5, 3, true));
    var gge = new T.ExtrudeGeometry(sg, { depth: 2.5, bevelEnabled: false, curveSegments: 24 }); gge.rotateX(-PI / 2); gge.translate(200, .3, 0);
    K.m(gge, 'acier', gAv);
    O.tuyau(gAv, 40, 44, -40, -.3, 'y', 'noir', [200, 0, 0]);
    /* circulateur sur le retour ; sonde extérieure (dessinée près de la chaudière) */
    var gCi = P('circulateur'); var rot = O.circulateur(gCi, -185, 285, 0, .9, PI / 2);
    var gSo = P('sonde');
    K.e(K.boite(44, 58, 22), 'blanc', gSo, { pos: [430, 1240, -169] }); K.e(K.cyl(4, 12, 'y', 10), 'gris', gSo, { pos: [430, 1205, -169], aretes: false });
    H.fil(gSo, [[430, 1199, -169], [430, 1150, -176], [300, 1130, -176], [230, 1125, -160]], 2.6, '#b9aa8b', 30);
    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gBo, 219, 1000, 0); anc(gCv, 200, 700, 176); anc(gTa, -150, 450, 176); anc(gCh, XE + 121, 700, 0); anc(gSe, XE - 88, 760, 0); anc(gRe, -185, 300, 0); anc(gDe, -185, 380, -90);
    anc(gBr, XE + 35, 790, 0); anc(gVe, XE - 62, 1010, 0); anc(gGa, 116, 1006, -36); anc(gEv, XF, 1220, 0); anc(gSi, 15, 450, 0); anc(gNe, 88, 100, 0); anc(gTs, 192, 118, 0); anc(gAv, 245, 0, 0);
    anc(gCi, -185, 330, 50); anc(gSo, 452, 1240, -169); anc(gMu, -480, 1400, -180); anc(gPl, -480, -40, 200);
    K.cadres.tout = [-300 * k, -40 * k, -330 * k, 480 * k, 1420 * k, 180 * k]; K.cadres.foyer = [-170 * k, 500 * k, -130 * k, 190 * k, 960 * k, 130 * k];
    K.cadres.haut = [-110 * k, 880 * k, -100 * k, 200 * k, 1100 * k, 100 * k]; K.cadres.condensat = [-80 * k, -10 * k, -60 * k, 250 * k, 540 * k, 60 * k];
    K.cadres.event = [60 * k, 980 * k, -360 * k, 240 * k, 1420 * k, 60 * k];
    return K.fin({ k: k, XE: XE, cRet: cRet, cSer: cSer, cDep: cDep, cU: cU, flamme: [flam, flam2], bruleurMat: mBr, pales: pales, rotor: rot, afficher: afficher });
  }

  /* ====================================================================
     18. RELAIS ÉLECTROMAGNÉTIQUE « cube » enfichable sur son embase (aucune marque) — en MILLIMÈTRES,
         échelle 0,18 (le relais est agrandi à l'écran). Bobine coupée en coupe (spires et noyau visibles) ;
         armature, ressort et lames de contact ENTIERS. À côté, sur une plaque, le câblage suit le schéma à échelle de
         Jérémy (12 déc.) : L1-L2 120 V c.a. ; S1 coupe le primaire H1-H2 de T1 ; le secondaire X1-X2 (24 V)
         alimente la bobine CR1 (A1-A2) ; le contact NO 13-14 de CR1 alimente la pompe P. NF à part, non câblé.
         Une seule alimentation : L1 phase (noir) et neutre (blanc) qui revient à la même boîte par une marrette.
     ==================================================================== */
  function relaisem(E) {
    var K = elec(outils(E, 20)), T = K.T, PI = K.PI, k = .18, H = outilsMM(K), O = outils3(K, H), S = new T.Group(), i;
    S.scale.setScalar(k); K.G.add(S);
    function P(id) { return K.piece(id, S); }
    var M = H.M, C = H.C, XN = -6, HX = 8.5, HY = 52.3, XC = -27.5;
    /* plaque de montage et embase (entière) avec bornes à vis estampées A1 A2 13 14 (comme le schéma) ; NF à part, non câblé */
    var gPq = P('plaque'); K.e(K.boite(330, 3.7, 115), 'gris', gPq, { pos: [-10, -2.15, 15] });
    var gEm = P('embase'); K.e(K.boite(72, 16, 58), 'noir', gEm, { pos: [-10, 8, 7] });
    var gBn = P('bornes'), BX = { A1: -38, A2: -27, 13: -5, 14: 6, NF: 19 };
    Object.keys(BX).forEach(function (t) { H.vis(gBn, BX[t], 6, 36, 2.6, true); H.marque(gBn, t, BX[t], 13.2, 36.1, 7.5, 4.6); });
    /* culasse en L (fer doux), noyau, carcasse, bobinage coupé : on voit les spires et le noyau */
    var gCu = P('culasse');
    K.m(K.boite(26, 3, 12), 'fonte', gCu, { pos: [-3, 17.8, 0] }); K.m(K.boite(3, 32.4, 12), 'fonte', gCu, { pos: [8.5, 35.8, 0] });
    var gNo = P('noyau'); K.m(K.cyl(3.5, 30.8, 'y', 20), 'fonte', gNo, { pos: [XN, 35, 0] });
    var gBo = P('bobine');
    O.tuyau(gBo, 3.8, 4.6, 20, 48.6, 'y', 'noir', [XN, 0, 0]);
    K.m(O.tour([[4.9, 20], [11, 20], [11, 21.2], [4.9, 21.2]], 'y', 32), 'noir', gBo, { pos: [XN, 0, 0] });
    K.m(O.tour([[4.9, 47.4], [11, 47.4], [11, 48.6], [4.9, 48.6]], 'y', 32), 'noir', gBo, { pos: [XN, 0, 0] });
    var tSp = H.toile(16, 64, function (c, w, h) { for (var y = 0; y < h; y += 2) { c.fillStyle = y % 4 ? '#c9793a' : '#8c4a1f'; c.fillRect(0, y, w, 2); } });
    tSp.wrapS = tSp.wrapT = T.RepeatWrapping; tSp.repeat.set(1, 6);
    var mBob = H.mat({ map: tSp, roughness: .42, metalness: .35, emissive: 0x000000 }, true);
    M(O.tour([[4.9, 21.5], [10.4, 21.5], [10.4, 47.1], [4.9, 47.1]], 'y', 32), mBob, gBo, [XN, 0, 0], false, true);
    var tPt = H.toile(64, 256, function (c, w, h) { c.fillStyle = '#6b3d1a'; c.fillRect(0, 0, w, h); c.fillStyle = '#e0935a'; for (var y = 4; y < h; y += 8) for (var x = 4; x < w; x += 8) { c.beginPath(); c.arc(x, y, 3.2, 0, 6.3); c.fill(); } });
    var mPt = H.mat({ map: tPt, roughness: .5, emissive: 0x000000 });
    [-1, 1].forEach(function (s) { var pl = new T.Mesh(new T.PlaneGeometry(5.5, 25.6), mPt); pl.position.set(XN + s * 7.65, 34.3, -.1); pl.raycast = function () {}; gBo.add(pl); });
    /* armature à charnière, lame commune (C) et ses deux pastilles d'argent ; ressort de rappel ; tresse */
    var gAr = P('armature'), aI = new T.Group(); aI.position.set(HX, HY, 0); gAr.add(aI);
    K.e(K.boite(34, 1.8, 11), 'acier', aI, { pos: [-13, 0, 0] }); K.e(K.cyl(.9, 13, 'z', 10), 'tige', gAr, { pos: [HX, HY, 0], aretes: false });
    var gCo = P('commun'), cI = new T.Group(); cI.position.set(HX, HY, 0); gCo.add(cI);
    K.e(K.boite(11, 1, 6), 'laiton', cI, { pos: [-33.5, 0, 0] }); K.e(K.boite(3, 2.4, 6), 'noir', cI, { pos: [-29, 0, 0] });
    K.e(K.cyl(1.6, 1.2, 'y', 14), 'inox', cI, { pos: [XC - HX, 1.1, 0], aretes: false }); K.e(K.cyl(1.6, 1.2, 'y', 14), 'inox', cI, { pos: [XC - HX, -1.1, 0], aretes: false });
    K.e(K.tube([[HX + 1, HY + 1, 3.5], [HX + 4, HY - 2, 4.5], [11.5, 46, 4.5], [11.5, 42, 3.5]], .6, 16, 6), 'cuivre', gCo);
    K.e(K.boite(2, 26, 4), 'laiton', gCo, { pos: [11.5, 29.3, 3.5] });
    var gRe = P('ressort'); K.e(K.ressort(1.6, 33.8, 14, .3), 'ressort', gRe, { pos: [13.6, 17.3, 0], aretes: false });
    /* contacts fixes : NF au-dessus, NO en dessous (pastilles d'argent sur lames de laiton, montants jusqu'à l'embase) */
    var gNf = P('contactNF'); K.e(K.boite(13, 1, 5), 'laiton', gNf, { pos: [-30, 56.7, 0] }); K.e(K.cyl(1.6, 1.2, 'y', 14), 'inox', gNf, { pos: [XC, 55.6, 0], aretes: false }); K.e(K.boite(1.6, 40.6, 4), 'laiton', gNf, { pos: [-36, 36.5, -1.5] });
    var gNo2 = P('contactNO'); K.e(K.boite(8, 1, 5), 'laiton', gNo2, { pos: [-27.5, 47.9, 0] }); K.e(K.cyl(1.6, 1.2, 'y', 14), 'inox', gNo2, { pos: [XC, 49, 0], aretes: false }); K.e(K.boite(1.6, 31.2, 4), 'laiton', gNo2, { pos: [-31, 32, 1.5] });
    var mEt = K.matiere(new T.MeshBasicMaterial({ color: new T.Color('#ffb347'), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
    var etin = new T.Mesh(new T.SphereGeometry(1.4, 10, 8), mEt); etin.position.set(XC, 50.2, 0); etin.renderOrder = 9; etin.visible = false; gNo2.add(etin);
    /* lignes de champ (sobres, sans flèches) : le chemin noyau → armature → culasse, et deux boucles autour de la bobine */
    var mCh = K.matiere(new T.MeshBasicMaterial({ color: new T.Color('#5aa8ff'), transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false }), false), champ = [];
    [[[XN, 24, 0], [XN, 49, 0], [-2, 51.6, 0], [HX - 1, 51.6, 0], [HX, 48, 0], [HX, 22, 0], [5, 18.6, 0], [XN + 2, 18.6, 0]],
      [[XN - 1, 49, 2], [-17, 50, 2], [-20, 35, 2], [-17, 20, 2], [XN - 1, 21, 2]], [[XN - 1, 49, -2], [-14.5, 47, -2], [-16, 35, -2], [-14.5, 23, -2], [XN - 1, 21, -2]]
    ].forEach(function (p) { var m = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(p.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }), true, 'centripetal'), 60, .35, 6, true), mCh); m.renderOrder = 10; m.visible = false; m.raycast = function () {}; S.add(m); champ.push(m); });
    /* boîtier transparent (enlevé en coupe) */
    var gCa = P('boitier');
    [[68, 1, 40, -10, 69.5, 0], [68, 52.4, 1, -10, 42.8, 19.5], [68, 52.4, 1, -10, 42.8, -19.5], [1, 52.4, 38, -43.5, 42.8, 0], [1, 52.4, 38, 23.5, 42.8, 0]].forEach(function (b) { K.e(K.boite(b[0], b[1], b[2]), 'pvc', gCa, { pos: [b[3], b[4], b[5]] }); });
    H.marque(gCa, 'CR1', -10, 57, 20.2, 16, 7, '#2a3036'); H.marque(gCa, 'Bobine 24 V c.a. · 13-14 NO', -10, 64, 20.2, 46, 3.4, '#2a3036');
    K.amovibles.push(gCa); K.mobile(gCa, [[.05, .45, 0, 120, 0]]);
    /* repère couché sur une face horizontale (plaque, dessus de l'embase, dessus du transformateur) */
    function sol(par, txt, x, y, z, w, h, coul) { var g = new T.Group(); g.position.set(x, y, z); g.rotation.x = -PI / 2; H.marque(g, txt, 0, 0, 0, w, h, coul); par.add(g); }
    sol(gEm, 'CR1', 10, 16.15, 28, 13, 6);
    /* Installation comme sur un chantier (retour de Jérémy, 12 déc. : « tout ce qui est 120 V doit être dans sa boîte »).
       Toutes les connexions 120 V sont dans des boîtes métalliques avec couvercle (enlevé en coupe) ; entre les boîtes : câble gainé
       2 conducteurs + nu (gaine blanche). Le 24 V (classe 2) court dehors en câble de thermostat. Une seule source ; le neutre y revient. */
    var mVt = H.mat({ color: C('#2e9a46'), roughness: .5 }), GAI = '#f1eee4', THE = '#c9b48a', CU = '#c87a3a';
    /* allègement (≈ 50 000 triangles au plus) : fils de ce montage à moitié moins de segments et sans ombre portée */
    var kFil = K.fil;
    K.fil = function (par, pts, r, c, o) { if (o && o.seg) o.seg = Math.max(8, Math.ceil(o.seg / 2)); var n0 = par.children.length, f = kFil(par, pts, r, c, o); for (var q = n0; q < par.children.length; q++) par.children[q].castShadow = false; return f; };
    function boite(par, x0, x1, z0, z1, h, sans) {   // fond + 4 parois (sans : 'av' = sans paroi avant)
      var t = 1.2, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      K.e(K.boite(w, t, d), 'galva', par, { pos: [cx, t / 2, cz] });
      K.e(K.boite(w, h, t), 'galva', par, { pos: [cx, h / 2, z0 + t / 2] }); if (sans !== 'av') K.e(K.boite(w, h, t), 'galva', par, { pos: [cx, h / 2, z1 - t / 2] });
      K.e(K.boite(t, h, d - 2 * t), 'galva', par, { pos: [x0 + t / 2, h / 2, cz] }); K.e(K.boite(t, h, d - 2 * t), 'galva', par, { pos: [x1 - t / 2, h / 2, cz] });
    }
    function couvercle(par, x0, x1, z0, z1, y, mat) {   // couvercle vissé (amovible : enlevé en coupe, écarté à l'éclatement)
      var g = new T.Group(); par.add(g); K.e(K.boite(x1 - x0 + 1.6, 1.2, z1 - z0 + 1.6), mat || 'galva', g, { pos: [(x0 + x1) / 2, y + .6, (z0 + z1) / 2] });
      [[x0 + 3, z0 + 3], [x1 - 3, z1 - 3]].forEach(function (p) { K.e(K.cyl(1.3, .6, 'y', 10), 'inox', g, { pos: [p[0], y + 1.5, p[1]], aretes: false }); });
      K.amovibles.push(g); return g;
    }
    function conn(par, x, y, z, ax) { K.e(K.cyl(2.9, 3.2, ax, 12), 'galva', par, { pos: [x, y, z], aretes: false }); }
    function marr(par, x, y, z) { K.e(O.tour([[0, 0], [2.4, 0], [2.4, 1.4], [1.8, 4.9], [.7, 6.6], [0, 6.7]], 'y', 14), 'jaune', par, { pos: [x, y, z] }); }
    function terre(par, x, y, z) { M(K.cyl(1.5, .9, 'y', 10), mVt, par, [x, y + .45, z]); }
    function borneH(par, x, y, z) { K.e(K.boite(5.5, .8, 5.5), 'laiton', par, { pos: [x, y + .4, z] }); K.e(K.cyl(2, 1, 'y', 12), 'inox', par, { pos: [x, y + 1.3, z], aretes: false }); }
    var W = { r2: [], sec: [], r6: [], n: [] }, NOI = '#1c1e21', BL = '#e4e1d6', R = '#c8322a';
    var gFp = P('filsP'), gNe = P('neutre'), gCb = P('cable'), gFc = P('filsC'), gBx = P('boites');
    function fp(l, par, pts, c) { var f = H.fil(par, pts, .8, c, 2.5); W[l].push(f); return f; }
    /* ALIMENTATION : boîte avec disjoncteur sur le couvercle ; bornier L1, N, MALT ; marrette des neutres */
    var gAl = P('alim');
    boite(gAl, -170, -130, -41, -7, 26);
    var lAl = couvercle(gAl, -170, -130, -41, -7, 26);
    K.e(K.boite(10, 6, 14), 'noir', lAl, { pos: [-158, 30.2, -24] }); K.e(K.boite(2.4, 4, 3), 'noir', lAl, { pos: [-158, 35, -24] });
    sol(lAl, '120 V c.a.', -142, 27.4, -16, 18, 4, '#2a3036');
    K.e(K.boite(30, 8, 8), 'noir', gAl, { pos: [-150, 5.2, -33] });
    [[-160, 'L1', 6], [-150, 'N', 4], [-140, 'MALT', 9]].forEach(function (b) { borneH(gAl, b[0], 9.2, -33); H.marque(gAl, b[1], b[0], 5.2, -28.9, b[2], 3.6); });
    conn(gAl, -170, 8, -22, 'x'); conn(gAl, -130, 8, -27, 'x'); conn(gAl, -140, 8, -7, 'z');
    H.fil(gCb, [[-175, 2.2, -22], [-173, 6, -22], [-169, 8, -22]], 2.2, '#5b6168', 2).allumer(0);   // arrivée de la source
    fp('n', gFp, [[-168, 8, -22.8], [-162, 8, -28], [-160, 10.4, -33]], NOI); fp('n', gNe, [[-168, 8, -21.2], [-152, 8, -26], [-150, 10.4, -33]], BL);
    H.fil(gAl, [[-168, 7, -22], [-142, 7, -27], [-140, 10.4, -33]], .6, CU, 2);
    marr(gNe, -146, 1.2, -15);
    fp('n', gNe, [[-148, 1.6, -15.5], [-150, 4, -24], [-150, 10.4, -33]], BL);
    fp('r2', gFp, [[-160, 10.4, -33], [-158, 14, -31], [-136, 9, -27.6], [-132, 8, -27.6]], NOI); fp('r2', gNe, [[-144, 1.6, -15], [-138, 2, -22], [-132, 8, -26.4]], BL);
    fp('r6', gFp, [[-160, 10.4, -33], [-156, 14, -24], [-141, 9, -11], [-141, 8, -8.5]], NOI); fp('r6', gNe, [[-144, 1.6, -14], [-139, 3, -10], [-139, 8, -8.5]], BL);
    /* S1 : interrupteur dans sa boîte de dispositif, avec plaque */
    boite(gBx, -123, -97, -40, -14, 22);
    var gIn = P('interrupteur'), lvI = new T.Group(); lvI.position.set(-110, 14, -27); gIn.add(lvI);
    K.e(K.boite(8, 12, 16), 'noir', gIn, { pos: [-110, 7.2, -27] }); K.e(K.boite(7, .8, 24), 'galva', gIn, { pos: [-110, 13.6, -27] });
    borneH(gIn, -110, 14, -36.5); borneH(gIn, -110, 14, -17.5);
    K.e(K.cyl(1.4, 12, 'y', 8), 'chrome', lvI, { pos: [0, 6, 0] });
    var lS1 = couvercle(gIn, -123, -97, -40, -14, 22, 'blanc');
    conn(gBx, -123, 8, -27, 'x'); conn(gBx, -110, 8, -14, 'z'); terre(gBx, -119, 1.2, -36); marr(gNe, -102, 1.2, -36);
    sol(lS1, 'S1', -110, 23.3, -19, 7, 4.4, '#2a3036');
    fp('r2', gFp, [[-121, 8, -27.6], [-114, 10, -33], [-110, 15.4, -36.5]], NOI);
    fp('r2', gNe, [[-121, 8, -26.4], [-118, 3, -17], [-104, 1.6, -17], [-104.5, 1.6, -31], [-103, 1.6, -33.6]], BL);
    fp('r2', gFp, [[-110, 15.4, -17.5], [-111, 10, -16], [-111, 8, -15]], NOI);
    fp('r2', gNe, [[-101, 1.6, -33.6], [-100.5, 2, -18], [-108, 6, -16], [-109, 8, -15]], BL);
    /* T1 : transformateur monté sur sa boîte de jonction ; primaire H1-H2 dans la boîte (marrettes), secondaire X1-X2 aux vis dehors */
    boite(gBx, -122, -98, -2, 24, 22); couvercle(gBx, -122, -98, -2, 24, 22); var lT1 = gBx.children[gBx.children.length - 1];
    conn(gBx, -110, 8, -2, 'z'); terre(gBx, -119, 1.2, 1); marr(gNe, -115, 1.2, 9); marr(gNe, -105, 1.2, 9);
    sol(gBx, 'H1', -119.5, 1.3, 15, 4.6, 3.2, '#2a3036'); sol(gBx, 'H2', -100.5, 1.3, 15, 4.6, 3.2, '#2a3036');
    var gTr = P('transfo24');
    K.e(K.boite(32, 24, 18), 'noir', gTr, { pos: [-110, 14, 33] }); K.e(K.cyl(3.5, 3, 'z', 12), 'galva', gTr, { pos: [-110, 10, 23.5], aretes: false });
    K.e(K.boite(12, 7, .6), 'jaune', gTr, { pos: [-110, 21, 42.3] });
    H.marque(gTr, 'T1', -110, 22.4, 42.7, 8, 3.6, '#1d2024'); H.marque(gTr, '120 / 24 V', -110, 19.2, 42.7, 11, 2.6, '#1d2024');
    [[-118, 'X1'], [-102, 'X2']].forEach(function (b) { H.vis(gTr, b[0], 7, 42, 2.4); H.marque(gTr, b[1], b[0], 13.5, 42.1, 7, 4.4); });
    fp('r2', gFp, [[-111, 8, -.4], [-114, 3, 4], [-115, 1.6, 7]], NOI); fp('r2', gNe, [[-109, 8, -.4], [-106, 3, 4], [-105, 1.6, 7]], BL);
    fp('r2', gTr, [[-112, 10, 22.6], [-114, 5, 16], [-115, 1.6, 11]], NOI); fp('r2', gTr, [[-108, 10, 22.6], [-106, 5, 16], [-105, 1.6, 11]], BL);
    /* câbles 120 V entre les boîtes (A : alim → S1, B : S1 → T1, C : alim → coffret, D : coffret → pompe) ; brides */
    W.r2.push(H.fil(gCb, [[-131.6, 8, -27], [-121.4, 8, -27]], 2.2, GAI, 2)); W.r2.push(H.fil(gCb, [[-110, 8, -15.6], [-110, 8, -.4]], 2.2, GAI, 2));
    W.r6.push(H.fil(gCb, [[-140, 8, -5.4], [-140, 2.4, 2], [-140, 2.4, 60], [-62, 2.4, 60], [-60, 2.4, 50], [-55.6, 8, 46]], 2.2, GAI, 5));
    W.r6.push(H.fil(gCb, [[35.6, 8, 41], [40, 2.4, 44], [68, 2.4, 44], [72, 2.4, 38], [72, 30, 36], [77.4, 33, 36]], 2.2, GAI, 4));
    [[-140, 20], [-140, 45], [-100, 60], [54, 44]].forEach(function (b, n) { K.e(n < 2 ? K.boite(7, 1.2, 4) : K.boite(4, 1.2, 7), 'galva', gCb, { pos: [b[0], 4.9, b[1]] }); });
    /* 24 V classe 2 : câble de thermostat (rouge et blanc), dehors ; il entre dans le coffret par sa propre ouverture */
    W.sec.push(H.fil(gFc, [[-118, 7, 42.8], [-116, 2, 46], [-110, 1.8, 48]], .7, R, 2)); W.sec.push(H.fil(gFc, [[-102, 7, 42.8], [-104, 2, 46], [-108, 1.8, 48]], .7, BL, 2));
    W.sec.push(H.fil(gFc, [[-109, 1.7, 48.5], [-104, 1.7, 52], [-72, 1.7, 52], [-66, 1.7, 46], [-66, 1.7, 34], [-60, 8, 30], [-55.6, 8, 30]], 1.6, THE, 4));
    W.sec.push(H.fil(gFc, [[-53, 8, 29.4], [-50, 2, 38], [-40, 1.6, 40], [-38, 4.5, 37.6]], .7, R, 2)); W.sec.push(H.fil(gFc, [[-53, 8, 30.6], [-50, 3.6, 42], [-29, 3.6, 42], [-27, 4.5, 37.6]], .7, BL, 2));
    /* COFFRET de commande autour du relais : capot (avant + dessus) enlevé en coupe ; 13-14 et le 120 V à l'intérieur */
    var gCf = P('coffret');
    K.e(K.boite(88, 1.2, 82), 'galva', gCf, { pos: [-10, .6, 11] }); K.e(K.boite(88, 80, 1.2), 'galva', gCf, { pos: [-10, 40, -29.4] });
    K.e(K.boite(1.2, 80, 80), 'galva', gCf, { pos: [-53.4, 40, 11] }); K.e(K.boite(1.2, 80, 80), 'galva', gCf, { pos: [33.4, 40, 11] });
    var lCf = new T.Group(); gCf.add(lCf); K.amovibles.push(lCf);
    K.e(K.boite(89.6, 80, 1.2), 'galva', lCf, { pos: [-10, 40, 52.4] }); K.e(K.boite(89.6, 1.2, 83.6), 'galva', lCf, { pos: [-10, 80.6, 11] });
    H.marque(lCf, 'CR1', -10, 58, 53.1, 18, 8, '#1d2024'); H.marque(lCf, 'Bobine 24 V · contact 13-14 : 120 V', -10, 48, 53.1, 46, 3.2, '#1d2024');
    conn(gCf, -54, 8, 46, 'x'); conn(gCf, -54, 8, 30, 'x'); conn(gCf, 34, 8, 41, 'x'); terre(gCf, -48, 1.2, -22); marr(gNe, 16, 1.2, 47);
    fp('r6', gFp, [[-53, 8, 45.4], [-40, 1.6, 47], [-8, 1.6, 46], [-5, 1.6, 42], [-5, 4.5, 37.6]], NOI);
    fp('r6', gNe, [[-53, 8, 46.6], [-40, 2, 49.5], [12, 1.6, 49.5], [13.8, 1.6, 47.6]], BL);
    fp('r6', gFp, [[6, 4.5, 37.6], [6, 1.6, 42], [20, 1.6, 42], [31, 8, 40.4], [32.6, 8, 40.4]], NOI);
    fp('r6', gNe, [[18.2, 1.6, 47.6], [26, 3, 46], [31, 8, 41.6], [32.6, 8, 41.6]], BL);
    /* P : petite pompe (circulateur) avec sa boîte de raccordement sur le moteur */
    var gPo = P('pompe'), fanI = new T.Group(); fanI.position.set(88, 18, 48.6); gPo.add(fanI);
    K.e(K.boite(30, 4, 16), 'noir', gPo, { pos: [88, 2, 16] });
    K.e(K.cyl(13, 12, 'z', 28), 'fonte', gPo, { pos: [88, 18, 14] }); K.e(K.cyl(4, 50, 'x', 16), 'cuivre', gPo, { pos: [88, 18, 14] });
    K.e(K.cyl(10, 26, 'z', 24), 'gris', gPo, { pos: [88, 18, 33] }); K.e(K.cyl(10.4, 1.6, 'z', 24), 'noir', gPo, { pos: [88, 18, 46.8] });
    for (i = 0; i < 3; i++) { var pa = new T.Group(); pa.rotation.z = i * 2 * PI / 3; fanI.add(pa); K.e(K.boite(8.5, 3.2, .8), 'rouge', pa, { pos: [4.6, 0, 0] }); }
    K.e(K.cyl(1.8, 1.4, 'z', 12), 'inox', fanI, { pos: [0, 0, .3], aretes: false });
    var gPb = new T.Group(); gPb.position.set(0, 28, 0); gPo.add(gPb); boite(gPb, 79, 97, 28, 44, 12); var lPo = couvercle(gPb, 79, 97, 28, 44, 12);
    H.marque(gPo, 'P', 88, 34, 44.1, 6, 6, '#1d2024'); conn(gPo, 79, 33, 36, 'x');
    marr(gNe, 89, 29.2, 32.5); marr(gNe, 89, 29.2, 40);
    fp('r6', gFp, [[80.4, 33, 35.4], [84, 31, 33], [86.6, 29.8, 32.5]], NOI); fp('r6', gNe, [[80.4, 33, 36.6], [84, 31, 40], [86.6, 29.8, 40]], BL);
    fp('r6', gPo, [[95, 29.2, 30.5], [93, 30, 32.5], [91.4, 29.8, 32.5]], NOI); fp('r6', gPo, [[95, 29.2, 42], [93, 30, 40], [91.4, 29.8, 40]], BL);
    K.fil = kFil;
    /* éclatement : couvercles retirés, dispositifs écartés de leurs boîtes */
    K.mobile(lAl, [[.05, .45, 0, 60, 0]]); K.mobile(lS1, [[.05, .45, 0, 50, 0]]); K.mobile(lT1, [[.05, .45, 0, 50, 0]]); K.mobile(lPo, [[.05, .45, 0, 40, 0]]);
    K.mobile(lCf, [[.05, .45, 175, 40, 0]]); K.mobile(gIn, [[.4, 1, 0, 30, 0]]); K.mobile(gTr, [[.4, 1, 0, 0, 40]]);
    K.mobile(gAr, [[.4, 1, 0, 57.8, 0]]); K.mobile(gCo, [[.4, 1, -44.2, 40.8, 0]]); K.mobile(gRe, [[.4, 1, 44.2, 17, 0]]); K.mobile(gNf, [[.4, 1, -37.4, 51, 0]]); K.mobile(gNo2, [[.4, 1, -57.8, -6.8, 0]]);
    K.mobile(gBo, [[.4, 1, 0, 0, 57.8]]); K.mobile(gNo, [[.4, 1, 0, 88.4, 37.4]]); K.mobile(gCu, [[.4, 1, 44.2, -13.6, -34]]);
    function anc(g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); }
    anc(gEm, -46, 8, 20); anc(gBn, -38, 2, 37); anc(gCu, 10, 24, 0); anc(gNo, XN, 50, 0); anc(gBo, XN - 11, 30, 0); anc(gAr, -10, 53.2, 0); anc(gCo, -33, 52.3, 0); anc(gRe, 15, 30, 0);
    anc(gNf, -24, 57.2, 0); anc(gNo2, -24, 47.4, 0); anc(gCa, 23.5, 66, 0); anc(gAl, -150, 27, -24); anc(gNe, -146, 9, -15); anc(gIn, -110, 26, -27); anc(gTr, -110, 27, 33); anc(gPo, 88, 41, 36); anc(gBx, -98, 22, 10); anc(gCf, 34, 80, 52); anc(gCb, -140, 5, 30);
    anc(gFc, -86, 2, 52); anc(gFp, -5, 2, 46); anc(gPq, -165, -2, 60);
    K.cadres.tout = [-178 * k, -5 * k, -46 * k, 235 * k, 82 * k, 72 * k];   // à droite : place pour le schéma à échelle K.cadres.relais = [-50 * k, 0, -24 * k, 30 * k, 74 * k, 40 * k];
    K.cadres.meca = [-40 * k, 14 * k, -14 * k, 20 * k, 62 * k, 14 * k]; K.cadres.bornes = [-48 * k, -2 * k, 10 * k, 30 * k, 22 * k, 40 * k];
    K.cadres.primaire = [-176 * k, -2 * k, -46 * k, -92 * k, 34 * k, 46 * k]; K.cadres.commande = [-135 * k, -2 * k, -22 * k, 26 * k, 72 * k, 56 * k];
    K.cadres.puissance = [-20 * k, -2 * k, -36 * k, 152 * k, 42 * k, 66 * k];
    return K.fin({ k: k, armIn: aI, comIn: cI, champ: champ, mCh: mCh, bobMat: mBob, pointsMat: mPt, levier: lvI, fan: fanI, fils: W, etin: etin });
  }

  var FABRIQUES = { circulateur: circulateur, vase: vase, soupape: soupape, purgeur: purgeur, vanne3: vanne3, clapet: clapet, aquastat: aquastat, relais: relais, valvezone: valvezone, chaudiere: chaudiere, transfo: transfo, collecteur: collecteur, condensation: condensation, plinthe: plinthe, radiateur: radiateur, separateurs: separateurs, thermostat: thermostat, relaisem: relaisem };
  C3.pieces = Object.freeze({ construire: function (E, id) { return FABRIQUES[id](E); }, IDS: Object.keys(FABRIQUES) });
})(Ventilation3D);
