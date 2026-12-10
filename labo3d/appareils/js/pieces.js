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
      jaune: [{ color: 0xe5bf2a, roughness: .45 }, 0xf0d466],
      alu: [{ color: 0xb9c0c7, roughness: .35, metalness: .85 }, 0xcfd4d9],
      roc: [{ color: 0x6f7378, roughness: .95, bumpMap: BR, bumpScale: .06 }, 0x8f9398],
      sel: [{ color: 0xf4f4f0, roughness: .95, bumpMap: BR, bumpScale: .08 }, 0xe6e6e0],
      fibre: [{ color: 0x2f5d8c, roughness: .35, clearcoat: .5, clearcoatRoughness: .3 }, 0x8fa6bd, true],
      tole: [{ color: 0x6d747b, roughness: .4, metalness: .6 }, 0x9aa1a8],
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

  // ===== APPAREIL : chauffe-eau au gaz naturel =====
  /* Chauffe-eau au gaz à réservoir, 40 gal, évacuation naturelle. Axe Y, plancher à y = 0. Carneau central (tube de
     fumée) avec chicane ; brûleur sous la cuve, dans la chambre de combustion ; valve à gaz combinée à gauche (−X) ;
     coupe-tirage (hotte) et évent sur le dessus ; soupape T et P et vidange à droite (+X). Plan de coupe Z = 0. */
  function chauffeeauGaz(E) {
    var k = .055, H = plomb(E, 0, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XC = 110, XA = -160, YTP = 1180, YV = 380, YS = 440, j;
    function P(id) { return K.piece(id, S); }
    function tuyY(x, y0, y1, ro, ri, nom, par) { return H.corps([[ro, y0], [ro, y1]], [[ri, y0], [ri, y1]], 'y', nom, par, [], { t: [x, 0, 0], seg: 28 }); }
    function bague(axe, a, b, ro, ri, nom, par, t) { return H.corps([[ro, a], [ro, b]], [[ri, a], [ri, b]], axe, nom, par, [], { t: t, seg: 28 }); }
    function yE(r) { return 1250 + 62 * Math.sqrt(Math.max(0, 1 - r * r / 41209)); }
    function yI(r) { return 1250 + 59 * Math.sqrt(Math.max(0, 1 - r * r / 40000)); }
    function bande(rc, rp, ang) { return [yI(rc + rp + 2) - 1, yE(Math.max(0, rc - rp - 2)) + 1, ang, H.al(rp + 1, rc)]; }
    var dE = [], dI = [];
    for (j = 0; j <= 8; j++) { var t = Math.acos(52 / 203) * j / 8; dE.push([203 * Math.cos(t), 1250 + 62 * Math.sin(t)]); }
    for (j = 0; j <= 8; j++) { var t2 = Math.acos(52 / 200) * j / 8; dI.push([200 * Math.cos(t2), 1250 + 59 * Math.sin(t2)]); }
    var cuvExt = [[203, 300]].concat(dE), cuvInt = [[200, 303]].concat(dI);

    /* ---------- cuve (paroi, dôme, fond bombé) et carneau ---------- */
    var gCu = P('cuve');
    H.corps(cuvExt, cuvInt, 'y', 'email', gCu, H.trous([bande(XC, 13.5, 90), bande(XC, 13.5, 270), bande(-XA, 24, 270),
      [YTP - 14, YTP + 14, 90, H.al(12, 203)], [YV - 14, YV + 14, 90, H.al(12, 203)], [YS - 11, YS + 11, 270, H.al(10, 203)]]), { seg: 56 });
    H.p(K.tour(K.clos([[52.3, 340], [100, 334], [150, 322], [199.7, 303.3], [199.7, 306.5], [150, 325], [100, 337], [52.3, 343]]), 'y', 56), 'email', gCu, { ar: false });
    [-XC, XC].forEach(function (x) { tuyY(x, yI(XC) - 8, yE(XC) + 8, 20, 13, 'acier', gCu); });
    tuyY(XA, yI(-XA) - 8, yE(-XA) + 8, 32, 23.4, 'acier', gCu);
    [YTP, YV].forEach(function (y) { bague('x', 196, 218, 18, 10.6, 'acier', gCu, [0, y, 0]); });
    K.mobile(gCu, []);
    var gCa = P('carneau');
    H.corps([[51, 300], [51, 1430]], [[48, 300], [48, 1430]], 'y', 'acier', gCa, [], { seg: 32 });
    K.mobile(gCa, []);
    var gCh = P('chicane'), cp = [], ci = [], n = 160;
    for (j = 0; j <= n; j++) { var y = 430 + 990 * j / n, a = (y - 430) / 260 * 2 * PI, c = Math.cos(a), s = Math.sin(a); cp.push(-44 * c, y, -44 * s, 44 * c, y, 44 * s); }
    for (j = 0; j < n; j++) { var b0 = j * 2; ci.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); }
    var gb = new T.BufferGeometry(); gb.setIndex(ci); gb.setAttribute('position', new T.Float32BufferAttribute(cp, 3)); gb.computeVertexNormals();
    H.M(gb, H.mat({ color: H.C(0x8a8f94), roughness: .55, metalness: .7, side: T.DoubleSide }), gCh, null, false);
    H.e(K.boite(110, 4, 8), 'acier', gCh, { pos: [0, 1432, 0], ar: false });
    K.mobile(gCh, [[.1, .8, 0, 0, 520]]);

    /* ---------- isolant, chambre de combustion, jaquette, trappe ---------- */
    var gIs = P('isolant'), aD = H.al(85, 228);
    H.corps([[252.7, 36.3], [252.7, 1405]], [[202.3, 36.3], [202.3, 299.7], [203.3, 300]].concat(dE.map(function (p) { return [p[0] + .3, p[1]]; })).concat([[56, yE(52) + .2], [56, 1405]]), 'y', 'mousse', gIs,
      H.trous([[80, 250, 270, aD]]), { seg: 48 });
    K.mobile(gIs, [[.08, .8, 760, 0, 0]]);
    var gChb = P('chambre');
    H.corps([[202, 36.3], [202, 299.5]], [[200, 36.3], [200, 299.5]], 'y', 'galva', gChb, H.trous([[85, 245, 270, H.al(80, 200)]]), { seg: 48 });
    H.p(K.tour([[0, 30], [252.6, 30], [252.6, 36], [0, 36]], 'y', 48), 'galva', gChb, { ar: false });
    [30, 150, 270].forEach(function (d) { var r = d * PI / 180; H.p(K.cyl(12, 30, 'y', 12), 'acier', gChb, { pos: [200 * Math.sin(r), 15, 200 * Math.cos(r)], ar: false }); });
    K.mobile(gChb, []);
    var gJa = P('jaquette');
    H.corps([[255, 30], [255, 1405]], [[253, 30], [253, 1405]], 'y', 'jaquette', gJa, H.trous([[75, 255, 270, H.al(80, 254)], [YTP - 15, YTP + 15, 90, H.al(15, 254)], [YV - 15, YV + 15, 90, H.al(15, 254)], [YS - 11, YS + 11, 270, H.al(10, 254)]]), { seg: 56 });
    var cerc = []; for (j = 0; j < 64; j++) cerc.push([256 * Math.sin(j / 64 * 2 * PI), 256 * Math.cos(j / 64 * 2 * PI)]);
    H.planche(cerc, [[-XC, 0, 15], [XC, 0, 15], [XA, 0, 26], [0, 0, 56]], 1405.3, 1410, 'jaquette', gJa);
    var aT = H.al(88, 255);
    H.p(H.tourPhi(K.clos([[255.3, 68], [257.4, 68], [257.4, 262], [255.3, 262]]), 'y', 270 - aT, 270 + aT, 56), 'jaquette', gJa, { ar: 30 });
    var gMq = new T.Group(); gJa.add(gMq); K.amovibles.push(gMq);
    H.marqueCyl(gMq, 'CHAUFFE-EAU AU GAZ NATUREL', 255.4, 820, 30, 1.6, '#2b3440');
    H.marqueCyl(gMq, '180 L · ÉVACUATION NATURELLE', 255.4, 778, 22, 1.3, '#4b5661');
    K.mobile(gJa, [[.08, .8, -760, 0, 0]]);

    /* ---------- brûleur, veilleuse, thermocouple, allumeur ---------- */
    var gBr = P('bruleur');
    H.p(K.tour([[0, 108], [70, 108], [84, 116], [86, 124], [80, 127], [0, 127]], 'y', 40), 'fonteNoire', gBr, { ar: 30 });
    for (j = 0; j < 24; j++) { var aa = j / 24 * 2 * PI; H.e(K.boite(6, 1.6, 2.4), 'noirMat', gBr, { pos: [76 * Math.sin(aa), 124.6, 76 * Math.cos(aa)], ar: false }).rotation.y = aa; }
    H.e(K.tube([[-290, 375], [-290, 160], [-260, 120], [-150, 118], [-88, 118]], 6, 40, 10), 'alu', gBr, { ar: false });
    var fl = new T.Group(); fl.position.y = 126; gBr.add(fl);
    var mF = K.matiere(new T.MeshBasicMaterial({ color: 0x2f6fe0, transparent: true, opacity: .8, depthWrite: false, toneMapped: false }), false);
    var mF2 = K.matiere(new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: .6, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), false);
    var flammes = [];
    for (j = 0; j < 18; j++) { var af = j / 18 * 2 * PI, f = new T.Mesh(new T.ConeGeometry(6, 40, 8, 1, true), mF); f.geometry.translate(0, 20, 0); f.position.set(74 * Math.sin(af), 0, 74 * Math.cos(af)); f.raycast = function () {}; fl.add(f); flammes.push(f); }
    var fc = new T.Mesh(new T.ConeGeometry(18, 70, 10, 1, true), mF2); fc.geometry.translate(0, 35, 0); fc.raycast = function () {}; fl.add(fc); flammes.push(fc);
    K.mobile(gBr, [[.1, .8, 0, 0, 360]]);
    var gVe = P('veilleuse');
    H.e(K.tube([[-284, 375], [-284, 170], [-250, 152], [-140, 150], [-104, 150]], 2.6, 40, 8), 'alu', gVe, { ar: false });
    H.e(K.tube([[-278, 375], [-278, 180], [-246, 164], [-140, 160], [-100, 158]], 2.6, 40, 8), 'cuivre', gVe, { ar: false });
    H.e(K.tube([[-300, 380], [-300, 190], [-262, 140], [-140, 142], [-104, 141]], 1.6, 40, 6), 'plastBlanc', gVe, { ar: false });
    H.e(K.tour([[0, -10], [6, -10], [8, 8], [5, 10], [0, 10]], 'x', 14).translate(0, 150, 0), 'acier', gVe, { pos: [-98, 0, 0], ar: false });
    H.e(K.cyl(2.6, 14, 'x', 8), 'cuivre', gVe, { pos: [-93, 158, 0], ar: false });
    var mP = K.matiere(new T.MeshBasicMaterial({ color: 0x5ab0ff, transparent: true, opacity: .85, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false }), false);
    var pil = new T.Mesh(new T.ConeGeometry(4, 22, 8, 1, true), mP); pil.geometry.translate(0, 11, 0); pil.position.set(-86, 152, 0); pil.raycast = function () {}; gVe.add(pil);
    K.mobile(gVe, [[.1, .8, 0, 0, 360]]);

    /* ---------- valve à gaz combinée, conduite de gaz et robinet ---------- */
    var gVg = P('valveGaz');
    H.e(H.bois(-334, 375, -258, 505, 9, 100, 3), 'noirMat', gVg);
    H.e(K.tour([[0, -348], [24, -348], [26, -338], [0, -334]], 'x', 28).translate(0, 468, 0), 'rougeV', gVg, { ar: false });
    H.e(K.boite(4, 30, 7), 'plastBlanc', gVg, { pos: [-349, 468, 0], ar: false });
    H.e(K.tour([[0, -344], [13, -344], [14, -336], [0, -334]], 'x', 20).translate(0, 412, 0), 'plastGris', gVg, { ar: false });
    H.e(K.cyl(6, 14, 'x', 12), 'rougeV', gVg, { pos: [-341, 390, 38], ar: false });
    H.e(K.cyl(8, 120, 'x', 12), 'cuivre', gVg, { pos: [-198, YS, 0], ar: false });
    var fV = new T.Group(); fV.position.set(-334.6, 0, 0); fV.rotation.y = -PI / 2; gVg.add(fV);
    H.marque(fV, 'VEILLEUSE', 0, 432, .3, 50, 8, '#e9edf1'); H.marque(fV, 'ARRÊT', -32, 412, .3, 26, 7, '#e9edf1'); H.marque(fV, 'MARCHE', 34, 412, .3, 32, 7, '#e9edf1');
    H.marque(fV, 'TEMPÉRATURE', 0, 496, .3, 60, 8, '#e9edf1');
    K.mobile(gVg, [[.1, .8, -200, 0, 0], [.45, .9, 0, 0, 380]]);
    var gCg = P('conduiteGaz');
    H.tubeEp([[-294, 1120], [-294, 506]], 10.7, 8, 'fonteNoire', gCg, { rad: 16 });
    H.corps([[13, 760], [16, 766], [16, 814], [13, 820]], [[8.2, 760], [8.2, 820]], 'y', 'laiton', gCg, [], { t: [-294, 0, 0], seg: 24 });
    H.e(H.bois(-342, 784, -312, 796, 3, 14, 1), 'jaune', gCg);
    K.mobile(gCg, [[.1, .8, -200, 0, 0], [.45, .9, 0, 0, 380]]);

    /* ---------- coupe-tirage (hotte), évent ---------- */
    var gHo = P('hotte');
    H.corps([[142, 1450], [142, 1490], [72, 1540], [70, 1570]], [[139, 1450], [139, 1489], [69, 1538], [67, 1570]], 'y', 'galva', gHo, [], { seg: 48 });
    [30, 150, 270].forEach(function (d) { var r = d * PI / 180; H.e(K.boite(14, 44, 2), 'galva', gHo, { pos: [138 * Math.sin(r), 1430, 138 * Math.cos(r)], ar: false }).rotation.y = r; });
    K.mobile(gHo, [[.1, .8, 0, 230, 0]]);
    var gEv = P('event');
    H.corps([[72, 1555], [72, 1780]], [[70.3, 1555], [70.3, 1780]], 'y', 'galva', gEv, [], { seg: 40 });
    K.mobile(gEv, [[.1, .8, 0, 330, 0]]);

    /* ---------- eau froide (robinet), tube plongeur, eau chaude, anode ---------- */
    function ligne(par, x) {
      tuyY(x, yI(XC) - 14, 1420, 13.3, 10.6, 'galva', par);
      H.corps([[16.5, 1414], [19, 1418], [19, 1444], [16.5, 1448]], [[10.6, 1414], [10.6, 1448]], 'y', 'laiton', par, [], { t: [x, 0, 0], seg: 28 });
    }
    var gEn = P('entree');
    ligne(gEn, -XC); tuyY(-XC, 1440, 1520, 11.1, 9.9, 'cuivre', gEn); tuyY(-XC, 1576, 1780, 11.1, 9.9, 'cuivre', gEn);
    H.corps([[13.5, 1508], [16, 1513], [23, 1530], [23, 1566], [16, 1583], [13.5, 1588]], [[11.2, 1508], [11.2, 1525], [17.6, 1534], [17.6, 1562], [11.2, 1571], [11.2, 1588]], 'y', 'laiton', gEn, [], { t: [-XC, 0, 0], seg: 28 });
    H.e(H.bois(-XC - 47, 1518, -XC - 41, 1606, 3, 14, 1), 'rougeV', gEn);
    H.e(K.cyl(4, 26, 'x', 12), 'acier', gEn, { pos: [-XC - 30, 1548, 0], ar: false });
    K.mobile(gEn, [[.1, .8, 0, 260, 0]]);
    var gTP = P('tubePlongeur');
    H.corps([[10.2, 450], [10.2, 1418]], [[8.5, 450], [8.5, 1418]], 'y', 'plastBlanc', gTP, [], { t: [-XC, 0, 0], seg: 20 });
    K.mobile(gTP, [[.1, .8, 0, 260, 0], [.4, .95, -60, 0, 480]]);
    var gSo = P('sortie');
    ligne(gSo, XC); tuyY(XC, 1440, 1780, 11.1, 9.9, 'cuivre', gSo);
    K.mobile(gSo, [[.1, .8, 0, 260, 0]]);
    var gAn = P('anode'), yA = yE(-XA - 24) + 6;
    H.e(H.hexa([[0, yA], [19, yA], [19, yA + 14], [0, yA + 14]], 'y').translate(XA, 0, 0), 'acier', gAn, { ar: 20 });
    H.e(K.tour([[0, yI(-XA) - 10], [23, yI(-XA) - 10], [23, yA], [0, yA]], 'y', 24).translate(XA, 0, 0), 'acier', gAn, { ar: false });
    H.e(K.tour([[0, 396], [7, 397], [10.5, 402], [10.5, yI(-XA) - 10], [0, yI(-XA) - 10]], 'y', 20).translate(XA, 0, 0), 'magnesium', gAn, { ar: false });
    K.mobile(gAn, [[.1, .8, 0, 260, 0], [.4, .95, -40, 0, 480]]);

    /* ---------- soupape T et P, vidange ---------- */
    var gSp = P('soupape'), XS = 287;
    bague('x', 200, 262, 13, 8.5, 'laiton', gSp, [0, YTP, 0]);
    H.corps([[13, 258], [20, 262], [24, 272], [24, 300], [18, 308], [0, 310]], [[8.5, 258], [8.5, 264], [17, 270], [17, 298], [0, 302]], 'x', 'laiton', gSp, [[278, 297, H.sauf(90, H.al(10.5, 17))]], { t: [0, YTP, 0], seg: 28 });
    H.corps([[14.5, 1110], [14.5, YTP - 16]], [[10.5, 1110], [10.5, YTP - 16]], 'y', 'laiton', gSp, [], { t: [XS, 0, 0], seg: 24 });
    H.e(K.tour([[0, 60], [5, 62], [5, 205], [0, 205]], 'x', 14).translate(0, YTP, 0), 'cuivre', gSp, { ar: false });
    var gLe = new T.Group(); gLe.position.set(300, YTP + 26, 0); gSp.add(gLe); H.e(H.bois(-6, -3, 54, 3, 2, 16, .8), 'laiton', gLe);
    tuyY(XS, 150, 1112, 11.1, 9.9, 'cuivre', gSp);
    K.mobile(gSp, [[.1, .75, 180, 0, 0], [.4, .9, 0, 0, 350]]);
    var gVi = P('vidange'), XV = 274;
    bague('x', 200, 252, 13, 9, 'plastBlanc', gVi, [0, YV, 0]);
    H.corps([[13, 248], [19, 252], [19, 292], [12, 298], [0, 300]], [[9, 248], [9, 256], [14, 260], [14, 288], [0, 292]], 'x', 'plastBlanc', gVi, [[264, 284, H.sauf(90, H.al(9, 14))]], { t: [0, YV, 0], seg: 24 });
    H.corps(K.filet(13, YV - 60, YV - 24, 3, 1).concat([[13, YV - 13]]), [[9, YV - 60], [9, YV - 13]], 'y', 'plastBlanc', gVi, [], { t: [XV, 0, 0], seg: 20 });
    H.e(K.tour([[0, 300], [8, 300], [8, 306], [17, 308], [17, 322], [0, 324]], 'x', 20).translate(0, YV, 0), 'plastBlanc', gVi);
    K.mobile(gVi, [[.1, .75, 150, 0, 0], [.4, .9, 0, 0, 350]]);

    H.anc(gCu, 150, 900, 0); H.anc(gCa, 0, 1000, 0); H.anc(gCh, 30, 800, 0); H.anc(gIs, 228, 700, 0); H.anc(gChb, 200, 200, 0); H.anc(gJa, 255, 560, 0);
    H.anc(gBr, 70, 112, 0); H.anc(gVe, -98, 160, 0); H.anc(gVg, -300, 505, 0); H.anc(gCg, -294, 1000, 0); H.anc(gHo, 140, 1480, 0); H.anc(gEv, 72, 1700, 0);
    H.anc(gEn, -XC - 44, 1560, 0); H.anc(gTP, -XC, 700, 0); H.anc(gSo, XC, 1700, 0); H.anc(gAn, XA, 600, 0); H.anc(gSp, 300, YTP + 20, 0); H.anc(gVi, 315, YV, 0);
    H.cadre('tout', [-360, 0, -300, 340, 1790, 300]); H.cadre('cuve', [-360, 0, -260, 340, 1460, 260]); H.cadre('bas', [-360, 0, -150, 300, 560, 150]);
    H.cadre('haut', [-300, 1150, -160, 320, 1790, 160]); H.cadre('valve', [-380, 80, -120, -60, 560, 120]);
    return K.fin({ k: k, flammes: flammes, pilote: pil, cuvInt: cuvInt, XC: XC });
  }

  // ===== APPAREIL : chauffe-eau instantané =====
  /* Chauffe-eau instantané (sans réservoir) au gaz, à condensation, fixé au mur (mur derrière, à z = −150).
     Le plan de coupe Z = 0 enlève le couvercle avant. De bas en haut : raccords et robinets d'entretien, détecteur
     de débit, valve à gaz et ventilateur, brûleur, échangeur primaire (cuivre à ailettes), bac de condensat,
     échangeur secondaire (inox), collecteur de fumée et évent concentrique. Eau froide → secondaire → primaire → chaude. */
  function instantane(E) {
    var k = .075, H = plomb(E, 0, k), K = H.K, T = K.T, PI = K.PI, S = H.S, j;
    function P(id) { return K.piece(id, S); }
    var CTR = H.seOut(0, 225, 128, .25, 48);

    var gMu = P('mur'); H.p(K.boite(900, 1500, 14), 'gypse', gMu, { pos: [0, 750, -158] });
    /* ---------- boîtier ---------- */
    var gBo = P('boitier'), SE = function (y, sx, sz) { return [1, y, 0, sx, sz, .25]; };
    H.corpsX([SE(300, 225, 128), SE(1000, 225, 128)], [SE(300, 222.5, 125.5), SE(1000, 222.5, 125.5)], 'jaquette', gBo, [], { seg: 44 });
    H.planche(CTR, [[0, 0, 64.5]], 1000.3, 1005, 'jaquette', gBo);
    H.planche(CTR, [[175, 0, 12.5], [-130, 0, 12.5], [60, 0, 12.5], [110, 0, 9.5]], 295, 299.7, 'jaquette', gBo);
    function paroi(x, y0, y1, trous, par) {
      var s = new T.Shape(); s.moveTo(-100, y0); s.lineTo(100, y0); s.lineTo(100, y1); s.lineTo(-100, y1); s.lineTo(-100, y0);
      trous.forEach(function (y) { s.holes.push(H.rond(0, y, 9.3)); });
      var g = new T.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false, curveSegments: 12 }); g.rotateY(PI / 2); g.translate(x - 3, 0, 0); return H.p(g, 'tole', par, { ar: 30 });
    }
    paroi(-153, 436, 760, [720, 570], gBo); paroi(153, 436, 760, [], gBo);
    H.p(K.boite(300, 324, 5), 'tole', gBo, { pos: [0, 598, -103] });
    H.planche([[-156, -100], [156, -100], [156, 100], [-156, 100]], [[-60, 0, 19.3]], 430, 436, 'tole', gBo);
    var gMq = new T.Group(); gBo.add(gMq); K.amovibles.push(gMq);
    H.marque(gMq, 'CHAUFFE-EAU INSTANTANÉ', 0, 900, 129, 260, 22, '#2b3440'); H.marque(gMq, 'À CONDENSATION', 0, 870, 129, 170, 16, '#4b5661');
    K.mobile(gBo, []); K.mobile(gMu, []);

    /* ---------- détecteur de débit (turbine) ---------- */
    var gDe = P('detecteur');
    H.corps([[19, 326], [19, 394]], [[12.5, 326], [12.5, 394]], 'y', 'laiton', gDe, [], { t: [175, 0, 0], seg: 28 });
    var tu = new T.Group(); tu.position.set(175, 360, 0); gDe.add(tu);
    H.e(K.cyl(3, 40, 'y', 10), 'inox', tu, { ar: false });
    for (j = 0; j < 4; j++) { var gb = new T.Group(); gb.rotation.y = j * PI / 2; tu.add(gb); var bl = H.e(K.boite(18, 22, 1.6), 'noryl', gb, { pos: [5.5, 0, 0], ar: false }); bl.rotation.x = .5; }
    H.e(K.boite(22, 26, 30), 'noirMat', gDe, { pos: [203, 360, 0] });
    H.fil(gDe, [[214, 372, -20], [214, 975, -115], [-165, 960, -115]], 2, '#3b3f45', 30);
    K.mobile(gDe, [[.1, .8, 0, 0, 260]]);

    /* ---------- échangeurs : secondaire (inox, condensation) puis primaire (cuivre à ailettes) ---------- */
    var cold = [[175, 120], [175, 326]], riser = [[175, 394], [200, 430], [200, 860], [175, 870]];
    var gTy = P('tuyauterie');
    var tFroid = H.tubeEp(cold, 11, 9.4, 'cuivre', gTy, { rad: 16 }), tRis = H.tubeEp(riser, 9, 7.4, 'cuivre', gTy, { ray: 16, rad: 14 });
    var tDesc = H.tubeEp([[-175, 790], [-200, 770], [-200, 730], [-175, 720]], 9, 7.4, 'cuivre', gTy, { ray: 14, rad: 14 });
    var tChaud = H.tubeEp([[-175, 570], [-200, 540], [-200, 330], [-130, 296], [-130, 120]], 11, 9.4, 'cuivre', gTy, { ray: 26, rad: 16 });
    K.mobile(gTy, []);
    var gSe = P('echSec');
    var sec = H.tubeEp([[175, 870], [-130, 870], [-130, 830], [130, 830], [130, 790], [-175, 790]], 8, 6.6, 'inox', gSe, { ray: 18, rad: 12, seg: 90 });
    paroi(-153, 760.3, 900, [790], gSe); paroi(153, 760.3, 900, [870], gSe);
    H.p(K.boite(300, 150, 5), 'tole', gSe, { pos: [0, 825, -103] });
    K.mobile(gSe, [[.1, .8, 0, 0, 300]]);
    var gPr = P('echPrim');
    var prim = H.tubeEp([[-175, 720], [130, 720], [130, 670], [-130, 670], [-130, 620], [130, 620], [130, 570], [-175, 570]], 9, 7.5, 'cuivre', gPr, { ray: 18, rad: 12, seg: 110 });
    var sf = new T.Shape(); sf.moveTo(-80, 552); sf.lineTo(80, 552); sf.lineTo(80, 738); sf.lineTo(-80, 738); sf.lineTo(-80, 552);
    [570, 620, 670, 720].forEach(function (y) { sf.holes.push(H.rond(0, y, 9.3)); });
    var gF = new T.ExtrudeGeometry(sf, { depth: 1.2, bevelEnabled: false, curveSegments: 10 }); gF.rotateY(PI / 2);
    for (j = 0; j < 20; j++) H.p(gF, 'cuivre', gPr, { pos: [-114 + j * 12, 0, 0], ar: false });
    K.mobile(gPr, [[.1, .8, 0, 0, 380]]);

    /* ---------- bac de condensat, siphon, tube ; neutraliseur ---------- */
    var gCd = P('condensat');
    H.planche([[-150, -100], [150, -100], [150, 100], [-150, 100]], [[0, 0, 60]], 750.3, 757, 'inox', gCd);
    var tCd = H.tubeEp([[160, 752], [166, 700], [166, 360], [150, 330], [130, 330], [118, 350], [110, 330], [110, 296], [110, 250], [200, 150]], 7, 5.2, 'pe', gCd, { ray: 12, rad: 12 });
    K.mobile(gCd, [[.1, .8, 0, 0, 200]]);
    var gNe = P('neutraliseur');
    H.corps([[0, 200], [45, 200], [45, 430]], [[0, 204], [41.5, 204], [41.5, 426]], 'x', 'plastBlanc', gNe, [], { t: [0, 120, 0], seg: 32 });
    H.p(K.tour([[0, 426], [45, 426], [45, 430], [0, 430]], 'x', 32).translate(0, 120, 0), 'plastBlanc', gNe, { ar: false });
    for (j = 0; j < 46; j++) { var ch = H.e(new T.IcosahedronGeometry(7 + (j % 3) * 2, 0), 'beton', gNe, { pos: [212 + (j * 37 % 205), 92 + (j * 13 % 22), -6 - (j * 23 % 30)], ar: false }); ch.rotation.set(j, j * 2, 0); }
    var tNe = H.tubeEp([[430, 120], [470, 118], [490, 80], [490, 40]], 7, 5.2, 'pe', gNe, { ray: 16, rad: 12 });
    H.corps([[40, -20], [40, 20]], [[34, -20], [34, 20]], 'y', 'abs', gNe, [], { t: [490, 0, 0], seg: 28 });
    K.mobile(gNe, [[.1, .8, 0, 0, 200]]);

    /* ---------- brûleur, ventilateur, valve à gaz ---------- */
    var gBr = P('bruleur');
    H.p(H.bois(-132, 452, 132, 478, 6, 150, 2), 'inox', gBr);
    var fl = new T.Group(); fl.position.y = 478; gBr.add(fl);
    var mF = K.matiere(new T.MeshBasicMaterial({ color: 0x2f6fe0, transparent: true, opacity: .8, depthWrite: false, toneMapped: false }), false), flammes = [];
    for (j = 0; j < 22; j++) { var f = new T.Mesh(new T.ConeGeometry(5, 34, 7, 1, true), mF); f.geometry.translate(0, 17, 0); f.position.set(-115 + (j % 11) * 23, 0, j < 11 ? -10 : -50); f.raycast = function () {}; fl.add(f); flammes.push(f); }
    H.tubeEp([[-60, 432], [-60, 452]], 22, 19, 'tole', gBr, { rad: 18 });
    K.mobile(gBr, [[.1, .8, 0, 0, 300]]);
    var gVt = P('ventilateur');
    H.corps([[0, -42], [52, -42], [52, 40]], [[0, -39], [49, -39], [49, 40]], 'z', 'tole', gVt, [], { t: [-60, 380, 0], seg: 40 });
    var ro = new T.Group(); ro.position.set(-60, 380, 0); gVt.add(ro);
    for (j = 0; j < 10; j++) { var gr = new T.Group(); gr.rotation.z = j * PI / 5; ro.add(gr); H.e(K.boite(3, 26, 60), 'noryl', gr, { pos: [0, 32, -6], ar: false }); }
    H.e(K.cyl(14, 64, 'z', 16), 'noryl', ro, { pos: [0, 0, -6], ar: false });
    K.mobile(gVt, [[.1, .8, 0, 0, 300]]);
    var gVg = P('valveGaz');
    H.e(H.bois(36, 336, 96, 384, 5, 60, 2), 'noirMat', gVg);
    H.tubeEp([[60, 120], [60, 336]], 10.7, 8, 'fonteNoire', gVg, { rad: 14 });
    H.e(K.tube([[36, 372], [10, 380], [-8, 380]], 5, 16, 8), 'alu', gVg, { ar: false });
    K.mobile(gVg, [[.1, .8, 0, 0, 300]]);

    /* ---------- évent concentrique PVC (évacuation au centre, air de combustion autour) ---------- */
    var gEv = P('event');
    H.corps([[38, 902], [38, 1420]], [[35.5, 902], [35.5, 1420]], 'y', 'plastBlanc', gEv, [], { seg: 32 });
    H.corps([[64, 1005.3], [64, 1420]], [[61, 1005.3], [61, 1420]], 'y', 'plastBlanc', gEv, [], { seg: 40 });
    H.planche([[-150, -100], [150, -100], [150, 100], [-150, 100]], [[0, 0, 38.3]], 900, 905, 'tole', gEv);
    K.mobile(gEv, [[.1, .8, 0, 220, 0]]);

    /* ---------- robinets d'entretien (isolation + purge) et robinet de gaz ---------- */
    var gRo = P('robinets');
    function robinet(x, y, coul, purge) {
      H.corps([[13, y - 30], [16, y - 25], [21, y - 12], [21, y + 12], [16, y + 25], [13, y + 30]], [[9.4, y - 30], [9.4, y + 30]], 'y', 'laiton', gRo, [], { t: [x, 0, 0], seg: 28 });
      H.e(H.bois(x + 22, y - 4, x + 82, y + 4, 2, 12, 1), coul, gRo);
      H.e(K.cyl(4, 22, 'x', 10), 'acier', gRo, { pos: [x + 20, y, 0], ar: false });
      if (purge) { H.corps([[9, x - 46], [9, x - 20]], [[6, x - 46], [6, x - 20]], 'x', 'laiton', gRo, [], { t: [0, y - 18, 0], seg: 20 }); H.e(K.tour([[0, x - 58], [11, x - 58], [11, x - 44], [0, x - 44]], 'x', 20).translate(0, y - 18, 0), 'rougeV', gRo, { ar: false }); }
    }
    robinet(175, 200, 'rougeV', true); robinet(-130, 200, 'rougeV', true);
    H.corps([[13, 182], [16, 186], [16, 214], [13, 218]], [[8.2, 182], [8.2, 218]], 'y', 'laiton', gRo, [], { t: [60, 0, 0], seg: 24 }); H.e(H.bois(82, 196, 132, 204, 2, 12, 1), 'jaune', gRo);
    K.mobile(gRo, [[.1, .8, 0, -60, 260]]);

    /* ---------- carte de commande ---------- */
    var gCo = P('commande');
    H.e(H.bois(-218, 880, -165, 980, 4, 60, 2), 'fibre', gCo);
    H.e(K.boite(40, 30, 2), 'noirMat', gCo, { pos: [-191, 940, 31], ar: false });
    K.mobile(gCo, [[.1, .8, 0, 0, 260]]);

    H.anc(gBo, 225, 960, 0); H.anc(gDe, 214, 360, 0); H.anc(gSe, -130, 850, 0); H.anc(gPr, 130, 700, 0); H.anc(gCd, 166, 600, 0); H.anc(gNe, 380, 165, 0);
    H.anc(gBr, 120, 465, 0); H.anc(gVt, -100, 380, 0); H.anc(gVg, 96, 360, 0); H.anc(gEv, 64, 1300, 0); H.anc(gRo, -130, 230, 0); H.anc(gCo, -218, 940, 0); H.anc(gTy, 200, 650, 0);
    H.cadre('tout', [-260, 40, -170, 540, 1430, 140]); H.cadre('bas', [-260, 100, -130, 300, 520, 130]); H.cadre('echangeurs', [-260, 420, -130, 260, 1010, 130]);
    H.cadre('event', [-260, 700, -130, 260, 1430, 130]); H.cadre('condensat', [-60, 40, -130, 540, 800, 130]);
    return K.fin({ k: k, flammes: flammes, turbine: tu, rotor: ro, courbes: { froid: tFroid.userData.courbe, ris: tRis.userData.courbe, sec: sec.userData.courbe, desc: tDesc.userData.courbe, prim: prim.userData.courbe, chaud: tChaud.userData.courbe, cd: tCd.userData.courbe, ne: tNe.userData.courbe } });
  }

  // ===== APPAREIL : adoucisseur d'eau =====
  /* Adoucisseur à deux réservoirs. Bonbonne de résine à gauche (axe x = −230), tête de commande dessus (vanne à
     piston horizontale, à z = 0), dérivation derrière la tête ; bac à saumure à droite (axe x = 270) avec le sel,
     le puits de saumure (x = 135) et son flotteur ; drain avec garde d'air au-dessus d'un tuyau de renvoi (x = −40). */
  function adoucisseur(E) {
    var k = .06, H = plomb(E, 60 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XT = -230, XB = 270, XW = 135, YV = 1450, j;
    function P(id) { return K.piece(id, S); }
    function demi(a, b, cy, bas, rFin, n) { var o = [], i, t0 = bas ? -PI / 2 : 0, t1 = bas ? 0 : Math.acos(rFin / a); n = n || 8; for (i = 0; i <= n; i++) { var t = t0 + (t1 - t0) * i / n; o.push([a * Math.cos(t), cy + b * Math.sin(t)]); } if (bas) o[0][0] = 0; return o; }
    function sprite(col) { var t = H.toile(32, 32, function (c) { c.fillStyle = col; c.beginPath(); c.arc(16, 16, 13, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.stroke(); }); return t; }

    /* ---------- plancher, renvoi (garde d'air) ---------- */
    var gPc = P('plancher');
    H.planche([[-460, -260], [520, -260], [520, 260], [-460, 260]], [[-40, 0, 27]], -60, 0, 'beton', gPc);
    K.mobile(gPc, []);
    var gDr = P('drain');
    H.corps([[25, -60], [25, 380], [30, 386], [30, 420]], [[22, -60], [22, 380], [27, 386], [27, 420]], 'y', 'abs', gDr, [], { t: [-40, 0, 0], seg: 32 });
    var tDr = H.tubeEp([[-130, YV + 6], [-90, YV + 6], [-60, 1300], [-40, 900], [-40, 500]], 8, 6, 'pe', gDr, { ray: 50, rad: 12 });
    H.e(K.boite(30, 8, 30), 'plastGris', gDr, { pos: [-40, 540, 0], ar: false });
    K.mobile(gDr, []);

    /* ---------- bonbonne de résine (fibre de verre) et socle ---------- */
    var gBn = P('bonbonne'), ext = demi(127, 90, 110, true).concat(demi(127, 90, 1260, false, 40)), int = demi(122, 85, 110, true).concat(demi(122, 85, 1260, false, 40));
    int[0][1] = 25;
    ext[0][1] = 20;
    H.corps(ext, int, 'y', 'fibre', gBn, [], { t: [XT, 0, 0], seg: 48 });
    H.p(K.tour(K.clos([[40, 1340], [46, 1340], [46, 1388], [40, 1388]]), 'y', 32).translate(XT, 0, 0), 'fibre', gBn, { ar: false });
    H.p(K.tour(K.clos([[96, .3], [127, .3], [127, 40], [96, 40]]), 'y', 48).translate(XT, 0, 0), 'abs', gBn, { ar: false });
    var gMq = new T.Group(); gBn.add(gMq); K.amovibles.push(gMq); var mq = new T.Group(); mq.position.x = XT; gMq.add(mq);
    H.marqueCyl(mq, 'RÉSINE', 127.4, 700, 30, 1.2, '#dfe8f0');
    K.mobile(gBn, []);
    var gDi = P('distributeur');
    H.corps([[13, 70], [13, 1392]], [[10.5, 70], [10.5, 1392]], 'y', 'plastBlanc', gDi, [], { t: [XT, 0, 0], seg: 20 });
    var mPf = H.perfo({ color: H.C(0xe9e7df), roughness: .5 }, 16, 3, false);
    H.M(K.cyl(32, 50, 'y', 28, true).translate(XT, 52, 0), mPf, gDi, null, false, true);
    H.p(K.tour([[0, 24], [32, 24], [32, 27], [0, 27]], 'y', 28).translate(XT, 0, 0), 'plastBlanc', gDi, { ar: false });
    H.p(K.tour(K.clos([[10.8, 77], [32, 77], [32, 80], [10.8, 80]]), 'y', 28).translate(XT, 0, 0), 'plastBlanc', gDi, { ar: false });
    K.mobile(gDi, [[.1, .5, 0, 320, 0], [.5, .9, 0, 0, 420]]);
    /* lit de résine : billes (points) et volume ambré léger ; 2 groupes pour l'expansion en contre-lavage */
    var gRe = P('resine'), lit = new T.Group(); lit.position.set(XT, 70, 0); gRe.add(lit);
    var nb = 4200, pb = new Float32Array(nb * 3), i;
    for (i = 0; i < nb; i++) { var y = Math.random() * 930, r0 = y < 40 ? 70 + y : 118, r = Math.sqrt(Math.random()) * r0, a = PI / 2 + Math.random() * PI, rx = r * Math.sin(a), rz = r * Math.cos(a); if (Math.abs(rx) < 15 && rz > -15) rz = -15 - Math.random() * 30; pb[i * 3] = rx; pb[i * 3 + 1] = y; pb[i * 3 + 2] = Math.min(-1, rz); }
    var gp = new T.BufferGeometry(); gp.setAttribute('position', new T.BufferAttribute(pb, 3)); K.libres.push(gp);
    var mB = K.matiere(new T.PointsMaterial({ size: 9 * k, map: sprite('#d79a3a'), alphaTest: .5, transparent: false }), false);
    var billes = new T.Points(gp, mB); billes.raycast = function () {}; lit.add(billes);
    var mV = K.matiere(new T.MeshBasicMaterial({ color: H.C(0xd9a54a), transparent: true, opacity: .14, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    var vl = new T.Mesh(K.tour([[0, 0], [118, 0], [118, 930], [0, 930]], 'y', 40), mV); vl.renderOrder = 3; vl.raycast = function () {}; lit.add(vl);
    K.mobile(gRe, []);

    /* ---------- tête de commande : boîtier, vanne à piston, orifices internes, injecteur ---------- */
    var gTe = P('tete'), SE = function (y, sx, sz) { return [1, y, XT + 20, sx, sz, .35]; };
    H.corpsX([SE(1388.3, 130, 95), SE(1560, 130, 95)], [SE(1388.3, 126, 91), SE(1560, 126, 91)], 'plastGris', gTe, H.trous([[YV - 4, YV + 16, 90, 7], [YV + 52, YV + 68, 90, 6]]), { seg: 48 });
    H.planche(H.seOut(XT + 20, 129.7, 94.7, .35, 48), [], 1560.3, 1568, 'plastGris', gTe);
    H.planche(H.seOut(XT + 20, 129.7, 94.7, .35, 48), [[XT, 0, 46.5]], 1384, 1388, 'plastGris', gTe);
    H.corps([[0, -332], [26, -332], [26, -128]], [[0, -328], [22, -328], [22, -128]], 'x', 'plastBlanc', gTe, H.trous([[-280, -250, 90, H.al(10, 22)], [-248, -212, 90, H.al(13, 22)], [-301, -279, 180, H.al(10, 22)], [-181, -159, 180, H.al(10, 22)]]), { t: [0, YV, 0], seg: 32 });
    H.p(K.tour(K.clos([[22.3, -128], [26, -128], [26, -124], [22.3, -124]]), 'x', 32).translate(0, YV, 0), 'plastBlanc', gTe, { ar: false });
    var tTop = H.tubeEp([[-265, YV - 24], [-265, 1392]], 9, 7, 'plastBlanc', gTe, { rad: 12 });
    var tRis = H.tubeEp([[XT, YV - 24], [XT, 1390]], 13, 10.5, 'plastBlanc', gTe, { rad: 14 });
    var tIn = H.tubeEp([[-290, YV, -150], [-290, YV, -60], [-290, YV, -20]], 9, 7, 'plastBlanc', gTe, { rad: 12 });
    var tOut = H.tubeEp([[-170, YV, -20], [-170, YV, -60], [-170, YV, -150]], 9, 7, 'plastBlanc', gTe, { rad: 12 });
    var piston = new T.Group(); piston.position.set(0, YV, 0); gTe.add(piston);
    H.e(K.cyl(6, 180, 'x', 12), 'inox', piston, { pos: [-235, 0, 0], ar: false });
    [-300, -258, -222, -180].forEach(function (x) { H.e(K.tour(K.clos([[6, x - 4], [21.6, x - 4], [21.6, x + 4], [6, x + 4]]), 'x', 24), 'caout', piston, { ar: false }); });
    H.e(H.bois(-200, 1500, -150, 1548, 5, 40, 2), 'noirMat', gTe);
    H.e(K.boite(36, 20, 2), 'vinyle', gTe, { pos: [-175, 1528, 20.5], ar: false });
    H.e(K.tour([[0, -120], [9, -120], [9, -96], [5, -90], [5, -70], [0, -70]], 'x', 20).translate(0, YV + 60, 0), 'laiton', gTe, { ar: false });
    K.mobile(gTe, [[.1, .5, 0, 320, 0]]);
    var gDv = P('derivation');
    H.e(H.bois(-320, YV - 30, -140, YV + 30, 8, 60, 3), 'plastGris', gDv, { pos: [0, 0, -150] });
    H.e(K.cyl(18, 30, 'y', 20), 'rougeV', gDv, { pos: [-230, YV + 45, -150], ar: false });
    H.e(H.bois(-240, YV + 58, -180, YV + 66, 3, 14, 1), 'rougeV', gDv, { pos: [0, 0, -150] });
    H.e(K.tube([[-320, YV - 12, -150], [-470, YV - 12, -150]], 11, 8, 10), 'cuivre', gDv, { ar: false });
    H.e(K.tube([[-320, YV + 14, -150], [-470, YV + 14, -150]], 11, 8, 10), 'cuivre', gDv, { ar: false });
    K.mobile(gDv, [[.1, .5, 0, 320, 0], [.5, .9, -160, 0, 0]]);

    /* ---------- bac à saumure, sel, puits de saumure et flotteur, conduite de saumure ---------- */
    var gBc = P('bac');
    H.corps([[0, .3], [190, .3], [190, 950]], [[0, 5.3], [185, 5.3], [185, 950]], 'y', 'plastBlanc', gBc, [], { t: [XB, 0, 0], seg: 56 });
    var cB = []; for (j = 0; j < 56; j++) cB.push([XB + 194 * Math.sin(j / 56 * 2 * PI), 194 * Math.cos(j / 56 * 2 * PI)]);
    H.planche(cB, [[XW, 0, 41]], 950.3, 958, 'plastBlanc', gBc);
    var ns = 2600, ps = new Float32Array(ns * 3), m = 0;
    while (m < ns) { var sx = XB + (Math.random() * 2 - 1) * 180, sz = -Math.random() * 180, sy = 8 + Math.random() * 600; if ((sx - XB) * (sx - XB) + sz * sz > 178 * 178) continue; if ((sx - XW) * (sx - XW) + sz * sz < 48 * 48) continue; if (sy > 560 + 40 * Math.sin(sx * .03)) continue; ps[m * 3] = sx; ps[m * 3 + 1] = sy; ps[m * 3 + 2] = sz; m++; }
    var gs = new T.BufferGeometry(); gs.setAttribute('position', new T.BufferAttribute(ps, 3)); K.libres.push(gs);
    var sel = new T.Points(gs, K.matiere(new T.PointsMaterial({ size: 15 * k, map: sprite('#f7f7f2'), alphaTest: .5 }), false)); sel.raycast = function () {}; gBc.add(sel);
    K.mobile(gBc, []);
    var gPu = P('puitsSaumure');
    H.corps([[40, 200], [40, 965]], [[37, 200], [37, 965]], 'y', 'plastBlanc', gPu, [], { t: [XW, 0, 0], seg: 32 });
    H.M(K.cyl(40, 195, 'y', 32, true).translate(XW, 102.5, 0), H.perfo({ color: H.C(0xe9e7df), roughness: .5 }, 14, 6, false), gPu, null, false, true);
    H.e(K.cyl(4, 700, 'y', 10), 'plastGris', gPu, { pos: [XW, 400, 0], ar: false });
    H.e(H.bois(XW - 14, 40, XW + 14, 90, 4, 22, 1), 'plastGris', gPu);
    var flI = new T.Group(); gPu.add(flI);
    H.e(K.tour(K.clos([[5, -30], [22, -30], [26, -22], [26, 22], [22, 30], [5, 30]]), 'y', 24).translate(XW, 0, 0), 'plastBlanc', flI, { ar: 30 });
    var tBr = H.tubeEp([[-118, YV + 60], [-60, YV + 60], [60, 1300], [XW, 1050], [XW, 900], [XW, 90]], 6.5, 4.5, 'pe', gPu, { ray: 60, rad: 12 });
    K.mobile(gPu, [[.1, .7, 0, 0, 360]]);

    H.anc(gBn, XT + 127, 400, 0); H.anc(gRe, XT - 60, 700, 0); H.anc(gDi, XT, 200, 0); H.anc(gTe, XT + 150, 1540, 0); H.anc(gDv, -320, YV, -150); H.anc(gBc, XB + 190, 800, 0);
    H.anc(gPu, XW, 700, 0); H.anc(gDr, -40, 420, 0); H.anc(gPc, 400, -30, 0);
    H.cadre('tout', [-480, -60, -260, 520, 1580, 260]); H.cadre('bonbonne', [-400, -20, -150, -40, 1580, 150]); H.cadre('tete', [-380, 1280, -170, -60, 1580, 120]);
    H.cadre('bac', [-80, -20, -200, 480, 1500, 200]);
    return K.fin({ k: k, XT: XT, XB: XB, XW: XW, YV: YV, lit: lit, billes: billes, piston: piston, flotteurIn: flI, sprite: sprite,
      courbes: { drain: tDr.userData.courbe, saumure: tBr.userData.courbe } });
  }

  // ===== APPAREIL : pompe submersible =====
  /* Puits tubé profond en coupe (profondeur COMPRIMÉE pour le dessin) : sol (y = 0), till, roc. Pompe multicellulaire au
     fond (moteur en bas, crépine, étages roue + diffuseur), clapet de retenue, tuyau de chute, câble, adaptateur sans
     fosse sous la ligne de gel, conduite vers la maison ; au sous-sol : réservoir à vessie, pressostat, manomètre,
     boîte de commande, robinet. Puits à x = 0, mur de fondation x = 980 à 1180, plancher du sous-sol à y = −2150. */
  function submersible(E) {
    var k = .04, H = plomb(E, 3300 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, YP = -1600, XR = 1500, YT = -2110, j;
    function P(id) { return K.piece(id, S); }
    function ty(pts, x, seg) { var g = K.tour(pts, 'y', seg || 32); g.translate(x, 0, 0); return g; }

    /* ---------- sol, till, roc, mur de fondation, plancher du sous-sol ---------- */
    var gSo = P('sol'), R4 = [[-600, -300], [980, -300], [980, 300], [-600, 300]];
    H.planche(R4, [[0, 0, 86]], -1500, 0, 'terre', gSo);
    H.planche(R4, [[0, 0, 86]], -2450, -1500, 'sable', gSo);
    H.planche(R4, [[0, 0, 82]], -3300, -2450, 'roc', gSo);
    var gMu = P('mur'), sm = new T.Shape(); sm.moveTo(-300, -2250); sm.lineTo(300, -2250); sm.lineTo(300, 300); sm.lineTo(-300, 300); sm.lineTo(-300, -2250); sm.holes.push(H.rond(0, YP, 24));
    var gm = new T.ExtrudeGeometry(sm, { depth: 200, bevelEnabled: false, curveSegments: 20 }); gm.rotateY(PI / 2); gm.translate(980, 0, 0); H.p(gm, 'beton', gMu, { ar: 30 });
    H.p(K.boite(720, 100, 600), 'beton', gMu, { pos: [1540, -2200, 0] });
    var gMq = new T.Group(); gSo.add(gMq);
    H.marque(gMq, 'LIGNE DE GEL', 500, -1490, 0.3, 200, 34, '#f4efe4');
    var mL = K.matiere(new T.LineDashedMaterial({ color: 0xf4efe4, dashSize: 30, gapSize: 20 }), false), lg = new T.BufferGeometry().setFromPoints([new T.Vector3(-600, -1520, .5), new T.Vector3(980, -1520, .5)]);
    var ln = new T.Line(lg, mL); ln.computeLineDistances(); ln.raycast = function () {}; gMq.add(ln);
    H.marque(gMq, 'DESSIN COMPRIMÉ', -370, -2700, 0.3, 230, 24, '#e6e9ec');
    K.mobile(gSo, []); K.mobile(gMu, []);

    /* ---------- tubage, couvercle de puits, adaptateur sans fosse ---------- */
    var gTu = P('tubage');
    H.corps([[85, -2450], [85, 450]], [[79, -2450], [79, 450]], 'y', 'acier', gTu, [[YP - 26, YP + 26, H.sauf(90, H.al(25, 79))]], { seg: 48 });
    H.p(ty([[0, 450.3], [92, 450.3], [92, 490], [80, 520], [0, 524]], 0, 48), 'alu', gTu);
    K.mobile(gTu, []);
    var gPi = P('pitless');
    H.corps([[24, 50], [24, 78.7]], [[13.3, 50], [13.3, 78.7]], 'x', 'laiton', gPi, [], { t: [0, YP, 0], seg: 28 });
    H.corps([[24, 85.3], [24, 125]], [[13.3, 85.3], [13.3, 125]], 'x', 'laiton', gPi, [], { t: [0, YP, 0], seg: 28 });
    H.p(H.tourPhi(K.clos([[85.3, YP - 34], [93, YP - 34], [93, YP + 34], [85.3, YP + 34]]), 'y', 40, 140, 48), 'laiton', gPi, { ar: 30 });
    K.mobile(gPi, [[.1, .8, 0, 0, 380]]);

    /* ---------- pompe : moteur, crépine, étages (roue + diffuseur), tête ; clapet ---------- */
    var gPo = P('pompe');
    H.corps([[0, -3200], [48, -3198], [48, -2992]], [[0, -3194], [44, -3194], [44, -2992]], 'y', 'inox', gPo, [], { seg: 40 });
    H.p(ty(K.clos([[28, -3170], [43.7, -3170], [43.7, -3030], [28, -3030]]), 0, 32), 'galva', gPo, { ar: false });
    H.p(ty(K.clos([[0, -3165], [25, -3165], [25, -3035], [0, -3035]]), 0, 24), 'acier', gPo, { ar: false });
    H.p(ty(K.clos([[6.3, -2992], [44, -2992], [44, -2984], [6.3, -2984]]), 0, 32), 'inox', gPo, { ar: false });
    H.M(K.cyl(48, 34, 'y', 32, true).translate(0, -2966, 0), H.perfo({ color: H.C(0xc9cdd1), roughness: .35, metalness: .9 }, 20, 3, false), gPo, null, false, true);
    H.corps([[50, -2949], [50, -2650], [40, -2636], [22, -2626]], [[47, -2949], [47, -2654], [37, -2642], [16, -2632]], 'y', 'inox', gPo, [], { seg: 40 });
    var arbre = new T.Group(); gPo.add(arbre);
    H.e(K.cyl(6, 600, 'y', 10), 'inox', arbre, { pos: [0, -2930, 0], ar: false });
    for (j = 0; j < 6; j++) {
      var y0 = -2940 + j * 48;
      H.p(ty(K.clos([[16.5, y0], [46.7, y0], [46.7, y0 + 44], [43, y0 + 44], [43, y0 + 7], [16.5, y0 + 12]]), 0, 32), 'noryl', gPo, { ar: 30 });
      H.e(ty(K.clos([[6.3, y0 + 14], [38, y0 + 18], [38, y0 + 20.5], [6.3, y0 + 17]]), 0, 24), 'laiton', arbre, { ar: false });
      H.e(ty(K.clos([[16, y0 + 33], [38, y0 + 25], [38, y0 + 27.5], [16, y0 + 35.5]]), 0, 24), 'laiton', arbre, { ar: false });
      for (var v = 0; v < 6; v++) { var gv = new T.Group(); gv.rotation.y = v * PI / 3; arbre.add(gv); H.e(K.boite(24, 12, 2), 'laiton', gv, { pos: [26, y0 + 25, 0], ar: false }); }
    }
    K.mobile(gPo, [[.1, .5, 0, 0, 260], [.5, .9, -260, 0, 0]]);
    var gCl = P('clapet');
    H.corps([[19, -2627], [24, -2622], [24, -2568], [19, -2562]], [[16, -2627], [16, -2606], [20, -2602], [20, -2580], [13.3, -2576], [13.3, -2562]], 'y', 'laiton', gCl, [], { seg: 32 });
    var clI = new T.Group(); gCl.add(clI);
    H.e(ty([[0, -2604], [18.5, -2604], [18.5, -2600], [0, -2600]], 0, 24), 'caout', clI, { ar: false });
    H.e(K.cyl(2, 24, 'y', 8), 'inox', clI, { pos: [0, -2592, 0], ar: false });
    K.mobile(gCl, [[.1, .5, 0, 0, 260], [.5, .9, -200, 0, 0]]);

    /* ---------- tuyau de chute, câble ---------- */
    var gCh = P('chute');
    var tCh = H.tubeEp([[0, -2566], [0, -2000], [0, -1690], [20, -1614], [52, -1600]], 17, 13, 'pe', gCh, { ray: 60, rad: 14 });
    K.mobile(gCh, []);
    var gCa = P('cable'), cab = H.fil(gCa, [[-40, -2990, 0], [-28, -2940, -14], [-26, -2000, -20], [-26, -1650, -20], [-30, 440, -20], [-30, 540, 0], [60, 560, -80], [130, 470, -150], [130, -500, -150], [1050, -500, -150], [1190, -900, -150], [1210, -1040, -150]], 4, '#202326', 60);
    for (j = 0; j < 14; j++) H.e(K.cyl(19, 6, 'y', 14), 'noirMat', gCa, { pos: [0, -2520 + j * 60, 0], ar: false });
    K.mobile(gCa, []);

    /* ---------- conduite vers la maison, réservoir à vessie, pressostat, manomètre, robinet ---------- */
    var gCo = P('conduite');
    var tCo = H.tubeEp([[125, YP], [980, YP], [1240, YP], [1300, YP - 60], [1300, YT + 60], [1340, YT], [XR - 22, YT]], 17, 13, 'pe', gCo, { ray: 50, rad: 14 });
    H.corps([[20, XR - 40], [20, XR + 40]], [[13.4, XR - 40], [13.4, XR + 40]], 'x', 'laiton', gCo, [[XR - 14, XR + 14, H.sauf(270, H.al(12, 13.4))]], { t: [0, YT, 0], seg: 28 });
    H.corps([[16, YT + 12], [16, YT + 70]], [[12, YT + 12], [12, YT + 70]], 'y', 'laiton', gCo, [], { t: [XR, 0, 0], seg: 24 });
    var tMa = H.tubeEp([[XR + 22, YT], [1780, YT], [1820, YT + 40], [1820, -1420], [1860, -1380], [1900, -1380]], 13, 10.5, 'cuivre', gCo, { ray: 40, rad: 14 });
    K.mobile(gCo, []);
    var gRe = P('reservoir'), YB = YT + 70;
    H.p(ty(K.clos([[16.3, YB], [60, YB + 6], [140, YB + 22], [190, YB + 70], [200, YB + 120], [200, YB + 640], [190, YB + 690], [140, YB + 738], [60, YB + 754], [8, YB + 757], [8, YB + 753], [60, YB + 750], [138, YB + 734], [186, YB + 688], [196, YB + 640], [196, YB + 120], [186, YB + 72], [138, YB + 26], [60, YB + 10], [16.3, YB + 4]]), XR, 44), 'cuve', gRe);
    H.p(ty(K.clos([[150, -2150 + .3], [154, -2150 + .3], [154, YB + 26], [150, YB + 26]]), XR, 44), 'cuve', gRe, { ar: false });
    H.marque(gRe, 'AIR', XR, YB + 560, -150, 120, 40, '#4b5661');
    K.mobile(gRe, []);
    var gVe = P('vessie'), geoV = K.dyn(7, 36), mV = new T.Mesh(geoV, H.mat({ color: H.C(0x3a3d42), roughness: .8, side: T.DoubleSide }, true));
    mV.position.set(XR, YB, 0); mV.castShadow = true; gVe.add(mV); K.libres.push(geoV);
    function vessiePts(f, re) { var h = 120 + 430 * f; return [[16 + re, 8 + re], [130, 14 + re], [190 - re, 80], [194 - re, h * .55], [170 - re, h * .85], [100, h - re], [0, h + 12 - re]]; }
    K.mobile(gVe, []);
    var gPs = P('pressostat');
    H.e(H.bois(XR - 120, YT + 30, XR - 50, YT + 100, 6, 56, 2), 'plastGris', gPs);
    H.e(K.tube([[XR - 85, YT + 30], [XR - 85, YT + 12], [XR - 40, YT + 12]], 3, 16, 8), 'cuivre', gPs, { ar: false });
    H.marque(gPs, 'PRESSOSTAT', XR - 85, YT + 75, 28.3, 62, 9, '#1e2227');
    var gMa = P('manometre'), mano = H.mano(gMa, XR + 60, YT + 70, 26, 100, 25);
    K.mobile(gPs, [[.1, .8, 0, 0, 260]]); K.mobile(gMa, [[.1, .8, 0, 0, 260]]);
    var gBc = P('boiteCommande');
    H.e(H.bois(1182, -1200, 1250, -1020, 6, 120, 2), 'plastGris', gBc, { pos: [0, 0, -150] });
    H.marque(gBc, 'COMMANDE', 1216, -1060, -89.7, 56, 10, '#1e2227');
    var fil2 = H.fil(gBc, [[1250, -1150, -150], [1300, -1500, -120], [XR - 120, YT + 70, -20]], 3, '#202326', 40);
    K.mobile(gBc, [[.1, .8, 0, 0, 260]]);
    var gRb = P('robinet');
    H.p(K.tour(K.clos([[10.6, 1895], [14, 1895], [14, 1930], [7, 1930], [7, 1910], [10.6, 1906]]), 'x', 24).translate(0, -1380, 0), 'laiton', gRb);
    H.tubeEp([[1926, -1380], [1950, -1380], [1950, -1410]], 8, 6, 'laiton', gRb, { ray: 12, rad: 12 });
    var vol = new T.Group(); vol.position.set(1912, -1360, 0); gRb.add(vol);
    H.e(K.tour(K.clos([[12, -2], [16, -2], [16, 2], [12, 2]]), 'y', 24), 'rougeV', vol, { ar: false });
    [0, 1, 2].forEach(function (q) { H.e(K.boite(28, 3, 5), 'rougeV', vol, { ar: false }).rotation.y = q * PI / 3; });
    H.e(K.cyl(3, 16, 'y', 8), 'laiton', gRb, { pos: [1912, -1370, 0], ar: false });
    K.mobile(gRb, []);

    H.anc(gSo, -400, -700, 0); H.anc(gMu, 1080, -400, 0); H.anc(gTu, 85, 0, 0); H.anc(gPi, 100, YP + 30, 0); H.anc(gPo, 50, -2800, 0); H.anc(gCl, 24, -2595, 0);
    H.anc(gCh, 17, -2200, 0); H.anc(gCa, -30, -1000, 0); H.anc(gCo, 700, YP, 0); H.anc(gRe, XR + 200, -1700, 0); H.anc(gVe, XR, YT + 300, 0); H.anc(gPs, XR - 120, YT + 70, 0);
    H.anc(gMa, XR + 86, YT + 70, 0); H.anc(gBc, 1250, -1100, -150); H.anc(gRb, 1930, -1360, 0);
    H.cadre('tout', [-600, -3300, -300, 1960, 600, 300]); H.cadre('puits', [-500, -3300, -200, 600, 600, 200]); H.cadre('pompe', [-160, -3220, -80, 160, -2540, 80]);
    H.cadre('pitless', [-300, -2000, -150, 1300, -1250, 150]); H.cadre('maison', [1150, -2250, -150, 1960, -1250, 150]); H.cadre('fond', [-350, -3300, -150, 350, -1800, 150]);
    return K.fin({ k: k, XR: XR, YB: YB, arbre: arbre, clapetIn: clI, mano: mano, vessie: geoV, vessiePts: vessiePts, cable: cab, fil2: fil2, volant: vol,
      courbes: { chute: tCh.userData.courbe, cond: tCo.userData.courbe, mai: tMa.userData.courbe } });
  }

  // ===== APPAREIL : siphon en P =====
  /* Lavabo et siphon en P 1 1/4 po, coupe dans le plan du siphon (Z = 0). Bonde et tuyau de renvoi à x = 0,
     coude en J (creux du siphon à y = 425), bras de siphon vers le mur (x = 300), té sanitaire sur la colonne
     d'évacuation (x = 380) ; l'évent continue vers le haut. Variante « en S » : la sortie redescend au plancher. */
  function siphonP(E) {
    var k = .075, H = plomb(E, 60 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XS = 380, YB = 543, j;
    function P(id) { return K.piece(id, S); }
    function ty(pts, x, seg) { var g = K.tour(pts, 'y', seg || 32); g.translate(x, 0, 0); return g; }
    function bague(x, y0, y1, ro, ri, nom, par) { return H.corps([[ro, y0], [ro, y1]], [[ri, y0], [ri, y1]], 'y', nom, par, [], { t: [x, 0, 0], seg: 28 }); }
    var J = [[0, 600], [0, 480]]; for (j = 1; j < 12; j++) { var t = j / 12 * PI; J.push([55 - 55 * Math.cos(t), 480 - 55 * Math.sin(t)]); } J.push([110, 480], [110, 505]);

    var gPc = P('plancher'); H.planche([[-260, -200], [440, -200], [440, 200], [-260, 200]], [[220, 0, 26]], -60, 0, 'plancher', gPc); K.mobile(gPc, []);
    var gMu = P('mur'), sm = new T.Shape(); sm.moveTo(-200, 0); sm.lineTo(200, 0); sm.lineTo(200, 1400); sm.lineTo(-200, 1400); sm.lineTo(-200, 0); sm.holes.push(H.rond(0, YB, 22));
    var gm = new T.ExtrudeGeometry(sm, { depth: 15, bevelEnabled: false, curveSegments: 20 }); gm.rotateY(PI / 2); gm.translate(300, 0, 0); H.p(gm, 'gypse', gMu, { ar: 30 }); K.mobile(gMu, []);

    /* ---------- lavabo, robinet, bonde, tuyau de renvoi ---------- */
    var gLa = P('lavabo');
    H.corps([[22, 782], [60, 786], [150, 815], [200, 860], [215, 900]], [[22, 790], [60, 794], [146, 822], [194, 866], [205, 900]], 'y', 'porcelaine', gLa, [], { seg: 56 });
    K.mobile(gLa, [[.1, .6, 0, 260, 0]]);
    var gRo = P('robinet');
    H.e(K.tube([[300, 1000], [80, 1000], [45, 985], [40, 955]], 10, 30, 12), 'chrome', gRo, { ar: false });
    H.e(K.tour([[0, 280], [28, 282], [30, 300], [0, 300]], 'x', 24).translate(0, 1000, 0), 'chrome', gRo, { ar: false });
    H.e(H.bois(200, 1030, 260, 1044, 4, 16, 1.5), 'chrome', gRo);
    K.mobile(gRo, [[.1, .6, 0, 260, 0]]);
    var gBo = P('bonde');
    H.p(ty(K.clos([[14.6, 790.3], [30, 790.3], [30, 793], [24, 795], [14.6, 795]]), 0, 28), 'chrome', gBo, { ar: false });
    H.p(ty(K.clos([[16.3, 770], [28, 770], [28, 781.7], [16.3, 781.7]]), 0, 6).translate(0, 0, 0), 'chrome', gBo, { ar: 20 });
    K.mobile(gBo, [[.1, .6, 0, 260, 0]]);
    var gRe = P('renvoi');
    bague(0, 576, 790.3, 16, 14.6, 'chrome', gRe);
    K.mobile(gRe, [[.1, .6, 0, 180, 0], [.5, .9, 0, 0, 260]]);

    /* ---------- siphon (coude en J), écrous coulissants et rondelles, bras de siphon ---------- */
    var gSi = P('siphon'), tJ = H.tubeEp(J, 20, 17.5, 'chrome', gSi, { ray: 8, rad: 20 });
    K.mobile(gSi, [[.1, .8, 0, -120, 260]]);
    var gEc = P('ecrous');
    [[0, 588, 608, 600.3, 604, 16.3], [110, 493, 513, 505.3, 509, 17.5]].forEach(function (q) {
      H.p(ty(K.clos([[20.3, q[1]], [25, q[1]], [25, q[2]], [20.3, q[2]]]), q[0], 6), 'chrome', gEc, { ar: 20 });
      H.p(ty(K.clos([[q[5], q[3]], [19.6, q[3]], [19.6, q[4]], [q[5], q[4]]]), q[0], 24), 'caout', gEc, { ar: false });
    });
    K.mobile(gEc, [[.1, .8, 0, -60, 380]]);
    var gBr = P('bras'), tB = H.tubeEp([[110, 490], [110, 520], [126, YB], [352, YB - 4]], 17.2, 15, 'chrome', gBr, { ray: 22, rad: 18 });
    K.mobile(gBr, [[.1, .8, 60, 0, 200]]);
    var gSs = P('siphonS'), tS = H.tubeEp([[110, 490], [110, 540], [130, 585], [165, 595], [200, 585], [220, 540], [220, -40]], 17.2, 15, 'chrome', gSs, { ray: 22, rad: 18 });
    gSs.visible = false; K.mobile(gSs, [[.1, .8, 60, 0, 200]]);

    /* ---------- té sanitaire, colonne, évent, bouchon (sans évent) ---------- */
    var gTe = P('te');
    H.corps([[24, -60], [24, 640]], [[21, -60], [21, 640]], 'y', 'abs', gTe, [[YB - 23, YB + 23, H.sauf(270, H.al(20, 21))]], { t: [XS, 0, 0], seg: 32 });
    H.corps([[24, 330], [24, 357]], [[21, 330], [21, 357]], 'x', 'abs', gTe, [], { t: [0, YB, 0], seg: 28 });
    K.mobile(gTe, []);
    var gEv = P('event'); bague(XS, 640.3, 1400, 24, 21, 'abs', gEv); K.mobile(gEv, [[.1, .8, 0, 260, 0]]);
    var gCa = P('capuchon'); H.p(ty([[0, 640.3], [27, 640.3], [27, 670], [0, 670]], XS, 32), 'abs', gCa); gCa.visible = false; K.mobile(gCa, [[.1, .8, 0, 260, 0]]);

    H.anc(gLa, 200, 880, 0); H.anc(gRo, 160, 1000, 0); H.anc(gBo, 30, 792, 0); H.anc(gRe, 16, 690, 0); H.anc(gSi, 55, 425, 0); H.anc(gEc, -25, 598, 0); H.anc(gBr, 240, YB + 17, 0);
    H.anc(gSs, 220, 300, 0); H.anc(gTe, XS + 24, 450, 0); H.anc(gEv, XS + 24, 1100, 0); H.anc(gCa, XS + 27, 660, 0); H.anc(gMu, 300, 1250, 0); H.anc(gPc, -200, -30, 0);
    H.cadre('tout', [-260, -60, -200, 440, 1400, 200]); H.cadre('siphon', [-60, 380, -80, 420, 830, 80]); H.cadre('colonne', [-60, 250, -80, 440, 1100, 80]); H.cadre('siphonS', [-60, -60, -80, 440, 830, 80]);
    return K.fin({ k: k, XS: XS, YB: YB, J: J, groupes: { bras: gBr, S: gSs, event: gEv, cap: gCa }, courbes: { J: tJ.userData.courbe, B: tB.userData.courbe, S: tS.userData.courbe } });
  }

  // ===== APPAREIL : avaloir de sol =====
  /* Avaloir de sol dans une dalle (dessus à y = 0), corps en fonte à x = 0, grille, siphon en P de 3 po sous la
     dalle, bras vers l'égout (+X). Amorceur de siphon sur le tuyau d'eau froide au mur (x = −440) et petit tuyau
     d'amorçage jusqu'au raccord du corps de l'avaloir. */
  function avaloir(E) {
    var k = .07, H = plomb(E, 440 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XF = -440, YP = -120, j;
    function P(id) { return K.piece(id, S); }
    var U = [[0, -165.3], [0, -260]]; for (j = 1; j < 12; j++) { var t = j / 12 * PI; U.push([65 - 65 * Math.cos(t), -260 - 65 * Math.sin(t)]); } U.push([130, -260], [130, -215], [160, -190], [700, -200]);

    var gDa = P('dalle'); H.planche([[-520, -260], [720, -260], [720, 260], [-520, 260]], [[0, 0, 112.3]], -100, 0, 'beton', gDa); K.mobile(gDa, []);
    var gSo = P('sol'); H.planche([[-520, -260], [720, -260], [720, 260], [-520, 260]], [], -440, -100.3, 'sable', gSo); K.mobile(gSo, []);
    var gMu = P('mur'); H.p(K.boite(15, 1100, 520), 'gypse', gMu, { pos: [-507.5, 550, 0] }); K.mobile(gMu, []);

    /* ---------- corps de l'avaloir (fonte), raccord d'amorçage, grille ---------- */
    var gCo = P('avaloir');
    H.corps([[44.5, -165], [44.5, -140], [60, -122], [108, -104], [112, -99], [112, -6]], [[38.5, -165], [38.5, -140], [54, -125], [102, -107], [106, -102], [106, -6]], 'y', 'fonteNoire', gCo,
      [[-128, -112, H.sauf(270, H.al(7, 62))]], { seg: 48 });
    H.corps([[8, -135], [8, -60]], [[5.5, -135], [5.5, -60]], 'x', 'laiton', gCo, [], { t: [0, YP, 0], seg: 16 });
    K.mobile(gCo, []);
    var gGr = P('grille');
    H.p(K.tour(K.clos([[96, -6], [111.7, -6], [111.7, 0], [96, 0]]), 'y', 48), 'chrome', gGr, { ar: false });
    H.M(H.lathX([[0, -3], [96.2, -3]], 0, 360, 64), H.perfo({ color: H.C(0xd9dcdf), roughness: .3, metalness: .9 }, 32, 5, true), gGr, null, false, true);
    K.mobile(gGr, [[.1, .8, 0, 220, 0]]);

    /* ---------- siphon 3 po et bras vers l'égout ---------- */
    var gSi = P('siphon'), tS = H.tubeEp(U, 44.5, 38.5, 'abs', gSi, { ray: 30, rad: 22 });
    K.mobile(gSi, [[.1, .8, 0, 0, 300]]);

    /* ---------- amorceur sur l'eau froide, tuyau d'amorçage ---------- */
    var gAm = P('amorceur');
    H.corps([[11, 80], [11, 1000]], [[9.9, 80], [9.9, 1000]], 'y', 'cuivre', gAm, [], { t: [XF, 0, 0], seg: 20 });
    H.e(K.tour([[0, 470], [20, 470], [24, 490], [24, 540], [18, 556], [0, 556]], 'y', 24).translate(XF + 40, 0, 0), 'laiton', gAm);
    H.e(K.cyl(8, 30, 'x', 12), 'laiton', gAm, { pos: [XF + 20, 520, 0], ar: false });
    H.e(K.tour([[0, 556], [10, 556], [10, 575], [0, 575]], 'y', 16).translate(XF + 40, 0, 0), 'laiton', gAm, { ar: false });
    H.marque(gAm, 'AMORCEUR', XF + 40, 515, 24.3, 44, 7, '#4a3514');
    K.mobile(gAm, [[.1, .8, 0, 0, 260]]);
    var gLi = P('ligne'), tL = H.tubeEp([[XF + 40, 470], [XF + 40, 0], [XF + 40, YP], [-300, YP], [-140, YP]], 7.9, 6.4, 'cuivre', gLi, { ray: 30, rad: 12 });
    K.mobile(gLi, [[.1, .8, 0, 0, 160]]);

    H.anc(gDa, 500, 0, 0); H.anc(gSo, 500, -300, 0); H.anc(gCo, 110, -60, 0); H.anc(gGr, 90, 0, 0); H.anc(gSi, 65, -325, 0); H.anc(gAm, XF + 64, 520, 0); H.anc(gLi, -300, YP, 0); H.anc(gMu, -500, 900, 0);
    H.cadre('tout', [-520, -440, -200, 720, 1000, 200]); H.cadre('siphon', [-200, -440, -140, 400, 60, 140]); H.cadre('amorceur', [-520, -300, -140, 200, 700, 140]);
    return K.fin({ k: k, XF: XF, YP: YP, courbes: { S: tS.userData.courbe, L: tL.userData.courbe } });
  }

  // ===== APPAREIL : séparateur de graisse =====
  /* Séparateur de graisse sous l'évier d'un restaurant. Évier à x = −450 ; régulateur de débit avec entrée d'air
     (évent qui monte au-dessus du bord de l'évier) ; boîtier posé au plancher (x = −150 à 450), chicane d'entrée,
     prise d'eau de sortie près du fond, sortie vers le renvoi (x = 740). Plan de coupe Z = 0. */
  function graisse(E) {
    var k = .08, H = plomb(E, 60 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, XE = -450, CX = 150, j;
    function P(id) { return K.piece(id, S); }
    function ty(pts, x, seg) { var g = K.tour(pts, 'y', seg || 32); g.translate(x, 0, 0); return g; }

    var gPc = P('plancher'); H.planche([[-720, -260], [900, -260], [900, 260], [-720, 260]], [[740, 0, 26]], -60, 0, 'beton', gPc); K.mobile(gPc, []);
    /* ---------- évier, renvoi, régulateur de débit et entrée d'air ---------- */
    var gEv = P('evier'), SE = function (r, y, sx, sz) { return [r, y, XE, sx, sz, .25]; };
    H.corpsX([SE(.11, 750, 200, 180), SE(1, 750, 200, 180), SE(1, 900, 200, 180)], [SE(.11, 754, 196, 176), SE(1, 754, 196, 176), SE(1, 900, 196, 176)], 'inox', gEv, [], { seg: 48 });
    H.corps([[16, 500], [16, 754]], [[14.6, 500], [14.6, 754]], 'y', 'chrome', gEv, [], { t: [XE, 0, 0], seg: 24 });
    K.mobile(gEv, [[.1, .7, 0, 240, 0]]);
    var gRg = P('regulateur');
    H.corps([[24, 440], [30, 446], [30, 504], [24, 510]], [[16.5, 440], [16.5, 474], [8, 476], [8, 480], [21, 482], [21, 510]], 'y', 'plastGris', gRg, [[488, 504, H.sauf(90, H.al(10, 21))]], { t: [XE, 0, 0], seg: 28 });
    var tAir = H.tubeEp([[XE + 22, 496], [XE + 60, 496], [XE + 80, 520], [XE + 80, 960]], 12, 10, 'plastGris', gRg, { ray: 20, rad: 14 });
    H.p(ty([[0, 958], [22, 958], [22, 975], [14, 985], [0, 987]], XE + 80, 24), 'plastGris', gRg, { ar: 30 });
    H.marque(gRg, 'RÉGULATEUR', XE, 475, 30.3, 50, 8, '#1e2227');
    K.mobile(gRg, [[.1, .7, 0, 0, 320]]);
    var gEn = P('entree'), tIn = H.tubeEp([[XE, 440.3], [XE, 360], [XE + 40, 330], [-120, 330]], 24, 21, 'abs', gEn, { ray: 40, rad: 16 });
    K.mobile(gEn, []);

    /* ---------- boîtier, couvercle, chicane, sortie ---------- */
    var gBo = P('boitier'), B = function (r, y, sx, sz) { return [r, y, CX, sx, sz, .2]; };
    H.corpsX([B(0, .3, 300, 175), B(1, .3, 300, 175), B(1, 400, 300, 175)], [B(0, 5.3, 295, 170), B(1, 5.3, 295, 170), B(1, 400, 295, 170)], 'inox', gBo,
      H.trous([[306, 354, 270, .5], [236, 284, 90, .5]]), { seg: 56 });
    var gMq = new T.Group(); gBo.add(gMq); K.amovibles.push(gMq);
    H.marque(gMq, 'SÉPARATEUR DE GRAISSE', CX, 200, 175.6, 300, 26, '#2b3440');
    K.mobile(gBo, []);
    var gCo = P('couvercle');
    H.planche(H.seOut(CX, 302, 177, .2, 56), [], 400.3, 410, 'inox', gCo);
    for (j = 0; j < 8; j++) { var a = j / 8 * 2 * PI; H.e(K.cyl(6, 6, 'y', 10), 'acier', gCo, { pos: [CX + 285 * Math.sin(a) * (Math.abs(Math.sin(a)) > .5 ? 1 : .9), 413, 160 * Math.cos(a)], ar: false }); }
    K.mobile(gCo, [[.05, .6, 0, 320, 0]]);
    var gCh = P('chicane');
    H.p(K.boite(5, 280, 338), 'inox', gCh, { pos: [-40, 260, 0] });
    H.p(K.boite(5, 150, 338), 'inox', gCh, { pos: [300, 325, 0] });
    K.mobile(gCh, [[.1, .7, 0, 0, 380]]);
    var gSo = P('sortie'), tOut = H.tubeEp([[380, 60], [380, 230], [400, 258], [470, 260], [700, 260], [740, 225], [740, -60]], 24, 21, 'abs', gSo, { ray: 30, rad: 16 });
    K.mobile(gSo, [[.1, .7, 0, 0, 260]]);

    H.anc(gEv, XE + 200, 880, 0); H.anc(gRg, XE - 30, 475, 0); H.anc(gEn, -250, 354, 0); H.anc(gBo, 450, 150, 0); H.anc(gCo, 300, 410, 0); H.anc(gCh, -40, 120, 0);
    H.anc(gSo, 600, 284, 0); H.anc(gPc, 800, -30, 0);
    H.cadre('tout', [-700, -60, -200, 900, 1000, 200]); H.cadre('boitier', [-200, -40, -180, 760, 460, 180]); H.cadre('regulateur', [-700, 300, -150, -100, 1000, 150]);
    return K.fin({ k: k, CX: CX, lathX: H.lathX, courbes: { air: tAir.userData.courbe, inn: tIn.userData.courbe, out: tOut.userData.courbe } });
  }

  // ===== APPAREIL : fosse septique et champ d'épuration =====
  /* Coupe de terrain (sol en volumes simples) : surface à y = 0, mur de fondation de la maison à gauche
     (x = −1700 à −1500), drain de la maison, fosse de béton à deux compartiments (x = −900 à 1300), préfiltre à la
     sortie, boîte de distribution (x = 1900 à 2300), tuyau perforé dans un lit de pierre (x = 2200 à 4400). */
  function septique(E) {
    var k = .014, H = plomb(E, 2300 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, L = -850, j;
    function P(id) { return K.piece(id, S); }
    function rect(s, x0, y0, x1, y1, trou) { var p = trou ? new T.Path() : s; p.moveTo(x0, y0); p.lineTo(x1, y0); p.lineTo(x1, y1); p.lineTo(x0, y1); p.lineTo(x0, y0); if (trou) s.holes.push(p); }
    function extZ(s, z0, z1, nom, par) { var g = new T.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false, curveSegments: 16 }); g.translate(0, 0, z0); return H.p(g, nom, par, { ar: 30 }); }
    function paroiX(x0, x1, y0, y1, trous, par) {   // paroi perpendiculaire à X, percée (trous [y, r] au centre)
      var s = new T.Shape(); rect(s, -700, y0, 700, y1); trous.forEach(function (t) { s.holes.push(H.rond(0, t[0], t[1])); });
      var g = new T.ExtrudeGeometry(s, { depth: x1 - x0, bevelEnabled: false, curveSegments: 16 }); g.rotateY(PI / 2); g.translate(x0, 0, 0); return H.p(g, 'beton', par, { ar: 30 });
    }

    /* ---------- sol (terre végétale + sol naturel), percé pour la fosse, la boîte et le lit de pierre ---------- */
    var gSo = P('sol');
    var s1 = new T.Shape(); rect(s1, -1500, -300, 4600, 0);
    extZ(s1, -900, 900, 'terre', gSo);
    var s2 = new T.Shape(); rect(s2, -1500, -2300, 4600, -300.3);
    rect(s2, -900.3, -2000.3, 1300.3, -450, true); rect(s2, 1899.7, -1100.3, 2300.3, -700, true); rect(s2, 2300.6, -1150, 4400, -750, true);
    extZ(s2, -900, 900, 'sable', gSo);
    K.mobile(gSo, []);
    var gMa = P('maison'), sm = new T.Shape(); rect(sm, -700, -2300, 700, 600); sm.holes.push(H.rond(0, -700, 60));
    var gm = new T.ExtrudeGeometry(sm, { depth: 200, bevelEnabled: false, curveSegments: 16 }); gm.rotateY(PI / 2); gm.translate(-1700, 0, 0); H.p(gm, 'beton', gMa, { ar: 30 });
    K.mobile(gMa, []);
    var gDm = P('drainMaison'), tDm = H.tubeEp([[-1800, -700], [-1500, -706], [-700, -760], [-690, -760]], 57, 51, 'plastBlanc', gDm, { rad: 16 });
    K.mobile(gDm, []);

    /* ---------- fosse de béton, deux compartiments, couvercle et cheminées d'accès ---------- */
    var gFo = P('fosse');
    H.p(K.boite(2200, 100, 1400), 'beton', gFo, { pos: [200, -1950, 0] });
    paroiX(-900, -800, -1900, -550, [[-760, 60]], gFo); paroiX(1200, 1300, -1900, -550, [[-850, 60]], gFo);
    H.p(K.boite(2000, 1350, 100), 'beton', gFo, { pos: [200, -1225, -650] }); H.p(K.boite(2000, 1350, 100), 'beton', gFo, { pos: [200, -1225, 650] });
    paroiX(450, 550, -1900, -1300, [], gFo); paroiX(450, 550, -1150, -550, [], gFo);
    H.planche([[-900, -700], [1300, -700], [1300, 700], [-900, 700]], [[-500, 0, 250], [900, 0, 250]], -550, -450, 'beton', gFo);
    K.mobile(gFo, []);
    var gCh = P('cheminees');
    [-500, 900].forEach(function (x) {
      H.corps([[255, -449.7], [255, 0]], [[245, -449.7], [245, 0]], 'y', 'pe', gCh, [], { t: [x, 0, 0], seg: 40 });
      H.p(K.tour([[0, .3], [262, .3], [262, 30], [0, 30]], 'y', 40).translate(x, 0, 0), 'pe', gCh);
    });
    K.mobile(gCh, [[.1, .7, 0, 500, 0]]);
    /* té d'entrée (chicane), té de sortie avec préfiltre */
    var gTe = P('teEntree');
    H.corps([[57, -1150], [57, -600]], [[51, -1150], [51, -600]], 'y', 'plastBlanc', gTe, [[-790, -730, H.sauf(270, H.al(50, 51))]], { t: [-700, 0, 0], seg: 32 });
    K.mobile(gTe, [[.1, .7, 0, 0, 700]]);
    var gPf = P('prefiltre');
    H.corps([[85, -1350], [85, -620]], [[80, -1350], [80, -620]], 'y', 'plastBlanc', gPf, [[-880, -820, H.sauf(90, H.al(52, 80))]], { t: [1080, 0, 0], seg: 36 });
    H.M(K.cyl(62, 560, 'y', 32, true).translate(1080, -1080, 0), H.perfo({ color: H.C(0x3b4a5a), roughness: .6 }, 18, 30, false), gPf, null, false, true);
    H.p(K.tour([[0, -1365], [62, -1365], [62, -1355], [0, -1355]], 'y', 32).translate(1080, 0, 0), 'plastBlanc', gPf, { ar: false });
    H.p(K.tour(K.clos([[62.3, -800], [80, -800], [80, -790], [62.3, -790]]), 'y', 32).translate(1080, 0, 0), 'plastBlanc', gPf, { ar: false });
    var tSo = H.tubeEp([[1160, -850], [1300, -852], [1900, -880], [1910, -880]], 57, 51, 'plastBlanc', gPf, { rad: 16 });
    K.mobile(gPf, [[.1, .7, 0, 0, 700]]);

    /* ---------- boîte de distribution, tuyau perforé, lit de pierre ---------- */
    var gBd = P('boiteDistribution');
    H.p(K.boite(400, 50, 400), 'beton', gBd, { pos: [2100, -1075, 0] });
    paroiX(1900, 1950, -1050, -700, [[-880, 60]], gBd); paroiX(2250, 2300, -1050, -700, [[-910, 60]], gBd);
    H.p(K.boite(300, 350, 50), 'beton', gBd, { pos: [2100, -875, -175] }); H.p(K.boite(300, 350, 50), 'beton', gBd, { pos: [2100, -875, 175] });
    H.p(K.boite(400, 40, 400), 'beton', gBd, { pos: [2100, -680, 0] });
    K.mobile(gBd, [[.1, .7, 0, 500, 0]]);
    var gPe = P('champ'), pr = [], x;
    for (x = 2260; x <= 4300; x += 20) pr.push([x % 40 === 0 ? 57 : 54, x]);
    var gd = K.tour(pr, 'x', 24); gd.translate(0, -910, 0);
    H.M(gd, H.perfo({ color: H.C(0xe9e7df), roughness: .5 }, 8, 40, true), gPe, null, false, true);
    var gPi = P('pierre');
    H.p(K.boite(2099.4, 400, 1000), 'gravier', gPi, { pos: [3350.3, -950, 0] });
    K.mobile(gPe, [[.1, .7, 0, 600, 0]]); K.mobile(gPi, []);

    H.anc(gSo, 3600, -1500, 0); H.anc(gMa, -1600, 300, 0); H.anc(gDm, -1200, -680, 0); H.anc(gFo, 200, -1900, 0); H.anc(gCh, -245, -200, 0); H.anc(gTe, -700, -1100, 0);
    H.anc(gPf, 1080, -1250, 0); H.anc(gBd, 2100, -700, 0); H.anc(gPe, 3000, -860, 0); H.anc(gPi, 3800, -1150, 0);
    H.cadre('tout', [-1800, -2300, -500, 4600, 600, 500]); H.cadre('fosse', [-1000, -2050, -400, 1400, 50, 400]); H.cadre('champ', [1700, -1700, -400, 4500, 50, 400]);
    H.cadre('sortie', [500, -1450, -300, 2400, -500, 300]);
    return K.fin({ k: k, L: L, courbes: { dm: tDm.userData.courbe, so: tSo.userData.courbe } });
  }

  // ===== APPAREIL : regard de nettoyage =====
  /* Drain de bâtiment 4 po sous la dalle du sous-sol (dessus à y = 0), en pente de 2 % (environ 1/4 po par pied)
     vers le mur de fondation (x = 1000 à 1250) et la rue (+X). Té de nettoyage à x = 0 avec cheminée et bouchon
     au niveau du plancher. Bouchon enlevé : le câble du furet entre et va jusqu'au bouchon de racines (x = 1500). */
  function regard(E) {
    var k = .045, H = plomb(E, 900 * k, k), K = H.K, T = K.T, PI = K.PI, S = H.S, j;
    function P(id) { return K.piece(id, S); }
    function yD(x) { return -350 - .0208 * (x + 900); }
    var Y0d = yD(0);

    var gDa = P('dalle'); H.planche([[-900, -300], [1000, -300], [1000, 300], [-900, 300]], [[0, 0, 63]], -100, 0, 'beton', gDa); K.mobile(gDa, []);
    var gSo = P('sol');
    H.planche([[-900, -300], [1000, -300], [1000, 300], [-900, 300]], [], -900, -100.3, 'sable', gSo);
    H.planche([[1250.3, -300], [2700, -300], [2700, 300], [1250.3, 300]], [], -900, 1200, 'terre', gSo);
    K.mobile(gSo, []);
    var gMu = P('mur'), sm = new T.Shape(); sm.moveTo(-300, -900); sm.lineTo(300, -900); sm.lineTo(300, 1300); sm.lineTo(-300, 1300); sm.lineTo(-300, -900); sm.holes.push(H.rond(0, yD(1125), 62));
    var gm = new T.ExtrudeGeometry(sm, { depth: 250, bevelEnabled: false, curveSegments: 20 }); gm.rotateY(PI / 2); gm.translate(1000, 0, 0); H.p(gm, 'beton', gMu, { ar: 30 }); K.mobile(gMu, []);

    /* ---------- drain 4 po en pente, té de nettoyage, cheminée, bouchon ---------- */
    var gDr = P('drain');
    var tG = H.tubeEp([[-900, yD(-900)], [-80.3, yD(-80)]], 57, 51, 'abs', gDr, { rad: 18, seg: 20 });
    var tD = H.tubeEp([[80.3, yD(80)], [2700, yD(2700)]], 57, 51, 'abs', gDr, { rad: 18, seg: 60 });
    K.mobile(gDr, []);
    var gTe = P('te');
    H.corps([[62, -80], [62, 80]], [[51, -80], [51, 80]], 'x', 'abs', gTe, [[-55, 55, H.sauf(270, H.al(50, 51))]], { t: [0, Y0d, 0], seg: 36 });
    H.corps([[57, Y0d + 50], [57, -45]], [[51, Y0d + 50], [51, -45]], 'y', 'abs', gTe, [], { seg: 36 });
    H.corps([[63, -60], [63, -.3]], [[57.3, -60], [57.3, -.3]], 'y', 'abs', gTe, [], { seg: 36 });
    K.mobile(gTe, []);
    var gBo = P('bouchon'), bI = new T.Group(); gBo.add(bI);
    H.e(K.tour([[0, -30], [56.7, -30], [56.7, -4], [60, -4], [60, 4], [0, 4]], 'y', 32), 'abs', bI);
    H.e(K.boite(30, 22, 30), 'abs', bI, { pos: [0, 15, 0] });
    K.mobile(gBo, [[.1, .8, 0, 300, 0]]);
    /* ---------- bouchon de racines dans le drain, furet ---------- */
    var gBl = P('blocage'), blI = new T.Group(); blI.position.set(1500, yD(1500), 0); gBl.add(blI);
    for (j = 0; j < 14; j++) { var m = H.e(new T.IcosahedronGeometry(16 + (j % 4) * 4, 0), 'terre', blI, { pos: [((j * 37) % 120) - 60, ((j * 13) % 50) - 25, -((j * 23) % 40)], ar: false }); m.rotation.set(j, 2 * j, 0); }
    K.mobile(gBl, []);
    var gFu = P('furet');
    H.e(K.tour([[0, -120], [160, -115], [175, -95], [175, 95], [160, 115], [0, 120]], 'z', 40).translate(-600, 195, 0), 'rougeV', gFu);
    H.e(K.boite(300, 20, 40), 'acier', gFu, { pos: [-600, 10, 100] }); H.e(K.boite(300, 20, 40), 'acier', gFu, { pos: [-600, 10, -100] });
    H.e(K.cyl(10, 260, 'x', 12), 'acier', gFu, { pos: [-430, 150, -100], ar: false });
    var cc = new T.CatmullRomCurve3([[-440, 260], [-300, 300], [-120, 260], [-15, 120], [0, 20], [0, -150], [0, Y0d + 30], [40, Y0d - 4], [200, yD(200)], [800, yD(800)], [1460, yD(1460)]].map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'centripetal');
    var gC = new T.TubeGeometry(cc, 220, 6, 8, false), cable = H.e(gC, 'acier', gFu, { ar: false });
    K.mobile(gFu, [[.1, .8, 0, 0, 300]]);

    H.anc(gDa, -700, 0, 0); H.anc(gSo, 2200, 600, 0); H.anc(gMu, 1125, 900, 0); H.anc(gDr, 600, yD(600) + 57, 0); H.anc(gTe, 63, -200, 0); H.anc(gBo, 60, 20, 0);
    H.anc(gBl, 1500, yD(1500) + 40, 0); H.anc(gFu, -600, 360, 0);
    H.cadre('tout', [-900, -900, -300, 2700, 1200, 300]); H.cadre('regard', [-500, -600, -200, 500, 300, 200]); H.cadre('pente', [-900, -700, -200, 2700, 200, 200]);
    H.cadre('furet', [-800, -600, -200, 1700, 420, 200]);
    return K.fin({ k: k, yD: yD, bouchonIn: bI, blocageIn: blI, cable: cable, geoCable: gC, courbeCable: cc });
  }

  var FABRIQUES = { 'chauffe-eau': chauffeeau, 'toilette': toilette, 'puisard': puisard, 'chauffe-eau-gaz': chauffeeauGaz, 'instantane': instantane, 'adoucisseur': adoucisseur, 'submersible': submersible, 'siphon': siphonP, 'avaloir': avaloir, 'graisse': graisse, 'septique': septique, 'regard': regard };
  C3.pieces = Object.freeze({ construire: function (E, id) { return FABRIQUES[id](E); }, IDS: Object.keys(FABRIQUES) });
})(Ventilation3D);
