/* =====================================================================
   Thermopompe3D.pieces — thermopompe murale « mini-split » (modèle GÉNÉRIQUE,
   aucune marque) : unité extérieure, lignes de réfrigérant isolées qui
   traversent le mur, unité intérieure murale. Décor : mur coupé, dalle, sol.
   Unités : 1 unité ≈ 5 cm (proportions simplifiées pour l'enseignement ;
   les tubes sont grossis pour rester lisibles).
   Repère : X = perpendiculaire au mur (extérieur du côté −X, intérieur +X),
   Y = vertical, Z = le long du mur. Le mur occupe −3 ≤ x ≤ 0, z ≤ 0.
   Chaque pièce : groupe E.piece(id) ; trajet d'éclatement userData.chemin =
   [[début, fin, dx, dy, dz], …] (t de 0 à 1, déplacements cumulés).
   Les trajets du réfrigérant (mod.circuit) servent aussi au cycle animé.
   ===================================================================== */
var Thermopompe3D = (typeof Thermopompe3D !== 'undefined') ? Thermopompe3D : {};
(function (C3) {
  'use strict';

  /* ---------- Fiches (nom québécois, terme anglais, rôle, valeur typique) ---------- */
  var FICHES = {
    boitierExt: { nom: "Boîtier de l'unité extérieure", en: 'outdoor unit cabinet', court: 'Unité extérieure',
      role: "Tôle peinte qui protège les pièces. Le compresseur, la vanne 4 voies et le détendeur sont dans la partie de droite. Le ventilateur et le serpentin sont à gauche." },
    serpentinExt: { nom: 'Serpentin extérieur', en: 'outdoor coil', court: 'Serpentin extérieur',
      role: "Tubes de cuivre pris dans des ailettes d'aluminium. En climatisation, c'est le condenseur : il envoie la chaleur dehors. En chauffage, c'est l'évaporateur : il prend la chaleur de l'air dehors (il peut givrer)." },
    ventExt: { nom: 'Ventilateur hélicoïdal', en: 'propeller fan', court: 'Ventilateur',
      role: "Il pousse l'air extérieur à travers le serpentin. Il s'arrête pendant le dégivrage." },
    moteurVent: { nom: 'Moteur du ventilateur extérieur', en: 'outdoor fan motor', court: 'Moteur du ventilateur',
      role: "Moteur qui change de vitesse. La carte électronique de l'unité extérieure le commande, selon la pression et la température." },
    compresseur: { nom: 'Compresseur rotatif (inverter)', en: 'rotary compressor', court: 'Compresseur',
      role: "Le cœur du système. Il aspire le gaz à basse pression et le renvoie en gaz très chaud à haute pression. Sa vitesse change selon le besoin (inverter). Sa plaque indique le réfrigérant, la tension et le courant." },
    vanne4: { nom: "Vanne d'inversion 4 voies", en: 'reversing valve (4-way valve)', court: 'Vanne 4 voies',
      role: "Dedans, une pièce qui glisse (le tiroir) change le sens du réfrigérant dans les serpentins : climatisation ou chauffage (et dégivrage). Une bobine électrique (solénoïde) la commande; c'est la pression du réfrigérant qui la fait glisser.",
      val: 'Bobine alimentée en chauffage sur la plupart des appareils (vérifier selon le fabricant)' },
    accumulateur: { nom: 'Accumulateur de succion', en: 'suction accumulator', court: 'Accumulateur',
      role: "Réservoir placé juste avant le compresseur, du côté où il aspire. Il retient le liquide qui pourrait revenir (au démarrage, au dégivrage). Ainsi, le compresseur n'aspire que du gaz." },
    detendeur: { nom: 'Détendeur électronique (EEV)', en: 'electronic expansion valve', court: 'Détendeur (EEV)',
      role: "Une petite aiguille (pointeau) bougée par un moteur pas à pas, que la carte commande. C'est ici que la pression tombe : le liquide à haute pression devient un mélange froid à basse pression. Dans un mini-split, il est dans l'unité extérieure." },
    vanneLiquide: { nom: 'Vanne de service – ligne de liquide', en: 'liquid line service valve', court: 'Vanne de service (liquide)',
      role: "Vanne d'arrêt sur la petite ligne. Elle sert à garder le réfrigérant enfermé dans l'unité extérieure (récupération, entretien). Raccord évasé (flare).",
      val: 'Tube 1/4 po (6,35 mm) · évasement à 45°' },
    vanneGaz: { nom: 'Vanne de service – ligne de gaz', en: 'gas (suction) line service valve', court: 'Vanne de service (gaz)',
      role: "Vanne d'arrêt sur la grosse ligne. Elle a un port de service (valve Schrader) pour brancher le manomètre. Raccord évasé (flare).",
      val: 'Tube 3/8 ou 1/2 po selon la capacité · évasement à 45°' },
    ligneLiquide: { nom: 'Ligne de liquide (petite ligne)', en: 'liquid line', court: 'Ligne de liquide',
      role: "Petit tube de cuivre isolé. En chauffage, il amène le liquide à haute pression vers le détendeur. En climatisation (détendeur dans l'unité extérieure), il amène le mélange froid à basse pression vers l'unité intérieure." },
    ligneGaz: { nom: 'Ligne de gaz (grosse ligne)', en: 'gas line (suction line)', court: 'Ligne de gaz',
      role: "Gros tube de cuivre isolé. Froid en climatisation : le gaz à basse pression revient par là. Très chaud en chauffage : le gaz chaud du compresseur va vers l'unité intérieure." },
    boitierInt: { nom: "Boîtier de l'unité intérieure", en: 'indoor unit (wall mount) cover', court: 'Unité intérieure',
      role: "Capot de plastique accroché à une plaque fixée au mur. L'air entre par le dessus et sort en bas, à l'avant." },
    serpentinInt: { nom: 'Serpentin intérieur', en: 'indoor coil', court: 'Serpentin intérieur',
      role: "En climatisation, c'est l'évaporateur : il refroidit l'air et lui enlève de l'humidité. En chauffage, c'est le condenseur : il réchauffe l'air de la pièce." },
    ventInt: { nom: 'Ventilateur tangentiel', en: 'tangential (cross-flow) fan', court: 'Ventilateur tangentiel',
      role: "Long cylindre à pales. Il aspire l'air à travers le filtre et le serpentin, puis le souffle dans la pièce sur toute la largeur de l'unité." },
    filtre: { nom: 'Filtre à air', en: 'air filter', court: 'Filtre',
      role: "Grillage lavable sous la grille du dessus. Un filtre sale laisse passer moins d'air et l'appareil marche moins bien. À nettoyer souvent (voir le manuel du fabricant)." },
    bac: { nom: 'Bac de condensat', en: 'condensate drain pan', court: 'Bac de condensat',
      role: "Il recueille l'eau qui se forme sur le serpentin en climatisation (l'humidité de l'air) et l'envoie vers le drain." },
    drain: { nom: 'Drain de condensat', en: 'condensate drain hose', court: 'Drain',
      role: "Tuyau qui envoie l'eau du bac dehors. Soit par gravité (le tuyau descend tout le long), soit avec une petite pompe." },
    volets: { nom: "Volets d'air", en: 'louvers', court: "Volets d'air",
      role: "Ils dirigent l'air qui sort : vers l'avant en climatisation, plus vers le bas en chauffage (l'air chaud monte)." }
  };

  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI;
    var mobiles = [], amovibles = [];

    /* ---------- Outils de géométrie ---------- */
    function box(w, h, d, x, y, z) { var g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
    function boite(x0, x1, y0, y1, z0, z1) { return box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
    function cyl(r, h, axe, x, y, z, n, r2) {   // cylindre d'axe 'x' | 'y' | 'z'
      var g = new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, n || 24);
      if (axe === 'x') g.rotateZ(-PI / 2); else if (axe === 'z') g.rotateX(PI / 2);
      g.translate(x, y, z); return g;
    }
    /* Trajet à coudes arrondis (polyligne [x,y,z] → CurvePath) */
    function trajet(pts, r) {
      var P = pts.map(function (p) { return V(p[0], p[1], p[2]); }), cp = new T.CurvePath(), cur = P[0].clone(), n = P.length;
      for (var i = 1; i < n - 1; i++) {
        var a = P[i - 1], b = P[i], c = P[i + 1], d1 = b.clone().sub(a), d2 = c.clone().sub(b), L1 = d1.length(), L2 = d2.length();
        d1.normalize(); d2.normalize();
        if (d1.dot(d2) > .999) continue;
        var rr = Math.min(r, i === 1 ? L1 * .95 : L1 * .5, i === n - 2 ? L2 * .95 : L2 * .5);
        var p1 = b.clone().addScaledVector(d1, -rr), p2 = b.clone().addScaledVector(d2, rr);
        if (cur.distanceTo(p1) > 1e-4) cp.add(new T.LineCurve3(cur.clone(), p1));
        cp.add(new T.QuadraticBezierCurve3(p1, b.clone(), p2)); cur = p2;
      }
      cp.add(new T.LineCurve3(cur.clone(), P[n - 1]));
      cp.arcLengthDivisions = 3000;
      return cp;
    }
    function tubeG(curve, r, rad) {
      var L = curve.getLength();
      return new T.TubeGeometry(curve, Math.min(1400, Math.ceil(L * 7) + 12), r, rad || 10, false);
    }
    function piece(id, par) { var g = E.piece(id, par); g.userData.nom = FICHES[id] ? FICHES[id].nom : id; return g; }
    function mobile(g, chemin) { g.userData.chemin = chemin; g.userData.base = g.position.clone(); mobiles.push(g); return g; }
    function sous(par) { var g = new T.Group(); par.add(g); return g; }
    function toile(w, h, dessin) {   // texture canvas
      var c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
    }

    /* ================= DÉCOR : sol, dalle, mur coupé ================= */
    var decor = new T.Group(); E.root.add(decor);
    function solMat(hex, r) { return new T.MeshStandardMaterial({ color: new T.Color(hex).convertSRGBToLinear(), roughness: r || .95 }); }
    var solExt = new T.Mesh(boite(-36, -3, -.8, 0, -17, 15), [solMat(0x9a958a), solMat(0x9a958a), solMat(0xdcd8cf), solMat(0x9a958a), solMat(0xa8a397), solMat(0x9a958a)]);
    var solInt = new T.Mesh(boite(0, 9, -.8, 0, -17, 0), [solMat(0x9b8467), solMat(0x9b8467), solMat(0xe9dcc6, .7), solMat(0x9b8467), solMat(0xa89070), solMat(0x9b8467)]);
    var dalle = E.mesh(boite(-25.2, -6.8, 0, 1.2, 1.6, 10.4), 'beton', decor, { angle: 40 });
    [solExt, solInt].forEach(function (m) { m.receiveShadow = true; decor.add(m); E.fond(m); });
    E.fond(dalle);
    // Mur coupé : gypse | montants et isolant | revêtement (faces de coupe dessinées)
    var coupeMur = toile(256, 64, function (g, w, h) {
      g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#c9b48f'; g.fillRect(0, 0, w * .1, h);                       // revêtement (côté −x)
      g.fillStyle = '#e9d7a6'; g.fillRect(w * .1, 0, w * .06, h);                  // panneau
      g.fillStyle = '#f2c9b6'; g.fillRect(w * .16, 0, w * .74, h);                 // isolant
      g.strokeStyle = 'rgba(160,96,80,.55)'; g.lineWidth = 2; g.beginPath();
      for (var x = w * .16; x < w * .9; x += 10) { g.moveTo(x, 0); g.quadraticCurveTo(x + 5, h / 2, x, h); } g.stroke();
      g.fillStyle = '#ffffff'; g.fillRect(w * .9, 0, w * .1, h);                   // gypse (côté intérieur)
      g.fillStyle = 'rgba(40,48,60,.35)'; g.fillRect(w * .1 - 1, 0, 2, h); g.fillRect(w * .16 - 1, 0, 2, h); g.fillRect(w * .9 - 1, 0, 2, h);
    });
    coupeMur.wrapT = T.RepeatWrapping;
    var parement = toile(64, 256, function (g, w, h) {
      g.fillStyle = '#cdd6de'; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 16) { var gr = g.createLinearGradient(0, y, 0, y + 16); gr.addColorStop(0, '#dfe6ec'); gr.addColorStop(1, '#bcc7d1'); g.fillStyle = gr; g.fillRect(0, y, w, 15); g.fillStyle = 'rgba(60,72,88,.35)'; g.fillRect(0, y + 15, w, 1); }
    });
    parement.wrapS = parement.wrapT = T.RepeatWrapping; parement.repeat.set(4, 7);
    var mCoupe = new T.MeshStandardMaterial({ map: coupeMur, roughness: .9 });
    var mCoupeH = mCoupe.clone(); mCoupeH.map = coupeMur.clone(); mCoupeH.map.needsUpdate = true; mCoupeH.map.repeat.set(1, 8);
    var mPeint = new T.MeshStandardMaterial({ color: new T.Color(0xf1ede6).convertSRGBToLinear(), roughness: .85 });
    var mParement = new T.MeshStandardMaterial({ map: parement, roughness: .7 });
    var mur = new T.Mesh(boite(-3, 0, 0, 28, -17, 0), [mPeint, mParement, mCoupeH, mPeint, mCoupe, mPeint]);
    mur.castShadow = mur.receiveShadow = true; decor.add(mur); E.fond(mur);
    var lMur = new T.LineSegments(new T.EdgesGeometry(mur.geometry), new T.LineBasicMaterial({ color: 0x1e2429, transparent: true, opacity: .35 })); mur.add(lMur);
    // plinthe intérieure
    E.fond(E.mesh(boite(0, .18, 0, .9, -17, 0), 'blanc', decor));
    // manchon (traversée du mur), côté extérieur
    var manchon = E.mesh(cyl(1.15, .12, 'x', -3.06, 20.1, -1.45, 28), 'grille', decor, { aretes: false }); E.fond(manchon);
    // neige au sol (paraît en chauffage)
    var neigeSol = E.mesh(boite(-35.8, -3.02, 0, .12, -16.8, 14.8), 'neige', decor, { aretes: false, ombre: false });
    var neigeToit = E.mesh(boite(-24.1, -7.9, 13.16, 13.4, 2.9, 9.1), 'neige', null, { aretes: false, ombre: false });
    neigeSol.material = neigeSol.material.clone(); E.fond(neigeSol); E.fond(neigeToit);

    /* ================= UNITÉ EXTÉRIEURE ================= */
    var X0 = -24, X1 = -8, Y0 = 2, Y1 = 13, Z0 = 3, Z1 = 9;
    var ue = new T.Group(); E.root.add(ue);
    // pieds caoutchouc
    [-22.5, -9.5].forEach(function (x) { E.mesh(boite(x - .8, x + .8, 1.2, 2, 3.4, 8.6), 'noirMat', ue, { angle: 40 }); });

    /* --- Boîtier : fond, côté gauche, dessus, façade, côté droit --- */
    var gBE = piece('boitierExt', ue);
    E.mesh(boite(X0, X1, Y0, Y0 + .15, Z0, Z1), 'tole', gBE);
    E.mesh(boite(X0 - .12, X0, Y0, Y1, Z0, Z1), 'tole', gBE);
    // grille arrière (fils devant le serpentin, côté mur)
    for (var gy = 2.6; gy < 12.8; gy += .7) E.mesh(boite(-23.6, -14.2, gy, gy + .05, Z0 - .12, Z0 - .07), 'grille', gBE, { aretes: false, ombre: false });
    var dessus = sous(gBE); E.mesh(boite(X0 - .1, X1 + .1, Y1, Y1 + .15, Z0 - .1, Z1 + .1), 'tole', dessus); dessus.add(neigeToit);
    mobile(dessus, [[0, .3, 0, 7, 0]]); amovibles.push(dessus);
    var facade = sous(gBE);
    (function () {
      var s = new T.Shape(); s.moveTo(X0, Y0); s.lineTo(X1, Y0); s.lineTo(X1, Y1); s.lineTo(X0, Y1); s.lineTo(X0, Y0);
      var h = new T.Path(); h.absarc(-19, 7.5, 4.45, 0, PI * 2, true); s.holes.push(h);
      var g = new T.ExtrudeGeometry(s, { depth: .14, bevelEnabled: false, curveSegments: 48 }); g.translate(0, 0, Z1 - .14);
      E.mesh(g, 'tole', facade, { angle: 40 });
      // pavillon (anneau) + grille de protection
      E.mesh(new T.TorusGeometry(4.45, .2, 10, 64).translate(-19, 7.5, Z1 - .1), 'tole', facade, { aretes: false });
      [1.4, 2.4, 3.4, 4.3].forEach(function (r) { E.mesh(new T.TorusGeometry(r, .045, 6, 64).translate(-19, 7.5, Z1 + .18), 'grille', facade, { aretes: false }); });
      for (var k = 0; k < 8; k++) { var a = k * PI / 4, gg = box(4.4, .07, .07, 0, 0, 0); gg.translate(2.2, 0, 0); gg.rotateZ(a); gg.translate(-19, 7.5, Z1 + .18); E.mesh(gg, 'grille', facade, { aretes: false }); }
      E.mesh(cyl(.5, .12, 'z', -19, 7.5, Z1 + .2, 20), 'grille', facade, { aretes: false });
      // logo Métier+ sur la façade (compartiment de droite)
      var lg = new T.PlaneGeometry(3.6, 3.6 * 114 / 480); lg.translate(-11.1, 11.7, Z1 + .012);
      var lm = new T.Mesh(lg, E.mat('logoClair')); lm.renderOrder = 5; facade.add(lm);
      // persiennes décoratives du compartiment
      for (var py = 3.2; py < 10.4; py += .55) E.mesh(boite(-13.3, -8.9, py, py + .12, Z1, Z1 + .05), 'gris', facade, { aretes: false, ombre: false });
    })();
    mobile(facade, [[.05, .22, 0, 0, 3], [.22, .42, -18, 0, 0]]); amovibles.push(facade);
    var droit = sous(gBE); E.mesh(boite(X1, X1 + .12, Y0, Y1, Z0, Z1), 'tole', droit);
    mobile(droit, [[.1, .3, 0, 15, 0], [.3, .4, 1.5, 0, 0]]); amovibles.push(droit);

    /* --- Serpentin extérieur : 8 passes de cuivre + ailettes --- */
    var gSE = piece('serpentinExt', ue);
    var SZ = 3.65, rows = [], i;
    for (i = 0; i < 8; i++) rows.push(12.1 - i * 1.25);
    var ptsSE = [[-13.6, rows[0], SZ]];
    rows.forEach(function (y, k) { var xa = k % 2 ? -23.8 : -14.0, xb = k % 2 ? -14.0 : -23.8; ptsSE.push([xa, y, SZ], [xb, y, SZ]); });
    ptsSE.push([-13.6, rows[7], SZ]);
    var cSE = trajet(ptsSE, .62);
    E.mesh(tubeG(cSE, .17, 10), 'cuivre', gSE, { aretes: false });
    var nAil = 46, ail = new T.InstancedMesh(new T.BoxGeometry(.035, 10.3, 1.0), E.mat('alu'), nAil), mm = new T.Matrix4();
    for (i = 0; i < nAil; i++) { mm.makeTranslation(-23.45 + i * (9.1 / (nAil - 1)), 7.55, SZ); ail.setMatrixAt(i, mm); }
    ail.renderOrder = 3; gSE.add(ail);
    E.mesh(boite(-23.7, -23.5, 2.4, 12.7, 3.1, 4.2), 'galva', gSE, { aretes: false });   // plaques d'extrémité
    E.mesh(boite(-14.3, -14.1, 2.4, 12.7, 3.1, 4.2), 'galva', gSE, { aretes: false });
    var givre = E.mesh(boite(-23.75, -14.05, 2.32, 12.78, 3.0, 4.32), 'givre', gSE, { aretes: false, ombre: false });
    givre.raycast = function () {}; givre.renderOrder = 7;   // après le réfrigérant : le givre voile les tubes
    mobile(gSE, [[.7, 1, 0, 0, -5]]);

    /* --- Ventilateur hélicoïdal + moteur --- */
    var gVE = piece('ventExt', ue), rotor = new T.Group(); rotor.position.set(-19, 7.5, 7.9); gVE.add(rotor);
    var matPale = E.mat('gris').clone(); matPale.transparent = true; matPale.side = T.DoubleSide;
    E.mesh(cyl(.75, .9, 'z', 0, 0, 0, 24), 'gris', rotor);
    for (i = 0; i < 3; i++) {
      var sh = new T.Shape(); sh.moveTo(.55, -.5); sh.quadraticCurveTo(2.4, -1.5, 4.1, -.9); sh.quadraticCurveTo(4.3, .4, 3.6, 1.2); sh.quadraticCurveTo(2.0, 1.0, .55, .5); sh.lineTo(.55, -.5);
      var pg = new T.ExtrudeGeometry(sh, { depth: .06, bevelEnabled: false, curveSegments: 12 }); pg.rotateX(.42); pg.rotateZ(i * 2 * PI / 3);
      var pale = new T.Mesh(pg, matPale); pale.castShadow = true; rotor.add(pale);
      pale.add(new T.LineSegments(new T.EdgesGeometry(pg, 30), new T.LineBasicMaterial({ color: 0x1e2429, transparent: true, opacity: .3 })));
    }
    mobile(gVE, [[.3, .55, 0, 0, 6]]);
    var gMV = piece('moteurVent', ue);
    E.mesh(cyl(1.0, 1.3, 'z', -19, 7.5, 6.4, 28), 'noir', gMV);
    E.mesh(cyl(.12, 1.4, 'z', -19, 7.5, 7.4, 12), 'tige', gMV, { aretes: false });
    E.mesh(boite(-20.2, -19.95, Y0 + .15, Y1, 5.9, 6.2), 'galva', gMV);   // support
    E.mesh(boite(-18.05, -17.8, Y0 + .15, Y1, 5.9, 6.2), 'galva', gMV);
    E.mesh(boite(-20.2, -17.8, 7.0, 8.0, 5.7, 5.9), 'galva', gMV);
    mobile(gMV, [[.35, .6, 0, 0, 3.6]]);

    /* --- Compresseur rotatif (coque coupée par le dessus en Coupe) --- */
    var CX = -10.3, CZ = 6;
    var gCP = piece('compresseur', ue);
    (function () {
      var p = [], k;
      for (k = 0; k <= 8; k++) { var a = k / 8 * PI / 2; p.push(new T.Vector2(1.7 * Math.sin(a) + .001, 3.15 - .5 * Math.cos(a))); }
      for (k = 0; k <= 8; k++) { var b2 = k / 8 * PI / 2; p.push(new T.Vector2(1.7 * Math.cos(b2) + .001, 8.35 + .55 * Math.sin(b2))); }
      var g = new T.LatheGeometry(p, 48); g.translate(CX, 0, CZ);
      var coque = E.mesh(g, 'noir', gCP, { plan: 'c', cap: false, angle: 35 });
      coque.material.side = T.DoubleSide;
      // anneau de coupe (épaisseur visible de la coque)
      E.mesh(cyl(1.7, .03, 'y', CX, 2.66, CZ, 40), 'noir', gCP, { aretes: false });
      // pattes de fixation
      E.mesh(boite(CX - 1.9, CX + 1.9, 2.2, 2.45, CZ - 1.4, CZ + 1.4), 'gris', gCP);
      // boîte à bornes (côté +x)
      E.mesh(boite(CX + 1.45, CX + 1.95, 7.0, 7.9, CZ - .5, CZ + .5), 'noirMat', gCP, { plan: 'c' });
      // intérieur : stator (bobinage cuivre) + rotor qui tourne
      E.mesh(cyl(1.55, 1.6, 'y', CX, 6.4, CZ, 40), 'cuivre', gCP, { aretes: false });
      E.mesh(cyl(1.08, 1.62, 'y', CX, 6.4, CZ, 32), 'noirMat', gCP, { aretes: false });
    })();
    var rotorC = new T.Group(); rotorC.position.set(CX, 0, CZ); gCP.add(rotorC);
    E.mesh(cyl(1.0, 1.66, 'y', 0, 6.4, 0, 32), 'acier', rotorC, { aretes: false });
    E.mesh(boite(-.95, .95, 7.24, 7.3, -.12, .12), 'rouge', rotorC, { aretes: false });   // repère de rotation
    E.mesh(cyl(.22, .3, 'y', 0, 7.3, 0, 16), 'tige', rotorC, { aretes: false });
    // plaque signalétique avec le logo Métier+
    (function () {
      var tex = toile(512, 300, function (g, w, h) {
        g.fillStyle = '#eef0f1'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7b8288'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
        g.fillStyle = '#1d232b'; g.font = '700 30px "DM Sans", sans-serif'; g.fillText('COMPRESSEUR ROTATIF', 26, 128);
        g.font = '500 25px "DM Sans", sans-serif'; g.fillStyle = '#39414b';
        g.fillText('Réfrigérant : R-410A', 26, 172); g.fillText('208-230 V  1 ph  60 Hz', 26, 208); g.fillText('Inverter (vitesse variable)', 26, 244);
        g.fillStyle = '#EB6A22'; g.fillRect(26, 266, 140, 8);
      });
      var img = new Image(); img.onload = function () { var c = tex.image, g = c.getContext('2d'); g.drawImage(img, 26, 24, 300, 300 * 114 / 480); tex.needsUpdate = true; };
      img.src = 'img/logo-metier-clair.png';
      var g = new T.CylinderGeometry(1.715, 1.715, 1.25, 24, 1, true, -.62, 1.24); g.translate(CX, 4.9, CZ);
      var m = new T.Mesh(g, new T.MeshStandardMaterial({ map: tex, roughness: .4, metalness: .3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      gCP.add(m);
    })();
    mobile(gCP, [[.45, .75, 0, 0, 6.5]]);

    /* --- Accumulateur de succion --- */
    var AX = -12.9;
    var gAC = piece('accumulateur', ue);
    (function () {
      var p = [], k; for (k = 0; k <= 6; k++) { var a = k / 6 * PI / 2; p.push(new T.Vector2(.85 * Math.sin(a) + .001, 4.15 - .35 * Math.cos(a))); }
      for (k = 0; k <= 6; k++) { var b2 = k / 6 * PI / 2; p.push(new T.Vector2(.85 * Math.cos(b2) + .001, 7.65 + .35 * Math.sin(b2))); }
      var g = new T.LatheGeometry(p, 32); g.translate(AX, 0, CZ); E.mesh(g, 'noir', gAC, { angle: 35 });
      E.mesh(boite(AX + .7, CX - 1.6, 5.6, 5.9, CZ - .15, CZ + .15), 'gris', gAC, { aretes: false });   // collier
    })();
    mobile(gAC, [[.5, .8, -1.6, 0, 6.5]]);

    /* --- Vanne d'inversion 4 voies (moitié haute coupée en Coupe) --- */
    var VY = 11.2, VZ = 5, VX = -11;
    var gV4 = piece('vanne4', ue);
    var corpsV = E.mesh(cyl(.42, 2.8, 'x', VX, VY, VZ, 32), 'laiton', gV4, { plan: 'v', cap: false });
    corpsV.material.side = T.DoubleSide;
    E.mesh(cyl(.46, .14, 'x', VX - 1.4, VY, VZ, 32), 'laiton', gV4, { plan: 'v' });
    E.mesh(cyl(.46, .14, 'x', VX + 1.4, VY, VZ, 32), 'laiton', gV4, { plan: 'v' });
    E.mesh(cyl(.2, .45, 'z', VX, VY, VZ + .55, 16), 'cuivre', gV4, { aretes: false });   // port D (refoulement), à l'avant
    [-1, 0, 1].forEach(function (k) { E.mesh(cyl(.2, .45, 'z', VX + k, VY, VZ - .55, 16), 'cuivre', gV4, { aretes: false }); });   // ports E, S, C, à l'arrière
    var tiroir = new T.Group(); gV4.add(tiroir);
    (function () {   // tiroir : demi-coquille ouverte vers le bas qui relie S à l'un des ports voisins
      var g = new T.CylinderGeometry(.34, .34, 1.7, 24, 1, true, -PI / 2, PI); g.rotateZ(PI / 2); g.translate(0, VY, VZ - .04);   // ouverte vers l'arrière
      var m = E.mesh(g, 'blanc', tiroir, { aretes: false }); m.material = m.material.clone(); m.material.side = T.DoubleSide; m.material.color.set(0xf1f3f4);
      E.mesh(cyl(.37, .1, 'x', -.85, VY, VZ, 24), 'gris', tiroir, { aretes: false });
      E.mesh(cyl(.37, .1, 'x', .85, VY, VZ, 24), 'gris', tiroir, { aretes: false });
    })();
    tiroir.position.x = VX + .5;   // climatisation : relie S et C (ligne de gaz)
    // bobine (solénoïde) de la vanne pilote + voyant
    var gBob = new T.Group(); gV4.add(gBob);
    var BX = VX - 1.95;   // bobine au bout gauche de la vanne (dégage la vue du tiroir)
    E.mesh(boite(BX - .38, BX + .38, VY - .38, VY + .38, VZ - .3, VZ + .32), 'noirMat', gBob);
    E.mesh(cyl(.12, .5, 'x', BX + .55, VY, VZ, 12), 'laiton', gBob, { aretes: false });
    var voyant = new T.Mesh(new T.SphereGeometry(.09, 12, 8), new T.MeshBasicMaterial({ color: 0x3a3f45 })); voyant.position.set(BX, VY + .2, VZ + .34); gBob.add(voyant);
    [[-1.4, .3], [1.4, .3], [0, -.3]].forEach(function (q) {   // capillaires de la vanne pilote (par l'arrière)
      E.mesh(tubeG(trajet([[BX, VY + .38, VZ - .15], [BX, VY + .6, VZ - .6], [VX + q[0], VY + .6, VZ - .6], [VX + q[0], VY + q[1], VZ - .44]], .15), .035, 6), 'cuivre', gBob, { aretes: false });
    });
    mobile(gV4, [[.55, .85, 0, 5, 2.5]]);

    /* --- Détendeur électronique (EEV) --- */
    var EX = -9.4, EZ = SZ;
    var gEV = piece('detendeur', ue);
    E.mesh(cyl(.33, 1.0, 'y', EX, 4.6, EZ, 24), 'laiton', gEV);
    E.mesh(cyl(.5, 1.25, 'y', EX, 5.75, EZ, 24), 'noir', gEV);
    E.mesh(boite(EX - .2, EX + .2, 6.1, 6.5, EZ + .45, EZ + .75), 'blanc', gEV, { aretes: false });
    E.mesh(tubeG(trajet([[EX, 6.3, EZ + .75], [EX, 6.3, EZ + 1.6], [EX + .6, 8.5, EZ + 1.9]], .3), .05, 6), 'noirMat', gEV, { aretes: false });
    mobile(gEV, [[.6, .9, 0, 6.5, 2.5]]);

    /* --- Vannes de service (à l'extérieur du côté droit) --- */
    function vanneService(id, y, z, s) {
      var g = piece(id, ue);
      E.mesh(boite(-7.88, -6.95, y - .42 * s, y + .42 * s, z - .4 * s, z + .4 * s), 'laiton', g);
      E.mesh(cyl(.26 * s, .5, 'y', -7.4, y + .62 * s, z, 6), 'laiton', g, { angle: 20 });   // capuchon de tige
      E.mesh(cyl(.36 * s, .45, 'x', -6.72, y, z, 6), 'laiton', g, { angle: 20 });         // écrou évasé (flare)
      E.mesh(cyl(.2 * s, .2, 'x', -6.4, y, z, 16), 'laiton', g, { aretes: false });
      if (id === 'vanneGaz') { E.mesh(cyl(.13, .5, 'z', -7.4, y, z - .6, 12), 'laiton', g); E.mesh(cyl(.17, .22, 'z', -7.4, y, z - .9, 6), 'noirMat', g, { aretes: false }); }   // port Schrader
      return g;
    }
    vanneService('vanneLiquide', 3.5, 4.6, 1);
    vanneService('vanneGaz', 4.6, 6.8, 1.22);

    /* ================= UNITÉ INTÉRIEURE (murale, face vers +x) ================= */
    var ZA = -16, ZB = -1.4, ZL = ZB - ZA;
    var ui = new T.Group(); E.root.add(ui);
    // plaque de montage
    E.mesh(boite(0, .22, 19.6, 24.2, ZA + .6, ZB - .6), 'galva', ui, { aretes: false });
    /* --- Capot : coquille en C (ouverte en bas à l'avant = sortie d'air) --- */
    var gBI = piece('boitierInt', ui);
    (function () {
      var c = [[1.15, 19.85], [.32, 19.85], [.32, 24.45], [3.55, 24.45]];
      for (var k = 1; k <= 8; k++) { var a = PI / 2 - k / 8 * PI / 2; c.push([3.55 + .9 * Math.cos(a), 23.55 + .9 * Math.sin(a)]); }
      c.push([4.45, 20.4], [4.25, 19.72], [3.65, 19.26], [3.0, 19.15]);
      var ep = .13, ext = [], int = [];
      c.forEach(function (p, k) {   // décalage de la ligne médiane (normales moyennes)
        var a = c[Math.max(0, k - 1)], b = c[Math.min(c.length - 1, k + 1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L;
        ext.push([p[0] + nx * ep, p[1] + ny * ep]); int.push([p[0] - nx * ep, p[1] - ny * ep]);
      });
      var s = new T.Shape(); s.moveTo(ext[0][0], ext[0][1]); ext.slice(1).forEach(function (p) { s.lineTo(p[0], p[1]); });
      int.slice().reverse().forEach(function (p) { s.lineTo(p[0], p[1]); }); s.lineTo(ext[0][0], ext[0][1]);
      var g = new T.ExtrudeGeometry(s, { depth: ZL, bevelEnabled: false }); g.translate(0, 0, ZA);
      E.mesh(g, 'plast', gBI, { plan: 'x', angle: 35 });
      // embouts (plein)
      var se = new T.Shape(); se.moveTo(c[0][0], c[0][1] - .1); ext.forEach(function (p) { se.lineTo(p[0], p[1]); }); se.lineTo(c[0][0], c[0][1] - .1);
      [ZA - .14, ZB].forEach(function (z) { var ge = new T.ExtrudeGeometry(se, { depth: .14, bevelEnabled: false }); ge.translate(0, 0, z); E.mesh(ge, 'plast', gBI, { plan: 'x', angle: 35 }); });
      // grille d'entrée d'air (dessus)
      for (var gx = .9; gx < 3.3; gx += .32) E.mesh(boite(gx, gx + .14, 24.56, 24.64, ZA + .5, ZB - .5), 'gris', gBI, { aretes: false, ombre: false });
      // voyant + bande décorative
      E.mesh(boite(4.5, 4.62, 21.0, 21.15, ZA + 1, ZB - 1), 'gris', gBI, { aretes: false, plan: 'x', cap: false });
    })();
    mobile(gBI, [[.1, .35, 4.5, 0, 0], [.35, .55, 0, 4, 0]]);

    /* --- Filtre --- */
    var gFI = piece('filtre', ui);
    (function () {
      var tex = toile(128, 128, function (g, w, h) { g.fillStyle = '#9aa6b1'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(40,50,60,.55)'; g.lineWidth = 2; for (var k = 0; k < w; k += 8) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, h); g.moveTo(0, k); g.lineTo(w, k); g.stroke(); } });
      tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(3, 16);
      var m = new T.Mesh(box(2.7, .05, ZL - 1.2, 2.05, 24.3, (ZA + ZB) / 2), new T.MeshStandardMaterial({ map: tex, roughness: .8 }));
      m.castShadow = true; gFI.add(m);
      E.mesh(boite(.65, 3.45, 24.22, 24.38, ZA + .5, ZA + .7), 'gris', gFI, { aretes: false });
      E.mesh(boite(.65, 3.45, 24.22, 24.38, ZB - .7, ZB - .5), 'gris', gFI, { aretes: false });
    })();
    mobile(gFI, [[.3, .6, 0, 8, 0]]);

    /* --- Serpentin intérieur : face avant inclinée + face du dessus --- */
    var gSI = piece('serpentinInt', ui);
    var A0 = [3.85, 20.05], A1 = [3.3, 23.35], B0 = [3.15, 23.75], B1 = [.95, 24.0];
    function lerp2(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; }
    var rangs = [lerp2(A0, A1, .08), lerp2(A0, A1, .36), lerp2(A0, A1, .64), lerp2(A0, A1, .92), lerp2(B0, B1, .2), lerp2(B0, B1, .7)];
    var zR = -1.75, zG = -15.65;
    var ptsSI = [[.6, 19.8, -1.7], [3.2, 19.8, -1.7], [rangs[0][0] - .15, rangs[0][1], zR]];
    rangs.forEach(function (p, k) { var za = k % 2 ? zG : zR, zb = k % 2 ? zR : zG; ptsSI.push([p[0] - .15, p[1], za], [p[0] - .15, p[1], zb]); });
    ptsSI.push([.6, rangs[5][1], -1.7], [.6, 20.8, -1.7]);
    var cSI = trajet(ptsSI, .45);
    E.mesh(tubeG(cSI, .13, 8), 'cuivre', gSI, { aretes: false });
    (function () {   // ailettes (plaques perpendiculaires à z) sur chaque face
      [[A0, A1], [B0, B1]].forEach(function (f) {
        var dx = f[1][0] - f[0][0], dy = f[1][1] - f[0][1], L = Math.hypot(dx, dy), ang = Math.atan2(dy, dx), n = 52;
        var im = new T.InstancedMesh(new T.BoxGeometry(L + .1, .55, .03), E.mat('alu'), n), q = new T.Matrix4(), r = new T.Matrix4();
        for (var k = 0; k < n; k++) { r.makeRotationZ(ang); q.makeTranslation((f[0][0] + f[1][0]) / 2 + Math.sin(ang) * .28 - .15, (f[0][1] + f[1][1]) / 2 - Math.cos(ang) * .28 + .1, zG + .1 + k * (zR - zG - .2) / (n - 1)).multiply(r); im.setMatrixAt(k, q); }
        im.renderOrder = 3; gSI.add(im);
      });
    })();
    mobile(gSI, [[.6, .95, 1.5, 0, 0]]);

    /* --- Ventilateur tangentiel --- */
    var FX = 1.9, FY = 21.2;
    var gVI = piece('ventInt', ui), rotI = new T.Group(); rotI.position.set(FX, FY, 0); gVI.add(rotI);
    (function () {
      var nA = 26, im = new T.InstancedMesh(new T.BoxGeometry(.05, .3, ZL - 2.1), E.mat('blanc'), nA), q = new T.Matrix4(), r = new T.Matrix4();
      for (var k = 0; k < nA; k++) { var a = k / nA * 2 * PI; r.makeRotationZ(a + .5); q.makeTranslation(.62 * Math.cos(a), .62 * Math.sin(a), (ZA + ZB) / 2).multiply(r); im.setMatrixAt(k, q); }
      im.castShadow = true; rotI.add(im);
      for (var d = 0; d <= 5; d++) E.mesh(cyl(.76, .06, 'z', 0, 0, ZA + 1.05 + d * (ZL - 2.1) / 5, 28), 'blanc', rotI, { aretes: false });
      E.mesh(cyl(.06, ZL - .6, 'z', 0, 0, (ZA + ZB) / 2, 8), 'tige', rotI, { aretes: false });
    })();
    E.mesh(cyl(.55, .7, 'z', FX, FY, ZA + .55, 20), 'noir', gVI);   // moteur
    mobile(gVI, [[.45, .8, 2, -3.8, 0]]);

    /* --- Bac de condensat (eau en climatisation) --- */
    var gBA = piece('bac', ui);
    E.mesh(boite(2.95, 4.3, 19.5, 19.6, ZA + .3, ZB - .15), 'gris', gBA);
    E.mesh(boite(2.95, 3.07, 19.6, 19.98, ZA + .3, ZB - .15), 'gris', gBA, { aretes: false });
    E.mesh(boite(4.18, 4.3, 19.6, 19.98, ZA + .3, ZB - .15), 'gris', gBA, { aretes: false });
    var eauBac = E.mesh(boite(3.08, 4.17, 19.6, 19.78, ZA + .35, ZB - .2), 'eau', gBA, { aretes: false, ombre: false });
    eauBac.material = eauBac.material.clone(); eauBac.raycast = function () {};
    mobile(gBA, [[.5, .8, 2.5, -6.5, 0]]);

    /* --- Volets d'air --- */
    var gVO = piece('volets', ui), volet = new T.Group(); volet.position.set(2.15, 19.25, 0); gVO.add(volet);
    E.mesh(box(1.55, .07, ZL - .8, 0, 0, (ZA + ZB) / 2), 'plast', volet);
    volet.rotation.z = -.38;
    mobile(gVO, [[.35, .65, 2.5, -9.5, 0]]);

    /* ================= LIGNES ET DRAIN ================= */
    var cLiq = trajet([[-6.25, 3.5, 4.6], [-4.2, 3.5, 4.6], [-4.2, 3.5, .6], [-4.2, 19.8, .6], [-4.2, 19.8, -1.7], [.6, 19.8, -1.7]], .9);
    var cGaz = trajet([[.6, 20.8, -1.7], [-4.2, 20.8, -1.7], [-4.2, 20.8, 1.6], [-4.2, 4.6, 1.6], [-4.2, 4.6, 6.8], [-6.2, 4.6, 6.8]], 1.0);
    var gLL = piece('ligneLiquide'), gLG = piece('ligneGaz');
    E.mesh(tubeG(cLiq, .3, 14), 'mousse', gLL, { aretes: false });
    E.mesh(tubeG(cGaz, .4, 14), 'mousse', gLG, { aretes: false });
    // bouts de cuivre visibles près des raccords évasés
    E.mesh(cyl(.13, .5, 'x', -6.0, 3.5, 4.6, 12), 'cuivre', gLL, { aretes: false });
    E.mesh(cyl(.2, .5, 'x', -5.95, 4.6, 6.8, 12), 'cuivre', gLG, { aretes: false });
    var cDrain = trajet([[3.6, 19.62, -1.55], [3.3, 19.35, -1.0], [.6, 19.25, -1.0], [-3.6, 19.25, -1.0], [-3.6, 18.6, -.2], [-3.6, .4, -.2], [-4.4, .12, -.2]], .5);
    var gDR = piece('drain');
    var matDrain = E.mat('gris').clone(); matDrain.color.set(0xd7dbe0).convertSRGBToLinear(); matDrain.roughness = .6;
    var mDr = new T.Mesh(tubeG(cDrain, .18, 10), matDrain); mDr.castShadow = mDr.receiveShadow = true; gDR.add(mDr);

    /* ================= Tubulure interne de l'unité extérieure (masquée dès que l'on éclate) ================= */
    var tub = new T.Group(); E.root.add(tub);
    var C = {   // trajets du circuit (sens du tracé = sens d'écoulement en climatisation)
      refoul: trajet([[CX, 8.88, CZ], [CX, 9.9, CZ], [CX, 9.9, 6.5], [VX, 9.9, 6.5], [VX, VY, 6.5], [VX, VY, VZ + .5]], .3),
      v4Ext: trajet([[VX - 1, VY, VZ - .5], [VX - 1, VY, 4.2], [-13.1, VY, 4.2], [-13.1, 12.1, 4.2], [-13.1, 12.1, SZ], [-13.6, 12.1, SZ]], .3),
      serpExt: cSE,
      versEEV: trajet([[-13.6, rows[7], SZ], [-13.0, rows[7], SZ], [-13.0, 4.6, SZ], [EX - .3, 4.6, SZ]], .3),
      eevLiq: trajet([[EX, 4.12, EZ], [EX, 3.5, EZ], [-8.3, 3.5, EZ], [-8.3, 3.5, 4.6], [-7.9, 3.5, 4.6]], .28),
      ligneLiq: cLiq,
      serpInt: cSI,
      ligneGaz: cGaz,
      gazV4: trajet([[-7.9, 4.6, 6.8], [-8.3, 4.6, 6.8], [-8.3, 4.6, 4.3], [-8.3, VY, 4.3], [VX + 1, VY, 4.3], [VX + 1, VY, VZ - .5]], .3),
      aspir: trajet([[VX, VY, VZ - .5], [VX, VY, 4.3], [VX, 9.3, 4.3], [AX, 9.3, 4.3], [AX, 9.3, CZ], [AX, 8.0, CZ]], .3),
      accComp: trajet([[AX, 3.82, CZ], [AX, 3.3, CZ], [CX - 1.6, 3.3, CZ]], .3)
    };
    var RAY = { refoul: .2, v4Ext: .2, serpExt: .17, versEEV: .15, eevLiq: .15, ligneLiq: .3, serpInt: .13, ligneGaz: .4, gazV4: .2, aspir: .2, accComp: .2 };
    ['refoul', 'v4Ext', 'versEEV', 'eevLiq', 'gazV4', 'aspir', 'accComp'].forEach(function (k) { E.mesh(tubeG(C[k], RAY[k], 10), 'cuivre', tub, { aretes: false }); });

    /* ---------- Bilan ---------- */
    E.root.updateMatrixWorld(true);
    var b = new T.Box3();
    mobiles.forEach(function (g) {
      b.setFromObject(g); var c = b.getCenter(V(0, 0, 0));
      g.userData.centre0 = g.parent.worldToLocal(c.clone());
    });
    E.pieces.forEach(function (g) { b.setFromObject(g); g.userData.c0 = b.getCenter(V(0, 0, 0)); g.userData.p0 = g.getWorldPosition(V(0, 0, 0)); });
    return {
      mobiles: mobiles, amovibles: amovibles, tubulure: tub, circuit: C, rayons: RAY,
      groupes: { compresseur: gCP, vanne4: gV4, serpentinExt: gSE, serpentinInt: gSI, boitierInt: gBI, ventExt: gVE },
      rotorExt: rotor, matPale: matPale, rotorComp: rotorC, rotorInt: rotI, volet: volet, tiroir: tiroir, voyant: voyant,
      givre: givre, eauBac: eauBac, neigeSol: neigeSol, neigeToit: neigeToit, drain: cDrain,
      repere: { VX: VX, VY: VY, VZ: VZ, CX: CX, CZ: CZ, FX: FX, FY: FY, ZA: ZA, ZB: ZB, coupeX: 2.25, coupeC: 7.45 }
    };
  }

  C3.pieces = Object.freeze({ construire: construire, FICHES: FICHES });
})(Thermopompe3D);
