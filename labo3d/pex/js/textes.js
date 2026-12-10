/* =====================================================================
   Ventilation3D.textes (Raccords PEX 3D) — fiches et étapes des deux méthodes.
   Français du Québec, tutoiement, phrases courtes. Toute valeur chiffrée est
   « à valider » (voir SOURCES.md). Aucun article de code. Seule marque :
   Milwaukee sur l'outil d'expansion, avec l'autorisation de Jérémy.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var MSG = {
    passe: 'La jauge passe sur la bague : le sertissage est bon.',
    bloque: 'La jauge ne passe pas : la bague est mal sertie. On coupe le joint et on recommence avec une bague neuve.',
    etanche: 'Joint étanche : pas une goutte.',
    fuite: 'Ça fuit au bout du tuyau : le joint est à refaire.'
  };
  var FICHES = {
    etabli: { nom: 'Établi — autres raccords pour le PEX', court: 'Établi', en: 'Workbench', role: 'Il existe d\'autres systèmes, qu\'on ne voit pas ici. Le collier en inox à oreille ou à cliquet se serre avec une pince à serrage. Le raccord à pousser s\'enfonce à la main. Le raccord à compression se serre avec un écrou et une olive.',
      val: 'Chaque système a ses bagues et ses outils ; on ne les mélange pas ; à valider selon le fabricant' },
    selle: { nom: 'Selle de support', court: 'Selle', en: 'Pipe saddle', role: 'Tient le tuyau à la bonne hauteur pour travailler. Sur le chantier, le PEX est supporté souvent, car il est mou et il s\'allonge à la chaleur. On laisse du jeu pour la dilatation.',
      val: 'Supports à l\'horizontale : environ aux 800 mm (32 po) ; dilatation : environ 25 mm par 30 m pour chaque 5 °C ; à valider' },
    tuyau: { nom: 'Tuyau PEX 1/2 po', court: 'Tuyau PEX', en: 'PEX tubing', role: 'Polyéthylène réticulé. Il existe trois sortes : PEX-A, PEX-B et PEX-C. Seul le PEX-A reprend bien sa forme après l\'expansion. Le PEX craint le soleil : on le garde à l\'abri des UV. Pour le chauffage, on prend un PEX avec barrière d\'oxygène.',
      val: 'Diamètre extérieur 15,9 mm (5/8 po) ; rayon de courbure minimal : environ 6 à 8 fois le diamètre ; à au moins 450 mm (18 po) d\'un chauffe-eau ; à valider' },
    bague: { nom: 'Bague de cuivre à sertir', court: 'Bague de cuivre', en: 'Copper crimp ring', role: 'Anneau de cuivre noirci. La pince l\'écrase tout le tour et il serre le PEX sur les cannelures du raccord. Une bague sertie ne se réutilise jamais.',
      val: 'Position : 3 à 6 mm (1/8 à 1/4 po) du bout du tuyau ; à valider' },
    raccord: { nom: 'Raccord cannelé en laiton', court: 'Raccord cannelé', en: 'Barbed crimp fitting', role: 'Il entre DANS le tuyau. Les cannelures mordent dans le PEX quand on sertit la bague. Le passage de l\'eau est plus étroit que le tuyau : c\'est le point faible de cette méthode.',
      val: 'Passage dessiné : environ 9,8 mm contre 12,3 mm dans le tuyau ; à valider' },
    pince: { nom: 'Pince à sertir 1/2 po', court: 'Pince à sertir', en: 'Crimp tool', role: 'Longues poignées, mâchoire ronde à la grosseur de la bague. On la place bien à l\'équerre sur la bague et on ferme d\'un seul coup, jusqu\'au bout.',
      val: 'Une mâchoire par grosseur de tuyau ; la pince se règle avec la jauge ; à valider selon le fabricant' },
    jauge: { nom: 'Jauge passe / ne passe pas', court: 'Jauge', en: 'Go / no-go gauge', role: 'Plaque d\'acier avec deux fentes. La fente « passe » doit glisser sur la bague sertie. La fente « ne passe pas » ne doit pas entrer. On vérifie chaque joint.',
      val: 'Si la jauge ne passe pas : on coupe et on refait avec une bague neuve' },
    ciseau: { nom: 'Coupe-tube à PEX', court: 'Coupe-tube à PEX', en: 'PEX cutter', role: 'Ciseau à cliquet. Le tuyau repose dans le berceau et la lame descend un peu à chaque coup de poignée. La coupe doit être d\'équerre, nette, sans bavure.',
      val: 'Pas de scie : elle laisse des bavures et une coupe de travers' },
    ruban: { nom: 'Ruban à mesurer', court: 'Ruban à mesurer', en: 'Tape measure', role: 'On accroche le bout au tuyau et on lit à la marque. On compte la partie du raccord qui entre dans le tuyau.' },
    marqueur: { nom: 'Marqueur', court: 'Marqueur', en: 'Marker', role: 'Fait une marque fine tout le tour, là où on coupe. Le crayon de plomb marque mal sur le PEX.' },
    bagueE: { nom: 'Bague d\'expansion en PEX', court: 'Bague de PEX', en: 'Expansion ring', role: 'Anneau de PEX avec une butée. On la glisse sur le tuyau jusqu\'à la butée. Elle est expansée avec le tuyau, puis elle se resserre avec lui sur le raccord.',
      val: 'Une bague par joint ; on ne la réutilise pas' },
    raccordE: { nom: 'Raccord à expansion', court: 'Raccord à expansion', en: 'Expansion fitting', role: 'En laiton ou en polymère. Il est plus gros que l\'intérieur du tuyau : on doit expanser le tuyau pour l\'entrer. Le passage de l\'eau est presque au plein diamètre.',
      val: 'Passage dessiné : environ 11,7 mm contre 12,3 mm dans le tuyau ; à valider' },
    expanseur: { nom: 'Outil d\'expansion à batterie', court: 'Outil d\'expansion', en: 'Expansion tool', role: 'Il ouvre la tête à segments à chaque coup de gâchette. On pousse l\'outil un peu plus loin à chaque coup. Sur les outils récents, la tête tourne toute seule entre les coups.',
      val: 'Seulement sur du PEX-A, ou un système prévu pour l\'expansion ; à valider selon le fabricant' },
    tete: { nom: 'Tête d\'expansion 1/2 po', court: 'Tête à segments', en: 'Expander head', role: 'Six segments d\'acier qui s\'écartent. On prend la tête de la grosseur du tuyau. Elle doit rester propre et un peu graissée.',
      val: 'Nombre de coups pour du 1/2 po : environ 4 à 6 ; à valider selon l\'outil' }
  };
  var S = [
    { titre: 'Le matériel', cadre: 'tout', hi: ['tuyau', 'bague', 'raccord', 'pince', 'jauge', 'ciseau', 'ruban'],
      texte: 'Sertissage : une bague de cuivre écrase le PEX sur un raccord cannelé. Il faut le tuyau, la bague, le raccord, la pince à sertir et la jauge. Touche un objet pour voir sa fiche.',
      val: 'Tuyau PEX 1/2 po ; bague de cuivre 1/2 po ; raccord cannelé en laiton' },
    { titre: 'Mesurer', cadre: 'mesurer', vue: [0, .45, 1], hi: ['ruban', 'marqueur'],
      texte: 'Accroche le ruban au bout du tuyau. Lis la longueur. Fais une marque fine au marqueur, tout le tour.',
      val: 'Compte la partie du raccord qui entre dans le tuyau' },
    { titre: 'Couper', cadre: 'couper', hi: ['ciseau'],
      texte: 'Place le tuyau dans le berceau du coupe-tube, la lame sur la marque. Serre la poignée plusieurs fois : la lame descend à chaque coup. La coupe doit être d\'équerre et nette.',
      val: 'Coupe de travers = joint qui fuit' },
    { titre: 'La bague', cadre: 'bague', hi: ['bague'],
      texte: 'Glisse la bague de cuivre sur le tuyau AVANT le raccord. Recule-la un peu : elle attend là.',
      val: 'Bague neuve à chaque joint' },
    { titre: 'Le raccord', cadre: 'bague', hi: ['raccord'],
      texte: 'Enfonce le raccord dans le tuyau jusqu\'à l\'épaulement. Le tuyau doit toucher l\'épaulement tout le tour. Si on voit un espace, ce n\'est pas assez enfoncé.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : le tuyau n\'est pas rendu à l\'épaulement' : 'Le tuyau touche l\'épaulement'; } },
    { titre: 'Placer la bague', cadre: 'verifier', hi: ['bague'],
      texte: 'Ramène la bague près du bout du tuyau. Elle doit être par-dessus les cannelures, bien droite.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : bague trop près du bout et de travers' : 'Bague à 3 à 6 mm (1/8 à 1/4 po) du bout du tuyau ; à valider'; } },
    { titre: 'Sertir', cadre: 'sertir', hi: ['pince'],
      texte: 'Ouvre la pince et place la mâchoire sur la bague, bien à l\'équerre. Ferme d\'un seul coup, jusqu\'au bout. La bague rétrécit et serre le PEX sur les cannelures.',
      val: 'Un seul coup par bague ; ne jamais sertir deux fois' },
    { titre: 'Vérifier', cadre: 'verifier', hi: ['jauge'],
      texte: 'Glisse la fente « passe » de la jauge sur la bague. Elle doit passer sans forcer. On vérifie chaque joint.',
      val: function (s) { return MSG[s.msg] || 'La jauge arrive sur la bague'; } },
    { titre: 'Le joint en coupe', cadre: 'joint', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Vue en coupe. La bague écrase le PEX dans les cannelures du raccord : c\'est ça qui fait l\'étanchéité. Regarde le passage de l\'eau : il est plus étroit dans le raccord que dans le tuyau.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : bague de travers et mal serrée ; le PEX ne remplit pas les cannelures' : 'Passage : environ 9,8 mm dans le raccord ; 12,3 mm dans le tuyau ; à valider'; } },
    { titre: 'Mettre l\'eau', cadre: 'eau', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'On ouvre l\'eau. Elle passe dans le tuyau, puis dans le raccord, plus étroit. On regarde le joint : pas une goutte.',
      val: function (s) { return MSG[s.msg] || 'L\'eau arrive'; } }
  ];
  var EX = [
    { titre: 'Le matériel', cadre: 'tout', hi: ['tuyau', 'bagueE', 'raccordE', 'expanseur', 'ciseau', 'ruban'],
      texte: 'Expansion : on agrandit le tuyau PEX-A et sa bague, on entre le raccord, et le tuyau se resserre tout seul. Il faut le tuyau PEX-A, la bague de PEX, le raccord à expansion et l\'outil d\'expansion.',
      val: 'Seulement sur du PEX-A, ou un système prévu pour l\'expansion ; à valider' },
    { titre: 'Mesurer', cadre: 'mesurer', vue: [0, .45, 1], hi: ['ruban', 'marqueur'],
      texte: 'Accroche le ruban au bout du tuyau. Lis la longueur. Fais une marque fine au marqueur, tout le tour.',
      val: 'Compte la partie du raccord qui entre dans le tuyau' },
    { titre: 'Couper', cadre: 'couper', hi: ['ciseau'],
      texte: 'Place le tuyau dans le berceau du coupe-tube, la lame sur la marque. Serre la poignée plusieurs fois. La coupe doit être d\'équerre et nette.',
      val: 'Coupe de travers = joint qui fuit' },
    { titre: 'La bague', cadre: 'bague', hi: ['bagueE'],
      texte: 'Glisse la bague de PEX sur le bout du tuyau. Pousse-la jusqu\'à sa butée : le bout du tuyau touche la butée.',
      val: 'Bague neuve à chaque joint' },
    { titre: 'Expanser', cadre: 'expanser', vue: [.2, 1, .5], hi: ['expanseur', 'tete'],
      texte: 'Entre la tête de l\'outil dans le tuyau. Donne plusieurs coups, en poussant un peu plus loin à chaque coup. La tête tourne un peu entre les coups, pour ne pas marquer le tuyau. Sur les outils récents, elle tourne toute seule.',
      val: 'Environ 4 à 6 coups pour du 1/2 po ; à valider selon l\'outil' },
    { titre: 'Le raccord', cadre: 'bague', hi: ['raccordE'],
      texte: 'Vite, entre le raccord à fond : la bague doit toucher l\'épaulement. Le tuyau commence déjà à se resserrer. Tiens le raccord en place quelques secondes.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : le raccord n\'est pas entré à fond avant le resserrement' : 'La bague touche l\'épaulement du raccord'; } },
    { titre: 'Le resserrement', cadre: 'joint', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Vue en coupe. Le PEX-A a une mémoire de forme : le tuyau et la bague reprennent leur grosseur et serrent le raccord tout seuls. Au froid, c\'est plus lent. Regarde le passage de l\'eau : presque le plein diamètre.',
      val: function (s) { return s.r < .97 ? 'Le tuyau se resserre… ' + Math.round(s.r * 100) + ' %' : s.qual === 'mauvais' ? 'Mauvais joint : le tuyau s\'est resserré avant que le raccord soit à fond' : 'Passage : environ 11,7 mm dans le raccord ; 12,3 mm dans le tuyau ; à valider'; } },
    { titre: 'Vérifier', cadre: 'verifier', hi: ['bagueE', 'raccordE'],
      texte: 'Regarde le joint. La bague touche l\'épaulement tout le tour. On attend avant de mettre la pression, plus longtemps au froid.',
      val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : on voit un espace entre la bague et l\'épaulement' : 'Temps d\'attente avant la pression ; à valider selon le fabricant et la température'; } },
    { titre: 'Mettre l\'eau', cadre: 'eau', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'On ouvre l\'eau. Elle passe presque au plein diamètre dans le raccord. On regarde le joint : pas une goutte.',
      val: function (s) { return MSG[s.msg] || 'L\'eau arrive'; } }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: { s: S, e: EX }, MSG: MSG });
})(Ventilation3D);
