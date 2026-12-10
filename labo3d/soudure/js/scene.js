/* =====================================================================
   Ventilation3D.scene (Soudure par capillarité 3D) — la scène et sa simulation.
   Tout est construit en millimètres réels dans le groupe G (échelle 0,1 :
   1 unité du moteur = 1 cm). SEULE exception voulue : le jeu entre le tuyau
   et le raccord (JEU) est grossi plus de vingt fois pour qu'on le voie.
   Tuyau de cuivre 3/4 po nominal (22,2 mm ext.), manchon à souder avec
   butée, chalumeau à flamme tourbillonnante sur bonbonne de 400 g.
   Outils de chantier ; seuls le ruban à mesurer et le coupe-tube portent
   une marque (Milwaukee, autorisation de Jérémy). Le reste est générique.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .1, col = E.couleur;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    /* ---------- Cotes (mm) ---------- */
    var RO = 11.11, RI = 9.97;            // tuyau 3/4 po type L : 22,2 mm ext., paroi 1,14 mm (à valider)
    var JEU = 2.8;                        // jeu dessiné (le vrai : environ 0,05 à 0,13 mm)
    var FI = RO + JEU, FO = FI + 1.3, PROF = 19;   // manchon : emboîture de 19 mm (à valider)
    var YB = 70, YC = 440, YT = 500, YL = YC - PROF;   // bas du tuyau, coupe, bout d'origine, lèvre du raccord
    var FUS = 230, TMAX = 320;            // fusion de la soudure (à valider), plafond de la simulation
    function ease(u) { u = Math.max(0, Math.min(1, u)); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
    function cl(x) { return Math.max(0, Math.min(1, x)); }

    /* ---------- Matières ---------- */
    function mp(type, props) {
      var m = E.matPropre(type), k;
      for (k in (props || {})) { if (k === 'color' || k === 'emissive') m[k] = col(props[k]); else m[k] = props[k]; }
      return m;
    }
    function M(geo, mat, par, o) { o = o || {}; if (typeof mat === 'string') return E.mesh(geo, mat, par, o); o.mat = mat; return E.mesh(geo, 'x', par, o); }
    var BR = E.bruit(1);
    var C_TERNI = col(0xa8643f), C_BRILLANT = col(0xe39064), C_NEUF = col(0xd0805a), C_OXY = col(0x6f4634), C_SALE = col(0x7a5236);
    var mBas = mp('cuivre', { roughness: .4 }), mBout = mp('cuivre', { roughness: .4 }), mChute = mp('cuivre', { roughness: .4 }), mRac = mp('cuivre', { roughness: .27 });
    mBas.color.copy(C_TERNI); mChute.color.copy(C_TERNI); mRac.emissive = col(0xff2a08); mRac.emissiveIntensity = 0; mBout.emissive = col(0xff2a08); mBout.emissiveIntensity = 0;
    var mSoud = mp('soudure'), mSoudFil = mp('soudure', { roughness: .17, color: 0xeef1f4, envMapIntensity: 1.4 });
    var C_PATE = col(0xcdb060), C_LIQ = col(0xc89a2c), C_BRULE = col(0x3a2a18);
    var mFlux = mp('mat', { roughness: .85, transparent: true, opacity: .96 }), mFlux2 = mp('mat', { roughness: .85, transparent: true, opacity: .96 });
    var mVide = mp('noirMat', { color: 0x15171a });
    var mRouge = mp('rouge', { color: 0x9e0b12, envMapIntensity: .3, roughness: .55, clearcoat: .1 }), mPare = mp('beton', { color: 0x565a5e });
    var mBleu = mp('rouge', { color: 0x1d58a8, roughness: .32 });
    var mEmeri = mp('mat', { color: 0x5d4a40, roughness: 1, bumpMap: BR, bumpScale: .04, side: T.DoubleSide });
    var mTissu = mp('mat', { color: 0xdfe3e8, roughness: 1, bumpMap: BR, bumpScale: .05 });
    var mPoil = mp('ressort', { roughness: .55, bumpMap: BR, bumpScale: .08 });
    var mCrayon = mp('mat', { color: 0xc23b22, roughness: .5 }), mBois = mp('mat', { color: 0xd9b382, roughness: .8 });
    var PL = [E.PLANS.z], AUCUN = [];
    [mBas, mBout, mRac, mSoud, mFlux, mVide].forEach(function (m) { m.clipShadows = true; });

    /* ---------- Outils de géométrie ---------- */
    /* Surface de révolution : profil [r, y] parcouru dans le sens antihoraire (paroi extérieure en montant). */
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

    /* ================= Plaque pare-flamme et étau ================= */
    var pPlaque = E.piece('plaque', G);
    E.fond(M(box(660, 8, 420), mPare, pPlaque, { pos: [30, -4, 10] }));
    var pEtau = E.piece('etau', G);
    M(rbox(136, 14, 100, 12, 3), 'peint', pEtau, { pos: [10, 7, 0], aretes: false });                              // semelle
    M(rev([[0, 13], [36, 13], [33, 20], [27, 30], [25, 42], [0, 42]], 28, { lisse: 60 }), 'peint', pEtau, { pos: [-8, 0, 0], aretes: false });   // pied tourné
    M(rbox(196, 26, 36, 7, 3), 'peint', pEtau, { pos: [36, 54, 0], aretes: false });                               // coulisse
    M(rbox(38, 62, 72, 10, 3.5), 'peint', pEtau, { pos: [-34.1, 95, 0], aretes: false });                          // mors fixe
    M(rbox(4, 22, 70, .9, .6), 'acier', pEtau, { pos: [-13.1, 113, 0], aretes: false });
    M(rbox(38, 62, 72, 10, 3.5), 'peint', pEtau, { pos: [34.1, 95, 0], aretes: false });                           // mors mobile
    M(rbox(4, 22, 70, .9, .6), 'acier', pEtau, { pos: [13.1, 113, 0], aretes: false });
    M(rbox(44, 10, 58, 4, 2), 'peint', pEtau, { pos: [-60, 121, 0], aretes: false });                              // petite enclume
    var vis = M(cyl(6, 80, 16), 'tige', pEtau, { pos: [104, 54, 0], aretes: false }); vis.rotation.z = PI / 2;
    var moy = M(rev([[0, -11], [9, -11], [12, -7], [12, 7], [9, 11], [0, 11]], 20, { lisse: 50 }), 'acier', pEtau, { pos: [146, 54, 0], aretes: false }); moy.rotation.z = PI / 2;
    var man = M(cyl(3.6, 120, 12), 'tige', pEtau, { pos: [146, 54, 0], aretes: false }); man.rotation.x = PI / 2;
    M(new T.SphereGeometry(6, 12, 8), 'tige', pEtau, { pos: [146, 54, 60], aretes: false }); M(new T.SphereGeometry(6, 12, 8), 'tige', pEtau, { pos: [146, 54, -60], aretes: false });

    /* ================= Tuyau (bas, bout nettoyé, chute, marque, bavure, flux) ================= */
    var pTuyau = E.piece('tuyau', G);
    poser(pTuyau, { repos: { p: [0, 0, 0] }, etabli: { p: [-285, RO, 150], r: [0, 0, -PI / 2] } });
    var tBas = M(tube(RI, RO, YB, YL - 24, 40), mBas, pTuyau, { plan: 'z', capType: 'cuivre', aretes: false });
    var tBout = M(tube(RI, RO, YL - 24, YC, 40), mBout, pTuyau, { plan: 'z', capType: 'cuivre', aretes: false });
    var gChute = new T.Group(); pTuyau.add(gChute);
    poser(gChute, { repos: { p: [0, 0, 0] }, leve: { p: [0, 34, 0] }, etabli: { p: [-340, RO, 118], r: [0, 0, -PI / 2] } });
    M(tube(RI, RO, YC, YT, 40), mChute, gChute, { aretes: false });
    var marque = new T.Mesh(rev([[RO + .06, YC - .7], [RO + .06, YC + .7]], 16, { th0: PI * .45, thL: PI * .6 }), new T.MeshBasicMaterial({ color: 0x22252a, side: T.DoubleSide }));
    marque.raycast = function () {}; pTuyau.add(marque);
    var bavure = M(rev([[RI - .9, YC - .5], [RI, YC - 2.2], [RI, YC]], 32, { ferme: true }), mBout, pTuyau, { aretes: false });
    var fluxT = M(tube(RO, RO + .35, YL - 3, YC, 40), mFlux, pTuyau, { plan: 'z', capType: 'flux', aretes: false });
    var film = M(tube(RO, RO + .16, YL - 8, YL, 40), mFlux, pTuyau, { plan: 'z', cap: false, aretes: false });

    /* ================= Raccord : manchon à souder avec butée ================= */
    var pRac = E.piece('raccord', G);
    poser(pRac, { repos: { p: [0, YL, 0] }, etabli: { p: [-70, 0, 62] }, presente: { p: [-62, YC - 30, 34] }, dessus: { p: [0, YC + 16, 0] } }, [[.1, .75, 0, 80, 0]]);
    var H2 = 2 * PROF + 2;
    var RAC_P = [[FI, 0], [FO, 0], [FO, PROF - .6], [FO - .55, PROF + .2], [FO - .55, PROF + 1.8], [FO, PROF + 2.6], [FO, H2], [FI, H2], [FI, PROF + 2], [RI + .35, PROF + 1.5], [RI + .35, PROF + .5], [FI, PROF]];
    var racGeo = rev(RAC_P, 48, { ferme: true });
    var rac = M(racGeo, mRac, pRac, { plan: 'z', capType: 'cuivre', aretes: false });
    var fluxR = M(tube(FI - .35, FI, 0, PROF, 40), mFlux2, pRac, { aretes: false });

    /* ================= Soudure dans le joint, flux dans le jeu (géométries qui bougent) ================= */
    var NTH = 64;
    function anneauDyn(K) {
      var pos = new Float32Array(K * (NTH + 1) * 2 * 3), idx = [], k, i;
      for (k = 0; k < K; k++) for (i = 0; i < NTH; i++) { var q = (k * (NTH + 1) + i) * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx);
      var P = []; for (k = 0; k < K; k++) P.push([0, 0]);
      return { geo: g, maj: function (fn) {
        for (i = 0; i <= NTH; i++) {
          var th = 2 * PI * i / NTH, c = Math.cos(th), s = Math.sin(th); fn(i === NTH ? 0 : th, P);
          for (k = 0; k < K; k++) { var a = P[k], b = P[(k + 1) % K], n = ((k * (NTH + 1) + i) * 2) * 3; pos[n] = a[0] * c; pos[n + 1] = a[1]; pos[n + 2] = a[0] * s; pos[n + 3] = b[0] * c; pos[n + 4] = b[1]; pos[n + 5] = b[0] * s; }
        }
        g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
      } };
    }
    var pAnn = E.piece('soudure', G);
    poser(pAnn, { repos: { p: [0, YL, 0] } }, [[.1, .75, 0, 30, 0]]);
    var aS = anneauDyn(6), aF = anneauDyn(4);
    var soud = M(aS.geo, mSoud, pAnn, { plan: 'z', capType: 'soudure', aretes: false });
    var goutte = M(new T.SphereGeometry(3.1, 14, 10), mSoud, pAnn, { pos: [-(FO + 1.2), -3, 0], aretes: false }); goutte.scale.set(1, 1.25, 1);
    var coulure = M(new T.SphereGeometry(1.7, 12, 8), mSoud, pAnn, { pos: [-(RO + 1), -13, 0], aretes: false }); coulure.scale.set(1, 5, 1);
    var perle = M(new T.SphereGeometry(2.3, 14, 10), mSoud, G, { pos: [-(RO + JEU * .7), YL - 2, 0], aretes: false }); perle.raycast = function () {}; perle.visible = false;   // goutte fondue au bout du fil
    /* Fin liseré sur les faces de coupe du tuyau et du raccord */
    var mLis = new T.LineBasicMaterial({ color: 0x35170a, transparent: true, opacity: .9 });
    function lisere(pts, par) { var o = []; [-1, 1].forEach(function (sg) { var l = new T.LineLoop(new T.BufferGeometry().setFromPoints(pts.map(function (p) { return V(sg * p[0], p[1], .04); })), mLis); l.raycast = function () {}; l.visible = false; par.add(l); o.push(l); }); return o; }
    var lisT = lisere([[RI, YB], [RO, YB], [RO, YC], [RI, YC]], pTuyau), lisR = lisere(RAC_P, pRac);
    var gJeu = new T.Group(); gJeu.position.set(0, YL, 0); G.add(gJeu);
    var fluxJ = M(aF.geo, mFlux, gJeu, { plan: 'z', capType: 'flux', aretes: false }); fluxJ.raycast = function () {};
    var videJ = M(aF.geo, mVide, gJeu, { plan: 'z', capType: 'vide', aretes: false }); videJ.raycast = function () {};
    var bourrelet = M(new T.TorusGeometry(RO + JEU / 2, JEU / 2 + .25, 8, 40), mFlux, gJeu, { pos: [0, -.7, 0], aretes: false }); bourrelet.rotation.x = PI / 2; bourrelet.raycast = function () {};
    function dAng(th) { var d = Math.abs(th - PI); return d / PI; }   // 0 du côté du fil (x négatif), 1 du côté de la flamme
    function hauteur(th, fill, sale) {   // → [profondeur remplie, congé]
      var d = dAng(th), p = cl(fill * 1.6 - .6 * d), e = p * p * (3 - 2 * p);
      if (!sale) return [PROF * e, cl(p * 4)];
      var w = cl((.5 - d) / .18);
      return [PROF * e * w * (.2 + .07 * Math.cos(5 * th)), cl(p * 4) * w * .8];
    }
    var cleS = '', EPS = .06;   // la soudure et le flux restent un cheveu devant les parois de cuivre (pas de scintillement en coupe)
    function majSoudure() {
      var sale = qual === 'sale', cle = fill.toFixed(3) + sale; if (cle === cleS) return; cleS = cle;
      aS.maj(function (th, P) {
        var h = hauteur(th, fill, sale), a = h[1];
        var bx = FI + 1.2 * a;   // congé arrondi (creux) à l'entrée du joint : du tuyau jusque sur la lèvre du raccord
        P[0][0] = RO; P[0][1] = -4.2 * a; P[1][0] = RO + .42 * (bx - RO); P[1][1] = -1.25 * a; P[2][0] = bx; P[2][1] = 0; P[3][0] = FI - EPS; P[3][1] = 0; P[4][0] = FI - EPS; P[4][1] = h[0]; P[5][0] = RO + EPS; P[5][1] = h[0];
      });
      aF.maj(function (th, P) {
        var h = hauteur(th, fill, sale)[0];
        P[0][0] = RO + EPS; P[0][1] = h; P[1][0] = FI - EPS; P[1][1] = h; P[2][0] = FI - EPS; P[2][1] = PROF - EPS; P[3][0] = RO + EPS; P[3][1] = PROF - EPS;
      });
      E.majContenu();
    }

    /* ================= Chalumeau : bonbonne, poignée (détendeur), tube coudé, buse ================= */
    var gCh = new T.Group(); G.add(gCh);
    var DN = V(-.883, .469, 0), ROT_T = 18 * PI / 180;
    poser(gCh, { repos: { p: [285, 0, -105], r: [0, 2.5, 0] }, travail: { p: [251.5, 41, 0], r: [0, 0, ROT_T] }, retrait: { p: [330, 50, 0], r: [0, 0, 11 * PI / 180] } }, [[0, .45, -95, 0, 45]]);
    var pBon = E.piece('bonbonne', gCh); poser(pBon, { repos: { p: [0, 0, 0] } });
    M(rev([[0, 0], [29, 0], [35, 2], [36.5, 7], [36.5, 205], [34, 220], [26, 233], [15, 240], [14, 241], [14, 246], [0, 246]], 40, { lisse: 50 }), mBleu, pBon, { aretes: false });
    M(cyl(12.6, 16, 20), 'acier', pBon, { pos: [0, 254, 0], aretes: false });
    var texBon = toile(640, 384, function (g, w, h) {
      g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, w, h); g.fillStyle = '#17438a'; g.fillRect(0, 0, w, 16); g.fillRect(0, h - 16, w, 16);
      g.fillStyle = '#10233f'; g.textAlign = 'center'; g.font = '700 104px ' + POLICE; g.fillText('PROPANE', w / 2 + 50, 150);
      g.font = '500 44px ' + POLICE; g.fillText('400 g (14,1 oz)', w / 2 + 50, 216);
      g.font = '400 27px ' + POLICE; g.fillText('Gaz inflammable sous pression', w / 2 + 50, 276); g.fillText('Bonbonne non rechargeable', w / 2 + 50, 314);
      g.save(); g.translate(62, 150); g.rotate(PI / 4); g.fillStyle = '#d3222a'; g.fillRect(-40, -40, 80, 80); g.restore();
      g.fillStyle = '#fff'; g.beginPath(); g.moveTo(62, 116); g.bezierCurveTo(88, 150, 84, 178, 62, 184); g.bezierCurveTo(40, 178, 40, 152, 54, 140); g.bezierCurveTo(56, 150, 62, 150, 62, 116); g.fill();
    });
    var etq = new T.Mesh(new T.CylinderGeometry(36.75, 36.75, 100, 32, 1, true, -1.45, 2.9), new T.MeshStandardMaterial({ map: texBon, roughness: .6 }));
    etq.position.y = 112; etq.raycast = function () {}; pBon.add(etq);

    var pPoi = E.piece('poignee', gCh); poser(pPoi, { repos: { p: [0, 0, 0] } }, [[.15, .8, 0, 58, 0]]);
    M(cyl(17, 15, 8), 'laiton', pPoi, { pos: [0, 266, 0] });
    M(cyl(14.5, 26, 24), 'usine', pPoi, { pos: [0, 286, 0], aretes: false });
    var sPoi = new T.Shape(); [[-17, 297], [19, 297], [25, 320], [23, 352], [9, 363], [-13, 363], [-22, 344], [-21, 312]].forEach(function (p, i) { if (i) sPoi.lineTo(p[0], p[1]); else sPoi.moveTo(p[0], p[1]); });
    M(extr(sPoi, 26, 2.5), 'noir', pPoi, { aretes: false });
    var gach = M(box(8, 30, 15), 'usine', pPoi, { pos: [-25.5, 326, 0] }); gach.rotation.z = -.1;
    var mol = M(cyl(11, 13, 14), 'noir', pPoi, { pos: [33, 337, 0] }); mol.rotation.z = PI / 2;
    M(box(1.2, 5, 2.4), 'blanc', pPoi, { pos: [40, 345, 0], aretes: false });
    M(cyl(3.2, 5, 12), 'rouge', pPoi, { pos: [0, 352, 15.8], aretes: false }).rotation.x = PI / 2;   // verrou de la gâchette

    var pTub = E.piece('tubech', gCh); poser(pTub, { repos: { p: [0, 0, 0] } }, [[.15, .9, 0, 118, 0]]);
    var crb = new T.QuadraticBezierCurve3(V(-4, 360, 0), V(-4, 392, 0), V(-38, 410, 0));
    M(new T.TubeGeometry(crb, 16, 5.2, 12, false), 'inox', pTub, { aretes: false });
    M(cyl(8, 9, 6), 'laiton', pTub, { pos: [-4, 366, 0] });

    var pBuse = E.piece('buse', gCh); poser(pBuse, { repos: { p: [0, 0, 0] } }, [[.15, .9, 0, 118, 0], [.55, 1, DN.x * 62, DN.y * 62, 0]]);
    var gB = new T.Group(); gB.position.set(-38, 410, 0); gB.rotation.z = Math.atan2(DN.y, DN.x) - PI / 2; pBuse.add(gB);
    M(tube(4.6, 8.6, -4, 8, 24), 'laiton', gB, { aretes: false });
    M(tube(6.6, 8, 8, 44, 24), 'inox', gB, { aretes: false });
    M(cyl(6.6, 1, 16), 'noirMat', gB, { pos: [0, 30, 0], aretes: false });   // croisillon qui fait tourbillonner (fond sombre)
    for (var kb = 0; kb < 6; kb++) { var tr = M(cyl(1.4, 1, 8), 'noirMat', gB, { pos: [8.5 * Math.cos(kb * PI / 3), 3, 8.5 * Math.sin(kb * PI / 3)], aretes: false }); tr.rotation.z = PI / 2; tr.rotation.y = -kb * PI / 3; }
    /* Flamme : cône intérieur bleu vif, panache pâle. Additive, sans ombre, non sélectionnable. */
    var gFl = new T.Group(); gFl.position.y = 44; gB.add(gFl);
    function fMat(c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide, toneMapped: false }); }
    var mF1 = fMat(0xd4ecff, .95), mF2 = fMat(0x2f86ff, .6), mF3 = fMat(0x4f86f0, .2);
    var fl1 = new T.Mesh(rev([[3.2, 0], [2.6, 8], [0, 17]], 16), mF1), fl2 = new T.Mesh(rev([[6, 0], [5.6, 10], [3.2, 24], [0, 34]], 16), mF2), fl3 = new T.Mesh(rev([[6.4, 0], [9.5, 16], [10, 34], [7, 56], [0, 76]], 20), mF3);
    [fl1, fl2, fl3].forEach(function (f) { f.raycast = function () {}; gFl.add(f); });

    /* ================= Soudure : bobine de 1 lb et bout déroulé ================= */
    var pBob = E.piece('bobine', G); pBob.position.set(-232, 0, 40);
    M(rev([[9, 0], [33, 0], [33, 3], [13, 3], [13, 31], [33, 31], [33, 34], [9, 34]], 36, { ferme: true }), 'noir', pBob, { aretes: false });
    var texFil = toile(8, 64, function (g) { for (var y = 0; y < 64; y++) { var v = 205 + 50 * Math.abs(Math.sin(y * PI / 4)); g.fillStyle = 'rgb(' + (v | 0) + ',' + (v | 0) + ',' + ((v + 4) | 0) + ')'; g.fillRect(0, y, 8, 1); } });
    texFil.wrapT = T.RepeatWrapping; texFil.repeat.set(1, 2);
    var cylFil = new T.Mesh(new T.CylinderGeometry(28, 28, 28, 36, 1, true), new T.MeshStandardMaterial({ map: texFil, roughness: .2, metalness: 1, envMapIntensity: 1.4 })); cylFil.position.y = 17; cylFil.castShadow = true; pBob.add(cylFil);
    var texBob = toile(384, 384, function (g, w) {
      g.fillStyle = '#f2f3f4'; g.beginPath(); g.arc(w / 2, w / 2, w / 2, 0, 7); g.fill(); g.fillStyle = '#1b2d45'; g.textAlign = 'center';
      g.font = '700 40px ' + POLICE; g.fillText('SOUDURE', w / 2, 92); g.fillText('SANS PLOMB', w / 2, 134);
      g.font = '500 30px ' + POLICE; g.fillText('95/5 · 454 g (1 lb)', w / 2, 300); g.font = '400 24px ' + POLICE; g.fillText('Eau potable', w / 2, 336);
    });
    decal(texBob, 62, 62, pBob, [0, 34.15, 0], [-PI / 2, 0, 0]);
    M(cyl(9, .6, 20), 'noirMat', pBob, { pos: [0, 34.3, 0], aretes: false });
    var NF = V(-.8, -.6, 0), WC = V(-(RO + .7), YL - .4, 0);   // direction du fil (en s'éloignant du joint), point de contact
    var planFil = new T.Plane(NF.clone(), -NF.dot(WC) * S);
    mSoudFil.clippingPlanes = [planFil];
    var pFil = E.piece('fil', G);
    poser(pFil, { repos: { p: [-150, 3, 92], r: [0, 0, -Math.atan2(.6, .8)] }, pret: { p: [WC.x, WC.y, WC.z] } });
    var gFil = new T.Group(); pFil.add(gFil);
    var ptsFil = [[0, 0], [45, 0], [90, 0], [118, 12], [136, 40], [134, 74]].map(function (p) { return NF.clone().multiplyScalar(p[0]).add(V(0, 0, p[1])); });
    M(new T.TubeGeometry(new T.CatmullRomCurve3(ptsFil), 40, 1.6, 8, false), mSoudFil, gFil, { aretes: false });

    /* ================= Flux : pot, couvercle, pinceau à manche de métal ================= */
    var pPot = E.piece('flux', G); pPot.position.set(-150, 0, 22);
    M(rev([[0, 0], [25, 0], [26, 1.5], [26, 32], [24.6, 32], [24.6, 3], [0, 3]], 32, { lisse: 20 }), 'blanc', pPot, { aretes: false });
    var mPate = mp('mat', { color: 0xd9bf6c, roughness: .7 });
    M(cyl(24.6, 1, 28), mPate, pPot, { pos: [0, 25, 0], aretes: false });
    var texPot = toile(512, 96, function (g, w, h) {
      g.fillStyle = '#f6f6f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#a61d24'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10);
      g.fillStyle = '#1d232c'; g.textAlign = 'center';
      for (var i = 0; i < 2; i++) { g.font = '700 46px ' + POLICE; g.fillText('FLUX', 128 + i * 256, 52); g.font = '400 19px ' + POLICE; g.fillText('pâte à souder · cuivre', 128 + i * 256, 76); }
    });
    var etqPot = new T.Mesh(new T.CylinderGeometry(26.15, 26.15, 24, 32, 1, true), new T.MeshStandardMaterial({ map: texPot, roughness: .6 })); etqPot.position.y = 16; etqPot.raycast = function () {}; pPot.add(etqPot);
    var gCouv = new T.Group(); pPot.add(gCouv); poser(gCouv, { repos: { p: [0, 30, 0] }, ouvert: { p: [50, 0, 30] } });
    M(cyl(27.6, 8, 32), 'noir', gCouv, { pos: [0, 4, 0] });
    var pPin = E.piece('pinceau', G);
    poser(pPin, { repos: { p: [-118, 3, 96], r: [0, .25, 0] }, tuyau: { p: [0, YC - 9, 0] }, raccord: { p: [-62, YC - 23, 34] } });
    var gPinA = new T.Group(), gPinB = new T.Group(); pPin.add(gPinA); gPinA.add(gPinB);
    /* Pinceau à flux (« acid brush ») : tube de fer-blanc mince, bout écrasé qui pince une touffe de poils noirs fins en éventail. */
    var mFerBlanc = mp('inox', { roughness: .16, color: 0xe9ecef });
    var manche = M(cyl(2.4, 118, 12), mFerBlanc, gPinB, { pos: [91, 0, 0], aretes: false }); manche.rotation.z = PI / 2;
    var gVir = new T.CylinderGeometry(2.4, 2.4, 22, 14, 8, true); gVir.rotateZ(-PI / 2); gVir.translate(21, 0, 0);   // x de 10 (écrasé) à 32 (rond)
    (function () { var q = gVir.attributes.position; for (var i = 0; i < q.count; i++) { var u = cl((q.getX(i) - 10) / 22), e = u * u * (3 - 2 * u); q.setY(i, q.getY(i) * (.36 + .64 * e)); q.setZ(i, q.getZ(i) * (1.95 - .95 * e)); } gVir.computeVertexNormals(); })();
    var vir = M(gVir, mFerBlanc, gPinB, { aretes: false }); vir.material.side = T.DoubleSide;
    M(box(.5, 1.9, 9.2), mFerBlanc, gPinB, { pos: [15, 0, 0], aretes: false });                                     // pli de sertissage
    var gPoil = (function () {   // 90 brins fins légèrement divergents, fusionnés dans une seule géométrie
      var pos = [], idxp = [], n = 0, rnd = function (k) { var v = Math.sin(k * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
      for (var k = 0; k < 130; k++) {
        var a = rnd(k) * 2 - 1, b2 = rnd(k + 200) * 2 - 1, lg = 11.5 + 2.4 * rnd(k + 400), ev = 1.3 + .2 * rnd(k + 600);
        var z0 = a * 4.1, y0 = b2 * .65, z1 = a * 4.1 * ev + (rnd(k + 800) - .5) * 1.2, y1 = b2 * 1.9 + (rnd(k + 900) - .5) * .8, x0 = 12.5, x1 = 12.5 - lg, r0 = .24, r1 = .1;
        for (var j = 0; j < 3; j++) { var t = j * 2.094; pos.push(x0, y0 + r0 * Math.cos(t), z0 + r0 * Math.sin(t), x1, y1 + r1 * Math.cos(t), z1 + r1 * Math.sin(t)); }
        for (j = 0; j < 3; j++) { var q0 = n + j * 2, q1 = n + ((j + 1) % 3) * 2; idxp.push(q0, q0 + 1, q1, q0 + 1, q1 + 1, q1); }
        n += 6;
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idxp); g.computeVertexNormals(); return g;
    })();
    var mPoilN = mp('noirMat', { color: 0x1b1c1f, roughness: .55, side: T.DoubleSide });
    M(gPoil, mPoilN, gPinB, { aretes: false });
    var coeur = M(new T.SphereGeometry(1, 10, 8), mPoilN, gPinB, { pos: [8, 0, 0], aretes: false }); coeur.scale.set(5.5, .75, 4.3);   // cœur de la touffe (pas de jour à travers)
    var goutF = M(new T.SphereGeometry(1, 12, 8), mPate, gPinB, { pos: [2.2, 0, 0], aretes: false }); goutF.scale.set(2.6, 1.5, 5.2);

    /* ================= Toile d'émeri (rouleau + bande au travail) ================= */
    var pEm = E.piece('emeri', G); pEm.position.set(-128, 0, -138);
    M(tube(13, 27, 0, 38, 36), mEmeri, pEm, { aretes: false });
    M(box(74, 38, .9), mEmeri, pEm, { pos: [37, 19, 26.6], aretes: false });
    var pBande = E.piece('emeri', G); poser(pBande, { repos: { p: [0, YC - 21, 0] } });
    var gBande = new T.Group(); pBande.add(gBande);
    var bd = new T.Mesh(new T.CylinderGeometry(RO + .5, RO + .5, 38, 24, 1, true, PI / 2, PI), mEmeri); bd.castShadow = true; gBande.add(bd);
    [-1, 1].forEach(function (sg) { var q = new T.Mesh(new T.PlaneGeometry(58, 38), mEmeri); q.rotation.y = PI / 2; q.position.set(sg * (RO + .5), 0, 29); q.castShadow = true; gBande.add(q); });

    /* ================= Brosse à raccord 4 en 1 ================= */
    var pBro = E.piece('brosse', G);
    poser(pBro, { repos: { p: [-104, 23.5, -66], r: [0, .3, PI / 2] }, travail: { p: [-62, YC - 30 + 17 - 44, 34] } });
    var gBro = new T.Group(); pBro.add(gBro);
    M(rbox(46, 44, 44, 11, 4.5), 'noir', gBro, { aretes: false });
    [-10, 0, 10].forEach(function (y) { M(rbox(47.2, 3.4, 45.2, 1.6, 1.3), 'noirMat', gBro, { pos: [0, y, 0], aretes: false }); });   // bandes de prise
    function brosseFil(r, y0, y1) { return canneler(rev([[0, y0], [r * .86, y0], [r, y0 + 2.5], [r, y1 - 2.5], [r * .86, y1], [0, y1]], 36, { lisse: 50 }), 18, .1, y0, y1); }
    M(cyl(2.6, 6, 8), 'acier', gBro, { pos: [0, 24, 0], aretes: false }); M(brosseFil(10.7, 24, 44), mPoil, gBro, { aretes: false });   // 3/4 po, intérieur de raccord
    M(cyl(2.2, 6, 8), 'acier', gBro, { pos: [0, -24, 0], aretes: false }); M(brosseFil(7.4, -42, -24), mPoil, gBro, { aretes: false }); // 1/2 po
    [[1, 12.2], [-1, 8.6]].forEach(function (d) {   // trous à brosse pour le bout des tuyaux 3/4 et 1/2 po
      var t1 = M(cyl(d[1], 1, 24), 'noirMat', gBro, { pos: [d[0] * 22.8, 0, 0], aretes: false }); t1.rotation.z = PI / 2;
      var t2 = M(new T.TorusGeometry(d[1], 1.1, 6, 24), mPoil, gBro, { pos: [d[0] * 23.1, 0, 0], aretes: false }); t2.rotation.y = PI / 2;
    });


    /* ================= Coupe-tube à molette (d'après la photo du vrai outil : corps rouge en crochet, galets chromés,
       molette noire sur coulisseau, panneau au logo blanc, grosse poignée noire cannelée) + coupe-tube compact =================
       Repère : le tuyau passe à l'origine (axe y) ; la poignée est vers +x ; le crochet enveloppe le tuyau du côté -x. */
    var pCt = E.piece('coupetube', G);
    poser(pCt, { repos: { p: [70, 10.6, -150], r: [0, .2, 0] }, travail: { p: [0, YC, 0] }, recul: { p: [98, YC - 84, 30], r: [1.05, .15, 0] } });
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
    var dPan = decal(texPan, 42, 31.5, gCt, [55, 10.08, .5], [-PI / 2, 0, 0]); dPan.material = new T.MeshBasicMaterial({ map: texPan, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    /* Coupe-tube compact pour endroits serrés (sans marque) : corps rond moleté, fente pour le tuyau, petit bouton. */
    var pMini = E.piece('minicoupe', G); pMini.position.set(236, 0, -22); pMini.rotation.y = -.9;
    var sM = new T.Shape(), a0 = Math.asin(11.8 / 23), km;
    for (km = 0; km <= 96; km++) { var am = a0 + (2 * PI - 2 * a0) * km / 96, rm = 23 + .55 * Math.cos(34 * am); if (km) sM.lineTo(rm * Math.cos(am), rm * Math.sin(am)); else sM.moveTo(rm * Math.cos(am), rm * Math.sin(am)); }
    sM.lineTo(0, -11.8); sM.absarc(0, 0, 11.8, -PI / 2, PI / 2, true); sM.lineTo(23 * Math.cos(a0), 23 * Math.sin(a0));
    var gMini = new T.ExtrudeGeometry(sM, { depth: 12, bevelEnabled: true, bevelSize: 1.4, bevelThickness: 1.6, bevelSegments: 2, curveSegments: 10 }); gMini.translate(0, 0, -6); aPlat(gMini);
    M(gMini, mp('usine', { roughness: .22 }), pMini, { pos: [0, 7.8, 0], aretes: false });
    var gBm = canneler(rev([[0, 0], [8, 0], [9.6, 2], [9.6, 10], [8, 12], [0, 12]], 24, { lisse: 50 }), 10, .1, 1, 11); gBm.rotateZ(PI / 2);
    M(gBm, 'noir', pMini, { pos: [-22.5, 7.8, 0], aretes: false });
    M(rev([[0, -.7], [5.4, -.7], [6, 0], [5.4, .7], [0, .7]], 24, { lisse: 20 }), 'inox', pMini, { pos: [-12.6, 7.8, 0], aretes: false });
    [-1, 1].forEach(function (sg) { M(cyl(3, 8, 12), 'chrome', pMini, { pos: [6, 7.8, sg * 12.6], aretes: false }); });


    /* ================= Alésoir conique (intérieur-extérieur) ================= */
    var pAl = E.piece('alesoir', G);
    poser(pAl, { repos: { p: [202, 41, 62], r: [PI, 0, 0] }, travail: { p: [0, YC, 0] } });
    var gAl = new T.Group(); pAl.add(gAl);
    M(cyl(3, 30, 12, 19), mp('acier', { flatShading: true, roughness: .28 }), gAl, { pos: [0, 1.93, 0], angle: 10 });
    M(canneler(rev([[0, 16.5], [18.5, 16.5], [21.5, 19.5], [21.5, 37.5], [19, 41], [0, 41]], 42, { lisse: 50 }), 14, .07, 19, 38), 'noir', gAl, { aretes: false });
    M(rev([[0, 41], [14, 41], [4, 33]], 20), mp('acier', { roughness: .3, side: T.DoubleSide }), gAl, { aretes: false });   // cône creux pour ébavurer l'extérieur

    /* ================= Ruban à mesurer 8 m / 26 pi (rouge et noir, logo autorisé) et crayon ================= */
    var LMAX = 426.67, L_MES = 398;
    var pRub = E.piece('ruban', G);
    poser(pRub, { repos: { p: [-262, 4, -128], r: [0, .35, 0] }, mesure: { p: [-215, 2 * RO + .7, 144] } });
    var texLame = toile(2048, 120, function (g, w, h) {
      g.fillStyle = '#f3c416'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181b'; g.strokeStyle = '#16181b'; g.textAlign = 'center';
      var px = w / LMAX, i, x;
      for (i = 0; i <= LMAX; i++) { x = i * px; var cm = i % 10 === 0, d5 = i % 5 === 0; g.fillRect(x - (cm ? 1.5 : .8), h - (cm ? 40 : d5 ? 28 : 18), cm ? 3 : 1.6, cm ? 40 : d5 ? 28 : 18); if (cm && i) { g.font = '700 26px ' + POLICE; g.fillText(String(i / 10), x, h - 46); } }
      for (i = 0; i <= 16 * 17; i++) { x = i * 25.4 / 16 * px; var po = i % 16 === 0, dm = i % 8 === 0, qt = i % 4 === 0, hh = po ? 44 : dm ? 32 : qt ? 24 : i % 2 === 0 ? 17 : 11; g.fillRect(x - (po ? 1.5 : .8), 0, po ? 3 : 1.6, hh); if (po && i) { g.font = '700 30px ' + POLICE; g.fillStyle = '#c3151c'; g.fillText(String(i / 16), x + 16, 50); g.fillStyle = '#16181b'; } }
    });
    texLame.wrapS = T.ClampToEdgeWrapping;
    var geoLame = new T.PlaneGeometry(1, 25); geoLame.translate(.5, 0, 0); geoLame.rotateX(-PI / 2);
    var lame = new T.Mesh(geoLame, new T.MeshStandardMaterial({ map: texLame, roughness: .45, metalness: .25, side: T.DoubleSide })); lame.castShadow = true; pRub.add(lame);
    M(box(1.6, 10, 19), 'acier', pRub, { pos: [-.8, -4.4, 0], aretes: false }); M(box(10, 1, 19), 'acier', pRub, { pos: [4, .6, 0], aretes: false });   // crochet
    var gBoit = new T.Group(); pRub.add(gBoit);
    M(extr(rrect(0, -3, 80, 72, 15), 36, 3), 'noir', gBoit, { aretes: false });
    [-1, 1].forEach(function (sg) { var pl = M(extr(rrect(11, 8, 69, 62, 11), 2, .8), mRouge, gBoit, { pos: [0, 0, sg * 20.8], aretes: false }); });
    decal(texLogo, 46, 20.5, gBoit, [40, 35, 22.9]);
    M(box(22, 7, 16), mRouge, gBoit, { pos: [34, 76, 0] });                              // frein de la lame
    M(box(5, 15, 30), 'noirMat', gBoit, { pos: [1.5, 4, 0], aretes: false });             // sortie de la lame
    M(box(46, 30, 1.6), 'acier', gBoit, { pos: [42, 40, -22.6], aretes: false });         // agrafe de ceinture
    var pCr = E.piece('crayon', G);
    poser(pCr, { repos: { p: [-196, 4.2, -84], r: [PI / 2, 0, .6] }, marque: { p: [155, RO + RO * .77, 150 + RO * .64], r: [.75, 0, -.35] } });
    var gCr = new T.Group(); pCr.add(gCr);
    M(box(14, 150, 7), mCrayon, gCr, { pos: [0, 99, 0] });
    var bc = M(cyl(0, 20, 4, 9.2), mBois, gCr, { pos: [0, 14, 0], aretes: false }); bc.rotation.y = PI / 4; bc.scale.set(1.08, 1, .54);
    M(cyl(0, 6, 4, 2.6), mp('noirMat', { color: 0x2a2c30 }), gCr, { pos: [0, 3, 0], aretes: false }).rotation.y = PI / 4;

    /* ================= Linge ================= */
    var pLin = E.piece('linge', G);
    poser(pLin, { repos: { p: [262, 0, 96] }, travail: { p: [0, YL - 4, 0] }, recul: { p: [-66, YL - 62, 52] } });
    var gLinA = new T.Group(), gLin = new T.Group(); pLin.add(gLinA); gLinA.add(gLin);
    var geoLin = new T.IcosahedronGeometry(1, 3), pl = geoLin.attributes.position;
    for (var il = 0; il < pl.count; il++) { var x = pl.getX(il), y = pl.getY(il), z = pl.getZ(il), k = 1 + .16 * Math.sin(7 * x + 3 * y) * Math.cos(5 * z + 2 * x) + .1 * Math.sin(11 * y + 4 * z); pl.setXYZ(il, x * k, y * k, z * k); }
    geoLin.computeVertexNormals();
    var lin = M(geoLin, mTissu, gLin, { aretes: false });

    /* ================= Fumée légère du flux ================= */
    var texFum = toile(64, 64, function (g) { var r = g.createRadialGradient(32, 32, 2, 32, 32, 30); r.addColorStop(0, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
    var fumees = [];
    for (var kf = 0; kf < 6; kf++) { var sp = new T.Sprite(new T.SpriteMaterial({ map: texFum, color: 0xd6d9dd, transparent: true, opacity: 0, depthWrite: false })); sp.raycast = function () {}; sp.userData.ph = kf / 6; G.add(sp); fumees.push(sp); }

    /* =====================================================================
       Simulation
       ===================================================================== */
    var demo = false, etape = 0, tau = 0, an = {}, temps = 0, coupe = false, tEcl = 0;
    var flamme = false, kFl = 0, temp = 20, oxy = 0, fill = 1, qual = 'bon', remplit = false, msg = '';
    var net = 1, flxT = 0, flxR = 0, bourr = 0, residu = 0, coupeFait = true, kBav = 0, kMarque = 0, Lr = 4, kBande = 0, kLin = 0;
    var touche = null, kFilA = 0, kFilPret = 0, pinc = { rad: 0, tilt: 0 };

    function tousRepos(instant) {
      [pCt, pAl, pBro, pPin, pLin, pFil, pCr, pRub, gCouv].forEach(function (o) { aller(o, 'repos', instant); });
    }
    /* État de départ d'une étape (comme si les précédentes étaient faites). i = -1 : joint terminé (hors démonstration). */
    function depart(i, avant, instant) {
      tau = 0; an = {}; touche = null; msg = '';
      var fini = i < 0;
      aller(pTuyau, (fini || i >= 2) ? 'repos' : 'etabli', instant, 1.3, 60);
      coupeFait = fini || i >= 3; aller(gChute, coupeFait ? 'etabli' : 'repos', instant || !coupeFait);
      kMarque = i === 2 ? 1 : 0; kBav = 0;
      net = (fini || i >= 4) ? 1 : 0; flxT = flxR = (!fini && i >= 5) ? 1 : 0; bourr = 0;
      aller(pRac, (fini || i >= 6) ? 'repos' : (i >= 3 ? 'presente' : 'etabli'), instant, 1.1, 30);
      tousRepos(instant);
      if (i === 4) aller(gCouv, 'ouvert', instant);
      var suite = avant === i - 1 || avant === i + 1 || avant === i;
      if (fini) { temp = 20; oxy = .55; fill = 1; remplit = false; flamme = false; residu = 0; }
      else if (i < 6) { temp = 20; oxy = 0; fill = 0; remplit = false; flamme = false; residu = 0; }
      else if (i === 6) { if (!(suite && avant === 7)) { temp = 20; oxy = 0; } fill = 0; remplit = false; flamme = true; residu = 0; }
      else if (i === 7) { if (!(suite && avant === 6)) { temp = Math.max(temp, 255); flamme = true; } fill = 0; remplit = false; residu = 1; }
      else if (i === 8) { temp = Math.max(temp, 262); flamme = false; fill = 0; remplit = false; residu = 1; }
      else { temp = Math.min(Math.max(temp, 185), 215); oxy = Math.max(oxy, .55); fill = 1; remplit = false; flamme = false; residu = 1; }
      if (i === 7 || i === 8) aller(pFil, 'pret', instant, 1.1, 40);
      majTorche(instant);
    }
    function majTorche(instant) {
      var enJeu = demo && etape >= 6 && etape <= 8;
      aller(gCh, !enJeu ? 'repos' : flamme ? 'travail' : 'retrait', instant, 1.2, enJeu ? 0 : 20);
    }
    function toucher() {
      if (!demo || etape < 7 || etape > 8 || touche) return false;
      if (fill > 0) { fill = 0; remplit = false; }
      touche = { t: 0, fondu: false }; msg = ''; return true;
    }

    /* Déroulement de l'étape en cours : chaque outil fait son geste une fois, puis reste en place. */
    function gestes(dt) {
      var i = etape;
      Lr += ((i === 1 && arrive(pRub, 'mesure')) ? 1 : -2.5) * 230 * dt; Lr = Math.max(4, Math.min(L_MES, Lr));
      if (i === 1) {
        aller(pRub, 'mesure', false, 1.1, 40);
        if (Lr >= L_MES) { aller(pCr, 'marque', false, 1, 40); if (arrive(pCr, 'marque')) { an.m = (an.m || 0) + dt; kMarque = cl(an.m / .7); } }
      } else if (Lr <= 5 && i !== 1) aller(pRub, 'repos');
      if (i === 2 && arrive(pTuyau, 'repos')) {
        if (!an.coupe) {
          aller(pCt, 'travail', false, 1.1, 20);
          if (arrive(pCt, 'travail')) { an.rot = (an.rot || 0) + dt * 3.6; if (an.rot >= 4 * PI) { an.rot = 4 * PI; an.coupe = true; coupeFait = true; kMarque = 0; kBav = 1; an.t2 = 0; } }
        } else {
          an.t2 += dt; aller(pCt, 'recul', false, 1, 0);
          if (an.t2 < 1.1) aller(gChute, 'leve', false, .9, 0); else aller(gChute, 'etabli', false, 1.2, 40);
          if (an.t2 > 2.2) { aller(pAl, 'travail', false, 1.1, 40); if (arrive(pAl, 'travail')) { an.al = Math.min(3 * PI, (an.al || 0) + dt * 4); kBav = 1 - cl(an.al / (2.4 * PI)); } }
        }
      }
      gCt.rotation.y = (i === 2 && !an.coupe) ? (an.rot || 0) : 0;
      gAl.rotation.y = i === 2 ? (an.al || 0) : 0;
      if (i === 3) {
        aller(pBro, 'travail', false, 1.1, 0);
        if (arrive(pRac, 'presente')) { an.f = Math.min(3.4, (an.f || 0) + dt); net = cl(an.f / 3); }
        var osc = an.f < 3.4 ? 1 : 0; gBande.rotation.y = .55 * Math.sin((an.f || 0) * 6.5) ; gBro.rotation.y = .9 * Math.sin((an.f || 0) * 6.5 + 1);
      } else { gBro.rotation.y = 0; }
      kBande += ((i === 3 ? 1 : 0) - kBande) * Math.min(1, dt * 6);
      var pc = { rad: 0, tilt: 0 }, orb = -PI / 2;
      if (i === 4) {
        if (!an.p1) {
          aller(pPin, 'tuyau', false, 1.1, 40); pc = { rad: RO + .9, tilt: -.45 };
          if (arrive(pPin, 'tuyau')) { an.o = Math.min(2 * PI, (an.o || 0) + dt * 2.9); flxT = cl(an.o / (1.9 * PI)); if (an.o >= 2 * PI) { an.p1 = true; an.o2 = 0; } }
          orb -= (an.o || 0);
        } else {
          aller(pPin, 'raccord', false, 1.1, 0); pc = { rad: FI - 1.2, tilt: -1.78 };
          if (arrive(pPin, 'raccord')) { an.o2 = Math.min(2 * PI, an.o2 + dt * 2.9); flxR = cl(an.o2 / (1.9 * PI)); }
          orb -= an.o2;
        }
      }
      pinc.rad += (pc.rad - pinc.rad) * Math.min(1, dt * 5); pinc.tilt += (pc.tilt - pinc.tilt) * Math.min(1, dt * 5);
      gPinA.rotation.y = i === 4 ? orb : 0; gPinB.position.x = pinc.rad; gPinB.rotation.z = pinc.tilt;
      var linTravail = false;
      if (i === 5) {
        if (!an.e1) { aller(pRac, 'dessus', false, 1, 18); if (arrive(pRac, 'dessus')) an.e1 = true; }
        else {
          aller(pRac, 'repos', false, 1.3, 0);
          if (arrive(pRac, 'repos')) {
            if (!an.e2) { an.e2 = true; bourr = 1; }
            if (!an.e3) { aller(pLin, 'travail', false, 1.2, 30); linTravail = true; if (arrive(pLin, 'travail')) { an.l = Math.min(2 * PI, (an.l || 0) + dt * 3.2); bourr = 1 - cl(an.l / (1.8 * PI)); if (an.l >= 2 * PI) an.e3 = true; } }
            else aller(pLin, 'recul', false, 1, 0);
          }
        }
      }
      if (i === 9) {
        if (!an.e3) { aller(pLin, 'travail', false, 1.2, 30); linTravail = true; if (arrive(pLin, 'travail')) { an.l = Math.min(2 * PI, (an.l || 0) + dt * 3); residu = 1 - cl(an.l / (1.8 * PI)); if (an.l >= 2 * PI) an.e3 = true; } }
        else aller(pLin, 'recul', false, 1, 0);
      }
      gLinA.rotation.y = (i === 5 || i === 9) ? -PI / 2 - (an.l || 0) : 0;
      var auJoint = (i === 5 || i === 9) && (linTravail || an.e3);
      kLin += ((auJoint ? 1 : 0) - kLin) * Math.min(1, dt * 4);
      if (i === 8 && tau > 1.4 && !an.auto) { an.auto = true; touche = { t: 0, fondu: false }; }
    }

    function physique(dt) {
      var enPlace = demo && flamme && arrive(gCh, 'travail');
      kFl += ((demo && flamme && etape >= 6 && etape <= 8 ? 1 : 0) - kFl) * Math.min(1, dt * 7);
      if (enPlace) temp += (TMAX - temp) * (1 - Math.exp(-dt / (temp < 245 ? 6 : 26))); else temp += (20 - temp) * (1 - Math.exp(-dt / (demo && etape >= 6 ? 95 : 6)));
      oxy = Math.max(oxy, cl((temp - 110) / 190));
      if (demo && etape === 6 && temp > 120) residu = 1;
      /* le fil : il avance, touche, fond si le cuivre est assez chaud */
      var cibA = 0;
      if (touche && arrive(pFil, 'pret')) {
        touche.t += dt; cibA = 1;
        if (kFilA > .97 && !touche.fondu) {
          if (temp >= FUS) { touche.fondu = true; remplit = true; msg = 'fond'; }
          else { msg = 'froid'; if (touche.t > 2.2) { touche = null; } }
        }
        if (touche && touche.fondu && !remplit) { touche.fin = (touche.fin || 0) + dt; if (touche.fin > .7) touche = null; }
      }
      kFilA += (cibA - kFilA) * Math.min(1, dt * 7);
      if (remplit) {
        if (temp < FUS - 20) { remplit = false; msg = 'fige'; }
        else { fill = Math.min(1, fill + dt / (etape === 8 ? 8 : 5.5)); if (fill >= 1) { remplit = false; msg = qual === 'sale' ? 'sale' : 'plein'; } }
      }
    }

    var cT = new T.Color(), tmpV = V(0, 0, 0), etatCoupe = [];
    [[tBas, 0], [tBout, 0], [fluxT, 0], [film, 0], [rac, 1], [soud, 1], [fluxJ, 1], [videJ, 1]].forEach(function (c) { etatCoupe.push({ m: c[0], rac: c[1], on: null }); });
    function majCoupe() {
      var tOK = arrive(pTuyau, 'repos'), rOK = arrive(pRac, 'repos');
      etatCoupe.forEach(function (c) {
        var on = coupe && tOK && (!c.rac || rOK); if (on === c.on) return; c.on = on;
        if (c.m.userData.cap) c.m.userData.cap.visible = on;
      });
      var onT = coupe && tOK, onR = onT && rOK;
      lisT[0].visible = lisT[1].visible = onT; lisR[0].visible = lisR[1].visible = onR;
      [[mBas, onT], [mBout, onT], [mRac, onR], [mSoud, onR], [mFlux, onT], [mVide, onR]].forEach(function (c) {
        var pls = c[1] ? PL : AUCUN; if (c[0].clippingPlanes !== pls) { c[0].clippingPlanes = pls; c[0].needsUpdate = true; }
      });
    }
    function rendu(dt) {
      var sale = qual === 'sale', place = arrive(pRac, 'repos');
      /* cuivre : terni → brillant une fois sablé ; il fonce à la chaleur et rougit à peine, très chaud */
      cT.copy(C_TERNI).lerp(sale ? C_SALE : C_BRILLANT, net * (sale ? .8 : 1)).lerp(C_OXY, oxy * .75); mBout.color.copy(cT); mBout.roughness = .4 - .2 * net * (sale ? .2 : 1);
      cT.copy(C_NEUF).lerp(C_OXY, oxy); mRac.color.copy(cT);
      var rg = cl((temp - 280) / 40) * .09; mRac.emissiveIntensity = rg; mBout.emissiveIntensity = rg * .5;
      /* flux : pâte mate → liquide brillant → brunit s'il est trop chauffé */
      var liq = cl((temp - 85) / 60), br = cl((temp - 290) / 40) * .6 + (sale ? .25 * liq : 0);
      cT.copy(C_PATE).lerp(C_LIQ, liq).lerp(C_BRULE, br); mFlux.color.copy(cT); mFlux2.color.copy(C_PATE);
      mFlux.roughness = .8 - .73 * liq; mFlux.opacity = .8 - .15 * liq;
      fluxT.visible = flxT > .01 && !place; fluxR.visible = flxR > .01 && !place; mFlux2.opacity = .8 * flxR;
      if (!place) mFlux.opacity = .8 * flxT;
      goutF.visible = demo && etape === 4;
      var jeu = place && flxT > .5;
      fluxJ.visible = jeu && !(sale && fill > 0); videJ.visible = place && sale && fill > 0;
      bourrelet.visible = jeu && bourr > .02; bourrelet.scale.setScalar(.6 + .4 * bourr);
      film.visible = place && residu > .02; film.scale.set(1 + .004 * residu, 1, 1 + .004 * residu);
      /* soudure */
      majSoudure();
      soud.visible = place && fill > .001; goutte.visible = coulure.visible = soud.visible && sale;
      if (sale) { goutte.scale.set(fill, 1.25 * fill, fill); coulure.scale.set(1, .5 + 4.5 * fill, 1); }
      mSoud.roughness = remplit ? .07 : .15; perle.visible = !!(touche && touche.fondu && remplit); if (perle.visible) perle.scale.setScalar(.8 + .25 * Math.sin(temps * 9));
      /* pièces et outils */
      marque.visible = kMarque > .02 && !coupeFait; marque.scale.set(1, 1, 1);
      bavure.visible = kBav > .02; bavure.scale.set(1, 1, 1);
      lame.scale.x = Lr; texLame.repeat.x = Lr / LMAX; gBoit.position.x = Lr;
      pBande.visible = kBande > .03; gBande.scale.setScalar(Math.max(.05, kBande));
      gLin.position.x = -(FO + 17) * kLin; gLin.scale.set(34 - 17 * kLin, 9 + 9 * kLin, 26 - 11 * kLin); gLin.position.y = 9 * (1 - kLin) + 0;
      kFilPret += ((arrive(pFil, 'pret') ? 1 : 0) - kFilPret) * Math.min(1, dt * 6);
      var av = 15 * (1 - kFilA) - 19 * fill * (qual === 'sale' ? .5 : 1); gFil.position.copy(NF).multiplyScalar(av * kFilPret);
      /* flamme et balayage du chalumeau (on bouge la flamme autour du raccord) */
      gFl.visible = kFl > .02;
      if (gFl.visible) { var fk = 1 + .035 * Math.sin(temps * 37) + .02 * Math.sin(temps * 61); gFl.scale.set(kFl, kFl * fk, kFl); mF1.opacity = .95 * kFl; mF2.opacity = .6 * kFl; mF3.opacity = .2 * kFl; }
      if (arrive(gCh, 'travail')) { gCh.position.y += 5 * Math.sin(temps * 1.9); gCh.position.z += 7 * Math.sin(temps * 1.3); }
      /* fumée du flux chaud */
      var fum = place && residu > .3 && demo ? cl((temp - 150) / 80) * (remplit ? 1 : .7) : 0;
      fumees.forEach(function (sp) {
        var ph = (sp.userData.ph + temps * .23) % 1;
        sp.visible = fum > .02; if (!sp.visible) return;
        sp.position.set(-6 + 9 * Math.sin(ph * 5 + sp.userData.ph * 20), YL + 28 + ph * 95, 6 * Math.cos(ph * 4 + sp.userData.ph * 9));
        sp.scale.setScalar(12 + ph * 30); sp.material.opacity = fum * .2 * Math.sin(PI * ph);
      });
    }
    function eclOffset(o, tt) {
      var ch = o.userData.chemin, z = o.userData.pz.ecl.set(0, 0, 0); if (!ch) return;
      for (var i = 0; i < ch.length; i++) { var s = ch[i], u = ease((tt - s[0]) / (s[1] - s[0])); z.x += s[2] * u; z.y += s[3] * u; z.z += s[4] * u; }
    }
    function frame(dt) {
      temps += dt; tau += dt;
      if (demo) gestes(dt); else { Lr = Math.max(4, Lr - 600 * dt); kBande = 0; kLin += (0 - kLin) * Math.min(1, dt * 4); gCt.rotation.y = gAl.rotation.y = gPinA.rotation.y = gLinA.rotation.y = 0; pinc.rad = pinc.tilt = 0; gPinB.position.x = 0; gPinB.rotation.z = 0; }
      physique(dt); majTorche(false);
      animes.forEach(function (o) { eclOffset(o, tEcl); });
      majPoses(dt); rendu(dt); majCoupe();
    }

    var sim = {
      actif: function () { return demo; },
      set: function (on, i, instant) { var av = demo ? etape : -9; demo = on; if (on) { etape = i; depart(i, av, instant); } else depart(-1, -9, instant); },
      setEtape: function (i, instant) { var av = etape; etape = i; depart(i, av, instant); },
      setFlamme: function (v) { flamme = v; majTorche(false); },
      setQualite: function (q) { qual = q; cleS = ''; if (demo && etape === 8) { fill = 0; remplit = false; an.auto = false; tau = 0; touche = null; msg = ''; temp = Math.max(temp, 262); } },
      toucher: toucher,
      setCoupe: function (v) { coupe = v; },
      setEcl: function (t) { tEcl = t; },
      frame: frame,
      avancer: function (s) { for (var k = 0; k < s * 20; k++) frame(.05); },
      etat: function () { return { etape: etape, demo: demo, flamme: flamme, temp: temp, fill: fill, qual: qual, msg: msg, touche: !!touche, remplit: remplit, net: net, flux: flxT, coupe: coupe, place: arrive(pRac, 'repos'), fusion: FUS }; }
    };

    /* ---------- État initial (joint terminé), ancres des étiquettes, cadres ---------- */
    depart(-1, -9, true); frame(0);
    E.root.updateMatrixWorld(true);
    var b = new T.Box3();
    pRub.userData.porteur = gBoit; pPin.userData.porteur = gPinB; pLin.userData.porteur = gLin; pFil.userData.porteur = gFil; pCr.userData.porteur = gCr; pCt.userData.porteur = gCt;
    E.pieces.forEach(function (g) {   // ancre de l'étiquette : un point qui suit la pièce (ou sa partie qui bouge)
      b.setFromObject(g); var c = b.getCenter(V(0, 0, 0)), por = g.userData.porteur || g, a = new T.Object3D();
      a.position.copy(por.worldToLocal(c)); por.add(a); g.userData.ancre = a;
    });
    pBande.userData.sansNom = true;
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-300, 0, -200, 360, 500, 220]),
      mesurer: cad([-235, 0, 110, 275, 80, 185]),
      couper: cad([-70, YC - 110, -40, 135, YC + 75, 40]),
      nettoyer: cad([-110, YC - 90, -20, 50, YC + 25, 60]),
      emboiter: cad([-70, YL - 75, -30, 70, YL + 70, 30]),
      chauffer: cad([-75, YL - 85, -30, 175, YL + 100, 30]),
      toucher: cad([-125, YL - 95, -30, 150, YL + 80, 30]),
      joint: cad([-19, YL - 6, -2, 19, YL + 23, 2]),
      inspecter: cad([-75, YL - 70, -30, 60, YL + 55, 30]),
      coupeRepos: cad([-32, YL - 28, -14, 32, YL + 52, 14]),
      eclate: cad([-45, 0, -110, 265, 590, 40])
    };
    var ancres = {
      jeu: V(-(RO + JEU / 2) * S, (YL + PROF * .72) * S, 0), vide: V((RO + JEU / 2) * S, (YL + PROF * .5) * S, 0),
      soud: V(-(RO + JEU / 2) * S, (YL + PROF * .25) * S, 0), butee: V(0, (YC + .8) * S, 0)
    };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, S: S };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
