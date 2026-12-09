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
      K.m(ovale(8.4, 5, .35), 'joint', g, { pos: [0, 18, 0] });
      K.m(ovale(8.6, 5.2, 1.5), 'galva', g, { pos: [0, 18.35, 0] });
      K.m(K.cyl(3.6, 6.6, 'y', 28), 'acier', g, { pos: [0, 23.1, 0] });
      K.doublure(K.cyl(3, 8.5, 'y', 24, true), 0x8a9097, g, [0, 22.2, 0]);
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
      K.m(K.cyl(2.95, 8, 'x', 28), 'cuivre', h, { pos: [18.9, 0, 0] });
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
    K.fil = function (par, pts, r) {
      var mat = K.matiere(new T.MeshBasicMaterial({ color: new T.Color(GRIS_FIL).convertSRGBToLinear(), toneMapped: false }), false);
      var lueur = K.matiere(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
      var n = Math.max(24, pts.length * 12), m = new T.Mesh(K.tube(pts, r, n, 8), mat); m.castShadow = true; par.add(m);
      var h = new T.Mesh(K.tube(pts, r * 2.7, n, 10), lueur); h.renderOrder = 6; h.visible = false; h.raycast = function () {}; par.add(h);
      var c0 = new T.Color(GRIS_FIL), c = new T.Color(), k0 = -1;
      return { allumer: function (k, coul) {
        if (k === k0) return; k0 = k;
        mat.color.copy(c0).lerp(c.set(coul), k).convertSRGBToLinear();
        lueur.color.set(coul).convertSRGBToLinear(); lueur.opacity = .3 * k; h.visible = k > .02;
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
     7. AQUASTAT À IMMERSION (haute limite simple) — bout de chaudière à gauche,
        puits vissé dans la paroi (axe X), boîtier à droite, brûleur en schéma.
        Mécanisme : bulbe → capillaire → soufflet → levier → lame à rupture brusque.
     ==================================================================== */
  function aquastat(E) {
    var K = elec(outils(E, 34)), T = K.T, X = 32;   // X : recul de l'aquastat en vue éclatée (le puits reste vissé)
    /* bout de chaudière en coupe : paroi de fonte, isolant, tôle */
    var gCh = K.piece('chaudiere');
    K.m(K.boite(3, 30, 22), 'fonte', gCh, { pos: [-6.5, 0, 0] });
    K.m(K.boite(29, 2, 22), 'fonte', gCh, { pos: [-19.5, 16, 0] }); K.m(K.boite(29, 2, 22), 'fonte', gCh, { pos: [-19.5, -16, 0] });
    K.m(K.boite(3, 34, 22), 'isolant', gCh, { pos: [-3.5, 0, 0] });
    K.m(K.boite(.5, 34, 22), 'tole', gCh, { pos: [-1.75, 0, 0] });
    K.mobile(gCh, []);
    /* puits (doigt de gant) : tube fermé au bout, fileté dans la paroi */
    var gP = K.piece('puits');
    K.m(K.tour(K.clos([[0, -30], [1.6, -30], [1.6, -8.2]].concat(K.filet(2.15, -8, -5, .4, .3), [[1.9, -4.8], [1.9, -1.5], [1.15, -1.5], [1.15, -29.4], [0, -29.4]])), 'x', 28), 'laiton', gP);
    K.m(K.tour(K.clos([[1.15, -1.5], [3.1, -1.5], [3.1, .6], [1.15, .6]]), 'x', 6), 'laiton', gP);
    /* bulbe sensible, au fond du puits */
    var gB = K.piece('bulbe');
    K.e(K.cyl(.85, 12, 'x', 20), 'cuivre', gB, { pos: [-22.5, 0, 0] });
    K.mobile(gB, [[0, .45, X, 0, 0]]);
    /* capillaire : du bulbe au soufflet */
    var gCa = K.piece('capillaire');
    K.e(K.tube([[-16.5, 0, 0], [-6, 0, 0], [2, 0, 0], [5, -.3, -1], [6.5, -3, -2.6], [6.5, -8, -2.6], [7.5, -9.6, -1.5], [9, -9.6, 0]], .24, 70, 8), 'cuivre', gCa, { aretes: false });
    K.mobile(gCa, [[0, .45, X, 0, 0]]);
    /* boîtier (ouvert vers l'avant), collet de fixation sur le puits, raccord des fils */
    var gBo = K.piece('boitier');
    K.bac(gBo, 3, 31, -13, 13, 'peint');
    K.m(K.tour(K.clos([[1.95, .7], [2.7, .7], [2.7, 3], [1.95, 3]]), 'x', 24), 'acier', gBo);
    K.m(K.cyl(1.7, 1.6, 'y', 16), 'acier', gBo, { pos: [26, -13.7, 0] });
    K.mobile(gBo, [[0, .45, X, 0, 0]]);
    /* soufflet */
    var gSo = K.piece('soufflet'), sI = new T.Group(); sI.position.set(10, -8.5, 0); gSo.add(sI);
    K.e(K.cyl(2.2, 1.4, 'y', 20), 'laiton', gSo, { pos: [10, -9.2, 0] });
    K.e(K.boite(6.5, .5, 4.6), 'acier', gSo, { pos: [10, -10.15, -.6] });
    var zig = [[0, 0]], i; for (i = 0; i <= 10; i++) zig.push([i % 2 ? 2.7 : 1.9, i * .5]); zig.push([0, 5]);
    K.e(K.tour(zig, 'y', 28), 'laiton', sI, { aretes: false });
    K.mobile(gSo, [[0, .45, X, 0, 0], [.5, 1, 0, -4, 7]]);
    /* levier (pivot à gauche) + poussoir isolant + ressort de consigne */
    var gLe = K.piece('levier'), lI = new T.Group(); lI.position.set(5.5, -3.2, 0); gLe.add(lI);
    K.e(K.boite(19.5, .6, 1.6), 'acier', lI, { pos: [9.25, 0, 0] });
    K.e(K.boite(.9, 2.22, 1.2), 'noir', lI, { pos: [18.5, 1.41, 0] });
    K.e(K.cyl(.45, 3.4, 'z', 10), 'tige', gLe, { pos: [5.5, -3.2, 0] });
    K.e(K.boite(1.3, 4, .5), 'acier', gLe, { pos: [5.5, -4.6, -1.5] });
    var rI = new T.Group(); rI.position.set(11, -2.9, 0); gLe.add(rI);
    K.e(K.ressort(1, 8.3, 7, .2), 'ressort', rI, { aretes: false });
    K.mobile(gLe, [[0, .45, X, 0, 0], [.5, 1, 0, 2, 12]]);
    /* cadran gradué (consigne) : visible par le trou du couvercle ; came et axe derrière */
    var gCd = K.piece('cadran');
    K.e(K.cyl(4.4, .5, 'z', 40), 'blanc', gCd, { pos: [11, 7, 3.6] });
    var cv = document.createElement('canvas'); cv.width = cv.height = 256; var cx = cv.getContext('2d');
    cx.fillStyle = '#f4f4f1'; cx.fillRect(0, 0, 256, 256); cx.translate(128, 128);
    for (i = 0; i <= 27; i++) {   // graduations sans chiffres (plage à valider sur l'appareil)
      var an = (-225 + i * 10) * Math.PI / 180, gr = i % 3 === 0;
      cx.strokeStyle = '#1c2026'; cx.lineWidth = gr ? 5 : 2.5; cx.beginPath();
      cx.moveTo(Math.cos(an) * (gr ? 86 : 98), Math.sin(an) * (gr ? 86 : 98)); cx.lineTo(Math.cos(an) * 118, Math.sin(an) * 118); cx.stroke();
    }
    cx.strokeStyle = '#d0342a'; cx.lineWidth = 9; cx.beginPath(); cx.moveTo(0, -70); cx.lineTo(0, -120); cx.stroke();   // trait rouge : le réglage
    var tx = new T.CanvasTexture(cv); tx.encoding = T.sRGBEncoding; tx.anisotropy = 4; K.libres.push(tx);
    var mCd = K.matiere(new T.MeshStandardMaterial({ map: tx, roughness: .5 }), false);
    var face = new T.Mesh(new T.CircleGeometry(4.3, 48), mCd); face.position.set(11, 7, 3.87); gCd.add(face);
    K.e(K.cyl(1.5, 1.5, 'z', 10), 'noir', gCd, { pos: [11, 7, 4.6] });
    K.e(K.cyl(.5, 6, 'z', 10), 'tige', gCd, { pos: [11, 7, .6] });
    K.e(K.cyl(1.7, 1.2, 'z', 20), 'acier', gCd, { pos: [11, 7.1, 0] });
    K.mobile(gCd, [[0, .45, X, 0, 0], [.5, 1, 0, 4, 18]]);
    /* différentiel : petite molette */
    var gDi = K.piece('differentiel');
    K.e(K.cyl(1.7, .9, 'z', 12), 'laiton', gDi, { pos: [18.5, 7.5, 1.6] });
    K.e(K.cyl(.4, 5.4, 'z', 8), 'tige', gDi, { pos: [18.5, 7.5, -1.4] });
    K.e(K.boite(.4, 1.3, .2), 'rouge', gDi, { pos: [18.5, 8.3, 2.12], aretes: false });
    K.mobile(gDi, [[0, .45, X, 0, 0], [.5, 1, 2, 7, 15]]);
    /* contact à rupture brusque : lame mobile (pivot à droite), contact fixe dessous */
    var gCt = K.piece('contact'), bI = new T.Group(); bI.position.set(28.5, 2.3, 0); gCt.add(bI);
    K.e(K.boite(8, .3, 1.6), 'cuivre', bI, { pos: [-4, 0, 0] });
    K.e(K.cyl(.55, .4, 'y', 14), 'inox', bI, { pos: [-7.4, -.35, 0], aretes: false });
    K.e(K.cyl(.55, .4, 'y', 14), 'inox', gCt, { pos: [21.1, 1.55, 0], aretes: false });
    K.e(K.boite(1.3, .3, 3), 'cuivre', gCt, { pos: [21.1, 1.2, -.8] });
    K.e(K.boite(1, 2, 1.6), 'cuivre', gCt, { pos: [29, 1.6, 0] });
    K.e(K.boite(10.5, 1, 1.4), 'noir', gCt, { pos: [25, 1.1, -3.6] });
    K.mobile(gCt, [[0, .45, X, 0, 0], [.5, 1, 7, 5, 9]]);
    /* bornes + conducteurs internes (derrière le levier) */
    var gBn = K.piece('bornes');
    K.e(K.boite(9, 4, 3), 'noir', gBn, { pos: [26, -8.5, -2.6] });
    K.vis(gBn, 24, -8.3, -.8); K.vis(gBn, 28, -8.3, -.8);
    K.e(K.tube([[24, -7.2, -1.2], [24, -5, -3.3], [21.3, -3, -3.5], [21.1, .4, -3.2], [21.1, 1.1, -2]], .25, 40, 8), 'cuivre', gBn, { aretes: false });
    K.e(K.tube([[28, -7.2, -1.2], [29, -4, -2.4], [29, .8, -.6]], .25, 24, 8), 'cuivre', gBn, { aretes: false });
    K.mobile(gBn, [[0, .45, X, 0, 0], [.5, 1, 7, -5, 4]]);
    /* fils : arrivée de l'alimentation, départ vers le brûleur */
    var gFi = K.piece('fils');
    var fil1 = K.fil(gFi, [[24, -9.2, -.4], [24.6, -12, 0], [25.5, -14.5, 0], [25.5, -20, 0], [25.5, -26, 0], [27.5, -28, 0], [36, -28, 0], [47, -28, 0]], .42);
    var fil2 = K.fil(gFi, [[28, -9.2, -.4], [27.4, -12, 0], [26.5, -14.5, 0], [26.5, -19.5, 0], [28.5, -21.5, 0], [36.2, -21.5, 0]], .42);
    K.mobile(gFi, [[0, .45, X, 0, 0], [.5, 1, 0, -6, 0]]);
    /* brûleur en schéma (voyant orange = en marche) */
    var gBr = K.piece('bruleur');
    K.e(K.boite(11, 8, 6), 'gris', gBr, { pos: [41.5, -21.5, 0] });
    K.e(K.cyl(2.1, 4.5, 'x', 20), 'acier', gBr, { pos: [49.2, -21.5, 0] });
    var voyant = K.voyant(gBr, 1.8, [42.5, -21.5, 3.06], '#2a2e33');
    K.mobile(gBr, [[0, .45, X, 0, 0], [.5, 1, 4, -6, 0]]);
    /* couvercle (enlevé en coupe et en vue éclatée) : le cadran se voit par le trou */
    var gCo = K.piece('couvercle');
    K.capot(gCo, 3, 31, -13, 13, 'gris', [11, 7, 4.9]);
    K.amovibles.push(gCo); K.mobile(gCo, [[0, .45, X, 0, 0], [.5, 1, 0, 30, 6]]);
    K.ancre(gCh, -19, 16, 0); K.ancre(gP, -13, 1.6, 0); K.ancre(gCa, -1, 0, 0); K.ancre(gBo, 17, 12.7, 0); K.ancre(gFi, 25.5, -24, 0); K.ancre(gCo, 26, 10, 5);
    K.cadres.tout = [-35, -30, -11, 52, 18, 11]; K.cadres.meca = [1, -15, -5, 33, 15, 5]; K.cadres.puits = [-35, -17, -11, 12, 17, 11];
    return K.fin({ souffletIn: sI, levierIn: lI, ressortIn: rI, lameIn: bI, fil1: fil1, fil2: fil2, voyant: voyant, HS: 5, HR: 8.3 });
  }

  /* ====================================================================
     8. RELAIS DE COMMUTATION (de type R832) — transformateur 120 V → 24 V, bobine,
        armature et contact dans un boîtier ; thermostat et circulateur en schéma.
     ==================================================================== */
  function relais(E) {
    var K = elec(outils(E, 34)), T = K.T;
    var gBo = K.piece('boitier');
    K.bac(gBo, -15, 15, -13, 13, 'peint');
    K.mobile(gBo, []);
    /* transformateur : noyau de tôles + deux enroulements (primaire à gauche, secondaire à droite) */
    var gTr = K.piece('transfo');
    K.e(K.boite(9.4, 8, 3.6), 'gris', gTr, { pos: [-8.9, 5.5, -1.2] });
    K.e(K.boite(2.7, 5, 6), 'cuivre', gTr, { pos: [-10.6, 5.5, -1.2] });
    K.e(K.boite(2.7, 5, 6), 'cuivre', gTr, { pos: [-7.2, 5.5, -1.2] });
    K.e(K.boite(.5, 5.4, 6.3), 'joint', gTr, { pos: [-8.9, 5.5, -1.2] });
    K.mobile(gTr, [[.1, .9, -7, 3, 12]]);
    /* bobine sur sa culasse */
    var gBb = K.piece('bobine');
    K.e(K.cyl(2.6, 6, 'y', 28), 'cuivre', gBb, { pos: [3, 1.5, 0] });
    K.e(K.cyl(3, .4, 'y', 28), 'noir', gBb, { pos: [3, -1.7, 0] }); K.e(K.cyl(3, .4, 'y', 28), 'noir', gBb, { pos: [3, 4.7, 0] });
    K.e(K.cyl(1, 8, 'y', 16), 'acier', gBb, { pos: [3, 1.9, 0] });
    K.e(K.boite(.6, 8.6, 4), 'galva', gBb, { pos: [-1, 1.9, 0] }); K.e(K.boite(7.4, .6, 4), 'galva', gBb, { pos: [2.4, -2.3, 0] });
    var mLu = K.matiere(new T.MeshBasicMaterial({ color: new T.Color('#19c56b').convertSRGBToLinear(), transparent: true, opacity: 0, depthWrite: false, toneMapped: false }), false);
    var lueur = new T.Mesh(K.cyl(3.5, 6.6, 'y', 28), mLu); lueur.position.set(3, 1.5, 0); lueur.renderOrder = 6; lueur.visible = false; lueur.raycast = function () {}; gBb.add(lueur);
    K.mobile(gBb, [[.1, .9, 0, -1, 12]]);
    /* armature (charnière à gauche, sur la culasse) + contact mobile + ressort de rappel */
    var gAr = K.piece('armature'), aI = new T.Group(); aI.position.set(-1, 6.5, 0); gAr.add(aI);
    K.e(K.boite(13.2, .5, 3.4), 'acier', aI, { pos: [5, 0, 0] });
    K.e(K.cyl(.6, .4, 'y', 14), 'inox', aI, { pos: [11, -.45, 0], aretes: false });
    K.e(K.cyl(.35, 4.2, 'z', 10), 'tige', gAr, { pos: [-1, 6.5, 0] });
    K.e(K.ressort(.55, 3.2, 5, .13), 'ressort', gAr, { pos: [-2.4, 3.2, 0], aretes: false });
    K.mobile(gAr, [[.1, .9, 0, 6, 18]]);
    /* contact fixe sur son support */
    var gCt = K.piece('contacts');
    K.e(K.cyl(.6, .4, 'y', 14), 'inox', gCt, { pos: [10, 5.65, 0], aretes: false });
    K.e(K.boite(1.5, 5.3, 2), 'cuivre', gCt, { pos: [10, 2.8, 0] });
    K.e(K.boite(3.4, 1, 4), 'noir', gCt, { pos: [10, -.3, 0] });
    K.mobile(gCt, [[.1, .9, 8, 0, 12]]);
    /* bornier : bornes T T (thermostat), bornes de ligne, bornes de charge */
    function bornes(id, xc, xs) {
      var g = K.piece(id); K.e(K.boite(8, 4.4, 3), 'noir', g, { pos: [xc, -9.5, -2.6] });
      xs.forEach(function (x) { K.vis(g, x, -9.5, -.8); }); return g;
    }
    var gBT = bornes('bornesT', -10.25, [-12, -8.5]), gBL = bornes('bornesLigne', .25, [-1.5, 2]), gBC = bornes('bornesCharge', 9.25, [7.5, 11]);
    /* câblage interne */
    var gCa = K.piece('cablage'), F = {};
    F.prim = [K.fil(gCa, [[-1.5, -8.5, -1], [-1.5, -5.5, -3.6], [-10, -4.4, -3.6], [-11.4, 0, -2.6], [-11.2, 3, -1.2]], .24),
      K.fil(gCa, [[2, -8.5, -1], [1.6, -6.4, -3.9], [-8.5, -5.6, -3.9], [-10.2, 0, -3], [-10, 3, -1.6]], .24)];
    F.bt = [K.fil(gCa, [[-7.4, 3, .6], [-7.6, -1, .6], [-11.6, -4.5, 0], [-12, -8.5, -.6]], .24),
      K.fil(gCa, [[-8.5, -8.5, -.6], [-8, -6, .4], [-3, -4.2, .8], [1, -3.6, 1], [2.2, -1.9, 1.6]], .24),
      K.fil(gCa, [[1.6, 4.9, -2.2], [-2.6, 9, -3.4], [-6.4, 10.4, -2.4], [-6.8, 8, -1.6]], .24)];
    F.charge = [K.fil(gCa, [[2.4, -8.5, -1], [6.4, -6.2, -3.7], [7.2, 2, -3.9], [4.5, 8, -3.2], [.6, 6.9, -1.8]], .24),
      K.fil(gCa, [[10.7, 0, .4], [11.2, -4, .6], [11, -8.5, -.6]], .24),
      K.fil(gCa, [[-1.1, -8.6, -.4], [1.5, -6.7, .9], [5.5, -6.5, .9], [7.5, -8.5, -.6]], .24)];
    /* thermostat en schéma + ses deux fils (24 V) */
    var gTh = K.piece('thermostat');
    K.e(K.boite(10, 7, 2.6), 'blanc', gTh, { pos: [-27, 10, 0] });
    K.e(K.cyl(1.7, .8, 'z', 20), 'gris', gTh, { pos: [-29, 10, 1.6] });
    var vTh = K.voyant(gTh, .9, [-24.3, 10, 1.36], '#39404a');
    var gFT = K.piece('filsT');
    F.bt.push(K.fil(gFT, [[-28, 6.6, 0], [-28, -2, 0], [-28, -13, 0], [-25.5, -17, 0], [-18, -17, 0], [-10.5, -17, 0], [-8.5, -15, .2], [-8.5, -10.6, -.4]], .34),
      K.fil(gFT, [[-26, 6.6, 0], [-26, -2, 0], [-26, -12, 0], [-24, -15.2, 0], [-18, -15.2, 0], [-13.6, -15.2, 0], [-12, -13.8, .2], [-12, -10.6, -.4]], .34));
    /* alimentation 120 V (deux fils qui arrivent du panneau) */
    var gAl = K.piece('alim');
    F.alim = [K.fil(gAl, [[-1.5, -26, 0], [-1.5, -20, 0], [-1.5, -14, 0], [-1.5, -10.6, -.4]], .42), K.fil(gAl, [[2, -26, 0], [2, -20, 0], [2, -14, 0], [2, -10.6, -.4]], .42)];
    /* circulateur en schéma (vu de face : le disque rayé tourne quand il est alimenté) + ses deux fils */
    var gCi = K.piece('circulateur'), rot = new T.Group(); rot.position.set(27, -20, 6.2); gCi.add(rot);
    K.e(K.cyl(1.5, 15, 'y', 16), 'cuivre', gCi, { pos: [27, -20, -1.6] });
    K.e(K.cyl(5.2, 3, 'z', 32), 'fonte', gCi, { pos: [27, -20, -1.6] });
    K.e(K.cyl(3.7, 6, 'z', 28), 'noir', gCi, { pos: [27, -20, 3] });
    K.e(K.boite(4.4, 2.6, 4), 'gris', gCi, { pos: [27, -15.3, 2.6] });
    K.e(K.cyl(2.6, .3, 'z', 28), 'blanc', rot, { aretes: false }); K.e(K.boite(4.6, .8, .12), 'rouge', rot, { pos: [0, 0, .2], aretes: false });
    var gFC = K.piece('filsCharge');
    F.charge.push(K.fil(gFC, [[11, -10.6, -.4], [11, -12.8, 0], [12.6, -14.4, 0], [19, -14.5, 1.5], [24.8, -14.6, 2.6]], .42),
      K.fil(gFC, [[7.5, -10.6, -.4], [7.5, -14.2, 0], [9.3, -15.9, 0], [19, -15.9, 1.5], [24.8, -15.9, 2.6]], .42));
    /* couvercle */
    var gCo = K.piece('couvercle');
    K.capot(gCo, -15, 15, -13, 13, 'gris');
    K.amovibles.push(gCo); K.mobile(gCo, [[.05, .95, 0, 30, 6]]);
    K.ancre(gBo, 14.7, 10, 0); K.ancre(gCa, -5, -5.5, -3.8); K.ancre(gFT, -28, -6, 0); K.ancre(gAl, -1.5, -22, 0); K.ancre(gFC, 19, -14.5, 1.5); K.ancre(gCo, 12, 11, 5);
    K.ancre(gBT, -10.25, -11.7, -1); K.ancre(gBL, .25, -11.7, -1); K.ancre(gBC, 9.25, -11.7, -1);
    K.cadres.tout = [-33, -28, -6, 33, 14.5, 8]; K.cadres.relais = [-17, -15, -5, 17, 15, 5];
    return K.fin({ armIn: aI, lueur: lueur, fils: F, vTh: vTh, rotor: rot });
  }

  var FABRIQUES = { circulateur: circulateur, vase: vase, soupape: soupape, purgeur: purgeur, vanne3: vanne3, clapet: clapet, aquastat: aquastat, relais: relais };
  C3.pieces = Object.freeze({ construire: function (E, id) { return FABRIQUES[id](E); }, IDS: Object.keys(FABRIQUES) });
})(Ventilation3D);
