/* =====================================================================
   Ventilation3D.textes (Brasage fort à l'argent 3D) — fiches, étapes et pastille.
   Français du Québec, tutoiement, phrases courtes. Toute valeur chiffrée est
   « à valider » (voir SOURCES.md). Aucun article de code. Aucun réglage de
   flamme détaillé : on dit le rôle des pièces. Seule marque : Milwaukee
   (coupe-tube), avec l'autorisation de Jérémy.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var MSG = {
    etanche: 'Joint étanche : pas une fuite.',
    fuite: 'Ça fuit : l\'alliage n\'a pas rempli le joint. On démonte et on recommence.',
    calamine: 'Le joint tient, mais l\'intérieur est couvert de calamine. Elle va se détacher et boucher les pièces du réseau.'
  };
  var UI = {
    methodes: [{ id: 'b', nom: 'Brasage', sous: 'cuivre 3/4 po, alliage à l\'argent', etiquette: 'Cuivre · brasage fort',
      defaut: 'Joint brasé terminé. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » montre l\'alliage dans le joint.' }],
    quals: [{ id: 'bon', nom: 'Bon joint', titre: 'Azote, bonne chaleur' },
            { id: 'sansazote', nom: 'Sans azote', titre: 'Brasé sans purge d\'azote' },
            { id: 'froid', nom: 'Pas assez chaud', titre: 'Le raccord n\'est pas assez chaud' }],
    iCoupe: { b: 7 },
    eau: ['Mettre la pression', 'Retirer la pression'], eauTitre: 'Mettre le joint sous pression'
  };
  var FICHES = {
    etabli: { nom: 'Sécurité du brasage', court: 'Établi', en: 'Workbench', role: 'Lunettes teintées pour regarder le rouge du cuivre. Bouteilles attachées debout. Clapets anti-retour de flamme sur le chalumeau. Bonne ventilation, extincteur à portée de main, permis de travail à chaud selon le chantier.',
      val: 'Teinte des lunettes ; équipement exigé ; à valider' },
    plaque: { nom: 'Plaque pare-flamme', court: 'Pare-flamme', en: 'Heat shield', role: 'Protège l\'établi et ce qui est derrière le joint.' },
    selle: { nom: 'Selle de support', court: 'Selle', en: 'Pipe stand', role: 'Tient le tuyau à la bonne hauteur.' },
    tuyau: { nom: 'Tuyau de cuivre 3/4 po', court: 'Tuyau de cuivre', en: 'Copper tube', role: 'Le brasage fort sert, par exemple, en réfrigération ou pour les gaz médicaux. Le joint est beaucoup plus résistant qu\'une soudure tendre.',
      val: 'Usages exigeant le brasage fort ; à valider selon le code et le réseau' },
    raccord: { nom: 'Manchon à braser', court: 'Manchon', en: 'Brazing coupling', role: 'Le tuyau entre jusqu\'à la butée. L\'alliage fondu remplit le mince espace par capillarité.' },
    alliage: { nom: 'Alliage dans le joint', court: 'Alliage', en: 'Brazing alloy', role: 'L\'alliage remplit tout l\'espace entre le tuyau et le manchon. Dehors, on voit un petit congé tout le tour.' },
    baguette: { nom: 'Baguette d\'alliage à l\'argent', court: 'Baguette', en: 'Silver brazing rod', role: 'On touche le joint avec la baguette du côté opposé à la flamme. C\'est le cuivre chaud qui la fait fondre.',
      val: 'Exemple : 15 % d\'argent ; cuivre-cuivre sans flux avec un alliage au phosphore ; cuivre-laiton avec flux ; à valider' },
    chalumeau: { nom: 'Chalumeau air-acétylène', court: 'Chalumeau', en: 'Air-acetylene torch', role: 'Le robinet règle le débit de gaz. La buse mélange le gaz avec l\'air. On chauffe le raccord en bougeant la flamme, jusqu\'au rouge sombre.',
      val: 'Réglage selon le fabricant et la formation reçue ; à valider' },
    acetylene: { nom: 'Bouteille d\'acétylène', court: 'Acétylène', en: 'Acetylene cylinder', role: 'Toujours debout et attachée. Le manodétendeur baisse la pression vers le chalumeau. On ferme la bouteille après le travail.' },
    azote: { nom: 'Bouteille d\'azote', court: 'Azote', en: 'Nitrogen cylinder', role: 'Gaz inerte. Un petit débit dans le tuyau pendant le brasage chasse l\'air : l\'intérieur reste propre, sans calamine. La bille du débitmètre montre le débit.',
      val: 'Débit de purge : faible ; valeur à valider' },
    coupetube: { nom: 'Coupe-tube à molette', court: 'Coupe-tube', en: 'Tubing cutter', role: 'Coupe d\'équerre. On ébavure ensuite.' },
    alesoir: { nom: 'Ébavureur', court: 'Ébavureur', en: 'Deburring tool', role: 'Enlève la bavure du bout.' },
    emeri: { nom: 'Toile d\'émeri', court: 'Toile d\'émeri', en: 'Emery cloth', role: 'Nettoie le bout et l\'intérieur du raccord jusqu\'au cuivre brillant.' }
  };
  var ET = [
    { titre: 'Le matériel', cadre: 'tout', hi: ['tuyau', 'raccord', 'chalumeau', 'acetylene', 'azote', 'baguette'],
      texte: 'Brasage fort : un alliage à l\'argent fond vers 700 °C et entre dans le joint par capillarité. C\'est beaucoup plus chaud et plus solide qu\'une soudure tendre.',
      val: 'Soudure tendre : environ 230 °C ; brasage : environ 650 à 800 °C ; à valider' },
    { titre: 'Couper et ébavurer', cadre: 'couper', hi: ['coupetube', 'alesoir'],
      texte: 'Coupe d\'équerre au coupe-tube, puis enlève la bavure du bout.',
      val: 'Coupe d\'équerre, bout lisse' },
    { titre: 'Nettoyer', cadre: 'nettoyer', hi: ['emeri'],
      texte: 'Nettoie le bout du tuyau et l\'intérieur du raccord jusqu\'au cuivre brillant.',
      val: 'Cuivre-laiton : flux sur le tuyau ; à valider selon l\'alliage' },
    { titre: 'Emboîter', cadre: 'emboiter', hi: ['raccord'],
      texte: 'Pousse le raccord jusqu\'à la butée. Le tuyau doit être bien droit.',
      val: 'Jeu dessiné grossi ; le vrai jeu est d\'environ 0,05 à 0,13 mm ; à valider' },
    { titre: 'Azote', cadre: 'azote', vue: [.2, .35, 1], hi: ['azote'],
      texte: 'Ouvre l\'azote à petit débit. Il entre par le bout du tuyau et sort par l\'autre bout. Il chasse l\'air pendant tout le brasage.',
      val: function (s) { return s.qual === 'sansazote' ? 'Mauvais joint : on a oublié l\'azote' : 'Débit faible : la bille monte un peu ; valeur à valider'; } },
    { titre: 'Chauffer', cadre: 'chauffer', vue: [.2, .35, 1], hi: ['chalumeau', 'raccord'],
      texte: 'Chauffe le raccord et le tuyau en bougeant la flamme. Regarde la couleur du cuivre : il doit devenir rouge sombre.',
      val: function (s) { return s.kH > .9 ? 'Rouge sombre : assez chaud' : 'Continue de chauffer, flamme en mouvement'; } },
    { titre: 'Apporter la baguette', cadre: 'chauffer', vue: [.2, .35, 1], hi: ['baguette'],
      texte: 'Touche l\'entrée du joint avec la baguette, du côté opposé à la flamme. Si le cuivre est assez chaud, elle fond tout de suite.',
      val: function (s) { return s.qual === 'froid' ? 'Mauvais joint : pas assez chaud, l\'alliage fait une boule et n\'entre pas' : 'L\'alliage fond au contact du cuivre'; } },
    { titre: 'La capillarité', cadre: 'joint', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Vue en coupe. L\'alliage fondu est aspiré dans le mince espace et remplit tout le joint, jusqu\'à la butée.',
      val: function (s) { return s.qual === 'froid' ? 'Mauvais joint : l\'alliage s\'arrête à l\'entrée' : 'Joint plein'; } },
    { titre: 'Refroidir', cadre: 'chauffer', vue: [.2, .35, 1], hi: ['azote'],
      texte: 'Éloigne la flamme. Laisse refroidir sans bouger le joint. Garde l\'azote ouvert jusqu\'à ce que ce soit tiède.',
      val: 'Pas d\'eau froide sur un joint encore rouge' },
    { titre: 'L\'intérieur en coupe', cadre: 'interieur', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Regarde l\'intérieur du tuyau. Avec l\'azote, le cuivre reste propre. Sans azote, une calamine noire se forme : elle se détache et bouche les filtres et les détendeurs.',
      val: function (s) { return s.qual === 'sansazote' ? 'Mauvais joint : calamine noire à l\'intérieur' : 'Intérieur propre'; } },
    { titre: 'Mettre la pression', cadre: 'interieur', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'On met le joint sous pression pour l\'essai. On cherche les fuites.',
      val: function (s) { return MSG[s.msg] || 'La pression monte'; } }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: { b: ET }, MSG: MSG, UI: UI });
})(Ventilation3D);
