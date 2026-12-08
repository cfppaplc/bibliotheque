/* s03 — Bras de siphon trop long : évent trop loin (livre C8).
   Contexte : ÉVIER DE CUISINE DOUBLE en inox sur armoire de base (decorCuisine), siphon ABS 1-1/2" sous la cuve droite,
   bras de siphon qui longe le mur jusqu'à la colonne de chute 3" de la cuisine.
   Non conforme : évent à 2,4 m (> 1,8 m en DN 1-1/2). Conforme : évent à 1,2 m.
   La vue 3D raccourcit les distances ; le surlignage affiche la longueur réelle.
   Physique : Plomb3D.physics.createModel (eventSelonBras) ; siphon 1-1/2" (DI 41 mm), cuve ≈ 7 L. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics, CODE = Plomb3D.code;
  var LONG = { conforme: 1.2, nonConforme: 2.4 };
  var SLOPE = .0208, COL_X = 19, VENT_Y = 22, CUVE_L = 7;
  var fmtM = function (L) { return L.toLocaleString('fr-CA', { minimumFractionDigits: 1, maximumFractionDigits: 2 }) + ' m'; };
  var xDe = function (L) { return 4.4 + (L - .3) / 2.1 * 11.9; };           // 0,3 m → 4,4 u ; 2,4 m → 16,3 u (vue raccourcie)
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };

  /* ---------- Montage en DONNÉES (JSON pur) : cuisine, évier double, bras, évent, colonne ---------- */
  function donnees(F, L) {
    var P3 = F.spec('3'), P15 = F.spec('1-1/2'), sg = F.siphonPGeom({ entree: [0, 10.26], dn: '1-1/2' });
    var x0 = sg.sortie.x, yo = sg.yo, armY = function (x) { return yo - SLOPE * (x - x0); };
    var arm1 = COL_X + Math.min(-(P3.R + .15), -(P3.ri - P15.ri) - .9 - .06), xv = xDe(L), trou = r4(P3.rh + .08);
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
      { type: 'dalle', y: 0, epaisseur: .3, x0: -17, x1: 25, trous: [{ x: COL_X, r: trou }] },
      { type: 'decorCuisine', x: -3.95, y: 0, largeur: 23.6 },
      { id: 'ev', type: 'evierCuisine', x: 0, y: 0 },
      { id: 'sanA', type: 'teSanitaire', centre: [COL_X, r4(armY(arm1))], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', sweep: .9 },
      { id: 'teV', type: 'teVentilation', centre: [r4(xv), r4(armY(xv))], axe: [1, -SLOPE], cote: [SLOPE, 1], dn: '1-1/2', dnb: '1-1/4' },
      { type: 'tuyau', de: 'ev.sortie', a: 'teV.bas', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — bras de siphon (pente 2 %)' },
      { type: 'tuyau', de: 'teV.haut', a: 'sanA.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — vidange (après l\'évent)' },
      { id: 'elV', type: 'coude', centre: { depuis: 'teV.branche', dir: [SLOPE, 1], jusquaY: VENT_Y }, de: [SLOPE, 1], vers: [1, 0], dn: '1-1/4', rayon: 'court' },
      { type: 'tuyau', de: 'teV.branche', a: 'elV.p1', dn: '1-1/4', nom: 'Tuyau ABS 1-1/4" — évent' },
      { id: 'tc', type: 'te', centre: [COL_X, VENT_Y], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/4', nom: 'Té ABS 3" x 3" x 1-1/4" CF (raccord de l\'évent)' },
      { type: 'tuyau', de: 'elV.p2', a: 'tc.branche', dn: '1-1/4', nom: 'Tuyau ABS 1-1/4" — évent' },
      { type: 'tuyau', de: 'sanA.haut', a: 'tc.bas', dn: '3', nom: 'Tuyau ABS 3" — colonne de chute' },
      { type: 'tuyau', de: 'tc.haut', a: [COL_X, 31], dn: '3', role: 'ventilation de colonne (vers le toit, aucun appareil au-dessus)', bout: true },
      { type: 'tuyau', de: 'sanA.bas', a: [COL_X, -6], dn: '3', role: 'colonne de chute (vers le sous-sol)', bout: true },
      { type: 'brideColonne', x: COL_X, y: 0, dn: '3' }
    ] };
  }

  /* Eau dans une cuve rectangulaire (boîte coupée + face bleue en coupe) */
  function eauCuve(R, THREE, cx, y0, w, d, hMax) {
    var g = R.groupe(), m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b8cff), transparent: true, opacity: .72, roughness: .1 })));
    g.add(m); var s = R.secMesh(R.shapeGeo([[cx - w / 2, 0], [cx + w / 2, 0], [cx + w / 2, 1], [cx - w / 2, 1]]), R.sec.W, null, g);
    return { maj: function (f) { var h = Math.max(.001, f * hMax); g.visible = f > .01; m.scale.y = h; m.position.set(cx, y0 + h / 2, 0); s.scale.y = h; s.position.y = y0; } };
  }

  function montage(ctx, L) {
    var R = ctx.R, F = ctx.F, W = ctx.water, K = PH.K, ref = F.reseau(donnees(F, L)).parId;
    var ev = ref.ev, sip = ev.siphon, sanA = ref.sanA, teV = ref.teV, elV = ref.elV, tc = ref.tc;
    var ARM0 = sip.sortie.x, yo = sip.sortie.y, armY = function (x) { return yo - SLOPE * (x - ARM0); }, xv = xDe(L);
    var P15 = F.spec('1-1/2'), P3 = F.spec('3'), PT = F.spec('tub1-1/2'), x1 = sanA.mouth.x;
    var seal = W.eauSiphon(sip, { aboutHaut: ev.fondY - .6, rTuyauAbout: PT.ri }), fl = W.flux(), enPente = PH.ecoulementPente;
    var cuve = eauCuve(R, ctx.THREE, 0, ev.fondY + .02, 6.8, 7.8, CUVE_L / 1000 / (.3556 * .4064) * 1000 / Plomb3D.U_MM);
    var nAbout = W.nappe([[0, ev.fondY - .1], [0, sip.entreeHaut.y + .1]], PT.ri, { vitesse: 6 });
    var nBras = W.nappe([[ARM0, yo], [x1, armY(x1)]], P15.ri, { vitesse: 2.5 });
    var nChute = W.nappe(sanA.cl.concat([[COL_X, sanA.bas.y - .3], [COL_X, -6]]), sanA.cl.map(function () { return P15.ri; }).concat([P3.ri, P3.ri]), { vitesse: 9, pas: .25 });
    var pAir = W.chemin([[COL_X, 31], [COL_X, VENT_Y], tc.mouth].concat(elV.pts.slice().reverse(), [teV.mouth, [xv, armY(xv)], [xv - 1.2, armY(xv - 1.2)]]));
    var trapP = sip.pts.map(function (p) { return [p.x, p.y]; });
    var pBub = W.chemin([[0, sip.entreeHaut.y + 2.5], [0, sip.entreeHaut.y]].concat(trapP, [[ARM0 + 1.6, armY(ARM0 + 1.6)]]));
    var etat = { air: false };
    R.etiquette("Entrée d'air par l'évent", [xv + 2.2, 15.6], { classe: 'val', tag: 'air', visible: function () { return etat.air; } });
    function animer(m, dt) {
      var E = W.emettre, coule = m.qIn > .004;
      cuve.maj(m.basinL / CUVE_L);
      nAbout.couler(coule, dt); nAbout.maj(function (s) { return nAbout.dans(s) ? Math.min(1, .25 + m.qIn) : 0; }, dt);
      var fr = coule ? enPente({ dn: '1-1/2', pente: 1 / 50, debitLs: m.qIn }).remplissage : 0, Lb = x1 - ARM0;
      var s0 = .35 / Lb, s1 = (xv - .35 - ARM0) / Lb, len = (s1 - s0) * m.phi, a0 = m.releasing ? s1 - len : s0, a1 = a0 + len;
      nBras.couler(coule || m.phi > .02, dt);
      nBras.maj(function (s) { if (m.phi > .02 && s >= a0 && s <= a1) return 1; return nBras.dans(s) ? Math.max(.06, fr) : 0; }, dt);
      nChute.couler(coule && nBras.fenetre().b > .98, dt);
      nChute.maj(function (s) { return nChute.dans(s) ? .3 + .4 * Math.min(1, m.qIn) : 0; }, dt);
      etat.air = m.phi > .05;
      if (etat.air) E(fl.airV, 'v', L < 2 ? 22 : 12, dt, pAir, 7, .3);
      if (m.airFlow > 0) E(fl.bulle, 'b', Math.min(45, 8 + m.airFlow * .6), dt, pBub, 3, .12);
      seal.maj(m.hIn, m.hOut);
    }
    R.etiquette('Évier de cuisine double', [-12, 20.4]); R.etiquette('Évent', [xv + 1.4, 19.6]);
    R.etiquette('Colonne de chute', [COL_X + 3.4, 12]); R.etiquette('Ventilation de colonne (vers le toit)', [COL_X, 32.4]);
    R.diametre('1-1/2"', [ARM0 + 2, armY(ARM0 + 2) + .9]); R.diametre('1-1/4"', [xv + .9, 17.4]); R.diametre('3"', [COL_X + 1.2, 4]);
    R.etiquette('Pente 2 % (1/4 po/pi)', [(ARM0 + xv) / 2 + 1, armY((ARM0 + xv) / 2) - 1.4], { classe: 'dim', tag: 'cotes' });
    R.vues({
      cuisine: { label: 'Évier, bras et évent', boite: [-6, 6, xv + 3.5, 23.5] },
      siphon: { label: 'Gros plan siphon', boite: [-3.2, 6.6, 5, 14.6] },
      coupe: { label: 'Siphon en coupe (de face)', boite: [-3.2, 6.4, 5.6, 13.8], face: true, profondeur: 0, marge: .22 },
      bras: { label: 'Siphon et bras', boite: [-3, 5.6, Math.max(12, xv + 2.5), 15] },
      ensemble: { label: "Vue d'ensemble", boite: [-17, -6, 25, 32] } });
    R.ombres(4, 8, 26);
    return { animer: animer, siphon: sip, ARM0: ARM0, armY: armY, traceBras: function () { return [[ARM0 - .45, yo], [xv, armY(xv)]]; } };
  }

  Plomb3D.register({
    id: 's03', livre: 'C8',
    titre: 'Bras de siphon trop long (évent trop loin)',
    article: {
      no: '2.5.6.3 4), tableau 2.5.6.3',
      court: 'Bras de siphon : 1,5 m au plus en 1-1/4, 1,8 m en 1-1/2, 2,4 m en 2 po',
      texte: "Le bras de siphon va du haut du siphon jusqu'à l'endroit où l'évent se branche. Il ne doit pas être plus long que : 1,5 m en 1-1/4; 1,8 m en 1-1/2; 2,4 m en 2 po; 3,6 m en 3 po (pente d'au moins 1/50); 9,8 m en 4 po (pente d'au moins 1/100)."
    },
    montages: { conforme: 'Évent à 1,2 m', nonConforme: 'Évent à 2,4 m' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, L = LONG[ctx.montage], max = CODE.BRAS_MAX['1-1/2'].longueurM;
      st.L = L;
      st.model = PH.createModel({ event: PH.eventSelonBras({ longueurM: L }), gardeMm: 50, diSiphonMm: PH.diMm('1-1/2'), diBrasMm: PH.diMm('1-1/2'), vasqueL: CUVE_L });
      st.model.vasquePleine();
      if (!ctx.R) { st.M = { stub: true, animer: function () {} }; st.val = MG.etiquettesSiphon(ctx, st.M); return; }
      st.M = montage(ctx, L);
      st.val = MG.etiquettesSiphon(ctx, st.M);
      ctx.R.articleScene('Tableau 2.5.6.3', [-11, 13]);
      ctx.R.surligner(st.M.traceBras(), L > max ? 'mal' : 'ok', { texte: 'Bras de siphon : ' + fmtM(L) + (L > max ? ' (max. 1,8 m)' : ' (≤ 1,8 m)') + ' — vue raccourcie', posTexte: [(xDe(L) + 3) / 2 + 1.5, 12.8] });
    },
    step: function (dt, ctx) {
      var m = ctx.state.model; m.advance(dt);
      ctx.state.M.animer(m, dt); ctx.state.val.maj(m);
    },
    etapes: function (ctx) {
      var st = ctx.state, m = st.model, L = st.L, nc = ctx.montage === 'nonConforme';
      var g = function () { return Math.round(m.restSeal()); }, dep = function () { return Math.round(Math.max(0, -m.stats.pMinDisp)); };
      var ZS = [-1.4, 6.6, 3.6, 13.2];
      var vidange = { camera: 'bras', duree: 11, ralenti: .35, debut: function () { m.start('sink'); } };
      var bilan = { camera: 'coupe', duree: 12, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy() && st.tFin > 8; },
        debut: function () { st.tFin = -1; }, legende: "La cuve finit de se vider. Un peu d'eau retombe dans le siphon.",
        step: function (dt, c) {
          if (st.tFin < 0 && !m.busy()) { st.tFin = 0; c.ui.legende('Fin de la vidange : il reste ' + g() + " mm d'eau dans le siphon."); }
          else if (st.tFin >= 0) { st.tFin += dt; if (st.tFin > 4 && st.tFin - dt <= 4) c.ui.legende('Bras ' + (nc ? 'NON conforme' : 'conforme') + '. ' + MG.phraseGarde(g()) + '.'); }
        } };
      if (nc) return [
        { camera: 'cuisine', duree: 10, etiquettes: ['article', 'surlignage'],
          legende: "Évier de cuisine : le bras de siphon va du siphon au té de l'évent. Ici, il mesure " + fmtM(L) + ' : plus que le 1,8 m permis en ABS 1-1/2.' },
        { camera: 'siphon', duree: 7, etiquettes: ['garde'], legende: "La cuve de droite contient environ 7 L d'eau de vaisselle. Le siphon garde 50 mm d'eau." },
        Object.assign(vidange, { etiquettes: ['pression'], legende: "On enlève le bouchon. L'eau remplit le long tuyau et descend d'un bloc, comme un piston, avant d'arriver à l'évent." }),
        { camera: 'coupe', duree: 10, ralenti: .5, etiquettes: ['garde'], proteger: ZS, debut: function () { st.tR = -1; }, attendre: function () { return st.tR > 5 || !m.busy(); },
          legende: "Vue en coupe : derrière le bloc d'eau, ça aspire. L'eau du siphon est tirée vers le tuyau.",
          step: function (dt, c) { if (m.stats.rupture && st.tR < 0) { st.tR = 0; c.ui.legende('Gloup! Le tuyau aspire fort (' + dep() + " mm d'eau). L'air de la pièce traverse le siphon en bulles et emporte de l'eau."); } else if (st.tR >= 0) st.tR += dt; } },
        bilan
      ];
      return [
        { camera: 'cuisine', duree: 9, etiquettes: ['article', 'surlignage'],
          legende: 'Même évier, évent à ' + fmtM(L) + ' du siphon : moins que 1,8 m (tableau 2.5.6.3, ABS 1-1/2, pente 1/50).' },
        { camera: 'siphon', duree: 6, etiquettes: ['garde'], legende: "Même cuve (environ 7 L), même siphon : il garde 50 mm d'eau." },
        Object.assign(vidange, { etiquettes: ['air'], legende: "On enlève le bouchon. Le bloc d'eau est court : l'air entre par l'évent juste derrière lui." }),
        { camera: 'coupe', duree: 10, ralenti: .5, etiquettes: ['garde'], proteger: ZS,
          legende: "Le tuyau n'aspire presque pas. L'eau du siphon bouge à peine, puis la fin de la vidange le remplit." },
        bilan
      ];
    }
  });
})();
