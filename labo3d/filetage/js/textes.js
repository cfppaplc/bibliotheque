/* =====================================================================
   Ventilation3D.textes (Filetage de l'acier 3D) — fiches, étapes et pastille.
   Français du Québec, tutoiement, phrases courtes. Toute valeur chiffrée est
   « à valider » (voir SOURCES.md). Aucun article de code. Aucune marque.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var MSG = {
    etanche: 'Joint étanche : pas une goutte.',
    fuite: 'Ça fuit à l\'entrée du manchon : on démonte, on nettoie et on refait le joint.',
    oubli: 'Mauvais joint : on a oublié la pâte. Les creux entre les filets restent vides.'
  };
  var UI = {
    methodes: [{ id: 'f', nom: 'Filetage', sous: 'acier noir 3/4 po, filets coniques', etiquette: 'Acier · filetage',
      defaut: 'Joint fileté terminé. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » montre les filets coincés et la pâte dans les creux.' }],
    quals: [{ id: 'bon', nom: 'Bon joint', titre: 'Pâte, filets propres, bien serré' },
            { id: 'sanspate', nom: 'Sans pâte', titre: 'On a oublié la pâte à joint' },
            { id: 'lache', nom: 'Pas assez serré', titre: 'Serré à la main seulement' }],
    iCoupe: { f: 8 },
    eau: ['Mettre la pression', 'Retirer la pression'], eauTitre: 'Mettre l\'eau sous pression dans le joint'
  };
  var FICHES = {
    etabli: { nom: 'Établi — essai d\'étanchéité', court: 'Établi', en: 'Workbench', role: 'Sur le gaz, on vérifie chaque joint avec de l\'eau savonneuse : des bulles = une fuite. On ne cherche jamais une fuite de gaz avec une flamme.',
      val: 'Pression et durée de l\'essai selon le réseau ; à valider' },
    selle: { nom: 'Selle de support', court: 'Selle', en: 'Pipe stand', role: 'Tient le bout du tuyau à la bonne hauteur.' },
    etau: { nom: 'Étau à chaîne', court: 'Étau à chaîne', en: 'Chain vise', role: 'Le tuyau repose dans le V denté et la chaîne le serre par-dessus. Il ne doit pas tourner quand on file ou quand on serre.' },
    tuyau: { nom: 'Tuyau d\'acier noir 3/4 po', court: 'Tuyau d\'acier', en: 'Black steel pipe', role: 'Pour le gaz et le chauffage. Les filets sont coniques : plus on visse, plus ils se coincent.',
      val: 'Diamètre extérieur 26,7 mm ; 14 filets au pouce ; à valider' },
    raccord: { nom: 'Manchon de fonte malléable', court: 'Manchon', en: 'Malleable coupling', role: 'Filets coniques à l\'intérieur. Le tuyau entre d\'environ 13 à 14 mm une fois serré.',
      val: 'Engagement 3/4 po : environ 1/2 po (13 mm) ; à valider' },
    filiere: { nom: 'Filière à cliquet', court: 'Filière', en: 'Ratchet die', role: 'La tête porte quatre coussinets d\'acier qui taillent le filet. Le cliquet permet de tourner par petits coups. On arrête quand le bout du tuyau affleure la face des coussinets.',
      val: 'Une fileteuse portative fait le même travail au moteur ; longueur de filet à valider' },
    huile: { nom: 'Huile de coupe', court: 'Huile de coupe', en: 'Cutting oil', role: 'On en met avant et pendant le filetage. Elle refroidit les coussinets et donne un filet propre.' },
    pate: { nom: 'Pâte à joint', court: 'Pâte à joint', en: 'Pipe dope', role: 'Elle remplit les petits creux qui restent entre les filets. On la met sur le filet mâle seulement, pas sur les deux premiers filets.',
      val: 'Pâte homologuée pour le gaz ; ou ruban PTFE, 3 ou 4 tours dans le sens des aiguilles ; à valider' },
    cle: { nom: 'Clés à tuyau', court: 'Clé à tuyau', en: 'Pipe wrench', role: 'Une clé tient, l\'autre serre. Les mâchoires dentées mordent mieux quand on tire vers l\'ouverture du crochet.' },
    coupetube: { nom: 'Coupe-tube à acier', court: 'Coupe-tube', en: 'Pipe cutter', role: 'La molette entaille l\'acier pendant que les galets tiennent le tuyau. Coupe d\'équerre, mais elle laisse une grosse bavure intérieure.' },
    alesoir: { nom: 'Alésoir conique', court: 'Alésoir', en: 'Pipe reamer', role: 'Enlève la bavure intérieure laissée par le coupe-tube. Elle freine le débit et accroche la saleté.' },
    linge: { nom: 'Chiffon', court: 'Chiffon', en: 'Rag', role: 'Enlève l\'huile et les copeaux du filet avant la pâte.' },
    ruban: { nom: 'Ruban à mesurer', court: 'Ruban à mesurer', en: 'Tape measure', role: 'On ajoute à la mesure la partie qui entre dans chaque raccord.' },
    marqueur: { nom: 'Marqueur', court: 'Marqueur', en: 'Marker', role: 'Fait la marque de coupe.' }
  };
  var ET = [
    { titre: 'Le matériel', cadre: 'tout', hi: ['tuyau', 'raccord', 'filiere', 'cle', 'etau', 'pate'],
      texte: 'Filetage de l\'acier : on taille un filet conique au bout du tuyau, puis on le visse dans un raccord avec de la pâte. Touche un objet pour voir sa fiche.',
      val: 'Lunettes et gants ; copeaux coupants ; à valider' },
    { titre: 'Mesurer', cadre: 'mesurer', vue: [0, .45, 1], hi: ['ruban', 'marqueur'],
      texte: 'Mesure de face à face, puis ajoute la partie qui entre dans chaque raccord. Fais une marque de coupe.',
      val: 'Engagement 3/4 po : environ 1/2 po (13 mm) par raccord ; à valider' },
    { titre: 'Couper', cadre: 'couper', hi: ['coupetube', 'etau'],
      texte: 'Le tuyau est serré dans l\'étau à chaîne. Place la molette sur la marque et tourne en serrant un peu à chaque tour.',
      val: 'Coupe d\'équerre, sinon le filet part de travers' },
    { titre: 'Aléser', cadre: 'aleser', vue: [.6, .3, 1], hi: ['alesoir'],
      texte: 'Enlève la bavure à l\'intérieur avec l\'alésoir conique. Elle freine le débit et accroche la saleté.',
      val: 'Intérieur lisse, sans arête' },
    { titre: 'Fileter', cadre: 'fileter', vue: [.45, .5, 1], hi: ['huile', 'filiere'],
      texte: 'Mets de l\'huile de coupe. Pousse la filière sur le bout et tourne au cliquet. Remets de l\'huile pendant le travail. Arrête quand le bout du tuyau affleure la face des coussinets.',
      val: function (s) { return 'Filet : ' + Math.round(s.Lc) + ' mm ; environ 10 filets pour 3/4 po ; à valider'; } },
    { titre: 'Nettoyer le filet', cadre: 'nettoyer', hi: ['linge'],
      texte: 'Essuie l\'huile et les copeaux. Regarde le filet : pas de dent cassée ni écrasée.',
      val: 'Filet abîmé = joint qui fuit : on recoupe' },
    { titre: 'Pâte ou ruban', cadre: 'nettoyer', hi: ['pate'],
      texte: 'Étends la pâte sur le filet mâle, dans le sens du filet. Laisse les deux premiers filets propres.',
      val: function (s) { return s.qual === 'sanspate' ? MSG.oubli : 'Ou ruban PTFE : 3 ou 4 tours dans le sens des aiguilles, vu du bout ; à valider'; } },
    { titre: 'Serrer', cadre: 'serrer', vue: [.3, .55, 1], hi: ['raccord', 'cle'],
      texte: 'Visse le raccord à la main jusqu\'au bout. Ensuite, une clé tient le tuyau et l\'autre serre le raccord. Les filets coniques se coincent.',
      val: function (s) { return s.qual === 'lache' ? 'Mauvais joint : serré à la main seulement' : 'Environ 2 à 3 tours à la clé après le serrage à la main ; à valider'; } },
    { titre: 'Le joint en coupe', cadre: 'joint', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'Vue en coupe. Les filets sont coniques : en serrant, ils se coincent l\'un dans l\'autre. Il reste un petit creux en spirale au fond des filets. La pâte le remplit : c\'est ça qui scelle.',
      val: function (s) { return s.qual === 'sanspate' ? 'Mauvais joint : creux vides, le gaz suit la spirale' : s.qual === 'lache' ? 'Mauvais joint : les filets ne se coincent pas assez' : 'Jeu entre les filets dessiné : environ 0,3 mm ; à valider'; } },
    { titre: 'Mettre la pression', cadre: 'eau', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
      texte: 'On met la pression. Sur le gaz, on vérifie chaque joint à l\'eau savonneuse : des bulles, c\'est une fuite.',
      val: function (s) { return MSG[s.msg] || 'La pression monte'; } }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: { f: ET }, MSG: MSG, UI: UI });
})(Ventilation3D);
