/* =====================================================================
   Ventilation3D.textes — Visseuse à chocs 3D : fiches (une par composant),
   étapes guidées et tableau comparatif. Mots simples, phrases courtes.
   Toute valeur chiffrée porte « à valider » (voir SOURCES.md).
   Étape : { titre, texte, outil ('deux' | 'f' | 'b'), coupe, marche,
   vis ('libre' | 'force'), lent (vitesse de l'animation), cadre, vue,
   hi (composants nommés), val (texte ou fonction de l'état), tableau }.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var AV = 'à valider sur la fiche du modèle';

  var FICHES = {
    coque: { nom: 'Coque', en: 'housing', court: 'Coque',
      role: "Deux demi-coques de plastique vissées ensemble. Elles tiennent le moteur, le réducteur et l'électronique à leur place. Le caoutchouc noir protège l'outil des chocs et améliore la prise en main. Les fentes à l'arrière laissent passer l'air qui refroidit le moteur : ne les bouche pas." },
    pile: { nom: 'Pile M18 (18 volts)', en: 'battery pack', court: 'Pile 18 V',
      role: "Elle se glisse sous la poignée et se verrouille. À l'intérieur : cinq petites piles rondes au lithium-ion branchées une à la suite de l'autre. La même pile va sur les deux outils.",
      val: "Enlève la pile avant de changer d'embout ou de ranger l'outil." },
    gachette: { nom: 'Gâchette à vitesse variable', en: 'variable speed trigger', court: 'Gâchette',
      role: "Plus tu appuies, plus l'outil tourne vite. Sur le modèle à balais, l'interrupteur dose lui-même le courant envoyé au moteur. Sur le modèle sans balais, il envoie seulement un signal à la carte électronique." },
    inverseur: { nom: 'Inverseur de sens', en: 'forward / reverse switch', court: 'Inverseur de sens',
      role: "Poussé d'un côté : visser. De l'autre : dévisser. Au centre : la gâchette est bloquée. Mets-le au centre quand tu transportes l'outil." },
    del: { nom: 'Lumière DEL', en: 'LED light', court: 'Lumière DEL',
      role: "S'allume dès que tu touches la gâchette pour éclairer la vis." },
    crochet: { nom: 'Crochet de ceinture', en: 'belt clip', court: 'Crochet de ceinture',
      role: "Pour accrocher l'outil à ta ceinture ou à ta poche. Il se visse d'un côté ou de l'autre du pied." },
    mandrin: { nom: 'Mandrin hexagonal 1/4 po', en: '1/4 in. hex quick-change chuck', court: 'Mandrin 1/4 po',
      role: "Tire la bague vers l'avant, entre l'embout, relâche : une bille le retient. Il accepte seulement les embouts à tige hexagonale de 1/4 po." },
    embout: { nom: 'Embout « à chocs »', en: 'impact-rated bit', court: 'Embout à chocs',
      role: "Un embout ordinaire peut casser sous les coups. Prends un embout marqué « à chocs » (impact) : son acier plie un peu au lieu d'éclater. Ici, une pointe carrée." },
    enclume: { nom: 'Enclume (2 oreilles)', en: 'anvil', court: 'Enclume',
      role: "La pièce qui reçoit les coups. Elle fait corps avec le mandrin. Ses deux oreilles sont frappées par les deux griffes du marteau." },
    marteau: { nom: 'Marteau (2 griffes)', en: 'hammer', court: 'Marteau',
      role: "Un bloc d'acier lourd qui tourne avec l'arbre. Quand la vis force, il recule, saute par-dessus les oreilles de l'enclume, puis le ressort le relance : ses deux griffes frappent. Deux billes le guident dans les rainures en V de l'arbre." },
    ressort: { nom: 'Ressort du marteau', en: 'hammer spring', court: 'Ressort',
      role: "Il pousse le marteau vers l'enclume. Quand le marteau recule, le ressort se comprime et emmagasine de l'énergie. Il la redonne d'un coup : c'est le choc." },
    arbre: { nom: 'Arbre à cames (rainures en V)', en: 'cam shaft', court: 'Arbre à cames',
      role: "Il porte les trois satellites du réducteur et entraîne le marteau. Ses deux rainures en V font reculer le marteau quand la vis force : les billes montent dans le V." },
    reducteur: { nom: 'Réducteur planétaire', en: 'planetary gear set', court: 'Réducteur planétaire',
      role: "Le petit engrenage au bout du moteur (le planétaire) fait rouler trois satellites dans une couronne fixe. Résultat : la sortie tourne moins vite que le moteur, mais avec beaucoup plus de force." },
    ventilateur: { nom: 'Ventilateur', en: 'cooling fan', court: 'Ventilateur',
      role: "Fixé sur l'arbre du moteur. Il aspire l'air par les fentes de la coque pour refroidir le moteur." },
    aimants: { nom: 'Stator : aimants permanents', en: 'field magnets (stator)', court: 'Aimants (stator)',
      role: "Dans un moteur à balais, la partie fixe est simple : deux aimants collés dans une carcasse d'acier. Ils ne bougent pas. C'est l'induit, au centre, qui tourne." },
    induit: { nom: 'Induit (rotor bobiné)', en: 'armature', court: 'Induit',
      role: "La partie qui tourne. Du fil de cuivre est enroulé dans ses fentes. Quand le courant passe dans une bobine, elle devient un aimant et les aimants fixes la font tourner." },
    collecteur: { nom: 'Collecteur', en: 'commutator', court: 'Collecteur',
      role: "Un anneau de lames de cuivre au bout de l'induit. Chaque lame est reliée à une bobine. En tournant, il change la bobine alimentée : c'est ce qui garde le moteur en rotation." },
    balais: { nom: 'Balais de carbone', en: 'carbon brushes', court: 'Balais de carbone',
      role: "Deux blocs de carbone poussés par des ressorts. Ils frottent sur le collecteur pour amener le courant à l'induit qui tourne. Ce frottement fait des étincelles et de la chaleur, et les balais s'usent." },
    stator: { nom: 'Stator : bobines fixes', en: 'stator windings', court: 'Bobines (stator)',
      role: "Dans un moteur sans balais, les bobines de cuivre ne tournent pas. La carte les allume chacune leur tour : le champ magnétique tourne autour du rotor et l'entraîne." },
    rotor: { nom: 'Rotor à aimants permanents', en: 'permanent magnet rotor', court: 'Rotor (aimants)',
      role: "La partie qui tourne porte seulement des aimants. Aucun fil n'y est branché : pas besoin de balais ni de collecteur. Rien ne frotte, sauf les roulements." },
    capteurs: { nom: 'Carte des capteurs', en: 'Hall sensor board', court: 'Capteurs',
      role: "Trois petits capteurs sentent passer les aimants du rotor. Ils disent à la carte électronique où le rotor est rendu, pour qu'elle allume la bonne bobine au bon moment." },
    carte: { nom: 'Carte électronique', en: 'electronic control board', court: 'Carte électronique',
      role: "Le cerveau du moteur sans balais. Elle lit la gâchette et les capteurs, puis envoie le courant de la pile dans les bobines, une après l'autre. Elle protège aussi l'outil et la pile contre la surcharge." },
    selecteur: { nom: 'Sélecteur de modes', en: 'drive mode selector', court: 'Sélecteur de modes',
      role: "Un bouton à la base de l'outil. Il limite la vitesse et la force selon le travail : petites vis, grosses vis, vis autoperceuses.", val: 'Nombre de modes : ' + AV + '.' }
  };

  var TABLEAU = {
    titre: 'FUEL (sans balais) contre à balais',
    tetes: ['', 'M18 FUEL (sans balais)', 'M18 à balais'],
    lignes: [
      ['Couple', 'environ 2 000 lb-po', 'environ 1 500 lb-po'],
      ['Vitesse à vide', '0 à 3 900 tr/min', '0 à 2 750 tr/min'],
      ['Coups par minute', '0 à 4 400', '0 à 3 450'],
      ['Longueur de la tête', 'environ 4,5 po', 'environ 5,5 po'],
      ['Entretien du moteur', 'aucun balai', 'balais qui s\'usent']
    ],
    note: 'Chiffres ' + AV + '.'
  };

  function coups(s) { return 'Coups donnés (animation au ralenti) : FUEL ' + s.coupsF + ' · à balais ' + s.coupsB; }

  var ETAPES = [
    { titre: 'Les deux outils', outil: 'deux', coupe: false, marche: false, vis: 'libre',
      texte: "Deux visseuses à chocs de 18 volts. À gauche, la M18 FUEL : moteur sans balais (brushless). À droite, la M18 à moteur à balais. De l'extérieur, elles se ressemblent. Regarde la tête : celle de la FUEL est plus courte.",
      hi: ['mandrin', 'pile'] },
    { titre: 'La pile et la gâchette', outil: 'deux', coupe: true, marche: false, vis: 'libre', cadre: 'bas',
      texte: "La même pile de 18 volts se glisse sous les deux poignées. La gâchette dose la vitesse : plus tu appuies, plus ça tourne vite. Au-dessus, l'inverseur choisit le sens : visser ou dévisser.",
      hi: ['pile', 'gachette', 'inverseur', 'carte'] },
    { titre: 'Le moteur à balais', outil: 'b', coupe: true, marche: true, vis: 'libre', lent: .3, cadre: 'b_moteur',
      texte: "Les aimants sont fixes, collés dans la carcasse. Au centre tourne l'induit, bobiné de fil de cuivre. Le courant doit se rendre à une pièce qui tourne : deux balais de carbone frottent sur le collecteur, un anneau de lames de cuivre.",
      hi: ['aimants', 'induit', 'collecteur', 'balais'] },
    { titre: "Ce qui s'use", outil: 'b', coupe: true, marche: true, vis: 'libre', lent: .5, cadre: 'b_balais',
      texte: "Les balais frottent sans arrêt sur le collecteur. Ce frottement fait de petites étincelles et de la chaleur. Une partie de l'énergie de la pile est perdue. Avec le temps, les balais raccourcissent : il faut les remplacer.",
      val: "Signes de balais usés : étincelles plus fortes, odeur de chaud, moteur qui manque de force.",
      hi: ['balais', 'collecteur'] },
    { titre: 'Le moteur sans balais', outil: 'f', coupe: true, marche: true, vis: 'libre', lent: .22, cadre: 'f_moteur', vue: [-.55, .3, 1],
      texte: "Ici, c'est l'inverse. Les aimants sont sur le rotor, qui tourne. Les bobines de cuivre sont fixes, tout autour. La carte électronique les allume chacune leur tour, guidée par les capteurs : regarde les bobines s'allumer autour du rotor. Pas de balais, pas de collecteur, pas d'étincelles.",
      hi: ['rotor', 'stator', 'capteurs'] },
    { titre: "Pourquoi c'est mieux", outil: 'deux', coupe: true, marche: true, vis: 'libre', tableau: true,
      texte: "Sans frottement des balais : plus de couple, plus d'autonomie avec la même pile, moins de chaleur, moins d'entretien et une tête plus compacte. Le prix à payer : l'outil coûte plus cher." },
    { titre: 'Le réducteur', outil: 'f', coupe: true, marche: true, vis: 'libre', lent: .45, cadre: 'f_reducteur',
      texte: "Le moteur tourne vite, mais avec peu de force. Le réducteur planétaire échange de la vitesse contre de la force : trois satellites roulent dans une couronne fixe et entraînent l'arbre. Les deux outils ont le même.",
      hi: ['reducteur', 'arbre'] },
    { titre: 'Le mécanisme à chocs : vis libre', outil: 'f', coupe: true, marche: true, vis: 'libre', lent: .5, cadre: 'f_chocs',
      texte: "Tant que la vis entre facilement, le ressort garde le marteau appuyé sur l'enclume. Les griffes du marteau poussent les oreilles de l'enclume : tout tourne ensemble, sans choc, comme une perceuse.",
      hi: ['ressort', 'marteau', 'enclume', 'mandrin'] },
    { titre: 'La vis force : le marteau frappe', outil: 'f', coupe: true, marche: true, vis: 'force', lent: .6, cadre: 'f_chocs',
      texte: "La vis force : l'enclume s'arrête. L'arbre continue de tourner. Les billes montent dans les rainures en V et le marteau recule contre le ressort. Il saute par-dessus les oreilles, puis le ressort le relance : il frappe. À chaque coup, la vis avance un peu.",
      val: coups, hi: ['ressort', 'marteau', 'enclume', 'arbre'] },
    { titre: 'Sécurité', outil: 'deux', coupe: false, marche: false, vis: 'libre',
      texte: "Porte tes lunettes de sécurité. Utilise seulement des embouts et des douilles marqués « à chocs ». Enlève la pile avant de changer d'embout. Tiens l'outil bien droit dans l'axe de la vis.",
      val: "Protège aussi tes oreilles : une visseuse à chocs est bruyante.",
      hi: ['embout', 'pile'] }
  ];

  C3.textes = { FICHES: FICHES, ETAPES: ETAPES, TABLEAU: TABLEAU,
    aide: "Touche un composant pour afficher sa fiche. « Gâchette » met les outils en marche. « Suivant » lance les étapes." };
})(Ventilation3D);
