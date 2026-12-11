/* =====================================================================
   Ventilation3D.scene (Brasage fort à l'argent 3D) — la scène et sa simulation.
   Cuivre 3/4 po dans un manchon, brasé avec une baguette d'alliage à l'argent
   au chalumeau air-acétylène, pendant qu'un faible débit d'azote circule dans
   le tuyau (purge). Tout est en mm réels dans le groupe G (échelle 0,1) ;
   le jeu capillaire est grossi pour qu'on voie l'alliage entrer.
   Joint couché : axe du tuyau = axe x, hauteur YA ; bout du tuyau à x = 0.
   Seule marque : Milwaukee sur le coupe-tube (repris de la soudure). Bouteilles,
   chalumeau et manodétendeurs génériques.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .1, col = E.couleur;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    var YA = 74;
    var RO = 11.11, RI = 9.97;                   // cuivre 3/4 po type L
    var JEU = 1.2, FI = RO + JEU, FO = FI + 1.3, PROF = 19;   // jeu dessiné (le vrai est d'environ 0,05 à 0,13 mm) ; emboîture
    var LT = 262, LCH = 58, LD = 150;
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
    var texLogo = new T.TextureLoader().load('img/milwaukee-blanc.png'); texLogo.encoding = T.sRGBEncoding; texLogo.anisotropy = 8;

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


    /* ---------- Matières ---------- */
    var BR = E.bruit(1);
    function clipM(m) { m.clipShadows = true; m.clippingPlanes = AUCUN; return m; }
    var mBas = clipM(mp('cuivre', { roughness: .4, color: 0xa8643f })), mBout = clipM(mp('cuivre', { roughness: .4, color: 0xa8643f })), mRac = clipM(mp('cuivre', { roughness: .27, color: 0xd7895f }));
    var mT2 = clipM(mp('cuivre', { roughness: .32, color: 0xc4794f }));
    [mBout, mRac, mT2].forEach(function (m) { m.emissive = col(0xb01a04); m.emissiveIntensity = 0; });
    var C_TERNI = col(0xa8643f), C_BRILLANT = col(0xe39064), C_OXY = col(0x5a3a2e);
    var mAll = clipM(mp('soudure', { color: 0xe8dccb, roughness: .18 }));
    var mCal = clipM(mp('noirMat', { color: 0x16110f, roughness: 1, bumpMap: BR, bumpScale: .3 }));
    function capM(c) { return new T.MeshBasicMaterial({ color: new T.Color(c), side: T.BackSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); }
    var cTuy = capM('#e7a27a'), cRac = capM('#f6c9a8'), cAll = capM('#f3eee6'), cCal = capM('#1c1816');
    var mAcierN = mp('fonte', { color: 0x2c2f34, roughness: .42, metalness: .7 }), mGrip = mp('noirMat', { color: 0x1d1e21, roughness: .8 });
    var mEmeri = mp('mat', { color: 0x5d4a40, roughness: 1, bumpMap: BR, bumpScale: .04, side: T.DoubleSide });
    var mBois = (function () {

      var t = toile(256, 256, function (g, w, h) {
        g.fillStyle = '#c9a36b'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { var y = (i * 37.7) % h, a = .05 + .08 * ((i * 7) % 5) / 5; g.strokeStyle = 'rgba(96,62,28,' + a + ')'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5 * Math.sin(i), 170, y - 6 * Math.cos(i * 1.7), w, y + 2); g.stroke(); }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 300, 1 / 300);
      return new T.MeshStandardMaterial({ map: t, roughness: .7 });
    })();


    /* ================= Établi (plaque pare-flamme) et selles ================= */
    var pEtabli = E.piece('etabli', G);
    E.fond(M(rbox(760, 40, 520, 7, 3), mBois, pEtabli, { pos: [10, -20, -10], aretes: false }));
    var pPare = E.piece('plaque', G); E.fond(M(box(260, 6, 200), mp('beton', { color: 0x565a5e }), pPare, { pos: [-10, 3, 0] }));
    var pSelle = E.piece('selle', G);
    var sSelle = poly(new T.Shape(), [[-26, 6], [26, 6], [26, 14], [15, 20], [RO * 1.9, YA + 3], [RO * .72, YA - RO * .7 + .2], [0, YA - RO * 1.42 + .2], [-RO * .72, YA - RO * .7 + .2], [-RO * 1.9, YA + 3], [-15, 20], [-26, 14]]);
    [-200, -95, 95, 150].forEach(function (x) { var g = extrB(sSelle, 16, 1.5); g.rotateY(PI / 2); M(g, 'noir', pSelle, { pos: [x, 0, 0], aretes: false }); });

    /* ================= Tuyau, manchon, alliage, calamine ================= */
    var coupables = [];
    function coupable(mesh, cap) { if (mesh.userData.cap) { if (cap) mesh.userData.cap.material = cap; else { mesh.remove(mesh.userData.cap); mesh.userData.cap = null; } } coupables.push({ m: mesh }); return mesh; }
    function piece(geo, mat, par, cap) { return coupable(M(geo, mat, par, { plan: 'z', capType: 'noir', aretes: false }), cap); }
    function tubeX(r0, r1, x0, x1, seg) { return revX([[r0, x0], [r1, x0], [r1, x1], [r0, x1]], seg || 40, { ferme: true }); }
    var pT = E.piece('tuyau', G); pT.position.y = YA;
    piece(tubeX(RI, RO, -LT, -PROF - 7.5), mBas, pT, cTuy);
    piece(tubeX(RI, RO, -PROF - 8, 0), mBout, pT, cTuy);
    var gChute = new T.Group(); pT.add(gChute);
    poser(gChute, { repos: { p: [0, 0, 0] }, leve: { p: [6, 0, 26] }, etabli: { p: [60, -YA + RO + 6, -120], r: [0, .3, 0] } });
    M(tubeX(RI, RO, .4, LCH), mBas, gChute, { aretes: false });
    var bavure = piece(revX([[RI - .9, -.5], [RI, -2.2], [RI, -.05]], 32, { ferme: true }), mBout, pT, cTuy);
    var calT = piece(tubeX(RI - .4, RI - .06, -48, -.4), mCal, pT, cCal);
    var gD = new T.Group(); G.add(gD);
    poser(gD, { repos: { p: [118, YA, 0] }, place: { p: [0, YA, 0] } }, [[0, .6, 70, 0, 0]]);
    var pR = E.piece('raccord', gD);
    piece(revX([[FI, -PROF], [FO, -PROF], [FO, 2 + PROF], [FI, 2 + PROF], [FI, 2], [RI + .3, 1.7], [RI + .3, .3], [FI, 0]], 44, { ferme: true, lisse: 30 }), mRac, pR, cRac);
    var calR = piece(tubeX(RI - .1, RI + .26, .4, 1.6), mCal, gD, cCal);
    var pAll = E.piece('alliage', gD);
    function geoAll(f) { var x1 = -PROF + Math.max(.4, PROF * f); return tubeX(RO + .06, FI - .06, -PROF, x1, 44); }
    var all = piece(geoAll(1), mAll, pAll, cAll);
    var conge = M(new T.TorusGeometry(RO + .9, .9, 8, 44), mAll, pAll, { pos: [-PROF - .5, 0, 0], aretes: false }); conge.rotation.y = PI / 2; coupable(conge, null);
    var pT2 = E.piece('tuyau', gD); pT2.userData.sansNom = true;
    piece(tubeX(RI, RO, 2, 2 + LD), mT2, pT2, cTuy);
    piece(tubeX(RO + .06, FI - .06, 2 + .4, 2 + PROF), mAll, gD, cAll);
    var calD = piece(tubeX(RI - .4, RI - .06, 2.4, 48), mCal, gD, cCal);
    var bouchon = M(rev([[0, 0], [RI + 1.6, 0], [RI - .3, 14], [0, 14]], 24), mp('noirMat', { color: 0x2a2b2e }), gD, { pos: [2 + LD - 6, 0, 0], aretes: false }); bouchon.rotation.z = -PI / 2;
    /* eau (essai) et azote (purge) */
    var mEau = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .06, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 });
    var eauM = new T.Mesh(revX([[0, -LT + 2], [RI - 1.6, -LT + 2], [RI - 1.6, 2 + LD - 8], [0, 2 + LD - 8]], 28), mEau); eauM.raycast = function () {}; eauM.renderOrder = -1; eauM.visible = false; gD.add(eauM);
    var texFum = toile(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    var azote = []; for (var ka = 0; ka < 14; ka++) { var sp = new T.Sprite(new T.SpriteMaterial({ map: texFum, color: 0xcfe6ff, transparent: true, opacity: 0, depthWrite: false })); sp.raycast = function () {}; sp.userData.ph = ka / 14; G.add(sp); azote.push(sp); }
    var mGoutte = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .05, transparent: true, opacity: .75, depthWrite: false, clearcoat: 1 });
    var gouttes = []; for (var kg = 0; kg < 5; kg++) { var go = new T.Mesh(new T.SphereGeometry(1.6, 10, 8), mGoutte); go.raycast = function () {}; go.visible = false; go.userData.ph = kg / 5; G.add(go); gouttes.push(go); }
    var flaque = new T.Mesh(new T.CircleGeometry(1, 28), mGoutte); flaque.rotation.x = -PI / 2; flaque.position.set(0, 6.6, 6); flaque.raycast = function () {}; flaque.visible = false; G.add(flaque);

    /* ================= Bouteilles (génériques) ================= */
    function bouteille(id, x, z, h, r, coul, mots) {
      var p = E.piece(id, G); p.position.set(x, 0, z);
      M(rev([[0, 0], [r - 4, 0], [r, 5], [r, h - r * .55], [r * .75, h - r * .15], [r * .32, h], [r * .3, h + 12], [0, h + 12]], 32, { lisse: 50 }), mp('peint', { color: coul, roughness: .45 }), p, { aretes: false });
      var tex = toile(512, 128, function (g, w, hh) { g.fillStyle = '#f2f2ee'; g.fillRect(0, 0, w, hh); g.fillStyle = '#16181b'; g.textAlign = 'center'; g.font = '700 46px ' + POLICE; g.fillText(mots[0], w / 4, 66); g.fillText(mots[0], 3 * w / 4, 66); g.font = '500 20px ' + POLICE; g.fillText(mots[1], w / 4, 100); g.fillText(mots[1], 3 * w / 4, 100); });
      var e = new T.Mesh(new T.CylinderGeometry(r + .3, r + .3, h * .22, 32, 1, true), new T.MeshStandardMaterial({ map: tex, roughness: .6 })); e.position.y = h * .55; e.raycast = function () {}; p.add(e);
      var gr = new T.Group(); gr.position.y = h + 12; p.add(gr);   // robinet + manodétendeur
      M(cyl(7, 22, 16), 'laiton', gr, { pos: [0, 11, 0], aretes: false });
      M(rev([[0, -12], [14, -12], [16, -9], [16, 9], [14, 12], [0, 12]], 24, { lisse: 40 }), 'laiton', gr, { pos: [0, 34, 0], aretes: false }).rotation.x = PI / 2;
      var cad = M(rev([[0, 0], [18, 0], [19, 3], [19, 10], [0, 10]], 28), 'chrome', gr, { pos: [0, 34, 14], aretes: false }); cad.rotation.x = PI / 2;
      var texM = toile(128, 128, function (g) { g.fillStyle = '#fbfbf8'; g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; for (var i = 0; i <= 10; i++) { var a = PI * .8 + i * PI * 1.4 / 10; g.beginPath(); g.moveTo(64 + 46 * Math.cos(a), 64 + 46 * Math.sin(a)); g.lineTo(64 + 56 * Math.cos(a), 64 + 56 * Math.sin(a)); g.stroke(); } g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + 40 * Math.cos(PI * 1.35), 64 + 40 * Math.sin(PI * 1.35)); g.stroke(); });
      decal(texM, 34, 34, gr, [0, 34, 24.4]);
      M(cyl(5, 20, 12), 'laiton', gr, { pos: [16, 34, 0], aretes: false }).rotation.z = PI / 2;   // sortie
      return { p: p, sortie: V(x + 26, h + 12 + 34, z) };
    }
    var bAc = bouteille('acetylene', -300, -232, 330, 52, 0x8d2a22, ['ACÉTYLÈNE', 'gaz inflammable']);
    var bAz = bouteille('azote', 310, -235, 420, 60, 0x3f4247, ['AZOTE', 'gaz inerte · purge']);
    /* débitmètre de l'azote : tube de verre et bille */
    var gDeb = new T.Group(); gDeb.position.set(310 + 30, 420 + 12 + 34, -235); G.add(gDeb);
    M(cyl(6, 70, 16), mp('verre', {}), gDeb, { pos: [0, 30, 0], aretes: false });
    var bille = M(new T.SphereGeometry(3.6, 12, 10), 'chrome', gDeb, { pos: [0, 2, 0], aretes: false });
    /* boyau d'azote vers le bout du tuyau de droite */
    M(new T.TubeGeometry(new T.CatmullRomCurve3([V(340, 466, -235), V(340, 520, -190), V(270, 300, -60), V(2 + LD + 14, YA + 4, 0), V(2 + LD + 8, YA, 0)]), 40, 3.4, 8, false), mp('noirMat', { color: 0x2b3a4c, roughness: .6 }), G, { aretes: false });

    /* ================= Chalumeau air-acétylène (repère : bout de la buse à l'origine, flamme vers -y) ================= */
    var pCh = E.piece('chalumeau', G);
    poser(pCh, { repos: { p: [-150, 14, -60], r: [0, 0, -PI / 2] }, travail: { p: [-PROF + 6, YA + RO + 30, 20], r: [.62, 0, 0] }, recul: { p: [-30, YA + 120, 80], r: [.3, 0, 0] } });
    M(revX([[3.4, -2], [5.5, -2], [6.4, 30], [4.2, 30]], 20, { ferme: true }), 'laiton', pCh, { aretes: false }).rotation.z = PI / 2;
    M(cyl(5.2, 160, 16), 'inox', pCh, { pos: [0, 30 + 80, 0], aretes: false });
    M(canneler(rev([[0, 0], [12, 0], [14, 4], [14, 120], [12, 126], [0, 126]], 24, { lisse: 50 }), 10, .05, 6, 120), mGrip, pCh, { pos: [0, 186, 0], aretes: false });
    var vk = M(canneler(rev([[0, 0], [10, 0], [10, 10], [0, 10]], 20), 12, .1, 0, 10), 'laiton', pCh, { pos: [14, 196, 0], aretes: false }); vk.rotation.z = PI / 2;
    function fMat(c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, toneMapped: false }); }
    var mF1 = fMat(0xd4ecff, .95), mF2 = fMat(0x2f86ff, .6), mF3 = fMat(0x4f86f0, .2);
    var gFl = new T.Group(); gFl.rotation.z = PI; pCh.add(gFl);
    var fl1 = new T.Mesh(rev([[2.6, 0], [2.1, 7], [0, 14]], 16), mF1), fl2 = new T.Mesh(rev([[4.4, 0], [4.2, 8], [2.6, 18], [0, 26]], 16), mF2), fl3 = new T.Mesh(rev([[5, 0], [7.6, 12], [8.2, 26], [5.6, 42], [0, 58]], 20), mF3);
    [fl1, fl2, fl3].forEach(function (f) { f.raycast = function () {}; gFl.add(f); });
    var mBoyau = mp('noirMat', { color: 0x5a2420, roughness: .6 }), boyau = M(new T.TubeGeometry(new T.CatmullRomCurve3([V(0, 0, 0), V(1, 1, 0)]), 30, 3.4, 8, false), mBoyau, G, { aretes: false });
    var cleBoyau = '';

    /* ================= Baguette d'alliage à l'argent ================= */
    var pBag = E.piece('baguette', G);
    poser(pBag, { repos: { p: [-120, 8, 120], r: [0, 0, -PI / 2 + .02] }, travail: { p: [-PROF - .6, YA + 2, -RO - 1.4], r: [-.6, 0, .65] } });
    var gBag = new T.Group(); pBag.add(gBag);
    var tige = M(box(3.2, 1, 1.3), mp('soudure', { color: 0xd9cdb9, roughness: .35 }), gBag, { aretes: false });
    var LBAG = 300;
    /* ================= Coupe-tube à molette (d'après la photo du vrai outil : corps rouge en crochet, galets chromés,
       molette noire sur coulisseau, panneau au logo blanc, grosse poignée noire cannelée) + coupe-tube compact =================
       Repère : le tuyau passe à l'origine (axe y) ; la poignée est vers +x ; le crochet enveloppe le tuyau du côté -x. */
    var pCt = E.piece('coupetube', G);
    poser(pCt, { repos: { p: [140, 10.6, 150], r: [0, .45, 0] }, travail: { p: [0, YA, 0], r: [-2.0, 0, -PI / 2] }, recul: { p: [60, YA + 40, 90], r: [-2.4, 0, -PI / 2] } });
    var gCt = new T.Group(); pCt.add(gCt);
    var sC = new T.Shape(), RJ = 14.5, d2r = PI / 180;
    sC.moveTo(-8, -21);
    sC.splineThru([[-15, -24.5], [-34, -17], [-40, -4], [-40, 10], [-33, 26], [-18, 40], [0, 46], [14, 42], [26, 28], [38, 19.5]].map(function (p) { return new T.Vector2(p[0], p[1]); }));
    sC.lineTo(78, 16); sC.lineTo(78, -15); sC.lineTo(42, -15); sC.lineTo(33, -10); sC.lineTo(27, -5); sC.lineTo(27, 10); sC.lineTo(20, 17);
    sC.lineTo(RJ * Math.cos(60 * d2r), RJ * Math.sin(60 * d2r)); sC.absarc(0, 0, RJ, 60 * d2r, 245 * d2r, false); sC.lineTo(-8, -21);
    var gCorps = new T.ExtrudeGeometry(sC, { depth: 15, bevelEnabled: true, bevelSize: 2.4, bevelThickness: 2.5, bevelSegments: 3, curveSegments: 10 }); gCorps.translate(0, 0, -7.5); aPlat(gCorps);
    var mRougeC = mp('rouge', { color: 0x8e0a10, envMapIntensity: .3, roughness: .6, clearcoat: 0, bumpMap: BR, bumpScale: .012 });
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
    var texPan = toile(512, 384, function () {}), imgL = new Image();
    imgL.onload = function () {
      var c = texPan.image, g = c.getContext('2d'); g.clearRect(0, 0, 512, 384);
      g.fillStyle = 'rgba(40,0,2,.3)'; g.beginPath(); g.moveTo(96, 60); g.lineTo(500, 60); g.lineTo(500, 250); g.lineTo(404, 330); g.lineTo(12, 330); g.lineTo(12, 142); g.closePath(); g.fill();
      g.save(); g.translate(256, 196); g.rotate(-.1); g.drawImage(imgL, -170, -76, 340, 152); g.restore(); texPan.needsUpdate = true;
    };
    imgL.src = 'img/milwaukee-blanc.png';
    var dPan = decal(texPan, 42, 31.5, gCt, [55, 10.08, .5], [-PI / 2, 0, 0]); dPan.material = new T.MeshBasicMaterial({ map: texPan, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });    /* ================= Alésoir conique (intérieur-extérieur) ================= */
    var pAl = E.piece('alesoir', G);
    poser(pAl, { repos: { p: [-40, 41, 175], r: [PI, 0, 0] }, travail: { p: [0, YA, 0], r: [0, 0, -PI / 2] } });
    var gAl = new T.Group(); pAl.add(gAl);
    M(cyl(3, 30, 12, 19), mp('acier', { flatShading: true, roughness: .28 }), gAl, { pos: [0, 1.93, 0], angle: 10 });
    M(canneler(rev([[0, 16.5], [18.5, 16.5], [21.5, 19.5], [21.5, 37.5], [19, 41], [0, 41]], 42, { lisse: 50 }), 14, .07, 19, 38), 'noir', gAl, { aretes: false });
    M(rev([[0, 41], [14, 41], [4, 33]], 20), mp('acier', { roughness: .3, side: T.DoubleSide }), gAl, { aretes: false });   // cône creux pour ébavurer l'extérieur
    /* ================= Toile d'émeri (rouleau + bande au travail) ================= */
    var pEm = E.piece('emeri', G); pEm.position.set(40, 0, 175);
    M(tube(13, 27, 0, 38, 36), mEmeri, pEm, { aretes: false });
    M(box(74, 38, .9), mEmeri, pEm, { pos: [37, 19, 26.6], aretes: false });
    var pBande = E.piece('emeri', G); pBande.userData.sansNom = true; poser(pBande, { repos: { p: [-20, YA, 0], r: [0, 0, -PI / 2] } });
    var gBande = new T.Group(); pBande.add(gBande);
    var bd = new T.Mesh(new T.CylinderGeometry(RO + .5, RO + .5, 38, 24, 1, true, PI / 2, PI), mEmeri); bd.castShadow = true; gBande.add(bd);
    [-1, 1].forEach(function (sg) { var q = new T.Mesh(new T.PlaneGeometry(58, 38), mEmeri); q.rotation.y = PI / 2; q.position.set(sg * (RO + .5), 0, 29); q.castShadow = true; gBande.add(q); });

    /* =====================================================================
       Simulation
       ===================================================================== */
    var qual = 'bon', demo = false, etape = 0, tau = 0, an = {}, temps = 0, coupe = false, tEcl = 0;
    var coupeFait = true, kBav = 0, net = 1, kAz = 0, kH = 0, hMax = 1, fill = 1, flamme = false, kFl = 0, Lbag = LBAG, eau = false, kEau = 0, kFuite = 0, msg = '', cleA = '';
    var NB = 11, I_EAU = 10;
    function avecAzote() { return qual !== 'sansazote'; }
    function fMax() { return qual === 'froid' ? .3 : 1; }
    var OUTILS = [pCt, pAl, pCh, pBag];
    function depart(i, instant) {
      tau = 0; an = {}; msg = '';
      var fini = i < 0;
      coupeFait = fini || i > 1; aller(gChute, coupeFait ? 'etabli' : 'repos', true);
      kBav = 0; net = (fini || i > 2) ? 1 : 0;
      if (fini || i > 3) aller(gD, 'place', instant, 1.4, 0); else aller(gD, 'repos', instant, 1.4, 0);
      kAz = (!fini && i >= 4 && i <= 8 && avecAzote()) ? 1 : 0;
      kH = (i === 6 || i === 7) ? 1 : i === 8 ? .6 : 0; hMax = (fini || i > 5) ? 1 : 0;
      fill = (fini || i > 7) ? fMax() : i === 7 ? .15 : 0;
      flamme = i === 6 || i === 7; Lbag = (fini || i > 6) ? LBAG - 40 : LBAG;
      eau = !fini && i === I_EAU;
      OUTILS.forEach(function (o) { aller(o, 'repos', instant); });
      if (flamme) aller(pCh, 'travail', instant);
    }
    function gestes(dt) {
      var i = etape;
      if (i === 1) {   // couper puis ébavurer
        if (!an.coupe) { aller(pCt, 'travail', false, 1.2, 30); if (arrive(pCt, 'travail')) { an.rot = (an.rot || 0) + dt * 3.6; if (an.rot >= 4 * PI) { an.coupe = 1; an.t2 = 0; coupeFait = true; kBav = 1; } } }
        else { an.t2 += dt; aller(pCt, 'repos', false, 1.2, 40); aller(gChute, an.t2 < 1 ? 'leve' : 'etabli', false, an.t2 < 1 ? .8 : 1.2, an.t2 < 1 ? 0 : 30);
          if (an.t2 > 1.3) { aller(pAl, 'travail', false, 1.2, 40); if (arrive(pAl, 'travail')) { an.al = Math.min(3 * PI, (an.al || 0) + dt * 4); kBav = 1 - cl(an.al / (2.4 * PI)); if (an.al >= 3 * PI) aller(pAl, 'repos', false, 1.2, 40); } } }
      }
      gCt.rotation.y = (i === 1 && !an.coupe) ? (an.rot || 0) : 0; gAl.rotation.y = i === 1 ? (an.al || 0) : 0;
      kBande += ((i === 2 ? 1 : 0) - kBande) * Math.min(1, dt * 5);
      if (i === 2) { an.f = Math.min(3.4, (an.f || 0) + dt); net = cl(an.f / 3); gBande.rotation.y = .6 * Math.sin(an.f * 6.5); }
      if (i === 3) aller(gD, 'place', false, 1.6, 0);
      if (i === 4 && avecAzote()) kAz = Math.min(1, kAz + dt / 1.5);
      if (i === 5) { aller(pCh, 'travail', false, 1.3, 40); if (arrive(pCh, 'travail')) { flamme = true; kH = Math.min(1, kH + dt / 6); hMax = Math.max(hMax, kH); } }
      if (i === 6) {   // la baguette touche l'entrée : l'alliage fond et entre
        aller(pBag, 'travail', false, 1.2, 40);
        if (arrive(pBag, 'travail')) { an.b = (an.b || 0) + dt; if (qual !== 'froid' || an.b < 1.2) { Lbag = Math.max(LBAG - 40, LBAG - an.b * 14); fill = Math.min(.15, fill + dt * .06); } }
      }
      if (i === 7) fill = Math.min(fMax(), fill + dt / 6);
      if (i === 8) { flamme = false; aller(pCh, 'repos', false, 1.4, 40); kH = Math.max(0, kH - dt / 9); }
    }
    var kBande = 0, cTmp = new T.Color();
    function rendu(dt) {
      var f = fill.toFixed(3); if (f !== cleA) { cleA = f; refaire(all, geoAll(fill)); }
      all.visible = fill > .01; conge.visible = fill > .05 && qual !== 'froid'; conge.scale.setScalar(.4 + .6 * cl(fill / .3));
      bavure.visible = kBav > .02; pBande.visible = kBande > .03; gBande.scale.setScalar(Math.max(.05, kBande));
      mBout.color.copy(C_TERNI).lerp(C_BRILLANT, net).lerp(C_OXY, hMax * .55); mBout.roughness = .4 - .2 * net;
      mRac.color.copy(col(0xd7895f)).lerp(C_OXY, hMax * .55); mT2.color.copy(col(0xc4794f)).lerp(C_OXY, hMax * .35);
      var glow = cl((kH - .55) / .45) * .45; mBout.emissiveIntensity = glow * .7; mRac.emissiveIntensity = glow; mT2.emissiveIntensity = glow * .5;
      var cal = qual === 'sansazote' && hMax > .6; calT.visible = calR.visible = calD.visible = cal;
      /* flamme */
      kFl += ((flamme && arrive(pCh, 'travail') ? 1 : 0) - kFl) * Math.min(1, dt * 7); gFl.visible = kFl > .02 && !(coupe && tEcl < .01);
      if (gFl.visible) { var fk = 1 + .04 * Math.sin(temps * 37); gFl.scale.set(kFl, kFl * fk, kFl); mF1.opacity = .95 * kFl; mF2.opacity = .6 * kFl; mF3.opacity = .2 * kFl; }
      /* boyau du chalumeau : de la bouteille à la poignée */
      pCh.updateMatrixWorld(true); var poi = pCh.localToWorld(V(0, 300, 0)).multiplyScalar(1 / S), k = poi.x.toFixed(0) + poi.y.toFixed(0) + poi.z.toFixed(0);
      if (k !== cleBoyau) { cleBoyau = k; var a = bAc.sortie, m = V((a.x + poi.x) / 2, Math.min(a.y, poi.y) - 60, (a.z + poi.z) / 2); boyau.geometry.dispose(); boyau.geometry = new T.TubeGeometry(new T.CatmullRomCurve3([a.clone().add(V(12, 0, 0)), a.clone().add(V(40, -30, 30)), m, poi.clone().add(V(0, 26, 0)), poi]), 30, 3.4, 8, false); }
      /* baguette */
      tige.scale.set(1, Lbag, 1); tige.position.y = Lbag / 2;
      /* azote : bille du débitmètre et nuages qui traversent le tuyau */
      bille.position.y = 2 + 26 * kAz;
      var xg = -LT, xd = gD.position.x + 2 + LD - 8;
      azote.forEach(function (sp) {
        sp.visible = kAz > .05 && tEcl < .01; if (!sp.visible) return;
        var ph = (sp.userData.ph + temps * .12) % 1; sp.position.set(xd - ph * (xd - xg + 30), YA + 2.5 * Math.sin(sp.userData.ph * 31), 2.5 * Math.cos(sp.userData.ph * 17));
        sp.scale.setScalar(7 + 5 * Math.sin(sp.userData.ph * 11)); sp.material.opacity = .22 * kAz * (ph > .97 ? 0 : 1);
      });
      /* eau (essai sous pression) et fuite */
      var place = arrive(gD, 'place') && tEcl < .01;
      kEau += ((eau && place ? 1 : 0) - kEau) * Math.min(1, dt * 3); eauM.visible = kEau > .02; mEau.opacity = .5 * kEau;
      var fuit = kEau > .5 && qual === 'froid';
      kFuite += ((fuit ? 1 : 0) - kFuite) * Math.min(1, dt * (fuit ? .5 : 4));
      var xf = gD.position.x - PROF + 1.5;
      gouttes.forEach(function (g) {
        g.visible = fuit; if (!fuit) return;
        var ph = (g.userData.ph + temps * .75) % 1; g.position.set(xf + 1.5 * Math.sin(g.userData.ph * 30), YA - FO - 1.6 - (YA - FO - 9) * ph * ph, 2.5 + 2 * Math.cos(g.userData.ph * 17)); g.scale.set(1, 1.25, 1);
      });
      flaque.visible = kFuite > .03; flaque.scale.setScalar(3 + 19 * kFuite); flaque.position.x = xf;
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
      if (demo) gestes(dt); else { kBande = 0; gCt.rotation.y = gAl.rotation.y = 0; }
      animes.forEach(function (o) { eclOffset(o, tEcl); });
      majPoses(dt); rendu(dt); majCoupe();
    }
    function resultat() { if (kEau > .5) return qual === 'froid' ? 'fuite' : qual === 'sansazote' ? 'calamine' : 'etanche'; return msg; }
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
      etat: function () { return { etape: etape, demo: demo, qual: qual, eau: eau, kEau: kEau, coupe: coupe, msg: resultat(), fill: fill, kH: kH, kAz: kAz }; }
    };

    depart(-1, true); frame(0);
    E.root.updateMatrixWorld(true);
    var bx = new T.Box3();
    pCt.userData.porteur = gCt; pBag.userData.porteur = gBag;
    E.pieces.forEach(function (g) {
      bx.setFromObject(g); var cc = bx.getCenter(V(0, 0, 0)), por = g.userData.porteur || g, a = new T.Object3D();
      a.position.copy(por.worldToLocal(cc)); por.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-350, 0, -260, 390, 520, 245]),
      couper: cad([-70, YA - 60, -30, 110, YA + 75, 120]),
      nettoyer: cad([-75, YA - 40, -30, 25, YA + 40, 75]),
      emboiter: cad([-70, YA - 40, -30, 150, YA + 40, 30]),
      azote: cad([-60, YA - 40, -200, 360, 520, 40]),
      chauffer: cad([-80, YA - 45, -40, 60, YA + 150, 90]),
      joint: cad([-PROF - 4, YA + RI - 1.5, -1, 5, YA + FO + 3, 1]),
      interieur: cad([-60, YA - 14, -1, 40, YA + 16, 1]),
      coupeRepos: cad([-PROF - 4, YA + RI - 1.5, -1, 5, YA + FO + 3, 1]),
      eclate: cad([-200, 0, -100, 260, YA + 100, 100])
    };
    function anc(x, r) { return V(x * S, (YA + r) * S, 0); }
    function ec() { return gD.position.x; }
    var reperes = [
      { texte: function (s) { return s.fill > .9 ? 'Alliage dans tout le joint' : 'Front de l\'alliage'; }, pos: function () { return anc(ec() - PROF + PROF * Math.max(.1, fill) * .5, (RO + FI) / 2); }, vis: function (s) { return s.fill > .05; }, prio: 4 },
      { texte: 'Jeu capillaire (grossi)', pos: function () { return anc(ec() - 4, (RO + FI) / 2); }, vis: function (s) { return s.fill < .8; } },
      { texte: function (s) { return s.qual === 'sansazote' ? 'Calamine noire (sans azote)' : 'Intérieur propre (azote)'; }, pos: function () { return anc(-30, RI - .3); }, prio: 3 },
      { texte: 'Manchon', pos: function () { return anc(ec() - PROF * .5, FO - .5); } },
      { texte: 'Butée', pos: function () { return anc(ec() + 1, RI + .8); } }
    ];
    var ancres = { fuite: function () { return anc(ec() - PROF + 1.5, -FO - 1); } };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, reperes: reperes, S: S, eclairage: { sol: -4.05, soleil: [22, 180, 72], cible: 5, ombre: 70 } };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
