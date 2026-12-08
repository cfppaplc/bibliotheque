/* s05 — Chute excessive du bras = siphon en S (livre C8).
   Contexte : VIEIL ÉVIER DE CUISINE (évier double en inox sur vieille armoire, plancher de céramique et mur carrelé).
   Non conforme (« Siphon en S ») : vieille installation sans évent ; après la couronne du siphon, le tuyau plonge dans
   le plancher jusqu'au sous-sol (chute ≈ 670 mm, plus que le diamètre intérieur du bras, 41 mm : 2.5.6.3 1)b)).
   La descente pleine d'eau agit comme la longue branche d'un siphon : effet de siphon complet.
   Conforme (« Siphon en P ») : bras à 2 % jusqu'à un té sanitaire ventilé ; la descente vient APRÈS l'évent.
   Physique : Plomb3D.physics.createModel ; la chute verticale avant l'arrivée d'air est passée en dropMm [E]. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics, U = Plomb3D.U_MM;
  var SLOPE = .0208, Y_H = -5, COL_X = 15, XT = 8.7, Y_EV = 23, CUVE_L = 7, YE = 10.26;
  var DI = PH.diMm('1-1/2');                                     // 41 mm
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };

  /* Géométrie calculée sans 3D (dimensions ABS réelles) : déversoir du S, embouchure du té de la colonne */
  function geo() {
    var A = Plomb3D.ABS, ri = A['1-1/2'].di / 4, R3 = A['3'].de / 4, ri3 = A['3'].di / 4, Ru = .875;
    var dip = YE - 2.6 - Ru + ri, weir = dip + 50 / U, xS = 4 * Ru;
    var xm = COL_X + Math.min(-(R3 + .15), -(ri3 - ri) - .9 - .06);
    return { weir: weir, xS: xS, xm: xm, hY: function (x0) { return function (x) { return Y_H - SLOPE * (x - x0); }; } };
  }

  /* ---------- Montage en DONNÉES (JSON pur) ---------- */
  function donnees(F, nc) {
    var G = geo(), x0 = nc ? G.xS : XT, hY = G.hY(x0), sg = F.siphonPGeom({ entree: [0, YE], dn: '1-1/2' });
    var armY = function (x) { return sg.yo - SLOPE * (x - sg.sortie.x); };
    var p = [
      { type: 'decorSalleBain', x0: -17, x1: 11, y: 0, hauteur: 23, profondeur: 9, nom: 'Vieille cuisine : plancher de céramique et mur carrelé' },
      { type: 'decorCuisine', x: -3.95, y: 0, largeur: 23.6, nom: "Vieille armoire de cuisine sous l'évier" },
      { id: 'ev', type: 'evierCuisine', x: 0, y: 0, siphon: false, nom: 'Vieil évier de cuisine double en inox' },
      { id: 'sanC', type: 'teSanitaire', centre: [COL_X, r4(hY(G.xm))], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', sweep: .9 },
      { type: 'tuyau', de: 'sanC.haut', a: [COL_X, 24], dn: '3', role: 'colonne de chute (vers le toit)', bout: true },
      { type: 'tuyau', de: 'sanC.bas', a: [COL_X, -13], dn: '3', role: 'colonne de chute (vers le collecteur)', bout: true },
      { id: 'cB', type: 'coude', centre: [x0, Y_H], de: [0, -1], vers: [1, -SLOPE], dn: '1-1/2', rayon: 'grand' },
      { type: 'tuyau', de: 'cB.p2', a: 'sanC.branche', dn: '1-1/2', nom: nc ? 'Tuyau ABS 1-1/2" — bras de siphon (sans évent, au plafond du sous-sol)' : 'Tuyau ABS 1-1/2" — branchement (au plafond du sous-sol)' },
      { type: 'feuillard', en: { depuis: 'cB.p2', dir: [1, -SLOPE], jusquaX: 12.2 }, dn: '1-1/2', yAppui: -1.35 }
    ];
    if (nc) p.push(
      { id: 'siphon', type: 'siphonS', entree: [0, YE], dn: '1-1/2', gardeMm: 50, chute: 2, nom: 'Siphon en S ABS 1-1/2" (interdit : chute > diamètre intérieur)' },
      { type: 'tuyau', de: 'siphon.sortie', a: 'cB.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — descente verticale du siphon en S (dans le plancher)' });
    else p.push(
      { id: 'siphon', type: 'siphonP', entree: [0, YE], dn: '1-1/2', gardeMm: 50 },
      { id: 'teS', type: 'teSanitaire', centre: [XT, r4(armY(XT - .96))], axe: [0, 1], cote: [-1, 0], dn: '1-1/2', dnb: '1-1/2', sweep: .9 },
      { type: 'tuyau', de: 'siphon.sortie', a: 'teS.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — bras de siphon (pente 2 %)' },
      { type: 'tuyau', de: 'teS.haut', a: [XT, Y_EV], dn: '1-1/2', role: 'évent (vers la ventilation du toit)', bout: true },
      { type: 'tuyau', de: 'teS.bas', a: 'cB.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — descente APRÈS l\'évent (dans le plancher)' });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  function eauCuve(R, THREE, cx, y0, w, d, hMax) {
    var g = R.groupe(), m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b8cff), transparent: true, opacity: .72, roughness: .1 })));
    g.add(m); var s = R.secMesh(R.shapeGeo([[cx - w / 2, 0], [cx + w / 2, 0], [cx + w / 2, 1], [cx - w / 2, 1]]), R.sec.W, null, g);
    return { maj: function (f) { var h = Math.max(.001, f * hMax); g.visible = f > .01; m.scale.y = h; m.position.set(cx, y0 + h / 2, 0); s.scale.y = h; s.position.y = y0; } };
  }

  function montage(ctx, nc) {
    var R = ctx.R, F = ctx.F, W = ctx.water, G = geo(), ref = F.reseau(donnees(F, nc)).parId;
    var ev = ref.ev, sip = ref.siphon, sanC = ref.sanC, cB = ref.cB, teS = ref.teS;
    var P15 = F.spec('1-1/2'), P3 = F.spec('3'), PT = F.spec('tub1-1/2'), mouth = sanC.mouth, enPente = PH.ecoulementPente;
    var seal = W.eauSiphon(sip, { aboutHaut: ev.fondY - .6, rTuyauAbout: PT.ri }), fl = W.flux(), gazP = W.particules(0x5fc22a, .6, 320);
    var cuve = eauCuve(R, ctx.THREE, 0, ev.fondY + .02, 6.8, 7.8, CUVE_L / 1000 / (.3556 * .4064) * 1000 / U);
    var nAbout = W.nappe([[0, ev.fondY - .1], [0, YE + .1]], PT.ri, { vitesse: 6 });
    var iLow = 0; sip.pts.forEach(function (p, i) { if (p.x < 1.76 && p.y < sip.pts[iLow].y) iLow = i; });
    var iTop = iLow; if (nc) for (var i = iLow; i < sip.pts.length; i++) if (sip.pts[i].y > sip.pts[iTop].y) iTop = i;
    var uPts = nc ? sip.pts.slice(0, iTop + 1) : sip.pts, crown = nc ? sip.pts.slice(iTop) : [];
    var yPassage = seal.niveauFlaque !== undefined ? (seal.niveauFlaque + sip.dipY) / 2 + .02 : sip.dipY;
    var trapPassage = uPts.map(function (p) { return [p.x, Math.max(p.y, yPassage)]; });
    var horiz = [cB.p1].concat(cB.pts, [cB.p2, [mouth.x, mouth.y]]);
    var ARM0 = nc ? sip.sortie.x + .4 : sip.sortie.x, yo = sip.sortie.y, armY = function (x) { return yo - SLOPE * (x - sip.sortie.x); };
    var brasPts = nc ? crown.concat(horiz) : [[sip.sortie.x, yo], [teS.mouth.x, teS.mouth.y]];
    var nBras = W.nappe(brasPts, P15.ri, { vitesse: nc ? 4 : 2.5, pas: .15 });
    var nDesc = nc ? null : W.nappe(teS.cl.concat([[XT, teS.bas.y - .3]], horiz), P15.ri, { vitesse: 6, pas: .2 });
    var nCol = W.nappe(sanC.cl.concat([[COL_X, sanC.bas.y - .3], [COL_X, -13]]), sanC.cl.map(function () { return P15.ri; }).concat([P3.ri, P3.ri]), { vitesse: 9, pas: .25 });
    var room = [[0, YE + 2.5], [0, ev.fondY + .6], [-.8, ev.fondY + 5]];
    var pGas = nc ? W.chemin([[COL_X, -13], [COL_X, sanC.bas.y - .3]].concat(sanC.cl.slice().reverse(), horiz.slice().reverse(), [sip.sortie], crown.slice().reverse(), trapPassage.slice().reverse(), room)) : null;
    var pBub = W.chemin([[0, YE + 2], [0, YE]].concat(trapPassage, nc ? crown.concat([[sip.sortie.x, sip.sortie.y - 2]]) : [[ARM0 + 1.6, armY(ARM0 + 1.6)]]));
    var pAir = nc ? null : W.chemin([[XT, Y_EV], [XT, teS.mouth.y + .4], [teS.mouth.x - .2, teS.mouth.y], [teS.mouth.x - 1.2, armY(teS.mouth.x - 1.2)]]);
    var etat = { air: false, gaz: false };
    R.etiquette("Passage ouvert : les odeurs d'égout entrent dans la pièce", [-2.6, sip.dipY - .6], { classe: 'val r mal', tag: 'passage', visible: function () { return etat.gaz; } });
    R.etiquette("Le siphon se vide : l'air de la pièce passe à travers", [-2.4, sip.dipY], { classe: 'val r mal', tag: 'rupture', visible: function () { return etat.rupt; } });
    if (!nc) R.etiquette("Entrée d'air par l'évent", [XT + 2.4, 17], { classe: 'val', tag: 'air', visible: function () { return etat.air; } });
    function animer(m, dt) {
      var E = W.emettre, coule = m.qIn > .004;
      cuve.maj(m.basinL / CUVE_L);
      nAbout.couler(coule, dt); nAbout.maj(function (s) { return nAbout.dans(s) ? Math.min(1, .25 + m.qIn) : 0; }, dt);
      var fr = coule ? enPente({ dn: '1-1/2', pente: 1 / 50, debitLs: m.qIn }).remplissage : 0, len = m.phi;
      var a0 = m.releasing ? 1 - len : 0, a1 = a0 + len;
      nBras.couler(coule || m.phi > .02, dt);
      nBras.maj(function (s) { if (nc && m.phi > .02 && s >= a0 && s <= a1) return 1; if (!nc && m.phi > .02 && s <= m.phi) return 1; return nBras.dans(s) ? Math.max(.06, fr) : 0; }, dt);
      var amont = nBras.fenetre().b > .98;
      if (nDesc) { nDesc.couler(coule && amont, dt); nDesc.maj(function (s) { return nDesc.dans(s) ? Math.max(.08, fr) : 0; }, dt); amont = nDesc.fenetre().b > .98; }
      nCol.couler(coule && amont, dt); nCol.maj(function (s) { return nCol.dans(s) ? .3 + .4 * Math.min(1, m.qIn) : 0; }, dt);
      etat.air = !nc && m.phi > .02; if (etat.air) E(fl.airV, 'v', 20, dt, pAir, 6, .25);
      etat.rupt = m.airFlow > 0 || (m.stats.rupture && m.busy() && m.seal() < 5);
      if (m.airFlow > 0) E(fl.bulle, 'b', Math.min(45, 8 + m.airFlow * .15), dt, pBub, 3, .12);
      var ouvert = nc && m.gasOpen(); etat.gaz = ouvert;
      if (ouvert) { if (!etat.gazRempli) { W.remplir(gazP, pGas, 140, 2.2, .14); etat.gazRempli = true; } E(gazP, 'g', 14, dt, pGas, 2.2, .14); }
      else if (etat.gazRempli) { gazP.vider(); etat.gazRempli = false; }
      seal.maj(m.hIn, m.hOut);
    }
    R.etiquette('Vieil évier de cuisine', [-12, 20.6]); R.etiquette('Colonne de chute', [COL_X + 3.4, 8]);
    R.etiquette('Plafond du sous-sol', [-9, -2.6]);
    if (!nc) R.etiquette('Évent', [XT + 1.6, 21.5]);
    R.diametre('1-1/2"', [9, Y_H + .9]); R.diametre('3"', [COL_X + 1.2, 2]);
    R.vues({
      cuisine: { label: 'Évier et siphon (de face)', boite: [-8, -6.5, 16.5, 20], face: true, profondeur: 1 },
      siphon: { label: 'Gros plan siphon', boite: [-3.2, nc ? 4.2 : 6.6, 6, 14.4] },
      coupe: { label: 'Siphon en coupe (de face)', boite: nc ? [-2.6, 3.8, 6.2, 13.4] : [-3.2, 6.4, 5.6, 13.8], face: true, profondeur: 0, marge: .2 },
      descente: { label: nc ? 'Siphon et descente' : 'Bras, évent et descente', boite: [-3, -7, 12, 13.5] },
      gaz: { label: 'Gaz : sous-sol → cuisine', boite: [-4, -8, 16.5, 19] } });
    R.ombres(4, 6, 28);
    return { animer: animer, siphon: sip, ARM0: ARM0, armY: nc ? function () { return yo - 1.2; } : armY, xS: G.xS, crown: crown[0], mouth: mouth,
      traceBras: function () { return nc ? [[crown[0].x, crown[0].y + .45]].concat(crown.slice(1), horiz) : [[sip.sortie.x - .45, yo], [teS.mouth.x, teS.mouth.y]]; } };
  }

  Plomb3D.register({
    id: 's05', livre: 'C8',
    titre: 'Bras qui descend trop : siphon en S',
    article: {
      court: 'Le bras ne descend pas plus que son diamètre intérieur (pas de siphon en S)',
      no: '2.5.6.3 1)b)',
      texte: "En tout, le bras de siphon ne doit pas descendre plus que son diamètre intérieur. Résultat : le siphon en S est interdit en pratique (note A-2.2.3.1 4))."
    },
    montages: { conforme: 'Siphon en P', nonConforme: 'Siphon en S' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, nc = ctx.montage === 'nonConforme', G = geo();
      // chute du bras : du déversoir jusqu'à l'arrivée d'air (S : la colonne ; P : le té de l'évent à ≈ 0,3 m, pente 2 %)
      var chute = nc ? Math.round(((G.weir - Y_H) + SLOPE * (G.xm - G.xS)) * U / 10) * 10 : 6;
      st.chute = chute;
      st.LM = nc ? Math.round(((G.weir - Y_H) + (G.xm - G.xS)) * U / 100) / 10 : .3;
      st.model = PH.createModel({ event: nc ? { L_M: st.LM, dropMm: chute, kInd: 1, kBack: 1 } : 'pres', gardeMm: 50, diSiphonMm: DI, diBrasMm: DI, vasqueL: CUVE_L });
      st.model.vasquePleine();
      st.verdict = PH.verifierBras({ dn: '1-1/2', chuteMm: chute }).filter(function (v) { return v.article === '2.5.6.3 1)b)'; })[0];
      if (!ctx.R) { st.M = { stub: true, animer: function () {} }; st.val = MG.etiquettesSiphon(ctx, st.M); return; }
      var R = ctx.R;
      st.M = montage(ctx, nc);
      st.val = MG.etiquettesSiphon(ctx, st.M);
      R.articleScene('2.5.6.3 1)b)', [-12, 12.5]);
      if (nc) {
        R.croix([st.M.xS + .1, 5.6], 1.6, 'Siphon en S : interdit');
        R.surligner(st.M.traceBras(), 'mal', { tag: 'chute' });
        var xc = st.M.xS + 1.4;
        R.cote([xc, st.M.crown.y + .45], [xc, Y_H], 'Le bras descend d\'environ ' + chute + ' mm (max. ' + Math.round(DI) + ' mm)', { decalage: -.01, pos: [xc + 4.2, 1.2], classe: 'val mal', tag: 'chute' });
      } else R.surligner(st.M.traceBras(), 'ok', { texte: 'Bras de siphon : descend d\'environ ' + chute + ' mm (max. ' + Math.round(DI) + ' mm)', posTexte: [11.5, 13.4] });
    },
    step: function (dt, ctx) {
      var m = ctx.state.model; m.advance(dt);
      ctx.state.M.animer(m, dt); ctx.state.val.maj(m);
    },
    etapes: function (ctx) {
      var st = ctx.state, m = st.model, nc = ctx.montage === 'nonConforme';
      var g = function () { return Math.round(m.restSeal()); }, dep = function () { return Math.round(Math.max(0, -m.stats.pMinDisp) / 10) * 10; };
      var ZS = nc ? [-1.4, 5.4, 4.6, 11.4] : [-1.4, 6.6, 3.6, 13.2];
      var vidange = { camera: 'descente', duree: 11, ralenti: .35, debut: function () { m.start('sink'); } };
      var bilan = { camera: 'coupe', duree: 11, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy() && st.tFin > 8; },
        debut: function () { st.tFin = -1; }, legende: "La cuve finit de se vider. Un peu d'eau retombe dans le siphon.",
        step: function (dt, c) {
          if (st.tFin < 0 && !m.busy()) { st.tFin = 0; c.ui.legende('Fin de la vidange : il reste ' + g() + " mm d'eau dans le siphon."); }
          else if (st.tFin >= 0) { st.tFin += dt; if (st.tFin > 4 && st.tFin - dt <= 4) c.ui.legende(MG.phraseGarde(g()) + '.'); }
        } };
      if (nc) return [
        { camera: 'cuisine', duree: 10, etiquettes: ['article', 'croix'],
          legende: "Vieil évier avec un siphon en S : juste après le haut de la courbe, le tuyau plonge dans le plancher. Interdit en pratique (2.5.6.3 1)b))." },
        { camera: 'descente', duree: 9, etiquettes: ['chute'],
          legende: "Avant l'arrivée d'air, le bras descend d'environ " + st.chute + ' mm : bien plus que son diamètre intérieur (' + Math.round(DI) + ' mm en ABS 1-1/2).' },
        { camera: 'siphon', duree: 7, etiquettes: ['garde'], legende: "La cuve de droite contient environ 7 L d'eau. Le siphon garde 50 mm d'eau. Cette eau bloque les odeurs d'égout." },
        Object.assign(vidange, { etiquettes: ['pression'],
          legende: "On enlève le bouchon. L'eau remplit le tuyau qui plonge. En tombant, cette eau tire sur le siphon, comme quand on siphonne avec un boyau." }),
        { camera: 'coupe', duree: 10, ralenti: .5, etiquettes: ['rupture'], proteger: ZS, attendre: function () { return !m.busy() || m.seal() < 1; },
          legende: "Effet de siphon : tant que le tuyau qui plonge est plein, il aspire l'eau du siphon.",
          step: function (dt, c) { if (m.stats.rupture) c.ui.legende('Gloup! Le tuyau aspire bien plus fort que la garde ne peut tenir (environ ' + dep() + " mm d'eau). L'air traverse le siphon et l'eau part dans le tuyau."); } },
        bilan,
        { camera: 'coupe', duree: 8, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy(); },
          debut: function () { var r = m.restSeal(); if (r > .3) m.start('evap', Math.ceil(r / 3.2)); },
          legende: "Quelques jours sans servir : l'eau qui reste s'évapore (environ 3 mm par semaine, estimation)." },
        { camera: 'gaz', duree: 12, etiquettes: ['passage'],
          legende: "Passage ouvert : les odeurs d'égout (en vert) remontent le tuyau, traversent le siphon et entrent dans la cuisine." }
      ];
      return [
        { camera: 'cuisine', duree: 10, etiquettes: ['article', 'surlignage'],
          legende: 'Siphon en P : le bras part avec une pente de 2 % jusqu\'au té de l\'évent (il descend d\'environ ' + st.chute + ' mm). Le tuyau qui plonge vient après l\'évent : ' + (st.verdict.ok ? 'conforme.' : 'NON conforme.') },
        { camera: 'siphon', duree: 6, etiquettes: ['garde'], legende: "Même cuve (environ 7 L). Le siphon garde 50 mm d'eau." },
        Object.assign(vidange, { etiquettes: ['air'], legende: "On enlève le bouchon. L'eau tombe après le té. L'air entre par l'évent juste au-dessus : rien ne tire sur le siphon." }),
        { camera: 'coupe', duree: 10, ralenti: .5, etiquettes: ['garde'], proteger: ZS,
          legende: "Rien ne plonge avant l'arrivée d'air, donc pas d'effet de siphon. Le tuyau n'aspire presque pas." },
        bilan
      ];
    }
  });
})();
