/* =====================================================================
   Ventilation3D.scene (Filetage de l'acier 3D) — la scène et sa simulation.
   Tuyau d'acier noir 3/4 po fileté à la filière à cliquet (filets coniques
   NPT, 14 filets au pouce), puis vissé dans un manchon de fonte malléable
   avec de la pâte à joint. Tout est en mm réels dans le groupe G (échelle
   0,1). Le joint est couché : axe du tuyau = axe x, hauteur YA ; le bout du
   tuyau est à x = 0. Les filets sont de vraies hélices : le manchon avance
   d'un pas par tour, et la conicité fait se coincer les filets au serrage.
   Aucune marque.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .1, col = E.couleur;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    /* ---------- Cotes (mm, à valider : voir SOURCES.md) ---------- */
    var YA = 72;                                 // hauteur de l'axe au-dessus de l'établi
    var RO = 13.335, RI = 10.465;                // acier 3/4 po annexe 40 : 26,7 mm ext., paroi 2,87 mm
    var P = 25.4 / 14, HF = .8 * P, PM0 = 12.558;   // pas (14 filets/po), hauteur du filet, rayon primitif au bout (NPT)
    var LF = 20, JEU = .3;                       // longueur filetée ; jeu entre les filets serrés
    var LC = 41, XF = 6.5;                       // manchon : longueur ; position de son centre une fois serré (engagement 14 mm)
    var N_MAIN = 3, N_DEP = 7.72, N_REPOS = 30;  // tours restants : serré à la main, au départ (entrée au bout), au repos
    var LT = 300, LCH = 60, LD = 120;            // tuyau de gauche, chute, mamelon de droite
    function ease(u) { u = Math.max(0, Math.min(1, u)); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
    function cl(x) { return Math.max(0, Math.min(1, x)); }
    function mp(type, props) {
      var m = E.matPropre(type), k;
      for (k in (props || {})) { if (k === 'color' || k === 'emissive') m[k] = col(props[k]); else m[k] = props[k]; }
      return m;
    }
    function M(geo, mat, par, o) { o = o || {}; if (typeof mat === 'string') return E.mesh(geo, mat, par, o); o.mat = mat; return E.mesh(geo, 'x', par, o); }
    var PL = [E.PLANS.z], AUCUN = [];
    function rev(pts, seg, o) {
      o = o || {}; seg = seg || 40;
      var n = pts.length, K = o.ferme ? n : n - 1, th0 = o.th0 || 0, thL = o.thL || 2 * PI, lim = Math.cos((o.lisse === undefined ? 35 : o.lisse) * PI / 180);
      var nr = [], j, a, b;
      for (j = 0; j < K; j++) { a = pts[j]; b = pts[(j + 1) % n]; var dr = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dr * dr + dy * dy) || 1; nr.push([dy / L, -dr / L]); }
      function nv(j, k) {
        var v = k ? j + 1 : j - 1; if (o.ferme) v = (v + K) % K; if (v < 0 || v >= K) return nr[j];
        if (nr[j][0] * nr[v][0] + nr[j][1] * nr[v][1] < lim) return nr[j];
        var x = nr[j][0] + nr[v][0], y = nr[j][1] + nr[v][1], L = Math.sqrt(x * x + y * y) || 1; return [x / L, y / L];
      }
      var pos = [], nor = [], idx = [], base = 0;
      for (j = 0; j < K; j++) {
        a = pts[j]; b = pts[(j + 1) % n]; if (a[0] === 0 && b[0] === 0) continue;
        var na = nv(j, 0), nb = nv(j, 1);
        for (var i = 0; i <= seg; i++) {
          var th = th0 + thL * i / seg, c = Math.cos(th), s = Math.sin(th);
          pos.push(a[0] * c, a[1], a[0] * s, b[0] * c, b[1], b[0] * s); nor.push(na[0] * c, na[1], na[0] * s, nb[0] * c, nb[1], nb[0] * s);
          if (i < seg) { var q = base + i * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
        }
        base += (seg + 1) * 2;
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
    }
    function tube(ri, ro, y0, y1, seg) { return rev([[ri, y0], [ro, y0], [ro, y1], [ri, y1]], seg || 40, { ferme: true }); }
    function cyl(r, h, seg, r2) { return new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, seg || 24); }
    function box(x, y, z) { return new T.BoxGeometry(x, y, z); }
    function rrect(x0, y0, x1, y1, r) {
      var s = new T.Shape(); s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.absarc(x1 - r, y0 + r, r, -PI / 2, 0, false); s.lineTo(x1, y1 - r); s.absarc(x1 - r, y1 - r, r, 0, PI / 2, false);
      s.lineTo(x0 + r, y1); s.absarc(x0 + r, y1 - r, r, PI / 2, PI, false); s.lineTo(x0, y0 + r); s.absarc(x0 + r, y0 + r, r, PI, 1.5 * PI, false); return s;
    }
    function extr(shape, d, bv) { var g = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: !!bv, bevelSize: bv || 0, bevelThickness: bv || 0, bevelSegments: 2, curveSegments: 8 }); g.translate(0, 0, -d / 2); return g; }
    function aPlat(g) { g.rotateX(PI / 2); return g; }   // forme dessinée en (x, z), épaisseur selon y
    function rbox(x, y, z, r, bv) { bv = bv === undefined ? 1.5 : bv; return extr(rrect(-x / 2 + bv, -y / 2 + bv, x / 2 - bv, y / 2 - bv, Math.max(.2, r - bv)), z - 2 * bv, bv); }
    /* Cannelures sur une forme tournée (axe y) : n creux de profondeur relative prof, entre ya et yb. */
    function canneler(g, n, prof, ya, yb) {
      var p = g.attributes.position, i;
      for (i = 0; i < p.count; i++) { var y = p.getY(i); if (y < ya || y > yb) continue; var x = p.getX(i), z = p.getZ(i), u = (y - ya) / (yb - ya), w = Math.min(1, 5 * u, 5 * (1 - u));
        var k = 1 - prof * w * Math.pow(Math.max(0, Math.cos(n * Math.atan2(z, x))), 2); p.setX(i, x * k); p.setZ(i, z * k); }
      g.computeVertexNormals(); return g;
    }
    function toile(w, h, dessin) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
    }
    var POLICE = '"DM Sans", Arial, sans-serif';
    function decal(tex, w, h, par, pos, rot) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({ map: tex, transparent: true, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.position.set(pos[0], pos[1], pos[2]); if (rot) m.rotation.set(rot[0], rot[1], rot[2]); m.raycast = function () {}; par.add(m); return m;
    }

    /* ---------- Poses animées (une pièce va d'une pose à l'autre ; l'éclatement s'ajoute) ---------- */
    var animes = [];
    function poser(o, defs, chemin) {
      o.userData.poses = defs; o.userData.chemin = chemin || null;
      o.userData.pz = { nom: null, u: 1, dur: 1, lift: 0, p0: V(0, 0, 0), q0: new T.Quaternion(), p1: V(0, 0, 0), q1: new T.Quaternion(), p: V(0, 0, 0), ecl: V(0, 0, 0) };
      animes.push(o); aller(o, 'repos', true); return o;
    }
    var eul = new T.Euler();
    function aller(o, nom, instant, dur, lift) {
      var z = o.userData.pz, d = o.userData.poses[nom], r = d.r || [0, 0, 0];
      if (z.nom === nom) { if (instant) z.u = 1; return; }
      z.nom = nom; z.p0.copy(z.p); z.q0.copy(o.quaternion); z.p1.set(d.p[0], d.p[1], d.p[2]); z.q1.setFromEuler(eul.set(r[0], r[1], r[2]));
      z.u = instant ? 1 : 0; z.dur = dur || 1.1; z.lift = lift === undefined ? 26 : lift;
      if (instant) { z.p.copy(z.p1); o.quaternion.copy(z.q1); }
    }
    function arrive(o, nom) { var z = o.userData.pz; return z.nom === nom && z.u >= 1; }
    function majPoses(dt) {
      for (var i = 0; i < animes.length; i++) {
        var o = animes[i], z = o.userData.pz;
        if (z.u < 1) { z.u = Math.min(1, z.u + dt / z.dur); var e = ease(z.u); z.p.lerpVectors(z.p0, z.p1, e); z.p.y += z.lift * Math.sin(PI * e); o.quaternion.copy(z.q0).slerp(z.q1, e); }
        else { z.p.copy(z.p1); o.quaternion.copy(z.q1); }
        o.position.copy(z.p).add(z.ecl);
      }
    }
    function revX(pts, seg, o) { var g = rev(pts, seg, o); g.rotateZ(-PI / 2); return g; }   // profil [rayon, x] autour de l'axe x
    function allerA(o, nom, p, instant, dur, lift) {   // pose dont la position dépend de l'état (bon ou mauvais joint)
      var d = o.userData.poses[nom], z = o.userData.pz;
      if (d.p[0] !== p[0] || d.p[1] !== p[1] || d.p[2] !== p[2]) { d.p = p; if (z.nom === nom) z.nom = '?'; }
      aller(o, nom, instant, dur, lift);
    }
    function refaire(mesh, geo) { mesh.geometry.dispose(); mesh.geometry = geo; if (mesh.userData.cap) mesh.userData.cap.geometry = geo; }
    function poly(shape, pts) { pts.forEach(function (p, i) { if (i) shape.lineTo(p[0], p[1]); else shape.moveTo(p[0], p[1]); }); return shape; }
    function extrB(shape, d, bv, seg) { var g = new T.ExtrudeGeometry(shape, { depth: d - 2 * bv, bevelEnabled: true, bevelSize: bv, bevelThickness: bv, bevelSegments: seg || 2, curveSegments: 10 }); g.translate(0, 0, -(d - 2 * bv) / 2); return g; }


    /* ---------- Solide de révolution dont le rayon dépend aussi de l'angle (filets hélicoïdaux) ----------
       xsO / rO(x, a) : surface extérieure ; xsI / rI(x, a) : surface intérieure ; y = r cos a, z = r sin a. */
    function solide(xsO, rO, xsI, rI, seg) {
      var pos = [], idx = [], n = 0;
      function grille(xs, rf, dehors) {
        var b = n, i, j;
        for (i = 0; i < xs.length; i++) for (j = 0; j <= seg; j++) { var a = 2 * PI * j / seg, r = rf(xs[i], a); pos.push(xs[i], r * Math.cos(a), r * Math.sin(a)); n++; }
        for (i = 0; i < xs.length - 1; i++) for (j = 0; j < seg; j++) {
          var q = b + i * (seg + 1) + j, q1 = q + seg + 1;
          if (dehors) idx.push(q, q + 1, q1, q + 1, q1 + 1, q1); else idx.push(q, q1, q + 1, q + 1, q1, q1 + 1);
        }
      }
      function bout(x, debut) {
        var b = n;
        for (var j = 0; j <= seg; j++) { var a = 2 * PI * j / seg, ro = rO(x, a), ri = rI(x, a); pos.push(x, ro * Math.cos(a), ro * Math.sin(a), x, ri * Math.cos(a), ri * Math.sin(a)); n += 2; }
        for (j = 0; j < seg; j++) { var o = b + 2 * j, i0 = o + 1, o1 = o + 2, i1 = o + 3; if (debut) idx.push(o, i0, o1, o1, i0, i1); else idx.push(o, o1, i0, o1, i1, i0); }
      }
      grille(xsO, rO, true); grille(xsI, rI, false); bout(xsO[0], true); bout(xsO[xsO.length - 1], false);
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    function pas(x0, x1, d) { var o = []; for (var x = x0; x < x1 - 1e-6; x += d) o.push(x); o.push(x1); return o; }
    function tri(t) { t -= Math.floor(t); return 1 - 4 * Math.abs(t - .5); }
    function cla(v, a, b) { return Math.max(a, Math.min(b, v)); }
    function pm(x) { return PM0 - x / 32; }                         // conicité : 1/16 sur le diamètre
    function phase(x, a) { return (x + P * a / (2 * PI)) / P; }
    /* filet mâle du tuyau (bout à x = 0, vers les x négatifs) ; lc : longueur déjà filetée */
    function rExt(x, a, lc) {
      if (lc <= .05 || x < -lc) return RO;
      var r = Math.min(RO, pm(x) + HF / 2 * cla(tri(phase(x, a)), -.8, .8)), f = cla((x + lc) / 1.2, 0, 1);
      return RO + (r - RO) * f;
    }
    /* filet femelle du manchon, exprimé dans le repère du tuyau une fois serré */
    function rIntF(x, a) { return pm(x) + HF / 2 * cla(tri(phase(x, a)), -.8, 1) + JEU; }

    /* ---------- Matières ---------- */
    var BR = E.bruit(1);
    function clipM(m) { m.clipShadows = true; m.clippingPlanes = AUCUN; return m; }
    var mNoir = clipM(mp('fonte', { color: 0x2b2d31, roughness: .55, metalness: .6 }));
    var mFil = clipM(mp('acier', { color: 0x2b2d31, roughness: .4, metalness: .85 }));
    var mMall = clipM(mp('fonte', { color: 0x232427, roughness: .72, metalness: .5, bumpMap: BR, bumpScale: .02 }));
    var mPate = clipM(mp('mat', { color: 0xe9dfb4, roughness: .8, transparent: true, opacity: 0 }));
    var mAcierN = mp('fonte', { color: 0x2c2f34, roughness: .42, metalness: .7 });
    var mGrip = mp('noirMat', { color: 0x1d1e21, roughness: .8 });
    function capM(c) { return new T.MeshBasicMaterial({ color: new T.Color(c), side: T.BackSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); }
    var cTuy = capM('#b9c0c8'), cRac = capM('#7f8893'), cPate = capM('#efe4b4');
    var mBois = (function () {

      var t = toile(256, 256, function (g, w, h) {
        g.fillStyle = '#c9a36b'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { var y = (i * 37.7) % h, a = .05 + .08 * ((i * 7) % 5) / 5; g.strokeStyle = 'rgba(96,62,28,' + a + ')'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5 * Math.sin(i), 170, y - 6 * Math.cos(i * 1.7), w, y + 2); g.stroke(); }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 300, 1 / 300);
      return new T.MeshStandardMaterial({ map: t, roughness: .7 });
    })();


    /* ================= Établi, selle, étau à chaîne ================= */
    var pEtabli = E.piece('etabli', G);
    E.fond(M(rbox(760, 40, 520, 7, 3), mBois, pEtabli, { pos: [10, -20, -10], aretes: false }));
    var pSelle = E.piece('selle', G);
    var sSelle = poly(new T.Shape(), [[-26, 0], [26, 0], [26, 8], [15, 14], [RO * 1.6, YA - RO * .3], [RO * .72, YA - RO * .69 + .3], [0, YA - RO * 1.3], [-RO * .72, YA - RO * .69 + .3], [-RO * 1.6, YA - RO * .3], [-15, 14], [-26, 8]]);
    [-275, 115].forEach(function (x) { var g = extrB(sSelle, 16, 1.5); g.rotateY(PI / 2); M(g, 'noir', pSelle, { pos: [x, 0, 0], aretes: false }); });
    var pEtau = E.piece('etau', G), XE = -150, mBleu = mp('peint', { color: 0x30536f, roughness: .5 });
    M(rbox(130, 12, 96, 12, 3), mBleu, pEtau, { pos: [XE, 6, 0], aretes: false });
    var sCorps = poly(new T.Shape(), [[-30, 12], [30, 12], [26, YA - RO - 14], [20, YA - RO * .55], [9, YA - RO * .55], [0, YA - RO - 1.4], [-9, YA - RO * .55], [-20, YA - RO * .55], [-26, YA - RO - 14]]);
    var gC = extrB(sCorps, 60, 3, 3); gC.rotateY(PI / 2); M(gC, mBleu, pEtau, { pos: [XE, 0, 0], aretes: false });
    [-1, 1].forEach(function (sg) {   // mâchoires en V dentées
      var m = M(box(48, 3, 13), mp('acier', { roughness: .35 }), pEtau, { pos: [XE, YA - RO * .88, sg * 7.3], aretes: false }); m.rotation.x = -sg * .78;
      var h = M(new T.TorusGeometry(5, 1.8, 8, 16), mAcierN, pEtau, { pos: [XE, YA - RO - 8, sg * 30], aretes: false });   // crochets de la chaîne
    });
    var mCh = mp('acier', { color: 0x9aa1a8, roughness: .3, metalness: .95 }), gMail = new T.TorusGeometry(4.2, 1.25, 6, 12);
    for (var km = 0; km <= 18; km++) {   // chaîne par-dessus le tuyau
      var a = -.25 + (PI + .5) * km / 18, rr = RO + 2.6, mail = M(gMail, mCh, pEtau, { pos: [XE, YA + rr * Math.sin(a), rr * Math.cos(a)], aretes: false });
      mail.rotation.x = -a + PI / 2; mail.scale.set(1, 1.45, 1); if (km % 2) mail.rotation.y = PI / 2;
    }
    var vt = M(cyl(4, 70, 12), 'tige', pEtau, { pos: [XE, YA - RO - 22, 52], aretes: false }); vt.rotation.x = PI / 2;
    var vb = M(cyl(3, 80, 10), 'tige', pEtau, { pos: [XE, YA - RO - 22, 88], aretes: false }); vb.rotation.z = PI / 2;

    /* ================= Tuyau de gauche ================= */
    var coupables = [];
    function coupable(mesh, cap) { if (mesh.userData.cap) { if (cap) mesh.userData.cap.material = cap; else { mesh.remove(mesh.userData.cap); mesh.userData.cap = null; } } coupables.push({ m: mesh }); return mesh; }
    function piece(geo, mat, par, cap) { return coupable(M(geo, mat, par, { plan: 'z', capType: 'noir', aretes: false }), cap); }
    function tubeX(r0, r1, x0, x1, seg) { return revX([[r0, x0], [r1, x0], [r1, x1], [r0, x1]], seg || 40, { ferme: true }); }
    var pT = E.piece('tuyau', G); pT.position.y = YA;
    piece(tubeX(RI, RO, -LT, -LF - 1.5), mNoir, pT, cTuy);
    var XS = pas(-LF - 2, 0, P / 5), XS0 = [-LF - 2, 0], SEG = 32;
    function geoFil(lc) { return solide(XS, function (x, a) { return rExt(x, a, lc); }, XS0, function () { return RI; }, SEG); }
    var fil = piece(geoFil(LF), mFil, pT, cTuy);
    var gChute = new T.Group(); pT.add(gChute);
    poser(gChute, { repos: { p: [0, 0, 0] }, leve: { p: [6, 0, 30] }, etabli: { p: [40, -YA + RO, 175], r: [0, .3, 0] } });
    M(tubeX(RI, RO, .4, LCH), mNoir, gChute, { aretes: false });
    var marqueC = coupable(new T.Mesh(revX([[RO + .3, -.8], [RO + .3, .8]], 40, { th0: PI * .35, thL: PI * .75 }), new T.MeshBasicMaterial({ color: 0xf2f2ec, side: T.DoubleSide })), null); marqueC.raycast = function () {}; pT.add(marqueC);
    var bavure = piece(revX([[RI - 1, -.5], [RI, -2.6], [RI, -.05]], 32, { ferme: true }), mFil, pT, cTuy);
    /* pâte à joint : remplit les creux entre les filets (entre le filet mâle et le filet femelle serré) */
    var XP = XS.filter(function (x) { return x >= -15 && x <= -.2; });   // même grille que le filet : pas de facettes qui se croisent
    var pate = piece(solide(XP, function (x, a) { return rIntF(x, a) - .05; }, XP, function (x, a) { return rExt(x, a, LF) + .05; }, SEG), mPate, pT, cPate);

    /* ================= Manchon de fonte malléable + mamelon de droite ================= */
    var gF = new T.Group(); G.add(gF); gF.position.set(XF + P * N_REPOS, YA, 0);
    var pR = E.piece('raccord', gF), XD = -XF + 2 * XF;   // bout du mamelon de droite dans le repère du manchon : u = 6,5
    var XSO = [-LC / 2, -LC / 2 + .8, -LC / 2 + 4, -LC / 2 + 5.2, LC / 2 - 5.2, LC / 2 - 4, LC / 2 - .8, LC / 2];
    function rOutF(u) { var d = LC / 2 - Math.abs(u); return d < .8 ? 16.9 + .7 * d / .8 : d < 4 ? 17.6 : d < 5.2 ? 17.6 - 1.2 * (d - 4) / 1.2 : 16.4; }
    function rInF(u, a) {
      if (u < -2) return rIntF(u + XF, a);                    // filet femelle gauche (accordé au tuyau serré)
      if (u > 2) return rIntF(-u + XF, a);                    // filet femelle droit (miroir, accordé au mamelon)
      return pm(XF) + HF / 2 + JEU + .2;                      // petit dégagement au centre
    }
    piece(solide(XSO, function (u) { return rOutF(u); }, pas(-LC / 2, LC / 2, P / 5), rInF, SEG), mMall, pR, cRac);
    var pT2 = E.piece('tuyau', gF); pT2.userData.sansNom = true;
    var XS2 = pas(XF, XF + LF + 2, P / 5);
    piece(solide(XS2, function (u, a) { return rExt(-u + XF, a, LF); }, [XF, XF + LF + 2], function () { return RI; }, SEG), mFil, pT2, cTuy);
    piece(tubeX(RI, RO, XF + LF + 1.5, XF + LD), mNoir, pT2, cTuy);
    var XP2 = XS2.filter(function (u) { return u >= XF + .2 && u <= XF + 15; });
    piece(solide(XP2, function (u, a) { return rIntF(-u + XF, a) - .05; }, XP2, function (u, a) { return rExt(-u + XF, a, LF) + .05; }, SEG), clipM(mp('mat', { color: 0xe9dfb4, roughness: .8 })), pT2, cPate);
    /* eau : colonne transparente en retrait de 1 mm */
    var mEau = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .06, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 });
    var eauM = new T.Mesh(revX([[0, -LT + 2], [RI - 1, -LT + 2], [RI - 1, 0], [0, 0]], 28), mEau); eauM.raycast = function () {}; eauM.renderOrder = -1; eauM.visible = false; pT.add(eauM);
    var eauD = new T.Mesh(revX([[0, -LC / 2], [RI - 1, -LC / 2], [RI - 1, XF + LD - 2], [0, XF + LD - 2]], 28), mEau); eauD.raycast = function () {}; eauD.renderOrder = -1; eauD.visible = false; gF.add(eauD);
    var bulles = []; for (var kb = 0; kb < 6; kb++) { var bu = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: .55, depthWrite: false })); bu.raycast = function () {}; bu.visible = false; bu.userData.ph = kb / 6; G.add(bu); bulles.push(bu); }
    var mGoutte = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .05, transparent: true, opacity: .75, depthWrite: false, clearcoat: 1 });
    var gouttes = []; for (var kg = 0; kg < 5; kg++) { var go = new T.Mesh(new T.SphereGeometry(1.7, 10, 8), mGoutte); go.raycast = function () {}; go.visible = false; go.userData.ph = kg / 5; G.add(go); gouttes.push(go); }
    var flaque = new T.Mesh(new T.CircleGeometry(1, 28), mGoutte); flaque.rotation.x = -PI / 2; flaque.position.set(0, .6, 6); flaque.raycast = function () {}; flaque.visible = false; G.add(flaque);

    /* ================= Filière à cliquet + coussinets ================= */
    var pFil = E.piece('filiere', G);
    poser(pFil, { repos: { p: [150, 48, -150], r: [0, 0, PI / 2] }, approche: { p: [40, YA, 0], r: [0, 0, 0] }, travail: { p: [0, YA, 0] } });
    var gFil = new T.Group(); pFil.add(gFil);
    M(revX([[RO + 2.2, 0], [44, 0], [46, 2], [46, 30], [44, 32], [RO + 2.2, 32]], 40, { ferme: true, lisse: 30 }), mAcierN, gFil, { aretes: false });
    M(revX([[RO + 2.2, 32], [36, 32], [36, 38], [RO + 6, 38]], 40, { ferme: true }), 'acier', gFil, { aretes: false });
    for (var kc = 0; kc < 4; kc++) {   // coussinets (peignes de coupe) : 4 dents d'acier qui taillent le filet
      var cs = M(box(30, RO + 2.4 - 11.9, 9), mp('acier', { color: 0xd8dde2, roughness: .25 }), gFil, { aretes: false });
      var ac = kc * PI / 2 + PI / 4, rc = (RO + 2.4 + 11.9) / 2; cs.position.set(16, rc * Math.cos(ac), rc * Math.sin(ac)); cs.rotation.x = ac;
    }
    var gMan = new T.Group(); gFil.add(gMan);   // manche du cliquet
    M(revX([[0, -10], [12, -10], [14, -7], [14, 7], [12, 10], [0, 10]], 24, { lisse: 30 }), mAcierN, gMan, { pos: [16, 52, 0], aretes: false }).rotation.z = PI / 2;
    var tg = M(cyl(10, 300, 20), 'tige', gMan, { pos: [16, 52 + 160, 0], aretes: false });
    M(canneler(rev([[0, 0], [12, 0], [14, 4], [14, 110], [12, 116], [0, 116]], 24, { lisse: 50 }), 10, .06, 6, 110), mGrip, gMan, { pos: [16, 52 + 200, 0], aretes: false });
    var lev = M(box(6, 16, 10), 'rouge', gMan, { pos: [16, 66, 15], aretes: false });   // levier d'inversion du cliquet

    /* ================= Burette d'huile de coupe ================= */
    var pHui = E.piece('huile', G);
    poser(pHui, { repos: { p: [230, 0, 150] }, verse: { p: [-10, YA + 86, 34], r: [.0, 0, .95] } });
    M(rev([[0, 0], [40, 0], [42, 4], [42, 34], [34, 56], [12, 72], [9, 82], [0, 82]], 32, { lisse: 40 }), mp('acier', { color: 0x7d8790, roughness: .35 }), pHui, { aretes: false });
    var texH = toile(512, 96, function (g, w, h) { g.fillStyle = '#f2efe6'; g.fillRect(0, 0, w, h); g.fillStyle = '#3c4a5a'; g.fillRect(0, 0, w, 14); g.fillRect(0, h - 14, w, 14); g.fillStyle = '#16181b'; g.textAlign = 'center'; g.font = '700 32px ' + POLICE; g.fillText('HUILE DE COUPE', w / 4, 60); g.fillText('HUILE DE COUPE', w * 3 / 4, 60); });
    var eH = new T.Mesh(new T.CylinderGeometry(42.3, 42.3, 22, 32, 1, true), new T.MeshStandardMaterial({ map: texH, roughness: .6 })); eH.position.y = 18; eH.raycast = function () {}; pHui.add(eH);
    M(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 80, 0), V(8, 112, 0), V(40, 150, 0), V(96, 172, 0)]), 24, 2.6, 8, false), 'laiton', pHui, { aretes: false });
    var gouH = []; for (var kh = 0; kh < 3; kh++) { var gh = new T.Mesh(new T.SphereGeometry(1.6, 8, 6), new T.MeshPhysicalMaterial({ color: col(0x9a7a2a), roughness: .1, clearcoat: 1, transparent: true, opacity: .85 })); gh.raycast = function () {}; gh.visible = false; gh.userData.ph = kh / 3; G.add(gh); gouH.push(gh); }

    /* ================= Pot de pâte à joint et son pinceau ================= */
    var pPot = E.piece('pate', G); pPot.position.set(250, 0, -60);
    M(rev([[0, 0], [30, 0], [31, 2], [31, 54], [29, 58], [0, 58]], 32, { lisse: 40 }), mp('acier', { color: 0xc9ccd0, roughness: .35 }), pPot, { aretes: false });
    var texP = toile(512, 128, function (g, w, h) { g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#b8862b'; g.fillRect(0, 0, w, 22); g.fillStyle = '#16181b'; g.textAlign = 'center'; g.font = '700 30px ' + POLICE; g.fillText('PÂTE À JOINT', w / 4, 72); g.fillText('PÂTE À JOINT', 3 * w / 4, 72); g.font = '500 18px ' + POLICE; g.fillText('filets de tuyau', w / 4, 100); g.fillText('filets de tuyau', 3 * w / 4, 100); });
    var eP = new T.Mesh(new T.CylinderGeometry(31.3, 31.3, 40, 32, 1, true), new T.MeshStandardMaterial({ map: texP, roughness: .6 })); eP.position.y = 27; eP.raycast = function () {}; pPot.add(eP);
    var pPin = E.piece('pate', G); pPin.userData.sansNom = true; pPin.position.set(250, 58, -60);
    M(rev([[0, 0], [20, 0], [21, 3], [21, 12], [0, 12]], 28, { lisse: 40 }), 'noir', pPin, { aretes: false });
    M(cyl(2, 70, 10), 'tige', pPin, { pos: [0, -35, 0], aretes: false });
    M(cyl(5, 16, 14, 7), mp('mat', { color: 0xe3d7a6, roughness: .9, bumpMap: BR, bumpScale: .06 }), pPin, { pos: [0, -76, 0], aretes: false });
    var PIN_REP = pPin.position.clone();

    /* ================= Clés à tuyau (deux) : repère local, tuyau selon z, manche vers -y ================= */
    function cle(id, R) {
      var p = E.piece(id, G), g = new T.Group(); p.add(g);
      var mAlu = mp('galva', { color: 0xaab1b8, roughness: .38 }), mDent = mp('acier', { color: 0x5a6068, roughness: .4 });
      var sM = poly(new T.Shape(), [[-15, -R - 16], [15, -R - 16], [12, -R - 320], [0, -R - 330], [-12, -R - 320]]);
      M(extrB(sM, 16, 3, 3), mAlu, g, { aretes: false });
      var sT = new T.Shape(); sT.moveTo(-R * .95, -R - 1); for (var i = 0; i < 9; i++) { var x = -R * .95 + i * (R * .95 + 12) / 8; sT.lineTo(x + 1, -R - 1 + (i % 2 ? 0 : -1.6)); }
      sT.lineTo(14, -R - 1); sT.lineTo(20, -R - 12); sT.lineTo(15, -R - 22); sT.lineTo(-R * .9, -R - 16); sT.lineTo(-R * .95, -R - 1);
      M(extrB(sT, 20, 1.2), mDent, g, { aretes: false });                                      // mâchoire fixe (talon)
      var sC = new T.Shape(); sC.moveTo(16, -R - 26); sC.lineTo(26, -R - 26); sC.lineTo(26, R + 16); sC.quadraticCurveTo(26, R + 24, 16, R + 24); sC.lineTo(-R * .7, R + 24); sC.quadraticCurveTo(-R * 1.1, R + 22, -R * .95, R + 9);
      for (i = 0; i < 9; i++) { var xx = -R * .9 + i * (R * .9 + 14) / 8; sC.lineTo(xx, R + 1 + (i % 2 ? 0 : 1.6)); } sC.lineTo(14, R + 1); sC.lineTo(16, R - 6); sC.lineTo(16, -R - 26);
      M(extrB(sC, 18, 1.2), mDent, g, { aretes: false });                                      // mâchoire à crochet
      var ec = canneler(rev([[0, 0], [13, 0], [14.5, 2], [14.5, 16], [13, 18], [0, 18]], 28, { lisse: 50 }), 16, .08, 2, 16);
      M(ec, mDent, g, { pos: [21, -R - 52, 0], aretes: false });                              // écrou moleté de réglage
      return { p: p, g: g };
    }
    var c1 = cle('cle', RO + 1.2), c2 = cle('cle', 18.8);
    poser(c1.p, { repos: { p: [-60, 9, 190], r: [-PI / 2, 0, -1.4] }, tient: { p: [-34, YA, 0], r: [-PI / 2, PI / 2, 0] } });
    poser(c2.p, { repos: { p: [-60, 27, 230], r: [-PI / 2, 0, -1.4] } });
    c2.p.userData.sansNom = true;
    /* ================= Ruban à mesurer (sans marque) et marqueur ================= */
    var LMAX = 426.67, L_MES = LT + 30;
    var pRub = E.piece('ruban', G);
    poser(pRub, { repos: { p: [-330, 4, 120], r: [0, .3, 0] }, mesure: { p: [-LT, RO + YA + .7, -5.5] } });
    var texLame = toile(2048, 120, function (g, w, h) {
      g.fillStyle = '#f3c416'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181b'; g.strokeStyle = '#16181b'; g.textAlign = 'center';
      var px = w / LMAX, i, x;
      for (i = 0; i <= LMAX; i++) { x = i * px; var cm = i % 10 === 0, d5 = i % 5 === 0; g.fillRect(x - (cm ? 1.5 : .8), h - (cm ? 40 : d5 ? 28 : 18), cm ? 3 : 1.6, cm ? 40 : d5 ? 28 : 18); if (cm && i) { g.font = '700 26px ' + POLICE; g.fillText(String(i / 10), x, h - 46); } }
      for (i = 0; i <= 16 * 17; i++) { x = i * 25.4 / 16 * px; var po = i % 16 === 0, dm = i % 8 === 0, qt = i % 4 === 0, hh = po ? 44 : dm ? 32 : qt ? 24 : i % 2 === 0 ? 17 : 11; g.fillRect(x - (po ? 1.5 : .8), 0, po ? 3 : 1.6, hh); if (po && i) { g.font = '700 30px ' + POLICE; g.fillStyle = '#c3151c'; g.fillText(String(i / 16), x + 16, 50); g.fillStyle = '#16181b'; } }
    });
    texLame.wrapS = T.ClampToEdgeWrapping;
    var geoLame = new T.PlaneGeometry(1, 25); geoLame.translate(.5, 0, 0); geoLame.rotateX(-PI / 2);
    var lame = new T.Mesh(geoLame, new T.MeshStandardMaterial({ map: texLame, roughness: .45, metalness: .25, side: T.DoubleSide })); lame.castShadow = true; pRub.add(lame);    M(box(1.6, 10, 19), 'acier', pRub, { pos: [-.8, -4.4, 0], aretes: false }); M(box(10, 1, 19), 'acier', pRub, { pos: [4, .6, 0], aretes: false });   // crochet
    var gBoit = new T.Group(); pRub.add(gBoit);
    M(extrB(rrect(0, -3, 80, 72, 17), 40, 3, 3), 'noir', gBoit, { aretes: false });
    [-1, 1].forEach(function (sg) { M(extrB(rrect(12, 9, 68, 61, 12), 2.4, .8), 'jaune', gBoit, { pos: [0, 0, sg * 19.6], aretes: false }); });
    M(extrB(rrect(24, 71, 46, 78, 2.5), 16, 1.5), 'jaune', gBoit, { aretes: false });      // frein de la lame
    M(extrB(rrect(-1, -3, 5, 12, 1.5), 30, 1), 'noirMat', gBoit, { aretes: false });       // sortie de la lame
    var pMq = E.piece('marqueur', G);
    poser(pMq, { repos: { p: [-190, 7.2, 215], r: [0, 0, PI / 2] }, marque: { p: [0, YA + RO * .78, RO * .66], r: [.75, 0, -.35] } });
    var gMq = new T.Group(); pMq.add(gMq);
    M(rev([[0, 0], [1.1, 0], [1.8, 5], [3.2, 7], [4.2, 16], [0, 16]], 16, { lisse: 30 }), mp('noirMat', { color: 0x202226 }), gMq, { aretes: false });    // pointe
    M(rev([[0, 16], [6.6, 16], [7, 18], [7, 118], [6.2, 122], [0, 122]], 20, { lisse: 40 }), mp('plast', { color: 0x2b2e33, roughness: .35 }), gMq, { aretes: false });
    M(rev([[7.05, 60], [7.05, 100]], 20), mp('plast', { color: 0xe9eaec, roughness: .5 }), gMq, { aretes: false });

    /* ================= Coupe-tube à molette (d'après la photo du vrai outil : corps rouge en crochet, galets chromés,
       molette noire sur coulisseau, panneau au logo blanc, grosse poignée noire cannelée) + coupe-tube compact =================
       Repère : le tuyau passe à l'origine (axe y) ; la poignée est vers +x ; le crochet enveloppe le tuyau du côté -x. */
    var pCt = E.piece('coupetube', G);
    poser(pCt, { repos: { p: [-250, 10.6, -120], r: [0, .3, 0] }, travail: { p: [0, YA, 0], r: [-2.0, 0, -PI / 2] }, recul: { p: [60, YA + 40, 90], r: [-2.4, 0, -PI / 2] } });
    var gCt = new T.Group(); pCt.add(gCt);
    var sC = new T.Shape(), RJ = 14.5, d2r = PI / 180;
    sC.moveTo(-8, -21);
    sC.splineThru([[-15, -24.5], [-34, -17], [-40, -4], [-40, 10], [-33, 26], [-18, 40], [0, 46], [14, 42], [26, 28], [38, 19.5]].map(function (p) { return new T.Vector2(p[0], p[1]); }));
    sC.lineTo(78, 16); sC.lineTo(78, -15); sC.lineTo(42, -15); sC.lineTo(33, -10); sC.lineTo(27, -5); sC.lineTo(27, 10); sC.lineTo(20, 17);
    sC.lineTo(RJ * Math.cos(60 * d2r), RJ * Math.sin(60 * d2r)); sC.absarc(0, 0, RJ, 60 * d2r, 245 * d2r, false); sC.lineTo(-8, -21);
    var gCorps = new T.ExtrudeGeometry(sC, { depth: 15, bevelEnabled: true, bevelSize: 2.4, bevelThickness: 2.5, bevelSegments: 3, curveSegments: 10 }); gCorps.translate(0, 0, -7.5); aPlat(gCorps);
    var mRougeC = mp('fonte', { color: 0x3b4046, roughness: .5, metalness: .6, bumpMap: BR, bumpScale: .012 });   // coupe-tube à acier, générique
    M(gCorps, mRougeC, gCt, { aretes: false });
    [125, 160, 200, 235].forEach(function (a) {   // galets chromés et leurs axes noirs
      var x = (RO + 5.5) * Math.cos(a * d2r), z = (RO + 5.5) * Math.sin(a * d2r);
      M(rev([[0, -4.6], [4.9, -4.6], [5.5, -3.6], [5.5, 3.6], [4.9, 4.6], [0, 4.6]], 20, { lisse: 30 }), 'chrome', gCt, { pos: [x, 0, z], aretes: false });
      M(cyl(2.5, 20.5, 12), 'noirMat', gCt, { pos: [x, 0, z], aretes: false });
    });
    M(rev([[0, -.9], [7.4, -.9], [8.3, 0], [7.4, .9], [0, .9]], 32, { lisse: 20 }), mp('noir', { color: 0x1d1f22, roughness: .3 }), gCt, { pos: [RO + 8.3, 0, 0], aretes: false });   // molette de coupe
    M(rbox(15, 9, 12, 2.5, 1.2), 'noir', gCt, { pos: [RO + 14, 0, 0], aretes: false });                              // coulisseau
    M(cyl(1.9, 9.6, 10), 'acier', gCt, { pos: [RO + 8.3, 0, 0], aretes: false });
    var gBtn = canneler(rev([[0, 0], [16.5, 0], [19.4, 4.5], [20.8, 14], [20.8, 31], [18.6, 41.5], [14.5, 46], [0, 46]], 48, { lisse: 60 }), 8, .085, 5, 42); gBtn.rotateZ(-PI / 2);
    M(gBtn, mp('noir', { color: 0x1c1d20, roughness: .55, clearcoat: .15 }), gCt, { pos: [78, 0, .5], aretes: false });   // poignée de vissage en tonneau, cannelée
    /* ================= Alésoir conique (intérieur-extérieur) ================= */
    var pAl = E.piece('alesoir', G);
    poser(pAl, { repos: { p: [-200, 41, 160], r: [PI, 0, 0] }, travail: { p: [0, YA, 0], r: [0, 0, -PI / 2] } });
    var gAl = new T.Group(); pAl.add(gAl);
    M(cyl(3, 30, 12, 19), mp('acier', { flatShading: true, roughness: .28 }), gAl, { pos: [0, 1.93, 0], angle: 10 });
    M(canneler(rev([[0, 16.5], [18.5, 16.5], [21.5, 19.5], [21.5, 37.5], [19, 41], [0, 41]], 42, { lisse: 50 }), 14, .07, 19, 38), 'noir', gAl, { aretes: false });
    M(rev([[0, 41], [14, 41], [4, 33]], 20), mp('acier', { roughness: .3, side: T.DoubleSide }), gAl, { aretes: false });   // cône creux pour ébavurer l'extérieur
    /* ================= Linge ================= */
    var pLin = E.piece('linge', G);
    poser(pLin, { repos: { p: [120, 8, 195] }, travail: { p: [0, YA, 0] } });
    var gLinA = new T.Group(), gLin = new T.Group(); pLin.add(gLinA); gLinA.add(gLin);
    var geoLin = new T.IcosahedronGeometry(1, 3), pl = geoLin.attributes.position;
    for (var il = 0; il < pl.count; il++) { var x = pl.getX(il), y = pl.getY(il), z = pl.getZ(il), k = 1 + .16 * Math.sin(7 * x + 3 * y) * Math.cos(5 * z + 2 * x) + .1 * Math.sin(11 * y + 4 * z); pl.setXYZ(il, x * k, y * k, z * k); }
    geoLin.computeVertexNormals();
    var lin = M(geoLin, mp('mat', { color: 0xc9ccd0, roughness: 1, bumpMap: BR, bumpScale: .05 }), gLin, { aretes: false }); gLin.scale.set(26, 9, 20);

    /* =====================================================================
       Simulation
       ===================================================================== */
    var qual = 'bon', demo = false, etape = 0, tau = 0, an = {}, temps = 0, coupe = false, tEcl = 0;
    var coupeFait = true, kMarqueC = 0, kBav = 0, Lc = LF, cleFil = '', kPate = 1, N = 0, Lr = 4, eau = false, kEau = 0, kFuite = 0, msg = '', swing = PI / 2, cleOn = false;
    var NB = 10, I_EAU = 9;
    function nFinal() { return qual === 'lache' ? N_MAIN : 0; }
    var OUTILS = [pCt, pAl, pFil, pHui, pLin, pRub, pMq, c1.p, c2.p];
    function depart(i, instant) {
      tau = 0; an = {}; msg = ''; cleOn = false;
      var fini = i < 0;
      coupeFait = fini || i > 2; aller(gChute, coupeFait ? 'etabli' : 'repos', true);
      kMarqueC = i === 2 ? 1 : 0; kBav = i === 3 ? 1 : 0;
      Lc = (fini || i > 4) ? LF : 0;
      kPate = (qual !== 'sanspate' && (fini || i > 6)) ? 1 : 0;
      N = (fini || i > 7) ? nFinal() : N_REPOS;
      eau = !fini && i === I_EAU;
      OUTILS.forEach(function (o) { aller(o, 'repos', instant); });
    }
    function cibleP(dt, tx) { pPin.position.lerp(tx || PIN_REP, Math.min(1, dt * 7)); }
    function gestes(dt) {
      var i = etape;
      Lr += ((i === 1 && arrive(pRub, 'mesure')) ? 1 : -2.6) * 230 * dt; Lr = Math.max(4, Math.min(L_MES, Lr));
      if (i === 1) {
        aller(pRub, 'mesure', false, 1.1, 40);
        if (Lr >= L_MES) { aller(pMq, 'marque', false, 1, 40); if (arrive(pMq, 'marque')) { an.m = (an.m || 0) + dt; kMarqueC = cl(an.m / .6); } }
      } else if (Lr <= 5) aller(pRub, 'repos');
      if (i === 2) {
        if (!an.coupe) { aller(pCt, 'travail', false, 1.2, 30); if (arrive(pCt, 'travail')) { an.rot = (an.rot || 0) + dt * 3.4; if (an.rot >= 6 * PI) { an.coupe = 1; an.t2 = 0; coupeFait = true; kMarqueC = 0; kBav = 1; } } }
        else { an.t2 += dt; aller(pCt, 'recul', false, 1, 0); aller(gChute, an.t2 < 1 ? 'leve' : 'etabli', false, an.t2 < 1 ? .8 : 1.2, an.t2 < 1 ? 0 : 30); }
      }
      gCt.rotation.y = (i === 2 && !an.coupe) ? (an.rot || 0) : 0;
      if (i === 3) { aller(pAl, 'travail', false, 1.2, 40); if (arrive(pAl, 'travail')) { an.al = Math.min(3 * PI, (an.al || 0) + dt * 4); kBav = 1 - cl(an.al / (2.4 * PI)); } }
      gAl.rotation.y = i === 3 ? (an.al || 0) : 0;
      /* fileter : huile, puis la filière avance en taillant le filet, au cliquet */
      var osc = 0, xd = 0;
      if (i === 4) {
        if (!an.h) { aller(pHui, 'verse', false, 1.1, 40); if (arrive(pHui, 'verse')) { an.hv = (an.hv || 0) + dt; if (an.hv > 1.6) an.h = 1; } }
        else {
          aller(pHui, 'repos', false, 1.1, 40);
          if (!an.f) { aller(pFil, an.ap ? 'travail' : 'approche', false, 1.2, an.ap ? 0 : 40); if (arrive(pFil, 'approche')) an.ap = 1;
            if (arrive(pFil, 'travail')) { an.c = Math.min(1, (an.c || 0) + dt / 7); Lc = LF * an.c; osc = .7 * Math.sin(an.c * 9 * 2 * PI); if (an.c >= 1) { an.f = 1; an.t3 = 0; } } }
          else { an.t3 += dt; Lc = LF; if (an.t3 < 1.4) xd = -LF + an.t3 / 1.4 * (LF + 30); else aller(pFil, 'repos', false, 1.4, 40); }
        }
        if (!an.f) xd = -Lc;
      }
      gFil.position.x = xd; gFil.rotation.x = osc;
      gouH.forEach(function (g) { g.visible = i === 4 && arrive(pHui, 'verse') && !an.h; if (!g.visible) return; var ph = (g.userData.ph + temps * 1.4) % 1; g.position.set(-6 + 2 * g.userData.ph, YA + RO + 40 - 40 * ph, 6); });
      if (i === 5) { aller(pLin, 'travail', false, 1.2, 40); if (arrive(pLin, 'travail')) { an.w = Math.min(1, (an.w || 0) + dt / 3); gLinA.rotation.x = -an.w * 4 * PI; gLin.position.set(-LF / 2 - 2 * Math.sin(an.w * 30), RO + 7, 0); if (an.w >= 1) aller(pLin, 'repos', false, 1.2, 40); } }
      else { gLinA.rotation.x = 0; gLin.position.set(0, 0, 0); }
      if (i === 6 && qual !== 'sanspate') {   // pâte au pinceau, dans le sens des filets
        var tt = tau - .5, f = cl(tt / 4);
        if (tt > 0 && f < 1) { var a = f * 6 * PI; cibleP(dt, V(-2 - 13 * f, YA + (RO + 3.5) * Math.cos(a) + 76, (RO + 3.5) * Math.sin(a))); kPate = Math.max(kPate, cl(f * 1.2)); } else cibleP(dt);
      } else { cibleP(dt); if (i === 6) msg = 'oubli'; }
      if (i === 7) {   // visser : glisser, à la main, puis à la clé
        if (!an.v) { N = Math.max(N_DEP, N - dt * (N_REPOS - N_DEP) / 1.2); if (N <= N_DEP) an.v = 1; }
        else if (!an.m2) { N = Math.max(N_MAIN, N - dt * 1.6); if (N <= N_MAIN) an.m2 = 1; }
        else if (qual !== 'lache') {
          aller(c1.p, 'tient', false, 1.2, 40); cleOn = true;
          if (arrive(c1.p, 'tient')) {
            an.s = (an.s || 0) + dt;
            var cyc = 1.15, k = Math.floor(an.s / cyc), u = (an.s - k * cyc) / cyc;
            if (k < 6) { if (u < .7) { var e = ease(u / .7); N = Math.max(0, N_MAIN - (k + e) / 2); swing = PI / 2 + PI * e; } else swing = PI / 2 + PI * (1 - ease((u - .7) / .3)); }
            else { N = 0; swing = PI / 2; cleOn = an.s < 6 * cyc + .4; if (!cleOn) aller(c1.p, 'repos', false, 1.2, 40); }
          }
        }
      }
    }
    function rendu(dt) {
      var lc = Lc.toFixed(1);
      if (lc !== cleFil) { cleFil = lc; refaire(fil, geoFil(Lc)); }
      marqueC.visible = kMarqueC > .02 && !coupeFait; bavure.visible = kBav > .02;
      mFil.color.copy(col(0x2b2d31)).lerp(col(0xa9aeb4), cl(Lc / LF)); mFil.roughness = .45 - .15 * cl(Lc / LF);
      pate.visible = kPate > .02; mPate.opacity = kPate; mPate.transparent = kPate < .99; mPate.depthWrite = kPate > .99;
      lame.scale.x = Lr; texLame.repeat.x = Lr / LMAX; gBoit.position.x = Lr;
      /* manchon : il avance d'un pas par tour (filet hélicoïdal) */
      var nn = Math.max(N, 0), rot = -2 * PI * Math.min(nn, N_DEP);
      gF.position.set(XF + P * nn + 70 * ease(tEcl), YA, 0); gF.rotation.x = rot;
      if (cleOn) { c2.p.position.set(gF.position.x, YA, 0); c2.p.rotation.set(swing, PI / 2, 0); }
      /* eau, bulles, fuite */
      var place = N <= N_MAIN + .01 && tEcl < .01;
      kEau += ((eau && place ? 1 : 0) - kEau) * Math.min(1, dt * 3);
      eauM.visible = eauD.visible = kEau > .02; mEau.opacity = .55 * kEau;
      bulles.forEach(function (b) {
        b.visible = kEau > .3; if (!b.visible) return;
        var ph = (b.userData.ph + temps * .16) % 1; b.position.set(-LT + 6 + ph * (LT + LD), YA - (RI - 3) * .6 + 1.5 * Math.sin(b.userData.ph * 40 + temps * 1.3), 2 * Math.cos(b.userData.ph * 23)); b.scale.set(1.9, .9, .9);
      });
      var fuit = kEau > .5 && qual !== 'bon';
      kFuite += ((fuit ? 1 : 0) - kFuite) * Math.min(1, dt * (fuit ? .5 : 4));
      var xf = gF.position.x - LC / 2 + 1.5;
      gouttes.forEach(function (g) {
        g.visible = fuit; if (!fuit) return;
        var ph = (g.userData.ph + temps * .75) % 1; g.position.set(xf + 1.5 * Math.sin(g.userData.ph * 30), YA - 17.6 - 2 - (YA - 21) * ph * ph, 2.5 + 2 * Math.cos(g.userData.ph * 17)); g.scale.set(1, 1.25, 1);
      });
      flaque.visible = kFuite > .03; flaque.scale.setScalar(3 + 20 * kFuite); flaque.position.x = xf;
    }
    function majCoupe() {
      coupables.forEach(function (q) {
        var on = coupe, pls = on ? PL : AUCUN, mt = q.m.material;
        if (mt.clippingPlanes !== pls) { mt.clippingPlanes = pls; mt.needsUpdate = true; }
        var cp = q.m.userData.cap; if (cp) { cp.visible = on && q.m.visible; if (cp.material.clippingPlanes !== pls) { cp.material.clippingPlanes = pls; cp.material.needsUpdate = true; } }
      });
    }
    function eclOffset(o, tt) {
      var ch = o.userData.chemin, z = o.userData.pz.ecl.set(0, 0, 0); if (!ch) return;
      for (var i = 0; i < ch.length; i++) { var q = ch[i], u = ease((tt - q[0]) / (q[1] - q[0])); z.x += q[2] * u; z.y += q[3] * u; z.z += q[4] * u; }
    }
    function frame(dt) {
      temps += dt; tau += dt;
      if (demo) gestes(dt); else { Lr = Math.max(4, Lr - 600 * dt); gFil.position.x = 0; gFil.rotation.x = 0; gLinA.rotation.x = 0; gLin.position.set(0, 0, 0); gCt.rotation.y = gAl.rotation.y = 0; cibleP(dt); }
      animes.forEach(function (o) { eclOffset(o, tEcl); });
      majPoses(dt); rendu(dt); majCoupe();
    }
    function resultat() { if (kEau > .5) return qual === 'bon' ? 'etanche' : 'fuite'; return msg; }
    var sim = {
      actif: function () { return demo; },
      set: function (on, i, instant) { demo = on; if (on) { etape = i; depart(i, instant); } else depart(-1, instant); },
      setEtape: function (i, instant) { etape = i; depart(i, instant); },
      setMethode: function () {},
      setQualite: function (q) { qual = q; depart(demo ? etape : -1, !demo); },
      setEau: function (v) { eau = v; },
      setCoupe: function (v) { coupe = v; },
      setEcl: function (t) { tEcl = t; },
      frame: frame,
      avancer: function (sec) { for (var k = 0; k < sec * 20; k++) frame(.05); },
      etat: function () { return { etape: etape, demo: demo, qual: qual, eau: eau, kEau: kEau, coupe: coupe, msg: resultat(), N: N, Lc: Lc, kPate: kPate }; }
    };

    /* ---------- État initial (joint terminé), ancres, cadres, repères ---------- */
    depart(-1, true); frame(0);
    E.root.updateMatrixWorld(true);
    var bx = new T.Box3();
    pRub.userData.porteur = gBoit; pMq.userData.porteur = gMq; pCt.userData.porteur = gCt; pFil.userData.porteur = gFil; pLin.userData.porteur = gLin; c1.p.userData.porteur = c1.g;
    E.pieces.forEach(function (g) {
      bx.setFromObject(g); var cc = bx.getCenter(V(0, 0, 0)), por = g.userData.porteur || g, a = new T.Object3D();
      a.position.copy(por.worldToLocal(cc)); por.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-350, 0, -260, 390, 230, 245]),
      mesurer: cad([-310, YA - 30, -30, 70, YA + 60, 30]),
      couper: cad([-70, YA - 60, -30, 110, YA + 75, 120]),
      aleser: cad([-60, YA - 35, -30, 60, YA + 35, 30]),
      fileter: cad([-90, YA - 60, -60, 80, YA + 120, 80]),
      nettoyer: cad([-50, YA - 30, -30, 25, YA + 35, 40]),
      serrer: cad([-110, YA - 60, -60, 110, YA + 120, 120]),
      joint: cad([-16.5, YA + RI - .3, -1, 6, YA + 18.4, 1]),
      eau: cad([-30, YA - 15, -1, 30, YA + 19, 1]),
      coupeRepos: cad([-16.5, YA + RI - .3, -1, 6, YA + 18.4, 1]),
      eclate: cad([-200, 0, -100, 250, YA + 120, 100])
    };
    function anc(x, r) { return V(x * S, (YA + r) * S, 0); }
    function xf() { return gF.position.x; }
    var reperes = [
      { texte: function (s) { return s.qual === 'lache' ? 'Filets pas assez serrés' : 'Filets coniques coincés'; }, pos: function () { return anc(-4.5, pm(-4.5) - .1); }, prio: 4 },
      { texte: 'Pâte dans les creux', pos: function () { return anc(-9.4, pm(-9.4) + HF / 2 * .9 + .25); }, vis: function (s) { return s.kPate > .5; }, prio: 3 },
      { texte: 'Creux vides : fuite', pos: function () { return anc(-9.4, pm(-9.4) + HF / 2 * .9 + .25); }, vis: function (s) { return s.kPate <= .5; }, prio: 4 },
      { texte: 'Manchon', pos: function () { return anc(xf() - 10, 16); } },
      { texte: 'Tuyau', pos: function () { return anc(-13, (RI + 11.6) / 2); } }
    ];
    var ancres = { fuite: function () { return anc(xf() - LC / 2 + 1.5, -19.5); } };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, reperes: reperes, S: S, eclairage: { sol: -4.05, soleil: [22, 130, 72], cible: 5, ombre: 55 } };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
