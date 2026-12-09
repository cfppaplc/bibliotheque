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

  /* ============================== 7. AQUASTAT À IMMERSION ============================== */
  var JAUNE = '#ffb400', VERT = '#19c56b', GRISFIL = '#59606a';
  var CONSIGNE = "Réglage de l'exemple : le contact ouvre à 82 °C (180 °F) et referme 8 °C plus bas (à valider selon la chaudière et le fabricant)";
  function etatAqua(s) {
    return 'Eau : ' + Math.round(s.temp) + ' °C · contact ' + (s.ferme ? 'fermé · brûleur en marche' : 'ouvert · brûleur arrêté') + ' · consigne de l\'exemple : ' + s.consigne + ' °C, différentiel : ' + s.diff + ' °C (à valider)';
  }
  CAT.aquastat = {
    nom: 'Aquastat', sous: 'à immersion (haute limite)', menu: "L'interrupteur qui surveille l'eau de la chaudière",
    vue: [.42, .26, 1], vueCoupe: [.1, .1, 1],
    modes: [], modeDefaut: 'auto',
    aide: "Touche un composant pour afficher sa fiche. Bouge le curseur « Température de l'eau » pour faire basculer le contact. « Suivant » lance les étapes.",
    curseur: { nom: "Température de l'eau", min: 40, max: 95, pas: 1, val: 60, unite: ' °C' },
    cles: [[ROUGE, 'Eau chaude'], [BLEU, 'Eau refroidie'], [JAUNE, 'Le courant passe'], [GRISFIL, 'Pas de courant']],
    fiches: {
      chaudiere: { nom: 'Chaudière (un bout, en coupe)', en: 'boiler (section)', court: 'Chaudière',
        role: "Un morceau de la chaudière, coupé pour voir l'eau. L'aquastat surveille la température de cette eau." },
      puits: { nom: 'Puits (doigt de gant)', en: 'immersion well', court: 'Puits (doigt de gant)',
        role: "Un tube fermé au bout, vissé dans la chaudière. Il trempe dans l'eau. Le bulbe se glisse dedans, au sec. Comme le puits reste vissé, on peut enlever l'aquastat sans vider la chaudière.",
        val: 'Longueur et filetage du puits : à valider selon la chaudière et le fabricant' },
      bulbe: { nom: 'Bulbe sensible', en: 'sensing bulb', court: 'Bulbe sensible',
        role: "Un petit réservoir de cuivre rempli d'un liquide. On le pousse jusqu'au fond du puits. Quand l'eau chauffe, le liquide prend de l'expansion. Le bulbe doit bien toucher le puits, sinon l'aquastat réagit en retard.",
        val: 'Pâte conductrice de chaleur dans le puits : à valider selon le fabricant' },
      capillaire: { nom: 'Capillaire', en: 'capillary tube', court: 'Capillaire',
        role: "Un tube très fin qui relie le bulbe au soufflet. Le liquide pousse dedans. On ne le plie jamais serré et on ne l'écrase pas : s'il fuit, l'aquastat ne fonctionne plus." },
      soufflet: { nom: 'Soufflet', en: 'bellows', court: 'Soufflet',
        role: "Un petit accordéon de métal. Le liquide qui arrive du bulbe le fait allonger. En allongeant, il pousse sur le levier." },
      levier: { nom: 'Levier et ressort de consigne', en: 'lever and setpoint spring', court: 'Levier et ressort',
        role: "Le soufflet pousse le levier vers le haut. Le ressort le retient. Plus le cadran est réglé haut, plus le ressort est serré : il faut de l'eau plus chaude pour faire basculer le contact." },
      cadran: { nom: 'Cadran de réglage (consigne)', en: 'setpoint dial', court: 'Cadran de réglage',
        role: "On le tourne pour choisir la température où le brûleur doit arrêter. C'est la consigne. Le trait rouge montre le réglage.",
        val: "Plage du cadran : à valider sur l'appareil. Réglage de l'exemple : 82 °C (180 °F), à valider selon la chaudière et le fabricant" },
      differentiel: { nom: 'Différentiel', en: 'differential', court: 'Différentiel',
        role: "L'écart entre la température où le contact ouvre et celle où il referme. Sans cet écart, le brûleur partirait et arrêterait sans arrêt.",
        val: "Fixe ou réglable selon le modèle (à valider). Exemple ici : 8 °C (environ 15 °F), à valider" },
      contact: { nom: 'Contact (interrupteur à rupture brusque)', en: 'snap-action switch', court: 'Contact à rupture brusque',
        role: "Une lame qui bascule d'un coup sec. Contact fermé : le courant passe vers le brûleur. Contact ouvert : le courant est coupé. La bascule rapide évite les étincelles qui usent les contacts.",
        val: "Tension et courant que le contact peut couper : à valider sur la plaque de l'aquastat" },
      bornes: { nom: 'Bornes', en: 'terminals', court: 'Bornes',
        role: "Les deux vis où on branche les fils. L'aquastat se branche en série, comme un interrupteur : un fil arrive, un fil repart.",
        val: 'Repères des bornes : à valider sur le schéma du fabricant' },
      fils: { nom: 'Fils', en: 'wiring', court: 'Fils',
        role: "Un fil arrive de l'alimentation, l'autre va au brûleur. Jaune : le courant passe. Gris : le courant ne passe pas. Attention : un fil gris peut quand même être sous tension. On coupe le courant et on vérifie avec un appareil de mesure avant de toucher.",
        val: "Tension du circuit (120 V ou basse tension) : à valider selon l'installation" },
      boitier: { nom: 'Boîtier', en: 'case', court: 'Boîtier',
        role: "Il porte le mécanisme et se fixe sur le bout du puits. Les fils entrent par le raccord du bas." },
      couvercle: { nom: 'Couvercle', en: 'cover', court: 'Couvercle',
        role: "Il protège le mécanisme et les bornes. On coupe le courant avant de l'enlever : les bornes sont juste derrière." },
      bruleur: { nom: 'Brûleur (schéma)', en: 'burner (schematic)', court: 'Brûleur (schéma)',
        role: "Un dessin simple du brûleur. Le voyant orange montre qu'il est en marche." }
    },
    etapes: [
      { titre: "À quoi sert l'aquastat", mode: 'auto', curseur: 60, hi: ['chaudiere', 'boitier', 'bruleur'],
        texte: "L'aquastat à immersion surveille la température de l'eau de la chaudière. Ici, il sert de haute limite : si l'eau devient trop chaude, il coupe le brûleur. C'est un interrupteur commandé par la température. Tu peux bouger le curseur « Température de l'eau » à tout moment.", val: etatAqua },
      { titre: 'Le bulbe dans le puits', mode: 'auto', curseur: 60, cadre: 'puits', hi: ['puits', 'bulbe', 'capillaire'],
        texte: "Le puits est vissé dans la chaudière et trempe dans l'eau. Le bulbe est glissé jusqu'au fond du puits. Il prend la température de l'eau à travers le métal. Le capillaire relie le bulbe au mécanisme du boîtier.",
        val: 'Longueur du puits et pâte conductrice : à valider selon le fabricant' },
      { titre: "L'eau chauffe", mode: 'auto', curseur: 78, hi: ['bulbe', 'soufflet', 'levier'],
        texte: "Le brûleur chauffe l'eau. Le liquide du bulbe prend de l'expansion et pousse dans le capillaire. Le soufflet allonge et soulève le levier. Le contact est encore fermé : le courant passe, le brûleur fonctionne.", val: etatAqua },
      { titre: 'À la consigne : le contact ouvre', mode: 'auto', curseur: 86, cadre: 'meca', hi: ['contact', 'cadran'],
        texte: "L'eau atteint la consigne réglée sur le cadran. Le levier fait basculer la lame d'un coup sec : le contact OUVRE. Le courant ne passe plus, le brûleur arrête. L'eau ne peut pas devenir plus chaude.", val: etatAqua },
      { titre: "L'eau refroidit : le contact referme", mode: 'auto', curseur: 72, hi: ['differentiel', 'contact'],
        texte: "L'eau refroidit. Le soufflet raccourcit, le levier redescend. Quand l'eau a baissé du différentiel, la lame rebascule : le contact REFERME. Le courant passe de nouveau, le brûleur peut repartir.", val: etatAqua }
    ]
  };

  /* ============================== 8. RELAIS DE COMMUTATION ============================== */
  function etatRelais(s) {
    return 'Thermostat : ' + (s.appel ? 'appel · bobine alimentée' : 'satisfait · bobine au repos') + ' · contact ' + (s.ferme ? 'fermé' : 'ouvert') + ' · circulateur ' + (s.ferme ? 'en marche' : 'arrêté');
  }
  CAT.relais = {
    nom: 'Relais de commutation', sous: 'de type R832', menu: 'Le 24 V du thermostat commande le 120 V',
    vue: [.4, .26, 1], vueCoupe: [.08, .08, 1],
    modes: [{ id: 'appel', nom: 'Thermostat : appel', titre: 'Le thermostat demande du chauffage : il ferme son contact' },
      { id: 'satisfait', nom: 'Thermostat : satisfait', titre: 'La pièce est assez chaude : le thermostat ouvre son contact' }],
    modeDefaut: 'satisfait',
    aide: "Touche un composant pour afficher sa fiche. « En marche » allume les fils où le courant passe. « Suivant » lance les étapes.",
    cles: [[JAUNE, 'Le courant passe : 120 V'], [VERT, 'Le courant passe : 24 V'], [GRISFIL, 'Pas de courant']],
    fiches: {
      boitier: { nom: 'Boîtier', en: 'case', court: 'Boîtier',
        role: "Il regroupe le transformateur, la bobine, les contacts et les bornes. Il se fixe près de l'appareil commandé, souvent sur une boîte électrique." },
      couvercle: { nom: 'Couvercle', en: 'cover', court: 'Couvercle',
        role: "Il protège les pièces sous tension. On coupe le courant avant de l'enlever : le 120 V est juste derrière." },
      transfo: { nom: 'Transformateur 120 V → 24 V', en: 'transformer', court: 'Transformateur',
        role: "Il a deux enroulements de fil de cuivre sur un noyau de fer. Le premier reçoit le 120 V. Le deuxième donne le 24 V pour le circuit du thermostat. Il est alimenté tout le temps.",
        val: 'Tensions et puissance (VA) : à valider sur la plaque du relais' },
      bobine: { nom: 'Bobine', en: 'relay coil', court: 'Bobine',
        role: "Du fil de cuivre enroulé autour d'un noyau de fer. Quand le 24 V passe dedans, elle devient un aimant. Dès que le courant arrête, elle n'attire plus.",
        val: 'Tension de la bobine : 24 V (à valider sur la plaque)' },
      armature: { nom: 'Armature', en: 'armature', court: 'Armature',
        role: "Une plaquette de fer sur une charnière. L'aimant de la bobine l'attire vers le bas. Elle porte le contact mobile. Quand la bobine lâche, un petit ressort la relève." },
      contacts: { nom: 'Contacts', en: 'contacts', court: 'Contacts',
        role: "Un contact mobile, sous l'armature, et un contact fixe. Quand ils se touchent, le 120 V passe vers la charge. Quand ils se séparent, la charge arrête.",
        val: 'Nombre de contacts, tension et courant maximal : à valider sur la plaque du relais' },
      bornesT: { nom: 'Bornes T T (thermostat)', en: 'thermostat terminals', court: 'Bornes T T',
        role: "On y branche les deux fils du thermostat. C'est de la basse tension : 24 V. On n'y branche jamais du 120 V.",
        val: 'Repères des bornes : à valider sur le schéma du fabricant' },
      bornesLigne: { nom: 'Bornes de ligne (120 V)', en: 'line terminals', court: 'Bornes de ligne',
        role: "L'alimentation 120 V du panneau arrive ici. Elle alimente le transformateur et le contact du relais.",
        val: 'Numéros des bornes : à valider sur le schéma du fabricant' },
      bornesCharge: { nom: 'Bornes de charge', en: 'load terminals', court: 'Bornes de charge',
        role: "On y branche l'appareil commandé : le circulateur ou le brûleur. Elles reçoivent le 120 V seulement quand le contact est fermé.",
        val: 'Numéros des bornes : à valider sur le schéma du fabricant' },
      cablage: { nom: 'Câblage interne', en: 'internal wiring', court: 'Câblage interne',
        role: "Les petits fils faits à l'usine. Ils relient le transformateur, la bobine, le contact et les bornes. Le dessin est simplifié.",
        val: 'Schéma réel : à valider avec le schéma collé dans le couvercle du relais' },
      thermostat: { nom: 'Thermostat (schéma)', en: 'thermostat (schematic)', court: 'Thermostat (schéma)',
        role: "Un interrupteur commandé par la température de la pièce. Appel : il ferme, le 24 V passe. Satisfait : il ouvre. Le voyant vert du dessin montre qu'il est en appel." },
      filsT: { nom: 'Fils du thermostat (24 V)', en: 'thermostat wires', court: 'Fils du thermostat',
        role: "Deux fils fins de basse tension, des bornes T T jusqu'au thermostat. Vert : le courant 24 V passe. Gris : il ne passe pas.",
        val: 'Calibre du fil : à valider selon le code en vigueur' },
      alim: { nom: 'Alimentation 120 V', en: 'line supply', court: 'Alimentation 120 V',
        role: "Les deux fils qui arrivent du panneau électrique. Ils sont alimentés tout le temps. On coupe le disjoncteur et on vérifie avec un appareil de mesure avant de toucher." },
      filsCharge: { nom: 'Fils de la charge (120 V)', en: 'load wires', court: 'Fils de la charge',
        role: "Ils vont des bornes de charge au circulateur. Jaune : le courant passe, le circulateur tourne. Attention : un fil gris peut quand même être sous tension. On vérifie toujours avant de toucher." },
      circulateur: { nom: 'Circulateur (schéma)', en: 'circulator (schematic)', court: 'Circulateur (schéma)',
        role: "La charge de l'exemple. Le disque rayé tourne quand le circulateur est alimenté. Ce pourrait aussi être un brûleur." }
    },
    etapes: [
      { titre: 'À quoi sert le relais', mode: 'satisfait', hi: ['thermostat', 'boitier', 'circulateur'],
        texte: "Un thermostat fonctionne en basse tension : 24 V. Un circulateur ou un brûleur fonctionne en 120 V. Le thermostat ne peut pas les alimenter lui-même. Le relais de commutation fait le lien : le petit courant du thermostat commande un contact qui laisse passer le 120 V.",
        val: 'Tensions de l\'exemple : 24 V et 120 V (à valider sur la plaque du relais)' },
      { titre: 'Le transformateur', mode: 'satisfait', cadre: 'relais', hi: ['transfo', 'bornesLigne', 'bornesT'],
        texte: "Le transformateur est dans le boîtier. Il reçoit le 120 V des bornes de ligne et le change en 24 V. Il est alimenté tout le temps : les fils jaunes de l'alimentation restent allumés. Le 24 V est prêt, aux bornes T T.",
        val: 'Puissance du transformateur (VA) et numéros des bornes : à valider sur la plaque et le schéma du fabricant' },
      { titre: 'Le thermostat ferme : la bobine est alimentée', mode: 'appel', phase: 1, hi: ['thermostat', 'filsT', 'bobine'],
        texte: "La pièce est froide : le thermostat ferme son contact. Le courant 24 V fait le tour : transformateur, thermostat, bobine. Les fils verts s'allument. La bobine devient un aimant. Regarde l'armature : elle n'a pas encore bougé.", val: etatRelais },
      { titre: "L'armature tire, le contact ferme", mode: 'appel', cadre: 'relais', hi: ['armature', 'contacts'],
        texte: "L'aimant de la bobine attire l'armature. Elle descend et appuie le contact mobile sur le contact fixe. Le circuit 120 V est fermé.",
        val: 'Courant maximal des contacts : à valider sur la plaque du relais' },
      { titre: 'Le circulateur part', mode: 'appel', hi: ['bornesCharge', 'filsCharge', 'circulateur'],
        texte: "Le 120 V passe par le contact et sort par les bornes de charge. Les fils jaunes de la charge s'allument : le circulateur tourne. Le thermostat n'a jamais touché au 120 V.", val: etatRelais },
      { titre: 'Le thermostat ouvre : tout retombe', mode: 'satisfait', hi: ['thermostat', 'bobine', 'armature'],
        texte: "La pièce est assez chaude : le thermostat ouvre. Le 24 V ne passe plus, la bobine n'est plus un aimant. Le ressort relève l'armature, le contact ouvre et le circulateur arrête. Le transformateur, lui, reste alimenté.", val: etatRelais }
    ]
  };

  C3.catalogue = CAT;
  C3.ORDRE = ['circulateur', 'vase', 'soupape', 'purgeur', 'vanne3', 'clapet', 'aquastat', 'relais'];
})(Ventilation3D);
