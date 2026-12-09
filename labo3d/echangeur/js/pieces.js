/* =====================================================================
   Ventilation3D.pieces — échangeur d'air résidentiel (VRC : ventilateur
   récupérateur de chaleur), modèle GÉNÉRIQUE (aucune marque) suspendu
   au sous-sol : boîtier isolé et porte, 4 bouches rondes sur le dessus,
   noyau à courants croisés, 2 ventilateurs, 2 filtres, volet de
   dégivrage, bac et drain de condensat. Décor : mur extérieur (vu en
   transparence), sol dehors, solives, bout de plancher de l'étage.
   Unités : 1 unité = 1 cm (proportions simplifiées pour l'enseignement).
   Repère : X = largeur (mur extérieur à −X, maison à +X), Y = vertical
   (plancher du sous-sol = 0), Z = profondeur (porte du côté +Z).
   Chaque pièce : groupe E.piece(id) ; trajet d'éclatement userData.chemin =
   [[début, fin, dx, dy, dz], …] (t de 0 à 1, déplacements cumulés).
   (Espace de noms « Ventilation3D » conservé : le moteur 3D est repris tel quel.)
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';

  /* ---------- Fiches : mots simples, une idée par phrase ; la valeur chiffrée vient après, en petit ---------- */
  var FICHES = {
    boitier: { nom: "Boîtier isolé de l'échangeur", en: 'HRV cabinet', court: 'Boîtier isolé',
      role: "Une boîte de tôle doublée d'isolant. L'isolant garde la chaleur dedans et empêche la buée sur la tôle. Dedans, des cloisons de mousse séparent quatre chambres : l'air frais et l'air vicié ne se mélangent jamais.",
      val: 'Modèle générique · environ 76 × 62 × 36 cm (à valider selon le modèle)' },
    porte: { nom: "Porte d'accès", en: 'access door', court: 'Porte',
      role: "On l'ouvre pour l'entretien : laver les filtres, sortir le noyau, vérifier le bac. Un joint fait le tour pour que l'air ne passe pas à côté. On débranche l'appareil avant d'ouvrir." },
    bAE: { nom: "Bouche d'air frais de l'extérieur", en: 'fresh air from outside', court: "Air frais de l'extérieur",
      role: "L'air neuf du dehors entre ici. L'hiver, il est très froid. C'est pour ça que ce conduit est isolé.",
      val: 'Collet rond de 150 mm (6 po) (à valider selon le modèle)' },
    bEV: { nom: "Bouche d'air vicié vers l'extérieur", en: 'stale air to outside', court: "Air vicié vers l'extérieur",
      role: "L'air usé sort ici vers dehors. Il a déjà donné sa chaleur au noyau : il ressort froid. Ce conduit est isolé lui aussi.",
      val: 'Collet rond de 150 mm (6 po) (à valider selon le modèle)' },
    bAM: { nom: "Bouche d'air frais vers la maison", en: 'fresh air to house', court: 'Air frais vers la maison',
      role: "L'air neuf, filtré et tiédi par le noyau, part d'ici vers les chambres et le salon.",
      val: 'Collet rond de 150 mm (6 po) (à valider selon le modèle)' },
    bVM: { nom: "Bouche d'air vicié de la maison", en: 'stale air from house', court: 'Air vicié de la maison',
      role: "L'air usé et humide de la maison arrive ici. Il vient surtout des salles de bain, de la cuisine et de la salle de lavage.",
      val: 'Collet rond de 150 mm (6 po) (à valider selon le modèle)' },
    noyau: { nom: 'Noyau récupérateur de chaleur', en: 'heat recovery core (cross-flow)', court: 'Noyau récupérateur',
      role: "Un bloc de feuilles minces empilées, en plastique (polypropylène) ou en aluminium. Entre les feuilles, il y a des petits canaux. Un étage sur deux laisse passer l'air frais. L'autre étage laisse passer l'air vicié, en croisé. Les deux airs ne se touchent pas : seule la chaleur traverse les feuilles. Un VRE est pareil, mais son noyau laisse aussi passer une partie de l'humidité.",
      val: "Récupère environ 60 à 80 % de la chaleur selon le modèle et le froid (à valider sur la fiche du fabricant)" },
    filtres: { nom: 'Filtres lavables', en: 'washable filters', court: 'Filtres lavables',
      role: "Deux filtres en mousse ou en treillis, posés sur le noyau. Un filtre nettoie l'air frais. L'autre nettoie l'air de la maison. Ils protègent le noyau de la poussière. On les sort, on les lave à l'eau tiède, on les laisse sécher et on les remet.",
      val: 'Lavage environ aux 3 mois (à valider selon le fabricant)' },
    ventAlim: { nom: "Ventilateur d'alimentation et son moteur", en: 'supply fan and motor', court: "Ventilateur d'alimentation",
      role: "Il tire l'air frais à travers le noyau et le pousse vers la maison. La roue à aubes tourne dans une coquille en spirale. Le moteur est derrière la roue.",
      val: 'Appareil branché sur une prise de 120 V (à valider sur la plaque)' },
    ventEvac: { nom: "Ventilateur d'évacuation et son moteur", en: 'exhaust fan and motor', court: "Ventilateur d'évacuation",
      role: "Il tire l'air vicié de la maison à travers le noyau et le pousse dehors. Les deux ventilateurs doivent déplacer à peu près la même quantité d'air.",
      val: 'Certains modèles ont un seul moteur pour les deux roues' },
    volet: { nom: 'Volet de dégivrage motorisé', en: 'defrost damper (recirculation)', court: 'Volet de dégivrage',
      role: "Une plaque qui pivote, poussée par un petit moteur. En temps normal, elle ferme le passage entre les deux chambres du haut. Quand le noyau givre, elle bascule : elle bouche l'entrée d'air frais et ouvre le passage. L'air chaud de la maison passe alors dans le noyau et fait fondre le givre.",
      val: "Se déclenche quand l'air du dehors est sous environ −5 °C (à valider selon le modèle)" },
    bac: { nom: 'Bac de condensat', en: 'condensate drain pan', court: 'Bac de condensat',
      role: "Le fond du boîtier forme un bac. Il ramasse l'eau qui coule du noyau : la buée de l'hiver et le givre fondu. L'eau sort par les raccords de drain." },
    drain: { nom: 'Drain de condensat et sa boucle (siphon)', en: 'condensate drain with trap loop', court: 'Drain et siphon',
      role: "Deux petits raccords sous le boîtier, reliés par un té à un tuyau souple. Le tuyau fait une boucle : il y reste toujours un peu d'eau. Cette eau bloque l'air. Sans la boucle, le ventilateur aspire de l'air par le drain et l'eau ne coule plus. Le tuyau se rend à un avaloir de sol ou à une cuve.",
      val: 'Tuyau en pente, sans écrasement · mettre de l\'eau dans la boucle à la mise en marche (à valider selon le fabricant)' },
    commande: { nom: 'Commande murale', en: 'wall control', court: 'Commande murale',
      role: "Le boîtier de commande est à l'étage, sur un mur. Il mesure l'humidité de l'air. On y choisit la vitesse : basse en continu, ou haute quand il y a trop d'humidité. Un fil à basse tension le relie à l'échangeur." },
    cordon: { nom: "Cordon d'alimentation", en: 'power cord', court: 'Cordon',
      role: "L'échangeur se branche dans une prise ordinaire, près de l'appareil. On le débranche avant tout entretien.",
      val: 'Prise de 120 V (à valider sur la plaque de l\'appareil)' },
    courroies: { nom: 'Courroies de suspension antivibrations', en: 'anti-vibration hanging straps', court: 'Courroies de suspension',
      role: "L'échangeur est pendu aux solives par quatre courroies souples. Elles absorbent les vibrations des ventilateurs. Sans elles, on entendrait un bourdonnement dans le plancher de l'étage. L'appareil doit rester de niveau pour que l'eau aille au drain." },
    flexAE: { nom: "Conduit flexible isolé de prise d'air", en: 'insulated flexible duct (intake)', court: "Conduit isolé de prise d'air",
      role: "Un conduit souple entouré de laine isolante et d'une enveloppe de plastique : le coupe-vapeur. L'hiver, l'air y est glacé. Sans isolant ni coupe-vapeur bien scellé, l'humidité de la maison ferait de la buée et de la glace sur le conduit.",
      val: 'Coupe-vapeur scellé aux deux bouts avec du ruban · conduit tendu, sans creux' },
    flexEV: { nom: "Conduit flexible isolé d'évacuation", en: 'insulated flexible duct (exhaust)', court: "Conduit isolé d'évacuation",
      role: "Il mène l'air vicié refroidi jusqu'à la bouche murale. Il est isolé comme l'autre : l'air qui y passe est froid l'hiver.",
      val: 'Coupe-vapeur scellé aux deux bouts avec du ruban · le plus court et le plus droit possible' },
    prise: { nom: "Bouche murale de prise d'air", en: 'outdoor intake hood', court: "Prise d'air (dehors)",
      role: "L'air frais entre par cette bouche, sur le mur extérieur. Un grillage arrête les feuilles et les petites bêtes. Elle doit être assez haute pour ne pas être bouchée par la neige, et loin de tout ce qui sent mauvais : sortie de sécheuse, poubelles, auto.",
      val: "À au moins 450 mm (18 po) du sol et à au moins 1,8 m (6 pi) de la bouche d'évacuation (à valider : code en vigueur et fabricant)" },
    evac: { nom: "Bouche murale d'évacuation", en: 'outdoor exhaust hood', court: 'Évacuation (dehors)',
      role: "L'air vicié sort par cette bouche. Elle a un clapet qui se referme quand l'appareil arrête. Elle est placée loin de la prise d'air : sinon, l'échangeur ravalerait l'air qu'il vient de rejeter.",
      val: "À au moins 1,8 m (6 pi) de la prise d'air et à au moins 450 mm (18 po) du sol (à valider : code en vigueur et fabricant)" },
    gaineAlim: { nom: "Conduit de distribution d'air frais", en: 'fresh air supply duct', court: "Conduit d'air frais",
      role: "Un conduit de tôle qui amène l'air frais aux chambres et au salon. Les joints sont scellés pour ne pas perdre d'air en chemin." },
    gaineRet: { nom: "Conduit d'air vicié de la maison", en: 'stale air return duct', court: "Conduit d'air vicié",
      role: "Un conduit de tôle qui ramène l'air humide des salles de bain, de la cuisine et de la salle de lavage vers l'échangeur." },
    grilleCh: { nom: "Grille d'une chambre", en: 'bedroom supply grille', court: 'Grille de la chambre',
      role: "L'air frais arrive dans la chambre par cette grille. On envoie l'air frais là où les gens dorment et vivent." },
    grilleSdb: { nom: "Grille d'une salle de bain", en: 'bathroom exhaust grille', court: 'Grille de la salle de bain',
      role: "L'air humide de la salle de bain est aspiré par cette grille, placée en haut du mur ou au plafond. On reprend l'air là où il y a de l'humidité et des odeurs." }
  };

  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI;
    var mobiles = [], amovibles = [];
    var S = .55; E.root.scale.setScalar(S);   // 1 unité du modèle = 1 cm ; scène ≈ 2,6 m de large

    /* ---------- Outils de géométrie ---------- */
    function box(w, h, d, x, y, z) { var g = new T.BoxGeometry(w, h, d); g.translate(x, y, z); return g; }
    function boite(x0, x1, y0, y1, z0, z1) { return box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
    function cyl(r, h, axe, x, y, z, n, r2) {   // cylindre d'axe 'x' | 'y' | 'z'
      var g = new T.CylinderGeometry(r2 === undefined ? r : r2, r, h, n || 24);
      if (axe === 'x') g.rotateZ(-PI / 2); else if (axe === 'z') g.rotateX(PI / 2);
      g.translate(x, y, z); return g;
    }
    function trajet(pts, r) {   // polyligne → CurvePath à coudes arrondis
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
      cp.arcLengthDivisions = 600;
      return cp;
    }
    function lisse(pts) { return new T.CatmullRomCurve3(pts.map(function (p) { return V(p[0], p[1], p[2]); }), false, 'catmullrom', .5); }
    function tube(curve, r, seg, rad) { return new T.TubeGeometry(curve, seg, r, rad || 10, false); }
    /* Fusion de géométries (sans index) : une seule pièce à dessiner au lieu de plusieurs (tableau interactif lent) */
    function fusion(geos) {
      var n = 0, parts = geos.map(function (g) { var q = g.index ? g.toNonIndexed() : g; n += q.attributes.position.count; return q; });
      var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), o = 0;
      parts.forEach(function (q) { pos.set(q.attributes.position.array, o); nor.set(q.attributes.normal.array, o); o += q.attributes.position.count * 3; });
      var out = new T.BufferGeometry();
      out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3));
      return out;
    }
    function piece(id, par) { var g = E.piece(id, par); g.userData.nom = FICHES[id] ? FICHES[id].nom : id; return g; }
    function mobile(g, chemin) { g.userData.chemin = chemin; g.userData.base = g.position.clone(); mobiles.push(g); return g; }
    /* Matériau maison : on part d'un matériau neutre du moteur (rangé sous ce nom, avec son plan de coupe) et on le règle */
    function cfg(nom, plan, p) {
      var m = E.mat(nom, plan);
      Object.keys(p).forEach(function (k) { if (k === 'color') m.color.set(p.color).convertSRGBToLinear(); else m[k] = p[k]; });
      m.needsUpdate = true; return m;
    }
    var SA = { aretes: false }, A40 = { angle: 40 };
    cfg('mousseB', null, { color: 0xf3f1e8, roughness: .95, metalness: 0 });                                  // cloisons de mousse isolante
    cfg('noyF', null, { color: 0x8fbbe8, roughness: .55, metalness: 0 });                                     // étages d'air frais du noyau
    cfg('noyV', null, { color: 0xf0b488, roughness: .55, metalness: 0 });                                     // étages d'air vicié du noyau
    cfg('noyCadre', null, { color: 0x7f8891, roughness: .5, metalness: .1 });
    cfg('collet', 'z', { color: 0xb7bcc1, roughness: .42, metalness: .8, side: T.DoubleSide });               // tôle galvanisée, coupée en deux en coupe
    cfg('flex', null, { color: 0xaeb4bb, roughness: .5, metalness: .55, bumpMap: E.bruit(1), bumpScale: .5 }); // enveloppe (coupe-vapeur) des conduits isolés
    cfg('bois', null, { color: 0xd8b98c, roughness: .85, metalness: 0 });
    cfg('terre', null, { color: 0x8f8068, roughness: 1, metalness: 0 });
    cfg('murT', null, { color: 0xb9b6ae, roughness: .9, metalness: 0, transparent: true, opacity: .3, depthWrite: false });   // mur extérieur vu en transparence
    cfg('vinyle', null, { color: 0xe9eef2, roughness: .2, metalness: 0, transparent: true, opacity: .38, depthWrite: false, side: T.DoubleSide });   // tuyau de drain souple

    /* ---------- Dimensions (cm) ---------- */
    var X0 = -38, X1 = 38, YB = 46, YT = 108, Z0 = -18, Z1 = 18, EP = 2;
    var NX = 0, NY = 72, HD = 18, A = HD / Math.SQRT2;          // noyau : centre, demi-diagonale, demi-côté
    var PORT = { bEV: -28.25, bAE: -11.75, bVM: 11.75, bAM: 28.25 }, RC = 7.25;   // 4 bouches (collets de 150 mm) sur le dessus
    var VX = 27, VY = 58;                                        // centre des ventilateurs (±VX)
    var MUR = -98, HB = 140, ZB = 90, SOL = 95;                  // mur extérieur (face intérieure), hauteur et écart des bouches murales, sol dehors
    var XCH = 100, XSB = 72;                                     // montées vers la chambre et la salle de bain

    /* ---------- Décor (hors pièces) ---------- */
    E.fond(E.mesh(boite(-62, 62, -3, 0, -42, 42), 'beton', E.root, A40));                                     // plancher du sous-sol
    var mur = E.fond(E.mesh(boite(MUR - 10, MUR, 0, 196, -ZB - 24, ZB + 24), 'murT', E.root, { angle: 40, ombre: false }));
    mur.renderOrder = 3;
    E.fond(E.mesh(boite(MUR - 36, MUR - 10, 0, SOL, -ZB - 24, ZB + 24), 'terre', E.root, A40));              // sol extérieur
    [-1, 1].forEach(function (s) { E.fond(E.mesh(boite(-48, 46, 166, 190, s * 20 - 2, s * 20 + 2), 'bois', E.root, A40)); });   // solives
    E.fond(E.mesh(boite(48, 124, 190, 193, -32, 32), 'bois', E.root, A40));                                   // plancher de l'étage
    E.fond(E.mesh(boite(54, 92, 193, 230, -5, 5), 'blanc', E.root, A40));                                     // bout de mur de l'étage

    /* ================= Boîtier ================= */
    var gB = piece('boitier');
    (function () {
      var oz = { plan: 'z', angle: 40 };
      E.mesh(boite(X0, X1, YB, YT, Z0, Z0 + EP), 'tole', gB, A40);                  // dos
      E.mesh(boite(X0, X1, YB, YB + EP, Z0 + EP, Z1), 'tole', gB, A40);             // fond
      E.mesh(boite(X0, X0 + EP, YB + EP, YT - EP, Z0 + EP, Z1), 'tole', gB, oz);    // côtés (coupés en deux en coupe)
      E.mesh(boite(X1 - EP, X1, YB + EP, YT - EP, Z0 + EP, Z1), 'tole', gB, oz);
      // dessus percé des 4 bouches
      var f = new T.Shape(); f.moveTo(X0, -Z1); f.lineTo(X1, -Z1); f.lineTo(X1, -Z0 - EP); f.lineTo(X0, -Z0 - EP); f.lineTo(X0, -Z1);
      Object.keys(PORT).forEach(function (k) { var h = new T.Path(); h.absarc(PORT[k], 0, RC, 0, 2 * PI, true); f.holes.push(h); });
      var gd = new T.ExtrudeGeometry(f, { depth: EP, bevelEnabled: false, curveSegments: 20 }); gd.rotateX(-PI / 2); gd.translate(0, YT - EP, 0);
      E.mesh(gd, 'tole', gB, oz);
      // cloisons de mousse : 4 chambres (haut gauche et droite, bas gauche et droite) + 2 couloirs de côté
      var m = function (x0, x1, y0, y1) { E.mesh(boite(x0, x1, y0, y1, Z0 + EP, Z1 - EP), 'mousseB', gB, A40); };
      m(-1.5, 1.5, NY + HD, NY + HD + 3); m(-1.5, 1.5, YT - EP - 2, YT - EP);       // cloison du haut, avec le passage du dégivrage
      m(-1.5, 1.5, YB + EP, NY - HD);                                               // cloison du bas
      [-1, 1].forEach(function (s) {
        m(Math.min(s * 19.5, s * 21), Math.max(s * 19.5, s * 21), NY, YT - EP);
        m(Math.min(s * 18, s * 21), Math.max(s * 18, s * 21), NY - .8, NY + .8);
      });
      // équerres de suspension sur les côtés
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) {
        E.mesh(boite(sx > 0 ? X1 : X0 - 1.6, sx > 0 ? X1 + 1.6 : X0, 94, 100, sz * 12 - 2, sz * 12 + 2), 'galva', gB, A40);
      }); });
    })();

    /* ================= Porte (se retire ; cachée en coupe) ================= */
    var gP = piece('porte');
    (function () {
      E.mesh(boite(X0 + .4, X1 - .4, YB + .4, YT - .4, Z1, Z1 + EP), 'tole', gP, A40);
      E.mesh(boite(X0 + 3, X1 - 3, YB + 3, YT - 3, Z1 + EP, Z1 + EP + .25), 'tole', gP, A40);
      [-1, 1].forEach(function (s) {   // loquets
        E.mesh(boite(s * 35 - 1.6, s * 35 + 1.6, 73, 81, Z1 + EP, Z1 + EP + 1.1), 'noir', gP, A40);
      });
      var lg = new T.PlaneGeometry(24, 24 * 114 / 480); lg.translate(0, 97, Z1 + EP + .3);
      var lm = new T.Mesh(lg, E.mat('logoClair')); lm.renderOrder = 5; gP.add(lm);
    })();
    mobile(gP, [[.02, .3, 0, 0, 30], [.3, .65, 95, 0, 0]]);
    amovibles.push(gP);

    /* ================= Les 4 bouches (collets) ================= */
    Object.keys(PORT).forEach(function (k) {
      var g = piece(k), x = PORT[k], oc = { plan: 'z', cap: false, aretes: false };
      E.mesh(new T.CylinderGeometry(RC, RC, 8, 28, 1, true).translate(x, YT + 4, 0), 'collet', g, oc);
      E.mesh(new T.TorusGeometry(RC + .1, .4, 6, 28).rotateX(PI / 2).translate(x, YT + 6.5, 0), 'collet', g, oc);
      E.mesh(new T.TorusGeometry(RC + .9, .7, 6, 28).rotateX(PI / 2).translate(x, YT + .4, 0), 'collet', g, oc);
    });

    /* ================= Noyau récupérateur (courants croisés) =================
       Repère local tourné de 45° : +Y local = face du haut à gauche (entrée de l'air frais),
       +X local = face du haut à droite (entrée de l'air vicié). 14 étages empilés selon Z ;
       étages pairs : canaux d'air frais (selon Y local) ; impairs : canaux d'air vicié (selon X local).
       En coupe, le couvercle et une moitié du premier étage sont retirés : on voit les canaux se croiser. */
    var gN = piece('noyau'), givre;
    var rN = new T.Group(); rN.position.set(NX, NY, 0); rN.rotation.z = PI / 4; gN.add(rN);
    (function () {
      var NE = 14, EPZ = 2, zA = NE * EPZ / 2, NCAN = 8, pas = 2 * A / NCAN;
      function etage(i, x0, x1) {   // feuille (au dos) + nervures (les parois des canaux), bornées à x local ∈ [x0, x1]
        var zb = zA - (i + 1) * EPZ, frais = i % 2 === 0, gs = [boite(x0, x1, -A, A, zb, zb + .2)];
        for (var k = 0; k <= NCAN; k++) {
          var c = -A + k * pas;
          if (frais) { if (c >= x0 - .01 && c <= x1 + .01) gs.push(boite(Math.max(x0, c - .2), Math.min(x1, c + .2), -A, A, zb + .2, zb + EPZ)); }
          else gs.push(boite(x0, x1, Math.max(-A, c - .2), Math.min(A, c + .2), zb + .2, zb + EPZ));
        }
        return fusion(gs);
      }
      E.mesh(etage(0, -A, 0), 'noyF', rN, A40);
      var demi = new T.Group(); rN.add(demi); amovibles.push(demi);
      E.mesh(etage(0, 0, A), 'noyF', demi, A40);
      for (var i = 1; i < NE; i++) E.mesh(etage(i, -A, A), i % 2 ? 'noyV' : 'noyF', rN, A40);
      // couvercles et cornières
      var cadre = function (z0, z1, par) { E.mesh(boite(-A - .5, A + .5, -A - .5, A + .5, z0, z1), 'noyCadre', par, A40); };
      cadre(-zA - .6, -zA, rN); cadre(zA, zA + .6, demi);
      E.mesh(boite(-5, 5, -.8, .8, zA + .6, zA + 1.6), 'noir', demi, A40);   // poignée
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) {
        E.mesh(boite(sx * A - .7, sx * A + .7, sy * A - .7, sy * A + .7, -zA, zA), 'noyCadre', rN, A40);
      }); });
      // givre sur la face de sortie de l'air vicié (en bas à gauche) : apparaît en mode Dégivrage
      givre = new T.Group(); rN.add(givre);
      [boite(-A - 1.3, -A - .1, -A + 1, A - 1, -zA + .5, zA - .5), boite(-A, -A + 7.5, -A, A, zA - 1.9, zA + .25)].forEach(function (q) {   // sur la face, et le bout des canaux vu en coupe
        E.mesh(q, 'givre', givre, SA).castShadow = false;
      });
    })();
    mobile(gN, [[.2, .6, 0, 0, 62]]);

    /* ================= Filtres lavables (posés sur les deux faces d'entrée du noyau) ================= */
    var gF = piece('filtres');
    (function () {
      var r = new T.Group(); r.position.set(NX, NY, 0); r.rotation.z = PI / 4; gF.add(r);
      E.mesh(boite(-A + 1, A - 4.5, A + .9, A + 2.3, -13.5, 13.5), 'prefiltre', r, A40);     // côté air frais
      E.mesh(boite(A + .9, A + 2.3, -A + 1, A - 4.5, -13.5, 13.5), 'prefiltre', r, A40);     // côté air vicié
      [[-A + .6, A - 4.1, A + .7, A + 2.5], [A + .7, A + 2.5, -A + .6, A - 4.1]].forEach(function (q) {   // cadres (bout visible à l'avant)
        E.mesh(boite(q[0], q[1], q[2], q[3], 13.5, 14.2), 'gris', r, A40);
      });
    })();
    mobile(gF, [[.1, .45, 0, 0, 62], [.45, .7, 0, 24, 0]]);

    /* ================= Volet de dégivrage (pivote sous le dessus du boîtier) ================= */
    var gV = piece('volet'), volet = new T.Group();
    (function () {
      volet.position.set(-1.8, YT - EP - .4, 0); gV.add(volet);
      E.mesh(boite(-.3, .3, -17, 0, -7.6, 7.6), 'galva', volet, A40);
      E.mesh(cyl(.45, 26, 'z', 0, 0, -4.5, 10), 'tige', volet, SA);                 // axe
      E.mesh(boite(-5, 1.5, YT - EP - 6, YT - EP - .2, Z0 + EP, Z0 + EP + 3.6), 'noir', gV, A40);   // petit moteur (servomoteur)
    })();
    mobile(gV, [[.3, .65, 0, 0, 44]]);

    /* ================= Ventilateurs (roue à aubes, coquille en spirale, moteur derrière) ================= */
    function ventilateur(id, sx) {
      var g = piece(id), gg = new T.Group(); gg.position.set(sx * VX, VY, 0); gg.scale.x = -sx; g.add(gg);   // sx = −1 : évacuation (à gauche) ; miroir à droite
      var r2 = new T.Group(); r2.rotation.z = PI / 2; gg.add(r2);                                             // bouche de soufflage vers le haut
      var R0 = 5, DR = 2.6, LX = 9.5, FZ = 4.6, pts = [];
      for (var i = 0; i <= 40; i++) { var th = i / 40 * 2 * PI, r = R0 + DR * th / (2 * PI), a = PI / 2 - th; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
      pts.push([LX, R0 + DR]);
      var forme = new T.Shape(); forme.moveTo(pts[0][0], pts[0][1]);
      for (var j = 1; j < pts.length; j++) forme.lineTo(pts[j][0], pts[j][1]);
      forme.lineTo(LX, R0); forme.lineTo(0, R0);
      var trou = new T.Path(); trou.absarc(0, 0, 3.3, 0, 2 * PI, true); forme.holes.push(trou);
      var flanc = new T.ExtrudeGeometry(forme, { depth: .25, bevelEnabled: false, curveSegments: 28 });
      [-FZ - .25, FZ].forEach(function (z) { var q = flanc.clone(); q.translate(0, 0, z); E.mesh(q, 'noir', r2, A40); });
      var pos = [], ajout = function (p, q) { pos.push(p[0], p[1], -FZ, q[0], q[1], -FZ, q[0], q[1], FZ, p[0], p[1], -FZ, q[0], q[1], FZ, p[0], p[1], FZ); };
      for (var k = 0; k < pts.length - 1; k++) ajout(pts[k], pts[k + 1]);
      ajout([0, R0], [LX, R0]);
      var bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.computeVertexNormals();
      var mb = E.mat('bandeVent'); mb.color.set(0x2a2e33).convertSRGBToLinear(); mb.side = T.DoubleSide; mb.roughness = .5;
      var bande = new T.Mesh(bg, mb); bande.castShadow = true; bande.receiveShadow = true; r2.add(bande);
      // roue à aubes (tourne)
      var roue = new T.Group(); r2.add(roue);
      var aubes = [];
      for (var b = 0; b < 18; b++) { var q2 = box(1.4, .12, 2 * FZ - .6, 3.6, 0, 0); q2.rotateZ(.5); q2.rotateZ(b / 18 * 2 * PI); aubes.push(q2); }   // aubes inclinées
      E.mesh(fusion(aubes), 'acier', roue, SA);
      E.mesh(cyl(4.3, .2, 'z', 0, 0, -FZ + .5, 28), 'acier', roue, SA);
      E.mesh(cyl(1, 2.4, 'z', 0, 0, -FZ + 1.6, 14), 'gris', roue, SA);
      E.mesh(boite(-.25, .25, 1.2, 4, -FZ + .6, -FZ + .9), 'rouge', roue, SA);      // repère de rotation
      // moteur derrière la roue
      E.mesh(cyl(3.3, 6.5, 'z', 0, 0, -FZ - 3.6, 24), 'moteur', gg, { angle: 35 });
      E.mesh(cyl(.35, 3, 'z', 0, 0, -FZ - .3, 8), 'tige', gg, SA);
      E.mesh(boite(-4, 4, -R0 - DR - 1.6, -R0 - DR + .2, -FZ - 6, FZ), 'gris', gg, A40);   // socle
      return { g: g, roue: roue };
    }
    var vE = ventilateur('ventEvac', -1), vA = ventilateur('ventAlim', 1);
    mobile(vE.g, [[.4, .85, 0, 0, 50], [.85, 1, -12, 0, 0]]);
    mobile(vA.g, [[.4, .85, 0, 0, 50], [.85, 1, 12, 0, 0]]);

    /* ================= Bac de condensat (fond du boîtier) + eau ================= */
    var gBC = piece('bac'), eauBac;
    (function () {
      var y = YB + EP, x0 = -19, x1 = 19, z0 = Z0 + EP + .5, z1 = Z1 - EP - .5;
      E.mesh(boite(x0, x1, y, y + .3, z0, z1), 'plast', gBC, A40);
      E.mesh(boite(x0, x1, y, y + 1.6, z0, z0 + .3), 'plast', gBC, A40); E.mesh(boite(x0, x1, y, y + 1.6, z1 - .3, z1), 'plast', gBC, A40);
      E.mesh(boite(x0, x0 + .3, y, y + 1.6, z0, z1), 'plast', gBC, A40); E.mesh(boite(x1 - .3, x1, y, y + 1.6, z0, z1), 'plast', gBC, A40);
      eauBac = E.mesh(boite(x0 + .4, x1 - .4, y + .3, y + .8, z0 + .4, z1 - .4), 'eau', gBC, SA); eauBac.castShadow = false;
    })();
    mobile(gBC, [[.5, .9, 0, 0, 46]]);

    /* ================= Tuyauterie, conduits et accessoires (restent en place à l'éclatement) ================= */
    var tub = new T.Group(); E.root.add(tub);
    var Cc = {};   // trajets de l'eau (pour l'animation)

    /* Drain : 2 raccords, té, tuyau souple avec sa boucle (siphon), avaloir de sol */
    var gD = piece('drain', tub);
    (function () {
      var z = 8;
      [-9, 9].forEach(function (x) { E.mesh(cyl(1.1, 4, 'y', x, YB - 1.6, z, 14), 'blanc', gD, SA); });
      Cc.drainG = trajet([[-9, YB - 2, z], [-9, 40, z], [0, 40, z]], 2.5);
      Cc.drainD = trajet([[9, YB - 2, z], [9, 40, z], [0, 40, z]], 2.5);
      Cc.drain = lisse([[0, 40, z], [0, 34, z + .5], [1, 28, z + 1], [1.5, 22, z + 1], [8, 15, z + .5], [15, 22, z], [8, 29, z - .5], [1.5, 23, z - 1], [0, 14, z - 1], [0, 1.5, z - 1]]);
      E.mesh(tube(Cc.drainG, .85, 30), 'vinyle', gD, SA); E.mesh(tube(Cc.drainD, .85, 30), 'vinyle', gD, SA);
      E.mesh(tube(Cc.drain, .85, 120), 'vinyle', gD, SA);
      E.mesh(cyl(1.2, 3, 'x', 0, 40, z, 12), 'blanc', gD, SA);                                 // té
      // garde d'eau : l'eau qui reste toujours dans le bas de la boucle
      var pts = [], dedans = false, fini = false;
      for (var i = 0; i <= 240 && !fini; i++) { var p = Cc.drain.getPoint(i / 240); if (p.y < 19.2) { dedans = true; pts.push(p); } else if (dedans) fini = true; }
      var eau = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, .62, 8, false),
        new T.MeshPhysicalMaterial({ color: new T.Color(0x3aa9c4).convertSRGBToLinear(), roughness: .1, transparent: true, opacity: .9, clearcoat: 1 }));
      gD.add(eau);
      E.mesh(boite(.2, 2.8, 21.6, 23.6, z - 2.1, z + 2.1), 'noir', gD, SA);                    // attache de la boucle
      E.mesh(cyl(4, .4, 'y', 0, .2, z - 1, 28), 'fonte', gD, SA);                              // avaloir de sol
      E.mesh(cyl(2.6, 1.4, 'y', 0, .9, z - 1, 20, 1.6), 'fonte', gD, SA);
    })();

    /* Courroies de suspension (4), des équerres du boîtier aux solives */
    var gCS = piece('courroies', tub);
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) {
      var x = sx * 38.9;
      E.mesh(tube(trajet([[x, 96, sz * 12], [x, 168, sz * 17.4]], 1), .75, 4, 6), 'noirMat', gCS, SA);
      E.mesh(boite(x - 2, x + 2, 168, 174, sz * 17.2, sz * 18), 'galva', gCS, A40);
    }); });

    /* Cordon et prise de courant (sur une solive) */
    var gCO = piece('cordon', tub);
    E.mesh(tube(lisse([[38, 98, -12], [43, 98, -13], [47, 108, -15], [42, 150, -16.6], [39, 172, -17]]), .55, 40, 6), 'noirMat', gCO, SA);
    E.mesh(boite(35.5, 42.5, 171, 181, -18, -16.4), 'blanc', gCO, A40);

    /* Conduits flexibles isolés vers les bouches murales (l'air y est suivi en transparence, sans les couper) */
    var FLEX = {
      ae: [[PORT.bAE, 113, 0], [PORT.bAE, 138, 0], [-20, 153, 5], [-45, 158, 28], [-75, 150, 66], [-91, 141, 87], [MUR, HB, ZB], [MUR - 10, HB, ZB]],
      ev: [[PORT.bEV, 113, 0], [PORT.bEV, 123, 0], [-37, 133, -5], [-56, 138, -32], [-78, 140, -70], [-91, 140, -88], [MUR, HB, -ZB], [MUR - 10, HB, -ZB]]
    };
    [['flexAE', 'ae', 'bAE'], ['flexEV', 'ev', 'bEV']].forEach(function (q) {
      var g = piece(q[0], tub);
      E.mesh(tube(lisse(FLEX[q[1]]), 10, 64, 14), 'flex', g, SA);
      E.mesh(new T.TorusGeometry(10.1, .6, 6, 24).rotateX(PI / 2).translate(PORT[q[2]], 115.5, 0), 'noirMat', g, SA);   // collier de serrage
    });

    /* Bouches murales extérieures */
    function bouche(id, z, clapet) {
      var g = piece(id, tub), x = MUR - 10;
      E.mesh(boite(x - 1, x, HB - 12, HB + 12, z - 12, z + 12), 'blanc', g, A40);              // plaque au mur
      E.mesh(boite(x - 9, x - 1, HB - 9, HB + 9, z - 9, z + 9), 'blanc', g, A40);              // capuchon
      E.mesh(boite(x - 11, x - 1, HB + 9, HB + 10, z - 10, z + 10), 'blanc', g, A40);          // larmier
      if (clapet) { var c = E.mesh(box(.5, 15, 16, 0, -7.5, 0), 'gris', g, A40); c.position.set(x - 9.4, HB + 8, z); c.rotation.z = -.35; }
      else for (var k = 0; k < 5; k++) E.mesh(boite(x - 9.6, x - 9, HB - 7.5 + k * 3.4, HB - 6 + k * 3.4, z - 8, z + 8), 'grille', g, SA);   // grillage
      return g;
    }
    bouche('prise', ZB, false); bouche('evac', -ZB, true);

    /* Réseau de la maison (suggéré) : conduits de tôle, grille de plancher d'une chambre, grille murale d'une salle de bain */
    var oc = { plan: 'z', cap: false, aretes: false };
    var gGA = piece('gaineAlim', tub), gGR = piece('gaineRet', tub);
    var PA = [[PORT.bAM, 114, 0], [PORT.bAM, 140, 0], [XCH, 140, 0], [XCH, 192, 0]], PR = [[PORT.bVM, 114, 0], [PORT.bVM, 158, 0], [XSB, 158, 0], [XSB, 192, 0]];
    E.mesh(tube(trajet(PA, 9), 7.5, 70, 18), 'collet', gGA, oc);
    E.mesh(tube(trajet(PR, 9), 7.5, 70, 18), 'collet', gGR, oc);
    var gGC = piece('grilleCh', tub);
    E.mesh(boite(XCH - 10, XCH + 10, 193, 193.8, -7, 7), 'gris', gGC, A40);
    for (var kc = 0; kc < 6; kc++) E.mesh(boite(XCH - 8.4 + kc * 3, XCH - 7 + kc * 3, 193.8, 194.2, -5.5, 5.5), 'noir', gGC, SA);
    var gGS = piece('grilleSdb', tub);
    E.mesh(boite(XSB + 1, XSB + 17, 213, 227, 5, 5.8), 'gris', gGS, A40);
    for (var ks = 0; ks < 4; ks++) E.mesh(boite(XSB + 2.5, XSB + 15.5, 214.8 + ks * 3, 216 + ks * 3, 5.8, 6.2), 'noir', gGS, SA);

    /* Commande murale (à l'étage) */
    var gCM = piece('commande', tub);
    E.mesh(boite(59, 67, 206, 219, 5, 6.4), 'plast', gCM, A40);
    E.mesh(boite(60.2, 65.8, 212.5, 217.5, 6.4, 6.5), 'noirMat', gCM, SA);
    E.mesh(cyl(1.1, .5, 'z', 63, 209.2, 6.5, 16), 'gris', gCM, SA);

    /* ---------- Bilan ---------- */
    E.root.updateMatrixWorld(true);
    var b = new T.Box3();
    mobiles.forEach(function (g) { b.setFromObject(g); g.userData.centre0 = g.parent.worldToLocal(b.getCenter(V(0, 0, 0))); });
    E.pieces.forEach(function (g) { b.setFromObject(g); g.userData.c0 = b.getCenter(V(0, 0, 0)); g.userData.p0 = g.getWorldPosition(V(0, 0, 0)); });
    /* ancres d'étiquette posées sur la pièce quand le centre de sa boîte tombe à côté (conduits coudés) */
    var ancre = function (g, x, y, z) { g.userData.c0 = V(x * S, y * S, z * S); };
    ancre(gGA, 64, 140, 0); ancre(gGR, 42, 158, 0);
    E.pieces.forEach(function (g) {
      if (g.userData.piece === 'flexAE') ancre(g, -45, 158, 28);
      if (g.userData.piece === 'flexEV') ancre(g, -56, 138, -32);
      if (g.userData.piece === 'cordon') ancre(g, 44, 130, -16);
      if (g.userData.piece === 'courroies') ancre(g, 38.9, 140, 15.3);
      if (g.userData.piece === 'drain') ancre(g, 12, 24, 8);
    });
    return {
      mobiles: mobiles, amovibles: amovibles, tubulure: tub, circuit: Cc,
      roueA: vA.roue, roueE: vE.roue, volet: volet, eauBac: eauBac, givre: givre,
      repere: { S: S, PORT: PORT, FLEX: FLEX, MUR: MUR, HB: HB, ZB: ZB, NX: NX, NY: NY, HD: HD, VX: VX, VY: VY, YB: YB, YT: YT, XCH: XCH, XSB: XSB }
    };
  }

  C3.pieces = Object.freeze({ FICHES: FICHES, construire: construire });
})(Ventilation3D);
