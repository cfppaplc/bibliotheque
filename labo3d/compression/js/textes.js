/* =====================================================================
   Ventilation3D.textes (Compression et évasement 3D) — fiches, étapes et pastille.
   Français du Québec, tutoiement, phrases courtes. Toute valeur chiffrée est
   « à valider » (voir SOURCES.md). Aucun article de code. Seule marque :
   Milwaukee sur le coupe-tube (autorisation de Jérémy).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var MSG = { etanche: 'Joint étanche : pas une fuite.', fuite: 'Ça fuit à l\'écrou : on démonte, on coupe le bout et on refait le joint.' };
  var UI = {
    methodes: [
      { id: 'c', nom: 'Compression', titre: 'Écrou, bague de laiton et corps', sous: 'bague de laiton, cuivre 3/8 po', etiquette: 'Raccord à compression',
        defaut: 'Raccord à compression serré. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » montre la bague qui mord le tube.' },
      { id: 'f', nom: 'Évasement', titre: 'Évasement à 45° et écrou à évaser', sous: 'évasement à 45°, cuivre mou 3/8 po', etiquette: 'Raccord à évaser',
        defaut: 'Raccord à évaser serré. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » montre l\'évasement pincé.' }],
    quals: [{ id: 'bon', nom: 'Bon joint', titre: 'Joint bien fait' }, { id: 'mauvais', nom: 'Mauvais joint', titre: 'Compression : bague de travers. Évasement : trop court' }],
    iCoupe: { c: 7, f: 8 },
    eau: ['Mettre la pression', 'Retirer la pression'], eauTitre: 'Mettre le joint sous pression'
  };
  var FICHES = {
    etabli: { nom: 'Établi — quand les utiliser', court: 'Établi', en: 'Workbench', role: 'La compression sert surtout aux robinets d\'arrêt et aux raccords qu\'on doit pouvoir défaire. L\'évasement sert au cuivre mou du gaz et de la réfrigération. Ni flamme ni colle.',
      val: 'Usages permis selon le code et le fabricant ; à valider' },
    selle: { nom: 'Selle de support', court: 'Selle', en: 'Pipe stand', role: 'Tient le tube à la bonne hauteur.' },
    tuyau: { nom: 'Tube de cuivre mou 3/8 po', court: 'Tube de cuivre', en: 'Soft copper tube', role: 'Mesuré par son diamètre extérieur. Le cuivre mou se plie et s\'évase sans fendre s\'il est propre et bien coupé.',
      val: 'Diamètre extérieur 9,5 mm (3/8 po) ; paroi 0,81 mm ; à valider' },
    corps: { nom: 'Corps à compression', court: 'Corps', en: 'Compression body', role: 'Le siège conique du corps reçoit l\'avant de la bague. On tient le corps avec une clé pendant qu\'on serre l\'écrou.' },
    bague: { nom: 'Bague de laiton (olive)', court: 'Bague (olive)', en: 'Brass ferrule', role: 'L\'écrou la pousse dans le siège : elle se referme et mord le tube tout le tour. Elle ne se réutilise pas sur un autre tube.',
      val: 'Serrage : à la main, puis 1/2 à 3/4 de tour à la clé ; à valider selon le fabricant' },
    ecrou: { nom: 'Écrou à compression', court: 'Écrou', en: 'Compression nut', role: 'On le glisse sur le tube AVANT la bague. Il pousse la bague dans le siège.' },
    corpsf: { nom: 'Raccord mâle à évaser', court: 'Raccord à évaser', en: 'Male flare fitting', role: 'Son nez conique à 45° entre dans l\'évasement. L\'écrou pince le cuivre entre son cône et ce nez.' },
    ecrouf: { nom: 'Écrou à évaser', court: 'Écrou à évaser', en: 'Flare nut', role: 'On le met sur le tube AVANT d\'évaser : après, il ne passe plus. Son cône intérieur à 45° pince l\'évasement.' },
    barre: { nom: 'Barre à évaser', court: 'Barre', en: 'Flaring bar', role: 'Deux moitiés percées, avec un trou conique par grosseur de tube. Le tube dépasse un peu de la barre avant d\'évaser.',
      val: 'Hauteur qui dépasse : selon l\'outil ; à valider' },
    etrier: { nom: 'Étrier et cône à 45°', court: 'Étrier', en: 'Yoke and cone', role: 'On visse lentement : le cône ouvre le bout du tube contre le trou conique de la barre. Quelques gouttes d\'huile réfrigérante aident, selon le fabricant.' },
    cle: { nom: 'Clés plates', court: 'Clés plates', en: 'Open-end wrenches', role: 'Une clé tient le corps, l\'autre tourne l\'écrou. On ne force jamais sur le tube.' },
    coupetube: { nom: 'Coupe-tube à molette', court: 'Coupe-tube', en: 'Tubing cutter', role: 'Coupe d\'équerre, sans écraser le tube mou : serre peu à la fois.' },
    alesoir: { nom: 'Ébavureur', court: 'Ébavureur', en: 'Deburring tool', role: 'Enlève la bavure. Sur un évasement, une bavure fait une fissure ou une fuite.' }
  };
  var D = {
    mat: { titre: 'Le matériel', cadre: 'tout', hi: ['tuyau', 'coupetube', 'cle'] },
    couper: { titre: 'Couper', cadre: 'couper', hi: ['coupetube'], texte: 'Coupe d\'équerre au coupe-tube, en serrant peu à la fois. Le tube mou s\'écrase facilement.', val: 'Pas de scie : bout de travers et bavures' },
    ebav: { titre: 'Ébavurer', cadre: 'ebavurer', vue: [.6, .3, 1], hi: ['alesoir'], texte: 'Enlève la bavure dedans et dehors. Le bout doit être lisse et rond.', val: 'Tube ovalisé = joint qui fuit' }
  };
  function E1(o, x) { var r = {}, k; for (k in o) r[k] = o[k]; for (k in x) r[k] = x[k]; return r; }
  var C = [
    E1(D.mat, { hi: ['tuyau', 'corps', 'bague', 'ecrou', 'cle'], texte: 'Raccord à compression : l\'écrou pousse une bague de laiton dans le corps. La bague se referme et mord le tube. Touche un objet pour voir sa fiche.', val: 'Écrou, bague (olive) et corps de la même grosseur' }),
    D.couper, D.ebav,
    { titre: 'L\'écrou et la bague', cadre: 'pieces', hi: ['ecrou', 'bague'], texte: 'Glisse l\'écrou sur le tube, puis la bague. Dans cet ordre : l\'écrou d\'abord.', val: 'Filets de l\'écrou vers le bout du tube' },
    { titre: 'Emboîter', cadre: 'pieces', hi: ['corps'], texte: 'Pousse le tube dans le corps jusqu\'à la butée. Il doit rester droit.', val: 'Tube pas à fond = joint qui fuit' },
    { titre: 'Serrer à la main', cadre: 'pieces', hi: ['ecrou', 'bague'], texte: 'Amène la bague dans le siège et visse l\'écrou à la main, jusqu\'à ce qu\'il bloque.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : la bague est partie de travers' : 'La bague doit entrer droite dans le siège'; } },
    { titre: 'Serrer à la clé', cadre: 'cle', vue: [.3, .55, 1], hi: ['cle'], texte: 'Une clé tient le corps. L\'autre tourne l\'écrou d\'environ un demi-tour à trois quarts de tour. Pas plus.',
      val: 'Environ 1/2 à 3/4 de tour après le serrage à la main ; à valider selon le fabricant' },
    { titre: 'Le joint en coupe', cadre: 'jointC', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Vue en coupe. L\'écrou pousse la bague dans le siège conique. La bague se referme et mord le tube tout le tour : elle scelle contre le tube et contre le siège.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : la bague est de travers, un côté ne touche pas' : 'Trop serrer écrase le tube et fait aussi fuir'; } },
    { titre: 'Mettre la pression', cadre: 'eau', vue: [0, .03, 1], coupe: true, hi: [], reperes: true, texte: 'On met le joint sous pression. On cherche les fuites à l\'écrou.', val: function (s) { return MSG[s.msg] || 'La pression monte'; } }
  ];
  var F = [
    E1(D.mat, { hi: ['tuyau', 'corpsf', 'ecrouf', 'barre', 'etrier'], texte: 'Raccord à évaser : on ouvre le bout du tube à 45°. L\'écrou pince cet évasement contre le nez du raccord. Touche un objet pour voir sa fiche.', val: 'Cuivre mou ; outil à évaser à 45°' }),
    D.couper, D.ebav,
    { titre: 'L\'écrou d\'abord', cadre: 'pieces', hi: ['ecrouf'], texte: 'Glisse l\'écrou à évaser sur le tube AVANT d\'évaser. Après, il ne passe plus.', val: 'Filets de l\'écrou vers le bout du tube' },
    { titre: 'Serrer dans la barre', cadre: 'barre', vue: [.3, .5, 1], hi: ['barre'], texte: 'Place le tube dans le trou de la bonne grosseur. Il dépasse un peu de la barre. Serre les écrous à oreilles.', val: 'Hauteur qui dépasse : selon l\'outil ; à valider' },
    { titre: 'Évaser', cadre: 'barre', vue: [.3, .5, 1], hi: ['etrier'], texte: 'Place l\'étrier et visse lentement. Le cône à 45° ouvre le bout du tube contre la barre.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : le tube dépassait trop peu, l\'évasement est trop court' : 'Visse lentement : le cuivre ne doit pas fendre'; } },
    { titre: 'Vérifier l\'évasement', cadre: 'verifier', vue: [.5, .3, 1], hi: [], texte: 'L\'évasement doit être lisse, rond, sans fissure. Il doit remplir le cône de l\'écrou sans dépasser.',
      val: function (s) { return s.qual === 'mauvais' ? 'Trop court : il ne remplit pas le cône' : 'Fissure ou évasement de travers : on coupe et on recommence'; } },
    { titre: 'Serrer', cadre: 'cle', vue: [.3, .55, 1], hi: ['cle', 'corpsf'], texte: 'Approche le raccord et visse l\'écrou à la main. Une clé tient le raccord, l\'autre serre l\'écrou encore un peu.',
      val: 'Serrage ou couple selon le fabricant ; à valider' },
    { titre: 'Le joint en coupe', cadre: 'jointF', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Vue en coupe. L\'évasement de cuivre est pincé entre le cône de l\'écrou et le nez du raccord. C\'est ce cuivre écrasé qui scelle : pas de joint de caoutchouc.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : l\'évasement trop court n\'est pas pincé' : 'Cône à 45° ; à valider selon le raccord'; } },
    { titre: 'Mettre la pression', cadre: 'eau', vue: [0, .03, 1], coupe: true, hi: [], reperes: true, texte: 'On met le joint sous pression. Sur le gaz, on vérifie à l\'eau savonneuse : des bulles, c\'est une fuite.', val: function (s) { return MSG[s.msg] || 'La pression monte'; } }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: { c: C, f: F }, MSG: MSG, UI: UI });
})(Ventilation3D);
