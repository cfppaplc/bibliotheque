/* =====================================================================
   Ventilation3D.outils — Visseuse à chocs 3D : deux visseuses à chocs 18 V
   côte à côte, à l'échelle réelle. Tout est dessiné en MILLIMÈTRES dans un
   groupe G réduit (1 unité de scène = 4 mm).
     f : M18 FUEL, moteur sans balais (tête courte)
     b : M18, moteur à balais (tête plus longue)
   Repère d'un outil : X = axe du mandrin (l'embout pointe vers +X),
   Y = hauteur (0 = dessous de la pile), Z = 0 = plan de joint des deux
   demi-coques, qui est aussi le plan de coupe (on garde Z ≤ 0).
   Coques : surfaces « loft » construites en deux moitiés réelles (A : Z ≤ 0,
   B : Z ≥ 0) ; en coupe, la moitié B est simplement cachée.
   Chaque pièce : groupe E.piece(id) ; userData.outil = 'f' ou 'b' ;
   trajet d'éclatement userData.chemin = [[début, fin, dx, dy, dz], …] en mm.
   (Espace de noms « Ventilation3D » conservé : moteur 3D repris tel quel.)
   Longueurs et proportions : À VALIDER sur la fiche du modèle (SOURCES.md).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var S = .25, AX = 180, RAP = 19 / 7, DY = 24;   // DY : l'outil est posé 24 mm plus haut (pile XC plus haute)   // échelle, hauteur de l'axe, rapport couronne / satellite

  function construire(E, opt) {
    opt = opt || {};
    var T = E.THREE, V = E.V, PI = Math.PI;
    var G = new T.Group(); G.scale.set(S, S, S); E.root.add(G);
    var K = { mobiles: [], amovibles: [], libres: [], cadres: {}, fx: {} };

    /* ---------- outils de modelage ---------- */
    function pw(c, e) { return (c < 0 ? -1 : 1) * Math.pow(Math.abs(c), 2 / e); }
    /* loft : stations {x, y, a, b, e} le long d'un trajet dans le plan XY ; section = super-ellipse
       (a dans le plan, b en Z) parcourue de th0 à th1. Moitié A : th de PI à 2 PI ; moitié B : 0 à PI. */
    function normales(st) {
      for (var i = 0; i < st.length; i++) { var s = st[i]; if (s.nx !== undefined) continue;
        var a = st[Math.max(0, i - 1)], b = st[Math.min(st.length - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.sqrt(tx * tx + ty * ty) || 1;
        s.nx = ty / l; s.ny = -tx / l; }
      return st;
    }
    function loft(st, th0, th1, n, o) {
      o = o || {}; normales(st);
      var m = st.length, plein = Math.abs(th1 - th0 - 2 * PI) < 1e-6, cols = plein ? n : n + 1, pos = [], uv = [], idx = [], i, j, c;
      for (i = 0; i < m; i++) for (j = 0; j < cols; j++) {
        var s = st[i], th = s.th !== undefined ? (th0 < 0 ? -(1 - j / n) : j / n) * s.th : th0 + (th1 - th0) * j / n, e = s.e || 2, cu = pw(Math.cos(th), e), su = pw(Math.sin(th), e);
        pos.push(s.x + s.nx * s.a * cu, s.y + s.ny * s.a * cu, s.b * su); uv.push(i / (m - 1), j / n);
      }
      for (i = 0; i < m - 1; i++) for (j = 0; j < n; j++) { var p = i * cols + j, q = i * cols + (j + 1) % cols, r = p + cols, t = q + cols; idx.push(p, r, q, q, r, t); }
      if (o.cap0) { c = pos.length / 3; pos.push(st[0].x, st[0].y, 0); uv.push(0, .5); for (j = 0; j < n; j++) idx.push(c, j, (j + 1) % cols); }
      if (o.cap1) { c = pos.length / 3; var b0 = (m - 1) * cols; pos.push(st[m - 1].x, st[m - 1].y, 0); uv.push(1, .5); for (j = 0; j < n; j++) idx.push(c, b0 + (j + 1) % cols, b0 + j); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    /* chant de la demi-coque (épaisseur de la paroi au plan de joint) : bandes à th = 0 et th = PI */
    function chant(st, w, cotes) {
      normales(st); var pos = [], idx = [], k = 0;
      (cotes || [1, -1]).forEach(function (sg) {
        var b0 = k;
        st.forEach(function (s) { var a1 = s.a * sg, a2 = (s.a - Math.min(w, s.a)) * sg; pos.push(s.x + s.nx * a1, s.y + s.ny * a1, -.05, s.x + s.nx * a2, s.y + s.ny * a2, -.05); k += 2; });
        for (var i = 0; i < st.length - 1; i++) { var p = b0 + 2 * i; idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); }
      });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    function cyl(r, h, axe, seg, r2) { var g = new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg || 28); if (axe === 'x') g.rotateZ(-PI / 2); else if (axe === 'z') g.rotateX(PI / 2); return g; }
    function tour(pts, seg) { var g = new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(Math.max(0, p[0]), p[1]); }), seg || 36); g.rotateZ(-PI / 2); return g; }   // profil [rayon, x] autour de X
    function boite(x, y, z) { return new T.BoxGeometry(x, y, z); }
    function tube(pts, r, seg) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return V(p[0], p[1], p[2] || 0); }), false, 'catmullrom', .35), seg || 40, r, 8, false); }
    function helice(r, l, tours, rf) {   // ressort le long de X, de 0 à l
      var p = [], n = tours * 16, i; for (i = 0; i <= n; i++) { var a = i / 16 * 2 * PI; p.push(V(l * i / n, r * Math.cos(a), r * Math.sin(a))); }
      return new T.TubeGeometry(new T.CatmullRomCurve3(p), n * 2, rf, 7, false);
    }
    function pol(r, a) { return [r * Math.cos(a), r * Math.sin(a)]; }
    function forme(pts) { var s = new T.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); s.closePath(); return s; }
    function extr(sh, d, biseau) {   // extrusion le long de X (angle de forme = rotation autour de X, de -Z vers +Y)
      var g = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: !!biseau, bevelThickness: biseau || 0, bevelSize: biseau || 0, bevelSegments: 2, curveSegments: 20 });
      g.rotateY(PI / 2); return g;
    }
    function dents(N, r, add, ded, dec) {   // roue dentée : une dent centrée sur l'angle (i + dec) · pas
      var o = [], p = 2 * PI / N, i; for (i = 0; i < N; i++) { var a = (i + (dec || 0)) * p; o.push(pol(r - ded, a - .3 * p), pol(r + add, a - .14 * p), pol(r + add, a + .14 * p), pol(r - ded, a + .3 * p)); } return o;
    }
    function secteur(r0, r1, a0, a1) { var o = [], n = 12, i; for (i = 0; i <= n; i++) o.push(pol(r1, a0 + (a1 - a0) * i / n)); for (i = n; i >= 0; i--) o.push(pol(r0, a0 + (a1 - a0) * i / n)); return o; }
    function me(geo, type, par, o) { return E.mesh(geo, type, par, o || {}); }               // pièce entière
    function mc(geo, type, par, o) { o = o || {}; o.plan = 'z'; return E.mesh(geo, type, par, o); }   // pièce coupée par le plan
    function lisse(geo, type, par, o) { o = o || {}; o.aretes = false; return E.mesh(geo, type, par, o); }
    function mat(p) { var m = new T.MeshStandardMaterial(p); K.libres.push(m); return m; }
    function coul(h) { return new T.Color(h).convertSRGBToLinear(); }
    function maille(geo, m, par, pos) { var o = new T.Mesh(geo, m); o.castShadow = true; o.receiveShadow = true; if (pos) o.position.set(pos[0], pos[1], pos[2]); par.add(o); return o; }
    function grp(par, x, y, z) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); par.add(g); return g; }

    /* ---------- textures (canvas) et décalques ---------- */
    function toile(w, h, f) { var c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; K.libres.push(t); return t; }
    function decal(tex) { var m = new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); K.libres.push(m); return m; }
    var tLogo = new T.TextureLoader().load('img/milwaukee-blanc.png'); tLogo.encoding = T.sRGBEncoding; tLogo.anisotropy = 8; K.libres.push(tLogo);
    var mLogo = decal(tLogo);
    function mention(fuel) {   // « FUEL » en lettres fines espacées, ou « M18 » (texte dessiné, aucun fichier)
      return decal(toile(fuel ? 512 : 300, 128, function (g, w, h) {
        g.textBaseline = 'middle'; g.fillStyle = '#fff';
        if (!fuel) { g.font = 'italic 900 104px "Arial Black", Arial, Helvetica, sans-serif'; g.fillText('M18', 8, h / 2 + 6); return; }
        g.font = 'italic 400 108px Arial, Helvetica, sans-serif'; 'FUEL'.split('').forEach(function (c, k) { g.fillText(c, 14 + k * 124, h / 2 + 6); });
      }));
    }
    var mM18 = mention(false), mFuel = mention(true);
    var mEvents = decal(toile(128, 64, function (g) { g.fillStyle = '#0c0c0e'; for (var i = 0; i < 5; i++) { g.beginPath(); g.moveTo(10 + i * 23 + 7, 5); g.arc(10 + i * 23 + 7, 12, 7, -PI / 2, PI / 2, true); g.lineTo(10 + i * 23, 52); g.arc(10 + i * 23 + 7, 52, 7, PI, 0, true); g.closePath(); g.fill(); } }));
    /* décalque posé sur un cylindre d'axe X (rayon r), centré sur l'angle phi (0 = dessus, PI/2 = côté +Z) */
    function plaque(par, m, x0, x1, r, phi, h, apl) {   // apl : aplatissement de la tête en Z
      var pos = [], uv = [], idx = [], n = 8, i, dphi = h / r, dev = Math.sin(phi) > 0; apl = apl || 1;
      for (i = 0; i <= n; i++) { var p = phi + dphi * (i / n - .5), y = AX + r * Math.cos(p), z = r * apl * Math.sin(p), v = dev ? 1 - i / n : i / n;
        pos.push(x0, y, z, x1, y, z); uv.push(dev ? 0 : 1, v, dev ? 1 : 0, v); }
      for (i = 0; i < n; i++) { var a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      if ((g.attributes.normal.getZ(n) > 0) !== dev) { g.setIndex(idx.reverse()); g.computeVertexNormals(); }   // face visible vers l'extérieur
      var o = new T.Mesh(g, m); o.raycast = function () {}; par.add(o); return o;
    }
    function plat(par, m, w, h, pos, ry) { var o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(pos[0], pos[1], pos[2]); o.rotation.y = ry || 0; o.raycast = function () {}; par.add(o); return o; }

    /* ---------- matières animées ---------- */
    function fil(c) { return mat({ color: coul(c), roughness: .55, emissive: coul(0xff7a14), emissiveIntensity: 0 }); }
    var mCuivreBob = function () { return mat({ color: coul(0xc8794c), roughness: .42, metalness: .75, emissive: coul(0xff6a10), emissiveIntensity: 0, bumpMap: E.mat('fonte').bumpMap, bumpScale: .012 }); };
    var tLames = toile(256, 8, function (g) { g.fillStyle = '#c97f55'; g.fillRect(0, 0, 256, 8); g.fillStyle = '#3a2a22'; for (var i = 0; i < 12; i++) g.fillRect(i * 256 / 12, 0, 3, 8); });
    tLames.wrapS = T.RepeatWrapping;

    /* =================================================================
       Un outil complet. P : { id, fuel, x0, xm (fin du moteur), L (longueur de la tête), xh (poignée), dx, dy }
       ================================================================= */
    function outil(P) {
      var id = P.id, fuel = P.fuel, xm = P.xm, L = P.L, xh = P.xh, xg = xm + 50, xn = xm + 62, xf = xh - 8, xb = xf + 14;
      var gT = grp(G, P.x0, 0, 0); gT.userData.chemin = [[0, .3, P.dx, P.dy, 0]]; gT.userData.base = gT.position.clone(); gT.userData.sansRappel = true; K.mobiles.push(gT);
      var F = { id: id, fuel: fuel, rotM: [], rotC: [], rotA: [], planetes: [], fils: [], bobines: [], phases: [], chauds: [], choc: [] }; K.fx[id] = F;
      function piece(pid, chemin, par) { var g = E.piece(pid, par || gT); g.userData.outil = id; if (pid !== 'pile') g.position.y = DY; g.userData.chemin = chemin || []; g.userData.base = g.position.clone(); K.mobiles.push(g); return g; }
      function axe(par, x) { return grp(par, x, AX, 0); }

      /* ---------- Coques (deux moitiés) : tête à section carrée adoucie, nez anthracite, poignée surmoulée ---------- */
      var A = piece('coque', [[.05, .4, 0, 0, -50]]), B = piece('coque', [[.05, .4, 0, 0, 78], [.3, .6, -104, 0, 0]]);
      B.userData.sansNom = true; K.amovibles.push(B);
      function st(x, y, a, b, e, th) { var q = { x: x, y: y, a: a, b: b === undefined ? a : b, e: e }; if (th !== undefined) q.th = th; return q; }
      function moities(stations, type, o) {   // o : { cap0, cap1, th (demi-ouverture autour de th = 0), chant: stations du trait de joint }
        o = o || {}; var part = !!o.th || stations[0].th !== undefined, th = o.th || PI;
        lisse(loft(stations, part ? -th : PI, part ? 0 : 2 * PI, o.n || 14, o), type, A);
        lisse(loft(stations, 0, th, o.n || 14, o), type, B);
        if (o.chant) lisse(chant(o.chant === true ? stations : o.chant, 1, part ? [1] : [1, -1]), 'rim', A, { ombre: false });
      }
      var HA = 29.6, HB = 27.6, E3 = fuel ? 3.6 : 3.1;   // demi-hauteur, demi-largeur, « carré » de la section du carter du moteur
      function hs(x, k, e) { return st(x, AX, HA * k, HB * k, e || E3); }
      // carter rouge du moteur (arrière plat et compact sur la FUEL ; plus long et plus rond sur le modèle à balais)
      moities(fuel ? [hs(0, .8), hs(1.2, .91), hs(3.4, .975), hs(7, 1), hs(xm + 22, 1), hs(xm + 26, .985)]
        : [hs(0, .58, 2.3), hs(1.5, .73, 2.4), hs(4, .86, 2.6), hs(8, .955, 2.8), hs(12.5, 1), hs(xm + 22, 1), hs(xm + 26, .985)], 'rougeMW', { cap0: true, chant: true });
      mc(cyl(fuel ? 15 : 10.5, 1.4, 'x', 24), 'noirD', A, { pos: [.1, AX, 0], aretes: false });
      // anneau gris métallisé, puis nez anthracite (carter des engrenages et des chocs)
      moities([st(xm + 25.4, AX, 29.2, 27.5, 2.9), st(xm + 27, AX, 29.5, 27.8, 2.8), st(xm + 29.6, AX, 28.6, 27.2, 2.6)], 'grisMet', {});
      moities([st(xm + 29, AX, 27.8, 26.7, 2.4), st(xm + 34, AX, 26.8, 26, 2.2), st(xm + 40, AX, 25.4, 25, 2.1), st(xm + 50, AX, 22.8, 22.6, 2), st(xn - 3, AX, 18.6), st(xn, AX, 17.2), st(xn + 3, AX, 16.6), st(xn + 4.3, AX, 14.8), st(xn + 4.6, AX, 11.2)], 'nezN', { chant: true });
      // flancs : panneau rouge en relief (facette), logo en légère diagonale, mention dessous, évents
      var px0 = fuel ? 7 : 30, px1 = xm + 24, pcx = (px0 + px1) / 2, lw = fuel ? 47 : 46;
      var fpan = forme([[px0, -12], [px0 + 5, -17.5], [px1 - 7, -17.5], [px1, -9], [px1, 11], [px1 - 8, 17.5], [px0 + 4, 17.5], [px0, 13]]);
      var gpan = new T.ExtrudeGeometry(fpan, { depth: 1.1, bevelEnabled: true, bevelThickness: .7, bevelSize: .7, bevelSegments: 2 });
      [[A, -1], [B, 1]].forEach(function (q) {
        var sg = q[1], pan = lisse(gpan, 'rougeMW', q[0], { pos: [0, AX, sg * (HB - .9)] }); pan.scale.z = sg;
        var gd = grp(q[0], pcx, AX, sg * (HB + 1.05)); gd.rotation.y = sg > 0 ? 0 : PI;
        var lg = new T.Mesh(new T.PlaneGeometry(lw, lw * 268 / 600), mLogo); lg.position.set(0, 2.6, 0); lg.rotation.z = .11; lg.raycast = function () {}; gd.add(lg);
        var mn = new T.Mesh(new T.PlaneGeometry(fuel ? 17 : 11, fuel ? 4.25 : 4.7), fuel ? mFuel : mM18); mn.position.set(fuel ? 11 : 12, -12.2, 0); mn.rotation.z = .11; mn.raycast = function () {}; gd.add(mn);
        (fuel ? [[17, 0]] : [[32, 0], [52, 0]]).forEach(function (v2) {   // évents du dessus
          var ev = new T.Mesh(new T.PlaneGeometry(18, 8.5), mEvents); ev.position.set(v2[0], AX + HA + .12, sg * 7.5); ev.rotation.x = -PI / 2; ev.raycast = function () {}; q[0].add(ev);
        });
        if (!fuel) [8, -8].forEach(function (dy) {      // évents de l'arrière (modèle à balais)
          var ev = new T.Mesh(new T.PlaneGeometry(13, 7), mEvents); ev.position.set(20.5, AX + dy, sg * (HB + .12)); ev.rotation.y = sg > 0 ? 0 : PI; ev.raycast = function () {}; q[0].add(ev);
        });
      });
      if (!fuel) [1, -1].forEach(function (sg) { mc(cyl(5.4, 3.2, 'y', 18), 'noirD', A, { pos: [11.5, AX + sg * (HA - .4), 0] }); mc(boite(1.2, 3.6, 7), 'acierN', A, { pos: [11.5, AX + sg * (HA - .2), 0], aretes: false }); });   // bouchons des balais
      // poignée : âme rouge (visible en pointe sous la tête), surmoulage de caoutchouc noir qui l'enveloppe plus bas
      var poi = [st(xh, 170, 25.5, 21), st(xh - .5, 157, 22.6, 19.6), st(xh - 1, 145, 21.4, 18.4), st(xh - 1.5, 136, 21.2, 18), st(xh - 4, 120, 21.2, 18.2), st(xh - 8, 100, 21.6, 18.2), st(xh - 12, 82, 22, 18.4), st(xh - 14, 69, 25, 21), st(xh - 15, 60, 29, 24.5)];
      moities(poi, 'rougeMW', { chant: poi.slice(2) });
      var enr = [1.7, 1.95, 2.35, PI, PI, PI, PI];
      moities(poi.slice(1, 8).map(function (q, k) { return st(q.x, q.y, q.a + 1.2, q.b + 1.2, 2.3, enr[k]); }), 'caout', { n: 18 });
      // pied (interface de la pile) : rouge évasé, semelle noire
      moities([st(xf, 49, 44, 31, 4), st(xf, 51, 46.5, 33, 4), st(xf, 53.4, 46.5, 33, 4)], 'noirD', { chant: true });
      var pied = [st(xf, 53, 46.2, 32.8, 4), st(xf, 60, 45.6, 32.3, 4), st(xf, 66, 43.5, 30.6, 4), st(xf, 71, 37, 26, 3.4), st(xf, 73.4, 29, 21, 3)];
      moities(pied, 'rougeMW', { cap1: true, chant: pied.slice(0, 3) });
      var mFente = decal(toile(128, 16, function (g) { g.fillStyle = '#0c0c0e'; g.beginPath(); g.arc(10, 8, 6, PI / 2, 3 * PI / 2); g.lineTo(118, 2); g.arc(118, 8, 6, -PI / 2, PI / 2); g.closePath(); g.fill(); }));
      plat(B, mFente, 24, 3, [xf - 10, 63.5, 31.9], 0); plat(A, mFente, 24, 3, [xf - 10, 63.5, -31.9], PI);
      // vis d'assemblage (têtes noires noyées)
      [[xh - 1, 132, 19.9], [xh - 9.5, 92, 19.3], [xf + 30, 59, 32.2]].forEach(function (v3) {
        [[A, -1], [B, 1]].forEach(function (q) { me(cyl(2.5, 1.6, 'z', 14), 'noirMat', q[0], { pos: [v3[0], v3[1], q[1] * v3[2]], aretes: false }); me(cyl(1.3, 1.9, 'z', 6), 'acierN', q[0], { pos: [v3[0], v3[1], q[1] * v3[2]], aretes: false }); });
      });
      // faisceau de fils (dans la demi-coque arrière)
      function cable(pts, c, r) { var m = fil(c); maille(tube(pts, r || 1.15, 36), m, A).raycast = function () {}; return m; }

      /* ---------- Pile M18 (bloc noir large et bas, capot rouge à l'avant avec la jauge) ---------- */
      var gP = piece('pile', [[.05, .35, 0, -58, 0]]), gPB = grp(gP); K.amovibles.push(gPB);
      function pmoit(stations, o) { o = o || {}; lisse(loft(stations, PI, 2 * PI, 16, o), 'noirD', gP); lisse(loft(stations, 0, PI, 16, o), 'noirD', gPB); lisse(chant(stations, 1), 'rim', gP, { ombre: false }); }
      pmoit([st(xb, 0, 56, 35, 6), st(xb, 1.6, 60.6, 38.8, 6), st(xb, 4, 62, 40, 6), st(xb, 19.4, 62, 40, 6), st(xb, 20.4, 61, 39, 6), st(xb, 21.4, 62, 40, 6), st(xb, 50, 62, 40, 6), st(xb, 53, 60.4, 38.4, 6), st(xb, 54.6, 55, 33.6, 6)], { cap0: true, cap1: true });
      pmoit([st(xf, 54, 47, 33.4, 5), st(xf, 74.4, 47, 33.4, 5)], { cap1: true });
      var fcap = forme([[xf + 44, 54.2], [xb + 60, 54.2], [xb + 61, 57], [xb + 57, 64], [xf + 54, 83], [xf + 44, 83]]);
      var gcap = new T.ExtrudeGeometry(fcap, { depth: 62, bevelEnabled: true, bevelThickness: 2, bevelSize: 1.6, bevelSegments: 2 }); gcap.translate(0, 0, -31);
      mc(gcap, 'rougeMW', gP, { aretes: false });
      (function () {   // face inclinée du capot : logo + jauge à 4 voyants
        var dx = (xb + 57) - (xf + 54), dyc = 64 - 83, l = Math.sqrt(dx * dx + dyc * dyc), n = V(-dyc / l, dx / l, 0), up = V(-dx / l, -dyc / l, 0), c = V((xb + 57 + xf + 54) / 2, 73.5, 0).addScaledVector(n, 1.85);
        var mJauge = decal(toile(384, 112, function (g, w, h) {
          g.fillStyle = '#101113'; g.beginPath(); g.moveTo(18, 6); g.lineTo(w - 6, 6); g.lineTo(w - 22, h - 6); g.lineTo(6, h - 6); g.closePath(); g.fill();
          for (var k = 0; k < 4; k++) { g.fillStyle = k < 3 ? '#e2242f' : '#5a1c20'; g.fillRect(44 + k * 52, 34, 36, 40); }
          g.strokeStyle = '#c9ccd1'; g.lineWidth = 6; g.beginPath(); g.arc(306, 54, 26, 0, 2 * PI); g.stroke(); g.fillStyle = '#c9ccd1'; g.beginPath(); g.arc(306, 54, 9, 0, 2 * PI); g.fill();
        }));
        [[mLogo, 23, 23 * 268 / 600, 5.6], [mJauge, 28, 28 * 112 / 384, -5.6]].forEach(function (d) {
          var o = new T.Mesh(new T.PlaneGeometry(d[1], d[2]), d[0]); o.position.copy(c).addScaledVector(up, d[3]);
          o.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(V(0, 0, -1), up, n)); o.raycast = function () {}; gP.add(o);
        });
      })();
      var mEtiq = decal(toile(900, 250, function (g, w, h) {   // étiquette du flanc (texte dessiné)
        g.strokeStyle = '#8d9299'; g.lineWidth = 7; g.beginPath(); g.moveTo(26, h - 14); g.lineTo(w - 70, h - 14); g.lineTo(w - 14, 60); g.stroke();
        g.fillStyle = '#d3202b'; g.beginPath(); g.moveTo(40, 52); g.lineTo(292, 52); g.lineTo(270, 196); g.lineTo(18, 196); g.closePath(); g.fill();
        g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
        g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = 'italic 900 118px "Arial Black", Arial, Helvetica, sans-serif'; g.fillText('M18', 42, 130);
        g.font = 'italic 900 78px "Arial Black", Arial, Helvetica, sans-serif'; g.fillStyle = '#e2242f'; g.fillText('RED', 316, 92); var wr = g.measureText('RED').width;
        g.fillStyle = '#fff'; g.fillText('LITHIUM', 316 + wr + 4, 92);
        g.font = 'italic 900 92px "Arial Black", Arial, Helvetica, sans-serif'; g.fillText('XC5.0', 470, 176);
      }));
      plat(gPB, mEtiq, 90, 25, [xb + 6, 34, 40.25], 0); plat(gP, mEtiq, 90, 25, [xb + 6, 34, -40.25], PI);
      for (var ci = 0; ci < 10; ci++) {   // dix piles rondes couchées en travers, en deux rangées
        var cx = xb + (ci % 5 - 2) * 22, cy = ci < 5 ? 15 : 38.5;
        me(cyl(9, 62, 'z', 20), 'cellule', gP, { pos: [cx, cy, 0] });
        me(cyl(5, 64, 'z', 14), 'inox', gP, { pos: [cx, cy, 0], aretes: false });
      }
      me(boite(34, 7, 26), 'noirMat', gP, { pos: [xf - 2, 51.5 + DY, 0] });   // bornier
      [-8, 0, 8].forEach(function (z) { me(boite(16, 5, 1.2), 'laiton', gP, { pos: [xf - 2, 56 + DY, z], aretes: false }); });

      /* ---------- Gâchette, inverseur, DEL, crochet ---------- */
      var gG = piece('gachette', [[.4, .75, 36, 0, 0]]), gGm = grp(gG, xh + 21, 141, 0); F.gachette = gGm;
      var fg = forme([[-6, -15], [5, -15], [8, -13], [8.8, -9], [7.6, -3], [7.6, 3], [8.8, 9], [10.4, 13.4], [9.6, 15.5], [-6, 15.5]]);
      var geoG = new T.ExtrudeGeometry(fg, { depth: 12, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 1.6, bevelSegments: 3 }); geoG.translate(0, 0, -6);
      me(geoG, 'noirMat', gGm, { aretes: false });
      me(boite(22, 24, 15), 'noirMat', gG, { pos: [xh - 1, 138, -1] });   // boîtier de l'interrupteur à vitesse variable
      me(cyl(2.2, 12, 'x', 12), 'tige', gG, { pos: [xh + 12, 140, 0], aretes: false });
      [[-6, 151], [4, 151]].forEach(function (q) { me(boite(3.4, 3, 6), 'laiton', gG, { pos: [xh + q[0], q[1], -1], aretes: false }); });
      var gI = piece('inverseur', [[.4, .75, 0, 0, 0]]);
      mc(cyl(3.6, 48, 'z', 16), 'noir', gI, { pos: [xh + 12, 160, 0] });
      var gD = piece('del', [[.4, .75, 14, 0, 0]]);   // trois DEL autour du mandrin
      F.del = mat({ color: coul(0xf4f6f8), roughness: .2, emissive: coul(0xffffff), emissiveIntensity: 0 });
      [PI / 6, 5 * PI / 6, 3 * PI / 2].forEach(function (a) { maille(new T.SphereGeometry(1.3, 12, 8), F.del, gD, [xn + 3.7, AX + 13.4 * Math.sin(a), 13.4 * Math.cos(a)]); });
      var gH = piece('crochet', [[.05, .4, 0, 0, 78], [.3, .6, -104, 0, 0], [.6, .85, 0, 0, 34]]); K.amovibles.push(gH);   // lame d'acier pliée, vissée sur le côté du pied
      var fh = forme([[-8, -26], [8, -26], [9, 20], [6, 26], [-6, 26], [-9, 20]]), tr2 = new T.Path();
      tr2.moveTo(-2.6, -16); tr2.lineTo(2.6, -16); tr2.lineTo(2.6, 6); tr2.lineTo(-2.6, 6); tr2.closePath(); fh.holes.push(tr2);
      var gl = new T.ExtrudeGeometry(fh, { depth: 1.5, bevelEnabled: true, bevelThickness: .3, bevelSize: .3, bevelSegments: 1 });
      me(gl, 'inox', gH, { pos: [xf - 30, 40, 41.6] }).rotation.z = -.1;
      me(boite(14, 1.6, 11), 'inox', gH, { pos: [xf - 32.4, 66.4, 37] });
      me(boite(14, 9, 1.5), 'inox', gH, { pos: [xf - 32.6, 62.4, 32.6] });
      me(cyl(2.6, 1.4, 'z', 12), 'acierN', gH, { pos: [xf - 32.6, 62.4, 33.8], aretes: false });

      /* ---------- Moteur ---------- */
      var TR = [.35, 1], g, r, i;
      function tr(dx) { return [[.25, .55, 0, 96, 0], [.5, 1, dx, 0, 0]]; }
      if (!fuel) {
        /* --- à balais : carcasse + aimants fixes, induit bobiné, collecteur, balais de carbone --- */
        g = piece('aimants', tr(0));
        mc(tour([[22.2, 20], [24.2, 20], [24.2, 51], [22.2, 51], [22.2, 20]], 40), 'acierF', axe(g, 0));
        [PI / 2, 3 * PI / 2].forEach(function (a) { mc(extr(forme(secteur(17.7, 22.2, a - 1.12, a + 1.12)), 27), 'aimant', axe(g, 22)); });
        g = piece('induit', tr(-34)); r = axe(g, 0); F.rotM.push(r);
        me(cyl(3, 62, 'x', 14), 'tige', r, { pos: [33, 0, 0], aretes: false });
        var dn = [], p12 = PI / 6;
        for (i = 0; i < 12; i++) { var a0 = i * p12; dn.push(pol(9.5, a0 - .2 * p12), pol(15, a0 - .2 * p12), pol(15, a0 - .4 * p12), pol(16.6, a0 - .4 * p12), pol(16.6, a0 + .4 * p12), pol(15, a0 + .4 * p12), pol(15, a0 + .2 * p12), pol(9.5, a0 + .2 * p12)); }
        me(extr(forme(dn), 25), 'lamine', r, { pos: [22.5, 0, 0], angle: 40 });
        me(cyl(14.4, 25.4, 'x', 30), 'cuivre', r, { pos: [35, 0, 0], aretes: false });
        me(tour([[5, 18.5], [11, 18.4], [14.2, 20.4], [14.4, 22.6], [5, 22.6]], 30), 'cuivre', r, { aretes: false });
        me(tour([[5, 47.4], [14.4, 47.4], [14.2, 49.8], [11, 51.8], [5, 51.6]], 30), 'cuivre', r, { aretes: false });
        g = piece('collecteur', tr(-62)); r = axe(g, 0); F.rotM.push(r);
        F.mCol = mat({ map: tLames, color: 0xffffff, roughness: .3, metalness: .85, emissive: coul(0xff4a12), emissiveIntensity: 0 });
        var gc = cyl(8, 11, 'x', 36); maille(gc, F.mCol, r, [11.5, 0, 0]);
        me(cyl(9.2, 1.6, 'x', 30), 'noirMat', r, { pos: [17.6, 0, 0], aretes: false }); me(cyl(5.4, 1.4, 'x', 20), 'noirMat', r, { pos: [5.4, 0, 0], aretes: false });
        g = piece('balais', tr(-88)); r = axe(g, 0);
        me(tour([[12.5, 3.2], [24.6, 3.2], [24.6, 5.4], [12.5, 5.4], [12.5, 3.2]], 36), 'noirMat', r, { aretes: false });
        F.mBalai = mat({ color: coul(0x34353a), roughness: .62, metalness: .35, emissive: coul(0xff4a12), emissiveIntensity: 0 });
        [1, -1].forEach(function (sg) {
          maille(boite(7, 7.4, 6), F.mBalai, r, [11.5, sg * 11.7, 0]);                                       // balai de carbone
          me(boite(9, 9.5, 8), 'laiton', r, { pos: [11.5, sg * 17.2, 0] });                                // porte-balai
          var re = helice(2.2, 6.4, 4, .45); re.rotateZ(PI / 2); me(re, 'ressort', r, { pos: [11.5, sg > 0 ? 15.6 : -22, 4.9], aretes: false });   // ressort (visible à côté du porte-balai)
          me(cyl(1.5, 9, 'y', 10), 'ressort', r, { pos: [11.5, sg * 19, -4.6], aretes: false });
          me(boite(9.6, 1.6, 8.6), 'noirMat', r, { pos: [11.5, sg * 22.6, 0], aretes: false });
        });
        var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.BufferAttribute(new Float32Array(14 * 3), 3));
        F.etinc = new T.Points(ge, new T.PointsMaterial({ color: 0xffd77a, size: .55, transparent: true, opacity: .95, blending: T.AdditiveBlending, depthWrite: false })); F.etinc.frustumCulled = false; F.etinc.visible = false; F.etinc.raycast = function () {}; r.add(F.etinc);
        K.libres.push(F.etinc.material);
        F.chauds = [F.mCol, F.mBalai];
        // fils : pile → interrupteur → balais (ils s'allument quand le courant passe)
        F.fils.push(cable([[xf - 8, 56, -6], [xh - 12, 84, -6], [xh - 6, 118, -6], [xh - 6, 150, -5]], 0xb3261e, 1.3));
        F.fils.push(cable([[xf + 2, 56, -9], [xh - 9, 84, -10], [xh - 2, 118, -10], [xh + 3, 150, -6]], 0x1f2124, 1.3));
        F.fils.push(cable([[xh - 6, 152, -5], [xh - 14, 160, -9], [22, AX - 26, -8], [13, AX - 25, -3]], 0xb3261e));
        F.fils.push(cable([[xh + 3, 152, -6], [xh - 10, 158, -20], [24, AX - 8, -27.5], [17, AX + 18, -18], [13, AX + 25, -4]], 0x1f2124));
      } else {
        /* --- sans balais : rotor à aimants, stator à six bobines fixes, carte de capteurs --- */
        g = piece('stator', tr(0)); r = axe(g, 8);
        var sh = new T.Shape(); sh.absarc(0, 0, 24.2, 0, 2 * PI, false);
        var tp = [], d2 = PI / 180;
        for (i = 0; i < 6; i++) { var c0 = i * PI / 3; [[20, -30], [20, -20], [20, -10], [14.2, -14.5], [14.2, -23], [12.6, -23], [12.6, 23], [14.2, 23], [14.2, 14.5], [20, 10], [20, 20]].forEach(function (q) { tp.push(pol(q[0], c0 + q[1] * d2)); }); }
        sh.holes.push(new T.Path(tp.map(function (q) { return new T.Vector2(q[0], q[1]); })));
        mc(extr(sh, 21), 'lamine', r, { angle: 40 });
        var fb = new T.Shape(), bw = 13.5, bh = 5.6, br = 5.4;   // bobine : anneau arrondi enroulé sur sa dent
        fb.moveTo(-bw + br, -bh); fb.lineTo(bw - br, -bh); fb.absarc(bw - br, 0, br, -PI / 2, PI / 2, false); fb.lineTo(-bw + br, bh); fb.absarc(-bw + br, 0, br, PI / 2, 3 * PI / 2, false);
        var gb = new T.ExtrudeGeometry(fb, { depth: 4.6, bevelEnabled: true, bevelThickness: .7, bevelSize: .7, bevelSegments: 2, curveSegments: 8 }); gb.rotateX(PI); gb.translate(10.5, 0, -14.8);
        var av = grp(r); K.amovibles.push(av);
        for (i = 0; i < 6; i++) { var mb = mCuivreBob(), devant = (i >= 2 && i <= 4), gg = grp(devant ? av : r); gg.rotation.x = i * PI / 3; maille(gb, mb, gg); F.bobines.push(mb); }
        g = piece('rotor', tr(-30)); r = axe(g, 0); F.rotM.push(r);
        me(cyl(3, 40, 'x', 14), 'tige', r, { pos: [22, 0, 0], aretes: false });
        me(cyl(8, 20.6, 'x', 28), 'lamine', r, { pos: [18.5, 0, 0], aretes: false });
        for (i = 0; i < 4; i++) me(extr(forme(secteur(8, 11.5, i * PI / 2 + .04, (i + 1) * PI / 2 - .04)), 20), i % 2 ? 'aimS' : 'aimN', r, { pos: [8.5, 0, 0] });
        g = piece('capteurs', tr(-52)); r = axe(g, 0);
        mc(tour([[7, 4], [21.5, 4], [21.5, 5.6], [7, 5.6], [7, 4]], 36), 'pcb', r, { aretes: false });
        [0, 2 * PI / 3, 4 * PI / 3].forEach(function (a) { me(boite(2, 4.2, 3.4), 'noirMat', r, { pos: [6.6, 13 * Math.sin(a), -13 * Math.cos(a)], aretes: false }); });
        /* carte électronique dans le pied + sélecteur de modes */
        g = piece('carte', [[.4, .75, 0, -22, 0], [.6, .9, 0, 0, 0]]);
        me(boite(58, 1.8, 40), 'pcb', g, { pos: [xf, 60, 0] });
        for (i = 0; i < 6; i++) me(boite(7, 3.6, 9), 'noirMat', g, { pos: [xf - 20 + (i % 3) * 10, 62.6, i < 3 ? -11 : 11] });   // six transistors de puissance
        me(boite(12, 2.4, 12), 'noirMat', g, { pos: [xf + 14, 62, 0] }); me(cyl(4.6, 11, 'z', 16), 'noir', g, { pos: [xf + 4, 65, -11], aretes: false });
        F.voyant = mat({ color: coul(0x2a3a2e), roughness: .4, emissive: coul(0x4dff88), emissiveIntensity: 0 });
        maille(boite(2.4, 1.4, 2.4), F.voyant, g, [xf + 24, 61.5, 9]);
        g = piece('selecteur', [[.4, .75, 34, 10, 0]]);
        me(boite(13, 2.6, 22), 'noirMat', g, { pos: [xf + 36, 69.2, 0], aretes: false });
        me(cyl(3.6, 1.4, 'y', 18), 'gris', g, { pos: [xf + 36, 70.8, -5], aretes: false });
        [2, 6, 10].forEach(function (z, k) { var mv = mat({ color: coul(0xd9dde2), roughness: .3, emissive: coul(0xffffff), emissiveIntensity: k === 2 ? .9 : 0 }); maille(boite(1.6, .8, 2), mv, g, [xf + 36, 70.6, z]); });
        // fils : pile → carte (2), carte → stator (3 phases qui s'allument chacune leur tour)
        F.fils.push(cable([[xf - 10, 56, -6], [xf - 16, 58.5, -8], [xf - 22, 61, -8]], 0xb3261e, 1.3));
        F.fils.push(cable([[xf - 2, 56, -10], [xf - 6, 58.5, -13], [xf - 12, 61, -13]], 0x1f2124, 1.3));
        [0xd8b13a, 0x2f6fb5, 0xe9ecef].forEach(function (c, k) {
          F.phases.push(cable([[xf - 22 + k * 5, 61.5, -4 - k * 2.5], [xh - 13 + k, 84, -4 - k * 3], [xh - 5 + k, 120, -4 - k * 3], [xh - 8 + k, 150, -5 - k * 3], [20 + k * 3, AX - 26, -6 - k * 3], [18, AX - 21 + k, -5 - k * 3.5]], c));
        });
        F.signal = cable([[xh - 6, 126, -8], [xh - 12, 100, -11], [xf - 4, 66, -12], [xf + 10, 61.5, -12]], 0x8d9399, .8);
      }

      /* ---------- Ventilateur ---------- */
      var xv = fuel ? 31.2 : 53;
      g = piece('ventilateur', tr(14)); r = axe(g, xv); F.rotM.push(r);
      me(cyl(19.5, 1.4, 'x', 30), 'gris', r, { pos: [.7, 0, 0], aretes: false }); me(cyl(6, 4.6, 'x', 18), 'gris', r, { pos: [2.3, 0, 0], aretes: false });
      for (i = 0; i < 11; i++) { var pa = grp(r); pa.rotation.x = i * 2 * PI / 11; me(boite(3.4, 10.5, 1.3), 'gris', pa, { pos: [3, 13.6, 0], aretes: false }).rotation.y = .5; }

      /* ---------- Réducteur planétaire : couronne fixe, 3 satellites, planétaire au bout du moteur ---------- */
      g = piece('reducteur', tr(36)); r = axe(g, xm);
      var co = new T.Shape(); co.absarc(0, 0, 23.4, 0, 2 * PI, false);
      var cd = [], p38 = 2 * PI / 38; for (i = 0; i < 38; i++) { var ac = i * p38; cd.push(pol(18.1, ac - .32 * p38), pol(20.2, ac - .15 * p38), pol(20.2, ac + .15 * p38), pol(18.1, ac + .32 * p38)); }
      co.holes.push(new T.Path(cd.map(function (q) { return new T.Vector2(q[0], q[1]); })));
      mc(extr(co, 8.6), 'acierF', r, { pos: [.4, 0, 0], angle: 40 });
      var sol = grp(r); F.soleil = sol; me(extr(forme(dents(10, 5, .95, 1.1, .5)), 8), 'laiton', sol, { pos: [.7, 0, 0], angle: 40 });
      me(cyl(3, 4, 'x', 14), 'tige', sol, { pos: [-1.6, 0, 0], aretes: false });
      var gs = extr((function () { var s2 = forme(dents(14, 7, .95, 1.1, 0)); var h = new T.Path(); h.absarc(0, 0, 2.3, 0, 2 * PI, true); s2.holes.push(h); return s2; })(), 7.4);
      for (i = 0; i < 3; i++) { var pl = grp(r); me(gs, 'usine', pl, { pos: [1.2, 0, 0], angle: 40 }); F.planetes.push({ g: pl, a: i * 2 * PI / 3 }); }

      /* ---------- Arbre à cames (porte-satellites + rainures en V) ---------- */
      g = piece('arbre', tr(58)); r = axe(g, xm); F.rotC.push(r);
      me(tour([[0, 10], [17, 10], [17.6, 10.6], [17.6, 12.6], [17, 13.2], [8, 13.2], [6.2, 15], [6.2, 44], [0, 44]], 36), 'usine', r);
      for (i = 0; i < 3; i++) { var aa = i * 2 * PI / 3; me(cyl(2.1, 10, 'x', 12), 'tige', r, { pos: [5.4, 12 * Math.sin(aa), -12 * Math.cos(aa)], aretes: false }); }
      [0, PI].forEach(function (a0) {
        var pv = [], n = 12, k; for (k = 0; k <= n; k++) { var u = k / n * 2 - 1, an = a0 + u * .82, xx = 31 - Math.abs(u) * 8.5; pv.push([xx, 6.15 * Math.sin(an), -6.15 * Math.cos(an)]); }
        me(tube(pv, 1.25, 30), 'acierN', r, { aretes: false });
      });

      /* ---------- Ressort, marteau (2 griffes, 2 billes), enclume (2 oreilles), mandrin, embout ---------- */
      g = piece('ressort', tr(100)); r = axe(g, xm + 13.6);
      F.ressort = me(helice(12.6, 15.2, 4.5, 1.45), 'ressort', r, { aretes: false }); F.lRessort = 15.2;
      g = piece('marteau', tr(122)); r = axe(g, xm + 29); F.marteau = r; F.xMarteau = xm + 29;
      F.mChocM = mat({ color: coul(0x70757c), roughness: .36, metalness: .9, emissive: coul(0xffb25a), emissiveIntensity: 0 });
      F.mChocE = mat({ color: coul(0x9aa0a6), roughness: .3, metalness: .92, emissive: coul(0xffb25a), emissiveIntensity: 0 });
      var gm = tour([[7.3, 0], [18.6, 0], [20.2, 1.4], [20.2, 12.6], [18.8, 14], [7.3, 14], [7.3, 0]], 40);
      var mm = maille(gm, F.mChocM, r); var lm = new T.LineSegments(new T.EdgesGeometry(gm, 30), new T.LineBasicMaterial({ color: 0x1e2429, transparent: true, opacity: .42 })); lm.raycast = function () {}; mm.add(lm); K.libres.push(lm.material);
      [1, -1].forEach(function (sg) { maille(boite(5, 8.6, 8.2), F.mChocM, r, [16.4, sg * 15.8, 0]); me(new T.SphereGeometry(2.5, 14, 10), 'chrome', r, { pos: [-1.2, sg * 7.9, 0], aretes: false }); });
      g = piece('enclume', tr(150)); r = axe(g, xm + 43.4); F.rotA.push(r);
      [1, -1].forEach(function (sg) { maille(boite(4.6, 12.6, 7), F.mChocE, r, [2.3, sg * 12.8, 0]); });
      maille(tour([[0, 0], [8.6, 0], [8.6, 4.6], [10.4, 5], [10.4, 7.6], [7.2, 8.2], [7.2, 21], [6.2, 22.4], [0, 22.4]], 30), F.mChocE, r);
      me(cyl(5.9, 7, 'x', 6), 'usine', r, { pos: [25, 0, 0] });
      g = piece('mandrin', tr(176)); r = axe(g, xm + 62); F.rotA.push(r);
      me(tour([[5.6, 4.4], [9.4, 4.4], [10.6, 5.4], [10.6, 7.2], [9.7, 7.8], [10.6, 8.4], [10.6, 10], [9.7, 10.6], [10.6, 11.2], [10.6, 12.8], [9.4, 14], [5.6, 14], [5.6, 4.4]], 36), 'acierN', r);
      g = piece('embout', tr(205)); r = axe(g, L - 5); F.rotA.push(r);
      me(cyl(3.7, 26, 'x', 6), 'acierN', r, { pos: [13, 0, 0] });
      me(cyl(2.6, 6, 'x', 12), 'acierN', r, { pos: [16, 0, 0], aretes: false });
      me(cyl(3.7, 4, 'x', 6, 2.2), 'acierN', r, { pos: [28, 0, 0] });
      me(boite(4, 3.1, 3.1), 'usine', r, { pos: [31.6, 0, 0] });   // pointe carrée

      /* ---------- cadres des étapes (boîtes en unités de scène) ---------- */
      function cadre(nom, x0, y0, x1, y1, z) { z = z || 30; K.cadres[id + '_' + nom] = new T.Box3(V((P.x0 + x0) * S, (y0 > 0 ? y0 + DY : y0) * S, -z * S), V((P.x0 + x1) * S, (y1 + DY) * S, z * S)); }
      cadre('moteur', -12, AX - 36, xm + 8, AX + 36);
      cadre('balais', -6, AX - 29, 26, AX + 29, 16);
      cadre('reducteur', xm - 16, AX - 31, xm + 34, AX + 31);
      cadre('chocs', xm + 2, AX - 31, L + 8, AX + 31);
      cadre('tete', -8, AX - 62, L + 34, AX + 34);
      cadre('bas', xb - 62, -4, xb + 62, 172, 40);
      cadre('tout', Math.min(-4, xb - 60), 0, Math.max(L + 30, xb + 60), AX + 31, 40);
      return F;
    }

    var rangs = !!opt.rangs;   // écran étroit : à l'éclatement, un outil au-dessus de l'autre
    outil({ id: 'f', fuel: true, x0: -195, xm: 38, L: 114, xh: 44, dx: rangs ? 60 : -118, dy: rangs ? 470 : 70 });
    outil({ id: 'b', fuel: false, x0: 40, xm: 64, L: 140, xh: 56, dx: rangs ? -175 : 118, dy: 70 });
    var cf = K.cadres.f_bas, cb = K.cadres.b_bas; K.cadres.bas = new T.Box3(V(cf.min.x, cf.min.y, cf.min.z), V(cb.max.x, cb.max.y, cb.max.z));

    var b = new T.Box3(); E.root.updateMatrixWorld(true);
    K.mobiles.forEach(function (g) { b.setFromObject(g); g.userData.centre0 = g.parent.worldToLocal(b.getCenter(V(0, 0, 0))); });
    E.pieces.forEach(function (g) { b.setFromObject(g); g.userData.c0 = b.getCenter(V(0, 0, 0)); g.userData.p0 = g.getWorldPosition(V(0, 0, 0)); });
    return { G: G, S: S, AX: AX, RAP: RAP, mobiles: K.mobiles, amovibles: K.amovibles, libres: K.libres, cadres: K.cadres, fx: K.fx, Y0: 0 };
  }

  C3.outils = Object.freeze({ construire: construire });
})(Ventilation3D);
