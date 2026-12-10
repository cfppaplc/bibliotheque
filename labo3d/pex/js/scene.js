/* =====================================================================
   Ventilation3D.scene (Raccords PEX 3D) — la scène et sa simulation.
   Deux méthodes sur le même établi : SERTISSAGE (bague de cuivre, raccord
   cannelé en laiton) et EXPANSION (PEX-A, bague de PEX, outil d'expansion).
   Tout est en millimètres réels dans le groupe G (échelle 0,1). Le joint est
   couché : l'axe du tuyau est l'axe x, à la hauteur YA au-dessus de l'établi.
   Le bout du tuyau de gauche est à x = 0 ; le raccord (avec le tuyau de droite
   déjà raccordé) arrive par la droite. Les profils du tuyau et de la bague sont
   recalculés quand le joint change (sertissage, expansion, resserrement).
   Seule marque : Milwaukee sur l'outil d'expansion (autorisation de Jérémy).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .1, col = E.couleur;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    /* ---------- Cotes (mm, à valider : voir SOURCES.md) ---------- */
    var YA = 62;                               // hauteur de l'axe du tuyau au-dessus de l'établi
    var RO = 7.94, RI = 6.15, W = RO - RI;     // PEX 1/2 po : 15,9 mm ext., paroi 1,8 mm
    var BAG_RI = 8.15, BAG_E = 1.3, BAG_L = 8.6, SERRE = .1;   // bague de cuivre ; elle rétrécit de 10 % au sertissage
    var REXP = 8.5, BE_E = 2.8, BE_L = 16, LEVRE = 1.2;        // rayon intérieur expansé ; bague de PEX et sa butée
    var LT = 262, LCH = 58;                    // longueur du tuyau de gauche, chute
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
    var mAcierN = mp('fonte', { color: 0x2c2f34, roughness: .42, metalness: .7 });
    var mGrip = mp('noirMat', { color: 0x1d1e21, roughness: .8 });
    var mRougeM = mp('rouge', { color: 0x980b12, envMapIntensity: .3, roughness: .55, clearcoat: .1 });
    var mCuN = function () { var m = mp('cuivre', { color: 0x4b352b, roughness: .5, metalness: .85, envMapIntensity: .7 }); m.clippingPlanes = AUCUN; return m; };
    var mPexT = function (c) { var m = mp('plast', { color: c, roughness: .42, clearcoat: .25, transparent: true, opacity: .93 }); m.clipShadows = true; m.clippingPlanes = AUCUN; return m; };
    var mLaitonP = function () { var m = mp('laiton', { roughness: .3 }); m.clipShadows = true; m.clippingPlanes = AUCUN; return m; };
    var mBois = (function () {
      var t = toile(256, 256, function (g, w, h) {
        g.fillStyle = '#c9a36b'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < 90; i++) { var y = (i * 37.7) % h, a = .05 + .08 * ((i * 7) % 5) / 5; g.strokeStyle = 'rgba(96,62,28,' + a + ')'; g.lineWidth = 1 + (i % 3); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + 5 * Math.sin(i), 170, y - 6 * Math.cos(i * 1.7), w, y + 2); g.stroke(); }
      });
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 300, 1 / 300);
      return new T.MeshStandardMaterial({ map: t, roughness: .7 });
    })();

    /* ================= Établi et selles (supports du tuyau) ================= */
    var pEtabli = E.piece('etabli', G);
    var plateau = M(rbox(720, 40, 500, 7, 3), mBois, pEtabli, { pos: [10, -20, -20], aretes: false }); E.fond(plateau);
    var pSelle = E.piece('selle', G);
    var sSelle = poly(new T.Shape(), [[-26, 0], [26, 0], [26, 8], [15, 14], [RO * 1.9, YA + 3], [RO * .72, YA - RO * .7 + .2], [0, YA - RO * 1.42 + .2], [-RO * .72, YA - RO * .7 + .2], [-RO * 1.9, YA + 3], [-15, 14], [-26, 8]]);
    [-212, -92, 150, 262].forEach(function (x) { var g = extrB(sSelle, 16, 1.5); g.rotateY(PI / 2); M(g, 'noir', pSelle, { pos: [x, 0, 0], aretes: false }); });

    /* ================= Profils des raccords (u : distance axiale depuis l'épaulement, négatif dans le tuyau) ================= */
    function interp(P, u) { if (u < P[0][0] || u > P[P.length - 1][0]) return 0; for (var i = 1; i < P.length; i++) if (u <= P[i][0]) { var a = P[i - 1], b = P[i], d = b[0] - a[0]; return d < 1e-6 ? Math.max(a[1], b[1]) : a[1] + (b[1] - a[1]) * (u - a[0]) / d; } return 0; }
    var DEF = {
      s: { LI: 16, XR: 14, alesage: 4.9, corps: [[0, 8.3], [2.5, 8.3], [3.2, 7.2], [10.8, 7.2], [11.5, 8.3], [14, 8.3]],
           cann: [[-16, 5.15], [-15.6, 5.55], [-12.5, 6.35], [-12.49, 5.55], [-11.2, 5.55], [-8, 6.35], [-7.99, 5.55], [-6.7, 5.55], [-3.5, 6.35], [-3.49, 5.55], [0, 5.55]] },
      e: { LI: 17, XR: 16, alesage: 5.85, corps: [[0, 10.6], [3.5, 10.6], [4.3, 9], [11.7, 9], [12.5, 10.6], [16, 10.6]],
           cann: [[-17, 6.95], [-16, 7.45], [-12, 7.45], [-9.5, 8.02], [-9.49, 7.45], [-6, 7.45], [-3.5, 8.02], [-3.49, 7.45], [0, 7.45]] }
    };
    function geoRaccord(d) {   // manchon de laiton réellement creux : cannelures à gauche, corps, cannelures à droite, puis l'alésage
      var p = [], i;
      for (i = 0; i < d.cann.length; i++) p.push([d.cann[i][1], d.cann[i][0]]);
      for (i = 0; i < d.corps.length; i++) p.push([d.corps[i][1], d.corps[i][0]]);
      for (i = d.cann.length - 1; i >= 0; i--) p.push([d.cann[i][1], d.XR - d.cann[i][0]]);
      p.push([d.alesage, d.XR + d.LI]); p.push([d.alesage, -d.LI]);
      return revX(p, 40, { ferme: true, lisse: 20 });
    }

    /* ================= Profil du bout du tuyau et de la bague selon l'état du joint =================
       dd : distance depuis le bout du tuyau ; ecart : distance entre le bout du tuyau et l'épaulement du raccord
       (très grand = raccord absent) ; st : { k : sertissage 0..1, a0,a1 : zone de la bague, e : expansion 0..1, r : resserrement 0..1 }. */
    function fen(x, a, b, s) { return cl((x - a) / s + .5) * cl((b - x) / s + .5); }
    function lis(u) { u = cl(u); return u * u * (3 - 2 * u); }
    function rayons(m, dd, ecart, st, out) {
      var d = DEF[m], bb = interp(d.cann, -(dd + ecart)), ri, ro;
      if (m === 's') {
        var base = Math.max(RI, bb ? bb + .04 : 0), w = st.k > 0 ? fen(dd, st.a0, st.a1, .7) : 0, cible = Math.max(bb ? bb + .04 : 0, RI - .66);
        ri = base + (cible - base) * st.k * w;
        var libre = base + W; ro = libre + (Math.min(libre, BAG_RI * (1 - SERRE * st.k) - .03) - libre) * w;
        if (ro < ri + .5) ro = ri + .5;
      } else {
        var ex = st.e * (1 - lis((dd - 19) / 9)), r0 = RI + (REXP - RI) * ex, tg = Math.max(RI, bb ? bb + .04 : 0);
        ri = r0 + (tg - r0) * st.r; if (bb && ri < bb + .04) ri = bb + .04;
        ro = ri + W;
      }
      out[0] = ri; out[1] = ro; return out;
    }
    var DD = []; (function () { var x; for (x = 0; x < 19; x += .5) DD.push(x); for (x = 19; x <= 30.01; x += 1.375) DD.push(x); })();
    function geoBout(m, ecart, st, miroir, x0) {   // 30 mm de tuyau ; miroir : tuyau de droite (son bout est à x0, il part vers +x)
      var o = [0, 0], ext = [], int = [], i, x;
      for (i = 0; i < DD.length; i++) { rayons(m, DD[i], ecart, st, o); x = miroir ? x0 + DD[i] : -DD[i]; ext.push([o[1], x]); int.push([o[0], x]); }
      var p = miroir ? ext.concat(int.reverse()) : ext.reverse().concat(int);
      return revX(p, 36, { ferme: true, lisse: 50 });
    }
    function geoBagueE(ecart, st, miroir, x0) {   // bague de PEX : elle suit le tuyau (expansion puis resserrement) ; butée au bout
      var o = [0, 0], ext = [], int = [], i, x, sg = miroir ? 1 : -1, b0 = miroir ? x0 : 0;
      for (i = 0; DD[i] <= BE_L; i++) { rayons('e', DD[i], ecart, st, o); x = b0 + sg * DD[i]; ext.push([o[1] + .05 + BE_E, x]); int.push([o[1] + .05, x]); }
      rayons('e', 0, ecart, st, o);
      var xl = b0 - sg * LEVRE, rl = o[0] + .35, levre = [[ext[0][0], xl], [rl, xl], [rl, b0]];
      var p = miroir ? [[rl, b0], [rl, xl], [ext[0][0], xl]].concat(ext, int.reverse())
                     : ext.reverse().concat(levre, int);
      return revX(p, 36, { ferme: true, lisse: 50 });
    }
    function geoBagueS() { var h = BAG_L / 2, c = .5; return revX([[BAG_RI, -h], [BAG_RI + BAG_E - c, -h], [BAG_RI + BAG_E, -h + c], [BAG_RI + BAG_E, h - c], [BAG_RI + BAG_E - c, h], [BAG_RI, h]], 40, { ferme: true, lisse: 30 }); }

    /* ================= Les deux joints (un jeu de pièces par méthode ; un seul est visible) ================= */
    var BON_S = { k: 1, a0: 4.5, a1: 4.5 + BAG_L, e: 0, r: 0 }, FINI_E = { k: 0, a0: 0, a1: 0, e: 1, r: 1 };
    var coupables = [];   // { mat, mesh, cond } : coupés seulement quand la pièce est sur l'axe
    function coupable(mesh, cond) { coupables.push({ m: mesh, cond: cond || null, on: null }); return mesh; }
    function joint(m) {
      var d = DEF[m], J = { m: m, d: d }, estS = m === 's';
      var gM = new T.Group(); gM.position.set(0, YA, 0); G.add(gM); J.g = gM;
      var mT = mPexT(estS ? 0xb0241c : 0x2a5fb0), capT = estS ? 'pexR' : 'pexB';
      /* tuyau de gauche : partie fixe, bout qui se déforme, chute, marque */
      var pT = E.piece('tuyau', gM); J.pT = pT;
      coupable(M(revX([[RI, -LT], [RO, -LT], [RO, -29.5], [RI, -29.5]], 36, { ferme: true }), mT, pT, { plan: 'z', capType: capT, aretes: false }));
      J.bout = coupable(M(geoBout(m, 999, { k: 0, e: 0, r: 0 }), mT, pT, { plan: 'z', capType: capT, aretes: false }));
      J.chute = new T.Group(); pT.add(J.chute);
      poser(J.chute, { repos: { p: [0, 0, 0] }, tombe: { p: [8, -YA + RO, 26], r: [0, .5, 0] }, etabli: { p: [70, -YA + RO, 150], r: [0, .35, 0] } });
      M(revX([[RI, .3], [RO, .3], [RO, LCH], [RI, LCH]], 36, { ferme: true }), mPexT(estS ? 0xb0241c : 0x2a5fb0), J.chute, { aretes: false });
      J.marque = new T.Mesh(revX([[RO + .08, -.7], [RO + .08, .7]], 14, { th0: PI * .35, thL: PI * .75 }), new T.MeshBasicMaterial({ color: 0x111214, side: T.DoubleSide }));
      J.marque.raycast = function () {}; pT.add(J.marque);
      /* bague de gauche */
      var mB = estS ? mCuN() : mPexT(0xddd4b8); mB.clipShadows = true; if (!estS) { mB.opacity = 1; mB.transparent = false; }
      var pB = E.piece(estS ? 'bague' : 'bagueE', gM); J.pB = pB; J.mB = mB;
      poser(pB, { repos: { p: [40, -YA + (estS ? BAG_RI + BAG_E : RO + BE_E), 118], r: [0, estS ? 0 : .5, estS ? 0 : 0] }, tube: { p: [-46, 0, 0] }, place: { p: [0, 0, 0] } }, [[.1, .8, 0, 36, 0]]);
      J.bag = coupable(M(estS ? geoBagueS() : geoBagueE(999, { e: 0, r: 0 }), mB, pB, { plan: 'z', capType: estS ? 'cuN' : 'pexN', aretes: false }), function () { return pB.userData.pz.nom !== 'repos' && pB.userData.pz.u >= 1; });
      /* côté droit : raccord + tuyau déjà raccordé (ils glissent ensemble sur l'axe) */
      var gD = new T.Group(); gM.add(gD); J.gD = gD;
      poser(gD, { repos: { p: [96, 0, 0] }, place: { p: [0, 0, 0] } }, [[0, .6, 64, 0, 0]]);
      var pR = E.piece(estS ? 'raccord' : 'raccordE', gD); J.pR = pR; J.mR = mLaitonP();
      J.rac = coupable(M(geoRaccord(d), J.mR, pR, { plan: 'z', capType: 'laiton', aretes: false }));
      var xb = d.XR + (estS ? 0 : LEVRE), fin = estS ? BON_S : FINI_E, ec = estS ? 0 : LEVRE;
      var pT2 = E.piece('tuyau', gD); pT2.userData.sansNom = true; poser(pT2, { repos: { p: [0, 0, 0] } }, [[.3, 1, 74, 0, 0]]);
      coupable(M(geoBout(m, ec, fin, true, xb), mT, pT2, { plan: 'z', capType: capT, aretes: false }));
      coupable(M(revX([[RI, xb + 29.5], [RO, xb + 29.5], [RO, xb + 240], [RI, xb + 240]], 36, { ferme: true }), mT, pT2, { plan: 'z', capType: capT, aretes: false }));
      var pB2 = E.piece(estS ? 'bague' : 'bagueE', gD); pB2.userData.sansNom = true; poser(pB2, { repos: { p: [0, 0, 0] } }, [[.3, 1, 36, 36, 0]]);
      var mB2 = estS ? mCuN() : mPexT(0xddd4b8); mB2.clipShadows = true; if (!estS) { mB2.opacity = 1; mB2.transparent = false; }
      var b2 = coupable(M(estS ? geoBagueS() : geoBagueE(ec, fin, true, xb), mB2, pB2, { plan: 'z', capType: estS ? 'cuN' : 'pexN', aretes: false }));
      if (estS) { b2.position.x = xb + 4.5 + BAG_L / 2; b2.scale.set(1, 1 - SERRE, 1 - SERRE); }
      /* eau : colonne transparente, en retrait de 1 mm des parois, plus étroite dans le raccord */
      var re = RI - 1, ra = d.alesage - 1, x1 = -d.LI - 1, x2 = d.XR + d.LI + 1;
      J.mEau = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .06, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 });
      J.eau = new T.Mesh(revX([[0, -LT + 2], [re, -LT + 2], [re, x1 - 3], [ra, x1], [ra, x2], [re, x2 + 3], [re, xb + 238], [0, xb + 238]], 28, { lisse: 50 }), J.mEau);
      J.eau.raycast = function () {}; J.eau.renderOrder = -1; J.eau.visible = false; gD.add(J.eau);
      J.bulles = []; for (var i = 0; i < 7; i++) { var bu = new T.Mesh(new T.SphereGeometry(1, 10, 8), new T.MeshBasicMaterial({ color: 0xe8f6ff, transparent: true, opacity: .55, depthWrite: false })); bu.raycast = function () {}; bu.visible = false; bu.userData.ph = i / 7; gD.add(bu); J.bulles.push(bu); }
      return J;
    }
    var JS = joint('s'), JE = joint('e'), JJ = { s: JS, e: JE };
    /* fuite (mauvais joint) : gouttes qui tombent du bout du tuyau et flaque sur l'établi */
    var mGoutte = new T.MeshPhysicalMaterial({ color: col(0x58b8ea), roughness: .05, transparent: true, opacity: .75, depthWrite: false, clearcoat: 1 });
    var gouttes = []; for (var kg = 0; kg < 5; kg++) { var go = new T.Mesh(new T.SphereGeometry(1.5, 10, 8), mGoutte); go.raycast = function () {}; go.visible = false; go.userData.ph = kg / 5; G.add(go); gouttes.push(go); }
    var flaque = new T.Mesh(new T.CircleGeometry(1, 28), mGoutte); flaque.rotation.x = -PI / 2; flaque.position.set(2, .6, 4); flaque.raycast = function () {}; flaque.visible = false; G.add(flaque);

    /* ================= Pince à sertir (longues poignées, mâchoire 1/2 po) — sans marque =================
       Repère : centre de la mâchoire à l'origine, poignées vers +y, épaisseur selon z. */
    var pPince = E.piece('pince', G), RM = (BAG_RI + BAG_E) * (1 - SERRE) + .05 + 1.3;   // + le biseau de l'extrusion
    poser(pPince, { repos: { p: [118, 10, -150], r: [-PI / 2, 0, PI / 2] }, approche: { p: [-8.8, YA + 70, 50], r: [.62, PI / 2, 0] }, travail: { p: [-8.8, YA, 0], r: [.62, PI / 2, 0] } });
    var sMach = new T.Shape(); sMach.moveTo(.6, -26); sMach.lineTo(15, -26); sMach.quadraticCurveTo(31, -22, 32, -4); sMach.lineTo(32, 26); sMach.quadraticCurveTo(30, 46, 14, 48); sMach.lineTo(.6, 48); sMach.lineTo(.6, RM); sMach.absarc(0, 0, RM, PI / 2 - .07, -PI / 2 + .07, true); sMach.lineTo(.6, -26);
    var machs = [], poign = [];
    [1, -1].forEach(function (sg) {
      var gm = new T.Group(); gm.position.set(sg * 19, 37, 0); pPince.add(gm);
      var me = M(extrB(sMach, 11, 1.3), mAcierN, gm, { pos: [-sg * 19, -37, 0], aretes: false }); me.scale.x = sg; me.position.x = -sg * 19;
      machs.push({ g: gm, sg: sg });
      var gp = new T.Group(); gp.position.set(sg * 13, 60, 0); pPince.add(gp);
      var crb = new T.CatmullRomCurve3([V(0, -6, 0), V(sg * 4, 30, 0), V(sg * 12, 80, 0), V(sg * 14, 150, 0), V(sg * 14, 330, 0)]);
      M(new T.TubeGeometry(crb, 28, 6.6, 12, false), mAcierN, gp, { aretes: false });
      M(canneler(rev([[0, 0], [8, 0], [10, 3], [10.2, 60], [9.4, 128], [7.5, 136], [0, 136]], 24, { lisse: 60 }), 9, .05, 6, 126), mGrip, gp, { pos: [sg * 14, 200, 0], aretes: false });
      poign.push({ g: gp, sg: sg });
    });
    [-1, 1].forEach(function (sz) {   // flasques qui portent les quatre axes
      M(extrB(rrect(-29, 25, 29, 72, 10), 3, .6), mp('acier', { color: 0x8d949b, roughness: .4 }), pPince, { pos: [0, 0, sz * 7.4], aretes: false });
      [[19, 37], [-19, 37], [13, 60], [-13, 60]].forEach(function (a) { var ax = M(cyl(3.4, 1.6, 12), 'tige', pPince, { pos: [a[0], a[1], sz * 9.2], aretes: false }); ax.rotation.x = PI / 2; });
    });

    /* ================= Jauge passe / ne passe pas ================= */
    var pJauge = E.piece('jauge', G);
    poser(pJauge, { repos: { p: [200, 1.8, 112], r: [-PI / 2, 0, .3] }, approche: { p: [-8.8, YA + 46, 30], r: [.55, PI / 2, 0] }, passe: { p: [-8.8, YA, 0], r: [.55, PI / 2, 0] }, bloque: { p: [-5.5, YA + 13.5, 8.2], r: [.55, PI / 2, 0] } });
    var sJ = new T.Shape(), GO = 8.9 + .4, NOGO = 8.2 + .4;   // fentes de 17,8 et 16,4 mm une fois le biseau compté
    sJ.moveTo(-30, -12); sJ.lineTo(-GO, -12); sJ.lineTo(-GO, 0); sJ.absarc(0, 0, GO, PI, 0, true); sJ.lineTo(GO, -12); sJ.lineTo(30, -12); sJ.quadraticCurveTo(36, -12, 36, -6); sJ.lineTo(36, 46); sJ.quadraticCurveTo(36, 52, 30, 52);
    sJ.lineTo(NOGO, 52); sJ.lineTo(NOGO, 42); sJ.absarc(0, 42, NOGO, 0, PI, true); sJ.lineTo(-NOGO, 52); sJ.lineTo(-30, 52); sJ.quadraticCurveTo(-36, 52, -36, 46); sJ.lineTo(-36, -6); sJ.quadraticCurveTo(-36, -12, -30, -12);
    M(extrB(sJ, 3, .4), mp('inox', { roughness: .3 }), pJauge, { aretes: false });
    var texJ = toile(256, 128, function (g, w, h) { g.clearRect(0, 0, w, h); g.fillStyle = '#1b1e22'; g.textAlign = 'center'; g.font = '700 30px ' + POLICE; g.fillText('1/2 po', 60, 74); g.font = '700 22px ' + POLICE; g.fillText('PASSE', 196, 112); g.fillText('NE PASSE PAS', 170, 30); });
    decal(texJ, 60, 30, pJauge, [0, 20, 1.82]);

    /* ================= Coupe-tube à PEX (ciseau à cliquet) — sans marque =================
       Repère : le tuyau passe à l'origine (axe z local) ; berceau dessous, lame dessus, poignées vers +x. */
    var pCis = E.piece('ciseau', G);
    poser(pCis, { repos: { p: [-262, 8, 150], r: [-PI / 2, 0, 0] }, approche: { p: [0, YA + 6, 70], r: [.28, -PI / 2, 0] }, travail: { p: [0, YA, 0], r: [.28, -PI / 2, 0] } });
    var mCorps = mp('peint', { color: 0x3b4149, roughness: .55 }), PIV = [27, 3];
    var sA = new T.Shape(); sA.moveTo(-10.4, 0); sA.lineTo(-19, 1); sA.quadraticCurveTo(-25, -12, -14, -23); sA.quadraticCurveTo(6, -30, 26, -12); sA.lineTo(40, 6); sA.quadraticCurveTo(60, 15, 96, 18); sA.lineTo(196, 30); sA.quadraticCurveTo(206, 38, 198, 47); sA.lineTo(96, 36); sA.quadraticCurveTo(50, 32, 30, 22); sA.lineTo(13, 6); sA.lineTo(10.4, 0); sA.absarc(0, 0, 10.4, 0, PI, true);
    M(extrB(sA, 13, 2.2, 3), mCorps, pCis, { aretes: false });
    var gPb = new T.Group(); gPb.position.set(PIV[0], PIV[1], 0); pCis.add(gPb);   // poignée du bas (cliquet)
    var sB = new T.Shape(); sB.moveTo(-6, -4); sB.quadraticCurveTo(8, -14, 40, -20); sB.lineTo(168, -34); sB.quadraticCurveTo(180, -40, 172, -51); sB.lineTo(60, -40); sB.quadraticCurveTo(14, -34, -4, -18); sB.lineTo(-6, -4);
    M(extrB(sB, 13, 2.2, 3), mCorps, gPb, { aretes: false });
    M(extrB(rrect(70, -47, 160, -37, 4), 15, 1.5), mGrip, gPb, { aretes: false });
    M(extrB(rrect(100, 17, 190, 27, 4), 15, 1.5), mGrip, pCis, { aretes: false }).rotation.z = .11;
    var gLame = new T.Group(); gLame.position.set(PIV[0], PIV[1], 0); pCis.add(gLame);
    M(extrB(poly(new T.Shape(), [[-41, 27], [-7, 1], [4, -2], [5, 12], [-17, 34], [-30, 38]]), 2.2, .3), mp('inox', { roughness: .22 }), gLame, { aretes: false });
    var axC = M(cyl(4.2, 16, 14), 'tige', pCis, { pos: [PIV[0], PIV[1], 0], aretes: false }); axC.rotation.x = PI / 2;

    /* ================= Outil d'expansion à batterie (rouge et noir, logo autorisé) =================
       Repère : axe de la tête = axe x ; la tête entre dans le tuyau vers -x ; poignée vers -y. */
    var pExp = E.piece('expanseur', G);
    poser(pExp, { repos: { p: [30, 24, -62], r: [PI / 2, 0, 0] }, approche: { p: [72, YA, 0], r: [-1.38, 0, 0] }, travail: { p: [.4, YA, 0], r: [-1.38, 0, 0] } });
    var gOut = new T.Group(); pExp.add(gOut);
    var sO = new T.Shape(); sO.moveTo(30, 14); sO.lineTo(30, -14); sO.quadraticCurveTo(32, -19, 44, -19); sO.lineTo(92, -19); sO.quadraticCurveTo(96, -78, 100, -128); sO.lineTo(134, -128); sO.quadraticCurveTo(130, -78, 126, -19); sO.lineTo(146, -19); sO.quadraticCurveTo(160, -17, 161, -3); sO.lineTo(161, 8); sO.quadraticCurveTo(160, 22, 146, 23); sO.lineTo(44, 23); sO.quadraticCurveTo(32, 22, 30, 14);
    M(extrB(sO, 48, 7, 4), mRougeM, gOut, { aretes: false });
    var sGr = new T.Shape(); sGr.moveTo(91, -46); sGr.lineTo(129, -46); sGr.quadraticCurveTo(132, -88, 136, -126); sGr.lineTo(98, -126); sGr.quadraticCurveTo(94, -88, 91, -46);
    M(extrB(sGr, 51, 7, 3), mGrip, gOut, { aretes: false });                                   // surmoulage de la poignée
    M(extrB(rrect(80, -168, 156, -138, 7), 58, 6, 3), mGrip, gOut, { aretes: false });         // batterie
    M(extrB(rrect(92, -158, 144, -150, 3), 59.5, 1.5), mRougeM, gOut, { aretes: false });
    var gach = M(extrB(rrect(-5, -11, 5, 11, 4), 14, 2), mGrip, gOut, { pos: [88, -42, 0], aretes: false }); gach.rotation.z = .07;
    M(revX([[0, 4], [12.6, 4], [13.4, 6], [21, 20], [23, 26], [0, 26]], 32, { lisse: 40 }), mGrip, gOut, { aretes: false });   // nez
    M(revX([[0, 0], [11.5, 0], [12.6, 1.2], [12.6, 4.5], [0, 4.5]], 32, { lisse: 30 }), 'acier', gOut, { aretes: false });      // écrou de la tête
    decal(texLogo, 62, 27.7, gOut, [98, 2, 24.35]); decal(texLogo, 62, 27.7, gOut, [98, 2, -24.35], [0, PI, 0]);
    var pTete = E.piece('tete', pExp), gTete = new T.Group(); pTete.add(gTete); poser(pTete, { repos: { p: [0, 0, 0] } }, [[.2, 1, -46, 0, 0]]);
    var segs = [], mSeg = mp('acier', { roughness: .25, side: T.DoubleSide });
    for (var ks = 0; ks < 6; ks++) {
      var gs = new T.Group(); gTete.add(gs);
      M(revX([[1.3, -20], [3.3, -20], [5.9, -15.5], [5.9, -.8], [9.6, -.8], [9.6, 1.6], [1.3, 1.6]], 6, { ferme: true, lisse: 25, th0: ks * PI / 3 + .04, thL: PI / 3 - .08 }), mSeg, gs, { aretes: false });
      var am = ks * PI / 3 + PI / 6; segs.push({ g: gs, y: -Math.cos(am), z: Math.sin(am) });
    }

    /* ================= Ruban à mesurer (sans marque) et marqueur ================= */
    var LMAX = 426.67, L_MES = LT + 30;
    var pRub = E.piece('ruban', G);
    poser(pRub, { repos: { p: [-322, 4, -62], r: [0, .3, 0] }, mesure: { p: [-LT, RO + YA + .7, -5.5] } });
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
    poser(pMq, { repos: { p: [-20, 7.2, 188], r: [0, 0, PI / 2] }, marque: { p: [0, YA + RO * .78, RO * .66], r: [.75, 0, -.35] } });
    var gMq = new T.Group(); pMq.add(gMq);
    M(rev([[0, 0], [1.1, 0], [1.8, 5], [3.2, 7], [4.2, 16], [0, 16]], 16, { lisse: 30 }), mp('noirMat', { color: 0x202226 }), gMq, { aretes: false });    // pointe
    M(rev([[0, 16], [6.6, 16], [7, 18], [7, 118], [6.2, 122], [0, 122]], 20, { lisse: 40 }), mp('plast', { color: 0x2b2e33, roughness: .35 }), gMq, { aretes: false });
    M(rev([[7.05, 60], [7.05, 100]], 20), mp('plast', { color: 0xe9eaec, roughness: .5 }), gMq, { aretes: false });

    /* =====================================================================
       Simulation
       ===================================================================== */
    var methode = 's', qual = 'bon', demo = false, etape = 0, tau = 0, an = {}, temps = 0, coupe = false, tEcl = 0;
    var coupeFait = true, kMarque = 0, Lr = 4, kS = 0, eExp = 0, kR = 0, eau = false, kEau = 0, kFuite = 0, oP = 0, msg = '';
    var cleGeo = { s: '', e: '' }, ST = { k: 0, a0: 0, a1: 0, e: 0, r: 0 };
    var NB = { s: 10, e: 9 };
    function mauvais() { return qual === 'mauvais'; }
    function kMax() { return mauvais() ? .45 : 1; }
    function posBague(J, nom, instant, dur, lift) {
      var d = J.pB.userData.poses.place, s = J.m === 's', r = (s && mauvais()) ? .13 : 0, x = s ? (mauvais() ? -5.6 : -8.8) : 0;
      if (!d.r || d.r[2] !== r) { d.r = [0, 0, r]; if (J.pB.userData.pz.nom === 'place') J.pB.userData.pz.nom = '?'; }
      if (nom === 'place') allerA(J.pB, nom, [x, 0, 0], instant, dur, lift); else aller(J.pB, nom, instant, dur, lift);
    }
    function posRaccord(J, nom, instant, dur) {
      var x = J.m === 's' ? (mauvais() ? 5 : 0) : LEVRE + (mauvais() ? 9 : 0);
      if (nom === 'place') allerA(J.gD, nom, [x, 0, 0], instant, dur || 1.5, 0); else aller(J.gD, nom, instant, dur || 1.5, 0);
    }
    function xBague() { return methode === 's' ? (mauvais() ? -5.6 : -8.8) : -8; }
    var OUTILS = [pPince, pJauge, pCis, pExp, pRub, pMq];
    /* État de départ d'une étape. i = -1 : joint terminé (hors démonstration). */
    function depart(i, instant) {
      tau = 0; an = {}; msg = '';
      var J = JJ[methode], s = methode === 's', fini = i < 0;
      var iRac = s ? 4 : 5, iPlacer = s ? 5 : 3, iAct = s ? 6 : 4, iSerre = s ? 99 : 6;
      JS.g.visible = s; JE.g.visible = !s;
      coupeFait = fini || i > 2; aller(J.chute, coupeFait ? 'etabli' : 'repos', true); kMarque = i === 2 ? 1 : 0;
      posBague(J, (fini || i > iPlacer) ? 'place' : i > 3 ? 'tube' : 'repos', instant, 1.2, 30);
      posRaccord(J, (fini || i > iRac) ? 'place' : 'repos', instant);
      kS = (s && (fini || i > iAct)) ? kMax() : 0;
      eExp = (!s && (fini || i > iAct)) ? 1 : 0;
      kR = (!s && (fini || i > iSerre)) ? 1 : (!s && i === iSerre) ? .25 : 0;
      eau = !fini && i === NB[methode] - 1; if (fini) eau = false;
      oP = 0;
      OUTILS.forEach(function (o) { aller(o, 'repos', instant); });
    }
    function gestes(dt) {
      var i = etape, J = JJ[methode], s = methode === 's';
      Lr += ((i === 1 && arrive(pRub, 'mesure')) ? 1 : -2.6) * 230 * dt; Lr = Math.max(4, Math.min(L_MES, Lr));
      if (i === 1) {
        aller(pRub, 'mesure', false, 1.1, 40);
        if (Lr >= L_MES) { aller(pMq, 'marque', false, 1, 40); if (arrive(pMq, 'marque')) { an.m = (an.m || 0) + dt; kMarque = cl(an.m / .6); } }
      } else if (Lr <= 5) aller(pRub, 'repos');
      /* couper : le ciseau à cliquet avance la lame en trois coups de poignée */
      var aLame = 0, aPoi = 0;
      if (i === 2) {
        if (!an.fait) {
          aller(pCis, 'travail', false, 1.2, 0);
          if (arrive(pCis, 'travail')) { an.c = Math.min(3, (an.c || 0) + dt / .85); var n = Math.floor(an.c), f = an.c - n; aLame = .92 * (n + ease(Math.min(1, f * 1.5))) / 3; aPoi = .26 * Math.sin(PI * f); if (an.c >= 3) { an.fait = true; an.t2 = 0; coupeFait = true; kMarque = 0; } }
        } else { an.t2 += dt; aLame = .92 * (1 - cl((an.t2 - .3) / .5)); aller(J.chute, an.t2 < .9 ? 'tombe' : 'etabli', false, an.t2 < .9 ? .7 : 1, an.t2 < .9 ? 0 : 20); if (an.t2 > .9) aller(pCis, 'approche', false, 1, 0); }
      }
      gLame.rotation.z = aLame; gPb.rotation.z = aPoi;
      if (s) {
        if (i === 3) posBague(J, 'tube', false, 1.4, 40);
        if (i === 4) posRaccord(J, 'place', false, 1.6);
        if (i === 5) posBague(J, 'place', false, 1.3, 0);
        if (i === 6) {
          if (!an.serre) { oP += (1 - oP) * Math.min(1, dt * 6); allerA(pPince, 'travail', [xBague(), YA, 0], false, 1.3, 0); if (arrive(pPince, 'travail') && oP > .97) { an.h = (an.h || 0) + dt; if (an.h > .35) an.serre = 1; } }
          else { an.k = Math.min(1, (an.k || 0) + dt / .8); var e = ease(an.k); oP = 1 - e; kS = kMax() * e; }
        } else oP += (0 - oP) * Math.min(1, dt * 6);
        if (i === 7) { if (!an.j) { allerA(pJauge, 'approche', [xBague(), YA + 46, 30], false, 1.1, 30); if (arrive(pJauge, 'approche')) an.j = 1; } else { if (mauvais()) allerA(pJauge, 'bloque', [xBague(), YA + 13.5, 8.2], false, .7, 0); else aller(pJauge, 'passe', false, .9, 0); if (arrive(pJauge, mauvais() ? 'bloque' : 'passe')) msg = mauvais() ? 'bloque' : 'passe'; } }
      } else {
        if (i === 3) posBague(J, 'place', false, 1.5, 40);
        var ouv = 0;
        if (i === 4) {
          if (!an.fait) {
            aller(pExp, 'travail', false, 1.3, 0);
            if (arrive(pExp, 'travail')) { an.c = Math.min(5, (an.c || 0) + dt / 1.05); var n2 = Math.min(4, Math.floor(an.c)), f2 = an.c - n2, cible = Math.sqrt((n2 + 1) / 5);
              ouv = an.c >= 5 ? 0 : lis(f2 / .35) * (1 - lis((f2 - .6) / .3)); eExp = Math.max(eExp, cible * lis(f2 / .35)); an.rot = (n2 + lis((f2 - .7) / .3)) * PI / 6; an.ouvE = cible;
              if (an.c >= 5) { an.fait = true; eExp = 1; } }
          } else aller(pExp, 'approche', false, 1, 0);
        }
        gTete.rotation.x = an.rot || 0;
        var dr = ouv * (RI - 5.9 + (REXP - RI) * (an.ouvE || 0) + .05); segs.forEach(function (q) { q.g.position.set(0, q.y * dr, q.z * dr); });
        if (i === 5) { posRaccord(J, 'place', false, .9); if (arrive(J.gD, 'place')) kR = Math.min(.25, kR + dt / 12); }
        if (i === 6) kR = Math.min(1, kR + dt / 7);
      }
    }
    function majGeo() {
      var J = JJ[methode], s = methode === 's', xc = J.pB.position.x, ec = J.gD.position.x;
      var enPlace = J.pB.userData.pz.nom === 'place' || tEcl > 0;
      ST.k = s ? kS : 0; ST.a0 = -xBague() - BAG_L / 2; ST.a1 = ST.a0 + BAG_L; ST.e = eExp; ST.r = kR;
      if (tEcl > 0) ec = s ? (mauvais() ? 5 : 0) : LEVRE + (mauvais() ? 9 : 0);   // éclaté : les pièces gardent leur forme finale
      var cle = ec.toFixed(2) + '|' + ST.k.toFixed(3) + '|' + ST.e.toFixed(3) + '|' + ST.r.toFixed(3) + '|' + ST.a0;
      if (cle !== cleGeo[methode]) {
        cleGeo[methode] = cle;
        refaire(J.bout, geoBout(methode, ec, ST));
        if (!s) refaire(J.bag, geoBagueE(ec, ST));
      }
      if (s) { var sc = 1 - SERRE * kS; J.bag.scale.set(1, sc, sc); }
    }
    function majCoupe() {
      coupables.forEach(function (c) {
        var on = coupe && (!c.cond || c.cond()), pls = on ? PL : AUCUN, mt = c.m.material;
        if (mt.clippingPlanes !== pls) { mt.clippingPlanes = pls; mt.needsUpdate = true; }
        if (c.m.userData.cap) c.m.userData.cap.visible = on;
      });
    }
    function rendu(dt) {
      var J = JJ[methode], s = methode === 's';
      /* en coupe, les outils rangés derrière le joint sont cachés : ils masqueraient le bas de la vue */
      var cache = coupe && tEcl < .01; [pPince, pJauge, pExp].forEach(function (o) { var sien = (o === pExp) !== s; o.visible = sien && !(cache && o.userData.pz.nom === 'repos' && o.userData.pz.u >= 1); });
      J.marque.visible = kMarque > .02 && !coupeFait;
      lame.scale.x = Lr; texLame.repeat.x = Lr / LMAX; gBoit.position.x = Lr;
      machs.forEach(function (q) { q.g.rotation.z = q.sg * .2 * oP; }); poign.forEach(function (q) { q.g.rotation.z = -q.sg * .17 * oP; });
      /* eau */
      var fait = arrive(J.gD, 'place') && tEcl < .01 && (s ? kS > 0 : kR > .9);
      kEau += ((eau && fait ? 1 : 0) - kEau) * Math.min(1, dt * 3);
      J.eau.visible = kEau > .02; J.mEau.opacity = .55 * kEau;
      var Lt = LT + J.d.XR + 236, d = J.d;
      J.bulles.forEach(function (b) {
        b.visible = kEau > .3; if (!b.visible) return;
        var ph = (b.userData.ph + temps * .16) % 1, x = -LT + 6 + ph * Lt - J.gD.position.x, dans = x > -d.LI - 3 && x < d.XR + d.LI + 3, r = dans ? d.alesage - 2.4 : RI - 2.6;
        b.position.set(x, r * .7 * Math.sin(b.userData.ph * 40 + temps * 1.3), r * .5 * Math.cos(b.userData.ph * 23)); b.scale.set(1.9, .9, .9);
      });
      var fuit = kEau > .5 && mauvais();
      kFuite += ((fuit ? 1 : 0) - kFuite) * Math.min(1, dt * (fuit ? .5 : 4));
      var xf = s ? 2.5 : 5;
      gouttes.forEach(function (g) {
        g.visible = fuit; if (!fuit) return;
        var ph = (g.userData.ph + temps * .75) % 1; g.position.set(xf + 1.5 * Math.sin(g.userData.ph * 30), YA - RO - 1.5 - (YA - RO - 3) * ph * ph, 2.5 + 2 * Math.cos(g.userData.ph * 17)); g.scale.set(1, 1.25, 1);
      });
      flaque.visible = kFuite > .03; flaque.scale.setScalar(3 + 17 * kFuite); flaque.position.x = xf;
    }
    function eclOffset(o, tt) {
      var ch = o.userData.chemin, z = o.userData.pz.ecl.set(0, 0, 0); if (!ch) return;
      for (var i = 0; i < ch.length; i++) { var q = ch[i], u = ease((tt - q[0]) / (q[1] - q[0])); z.x += q[2] * u; z.y += q[3] * u; z.z += q[4] * u; }
    }
    function frame(dt) {
      temps += dt; tau += dt;
      if (demo) gestes(dt); else { Lr = Math.max(4, Lr - 600 * dt); oP = 0; gLame.rotation.z = gPb.rotation.z = 0; segs.forEach(function (q) { q.g.position.set(0, 0, 0); }); }
      animes.forEach(function (o) { eclOffset(o, tEcl); });
      majPoses(dt); majGeo(); rendu(dt); majCoupe();
    }
    function resultat() {   // ce que dit le joint en ce moment
      var s = methode === 's';
      if (kEau > .5) return mauvais() ? 'fuite' : 'etanche';
      return msg;
    }
    var sim = {
      actif: function () { return demo; },
      set: function (on, i, instant) { demo = on; if (on) { etape = i; depart(i, instant); } else depart(-1, instant); },
      setEtape: function (i, instant) { etape = i; depart(i, instant); },
      setMethode: function (m) { methode = m; cleGeo[m] = ''; etape = 0; depart(demo ? 0 : -1, true); },
      setQualite: function (q) { qual = q; cleGeo.s = cleGeo.e = ''; depart(demo ? etape : -1, !demo); },
      setEau: function (v) { eau = v; },
      setCoupe: function (v) { coupe = v; },
      setEcl: function (t) { tEcl = t; },
      frame: frame,
      avancer: function (sec) { for (var k = 0; k < sec * 20; k++) frame(.05); },
      nb: function () { return NB[methode]; },
      etat: function () { return { etape: etape, demo: demo, methode: methode, qual: qual, eau: eau, kEau: kEau, k: kS, e: eExp, r: kR, coupe: coupe, msg: resultat(), place: arrive(JJ[methode].gD, 'place') }; }
    };

    /* ---------- État initial (joint terminé), ancres des étiquettes, cadres ---------- */
    depart(-1, true); frame(0);
    E.root.updateMatrixWorld(true);
    var bx = new T.Box3();
    pRub.userData.porteur = gBoit; pMq.userData.porteur = gMq;
    E.pieces.forEach(function (g) {
      bx.setFromObject(g); var c = bx.getCenter(V(0, 0, 0)), por = g.userData.porteur || g, a = new T.Object3D();
      a.position.copy(por.worldToLocal(c)); por.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-340, 0, -250, 360, 150, 225]),
      mesurer: cad([-275, YA - 30, -30, 120, YA + 60, 30]),
      couper: cad([-95, YA - 55, -10, 95, YA + 55, 120]),
      bague: cad([-95, YA - 40, -25, 125, YA + 40, 25]),
      sertir: cad([-95, YA - 40, -30, 95, YA + 130, 80]),
      verifier: cad([-62, YA - 30, -25, 62, YA + 50, 35]),
      expanser: cad([-60, YA - 30, -30, 185, YA + 30, 185]),
      joint: cad([-30, YA - 14, -2, 38, YA + 14, 2]),
      eau: cad([-58, YA - 17, -2, 66, YA + 17, 2]),
      coupeRepos: cad([-45, YA - 22, -10, 55, YA + 22, 10]),
      eclate: cad([-150, YA - 40, -40, 260, YA + 80, 40])
    };
    function anc(x, r) { return V(x * S, (YA + r) * S, 0); }
    var ancres = { cann: function () { return anc(JJ[methode].gD.position.x - 8, methode === 's' ? 6 : 7.7); }, passage: function () { return anc(JJ[methode].gD.position.x + JJ[methode].d.XR / 2, 0); },
      bague: function () { return anc(xBague(), methode === 's' ? 8.4 : 10.2); }, fuite: function () { return anc(methode === 's' ? 2.5 : 5, -RO - 1); }, tuyau: function () { return anc(-24, -RI - .9); } };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, S: S };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
