/* s01 — Garde d'eau minimale et évaporation (livre C7).
   Contexte : AVALOIR DE SOL 3" dans un sous-sol peu utilisé (decorSousSol : dalle de béton sur pierre concassée,
   mur de fondation). Siphon ABS 3" sous la dalle, drain 3" vers le collecteur principal.
   Non conforme (« Sous-sol inutilisé ») : personne n'y verse d'eau ; l'eau du siphon s'évapore semaine après semaine,
   descend sous 38 mm (profondeur de garde exigée, 2.2.3.1 1)a)), puis le siphon s'assèche : les gaz d'égout entrent.
   Conforme (« Amorceur de siphon ») : un amorceur raccordé à l'eau froide envoie un peu d'eau au siphon (tube de
   cuivre 1/2" sous la dalle) ; la garde reste ≥ 38 mm. Bonne pratique : exigence du code à confirmer.
   Évaporation ≈ 3,2 mm/semaine : valeur de source secondaire, présentée comme estimation.
   Physique : Plomb3D.physics.createModel (siphon 3", DI 78 mm) ; 1 s de simulation = 1 semaine. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics, CODE = Plomb3D.code, U = Plomb3D.U_MM;
  var GARDE = 50, SLOPE = .0208, X_FIN = 11, X_AM = 9;           // garde du siphon 3" (mm) ; fin du drain ; amorceur (u)
  var TAUX = PH.K.EVAP_MM_WEEK;                                     // ≈ 3,2 mm/semaine [estimation]
  var EV = PH.evaporation(GARDE, 0);                                // semainesAvant38 ≈ 3,75 ; semainesAvantSec ≈ 15,6
  var fmt = function (v, d) { return v.toLocaleString('fr-CA', { maximumFractionDigits: d === undefined ? 1 : d }); };
  var CU = { R: .156, ri: .135, n: '1/2"', sock: .1, rh: .19 };     // tube de cuivre 1/2" type M (5/8" ext.)

  /* ---------- Montage en DONNÉES (JSON pur) ---------- */
  function donnees(amorceur) {
    var p = [
      { type: 'decorSousSol', x0: -10, x1: 13, y: 0, hauteur: 18, trous: amorceur ? [{ x: 0, r: 2.45 }, { x: X_AM, r: .22 }] : [{ x: 0, r: 2.45 }], nom: 'Sous-sol peu utilisé : dalle de béton 4 po sur pierre concassée, mur de fondation' },
      { id: 'av', type: 'avaloirSol', x: 0, y: 0 },
      { type: 'tuyau', de: 'av.sortie', a: { depuis: 'av.sortie', dir: [1, -SLOPE], jusquaX: X_FIN }, dn: '3', role: 'drain sous la dalle (vers le collecteur principal)', bout: true }
    ];
    if (amorceur) p.push(
      { type: 'tuyau', de: [3, 12], a: [13, 12], dn: CU, mat: 'cuivre', nom: "Tuyau de cuivre 1/2\" — eau froide (alimentation de l'amorceur)" },
      { type: 'tuyauCourbe', points: [[X_AM, 11.2], [X_AM, -2.75], [X_AM - .12, -3.25], [X_AM - .6, -3.38], [2, -3.38], [1.3, -3.38], [.82, -3.38]], dn: CU, mat: 'cuivre',
        nom: 'Tube de cuivre 1/2" de l\'amorceur (sous la dalle) jusqu\'à l\'entrée du siphon' });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  function montage(ctx, amorceur) {
    var R = ctx.R, F = ctx.F, W = ctx.water, THREE = ctx.THREE, ref = F.reseau(donnees(amorceur)).parId, av = ref.av, sip = av.siphon;
    var P3 = F.spec('3'), sewY = function (x) { return sip.sortie.y - SLOPE * (x - sip.sortie.x); };
    var seal = W.eauSiphon(sip), gazP = W.particules(0x5fc22a, .6, 320), fl = W.flux();
    var yPassage = seal.niveauFlaque !== undefined ? (seal.niveauFlaque + sip.dipY) / 2 + .02 : sip.dipY;
    var trapPassage = sip.pts.map(function (p) { return [p.x, Math.max(p.y, yPassage)]; });
    var pGas = W.chemin([[X_FIN, sewY(X_FIN)], [sip.sortie.x, sip.sortie.y]].concat(trapPassage.slice().reverse(), [[0, -1.2], [0, .4], [-.6, 3.5], [-2.4, 7.5]]));
    var etat = { gaz: false };
    R.etiquette("Passage ouvert : les odeurs d'égout entrent dans le sous-sol", [-2.2, sip.dipY - .9], { classe: 'val r mal', tag: 'passage', visible: function () { return etat.gaz; } });
    var nFil = null, nCorps = null;
    if (amorceur) {
      // amorceur de siphon (soupape) sur l'eau froide
      var gA = R.part('Amorceur de siphon (soupape à pression) sur l\'eau froide'), laiton = R.cm(new THREE.MeshStandardMaterial({ color: R.C(0xc9a24c), metalness: .8, roughness: .3 }));
      var corps = new THREE.Mesh(new THREE.CylinderGeometry(.42, .42, 1.5, 24), laiton); corps.position.set(X_AM, 11.6, 0); corps.castShadow = true; gA.add(corps);
      var cap = new THREE.Mesh(new THREE.CylinderGeometry(.28, .32, .35, 20), laiton); cap.position.set(X_AM, 12.55, 0); gA.add(cap);
      R.secMesh(R.shapeGeo([[X_AM - .42, 10.85], [X_AM + .42, 10.85], [X_AM + .42, 12.35], [X_AM - .42, 12.35]]), R.sec.G, null, gA);
      R.etiquette('Amorceur de siphon', [X_AM + 1, 14], { classe: 'val', tag: 'amorceur' });
      R.etiquette('Eau froide', [5, 13.2]);
      nFil = W.nappe([[X_AM, 11.1], [X_AM, -2.75], [X_AM - .12, -3.25], [X_AM - .6, -3.38], [2, -3.38], [1.3, -3.38], [.86, -3.38]], CU.ri, { vitesse: 12, pas: .15 });   // ≈ 0,6 m/s dans le petit tube
      nCorps = W.nappe([[.82, -3.38], [.4, -3.6], [.15, -4.0], [.15, -4.9]], .25, { vitesse: 2.5, pas: .08 });
    }
    /* 9 déc. : la soupape de l'amorceur s'ouvre (soupape = vrai) et l'eau DESCEND d'abord le tube ; le siphon ne commence à
       se remplir que lorsqu'elle y arrive (arrive() devient vrai). Avant, le niveau montait dès l'ouverture, 5 à 10 s avant
       l'eau, et le filet coulait encore pendant l'évaporation de l'étape suivante. */
    function animer(m, dt, soupape) {
      if (nFil) { nFil.couler(!!soupape, dt); nFil.maj(function (s) { return nFil.dans(s) ? 1 : 0; }, dt, { calme: true }); }
      if (nCorps) { nCorps.couler(false, dt); nCorps.maj(function (s) { return nCorps.dans(s) ? .5 : 0; }, dt); }   // alimentée par le tube (raccord automatique)
      var ouvert = m.gasOpen(); etat.gaz = ouvert;
      if (ouvert) { if (!etat.gazRempli) { W.remplir(gazP, pGas, 140, 2, .2); etat.gazRempli = true; } W.emettre(gazP, 'g', 14, dt, pGas, 2, .2); }
      else if (etat.gazRempli) { gazP.vider(); etat.gazRempli = false; }
      seal.maj(m.hIn, m.hOut);
    }
    R.etiquette('Avaloir de sol', [-4.2, 2.2]); R.etiquette('Dalle de béton 4 po', [-7.6, -1]); R.etiquette('Pierre concassée', [-7.6, -2.9]);
    R.etiquette('Mur de fondation', [15, 10]); R.etiquette('Vers le collecteur principal', [X_FIN - 1.5, sewY(X_FIN) - 1.6]);
    R.diametre('3"', [8.5, sewY(8.5) + 1.3]);
    R.vues({
      avaloir: { label: 'Avaloir et siphon', boite: [-5, -8.4, 8, 3] },
      coupe: { label: 'Siphon en coupe (de face)', boite: [-3.2, -8.3, 6.4, -2.4], face: true, profondeur: 0, marge: .18 },
      corps: { label: 'Avaloir, amorceur et siphon', boite: [-3.4, -8.4, 9.6, 2], face: true, profondeur: 1 },
      amorceur: { label: 'Amorceur de siphon', boite: [-6, -8.4, 14, 15] },
      piece: { label: 'Sous-sol', boite: [-6.5, -8.4, 11, 8] } });
    R.ombres(3, 0, 22);
    var y38 = sip.dipY + CODE.GARDE_MIN_MM / U;
    R.surligner([[-1.1, y38], [3.2 + 1.1, y38]], 'acc', { epaisseur: .05, tag: 'min38', texte: 'Minimum du code : 38 mm', posTexte: [7.6, y38 - .2] });
    return { animer: animer, siphon: sip, ARM0: sip.sortie.x, armY: sewY,
      arrive: function () { return !!nCorps && nCorps.livre(); }, enRoute: function () { return !!nFil && (nFil.fenetre().b > 0 || nCorps.fenetre().b > 0); } };
  }

  Plomb3D.register({
    id: 's01', livre: 'C7',
    titre: "Garde d'eau minimale et évaporation",
    article: {
      court: "Garde d'eau d'au moins 38 mm (1-1/2 po)",
      no: '2.2.3.1 1)a)',
      texte: "La garde d'eau, c'est l'eau qui reste au fond du siphon et qui bloque les odeurs. Elle doit avoir au moins 38 mm de haut (1-1/2 po). Le CNP 2020 ne fixe pas de maximum. (L'eau s'évapore d'environ 3 mm par semaine : c'est une estimation tirée d'une autre source, pas une exigence du code.)",
      aConfirmer: "L'obligation d'un amorceur de siphon (ex. avaloir de sol peu utilisé) n'a pas été relevée dans le code : article à confirmer. Ici, l'amorceur et l'usage régulier sont présentés comme de bonnes pratiques."
    },
    montages: { conforme: 'Amorceur', nonConforme: 'Sans usage' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state;
      st.model = PH.createModel({ event: 'pres', gardeMm: GARDE, diSiphonMm: PH.diMm('3') });
      st.sem = 0;
      if (!ctx.R) { st.M = { stub: true, animer: function () {} }; st.val = MG.etiquettesSiphon(ctx, st.M); return; }
      st.M = montage(ctx, ctx.montage === 'conforme');
      st.val = MG.etiquettesSiphon(ctx, st.M);
      ctx.R.articleScene('2.2.3.1 1)a)', [-6.5, 4.5]);
    },
    step: function (dt, ctx) {
      var st = ctx.state, m = st.model, e0 = m.evapLeft;
      m.advance(dt);
      st.sem += Math.max(0, e0 - m.evapLeft) / PH.K.EVAP_S_PER_WEEK;
      // amorceur (9 déc.) : soupape ouverte pendant FILL_S ; le modèle se remplit quand l'eau arrive au siphon
      if (st.soupape > 0) st.soupape = Math.max(0, st.soupape - dt);
      if (st.fill && !st.arrive && (st.M.stub || !st.M.arrive || st.M.arrive())) { st.arrive = true; m.start('fill'); }
      st.M.animer(m, dt, st.soupape > 0); st.val.maj(m);
    },
    etapes: function (ctx) {
      var st = ctx.state, m = st.model, g = function () { return Math.round(m.restSeal()); };
      var sem = function () { return Math.floor(st.sem + 1e-6); };
      var ZS = [-1.6, -8.2, 5, -3.2];   // zone du U : aucune étiquette ne la couvre
      if (ctx.montage === 'nonConforme') return [
        { camera: 'avaloir', duree: 10, etiquettes: ['article', 'min38'],
          legende: "Un avaloir de sol (drain au plancher) dans un sous-sol où on va peu. Son siphon 3 po garde " + GARDE + " mm d'eau. Le code exige au moins 38 mm (2.2.3.1 1)a))." },
        { camera: 'coupe', duree: 10, ralenti: .5, etiquettes: ['garde', 'min38'], proteger: ZS, debut: function () { m.start('evap', 4); },
          attendre: function () { return m.evapLeft <= 0; },
          legende: "Semaine 0. Personne ne verse d'eau dans le drain. L'eau du siphon s'évapore : environ 3 mm par semaine (estimation; plus vite l'hiver).",
          step: function (dt, c) {
            if (m.seal() < CODE.GARDE_MIN_MM) c.ui.legende('Semaine ' + sem() + ' : ' + g() + " mm d'eau. C'est moins que les 38 mm exigés dans un siphon (2.2.3.1 1)a)).");
            else if (sem() >= 1) c.ui.legende('Semaine ' + sem() + " sans servir : il reste " + g() + " mm d'eau (environ 3 mm de moins par semaine, estimation).");
          } },
        { camera: 'coupe', duree: 10, etiquettes: ['garde'], proteger: ZS, debut: function () { m.start('evap', 12); },
          attendre: function () { return m.evapLeft <= 0; },
          legende: 'Les semaines passent…',
          step: function (dt, c) { c.ui.legende('Semaine ' + sem() + ' sans servir : ' + (g() > 0 ? 'il reste ' + g() + " mm d'eau. Le niveau descend vers le fond du siphon." : 'le siphon est sec.')); } },
        { camera: 'coupe', duree: 10, ralenti: .5, etiquettes: ['passage'], proteger: ZS,
          legende: "Le siphon est sec : il ne reste qu'une petite flaque au fond. Passage ouvert (en orange) : l'air et les odeurs passent par-dessus." },
        { camera: 'piece', duree: 11, etiquettes: ['passage'],
          legende: "Les odeurs d'égout (en vert) remontent le drain, traversent le siphon sec et entrent dans le sous-sol par la grille." },
        { camera: 'avaloir', duree: 10, etiquettes: ['min38'],
          legende: 'Bilan (estimation à ' + fmt(TAUX) + ' mm/sem.) : sous 38 mm après environ ' + fmt(EV.semainesAvant38) + ' semaines, sec après environ ' + fmt(EV.semainesAvantSec, 0) + ' semaines. Voir « Amorceur ».' }
      ];
      var cycle = function () {
        return { camera: 'corps', duree: 12, ralenti: .5, etiquettes: ['garde', 'min38'], proteger: ZS,
          debut: function () { st.fill = false; st.arrive = false; st.soupape = 0; m.start('evap', 3); },
          attendre: function () { return st.fill && st.arrive && !m.busy() && !(st.M.enRoute && st.M.enRoute()); },
          legende: function () { return 'Semaine ' + sem() + " : l'eau s'évapore, environ 3 mm par semaine (estimation)…"; },
          step: function (dt, c) {
            if (!st.fill && m.evapLeft <= 0) { st.fill = true; st.avant = g(); st.soupape = PH.K.FILL_S; }
            if (!st.fill) c.ui.legende('Semaine ' + sem() + " : l'eau s'évapore, environ 3 mm par semaine (estimation). Il reste " + g() + ' mm.');
            if (st.fill) c.ui.legende('Semaine ' + sem() + ' : la garde était à ' + st.avant + " mm. L'amorceur envoie un peu d'eau : le siphon se remplit (" + g() + ' mm).');
          } };
      };
      return [
        { camera: 'amorceur', duree: 10, etiquettes: ['article', 'amorceur'],
          legende: "Même drain, avec un amorceur de siphon branché sur l'eau froide. Il envoie un peu d'eau au siphon par un petit tube de cuivre." },
        cycle(),
        cycle(),
        { camera: 'coupe', duree: 9, etiquettes: ['garde', 'min38'], proteger: ZS,
          legende: function () { return 'Semaine ' + sem() + '. ' + MG.phraseGarde(g()) + '.'; } },
        { camera: 'amorceur', duree: 10, etiquettes: ['amorceur'],
          legende: "Bonne pratique pour un drain qui sert peu : un amorceur, ou y verser de l'eau souvent. (Ce que le code exige : article à confirmer.)" }
      ];
    }
  });
})();
