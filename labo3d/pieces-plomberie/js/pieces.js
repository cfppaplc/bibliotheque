/* =====================================================================
   Ventilation3D.pieces — Pièces de plomberie 3D : trois pièces vues de près,
   modèles GÉNÉRIQUES (aucune marque) : réducteur de pression, dispositif
   antirefoulement à pression réduite, pompe à jet (puits de surface).
   Une seule pièce à l'écran à la fois : C3.pieces.construire(E, id).
   Repère : le plan de coupe est le plan Z = 0 (on garde Z ≤ 0, la caméra
   regarde depuis +Z). Chaque modèle est construit en MILLIMÈTRES dans un
   groupe S mis à l'échelle k, posé à la hauteur Y0 (plancher = 0).
   Corps coulés : une « peau » pleine (face de coupe en teinte unie) + une
   « doublure » (paroi intérieure du passage d'eau, vue du dedans).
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
      var m = new T.Mesh(new T.PlaneGeometry(w, h), K.matiere(new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, toneMapped: false }), false));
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
    H.trajet = trajet;
    H.fil = function (par, pts, r, coul, ray) { return K.fil(par, null, r, coul, trajet(pts, ray)); };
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
     Outils de plomberie (en millimètres) : matières crédibles (bronze coulé granuleux, laiton
     usiné, cuivre, inox, caoutchouc, fonte peinte), pièce coupée avec face de coupe en teinte
     unie (H.p) ou laissée entière (H.e), écrous hexagonaux, tuyaux, manomètre à aiguille,
     membrane souple, marquage estampé sur une surface ronde.
     ==================================================================== */
  var COS30 = Math.cos(Math.PI / 6);
  function plomb(E, Y0, k) {
    var K = elec(outils(E, Y0)), H = outilsMM(K), T = K.T, PI = K.PI, S = new T.Group(), MT = {};
    S.scale.setScalar(k); K.G.add(S); H.K = K; H.S = S; H.k = k;
    var BR = E.bruit(.9); K.libres.push(BR);
    /* [réglages de la matière, teinte unie de la face de coupe, vernis (MeshPhysicalMaterial)] */
    var DEF = {
      bronze: [{ color: 0xa5743a, roughness: .5, metalness: .9, bumpMap: BR, bumpScale: .016 }, 0xd9ac66],
      laiton: [{ color: 0xdcb45a, roughness: .2, metalness: 1, envMapIntensity: 1.3 }, 0xf0d488],
      cuivre: [{ color: 0xcc7c56, roughness: .26, metalness: 1, envMapIntensity: 1.25 }, 0xeeae8a],
      inox: [{ color: 0xdfe2e5, roughness: .22, metalness: 1 }, 0xd3d8dc],
      acier: [{ color: 0xb4b9be, roughness: .36, metalness: .85 }, 0xb7bdc3],
      galva: [{ color: 0xaab0b6, roughness: .45, metalness: .8 }, 0xc3c9ce],
      chrome: [{ color: 0xf0f2f4, roughness: .07, metalness: 1 }, 0xdfe3e7],
      caout: [{ color: 0x232021, roughness: .9 }, 0x45403f],
      vinyle: [{ color: 0x1f5fae, roughness: .55 }, 0x4f86c6],
      rougeV: [{ color: 0xb8322a, roughness: .45 }, 0xd9796f],
      ptfe: [{ color: 0xf1efe8, roughness: .5 }, 0xfaf8f2],
      abs: [{ color: 0x26282b, roughness: .55 }, 0x55595e],
      pe: [{ color: 0x1d1f22, roughness: .6 }, 0x4a4e53],
      plastGris: [{ color: 0x7d858c, roughness: .5 }, 0xa2a9af],
      plastBlanc: [{ color: 0xe9e7df, roughness: .45 }, 0xf6f4ee],
      noryl: [{ color: 0x2e3237, roughness: .5 }, 0x8d949b],
      fonte: [{ color: 0x2c6a50, roughness: .42, metalness: .2, clearcoat: .45, clearcoatRoughness: .4, bumpMap: BR, bumpScale: .02 }, 0x77818a, true],
      moteur: [{ color: 0x3b4046, roughness: .45, metalness: .3, clearcoat: .3, clearcoatRoughness: .5, bumpMap: BR, bumpScale: .008 }, 0xa3aab1, true],
      cuve: [{ color: 0x3f6f9e, roughness: .35, metalness: .25, clearcoat: .6, clearcoatRoughness: .25 }, 0xaab4bd, true],
      beton: [{ color: 0xb4b1a9, roughness: .92, bumpMap: BR, bumpScale: .03 }, 0xc9c6be],
      terre: [{ color: 0x5f4d3a, roughness: 1, bumpMap: BR, bumpScale: .04 }, 0x86725a],
      sable: [{ color: 0x9c8f78, roughness: 1, bumpMap: BR, bumpScale: .04 }, 0xc2b69f]
    };
    function creerMat(nom, coupe) {
      var d = DEF[nom], o = {}, q; for (q in d[0]) o[q] = d[0][q]; o.color = H.C(o.color);
      return K.matiere(d[2] ? new T.MeshPhysicalMaterial(o) : new T.MeshStandardMaterial(o), coupe);
    }
    H.mc = function (nom) {
      var m = MT[nom] || (MT[nom] = {});
      if (!m.c) { m.c = creerMat(nom, true); m.cap = K.matiere(new T.MeshBasicMaterial({ color: H.C(DEF[nom][1]), side: T.BackSide, toneMapped: false })); }
      return m;
    };
    H.me = function (nom) { var m = MT[nom] || (MT[nom] = {}); if (!m.e) m.e = creerMat(nom, false); return m.e; };
    /* pièce coupée par le plan de coupe (face de coupe en teinte unie) */
    H.p = function (geo, nom, par, o) {
      o = o || {}; var m = H.mc(nom), me = H.M(geo, m.c, par, o.pos, o.ar === undefined ? 40 : o.ar, true);
      if (o.cap !== false) { var cp = new T.Mesh(geo, m.cap); cp.raycast = function () {}; me.add(cp); }
      return me;
    };
    /* pièce laissée entière (mécanisme) */
    H.e = function (geo, nom, par, o) { o = o || {}; return H.M(geo, H.me(nom), par, o.pos, o.ar === undefined ? 40 : o.ar, false); };
    H.plat = function (g) { var n = g.toNonIndexed(); n.computeVertexNormals(); g.dispose(); return n; };
    /* prisme hexagonal (écrou, méplats) : les rayons donnés sont les demi-largeurs sur plats */
    H.hexa = function (pts, axe) { return H.plat(K.tour(pts.map(function (p) { return [p[0] / COS30, p[1]]; }), axe, 6)); };
    H.bois = function (x0, y0, x1, y1, r, prof, biseau) {   // profil extrudé à arêtes adoucies, centré sur Z
      var b = biseau || 0, g = new T.ExtrudeGeometry(H.rr(x0 + b, y0 + b, x1 - b, y1 - b, Math.max(.1, r - b)), { depth: prof - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 6 });
      g.translate(0, 0, -prof / 2 + b); return g;
    };
    var INT = { cuivre: 0xa8674a, laiton: 0xb8923f, bronze: 0x8f6a35, galva: 0x8d939a, pe: 0x2c2f33, abs: 0x34373b, fonte: 0x70777e };
    /* tuyau le long d'un trajet à coudes arrondis : paroi (coupée) + intérieur */
    H.tuyau = function (par, pts, ro, ri, nom, ray) {
      var tr = H.trajet(pts, ray || ro * 1.8), n = tr.seg * 2, me = H.p(new T.TubeGeometry(tr.courbe, n, ro, 12, false), nom, par, { ar: false });
      if (ri) K.doublure(new T.TubeGeometry(tr.courbe, n, ri, 10, false), INT[nom] || 0x808080, par);
      me.userData.courbe = tr.courbe; return me;
    };
    /* manomètre : cadran face à +Z, centre (x, y), raccord de laiton vers le bas */
    H.mano = function (par, x, y, R, max, pas) {
      var g = new T.Group(); g.position.set(x, y, 0); par.add(g);
      H.e(K.tour([[0, -R * .5], [R * .95, -R * .5], [R, -R * .44], [R, R * .3], [R * 1.07, R * .34], [R * 1.07, R * .5], [R * .95, R * .56], [R * .9, R * .44], [0, R * .44]], 'z', 44), 'inox', g);
      var t = H.toile(256, 256, function (c) {
        var v, a, n = Math.round(max / pas) * 5;
        c.fillStyle = '#f4f2ea'; c.fillRect(0, 0, 256, 256); c.strokeStyle = c.fillStyle = '#1d2126'; c.textAlign = 'center'; c.textBaseline = 'middle';
        for (v = 0; v <= n; v++) {
          a = (135 + 270 * v / n) * PI / 180; var g5 = v % 5 === 0, r0 = g5 ? 92 : 102;
          c.lineWidth = g5 ? 5 : 2.2; c.beginPath(); c.moveTo(128 + r0 * Math.cos(a), 128 + r0 * Math.sin(a)); c.lineTo(128 + 116 * Math.cos(a), 128 + 116 * Math.sin(a)); c.stroke();
          if (g5) { c.font = 'bold 25px ' + H.POLICE; c.fillText(String(Math.round(max * v / n)), 128 + 70 * Math.cos(a), 128 + 70 * Math.sin(a)); }
        }
        c.font = 'bold 19px ' + H.POLICE; c.fillText('lb/po²', 128, 196);
      });
      var f = new T.Mesh(new T.CircleGeometry(R * .9, 40), H.mat({ map: t, roughness: .5 })); f.position.z = R * .445; f.raycast = function () {}; g.add(f);
      var ai = new T.Group(); ai.position.z = R * .47; g.add(ai);
      var mA = K.matiere(new T.MeshBasicMaterial({ color: 0x15171a }), false), ag = new T.Mesh(new T.BoxGeometry(R * .055, R * .98, R * .02), mA); ag.position.y = R * .29; ag.raycast = function () {}; ai.add(ag);
      var hb = new T.Mesh(K.cyl(R * .09, R * .05, 'z', 16), mA); hb.raycast = function () {}; ai.add(hb);
      H.e(K.cyl(R * .13, R * .7, 'y', 14), 'laiton', g, { pos: [0, -R * 1.3, 0], ar: false });
      H.e(H.hexa([[0, -R * 1.22], [R * .22, -R * 1.22], [R * .22, -R * 1.02], [0, -R * 1.02]], 'y'), 'laiton', g);
      var o = { g: g, v: -1, set: function (v) { v = Math.max(0, Math.min(max, v)); if (Math.abs(v - o.v) < .05) return; o.v = v; ai.rotation.z = (135 - 270 * v / max) * PI / 180; } };
      o.set(0); return o;
    };
    /* membrane de caoutchouc (axe Y) : centre mobile de rayon Rp, bord serré entre Ri et Rc, épaisseur ep */
    H.membrane = function (par, Rp, Ri, Rc, ep, y) {
      var g = K.dyn(10, 36), m = new T.Mesh(g, H.mat({ color: H.C(0x201d1e), roughness: .85, side: T.DoubleSide }, true)), rm = (Rp + Ri) / 2;
      m.castShadow = m.receiveShadow = true; m.position.y = y || 0; par.add(m);
      m.userData.pose = function (d) {
        g.userData.maj([[0, d], [Rp, d], [rm, d * .5 - ep * .7], [Ri, 0], [Rc, 0], [Rc, ep], [Ri, ep], [rm, d * .5 + ep * .3], [Rp, d + ep], [0, d + ep]], true);
      };
      m.userData.pose(0); K.libres.push(g); return m;
    };
    H.marqueCyl = function (par, txt, R, y, h, arc, coul) {
      var w = R * arc, t = H.toile(512, Math.max(16, Math.round(512 * h / w)), function (c, W, Hh) { c.font = 'bold ' + Math.round(Hh * .78) + 'px ' + H.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = coul || '#3d2f15'; c.fillText(txt, W / 2, Hh * .54); });
      var m = new T.Mesh(new T.CylinderGeometry(R, R, h, 20, 1, true, -arc / 2, arc), K.matiere(new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, toneMapped: false }), false));
      m.position.y = y; m.raycast = function () {}; par.add(m); return m;
    };
    /* ---- corps CREUX : paroi d'épaisseur réelle, par révolution du profil extérieur (ext) et du profil intérieur (int),
       polylignes [[rayon, position]…] à position croissante. zones : [[a, b, [[angle0, angle1]…]]…] = tronçons où la paroi
       n'existe que sur certains secteurs (en degrés) : c'est ainsi qu'on ouvre un orifice vers un piquage. ---- */
    H.clip = function (pl, a, b) {
      var o = [], i, p, q;
      function at(x, p, q) { var u = (x - p[1]) / (q[1] - p[1]); return [p[0] + (q[0] - p[0]) * u, x]; }
      for (i = 0; i < pl.length; i++) {
        p = pl[i]; q = pl[i - 1];
        if (q && q[1] < a && p[1] > a) o.push(at(a, q, p));
        if (q && q[1] < b && p[1] > b) o.push(at(b, q, p));
        if (p[1] >= a && p[1] <= b) o.push(p);
      }
      return o;
    };
    H.tourPhi = function (pts, axe, d0, d1, seg) {
      var n = Math.max(2, Math.round((seg || 44) * (d1 - d0) / 360));
      return K.orienter(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(Math.max(0, p[0]), p[1]); }), n, d0 * PI / 180, (d1 - d0) * PI / 180), axe || 'y');
    };
    H.sauf = function (c, a) { return [[c + a, c + 360 - a]]; };
    H.al = function (d, r) { return Math.asin(Math.min(1, d / r)) * 180 / PI; };
    H.corps = function (ext, int, axe, nom, par, zones, o) {
      o = o || {}; zones = zones || [];
      var cuts = [Math.min(ext[0][1], int[0][1])], i, out = [];
      zones.forEach(function (z) { cuts.push(z[0], z[1]); }); cuts.push(Math.max(ext[ext.length - 1][1], int[int.length - 1][1]));
      for (i = 0; i < cuts.length - 1; i++) {
        var a = cuts[i], b = cuts[i + 1]; if (b - a < .005) continue;
        var e = H.clip(ext, a, b), n = H.clip(int, a, b), pts = n.slice(0, 1).concat(e, n.slice().reverse());
        (i % 2 ? zones[(i - 1) / 2][2] : [[0, 360]]).forEach(function (ph) {
          var g = H.tourPhi(pts, axe, ph[0], ph[1], o.seg); if (o.t) g.translate(o.t[0], o.t[1], o.t[2]);
          out.push(H.p(g, nom, par, { ar: false }));
        });
      }
      return out;
    };
    H.anc = function (g, x, y, z) { K.ancre(g, x * k, y * k, (z || 0) * k); };
    H.cadre = function (nom, a) { K.cadres[nom] = a.map(function (v) { return v * k; }); };
    return H;
  }

  /* ====================================================================
     1. RÉDUCTEUR DE PRESSION 3/4 po, bronze, à action directe. Tuyau le long de X (l'eau
        entre à gauche). L'eau entre dans la chambre du bas, monte par le siège, passe sous la
        membrane et redescend vers la sortie. Le clapet (disque de caoutchouc) est SOUS le siège :
        le ressort pousse la membrane et la tige vers le bas pour l'ouvrir ; la pression de sortie
        pousse sous la membrane pour le refermer.
     ==================================================================== */
  function reducteur(E) {
    var k = .3, H = plomb(E, 125 * k, k), K = H.K, T = K.T, S = H.S, IN = 0xc39a58;
    function P(id) { return K.piece(id, S); }

    /* ---------- corps de bronze coulé ---------- */
    var gC = P('corps'), aS = H.al(8, 24.5), aE = H.al(8, 13);
    /* corps central CREUX (axe Y) : chambre du bas, cloison du siège percée, chambre sous la membrane. Orifice d'entrée à gauche ;
       à droite, la paroi est ouverte en secteur : la sortie monte derrière la chambre du bas jusque sous la membrane. */
    H.corps([[21, -36], [26, -33], [30, -24], [30, 2], [33, 9], [40, 13], [46, 14], [46, 26]],
      [[15, -36], [15, -30.4], [13, -30.4], [13, 12], [7, 12], [7, 16], [32, 16], [38, 21], [38, 26]], 'y', 'bronze', gC,
      [[-8, 8, [[90 + aS, 270 - aE], [270 + aE, 450 - aS]]], [8, 15.99, [[90 + aS, 450 - aS]]]], { seg: 48 });
    [K.clos([[13, -8], [17.5, -8], [17.5, 12], [13, 12]]), K.clos([[7, 12], [17.5, 12], [17.5, 15.99], [7, 15.99]]),
      K.clos([[31.5, 8], [32.6, 8], [33, 9], [40, 13], [46, 14], [46, 15.99], [31.5, 15.99]])].forEach(function (q) {
      H.p(H.tourPhi(q, 'y', 90 - aS, 90 + aS, 48), 'bronze', gC, { ar: false });
    });
    [1, -1].forEach(function (s) {
      H.p(K.tour(K.clos([[9.5, -60]].concat(K.filet(15.5, -60, -47, 1.5, .9), [[19, -45], [21, -38], [21, -27], [9.5, -27]])), 'x', 40), 'bronze', gC, { ar: false }).scale.x = s;
      H.p(H.hexa(K.clos([[12, -45.5], [20.5, -45.5], [20.5, -37], [12, -37]]), 'x'), 'bronze', gC, { ar: 20 }).scale.x = s;
    });
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq);
    H.marqueCyl(gMq, '3/4 po', 30.25, -11, 10, .95); H.marqueCyl(gMq, 'EAU FROIDE', 30.25, -21.5, 5, 1.1);
    K.mobile(gC, []);

    var gSi = P('siege');
    H.p(K.tour(K.clos([[6.5, 9.5], [8, 9.5], [9.2, 11.9], [12.6, 11.9], [12.6, 16.1], [6.5, 16.1]]), 'y', 36), 'laiton', gSi);
    K.mobile(gSi, []);

    /* ---------- clapet : disque de caoutchouc dans son porte-disque (sous le siège) ---------- */
    var gCl = P('clapet'), cI = new T.Group(); gCl.add(cI);
    H.e(K.cyl(9.6, 3, 'y', 32), 'caout', cI, { pos: [0, 8, 0], ar: false });
    H.e(K.tour([[0, -25], [3, -25], [3, 1], [8, 2.5], [10.8, 3.5], [10.8, 7.6], [9.8, 7.6], [9.8, 6.4], [0, 6.4]], 'y', 32), 'laiton', cI);
    K.mobile(gCl, [[.08, .9, 0, -50, 0]]);

    /* ---------- tige et plateaux de la membrane ---------- */
    var gPl = P('plateaux'), pI = new T.Group(); gPl.add(pI);
    H.e(K.cyl(2.4, 30, 'y', 14), 'inox', pI, { pos: [0, 24.5, 0], ar: false });
    H.e(K.tour([[0, 23], [21, 23], [22, 23.8], [22, 26], [0, 26]], 'y', 36), 'laiton', pI);
    H.e(K.tour([[0, 28], [24, 28], [24, 29.6], [22, 31], [15.5, 31], [15.5, 33.5], [0, 33.5]], 'y', 36), 'laiton', pI);
    H.e(H.hexa([[0, 33.5], [4.6, 33.5], [4.6, 37.5], [0, 37.5]], 'y'), 'inox', pI);
    K.mobile(gPl, [[.08, .9, 0, 52, 0]]);

    var gMe = P('membrane'), memb = H.membrane(gMe, 24, 38, 46, 2, 26);
    K.mobile(gMe, [[.08, .9, 0, 28, 0]]);

    /* ---------- cloche du ressort, boulons ---------- */
    var gBe = P('cloche');
    H.p(K.tour(K.clos([[39, 28], [46, 28], [46, 35], [38, 37.5], [32, 46], [29.5, 56], [29, 90], [27, 97], [22, 101.5], [15, 103], [15, 113], [13.5, 114.5], [6, 114.5], [6, 100], [20, 98], [25, 93], [26, 56], [28.5, 47], [34, 40], [39, 35]]), 'y', 48), 'bronze', gBe);
    K.mobile(gBe, [[.08, .9, 0, 150, 0]]);
    var gBo = P('boulons'), j;
    for (j = 0; j < 6; j++) {
      var a = j * Math.PI / 3, bx = 42 * Math.cos(a), bz = 42 * Math.sin(a);
      H.p(H.hexa([[0, 35], [4.3, 35], [4.3, 38.8], [0, 38.8]], 'y'), 'acier', gBo, { pos: [bx, 0, bz], ar: 20 });
      H.p(K.cyl(2.6, 22, 'y', 10), 'acier', gBo, { pos: [bx, 24, bz], ar: false });
      H.p(H.hexa([[0, 9.6], [4.3, 9.6], [4.3, 13.2], [0, 13.2]], 'y'), 'acier', gBo, { pos: [bx, 0, bz], ar: 20 });
    }
    K.mobile(gBo, [[.08, .9, 0, 168, 0]]);

    /* ---------- gros ressort, vis de réglage et contre-écrou ---------- */
    var gRe = P('ressort'), res = K.e(K.ressort(19, 50, 6, 2.5), 'ressort', gRe, { aretes: false });
    K.mobile(gRe, [[.08, .9, 0, 88, 0]]);
    var gVi = P('vis'), vI = new T.Group(); gVi.add(vI);
    H.e(K.tour([[0, 0]].concat(K.filet(5, 1, 46, 1.5, .7), [[0, 46]]), 'y', 18), 'acier', vI, { ar: false });
    H.e(H.hexa([[0, 46], [7, 46], [7, 52], [0, 52]], 'y'), 'acier', vI, { ar: 20 });
    H.e(K.tour([[0, -4], [20.5, -4], [20.5, -1.5], [7, -1.5], [5, 0], [0, 0]], 'y', 32), 'acier', vI);
    H.e(H.hexa(K.clos([[5, 114.6], [9, 114.6], [9, 120.6], [5, 120.6]]), 'y'), 'acier', gVi, { ar: 20 });
    K.mobile(gVi, [[.08, .9, 0, 200, 0]]);

    /* ---------- bouchon du bas ---------- */
    var gBb = P('bouchon');
    H.p(K.tour([[0, -38.5], [19, -38.5], [19, -36], [15, -36], [15, -30.4], [0, -30.4]], 'y', 32), 'laiton', gBb);
    H.p(H.hexa([[0, -46], [13, -46], [13, -38.5], [0, -38.5]], 'y'), 'laiton', gBb, { ar: 20 });
    K.mobile(gBb, [[.08, .9, 0, -64, 0]]);

    /* ---------- crépine d'inox (dans l'entrée) ---------- */
    var gCr = P('crepine');
    var tC = H.toile(32, 32, function (c) { c.fillStyle = '#fff'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#000'; c.beginPath(); c.arc(16, 16, 9, 0, 7); c.fill(); });
    tC.wrapS = tC.wrapT = T.RepeatWrapping; tC.repeat.set(36, 16); tC.encoding = T.LinearEncoding;
    var mCr = H.mat({ color: H.C(0xdfe2e5), metalness: .9, roughness: .3, alphaMap: tC, alphaTest: .5, side: T.DoubleSide }, true);
    H.M(K.tour([[8.7, -58], [8.7, -21], [0, -21]], 'x', 28), mCr, gCr, null, false, true);
    H.p(K.tour(K.clos([[8.2, -60.1], [12, -60.1], [12, -59.2], [8.2, -58]]), 'x', 28), 'inox', gCr, { ar: false });
    K.mobile(gCr, [[.08, .9, -52, 0, 0]]);

    /* ---------- raccords union, tuyaux de cuivre, manomètres ---------- */
    var M = {};
    [['E', 1], ['S', -1]].forEach(function (c) {
      var s = c[1], gU = P('union' + c[0]), gT = P('tuyau' + c[0]), gM = P('mano' + c[0]);
      H.p(H.hexa(K.clos([[13.4, -70], [19.5, -70], [19.5, -48], [15.7, -48], [15.7, -59.6], [18, -59.6], [18, -66], [13.4, -66]]), 'x'), 'laiton', gU, { ar: 20 }).scale.x = s;
      H.p(K.tour(K.clos([[11.15, -86], [13.2, -86], [13.2, -67], [17.4, -65.5], [17.4, -60.2], [9.6, -60.2], [9.6, -72], [11.15, -72]]), 'x', 32), 'laiton', gU).scale.x = s;
      H.p(K.tour(K.clos([[9.95, -190], [11.1, -190], [11.1, -72.2], [9.95, -72.2]]), 'x', 32), 'cuivre', gT).scale.x = s;
      H.p(K.tour(K.clos([[11.15, -156], [13.6, -156], [13.6, -124], [11.15, -124]]), 'x', 28), 'laiton', gT).scale.x = s;
      H.p(K.tour([[0, 11.5], [8, 11.5], [8, 21], [9.5, 21], [9.5, 23], [0, 23]], 'y', 20), 'laiton', gT, { pos: [-140 * s, 0, 0] });
      M[c[0]] = H.mano(gM, -140 * s, 23 + 27 * 1.65, 27, 160, 40);
      K.mobile(gU, [[.08, .9, -78 * s, 0, 0]]); K.mobile(gT, [[.08, .9, -100 * s, 0, 0]]); K.mobile(gM, [[.08, .6, -100 * s, 0, 0], [.6, .95, 0, 34, 0]]);
      H.anc(gU, -59 * s, 19, 0); H.anc(gT, -176 * s, -11, 0); H.anc(gM, -140 * s, 95, 0);
    });

    H.anc(gC, 27, -27, 0); H.anc(gSi, 11, 14, 0); H.anc(gCl, -9, 5, 0); H.anc(gPl, 12, 30, 0); H.anc(gMe, -42, 27, 0); H.anc(gBe, 29, 75, 0);
    H.anc(gBo, 42, 38, 0); H.anc(gRe, -19, 60, 0); H.anc(gVi, 4, 138, 0); H.anc(gBb, 8, -44, 0); H.anc(gCr, -40, -8.7, 0);
    H.cadre('tout', [-200, -52, -46, 200, 150, 46]); H.cadre('valve', [-92, -50, -46, 92, 148, 46]);
    H.cadre('bas', [-64, -42, -32, 64, 44, 32]); H.cadre('haut', [-52, 6, -46, 52, 148, 46]); H.cadre('entree', [-150, -34, -30, 20, 40, 30]);
    return K.fin({ k: k, clapetIn: cI, plateauxIn: pI, memb: memb, ressort: res, visIn: vI, manoE: M.E, manoS: M.S });
  }

  /* ====================================================================
     2. DISPOSITIF ANTIREFOULEMENT À PRESSION RÉDUITE (DArPR) 3/4 po, bronze. Tuyau le long
        de X (l'eau potable entre à gauche). De gauche à droite : robinet d'arrêt, premier clapet
        de retenue, zone à pression réduite, second clapet, robinet d'arrêt. Sous la zone : la
        soupape de décharge (axe horizontal à y = YR). Sa membrane compare la pression d'entrée
        (à gauche, par un petit passage) à celle de la zone (à droite, avec le ressort qui ouvre).
        Décharge par le bec, garde d'air, entonnoir, avaloir de plancher.
     ==================================================================== */
  function dar(E) {
    var k = .22, H = plomb(E, 262 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, YR = -54;
    function P(id) { return K.piece(id, S); }
    function tx(pts, seg) { var g = K.tour(pts, 'x', seg || 40); g.translate(0, YR, 0); return g; }

    /* ---------- corps de bronze : passage principal, module de décharge, bec ---------- */
    var gC = P('corps'), B = 9.95;   // B : rayon intérieur du tuyau de cuivre, gardé d'un bout à l'autre
    /* passage principal CREUX : entrée, cloison percée du siège 1, zone, cloison percée du siège 2, sortie.
       Orifices du dessous : petit passage de détection (vers la membrane) et passage de la zone vers la soupape de décharge. */
    H.corps([[14.5, -72], [14.5, -63], [22, -60], [26, -52], [26, 52], [22, 60], [14.5, 63], [14.5, 72]],
      [[B, -72], [B, -62], [17, -58], [17, -44], [11, -44], [11, -40], [19, -40], [19, 14], [11, 14], [11, 18], [19, 18], [19, 56], [B, 62], [B, 72]], 'x', 'bronze', gC,
      [[-50.2, -45.8, H.sauf(90, H.al(2.2, 17))], [-1.7, 7.7, H.sauf(90, H.al(4.7, 19))]], { seg: 48 });
    [1, -1].forEach(function (s) {
      H.p(H.hexa(K.clos([[12, -72], [16.5, -72], [16.5, -63.5], [12, -63.5]]), 'x'), 'bronze', gC, { ar: 20 }).scale.x = s;
      var c = -13 - s * 29;
      H.p(K.tour(K.clos([[22, c - 5], [25, c - 5], [28.6, c - 4], [28.6, c + 4], [25, c + 5], [22, c + 5]]), 'x', 48), 'bronze', gC, { ar: false });
    });
    /* module de la soupape de décharge, CREUX (axe horizontal à y = YR) : orifice du dessus (zone), orifice du dessous (bec) */
    H.corps([[28, -29], [28, -24], [21, -22], [18, -12], [18, 36], [14, 40], [0, 40]],
      [[22, -29], [22, -26], [14, -23], [14, 12], [7, 12], [7, 16], [11.5, 16], [11.5, 36], [0, 36]], 'x', 'bronze', gC,
      [[-1.7, 7.7, H.sauf(270, H.al(4.7, 14))], [20.2, 31.8, H.sauf(90, H.al(5.8, 11.5))]], { t: [0, YR, 0] });
    H.p(K.tour(K.clos([[5.5, -38], [12, -38], [12, -21], [5.5, -21]]), 'y', 24).translate(3, 0, 0), 'bronze', gC, { ar: false });      // col : zone → soupape
    H.p(K.tour(K.clos([[2.5, -36], [6.5, -36], [6.5, -20], [2.5, -20]]), 'y', 16).translate(-48, 0, 0), 'bronze', gC, { ar: false }); // passage de détection
    H.p(K.tour(K.clos([[7.5, -90], [10.5, -90], [10.5, -86], [11.5, -84], [11.5, -68.5], [7.5, -68.5]]), 'y', 28).translate(26, 0, 0), 'bronze', gC);
    H.p(H.bois(-36, -9, 12, 9, 2, 6, 1), 'bronze', gC, { pos: [0, 0, 24], ar: false });                    // plaquette coulée pour le marquage
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq);
    H.marque(gMq, '3/4 po', -12, 3.6, 27.1, 34, 8, '#3d2f15'); H.marque(gMq, 'PRESSION RÉDUITE', -12, -4.2, 27.1, 42, 5, '#3d2f15');
    K.mobile(gC, []);

    /* ---------- couvercle de la soupape de décharge (côté pression d'entrée) et membrane ---------- */
    var gCv = P('couvercle');
    H.corps([[0, -56], [12, -56], [22, -50], [22, -38], [28, -36], [28, -31]], [[0, -52.5], [10, -52.5], [18, -46], [18, -31]], 'x', 'bronze', gCv,
      [[-50, -46, H.sauf(270, H.al(2, 15))]], { t: [0, YR, 0] });
    var j, a;
    for (j = 0; j < 6; j++) {
      a = j * PI / 3 + PI / 6;
      H.p(H.hexa([[0, -40], [3.4, -40], [3.4, -36.5], [0, -36.5]], 'x'), 'acier', gCv, { pos: [0, YR + 24.6 * Math.cos(a), 24.6 * Math.sin(a)], ar: 20 });
    }
    K.mobile(gCv, [[.08, .9, -52, 0, 0]]);
    var gMe = P('membrane'), gMeI = new T.Group(); gMeI.position.set(-31, YR, 0); gMeI.rotation.z = -PI / 2; gMe.add(gMeI);
    var memb = H.membrane(gMeI, 15, 22, 27, 2, 0);
    K.mobile(gMe, [[.08, .9, -27, 0, 0]]);

    /* ---------- soupape de décharge : plateaux, tige, disque, ressort (qui ouvre), siège ---------- */
    var gSo = P('soupape'), rI = new T.Group(); gSo.add(rI);
    H.e(tx([[0, -34.5], [14, -34.5], [15, -33.5], [15, -31], [0, -31]], 28), 'laiton', rI);
    H.e(tx([[0, -29], [16, -29], [16, -27.5], [6, -27], [4, -25], [0, -25]], 28), 'laiton', rI);
    H.e(K.cyl(2.2, 38, 'x', 12), 'inox', rI, { pos: [-10, YR, 0], ar: false });
    H.e(tx([[0, 4.5], [4, 4.5], [9.8, 6.4], [9.8, 8.7], [5, 8.7], [5, 10.6], [0, 10.6]], 28), 'laiton', rI);
    H.e(tx(K.clos([[5.2, 8.7], [9, 8.7], [9, 10.6], [5.2, 10.6]]), 28), 'caout', rI, { ar: false });
    var resR = K.e(K.orienter(K.ressort(11.6, 36.5, 6, 1.25), 'x'), 'ressort', gSo, { aretes: false, pos: [-25, YR, 0] });
    H.p(tx(K.clos([[5.8, 10.5], [7.4, 10.5], [8.4, 12], [9.6, 12], [9.6, 16], [5.8, 16]]), 28), 'laiton', gSo);
    K.mobile(gSo, [[.08, .9, 0, 0, 118]]);

    /* ---------- deux clapets de retenue à ressort (siège, disque de caoutchouc, guide) ---------- */
    var CL = {};
    [[1, -40], [2, 18]].forEach(function (c) {
      var x0 = c[1], g = P('clapet' + c[0]), cI = new T.Group(); g.add(cI);
      H.p(K.tour(K.clos([[9, x0 - 5], [13, x0 - 5], [13, x0 + 1], [10.6, x0 + 1], [10.6, x0 + 2.5], [9, x0 + 2.5]]), 'x', 32), 'laiton', g);
      H.p(K.tour(K.clos([[2.7, x0 + 29], [5.5, x0 + 29], [5.5, x0 + 34], [2.7, x0 + 34]]), 'x', 16), 'laiton', g);
      [50, 170, 290].forEach(function (d) {
        var gr = new T.Group(); gr.rotation.x = d * PI / 180; gr.position.x = x0 + 31.5; g.add(gr);
        H.p(K.boite(3, 13.6, 2.6), 'laiton', gr, { pos: [0, 12.2, 0] });
      });
      H.e(K.tour(K.clos([[8.6, x0 + 2.5], [12.6, x0 + 2.5], [12.6, x0 + 5], [8.6, x0 + 5]]), 'x', 32), 'caout', cI, { ar: false });   // joint de caoutchouc sur le pourtour seulement
      H.e(K.tour([[0, x0 + .4], [4, x0 + .8], [8.4, x0 + 2.6], [8.4, x0 + 5], [13.6, x0 + 5], [13.6, x0 + 6.5], [6, x0 + 9], [2.4, x0 + 10], [2.4, x0 + 38], [0, x0 + 38]], 'x', 28), 'laiton', cI);
      var rs = K.e(K.orienter(K.ressort(7.6, 22, 5, 1), 'x'), 'ressort', g, { aretes: false, pos: [x0 + 7, 0, 0] });
      CL[c[0]] = { g: cI, r: rs, x0: x0 };
      K.mobile(g, [[.08, .9, 0, c[0] === 1 ? 14 : 30, 118]]);
      H.anc(g, x0 + 4, 13, 0);
    });

    /* ---------- robinets d'arrêt à tournant sphérique, tuyaux de cuivre ---------- */
    var arc = [], n;
    for (n = 0; n <= 12; n++) { a = (41.6 + 96.8 * n / 12) * PI / 180; arc.push([15 * Math.sin(a), -15 * Math.cos(a)]); }
    [['E', -1], ['S', 1]].forEach(function (c) {
      var s = c[1], x0 = 100 * s, g = P('robinet' + c[0]), gT = P('tuyau' + c[0]), gi = new T.Group(); gi.position.x = x0; g.add(gi);
      H.corps([[15, -28], [15, -21], [19, -18], [23, -9], [23, 9], [19, 18], [15, 21], [15, 28]], [[B, -28], [B, -15.5], [15.8, -15.5], [15.8, 15.5], [B, 15.5], [B, 28]], 'x', 'bronze', gi);
      [1, -1].forEach(function (q) { H.p(H.hexa(K.clos([[12, -28], [16.5, -28], [16.5, -21], [12, -21]]), 'x'), 'bronze', gi, { ar: 20 }).scale.x = q; });
      H.p(K.tour(K.clos([[B, arc[0][1]]].concat(arc, [[B, arc[12][1]]])), 'x', 32), 'chrome', gi, { ar: false });                // boule percée, alignée (robinet ouvert)
      [1, -1].forEach(function (q) { H.p(K.tour(K.clos([[B, -15.4], [14, -15.4], [14, -12], [12.2, -9.2], [B, -11.4]]), 'x', 24), 'ptfe', gi, { ar: false }).scale.x = q; });
      H.p(K.tour(K.clos([[5, 20], [9, 20], [9, 25], [5, 25]]), 'z', 20), 'bronze', gi);
      H.p(H.hexa([[0, 25], [7, 25], [7, 30], [0, 30]], 'z'), 'laiton', gi, { ar: 20 });
      H.p(K.cyl(3.6, 22, 'z', 12), 'laiton', gi, { pos: [0, 0, 23], ar: false });
      var gP = new T.Group(); gi.add(gP); K.amovibles.push(gP);                               // poignée : devant le plan de coupe
      H.e(H.bois(-9, -7, 78, 7, 4, 3, .8), 'acier', gP, { pos: [0, 0, 33.5] }).scale.x = s;
      H.e(H.bois(26, -9, 82, 9, 5, 7, 2), 'vinyle', gP, { pos: [0, 0, 33.5] }).scale.x = s;
      H.e(H.hexa([[0, 35], [5, 35], [5, 39], [0, 39]], 'z'), 'acier', gP, { ar: 20 });
      H.p(K.tour(K.clos([[9.95, 128], [11.1, 128], [11.1, 212], [9.95, 212]]), 'x', 32), 'cuivre', gT).scale.x = s;
      H.p(K.tour(K.clos([[11.15, 128], [14, 128], [14, 146], [11.15, 146]]), 'x', 28), 'laiton', gT, { ar: false }).scale.x = s;
      H.p(H.hexa(K.clos([[11.2, 128], [16.5, 128], [16.5, 136], [11.2, 136]]), 'x'), 'laiton', gT, { ar: 20 }).scale.x = s;
      K.mobile(g, [[.08, .9, 52 * s, 0, 0]]); K.mobile(gT, [[.08, .9, 84 * s, 0, 0]]);
      H.anc(g, x0, -20, 0); H.anc(gT, 190 * s, -11, 0);
    });

    /* ---------- 4 robinets d'essai numérotés ; 3 manomètres d'essai (entrée, zone, sortie) ---------- */
    var MA = {};
    [[1, -122, 15, 'robinetE', null], [2, -57, 26, null, 'E'], [3, -12, 26, null, 'Z'], [4, 38, 26, null, 'S']].forEach(function (c) {
      var x = c[1], y = c[2], g = P('essai' + c[0]);
      H.e(H.hexa([[0, y - 1], [5.5, y - 1], [5.5, y + 5], [0, y + 5]], 'y'), 'laiton', g, { pos: [x, 0, 0], ar: 20 });
      H.e(K.tour([[0, y + 5], [3.8, y + 5], [3.8, y + 7], [6.6, y + 9], [6.6, y + 16], [3.8, y + 18], [3.8, y + 25], [2.4, y + 25], [2.4, y + 19], [0, y + 19]], 'y', 20), 'laiton', g, { pos: [x, 0, 0] });
      H.e(K.cyl(3, 1.6, 'z', 14), 'acier', g, { pos: [x, y + 12.5, 6.8], ar: false }); K.e(K.boite(4.6, .9, .5), 'noirMat', g, { pos: [x, y + 12.5, 7.7], aretes: false });
      H.e(K.cyl(6.2, 1, 'z', 24), 'inox', g, { pos: [x + 12.6, y + 12.5, .5], ar: false });
      H.marque(g, String(c[0]), x + 12.6, y + 12.7, 1.15, 9.5, 9.5, '#15181c');
      K.mobile(g, c[3] ? [[.08, .9, -52, 0, 0], [.5, .95, 0, 22, 0]] : [[.08, .9, 0, 34, 0]]);
      H.anc(g, x, y + 12, 6);
      if (c[4]) {
        var gm = P('mano' + c[4]); MA[c[4]] = H.mano(gm, x, y + 25 + 15 * 1.65, 15, 100, 25);
        K.mobile(gm, [[.08, .9, 0, 72, 0]]); H.anc(gm, x, y + 64, 0);
      }
    });

    /* ---------- garde d'air : entonnoir sous le bec, tuyau vers l'avaloir de plancher ---------- */
    var gEn = P('entonnoir');
    H.p(K.tour(K.clos([[11, -236], [13, -236], [13, -166], [30, -128], [30, -120], [28, -120], [28, -127.5], [11, -165]]), 'y', 36), 'abs', gEn, { pos: [26, 0, 0] });
    [1, -1].forEach(function (q) {
      var gr = new T.Group(); gr.position.set(26, -80, 12 * q); gr.rotation.x = -q * Math.atan(17 / 44); gEn.add(gr);
      H.p(K.boite(7, 48, 1.4), 'inox', gr, { pos: [0, -23, 0] });
    });
    H.p(K.tour(K.clos([[11.6, -84], [13.4, -84], [13.4, -76], [11.6, -76]]), 'y', 24), 'inox', gEn, { pos: [26, 0, 0], ar: false });
    K.mobile(gEn, []);
    var gAv = P('avaloir');
    H.e(K.tour([[0, -262], [48, -262], [48, -259], [44, -257], [0, -256.6]], 'y', 40), 'inox', gAv, { pos: [26, 0, 0] });
    for (j = 0; j < 10; j++) { var sl = K.e(K.boite(20, .5, 3.4), 'noirMat', gAv, { aretes: false, ombre: false }); a = j * PI / 5; sl.position.set(26 + 27 * Math.cos(a), -256.7, -27 * Math.sin(a)); sl.rotation.y = a; }
    K.mobile(gAv, []);

    /* ---------- étiquette d'identification accrochée au tuyau de sortie (fiche : les autres types de dispositifs) ---------- */
    var gTy = P('autres');
    H.e(H.bois(151, -53, 197, -23, 3, 1.2, 0), 'inox', gTy); K.e(K.tore(7, .7, 'z', 24), 'acier', gTy, { pos: [174, -18.4, 0], aretes: false });
    H.marque(gTy, 'PRESSION RÉDUITE', 174, -34, .75, 40, 5.4, '#1d2126'); H.marque(gTy, 'ESSAI ANNUEL', 174, -44, .75, 30, 4.6, '#1d2126');
    K.mobile(gTy, [[.08, .9, 84, 0, 0]]); H.anc(gTy, 190, -50, 0);

    H.anc(gC, 46, -18, 0); H.anc(gCv, -50, YR - 16, 0); H.anc(gMe, -30, YR + 27, 0); H.anc(gSo, -6, YR - 12, 0); H.anc(gEn, 44, -140, 0); H.anc(gAv, 66, -258, 0);
    H.cadre('tout', [-215, -262, -50, 215, 100, 50]); H.cadre('dar', [-140, -100, -40, 140, 96, 40]); H.cadre('corps', [-78, -96, -34, 78, 40, 34]);
    H.cadre('clapets', [-70, -30, -30, 70, 34, 30]); H.cadre('decharge', [-84, -178, -34, 84, 84, 34]); H.cadre('essais', [-140, -34, -34, 110, 98, 34]);
    return K.fin({ k: k, YR: YR, clapets: CL, soupapeIn: rI, ressortR: resR, memb: memb, manos: MA });
  }

  /* ====================================================================
     3. POMPE À JET pour puits de surface (peu profond), fonte peinte. Axe de la pompe = X, à la
        hauteur YA ; plancher (dessus de la dalle) à y = 0. De gauche à droite sur l'axe : buse,
        chambre d'aspiration, venturi, œil de la roue ; moteur à droite. L'eau sous pression du
        corps retourne à la buse par le canal du dessus. Aspiration par le dessous du nez, tuyau
        vers le puits (clapet de pied et crépine). Refoulement sur le dessus : croix avec bouchon
        d'amorçage, tuyau vers le réservoir à vessie, puis vers le robinet de la maison.
     ==================================================================== */
  function pompejet(E) {
    var k = .06, H = plomb(E, 720 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, YA = 210, IN = 0x8b9197, j, a;
    function P(id) { return K.piece(id, S); }
    function tx(pts, seg, dy) { var g = K.tour(pts, 'x', seg || 44); g.translate(0, YA + (dy || 0), 0); return g; }
    function ty(pts, x, seg) { var g = K.tour(pts, 'y', seg || 32); g.translate(x, 0, 0); return g; }

    /* ---------- corps de pompe et nez de l'éjecteur (fonte peinte) ---------- */
    var gC = P('corps'), aC = H.al(8, 50);
    /* corps et nez d'une seule pièce CREUSE : chambre derrière la buse, chambre d'aspiration, logement du venturi, corps de la roue.
       Orifices : passage du canal (dessus du nez), aspiration (dessous), canal de retour (paroi avant), refoulement (dessus). */
    H.corps([[12, -236], [26, -236], [34, -228], [36, -200], [36, -66], [90, -66], [100, -56], [100, 28], [110, 30], [110, 42]],
      [[12, -228], [14, -228], [14, -206], [11, -206], [11, -196], [24, -190], [24, -58], [92, -58], [92, 42]], 'x', 'fonte', gC,
      [[-222.5, -211.5, H.sauf(270, H.al(5.5, 14))], [-188, -168, H.sauf(90, H.al(13, 24))], [-65.99, -58.01, H.sauf(270, aC)], [-2, 22, H.sauf(270, H.al(12, 92))]], { t: [0, YA, 0], seg: 48 });
    [K.clos([[24, -65.99], [41, -65.99], [41, -58.01], [24, -58.01]]), K.clos([[59, -65.99], [90, -65.99], [98, -58.01], [59, -58.01]])].forEach(function (q) {
      H.p(H.tourPhi(q, 'x', 270 - aC, 270 + aC, 48).translate(0, YA, 0), 'fonte', gC, { ar: false });
    });
    H.corps([[0, -232], [12, -232], [15, -228], [15, -58.5]], [[0, -226], [8.5, -226], [8.5, -58.5]], 'x', 'fonte', gC, [[-222, -212, H.sauf(90, H.al(5, 8.5))]], { t: [0, YA + 50, 0], seg: 24 });   // canal de retour
    H.p(ty(K.clos([[7, YA + 16], [10, YA + 16], [10, YA + 40], [7, YA + 40]]), -217, 20), 'fonte', gC, { ar: false });
    H.p(ty(K.clos([[17, YA - 70], [24, YA - 70], [27, YA - 66], [27, YA - 28], [17, YA - 28]]), -178), 'fonte', gC);
    H.p(ty(K.clos([[14, YA + 95], [24, YA + 95], [24, YA + 124], [14, YA + 124]]), 10), 'fonte', gC);
    H.p(K.boite(84, YA - 96 - 6, 96), 'fonte', gC, { pos: [-12, (YA - 96 + 10) / 2, 0] });
    for (j = 0; j < 8; j++) { a = (22.5 + 45 * j) * PI / 180; H.p(H.hexa([[0, 20], [6, 20], [6, 30], [0, 30]], 'x'), 'acier', gC, { pos: [0, YA + 104 * Math.cos(a), 104 * Math.sin(a)], ar: 20 }); }
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq);
    H.marque(gMq, 'POMPE À JET', -150, YA + 4, 36.6, 120, 15, '#dfe8f0'); H.marque(gMq, 'PUITS DE SURFACE', -150, YA - 12, 35.4, 110, 10, '#dfe8f0');
    K.mobile(gC, [[.08, .9, -330, 0, 0]]);

    /* ---------- buse (laiton) et bouchon de nettoyage du nez ---------- */
    var gBu = P('buse');
    H.p(tx(K.clos([[7, -208], [11, -208], [11, -196], [14, -196], [14, -191], [5, -176], [2.6, -176], [7, -194]]), 28), 'laiton', gBu);
    H.p(tx([[0, -240], [16, -240], [16, -236], [11.8, -236], [11.8, -228.5], [0, -228.5]], 24), 'laiton', gBu); H.p(H.hexa([[0, -250], [11, -250], [11, -240], [0, -240]], 'x').translate(0, YA, 0), 'laiton', gBu, { ar: 20 });
    K.mobile(gBu, [[.08, .9, -430, 0, 0]]);

    /* ---------- diffuseur et venturi (une seule pièce moulée) ---------- */
    var gDi = P('diffuseur');
    H.p(tx(K.clos([[13, -168], [17, -168], [22, -163], [22, -26], [84, -26], [84, -18], [21, -18], [20, -30], [6.5, -132], [6.5, -150]]), 48), 'noryl', gDi);
    H.p(K.tore(22.6, 1.6, 'x', 28).translate(-158, YA, 0), 'caout', gDi, { ar: false });
    for (j = 0; j < 8; j++) {
      var gv = new T.Group(); gv.position.set(-2, YA, 0); gv.rotation.x = (22.5 + 45 * j) * PI / 180; gDi.add(gv);
      var vn = H.p(K.boite(32, 15, 4), 'noryl', gv, { pos: [0, 77, 0] }); vn.rotation.x = .9;
    }
    K.mobile(gDi, [[.08, .9, -100, 0, 0]]);

    /* ---------- roue (impulseur fermé, laiton) sur l'arbre ---------- */
    var gRo = P('roue'), rI = new T.Group(); rI.position.y = YA; gRo.add(rI);
    H.p(K.tour([[0, -10], [9, -9], [12, 2], [20, 8], [64, 9], [64, 12], [14, 12], [14, 22], [0, 22]], 'x', 44), 'laiton', rI);
    H.p(K.tour(K.clos([[22, -14], [26, -14], [64, -4], [64, -1.5], [26, -11], [22, -11]]), 'x', 44), 'laiton', rI);
    for (j = 0; j < 6; j++) {
      var ga = new T.Group(); ga.rotation.x = j * PI / 3 + .3; rI.add(ga);
      var au = H.p(K.boite(15, 40, 3), 'laiton', ga, { pos: [2.5, 42, 0], ar: false }); au.rotation.x = .55;
    }
    H.p(K.cyl(8, 60, 'x', 16), 'acier', rI, { pos: [46, 0, 0], ar: false });
    K.mobile(gRo, [[.08, .9, -40, 0, 0]]);

    /* ---------- flasque et joint mécanique, moteur, socle ---------- */
    var gPl = P('plaque');
    H.p(tx(K.clos([[10, 42], [110, 42], [110, 50], [74, 53], [74, 72], [10, 72]]), 44), 'fonte', gPl);
    H.p(tx(K.clos([[8.3, 28], [18, 28], [18, 42], [8.3, 42]]), 24), 'caout', gPl, { ar: false });
    K.mobile(gPl, []);
    var gMo = P('moteur');
    H.p(tx([[0, 72], [62, 72], [78, 78], [82, 90], [82, 296], [78, 300], [78, 316], [44, 326], [0, 326]], 48), 'moteur', gMo);
    H.p(tx(K.clos([[80, 150], [83.2, 150], [83.2, 230], [80, 230]]), 48), 'acier', gMo, { ar: false });
    K.doublure(tx([[0, 86], [74, 86], [74, 304], [0, 304]], 40), 0x4a4f55, gMo);                      // intérieur simplifié : stator, bobinage, rotor
    H.p(tx(K.clos([[47, 112], [73, 112], [73, 268], [47, 268]]), 40), 'galva', gMo, { ar: false });
    [92, 268].forEach(function (x) { H.p(tx(K.clos([[49, x], [70, x], [70, x + 20], [49, x + 20]]), 40), 'cuivre', gMo, { ar: false }); });
    H.p(tx([[0, 114], [45, 114], [45, 266], [0, 266]], 40), 'acier', gMo);
    H.p(K.cyl(8, 236, 'x', 16), 'acier', gMo, { pos: [190, YA, 0], ar: false });
    for (j = 0; j < 10; j++) { a = (j * 36 + 18) * PI / 180; var fe = K.m(K.boite(11, 20, 5), 'noirMat', gMo, { pos: [309, YA + 79.5 * Math.cos(a), 79.5 * Math.sin(a)], aretes: false, cap: false }); fe.rotation.x = a; }
    H.p(K.boite(310, 8, 170), 'galva', gMo, { pos: [105, 4, 0] });
    H.p(K.boite(70, YA - 80 - 6, 100), 'galva', gMo, { pos: [190, (YA - 80 + 8) / 2, 0] });
    H.p(H.bois(236, YA + 70, 306, YA + 104, 6, 60, 3), 'moteur', gMo);                                 // boîte de jonction
    var gMq2 = new T.Group(); gMo.add(gMq2); K.amovibles.push(gMq2);
    H.marque(gMq2, 'MOTEUR', 190, YA + 8, 84.2, 60, 14, '#22262b');
    K.mobile(gMo, []);

    /* ---------- refoulement : croix de laiton, bouchon d'amorçage, tuyau de cuivre vers le réservoir et la maison ---------- */
    var gRf = P('refoulement'), YT = YA + 172;
    H.corps([[19, YA + 124], [21, YA + 128], [21, YA + 134], [19, YA + 136], [19, YA + 194], [21, YA + 196], [21, YA + 200]], [[13, YA + 124], [13, YA + 200]], 'y', 'laiton', gRf,
      [[YT - 10, YT + 10, H.sauf(90, H.al(10, 13))]], { t: [10, 0, 0], seg: 32 });                                                   // croix CREUSE, ouverte vers le tuyau
    H.p(K.tour(K.clos([[13, 25], [19, 25], [19, 52], [21, 54], [21, 60], [13, 60]]), 'x', 32).translate(0, YT, 0), 'laiton', gRf, { ar: false });
    var tR = H.tuyau(gRf, [[58, YT], [410, YT], [410, 60], [622, 60]], 14.3, 13, 'cuivre', 42), tR2 = H.tuyau(gRf, [[658, 60], [900, 60], [900, 560], [962, 560]], 14.3, 13, 'cuivre', 42);
    H.corps([[17.5, 618], [17.5, 662]], [[14.4, 618], [14.4, 662]], 'x', 'laiton', gRf, [[630, 650, H.sauf(270, H.al(10, 14.4))]], { t: [0, 60, 0], seg: 28 });   // té CREUX sous le réservoir
    H.p(ty(K.clos([[13, 75.5], [17, 75.5], [17, 126], [13, 126]]), 640, 24), 'laiton', gRf, { ar: false }); H.p(H.hexa(K.clos([[13.2, 104], [20, 104], [20, 118], [13.2, 118]]), 'y').translate(640, 0, 0), 'laiton', gRf, { ar: 20 });
    K.mobile(gRf, []);
    var gBo = P('bouchon'), bI = new T.Group(); gBo.add(bI);
    H.e(ty([[0, YA + 188], [13, YA + 188], [13, YA + 200], [18, YA + 200], [18, YA + 204], [0, YA + 204]], 10, 24), 'laiton', bI);
    H.e(H.bois(-1, YA + 204, 21, YA + 218, 2, 20, 1.5), 'laiton', bI);
    K.mobile(gBo, [[.08, .9, 0, 80, 0]]);

    /* ---------- pressostat (boîtier gris, petit tube), manomètre ---------- */
    var gPr = P('pressostat');
    H.e(H.bois(120, YA + 88, 190, YA + 146, 7, 52, 3), 'plastGris', gPr);
    H.e(K.boite(74, 5, 44), 'acier', gPr, { pos: [155, YA + 85.5, 0] });
    H.e(H.hexa([[0, YA + 146], [7, YA + 146], [7, YA + 152], [0, YA + 152]], 'y').translate(155, 0, 0), 'acier', gPr, { ar: 20 });
    H.marque(gPr, 'PRESSOSTAT', 155, YA + 124, 26.2, 58, 9, '#1e2227');
    H.tuyau(gPr, [[30, YA + 110], [121, YA + 110]], 3.2, 0, 'cuivre'); H.e(H.hexa([[0, 112], [5.5, 112], [5.5, 121], [0, 121]], 'x').translate(0, YA + 110, 0), 'laiton', gPr, { ar: 20 });
    H.tuyau(gPr, [[189, YA + 108], [226, YA + 108], [226, YA + 84], [250, YA + 84]], 4.5, 0, 'pe', 14);
    K.mobile(gPr, [[.08, .9, 0, 70, 0]]);
    var gMa = P('manometre'), mano = H.mano(gMa, -42, YA + 98 + 27 * 1.65, 27, 100, 25);
    K.mobile(gMa, [[.08, .9, -330, 0, 0], [.5, .95, 0, 50, 0]]);

    /* ---------- aspiration : tuyau, clapet de pied, crépine ---------- */
    var gAs = P('aspiration'), tA = H.tuyau(gAs, [[-178, YA - 68], [-178, 84], [-470, 84], [-470, -558]], 21, 17.5, 'pe', 46);
    H.p(ty(K.clos([[21.2, YA - 84], [26, YA - 84], [26, YA - 62], [21.2, YA - 62]]), -178, 24), 'galva', gAs, { ar: false });
    K.mobile(gAs, []);
    var gCp = P('clapetPied'), fI = new T.Group(); gCp.add(fI);
    H.p(ty(K.clos([[19, -640], [27, -640], [27, -575], [23, -565], [23, -552], [21.3, -552], [21.3, -566], [19, -577], [19, -612], [13, -616], [13, -622], [19, -626]]), -470, 28), 'laiton', gCp);
    H.e(ty([[0, -660], [2.6, -660], [2.6, -616], [15.5, -615.5], [17, -614], [17, -612.6], [0, -612.6]], -470, 24), 'caout', fI);
    H.e(ty([[0, -612.6], [14, -612.6], [14, -610], [5, -606], [0, -606]], -470, 24), 'laiton', fI);
    var tC = H.toile(32, 32, function (c) { c.fillStyle = '#fff'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#000'; c.beginPath(); c.arc(16, 16, 9, 0, 7); c.fill(); });
    tC.wrapS = tC.wrapT = T.RepeatWrapping; tC.repeat.set(30, 12); tC.encoding = T.LinearEncoding;
    H.M(ty([[25, -640], [25, -702], [0, -702]], -470, 28), H.mat({ color: H.C(0xdfe2e5), metalness: .9, roughness: .3, alphaMap: tC, alphaTest: .5, side: T.DoubleSide }, true), gCp, null, false, true);
    H.p(ty(K.clos([[18, -644], [26.5, -644], [26.5, -638], [18, -638]]), -470, 28), 'inox', gCp, { ar: false });
    K.mobile(gCp, []);

    /* ---------- bout de puits en coupe : tuile de béton, couvercle, eau, sol et dalle ---------- */
    var gPu = P('puits');
    H.p(ty(K.clos([[190, -720], [240, -720], [240, 30], [190, 30]]), -470, 48), 'beton', gPu);
    H.p(ty(K.clos([[23, 30], [252, 30], [252, 54], [23, 54]]), -470, 48), 'beton', gPu);
    H.p(ty([[0, -722], [190.5, -722], [190.5, -690], [0, -690]], -470, 40), 'terre', gPu, { ar: false });
    var mEau = K.matiere(new T.MeshBasicMaterial({ color: H.C(0x4d94e8), transparent: true, opacity: .42, depthWrite: false, toneMapped: false }));
    var eauP = new T.Mesh(ty([[0, -690], [189.5, -690], [189.5, -440], [0, -440]], -470, 40), mEau); eauP.renderOrder = 4; eauP.raycast = function () {}; gPu.add(eauP);
    var sh = new T.Shape(); sh.moveTo(-800, -250); sh.lineTo(1030, -250); sh.lineTo(1030, 160); sh.lineTo(-800, 160); sh.lineTo(-800, -250); sh.holes.push(H.rond(-470, 0, 242));
    [[-45, 120, 'terre'], [-165, 555, 'sable']].forEach(function (c) {   // deux couches : terre végétale, puis sable
      var gs = new T.ExtrudeGeometry(sh, { depth: c[1], bevelEnabled: false, curveSegments: 20 }); gs.rotateX(PI / 2); gs.translate(0, c[0], 0);
      H.p(gs, c[2], gPu, { ar: 60 });
    });
    H.p(K.boite(1258, 45, 410), 'beton', gPu, { pos: [401, -22.5, -45] });
    K.mobile(gPu, []);

    /* ---------- réservoir sous pression à vessie ---------- */
    var gRe = P('reservoir'), XR = 640;
    H.p(ty(K.clos([[17.4, 118], [60, 124], [130, 140], [175, 170], [190, 215], [190, 610], [175, 655], [130, 685], [60, 700], [10, 703], [10, 699], [60, 696], [128, 681], [171, 652], [186, 610], [186, 215], [171, 173], [128, 144], [60, 128], [17.4, 125]]), XR, 44), 'cuve', gRe);
    K.doublure(ty([[17.8, 125.4], [60, 128.6], [128, 144.6], [170.4, 173.4], [185.4, 215], [185.4, 610], [170.4, 651.6], [128, 680.4], [60, 695.4], [10, 698.4]], XR, 44), 0xd3d9de, gRe);
    H.p(ty(K.clos([[146, 0], [150, 0], [150, 152], [146, 152]]), XR, 48), 'cuve', gRe, { ar: false });
    H.p(ty([[0, 699], [4, 699], [4, 716], [5.5, 716], [5.5, 726], [0, 726]], XR, 12), 'laiton', gRe);
    H.marque(gRe, 'AIR', XR, 590, -120, 150, 46, '#4b5661'); H.marque(gRe, 'sous pression', XR, 552, -120, 190, 26, '#4b5661');
    K.mobile(gRe, []);
    var CONT = [[18, 126], [60, 132], [126, 147], [168, 176], [182, 216], [182, 700]];
    function rc(y) { for (var i = 1; i < CONT.length; i++) if (y <= CONT[i][1]) { var A = CONT[i - 1], B = CONT[i]; return A[0] + (B[0] - A[0]) * (y - A[1]) / (B[1] - A[1]); } return 182; }
    function vessiePts(f, retrait) {   // profil de la vessie selon le remplissage f (0 à 1)
      var yt = 168 + 240 * f, o = [], i, r;
      for (i = 0; i <= 5; i++) { var y = 126 + (yt - 126) * Math.pow(i / 5, 1.4); o.push([Math.max(1, rc(y) - retrait), y + retrait * .4]); }
      r = o[5][0];
      [[.9, .2], [.68, .34], [.4, .42], [.15, .45], [0, .455]].forEach(function (q) { o.push([r * q[0], yt + r * q[1] * (.35 + .65 * f)]); });
      return o;
    }
    var gVe = P('vessie'), geoV = K.dyn(11, 40), mV = new T.Mesh(geoV, H.mat({ color: H.C(0x3a3d42), roughness: .8, side: T.DoubleSide }, true));
    mV.position.x = XR; mV.castShadow = true; gVe.add(mV); K.libres.push(geoV);
    K.mobile(gVe, []);

    /* ---------- robinet de la maison (au bout du tuyau) ---------- */
    var gRb = P('robinet');
    H.p(K.tour(K.clos([[14.4, 956], [17, 956], [17, 964], [15, 966], [15, 994], [7, 994], [7, 972], [14.4, 968]]), 'x', 28).translate(0, 560, 0), 'laiton', gRb);
    H.tuyau(gRb, [[988, 560], [1004, 560], [1004, 528]], 9, 7, 'laiton', 12);
    H.p(ty([[0, 572], [8, 572], [8, 588], [3, 588], [3, 598], [0, 598]], 975, 16), 'laiton', gRb);
    var vol = new T.Group(); vol.position.set(975, 600, 0); gRb.add(vol);
    H.e(K.tour(K.clos([[14, -2], [19, -2], [19, 2], [14, 2]]), 'y', 28), 'rougeV', vol, { ar: false });
    [0, 1, 2].forEach(function (q) { var b = H.e(K.boite(32, 3, 5), 'rougeV', vol, { ar: false }); b.rotation.y = q * PI / 3; });
    K.mobile(gRb, []);

    H.anc(gC, -80, YA - 80, 0); H.anc(gBu, -192, YA + 10, 0); H.anc(gDi, -110, YA - 22, 0); H.anc(gRo, 20, YA - 50, 0); H.anc(gPl, 100, YA - 70, 0); H.anc(gMo, 250, YA - 50, 0);
    H.anc(gRf, 300, YT + 14, 0); H.anc(gBo, 10, YA + 218, 0); H.anc(gPr, 180, YA + 146, 0); H.anc(gMa, -66, YA + 150, 0); H.anc(gAs, -330, 105, 0);
    H.anc(gCp, -443, -600, 0); H.anc(gPu, -250, -380, 0); H.anc(gRe, XR + 186, 420, 0); H.anc(gVe, XR - 120, 250, 0); H.anc(gRb, 990, 600, 0);
    H.cadre('tout', [-800, -720, -250, 1030, 730, 160]); H.cadre('pompe', [-260, 0, -120, 340, YA + 225, 120]); H.cadre('ejecteur', [-245, YA - 78, -40, -30, YA + 72, 40]);
    H.cadre('roue', [-80, YA - 110, -100, 80, YA + 130, 100]); H.cadre('puits', [-730, -720, -240, -150, YA + 110, 240]); H.cadre('reservoir', [330, 0, -190, 1030, 740, 190]);
    H.cadre('amorce', [-250, YA - 110, -100, 130, YA + 230, 100]);
    return K.fin({ k: k, YA: YA, XR: XR, roueIn: rI, bouchonIn: bI, piedIn: fI, mano: mano, vessie: geoV, vessiePts: vessiePts, courbeAsp: tA.userData.courbe, courbesRef: [tR.userData.courbe, tR2.userData.courbe], volant: vol });
  }

/*__PIECES__*/

  var FABRIQUES = { reducteur: reducteur, dar: dar, pompejet: pompejet/*__FAB__*/ };
  C3.pieces = Object.freeze({ construire: function (E, id) { return FABRIQUES[id](E); }, IDS: Object.keys(FABRIQUES) });
})(Ventilation3D);
