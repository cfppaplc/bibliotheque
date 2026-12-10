/* =====================================================================
   Ventilation3D.scene (Sertissage du cuivre 3D) — la scène et sa simulation.
   Tuyau de cuivre 3/4 po type L dans un raccord à sertir (manchon) avec son
   joint torique EPDM logé dans le bourrelet ; sertisseuse à batterie et sa
   mâchoire 3/4 po. Tout est en millimètres réels dans le groupe G (échelle 0,1).
   Le joint est couché : axe du tuyau = axe x, à la hauteur YA au-dessus de
   l'établi. Le bout du tuyau de gauche est à x = 0 ; le raccord (avec le
   tuyau de droite déjà serti) arrive par la droite. Le profil du tuyau, du
   raccord et du joint torique est recalculé quand on sertit.
   Seule marque : Milwaukee sur la sertisseuse et le coupe-tube (autorisation de Jérémy).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .1, col = E.couleur;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    /* ---------- Cotes (mm, à valider : voir SOURCES.md) ---------- */
    var YA = 74;                                // hauteur de l'axe du tuyau au-dessus de l'établi
    var RO = 11.11, RI = 9.97;                  // cuivre 3/4 po type L : 22,2 mm ext., paroi 1,14 mm
    var JEU = .3, EP = 1.3, FI = RO + JEU, FO = FI + EP;   // raccord : jeu de 0,3 mm, paroi 1,3 mm
    var PROF = 22;                              // profondeur d'emboîtement (marque)
    var B0 = 1, B1 = 8, BC = 4.5;               // bourrelet : de 1 à 8 mm de l'entrée, centre à 4,5 mm
    var OR_C = 1.5;                             // demi-épaisseur du joint torique (3 mm)
    var GORGE = RO + 2 * OR_C - .1 + .3, BO = GORGE + EP;   // fond de la gorge, dessus du bourrelet
    var CR = .55, ZC = 14;                      // écrasement du cuivre au sertissage ; zone sertie jusqu'à 14 mm de l'entrée
    var LT = 262, LCH = 58, COURT = 16;         // tuyau de gauche, chute ; « pas emboîté » : 16 mm de moins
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
    var mBas = mp('cuivre', { roughness: .4, color: 0xa8643f }); mBas.clipShadows = true; mBas.clippingPlanes = AUCUN;
    var mBout = mp('cuivre', { roughness: .4, color: 0xa8643f }); mBout.clipShadows = true; mBout.clippingPlanes = AUCUN;
    var C_TERNI = col(0xa8643f), C_BRILLANT = col(0xe39064);
    var mRac = mp('cuivre', { roughness: .26, color: 0xd7895f }); mRac.clipShadows = true; mRac.clippingPlanes = AUCUN;
    var mOr = mp('noirMat', { color: 0x141518, roughness: .72 }); mOr.clipShadows = true; mOr.clippingPlanes = AUCUN;
    var mAcierN = mp('fonte', { color: 0x2c2f34, roughness: .42, metalness: .7 });
    var mGrip = mp('noirMat', { color: 0x1d1e21, roughness: .8 });
    var mRougeM = mp('rouge', { color: 0x980b12, envMapIntensity: .3, roughness: .55, clearcoat: .1 });
    var mEmeri = mp('mat', { color: 0x5d4a40, roughness: 1, bumpMap: BR, bumpScale: .04, side: T.DoubleSide });
    var mBois = (function () {
      var t = toile(256, 256, function (g, w, h) {
        g.fillStyle = '#c9a36b'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { var y = (i * 37.7) % h, a = .05 + .08 * ((i * 7) % 5) / 5; g.strokeStyle = 'rgba(96,62,28,' + a + ')'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5 * Math.sin(i), 170, y - 6 * Math.cos(i * 1.7), w, y + 2); g.stroke(); }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 300, 1 / 300);
      return new T.MeshStandardMaterial({ map: t, roughness: .7 });
    })();


    /* ================= Profils : raccord, tuyau, joint torique =================
       u : position dans le raccord, 0 = butée, négatif = côté gauche (entrée à u = -PROF).
       k : sertissage 0..1 (côté gauche) ; le côté droit est déjà serti. */
    function lis(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }
    function ecrase(d, k) {   // d : distance depuis l'entrée du raccord → enfoncement du cuivre (mm)
      if (d < -.5 || d > ZC + 2) return 0;
      return CR * k * Math.min(lis((d + .5) / .5), 1 - lis((d - ZC) / 2));
    }
    function demiRaccord(k, sg) {   // profil [r, x] d'une moitié (sg = -1 gauche, +1 droite), de l'entrée jusqu'au centre
      var ext = [], int = [], d, i, bo = BO - 1.2 * k, go = GORGE - 1.2 * k, x0 = sg < 0 ? -PROF : 2 + PROF;
      function X(d) { return x0 - sg * d; }
      ext.push([FO - ecrase(0, k), X(0)]); int.push([FI - ecrase(0, k), X(0)]);
      ext.push([FO - ecrase(B0, k), X(B0)]); int.push([FI - ecrase(B0, k), X(B0)]);
      for (i = 1; i < 10; i++) { d = B0 + (B1 - B0) * i / 10; var s = Math.pow(Math.sin(PI * i / 10), .55); ext.push([FO + (bo - FO) * s, X(d)]); }
      int.push([go, X(B0 + .45)]); int.push([go, X(B1 - .45)]);
      for (d = B1; d <= ZC + 2.01; d += 1) { ext.push([FO - ecrase(d, k), X(d)]); int.push([FI - ecrase(d, k), X(d)]); }
      var butee = [[PROF - .3, 0], [PROF + .2, -1.25], [PROF + 1, -1.3]];   // butée roulée : creux vers l'intérieur
      butee.forEach(function (b) { ext.push([FO + b[1], X(b[0])]); int.push([FI + b[1], X(b[0])]); });
      return { ext: ext, int: int };
    }
    function geoRaccord(k) {
      var g = demiRaccord(k, -1), dr = demiRaccord(1, 1);
      var ext = g.ext.concat(dr.ext.slice().reverse()), int = g.int.concat(dr.int.slice().reverse());
      return revX(ext.concat(int.reverse()), 44, { ferme: true, lisse: 40 });
    }
    var DDT = []; (function () { var x; for (x = 0; x <= 32.01; x += .75) DDT.push(x); })();
    function geoTuyau(ec, k, miroir, x0) {   // 32 mm du bout du tuyau ; ec : retrait du raccord (0 = à fond)
      var ext = [], int = [];
      DDT.forEach(function (dd) {
        var d = miroir ? PROF - dd : PROF - dd - ec, c = ecrase(d, k), x = miroir ? x0 + dd : -dd;
        ext.push([RO - c, x]); int.push([RI - c, x]);
      });
      var p = miroir ? ext.concat(int.reverse()) : ext.reverse().concat(int);
      return revX(p, 40, { ferme: true, lisse: 50 });
    }
    function geoJoint(ec, k, sg, x0) {   // joint torique : ellipse qui s'écrase entre le tuyau et le fond de la gorge
      var bas = RO - (ec > PROF - BC ? 0 : ecrase(BC, k)) + .0, haut = GORGE - 1.2 * k - .3, h = Math.max(1.2, (haut - bas - .03) / 2), rc = bas + .03 + h, w = OR_C * OR_C / h, p = [];
      w = Math.min(w, (B1 - B0) / 2 - .9);
      for (var i = 0; i < 16; i++) { var a = 2 * PI * i / 16; p.push([rc + h * Math.cos(a), x0 + w * Math.sin(a)]); }
      return revX(p, 40, { ferme: true, lisse: 60 });
    }
    function xJoint(sg) { return sg < 0 ? -PROF + BC : 2 + PROF - BC; }

    /* ================= Établi et selles ================= */
    /* ================= Établi et selles (supports du tuyau) ================= */
    var pEtabli = E.piece('etabli', G);
    var plateau = M(rbox(720, 40, 500, 7, 3), mBois, pEtabli, { pos: [10, -20, -20], aretes: false }); E.fond(plateau);
    var pSelle = E.piece('selle', G);
    var sSelle = poly(new T.Shape(), [[-26, 0], [26, 0], [26, 8], [15, 14], [RO * 1.9, YA + 3], [RO * .72, YA - RO * .7 + .2], [0, YA - RO * 1.42 + .2], [-RO * .72, YA - RO * .7 + .2], [-RO * 1.9, YA + 3], [-15, 14], [-26, 8]]);
    [-212, -92, 150, 262].forEach(function (x) { var g = extrB(sSelle, 16, 1.5); g.rotateY(PI / 2); M(g, 'noir', pSelle, { pos: [x, 0, 0], aretes: false }); });


    /* ================= Tuyau de gauche (fixe + bout qui se déforme + chute + marques + bavure) ================= */
    var coupables = [];
    function coupable(mesh, cond) { coupables.push({ m: mesh, cond: cond || null }); return mesh; }
    var pT = E.piece('tuyau', G); pT.position.y = YA;
    coupable(M(revX([[RI, -LT], [RO, -LT], [RO, -31.5], [RI, -31.5]], 40, { ferme: true }), mBas, pT, { plan: 'z', capType: 'cuivre', aretes: false }));
    var bout = coupable(M(geoTuyau(999, 0), mBout, pT, { plan: 'z', capType: 'cuivre', aretes: false }));
    var gChute = new T.Group(); pT.add(gChute);
    poser(gChute, { repos: { p: [0, 0, 0] }, leve: { p: [6, 0, 24] }, etabli: { p: [40, -YA + RO, 190], r: [0, .35, 0] } });
    M(revX([[RI, .3], [RO, .3], [RO, LCH], [RI, LCH]], 40, { ferme: true }), mp('cuivre', { roughness: .4, color: 0xa8643f }), gChute, { aretes: false });
    function anneau(x, larg, a0, aL) { var m = new T.Mesh(revX([[RO + .3, x - larg / 2], [RO + .3, x + larg / 2]], 40, { th0: a0, thL: aL }), new T.MeshBasicMaterial({ color: 0x15171a, side: T.DoubleSide })); m.raycast = function () {}; pT.add(m); return m; }
    var marqueC = coupable(anneau(0, 1.4, PI * .35, PI * .75));        // marque de coupe
    var marqueP = coupable(anneau(-PROF, 1.6, 0, 2 * PI));             // marque de profondeur d'emboîtement
    var bavure = coupable(M(revX([[RI - .9, -.5], [RI, -2.2], [RI, -.05]], 32, { ferme: true }), mBout, pT, { aretes: false }));

    /* ================= Raccord (manchon à sertir) + tuyau de droite déjà serti ================= */
    var gD = new T.Group(); gD.position.y = YA; G.add(gD);
    poser(gD, { repos: { p: [118, YA, 0] }, place: { p: [0, YA, 0] } }, [[0, .6, 70, 0, 0]]);
    var pR = E.piece('raccord', gD);
    var rac = coupable(M(geoRaccord(0), mRac, pR, { plan: 'z', capType: 'cuivreR', aretes: false }));
    var pJ = E.piece('joint', gD); poser(pJ, { repos: { p: [0, 0, 0] } }, [[.2, .9, -34, 30, 0]]);
    var jG = coupable(M(geoJoint(0, 0, -1, xJoint(-1)), mOr, pJ, { plan: 'z', capType: 'epdm', aretes: false }));
    var jD = coupable(M(geoJoint(0, 1, 1, xJoint(1)), mOr, gD, { plan: 'z', capType: 'epdm', aretes: false }));
    var pT2 = E.piece('tuyau', gD); pT2.userData.sansNom = true; poser(pT2, { repos: { p: [0, 0, 0] } }, [[.3, 1, 80, 0, 0]]);
    var mT2 = mp('cuivre', { roughness: .32, color: 0xc4794f }); mT2.clipShadows = true; mT2.clippingPlanes = AUCUN;
    coupable(M(geoTuyau(0, 1, true, 2), mT2, pT2, { plan: 'z', capType: 'cuivre', aretes: false }));
    coupable(M(revX([[RI, 33.5], [RO, 33.5], [RO, 250], [RI, 250]], 40, { ferme: true }), mT2, pT2, { plan: 'z', capType: 'cuivre', aretes: false }));
    var mq2 = new T.Mesh(revX([[RO + .3, 2 + PROF - .8], [RO + .3, 2 + PROF + .8]], 40), new T.MeshBasicMaterial({ color: 0x15171a, side: T.DoubleSide })); mq2.raycast = function () {}; pT2.add(mq2); coupable(mq2);
    /* repère « non serti » : petite pastille de plastique sur le bourrelet, arrachée au sertissage */
    var mPast = mp('plast', { color: 0x2f9b57, roughness: .5 });
    var past = coupable(M(rev([[0, 0], [2.2, 0], [2.2, .7], [0, .7]], 16), mPast, pR, { aretes: false }));
    past.rotation.x = PI / 2; past.position.set(-PROF + BC, 0, BO - .2);   // posée sur le bourrelet, côté devant (+z)
    /* eau : colonne transparente, en retrait d'au moins 1 mm des parois */
    var mEau = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .06, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 });
    var eauM = new T.Mesh(revX([[0, -LT + 2], [RI - 1.6, -LT + 2], [RI - 1.6, 248], [0, 248]], 28), mEau); eauM.raycast = function () {}; eauM.renderOrder = -1; eauM.visible = false; gD.add(eauM);
    var bulles = []; for (var kb = 0; kb < 7; kb++) { var bu = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: .55, depthWrite: false })); bu.raycast = function () {}; bu.visible = false; bu.userData.ph = kb / 7; gD.add(bu); bulles.push(bu); }
    var mGoutte = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .05, transparent: true, opacity: .75, depthWrite: false, clearcoat: 1 });
    var gouttes = []; for (var kg = 0; kg < 5; kg++) { var go = new T.Mesh(new T.SphereGeometry(1.6, 10, 8), mGoutte); go.raycast = function () {}; go.visible = false; go.userData.ph = kg / 5; G.add(go); gouttes.push(go); }
    var flaque = new T.Mesh(new T.CircleGeometry(1, 28), mGoutte); flaque.rotation.x = -PI / 2; flaque.position.set(0, .6, 6); flaque.raycast = function () {}; flaque.visible = false; G.add(flaque);

    /* ================= Sertisseuse à batterie (rouge et noir, logo autorisé) + mâchoire 3/4 po =================
       Repère de l'outil : le tuyau passe à l'origine selon z local ; l'outil monte selon +y ; côtés plats selon x. */
    var pOut = E.piece('sertisseuse', G);
    poser(pOut, { repos: { p: [-150, 37, -170], r: [0, 0, -PI / 2] }, approche: { p: [-PROF + BC, YA + 110, 50], r: [.42, PI / 2, 0] }, travail: { p: [-PROF + BC, YA, 0], r: [.42, PI / 2, 0] } });
    function enCol(shape, ep, bv, seg) { var g = extrB(shape, ep, bv, seg); g.rotateY(-PI / 2); return g; }   // forme dessinée en (z, y), épaisseur selon x
    M(enCol(rrect(-25, 112, 25, 300, 14), 54, 7, 4), mRougeM, pOut, { aretes: false });                       // corps du moteur
    M(enCol(rrect(-20, 296, 20, 414, 12), 46, 6, 3), mGrip, pOut, { aretes: false });                          // poignée
    M(enCol(rrect(-34, 410, 44, 470, 9), 72, 6, 3), mGrip, pOut, { aretes: false });                           // batterie
    M(enCol(rrect(-28, 430, 38, 438, 3), 73.5, 1.2), mRougeM, pOut, { aretes: false });
    var gach = M(enCol(rrect(18, 320, 30, 352, 5), 18, 2), mGrip, pOut, { aretes: false });                  // gâchette
    M(revX([[0, -16], [21, -16], [24, -12], [24, 12], [21, 16], [0, 16]], 32, { lisse: 40 }), 'acier', pOut, { pos: [0, 100, 0], aretes: false }).rotation.z = PI / 2;   // tête à galets
    var decL = decal(texLogo, 44, 19.6, pOut, [-27.35, 220, 0], [0, -PI / 2, 0]); decL.rotation.z = PI / 2;
    var decR = decal(texLogo, 44, 19.6, pOut, [27.35, 220, 0], [0, PI / 2, 0]); decR.rotation.z = -PI / 2;
    [-1, 1].forEach(function (sz) {   // flasques du porte-mâchoire et axes
      M(extrB(rrect(-27, 36, 27, 104, 12), 4, 1), mp('acier', { color: 0x7d858d, roughness: .35 }), pOut, { pos: [0, 0, sz * 12.5], aretes: false });
      [[-13, 52], [13, 52]].forEach(function (a) { var ax = M(cyl(4.2, 2, 14), 'tige', pOut, { pos: [a[0], a[1], sz * 15.2], aretes: false }); ax.rotation.x = PI / 2; });
    });
    var pMach = E.piece('machoire', pOut); poser(pMach, { repos: { p: [0, 0, 0] } }, [[.2, .9, 0, -80, 0]]);
    var RJ = BO - 1.2 + .05, RJE = 31, mach = [];
    [-1, 1].forEach(function (sg) {
      var s = new T.Shape();
      s.moveTo(0, -RJE); s.absarc(0, 0, RJE, 1.5 * PI, PI / 2 + .3, true); s.lineTo(-21, 66); s.lineTo(-3, 66); s.lineTo(-3, RJ + 1); s.lineTo(0, RJ); s.absarc(0, 0, RJ, PI / 2, 1.5 * PI, false); s.lineTo(0, -RJE);
      if (sg > 0) s = poly(new T.Shape(), s.getPoints(10).map(function (p) { return [-p.x, p.y]; }));
      var gm = new T.Group(); gm.position.set(sg * 13, 52, 0); pMach.add(gm);
      M(extrB(s, 19, 1.6, 2), mAcierN, gm, { pos: [-sg * 13, -52, 0], aretes: false });
      mach.push({ g: gm, sg: sg });
    });

    /* ================= Gabarit de profondeur (sans marque) ================= */
    var pGab = E.piece('gabarit', G);
    poser(pGab, { repos: { p: [-70, 0, 160], r: [0, .4, 0] }, travail: { p: [0, YA, 0] } });
    var mJaune = mp('plast', { color: 0xe7b51c, roughness: .45 });
    M(revX([[RO + .3, -PROF - 1], [RO + 2.6, -PROF - 1], [RO + 2.6, 3.5], [RO + .3, 3.5]], 24, { ferme: true, th0: PI * .5, thL: PI }), mJaune, pGab, { pos: [0, 0, 0], aretes: false });
    M(revX([[0, .3], [RO + 2.6, .3], [RO + 2.6, 3.5], [0, 3.5]], 24, { th0: PI * .5, thL: PI }), mJaune, pGab, { aretes: false });
    M(extrB(rrect(-PROF - 1, RO + 2, 3.5, RO + 14, 3), 6, 1), mJaune, pGab, { aretes: false });
    var texGab = toile(256, 64, function (g, w, h) { g.clearRect(0, 0, w, h); g.fillStyle = '#1b1e22'; g.textAlign = 'center'; g.font = '700 40px ' + POLICE; g.fillText('3/4 po', w / 2, 46); });
    decal(texGab, 18, 4.5, pGab, [-9, RO + 8.5, 3.35]);
    /* ================= Coupe-tube à molette (d'après la photo du vrai outil : corps rouge en crochet, galets chromés,
       molette noire sur coulisseau, panneau au logo blanc, grosse poignée noire cannelée) + coupe-tube compact =================
       Repère : le tuyau passe à l'origine (axe y) ; la poignée est vers +x ; le crochet enveloppe le tuyau du côté -x. */
    var pCt = E.piece('coupetube', G);
    poser(pCt, { repos: { p: [205, 10.6, -95], r: [0, .45, 0] }, travail: { p: [0, YA, 0], r: [-2.0, 0, -PI / 2] }, recul: { p: [60, YA + 40, 90], r: [-2.4, 0, -PI / 2] } });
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
    poser(pAl, { repos: { p: [120, 41, 160], r: [PI, 0, 0] }, travail: { p: [0, YA, 0], r: [0, 0, -PI / 2] } });
    var gAl = new T.Group(); pAl.add(gAl);
    M(cyl(3, 30, 12, 19), mp('acier', { flatShading: true, roughness: .28 }), gAl, { pos: [0, 1.93, 0], angle: 10 });
    M(canneler(rev([[0, 16.5], [18.5, 16.5], [21.5, 19.5], [21.5, 37.5], [19, 41], [0, 41]], 42, { lisse: 50 }), 14, .07, 19, 38), 'noir', gAl, { aretes: false });
    M(rev([[0, 41], [14, 41], [4, 33]], 20), mp('acier', { roughness: .3, side: T.DoubleSide }), gAl, { aretes: false });   // cône creux pour ébavurer l'extérieur
    /* ================= Toile d'émeri (rouleau + bande au travail) ================= */
    var pEm = E.piece('emeri', G); pEm.position.set(20, 0, 135);
    M(tube(13, 27, 0, 38, 36), mEmeri, pEm, { aretes: false });
    M(box(74, 38, .9), mEmeri, pEm, { pos: [37, 19, 26.6], aretes: false });
    var pBande = E.piece('emeri', G); pBande.userData.sansNom = true; poser(pBande, { repos: { p: [-20, YA, 0], r: [0, 0, -PI / 2] } });
    var gBande = new T.Group(); pBande.add(gBande);
    var bd = new T.Mesh(new T.CylinderGeometry(RO + .5, RO + .5, 38, 24, 1, true, PI / 2, PI), mEmeri); bd.castShadow = true; gBande.add(bd);
    [-1, 1].forEach(function (sg) { var q = new T.Mesh(new T.PlaneGeometry(58, 38), mEmeri); q.rotation.y = PI / 2; q.position.set(sg * (RO + .5), 0, 29); q.castShadow = true; gBande.add(q); });
    /* ================= Ruban à mesurer (sans marque) et marqueur ================= */
    var LMAX = 426.67, L_MES = LT + 30;
    var pRub = E.piece('ruban', G);
    poser(pRub, { repos: { p: [-318, 4, 120], r: [0, .3, 0] }, mesure: { p: [-LT, RO + YA + .7, -5.5] } });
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
    poser(pMq, { repos: { p: [-170, 7.2, 182], r: [0, 0, PI / 2] }, marque: { p: [0, YA + RO * .78, RO * .66], r: [.75, 0, -.35] } });
    var gMq = new T.Group(); pMq.add(gMq);
    M(rev([[0, 0], [1.1, 0], [1.8, 5], [3.2, 7], [4.2, 16], [0, 16]], 16, { lisse: 30 }), mp('noirMat', { color: 0x202226 }), gMq, { aretes: false });    // pointe
    M(rev([[0, 16], [6.6, 16], [7, 18], [7, 118], [6.2, 122], [0, 122]], 20, { lisse: 40 }), mp('plast', { color: 0x2b2e33, roughness: .35 }), gMq, { aretes: false });
    M(rev([[7.05, 60], [7.05, 100]], 20), mp('plast', { color: 0xe9eaec, roughness: .5 }), gMq, { aretes: false });


    /* =====================================================================
       Simulation
       ===================================================================== */
    var qual = 'bon', demo = false, etape = 0, tau = 0, an = {}, temps = 0, coupe = false, tEcl = 0;
    var coupeFait = true, kMarqueC = 0, kMarqueP = 1, kBav = 0, net = 1, Lr = 4, kS = 1, oJ = 0, eau = false, kEau = 0, kFuite = 0, kBande = 0, msg = '', cleG = '';
    var NB = 12, I_EAU = 11;
    function ecart() { return qual === 'court' ? COURT : 0; }
    function serti() { return qual !== 'nonserti'; }
    function xMach() { return ecart() - PROF + BC; }
    var OUTILS = [pOut, pCt, pAl, pGab, pRub, pMq];
    function depart(i, instant) {
      tau = 0; an = {}; msg = '';
      var fini = i < 0;
      coupeFait = fini || i > 2; aller(gChute, coupeFait ? 'etabli' : 'repos', true);
      kMarqueC = i === 2 ? 1 : 0; kBav = i === 3 ? 1 : 0; net = (fini || i > 4) ? 1 : 0; kMarqueP = (fini || i > 5) ? 1 : 0;
      if (fini || i > 6) allerA(gD, 'place', [ecart(), YA, 0], instant, 1.6, 0); else aller(gD, 'repos', instant, 1.6, 0);
      kS = ((fini || i > 8) && serti()) ? 1 : 0; oJ = 0;
      eau = !fini && i === I_EAU;
      OUTILS.forEach(function (o) { aller(o, 'repos', instant); });
    }
    function gestes(dt) {
      var i = etape;
      Lr += ((i === 1 && arrive(pRub, 'mesure')) ? 1 : -2.6) * 230 * dt; Lr = Math.max(4, Math.min(L_MES, Lr));
      if (i === 1) {
        aller(pRub, 'mesure', false, 1.1, 40);
        if (Lr >= L_MES) { aller(pMq, 'marque', false, 1, 40); if (arrive(pMq, 'marque')) { an.m = (an.m || 0) + dt; kMarqueC = cl(an.m / .6); } }
      } else if (Lr <= 5 && i !== 5) aller(pRub, 'repos');
      if (i === 2) {   // coupe-tube : deux tours, puis la chute part
        if (!an.coupe) { aller(pCt, 'travail', false, 1.2, 30); if (arrive(pCt, 'travail')) { an.rot = (an.rot || 0) + dt * 3.6; if (an.rot >= 4 * PI) { an.rot = 4 * PI; an.coupe = 1; an.t2 = 0; coupeFait = true; kMarqueC = 0; kBav = 1; } } }
        else { an.t2 += dt; aller(pCt, 'recul', false, 1, 0); aller(gChute, an.t2 < 1 ? 'leve' : 'etabli', false, an.t2 < 1 ? .8 : 1.2, an.t2 < 1 ? 0 : 30); }
      }
      gCt.rotation.y = (i === 2 && !an.coupe) ? (an.rot || 0) : 0;
      if (i === 3) { aller(pAl, 'travail', false, 1.2, 40); if (arrive(pAl, 'travail')) { an.al = Math.min(3 * PI, (an.al || 0) + dt * 4); kBav = 1 - cl(an.al / (2.4 * PI)); } }
      gAl.rotation.y = i === 3 ? (an.al || 0) : 0;
      kBande += ((i === 4 ? 1 : 0) - kBande) * Math.min(1, dt * 5);
      if (i === 4) { an.f = Math.min(3.4, (an.f || 0) + dt); net = cl(an.f / 3); gBande.rotation.y = .6 * Math.sin(an.f * 6.5); }
      if (i === 5) {   // gabarit sur le bout, puis la marque de profondeur
        if (!an.g) { aller(pGab, 'travail', false, 1.2, 40); if (arrive(pGab, 'travail')) an.g = 1; }
        else if (!an.mq) { allerA(pMq, 'marque', [-PROF - 1.2, YA + RO * .78, RO * .66], false, 1, 40); if (arrive(pMq, 'marque')) { an.m = (an.m || 0) + dt; kMarqueP = cl(an.m / .7); if (an.m > .9) an.mq = 1; } }
        else { aller(pMq, 'repos', false, 1.1, 40); aller(pGab, 'repos', false, 1.2, 40); }
      }
      if (i === 6) allerA(gD, 'place', [ecart(), YA, 0], false, 1.8, 0);
      if (i === 7) {   // mâchoire ouverte au-dessus, puis posée sur le bourrelet
        var px = [xMach(), YA, 0];
        if (!an.p) { oJ += (.36 - oJ) * Math.min(1, dt * 6); allerA(pOut, 'approche', [px[0], YA + 110, 50], false, 1.4, 40); if (arrive(pOut, 'approche')) an.p = 1; }
        else { allerA(pOut, 'travail', px, false, 1.1, 0); if (arrive(pOut, 'travail')) oJ += (.06 - oJ) * Math.min(1, dt * 5); }
      }
      if (i === 8) {
        if (!serti()) { msg = 'oubli'; }
        else if (!an.fin) {
          if (!an.go) { allerA(pOut, 'travail', [xMach(), YA, 0], false, .01, 0); oJ += (.06 - oJ) * Math.min(1, dt * 8); an.h = (an.h || 0) + dt; if (an.h > .5) an.go = 1; }
          else { an.k = Math.min(1, (an.k || 0) + dt / 1.6); var e = ease(an.k); kS = e; oJ = .06 * (1 - e); if (an.k >= 1) { an.fin = 1; an.t2 = 0; } }
        } else { an.t2 += dt; if (an.t2 > .5) { oJ += (.36 - oJ) * Math.min(1, dt * 6); if (an.t2 > 1.1) allerA(pOut, 'approche', [xMach(), YA + 110, 50], false, 1.2, 0); } }
      }
      if (i !== 7 && i !== 8) oJ += (0 - oJ) * Math.min(1, dt * 4);
    }
    function majGeo() {
      var ec = tEcl > 0 ? ecart() : gD.position.x, cle = ec.toFixed(2) + '|' + kS.toFixed(3);
      if (cle === cleG) return; cleG = cle;
      refaire(bout, geoTuyau(ec, kS)); refaire(rac, geoRaccord(kS)); refaire(jG, geoJoint(ec, kS, -1, xJoint(-1)));
    }
    function majCoupe() {
      coupables.forEach(function (c) {
        var on = coupe && (!c.cond || c.cond()), pls = on ? PL : AUCUN, mt = c.m.material;
        if (mt.clippingPlanes !== pls) { mt.clippingPlanes = pls; mt.needsUpdate = true; }
        if (c.m.userData.cap) c.m.userData.cap.visible = on;
      });
    }
    function rendu(dt) {
      marqueC.visible = kMarqueC > .02 && !coupeFait; marqueP.visible = kMarqueP > .02; marqueP.scale.set(1, 1, 1);
      bavure.visible = kBav > .02;
      mBout.color.copy(C_TERNI).lerp(C_BRILLANT, net); mBout.roughness = .4 - .2 * net;
      lame.scale.x = Lr; texLame.repeat.x = Lr / LMAX; gBoit.position.x = Lr;
      pBande.visible = kBande > .03; gBande.scale.setScalar(Math.max(.05, kBande));
      mach.forEach(function (q) { q.g.rotation.z = q.sg * oJ; });
      past.visible = kS < .5;
      /* eau, bulles et fuite */
      var place = arrive(gD, 'place') && tEcl < .01;
      kEau += ((eau && place ? 1 : 0) - kEau) * Math.min(1, dt * 3);
      eauM.visible = kEau > .02; mEau.opacity = .55 * kEau;
      bulles.forEach(function (b) {
        b.visible = kEau > .3; if (!b.visible) return;
        var ph = (b.userData.ph + temps * .16) % 1, x = -LT + 6 + ph * (LT + 240) - gD.position.x, r = RI - 4;
        b.position.set(x, r * .7 * Math.sin(b.userData.ph * 40 + temps * 1.3), r * .5 * Math.cos(b.userData.ph * 23)); b.scale.set(1.9, .9, .9);
      });
      var fuit = kEau > .5 && qual !== 'bon';
      kFuite += ((fuit ? 1 : 0) - kFuite) * Math.min(1, dt * (fuit ? .5 : 4));
      var xf = gD.position.x - PROF + 1.5;
      gouttes.forEach(function (g) {
        g.visible = fuit; if (!fuit) return;
        var ph = (g.userData.ph + temps * .75) % 1; g.position.set(xf + 1.5 * Math.sin(g.userData.ph * 30), YA - FO - 1.6 - (YA - FO - 3) * ph * ph, 2.5 + 2 * Math.cos(g.userData.ph * 17)); g.scale.set(1, 1.25, 1);
      });
      flaque.visible = kFuite > .03; flaque.scale.setScalar(3 + 19 * kFuite); flaque.position.x = xf;
    }
    function eclOffset(o, tt) {
      var ch = o.userData.chemin, z = o.userData.pz.ecl.set(0, 0, 0); if (!ch) return;
      for (var i = 0; i < ch.length; i++) { var q = ch[i], u = ease((tt - q[0]) / (q[1] - q[0])); z.x += q[2] * u; z.y += q[3] * u; z.z += q[4] * u; }
    }
    function frame(dt) {
      temps += dt; tau += dt;
      if (demo) gestes(dt); else { Lr = Math.max(4, Lr - 600 * dt); oJ = 0; kBande = 0; gCt.rotation.y = gAl.rotation.y = 0; }
      animes.forEach(function (o) { eclOffset(o, tEcl); });
      majPoses(dt); majGeo(); rendu(dt); majCoupe();
    }
    function resultat() { if (kEau > .5) return qual === 'bon' ? 'etanche' : 'fuite'; return msg; }
    var sim = {
      actif: function () { return demo; },
      set: function (on, i, instant) { demo = on; if (on) { etape = i; depart(i, instant); } else depart(-1, instant); },
      setEtape: function (i, instant) { etape = i; depart(i, instant); },
      setMethode: function () {},
      setQualite: function (q) { qual = q; cleG = ''; depart(demo ? etape : -1, !demo); },
      setEau: function (v) { eau = v; },
      setCoupe: function (v) { coupe = v; },
      setEcl: function (t) { tEcl = t; },
      frame: frame,
      avancer: function (sec) { for (var k = 0; k < sec * 20; k++) frame(.05); },
      etat: function () { return { etape: etape, demo: demo, qual: qual, eau: eau, kEau: kEau, k: kS, coupe: coupe, msg: resultat(), place: arrive(gD, 'place'), ec: gD.position.x }; }
    };

    /* ---------- État initial (joint terminé), ancres des étiquettes, cadres ---------- */
    depart(-1, true); frame(0);
    E.root.updateMatrixWorld(true);
    var bx = new T.Box3();
    pRub.userData.porteur = gBoit; pMq.userData.porteur = gMq; pCt.userData.porteur = gCt;
    E.pieces.forEach(function (g) {
      bx.setFromObject(g); var c = bx.getCenter(V(0, 0, 0)), por = g.userData.porteur || g, a = new T.Object3D();
      a.position.copy(por.worldToLocal(c)); por.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-340, 0, -280, 370, 210, 230]),
      mesurer: cad([-275, YA - 30, -30, 70, YA + 60, 30]),
      couper: cad([-70, YA - 60, -30, 110, YA + 75, 120]),
      ebavurer: cad([-60, YA - 35, -30, 60, YA + 35, 30]),
      nettoyer: cad([-75, YA - 40, -30, 25, YA + 40, 75]),
      marquer: cad([-55, YA - 25, -25, 25, YA + 35, 40]),
      emboiter: cad([-70, YA - 40, -30, 150, YA + 40, 30]),
      machoire: cad([-110, YA - 50, -40, 80, YA + 180, 130]),
      sertir: cad([-75, YA - 45, -40, 45, YA + 95, 60]),
      verifier: cad([-48, YA - 22, -20, 30, YA + 26, 25]),
      joint: cad([-27, YA + 7, -1, 4, YA + 17.5, 1]),
      eau: cad([-34, YA - 14, -1, 30, YA + 17, 1]),
      coupeRepos: cad([-27, YA + 7, -1, 4, YA + 17.5, 1]),
      eclate: cad([-200, 0, -60, 260, YA + 100, 60])
    };
    function anc(x, r) { return V(x * S, (YA + r) * S, 0); }
    function ec() { return gD.position.x; }
    var reperes = [
      { texte: 'Joint torique écrasé', pos: function () { return anc(ec() - PROF + BC, (RO + GORGE) / 2); }, vis: function (s) { return s.k > .5; } },
      { texte: 'Joint torique', pos: function () { return anc(ec() - PROF + BC, (RO + GORGE) / 2); }, vis: function (s) { return s.k <= .5; } },
      { texte: function (s) { return s.k > .5 ? 'Bourrelet serti' : 'Bourrelet pas serti'; }, pos: function () { return anc(ec() - PROF + BC, BO - 1.2); } },
      { texte: 'Cuivre serti', pos: function () { return anc(ec() - PROF + 11, RO - .3); }, vis: function (s) { return s.k > .5; } },
      { texte: 'Butée', pos: function () { return anc(ec() + .3, FI - 1.6); } },
      { texte: 'Passage presque plein', pos: function () { return anc(ec() + 10, 3); }, prio: 2, vis: function (s) { return s.eau; } },
      { texte: 'Tuyau', pos: function () { return anc(ec() - 6, RO - .55); }, prio: 2 },
      { texte: "Marque d'emboîtement", quand: function (s, c, actif) { return actif && s.etape === 9; }, pos: function () { return anc(-PROF, RO); }, prio: 4 },
      { texte: function (s) { return s.k > .5 ? 'Empreinte de la mâchoire' : 'Pas d\'empreinte : pas serti'; }, quand: function (s, c, actif) { return actif && s.etape === 9; }, pos: function () { return anc(ec() - PROF + BC, -BO + 1); }, prio: 4 }
    ];
    var ancres = { fuite: function () { return anc(ec() - PROF + 1.5, -FO - 1); } };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, reperes: reperes, S: S, eclairage: { sol: -4.05, soleil: [22, 130, 72], cible: 5, ombre: 55 } };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
