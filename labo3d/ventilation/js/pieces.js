/* =====================================================================
   Ventilation3D.pieces — centrale de traitement d'air (CTA) d'un bâtiment,
   modèle GÉNÉRIQUE (aucune marque) : caisson modulaire en sections,
   caisson de mélange, filtres, serpentins, ventilateur à courroies,
   humidificateur, gaines. Décor : mur extérieur, socle de béton.
   Unités : 1 unité ≈ 5 cm (proportions simplifiées pour l'enseignement).
   Repère : X = sens de l'air (amont −X → aval +X), Y = vertical,
   Z = profondeur (portes d'accès du côté +Z).
   Chaque pièce : groupe E.piece(id) ; trajet d'éclatement userData.chemin =
   [[début, fin, dx, dy, dz], …] (t de 0 à 1, déplacements cumulés).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';

  /* ---------- Fiches : mots simples, une idée par phrase ; la valeur chiffrée vient après, en petit ---------- */
  var FICHES = {
    caisson: { nom: 'Caisson de la centrale', en: 'air handling unit casing', court: 'Caisson',
      role: "Une grande boîte de tôle, faite de sections boulonnées bout à bout. Les panneaux sont doubles, avec de l'isolant au milieu. Les portes ont des poignées pour l'entretien. Les regards (petites fenêtres) permettent de voir dedans sans ouvrir. La chambre des filtres est une section de service : on y entre debout par une porte, il y a un plancher et une lumière.",
      val: 'Hauteur ≈ 2,4 m (centrale d\'école, modèle simplifié)' },
    voletAE: { nom: "Volets d'air extérieur", en: 'outdoor air dampers', court: "Volets d'air extérieur",
      role: "Des lames qui pivotent, comme une persienne. Elles laissent entrer l'air frais du dehors. L'hiver, elles restent presque fermées pour ne pas geler. À la mi-saison, elles s'ouvrent au complet.",
      val: "Air extérieur minimum : réglé selon le nombre de personnes et la grandeur des locaux [à valider selon le projet]" },
    servo: { nom: 'Servomoteur des volets', en: 'damper actuator', court: 'Servomoteur',
      role: "Un petit moteur qui tourne l'axe des volets. Le contrôleur lui dit de combien ouvrir. S'il manque de courant, un ressort referme les volets d'air extérieur." },
    voletRet: { nom: "Volets d'air de retour", en: 'return air dampers', court: 'Volets de retour',
      role: "L'air qui revient des classes passe ici. Une partie est réutilisée et mélangée à l'air du dehors. Ces volets bougent à l'inverse des volets d'air extérieur." },
    voletEvac: { nom: "Volets d'évacuation", en: 'exhaust (relief) dampers', court: "Volets d'évacuation",
      role: "Ils laissent sortir dehors l'air qu'on ne garde pas. On sort à peu près autant d'air qu'on en fait entrer. Sinon, le bâtiment serait trop gonflé d'air." },
    gaineAE: { nom: "Gaine d'air extérieur", en: 'outdoor air duct', court: "Gaine d'air extérieur",
      role: "Le conduit qui amène l'air du dehors, à partir de la grille (persienne) du mur extérieur." },
    gaineRet: { nom: 'Gaine de retour et d\'évacuation', en: 'return / exhaust duct', court: 'Gaine de retour',
      role: "Elle ramène l'air des locaux vers la centrale. Au bout, elle se rend au mur pour rejeter dehors l'air en trop." },
    gaineAlim: { nom: "Gaine d'alimentation", en: 'supply air duct', court: "Gaine d'alimentation",
      role: "Elle part de la centrale et distribue l'air traité vers les classes, par les diffuseurs au plafond." },
    prefiltres: { nom: 'Préfiltres plats', en: 'pleated pre-filters', court: 'Préfiltres',
      role: "Des filtres plissés, minces. Ils attrapent les grosses poussières. Ils protègent les filtres à poches, qui coûtent plus cher. On les change de l'intérieur de la chambre, cadre par cadre.",
      val: 'MERV 8 · 24 × 24 po, épaisseur 2 po · changés plus souvent que les poches' },
    poches: { nom: 'Filtres à poches', en: 'bag (pocket) filters, final filters', court: 'Filtres à poches',
      role: "De longs sacs de tissu filtrant. Ils attrapent les poussières fines. Ils sont tenus dans un mur de cadres. On entre dans la chambre et on les retire un à un.",
      val: 'MERV 13 ou 14 · neufs : environ 0,3 à 0,6 po d\'eau de perte de pression (fabricant)' },
    manometre: { nom: 'Manomètre différentiel (type Magnehelic)', en: 'differential pressure gauge', court: 'Manomètre',
      role: "Il compare la pression avant et après les filtres. Deux petits tubes vont de chaque côté. Plus les filtres sont sales, plus l'aiguille monte. C'est le signal pour les changer.",
      val: 'Échelle 0 à 2 po d\'eau (0 à 500 Pa)' },
    serpChauf: { nom: 'Serpentin de chauffage', en: 'hot water heating coil', court: 'Serpentin de chauffage',
      role: "Des tubes remplis d'eau chaude (ou d'eau glycolée), avec des ailettes minces. L'air passe entre les ailettes et se réchauffe.",
      val: 'Eau chaude : souvent 60 à 82 °C à l\'entrée selon la chaudière [à valider selon le projet]' },
    vanne3v: { nom: 'Vanne de régulation 3 voies', en: '3-way control valve', court: 'Vanne 3 voies',
      role: "Elle décide combien d'eau chaude passe dans le serpentin. Le reste fait un détour (la dérivation) et retourne directement à la chaudière. Son moteur reçoit l'ordre du contrôleur." },
    tuyChauf: { nom: 'Tuyauterie d\'eau chaude', en: 'heating water piping', court: 'Eau chaude : alim. et retour',
      role: "L'alimentation arrive en bas du serpentin. Le retour sort en haut, pour chasser l'air des tubes. Les robinets à bille servent à isoler le serpentin pour l'entretien." },
    antigel: { nom: 'Thermostat antigel', en: 'freeze stat (low-limit thermostat)', court: 'Thermostat antigel',
      role: "Un long tube mince (le capillaire) tendu en zigzag sur toute la face du serpentin. Si un bout du tube sent de l'air trop froid, il coupe le ventilateur et ferme l'air extérieur. On le réarme à la main.",
      val: 'Réglé vers 2 °C (35 °F) · réarmement manuel (exemple : fabricant Carrier)' },
    serpRefr: { nom: 'Serpentin de refroidissement', en: 'chilled water cooling coil', court: 'Serpentin de refroidissement',
      role: "Des tubes remplis d'eau très froide. L'air se refroidit en passant. L'humidité de l'air se change en gouttes d'eau sur les ailettes : c'est la condensation.",
      val: 'Eau refroidie : environ 7 °C à l\'entrée, 12 à 13 °C au retour (valeurs courantes) [à valider]' },
    vanneRefr: { nom: 'Vanne de régulation 2 voies', en: '2-way control valve', court: 'Vanne 2 voies',
      role: "Elle ouvre plus ou moins pour laisser passer l'eau refroidie, selon la température de l'air soufflé." },
    tuyRefr: { nom: 'Tuyauterie d\'eau refroidie (isolée)', en: 'chilled water piping', court: 'Eau refroidie',
      role: "Les tuyaux sont isolés. Sans isolant, ils seraient couverts de gouttes, comme un verre d'eau glacée l'été." },
    bac: { nom: 'Bac de condensat', en: 'condensate drain pan', court: 'Bac de condensat',
      role: "Il ramasse l'eau qui coule du serpentin. Il est en pente vers le drain pour ne jamais garder d'eau qui dort (moisissures, bactéries).",
      val: 'Pente d\'au moins 1/8 po par pied (10 mm par mètre) vers la sortie (ASHRAE 62)' },
    siphon: { nom: 'Drain et siphon de condensat', en: 'condensate drain trap', court: 'Siphon de condensat',
      role: "Le siphon garde toujours un peu d'eau : la garde d'eau. Elle bloque le passage de l'air. Ici, le ventilateur aspire fort dans la section du serpentin. Sans garde d'eau assez haute, il vide le siphon et l'eau du bac ne s'écoule plus. Le drain se jette ensuite dans un avaloir de sol, avec un espace libre (rejet indirect).",
      val: 'Hauteur du siphon : selon la pression du ventilateur, calculée avec des filtres sales (fabricant) [à valider]' },
    ventilateur: { nom: 'Ventilateur centrifuge', en: 'centrifugal fan (DWDI)', court: 'Ventilateur',
      role: "La roue à aubes tourne dans une coquille en spirale (la volute). L'air entre par les deux côtés, au centre. Il est lancé vers l'extérieur et sort par la bouche du haut. Le ventilateur est après les serpentins : il aspire l'air à travers eux." },
    moteur: { nom: 'Moteur du ventilateur', en: 'fan motor', court: 'Moteur',
      role: "Un moteur électrique triphasé. Souvent, un variateur de fréquence règle sa vitesse. La plaque donne la tension, la puissance et la vitesse.",
      val: 'Exemple : 600 V, 3 phases, 60 Hz [à valider selon l\'appareil]' },
    courroies: { nom: 'Courroies et poulies', en: 'belts and sheaves', court: 'Courroies',
      role: "Le moteur fait tourner le ventilateur par des courroies. La grosseur des poulies règle la vitesse de la roue. On vérifie la tension et l'usure des courroies à chaque entretien." },
    baseAV: { nom: 'Base antivibratoire', en: 'vibration isolation base', court: 'Base antivibratoire',
      role: "Le ventilateur et le moteur sont boulonnés sur un cadre posé sur des ressorts. Les ressorts empêchent les vibrations de passer au caisson et au bâtiment." },
    raccordSouple: { nom: 'Raccord souple', en: 'flexible duct connector', court: 'Raccord souple',
      role: "Une bande de toile entre la bouche du ventilateur et la cloison. Le ventilateur peut bouger un peu sans secouer la tôle ni faire de bruit." },
    humidificateur: { nom: 'Rampe de vapeur (humidificateur)', en: 'steam dispersion tube', court: 'Humidificateur',
      role: "L'hiver, l'air chauffé est très sec. Ce tube percé de petits trous souffle de la vapeur propre dans l'air. La vapeur vient d'un générateur à part." },
    sonde: { nom: "Sonde d'air soufflé", en: 'supply air temperature sensor', court: "Sonde d'air soufflé",
      role: "Elle mesure la température de l'air qui part vers les classes. Le contrôleur ouvre ou ferme les vannes pour garder la bonne température.",
      val: 'Été : souvent vers 13 °C (55 °F)' }
  };

  function construire(E) {
    var T = E.THREE, V = E.V, PI = Math.PI;
    var mobiles = [], amovibles = [];
    var S = 1.6; E.root.scale.setScalar(S);   // 1 unité du modèle ≈ 8 cm (caisson ≈ 2,4 m de haut)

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
      cp.arcLengthDivisions = 2000;
      return cp;
    }
    function tubeG(curve, r, rad) { return new T.TubeGeometry(curve, Math.min(900, Math.ceil(curve.getLength() * 5) + 12), r, rad || 10, false); }
    function piece(id, par) { var g = E.piece(id, par); g.userData.nom = FICHES[id] ? FICHES[id].nom : id; return g; }
    function mobile(g, chemin) { g.userData.chemin = chemin; g.userData.base = g.position.clone(); mobiles.push(g); return g; }
    function toile(w, h, dessin) {
      var c = document.createElement('canvas'); c.width = w; c.height = h; dessin(c.getContext('2d'), w, h);
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 4; return t;
    }
    var SA = { aretes: false };
    /* Gaine rectangulaire creuse d'axe 'x' ou 'y' (parois de 0,25), coupée par le plan 'z' ; trous = [[a0, a1]] sur la paroi du bas (axe x) */
    function gaine(par, axe, a0, a1, b0, b1, z0, z1, trouBas) {
      var e = .25, o = { plan: 'z', angle: 40 };
      if (axe === 'x') {
        E.mesh(boite(a0, a1, b1 - e, b1, z0, z1), 'galva', par, o);
        if (trouBas) { E.mesh(boite(a0, trouBas[0], b0, b0 + e, z0, z1), 'galva', par, o); E.mesh(boite(trouBas[1], a1, b0, b0 + e, z0, z1), 'galva', par, o); }
        else E.mesh(boite(a0, a1, b0, b0 + e, z0, z1), 'galva', par, o);
        E.mesh(boite(a0, a1, b0, b1, z0, z0 + e), 'galva', par, o);
        E.mesh(boite(a0, a1, b0, b1, z1 - e, z1), 'galva', par, o);
        [a0, a1].forEach(function (x) {   // brides (joints de gaine)
          E.mesh(boite(x - .2, x + .2, b1 - .05, b1 + .35, z0 - .3, z1 + .3), 'galva', par, o);
          E.mesh(boite(x - .2, x + .2, b0 - .35, b0 + .05, z0 - .3, z1 + .3), 'galva', par, o);
        });
      } else {   // axe y : a = x, b = y
        E.mesh(boite(a0, a0 + e, b0, b1, z0, z1), 'galva', par, o);
        E.mesh(boite(a1 - e, a1, b0, b1, z0, z1), 'galva', par, o);
        E.mesh(boite(a0, a1, b0, b1, z0, z0 + e), 'galva', par, o);
        E.mesh(boite(a0, a1, b0, b1, z1 - e, z1), 'galva', par, o);
      }
    }
    /* Volets à lames : n lames d'axe z, dans un cadre ; 'vertical' = ouverture dans un plan vertical (normale x) */
    function volets(par, x, y0, y1, z0, z1, n, plan) {
      var lames = [], cadre = .45, h = (y1 - y0) / n;
      if (plan === 'h') {   // ouverture horizontale (dessus du caisson) : x = [x0, x1] passé dans y0, y1 ; y = x
        var X0 = y0, X1 = y1, Y = x, w = (X1 - X0) / n;
        E.mesh(boite(X0 - cadre, X1 + cadre, Y - .3, Y + .3, z0 - cadre, z0), 'galva', par);
        E.mesh(boite(X0 - cadre, X1 + cadre, Y - .3, Y + .3, z1, z1 + cadre), 'galva', par);
        E.mesh(boite(X0 - cadre, X0, Y - .3, Y + .3, z0, z1), 'galva', par);
        E.mesh(boite(X1, X1 + cadre, Y - .3, Y + .3, z0, z1), 'galva', par);
        for (var j = 0; j < n; j++) {
          var lj = new T.Group(); lj.position.set(X0 + w * (j + .5), Y, 0); par.add(lj);
          E.mesh(box(w * .96, .12, z1 - z0 - .2, 0, 0, 0), 'galva', lj, { angle: 40 });
          E.mesh(cyl(.12, z1 - z0 + .6, 'z', 0, 0, 0, 8), 'tige', lj, SA);
          lames.push(lj);
        }
        return lames;
      }
      E.mesh(boite(x - .3, x + .3, y0 - cadre, y0, z0 - cadre, z1 + cadre), 'galva', par);
      E.mesh(boite(x - .3, x + .3, y1, y1 + cadre, z0 - cadre, z1 + cadre), 'galva', par);
      E.mesh(boite(x - .3, x + .3, y0, y1, z0 - cadre, z0), 'galva', par);
      E.mesh(boite(x - .3, x + .3, y0, y1, z1, z1 + cadre), 'galva', par);
      for (var i = 0; i < n; i++) {
        var l = new T.Group(); l.position.set(x, y0 + h * (i + .5), 0); par.add(l);
        E.mesh(box(.12, h * .96, z1 - z0 - .2, 0, 0, 0), 'galva', l, { angle: 40 });
        E.mesh(cyl(.12, z1 - z0 + .6, 'z', 0, 0, 0, 8), 'tige', l, SA);
        lames.push(l);
      }
      return lames;
    }

    /* ---------- Dimensions ---------- */
    var XA = -43, XB = 29, Y0 = 4.5, Y1 = 34.5, Z0 = -12, Z1 = 12;
    var SECT = [XA, -33, -8, -3, 4, 22, XB];   // mélange | filtres | chauffage | refroidissement | ventilateur | sortie
    var AE = { y0: 9, y1: 29, z0: -10, z1: 10 };       // ouverture d'air extérieur (bout amont)
    var RET = { x0: -40.5, x1: -34.5, z0: -8, z1: 8 };     // ouverture de retour (dessus du caisson de mélange)
    var GR = { y0: 39, y1: 47 };                        // gaine de retour (en hauteur)
    var AL = { y0: 15, y1: 29, z0: -8, z1: 8 };         // ouverture d'alimentation (bout aval)
    var XG = 40;                                        // bout des gaines du côté des locaux
    var MUR = -47;

    /* ---------- Décor : mur extérieur et socle de béton (hors pièces) ---------- */
    E.fond(E.mesh(boite(MUR - 4, MUR, 0, 52, -17, 17), 'beton', E.root, { angle: 40 }));
    E.fond(E.mesh(boite(XA - 1, XB + 1, 0, 2.5, -13, 13), 'beton', E.root, { angle: 40 }));

    /* ================= Caisson ================= */
    var gC = piece('caisson');
    (function () {
      var o = { angle: 40 };
      // châssis (profilés galvanisés) sous le caisson
      [-11, 11].forEach(function (z) { E.mesh(boite(XA, XB, 2.5, Y0, z - .8, z + .8), 'galva', gC, o); });
      for (var x = XA + 1; x < XB; x += 10) E.mesh(boite(x, x + 1, 2.5, Y0, Z0 + 1, Z1 - 1), 'galva', gC, o);
      // fond, arrière, bouts (avec ouvertures)
      E.mesh(boite(XA, XB, Y0, Y0 + .5, Z0, Z1), 'tole', gC, o);
      E.mesh(boite(XA, XB, Y0, Y1, Z0, Z0 + .5), 'tole', gC, o);
      var bout = function (x, ou) {
        E.mesh(boite(x - .25, x + .25, Y0, ou.y0, Z0, Z1), 'tole', gC, { plan: 'z', angle: 40 });
        E.mesh(boite(x - .25, x + .25, ou.y1, Y1, Z0, Z1), 'tole', gC, { plan: 'z', angle: 40 });
        E.mesh(boite(x - .25, x + .25, ou.y0, ou.y1, Z0, ou.z0), 'tole', gC, o);
        E.mesh(boite(x - .25, x + .25, ou.y0, ou.y1, ou.z1, Z1), 'tole', gC, { plan: 'z', angle: 40 });
      };
      bout(XA + .25, AE); bout(XB - .25, AL);
      // montants et lisses (restent en coupe)
      SECT.forEach(function (x) {
        E.mesh(boite(x - .6, x + .6, Y0, Y1 + .3, Z1 - 1, Z1 + .3), 'gris', gC, o);
        E.mesh(boite(x - .6, x + .6, Y1, Y1 + .3, Z0, Z1), 'gris', gC, o);
      });
      E.mesh(boite(XA, XB, Y1, Y1 + .3, Z1 - 1, Z1 + .3), 'gris', gC, o);
      E.mesh(boite(XA, XB, Y0, Y0 + 1, Z1 - 1, Z1 + .3), 'gris', gC, o);
      // panneaux du dessus (amovibles en coupe) — le caisson de mélange a l'ouverture de retour
      var dessus = new T.Group(); gC.add(dessus); amovibles.push(dessus);
      for (var i = 0; i < SECT.length - 1; i++) {
        var a = SECT[i] + .6, b = SECT[i + 1] - .6;
        if (i === 0) {
          E.mesh(boite(a, RET.x0 - .45, Y1 - .5, Y1, Z0, Z1 - 1), 'tole', dessus, o);
          E.mesh(boite(RET.x1 + .45, b, Y1 - .5, Y1, Z0, Z1 - 1), 'tole', dessus, o);
          E.mesh(boite(RET.x0 - .45, RET.x1 + .45, Y1 - .5, Y1, Z0, RET.z0 - .45), 'tole', dessus, o);
          E.mesh(boite(RET.x0 - .45, RET.x1 + .45, Y1 - .5, Y1, RET.z1 + .45, Z1 - 1), 'tole', dessus, o);
        } else E.mesh(boite(a, b, Y1 - .5, Y1, Z0, Z1 - 1), 'tole', dessus, o);
      }
      // façade : panneaux et portes (amovibles en coupe)
      var fac = new T.Group(); gC.add(fac); amovibles.push(fac);
      var porte = function (x0, x1, regard) {
        E.mesh(boite(x0 + .3, x1 - .3, Y0 + 1.3, Y1 - .7, Z1 - .5, Z1), 'tole', fac, o);
        E.mesh(boite(x0 + .8, x1 - .8, Y0 + 1.8, Y1 - 1.2, Z1, Z1 + .12), 'tole', fac, o);   // battant
        [0, 1].forEach(function (k) {   // poignées (loquets) et charnières
          var y = k ? Y1 - 7 : Y0 + 7;
          E.mesh(boite(x1 - 2.2, x1 - 1.6, y - 1.4, y + 1.4, Z1 + .12, Z1 + .5), 'noir', fac, o);
          E.mesh(boite(x1 - 2.4, x1 - 1.4, y - .3, y + .3, Z1 + .5, Z1 + .75), 'noir', fac, o);
          E.mesh(cyl(.22, 1.6, 'y', x0 + 1.1, y, Z1 + .25, 10), 'tige', fac, SA);
        });
        if (regard) {
          var yR = (Y0 + Y1) / 2 + 4;
          E.mesh(new T.TorusGeometry(1.5, .22, 8, 32).translate((x0 + x1) / 2, yR, Z1 + .2), 'noir', fac, SA);
          E.mesh(cyl(1.4, .05, 'z', (x0 + x1) / 2, yR, Z1 + .14, 32), 'verre', fac, SA);
        }
      };
      var panneau = function (x0, x1) { E.mesh(boite(x0 + .6, x1 - .6, Y0 + 1, Y1, Z1 - .5, Z1), 'tole', fac, o); };
      panneau(SECT[0], SECT[1]); panneau(SECT[1] + 8.5, SECT[2]); panneau(SECT[2], SECT[3]);
      E.mesh(boite(SECT[1] + .6, SECT[1] + 8.5, Y0 + 24, Y1, Z1 - .5, Z1), 'tole', fac, o);   // dessus de la porte de service
      porte(SECT[3] + .6, SECT[4] - .6, true);
      porte(SECT[4] + .6, 13, true); panneau(13, SECT[5]); panneau(SECT[5], SECT[6]);
      // logo Métier+ sur le panneau du ventilateur
      var lg = new T.PlaneGeometry(7, 7 * 114 / 480); lg.translate(17.5, 29.5, Z1 + .012);
      var lm = new T.Mesh(lg, E.mat('logoClair')); lm.renderOrder = 5; fac.add(lm);
      // cloison de la sortie du ventilateur (avec l'ouverture de la bouche)
      var cl = function (a, b, c, d) { E.mesh(boite(SECT[5] - .2, SECT[5] + .2, a, b, c, d), 'tole', gC, { plan: 'z', angle: 40 }); };
      cl(Y0, 23, Z0, Z1); cl(26.2, Y1, Z0, Z1); cl(23, 26.2, Z0, -5); cl(23, 26.2, 5, Z1);
    })();

    /* ================= Caisson de mélange ================= */
    var gVA = piece('voletAE'); var lamesAE = volets(gVA, XA + 1, AE.y0, AE.y1, AE.z0, AE.z1, 6);
    var gSV = piece('servo');
    E.mesh(boite(XA + 1.8, XA + 4.2, 25, 28.5, 7.6, 9.4), 'noir', gSV, { angle: 40 });
    E.mesh(boite(XA + 2.2, XA + 3.8, 27.2, 28.1, 9.4, 9.6), 'gris', gSV, SA);
    E.mesh(cyl(.18, 2.2, 'x', XA + 2, 26.4, 8.5, 8), 'tige', gSV, SA);   // tringlerie vers l'axe des volets
    var gVR = piece('voletRet'); var lamesRet = volets(gVR, Y1, RET.x0, RET.x1, RET.z0, RET.z1, 4, 'h');
    var gVE = piece('voletEvac'); var lamesEvac = volets(gVE, MUR + 1, GR.y0 + .3, GR.y1 - .3, RET.z0 + .3, RET.z1 - .3, 4);

    /* ================= Gaines ================= */
    var gGA = piece('gaineAE'); gaine(gGA, 'x', MUR, XA, AE.y0, AE.y1, AE.z0, AE.z1);
    var gGR = piece('gaineRet');
    gaine(gGR, 'x', MUR, XG, GR.y0, GR.y1, RET.z0, RET.z1, [RET.x0, RET.x1]);
    gaine(gGR, 'y', RET.x0, RET.x1, Y1, GR.y0 + .25, RET.z0, RET.z1);
    var gGL = piece('gaineAlim'); gaine(gGL, 'x', XB, XG, AL.y0, AL.y1, AL.z0, AL.z1);

    /* ================= Filtres ================= */
    /* Mur de filtres : 3 rangées de 24 × 24 po + 1 rangée de 24 × 12 po en haut, 3 colonnes ; on les change de l'intérieur */
    var LIG = [[Y0 + .8, Y0 + 8.4], [Y0 + 8.4, Y0 + 16], [Y0 + 16, Y0 + 23.6], [Y0 + 23.6, Y0 + 27.4]];
    var COL = [[Z0 + .8, Z0 + 8.4], [Z0 + 8.4, Z0 + 16], [Z0 + 16, Z0 + 23.6]];
    var XPF = -22, XPO = -20.6;
    var gPF = piece('prefiltres');
    (function () {
      LIG.forEach(function (yy) { COL.forEach(function (zz) {
        E.mesh(boite(XPF, XPF + .7, yy[0] + .35, yy[1] - .35, zz[0] + .35, zz[1] - .35), 'prefiltre', gPF, SA);
        E.mesh(boite(XPF - .05, XPF + .75, yy[0] + .1, yy[0] + .35, zz[0] + .1, zz[1] - .1), 'joint', gPF, SA);
        E.mesh(boite(XPF - .05, XPF + .75, yy[1] - .35, yy[1] - .1, zz[0] + .1, zz[1] - .1), 'joint', gPF, SA);
        E.mesh(boite(XPF - .05, XPF + .75, yy[0] + .1, yy[1] - .1, zz[0] + .1, zz[0] + .35), 'joint', gPF, SA);
        E.mesh(boite(XPF - .05, XPF + .75, yy[0] + .1, yy[1] - .1, zz[1] - .35, zz[1] - .1), 'joint', gPF, SA);
      }); });
    })();
    mobile(gPF, [[.05, .45, 0, 0, 24]]);
    var gPO = piece('poches');
    (function () {
      var prof = 8.4, o = { angle: 40 };
      // cadres de retenue (le « mur » de filtres) : montants et traverses galvanisés, tôle d'obturation au-dessus
      LIG.concat([[0, 0]]).forEach(function (yy, i) { var y = i < LIG.length ? yy[0] : LIG[LIG.length - 1][1]; E.mesh(boite(XPO - .6, XPO, y - .1, y + .1, Z0 + .5, Z1 - 1), 'galva', gPO, o); });
      COL.concat([[0, 0]]).forEach(function (zz, i) { var z = i < COL.length ? zz[0] : COL[COL.length - 1][1]; E.mesh(boite(XPO - .6, XPO, Y0 + .5, LIG[LIG.length - 1][1], z - .1, z + .1), 'galva', gPO, o); });
      E.mesh(boite(XPO - .6, XPO, LIG[LIG.length - 1][1], Y1 - .5, Z0 + .5, Z1 - 1), 'galva', gPO, o);
      LIG.forEach(function (yy) { COL.forEach(function (zz) {
        var n = 6, w = (zz[1] - zz[0] - .6) / n;
        for (var k = 0; k < n; k++) {
          var g = new T.BoxGeometry(prof, yy[1] - yy[0] - 1, w * .9, 1, 1, 1), p = g.attributes.position;
          for (var i = 0; i < p.count; i++) if (p.getX(i) > 0) { p.setZ(i, p.getZ(i) * .3); p.setY(i, p.getY(i) * .9); }
          g.computeVertexNormals();
          g.translate(XPO + prof / 2, (yy[0] + yy[1]) / 2, zz[0] + .3 + w * (k + .5));
          E.mesh(g, 'poche', gPO, { angle: 50 });
        }
      }); });
    })();
    mobile(gPO, [[.12, .55, 0, 0, 28]]);

    /* Section de service : plancher, éclairage, silhouette humaine à l'échelle (1,75 m), porte pleine hauteur (ouverte en coupe) */
    var XS0 = SECT[1] + .6, XS1 = XPF - .4;
    E.fond(E.mesh(boite(XS0, XS1, Y0 + .5, Y0 + .7, Z0 + .5, Z1 - .5), 'galva', gC, { angle: 40 }));   // plancher antidérapant
    (function () {   // luminaire étanche sur la paroi du fond
      E.mesh(boite(-29.5, -26.5, Y1 - 4, Y1 - 2.8, Z0 + .5, Z0 + 1.3), 'blanc', gC, { angle: 40 });
      var lu = new T.Mesh(boite(-29.3, -26.7, Y1 - 3.85, Y1 - 2.95, Z0 + 1.3, Z0 + 1.35), new T.MeshBasicMaterial({ color: 0xfff4d6 })); gC.add(lu);
      var pl = new T.PointLight(0xfff1d0, .5, 30); pl.position.set(-28, Y1 - 4.5, Z0 + 3); gC.add(pl);
    })();
    var silhouette = new T.Group(); E.root.add(silhouette);
    (function () {
      var m = new T.MeshStandardMaterial({ color: new T.Color(0x8d949c).convertSRGBToLinear(), roughness: .85 });
      var add = function (g) { var me = new T.Mesh(g, m); me.castShadow = true; me.receiveShadow = true; silhouette.add(me); };
      [-1.05, 1.05].forEach(function (x) { add(cyl(.85, 10.6, 'y', x, 5.6, 0, 16, .7)); add(new T.SphereGeometry(.85, 12, 8).scale(1, .5, 1.3).translate(x, .4, .35)); });
      add(new T.CylinderGeometry(2.05, 1.75, 7.4, 20).scale(1, 1, .55).translate(0, 14.4, 0));
      add(new T.SphereGeometry(1.75, 16, 10).scale(1, .55, .55).translate(0, 10.8, 0));
      [-2.55, 2.55].forEach(function (x) { add(cyl(.55, 7.2, 'y', x, 13.8, 0, 12, .45)); });
      add(cyl(.55, 1, 'y', 0, 18.5, 0, 12));
      add(new T.SphereGeometry(1.3, 20, 14).scale(.9, 1.1, 1).translate(0, 20.3, 0));
      silhouette.position.set(-27.4, Y0 + .7, 2.5);
    })();
    var porte = new T.Group(); porte.position.set(XS0 + .3, 0, Z1); gC.add(porte);
    (function () {
      var L = 7.6, h0 = Y0 + 1, h1 = Y0 + 23.5, o = { angle: 40 };
      E.mesh(boite(0, L, h0, h1, -.1, .35), 'tole', porte, o);
      E.mesh(boite(.4, L - .4, h0 + .4, h1 - .4, .35, .45), 'tole', porte, o);
      [h0 + 5, h1 - 5].forEach(function (y) {   // poignées à loquet et charnières
        E.mesh(boite(L - 1.3, L - .7, y - 1.4, y + 1.4, .45, .85), 'noir', porte, o);
        E.mesh(boite(L - 1.5, L - .5, y - .3, y + .3, .85, 1.1), 'noir', porte, o);
        E.mesh(cyl(.22, 1.6, 'y', -.15, y, .1, 10), 'tige', porte, SA);
      });
      var yR = h0 + 15;   // hublot
      E.mesh(new T.TorusGeometry(1.4, .22, 8, 32).translate(L / 2, yR, .5), 'noir', porte, SA);
      E.mesh(cyl(1.3, .05, 'z', L / 2, yR, .42, 32), 'verre', porte, SA);
      porte.userData.ouvert = -1.75;
    })();

    /* Manomètre différentiel sur le montant entre filtres et chauffage */
    var gMA = piece('manometre'), MX = SECT[2], MY = 24, MZ = Z1 + .75, aiguille;
    var gG = new T.Group(); gG.scale.setScalar(.55); gG.position.set(MX * .45, MY * .45, MZ * .45); gMA.add(gG);   // cadran ≈ 12 cm
    (function () {
      E.mesh(cyl(1.45, .8, 'z', MX, MY, MZ - .3, 40), 'noir', gG, { angle: 40 });
      E.mesh(new T.TorusGeometry(1.4, .12, 8, 40).translate(MX, MY, MZ + .1), 'chrome', gG, SA);
      var tex = toile(256, 256, function (g, w) {
        var c = w / 2; g.fillStyle = '#f7f7f4'; g.beginPath(); g.arc(c, c, c, 0, 2 * PI); g.fill();
        g.lineCap = 'round';
        var ang = function (v) { return (-225 + 270 * v / 2) * PI / 180; };
        g.strokeStyle = '#2e8b57'; g.lineWidth = 10; g.beginPath(); g.arc(c, c, 92, ang(0.2), ang(0.6)); g.stroke();      // propres
        g.strokeStyle = '#d0342a'; g.beginPath(); g.arc(c, c, 92, ang(0.9), ang(2)); g.stroke();                          // à changer
        g.strokeStyle = '#1d232b';
        for (var k = 0; k <= 40; k++) {
          var a = ang(k * .05), r0 = k % 5 ? 98 : 88; g.lineWidth = k % 5 ? 2 : 4;
          g.beginPath(); g.moveTo(c + r0 * Math.cos(a), c + r0 * Math.sin(a)); g.lineTo(c + 110 * Math.cos(a), c + 110 * Math.sin(a)); g.stroke();
        }
        g.fillStyle = '#1d232b'; g.font = '700 22px "DM Sans", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        ['0', '.5', '1.0', '1.5', '2.0'].forEach(function (s, i) { var a = ang(i * .5); g.fillText(s, c + 68 * Math.cos(a), c + 68 * Math.sin(a)); });
        g.font = '500 16px "DM Sans", sans-serif'; g.fillText("PO D'EAU", c, c + 46);
        g.fillStyle = '#EB6A22'; g.fillRect(c - 26, c + 62, 52, 5);
      });
      var face = new T.Mesh(new T.CircleGeometry(1.32, 48).translate(MX, MY, MZ + .11), new T.MeshStandardMaterial({ map: tex, roughness: .5 }));
      gG.add(face);
      aiguille = new T.Group(); aiguille.position.set(MX, MY, MZ + .16); gG.add(aiguille);
      E.mesh(box(1.05, .07, .03, .42, 0, 0), 'rouge', aiguille, SA);
      E.mesh(cyl(.1, .06, 'z', 0, 0, 0, 12), 'noir', aiguille, SA);
      E.mesh(cyl(1.32, .04, 'z', MX, MY, MZ + .22, 40), 'verre', gG, SA);
      // petits tubes : prise amont (avant les préfiltres) et aval (après les poches)
      E.mesh(tubeG(trajet([[MX - .4, MY + .6, MZ - .5], [MX - .4, 30.5, MZ - .5], [-22.8, 30.5, MZ - .5], [-22.8, 30.5, 9.5]], .6), .07, 6), 'plast', gMA, SA);
      E.mesh(tubeG(trajet([[MX + .4, MY - .6, MZ - .5], [MX + .4, 21, MZ - .5], [-10.5, 21, MZ - .5], [-10.5, 21, 9.5]], .5), .07, 6), 'plast', gMA, SA);
    })();

    /* ================= Serpentins ================= */
    function serpentin(par, x0, x1, cols, rows, yA, yB) {
      var o = { angle: 40 };
      E.mesh(boite(x0, x1, yA, yB, Z0 + 1, Z1 - 1.6), 'alu', par, SA);                     // ailettes (translucides)
      [[yA - .4, yA], [yB, yB + .4]].forEach(function (y) { E.mesh(boite(x0 - .2, x1 + .2, y[0], y[1], Z0 + .6, Z1 - 1.2), 'galva', par, o); });
      [[Z0 + .6, Z0 + 1], [Z1 - 1.6, Z1 - 1.2]].forEach(function (z) { E.mesh(boite(x0 - .2, x1 + .2, yA - .4, yB + .4, z[0], z[1]), 'galva', par, o); });
      var dy = (yB - yA) / rows, dx = (x1 - x0) / cols;
      for (var c = 0; c < cols; c++) for (var r = 0; r < rows; r++) {
        var x = x0 + dx * (c + .5), y = yA + dy * (r + .5);
        E.mesh(cyl(.2, Z1 - Z0 - 2.4, 'z', x, y, -.3, 10), 'cuivre', par, SA);
        if (r % 2 === 0 && r + 1 < rows) E.mesh(new T.TorusGeometry(dy / 2, .2, 6, 12, PI).rotateZ(PI / 2).rotateY(PI / 2).translate(x, y + dy / 2, Z0 + .9), 'cuivre', par, SA);
      }
      // collecteurs (entrée en bas, sortie en haut) du côté des portes
      var hx0 = x0 + .45, hx1 = x1 - .45;
      E.mesh(cyl(.45, yB - yA - 2, 'y', hx0, (yA + yB) / 2 - 1, Z1 - 1.0, 14), 'cuivre', par, SA);
      E.mesh(cyl(.45, yB - yA - 2, 'y', hx1, (yA + yB) / 2 + 1, Z1 - 1.0, 14), 'cuivre', par, SA);
      return { hx0: hx0, hx1: hx1 };
    }
    var gSC = piece('serpChauf'); var hc = serpentin(gSC, -7, -5, 2, 12, Y0 + 2, Y1 - 1.5);
    mobile(gSC, [[.22, .65, 0, 0, 27]]);
    var gAG = piece('antigel');
    (function () {
      var pts = [], x = -4.6, z0 = Z0 + 1.6, z1 = Z1 - 2.4, k = 0;
      for (var y = Y0 + 3; y <= Y1 - 2.5; y += 3.4, k++) { pts.push([x, y, k % 2 ? z1 : z0]); pts.push([x, y, k % 2 ? z0 : z1]); }
      E.mesh(tubeG(trajet(pts, 1.2), .09, 6), 'cuivre', gAG, SA);
      E.mesh(boite(-4.4, -2.4, Y1 - 5, Y1 - 2.2, Z1 - 3.4, Z1 - 1.8), 'gris', gAG, { angle: 40 });   // boîtier
      E.mesh(cyl(.3, .25, 'z', -3.4, Y1 - 3.6, Z1 - 1.7, 12), 'rouge', gAG, SA);                       // bouton de réarmement
    })();
    mobile(gAG, [[.22, .65, 0, 0, 27]]);
    var gSR = piece('serpRefr'); var hr = serpentin(gSR, -2, 2.6, 4, 14, Y0 + 2.2, Y1 - 1.5);
    mobile(gSR, [[.28, .7, 0, 0, 27]]);

    /* Bac de condensat (pente vers l'avant) + eau */
    var gBC = piece('bac'), eauBac;
    (function () {
      var p = new T.Group(); p.position.set(.3, Y0 + 1.1, 0); p.rotation.x = .025; gBC.add(p);
      var w0 = -3.2, w1 = 3.6, o = { angle: 40 };
      E.mesh(boite(w0, w1 - .3 - .3, -.6, -.45, Z0 + .6, Z1 - 1.2), 'inox', p, o);
      E.mesh(boite(w0, w1 - .6, -.6, .5, Z0 + .6, Z0 + .75), 'inox', p, o);
      E.mesh(boite(w0, w1 - .6, -.6, .5, Z1 - 1.35, Z1 - 1.2), 'inox', p, o);
      E.mesh(boite(w0, w0 + .15, -.6, .5, Z0 + .6, Z1 - 1.2), 'inox', p, o);
      E.mesh(boite(w1 - .75, w1 - .6, -.6, .5, Z0 + .6, Z1 - 1.2), 'inox', p, o);
      eauBac = E.mesh(boite(w0 + .2, w1 - .8, -.45, -.25, Z0 + .8, Z1 - 1.4), 'eau', p, SA); eauBac.castShadow = false;
    })();
    mobile(gBC, [[.32, .75, 0, 0, 25]]);

    /* ================= Tuyauterie (hors caisson, devant ; cachée à l'éclatement) ================= */
    var tub = new T.Group(); E.root.add(tub);
    var Cc = {};   // trajets de l'eau (pour l'animation)
    var gTC = piece('tuyChauf', tub), gV3 = piece('vanne3v', tub), gTR = piece('tuyRefr', tub), gV2 = piece('vanneRefr', tub), gSI = piece('siphon', tub);
    var ZP = 15.5;
    function robinet(par, x, y, z, axe) {   // robinet à bille, levier rouge
      E.mesh(cyl(.6, 1.3, axe, x, y, z, 16), 'laiton', par, SA);
      E.mesh(boite(x - .12, x + .12, y - .1, y + .1, z + .5, z + 1.1), 'tige', par, SA);
      E.mesh(boite(x - .2, x + 1.9, y - .12, y + .12, z + 1.05, z + 1.35), 'rouge', par, SA);
    }
    (function () {
      var yIn = Y0 + 3.5, yOut = Y1 - 3, xs = hc.hx0, xr = hc.hx1, xv = -2.4, yv = 13;
      Cc.chAlim = trajet([[xs, 0, ZP], [xs, yIn, ZP], [xs, yIn, Z1 - 1]], 1);
      Cc.chRet = trajet([[xr, yOut, Z1 - 1], [xr, yOut, ZP], [xv, yOut, ZP], [xv, yv + 1.2, ZP]], 1);
      Cc.chByp = trajet([[xs, 6.5, ZP], [xv, 6.5, ZP], [xv, yv - 1.2, ZP]], .8);
      Cc.chSort = trajet([[xv, yv, ZP + 1.1], [xv, yv, ZP + 3], [xv, 0, ZP + 3]], 1);
      ['chAlim', 'chRet', 'chByp', 'chSort'].forEach(function (k) { E.mesh(tubeG(Cc[k], .38, 12), 'cuivre', gTC, SA); });
      E.mesh(cyl(.55, 1.4, 'x', xs, 6.5, ZP, 14), 'cuivre', gTC, SA);   // té
      robinet(gTC, xs, 3, ZP, 'y'); robinet(gTC, xv, 3, ZP + 3, 'y');
      // vanne 3 voies : A en haut (du serpentin), B en bas (dérivation), AB vers l'avant (retour)
      E.mesh(new T.SphereGeometry(.95, 20, 14).scale(1, 1.25, 1).translate(xv, yv, ZP), 'laiton', gV3, SA);
      E.mesh(cyl(.5, .9, 'y', xv, yv + 1.1, ZP, 14), 'laiton', gV3, SA); E.mesh(cyl(.5, .9, 'y', xv, yv - 1.1, ZP, 14), 'laiton', gV3, SA);
      E.mesh(cyl(.5, .9, 'z', xv, yv, ZP + 1, 14), 'laiton', gV3, SA);
      E.mesh(cyl(.2, 1.4, 'x', xv + 1.4, yv, ZP, 10), 'tige', gV3, SA);
      E.mesh(boite(xv + 2, xv + 4.6, yv - 1.4, yv + 1.4, ZP - 1.1, ZP + 1.1), 'gris', gV3, { angle: 40 });
      E.mesh(boite(xv + 4.6, xv + 4.8, yv - 1, yv + 1, ZP - .7, ZP + .7), 'noir', gV3, SA);
    })();
    (function () {
      var yIn = Y0 + 3.5, yOut = Y1 - 3, xs = hr.hx0, xr = hr.hx1 + .3, yv = 15;
      Cc.frAlim = trajet([[xs, 0, ZP], [xs, yIn, ZP], [xs, yIn, Z1 - 1]], 1);
      Cc.frRet = trajet([[hr.hx1, yOut, Z1 - 1], [hr.hx1, yOut, ZP], [xr + 1.6, yOut, ZP], [xr + 1.6, 0, ZP]], 1);
      ['frAlim', 'frRet'].forEach(function (k) {
        E.mesh(tubeG(Cc[k], .36, 10), 'cuivre', gTR, SA);
        E.mesh(tubeG(Cc[k], .72, 14), 'isolant', gTR, SA);
      });
      var xv = xr + 1.6;
      E.mesh(new T.SphereGeometry(1.0, 20, 14).scale(1, 1.2, 1).translate(xv, yv, ZP), 'laiton', gV2, SA);
      E.mesh(cyl(.2, 1.4, 'x', xv + 1.3, yv, ZP, 10), 'tige', gV2, SA);
      E.mesh(boite(xv + 1.9, xv + 4.3, yv - 1.3, yv + 1.3, ZP - 1, ZP + 1), 'gris', gV2, { angle: 40 });
      robinet(gTR, xs, 2.6, ZP, 'y');
    })();
    var eauSiphon;
    (function () {   // drain : sortie du bac → siphon profond → rejet indirect au-dessus de l'avaloir
      var x0 = 3.1, y0 = Y0 + .7, z = 13.7, xS = 5.2, yHaut = Y0 - .6, xF = 7.4;
      Cc.drain = trajet([[x0, y0, Z1 - 1.4], [x0, y0, z], [x0, .9, z], [xS, .9, z], [xS, yHaut, z], [xF, yHaut, z], [xF, 1.3, z]], .7);
      E.mesh(tubeG(Cc.drain, .42, 12), 'pvc', gSI, SA);
      // garde d'eau : toujours présente dans le U du siphon
      var gd = trajet([[x0, 3.6, z], [x0, .9, z], [xS, .9, z], [xS, yHaut - .2, z]], .7);
      eauSiphon = new T.Mesh(tubeG(gd, .3, 10), new T.MeshPhysicalMaterial({ color: new T.Color(0x3aa9c4).convertSRGBToLinear(), roughness: .1, transparent: true, opacity: .85, clearcoat: 1 }));
      gSI.add(eauSiphon);
      E.mesh(cyl(.6, .5, 'y', xS, yHaut + .5, z, 12), 'blanc', gSI, SA);   // bouchon de nettoyage
      // avaloir de sol (grille) + entonnoir
      E.mesh(cyl(1.3, .12, 'y', xF, .06, z, 28), 'fonte', gSI, SA);
      E.mesh(cyl(1.0, .8, 'y', xF, .5, z, 24, .7), 'fonte', gSI, SA);
    })();

    /* ================= Ventilateur ================= */
    var FX = 11, FY = 17, FZ = 5;
    var gVT = piece('ventilateur'), roue;
    (function () {
      // volute en spirale : r = 6 + 3,2 θ / 2π, sortie horizontale vers l'aval en haut
      var pts = [];
      for (var i = 0; i <= 64; i++) { var th = i / 64 * 2 * PI, r = 6 + 3.2 * th / (2 * PI), a = PI / 2 - th; pts.push([FX + r * Math.cos(a), FY + r * Math.sin(a)]); }
      pts.push([20.5, FY + 9.2]);
      var forme = new T.Shape(); forme.moveTo(pts[0][0], pts[0][1]);
      for (var j = 1; j < pts.length; j++) forme.lineTo(pts[j][0], pts[j][1]);
      forme.lineTo(20.5, FY + 6); forme.lineTo(FX, FY + 6);
      var trou = new T.Path(); trou.absarc(FX, FY, 3.8, 0, 2 * PI, true); forme.holes.push(trou);
      var flanc = new T.ExtrudeGeometry(forme, { depth: .25, bevelEnabled: false, curveSegments: 40 });
      [-FZ - .25, FZ].forEach(function (z) { var g = flanc.clone(); g.translate(0, 0, z); E.mesh(g, 'galva', gVT, { angle: 40 }); });
      // enveloppe (bande) : spirale + paroi haute et basse de la bouche
      var pos = [], ajout = function (a, b) {
        pos.push(a[0], a[1], -FZ, b[0], b[1], -FZ, b[0], b[1], FZ, a[0], a[1], -FZ, b[0], b[1], FZ, a[0], a[1], FZ);
      };
      for (var k = 0; k < pts.length - 1; k++) ajout(pts[k], pts[k + 1]);
      ajout([FX, FY + 6], [20.5, FY + 6]);
      var bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); bg.computeVertexNormals();
      var mb = E.mat('galva').clone(); mb.side = T.DoubleSide;
      var bande = new T.Mesh(bg, mb); bande.castShadow = true; bande.receiveShadow = true; gVT.add(bande);
      // pavillons d'aspiration
      [-1, 1].forEach(function (s) { E.mesh(new T.TorusGeometry(4.0, .35, 10, 40).translate(FX, FY, s * (FZ + .3)), 'galva', gVT, SA); });
      // roue à aubes (tourne)
      roue = new T.Group(); roue.position.set(FX, FY, 0); gVT.add(roue);
      [-1, 1].forEach(function (s) {
        var an = new T.RingGeometry(3.4, 5.1, 40); an.translate(0, 0, s * 4.5);
        E.mesh(an, 'acier', roue, SA).material.side = T.DoubleSide;
      });
      for (var b = 0; b < 30; b++) {
        var ab = new T.Group(); ab.rotation.z = b / 30 * 2 * PI; roue.add(ab);
        var lame = E.mesh(box(1.6, .1, 9, 0, 0, 0), 'acier', ab, SA); lame.position.set(4.3, 0, 0); lame.rotation.z = .55;
      }
      E.mesh(cyl(.9, 3, 'z', 0, 0, 0, 16), 'fonte', roue, SA);
      E.mesh(new T.CircleGeometry(4.6, 40), 'acier', roue, SA).material.side = T.DoubleSide;   // disque central
      E.mesh(cyl(.3, 14.5, 'z', FX, FY, 1, 12), 'tige', gVT, SA);   // arbre
      [-FZ - 1, FZ + 1].forEach(function (z) {   // paliers et supports
        E.mesh(boite(FX - .9, FX + .9, FY - .9, FY + .9, z - .5, z + .5), 'noir', gVT, { angle: 40 });
        E.mesh(boite(FX - .5, FX + .5, 7.2, FY - .9, z - .4, z + .4), 'gris', gVT, { angle: 40 });
      });
      E.mesh(boite(FX - 4, FX + 4, 7.2, FY - 6.5, -FZ, FZ), 'gris', gVT, { angle: 40 });   // socle de la volute
    })();
    var gRS = piece('raccordSouple');
    (function () {
      for (var i = 0; i < 4; i++) {
        var x = 20.5 + i * .28;
        E.mesh(boite(x, x + .28, FY + 6 - (i % 2) * .12, FY + 9.2 + (i % 2) * .12, -FZ - (i % 2) * .12, FZ + (i % 2) * .12), 'noirMat', gRS, { angle: 50 });
      }
    })();
    var MXo = 17.6, MYo = 10;
    var gMO = piece('moteur'), poulieM;
    (function () {
      E.mesh(cyl(2.3, 7, 'z', MXo, MYo, .2, 32), 'moteur', gMO, { angle: 35 });
      for (var a = 0; a < 12; a++) { var g = box(.12, .35, 6.2, 0, 2.4, .2); g.rotateZ(a / 12 * 2 * PI); g.translate(MXo, MYo, 0); E.mesh(g, 'moteur', gMO, SA); }   // ailettes de refroidissement
      E.mesh(cyl(2.4, .5, 'z', MXo, MYo, 3.9, 32), 'gris', gMO, SA); E.mesh(cyl(2.4, .5, 'z', MXo, MYo, -3.5, 32), 'gris', gMO, SA);
      E.mesh(boite(MXo - 2, MXo + 2, 7.2, MYo - 1.6, -2.6, 3), 'gris', gMO, { angle: 40 });                 // pattes / glissière de tension
      E.mesh(boite(MXo - 1, MXo + 1, MYo + 2.1, MYo + 3.3, -1, 1.4), 'moteur', gMO, { angle: 40 });       // boîte de raccordement
      E.mesh(cyl(.22, 4, 'z', MXo, MYo, 5.4, 10), 'tige', gMO, SA);
      // plaque signalétique avec le logo Métier+
      var tex = toile(512, 300, function (g, w, h) {
        g.fillStyle = '#eef0f1'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7b8288'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
        g.fillStyle = '#1d232b'; g.font = '700 30px "DM Sans", sans-serif'; g.fillText('MOTEUR DU VENTILATEUR', 26, 128);
        g.font = '500 25px "DM Sans", sans-serif'; g.fillStyle = '#39414b';
        g.fillText('600 V   3 ph   60 Hz', 26, 172); g.fillText('7,5 HP   1 760 tr/min', 26, 208); g.fillText('Service continu   Classe F', 26, 244);
        g.fillStyle = '#EB6A22'; g.fillRect(26, 266, 140, 8);
      });
      var img = new Image(); img.onload = function () { var c = tex.image, g = c.getContext('2d'); g.drawImage(img, 26, 24, 300, 300 * 114 / 480); tex.needsUpdate = true; };
      img.src = 'img/logo-metier-clair.png';
      var pg = new T.PlaneGeometry(3.1, 3.1 * 300 / 512); pg.rotateX(-PI / 4); pg.translate(MXo, MYo + 1.75, 2.55);
      gMO.add(new T.Mesh(pg, new T.MeshStandardMaterial({ map: tex, roughness: .4, metalness: .2, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    })();
    var gCR = piece('courroies'), poulieV;
    (function () {
      var ZC = 7.3;
      poulieV = new T.Group(); poulieV.position.set(FX, FY, ZC); gCR.add(poulieV);
      poulieM = new T.Group(); poulieM.position.set(MXo, MYo, ZC); gCR.add(poulieM);
      [[poulieV, 2.5], [poulieM, 1.2]].forEach(function (pr) {
        E.mesh(cyl(pr[1], 1.3, 'z', 0, 0, 0, 32), 'fonte', pr[0], { angle: 30 });
        E.mesh(cyl(pr[1] * .45, 1.4, 'z', 0, 0, 0, 16), 'gris', pr[0], SA);
        E.mesh(boite(-.15, .15, pr[1] * .45, pr[1] * .95, -.75, .75), 'rouge', pr[0], SA);   // repère de rotation
      });
      var c1 = V(FX, FY), c2 = V(MXo, MYo), r1 = 2.55, r2 = 1.25, d = c2.clone().sub(c1), L = d.length(), al = Math.atan2(d.y, d.x), be = Math.acos((r1 - r2) / L);
      [-.32, .32].forEach(function (dz) {
        var pts = [], k, a;
        for (k = 0; k <= 30; k++) { a = al + be + k / 30 * (2 * PI - 2 * be); pts.push(V(c1.x + r1 * Math.cos(a), c1.y + r1 * Math.sin(a), ZC + dz)); }
        for (k = 0; k <= 16; k++) { a = al - be + k / 16 * 2 * be; pts.push(V(c2.x + r2 * Math.cos(a), c2.y + r2 * Math.sin(a), ZC + dz)); }
        E.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 160, .17, 6, true), 'noirMat', gCR, SA);
      });
    })();
    var gBA = piece('baseAV');
    (function () {
      var o = { angle: 40 };
      [-FZ - .6, FZ + .6].forEach(function (z) { E.mesh(boite(6, 21, 6.4, 7.2, z - .5, z + .5), 'jaune', gBA, o); });
      [7, 20].forEach(function (x) { E.mesh(boite(x - .5, x + .5, 6.4, 7.2, -FZ, FZ), 'jaune', gBA, o); });
      [[7, -FZ - .6], [7, FZ + .6], [20, -FZ - .6], [20, FZ + .6]].forEach(function (p) {
        var pts = []; for (var i = 0; i <= 120; i++) { var a = i / 120 * 5 * 2 * PI; pts.push(V(p[0] + .55 * Math.cos(a), Y0 + .9 + i / 120 * 1.1, p[1] + .55 * Math.sin(a))); }
        E.mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 200, .1, 6, false), 'ressort', gBA, SA);
        E.mesh(boite(p[0] - .8, p[0] + .8, Y0 + .5, Y0 + .9, p[1] - .8, p[1] + .8), 'gris', gBA, SA);
      });
    })();
    [gVT, gRS, gMO, gCR, gBA].forEach(function (g) { mobile(g, [[.42, .9, 0, 0, 22]]); });

    /* ================= Sortie : humidificateur et sonde ================= */
    var gHU = piece('humidificateur');
    (function () {
      var x = 25.5, y = 21;
      E.mesh(cyl(.45, 18, 'z', x, y, -.5, 14), 'inox', gHU, SA);
      for (var z = -8.5; z <= 7.5; z += 1.6) E.mesh(cyl(.09, .5, 'y', x, y + .6, z, 6), 'inox', gHU, SA);   // buses
      E.mesh(cyl(.6, 4, 'y', x, y - 2, 8.8, 14), 'inox', gHU, SA);                                         // collecteur
      E.mesh(tubeG(trajet([[x, y - 4, 8.8], [x, y - 4, 13.5], [x, 0, 13.5]], 1), .35, 10), 'inox', gHU, SA);   // arrivée de vapeur
    })();
    mobile(gHU, [[.5, .9, 0, 0, 16]]);
    var gSO = piece('sonde');
    E.mesh(cyl(.12, 7, 'y', 34, AL.y1 - 3.5, 2, 8), 'inox', gSO, SA);
    E.mesh(boite(33.2, 34.8, AL.y1, AL.y1 + 1.4, 1.3, 2.7), 'blanc', gSO, { angle: 40 });
    E.mesh(cyl(.2, 1.4, 'z', 34, AL.y1 + .7, 3.4, 8), 'gris', gSO, SA);

    /* ---------- Bilan ---------- */
    E.root.updateMatrixWorld(true);
    var b = new T.Box3();
    mobiles.forEach(function (g) { b.setFromObject(g); g.userData.centre0 = g.parent.worldToLocal(b.getCenter(V(0, 0, 0))); });
    E.pieces.forEach(function (g) { b.setFromObject(g); g.userData.c0 = b.getCenter(V(0, 0, 0)); g.userData.p0 = g.getWorldPosition(V(0, 0, 0)); });
    return {
      mobiles: mobiles, amovibles: amovibles, tubulure: tub, circuit: Cc,
      lamesAE: lamesAE, lamesRet: lamesRet, lamesEvac: lamesEvac, roue: roue, poulieV: poulieV, poulieM: poulieM,
      aiguille: aiguille, porte: porte, silhouette: silhouette, eauBac: eauBac, eauSiphon: eauSiphon,
      repere: { S: S, XA: XA, XB: XB, Y0: Y0, Y1: Y1, Z0: Z0, Z1: Z1, SECT: SECT, AE: AE, RET: RET, GR: GR, AL: AL, XG: XG, MUR: MUR, FX: FX, FY: FY, FZ: FZ,
        rapport: 2.55 / 1.25, serpRefr: [-2, 2.6], serpChauf: [-7, -5] }
    };
  }

  C3.pieces = Object.freeze({ construire: construire, FICHES: FICHES });
})(Ventilation3D);
