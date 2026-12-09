/* Métier+ — décor autour de la bâtisse (accueil 3D) : sol, place, rue, arbres, lampadaires,
   voitures, mobilier et ville au loin. Script classique (three.js r128), aucun fichier externe.
   Usage : var d = window.BatDecor(THREE, scene, mats, outils);  d.lumieres = PointLight créées. */
(function () {
  'use strict';

  window.BatDecor = function (T, scene, mats, outils) {
    var PI = Math.PI, lumieres = [];

    /* --- hasard à graine fixe (Park-Miller) : même décor à chaque chargement --- */
    function graine(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }
    var rnd = graine(20261208);
    function entre(a, b, r) { return a + (b - a) * (r || rnd)(); }

    /* --- outils de géométrie --- */
    function tuile(m) { var t = m && m.userData && m.userData.tile; return (typeof t === 'number' && t > 0) ? t : 0; }
    function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }

    /* boîte dont les UV suivent les mètres (texture répétée tous les « t » mètres) */
    function boite(w, h, d, x, y, z, t, rotY) {
      var g = new T.BoxGeometry(w, h, d);
      if (t) {
        var uv = g.attributes.uv, i, f, su, sv;
        for (i = 0; i < uv.count; i++) {
          f = Math.floor(i / 4);                       // faces : +x, -x, +y, -y, +z, -z
          if (f < 2) { su = d; sv = h; } else if (f < 4) { su = w; sv = d; } else { su = w; sv = h; }
          uv.setXY(i, uv.getX(i) * su / t, uv.getY(i) * sv / t);
        }
      }
      if (rotY) g.rotateY(rotY);
      g.translate(x, y, z);
      return g;
    }
    /* plan horizontal (marques au sol) */
    function plaque(w, d, x, y, z) { var g = new T.PlaneGeometry(w, d); g.rotateX(-PI / 2); g.translate(x, y, z); return g; }
    /* cylindre conique d'un point à un autre */
    var HAUT = new T.Vector3(0, 1, 0);
    function cylEntre(a, b, ra, rb, seg) {
      var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), d = B.clone().sub(A), L = d.length();
      var g = new T.CylinderGeometry(rb, ra, L, seg || 8, 1, false), q = new T.Quaternion().setFromUnitVectors(HAUT, d.normalize());
      g.applyMatrix4(new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), q, new T.Vector3(1, 1, 1)));
      return g;
    }
    /* couleur unie par sommet (pour fusionner des pièces de teintes différentes) */
    function teinter(g, c) {
      var n = g.attributes.position.count, a = new Float32Array(n * 3), i;
      for (i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new T.BufferAttribute(a, 3)); return g;
    }
    /* fusion de géométries en une seule (un seul appel de dessin par matière) */
    function fusion(liste) {
      var n = 0, i, g, o = 0, coul = false;
      for (i = 0; i < liste.length; i++) {
        if (liste[i].index) { g = liste[i].toNonIndexed(); liste[i].dispose(); liste[i] = g; }
        n += liste[i].attributes.position.count; if (liste[i].attributes.color) coul = true;
      }
      var P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = coul ? new Float32Array(n * 3) : null;
      if (C) for (i = 0; i < C.length; i++) C[i] = 1;
      for (i = 0; i < liste.length; i++) {
        g = liste[i];
        P.set(g.attributes.position.array, o * 3);
        if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3);
        if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
        if (C && g.attributes.color) C.set(g.attributes.color.array, o * 3);
        o += g.attributes.position.count; g.dispose();
      }
      var r = new T.BufferGeometry();
      r.setAttribute('position', new T.BufferAttribute(P, 3)); r.setAttribute('normal', new T.BufferAttribute(N, 3)); r.setAttribute('uv', new T.BufferAttribute(U, 2));
      if (C) r.setAttribute('color', new T.BufferAttribute(C, 3));
      return r;
    }
    /* pose une liste fusionnée dans la scène ; ombre : 0 aucune, 1 reçoit, 2 projette et reçoit */
    function poser(liste, mat, ombre) {
      if (!liste.length) return null;
      var m = new T.Mesh(fusion(liste), mat);
      m.castShadow = ombre === 2; m.receiveShadow = ombre >= 1; scene.add(m); return m;
    }

    /* listes de pièces, une par matière */
    var L = { pelouse: [], beton: [], gazon: [], pave: [], route: [], marque: [], anthr: [], fen: [], inox: [], bois: [], vitre: [],
      tronc: [], feuil: [], tronc2: [], feuil2: [], caisse: [], glace: [], pneu: [], jante: [], phare: [], feu: [], ville: [], balise: [] };
    var tB = tuile(mats.beton), tG = tuile(mats.gazon), tP = tuile(mats.pave), tR = tuile(mats.route), tV = tuile(mats.ville);

    /* ================= 1. le sol ================= */
    (function () {
      var g = new T.CircleGeometry(230, 72), p = g.attributes.position, uv = g.attributes.uv, t = tuile(mats.sol), i;
      if (t) for (i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / t, p.getY(i) / t);
      var m = new T.Mesh(g, mats.sol); m.rotation.x = -PI / 2; m.receiveShadow = true; scene.add(m);
    })();
    /* place pavée et allée claire de l'entrée au passage piéton */
    L.pave.push(boite(46, .1, 32, 3, .05, 3, tP));
    L.beton.push(boite(3.2, .03, 8.9, -3, .1, 14.55, tB));
    /* rue (axe x, centre z = 25, largeur 9) */
    L.route.push(boite(300, .06, 9, 0, .03, 25, tR));
    /* trottoirs et bordures */
    L.beton.push(boite(300, .14, 1.35, 0, .07, 19.675, tB), boite(300, .17, .16, 0, .085, 20.42, tB));
    L.beton.push(boite(300, .14, 1.6, 0, .07, 30.38, tB), boite(300, .17, .16, 0, .085, 29.58, tB));
    /* pelouses autour de la place et de l'autre côté de la rue */
    L.pelouse.push(boite(54, .08, 31.9, -47.2, .04, 3, tG), boite(48, .08, 31.9, 50.2, .04, 3, tG),
      boite(148.4, .08, 16, 0, .04, -21.1, tG), boite(148.4, .08, 15, 0, .04, 38.7, tG));
    /* lignes de rue : axe pointillé, cases de stationnement, passage piéton, lignes d'arrêt */
    (function () {
      var x, k, Y = .066;
      for (x = -147; x <= 147; x += 9) if (Math.abs(x + 3) > 5) L.marque.push(plaque(3, .14, x, Y, 25));
      for (x = -42; x <= 48; x += 6) if (Math.abs(x + 3) > 4) { L.marque.push(plaque(.12, 2.1, x, Y, 21.6)); L.marque.push(plaque(.12, 2.1, x, Y, 28.4)); }
      for (k = 0; k < 9; k++) L.marque.push(plaque(3.2, .5, -3, Y, 21 + k));
      L.marque.push(plaque(.3, 2.2, -6.4, Y, 23.85), plaque(.3, 2.2, .4, Y, 26.15));
    })();
    /* plate-bande : gazon + bordure de béton */
    function plateBande(cx, cz, w, d) {
      L.gazon.push(boite(w - .3, .14, d - .3, cx, .1 + .07, cz, tG));
      L.beton.push(boite(w, .22, .15, cx, .1 + .11, cz - d / 2 + .075, tB), boite(w, .22, .15, cx, .1 + .11, cz + d / 2 - .075, tB),
        boite(.15, .22, d - .3, cx - w / 2 + .075, .1 + .11, cz, tB), boite(.15, .22, d - .3, cx + w / 2 - .075, .1 + .11, cz, tB));
    }
    plateBande(-14.5, 13.75, 10, 5.5);      // avant gauche
    plateBande(22.5, 13.5, 6, 5);           // avant droite
    plateBande(-17, -2, 5, 18);             // côté gauche
    plateBande(3, -11.25, 28, 2.6);         // arrière
    plateBande(23, -4.25, 5, 14.5);         // côté droit

    /* ================= 2. les arbres ================= */
    /* normales lissées d'une géométrie non indexée (sommets jumeaux regroupés par clé) */
    function lisser(g, cles) {
      var p = g.attributes.position, nrm = g.attributes.normal, acc = {}, i, k, a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), n = new T.Vector3(), v;
      for (i = 0; i < p.count; i += 3) {
        a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
        n.copy(c).sub(b).cross(a.clone().sub(b));
        for (k = 0; k < 3; k++) { v = acc[cles[i + k]] || (acc[cles[i + k]] = new T.Vector3()); v.add(n); }
      }
      for (i = 0; i < p.count; i++) { v = acc[cles[i]]; n.copy(v).normalize(); nrm.setXYZ(i, n.x, n.y, n.z); }
    }
    /* masse de feuillage : sphère géodésique bosselée par un bruit, ombrée par sommet */
    function masse(R, detail, ey, cx, cy, cz, amp, teinte, y0, y1, r) {
      var g = new T.IcosahedronGeometry(1, detail); if (g.index) g = g.toNonIndexed();
      var p = g.attributes.position, cles = [], i, x, y, z, d, ph = [], col = new Float32Array(p.count * 3), t, o, nrm;
      for (i = 0; i < 9; i++) ph.push(r() * 6.283);
      for (i = 0; i < p.count; i++) {
        x = p.getX(i); y = p.getY(i); z = p.getZ(i); d = Math.sqrt(x * x + y * y + z * z); x /= d; y /= d; z /= d;
        cles.push(Math.round(x * 2000) + '_' + Math.round(y * 2000) + '_' + Math.round(z * 2000));
        d = 1 + amp * (Math.sin(3.1 * x + 2.3 * y + ph[0]) + .8 * Math.sin(3.7 * y + 2.9 * z + ph[1]) + .8 * Math.sin(4.1 * z + 2.2 * x + ph[2]))
          + (detail > 3 ? amp * .55 * (Math.sin(7.3 * x + ph[3]) * Math.sin(6.7 * y + ph[4]) + Math.sin(8.1 * z + ph[5]) * Math.sin(7.7 * x + ph[6])) : 0)
          + (detail > 4 ? amp * .3 * Math.sin(13 * x + ph[7]) * Math.sin(12 * y + ph[8]) * Math.sin(14 * z + ph[2]) : 0);   // bosses fines seulement si le maillage le permet
        if (y < -.25) d *= 1 + .45 * (y + .25);                         // dessous un peu aplati
        p.setXYZ(i, x * d * R, y * d * R * ey, z * d * R);
      }
      lisser(g, cles); g.translate(cx, cy, cz);
      nrm = g.attributes.normal; var gris = .9 + .2 * r();
      for (i = 0; i < p.count; i++) {
        t = Math.max(0, Math.min(1, (p.getY(i) - y0) / (y1 - y0)));
        o = (.3 + .62 * t * t + .1 * t) * (.78 + .22 * nrm.getY(i)) * gris;            // plus sombre en bas et en dessous
        col[i * 3] = teinte[0] * o; col[i * 3 + 1] = teinte[1] * o; col[i * 3 + 2] = teinte[2] * o;
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      return g;
    }
    /* arbre complet : tronc conique légèrement courbé, branches, couronne en plusieurs masses */
    function arbre(x, z, H, R, lTronc, lFeuil, fin) {
      var r = graine(Math.floor(1000 + rnd() * 900000)), i, a, dist, cy, rr, n = fin ? 6 : 3, det = fin ? 3 : 1;
      var teinte = [entre(.6, 1.0, r), entre(.62, .8, r), entre(.45, .75, r)];
      var ht = H - R * 1.05, rb = .12 + H * .025, a0 = r() * 6.283, dev = entre(.05, .16, r);
      var gt = new T.CylinderGeometry(rb * .5, rb, ht, fin ? 9 : 6, fin ? 5 : 2, true), p = gt.attributes.position, y, k, f;
      for (i = 0; i < p.count; i++) {
        y = p.getY(i) / ht + .5; f = y < .01 ? 1.5 : (y < .21 ? 1.12 : 1); k = Math.sin(y * 2.6) * dev;
        p.setXYZ(i, p.getX(i) * f + Math.cos(a0) * k, p.getY(i) + ht / 2, p.getZ(i) * f + Math.sin(a0) * k);
      }
      gt.computeVertexNormals(); gt.translate(x, 0, z); lTronc.push(gt);
      var sx = Math.cos(a0) * Math.sin(2.6) * dev, sz = Math.sin(a0) * Math.sin(2.6) * dev, y0 = H - R * 2.25, y1 = H;
      lFeuil.push(masse(R, fin ? 5 : 2, .88, x + sx, H - R * .86, z + sz, fin ? .075 : .09, teinte, y0, y1, r));
      for (i = 0; i < n; i++) {
        a = a0 + i / n * 6.283 + entre(-.35, .35, r); dist = R * entre(.62, .9, r); rr = R * entre(.52, .72, r); cy = H - R * entre(1.15, 1.6, r);
        lFeuil.push(masse(rr, det, .82, x + sx + Math.cos(a) * dist, cy, z + sz + Math.sin(a) * dist, fin ? .085 : .1, teinte, y0, y1, r));
        if (i < (fin ? 3 : 1)) {
          var yb = ht * entre(.52, .74, r), kb = Math.sin((yb / ht) * 2.6) * dev;
          lTronc.push(cylEntre([x + Math.cos(a0) * kb, yb, z + Math.sin(a0) * kb], [x + sx + Math.cos(a) * dist * .8, cy - rr * .25, z + sz + Math.sin(a) * dist * .8], rb * .42, rb * .2, fin ? 6 : 5));
        }
      }
      /* petites touffes en périphérie : cassent la silhouette trop ronde */
      if (fin) for (i = 0; i < 5; i++) {
        a = a0 + 1 + i * 1.257 + entre(-.4, .4, r); dist = R * entre(.95, 1.25, r); rr = R * entre(.3, .42, r); cy = H - R * entre(.55, 1.75, r);
        lFeuil.push(masse(rr, 2, .85, x + sx + Math.cos(a) * dist, cy, z + sz + Math.sin(a) * dist, .1, teinte, y0, y1, r));
      }
    }
    /* les 10 arbres proches (projettent une ombre) : côté gauche, arrière, et deux petits écartés à l'avant */
    [[-17.2, 4.6, 7.2, 2.3], [-16.7, -2.4, 6.3, 2.0], [-17.3, -9.2, 7.8, 2.5],
     [-8.5, -11.3, 6.6, 2.1], [.6, -11.2, 7.6, 2.4], [9.2, -11.3, 6.2, 2.0], [16.2, -11.2, 7.0, 2.2],
     [23.4, -9.6, 6.0, 1.9], [-17.6, 14.2, 4.6, 1.5], [24.3, 14.6, 4.0, 1.3]].forEach(function (a) { arbre(a[0], a[1], a[2], a[3], L.tronc, L.feuil, true); });
    /* arbustes bas dans les plates-bandes (moins de 1,2 m) */
    (function () {
      var r = graine(4242), tA = [.55, .66, .5], tBb = [.85, .72, .45], i, R;
      function arbuste(x, z, t) { R = entre(.42, .62, r); L.feuil.push(masse(R, 3, .72, x, .24 + R * .55, z, .06, t, .2, 1.15, r)); }
      for (i = 0; i < 7; i++) arbuste(-18.4 + i * 1.28 + entre(-.2, .2, r), 15.5 + entre(-.25, .25, r), i % 3 ? tA : tBb);
      for (i = 0; i < 5; i++) arbuste(20.4 + i * .95 + entre(-.15, .15, r), 12 + entre(-.2, .2, r), i % 2 ? tA : tBb);
      for (i = 0; i < 4; i++) arbuste(21 + i * .95, 14.9 + entre(-.2, .2, r), i % 2 ? tBb : tA);
      for (i = 0; i < 10; i++) arbuste(22.2 + entre(-.9, 1.4, r), -10.4 + i * 1.3, i % 3 ? tA : tBb);
      for (i = 0; i < 6; i++) arbuste(-12.4 + i * .9, 12.2 + entre(-.2, .2, r), i % 2 ? tA : tBb);
    })();
    /* arbres du parc, plus loin et plus simples (sans ombre) : jamais devant la façade ni sur la rue */
    (function () {
      var r = graine(9091), n = 0, garde = 0, a, R, x, z;
      while (n < 30 && garde++ < 900) {
        a = r() * 6.283; R = 34 + r() * 38; x = Math.cos(a) * R; z = Math.sin(a) * R;
        if (Math.abs(x) > 72 || z < -28 || z > 45) continue;                 // sur les pelouses seulement
        if (z > 17.5 && z < 32.5) continue;                                  // rue et trottoirs
        if (x > -22 && x < 28 && z > -14.5 && z < 20) continue;              // place
        if (z > 8 && Math.abs(x - 3) < 40) continue;                         // vue dégagée devant
        if (x > 18 && z > -14 && x < 46) continue;                           // et sur le côté droit
        arbre(x, z, entre(5.2, 8.4, r), entre(1.8, 2.7, r), L.tronc2, L.feuil2, false); n++;
      }
    })();

    /* ================= 3. lampadaires ================= */
    [-22, -7.5, 10, 27].forEach(function (x) {
      var z = 19.5, g = new T.CylinderGeometry(.045, .075, 5.2, 10); g.translate(x, 2.6, z); L.anthr.push(g);
      g = new T.CylinderGeometry(.11, .12, .45, 10); g.translate(x, .36, z); L.anthr.push(g);
      L.anthr.push(cylEntre([x, 5.12, z], [x, 5.3, z + .95], .04, .035, 8));
      L.anthr.push(boite(.3, .07, .95, x, 5.3, z + 1.3, 0));
      L.fen.push(boite(.22, .025, .8, x, 5.255, z + 1.3, 0));
      var l = new T.PointLight(0xffc98a, 1.3, 16, 2); l.position.set(x, 4.9, z + 1.2); scene.add(l); lumieres.push(l);
    });

    /* ================= 4. voitures, mobilier ================= */
    /* Véhicules électriques génériques (aucune marque) : la caisse est une surface tendue entre des
       coupes transversales (« loft ») — silhouette lisse, flancs galbés, cabine plus étroite que la
       caisse, vrais passages de roue. Tout est fusionné par matière (6 pièces pour les 4 véhicules). */
    function vehicule(x, z, rot, hex, p) {
      var c = lin(hex), M4 = new T.Matrix4().compose(new T.Vector3(x, .06, z), new T.Quaternion().setFromAxisAngle(HAUT, rot), new T.Vector3(1, 1, 1));
      var D = p.L / 2, ra = p.r + .075, i, k, s, g;
      function met(g, liste, coul) { g.applyMatrix4(M4); if (coul) { if (g.index) { var q = g.toNonIndexed(); g.dispose(); g = q; } teinter(g, coul); } liste.push(g); }
      /* ligne de toit : courbe lisse passant par les points du profil, lue ensuite comme y(x) */
      var pts = []; for (i = 0; i < p.toit.length; i++) pts.push(new T.Vector2(p.toit[i][0], p.toit[i][1]));
      var ech = new T.SplineCurve(pts).getPoints(220);
      function yToit(x) {
        if (x <= ech[0].x) return ech[0].y;
        for (var n = 1; n < ech.length; n++) if (ech[n].x >= x) { var a = ech[n - 1], b = ech[n], d = b.x - a.x; return d < 1e-6 ? b.y : a.y + (b.y - a.y) * (x - a.x) / d; }
        return ech[ech.length - 1].y;
      }
      function ceinture(x) { return p.ceint[0] + p.ceint[1] * x; }
      function arche(x) {                           // hauteur du bas de caisse : seuil, ou arc du passage de roue
        var y = p.seuil, n, dx;
        for (n = 0; n < 2; n++) { dx = Math.abs(x - p.roues[n]); if (dx < ra) y = Math.max(y, p.r + Math.sqrt(ra * ra - dx * dx)); }
        return y;
      }
      function pres(x) { var n, m = 0, dx; for (n = 0; n < 2; n++) { dx = Math.abs(x - p.roues[n]); if (dx < ra + .22) m = Math.max(m, 1 - Math.max(0, dx - ra) / .22); } return m; }   // 1 au passage de roue (aile élargie)
      /* stations le long du véhicule : serrées aux extrémités et autour des roues */
      var X = [], av = p.arrAv || .26, ar = p.arrAr || .26, ee = [0, .06, .2, .45, .75, 1];
      for (s = -D; s <= D + 1e-6; s += .2) X.push(s);
      for (i = 0; i < ee.length; i++) { X.push(D - ee[i] * av); X.push(-D + ee[i] * ar); }
      for (k = 0; k < 2; k++) { for (i = 0; i <= 10; i++) X.push(p.roues[k] + ra * Math.cos(i * PI / 10)); X.push(p.roues[k] - ra - .012, p.roues[k] + ra + .012); }
      for (s = -D; s < D; s += .01) if ((yToit(s) - ceinture(s) - .1) * (yToit(s + .01) - ceinture(s + .01) - .1) < 0) X.push(s + .005);   // base du pare-brise et de la lunette
      if (p.cab > -D) X.push(p.cab);
      X.sort(function (a, b) { return a - b; });
      var XS = [X[0]]; for (i = 1; i < X.length; i++) if (X[i] - XS[XS.length - 1] > .014 && X[i] <= D + 1e-6) XS.push(X[i]);
      /* une coupe : du centre du plancher, on remonte le flanc, on passe le toit et on redescend de l'autre côté */
      var TH = [0, .31, .7, 1.08, 1.26, PI / 2], NB = 19, P = [], idx = [], mat = [];
      function coupe(x) {
        var e, q = 1, fh = 1;
        e = (D - x) / av; if (e < 1) { q = Math.sqrt(1 - (1 - e) * (1 - e)); fh = p.fAv || .68; }
        e = (x + D) / ar; if (e < 1) { q = Math.sqrt(1 - (1 - e) * (1 - e)); fh = p.fAr || .68; }
        var W = p.W * (1 - .06 * Math.pow(Math.abs(x) / D, 2.5)) * (.76 + .24 * q);
        var yb = arche(x), yt = yToit(x), ym = (p.seuil + yt) / 2, fl = pres(x) * .035, d = [], j, t, zv, yv;
        yt = ym + (yt - ym) * (fh + (1 - fh) * q); yb = Math.min(ym - .05, ym + (yb - ym) * (fh + (1 - fh) * q));
        var ys = Math.min(ceinture(x), yt - .05), h = yt - ys, zs = W * .955, tum = p.galbe * Math.min(1, h / .45);
        d.push([0, yb], [W * .94 + fl, yb], [W + fl, yb + (ys - yb) * .36], [W * .995 + fl * .4, yb + (ys - yb) * .74]);
        for (j = 0; j < TH.length; j++) { t = TH[j]; zv = Math.sqrt(Math.cos(t)); yv = Math.sqrt(Math.sin(t)); d.push([j === TH.length - 1 ? 0 : zs * zv * (1 - tum * yv), ys + h * yv]); }
        for (j = 0; j < d.length; j++) P.push(x, d[j][1], d[j][0]);
        for (j = d.length - 2; j >= 0; j--) P.push(x, d[j][1], -d[j][0]);
        return h;
      }
      for (i = 0; i < XS.length; i++) coupe(XS[i]);
      for (i = 0; i < XS.length - 1; i++) {
        var xm = (XS[i] + XS[i + 1]) / 2, hm = yToit(xm) - ceinture(xm), toitZ = yToit(xm) > p.H - .09, vit;
        for (k = 0; k < NB - 1; k++) {
          var qd = k < 9 ? k : 17 - k;                 // rang du carreau, symétrique : 0-3 flanc, 4-6 vitres, 7 montant de toit, 8 toit
          vit = hm > .1 && xm > p.cab && qd >= 4 && (qd < 7 || (qd === 7 ? !toitZ : (!toitZ || p.toitVitre)));
          var a0 = i * NB + k, b0 = (i + 1) * NB + k;
          idx.push(a0, b0, b0 + 1, a0, b0 + 1, a0 + 1); mat.push(vit ? 1 : 0, vit ? 1 : 0);
        }
      }
      /* bouts fermés (bouclier avant et arrière) */
      var nP = P.length / 3, dern = (XS.length - 1) * NB;
      P.push(-D - .004, (P[1] + P[9 * 3 + 1]) / 2, 0, D + .004, (P[dern * 3 + 1] + P[(dern + 9) * 3 + 1]) / 2, 0);
      for (k = 0; k < NB - 1; k++) { idx.push(nP, k, k + 1); idx.push(nP + 1, dern + k + 1, dern + k); mat.push(0, 0); }
      g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(P), 3)); g.setIndex(idx); g.computeVertexNormals();
      var nr = g.attributes.normal.array, sorties = [[], []], no = [[], []], v;
      for (i = 0; i < mat.length; i++) for (k = 0; k < 3; k++) { v = idx[i * 3 + k]; sorties[mat[i]].push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); no[mat[i]].push(nr[v * 3], nr[v * 3 + 1], nr[v * 3 + 2]); }
      g.dispose();
      for (k = 0; k < 2; k++) {
        if (!sorties[k].length) continue;
        g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(sorties[k]), 3)); g.setAttribute('normal', new T.BufferAttribute(new Float32Array(no[k]), 3));
        met(g, k ? L.glace : L.caisse, k ? null : c);
      }
      /* dessous noir (ferme les passages de roue), roues à grandes jantes sombres */
      met(new T.BoxGeometry(p.L - .7, ra + p.r - p.seuil - .02, (p.W - .3) * 2).translate(0, p.seuil + (ra + p.r - p.seuil) / 2, 0), L.pneu);
      for (k = 0; k < 2; k++) for (s = -1; s <= 1; s += 2) {
        g = new T.CylinderGeometry(p.r, p.r, .25, 22); g.rotateX(PI / 2); g.translate(p.roues[k], p.r, s * (p.W - .135)); met(g, L.pneu);
        g = new T.CylinderGeometry(p.r * .76, p.r * .7, .262, 18); g.rotateX(s * PI / 2); g.translate(p.roues[k], p.r, s * (p.W - .135)); met(g, L.jante);
        g = new T.CylinderGeometry(p.r * .2, p.r * .2, .28, 10); g.rotateX(PI / 2); g.translate(p.roues[k], p.r, s * (p.W - .135)); met(g, L.pneu);
      }
      for (s = -1; s <= 1; s += 2) met(new T.BoxGeometry(.13, .07, .2).translate(p.retro, ceinture(p.retro) + .05, s * (p.W * .93 + .06)), L.caisse, c);   // rétroviseurs
      /* signature lumineuse : bandeaux DEL pleine largeur */
      var yA = yToit(D), yR = yToit(-D), mA = (p.seuil + yA) / 2, mR = (p.seuil + yR) / 2, lg = p.W * .76 * .94 * 2 * .9;
      met(new T.BoxGeometry(.03, .032, lg * .98).translate(D - .003, mA + (yA - mA) * (p.fAv || .68) * (p.delAv || .62), 0), L.phare);
      met(new T.BoxGeometry(.03, .036, lg * .98).translate(-D + .003, mR + (yR - mR) * (p.fAr || .68) * (p.delAr || .62), 0), L.feu);
    }
    var VUS = { L: 4.4, W: .93, H: 1.62, r: .375, seuil: .25, roues: [-1.33, 1.37], ceint: [1.05, -.03], galbe: .17, cab: -9, toitVitre: true, retro: 1.02,
      toit: [[-2.2, .9], [-2.13, 1.14], [-1.9, 1.43], [-1.5, 1.585], [-.7, 1.62], [.1, 1.6], [.55, 1.47], [1.08, 1.12], [1.3, 1.03], [1.75, .97], [2.05, .9], [2.2, .8]] };
    var FASTBACK = { L: 4.7, W: .94, H: 1.43, r: .355, seuil: .17, roues: [-1.42, 1.46], ceint: [.94, -.02], galbe: .2, cab: -9, toitVitre: true, retro: 1.0,
      toit: [[-2.35, .86], [-2.2, .94], [-1.85, 1.03], [-1.2, 1.27], [-.55, 1.41], [0, 1.43], [.45, 1.33], [1.05, .98], [1.3, .9], [1.8, .83], [2.15, .76], [2.35, .68]] };
    var FOURGON = { L: 4.9, W: .98, H: 1.95, r: .36, seuil: .23, roues: [-1.38, 1.6], ceint: [1.13, 0], galbe: .07, cab: .52, toitVitre: false, retro: 1.5, arrAr: .12, fAr: .9, delAr: .95,
      toit: [[-2.45, 1.93], [-2.2, 1.95], [-1, 1.95], [.6, 1.95], [1.12, 1.9], [1.45, 1.72], [1.9, 1.22], [2.08, 1.09], [2.3, 1.0], [2.45, .86]] };
    vehicule(15, 21.62, 0, 0x8a8d8c, VUS);              // VUS gris ciment
    vehicule(21.1, 21.6, 0, 0x16382b, FASTBACK);        // berline fastback vert forêt
    vehicule(3, 28.4, PI, 0x41607f, VUS);               // VUS bleu acier
    vehicule(-21, 21.66, 0, 0xe9eaec, FOURGON);         // fourgonnette blanche du plombier (sans lettrage)

    /* bancs : dalles de béton et lattes de bois */
    function banc(x, z, rot) {
      var c = Math.cos(rot), s = Math.sin(rot), i;
      L.beton.push(boite(.14, .42, .5, x - c * .75, .31, z + s * .75, tB, rot), boite(.14, .42, .5, x + c * .75, .31, z - s * .75, tB, rot));
      for (i = -1; i <= 1; i++) L.bois.push(boite(1.9, .05, .14, x + s * i * .16, .545, z + c * i * .16, 0, rot));
    }
    banc(-14.5, 17.4, 0); banc(22.5, 16.9, 0); banc(-9.2, -13.4, 0);
    /* abri d'arrêt (sur le côté gauche, hors de la vue de la façade) */
    (function () {
      var x = -28, z = 19.1, i;
      L.beton.push(boite(4.2, .06, 1.9, x, .11, z - .05, tB));
      for (i = -1; i <= 1; i++) L.anthr.push(boite(.07, 2.4, .07, x + i * 1.8, 1.3, z - .75, 0));
      L.anthr.push(boite(4.1, .07, 1.7, x, 2.5, z - .1, 0), boite(3.7, .05, .05, x, .62, z - .75, 0));
      L.vitre.push(boite(1.72, 1.7, .03, x - .9, 1.5, z - .75, 0), boite(1.72, 1.7, .03, x + .9, 1.5, z - .75, 0), boite(.03, 1.7, 1.2, x - 1.8, 1.5, z - .12, 0));
      L.fen.push(boite(3.2, .025, .09, x, 2.455, z - .3, 0));
      L.beton.push(boite(.12, .4, .42, x - 1.1, .34, z - .4, tB), boite(.12, .4, .42, x + 1.1, .34, z - .4, tB));
      for (i = 0; i < 2; i++) L.bois.push(boite(2.6, .05, .16, x, .565, z - .5 + i * .2, 0));
    })();
    /* bollards lumineux de l'allée d'entrée */
    [[-5, 10.9], [-1, 10.9], [-5, 13.7], [-1, 13.7], [-5, 16.5], [-1, 16.5]].forEach(function (p) {
      var g = new T.CylinderGeometry(.085, .085, .62, 12); g.translate(p[0], .41, p[1]); L.anthr.push(g);
      g = new T.CylinderGeometry(.078, .078, .13, 12); g.translate(p[0], .785, p[1]); L.fen.push(g);
      g = new T.CylinderGeometry(.1, .085, .05, 12); g.translate(p[0], .875, p[1]); L.anthr.push(g);
    });
    /* supports à vélos près de l'entrée (arceaux inox bas) */
    [7.5, 8.5, 9.5].forEach(function (x) {
      L.inox.push(cylEntre([x, .1, 11.2], [x, .85, 11.2], .025, .025, 8), cylEntre([x, .1, 11.9], [x, .85, 11.9], .025, .025, 8), cylEntre([x, .85, 11.175], [x, .85, 11.925], .025, .025, 8));
    });

    /* ================= 5. la ville au loin ================= */
    (function () {
      var r = graine(7), i, n = 0, a, R, w, d, h, x, z, hauts = [], N = 58, dU, dV;
      function volume(w, h, d, x, y, z, rot) {
        var g = boite(w, h, d, 0, 0, 0, tV), uv = g.attributes.uv, k;
        if (tV) { dU = Math.floor(r() * 7) * .25; dV = Math.floor(r() * 5) * .25; }
        for (k = 0; k < uv.count; k++) {
          if (k >= 8 && k < 16) uv.setXY(k, 0, 0);                             // toit et dessous : pas de fenêtres
          else if (tV) uv.setXY(k, uv.getX(k) + dU, uv.getY(k) + dV);
        }
        g.rotateY(rot); g.translate(x, y, z); L.ville.push(g);
      }
      /* les tours (rayon 135 à 205 m) */
      for (i = 0; i < N; i++) {
        a = i / N * 6.283 + r() * .09; R = 135 + r() * 70; w = 10 + r() * 16; h = 14 + r() * 58; d = w * (.7 + r() * .45); x = Math.cos(a) * R; z = Math.sin(a) * R;
        if (z > 60 && Math.abs(x) < 110) continue;                             // vue dégagée devant
        volume(w, h, d, x, h / 2, z, -a); n++;
        if (h > 34 && r() < .55) { volume(w * .62, h * .16, d * .62, x, h + h * .08, z, -a); hauts.push([x, h * 1.16, z]); }   // couronnement en retrait
        else if (r() < .5) volume(w * .4, 2.4, d * .35, x, h + 1.2, z, -a);                                                  // édicule technique
        if (r() < .4) volume(w * 1.5, 5 + r() * 5, d * 1.3, x - Math.cos(a) * 3, 3.5, z - Math.sin(a) * 3, -a);              // socle
      }
      /* volumes bas plus proches (68 à 112 m) pour fermer l'horizon */
      for (i = 0; i < 34; i++) {
        a = i / 34 * 6.283 + r() * .12; R = 76 + r() * 36; w = 12 + r() * 18; d = 9 + r() * 10; h = 3 + r() * 5; x = Math.cos(a) * R; z = Math.sin(a) * R;
        if (z > 44 && Math.abs(x) < 115) continue;
        if (Math.abs(z - 25) < 16) continue;                                    // pas sur la rue
        volume(w, h, d, x, h / 2, z, -a + (r() < .5 ? 0 : PI / 2));
      }
      /* balises rouges sur les plus hautes tours */
      hauts.sort(function (p, q) { return q[1] - p[1]; });
      for (i = 0; i < Math.min(5, hauts.length); i++) L.balise.push(boite(.7, .7, .7, hauts[i][0], hauts[i][1] + .6, hauts[i][2], 0));
    })();

    /* ================= matières propres au décor ================= */
    var feuilM = mats.vertF.clone(); feuilM.vertexColors = true;
    var troncM = mats.tronc.clone(); troncM.color.multiplyScalar(.55);            // écorce plus sombre
    var betonSol = mats.beton.clone(); betonSol.color.multiplyScalar(.26);       // trottoirs et bordures : béton moins éclatant que la bâtisse
    var pelouse = mats.gazon.clone(); pelouse.color.multiplyScalar(.55);          // grandes pelouses : plus sombres que les plates-bandes
    var caisseM = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .34, metalness: .6, clearcoat: 1, clearcoatRoughness: .08, vertexColors: true });   // peinture vernie : le ciel s'y reflète
    var janteM = new T.MeshStandardMaterial({ color: lin(0x2b2e33), roughness: .35, metalness: .8 });
    var glaceM = new T.MeshStandardMaterial({ color: lin(0x0b0f16), roughness: .08, metalness: .6, envMapIntensity: 1.6 });
    var pneuM = new T.MeshStandardMaterial({ color: lin(0x111214), roughness: .85 });
    var phareM = new T.MeshBasicMaterial({ color: lin(0xe8f1ff) });               // bandeau DEL avant, blanc froid
    var feuM = new T.MeshBasicMaterial({ color: lin(0xe0141c) });                 // bandeau DEL arrière
    var boisM = new T.MeshStandardMaterial({ color: lin(0x6e4a2c), roughness: .7 });
    var vitreM = new T.MeshStandardMaterial({ color: lin(0x8fb4c8), roughness: .06, metalness: .1, transparent: true, opacity: .28, depthWrite: false });
    var baliseM = new T.MeshBasicMaterial({ color: lin(0xff3b30) });

    /* ================= pose : une pièce fusionnée par matière ================= */
    poser(L.pave, mats.pave, 1); poser(L.route, mats.route, 1); poser(L.gazon, mats.gazon, 1); poser(L.beton, betonSol, 1); poser(L.pelouse, pelouse, 1);
    poser(L.marque, mats.marque, 0);
    poser(L.tronc, troncM, 2); poser(L.feuil, feuilM, 2);
    poser(L.tronc2, troncM, 0); poser(L.feuil2, feuilM, 1);
    poser(L.anthr, mats.anthr, 2); poser(L.inox, mats.inox, 2); poser(L.bois, boisM, 2); poser(L.fen, mats.fen, 0); poser(L.vitre, vitreM, 0);
    poser(L.caisse, caisseM, 2); poser(L.glace, glaceM, 2); poser(L.pneu, pneuM, 2); poser(L.jante, janteM, 0); poser(L.phare, phareM, 0); poser(L.feu, feuM, 0);
    poser(L.ville, mats.ville, 0); poser(L.balise, baliseM, 0);

    return { lumieres: lumieres };
  };
})();
