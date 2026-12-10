/* =====================================================================
   Chauffage3D.pieces — brûleur au mazout résidentiel à haute pression
   (type pistolet), modèle GÉNÉRIQUE (aucune marque). Seul le contrôle primaire reprend
   un type précis : R8184G (protecto-relais), sans nom de fabricant ni logo.
   Unités : pouces. Repère : X = axe du tube de souffle (vers le foyer),
   Y = vertical, Z = axe moteur–ventilateur–pompe (pompe du côté +Z).
   Chaque pièce : groupe E.piece(id) ; trajet d'éclatement userData.chemin =
   [[début, fin, dx, dy, dz], …] (t de 0 à 1, déplacements cumulés).
   ===================================================================== */
var Chauffage3D = (typeof Chauffage3D !== 'undefined') ? Chauffage3D : {};
(function (C3) {
  'use strict';

  /* ---------- Fiches (nom québécois, terme anglais, rôle, valeur typique) ---------- */
  var FICHES = {
    boitier: { nom: 'Boîtier du brûleur', en: 'burner housing', court: 'Boîtier',
      role: "Le corps du brûleur, en aluminium moulé. Il porte toutes les pièces. Sa forme en colimaçon (volute) envoie l'air du ventilateur vers le tube de souffle." },
    moteur: { nom: 'Moteur du brûleur', en: 'burner motor', court: 'Moteur',
      role: "Il fait tourner le ventilateur et, par l'accouplement, la pompe à mazout. Le bouton rouge arrête le moteur s'il chauffe trop : on le réarme à la main.",
      val: '1/7 à 1/4 HP · 3450 tr/min · 120 V' },
    roue: { nom: 'Roue de ventilateur', en: 'blower wheel (squirrel cage)', court: 'Roue de ventilateur',
      role: "Roue en cage d'écureuil qui fournit l'air pour brûler le mazout. Si les pales sont sales, il entre moins d'air et ça fait de la suie." },
    accouplement: { nom: 'Accouplement', en: 'coupling', court: 'Accouplement',
      role: "Il relie l'arbre du moteur à l'arbre de la pompe. C'est une pièce qui s'use : s'il est arrondi ou fendu, la pompe ne tourne plus." },
    pompe: { nom: 'Pompe à mazout', en: 'fuel pump / fuel unit', court: 'Pompe à mazout',
      role: "Elle aspire le mazout à travers le tamis (un filtre), le met sous pression et l'envoie au gicleur. La vis sous le capuchon règle la pression. Raccords : aspiration (arrivée du mazout), retour, purge et manomètre.",
      val: '100 psi (anciens brûleurs) · 140 à 150 psi (tête à rétention de flamme)' },
    electrovanne: { nom: 'Électrovanne', en: 'solenoid valve', court: 'Électrovanne',
      role: "Une valve électrique qui ouvre et ferme d'un coup le passage du mazout vers le gicleur. Le contrôle primaire la commande. Résultat : l'allumage est franc et l'arrêt se fait sans goutter." },
    volet: { nom: "Volet d'air", en: 'air shutter', court: "Volet d'air",
      role: "Disque avec des fenêtres qui règle en gros l'entrée d'air. On le règle avec une analyse de combustion (CO₂, fumée)." },
    bande: { nom: "Bande d'air", en: 'air band', court: "Bande d'air",
      role: "Deuxième disque avec des fenêtres, pour régler l'air plus finement. Une vis le bloque. Trop d'air : le brûleur donne moins de chaleur. Pas assez d'air : de la suie." },
    ligneMazout: { nom: 'Ligne de mazout (tube de raccordement)', en: 'oil line / connector tube', court: 'Ligne de mazout',
      role: "Tube de cuivre avec des écrous évasés. Il amène le mazout sous pression de la pompe à la ligne de gicleur." },
    ligneGicleur: { nom: 'Ligne de gicleur', en: 'nozzle line', court: 'Ligne de gicleur',
      role: "Tube rigide qui porte le porte-gicleur, le gicleur, les électrodes et la tête. On le sort d'un seul bloc pour l'entretien." },
    porteGicleur: { nom: 'Porte-gicleur (adaptateur)', en: 'nozzle adapter', court: 'Porte-gicleur',
      role: "Pièce de laiton vissée au bout de la ligne de gicleur. Le gicleur se visse dedans. Pour changer le gicleur, tiens l'adaptateur avec une 2e clé." },
    gicleur: { nom: 'Gicleur', en: 'nozzle', court: 'Gicleur',
      role: "Il pulvérise le mazout en très fines gouttes, en forme de cône. Il est marqué : débit en USGPH à 100 psi, angle du cône et forme du cône (A/H creux, B/Q plein, W semi-plein). On le change à chaque entretien annuel.",
      val: 'ex. 0,75 USGPH · 80° · A (cône creux)' },
    electrodes: { nom: "Électrodes d'allumage", en: 'ignition electrodes', court: 'Électrodes',
      role: "Deux tiges entourées de céramique (un isolant). L'étincelle à haute tension saute entre leurs pointes et allume le jet de mazout.",
      val: 'écart 5/32 po · 1/16 po en avant du gicleur · 5/16 po au-dessus de l’axe (réglage courant)' },
    tete: { nom: 'Tête de combustion (déflecteur)', en: 'retention head / turbulator', court: 'Tête de combustion',
      role: "Disque avec des fentes au bout du tube de souffle. Il fait tourbillonner l'air autour du cône de mazout et retient la flamme en place (rétention de flamme)." },
    tube: { nom: "Tube de souffle (tube d'air)", en: 'air tube', court: 'Tube de souffle',
      role: "Il amène l'air du ventilateur jusqu'à la tête. Son bout entre dans la chambre de combustion. Sa longueur doit convenir à l'appareil." },
    bride: { nom: 'Bride de montage', en: 'mounting flange', court: 'Bride de montage',
      role: "Elle fixe le brûleur sur l'avant de la chaudière ou de la fournaise. Elle règle aussi jusqu'où le tube entre. Un joint de fibre empêche les fuites." },
    allumeur: { nom: 'Allumeur électronique', en: 'electronic igniter', court: 'Allumeur',
      role: "Il change le 120 V en haute tension pour faire l'étincelle. Ses ressorts touchent les tiges des électrodes. Il est monté sur charnière : on le bascule pour atteindre la ligne de gicleur.",
      val: 'environ 14 000 à 20 000 V (ancien transformateur : environ 10 000 V)' },
    cellule: { nom: 'Cellule photoélectrique au CdS', en: 'cad cell (flame sensor)', court: 'Cellule au CdS',
      role: "L'œil du brûleur : elle voit la flamme. À la lumière, sa résistance baisse beaucoup. Ses 2 fils vont aux bornes F-F du contrôle primaire, qui s'en sert pour savoir s'il y a une flamme.",
      val: 'flamme : environ 300 à 800 Ω (moins de 1600 Ω) · noir : plus de 20 000 Ω' },
    primaire: { nom: 'Contrôle primaire R8184G (protecto-relais)', en: 'cad cell primary control (oil primary)', court: 'Protecto-relais',
      role: "Le cerveau du brûleur. Le thermostat ferme les bornes T-T : le relais démarre le moteur, l'allumage et l'électrovanne (fil orange). Si la cellule (bornes F-F) ne voit pas de flamme avant la fin du délai de sécurité, tout s'arrête : le bouton rouge sort et le voyant s'allume. On pousse le bouton pour réarmer. Ne réarme pas plusieurs fois de suite : le mazout s'accumule dans la chambre.",
      val: "délai de sécurité : 45 s (il existe 15 et 30 s) · noir = L1, blanc = L2 (neutre), orange = moteur, allumage et électrovanne · à valider sur l'étiquette" },
    couvercle: { nom: "Couvercle d'inspection (regard)", en: 'rear inspection cover / sight glass', court: "Couvercle d'inspection",
      role: "Couvercle arrière avec une petite vitre pour voir la flamme dans l'axe du tube. On l'enlève pour l'inspection." }
  };

  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI;
    var CY = -0.8, AY = 2.6;                    // axe moteur/pompe (y), axe du tube (y)
    var mobiles = [];                           // groupes déplacés à l'éclatement

    /* ---------- Outils de géométrie ---------- */
    // Profil de révolution : [r, a] = coin vif (point doublé → normales franches) ; {r, a} = point lisse
    function prof(l) {
      var o = [];
      l.forEach(function (p) {
        if (Array.isArray(p)) { o.push(new T.Vector2(p[0], p[1]), new T.Vector2(p[0], p[1])); }
        else o.push(new T.Vector2(p.r, p.a));
      });
      return o;
    }
    function arc(cr, ca, rad, a0, a1, n) {   // points lisses d'un congé (angles en degrés, plan r–a)
      var o = []; for (var i = 0; i <= n; i++) { var t = (a0 + (a1 - a0) * i / n) * PI / 180; o.push({ r: cr + rad * Math.cos(t), a: ca + rad * Math.sin(t) }); } return o;
    }
    function lathe(l, axe, seg, dx, dy, dz) {
      var g = new T.LatheGeometry(prof(l), seg || 48);
      if (axe === 'x') g.rotateZ(-PI / 2); else if (axe === 'z') g.rotateX(PI / 2);
      g.translate(dx || 0, dy || 0, dz || 0); return g;
    }
    function rrect(p, x0, y0, x1, y1, r) {
      p.moveTo(x0 + r, y0); p.lineTo(x1 - r, y0); p.quadraticCurveTo(x1, y0, x1, y0 + r); p.lineTo(x1, y1 - r); p.quadraticCurveTo(x1, y1, x1 - r, y1);
      p.lineTo(x0 + r, y1); p.quadraticCurveTo(x0, y1, x0, y1 - r); p.lineTo(x0, y0 + r); p.quadraticCurveTo(x0, y0, x0 + r, y0); return p;
    }
    function cercle(cx, cy, r, trou) { var p = trou ? new T.Path() : new T.Shape(); p.absarc(cx, cy, r, 0, 2 * PI, !!trou); return p; }
    function ext(shape, depth, bev, seg) {
      return new T.ExtrudeGeometry(shape, { depth: depth, bevelEnabled: !!bev, bevelThickness: bev || 0, bevelSize: bev || 0, bevelSegments: 3, curveSegments: seg || 32 });
    }
    // orientation : 'xy' (extrusion +Z), 'zy' (forme u→−z, v→y, extrusion +X), 'xz' (u→x, v→−z, extrusion +Y)
    function orienter(g, o) { if (o === 'zy') g.rotateY(PI / 2); else if (o === 'xz') g.rotateX(-PI / 2); return g; }
    function tube(pts, r, rs, fermer) {
      var c = new T.CatmullRomCurve3(pts.map(function (p) { return V(p[0], p[1], p[2]); }), false, 'centripetal');
      return new T.TubeGeometry(c, Math.max(24, pts.length * 14), r, rs || 16, !!fermer);
    }
    function droite(a, b, r, rs) {   // cylindre entre deux points
      var A = V(a[0], a[1], a[2]), B = V(b[0], b[1], b[2]), L = A.distanceTo(B);
      var g = new T.CylinderGeometry(r, r, L, rs || 16, 1); g.translate(0, L / 2, 0);
      var q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), B.clone().sub(A).normalize()); g.applyMatrix4(new T.Matrix4().makeRotationFromQuaternion(q)); g.translate(A.x, A.y, A.z); return g;
    }
    function hex(r, l, axe, x, y, z, ch) {   // écrou / tête hexagonale chanfreinée (r = rayon sur les coins)
      ch = ch === undefined ? r * .12 : ch;
      return lathe([[0, 0], [r - ch, 0], [r, ch], [r, l - ch], [r - ch, l], [0, l], [0, 0]], axe, 6, x, y, z);
    }
    function helice(cx, cz, y0, y1, R, tours, fil, axe) {   // ressort hélicoïdal le long de Y
      var pts = [];
      for (var i = 0, n = Math.round(tours * 24); i <= n; i++) { var t = i / n, a = t * tours * 2 * PI; pts.push(V(cx + R * Math.cos(a), y0 + (y1 - y0) * t, cz + R * Math.sin(a))); }
      return new T.TubeGeometry(new T.CatmullRomCurve3(pts), pts.length * 2, fil, 8, false);
    }
    function fusion(gs) {   // fusion simple (position + normale), géométries non indexées
      var pos = [], nor = [];
      gs.forEach(function (g) { var n = g.index ? g.toNonIndexed() : g; pos.push(n.attributes.position.array); nor.push(n.attributes.normal.array); });
      var L = pos.reduce(function (s, a) { return s + a.length; }, 0), P = new Float32Array(L), N = new Float32Array(L), o = 0;
      pos.forEach(function (a, i) { P.set(a, o); N.set(nor[i], o); o += a.length; });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(N, 3)); return g;
    }
    // Paroi épaisse le long d'une polyligne (sens antihoraire ; épaisseur vers la gauche = intérieur)
    function paroi(pts, ep) {
      var n = pts.length, inn = [];
      for (var i = 0; i < n; i++) {
        var p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
        var t1 = norm([p[0] - a[0], p[1] - a[1]]), t2 = norm([b[0] - p[0], b[1] - p[1]]);
        if (i === 0) t1 = t2; if (i === n - 1) t2 = t1;
        var n1 = [-t1[1], t1[0]], n2 = [-t2[1], t2[0]], m = norm([n1[0] + n2[0], n1[1] + n2[1]]), k = ep / Math.max(.3, m[0] * n1[0] + m[1] * n1[1]);
        inn.push([p[0] + m[0] * k, p[1] + m[1] * k]);
      }
      var s = new T.Shape(); s.moveTo(pts[0][0], pts[0][1]);
      for (i = 1; i < n; i++) s.lineTo(pts[i][0], pts[i][1]);
      for (i = n - 1; i >= 0; i--) s.lineTo(inn[i][0], inn[i][1]);
      return s;
    }
    function norm(v) { var l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }
    function arcPts(cx, cy, r, a0, a1, n) { var o = []; for (var i = 0; i <= n; i++) { var t = (a0 + (a1 - a0) * i / n) * PI / 180; o.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } return o; }

    function piece(id, par) { var g = E.piece(id, par); g.userData.nom = FICHES[id] ? FICHES[id].nom : id; return g; }
    function mobile(g, chemin) { g.userData.chemin = chemin; g.userData.base = g.position.clone(); mobiles.push(g); return g; }

    /* ================= 1. BOÎTIER (volute) ================= */
    var gB = piece('boitier');
    var Pz = { plan: 'z' };
    // contour extérieur (plan XY), sens antihoraire
    var contour = [[3.3, 5.0], [-2.3, 5.0]].concat(arcPts(-2.3, 3.4, 1.6, 90, 180, 14).slice(1), [[-3.9, -0.8]], arcPts(0, CY, 3.9, 180, 335, 44).slice(1), arcPts(2.75, -0.6, .7, -25, 0, 5).slice(1), [[3.45, 0.1], [3.3, 0.25]]);
    // flasques latérales
    function flasque(cotePompe) {
      var s = new T.Shape(); s.moveTo(contour[0][0], contour[0][1]); contour.slice(1).forEach(function (p) { s.lineTo(p[0], p[1]); }); s.lineTo(contour[0][0], contour[0][1]);
      if (cotePompe) {
        for (var k = 0; k < 3; k++) {   // 3 fenêtres d'entrée d'air séparées par des nervures
          var a0 = 90 + k * 120 + 14, a1 = a0 + 92, h = new T.Path();
          h.absarc(0, CY, 3.05, a0 * PI / 180, a1 * PI / 180, false); h.absarc(0, CY, 2.3, a1 * PI / 180, a0 * PI / 180, true); s.holes.push(h);
        }
        s.holes.push(cercle(0, CY, .3, true));
      } else s.holes.push(cercle(0, CY, 2.55, true));
      var g = new T.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .07, bevelSize: .07, bevelSegments: 4, curveSegments: 40 }); g.translate(0, 0, cotePompe ? 2.37 : -2.45); return g;
    }
    E.mesh(flasque(true), 'peint', gB, Pz); E.mesh(flasque(false), 'peint', gB, Pz);
    // plaque du logo Métier+ (côté pompe, au-dessus des entrées d'air)
    var gLogo = new T.PlaneGeometry(2.4, 2.4 * 114 / 480); gLogo.translate(-1.0, 3.55, 2.56); E.mesh(gLogo, 'logo', gB, { plan: 'z', aretes: false, ombre: false });
    // paroi de la volute en deux morceaux (ouverture arrière pour le couvercle d'inspection, ouverture du dessus pour l'allumeur)
    var pA = [[-2.0, 5.0], [-2.3, 5.0]].concat(arcPts(-2.3, 3.4, 1.6, 90, 180, 14).slice(1), [[-3.9, 3.0]]);
    var pB = [[-3.9, 1.6], [-3.9, -0.8]].concat(arcPts(0, CY, 3.9, 180, 335, 44).slice(1), arcPts(2.75, -0.6, .7, -25, 0, 5).slice(1), [[3.45, 0.1]]);
    [pA, pB].forEach(function (p) { var g = ext(paroi(p, .22), 4.66, 0, 12); g.translate(0, 0, -2.33); E.mesh(g, 'peint', gB, Pz); });
    var lev = new T.BoxGeometry(.7, .22, 4.66); lev.translate(2.95, 4.89, 0); E.mesh(lev, 'peint', gB, Pz);
    // plaque avant + collet du tube
    var fp = rrect(new T.Shape(), -2.52, .1, 2.52, 5.0, .25); fp.holes.push(cercle(0, AY, 2.04, true));
    var gfp = orienter(ext(fp, .22, .02), 'zy'); gfp.translate(3.32, 0, 0); E.mesh(gfp, 'peint', gB, Pz);
    E.mesh(lathe([[2.04, 3.5], [2.3, 3.5], [2.3, 4.3], [2.42, 4.38], [2.42, 4.6], [2.3, 4.7], [2.04, 4.7], [2.04, 3.5]], 'x', 64, 0, AY, 0), 'peint', gB, Pz);
    var cg = [[2.04, 3.54], [2.85, 3.54]]; for (k = 1; k < 8; k++) { var u0 = k / 8 * PI / 2; cg.push({ r: 2.3 + .55 * (1 - Math.sin(u0)), a: 3.54 + .55 * (1 - Math.cos(u0)) }); } cg.push([2.3, 4.09], [2.04, 4.09], [2.04, 3.54]);
    E.mesh(lathe(cg, 'x', 64, 0, AY, 0), 'peint', gB, Pz);      // congé de fonderie plaque/collet
    E.mesh(hex(.2, .22, 'y', 4.15, AY + 2.36, 0), 'usine', gB, Pz);   // vis de serrage du tube
    [125, 160, 200, 240, 285].forEach(function (d) {            // nervures de fonderie (côté pompe)
      var tt = d * PI / 180, rb = new T.Shape(); rrect(rb, 3.18, -.1, 3.75, .1, .08);
      var gr = new T.ExtrudeGeometry(rb, { depth: .06, bevelEnabled: true, bevelThickness: .05, bevelSize: .03, bevelSegments: 3 }); gr.rotateZ(tt); gr.translate(0, CY, 2.52); E.mesh(gr, 'peint', gB, Pz);
    });
    // vis des flasques (côté pompe) et charnière
    [[-3.4, 3.9], [-3.5, 1.0], [-2.6, -3.5], [0, -4.4], [1.6, -4.2], [2.95, 2.2], [0.5, 4.6], [-1.9, 4.6]].forEach(function (p) {
      E.mesh(lathe([[0, 2.5], [.27, 2.5], {r: .27, a: 2.56}, {r: .24, a: 2.6}, [.22, 2.61], [0, 2.61]], 'z', 32, p[0], p[1], 0), 'peint', gB, Pz);   // bossage
      E.mesh(lathe([[0, 2.61], [.15, 2.61], [.15, 2.66], {r: .13, a: 2.71}, {r: .07, a: 2.74}, [0, 2.745]], 'z', 24, p[0], p[1], 0), 'chrome', gB, Pz);   // vis à tête bombée
    });
    [-1.6, 1.6].forEach(function (z) { var k = new T.BoxGeometry(.32, .22, .8); k.translate(-2.45, 5.08, z); E.mesh(k, 'peint', gB, Pz); });

    /* ================= 2. MOTEUR ================= */
    var gM = mobile(piece('moteur'), [[.84, .94, 0, 0, -10]]);
    E.mesh(lathe([[0.3, -2.52], [2.78, -2.52], [2.78, -2.74], [0.3, -2.74], [0.3, -2.52]], 'z', 64, 0, CY, 0), 'moteur', gM);
    [30, 150, 270].forEach(function (a) {
      var t = a * PI / 180, x = 2.95 * Math.cos(t), y = CY + 2.95 * Math.sin(t);
      var s = cercle(0, 0, .32); var g = ext(s, .18, .02, 24); g.translate(x, y, -2.72); E.mesh(g, 'moteur', gM);
      E.mesh(hex(.2, .18, 'z', x, y, -2.52), 'usine', gM);
    });
    var corps = [[0, -2.74], [2.3, -2.74]].concat(arc(2.3, -2.98, .24, 90, 0, 5), [[2.62, -3.12], [2.62, -3.28], [2.72, -3.32], [2.72, -6.28], [2.62, -6.32], [2.62, -6.48]],
      (function () { var o = []; for (var i = 1; i < 12; i++) { var t = i / 12 * PI / 2; o.push({ r: 0.9 + 1.72 * Math.cos(t), a: -6.48 - .5 * Math.sin(t) }); } return o; })(), [[0.9, -6.98], [0.9, -7.3], [0, -7.3]]);
    E.mesh(lathe(corps, 'z', 72, 0, CY, 0), 'moteur', gM);
    // tirants extérieurs + écrous
    [45, 135, 225, 315].forEach(function (a) {
      var t = a * PI / 180, x = 2.8 * Math.cos(t), y = CY + 2.8 * Math.sin(t);
      E.mesh(droite([x, y, -3.0], [x, y, -6.5], .055, 10), 'tige', gM, { aretes: false });
      E.mesh(hex(.12, .12, 'z', x, y, -6.62), 'usine', gM);
    });
    var k, t;
    for (k = 0; k < 12; k++) {   // fentes d'aération sur la face arrière
      t = (k * 30 + 15) * PI / 180; var fv = new T.BoxGeometry(.42, .09, .03); fv.translate(1.32, 0, 0); fv.rotateZ(t); fv.translate(0, CY, -6.985); E.mesh(fv, 'noirMat', gM, { aretes: false });
    }
    for (k = 0; k < 16; k++) {   // nervures de la flasque avant
      t = k * 22.5 * PI / 180; var nv = new T.BoxGeometry(.08, .22, .3); nv.translate(0, 2.58, -2.97); nv.rotateZ(t); nv.translate(0, CY, 0); E.mesh(nv, 'moteur', gM, { aretes: false });
    }
    var tp = (40) * PI / 180, pl = new T.Group(); gM.add(pl);   // plaque signalétique (sans marque)
    E.mesh(orienter(ext(rrect(new T.Shape(), -.75, -.48, .75, .48, .08), .02, .01), 'zy'), 'inox', pl);
    var gLp = new T.PlaneGeometry(1.24, 1.24 * 114 / 480); gLp.rotateY(PI / 2); gLp.translate(.035, .23, 0); E.mesh(gLp, 'logoClair', pl, { aretes: false, ombre: false });   // logo Métier+ sur la plaque
    [[-.62, -.36], [.62, -.36], [-.62, .36], [.62, .36]].forEach(function (q2) { E.mesh(lathe([[0, 0], [.045, 0], {r: .03, a: .04}, [0, .045]], 'x', 12, .03, q2[1], -q2[0]), 'chrome', pl, { aretes: false }); });
    for (k = 0; k < 3; k++) E.mesh(new T.BoxGeometry(.01, .04, .9 - k * .2).translate(.03, -.05 - k * .11, -.1 + k * .1), 'gris', pl, { aretes: false });
    pl.position.set(2.74 * Math.cos(tp), CY + 2.74 * Math.sin(tp), -4.8); pl.rotation.z = tp;
    // bandes de carcasse, boîte à bornes, bouton de réarmement thermique
    E.mesh(lathe([[2.72, -3.55], [2.76, -3.55], [2.76, -3.65], [2.72, -3.65], [2.72, -3.55]], 'z', 72, 0, CY, 0), 'usine', gM);
    var bb = rrect(new T.Shape(), -.85, -1.0, 1.0, 0, .18), gbb = orienter(ext(bb, .75, .08), 'xz'); gbb.translate(0, CY + 2.62, -5.3); E.mesh(gbb, 'moteur', gM);
    E.mesh(lathe([[0, 0], [.2, 0], [.2, .22], [.16, .26], [0, .26]], 'x', 24, -1.15, CY + 3.0, -4.6), 'noirMat', gM);
    [[-.7, -5.2], [.85, -5.2], [-.7, -4.4], [.85, -4.4]].forEach(function (q2) { E.mesh(lathe([[0, 0], [.08, 0], {r: .06, a: .04}, [0, .05]], 'y', 12, q2[0], CY + 3.45, q2[1]), 'chrome', gM, { aretes: false }); });
    E.mesh(lathe([[0, -6.85], [.2, -6.85], [.2, -7.08], {r: .16, a: -7.13}, [0, -7.14]], 'z', 24, 1.25, CY + .5, 0), 'rouge', gM);
    E.mesh(droite([0, CY, -2.6], [0, CY, -1.3], .25, 24), 'tige', gM);   // arbre

    /* ================= 3. ROUE DE VENTILATEUR ================= */
    var gR = mobile(piece('roue'), [[.9, 1.0, 0, 0, -6]]); gR.position.set(0, CY, 0); gR.userData.base = gR.position.clone();
    E.mesh(lathe([[0.5, -1.62], [2.5, -1.62], [2.5, -1.52], [0.5, -1.52], [0.5, -1.62]], 'z', 72), 'galva', gR, Pz);
    E.mesh(lathe([[0.26, -2.1], [0.5, -2.1], [0.5, -1.0], [0.26, -1.0], [0.26, -2.1]], 'z', 48), 'galva', gR, Pz);
    E.mesh(lathe([[2.02, 1.46], [2.5, 1.46], [2.5, 1.56], [2.02, 1.56], [2.02, 1.46]], 'z', 72), 'galva', gR, Pz);
    var pales = [];
    for (k = 0; k < 40; k++) {
      var th0 = k * 2 * PI / 40, o = [], ii = [];
      for (var s = 0; s <= 6; s++) { var u = s / 6, r = 2.05 + .43 * u, th = th0 + .28 * u; o.push([r * Math.cos(th), r * Math.sin(th)]); }
      var sh = paroi(o, .035), g = ext(sh, 3.0, 0, 6); g.translate(0, 0, -1.52); pales.push(g);
    }
    E.mesh(fusion(pales), 'galva', gR, { plan: 'z', angle: 40 });

    /* ================= 4. ACCOUPLEMENT ================= */
    var gA = mobile(piece('accouplement'), [[.8, .86, 0, 0, 7.6]]); gA.position.set(0, CY, 0); gA.userData.base = gA.position.clone();
    var Px = { plan: 'x' };
    E.mesh(droite([0, 0, .7], [0, 0, 2.9], .13, 20), 'noir', gA, Px);
    E.mesh(hex(.28, .36, 'z', 0, 0, .55), 'noir', gA, Px); E.mesh(hex(.28, .36, 'z', 0, 0, 2.62), 'noir', gA, Px);

    /* ================= 5. POMPE À MAZOUT (+ électrovanne) ================= */
    var gP = mobile(piece('pompe'), [[.7, .8, 0, 0, 11.5]]);
    var corpsP = [[0.24, 2.55], [2.1, 2.55], [2.1, 2.8], [1.98, 2.8]].concat(arc(1.98, 2.92, .12, -90, 0, 3).slice(1), [[2.0, 2.95], [1.85, 3.05], [1.85, 4.95], [1.15, 4.95], [1.15, 4.3], [0.24, 4.3], [0.24, 2.55]]);
    E.mesh(lathe(corpsP, 'z', 72, 0, CY, 0), 'fonte', gP, Px);
    E.mesh(lathe([[1.45, 4.95], [1.97, 4.95], [1.97, 5.36], [1.88, 5.46], [0, 5.46], [0, 5.3], [1.45, 5.3], [1.45, 4.95]], 'z', 72, 0, CY, 0), 'fonte', gP, Px);
    for (k = 0; k < 6; k++) { t = (k * 60 + 30) * PI / 180; E.mesh(hex(.15, .14, 'z', 1.68 * Math.cos(t), CY + 1.68 * Math.sin(t), 5.46), 'usine', gP, Px); }
    [0, 180].forEach(function (a) { var t2 = a * PI / 180; E.mesh(hex(.17, .15, 'z', 1.92 * Math.cos(t2), CY + 1.92 * Math.sin(t2), 2.8), 'usine', gP, Px); });
    // intérieur : engrenage gérotor, arbre, tamis
    var rot = new T.Shape(); for (k = 0; k <= 96; k++) { t = k / 96 * 2 * PI; var rr = .6 + .1 * Math.cos(6 * t); if (k === 0) rot.moveTo(rr * Math.cos(t), rr * Math.sin(t)); else rot.lineTo(rr * Math.cos(t), rr * Math.sin(t)); }
    rot.holes.push(cercle(0, 0, .2, true));
    var gRot = ext(rot, .56, 0); gRot.translate(0, CY, 4.34); E.mesh(gRot, 'usine', gP, Px);
    var ann = cercle(0, 0, 1.12), hh = new T.Path(); for (k = 0; k <= 112; k++) { t = k / 112 * 2 * PI; rr = .79 + .09 * Math.cos(7 * t); if (k === 0) hh.moveTo(rr * Math.cos(t) + .05, rr * Math.sin(t)); else hh.lineTo(rr * Math.cos(t) + .05, rr * Math.sin(t)); }
    ann.holes.push(hh); var gAnn = ext(ann, .56, 0); gAnn.translate(0, CY, 4.34); E.mesh(gAnn, 'fonte', gP, Px);
    E.mesh(droite([0, CY, 2.45], [0, CY, 4.9], .2, 20), 'tige', gP, Px);
    var tam = [lathe([[1.26, 4.98], [1.36, 4.98], [1.36, 5.03], [1.26, 5.03], [1.26, 4.98]], 'z', 48, 0, CY, 0), lathe([[1.26, 5.24], [1.36, 5.24], [1.36, 5.29], [1.26, 5.29], [1.26, 5.24]], 'z', 48, 0, CY, 0)];
    for (k = 0; k < 36; k++) { t = k / 36 * 2 * PI; tam.push(droite([1.31 * Math.cos(t), CY + 1.31 * Math.sin(t), 5.0], [1.31 * Math.cos(t), CY + 1.31 * Math.sin(t), 5.27], .018, 4)); }
    E.mesh(fusion(tam), 'galva', gP, { plan: 'x', aretes: false });
    // régulateur de pression (alésage vertical, piston, ressort, vis de réglage, capuchon)
    var RZ = 3.75;
    E.mesh(lathe([[0.26, 0.7], [0.5, 0.7], [0.5, 2.0], [0.44, 2.08], [0.26, 2.08], [0.26, 0.7]], 'y', 48, 0, 0, RZ), 'fonte', gP, Px);
    E.mesh(lathe([[0, .95], [.24, .95], [.24, 1.3], [.2, 1.34], [0, 1.34]], 'y', 32, 0, 0, RZ), 'usine', gP, Px);
    E.mesh(helice(0, RZ, 1.34, 1.94, .16, 6, .03), 'ressort', gP, { plan: 'x', aretes: false });
    E.mesh(lathe([[0, 1.94], [.24, 1.94], [.24, 2.28], [0, 2.28]], 'y', 32, 0, 0, RZ), 'usine', gP, Px);
    E.mesh(lathe([[0, 2.08], [.36, 2.08], [.4, 2.13], [.4, 2.42], {r: .34, a: 2.5}, {r: .22, a: 2.6}, {r: .08, a: 2.65}, [0, 2.66]], 'y', 6, 0, 0, RZ), 'usine', gP, Px);
    // raccords : gicleur (dessus), aspiration et retour (dessous), purge et manomètre (couvercle)
    function port(x, z, haut) {
      var y0 = CY + (haut ? 1 : -1) * Math.sqrt(1.85 * 1.85 - x * x), sg = haut ? 1 : -1;
      E.mesh(lathe([[0, -.25], [.3, -.25], [.3, .2], [0, .2]], 'y', 36, x, y0 + sg * .05, z), 'fonte', gP, Px);
      var yH = y0 + sg * .25, g = hex(.3, .3, 'y', x, haut ? yH : yH - .3, z); E.mesh(g, 'laiton', gP, Px);
      return yH + sg * .3;
    }
    port(-1.0, 3.3, true);
    var yAsp = port(0.7, 3.9, false), yRet = port(-0.8, 4.25, false);
    E.mesh(droite([0.7, yAsp, 3.9], [0.7, yAsp - .9, 3.9], .19, 20), 'cuivre', gP, Px);
    E.mesh(droite([-0.8, yRet, 4.25], [-0.8, yRet - .9, 4.25], .19, 20), 'cuivre', gP, Px);
    E.mesh(hex(.2, .18, 'z', .95, CY - .95, 5.46), 'laiton', gP, Px);
    E.mesh(droite([.95, CY - .95, 5.64], [.95, CY - .95, 5.9], .07, 12), 'laiton', gP, Px);
    E.mesh(hex(.22, .16, 'z', -.95, CY + .95, 5.46), 'usine', gP, Px);
    E.mesh(lathe([[1.5, 5.455], [1.86, 5.455], [1.86, 5.47], [1.5, 5.47], [1.5, 5.455]], 'z', 72, 0, CY, 0), 'usine', gP, Px);   // portée usinée
    E.mesh(lathe([[1.9, 4.85], [1.99, 4.85], [1.99, 4.97], [1.9, 4.97], [1.9, 4.85]], 'z', 72, 0, CY, 0), 'usine', gP, Px);       // joint de couvercle usiné
    E.mesh(hex(.24, .2, 'x', -2.2, CY - .2, 4.0), 'usine', gP, Px);   // bouchon de vacuomètre
    E.mesh(lathe([[0, -2.0], [.3, -2.0], [.3, -1.6], [0, -1.6]], 'x', 32, 0, CY - .2, 4.0), 'fonte', gP, Px);
    // bossage de l'électrovanne (côté +X)
    E.mesh(lathe([[0, 1.55], [.38, 1.55], [.38, 2.08], [.32, 2.14], [0, 2.14]], 'x', 36, 0, -0.4, 3.7), 'fonte', gP, Px);
    // électrovanne
    var gE = mobile(piece('electrovanne', gP), [[.79, .86, 2.4, 0, 0]]);
    E.mesh(lathe([[0, 2.1], [.22, 2.1], [.22, 3.6], [.16, 3.66], [0, 3.66]], 'x', 32, 0, -0.4, 3.7), 'usine', gE, Px);
    E.mesh(lathe([[.23, 2.2], [.6, 2.2]].concat(arc(.6, 2.27, .07, -90, 0, 3).slice(1), [[.67, 2.27], [.67, 3.23]], arc(.6, 3.23, .07, 0, 90, 3).slice(1), [[.6, 3.3], [.23, 3.3], [.23, 2.2]]), 'x', 64, 0, -0.4, 3.7), 'noir', gE, Px);
    E.mesh(hex(.28, .18, 'x', 3.3, -0.4, 3.7), 'usine', gE, Px);
    E.mesh(lathe([[0, .2], [.17, .2], [.17, .36], {r: .14, a: .42}, [.1, .44], [0, .44]], 'y', 24, 2.75, -0.4, 3.7), 'noirMat', gE, Px);   // passe-fil de la bobine
    [[-.045, 'noirMat'], [.045, 'blanc']].forEach(function (w) {
      var pts = [[2.75 + w[0], .4, 3.7], [2.75 + w[0], .75, 3.7], [2.6 + w[0], 1.15, 3.62], [2.25 + w[0], 1.42, 3.55]];
      E.mesh(tube(pts, .04, 10), w[1], gE, { plan: 'x', aretes: false, cap: false });
      E.mesh(droite([2.25 + w[0], 1.42, 3.55], [2.0 + w[0], 1.52, 3.52], .055, 10), 'laiton', gE, { plan: 'x', aretes: false });   // cosse
    });

    /* ================= 6. VOLET D'AIR + BANDE D'AIR ================= */
    function disqueAir(id, rot, z, Rext, poignee) {
      var g0 = piece(id), s = cercle(0, 0, Rext);
      for (var k2 = 0; k2 < 3; k2++) {
        var a0 = (90 + k2 * 120 + 14 + rot) * PI / 180, a1 = a0 + 92 * PI / 180, h = new T.Path();
        h.absarc(0, 0, 3.05, a0, a1, false); h.absarc(0, 0, 2.38, a1, a0, true); s.holes.push(h);
      }
      s.holes.push(cercle(0, 0, 2.3, true));
      var g = ext(s, .05, .01, 64); g.translate(0, CY, z); E.mesh(g, id === 'volet' ? 'galva' : 'inox', g0, Pz);
      if (poignee) {
        var p = rrect(new T.Shape(), Rext - .2, -.35, Rext + .55, .35, .15); p.holes.push(rrect(new T.Path(), Rext + .1, -.08, Rext + .38, .08, .07));
        var gp = ext(p, .05, .01); gp.rotateZ(-38 * PI / 180); gp.translate(0, CY, z); E.mesh(gp, 'inox', g0, Pz);
        var t3 = -38 * PI / 180; E.mesh(hex(.15, .16, 'z', (Rext + .24) * Math.cos(t3), CY + (Rext + .24) * Math.sin(t3), z + .06), 'usine', g0, Pz);
      }
      return g0;
    }
    mobile(disqueAir('volet', 38, 2.53, 3.22, false), [[.74, .82, 0, 0, 3.6]]);
    mobile(disqueAir('bande', -24, 2.6, 3.3, true), [[.74, .82, 0, 0, 5.6]]);

    /* ================= 7. LIGNE DE MAZOUT (pompe → ligne de gicleur) ================= */
    var gL = mobile(piece('ligneMazout'), [[.14, .22, 0, 0, 3.1], [.22, .28, 0, 2.3, 0]]);
    E.mesh(tube([[-2.35, AY, .95], [-2.35, AY, 2.0], [-2.35, AY, 2.7], [-2.15, 2.56, 3.18], [-1.55, 2.28, 3.3], [-1.08, 1.9, 3.3], [-1.0, 1.85, 3.3], [-1.0, 1.6, 3.3]], .125, 16), 'cuivre', gL, { plan: 'z', cap: false });
    E.mesh(hex(.27, .3, 'z', -2.35, AY, .78), 'laiton', gL, Pz);
    E.mesh(hex(.27, .3, 'y', -1.0, 1.31, 3.3), 'laiton', gL, Pz);

    /* ================= 8. ENSEMBLE DE LA LIGNE DE GICLEUR ================= */
    var ens = new T.Group(); E.root.add(ens); mobile(ens, [[.42, .54, 7.6, 0, 0]]);
    // ligne de gicleur
    var gLG = mobile(piece('ligneGicleur', ens), []);
    E.mesh(lathe([[.12, -2.0], [.19, -2.0], [.19, 10.02], [.12, 10.02], [.12, -2.0]], 'x', 32, 0, AY, 0), 'acier', gLG, Pz);
    E.mesh(tube([[-2.0, AY, 0], [-2.2, AY, .06], [-2.33, AY, .2], [-2.35, AY, .4], [-2.35, AY, .55]], .19, 20), 'acier', gLG, { plan: 'z', cap: false });
    E.mesh(hex(.3, .26, 'z', -2.35, AY, .52), 'laiton', gLG, Pz);
    // porte-gicleur
    var gPG = mobile(piece('porteGicleur', ens), [[.62, .7, 1.2, 0, 0]]);
    E.mesh(hex(.31, .42, 'x', 9.96, AY, 0), 'laiton', gPG, Pz);
    E.mesh(lathe([[.2, 10.38], [.28, 10.38], [.28, 10.58], [.25, 10.62], [.2, 10.62], [.2, 10.38]], 'x', 48, 0, AY, 0), 'laiton', gPG, Pz);
    // gicleur
    var gG = mobile(piece('gicleur', ens), [[.58, .66, 2.4, 0, 0]]);
    var fil = [[0, 10.46]]; for (k = 0; k < 6; k++) { fil.push([k % 2 ? .17 : .195, 10.47 + k * .033]); } fil.push([.19, 10.66]);
    E.mesh(lathe(fil.concat([[.3, 10.66], [.3, 10.9], [.26, 10.94], [.24, 10.94], {r: .2, a: 11.02}, {r: .14, a: 11.1}, [.1, 11.15], [0, 11.15]]), 'x', 48, 0, AY, 0), 'laiton', gG, Pz);
    E.mesh(hex(.3, .24, 'x', 10.66, AY, 0, .03), 'laiton', gG, Pz);
    E.mesh(lathe([[0, 11.148], [.03, 11.148], [.03, 11.152], [0, 11.152]], 'x', 16, 0, AY, 0), 'noirMat', gG, { plan: 'z', aretes: false });
    // électrodes (isolants de céramique, tiges, bride)
    var gEl = mobile(piece('electrodes', ens), [[.64, .72, 0, 1.7, 0]]);
    var EY = AY + .62, TIPX = 11.15 + 1 / 16, TIPY = AY + 5 / 16, GAP = 5 / 32;
    [1, -1].forEach(function (sg) {
      E.mesh(lathe([[0, 3.0], [.15, 3.0], [.19, 3.05], [.19, 9.35], [.15, 9.4], [0, 9.4]], 'x', 40, 0, EY, sg * .32), 'ceram', gEl, Pz);
      E.mesh(new T.SphereGeometry(.038, 16, 12).translate(TIPX, TIPY, sg * GAP / 2), 'tige', gEl, { plan: 'z', aretes: false });   // pointe pleine
      E.mesh(new T.SphereGeometry(.038, 16, 12).translate(.72, EY, sg * .32), 'tige', gEl, { plan: 'z', aretes: false });
      E.mesh(tube([[0.72, EY, sg * .32], [3.0, EY, sg * .32], [9.3, EY, sg * .32], [10.5, EY, sg * .32], [10.85, EY - .1, sg * .2], [TIPX, TIPY, sg * GAP / 2]], .038, 12), 'tige', gEl, { plan: 'z', aretes: false, cap: false });
    });
    var cl = rrect(new T.Shape(), -.62, 2.32, .62, 3.5, .2); cl.holes.push(cercle(0, AY, .19, true), cercle(.32, EY, .19, true), cercle(-.32, EY, .19, true));
    var gcl = orienter(ext(cl, .3, .03), 'zy'); gcl.translate(7.8, 0, 0); E.mesh(gcl, 'inox', gEl, Pz);
    E.mesh(hex(.14, .16, 'y', 7.97, 3.52, 0), 'usine', gEl, Pz);
    // tête de combustion
    var gT = mobile(piece('tete', ens), [[.54, .62, 3.8, 0, 0]]);
    var dq = cercle(0, AY, 1.66); dq.holes.push(cercle(0, AY, .5, true));
    for (k = 0; k < 8; k++) {
      var a = (k * 45 + 22.5) * PI / 180, hs = new T.Path(), q = [[.72, -.09], [1.34, -.13], [1.34, .13], [.72, .09]];
      q.forEach(function (p, i) { var x = p[0] * Math.cos(a) - p[1] * Math.sin(a), y = AY + p[0] * Math.sin(a) + p[1] * Math.cos(a); if (i === 0) hs.moveTo(x, y); else hs.lineTo(x, y); });
      dq.holes.push(hs);
    }
    var gdq = orienter(ext(dq, .05, .01, 48), 'zy'); gdq.translate(11.23, 0, 0); E.mesh(gdq, 'inox', gT, Pz);
    E.mesh(lathe([[1.5, 10.7], [1.56, 10.7], [1.7, 11.24], [1.64, 11.24], [1.5, 10.7]], 'x', 72, 0, AY, 0), 'inox', gT, Pz);
    E.mesh(lathe([[.33, 9.86], [.42, 9.86], [.42, 9.98], [.33, 9.98], [.33, 9.86]], 'x', 32, 0, AY, 0), 'inox', gT, Pz);
    [90, 210, 330].forEach(function (d) { var t4 = d * PI / 180; E.mesh(tube([[9.93, AY + .4 * Math.sin(t4), .4 * Math.cos(t4)], [10.6, AY + .55 * Math.sin(t4), .55 * Math.cos(t4)], [11.22, AY + .62 * Math.sin(t4), .62 * Math.cos(t4)]], .035, 8), 'inox', gT, { plan: 'z', aretes: false, cap: false }); });

    /* ================= 9. TUBE DE SOUFFLE ================= */
    var gTu = mobile(piece('tube'), [[.2, .32, 8.6, 0, 0], [.32, .42, 0, -7.4, 0]]);
    E.mesh(lathe([[1.93, 3.6], [2.0, 3.6], [2.0, 11.0], [1.76, 11.8], [1.69, 11.8], [1.93, 11.0], [1.93, 3.6]], 'x', 96, 0, AY, 0), 'acier', gTu, Pz);

    /* ================= 10. BRIDE DE MONTAGE (+ joint) ================= */
    var gBr = mobile(piece('bride'), [[.2, .32, 8.6, 0, 0], [.32, .42, 0, -7.4, 0], [.42, .5, 6.2, 0, 0]]);
    var bp = rrect(new T.Shape(), -3.1, AY - 3.1, 3.1, AY + 3.1, 1.1); bp.holes.push(cercle(0, AY, 2.04, true));
    for (k = 0; k < 4; k++) {
      a = (45 + k * 90) * PI / 180; var sl = new T.Path(), c1 = [2.5 * Math.cos(a), AY + 2.5 * Math.sin(a)], c2 = [3.25 * Math.cos(a), AY + 3.25 * Math.sin(a)];
      sl.absarc(c1[0], c1[1], .17, a + PI / 2, a + 3 * PI / 2, false); sl.absarc(c2[0], c2[1], .17, a - PI / 2, a + PI / 2, false); bp.holes.push(sl);
    }
    var gbp = orienter(ext(bp, .1, .015, 32), 'zy'); gbp.translate(7.0, 0, 0); E.mesh(gbp, 'galva', gBr, Pz);
    E.mesh(lathe([[2.03, 6.4], [2.22, 6.4], [2.22, 7.0], [2.03, 7.0], [2.03, 6.4]], 'x', 72, 0, AY, 0), 'galva', gBr, Pz);
    E.mesh(hex(.2, .24, 'y', 6.7, AY + 2.2, 0), 'usine', gBr, Pz);
    E.mesh(lathe([[2.04, 7.13], [2.95, 7.13], [2.95, 7.3], [2.04, 7.3], [2.04, 7.13]], 'x', 72, 0, AY, 0), 'joint', gBr, Pz);

    /* ================= 11. ALLUMEUR ÉLECTRONIQUE (+ cellule au CdS) ================= */
    var gAl = mobile(piece('allumeur'), [[0, .12, 0, 7.6, 0]]);
    var sb = orienter(ext(rrect(new T.Shape(), -2.7, -2.62, 2.95, 2.62, .25), .08, .015), 'xz'); sb.translate(0, 5.0, 0); E.mesh(sb, 'galva', gAl);
    [-1.6, 0, 1.6].forEach(function (z) { E.mesh(lathe([[0, -.3], [.1, -.3], [.1, .3], [0, .3]], 'z', 20, -2.7, 5.1, z), 'chrome', gAl); });
    var cb = orienter(ext(rrect(new T.Shape(), -2.3, -1.65, 2.05, 1.65, .45), 1.45, .16, 24), 'xz'); cb.translate(0, 5.26, 0); E.mesh(cb, 'noir', gAl);
    E.mesh(lathe([[0, -2.66], [.15, -2.66], [.15, -2.46], [0, -2.46]], 'x', 24, 0, 6.0, -1.3), 'noirMat', gAl);   // passe-fil des fils d'alimentation
    var pn = orienter(ext(rrect(new T.Shape(), -1.7, -1.15, 1.45, 1.15, .3), .04, .02), 'xz'); pn.translate(0, 6.87, 0); E.mesh(pn, 'gris', gAl);
    [[2.7, 2.35], [2.7, -2.35], [-2.4, 2.35], [-2.4, -2.35]].forEach(function (p) { E.mesh(lathe([[0, 5.09], [.15, 5.09], [.15, 5.13], {r: .13, a: 5.17}, {r: .07, a: 5.2}, [0, 5.205]], 'y', 24, p[0], 0, p[1]), 'chrome', gAl); });
    [1, -1].forEach(function (sg) {
      E.mesh(lathe([[0, 4.72], [.2, 4.72], [.2, 5.0], [0, 5.0]], 'y', 24, 1.0, 0, sg * .32), 'noir', gAl);
      E.mesh(helice(1.0, sg * .32, 3.32, 4.74, .085, 11, .022), 'ressort', gAl, { aretes: false });
      E.mesh(lathe([[0, 3.258], [.09, 3.258], {r: .1, a: 3.29}, [.1, 3.33], [0, 3.33]], 'y', 20, 1.0, 0, sg * .32), 'ressort', gAl, { aretes: false });   // embout de contact centré sur la tige
    });
    var mFF = coul(0xe5bf2a), mCds = coul(0xb0562a, { roughness: .3, metalness: .2 });   // matières à part : fils F-F et pastille de la cellule (s'allument en marche)
    var gC = mobile(piece('cellule', gAl), [[.12, .2, -3.6, -.4, 0]]);
    E.mesh(lathe([[0, -2.35], [.3, -2.35], [.34, -2.3], [.34, -1.8], [.3, -1.75], [0, -1.75]], 'x', 40, 0, 4.42, 0), 'noirMat', gC);
    rmesh(lathe([[0, -1.76], [.25, -1.76], [.25, -1.72], [0, -1.72]], 'x', 40, 0, 4.42, 0), mCds, gC);
    E.mesh(lathe([[.24, -1.78], [.31, -1.78], [.31, -1.7], [.24, -1.7], [.24, -1.78]], 'x', 40, 0, 4.42, 0), 'usine', gC);
    var bk = new T.BoxGeometry(.55, .3, .7); bk.translate(-2.05, 4.86, 0); E.mesh(bk, 'galva', gC);
    [.05, -.05].forEach(function (z) { rmesh(tube([[-2.34, 4.42, z], [-2.6, 4.42, z], [-2.95, 4.3, z + .2], [-3.25, 4.03, .55 + z * .8], [-3.4, 3.95, .55 + z * .6]], .032, 8), mFF, gC); });
    E.mesh(lathe([[0, -3.52], [.08, -3.52], [.08, -3.38], [0, -3.38]], 'x', 16, 0, 3.95, .55), 'noirMat', gC, { aretes: false });   // connecteur

    /* ================= 12. CONTRÔLE PRIMAIRE R8184G (protecto-relais) =================
       Contrôle primaire à cellule au CdS, sur une boîte de jonction de 4 × 4 po fixée à l'arrière du boîtier.
       Repère local : u = z, v = hauteur par rapport à YR, w = distance au-dessus de la plaque de base (vers l'arrière, −x).
       Aucune marque. Dimensions d'après la notice (à valider) : base ≈ 100 × 100 mm, hauteur ≈ 65 mm. */
    var XR = -5.18, YR = -.65;
    function rbx(u0, u1, v0, v1, w0, w1) { var g = new T.BoxGeometry(w1 - w0, v1 - v0, u1 - u0); g.translate(XR - (w0 + w1) / 2, YR + (v0 + v1) / 2, (u0 + u1) / 2); return g; }
    function rcy(u, v, w0, w1, r, seg) { return lathe([[0, XR - w1], [r, XR - w1], [r, XR - w0], [0, XR - w0]], 'x', seg || 24, 0, YR + v, u); }
    function rrr(p, u0, v0, u1, v1, r) { return rrect(p, -u1, v0, -u0, v1, r); }
    function rpl(shape, wHaut, ep, bev) { var g = orienter(ext(shape, ep, bev || 0, 24), 'zy'); g.translate(XR - wHaut, YR, 0); return g; }   // de w = wHaut (dessus) à wHaut − ep
    function rmesh(geo, mat, par) { var m = new T.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; par.add(m); return m; }
    function coul(h, o) { o = o || {}; o.color = new T.Color(h).convertSRGBToLinear(); if (o.roughness === undefined) o.roughness = .45; return new T.MeshStandardMaterial(o); }
    function plaque(L, H, dessin, u, v, w, lu, lv, par) {   // plaquette imprimée (texture canvas), face vers l'arrière
      var c = document.createElement('canvas'); c.width = L; c.height = H; dessin(c.getContext('2d'), L, H);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8;
      var g = new T.PlaneGeometry(lu, lv); g.rotateY(-PI / 2); g.translate(XR - w, YR + v, u);
      var m = new T.Mesh(g, new T.MeshStandardMaterial({ map: t, roughness: .6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; par.add(m); return m;
    }
    var POLICE = 'Arial, Helvetica, sans-serif';
    var mOrange = coul(0xf07a12), mVoyant = coul(0x5a1714, { roughness: .25 });

    var gPr = mobile(piece('primaire'), [[.04, .14, -3.0, 0, 0]]);
    /* -- boîte de jonction 4 × 4 po (raccords du 120 V) -- */
    var bj = rrr(new T.Shape(), -2, -2, 2, 2, .14); bj.holes.push(rrr(new T.Path(), -1.94, -1.94, 1.94, 1.94, .1));
    E.mesh(rpl(bj, 0, 1.07), 'galva', gPr);
    E.mesh(rpl(rrr(new T.Shape(), -2, -2, 2, 2, .14), -1.07, .06), 'galva', gPr);
    E.mesh(lathe([[0, -2.36], [.24, -2.36], [.24, -2.0], [0, -2.0]], 'z', 24, -4.63, YR, 0), 'galva', gPr);   // raccord du conduit du moteur
    E.mesh(hex(.3, .12, 'z', -4.63, YR, -2.48), 'galva', gPr);
    E.mesh(lathe([[0, YR - 2.3], [.24, YR - 2.3], [.24, YR - 2.0], [0, YR - 2.0]], 'y', 24, -4.63, 0, 1.0), 'galva', gPr);   // raccord du conduit d'alimentation
    E.mesh(hex(.3, .12, 'y', -4.63, YR - 2.42, 1.0), 'galva', gPr);
    [-1.3, 1.4].forEach(function (z) { E.mesh(lathe([[0, YR + 1.98], [.15, YR + 1.98], [.15, YR + 2.14], {r: .12, a: YR + 2.18}, [0, YR + 2.18]], 'y', 20, -4.63, 0, z), 'noirMat', gPr); });   // passe-fils (allumeur, électrovanne)

    /* -- contrôle : plaque de base, mécanisme, barrette basse tension -- */
    var gRl = mobile(new T.Group(), [[.14, .24, -2.6, 0, 0]]); gPr.add(gRl);
    E.mesh(rpl(rrr(new T.Shape(), -2, -2, 2, 2, .16), .06, .06), 'acier', gRl);
    [[-1.9, -1.9], [1.9, -1.9]].forEach(function (p) { E.mesh(rcy(p[0], p[1], .06, .1, .075, 16), 'chrome', gRl, { aretes: false }); });
    // 3 fils 120 V qui descendent dans la boîte de jonction : noir = L1, blanc = L2, orange = moteur + allumage + électrovanne
    [[-.5, 'noirMat'], [0, 'blanc'], [.5, null]].forEach(function (f) {
      var gf = tube([[XR - .05, YR - 1.2, f[0]], [XR + .35, YR - 1.2, f[0]], [XR + .68, YR - .95, f[0]], [XR + .7, YR - .45, f[0]]], .045, 10);
      if (f[1]) E.mesh(gf, f[1], gRl, { aretes: false }); else rmesh(gf, mOrange, gRl);
      E.mesh(lathe([[0, YR - .5], [.11, YR - .5], [.095, YR - .38], {r: .06, a: YR - .2}, [0, YR - .17]], 'y', 16, XR + .7, 0, f[0]), 'jaune', gRl, { aretes: false });   // marette
    });
    // transformateur 24 V
    E.mesh(rbx(-1.5, -.3, .0, .95, .06, 1.0), 'gris', gRl);
    E.mesh(rbx(-1.26, -.54, -.18, 1.13, .2, .86), 'cuivre', gRl);
    // relais (bobine, armature, lames de contact 1K1 et 1K2)
    E.mesh(rbx(.38, 1.46, .04, .14, .06, 1.12), 'acier', gRl);
    E.mesh(rcy(.92, .56, .1, .86, .3, 28), 'cuivre', gRl);
    [.06, .86].forEach(function (w) { E.mesh(rcy(.92, .56, w, w + .05, .35, 28), 'noir', gRl); });
    E.mesh(rbx(.5, 1.34, .14, .95, .95, 1.0), 'acier', gRl);
    [.62, 1.22].forEach(function (u) {
      E.mesh(rbx(u - .08, u + .08, .2, 1.05, 1.1, 1.125), 'laiton', gRl);
      E.mesh(rcy(u, .95, 1.0, 1.1, .055, 14), 'chrome', gRl, { aretes: false });
    });
    // interrupteur de sécurité : bilame + élément chauffant, bouton rouge de réarmement, levier d'essai
    E.mesh(rbx(-1.55, -.6, -1.6, -.55, .06, .9), 'noir', gRl);
    E.mesh(rbx(-1.4, -.72, -.45, -.41, .2, .86), 'laiton', gRl);
    E.mesh(rcy(-1.06, -.3, .2, .8, .07, 16), 'ceram', gRl, { aretes: false });
    var gBt = new T.Group(); gRl.add(gBt);   // bouton : sort de COURSE quand le contrôle se met en sécurité
    E.mesh(lathe([[0, XR - 2.54], {r: .15, a: XR - 2.535}, {r: .2, a: XR - 2.5}, [.21, XR - 2.46], [.21, XR - .9], [0, XR - .9]], 'x', 32, 0, YR - 1.05, -1.06), 'rouge', gBt);
    E.mesh(rbx(-.5, -.4, -1.12, -.98, .9, 2.5), 'noir', gRl);
    E.mesh(rbx(-.53, -.37, -1.16, -.94, 2.5, 2.6), 'noir', gRl);
    // petite carte (triac, résistances, condensateur)
    E.mesh(rbx(.2, 1.55, -1.62, -.36, .3, .35), 'cds', gRl);
    [[.3, -1.5], [1.45, -1.5], [.3, -.48], [1.45, -.48]].forEach(function (p) { E.mesh(rcy(p[0], p[1], .06, .3, .05, 12), 'chrome', gRl, { aretes: false }); });
    E.mesh(rbx(.42, .78, -.78, -.66, .35, .82), 'noir', gRl);
    E.mesh(rbx(.42, .78, -.66, -.63, .35, 1.0), 'usine', gRl);
    [-1.0, -1.22].forEach(function (v) { E.mesh(lathe([[0, .38], [.055, .38], [.055, .8], [0, .8]], 'z', 14, XR - .42, YR + v, 0), 'joint', gRl, { aretes: false }); });
    E.mesh(rbx(1.0, 1.42, -1.5, -1.3, .35, .7), 'jaune', gRl);
    // barrette basse tension apparente : T T (thermostat), F F (cellule au CdS)
    E.mesh(rbx(-1.5, 1.5, 1.25, 1.95, .06, .5), 'noir', gRl);
    [-1.42, -.7, 0, .7, 1.42].forEach(function (u) { E.mesh(rbx(u - .04, u + .04, 1.5, 1.95, .5, .64), 'noir', gRl); });
    [-1.05, -.35, .35, 1.05].forEach(function (u) {
      E.mesh(rbx(u - .2, u + .2, 1.54, 1.9, .5, .53), 'laiton', gRl);
      E.mesh(rcy(u, 1.72, .53, .6, .13, 20), 'chrome', gRl);
      E.mesh(rbx(u - .11, u + .11, 1.705, 1.735, .6, .606), 'noirMat', gRl, { aretes: false });
    });
    plaque(580, 44, function (g, L, H) {
      g.fillStyle = '#17191c'; g.fillRect(0, 0, L, H); g.fillStyle = '#f2f2ee'; g.font = 'bold 36px ' + POLICE; g.textAlign = 'center'; g.textBaseline = 'middle';
      [['T', -1.05], ['T', -.35], ['F', .35], ['F', 1.05]].forEach(function (m) { g.fillText(m[0], (m[1] + 1.45) / 2.9 * L, H / 2 + 2); });
    }, 0, 1.38, .502, 2.9, .22, gRl);

    /* -- couvercle gris (s'enlève) : fentes de ventilation, plaque, voyant -- */
    var gCv = mobile(new T.Group(), [[.24, .34, -2.7, 0, 0]]); gRl.add(gCv);
    var cvR = rrr(new T.Shape(), -1.85, -1.85, 1.85, 1.2, .3); cvR.holes.push(rrr(new T.Path(), -1.79, -1.79, 1.79, 1.14, .25));
    E.mesh(rpl(cvR, 2.26, 2.2), 'gris', gCv);
    var cvT = orienter(ext(rrr(new T.Shape(), -1.78, -1.78, 1.78, 1.13, .23), .02, .07, 24), 'zy'); cvT.translate(XR - 2.4 + .07, YR, 0); E.mesh(cvT, 'gris', gCv);
    [.3, .5, .7, .9].forEach(function (v) { E.mesh(rbx(-1.35, 1.35, v - .035, v + .035, 2.39, 2.404), 'noirMat', gCv, { aretes: false }); });   // fentes du dessus
    [-1, 1].forEach(function (sg) { [-1.1, -.8, -.5, -.2, .1].forEach(function (v) { E.mesh(rbx(sg * 1.85 - .006, sg * 1.85 + .006, v - .05, v + .05, 1.0, 2.0), 'noirMat', gCv, { aretes: false }); }); });   // fentes des côtés
    E.mesh(lathe([[.2, XR - 2.44], [.31, XR - 2.44], [.31, XR - 2.39], [.2, XR - 2.39], [.2, XR - 2.44]], 'x', 32, 0, YR - 1.05, -1.06), 'noirMat', gCv);   // collerette du bouton
    E.mesh(rbx(-.52, -.38, -1.4, -.9, 2.39, 2.404), 'noirMat', gCv, { aretes: false });   // fente du levier
    var voyant = rmesh(lathe([[0, XR - 2.47], {r: .05, a: XR - 2.46}, {r: .075, a: XR - 2.42}, [.075, XR - 2.39], [0, XR - 2.39]], 'x', 20, 0, YR - .3, -1.06), mVoyant, gCv);
    E.mesh(lathe([[.075, XR - 2.415], [.11, XR - 2.415], [.11, XR - 2.39], [.075, XR - 2.39], [.075, XR - 2.415]], 'x', 20, 0, YR - .3, -1.06), 'chrome', gCv, { aretes: false });
    plaque(540, 348, function (g, L, H) {
      g.fillStyle = '#e8e5da'; g.fillRect(0, 0, L, H); g.strokeStyle = '#2a2e33'; g.lineWidth = 6; g.strokeRect(12, 12, L - 24, H - 24);
      g.fillStyle = '#1c1e21'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 104px ' + POLICE; g.fillText('R8184G', L / 2, 108);
      g.fillRect(60, 176, L - 120, 5);
      g.font = 'bold 44px ' + POLICE; g.fillText('CONTRÔLE PRIMAIRE', L / 2, 228);
      g.font = '38px ' + POLICE; g.fillText('Protecto-relais', L / 2, 290);
    }, .72, -.98, 2.402, 1.8, 1.16, gCv);

    /* ================= 13. COUVERCLE D'INSPECTION (regard) ================= */
    var gCo = mobile(piece('couvercle'), [[.08, .18, -3.2, 0, 0]]);
    var cv = rrect(new T.Shape(), -2.45, 1.4, 2.45, 3.7, .3); cv.holes.push(cercle(0, AY, .34, true));
    var gcv = orienter(ext(cv, .1, .02), 'zy'); gcv.translate(-4.03, 0, 0); E.mesh(gcv, 'peint', gCo, Pz);
    E.mesh(lathe([[.33, -4.24], [.52, -4.24], [.55, -4.2], [.55, -4.06], [.33, -4.06], [.33, -4.24]], 'x', 48, 0, AY, 0), 'usine', gCo, Pz);
    E.mesh(lathe([[0, -4.16], [.34, -4.16], [.34, -4.08], [0, -4.08]], 'x', 48, 0, AY, 0), 'verre', gCo, { plan: 'z', cap: false });
    [[2.15, 1.7], [-2.15, 1.7], [2.15, 3.4], [-2.15, 3.4]].forEach(function (p) {
      E.mesh(lathe([[0, -4.05], [.14, -4.05], {r: .12, a: -4.1}, {r: .06, a: -4.13}, [0, -4.135]], 'x', 24, 0, p[1], p[0]), 'usine', gCo, Pz);
    });

    /* ================= Câblage (décor, masqué dès que l'on éclate) ================= */
    var cab = new T.Group(); E.root.add(cab);
    // allumeur ← boîte de jonction : fil orange (du contrôle) + blanc (neutre), jusqu'au passe-fil de l'allumeur
    [[-.045, null], [.045, 'blanc']].forEach(function (w) {
      var gw = tube([[-4.63, YR + 2.1, -1.3 + w[0]], [-4.63, 2.3, -1.35 + w[0]], [-4.5, 4.4, -1.55 + w[0]], [-3.6, 5.8, -1.4 + w[0]], [-3.0, 6.0, -1.3 + w[0]], [-2.62, 6.0, -1.3 + w[0]]], .04, 10);
      if (w[1]) E.mesh(gw, w[1], cab, { aretes: false }); else rmesh(gw, mOrange, cab);
    });
    // moteur ← boîte de jonction : conduit flexible, du raccord de la boîte au passe-fil de la boîte du moteur
    E.mesh(tube([[-4.63, YR, -2.45], [-4.63, YR, -3.2], [-4.3, .3, -4.3], [-3.2, 1.6, -4.6], [-2.1, 2.2, -4.6], [-1.18, 2.2, -4.6]], .16, 14), 'galva', cab, { aretes: false });
    // alimentation 120 V (par le limiteur) : conduit sortant du dessous de la boîte de jonction
    E.mesh(tube([[-4.63, YR - 2.3, 1.0], [-4.63, -3.9, 1.0], [-5.0, -5.2, 1.25], [-5.6, -6.4, 1.5]], .16, 14), 'galva', cab, { aretes: false });
    // cellule → bornes F-F : du connecteur, par le passe-fil de la paroi arrière, aux 2 vis de droite de la barrette
    E.mesh(lathe([[.06, -3.8], [.15, -3.8], [.15, -3.58], [.06, -3.58], [.06, -3.8]], 'x', 20, 0, 3.95, .55), 'noirMat', cab, { aretes: false });   // passe-fil de paroi
    [[-.035, .35], [.035, 1.05]].forEach(function (w) {
      rmesh(tube([[-3.53, 3.95, .55 + w[0]], [-3.9, 3.95, .55 + w[0]], [-4.5, 3.6, .6 + w[0]], [-5.3, 2.7, w[1]], [-5.68, 1.9, w[1]], [-5.73, YR + 1.74, w[1]]], .03, 8), mFF, cab);
    });
    // thermostat → bornes T-T : 2 conducteurs (rouge, blanc) puis câble basse tension qui descend le long de la boîte
    [[-1.05, 'rouge'], [-.35, 'blanc']].forEach(function (w) {
      E.mesh(tube([[-5.73, YR + 1.74, w[0]], [-5.7, 1.5, w[0]], [-5.62, 1.85, w[0] * .5 - .75], [-5.6, 2.05, -1.3]], .03, 8), w[1], cab, { aretes: false });
    });
    rmesh(tube([[-5.6, 2.02, -1.25], [-5.6, 2.2, -1.75], [-5.6, 1.9, -2.3], [-5.6, .6, -2.5], [-5.6, -3.6, -2.5], [-5.9, -6.4, -2.7]], .055, 12), coul(0xb49a70, { roughness: .6 }), cab);
    // électrovanne → boîte de jonction : câble gainé à 2 conducteurs, du bout des cosses au passe-fil de la boîte
    E.mesh(lathe([[0, 1.86], [.09, 1.86], [.09, 2.06], [0, 2.06]], 'x', 16, 0, 1.53, 3.52), 'noirMat', cab, { aretes: false });   // manchon sur les cosses
    E.mesh(tube([[1.9, 1.54, 3.52], [1.4, 1.9, 3.2], [-.2, 3.9, 2.95], [-2.4, 4.45, 2.85], [-3.9, 4.2, 2.6], [-4.5, 2.9, 1.9], [-4.63, 2.1, 1.45], [-4.63, YR + 2.1, 1.4]], .065, 12), 'gris', cab, { aretes: false });

    /* ---------- Bilan ---------- */
    E.root.updateMatrixWorld(true);
    var b = new T.Box3();
    mobiles.forEach(function (g) {
      b.setFromObject(g); var c = b.getCenter(V(0, 0, 0));
      g.userData.centre0 = g.parent.worldToLocal(c.clone());     // repère du parent (suit l'ensemble)
    });
    E.pieces.forEach(function (g) { b.setFromObject(g); g.userData.c0 = b.getCenter(V(0, 0, 0)); g.userData.p0 = g.getWorldPosition(V(0, 0, 0)); });
    return { mobiles: mobiles, cablage: cab, relais: { bouton: gBt, voyant: voyant, course: .14, matVoyant: mVoyant, matOrange: mOrange, matFF: mFF, matCds: mCds }, roue: gR, accouplement: gA, ensemble: ens,
      repere: { AY: AY, CY: CY, gicleurX: 11.15, tipX: TIPX, tipY: TIPY, gap: GAP, teteX: 11.25, tubeFinX: 11.8 } };
  }

  C3.pieces = Object.freeze({ construire: construire, FICHES: FICHES });
})(Chauffage3D);
