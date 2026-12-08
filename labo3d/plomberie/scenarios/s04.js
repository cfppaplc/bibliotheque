/* s04 — Bras trop court : siphon ventilé à la couronne (livre C8).
   Contexte : BUANDERIE AU SOUS-SOL — bac à laver sur pattes (decorSousSol : dalle de béton, mur de fondation,
   plancher du rez-de-chaussée au-dessus), siphon ABS 1-1/2", colonne 3" qui descend vers le collecteur.
   Non conforme (« Évent à la couronne ») : la branche de sortie du U monte directement dans un té dont le haut est
   l'évent : pratiquement pas de bras (< 2 × diamètre, 2.5.6.3 1)a)). À chaque vidange, l'eau continue tout droit dans
   l'évent ; la charpie et le savon finissent par le boucher (explication courante, pas un texte du code).
   Évent bouché → le tuyau jusqu'à la colonne (2,4 m, vue raccourcie) n'a plus d'air : autosiphonnage.
   Conforme (« Évent sur le bras ») : té de ventilation sur le bras à ≈ 0,25 m du siphon.
   Physique : Plomb3D.physics.createModel ; setVent() quand l'évent se bouche [E]. */
(function () {
  'use strict';
  var MG = Plomb3D.montages, PH = Plomb3D.physics, U = Plomb3D.U_MM;
  var SLOPE = .0208, YE = 8.12, X_EV = 7.6, Y_DEV = 9.6, VENT_Y = 20.5, COL_X = 16, CUVE_L = 7;
  var EV_OK = { L_M: .05, dropMm: 0, kInd: .1, kBack: .1 };                // évent à la couronne, encore ouvert [E]
  var EV_BOUCHE = { L_M: 2.4, dropMm: 0, kInd: 1, kBack: 1 };              // évent bouché : air seulement à la colonne [E]
  var r4 = function (x) { return Math.round(x * 1e4) / 1e4; };
  var DI = PH.diMm('1-1/2'), MIN_MM = 2 * 1.5 * 25.4;                    // 2 × 1-1/2 po = 3 po ≈ 76 mm (fiche RBQ)

  /* ---------- Montage en DONNÉES (JSON pur) ---------- */
  function donnees(F, nc) {
    var P3 = F.spec('3'), P15 = F.spec('1-1/2'), sg = F.siphonPGeom({ entree: [0, YE], dn: '1-1/2' }), trou = r4(P3.rh + .08);
    var x0 = nc ? 1.75 : sg.sortie.x, yo = sg.yo, armY = function (x) { return yo - SLOPE * (x - x0); };
    var arm1 = COL_X + Math.min(-(P3.R + .15), -(P3.ri - P15.ri) - .9 - .06);
    var p = [
      { type: 'decorSousSol', x0: -12, x1: 22, y: 0, hauteur: 26, trous: [{ x: COL_X, r: trou }], nom: 'Buanderie au sous-sol : dalle de béton et mur de fondation' },
      { type: 'dalle', y: 26, epaisseur: .3, x0: -12, x1: 22, trous: [{ x: COL_X, r: trou }], nom: 'Plancher du rez-de-chaussée' },
      { id: 'bac', type: 'bacALaver', x: 0, y: 0, siphon: false },
      { id: 'sanA', type: 'teSanitaire', centre: [COL_X, r4(armY(arm1))], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', sweep: .9 },
      { id: 'tc', type: 'te', centre: [COL_X, VENT_Y], axe: [0, 1], cote: [-1, 0], dn: '3', dnb: '1-1/2', nom: 'Té ABS 3" x 3" x 1-1/2" CF (raccord de l\'évent)' },
      { type: 'tuyau', de: 'sanA.haut', a: 'tc.bas', dn: '3', nom: 'Tuyau ABS 3" — colonne de chute' },
      { type: 'tuyau', de: 'tc.haut', a: [COL_X, 28], dn: '3', role: "colonne de chute (vers l'étage et le toit)", bout: true },
      { type: 'tuyau', de: 'sanA.bas', a: [COL_X, -5], dn: '3', role: 'colonne de chute (vers le collecteur, sous la dalle)', bout: true },
      { type: 'brideColonne', x: COL_X, y: 0, dn: '3' }, { type: 'brideColonne', x: COL_X, y: 26, dn: '3' },
      { id: 'elV', type: 'coude', centre: [X_EV, VENT_Y], de: [0, 1], vers: [1, 0], dn: '1-1/2', rayon: 'court' },
      { type: 'tuyau', de: 'elV.p2', a: 'tc.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — évent' },
      { type: 'crochet', en: { depuis: 'elV.p2', dir: [1, 0], jusquaX: 12 }, dn: '1-1/2', yAppui: 25.7 }
    ];
    if (nc) p.push(
      { id: 'teC', type: 'te', centre: [1.75, r4(yo)], axe: [0, 1], cote: [1, 0], dn: '1-1/2', dnb: '1-1/2', nom: 'Té ABS 1-1/2" CF — évent raccordé à la couronne du siphon' },
      { type: 'tuyau', de: 'teC.branche', a: 'sanA.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — vidange jusqu\'à la colonne (2,4 m, vue raccourcie)' },
      { id: 'c1', type: 'coude', centre: [1.75, Y_DEV], de: [0, 1], vers: [1, 0], dn: '1-1/2', rayon: 'court' },
      { id: 'c2', type: 'coude', centre: [X_EV, Y_DEV], de: [1, 0], vers: [0, 1], dn: '1-1/2', rayon: 'court' },
      { type: 'tuyau', de: 'teC.haut', a: 'c1.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — évent (sur la couronne)' },
      { type: 'tuyau', de: 'c1.p2', a: 'c2.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — évent' },
      { type: 'tuyau', de: 'c2.p2', a: 'elV.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — évent' });
    else p.push(
      { id: 'siphon', type: 'siphonP', entree: [0, YE], dn: '1-1/2', gardeMm: 50 },
      { id: 'teV', type: 'teVentilation', centre: [X_EV, r4(armY(X_EV))], axe: [1, -SLOPE], cote: [SLOPE, 1], dn: '1-1/2', dnb: '1-1/2' },
      { type: 'tuyau', de: 'siphon.sortie', a: 'teV.bas', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — bras de siphon (pente 2 %)' },
      { type: 'tuyau', de: 'teV.haut', a: 'sanA.branche', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — vidange jusqu\'à la colonne' },
      { type: 'tuyau', de: 'teV.branche', a: 'elV.p1', dn: '1-1/2', nom: 'Tuyau ABS 1-1/2" — évent' });
    return { format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: p };
  }

  /* U du siphon sans coude de sortie : la branche de sortie monte dans le té de la couronne. */
  function siphonU(ctx, yo, teC) {
    var R = ctx.R, F = ctx.F, THREE = ctx.THREE, V = R.V, P15 = F.spec('1-1/2'), Ru = .875;
    var weir = yo - P15.ri, dip = weir - 50 / U, ucy = dip - P15.ri + Ru, pts = [];
    for (var y = YE; y > ucy + .01; y -= .25) pts.push(V(0, y));
    for (var i = 0; i <= 16; i++) { var a = Math.PI + i / 16 * Math.PI; pts.push(V(Ru + Ru * Math.cos(a), ucy + Ru * Math.sin(a))); }
    var ptsPiece = pts.concat([V(2 * Ru, teC.bas.y)]), ptsEau = pts.concat([V(2 * Ru, (teC.bas.y + yo) / 2), V(2 * Ru, yo)]);
    var g = R.part('Siphon ABS 1-1/2" CF (U) — sans bras : évent à la couronne');
    F.pipeRun(new THREE.CatmullRomCurve3(ptsPiece, false, 'centripetal'), P15, g, { mat: R.mats.fit, sec: R.sec.B, segs: 120 });
    var T = F.spec('tub1-1/4'), gN = R.part('Écrou coulissant 1-1/2" + rondelle de réduction 1-1/2" x 1-1/4"'), I = F.frame(V(0, 0), V(0, 1)), yt = YE;
    F.lathe([[T.R + .01, yt + .12], [P15.R + .17, yt + .12], [P15.R + .2, yt + .08], [P15.R + .2, yt - .4], [P15.R + .17, yt - .44], [P15.R + .02, yt - .44], [P15.R + .02, yt + .04], [T.R + .01, yt + .04]], I, gN);
    return { g: g, pts: ptsEau, curve: new THREE.CatmullRomCurve3(ptsEau, false, 'centripetal'), P: P15, dipY: dip, weirY: weir, gardeMm: 50, sortie: V(2 * Ru, yo), entreeHaut: V(0, YE) };
  }

  function eauCuve(R, THREE, cx, y0, w, d, hMax) {
    var g = R.groupe(), m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b8cff), transparent: true, opacity: .72, roughness: .1 })));
    g.add(m); var s = R.secMesh(R.shapeGeo([[cx - w / 2, 0], [cx + w / 2, 0], [cx + w / 2, 1], [cx - w / 2, 1]]), R.sec.W, null, g);
    return { maj: function (f) { var h = Math.max(.001, f * hMax); g.visible = f > .01; m.scale.y = h; m.position.set(cx, y0 + h / 2, 0); s.scale.y = h; s.position.y = y0; } };
  }

  function montage(ctx, nc) {
    var R = ctx.R, F = ctx.F, W = ctx.water, ref = F.reseau(donnees(F, nc)).parId, bac = ref.bac, sanA = ref.sanA, elV = ref.elV, tc = ref.tc;
    var P15 = F.spec('1-1/2'), P3 = F.spec('3'), sg = F.siphonPGeom({ entree: [0, YE], dn: '1-1/2' }), yo = sg.yo, enPente = PH.ecoulementPente;
    var sip = nc ? siphonU(ctx, yo, ref.teC) : ref.siphon, x0 = nc ? 1.75 : sip.sortie.x, mouth = sanA.mouth;
    var armY = function (x) { return yo - SLOPE * (x - x0); };
    var seal = W.eauSiphon(sip, { aboutHaut: bac.fondY - .6, rTuyauAbout: P15.ri }), fl = W.flux();
    var cuve = eauCuve(R, ctx.THREE, 0, bac.fondY + .02, 11.5, 9.5, CUVE_L / 1000 / (.584 * .483) * 1000 / U);
    var nAbout = W.nappe([[0, bac.fondY - .1], [0, YE + .1]], P15.ri, { vitesse: 6 });
    var nBras = W.nappe([nc ? [ref.teC.branche.x - .1, ref.teC.branche.y] : [x0, yo], [mouth.x, mouth.y]], P15.ri, { vitesse: 2.5, pas: .15 });
    var nChute = W.nappe(sanA.cl.concat([[COL_X, sanA.bas.y - .3], [COL_X, -5]]), sanA.cl.map(function () { return P15.ri; }).concat([P3.ri, P3.ri]), { vitesse: 9, pas: .25 });
    var ventPts = nc ? [[1.75, yo], ref.c1.p1].concat(ref.c1.pts, [ref.c1.p2]) : null;
    var nSurge = nc ? W.nappe(ventPts, P15.ri, { vitesse: 2.4, pas: .1 }) : null;
    var ventPath = nc ? [ref.c2.p2].concat(ref.c2.pts.slice().reverse(), [ref.c2.p1, ref.c1.p2], ref.c1.pts.slice().reverse(), [ref.teC.haut, [1.75, yo], [3.6, armY(3.6)]])
      : [ref.teV.mouth, [X_EV, armY(X_EV)], [X_EV - 1.2, armY(X_EV - 1.2)]];
    var pAir = W.chemin([[COL_X, 28], [COL_X, VENT_Y], tc.mouth, elV.p2].concat(elV.pts.slice().reverse(), [elV.p1], ventPath));
    var pBub = W.chemin([[0, YE + 2], [0, YE]].concat(sip.pts.map(function (p) { return [p.x, p.y]; }), [[x0 + 2, armY(x0 + 2)]]));
    var dep = null, depM = null;
    if (nc) {
      dep = W.obstruction([1.75, yo + 1.05], [0, 1], '1-1/2', { nom: "Dépôts (charpie, savon, graisse) qui bouchent l'évent" });
      depM = dep.g.children[0]; depM.scale.set(.01, .01, .01); dep.g.visible = false;
      R.etiquette('Évent bouché par les dépôts', [5.4, 12.2], { classe: 'val mal', tag: 'depot', visible: function () { return dep.g.visible; } });
    }
    var etat = { bouche: 0, air: false };
    R.etiquette("Entrée d'air par l'évent", [X_EV + 2.6, 15.2], { classe: 'val', tag: 'air', visible: function () { return etat.air; } });
    function animer(m, dt) {
      var E = W.emettre, coule = m.qIn > .004, fr = coule ? enPente({ dn: '1-1/2', pente: 1 / 50, debitLs: m.qIn }).remplissage : 0;
      cuve.maj(m.basinL / CUVE_L);
      nAbout.couler(coule, dt); nAbout.maj(function (s) { return nAbout.dans(s) ? Math.min(1, .25 + m.qIn) : 0; }, dt);
      var Lb = mouth.x - x0, sA = nc ? (etat.bouche > .5 ? 1 : 0) : (X_EV - .35 - x0) / Lb, len = sA * m.phi, a0 = m.releasing ? sA - len : 0, a1 = a0 + len;
      nBras.couler(coule || m.phi > .02, dt);
      nBras.maj(function (s) { if (m.phi > .02 && len > .01 && s >= a0 && s <= a1) return 1; return nBras.dans(s) ? Math.max(.06, fr) : 0; }, dt);
      nChute.couler(coule && nBras.fenetre().b > .98, dt);
      nChute.maj(function (s) { return nChute.dans(s) ? .3 + .4 * Math.min(1, m.qIn) : 0; }, dt);
      if (nSurge) {   // l'eau qui sort du U continue tout droit DANS l'évent (jusqu'aux dépôts s'il est bouché)
        var jaillit = m.qIn > .3, hMax = etat.bouche > .5 ? .35 : 1;
        nSurge.couler(jaillit, dt); nSurge.maj(function (s) { return nSurge.dans(s) && s <= hMax ? .75 + .2 * Math.min(1, m.qIn) : 0; }, dt);
        etat.air = etat.bouche < .5 && (m.phi > .05 || jaillit);
      } else etat.air = m.phi > .02;
      if (etat.air) E(fl.airV, 'v', 18, dt, pAir, 7, .25);
      if (m.airFlow > 0) E(fl.bulle, 'b', Math.min(45, 8 + m.airFlow * .6), dt, pBub, 3, .12);
      seal.maj(m.hIn, m.hOut);
    }
    function boucher(f) { if (!dep) return; etat.bouche = f; dep.g.visible = f > .02; var k = Math.max(.01, f); depM.scale.set(k, 1.6 * k, k); }
    R.etiquette('Bac à laver', [-8.6, 18.6]); R.etiquette('Colonne de chute', [COL_X + 3.2, 12]); R.etiquette('Évent', [X_EV + 1.5, 18.6]);
    R.etiquette('Mur de fondation', [24, 14]); R.etiquette('Dalle de béton', [-8, -1]);
    R.diametre('1-1/2"', [10, armY(10) + .9]); R.diametre('3"', [COL_X + 1.2, 4]); R.diametre('1-1/2"', [X_EV + 1, 17]);
    R.vues({
      buanderie: { label: 'Bac à laver, siphon et évent', boite: [-7, 3.5, 17.5, 21.5] },
      siphon: { label: 'Siphon et évent', boite: [-2.8, 4.6, 8.4, 12] },
      coupe: { label: 'Siphon en coupe (de face)', boite: [-2.8, 4.4, 5.4, 11.8], face: true, profondeur: 0, marge: .2 },
      bras: { label: 'Siphon et vidange', boite: [-3, 2.5, 17.5, 13] },
      ensemble: { label: "Vue d'ensemble", boite: [-12, -5, 26, 28] } });
    R.ombres(6, 8, 26);
    return { animer: animer, boucher: boucher, siphon: sip, ARM0: nc ? 3.2 : sip.sortie.x, armY: armY, croixEn: [1.75, yo + .9],
      traceBras: function () { return [[sip.sortie.x - .45, yo], [X_EV, armY(X_EV)]]; } };
  }

  Plomb3D.register({
    id: 's04', livre: 'C8',
    titre: 'Bras trop court : siphon ventilé à la couronne',
    article: {
      court: "Bras de siphon d'au moins 2 fois le diamètre",
      no: '2.5.6.3 1)a)',
      texte: "Le bras de siphon, mesuré en suivant le tuyau, doit avoir au moins 2 fois le diamètre du tuyau de vidange. Ainsi, on ne peut pas brancher l'évent sur la couronne du siphon (le haut de sa courbe de sortie)."
    },
    montages: { conforme: 'Évent sur bras', nonConforme: 'À la couronne' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state, nc = ctx.montage === 'nonConforme';
      st.LM = nc ? .01 : Math.round((X_EV - 2.75) * U / 10) / 100;                 // longueur du bras jusqu'au té de l'évent (m)
      st.model = PH.createModel({ event: nc ? EV_OK : 'pres', gardeMm: 50, diSiphonMm: DI, diBrasMm: DI, vasqueL: CUVE_L });
      st.model.vasquePleine();
      st.verdict = PH.verifierBras({ dn: '1-1/2', longueurM: st.LM }).filter(function (v) { return v.article === '2.5.6.3 1)a)'; })[0];
      if (!ctx.R) { st.M = { stub: true, animer: function () {}, boucher: function () {} }; st.val = MG.etiquettesSiphon(ctx, st.M); return; }
      var R = ctx.R;
      st.M = montage(ctx, nc);
      st.val = MG.etiquettesSiphon(ctx, st.M);
      R.articleScene('2.5.6.3 1)a)', [-8, 13.5]);
      if (nc) {
        R.croix(st.M.croixEn, 1.4);
        R.etiquette('Évent à la couronne : interdit', [-2.2, 5.2], { classe: 'val r mal', tag: 'croix' });
        R.etiquette('Bras de siphon : presque 0 mm (min. 2 × 1-1/2 po = 3 po, 76 mm)', [6.2, 6.0], { classe: 'val mal', tag: 'bras' });
      } else R.surligner(st.M.traceBras(), 'ok', { texte: 'Bras de siphon : environ ' + String(st.LM).replace('.', ',') + ' m (min. 3 po, 76 mm)', posTexte: [7, 5.4] });
    },
    step: function (dt, ctx) {
      var m = ctx.state.model; m.advance(dt);
      ctx.state.M.animer(m, dt); ctx.state.val.maj(m);
    },
    etapes: function (ctx) {
      var st = ctx.state, m = st.model, nc = ctx.montage === 'nonConforme', g = function () { return Math.round(m.restSeal()); };
      var dep = function () { return Math.round(Math.max(0, -m.stats.pMinDisp)); };
      var ZS = [-1.4, 4.4, 3.0, 9.6];
      var bilan = { camera: 'coupe', duree: 12, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy() && st.tFin > 8; },
        debut: function () { st.tFin = -1; }, legende: "Le bac finit de se vider. Un peu d'eau retombe dans le siphon.",
        step: function (dt, c) {
          if (st.tFin < 0 && !m.busy()) { st.tFin = 0; c.ui.legende('Fin de la vidange : il reste ' + g() + " mm d'eau dans le siphon."); }
          else if (st.tFin >= 0) { st.tFin += dt; if (st.tFin > 4 && st.tFin - dt <= 4) c.ui.legende(MG.phraseGarde(g()) + '.' + (nc ? ' Solution : « Évent sur bras ».' : '')); }
        } };
      if (nc) return [
        { camera: 'buanderie', duree: 10, etiquettes: ['article', 'croix'],
          legende: "Bac à laver au sous-sol : l'évent est branché directement sur la couronne du siphon (le haut de la courbe). Le code ne le permet pas (2.5.6.3 1)a))." },
        { camera: 'siphon', duree: 9, etiquettes: ['bras'],
          legende: "Entre le haut du siphon et l'évent, il n'y a presque pas de bras. Il en faut au moins 2 fois le diamètre : 3 po (76 mm) en 1-1/2." },
        { camera: 'coupe', duree: 11, ralenti: .35, etiquettes: ['garde'], debut: function () { m.start('sink'); },
          legende: "On vide le bac. L'eau remonte la sortie du siphon… et continue tout droit dans l'évent, avec la charpie et le savon." },
        { camera: 'coupe', duree: 7, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy(); },
          legende: function () { return "Pour l'instant, l'évent laisse encore entrer l'air : la garde tient (" + g() + ' mm).'; } },
        { camera: 'siphon', duree: 10, etiquettes: ['depot'],
          debut: function () { m.vasquePleine(); },
          step: function (dt, c, t) { st.M.boucher(Math.min(1, t / 7)); },
          legende: "Quelques mois plus tard, la charpie et le savon collent dans l'évent, juste au-dessus du siphon. L'évent finit par se boucher (explication courante)." },
        { camera: 'bras', duree: 11, ralenti: .35, etiquettes: ['pression'],
          debut: function () { st.M.boucher(1); m.setVent(EV_BOUCHE); m.start('sink'); },
          legende: "On vide encore le bac. L'évent bouché ne laisse plus entrer d'air. Le tuyau jusqu'à la colonne se remplit et descend d'un bloc, comme un piston.",
          step: function (dt, c) { if (m.stats.rupture) c.ui.legende('Gloup! Le tuyau aspire plus fort que la garde ne peut tenir (' + dep() + " mm d'eau). L'air traverse le siphon en bulles et emporte de l'eau."); } },
        bilan
      ];
      return [
        { camera: 'buanderie', duree: 10, etiquettes: ['article', 'surlignage'],
          legende: "L'évent part du tuyau à environ " + String(st.LM).replace('.', ',') + ' m du siphon : plus que 2 fois le diamètre (76 mm). Bras ' + (st.verdict.ok ? 'conforme' : 'NON conforme') + ' (2.5.6.3 1)a)).' },
        { camera: 'bras', duree: 11, ralenti: .35, etiquettes: ['air'], debut: function () { m.start('sink'); },
          legende: "On vide le bac. L'eau coule au fond du tuyau et passe sous l'ouverture de l'évent. L'air entre par l'évent (bulles bleu pâle)." },
        { camera: 'coupe', duree: 9, ralenti: .5, etiquettes: ['garde'], proteger: ZS,
          legende: "L'évent reste sec et propre : il laissera entrer l'air pendant des années." },
        bilan
      ];
    }
  });
})();
