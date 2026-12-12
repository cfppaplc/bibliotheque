/* =====================================================================
   Ventilation3D.scene (De la centrale à la maison 3D) — maquette.
   Maquette à échelle libre (les distances réelles se comptent en centaines
   de km) : réservoir et barrage, conduite forcée, centrale (turbine et
   alternateur), poste élévateur, lignes à très haute tension, poste source,
   distribution, transformateur de rue, maison (panneau et chauffe-eau).
   Le courant est montré par des points lumineux qui avancent le long des fils.
   Valeurs de tension : ordres de grandeur du réseau québécois — à valider.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .6, col = E.couleur || function (c) { return new T.Color(c); };
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    function mp(type, props) { var m = E.matPropre(type), k; for (k in (props || {})) { if (k === 'color' || k === 'emissive') m[k] = new T.Color(props[k]).convertSRGBToLinear(); else m[k] = props[k]; } return m; }
    function M(geo, mat, par, o) { o = o || {}; if (typeof mat === 'string') return E.mesh(geo, mat, par, o); o.mat = mat; return E.mesh(geo, 'x', par, o); }
    function box(w, h, d, mat, par, x, y, z, o) { var m = M(new T.BoxGeometry(w, h, d), mat, par, o); m.position.set(x, y, z); return m; }
    function cyl(r1, r2, h, mat, par, x, y, z, o) { var m = M(new T.CylinderGeometry(r1, r2, h, (o && o.seg) || 24), mat, par, o); m.position.set(x, y, z); return m; }
    function barre(a, b, r, mat, par) { var d = b.clone().sub(a), m = M(new T.CylinderGeometry(r, r, d.length(), 5), mat, par, { aretes: false }); m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; }
    function tube(pts, r, mat, par, o) { var c = new T.CatmullRomCurve3(pts); var m = M(new T.TubeGeometry(c, (o && o.n) || 40, r, 8, false), mat, par, Object.assign({ aretes: false }, o || {})); m.userData.courbe = c; return m; }

    /* ---------- Matières ---------- */
    var mHerbe = mp('mat', { color: 0x5c8a3a, roughness: .95 }), mRoche = mp('beton', { color: 0x9a978f }), mBeton = mp('beton', { color: 0xa9a59c }), mBeton2 = mp('beton', { color: 0xbab6ac });
    var mEau = mp('mat', { color: 0x2f8f9d, roughness: .12, metalness: .1, transparent: true, opacity: .88 }), mAcier = mp('acier'), mGris = mp('gris'), mGalva = mp('galva');
    var mTransfo = mp('mat', { color: 0x7d8a76, roughness: .55, metalness: .2 }), mIso = mp('ceram', { color: 0x8a5a3c }), mFil = mp('mat', { color: 0x2b2f34, roughness: .5 });
    var mBois = mp('mat', { color: 0x8a6440, roughness: .85 }), mMur = mp('mat', { color: 0xe9e2d2, roughness: .8 }), mToit = mp('mat', { color: 0x4a4f57, roughness: .7 }), mToitM = mp('mat', { color: 0x7a3b2e, roughness: .8 }), mBlanc = mp('blanc');
    var mCuivre = mp('cuivre'), mRotor = mp('mat', { color: 0xc0392b, roughness: .4, metalness: .3 }), mSapin = mp('mat', { color: 0x2f5d3a, roughness: .9 });
    var mPoint = new T.MeshBasicMaterial({ color: new T.Color(0xffd34d).convertSRGBToLinear() }), mGoutte = new T.MeshBasicMaterial({ color: 0x9fe0ff });

    /* ---------- Terrain : sol brun en coupe, gazon, collines et forêt boréale ---------- */
    var dec = new T.Group(); G.add(dec);
    var mVerre = mp('verre'), mPorte = mp('mat', { color: 0x37516b, roughness: .6 });
    function mLaiton() { return mp('mat', { color: 0xc9a227, roughness: .3, metalness: .9 }); }
    var mTerre = mp('mat', { color: 0x5b3f2c, roughness: 1 }), mColl = mp('mat', { color: 0x3f6b35, roughness: .95 });
    var mSap2 = mp('mat', { color: 0x3d7244, roughness: .9 }), mTronc = mp('mat', { color: 0x5a3e28, roughness: .9 });
    box(310, 7, 100, mTerre, dec, 5, -3.9, 0, { aretes: false });
    box(310, .4, 100, mHerbe, dec, 5, -.2, 0, { aretes: false });
    function colline(x, z, r, h) { var m = M(new T.SphereGeometry(r, 18, 10, 0, 2 * PI, 0, PI / 2), mColl, dec, { aretes: false }); m.position.set(x, -.1, z); m.scale.y = h / r; return m; }
    mColl.flatShading = true;
    function crete(x, z, rx, rz, h) { var m = M(new T.SphereGeometry(1, 14, 7, 0, 2 * PI, 0, PI / 2), mColl, dec, { aretes: false }); m.position.set(x, -.1, z); m.scale.set(rx, h, rz); return m; }
    /* crêtes qui ferment la vallée du réservoir (cachent les côtés de l'eau) */
    [-1, 1].forEach(function (s2) { crete(-132, s2 * 44, 27, 7.5, 27); crete(-113, s2 * 44.5, 7, 6, 27); crete(-98, s2 * 45, 9, 5, 22); });
    crete(-153, 0, 7, 50, 29); crete(-150, -30, 10, 16, 33); crete(-151, 24, 9, 14, 31);
    var mRoc = mp('mat', { color: 0x8b8b86, roughness: .95 }); mRoc.flatShading = true;
    var mBoul = mp('mat', { color: 0x7fae4e, roughness: .9 }); mBoul.flatShading = true; var mEcorce = mp('mat', { color: 0xe8e4da, roughness: .8 });
    function bouleau(x, z, h) { cyl(.22, .28, h * .6, mEcorce, dec, x, h * .3, z, { aretes: false, seg: 6 }); var c = M(new T.IcosahedronGeometry(h * .28, 0), mBoul, dec, { aretes: false }); c.position.set(x, h * .72, z); c.scale.y = 1.25; }
    function roche(x, z, r) { var m = M(new T.DodecahedronGeometry(r, 0), mRoc, dec, { aretes: false }); m.position.set(x, r * .25, z); m.scale.y = .6; m.rotation.y = x; }
    function sapin(x, z, h) {
      cyl(.35, .45, h * .25, mTronc, dec, x, h * .125, z, { aretes: false, seg: 6 });
      cyl(0, h * .3, h * .55, mSapin, dec, x, h * .55, z, { aretes: false, seg: 7 });
      cyl(0, h * .22, h * .45, mSap2, dec, x, h * .8, z, { aretes: false, seg: 7 });
    }
    function libre(x, z) {
      if (x < -108 && Math.abs(z) < 42) return false;                 // réservoir
      if (x > -114 && x < -54 && Math.abs(z) < 47) return false;       // barrage et centrale
      for (var q = 0; q < RIVP.length; q++) if (Math.hypot(x - RIVP[q].x, z - RIVP[q].z) < 10) return false;   // rivière
      if (Math.abs(z) < 11) return false;                              // corridor des lignes
      if (x > 50 && x < 76 && Math.abs(z) < 12) return false;          // poste
      if (x > 108 && z > -18 && z < 30) return false;
      if (Math.abs(x - 131) < 4 && z > 8) return false;                // entrée de la maison
      if (x > 36 && Math.abs(z - 30) < 4.5) return false;              // rue
      for (var v = 0; v < VILLE.length; v++) if (Math.abs(x - VILLE[v][0]) < 7 && Math.abs(z - VILLE[v][1]) < 7) return false;                 // maison
      return Math.abs(z) < 49 && x > -148 && x < 158;
    }
    var RIVP = new T.CatmullRomCurve3([V(-60, 0, 0), V(-50, 0, 1), V(-42, 0, 8), V(-38, 0, 20), V(-42, 0, 32), V(-36, 0, 42), V(-32, 0, 49.6)]).getSpacedPoints(30);
    var VILLE = [[84, 40, 0, 0x5b6f8a], [99, 41, 0, 0x6b4e3a], [148, 40, 0, 0x3f5f4a], [80, 20, PI, 0x8a3f33], [95, 19, PI, 0x4a4f57], [62, 40, 0, 0x7a5a2e]];
    var gr = 7;
    for (var i = 0; i < 420; i++) {
      gr = (gr * 9301 + 49297) % 233280; var rx = gr / 233280;
      gr = (gr * 9301 + 49297) % 233280; var rz = gr / 233280;
      gr = (gr * 9301 + 49297) % 233280; var rh = gr / 233280;
      var sx = -150 + rx * 310, sz = -49 + rz * 98;
      if (!libre(sx, sz)) continue;
      if (Math.abs(sz) < 20 && rh < .55) continue;                     // moins dense près du chemin
      if (rh > .93) roche(sx, sz, .8 + (rh - .93) * 20); else if ((i % 4) === 0) bouleau(sx, sz, 5 + rh * 4); else sapin(sx, sz, 5 + rh * 5);
    }
    /* ---------- Réservoir et barrage ---------- */
    var pRes = E.piece('reservoir', G);
    var eau = box(40, 22, 80, mEau, pRes, -128, 11, 0, { aretes: false, ombre: false });
    /* Barrage à voûtes multiples et contreforts, inspiré de Manic-5 (Daniel-Johnson) :
       une grande voûte au centre, six petites de chaque côté, contreforts entre les voûtes,
       crête plus haute au fond de la vallée. Échelle libre. */
    var pBar = E.piece('barrage', G), XB = -104, INC = .3;
    function hBar() { return 27; }   // crête à niveau, comme le vrai barrage
    var bords = [-42], wP = (84 - 16) / 12;
    for (var k = 1; k <= 6; k++) bords.push(-42 + k * wP);
    bords.push(8);
    for (k = 1; k <= 6; k++) bords.push(8 + k * wP);
    for (k = 0; k < bords.length - 1; k++) {   // voûtes (demi-cylindres inclinés, ouverts vers l'amont)
      if (bords[k] === -8) continue;   // au centre : la centrale intégrée au barrage
      var z1 = bords[k], z2 = bords[k + 1], zc = (z1 + z2) / 2, r = (z2 - z1) / 2, h = hBar(zc);
      var v = M(new T.CylinderGeometry(r, r, h / Math.cos(INC), 18, 1, true, PI, PI), mBeton, pBar, { aretes: false });
      v.material = v.material.clone(); v.material.side = T.DoubleSide;
      v.position.set(XB + Math.tan(INC) * h / 2, h / 2, zc); v.rotation.z = -INC;
    }
    bords.forEach(function (z) {   // contreforts (murs triangulaires vers l'aval)
      var h = hBar(z), sh = new T.Shape();
      sh.moveTo(-1.2, 0); sh.lineTo(.55 * h, 0); sh.lineTo(Math.tan(INC) * h + 1.2, h); sh.lineTo(Math.tan(INC) * h - 1.2, h); sh.closePath();
      var c = M(new T.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: false }), mBeton2, pBar, {});
      c.position.set(XB, 0, z - .7);
    });
    /* route sur la crête du barrage */
    box(6.4, .6, 92, mBeton2, pBar, -97, 27.5, 0);
    box(5, .1, 92, mToit, pBar, -97, 27.85, 0, { aretes: false });
    for (k = -11; k <= 11; k++) box(.18, .02, 2.2, mPoint, pBar, -97, 27.92, k * 4, { aretes: false, ombre: false });
    [-100, -94].forEach(function (x) { box(.3, .9, 92, mGalva, pBar, x, 28.2, 0); });
    var pCond = E.piece('conduite', G);
    var cond = tube([V(-109, 17, -3), V(-100, 11.8, -4.5), V(-90, 6.4, -6), V(-80, 5, -6), V(-70.2, 5, -6)], 1.5, mAcier, pCond, { n: 40 }); cond.material = cond.material.clone();

    /* ---------- Centrale au pied du barrage (coupe comme une vraie centrale) ----------
       Bloc de béton : bâche spirale et turbine en bas, salle de l'alternateur au-dessus,
       tube d'aspiration qui rend l'eau à la rivière en aval, transformateurs sur le toit.
       « Coupe » enlève la moitié avant du bloc (z > 0). */
    var pCen = E.piece('centrale', G), avant = [];
    /* Profil (x, y) de la partie centrale du barrage : la prise d'eau, la conduite, la
       fosse de la turbine et la salle des machines sont des vides dans le béton, comme
       sur une coupe de vraie centrale. Moitié arrière (z < 0) toujours là; moitié avant
       cachée par « Coupe ». */
    function profil(trous) {
      var sh = new T.Shape([[-110, 0], [-58, 0], [-58, 17], [-86, 17], [-94, 27.2], [-110, 27.2]].map(function (p) { return new T.Vector2(p[0], p[1]); }));
      if (trous) {
        sh.holes.push(new T.Path([[-109.5, 19.5], [-91, 9], [-77, 8.2], [-63, 8.2], [-63, 3.9], [-59.5, 3.6], [-59.5, .5], [-70, .5], [-77, 2], [-92, 4.5], [-109.5, 14.5]].map(function (p) { return new T.Vector2(p[0], p[1]); })));
        sh.holes.push(new T.Path([[-82, 9.2], [-62, 9.2], [-62, 15.8], [-82, 15.8]].map(function (p) { return new T.Vector2(p[0], p[1]); })));
      }
      return sh;
    }
    function tranche(z1, z2, trous) {
      var m = M(new T.ExtrudeGeometry(profil(trous), { depth: z2 - z1, bevelEnabled: false, curveSegments: 4 }), mBeton, pCen, { aretes: false });
      m.position.z = z1; if (z1 >= 0) avant.push(m); return m;
    }
    tranche(-8, -7.4, false); tranche(-7.4, 0, true); tranche(0, 7.4, true); tranche(7.4, 8, false);
    var sol = box(20, .3, 7.3, mMur, pCen, -72, 9.35, -3.65); sol.raycast = function () {}; avant.push(box(20, .3, 7.3, mMur, pCen, -72, 9.35, 3.65));   // plancher clair de la salle (côté coupe)
    var murAvant = { visible: true }, toit = { visible: true };
    var pTur = E.piece('turbine', G), YT = 5, CX = -70;
    var mInox = mp('acier', { color: 0xdfe3e6, roughness: .22 }), mSpir = mp('mat', { color: 0x6f8797, roughness: .35, metalness: .55 });
    var mVert = mp('mat', { color: 0x5f8a4a, roughness: .45, metalness: .25 }), mJaune = mp('jaune'), mFonce = mp('mat', { color: 0x2d3238, roughness: .5, metalness: .4 });
    function anneau(r, tr, mat, par, x, y, z, seg) { var m = M(new T.TorusGeometry(r, tr, 8, seg || 40), mat, par, { aretes: false }); m.rotation.x = PI / 2; m.position.set(x, y, z); return m; }
    function ouvert(r1, r2, h, mat, par, x, y, z, t0, tl, seg) { var g = new T.CylinderGeometry(r1, r2, h, seg || 40, 1, true, t0 || 0, tl || 2 * PI); var m2 = mat.clone(); m2.side = T.DoubleSide; var m = M(g, m2, par, { aretes: false }); m.position.set(x, y, z); return m; }
    /* roue Francis (tourne) : couronne, ceinture, 13 aubes courbes */
    var tur = new T.Group(); tur.position.set(CX, YT, 0); pTur.add(tur);
    cyl(2.7, 2.3, .5, mInox, tur, 0, .95, 0, { seg: 32 });
    cyl(.6, 1.7, 1.6, mInox, tur, 0, -.1, 0, { seg: 24 });
    ouvert(2.75, 2.45, .45, mInox, tur, 0, -.95, 0);
    for (k = 0; k < 13; k++) {
      var ang = k * 2 * PI / 13, aube = box(.14, 1.75, 1.5, mInox, tur, Math.cos(ang) * 1.9, 0, Math.sin(ang) * 1.9, { aretes: false });
      aube.rotation.set(0, -ang + 1.05, .38);
    }
    /* directrices (fixes) et anneaux d'avant-distributeur */
    for (k = 0; k < 20; k++) { var a2 = k * PI / 10, dir = box(.13, 1.7, .95, mFonce, pTur, CX + Math.cos(a2) * 3.25, YT, Math.sin(a2) * 3.25, { aretes: false }); dir.rotation.y = -a2 + .7; if (Math.sin(a2) > .3) avant.push(dir); }
    [YT + .95, YT - .95].forEach(function (y) { var r = M(new T.RingGeometry(2.9, 4.9, 24, 1, 0, PI), mSpir, pTur, { aretes: false }); r.material = r.material.clone(); r.material.side = T.DoubleSide; r.rotation.x = -PI / 2; r.position.set(CX, y, 0); });
    for (k = 0; k < 12; k++) { var a3 = k * PI / 6; var col = cyl(.22, .22, 1.9, mSpir, pTur, CX + Math.cos(a3) * 4.3, YT, Math.sin(a3) * 4.3, { seg: 8, aretes: false }); if (Math.sin(a3) > .05) avant.push(col); }
    /* bâche spirale : un tube qui rapetisse en faisant le tour */
    var NS = 16;
    for (k = 0; k < NS; k++) {
      var pts = [];
      for (var q = 0; q <= 6; q++) {
        var th = (k + q / 6) / NS * 1.9 * PI, R = 6 - 2.1 * th / (2 * PI), phi = -PI / 2 + th;
        pts.push(V(CX + R * Math.cos(phi), YT, R * Math.sin(phi)));
      }
      var thm = (k + .5) / NS * 1.9 * PI, rr = 1.5 - .95 * thm / (2 * PI);
      var sg = M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 8, rr, 18, false), mSpir, pTur, { aretes: false }); if (pts[3].z > .5) avant.push(sg);
      if (k % 4 === 0) { var p0 = pts[0]; var fl = anneau(rr + .12, .09, mFonce, pTur, p0.x, p0.y, p0.z, 24); fl.rotation.set(0, -(-PI / 2 + k / NS * 1.9 * PI), 0); if (p0.z > -1 || pts[3].z > .5) avant.push(fl); }
    }
    cyl(1.5, 2.2, 1.6, mSpir, pTur, CX, YT - 1.9, 0, { seg: 28 });   // cône du tube d'aspiration
    var sortie = tube([V(CX, YT - 2.6, 0), V(CX + .4, 2.1, 0), V(-65, 1.7, 0), V(-61, 1.2, 0), V(-57, .7, 0)], 1.55, mSpir, pTur, { n: 24 }); sortie.material = sortie.material.clone();   // tube d aspiration

    /* ---------- Alternateur (salle des machines) ---------- */
    var pAlt = E.piece('alternateur', G);
    cyl(.55, .55, 9, mInox, pAlt, CX, YT + 4.6, 0, { seg: 20 });                 // arbre
    cyl(1.2, 1.2, .35, mFonce, pAlt, CX, 8.4, 0, { seg: 20 });                   // accouplement
    for (k = 0; k < 6; k++) { var b6 = box(5.2, .5, .6, mVert, pAlt, CX, 9.85, 0); b6.rotation.y = k * PI / 6; }   // croisillon inférieur
    var rotor = new T.Group(); rotor.position.set(CX, 12.2, 0); pAlt.add(rotor);
    cyl(3.3, 3.3, 3, mFonce, rotor, 0, 0, 0, { seg: 32 });
    for (k = 0; k < 14; k++) { var a4 = k * 2 * PI / 14; var po = box(.75, 2.9, .9, mRotor, rotor, Math.cos(a4) * 3.55, 0, Math.sin(a4) * 3.55, { aretes: false }); po.rotation.y = -a4; box(.8, .35, 1, mCuivre, rotor, Math.cos(a4) * 3.6, 1.55, Math.sin(a4) * 3.6, { aretes: false }).rotation.y = -a4; }
    /* stator ouvert d'un quart côté élèves : on voit les pôles tourner dedans */
    var OUV = .55 * PI, T0 = OUV / 2;
    var stator = ouvert(4.9, 4.9, 3.3, mVert, pAlt, CX, 12.2, 0, T0, 2 * PI - OUV, 48);
    ouvert(4.35, 4.35, 3.1, mCuivre, pAlt, CX, 12.2, 0, T0, 2 * PI - OUV, 48);
    for (k = 0; k < 28; k++) { var a5 = T0 + (k + .5) / 28 * (2 * PI - OUV); box(.35, 3.3, .45, mVert, pAlt, CX + Math.sin(a5) * 5.05, 12.2, Math.cos(a5) * 5.05, { aretes: false }).rotation.y = a5; }
    [10.5, 13.9].forEach(function (y) { var an = M(new T.RingGeometry(4.3, 5.3, 48, 1, T0 - PI / 2, 2 * PI - OUV), mVert, pAlt, { aretes: false }); an.material = an.material.clone(); an.material.side = T.DoubleSide; an.rotation.x = -PI / 2; an.position.set(CX, y, 0); });
    for (k = 0; k < 6; k++) { var b7 = box(10, .45, .55, mVert, pAlt, CX, 14.3, 0); b7.rotation.y = k * PI / 6 + PI / 12; }   // croisillon supérieur
    cyl(1.4, 1.4, .9, mVert, pAlt, CX, 14.95, 0, { seg: 24 });                   // excitatrice
    /* pont roulant jaune et armoires de commande */
    [-7.1, 7.1].forEach(function (z) { var rl = box(20, .35, .35, mFonce, pAlt, -72, 15.3, z, { aretes: false }); if (z > 0) avant.push(rl); });
    box(.8, .7, 14.2, mJaune, pAlt, -75.5, 15.1, 0); box(.8, .7, 14.2, mJaune, pAlt, -74.2, 15.1, 0);
    box(2.2, .6, 1.6, mJaune, pAlt, -74.85, 14.6, -2.5);
    cyl(.04, .04, 1.4, mFonce, pAlt, -74.85, 13.6, -2.5, { seg: 4, aretes: false }); box(.4, .5, .25, mJaune, pAlt, -74.85, 12.8, -2.5);
    for (k = 0; k < 3; k++) { box(1.3, 2.4, .7, mGris, pAlt, -80.4, 10.4, -5.6 + k * 1.5); box(.7, .5, .05, mPoint, pAlt, -79.73, 10.9, -5.6 + k * 1.5, { aretes: false, ombre: false }).rotation.y = PI / 2; }
    var lampe = new T.PointLight(0xfff1d6, .7, 28, 2); lampe.position.set(-72, 15, 0); pAlt.add(lampe);
    for (k = 0; k < 3; k++) box(2.4, .08, .5, mPoint, pAlt, -78 + k * 6, 15.74, 0, { aretes: false, ombre: false });
    /* rivière en aval : elle sort au pied de la centrale et serpente jusqu'au bord de la maquette */
    function ruban(courbe, larg0, larg1, y, mat) {
      var n = 60, pos = [], idx = [], p = V(0, 0, 0), t = V(0, 0, 0);
      for (var q = 0; q <= n; q++) {
        var u = q / n; courbe.getPointAt(u, p); courbe.getTangentAt(u, t);
        var w = (larg0 + (larg1 - larg0) * u) / 2, nx = -t.z, nz = t.x, l = Math.hypot(nx, nz) || 1; nx /= l; nz /= l;
        pos.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w);
        if (q) { var b = 2 * q; idx.push(b - 2, b - 1, b, b - 1, b + 1, b); }
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      var m = new T.Mesh(g, mat); m.receiveShadow = true; m.raycast = function () {}; dec.add(m); return m;
    }
    var RIV = new T.CatmullRomCurve3([V(-60, 0, 0), V(-50, 0, 1), V(-42, 0, 8), V(-38, 0, 20), V(-42, 0, 32), V(-36, 0, 42), V(-32, 0, 49.6)]);
    var mRive = mp('mat', { color: 0xb8a77f, roughness: 1 }); mRive.side = T.DoubleSide;
    var mEauR = mEau.clone(); mEauR.side = T.DoubleSide; mEauR.opacity = .95;
    ruban(RIV, 17, 13, .06, mRive);
    ruban(RIV, 13, 9, .14, mEauR);


    /* ---------- Transformateurs élévateurs sur le toit ---------- */
    var pElev = E.piece('transfoEleve', G);
    for (k = 0; k < 2; k++) {
      var tx = -84 + k * 9;
      box(6, 4.4, 4.4, mTransfo, pElev, tx, 19.2, -6);
      for (var f2 = 0; f2 < 5; f2++) box(.3, 3.4, 3.6, mTransfo, pElev, tx - 3.4, 19.2, -7.6 + f2 * .8);
      for (var q2 = -1; q2 <= 1; q2++) cyl(.35, .5, 2.6, mIso, pElev, tx + q2 * 1.8, 22.7, -6, { seg: 10 });
    }
    for (k = -1; k <= 1; k++) tube([V(-70, 13.8, -4.4), V(-72 + k * 1.2, 15.6, -5.4), V(-75 + k * 1.8, 17.4, -6)], .14, mFil, pElev, { n: 12 });   // alternateur → transfo

    /* ---------- Pylônes et lignes à très haute tension ---------- */
    var pPyl = E.piece('pylones', G), pLig = E.piece('lignes', G);
    var PYX = [-30, 5, 40], HP = 26;
    function pylone(x) {
      var g = new T.Group(); g.position.set(x, 0, 0); pPyl.add(g);
      var YW = 14.5, YH = 27.5, r1 = .16, r2 = .07;
      var C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      function pt(c, y, w) { return V(c[0] * w, y, c[1] * w); }
      var NIV = [0, 3.6, 7.2, 10.8, YW], LW = function (y) { return 3.6 - 2.4 * y / YW; };
      C.forEach(function (c, i) {   // fût en treillis : 4 montants + croisillons en X
        var c2 = C[(i + 1) % 4];
        for (var n = 0; n < NIV.length - 1; n++) {
          var y1 = NIV[n], y2 = NIV[n + 1];
          barre(pt(c, y1, LW(y1)), pt(c, y2, LW(y2)), r1, mGalva, g);
          barre(pt(c, y1, LW(y1)), pt(c2, y2, LW(y2)), r2, mGalva, g); barre(pt(c2, y1, LW(y1)), pt(c, y2, LW(y2)), r2, mGalva, g);
          barre(pt(c, y2, LW(y2)), pt(c2, y2, LW(y2)), r2, mGalva, g);
        }
      });
      var w0 = LW(YW);
      [-1, 1].forEach(function (s2) {   // bras en V jusqu'aux pointes
        var tipA = V(-1, YH, s2 * 10), tipB = V(1, YH, s2 * 10);
        var bA = V(-w0, YW, s2 * w0), bB = V(w0, YW, s2 * w0), iA = V(-w0, YW, -s2 * w0 * .2), iB = V(w0, YW, -s2 * w0 * .2);
        barre(bA, tipA, r1, mGalva, g); barre(bB, tipB, r1, mGalva, g); barre(iA, V(-1, YH, s2 * 5.5), r1, mGalva, g); barre(iB, V(1, YH, s2 * 5.5), r1, mGalva, g);
        for (var t = 1; t < 4; t++) { var f = t / 4; barre(bA.clone().lerp(tipA, f), bB.clone().lerp(tipB, f), r2, mGalva, g); barre(bA.clone().lerp(tipA, f), iA.clone().lerp(V(-1, YH, s2 * 5.5), f), r2, mGalva, g); }
        barre(tipA, V(-.3, YH + 2, s2 * 10), r2, mGalva, g); barre(tipB, V(.3, YH + 2, s2 * 10), r2, mGalva, g);   // pointe du câble de garde
      });
      box(.9, .35, 21, mGalva, g, -.8, YH, 0, { aretes: false }); box(.9, .35, 21, mGalva, g, .8, YH, 0, { aretes: false });   // poutre du haut
      [-8, 0, 8].forEach(function (z) {   // chaînes d'isolateurs en V
        [-1, 1].forEach(function (s3) { var a2 = V(0, YH - .3, z + s3 * 1.4), b2 = V(0, HP - 4.6, z); barre(a2, b2, .06, mGalva, g); for (var q = 1; q < 7; q++) { var p = a2.clone().lerp(b2, q / 7); var d = cyl(.32, .32, .1, mIso, g, p.x, p.y, p.z, { seg: 10, aretes: false }); d.quaternion.setFromUnitVectors(V(0, 1, 0), b2.clone().sub(a2).normalize()); } });
        box(.8, .4, .8, mGalva, g, 0, HP - 4.6, z, { aretes: false });
      });
      [-1, 1].forEach(function (s4) { C.forEach(function (c) { box(1.6, .5, 1.6, mBeton2, g, c[0] * 3.6, .2, c[1] * 3.6, { aretes: false }); }); });
      return g;
    }
    PYX.forEach(pylone);
    var LIGNES = [];
    function portee(x1, y1, x2, y2, z, fl) { var m = (x1 + x2) / 2; return [V(x1, y1, z), V(m, Math.min(y1, y2) - fl, z), V(x2, y2, z)]; }
    [-8, 0, 8].forEach(function (z, j) {
      var pts = [V(-75 + (j - 1) * 1.8, 24, -6)];
      pts = pts.concat([V(-55, 24, z * .5 - 3), V(-30, HP - 4.8, z)]);
      var c1 = portee(-30, HP - 4.8, 5, HP - 4.8, z, 5), c2 = portee(5, HP - 4.8, 40, HP - 4.8, z, 5);
      pts = pts.concat([c1[1], V(5, HP - 4.8, z), c2[1], V(40, HP - 4.8, z), V(50, 14, z * .6), V(58 + (j - 1) * 2, 8.4, 0)]);
      LIGNES.push(tube(pts, .16, mFil, pLig, { n: 120 }));
    });

    /* ---------- Poste source (abaisseur) ---------- */
    var pPos = E.piece('poste', G);
    box(24, .3, 20, mp('mat', { color: 0x8f8c86, roughness: 1 }), pPos, 62, .15, 0, { aretes: false });   // gravier
    function transfo(x, z, sc) {
      box(5 * sc, 4.4 * sc, 3.6 * sc, mTransfo, pPos, x, .3 + 2.2 * sc, z);
      for (var f = 0; f < 6; f++) box(.25, 3.4 * sc, 3 * sc, mTransfo, pPos, x - 2.5 * sc - .4 - f * .45, .3 + 2.2 * sc, z, { aretes: false });
      cyl(.9 * sc, .9 * sc, 2.4 * sc, mTransfo, pPos, x + 1.2 * sc, .3 + 5.2 * sc, z - 1.2 * sc, { seg: 12 }).rotation.z = PI / 2;   // conservateur d'huile
      for (var q = -1; q <= 1; q++) cyl(.3, .45, 2.2 * sc, mIso, pPos, x + q * 1.4 * sc, .3 + 5.6 * sc, z + .6, { seg: 10 });
    }
    transfo(60, -3, 1); transfo(60, 4.5, .85);
    function portique(x) { [-7, 7].forEach(function (z) { box(.5, 11, .5, mGalva, pPos, x, 5.8, z); }); box(.5, .5, 14.5, mGalva, pPos, x, 11.2, 0); [-4, 0, 4].forEach(function (z) { cyl(.18, .25, 1.6, mIso, pPos, x, 10.2, z, { seg: 8 }); }); }
    portique(53); portique(70);
    [-4, 0, 4].forEach(function (z) { barre(V(53, 9.4, z), V(70, 9.4, z), .12, mAcier, pPos); });   // barres omnibus
    for (k = 0; k < 3; k++) { var sx2 = 66 + k * 1.2; box(.2, 2.4, .2, mGalva, pPos, sx2, 1.5, -6); box(.12, 1.6, .12, mAcier, pPos, sx2, 3.2, -6).rotation.z = .5; }   // sectionneurs
    box(5, 3.2, 4, mMur, pPos, 70, 1.9, 6.5); box(5.4, .3, 4.4, mToit, pPos, 70, 3.6, 6.5);   // bâtiment de commande
    for (k = 0; k < 13; k++) { box(.12, 2.6, .12, mGalva, pPos, 50 + k * 2, 1.3, 10, { aretes: false }); box(.12, 2.6, .12, mGalva, pPos, 50 + k * 2, 1.3, -10, { aretes: false }); }
    [10, -10].forEach(function (z) { var cl = box(24, 2.4, .05, mp('mat', { color: 0x9aa1a6, transparent: true, opacity: .35 }), pPos, 62, 1.4, z, { aretes: false, ombre: false }); cl.raycast = function () {}; });
    /* ---------- Distribution : poteaux de bois ---------- */
    var pPot = E.piece('poteaux', G), POX = [82, 104];
    POX.forEach(function (x) { cyl(.55, .7, 15, mBois, pPot, x, 7.5, 0, { seg: 10 }); box(.6, .6, 7, mBois, pPot, x, 14, 0); [-3, 0, 3].forEach(function (z) { cyl(.2, .25, 1, mIso, pPot, x, 14.8, z, { seg: 8 }); }); });
    var DIST = [];
    [-3, 0, 3].forEach(function (z, j) {
      var pts = [V(64 + (j - 1) * 1.6, 6, 0), V(72, 12, z * .5), V(82, 15.3, z), V(93, 13.8, z), V(104, 15.3, z)];
      DIST.push(tube(pts, .12, mFil, pPot, { n: 60 }));
    });

    /* ---------- Transformateur de rue ---------- */
    var pRue = E.piece('transfoRue', G);
    cyl(1.4, 1.4, 3.2, mGris, pRue, 104, 10.6, 1.7, { seg: 20 });
    cyl(1.5, 1.5, .3, mGris, pRue, 104, 12.3, 1.7, { seg: 20 });
    cyl(.18, .25, .9, mIso, pRue, 104, 12.9, 1.7, { seg: 8 });
    tube([V(104, 15.3, 0), V(104, 14, 1), V(104, 13.3, 1.7)], .1, mFil, pRue, { n: 8 });
    var BRANCH = [];
    [-.5, 0, .5].forEach(function (d) { BRANCH.push(tube([V(104.6, 10 + d, 2.8), V(112, 9 + d, 3.5), V(120.5, 10.4 + d * .6, 4)], .1, mFil, pRue, { n: 30 })); });

    /* ---------- Maison ---------- */
    var pMai = E.piece('maison', G);
    box(18, .6, 16, mBeton2, pMai, 130, .3, 2);
    box(18, 9, .6, mMur, pMai, 130, 5.1, -5.7); box(.6, 9, 16, mMur, pMai, 121.3, 5.1, 2); box(.6, 9, 16, mMur, pMai, 138.7, 5.1, 2);
    var murMai = box(18, 9, .6, mMur, pMai, 130, 5.1, 9.7);
    var fen = box(4, 3, .2, mp('verre'), pMai, 126, 5.6, 10.1, { aretes: false }); fen.userData.fen = true;
    var toitG = new T.Group(); pMai.add(toitG);
    box(1.4, 4, 1.4, mp('mat', { color: 0x8a4a3a, roughness: .9 }), toitG, 135, 14.5, 4);   // cheminée
    [-1, 1].forEach(function (s) { var t2 = box(20, .5, 10.2, mToitM, toitG, 130, 12.4, 2 + s * 4, {}); t2.rotation.x = s * .62; });
    var mCadre = mp('blanc');
    function fenetre(x, y, z, ry) { var g2 = new T.Group(); g2.position.set(x, y, z); g2.rotation.y = ry; pMai.add(g2); box(2.8, 2.4, .25, mCadre, g2, 0, 0, 0); box(2.4, 2, .3, mVerre, g2, 0, 0, 0, { aretes: false }); box(.12, 2, .32, mCadre, g2, 0, 0, 0, { aretes: false }); return g2; }
    fenetre(121, 5.6, -1, PI / 2); fenetre(121, 5.6, 6, PI / 2); fenetre(139, 5.6, 0, PI / 2); fenetre(139, 5.6, 6, PI / 2); fenetre(127, 5.6, -6, 0); fenetre(134, 5.6, -6, 0);
    var porteF = box(2.2, 4.6, .25, mPorte, pMai, 132, 3, 10.1); var marche = box(3.4, .5, 1.6, mBeton2, pMai, 132, .55, 11);
    box(6, .12, 24, mp('mat', { color: 0x9b968c, roughness: 1 }), dec, 131, .06, 22, { aretes: false });   // entrée de cour (gravier)
    box(.25, 3, .25, mGris, pMai, 120.8, 11, 4); cyl(.3, .2, .4, mGris, pMai, 120.8, 12.6, 4, { seg: 8 });   // mât de branchement et tête de mât
    var pPan = E.piece('panneau', G);
    box(2.2, 3.2, .6, mGris, pPan, 124, 4.6, -5);
    cyl(.45, .45, .5, mVerre, pPan, 120.5, 7.4, 4, { seg: 16 }).rotation.z = PI / 2; box(.3, 1.2, .9, mGris, pPan, 120.8, 7.4, 4);   // compteur
    var pCE = E.piece('chauffeeau', G);
    cyl(1.6, 1.6, 6, mBlanc, pCE, 134, 3.6, -3, { seg: 24 });
    var FILMAI = [];
    FILMAI.push(tube([V(121, 9.5, 4), V(121.6, 7, 0), V(123, 6, -4.6)], .1, mFil, pMai, { n: 16 }));
    FILMAI.push(tube([V(124.5, 3.4, -4.6), V(129, .9, -4), V(134, 1, -3)], .1, mFil, pMai, { n: 16 }));

    /* ---------- Rue et village (le poste alimente le quartier) ---------- */
    var mAsph = mp('mat', { color: 0x3b3e43, roughness: .9 });
    box(122, .1, 6, mAsph, dec, 97, .05, 30, { aretes: false });
    for (k = 0; k < 20; k++) box(2.2, .02, .2, mPoint, dec, 40 + k * 6, .12, 30, { aretes: false, ombre: false });
    function maisonette(x, z, ry, coul) {
      var g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; dec.add(g);
      box(9, 5, 7, mMur, g, 0, 2.5, 0);
      var mt = mp('mat', { color: coul, roughness: .8 });
      [-1, 1].forEach(function (s2) { var t3 = box(10, .35, 4.6, mt, g, 0, 6.1, s2 * 1.9); t3.rotation.x = s2 * .6; });
      box(1.4, 2.6, .15, mPorte, g, -2, 1.3, -3.55); box(2, 1.5, .15, mVerre, g, 1.8, 2.8, -3.55, { aretes: false });
      box(2, 1.5, .15, mVerre, g, 4.55, 2.8, 0, { aretes: false }).rotation.y = PI / 2;
      box(2.4, .08, 6, mp('mat', { color: 0x9b968c, roughness: 1 }), g, -2, .05, -6.5, { aretes: false });
      return g;
    }
    VILLE.forEach(function (m) { maisonette(m[0], m[1], m[2], m[3]); });
    /* ---------- Nuages ---------- */
    var mNuage = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), nuages = new T.Group(); G.add(nuages);
    [[-120, 70, -30], [-40, 78, 20], [30, 72, -40], [100, 80, 10], [150, 74, -25]].forEach(function (c, j) {
      var n = new T.Group(); n.position.set(c[0], c[1], c[2]); nuages.add(n);
      for (var q = 0; q < 5; q++) { var b = new T.Mesh(new T.IcosahedronGeometry(4 + (q * 37 + j * 11) % 4, 0), mNuage); b.position.set((q - 2) * 4.5, (q % 2) * 1.5, ((q * 7) % 3) - 1); b.scale.y = .65; b.raycast = function () {}; n.add(b); }
    });
    /* ---------- Plomberie du chauffe-eau ---------- */
    box(17, .1, 15, mp('mat', { color: 0xb08a5a, roughness: .7 }), pMai, 130, .65, 2, { aretes: false });   // plancher de bois
    [[133.3, 0x3a7bd5], [134.7, 0xd5473a]].forEach(function (c) {   // eau froide (bleu) et eau chaude (rouge)
      cyl(.16, .16, 3.2, mCuivre, pCE, c[0], 8.2, -3, { seg: 10, aretes: false });
      cyl(.2, .2, .35, mp('mat', { color: c[1] }), pCE, c[0], 7.2, -3, { seg: 10, aretes: false });
    });
    cyl(.18, .18, .8, mCuivre, pCE, 135.9, 5.6, -3, { seg: 8, aretes: false }).rotation.z = PI / 2;   // soupape T&P
    box(.4, .5, .4, mLaiton(), pCE, 136.3, 5.6, -3);
    cyl(.14, .14, 4.6, mCuivre, pCE, 136.4, 3.2, -3, { seg: 8, aretes: false });                   // tuyau d'évacuation de la soupape
    box(1, 1.4, .5, mGris, pCE, 137.2, 6.5, -5.2);                                                  // sectionneur 240 V
    tube([V(137.2, 5.8, -5.1), V(136.6, 6.9, -4.2), V(135.2, 6.8, -3.2)], .08, mFil, pCE, { n: 10 });
    /* écume à la sortie du tube d'aspiration */
    var mEcume = new T.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: .8 }), ecume = [];
    for (k = 0; k < 7; k++) { var e2 = new T.Mesh(new T.SphereGeometry(.6 + (k % 3) * .25, 8, 6), mEcume); e2.position.set(-55.5 + (k % 4) * 1.1, .25, -2 + (k * 1.3) % 4); e2.scale.y = .35; e2.raycast = function () {}; dec.add(e2); ecume.push(e2); }

    /* ---------- Flux : gouttes d'eau et points de courant ---------- */
    var flux = [];
    function ajouterFlux(courbes, mat, n, r, vit, depuis) {
      courbes.forEach(function (m, j) {
        var c = m.userData.courbe, ps = [];
        for (var q = 0; q < n; q++) { var s = new T.Mesh(new T.SphereGeometry(r, 8, 6), mat); s.raycast = function () {}; s.visible = false; G.add(s); ps.push({ m: s, u: q / n }); }
        flux.push({ c: c, ps: ps, vit: vit, depuis: depuis });
      });
    }
    ajouterFlux([cond], mGoutte, 14, .55, .25, 2);
    ajouterFlux([sortie], mGoutte, 8, .5, .3, 3);
    ajouterFlux([].concat(LIGNES), mPoint, 26, .42, .1, 6);
    ajouterFlux([].concat(DIST), mPoint, 12, .34, .14, 8);
    ajouterFlux([].concat(BRANCH, FILMAI), mPoint, 8, .28, .2, 9);

    /* ---------- Simulation ---------- */
    var demo = false, etape = 0, coupe = false, tps = 0, rot = 0;
    function majCoupe() {
      var c = coupe || (demo && [2, 3, 4, 10].indexOf(etape) >= 0);
      avant.forEach(function (m) { m.visible = !c; }); [cond, sortie].forEach(function (m) { m.material.transparent = c; m.material.opacity = c ? .32 : 1; m.material.depthWrite = !c; m.material.needsUpdate = true; }); murMai.visible = !c; fen.visible = !c; porteF.visible = !c; toitG.visible = !c;
      E.majContenu();
    }
    function frame(dt) {
      tps += dt;
      var tourne = demo ? etape >= 3 : true;
      rot += dt * (tourne ? 2.4 : 0);
      tur.rotation.y = rot; rotor.rotation.y = rot;
      eau.scale.y = 1 + .01 * Math.sin(tps);
      nuages.position.x = ((tps * .6 + 160) % 320) - 160;
      ecume.forEach(function (e3, j) { var on = demo ? etape >= 3 : true; e3.visible = on; e3.scale.setScalar(.8 + .3 * Math.sin(tps * 3 + j)); e3.scale.y *= .35; });
      flux.forEach(function (f) {
        var on = demo ? etape >= f.depuis : true;
        f.ps.forEach(function (p) {
          p.m.visible = on;
          if (!on) return;
          p.u = (p.u + dt * f.vit) % 1; f.c.getPointAt(p.u, p.m.position);
        });
      });
    }
    var sim = {
      actif: function () { return demo; },
      set: function (on, i) { demo = on; etape = on ? i : 0; majCoupe(); },
      setEtape: function (i) { etape = i; majCoupe(); },
      setCoupe: function (v) { coupe = v; majCoupe(); },
      setEcl: function () {},
      frame: frame,
      avancer: function (s) { for (var q = 0; q < s * 20; q++) frame(.05); },
      etat: function () { return { etape: etape, demo: demo, coupe: coupe }; }
    };
    /* ---------- Ancres d'étiquettes et cadres ---------- */
    var ancres = {
      kv13: V(-64 * S, 14 * S, 0), kv735: V(5 * S, (HP + 1) * S, 9 * S), kv25: V(93 * S, 16 * S, 4 * S), v240: V(112 * S, 11 * S, 4 * S)
    };
    E.root.updateMatrixWorld(true);
    E.pieces.forEach(function (g) {
      var b = new T.Box3().setFromObject(g), c = b.getCenter(V(0, 0, 0));
      var a = new T.Object3D(); a.position.copy(g.worldToLocal(c.clone().setY(b.max.y))); g.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    var cadres = {
      tout: cad([-150, 0, -42, 140, 30, 42]),
      reservoir: cad([-150, 0, -46, -86, 30, 46]),
      conduite: cad([-112, 0, -10, -66, 30, 10]),
      centrale: cad([-112, 0, -10, -52, 30, 10]),
      turbine: cad([-79, 0, -8, -61, 9, 7]),
      alternateur: cad([-80, 6, -8, -60, 16, 8]),
      elevateur: cad([-92, 12, -12, -60, 26, 4]),
      lignes: cad([-50, 0, -14, 60, 30, 14]),
      poste: cad([48, 0, -10, 76, 14, 10]),
      distribution: cad([62, 0, -8, 110, 18, 8]),
      rue: cad([96, 4, -4, 124, 18, 8]),
      maison: cad([118, 0, -8, 142, 16, 12])
    };
    return { G: G, sim: sim, cadres: cadres, ancres: ancres, S: S };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
