/* =====================================================================
   Plomb3D.montages — assemblages réutilisables (pour plusieurs situations).
   lavaboColonne(ctx, opts) : lavabo + siphon ABS 1-1/2 + bras + évent + colonne 3 po
   sur deux étages, pied de colonne (Y + regard, coude grand rayon, adaptateur BNQ).
   Au-dessus du raccord de l'évent (20,5 u), la colonne ne reçoit AUCUN appareil : c'est la ventilation de colonne.
   (2026-12-07 : branchement de l'étage retiré ; l'évent se raccordait sous un appareil de l'étage, contre 2.5.6.4 1).)
   C'est le montage du simulateur de siphonnage d'origine (s02, s03, s09 s'en servent ;
   s01, s04, s05, s06, s08, s10 peuvent s'en servir aussi).
   Si ctx.R est null (pas de 3D), renvoie un objet vide qui ne dessine rien.
   ===================================================================== */
var Plomb3D = (typeof Plomb3D !== 'undefined') ? Plomb3D : {};
(function (P) {
  'use strict';

  var NOM_BRAS = 'Tuyau ABS 1-1/2" — bras de siphon (pente 2 %)', NOM_COL = 'Tuyau ABS 3" — colonne de chute', NOM_EVENT = 'Tuyau ABS 1-1/4" — évent';
  var SLOPE = .0208;                         // 1/4 po/pi ≈ 2 %
  var VX_PRES = 5.6, VX_LOIN = 10.6;         // positions 3D du té de ventilation (u)

  /* ================= Montage lavabo–colonne décrit en DONNÉES =================
     Les fonctions ci-dessous renvoient du JSON pur (aucune fonction, aucun objet THREE) :
     c'est ce format qu'un futur éditeur de montages pourra lire et écrire.
     geometrie(F) : quelques cotes calculées une fois à partir des dimensions ABS réelles. */
  function geometrie(F) {
    var P3 = F.spec('3'), P15 = F.spec('1-1/2'), sg = F.siphonPGeom({ entree: [0, 10], dn: '1-1/2' });
    var ARM0 = sg.sortie.x, yo = sg.yo, SAN_SW = .9, colX = 14;
    var ARM1 = colX + Math.min(-(P3.R + .15), -(P3.ri - P15.ri) - SAN_SW - .06);
    var armY = function (x) { return yo - SLOPE * (x - ARM0); };
    return { colX: colX, ARM0: ARM0, ARM1: ARM1, yo: yo, yt: armY(ARM1), armY: armY, SAN_SW: SAN_SW, UP_Y: 28, VENT_Y: 20.5, trou: P3.rh + .08 };
  }
  function xEventDe(e, G) {
    return e === 'pres' ? VX_PRES : e === 'loin' ? VX_LOIN : typeof e === 'number' ? Math.max(4.4, Math.min(G.ARM1 - 1.7, e)) : null;
  }
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  /* Partie fixe : bâtiment, lavabo, siphon, colonne, étage, toit, pied de colonne. */
  function donneesLavaboColonne(F, opts) {
    opts = opts || {}; var G = geometrie(F), c = G.colX, vc = opts.ventColonne !== false, trou = [{ x: c, r: r4(G.trou) }];
    var p = [
      { type: 'sol', y: -14 },
      { type: 'dalle', y: 0, epaisseur: .3, x0: -7, x1: 31, trous: trou },
      { type: 'dalle', y: 26, epaisseur: .3, x0: -7, x1: 31, trous: trou },
      { type: 'dalle', y: 36, epaisseur: .3, x0: -7, x1: 31, trous: vc ? trou : [] },
      { type: 'brideColonne', x: c, y: 0, dn: '3' }, { type: 'brideColonne', x: c, y: 26, dn: '3' },
      { id: 'lav', type: 'lavabo', x: 0 },
      { id: 'siphon', type: 'siphonP', entree: [0, 10], dn: '1-1/2', gardeMm: 50 },
      { id: 'sanA', type: 'teSanitaire', centre: [c, r4(G.yt)], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', sweep: G.SAN_SW },
    ];
    if (vc) p.push({ type: 'tuyau', de: [c, G.UP_Y], a: [c, 40], dn: '3', role: 'ventilation de colonne (sortie au toit)', bout: true }, { type: 'solin', x: c, y: 36, dn: '3' });
    else p.push({ type: 'tuyau', de: [c, G.UP_Y], a: [c, 33.2], dn: '3', role: 'colonne sans ventilation de colonne' },
      { type: 'bouchon', en: [c, 33.2], dir: [0, 1], dn: '3', nom: 'Bouchon ABS 3" CF (colonne fermée : aucune ventilation de colonne)' });
    p.push(
      { id: 'yF', type: 'y', centre: [c, -5.8], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '3' },
      { type: 'regardDansBranche', te: 'yF', dn: '3' },
      { id: 'elF', type: 'coude', centre: [c, -11.5], de: [0, -1], vers: [1, -SLOPE], dn: '3', rayon: 'grand' },
      { id: 'ad', type: 'adaptateurBNQ', en: 'elF.p2', dir: [1, -SLOPE] },
      { type: 'tuyau', de: 'ad.bout', a: { depuis: 'elF.p2', dir: [1, -SLOPE], jusquaX: 30 }, dn: 'bnq3', role: "vers l'égout", bout: true },
      { type: 'tuyau', de: 'elF.p1', a: 'yF.bas', dn: '3', nom: NOM_COL },
      { type: 'tuyau', de: 'yF.haut', a: 'sanA.bas', dn: '3', nom: NOM_COL },
      // supports : feuillards sous la dalle pour le collecteur, support suspendu pour l'évent
      { type: 'feuillard', en: { depuis: 'elF.p2', dir: [1, -SLOPE], jusquaX: 21 }, dn: 'bnq3', yAppui: -.3 },
      { type: 'feuillard', en: { depuis: 'elF.p2', dir: [1, -SLOPE], jusquaX: 27.5 }, dn: 'bnq3', yAppui: -.3 },
      { type: 'crochet', en: [10, G.VENT_Y], dn: '1-1/4', yAppui: 25.7 });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }
  /* Partie variable : bras de siphon, té de ventilation, évent, colonne entre les deux tés (groupe « event »).
     Les ports « siphon.sortie », « sanA.* » viennent de la partie fixe ; la partie variable monte jusqu'à UP_Y. */
  function donneesEvent(F, e) {
    var G = geometrie(F), x = xEventDe(e, G), c = G.colX, g = 'event';
    if (x === null) return { unite: 'u', pieces: [
      { groupe: g, type: 'tuyau', de: 'siphon.sortie', a: 'sanA.branche', dn: '1-1/2', nom: NOM_BRAS },
      { groupe: g, type: 'tuyau', de: 'sanA.haut', a: [c, G.UP_Y], dn: '3', nom: NOM_COL }] };
    return { unite: 'u', pieces: [
      { groupe: g, id: 'teV', type: 'teVentilation', centre: [r4(x), r4(G.armY(x))], axe: [1, -SLOPE], cote: [SLOPE, 1], dn: '1-1/2', dnb: '1-1/4' },
      { groupe: g, type: 'tuyau', de: 'siphon.sortie', a: 'teV.bas', dn: '1-1/2', nom: NOM_BRAS },
      { groupe: g, type: 'tuyau', de: 'teV.haut', a: 'sanA.branche', dn: '1-1/2', nom: NOM_BRAS },
      { groupe: g, id: 'elV', type: 'coude', centre: { depuis: 'teV.branche', dir: [SLOPE, 1], jusquaY: G.VENT_Y }, de: [SLOPE, 1], vers: [1, 0], dn: '1-1/4', rayon: 'court' },
      { groupe: g, type: 'tuyau', de: 'teV.branche', a: 'elV.p1', dn: '1-1/4', nom: NOM_EVENT },
      { groupe: g, id: 'tc', type: 'te', centre: [c, G.VENT_Y], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/4', nom: 'Té ABS 3" x 3" x 1-1/4" CF (raccord de l\'évent)' },
      { groupe: g, type: 'tuyau', de: 'elV.p2', a: 'tc.branche', dn: '1-1/4', nom: NOM_EVENT },
      { groupe: g, type: 'tuyau', de: 'sanA.haut', a: 'tc.bas', dn: '3', nom: NOM_COL },
      { groupe: g, type: 'tuyau', de: 'tc.haut', a: [c, G.UP_Y], dn: '3', nom: NOM_COL + ' (ventilation de colonne : aucun appareil au-dessus)' }] };
  }

  /* opts : event 'pres' | 'loin' | 'aucun' | nombre (x du té de ventilation, u) ;
            ventColonne (true) : ventilation de colonne au toit, sinon colonne bouchée sous le toit ;
            coteBras (texte|null) : cote de longueur du bras. */
  function lavaboColonne(ctx, opts) {
    opts = Object.assign({ event: 'pres', ventColonne: true }, opts || {});
    var etat = { event: opts.event };
    if (!ctx.R) return { stub: true, etat: etat, animer: function () {}, setEvent: function (e) { etat.event = e; }, airX: function () { return 0; }, traceBras: function () { return []; }, traceColonne: function () { return []; } };
    var R = ctx.R, F = ctx.F, W = ctx.water, V = R.V, K = ctx.physics.K;

    /* ---------- Construction à partir des DONNÉES (JSON pur, voir donneesLavaboColonne) ---------- */
    var G = geometrie(F), D = donneesLavaboColonne(F, opts);
    var res = F.reseau(D), ref = res.parId;
    var lav = ref.lav, sip = ref.siphon, sanA = ref.sanA, yF = ref.yF, elF = ref.elF;
    var colX = G.colX, yo = G.yo, ARM0 = G.ARM0, ARM1 = G.ARM1, yt = G.yt, UP_Y = G.UP_Y, VENT_Y = G.VENT_Y, SAN_SW = G.SAN_SW, armY = G.armY;
    var topY = opts.ventColonne ? 40 : 33.2;
    var sewY = function (x) { return elF.p2.y - SLOPE * (x - elF.p2.x); };
    var dArm = V(1, -SLOPE).normalize();

    /* ---------- Évent (sous-réseau en données, reconstruit quand il change) ---------- */
    var ventG = null, vh = null;
    var xEvent = function (e) { return xEventDe(e, G); };
    function construireEvent() {
      if (ventG) R.liberer(ventG);
      ventG = R.groupe(); vh = null;
      var r2 = F.reseau(donneesEvent(F, etat.event), { refs: ref, groupes: { event: ventG } }).parId;
      var xv = xEvent(etat.event);
      if (xv !== null) vh = { x: xv, o: V(xv, armY(xv)), S0: r2.teV.mouth, el: r2.elV, tc: r2.tc };
      if (vh) pAir = W.chemin([[colX, VENT_Y + 3], [colX, VENT_Y], vh.tc.mouth].concat(vh.el.pts.slice().reverse(), [vh.S0, vh.o, [vh.x + 2.6, armY(vh.x + 2.6) + F.spec('1-1/2').ri * .55]]));   // l'air DESCEND l'évent et passe au-dessus du ruban, vers l'aval
      R.majOmbres();
    }
    var airX = function () { var x = xEvent(etat.event); return x === null ? ARM1 : x; };

    /* ---------- Eau ---------- */
    var pAir = null;          // l'évent est construit par setEvent() à la fin
    var seal = W.eauSiphon(sip, { aboutHaut: 12.4 });
    // chemin des gaz / de l'air dans le siphon : par-dessus la flaque, sous le dip (le passage ouvert)
    var yPassage = seal.niveauFlaque !== undefined ? (seal.niveauFlaque + sip.dipY) / 2 + .02 : sip.dipY;
    var trapPassage = sip.pts.map(function (p) { return [p.x, Math.max(p.y, yPassage)]; });
    var bassin = W.vasque(lav, { aboutBas: 10.15 }), fl = W.flux(), gazP = W.particules(0x5fc22a, .6, 320);   // gazP : gaz d'égout par le passage ouvert
    var trapPts = sip.pts;
    var colDown = [[colX, yt - SAN_SW - .6], elF.p1].concat(elF.pts, [[30, sewY(30)]]);
    var pRoof = W.chemin([[colX, 40], [colX, UP_Y + .8]]);
    var pGas = W.chemin([[26, sewY(26)]].concat(elF.pts.slice().reverse(), [elF.p1, [colX, yt - SAN_SW - .6]], sanA.cl.slice().reverse(), [[ARM1, yt]], trapPassage.slice().reverse(), [[0, 13.5], [0, 15.2], [-1.4, 18.5]]));
    // bulles de rupture (PHYSIQUE_VISUELLE §2.3) : l'air passe sous le dip et MONTE la branche de SORTIE, puis glisse sous la
    // voûte du bras ; en contre-pression seulement, elles remontent la branche d'ENTRÉE et crèvent au drain.
    var iBas = 0; sip.pts.forEach(function (p, i) { if (p.y < sip.pts[iBas].y) iBas = i; });
    var rVoute = F.spec('1-1/2').ri * .55;
    var pBub = W.chemin(sip.pts.slice(iBas).concat([[ARM0 + .6, yo + rVoute], [ARM0 + 4.4, armY(ARM0 + 4.4) + rVoute]]));
    var pBubE = W.chemin(sip.pts.slice(0, iBas + 1).reverse().concat([[0, 13.5], [0, 15.4]]));
    var pVortex = W.chemin([[0, 13.45], [0, 10.2]].concat(sip.pts.slice(0, iBas + 1)));   // bulles aspirées par le tourbillon
    var pCoeur = W.chemin([[colX, yt - SAN_SW], [colX, elF.p1.y + .6]]);                // air entraîné au centre de la colonne
    var pGasB = W.chemin([[4.4, armY(4.4)]].concat(trapPts.slice().reverse(), [[0, 13.5], [0, 15.2], [-1.4, 18.5]]));

    /* ---------- Nappes d'eau continues (pas de gouttelettes) ---------- */
    var P15 = F.spec('1-1/2'), P3 = F.spec('3'), PT = F.spec('tub1-1/4'), PB = F.spec('bnq3');
    var basCol = [[colX, yt - SAN_SW - .6], elF.p1].concat(elF.pts, [[30, sewY(30)]]);
    var rBas = [P3.ri, P3.ri].concat(elF.pts.map(function () { return P3.ri; }), [PB.ri]);
    var nAbout = W.nappe([[0, 13.45], [0, 10.15]], PT.ri, { vitesse: 6 });
    var nBras = W.nappe([[ARM0, yo], [ARM1, yt]], P15.ri, { vitesse: 2.5 });
    var chutePts = sanA.cl.concat(basCol), nChute = W.nappe(chutePts, sanA.cl.map(function () { return P15.ri; }).concat(rBas), { vitesse: 30, pas: .25 });
    // repères le long de nChute (s) : fin du té (branchement), bas de la colonne, fin du coude du pied
    var cumC = [0]; for (var ic = 1; ic < chutePts.length; ic++) { var A0 = chutePts[ic - 1], A1 = chutePts[ic]; cumC.push(cumC[ic - 1] + Math.hypot((A1.x !== undefined ? A1.x : A1[0]) - (A0.x !== undefined ? A0.x : A0[0]), (A1.y !== undefined ? A1.y : A1[1]) - (A0.y !== undefined ? A0.y : A0[1]))); }
    var LC = cumC[cumC.length - 1], sBr = cumC[sanA.cl.length - 1] / LC, sPied = cumC[sanA.cl.length + 1 + elF.pts.length - 1] / LC;
    var nJet = W.nappe([[0, 17.72, -2.7], [0, 14.6, -2.7]], .055, { vitesse: 8, segments: 10 });
    var enPente = ctx.physics.ecoulementPente, PH = ctx.physics, VV = PH.vitesseVisuelle, U_M = PH.VISU.U_PAR_M, D3mm = 2 * P3.ri * 1000 / U_M;

    /* Passage ouvert au-dessus du dip (siphon vide) : anneau orange pulsant + étiquette */
    var ouv = R.part('Passage ouvert : l\'air et les gaz traversent le siphon vide');
    // le passage lui-même est teinté orange en coupe par eauSiphon ; ici : étiquette + gaz
    var uBas = sip.pts.reduce(function (a, b) { return b.y < a.y ? b : a; }); ouv.visible = false;
    var labOuv = R.etiquette("Passage ouvert : les odeurs d'égout entrent dans la pièce", [uBas.x - 2.6, uBas.y + .4], { classe: 'val r mal', tag: 'passage', visible: function () { return ouv.visible; } });
    var labAir = R.etiquette("Entrée d'air par l'évent", [VX_PRES + 2.2, 13.8], { classe: 'val', tag: 'air', visible: function () { return !!vh && etat.airEvent; } });
    var labPiston = R.etiquette("Bloc d'eau : il aspire l'air derrière lui", [ARM0 + 6, 12], { classe: 'val', tag: 'piston', visible: function () { return !!etat.piston; } });
    var tPulse = 0;
    function ouvertAff() { return ouv.visible; }

    /* animer(model, dt) : lit l'état d'un modèle Plomb3D.physics.createModel */
    function animer(m, dt) {
      var E = ctx.water.emettre;
      var coule = m.qIn > .004, stack = m.ind.some(function (t) { return t < K.IND_RISE_S + K.IND_HOLD_S; }) || m.back.some(function (t) { return t < K.BACK_RISE_S + K.BACK_HOLD_S; });
      // robinet, tuyau d'about
      /* Vitesses RÉELLES (PHYSIQUE_VISUELLE §0) : physics.vitesseVisuelle(m/s) ; le seul ralenti est celui de l'étape. */
      nJet.couler(m.fillT >= 0, dt, VV(1.5)); nJet.maj(function (s) { return nJet.dans(s) ? 1 : 0; }, dt);
      // tuyau d'about : NOYÉ (pleine section) tant que la vasque alimente ; en fin de vidange, film avec noyau d'air
      var plein = m.aboutPlein !== undefined ? m.aboutPlein : m.qIn > .5;
      nAbout.couler(coule, dt, VV(plein ? (m.vitesseAboutMs || 1.2) : PH.vitesseChute(.3)));
      nAbout.maj(function (s) { return nAbout.dans(s) ? (plein ? 1 : .5) : 0; }, dt, { film: .05 + .10 * Math.min(1, m.qIn / .5) });
      // bras de siphon : bouchon à pleine section (effet piston, front à 1 m/s) ou ruban à m.remplissageBras
      var rb = m.remplissageBras !== undefined ? m.remplissageBras : (coule ? enPente({ dn: '1-1/2', pente: 1 / 50, debitLs: m.qIn }).remplissage : 0), xa = airX();
      var L1 = ARM1 - ARM0, s0 = (ARM0 + .35 - ARM0) / L1, s1 = (xa - .35 - ARM0) / L1, len = (s1 - s0) * m.phi;
      var a0 = m.releasing ? s1 - len : s0, a1 = a0 + len, vB = m.vitesseBrasMs > 0 ? m.vitesseBrasMs : .6;
      var passe = coule && !(m.hOut < m.W - 1.5);   // 9 déc. : siphon pas plein → le filet de fin de vidange remplit le U, rien ne passe dans le bras
      nBras.couler(passe || m.phi > .02, dt, VV(m.phi > .02 ? (K.FRONT_SPEED_MS || 1) : Math.max(.35, vB)));   // 9 déc. : ≥ 0,35 m/s (le dernier filet ne traîne pas 10 s dans le bras)
      // Bouchon (piston) qui file vers la colonne (m.releasing) : arrière en ménisque INCLINÉ (≈ 1,5 D), et mince film
      // résiduel au fond du bras derrière lui (l'eau mouille la paroi) ; l'arrière avance à mesure que le bouchon se vide.
      var Lmen = 3 * P15.ri / L1, film = Math.max(.05, rb);
      nBras.maj(function (s) {
        if (!nBras.dans(s)) return 0;
        if (m.phi > .02 && s >= a0 && s <= a1) return 1;
        if (m.phi > .02 && m.releasing && s < a0 && s > a0 - Lmen) return film + (.97 - film) * Math.pow((s - (a0 - Lmen)) / Lmen, 1.5);
        return film;
      }, dt, { vit: VV(vB) });
      etat.piston = m.phi > .05 && !!m.releasing; if (etat.piston) labPiston.setPos([ARM0 + L1 * Math.max(.1, a0) + 1.2, armY(ARM0 + L1 * a0) + 1.6]);
      // té sanitaire (jet), colonne (film mince à Vt), coude du pied (plaqué), ressaut, collecteur
      var qC = Math.max(.1, m.qIn), fc = PH.filmColonne({ dn: '3', debitLs: qC }), rs = PH.ressaut({ debitLs: qC, coude: 'grand' });
      var sJet = sPied + rs.distanceM * U_M / LC, sRoul = sJet + rs.longueurM * U_M / LC;
      var fCol = function (s) {
        if (s <= sBr) return Math.max(.05, rb);
        if (s <= sPied) return .5;                                                   // vertical : l'épaisseur vient de film
        if (s <= sJet) return Math.min(.9, rs.hEntreeMm / D3mm);                     // jet couché
        if (s <= sRoul) return rs.plein ? 1 : Math.min(.95, rs.hConjugueeMm / D3mm); // rouleau du ressaut
        return Math.max(.08, rs.remplissageNormal);
      };
      var vCol = function (s) {
        if (s <= sBr) return VV(vB);
        if (s <= sPied) return VV(PH.vitesseChute(Math.max(.01, (s - sBr) * LC / U_M), { debitLs: qC }));
        if (s <= sJet) return VV(rs.vitesseEntreeMs);
        return VV(rs.vitesseNormaleMs);
      };
      nChute.couler((passe || m.phi > .02) && nBras.fenetre().b > .98, dt, VV(fc.vitesseTerminaleMs));
      nChute.maj(function (s) { return nChute.dans(s) ? fCol(s) : 0; }, dt, { vit: vCol, film: fc.epaisseurSurRayon * 1.5 });
      // air et gaz : particules (vitesses réelles)
      if (stack && opts.ventColonne) E(fl.air, 'r', 12, dt, pRoof, VV(.9), .8);
      if (coule && nChute.fenetre().b > .2) E(fl.air, 'c', 10, dt, pCoeur, VV(1.3 * fc.vitesseTerminaleMs), .25);   // noyau d'air entraîné
      var airEv = !!vh && opts.ventColonne && !etat.cache && m.qIn > .05;
      if (airEv) E(fl.airV, 'v', 20, dt, pAir, VV(PH.airEvent({ debitEauLs: m.qIn }).vitesseMs), .25);
      var bul = m.bulles || (m.airFlow > 0 ? { cote: 'sortie', intensite: 1 } : null);
      if (bul && m.airFlow > 0) {
        if (bul.cote === 'entree') E(fl.bulle, 'be', 6 + 8 * (bul.intensite || 1), dt, pBubE, VV(PH.GAZ.VITESSE_BULLES_MS), .1);
        else E(fl.bulle, 'b', 6 + 6 * (bul.intensite || 1), dt, pBub, VV(.3), .1);
      }
      if (m.vortex > .9 && coule) E(fl.bulle, 'vx', 8 + 12 * Math.min(1, (m.vortex - .9) / .1), dt, pVortex, VV(1), .08);
      if (m.gasFlow > 0) E(fl.gaz, 'gb', Math.min(30, 6 + m.gasFlow * .5), dt, pGasB, VV(PH.GAZ.VITESSE_BULLES_MS), .3);
      else if (m.gasOpen()) E(gazP, 'g', 6, dt, pGas, 2.2, .14);
      bassin.maj(m.basinL / K.BASIN_L, m.vortex || 0);
      seal.maj(m.hIn, m.hOut);
      // gaz d'égout seulement quand le passage est vraiment ouvert (pas pendant la rupture, quand l'air ENTRE par le drain)
      var ouvert = m.gasOpen(); ouv.visible = ouvert; tPulse += dt;
      if (ouvert && !etat.gazRempli) { ctx.water.remplir(gazP, pGas, 45, 2.2, .14); etat.gazRempli = true; }
      if (!ouvert && etat.gazRempli) { gazP.vider(); etat.gazRempli = false; }
      etat.airEvent = airEv;
      if (vh) labAir.setPos([vh.x + 2.2, 13.8]);
    }

    /* ---------- Étiquettes et cotes ---------- */
    var aEvent = function () { return xEvent(etat.event) !== null && !etat.cache; };
    [["Lavabo", [-5.4, 17.2]], ["Colonne de chute", [17.2, 16]],
      ["Vers l'égout", [27.5, -9.6]]].forEach(function (l) { R.etiquette(l[0], l[1]); });
    if (opts.nomBras !== false) R.etiquette('Bras de siphon', [7.2, 11.2]);
    R.etiquette(opts.ventColonne ? 'Ventilation au toit' : 'Colonne bouchée : aucune ventilation de colonne', [colX, topY + 1.4]);
    var labEvent = R.etiquette('Évent', [VX_PRES + 1.7, 16.5], { visible: aEvent });
    var DIP = sip.dipY, WEIR = sip.weirY, DX = -1.5;
    // cote de garde : dynamique (suit le niveau réel), dessinée par etiquettesSiphon
    var a = V(6.6, armY(6.6) - 1.3), b = V(9.6, armY(9.6) - 1.3), n = V(SLOPE, 1).normalize().multiplyScalar(.12), c2 = b.clone().addScaledVector(dArm, -.32);
    R.ligneCote([[a.x, a.y], [b.x, b.y], [b.x, b.y], [c2.x + n.x, c2.y + n.y], [b.x, b.y], [c2.x - n.x, c2.y - n.y]]);
    R.etiquette('Pente 2 % (1/4 po/pi)', [8.1, armY(8.1) - 1.85], { classe: 'dim', tag: 'cotes', visible: function () { return !ouvertAff(); } });
    var labBras = opts.coteBras ? R.etiquette(opts.coteBras, [6, 7.2], { classe: 'dim' }) : null;
    // diamètres écrits sur les tuyaux
    R.diametre('3"', [colX + 1.2, 4]); R.diametre('3"', [colX + 1.2, 31]); R.diametre('1-1/2"', [ARM0 + 1.4, armY(ARM0 + 1.4) + .9]);
    R.diametre('3" BNQ', [24, sewY(24) + 1.2]);
    var labDnEvent = R.diametre('1-1/4"', [VX_PRES + .9, 15.5], { visible: function () { return !!vh; } });

    /* vues en BOÎTES (plan z = 0) : le zoom s'adapte au ratio de la vue (TNI, iPad, cellulaire portrait).
       coupe : vue de face, perpendiculaire au plan de coupe, pour voir l'intérieur du U. */
    R.vues({ ensemble: { label: "Vue d'ensemble", boite: [-6, -14, 31, 41] },
      lavabo: { label: 'Lavabo, siphon et bras', boite: [-5, 6, 15.5, 18.5] },
      siphon: { label: 'Gros plan siphon', boite: [-3.2, 6.4, 4.6, 13.6] },
      coupe: { label: 'Siphon en coupe (de face)', boite: [-3.2, 6.4, 5.6, 13.8], face: true, profondeur: 0, marge: .25 },
      bras: { label: 'Siphon et bras', boite: [-3, 6, 15, 14.5] },
      colonne: { label: 'Colonne (2 étages)', boite: [-6, -14, 31, 41] },
      etage: { label: 'Étage et toit', boite: [5, 17, 25, 41.5] } });
    R.ombres(12, 12, 34);

    function setEvent(e) {
      etat.event = e; construireEvent();
      var x = airX(); labEvent.setPos([x + 1.7, 16.5]); labDnEvent.setPos([x + .9, 15.2]);
      if (labBras) labBras.setPos([Math.max(4.5, (ARM0 + x) / 2), armY((ARM0 + x) / 2) - 1.8]);
    }
    setEvent(etat.event);
    return { stub: false, etat: etat, animer: animer, setEvent: setEvent, airX: airX, siphon: sip, lavabo: lav, armY: armY, ARM0: ARM0, ARM1: ARM1, colX: colX,
      setCoteBras: function (t) { if (labBras) labBras.setTexte(t); }, VX_PRES: VX_PRES, VX_LOIN: VX_LOIN,
      /* tracé du bras de siphon (du déversoir au té de l'évent, ou à la colonne sans évent) pour R.surligner */
      traceBras: function () { var x = airX(); return [[sip.sortie.x - .45, yo], [x, armY(x)]]; },
      traceColonne: function () { return [[colX, topY], [colX, elF.p1.y]]; } };
  }

  /* ---------- Vidange d'un appareil : about → bras de siphon → suite (9 déc.) ----------
     vidange(ctx, o) → {maj(m, dt)} : lit un modèle physics.createModel et pilote les nappes avec les VITESSES RÉELLES
     (même rendu que lavaboColonne.animer). Avant le 9 déc., s03 à s06 et s15 avaient chacune une copie de l'ancien rendu
     (front du bras à 2,5 u/s) : l'eau quittait l'appareil mais n'arrivait à la colonne que 10 à 20 s plus tard.
       o.about  : nappe du tuyau d'about (pleine section tant que m.aboutPlein ; film ensuite) ;
       o.bras   : nappe du bras de siphon ; o.rBras : son rayon intérieur (u) ;
       o.zone   : [s0, s1] ou fonction(m) → [s0, s1] | null : partie du bras (s de la nappe) entre le siphon et l'arrivée
                  d'air, qui se remplit à pleine section (bouchon d'eau, m.phi) ; null = jamais de bouchon ;
       o.suites : [{n: nappe, chute: vrai (surtout vertical : film de colonne) | faux (en pente : ruban)}], dans l'ordre.
     Renvoie à chaque maj {piston, a0, a1} (position du bouchon dans le bras), pour une étiquette. */
  function vidange(ctx, o) {
    var PH = ctx.physics, K = PH.K, VV = PH.vitesseVisuelle, suites = o.suites || [], n = o.bras, ret = { piston: false, a0: 0, a1: 0 };
    return { maj: function (m, dt) {
      var coule = m.qIn > .004, plein = !!m.aboutPlein, rb = m.remplissageBras || 0, vB = m.vitesseBrasMs > 0 ? m.vitesseBrasMs : .6;
      if (o.about) {
        o.about.couler(coule, dt, VV(plein ? (m.vitesseAboutMs || 1.2) : PH.vitesseChute(.3)));
        o.about.maj(function (s) { return o.about.dans(s) ? (plein ? 1 : .5) : 0; }, dt, { film: .05 + .10 * Math.min(1, m.qIn / .5) });
      }
      var z = typeof o.zone === 'function' ? o.zone(m) : o.zone, piston = !!z && m.phi > .02 && z[1] - z[0] > .01;
      var len = piston ? (z[1] - z[0]) * m.phi : 0, a0 = piston ? (m.releasing ? z[1] - len : z[0]) : 0, a1 = a0 + len;
      var Lmen = 3 * (o.rBras || .4) / n.longueur, film = Math.max(.05, rb);
      // le bras ne reçoit de l'eau que si le siphon déborde (plein) ou si le bouchon d'eau y est encore ; sinon le filet remplit le U
      var passe = coule && !(m.hOut < m.W - 1.5);
      n.couler(passe || piston, dt, VV(piston ? (K.FRONT_SPEED_MS || 1) : Math.max(.35, vB)));   // ≥ 0,35 m/s : le dernier filet ne traîne pas 10 s dans le bras
      n.maj(function (s) {
        if (!n.dans(s)) return 0;
        if (piston && s >= a0 && s <= a1) return 1;
        // bouchon qui s'éloigne : arrière en ménisque incliné, mince film derrière lui
        if (piston && m.releasing && s < a0 && s > a0 - Lmen) return film + (.97 - film) * Math.pow((s - (a0 - Lmen)) / Lmen, 1.5);
        return film;
      }, dt, { vit: VV(vB) });
      var amont = n, fc = PH.filmColonne({ dn: '3', debitLs: Math.max(.1, m.qIn) });
      suites.forEach(function (su) {
        var x = su.n;
        x.couler((passe || piston) && amont.fenetre().b > .98, dt, VV(su.chute ? fc.vitesseTerminaleMs : Math.max(.6, vB)));
        x.maj(function (s) { return x.dans(s) ? (su.chute ? .5 : Math.max(.08, rb)) : 0; }, dt, su.chute ? { film: fc.epaisseurSurRayon * 1.5 } : { vit: VV(Math.max(.6, vB)) });
        amont = x;
      });
      ret.piston = piston; ret.a0 = a0; ret.a1 = a1; return ret;
    } };
  }

  /* ---------- Pied de colonne et collecteur, d'après physics.ressaut (PHYSIQUE_VISUELLE §2.7) ----------
     profilPied(PH, {debitLs, coude, sPied, longueur (u du parcours), ri (u)}) → {f(s), vit(s)} pour s ≥ sPied :
     jet couché rapide sur distanceM, montée brusque (≈ 1 D) jusqu'à la hauteur conjuguée (pleine si rs.plein),
     rouleau sur longueurM, puis ruban normal (hNormaleMm). vit en u/s réels (vitesseVisuelle). */
  function profilPied(PH, o) {
    var rs = PH.ressaut({ debitLs: Math.max(.1, o.debitLs), coude: o.coude || 'grand' }), U = PH.VISU.U_PAR_M, Dmm = 2 * o.ri * 1000 / U, u = 1 / o.longueur;
    var sJ = o.sPied + rs.distanceM * U * u, sR = sJ + 2 * o.ri * u, sF = sJ + rs.longueurM * U * u;
    var hJ = Math.min(.9, rs.hEntreeMm / Dmm), hC = rs.plein ? 1 : Math.min(.95, rs.hConjugueeMm / Dmm), rN = Math.max(.08, rs.remplissageNormal);
    var lis = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    return { rs: rs,
      f: function (s) { if (s <= sJ) return hJ; if (s <= sR) return hJ + (hC - hJ) * lis(sJ, sR, s); if (s <= sF) return hC; return Math.max(rN, hC - (hC - rN) * lis(sF, sF + 4 * u, s)); },
      vit: function (s) { return PH.vitesseVisuelle(s <= sJ ? rs.vitesseEntreeMs : rs.vitesseNormaleMs); } };
  }
  /* cumulS(points) → tableau des s (0..1) de chaque point (pour repérer le té, le pied, etc.) */
  function cumulS(pts) {
    var c = [0], X = function (p) { return p.x !== undefined ? p.x : p[0]; }, Y = function (p) { return p.y !== undefined ? p.y : p[1]; };
    for (var i = 1; i < pts.length; i++) c.push(c[i - 1] + Math.hypot(X(pts[i]) - X(pts[i - 1]), Y(pts[i]) - Y(pts[i - 1])));
    var L = c[c.length - 1] || 1; return { s: c.map(function (v) { return v / L; }), L: L };
  }

  /* ---------- Étiquettes 3D flottantes (remplacent les jauges) ----------
     etiquettesSiphon(ctx, M) → {maj(model)} : « Garde 36 mm » près du siphon (vert ≥ 38, orange, rouge < 25)
     et « Dépression 58 mm CE » sur le bras pendant les essais. Bandeau « gaz d'égout » si le siphon est sec. */
  function etiquettesSiphon(ctx, M) {
    if (!ctx.R || M.stub) return { maj: function (m) { ctx.ui.alerte(m.gasOpen() ? "Odeurs d'égout dans la pièce!" : null); } };
    var R = ctx.R, x = M.ARM0, sp = M.siphon, THREE = ctx.THREE, DX = -1.5, DIP = sp.dipY, WEIR = sp.weirY;
    // cote de garde DYNAMIQUE : du dip jusqu'au niveau d'eau réel (min des deux branches) ; retirée quand la garde est nulle
    var cg = new THREE.BufferGeometry(), cpos = new Float32Array(14 * 3); cg.setAttribute('position', new THREE.BufferAttribute(cpos, 3));
    var cl = new THREE.LineSegments(cg, R.mats.dim); cl.renderOrder = 10; cl.frustumCulled = false; R.root.add(cl); R.lierTag(cl, 'garde');
    function cote(yTop) {
      var P = [[.6, DIP], [DX - .3, DIP], [1.6, yTop], [DX - .3, yTop], [DX, DIP], [DX, yTop], [DX - .1, DIP + .15], [DX, DIP], [DX, DIP], [DX + .1, DIP + .15], [DX - .1, yTop - .15], [DX, yTop], [DX, yTop], [DX + .1, yTop - .15]];
      P.forEach(function (p, i) { cpos[i * 3] = p[0]; cpos[i * 3 + 1] = p[1]; cpos[i * 3 + 2] = .95; }); cg.attributes.position.needsUpdate = true;
    }
    var lg = R.etiquette('Garde 50 mm', [DX - .35, (DIP + WEIR) / 2], { classe: 'val r ok', tag: 'garde' });
    var lp = R.etiquette('', [x + 2.6, M.armY(x + 2.6) + 1.3], { classe: 'val', tag: 'pression', visible: function () { return lp._on; } });
    var dernier = -1;
    return { maj: function (m) {
      var g = Math.round(m.seal()), p = Math.round(m.pressure());
      if (g !== dernier) {
        dernier = g; var yTop = DIP + (WEIR - DIP) * Math.min(1, m.seal() / sp.gardeMm);
        cl.userData.cache = g < 2; if (g >= 2) cote(yTop);
        lg.setPos([DX - .35, g >= 2 ? (DIP + yTop) / 2 : DIP]);
        lg.setTexte('Garde ' + g + ' mm'); var c2 = 'lab val r ' + (g >= 38 ? 'ok' : g >= 25 ? '' : 'mal'); if (lg.e.className !== c2) lg.e.className = c2;
      }
      lp._on = Math.abs(p) >= 2; lp.setTexte((p < 0 ? 'Aspiration : ' : 'Poussée : ') + Math.abs(p) + " mm d'eau");
      ctx.ui.alerte(m.gasOpen() ? "Odeurs d'égout dans la pièce!" : null);
    } };
  }
  /* Verdict sur la garde restante (texte) */
  /* Le seuil reste 38 mm (décision de l'enseignant), mais on ne prête pas au code un texte qu'il n'a pas :
     l'article 2.2.3.1 1)a) fixe la PROFONDEUR DE GARDE d'un siphon ; on montre que le siphon n'offre plus cette garde. */
  function verdictGarde(g) {
    var REF = "les 38 mm exigés pour la garde d'un siphon (art. 2.2.3.1 1)a))";
    return g >= 38 ? 'au moins ' + REF : g > 0 ? 'sous ' + REF : "le siphon est sec : les gaz d'égout entrent dans la pièce";
  }
  /* phraseGarde(34) → « Garde restante 34 mm : sous les 38 mm exigés pour la garde d'un siphon (art. 2.2.3.1 1)a)) » */
  function phraseGarde(g) { return 'Garde restante ' + Math.round(g) + ' mm : ' + verdictGarde(Math.round(g)); }

  P.montages = Object.freeze({ lavaboColonne: lavaboColonne, donneesLavaboColonne: donneesLavaboColonne, donneesEvent: donneesEvent, geometrie: geometrie, etiquettesSiphon: etiquettesSiphon,
    verdictGarde: verdictGarde, phraseGarde: phraseGarde, profilPied: profilPied, vidange: vidange, cumulS: cumulS, VX_PRES: VX_PRES, VX_LOIN: VX_LOIN });
})(Plomb3D);
