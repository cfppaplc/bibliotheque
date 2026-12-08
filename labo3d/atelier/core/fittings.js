/* =====================================================================
   Plomb3D.fittings — bibliothèque de tuyaux et raccords ABS/PVC paramétrés.
   F = Plomb3D.fittings.creer(R)   (l'app le fait ; les situations reçoivent ctx.F)
   Coordonnées : unités 3D (1 u = 2 po = 50,8 mm), plan z = 0, x → droite, y ↑.
   Points acceptés : THREE.Vector3 ou [x, y] ou [x, y, z].
   Chaque pièce est un « part » : au toucher, cercle rouge + nom québécois complet.
   Dimensions ABS annexe 40 et longueurs de pose (ASTM D3311) : spec §4.1.
   ===================================================================== */
var Plomb3D = (typeof Plomb3D !== 'undefined') ? Plomb3D : {};
(function (P) {
  'use strict';

  // DE, DI, emboîture (po) ; tubulaire 1-1/4 (laiton chromé) ; PVC d'égout BNQ 3624-130
  var DIMS = {
    '1-1/4': [1.660, 1.385, .68], '1-1/2': [1.900, 1.615, .69], '2': [2.375, 2.072, .75],
    '3': [3.500, 3.075, 1.50], '4': [4.500, 4.033, 1.75],
    'tub1-1/4': [1.25, 1.135, 0], 'tub1-1/2': [1.5, 1.37, 0], 'bnq3': [3.25, 3.03, 3, .16],
    '3/4': [.875, .785, 0, 0], '1/2': [.625, .545, 0, 0]
  };
  // Longueur de pose G (po) ≈ rayon d'axe — ASTM D3311-17 (spec §4.1)
  var G_COUDE = {
    court: { '1-1/4': 1.5625, '1-1/2': 1.75, '2': 2.3125, '3': 3.1875, '4': 3.875 },
    grand: { '1-1/4': 2.25, '1-1/2': 2.75, '2': 3.25, '3': 4.0625, '4': 4.9375 },
    '1/8': { '1-1/4': 1, '1-1/2': 1.125, '2': 1.5, '3': 1.75, '4': 2.1875 }
  };
  var NOM_DN = { '1-1/4': '1-1/4"', '1-1/2': '1-1/2"', '2': '2"', '3': '3"', '4': '4"', 'tub1-1/4': '1-1/4"', 'tub1-1/2': '1-1/2"', 'bnq3': '3" BNQ', '3/4': '3/4"', '1/2': '1/2"' };

  function creer(R) {
    var THREE = R.THREE, V = R.V, V2 = R.V2, M = R.mats, S = R.sec, RS = R.RS, U = .5;
    var vv = function (p) { return p && p.isVector3 ? p.clone() : V(p[0], p[1], p[2] || 0); };
    var specCache = {};
    /* spec(dn) → {n, R, ri, sock, rh} en unités 3D (rayon ext., rayon int., emboîture, rayon ext. du moyeu) */
    function spec(dn) {
      if (dn && dn.R) return dn;
      if (specCache[dn]) return specCache[dn];
      var d = DIMS[dn]; if (!d) throw new Error('Diamètre inconnu : ' + dn);
      var hubW = d[3] === undefined ? .18 : d[3];
      return (specCache[dn] = { dn: dn, n: NOM_DN[dn], R: d[0] / 2 * U, ri: d[1] / 2 * U, sock: d[2] * U, rh: (d[0] / 2 + hubW) * U });
    }

    /* ---------- Outils géométriques ---------- */
    function frame(p, d) {
      d = vv(d).normalize(); p = vv(p);
      var X = Math.abs(d.z) > .9 ? V(1, 0, 0) : V(d.y, -d.x, 0).normalize();
      var Z = new THREE.Vector3().crossVectors(X, d);
      return new THREE.Matrix4().makeBasis(X, d, Z).setPosition(p);
    }
    function band(pts, r0, r1, clampX) {
      var n = pts.length, pos = [], idx = [];
      [1, -1].forEach(function (s) {
        var b0 = pos.length / 3;
        for (var i = 0; i < n; i++) {
          var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1, nx = -ty / l * s, ny = tx / l * s;
          [r0, r1].forEach(function (r) { var x = pts[i].x + nx * r; if (clampX !== undefined) x = Math.min(x, clampX); pos.push(x, pts[i].y + ny * r, 0); });
        }
        for (i = 0; i < n - 1; i++) { var q = b0 + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
    }
    /* Pièce de révolution : profil fermé [[rayon, axial], …] → solide + arêtes CAD + faces de coupe */
    function lathe(prof, Mx, par, o) {
      o = o || {}; var mat = o.mat || M.fit, sec = o.sec === undefined ? S.B : o.sec, seg = o.seg || RS + 4;
      var pts = prof.map(function (p) { return V2(p[0], p[1]); }), cl = pts.concat([pts[0]]), dup = [];
      cl.forEach(function (p, i) { dup.push(p); if (i > 0 && i < cl.length - 1 && !o.lisse) dup.push(p.clone()); });   // lisse : surfaces arrondies (porcelaine)
      var g = new THREE.LatheGeometry(dup, seg); g.applyMatrix4(Mx); var m = new THREE.Mesh(g, mat); m.castShadow = true; par.add(m);
      if (o.edges !== false) { var eg = new THREE.EdgesGeometry(new THREE.LatheGeometry(cl, seg), 25); eg.applyMatrix4(Mx); par.add(new THREE.LineSegments(eg, M.edge)); }
      if (sec) [1, -1].forEach(function (s) { R.secMesh(R.shapeGeo(prof.map(function (p) { return [p[0] * s, p[1]]; })), sec, Mx, par); });
      return m;
    }
    /* Tuyau à paroi réelle le long d'une courbe */
    function pipeRun(curve, Pp, par, o) {
      o = o || {}; var mat = o.mat || M.pipe, sec = o.sec || S.A, segs = o.segs || 2, ri = o.ri || Pp.ri, Rr = o.R || Pp.R;
      [Rr, ri].forEach(function (r) { var m = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, r, RS, false), mat); m.castShadow = true; par.add(m); });
      R.secMesh(band(curve.getPoints(segs), ri, Rr), sec, null, par);
    }
    function endRing(p, dir, Pp, par, mat) {
      var m = new THREE.Mesh(new THREE.RingGeometry(Pp.ri, Pp.R, RS), mat || M.pipe);
      m.position.copy(vv(p)); m.quaternion.setFromUnitVectors(V(0, 0, 1), vv(dir).normalize()); par.add(m);
    }
    var hubProf = function (Pp) { return [[Pp.ri, -.12], [Pp.R, -.12], [Pp.rh, -.03], [Pp.rh, Pp.sock - .03], [Pp.rh - .03, Pp.sock], [Pp.R, Pp.sock], [Pp.R, 0], [Pp.ri, 0]]; };
    /* Emboîture (CF) : y = 0 au fond de l'emboîture, embouchure vers +dir */
    function hub(p, dir, Pp, par, M0) { var F = frame(p, dir); lathe(hubProf(Pp), M0 ? M0.clone().multiply(F) : F, par); }
    function boxPart(x0, x1, y0, y1, zd, mat, sec, par) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, zd * 2), mat); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); m.castShadow = true; m.receiveShadow = true; par.add(m);
      if (sec) R.secMesh(R.shapeGeo([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]), sec, null, par);
      return m;
    }
    /* Cylindre percé exactement là où passe le branchement (calcul colonne par colonne) */
    function holed(rad, hr, y0, y1, cl, par, Mx) {
      var dist = function (x, y, z) {
        var m = 1e9;
        for (var i = 0; i < cl.length - 1; i++) {
          var a = cl[i], b = cl[i + 1], ex = b.x - a.x, ey = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * ex + (y - a.y) * ey) / (ex * ex + ey * ey || 1))),
            dx = x - a.x - ex * t, dy = y - a.y - ey * t, d = dx * dx + dy * dy + z * z; if (d < m) m = d;
        }
        return Math.sqrt(m);
      };
      var NP = 72, NR = 5, N = 150, cols = [], ys = 0, yn = 0;
      for (var j = 0; j <= NP; j++) {
        var f = j / NP * Math.PI * 2, sx = Math.sin(f), cz = Math.cos(f), x = rad * sx, z = rad * cz, lo = null, hi = null;
        for (var s = 0; s <= N; s++) { var y = y0 + (y1 - y0) * s / N; if (dist(x, y, z) < hr) { if (lo === null) lo = y; hi = y; } }
        if (lo !== null) {
          var st = (y1 - y0) / N, ref = function (a, b) { for (var k = 0; k < 10; k++) { var mm = (a + b) / 2; if (dist(x, mm, z) < hr) a = mm; else b = mm; } return (a + b) / 2; };
          if (lo - st >= y0) lo = ref(lo, lo - st); if (hi + st <= y1) hi = ref(hi, hi + st); ys += lo + hi; yn += 2;
        }
        cols.push([x, z, sx, cz, lo, hi]);
      }
      var ym = yn ? ys / yn : (y0 + y1) / 2, pos = [], nor = [], idx = [], per = 2 * (NR + 1);
      cols.forEach(function (c) {
        var lo = c[4], hi = c[5]; if (lo === null) lo = hi = ym;
        [[y0, lo], [hi, y1]].forEach(function (ab) { for (var k = 0; k <= NR; k++) { pos.push(c[0], ab[0] + (ab[1] - ab[0]) * k / NR, c[1]); nor.push(c[2], 0, c[3]); } });
      });
      for (j = 0; j < NP; j++) [0, NR + 1].forEach(function (off) { for (var k = 0; k < NR; k++) { var a = j * per + off + k, b = a + per; idx.push(a, b, a + 1, b, b + 1, a + 1); } });
      var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); g.applyMatrix4(Mx);
      var m = new THREE.Mesh(g, M.fit); m.castShadow = true; par.add(m);
    }

    /* ================= Tuyaux ================= */
    /* tuyau(a, b, dn, {nom, role, mat, sec, par, bout:true}) — droit, de a à b */
    function tuyau(a, b, dn, o) {
      o = o || {}; var Pp = spec(dn), A = vv(a), B = vv(b);
      var nom = o.nom || (dn === 'bnq3' ? 'Tuyau PVC d\'égout BNQ 3"' : 'Tuyau ABS ' + Pp.n) + (o.role ? ' — ' + o.role : '');
      var g = R.part(nom, o.par);
      var mat = o.mat || (dn === 'bnq3' ? M.pvc : M.pipe), sec = o.sec || (dn === 'bnq3' ? S.V : S.A);
      pipeRun(new THREE.LineCurve3(A, B), Pp, g, { mat: mat, sec: sec });
      if (o.bout) endRing(B, B.clone().sub(A), Pp, g, mat);
      return { g: g, a: A, b: B, P: Pp, nom: nom };
    }
    /* tuyauCourbe(points, dn, {nom, mat, segs}) — le long d'une courbe Catmull-Rom */
    function tuyauCourbe(pts, dn, o) {
      o = o || {}; var Pp = spec(dn), cu = new THREE.CatmullRomCurve3(pts.map(vv), false, 'centripetal');
      var g = R.part(o.nom || 'Tuyau ABS ' + Pp.n, o.par);
      pipeRun(cu, Pp, g, { mat: o.mat || M.pipe, sec: o.sec || S.A, segs: o.segs || 64 });
      return { g: g, curve: cu, P: Pp, a: vv(pts[0]), b: vv(pts[pts.length - 1]) };
    }

    /* ================= Coudes =================
       coude(c, d1, d2, dn, {rayon:'court'|'grand'|'1/8'|nombre(u), nom, par})
       c = intersection des axes ; d1 = sens d'arrivée de l'écoulement, d2 = sens de sortie.
       Renvoie {g, p1, p2 (fonds d'emboîture), pts (axe)}. */
    function coude(c, d1, d2, dn, o) {
      o = o || {}; var Pp = spec(dn); d1 = vv(d1).normalize(); d2 = vv(d2).normalize(); c = vv(c);
      var type = typeof o.rayon === 'number' ? null : (o.rayon || 'court');
      var rad = typeof o.rayon === 'number' ? o.rayon : (G_COUDE[type][dn] || 1.2 * Pp.R * 2 / U) * U;
      var nom = o.nom || (type === 'grand' ? 'Coude 1/4 grand rayon ABS ' : type === '1/8' ? 'Coude 1/8 ABS ' : 'Coude 1/4 court ABS ') + Pp.n + ' CF';
      var g = R.part(nom, o.par);
      var p1 = c.clone().addScaledVector(d1, -rad), p2 = c.clone().addScaledVector(d2, rad), cu = new THREE.QuadraticBezierCurve3(p1, c.clone(), p2);
      pipeRun(cu, Pp, g, { mat: M.fit, sec: S.B, segs: 24 }); hub(p1, d1.clone().negate(), Pp, g); hub(p2, d2, Pp, g);
      return { g: g, p1: p1, p2: p2, entree: p1, sortie: p2, pts: cu.getPoints(10), rayon: rad, nom: nom };
    }

    /* ================= Té, té sanitaire, Y =================
       te(o, axe, cote, dn, dnb, {sorte:'te'|'sanitaire'|'Y', sweep, nom, par})
       o = intersection des axes ; axe = sens du corps (« haut » local) ; cote = côté où sort le branchement.
       sanitaire : branchement courbé vers le bas (vers -axe) ; Y : branchement à 45° vers +axe.
       Renvoie {g, M, cl (axe du branchement, monde), branche (embouchure), haut, bas, Hu, Hd}. */
    function te(o, axe, cote, dn, dnb, opt) {
      opt = opt || {}; var Pp = spec(dn), Pb = spec(dnb || dn), kind = opt.sorte || 'te';
      var nom = opt.nom || (kind === 'Y' ? '« Y » ABS ' + (Pb === Pp ? Pp.n : Pp.n.replace('"', '') + '" x ' + Pp.n + ' x ' + Pb.n) + ' CF'
        : (kind === 'sanitaire' ? 'Té sanitaire ABS ' : 'Té ABS ') + Pp.n + ' x ' + Pp.n + ' x ' + Pb.n + ' CF');
      var g = R.part(nom, opt.par); var d = vv(axe).normalize(); o = vv(o);
      var X = vv(cote).normalize().negate(), Z = new THREE.Vector3().crossVectors(X, d), Mx = new THREE.Matrix4().makeBasis(X, d, Z).setPosition(o);
      var Rr = Pp.R, ri = Pp.ri, rb = Pb.R, rbi = Pb.ri, cl = [], Hu, Hd, u, k;
      if (kind === 'sanitaire') {
        var sweep = opt.sweep || .9, xe = -(ri - rbi), xa = xe - sweep, xs = Math.min(-(Rr + .15), xa - .06); u = V(-1, 0); cl.push(V(xs, 0));
        for (k = 0; k <= 16; k++) { var t = k / 16 * Math.PI / 2; cl.push(V(xa + sweep * Math.sin(t), -sweep * (1 - Math.cos(t)))); }
        Hu = rb + .2; Hd = sweep + .2;
      } else if (kind === 'Y') {
        u = V(-Math.SQRT1_2, Math.SQRT1_2); var L = 2.86 * Math.max(Rr, rb * 1.1);
        for (k = 0; k <= 8; k++) cl.push(u.clone().multiplyScalar(L * (1 - k / 8)));
        Hu = Rr + rb * Math.SQRT2 + .15; Hd = rb * Math.SQRT2 + .1;
      } else {
        u = V(-1, 0); var L2 = Rr + .15; for (k = 0; k <= 6; k++) cl.push(V(-L2 * (1 - k / 6), 0)); Hu = Hd = rb + .15;
      }
      holed(Rr, rb, -Hd, Hu, cl, g, Mx); holed(ri, rbi, -Hd, Hu, cl, g, Mx);
      var curve = new THREE.CatmullRomCurve3(cl);
      [[rb, Rr], [rbi, ri]].forEach(function (rr) {
        var tg = new THREE.TubeGeometry(curve, 48, rr[0], RS, false), p = tg.attributes.position;
        for (var i = 0; i < p.count; i++) { var z = p.getZ(i), w = rr[1] * rr[1] - z * z; if (w > 0 && p.getX(i) > -Math.sqrt(w)) p.setX(i, -Math.sqrt(w)); }
        tg.applyMatrix4(Mx); var m = new THREE.Mesh(tg, M.fit); m.castShadow = true; g.add(m);
      });
      var n = cl.length, BH = [], BL = [];
      for (var i = 0; i < n; i++) {
        var a = cl[Math.max(0, i - 1)], b = cl[Math.min(n - 1, i + 1)], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1, nx = -ty / l, ny = tx / l;
        BH.push(V(cl[i].x + nx * rbi, cl[i].y + ny * rbi)); BL.push(V(cl[i].x - nx * rbi, cl[i].y - ny * rbi));
      }
      var wall = function (B, Hy) {
        var out = [], on = false;
        for (var i = 0; i < B.length; i++) {
          var p = B[i], q;
          if (!on) { if (p.x < -Rr) continue; on = true; if (i > 0) { q = B[i - 1]; var t = (-Rr - q.x) / (p.x - q.x); out.push(V(-Rr, q.y + (p.y - q.y) * t)); } }
          if (p.x >= -ri) { q = B[i - 1] || p; var t2 = (-ri - q.x) / ((p.x - q.x) || 1); out.push(V(-ri, q.y + (p.y - q.y) * t2)); break; }
          out.push(p);
        }
        var last = out[out.length - 1]; if (last && last.x < -ri - 1e-4) out.push(V(-ri, last.y));
        return [V(-Rr, Hy), V(-ri, Hy)].concat(out.reverse());
      };
      [[[ri, -Hd], [Rr, -Hd], [Rr, Hu], [ri, Hu]], wall(BL, -Hd), wall(BH, Hu)].forEach(function (a) { R.secMesh(R.shapeGeo(a), S.B, Mx, g); });
      R.secMesh(band(cl, rbi, rb, -Rr), S.B, Mx, g);
      hub(V(0, Hu), V(0, 1), Pp, g, Mx); hub(V(0, -Hd), V(0, -1), Pp, g, Mx); hub(cl[0], u, Pb, g, Mx);
      var toW = function (p) { return p.clone().applyMatrix4(Mx); };
      return { g: g, M: Mx, cl: cl.map(toW), cl0: cl[0], u: u, branche: toW(cl[0]), mouth: toW(cl[0]),
        haut: o.clone().addScaledVector(d, Hu), bas: o.clone().addScaledVector(d, -Hd), Hu: Hu, Hd: Hd, nom: nom };
    }
    var teSanitaire = function (o, axe, cote, dn, dnb, opt) { return te(o, axe, cote, dn, dnb, Object.assign({}, opt, { sorte: 'sanitaire' })); };
    var y45 = function (o, axe, cote, dn, dnb, opt) { return te(o, axe, cote, dn, dnb, Object.assign({}, opt, { sorte: 'Y' })); };
    var teVentilation = function (o, axe, cote, dn, dnb, opt) {
      return te(o, axe, cote, dn, dnb, Object.assign({ nom: 'Té ABS ' + spec(dn).n + ' x ' + spec(dn).n + ' x ' + spec(dnb).n + ' CF (té de ventilation)' }, opt, { sorte: 'te' }));
    };

    /* ================= Regard de nettoyage =================
       regardDansBranche(teHandle, dn) : bouchon « CM » inséré dans la branche d'un Y / té (comme au pied de colonne).
       regard(o, axe, cote, dn) : té de nettoyage autonome (té + bouchon fileté sur la branche). */
    function regardDansBranche(t, dn, o) {
      o = o || {}; var Pp = spec(dn), Mx = t.M.clone().multiply(frame(t.cl0, t.u)), s = Pp.sock;
      var g = R.part(o.nom || 'Regard de nettoyage ABS ' + Pp.n + ' CM', o.par);
      lathe([[Pp.ri, 0], [Pp.R, 0], [Pp.R, s], [Pp.rh + .04, s], [Pp.rh + .04, s + .35], [0, s + .35], [0, s + .2], [Pp.ri, s + .2]], Mx, g);
      lathe([[0, s + .35], [Pp.R * .42, s + .35], [Pp.R * .42, s + .62], [0, s + .62]], Mx, g, { seg: 4 });
      return { g: g };
    }
    function regard(o, axe, cote, dn, opt) {
      opt = opt || {}; var t = te(o, axe, cote, dn, dn, { sorte: opt.sorte || 'te', nom: 'Té de nettoyage ABS ' + spec(dn).n + ' CF', par: opt.par });
      var b = regardDansBranche(t, dn, opt); return Object.assign({}, t, { bouchon: b });
    }
    /* Bouchon d'extrémité (bouchon d'essai / colonne fermée) : emboîture fermée en p, ouverte vers -dir */
    function bouchon(p, dir, dn, o) {
      o = o || {}; var Pp = spec(dn), g = R.part(o.nom || 'Bouchon ABS ' + Pp.n + ' CF', o.par);
      lathe([[0, -.12 - .2], [Pp.rh, -.12 - .2], [Pp.rh, Pp.sock], [Pp.R, Pp.sock], [Pp.R, -.12], [0, -.12]], frame(p, vv(dir).negate()), g);
      return { g: g };
    }

    /* ================= Siphons =================
       siphonP({entree:[x, yHaut], dn:'1-1/2', gardeMm:50, sens:+1|-1, nom, ecrous:true})
       Branche d'entrée verticale en x, U, branche de sortie, coude vers l'horizontale, emboîture CF.
       Renvoie {g, curve, pts, P, dipY, weirY, sortie (fond d'emboîture), yo, entreeHaut, gardeMm}. */
    /* Géométrie d'un siphon en P sans le dessiner : {sortie, yo} (utile pour décrire un réseau en données). */
    function siphonPGeom(o) {
      o = o || {}; var Pp = spec(o.dn || '1-1/2'), e = vv(o.entree || [0, 10]), sx = o.sens || 1, k = Pp.R / .475;
      var Ru = .875 * k, rb = .55 * k, yo = e.y - 2.1 * Pp.R; return { sortie: V(e.x + sx * (2 * Ru + rb + .45 * k), yo), yo: yo };
    }
    function siphonP(o) {
      o = o || {}; var dn = o.dn || '1-1/2', Pp = spec(dn), e = vv(o.entree || [0, 10]), sx = o.sens || 1, k = Pp.R / .475;
      var garde = (o.gardeMm || 50) / P.U_MM, Ru = .875 * k, rb = .55 * k, yo = e.y - 2.1 * Pp.R;
      var weir = yo - Pp.ri, dip = weir - garde, yb = dip - Pp.ri, ucy = yb + Ru, x0 = e.x, pts = [];
      var X = function (dx) { return x0 + sx * dx; };
      for (var y = e.y; y > ucy + .01; y -= .25) pts.push(V(X(0), y));
      for (var i = 0; i <= 16; i++) { var a = Math.PI + i / 16 * Math.PI; pts.push(V(X(Ru + Ru * Math.cos(a)), ucy + Ru * Math.sin(a))); }
      var ytop = Math.max(ucy + .12, yo - rb - .2); pts.push(V(X(2 * Ru), ytop));
      for (i = 0; i <= 10; i++) { var b = Math.PI - i / 10 * Math.PI / 2; pts.push(V(X(2 * Ru + rb + rb * Math.cos(b)), yo - rb + rb * Math.sin(b))); }
      var xo = 2 * Ru + rb + .45 * k; pts.push(V(X(xo), yo));
      var curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
      var nom = o.nom || 'Un siphon ABS ' + Pp.n + ' CF', g = R.part(nom, o.par);
      pipeRun(curve, Pp, g, { mat: o.mat || M.fit, sec: S.B, segs: 160 }); hub(V(X(xo), yo), V(sx, 0), Pp, g);
      lathe([[Pp.R, ucy - .085], [Pp.R + .07, ucy - .085], [Pp.R + .07, ucy + .175], [Pp.R, ucy + .175]], frame(V(X(2 * Ru), 0), V(0, 1)), g);
      if (o.ecrous !== false) {
        lathe([[Pp.R + .01, ucy + .415], [Pp.R + .21, ucy + .415], [Pp.R + .24, ucy + .375], [Pp.R + .24, ucy - .065], [Pp.R + .21, ucy - .105], [Pp.R + .09, ucy - .105], [Pp.R + .09, ucy + .295], [Pp.R + .01, ucy + .295]],
          frame(V(X(2 * Ru), 0), V(0, 1)), R.part('Écrou union du siphon ABS ' + Pp.n, o.par));
        var T = spec('tub1-1/4'), gN = R.part('Écrou coulissant ' + Pp.n + ' + rondelle de réduction ' + Pp.n + ' x 1-1/4"', o.par), I = frame(V(x0, 0), V(0, 1)), yt = e.y;
        lathe([[T.R + .01, yt + .12], [Pp.R + .17, yt + .12], [Pp.R + .2, yt + .08], [Pp.R + .2, yt - .4], [Pp.R + .17, yt - .44], [Pp.R + .02, yt - .44], [Pp.R + .02, yt + .04], [T.R + .01, yt + .04]], I, gN);
        lathe([[T.R, yt + .04], [Pp.R, yt + .04], [Pp.R, yt], [Pp.ri, yt - .14], [T.R, yt - .14]], I, gN, { mat: M.rubber, sec: S.G, edges: false });
      }
      return { g: g, curve: curve, pts: pts, P: Pp, dipY: dip, weirY: weir, sortie: V(X(xo), yo), yo: yo, entreeHaut: e, gardeMm: o.gardeMm || 50, nom: nom, sens: sx };
    }
    /* siphonS({entree, dn, gardeMm, chute (u), sens}) — sortie verticale vers le bas après la couronne. */
    function siphonS(o) {
      o = o || {}; var dn = o.dn || '1-1/2', Pp = spec(dn), e = vv(o.entree || [0, 10]), sx = o.sens || 1, k = Pp.R / .475;
      var garde = (o.gardeMm || 50) / P.U_MM, Ru = .875 * k, x0 = e.x, pts = [], X = function (dx) { return x0 + sx * dx; };
      var ucy = e.y - 2.6 * k, dip = ucy - Ru + Pp.ri, yc = dip + garde + Pp.ri - Ru, weir = yc + Ru - Pp.ri;
      for (var y = e.y; y > ucy + .01; y -= .25) pts.push(V(X(0), y));
      for (var i = 0; i <= 16; i++) { var a = Math.PI + i / 16 * Math.PI; pts.push(V(X(Ru + Ru * Math.cos(a)), ucy + Ru * Math.sin(a))); }
      for (i = 0; i <= 16; i++) { var b = Math.PI - i / 16 * Math.PI; pts.push(V(X(3 * Ru + Ru * Math.cos(b)), yc + Ru * Math.sin(b))); }
      var ybas = yc - (o.chute === undefined ? 2.5 : o.chute); pts.push(V(X(4 * Ru), ybas));
      var curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), nom = o.nom || 'Siphon en S ABS ' + Pp.n, g = R.part(nom, o.par);
      pipeRun(curve, Pp, g, { mat: M.fit, sec: S.B, segs: 160 }); hub(V(X(4 * Ru), ybas), V(0, -1), Pp, g);
      return { g: g, curve: curve, pts: pts, P: Pp, dipY: dip, weirY: weir, sortie: V(X(4 * Ru), ybas), gardeMm: o.gardeMm || 50, nom: nom, sens: sx };
    }
    /* siphonCloche({centre:[x, yFond]}) — siphon à cloche (interdit, 2.2.3.1 4)). Cuve + tuyau central + cloche renversée.
       Renvoie {g, niveauY (débordement du tuyau central), clocheBasY, sortie, rayonCuve}. */
    function siphonCloche(o) {
      o = o || {}; var c = vv(o.centre || [0, 0]), g = R.part(o.nom || 'Siphon à cloche (avaloir à cloche)', o.par), I = frame(V(c.x, 0), V(0, 1));
      var y0 = c.y, Rc = 1.6, H = 2.2, rp = spec('1-1/2');
      lathe([[rp.R, y0], [Rc + .12, y0], [Rc + .12, y0 + H], [Rc, y0 + H], [Rc, y0 + .12], [rp.R, y0 + .12]], I, g);                      // cuve
      lathe([[rp.ri, y0 - 1.2], [rp.R, y0 - 1.2], [rp.R, y0 + 1.5], [rp.ri, y0 + 1.5]], I, g, { mat: M.pipe, sec: S.A });                  // tuyau central (sortie)
      lathe([[1.0, y0 + .8], [1.08, y0 + .8], [1.08, y0 + H + .05], [Rc + .1, y0 + H + .05], [Rc + .1, y0 + H + .15], [0, y0 + H + .15], [0, y0 + H + .05], [1.0, y0 + H + .05]], I,
        R.part('Cloche amovible (grille du siphon à cloche)', o.par), { mat: M.metal, sec: S.G });
      return { g: g, niveauY: y0 + 1.5, clocheBasY: y0 + .8, fondY: y0 + .12, sortie: V(c.x, y0 - 1.2), rayonCuve: Rc, rayonTuyau: rp.R, rayonCloche: 1.04, gardeMm: (1.5 - .8) * P.U_MM };
    }
    /* siphonTambour({centre:[x, yFond], dn:'1-1/2'}) — siphon à tambour 4 po (interdit sauf intercepteur, 2.2.3.1 5)).
       Entrée basse à gauche, sortie haute à droite, couvercle vissé. */
    function siphonTambour(o) {
      o = o || {}; var c = vv(o.centre || [0, 0]), Pp = spec(o.dn || '1-1/2'), T = spec('4'), I = frame(V(c.x, 0), V(0, 1)), H = 3.4, y0 = c.y;
      var g = R.part(o.nom || 'Siphon à tambour 4" (couvercle vissé)', o.par);
      lathe([[0, y0], [T.R, y0], [T.R, y0 + H], [T.ri, y0 + H], [T.ri, y0 + .12], [0, y0 + .12]], I, g);
      lathe([[0, y0 + H], [T.rh + .05, y0 + H], [T.rh + .05, y0 + H + .3], [0, y0 + H + .3]], I, R.part('Couvercle vissé du siphon à tambour', o.par), { mat: M.metal, sec: S.G });
      var yin = y0 + .7, yout = y0 + H - .7;
      return { g: g, entree: V(c.x - T.R, yin), sortie: V(c.x + T.R, yout), niveauY: yout - Pp.ri, fondY: y0 + .12, rayon: T.ri, yIn: yin, yOut: yout, P: Pp };
    }

    /* ================= Transitions, toit, supports ================= */
    /* adaptateurBNQ(p, dir) : ABS 3" CM (dans un raccord ABS) × 3" CF BNQ (reçoit le PVC d'égout). Renvoie {bout} = fond de l'emboîture BNQ. */
    function adaptateurBNQ(p, dir, o) {
      o = o || {}; var P3 = spec('3'), PB = spec('bnq3'), s1 = P3.sock, s2 = s1 + .25 + PB.sock, rhB = PB.R + .09; dir = vv(dir).normalize();
      lathe([[P3.ri, 0], [P3.R, 0], [P3.R, s1], [rhB, s1 + .1], [rhB, s2], [PB.R, s2], [PB.R, s1 + .25], [P3.ri, s1 + .25]], frame(p, dir), R.part(o.nom || 'Adaptateur ABS 3" CM x 3" CF BNQ', o.par));
      return { bout: vv(p).addScaledVector(dir, s1 + .25) };
    }
    /* solin(x, yToit, dn) : solin de toit (plaque + collet en néoprène) */
    function solin(x, y, dn, o) {
      o = o || {}; var Pp = spec(dn || '3'), hc = o.collet === undefined ? 2.7 : o.collet;   // hauteur du collet (u) ; bas pour une sortie courte
      lathe([[Pp.R + .01, y], [Pp.R * 3, y], [Pp.R * 3, y + .05], [Pp.R * 1.6, y + .08], [Pp.R + .12, y + Math.max(.2, hc - .3)], [Pp.R + .12, y + hc], [Pp.R + .01, y + hc]],
        frame(V(x, 0), V(0, 1)), R.part(o.nom || 'Solin de toit ' + Pp.n + ' (plaque + collet en néoprène)', o.par), { mat: M.metal, sec: S.G });
    }
    /* colletColonne(x, y, dn) : collet de colonne appuyé sur la dalle */
    function colletColonne(x, y, dn, o) {
      o = o || {}; var Pp = spec(dn || '3'), g = R.part(o.nom || 'Collet de colonne ABS ' + Pp.n + ' (support sur la dalle)', o.par);
      lathe([[Pp.R + .01, y], [Pp.R + .16, y], [Pp.R + .16, y + .45], [Pp.R + .01, y + .45]], frame(V(x, 0), V(0, 1)), g, { mat: M.metal, sec: S.G });
      boxPart(x - Pp.R - 2.6, x - Pp.R - .1, y, y + .22, .2, M.metal, S.G, g); boxPart(x + Pp.R + .1, x + Pp.R + 2.6, y, y + .22, .2, M.metal, S.G, g);
      return { g: g };
    }
    /* courroie(p, dn, yAppui) : collier/courroie perforée qui soutient un tuyau horizontal depuis le haut */
    function courroie(p, dn, yAppui, o) {
      o = o || {}; var Pp = spec(dn), q = vv(p), g = R.part(o.nom || 'Courroie de support (collier perforé)', o.par);
      var t = new THREE.Mesh(new THREE.TorusGeometry(Pp.R + .04, .035, 8, 24), M.metal); t.position.copy(q); g.add(t);
      if (yAppui !== undefined) boxPart(q.x - .06, q.x + .06, q.y + Pp.R, yAppui, .06, M.metal, null, g);
      return { g: g };
    }

    /* ================= Supports ================= */
    var feuTex = null;
    function texFeuillard() {   // feuillard perforé : bande métallique à trous
      if (feuTex) return feuTex;
      var c = document.createElement('canvas'); c.width = 16; c.height = 64; var g = c.getContext('2d');
      g.fillStyle = '#9aa1a8'; g.fillRect(0, 0, 16, 64); g.fillStyle = '#2b3136';
      for (var y = 6; y < 64; y += 16) { g.beginPath(); g.arc(8, y, 3.2, 0, Math.PI * 2); g.fill(); }
      feuTex = new THREE.CanvasTexture(c); feuTex.wrapS = feuTex.wrapT = THREE.RepeatWrapping; feuTex.userData = feuTex.userData || {}; feuTex.userData.shared = true; return feuTex;
    }
    /* feuillard(p, dn, yAppui) : courroie perforée (« strap ») qui fait une boucle sous le tuyau horizontal et monte se visser à la structure */
    function feuillard(p, dn, yAppui, o) {
      o = o || {}; var Pp = spec(dn), q = vv(p), g = R.part(o.nom || 'Feuillard perforé (courroie de support) — tuyau ' + Pp.n, o.par);
      var t = texFeuillard().clone(); t.needsUpdate = true; t.repeat.set(1, Math.max(1, (yAppui - q.y) / .5));
      var mat = R.cm(new THREE.MeshStandardMaterial({ map: t, metalness: .5, roughness: .45 })), w = .22;
      var boucle = new THREE.Mesh(new THREE.TorusGeometry(Pp.R + .03, .03, 6, 28, Math.PI), mat); boucle.rotation.z = Math.PI; boucle.rotation.y = Math.PI / 2; boucle.position.copy(q); boucle.scale.set(1, 1, w / .06); g.add(boucle);
      [-1, 1].forEach(function (sz) {
        var b = new THREE.Mesh(new THREE.BoxGeometry(.035, yAppui - q.y, w), mat); b.position.set(q.x, (yAppui + q.y) / 2, sz * (Pp.R + .03)); b.castShadow = true; g.add(b);
      });
      return { g: g };
    }
    /* crochet(p, dn, yAppui) : support suspendu (tige filetée + étrier) sous une solive ou une dalle */
    function crochet(p, dn, yAppui, o) {
      o = o || {}; var Pp = spec(dn), q = vv(p), g = R.part(o.nom || 'Support suspendu (tige filetée + étrier) — tuyau ' + Pp.n, o.par);
      var et = new THREE.Mesh(new THREE.TorusGeometry(Pp.R + .05, .045, 8, 28), M.metal); et.position.copy(q); et.rotation.y = Math.PI / 2; g.add(et);
      var tige = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, yAppui - q.y - Pp.R, 10), M.metal); tige.position.set(q.x, (yAppui + q.y + Pp.R) / 2, 0); tige.castShadow = true; g.add(tige);
      var plaque = new THREE.Mesh(new THREE.BoxGeometry(.6, .08, .6), M.metal); plaque.position.set(q.x, yAppui - .04, 0); g.add(plaque);
      return { g: g };
    }
    /* brideColonne(x, y, dn) : bride de colonne (« riser clamp ») appuyée sur le plancher — alias de colletColonne */
    var brideColonne = function (x, y, dn, o) { return colletColonne(x, y, dn, Object.assign({ nom: 'Bride de colonne ABS ' + spec(dn || '3').n + ' (riser clamp) appuyée sur le plancher' }, o || {})); };

    /* ================= Bâtiment ================= */
    function sol(y, o) {
      o = o || {}; var gm = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShadowMaterial({ opacity: .08 }));
      gm.rotation.x = -Math.PI / 2; gm.position.y = y; gm.receiveShadow = true; gm.userData.fond = true; (o.par || R.root).add(gm);
      var gr = new THREE.GridHelper(120, 60, 0xc9d0d6, 0xdde2e6); gr.position.y = y + .01; gr.material.transparent = true; gr.material.opacity = .7; gr.userData.fond = true; (o.par || R.root).add(gr);
    }
    /* dalle(y, épaisseur, x0, x1, trous:[{x, r}]) — plancher en coupe (bleu hachuré) */
    function dalle(y, t, x0, x1, trous, o) {
      o = o || {}; var par = o.par || R.root, m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, t, 18), M.slab);
      m.position.set((x0 + x1) / 2, y - t / 2, 0); m.receiveShadow = true; m.userData.fond = true; par.add(m);
      var seg = [[x0, x1]]; (trous || []).forEach(function (h) {
        var out = []; seg.forEach(function (s) { if (h.x - h.r > s[0]) out.push([s[0], Math.min(s[1], h.x - h.r)]); if (h.x + h.r < s[1]) out.push([Math.max(s[0], h.x + h.r), s[1]]); }); seg = out;
      });
      seg.forEach(function (s) { R.secMesh(R.shapeGeo([[s[0], y - t], [s[1], y - t], [s[1], y], [s[0], y]]), S.S, null, par).userData.fond = true; });
    }
    /* toit(y, épaisseur, x0, x1, trous) — toit plat en coupe ; neige(y, hauteur, x0, x1) */
    function toit(y, t, x0, x1, trous, o) {
      o = o || {}; var g = R.part(o.nom || 'Toit (pontage et membrane)', o.par); g.userData.fond = true; var seg = [[x0, x1]];
      (trous || []).forEach(function (h) { var out = []; seg.forEach(function (s) { if (h.x - h.r > s[0]) out.push([s[0], h.x - h.r]); if (h.x + h.r < s[1]) out.push([h.x + h.r, s[1]]); }); seg = out; });
      seg.forEach(function (s) { boxPart(s[0], s[1], y - t, y, 9, M.roof, S.D, g); });
      return { g: g };
    }
    function neige(y, h, x0, x1, trous, o) {
      o = o || {}; var g = R.part(o.nom || 'Neige accumulée sur le toit', o.par); g.userData.fond = true; var seg = [[x0, x1]];
      (trous || []).forEach(function (q) { var out = []; seg.forEach(function (s) { if (q.x - q.r > s[0]) out.push([s[0], q.x - q.r]); if (q.x + q.r < s[1]) out.push([q.x + q.r, s[1]]); }); seg = out; });
      seg.forEach(function (s) { boxPart(s[0], s[1], y, y + h, 9, M.snow, S.G, g); });
      return { g: g };
    }
    /* mur(x0, x1, y0, y1) — cloison en coupe (gris hachuré) */
    function mur(x0, x1, y0, y1, o) { o = o || {}; var g = R.part(o.nom || 'Mur (montants et gypse)', o.par); g.userData.fond = true; boxPart(x0, x1, y0, y1, 6, M.counter, S.G, g); return { g: g }; }

    /* ================= Appareils ================= */
    /* lavabo({x, y}) — vasque, comptoir, robinet, bonde, tuyau d'about. y = décalage vertical
       (dessus du comptoir à 15,85 + y). Renvoie {inn (profil intérieur), x, debordementY, aboutBas, siphonHaut, fondY}. */
    function lavabo(o) {
      o = o || {}; var x = o.x || 0, dy = o.y || 0, I = frame(V(x, 0), V(0, 1)), par = o.par;
      var inn = [], outC = [];
      for (var k = 0; k <= 14; k++) { var a = k / 14 * Math.PI / 2; inn.push([.45 + 3 * Math.sin(a), 13.55 + dy + 2.4 * (1 - Math.cos(a))]); outC.push([.55 + 3.1 * Math.sin(a), 13.4 + dy + 2.45 * (1 - Math.cos(a))]); }
      lathe(inn.concat([[3.75, 16.1 + dy], [4.05, 16.1 + dy], [4.15, 16 + dy], [4.15, 15.85 + dy], [3.7, 15.85 + dy]], outC.slice().reverse()), I, R.part('Lavabo (vasque en porcelaine)', par), { mat: M.ceram, sec: S.G, seg: 48 });
      var gC = R.part('Comptoir', par), sh = new THREE.Shape([V2(-4.8, -6.5), V2(4.8, -6.5), V2(4.8, 3), V2(-4.8, 3)]), hp = new THREE.Path();
      hp.absarc(0, 0, 3.8, 0, Math.PI * 2, true); sh.holes.push(hp);
      var eg = new THREE.ExtrudeGeometry(sh, { depth: .75, bevelEnabled: false, curveSegments: 48 }); eg.rotateX(Math.PI / 2); eg.translate(x, 15.85 + dy, 0);
      var mc = new THREE.Mesh(eg, M.counter); mc.castShadow = mc.receiveShadow = true; gC.add(mc);
      [[-4.8, -3.8], [3.8, 4.8]].forEach(function (ab) { R.secMesh(R.shapeGeo([[x + ab[0], 15.1 + dy], [x + ab[1], 15.1 + dy], [x + ab[1], 15.85 + dy], [x + ab[0], 15.85 + dy]]), S.G, null, gC); });
      var gR = R.part('Robinet de lavabo', par), fz = -5;
      lathe([[0, 15.85 + dy], [.42, 15.85 + dy], [.42, 15.97 + dy], [.3, 16.12 + dy], [.26, 17.6 + dy], [.31, 17.78 + dy], [0, 17.78 + dy]], frame(V(x, 0, fz), V(0, 1)), gR, { mat: M.chrome, sec: null, edges: false });
      var sp = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(V(x, 17.35 + dy, fz + .15), V(x, 18.7 + dy, -3.7), V(x, 18.05 + dy, -2.7)), 24, .15, 16), M.chrome); gR.add(sp);
      var ae = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .32, 20), M.chrome); ae.position.set(x, 17.88 + dy, -2.7); gR.add(ae);
      var lv = new THREE.Mesh(new THREE.CylinderGeometry(.07, .09, 1.3, 12), M.chrome); lv.position.set(x, 18.15 + dy, fz - .45); lv.rotation.x = -.9; gR.add(lv);
      var T = spec('tub1-1/4');
      lathe([[T.ri, 12.45 + dy], [T.R + .04, 12.45 + dy], [T.R + .04, 13.3 + dy], [.5, 13.38 + dy], [.5, 13.52 + dy], [.72, 13.55 + dy], [.7, 13.64 + dy], [.36, 13.64 + dy], [.32, 13.56 + dy], [T.ri, 13.5 + dy]], I, R.part('Drain mécanique (bonde) de lavabo', par), { mat: M.chrome, sec: S.G });
      lathe([[.37, 13.05 + dy], [.8, 13.05 + dy], [.8, 13.3 + dy], [.37, 13.3 + dy]], I, R.part('Écrou de blocage du drain', par), { mat: M.chrome, sec: S.G });
      tuyau(V(x, 12.45 + dy), V(x, 9.8 + dy), 'tub1-1/4', { nom: 'Tuyau d\'about 1-1/4" (laiton chromé)', mat: M.chrome, sec: S.G, par: par });
      return { inn: inn, x: x, dy: dy, debordementY: 16.1 + dy, fondY: 13.55 + dy, aboutBas: V(x, 9.8 + dy), siphonHaut: 10 + dy, robinet: V(x, 17.7 + dy, -2.7) };
    }
    /* toilette({x, y, nom, alimentation}) — toilette (W.-C.) à cuvette allongée, style rendu CAD de fabricant.
       Sortie verticale au plancher en (x, y) (centre de la bride, raccord 3"), réservoir côté +x, mur à x + 5,6 (≈ 12 po de
       dégagement au centre de la sortie). Porcelaine modelée par profils lisses ; siphon intégré visible en coupe ;
       bride de plancher + anneau de cire + boulons ; siège, couvercle levé ; alimentation chromée au mur (facultative).
       Renvoie {sortie, x, y, niveauEauY, mur}. */
    function toilette(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, SX = 1.3, cx = x - 3.0;
      var Mb = new THREE.Matrix4().makeScale(SX, 1, 1).setPosition(V(cx, y, 0));                  // cuvette elliptique
      var Mp = new THREE.Matrix4().makeScale(1.45, 1, 1).setPosition(V(x - 1.2, y, 0));             // pied galbé
      var opt = { mat: M.ceram, sec: S.G, seg: 48, lisse: true };
      var g = R.part(o.nom || 'Toilette (W.-C.) — cuvette allongée en porcelaine', par);
      // cuvette : coque ouverte au fond (gorge vers le siphon intégré), rebord roulé
      var inner = [[.44, 3.85], [.62, 4.05], [1.1, 4.3], [1.6, 4.75], [2.2, 5.5], [2.8, 6.6], [2.95, 7.35]];
      lathe(inner.concat([[3.1, 7.62], [3.45, 7.5], [3.47, 7.25], [3.3, 6.7], [2.95, 5.6], [2.2, 4.4], [1.2, 3.75], [.75, 3.55], [.44, 3.55]]), Mb, g, opt);
      // pied galbé (coque mince : on voit le siphon intégré en coupe)
      lathe([[1.78, 0], [2.0, 0], [2.05, .12], [1.85, .6], [1.45, 1.6], [1.3, 2.6], [1.45, 3.4], [1.7, 3.8], [1.48, 3.8], [1.25, 3.4], [1.08, 2.6], [1.23, 1.6], [1.63, .6], [1.78, .12]], Mp, g, opt);
      // siphon intégré, tracé lisible : gorge (sous la cuvette) → creux → montée → couronne → descente vers la bride
      var tw = [V(cx, y + 3.56), V(cx + .15, y + 3.0), V(cx + .75, y + 2.6), V(cx + 1.4, y + 3.1), V(cx + 1.95, y + 4.35), V(cx + 2.5, y + 5.3),
        V(cx + 2.95, y + 5.05), V(x + .05, y + 4.0), V(x, y + 2.4), V(x, y + .35)];
      var twc = new THREE.CatmullRomCurve3(tw, false, 'centripetal');
      pipeRun(twc, { R: .56, ri: .44 }, g, { mat: M.ceram, sec: S.G, segs: 90 });
      // niveau d'eau = dessous intérieur de la couronne (déversoir)
      var ptsT = twc.getPoints(90), crete = ptsT.reduce(function (m, q, i) { return i > 10 && q.y > ptsT[m].y ? i : m; }, 10);
      var niv = ptsT[crete].y - y - .44, rn = 1.6 + (2.2 - 1.6) * (niv - 4.75) / (5.5 - 4.75);
      var eauWcMat = R.cm(new THREE.MeshPhysicalMaterial({ color: R.C(0x5fb4ff), roughness: .05, transparent: true, opacity: .72, clearcoat: 1 }));
      var bas = [[0, 3.85], [.44, 3.87], [.62, 4.07], [1.1, 4.32], [1.6, 4.77], [rn - .03, niv]];
      var eg = new THREE.LatheGeometry(bas.map(function (q) { return V2(q[0], q[1]); }).concat([V2(0, niv)]), 40); eg.applyMatrix4(Mb);
      g.add(new THREE.Mesh(eg, eauWcMat));
      var eauT = []; for (var i = 0; i <= crete; i++) { if (ptsT[i].y > y + niv && i > 4) break; eauT.push(ptsT[i]); }
      if (eauT.length > 2) {
        g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(eauT), 40, .42, 14, false), eauWcMat));
        R.secMesh(band(eauT, 0, .42), S.W, null, g);
      }
      R.secMesh(R.shapeGeo(bas.map(function (q) { return [cx + q[0] * SX, y + q[1]]; }).concat(bas.slice().reverse().map(function (q) { return [cx - q[0] * SX, y + q[1]]; }))), S.W, null, g);
      // siège et couvercle (levé contre le réservoir)
      var gs = R.part('Siège et couvercle de toilette', par);
      lathe([[2.6, 7.64], [3.4, 7.64], [3.44, 7.72], [3.32, 7.86], [2.76, 7.88], [2.6, 7.76]], Mb, gs, { mat: M.pvcBlanc, sec: S.G, seg: 48, lisse: true });
      var lid = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.36, .14, 48), M.pvcBlanc); lid.scale.set(SX, 1, 1);
      var th = 86 * Math.PI / 180, a = 3.33 * SX; lid.rotation.z = -th; lid.position.set(x + 1.35 - a * Math.cos(th), y + 7.95 + a * Math.sin(th), 0); lid.castShadow = true; gs.add(lid);
      // réservoir à arêtes arrondies + couvercle + manette chromée
      var gt = R.part('Réservoir de toilette en porcelaine (6 L)', par), rr = function (w, d, r) {
        var sh = new THREE.Shape(), x0 = -w / 2, y0 = -d / 2; sh.moveTo(x0 + r, y0); sh.lineTo(x0 + w - r, y0); sh.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
        sh.lineTo(x0 + w, y0 + d - r); sh.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d); sh.lineTo(x0 + r, y0 + d); sh.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r);
        sh.lineTo(x0, y0 + r); sh.quadraticCurveTo(x0, y0, x0 + r, y0); return sh; };
      var bloc = function (w, d, h, r, bev, yb, xc, mat) {
        var ge = new THREE.ExtrudeGeometry(rr(w, d, r), { depth: h - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 10 });
        ge.rotateX(-Math.PI / 2); ge.translate(xc, yb + bev, 0); var me = new THREE.Mesh(ge, mat); me.castShadow = true; gt.add(me); return me; };
      var tx0 = x + 1.8, tx1 = x + 5.25, txc = (tx0 + tx1) / 2;
      bloc(tx1 - tx0, 8.0, 6.4, .55, .18, y + 7.7, txc, M.ceram);
      bloc(tx1 - tx0 + .35, 8.4, .5, .6, .12, y + 14.1, txc, M.ceram);
      var ep = .24, yb = y + 7.7, yh = y + 14.1;   // réservoir creux en coupe : parois, fond, eau (≈ 6 L)
      [[tx0, yb, tx0 + ep, yh], [tx1 - ep, yb, tx1, yh], [tx0, yb, tx1, yb + .3]].forEach(function (r) { R.secMesh(R.shapeGeo([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]), S.G, null, gt); });
      var eauCoupe = R.cm(new THREE.MeshBasicMaterial({ color: 0x2f8cff, transparent: true, opacity: .42, toneMapped: false, depthWrite: false })); eauCoupe.clippingPlanes = []; eauCoupe.userData.sansCoupe = true;
      R.secMesh(R.shapeGeo([[tx0 + ep, yb + .3], [tx1 - ep, yb + .3], [tx1 - ep, y + 12.7], [tx0 + ep, y + 12.7]]), eauCoupe, null, gt);
      var eauR = new THREE.Mesh(new THREE.BoxGeometry(tx1 - tx0 - 2 * ep, y + 12.7 - yb - .3, 8.0 - 2 * ep), R.cm(new THREE.MeshPhysicalMaterial({ color: R.C(0x5fb4ff), roughness: .05, transparent: true, opacity: .55 })));
      eauR.position.set(txc, (yb + .3 + y + 12.7) / 2, 0); gt.add(eauR);
      // mécanisme simplifié : soupape de chasse (tube de trop-plein + clapet) et robinet à flotteur
      var gm = R.part('Mécanisme du réservoir : soupape de chasse et robinet à flotteur', par), Iv = function (xx) { return frame(V(xx, 0, -1.2), V(0, 1)); };
      lathe([[.55, yb + .3], [.75, yb + .3], [.75, yb + .75], [.25, yb + .9], [.25, y + 12.9], [.17, y + 12.9], [.17, yb + .95], [.55, yb + .7]], Iv(txc - .4), gm, { mat: M.pvcBlanc, sec: null, seg: 24 });
      lathe([[0, yb + .78], [.62, yb + .78], [.62, yb + .9], [0, yb + .9]], Iv(txc - .4), gm, { mat: M.rubber, sec: null, seg: 24, edges: false });   // clapet
      lathe([[.13, yb + .3], [.2, yb + .3], [.2, y + 13.2], [.13, y + 13.2]], Iv(txc + .75), gm, { mat: M.metal, sec: null, seg: 16 });
      lathe([[.21, y + 11.6], [.42, y + 11.6], [.42, y + 12.5], [.21, y + 12.5]], Iv(txc + .75), gm, { mat: M.metal, sec: null, seg: 20 });  // flotteur
      R.secMesh(R.shapeGeo([[tx0 - .17, y + 14.1], [tx1 + .17, y + 14.1], [tx1 + .17, y + 14.6], [tx0 - .17, y + 14.6]]), S.G, null, gt);
      var gh = R.part('Manette de chasse chromée', par);
      var ros = new THREE.Mesh(new THREE.CylinderGeometry(.28, .3, .12, 24), M.chrome); ros.rotation.z = Math.PI / 2; ros.position.set(tx0 - .06, y + 13.1, -2.9); gh.add(ros);
      var lev = new THREE.Mesh(new THREE.BoxGeometry(.12, .14, 1.3), M.chrome); lev.position.set(tx0 - .2, y + 13.1, -2.35); gh.add(lev);
      // bride de plancher, anneau de cire, boulons
      var P3 = spec('3'), gb = R.part('Bride de toilette ABS 3" (bride de plancher)', par), I = frame(V(x, 0), V(0, 1));
      lathe([[P3.R + .01, y - 1.2], [P3.R + .14, y - 1.2], [P3.R + .14, y - .08], [1.8, y - .08], [1.8, y + .03], [P3.R + .01, y + .03]], I, gb, { mat: M.fit, sec: S.B });
      var cireMat = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xe0c06a), roughness: .85 }));
      lathe([[.62, y + .03], [1.3, y + .03], [1.25, y + .32], [.75, y + .4], [.62, y + .3]], I, R.part('Anneau de cire (étanchéité de la toilette)', par), { mat: cireMat, sec: S.D, seg: 32, lisse: true });
      var gbo = R.part('Boulons de bride (boulons de cuvette) et capuchons', par);
      [-1, 1].forEach(function (sz) { var b = new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .8, 10), M.chrome); b.position.set(x - .2, y + .35, sz * 1.5); gbo.add(b);
        var cap = new THREE.Mesh(new THREE.SphereGeometry(.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.ceram); cap.position.set(x - .2, y + .62, sz * 1.65); gbo.add(cap); });
      // alimentation au mur : robinet d'arrêt + tuyau tressé jusqu'au réservoir (côté visible, z < 0)
      if (o.alimentation !== false) {
        var zf = -2.6, wx = x + 5.6, gv = R.part('Robinet d\'arrêt chromé 1/2" x 3/8" (alimentation de la toilette)', par);
        var cv = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .7, 16), M.chrome); cv.rotation.z = Math.PI / 2; cv.position.set(wx - .35, y + 3.2, zf); gv.add(cv);
        var corps = new THREE.Mesh(new THREE.SphereGeometry(.24, 16, 12), M.chrome); corps.position.set(wx - .65, y + 3.2, zf); gv.add(corps);
        var poig = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .12, 16), M.chrome); poig.position.set(wx - .65, y + 3.2, zf - .3); poig.rotation.x = Math.PI / 2; gv.add(poig);
        var esc = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .05, 20), M.chrome); esc.rotation.z = Math.PI / 2; esc.position.set(wx - .02, y + 3.2, zf); gv.add(esc);
        var hose = new THREE.CatmullRomCurve3([V(wx - .65, y + 3.45, zf), V(wx - .7, y + 5.2, zf), V(x + 3.3, y + 6.9, zf), V(x + 3.3, y + 7.7, zf)]);
        var gtr = R.part('Tuyau d\'alimentation tressé 3/8" (toilette)', par);
        gtr.add(new THREE.Mesh(new THREE.TubeGeometry(hose, 40, .085, 10, false), M.metal));
      }
      return { sortie: V(x, y), x: x, y: y, niveauEauY: y + niv, mur: x + 5.6 };
    }

    /* ================= Appareils sanitaires et décors (style rendu CAD de fabricant) =================
       Chaque appareil : {x, y, siphon:true|false, sens:+1|-1, nom, par}. x = axe de la vidange (ou du drain), y = plancher.
       Renvoie {about (bas du tuyau d'about / de la sortie), sortie (sortie du siphon vers le mur, si siphon), siphon, dn, …}. */
    function rectArrondi(cible, w, d, r, ox) {
      var x0 = -w / 2 + (ox || 0), y0 = -d / 2; r = Math.min(r, w / 2 - .01, d / 2 - .01);
      cible.moveTo(x0 + r, y0); cible.lineTo(x0 + w - r, y0); cible.quadraticCurveTo(x0 + w, y0, x0 + w, y0 + r);
      cible.lineTo(x0 + w, y0 + d - r); cible.quadraticCurveTo(x0 + w, y0 + d, x0 + w - r, y0 + d); cible.lineTo(x0 + r, y0 + d);
      cible.quadraticCurveTo(x0, y0 + d, x0, y0 + d - r); cible.lineTo(x0, y0 + r); cible.quadraticCurveTo(x0, y0, x0 + r, y0); return cible;
    }
    /* arêtes CAD discrètes sur une pièce construite avec des boîtes */
    function aretes(m) { var l = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), M.edge); l.position.copy(m.position); l.rotation.copy(m.rotation); m.parent.add(l); return m; }
    var matInox = function () { return R.cm(new THREE.MeshPhysicalMaterial({ color: R.C(0xc9cdd2), metalness: .85, roughness: .28, clearcoat: .4 })); };
    /* bassin rectangulaire arrondi (parois + fond) : cx, yHaut (dessus du rebord), w (x), d (z), h, ep, r, mat ; coupe : parois et fond */
    function bassin(o, g) {
      var w = o.w, d = o.d, h = o.h, ep = o.ep || .12, r = o.r || .8, yb = o.yHaut - h, sec = o.sec || S.G;
      var ring = rectArrondi(new THREE.Shape(), w, d, r); ring.holes.push(rectArrondi(new THREE.Path(), w - 2 * ep, d - 2 * ep, Math.max(.05, r - ep)));
      var gw = new THREE.ExtrudeGeometry(ring, { depth: h, bevelEnabled: false, curveSegments: 12 }); gw.rotateX(-Math.PI / 2); gw.translate(o.cx, yb, 0);
      var gb = new THREE.ExtrudeGeometry(rectArrondi(new THREE.Shape(), w - ep, d - ep, Math.max(.05, r - ep / 2)), { depth: ep, bevelEnabled: false, curveSegments: 12 });
      gb.rotateX(-Math.PI / 2); gb.translate(o.cx, yb, 0);
      [gw, gb].forEach(function (ge) { var m = new THREE.Mesh(ge, o.mat); m.castShadow = true; m.receiveShadow = true; g.add(m); });
      var x0 = o.cx - w / 2, x1 = o.cx + w / 2;
      [[x0, yb, x0 + ep, o.yHaut], [x1 - ep, yb, x1, o.yHaut], [x0, yb, x1, yb + ep]].forEach(function (q) { R.secMesh(R.shapeGeo([[q[0], q[1]], [q[2], q[1]], [q[2], q[3]], [q[0], q[3]]]), sec, null, g); });
      return { fondY: yb + ep, x0: x0, x1: x1 };
    }
    /* crépine / drain chromé posé au fond d'un bassin, avec tuyau d'about tubulaire jusqu'à yBas */
    function drainChrome(xc, yFond, yBas, dn, par, nom) {
      var T = spec(dn), I = frame(V(xc, 0), V(0, 1)), g = R.part(nom || 'Crépine de vidange chromée ' + T.n, par);
      lathe([[T.ri, yFond - .5], [T.R + .02, yFond - .5], [T.R + .02, yFond - .05], [T.R + .45, yFond - .02], [T.R + .45, yFond + .04], [T.R + .3, yFond + .08], [T.ri, yFond + .02]], I, g, { mat: M.chrome, sec: S.G, seg: 28 });
      lathe([[T.ri - .02, yFond - .02], [T.ri, yFond - .02], [T.ri, yFond + .01], [0, yFond + .01], [0, yFond - .03]], I, g, { mat: M.chrome, sec: null, seg: 28, edges: false });
      tuyau(V(xc, yFond - .5), V(xc, yBas), dn, { nom: 'Tuyau d\'about ' + T.n + ' (vidange de l\'appareil)', mat: M.pvcBlanc, sec: S.G, par: par });
    }
    function avecSiphon(o, xc, yAbout, dnSiphon) {
      if (o.siphon === false) return { about: V(xc, yAbout) };
      var sp = siphonP({ entree: [xc, yAbout], dn: dnSiphon, sens: o.sens || 1, par: o.par });
      return { about: V(xc, yAbout), siphon: sp, sortie: sp.sortie };
    }

    /* Évier de cuisine double en inox (cuves 7 × 8 u ≈ 14 × 16 po, profondeur 4 u ≈ 8 po), comptoir à y + 18 (36 po).
       Vidange continue (« raccord de vidange continu ») : about de la cuve gauche → coude → té de vidange sous la cuve droite (x). Siphon 1-1/2". */
    function evierCuisine(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, yc = y + 18, mat = matInox(), cw = 7, cd = 8, e = .9, xg = x - cw - e;
      var g = R.part(o.nom || 'Évier de cuisine double en acier inoxydable', par);
      var b1 = bassin({ cx: xg, yHaut: yc, w: cw, d: cd, h: 4, ep: .06, r: .7, mat: mat }, g), b2 = bassin({ cx: x, yHaut: yc, w: cw, d: cd, h: 4, ep: .06, r: .7, mat: mat }, g);
      var rebord = rectArrondi(new THREE.Shape(), 2 * cw + e + 1.6, cd + 1.6, .6), xm = (xg + x) / 2;
      [xg, x].forEach(function (cx) { rebord.holes.push(rectArrondi(new THREE.Path(), cw, cd, .7, cx - xm)); });
      var gr = new THREE.ExtrudeGeometry(rebord, { depth: .08, bevelEnabled: false, curveSegments: 10 }); gr.rotateX(-Math.PI / 2); gr.translate(xm, yc, 0);
      g.add(new THREE.Mesh(gr, mat)); R.secMesh(R.shapeGeo([[xg - cw / 2 - .8, yc], [x + cw / 2 + .8, yc], [x + cw / 2 + .8, yc + .08], [xg - cw / 2 - .8, yc + .08]]), S.G, null, g);
      if (o.comptoir !== false) {
        var gc = R.part('Comptoir de cuisine (quartz)', par), cm = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xe9e6df), roughness: .35 }));
        var sc = rectArrondi(new THREE.Shape(), 2 * cw + e + 9, 13, .1), hc = rectArrondi(new THREE.Path(), 2 * cw + e + .6, cd + .4, .5); sc.holes.push(hc);
        var gq = new THREE.ExtrudeGeometry(sc, { depth: .75, bevelEnabled: false }); gq.rotateX(-Math.PI / 2); gq.translate(xm, yc - .75, -1.5);
        var mq = new THREE.Mesh(gq, cm); mq.receiveShadow = true; gc.add(mq);
        [[xm - cw - e / 2 - 4.5, xg - cw / 2 - .3], [x + cw / 2 + .3, xm + cw + e / 2 + 4.5]].forEach(function (q) { R.secMesh(R.shapeGeo([[q[0], yc - .75], [q[1], yc - .75], [q[1], yc], [q[0], yc]]), S.G, null, gc); });
      }
      var yA = b1.fondY - 3.2, yT = yA - .4;
      drainChrome(xg, b1.fondY, yA + .9, 'tub1-1/2', par, 'Crépine-panier d\'évier en inox 1-1/2" (cuve gauche)');
      drainChrome(x, b2.fondY, yT + .9, 'tub1-1/2', par, 'Crépine-panier d\'évier en inox 1-1/2" (cuve droite)');
      var T = spec('tub1-1/2'), gv = R.part('Raccord de vidange continu 1-1/2" (coude + té de vidange)', par);
      coude(V(xg, yA), [0, -1], [1, 0], 'tub1-1/2', { rayon: .8, par: gv, nom: 'Coude de vidange continue 1-1/2" (tubulaire)' });
      tuyau(V(xg + .8, yA), V(x - T.R - .1, yA), 'tub1-1/2', { nom: 'Tuyau de vidange continue 1-1/2" (tubulaire)', mat: M.pvcBlanc, sec: S.G, par: gv });
      lathe([[T.R, yT - .2], [T.R + .1, yT - .2], [T.R + .1, yA + .7], [T.R, yA + .7]], frame(V(x, 0), V(0, 1)), gv, { mat: M.pvcBlanc, sec: S.G });
      tuyau(V(x, yT + .9), V(x, yT - .2), 'tub1-1/2', { nom: 'Té de vidange continue 1-1/2" (sortie vers le siphon)', mat: M.pvcBlanc, sec: S.G, par: gv });
      var r = avecSiphon(o, x, yT - .2, '1-1/2');
      return Object.assign(r, { x: x, y: y, dn: '1-1/2', debordementY: yc, cuves: [xg, x], fondY: b1.fondY });
    }
    /* Baignoire encastrée (≈ 60 × 30 po → 30 × 15 u, rebord à y + 8). Vidange au bout +x : drain + trop-plein (plaque à y + 6),
       tuyau de trop-plein jusqu'au té sous le drain, puis siphon 1-1/2" sous le plancher. x = axe du drain. */
    function baignoire(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, L = 30, W = 15, xt = x + 2.6 - L / 2, mat = M.ceram;
      var g = R.part(o.nom || 'Baignoire encastrée en acrylique (avec tablier)', par);
      var b = bassin({ cx: xt, yHaut: y + 8, w: L, d: W, h: 8, ep: .35, r: 2.2, mat: mat }, g);
      var tab = new THREE.Mesh(new THREE.BoxGeometry(L, 8, .3), mat); tab.position.set(xt, y + 4, W / 2 - .15); g.add(tab); aretes(tab);   // tablier (enlevé par la coupe)
      var T = spec('1-1/2'), I = frame(V(x, 0), V(0, 1)), gd = R.part('Drain et trop-plein de baignoire 1-1/2" (vidange de bain)', par), xo = xt + L / 2 - .35;
      lathe([[T.ri, y - .9], [T.R, y - .9], [T.R, y + .25], [T.R + .5, y + .32], [T.R + .5, y + .4], [T.ri, y + .38]], I, gd, { mat: M.chrome, sec: S.G, seg: 28 });
      var ov = frame(V(xo, y + 6), V(-1, 0)); lathe([[0, 0], [1.05, 0], [1.05, .1], [0, .14]], ov, gd, { mat: M.chrome, sec: S.G, seg: 28 });   // plaque de trop-plein
      coude(V(xo + 1.0, y + 6), [1, 0], [0, -1], '1-1/2', { rayon: .9, par: gd, nom: 'Coude de trop-plein 1-1/2"' });
      tuyau(V(xo + 1.0, y + 5.1), V(xo + 1.0, y - 1.2), '1-1/2', { nom: 'Tuyau de trop-plein 1-1/2"', par: gd });
      var t = te(V(xo + 1.0, y - 2.0), [0, 1], [-1, 0], '1-1/2', '1-1/2', { sorte: 'sanitaire', nom: 'Té de vidange de baignoire 1-1/2"', par: gd, sweep: .7 });
      coude(V(x, y - 2.0 + 0), [0, -1], [1, 0], '1-1/2', { rayon: .9, par: gd, nom: 'Coude de sabot de drain 1-1/2"' });
      tuyau(V(x, y - .9), V(x, y - 1.1), '1-1/2', { par: gd });
      tuyau(V(x + .9, y - 2.0), t.branche, '1-1/2', { nom: 'Tuyau de vidange de baignoire 1-1/2"', par: gd });
      var r = avecSiphon(Object.assign({}, o, { siphon: o.siphon }), xo + 1.0, t.bas.y, '1-1/2');
      return Object.assign(r, { x: x, y: y, dn: '1-1/2', debordementY: y + 6, fondY: b.fondY });
    }
    /* Receveur (base) de douche ≈ 36 × 36 po (18 u), seuil 3 po ; drain 2" au centre (x) ; siphon 2" sous le plancher. */
    function receveurDouche(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, g = R.part(o.nom || 'Receveur de douche en acrylique (base 36" x 36")', par);
      var b = bassin({ cx: x, yHaut: y + 1.6, w: 18, d: 18, h: 1.6, ep: .3, r: 1.2, mat: M.ceram }, g);
      var T = spec('2'), I = frame(V(x, 0), V(0, 1)), gd = R.part('Drain de douche 2" avec grille chromée', par);
      lathe([[T.ri, y - 1.6], [T.rh, y - 1.6], [T.rh, b.fondY - .05], [1.3, b.fondY], [1.3, b.fondY + .06], [T.ri, b.fondY + .04]], I, gd, { mat: M.fit, sec: S.B, seg: 28 });
      lathe([[0, b.fondY + .04], [1.15, b.fondY + .04], [1.15, b.fondY + .1], [0, b.fondY + .1]], I, gd, { mat: M.chrome, sec: S.G, seg: 28 });
      var r = avecSiphon(o, x, y - 1.6, '2');
      return Object.assign(r, { x: x, y: y, dn: '2', debordementY: y + 1.6, fondY: b.fondY });
    }
    /* Bac à laver (évier de buanderie) sur pattes ≈ 24 × 20 po, rebord à y + 17 (34 po), profondeur 6,5 u ; vidange 1-1/2". */
    function bacALaver(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, g = R.part(o.nom || 'Bac à laver (évier de buanderie) en polypropylène, sur pattes', par);
      var mat = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xeeece6), roughness: .45 }));
      var b = bassin({ cx: x, yHaut: y + 17, w: 12, d: 10, h: 6.5, ep: .22, r: 1.0, mat: mat }, g);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (q) {
        var p = new THREE.Mesh(new THREE.CylinderGeometry(.22, .26, 10.5, 14), mat); p.position.set(x + q[0] * 5.4, y + 5.25, q[1] * 4.4); p.castShadow = true; g.add(p); });
      drainChrome(x, b.fondY, b.fondY - 2.6, '1-1/2', par, 'Crépine de bac à laver 1-1/2"');
      var r = avecSiphon(o, x, b.fondY - 2.6, '1-1/2');
      return Object.assign(r, { x: x, y: y, dn: '1-1/2', debordementY: y + 17, fondY: b.fondY });
    }
    /* Colonne de vidange de laveuse : boîte murale (robinets chaud/froid + entrée de vidange 2") à y + 21 (≈ 42 po),
       tuyau vertical 2" (« standpipe ») jusqu'au siphon 2" ; boyau de vidange de la laveuse accroché dans la boîte. */
    function colonneLaveuse(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, yb = y + 21, P2 = spec('2');
      var g = R.part(o.nom || 'Boîte murale de laveuse (robinets + vidange 2")', par), bm = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xdfe2e5), roughness: .5 }));
      [[0, 1.95, 5.2, .3], [0, -1.95, 5.2, .3], [-2.45, 0, .3, 4.2], [2.45, 0, .3, 4.2]].forEach(function (q) {   // cadre (ouvert : on voit les robinets)
        var c = new THREE.Mesh(new THREE.BoxGeometry(q[2], q[3], .25), bm); c.position.set(x + .8 + q[0], yb + q[1], -1.4); g.add(c); aretes(c); });
      var fond = new THREE.Mesh(new THREE.BoxGeometry(4.6, 3.6, .2), bm); fond.position.set(x + .8, yb, -2.6); g.add(fond); aretes(fond);
      [[-2.3, 0, .2, 3.6], [2.3, 0, .2, 3.6], [0, 1.8, 4.6, .2], [0, -1.8, 4.6, .2]].forEach(function (q) { var c = new THREE.Mesh(new THREE.BoxGeometry(q[2], q[3], 1.2), bm); c.position.set(x + .8 + q[0], yb + q[1], -2.0); g.add(c); aretes(c); });
      [-1, 1].forEach(function (s2) { var v = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .7, 14), M.chrome); v.rotation.x = Math.PI / 2; v.position.set(x + 1.6 + s2 * .55, yb + 1.1, -2.2); g.add(v);
        var mnt = new THREE.Mesh(new THREE.BoxGeometry(.5, .14, .14), s2 < 0 ? R.cm(new THREE.MeshStandardMaterial({ color: 0xd23a2a })) : R.cm(new THREE.MeshStandardMaterial({ color: 0x2a62d2 }))); mnt.position.set(x + 1.6 + s2 * .55, yb + 1.1, -1.8); g.add(mnt); });
      tuyau(V(x, yb - .4), V(x, y + 7), '2', { nom: 'Tuyau ABS 2" — colonne de vidange de laveuse (standpipe)', par: par });
      var boyau = new THREE.CatmullRomCurve3([V(x, yb - .8, 0), V(x, yb + 1.0, 0), V(x - 1.2, yb + 2.0, 0), V(x - 4.5, yb + 1.5, 0), V(x - 7.5, yb - 2, 0)]);
      var gb = R.part('Boyau de vidange de la laveuse (en col de cygne)', par); gb.add(new THREE.Mesh(new THREE.TubeGeometry(boyau, 40, .32, 12, false), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x6b7078), roughness: .7 }))));
      var r = avecSiphon(o, x, y + 7, '2');
      return Object.assign(r, { x: x, y: y, dn: '2', haut: V(x, yb - .4), boiteY: yb });
    }
    /* Avaloir de sol 3" au sous-sol : corps avec grille chromée affleurant la dalle (y = dessus de la dalle), siphon 3" dessous. */
    function avaloirSol(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, P3 = spec('3'), I = frame(V(x, 0), V(0, 1));
      var g = R.part(o.nom || 'Avaloir de sol ABS 3" avec grille chromée', par);
      lathe([[P3.ri, y - 2.6], [P3.rh, y - 2.6], [P3.rh, y - 1.2], [2.3, y - .9], [2.4, y - .1], [2.15, y - .1], [2.05, y - .75], [P3.ri, y - 1.05]], I, g, { mat: M.fit, sec: S.B, seg: 36 });
      var gg = R.part('Grille d\'avaloir de sol chromée (amovible)', par);
      lathe([[0, y - .14], [2.12, y - .14], [2.12, y], [0, y]], I, gg, { mat: M.chrome, sec: S.G, seg: 36 });
      for (var k = 0; k < 3; k++) { var an = new THREE.Mesh(new THREE.TorusGeometry(.5 + k * .55, .07, 6, 36), M.metal); an.rotation.x = Math.PI / 2; an.position.set(x, y + .01, 0); gg.add(an); }
      var r = avecSiphon(o, x, y - 2.6, '3');
      return Object.assign(r, { x: x, y: y, dn: '3', fondY: y - 1.05 });
    }

    /* Urinoir mural à siphon intégré (≈ 14 po de large, rebord à y + 12 = 24 po), fixé au mur (z = −3,2 u).
       Sortie 2" horizontale vers le mur à y + 8,5 (17 po) ; robinet de chasse (« flushomètre ») 3/4" à y + 22,5 (45 po). */
    function urinoir(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, zm = -3.2, w = 7, mat = M.ceram;
      var g = R.part(o.nom || 'Urinoir mural en porcelaine à siphon intégré', par);
      var sh = new THREE.Shape(); sh.moveTo(zm, y + 6); sh.lineTo(zm, y + 18.2); sh.lineTo(zm + 2.4, y + 18.2);
      sh.quadraticCurveTo(zm + 4.6, y + 16.5, zm + 5.2, y + 12.2); sh.lineTo(zm + 4.8, y + 11.6);
      sh.quadraticCurveTo(zm + 4.4, y + 7.4, zm + 1.6, y + 6); sh.lineTo(zm, y + 6);
      var gc = new THREE.ExtrudeGeometry(sh, { depth: w - .6, bevelEnabled: true, bevelThickness: .3, bevelSize: .3, bevelSegments: 4, curveSegments: 16 });
      gc.rotateY(-Math.PI / 2); gc.translate(x + (w - .6) / 2, 0, 0);
      var mc = new THREE.Mesh(gc, mat); mc.castShadow = true; mc.receiveShadow = true; g.add(mc); aretes(mc);
      var cuv = new THREE.Mesh(new THREE.CircleGeometry(1, 32), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xc3c9d0), roughness: .3, side: THREE.DoubleSide })));
      cuv.scale.set(2.3, 3.4, 1); cuv.rotation.x = -.42; cuv.position.set(x, y + 15.3, 1.55); g.add(cuv);
      var gr = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, .08, 20), M.chrome); gr.rotation.x = Math.PI / 2 - .42; gr.position.set(x, y + 12.6, 1.75); g.add(gr);
      var gs = R.part('Sortie 2" de l\'urinoir (bride murale)', par);
      tuyau(V(x, y + 8.5, zm + 1.2), V(x, y + 8.5, zm - .6), '2', { nom: 'Raccord de sortie 2" de l\'urinoir', mat: M.fit, par: gs });
      var gv = R.part('Robinet de chasse (flushomètre) 3/4" chromé', par), yv = y + 22.5;
      tuyau(V(x, yv, zm - .4), V(x, yv, zm + 1.6), '3/4', { nom: 'Tuyau d\'alimentation 3/4" du robinet de chasse', mat: M.chrome, par: gv });
      var cv = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 2.2, 24), M.chrome); cv.position.set(x, yv - .2, zm + 1.9); gv.add(cv);
      var ma = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 1.4, 10), M.chrome); ma.rotation.z = Math.PI / 2; ma.position.set(x + .9, yv - .4, zm + 2.3); gv.add(ma);
      tuyau(V(x, yv - 1.3, zm + 1.9), V(x, y + 18.4, zm + 1.9), '3/4', { nom: 'Tube de chasse 3/4" vers l\'urinoir', mat: M.chrome, par: gv });
      return { x: x, y: y, dn: '2', sortie: V(x, y + 8.5, zm - .6), debordementY: y + 12, alimentation: V(x, yv, zm - .4) };
    }
    /* Évier double + lave-vaisselle à droite (boîtier 24 po sous le comptoir) ; boyau de vidange en boucle haute
       jusqu'au té de lave-vaisselle sur l'about de la cuve droite. */
    function evierLaveVaisselle(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par;
      var r = evierCuisine(Object.assign({}, o, { nom: 'Évier de cuisine double en acier inoxydable' })), yc = y + 18, yT = r.fondY - 3.6, xl = x + 11;
      var g = R.part('Lave-vaisselle encastré 24 po (sous le comptoir)', par);
      var inox = matInox(), noir = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b2f35), roughness: .6 }));
      var bt = new THREE.Mesh(new THREE.BoxGeometry(11.8, 16.6, 11.2), noir); bt.position.set(xl, y + 8.5, -1.4); bt.castShadow = true; g.add(bt); aretes(bt);
      var pt = new THREE.Mesh(new THREE.BoxGeometry(11.8, 14.2, .3), inox); pt.position.set(xl, y + 9.4, 4.3); g.add(pt); aretes(pt);
      var pg = new THREE.Mesh(new THREE.BoxGeometry(8, .25, .25), M.chrome); pg.position.set(xl, y + 15.6, 4.6); g.add(pg);
      var cq = R.part('Comptoir au-dessus du lave-vaisselle', par), cm = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xe9e6df), roughness: .35 }));
      var cb = new THREE.Mesh(new THREE.BoxGeometry(12.6, .75, 13), cm); cb.position.set(xl - .1, yc - .375, -1.5); cb.receiveShadow = true; cq.add(cb);
      var gb = R.part('Boyau de vidange du lave-vaisselle (boucle haute sous le comptoir)', par);
      var crb = new THREE.CatmullRomCurve3([V(xl - 4, y + 1.2, -6.5), V(x + 5.6, y + 7, -6.8), V(x + 5, yc - 1.4, -6.6), V(x + 3, yc - 1.6, -4.5), V(x + 1.5, yT + 2.2, -1.5), V(x + .95, yT + .6, 0)]);
      gb.add(new THREE.Mesh(new THREE.TubeGeometry(crb, 48, .3, 12, false), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x6b7078), roughness: .7 }))));
      var tv = new THREE.Mesh(new THREE.CylinderGeometry(.32, .32, .9, 14), M.pvcBlanc); tv.rotation.z = Math.PI / 2; tv.position.set(x + .55, yT + .6, 0); gb.add(tv);
      return r;
    }
    /* Chauffe-eau électrique 60 gal (≈ 22 po de diamètre, 60 po de haut) au sous-sol, contre le mur (z = −6,5 u).
       Mamelons EF (entrée, à gauche) et EC (sortie, à droite) 3/4" sur le dessus ; soupape de sûreté T et P sur le côté,
       tuyau de décharge 3/4" jusqu'à 6 po du plancher ; robinet de vidange en bas. */
    function chauffeEau(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, zc = -6.5, Rr = 5.5, H = 30;
      var g = R.part(o.nom || 'Chauffe-eau électrique 60 gal (270 L)', par);
      var email = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xf0f0ec), roughness: .4 })), gris = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x8d939b), roughness: .5 }));
      var cy = new THREE.Mesh(new THREE.CylinderGeometry(Rr, Rr, H - 1, 48), email); cy.position.set(x, y + .5 + (H - 1) / 2, zc); cy.castShadow = true; cy.receiveShadow = true; g.add(cy); aretes(cy);
      var dome = new THREE.Mesh(new THREE.CylinderGeometry(Rr - .3, Rr, .5, 48), email); dome.position.set(x, y + H - .25, zc); g.add(dome);
      var base = new THREE.Mesh(new THREE.CylinderGeometry(Rr + .05, Rr + .05, .5, 48), gris); base.position.set(x, y + .25, zc); g.add(base);
      [y + 22, y + 7].forEach(function (yy) { var pn = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.2, .3), gris); pn.position.set(x, yy, zc + Rr - .05); g.add(pn); aretes(pn); });
      var et = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.2), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xd8d2c4), roughness: .6 }))); et.position.set(x - 2.6, y + 15, zc + Rr - .2); et.rotation.y = -.5; g.add(et);
      var laiton = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xc8a24a), metalness: .7, roughness: .35 }));
      var ef = V(x - 2.2, y + H + .9, zc), ec = V(x + 2.2, y + H + .9, zc);
      [[ef, 'Mamelon d\'entrée d\'eau froide 3/4" (bague bleue)', 0x2a62d2], [ec, 'Mamelon de sortie d\'eau chaude 3/4" (bague rouge)', 0xd23a2a]].forEach(function (q) {
        var gm = R.part(q[1], par); tuyau(V(q[0].x, y + H - .1, zc), q[0], '3/4', { nom: q[1], mat: laiton, par: gm });
        var ba = new THREE.Mesh(new THREE.TorusGeometry(.62, .1, 8, 24), R.cm(new THREE.MeshStandardMaterial({ color: q[2] }))); ba.rotation.x = Math.PI / 2; ba.position.set(q[0].x, y + H + .05, zc); gm.add(ba); });
      var gp = R.part('Soupape de sûreté T et P 3/4" et tuyau de décharge', par), yp = y + H - 4;
      var sp = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.1), laiton); sp.position.set(x + Rr + .7, yp, zc); gp.add(sp);
      var lv = new THREE.Mesh(new THREE.BoxGeometry(.2, .9, .2), laiton); lv.position.set(x + Rr + .9, yp + .9, zc); gp.add(lv);
      coude(V(x + Rr + 1.6, yp, zc), [1, 0], [0, -1], '3/4', { rayon: .7, par: gp, nom: 'Coude 90° de la décharge 3/4"' });
      tuyau(V(x + Rr + 2.3, yp - .7, zc), V(x + Rr + 2.3, y + 3, zc), '3/4', { nom: 'Tuyau de décharge 3/4" (cuivre), jusqu\'à 6 po du plancher', mat: M.cuivre || laiton, par: gp });
      var rv = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 1.4, 14), laiton); rv.rotation.x = Math.PI / 2; rv.position.set(x, y + 2, zc + Rr + .6); g.add(rv);
      return { x: x, y: y, ef: ef, ec: ec, sansEvacuation: true };
    }
    /* Vidoir (bac de service au sol, 24 x 24 po, rebord 10 po) ; drain 3" au centre, siphon 3" sous le plancher ;
       robinet de service mural (EF/EC) à y + 20 (40 po) avec bec à boyau. */
    function vidoir(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, par = o.par, g = R.part(o.nom || 'Vidoir (bac de service au sol) 24 x 24 po', par);
      var mat = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xe8e6e0), roughness: .5 }));
      var b = bassin({ cx: x, yHaut: y + 5, w: 12, d: 12, h: 5, ep: .5, r: .8, mat: mat }, g);
      var T = spec('3'), I = frame(V(x, 0), V(0, 1)), gd = R.part('Drain de vidoir 3" avec grille', par);
      lathe([[T.ri, y - 1.6], [T.rh, y - 1.6], [T.rh, b.fondY - .05], [1.6, b.fondY], [1.6, b.fondY + .06], [T.ri, b.fondY + .04]], I, gd, { mat: M.fit, sec: S.B, seg: 28 });
      lathe([[0, b.fondY + .04], [1.45, b.fondY + .04], [1.45, b.fondY + .1], [0, b.fondY + .1]], I, gd, { mat: M.chrome, sec: S.G, seg: 28 });
      var gr = R.part('Robinet de service mural (avec casse-vide et crochet à seau)', par), yr = y + 20, zr = -6;
      var cr = new THREE.Mesh(new THREE.BoxGeometry(5, .8, .8), M.chrome); cr.position.set(x, yr, zr); gr.add(cr);
      [-1, 1].forEach(function (s2) { var m = new THREE.Mesh(new THREE.BoxGeometry(.25, .9, .25), M.chrome); m.position.set(x + s2 * 2, yr + .8, zr); gr.add(m); });
      tuyau(V(x, yr, zr + .3), V(x, yr, zr + 2.2), '1/2', { nom: 'Bec du robinet de service', mat: M.chrome, par: gr });
      coude(V(x, yr, zr + 2.2), [0, 0, 1], [0, -1, 0], '1/2', { rayon: .5, par: gr, nom: 'Bec (sortie à boyau)' });
      var r = avecSiphon(o, x, y - 1.6, '3');
      return Object.assign(r, { x: x, y: y, dn: '3', debordementY: y + 5, fondY: b.fondY });
    }

    /* ---------- Décors légers (style CAD) ---------- */
    function texCarreaux(c1, c2, n) {
      var c = document.createElement('canvas'); c.width = c.height = 128; var gx = c.getContext('2d'); gx.fillStyle = c1; gx.fillRect(0, 0, 128, 128);
      gx.strokeStyle = c2; gx.lineWidth = 3; for (var i = 0; i <= 128; i += 128 / (n || 2)) { gx.beginPath(); gx.moveTo(i, 0); gx.lineTo(i, 128); gx.stroke(); gx.beginPath(); gx.moveTo(0, i); gx.lineTo(128, i); gx.stroke(); }
      var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; return t;
    }
    /* Salle de bain : plancher carrelé (sous-plancher en coupe) + bout de mur du fond avec carrelage mural jusqu'à mi-hauteur. */
    function decorSalleBain(o) {
      o = o || {}; var x0 = o.x0 === undefined ? -12 : o.x0, x1 = o.x1 === undefined ? 12 : o.x1, y = o.y || 0, z0 = -(o.profondeur || 9), par = o.par;
      var g = R.part(o.nom || 'Salle de bain : plancher de céramique et mur', par); g.userData.fond = true; var t = texCarreaux('#f1efe9', '#c9c4b8', 2); t.repeat.set((x1 - x0) / 3, -z0 / 1.5);
      var pl = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, .35, -z0 * 2), R.cm(new THREE.MeshStandardMaterial({ map: t, roughness: .3 }))); pl.position.set((x0 + x1) / 2, y - .175, 0); pl.receiveShadow = true; g.add(pl);
      R.secMesh(R.shapeGeo([[x0, y - .35], [x1, y - .35], [x1, y], [x0, y]]), S.G, null, g);
      R.secMesh(R.shapeGeo([[x0, y - 1.35], [x1, y - 1.35], [x1, y - .35], [x0, y - .35]]), S.Bo, null, g);   // sous-plancher
      var t2 = texCarreaux('#eef1f4', '#c3cbd3', 3); t2.repeat.set((x1 - x0) / 4, 2);
      var mur = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, o.hauteur || 22, .3), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xdde1e6), roughness: .8 }))); mur.position.set((x0 + x1) / 2, y + (o.hauteur || 22) / 2, z0); mur.receiveShadow = true; g.add(mur);
      var crr = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, 8), R.cm(new THREE.MeshStandardMaterial({ map: t2, roughness: .3 }))); crr.position.set((x0 + x1) / 2, y + 4, z0 + .16); g.add(crr);
      return { g: g };
    }
    /* Cuisine : armoire de base sous l'évier (caisson ouvert par la coupe : fond, côtés, tablette du bas, coup de pied). */
    function decorCuisine(o) {
      o = o || {}; var x = o.x || 0, y = o.y || 0, w = o.largeur || 19, par = o.par, h = 17.25, d = 12;
      var g = R.part(o.nom || 'Armoire de cuisine sous l\'évier (caisson en mélamine)', par); g.userData.fond = true; var m = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xe3e0d9), roughness: .6 }));
      var bx = function (cx, cy, cz, sx, sy, sz) { var b = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); b.position.set(cx, cy, cz); b.castShadow = b.receiveShadow = true; g.add(b); aretes(b); };
      bx(x, y + h / 2 + .5, -d / 2 + .1, w, h - 1, .3); bx(x - w / 2 + .15, y + h / 2, -1, .35, h - .75, d - 2); bx(x + w / 2 - .15, y + h / 2, -1, .35, h - .75, d - 2);
      bx(x, y + 2.1, -1, w, .35, d - 2); bx(x, y + 1, 4.6, w - .6, 1.9, .35);
      [[x - w / 2, x - w / 2 + .35], [x + w / 2 - .35, x + w / 2]].forEach(function (q) { R.secMesh(R.shapeGeo([[q[0], y + .4], [q[1], y + .4], [q[1], y + h - .4], [q[0], y + h - .4]]), S.Bo, null, g); });
      R.secMesh(R.shapeGeo([[x - w / 2, y + 1.93], [x + w / 2, y + 1.93], [x + w / 2, y + 2.27], [x - w / 2, y + 2.27]]), S.Bo, null, g);
      return { g: g, dessusY: y + h };
    }
    /* Sous-sol : dalle de béton (4 po) sur pierre concassée + mur de fondation en coupe (8 po) du côté x1. */
    function decorSousSol(o) {
      o = o || {}; var x0 = o.x0 === undefined ? -14 : o.x0, x1 = o.x1 === undefined ? 14 : o.x1, y = o.y || 0, H = o.hauteur || 20, par = o.par, trous = o.trous || [];
      var g = R.part(o.nom || 'Sous-sol : dalle de béton et mur de fondation', par); g.userData.fond = true; var beton = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xbfc2c4), roughness: .95 }));
      var dl = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 2, 18), beton); dl.position.set((x0 + x1) / 2, y - 1, 0); dl.receiveShadow = true; g.add(dl);
      var seg = [[x0, x1]]; trous.forEach(function (h) { var out = []; seg.forEach(function (q) { if (h.x - h.r > q[0]) out.push([q[0], Math.min(q[1], h.x - h.r)]); if (h.x + h.r < q[1]) out.push([Math.max(q[0], h.x + h.r), q[1]]); }); seg = out; });
      seg.forEach(function (q) { R.secMesh(R.shapeGeo([[q[0], y - 2], [q[1], y - 2], [q[1], y], [q[0], y]]), S.C, null, g); });
      R.secMesh(R.shapeGeo([[x0, y - 3.2], [x1, y - 3.2], [x1, y - 2], [x0, y - 2]]), S.G, null, g);   // pierre concassée
      var fm = new THREE.Mesh(new THREE.BoxGeometry(4, H + 4, 18), beton); fm.position.set(x1 + 2, y + H / 2 - 2, 0); g.add(fm);
      R.secMesh(R.shapeGeo([[x1, y - 4], [x1 + 4, y - 4], [x1 + 4, y + H], [x1, y + H]]), S.C, null, g);
      return { g: g };
    }
    /* Toit : pontage de contreplaqué + membrane, sur chevrons (2 x 10) en coupe ; trous pour les sorties de ventilation. */
    function decorToit(o) {
      o = o || {}; var x0 = o.x0 === undefined ? -14 : o.x0, x1 = o.x1 === undefined ? 14 : o.x1, y = o.y || 0, par = o.par, trous = o.trous || [];
      var g = R.part(o.nom || 'Toit : membrane, pontage de contreplaqué et chevrons', par); g.userData.fond = true; var seg = [[x0, x1]];
      trous.forEach(function (h) { var out = []; seg.forEach(function (q) { if (h.x - h.r > q[0]) out.push([q[0], Math.min(q[1], h.x - h.r)]); if (h.x + h.r < q[1]) out.push([Math.max(q[0], h.x + h.r), q[1]]); }); seg = out; });
      var bois = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xc99d63), roughness: .8 })), memb = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x3b3f44), roughness: .9 }));
      seg.forEach(function (q) {
        var w = q[1] - q[0], c = (q[0] + q[1]) / 2;
        var p = new THREE.Mesh(new THREE.BoxGeometry(w, .38, 16), bois); p.position.set(c, y - .19 - .1, 0); p.receiveShadow = true; g.add(p);
        var mb = new THREE.Mesh(new THREE.BoxGeometry(w, .1, 16), memb); mb.position.set(c, y - .05, 0); g.add(mb);
        R.secMesh(R.shapeGeo([[q[0], y - .48], [q[1], y - .48], [q[1], y - .1], [q[0], y - .1]]), S.Bo, null, g);
        R.secMesh(R.shapeGeo([[q[0], y - .1], [q[1], y - .1], [q[1], y], [q[0], y]]), S.D, null, g);
      });
      for (var cx = x0 + 2; cx < x1 - 1; cx += 8) {
        if (trous.some(function (h) { return Math.abs(cx - h.x) < h.r + .5; })) continue;
        var ch = new THREE.Mesh(new THREE.BoxGeometry(.75, 4.6, 16), bois); ch.position.set(cx, y - .48 - 2.3, 0); ch.castShadow = true; g.add(ch);
        R.secMesh(R.shapeGeo([[cx - .375, y - 5.08], [cx + .375, y - 5.08], [cx + .375, y - .48], [cx - .375, y - .48]]), S.Bo, null, g);
      }
      return { g: g, dessusY: y };
    }

    /* ================= Réseau décrit en DONNÉES (JSON pur) =================
       reseau(donnees, {refs, groupes, par}) — donnees = {unite:'u'|'mm'|'po', pieces:[…]} ou directement le tableau de pièces.
       Chaque pièce : {id?, type, groupe?, …}. Les champs de POSITION acceptent :
         [x, y] ou [x, y, z]                     coordonnées (converties selon l'unité)
         "id.port"                               port d'une pièce déjà construite (ex. "sanA.haut", "siphon.sortie")
         {depuis:"id.port"|[x,y], dir:[dx,dy], jusquaX | jusquaY | longueur}   point projeté le long d'une direction
       Les directions (axe, cote, de, vers, dir) ne sont jamais converties. Ports offerts :
         tuyau a, b · coude p1|entree, p2|sortie · te/teSanitaire/y/teVentilation/regard haut, bas, branche
         siphonP sortie, entreeHaut · adaptateurBNQ bout · lavabo aboutBas · toilette sortie
       Types : tuyau, coude, te, teSanitaire, y, teVentilation, regard, regardDansBranche, bouchon, siphonP, siphonS,
               adaptateurBNQ, solin, colletColonne, courroie, sol, dalle, toit, neige, mur, lavabo, toilette.
       Voir SCENARIO_API.md § « Montages en données ». Renvoie {parId, liste}. */
    var APPAREILS = { evierCuisine: evierCuisine, baignoire: baignoire, receveurDouche: receveurDouche, bacALaver: bacALaver, colonneLaveuse: colonneLaveuse,
      avaloirSol: avaloirSol, urinoir: urinoir, evierLaveVaisselle: evierLaveVaisselle, chauffeEau: chauffeEau, vidoir: vidoir, decorSalleBain: decorSalleBain, decorCuisine: decorCuisine, decorSousSol: decorSousSol, decorToit: decorToit };
    function reseau(donnees, o) {
      o = o || {}; var items = Array.isArray(donnees) ? donnees : donnees.pieces, unite = (Array.isArray(donnees) ? o.unite : donnees.unite) || 'u';
      var f = unite === 'mm' ? 1 / P.U_MM : unite === 'po' ? .5 : 1, refs = Object.assign({}, o.refs || {}), liste = [];
      var sc = function (v) { return v === undefined ? v : v * f; };
      function pt(p) {
        if (typeof p === 'string') {
          var k = p.split('.'), h = refs[k[0]], v = h && h[k[1]];
          if (!v || !v.isVector3) throw new Error('reseau : port inconnu « ' + p + ' »'); return v.clone();
        }
        if (p && !Array.isArray(p) && !p.isVector3 && p.depuis !== undefined) {
          var a = pt(p.depuis), d = vv(p.dir).normalize();
          var L = p.jusquaX !== undefined ? (p.jusquaX * f - a.x) / d.x : p.jusquaY !== undefined ? (p.jusquaY * f - a.y) / d.y : (p.longueur || 0) * f;
          return a.addScaledVector(d, L);
        }
        return p.isVector3 ? p.clone().multiplyScalar(f) : V(p[0] * f, p[1] * f, (p[2] || 0) * f);
      }
      items.forEach(function (it) {
        var par = it.groupe && o.groupes && o.groupes[it.groupe] ? o.groupes[it.groupe] : o.par, h;
        var matNom = { cuivre: M.cuivre, chrome: M.chrome, pvc: M.pvc, pvcBlanc: M.pvcBlanc, metal: M.metal, abs: M.pipe };
        var op = { nom: it.nom, role: it.role, par: par, bout: it.bout, rayon: typeof it.rayon === 'number' ? it.rayon * f : it.rayon, sweep: it.sweep,
          mat: typeof it.mat === 'string' ? matNom[it.mat] : undefined, collet: it.collet === undefined ? undefined : it.collet * f };
        var tes = { te: 'te', teSanitaire: 'sanitaire', y: 'Y' };
        switch (it.type) {
          case 'tuyau': h = tuyau(pt(it.de), pt(it.a), it.dn, op); break;
          case 'tuyauCourbe': h = tuyauCourbe(it.points.map(pt), it.dn, op); break;
          case 'coude': h = coude(pt(it.centre), it.de, it.vers, it.dn, op); break;
          case 'te': case 'teSanitaire': case 'y': h = te(pt(it.centre), it.axe, it.cote, it.dn, it.dnb, Object.assign(op, { sorte: tes[it.type] })); break;
          case 'teVentilation': h = teVentilation(pt(it.centre), it.axe, it.cote, it.dn, it.dnb, op); break;
          case 'regard': h = regard(pt(it.centre), it.axe, it.cote, it.dn, op); break;
          case 'regardDansBranche': h = regardDansBranche(refs[it.te], it.dn, op); break;
          case 'bouchon': h = bouchon(pt(it.en), it.dir, it.dn, op); break;
          case 'siphonP': h = siphonP({ entree: pt(it.entree), dn: it.dn, gardeMm: it.gardeMm, sens: it.sens, par: par, nom: it.nom, ecrous: it.ecrous }); break;
          case 'siphonS': h = siphonS({ entree: pt(it.entree), dn: it.dn, gardeMm: it.gardeMm, sens: it.sens, chute: sc(it.chute), par: par, nom: it.nom }); break;
          case 'adaptateurBNQ': h = adaptateurBNQ(pt(it.en), it.dir, op); break;
          case 'solin': solin(sc(it.x), sc(it.y), it.dn, op); break;
          case 'colletColonne': colletColonne(sc(it.x), sc(it.y), it.dn, op); break;
          case 'courroie': courroie(pt(it.en), it.dn, sc(it.yAppui), op); break;
          case 'feuillard': feuillard(pt(it.en), it.dn, sc(it.yAppui), op); break;
          case 'crochet': crochet(pt(it.en), it.dn, sc(it.yAppui), op); break;
          case 'brideColonne': brideColonne(sc(it.x), sc(it.y), it.dn, op); break;
          case 'sol': sol(sc(it.y), op); break;
          case 'dalle': dalle(sc(it.y), sc(it.epaisseur), sc(it.x0), sc(it.x1), (it.trous || []).map(function (q) { return { x: q.x * f, r: q.r * f }; }), op); break;
          case 'toit': toit(sc(it.y), sc(it.epaisseur), sc(it.x0), sc(it.x1), (it.trous || []).map(function (q) { return { x: q.x * f, r: q.r * f }; }), op); break;
          case 'neige': neige(sc(it.y), sc(it.hauteur), sc(it.x0), sc(it.x1), (it.trous || []).map(function (q) { return { x: q.x * f, r: q.r * f }; }), op); break;
          case 'mur': mur(sc(it.x0), sc(it.x1), sc(it.y0), sc(it.y1), op); break;
          case 'lavabo': h = lavabo({ x: sc(it.x), y: sc(it.y), par: par }); break;
          case 'toilette': h = toilette({ x: sc(it.x), y: sc(it.y), par: par, nom: it.nom, alimentation: it.alimentation }); break;
          case 'evierCuisine': case 'baignoire': case 'receveurDouche': case 'bacALaver': case 'colonneLaveuse': case 'avaloirSol': case 'urinoir': case 'evierLaveVaisselle': case 'chauffeEau': case 'vidoir':
            h = APPAREILS[it.type]({ x: sc(it.x), y: sc(it.y), par: par, nom: it.nom, siphon: it.siphon, sens: it.sens, comptoir: it.comptoir }); break;
          case 'decorSalleBain': case 'decorCuisine': case 'decorSousSol': case 'decorToit':
            h = APPAREILS[it.type]({ x: sc(it.x), y: sc(it.y), x0: sc(it.x0), x1: sc(it.x1), largeur: sc(it.largeur), hauteur: sc(it.hauteur), profondeur: sc(it.profondeur), par: par, nom: it.nom,
              trous: (it.trous || []).map(function (q) { return { x: q.x * f, r: q.r * f }; }) }); break;
          default: throw new Error('reseau : type inconnu « ' + it.type + ' »');
        }
        h = h || {}; liste.push(h); if (it.id) refs[it.id] = h;
      });
      return { parId: refs, liste: liste };
    }

    return Object.freeze({
      spec: spec, frame: frame, band: band, lathe: lathe, pipeRun: pipeRun, hub: hub, endRing: endRing, boxPart: boxPart, holed: holed,
      tuyau: tuyau, tuyauCourbe: tuyauCourbe, coude: coude, te: te, teSanitaire: teSanitaire, y45: y45, teVentilation: teVentilation,
      regard: regard, regardDansBranche: regardDansBranche, bouchon: bouchon,
      siphonP: siphonP, siphonPGeom: siphonPGeom, siphonS: siphonS, siphonCloche: siphonCloche, siphonTambour: siphonTambour,
      adaptateurBNQ: adaptateurBNQ, solin: solin, colletColonne: colletColonne, courroie: courroie, feuillard: feuillard, crochet: crochet, brideColonne: brideColonne,
      sol: sol, dalle: dalle, toit: toit, neige: neige, mur: mur, lavabo: lavabo, toilette: toilette, reseau: reseau,
      evierCuisine: evierCuisine, baignoire: baignoire, receveurDouche: receveurDouche, bacALaver: bacALaver, colonneLaveuse: colonneLaveuse, avaloirSol: avaloirSol,
      urinoir: urinoir, evierLaveVaisselle: evierLaveVaisselle, chauffeEau: chauffeEau, vidoir: vidoir,
      decorSalleBain: decorSalleBain, decorCuisine: decorCuisine, decorSousSol: decorSousSol, decorToit: decorToit, rectArrondi: rectArrondi,
      G_COUDE: G_COUDE
    });
  }

  P.fittings = Object.freeze({ creer: creer, DIMS: DIMS, G_COUDE: G_COUDE });
})(Plomb3D);
