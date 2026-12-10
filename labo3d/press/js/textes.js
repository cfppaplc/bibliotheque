/* =====================================================================
   Ventilation3D.textes (Sertissage du cuivre 3D) — fiches, étapes et pastille.
   Français du Québec, tutoiement, phrases courtes. Toute valeur chiffrée est
   « à valider » (voir SOURCES.md). Aucun article de code. Seule marque :
   Milwaukee (sertisseuse, coupe-tube), avec l'autorisation de Jérémy.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var MSG = {
    etanche: 'Joint étanche : pas une goutte.',
    fuite: 'Ça fuit à l\'entrée du raccord : le joint est à refaire.',
    oubli: 'Mauvais joint : on a oublié de sertir ce raccord. Rien ne le tient, sauf le joint torique.'
  };
  var UI = {
    methodes: [{ id: 'p', nom: 'Sertissage', sous: 'raccord à sertir, cuivre 3/4 po', etiquette: 'Cuivre · sertissage',
      defaut: 'Joint serti terminé. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » montre le joint torique écrasé dans le raccord.' }],
    quals: [{ id: 'bon', nom: 'Bon joint', titre: 'Joint bien fait' },
            { id: 'court', nom: 'Pas emboîté', titre: 'Le tuyau n\'est pas entré jusqu\'à la marque' },
            { id: 'nonserti', nom: 'Non serti', titre: 'On a oublié de sertir le raccord' }],
    iCoupe: { p: 10 }
  };
  var FICHES = {
    etabli: { nom: 'Établi — avantages et limites du sertissage', court: 'Établi', en: 'Workbench', role: 'Pas de flamme : pas de permis de travail à chaud, pas de risque de feu. C\'est rapide, même dans un tuyau mouillé. Mais le joint torique a des limites de température et de produits. Et les outils coûtent cher.',
      val: 'Température et produits permis pour le joint EPDM ; prix de la sertisseuse et des mâchoires ; à valider selon le fabricant' },
    selle: { nom: 'Selle de support', court: 'Selle', en: 'Pipe saddle', role: 'Tient le tuyau à la bonne hauteur pour travailler. Le tuyau doit être bien droit dans le raccord.' },
    tuyau: { nom: 'Tuyau de cuivre 3/4 po', court: 'Tuyau de cuivre', en: 'Copper tube', role: 'Tuyau rigide de type L. Le bout doit être coupé d\'équerre, ébavuré et propre. Pas besoin de flux ni de soudure.',
      val: 'Diamètre extérieur 22,2 mm (7/8 po) ; paroi 1,14 mm ; à valider' },
    raccord: { nom: 'Raccord à sertir', court: 'Raccord à sertir', en: 'Press fitting', role: 'Manchon de cuivre avec un bourrelet à chaque bout. Le joint torique est caché dans le bourrelet. La sertisseuse écrase le bourrelet et le cuivre autour du tuyau.',
      val: 'Profondeur d\'emboîtement 3/4 po : environ 22 mm (7/8 po) ; à valider sur le raccord' },
    joint: { nom: 'Joint torique EPDM', court: 'Joint torique', en: 'EPDM O-ring', role: 'Anneau de caoutchouc noir dans la gorge du bourrelet. Écrasé contre le tuyau, il fait l\'étanchéité. S\'il est coupé ou sorti de sa gorge, le joint fuit.',
      val: 'EPDM : eau potable et chauffage ; température maximale ; à valider selon le fabricant' },
    sertisseuse: { nom: 'Sertisseuse à batterie', court: 'Sertisseuse', en: 'Press tool', role: 'On appuie sur la gâchette : l\'outil fait un cycle complet et s\'arrête tout seul quand le raccord est serti. On ne relâche pas au milieu.',
      val: 'Un seul cycle par raccord ; entretien et calibration ; à valider selon le fabricant' },
    machoire: { nom: 'Mâchoire 3/4 po', court: 'Mâchoire', en: 'Press jaw', role: 'Deux demi-lunes d\'acier qui se referment sur le bourrelet. Une mâchoire par grosseur de tuyau. On la place bien à l\'équerre sur le raccord.',
      val: 'Profil de mâchoire compatible avec le raccord ; à valider' },
    gabarit: { nom: 'Gabarit de profondeur', court: 'Gabarit de profondeur', en: 'Insertion depth gauge', role: 'On le glisse sur le bout du tuyau jusqu\'à la butée. On trace la marque au bord du gabarit. Après le sertissage, la marque doit rester visible à l\'entrée du raccord.' },
    coupetube: { nom: 'Coupe-tube à molette', court: 'Coupe-tube', en: 'Tubing cutter', role: 'La molette entaille le cuivre pendant que deux galets tiennent le tuyau. On tourne en serrant un peu à chaque tour. La coupe sort d\'équerre.' },
    alesoir: { nom: 'Ébavureur', court: 'Ébavureur', en: 'Deburring tool', role: 'Enlève la bavure à l\'intérieur et à l\'extérieur du bout. Une bavure dehors peut couper le joint torique quand on emboîte.' },
    emeri: { nom: 'Toile d\'émeri', court: 'Toile d\'émeri', en: 'Emery cloth', role: 'Nettoie le bout du tuyau : saleté, peinture, oxyde. Le joint torique doit appuyer sur un cuivre propre et lisse.' },
    ruban: { nom: 'Ruban à mesurer', court: 'Ruban à mesurer', en: 'Tape measure', role: 'On accroche le bout au tuyau et on lit à la marque. On compte la partie qui entre dans le raccord.' },
    marqueur: { nom: 'Marqueur', court: 'Marqueur', en: 'Marker', role: 'Fait la marque de coupe et la marque de profondeur d\'emboîtement, tout le tour du tuyau.' }
  };
  var P = [
    { titre: 'Le matériel', cadre: 'tout', hi: ['tuyau', 'raccord', 'sertisseuse', 'coupetube', 'gabarit', 'ruban'],
      texte: 'Sertissage du cuivre : un raccord avec un joint torique, écrasé par une sertisseuse. Pas de flamme, pas de soudure. Touche un objet pour voir sa fiche.',
      val: 'Tuyau de cuivre 3/4 po type L ; raccord à sertir 3/4 po ; mâchoire 3/4 po' },
    { titre: 'Mesurer', cadre: 'mesurer', vue: [0, .45, 1], hi: ['ruban', 'marqueur'],
      texte: 'Accroche le ruban au bout du tuyau. Lis la longueur. Fais une marque fine au marqueur.',
      val: 'Compte la partie du tuyau qui entre dans le raccord' },
    { titre: 'Couper', cadre: 'couper', hi: ['coupetube'],
      texte: 'Place la molette sur la marque. Tourne autour du tuyau en serrant un peu à chaque tour. La coupe doit être d\'équerre.',
      val: 'Pas de scie : elle laisse une coupe de travers et des bavures' },
    { titre: 'Ébavurer', cadre: 'ebavurer', vue: [.6, .3, 1], hi: ['alesoir'],
      texte: 'Enlève la bavure à l\'intérieur et à l\'extérieur du bout. Une bavure peut couper le joint torique quand tu emboîtes.',
      val: 'Bout lisse, sans arête coupante' },
    { titre: 'Nettoyer', cadre: 'nettoyer', hi: ['emeri'],
      texte: 'Frotte le bout du tuyau avec la toile d\'émeri. Enlève la saleté et l\'oxyde. Le joint torique doit appuyer sur un cuivre propre.',
      val: 'Pas de flux ni de graisse, sauf si le fabricant le permet ; à valider' },
    { titre: 'Marquer la profondeur', cadre: 'marquer', hi: ['gabarit', 'marqueur'],
      texte: 'Glisse le gabarit sur le bout du tuyau. Trace la marque d\'emboîtement tout le tour, au bord du gabarit.',
      val: 'Profondeur 3/4 po : environ 22 mm (7/8 po) ; à valider sur le raccord' },
    { titre: 'Emboîter jusqu\'à la marque', cadre: 'emboiter', hi: ['raccord'],
      texte: 'Pousse le raccord sur le tuyau en tournant un peu, jusqu\'à la butée. L\'entrée du raccord arrive à la marque.',
      val: function (s) { return s.qual === 'court' ? 'Mauvais joint : le raccord s\'arrête loin de la marque' : 'L\'entrée du raccord touche la marque'; } },
    { titre: 'Placer la mâchoire', cadre: 'machoire', hi: ['machoire', 'sertisseuse'],
      texte: 'Ouvre la mâchoire et place-la sur le bourrelet du raccord. Elle doit être bien à l\'équerre avec le tuyau.',
      val: 'Mâchoire de la bonne grosseur et propre' },
    { titre: 'Sertir', cadre: 'sertir', vue: [.15, .35, 1], hi: ['sertisseuse'],
      texte: 'Appuie sur la gâchette et garde-la enfoncée. L\'outil fait un seul cycle, jusqu\'au bout, puis il s\'arrête. Le bourrelet et le cuivre sont écrasés tout le tour.',
      val: function (s) { return s.qual === 'nonserti' ? MSG.oubli : 'Un seul cycle ; ne jamais sertir deux fois le même raccord'; } },
    { titre: 'Vérifier', cadre: 'verifier', hi: [],
      texte: 'La marque doit être visible juste à l\'entrée du raccord. L\'empreinte de la mâchoire doit faire le tour du bourrelet.',
      val: function (s) { return s.qual === 'court' ? 'Mauvais joint : la marque est loin de l\'entrée du raccord' : s.qual === 'nonserti' ? 'Mauvais joint : pas d\'empreinte, le repère « non serti » est encore là' : 'Marque visible ; empreinte tout le tour'; } },
    { titre: 'Le joint en coupe', cadre: 'joint', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Vue en coupe. Le joint torique est écrasé entre le bourrelet et le tuyau : c\'est lui qui fait l\'étanchéité. Le cuivre du raccord et du tuyau est serti tout le tour : c\'est ça qui tient le tuyau. Le passage de l\'eau reste presque plein.',
      val: function (s) { return s.qual === 'court' ? 'Mauvais joint : le tuyau entre à peine ; le joint torique touche presque le bout' : s.qual === 'nonserti' ? 'Mauvais joint : le joint torique n\'est pas écrasé ; rien ne tient le tuyau' : 'Écrasement du cuivre dessiné : environ 0,55 mm ; à valider'; } },
    { titre: 'Mettre l\'eau', cadre: 'eau', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'On ouvre l\'eau. Elle passe presque au plein diamètre dans le raccord. On regarde le joint : il ne doit pas couler une goutte.',
      val: function (s) { return MSG[s.msg] || 'L\'eau arrive'; } }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: { p: P }, MSG: MSG, UI: UI });
})(Ventilation3D);
