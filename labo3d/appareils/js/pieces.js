/* =====================================================================
   Ventilation3D.pieces — Appareils de plomberie 3D : appareils vus en coupe,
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
      sable: [{ color: 0x9c8f78, roughness: 1, bumpMap: BR, bumpScale: .04 }, 0xc2b69f],
      /* appareils (10 déc.) */
      porcelaine: [{ color: 0xf8f7f3, roughness: .1, clearcoat: 1, clearcoatRoughness: .04 }, 0xbdb6a8, true],
      email: [{ color: 0x3c5a72, roughness: .2, metalness: .1, clearcoat: .9, clearcoatRoughness: .1 }, 0x9aa1a8, true],
      mousse: [{ color: 0xe9cf78, roughness: .95, bumpMap: BR, bumpScale: .035 }, 0xf1dc93],
      jaquette: [{ color: 0xf1f2ee, roughness: .3, metalness: .1, clearcoat: .6, clearcoatRoughness: .2 }, 0xc8cbc6, true],
      magnesium: [{ color: 0xa9adb0, roughness: .7, metalness: .6, bumpMap: BR, bumpScale: .03 }, 0xc4c7c9],
      cire: [{ color: 0xd9b25a, roughness: .55 }, 0xe8c87a],
      plancher: [{ color: 0xb98d5e, roughness: .7, bumpMap: BR, bumpScale: .01 }, 0xd2ab7d],
      gypse: [{ color: 0xe8e4dc, roughness: .9 }, 0xf2efe8],
      gravier: [{ color: 0x8d8a83, roughness: 1, bumpMap: BR, bumpScale: .06 }, 0xa7a49c],
      fonteNoire: [{ color: 0x2b2e31, roughness: .45, metalness: .3, clearcoat: .35, clearcoatRoughness: .45, bumpMap: BR, bumpScale: .015 }, 0x80868c, true],
      noirMat: [{ color: 0x1c1e21, roughness: .75 }, 0x3a3d40],
      tresse: [{ color: 0xc9ccd0, roughness: .45, metalness: .9, bumpMap: BR, bumpScale: .05 }, 0xd3d8dc]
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
    /* ====================================================================
       Outils ajoutés pour les APPAREILS (10 déc.) — formes non tournées autour d'un seul axe.
       Point de profil « étendu » : [r, y, cx, sx, sz, e] → x = cx + sx·r·f(sin φ), z = sz·r·f(cos φ),
       f(t) = signe(t)·|t|^e (e = 1 : ellipse ; e ≈ 0,4 : rectangle à coins ronds). Axe vertical Y.
       ==================================================================== */
    function pX(p) { return [p[0], p[1], p[2] || 0, p[3] === undefined ? 1 : p[3], p[4] === undefined ? 1 : p[4], p[5] || 1]; }
    function fe(t, e) { return t < 0 ? -Math.pow(-t, e) : Math.pow(t, e); }
    /* surface « tournée » généralisée, secteur d0 → d1 (degrés) ; mêmes conventions que LatheGeometry (profil antihoraire) */
    H.lathX = function (pts, d0, d1, seg) {
      pts = pts.map(pX); d0 = d0 || 0; d1 = d1 === undefined ? 360 : d1;
      var n = pts.length, ns = Math.max(2, Math.round((seg || 48) * (d1 - d0) / 360)), pos = [], uv = [], idx = [], i, j;
      for (i = 0; i <= ns; i++) {
        var ph = (d0 + (d1 - d0) * i / ns) * PI / 180, s = Math.sin(ph), c = Math.cos(ph);
        for (j = 0; j < n; j++) { var p = pts[j]; pos.push(p[2] + p[3] * p[0] * fe(s, p[5]), p[1], p[4] * p[0] * fe(c, p[5])); uv.push(i / ns, j / (n - 1)); }
      }
      for (i = 0; i < ns; i++) for (j = 0; j < n - 1; j++) { var a = i * n + j, b = a + n; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      var g = new T.BufferGeometry(); g.setIndex(idx);
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals(); return g;
    };
    function clipX(pl, a, b) {
      var o = [], i, p, q;
      function at(x, p, q) { var u = (x - p[1]) / (q[1] - p[1]); return p.map(function (v, m) { return m === 1 ? x : v + (q[m] - v) * u; }); }
      for (i = 0; i < pl.length; i++) {
        p = pl[i]; q = pl[i - 1];
        if (q && q[1] < a && p[1] > a) o.push(at(a, q, p));
        if (q && q[1] < b && p[1] > b) o.push(at(b, q, p));
        if (p[1] >= a && p[1] <= b) o.push(p);
      }
      return o;
    }
    /* corps CREUX généralisé (même principe que H.corps, axe Y, profils étendus) */
    H.corpsX = function (ext, int, nom, par, zones, o) {
      o = o || {}; zones = zones || []; ext = ext.map(pX); int = int.map(pX);
      var cuts = [Math.min(ext[0][1], int[0][1])], i, out = [];
      zones.forEach(function (z) { cuts.push(z[0], z[1]); }); cuts.push(Math.max(ext[ext.length - 1][1], int[int.length - 1][1]));
      for (i = 0; i < cuts.length - 1; i++) {
        var a = cuts[i], b = cuts[i + 1]; if (b - a < .005) continue;
        var e = clipX(ext, a, b), n = clipX(int, a, b), pts = n.slice(0, 1).concat(e, n.slice().reverse());
        (i % 2 ? zones[(i - 1) / 2][2] : [[0, 360]]).forEach(function (ph) { out.push(H.p(H.lathX(pts, ph[0], ph[1], o.seg), nom, par, { ar: false })); });
      }
      return out;
    };
    /* orifices [[y0, y1, angle, demi-angle]…] → zones triées pour H.corps / H.corpsX (bandes qui se chevauchent fusionnées) */
    H.trous = function (L) {
      var c = [], z = [], i;
      L.forEach(function (t) { c.push(t[0], t[1]); }); c.sort(function (a, b) { return a - b; });
      for (i = 0; i < c.length - 1; i++) {
        var a = c[i], b = c[i + 1]; if (b - a < .01) continue;
        var act = L.filter(function (t) { return t[0] <= a + 1e-6 && t[1] >= b - 1e-6; }); if (!act.length) continue;
        var h = act.map(function (t) { var s = ((t[2] - t[3]) % 360 + 360) % 360; return [s, s + 2 * t[3]]; }).sort(function (p, q) { return p[0] - q[0]; }), sec = [];
        h.forEach(function (q, m) { var nx = m + 1 < h.length ? h[m + 1][0] : h[0][0] + 360; if (nx > q[1]) sec.push([q[1], nx]); });
        z.push([a, b, sec]);
      }
      return z;
    };
    /* tuyau CREUX le long d'un trajet (coudes arrondis) : paroi pleine d'épaisseur ro − ri, bouts fermés par un anneau */
    H.tubeEp = function (pts, ro, ri, nom, par, o) {
      o = o || {};
      var c = o.courbe || H.trajet(pts, o.ray || ro * 1.6).courbe, n = o.seg || Math.max(10, Math.min(140, Math.round(c.getLength() / 9))), rad = o.rad || 18;
      var fr = c.computeFrenetFrames(n, false), pos = [], nor = [], idx = [], P = new T.Vector3(), d = new T.Vector3(), i, j;
      function face(a, b, cc, w) {
        var A = new T.Vector3().fromArray(pos, a * 3), B = new T.Vector3().fromArray(pos, b * 3), C = new T.Vector3().fromArray(pos, cc * 3);
        if (B.sub(A).cross(C.sub(A)).dot(w) < 0) idx.push(a, cc, b); else idx.push(a, b, cc);
      }
      function anneau(i, rr) { c.getPointAt(i / n, P); var o2 = [], jj; for (jj = 0; jj <= rad; jj++) { var a = jj / rad * 2 * PI; d.set(0, 0, 0).addScaledVector(fr.normals[i], -Math.cos(a)).addScaledVector(fr.binormals[i], Math.sin(a)); o2.push([P.x + rr * d.x, P.y + rr * d.y, P.z + rr * d.z, d.x, d.y, d.z]); } return o2; }
      [[ro, 1], [ri, -1]].forEach(function (q) {
        var b0 = pos.length / 3;
        for (i = 0; i <= n; i++) anneau(i, q[0]).forEach(function (v) { pos.push(v[0], v[1], v[2]); nor.push(q[1] * v[3], q[1] * v[4], q[1] * v[5]); });
        for (i = 0; i < n; i++) for (j = 0; j < rad; j++) {
          var a = b0 + i * (rad + 1) + j, b = a + rad + 1, w = new T.Vector3(nor[a * 3], nor[a * 3 + 1], nor[a * 3 + 2]);
          face(a, b, a + 1, w); face(b, b + 1, a + 1, w);
        }
      });
      [0, n].forEach(function (i) {
        var t = fr.tangents[i].clone().multiplyScalar(i ? 1 : -1), b0 = pos.length / 3, A = anneau(i, ro), B = anneau(i, ri);
        A.concat(B).forEach(function (v) { pos.push(v[0], v[1], v[2]); nor.push(t.x, t.y, t.z); });
        for (j = 0; j < rad; j++) { face(b0 + j, b0 + j + 1, b0 + rad + 1 + j, t); face(b0 + j + 1, b0 + rad + 2 + j, b0 + rad + 1 + j, t); }
      });
      var g = new T.BufferGeometry(); g.setIndex(idx);
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      var me = H.p(g, nom, par, { ar: false }); me.userData.courbe = c; return me;
    };
    /* plaque horizontale (y0 → y1) : contour [[x, z]…], trous ronds [[x, z, r]…] */
    H.planche = function (contour, trous, y0, y1, nom, par, o) {
      var s = new T.Shape(); contour.forEach(function (p, i) { if (i) s.lineTo(p[0], -p[1]); else s.moveTo(p[0], -p[1]); });
      (trous || []).forEach(function (t) { s.holes.push(H.rond(t[0], -t[2 - 1], t[2])); });
      var g = new T.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: (o && o.cs) || 28 }); g.rotateX(-PI / 2); g.translate(0, y0, 0);
      return o && o.entier ? H.e(g, nom, par, { ar: 30 }) : H.p(g, nom, par, { ar: 30 });
    };
    /* contour d'un rectangle à coins ronds (superellipse) */
    H.seOut = function (cx, sx, sz, e, n) { var o = [], i; n = n || 64; for (i = 0; i < n; i++) { var a = i / n * 2 * PI; o.push([cx + sx * fe(Math.sin(a), e), sz * fe(Math.cos(a), e)]); } return o; };
    /* matière perforée (trous réels, par transparence) */
    H.perfo = function (base, rx, ry, rond) {
      var t = H.toile(64, 64, function (c) { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#000'; c.beginPath(); if (rond) c.arc(32, 32, 17, 0, 7); else { c.rect(10, 22, 44, 20); } c.fill(); });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry); t.encoding = T.LinearEncoding;
      var o = {}, q; for (q in base) o[q] = base[q]; o.alphaMap = t; o.alphaTest = .5; o.side = T.DoubleSide;
      return H.mat(o, true);
    };
    /* matière qui rougit (élément chauffant) */
    H.chauffant = function (coul) {
      var m = H.mat({ color: H.C(coul), roughness: .38, metalness: .8, emissive: new T.Color(0) }), c0 = H.C(coul), c1 = H.C(0x9c3a1c), r = H.C(0xff4a18), kv = -1;
      m.userData.set = function (v) { if (Math.abs(v - kv) < .005) return; kv = v; m.color.copy(c0).lerp(c1, v); m.emissive.copy(r).multiplyScalar(1.5 * v); };
      return m;
    };
    return H;
  }

  // ===== APPAREIL : chauffe-eau électrique =====
  /* Chauffe-eau électrique résidentiel 40 gal (environ 180 L), 240 V, deux éléments. Axe de la cuve = Y, plancher à y = 0.
     Eau froide à gauche (x = −95), eau chaude à droite (x = +95). Éléments et thermostats du côté gauche (−X),
     soupape T et P et robinet de vidange du côté droit (+X). Le plan de coupe Z = 0 passe par tous les piquages. */
  function chauffeeau(E) {
    var k = .06, H = plomb(E, 0, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XC = 95, YE = [330, 950], YTP = 1110, YV = 200, j;
    function P(id) { return K.piece(id, S); }
    function demi(a, b, cy, bas, rFin, n) {   // demi-ellipse du fond (bas) ou du dôme (haut, jusqu'au rayon rFin)
      var o = [], i, t0 = bas ? -PI / 2 : 0, t1 = bas ? 0 : Math.acos(rFin / a); n = n || 9;
      for (i = 0; i <= n; i++) { var t = t0 + (t1 - t0) * i / n; o.push([a * Math.cos(t), cy + b * Math.sin(t)]); }
      if (bas) o[0][0] = 0;
      return o;
    }
    function tuyY(x, y0, y1, ro, ri, nom, par) { return H.corps([[ro, y0], [ro, y1]], [[ri, y0], [ri, y1]], 'y', nom, par, [], { t: [x, 0, 0], seg: 28 }); }
    function bague(axe, a, b, ro, ri, nom, par, t) { return H.corps([[ro, a], [ro, b]], [[ri, a], [ri, b]], axe, nom, par, [], { t: t, seg: 28 }); }
    var cuvExt = demi(203, 70, 170, true).concat(demi(203, 67, 1150, false, 24)), cuvInt = demi(200, 67, 170, true).concat(demi(200, 64, 1150, false, 24));
    cuvInt[0][1] = 103;

    /* ---------- plateau d'égouttement ---------- */
    var gPl = P('plateau');
    H.p(K.tour([[0, 0], [305, 0], [305, 45], [299, 45], [299, 5], [0, 5]], 'y', 64), 'plastGris', gPl);
    K.mobile(gPl, []);

    /* ---------- cuve d'acier à revêtement vitrifié (paroi creuse, piquages ouverts) ---------- */
    var gCu = P('cuve');
    H.corps(cuvExt, cuvInt, 'y', 'email', gCu, H.trous([[YE[0] - 26, YE[0] + 26, 270, H.al(19, 203)], [YE[1] - 26, YE[1] + 26, 270, H.al(19, 203)],
      [YTP - 14, YTP + 14, 90, H.al(12, 203)], [YV - 14, YV + 14, 90, H.al(12, 203)], [1203, 1212.6, 270, H.al(13.5, 95)], [1203, 1212.6, 90, H.al(13.5, 95)]]), { seg: 64 });
    YE.forEach(function (y) { bague('x', -218, -196, 28, 16.4, 'acier', gCu, [0, y, 0]); });
    [YTP, YV].forEach(function (y) { bague('x', 196, 218, 18, 10.6, 'acier', gCu, [0, y, 0]); });
    [-XC, XC].forEach(function (x) { tuyY(x, 1198, 1219, 20, 13, 'acier', gCu); });
    tuyY(0, 1204, 1224, 32, 23.4, 'acier', gCu);
    H.p(K.tour(K.clos([[226, 4.7], [232, 4.7], [232, 92.5], [226, 92.5]]), 'y', 64), 'galva', gCu, { ar: false });     // socle
    H.p(K.tour([[0, 92], [252.6, 92], [252.6, 99.7], [0, 99.7]], 'y', 64), 'galva', gCu, { ar: false });
    K.mobile(gCu, []);

    /* ---------- isolant de mousse (poches devant les thermostats) ---------- */
    var gIs = P('isolant'), aP = H.al(80, 228);
    H.corps([[252.7, 100], [252.7, 1265]], cuvExt.map(function (p) { return [p[0] ? p[0] + .3 : 0, p[1]]; }).concat([[30, 1216.6], [30, 1265]]), 'y', 'mousse', gIs,
      H.trous([[265, 495, 270, aP], [885, 1145, 270, aP]]), { seg: 48 });
    K.mobile(gIs, [[.08, .8, 760, 0, 0]]);

    /* ---------- jaquette de tôle blanche, couvercle, trappes d'accès ---------- */
    var gJa = P('jaquette'), aJ = H.al(72, 254);
    H.corps([[255, 92], [255, 1265]], [[253, 92], [253, 1265]], 'y', 'jaquette', gJa,
      H.trous([[275, 485, 270, aJ], [895, 1135, 270, aJ], [YTP - 15, YTP + 15, 90, H.al(15, 254)], [YV - 15, YV + 15, 90, H.al(15, 254)]]), { seg: 56 });
    var cerc = []; for (j = 0; j < 72; j++) cerc.push([256 * Math.sin(j / 72 * 2 * PI), 256 * Math.cos(j / 72 * 2 * PI)]);
    H.planche(cerc, [[-XC, 0, 15], [XC, 0, 15], [0, 0, 30]], 1265.3, 1270.5, 'jaquette', gJa);
    var aT = H.al(82, 255);
    [[262, 498], [882, 1148]].forEach(function (b) { H.p(H.tourPhi(K.clos([[255.3, b[0]], [257.4, b[0]], [257.4, b[1]], [255.3, b[1]]]), 'y', 270 - aT, 270 + aT, 72), 'jaquette', gJa, { ar: 30 }); });
    var gMq = new T.Group(); gJa.add(gMq); K.amovibles.push(gMq);
    H.marqueCyl(gMq, 'CHAUFFE-EAU ÉLECTRIQUE', 255.4, 760, 34, 1.5, '#2b3440');
    H.marqueCyl(gMq, '180 L · 240 V · 2 × 3 000 W', 255.4, 712, 24, 1.2, '#4b5661');
    K.mobile(gJa, [[.08, .8, -760, 0, 0]]);

    /* ---------- éléments chauffants (laissés entiers) ---------- */
    var elems = [];
    ['elemBas', 'elemHaut'].forEach(function (id, i) {
      var g = P(id), y = YE[i], m = H.chauffant(0x8f7a62);
      H.e(H.hexa([[0, -238], [19, -238], [19, -224], [0, -224]], 'x').translate(0, y, 0), 'acier', g, { ar: 20 });
      H.e(K.tour(K.clos([[16.8, -224], [23, -224], [23, -219.5], [16.8, -219.5]]), 'x', 28).translate(0, y, 0), 'caout', g, { ar: false });
      H.e(K.tour([[0, -219.5], [16.2, -219.5], [16.2, -193], [0, -193]], 'x', 28).translate(0, y, 0), 'acier', g, { ar: false });
      [-8, 8].forEach(function (d) { H.e(K.cyl(3.6, 9, 'x', 12), 'laiton', g, { pos: [-242, y + d, 0], ar: false }); });
      var tr = H.trajet([[-194, y + 10], [62, y + 10], [76, y], [62, y - 10], [-194, y - 10]], 9);
      H.M(new T.TubeGeometry(tr.courbe, 90, 4.6, 10, false), m, g, null, false);
      elems.push({ set: m.userData.set });
      K.mobile(g, [[.1, .75, -260, 0, 0], [.4, .9, 0, 0, 330]]);
    });

    /* ---------- thermostats (le haut porte le limiteur à bouton rouge) ---------- */
    function face(par, x) { var g = new T.Group(); g.position.set(x, 0, 0); g.rotation.y = -PI / 2; par.add(g); return g; }
    var gTB = P('thermoBas');
    H.e(H.bois(-246, 382, -204, 472, 6, 64, 2), 'plastBlanc', gTB);
    H.e(K.tour([[0, -250], [10, -250], [10, -246.5], [0, -246.5]], 'x', 24).translate(0, 432, 0), 'plastGris', gTB, { ar: false });
    H.e(K.boite(1.5, 14, 2.4), 'noirMat', gTB, { pos: [-250.6, 432, 0], ar: false });
    var fB = face(gTB, -246.4); H.marque(fB, '°C', -20, 432, .3, 14, 9, '#2b3440'); H.marque(fB, 'THERMOSTAT', 0, 460, .3, 52, 7, '#2b3440');
    K.mobile(gTB, [[.1, .75, -330, 0, 0], [.4, .9, 0, 0, 430]]);
    var gTH = P('thermoHaut');
    H.e(H.bois(-246, 990, -204, 1126, 6, 64, 2), 'plastBlanc', gTH);
    H.e(H.bois(-247.5, 1072, -240, 1122, 3, 54, 1), 'plastGris', gTH);
    H.e(K.tour([[0, -250], [10, -250], [10, -246.5], [0, -246.5]], 'x', 24).translate(0, 1030, 0), 'plastGris', gTH, { ar: false });
    H.e(K.boite(1.5, 14, 2.4), 'noirMat', gTH, { pos: [-250.6, 1030, 0], ar: false });
    var gBR = new T.Group(); gTH.add(gBR);
    H.e(K.tour([[0, -257], [6, -257], [7, -255], [7, -247], [0, -247]], 'x', 24).translate(0, 1098, 0), 'rougeV', gBR, { ar: false });
    var fH = face(gTH, -248); H.marque(fH, 'RÉARMEMENT', 0, 1113, .3, 46, 7, '#20262d'); H.marque(fH, '°C', -20, 1030, 1.9, 14, 9, '#2b3440'); H.marque(fH, 'THERMOSTAT', 0, 1058, 1.9, 52, 7, '#2b3440');
    K.mobile(gTH, [[.1, .75, -330, 0, 0], [.4, .9, 0, 0, 430]]);

    /* ---------- fils (s'allument quand le courant passe) et boîte de jonction ---------- */
    var gBo = P('boite');
    H.e(H.bois(-215, 1270.8, -125, 1318, 6, 80, 3), 'jaquette', gBo);
    H.e(K.cyl(9, 14, 'y', 20), 'galva', gBo, { pos: [-170, 1325, 0], ar: false });
    H.e(K.cyl(7, 290, 'y', 16), 'plastGris', gBo, { pos: [-170, 1475, 0], ar: false });
    H.marque(gBo, '240 V', -170, 1293, 40.3, 40, 13, '#2b3440');
    K.mobile(gBo, [[.1, .8, 0, 250, 0]]);
    var fils = {
      alim: H.fil(gBo, [[-200, 1270, 9], [-236, 1250, 9], [-236, 1127, 9]], 2.2, '#3b3f45'),
      haut: H.fil(gTH, [[-232, 990, 5], [-236, 972, 5], [-243, 958, 5]], 2.2, '#3b3f45'),
      lien: H.fil(gTH, [[-240, 990, 13], [-240, 700, 13], [-240, 473, 13]], 2.2, '#3b3f45'),
      bas: H.fil(gTB, [[-232, 382, 5], [-236, 362, 5], [-243, 338, 5]], 2.2, '#3b3f45')
    };

    /* ---------- entrée d'eau froide : mamelon, raccord, cuivre, robinet d'arrêt ---------- */
    function ligne(par, x) {
      tuyY(x, 1190, 1302, 13.3, 10.6, 'galva', par);
      H.corps([[16.5, 1296], [19, 1300], [19, 1326], [16.5, 1330]], [[10.6, 1296], [10.6, 1330]], 'y', 'laiton', par, [], { t: [x, 0, 0], seg: 28 });
    }
    var gEn = P('entree');
    ligne(gEn, -XC); tuyY(-XC, 1322, 1402, 11.1, 9.9, 'cuivre', gEn); tuyY(-XC, 1458, 1640, 11.1, 9.9, 'cuivre', gEn);
    H.corps([[13.5, 1390], [16, 1395], [23, 1412], [23, 1448], [16, 1465], [13.5, 1470]], [[11.2, 1390], [11.2, 1407], [17.6, 1416], [17.6, 1444], [11.2, 1453], [11.2, 1470]], 'y', 'laiton', gEn, [], { t: [-XC, 0, 0], seg: 32 });
    var by = Math.sqrt(17 * 17 - 9.9 * 9.9), bp = []; for (j = 0; j <= 8; j++) { var t = -Math.asin(by / 17) + 2 * Math.asin(by / 17) * j / 8; bp.push([17 * Math.cos(t), 1430 + 17 * Math.sin(t)]); }
    bp.push([9.9, 1430 - by]);
    H.e(K.tour(bp, 'y', 28).translate(-XC, 0, 0), 'chrome', gEn, { ar: false });
    H.e(K.cyl(4, 26, 'x', 12), 'acier', gEn, { pos: [-XC - 30, 1430, 0], ar: false });
    H.e(H.bois(-XC - 47, 1400, -XC - 41, 1488, 3, 14, 1), 'rougeV', gEn);
    K.mobile(gEn, [[.1, .8, 0, 220, 0]]);
    var gTP = P('tubePlongeur');
    H.corps([[10.2, 262], [10.2, 1300]], [[8.5, 262], [8.5, 1300]], 'y', 'plastBlanc', gTP, [], { t: [-XC, 0, 0], seg: 24 });
    H.corps([[13, 1300.3], [13, 1304]], [[8.5, 1300.3], [8.5, 1304]], 'y', 'plastBlanc', gTP, [], { t: [-XC, 0, 0], seg: 24 });
    K.mobile(gTP, [[.1, .8, 0, 220, 0], [.4, .95, -60, 0, 480]]);

    /* ---------- sortie d'eau chaude ---------- */
    var gSo = P('sortie');
    ligne(gSo, XC); tuyY(XC, 1322, 1640, 11.1, 9.9, 'cuivre', gSo);
    K.mobile(gSo, [[.1, .8, 0, 220, 0]]);

    /* ---------- anode de magnésium (laissée entière) ---------- */
    var gAn = P('anode');
    H.e(H.hexa([[0, 1224], [19, 1224], [19, 1238], [0, 1238]], 'y'), 'acier', gAn, { ar: 20 });
    H.e(K.tour([[0, 1205], [23, 1205], [23, 1224], [0, 1224]], 'y', 28), 'acier', gAn, { ar: false });
    H.e(K.tour([[0, 246], [7, 247], [10.5, 252], [10.5, 1205], [0, 1205]], 'y', 24), 'magnesium', gAn, { ar: false });
    K.mobile(gAn, [[.1, .8, 0, 220, 0], [.4, .95, 50, 0, 480]]);

    /* ---------- soupape de température et pression, tuyau de décharge ---------- */
    var gSp = P('soupape'), XS = 287;
    bague('x', 200, 262, 13, 8.5, 'laiton', gSp, [0, YTP, 0]);
    H.corps([[13, 258], [20, 262], [24, 272], [24, 300], [18, 308], [0, 310]], [[8.5, 258], [8.5, 264], [17, 270], [17, 298], [0, 302]], 'x', 'laiton', gSp,
      [[278, 297, H.sauf(90, H.al(10.5, 17))]], { t: [0, YTP, 0], seg: 32 });
    H.corps([[14.5, 1040], [14.5, YTP - 16]], [[10.5, 1040], [10.5, YTP - 16]], 'y', 'laiton', gSp, [], { t: [XS, 0, 0], seg: 24 });
    H.e(K.tour([[0, 60], [5, 62], [5, 205], [0, 205]], 'x', 14).translate(0, YTP, 0), 'cuivre', gSp, { ar: false });
    H.e(K.tour([[0, 284], [12.5, 284], [12.5, 287], [0, 287]], 'x', 20).translate(0, YTP, 0), 'caout', gSp, { ar: false });
    H.e(K.cyl(2, 14, 'x', 8), 'inox', gSp, { pos: [294, YTP, 0], ar: false });
    var gLe = new T.Group(); gLe.position.set(300, YTP + 26, 0); gSp.add(gLe);
    H.e(H.bois(-6, -3, 54, 3, 2, 16, .8), 'laiton', gLe);
    H.e(K.cyl(3, 20, 'z', 10), 'laiton', gSp, { pos: [300, YTP + 26, 0], ar: false });
    H.corps([[15, 1030], [15, 1048]], [[11.2, 1030], [11.2, 1048]], 'y', 'laiton', gSp, [], { t: [XS, 0, 0], seg: 24 });
    tuyY(XS, 150, 1036, 11.1, 9.9, 'cuivre', gSp);
    H.marque(gSp, 'T et P', 286, YTP, 24.3, 28, 9, '#4a3514');
    K.mobile(gSp, [[.1, .75, 180, 0, 0], [.4, .9, 0, 0, 350]]);

    /* ---------- robinet de vidange ---------- */
    var gVi = P('vidange'), XV = 274;
    bague('x', 200, 252, 13, 9, 'plastBlanc', gVi, [0, YV, 0]);
    H.corps([[13, 248], [19, 252], [19, 292], [12, 298], [0, 300]], [[9, 248], [9, 256], [14, 260], [14, 288], [0, 292]], 'x', 'plastBlanc', gVi,
      [[264, 284, H.sauf(90, H.al(9, 14))]], { t: [0, YV, 0], seg: 28 });
    H.corps(K.filet(13, 140, 176, 3, 1).concat([[13, YV - 13]]), [[9, 140], [9, YV - 13]], 'y', 'plastBlanc', gVi, [], { t: [XV, 0, 0], seg: 24 });
    H.e(K.tour([[0, 300], [8, 300], [8, 306], [17, 308], [17, 322], [0, 324]], 'x', 24).translate(0, YV, 0), 'plastBlanc', gVi);
    K.mobile(gVi, [[.1, .75, 150, 0, 0], [.4, .9, 0, 0, 350]]);

    H.anc(gPl, 280, 40, 0); H.anc(gCu, 150, 700, 0); H.anc(gIs, 228, 820, 0); H.anc(gJa, 255, 560, 0); H.anc(gTP, -95, 700, 0);
    return fin();
    function fin() {
      var Gs = {}; E.pieces.forEach(function (g) { Gs[g.userData.piece] = g; });
      H.anc(Gs.elemBas, 40, YE[0], 0); H.anc(Gs.elemHaut, 40, YE[1], 0); H.anc(gTB, -246, 470, 0); H.anc(gTH, -246, 1100, 0);
      H.anc(gBo, -170, 1318, 0); H.anc(gEn, -XC - 44, 1440, 0); H.anc(gSo, XC, 1560, 0); H.anc(gAn, 0, 1000, 0);
      H.anc(gSp, 300, YTP + 20, 0); H.anc(gVi, 315, YV, 0);
      H.cadre('tout', [-330, 0, -310, 340, 1650, 310]); H.cadre('haut', [-280, 1080, -140, 300, 1560, 140]);
      H.cadre('elements', [-320, 260, -160, 140, 1180, 160]); H.cadre('thermoHaut', [-310, 880, -110, -60, 1180, 110]);
      H.cadre('bas', [-330, 60, -150, 340, 520, 150]); H.cadre('soupape', [60, 120, -150, 360, 1300, 150]); H.cadre('cuve', [-300, 0, -280, 300, 1400, 280]);
      return K.fin({ k: k, elems: elems, fils: fils, cuvInt: cuvInt, XC: XC, YE: YE, YTP: YTP, YV: YV });
    }
  }

  // ===== APPAREIL : toilette =====
  /* Toilette à réservoir, deux pièces, porcelaine. Coupe LONGITUDINALE : l'avant de la cuvette est à gauche (−X),
     le mur à droite (x = 420). Plancher fini à y = 0, renvoi 3 po à x = 115 (305 mm du mur). Cuvette allongée :
     profils tournés autour de l'axe x = −40, étirés 1,25 fois en X. Chasse : réservoir → caisson d'entrée →
     canal du rebord (trous de rinçage) et descente du jet → jet de siphon au fond, face à l'entrée du siphon. */
  function toilette(E) {
    var k = .06, H = plomb(E, 420 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XR = 322, XD = 115, j;
    function P(id) { return K.piece(id, S); }
    function B(p) { return [p[0], p[1], -40, 1.25, 1, 1]; }
    function tour(pts, x, seg) { var g = K.tour(pts, 'y', seg || 32); g.translate(x, 0, 0); return g; }
    function tourZ(pts, x, z, seg) { var g = K.tour(pts, 'y', seg || 24); g.translate(x, 0, z); return g; }

    /* ---------- plancher, mur, renvoi, bride, anneau de cire ---------- */
    var gPc = P('plancher');
    H.planche([[-420, -330], [420, -330], [420, 330], [-420, 330]], [[XD, 0, 52]], -40, 0, 'plancher', gPc);
    var gMu = P('mur');
    H.p(K.boite(18, 900, 660), 'gypse', gMu, { pos: [429, 450, 0] });
    var gRe = P('renvoi');
    H.corps([[44.5, -420], [44.5, -6]], [[38.5, -420], [38.5, -6]], 'y', 'abs', gRe, [], { t: [XD, 0, 0], seg: 40 });
    var gBr = P('bride');
    H.corps([[50.5, -60], [50.5, -.3], [88, -.3], [88, 6]], [[44.8, -60], [44.8, -6], [38.5, -6], [38.5, 0.3], [46, 0.3], [46, 6]], 'y', 'abs', gBr, [], { t: [XD, 0, 0], seg: 48 });
    var gCi = P('cire');
    H.p(tour(K.clos([[34.3, 6.3], [56, 6.3], [60, 12], [58, 22], [52, 26], [34.3, 26]]), XD, 40), 'cire', gCi, { ar: false });
    K.mobile(gCi, [[.15, .8, 0, 0, 380]]); K.mobile(gBr, [[.15, .8, 0, -20, 380]]);

    /* ---------- cuvette : coquille extérieure, bol, rebord creux, caisson d'entrée (porcelaine) ---------- */
    var gCv = P('cuvette');
    var SK = [[0.3, 10, 180, 120], [60, 8, 172, 112], [180, 5, 185, 118], [280, -30, 232, 150], [340, -42, 240, 172], [365.7, -40, 240, 192]];
    H.corpsX(SK.map(function (s) { return [1, s[0], s[1], s[2], s[3], 1]; }), SK.map(function (s) { return [1, s[0], s[1], s[2] - 8, s[3] - 8, 1]; }), 'porcelaine', gCv, [], { seg: 64 });
    var bolInt = [[0, 160], [25, 161], [38, 170], [50, 195], [72, 240], [100, 290], [128, 330], [148, 352], [156, 365.7]];
    H.corpsX([[0, 150], [30, 151], [46, 160], [58, 188], [81, 235], [109, 286], [137, 326], [157, 348], [165, 365.7]].map(B), bolInt.map(B), 'porcelaine', gCv,
      H.trous([[148, 214, 90, 45], [150, 176, 270, 30]]), { seg: 64 });
    /* rebord : profil en « C » (canal creux), fente sous le rebord fermée par la bande de trous de rinçage */
    var C = [[153, 366], [188, 366], [194, 372], [194, 398], [186, 406], [134, 406], [128, 400], [126, 372], [131, 366], [146, 366], [146, 398], [186, 398], [186, 374], [153, 374]];
    var Cdos = [[[186, 395], [194, 395], [194, 398], [186, 406], [134, 406], [128, 400], [126, 372], [131, 366], [146, 366], [146, 398], [186, 398]],
      [[153, 366], [188, 366], [194, 372], [194, 377], [186, 377], [186, 374], [153, 374]]];
    var Cav = [[[185, 366], [188, 366], [194, 372], [194, 398], [186, 406], [134, 406], [128, 400], [126, 372], [131, 366], [146, 366], [146, 398], [186, 398], [186, 374], [185, 374]],
      [[153, 366], [167, 366], [167, 374], [153, 374]]];
    var gRb = P('rebord'), aF = 4;
    [[130, 270 - aF], [270 + aF, 410]].forEach(function (s) { H.p(H.lathX(K.clos(C).map(B), s[0], s[1], 72), 'porcelaine', gRb, { ar: false }); });
    Cdos.forEach(function (q) { H.p(H.lathX(K.clos(q).map(B), 50, 130, 72), 'porcelaine', gRb, { ar: false }); });
    Cav.forEach(function (q) { H.p(H.lathX(K.clos(q).map(B), 270 - aF, 270 + aF, 72), 'porcelaine', gRb, { ar: false }); });
    H.M(H.lathX([[145.6, 368.4], [153.4, 368.4]].map(B), 0, 360, 96), H.perfo({ color: H.C(0xf3f1ec), roughness: .2 }, 40, 1, true), gRb, null, false, true);
    /* caisson d'entrée sous le réservoir (creux) : murs en « U », fond et dessus */
    var arc = [], arcI = [], dos = [[240, 135], [390, 135], [405, 120], [405, -120], [390, -135], [240, -135]], dosI = [[240, 127], [387, 127], [397, 117], [397, -117], [387, -127], [240, -127]];
    for (j = 0; j <= 8; j++) { var ph = (130 - 80 * j / 8) * PI / 180; arc.push([-40 + 1.25 * 190 * Math.sin(ph), 190 * Math.cos(ph)]); }
    [53, 127].forEach(function (d) { arcI.push([-40 + 1.25 * 190 * Math.sin(d * PI / 180), 190 * Math.cos(d * PI / 180)]); });
    var contour = dos.concat(arc);
    H.planche(contour, [], 366.3, 374.6, 'porcelaine', gRb);
    H.planche(contour, [[XR, 0, 37], [XR, 110, 6.5], [XR, -110, 6.5]], 397.5, 405.5, 'porcelaine', gRb);
    H.planche([arc[8]].concat(dos, [arc[0], arcI[1]], dosI.slice().reverse(), [arcI[0]]), [], 374.3, 397.8, 'porcelaine', gRb);
    /* descente du jet (avant) et jet de siphon au fond de la cuvette */
    var gJt = P('jet');
    var jet = H.tubeEp([[-260, 372], [-262, 340], [-242, 285], [-202, 232], [-152, 182], [-112, 152], [-90, 150], [-74, 163]], 10, 7, 'porcelaine', gJt, { ray: 22 });
    /* siphon intégré (canal en S) jusqu'à la corne de sortie */
    var gSi = P('siphon'), SIP = [[2, 172], [40, 180], [80, 198], [108, 228], [124, 262], [140, 279], [156, 262], [160, 220], [156, 160], [140, 100], [122, 45], [115, -2]];
    var sip = H.tubeEp(SIP, 34, 27, 'porcelaine', gSi, { ray: 26, rad: 24 });
    K.mobile(gCv, []); K.mobile(gRb, []); K.mobile(gJt, []); K.mobile(gSi, []);
    var gMq = new T.Group(); gCv.add(gMq); K.amovibles.push(gMq);

    /* ---------- réservoir, couvercle, joint, boulons ---------- */
    var gRs = P('reservoir'), SE = function (r, y, sx, sz) { return [r, y, XR, sx, sz, .4]; };
    H.corpsX([SE(1, 420, 95, 235), SE(1, 790, 95, 235)], [SE(1, 420, 86, 226), SE(1, 790, 86, 226)], 'porcelaine', gRs, [], { seg: 80 });
    H.planche(H.seOut(XR, 94.5, 234.5, .4, 80), [[XR, 0, 38.5], [XR, -150, 16.5], [XR, 110, 6.2], [XR, -110, 6.2]], 420.3, 432, 'porcelaine', gRs);
    K.mobile(gRs, [[.08, .55, 0, 330, 0]]);
    var gCo = P('couvercle');
    H.p(H.lathX([SE(0, 790.3, 99, 239), SE(1, 790.3, 99, 239), SE(1, 808, 99, 239), SE(.96, 815, 99, 239), SE(0, 815, 99, 239)], 0, 360, 80), 'porcelaine', gCo, { ar: 30 });
    K.mobile(gCo, [[.05, .5, 0, 560, 0]]);
    var gJo = P('boulons');
    H.p(tour(K.clos([[36, 405.8], [62, 405.8], [62, 419.7], [36, 419.7]]), XR, 40), 'caout', gJo, { ar: false });
    [110, -110].forEach(function (z) {
      H.e(tourZ([[0, 372], [5, 372], [5, 446], [0, 446]], XR, z, 12), 'laiton', gJo, { ar: false });
      H.e(tourZ([[0, 437], [10, 437], [10, 443], [0, 443]], XR, z, 16), 'laiton', gJo, { ar: false });
      H.e(tourZ(K.clos([[5.2, 432.3], [12, 432.3], [12, 436.7], [5.2, 436.7]]), XR, z, 16), 'caout', gJo, { ar: false });
      H.e(H.hexa([[0, 383], [9, 383], [9, 391], [0, 391]], 'y').translate(XR, 0, z), 'laiton', gJo, { ar: 20 });
      H.e(tourZ(K.clos([[5.2, 391.3], [12, 391.3], [12, 397.2], [5.2, 397.2]]), XR, z, 16), 'caout', gJo, { ar: false });
    });
    K.mobile(gJo, [[.08, .55, 0, 330, 0], [.5, .9, 0, 0, 380]]);

    /* ---------- mécanisme : valve de chasse et trop-plein, clapet, chaînette, manette ---------- */
    var Z2 = [[.08, .55, 0, 330, 0], [.55, .95, 0, 0, 520]];
    var gVc = P('valveChasse');
    H.corps([[35, 385], [35, 480], [44, 486], [44, 492]], [[29, 385], [29, 486], [37, 492]], 'y', 'plastBlanc', gVc, [[443, 467, H.sauf(180, H.al(11.5, 29))]], { t: [XR, 0, 0], seg: 40 });
    K.mobile(gVc, Z2);
    var gTp = P('tropPlein');
    H.tubeEp([[XR, 740, -70], [XR, 472, -70], [XR, 455, -52], [XR, 455, -30]], 13.5, 11.5, 'plastBlanc', gTp, { ray: 16 });
    [-1, 1].forEach(function (q) { H.e(K.boite(5, 14, 8), 'plastBlanc', gTp, { pos: [XR + 15.5 * q, 498, -60], ar: false }); });
    K.mobile(gTp, Z2);
    var gCl = P('clapet'), clP = new T.Group(); clP.position.set(XR, 498, -55); gCl.add(clP);
    var dsk = H.e(K.tour([[0, -12], [26, -12], [28, .2], [46, .2], [46, 5], [40, 9], [22, 18], [0, 20]], 'y', 32), 'caout', clP, { ar: false }); dsk.position.set(0, -6, 55);
    H.e(H.bois(-6, -2, 6, 6, 1.5, 40, .6), 'caout', clP, { pos: [0, -2, 20] });
    H.e(K.boite(4, 10, 6), 'caout', clP, { pos: [0, 8, 95] });
    K.mobile(gCl, Z2);
    var gMa = P('manette'), maP = new T.Group(); maP.position.set(XR - 95, 760, 150); gMa.add(maP);
    H.e(K.tour([[0, -9], [17, -9], [18, -3], [16, -.4], [0, -.4]], 'x', 24), 'chrome', maP, { ar: false });
    H.e(K.cyl(4.5, 30, 'x', 12), 'chrome', maP, { pos: [0, 0, 0], ar: false });
    H.e(H.bois(-17, -6, -10, 6, 2, 64, 1), 'chrome', maP, { pos: [0, 0, -28] });
    H.e(K.tube([[5, 0, 0], [40, 0, -50], [95, 0, -110]], 3, 20, 8), 'plastBlanc', maP, { ar: false });
    K.mobile(gMa, Z2);
    var gCh = P('chainette'), chM = H.e(K.cyl(1.6, 1, 'y', 6), 'inox', gCh, { ar: false });
    K.mobile(gCh, Z2);

    /* ---------- robinet de remplissage à flotteur (modèle à coupelle), tube de remplissage ---------- */
    var ZF = -150, gRr = P('robinetRempl');
    H.e(tourZ([[0, 385], [14, 385], [14, 440], [0, 440]], XR, ZF), 'plastGris', gRr, { ar: false });
    H.e(H.hexa([[0, 395], [22, 395], [22, 408], [0, 408]], 'y').translate(XR, 0, ZF), 'plastGris', gRr, { ar: 20 });
    H.e(tourZ([[0, 440], [18, 440], [18, 680], [0, 680]], XR, ZF), 'plastGris', gRr, { ar: false });
    H.e(tourZ([[0, 680], [30, 682], [32, 698], [26, 710], [0, 712]], XR, ZF, 28), 'plastGris', gRr);
    H.e(K.cyl(4, 34, 'z', 10), 'plastGris', gRr, { pos: [XR, 700, ZF + 40], ar: false });
    var flI = new T.Group(); gRr.add(flI);
    H.e(tourZ(K.clos([[34, 0], [40, 0], [40, 70], [19, 70], [19, 64], [34, 64]]), XR, ZF, 32), 'noryl', flI, { ar: 30 });
    H.e(K.cyl(2, 120, 'y', 8), 'inox', flI, { pos: [XR + 26, 120, ZF], ar: false });
    H.e(K.boite(8, 10, 8), 'rougeV', flI, { pos: [XR + 26, 128, ZF], ar: false });
    K.mobile(gRr, Z2);
    var gTr = P('tubeRempl');
    H.e(K.tube([[XR, 700, ZF + 57], [XR, 752, -114], [XR, 760, -88], [XR, 748, -72]], 3.4, 30, 8), 'pe', gTr, { ar: false });
    H.e(K.boite(6, 16, 34), 'pe', gTr, { pos: [XR, 742, -70], ar: false });
    K.mobile(gTr, Z2);

    /* ---------- robinet d'arrêt d'équerre au mur et flexible tressé ---------- */
    var gAr = P('arret');
    H.e(K.tour([[0, 380], [9, 380], [9, 440], [0, 440]], 'x', 16).translate(0, 200, ZF), 'cuivre', gAr, { ar: false });
    H.e(K.tour([[0, 413], [33, 413], [33, 418], [0, 419.7]], 'x', 32).translate(0, 200, ZF), 'chrome', gAr, { ar: false });
    H.e(tourZ([[0, 182], [14, 182], [16, 200], [14, 218], [0, 218]], 395, ZF, 24), 'chrome', gAr, { ar: false });
    H.e(K.tour([[0, 380], [11, 380], [11, 396], [0, 396]], 'x', 16).translate(0, 200, ZF), 'chrome', gAr, { ar: false });
    H.e(H.hexa([[0, 218], [11, 218], [11, 234], [0, 234]], 'y').translate(395, 0, ZF), 'chrome', gAr, { ar: 20 });
    H.e(K.tour([[0, 350], [13, 352], [15, 362], [13, 372], [5, 375], [5, 382], [0, 382]], 'x', 20).translate(0, 200, ZF), 'chrome', gAr, { ar: false });
    K.mobile(gAr, [[.2, .85, 0, 0, 300]]);
    var gFl = P('flexible');
    H.e(K.tube([[395, 234, ZF], [395, 290, ZF], [378, 335, ZF], [340, 360, ZF], [XR, 372, ZF]], 6.5, 40, 12), 'tresse', gFl, { ar: false });
    H.e(H.hexa([[0, 368], [13, 368], [13, 390], [0, 390]], 'y').translate(XR, 0, ZF), 'chrome', gFl, { ar: 20 });
    K.mobile(gFl, [[.2, .85, 0, 0, 300]]);

    H.anc(gCv, -190, 200, 0); H.anc(gRb, -230, 406, 0); H.anc(gJt, -200, 232, 0); H.anc(gSi, 138, 250, 0); H.anc(gRs, 227, 600, 0); H.anc(gCo, 280, 815, 0);
    H.anc(gJo, XR + 62, 412, 0); H.anc(gVc, XR + 44, 470, 0); H.anc(gTp, XR, 735, -70); H.anc(gCl, XR - 40, 510, 0); H.anc(gMa, XR - 100, 770, 150); H.anc(gCh, XR, 620, 40);
    H.anc(gRr, XR, 600, ZF); H.anc(gTr, XR, 760, -100); H.anc(gAr, 400, 200, ZF); H.anc(gFl, 370, 330, ZF); H.anc(gPc, -300, -20, 0); H.anc(gRe, XD + 44, -250, 0);
    H.anc(gBr, XD + 88, 3, 0); H.anc(gCi, XD - 60, 16, 0);
    H.cadre('tout', [-330, -420, -200, 440, 830, 200]); H.cadre('cuvette', [-300, 0, -120, 230, 420, 120]); H.cadre('reservoir', [180, 360, -160, 440, 830, 120]);
    H.cadre('siphon', [-140, 0, -100, 220, 340, 100]); H.cadre('pose', [-60, -160, -150, 260, 140, 150]); H.cadre('mecanisme', [220, 380, -240, 430, 790, 100]);
    H.cadre('chasse', [-300, -60, -120, 440, 830, 120]);
    return K.fin({ k: k, XR: XR, XD: XD, ZF: ZF, clapetIn: clP, manetteIn: maP, chaine: chM, flotteurIn: flI, bolInt: bolInt, B: B, lathX: H.lathX, courbeSiphon: sip.userData.courbe, SIP: SIP, courbeJet: jet.userData.courbe });
  }

  // ===== APPAREIL : pompe de puisard =====
  /* Coin de sous-sol en coupe : dalle (dessus à y = 0), fosse de retenue (bassin de plastique) centrée en x = 0,
     drain français qui arrive par la gauche, pompe submersible au fond, flotteur à tige, refoulement 1 1/2 po
     avec clapet de retenue, qui monte, traverse le mur de fondation (x = 600 à 800) et se jette dehors. */
  function puisard(E) {
    var k = .06, H = plomb(E, 760 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XP = 112, YH = 1300, YX = 1190, j;
    function P(id) { return K.piece(id, S); }
    function tour(pts, x, seg) { var g = K.tour(pts, 'y', seg || 40); g.translate(x, 0, 0); return g; }

    /* ---------- dalle, gravier, mur de fondation, sol extérieur ---------- */
    var gDa = P('dalle');
    H.planche([[-950, -360], [600, -360], [600, 360], [-950, 360]], [[0, 0, 238]], -100, 0, 'beton', gDa);
    var gGr = P('gravier');
    H.planche([[-950, -360], [600, -360], [600, 360], [-950, 360]], [[0, 0, 236]], -612.3, -100.3, 'gravier', gGr);
    H.planche([[-950, -360], [600, -360], [600, 360], [-950, 360]], [], -760, -612.3, 'gravier', gGr);
    var gMu = P('mur'), sm = new T.Shape();
    sm.moveTo(-360, -500); sm.lineTo(360, -500); sm.lineTo(360, 1450); sm.lineTo(-360, 1450); sm.lineTo(-360, -500); sm.holes.push(H.rond(0, YH, 30));
    var gm = new T.ExtrudeGeometry(sm, { depth: 200, bevelEnabled: false, curveSegments: 24 }); gm.rotateY(PI / 2); gm.translate(600, 0, 0);
    H.p(gm, 'beton', gMu, { ar: 30 });
    var gSo = P('sol'), ss = new T.Shape();
    ss.moveTo(800.3, -760); ss.lineTo(1650, -760); ss.lineTo(1650, 1100); ss.lineTo(800.3, 1150); ss.lineTo(800.3, -760);
    var gs = new T.ExtrudeGeometry(ss, { depth: 720, bevelEnabled: false }); gs.translate(0, 0, -360); H.p(gs, 'terre', gSo, { ar: 30 });

    /* ---------- fosse de retenue (bassin de plastique), repère d'alarme, couvercle ---------- */
    var gFo = P('fosse');
    H.corps([[0, -612], [235, -612], [235, -4.3]], [[0, -604], [229, -604], [229, -4.3]], 'y', 'pe', gFo, H.trous([[-312, -198, 270, H.al(60, 229)]]), { seg: 64 });
    H.p(tour(K.clos([[229, -4], [262, -4], [262, 1.4], [229, 1.4]]), 0, 64), 'pe', gFo, { ar: false });
    var mA = H.mat({ color: H.C(0xd0342a), roughness: .5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }, true);
    H.M(new T.CylinderGeometry(228.7, 228.7, 5, 64, 1, true), mA, gFo, [0, -130, 0], false, true);
    H.marque(gFo, 'ALARME', 0, -112, -228, 80, 18, '#b8322a');
    K.mobile(gFo, []);
    var gCo = P('couvercle'), cer = []; for (j = 0; j < 72; j++) cer.push([262 * Math.sin(j / 72 * 2 * PI), 262 * Math.cos(j / 72 * 2 * PI)]);
    H.planche(cer, [[XP, 0, 27], [-60, -60, 11]], 1.7, 13, 'pe', gCo);
    K.mobile(gCo, [[.05, .5, 0, 300, 0]]);

    /* ---------- drain français (tuyau perforé 4 po) et passe-tuyau ---------- */
    var gDr = P('drain'), pr = [], x;
    for (x = -950; x <= -226; x += 12) pr.push([x % 24 === 0 ? 57 : 54.5, x]);
    pr.push([57, -226]);
    var gd = K.tour(pr.map(function (p) { return [p[0], p[1]]; }), 'x', 28); gd.translate(0, -255, 0);
    H.M(gd, H.perfo({ color: H.C(0x26282b), roughness: .6 }, 10, 40, false), gDr, null, false, true);
    H.p(K.tour(K.clos([[57.3, -242], [68, -242], [68, -222], [57.3, -222]]), 'x', 32).translate(0, -255, 0), 'caout', gDr, { ar: false });
    K.mobile(gDr, []);

    /* ---------- pompe submersible : pattes, crépine, volute, moteur, roue, colonne de refoulement ---------- */
    var gPo = P('pompe');
    [30, 150, 270].forEach(function (d) { var a = d * PI / 180; H.p(tour([[0, -603.7], [9, -603.7], [9, -583], [0, -583]], 66 * Math.sin(a), 14).translate(0, 0, 66 * Math.cos(a) - 0), 'fonteNoire', gPo, { ar: false }); });
    H.M(K.cyl(80, 20, 'y', 48, true), H.perfo({ color: H.C(0x2f3236), roughness: .5, metalness: .4 }, 24, 2, false), gPo, [0, -593.5, 0], false, true);
    H.corps([[32, -584], [84, -584], [88, -580], [88, -540], [12, -540]], [[32, -577], [76, -577], [76, -547], [12, -547]], 'y', 'fonteNoire', gPo,
      [[-574, -550, H.sauf(90, H.al(18, 76))]], { seg: 56 });
    H.corps([[85, -539.7], [85, -340], [78, -326], [0, -322]], [[79, -539.7], [79, -346], [0, -330]], 'y', 'fonteNoire', gPo, [], { seg: 56 });
    H.p(tour(K.clos([[52, -520], [78.7, -520], [78.7, -400], [52, -400]]), 0, 48), 'galva', gPo, { ar: false });
    [-532, -400].forEach(function (y) { H.p(tour(K.clos([[54, y], [76, y], [76, y + 12], [54, y + 12]]), 0, 40), 'cuivre', gPo, { ar: false }); });
    var col = H.tubeEp([[70, -562], [98, -560], [XP, -545], [XP, -330], [XP, -296]], 24, 18, 'fonteNoire', gPo, { ray: 18 });
    H.corps([[27, -330], [27, -298]], [[20.6, -330], [20.6, -298]], 'y', 'fonteNoire', gPo, [], { t: [XP, 0, 0], seg: 32 });
    H.e(K.tube([[-50, -324], [-50, -292], [-32, -272], [32, -272], [50, -292], [50, -324]], 6, 40, 10), 'acier', gPo, { ar: false });
    H.e(K.cyl(9, 20, 'y', 16), 'caout', gPo, { pos: [-40, -316, -30], ar: false });
    var gMq = new T.Group(); gPo.add(gMq); K.amovibles.push(gMq);
    H.marqueCyl(gMq, 'POMPE SUBMERSIBLE', 85.4, -430, 16, 1.6, '#c9ced3');
    var rI = new T.Group(); rI.position.set(0, -562, 0); gPo.add(rI);
    H.e(K.tour([[0, -14], [16, -14], [18, -8], [12, 14], [0, 16]], 'y', 24), 'noryl', rI, { ar: false });
    for (j = 0; j < 6; j++) { var gv = new T.Group(); gv.rotation.y = j * PI / 3; rI.add(gv); H.e(K.boite(56, 22, 4), 'noryl', gv, { pos: [42, -1, 0], ar: false }); }
    H.e(K.cyl(9, 210, 'y', 12), 'acier', rI, { pos: [0, 105, 0], ar: false });
    H.e(K.cyl(46, 112, 'y', 32), 'acier', rI, { pos: [0, 102, 0], ar: false });
    K.mobile(gPo, [[.1, .6, 0, 560, 0], [.5, .95, -380, 0, 300]]);

    /* ---------- flotteur à tige (laissé entier) ---------- */
    var gFl = P('flotteur'), XF = -122;
    H.e(H.bois(-140, -372, -84.7, -330, 5, 40, 2), 'plastGris', gFl);
    var tI = new T.Group(), fI = new T.Group(); gFl.add(tI); gFl.add(fI);
    H.e(K.cyl(3.5, 310, 'y', 10), 'inox', tI, { pos: [XF, -415, 0], ar: false });
    [-498, -262].forEach(function (y) { H.e(K.cyl(9, 8, 'y', 14), 'plastGris', tI, { pos: [XF, y, 0], ar: false }); });
    H.e(K.tour(K.clos([[5, -35], [26, -35], [32, -28], [32, 28], [26, 35], [5, 35]]), 'y', 32).translate(XF, 0, 0), 'plastBlanc', fI);
    K.mobile(gFl, [[.1, .6, 0, 560, 0], [.5, .95, -380, 0, 300]]);

    /* ---------- refoulement PVC 1 1/2 po, clapet de retenue, sortie dehors ---------- */
    var gRf = P('refoulement');
    var bas = H.tubeEp([[XP, -298.3], [XP, 126]], 24.15, 20.45, 'plastBlanc', gRf, { rad: 16 });
    var haut = H.tubeEp([[XP, 254], [XP, YH], [860, YH], [860, YX], [1560, YX]], 24.15, 20.45, 'plastBlanc', gRf, { ray: 60, rad: 16 });
    K.mobile(gRf, []);
    var gCl = P('clapet');
    H.corps([[27, 112], [31, 122], [31, 140], [40, 155], [40, 225], [31, 240], [31, 258], [27, 268]], [[24.4, 112], [24.4, 140], [34, 158], [34, 222], [24.4, 240], [24.4, 268]], 'y', 'plastGris', gCl, [], { t: [XP, 0, 0], seg: 40 });
    var cP = new T.Group(); cP.position.set(XP - 29, 156, 0); gCl.add(cP);
    H.e(K.tour([[0, -3], [29, -3], [29, 2], [0, 2]], 'y', 28).translate(29, 0, 0), 'caout', cP, { ar: false });
    H.e(K.tour([[0, 2], [16, 2], [16, 7], [0, 7]], 'y', 20).translate(29, 0, 0), 'acier', cP, { ar: false });
    H.e(K.cyl(2.5, 30, 'z', 8), 'acier', cP, { ar: false });
    H.marque(gCl, 'CLAPET', XP, 196, 40.4, 50, 10, '#2b3440');
    K.mobile(gCl, [[.2, .85, 0, 0, 260]]);

    /* ---------- prise de courant et cordon de la pompe ---------- */
    var gPr = P('prise'), ZP = -200;
    H.e(H.bois(586, 420, 600.3, 540, 3, 70, 1), 'plastBlanc', gPr, { pos: [0, 0, ZP] });
    [455, 505].forEach(function (y) { H.e(K.boite(1, 26, 22), 'noirMat', gPr, { pos: [585.6, y, ZP], ar: false }); });
    H.e(K.boite(20, 30, 26), 'noirMat', gPr, { pos: [576, 505, ZP], ar: false });
    var cord = H.fil(gPr, [[-40, -306, -30], [-50, -150, -45], [-60, 20, -60], [-60, 160, -80], [200, 420, -170], [566, 505, ZP]], 4, '#202326', 40);
    K.mobile(gPr, []);

    H.anc(gDa, -700, 0, 0); H.anc(gGr, -700, -500, 0); H.anc(gMu, 600, 800, 0); H.anc(gSo, 1200, 900, 0); H.anc(gFo, 235, -450, 0); H.anc(gCo, -200, 13, 0);
    H.anc(gDr, -700, -200, 0); H.anc(gPo, 60, -450, 0); H.anc(gFl, XF - 32, -400, 0); H.anc(gRf, XP, 700, 0); H.anc(gCl, XP + 40, 190, 0); H.anc(gPr, 586, 480, ZP);
    H.cadre('tout', [-950, -760, -300, 1650, 1460, 300]); H.cadre('fosse', [-330, -640, -200, 380, 120, 200]); H.cadre('pompe', [-200, -620, -100, 200, -240, 100]);
    H.cadre('clapet', [-20, -80, -60, 260, 340, 60]); H.cadre('dehors', [380, 800, -150, 1650, 1460, 150]); H.cadre('drain', [-950, -480, -150, 260, 60, 150]);
    H.cadre('cycle', [-330, -640, -200, 650, 560, 200]);
    return K.fin({ k: k, XP: XP, XF: XF, YH: YH, YX: YX, roueIn: rI, tigeIn: tI, flotteurIn: fI, clapetIn: cP, cordon: cord });
  }

  var FABRIQUES = { 'chauffe-eau': chauffeeau, 'toilette': toilette, 'puisard': puisard };
  C3.pieces = Object.freeze({ construire: function (E, id) { return FABRIQUES[id](E); }, IDS: Object.keys(FABRIQUES) });
})(Ventilation3D);
