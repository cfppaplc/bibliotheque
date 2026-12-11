/* =====================================================================
   Ventilation3D.catalogue — Pièces de chauffage 3D : pour chaque pièce,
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
  var ROUGE = '#e5402a', BLEU = '#2f7dff', ORANGE = '#f59a23', AIR = '#ffffff';
  function pc(x) { return Math.round(x * 100) + ' %'; }
  var CAT = {};

  /* ============================== 1. CIRCULATEUR ============================== */
  CAT.circulateur = {
    nom: 'Circulateur', sous: 'à rotor noyé', menu: 'La pompe du réseau',
    vue: [.5, .34, 1], vueCoupe: [.16, .16, 1],
    modes: [{ id: 'normal', nom: 'Normal', titre: 'La roue tourne, l\'eau circule' }, { id: 'bloque', nom: 'Bloqué', titre: 'Roue grippée ou air dans le corps : l\'eau ne bouge plus' }],
    cles: [[ROUGE, 'Eau du réseau'], [AIR, 'Air pris dans le corps']],
    fiches: {
      corps: { nom: 'Corps de fonte (volute)', en: 'pump body (volute)', court: 'Corps (volute)',
        role: "La partie où l'eau passe. Sa forme ronde s'appelle la volute. L'eau arrive par une bride, entre au centre de la roue, puis ressort par l'autre bride. Sur un vrai circulateur, une flèche moulée sur le corps montre le sens de l'eau." },
      brides: { nom: 'Brides, joints et boulons', en: 'flanges and gaskets', court: 'Brides et joints',
        role: "Le circulateur se boulonne entre deux brides vissées sur les tuyaux. Un joint plat de chaque côté rend le montage étanche. On peut ainsi enlever le circulateur sans couper la tuyauterie.",
        val: "Souvent montées avec des robinets d'isolement (à valider selon l'installation)" },
      roue: { nom: 'Roue (impulseur)', en: 'impeller', court: 'Roue (impulseur)',
        role: "Une roue à aubes. En tournant, elle lance l'eau vers le bord, comme une essoreuse à salade. L'eau qui part laisse un vide au centre, et d'autre eau y entre. C'est ce qui fait circuler l'eau." },
      rotor: { nom: 'Rotor et arbre', en: 'rotor and shaft', court: 'Rotor et arbre',
        role: "Le rotor tourne avec l'arbre et la roue. Il baigne dans l'eau du réseau : c'est pour ça qu'on dit « rotor noyé ». L'eau refroidit le moteur et graisse les paliers. Il n'y a pas de joint autour de l'arbre, donc rien qui peut couler là." },
      chemise: { nom: 'Chemise du rotor', en: 'rotor can', court: 'Chemise',
        role: "Un tube mince d'acier inoxydable, fermé au bout. Il garde l'eau du côté du rotor. Le bobinage, de l'autre côté, reste au sec." },
      joint: { nom: 'Joint torique', en: 'O-ring', court: 'Joint torique',
        role: "Un anneau de caoutchouc écrasé entre le corps et le moteur. Il empêche l'eau de sortir. On le remplace quand on ouvre le circulateur." },
      stator: { nom: 'Stator et bobinage', en: 'stator and windings', court: 'Stator et bobinage',
        role: "Le stator ne bouge pas. Son bobinage est fait de fil de cuivre. Quand le courant passe, il crée un champ magnétique qui tourne. Ce champ entraîne le rotor à travers la chemise, sans le toucher." },
      carter: { nom: 'Carter du moteur', en: 'motor housing', court: 'Carter du moteur',
        role: "L'enveloppe du moteur. Elle protège le stator et se boulonne sur le corps. On installe le circulateur avec l'arbre du moteur à l'horizontale.",
        val: 'Position de montage : à valider dans le manuel du fabricant' },
      vis: { nom: 'Vis de purge', en: 'vent plug', court: 'Vis de purge',
        role: "Une vis au bout du moteur, sur certains modèles. On la desserre un peu pour laisser sortir l'air. Par ce trou, on peut aussi faire tourner l'arbre avec un tournevis quand la roue est grippée.",
        val: 'Selon le modèle (à valider dans le manuel du fabricant)' },
      boite: { nom: 'Boîte électrique', en: 'terminal box', court: 'Boîte électrique',
        role: "Les fils d'alimentation se branchent ici. On coupe le courant avant de l'ouvrir.",
        val: 'Tension et intensité : voir la plaque du circulateur' }
    },
    etapes: [
      { titre: 'À quoi sert le circulateur', mode: 'normal',
        texte: "Le circulateur est la pompe du réseau. Il pousse l'eau chaude de la chaudière vers les radiateurs ou les planchers chauffants, puis il la ramène à la chaudière. Sans lui, l'eau reste sur place et la chaleur ne se rend pas dans les pièces.",
        val: function (e) { return 'Débit : ' + pc(e.debit) + ' (pour illustrer)'; } },
      { titre: 'Comment il est fait', mode: 'normal', hi: ['corps', 'roue', 'rotor', 'chemise', 'stator', 'boite'],
        texte: "Il y a deux parties. À gauche, le corps de fonte : c'est là que l'eau passe. À droite, le moteur. La roue est montée au bout de l'arbre du moteur. Une chemise mince sépare l'eau du bobinage." },
      { titre: 'Comment il marche', mode: 'normal', cadre: 'roue', hi: ['roue'],
        texte: "Le moteur fait tourner la roue. L'eau entre au centre de la roue. Les aubes la lancent vers le bord, puis elle sort par le côté. L'eau qui sort tire de la nouvelle eau au centre : le mouvement ne s'arrête pas.",
        val: function (e) { return 'Débit : ' + pc(e.debit) + ' (pour illustrer)'; } },
      { titre: 'Le rotor noyé', mode: 'normal', cadre: 'moteur', hi: ['rotor', 'chemise', 'stator'],
        texte: "Le rotor baigne dans l'eau du réseau. L'eau refroidit le moteur et graisse les paliers. Il n'y a donc pas de joint autour de l'arbre. C'est pour ça qu'un circulateur ne doit jamais tourner à sec." },
      { titre: 'Quand il bloque', mode: 'bloque', hi: ['roue', 'vis'],
        texte: "La roue ne tourne plus. Elle peut être grippée par la rouille ou le calcaire, souvent après l'été. Ou bien de l'air est pris dans le corps : la roue brasse de l'air et ne pousse plus l'eau. Le moteur reste sous tension et chauffe. Les radiateurs restent froids.",
        val: function (e) { return 'Débit : ' + pc(e.debit) + " · le moteur est sous tension, mais l'eau ne bouge plus"; } },
      { titre: 'Où il se place, quoi vérifier', mode: 'normal', hi: ['brides', 'vis'],
        texte: "On le pose sur le tuyau, entre deux robinets d'isolement, la flèche du corps dans le sens de l'eau. L'arbre du moteur reste à l'horizontale. À la mise en marche, on purge l'air. Ensuite on écoute : un circulateur qui gronde ou qui siffle a de l'air ou un palier usé.",
        val: 'Emplacement et sens de montage : à valider sur le plan du réseau et dans le manuel du fabricant' }
    ]
  };

  /* ============================== 2. VASE D'EXPANSION ============================== */
  function aiguille(e) {
    return e.p < .4 ? "Manomètre : pression de départ, à froid" : e.p < .7 ? 'Manomètre : la pression a monté un peu, sans plus' : "Manomètre dans le rouge : la soupape de sûreté s'ouvre";
  }
  CAT.vase = {
    nom: "Vase d'expansion", sous: 'à membrane', menu: "Fait de la place à l'eau qui chauffe",
    vue: [.5, .3, 1], vueCoupe: [.12, .14, 1],
    modes: [{ id: 'froid', nom: 'Eau froide', titre: "Réseau froid : peu d'eau dans le vase" }, { id: 'chaud', nom: 'Eau chaude', titre: "L'eau chauffe et prend plus de place" }, { id: 'crevee', nom: 'Membrane crevée', titre: "Le vase se remplit d'eau : plus de coussin d'air" }],
    cles: [[BLEU, 'Eau froide'], [ROUGE, 'Eau chaude'], [AIR, "Coussin d'air"]],
    fiches: {
      cuve: { nom: "Cuve d'acier", en: 'steel tank', court: "Cuve d'acier",
        role: "Deux moitiés d'acier serties ensemble. Le bord de la membrane est pincé entre les deux. Le haut reçoit l'eau du réseau. Le bas contient l'air." },
      membrane: { nom: 'Membrane', en: 'diaphragm', court: 'Membrane',
        role: "Une peau de caoutchouc souple et étanche. Elle sépare l'eau et l'air. Elle bouge quand l'eau prend plus ou moins de place. Comme l'air ne touche jamais l'eau, il ne se perd pas dans le réseau." },
      air: { nom: "Coussin d'air", en: 'air cushion', court: "Coussin d'air",
        role: "De l'air sous pression, enfermé sous la membrane. L'eau ne se comprime pas, mais l'air oui. Quand l'eau chauffe et prend plus de place, l'air s'écrase et lui fait de la place, comme un ressort.",
        val: "Pression d'usine courante : 12 lb/po² (environ 83 kPa) (à valider sur l'étiquette du vase)" },
      valve: { nom: 'Valve de gonflage', en: 'air valve', court: 'Valve de gonflage',
        role: "Une valve comme celle d'un pneu, sous un bouchon. On y mesure la pression d'air avec un manomètre à pneus et on ajoute de l'air avec une pompe. On fait cette vérification quand il n'y a pas de pression d'eau sur le vase.",
        val: "Si de l'eau sort par la valve, la membrane est crevée" },
      raccord: { nom: 'Raccord au réseau', en: 'system connection', court: 'Raccord',
        role: "Le vase se visse au réseau par ce raccord fileté. L'eau entre et sort par ici. Elle ne traverse pas le vase : c'est un cul-de-sac." },
      tuyau: { nom: 'Tuyau du réseau', en: 'system piping', court: 'Tuyau du réseau',
        role: "Le vase est branché sur le réseau par un té. On le place souvent près de la chaudière, du côté où le circulateur aspire.",
        val: 'Emplacement : à valider sur le plan du réseau et dans le manuel de la chaudière' },
      mano: { nom: 'Manomètre', en: 'pressure gauge', court: 'Manomètre',
        role: "Il montre la pression de l'eau dans le réseau. Avec un bon vase, l'aiguille monte un peu quand l'eau chauffe. Si elle grimpe jusqu'à la zone rouge, le vase ne fait plus son travail." }
    },
    etapes: [
      { titre: "À quoi sert le vase d'expansion", mode: 'froid',
        texte: "Quand on chauffe l'eau, elle prend plus de place. Dans un réseau fermé et plein, cette eau en trop n'a nulle part où aller : la pression monterait très vite. Le vase d'expansion lui fait de la place. La pression reste à peu près stable.", val: aiguille },
      { titre: 'Comment il est fait', mode: 'froid', hi: ['cuve', 'membrane', 'air', 'valve', 'raccord'],
        texte: "C'est une cuve d'acier séparée en deux par une membrane de caoutchouc. En haut, l'eau du réseau. En bas, un coussin d'air enfermé. Une valve, comme sur un pneu, sert à vérifier et à ajuster la pression d'air." },
      { titre: "L'eau est froide", mode: 'froid', cadre: 'cuve', hi: ['membrane', 'air'],
        texte: "Le réseau est froid. L'eau prend peu de place. Le coussin d'air pousse la membrane vers le haut : il y a peu d'eau dans le vase.", val: aiguille },
      { titre: "L'eau chauffe", mode: 'chaud', hi: ['membrane', 'air', 'mano'],
        texte: "La chaudière chauffe. L'eau prend plus de place et entre dans le vase. La membrane descend et l'air s'écrase. La pression monte un peu, sans plus. Quand l'eau refroidit, l'air repousse la membrane et l'eau retourne au réseau.", val: aiguille },
      { titre: 'La membrane est crevée', mode: 'crevee', hi: ['membrane', 'mano'],
        texte: "La membrane est percée. L'eau passe de l'autre côté et l'air se perd dans le réseau. Le vase se remplit d'eau : il n'y a plus de coussin. Quand l'eau chauffe, la pression monte d'un coup et la soupape de sûreté s'ouvre. Un signe : la soupape coule à chaque chauffe.", val: aiguille },
      { titre: 'Où il se place, quoi vérifier', mode: 'froid', hi: ['valve', 'tuyau'],
        texte: "Le vase se branche près de la chaudière. On vérifie la pression d'air à la valve, le vase isolé et sans pression d'eau. On cogne doucement sur la cuve : le côté air sonne creux, le côté eau sonne plein. Si tout sonne plein, ou si de l'eau sort par la valve, on remplace le vase.",
        val: "Pression d'air d'usine courante : 12 lb/po² (83 kPa) · on l'ajuste à la pression de remplissage à froid du réseau (à valider)" }
    ]
  };

  /* ============================== 3. SOUPAPE DE SÛRETÉ ============================== */
  var REGLAGE = "Réglage courant d'une chaudière résidentielle : 30 lb/po² (environ 207 kPa) (à valider sur la plaque de la soupape et de la chaudière)";
  CAT.soupape = {
    nom: 'Soupape de sûreté', sous: 'à ressort', menu: 'La dernière protection contre la pression',
    vue: [.55, .3, 1], vueCoupe: [.14, .12, 1],
    modes: [{ id: 'fermee', nom: 'Fermée', titre: 'Pression normale : le ressort tient le clapet fermé' }, { id: 'pression', nom: 'Trop de pression', titre: "Le clapet se lève, l'eau sort par la décharge" }],
    cles: [[ROUGE, 'Eau chaude sous pression']],
    fiches: {
      corps: { nom: 'Corps de laiton', en: 'valve body', court: 'Corps',
        role: "L'entrée est en bas : elle se visse sur la chaudière ou tout près. La sortie est sur le côté : elle va au tuyau de décharge. Entre les deux, le clapet ferme le passage." },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège',
        role: "Le bord rond sur lequel le clapet s'appuie. Si une saleté ou du calcaire reste sur le siège, la soupape ne ferme plus bien et elle dégoutte." },
      clapet: { nom: 'Clapet', en: 'disc', court: 'Clapet',
        role: "Un disque avec un joint. Le ressort l'écrase sur le siège : l'eau ne passe pas. Quand la pression de l'eau devient plus forte que le ressort, le clapet se lève." },
      tige: { nom: 'Tige', en: 'stem', court: 'Tige',
        role: "Elle relie le clapet au levier d'essai. Elle guide le clapet pour qu'il retombe bien droit sur son siège." },
      ressort: { nom: 'Ressort', en: 'spring', court: 'Ressort',
        role: "Il pousse le clapet sur le siège. Sa force est réglée à l'usine : c'est elle qui décide à quelle pression la soupape s'ouvre. On ne modifie jamais ce réglage.", val: REGLAGE },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau',
        role: "Le logement du ressort. Il est scellé à l'usine : on ne l'ouvre pas." },
      levier: { nom: "Levier d'essai", en: 'test lever', court: "Levier d'essai",
        role: "En le levant, on soulève le clapet à la main. On voit si l'eau coule bien et si la soupape referme. Attention : l'eau qui sort est très chaude.",
        val: "Fréquence de l'essai : à valider selon le fabricant" },
      decharge: { nom: 'Tuyau de décharge', en: 'discharge pipe', court: 'Tuyau de décharge',
        role: "Il amène l'eau qui sort vers le plancher, sans éclabousser personne. Il descend tout le long. Il n'a ni robinet ni bouchon, et il n'est jamais plus petit que la sortie de la soupape.",
        val: "Hauteur du bout au-dessus du plancher ou de l'avaloir : à valider selon le code en vigueur et le fabricant" },
      raccord: { nom: 'Raccord de la chaudière', en: 'boiler tapping', court: 'Raccord de la chaudière',
        role: "La soupape se visse ici, debout. Il n'y a aucun robinet entre la chaudière et la soupape." }
    },
    etapes: [
      { titre: 'À quoi sert la soupape de sûreté', mode: 'fermee',
        texte: "La soupape de sûreté protège la chaudière et le réseau. Si la pression monte trop, elle s'ouvre toute seule et laisse sortir de l'eau. La pression redescend. C'est la dernière protection : on ne la bouche jamais et on ne l'enlève jamais." },
      { titre: 'Comment elle est faite', mode: 'fermee', hi: ['corps', 'siege', 'clapet', 'ressort', 'chapeau', 'levier', 'decharge'],
        texte: "Un ressort pousse un clapet sur son siège. Le ressort est dans le chapeau. Une tige relie le clapet au levier d'essai. L'eau de la chaudière arrive par en bas. La sortie, sur le côté, va au tuyau de décharge." },
      { titre: 'Pression normale : fermée', mode: 'fermee', cadre: 'haut', hi: ['clapet', 'ressort'],
        texte: "La pression est normale. Le ressort est plus fort que l'eau. Le clapet reste écrasé sur son siège : rien ne sort.", val: REGLAGE },
      { titre: 'Trop de pression : elle ouvre', mode: 'pression', hi: ['clapet', 'decharge'],
        texte: "La pression de l'eau dépasse la force du ressort. Le clapet se lève. L'eau sort par le côté et descend dans le tuyau de décharge jusqu'au plancher. Quand la pression est redescendue, le ressort referme le clapet.", val: REGLAGE },
      { titre: 'Quand elle coule', mode: 'pression', cadre: 'haut', hi: ['siege'],
        texte: "Une soupape qui dégoutte tout le temps a souvent une saleté sur le siège. Une soupape qui coule à chaque chauffe cache souvent un autre problème : un vase d'expansion plein d'eau ou une pression de remplissage trop haute. On cherche la cause avant de changer la soupape. On ne bouche jamais la décharge." },
      { titre: 'Où elle se place, quoi vérifier', mode: 'fermee', hi: ['raccord', 'decharge', 'levier'],
        texte: "Elle se visse sur la chaudière, debout, sans aucun robinet entre les deux. Le tuyau de décharge descend vers le plancher, bien en vue. On lit la plaque : la pression de la soupape ne dépasse pas celle que la chaudière peut supporter. On fait l'essai du levier comme le fabricant le demande.",
        val: 'Pression, grosseur et essai : à valider sur les plaques et dans le manuel du fabricant' }
    ]
  };

  /* ============================== 4. PURGEUR D'AIR ============================== */
  function etatPurgeur(e) {
    return e.evac ? "Flotteur en bas · pointeau ouvert : l'air sort" : e.drop > .3 ? "Le flotteur descend : le pointeau commence à ouvrir" : "Flotteur en haut · pointeau fermé : l'air s'accumule";
  }
  CAT.purgeur = {
    nom: "Purgeur d'air", sous: 'automatique à flotteur', menu: "Laisse sortir l'air, pas l'eau",
    vue: [.5, .3, 1], vueCoupe: [.12, .12, 1],
    modes: [{ id: 'normal', nom: 'Normal', titre: 'Capuchon desserré : le purgeur fait son travail' }, { id: 'visse', nom: 'Capuchon vissé', titre: "Capuchon vissé à fond : l'air ne peut plus sortir" }],
    cles: [[ROUGE, 'Eau du réseau'], [AIR, 'Air']],
    fiches: {
      corps: { nom: 'Corps de laiton', en: 'body', court: 'Corps',
        role: "Une petite cuve vissée au point haut du réseau. L'eau la remplit. L'air, plus léger que l'eau, monte et s'y ramasse." },
      couvercle: { nom: 'Couvercle et orifice', en: 'cover and vent port', court: 'Couvercle et orifice',
        role: "Il ferme le dessus du corps. Au centre, un tout petit trou laisse sortir l'air : c'est l'orifice." },
      capuchon: { nom: 'Capuchon', en: 'vent cap', court: 'Capuchon',
        role: "Le petit bouchon sur l'orifice. On le laisse desserré pour que l'air sorte. Si on le visse à fond, le purgeur ne purge plus.",
        val: 'Nombre de tours à desserrer : à valider selon le fabricant' },
      flotteur: { nom: 'Flotteur', en: 'float', court: 'Flotteur',
        role: "Une pièce creuse qui flotte sur l'eau. Quand le corps est plein d'eau, il est en haut. Quand de l'air s'accumule, le niveau d'eau baisse et il descend." },
      levier: { nom: 'Levier', en: 'lever', court: 'Levier',
        role: "Il relie le flotteur au pointeau. Quand le flotteur descend, le levier tire le pointeau hors de l'orifice." },
      pointeau: { nom: 'Pointeau', en: 'needle', court: 'Pointeau',
        role: "Une petite pointe qui bouche l'orifice. Flotteur en haut : le pointeau ferme. Flotteur en bas : le pointeau ouvre et l'air sort." },
      tuyau: { nom: 'Point haut du réseau', en: 'high point', court: 'Point haut du réseau',
        role: "L'air monte toujours. On installe donc le purgeur aux points hauts : dessus de la chaudière, séparateur d'air, haut d'une colonne.",
        val: 'Emplacements : à valider sur le plan du réseau' }
    },
    etapes: [
      { titre: "À quoi sert le purgeur d'air", mode: 'normal',
        texte: "Il y a toujours un peu d'air dans l'eau d'un réseau. L'air fait du bruit, bloque la circulation et fait rouiller les pièces. Le purgeur le laisse sortir tout seul, sans laisser sortir l'eau.", val: etatPurgeur },
      { titre: 'Comment il est fait', mode: 'normal', cadre: 'corps', hi: ['corps', 'flotteur', 'levier', 'pointeau', 'couvercle', 'capuchon'],
        texte: "Dans le corps, il y a un flotteur. Un petit levier le relie au pointeau. Le pointeau bouche un petit trou dans le couvercle : l'orifice. Par-dessus, il y a un capuchon qu'on laisse desserré." },
      { titre: 'Comment il marche', mode: 'normal', cadre: 'corps',
        texte: "Les bulles montent dans le corps et l'air se ramasse en haut. Le niveau d'eau baisse et le flotteur descend. Le levier ouvre le pointeau : l'air sort. L'eau remonte, le flotteur aussi, et le pointeau referme. Ça recommence chaque fois qu'il y a de l'air.", val: etatPurgeur },
      { titre: 'Capuchon vissé à fond', mode: 'visse', cadre: 'corps', hi: ['capuchon'],
        texte: "Le capuchon est vissé à fond. L'air ne peut plus sortir. La poche d'air reste dans le corps et le flotteur reste en bas. L'air continue de tourner dans le réseau : bruits d'eau, haut d'un radiateur qui reste froid.",
        val: "Flotteur en bas · pointeau ouvert, mais l'air est bloqué par le capuchon" },
      { titre: 'Où il se place, quoi vérifier', mode: 'normal', hi: ['tuyau', 'capuchon'],
        texte: "On le place aux points hauts, bien droit. On le monte souvent sur un petit robinet pour pouvoir le changer sans vider le réseau. On vérifie que le capuchon est desserré. Une trace verte ou blanche autour du capuchon veut dire que de l'eau a coulé : le pointeau est sale ou usé.",
        val: 'Emplacements et entretien : à valider sur le plan du réseau et selon le fabricant' }
    ]
  };

  /* ============================== 5. VANNE MÉLANGEUSE 3 VOIES ============================== */
  function parts(e) { return 'Eau chaude de la chaudière : ' + pc(e.pc) + ' · eau de retour : ' + pc(1 - e.pc) + ' (parts pour illustrer)'; }
  CAT.vanne3 = {
    nom: 'Vanne mélangeuse', sous: '3 voies', menu: "Mélange l'eau chaude et l'eau de retour", modeDefaut: 'melange',
    vue: [.95, .42, 1], vueCoupe: [.06, .08, 1],
    modes: [{ id: 'chaud', nom: 'Tout chaud', titre: "Toute l'eau vient de la chaudière" }, { id: 'melange', nom: 'Mélange', titre: "Une part d'eau chaude, une part d'eau de retour" }, { id: 'retour', nom: 'Tout retour', titre: "Aucune eau chaude de la chaudière n'entre" }],
    cles: [[ROUGE, 'Eau chaude de la chaudière'], [BLEU, 'Eau de retour'], [ORANGE, 'Eau mélangée']],
    fiches: {
      corps: { nom: 'Corps à trois bouches', en: 'three-port body', court: 'Corps à trois bouches',
        role: "Un corps de laiton avec trois bouches. Deux entrées : l'eau chaude de la chaudière et l'eau de retour. Une sortie : l'eau mélangée. Les bouches sont marquées sur le corps : on ne les inverse pas." },
      boisseau: { nom: 'Boisseau (secteur tournant)', en: 'rotor (sector)', court: 'Boisseau',
        role: "La pièce qui tourne dans le corps. Selon sa position, elle bouche plus ou moins l'entrée chaude ou l'entrée de retour.",
        val: "Course d'environ un quart de tour (90°) (à valider selon le modèle)" },
      couvercle: { nom: 'Couvercle', en: 'cover', court: 'Couvercle',
        role: "Il ferme le corps. La tige du boisseau le traverse, avec un joint autour pour que l'eau ne sorte pas." },
      moteur: { nom: 'Moteur (actionneur)', en: 'actuator', court: 'Moteur',
        role: "Un petit moteur lent qui fait tourner le boisseau. Un régulateur lui dit d'ouvrir ou de fermer, selon la température voulue.",
        val: 'Tension et signal de commande : voir la plaque du moteur' },
      bouton: { nom: 'Bouton manuel et index', en: 'manual knob', court: 'Bouton et index',
        role: "L'index montre la position du boisseau sur l'échelle. Sur plusieurs modèles, on peut débrayer le moteur et tourner le bouton à la main." },
      pChaud: { nom: "Bouche d'eau chaude", en: 'hot inlet', court: 'De la chaudière',
        role: "L'eau chaude qui sort de la chaudière entre ici." },
      pRetour: { nom: 'Bouche de retour', en: 'return inlet', court: 'Retour',
        role: "L'eau qui revient des planchers ou des radiateurs entre ici. Elle a déjà donné sa chaleur : elle est plus froide." },
      pMel: { nom: 'Bouche de sortie', en: 'mixed outlet', court: 'Sortie mélangée',
        role: "L'eau mélangée sort ici, à la température voulue. Elle part vers les planchers chauffants ou les radiateurs." }
    },
    etapes: [
      { titre: 'À quoi sert la vanne mélangeuse', mode: 'melange',
        texte: "La chaudière fait de l'eau très chaude. Un plancher chauffant a besoin d'eau tiède. La vanne mélangeuse prend un peu d'eau chaude de la chaudière et la mélange avec de l'eau de retour, déjà refroidie. On obtient la bonne température sans toucher à la chaudière.", val: parts },
      { titre: 'Comment elle est faite', mode: 'melange', hi: ['corps', 'boisseau', 'pChaud', 'pRetour', 'pMel'],
        texte: "Le corps a trois bouches. À gauche, l'eau chaude de la chaudière. En bas, l'eau de retour. À droite, la sortie vers les planchers ou les radiateurs. Au centre, le boisseau tourne. Par-devant, un moteur le fait tourner." },
      { titre: 'Tout chaud', mode: 'chaud', cadre: 'coeur', hi: ['boisseau'],
        texte: "Le boisseau bouche l'entrée de retour. Toute l'eau vient de la chaudière. L'eau part au plus chaud.", val: parts },
      { titre: 'Mélange', mode: 'melange', cadre: 'coeur', hi: ['boisseau'],
        texte: "Le boisseau est entre les deux. Une part d'eau chaude et une part d'eau de retour entrent en même temps. Elles se mélangent dans le corps : l'eau sort tiède. Plus le boisseau ouvre le côté chaud, plus l'eau sort chaude.", val: parts },
      { titre: 'Tout retour', mode: 'retour', cadre: 'coeur', hi: ['boisseau'],
        texte: "Le boisseau bouche l'entrée chaude. L'eau de retour repart telle quelle. Aucune chaleur de la chaudière n'entre. Si la vanne reste prise dans cette position, les pièces restent froides même si la chaudière chauffe.", val: parts },
      { titre: 'Où elle se place, quoi vérifier', mode: 'melange', hi: ['pChaud', 'pRetour', 'pMel'],
        texte: "On la place au départ de la boucle qui demande de l'eau moins chaude. On respecte le marquage des trois bouches. On vérifie que l'index bouge quand le régulateur demande plus ou moins de chaleur. Une vanne grippée ne bouge plus : on l'essaie à la main.",
        val: 'Emplacement et raccordement : à valider sur le plan du réseau et dans le manuel du fabricant' }
    ]
  };

  /* ============================== 6. CLAPET ANTIRETOUR ============================== */
  function etatClapet(e) { return 'Débit : ' + pc(e.debit) + (e.ouv > .05 ? ' · battant levé' : ' · battant fermé') + ' (pour illustrer)'; }
  CAT.clapet = {
    nom: 'Clapet antiretour', sous: 'à battant', menu: "L'eau passe dans un seul sens",
    vue: [.5, .34, 1], vueCoupe: [.12, .14, 1],
    modes: [{ id: 'marche', nom: 'Circulateur en marche', titre: "Le battant se lève, l'eau passe" }, { id: 'arret', nom: 'Circulateur arrêté', titre: 'Le battant retombe et ferme le passage' }, { id: 'coince', nom: 'Battant coincé', titre: 'Une saleté empêche le battant de fermer' }],
    cles: [[ROUGE, 'Eau chaude du départ']],
    fiches: {
      corps: { nom: 'Corps de laiton', en: 'body', court: 'Corps',
        role: "L'eau le traverse dans un seul sens. Une flèche moulée sur le corps montre ce sens : on la respecte quand on installe le clapet." },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège',
        role: "Le bord rond sur lequel le battant s'appuie pour fermer. Une saleté sur le siège suffit pour que le clapet ne ferme plus." },
      battant: { nom: 'Battant', en: 'swing disc', court: 'Battant',
        role: "Un disque pendu à une charnière. L'eau poussée par le circulateur le soulève et passe. Quand l'eau arrête, il retombe par son poids et ferme le passage." },
      axe: { nom: 'Axe de charnière', en: 'hinge pin', court: 'Axe de charnière',
        role: "La petite tige autour de laquelle le battant pivote. Elle est en haut : le battant pend et se ferme tout seul." },
      bouchon: { nom: "Bouchon d'accès", en: 'access cap', court: "Bouchon d'accès",
        role: "On le dévisse pour nettoyer le siège ou changer le battant, sans démonter la tuyauterie." },
      tuyaux: { nom: 'Tuyaux du réseau', en: 'system piping', court: 'Tuyau',
        role: "Le clapet se pose sur le tuyau, dans une position où le battant peut retomber tout seul.",
        val: 'Positions de montage permises : à valider selon le fabricant' }
    },
    etapes: [
      { titre: 'À quoi sert le clapet antiretour', mode: 'marche',
        texte: "Le clapet antiretour laisse passer l'eau dans un seul sens. Quand le circulateur arrête, il empêche l'eau de revenir à l'envers. Il empêche aussi l'eau chaude de monter toute seule dans les tuyaux : sans lui, une pièce pourrait chauffer sans que le thermostat le demande.", val: etatClapet },
      { titre: 'Comment il est fait', mode: 'arret', cadre: 'coeur', hi: ['corps', 'siege', 'battant', 'axe', 'bouchon'],
        texte: "Dans le corps, un battant pend à une charnière. Fermé, il s'appuie sur un siège rond. Un bouchon sur le dessus donne accès à l'intérieur. Sur le corps, une flèche moulée montre le sens de l'eau." },
      { titre: 'Circulateur en marche', mode: 'marche', cadre: 'coeur', hi: ['battant'],
        texte: "Le circulateur pousse l'eau. L'eau soulève le battant et passe dessous. Plus le débit est fort, plus le battant se lève.", val: etatClapet },
      { titre: 'Circulateur arrêté', mode: 'arret', cadre: 'coeur', hi: ['battant', 'siege'],
        texte: "Le circulateur arrête. Le battant retombe sur son siège par son poids. L'eau chaude est plus légère que l'eau froide : elle voudrait monter toute seule, par gravité. Mais cette poussée est trop faible pour lever le battant. L'eau reste sur place.",
        val: 'Selon le modèle : battant simple ou clapet de gravité lesté (à valider selon le fabricant)' },
      { titre: 'Battant coincé', mode: 'coince', cadre: 'coeur', hi: ['siege', 'bouchon'],
        texte: "Une saleté est prise sur le siège. Le battant ne ferme plus. Circulateur arrêté, l'eau chaude continue de monter doucement par gravité. Le signe : un radiateur ou une zone reste chaude sans demande du thermostat. On ouvre le bouchon et on nettoie le siège.", val: etatClapet },
      { titre: 'Où il se place, quoi vérifier', mode: 'marche', hi: ['tuyaux', 'bouchon'],
        texte: "On le place à la sortie du circulateur ou au départ de chaque zone. On respecte la flèche du corps. On laisse le bouchon accessible pour l'entretien.",
        val: 'Emplacement et position de montage : à valider sur le plan du réseau et selon le fabricant' }
    ]
  };

  /* ============================== 7. AQUASTAT À IMMERSION L4006A ============================== */
  var JAUNE = '#ffb400', VERT = '#19c56b', GRISFIL = '#59606a';
  function fc(f) { return Math.round(f) + ' °F (' + Math.round((f - 32) * 5 / 9) + ' °C)'; }
  function dfc(f) { return f + ' °F (' + Math.round(f * 5 / 9) + ' °C)'; }
  var NOTICE_A = "à valider sur la notice de l'aquastat";
  function etatAqua(s) {
    return 'Eau : ' + fc(s.temp) + ' · contact ' + (s.ferme ? 'fermé · brûleur en marche' : 'ouvert · brûleur arrêté') + ' · exemple : consigne ' + fc(s.consigne) + ', différentiel ' + dfc(s.diff) + ' (à valider)';
  }
  CAT.aquastat = {
    nom: 'Aquastat', sous: 'à immersion L4006A (haute limite)', menu: "L'interrupteur qui surveille l'eau de la chaudière",
    vue: [.8, .26, .62], vueCoupe: [.5, .16, 1],
    modes: [], modeDefaut: 'auto', titreMarche: "Voir l'eau chauffer et le courant passer",
    aide: "Touche un composant pour afficher sa fiche. « Coupe » enlève le couvercle. Bouge le curseur « Température de l'eau » pour faire basculer le contact. « Suivant » lance les étapes.",
    curseur: { nom: "Température de l'eau", min: 100, max: 240, pas: 1, val: 140, unite: ' °F', format: fc },
    cles: [[ROUGE, 'Eau chaude'], [BLEU, 'Eau refroidie'], [JAUNE, 'Le courant passe']],
    fiches: {
      chaudiere: { nom: 'Chaudière (un bout, en coupe)', en: 'boiler (section)', court: 'Chaudière',
        role: "Un morceau de la chaudière, coupé pour voir l'eau : la paroi d'acier, l'isolant et la jaquette de tôle. L'aquastat surveille la température de cette eau." },
      puits: { nom: "Puits d'immersion (doigt de gant)", en: 'immersion well', court: 'Puits (doigt de gant)',
        role: "Un tube de laiton fermé au bout, vissé dans la chaudière. Il trempe dans l'eau. Le bulbe se glisse dedans, au sec. Comme le puits reste vissé, on peut enlever l'aquastat sans vider la chaudière. Son long col traverse l'isolant.",
        val: 'Filetage 1/2 ou 3/4 po NPT ; col pour jusqu\'à 3 po d\'isolant (' + NOTICE_A + ')' },
      bulbe: { nom: 'Bulbe et capillaire (élément sensible)', en: 'sensing bulb and capillary', court: 'Bulbe et capillaire',
        role: "Le bulbe est un petit tube de cuivre rempli d'un liquide. On le pousse jusqu'au fond du puits, avec de la pâte conductrice de chaleur. Quand l'eau chauffe, le liquide prend de l'expansion et pousse dans le capillaire, le tube très fin qui va au boîtier. On ne plie jamais le capillaire serré. En montage horizontal, l'élément sort du dos du boîtier ; en montage vertical, il se fixe sous le boîtier.",
        val: 'Bulbe : environ 3/8 po × 2-7/8 po (10 × 73 mm) ; pâte conductrice : ' + NOTICE_A },
      bride: { nom: 'Bride de fixation', en: 'adapter clamp', court: 'Bride (2 vis)',
        role: "Elle serre le boîtier sur le bout du puits avec deux vis. On desserre les deux vis pour retirer l'aquastat ; le puits reste dans la chaudière." },
      boitier: { nom: 'Boîtier de tôle', en: 'case', court: 'Boîtier',
        role: "Une boîte étroite et haute. Elle porte le mécanisme et se fixe sur le puits. Les fils entrent par une débouchure pour conduit.",
        val: 'Environ 2 × 5-5/8 × 2-1/8 po (51 × 143 × 54 mm) (' + NOTICE_A + ')' },
      couvercle: { nom: 'Couvercle', en: 'cover', court: 'Couvercle',
        role: "Il tient avec une vis et protège le mécanisme et les bornes. On coupe le courant avant de l'enlever : les bornes sont juste derrière." },
      soufflet: { nom: 'Soufflet', en: 'bellows', court: 'Soufflet',
        role: "Une petite capsule de métal souple, au dos du boîtier, au bout du capillaire. Le liquide qui arrive du bulbe la gonfle. En gonflant, elle pousse le levier vers l'avant." },
      levier: { nom: 'Levier et ressort de consigne', en: 'lever and setpoint spring', court: 'Levier et ressort',
        role: "Le soufflet pousse le levier. Le ressort le retient. Plus le cadran est réglé haut, plus le ressort est serré : il faut de l'eau plus chaude pour que la vis du levier enfonce le poussoir de l'interrupteur.",
        val: 'Mécanisme reconstitué pour le dessin : ' + NOTICE_A },
      cadran: { nom: 'Cadran de réglage (consigne)', en: 'setpoint dial', court: 'Cadran de réglage',
        role: "Une roue graduée en degrés Fahrenheit. On la tourne pour amener la température voulue vis-à-vis du repère rouge : c'est la consigne, la température où le brûleur doit arrêter.",
        val: "Plage : 100 à 240 °F (38 à 116 °C) ; butée d'usine possible à 240 °F ; réglage de l'exemple : 180 °F (82 °C) (à valider selon la chaudière et la notice)" },
      differentiel: { nom: 'Roulette du différentiel', en: 'differential adjustment', court: 'Différentiel',
        role: "Elle règle l'écart entre la température où le contact ouvre et celle où il referme. Sans cet écart, le brûleur partirait et arrêterait sans arrêt.",
        val: 'Réglable de 5 à 30 °F (3 à 17 °C) ; exemple ici : 15 °F (8 °C) (' + NOTICE_A + ')' },
      interrupteur: { nom: 'Interrupteur à rupture brusque', en: 'snap-action switch', court: 'Interrupteur',
        role: "Un petit bloc noir entièrement fermé. Dedans, un contact bascule d'un coup sec quand on enfonce le poussoir rouge. Poussoir relâché : contact fermé, le courant passe. Poussoir enfoncé : contact ouvert. C'est un interrupteur simple : un seul circuit, ouvert ou fermé. Dans la vue en coupe, le bloc est coupé pour montrer la lame.",
        val: 'Capacité de l\'exemple : 8 A à 120 V (à valider sur la plaque de l\'aquastat)' },
      bornes: { nom: 'Bornes', en: 'terminals', court: 'Bornes',
        role: "Les deux vis où on branche les fils. L'aquastat se branche en série avec le brûleur, comme un interrupteur : un fil arrive, un fil repart.",
        val: 'Repères des bornes : ' + NOTICE_A },
      alim: { nom: 'Arrivée du courant (ligne)', en: 'line', court: 'Arrivée du courant',
        role: "Le fil noir qui arrive de l'alimentation, par le conduit. Il reste alimenté jusqu'à la borne même quand le contact est ouvert. On coupe le courant et on vérifie avec un appareil de mesure avant de toucher.",
        val: "Tension du circuit (120 V ou basse tension) : à valider selon l'installation" },
      cableBruleur: { nom: 'Fil vers le brûleur', en: 'to burner', court: 'Vers le brûleur',
        role: "Le fil rouge qui repart vers le brûleur. Jaune : le contact est fermé, le courant passe, le brûleur peut fonctionner. Éteint : le contact est ouvert, le brûleur est arrêté. La couleur des fils est un choix du dessin." }
    },
    etapes: [
      { titre: "À quoi sert l'aquastat", mode: 'auto', curseur: 140, cadre: 'tout', hi: ['chaudiere', 'boitier', 'cableBruleur'],
        texte: "L'aquastat à immersion surveille la température de l'eau de la chaudière. Ici, il sert de haute limite : si l'eau devient trop chaude, il coupe le brûleur. C'est un interrupteur commandé par la température. Tu peux bouger le curseur « Température de l'eau » à tout moment.", val: etatAqua },
      { titre: 'Le bulbe dans le puits', mode: 'auto', curseur: 140, cadre: 'puits', vue: [.14, .1, 1], hi: ['puits', 'bulbe', 'bride'],
        texte: "Le puits est vissé dans la chaudière et trempe dans l'eau. Le bulbe est glissé jusqu'au fond, avec de la pâte conductrice. Il prend la température de l'eau à travers le métal. Le capillaire va du bulbe au dos du boîtier. La bride serre le boîtier sur le puits.",
        val: 'Filetage du puits et pâte conductrice : ' + NOTICE_A },
      { titre: 'Dans le boîtier : les réglages', mode: 'auto', curseur: 140, cadre: 'boitier', vue: [1, .1, .34], hi: ['cadran', 'differentiel', 'interrupteur', 'bornes'],
        texte: "Couvercle enlevé, on voit de face le cadran de consigne, gradué en degrés Fahrenheit. Dessous, la roulette du différentiel. Plus bas, l'interrupteur à rupture brusque et les deux bornes.",
        val: 'Cadran : 100 à 240 °F ; différentiel : 5 à 30 °F ; exemple : consigne 180 °F (82 °C), différentiel 15 °F (8 °C) (à valider)' },
      { titre: "L'eau chauffe", mode: 'auto', curseur: 170, cadre: 'meca', vue: [.14, .08, 1], hi: ['soufflet', 'levier', 'interrupteur'],
        texte: "Le brûleur chauffe l'eau. Le liquide du bulbe prend de l'expansion et pousse dans le capillaire. Le soufflet gonfle et pousse le levier vers l'interrupteur. Le poussoir n'est pas encore enfoncé : le contact est fermé, le brûleur fonctionne.", val: etatAqua },
      { titre: 'À la consigne : le contact ouvre', mode: 'auto', curseur: 186, cadre: 'meca', vue: [.14, .08, 1], hi: ['levier', 'interrupteur'],
        texte: "L'eau atteint la consigne. La vis du levier enfonce le poussoir : le contact OUVRE d'un coup sec. Le fil d'arrivée reste alimenté jusqu'à la borne, mais plus rien ne passe vers le brûleur : il arrête. L'eau ne peut pas devenir plus chaude.", val: etatAqua },
      { titre: "L'eau refroidit : le contact referme", mode: 'auto', curseur: 160, cadre: 'tout', hi: ['differentiel', 'cableBruleur'],
        texte: "L'eau refroidit. Le soufflet dégonfle, le ressort ramène le levier. Quand l'eau a baissé du différentiel, le poussoir se relâche : le contact REFERME. Le courant passe de nouveau vers le brûleur.", val: etatAqua }
    ]
  };

  /* ============================== 8. RELAIS DE COMMUTATION RA832A ============================== */
  var NOTICE = 'à valider sur la notice du relais';
  function etatRelais(s) {
    return 'Thermostat : ' + (s.appel ? 'appel · bobine alimentée' : 'satisfait · bobine au repos') + ' · contacts ' + (s.ferme ? 'fermés (1→3, 1→4, X–X)' : 'ouverts') + ' · circulateur ' + (s.ferme ? 'en marche' : 'arrêté');
  }
  CAT.relais = {
    nom: 'Relais de commutation', sous: 'RA832A', menu: 'Le 24 V du thermostat commande le 120 V',
    vue: [.5, .22, 1], vueCoupe: [.06, .05, 1],
    modes: [{ id: 'appel', nom: 'Thermostat : appel', titre: 'Le thermostat demande du chauffage : il ferme son contact' },
      { id: 'satisfait', nom: 'Thermostat : satisfait', titre: 'La pièce est assez chaude : le thermostat ouvre son contact' }],
    modeDefaut: 'satisfait', titreMarche: 'Voir le courant passer',
    aide: "Touche un composant pour afficher sa fiche. « Coupe » enlève le couvercle. « En marche » allume les fils où le courant passe. « Suivant » lance les étapes.",
    cles: [[JAUNE, 'Le courant passe : 120 V'], [VERT, 'Le courant passe : 24 V']],
    fiches: {
      boitier: { nom: "Boîtier d'acier", en: 'steel case', court: 'Boîtier',
        role: "Une boîte de tôle peinte. Le dos se visse au mur ou sur une boîte électrique. Les câbles entrent par les débouchures rondes du dessous et des côtés : on défonce seulement celles qu'on utilise.",
        val: 'Environ 114 × 133 × 75 mm ; débouchures pour conduit de 1/2 po (' + NOTICE + ')' },
      couvercle: { nom: 'Couvercle', en: 'cover', court: 'Couvercle',
        role: "Il se glisse par-dessus le boîtier et tient avec une vis. Il protège les pièces sous tension. On coupe le courant avant de l'enlever : le 120 V est juste derrière.",
        val: 'Tensions de la plaque : 120 V et 24 V (à valider sur la plaque du relais)' },
      bornesT: { nom: 'Bornes T T (thermostat)', en: 'thermostat terminals', court: 'Bornes T T',
        role: "Les deux petites vis de gauche, sur la barrette du haut. On y branche les deux fils du thermostat. C'est de la basse tension : 24 V. On n'y branche jamais du 120 V.",
        val: 'Repères T T : ' + NOTICE },
      bornesX: { nom: 'Bornes X X (contact auxiliaire)', en: 'auxiliary contact terminals', court: 'Bornes X X',
        role: "Les deux petites vis de droite. Elles donnent sur un contact à part, isolé du reste. Ce contact n'a aucune tension à lui : il ferme seulement un autre circuit, en basse tension ou en millivolts. Il ferme en même temps que les deux autres.",
        val: 'Usage et capacité du contact X–X : ' + NOTICE },
      transfo: { nom: 'Transformateur 120 V → 24 V', en: 'transformer', court: 'Transformateur',
        role: "Un noyau de tôles d'acier empilées et un bobinage sous ruban jaune. Le primaire reçoit le 120 V des bornes 1 et 2. Le secondaire donne le 24 V du circuit du thermostat. Il est alimenté tout le temps.",
        val: 'Tensions et puissance (VA) : à valider sur la plaque du relais' },
      bobine: { nom: 'Bobine et culasse', en: 'relay coil and frame', court: 'Bobine',
        role: "Du fil de cuivre très fin enroulé autour d'un noyau de fer. Quand le 24 V passe dedans, le noyau devient un aimant. Dès que le courant arrête, il n'attire plus. La culasse d'acier porte la bobine et l'armature.",
        val: 'Tension de la bobine : 24 V (à valider sur la plaque)' },
      armature: { nom: 'Armature, peigne et ressort', en: 'armature', court: 'Armature',
        role: "Une plaquette de fer sur une charnière. L'aimant l'attire contre le noyau. Elle tire le peigne isolant, qui pousse les trois lames mobiles en même temps. Quand la bobine lâche, le ressort ramène l'armature." },
      contacts: { nom: 'Contacts (trois)', en: 'contacts', court: 'Contacts',
        role: "Des lames de laiton avec des pastilles argentées. Trois contacts ferment ensemble : 1→3 pour la charge principale, 1→4 pour une deuxième charge, et X–X, le contact auxiliaire isolé. Au repos, les trois sont ouverts.",
        val: 'Tension et courant maximal des contacts : à valider sur la plaque du relais' },
      capot: { nom: 'Capot transparent', en: 'dust cover', court: 'Capot transparent',
        role: "Un petit capot de plastique qui garde la poussière loin des contacts. Il est enlevé dans la vue intérieure pour bien voir l'armature bouger." },
      bornier: { nom: 'Bornier 1 2 3 4 (120 V)', en: 'line and load terminals', court: 'Bornier 1 2 3 4',
        role: "Quatre grosses vis séparées par des cloisons. 1 : fil vivant (L1). 2 : neutre (L2). 3 : charge principale, par exemple le circulateur, branché entre 3 et 2. 4 : deuxième charge facultative, par exemple un brûleur, branchée entre 4 et 2.",
        val: 'Rôle des bornes 1, 2, 3 et 4 : ' + NOTICE },
      cablage: { nom: 'Câblage interne', en: 'internal wiring', court: 'Câblage interne',
        role: "Les fils faits à l'usine. Bleu : le 24 V, du transformateur à une borne T, puis de l'autre borne T à la bobine et retour. Noir et blanc : le 120 V du transformateur. La barre de laiton part de la borne 1 et alimente les contacts. Rouge : vers la borne 3. Brun : vers la borne 4. Gris : les bornes X X.",
        val: 'Trajets et couleurs simplifiés : à valider avec le schéma de la notice' },
      thermostat: { nom: 'Thermostat mural', en: 'wall thermostat', court: 'Thermostat',
        role: "Un interrupteur commandé par la température de la pièce. Appel : il ferme, le 24 V passe. Satisfait : il ouvre. Dans le dessin, le petit levier du dessus glisse quand il est en appel." },
      cableT: { nom: 'Câble du thermostat (24 V)', en: 'thermostat cable', court: 'Câble du thermostat',
        role: "Un câble de basse tension à deux fils, du thermostat aux bornes T T. Vert : le courant 24 V passe.",
        val: 'Calibre du câble : à valider selon le code en vigueur' },
      alim: { nom: 'Alimentation 120 V', en: 'line supply', court: 'Alimentation 120 V',
        role: "Le câble qui arrive du panneau électrique : le fil noir va à la borne 1, le fil blanc à la borne 2. Il est alimenté tout le temps. On coupe le disjoncteur et on vérifie avec un appareil de mesure avant de toucher.",
        val: 'Branchement L1 sur 1 et L2 sur 2 : ' + NOTICE },
      cableCharge: { nom: 'Câble de la charge (120 V)', en: 'load cable', court: 'Câble de la charge',
        role: "Il va au circulateur : le fil noir part de la borne 3, le fil blanc revient à la borne 2. Jaune : le courant passe, le circulateur tourne. Attention : un fil qui n'est pas allumé peut quand même être sous tension. On vérifie toujours avant de toucher." },
      circulateur: { nom: 'Circulateur', en: 'circulator', court: 'Circulateur',
        role: "La charge de l'exemple, branchée entre les bornes 3 et 2. Le bouchon fendu au bout du moteur tourne quand le circulateur est alimenté." }
    },
    etapes: [
      { titre: 'À quoi sert le relais', mode: 'satisfait', hi: ['thermostat', 'boitier', 'circulateur'],
        texte: "Un thermostat fonctionne en basse tension : 24 V. Un circulateur ou un brûleur fonctionne en 120 V. Le thermostat ne peut pas les alimenter lui-même. Le relais de commutation fait le lien : le petit courant du thermostat commande des contacts qui laissent passer le 120 V.",
        val: "Tensions de l'exemple : 24 V et 120 V (à valider sur la plaque du relais)" },
      { titre: 'Les bornes', mode: 'satisfait', cadre: 'relais', hi: ['bornesT', 'bornesX', 'bornier'],
        texte: "En haut, quatre petites vis : T T pour le thermostat, X X pour le contact auxiliaire. En bas, quatre grosses vis pour le 120 V : 1 pour le fil vivant, 2 pour le neutre, 3 pour la charge, 4 pour une deuxième charge. Les lettres et les chiffres sont estampés près des vis.",
        val: 'Rôle des bornes T, X, 1, 2, 3 et 4 : ' + NOTICE },
      { titre: 'Le transformateur', mode: 'satisfait', cadre: 'relais', hi: ['transfo', 'bornier', 'bornesT'],
        texte: "Le transformateur reçoit le 120 V des bornes 1 et 2 et le change en 24 V. Il est alimenté tout le temps : ses fils restent allumés en jaune. Le 24 V est prêt. Il attend que le thermostat ferme le circuit entre les bornes T T.",
        val: 'Puissance du transformateur (VA) : à valider sur la plaque du relais' },
      { titre: 'Le thermostat ferme : la bobine est alimentée', mode: 'appel', phase: 1, cadre: 'meca', hi: ['bobine', 'armature'],
        texte: "La pièce est froide : le thermostat ferme son contact. Le 24 V fait le tour : transformateur, borne T, thermostat, autre borne T, bobine, retour au transformateur. Les fils s'allument en vert. La bobine devient un aimant. Regarde l'armature : elle n'a pas encore bougé.", val: etatRelais },
      { titre: "L'armature tire : les trois contacts ferment", mode: 'appel', cadre: 'meca', hi: ['armature', 'contacts'],
        texte: "L'aimant attire l'armature contre le noyau. Elle tire le peigne, et le peigne pousse les trois lames mobiles en même temps. Trois contacts ferment ensemble : 1→3, 1→4 et X–X.",
        val: 'Courant maximal des contacts : à valider sur la plaque du relais' },
      { titre: 'Le circulateur part', mode: 'appel', hi: ['bornier', 'cableCharge', 'circulateur'],
        texte: "Le 120 V de la borne 1 passe par le contact et sort par la borne 3. Il va au circulateur et revient par la borne 2 : le circulateur tourne. La borne 4 est alimentée elle aussi, mais rien n'y est branché ici. Le contact X–X est fermé, sans tension à lui. Le thermostat, lui, n'a jamais touché au 120 V.",
        val: etatRelais },
      { titre: 'Le thermostat ouvre : tout retombe', mode: 'satisfait', cadre: 'meca', hi: ['bobine', 'armature', 'contacts'],
        texte: "La pièce est assez chaude : le thermostat ouvre. Le 24 V ne passe plus, la bobine n'est plus un aimant. Le ressort ramène l'armature, les trois contacts ouvrent et le circulateur arrête. Le transformateur, lui, reste alimenté.", val: etatRelais }
    ]
  };

  /* ============================== 9. VALVE DE ZONE MOTORISÉE V8043E ============================== */
  var NOTICE_V = 'à valider sur la notice de la valve';
  function etatValve(s) {
    return 'Thermostat : ' + (s.appel ? 'appel · moteur alimenté' : 'satisfait · moteur sans courant') + ' · levier : ' + (s.levier === 'man' ? 'ouverture manuelle' : 'AUTO') + ' · valve ouverte à ' + pc(s.ouv) +
      ' · fin de course ' + (s.fin ? 'fermée · circulateur en marche' : 'ouverte · circulateur arrêté');
  }
  CAT.valvezone = {
    nom: 'Valve de zone', sous: 'motorisée V8043E', menu: 'Elle ouvre une zone quand son thermostat appelle',
    vue: [.5, .36, 1], vueCoupe: [.1, .34, 1],
    modes: [{ id: 'appel', nom: 'Thermostat : appel', titre: 'Le thermostat de la zone demande du chauffage' },
      { id: 'satisfait', nom: 'Thermostat : satisfait', titre: 'La zone est assez chaude' }],
    modeDefaut: 'satisfait', titreMarche: "Voir l'eau et le courant passer",
    options: [{ id: 'levier', etats: [{ id: 'auto', nom: 'Levier : AUTO', titre: 'Le moteur commande la valve' }, { id: 'man', nom: 'Levier : manuel', titre: 'Ouverture manuelle (MAN. OPEN) : la boule est écartée sans courant' }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » coupe le corps et enlève le couvercle. « En marche » montre l'eau et le courant. « Suivant » lance les étapes.",
    cles: [[ROUGE, 'Eau chaude'], [BLEU, 'Eau froide de la zone'], [VERT, 'Le courant passe : 24 V']],
    fiches: {
      tuyaux: { nom: 'Tuyau de cuivre', en: 'copper tube', court: 'Tuyau de cuivre',
        role: "Le tuyau de la zone. La valve se soude dessus. Avant de souder, on met le levier à l'ouverture manuelle pour écarter la boule du siège, et on ne surchauffe pas le corps.",
        val: 'Raccords à souder 3/4 po (' + NOTICE_V + ')' },
      corps: { nom: 'Corps de laiton', en: 'valve body', court: 'Corps',
        role: "Une valve à 2 voies, passage droit. L'eau entre d'un côté et sort de l'autre. Au milieu, une chambre ronde où la boule ouvre ou ferme le passage.",
        val: 'Environ 102 mm de haut × 89 mm de large × 60 mm de profond avec la tête (' + NOTICE_V + ')' },
      siege: { nom: 'Siège de laiton', en: 'seat', court: 'Siège',
        role: "Le bord rond où la boule vient s'appuyer. Boule sur le siège : l'eau ne passe pas." },
      equipage: { nom: 'Plaque, tige et boule', en: 'plate, stem and ball plug', court: 'Tige et boule',
        role: "La plaque ferme le dessus du corps. La tige d'acier inoxydable la traverse. En bas, un bras porte une boule de caoutchouc. Quand la tige tourne, la boule s'écarte du siège. Elle ferme contre le sens de l'eau. Elle tourne un peu sur elle-même et ne se pose jamais au même endroit : elle s'use moins.",
        val: 'Boule de caoutchouc (Buna-N), tige d\'inox : ' + NOTICE_V },
      joint: { nom: 'Joint torique', en: 'O-ring', court: 'Joint torique',
        role: "Un petit anneau de caoutchouc autour de la tige. Il empêche l'eau de monter dans la tête motorisée.", val: 'EPDM (' + NOTICE_V + ')' },
      couvercle: { nom: "Couvercle d'acier inoxydable", en: 'cover', court: 'Couvercle',
        role: "Il protège le moteur et les fils. La fente du devant laisse sortir le levier, avec les repères AUTO et MAN. OPEN. La tête motorisée se démonte sans vider le réseau.",
        val: 'Démontage de la tête : ' + NOTICE_V },
      moteur: { nom: 'Moteur synchrone 24 V', en: 'synchronous motor', court: 'Moteur 24 V',
        role: "Un petit moteur lent. Tant qu'il est alimenté, il tient la valve ouverte. Dès que le courant coupe, il ne retient plus rien : le ressort referme.",
        val: 'Environ 7 VA à 24 V (' + NOTICE_V + ')' },
      engrenages: { nom: 'Pignons et secteur denté', en: 'gear train', court: 'Pignons et secteur',
        role: "Le petit pignon du moteur fait tourner une roue, qui fait tourner le secteur denté fixé à la tige. Le moteur tourne vite et sans force ; la tige tourne lentement, avec force. Le doigt du secteur actionne la fin de course.",
        val: 'Disposition reconstituée pour le dessin : ' + NOTICE_V },
      ressort: { nom: 'Ressort de rappel', en: 'return spring', court: 'Ressort de rappel',
        role: "Le moteur le bande en ouvrant. Quand le courant coupe, il ramène la boule sur le siège. C'est pour ça que la valve est normalement fermée." },
      fincourse: { nom: 'Interrupteur de fin de course', en: 'end switch', court: 'Fin de course',
        role: "Un petit interrupteur actionné seulement quand la valve est complètement ouverte. Il donne alors l'ordre au circulateur, au relais ou à la chaudière. Ainsi, le circulateur ne pousse jamais contre une valve fermée.",
        val: 'Charge pilote 24 V, 50 VA (' + NOTICE_V + ')' },
      levier: { nom: "Levier d'ouverture manuelle", en: 'manual opener', court: 'Levier manuel',
        role: "En le poussant à MAN. OPEN, on écarte la boule du siège sans courant : pour souder, pour purger ou pendant une panne. La fin de course ne ferme pas en manuel. Quand le moteur est alimenté, le levier revient tout seul à AUTO.",
        val: 'Comportement de la fin de course en manuel : ' + NOTICE_V },
      filsMoteur: { nom: 'Fils jaunes (moteur)', en: 'motor leads', court: 'Fils jaunes : moteur',
        role: "Les deux fils jaunes alimentent le moteur en 24 V. Ils sont branchés en série avec le thermostat de la zone et un transformateur 24 V (le transformateur n'est pas dessiné). Vert : le courant passe.",
        val: 'Sur le modèle à bornier : bornes TH et TR (' + NOTICE_V + ')' },
      filsFin: { nom: 'Fils rouges (fin de course)', en: 'end switch leads', court: 'Fils rouges : fin de course',
        role: "Les deux fils rouges viennent de la fin de course. Ils vont au circulateur par un relais, ou à la commande de la chaudière. Vert : la fin de course est fermée, l'ordre de marche est donné.",
        val: 'Branchement selon l\'installation : ' + NOTICE_V },
      thermostat: { nom: 'Thermostat de la zone', en: 'zone thermostat', court: 'Thermostat de la zone',
        role: "Chaque zone a son thermostat et sa valve. Appel : il ferme, le moteur de la valve est alimenté. Satisfait : il ouvre, le ressort referme la valve." }
    },
    etapes: [
      { titre: 'À quoi sert la valve de zone', mode: 'satisfait', cadre: 'tout', hi: ['thermostat', 'couvercle', 'tuyaux'],
        texte: "Une maison peut être divisée en zones : un étage, une rallonge, un garage. Chaque zone a son thermostat et sa valve. La valve de zone laisse passer l'eau chaude seulement quand son thermostat appelle. Celle-ci est normalement fermée : sans courant, elle reste fermée.",
        val: 'Valve à 2 voies, tout ou rien, 24 V (' + NOTICE_V + ')' },
      { titre: 'Le corps et la boule', mode: 'satisfait', cadre: 'corps', vue: [.1, .16, 1], hi: ['corps', 'siege', 'equipage', 'joint'],
        texte: "Dans le corps de laiton, une boule de caoutchouc est appuyée sur le siège : le passage est fermé. La boule est au bout d'un bras fixé à la tige. D'un côté, l'eau chaude attend. De l'autre, l'eau de la zone est froide et ne bouge pas.",
        val: 'Corps et siège de laiton, tige d\'inox, joint torique EPDM, boule de Buna-N (' + NOTICE_V + ')' },
      { titre: 'La tête motorisée', mode: 'satisfait', cadre: 'tete', vue: [.25, .46, 1], hi: ['moteur', 'engrenages', 'ressort', 'fincourse', 'levier'],
        texte: "Au-dessus du corps, sous le couvercle : un petit moteur 24 V, des pignons et un secteur denté qui font tourner la tige, un ressort de rappel et un interrupteur de fin de course. Deux fils jaunes vont au moteur, deux fils rouges à la fin de course.",
        val: 'Intérieur de la tête reconstitué pour le dessin (' + NOTICE_V + ')' },
      { titre: 'Le thermostat appelle : le moteur ouvre', mode: 'appel', phase: 1, cadre: 'valve', hi: ['filsMoteur', 'moteur', 'equipage'],
        texte: "La zone est froide : son thermostat ferme. Le 24 V arrive au moteur par les fils jaunes. Le moteur fait tourner la tige : la boule s'écarte du siège et le ressort se bande. Dans la vraie vie, l'ouverture prend une dizaine de secondes. La fin de course n'est pas encore actionnée.",
        val: etatValve },
      { titre: 'La fin de course démarre le circulateur', mode: 'appel', cadre: 'valve', hi: ['fincourse', 'filsFin'],
        texte: "La valve est complètement ouverte. Le doigt du secteur appuie sur la fin de course : elle ferme. L'ordre part par les fils rouges vers le circulateur. Le circulateur démarre et l'eau chaude passe dans la zone.",
        val: etatValve },
      { titre: 'Le thermostat est satisfait : le ressort ferme', mode: 'satisfait', cadre: 'valve', hi: ['ressort', 'equipage', 'fincourse'],
        texte: "La zone est assez chaude : le thermostat ouvre. Le moteur n'est plus alimenté. Le ressort ramène la boule sur le siège. La fin de course ouvre et le circulateur arrête. L'eau de la zone ne bouge plus et refroidit lentement.",
        val: etatValve },
      { titre: 'Le levier manuel', mode: 'satisfait', levier: 'man', cadre: 'valve', hi: ['levier', 'equipage'],
        texte: "Sans courant, on peut pousser le levier à MAN. OPEN : la boule s'écarte du siège. On s'en sert pour souder la valve sans abîmer la boule, pour purger, ou pendant une panne. La fin de course ne ferme pas en manuel : le circulateur ne reçoit pas d'ordre. Quand le moteur est alimenté de nouveau, le levier revient à AUTO.",
        val: etatValve }
    ]
  };

  /* ============================== 10. CHAUDIÈRE ÉLECTRIQUE BTH Ultra ============================== */
  var GUIDE = "à valider dans le guide d'installation";
  function etatChaud(s) {
    return 'Dehors : ' + s.dehors + ' °C · thermostat : ' + (s.appel ? 'appel' : 'satisfait') + ' · pompe ' + (s.pompe ? 'en marche' : 'arrêtée') + ' · stages : ' + s.stages + ' sur 4 · sortie : ' + fc(s.sortie) + ' (exemple, à valider)';
  }
  CAT.chaudiere = {
    nom: 'Chaudière électrique', sous: 'BTH Ultra (18 kW)', menu: "Quatre éléments chauffent l'eau, un stage à la fois",
    vue: [-.5, .2, 1], vueCoupe: [.06, .08, 1],
    modes: [{ id: 'appel', nom: 'Thermostat : appel', titre: 'Le thermostat demande du chauffage (bornes R et W)' },
      { id: 'satisfait', nom: 'Thermostat : satisfait', titre: 'La maison est assez chaude' }],
    modeDefaut: 'satisfait', titreMarche: "Voir l'eau chauffer et le courant passer",
    curseur: { nom: 'Température dehors', min: -30, max: 15, pas: 1, val: -5, unite: ' °C' },
    aide: "Touche un composant pour afficher sa fiche. « Coupe » enlève le couvercle avant et coupe le réservoir. « En marche » montre l'eau et le courant. « Suivant » lance les étapes.",
    cles: [[ROUGE, 'Eau chaude (alimentation)'], [BLEU, 'Eau de retour'], [JAUNE, 'Le courant passe : 240 V ou 120 V'], [VERT, 'Le courant passe : 24 V']],
    fiches: {
      boitier: { nom: "Boîtier d'acier peint", en: 'cabinet', court: 'Boîtier',
        role: "Une chaudière murale compacte, montée à l'horizontale. Le boîtier bleu a des persiennes pour l'aération. Dedans : le réservoir à gauche et au centre, le compartiment électrique à droite.",
        val: 'Environ 21-1/2 po de long × 9 po de haut × 9-3/4 po de profond ; dégagements : 3 po sur les côtés, dessous et devant, 14 po au-dessus, 0 derrière (' + GUIDE + ')' },
      porte: { nom: 'Couvercle avant', en: 'front cover', court: 'Couvercle avant',
        role: "Il s'enlève pour l'entretien. Avant de l'ouvrir, on coupe le courant au disjoncteur : il y a du 240 V derrière. Le contrôleur et son afficheur sont sur la face avant.",
        val: "Modèle de l'exemple : 18 kW, 240 V monophasé (à valider sur la plaque signalétique)" },
      reservoir: { nom: "Réservoir d'acier isolé", en: 'insulated steel tank', court: 'Réservoir',
        role: "L'eau du réseau passe dedans. Il est couché dans le boîtier. L'eau entre froide par le retour, en dessous, se réchauffe au contact des éléments et ressort chaude par l'alimentation, sur le dessus. L'isolant garde la chaleur.",
        val: 'Pression : environ 12 lb/po² à froid, 30 lb/po² au maximum ; retour en dessous et alimentation sur le dessus (' + GUIDE + ')' },
      elements: { nom: 'Éléments chauffants à immersion (4)', en: 'immersion heating elements', court: 'Éléments (4)',
        role: "Quatre résistances qui trempent dans l'eau. Chacune est un stage. Dans le dessin, elles sont vissées par le bout gauche du réservoir : on les sort par ce côté, d'où le dégagement à garder du côté des éléments (côté à valider). Un élément ne doit jamais chauffer à sec : on remplit et on purge avant de mettre le courant.",
        val: 'Exemple : 18 kW = 4 × 4,5 kW (12 kW = 4 × 3 ; 24 kW = 4 × 6) (' + GUIDE + ')' },
      sonde: { nom: "Sonde de température d'eau", en: 'water temperature sensor', court: 'Sonde de température',
        role: "Elle mesure la température de l'eau près de la sortie. Le contrôleur s'en sert pour décider combien de stages il faut." },
      hautelimite: { nom: 'Haute limite à immersion', en: 'high limit', court: 'Haute limite',
        role: "Une sécurité : si l'eau devient trop chaude, elle coupe les éléments, peu importe ce que demande le contrôleur. Elle se réarme toute seule quand l'eau a refroidi. Certains modèles ont aussi une haute limite de surface à réarmement manuel.",
        val: 'Réarmement automatique : 210 °F (99 °C) ; de surface, réarmement manuel : 227 °F (108 °C) (' + GUIDE + ')' },
      tuyaux: { nom: 'Raccords et tuyaux', en: 'supply and return', court: 'Alimentation et retour',
        role: "L'alimentation sort sur le dessus, le retour entre en dessous. L'eau revient du réseau par le retour et repart chaude par l'alimentation.",
        val: 'Raccords 1 po NPT femelle ; positions du retour et de l\'alimentation : ' + GUIDE },
      soupape: { nom: 'Soupape de sûreté', en: 'relief valve', court: 'Soupape de sûreté',
        role: "La dernière protection contre la pression. Elle est sur le dessus, à gauche. Elle s'ouvre toute seule si la pression monte trop. Son tuyau de décharge descend vers le plancher. On ne la bouche jamais.",
        val: '30 lb/po² ; raccord 1 po réduit à 3/4 po (' + GUIDE + ')' },
      indicateur: { nom: 'Indicateur de température et de pression', en: 'temperature and pressure gauge', court: 'Indicateur',
        role: "Deux aiguilles : la température de l'eau et la pression du réseau. On le regarde à chaque visite.", val: 'Sur le dessus dans le dessin ; emplacement selon le modèle (' + GUIDE + ')' },
      vidange: { nom: 'Robinet de vidange', en: 'drain valve', court: 'Robinet de vidange',
        role: "En dessous, au point le plus bas. Il sert à vider la chaudière pour l'entretien ou pour changer un élément.", val: 'Raccord 1 po réduit à 3/4 po (' + GUIDE + ')' },
      circulateur: { nom: 'Circulateur (pompe)', en: 'circulator', court: 'Circulateur',
        role: "Il pousse l'eau dans la chaudière et dans le réseau. Le contrôleur le démarre dès que le thermostat appelle, avant les éléments. Le bouchon fendu au bout du moteur tourne quand il est alimenté.",
        val: 'Emplacement du circulateur : selon l\'installation (' + GUIDE + ')' },
      controleur: { nom: 'Contrôleur électronique', en: 'electronic controller', court: 'Contrôleur électronique',
        role: "Le cerveau de la chaudière. Il lit la sonde d'eau, le thermostat et la sonde extérieure. Il démarre la pompe, puis enclenche les stages un à un. Son afficheur rétroéclairé montre la température de sortie et le nombre de stages.",
        val: 'Plage de consigne : 50 à 190 °F ; maximum par défaut : 100 °F pour un plancher dans le béton, 175 °F pour des plinthes à ailettes (' + GUIDE + ')' },
      transfo: { nom: 'Transformateur 240 V → 24 V et fusible', en: 'transformer and fuse', court: 'Transformateur et fusible',
        role: "Il fournit le 24 V du contrôleur, du thermostat et des bobines. Le fusible le protège.", val: '40 VA (' + GUIDE + ')' },
      contacteur: { nom: 'Contacteur 4 pôles', en: '4-pole contactor', court: 'Contacteur 4 pôles',
        role: "Un gros relais à quatre contacts. Sa bobine fonctionne en 24 V. Quand elle tire, les quatre contacts ferment ensemble et le 240 V peut aller vers les éléments. Sans demande de chaleur, il est ouvert.",
        val: 'Bobine 24 V ; rôle exact dans le circuit : ' + GUIDE },
      relais: { nom: 'Relais de puissance', en: 'power relays', court: 'Relais de puissance',
        role: "Ils alimentent les éléments, un stage à la fois, sur l'ordre du contrôleur. Le voyant vert du dessin montre le stage en marche. Le contrôleur fait la rotation des stages pour les user également.",
        val: 'Nombre de relais et rotation des stages : ' + GUIDE },
      barrette: { nom: 'Barrette basse tension', en: 'low-voltage terminal strip', court: 'Barrette basse tension',
        role: "C, R, W : le thermostat (la demande de chaleur se fait entre R et W). S1 S1 : la sonde extérieure. PP : la pompe. E1, E2 et AUX : la biénergie.",
        val: 'PP : pompe 120 V, 5 A au maximum ; rôle de chaque borne : ' + GUIDE },
      bornier: { nom: 'Bornier de puissance', en: 'power terminal block', court: 'Bornier de puissance',
        role: "L'alimentation 240 V arrive ici : L1, L2 et la mise à la terre (MALT). On serre bien les fils : une connexion lâche chauffe.",
        val: 'Calibre des fils et du disjoncteur selon la puissance : ' + GUIDE },
      cablage: { nom: 'Câblage interne', en: 'internal wiring', court: 'Câblage interne',
        role: "Noir : L1, le fil commun des quatre éléments. Rouge : L2, du bornier au contacteur, puis des relais à chaque élément. Gris : le 24 V et la commande du contacteur et des relais. Jaune allumé : le 240 V passe.",
        val: 'Câblage simplifié pour le dessin : à valider avec le schéma électrique collé dans la chaudière' },
      alim: { nom: 'Alimentation 240 V', en: 'power supply', court: 'Alimentation 240 V',
        role: "Le câble qui arrive du panneau électrique, par le dessous, à droite. Il est sous tension tout le temps. On coupe le disjoncteur et on vérifie avec un appareil de mesure avant de toucher.",
        val: '240 V monophasé (' + GUIDE + ')' },
      thermostat: { nom: 'Thermostat mural', en: 'thermostat', court: 'Thermostat',
        role: "Il ferme le circuit entre R et W quand la maison a froid : c'est la demande de chaleur. Il fonctionne en 24 V." },
      cablePompe: { nom: 'Câble de la pompe', en: 'pump cable', court: 'Câble de la pompe',
        role: "Il part des bornes PP et va au circulateur. Jaune : la pompe est alimentée.", val: '120 V, 5 A au maximum (' + GUIDE + ')' }
    },
    etapes: [
      { titre: 'À quoi sert la chaudière électrique', mode: 'satisfait', curseur: -5, cadre: 'tout', hi: ['boitier', 'thermostat', 'circulateur', 'tuyaux'],
        texte: "La chaudière électrique chauffe l'eau du réseau de chauffage avec des éléments électriques. Pas de flamme, pas de cheminée. L'eau revient froide par le retour, traverse le réservoir et repart chaude vers les planchers ou les plinthes.",
        val: "Modèle de l'exemple : 18 kW, 240 V monophasé (à valider sur la plaque signalétique)" },
      { titre: 'Le réservoir et les quatre éléments', mode: 'satisfait', cadre: 'reservoir', hi: ['reservoir', 'elements', 'tuyaux'],
        texte: "Le réservoir d'acier est couché dans le boîtier, entouré d'isolant. Quatre éléments chauffants trempent dans l'eau, vissés par le bout gauche. Le retour arrive en dessous, l'alimentation repart sur le dessus.",
        val: '18 kW = 4 × 4,5 kW ; position des éléments reconstituée pour le dessin (' + GUIDE + ')' },
      { titre: 'Le compartiment électrique', mode: 'satisfait', cadre: 'elec', hi: ['controleur', 'transfo', 'contacteur', 'relais', 'barrette', 'bornier'],
        texte: "Sur la face avant : le contrôleur électronique. À droite du réservoir : le transformateur 24 V et son fusible, le contacteur 4 pôles, les relais de puissance, la barrette basse tension et le bornier de puissance L1, L2 et mise à la terre.",
        val: 'Disposition reconstituée pour le dessin (' + GUIDE + ')' },
      { titre: 'Les sécurités', mode: 'satisfait', cadre: 'chaud', hi: ['sonde', 'hautelimite', 'soupape', 'indicateur'],
        texte: "La sonde mesure la température de l'eau. La haute limite coupe les éléments si l'eau devient trop chaude. Sur le dessus : la soupape de sûreté, qui s'ouvre si la pression monte trop, et l'indicateur de température et de pression.",
        val: 'Haute limite : 210 °F (99 °C) ; soupape : 30 lb/po² (' + GUIDE + ')' },
      { titre: 'Le thermostat appelle : la pompe part', mode: 'appel', phase: 1, cadre: 'tout', hi: ['thermostat', 'barrette', 'circulateur'],
        texte: "La maison a froid : le thermostat ferme le circuit entre R et W. Le contrôleur reçoit la demande de chaleur. Il démarre d'abord la pompe, par les bornes PP : l'eau circule. Les éléments ne sont pas encore alimentés.", val: etatChaud },
      { titre: "Les stages s'enclenchent un à un", mode: 'appel', curseur: -5, cadre: 'chaud', hi: ['contacteur', 'relais', 'elements'],
        texte: "Le contacteur ferme. Puis le contrôleur enclenche les stages l'un après l'autre, pas tous ensemble. Chaque élément alimenté rougit et son fil s'allume. Le contrôleur ajoute ou enlève des stages pour tenir la consigne.", val: etatChaud },
      { titre: 'Plus il fait froid, plus de stages', mode: 'appel', curseur: -25, cadre: 'chaud', hi: ['controleur', 'elements'],
        texte: "Avec la sonde extérieure, la consigne monte quand il fait plus froid dehors. Il faut alors plus de stages. Bouge le curseur « Température dehors » pour voir. Pour l'exemple, le nombre de stages suit seulement la température dehors : la vraie chaudière décide aussi avec la température de l'eau.", val: etatChaud },
      { titre: 'Demande satisfaite : la pompe continue un peu', mode: 'satisfait', cadre: 'tout', hi: ['thermostat', 'circulateur'],
        texte: "La maison est assez chaude : le thermostat ouvre. Les stages retombent et le contacteur ouvre. La pompe continue un moment pour sortir la chaleur qui reste dans le réservoir, puis elle arrête.",
        val: 'Temps de pompe après la demande : 30 secondes par défaut (animé plus vite) (' + GUIDE + ')' },
      { titre: "L'entretien", mode: 'satisfait', cadre: 'reservoir', hi: ['elements', 'vidange', 'boitier'],
        texte: "Avant d'enlever le couvercle, on coupe le courant au disjoncteur et on vérifie avec un appareil de mesure. Les éléments se retirent par le bout du réservoir : il faut garder le dégagement de ce côté. On vide le réservoir par le robinet de vidange avant de dévisser un élément.",
        val: 'Dégagement du côté des éléments : 14 po ; côté à valider (' + GUIDE + ')' }
    ]
  };

  /* ============================== 11. TRANSFORMATEUR DE COMMANDE AT72D ============================== */
  var PLAQUE_T = 'à valider sur l\'étiquette du transformateur';
  function chargeT(n) { return n + (n > 1 ? ' valves · ' : ' valve · ') + n * 7 + ' VA sur 40'; }
  function etatTransfo(s) {
    return 'Courant : ' + (s.courant ? 'en marche' : 'coupé') + ' · charge : ' + chargeT(s.valves) + (s.surcharge ? ' · Surcharge : le transformateur chauffe' : ' · charge permise') + ' (7 VA par valve : exemple, à valider)';
  }
  CAT.transfo = {
    nom: 'Transformateur', sous: 'de commande AT72D (24 V, 40 VA)', menu: 'Il change le 120 V en 24 V pour les commandes',
    vue: [.75, .34, 1], vueCoupe: [.1, .1, 1],
    modes: [{ id: 'on', nom: 'Courant : en marche', titre: 'Le primaire est alimenté en 120 V' }, { id: 'off', nom: 'Courant : coupé', titre: 'Le disjoncteur est ouvert' }],
    modeDefaut: 'on', titreMarche: 'Voir le courant passer',
    curseur: { nom: 'Charge branchée', min: 1, max: 7, pas: 1, val: 1, unite: '', format: chargeT },
    aide: "Touche un composant pour afficher sa fiche. « Coupe » coupe le noyau et la bobine et ouvre la boîte. « En marche » montre le courant. « Suivant » lance les étapes.",
    cles: [[JAUNE, 'Le courant passe : 120 V'], [VERT, 'Le courant passe : 24 V'], ['#5aa8ff', 'Champ magnétique dans le noyau']],
    fiches: {
      boite: { nom: 'Boîte de jonction', en: 'junction box', court: 'Boîte de jonction',
        role: "Une boîte d'acier galvanisé de 4 po sur 4 po. Les raccords en 120 V se font dedans, à l'abri. Le câble d'alimentation y entre par un connecteur. La boîte est mise à la terre.",
        val: 'Boîte 4 × 4 po ; mise à la terre selon le code en vigueur (à valider)' },
      plaque: { nom: 'Plaque de montage', en: 'mounting plate', court: 'Plaque de montage',
        role: "Le transformateur est fixé sur une plaque qui se visse sur la boîte et lui sert de couvercle. Il existe aussi des montages à pattes ou sur une débouchure.",
        val: 'Types de montage : ' + PLAQUE_T },
      noyau: { nom: 'Noyau de tôles feuilletées', en: 'laminated core', court: 'Noyau de tôles',
        role: "Un paquet de minces tôles d'acier, en forme de E et de I. Le champ magnétique y circule facilement. Des tôles minces et isolées entre elles chauffent moins qu'un bloc plein. La lueur bleue du dessin représente le champ magnétique : dans la vraie vie, on ne le voit pas." },
      etrier: { nom: "Étrier d'acier", en: 'mounting strap', court: 'Étrier',
        role: "Il serre le paquet de tôles et tient le transformateur sur la plaque." },
      carcasse: { nom: 'Carcasse de bobine', en: 'bobbin', court: 'Carcasse de bobine',
        role: "Une bobine de plastique isolant autour de la jambe centrale du noyau. Les deux enroulements sont bobinés dessus." },
      primaire: { nom: 'Enroulement primaire (120 V)', en: 'primary winding', court: 'Primaire (120 V)',
        role: "Beaucoup de tours de fil de cuivre très fin. Il reçoit le 120 V. Le courant alternatif qui y passe crée un champ magnétique qui change de sens sans arrêt dans le noyau.",
        val: 'Environ 5 fois plus de tours que le secondaire (120 V / 24 V = 5) ; nombre de tours réel non connu' },
      secondaire: { nom: 'Enroulement secondaire (24 V)', en: 'secondary winding', court: 'Secondaire (24 V)',
        role: "Moins de tours, d'un fil plus gros. Le champ magnétique du noyau y fait naître une tension de 24 V. Il ne touche pas au primaire : aucun fil ne relie les deux. Un ruban isolant le recouvre.",
        val: '24 V, 40 VA, classe 2 (' + PLAQUE_T + ')' },
      bornes: { nom: 'Bornes à vis du secondaire (24 V)', en: 'secondary terminals', court: 'Bornes 24 V',
        role: "Deux vis sur le dessus, hors de la boîte. On y branche le circuit de commande : thermostat, valves de zone, relais. Si on fait toucher les deux bornes, c'est un court-circuit : le transformateur brûle.",
        val: 'À vide, on mesure souvent de 24 à 28 V (à valider au multimètre)' },
      filsPrimaire: { nom: 'Fils du primaire et marettes', en: 'primary leads and wire nuts', court: 'Fils du primaire',
        role: "Un fil noir et un fil blanc sortent de la bobine, traversent la plaque et se raccordent dans la boîte avec des marettes : noir avec noir, blanc avec blanc.",
        val: 'Couleurs des fils du primaire : ' + PLAQUE_T },
      alim: { nom: 'Câble 120 V', en: 'line supply', court: 'Câble 120 V',
        role: "Il arrive du panneau électrique. On coupe le disjoncteur et on vérifie avec un multimètre avant d'ouvrir la boîte." },
      cableBT: { nom: 'Câble basse tension (24 V)', en: 'low-voltage cable', court: 'Câble 24 V',
        role: "Un câble à deux fils. Il part des bornes 24 V, passe par le thermostat et va à la charge. Classe 2 veut dire que la puissance est limitée : ce câblage basse tension est permis sans conduit.",
        val: 'Règles du câblage de classe 2 : à valider selon le code en vigueur' },
      thermostat: { nom: 'Thermostat', en: 'thermostat', court: 'Thermostat',
        role: "Un interrupteur en série dans le circuit 24 V. Dans le dessin, il est fermé : la charge est alimentée." },
      charge: { nom: 'Charge : valve de zone 24 V', en: 'load', court: 'Charge (valve de zone)',
        role: "Ce que le transformateur alimente. Une seule valve est dessinée ; le curseur « Charge branchée » en ajoute d'autres pour le calcul. On additionne les VA de tout ce qui est branché.",
        val: 'Environ 7 VA par valve de zone ; un relais : quelques VA (à valider sur chaque appareil)' }
    },
    etapes: [
      { titre: 'À quoi sert le transformateur', mode: 'on', curseur: 1, cadre: 'tout', hi: ['alim', 'secondaire', 'cableBT', 'charge'],
        texte: "Les thermostats, les valves de zone et les relais fonctionnent en 24 V. La maison fournit du 120 V. Le transformateur de commande change le 120 V en 24 V. C'est lui qui alimente tout le circuit de commande.",
        val: '120 V → 24 V, 40 VA, classe 2 (' + PLAQUE_T + ')' },
      { titre: "L'extérieur et le montage", mode: 'on', curseur: 1, cadre: 'transfo', vue: [.6, .3, 1], hi: ['boite', 'plaque', 'etrier', 'noyau'],
        texte: "Le transformateur est monté sur une plaque. La plaque se visse sur une boîte de jonction de 4 po sur 4 po. On voit le noyau de tôles, l'étrier d'acier et la bobine recouverte de ruban, avec son étiquette.",
        val: 'Environ 60 × 70 × 55 mm ; aussi offert à pattes ou pour débouchure (' + PLAQUE_T + ')' },
      { titre: 'Le primaire dans la boîte, le secondaire dehors', mode: 'on', curseur: 1, cadre: 'transfo', hi: ['filsPrimaire', 'alim', 'bornes'],
        texte: "Le 120 V reste enfermé : les deux fils du primaire traversent la plaque et se raccordent dans la boîte, avec des marettes. Le 24 V, lui, est dehors : deux bornes à vis sur le dessus, faciles d'accès.",
        val: 'Noir avec noir, blanc avec blanc (' + PLAQUE_T + ')' },
      { titre: 'Dedans : deux enroulements, un noyau', mode: 'on', curseur: 1, cadre: 'bobine', hi: ['noyau', 'carcasse', 'primaire', 'secondaire'],
        texte: "Deux enroulements de cuivre sont bobinés l'un autour de l'autre, sur la même jambe du noyau. Ils ne se touchent pas. Le primaire fait un champ magnétique dans le noyau ; ce champ fait naître le courant dans le secondaire. C'est le champ qui transporte l'énergie.",
        val: 'Disposition des enroulements reconstituée pour le dessin' },
      { titre: 'Cinq pour un', mode: 'on', curseur: 1, cadre: 'bobine', hi: ['primaire', 'secondaire'],
        texte: "Le primaire a beaucoup de tours de fil fin. Le secondaire a cinq fois moins de tours, d'un fil plus gros. Cinq fois moins de tours, cinq fois moins de volts : 120 V devient 24 V. En échange, le secondaire peut donner cinq fois plus de courant.",
        val: 'Rapport 5 pour 1 : 120 V ÷ 5 = 24 V' },
      { titre: 'Ce que veut dire 40 VA', mode: 'on', curseur: 3, cadre: 'tout', hi: ['secondaire', 'charge'],
        texte: "40 VA, c'est la charge maximale : environ 1,67 A à 24 V. On additionne les VA de tout ce qui est branché. Bouge le curseur « Charge branchée » : trois valves de 7 VA font 21 VA, c'est permis.", val: etatTransfo },
      { titre: 'Surcharge et court-circuit', mode: 'on', curseur: 7, cadre: 'transfo', hi: ['secondaire', 'bornes'],
        texte: "Sept valves font 49 VA : c'est trop. Le transformateur chauffe, et à la longue il brûle. Un court-circuit entre les deux bornes 24 V le brûle encore plus vite. Certains modèles ont un fusible ou un disjoncteur intégré. Si la charge dépasse 40 VA, on prend un transformateur plus gros ou on en ajoute un.", val: etatTransfo },
      { titre: 'La vérification au multimètre', mode: 'on', curseur: 1, cadre: 'transfo', hi: ['filsPrimaire', 'bornes'],
        texte: "On mesure d'abord le primaire : 120 V entre le noir et le blanc. Puis le secondaire, aux deux bornes à vis : environ 24 à 28 V quand rien n'est branché. 120 V au primaire et rien au secondaire : le transformateur est brûlé. Rien au primaire : on cherche du côté du disjoncteur.",
        val: 'Tension à vide du secondaire : à valider au multimètre' }
    ]
  };

  /* ============================== 12. COLLECTEUR DE PLANCHER RADIANT ============================== */
  var FAB_C = 'à valider avec le fabricant du collecteur';
  function lmin(d) { return (Math.round(d * 10) / 10).toFixed(1).replace('.', ',') + ' L/min'; }
  function etatColl(s) {
    var z = []; for (var j = 1; j <= 4; j++) z.push('boucle ' + j + ' : ' + (s['z' + j] === 'ouverte' ? lmin(s.debits[j - 1]) : 'fermée'));
    return 'Circulateur ' + (s.pompe ? 'en marche' : 'arrêté') + ' ; ' + z.join(' ; ') +
      (s.pompe && s.ouvertes === 0 ? ' ; toutes les zones sont fermées : le circulateur pousse contre des robinets fermés, il faut une dérivation, une soupape différentielle ou un arrêt par les fins de course' : '') + ' ; à valider : débits de l\'exemple';
  }
  function zoneC(n) { return { id: 'z' + n, bascule: true, nom: 'Zone ' + n, etats: [{ id: 'ouverte', nom: 'Zone ' + n, titre: 'Zone ' + n + ' : ouverte (touche pour fermer ou ouvrir)' }, { id: 'fermee', nom: 'Zone ' + n }] }; }
  CAT.collecteur = {
    nom: 'Collecteur', sous: 'de plancher radiant (4 boucles)', menu: "Il partage l'eau chaude entre les boucles du plancher",
    vue: [.5, .5, 1], vueCoupe: [.22, .42, 1],
    modes: [{ id: 'marche', nom: 'Circulateur : en marche', titre: "Le circulateur pousse l'eau dans les boucles" }, { id: 'arret', nom: 'Circulateur : arrêté', titre: "L'eau ne circule plus" }],
    modeDefaut: 'marche', titreMarche: "Voir l'eau circuler",
    options: [zoneC(1), zoneC(2), zoneC(3), zoneC(4)],
    curseur: { nom: 'Débit de la boucle 1', min: 0, max: 30, pas: 1, val: 12, unite: '', format: function (v) { return lmin(v / 10); } },
    aide: "Touche un composant pour afficher sa fiche. « Coupe » tranche la barre de retour et ses robinets. « En marche » montre l'eau. « Suivant » lance les étapes.",
    cles: [[ROUGE, 'Eau chaude (alimentation)'], [BLEU, 'Eau refroidie (retour)'], [VERT, 'Tête alimentée en 24 V : zone ouverte']],
    fiches: {
      barreAlim: { nom: "Barre d'alimentation", en: 'supply manifold', court: "Barre d'alimentation",
        role: "La barre du haut, avec le repère rouge. L'eau chaude y arrive et se partage entre les départs. Chaque départ a son débitmètre.", val: 'Barre de laiton ou d\'inox de 1 po ; ' + FAB_C },
      barreRetour: { nom: 'Barre de retour', en: 'return manifold', court: 'Barre de retour',
        role: "La barre du bas, avec le repère bleu. L'eau refroidie de chaque boucle y revient. Chaque retour a son robinet à tête. Dans la coupe, on voit le passage et les sièges.", val: 'Barre de 1 po ; ' + FAB_C },
      debitmetres: { nom: 'Débitmètres à voyant', en: 'flow meters', court: 'Débitmètres',
        role: "Un petit tube transparent gradué sur chaque départ. Le flotteur rouge monte avec le débit. On tourne la bague du dessus pour régler le débit de la boucle : c'est l'équilibrage.",
        val: 'Gradué en L/min ou en gal US/min ; plage du débitmètre ; ' + FAB_C },
      tetes: { nom: 'Têtes électrothermiques', en: 'thermal actuators', court: 'Têtes électrothermiques',
        role: "Un petit cylindre blanc vissé sur chaque robinet de retour. Quand le thermostat de la zone appelle, la tête reçoit du 24 V, chauffe et ouvre le robinet. Sans courant, le robinet ferme. Elle met quelques minutes à ouvrir.",
        val: '24 V ; normalement fermée ; temps d\'ouverture de quelques minutes ; ' + FAB_C },
      clapets: { nom: 'Clapets des robinets à tête', en: 'valve inserts', court: 'Clapet',
        role: "Sous chaque tête, une tige porte un disque. Disque levé : l'eau de la boucle passe dans la barre de retour. Disque sur son siège : la boucle est arrêtée." },
      raccords: { nom: 'Raccords à compression', en: 'compression fittings', court: 'Raccords à compression',
        role: "Un écrou serre une bague sur le tuyau PEX. Il y a un raccord par départ et un par retour. On coupe le tuyau d'équerre et on met l'insert avant de serrer.", val: 'Pour PEX de 1/2 po ; type de raccord et couple de serrage ; ' + FAB_C },
      pex: { nom: 'Tuyaux PEX (les boucles)', en: 'PEX loops', court: 'Boucles de PEX',
        role: "Chaque boucle est un seul tuyau, sans joint dans la dalle. Elle part de la barre d'alimentation, serpente dans la dalle et revient à la barre de retour. Le PEX a une barrière d'oxygène pour protéger les pièces d'acier du réseau.",
        val: 'PEX de 1/2 po à barrière d\'oxygène ; environ 300 pi au maximum par boucle ; à valider avec le fabricant du tuyau' },
      dalle: { nom: 'Dalle de béton (ouverte pour voir)', en: 'concrete slab', court: 'Dalle de béton',
        role: "Les tuyaux sont noyés dans le béton. La dalle se réchauffe et chauffe la pièce doucement. Dans le dessin, le béton est enlevé au-dessus des tuyaux pour voir les boucles.", val: 'Épaisseur de la dalle et enrobage des tuyaux ; à valider selon les plans' },
      isolant: { nom: 'Isolant sous la dalle', en: 'under-slab insulation', court: 'Isolant',
        role: "Il empêche la chaleur de partir vers le sol. Sans lui, on chauffe la terre.", val: 'Épaisseur et type d\'isolant ; à valider selon les plans et le code en vigueur' },
      purgeurs: { nom: "Purgeurs d'air automatiques", en: 'automatic air vents', court: "Purgeurs d'air",
        role: "Un au bout de chaque barre, au point haut. L'air qui arrive au collecteur sort par là. On laisse le petit capuchon desserré." },
      vidanges: { nom: 'Robinets de vidange et de remplissage', en: 'fill and drain valves', court: 'Vidange et remplissage',
        role: "Un sous chaque bout de barre, avec un bouchon. On y branche un boyau pour remplir et purger le plancher, une boucle à la fois." },
      thermometres: { nom: 'Thermomètres', en: 'thermometers', court: 'Thermomètres',
        role: "Un sur chaque barre. On compare la température de l'alimentation et celle du retour : l'écart dit si la dalle prend bien la chaleur.",
        val: 'Plancher dans le béton : environ 100 °F (38 °C) à l\'alimentation ; écart aller-retour d\'environ 10 °F ; à valider selon la conception' },
      isolement: { nom: "Robinets d'isolement", en: 'isolation valves', court: "Robinets d'isolement",
        role: "Un robinet à tournant sphérique à l'entrée de chaque barre : poignée rouge à l'alimentation, bleue au retour. On les ferme pour isoler le collecteur du reste du réseau." },
      supports: { nom: 'Supports muraux', en: 'mounting brackets', court: 'Supports',
        role: "Deux supports tiennent les barres au mur. La barre du haut est plus près du mur : ses tuyaux descendent derrière la barre du bas." },
      arrivee: { nom: 'Arrivée et départ, circulateur', en: 'supply, return and circulator', court: 'Arrivée et circulateur',
        role: "L'eau chaude arrive de la chaudière, poussée par le circulateur, et y retourne par le tuyau du bas. Une vanne de mélange, non dessinée, baisse la température de l'eau avant le collecteur.",
        val: 'Position du circulateur et de la vanne de mélange ; à valider selon l\'installation' }
    },
    etapes: [
      { titre: 'À quoi sert le collecteur', mode: 'marche', cadre: 'tout', hi: ['barreAlim', 'barreRetour', 'pex', 'dalle'],
        texte: "Un plancher radiant a plusieurs boucles de tuyau dans la dalle. Le collecteur partage l'eau chaude entre les boucles, puis la ramasse au retour. On y règle chaque boucle et on y ouvre ou ferme chaque zone.",
        val: etatColl },
      { titre: 'Alimentation en haut, retour en bas', mode: 'marche', cadre: 'barres', vue: [.12, .2, 1], hi: ['barreAlim', 'barreRetour', 'isolement', 'thermometres'],
        texte: "L'eau chaude arrive dans la barre du haut : repère rouge. Elle revient refroidie dans la barre du bas : repère bleu. Chaque barre a son robinet d'isolement et son thermomètre.",
        val: 'Alimentation en haut et retour en bas ; ' + FAB_C },
      { titre: 'Une boucle, un aller-retour dans la dalle', mode: 'marche', cadre: 'dalle', vue: [.2, 1.1, 1], hi: ['pex', 'dalle', 'isolant'],
        texte: "Chaque boucle part de la barre d'alimentation et revient à la barre de retour. Entre les deux, le tuyau serpente dans la dalle. L'eau y laisse sa chaleur : elle passe du rouge au bleu. La boucle 1 est la plus longue.",
        val: 'Un seul tuyau par boucle, sans joint dans la dalle ; à valider avec le fabricant du tuyau' },
      { titre: "Les débitmètres et l'équilibrage", mode: 'marche', curseur: 12, cadre: 'barres', vue: [.12, .2, 1], hi: ['debitmetres'],
        texte: "Une boucle plus longue résiste plus : sans réglage, elle reçoit moins d'eau. On équilibre aux débitmètres. Bouge le curseur « Débit de la boucle 1 » : le flotteur rouge monte et l'eau de cette boucle va plus vite.", val: etatColl },
      { titre: 'Les têtes électrothermiques et les zones', mode: 'marche', zones: '1011', cadre: 'retour', vue: [.1, .12, 1], hi: ['tetes', 'clapets'],
        texte: "Chaque zone a son thermostat. Quand il appelle, la tête reçoit du 24 V et lève le clapet. Ici, la zone 2 est fermée : son clapet est sur le siège, son eau ne bouge plus et son flotteur tombe à zéro.", val: etatColl },
      { titre: 'Purger et remplir, une boucle à la fois', mode: 'marche', cadre: 'barres', vue: [.12, .2, 1], hi: ['purgeurs', 'vidanges'],
        texte: "Les purgeurs laissent sortir l'air qui arrive au collecteur. Pour remplir, on branche un boyau aux robinets de vidange. On ouvre une seule boucle à la fois pour chasser tout l'air, puis on passe à la suivante.",
        val: 'Méthode de remplissage et de purge ; ' + FAB_C },
      { titre: 'Une eau moins chaude', mode: 'marche', cadre: 'tout', hi: ['thermometres', 'arrivee'],
        texte: "Un plancher dans le béton veut de l'eau tiède, pas de l'eau de plinthe. Une vanne de mélange, avant le collecteur, baisse la température. On surveille l'écart entre les deux thermomètres.",
        val: 'Environ 100 °F (38 °C) à l\'alimentation ; écart aller-retour d\'environ 10 °F ; à valider selon la conception' },
      { titre: 'Les règles de pose', mode: 'marche', cadre: 'dalle', vue: [.2, 1.1, 1], hi: ['pex', 'raccords'],
        texte: "On fait des boucles de longueur semblable. On prend du PEX à barrière d'oxygène. On fait un essai sous pression avant de couler le béton, et on garde la pression pendant la coulée.",
        val: 'Environ 300 pi au maximum par boucle en PEX de 1/2 po ; pression et durée de l\'essai ; à valider avec le fabricant et le code en vigueur' }
    ]
  };

  /* ============================== 13 à 17. PIÈCES DU 11 DÉC. ============================== */
  function deg(v) { return (Math.round(v * 10) / 10).toString().replace('.', ',') + ' °C'; }
  var DEP = 'à valider selon le fabricant';

  /* ---------- 13. Plinthe à eau chaude ---------- */
  function etatPl(s) { return 'Eau : ' + s.eau + ' °C ; volet ' + (s.volet === 'ouvert' ? 'ouvert' : 'fermé') + ' ; chaleur donnée : environ ' + (s.eau === 80 ? '170' : '100') + ' W par pied si le volet est ouvert ; à valider : chaleur donnée selon le fabricant'; }
  CAT.plinthe = {
    nom: 'Plinthe à eau chaude', sous: 'à ailettes', menu: "L'air se réchauffe sur les ailettes et monte",
    vue: [1, .38, .45], vueCoupe: [.06, .08, 1],
    modes: [{ id: 'e80', nom: 'Eau à 80 °C', titre: "L'eau arrive à environ 80 °C" }, { id: 'e60', nom: 'Eau à 60 °C', titre: "L'eau arrive à environ 60 °C" }], modeDefaut: 'e80',
    options: [{ id: 'volet', etats: [{ id: 'ouvert', nom: 'Volet ouvert' }, { id: 'ferme', nom: 'Volet fermé' }] }],
    titreMarche: "Voir l'eau et l'air", aide: "Touche un composant pour afficher sa fiche. « Coupe » montre la plinthe en coupe. « Suivant » lance les étapes.",
    cles: [[ROUGE, 'Eau chaude'], [BLEU, 'Air froid'], [ORANGE, 'Air réchauffé']],
    fiches: {
      element: { nom: 'Élément à ailettes', en: 'finned element', court: 'Tube et ailettes', role: "Un tube de cuivre serré dans des ailettes d'aluminium. L'eau chaude passe dans le tube. Les ailettes donnent beaucoup de surface pour chauffer l'air.", val: 'Tube de 3/4 po ; environ 50 ailettes par pied ; ' + DEP },
      boitier: { nom: 'Fond et embouts', en: 'back panel and end caps', court: 'Fond du boîtier', role: 'La tôle du fond se visse au mur. Les embouts ferment les bouts.' },
      couvercle: { nom: 'Couvercle avant', en: 'front cover', court: 'Couvercle', role: "Il laisse une ouverture en bas pour l'air froid et une fente en haut pour l'air chaud. On ne bloque ni le bas ni le haut." },
      volet: { nom: 'Volet', en: 'damper', court: 'Volet', role: "Une lamelle sous la fente du haut. Fermé, il freine l'air : la plinthe chauffe moins. C'est un réglage d'appoint, pas un thermostat." },
      purgeur: { nom: 'Purgeur au point haut', en: 'manual air vent', court: 'Purgeur', role: "Un petit purgeur sur le té, au point haut. On le dévisse pour laisser sortir l'air, puis on le referme quand l'eau sort." },
      raccords: { nom: 'Montée, té et descente', en: 'riser and tee', court: 'Raccords', role: "L'eau monte du plancher, traverse la plinthe et redescend vers la plinthe suivante ou la chaudière." },
      mur: { nom: 'Mur', en: 'wall', court: 'Mur', role: 'Gypse, isolant, panneau. La plinthe se pose au bas du mur, souvent sous une fenêtre.' },
      plancher: { nom: 'Plancher', en: 'floor', court: 'Plancher', role: "Les tuyaux passent dans le plancher." }
    },
    etapes: [
      { titre: 'À quoi sert la plinthe', mode: 'e80', volet: 'ouvert', cadre: 'tout', hi: ['element', 'couvercle'],
        texte: "Elle chauffe la pièce par le bas du mur. L'eau chaude passe dans un tube à ailettes. L'air froid du plancher se réchauffe sur les ailettes et monte.", val: etatPl },
      { titre: 'Le tube et les ailettes', mode: 'e80', volet: 'ouvert', cadre: 'coupe', hi: ['element'],
        texte: "Le tube de cuivre porte l'eau chaude. Les ailettes d'aluminium sont serrées sur le tube. Elles prennent sa chaleur et la donnent à l'air.", val: 'Tube de 3/4 po ; ailettes d’environ 2-1/4 × 2-1/2 po ; ' + DEP },
      { titre: 'La convection', mode: 'e80', volet: 'ouvert', cadre: 'coupe', hi: ['couvercle', 'element'],
        texte: "L'air froid entre par le bas. Il se réchauffe entre les ailettes. L'air chaud est plus léger : il monte et sort par la fente du haut. Il fait le tour de la pièce et revient au plancher.", val: etatPl },
      { titre: "Le volet et la température de l'eau", mode: 'e60', volet: 'ferme', cadre: 'coupe', hi: ['volet'],
        texte: "Eau plus chaude : la plinthe donne plus de chaleur. Volet fermé : l'air passe moins, la plinthe donne moins. Essaie les boutons.", val: etatPl },
      { titre: 'Purgeur et entretien', mode: 'e80', volet: 'ouvert', cadre: 'tout', hi: ['purgeur', 'element'],
        texte: "L'air monte au point haut : on purge par le petit purgeur. Des ailettes écrasées ou pleines de poussière chauffent moins. On les redresse avec un peigne à ailettes et on passe l'aspirateur.", val: 'Méthode de purge ; à valider selon l’entreprise' }
    ]
  };

  /* ---------- 14. Radiateur en fonte ---------- */
  function etatRad(s) { return 'Air dans le radiateur : ' + (s.air > .6 ? 'beaucoup' : s.air > .05 ? 'un peu' : 'aucun') + ' ; purgeur ' + (s.purgeur ? 'ouvert' : 'fermé') + ' ; à valider : températures selon la chaudière'; }
  CAT.radiateur = {
    nom: 'Radiateur en fonte', sous: 'à colonnes', menu: "L'eau chaude entre en haut et ressort en bas",
    vue: [.45, .3, 1], vueCoupe: [.12, .1, 1],
    modes: [{ id: 'normal', nom: 'Sans air', titre: "Le radiateur est plein d'eau" }, { id: 'air', nom: 'Air dans le radiateur', titre: "De l'air est coincé en haut" }, { id: 'purge', nom: 'Purger', titre: "On ouvre le purgeur avec la clé" }], modeDefaut: 'normal',
    titreMarche: "Voir l'eau et l'air", aide: "Touche un composant pour afficher sa fiche. « Coupe » enlève la rangée avant et coupe la rangée arrière. « Suivant » lance les étapes.",
    cles: [[ROUGE, 'Eau chaude'], [ORANGE, 'Eau refroidie'], [AIR, 'Air coincé'], [BLEU, 'Air froid de la pièce']],
    fiches: {
      colonnes: { nom: 'Sections en fonte (rangée arrière, coupée)', en: 'cast-iron sections', court: 'Sections en fonte', role: "Des sections de fonte assemblées côte à côte. Un passage relie toutes les sections en haut et en bas. L'eau descend par les colonnes. La fonte garde la chaleur longtemps.", val: 'Nombre de sections et puissance par section ; ' + DEP },
      colonneAvant: { nom: 'Rangée avant', en: 'front columns', court: 'Rangée avant', role: 'La deuxième rangée de colonnes. Elle est enlevée dans la coupe.' },
      pattes: { nom: 'Pattes', en: 'legs', court: 'Pattes', role: 'Les sections des bouts ont des pattes. Le radiateur repose sur le plancher.' },
      robinet: { nom: 'Robinet thermostatique', en: 'thermostatic valve', court: 'Robinet thermostatique', role: "À l'entrée de l'eau chaude. Sa tête ferme peu à peu le robinet quand la pièce se réchauffe. On règle de 1 à 5. Un robinet manuel, lui, s'ouvre et se ferme à la main.", val: 'Températures de chaque chiffre ; ' + DEP },
      entree: { nom: 'Entrée (en haut)', en: 'supply', court: 'Entrée', role: "L'eau chaude monte du plancher, passe le robinet et entre en haut du radiateur." },
      sortie: { nom: 'Sortie (en bas)', en: 'return', court: 'Sortie', role: "L'eau refroidie sort en bas, du côté opposé, et retourne à la chaudière." },
      purgeur: { nom: 'Purgeur à clé', en: 'radiator bleed valve', court: 'Purgeur', role: "Au point haut, du côté opposé à l'entrée. On l'ouvre avec la clé : l'air sort en sifflant, puis l'eau. On referme quand l'eau sort sans bulles." },
      plancher: { nom: 'Plancher', en: 'floor', court: 'Plancher', role: 'Les tuyaux passent dans le plancher.' },
      mur: { nom: 'Mur', en: 'wall', court: 'Mur', role: 'Le radiateur est placé devant le mur, souvent sous une fenêtre.' }
    },
    etapes: [
      { titre: 'À quoi sert le radiateur', mode: 'normal', cadre: 'tout', hi: ['colonnes', 'robinet'],
        texte: "L'eau chaude réchauffe la fonte. La fonte chauffe la pièce de deux façons : elle rayonne vers les murs et les personnes, et l'air qui la touche se réchauffe et monte.", val: etatRad },
      { titre: 'Entrée en haut, sortie en bas', mode: 'normal', cadre: 'coupe', hi: ['entree', 'sortie', 'colonnes'],
        texte: "L'eau chaude entre en haut, d'un côté. Elle se répartit dans les sections et descend par les colonnes en se refroidissant. Elle ressort en bas, de l'autre côté.", val: etatRad },
      { titre: 'Le robinet thermostatique', mode: 'normal', cadre: 'robinet', hi: ['robinet'],
        texte: "Le robinet règle l'eau chaude qui entre. Sa tête le ferme quand la pièce atteint le réglage. On ne couvre pas la tête : elle doit sentir l'air de la pièce.", val: 'Réglage de 1 à 5 ; ' + DEP },
      { titre: 'De l’air dans le radiateur', mode: 'air', cadre: 'coupe', hi: ['colonnes', 'purgeur'],
        texte: "L'air monte et reste coincé en haut. L'eau chaude ne peut plus y aller : le haut du radiateur reste froid. Le radiateur chauffe moins, et on entend parfois de l'eau qui gargouille.", val: etatRad },
      { titre: 'Purger', mode: 'purge', air: 1, cadre: 'haut', hi: ['purgeur'],
        texte: "On ouvre le purgeur avec la clé, un petit contenant dessous. L'air sort d'abord. Quand l'eau sort sans bulles, on referme. Ensuite, on vérifie la pression à la chaudière.", val: 'Pression du réseau à froid ; à valider selon la chaudière' }
    ]
  };

  /* ---------- 15. Séparateurs ---------- */
  function etatSep(s) { return 'Chaudière : ' + s.Qc + ' L/min ; bâtiment : ' + Math.round(s.Qb) + ' L/min ; départ du bâtiment : ' + Math.round(s.Tbs) + ' °C ; retour à la chaudière : ' + Math.round(s.Tcr) + ' °C ; à valider : débits et températures de l’exemple'; }
  CAT.separateurs = {
    nom: 'Séparateurs', sous: "d'air et hydraulique", menu: "Ils retirent l'air et séparent deux circuits",
    vue: [.35, .25, 1], vueCoupe: [.1, .1, 1],
    modes: [{ id: 'air', nom: "Séparateur d'air", titre: "Voir le séparateur d'air" }, { id: 'hydro', nom: 'Séparateur hydraulique', titre: 'Voir la bouteille de mélange' }], modeDefaut: 'hydro',
    modeCadre: { air: { cadre: 'air', vue: [.15, .12, 1] }, hydro: { cadre: 'hydro', vue: [.12, .1, 1] } },
    curseur: { nom: 'Débit côté bâtiment', min: 5, max: 40, pas: 1, val: 30, unite: ' L/min' },
    titreMarche: "Voir l'eau circuler", aide: "Touche un composant pour afficher sa fiche. Choisis le séparateur à regarder. « Suivant » lance les étapes.",
    cles: [[ROUGE, 'Eau chaude'], [BLEU, 'Eau de retour'], [AIR, "Microbulles d'air"], ['#8a5a2b', 'Boue']],
    fiches: {
      bouteille: { nom: 'Séparateur hydraulique (bouteille)', en: 'hydraulic separator', court: 'Bouteille de mélange', role: "Un gros tube vertical à quatre piquages : la chaudière à gauche, le bâtiment à droite. L'eau y va très lentement : les deux circulateurs ne se nuisent pas.", val: 'Diamètre selon le débit ; ' + DEP },
      purgeurH: { nom: 'Purgeur automatique (bouteille)', en: 'air vent', court: 'Purgeur', role: "Un flotteur ouvre une petite soupape quand l'air s'accumule en haut. L'air sort, l'eau reste." },
      purge: { nom: 'Robinet de purge (boue)', en: 'blowdown valve', court: 'Purge de la boue', role: 'Au point bas. La boue tombe au fond, là où l’eau est lente. On ouvre ce robinet pour la vider.' },
      separateurAir: { nom: "Séparateur d'air à coalescence", en: 'air separator', court: "Séparateur d'air", role: "Sur le départ du bâtiment, là où l'eau est la plus chaude. Dedans, une maille arrête les microbulles." },
      maille: { nom: 'Maille de coalescence', en: 'coalescing mesh', court: 'Maille', role: "Un treillis de fils. Les microbulles s'y accrochent, se collent ensemble et grossissent, puis montent en haut." },
      purgeurA: { nom: "Purgeur automatique (séparateur d'air)", en: 'air vent', court: 'Purgeur', role: "Il laisse sortir l'air qui s'accumule en haut du séparateur." },
      vidangeA: { nom: 'Bouchon de vidange', en: 'drain plug', court: 'Vidange', role: 'Au fond du séparateur d’air, pour le vider et le nettoyer.' },
      tuyauxChaud: { nom: 'Circuit de la chaudière', en: 'boiler loop', court: 'Vers la chaudière', role: 'Départ chaud en haut, retour en bas, avec son circulateur.' },
      tuyauxBat: { nom: 'Circuit du bâtiment', en: 'system loop', court: 'Vers le bâtiment', role: 'Départ en haut, retour en bas, avec son circulateur.' },
      circC: { nom: 'Circulateur de la chaudière', en: 'boiler circulator', court: 'Circulateur chaudière', role: "Il pousse l'eau entre la chaudière et la bouteille." },
      circB: { nom: 'Circulateur du bâtiment', en: 'system circulator', court: 'Circulateur bâtiment', role: "Il pousse l'eau dans le bâtiment. Il est placé après le séparateur d'air." }
    },
    etapes: [
      { titre: 'À quoi servent-ils', mode: 'hydro', curseur: 20, cadre: 'tout', hi: ['bouteille', 'separateurAir'],
        texte: "Le séparateur d'air retire les petites bulles d'air de l'eau. Le séparateur hydraulique sépare le circuit de la chaudière de celui du bâtiment. On les pose souvent près de la chaudière.", val: etatSep },
      { titre: 'Les microbulles', mode: 'air', cadre: 'air', vue: [.15, .12, 1], hi: ['maille', 'separateurAir'],
        texte: "L'eau chauffée libère de très petites bulles d'air. Elles voyagent avec l'eau. Dans le séparateur, l'eau ralentit et traverse la maille. Les microbulles s'y accrochent et grossissent.", val: 'Efficacité selon le modèle ; ' + DEP },
      { titre: "L'air sort par le haut", mode: 'air', cadre: 'air', vue: [.15, .12, 1], hi: ['purgeurA'],
        texte: "Les bulles devenues grosses montent en haut du séparateur. Le purgeur automatique les laisse sortir. L'eau, elle, continue vers le bâtiment.", val: 'Position sur le départ ; ' + DEP },
      { titre: 'Deux circuits, deux circulateurs', mode: 'hydro', curseur: 20, cadre: 'hydro', hi: ['bouteille', 'circC', 'circB'],
        texte: "La chaudière a son circulateur, le bâtiment aussi. La bouteille les relie avec très peu de résistance. Chaque circulateur pousse son propre débit sans forcer l'autre.", val: etatSep },
      { titre: 'Des débits différents', mode: 'hydro', curseur: 32, cadre: 'hydro', hi: ['bouteille'],
        texte: "Le bâtiment demande plus que la chaudière : une partie du retour remonte dans la bouteille, le départ du bâtiment est moins chaud. Il demande moins : l'eau chaude en trop redescend vers la chaudière. Bouge le curseur.", val: etatSep },
      { titre: 'La boue et la purge', mode: 'hydro', curseur: 20, cadre: 'hydro', hi: ['purge', 'purgeurH'],
        texte: "Dans la bouteille, l'eau est lente. La boue tombe au fond : on la vide par le robinet du bas. L'air, lui, sort par le purgeur du haut.", val: 'Fréquence de purge ; à valider selon l’état du réseau' }
    ]
  };

  /* ---------- 16. Thermostats ---------- */
  function etatTh(s) { return 'Pièce : ' + deg(s.valeur) + ' ; consigne : ' + s.consigne + ' °C ; contact R–W ' + (s.ferme ? 'fermé : le chauffage est demandé' : 'ouvert') + ' ; à valider : différentiel d’environ 1 °C (bilame) ou 0,5 °C (électronique)'; }
  CAT.thermostat = {
    nom: 'Thermostats', sous: 'à bilame et électronique', menu: 'Il ferme le contact R–W quand la pièce a froid',
    vue: [.3, .2, 1], vueCoupe: [.15, .12, 1],
    modes: [{ id: 'bilame', nom: 'À bilame (ancien)', titre: 'Thermostat à spirale et ampoule de mercure' }, { id: 'electronique', nom: 'Électronique', titre: 'Thermostat électronique programmable' }], modeDefaut: 'bilame',
    modeCadre: { bilame: { cadre: 'bilame' }, electronique: { cadre: 'elec' } },
    options: [{ id: 'consigne', etats: [{ id: '19', nom: 'Consigne 19 °C' }, { id: '21', nom: '21 °C' }, { id: '23', nom: '23 °C' }] }],
    curseur: { nom: 'Température de la pièce', min: 14, max: 26, pas: .5, val: 20, unite: ' °C', format: deg },
    titreMarche: 'Voir le courant passer', aide: "Touche un composant pour afficher sa fiche. « Coupe » enlève les couvercles. « Suivant » lance les étapes.",
    cles: [[VERT, 'Le courant passe : 24 V']],
    fiches: {
      socleB: { nom: 'Socle et plaque (bilame)', en: 'subbase', court: 'Socle', role: 'Il se visse au mur. Il porte le mécanisme et l’échelle de la consigne.' },
      bornesB: { nom: 'Bornes R et W', en: 'R and W terminals', court: 'Bornes R et W', role: 'R : le 24 V qui arrive. W : le fil qui demande le chauffage.' },
      levier: { nom: 'Levier de consigne', en: 'setpoint lever', court: 'Levier de consigne', role: 'On le déplace pour choisir la température. Il fait tourner toute la spirale.' },
      spirale: { nom: 'Spirale bilame', en: 'bimetal coil', court: 'Spirale bilame', role: "Deux métaux collés qui ne s'allongent pas autant. Quand la pièce refroidit, la spirale se déroule un peu et fait pencher l'ampoule." },
      bulbe: { nom: 'Ampoule de mercure', en: 'mercury bulb', court: 'Ampoule de mercure', role: "Une ampoule de verre avec une goutte de mercure. Quand elle penche, le mercure roule et touche deux fils : le contact se ferme. Le mercure est toxique : on rapporte le vieux thermostat entier à un point de récupération, jamais aux ordures.", val: 'Lieux de récupération ; à valider selon la municipalité' },
      anticipateur: { nom: 'Anticipateur', en: 'heat anticipator', court: 'Anticipateur', role: 'Une petite résistance qui réchauffe la spirale pendant que le chauffage marche. Elle coupe un peu avant la consigne.', val: 'Réglage selon le courant de la commande ; ' + DEP },
      filsB: { nom: 'Fils de l’ampoule', en: 'bulb leads', court: 'Fils souples', role: 'Des fils très souples relient l’ampoule aux bornes R et W.' },
      couvercleB: { nom: 'Couvercle (bilame)', en: 'cover', court: 'Couvercle', role: 'Il protège le mécanisme. Il porte l’échelle et l’index de la consigne.' },
      socleE: { nom: 'Socle (électronique)', en: 'wallplate', court: 'Socle', role: 'Il se visse au mur et porte les bornes.' },
      bornesE: { nom: 'Bornes R, W, C, G, Y', en: 'terminals', court: 'Bornes R W C G Y', role: 'R : 24 V. W : chauffage. C : commun, il alimente le thermostat. G : ventilateur. Y : climatisation.', val: 'Repères des bornes ; ' + DEP },
      carte: { nom: 'Carte électronique', en: 'circuit board', court: 'Carte', role: "Elle compare la température de la pièce à la consigne et suit l'horaire programmé." },
      ecran: { nom: 'Écran', en: 'display', court: 'Écran', role: 'Il affiche la température, la consigne et l’état du chauffage.' },
      relaisT: { nom: 'Relais', en: 'relay', court: 'Relais', role: 'Il ferme le contact R–W quand la carte le demande. Le petit voyant vert montre qu’il est fermé.' },
      sonde: { nom: 'Sonde (thermistance)', en: 'thermistor', court: 'Sonde', role: 'Une petite perle qui change de résistance avec la température. La carte la lit souvent.' },
      piles: { nom: 'Piles', en: 'batteries', court: 'Piles', role: "Elles gardent l'heure et alimentent le thermostat s'il n'a pas de fil C.", val: 'Type et durée ; ' + DEP },
      couvercleE: { nom: 'Façade', en: 'faceplate', court: 'Façade', role: "Elle porte la fenêtre de l'écran et les boutons de programmation." },
      fils: { nom: 'Fils de commande (24 V)', en: 'control wires', court: 'Fils 24 V', role: 'Ils vont vers le relais ou la chaudière. Vert : le courant passe, le chauffage est demandé.' },
      mur: { nom: 'Mur', en: 'wall', court: 'Mur', role: "On pose le thermostat sur un mur intérieur, loin du soleil, des courants d'air et des sources de chaleur." }
    },
    etapes: [
      { titre: 'À quoi sert le thermostat', mode: 'bilame', consigne: '21', curseur: 20, cadre: 'tout', hi: ['couvercleB', 'couvercleE', 'fils'],
        texte: "C'est un interrupteur qui sent la température. La pièce a froid : il ferme le contact entre R et W, le chauffage part. La pièce est assez chaude : il ouvre le contact.", val: etatTh },
      { titre: 'La spirale bilame', mode: 'bilame', consigne: '21', curseur: 22, cadre: 'bilame', hi: ['spirale', 'levier'],
        texte: "Le vieux thermostat a une spirale faite de deux métaux. Quand la température change, elle s'enroule ou se déroule et fait pencher l'ampoule. Le levier de consigne tourne toute la spirale.", val: etatTh },
      { titre: "L'ampoule de mercure", mode: 'bilame', consigne: '21', curseur: 19.5, cadre: 'bilame', hi: ['bulbe', 'bornesB'],
        texte: "La pièce refroidit : l'ampoule penche, le mercure roule et touche les deux fils. Le contact R–W se ferme. Le mercure est toxique : ce thermostat va à un point de récupération.", val: etatTh },
      { titre: 'Le différentiel', mode: 'bilame', consigne: '21', curseur: 21, cadre: 'bilame', hi: ['bulbe', 'anticipateur'],
        texte: "Le contact ferme un peu sous la consigne et ouvre un peu au-dessus. Cet écart évite que le chauffage parte et arrête sans cesse. Bouge le curseur autour de 21 °C.", val: etatTh },
      { titre: 'Le thermostat électronique', mode: 'electronique', consigne: '21', curseur: 20, cadre: 'elec', hi: ['sonde', 'carte', 'relaisT', 'ecran'],
        texte: "Une sonde mesure la température. La carte la compare à la consigne et suit l'horaire. Un petit relais ferme le contact R–W. L'écran montre tout.", val: etatTh },
      { titre: 'Les bornes et le remplacement', mode: 'electronique', consigne: '21', curseur: 22, cadre: 'elec', hi: ['bornesE'],
        texte: "R : 24 V. W : chauffage. C : commun. G : ventilateur. Y : climatisation. Avant de changer un thermostat, on coupe le courant et on photographie les fils.", val: 'Repères des bornes ; ' + DEP }
    ]
  };

  /* ---------- 17. Chaudière à condensation ---------- */
  function etatCond(s) { return 'Retour : ' + Math.round(s.retour) + ' °C ; départ : ' + Math.round(s.depart) + ' °C ; condensation : ' + (s.cond > .1 ? 'oui' : 'non') + ' ; rendement de l’exemple : environ ' + Math.round(s.rend) + ' % ; à valider : seuil d’environ 55 °C et rendements'; }
  CAT.condensation = {
    nom: 'Chaudière à condensation', sous: 'au gaz, murale', menu: 'Elle récupère la chaleur de la vapeur des fumées',
    vue: [.55, .22, 1], vueCoupe: [.12, .1, 1],
    modes: [{ id: 'appel', nom: 'Thermostat : appel', titre: 'Le thermostat demande du chauffage' }, { id: 'satisfait', nom: 'Thermostat : satisfait', titre: 'La maison est assez chaude' }], modeDefaut: 'satisfait',
    curseur: { nom: 'Température de retour', min: 25, max: 70, pas: 1, val: 40, unite: ' °C' },
    titreMarche: "Voir l'eau, la flamme et le condensat", aide: "Touche un composant pour afficher sa fiche. « Coupe » enlève le couvercle et coupe le foyer. « Suivant » lance les étapes.",
    cles: [[ROUGE, 'Eau chaude (départ)'], [BLEU, 'Eau de retour'], ['#7fc4ff', 'Condensat'], [ORANGE, 'Fumées']],
    fiches: {
      boitier: { nom: 'Boîtier', en: 'cabinet', court: 'Boîtier', role: "Il se fixe au mur. La combustion est étanche : l'air vient de dehors par l'évent, pas de la pièce.", val: 'Dimensions de l’exemple : environ 440 × 700 × 350 mm ; ' + DEP },
      couvercle: { nom: 'Couvercle avant', en: 'front cover', court: 'Couvercle', role: "On coupe le courant et on ferme le gaz avant de l'enlever." },
      tableau: { nom: 'Tableau de commande', en: 'control panel', court: 'Tableau', role: "L'afficheur montre la température de l'eau et l'état de la chaudière." },
      chambre: { nom: 'Chambre de combustion', en: 'combustion chamber', court: 'Chambre', role: "Un cylindre d'acier inoxydable. Le brûleur est au centre, le serpentin autour. Les fumées passent entre les tours du serpentin, descendent et sortent par le bas." },
      serpentin: { nom: 'Échangeur en serpentin (inox)', en: 'stainless coil heat exchanger', court: 'Serpentin', role: "Un tube d'inox enroulé. L'eau entre en bas et sort en haut : elle va contre les fumées. L'inox résiste au condensat acide.", val: 'Forme et matériau selon le modèle ; ' + DEP },
      retour: { nom: 'Retour', en: 'return', court: 'Retour', role: "L'eau qui revient du réseau. Plus elle revient froide, plus la vapeur des fumées se condense." },
      depart: { nom: 'Départ', en: 'supply', court: 'Départ', role: "L'eau chaude qui part vers le réseau." },
      bruleur: { nom: 'Brûleur à prémélange modulant', en: 'modulating premix burner', court: 'Brûleur', role: "Un cylindre d'acier percé de petits trous. L'air et le gaz arrivent déjà mélangés. Une flamme bleue et courte couvre toute sa surface. Il monte ou baisse sa puissance selon le besoin.", val: 'Plage de modulation ; ' + DEP },
      ventilateur: { nom: 'Ventilateur', en: 'combustion blower', court: 'Ventilateur', role: "Il aspire l'air de dehors et pousse le mélange air-gaz dans le brûleur. Sa vitesse règle la puissance." },
      gaz: { nom: 'Robinet de gaz et venturi', en: 'gas valve and venturi', court: 'Robinet de gaz', role: "Il ajoute le gaz selon l'air que pousse le ventilateur. Le mélange se fait avant le brûleur.", val: 'Gaz naturel ou propane ; conversion et réglage ; ' + DEP },
      event: { nom: 'Évent concentrique (PVC)', en: 'concentric vent', court: 'Évent concentrique', role: "Deux tuyaux l'un dans l'autre. Les fumées sortent par le centre, l'air frais entre par l'espace autour. Les fumées sont tièdes : on peut utiliser du plastique.", val: 'Matériau, diamètre, longueur et pente ; à valider selon le fabricant et le code en vigueur' },
      siphon: { nom: 'Siphon à condensat', en: 'condensate trap', court: 'Siphon', role: "Un tuyau en U toujours plein d'eau. Cette eau bloque les fumées : elles ne sortent pas par le drain. On le remplit à la mise en service." },
      neutraliseur: { nom: 'Neutraliseur', en: 'condensate neutralizer', court: 'Neutraliseur', role: "Une cartouche de granules de calcaire. Le condensat est acide ; il devient moins acide en passant dedans. On change les granules quand ils sont usés.", val: 'Exigence et entretien ; à valider selon le code et la municipalité' },
      tuyauSouple: { nom: 'Tuyau du condensat', en: 'condensate line', court: 'Tuyau du condensat', role: "Il va du neutraliseur à l'avaloir. Il s'arrête au-dessus de la grille : on garde un espace d'air." },
      avaloir: { nom: 'Avaloir', en: 'floor drain', court: 'Avaloir', role: 'Le drain de plancher qui reçoit le condensat.', val: "Espace d'air ; à valider selon le code en vigueur" },
      circulateur: { nom: 'Circulateur', en: 'circulator', court: 'Circulateur', role: "Il fait circuler l'eau. Il part avant le brûleur et s'arrête un peu après lui." },
      sonde: { nom: 'Sonde extérieure', en: 'outdoor sensor', court: 'Sonde extérieure', role: "Elle mesure la température dehors. Quand il fait doux, la chaudière chauffe l'eau moins : le retour est plus froid et elle condense plus. Dessinée près de la chaudière ; en vrai, elle est dehors, sur un mur à l'ombre.", val: 'Emplacement ; ' + DEP },
      mur: { nom: 'Mur', en: 'wall', court: 'Mur', role: "La chaudière y est fixée. L'évent le traverse." },
      plancher: { nom: 'Plancher', en: 'floor', court: 'Plancher', role: "Le plancher et l'avaloir." }
    },
    etapes: [
      { titre: 'À quoi elle sert', mode: 'satisfait', curseur: 40, cadre: 'tout', hi: ['boitier', 'event', 'avaloir'],
        texte: "Elle chauffe l'eau du réseau avec un brûleur au gaz. Elle refroidit aussi les fumées jusqu'à ce que leur vapeur se change en eau : le condensat. Cette vapeur redonne sa chaleur à l'eau.",
        val: 'Comparée à la chaudière au mazout du brûleur 3D : fumées tièdes au lieu de très chaudes, évent de plastique au lieu d’une cheminée, et un drain pour le condensat ; à valider : rendements selon le modèle' },
      { titre: "L'air et le gaz", mode: 'appel', curseur: 40, cadre: 'haut', hi: ['ventilateur', 'gaz', 'event'],
        texte: "Le ventilateur aspire l'air frais par l'évent. Le robinet de gaz ajoute la bonne quantité de gaz. Le mélange entre dans le brûleur.", val: etatCond },
      { titre: 'Le brûleur modulant', mode: 'appel', curseur: 40, cadre: 'foyer', hi: ['bruleur'],
        texte: "Le mélange brûle sur toute la surface du brûleur : une flamme bleue et courte. Le brûleur monte ou baisse sa puissance selon le besoin. Il part moins souvent et s'use moins.", val: etatCond },
      { titre: "L'échangeur en serpentin", mode: 'appel', curseur: 40, cadre: 'foyer', hi: ['serpentin', 'chambre', 'retour', 'depart'],
        texte: "Les fumées passent entre les tours du serpentin, puis descendent. L'eau entre en bas et sort en haut : elle va contre les fumées. Les fumées sortent ainsi le plus froides possible.", val: etatCond },
      { titre: 'La condensation', mode: 'appel', curseur: 40, cadre: 'foyer', hi: ['serpentin'],
        texte: "Si l'eau de retour est assez froide, la vapeur des fumées se condense sur le serpentin. Des gouttes coulent vers le bas. Le rendement monte. Bouge le curseur : au-dessus d'environ 55 °C, plus de gouttes.", val: etatCond },
      { titre: 'Siphon et neutraliseur', mode: 'appel', curseur: 35, cadre: 'condensat', hi: ['siphon', 'neutraliseur', 'avaloir'],
        texte: "Le condensat coule au fond, puis dans le siphon. Le siphon reste plein d'eau pour bloquer les fumées. Le neutraliseur rend le condensat moins acide. Il finit dans l'avaloir.", val: 'Neutraliseur exigé ou non ; à valider selon la municipalité' },
      { titre: "L'évent concentrique", mode: 'appel', curseur: 40, cadre: 'event', vue: [.6, .15, 1], hi: ['event'],
        texte: "Les fumées sortent par le tuyau du centre. L'air frais entre par l'espace autour. Les fumées sont tièdes : un tuyau de plastique suffit. Il penche vers la chaudière pour que le condensat y revienne.", val: 'Matériau, longueurs et pente ; à valider selon le fabricant et le code en vigueur' },
      { titre: 'Sonde extérieure et arrêt', mode: 'satisfait', curseur: 40, cadre: 'tout', hi: ['sonde', 'circulateur', 'siphon'],
        texte: "Quand il fait doux, la sonde extérieure fait baisser la température de l'eau : la chaudière condense plus souvent. Demande satisfaite : la flamme s'éteint, la pompe tourne encore un peu. À l'entretien, on nettoie le siphon.", val: 'Entretien annuel ; ' + DEP }
    ]
  };

  /* ============================== 18. RELAIS ÉLECTROMAGNÉTIQUE ============================== */
  function etatRem(s) { return 'S1 : ' + (s.S1 === 'ferme' ? 'fermé' : 'ouvert') + ' ; bobine CR1 (A1-A2) : ' + (s.bobine ? 'alimentée en 24 V' : 'pas alimentée') + ' ; contact CR1 13-14 : ' + (s.NO ? 'fermé' : 'ouvert') + ' ; pompe P : ' + (s.pompe ? 'tourne' : 'arrêtée') + (s.soude ? ' ; contact soudé' : '') + ' ; à valider : tension de bobine et capacité du contact sur le relais'; }
  CAT.relaisem = {
    nom: 'Relais électromagnétique', sous: 'le principe (relais « cube »)', menu: 'Une petite tension en commande une grosse',
    vue: [.3, .6, 1], vueCoupe: [.22, .55, 1],
    modes: [{ id: 'off', nom: 'S1 : ouvert', titre: 'On ouvre S1 : le primaire de T1 est coupé' }, { id: 'on', nom: 'S1 : fermé', titre: 'On ferme S1 : tout le schéma se met en marche' }], modeDefaut: 'off',
    options: [{ id: 'contact', etats: [{ id: 'neuf', nom: 'Contact neuf' }, { id: 'soude', nom: 'Contact soudé' }, { id: 'use', nom: 'Contact usé' }] }],
    titreMarche: 'Voir le courant passer', aide: "Le montage suit le schéma à échelle, comme sur un chantier : tout le 120 V est dans des boîtes. « Coupe » enlève les couvercles, le boîtier du relais, et coupe la bobine. Touche un composant (en 3D ou sur le schéma) pour sa fiche.",
    cles: [[VERT, 'Le courant passe : 24 V'], [JAUNE, 'Le courant passe : 120 V'], ['#5aa8ff', 'Champ magnétique']],
    fiches: {
      alim: { nom: 'Alimentation 120 V c.a. (L1, neutre, MALT)', en: 'power supply', court: 'Alimentation 120 V', role: "Une seule source, avec son disjoncteur, dans sa boîte. Bornier : L1 (fil noir) est la phase, N (fil blanc) le neutre, rail L2 du schéma, MALT la mise à la terre. Les neutres s'y rejoignent dans une marrette.", val: '120 V c.a. ; à valider sur le montage' },
      boites: { nom: 'Boîte de jonction', en: 'junction box', court: 'Boîte de jonction', role: "Toute connexion 120 V se fait dans une boîte, avec un couvercle. Pas de raccord hors boîte. La boîte métallique est mise à la terre (vis verte). Elle reste accessible : jamais enfouie dans un mur fermé.", val: 'Règles du Code ; à valider (Code de l’électricité du Québec)' },
      coffret: { nom: 'Coffret de commande', en: 'control enclosure', court: 'Coffret CR1', role: "Le relais CR1 et son embase sont dans un coffret métallique. Le contact 13-14 et les fils 120 V restent à l'intérieur. Le câble de 24 V entre par sa propre ouverture." },
      cable: { nom: 'Câble 120 V gainé (2 conducteurs + nu)', en: 'non-metallic sheathed cable', court: 'Câble 120 V', role: "Entre les boîtes, un câble gainé : un fil noir, un blanc et un nu (terre). Il entre dans chaque boîte par un connecteur et il est fixé avec des brides.", val: 'Calibre selon le disjoncteur ; à valider' },
      neutre: { nom: 'Neutre (L2, fil blanc)', en: 'neutral', court: 'Neutre (L2)', role: "Fil blanc. Les retours de H2 et de la pompe reviennent par les câbles et se rejoignent dans une marrette, dans la boîte d'alimentation. Il porte le courant de retour : il s'allume aussi. On ne le coupe jamais seul et on ne le touche pas." },
      interrupteur: { nom: 'S1 (interrupteur normalement ouvert)', en: 'switch', court: 'S1', role: "Échelon 2. Un interrupteur mural dans sa boîte de dispositif, avec sa plaque. Il ferme le primaire de T1 : c'est S1 qui commande tout le montage." },
      transfo24: { nom: 'T1 : transformateur 120 V → 24 V', en: 'control transformer', court: 'T1', role: 'Monté sur sa boîte de jonction. Primaire H1-H2 raccordé dans la boîte avec des marrettes (échelon 2). Secondaire X1-X2 aux vis, dehors, qui donne le 24 V (échelon 3).', val: '120 V / 24 V ; à valider sur la plaque de T1' },
      boitier: { nom: 'Boîtier transparent', en: 'dust cover', court: 'Boîtier', role: 'Il protège le mécanisme de la poussière. On voit au travers si le relais est collé ou noirci. Il porte le nom CR1 et les repères.' },
      embase: { nom: 'Embase', en: 'socket base', court: 'Embase', role: "Le relais s'enfiche dedans. Les fils restent sur l'embase : on change le relais sans débrancher." },
      bornes: { nom: 'Bornes A1, A2, 13, 14 (et NF)', en: 'terminals', court: 'Bornes', role: 'A1 et A2 : la bobine. 13 et 14 : le contact NO utilisé dans le schéma. La borne NF est à part et reste libre.', val: 'Numéros des bornes ; à valider selon le fabricant' },
      bobine: { nom: 'Bobine CR1', en: 'coil', court: 'Bobine CR1', role: "Échelon 5. Du fil de cuivre émaillé enroulé sur une carcasse. Quand le courant passe, elle devient un aimant. En coupe, on voit les spires.", val: '24 V c.a. ; à valider sur le relais' },
      noyau: { nom: 'Noyau de fer doux', en: 'core', court: 'Noyau', role: "Au centre de la bobine. Il concentre le champ magnétique. Le fer doux perd son aimantation dès qu'on coupe le courant." },
      culasse: { nom: 'Culasse', en: 'yoke', court: 'Culasse', role: "Une pièce de fer en L. Avec le noyau et l'armature, elle forme le chemin du champ magnétique." },
      armature: { nom: 'Armature (palette)', en: 'armature', court: 'Armature', role: "Une palette de fer sur une charnière. Le noyau l'attire quand la bobine est alimentée. Elle fait bouger le contact commun." },
      ressort: { nom: 'Ressort de rappel', en: 'return spring', court: 'Ressort', role: "Il ramène l'armature quand on coupe la bobine. C'est lui qui décide de la position de repos." },
      commun: { nom: 'Contact commun (13)', en: 'common contact', court: 'Commun (13)', role: "Une lame souple portée par l'armature, avec une pastille d'argent de chaque côté. Une tresse de cuivre la relie à la borne 13." },
      contactNO: { nom: 'Contact CR1 13-14 (normalement ouvert)', en: 'normally open contact', court: 'Contact CR1 (13-14)', role: "Échelon 6. Au repos, il est ouvert. Il se ferme quand la bobine CR1 est alimentée : la pompe P démarre." },
      contactNF: { nom: 'Contact normalement fermé (NF)', en: 'normally closed contact', court: 'NF (libre)', role: "Au repos, le commun appuie dessus. Il n'est pas utilisé dans ce schéma : sa borne reste libre." },
      pompe: { nom: 'P : pompe (circulateur)', en: 'pump', court: 'Pompe P', role: 'Échelon 6. La charge du circuit 120 V. Ses fils sont raccordés dans la boîte de raccordement, sur le moteur. Elle tourne quand le contact CR1 13-14 est fermé.' },
      filsC: { nom: 'Basse tension (classe 2) : boucle 24 V', en: 'class 2 wiring', court: 'Câble 24 V', role: "X1 va à A1, A2 revient à X2, en câble de thermostat. Un circuit de classe 2 a une puissance limitée par son transformateur : il peut courir hors des boîtes. Vert : le courant passe.", val: 'Classe 2 et règles d’installation ; à valider' },
      filsP: { nom: 'Fils 120 V (échelons 2 et 6)', en: 'power wiring', court: 'Fils 120 V', role: "Fils noirs : la phase L1, raccordés seulement dans les boîtes. Échelon 2 : L1, S1, primaire de T1. Échelon 6 : L1, contact 13-14, pompe P. Le retour se fait par le neutre blanc. Jaune : le courant passe." },
      plaque: { nom: 'Plaque de montage', en: 'mounting plate', court: 'Plaque', role: 'Le montage de démonstration est posé sur une plaque.' }
    },
    etapes: [
      { titre: 'Lire un schéma à échelle', mode: 'off', cadre: 'tout', hi: ['alim', 'neutre'],
        texte: "L1 est la phase, L2 le neutre. Les deux viennent de la même alimentation : le courant part par L1 et revient par le neutre. Chaque ligne entre les rails est un échelon, numéroté à gauche. On lit de gauche à droite.", val: etatRem },
      { titre: 'Tout le 120 V est dans des boîtes', mode: 'on', cadre: 'tout', vue: [.3, .8, 1], hi: ['alim', 'boites', 'coffret', 'cable'],
        texte: "Comme sur un chantier, chaque raccordement 120 V est dans une boîte métallique, avec couvercle et mise à la terre. Des câbles gainés relient les boîtes. Ici, les couvercles sont enlevés pour voir les marrettes. Le 24 V (classe 2) peut courir dehors.", val: 'Règles du Code ; à valider (Code de l’électricité du Québec)' },
      { titre: 'S1 et le primaire 120 V', mode: 'off', cadre: 'primaire', vue: [.3, .75, 1], hi: ['interrupteur', 'transfo24', 'alim'],
        texte: "Échelon 2 : L1, S1, le primaire de T1 (H1-H2), puis retour par le neutre. S1 est ouvert : rien ne passe. Ferme S1 avec le bouton du haut.", val: etatRem },
      { titre: 'Le transformateur : 120 V → 24 V', mode: 'on', cadre: 'primaire', vue: [.3, .75, 1], hi: ['transfo24'],
        texte: "S1 est fermé : le primaire H1-H2 reçoit le 120 V. Le secondaire X1-X2 donne 24 V. Les deux enroulements ne se touchent pas : seul le noyau les relie.", val: '120 V au primaire ; 24 V au secondaire ; à valider sur la plaque de T1' },
      { titre: 'Le secondaire alimente la bobine CR1', mode: 'on', cadre: 'commande', vue: [.3, .75, 1], hi: ['filsC', 'bobine', 'bornes'],
        texte: "Échelons 3 à 5 : X1 va à A1, A2 revient à X2. Rien d'autre dans la boucle 24 V. La bobine CR1 reçoit 24 V.", val: etatRem },
      { titre: 'La bobine tire, le contact 13-14 se ferme', mode: 'on', cadre: 'meca', hi: ['bobine', 'noyau', 'armature', 'contactNO'],
        texte: "La bobine devient un aimant. Le noyau attire l'armature. Le commun touche le contact 13-14 : il se ferme. Les lignes bleues montrent le champ ; en vrai, on ne le voit pas.", val: etatRem },
      { titre: 'La pompe P démarre', mode: 'on', cadre: 'puissance', vue: [.3, .75, 1], hi: ['contactNO', 'pompe', 'filsP', 'neutre'],
        texte: "Échelon 6 : L1, le contact 13-14 fermé, la pompe P, puis retour par le neutre. La pompe tourne. Ouvre S1 : le ressort ouvre le contact et la pompe s'arrête.", val: etatRem },
      { titre: 'Même nom CR1 = même relais', mode: 'on', cadre: 'tout', hi: ['bobine', 'contactNO', 'boitier'],
        texte: "Sur le schéma, CR1 est dessiné deux fois : la bobine à l'échelon 5 et le contact à l'échelon 6. C'est le même relais, encadré en noir. La bobine est dans le circuit 24 V, le contact dans le circuit 120 V.", val: 'Bobine 24 V ; contact 120 V ; à valider sur le relais' },
      { titre: 'Dépannage', mode: 'off', contact: 'soude', cadre: 'bornes', hi: ['bornes'],
        texte: "S1 fermé mais P arrêtée : mesure d'abord le 24 V entre A1 et A2. Pas de 24 V : vérifie S1 et T1. 24 V présent : le contact 13-14 ne se ferme pas ; on vérifie sa continuité, 120 V coupé. Autre défaut, montré ici : un contact soudé fait tourner P même S1 ouvert.",
        val: '24 V entre A1 et A2 ; continuité 13-14 ; à valider (méthode et sécurité selon l’atelier)' }
    ]
  };

  C3.catalogue = CAT;
  C3.ORDRE = ['circulateur', 'vase', 'soupape', 'purgeur', 'vanne3', 'clapet', 'aquastat', 'relais', 'valvezone', 'chaudiere', 'transfo', 'collecteur', 'condensation', 'plinthe', 'radiateur', 'separateurs', 'thermostat', 'relaisem'];
})(Ventilation3D);
