/* =====================================================================
   Ventilation3D.scene (Fournaise à air chaud 3D) — fournaise au mazout
   verticale (module 5, section 5.4 du livre C9) : retour d'air, filtre,
   ventilateur à 3 vitesses, chambre de combustion et échangeur (tambour),
   brûleur au mazout et protectorelais R8184G, plénum, limiteur-régulateur
   de ventilateur L4064 et sa sonde, conduits d'air chaud, tuyau de fumée,
   régulateur de tirage et cheminée.
   Unités : pouces (échelle G). Aucune marque.
   Simulation : température du plénum (°F) et logique du L4064 :
   ventilateur ON 125 °F / OFF 100 °F, limite 200 °F (referme à 175 °F).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI, S = .2, ELEC = C3.ELEC, angT;
    var G = new T.Group(); G.scale.setScalar(S); E.root.add(G);
    function mp(type, props) { var m = E.matPropre(type), k; for (k in (props || {})) { if (k === 'color' || k === 'emissive') m[k] = new T.Color(props[k]).convertSRGBToLinear(); else m[k] = props[k]; } return m; }
    function M(geo, mat, par, o) { o = o || {}; if (typeof mat === 'string') return E.mesh(geo, mat, par, o); o.mat = mat; return E.mesh(geo, 'x', par, o); }
    function box(w, h, d, mat, par, x, y, z, o) { var m = M(new T.BoxGeometry(w, h, d), mat, par, o); m.position.set(x, y, z); return m; }
    function cyl(r1, r2, h, mat, par, x, y, z, o) { var m = M(new T.CylinderGeometry(r1, r2, h, (o && o.seg) || 28, 1, !!(o && o.ouvert)), mat, par, o); m.position.set(x, y, z); return m; }
    function cylX(r, l, mat, par, x, y, z, o) { var m = cyl(r, r, l, mat, par, x, y, z, o); m.rotation.z = PI / 2; return m; }
    function cylZ(r, l, mat, par, x, y, z, o) { var m = cyl(r, r, l, mat, par, x, y, z, o); m.rotation.x = PI / 2; return m; }
    function tube(pts, r, mat, par, o) { var c = new T.CatmullRomCurve3(pts); var m = M(new T.TubeGeometry(c, (o && o.n) || 40, r, 10, false), mat, par, Object.assign({ aretes: false }, o || {})); m.userData.courbe = c; return m; }
    function dbl(m) { m.material = m.material.clone(); m.material.side = T.DoubleSide; return m; }

    /* ---------- Matières ---------- */
    var mCaisse = mp('mat', { color: 0xc8b48c, roughness: .5, metalness: .15 }), mTole = mp('galva'), mAcier = mp('acier'), mFonce = mp('mat', { color: 0x30353b, roughness: .5, metalness: .5 });
    var mRefr = mp('refract'), mTambour = mp('mat', { color: 0x4b5157, roughness: .55, metalness: .6 }), mBrul = mp('mat', { color: 0x3b4d5f, roughness: .45, metalness: .3 });
    var mRouge = mp('rouge'), mNoir = mp('noir'), mBlanc = mp('blanc'), mGris = mp('gris'), mCuivre = mp('cuivre'), mLaiton = mp('laiton');
    var mFiltre = mp('mat', { color: 0xe8e1c8, roughness: .95 }), mBrique = mp('mat', { color: 0x9a4a35, roughness: .95 }), mSol = mp('beton', { color: 0xb3afa6 });
    var mMur = mp('mat', { color: 0xe6e0d2, roughness: .9 });
    var avant = [];   // pièces cachées par « Coupe »
    var W = 22, D = 30, H = 48, FZ = D / 2;

    /* ---------- Sous-sol : plancher de béton et mur ---------- */
    var dec = new T.Group(); G.add(dec);
    box(150, 2, 90, mSol, dec, 10, -1, -5, { aretes: false });
    box(150, 90, 2, mMur, dec, 10, 44, -50, { aretes: false });

    /* ---------- Carrosserie (caissons) ---------- */
    var pCar = E.piece('carrosserie', G);
    box(W, 1, D, mTole, pCar, 0, .5, 0);                                    // base
    avant.push(box(1, H, D, mCaisse, pCar, W / 2 - .5, H / 2, 0));          // côté droit (enlevé en coupe)
    var cg = box(1, H, D, mCaisse, pCar, -W / 2 + .5, H / 2 + 9, 0); cg.scale.y = (H - 18) / H; cg.position.y = 18 + (H - 18) / 2;   // côté gauche (au-dessus du retour)
    box(W, H, 1, mCaisse, pCar, 0, H / 2, -FZ + .5);                        // arrière
    box(W, 1, D, mTole, pCar, 0, 19, 0);                                    // cloison ventilateur / échangeur
    var pAvH = box(W, H - 20, 1, mCaisse, pCar, 0, 20 + (H - 20) / 2, FZ - .5); avant.push(pAvH);   // panneau avant haut
    var pAvB = box(W, 18, 1, mCaisse, pCar, 0, 10, FZ - .5); avant.push(pAvB);                       // porte du ventilateur
    [6, 14].forEach(function (y) { for (var k = 0; k < 6; k++) avant.push(box(5, .5, .3, mFonce, pCar, -5 + (k % 2) * 10, y + (k >> 1) * 1.2 - 1, FZ + .1, { aretes: false })); });   // persiennes
    box(W + .4, .6, D + .4, mCaisse, pCar, 0, H, 0);

    /* ---------- Retour d'air et filtre ---------- */
    var pRet = E.piece('retour', G);
    box(14, 1, 22, mTole, pRet, -18, 2, 0); box(14, 1, 22, mTole, pRet, -18, 18, 0);
    box(14, 17, 1, mTole, pRet, -18, 10, -11);
    var retAv = box(14, 17, 1, mTole, pRet, -18, 10, 11); avant.push(retAv);
    box(6, 50, 22, mTole, pRet, -22, 43, 0);   // colonne de retour (vers les grilles des pièces)
    var retAvCol = box(6.2, 50, .3, mTole, pRet, -22, 43, 11.1); avant.push(retAvCol);
    var pFil = E.piece('filtre', G);
    box(1.4, 16, 21, mFiltre, pFil, -11.8, 10, 0);
    for (var k = 0; k < 14; k++) box(1.6, 15.4, .25, mp('mat', { color: 0xcfc6a6 }), pFil, -11.8, 10, -9.5 + k * 1.45, { aretes: false });
    box(1.8, 16.6, .5, mFonce, pFil, -11.8, 10, 10.6); box(1.8, 16.6, .5, mFonce, pFil, -11.8, 10, -10.6);
    var filSale = box(1.65, 15.4, 20.4, mp('mat', { color: 0x6a5a45, roughness: 1, transparent: true, opacity: .85 }), pFil, -11.8, 10, 0, { aretes: false }); filSale.visible = false;

    /* ---------- Ventilateur (souffleur) ---------- */
    var pVen = E.piece('ventilateur', G);
    var vol = dbl(cylX(6.4, 11, mTole, pVen, 0, 9.5, 1, { ouvert: true, seg: 36 }));
    [-5.5, 5.5].forEach(function (x) { var f = dbl(M(new T.RingGeometry(3.2, 6.4, 36), mTole, pVen, { aretes: false })); f.rotation.y = PI / 2; f.position.set(x, 9.5, 1); });
    box(11, 4, 7, mTole, pVen, 0, 16.5, 3.5);    // bouche de sortie vers l'échangeur
    var roue = new T.Group(); roue.position.set(0, 9.5, 1); pVen.add(roue);
    for (k = 0; k < 30; k++) { var a = k * 2 * PI / 30, b = box(9.6, 1.4, .18, mAcier, roue, 0, Math.cos(a) * 4.6, Math.sin(a) * 4.6, { aretes: false }); b.rotation.x = -a + .5; }
    [-4.8, 4.8].forEach(function (x) { var an = dbl(M(new T.RingGeometry(3.8, 5.3, 30), mAcier, roue, { aretes: false })); an.rotation.y = PI / 2; an.position.x = x; });
    cylX(.9, 10, mAcier, roue, 0, 0, 0, { seg: 12 });
    var pMot = E.piece('moteur', G);
    cylX(3, 5.5, mFonce, pMot, 0, 9.5, 1, { seg: 24 });   // moteur à entraînement direct, dans la roue
    cylX(3.1, .4, mGris, pMot, 2.9, 9.5, 1, { seg: 24 }); cylX(3.1, .4, mGris, pMot, -2.9, 9.5, 1, { seg: 24 });
    box(1.6, 2.4, 1.2, mGris, pMot, 6.8, 12.5, 6);   // condensateur
    var FILS = [[0x15171a, 'HI'], [0x2b62c8, 'MED'], [0xc0392b, 'LO'], [0xf2f2f2, 'N']];
    FILS.forEach(function (f, j) { tube([V(3.2, 10.5 + j * .3, 1.5), V(6, 13.5 + j * .3, 4), V(9, 16 + j * .4, 8 + j * .5)], .16, mp('mat', { color: f[0] }), pMot, { n: 16 }); });
    box(2.6, 3, 3, mGris, pMot, 9.6, 16.5, 9.5);   // boîte de jonction

    if (!ELEC) {
    /* ---------- Échangeur : chambre de combustion et tambour ---------- */
    var pEch = E.piece('echangeur', G);
    function demi(r, h, mat, y, avantMoitie) { var m = dbl(M(new T.CylinderGeometry(r, r, h, 20, 1, true, avantMoitie ? -PI / 2 : PI / 2, PI), mat, pEch, { aretes: false })); m.position.set(0, y, 2); if (avantMoitie) avant.push(m); return m; }
    demi(6.4, 10, mTambour, 25.5, false); demi(6.4, 10, mTambour, 25.5, true); demi(5.6, 9.6, mRefr, 25.5, false); demi(5.6, 9.6, mRefr, 25.5, true);
    var fond = dbl(M(new T.CircleGeometry(6.4, 32), mRefr, pEch, { aretes: false })); fond.rotation.x = -PI / 2; fond.position.set(0, 20.6, 2);
    cyl(4, 4, 4, mTambour, pEch, 0, 32.5, 0, { seg: 24 });     // col
    cylZ(7, 22, mTambour, pEch, 0, 39.5, -2, { seg: 32 });   // tambour (échangeur de chaleur)
    cylZ(7.15, .6, mFonce, pEch, 0, 39.5, 9, { seg: 32 }); cylZ(7.15, .6, mFonce, pEch, 0, 39.5, -13, { seg: 32 });
    box(3, 3, 1.2, mFonce, pEch, 0, 39.5, 9.6);   // trappe de ramonage
    /* flamme (visible quand le brûleur est en marche) */
    var flamme = new T.Group(); flamme.position.set(0, 25.5, 8); G.add(flamme);
    var mFl1 = new T.MeshBasicMaterial({ color: new T.Color(0xff8a1f), transparent: true, opacity: .85 }), mFl2 = new T.MeshBasicMaterial({ color: new T.Color(0xffe066), transparent: true, opacity: .9 });
    var fl1 = new T.Mesh(new T.ConeGeometry(2.6, 10, 18, 1, true), mFl1); fl1.rotation.x = -PI / 2; fl1.position.z = -5; flamme.add(fl1);
    var fl2 = new T.Mesh(new T.ConeGeometry(1.3, 6, 14, 1, true), mFl2); fl2.rotation.x = -PI / 2; fl2.position.z = -3; flamme.add(fl2);
    fl1.raycast = fl2.raycast = function () {};
    var lueur = new T.PointLight(0xff8a3a, 0, 40, 2); lueur.position.set(0, 25.5, 3); G.add(lueur);

    /* ---------- Brûleur au mazout et protectorelais ---------- */
    var pBru = E.piece('bruleur', G), BZ = FZ + 5;
    cylZ(2, 11, mBrul, pBru, 0, 25.5, FZ - 1, { seg: 20 });      // tube de souffle (entre dans la chambre)
    cylX(4.2, 6, mBrul, pBru, 0, 25.5, BZ, { seg: 28 });          // corps (ventilateur du brûleur)
    cylX(3.1, 5, mFonce, pBru, 5.5, 25.5, BZ, { seg: 24 });       // moteur
    box(3.4, 4.4, 4.6, mGris, pBru, -5.2, 25, BZ);                // pompe
    tube([V(-5.2, 22.5, BZ), V(-5.2, 18, BZ + 1), V(-8, 3, BZ + 3)], .25, mCuivre, pBru, { n: 16 });   // conduite de mazout
    box(6, 2.4, 5, mFonce, pBru, 0, 30.6, BZ);                    // transformateur d'allumage
    var pPro = E.piece('protectorelais', G);
    box(4.4, 4.6, 2.6, mp('mat', { color: 0x5a6068, roughness: .5 }), pPro, 0, 34.4, BZ + 1);
    var bRearm = cylZ(.45, .6, mRouge, pPro, 1.3, 35.6, BZ + 2.5, { seg: 12 });
    [[0x15171a], [0xf2f2f2], [0xe67e22]].forEach(function (c, j) { tube([V(-1.2 + j * .9, 32, BZ + 1.5), V(-1.6 + j * 1.2, 30, BZ + 3), V(2 + j, 28, BZ + 3.2)], .13, mp('mat', { color: c[0] }), pPro, { n: 10 }); });

    }
    /* ---------- Plénum, L4064 et conduits ---------- */
    var pPle = E.piece('plenum', G);
    box(W, 14, 1, mTole, pPle, 0, H + 7, -FZ + .5); box(1, 14, D, mTole, pPle, -W / 2 + .5, H + 7, 0); box(W, 1, D, mTole, pPle, 0, H + 14, 0);
    var pleAv = box(W, 14, 1, mTole, pPle, 0, H + 7, FZ - .5); avant.push(pleAv);
    if (!ELEC) {
    var pL = E.piece('l4064', G), LX = -5, LY = H + 7;
    box(5, 6, 2.4, mGris, pL, LX, LY, FZ + 1.2);
    var cadran = dbl(M(new T.CircleGeometry(1.9, 36), mBlanc, pL, { aretes: false })); cadran.position.set(LX, LY + .4, FZ + 2.45);
    /* les trois aiguilles de réglage : OFF 100 °F (bleu), ON 125 °F (vert), LIMITE 200 °F (rouge) */
    angT = function (t) { return PI * 1.25 - (t - 50) / 200 * PI * 1.5; };   // 50 à 250 °F sur 270°
    [[100, 0x2b62c8], [125, 0x2e9d55], [200, 0xc0392b]].forEach(function (r) { var g = new T.Group(); g.position.set(LX, LY + .4, FZ + 2.5); g.rotation.z = angT(r[0]) - PI / 2; pL.add(g); box(.22, 1.6, .08, mp('mat', { color: r[1] }), g, 0, .8, 0, { aretes: false }); });
    var aiguille = new T.Group(); aiguille.position.set(LX, LY + .4, FZ + 2.6); pL.add(aiguille);
    box(.12, 1.7, .06, mNoir, aiguille, 0, .85, 0, { aretes: false }); cyl(.22, .22, .1, mNoir, aiguille, 0, 0, 0, { seg: 10 }).rotation.x = PI / 2;
    cylZ(.35, 10, mAcier, pL, LX, LY, FZ - 5, { seg: 10 });   // sonde bimétallique dans le plénum
    box(1, .6, .4, mBlanc, pL, LX + 1.6, LY - 2.1, FZ + 2.45);   // commutateur AUTO / MANUEL
    }
    var pCon = E.piece('conduits', G);
    box(46, 9, 16, mTole, pCon, W / 2 + 23, H + 8, 0);   // conduit principal
    [24, 40, 54].forEach(function (x) {
      cyl(3, 3, 22, mTole, pCon, x, H + 23, 0, { seg: 20 });
      box(8, .6, 8, mFonce, pCon, x, H + 34.3, 0); for (var q = 0; q < 5; q++) box(7, .7, .3, mGris, pCon, x, H + 34.7, -2.8 + q * 1.4, { aretes: false });   // bouche d'air
    });
    var conAv = box(46, 9, .3, mTole, pCon, W / 2 + 23, H + 8, 8.2); conAv.visible = true;

    if (!ELEC) {
    /* ---------- Tuyau de fumée, régulateur de tirage, cheminée ---------- */
    var pFum = E.piece('fumee', G);
    tube([V(0, 39.5, -13), V(0, 39.5, -20), V(0, 44, -27), V(0, 58, -30), V(0, 62, -38)], 2.6, mFonce, pFum, { n: 30 });
    var pTir = E.piece('tirage', G);
    cylX(2.6, 4, mFonce, pTir, 2.5, 52, -29.5, { seg: 18 });
    var volet = new T.Group(); volet.position.set(4.6, 52, -29.5); pTir.add(volet);
    cylX(2.4, .2, mLaiton, volet, 0, 0, 0, { seg: 18 }); box(.2, .4, 3, mFonce, volet, .3, 1.6, 0, { aretes: false });
    var pChe = E.piece('cheminee', G);
    box(14, 90, 10, mBrique, pChe, 0, 44, -44);
    for (k = 0; k < 22; k++) box(14.2, .25, 10.2, mp('mat', { color: 0xb8a48a }), pChe, 0, 2 + k * 4, -44, { aretes: false, ombre: false });

    }
    /* ---------- Fournaise électrique : éléments, séquenceur, bornier ---------- */
    var ELEM = [], contacts = [], dels = {};
    if (ELEC) {
      var pEl = E.piece('elements', G), mCer = mp('ceram', { color: 0xf1ece0 });
      box(W - 2, .6, D - 4, mTole, pEl, 0, 21.5, 0); box(W - 2, .6, D - 4, mTole, pEl, 0, 41, 0);
      [-8.5, 8.5].forEach(function (x) { var pa = box(.5, 19, D - 4, mTole, pEl, x, 31, 0); if (x > 0) avant.push(pa); });
      [24.5, 30.5, 36.5].forEach(function (y, i) {
        var pts = [], n = 260;
        for (var q = 0; q <= n; q++) { var u = q / n, a = u * 2 * PI * 34; pts.push(V(-7 + u * 14, y + Math.cos(a) * .9, Math.sin(a) * .9 + (Math.floor(u * 3) - 1) * 7)); }
        var mEl = mp('mat', { color: 0x8a8f94, roughness: .4, metalness: .6, emissive: 0x000000 });
        var serp = M(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 900, .16, 6, false), mEl, pEl, { aretes: false });
        for (var r = -1; r <= 1; r++) for (var c = 0; c < 4; c++) cyl(.35, .35, 2.4, mCer, pEl, -6 + c * 4, y, r * 7, { seg: 8, aretes: false }).rotation.x = PI / 2;
        box(1.6, 1, 1.2, mp('mat', { color: 0xd9d9d9, roughness: .4, metalness: .5 }), pEl, 7.8, y + 1.6, -11);   // limite de l'élément
        ELEM.push({ mesh: serp, mat: mEl, on: false });
      });
      var pBoi = E.piece('boite', G), BX = 0, BY = H - 5, BZ = FZ + .6;
      box(16, 7, 1.2, mGris, pBoi, BX, BY, BZ);
      var pSeq = E.piece('sequenceur', G);
      box(4.2, 3.4, 1.4, mp('mat', { color: 0x2f3a47, roughness: .5 }), pSeq, BX - 4.5, BY + .8, BZ + 1);
      for (var q2 = 0; q2 < 3; q2++) { var ct = box(.8, .5, .3, mLaiton, pSeq, BX - 5.8 + q2 * 1.3, BY - 1.6, BZ + 1, { aretes: false }); ct.userData.z0 = BZ + .75; contacts.push(ct); }
      var pBor = E.piece('bornier', G);
      box(7, 1.4, .8, mp('mat', { color: 0x1f2328 }), pBor, BX + 3.4, BY - 1.8, BZ + 1);
      ['Rh', 'Rc', 'W1', 'W2', 'W3', 'G', 'Y', 'C'].forEach(function (n, j) { cyl(.3, .3, .3, mLaiton, pBor, BX + .5 + j * .85, BY - 1.8, BZ + 1.5, { seg: 8, aretes: false }).rotation.x = PI / 2; });
      box(3, 2.4, 2, mp('mat', { color: 0x3b4148 }), pBor, BX + 4, BY + 1.4, BZ + 1.2);   // transformateur 24 V
      dels.vert = new T.Mesh(new T.SphereGeometry(.35, 12, 8), new T.MeshBasicMaterial({ color: 0x1d3a26 })); dels.vert.position.set(BX + 6.6, BY - 1.8, BZ + 1.5); pBor.add(dels.vert);
      [0x15171a, 0xc0392b, 0x2b62c8].forEach(function (c, j) { tube([V(BX - 4 + j, BY - 1, BZ + 1), V(BX - 3 + j * 2, BY - 5, BZ - 3), V(-6 + j * 3, 36.5 - j * 6, -12)], .14, mp('mat', { color: c }), pBoi, { n: 16 }); });
    }
    /* ---------- Thermostat (au mur) ---------- */
    var pThe = E.piece('thermostat', G);
    box(4, 5, 1.2, mBlanc, pThe, 34, 40, -48.4);
    var ecran = box(2.6, 1.6, .2, new T.MeshBasicMaterial({ color: 0x223040 }), pThe, 34, 40.8, -47.7, { aretes: false });
    tube([V(34, 37.5, -48.6), V(30, 30, -48.8), V(14, 22, -48.8), V(6, 30, -40)], .12, mp('mat', { color: 0xd9d4c4 }), pThe, { n: 20 });

    /* ---------- Flux : air et fumées ---------- */
    var mAirF = new T.MeshBasicMaterial({ color: 0x5aa9e6 }), mAirC = new T.MeshBasicMaterial({ color: 0xff8a3a }), mFum = new T.MeshBasicMaterial({ color: 0x8a8f96, transparent: true, opacity: .7 });
    var C_RET = new T.CatmullRomCurve3([V(-22, 66, 4), V(-22, 30, 4), V(-19, 10, 2), V(-12, 10, 1), V(-6, 10, 1), V(0, 12, 4)]);
    var C_CH1 = new T.CatmullRomCurve3([V(0, 16, 4), V(-8, 22, 9), V(-8, 32, 9), V(-5, 46, 8), V(-2, 54, 4), V(10, 56, 2), V(24, 56, 2), V(24, 70, 0), V(24, 82, 0)]);
    var C_CH2 = new T.CatmullRomCurve3([V(0, 16, 4), V(8, 22, 9), V(8, 32, 9), V(5, 46, 8), V(4, 54, 3), V(20, 56, 2), V(40, 56, 2), V(40, 70, 0), V(40, 82, 0)]);
    var C_CH3 = new T.CatmullRomCurve3([V(0, 16, 4), V(-7, 24, -8), V(6, 34, -11), V(6, 46, -8), V(8, 54, 0), V(30, 56, -2), V(54, 56, -2), V(54, 70, 0), V(54, 82, 0)]);
    var C_FUM = new T.CatmullRomCurve3([V(0, 25.5, 6), V(0, 26, -1), V(0, 33, 0), V(0, 39.5, 6), V(0, 39.5, -13), V(0, 39.5, -20), V(0, 44, -27), V(0, 58, -30), V(0, 64, -44), V(0, 92, -44)]);
    var FLUX = [];
    function flux(c, mat, n, r, vit, quoi) { for (var q = 0; q < n; q++) { var s = new T.Mesh(new T.SphereGeometry(r, 8, 6), mat); s.raycast = function () {}; G.add(s); FLUX.push({ s: s, c: c, u: q / n, v: vit, quoi: quoi }); } }
    flux(C_RET, mAirF, 22, 1.1, .12, 'air'); flux(C_CH1, mAirC, 24, 1.1, .12, 'air'); flux(C_CH2, mAirC, 24, 1.1, .12, 'air'); flux(C_CH3, mAirC, 24, 1.1, .12, 'air'); if (!ELEC) flux(C_FUM, mFum, 18, 1.2, .16, 'fumee');

    /* ---------- Simulation ---------- */
    var ON = 125, OFF = 100, LIM = 200, DIFF = 25;
    var st = { T: 70, dem: false, filtre: false, brul: false, vent: false, lim: false, manuel: false, s: 0, clim: false, e1: false, e23: false, haute: false };
    var demo = false, etape = 0, coupe = false, tps = 0;
    var COUPE_ETAPES = ELEC ? [1, 2, 4, 5, 6, 7] : [1, 2, 3, 4, 5, 6];
    function majCoupe() { var c = coupe || (demo && COUPE_ETAPES.indexOf(etape) >= 0); avant.forEach(function (m) { m.visible = !c; }); }
    function logique() {
      if (ELEC) {
        if (st.T >= 170) st.lim = true; else if (st.lim && st.T <= 140) st.lim = false;
        var s = st.s;   // séquenceur : le premier contact ferme en premier et ouvre en dernier
        if (s > .15) st.v1 = true; else if (s < .04) st.v1 = false;
        if (s > .45) st.e1 = true; else if (s < .33) st.e1 = false;
        if (s > .8) st.e23 = true; else if (s < .62) st.e23 = false;
        st.haute = st.clim; st.vent = st.v1 || st.clim;
        st.brul = (st.e1 || st.e23) && !st.lim; return;
      }
      if (st.T >= LIM) st.lim = true; else if (st.lim && st.T <= LIM - DIFF) st.lim = false;
      st.brul = st.dem && !st.lim;
      if (st.T >= ON) st.vent = true; else if (st.T <= OFF) st.vent = false;
    }
    var INIT = C3.textes.ETAPES.map(function (e) { return e.init || null; });
    function initEtape(i) { var I = INIT[i]; if (!I) return; st.T = I.T; st.dem = I.dem; st.filtre = !!I.filtre; st.vent = !!I.vent; st.lim = false; st.s = I.s || 0; st.clim = !!I.clim; st.v1 = st.e1 = st.e23 = false; logique(); }
    var sim = {
      actif: function () { return demo; },
      set: function (on, e) { demo = on; etape = e || 0; if (on) initEtape(etape); majCoupe(); },
      setEtape: function (e) { etape = e; initEtape(e); majCoupe(); },
      setCoupe: function (c) { coupe = c; majCoupe(); },
      demande: function (v) { st.dem = v; if (v) st.clim = false; logique(); },
      clim: function (v) { st.clim = v; if (v) st.dem = false; logique(); },
      filtre: function (v) { st.filtre = v; },
      st: st,
      frame: function (dt) {
        tps += dt;
        var pas = Math.min(dt, .1) * 1.6;   // temps accéléré
        var chauffe, k = st.vent ? (st.filtre ? .035 : (st.haute ? .22 : .17)) : .03;
        if (ELEC) {
          st.s = Math.max(0, Math.min(1, st.s + (st.dem ? 1 / 13 : -1 / 20) * pas));
          logique();
          chauffe = st.lim ? 0 : (st.e1 ? 4.5 : 0) + (st.e23 ? 9 : 0);
        } else chauffe = st.brul ? 16 : 0;
        st.T += (chauffe - k * (st.T - 68)) * pas; logique();
        if (ELEC) {
          ELEM.forEach(function (el, j) { var on = !st.lim && (j === 0 ? st.e1 : st.e23); var cible = on ? 1 : 0; el.g = (el.g || 0) + (cible - (el.g || 0)) * Math.min(1, dt * 1.5); el.mat.emissive.setRGB(1 * el.g, .28 * el.g, .05 * el.g); el.mat.color.setRGB(.27 + .5 * el.g, .28, .29 - .1 * el.g); });
          contacts.forEach(function (ct, j) { var f = [st.v1, st.e1, st.e23][j]; ct.material = f ? mCuivre : mLaiton; ct.position.z = ct.userData.z0 + (f ? 0 : .35); });
          dels.vert.material.color.setHex(st.dem ? 0x3ecf7a : 0x1d3a26);
        }
        filSale.visible = st.filtre;
        var flam = st.brul && !ELEC; if (!ELEC) { flamme.visible = flam; lueur.intensity = flam ? 1.6 + .4 * Math.sin(tps * 23) : 0;
        if (flam) { var f = 1 + .08 * Math.sin(tps * 31) + .05 * Math.sin(tps * 17); fl1.scale.set(f, f * (1 + .06 * Math.sin(tps * 13)), f); fl2.scale.setScalar(2 - f); } }
        if (st.vent) roue.rotation.x -= dt * (st.filtre ? 14 : (st.haute ? 26 : 18));
        if (!ELEC) { volet.rotation.z = st.brul ? -.35 - .05 * Math.sin(tps * 3) : 0; aiguille.rotation.z = angT(Math.max(50, Math.min(250, st.T))) - PI / 2; }
        ecran.material.color.setHex(st.dem ? 0xe67e22 : (st.clim ? 0x2b62c8 : 0x223040));
        var air = st.vent ? (st.filtre ? .35 : (st.haute ? 1.4 : 1)) : 0;
        FLUX.forEach(function (p) {
          var on = p.quoi === 'air' ? air > 0 : st.brul;
          p.s.visible = on; if (!on) return;
          p.u = (p.u + p.v * dt * (p.quoi === 'air' ? air : 1)) % 1;
          p.s.position.copy(p.c.getPointAt(p.u));
        });
      },
      avancer: function (n) { for (var i = 0; i < n * 30; i++) this.frame(1 / 30); },
      etat: function () { return { T: Math.round(st.T), dem: st.dem, brul: st.brul, vent: st.vent, lim: st.lim, filtre: st.filtre, s: st.s, e1: st.e1, e23: st.e23, clim: st.clim }; }
    };
    majCoupe();
    E.root.updateMatrixWorld(true);
    E.pieces.forEach(function (g) {
      var b = new T.Box3().setFromObject(g), c = b.getCenter(V(0, 0, 0));
      var a = new T.Object3D(); a.position.copy(g.worldToLocal(c.clone().setY(b.max.y))); g.add(a); g.userData.ancre = a;
    });
    function cad(a) { return a.map(function (v) { return v * S; }); }
    return {
      sim: sim,
      cadres: {
        tout: cad([-30, 0, -50, 62, 92, 20]),
        air: cad([-28, 0, -18, 60, 86, 20]),
        bruleur: cad([-10, 18, 4, 10, 38, 26]),
        l4064: cad([-12, 46, 6, 4, 66, 20]),
        fournaise: cad([-26, 0, -18, 14, 64, 22]),
        filtre: cad([-28, 0, -14, 4, 22, 14]),
        elements: cad([-12, 18, -10, 12, 44, 18]),
        boite: cad([-10, 36, 8, 10, 52, 22])
      }
    };
  }
  C3.scene = Object.freeze({ construire: construire });
})(Ventilation3D);
