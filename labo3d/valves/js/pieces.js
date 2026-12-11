/* =====================================================================
   Ventilation3D.pieces — Valves et vannes 3D : la robinetterie vue en coupe,
   modèles GÉNÉRIQUES (aucune marque). Lot 1 : valve à bille, robinet-vanne,
   robinet à soupape, robinet d'arrêt d'équerre, clapet de retenue à battant,
   vanne papillon. Une seule valve à l'écran : C3.pieces.construire(E, id).
   Repère : le plan de coupe est le plan Z = 0 (on garde Z ≤ 0, la caméra
   regarde depuis +Z). Chaque modèle est construit en MILLIMÈTRES dans un
   groupe S mis à l'échelle k, posé à la hauteur Y0 (plancher = 0).
   Passages d'eau RÉELLEMENT CREUX : parois d'épaisseur réelle (H.corps,
   profils tournés fermés) ; rien en travers de l'alésage sauf les pièces mobiles et les sièges.
   Chaque pièce : groupe E.piece(id) ; trajet d'éclatement userData.chemin =
   [[début, fin, dx, dy, dz], …] (t de 0 à 1, déplacements cumulés).
   AJOUTER UNE VALVE : voir SOURCES.md (« Ajouter une valve »). Un bloc par valve : // ===== VALVE : nom =====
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
    var TR = H.toile(32, 32, function (c) { c.fillStyle = '#777'; c.fillRect(0, 0, 32, 32); c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath(); c.moveTo(-8, 8); c.lineTo(24, 40); c.moveTo(-8, -24); c.lineTo(40, 24); c.moveTo(8, -8); c.lineTo(40, 24); c.stroke(); c.strokeStyle = '#111'; c.beginPath(); c.moveTo(40, 8); c.lineTo(8, 40); c.moveTo(24, -8); c.lineTo(-8, 24); c.stroke(); });
    TR.wrapS = TR.wrapT = T.RepeatWrapping; TR.repeat.set(46, 5); TR.encoding = T.LinearEncoding;   // tresse du flexible (relief)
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
      /* robinetterie : volants de fonte peints, fonte bleue (vanne papillon), tuyau d'acier noir, gypse du mur, flexible tressé */
      volantR: [{ color: 0xa6241d, roughness: .45, metalness: .15, clearcoat: .4, clearcoatRoughness: .45, bumpMap: BR, bumpScale: .012 }, 0x8a9096, true],
      volantB: [{ color: 0x234c8a, roughness: .45, metalness: .15, clearcoat: .4, clearcoatRoughness: .45, bumpMap: BR, bumpScale: .012 }, 0x8a9096, true],
      fonteB: [{ color: 0x2a5d9c, roughness: .42, metalness: .2, clearcoat: .45, clearcoatRoughness: .4, bumpMap: BR, bumpScale: .02 }, 0x6d8fb8, true],
      acierN: [{ color: 0x3a3e43, roughness: .5, metalness: .55, bumpMap: BR, bumpScale: .008 }, 0x9aa1a8],
      billeCh: [{ color: 0xaab3bd, roughness: .24, metalness: 1, envMapIntensity: .9 }, 0x98a2ac],
      chromeL: [{ color: 0xcfd4da, roughness: .15, metalness: 1 }, 0xe6c877],   // laiton chromé : la coupe montre le laiton
      /* lot municipal : PVC bleu d'aqueduc, fonte noire des boîtes, sols (blocs vus de l'extérieur), peintures de borne-fontaine */
      pvcBleu: [{ color: 0x2f6db0, roughness: .5 }, 0x86addb],
      fonteN: [{ color: 0x3d3a37, roughness: .6, metalness: .45, bumpMap: BR, bumpScale: .02 }, 0x8e949a],
      asphalte: [{ color: 0x3b3d41, roughness: .95, bumpMap: BR, bumpScale: .03 }, 0x4a4c50],
      gazon: [{ color: 0x5c8a48, roughness: 1, bumpMap: BR, bumpScale: .05 }, 0x6f9a55],
      rougeB: [{ color: 0xb3261e, roughness: .4, metalness: .2, clearcoat: .5, clearcoatRoughness: .35, bumpMap: BR, bumpScale: .012 }, 0xc48a84, true],
      inoxS: [{ color: 0xcfd3d7, roughness: .28, metalness: 1 }, 0x7f8a96],   // acier inoxydable des colliers de prise (coupe plus foncée)
      /* lot 2 : bois de charpente, laine isolante, revêtement, boyau d'arrosage, poignée jaune (gaz), plastique noir (robinet de toilette) */
      bois: [{ color: 0xc49a6c, roughness: .8, bumpMap: BR, bumpScale: .03 }, 0xd8b48a],
      isolant: [{ color: 0xe7a3a8, roughness: 1, bumpMap: BR, bumpScale: .05 }, 0xf0b9bd],
      revet: [{ color: 0xd9d2bf, roughness: .6 }, 0xe8e2d2],
      boyau: [{ color: 0x2f7a3c, roughness: .55 }, 0x5aa066],
      jauneV: [{ color: 0xe0b324, roughness: .5 }, 0xeccc6a],
      plastNoir: [{ color: 0x2a2c30, roughness: .5 }, 0x5a5e64],
      mousseJ: [{ color: 0xd9c27a, roughness: 1, bumpMap: BR, bumpScale: .04 }, 0xe6d59a],   // mousse isolante du chauffe-eau
      alu: [{ color: 0xb9bec4, roughness: .45, metalness: .6, bumpMap: BR, bumpScale: .01 }, 0xd3d7db],   // aluminium coulé (valve à gaz)
      gypse: [{ color: 0xe9e6dc, roughness: .95 }, 0xf6f3ea],
      tresse: [{ color: 0xc8ccd1, roughness: .4, metalness: .85, bumpMap: TR, bumpScale: .07 }, 0x3b3b3d]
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
    var INT = { tresse: 0x2b2b2d, cuivre: 0xa8674a, laiton: 0xb8923f, bronze: 0x8f6a35, galva: 0x8d939a, pe: 0x2c2f33, abs: 0x34373b, fonte: 0x70777e };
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
     ROBINETTERIE — OUTILS PARTAGÉS PAR TOUTES LES VALVES (lot 1, lot 2…)
     A = robinetterie(H). Tout est en millimètres ; tuyau le long de X, l'eau va de gauche (−X) à droite (+X).
       A.P(id)                    pièce (groupe) du modèle
       A.tuyaux(xE, xS, L, o)     les deux tuyaux (pièces « tuyauE » et « tuyauS »), cuivre 3/4 po par défaut
       A.bout(g, nom, x0, s)      embout à souder 3/4 po (emboîture de 19 mm), côté s = −1 ou +1 ; retourne le fond de l'emboîture
       A.cuve(g, nom, Rc, Ro, yb, yt, rb)   chambre CREUSE d'axe vertical, percée des deux orifices du tuyau (rayon rb)
       A.chapeau(g, y0, Rf, nom)  chapeau vissé (col fileté, chambre de garniture) ; A.presse(gG, gE, y0, rt) garniture + écrou
       A.volant(par, y, R, nom)   volant de fonte peint à 5 rayons (retourne le groupe à faire tourner)
       A.plat(pts, ep, larg)      fer plat plié (manette), profil dans le plan XY
       A.estampe(par, R, y, h, arc, dessin)  marquage estampé sur une chambre ronde ; A.txt('3/4'), A.fleche
       A.dalle(R0, R1, fH, fB…)   solide entre deux surfaces y = f(x, z) (cloison en S, eau d'une chambre)
       A.incliner(geo, xb, xt, p) incline le bout d'une bague (siège incliné)
     ==================================================================== */
  var CU34 = { ro: 11.1, ri: 9.95, al: 9.5, cup: 11.15 };   // tube de cuivre 3/4 po (diamètre extérieur 22,2 mm), alésage et emboîture
  function robinetterie(H) {
    var K = H.K, T = K.T, PI = K.PI, S = H.S, A = { CU: CU34 };
    A.P = function (id) { return K.piece(id, S); };
    A.tube = function (g, a, b, ro, ri, nom) { return H.p(K.tour(K.clos([[ri, a], [ro, a], [ro, b], [ri, b]]), 'x', 32), nom || 'cuivre', g); };
    A.tuyaux = function (xE, xS, L, o) {
      o = o || {}; var ro = o.ro || CU34.ro, ri = o.ri || CU34.ri, gE = A.P('tuyauE'), gS = A.P('tuyauS');
      A.tube(gE, -L, xE + .4, ro, ri, o.nom); A.tube(gS, xS - .4, L, ro, ri, o.nom);
      K.mobile(gE, [[.08, .9, -(o.dE || 60), 0, 0]]); K.mobile(gS, [[.08, .9, o.dS || 60, 0, 0]]);
      H.anc(gE, -L + 24, -ro, 0); H.anc(gS, L - 24, -ro, 0);
      return { E: gE, S: gS };
    };
    A.bout = function (g, nom, x0, s) {
      var c = CU34, m = H.p(K.tour(K.clos([[c.al, x0], [16, x0], [16, x0 + 7], [14.6, x0 + 9], [14.6, x0 + 11], [13.4, x0 + 12.5], [13.4, x0 + 28.5], [14.1, x0 + 29.2], [14.1, x0 + 30.8], [13.4, x0 + 31.5],
        [c.cup, x0 + 31.5], [c.cup, x0 + 12.5], [c.al, x0 + 12.5]]), 'x', 40), nom, g);
      m.scale.x = s; return x0 + 12.5;
    };
    A.cuve = function (g, nom, Rc, Ro, yb, yt, rb) {
      var ep = Ro - Rc, a = H.al(rb, Rc), Rf = Rc + 1.6;
      H.corps([[0, yb - ep], [Rc - 4, yb - ep], [Ro, yb + 3.5], [Ro, yt - 9], [Ro + 3, yt - 6.5], [Ro + 3, yt]],
        [[0, yb], [Rc - 4.5, yb], [Rc, yb + 4], [Rc, yt - 6], [Rf, yt - 6], [Rf, yt]], 'y', nom, g,
        [[-rb, rb, [[90 + a, 270 - a], [270 + a, 450 - a]]]], { seg: 48 });
      return Rf;
    };
    A.chapeau = function (g, y0, Rf, nom) {
      var p = [[12.5, -.3], [Rf + .3, -.3], [Rf + .3, 6.2], [18.5, 6.2], [18.5, 13], [13, 16], [10, 24], [9, 25.5]].concat(K.filet(9, 26, 38, 1.5, .7),
        [[6, 38], [6, 30], [3.7, 30], [3.7, 22.2], [7, 22.2], [7, 16], [9.5, 10], [12.5, 4]]);
      H.p(K.tour(K.clos(p.map(function (q) { return [q[0], q[1] + y0]; })), 'y', 44), nom, g);
      H.p(H.hexa(K.clos([[17, y0 + 6.4], [19.6, y0 + 6.4], [19.6, y0 + 12.6], [17, y0 + 12.6]]), 'y'), nom, g, { ar: 20 });
    };
    A.presse = function (gG, gE, y0, rt) {
      H.p(K.tour(K.clos([[rt - .1, y0 + 29.7], [6.3, y0 + 29.7], [6.3, y0 + 35.6], [rt - .1, y0 + 35.6]]), 'y', 24), 'ptfe', gG);
      H.p(K.tour(K.clos([[rt + .3, y0 + 35.3], [5.8, y0 + 35.3], [5.8, y0 + 40.4], [rt + .3, y0 + 40.4]]), 'y', 24), 'laiton', gE, { ar: false });
      H.p(H.hexa(K.clos([[8.8, y0 + 31], [11.5, y0 + 31], [11.5, y0 + 42], [rt + .4, y0 + 42], [rt + .4, y0 + 40], [8.8, y0 + 40]]), 'y'), 'laiton', gE, { ar: 20 });
    };
    A.volant = function (par, y, R, nom) {
      var g = new T.Group(), i; g.position.y = y; par.add(g);
      H.e(K.tore(R, 3.1, 'y', 40), nom, g, { ar: false });
      for (i = 0; i < 5; i++) H.e(H.bois(5.5, -1.7, R - 1.5, 1.7, 1.5, 5.2, .7), nom, g, { ar: false }).rotation.y = i * 2 * PI / 5;
      H.e(K.tour(K.clos([[2.3, -3.6], [7.2, -3.6], [7.8, -1], [6.2, 3.6], [2.3, 3.6]]), 'y', 24), nom, g);
      H.e(H.hexa([[0, 3.6], [4.4, 3.6], [4.4, 6.8], [0, 6.8]], 'y'), 'acier', g, { ar: 20 });
      return g;
    };
    A.plat = function (pts, ep, larg, biseau) {
      var n = pts.length, h = [], b = [], i;
      for (i = 0; i < n; i++) {
        var p = pts[i], a = pts[Math.max(0, i - 1)], c = pts[Math.min(n - 1, i + 1)], dx = c[0] - a[0], dy = c[1] - a[1], l = Math.sqrt(dx * dx + dy * dy) || 1;
        h.push([p[0] - dy / l * ep / 2, p[1] + dx / l * ep / 2]); b.push([p[0] + dy / l * ep / 2, p[1] - dx / l * ep / 2]);
      }
      var s = new T.Shape(); s.moveTo(b[0][0], b[0][1]); for (i = 1; i < n; i++) s.lineTo(b[i][0], b[i][1]); for (i = n - 1; i >= 0; i--) s.lineTo(h[i][0], h[i][1]);
      var bz = biseau || .5, g = new T.ExtrudeGeometry(s, { depth: larg - 2 * bz, bevelEnabled: true, bevelThickness: bz, bevelSize: bz, bevelSegments: 2 }); g.translate(0, 0, -larg / 2 + bz); return g;
    };
    /* plaque horizontale : forme dessinée vue de dessus (x, −z), épaisseur ep, dessous à la hauteur y */
    A.plaque = function (forme, ep, y) { var g = new T.ExtrudeGeometry(forme, { depth: ep, bevelEnabled: false, curveSegments: 10 }); g.rotateX(-PI / 2); g.translate(0, y, 0); return g; };
    A.estampe = function (par, R, y, h, arc, dessin) {
      var w = R * arc, t = H.toile(512, Math.max(32, Math.round(512 * h / w)), function (c, W, Hh) { c.fillStyle = c.strokeStyle = '#33260f'; dessin(c, W, Hh); });
      var m = new T.Mesh(new T.CylinderGeometry(R, R, h, 20, 1, true, -arc / 2, arc),
        K.matiere(new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false));
      m.position.y = y; m.raycast = function () {}; par.add(m); return m;
    };
    A.txt = function (txt) { return function (c, W, Hh) { c.font = 'bold ' + Math.round(Hh * .8) + 'px ' + H.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, W / 2, Hh * .54); }; };
    A.fleche = function (c, W, Hh) {   // flèche de sens de l'eau, coulée dans le corps (pointe à droite)
      c.beginPath(); c.moveTo(W * .06, Hh * .36); c.lineTo(W * .66, Hh * .36); c.lineTo(W * .66, Hh * .08); c.lineTo(W * .95, Hh * .5); c.lineTo(W * .66, Hh * .92); c.lineTo(W * .66, Hh * .64); c.lineTo(W * .06, Hh * .64); c.closePath(); c.fill();
    };
    A.dalle = function (R0, R1, fH, fB, nr, nphi) {
      var pos = [], idx = [], n = 0;
      function nappe(f, haut) {
        var b0 = n, i, j;
        for (i = 0; i <= nr; i++) for (j = 0; j <= nphi; j++) { var r = R0 + (R1 - R0) * i / nr, ph = 2 * PI * j / nphi, x = r * Math.cos(ph), z = r * Math.sin(ph); pos.push(x, f(x, z), z); n++; }
        for (i = 0; i < nr; i++) for (j = 0; j < nphi; j++) { var a = b0 + i * (nphi + 1) + j, b = a + nphi + 1, c = a + 1, d = b + 1; if (haut) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
      }
      function bord(R, dehors) {
        var b0 = n, j;
        for (j = 0; j <= nphi; j++) { var ph = 2 * PI * j / nphi, x = R * Math.cos(ph), z = R * Math.sin(ph); pos.push(x, fB(x, z), z, x, fH(x, z), z); n += 2; }
        for (j = 0; j < nphi; j++) { var bj = b0 + 2 * j, tj = bj + 1, bj1 = bj + 2, tj1 = bj + 3; if (dehors) idx.push(bj, tj, bj1, tj, tj1, bj1); else idx.push(bj, bj1, tj, tj, bj1, tj1); }
      }
      nappe(fH, true); nappe(fB, false); bord(R1, true); if (R0 > 0) bord(R0, false);
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    };
    A.incliner = function (geo, xb, xt, pente) {
      var p = geo.attributes.position, i;
      for (i = 0; i < p.count; i++) { var w = Math.max(0, Math.min(1, (p.getX(i) - xb) / (xt - xb))); p.setX(i, p.getX(i) + pente * p.getY(i) * w); }
      p.needsUpdate = true; geo.computeVertexNormals(); return geo;
    };
    /* ---------- TERRAIN EN COUPE (lot municipal) ----------
       A.sol(g, { z0, z1, profil: [[x, y]…], surfaces, faces, coupes: [[x0, y0, x1, y1, couleur, rang]…] })
         profil = contour du terrain (un seul bloc extrudé, coupé par le plan, SANS face de coupe) ; surfaces = [[x0, x1, y, matière]] ;
         faces  = [[x, y0, y1, matière, sens]] (bordure verticale) ;
         coupes = la vraie face de coupe du sol : des rectangles de teinte unie posés juste derrière le plan de coupe.
       A.masque(g, geo, pos) : là où le plan de coupe traverse ce solide FERMÉ (tuyau plein, enveloppe d'une boîte, sous-sol…),
         la face de coupe du sol n'est PAS dessinée (tampon « stencil ») : le sol ne remplit donc jamais un tuyau ni une boîte.
       A.texte / A.pointille : cote et trait pointillé peints sur la face de coupe (ligne de gel). ---------- */
    A.SOLS = { terre: 0x8d7759, vege: 0x5f4b37, gazon: 0x6f9a55, sable: 0xd0c3a3, pierre: 0xaaa7a0, asphalte: 0x4a4c50, beton: 0xc9c6be, nette: 0xb9bcc0 };
    A.sol = function (g, o) {
      var zm = (o.z0 + o.z1) / 2, yb = Math.min.apply(null, o.profil.map(function (q) { return q[1]; })), f = new T.Shape(), pl;
      /* UN SEUL bloc extrudé (profil du terrain) : aucune face intérieure qu'on pourrait voir par le creux d'un tuyau. Dessus abaissé de 6 mm
         et surfaces (asphalte, béton, gazon) posées 2 mm plus haut : les couvercles affleurants dépassent à peine. */
      o.profil.forEach(function (q, i) { var y = q[1] > yb ? q[1] - 6 : q[1]; if (i) f.lineTo(q[0], y); else f.moveTo(q[0], y); });
      H.p(new T.ExtrudeGeometry(f, { depth: o.z1 - o.z0, bevelEnabled: false }).translate(0, 0, o.z0), 'terre', g, { ar: false, cap: false });
      (o.surfaces || []).forEach(function (b) { pl = new T.PlaneGeometry(b[1] - b[0], o.z1 - o.z0); pl.rotateX(-PI / 2); H.p(pl, b[3], g, { pos: [(b[0] + b[1]) / 2, b[2] - 4, zm], ar: false, cap: false }); });
      (o.faces || []).forEach(function (b) { pl = new T.PlaneGeometry(o.z1 - o.z0, b[2] - b[1]); pl.rotateY(b[4] * PI / 2); H.p(pl, b[3], g, { pos: [b[0] + b[4] * 2, (b[1] + b[2]) / 2 - 5, zm], ar: false, cap: false }); });
      (o.coupes || []).forEach(function (c) {
        var m = new T.Mesh(new T.PlaneGeometry(c[2] - c[0], c[3] - c[1]), K.matiere(new T.MeshBasicMaterial({ color: H.C(c[4]), toneMapped: false, stencilWrite: true, stencilFunc: T.EqualStencilFunc, stencilRef: 0 }), false));
        m.position.set((c[0] + c[2]) / 2, (c[1] + c[3]) / 2, (o.zc || -8) * (1 - (c[5] || 0) * .4)); m.renderOrder = 3; m.raycast = function () {}; g.add(m);
      });
    };
    var mMasq = null;
    A.masque = function (g, geo, pos) {
      if (!mMasq) mMasq = [T.BackSide, T.FrontSide].map(function (cote, i) {
        var op = i ? T.DecrementWrapStencilOp : T.IncrementWrapStencilOp;
        return K.matiere(new T.MeshBasicMaterial({ side: cote, colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: T.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op }));
      });
      mMasq.forEach(function (m, i) { var me = new T.Mesh(geo, m); me.renderOrder = 1 + i; me.raycast = function () {}; if (pos) me.position.set(pos[0], pos[1], pos[2] || 0); g.add(me); });
    };
    A.masqueBoite = function (g, x0, y0, x1, y1, z0, z1) { A.masque(g, new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]); };
    A.texte = function (par, txt, x, y, h, coul) {   // texte peint sur la face de coupe, ancré à gauche
      var c0 = document.createElement('canvas').getContext('2d'); c0.font = 'bold 64px ' + H.POLICE; var w = Math.ceil(c0.measureText(txt).width) + 16;
      var t = H.toile(w, 84, function (c) { c.font = 'bold 64px ' + H.POLICE; c.textBaseline = 'middle'; c.fillStyle = coul || '#1e2a44'; c.fillText(txt, 8, 44); });
      var m = new T.Mesh(new T.PlaneGeometry(h * w / 84, h), K.matiere(new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .3, toneMapped: false }), false));
      m.position.set(x + h * w / 168, y, -1); m.raycast = function () {}; m.renderOrder = 4; par.add(m); return m;
    };
    A.pointille = function (par, pts, coul, plein) {
      var g = new T.BufferGeometry().setFromPoints(pts.map(function (q) { return new T.Vector3(q[0], q[1], -1); }));
      var l = new T.Line(g, K.matiere(plein ? new T.LineBasicMaterial({ color: coul || 0x1e2a44 }) : new T.LineDashedMaterial({ color: coul || 0x1e2a44, dashSize: 34, gapSize: 24 }), false));
      l.computeLineDistances(); l.raycast = function () {}; l.renderOrder = 4; par.add(l); return l;
    };
    A.rondTexte = function (par, txt, r, y) {   // marquage coulé sur un couvercle rond (à plat, lisible du dessus)
      var t = H.toile(256, 256, function (c) { c.font = 'bold 86px ' + H.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#16181a'; c.fillText(txt, 128, 134); c.lineWidth = 7; c.strokeStyle = '#16181a'; c.beginPath(); c.arc(128, 128, 116, 0, 7); c.stroke(); });
      var m = new T.Mesh(new T.CircleGeometry(r, 32), K.matiere(new T.MeshBasicMaterial({ map: t, transparent: true, alphaTest: .35, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
      m.rotation.x = -PI / 2; m.position.y = y; m.raycast = function () {}; par.add(m); return m;
    };
    A.dans = function (g, x, y) { var q = new T.Group(); q.position.set(x, y, 0); g.add(q); return q; };
    return A;
  }

  // ===== VALVE : bille =====
  /* Valve à bille 3/4 po (robinet à tournant sphérique), laiton, corps en deux pièces (corps + embout vissé), à souder.
     Bille chromée à passage intégral, deux sièges de PTFE, tige à collet, garniture et écrou de presse-étoupe, manette gainée.
     Corps = paroi creuse tournée autour de X ; l'orifice de la tige est ouvert dans la paroi (zone) sous le col. */
  function bille(E) {
    var k = .42, H = plomb(E, 80 * k, k), K = H.K, T = K.T, A = robinetterie(H), P = A.P, i;
    var gC = P('corps');
    H.corps([[12.9, -45], [13.4, -44], [13.4, -28], [16.5, -26], [16.5, -17], [20, -14], [20, 14.5]],
      [[11.15, -45], [11.15, -26], [9.5, -26], [9.5, -13.5], [13.6, -13.5], [13.6, -6.5], [16.2, -6.5], [16.2, 9.5], [17.5, 9.5], [17.5, 14.5]], 'x', 'laiton', gC,
      [[-4, 4, H.sauf(270, H.al(4, 16.2))]], { seg: 48 });
    H.p(H.hexa(K.clos([[15, -26], [17.7, -26], [17.7, -17.4], [15, -17.4]]), 'x'), 'laiton', gC, { ar: 20 });
    H.p(K.tour(K.clos([[4, 18], [8, 18], [8, 22]].concat(K.filet(8, 22.5, 30, 1.25, .6), [[6, 30], [6, 24], [4, 24]])), 'y', 28), 'laiton', gC);   // col de la tige
    K.mobile(gC, []);
    var gEm = P('embout');
    H.corps([[17.8, 9.2], [17.8, 14.2], [19.2, 14.2], [19.2, 16], [16.5, 17.5], [16.5, 26], [13.4, 28], [13.4, 44], [12.9, 45]],
      [[13.6, 9.2], [13.6, 13.5], [9.5, 13.5], [9.5, 26], [11.15, 26], [11.15, 45]], 'x', 'laiton', gEm, [], { seg: 48 });
    H.p(H.hexa(K.clos([[15, 17.4], [17.7, 17.4], [17.7, 26], [15, 26]]), 'x'), 'laiton', gEm, { ar: 20 });
    K.mobile(gEm, [[.08, .9, 100, 0, 0]]);
    /* sièges de PTFE (face conique contre la bille) */
    [['siegeE', -1, 34], ['siegeS', 1, 84]].forEach(function (c) {
      var g = P(c[0]); H.p(K.tour(K.clos([[9.7, 10.5], [12.9, 6.3], [13.9, 6.3], [13.9, 13.8], [9.7, 13.8]]), 'x', 36), 'ptfe', g).scale.x = c[1];
      K.mobile(g, [[.08, .9, c[2], 0, 0]]); H.anc(g, c[1] * 10, -12, 0);
    });
    /* bille chromée percée */
    var gB = P('bille'), bI = new T.Group(), arc = [], f0 = Math.acos(9.5 / 14.5); gB.add(bI);
    for (i = 0; i <= 16; i++) { var f = -f0 + 2 * f0 * i / 16; arc.push([14.5 * Math.cos(f), 14.5 * Math.sin(f)]); }
    H.e(K.tour(K.clos(arc), 'x', 44), 'billeCh', bI, { ar: false });   // bille laissée ENTIÈRE en coupe (demande de Jérémy) : on voit son perçage tourner
    K.mobile(gB, [[.08, .9, 62, 0, 0]]);
    /* tige : méplat dans la bille, collet antiéjection sous la paroi */
    var gT = P('tige'), tI = new T.Group(); gT.add(tI);
    H.e(new T.BoxGeometry(9, 3.4, 3), 'laiton', tI, { pos: [0, 13.6, 0], ar: false });
    H.e(K.tour([[0, 14.8], [5.6, 14.8], [5.6, 16], [3.5, 16.1], [3.5, 37], [2.8, 37.6], [2.8, 41.5], [0, 41.5]], 'y', 20), 'laiton', tI);
    K.mobile(gT, [[.08, .9, 0, 34, 0]]);
    var gG = P('garniture'); H.p(K.tour(K.clos([[3.4, 23.7], [6.3, 23.7], [6.3, 28.4], [3.4, 28.4]]), 'y', 24), 'ptfe', gG);
    K.mobile(gG, [[.08, .9, 0, 52, 0]]);
    var gEc = P('ecrou');
    H.p(K.tour(K.clos([[3.8, 28.1], [5.8, 28.1], [5.8, 30.4], [3.8, 30.4]]), 'y', 24), 'laiton', gEc, { ar: false });
    H.p(H.hexa(K.clos([[7.75, 21], [10.4, 21], [10.4, 32], [3.9, 32], [3.9, 29.8], [7.75, 29.8]]), 'y'), 'laiton', gEc, { ar: 20 });
    K.mobile(gEc, [[.08, .9, 0, 66, 0]]);
    /* manette quart de tour : fer plat zingué, gaine de vinyle, écrou */
    var gM = P('manette'), mI = new T.Group(); gM.add(mI);
    H.e(A.plat([[-11, 33.6], [10, 33.6], [16, 34.6], [30, 41.4], [36, 42.4], [114, 42.4]], 2.6, 15, .5), 'acier', mI, { ar: 30 });
    H.e(H.bois(46, 39.6, 117, 45.2, 2.7, 19.5, 1.3), 'vinyle', mI, { ar: false });
    H.e(H.hexa([[0, 34.8], [5.3, 34.8], [5.3, 39.2], [0, 39.2]], 'y'), 'acier', mI, { ar: 20 });
    K.mobile(gM, [[.08, .9, 0, 92, 0]]);
    A.tuyaux(-26, 26, 105, { dE: 55, dS: 132 });
    H.anc(gC, -32, -17, 0); H.anc(gEm, 34, -17, 0); H.anc(gB, 0, 0, 0); H.anc(gT, 4, 20, 0); H.anc(gG, -6, 26, 0); H.anc(gEc, 10.5, 27, 0); H.anc(gM, 80, 45, 0);
    H.cadre('tout', [-107, -24, -24, 107, 48, 24]); H.cadre('valve', [-50, -24, -24, 120, 48, 24]); H.cadre('coeur', [-34, -22, -20, 34, 36, 20]);
    return K.fin({ k: k, rot: [bI, tI, mI] });
  }

  // ===== VALVE : vanne =====
  /* Robinet-vanne 3/4 po (vanne à passage direct), bronze, à souder, TIGE NON MONTANTE : le volant et la tige tournent sur place,
     le coin (opercule) monte le long du filet de la tige et se range dans le chapeau. Deux sièges inclinés, chapeau vissé, presse-étoupe. */
  function vanne(E) {
    var k = .42, H = plomb(E, 72 * k, k), K = H.K, T = K.T, A = robinetterie(H), P = A.P, Y0 = 22, COURSE = 21;
    var gC = P('corps'), Rf = A.cuve(gC, 'bronze', 14, 18, -17, Y0 + 6, 9.5), xf = A.bout(gC, 'bronze', 10, 1); A.bout(gC, 'bronze', 10, -1);
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq); A.estampe(gMq, 18.3, 14.5, 8, .78, A.txt('3/4'));
    K.mobile(gC, []);
    /* sièges inclinés (bagues de laiton qui avancent dans la chambre) */
    var gS = P('sieges');
    [1, -1].forEach(function (s) { H.p(A.incliner(K.tour(K.clos([[9.3, 2.4], [12.2, 2.4], [12.2, 13], [9.3, 13]]), 'x', 36), 10, 2.4, .065), 'laiton', gS).scale.x = s; });
    K.mobile(gS, [[.08, .9, 0, -46, 0]]);
    /* coin : disque plus mince en bas qu'en haut, écrou du haut vissé sur la tige */
    var gCo = P('coin'), cI = new T.Group(), gw = K.cyl(11.5, 7, 'x', 40), pw = gw.attributes.position, i; gCo.add(cI);
    for (i = 0; i < pw.count; i++) pw.setX(i, pw.getX(i) * (5.5 + .13 * pw.getY(i)) / 7);
    gw.computeVertexNormals();
    H.e(gw, 'laiton', cI); H.e(K.tour([[0, 5], [5.6, 5], [5.6, 15.4], [4.6, 16.5], [0, 16.5]], 'y', 24), 'laiton', cI);
    K.mobile(gCo, [[.08, .9, 0, 52, 0]]);
    var gCh = P('chapeau'); A.chapeau(gCh, Y0, Rf, 'bronze'); K.mobile(gCh, [[.08, .9, 0, 112, 0]]);
    var gG = P('garniture'), gEc = P('ecrou'); A.presse(gG, gEc, Y0, 3.5);
    K.mobile(gG, [[.08, .9, 0, 136, 0]]); K.mobile(gEc, [[.08, .9, 0, 150, 0]]);
    /* tige filetée (ne monte pas) : collet retenu sous le col du chapeau */
    var gT = P('tige'), tI = new T.Group(); gT.add(tI);
    H.e(K.tour([[0, 10]].concat(K.filet(3.4, 10.5, 41, 1.6, .65), [[3.5, 41.3], [3.5, Y0 + 19.8], [5.8, Y0 + 19.8], [5.8, Y0 + 22], [3.5, Y0 + 22], [3.5, Y0 + 46], [2.5, Y0 + 46.6], [2.5, Y0 + 57], [0, Y0 + 57]]), 'y', 20), 'laiton', tI, { ar: false });
    K.mobile(gT, [[.08, .9, 0, 88, 0]]);
    var gV = P('volant'), vol = A.volant(gV, Y0 + 49.6, 26, 'volantR'); K.mobile(gV, [[.08, .9, 0, 176, 0]]);
    A.tuyaux(-xf, xf, 105);
    H.anc(gC, -15, -19, 0); H.anc(gS, 8, -11, 0); H.anc(gCo, -3, 2, 0); H.anc(gCh, 15, Y0 + 14, 0); H.anc(gG, -6, Y0 + 33, 0); H.anc(gEc, 11.5, Y0 + 37, 0); H.anc(gT, 3, Y0 + 44, 0); H.anc(gV, -24, Y0 + 52, 0);
    H.cadre('tout', [-107, -24, -30, 107, Y0 + 62, 30]); H.cadre('valve', [-48, -24, -28, 48, Y0 + 62, 28]); H.cadre('coeur', [-30, -22, -20, 30, Y0 + 26, 20]);
    return K.fin({ k: k, coin: cI, volant: vol, tigeIn: tI, course: COURSE });
  }

  // ===== VALVE : soupape =====
  /* Robinet à soupape 3/4 po (« globe »), bronze, à souder, tige MONTANTE. Cloison en S : l'eau arrive SOUS le siège horizontal,
     monte par le siège et repart au-dessus. Le clapet (porte-rondelle + rondelle) descend sur le siège. Flèche de sens coulée dans le corps. */
  function soupape(E) {
    var k = .42, H = plomb(E, 72 * k, k), K = H.K, T = K.T, A = robinetterie(H), P = A.P, Y0 = 22, COURSE = 8;
    var gC = P('corps'), Rf = A.cuve(gC, 'bronze', 14, 18, -18, Y0 + 6, 9.5), xf = A.bout(gC, 'bronze', 10, 1); A.bout(gC, 'bronze', 10, -1);
    function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function fS(x) { return (x < 0 ? 13 : -13) * sm((Math.abs(x) - 9.6) / 3.4); }
    function dessus(x) { return fS(x - 1.3) + 1.8; }
    function dessous(x) { return fS(x + 1.3) - 1.8; }
    H.p(A.dalle(8, 14.6, dessus, dessous, 9, 56), 'bronze', gC, { ar: false });   // cloison en S, percée au centre
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq);
    A.estampe(gMq, 18.3, 15.5, 7.5, .74, A.txt('3/4')); A.estampe(gMq, 18.3, -1, 8, .86, A.fleche);
    K.mobile(gC, []);
    var gSi = P('siege'); H.p(K.tour(K.clos([[6.8, -2.2], [8.5, -2.2], [8.5, 1.4], [9.4, 1.4], [9.4, 2.8], [6.8, 2.8]]), 'y', 36), 'laiton', gSi);
    K.mobile(gSi, [[.08, .9, 0, -44, 0]]);
    /* clapet : porte-rondelle de laiton, rondelle de caoutchouc, écrou */
    var gCl = P('clapet'), cI = new T.Group(); gCl.add(cI);
    H.e(K.cyl(9, 2.2, 'y', 32), 'caout', cI, { pos: [0, 3.6, 0], ar: false });
    H.e(K.tour([[0, 4.4], [9.1, 4.4], [9.1, 3.1], [10.6, 3.1], [10.6, 7], [6, 9.6], [6, 13], [0, 13]], 'y', 32), 'laiton', cI);
    H.e(H.hexa([[0, .6], [3.4, .6], [3.4, 2.6], [0, 2.6]], 'y'), 'inox', cI, { ar: 20 });
    K.mobile(gCl, [[.08, .9, 0, 40, 0]]);
    var gCh = P('chapeau'); A.chapeau(gCh, Y0, Rf, 'bronze'); K.mobile(gCh, [[.08, .9, 0, 104, 0]]);
    var gG = P('garniture'), gEc = P('ecrou'); A.presse(gG, gEc, Y0, 3.5);
    K.mobile(gG, [[.08, .9, 0, 128, 0]]); K.mobile(gEc, [[.08, .9, 0, 142, 0]]);
    var gT = P('tige'), tI = new T.Group(); gT.add(tI);
    H.e(K.tour([[0, 12], [3.5, 12], [3.5, Y0 + 5.6]].concat(K.filet(4.4, Y0 + 6, Y0 + 13, 1.6, .7), [[3.5, Y0 + 13.4], [3.5, Y0 + 46], [2.5, Y0 + 46.6], [2.5, Y0 + 57], [0, Y0 + 57]]), 'y', 20), 'laiton', tI, { ar: false });
    K.mobile(gT, [[.08, .9, 0, 82, 0]]);
    var gV = P('volant'), vol = A.volant(gV, Y0 + 49.6, 26, 'volantB'); K.mobile(gV, [[.08, .9, 0, 170, 0]]);
    A.tuyaux(-xf, xf, 105);
    H.anc(gC, -15, -20, 0); H.anc(gSi, 9, 2, 0); H.anc(gCl, -10, 7, 0); H.anc(gCh, 15, Y0 + 14, 0); H.anc(gG, -6, Y0 + 33, 0); H.anc(gEc, 11.5, Y0 + 37, 0); H.anc(gT, 3, Y0 + 44, 0); H.anc(gV, -24, Y0 + 52, 0);
    H.cadre('tout', [-107, -25, -30, 107, Y0 + 70, 30]); H.cadre('valve', [-48, -25, -28, 48, Y0 + 70, 28]); H.cadre('coeur', [-30, -23, -20, 30, Y0 + 26, 20]);
    return K.fin({ k: k, clapetIn: cI, tigeIn: tI, volant: vol, yVolant: Y0 + 49.6, course: COURSE, dalle: A.dalle, dessus: dessus, dessous: dessous });
  }

  // ===== VALVE : equerre =====
  /* Robinet d'arrêt d'équerre (robinet d'alimentation d'appareil), chromé, multi-tours à rondelle. Entrée 1/2 po à compression
     (écrou + bague) sur le bout de cuivre qui sort du mur (rosace) ; sortie 3/8 po à compression vers un flexible tressé (amorcé).
     Corps = paroi creuse tournée autour de X ; la sortie monte (col d'axe Y) par un orifice ouvert dans la paroi. */
  function equerre(E) {
    var k = .7, H = plomb(E, 54 * k, k), K = H.K, T = K.T, A = robinetterie(H), P = A.P, XS = 13, COURSE = 5;
    var gC = P('corps');
    H.corps(K.filet(10.3, -14, -6, 1.4, .7).concat([[12.2, -5], [12.2, 22], [10.5, 25], [9.4, 26]], K.filet(9.4, 26.5, 36, 1.3, .6)),
      [[9.2, -14], [8.05, -12.6], [8.05, -3], [5, -3], [5, 6], [8.2, 6], [8.2, 22], [4.2, 22], [4.2, 30], [6, 30], [6, 36]], 'x', 'chromeL', gC,
      [[XS - 4, XS + 4, H.sauf(270, H.al(4, 8.2))]], { seg: 44 });
    H.p(K.tour(K.clos([[4, 9.5], [7.4, 9.5], [7.4, 13]].concat(K.filet(7.4, 13.5, 24, 1.1, .55), [[4.9, 24], [4.9, 17], [4, 17]])), 'y', 28), 'chromeL', gC, { pos: [XS, 0, 0] });
    K.mobile(gC, []);
    var gSi = P('siege'); H.p(K.tour(K.clos([[4.8, 5.2], [6.6, 5.2], [6.6, 7.6], [4.8, 7.6]]), 'x', 28), 'laiton', gSi); K.mobile(gSi, []);
    /* rondelle, tige filetée, manette ovale : tout le bloc avance et recule en tournant */
    var gR = P('rondelle'), rI = new T.Group(); gR.add(rI);
    H.e(K.cyl(6, 2.6, 'x', 28), 'caout', rI, { pos: [8.6, 0, 0], ar: false }); H.e(K.cyl(2, 1.2, 'x', 12), 'inox', rI, { pos: [6.9, 0, 0], ar: false });
    K.mobile(gR, [[.08, .9, 34, 0, 0]]);
    var gT = P('tige'), tI = new T.Group(); gT.add(tI);
    H.e(K.tour([[0, 9.8], [6.6, 9.8], [6.6, 12.4], [3, 13.6], [3, 20]].concat(K.filet(4.3, 20.5, 29, 1.2, .5), [[3, 29.4], [3, 44], [0, 44]]), 'x', 20), 'laiton', tI, { ar: false });
    K.mobile(gT, [[.08, .9, 52, 0, 0]]);
    var gG = P('garniture'); H.p(K.tour(K.clos([[2.9, 29.7], [6.3, 29.7], [6.3, 34.5], [2.9, 34.5]]), 'x', 24), 'ptfe', gG); K.mobile(gG, [[.08, .9, 74, 0, 0]]);
    var gEc = P('ecrou');
    H.p(K.tour(K.clos([[3.2, 34.2], [5.8, 34.2], [5.8, 36.3], [3.2, 36.3]]), 'x', 24), 'chromeL', gEc, { ar: false });
    H.p(H.hexa(K.clos([[9.1, 27], [11.6, 27], [11.6, 38.3], [3.3, 38.3], [3.3, 35.8], [9.1, 35.8]]), 'x'), 'chromeL', gEc, { ar: 20 });
    K.mobile(gEc, [[.08, .9, 88, 0, 0]]);
    var gM = P('manette'), mI = new T.Group(), ov = K.tour([[0, 44], [9, 44], [13.6, 45.4], [15, 48], [13.6, 50.6], [9, 52], [0, 52]], 'x', 36); gM.add(mI);
    ov.scale(1, .6, 1); H.e(ov, 'chromeL', mI, { ar: false });
    H.e(K.tour([[0, 39.5], [4.8, 39.5], [5.6, 44.4], [0, 44.4]], 'x', 20), 'chromeL', mI, { ar: false });
    H.e(K.cyl(2.2, .8, 'x', 14), 'inox', mI, { pos: [52.2, 0, 0], ar: false });
    K.mobile(gM, [[.08, .9, 100, 0, 0]]);
    /* entrée à compression : écrou, bague (olive), tuyau de cuivre 1/2 po, mur et rosace */
    var gEn = P('ecrouC'); H.p(H.hexa(K.clos([[8.15, -23], [12, -23], [12, -7], [10.1, -7], [10.1, -20.4], [8.15, -20.4]]), 'x'), 'chromeL', gEn, { ar: 20 }); K.mobile(gEn, [[.08, .9, -20, 0, 0]]);
    var gBa = P('bague'); H.p(K.tour(K.clos([[7.9, -19.9], [8.6, -19.9], [9.7, -17.4], [9.7, -15.6], [8.4, -12.9], [7.9, -12.9]]), 'x', 32), 'laiton', gBa); K.mobile(gBa, [[.08, .9, -9, 0, 0]]);
    var gTu = P('tuyauE'); A.tube(gTu, -84, -2.7, 7.95, 6.9); K.mobile(gTu, []);
    var gMu = P('mur'), fm = H.rr(-46, -40, 46, 60, 2); fm.holes.push(H.rond(0, 0, 9));
    var geoM = new T.ExtrudeGeometry(fm, { depth: 13, bevelEnabled: false, curveSegments: 16 }); geoM.rotateY(Math.PI / 2); geoM.translate(-71, 0, 0);
    H.p(geoM, 'gypse', gMu, { ar: 30 }); K.mobile(gMu, []);
    var gRo = P('rosace'); H.p(K.tour(K.clos([[8.1, -58.3], [23, -58.3], [23, -57.2], [15, -54], [10.5, -53.2], [8.1, -53.2]]), 'x', 40), 'chromeL', gRo); K.mobile(gRo, [[.08, .9, 14, 0, 0]]);
    /* sortie 3/8 po : écrou à compression, embout, virole sertie et flexible tressé d'acier inoxydable */
    var gF = P('flexible'), fI = new T.Group(); fI.position.x = XS; gF.add(fI);
    H.p(H.hexa(K.clos([[7.2, 13], [9, 13], [9, 26.6], [5.3, 26.6], [5.3, 24.4], [7.2, 24.4]]), 'y'), 'chromeL', fI, { ar: 20 });
    H.p(K.tour(K.clos([[3, 17.3], [4.75, 17.3], [4.75, 24.2], [5.6, 24.2], [5.6, 25.7], [4.4, 25.7], [4.4, 40], [3, 40]]), 'y', 20), 'laiton', fI, { ar: false });
    H.p(K.tour(K.clos([[5.3, 26.4], [6.5, 26.4], [6.5, 42], [5.3, 42]]), 'y', 20), 'inox', fI);
    var hose = H.tuyau(fI, [[0, 38, 0], [0, 76, 0], [-14, 124, 0]], 5.6, 3.2, 'tresse', 55);
    K.mobile(gF, [[.08, .9, 0, 46, 0]]);
    H.anc(gC, 4, -12, 0); H.anc(gSi, 6, 6.6, 0); H.anc(gR, 9, -6, 0); H.anc(gT, 24, 4, 0); H.anc(gG, 32, -6, 0); H.anc(gEc, 33, 11.6, 0); H.anc(gM, 48, 9, 0);
    H.anc(gEn, -15, 12, 0); H.anc(gBa, -16, -9.7, 0); H.anc(gTu, -40, -8, 0); H.anc(gMu, -64, 48, 0); H.anc(gRo, -56, -22, 0); H.anc(gF, XS + 6, 60, 0);
    H.cadre('tout', [-86, -40, -32, 62, 126, 32]); H.cadre('valve', [-34, -18, -18, 58, 46, 18]); H.cadre('coeur', [-6, -14, -12, 40, 28, 12]); H.cadre('entree', [-64, -26, -24, 14, 26, 24]);
    return K.fin({ k: k, XS: XS, bloc: [rI, tI, mI], course: COURSE, courbe: hose.userData.courbe });
  }

  // ===== VALVE : clapet =====
  /* Clapet de retenue à battant 3/4 po, bronze, à souder. Chambre creuse d'axe vertical, bouchon de visite vissé sur le dessus,
     siège incliné (bague de laiton) du côté de l'entrée, battant articulé sur un axe d'acier inoxydable, flèche de sens coulée.
     Repère du battant : l'axe est à l'origine du groupe ; fermé, le groupe est tourné de 15° ; ouvert, de 62°. */
  function clapet(E) {
    var k = .42, H = plomb(E, 66 * k, k), K = H.K, T = K.T, A = robinetterie(H), P = A.P, HX = -9.98, HY = 15.27;
    var gC = P('corps'), Rf = A.cuve(gC, 'bronze', 18, 22, -17, 27, 9.5), xf = A.bout(gC, 'bronze', 15, 1); A.bout(gC, 'bronze', 15, -1);
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq);
    A.estampe(gMq, 22.3, 12, 8, .6, A.txt('3/4')); A.estampe(gMq, 22.3, -1, 9, .95, A.fleche);
    K.mobile(gC, []);
    var gSi = P('siege'); H.p(A.incliner(K.tour(K.clos([[9.3, -19], [12.3, -19], [12.3, -8.7], [9.3, -8.7]]), 'x', 36), -17, -8.7, -.268), 'laiton', gSi);
    K.mobile(gSi, [[.08, .9, 0, -50, 0]]);
    var gBa = P('battant'), bI = new T.Group(); bI.position.set(HX, HY, 0); gBa.add(bI);
    H.e(K.tour([[0, -3], [11, -3], [11.7, -2.4], [11.7, -.8], [9, 0], [0, 0]], 'x', 36), 'laiton', bI, { pos: [0, -15, 0] });
    H.e(H.hexa([[0, -.2], [3.6, -.2], [3.6, 3.2], [0, 3.2]], 'x'), 'inox', bI, { pos: [0, -15, 0], ar: 20 });
    H.e(H.bois(-.4, -13, 3, 1.2, 1.2, 7.5, .6), 'laiton', bI, { ar: false });
    H.e(K.cyl(2.9, 9.5, 'z', 18), 'laiton', bI);
    K.mobile(gBa, [[.08, .9, 0, 62, 0]]);
    var gAx = P('axe'); H.p(K.cyl(1.4, 31, 'z', 12), 'inox', gAx, { pos: [HX, HY, 0], ar: false }); K.mobile(gAx, [[.08, .9, 0, 62, 0], [.5, .95, 0, 14, 0]]);
    var gBo = P('bouchon');
    H.p(K.tour([[0, 20.7], [Rf + .3, 20.7]].concat(K.filet(Rf + .3, 21.2, 27, 1.5, .6), [[23.5, 27.2], [23.5, 30], [21.5, 31.6], [0, 31.6]]), 'y', 44), 'bronze', gBo);
    H.p(H.hexa([[0, 31.3], [12.5, 31.3], [12.5, 38.5], [0, 38.5]], 'y'), 'bronze', gBo, { ar: 20 });
    K.mobile(gBo, [[.08, .9, 0, 96, 0]]);
    A.tuyaux(-xf, xf, 105);
    H.anc(gC, -20, -19, 0); H.anc(gSi, -14, -12, 0); H.anc(gBa, -4, 2, 0); H.anc(gAx, HX, HY + 2, 0); H.anc(gBo, 10, 36, 0);
    H.cadre('tout', [-107, -24, -30, 107, 42, 30]); H.cadre('valve', [-52, -24, -26, 52, 42, 26]); H.cadre('coeur', [-30, -22, -22, 30, 34, 22]);
    return K.fin({ k: k, battant: bI });
  }

  // ===== VALVE : papillon =====
  /* Vanne papillon 2 po « entre brides » (wafer), montée entre deux brides de tuyau d'acier 2 po et serrée par 4 boulons.
     Corps de fonte (anneau + col + platine), manchette d'EPDM qui fait le siège et les joints de bride, disque d'acier inoxydable
     sur un axe, poignée à gâchette et plaque crantée à 10 positions (un cran aux 10°). */
  function papillon(E) {
    var k = .3, H = plomb(E, 96 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, D = 42.7, i;
    var gC = P('corps');
    H.p(K.tour(K.clos([[29, -21.5], [47, -21.5], [49, -19.5], [49, 19.5], [47, 21.5], [29, 21.5]]), 'x', 56), 'fonteB', gC);
    H.p(K.tour(K.clos([[7.3, 45], [14, 45], [14, 86], [18, 91], [18, 93], [7.3, 93]]), 'y', 32), 'fonteB', gC);
    var fp = H.rr(-25, -25, 25, 25, 6); fp.holes.push(H.rond(0, 0, 7.3)); H.p(A.plaque(fp, 7, 92.5), 'fonteB', gC, { ar: 30 });
    H.p(K.tour([[0, -60], [10, -60], [11.5, -57.5], [11.5, -45], [7.3, -45], [7.3, -55], [0, -55]], 'y', 28), 'fonteB', gC);
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) { H.p(K.tour(K.clos([[9, -15], [13.5, -15], [13.5, 15], [9, 15]]), 'x', 20), 'fonteB', gC, { pos: [0, c[0] * D, c[1] * D] }); });
    K.mobile(gC, []);
    var gMa = P('manchette');
    H.p(K.tour(K.clos([[25, -22.5], [35, -22.5], [35, -20.8], [29.4, -20.8], [29.4, 20.8], [35, 20.8], [35, 22.5], [25, 22.5]]), 'x', 56), 'caout', gMa);
    K.mobile(gMa, [[.08, .9, 0, -112, 0]]);
    var gD = P('disque'), dI = new T.Group(); gD.add(dI);
    H.e(K.tour([[0, -4.6], [9, -4.6], [24.6, -1.4], [25.6, -.5], [25.6, .5], [24.6, 1.4], [9, 4.6], [0, 4.6]], 'z', 48), 'inox', dI);   // dessiné OUVERT (dans le plan du tuyau)
    H.e(K.cyl(8.4, 50.6, 'y', 20), 'inox', dI, { ar: false });
    K.mobile(gD, [[.08, .5, 0, -112, 0], [.5, .95, 0, 0, 80]]);
    var gAx = P('axe'), aI = new T.Group(); gAx.add(aI);
    H.e(K.cyl(7, 172, 'y', 20), 'inox', aI, { pos: [0, 32, 0], ar: false }); H.e(new T.BoxGeometry(9.4, 9, 9.4), 'inox', aI, { pos: [0, 122, 0] });
    K.mobile(gAx, [[.08, .9, 0, 150, 0]]);
    /* plaque crantée (vue de dessus : ouvert = poignée le long du tuyau, fermé = poignée en travers) */
    var gPl = P('plaque'), pts = [], a;
    function pp(r, d) { var q = d * PI / 180; pts.push(new T.Vector2(r * Math.cos(q), -r * Math.sin(q))); }
    pp(57, -13);
    for (i = 0; i < 10; i++) { a = i * 10; pp(57, a - 2.2); pp(51.5, a - 1.5); pp(51.5, a + 1.5); pp(57, a + 2.2); }
    pp(57, 103);
    for (a = 115; a <= 335; a += 10) pp(25, a);
    var fpl = new T.Shape(pts); fpl.holes.push(H.rond(0, 0, 7.4)); H.e(A.plaque(fpl, 3, 99.8), 'galva', gPl, { ar: 25 });
    K.mobile(gPl, [[.08, .9, 0, 176, 0]]);
    var gPo = P('poignee'), pI = new T.Group(); gPo.add(pI);
    H.e(K.tour([[0, 104], [13, 104], [14.5, 107], [14.5, 124], [11.5, 128], [0, 128]], 'y', 28), 'rougeV', pI);
    H.e(A.plat([[9, 117], [50, 121], [150, 121], [226, 117]], 8, 22, 1.6), 'rougeV', pI, { ar: false });
    H.e(H.bois(150, 110.5, 232, 126.5, 6, 27, 3), 'rougeV', pI, { ar: false });
    H.e(A.plat([[46, 109], [58, 109.6], [100, 111], [142, 106.5]], 3, 11, .5), 'acier', pI, { ar: 30 });
    H.e(new T.BoxGeometry(5, 11.5, 2.6), 'acier', pI, { pos: [53.6, 104.6, 0] });
    K.mobile(gPo, [[.08, .9, 0, 210, 0]]);
    /* brides de tuyau, tuyaux d'acier 2 po, boulons */
    [['brideE', -1], ['brideS', 1]].forEach(function (c) {
      var g = P(c[0]);
      H.p(K.tour(K.clos([[26.25, 22.2], [46, 22.2], [46, 23.8], [76, 23.8], [76, 41], [45, 41], [39, 48], [39, 62], [30.2, 62], [30.2, 42], [26.25, 42]]), 'x', 56), 'acierN', g).scale.x = c[1];
      K.mobile(g, [[.08, .9, c[1] * 70, 0, 0]]); H.anc(g, c[1] * 34, -76, 0);
    });
    var gBl = P('boulons');
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) {
      var q = [0, c[0] * D, c[1] * D];
      H.p(K.cyl(7.9, 108, 'x', 12), 'acier', gBl, { pos: [8, q[1], q[2]], ar: false });
      H.p(H.hexa([[0, -52], [12, -52], [12, -40.7], [0, -40.7]], 'x'), 'acier', gBl, { pos: q, ar: 20 });
      H.p(H.hexa(K.clos([[7.6, 40.7], [12, 40.7], [12, 53.5], [7.6, 53.5]]), 'x'), 'acier', gBl, { pos: q, ar: 20 });
    });
    K.mobile(gBl, [[.08, .9, 0, 0, -150]]);
    A.tuyaux(-42, 42, 200, { ro: 30.15, ri: 26.25, nom: 'acierN', dE: 120, dS: 120 });
    H.anc(gC, -30, 62, 0); H.anc(gMa, 12, -25, 0); H.anc(gD, 6, 8, 0); H.anc(gAx, 7, 70, 0); H.anc(gPl, -24, 101, 0); H.anc(gPo, 150, 128, 0); H.anc(gBl, -46, D + 12, 0);
    H.cadre('tout', [-205, -80, -80, 235, 134, 80]); H.cadre('valve', [-90, -80, -80, 235, 134, 80]); H.cadre('coeur', [-70, -62, -50, 70, 62, 50]); H.cadre('haut', [-60, 40, -50, 235, 134, 50]);
    return K.fin({ k: k, rot: [dI, aI, pI] });
  }

  // ===== VALVE : bonhomme =====
  /* Robinet d'arrêt de service (« bonhomme à eau », robinet de branchement) dans son terrain en coupe. Repère : y = 0 au niveau du gazon,
     la rue à gauche, la maison à droite. Distances HORIZONTALES raccourcies ; profondeurs et pièces à l'échelle.
     Conduite principale en bout (axe Z), robinet de prise à 45°, col de cygne, branchement de cuivre 3/4 po, robinet à tournant sphérique
     à compression, boîte de service télescopique avec tige de manœuvre et couvercle « EAU », clé en T, fondation et compteur suggérés. */
  function bonhomme(E) {
    var k = .024, H = plomb(E, 2760 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, Sx = A.SOLS, i;
    var XM = -2400, YM = -2000, YR = -1900, Z0 = -800, Z1 = 500, ZM = (Z0 + Z1) / 2, D = Math.SQRT1_2;
    /* ---------- terrain : rue, trottoir, gazon ; couches en coupe ---------- */
    var gSol = P('sol');
    A.sol(gSol, { z0: Z0, z1: Z1,
      profil: [[-3000, -2560], [3400, -2560], [3400, -2200], [2500, -2200], [2500, 0], [-1700, 0], [-1700, -150], [-3000, -150]],
      surfaces: [[-3000, -1700, -150, 'asphalte'], [-1700, -450, 0, 'beton'], [-450, 2500, 0, 'gazon']], faces: [[-1700, -150, 0, 'beton', -1]],
      coupes: [[-3000, -2560, -1700, -150, Sx.terre], [-1700, -2560, 3400, 0, Sx.terre], [-3000, -230, -1700, -150, Sx.asphalte, 1], [-3000, -520, -1700, -230, Sx.pierre, 1],
        [-1700, -120, -450, 0, Sx.beton, 1], [-1700, -280, -450, -120, Sx.pierre, 1], [-450, -40, 2500, 0, Sx.gazon, 1], [-450, -230, 2500, -40, Sx.vege, 1],
        [-2650, -2190, -2150, -1730, Sx.sable, 1], [-2150, -2050, 2500, -1750, Sx.sable, 1]] });
    A.masque(gSol, K.cyl(87.5, Z1 - Z0, 'z', 40), [XM, YM, ZM]);
    A.masqueBoite(gSol, 2500, -2200, 3400, 10, Z0, Z1); A.masqueBoite(gSol, 2350, -2500, 2900, -2199, Z0, Z1); A.masqueBoite(gSol, -96, YR - 100, 96, YR - 69, -96, 96);
    A.masque(gSol, K.tour([[0, -70], [72, -70], [72, 40], [60, 75], [34, 100], [33, 118], [33, 900], [41, 900], [41, 1838], [62, 1860], [62, 1899], [0, 1899]], 'y', 40), [0, YR, 0]);
    K.mobile(gSol, [[.04, .5, 0, 0, -2300]]); H.anc(gSol, 1500, -900, 0);
    var gGel = P('gel');
    A.pointille(gGel, [[-3000, -1500], [2500, -1500]], 0x24456e); A.texte(gGel, 'Ligne de gel (profondeur à valider)', 420, -1400, 150, '#24456e');
    A.pointille(gGel, [[-1150, 0], [-1150, YR]], 0x1e2a44, true); A.pointille(gGel, [[-1195, 0], [-1105, 0]], 0x1e2a44, true); A.pointille(gGel, [[-1195, YR], [-1105, YR]], 0x1e2a44, true);
    A.texte(gGel, 'environ 1,8 à 2,1 m', -1100, -820, 150); A.texte(gGel, '(à valider)', -1100, -1000, 120);
    K.mobile(gGel, [[.04, .5, 0, 0, -2300]]); H.anc(gGel, 1900, -1500, 0);
    /* ---------- conduite principale (en bout) et robinet de prise sur sa sellette ---------- */
    var gCo = P('conduite'); H.p(K.tour(K.clos([[76, Z0 + 1], [87.5, Z0 + 1], [87.5, Z1 - 1], [76, Z1 - 1]]), 'z', 48), 'pvcBleu', gCo, { pos: [XM, YM, 0] });
    K.mobile(gCo, []); H.anc(gCo, XM - 60, YM - 60, 0);
    var gPr = P('prise'), pr = A.dans(gPr, XM, YM); pr.rotation.z = -PI / 4;
    H.p(K.tour(K.clos([[87.2, -42], [93.5, -42], [93.5, 42], [87.2, 42]]), 'z', 48), 'inox', gPr, { pos: [XM, YM, 0] });
    H.p(K.tour(K.clos([[12.6, 86], [24, 86], [24, 100], [12.6, 100]]), 'y', 24), 'inox', pr);
    H.p(K.tour(K.clos([[5.5, 74], [13, 74], [13, 100], [19, 104], [19, 126], [15.2, 130], [15.2, 148], [11.25, 148], [11.25, 130], [5.5, 130]]), 'y', 28), 'bronze', pr);
    H.e(K.cyl(7.6, 46, 'z', 18), 'laiton', pr, { pos: [0, 115, 0], ar: false }); H.e(new T.BoxGeometry(9, 9, 9), 'laiton', pr, { pos: [0, 115, 27] });
    H.p(H.hexa(K.clos([[11.3, 140], [18.5, 140], [18.5, 164], [11.3, 164]]), 'y'), 'bronze', pr, { ar: 20 });
    A.masque(pr, K.cyl(19, 92, 'y', 16), [0, 120, 0]);
    K.mobile(gPr, []); H.anc(gPr, XM + 110, YM + 60, 0);
    /* ---------- branchement de cuivre mou 3/4 po : col de cygne, puis à l'horizontale sous la ligne de gel ---------- */
    var gE = P('branchE'), x0 = XM + 131 * D, y0 = YM + 131 * D;
    var tE = H.tuyau(gE, [[x0, y0, 0], [x0 + 95, y0 + 95, 0], [-2000, -1765, 0], [-1800, -1900, 0], [-25.6, YR, 0]], 11.1, 9.47, 'cuivre', 150);
    A.masque(gE, new T.TubeGeometry(tE.userData.courbe, 160, 11.1, 10, false)); K.mobile(gE, []); H.anc(gE, -1000, YR - 12, 0);
    var gS = P('branchS'), tS = H.tuyau(gS, [[25.6, YR, 0], [2860, YR, 0], [2860, -1330, 0]], 11.1, 9.47, 'cuivre', 60);
    A.masque(gS, new T.TubeGeometry(tS.userData.courbe, 120, 11.1, 10, false)); K.mobile(gS, []); H.anc(gS, 1300, YR - 12, 0);
    /* ---------- le robinet d'arrêt : corps de bronze creux, bille percée, sièges, tête à té, écrous à compression ---------- */
    var gR = P('robinet'), rb = A.dans(gR, 0, YR);
    H.corps(K.filet(15.6, -48, -36, 1.6, .7).concat([[19, -33], [19, -22], [22, -18], [22, 18], [19, 22], [19, 33]], K.filet(15.6, 36, 48, 1.6, .7)),
      [[11.25, -48], [11.25, -26], [9.5, -26], [9.5, -13.5], [13.6, -13.5], [13.6, -6.5], [16.4, -6.5], [16.4, 6.5], [13.6, 6.5], [13.6, 13.5], [9.5, 13.5], [9.5, 26], [11.25, 26], [11.25, 48]], 'x', 'bronze', rb,
      [[-4, 4, H.sauf(270, H.al(4, 16.4))]], { seg: 44 });
    H.p(K.tour(K.clos([[4, 20], [9.5, 20], [9.5, 33], [6.3, 33], [6.3, 26], [4, 26]]), 'y', 28), 'bronze', rb);
    K.mobile(gR, []); H.anc(gR, 30, YR - 22, 0);
    var gEc = P('ecrous');
    [1, -1].forEach(function (s) {
      H.p(H.hexa(K.clos([[11.3, 62], [18.5, 62], [18.5, 35], [15.3, 35], [15.3, 56], [11.3, 56]].reverse()), 'x'), 'bronze', A.dans(gEc, 0, YR), { ar: 20 }).scale.x = s;
      H.p(K.tour(K.clos([[11, 48.4], [15.4, 48.4], [15.4, 55.6], [11, 55.6]]), 'x', 24), 'caout', A.dans(gEc, 0, YR), { ar: false }).scale.x = s;
    });
    K.mobile(gEc, [[.5, .95, 0, 0, 200]]); H.anc(gEc, -50, YR + 19, 0);
    var gSi = P('sieges');
    [1, -1].forEach(function (s) { H.p(K.tour(K.clos([[9.7, 10.5], [12.9, 6.3], [13.9, 6.3], [13.9, 13.8], [9.7, 13.8]]), 'x', 32), 'ptfe', A.dans(gSi, 0, YR)).scale.x = s; });
    K.mobile(gSi, [[.5, .95, 0, 0, 320]]); H.anc(gSi, 11, YR - 13, 0);
    var gB = P('bille'), bI = A.dans(gB, 0, YR), arc = [], f0 = Math.acos(9.5 / 14.5);
    for (i = 0; i <= 16; i++) { var f = -f0 + 2 * f0 * i / 16; arc.push([14.5 * Math.cos(f), 14.5 * Math.sin(f)]); }
    H.e(K.tour(K.clos(arc), 'x', 40), 'billeCh', bI, { ar: false });   // bille entière, corps coupé
    K.mobile(gB, [[.5, .95, 0, 0, 440]]); H.anc(gB, 0, YR, 0);
    var gTe = P('tete'), hI = A.dans(gTe, 0, YR);
    H.e(K.tour([[0, 13], [3.5, 13], [3.5, 26.4], [5.9, 26.4], [5.9, 31.6], [3.5, 31.6], [3.5, 34], [9, 34], [9, 37], [0, 37]], 'y', 20), 'laiton', hI, { ar: false });
    H.e(new T.BoxGeometry(9, 3.2, 3), 'laiton', hI, { pos: [0, 13.4, 0], ar: false });
    H.e(H.bois(-22, 36.6, 22, 47.6, 3, 11, 1), 'bronze', hI, { ar: false });
    K.mobile(gTe, [[.5, .95, 0, 0, 560]]); H.anc(gTe, 22, YR + 42, 0);
    /* ---------- boîte de service : cloche à cheval sur le robinet (arches pour le tuyau), tube du bas, rallonge coulissante, couvercle ---------- */
    var gBo = P('boite'), aA = H.al(23, 64);
    H.corps([[72, -70], [72, 40], [60, 75], [34, 100], [33, 118], [33, 1100]], [[64, -70], [64, 38], [53, 70], [28, 96], [27, 118], [27, 1100]], 'y', 'fonteN', A.dans(gBo, 0, YR),
      [[-70, 26, [[90 + aA, 270 - aA], [270 + aA, 450 - aA]]]], { seg: 44 });
    H.p(new T.BoxGeometry(190, 30, 190), 'beton', gBo, { pos: [0, YR - 85, 0], ar: 30 });
    K.mobile(gBo, []); H.anc(gBo, 72, YR + 20, 0);
    var gRa = P('rallonge'); H.p(K.tour(K.clos([[34.5, 900], [41, 900], [41, 1838], [62, 1860], [62, 1898], [50.6, 1898], [50.6, 1878], [34.5, 1872]]), 'y', 44), 'fonteN', A.dans(gRa, 0, YR));
    K.mobile(gRa, [[.5, .95, 0, 420, 0]]); H.anc(gRa, 41, -600, 0);
    var gCv = P('couvercle'), cI = A.dans(gCv, 0, 0);
    H.p(K.tour([[0, -21], [49.8, -21], [49.8, -4.5], [47, -2.4], [0, -2.4]], 'y', 40), 'fonteN', cI); A.rondTexte(cI, 'EAU', 46, -2);
    K.mobile(gCv, [[.5, .95, 0, 900, 0]]); H.anc(gCv, 0, 4, 0);
    var gTi = P('tige'), tI = A.dans(gTi, 0, YR);
    [8.6, -8.6].forEach(function (z) { H.e(new T.BoxGeometry(9, 22, 4.4), 'acier', tI, { pos: [0, 44, z] }); });
    H.e(new T.BoxGeometry(11, 7, 21.6), 'acier', tI, { pos: [0, 58, 0] });
    H.e(K.cyl(6, 1542, 'y', 12), 'acier', tI, { pos: [0, 832, 0], ar: false }); H.e(K.cyl(23, 5, 'y', 24), 'acier', tI, { pos: [0, 1480, 0] });
    H.e(new T.BoxGeometry(13, 32, 13), 'acier', tI, { pos: [0, 1618, 0] });
    K.mobile(gTi, [[.5, .95, 0, 220, 0]]); H.anc(gTi, 6, -1100, 0);
    /* ---------- clé en T (posée dans le gazon tant que le robinet est ouvert) ---------- */
    var gCl = P('cle'), kI = A.dans(gCl, 0, 0), kS = new T.Group(); kI.add(kS);
    H.e(K.tour(K.clos([[8.4, 0], [14, 0], [14, 66], [8.4, 84]]), 'y', 20), 'acier', kS); H.e(K.cyl(8, 1424, 'y', 14), 'acier', kS, { pos: [0, 790, 0], ar: false });
    H.e(K.cyl(9, 440, 'x', 14), 'acier', kS, { pos: [0, 1500, 0], ar: false });
    K.mobile(gCl, []);
    /* ---------- maison : mur de fondation, semelle, dalle ; robinet d'arrêt intérieur et compteur (suggérés, laissés entiers) ---------- */
    var gFo = P('fondation');
    H.p(new T.BoxGeometry(250, 2760, Z1 - Z0), 'beton', gFo, { pos: [2625, -930, ZM], ar: 30 }); H.p(new T.BoxGeometry(550, 200, Z1 - Z0), 'beton', gFo, { pos: [2625, -2400, ZM], ar: 30 });
    H.p(new T.BoxGeometry(650.5, 100, Z1 - Z0), 'beton', gFo, { pos: [3075, -2150, ZM], ar: 30 }); H.p(new T.BoxGeometry(200, 300, Z1 - Z0), 'plastBlanc', gFo, { pos: [2600, 600, ZM], ar: 30 });
    K.mobile(gFo, [[.04, .5, 600, 0, 0]]); H.anc(gFo, 2625, -600, 0);
    var gCp = P('compteur'), cp = A.dans(gCp, 2860, 0);
    H.e(K.tour(K.clos([[11, -1745], [16, -1745], [18.5, -1735], [18.5, -1685], [16, -1675], [11, -1675]]), 'y', 20), 'laiton', cp);
    H.e(A.plat([[0, -1710], [26, -1706], [34, -1690], [100, -1690]], 3, 14, .5), 'rougeV', cp, { ar: false });
    H.e(K.tour([[0, -42], [44, -42], [52, -24], [52, 8], [44, 26], [36, 30], [36, 50], [31, 56], [0, 56]], 'z', 32), 'bronze', cp, { pos: [0, -1500, 0] });
    H.e(K.tour([[0, 56.2], [30, 56.2], [30, 60], [0, 60]], 'z', 24), 'plastBlanc', cp, { pos: [0, -1500, 0], ar: false });
    K.mobile(gCp, [[.04, .5, 600, 0, 0]]); H.anc(gCp, 2912, -1500, 0);
    H.cadre('tout', [-3000, -2540, -150, 3400, 860, 150]); H.cadre('robinet', [-140, -1985, -60, 140, -1790, 60]); H.cadre('boite', [-1300, -2060, -100, 1300, 1250, 100]);
    H.cadre('rue', [-2900, -2300, -120, -1500, -1450, 120]); H.cadre('maison', [2000, -2500, -150, 3400, -1150, 150]);
    return K.fin({ k: k, YR: YR, XM: XM, YM: YM, ZL: [Z0, Z1], bille: bI, tete: hI, tige: tI, cle: kI, cleS: kS, couv: cI, courbeE: tE.userData.courbe, courbeS: tS.userData.courbe });
  }

  // ===== VALVE : opercule =====
  /* Vanne à opercule caoutchouté 6 po, enterrée sous la chaussée, à brides, tige NON montante, carré de manœuvre de 2 po, bouche à clé
     jusqu'à la chaussée et longue clé en T. Repère : y = 0 = dessus de l'asphalte ; axe de la conduite à YV. Le fond du corps est lisse,
     au niveau du bas du tuyau (pas de logement) ; l'opercule gainé de caoutchouc se serre entre deux portées du corps. */
  function opercule(E) {
    var k = .03, H = plomb(E, 2380 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, Sx = A.SOLS, YV = -2000, Z0 = -650, Z1 = 450, ZM = (Z0 + Z1) / 2, COURSE = 165, i;
    var gSol = P('sol');
    A.sol(gSol, { z0: Z0, z1: Z1, profil: [[-1600, -2350], [1600, -2350], [1600, 0], [-1600, 0]], surfaces: [[-1600, 1600, 0, 'asphalte']],
      coupes: [[-1600, -2350, 1600, 0, Sx.terre], [-1600, -100, 1600, 0, Sx.asphalte, 1], [-1600, -450, 1600, -100, Sx.pierre, 1], [-1600, -2250, 1600, -1720, Sx.sable, 1]] });
    A.masque(gSol, K.cyl(87.5, 3200, 'x', 32), [0, YV, 0]); A.masque(gSol, K.cyl(141, 404, 'x', 32), [0, YV, 0]);
    A.masque(gSol, K.tour([[0, -90], [97, -90], [113, -76], [113, 150], [131, 160], [131, 192], [106, 197], [125, 330], [125, 430], [80, 480], [75, 500], [75, 1700], [88, 1700], [88, 1940], [125, 1962], [125, 1999], [0, 1999]], 'y', 40), [0, YV, 0]);
    K.mobile(gSol, [[.04, .5, 0, 0, -1500]]); H.anc(gSol, 1000, -900, 0);
    var o = function (g) { return A.dans(g, 0, YV); };
    /* corps de fonte ductile peint époxy : chambre creuse d'axe vertical, fond lisse au niveau du bas du tuyau */
    var gC = P('corps'), aP = H.al(76, 100), cg = o(gC);
    H.corps([[0, -89], [96, -89], [112, -76], [112, 150], [130, 160], [130, 176]], [[0, -77], [100, -77], [100, 176]], 'y', 'rougeB', cg, [[-76, 76, [[90 + aP, 270 - aP], [270 + aP, 450 - aP]]]], { seg: 48 });
    [1, -1].forEach(function (s) {
      H.p(K.tour(K.clos([[76, 22], [93, 22], [93, 62], [118, 62], [118, 96], [97, 110], [97, 180], [140, 180], [140, 201], [76, 201]]), 'x', 48), 'rougeB', cg, { ar: 30 }).scale.x = s;
    });
    K.mobile(gC, []); H.anc(gC, -112, YV - 40, 0);
    /* opercule (coin) entièrement gainé de caoutchouc, écrou de laiton au sommet */
    var gO = P('opercule'), oI = o(gO);
    H.e(K.tour([[0, -23], [76, -23], [86, -14], [86, 14], [76, 23], [0, 23]], 'x', 44), 'caout', oI, { pos: [0, 5, 0] });
    H.e(H.bois(-23, 62, 23, 123, 8, 72, 4), 'caout', oI, { ar: false }); H.e(K.tour(K.clos([[15, 121], [27, 121], [27, 142], [15, 142]]), 'y', 20), 'laiton', oI);
    K.mobile(gO, [[.5, .95, 0, 0, 420]]); H.anc(gO, -20, YV + 20, 0);
    /* chapeau boulonné, joints toriques de la tige */
    var gCh = P('chapeau'), ch = o(gCh);
    H.p(K.tour(K.clos([[92, 176.5], [130, 176.5], [130, 192], [106, 197], [92, 262], [62, 304], [46, 316], [46, 384], [16.5, 384], [16.5, 300], [40, 294], [78, 250]]), 'y', 48), 'rougeB', ch);
    for (i = 0; i < 6; i++) { var a = (30 + 60 * i) * PI / 180; H.p(H.hexa([[0, 192], [11, 192], [11, 204], [0, 204]], 'y'), 'acier', ch, { pos: [117 * Math.cos(a), 0, 117 * Math.sin(a)], ar: 20 }); }
    [335, 362].forEach(function (y) { H.e(K.tore(17.6, 2.6, 'y', 24), 'caout', ch, { pos: [0, y, 0], ar: false }); });
    K.mobile(gCh, [[.5, .95, 0, 330, 0]]); H.anc(gCh, 80, YV + 262, 0);
    /* tige filetée non montante et carré de manœuvre de 2 po */
    var gT = P('tige'), tI = o(gT);
    H.e(K.tour([[0, 100]].concat(K.filet(15, 104, 276, 8, 2.6), [[15.5, 279], [26, 279], [26, 292], [15.5, 292], [15.5, 400], [0, 400]]), 'y', 20), 'inox', tI, { ar: false });
    H.e(K.tour([[0, 392], [34, 392], [36, 398], [29, 452], [0, 452]], 'y', 4), 'fonteN', tI).rotation.y = PI / 4;
    K.mobile(gT, [[.5, .95, 0, 520, 0]]); H.anc(gT, 28, YV + 425, 0);
    /* bouche à clé : cloche et tube, tête réglable, couvercle « EAU » (posé à côté pendant la manœuvre) */
    var gBc = P('bouche'), bc = o(gBc);
    H.corps([[125, 330], [125, 430], [80, 480], [75, 500], [75, 1900]], [[112, 330], [112, 424], [68, 474], [65, 500], [65, 1900]], 'y', 'fonteN', bc, [], { seg: 44 });
    H.p(K.tour(K.clos([[78, 1700], [88, 1700], [88, 1940], [125, 1962], [125, 1998], [100.6, 1998], [100.6, 1975], [78, 1968]]), 'y', 44), 'fonteN', bc);
    K.mobile(gBc, [[.5, .95, 0, 700, 0]]); H.anc(gBc, 75, -700, 0);
    var gCv = P('couvercle'), cv = A.dans(gCv, 300, 0);
    H.p(K.tour([[0, 1], [99.6, 1], [99.6, 19], [96, 22], [0, 22]], 'y', 40), 'fonteN', cv); A.rondTexte(cv, 'EAU', 90, 22.4); cv.position.z = -260;
    K.mobile(gCv, [[.5, .95, 0, 300, 0]]); H.anc(gCv, 300, 30, -260);
    var gK = P('cle'), kI = o(gK);
    H.e(K.tour(K.clos([[31, 396], [42, 396], [42, 470], [22, 500], [14, 500], [31, 462]]), 'y', 4), 'acier', kI).rotation.y = PI / 4;
    H.e(K.cyl(14, 2500, 'y', 14), 'acier', kI, { pos: [0, 1745, 0], ar: false }); H.e(K.cyl(15, 760, 'x', 14), 'acier', kI, { pos: [0, 2995, 0], ar: false });
    K.mobile(gK, [[.5, .95, 0, 1500, 0]]); H.anc(gK, 200, 990, 0);
    /* conduites de fonte ductile à brides, boulons */
    [['tuyauE', -1], ['tuyauS', 1]].forEach(function (c) {
      var g = P(c[0]), q = o(g);
      H.p(K.tour(K.clos([[76, 200.6], [140, 200.6], [140, 224], [98, 236], [87.5, 250], [87.5, 1600], [76, 1600]]), 'x', 48), 'fonteN', q, { ar: 30 }).scale.x = c[1];
      for (i = 0; i < 8; i++) {
        var a = (22.5 + 45 * i) * PI / 180, y = 120 * Math.cos(a), z = 120 * Math.sin(a);
        H.p(K.cyl(9, 76, 'x', 8), 'acier', q, { pos: [c[1] * 204, y, z], ar: false }); H.p(H.hexa([[0, -8], [14, -8], [14, 8], [0, 8]], 'x'), 'acier', q, { pos: [c[1] * 170, y, z], ar: 20 }); H.p(H.hexa([[0, -8], [14, -8], [14, 8], [0, 8]], 'x'), 'acier', q, { pos: [c[1] * 234, y, z], ar: 20 });
      }
      K.mobile(g, [[.5, .95, c[1] * 260, 0, 0]]); H.anc(g, c[1] * 900, YV - 90, 0);
    });
    H.cadre('tout', [-1600, -2350, -120, 1600, 1080, 120]); H.cadre('vanne', [-560, -2200, -150, 560, -1500, 150]); H.cadre('haut', [-900, -500, -200, 900, 1080, 200]);
    return K.fin({ k: k, YV: YV, opercule: oI, tige: tI, cle: kI, course: COURSE });
  }

  // ===== VALVE : prise =====
  /* Robinet de prise (« corporation ») vu de près : conduite principale 6 po en bout (axe Z), percée à 45° ; collier de prise (sellette)
     avec son joint ; robinet de bronze à boisseau quart de tour vissé dans le collier ; sortie à compression ; col de cygne de cuivre 3/4 po.
     Les pièces du robinet sont construites le long de l'axe du perçage (axe Y d'un groupe tourné de 45°). Le boisseau EST coupé :
     c'est son canal qu'on veut voir tourner. */
  function prise(E) {
    var k = .22, H = plomb(E, 150 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, D = Math.SQRT1_2;
    function ax(g) { var q = new T.Group(); q.rotation.z = -PI / 4; g.add(q); return q; }
    var gCo = P('conduite');
    H.corps([[87.5, -230], [87.5, 230]], [[76, -230], [76, 230]], 'z', 'pvcBleu', gCo, [[-6.4, 6.4, H.sauf(135, H.al(6.4, 76))]], { seg: 56 });
    K.mobile(gCo, []); H.anc(gCo, -70, -70, 0);
    var gCl = P('collier'), cl = ax(gCl);
    H.corps([[94.5, -48], [94.5, 48]], [[87.7, -48], [87.7, 48]], 'z', 'inoxS', gCl, [[-13, 13, H.sauf(135, H.al(13, 87.7))]], { seg: 56 });
    H.p(K.tour(K.clos([[12.8, 89], [27, 89], [27, 108], [12.8, 108]]), 'y', 28), 'inoxS', cl);
    H.p(K.tour(K.clos([[8, 86.2], [22, 86.2], [22, 89.4], [8, 89.4]]), 'y', 24), 'caout', cl, { ar: false });
    [1, -1].forEach(function (s) { H.p(new T.BoxGeometry(22, 16, 30), 'inoxS', gCl, { pos: [-104 * D + s * 9 * D, -104 * D - s * 9 * D, 0], ar: 30 }).rotation.z = PI / 4; });
    H.p(K.cyl(5, 62, 'y', 10), 'acier', ax(gCl), { pos: [0, -108, 30], ar: false }).rotation.z = PI / 2;
    K.mobile(gCl, [[.08, .9, -70, -70, 0]]); H.anc(gCl, 60, -76, 0);
    /* corps du robinet : filet d'entrée, logement du boisseau, filet de sortie à compression */
    var gR = P('robinet'), rb = ax(gR);
    H.p(K.tour(K.clos([[5.5, 72]].concat(K.filet(13, 72.5, 106, 2, .8), [[13, 108], [21, 112], [21, 144], [15.4, 148]], K.filet(15.4, 149, 166, 1.6, .7),
      [[11.25, 166], [11.25, 146], [5.5, 146], [5.5, 138.4], [10.2, 138.4], [10.2, 117.6], [5.5, 117.6]])), 'y', 36), 'bronze', rb);
    K.mobile(gR, [[.08, .9, 70, 70, 0]]); H.anc(gR, 21 * D + 128 * D, 128 * D - 21 * D, 0);
    /* boisseau quart de tour (coupé) : deux joues pleines autour du canal, tête carrée devant, écrou derrière */
    var gB = P('boisseau'), bo = ax(gB), bI = new T.Group(); bI.position.y = 128; bo.add(bI);
    function joue(s) { var f = new T.Shape(); f.absarc(0, 0, 10.5, s > 0 ? -1.02 : PI - 1.02, s > 0 ? 1.02 : PI + 1.02, false); f.closePath(); return new T.ExtrudeGeometry(f, { depth: 13, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -6.5); }
    H.p(joue(1), 'laiton', bI, { ar: false }); H.p(joue(-1), 'laiton', bI, { ar: false });
    H.p(K.cyl(10.5, 16, 'z', 28), 'laiton', bI, { pos: [0, 0, 14.4], ar: false }); H.p(K.cyl(10.5, 16, 'z', 28), 'laiton', bI, { pos: [0, 0, -14.4], ar: false });
    H.p(new T.BoxGeometry(9, 22, 12), 'laiton', bI, { pos: [0, 0, 28] }); H.p(H.hexa([[0, -30], [8, -30], [8, -22.2], [0, -22.2]], 'z'), 'laiton', bI, { ar: 20 });
    K.mobile(gB, [[.08, .9, 70, 70, 0], [.5, .95, 0, 0, 110]]); H.anc(gB, 128 * D, 128 * D, 0);
    var gEc = P('ecrou'), ec = ax(gEc);
    H.p(H.hexa(K.clos([[11.3, 152], [19, 152], [19, 178], [11.3, 178], [11.3, 172], [15.2, 172], [15.2, 152]].reverse()), 'y'), 'bronze', ec, { ar: 20 });
    H.p(K.tour(K.clos([[11, 166.4], [15.3, 166.4], [15.3, 171.6], [11, 171.6]]), 'y', 20), 'caout', ec, { ar: false });
    K.mobile(gEc, [[.08, .9, 150, 150, 0]]); H.anc(gEc, 165 * D + 19 * D, 165 * D - 19 * D, 0);
    /* col de cygne : le cuivre mou part vers le haut, fait une boucle souple, puis file à l'horizontale vers la maison */
    var gT = P('tuyauS'), tS = H.tuyau(gT, [[146.4 * D, 146.4 * D, 0], [215, 215, 0], [330, 262, 0], [450, 190, 0], [540, 120, 0], [760, 120, 0]], 11.1, 9.47, 'cuivre', 90);
    K.mobile(gT, [[.08, .9, 230, 230, 0]]); H.anc(gT, 330, 276, 0);
    H.cadre('tout', [-110, -120, -110, 770, 300, 110]); H.cadre('robinet', [-10, 20, -60, 230, 200, 60]); H.cadre('col', [60, 60, -60, 770, 300, 60]);
    return K.fin({ k: k, boisseau: bI, courbe: tS.userData.courbe });
  }

  // ===== VALVE : bornefontaine =====
  /* Borne-fontaine (borne d'incendie à corps sec) dans son terrain en coupe. Repère : y = 0 au gazon ; conduite latérale 6 po à YB, venant
     de la rue (à gauche), avec sa vanne d'isolement (suggérée, laissée entière) et sa bouche à clé. Coude de base (sabot) creux, siège de
     bronze, clapet principal SOUS le siège (il s'ouvre vers le bas, contre la pression), tige sur toute la hauteur, patin de drain qui
     dégage l'orifice de drainage quand le clapet est fermé, lit de pierre nette, bride de rupture au sol, tête à 3 prises. */
  function bornefontaine(E) {
    var k = .03, H = plomb(E, 2430 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, Sx = A.SOLS, YB = -2000, XV = -1120, Z0 = -600, Z1 = 450, ZM = (Z0 + Z1) / 2, i;
    var gSol = P('sol');
    A.sol(gSol, { z0: Z0, z1: Z1,
      profil: [[-1700, -2400], [1100, -2400], [1100, 0], [-650, 0], [-650, -150], [-1700, -150]],
      surfaces: [[-1700, -650, -150, 'asphalte'], [-650, -500, 0, 'beton'], [-500, 1100, 0, 'gazon']], faces: [[-650, -150, 0, 'beton', -1]],
      coupes: [[-1700, -2400, -650, -150, Sx.terre], [-650, -2400, 1100, 0, Sx.terre], [-1700, -230, -650, -150, Sx.asphalte, 1], [-1700, -520, -650, -230, Sx.pierre, 1], [-650, -300, -500, 0, Sx.beton, 1],
        [-500, -40, 1100, 0, Sx.gazon, 1], [-500, -230, 1100, -40, Sx.vege, 1], [-1700, -2230, -500, -1790, Sx.sable, 1], [-520, -2330, 600, -1690, Sx.nette, 1.4]] });
    A.masque(gSol, K.tour([[0, -2126], [104.5, -2126], [125.5, -2104], [125.5, -1905], [150.5, -1895], [150.5, -1850], [102.5, -1838], [102.5, 1], [0, 1]], 'y', 40));
    var gm = K.tour([[0, 79], [118, 79], [118, 128], [92, 140], [92, 190], [140, 190], [140, 236], [98, 248], [87.5, 262], [87.5, 1700], [0, 1700]], 'x', 32); gm.scale(-1, 1, 1); A.masque(gSol, gm, [0, YB, 0]);
    A.masqueBoite(gSol, 126, -2140, 430, -1880, -170, 170);
    A.masque(gSol, K.tour([[0, -96], [113, -96], [127, 160], [127, 430], [88, 480], [88, 1790], [125, 1812], [125, 1849.5], [0, 1849.5]], 'y', 32), [XV, YB, 0]);
    K.mobile(gSol, [[.04, .5, 0, 0, -1500]]); H.anc(gSol, 850, -900, 0);
    var gGel = P('gel'); A.pointille(gGel, [[-1700, -1500], [1100, -1500]], 0x24456e); A.texte(gGel, 'Ligne de gel (à valider)', 170, -1435, 88, '#24456e');
    K.mobile(gGel, [[.04, .5, 0, 0, -1500]]); H.anc(gGel, 950, -1500, 0);
    var gPi = P('pierre'); A.texte(gPi, 'Pierre nette', -490, -2285, 64, '#3a4046'); K.mobile(gPi, [[.04, .5, 0, 0, -1500]]); H.anc(gPi, 480, -2100, 0);
    /* conduite latérale, vanne d'isolement (entière) et sa bouche à clé */
    var gL = P('tuyauE'); H.p(K.tour(K.clos([[76, 212.6], [140, 212.6], [140, 236], [98, 248], [87.5, 262], [87.5, 1700], [76, 1700]]), 'x', 44), 'fonteN', gL, { pos: [0, YB, 0], ar: 30 }).scale.x = -1;
    K.mobile(gL, [[.5, .95, -300, 0, 0]]); H.anc(gL, -1500, YB - 90, 0);
    var gV = P('vanneIso'), vi = A.dans(gV, XV, YB);
    H.e(K.tour([[0, -95], [100, -95], [112, -80], [112, 150], [126, 160], [126, 192], [104, 198], [86, 262], [58, 306], [42, 318], [42, 384], [0, 384]], 'y', 36), 'rougeB', vi);
    H.e(K.tour([[0, 384], [34, 384], [36, 398], [29, 452], [0, 452]], 'y', 4), 'fonteN', vi).rotation.y = PI / 4;
    H.corps([[125, 330], [125, 430], [80, 480], [75, 500], [75, 1750]], [[112, 330], [112, 424], [68, 474], [65, 500], [65, 1750]], 'y', 'fonteN', vi, [], { seg: 36 });
    H.p(K.tour(K.clos([[78, 1560], [88, 1560], [88, 1790], [125, 1812], [125, 1848], [100.6, 1848], [100.6, 1826], [78, 1820]]), 'y', 36), 'fonteN', vi);
    H.p(K.tour([[0, 1827], [99.6, 1827], [99.6, 1845], [96, 1848], [0, 1848]], 'y', 32), 'fonteN', vi); A.rondTexte(vi, 'EAU', 90, 1848.5);
    K.mobile(gV, [[.5, .95, -300, 0, 0]]); H.anc(gV, XV, -400, 0);
    /* coude de base (sabot) creux, embout à bride, butée de béton */
    var gS = P('sabot'), aS = H.al(76, 110);
    H.corps([[0, -2125], [104, -2125], [125, -2104], [125, -1905], [150, -1895], [150, -1870]], [[0, -2110], [96, -2110], [110, -2096], [110, -1900], [90, -1890], [90, -1870]], 'y', 'fonteN', gS, [[-2076, -1924, H.sauf(270, aS)]], { seg: 48 });
    H.p(K.tour(K.clos([[76, 79], [118, 79], [118, 128], [92, 140], [92, 190], [140, 190], [140, 212], [76, 212]]), 'x', 44), 'fonteN', gS, { pos: [0, YB, 0], ar: 30 }).scale.x = -1;
    K.mobile(gS, []); H.anc(gS, 60, -2125, 0);
    var gBu = P('butee'); H.p(new T.BoxGeometry(300, 256, 340), 'beton', gBu, { pos: [279, -2010, 0], ar: 30 }); K.mobile(gBu, [[.5, .95, 260, 0, 0]]); H.anc(gBu, 380, -2010, 0);
    var gSi = P('siege'); H.p(K.tour(K.clos([[66, -1899], [90.4, -1899], [90.4, -1869], [80, -1869], [66, -1884]]), 'y', 40), 'bronze', gSi); K.mobile(gSi, [[.5, .95, 0, 0, 300]]); H.anc(gSi, -78, -1884, 0);
    /* corps du bas (enterré) avec son orifice de drainage, bride de rupture, corps du haut et ses trois prises */
    var gCb = P('corpsBas');
    H.corps([[150, -1870], [150, -1850], [102, -1838], [102, 8], [150, 18], [150, 38]], [[90, -1870], [90, 38]], 'y', 'fonteN', gCb, [[-1836, -1824, H.sauf(90, H.al(6, 90))]], { seg: 48 });
    K.mobile(gCb, [[.5, .95, 0, 500, 0]]); H.anc(gCb, -102, -900, 0);
    var gRu = P('rupture'); H.p(K.tour(K.clos([[103, 37.6], [150, 37.6], [150, 54.4], [103, 54.4]]), 'y', 44), 'galva', gRu);
    for (i = 0; i < 6; i++) { var a = (30 + 60 * i) * PI / 180, bx = 132 * Math.cos(a), bz = 132 * Math.sin(a); H.p(K.cyl(7, 84, 'y', 8), 'acier', gRu, { pos: [bx, 46, bz], ar: false }); H.p(H.hexa([[0, 74], [12, 74], [12, 86], [0, 86]], 'y'), 'acier', gRu, { pos: [bx, 0, bz], ar: 20 }); H.p(H.hexa([[0, 5], [12, 5], [12, 17], [0, 17]], 'y'), 'acier', gRu, { pos: [bx, 0, bz], ar: 20 }); }
    K.mobile(gRu, [[.5, .95, 0, 760, 0]]); H.anc(gRu, 150, 46, 0);
    var gC = P('corps'), aP = H.al(60, 90), aH = H.al(34, 90);
    H.corps([[150, 54], [150, 74], [105, 84], [105, 560]], [[90, 54], [90, 560]], 'y', 'rougeB', gC,
      [[340, 362, H.sauf(270, aP)], [362, 438, [[aH, 180 - aH], [180 + aH, 270 - aP], [270 + aP, 360 - aH]]], [438, 460, H.sauf(270, aP)]], { seg: 48 });
    H.p(K.tour(K.clos([[60, 66], [96, 66], [96, 112], [76, 118]].concat(K.filet(76, 122, 160, 4, 1.6), [[60, 160]])), 'x', 40), 'rougeB', gC, { pos: [0, 400, 0] }).scale.x = -1;
    [1, -1].forEach(function (s) { H.p(K.tour(K.clos([[34, 74], [60, 74], [60, 108], [46, 112]].concat(K.filet(46, 116, 150, 3.5, 1.4), [[34, 150]])), 'z', 32), 'rougeB', gC, { pos: [0, 400, 0] }).scale.z = s; });
    K.mobile(gC, [[.5, .95, 0, 1000, 0]]); H.anc(gC, 105, 250, 0);
    var gBo = P('bouchons');
    H.p(K.tour(K.clos([[76.5, 138], [88, 138], [88, 172], [0, 172], [0, 163], [76.5, 163]]), 'x', 36), 'rougeB', gBo, { pos: [0, 400, 0] }).scale.x = -1;
    H.p(H.plat(K.tour([[0, 172], [17, 172], [17, 194], [0, 194]], 'x', 5)), 'rougeB', gBo, { pos: [0, 400, 0] }).scale.x = -1;
    H.e(K.tube([[-192, 392, 8], [-176, 318, 26], [-116, 296, 36], [-103, 318, 22]], 1.6, 16, 5), 'acier', gBo, { ar: false });
    [1, -1].forEach(function (s) {
      H.p(K.tour(K.clos([[46.5, 128], [57, 128], [57, 160], [0, 160], [0, 152], [46.5, 152]]), 'z', 28), 'rougeB', gBo, { pos: [0, 400, 0] }).scale.z = s;
      H.p(H.plat(K.tour([[0, 160], [14, 160], [14, 180], [0, 180]], 'z', 5)), 'rougeB', gBo, { pos: [0, 400, 0] }).scale.z = s;
      H.e(K.tube([[8, 392, s * 178], [34, 322, s * 150], [66, 300, s * 96], [78, 318, s * 70]], 1.6, 16, 5), 'acier', gBo, { ar: false });
    });
    K.mobile(gBo, [[.5, .95, 0, 1000, 0], [.7, .98, -160, 0, 0]]); H.anc(gBo, -180, 400, 0);
    var gCh = P('chapeau'); H.p(K.tour(K.clos([[18, 556], [112, 556], [112, 592], [94, 640], [62, 690], [38, 702], [38, 716], [18, 716]]), 'y', 44), 'rougeB', gCh);
    K.mobile(gCh, [[.5, .95, 0, 1300, 0]]); H.anc(gCh, 94, 640, 0);
    var gEc = P('ecrou'), eI = A.dans(gEc, 0, 0); H.e(H.plat(K.tour([[0, 716], [31, 716], [31, 725], [24, 727], [21, 792], [0, 792]], 'y', 5)), 'bronze', eI);
    K.mobile(gEc, [[.5, .95, 0, 1500, 0]]); H.anc(gEc, 24, 770, 0);
    /* tige de manœuvre (avec son accouplement de rupture au niveau du sol), patin de drain, clapet principal */
    var gT = P('tige'), tI = A.dans(gT, 0, 0);
    H.e(K.cyl(16, 2650, 'y', 14), 'acier', tI, { pos: [0, -620, 0], ar: false }); H.e(K.tour(K.clos([[15.5, 14], [25, 14], [25, 76], [15.5, 76]]), 'y', 16), 'galva', tI);
    H.e(K.tour(K.clos([[15.5, -1812], [58, -1812], [58, -1798], [15.5, -1798]]), 'y', 28), 'acier', tI);
    K.mobile(gT, [[.5, .95, 0, 1150, 0]]); H.anc(gT, 16, -1200, 0);
    var gDr = P('drain'), dI = A.dans(gDr, 0, 0);
    H.e(new T.BoxGeometry(34, 10, 22), 'acier', dI, { pos: [70, -1795, 0] }); H.e(new T.BoxGeometry(8, 46, 26), 'caout', dI, { pos: [85.7, -1795, 0] });
    K.mobile(gDr, [[.5, .95, 0, 1150, 0]]); H.anc(gDr, 92, -1830, 0);
    var gCl = P('clapet'), cI = A.dans(gCl, 0, 0);
    H.e(K.cyl(80, 26, 'y', 36), 'caout', cI, { pos: [0, -1911, 0], ar: false }); H.e(K.tour([[0, -1946], [60, -1946], [72, -1938], [72, -1924.2], [0, -1924.2]], 'y', 32), 'bronze', cI);
    H.e(H.hexa([[0, -1966], [26, -1966], [26, -1946], [0, -1946]], 'y'), 'bronze', cI, { ar: 20 });
    K.mobile(gCl, [[.5, .95, 0, 0, 480]]); H.anc(gCl, -80, -1915, 0);
    H.cadre('tout', [-1700, -2400, -120, 1100, 860, 120]); H.cadre('pied', [-520, -2230, -160, 620, -1690, 160]); H.cadre('tete', [-520, -80, -200, 520, 830, 200]); H.cadre('borne', [-800, -2300, -200, 800, 860, 200]);
    return K.fin({ k: k, YB: YB, tige: tI, drain: dI, clapet: cI, ecrou: eI, course: 45 });
  }

  // ===== VALVE : ventouse =====
  /* Ventouse (purgeur d'air de conduite) dans une chambre de béton, sur un point haut de la conduite 6 po. Repère : y = 0 au gazon, axe de la
     conduite à YP. Piquage par collier, robinet d'isolement à bille (bille entière), corps de fonte creux, flotteur d'acier inoxydable pendu
     à un levier qui porte un petit bouchon de caoutchouc sous l'orifice du couvercle. */
  function ventouse(E) {
    var k = .035, H = plomb(E, 2450 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, Sx = A.SOLS, YP = -1800, Z = 750, i;
    var gSol = P('sol');
    A.sol(gSol, { z0: -900, z1: 900, profil: [[-1500, -2400], [1500, -2400], [1500, 0], [-1500, 0]], surfaces: [[-1500, 1500, 0, 'gazon']],
      coupes: [[-1500, -2400, 1500, 0, Sx.terre], [-1500, -40, 1500, 0, Sx.gazon, 1], [-1500, -230, 1500, -40, Sx.vege, 1], [-1500, -2020, 1500, -1600, Sx.sable, 1]] });
    A.masqueBoite(gSol, -750.5, -2200.5, 750.5, -749.5, -Z, Z); A.masque(gSol, K.tour([[0, -751], [380.5, -751], [380.5, -60], [400.5, -60], [400.5, 5], [0, 5]], 'y', 40)); A.masque(gSol, K.cyl(87.5, 3000, 'x', 32), [0, YP, 0]);
    K.mobile(gSol, [[.04, .5, 0, 0, -2000]]); H.anc(gSol, 1150, -500, 0);
    var gCh = P('chambre');
    H.p(new T.BoxGeometry(1500, 150, 2 * Z), 'beton', gCh, { pos: [0, -2125, 0], ar: 30 });
    [-675, 675].forEach(function (x) { H.p(new T.BoxGeometry(150, 1150, 2 * Z), 'beton', gCh, { pos: [x, -1475, 0], ar: 30 }); });
    [-675, 675].forEach(function (z) { H.p(new T.BoxGeometry(1200, 1150, 150), 'beton', gCh, { pos: [0, -1475, z], ar: 30 }); });
    var fr = H.rr(-750, -750, 750, 750, 2); fr.holes.push(H.rond(0, 0, 300)); H.p(A.plaque(fr, 150, -900), 'beton', gCh, { ar: 30 });
    H.p(K.tour(K.clos([[300, -751], [380, -751], [380, -60], [300, -60]]), 'y', 40), 'beton', gCh);
    H.p(K.tour(K.clos([[290, -60.4], [400, -60.4], [400, 4], [332, 4], [332, -28], [290, -28]]), 'y', 40), 'fonteN', gCh);
    K.mobile(gCh, [[.04, .5, 0, 0, -2000]]); H.anc(gCh, -675, -1300, 0);
    var gCv = P('regard'); H.p(K.tour([[0, -27.6], [330, -27.6], [330, -2], [322, 3], [0, 3]], 'y', 40), 'fonteN', gCv); A.rondTexte(gCv, 'EAU', 290, 3.5);
    K.mobile(gCv, [[.04, .5, 0, 600, 0]]); H.anc(gCv, 200, 8, 0);
    function r(g) { return A.dans(g, 0, YP); }
    /* conduite percée sur le dessus, collier de prise, mamelons, robinet d'isolement */
    var gCo = P('conduite'); H.corps([[87.5, -1500], [87.5, 1500]], [[76, -1500], [76, 1500]], 'x', 'pvcBleu', r(gCo), [[-13, 13, H.sauf(270, H.al(13, 76))]], { seg: 48 });
    K.mobile(gCo, []); H.anc(gCo, -1100, YP - 88, 0);
    var gPq = P('piquage'), pq = r(gPq);
    H.corps([[94.5, -48], [94.5, 48]], [[87.7, -48], [87.7, 48]], 'x', 'inoxS', pq, [[-17, 17, H.sauf(270, H.al(17, 87.7))]], { seg: 48 });
    H.p(K.tour(K.clos([[16.4, 89], [30, 89], [30, 112], [16.4, 112]]), 'y', 28), 'inoxS', pq);
    H.p(K.tour(K.clos([[13, 80], [16.7, 80], [16.7, 150], [13, 150]]), 'y', 24), 'laiton', pq); H.p(K.tour(K.clos([[13, 206], [16.7, 206], [16.7, 266], [13, 266]]), 'y', 24), 'laiton', pq);
    K.mobile(gPq, [[.5, .95, 0, -90, 0]]); H.anc(gPq, 95, YP + 60, 0);
    var gIs = P('isolement'), is = r(gIs), arc = [], f0 = Math.acos(12 / 18.5);
    H.corps([[22, 146], [22, 158], [29, 162], [29, 194], [22, 198], [22, 210]], [[16.5, 146], [16.5, 152], [13, 152], [13, 163], [19.6, 163], [19.6, 193], [13, 193], [13, 204], [16.5, 204], [16.5, 210]], 'y', 'laiton', is,
      [[174, 182, H.sauf(270, H.al(4, 19.6))]], { seg: 36 });
    for (i = 0; i <= 12; i++) { var f = -f0 + 2 * f0 * i / 12; arc.push([18.5 * Math.cos(f), 178 + 18.5 * Math.sin(f)]); }
    H.e(K.tour(K.clos(arc), 'y', 32), 'billeCh', is, { ar: false });
    H.e(K.cyl(3.6, 30, 'x', 12), 'laiton', is, { pos: [-31, 178, 0], ar: false }); H.e(A.plat([[-44, 168], [-44, 258]], 3, 15, .5), 'acier', is, { ar: 30 }); H.e(H.bois(-48.5, 204, -39.5, 262, 2.5, 19, 1.2), 'rougeV', is, { ar: false });
    K.mobile(gIs, [[.5, .95, -160, 0, 0]]); H.anc(gIs, -46, YP + 230, 0);
    /* corps creux de la ventouse, couvercle boulonné percé du petit orifice */
    var gC = P('corps'); H.corps([[30, 258], [30, 276], [78, 302], [78, 440], [92, 444], [92, 456]], [[16.5, 258], [16.5, 268], [13, 268], [13, 282], [68, 306], [68, 456]], 'y', 'fonte', r(gC), [], { seg: 44 });
    K.mobile(gC, []); H.anc(gC, 78, YP + 380, 0);
    var gCw = P('couvercle'), cw = r(gCw);
    H.p(K.tour(K.clos([[3, 456.6], [92, 456.6], [92, 470], [44, 480], [24, 492], [24, 512], [3, 512]]), 'y', 40), 'fonte', cw);
    for (i = 0; i < 6; i++) { var a = (30 + 60 * i) * PI / 180; H.p(H.hexa([[0, 469], [7, 469], [7, 478], [0, 478]], 'y'), 'acier', cw, { pos: [82 * Math.cos(a), 0, 82 * Math.sin(a)], ar: 20 }); }
    H.e(new T.BoxGeometry(7, 20, 5), 'inox', cw, { pos: [-46, 447, -8] });
    K.mobile(gCw, [[.5, .95, 0, 240, 0]]); H.anc(gCw, 60, YP + 476, 0);
    var gOr = P('orifice'); H.p(K.tour(K.clos([[2.6, 449], [10, 449], [10, 470], [2.6, 470]]), 'y', 20), 'laiton', r(gOr)); K.mobile(gOr, [[.5, .95, 0, 170, 0]]); H.anc(gOr, 0, YP + 449, 0);
    /* levier et son bouchon de caoutchouc, flotteur pendu au bout du levier */
    var gLe = P('levier'), lI = new T.Group(); lI.position.set(-46, YP + 440.5, 0); gLe.add(lI);
    H.e(H.bois(-5, -2.4, 80, 2.4, 1.6, 9, .6), 'inox', lI, { ar: false }); H.e(K.cyl(5.2, 6.2, 'y', 16), 'caout', lI, { pos: [46, 5.4, 0], ar: false });
    K.mobile(gLe, [[.5, .95, 0, 110, 0]]); H.anc(gLe, -40, YP + 436, 0);
    var gF = P('flotteur'), fI = new T.Group(); gF.add(fI);
    H.e(new T.SphereGeometry(36, 28, 18), 'inox', fI, { ar: false }); H.e(K.cyl(1.7, 42, 'y', 8), 'inox', fI, { pos: [0, 55, 0], ar: false });
    K.mobile(gF, [[.5, .95, 0, 40, 0]]); H.anc(gF, 62, YP + 350, 0);
    H.cadre('tout', [-1500, -2400, -150, 1500, 120, 150]); H.cadre('ventouse', [-300, -1910, -120, 300, -1260, 120]); H.cadre('chambre', [-800, -2250, -200, 800, 60, 200]);
    return K.fin({ k: k, YP: YP, levier: lI, flotteur: fI });
  }

/*__MUNICIPAL__*/
  /* ======================================================================================
     LOT 2 (10 déc.) — antigel, électrovanne, mitigeur, équilibrage, gaz, clapet d'égout, robinet de remplissage.
     Deux solides coupés qui se touchent gardent un jeu de 0,3 mm (pas de chevauchement qui cacherait une face de coupe).
     ====================================================================================== */

  // ===== VALVE : antigel =====
  /* Robinet d'arrosage antigel : long corps de laiton (environ 11 po) qui traverse le mur en coupe (isolant, solive de rive, panneau,
     revêtement). Siège et clapet AU BOUT INTÉRIEUR, au chaud ; longue tige jusqu'à la poignée, dehors ; brise-vide sur la tête ; raccord
     de boyau vers le bas. Le robinet penche de 1,5° vers l'extérieur : à la fermeture, le corps se vide par le raccord.
     Repère : x = 0 à la face intérieure de la solive de rive, l'axe du corps passe par l'origine. */
  function antigel(E) {
    var k = .3, H = plomb(E, 90 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, PENTE = 1.5 * PI / 180;
    function q(g) { var o = new T.Group(); o.rotation.z = -PENTE; g.add(o); return o; }
    function couche(g, x0, x1, nom) {
      var f = H.rr(-130, -150, 130, 150, 1); f.holes.push(H.rond(0, 0, 17));
      var geo = new T.ExtrudeGeometry(f, { depth: x1 - x0, bevelEnabled: false, curveSegments: 20 }); geo.rotateY(PI / 2); geo.translate(x0, 0, 0);
      return H.p(geo, nom, g, { ar: 30 });
    }
    var gIs = P('isolant'); couche(gIs, -89.7, -.3, 'isolant'); K.mobile(gIs, [[.08, .9, -160, 0, 0]]); H.anc(gIs, -45, 120, 0);
    var gSo = P('solive'); couche(gSo, 0, 38, 'bois'); couche(gSo, 38.3, 49.3, 'bois'); K.mobile(gSo, []); H.anc(gSo, 19, 130, 0);
    var gRv = P('revetement'); couche(gRv, 52, 63.7, 'revet'); K.mobile(gRv, [[.08, .9, 0, 0, -320]]); H.anc(gRv, 58, -130, 0);
    /* corps : socket de cuivre, siège au bout intérieur, long tube, bride de fixation, tête (sortie en bas, brise-vide en haut), col fileté */
    var gC = P('corps'), cq = q(gC);
    H.corps([[13.6, -232], [13.6, -198], [11.5, -194], [11.5, 64.3], [30, 64.3], [30, 68.3], [17, 68.6], [17, 118], [11, 121]].concat(K.filet(11, 121.5, 132, 1.3, .55)),
      [[8.1, -232], [8.1, -219], [6, -219], [6, -206], [9.4, -206], [9.4, 116], [3.6, 116], [3.6, 121], [6.5, 121], [6.5, 132]], 'x', 'laiton', cq,
      [[72.7, 95.3, H.sauf(90, H.al(11.3, 17))], [96.7, 111.3, H.sauf(270, H.al(7.3, 17))]], { seg: 40 });
    H.p(K.tour(K.clos([[5.7, 44], [9.1, 44], [9.1, 66], [5.7, 66]]), 'x', 28), 'laiton', cq);   // douille filetée de la tige
    H.p(K.tour(K.clos([[7.5, -46]].concat(K.filet(13.2, -46, -30, 2, .8), [[11, -29], [11, -9.8], [7.5, -9.8]])), 'y', 32), 'laiton', cq, { pos: [84, 0, 0] });
    K.mobile(gC, []); H.anc(gC, -120, -11.5, 0);
    /* brise-vide : corps, capuchon, clapet de plastique (poussé en haut par la pression) */
    var gV = P('brisevide'), vq = q(gV), vI = new T.Group(); vq.add(vI);
    H.p(K.tour(K.clos([[4.4, 9.8], [7, 9.8], [7, 18], [9.5, 19.5], [9.5, 30], [8, 30], [8, 20.5], [4.4, 20.5]]), 'y', 28), 'laiton', vq, { pos: [104, 0, 0] });
    H.p(K.tour(K.clos([[9.8, 24], [12, 24], [12, 37], [0, 37], [0, 34.3], [9.8, 34.3]]), 'y', 28), 'chromeL', vq, { pos: [104, 0, 0] });
    H.e(K.cyl(7.5, 2, 'y', 20), 'plastBlanc', vI, { pos: [104, 21.8, 0], ar: false });
    K.mobile(gV, [[.08, .9, 0, 60, 0]]); H.anc(gV, 116, 32, 0);
    /* tige : rondelle et porte-rondelle au bout intérieur, longue tige, filet, poignée (volant de fonte) */
    var gT = P('tige'), tq = q(gT), sI = new T.Group(); tq.add(sI);
    H.e(K.cyl(8.2, 2.5, 'x', 28), 'caout', sI, { pos: [-204.45, 0, 0], ar: false });
    H.e(K.tour([[0, -203.2], [8.6, -203.2], [8.6, -197], [3.4, -194], [0, -194]], 'x', 28), 'laiton', sI);
    H.e(K.cyl(3.4, 332, 'x', 14), 'laiton', sI, { pos: [-28, 0, 0], ar: false });
    H.e(K.tour([[0, 46]].concat(K.filet(5.4, 47, 63, 1.4, .6), [[0, 63]]), 'x', 16), 'laiton', sI, { ar: false });
    H.e(K.tour([[0, 137], [5, 137], [20, 139], [23, 142], [23, 147], [20, 150], [0, 151]], 'x', 40), 'volantR', sI);
    K.mobile(gT, [[.08, .9, 300, 0, 0]]); H.anc(gT, -100, 3.4, 0);
    var gE = P('ecrou'), eq = q(gE);
    H.p(H.hexa(K.clos([[11.3, 121.2], [14.5, 121.2], [14.5, 134.8], [3.7, 134.8], [3.7, 132.3], [11.3, 132.3]]), 'x'), 'laiton', eq, { ar: 20 });
    H.p(K.tour(K.clos([[3.7, 121.3], [6.2, 121.3], [6.2, 130.7], [3.7, 130.7]]), 'x', 20), 'ptfe', eq, { ar: false });
    K.mobile(gE, [[.08, .9, 200, 0, 0]]); H.anc(gE, 128, 14.5, 0);
    var gI = P('tuyauE'); A.tube(q(gI), -380, -219.3, 7.94, 6.9); K.mobile(gI, [[.08, .9, -90, 0, 0]]); H.anc(gI, -330, -8, 0);
    /* boyau d'arrosage : écrou tournant, rondelle, embout, boyau */
    var gB = P('boyau'), bq = q(gB);
    H.p(K.tour(K.clos([[13.5, -50], [18, -50], [18, -32], [16, -29.7], [13.5, -29.7]]), 'y', 32), 'laiton', bq, { pos: [84, 0, 0] });
    H.p(K.tour(K.clos([[7.6, -50], [13, -50], [13, -46.3], [7.6, -46.3]]), 'y', 24), 'caout', bq, { pos: [84, 0, 0], ar: false });
    H.p(K.tour(K.clos([[7.5, -64], [11, -64], [11, -51], [15, -50.3], [7.5, -50.3]]), 'y', 28), 'laiton', bq, { pos: [84, 0, 0] });
    var hb = H.tuyau(bq, [[84, -64.3, 0], [84, -110, 0], [66, -165, 0], [14, -196, 0]], 12, 8.5, 'boyau', 50);
    K.mobile(gB, [[.08, .9, 0, -90, 0]]); H.anc(gB, 70, -150, 0);
    /* fissure (gel) : visible seulement quand le boyau est resté branché l'hiver */
    var gF = P('fissure'), fis = new T.Group(), mF = H.mat({ color: H.C(0x141516), roughness: .9 }, false); q(gF).add(fis);
    [[-30, 1, 1], [-46, -1, 1], [-38, 1, -1]].forEach(function (c) {
      H.M(K.tube([[c[0], 9.1 * c[2], .35], [c[0] + 1.4 * c[1], 9.8 * c[2], .35], [c[0] - .6 * c[1], 10.5 * c[2], .35], [c[0] + 1.2 * c[1], 11.2 * c[2], .35], [c[0] + .4 * c[1], 11.8 * c[2], .35]], .45, 12, 5), mF, fis, null, false, false);
    });
    H.M(K.tube([[-62, 11.62, 0], [-52, 11.62, .8], [-44, 11.62, -.6], [-34, 11.62, .7], [-24, 11.62, 0]], .45, 24, 5), mF, fis, null, false, false);
    fis.visible = false; K.mobile(gF, []); H.anc(gF, -40, 12, 0);
    H.cadre('tout', [-385, -210, -60, 160, 80, 60]); H.cadre('interieur', [-262, -32, -32, -150, 32, 32]); H.cadre('tete', [30, -90, -45, 160, 50, 45]); H.cadre('mur', [-130, -170, -130, 110, 170, 130]);
    return K.fin({ k: k, pente: PENTE, tige: sI, poppet: vI, boyau: gB, fissure: fis, courbeH: hb.userData.courbe });
  }

  // ===== VALVE : electrovanne =====
  /* Électrovanne à pilote 3/4 po, laiton, normalement fermée. Cloison en S inversée (l'eau arrive AU-DESSUS de la cloison), siège en tube
     qui monte jusque sous la membrane ; membrane serrée entre le corps et le chapeau, plaque centrale percée de l'orifice pilote et d'un
     petit trou de purge ; plongeur dans le tube du solénoïde, ressort, bobine 24 V, fils. */
  function electrovanne(E) {
    var k = .42, H = plomb(E, 62 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, YT = 19.5, i;
    var gC = P('corps'); A.cuve(gC, 'laiton', 14, 18, -18, YT, 9.5); var xf = A.bout(gC, 'laiton', 10, 1); A.bout(gC, 'laiton', 10, -1);
    function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function fS(x) { return (x < 0 ? -13 : 13) * sm((Math.abs(x) - 9.6) / 3.4); }
    function dessus(x) { return fS(x + 1.3) + 1.8; }
    function dessous(x) { return fS(x - 1.3) - 1.8; }
    H.p(A.dalle(8.8, 14.6, dessus, dessous, 9, 56), 'laiton', gC, { ar: false });
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq); A.estampe(gMq, 18.3, 2, 8, .86, A.fleche);
    K.mobile(gC, []); H.anc(gC, -15, -20, 0);
    var gSi = P('siege'); H.p(K.tour(K.clos([[6.8, -2.4], [8.5, -2.4], [8.5, YT - 1.4], [9.2, YT - .6], [9.2, YT - .3], [6.8, YT - .3]]), 'y', 36), 'laiton', gSi);
    K.mobile(gSi, [[.08, .9, 0, -46, 0]]); H.anc(gSi, 8.5, 12, 0);
    var gMe = P('membrane'), memb = H.membrane(gMe, 10, 15.9, 20.6, 1.4, YT + .3); K.mobile(gMe, [[.08, .9, 0, 34, 0]]); H.anc(gMe, -18, YT + 1, 0);
    var gPi = P('pilote'), pI = new T.Group(); gPi.add(pI);
    H.e(K.tour([[1.2, YT + 1.75], [9.5, YT + 1.75], [9.5, YT + 3.2], [2.6, YT + 3.8], [1.2, YT + 3.8]], 'y', 28), 'laiton', pI);
    H.e(K.tour(K.clos([[.5, YT - .2], [1.1, YT - .2], [1.1, YT + 3.4], [.5, YT + 3.4]]), 'y', 10), 'laiton', pI, { pos: [-7, 0, 0], ar: false });
    K.mobile(gPi, [[.08, .9, 0, 44, 0]]); H.anc(gPi, 6, YT + 3.5, 0);
    var gCh = P('chapeau');
    H.p(K.tour(K.clos([[13.6, YT + 2], [21, YT + 2], [21, YT + 7], [14, YT + 7.5], [9, YT + 12], [9, YT + 15], [6.3, YT + 15], [6.3, YT + 8], [13.6, YT + 5]]), 'y', 44), 'laiton', gCh);
    for (i = 0; i < 4; i++) { var a = (45 + 90 * i) * PI / 180; H.p(H.hexa([[0, YT + 7.3], [2.6, YT + 7.3], [2.6, YT + 9.5], [0, YT + 9.5]], 'y'), 'inox', gCh, { pos: [18 * Math.cos(a), 0, 18 * Math.sin(a)], ar: 20 }); }
    K.mobile(gCh, [[.08, .9, 0, 60, 0]]); H.anc(gCh, 21, YT + 4, 0);
    var gTu = P('tube'); H.p(K.tour(K.clos([[5.3, YT + 8.3], [6, YT + 8.3], [6, YT + 44], [2.6, YT + 44], [2.6, YT + 48], [0, YT + 48], [0, YT + 36], [5.3, YT + 36]]), 'y', 24), 'inox', gTu);
    K.mobile(gTu, [[.08, .9, 0, 110, 0]]); H.anc(gTu, 6, YT + 38, 0);
    var gPl = P('plongeur'), plI = new T.Group(); gPl.add(plI);
    H.e(K.tour([[0, YT + 4.1], [1.9, YT + 4.1], [1.9, YT + 5], [5, YT + 5.4], [5, YT + 27], [0, YT + 27]], 'y', 20), 'acier', plI);
    K.mobile(gPl, [[.08, .9, 0, 84, 0]]); H.anc(gPl, -5, YT + 16, 0);
    var gRe = P('ressort'), res = new T.Group(); res.position.y = YT + 27.15; gRe.add(res); H.e(K.ressort(3.1, 8.7, 4, .45), 'inox', res, { ar: false });
    K.mobile(gRe, [[.08, .9, 0, 100, 0]]); H.anc(gRe, 3, YT + 31, 0);
    var gBo = P('bobine');
    H.p(K.tour(K.clos([[6.3, YT + 15.3], [16, YT + 15.3], [16, YT + 44], [6.3, YT + 44], [6.3, YT + 42], [14, YT + 42], [14, YT + 17.3], [6.3, YT + 17.3]]), 'y', 40), 'noryl', gBo);
    H.p(K.tour(K.clos([[6.6, YT + 17.6], [13.7, YT + 17.6], [13.7, YT + 41.7], [6.6, YT + 41.7]]), 'y', 36), 'cuivre', gBo, { ar: false });
    H.p(H.hexa(K.clos([[2.9, YT + 44.3], [6.5, YT + 44.3], [6.5, YT + 48], [2.9, YT + 48]]), 'y'), 'laiton', gBo, { ar: 20 });
    H.e(K.cyl(3.4, 3, 'x', 14), 'caout', gBo, { pos: [17.3, YT + 30, 0], ar: false });
    var mFil = H.mat({ color: H.C(0x30343a), roughness: .5, emissive: new T.Color(0) }, false);
    [-1.6, 1.6].forEach(function (z) { H.M(K.tube([[18, YT + 30, z], [28, YT + 31, z], [40, YT + 25, z], [60, YT + 22, z]], 1.3, 30, 8), mFil, gBo, null, false, false); });
    K.mobile(gBo, [[.08, .9, 0, 140, 0]]); H.anc(gBo, 16, YT + 36, 0);
    A.tuyaux(-xf, xf, 105);
    H.cadre('tout', [-107, -24, -30, 107, YT + 52, 30]); H.cadre('valve', [-48, -24, -28, 64, YT + 52, 28]); H.cadre('coeur', [-30, -22, -22, 30, YT + 14, 22]); H.cadre('pilote', [-24, YT - 6, -16, 24, YT + 36, 16]);
    return K.fin({ k: k, YT: YT, memb: memb, plaque: pI, plongeur: plI, ressort: res, fil: mFil, dalle: A.dalle, dessus: dessus, dessous: dessous });
  }

  // ===== VALVE : mitigeur =====
  /* Mitigeur thermostatique (sortie du chauffe-eau). Corps vertical en T : eau chaude à gauche (en bas), eau froide à droite (en haut),
     eau mitigée en bas. Une cage percée de deux rangées de fenêtres (chaud en bas, froid en haut) ; un tiroir glisse dans la cage et
     couvre plus ou moins les fenêtres. L'élément à cire, sous le tiroir, baigne dans l'eau mitigée : il s'allonge quand ça chauffe et
     pousse le tiroir vers le bas (moins de chaud). Ressort de rappel, vis de réglage, bouton et capuchon. */
  function mitigeur(E) {
    var k = .42, H = plomb(E, 165 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, YH = -12, YF = 14, i;
    var POSTES = [[30, 60], [120, 150], [210, 240], [300, 330]], aR = H.al(9.5, 16);
    var gC = P('corps');
    H.corps([[13.4, -60], [13.4, -47], [16.5, -45], [16.5, -34], [20, -30], [20, 24]].concat(K.filet(20, 24.5, 34, 1.5, .6)),
      [[11.15, -60], [11.15, -46], [9.5, -46], [9.5, -30], [13, -26], [16, -24], [16, 34]], 'y', 'laiton', gC,
      [[YH - 9.5, YH + 9.5, H.sauf(270, aR)], [YF - 9.5, YF + 9.5, H.sauf(90, aR)]], { seg: 48 });
    A.bout(A.dans(gC, 0, YH), 'laiton', 12, -1); A.bout(A.dans(gC, 0, YF), 'laiton', 12, 1);
    K.mobile(gC, []); H.anc(gC, 20, -32, 0);
    var gTc = P('tuyauC'); A.tube(A.dans(gTc, 0, YH), -130, -24.8, 11.1, 9.95); K.mobile(gTc, [[.08, .9, -60, 0, 0]]); H.anc(gTc, -100, YH - 11, 0);
    var gTf = P('tuyauF'); A.tube(A.dans(gTf, 0, YF), 24.8, 130, 11.1, 9.95); K.mobile(gTf, [[.08, .9, 60, 0, 0]]); H.anc(gTf, 100, YF + 11, 0);
    var gTm = P('tuyauM'); H.p(K.tour(K.clos([[9.95, -150], [11.1, -150], [11.1, -46.3], [9.95, -46.3]]), 'y', 32), 'cuivre', gTm); K.mobile(gTm, [[.08, .9, 0, -60, 0]]); H.anc(gTm, 11, -120, 0);
    var gK = P('cage');
    H.corps([[12.5, -20], [12.5, 27]], [[11, -20], [11, 27]], 'y', 'laiton', gK, [[-9, -4, POSTES], [4, 9, POSTES]], { seg: 40 });
    [[-21, -18], [-1, 1]].forEach(function (c) { H.p(K.tour(K.clos([[12.8, c[0]], [15.7, c[0]], [15.7, c[1]], [12.8, c[1]]]), 'y', 40), 'laiton', gK); });
    H.p(K.tour(K.clos([[3.6, 27.3], [15.7, 27.3], [15.7, 29.3], [3.6, 29.3]]), 'y', 40), 'laiton', gK);
    H.p(K.tour(K.clos([[6.5, -19.7], [10.7, -19.7], [10.7, -18.2], [6.5, -18.2]]), 'y', 28), 'laiton', gK);
    K.mobile(gK, [[.08, .9, 0, 0, -160]]); H.anc(gK, 12.5, 18, 0);
    var gS = P('tiroir'), shI = new T.Group(); gS.add(shI);
    H.p(K.tour(K.clos([[9.6, -6.5], [10.7, -6.5], [10.7, 6.5], [9.6, 6.5]]), 'y', 40), 'laiton', shI);
    for (i = 0; i < 3; i++) H.e(H.bois(4.4, -6.2, 9.9, -4.4, .4, 2, .3), 'laiton', shI, { ar: false }).rotation.y = i * 2 * PI / 3 + PI / 2;
    K.mobile(gS, [[.08, .9, 0, 0, -110]]); H.anc(gS, -10.7, 4, 0);
    var gW = P('element'), wI = new T.Group(); gW.add(wI);
    H.e(K.tour([[0, -21], [4.2, -21], [4.6, -20], [4.6, -12], [5.6, -11], [5.6, -4.2], [3, -3.4], [3, -1], [0, -1]], 'y', 28), 'laiton', wI);
    K.mobile(gW, [[.08, .9, 0, -70, -60]]); H.anc(gW, 4.6, -16, 0);
    var gR = P('ressort'), resG = new T.Group(); resG.position.y = -17.9; gR.add(resG); H.e(K.ressort(10, 10, 3.5, .55), 'inox', resG, { ar: false });
    K.mobile(gR, [[.08, .9, 0, -46, -110]]); H.anc(gR, -10, -15, 0);
    var gA = P('reglage'), aI = new T.Group(); gA.add(aI);
    H.e(K.tour([[0, 23.6], [3.2, 23.6]].concat(K.filet(3.2, 24.5, 44, 1, .4), [[0, 44]]), 'y', 16), 'laiton', aI, { ar: false });
    H.e(K.cyl(1.3, 31.3, 'y', 10), 'inox', aI, { pos: [0, 7.6, 0], ar: false });
    K.mobile(gA, [[.08, .9, 0, 80, 0]]); H.anc(gA, 3.2, 40, 0);
    var gB = P('chapeau'); H.p(K.tour(K.clos([[20.8, 22], [23.5, 22], [23.5, 37], [3.6, 37], [3.6, 34.3], [20.8, 34.3]]), 'y', 48), 'laiton', gB);
    H.e(new T.BoxGeometry(1.4, 3, 1.4), 'rougeV', gB, { pos: [0, 38.6, 21] });
    K.mobile(gB, [[.08, .9, 0, 60, 0]]); H.anc(gB, 23.5, 28, 0);
    var gBt = P('bouton'), rI = new T.Group(); gBt.add(rI);
    H.e(K.tour([[3.6, 37.3], [18, 37.3], [19.5, 39], [19.5, 49], [17.5, 51], [3.6, 51]], 'y', 40), 'plastGris', rI);
    A.estampe(rI, 19.8, 44, 4.6, PI * 1.15, A.txt('40  45  50  55  60'));
    K.mobile(gBt, [[.08, .9, 0, 104, 0]]); H.anc(gBt, -19.5, 45, 0);
    var gCp = P('capuchon'); H.e(K.tour([[0, 51.3], [12, 51.3], [12.6, 53], [11.5, 56], [0, 56.5]], 'y', 32), 'plastBlanc', gCp);
    K.mobile(gCp, [[.08, .9, 0, 128, 0]]); H.anc(gCp, 12, 55, 0);
    H.cadre('tout', [-132, -152, -40, 132, 58, 40]); H.cadre('corps', [-48, -64, -30, 48, 58, 30]); H.cadre('coeur', [-24, -30, -20, 24, 32, 20]);
    return K.fin({ k: k, YH: YH, YF: YF, tiroir: shI, element: wI, ressort: resG, vis: aI, bouton: rI });
  }

  // ===== VALVE : equilibrage =====
  /* Robinet d'équilibrage 3/4 po, laiton : corps à cloison en S (comme le robinet à soupape), obturateur à POINTEAU, tige montante,
     bouton gradué (dixièmes de tour ; 4 tours en tout), deux prises de pression P/T (amont et aval) et un robinet de vidange. */
  function equilibrage(E) {
    var k = .42, H = plomb(E, 72 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, Y0 = 22, COURSE = 7;
    var gC = P('corps'), Rf = A.cuve(gC, 'laiton', 14, 18, -18, Y0 + 6, 9.5), xf = A.bout(gC, 'laiton', 10, 1); A.bout(gC, 'laiton', 10, -1);
    function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function fS(x) { return (x < 0 ? 13 : -13) * sm((Math.abs(x) - 9.6) / 3.4); }
    function dessus(x) { return fS(x - 1.3) + 1.8; }
    function dessous(x) { return fS(x + 1.3) - 1.8; }
    H.p(A.dalle(8, 14.6, dessus, dessous, 9, 56), 'laiton', gC, { ar: false });
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq); A.estampe(gMq, 18.3, -1, 8, .86, A.fleche);
    K.mobile(gC, []); H.anc(gC, -15, -20, 0);
    var gSi = P('siege'); H.p(K.tour(K.clos([[6.8, -2.2], [8.5, -2.2], [8.5, 1.4], [9.4, 1.4], [9.4, 2.8], [6.8, 2.8]]), 'y', 36), 'laiton', gSi);
    K.mobile(gSi, [[.08, .9, 0, -44, 0]]); H.anc(gSi, 9, 2, 0);
    var gO = P('pointeau'), oI = new T.Group(); gO.add(oI);
    H.e(K.tour([[0, -1.6], [2.6, -1.2], [6.4, 4], [8.6, 6.4], [10.4, 7.4], [10.4, 12], [6, 14], [0, 14]], 'y', 32), 'laiton', oI);
    K.mobile(gO, [[.08, .9, 0, 40, 0]]); H.anc(gO, -10, 9, 0);
    var gCh = P('chapeau'); A.chapeau(gCh, Y0, Rf, 'laiton'); K.mobile(gCh, [[.08, .9, 0, 104, 0]]); H.anc(gCh, 15, Y0 + 14, 0);
    var gG = P('garniture'), gEc = P('ecrou'); A.presse(gG, gEc, Y0, 3.5);
    K.mobile(gG, [[.08, .9, 0, 128, 0]]); K.mobile(gEc, [[.08, .9, 0, 142, 0]]); H.anc(gG, -6, Y0 + 33, 0); H.anc(gEc, 11.5, Y0 + 37, 0);
    var gT = P('tige'), tI = new T.Group(); gT.add(tI);
    H.e(K.tour([[0, 12], [3.5, 12], [3.5, Y0 + 5.6]].concat(K.filet(4.4, Y0 + 6, Y0 + 13, 1.6, .7), [[3.5, Y0 + 13.4], [3.5, Y0 + 46], [2.5, Y0 + 46.6], [2.5, Y0 + 55], [0, Y0 + 55]]), 'y', 20), 'laiton', tI, { ar: false });
    K.mobile(gT, [[.08, .9, 0, 82, 0]]); H.anc(gT, 3, Y0 + 42, 0);
    var gK = P('bouton'), kI = new T.Group(); gK.add(kI);
    H.e(K.tour([[2.8, Y0 + 44], [17, Y0 + 44], [19, Y0 + 46], [19, Y0 + 56], [17, Y0 + 58], [0, Y0 + 58], [0, Y0 + 55.3], [2.8, Y0 + 55.3]], 'y', 40), 'noryl', kI);
    A.estampe(kI, 19.3, Y0 + 51, 6, 2 * PI, function (c, W, Hh) {
      c.fillStyle = '#f2f2ee'; c.font = 'bold ' + Math.round(Hh * .6) + 'px ' + H.POLICE; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (var j = 0; j < 10; j++) { c.fillText(String(j), W * (j + .5) / 10, Hh * .4); c.fillRect(W * j / 10 - 1, Hh * .76, 2, Hh * .24); }
    });
    K.mobile(gK, [[.08, .9, 0, 170, 0]]); H.anc(gK, -19, Y0 + 52, 0);
    var gIx = P('index'); H.e(new T.BoxGeometry(1.6, 4, 1.6), 'rougeV', gIx, { pos: [0, Y0 + 40.5, 20.5] }); K.mobile(gIx, []);
    /* prises de pression P/T (amont à gauche, aval à droite) et robinet de vidange (sous l'amont) */
    var gP = P('prises');
    [-20.5, 20.5].forEach(function (x) {
      H.p(K.tour(K.clos([[2.4, 9.8], [4.6, 9.8], [4.6, 21.7], [2.4, 21.7]]), 'y', 20), 'laiton', gP, { pos: [x, 0, 0] });
      H.p(H.hexa(K.clos([[2.4, 22], [6.6, 22], [6.6, 28], [2.4, 28]]), 'y'), 'laiton', gP, { pos: [x, 0, 0], ar: 20 });
      H.p(K.cyl(2.1, 17.6, 'y', 14), 'caout', gP, { pos: [x, 19, 0], ar: false });
      H.e(K.tour([[0, 28.3], [6.2, 28.3], [6.6, 29.2], [6.6, 33], [5.8, 34], [0, 34]], 'y', 24), 'noryl', gP, { pos: [x, 0, 0] });
    });
    K.mobile(gP, [[.08, .9, 0, 40, 0]]); H.anc(gP, 27, 31, 0);
    var gV = P('vidange');
    H.p(K.tour(K.clos([[2.4, -25], [4.6, -25], [4.6, -9.8], [2.4, -9.8]]), 'y', 20), 'laiton', gV, { pos: [-20.5, 0, 0] });
    H.p(H.hexa(K.clos([[2.4, -31], [6.6, -31], [6.6, -25.3], [2.4, -25.3]]), 'y'), 'laiton', gV, { pos: [-20.5, 0, 0], ar: 20 });
    H.p(K.tour([[0, -36], [5.6, -36], [5.6, -31.3], [0, -31.3]], 'y', 20), 'laiton', gV, { pos: [-20.5, 0, 0] });
    H.e(A.plat([[-20.5, -28], [-38, -31]], 2, 6, .4), 'rougeV', gV, { ar: false });
    K.mobile(gV, [[.08, .9, 0, -40, 0]]); H.anc(gV, -38, -31, 0);
    A.tuyaux(-xf, xf, 105);
    H.cadre('tout', [-107, -40, -30, 107, Y0 + 62, 30]); H.cadre('valve', [-48, -40, -28, 48, Y0 + 62, 28]); H.cadre('coeur', [-30, -24, -20, 30, Y0 + 26, 20]); H.cadre('prises', [-40, -40, -22, 40, 40, 22]);
    return K.fin({ k: k, pointeau: oI, tigeIn: tI, bouton: kI, course: COURSE, dalle: A.dalle, dessus: dessus, dessous: dessous });
  }

  // ===== VALVE : gaz =====
  /* Robinet de gaz à tournant conique 1/2 po, laiton, taraudé, sur tuyau d'acier noir. Boisseau conique (plus large en haut) percé d'un
     canal rectangulaire, coupé pour qu'on voie le canal ; poignée plate quart de tour avec trou de cadenas ; butée sur le corps. */
  function gaz(E) {
    var k = .5, H = plomb(E, 60 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P;
    var gC = P('corps'); A.cuve(gC, 'laiton', 9.6, 13.5, -15, 16, 6);
    [1, -1].forEach(function (s) { H.p(H.hexa(K.clos([[6, 9.9], [13.5, 9.9], [13.5, 31], [10.95, 31], [10.95, 17], [6, 17]]), 'x'), 'laiton', gC, { ar: 20 }).scale.x = s; });
    H.p(new T.BoxGeometry(5, 4, 5), 'laiton', gC, { pos: [-9, 18.3, -9.5], ar: 20 });
    K.mobile(gC, []); H.anc(gC, -24, -13.5, 0);
    function joue(s) {
      var f = new T.Shape(), a0 = Math.asin(4.2 / 8.9); f.absarc(0, 0, 8.9, s > 0 ? a0 : PI + a0, s > 0 ? PI - a0 : 2 * PI - a0, false); f.closePath();
      var g = new T.ExtrudeGeometry(f, { depth: 12, bevelEnabled: false, curveSegments: 16 }); g.rotateX(-PI / 2); g.translate(0, -6, 0); return g;
    }
    var gB = P('boisseau'), bI = new T.Group(); gB.add(bI);
    H.p(joue(1), 'laiton', bI, { ar: false }); H.p(joue(-1), 'laiton', bI, { ar: false });
    H.p(K.tour(K.clos([[0, 6], [8.9, 6], [9.3, 14.5], [0, 14.5]]), 'y', 36), 'laiton', bI);
    H.p(K.tour(K.clos([[0, -14.6], [8.4, -14.6], [8.9, -6], [0, -6]]), 'y', 36), 'laiton', bI);
    H.p(new T.BoxGeometry(7, 6, 7), 'laiton', bI, { pos: [0, 17.5, 0] });
    K.mobile(gB, [[.08, .9, 0, -60, 0], [.5, .95, 0, 0, 70]]); H.anc(gB, 0, -10, 0);
    var gP = P('poignee'), pI = new T.Group(); gP.add(pI);
    var fp = H.rr(-8, -6.5, 58, 6.5, 3); fp.holes.push(H.rond(51, 0, 2.4)); fp.holes.push(H.rr(-3.8, -3.8, 3.8, 3.8, .5, true));
    H.e(A.plaque(fp, 2.6, 17.6), 'acier', pI, { ar: 30 });
    H.e(H.bois(18, 16.7, 44, 21.1, 2, 15, .9), 'jauneV', pI, { ar: false });
    H.e(H.hexa([[0, 20.6], [5.2, 20.6], [5.2, 24], [0, 24]], 'y'), 'acier', pI, { ar: 20 });
    K.mobile(gP, [[.08, .9, 0, 50, 0]]); H.anc(gP, 51, 21, 0);
    var gTe = P('tuyauE'); A.tube(gTe, -120, -17.3, 10.65, 7.9, 'acierN'); K.mobile(gTe, [[.08, .9, -50, 0, 0]]); H.anc(gTe, -90, -10.6, 0);
    var gTs = P('tuyauS'); A.tube(gTs, 17.3, 120, 10.65, 7.9, 'acierN'); K.mobile(gTs, [[.08, .9, 50, 0, 0]]); H.anc(gTs, 90, -10.6, 0);
    H.cadre('tout', [-122, -22, -24, 122, 30, 24]); H.cadre('coeur', [-34, -22, -18, 62, 28, 18]);
    return K.fin({ k: k, boisseau: bI, poignee: pI });
  }

  // ===== VALVE : clapetegout =====
  /* Clapet antiretour d'égout 4 po (ABS) sous la dalle du sous-sol, dans le drain de bâtiment. Repère : y = 0 au-dessus de la dalle,
     axe du drain à YD ; la maison à gauche (avaloir de sol), la fondation et l'égout municipal à droite. Corps à chambre, siège, battant
     articulé en haut (il s'ouvre vers l'aval), colonne d'accès jusqu'à la dalle avec couvercle vissé et plaque de finition. */
  function clapetegout(E) {
    var k = .045, H = plomb(E, 900 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, Sx = A.SOLS, YD = -420, Z = 500, i;
    var gSol = P('sol');
    A.sol(gSol, { z0: -Z, z1: Z, profil: [[-900, -900], [700, -900], [700, -100], [-900, -100]],
      coupes: [[-900, -900, 700, -100, Sx.terre], [-900, -250, 700, -100, Sx.pierre, 1], [-900, -520, 700, -300, Sx.sable, 1]] });
    A.sol(gSol, { z0: -Z, z1: Z, profil: [[900, -900], [1100, -900], [1100, 300], [900, 300]], surfaces: [[900, 1100, 300, 'gazon']],
      coupes: [[900, -900, 1100, 300, Sx.terre], [900, 260, 1100, 300, Sx.gazon, 1], [900, 80, 1100, 260, Sx.vege, 1]] });
    A.masque(gSol, K.cyl(57.5, 2000, 'x', 32), [100, YD, 0]);
    A.masque(gSol, K.tour([[0, -170], [64.3, -170], [64.3, -122], [76.3, -110], [76.3, 110], [64.3, 122], [64.3, 170], [0, 170]], 'x', 40), [0, YD, 0]);
    A.masque(gSol, K.cyl(57.5, 300, 'y', 32), [0, -240, 0]); A.masque(gSol, K.cyl(49.3, 330, 'y', 24), [-600, -255, 0]);
    K.mobile(gSol, [[.04, .5, 0, 0, -1100]]); H.anc(gSol, -500, -760, 0);
    var gD = P('dalle'), fd = H.rr(-900, -Z, 700, Z, 2); fd.holes.push(H.rond(0, 0, 66.3)); fd.holes.push(H.rond(-600, 0, 78.3));
    H.p(A.plaque(fd, 100, -100), 'beton', gD, { ar: 30 }); K.mobile(gD, [[.04, .5, 0, 300, 0]]); H.anc(gD, -300, -50, 0);
    var gW = P('fondation'), fw = H.rr(-Z, -900, Z, 300, 2); fw.holes.push(H.rond(0, YD, 57.5));
    var gw = new T.ExtrudeGeometry(fw, { depth: 200, bevelEnabled: false, curveSegments: 24 }); gw.rotateY(PI / 2); gw.translate(700, 0, 0);
    H.p(gw, 'beton', gW, { ar: 30 }); K.mobile(gW, [[.04, .5, 300, 0, 0]]); H.anc(gW, 800, 100, 0);
    var gE = P('tuyauE');
    H.corps([[57.15, -900], [57.15, -122.3]], [[51, -900], [51, -122.3]], 'x', 'abs', A.dans(gE, 0, YD), [[-644.8, -555.2, H.sauf(270, H.al(44.8, 57.15))]], { seg: 40 });
    H.p(K.tour(K.clos([[39.4, YD + 36], [44.45, YD + 36], [44.45, -145.3], [39.4, -145.3]]), 'y', 32), 'abs', A.dans(gE, -600, 0));
    K.mobile(gE, []); H.anc(gE, -350, YD - 57, 0);
    var gAv = P('avaloir'), av = A.dans(gAv, -600, 0);
    H.p(K.tour(K.clos([[44.75, -150], [49, -150], [49, -75], [78, -55], [78, -.4], [72.5, -.4], [72.5, -50], [44.75, -68]]), 'y', 40), 'abs', av);
    var gr = new T.Shape(); gr.absarc(0, 0, 72.2, 0, 2 * PI, false);
    for (i = -3; i <= 3; i++) { var hl = Math.sqrt(64 * 64 - Math.pow(Math.abs(i) * 17 + 5, 2)); gr.holes.push(H.rr(i * 17 - 4, -hl, i * 17 + 4, hl, 3.5, true)); }
    H.p(A.plaque(gr, 3, -3.6), 'inox', av, { ar: 30 });
    K.mobile(gAv, [[.5, .95, 0, 200, 0]]); H.anc(gAv, -600, 4, 0);
    var gC = P('corps');
    H.corps([[64, -170], [64, -122], [76, -110], [76, 110], [64, 122], [64, 170]],
      [[57.45, -170], [57.45, -122], [51, -122], [51, -116], [70, -108], [70, 108], [51, 116], [51, 122], [57.45, 122], [57.45, 170]], 'x', 'abs', A.dans(gC, 0, YD),
      [[-57.8, 57.8, H.sauf(270, H.al(57.8, 76))]], { seg: 48 });
    K.mobile(gC, []); H.anc(gC, 90, YD - 76, 0);
    var gSi = P('siege'); H.p(K.tour(K.clos([[49, -108], [69.7, -108], [69.7, -100.9], [49, -100.9]]), 'x', 48), 'abs', A.dans(gSi, 0, YD));
    K.mobile(gSi, [[.5, .95, 0, 0, 260]]); H.anc(gSi, -104, YD - 60, 0);
    var gF = P('battant'), fI = new T.Group(); fI.position.set(-96, YD + 62, 0); gF.add(fI);
    H.e(K.tour([[0, -2.5], [56, -2.5], [57.5, -1], [57.5, 3.5], [0, 3.5]], 'x', 48), 'plastGris', fI, { pos: [0, -62, 0] });
    H.e(K.tour(K.clos([[48, -4.6], [57, -4.6], [57, -2.8], [48, -2.8]]), 'x', 40), 'caout', fI, { pos: [0, -62, 0], ar: false });
    H.e(H.bois(-1, -62, 3.4, 3, 1.2, 24, .6), 'plastGris', fI, { ar: false }); H.e(K.cyl(4, 34, 'z', 16), 'inox', fI);
    K.mobile(gF, [[.5, .95, 0, 0, 400]]); H.anc(gF, -92, YD + 10, 0);
    var gCo = P('colonne'); H.p(K.tour(K.clos([[51, YD + 60], [57.15, YD + 60], [57.15, -70.3], [51, -70.3]]), 'y', 40), 'abs', gCo);
    H.p(K.tour(K.clos([[57.45, -75], [66, -75], [66, -3.3], [60, -3.3]].concat(K.filet(60, -3.3, -40, 2, .8), [[57.45, -40]])), 'y', 40), 'abs', gCo);
    K.mobile(gCo, [[.5, .95, 0, 280, 0]]); H.anc(gCo, 57, -250, 0);
    var gCv = P('couvercle'); H.p(K.tour([[0, -38], [58.9, -38], [58.9, -3], [63, -3], [63, -.4], [0, -.4]], 'y', 40), 'plastGris', gCv);
    H.e(new T.BoxGeometry(16, 3, 16), 'plastGris', gCv, { pos: [0, 1.1, 0] });
    K.mobile(gCv, [[.5, .95, 0, 520, 0]]); H.anc(gCv, 20, 3, 0);
    var gRg = P('regard'); H.p(K.tour(K.clos([[66.3, .3], [92, .3], [90, 3], [66.3, 3]]), 'y', 48), 'inox', gRg); K.mobile(gRg, [[.5, .95, 0, 600, 0]]); H.anc(gRg, -88, 3, 0);
    var gS = P('tuyauS'); A.tube(A.dans(gS, 0, YD), 122.3, 1100, 57.15, 51, 'abs'); K.mobile(gS, []); H.anc(gS, 450, YD - 57, 0);
    H.cadre('tout', [-900, -900, -200, 1100, 320, 200]); H.cadre('valve', [-270, -520, -120, 270, 30, 120]); H.cadre('coeur', [-190, -500, -80, 190, -330, 80]);
    return K.fin({ k: k, YD: YD, battant: fI });
  }

  // ===== VALVE : flotteur =====
  /* Robinet de remplissage de toilette à coupelle, dans un bout de réservoir transparent. Repère : y = 0 sur le fond du réservoir ;
     robinet à XV, soupape de chasse à XC, trop-plein à XT. Tige d'alimentation (colonne) au centre de la tour ; l'eau monte, passe sous le
     joint de tête, redescend entre la colonne et la tour et sort par les fenêtres du bas. La coupelle flotte ; quand elle descend, elle tire
     la tige de réglage, le levier soulève le joint et l'eau passe. Tube de remplissage au-dessus du trop-plein (garde d'air). */
  function flotteur(E) {
    var k = .15, H = plomb(E, 200 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, XV = -120, XC = 50, XT = 140;
    function v(g) { return A.dans(g, XV, 0); }
    var gR = P('reservoir'), mV = H.mat({ color: H.C(0xdfeef5), roughness: .08, metalness: 0, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide }, true);
    [-214, 214].forEach(function (x) { H.M(new T.BoxGeometry(12, 300, 200), mV, gR, [x, 150, 0], false, true); });
    [-94, 94].forEach(function (z) { H.M(new T.BoxGeometry(416, 300, 12), mV, gR, [0, 150, z], false, true); });
    var ff = H.rr(-220, -100, 220, 100, 4); ff.holes.push(H.rond(XV, 0, 13.6)); ff.holes.push(H.rond(XC, 0, 30.3)); ff.holes.push(H.rond(XT, 0, 18.3));
    H.p(A.plaque(ff, 12, -12), 'plastBlanc', gR, { ar: 30 }); K.mobile(gR, []); H.anc(gR, -214, 270, 0);
    var gB = P('base'), b = v(gB);
    H.p(K.tour(K.clos([[9.5, -70]].concat(K.filet(13, -70, -14, 2.5, 1), [[12.7, -13], [12.7, 4.3], [25, 4.3], [25, 9], [17, 11], [17, 19.7], [9.5, 19.7]])), 'y', 36), 'plastGris', b);
    H.p(K.tour(K.clos([[13.7, .3], [22, .3], [22, 1.4], [16, 4], [13.7, 4]]), 'y', 32), 'caout', b, { ar: false });
    K.mobile(gB, []); H.anc(gB, XV - 25, 6, 0);
    var gN = P('ecrouB'); H.p(K.tour(K.clos([[13.3, -36], [24, -36], [24, -30], [30, -28], [30, -12.3], [13.3, -12.3]]), 'y', 36), 'plastGris', v(gN));
    K.mobile(gN, [[.08, .9, 0, -60, 0]]); H.anc(gN, XV - 30, -22, 0);
    var gA = P('alimentation'), al = v(gA);
    H.p(H.hexa(K.clos([[4, -87], [17, -87], [17, -64], [13.3, -64], [13.3, -84], [4, -84]]), 'y'), 'plastGris', al, { ar: 20 });
    var hs = H.tuyau(al, [[0, -87.3, 0], [0, -130, 0], [-26, -190, 0]], 5.6, 3.2, 'tresse', 40);
    K.mobile(gA, [[.08, .9, 0, -110, 0]]); H.anc(gA, XV - 20, -170, 0);
    var gRi = P('colonne'), ri = v(gRi);
    H.p(K.tour(K.clos([[5.5, 10], [7, 10], [7, 206], [5.5, 206]]), 'y', 24), 'plastBlanc', ri);
    H.p(K.tour(K.clos([[7.3, 12], [9.2, 12], [9.2, 16], [7.3, 16]]), 'y', 20), 'caout', ri, { ar: false });
    K.mobile(gRi, [[.08, .9, 0, 0, 160]]); H.anc(gRi, XV + 7, 150, 0);
    var gTo = P('tour'), to = v(gTo);
    H.corps([[17, 20], [17, 120]], [[15, 20], [15, 120]], 'y', 'plastGris', to, [[24, 36, [[20, 70], [110, 160], [200, 250], [290, 340]]]], { seg: 40 });
    H.corps([[19, 100], [19, 205]], [[17.3, 100], [17.3, 205]], 'y', 'plastGris', to, [], { seg: 40 });
    A.estampe(to, 19.3, 190, 7, .7, A.txt('CL'));
    K.mobile(gTo, []); H.anc(gTo, XV - 19, 160, 0);
    var gH = P('tete'), hq = v(gH);
    H.p(K.tour(K.clos([[19.3, 197], [24, 197], [24, 224], [20, 229], [0, 230], [0, 226.5], [19.3, 224]]), 'y', 40), 'plastNoir', hq);
    H.e(K.cyl(2.6, 6, 'x', 10), 'plastNoir', hq, { pos: [26.7, 214, 0], ar: false });
    K.mobile(gH, [[.08, .9, 0, 90, 0]]); H.anc(gH, XV - 24, 214, 0);
    var gJ = P('joint'), jI = new T.Group(); v(gJ).add(jI);
    H.e(K.cyl(9, 2.4, 'y', 24), 'caout', jI, { pos: [0, 207.5, 0], ar: false });
    H.e(K.tour([[0, 208.7], [9.4, 208.7], [9.4, 211], [4, 213], [4, 222], [0, 222]], 'y', 20), 'plastBlanc', jI);
    K.mobile(gJ, [[.08, .9, 0, 60, 0]]); H.anc(gJ, XV + 9, 208, 0);
    var gL = P('levier'), lI = new T.Group(); lI.position.set(20, 231, 0); v(gL).add(lI);
    H.e(H.bois(-2, -1.8, 21, 1.8, .9, 8, .4), 'plastNoir', lI, { ar: false }); H.e(K.cyl(1.5, 9, 'z', 10), 'inox', lI);
    K.mobile(gL, [[.08, .9, 0, 110, 0]]); H.anc(gL, XV + 34, 233, 0);
    var gT = P('tige'), tI = new T.Group(); v(gT).add(tI);
    H.e(K.cyl(1.6, 180, 'y', 10), 'inox', tI, { pos: [38.5, 140, 0], ar: false });
    var clip = H.e(new T.BoxGeometry(7, 5, 8), 'rougeV', tI, { pos: [38.5, 124, 0] });
    K.mobile(gT, [[.08, .9, 60, 0, 0]]); H.anc(gT, XV + 40, 70, 0);
    var gU = P('coupelle'), cI = new T.Group(); v(gU).add(cI);
    H.p(K.tour(K.clos([[31.5, 0], [33, 0], [33, 34], [19.6, 34], [19.6, 32.4], [31.5, 32.4]]), 'y', 40), 'plastNoir', cI);
    H.e(new T.BoxGeometry(6.4, 6, 6), 'plastNoir', cI, { pos: [36.4, 31, 0] });
    K.mobile(gU, [[.08, .9, 0, 0, 120]]); H.anc(gU, XV - 33, 70, 0);
    var gRt = P('remplissage'), rt = H.tuyau(v(gRt), [[29.6, 214, 0], [60, 232, 0], [150, 238, 0], [240, 226, 0], [258, 205, 0], [259, 178, 0]], 3.2, 1.8, 'caout', 40);
    H.e(new T.BoxGeometry(4, 18, 10), 'plastNoir', v(gRt), { pos: [XT - XV - 19, 160, 0] });
    K.mobile(gRt, [[.08, .9, 0, 70, 0]]); H.anc(gRt, 20, 238, 0);
    var gO = P('tropplein'), tp = A.dans(gO, XT, 0);
    H.p(K.tour(K.clos([[16, -60], [18, -60], [18, 160], [16, 160]]), 'y', 32), 'plastGris', tp);
    H.p(K.tour(K.clos([[18.3, -36], [28, -36], [28, -12.3], [18.3, -12.3]]), 'y', 32), 'plastGris', tp);
    K.mobile(gO, []); H.anc(gO, XT + 18, 120, 0);
    var gS = P('chasse'), cs = A.dans(gS, XC, 0);
    H.p(K.tour(K.clos([[26, -60], [30, -60], [30, 14], [27, 14], [26, 12]]), 'y', 40), 'plastGris', cs);
    H.p(K.tour(K.clos([[30.3, -40], [42, -40], [42, -12.3], [30.3, -12.3]]), 'y', 40), 'plastGris', cs);
    K.mobile(gS, []); H.anc(gS, XC + 30, -30, 0);
    var gK = P('clapet'), kI = new T.Group(); kI.position.set(XC - 32, 17, 0); gK.add(kI);
    H.e(K.tour([[0, -2.4], [31, -2.4], [33, -1], [33, 2.6], [0, 2.6]], 'y', 40), 'caout', kI, { pos: [32, 0, 0] });
    H.e(H.bois(-4, -2, 8, 2, 1, 10, .4), 'caout', kI, { ar: false });
    K.mobile(gK, [[.08, .9, 0, 60, 0]]); H.anc(gK, XC, 20, 0);
    H.cadre('tout', [-225, -200, -105, 225, 305, 105]); H.cadre('robinet', [XV - 70, -100, -45, XV + 70, 245, 45]); H.cadre('tete', [XV - 40, 160, -40, XT + 30, 250, 40]);
    return K.fin({ k: k, XV: XV, XC: XC, XT: XT, joint: jI, levier: lI, tige: tI, clip: clip, coupelle: cI, clapet: kI, courbeA: hs.userData.courbe, courbeR: rt.userData.courbe });
  }

/*__LOT2__*/
  /* ======================================================================================
     LOT 3 (10 déc.) — clapets (ressort, bille, à levée, de pied), robinet à pointeau, robinet à membrane, robinet-vanne à tige
     montante, soupape T et P, brise-vide. Jeu de 0,3 mm entre solides coupés qui se touchent.
     ====================================================================================== */
  function rayons(par, n, r0, r1, x0, x1, axe, nom, ep) {   // n rayons (araignée de guidage) entre r0 et r1, épaisseur axiale x0 → x1
    for (var i = 0; i < n; i++) {
      var m = H_.e(H_.bois(r0, -(ep || 1), r1, ep || 1, .4, x1 - x0, .3), nom, par, { ar: false });
      if (axe === 'x') { m.rotation.set(i * 2 * Math.PI / n, Math.PI / 2, 0, 'XYZ'); m.position.x = (x0 + x1) / 2; }
      else { m.rotation.set(Math.PI / 2, i * 2 * Math.PI / n, 0, 'YXZ'); m.position.y = (x0 + x1) / 2; }
    }
  }
  var H_ = null;

  // ===== VALVE : clapetressort =====
  /* Clapet de retenue à ressort, en ligne, 3/4 po, bronze, à souder. Siège (bague), clapet (disque à face de caoutchouc) sur une tige
     guidée par une araignée en aval ; ressort d'inox entre le clapet et l'araignée. Se pose dans tous les sens. */
  function clapetressort(E) {
    var k = .45, H = plomb(E, 40 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P; H_ = H;
    var gC = P('corps');
    H.corps([[13.4, -48], [13.4, -35], [16.5, -31], [16.5, 31], [13.4, 35], [13.4, 48]],
      [[11.15, -48], [11.15, -34], [9.5, -34], [9.5, -30], [13.5, -26], [13.5, 26], [9.5, 30], [9.5, 34], [11.15, 34], [11.15, 48]], 'x', 'bronze', gC, [], { seg: 44 });
    K.mobile(gC, []); H.anc(gC, -20, -16.5, 0);
    var gSi = P('siege'); H.p(K.tour(K.clos([[7, -25.7], [13.2, -25.7], [13.2, -20.5], [8.5, -20.5], [7, -21.5]]), 'x', 36), 'laiton', gSi);
    K.mobile(gSi, [[.08, .9, -70, 0, 0]]); H.anc(gSi, -23, -13, 0);
    var gCl = P('clapet'), pI = new T.Group(); gCl.add(pI);
    H.e(K.cyl(9.8, 1.2, 'x', 28), 'caout', pI, { pos: [-19.6, 0, 0], ar: false });
    H.e(K.tour([[0, -19], [10.4, -19], [10.6, -18], [10.6, -16.5], [3.5, -15], [0, -15]], 'x', 28), 'inox', pI);
    H.e(K.cyl(2.2, 36, 'x', 12), 'inox', pI, { pos: [3, 0, 0], ar: false });
    K.mobile(gCl, [[.08, .9, 0, 50, 0]]); H.anc(gCl, -17, 10.6, 0);
    var gG = P('guide');
    H.p(K.tour(K.clos([[11.5, 12], [13.2, 12], [13.2, 18], [11.5, 18]]), 'x', 36), 'laiton', gG);
    H.e(K.tour(K.clos([[2.5, 11], [4.5, 11], [4.5, 19], [2.5, 19]]), 'x', 20), 'laiton', gG);
    rayons(gG, 3, 4.3, 11.7, 14, 16, 'x', 'laiton');
    K.mobile(gG, [[.08, .9, 100, 0, 0]]); H.anc(gG, 15, -13, 0);
    var gR = P('ressort'), rs = new T.Group(); rs.position.x = -14.85; rs.rotation.z = -PI / 2; gR.add(rs); H.e(K.ressort(6.5, 25.55, 5, .6), 'inox', rs, { ar: false });
    K.mobile(gR, [[.08, .9, 0, -50, 0]]); H.anc(gR, 0, -7, 0);
    A.tuyaux(-34.7, 34.7, 105);
    H.cadre('tout', [-107, -20, -20, 107, 20, 20]); H.cadre('coeur', [-38, -19, -16, 38, 19, 16]);
    return K.fin({ k: k, clapet: pI, ressort: rs, L0: 25.55, X0: -14.85 });
  }

  // ===== VALVE : clapetbille =====
  /* Clapet à bille (eaux usées, refoulement de pompe) : chambre de fonte, siège dans l'entrée, bille de caoutchouc qui roule vers le
     haut et hors du passage quand l'eau coule, et retombe sur le siège au retour ; bouchon de visite. */
  function clapetbille(E) {
    var k = .42, H = plomb(E, 48 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, YT = 36; H_ = H;
    var gC = P('corps'), Rf = A.cuve(gC, 'fonte', 16, 20, -14, YT, 9.5), xf = A.bout(gC, 'fonte', 12, 1); A.bout(gC, 'fonte', 12, -1);
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq); A.estampe(gMq, 20.3, 2, 8, .8, A.fleche);
    K.mobile(gC, []); H.anc(gC, 20, -10, 0);
    var gSi = P('siege'); H.p(K.tour(K.clos([[7, -17], [9.2, -17], [9.2, -12.3], [7, -12.3]]), 'x', 32), 'bronze', gSi);
    K.mobile(gSi, [[.08, .9, 0, -40, 0]]); H.anc(gSi, -14.5, -9.2, 0);
    var gB = P('bille'), bI = new T.Group(); gB.add(bI); bI.position.set(-2.55, 0, 0);
    H.e(new T.SphereGeometry(12, 32, 20), 'caout', bI, { ar: false });
    K.mobile(gB, [[.08, .9, 0, 0, 70]]); H.anc(gB, -2.5, 0, 0);
    var gBo = P('bouchon');
    H.p(K.tour([[0, YT - 6.3], [Rf + .3, YT - 6.3]].concat(K.filet(Rf + .3, YT - 5.8, YT, 1.5, .6), [[21.5, YT + .2], [21.5, YT + 3], [19.5, YT + 4.6], [0, YT + 4.6]]), 'y', 44), 'fonte', gBo);
    H.p(H.hexa([[0, YT + 4.4], [11, YT + 4.4], [11, YT + 11], [0, YT + 11]], 'y'), 'fonte', gBo, { ar: 20 });
    K.mobile(gBo, [[.08, .9, 0, 80, 0]]); H.anc(gBo, 11, YT + 9, 0);
    A.tuyaux(-xf, xf, 105, { nom: 'plastGris' });
    H.cadre('tout', [-107, -22, -24, 107, YT + 12, 24]); H.cadre('coeur', [-32, -20, -20, 32, YT + 12, 20]);
    return K.fin({ k: k, bille: bI, YT: YT });
  }

  // ===== VALVE : clapetlevee =====
  /* Clapet à levée (« lift check ») 3/4 po, corps à cloison en S (comme le robinet à soupape). Le clapet monte à la verticale dans un
     guide percé dans le bouchon. Pas de tige qui sort : c'est l'eau qui le soulève, son poids le ramène. */
  function clapetlevee(E) {
    var k = .42, H = plomb(E, 72 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, Y0 = 22, YT = Y0 + 6; H_ = H;
    var gC = P('corps'), Rf = A.cuve(gC, 'bronze', 14, 18, -18, YT, 9.5), xf = A.bout(gC, 'bronze', 10, 1); A.bout(gC, 'bronze', 10, -1);
    function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function fS(x) { return (x < 0 ? 13 : -13) * sm((Math.abs(x) - 9.6) / 3.4); }
    function dessus(x) { return fS(x - 1.3) + 1.8; }
    function dessous(x) { return fS(x + 1.3) - 1.8; }
    H.p(A.dalle(8, 14.6, dessus, dessous, 9, 56), 'bronze', gC, { ar: false });
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq); A.estampe(gMq, 18.3, -1, 8, .86, A.fleche);
    K.mobile(gC, []); H.anc(gC, -15, -20, 0);
    var gSi = P('siege'); H.p(K.tour(K.clos([[6.8, -2.2], [8.5, -2.2], [8.5, 1.4], [9.4, 1.4], [9.4, 2.8], [6.8, 2.8]]), 'y', 36), 'laiton', gSi);
    K.mobile(gSi, [[.08, .9, 0, -44, 0]]); H.anc(gSi, 9, 2, 0);
    var gCl = P('clapet'), dI = new T.Group(); gCl.add(dI);
    H.e(K.cyl(9.2, 1.2, 'y', 28), 'caout', dI, { pos: [0, 3.7, 0], ar: false });
    H.e(K.tour([[0, 4.3], [9.6, 4.3], [9.6, 4.8], [10.4, 5.4], [10.4, 7.6], [4.4, 8.6], [4.4, 20], [0, 20]], 'y', 32), 'bronze', dI);
    K.mobile(gCl, [[.08, .9, 0, 46, 0]]); H.anc(gCl, -10.4, 6, 0);
    var gBo = P('bouchon');
    H.p(K.tour(K.clos([[4.7, 15], [7, 15], [7, YT - 6.3], [Rf + .3, YT - 6.3]].concat(K.filet(Rf + .3, YT - 5.8, YT, 1.5, .6), [[20.5, YT + .2], [20.5, YT + 3], [18.5, YT + 5], [0, YT + 5], [0, YT - 1], [4.7, YT - 1]])), 'y', 44), 'bronze', gBo);
    H.p(H.hexa([[0, YT + 4.7], [10, YT + 4.7], [10, YT + 10], [0, YT + 10]], 'y'), 'bronze', gBo, { ar: 20 });
    K.mobile(gBo, [[.08, .9, 0, 90, 0]]); H.anc(gBo, 10, YT + 8, 0);
    A.tuyaux(-xf, xf, 105);
    H.cadre('tout', [-107, -24, -24, 107, YT + 12, 24]); H.cadre('coeur', [-30, -22, -20, 30, YT + 12, 20]);
    return K.fin({ k: k, clapet: dI, dalle: A.dalle, dessus: dessus, dessous: dessous });
  }

  // ===== VALVE : clapetpied =====
  /* Clapet de pied avec crépine, au bout du tuyau d'aspiration, dans un bout de puits. Corps vertical : l'eau entre par la crépine, monte
     par le siège (épaulement du corps), soulève le clapet contre son ressort et monte dans le tuyau vers la pompe. */
  function clapetpied(E) {
    var k = .14, H = plomb(E, 175 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, NIV = 150; H_ = H;
    var gPu = P('puits');
    H.p(K.tour(K.clos([[120, -150], [136, -150], [136, 330], [120, 330]]), 'y', 56), 'beton', gPu);
    H.p(K.tour([[0, -172], [136, -172], [136, -150.3], [0, -150.3]], 'y', 56), 'beton', gPu);
    K.mobile(gPu, []); H.anc(gPu, -128, 250, 0);
    var gC = P('corps');
    H.corps([[16, -40], [16, 26], [17.5, 28], [17.5, 52]],
      [[13, -40], [13, -2.5], [8, -2.5], [8, 0], [13.5, 0], [13.5, 32], [11, 32], [11, 36], [13.7, 36], [13.7, 52]], 'y', 'laiton', gC, [], { seg: 40 });
    K.mobile(gC, []); H.anc(gC, 16, 12, 0);
    var gCl = P('clapet'), pI = new T.Group(); gCl.add(pI);
    H.e(K.cyl(10.8, 1.2, 'y', 28), 'caout', pI, { pos: [0, .9, 0], ar: false });
    H.e(K.tour([[0, 1.5], [11.2, 1.5], [11.2, 3.3], [3, 3.8], [2, 4], [2, 30], [0, 30]], 'y', 28), 'inox', pI);
    K.mobile(gCl, [[.08, .9, 0, 60, 0]]); H.anc(gCl, -11, 2.5, 0);
    var gG = P('guide');
    H.p(K.tour(K.clos([[11.2, 24], [13.2, 24], [13.2, 27], [11.2, 27]]), 'y', 32), 'laiton', gG);
    H.e(K.tour(K.clos([[2.3, 23], [4.2, 23], [4.2, 28], [2.3, 28]]), 'y', 16), 'laiton', gG);
    rayons(gG, 3, 4, 11.4, 24.5, 26.5, 'y', 'laiton');
    K.mobile(gG, [[.08, .9, 0, 90, 0]]); H.anc(gG, 12, 26, 0);
    var gR = P('ressort'), rs = new T.Group(); rs.position.y = 4.15; gR.add(rs); H.e(K.ressort(6, 18.5, 4, .6), 'inox', rs, { ar: false });
    K.mobile(gR, [[.08, .9, 0, 30, 60]]); H.anc(gR, 6, 14, 0);
    var gCr = P('crepine');
    var tC = H.toile(32, 32, function (c) { c.fillStyle = '#fff'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#000'; c.beginPath(); c.arc(16, 16, 8, 0, 7); c.fill(); });
    tC.wrapS = tC.wrapT = T.RepeatWrapping; tC.repeat.set(16, 9); tC.encoding = T.LinearEncoding;
    var mCr = H.mat({ color: H.C(0xc7cbd0), metalness: .8, roughness: .35, alphaMap: tC, alphaTest: .5, side: T.DoubleSide }, true);
    H.M(K.tour([[16.6, -95], [16.6, -46.3]], 'y', 32), mCr, gCr, null, false, true);
    var dC = new T.CircleGeometry(16.6, 32); dC.rotateX(PI / 2); H.M(dC, mCr, gCr, [0, -95, 0], false, true);
    H.p(K.tour(K.clos([[16.3, -46], [18.6, -46], [18.6, -38], [16.3, -38]]), 'y', 32), 'laiton', gCr);
    K.mobile(gCr, [[.08, .9, 0, -60, 0]]); H.anc(gCr, -16.6, -75, 0);
    var gT = P('tuyau'); H.p(K.tour(K.clos([[11, 36.3], [13.4, 36.3], [13.4, 330], [11, 330]]), 'y', 32), 'pe', gT);
    K.mobile(gT, []); H.anc(gT, 13.4, 250, 0);
    H.cadre('tout', [-140, -175, -140, 140, 335, 140]); H.cadre('clapet', [-50, -100, -32, 50, 60, 32]);
    return K.fin({ k: k, NIV: NIV, clapet: pI, ressort: rs });
  }

  // ===== VALVE : pointeau =====
  /* Robinet à pointeau 1/4 po, laiton : corps rond vertical, entrée taraudée à gauche (en bas), sortie à droite (en haut), siège percé
     d'un petit trou ; tige à bout conique fin, chapeau, garniture et écrou, petite manette en T. Manomètre sur la sortie. */
  function pointeau(E) {
    var k = .85, H = plomb(E, 22 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P; H_ = H;
    var gC = P('corps');
    H.corps([[9, -14], [9, 14], [7, 15]].concat(K.filet(7, 15.5, 20.7, 1, .4)),
      [[0, -14], [0, -11], [3, -11], [3, -2], [1.2, -2], [1.2, 0], [3.5, 0], [3.5, 20.7]], 'y', 'laiton', gC,
      [[-8, -4, H.sauf(270, H.al(2, 3))], [4, 8, H.sauf(90, H.al(2, 3.5))]], { seg: 36 });
    [[-6, -1], [6, 1]].forEach(function (c) { H.p(H.hexa(K.clos([[6.9, -22], [9, -22], [9, -7], [2, -7], [2, -12], [6.9, -12]]), 'x'), 'laiton', A.dans(gC, 0, c[0]), { ar: 20 }).scale.x = c[1]; });
    K.mobile(gC, []); H.anc(gC, -9, -10, 0);
    var gB = P('chapeau'); H.p(K.tour(K.clos([[7.3, 16.5], [10, 16.5], [10, 27], [3.8, 27], [3.8, 23.5], [1.7, 23.5], [1.7, 21], [7.3, 21]]), 'y', 32), 'laiton', gB);
    K.mobile(gB, [[.08, .9, 0, 30, 0]]); H.anc(gB, 10, 22, 0);
    var gG = P('garniture'); H.p(K.tour(K.clos([[1.7, 23.8], [3.5, 23.8], [3.5, 26.7], [1.7, 26.7]]), 'y', 16), 'ptfe', gG); K.mobile(gG, [[.08, .9, 0, 42, 0]]); H.anc(gG, -3.5, 25, 0);
    var gE = P('ecrou'); H.p(H.hexa(K.clos([[1.8, 27.3], [5.5, 27.3], [5.5, 31], [1.8, 31]]), 'y'), 'laiton', gE, { ar: 20 }); K.mobile(gE, [[.08, .9, 0, 50, 0]]); H.anc(gE, 5.5, 30, 0);
    var gT = P('tige'), sI = new T.Group(); gT.add(sI);
    H.e(K.tour([[0, -2], [1.6, 1], [1.5, 1.2], [1.5, 40], [0, 40]], 'y', 20), 'inox', sI, { ar: false });
    H.e(K.tour([[0, 9]].concat(K.filet(2.6, 9.5, 15, .7, .3), [[0, 15]]), 'y', 14), 'inox', sI, { ar: false });
    H.e(K.cyl(1.3, 26, 'x', 10), 'acier', sI, { pos: [0, 38, 0], ar: false }); H.e(K.cyl(2.4, 5, 'y', 12), 'acier', sI, { pos: [0, 38, 0], ar: false });
    [-13, 13].forEach(function (x) { H.e(new T.SphereGeometry(2, 12, 8), 'rougeV', sI, { pos: [x, 38, 0], ar: false }); });
    K.mobile(gT, [[.08, .9, 0, 60, 0]]); H.anc(gT, -13, 38, 0);
    var gTe = P('tuyauE'); A.tube(A.dans(gTe, 0, -6), -72, -12.3, 6.85, 4.6, 'laiton'); K.mobile(gTe, [[.08, .9, -30, 0, 0]]); H.anc(gTe, -55, -12.9, 0);
    var gTs = P('tuyauS'); A.tube(A.dans(gTs, 0, 6), 12.3, 72, 6.85, 4.6, 'laiton'); K.mobile(gTs, [[.08, .9, 30, 0, 0]]); H.anc(gTs, 62, -1, 0);
    var gM = P('mano'); H.p(K.tour([[0, 12.6], [4, 12.6], [4, 18], [5, 18], [5, 20], [0, 20]], 'y', 16), 'laiton', gM, { pos: [45, 0, 0] });
    var M = H.mano(gM, 45, 20 + 12 * 1.65, 12, 100, 20); K.mobile(gM, [[.08, .9, 30, 30, 0]]); H.anc(gM, 57, 34, 0);
    H.cadre('tout', [-74, -20, -20, 74, 56, 20]); H.cadre('coeur', [-16, -14, -12, 16, 42, 12]);
    return K.fin({ k: k, tige: sI, mano: M });
  }

  // ===== VALVE : membrane =====
  /* Robinet à membrane (« diaphragm ») 3/4 po à déversoir : corps de fonte, déversoir (seuil) en travers du passage, membrane d'EPDM
     serrée entre le corps et le chapeau ; un compresseur pousse la membrane sur le déversoir. Le fluide ne touche que le corps et la
     membrane : le mécanisme reste au sec. */
  function membrane(E) {
    var k = .42, H = plomb(E, 50 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, YT = 12, i; H_ = H;
    var gC = P('corps'), Rf = A.cuve(gC, 'fonte', 14, 18, -18, YT, 9.5), xf = A.bout(gC, 'fonte', 10, 1); A.bout(gC, 'fonte', 10, -1);
    function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function seuil(x) { return -18.6 + 28.6 * sm((9 - Math.abs(x)) / 6.5); }
    var fw = new T.Shape(), xw; fw.moveTo(-9.5, -19); for (xw = -9; xw <= 9.001; xw += .5) fw.lineTo(xw, seuil(xw)); fw.lineTo(9.5, -19);
    var gwe = new T.ExtrudeGeometry(fw, { depth: 29.2, bevelEnabled: false }); gwe.translate(0, 0, -14.6);   // déversoir : profil extrudé (ses côtés restent dans la paroi)
    H.p(gwe, 'fonte', gC, { ar: false });
    K.mobile(gC, []); H.anc(gC, -15, -20, 0);
    var gMe = P('membrane'), memb = H.membrane(gMe, 9, 15.9, 20.6, 2, YT + .3); K.mobile(gMe, [[.08, .9, 0, 40, 0]]); H.anc(gMe, -18, YT + 1, 0);
    var gCh = P('chapeau');
    H.p(K.tour(K.clos([[12.6, YT + 2.6], [21, YT + 2.6], [21, YT + 7], [15, YT + 7.5], [8, YT + 17], [8, YT + 28], [3.3, YT + 28], [3.3, YT + 17.5], [12.6, YT + 14]]), 'y', 44), 'fonte', gCh);
    for (i = 0; i < 4; i++) { var a = (45 + 90 * i) * PI / 180; H.p(H.hexa([[0, YT + 7.3], [2.8, YT + 7.3], [2.8, YT + 9.6], [0, YT + 9.6]], 'y'), 'acier', gCh, { pos: [18.5 * Math.cos(a), 0, 18.5 * Math.sin(a)], ar: 20 }); }
    K.mobile(gCh, [[.08, .9, 0, 80, 0]]); H.anc(gCh, 21, YT + 5, 0);
    var gCo = P('compresseur'), cI = new T.Group(); gCo.add(cI);
    H.e(K.tour([[0, YT + 2.3], [9, YT + 2.3], [9.5, YT + 3.3], [9.5, YT + 5], [3, YT + 6.5], [3, YT + 36], [0, YT + 36]], 'y', 28), 'acier', cI);
    K.mobile(gCo, [[.08, .9, 0, 62, 0]]); H.anc(gCo, 9.5, YT + 4, 0);
    var gV = P('volant'), vol = A.volant(gV, YT + 33, 22, 'volantB'); K.mobile(gV, [[.08, .9, 0, 110, 0]]); H.anc(gV, -22, YT + 35, 0);
    A.tuyaux(-xf, xf, 105);
    H.cadre('tout', [-107, -24, -26, 107, YT + 44, 26]); H.cadre('coeur', [-30, -22, -22, 30, YT + 22, 22]);
    return K.fin({ k: k, YT: YT, memb: memb, compresseur: cI, volant: vol, seuil: seuil, dalle: A.dalle });
  }

  // ===== VALVE : tigemontante =====
  /* Robinet-vanne à tige montante (OS&Y) 2 po, à brides : corps de fonte peint, opercule plein entre deux sièges inclinés, chapeau
     boulonné, presse-étoupe, ARCADE (étrier) qui porte l'écrou d'arcade et le volant ; le volant reste à la même hauteur et la tige
     filetée monte quand on ouvre. */
  function tigemontante(E) {
    var k = .2, H = plomb(E, 90 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, C = 60, i; H_ = H;
    var gC = P('corps'), aP = H.al(26.6, 30);
    H.corps([[0, -46], [30, -46], [36, -40], [36, 62], [48, 66], [48, 74]], [[0, -34], [27, -34], [30, -30], [30, 74]], 'y', 'rougeB', gC,
      [[-26.6, 26.6, [[90 + aP, 270 - aP], [270 + aP, 450 - aP]]]], { seg: 48 });
    [1, -1].forEach(function (s) { H.p(K.tour(K.clos([[26.3, 28], [34, 28], [34, 52], [38, 56], [38, 62], [76, 62], [76, 76], [26.3, 76]]), 'x', 48), 'rougeB', gC, { ar: 30 }).scale.x = s; });
    K.mobile(gC, []); H.anc(gC, 36, -30, 0);
    var gSi = P('sieges');
    [1, -1].forEach(function (s) { H.p(A.incliner(K.tour(K.clos([[26.3, 6.3], [30.3, 6.3], [30.3, 14], [26.3, 14]]), 'x', 40), 12, 6.3, .12), 'bronze', gSi).scale.x = s; });
    K.mobile(gSi, [[.5, .95, 0, 0, 160]]); H.anc(gSi, 10, -24, 0);
    var gO = P('opercule'), cI = new T.Group(), gw = K.cyl(29, 16, 'x', 40), pw = gw.attributes.position; gO.add(cI);
    for (i = 0; i < pw.count; i++) pw.setX(i, pw.getX(i) * (6 + .12 * pw.getY(i)) / 8);
    gw.computeVertexNormals(); H.e(gw, 'bronze', cI); H.e(K.tour([[0, 26], [8, 26], [8, 40], [0, 40]], 'y', 20), 'bronze', cI);
    K.mobile(gO, [[.5, .95, 0, 0, 260]]); H.anc(gO, -5, 10, 0);
    var gB = P('chapeau');
    H.p(K.tour(K.clos([[30.3, 74.3], [48, 74.3], [48, 86], [36, 90], [34, 100], [20, 112], [14, 114], [14, 130], [10, 130], [10, 118], [6.3, 118], [6.3, 110], [28, 104], [30.3, 96]]), 'y', 48), 'rougeB', gB);
    for (i = 0; i < 6; i++) {
      var a = (30 + 60 * i) * PI / 180, bx = 42 * Math.cos(a), bz = 42 * Math.sin(a);
      H.p(K.cyl(4, 30, 'y', 8), 'acier', gB, { pos: [bx, 76, bz], ar: false });
      H.p(H.hexa([[0, 86.3], [6.5, 86.3], [6.5, 91], [0, 91]], 'y'), 'acier', gB, { pos: [bx, 0, bz], ar: 20 }); H.p(H.hexa([[0, 61.2], [6.5, 61.2], [6.5, 65.7], [0, 65.7]], 'y'), 'acier', gB, { pos: [bx, 0, bz], ar: 20 });
    }
    K.mobile(gB, [[.5, .95, 0, 150, 0]]); H.anc(gB, 36, 95, 0);
    var gG = P('presse');
    H.p(K.tour(K.clos([[6.3, 118.3], [9.7, 118.3], [9.7, 125.7], [6.3, 125.7]]), 'y', 20), 'ptfe', gG);
    H.p(K.tour(K.clos([[6.3, 126], [9.7, 126], [9.7, 130.3], [18, 130.3], [18, 135], [6.3, 135]]), 'y', 28), 'bronze', gG);
    K.mobile(gG, [[.5, .95, 0, 190, 0]]); H.anc(gG, 18, 133, 0);
    var gY = P('arcade');
    [1, -1].forEach(function (s) { H.p(A.plat([[14, 112], [30, 134], [30, 196], [14, 212]], 8, 14, .6), 'rougeB', gY).scale.x = s; });
    H.p(K.tour(K.clos([[10, 204], [20, 204], [20, 222], [10, 222]]), 'y', 32), 'rougeB', gY);
    K.mobile(gY, [[.5, .95, 0, 230, 0]]); H.anc(gY, 30, 170, 0);
    var gN = P('ecrouArcade'), nI = new T.Group(); gN.add(nI); H.e(K.tour(K.clos([[6.3, 206], [9.7, 206], [9.7, 222.3], [13, 222.6], [13, 232], [6.3, 232]]), 'y', 24), 'bronze', nI);
    K.mobile(gN, [[.5, .95, 0, 260, 0]]); H.anc(gN, 13, 228, 0);
    var gW = P('volant'), wI = new T.Group(); gW.add(wI);
    H.e(K.tore(52, 4, 'y', 48), 'volantR', wI, { pos: [0, 236, 0], ar: false });
    for (i = 0; i < 5; i++) H.e(H.bois(12, -2.5, 50, 2.5, 1.8, 6, .8), 'volantR', wI, { pos: [0, 236, 0], ar: false }).rotation.y = i * 2 * PI / 5;
    H.e(K.tour(K.clos([[6.3, 232.3], [13.5, 232.3], [13.5, 240], [6.3, 240]]), 'y', 24), 'volantR', wI);
    K.mobile(gW, [[.5, .95, 0, 300, 0]]); H.anc(gW, -52, 238, 0);
    var gT = P('tige'), sI = new T.Group(); gT.add(sI);
    H.e(K.tour([[0, 38], [5.6, 38], [5.6, 129], [6, 130]].concat(K.filet(6, 130.5, 250, 3, 1.2), [[0, 250]]), 'y', 16), 'inox', sI, { ar: false });
    K.mobile(gT, [[.5, .95, 0, 340, 0]]); H.anc(gT, 6, 160, 0);
    [['tuyauE', -1], ['tuyauS', 1]].forEach(function (c) {
      var g = P(c[0]), s = c[1];
      H.p(K.tour(K.clos([[26.25, 76.3], [76, 76.3], [76, 90], [45, 90], [39, 96], [39, 104], [30.4, 104], [30.4, 92], [26.25, 92]]), 'x', 48), 'acierN', g, { ar: 30 }).scale.x = s;
      A.tube(g, s > 0 ? 92.3 : -250, s > 0 ? 250 : -92.3, 30.15, 26.25, 'acierN');
      for (i = 0; i < 4; i++) {
        var a = (45 + 90 * i) * PI / 180, y = 60 * Math.cos(a), z = 60 * Math.sin(a);
        H.p(K.cyl(5, 42, 'x', 8), 'acier', g, { pos: [s * 76.15, y, z], ar: false });
        H.p(H.hexa([[0, 90.3], [8, 90.3], [8, 97], [0, 97]], 'x'), 'acier', g, { pos: [0, y, z], ar: 20 }).scale.x = s;
      }
      K.mobile(g, [[.5, .95, s * 140, 0, 0]]); H.anc(g, s * 200, -30, 0);
    });
    H.cadre('tout', [-250, -80, -80, 250, 315, 80]); H.cadre('vanne', [-95, -50, -60, 95, 140, 60]); H.cadre('arcade', [-80, 100, -60, 80, 315, 60]);
    return K.fin({ k: k, coin: cI, tige: sI, volant: wI, ecrou: nI, course: C });
  }

  // ===== VALVE : tp =====
  /* Soupape de température et de pression (T et P), 3/4 po, sur le dessus d'un bout de cuve de chauffe-eau : manchon soudé, sonde qui
     plonge dans l'eau, siège, disque, ressort taré, chapeau, levier d'essai ; sortie latérale et tuyau de décharge qui descend à 6 po du
     plancher. Repère : y = 0 au siège ; la cuve est centrée en XC. */
  function tp(E) {
    var k = .12, H = plomb(E, 640 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, XC = -150, YS = -600; H_ = H;
    function disque(R, trou) { var f = new T.Shape(); f.absarc(XC, 0, R, 0, 2 * PI, false); if (trou) f.holes.push(H.rond(0, 0, trou)); return f; }
    var gCu = P('cuve'), cu = A.dans(gCu, XC, 0);
    H.p(K.tour(K.clos([[185, -500], [189, -500], [189, -66.3], [185, -66.3]]), 'y', 64), 'acier', cu);
    H.p(A.plaque(disque(189, 19.3), 4, -66), 'acier', gCu, { ar: 30 });
    K.mobile(gCu, []); H.anc(gCu, XC - 189, -300, 0);
    var gIs = P('isolant'), is = A.dans(gIs, XC, 0);
    H.p(K.tour(K.clos([[189.3, -500], [214, -500], [214, -61.7], [189.3, -61.7]]), 'y', 64), 'mousseJ', is);
    H.p(A.plaque(disque(214, 19.3), 49.7, -61.7), 'mousseJ', gIs, { ar: false });
    K.mobile(gIs, [[.04, .5, 0, 0, -400]]); H.anc(gIs, XC - 200, -40, 0);
    var gJ = P('enveloppe'), ej = A.dans(gJ, XC, 0);
    H.p(K.tour(K.clos([[214.3, -500], [215.6, -500], [215.6, -11.7], [214.3, -11.7]]), 'y', 64), 'cuve', ej);
    H.p(A.plaque(disque(215.6, 19.3), 1.5, -11.7), 'cuve', gJ, { ar: false });
    K.mobile(gJ, [[.04, .5, 0, 0, -500]]); H.anc(gJ, XC + 215, -200, 0);
    var gMa = P('manchon'); H.p(K.tour(K.clos([[13.65, -74], [19, -74], [19, -38], [13.65, -38]]), 'y', 32), 'acier', gMa); K.mobile(gMa, []); H.anc(gMa, 19, -56, 0);
    var gC = P('corps');
    H.corps(K.filet(13.4, -62, -40, 1.8, .8).concat([[13.4, -38], [13.4, -8], [17, -6], [17, 26], [15, 28]], K.filet(15, 28.5, 36, 1.5, .6)),
      [[9, -62], [9, -4], [6.8, -4], [6.8, -1], [14, 1], [14, 36]], 'y', 'bronze', gC, [[1, 17, H.sauf(90, H.al(8.3, 14))]], { seg: 40 });
    H.p(H.hexa(K.clos([[8, 13.3], [17, 13.3], [17, 36], [13.65, 36], [13.65, 20], [8, 20]]), 'x'), 'bronze', A.dans(gC, 0, 9), { ar: 20 });
    var gMq = new T.Group(); gC.add(gMq); K.amovibles.push(gMq); A.estampe(gMq, 17.3, 18, 5, 1, A.txt('T et P'));
    K.mobile(gC, []); H.anc(gC, -17, 10, 0);
    var gD = P('disque'), dI = new T.Group(); gD.add(dI);
    H.e(K.cyl(9, 1.5, 'y', 24), 'caout', dI, { pos: [0, .05, 0], ar: false });
    H.e(K.tour([[0, .8], [10, .8], [10, 3], [4.5, 4.5], [2.2, 4.5], [2.2, 50], [0, 50]], 'y', 24), 'laiton', dI);
    H.e(K.cyl(4, 2, 'y', 14), 'laiton', dI, { pos: [0, 50.3, 0], ar: false });
    K.mobile(gD, [[.5, .95, 0, 90, 0]]); H.anc(gD, -10, 2, 0);
    var gR = P('ressort'), rs = new T.Group(); rs.position.y = 4.8; gR.add(rs); H.e(K.ressort(7, 34.9, 6, .9), 'inox', rs, { ar: false });
    K.mobile(gR, [[.5, .95, 0, 60, 60]]); H.anc(gR, 7, 25, 0);
    var gB = P('chapeau'); H.p(K.tour(K.clos([[15.3, 27], [19, 27], [19, 42], [13, 46], [2.6, 46], [2.6, 40], [15.3, 40]]), 'y', 40), 'bronze', gB);
    H.p(new T.BoxGeometry(5, 5, 7), 'bronze', gB, { pos: [-8, 48.3, 0] });
    K.mobile(gB, [[.5, .95, 0, 120, 0]]); H.anc(gB, 19, 36, 0);
    var gL = P('levier'), lI = new T.Group(); lI.position.set(-8, 48.5, 0); gL.add(lI);
    H.e(H.bois(12, -1.5, 46, 1.5, .7, 8, .4), 'inox', lI, { ar: false });
    [-3.6, 3.6].forEach(function (z) { H.e(H.bois(0, -1, 13, 1, .4, 2, .3), 'inox', lI, { pos: [0, 0, z], ar: false }); });
    H.e(K.cyl(1.2, 10, 'z', 8), 'acier', lI);
    K.mobile(gL, [[.5, .95, 0, 140, 0]]); H.anc(gL, 30, 50, 0);
    var gS = P('sonde'), sI = new T.Group(); gS.add(sI);
    H.e(K.tour([[0, -205], [5.5, -203], [6.5, -198], [6.5, -170], [4, -166], [4, -30], [0, -30]], 'y', 20), 'cuivre', gS);
    H.e(K.cyl(1.6, 28.7, 'y', 8), 'laiton', sI, { pos: [0, -15.65, 0], ar: false });
    K.mobile(gS, [[.5, .95, 0, -60, 60]]); H.anc(gS, 6.5, -185, 0);
    var gTd = P('decharge'), td = H.tuyau(gTd, [[20.3, 9, 0], [90, 9, 0], [90, -448, 0]], 13.35, 10.6, 'galva', 30);
    A.pointille(gTd, [[122, -448], [122, YS]], 0x1e2a44, true); A.pointille(gTd, [[110, -448], [134, -448]], 0x1e2a44, true);
    A.texte(gTd, '6 po (à valider)', 128, -520, 22);
    K.mobile(gTd, [[.5, .95, 120, 0, 0]]); H.anc(gTd, 103, -300, 0);
    var gF = P('plancher'); H.p(A.plaque(H.rr(-400, -260, 220, 260, 2), 40, YS - 40), 'beton', gF, { ar: 30 }); K.mobile(gF, []); H.anc(gF, -300, YS, 0);
    H.cadre('tout', [-370, -640, -230, 150, 70, 230]); H.cadre('valve', [-42, -80, -32, 112, 62, 32]); H.cadre('decharge', [-40, YS - 20, -60, 170, 40, 60]);
    return K.fin({ k: k, XC: XC, YS: YS, disque: dI, ressort: rs, levier: lI, tige: sI, courbe: td.userData.courbe });
  }

  // ===== VALVE : briseVide =====
  /* Brise-vide : deux modèles dans la même scène (un seul visible à la fois). Atmosphérique (AVB) : corps vertical, l'eau arrive par le bas,
     un clapet-flotteur monte et ferme l'évent ; au siphonnage il retombe sur l'entrée et l'air entre par l'évent (sous le capot).
     À pression (PVB) : clapet de retenue à ressort, entrée d'air à ressort sur le dessus, deux robinets d'essai. */
  function briseVide(E) {
    var k = .42, H = plomb(E, 160 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, ATM = [], PRE = [], i; H_ = H;
    function Pa(id) { var g = P(id); ATM.push(g); return g; }
    function Pp(id) { var g = P(id); PRE.push(g); return g; }
    /* ---------- atmosphérique ---------- */
    var gA = Pa('a_corps');
    H.corps([[13.4, -44], [13.4, -31], [16.5, -27], [16.5, 24], [11, 26], [11, 30]],
      [[11.15, -44], [11.15, -30], [8, -30], [8, -6], [13, -4], [13, 22], [8, 22], [8, 30]], 'y', 'bronze', gA, [[-2.3, 14.3, H.sauf(90, H.al(8.3, 13))]], { seg: 40 });
    var xa = A.bout(A.dans(gA, 0, 6), 'bronze', 9, 1);
    K.mobile(gA, []); H.anc(gA, -16.5, 0, 0);
    var gAf = Pa('a_clapet'), aI = new T.Group(); gAf.add(aI);
    H.e(K.cyl(10.5, .8, 'y', 28), 'caout', aI, { pos: [0, -4.3, 0], ar: false }); H.e(K.cyl(10.5, 1.8, 'y', 28), 'plastBlanc', aI, { pos: [0, -3, 0], ar: false });
    H.e(K.cyl(10.5, .8, 'y', 28), 'caout', aI, { pos: [0, -1.7, 0], ar: false });
    K.mobile(gAf, [[.08, .9, 0, 0, 70]]); H.anc(gAf, -10.5, -3, 0);
    var gAc = Pa('a_capot'); H.p(K.tour(K.clos([[13, 25], [16, 25], [16, 34], [13, 37], [0, 37], [0, 33.7], [13, 33.7]]), 'y', 36), 'bronze', gAc);
    for (i = 0; i < 3; i++) { var r = H.e(H.bois(10.8, 26, 13.2, 33.8, .4, 2, .3), 'bronze', gAc, { ar: false }); r.rotation.y = PI / 2 + i * 2 * PI / 3; }
    K.mobile(gAc, [[.08, .9, 0, 40, 0]]); H.anc(gAc, 16, 32, 0);
    var gAe = Pa('a_tuyauE'); H.p(K.tour(K.clos([[9.95, -152], [11.1, -152], [11.1, -30.3], [9.95, -30.3]]), 'y', 32), 'cuivre', gAe); K.mobile(gAe, [[.08, .9, 0, -40, 0]]); H.anc(gAe, -11, -120, 0);
    var gAs = Pa('a_tuyauS'), ta = H.tuyau(gAs, [[xa - .3 + .6, 6, 0], [110, 6, 0], [110, -152, 0]], 11.1, 9.95, 'cuivre', 25); K.mobile(gAs, [[.08, .9, 40, 0, 0]]); H.anc(gAs, 110, -100, 0);
    /* ---------- à pression ---------- */
    var gP = Pp('p_corps'), Rf = A.cuve(gP, 'bronze', 16, 20, -18, 40, 9.5), xp = A.bout(gP, 'bronze', 12, 1); A.bout(gP, 'bronze', 12, -1);
    function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function fS(x) { return (x < 0 ? 13 : -13) * sm((Math.abs(x) - 9.6) / 3.4); }
    function dessus(x) { return fS(x - 1.3) + 1.8; }
    function dessous(x) { return fS(x + 1.3) - 1.8; }
    H.p(A.dalle(8, 16.6, dessus, dessous, 9, 56), 'bronze', gP, { ar: false });
    H.p(K.tour(K.clos([[6.8, -2.2], [8.5, -2.2], [8.5, 1.4], [9.4, 1.4], [9.4, 2.8], [6.8, 2.8]]), 'y', 36), 'laiton', gP);
    K.mobile(gP, []); H.anc(gP, -20, -14, 0);
    var gPc = Pp('p_clapet'), cdI = new T.Group(); gPc.add(cdI);
    H.e(K.cyl(9.6, 1.4, 'y', 28), 'caout', cdI, { pos: [0, 3.8, 0], ar: false });
    H.e(K.tour([[0, 4.5], [10.4, 4.5], [10.4, 6], [2, 7], [2, 17], [0, 17]], 'y', 28), 'inox', cdI);
    K.mobile(gPc, [[.08, .9, 0, 0, 80]]); H.anc(gPc, -10.4, 5, 0);
    var gPg = Pp('p_guide');
    H.p(K.tour(K.clos([[13.2, 22], [15.7, 22], [15.7, 24], [13.2, 24]]), 'y', 36), 'laiton', gPg);
    H.e(K.tour(K.clos([[2.3, 20], [4.5, 20], [4.5, 24], [2.3, 24]]), 'y', 16), 'laiton', gPg);
    rayons(gPg, 3, 4.3, 13.4, 22, 23.6, 'y', 'laiton');
    K.mobile(gPg, [[.08, .9, 0, 0, 110]]); H.anc(gPg, 15.7, 23, 0);
    var gPr = Pp('p_ressort'), rsP = new T.Group(); rsP.position.y = 7.15; gPr.add(rsP); H.e(K.ressort(5.5, 12.55, 4, .6), 'inox', rsP, { ar: false });
    K.mobile(gPr, [[.08, .9, 0, 0, 140]]); H.anc(gPr, 6, 13, 0);
    var gPh = Pp('p_chapeau'); H.p(K.tour(K.clos([[5, 33.7], [Rf + .3, 33.7]].concat(K.filet(Rf + .3, 34.2, 40, 1.5, .6), [[24, 40.2], [24, 44], [8, 46], [8, 52], [5, 52]])), 'y', 44), 'bronze', gPh);
    K.mobile(gPh, [[.08, .9, 0, 70, 0]]); H.anc(gPh, 24, 42, 0);
    var gPa = Pp('p_air'), apI = new T.Group(); gPa.add(apI);
    H.e(K.cyl(9, 1.4, 'y', 24), 'caout', apI, { pos: [0, 32.7, 0], ar: false });
    H.e(K.tour([[0, 29.5], [9.5, 29.5], [9.5, 32], [0, 32]], 'y', 24), 'plastBlanc', apI);
    H.e(K.cyl(1.5, 21.6, 'y', 10), 'inox', apI, { pos: [0, 44.2, 0], ar: false }); H.e(K.cyl(3.5, 1, 'y', 14), 'inox', apI, { pos: [0, 53, 0], ar: false });
    K.mobile(gPa, [[.08, .9, 0, 0, 150]]); H.anc(gPa, -9.5, 31, 0);
    var gPk = Pp('p_capot'); H.p(K.tour(K.clos([[10, 47], [13, 47], [13, 62], [0, 62], [0, 59.7], [10, 59.7]]), 'y', 32), 'plastGris', gPk);
    for (i = 0; i < 3; i++) { r = H.e(H.bois(7.8, 46.5, 10.2, 59.8, .4, 2, .3), 'plastGris', gPk, { ar: false }); r.rotation.y = PI / 2 + i * 2 * PI / 3; }
    var rsA = new T.Group(); rsA.position.y = 53.6; gPk.add(rsA); H.e(K.ressort(3, 6, 3, .4), 'inox', rsA, { ar: false });
    K.mobile(gPk, [[.08, .9, 0, 100, 0]]); H.anc(gPk, 13, 58, 0);
    var gPt = Pp('p_robinets');
    [-20.5, 20.5].forEach(function (x) {
      H.p(K.tour(K.clos([[2.4, 9.8], [4.6, 9.8], [4.6, 21.7], [2.4, 21.7]]), 'y', 20), 'laiton', gPt, { pos: [x, 0, 0] });
      H.p(H.hexa(K.clos([[2.4, 22], [6.6, 22], [6.6, 28], [2.4, 28]]), 'y'), 'laiton', gPt, { pos: [x, 0, 0], ar: 20 });
      H.p(K.tour([[0, 28.3], [4.6, 28.3], [4.6, 33], [0, 33]], 'y', 16), 'laiton', gPt, { pos: [x, 0, 0] });
      H.e(A.plat([[x, 25], [x + 12, 25]], 2, 5, .4), 'jauneV', gPt, { ar: false });
    });
    K.mobile(gPt, [[.08, .9, 0, 50, 0]]); H.anc(gPt, 34, 25, 0);
    var gPe = Pp('p_tuyauE'); A.tube(gPe, -105, -xp + .4, 11.1, 9.95); K.mobile(gPe, [[.08, .9, -50, 0, 0]]); H.anc(gPe, -80, -11, 0);
    var gPs = Pp('p_tuyauS'); A.tube(gPs, xp - .4, 105, 11.1, 9.95); K.mobile(gPs, [[.08, .9, 50, 0, 0]]); H.anc(gPs, 80, -11, 0);
    H.cadre('tout', [-110, -152, -40, 115, 70, 40]); H.cadre('atm', [-30, -40, -24, 60, 42, 24]); H.cadre('pres', [-40, -24, -26, 40, 66, 26]);
    return K.fin({ k: k, atm: ATM, pre: PRE, flotteur: aI, clapetP: cdI, ressortP: rsP, airP: apI, ressortA: rsA, courbeA: ta.userData.courbe, dalle: A.dalle, dessus: dessus, dessous: dessous });
  }

/*__LOT3__*/
  /* ======================================================================================
     LOT 4 (11 déc.) — robinet de vidange, robinet à trois voies, valve de douche à pression équilibrée, cartouche de robinet,
     robinet de chasse (« flush valve »), valve à gaz combinée. Jeu de 0,3 mm entre solides coupés qui se touchent.
     ====================================================================================== */
  /* embout à souder 1/2 po (cuivre de 15,9 mm) le long de +X, à partir de x0 ; retourne le fond de l'emboîture */
  function bout12(H, K, g, nom, x0, s) {
    H.p(K.tour(K.clos([[7, x0], [12.5, x0], [12.5, x0 + 6], [10.6, x0 + 8], [10.6, x0 + 26], [8.24, x0 + 26], [8.24, x0 + 10], [7, x0 + 10]]), 'x', 32), nom, g).scale.x = s;
    return x0 + 10;
  }
  function tourne(T, g, ang) { var q = new T.Group(); q.rotation.z = ang; g.add(q); return q; }

  // ===== VALVE : vidange =====
  /* Robinet de vidange 3/4 po (purge de chauffe-eau ou de chaudière), laiton, à bille quart de tour : filet mâle vissé dans le manchon de
     la cuve, bille entière, sièges de PTFE, petite manette papillon, sortie à filet de boyau, boyau vers un avaloir de sol. */
  function vidange(E) {
    var k = .3, H = plomb(E, 380 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, YS = -300, i, arc = [], f0 = Math.acos(5.9 / 9);
    var gCu = P('cuve'), fc = H.rr(-80, -70, 80, 70, 2); fc.holes.push(H.rond(0, 0, 15.3));
    var gc = new T.ExtrudeGeometry(fc, { depth: 4, bevelEnabled: false, curveSegments: 20 }); gc.rotateY(PI / 2); gc.translate(-50, 0, 0);
    H.p(gc, 'acier', gCu, { ar: 30 }); H.p(K.tour(K.clos([[10.8, -58], [15, -58], [15, -30.3], [10.8, -30.3]]), 'x', 32), 'acier', gCu);
    K.mobile(gCu, []); H.anc(gCu, -48, 60, 0);
    var gC = P('corps');
    H.corps(K.filet(10.5, -54, -32, 1.8, .7).concat([[11, -30], [12, -28], [12, -14], [14, -12], [14, 12], [12, 14], [12, 22]], K.filet(13.2, 23, 40, 2, .8)),
      [[5.9, -54], [5.9, -9], [8.9, -9], [8.9, -4], [10.1, -4], [10.1, 4], [8.9, 4], [8.9, 9], [5.9, 9], [5.9, 40]], 'x', 'laiton', gC, [[-2.6, 2.6, H.sauf(270, H.al(2.6, 10.1))]], { seg: 40 });
    H.p(K.tour(K.clos([[2.6, 9.8], [5, 9.8], [5, 14.5]].concat(K.filet(5, 15, 19, 1, .4), [[2.6, 19]])), 'y', 24), 'laiton', gC);
    K.mobile(gC, []); H.anc(gC, 0, -14, 0);
    var gS = P('sieges'); [1, -1].forEach(function (s) { H.p(K.tour(K.clos([[6, 6.5], [8, 3.9], [8.6, 3.9], [8.6, 8.6], [6, 8.6]]), 'x', 28), 'ptfe', gS).scale.x = s; });
    K.mobile(gS, [[.5, .95, 0, 0, 120]]); H.anc(gS, 7, -8, 0);
    var gB = P('bille'), bI = new T.Group(); gB.add(bI);
    for (i = 0; i <= 14; i++) { var f = -f0 + 2 * f0 * i / 14; arc.push([9 * Math.cos(f), 9 * Math.sin(f)]); }
    H.e(K.tour(K.clos(arc), 'x', 36), 'billeCh', bI, { ar: false });
    K.mobile(gB, [[.5, .95, 0, 0, 180]]); H.anc(gB, 0, 0, 0);
    var gT = P('tige'), sI = new T.Group(); gT.add(sI);
    H.e(new T.BoxGeometry(5.6, 2.2, 2), 'laiton', sI, { pos: [0, 8.6, 0] });
    H.e(K.tour([[0, 9.7], [2.3, 9.7], [2.3, 24], [0, 24]], 'y', 14), 'laiton', sI, { ar: false });
    H.e(H.bois(-3, 24.2, 18, 27.2, 1.4, 8, .6), 'rougeV', sI, { ar: false });
    H.p(H.hexa(K.clos([[2.6, 19.3], [6.5, 19.3], [6.5, 23], [2.6, 23]]), 'y'), 'laiton', gT, { ar: 20 });
    K.mobile(gT, [[.5, .95, 0, 60, 0]]); H.anc(gT, 18, 27, 0);
    var gH = P('boyau');
    H.p(K.tour(K.clos([[13.5, 24], [17.5, 24], [17.5, 43], [6, 43], [6, 40.6], [13.5, 40.6]]), 'x', 28), 'laiton', gH);
    H.p(K.tour(K.clos([[4.8, 43.3], [6, 43.3], [7, 50], [6, 52], [6, 58], [4.8, 58]]), 'x', 20), 'laiton', gH);
    var hb = H.tuyau(gH, [[58.3, 0, 0], [95, 0, 0], [120, -40, 0], [125, YS + 40, 0]], 9, 6, 'boyau', 30);
    K.mobile(gH, [[.5, .95, 60, 0, 0]]); H.anc(gH, 122, -150, 0);
    var gBc = P('bouchon');
    H.e(K.tour([[0, -5], [16, -5], [16.5, -4], [16.5, 4], [13.5, 5], [0, 5]], 'y', 24), 'laiton', gBc, { pos: [32, -44, 0] });
    H.e(K.tube([[14, -13, 0], [18, -22, 0], [25, -31, 0], [31, -38, 0]], .9, 12, 5), 'laiton', gBc, { ar: false });
    K.mobile(gBc, [[.5, .95, 0, -30, 0]]); H.anc(gBc, 48, -44, 0);
    var gF = P('plancher'), ff = H.rr(-120, -120, 220, 120, 2); ff.holes.push(H.rond(125, 0, 40.3));
    H.p(A.plaque(ff, 60, YS - 60), 'beton', gF, { ar: 30 });
    var av = A.dans(gF, 125, 0);
    H.p(K.tour(K.clos([[22, YS - 140], [26, YS - 140], [26, YS - 30], [40, YS - 15], [40, YS - .4], [36, YS - .4], [36, YS - 14], [22, YS - 26]]), 'y', 36), 'abs', av);
    var gr = new T.Shape(); gr.absarc(0, 0, 35.7, 0, 2 * PI, false);
    for (i = -2; i <= 2; i++) { var hl = Math.sqrt(31 * 31 - Math.pow(Math.abs(i) * 12 + 4, 2)); gr.holes.push(H.rr(i * 12 - 3, -hl, i * 12 + 3, hl, 2.5, true)); }
    H.p(A.plaque(gr, 3, YS - 3.6), 'inox', av, { ar: 30 });
    K.mobile(gF, []); H.anc(gF, 160, YS, 0);
    H.cadre('tout', [-90, YS - 70, -80, 150, 75, 80]); H.cadre('valve', [-62, -50, -25, 62, 32, 25]);
    return K.fin({ k: k, YS: YS, bille: bI, tige: sI, courbe: hb.userData.courbe });
  }

  // ===== VALVE : troisvoies =====
  /* Robinet à boisseau sphérique à trois voies 1/2 po : corps de laiton d'axe Z (la tige vient vers toi), trois orifices dans le plan de
     coupe : A en bas (commun), B à gauche, C à droite. Deux billes ENTIÈRES (perçage en L ou en T), poignée à flèches qui suit le passage. */
  function troisvoies(E) {
    var k = .5, H = plomb(E, 100 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, R = 13, RP = 6.5, RH = R * Math.cos(Math.asin(RP / R)), i;
    var gC = P('corps'), aB = H.al(7.3, 13.6);
    H.corps([[0, -20], [13.6, -20], [17.6, -16], [17.6, 12], [12, 15], [7, 16], [7, 30]],
      [[0, -16.7], [13.6, -16.7], [13.6, 13.4], [3.3, 13.4], [3.3, 30]], 'z', 'laiton', gC,
      [[-7.3, 7.3, [[aB, 90 - aB], [90 + aB, 270 - aB], [270 + aB, 360 - aB]]]], { seg: 48 });
    var xb = bout12(H, K, gC, 'laiton', 13.9, 1); bout12(H, K, gC, 'laiton', 13.9, -1); bout12(H, K, tourne(T, gC, -PI / 2), 'laiton', 13.9, 1);
    var gMq = new T.Group(); gC.add(gMq);
    [['A', 17, -45], ['B', -45, 17], ['C', 45, 17]].forEach(function (c) { H.marque(gMq, c[0], c[1], c[2], .5, 7, 7, '#1e2a44'); });
    K.mobile(gC, []); H.anc(gC, 17.6, -12, 0);
    /* billes : sphère percée (triangles retirés aux orifices) + parois du passage (coude ou té), entières */
    var mB = H.mat({ color: H.C(0xaab3bd), roughness: .24, metalness: 1, side: T.DoubleSide }, false);
    function filtrer(geo, garder) {
      var g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, o = [], j, c = new T.Vector3(), a = new T.Vector3(), b = new T.Vector3(), d = new T.Vector3();
      for (j = 0; j < p.count; j += 3) { a.fromBufferAttribute(p, j); b.fromBufferAttribute(p, j + 1); d.fromBufferAttribute(p, j + 2); c.copy(a).add(b).add(d).multiplyScalar(1 / 3); if (garder(c)) o.push(a.x, a.y, a.z, b.x, b.y, b.z, d.x, d.y, d.z); }
      var r = new T.BufferGeometry(); r.setAttribute('position', new T.Float32BufferAttribute(o, 3)); r.computeVertexNormals(); return r;
    }
    function sphere(axes) { var ca = Math.cos(Math.asin(RP / R)); return filtrer(new T.SphereGeometry(R, 48, 32), function (c) { var n = c.clone().normalize(); return axes.every(function (ax) { return n.dot(ax) < ca; }); }); }
    var gB = P('bille'), bI = new T.Group(), bL = new T.Group(), bT = new T.Group(); gB.add(bI); bI.add(bL); bI.add(bT);
    var X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0);
    H.M(sphere([X.clone().negate(), Y.clone().negate()]), mB, bL, null, false, false);
    var coude = new T.Curve(); coude.getPoint = function (t, o) { var th = PI / 2 * (1 - t); return (o || new T.Vector3()).set(-RH + RH * Math.cos(th), -RH + RH * Math.sin(th), 0); };
    H.M(new T.TubeGeometry(coude, 24, RP, 24, false), mB, bL, null, false, false);
    H.M(sphere([X.clone().negate(), X, Y.clone().negate()]), mB, bT, null, false, false);
    var cx = new T.CylinderGeometry(RP, RP, 2 * RH, 32, 16, true); cx.rotateZ(PI / 2);
    H.M(filtrer(cx, function (c) { return !(c.y < 0 && c.x * c.x + c.z * c.z < RP * RP * .98); }), mB, bT, null, false, false);
    var cy = new T.CylinderGeometry(RP, RP, RH, 32, 10, true); cy.translate(0, -RH / 2, 0);
    H.M(filtrer(cy, function (c) { return c.y * c.y + c.z * c.z > RP * RP * .98; }), mB, bT, null, false, false);
    K.mobile(gB, [[.5, .95, 0, 0, 90]]); H.anc(gB, 0, 9, 0);
    /* tige et poignée à flèches (cachées en coupe : elles sont devant le plan) */
    var gT = P('poignee'), hI = new T.Group(), hL = new T.Group(), hT = new T.Group(); gT.add(hI); hI.add(hL); hI.add(hT); K.amovibles.push(gT);
    H.e(K.cyl(3, 24, 'z', 14), 'laiton', hI, { pos: [0, 0, 22.5], ar: false });
    H.e(K.cyl(7, 3, 'z', 24), 'jauneV', hI, { pos: [0, 0, 36], ar: false });
    function fleche(par, ang) {
      var s = new T.Shape(); s.moveTo(5, -3); s.lineTo(22, -3); s.lineTo(22, -7); s.lineTo(32, 0); s.lineTo(22, 7); s.lineTo(22, 3); s.lineTo(5, 3); s.closePath();
      var g = new T.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false }); g.translate(0, 0, 34.5); g.rotateZ(ang); H.e(g, 'jauneV', par, { ar: 30 });
    }
    fleche(hL, PI); fleche(hL, -PI / 2); fleche(hT, PI); fleche(hT, 0); fleche(hT, -PI / 2);
    H.p(H.hexa(K.clos([[3.3, 30.3], [6.5, 30.3], [6.5, 33], [3.3, 33]]), 'z'), 'laiton', gT, { ar: 20 });
    K.mobile(gT, [[.5, .95, 0, 0, 60]]); H.anc(gT, -32, 0, 36);
    [['tuyauB', 0, -1], ['tuyauC', 0, 1], ['tuyauA', -PI / 2, 1]].forEach(function (c) {
      var g = P(c[0]), q = tourne(T, g, c[1]); A.tube(q, c[2] > 0 ? xb + .3 : -90, c[2] > 0 ? 90 : -xb - .3, 7.94, 6.9);
      K.mobile(g, [[.5, .95, c[1] ? 0 : c[2] * 30, c[1] ? -30 : 0, 0]]);
      if (c[1]) H.anc(g, 7.9, -70, 0); else H.anc(g, c[2] * 70, 7.9, 0);
    });
    H.cadre('tout', [-92, -92, -25, 92, 40, 40]); H.cadre('coeur', [-32, -32, -20, 32, 32, 20]);
    return K.fin({ k: k, RP: RP, RH: RH, bille: bI, billeL: bL, billeT: bT, poignee: hI, poigneeL: hL, poigneeT: hT });
  }

  // ===== VALVE : douche =====
  /* Valve de douche à pression équilibrée 1/2 po, encastrée derrière un mur fini (le mur est devant : il disparaît en coupe ; les montants
     de bois, eux, sont coupés). Corps d'axe Z ; eau chaude à gauche, eau froide à droite (un peu sous le centre), pommeau en haut, bec en
     bas. Cartouche : chemise horizontale percée de fenêtres et tiroir d'équilibrage ; disque de mélange ; butée de température ; levier. */
  function douche(E) {
    var k = .3, H = plomb(E, 180 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, HS = -8, RC = 20, i;
    var a = H.al(7.3, RC), d1 = Math.acos(-(HS - 7.3) / RC) * 180 / PI, d2 = Math.acos(-(HS + 7.3) / RC) * 180 / PI;
    var gC = P('corps');
    H.corps([[0, -22], [RC, -22], [RC + 4, -18], [RC + 4, 16], [RC + 2, 18]].concat(K.filet(RC + 2, 18.5, 26, 1.5, .6)), [[0, -18.5], [RC, -18.5], [RC, 26]], 'z', 'laiton', gC,
      [[-7.3, 7.3, [[a, d1], [d2, 180 - a], [180 + a, 360 - d2], [360 - d1, 360 - a]]]], { seg: 48 });
    var xh = bout12(H, K, A.dans(gC, 0, HS), 'laiton', 18.6, 1); bout12(H, K, A.dans(gC, 0, HS), 'laiton', 18.6, -1);
    var xv = bout12(H, K, tourne(T, gC, PI / 2), 'laiton', 20.3, 1); bout12(H, K, tourne(T, gC, -PI / 2), 'laiton', 20.3, 1);
    K.mobile(gC, []); H.anc(gC, -RC - 4, 12, 0);
    var gK = P('cartouche'), ck = A.dans(gK, 0, HS);
    H.corps([[7.5, -18], [7.5, 18]], [[6, -18], [6, 18]], 'x', 'plastGris', ck, [[-8, -4, [[120, 240], [300, 420]]], [4, 8, [[120, 240], [300, 420]]]], { seg: 32 });
    H.p(K.tour(K.clos([[3.3, 12.5], [19.7, 12.5], [19.7, 25.7], [3.3, 25.7]]), 'z', 44), 'plastBlanc', gK);
    K.mobile(gK, [[.5, .95, 0, 0, 120]]); H.anc(gK, -18, HS + 7.5, 0);
    var gTi = P('tiroir'), sI = new T.Group(); A.dans(gTi, 0, HS).add(sI);
    /* tiroir creux : l'eau entre par chaque bout, sort par ses fenêtres ; une cloison au centre sépare le chaud du froid. En glissant vers le
       côté où la pression baisse, il décale ses fenêtres par rapport à celles de la chemise : le côté fort est étranglé. */
    H.corps([[5.7, -14], [5.7, 14]], [[4.5, -14], [4.5, 14]], 'x', 'inox', sI, [[-7, -3, [[120, 240], [300, 420]]], [3, 7, [[120, 240], [300, 420]]]], { seg: 28 });
    H.p(K.cyl(4.2, 2.4, 'x', 20), 'inox', sI);
    K.mobile(gTi, [[.5, .95, 0, -60, 60]]); H.anc(gTi, 10, HS - 5.7, 0);
    var gD = P('disque'), dI = new T.Group(); gD.add(dI);
    var fd = new T.Shape(); fd.absarc(0, 0, 19, 0, 2 * PI, false); fd.holes.push(H.rond(0, 0, 3.4)); var p2 = new T.Path(); p2.absarc(0, 0, 15, .3, 1.4, false); p2.absarc(0, 0, 9, 1.4, .3, true); fd.holes.push(p2);
    var gdk = new T.ExtrudeGeometry(fd, { depth: 3, bevelEnabled: false, curveSegments: 24 }); gdk.translate(0, 0, 9.2); H.p(gdk, 'plastGris', dI, { ar: 30 });
    K.mobile(gD, [[.5, .95, 0, 0, 100]]); H.anc(gD, -19, 10, 10);
    var gBu = P('butee'); H.p(K.tour(K.clos([[4, 29.3], [12, 29.3], [12, 31.3], [4, 31.3]]), 'z', 32), 'rougeV', gBu); H.p(new T.BoxGeometry(4, 6, 2), 'rougeV', gBu, { pos: [0, 14.5, 30.3] });
    K.mobile(gBu, [[.5, .95, 0, 0, 150]]); H.anc(gBu, 12, 12, 30);
    var gN = P('ecrou'); H.p(K.tour(K.clos([[22.3, 18], [26, 18], [26, 29], [15, 29], [15, 26.3], [22.3, 26.3]]), 'z', 44), 'laiton', gN);
    K.mobile(gN, [[.5, .95, 0, 0, 180]]); H.anc(gN, 26, -20, 24);
    var gL = P('levier'), hI = new T.Group(); gL.add(hI); K.amovibles.push(gL);
    H.e(K.cyl(3, 48, 'z', 14), 'laiton', hI, { pos: [0, 0, 36], ar: false });
    H.e(K.tour([[0, 57], [10, 57], [11, 59], [11, 64], [8, 66], [0, 66]], 'z', 32), 'chromeL', hI);
    H.e(A.plat([[6, 0], [40, 2], [72, 7]], 7, 7, 1), 'chromeL', hI, { pos: [0, 0, 62], ar: false });
    K.mobile(gL, [[.5, .95, 0, 0, 200]]); H.anc(gL, 60, 6, 62);
    /* mur fini (devant), rosace, montants et traverse de bois (coupés) */
    var gM = P('mur'), fm = H.rr(-170, -175, 170, 175, 2), fm2 = H.rr(-170, -175, 170, 175, 2); fm.holes.push(H.rond(0, 0, 32)); fm2.holes.push(H.rond(0, 0, 32));
    var gm1 = new T.ExtrudeGeometry(fm, { depth: 12, bevelEnabled: false, curveSegments: 24 }); gm1.translate(0, 0, 30); H.p(gm1, 'gypse', gM, { ar: 30 });
    var gm2 = new T.ExtrudeGeometry(fm2, { depth: 5.7, bevelEnabled: false, curveSegments: 24 }); gm2.translate(0, 0, 42.3); H.p(gm2, 'plastBlanc', gM, { ar: 30 });
    K.mobile(gM, [[.04, .5, -400, 0, 0]]); H.anc(gM, -120, 120, 48);
    var gR = P('rosace'); H.p(K.tour(K.clos([[4, 48.3], [62, 48.3], [62, 49.5], [30, 52.5], [4, 52.5]]), 'z', 48), 'chromeL', gR);
    K.mobile(gR, [[.5, .95, 0, 0, 230]]); H.anc(gR, 60, -20, 50);
    var gW = P('charpente');
    [-1, 1].forEach(function (s) { H.p(new T.BoxGeometry(38, 350, 88.4), 'bois', gW, { pos: [s * 169, 0, -14.5], ar: 30 }); });
    H.p(new T.BoxGeometry(300.6, 38, 38), 'bois', gW, { pos: [0, -60, -41.3], ar: 30 });
    K.mobile(gW, []); H.anc(gW, -169, -130, 0);
    [['chaud', HS, -1, 'x'], ['froid', HS, 1, 'x'], ['pommeau', 0, 1, 'y'], ['bec', 0, -1, 'y']].forEach(function (c) {
      var g = P(c[0]), q = c[3] === 'x' ? A.dans(g, 0, c[1]) : tourne(T, g, c[2] > 0 ? PI / 2 : -PI / 2), x0 = c[3] === 'x' ? xh : xv;
      if (c[3] === 'x') A.tube(q, c[2] > 0 ? x0 + .3 : -149, c[2] > 0 ? 149 : -x0 - .3, 7.94, 6.9); else A.tube(q, x0 + .3, 170, 7.94, 6.9);
      K.mobile(g, [[.5, .95, c[3] === 'x' ? c[2] * 40 : 0, c[3] === 'y' ? c[2] * 40 : 0, 0]]);
      if (c[3] === 'x') H.anc(g, c[2] * 110, c[1] - 8, 0); else H.anc(g, 8, c[2] * 130, 0);
    });
    H.cadre('tout', [-190, -178, -60, 190, 178, 70]); H.cadre('coeur', [-42, -42, -25, 42, 42, 25]); H.cadre('mur', [-110, -110, -30, 110, 110, 70]);
    return K.fin({ k: k, HS: HS, tiroir: sI, disque: dI, levier: hI });
  }

  // ===== VALVE : cartouche =====
  /* Cartouche de robinet, deux sortes dans le même corps de robinet (une seule visible) : cartouche à disques de céramique quart de tour
     (disque fixe et disque tournant, chacun percé de deux fenêtres) et ancienne tige à compression (rondelle sur le siège). Corps chromé :
     entrée par le bas, sortie vers le bec à droite. */
  function cartouche(E) {
    var k = .8, H = plomb(E, 118 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, CE = [], RO = [], i;
    function Pc(id) { var g = P(id); CE.push(g); return g; }
    function Pr(id) { var g = P(id); RO.push(g); return g; }
    var gC = P('corps');
    H.corps(K.filet(10.5, -44, -16, 1.6, .6).concat([[10.5, -14], [14, -12], [14, 13], [12.5, 14]], K.filet(12.5, 14.5, 22, 1.2, .5)),
      [[5.5, -44], [5.5, -10], [11, -10], [11, 22]], 'y', 'chromeL', gC, [[-2.3, 10.3, H.sauf(90, H.al(6.3, 11))]], { seg: 40 });
    K.mobile(gC, []); H.anc(gC, -14, 0, 0);
    var gB = P('bec'), tb = H.tuyau(gB, [[11.3, 4, 0], [70, 4, 0], [88, -4, 0], [95, -22, 0]], 6, 4.8, 'chromeL', 14); K.mobile(gB, [[.5, .95, 40, 0, 0]]); H.anc(gB, 60, 10, 0);
    var gA = P('alimentation'); H.p(K.tour(K.clos([[4, -110], [5.2, -110], [5.2, -30], [4, -30]]), 'y', 20), 'cuivre', gA); K.mobile(gA, [[.5, .95, 0, -40, 0]]); H.anc(gA, 5.2, -90, 0);
    /* ---------- disques de céramique ---------- */
    var gH = Pc('c_cartouche');
    H.corps([[10.7, -9.7], [10.7, 24], [6, 24], [6, 32]], [[8, -9.7], [8, 22], [3.3, 22], [3.3, 32]], 'y', 'plastGris', gH, [[0, 8, [[30, 60], [120, 150], [210, 240], [300, 330]]]], { seg: 36 });
    H.p(K.tour(K.clos([[5.8, -9.7], [7.7, -9.7], [7.7, -8], [5.8, -8]]), 'y', 24), 'caout', gH, { ar: false });
    K.mobile(gH, [[.5, .95, 0, 60, 0]]); H.anc(gH, 10.7, 18, 0);
    function disque(y0) {
      var s = new T.Shape(); s.absarc(0, 0, 7.7, 0, 2 * PI, false);
      [0, PI].forEach(function (c) { var p = new T.Path(), q = PI / 6; p.absarc(0, 0, 6.8, c - q, c + q, false); p.absarc(0, 0, 2.5, c + q, c - q, true); p.closePath(); s.holes.push(p); });
      var g = new T.ExtrudeGeometry(s, { depth: 3, bevelEnabled: false, curveSegments: 24 }); g.rotateX(-PI / 2); g.translate(0, y0, 0); return g;
    }
    var gDf = Pc('c_fixe'); H.e(disque(-7.7), 'plastBlanc', gDf, { ar: 30 }); K.mobile(gDf, [[.5, .95, 0, 0, 60]]); H.anc(gDf, -7.7, -6, 0);
    var gDm = Pc('c_mobile'), dI = new T.Group(); gDm.add(dI); H.e(disque(-4.4), 'plastBlanc', dI, { ar: 30 });
    H.e(K.tour([[0, -1.1], [7, -1.1], [7, 1.5], [3, 2.5], [3, 36], [0, 36]], 'y', 24), 'laiton', dI, { ar: false });
    H.e(K.tour([[0, 32.5], [12, 32.5], [13, 34], [13, 40], [10, 43], [0, 43.5]], 'y', 32), 'chromeL', dI);
    H.e(new T.SphereGeometry(1.6, 10, 8), 'rougeV', dI, { pos: [0, 43.5, 7], ar: false });
    K.mobile(gDm, [[.5, .95, 0, 50, 90]]); H.anc(gDm, 7.7, -3, 0);
    var gNc = Pc('c_ecrou'); H.p(K.tour(K.clos([[12.8, 14], [16, 14], [16, 26], [6.3, 26], [6.3, 24.3], [12.8, 24.3]]), 'y', 36), 'chromeL', gNc);
    K.mobile(gNc, [[.5, .95, 0, 80, 0]]); H.anc(gNc, 16, 20, 0);
    /* ---------- tige à compression (rondelle) ---------- */
    var gBo = Pr('r_chapeau'); H.p(K.tour(K.clos([[12.8, 14], [16, 14], [16, 25], [8, 27], [8, 31], [3.3, 31], [3.3, 28], [6, 28], [6, 24], [12.8, 24]]), 'y', 36), 'chromeL', gBo);
    H.p(H.hexa(K.clos([[3.3, 31.3], [7, 31.3], [7, 35], [3.3, 35]]), 'y'), 'chromeL', gBo, { ar: 20 });
    K.mobile(gBo, [[.5, .95, 0, 80, 0]]); H.anc(gBo, 16, 20, 0);
    var gTr = Pr('r_tige'), rI = new T.Group(); gTr.add(rI);
    H.e(K.cyl(8, 2.2, 'y', 24), 'caout', rI, { pos: [0, -8.6, 0], ar: false });
    H.e(K.tour([[0, -7.5], [8.5, -7.5], [8.5, -5], [3, -4], [3, 40], [0, 40]], 'y', 24), 'laiton', rI, { ar: false });
    H.e(K.tour([[0, 13]].concat(K.filet(5.7, 13.5, 23, 1.2, .5), [[0, 23]]), 'y', 16), 'laiton', rI, { ar: false });
    H.e(K.tour([[0, 37], [12, 37], [13, 38.5], [13, 44.5], [10, 47.5], [0, 48]], 'y', 32), 'chromeL', rI);
    K.mobile(gTr, [[.5, .95, 0, 60, 0]]); H.anc(gTr, -8, -8.6, 0);
    H.cadre('tout', [-20, -112, -20, 100, 52, 20]); H.cadre('coeur', [-18, -14, -14, 24, 48, 14]);
    return K.fin({ k: k, ce: CE, ro: RO, disque: dI, tigeR: rI, courbe: tb.userData.courbe });
  }

  // ===== VALVE : chasse =====
  /* Robinet de chasse à membrane (toilette commerciale ou urinoir), chromé : entrée à gauche (avec robinet d'arrêt intégré), chambre annulaire,
     membrane posée sur le haut du fût de sortie, plaque centrale avec soupape de relâche et petit orifice de dérivation ; poignée sur le
     côté du fût qui pousse la tige de la soupape ; brise-vide sur la sortie. */
  function chasse(E) {
    var k = .45, H = plomb(E, 210 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P;
    var gC = P('corps');
    H.corps([[22, -12], [22, 10], [25, 12], [25, 22]], [[12.8, -12], [12.8, -8], [18, -8], [18, 14], [21.6, 14], [21.6, 22]], 'y', 'chromeL', gC, [[-7.3, 7.3, H.sauf(270, H.al(7.3, 18))]], { seg: 44 });
    H.p(K.tour(K.clos([[7.3, -32], [11, -32], [11, -19], [7.3, -19]]), 'x', 24), 'chromeL', gC);
    K.mobile(gC, []); H.anc(gC, -22, -8, 0);
    var gBa = P('fut'); H.corps([[12.5, -76], [12.5, 14]], [[11, -76], [11, 14]], 'y', 'chromeL', gBa, [[-29, -21, H.sauf(90, H.al(4.3, 11))]], { seg: 36 });
    K.mobile(gBa, [[.5, .95, 0, -40, 0]]); H.anc(gBa, -12.5, -45, 0);
    var gMe = P('membrane'), memb = H.membrane(gMe, 9, 15, 21.2, 1.6, 14.3); K.mobile(gMe, [[.5, .95, 0, 46, 0]]); H.anc(gMe, -19, 15, 0);
    var gPl = P('plaque'), pI = new T.Group(); gPl.add(pI);
    H.e(K.tour(K.clos([[3, 15.9], [9, 15.9], [9, 17.4], [3, 17.4]]), 'y', 24), 'laiton', pI);
    H.e(K.tour(K.clos([[.5, 13.9], [1, 13.9], [1, 17.6], [.5, 17.6]]), 'y', 8), 'laiton', pI, { pos: [-6, 0, 0], ar: false });
    var rI = new T.Group(); rI.position.y = 17.7; pI.add(rI);
    H.e(K.cyl(4, 1, 'y', 20), 'caout', rI, { pos: [0, .5, 0], ar: false }); H.e(K.cyl(4.5, .8, 'y', 20), 'laiton', rI, { pos: [0, 1.4, 0], ar: false });
    H.e(K.cyl(1.2, 44.7, 'y', 8), 'inox', rI, { pos: [0, -22.35, 0], ar: false });
    K.mobile(gPl, [[.5, .95, 0, 70, 0]]); H.anc(gPl, 9, 17, 0);
    var gCo = P('couvercle'); H.p(K.tour(K.clos([[14.7, 16.2], [21.3, 16.2]].concat(K.filet(21.3, 16.7, 22, 1.5, .6), [[25, 22.3], [25, 26], [20, 32], [0, 33], [0, 29.7], [14.7, 25]])), 'y', 44), 'chromeL', gCo);
    K.mobile(gCo, [[.5, .95, 0, 100, 0]]); H.anc(gCo, 25, 25, 0);
    var gP = P('poignee'), plI = new T.Group(), lvI = new T.Group(); gP.add(plI); lvI.position.set(36, -25, 0); gP.add(lvI);
    H.p(K.tour(K.clos([[4.3, 11.3], [8, 11.3], [8, 30], [4.3, 30]]), 'x', 20), 'chromeL', gP, { pos: [0, -25, 0] });
    H.p(H.hexa(K.clos([[8.3, 24], [11, 24], [11, 32], [4.3, 32], [4.3, 30.3], [8.3, 30.3]]), 'x'), 'chromeL', gP, { pos: [0, -25, 0], ar: 20 });
    H.e(K.cyl(3.6, 30, 'x', 14), 'inox', plI, { pos: [20, -25, 0], ar: false }); H.e(K.cyl(3.8, 2, 'x', 14), 'caout', plI, { pos: [6, -25, 0], ar: false });
    H.e(A.plat([[0, 0], [14, -1], [48, -14]], 6, 8, 1), 'chromeL', lvI, { ar: false });
    K.mobile(gP, [[.5, .95, 60, 0, 0]]); H.anc(gP, 75, -38, 0);
    var gV = P('brisevide');
    H.corps([[15, -104], [15, -70.3]], [[11, -104], [11, -80], [12.8, -79], [12.8, -70.3]], 'y', 'chromeL', gV, [[-94, -86, [[20, 70], [110, 160], [200, 250], [290, 340]]]], { seg: 36 });
    H.p(K.tour(K.clos([[9.4, -100], [10.7, -100], [10.7, -82], [9.4, -82]]), 'y', 28), 'caout', gV, { ar: false });
    K.mobile(gV, [[.5, .95, 0, -60, 0]]); H.anc(gV, 15, -90, 0);
    var gS = P('sortie'); H.p(K.tour(K.clos([[11, -200], [12.7, -200], [12.7, -104.3], [11, -104.3]]), 'y', 32), 'chromeL', gS); K.mobile(gS, [[.5, .95, 0, -90, 0]]); H.anc(gS, 12.7, -170, 0);
    var gI = P('arret');
    H.p(K.tour(K.clos([[5.6, -100], [7, -100], [7, -19.7], [5.6, -19.7]]), 'x', 20), 'chromeL', gI);
    H.p(K.tour(K.clos([[7.3, -82], [12, -82], [12, -58], [7.3, -58]]), 'x', 28), 'chromeL', gI);
    H.p(K.tour(K.clos([[3.3, 11.6], [6, 11.6], [6, 22], [3.3, 22]]), 'y', 20), 'chromeL', gI, { pos: [-70, 0, 0] });
    H.e(K.tour([[0, 14], [3, 14], [3, 24], [0, 24]], 'y', 12), 'laiton', gI, { pos: [-70, 0, 0], ar: false });
    H.e(K.tour([[0, 22.3], [8, 22.3], [8, 28], [6, 30], [0, 30]], 'y', 24), 'chromeL', gI, { pos: [-70, 0, 0] });
    K.mobile(gI, [[.5, .95, -50, 0, 0]]); H.anc(gI, -70, 30, 0);
    H.cadre('tout', [-102, -202, -30, 92, 36, 30]); H.cadre('coeur', [-32, -36, -26, 52, 36, 26]);
    return K.fin({ k: k, memb: memb, plaque: pI, releve: rI, piston: plI, levier: lvI });
  }

  // ===== VALVE : valvegaz =====
  /* Valve à gaz combinée d'un appareil au gaz (modèle générique, aucune marque) : corps d'aluminium en trois chambres le long du passage.
     1) robinet à boisseau commandé par le bouton ARRÊT / VEILLEUSE / MARCHE ; 2) électrovanne principale 24 V (clapet levé par un plongeur) ;
     3) régulateur de pression (membrane, ressort, vis sous capuchon, clapet sous le siège). Prise de pression d'entrée et prise de sortie,
     sortie de veilleuse, raccord du thermocouple, sortie vers l'injecteur du brûleur (juste suggéré). */
  function valvegaz(E) {
    var k = .3, H = plomb(E, 90 * k, k), K = H.K, T = K.T, PI = K.PI, A = robinetterie(H), P = A.P, X1 = -40, X3 = 40, i;
    function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function fS(x) { return (x < 0 ? 10 : -10) * sm((Math.abs(x) - 5.6) / 4); }
    function dessus(x) { return fS(x - 1.1) + 1.6; }
    function dessous(x) { return fS(x + 1.1) - 1.6; }
    function siege(g) { H.p(K.tour(K.clos([[4.5, -2], [6, -2], [6, 1.2], [7, 1.2], [7, 2.6], [4.5, 2.6]]), 'y', 28), 'laiton', g); }
    var gC = P('corps'), c1 = A.dans(gC, X1, 0), c2 = A.dans(gC, 0, 0), c3 = A.dans(gC, X3, 0);
    A.cuve(c1, 'alu', 9.6, 13.5, -15, 16, 6);
    var Rf2 = A.cuve(c2, 'alu', 12, 15, -18, 12, 6.2); H.p(A.dalle(5.8, 12.6, dessus, dessous, 8, 48), 'alu', c2, { ar: false });
    A.cuve(c3, 'alu', 12, 15, -18, 12, 6.2); H.p(A.dalle(5.8, 12.6, dessus, dessous, 8, 48), 'alu', c3, { ar: false });
    H.p(H.hexa(K.clos([[6, 9.9], [13.5, 9.9], [13.5, 31], [10.95, 31], [10.95, 17], [6, 17]]), 'x'), 'alu', c1, { ar: 20 }).scale.x = -1;
    var aT = H.al(1.5, 6.2), aV = H.al(2, 6.2);
    H.corps([[9.5, -28], [9.5, -13.7]], [[6.2, -28], [6.2, -13.7]], 'x', 'alu', gC, [[-22, -18, [[90 + aV, 270 - aT], [270 + aT, 450 - aV]]]], { seg: 32 });
    H.corps([[9.5, 13.7], [9.5, 27.8]], [[6.2, 13.7], [6.2, 27.8]], 'x', 'alu', gC, [], { seg: 32 });
    K.mobile(gC, []); H.anc(gC, 0, -22, 0);
    [[-20, 9.3], [60, 9.3]].forEach(function (c) {
      H.p(K.tour(K.clos([[1.5, c[1]], [3.6, c[1]], [3.6, c[1] + 7], [1.5, c[1] + 7]]), 'y', 14), 'alu', gC, { pos: [c[0], 0, 0] });
      H.e(H.hexa([[0, c[1] + 7.3], [3.4, c[1] + 7.3], [3.4, c[1] + 9.5], [0, c[1] + 9.5]], 'y'), 'laiton', gC, { pos: [c[0], 0, 0], ar: 20 });
    });
    /* 1) boisseau et bouton */
    function joue(s) {
      var f = new T.Shape(), a0 = Math.asin(4.2 / 8.9); f.absarc(0, 0, 8.9, s > 0 ? a0 : PI + a0, s > 0 ? PI - a0 : 2 * PI - a0, false); f.closePath();
      var g = new T.ExtrudeGeometry(f, { depth: 12, bevelEnabled: false, curveSegments: 16 }); g.rotateX(-PI / 2); g.translate(0, -6, 0); return g;
    }
    var gB = P('boisseau'), bI = new T.Group(); A.dans(gB, X1, 0).add(bI);
    H.p(joue(1), 'laiton', bI, { ar: false }); H.p(joue(-1), 'laiton', bI, { ar: false });
    H.p(K.tour(K.clos([[0, 6], [8.9, 6], [9.3, 14.5], [0, 14.5]]), 'y', 36), 'laiton', bI); H.p(K.tour(K.clos([[0, -14.6], [8.4, -14.6], [8.9, -6], [0, -6]]), 'y', 36), 'laiton', bI);
    H.e(K.cyl(3, 6, 'y', 12), 'laiton', bI, { pos: [0, 17.5, 0], ar: false });
    K.mobile(gB, [[.5, .95, 0, 0, 80]]); H.anc(gB, X1, -10, 0);
    var gK = P('bouton'), kI = new T.Group(); A.dans(gK, X1, 0).add(kI);
    H.e(K.tour([[0, 20.6], [15, 20.6], [16, 22], [16, 27], [14.5, 28], [0, 28]], 'y', 40), 'rougeV', kI);
    var tk = H.toile(256, 256, function (c) {
      c.fillStyle = '#b8322a'; c.fillRect(0, 0, 256, 256); c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = 'bold 26px ' + H.POLICE;
      [['MARCHE', 0], ['VEILLEUSE', -PI / 4], ['ARRÊT', -PI / 2]].forEach(function (m) { c.save(); c.translate(128, 128); c.rotate(m[1]); c.fillText(m[0], 0, -88); c.restore(); });
      c.beginPath(); c.moveTo(128, 30); c.lineTo(118, 50); c.lineTo(138, 50); c.closePath(); c.fill();
    });
    var fk = new T.Mesh(new T.CircleGeometry(14.4, 40), K.matiere(new T.MeshBasicMaterial({ map: tk, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), false));
    fk.rotation.x = -PI / 2; fk.rotation.z = PI / 2; fk.position.y = 28.05; fk.raycast = function () {}; kI.add(fk);
    H.e(new T.BoxGeometry(3, 2.4, 1.6), 'plastBlanc', gK, { pos: [X1 + 18.5, 25, 0] });
    K.mobile(gK, [[.5, .95, 0, 50, 0]]); H.anc(gK, X1 + 16, 25, 0);
    /* 2) électrovanne principale */
    var gCh = P('chapeau'); H.p(K.tour(K.clos([[7.3, 6.2], [Rf2 + .3, 6.2]].concat(K.filet(Rf2 + .3, 6.7, 12, 1.2, .5), [[17, 12.2], [17, 15], [4.9, 15], [4.9, 9], [7.3, 9]])), 'y', 40), 'alu', gCh);
    K.mobile(gCh, [[.5, .95, 0, 50, 0]]); H.anc(gCh, 17, 13, 0);
    var gEv = P('electrovanne'), dI = new T.Group(); gEv.add(dI);
    H.e(K.cyl(6.6, 1.2, 'y', 24), 'caout', dI, { pos: [0, 3.5, 0], ar: false }); H.e(K.tour([[0, 4.1], [7, 4.1], [7, 5.5], [3.6, 6.2], [3.6, 30], [0, 30]], 'y', 24), 'acier', dI);
    H.p(K.tour(K.clos([[3.9, 15.3], [4.6, 15.3], [4.6, 38], [0, 38], [0, 33], [3.9, 33]]), 'y', 20), 'inox', gEv);
    H.p(K.tour(K.clos([[4.9, 15.6], [14, 15.6], [14, 36], [4.9, 36], [4.9, 34], [12.2, 34], [12.2, 17.4], [4.9, 17.4]]), 'y', 36), 'noryl', gEv);
    H.p(K.tour(K.clos([[5.2, 17.7], [11.9, 17.7], [11.9, 33.7], [5.2, 33.7]]), 'y', 32), 'cuivre', gEv, { ar: false });
    var mFil = H.mat({ color: H.C(0x30343a), roughness: .5, emissive: new T.Color(0) }, false);
    [-1.4, 1.4].forEach(function (z) { H.M(K.tube([[14, 26, z], [22, 28, z], [30, 36, z], [34, 48, z]], 1.1, 24, 8), mFil, gEv, null, false, false); });
    K.mobile(gEv, [[.5, .95, 0, 90, 0]]); H.anc(gEv, -14, 30, 0);
    var gS2 = P('sieges'); siege(A.dans(gS2, 0, 0)); siege(A.dans(gS2, X3, 0)); K.mobile(gS2, [[.5, .95, 0, 0, 120]]); H.anc(gS2, 7, 2, 0);
    /* 3) régulateur */
    var gRg = P('regulateur'), rg = A.dans(gRg, X3, 0), rgI = new T.Group(); rg.add(rgI);
    var memb = H.membrane(rg, 6, 11, 17.6, 1.2, 12.3);
    H.e(K.cyl(6.6, 1.2, 'y', 24), 'caout', rgI, { pos: [0, -3.1, 0], ar: false }); H.e(K.tour([[0, -6.6], [7, -6.6], [7, -3.7], [1.2, -3.4], [1.2, 13.5], [0, 13.5]], 'y', 20), 'laiton', rgI);
    H.e(K.tour([[0, 13.8], [5.5, 13.8], [5.5, 15], [0, 15]], 'y', 20), 'laiton', rgI);
    H.p(K.tour(K.clos([[11.3, 13.8], [18, 13.8], [18, 16.6], [9, 23], [6.5, 28], [6.5, 40], [4.2, 40], [4.2, 26], [11.3, 17.4]]), 'y', 36), 'alu', rg);
    var rsR = new T.Group(); rsR.position.y = 15.2; rg.add(rsR); H.e(K.ressort(3.1, 16.5, 5, .5), 'inox', rsR, { ar: false });
    H.e(K.tour([[0, 32]].concat(K.filet(4, 32.4, 40, 1, .4), [[0, 40]]), 'y', 16), 'laiton', rg, { ar: false });
    H.e(K.tour([[0, 40.3], [6.8, 40.3], [6.8, 45], [5.5, 46], [0, 46]], 'y', 24), 'plastNoir', rg);
    K.mobile(gRg, [[.5, .95, 0, 60, 0]]); H.anc(gRg, X3 + 18, 11, 0);
    /* veilleuse, thermocouple, sorties */
    var gV = P('veilleuse');
    H.p(K.tour(K.clos([[1.4, -13], [3.4, -13], [3.4, -9.3], [1.4, -9.3]]), 'y', 14), 'alu', gV, { pos: [-20, 0, 0] });
    var tv = H.tuyau(gV, [[-20, -13.3, 0], [-20, -40, 0], [-4, -58, 0], [150, -58, 0], [160, -48, 0]], 2, 1.2, 'alu', 10);
    H.e(K.tour(K.clos([[2.3, -46], [5, -46], [5, -36], [2.3, -36]]), 'y', 16), 'inox', gV, { pos: [160, 0, 0] });
    K.mobile(gV, [[.5, .95, 0, -30, 0]]); H.anc(gV, 60, -58, 0);
    var gTc = P('thermocouple');
    H.e(H.hexa([[0, -27], [4.5, -27], [4.5, -19.3], [0, -19.3]], 'y'), 'laiton', gTc, { pos: [X1, 0, 0], ar: 20 });
    H.e(K.tube([[X1, -27, 0], [X1, -50, -4], [-10, -66, -4], [150, -66, -4], [170, -50, -4]], 1.6, 40, 6), 'cuivre', gTc, { ar: false });
    K.mobile(gTc, [[.5, .95, 0, -60, 0]]); H.anc(gTc, 100, -66, 0);
    var gO = P('sortie');
    H.corps([[9.5, 52.3], [9.5, 66]], [[6.2, 52.3], [6.2, 66]], 'x', 'alu', gO, [[58.4, 61.6, H.sauf(270, aT)]], { seg: 32 });
    var to = H.tuyau(gO, [[66.3, 0, 0], [100, 0, 0], [112, -12, 0], [112, -62, 0], [120, -70, 0], [130, -70, 0]], 6.4, 5, 'alu', 10);
    H.p(H.hexa(K.clos([[1, 130], [6, 130], [6, 138], [1, 138]]), 'x'), 'laiton', gO, { pos: [0, -70, 0], ar: 20 });
    H.p(K.tour(K.clos([[11, 140], [12.6, 140], [16, 150], [16, 240], [14.4, 240], [14.4, 152], [11, 144]]), 'x', 32), 'acier', gO, { pos: [0, -70, 0] });
    K.mobile(gO, [[.5, .95, 40, 0, 0]]); H.anc(gO, 200, -54, 0);
    var gE = P('entree'); A.tube(A.dans(gE, X1, 0), -120, -17.3, 10.65, 7.9, 'acierN'); K.mobile(gE, [[.5, .95, -40, 0, 0]]); H.anc(gE, -140, -10.6, 0);
    H.cadre('tout', [-165, -80, -40, 245, 50, 40]); H.cadre('corps', [-75, -30, -30, 75, 52, 30]);
    return K.fin({ k: k, X1: X1, X3: X3, boisseau: bI, bouton: kI, clapet: dI, fil: mFil, membR: memb, regulateur: rgI, ressortR: rsR, dalle: A.dalle, dessus: dessus, dessous: dessous, courbeV: tv.userData.courbe, courbeO: to.userData.courbe });
  }

/*__LOT4__*/



  var FABRIQUES = { bille: bille, vanne: vanne, soupape: soupape, equerre: equerre, clapet: clapet, papillon: papillon, bonhomme: bonhomme, opercule: opercule, prise: prise, bornefontaine: bornefontaine, ventouse: ventouse, antigel: antigel, electrovanne: electrovanne, mitigeur: mitigeur, equilibrage: equilibrage, gaz: gaz, clapetegout: clapetegout, flotteur: flotteur, clapetressort: clapetressort, clapetbille: clapetbille, clapetlevee: clapetlevee, clapetpied: clapetpied, pointeau: pointeau, membrane: membrane, tigemontante: tigemontante, tp: tp, briseVide: briseVide, vidange: vidange, troisvoies: troisvoies, douche: douche, cartouche: cartouche, chasse: chasse, valvegaz: valvegaz/*__FAB__*/ };
  C3.pieces = Object.freeze({ construire: function (E, id) { return FABRIQUES[id](E); }, IDS: Object.keys(FABRIQUES) });
})(Ventilation3D);
