/* s02 — Autosiphonnage : lavabo sans évent (livre C8). SITUATION DE RÉFÉRENCE.
   Contexte : LAVABO DE SALLE DE BAIN (decorSalleBain : plancher de céramique, mur carrelé), siphon ABS 1-1/2",
   bras vers la colonne de chute 3" sur deux étages.
   Animation : vasque pleine → on tire la bonde → l'eau remplit le bras → résultat.
   Montage partagé : Plomb3D.montages.lavaboColonne ; physique : Plomb3D.physics.createModel (siphon 1-1/2", DI 41 mm). */
(function () {
  'use strict';
  var MG = Plomb3D.montages;
  var EVENT = { conforme: 'pres', nonConforme: 'aucun' };
  var reste = function (ctx) { return Math.round(ctx.state.model.restSeal()); };

  Plomb3D.register({
    id: 's02', livre: 'C8',
    titre: 'Autosiphonnage : lavabo sans évent',
    article: {
      no: '2.5.6.3 4), tableau 2.5.6.3 et 2.5.6.4 1)',
      court: "Bras ≤ 1,8 m jusqu'à l'évent (DN 1-1/2)",
      texte: "Le bras de siphon, c'est le bout de tuyau entre le siphon et l'endroit où l'évent se branche. Il ne doit pas être trop long : 1,5 m au plus en 1-1/4, 1,8 m au plus en 1-1/2, avec une pente d'au moins 1/50 (tableau 2.5.6.3). L'évent doit monter plus haut que le bord du lavabo avant de rejoindre un autre évent (2.5.6.4 1)).",
      aConfirmer: "L'article général qui exige la ventilation de chaque siphon n'a pas été relevé : article à confirmer."
    },
    montages: { conforme: 'Avec évent', nonConforme: 'Sans évent' },
    montageInitial: 'nonConforme',

    build: function (ctx) {
      var st = ctx.state;
      st.model = ctx.physics.createModel({ event: EVENT[ctx.montage], gardeMm: 50, diSiphonMm: ctx.physics.diMm('1-1/2'), diBrasMm: ctx.physics.diMm('1-1/2') });
      st.model.vasquePleine();
      if (ctx.R) ctx.F.reseau({ format: 'plomb3d-reseau', version: 1, unite: 'u', pieces: [
        { type: 'decorSalleBain', x0: -7, x1: 11.5, y: .02, hauteur: 25.6, profondeur: 9, nom: 'Salle de bain : plancher de céramique et mur carrelé' }] });
      st.M = MG.lavaboColonne(ctx, { event: EVENT[ctx.montage], nomBras: false });
      st.val = MG.etiquettesSiphon(ctx, st.M);
      if (ctx.R) {
        var R = ctx.R;
        R.articleScene('2.5.6.3', [-6.5, 12]);
        st.surl = R.surligner(st.M.traceBras(), ctx.montage === 'nonConforme' ? 'mal' : 'ok', { texte: ctx.montage === 'nonConforme' ? 'Bras de siphon : environ 3 m, sans évent' : 'Bras de siphon : environ 0,3 m', posTexte: [6.5, 12.6] });
        if (ctx.montage === 'conforme') {
          R.articleScene('2.5.6.4 1)', [MG.VX_PRES + 5.5, 22.6], { tag: 'art2' });
          R.surligner([[-4.6, 16.1], [MG.VX_PRES + 1.4, 16.1]], 'acc', { epaisseur: .07, tag: 'art2', texte: 'Niveau de débordement', posTexte: [-6.2, 16.9] });
        }
        R.etiquette('Salle de bain', [-5.4, 22.5]);
        // vues propres à la salle de bain (cadrages plus serrés que ceux du montage partagé)
        R.vues({ salle: { label: 'Salle de bain : lavabo et bras', boite: [-6, 4.5, 15.5, 19.5] },
          siphon: { label: 'Gros plan siphon', boite: [-3.2, 6.4, 4.6, 13.6] },
          coupe: { label: 'Siphon en coupe (de face)', boite: [-3.2, 6.4, 5.6, 13.8], face: true, profondeur: 0, marge: .25 },
          bras: { label: 'Siphon et bras', boite: [-3, 6, 15, 14.5] },
          evt: { label: 'Évent et débordement', boite: [-6, 9, 15.5, 23.5] },
          colonne: { label: 'Colonne', boite: [-5, -3, 17, 19] } });
      }
    },
    step: function (dt, ctx) {          // physique et rendu, à chaque image
      var m = ctx.state.model; m.advance(dt);
      ctx.state.M.animer(m, dt); ctx.state.val.maj(m);
    },
    etapes: function (ctx) {
      var st = ctx.state, m = st.model, dep = function () { return Math.round(Math.max(0, -m.stats.pMinDisp)); };
      var ZS = [-1.4, 6.6, 3.6, 13.2];   // zone du siphon : aucune étiquette ne la couvre pendant le phénomène
      var piston = { camera: 'bras', duree: 10, ralenti: .35, etiquettes: ['pression', 'piston'], debut: function () { m.start('sink'); } };
      var resultat = function (suite) {
        return { camera: 'coupe', duree: 10, etiquettes: ['garde'], proteger: ZS, debut: function () { st.tF = 0; },
          legende: function () { return "Le lavabo est vide. Il reste " + reste(ctx) + " mm d'eau dans le siphon."; },
          step: function (dt, c) { st.tF += dt; if (st.tF > 4 && st.tF - dt <= 4) c.ui.legende(MG.phraseGarde(reste(ctx)) + '.' + (suite || '')); } };
      };
      if (ctx.montage === 'nonConforme') return [
        { camera: 'salle', duree: 9, etiquettes: ['article', 'surlignage'], legende: "Ce lavabo n'a pas d'évent. Tout le tuyau jusqu'à la colonne compte donc comme bras de siphon : environ 3 m, alors que le maximum est 1,8 m." },
        { camera: 'siphon', duree: 7, etiquettes: ['garde'], legende: "Le lavabo est plein (environ 7 L). Le siphon garde 50 mm d'eau. Cette eau bloque les odeurs d'égout." },
        Object.assign(piston, { legende: "On tire la bonde. L'eau remplit tout le tuyau et descend d'un bloc, comme un piston. Derrière elle, ça aspire." }),
        { camera: 'coupe', duree: 10, ralenti: .35, etiquettes: ['garde', 'piston'], proteger: ZS, attendre: function () { return !m.busy(); },
          legende: "Le lavabo se vide. Tant qu'il envoie de l'eau, le siphon reste plein. À la fin, le tuyau se met à aspirer l'eau du siphon.",
          step: function (dt, c) { if (!m.stats.rupture && m.releasing && m.phi > .05) c.ui.legende("Le bloc d'eau file vers la colonne et aspire l'air derrière lui. Ça tire sur l'eau du siphon."); if (m.stats.rupture) c.ui.legende("Gloup! Le tuyau aspire tellement fort qu'il vide le siphon. L'eau part avec l'air (aspiration : " + dep() + " mm d'eau)."); } },
        resultat(),
        { camera: 'coupe', duree: 7, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy(); },
          debut: function () { var r = m.restSeal(); if (r > .3) m.start('evap', Math.ceil(r / 3.2)); },
          legende: "Quelques jours sans servir : l'eau qui reste s'évapore (environ 3 mm par semaine, estimation). Le niveau baisse encore." },
        { camera: 'coupe', duree: 10, ralenti: .6, etiquettes: ['passage'], proteger: ZS,
          legende: "Le passage est ouvert (en orange) : il ne reste qu'une petite flaque au fond du siphon. Les odeurs d'égout (en vert) passent par-dessus." },
        { camera: 'colonne', duree: 10, etiquettes: ['passage'], legende: "Les odeurs montent de l'égout, traversent le siphon vide et entrent dans la salle de bain. La solution : ajouter un évent." }
      ];
      return [
        { camera: 'salle', duree: 9, etiquettes: ['article', 'surlignage'], legende: "Montage conforme : un évent part du tuyau à environ 0,3 m du siphon. Le bras de siphon ne mesure plus que 0,3 m." },
        { camera: 'evt', duree: 9, etiquettes: ['art2'], legende: "L'évent monte plus haut que le bord du lavabo (trait orange) avant de rejoindre la colonne (2.5.6.4 1))." },
        { camera: 'siphon', duree: 6, etiquettes: ['garde'], legende: "Le lavabo est plein (environ 7 L). Le siphon garde 50 mm d'eau." },
        Object.assign(piston, { etiquettes: ['air'], legende: "On tire la bonde. L'eau remplit le début du tuyau, mais l'air entre tout de suite par l'évent (bulles bleu pâle)." }),
        { camera: 'coupe', duree: 8, ralenti: .5, etiquettes: ['garde'], proteger: ZS, attendre: function () { return !m.busy(); },
          legende: "Le tuyau n'aspire presque pas : l'eau du siphon reste en place." },
        resultat(' Les odeurs restent dans les tuyaux.')
      ];
    }
  });
})();
