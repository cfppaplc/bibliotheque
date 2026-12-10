/* =====================================================================
   Ventilation3D.catalogue — Pièces de plomberie 3D : pour chaque pièce,
   son nom, ses modes, sa légende de couleurs, les fiches (une par
   composant) et les étapes guidées. Mots simples, phrases courtes.
   Toute valeur chiffrée porte « à valider » (voir SOURCES.md) : aucune
   n'est une exigence d'un code.
   Étape : { titre, mode (imposé, facultatif), texte, val (texte ou
   fonction de l'état de l'animation), hi (composants nommés), cadre }.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var BLEU = '#2f7dff', BLEU_P = '#7cc4ff', CONTA = '#b9c84a';
  var CAT = {};
  function lb(v) { return Math.round(v) + ' lb/po² (' + Math.round(v * 6.895 / 5) * 5 + ' kPa)'; }

  /* ============================== 1. RÉDUCTEUR DE PRESSION ============================== */
  var NOTICE_R = 'à valider sur la notice du réducteur';
  function etatRed(s) {
    return 'Entrée ' + lb(s.pin) + ' · réglage ' + Math.round(s.reg) + ' · sortie ' + lb(s.pout) +
      ' · clapet ' + (s.ouv < .03 ? 'fermé' : 'ouvert à ' + Math.round(s.ouv * 100) + ' %') + ' (à valider)';
  }
  var F_UNION = { nom: 'Raccord union', en: 'union', court: 'Raccord union',
    role: "Un écrou et une pièce à souder. On dévisse les deux écrous pour sortir le réducteur sans couper le tuyau. C'est par là qu'on atteint la crépine.", val: 'Raccord 3/4 po (' + NOTICE_R + ')' };
  var F_TUYAU = { nom: 'Tuyau de cuivre', en: 'copper tube', court: 'Tuyau de cuivre', role: "Le tuyau d'eau froide. L'eau arrive par la gauche et repart par la droite.", val: 'Cuivre 3/4 po (à valider)' };
  CAT.reducteur = {
    nom: 'Réducteur de pression', sous: '3/4 po, à action directe', menu: "Il garde une pression stable dans la maison",
    vue: [.45, .3, 1], vueCoupe: [.06, .2, 1],
    modes: [{ id: 'ouvert', nom: 'Robinet : ouvert', titre: "Un robinet de la maison est ouvert : l'eau coule" },
      { id: 'ferme', nom: 'Robinet : fermé', titre: "Aucun robinet n'est ouvert : l'eau ne coule pas" }],
    modeDefaut: 'ouvert', titreMarche: "Voir l'eau passer dans le réducteur",
    options: [{ id: 'reglage', etats: [{ id: '25', nom: 'Réglage : 25', titre: 'Vis dévissée : 25 lb/po² à la sortie' }, { id: '50', nom: '50', titre: "Réglage d'usine (exemple) : 50 lb/po²" }, { id: '75', nom: '75 lb/po²', titre: 'Vis vissée : 75 lb/po² à la sortie' }] }],
    curseur: { nom: "Pression d'entrée", min: 40, max: 150, pas: 5, val: 100, unite: ' lb/po²' },
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. « En marche » montre l'eau. Change la pression d'entrée, le réglage et le robinet. « Suivant » lance les étapes.",
    cles: [[BLEU, "Eau à la pression d'entrée"], [BLEU_P, 'Eau à pression réduite']],
    fiches: {
      corps: { nom: 'Corps de bronze', en: 'body', court: 'Corps',
        role: "Une pièce de bronze coulé. L'eau entre dans la chambre du bas. Elle monte par le siège, passe sous la membrane et sort de l'autre côté. On le pose dans le bon sens : l'entrée du côté de la ville.",
        val: 'Bronze sans plomb, 3/4 po (' + NOTICE_R + ')' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège',
        role: "Le bord rond où le disque du clapet vient s'appuyer. Disque sur le siège : l'eau ne passe plus. S'il est marqué ou sale, le réducteur ne ferme plus bien." },
      clapet: { nom: 'Clapet (disque de caoutchouc)', en: 'valve disc', court: 'Clapet',
        role: "Un disque de caoutchouc dans un porte-disque de laiton. Il est sous le siège. Quand la tige descend, il s'écarte du siège et l'eau passe. Quand la tige remonte, il ferme." },
      plateaux: { nom: 'Tige et plateaux', en: 'stem and diaphragm plates', court: 'Tige et plateaux',
        role: "La tige relie la membrane au clapet. Les deux plateaux serrent le centre de la membrane. Tout ce bloc monte et descend ensemble, de quelques millimètres seulement." },
      membrane: { nom: 'Membrane', en: 'diaphragm', court: 'Membrane',
        role: "Une feuille de caoutchouc souple, serrée entre le corps et la cloche. Dessous : l'eau à la pression de sortie, qui pousse vers le haut. Dessus : le ressort, qui pousse vers le bas. Une membrane percée fait couler de l'eau par la cloche.",
        val: 'Caoutchouc renforcé (' + NOTICE_R + ')' },
      cloche: { nom: 'Cloche du ressort', en: 'spring cage (bonnet)', court: 'Cloche',
        role: "Le couvercle en forme de cloche. Il contient le ressort et il est au sec. Il serre le bord de la membrane sur le corps avec les boulons." },
      boulons: { nom: 'Boulons de la cloche', en: 'bonnet bolts', court: 'Boulons',
        role: "Ils serrent la cloche, la membrane et le corps ensemble. On les serre en croix, un peu à la fois, pour ne pas pincer la membrane de travers." },
      ressort: { nom: 'Gros ressort', en: 'adjusting spring', court: 'Ressort',
        role: "Il pousse la membrane vers le bas pour ouvrir le clapet. Plus il est comprimé, plus il faut de pression à la sortie pour refermer le clapet. C'est lui qui fixe la pression de sortie." },
      vis: { nom: 'Vis de réglage et contre-écrou', en: 'adjusting screw and locknut', court: 'Vis de réglage',
        role: "Visser comprime le ressort : la pression de sortie monte. Dévisser la fait baisser. On règle avec un manomètre du côté de la sortie, puis on bloque le contre-écrou.",
        val: "Réglage d'usine : 50 lb/po² (345 kPa) ; plage 25 à 75 lb/po² (170 à 515 kPa) — " + NOTICE_R },
      bouchon: { nom: 'Bouchon du bas', en: 'bottom plug', court: 'Bouchon du bas',
        role: "On le dévisse pour sortir le clapet et nettoyer le siège. On ferme l'eau et on vide la pression avant de l'ouvrir." },
      crepine: { nom: 'Crépine', en: 'strainer', court: 'Crépine',
        role: "Un petit tamis d'acier inoxydable à l'entrée. Il arrête le sable et les saletés avant le siège. Une crépine bouchée donne peu de débit : on la sort par le raccord union et on la rince.",
        val: 'Entretien : ' + NOTICE_R },
      unionE: F_UNION, unionS: F_UNION, tuyauE: F_TUYAU, tuyauS: F_TUYAU,
      manoE: { nom: "Manomètre d'entrée", en: 'inlet pressure gauge', court: "Manomètre d'entrée",
        role: "Il montre la pression qui arrive de la ville. Elle change selon l'heure et le quartier. Ce manomètre sert à la démonstration : sur un chantier, il n'y en a pas toujours un.", val: 'Cadran de 0 à 160 lb/po² (0 à 1 100 kPa), exemple à valider' },
      manoS: { nom: 'Manomètre de sortie', en: 'outlet pressure gauge', court: 'Manomètre de sortie',
        role: "Il montre la pression dans la maison, après le réducteur. C'est avec lui qu'on fait le réglage. Robinet fermé, il doit rester stable : s'il grimpe lentement, le clapet fuit.", val: 'Cadran de 0 à 160 lb/po² (0 à 1 100 kPa), exemple à valider' }
    },
    etapes: [
      { titre: 'À quoi sert le réducteur', mode: 'ouvert', cadre: 'tout', curseur: 100, reglage: 50, hi: ['corps', 'manoE', 'manoS'],
        texte: "La pression de la ville est parfois trop forte. Le réducteur la ramène à une pression plus basse et stable. Il protège les appareils et la robinetterie. Il réduit les coups de bélier, le bruit et le gaspillage d'eau.",
        val: 'Pression maximale permise dans le bâtiment : 80 lb/po² (550 kPa) (à valider)' },
      { titre: 'Où on le pose', mode: 'ouvert', cadre: 'tout', hi: ['unionE', 'unionS', 'tuyauE'],
        texte: "On le pose à l'entrée d'eau du bâtiment, après le robinet d'arrêt principal et le compteur. Il reste accessible pour l'entretien. On respecte le sens de l'eau marqué sur le corps. Les raccords union permettent de le sortir sans couper le tuyau.",
        val: "Emplacement et sens de pose : à valider dans le code en vigueur et sur la notice" },
      { titre: 'Les pièces', mode: 'ferme', cadre: 'valve', hi: ['crepine', 'siege', 'clapet', 'membrane', 'ressort', 'vis'],
        texte: "À l'entrée, une crépine. Au centre, un siège et un clapet : un disque de caoutchouc au bout d'une tige. Au-dessus, la membrane. Dans la cloche, le gros ressort. Sur le dessus, la vis de réglage et son contre-écrou.",
        val: 'Modèle générique 3/4 po (' + NOTICE_R + ')' },
      { titre: "L'équilibre : ressort contre membrane", mode: 'ouvert', cadre: 'valve', hi: ['ressort', 'membrane', 'clapet'],
        texte: "Le ressort pousse vers le bas pour OUVRIR le clapet. La pression de sortie pousse sous la membrane pour le FERMER. Les deux forces s'équilibrent. Le clapet reste ouvert juste assez pour garder la pression de sortie.",
        val: etatRed },
      { titre: "L'entrée monte, la sortie ne bouge pas", mode: 'ouvert', cadre: 'valve', curseur: 150, hi: ['manoE', 'manoS', 'clapet'],
        texte: "La pression d'entrée monte. La sortie veut monter aussi. La membrane remonte un peu et referme le clapet en partie. La pression de sortie reste la même. Essaie le curseur « Pression d'entrée ».",
        val: etatRed },
      { titre: 'Robinet fermé : le clapet ferme', mode: 'ferme', cadre: 'bas', hi: ['clapet', 'siege'],
        texte: "Plus personne ne prend d'eau. La pression de sortie monte de quelques livres. La membrane remonte et colle le disque sur le siège. La pression d'entrée ne passe plus. Quand l'eau coule, la sortie est un peu plus basse qu'à l'arrêt : c'est normal.",
        val: etatRed },
      { titre: 'Le réglage', mode: 'ouvert', cadre: 'haut', reglage: 75, curseur: 100, hi: ['vis', 'ressort'],
        texte: "On desserre le contre-écrou. Visser comprime le ressort : la pression de sortie monte. Dévisser la fait baisser. On lit le manomètre de sortie, puis on bloque le contre-écrou. Essaie les boutons « Réglage ».",
        val: etatRed },
      { titre: "L'entretien", mode: 'ferme', cadre: 'entree', reglage: 50, hi: ['crepine', 'clapet', 'siege', 'membrane'],
        texte: "Peu de débit : la crépine est souvent bouchée, on la rince. Robinet fermé, la pression de sortie grimpe lentement jusqu'à celle de l'entrée : le disque ou le siège est usé ou sale. De l'eau sort par la cloche : la membrane est percée.",
        val: 'Pièces de rechange et entretien : ' + NOTICE_R },
      { titre: 'Un réseau fermé', mode: 'ferme', cadre: 'tout', hi: ['corps'],
        texte: "Le réducteur ne laisse pas l'eau retourner vers la ville. La maison devient un réseau fermé. Quand le chauffe-eau chauffe, l'eau se dilate et la pression monte. On prévoit donc un vase d'expansion du côté de l'eau froide du chauffe-eau.",
        val: "Vase d'expansion sur un réseau fermé : à valider dans le code en vigueur" }
    ]
  };

  /* ============================== 2. DISPOSITIF ANTIREFOULEMENT À PRESSION RÉDUITE ============================== */
  var NOTICE_D = 'à valider sur la notice du dispositif';
  function etatDar(s) {
    return 'Entrée ' + lb(s.pI) + ' · zone ' + lb(s.pZ) + ' · sortie ' + lb(s.pO) + ' · clapets : ' + (s.c1 > .5 ? 'ouvert' : s.c1 > .05 ? 'fuit' : 'fermé') + ' / ' + (s.c2 > .5 ? 'ouvert' : s.c2 > .05 ? 'fuit' : 'fermé') +
      ' · décharge ' + (s.decharge ? 'ouverte' : 'fermée') + ' · exemples (à valider)';
  }
  var F_ROB = { nom: "Robinet d'arrêt", en: 'shut-off valve', court: "Robinet d'arrêt",
    role: "Un robinet à tournant sphérique à chaque bout. Ils font partie du dispositif. Ils servent à l'isoler pour l'essai et pour l'entretien. En service, les deux sont ouverts.", val: 'Robinets fournis avec le dispositif (' + NOTICE_D + ')' };
  var F_TUY = { nom: 'Tuyau de cuivre', en: 'copper tube', court: 'Tuyau de cuivre', role: "À gauche, l'eau potable qui arrive. À droite, le tuyau vers l'appareil ou le réseau à risque." };
  function fEssai(n, ou) { return { nom: "Robinet d'essai n° " + n, en: 'test cock ' + n, court: "Robinet d'essai " + n,
    role: "Un petit robinet " + ou + ". Le vérificateur y branche son appareil de mesure. Il y en a quatre, toujours numérotés dans le sens de l'eau. Ils restent fermés en service.", val: 'Essai par un vérificateur certifié (à valider)' }; }
  function fMano(nom, court, quoi) { return { nom: nom, en: 'test gauge', court: court,
    role: "Il montre " + quoi + ". Ces trois manomètres servent à la démonstration. Sur un chantier, le vérificateur branche son propre appareil sur les robinets d'essai.", val: 'Pressions d\'exemple (à valider)' }; }
  CAT.dar = {
    nom: 'Dispositif antirefoulement', sous: 'à pression réduite, 3/4 po', menu: "Il empêche l'eau contaminée de revenir dans l'eau potable",
    vue: [.4, .26, 1], vueCoupe: [.05, .12, 1],
    modes: [{ id: 'normal', nom: 'Normal', titre: "L'eau potable passe vers l'appareil" },
      { id: 'siphon', nom: 'La pression de la ville chute', titre: 'Siphonnage : la pression en amont tombe' },
      { id: 'contre', nom: 'Contre-pression', titre: 'La pression en aval devient plus forte que celle de la ville' },
      { id: 'fuite1', nom: 'Clapet 1 fuit', titre: 'Le premier clapet de retenue ne ferme plus bien' },
      { id: 'fuite2', nom: 'Clapet 2 fuit', titre: 'Le second clapet ne ferme plus bien, avec une contre-pression' }],
    modeDefaut: 'normal', titreMarche: "Voir l'eau dans le dispositif",
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. « En marche » montre l'eau. Choisis une situation en haut. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau potable'], [CONTA, 'Eau contaminée (aval)']],
    fiches: {
      corps: { nom: 'Corps de bronze', en: 'body', court: 'Corps',
        role: "Il contient trois chambres en ligne : l'entrée, la zone à pression réduite au milieu et la sortie. Sous la zone, la soupape de décharge. Un petit passage amène la pression d'entrée d'un côté de la membrane.",
        val: 'Bronze sans plomb, 3/4 po (' + NOTICE_D + ')' },
      clapet1: { nom: 'Premier clapet de retenue', en: 'first check valve', court: 'Premier clapet',
        role: "Un disque de caoutchouc poussé sur son siège par un ressort. L'eau doit vaincre ce ressort pour passer. C'est lui qui fait perdre quelques lb/po² : la zone est toujours à une pression plus basse que l'entrée.",
        val: 'Perte au premier clapet : environ 5 à 8 lb/po² (35 à 55 kPa), exemple à valider' },
      clapet2: { nom: 'Second clapet de retenue', en: 'second check valve', court: 'Second clapet',
        role: "Un deuxième clapet à ressort, après la zone. Il ferme dès que l'eau veut revenir de l'aval. S'il fuit, l'eau contaminée entre dans la zone, mais elle ne va pas plus loin.",
        val: 'Perte au second clapet : environ 1 à 2 lb/po² (7 à 15 kPa), exemple à valider' },
      soupape: { nom: 'Soupape de décharge', en: 'relief valve', court: 'Soupape de décharge',
        role: "Un disque sur une tige, tenu fermé par la membrane. Un ressort cherche toujours à l'ouvrir. Tant que l'entrée est nettement plus forte que la zone, elle reste fermée. Sinon elle s'ouvre et vide la zone dehors.",
        val: "Ouvre quand la zone arrive à environ 2 lb/po² (15 kPa) de la pression d'entrée, exemple à valider" },
      membrane: { nom: 'Membrane de la soupape', en: 'relief valve diaphragm', court: 'Membrane',
        role: "Elle compare deux pressions. À gauche, la pression d'entrée pousse pour fermer la soupape. À droite, la pression de la zone et le ressort poussent pour l'ouvrir." },
      couvercle: { nom: 'Couvercle de la soupape', en: 'relief valve cover', court: 'Couvercle',
        role: "Il ferme la chambre de la membrane du côté de la pression d'entrée. On l'enlève pour changer la membrane et le disque de la soupape." },
      robinetE: F_ROB, robinetS: F_ROB, tuyauE: F_TUY, tuyauS: F_TUY,
      essai1: fEssai(1, "avant le robinet d'arrêt d'entrée"), essai2: fEssai(2, "avant le premier clapet"), essai3: fEssai(3, "sur la zone à pression réduite"), essai4: fEssai(4, "après le second clapet"),
      manoE: fMano("Manomètre d'entrée", 'Entrée', "la pression d'entrée, avant le premier clapet"),
      manoZ: fMano('Manomètre de la zone', 'Zone', "la pression de la zone, entre les deux clapets"),
      manoS: fMano('Manomètre de sortie', 'Sortie', "la pression de sortie, après le second clapet"),
      entonnoir: { nom: "Entonnoir à garde d'air", en: 'air gap fitting', court: "Garde d'air et entonnoir",
        role: "L'eau de la décharge tombe à l'air libre dans un entonnoir. Ce vide entre le bec et l'entonnoir s'appelle une coupure antiretour. Rien ne peut remonter de l'égout vers le dispositif. La décharge doit rester visible.",
        val: "Hauteur de la garde d'air : à valider dans le code en vigueur" },
      avaloir: { nom: 'Avaloir de plancher', en: 'floor drain', court: 'Avaloir',
        role: "Il reçoit l'eau de la décharge. Il doit pouvoir avaler le plein débit de la soupape, sinon le local est inondé.", val: 'Capacité du drain : ' + NOTICE_D },
      autres: { nom: "Étiquette : les types de dispositifs", en: 'backflow preventer types', court: 'Étiquette : types de dispositifs',
        role: "Brise-vide atmosphérique : pour le siphonnage seulement, sans robinet en aval. Brise-vide à pression : pour le siphonnage, peut rester sous pression. Dispositif à deux clapets de retenue : pour un risque modéré, sans soupape de décharge. Dispositif à pression réduite : pour un risque élevé.",
        val: 'Choix selon le degré de risque : à valider dans le code et la norme en vigueur' }
    },
    etapes: [
      { titre: 'À quoi sert le dispositif', mode: 'normal', cadre: 'tout', hi: ['corps', 'tuyauE', 'tuyauS'],
        texte: "Il protège l'eau potable. Un raccordement croisé relie l'eau potable à une eau qui ne l'est pas : une chaudière traitée, un système d'arrosage, une machine. Le dispositif laisse passer l'eau dans un seul sens. Jamais l'eau de l'aval ne doit revenir.",
        val: 'Dispositif antirefoulement à pression réduite (DArPR), 3/4 po — ' + NOTICE_D },
      { titre: "Le refoulement : deux causes", mode: 'normal', cadre: 'dar', hi: ['tuyauE', 'tuyauS'],
        texte: "Le siphonnage : la pression de la ville chute, par exemple à cause d'un bris d'aqueduc ou d'un incendie. L'eau est aspirée vers la ville. La contre-pression : la pression en aval dépasse celle de la ville, par exemple avec une pompe ou une chaudière. L'eau est poussée vers la ville.",
        val: 'Bleu : eau potable. Jaune-vert : eau contaminée de l\'aval.' },
      { titre: 'Les pièces', mode: 'normal', cadre: 'dar', hi: ['robinetE', 'clapet1', 'clapet2', 'soupape', 'robinetS', 'entonnoir'],
        texte: "Dans le sens de l'eau : un robinet d'arrêt, le premier clapet de retenue, la zone à pression réduite, le second clapet, un autre robinet d'arrêt. Sous la zone, la soupape de décharge et sa membrane. Sur le dessus, quatre robinets d'essai numérotés.",
        val: 'Modèle générique (' + NOTICE_D + ')' },
      { titre: 'Fonctionnement normal', mode: 'normal', cadre: 'corps', hi: ['clapet1', 'clapet2', 'soupape'],
        texte: "Un robinet est ouvert en aval. L'eau pousse les deux clapets et passe. Le premier clapet fait perdre quelques lb/po² : la zone est plus basse que l'entrée. La pression d'entrée, plus forte, tient la soupape de décharge fermée.",
        val: etatDar },
      { titre: 'La pression de la ville chute', mode: 'siphon', cadre: 'corps', hi: ['clapet1', 'clapet2', 'soupape'],
        texte: "La pression d'entrée tombe. Les deux clapets ferment : rien ne revient. La membrane ne tient plus la soupape : elle s'ouvre et vide la zone dans l'entonnoir. De l'air prend la place de l'eau. L'eau de l'aval reste en aval.",
        val: etatDar },
      { titre: 'La contre-pression', mode: 'contre', cadre: 'corps', hi: ['clapet2', 'clapet1'],
        texte: "La pression en aval devient plus forte que celle de la ville. Le second clapet ferme et retient l'eau contaminée. Le premier clapet ferme aussi. La zone reste plus basse que l'entrée : la soupape de décharge reste fermée.",
        val: etatDar },
      { titre: 'Un clapet fuit : la décharge ouvre', mode: 'fuite2', cadre: 'decharge', hi: ['clapet2', 'soupape', 'entonnoir'],
        texte: "Une saleté tient le second clapet entrouvert. L'eau contaminée entre dans la zone et la pression y monte. Dès que la zone approche la pression d'entrée, la soupape s'ouvre. L'eau contaminée coule dans l'entonnoir au lieu de retourner au réseau. Essaie aussi « Clapet 1 fuit ».",
        val: etatDar },
      { titre: 'Où on en met', mode: 'normal', cadre: 'dar', hi: ['corps', 'autres'],
        texte: "On choisit le dispositif selon le risque. Risque élevé : une chaudière avec des additifs, un arrosage avec injection d'engrais, un procédé avec des produits chimiques. Là, il faut un dispositif à pression réduite. Pour un risque plus faible, d'autres types existent : touche l'étiquette accrochée au tuyau de sortie.",
        val: 'Exemples seulement : classement des risques à valider dans le code et la norme en vigueur' },
      { titre: "L'essai annuel", mode: 'normal', cadre: 'essais', hi: ['essai1', 'essai2', 'essai3', 'essai4'],
        texte: "Un dispositif à pression réduite se vérifie à la mise en service, puis tous les ans. C'est le travail d'un vérificateur certifié. Il branche son appareil sur les robinets d'essai. Il mesure chaque clapet et le point d'ouverture de la soupape de décharge.",
        val: "Fréquence de l'essai et certification du vérificateur : à valider (norme et règlement en vigueur)" },
      { titre: "L'installation", mode: 'normal', cadre: 'tout', hi: ['entonnoir', 'avaloir', 'robinetE'],
        texte: "On le pose à l'horizontale, accessible, à une hauteur où on peut travailler. La décharge reste visible, avec une garde d'air au-dessus d'un avaloir. Jamais dans une fosse ou un endroit qui peut être inondé : la soupape ne doit jamais être noyée. Une petite fuite à la décharge est un signal : on appelle pour l'entretien.",
        val: "Dégagements, hauteur et sens de pose : " + NOTICE_D }
    ]
  };

  /* ============================== 3. POMPE À JET (PUITS DE SURFACE) ============================== */
  var NOTICE_P = 'à valider sur la notice de la pompe';
  function etatPompe(s) {
    return 'Réservoir : ' + lb(s.p) + ' · pressostat : ' + (s.marche ? 'contact fermé' : 'contact ouvert') + ' · pompe ' + (s.avide ? 'en marche À VIDE (désamorcée)' : s.marche ? 'en marche' : "à l'arrêt") +
      ' · robinet ' + (s.ouvert ? 'ouvert' : 'fermé') + ' · démarre à 30, arrête à 50 lb/po² (205 et 345 kPa) (à valider)';
  }
  CAT.pompejet = {
    nom: 'Pompe à jet', sous: 'puits de surface', menu: "Elle aspire l'eau d'un puits peu profond et remplit le réservoir",
    vue: [.35, .25, 1], vueCoupe: [.03, .1, 1],
    modes: [{ id: 'ouvert', nom: 'Robinet de la maison : ouvert', titre: "On prend de l'eau dans la maison" },
      { id: 'ferme', nom: 'Robinet : fermé', titre: "Personne ne prend d'eau" }],
    modeDefaut: 'ferme', titreMarche: "Voir l'eau et la pompe en marche",
    options: [{ id: 'amorce', etats: [{ id: 'oui', nom: 'Amorcée', titre: "Le corps de la pompe et le tuyau d'aspiration sont pleins d'eau" }, { id: 'non', nom: 'Désamorcée', titre: "Le corps de la pompe est vide : elle tourne sans pomper" }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. « En marche » montre l'eau. Ouvre le robinet de la maison et regarde le manomètre. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau du puits']],
    fiches: {
      corps: { nom: 'Corps de pompe', en: 'pump casing', court: 'Corps de pompe',
        role: "Une pièce de fonte peinte. Il contient la roue et le diffuseur. Devant, le nez loge l'éjecteur : la buse et le venturi. Un canal ramène de l'eau sous pression du corps jusqu'à la buse. L'aspiration est sous le nez, le refoulement sur le dessus.",
        val: 'Fonte, raccords 1 1/4 po à l\'aspiration et 1 po au refoulement (' + NOTICE_P + ')' },
      buse: { nom: "Buse de l'éjecteur", en: 'nozzle', court: 'Buse',
        role: "Un petit trou calibré. L'eau sous pression y passe et sort en jet très rapide, droit dans le venturi. Une buse bouchée par un grain de sable : la pompe tourne, mais ne monte plus en pression. On l'atteint par le bouchon de nettoyage, devant.",
        val: 'Buse et venturi assortis à la pompe (' + NOTICE_P + ')' },
      diffuseur: { nom: 'Diffuseur et venturi', en: 'diffuser and venturi', court: 'Diffuseur et venturi',
        role: "Une pièce moulée. Devant, le venturi : un tube qui se resserre puis s'élargit. Le jet y crée une basse pression qui aspire l'eau du puits. Autour de la roue, le diffuseur ralentit l'eau et change sa vitesse en pression.",
        val: 'Pour un puits profond, la buse et le venturi descendent dans le puits, avec deux tuyaux (' + NOTICE_P + ')' },
      roue: { nom: 'Roue (impulseur)', en: 'impeller', court: 'Roue',
        role: "Elle tourne avec l'arbre du moteur. L'eau entre au centre, par l'œil. Les aubes la lancent vers le bord. Elle ne pompe pas l'air : si le corps est vide, elle tourne pour rien." },
      plaque: { nom: 'Flasque et joint mécanique', en: 'seal plate and mechanical seal', court: 'Flasque et joint',
        role: "Le flasque ferme l'arrière du corps. Le joint mécanique laisse passer l'arbre sans laisser sortir l'eau. Il est lubrifié par l'eau : une pompe qui tourne à sec le brûle. Une goutte sous la pompe, entre le corps et le moteur : le joint est à changer." },
      moteur: { nom: 'Moteur électrique', en: 'motor', court: 'Moteur',
        role: "Il fait tourner la roue. Il est commandé par le pressostat. L'intérieur du moteur n'est pas dessiné. Avant tout travail, on coupe le courant au disjoncteur.",
        val: 'Tension et puissance : à valider sur la plaque du moteur' },
      bouchon: { nom: "Bouchon d'amorçage", en: 'priming plug', court: "Bouchon d'amorçage",
        role: "On l'enlève pour remplir d'eau le corps de la pompe et le tuyau d'aspiration avant le premier démarrage. On le remet avec un produit d'étanchéité. Sans amorçage, la pompe ne peut pas aspirer." },
      refoulement: { nom: 'Refoulement', en: 'discharge line', court: 'Refoulement',
        role: "L'eau sous pression sort par le dessus du corps. Une croix de laiton porte le bouchon d'amorçage. Le tuyau va au réservoir, puis à la maison.", val: 'Tuyau 1 po (à valider)' },
      pressostat: { nom: 'Pressostat', en: 'pressure switch', court: 'Pressostat',
        role: "Un interrupteur commandé par la pression. Un petit tube lui amène la pression de l'eau. Pression basse : il ferme le contact, le moteur démarre. Pression haute : il ouvre le contact, le moteur arrête.",
        val: 'Démarre à 30 lb/po² (205 kPa), arrête à 50 lb/po² (345 kPa)  — exemple (à valider sur le pressostat)' },
      manometre: { nom: 'Manomètre', en: 'pressure gauge', court: 'Manomètre',
        role: "Il montre la pression de l'eau dans le réseau. On y lit la pression de démarrage et la pression d'arrêt. Une aiguille qui bat vite : le réservoir a perdu son air.", val: 'Cadran de 0 à 100 lb/po² (0 à 690 kPa), exemple à valider' },
      aspiration: { nom: "Tuyau d'aspiration", en: 'suction pipe', court: "Tuyau d'aspiration",
        role: "Il descend dans le puits. Il doit être parfaitement étanche : la moindre entrée d'air désamorce la pompe. On le pose en pente montante vers la pompe, sans point haut où l'air resterait pris.",
        val: 'Tuyau 1 1/4 po ; hauteur d\'aspiration maximale environ 25 pi (7,6 m) (à valider)' },
      clapetPied: { nom: 'Clapet de pied et crépine', en: 'foot valve and strainer', court: 'Clapet de pied',
        role: "Un clapet de retenue au bas du tuyau, avec une crépine. Il s'ouvre quand la pompe aspire. Il ferme quand elle arrête et garde la colonne d'eau dans le tuyau. S'il fuit, l'eau redescend au puits : la pompe se désamorce." },
      puits: { nom: 'Puits de surface', en: 'shallow (dug) well', court: 'Puits de surface',
        role: "Un puits peu profond, large, fait de tuiles de béton. On en voit ici un bout, en coupe, avec le niveau de l'eau. La crépine reste sous l'eau et au-dessus du fond.",
        val: 'Niveau de l\'eau et profondeur : exemple, sans échelle exacte' },
      reservoir: { nom: 'Réservoir sous pression', en: 'pressure tank', court: 'Réservoir',
        role: "Une réserve d'eau sous pression. En haut, de l'air comprimé. En bas, l'eau, dans une vessie. L'air pousse sur la vessie : on a de l'eau sans que la pompe démarre à chaque fois. Sur le dessus, une valve pour vérifier et regonfler l'air.",
        val: "Air du réservoir vide : 2 lb/po² (15 kPa) sous la pression de démarrage, soit 28 lb/po² (195 kPa) ici (à valider)" },
      vessie: { nom: 'Vessie', en: 'bladder', court: 'Vessie',
        role: "Une poche de caoutchouc. Elle sépare l'eau de l'air. Elle se gonfle d'eau quand la pompe marche et se vide quand on ouvre un robinet. Vessie percée : l'air se perd dans l'eau et la pompe démarre sans arrêt." },
      robinet: { nom: 'Robinet de la maison', en: 'house tap', court: 'Robinet de la maison',
        role: "Il représente tous les appareils de la maison. Ouvre-le avec le bouton en haut : la pression descend, puis la pompe démarre." }
    },
    etapes: [
      { titre: 'À quoi sert la pompe à jet', mode: 'ferme', cadre: 'tout', amorce: 'oui', p: 40, hi: ['corps', 'puits', 'reservoir', 'robinet'],
        texte: "Elle aspire l'eau d'un puits de surface et la met sous pression. Elle est installée au sec, au-dessus du puits, pas dans l'eau. Elle remplit un réservoir sous pression qui alimente la maison.",
        val: 'Pompe à jet pour puits peu profond, modèle générique (' + NOTICE_P + ')' },
      { titre: 'Les pièces', mode: 'ferme', cadre: 'pompe', hi: ['moteur', 'corps', 'roue', 'diffuseur', 'buse', 'bouchon', 'pressostat', 'manometre'],
        texte: "À droite, le moteur. Au centre, le corps de pompe avec la roue et le diffuseur. À gauche, dans le nez, l'éjecteur : la buse et le venturi. Sur le dessus, le bouchon d'amorçage, le pressostat et le manomètre.",
        val: 'Disposition intérieure simplifiée pour le dessin (' + NOTICE_P + ')' },
      { titre: "L'amorçage", mode: 'ferme', cadre: 'amorce', amorce: 'non', p: 22, hi: ['bouchon', 'corps', 'aspiration'],
        texte: "Ici, la pompe est désamorcée : le corps est vide. La roue tourne dans l'air et n'aspire rien. On arrête la pompe, on enlève le bouchon d'amorçage et on remplit d'eau. Appuie sur « Amorcée » : le corps se remplit et la pompe se met à pomper.",
        val: etatPompe },
      { titre: 'La roue et le diffuseur', mode: 'ferme', cadre: 'roue', amorce: 'oui', p: 24, hi: ['roue', 'diffuseur', 'plaque'],
        texte: "Le moteur fait tourner la roue. L'eau entre au centre et les aubes la lancent vers le bord. Le diffuseur la ralentit : sa vitesse devient de la pression. Une partie de cette eau part au réservoir. L'autre partie retourne à la buse.",
        val: etatPompe },
      { titre: "L'éjecteur : la buse et le venturi", mode: 'ferme', cadre: 'ejecteur', amorce: 'oui', p: 24, hi: ['buse', 'diffuseur'],
        texte: "L'eau qui revient du corps passe par la buse. Elle en sort en jet très rapide. Dans le venturi, ce jet crée une basse pression. La pression de l'air sur le puits pousse alors l'eau dans le tuyau d'aspiration. Le jet et l'eau du puits repartent ensemble vers la roue.",
        val: 'Vitesses et débits montrés sans échelle ; pressions réelles (à valider sur la notice de la pompe)' },
      { titre: 'Le clapet de pied', mode: 'ferme', cadre: 'puits', amorce: 'oui', p: 24, hi: ['clapetPied', 'aspiration', 'puits'],
        texte: "Au bas du tuyau, le clapet de pied s'ouvre quand la pompe aspire. Quand elle arrête, il ferme et garde la colonne d'eau dans le tuyau. La pompe reste amorcée pour le prochain démarrage. La crépine arrête le sable.",
        val: etatPompe },
      { titre: 'Le réservoir et le pressostat', mode: 'ouvert', cadre: 'reservoir', amorce: 'oui', p: 46, hi: ['reservoir', 'vessie', 'pressostat', 'robinet'],
        texte: "Le robinet est ouvert : l'air du réservoir pousse l'eau de la vessie vers la maison et la pression descend. À la pression de démarrage, le pressostat met la pompe en marche. Robinet fermé, la pompe remplit la vessie jusqu'à la pression d'arrêt. Essaie le bouton du robinet et regarde le manomètre.",
        val: etatPompe },
      { titre: 'Les limites', mode: 'ferme', cadre: 'tout', amorce: 'oui', hi: ['aspiration', 'puits'],
        texte: "Une pompe ne tire pas l'eau : c'est la pression de l'air qui la pousse. En pratique, une pompe à jet de surface aspire jusqu'à environ 25 pi de haut. Plus bas que ça, on choisit une pompe à jet pour puits profond ou une pompe submersible. En puits profond, la buse et le venturi descendent dans le puits, avec deux tuyaux.",
        val: "Hauteur d'aspiration maximale en puits de surface : environ 25 pi (7,6 m), moins en altitude (à valider)" },
      { titre: 'Les pannes courantes', mode: 'ferme', cadre: 'pompe', amorce: 'oui', hi: ['bouchon', 'clapetPied', 'reservoir', 'buse'],
        texte: "La pompe tourne sans donner d'eau : elle est désamorcée, ou le tuyau d'aspiration prend de l'air. Elle se désamorce toute seule : le clapet de pied fuit. Elle démarre trop souvent : le réservoir a perdu son air, on le vide et on le regonfle. Elle tourne sans atteindre la pression d'arrêt : buse bouchée ou niveau du puits trop bas.",
        val: "Air du réservoir vide : 2 lb/po² (15 kPa) sous la pression de démarrage (à valider sur le réservoir)" }
    ]
  };

/*__TEXTES__*/

  C3.catalogue = CAT;
  C3.ORDRE = ['reducteur', 'dar', 'pompejet'/*__ORDRE__*/];
})(Ventilation3D);
