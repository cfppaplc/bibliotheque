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
      billeCh: [{ color: 0xc3c9d0, roughness: .13, metalness: 1 }, 0x98a2ac],
      chromeL: [{ color: 0xcfd4da, roughness: .15, metalness: 1 }, 0xe6c877],   // laiton chromé : la coupe montre le laiton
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
    /* bille chromée percée (coupée par le plan de coupe : on voit le passage) */
    var gB = P('bille'), bI = new T.Group(), arc = [], f0 = Math.acos(9.5 / 14.5); gB.add(bI);
    for (i = 0; i <= 16; i++) { var f = -f0 + 2 * f0 * i / 16; arc.push([14.5 * Math.cos(f), 14.5 * Math.sin(f)]); }
    H.p(K.tour(K.clos(arc), 'x', 44), 'billeCh', bI, { ar: false });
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

  var FABRIQUES = { bille: bille, vanne: vanne, soupape: soupape, equerre: equerre, clapet: clapet, papillon: papillon/*__FAB__*/ };
  C3.pieces = Object.freeze({ construire: function (E, id) { return FABRIQUES[id](E); }, IDS: Object.keys(FABRIQUES) });
})(Ventilation3D);
