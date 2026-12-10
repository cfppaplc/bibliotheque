/* =====================================================================
   Ventilation3D.scene (Collage ABS et PVC 3D) — la scène et sa simulation.
   Tuyau d'évacuation de 3 po collé dans un manchon : ABS noir (colle en une
   étape) ou PVC blanc (apprêt violet, puis colle PVC). Tout est en mm réels
   dans le groupe G (échelle 0,1). Le joint est couché : axe du tuyau = axe x,
   à la hauteur YA ; le bout du tuyau de gauche est à x = 0 ; le manchon (avec
   le tuyau de droite déjà collé) arrive par la droite.
   La coupe montre la « fusion à froid » : la peau du tuyau, la colle et la
   peau du raccord passent de deux teintes à une seule.
   Aucune marque.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .1, col = E.couleur;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    /* ---------- Cotes (mm, à valider : voir SOURCES.md) ---------- */
    var YA = 112;                                // hauteur de l'axe du tuyau au-dessus de l'établi
    var RO = 44.45, RI = 38.96;                  // 3 po : 88,9 mm ext., paroi 5,49 mm
    var JEU = .3, FI = RO + JEU, EP = 5.6, FO = FI + EP;   // manchon : jeu de 0,3 mm, paroi 5,6 mm
    var PROF = 38, BUT = 4;                      // profondeur d'emboîtement ; largeur de la butée
    var F = 1.8;                                 // épaisseur de la « peau » ramollie par la colle, de chaque côté
    var LT = 262, LCH = 60, LD = 170, COURT = 13;   // tuyau de gauche, chute, tuyau de droite ; mauvais joint : 13 mm de moins
    var CH = 1.6, LCHF = 6;                      // chanfrein du bout : 1,6 mm sur 6 mm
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


    /* ---------- Matières (ABS / PVC) ---------- */
    var BR = E.bruit(1);
    var COUL = {
      abs: { ext: 0x1f2023, rug: .48, tuyau: '#5a616b', rac: '#9ba3ad', fondu: '#86776a', colle: '#d2a548', revet: 0xb48a3a },
      pvc: { ext: 0xeeefea, rug: .32, tuyau: '#dce2e9', rac: '#a9bcd0', fondu: '#c3acd8', colle: '#e2b65a', revet: 0x7b3fb0 }
    };
    function matExt() { var m = mp('plast', { color: 0x1f2023, roughness: .48, clearcoat: .15 }); m.clipShadows = true; m.clippingPlanes = AUCUN; return m; }
    var mTuy = matExt(), mRac = matExt();
    function capM(c) { return new T.MeshBasicMaterial({ color: new T.Color(c), side: T.BackSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); }
    var cT = capM('#5a616b'), cR = capM('#9ba3ad'), cPeauT = capM('#5a616b'), cPeauR = capM('#9ba3ad'), cColle = capM('#d2a548'), cFondu = capM('#86776a');
    var capsPropres = [cT, cR, cPeauT, cPeauR, cColle, cFondu];
    var mBois = (function () {

      var t = toile(256, 256, function (g, w, h) {
        g.fillStyle = '#c9a36b'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { var y = (i * 37.7) % h, a = .05 + .08 * ((i * 7) % 5) / 5; g.strokeStyle = 'rgba(96,62,28,' + a + ')'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5 * Math.sin(i), 170, y - 6 * Math.cos(i * 1.7), w, y + 2); g.stroke(); }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 300, 1 / 300);
      return new T.MeshStandardMaterial({ map: t, roughness: .7 });
    })();


    /* ================= Établi et selles ================= */
    var pEtabli = E.piece('etabli', G);
    var plateau = M(rbox(760, 40, 520, 7, 3), mBois, pEtabli, { pos: [20, -20, -10], aretes: false }); E.fond(plateau);
    var pSelle = E.piece('selle', G);
    var sSelle = poly(new T.Shape(), [[-34, 0], [34, 0], [34, 8], [24, 16], [RO * .95, YA - RO * .45], [RO * .72, YA - RO * .69 + .3], [0, YA - RO * 1.25], [-RO * .72, YA - RO * .69 + .3], [-RO * .95, YA - RO * .45], [-24, 16], [-34, 8]]);
    [-215, -95, 160, 250].forEach(function (x) { var g = extrB(sSelle, 18, 1.5); g.rotateY(PI / 2); M(g, 'noir', pSelle, { pos: [x, 0, 0], aretes: false }); });

    /* ================= Pièces coupées : cap maison (teinte qui change) ================= */
    var coupables = [];
    function coupable(mesh, cap, cond) {   // cap : matière maison de la face de coupe (ou null : pas de face de coupe)
      if (mesh.userData.cap) { if (cap) mesh.userData.cap.material = cap; else { mesh.remove(mesh.userData.cap); mesh.userData.cap = null; } }
      coupables.push({ m: mesh, cond: cond || null }); return mesh;
    }
    function piece(geo, mat, par, cap, cond) { return coupable(M(geo, mat, par, { plan: 'z', capType: 'noir', aretes: false }), cap, cond); }
    function anneauX(r0, r1, x0, x1, seg) { return revX([[r0, x0], [r1, x0], [r1, x1], [r0, x1]], seg || 72, { ferme: true }); }

    /* ================= Tuyau de gauche : fixe + bout (corps, peau chanfreinée) + chute + marques ================= */
    var pT = E.piece('tuyau', G); pT.position.y = YA;
    piece(anneauX(RI, RO, -LT, -PROF - 7.5), mTuy, pT, cT);
    piece(anneauX(RI, RO - F, -PROF - 8, 0), mTuy, pT, cT);
    piece(anneauX(RO - F, RO, -PROF - 8, -PROF), mTuy, pT, cT);
    function geoPeauT(c) {   // peau du bout (RO - F à RO) sur la profondeur d'emboîtement, chanfrein de c mm
      var p = [[RO - F, -PROF], [RO, -PROF]], n = 8;
      for (var i = 0; i <= n; i++) { var x = -LCHF * (1 - i / n); p.push([RO - c * (i / n), x]); }
      p.push([RO - F, 0]); return revX(p, 72, { ferme: true, lisse: 20 });
    }
    var peauT = piece(geoPeauT(0), mTuy, pT, cPeauT);
    var gChute = new T.Group(); pT.add(gChute);
    poser(gChute, { repos: { p: [0, 0, 0] }, tombe: { p: [8, -20, 30], r: [0, 0, -.25] }, etabli: { p: [60, -YA + RO, -112] } });
    M(anneauX(RI, RO, .4, LCH), mTuy, gChute, { aretes: false });
    function trait(r, x, larg, th0, thL, par) { var m = new T.Mesh(revX([[r, x - larg / 2], [r, x + larg / 2]], 72, { th0: th0, thL: thL }), new T.MeshBasicMaterial({ color: 0xf2f2ec, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 })); m.raycast = function () {}; (par || pT).add(m); return m; }
    var A_AL = PI * .62;                                     // angle de la marque d'alignement (dessus, vers l'avant)
    var marqueC = coupable(trait(RO + .3, 0, 2, PI * .3, PI * .8), null);            // marque de coupe
    var marqueP = coupable(trait(RO + .3, -PROF, 2, PI * .1, PI * 1.1), null);       // marque de profondeur
    var alT = coupable(new T.Mesh(revX([[RO + .3, -PROF - 30], [RO + .3, -2]], 2, { th0: A_AL - .025, thL: .05 }), new T.MeshBasicMaterial({ color: 0xf2f2ec, side: T.DoubleSide })), null); alT.raycast = function () {}; pT.add(alT);
    /* revêtements (apprêt, colle) sur le bout du tuyau et dans le raccord : minces coquilles en retrait des surfaces */
    var mRevT = new T.MeshPhysicalMaterial({ color: 0x7b3fb0, roughness: .2, clearcoat: 1, transparent: true, opacity: 0, depthWrite: false });
    var revT = new T.Mesh(anneauX(RO + .06, RO + .22, -PROF - 3, -.3), mRevT); revT.raycast = function () {}; pT.add(revT);

    /* ================= Manchon + tuyau de droite déjà collé ================= */
    var gD = new T.Group(); G.add(gD);
    poser(gD, { repos: { p: [118, YA, 0] }, place: { p: [0, YA, 0] }, sec: { p: [0, YA, 0] } }, [[0, .6, 90, 0, 0]]);
    var pR = E.piece('raccord', gD), gRot = new T.Group(); pR.add(gRot);
    var cMouth = 1.2;   // petit chanfrein extérieur à l'entrée
    piece(revX([[FI + F, -PROF], [FO - cMouth, -PROF], [FO, -PROF + cMouth], [FO, 2 * BUT + PROF - cMouth], [FO - cMouth, 2 * BUT + PROF], [FI + F, 2 * BUT + PROF],
                [FI + F, BUT + BUT], [RI, BUT + BUT], [RI, 0], [FI + F, 0]], 72, { ferme: true, lisse: 20 }), mRac, gRot, cR);
    var peauR = piece(anneauX(FI, FI + F, -PROF, 0), mRac, gRot, cPeauR);
    piece(anneauX(FI, FI + F, 2 * BUT, 2 * BUT + PROF), mRac, gRot, cFondu);                                   // côté droit : déjà collé
    var alR = new T.Mesh(revX([[FO + .3, -PROF + 2], [FO + .3, -PROF + 28]], 2, { th0: A_AL - .025, thL: .05 }), new T.MeshBasicMaterial({ color: 0xf2f2ec, side: T.DoubleSide })); alR.raycast = function () {}; gRot.add(alR); coupable(alR, null);
    var mRevR = new T.MeshPhysicalMaterial({ color: 0x7b3fb0, roughness: .2, clearcoat: 1, transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide });
    var revR = new T.Mesh(anneauX(FI - .22, FI - .06, -PROF + .3, -.3), mRevR); revR.raycast = function () {}; gRot.add(revR);
    /* colle dans le jeu (côté gauche : teinte qui change ; côté droit : déjà fondue) */
    var colle = piece(anneauX(RO + .08, FI - .08, -PROF, 0), new T.MeshBasicMaterial({ visible: false }), gD, cColle);
    piece(anneauX(RO + .08, FI - .08, 2 * BUT, 2 * BUT + PROF), new T.MeshBasicMaterial({ visible: false }), gD, cFondu);
    var pT2 = E.piece('tuyau', gD); pT2.userData.sansNom = true; poser(pT2, { repos: { p: [0, 0, 0] } }, [[.3, 1, 90, 0, 0]]);
    var x2 = 2 * BUT;
    piece(anneauX(RI, RO - F, x2, x2 + PROF + 8), mTuy, pT2, cT);
    piece(anneauX(RO - F, RO, x2, x2 + PROF), mTuy, pT2, cFondu);
    piece(anneauX(RO - F, RO, x2 + PROF, x2 + PROF + 8), mTuy, pT2, cT);
    piece(anneauX(RI, RO, x2 + PROF + 7.5, x2 + PROF + LD), mTuy, pT2, cT);
    var bourD = new T.Mesh(new T.TorusGeometry(RO + .9, .9, 8, 72), new T.MeshPhysicalMaterial({ color: 0x232426, roughness: .15, clearcoat: 1 })); bourD.rotation.y = PI / 2; bourD.position.x = x2 + PROF + .9; bourD.raycast = function () {}; gD.add(bourD); coupable(bourD, null);
    /* bourrelet de colle à l'entrée (côté gauche) */
    var mBour = new T.MeshPhysicalMaterial({ color: 0x232426, roughness: .12, clearcoat: 1, transparent: true, opacity: .95 });
    var cBour = capM('#d2a548'); capsPropres.push(cBour);
    var bour = piece(new T.TorusGeometry(RO + 1.3, 1.3, 10, 72), mBour, pT, cBour); bour.rotation.y = PI / 2; bour.raycast = function () {};
    /* eau : colonne transparente en retrait de 1 mm */
    var mEau = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .06, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 });
    var eauM = new T.Mesh(revX([[0, -LT + 2], [RI - 1, -LT + 2], [RI - 1, x2 + PROF + LD - 2], [0, x2 + PROF + LD - 2]], 40), mEau); eauM.raycast = function () {}; eauM.renderOrder = -1; eauM.visible = false; gD.add(eauM);
    var bulles = []; for (var kb = 0; kb < 7; kb++) { var bu = new T.Mesh(new T.SphereGeometry(2.4, 10, 8), new T.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: .55, depthWrite: false })); bu.raycast = function () {}; bu.visible = false; bu.userData.ph = kb / 7; gD.add(bu); bulles.push(bu); }
    var mGoutte = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .05, transparent: true, opacity: .75, depthWrite: false, clearcoat: 1 });
    var gouttes = []; for (var kg = 0; kg < 5; kg++) { var go = new T.Mesh(new T.SphereGeometry(2.4, 10, 8), mGoutte); go.raycast = function () {}; go.visible = false; go.userData.ph = kg / 5; G.add(go); gouttes.push(go); }
    var flaque = new T.Mesh(new T.CircleGeometry(1, 28), mGoutte); flaque.rotation.x = -PI / 2; flaque.position.set(0, .6, 10); flaque.raycast = function () {}; flaque.visible = false; G.add(flaque);

    /* ================= Scie à dos (lame, dos d'acier, poignée de bois) ================= */
    var pScie = E.piece('scie', G);
    poser(pScie, { repos: { p: [-190, 13, -190], r: [-PI / 2, 0, 0] }, travail: { p: [0, YA + RO + 4, 150], r: [0, PI / 2, 0] } });
    var gScie = new T.Group(); pScie.add(gScie);
    var sL = new T.Shape(); sL.moveTo(0, 0); for (var kd = 0; kd < 100; kd++) { sL.lineTo(kd * 3 + 1.5, -2.2); sL.lineTo(kd * 3 + 3, 0); } sL.lineTo(300, 0); sL.lineTo(300, 78); sL.lineTo(0, 78); sL.lineTo(0, 0);
    var gLame = new T.ExtrudeGeometry(sL, { depth: .7, bevelEnabled: false, curveSegments: 2 }); gLame.translate(0, 0, -.35);
    M(gLame, mp('inox', { roughness: .28, side: T.DoubleSide }), gScie, { aretes: false });
    M(extrB(rrect(-2, 70, 302, 84, 2), 4.4, 1), mp('fonte', { color: 0x3d4147, roughness: .4, metalness: .8 }), gScie, { aretes: false });   // dos rigide
    var sP = new T.Shape(); sP.moveTo(296, 40); sP.lineTo(312, 90); sP.quadraticCurveTo(330, 108, 360, 104); sP.quadraticCurveTo(398, 96, 396, 60); sP.lineTo(384, 6); sP.quadraticCurveTo(378, -10, 360, -6); sP.lineTo(332, 0); sP.quadraticCurveTo(316, 6, 306, 26); sP.lineTo(296, 40);
    var hP = new T.Path(); hP.moveTo(330, 34); hP.quadraticCurveTo(334, 72, 352, 84); hP.quadraticCurveTo(372, 86, 376, 66); hP.lineTo(368, 30); hP.quadraticCurveTo(360, 18, 346, 20); hP.quadraticCurveTo(332, 22, 330, 34); sP.holes.push(hP);
    var mBoisP = mp('mat', { color: 0x8b5a2b, roughness: .55, bumpMap: BR, bumpScale: .02 });
    M(extrB(sP, 22, 3, 3), mBoisP, gScie, { aretes: false });
    [[318, 30], [318, 60]].forEach(function (a) { var v = M(cyl(3.2, 23.5, 12), 'laiton', gScie, { pos: [a[0], a[1], 0], aretes: false }); v.rotation.x = PI / 2; });

    /* ================= Lime (chanfrein) ================= */
    var pLime = E.piece('lime', G);
    poser(pLime, { repos: { p: [-40, 6.5, 205], r: [0, -.15, 0] }, travail: { p: [0, YA, 0] } });
    var gLimA = new T.Group(), gLimB = new T.Group(); pLime.add(gLimA); gLimA.add(gLimB);
    var texLime = toile(32, 256, function (g, w, h) { g.fillStyle = '#9aa0a6'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,44,48,.55)'; g.lineWidth = 1; for (var i = -40; i < h; i += 3) { g.beginPath(); g.moveTo(0, i); g.lineTo(w, i + 12); g.stroke(); } });
    texLime.wrapS = texLime.wrapT = T.RepeatWrapping;
    var gLimeG = new T.BoxGeometry(20, 4, 200); gLimeG.translate(0, 0, 0);
    (function () { var q = gLimeG.attributes.position; for (var i = 0; i < q.count; i++) { var u = (q.getZ(i) + 100) / 200; q.setX(i, q.getX(i) * (1 - .35 * u)); q.setY(i, q.getY(i) * (1 - .3 * u)); } gLimeG.computeVertexNormals(); })();
    M(gLimeG, new T.MeshStandardMaterial({ map: texLime, color: 0xd5d9dc, roughness: .5, metalness: .8 }), gLimB, { pos: [0, 0, -40], aretes: false });
    M(rev([[0, 0], [9, 0], [11, 8], [12, 80], [10, 92], [0, 94]], 20, { lisse: 50 }), mBoisP, gLimB, { pos: [0, 0, 60], aretes: false }).rotation.x = PI / 2;
    M(cyl(9.4, 8, 20), 'laiton', gLimB, { pos: [0, 0, 62], aretes: false }).rotation.x = PI / 2;

    /* ================= Pots d'apprêt et de colle, avec leur applicateur (couvercle + tige + boule) ================= */
    function pot(id, x, z, couleurEtq, mots) {
      var p = E.piece(id, G); p.position.set(x, 0, z);
      M(rev([[0, 0], [36, 0], [37, 2], [37, 92], [35, 96], [33, 100], [0, 100]], 40, { lisse: 40 }), mp('acier', { color: 0xc9ccd0, roughness: .35 }), p, { aretes: false });
      var tex = toile(512, 160, function (g, w, h) {
        g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, w, h); g.fillStyle = couleurEtq; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 26, w, 26);
        g.fillStyle = '#16181b'; g.textAlign = 'center';
        for (var i = 0; i < 2; i++) { g.font = '700 40px ' + POLICE; g.fillText(mots[0], 128 + i * 256, 82); g.font = '500 20px ' + POLICE; g.fillText(mots[1], 128 + i * 256, 112); }
      });
      var e = new T.Mesh(new T.CylinderGeometry(37.3, 37.3, 64, 40, 1, true), new T.MeshStandardMaterial({ map: tex, roughness: .6 })); e.position.y = 48; e.raycast = function () {}; p.add(e);
      return { p: p, tex: tex, etq: e };
    }
    var potA = pot('appret', 170, -180, '#7b3fb0', ['APPRÊT', 'PVC · nettoyant violet']);
    var potC = pot('colle', 260, -180, '#3b4148', ['COLLE', 'ABS · une étape']);
    var texCollePVC = toile(512, 160, function (g, w, h) {
      g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, w, h); g.fillStyle = '#5a7da3'; g.fillRect(0, 0, w, 34); g.fillRect(0, h - 26, w, 26);
      g.fillStyle = '#16181b'; g.textAlign = 'center'; for (var i = 0; i < 2; i++) { g.font = '700 40px ' + POLICE; g.fillText('COLLE', 128 + i * 256, 82); g.font = '500 20px ' + POLICE; g.fillText('PVC · ciment-solvant', 128 + i * 256, 112); }
    });
    var texColleABS = potC.tex;
    function applicateur(id, pot, couleurBoule) {
      var p = E.piece(id, G); p.userData.sansNom = true;
      p.position.set(pot.p.position.x, 100, pot.p.position.z);
      M(rev([[0, 0], [24, 0], [25, 3], [25, 14], [22, 18], [0, 18]], 32, { lisse: 40 }), 'noir', p, { aretes: false });
      for (var i = 0; i < 18; i++) { var c = M(box(2, 12, 2.4), 'noirMat', p, { pos: [25 * Math.cos(i * PI / 9), 8, 25 * Math.sin(i * PI / 9)], aretes: false }); c.rotation.y = -i * PI / 9; }
      M(cyl(2.2, 120, 10), 'tige', p, { pos: [0, -60, 0], aretes: false });
      var bm = mp('mat', { color: couleurBoule, roughness: .9, bumpMap: BR, bumpScale: .06 });
      var boule = M(new T.SphereGeometry(13, 18, 12), bm, p, { pos: [0, -126, 0], aretes: false }); boule.scale.set(1, 1.2, 1);
      return p;
    }
    var appA = applicateur('appret', potA, 0x8a4cc4), appC = applicateur('colle', potC, 0xd8c79a);
    var lingeQuoi = null;

    /* ================= Chiffon ================= */
    var pLin = E.piece('chiffon', G);
    poser(pLin, { repos: { p: [90, 8, 210] }, travail: { p: [0, YA, 0] } });
    var gLinA = new T.Group(), gLin = new T.Group(); pLin.add(gLinA); gLinA.add(gLin);
    var geoLin = new T.IcosahedronGeometry(1, 3), pl = geoLin.attributes.position;
    for (var il = 0; il < pl.count; il++) { var lx = pl.getX(il), ly = pl.getY(il), lz = pl.getZ(il), kk = 1 + .16 * Math.sin(7 * lx + 3 * ly) * Math.cos(5 * lz + 2 * lx) + .1 * Math.sin(11 * ly + 4 * lz); pl.setXYZ(il, lx * kk, ly * kk, lz * kk); }
    geoLin.computeVertexNormals();
    M(geoLin, mp('mat', { color: 0xdfe3e8, roughness: 1, bumpMap: BR, bumpScale: .05 }), gLin, { aretes: false });
    gLin.scale.set(40, 12, 30);
    /* ================= Ruban à mesurer (sans marque) et marqueur ================= */
    var LMAX = 426.67, L_MES = LT + 30;
    var pRub = E.piece('ruban', G);
    poser(pRub, { repos: { p: [-315, 4, 150], r: [0, .3, 0] }, mesure: { p: [-LT, RO + YA + .7, -5.5] } });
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
    poser(pMq, { repos: { p: [-170, 7.2, 200], r: [0, 0, PI / 2] }, marque: { p: [0, YA + RO * .78 + 3, RO * .66 + 3], r: [.75, 0, -.35] } });
    var gMq = new T.Group(); pMq.add(gMq);
    M(rev([[0, 0], [1.1, 0], [1.8, 5], [3.2, 7], [4.2, 16], [0, 16]], 16, { lisse: 30 }), mp('noirMat', { color: 0x202226 }), gMq, { aretes: false });    // pointe
    M(rev([[0, 16], [6.6, 16], [7, 18], [7, 118], [6.2, 122], [0, 122]], 20, { lisse: 40 }), mp('plast', { color: 0x2b2e33, roughness: .35 }), gMq, { aretes: false });
    M(rev([[7.05, 60], [7.05, 100]], 20), mp('plast', { color: 0xe9eaec, roughness: .5 }), gMq, { aretes: false });


    /* =====================================================================
       Simulation
       ===================================================================== */
    var methode = 'abs', qual = 'bon', demo = false, etape = 0, tau = 0, an = {}, temps = 0, coupe = false, tEcl = 0;
    var coupeFait = true, kMarqueC = 0, kMarqueP = 1, kAl = 1, cham = CH, kPrim = 0, kGlueT = 1, kGlueR = 1, kF = 1, kBour = .35, Lr = 4, eau = false, kEau = 0, kFuite = 0, msg = '', compte = 0, cleG = '';
    var NB = 12, I_EAU = 11;
    function mauvais() { return qual === 'mauvais'; }
    function ecart() { return mauvais() ? COURT : 0; }
    function pvc() { return methode === 'pvc'; }
    var OUTILS = [pScie, pLime, pLin, pRub, pMq];
    var app = { A: { p: appA, rep: V(potA.p.position.x, 100, potA.p.position.z) }, C: { p: appC, rep: V(potC.p.position.x, 100, potC.p.position.z) } };
    function appliquerMethode() {
      var c = COUL[methode];
      [mTuy, mRac].forEach(function (m) { m.color.copy(col(c.ext)); m.roughness = c.rug; });
      cT.color.set(c.tuyau); cR.color.set(c.rac); cFondu.color.set(c.fondu); cBour.color.set(c.fondu);
      mRevT.color.copy(col(c.revet)); mRevR.color.copy(col(c.revet));
      mBour.color.copy(col(pvc() ? 0xd9dfe6 : 0x232426)); bourD.material.color.copy(col(pvc() ? 0xd9dfe6 : 0x232426));
      potC.etq.material.map = pvc() ? texCollePVC : texColleABS; potC.etq.material.needsUpdate = true;
      potA.p.visible = appA.visible = pvc();
      [alT, alR, marqueC, marqueP].forEach(function (m) { m.material.color.set(pvc() ? '#1b1d21' : '#f2f2ec'); });
    }
    function depart(i, instant) {
      tau = 0; an = {}; msg = ''; compte = 0;
      var fini = i < 0;
      coupeFait = fini || i > 2; aller(gChute, coupeFait ? 'etabli' : 'repos', true);
      kMarqueC = i === 2 ? 1 : 0; cham = (fini || i > 3) ? CH : 0; kAl = (fini || i > 4) ? 1 : 0; kMarqueP = kAl;
      kPrim = (pvc() && (fini || i > 5)) ? 1 : 0; kGlueT = (fini || i > 6) ? 1 : 0; kGlueR = (kGlueT && !mauvais()) ? 1 : 0;
      if (fini || i > 7) allerA(gD, 'place', [ecart(), YA, 0], instant, 1.2, 0); else aller(gD, 'repos', instant, 1.2, 0);
      gRot.rotation.x = (i >= 5 && i <= 7) ? -PI / 2 : 0;
      kBour = (fini || i > 9) ? .35 : 1;
      kF = mauvais() ? 0 : fini || i > 10 ? 1 : i === 10 ? .45 : i === 9 ? .4 : 0;
      eau = !fini && i === I_EAU;
      OUTILS.forEach(function (o) { aller(o, 'repos', instant); });
    }
    function cibleApp(nom, dt, tx, rz) {   // l'applicateur suit sa cible (pas de « poses » : il bouge tout le temps)
      var a = app[nom], p = a.p;
      if (!a.t) { a.t = p.position.clone(); a.rz = 0; }
      var tgt = tx || a.rep, r = tx ? (rz || 0) : 0, k = Math.min(1, dt * 7);
      p.position.lerp(tgt, k); p.rotation.z += (r - p.rotation.z) * k;
    }
    function surTuyau(phi, x) { return V(x, YA + (RO + 13) * Math.sin(phi) + 126, (RO + 13) * Math.cos(phi)); }
    function dansRaccord(phi, u) {   // applicateur incliné à 45° : la tige passe par l'entrée du raccord, la boule frotte le bas et les côtés
      var xr = gD.position.x, r = FI - 13, a = PI * (.44 + .56 * (.5 + .5 * Math.sin(phi)));
      return V(xr + u - 89, YA + r * Math.cos(a) + 89, r * Math.sin(a) * (Math.sin(phi * .5) > 0 ? 1 : -1));
    }
    function badigeon(nom, t0, dt, morceaux) {   // morceaux : suite de 'T' (tuyau) et 'R' (raccord), 2,2 s chacun
      var tt = tau - t0, n = Math.floor(tt / 2.4), f = (tt - n * 2.4) / 2.4;
      if (n >= morceaux.length || tt < 0) { cibleApp(nom, dt); return n >= morceaux.length; }
      var m = morceaux[n], phi = .35 + (PI - .7) * (.5 + .5 * Math.sin(f * PI * 4)), x = -4 - (PROF - 6) * f;
      if (m === 'T') { cibleApp(nom, dt, surTuyau(phi, x), 0); if (f > .2) { if (nom === 'A') kPrim = Math.max(kPrim, cl((f - .2) / .7)); else kGlueT = Math.max(kGlueT, cl((f - .2) / .7)); } }
      else { cibleApp(nom, dt, dansRaccord(f * 7 * PI, -8 - (PROF - 16) * f), PI / 4); if (nom === 'C' && !mauvais()) kGlueR = Math.max(kGlueR, cl((f - .2) / .7)); }
      return false;
    }
    function gestes(dt) {
      var i = etape;
      Lr += ((i === 1 && arrive(pRub, 'mesure')) ? 1 : -2.6) * 230 * dt; Lr = Math.max(4, Math.min(L_MES, Lr));
      if (i === 1) {
        aller(pRub, 'mesure', false, 1.1, 40);
        if (Lr >= L_MES) { aller(pMq, 'marque', false, 1, 40); if (arrive(pMq, 'marque')) { an.m = (an.m || 0) + dt; kMarqueC = cl(an.m / .6); } }
      } else if (Lr <= 5 && i !== 4) aller(pRub, 'repos');
      /* couper : la scie va et vient en descendant dans le tuyau */
      var sx = 0, sy = 0;
      if (i === 2) {
        if (!an.fait) {
          aller(pScie, 'travail', false, 1.4, 40);
          if (arrive(pScie, 'travail')) { an.c = Math.min(1, (an.c || 0) + dt / 5); sx = 48 * Math.sin(an.c * 5 * 2 * PI); sy = -an.c * (2 * RO + 7); if (an.c >= 1) { an.fait = 1; an.t2 = 0; coupeFait = true; kMarqueC = 0; } }
        } else { an.t2 += dt; sy = -(2 * RO + 7); aller(gChute, an.t2 < .9 ? 'tombe' : 'etabli', false, an.t2 < .9 ? .7 : 1.2, an.t2 < .9 ? 0 : 40); if (an.t2 > .9) aller(pScie, 'repos', false, 1.4, 60); }
      }
      gScie.position.set(sx, sy, 0);
      /* chanfreiner : la lime fait le tour du bout, inclinée */
      if (i === 3) {
        aller(pLime, 'travail', false, 1.2, 40);
        if (arrive(pLime, 'travail')) { an.l = Math.min(1, (an.l || 0) + dt / 4.5); cham = CH * an.l; gLimA.rotation.x = -an.l * 2 * PI; gLimB.position.set(-LCHF / 2 + 1, RO + 2.4, 42 * Math.sin(an.l * 9 * 2 * PI)); gLimB.rotation.z = Math.atan(CH / LCHF); if (an.l >= 1) aller(pLime, 'repos', false, 1.2, 40); }
      } else { gLimA.rotation.x = 0; gLimB.position.set(0, 0, 0); gLimB.rotation.z = 0; }
      /* essai à sec : on emboîte à fond, on trace l'alignement et la profondeur, on retire */
      if (i === 4) {
        if (!an.s) { allerA(gD, 'sec', [0, YA, 0], false, 1.4, 0); if (arrive(gD, 'sec')) an.s = 1; }
        else if (!an.mq) {
          var u = cl((an.m2 = (an.m2 || 0) + dt) / 1.6);
          allerA(pMq, 'marque', [-PROF - 28 + u * 52, YA + RO * .37 + 3, RO * .93 + 3], false, .25, 0);
          if (u > .1) kAl = cl((u - .1) / .8); kMarqueP = kAl; if (u >= 1) { an.mq = 1; an.t3 = 0; }
        } else { an.t3 += dt; aller(pMq, 'repos', false, 1, 40); if (an.t3 > .6) aller(gD, 'repos', false, 1.4, 0); }
      }
      if (i === 5) { if (pvc()) badigeon('A', .6, dt, ['T', 'R']); }
      else cibleApp('A', dt);
      if (i === 6) badigeon('C', .6, dt, mauvais() ? ['T', 'T'] : ['T', 'R', 'T']); else cibleApp('C', dt);
      if (i === 7) {   // emboîter d'un coup, avec un quart de tour à la fin
        allerA(gD, 'place', [ecart(), YA, 0], false, 1.3, 0);
        var x0 = 118, p = cl(1 - (gD.position.x - ecart()) / (x0 - ecart()));
        gRot.rotation.x = -PI / 2 * (1 - lis((p - .55) / .45));
      }
      if (i === 8) { compte = Math.max(0, 30 - tau * 5); if (!mauvais()) kF = Math.min(.4, kF + dt / 15); }
      if (i === 9) {
        aller(pLin, 'travail', false, 1.2, 40);
        if (arrive(pLin, 'travail')) { an.w = Math.min(1, (an.w || 0) + dt / 3); kBour = 1 - .65 * an.w; gLinA.rotation.x = -an.w * 2.2 * PI; if (an.w >= 1) aller(pLin, 'repos', false, 1.2, 40); }
        gLin.position.set(gD.position.x - PROF - 9, RO + 9, 0);
      } else { gLinA.rotation.x = 0; gLin.position.set(0, 0, 0); }
      if (i === 10 && !mauvais()) kF = Math.min(1, kF + dt / 7);
    }
    function lis(u) { u = cl(u); return u * u * (3 - 2 * u); }
    var cTmp = new T.Color(), cA = new T.Color(), cB = new T.Color();
    function rendu(dt) {
      var c = COUL[methode], place = Math.abs(gD.position.x - ecart()) < 30;
      if (cham.toFixed(2) !== cleG) { cleG = cham.toFixed(2); var g = geoPeauT(cham); peauT.geometry.dispose(); peauT.geometry = g; if (peauT.userData.cap) peauT.userData.cap.geometry = g; }
      marqueC.visible = kMarqueC > .02 && !coupeFait; marqueP.visible = kMarqueP > .5; alT.visible = alR.visible = kAl > .5;
      lame.scale.x = Lr; texLame.repeat.x = Lr / LMAX; gBoit.position.x = Lr;
      /* revêtements : apprêt violet (PVC), colle humide et brillante */
      var mouille = Math.max(kGlueT, kPrim), cache = coupe && tEcl < .01;
      revT.visible = mouille > .02 && !cache; mRevT.opacity = .2 + .7 * Math.max(kPrim, pvc() ? 0 : kGlueT) * (pvc() || kGlueT > 0 ? 1 : 0);
      if (!pvc()) { mRevT.color.copy(col(0x2a2b2e)); mRevT.opacity = .85 * kGlueT; }
      revR.visible = Math.max(kGlueR, kPrim) > .02 && !cache && !place; mRevR.opacity = pvc() ? .85 * kPrim : .85 * kGlueR; if (!pvc()) mRevR.color.copy(col(0x2a2b2e));
      /* bourrelet de colle à l'entrée du raccord */
      bour.visible = kGlueT > .5 && place && tEcl < .01; bour.position.x = gD.position.x - PROF - 1.1; bour.scale.set(.4 + .6 * kBour, .4 + .6 * kBour, .4 + .6 * kBour);
      /* coupe : deux teintes qui deviennent une seule (fusion à froid) ; mauvais joint : zone sèche, sombre */
      var f = lis(kF);
      cPeauT.color.set(c.tuyau).lerp(cTmp.set(c.fondu), f); cPeauR.color.set(c.rac).lerp(cTmp.set(c.fondu), f);
      if (mauvais()) cColle.color.set('#141619'); else cColle.color.set(kGlueT > .5 ? c.colle : '#141619').lerp(cTmp.set(c.fondu), f);
      colle.visible = place;
      /* eau, bulles, fuite */
      var placeOK = arrive(gD, 'place') && tEcl < .01;
      kEau += ((eau && placeOK ? 1 : 0) - kEau) * Math.min(1, dt * 3);
      eauM.visible = kEau > .02; mEau.opacity = .5 * kEau;
      bulles.forEach(function (b) {
        b.visible = kEau > .3; if (!b.visible) return;
        var ph = (b.userData.ph + temps * .12) % 1, x = -LT + 8 + ph * (LT + 2 * BUT + PROF + LD - 16) - gD.position.x, r = RI - 9;
        b.position.set(x, -r * .9 + 3 * Math.sin(b.userData.ph * 40 + temps * 1.3), r * .4 * Math.cos(b.userData.ph * 23)); b.scale.set(2.2, .9, .9);
      });
      var fuit = kEau > .5 && mauvais();
      kFuite += ((fuit ? 1 : 0) - kFuite) * Math.min(1, dt * (fuit ? .5 : 4));
      var xf = gD.position.x - PROF + 2;
      gouttes.forEach(function (g) {
        g.visible = fuit; if (!fuit) return;
        var ph = (g.userData.ph + temps * .7) % 1; g.position.set(xf + 3 * Math.sin(g.userData.ph * 30), YA - RO - 3 - (YA - RO - 5) * ph * ph, 6 + 5 * Math.cos(g.userData.ph * 17)); g.scale.set(1, 1.25, 1);
      });
      flaque.visible = kFuite > .03; flaque.scale.setScalar(5 + 30 * kFuite); flaque.position.x = xf;
    }
    function majCoupe() {
      coupables.forEach(function (q) {
        var on = coupe && (!q.cond || q.cond()), pls = on ? PL : AUCUN, mt = q.m.material;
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
      if (demo) gestes(dt); else { Lr = Math.max(4, Lr - 600 * dt); gScie.position.set(0, 0, 0); gLimA.rotation.x = 0; gLimB.position.set(0, 0, 0); gLimB.rotation.z = 0; gLin.position.set(0, 0, 0); cibleApp('A', dt); cibleApp('C', dt); }
      animes.forEach(function (o) { eclOffset(o, tEcl); });
      majPoses(dt); rendu(dt); majCoupe();
    }
    function resultat() { if (kEau > .5) return mauvais() ? 'fuite' : 'etanche'; return msg; }
    var sim = {
      actif: function () { return demo; },
      set: function (on, i, instant) { demo = on; if (on) { etape = i; depart(i, instant); } else depart(-1, instant); },
      setEtape: function (i, instant) { etape = i; depart(i, instant); },
      setMethode: function (m) { methode = m; appliquerMethode(); etape = 0; depart(demo ? 0 : -1, true); },
      setQualite: function (q) { qual = q; depart(demo ? etape : -1, !demo); },
      setEau: function (v) { eau = v; },
      setCoupe: function (v) { coupe = v; },
      setEcl: function (t) { tEcl = t; },
      frame: frame,
      avancer: function (sec) { for (var k = 0; k < sec * 20; k++) frame(.05); },
      etat: function () { return { etape: etape, demo: demo, methode: methode, qual: qual, eau: eau, kEau: kEau, kF: kF, coupe: coupe, msg: resultat(), place: arrive(gD, 'place'), compte: compte }; }
    };

    /* ---------- État initial (joint terminé), ancres des étiquettes, cadres ---------- */
    appliquerMethode(); depart(-1, true); frame(0);
    E.root.updateMatrixWorld(true);
    var bx = new T.Box3();
    pRub.userData.porteur = gBoit; pMq.userData.porteur = gMq; pScie.userData.porteur = gScie; pLime.userData.porteur = gLimB; pLin.userData.porteur = gLin;
    E.pieces.forEach(function (g) {
      bx.setFromObject(g); var cc = bx.getCenter(V(0, 0, 0)), por = g.userData.porteur || g, a = new T.Object3D();
      a.position.copy(por.worldToLocal(cc)); por.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-350, 0, -260, 390, 240, 245]),
      mesurer: cad([-275, YA - 50, -50, 75, YA + 75, 50]),
      couper: cad([-70, YA - 70, -160, 90, YA + 150, 170]),
      chanfrein: cad([-45, YA + 10, -25, 25, YA + 72, 75]),
      sec: cad([-110, YA - 55, -55, 150, YA + 65, 65]),
      appret: cad([-90, YA - 60, -70, 160, YA + 170, 70]),
      emboiter: cad([-120, YA - 55, -55, 170, YA + 60, 60]),
      essuyer: cad([-95, YA - 60, -65, 40, YA + 75, 75]),
      joint: cad([-PROF - 10, YA + RI - 2, -1, 2 * BUT + 6, YA + FO + 5, 1]),
      eau: cad([-75, YA - RO - 4, -1, 60, YA + FO + 5, 1]),
      coupeRepos: cad([-PROF - 10, YA + RI - 2, -1, 2 * BUT + 6, YA + FO + 5, 1]),
      eclate: cad([-210, 0, -120, 320, 250, 120])
    };
    function anc(x, r) { return V(x * S, (YA + r) * S, 0); }
    function ec() { return gD.position.x; }
    var reperes = [
      { texte: function (s) { return s.kF > .6 ? 'Zone soudée : une seule pièce' : 'Peau du tuyau ramollie'; }, pos: function () { return anc(ec() - PROF * .45, RO - F / 2); }, vis: function (s) { return s.qual === 'bon'; }, prio: 4 },
      { texte: 'Peau du raccord', pos: function () { return anc(ec() - PROF * .7, FI + F / 2); }, vis: function (s) { return s.qual === 'bon' && s.kF <= .6; } },
      { texte: 'Zone sèche : rien ne colle', pos: function () { return anc(ec() - PROF * .45, RO + JEU / 2); }, vis: function (s) { return s.qual !== 'bon'; }, prio: 4 },
      { texte: 'Tuyau', pos: function () { return anc(ec() - PROF - 6, (RI + RO) / 2); } },
      { texte: 'Raccord', pos: function () { return anc(ec() - PROF * .25, (FI + F + FO) / 2); } },
      { texte: 'Bourrelet de colle', pos: function () { return anc(ec() - PROF - 1.2, RO + 2.4); }, prio: 2 },
      { texte: 'Butée', pos: function () { return anc(ec() + BUT, (RI + FI) / 2); } }
    ];
    var ancres = { fuite: function () { return anc(ec() - PROF + 2, -RO - 3); } };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, reperes: reperes, S: S, eclairage: { sol: -4.05, soleil: [24, 140, 80], cible: 8, ombre: 60 } };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
