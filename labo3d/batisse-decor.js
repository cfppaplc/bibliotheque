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
    var EXC = { depth: 1.62, bevelEnabled: true, bevelThickness: .08, bevelSize: .05, bevelSegments: 2, curveSegments: 8, steps: 1 };
    function extruder(forme, larg, ep, bis) {
      var g = new T.ExtrudeGeometry(forme, { depth: larg, bevelEnabled: true, bevelThickness: ep, bevelSize: bis, bevelSegments: 2, curveSegments: 8, steps: 1 });
      g.translate(0, 0, -larg / 2); return g;
    }
    function barre(x1, y1, x2, y2, ep, z) {       // montant incliné dans le plan de profil
      var g = new T.BoxGeometry(Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)), ep, ep);
      g.rotateZ(Math.atan2(y2 - y1, x2 - x1)); g.translate((x1 + x2) / 2, (y1 + y2) / 2, z); return g;
    }
    function voiture(x, z, rot, hex, ech) {
      var c = lin(hex), M4 = new T.Matrix4().compose(new T.Vector3(x, .06, z), new T.Quaternion().setFromAxisAngle(HAUT, rot), new T.Vector3(ech, ech, ech)), s, g, i, sx, sz;
      function met(g, liste, coul) { g.applyMatrix4(M4); if (coul) { if (g.index) { var q = g.toNonIndexed(); g.dispose(); g = q; } teinter(g, coul); } liste.push(g); }
      /* caisse : profil de côté (avec passages de roue) extrudé sur la largeur, arêtes adoucies */
      s = new T.Shape(); s.moveTo(-2.2, .26); s.lineTo(-1.74, .22); s.absarc(-1.34, .3, .4, PI, 0, true); s.lineTo(-.94, .22); s.lineTo(.98, .22);
      s.absarc(1.38, .3, .4, PI, 0, true); s.lineTo(1.78, .22); s.lineTo(2.12, .24); s.quadraticCurveTo(2.26, .26, 2.26, .45); s.lineTo(2.24, .62);
      s.quadraticCurveTo(2.2, .77, 1.9, .81); s.lineTo(1.0, .9); s.lineTo(-1.5, .94); s.lineTo(-2.05, .92); s.quadraticCurveTo(-2.24, .9, -2.25, .7);
      s.lineTo(-2.26, .4); s.quadraticCurveTo(-2.26, .26, -2.2, .26);
      met(extruder(s, EXC.depth, .08, .05), L.caisse, c);
      /* habitacle vitré */
      s = new T.Shape(); s.moveTo(1.02, .88); s.lineTo(.3, 1.36); s.lineTo(-1.0, 1.38); s.lineTo(-1.72, .9); s.lineTo(1.02, .88);
      met(extruder(s, 1.36, .07, .04), L.glace);
      /* toit, montants */
      s = new T.Shape(); s.moveTo(.36, 1.385); s.lineTo(.27, 1.44); s.lineTo(-.98, 1.455); s.lineTo(-1.08, 1.4); s.lineTo(.36, 1.385);
      met(extruder(s, 1.3, .07, .03), L.caisse, c);
      for (i = -1; i <= 1; i += 2) {
        met(barre(1.06, .88, .31, 1.38, .075, i * .715), L.caisse, c); met(barre(-1.0, 1.4, -1.76, .9, .075, i * .715), L.caisse, c);
        met(new T.BoxGeometry(.09, .5, .06).translate(-.3, 1.15, i * .73), L.caisse, c);
        met(new T.BoxGeometry(.1, .07, .16).translate(.86, .98, i * .95), L.caisse, c);                         // rétroviseurs
        met(new T.BoxGeometry(.07, .1, .38).translate(2.275, .63, i * .58), L.phare);
        met(new T.BoxGeometry(.07, .1, .42).translate(-2.285, .74, i * .56), L.feu);
        for (sx = 0; sx < 2; sx++) {
          g = new T.CylinderGeometry(.33, .33, .22, 20); g.rotateX(PI / 2); g.translate(sx ? 1.38 : -1.34, .27, i * .76); met(g, L.pneu);
          g = new T.CylinderGeometry(.2, .2, .235, 14); g.rotateX(PI / 2); g.translate(sx ? 1.38 : -1.34, .27, i * .76); met(g, L.jante);
        }
      }
    }
    voiture(15.2, 21.62, 0, 0x2a2e35, 1);          // anthracite
    voiture(21.3, 21.58, 0, 0xd9dcdf, .97);        // blanc nacré
    voiture(-14.6, 21.6, 0, 0x1c2c47, 1);          // bleu nuit
    voiture(3.4, 28.4, PI, 0x8d9299, .98);         // argent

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
    var caisseM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: .3, metalness: .45, vertexColors: true });
    var glaceM = new T.MeshStandardMaterial({ color: lin(0x0b0f16), roughness: .08, metalness: .6, envMapIntensity: 1.6 });
    var pneuM = new T.MeshStandardMaterial({ color: lin(0x111214), roughness: .85 });
    var phareM = new T.MeshStandardMaterial({ color: lin(0xdfe6ee), roughness: .15, metalness: .5, emissive: lin(0xfff1d6), emissiveIntensity: .12 });
    var feuM = new T.MeshStandardMaterial({ color: lin(0x5a0a0c), roughness: .25, emissive: lin(0xb01216), emissiveIntensity: .16 });
    var boisM = new T.MeshStandardMaterial({ color: lin(0x6e4a2c), roughness: .7 });
    var vitreM = new T.MeshStandardMaterial({ color: lin(0x8fb4c8), roughness: .06, metalness: .1, transparent: true, opacity: .28, depthWrite: false });
    var baliseM = new T.MeshBasicMaterial({ color: lin(0xff3b30) });

    /* ================= pose : une pièce fusionnée par matière ================= */
    poser(L.pave, mats.pave, 1); poser(L.route, mats.route, 1); poser(L.gazon, mats.gazon, 1); poser(L.beton, betonSol, 1); poser(L.pelouse, pelouse, 1);
    poser(L.marque, mats.marque, 0);
    poser(L.tronc, troncM, 2); poser(L.feuil, feuilM, 2);
    poser(L.tronc2, troncM, 0); poser(L.feuil2, feuilM, 1);
    poser(L.anthr, mats.anthr, 2); poser(L.inox, mats.inox, 2); poser(L.bois, boisM, 2); poser(L.fen, mats.fen, 0); poser(L.vitre, vitreM, 0);
    poser(L.caisse, caisseM, 2); poser(L.glace, glaceM, 2); poser(L.pneu, pneuM, 2); poser(L.jante, mats.inox, 0); poser(L.phare, phareM, 0); poser(L.feu, feuM, 0);
    poser(L.ville, mats.ville, 0); poser(L.balise, baliseM, 0);

    return { lumieres: lumieres };
  };
})();
