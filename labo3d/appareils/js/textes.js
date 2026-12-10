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


  // ===== APPAREIL : chauffe-eau électrique =====
  var NOTICE_CE = 'à valider sur la plaque et la notice du chauffe-eau';
  function etatCE(s) {
    return 'Eau chaude restante : ' + s.pct + ' % ; élément du haut : ' + (s.haut ? 'chauffe' : 'arrêté') + ' ; élément du bas : ' + (s.bas ? 'chauffe' : 'arrêté') +
      ' ; sortie : ' + Math.round(s.tSortie) + ' °C (animation accélérée, à valider)';
  }
  CAT['chauffe-eau'] = {
    nom: 'Chauffe-eau électrique', sous: '40 gal, 240 V', menu: "Deux éléments, deux thermostats : l'eau chaude en haut, la froide en bas",
    vue: [-.5, .22, 1], vueCoupe: [-.32, .12, 1],
    modes: [{ id: 'ferme', nom: "Robinet d'eau chaude : fermé", titre: "Personne ne prend d'eau chaude" },
      { id: 'ouvert', nom: 'Ouvert', titre: "On prend de l'eau chaude dans la maison" }],
    modeDefaut: 'ferme', titreMarche: "Voir l'eau et les éléments en marche",
    options: [{ id: 'demande', etats: [{ id: 'go', nom: 'Grande demande', titre: "On tire presque toute l'eau chaude (bain, plusieurs douches)" }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. « En marche » montre l'eau : rouge = chaude, bleu = froide. Essaie « Grande demande », puis regarde quel élément chauffe. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau froide'], ['#f59a23', 'Tiède'], ['#e5402a', 'Eau chaude']],
    fiches: {
      plateau: { nom: "Plateau d'égouttement", en: 'drain pan', court: 'Plateau',
        role: "Un bac sous le chauffe-eau. Il recueille l'eau d'une fuite ou d'une décharge. On le raccorde à un drain quand c'est possible." },
      cuve: { nom: 'Cuve', en: 'tank', court: 'Cuve',
        role: "Un réservoir d'acier soudé. L'intérieur est recouvert d'un revêtement vitrifié, comme du verre, contre la rouille. Des manchons soudés reçoivent les éléments, les mamelons, l'anode et la soupape. Une cuve qui coule ne se répare pas : on remplace le chauffe-eau.",
        val: '40 gal (environ 180 L) (' + NOTICE_CE + ')' },
      isolant: { nom: 'Isolant de mousse', en: 'foam insulation', court: 'Isolant',
        role: "De la mousse injectée entre la cuve et la jaquette. Elle garde la chaleur. Devant chaque thermostat, une poche laisse la place pour travailler." },
      jaquette: { nom: 'Jaquette et trappes', en: 'jacket and access covers', court: 'Jaquette',
        role: "L'enveloppe de tôle peinte. Deux trappes donnent accès aux thermostats et aux éléments. On coupe le courant avant de les ouvrir." },
      elemBas: { nom: 'Élément chauffant du bas', en: 'lower heating element', court: 'Élément du bas',
        role: "Une résistance électrique dans une gaine de métal, plongée dans l'eau. Il fait presque tout le travail : c'est là que l'eau froide arrive. Il se visse dans la cuve avec un joint.",
        val: '3 000 W (ou 4 500 W) à 240 V (' + NOTICE_CE + ')' },
      elemHaut: { nom: 'Élément chauffant du haut', en: 'upper heating element', court: 'Élément du haut',
        role: "Il chauffe seulement le tiers du haut. Il part après une grande demande, pour redonner vite un peu d'eau chaude. Il ne chauffe jamais en même temps que celui du bas.",
        val: '3 000 W (ou 4 500 W) à 240 V (' + NOTICE_CE + ')' },
      thermoBas: { nom: 'Thermostat du bas', en: 'lower thermostat', court: 'Thermostat du bas',
        role: "Il est collé contre la cuve et sent la température de l'eau. Quand l'eau refroidit, il ferme le contact et l'élément du bas chauffe. Il reçoit le courant du thermostat du haut.",
        val: 'Réglage 60 °C (140 °F) (' + NOTICE_CE + ')' },
      thermoHaut: { nom: 'Thermostat du haut et limiteur', en: 'upper thermostat and high-limit (ECO)', court: 'Thermostat du haut',
        role: "Il a la priorité. Si le haut est froid, il alimente l'élément du haut. Sinon, il passe le courant au thermostat du bas. Dessus, le limiteur coupe tout si l'eau devient trop chaude. On le réarme avec le bouton rouge.",
        val: 'Réglage 60 °C (140 °F) ; limiteur vers 77 °C (170 °F) (' + NOTICE_CE + ')' },
      boite: { nom: 'Boîte de jonction', en: 'junction box', court: 'Boîte de jonction',
        role: "Le câble 240 V arrive ici. Le chauffe-eau a son propre disjoncteur. Avant tout travail : couper au disjoncteur et vérifier l'absence de tension.",
        val: 'Calibre du disjoncteur et du câble : ' + NOTICE_CE },
      entree: { nom: "Entrée d'eau froide", en: 'cold water inlet', court: 'Eau froide',
        role: "L'eau froide entre par le dessus, à travers un robinet d'arrêt. Elle descend dans le tube plongeur. On ferme ce robinet pour vidanger ou réparer." },
      tubePlongeur: { nom: 'Tube plongeur', en: 'dip tube', court: 'Tube plongeur',
        role: "Un tube de plastique qui mène l'eau froide jusqu'au bas de la cuve. Sans lui, l'eau froide se mêlerait tout de suite à l'eau chaude du haut. Un tube cassé : on manque vite d'eau chaude." },
      sortie: { nom: "Sortie d'eau chaude", en: 'hot water outlet', court: 'Eau chaude',
        role: "L'eau la plus chaude est en haut : c'est là qu'on la prend. Sur la sortie, un mitigeur thermostatique mélange l'eau chaude à de l'eau froide pour ne pas brûler. Sur un réseau fermé (clapet ou réducteur de pression), on ajoute un vase d'expansion.",
        val: 'Eau tempérée aux robinets environ 49 °C (120 °F) par mitigeur (à valider)' },
      anode: { nom: 'Anode de magnésium', en: 'anode rod', court: 'Anode',
        role: "Une tige de métal qui se fait ronger à la place de la cuve. Elle se sacrifie pour la protéger. On la vérifie et on la remplace quand il en reste peu." },
      soupape: { nom: 'Soupape de température et pression', en: 'T&P relief valve', court: 'Soupape T et P',
        role: "Elle s'ouvre si la pression ou la température devient dangereuse. Sa sonde trempe dans l'eau chaude du haut. Le tuyau de décharge descend près du plancher, sans robinet ni bouchon. Ne jamais le boucher.",
        val: '150 lb/po² (1 035 kPa) et 99 °C (210 °F) (' + NOTICE_CE + ')' },
      vidange: { nom: 'Robinet de vidange', en: 'drain valve', court: 'Robinet de vidange',
        role: "En bas de la cuve. On y branche un boyau pour vidanger et sortir les dépôts. On ouvre un robinet d'eau chaude pour laisser entrer l'air." }
    },
    etapes: [
      { titre: 'À quoi sert le chauffe-eau', mode: 'ferme', preset: 'chaud', cadre: 'tout', hi: ['cuve', 'entree', 'sortie', 'boite'],
        texte: "Il garde une réserve d'eau chaude pour la maison. L'eau froide entre, deux éléments électriques la chauffent. L'eau chaude reste prête dans la cuve isolée. On la prend par le haut.",
        val: '40 gal (180 L) ; 240 V (' + NOTICE_CE + ')' },
      { titre: "La cuve, l'isolant et la jaquette", mode: 'ferme', preset: 'chaud', cadre: 'cuve', hi: ['cuve', 'isolant', 'jaquette', 'plateau'],
        texte: "La cuve d'acier tient la pression de l'eau. Son revêtement vitrifié la protège de la rouille. La mousse isolante garde la chaleur. La jaquette de tôle protège le tout.",
        val: 'Revêtement vitrifié (verre) sur acier (' + NOTICE_CE + ')' },
      { titre: "L'eau froide entre, l'eau chaude sort", mode: 'ouvert', preset: 'chaud', cadre: 'cuve', hi: ['entree', 'tubePlongeur', 'sortie'],
        texte: "On ouvre un robinet d'eau chaude. L'eau froide entre par le dessus et descend dans le tube plongeur. Elle arrive au fond et pousse l'eau chaude vers le haut. L'eau chaude sort par le haut. La ligne entre la chaude et la froide monte.",
        val: etatCE },
      { titre: 'Les éléments et les thermostats', mode: 'ferme', preset: 'chaud', cadre: 'elements', hi: ['elemHaut', 'elemBas', 'thermoHaut', 'thermoBas'],
        texte: "Il y a deux éléments, un en haut, un en bas. Chacun a son thermostat collé contre la cuve, derrière une trappe. Le thermostat sent l'eau et ferme le contact quand elle refroidit. Les fils s'allument quand le courant passe.",
        val: 'Éléments 3 000 W (ou 4 500 W) à 240 V (' + NOTICE_CE + ')' },
      { titre: 'Qui chauffe, et quand', mode: 'ferme', preset: 'demande', cadre: 'elements', hi: ['elemHaut', 'elemBas', 'thermoHaut'],
        texte: "Après une grande demande, la cuve est presque froide. Le thermostat du haut a la priorité : l'élément du haut chauffe d'abord le tiers du haut. Puis il passe le courant au thermostat du bas. Les deux éléments ne chauffent jamais en même temps. En temps normal, c'est l'élément du bas qui fait le travail.",
        val: etatCE },
      { titre: "L'anode se sacrifie", mode: 'ferme', preset: 'chaud', cadre: 'cuve', hi: ['anode', 'cuve'],
        texte: "L'anode est une tige de magnésium qui pend dans l'eau. Elle se fait ronger à la place de l'acier de la cuve. Avec le temps, elle s'use. On la vérifie et on la remplace : la cuve dure plus longtemps.",
        val: 'Fréquence de vérification : ' + NOTICE_CE },
      { titre: 'La soupape T et P', mode: 'ferme', preset: 'chaud', cadre: 'soupape', hi: ['soupape'],
        texte: "Elle protège contre une pression ou une température trop haute. Sa sonde trempe dans l'eau du haut. Si elle s'ouvre, l'eau sort par le tuyau de décharge, près du plancher. Ce tuyau ne doit jamais être bouché, réduit ou fermé par un robinet.",
        val: '150 lb/po² (1 035 kPa) et 99 °C (210 °F) (' + NOTICE_CE + ')' },
      { titre: 'Le limiteur à bouton rouge', mode: 'ferme', preset: 'chaud', cadre: 'thermoHaut', vue: [-1, .15, .35], hi: ['thermoHaut'],
        texte: "Le limiteur est une sécurité sur le thermostat du haut. Si l'eau devient trop chaude, il coupe le courant aux deux éléments. On le réarme avec le bouton rouge, courant coupé. S'il saute encore, on cherche la cause : thermostat collé ou élément en court-circuit.",
        val: 'Coupe vers 77 °C (170 °F) (' + NOTICE_CE + ')' },
      { titre: 'Entretien : vidange et remplissage', mode: 'ferme', preset: 'chaud', cadre: 'bas', hi: ['vidange', 'entree', 'boite'],
        texte: "Les dépôts de calcaire s'accumulent au fond. On coupe le courant, on ferme l'eau froide et on vidange par le robinet du bas. Pour remettre en service, on remplit d'abord la cuve. On ouvre un robinet d'eau chaude jusqu'à ce que l'air soit parti. Seulement après, on remet le courant : un élément à sec brûle en quelques secondes.",
        val: 'Fréquence de vidange : ' + NOTICE_CE },
      { titre: 'Les pannes courantes', mode: 'ferme', preset: 'tiede', cadre: 'elements', hi: ['elemHaut', 'thermoHaut', 'elemBas', 'tubePlongeur'],
        texte: "Pas d'eau chaude du tout : élément du haut brûlé ou limiteur déclenché. Peu d'eau chaude : élément du bas brûlé, ou tube plongeur cassé. Eau qui sort de la soupape : pression trop haute ou soupape usée. On mesure toujours avec le courant coupé, sauf la tension.",
        val: etatCE }
    ]
  };

  // ===== APPAREIL : toilette =====
  var NOTICE_TO = 'à valider sur la notice de la toilette';
  function etatTo(s) {
    return 'Réservoir : ' + (s.chasse ? 'chasse en cours' : s.remplit ? 'remplissage' : 'plein') + ' ; siphon : ' + (s.siphon ? 'amorcé' : 'désamorcé') +
      ' ; garde d\'eau : ' + (s.cuvette >= 248 ? 'pleine' : 'en train de se refaire') + ' (animation lente, à valider)';
  }
  CAT.toilette = {
    nom: 'Toilette', sous: 'à réservoir, deux pièces', menu: "La chasse, le siphon qui s'amorce et le remplissage",
    vue: [.25, .3, 1], vueCoupe: [.1, .15, 1],
    modes: [{ id: 'normal', nom: 'Normal', titre: 'Toilette en bon état' }, { id: 'fuite', nom: 'Clapet qui fuit', titre: 'La toilette coule : le clapet ne ferme plus bien' },
      { id: 'haut', nom: 'Flotteur trop haut', titre: "L'eau monte jusqu'au trop-plein" }],
    modeDefaut: 'normal', titreMarche: "Voir l'eau en mouvement",
    options: [{ id: 'chasse', etats: [{ id: 'go', nom: 'Tirer la chasse', titre: 'Abaisser la manette une fois' }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Appuie sur « Tirer la chasse » et regarde le siphon. Essaie aussi « Clapet qui fuit » et « Flotteur trop haut ». « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau']],
    fiches: {
      cuvette: { nom: 'Cuvette', en: 'bowl', court: 'Cuvette',
        role: "La pièce de porcelaine vitrifiée. Elle est creuse : le bol, le siphon et les canaux d'eau sont moulés d'une seule pièce. Le dessous est ouvert. On la serre au plancher avec deux boulons." },
      rebord: { nom: 'Rebord et trous de rinçage', en: 'rim and rim holes', court: 'Rebord',
        role: "Le rebord est un canal creux tout autour du bol. L'eau du réservoir y entre par l'arrière. Elle sort par une rangée de petits trous sous le rebord et lave les parois du bol. Des trous bouchés par le calcaire donnent une chasse faible." },
      jet: { nom: 'Jet de siphon', en: 'siphon jet', court: 'Jet de siphon',
        role: "Un canal moulé qui descend par l'avant jusqu'au fond du bol. Il lance un jet droit dans l'entrée du siphon. Ce jet aide le siphon à s'amorcer vite." },
      siphon: { nom: 'Siphon intégré', en: 'integral trap (trapway)', court: 'Siphon',
        role: "Un canal en S moulé dans la porcelaine. Il monte derrière le bol, passe par un sommet, puis redescend vers le renvoi. L'eau qui reste dans le bol jusqu'au sommet forme la garde d'eau. Un objet coincé dans le siphon : on utilise un furet de toilette.",
        val: 'Passage environ 2 po (50 mm) (' + NOTICE_TO + ')' },
      reservoir: { nom: 'Réservoir', en: 'tank', court: 'Réservoir',
        role: "Il garde l'eau d'une chasse. Il est boulonné sur la cuvette avec un joint d'étanchéité. Le niveau d'eau est marqué à l'intérieur.",
        val: 'Débit par chasse : 6 L ou 4,8 L (' + NOTICE_TO + ')' },
      couvercle: { nom: 'Couvercle', en: 'tank lid', court: 'Couvercle', role: "Il ferme le réservoir. Il est lourd et fragile : on le pose à plat, sur un linge." },
      boulons: { nom: 'Boulons et joint du réservoir', en: 'tank bolts and gasket', court: 'Boulons et joint',
        role: "Le gros joint autour de la valve de chasse scelle le passage entre le réservoir et la cuvette. Les boulons ont des rondelles de caoutchouc à l'intérieur. On serre en alternance, juste assez : trop serré, la porcelaine casse." },
      valveChasse: { nom: 'Valve de chasse et siège', en: 'flush valve', court: 'Valve de chasse',
        role: "Le gros orifice au fond du réservoir. En haut, un siège lisse où s'appuie le clapet. Un siège rayé ou entartré laisse fuir l'eau." },
      tropPlein: { nom: 'Tube de trop-plein', en: 'overflow tube', court: 'Trop-plein',
        role: "Un tube ouvert en haut, relié à la valve de chasse. Si le robinet de remplissage ne ferme pas, l'eau passe par là vers la cuvette, sans déborder. Le niveau d'eau doit rester sous le haut du tube.",
        val: "Niveau d'eau environ 1 po (25 mm) sous le haut du trop-plein (" + NOTICE_TO + ')' },
      clapet: { nom: 'Clapet', en: 'flapper', court: 'Clapet',
        role: "Un clapet de caoutchouc qui ferme le siège. La chaînette le soulève et il flotte jusqu'à ce que le réservoir soit presque vide. Puis il retombe. Un clapet usé ou déformé fuit : la toilette coule." },
      chainette: { nom: 'Chaînette', en: 'lift chain', court: 'Chaînette',
        role: "Elle relie le levier de la manette au clapet. Trop longue, elle se coince sous le clapet. Trop courte, le clapet ne ferme pas. On laisse un peu de jeu.",
        val: 'Jeu de la chaînette environ 1/2 po (12 mm) (' + NOTICE_TO + ')' },
      manette: { nom: 'Manette et levier', en: 'trip lever', court: 'Manette',
        role: "On abaisse la manette : le levier monte à l'intérieur et tire la chaînette." },
      robinetRempl: { nom: 'Robinet de remplissage à flotteur', en: 'fill valve (float cup)', court: 'Robinet de remplissage',
        role: "Il remplit le réservoir. La coupelle flotte autour du corps. Quand le niveau baisse, la coupelle descend et le robinet s'ouvre. Quand l'eau remonte, elle soulève la coupelle et le robinet ferme. On règle la hauteur de la coupelle avec la tige à pince ou la vis." },
      tubeRempl: { nom: 'Tube de remplissage de la cuvette', en: 'refill tube', court: 'Tube de remplissage',
        role: "Un petit tube du robinet de remplissage au trop-plein. Pendant le remplissage, il envoie un peu d'eau dans la cuvette : c'est lui qui refait la garde d'eau. On l'attache au-dessus du trop-plein, jamais dedans sous l'eau." },
      arret: { nom: "Robinet d'arrêt d'équerre", en: 'angle stop', court: "Robinet d'arrêt",
        role: "Au mur, sous le réservoir. On le ferme avant toute réparation. On le fait tourner de temps en temps pour qu'il ne grippe pas." },
      flexible: { nom: "Flexible d'alimentation", en: 'supply line', court: 'Flexible',
        role: "Un tuyau souple tressé d'acier inoxydable. Il relie le robinet d'arrêt au robinet de remplissage. Les écrous se serrent à la main, plus un quart de tour." },
      bride: { nom: 'Bride de sol', en: 'closet flange', court: 'Bride de sol',
        role: "Un collet fixé sur le renvoi et vissé au plancher. Les boulons de plancher glissent dans ses fentes. Le dessus de la bride devrait être au niveau du plancher fini ou un peu plus haut.",
        val: "Position de la bride par rapport au plancher fini (" + NOTICE_TO + ')' },
      cire: { nom: "Anneau de cire", en: 'wax ring', court: 'Anneau de cire',
        role: "Il scelle la corne de sortie de la cuvette sur la bride. Il s'écrase une seule fois, à la pose. Si on soulève la toilette, on met un anneau neuf." },
      renvoi: { nom: 'Renvoi 3 po', en: '3 in closet bend', court: 'Renvoi', role: "Le tuyau d'évacuation sous le plancher. La toilette se vide par là.", val: 'Diamètre 3 po (75 mm) (à valider)' },
      plancher: { nom: 'Plancher', en: 'floor', court: 'Plancher', role: "Le plancher fini, en coupe, avec l'ouverture pour la bride." }
    },
    etapes: [
      { titre: 'Les parties de la toilette', mode: 'normal', cadre: 'tout', hi: ['cuvette', 'reservoir', 'siphon', 'robinetRempl', 'clapet', 'arret'],
        texte: "En bas, la cuvette de porcelaine avec son siphon moulé. En haut, le réservoir qui garde l'eau d'une chasse. Dans le réservoir : le robinet de remplissage, le clapet et le trop-plein. Au mur, le robinet d'arrêt et le flexible.",
        val: 'Toilette deux pièces, modèle générique (' + NOTICE_TO + ')' },
      { titre: "La garde d'eau", mode: 'normal', cadre: 'siphon', hi: ['siphon', 'cuvette', 'renvoi'],
        texte: "L'eau reste dans le bol jusqu'au sommet du siphon. Cette eau forme la garde d'eau. Elle bloque les gaz d'égout qui montent du renvoi. Sans garde d'eau, les odeurs entrent dans la pièce.",
        val: "Le niveau du bol = le bas du passage au sommet du siphon (dessin, à valider)" },
      { titre: 'La chasse en 4 temps', mode: 'normal', chasse: true, cadre: 'chasse', hi: ['clapet', 'rebord', 'jet', 'siphon'],
        texte: "La chasse se fait en quatre temps. La manette lève le clapet : l'eau du réservoir tombe dans la cuvette, par le rebord et par le jet. Le niveau monte et passe par-dessus le sommet du siphon. Le siphon se remplit, s'amorce et aspire toute l'eau du bol. L'air entre et le siphon se désamorce, avec un glouglou.",
        val: etatTo },
      { titre: 'Le remplissage', mode: 'normal', chasse: true, cadre: 'reservoir', hi: ['robinetRempl', 'tubeRempl', 'tropPlein', 'clapet'],
        texte: "Le réservoir vide, le clapet retombe sur son siège. La coupelle est descendue : le robinet de remplissage s'ouvre. Il remplit le réservoir. En même temps, le petit tube envoie de l'eau dans le trop-plein : elle refait la garde d'eau de la cuvette. La coupelle remonte et ferme le robinet.",
        val: etatTo },
      { titre: 'Les réglages', mode: 'normal', cadre: 'mecanisme', hi: ['robinetRempl', 'chainette', 'tropPlein'],
        texte: "Le niveau d'eau se règle par la hauteur de la coupelle. Il doit rester sous le haut du trop-plein. La chaînette garde un peu de jeu. Trop longue, elle se coince ; trop courte, le clapet reste entrouvert.",
        val: "Niveau environ 1 po (25 mm) sous le trop-plein ; jeu de la chaînette environ 1/2 po (12 mm) (" + NOTICE_TO + ')' },
      { titre: 'Panne : le clapet qui fuit', mode: 'fuite', cadre: 'chasse', hi: ['clapet', 'valveChasse', 'robinetRempl'],
        texte: "Un mince filet passe sous le clapet et coule dans la cuvette. Le niveau baisse lentement. De temps en temps, le robinet de remplissage repart tout seul. C'est un gaspillage d'eau. On change le clapet et on nettoie le siège.",
        val: etatTo },
      { titre: 'Panne : le flotteur trop haut', mode: 'haut', cadre: 'chasse', hi: ['robinetRempl', 'tropPlein'],
        texte: "La coupelle est réglée trop haut. Le robinet ne ferme jamais : l'eau monte jusqu'au trop-plein. Elle s'en va sans arrêt dans la cuvette, puis à l'égout. On baisse la coupelle sous le haut du trop-plein.",
        val: etatTo },
      { titre: 'Les autres pannes courantes', mode: 'normal', cadre: 'tout', hi: ['siphon', 'rebord', 'chainette', 'cire'],
        texte: "Chasse faible : niveau trop bas, trous du rebord ou jet entartrés. Toilette bouchée : objet coincé dans le siphon, on passe le furet. Eau au pied de la toilette : anneau de cire ou joint du réservoir. Toilette qui coule : clapet, chaînette ou flotteur.",
        val: 'Diagnostic à confirmer sur place (' + NOTICE_TO + ')' },
      { titre: 'La pose', mode: 'normal', cadre: 'pose', hi: ['bride', 'cire', 'renvoi', 'plancher'],
        texte: "La bride est vissée au plancher, au-dessus du renvoi. On pose un anneau de cire neuf sur la corne de la cuvette. On descend la cuvette bien droite sur les boulons et on appuie pour écraser la cire. On serre les écrous en alternance, doucement : la porcelaine casse si on force. Débit par chasse : 6 L ou 4,8 L.",
        val: 'Distance du mur au centre du renvoi : 12 po (305 mm) ; 6 L ou 4,8 L par chasse (' + NOTICE_TO + ')' }
    ]
  };

  // ===== APPAREIL : pompe de puisard =====
  var NOTICE_PU = 'à valider sur la notice de la pompe';
  function etatPu(s) {
    return "Hauteur d'eau dans la fosse : " + s.hauteur + ' cm ; pompe : ' + (s.pompe ? 'en marche' : s.flotteur && s.courant === 'non' ? 'arrêtée (pas de courant)' : 'arrêtée') +
      (s.alarme ? ' ; niveau d\'alarme atteint' : '') + ' ; marche vers 32 cm, arrêt vers 14 cm (exemple, à valider)';
  }
  CAT.puisard = {
    nom: 'Pompe de puisard', sous: 'submersible, flotteur à tige', menu: "Elle vide la fosse quand l'eau du drain français monte",
    vue: [.3, .25, 1], vueCoupe: [.12, .14, 1],
    modes: [{ id: 'aucune', nom: 'Pluie : aucune', titre: "Il ne pleut pas : il n'arrive presque pas d'eau" }, { id: 'legere', nom: 'Légère', titre: "L'eau arrive lentement" },
      { id: 'forte', nom: 'Forte', titre: "Grosse pluie ou fonte des neiges : l'eau arrive vite" }],
    modeDefaut: 'legere', titreMarche: "Voir l'eau et la pompe en marche",
    options: [{ id: 'courant', etats: [{ id: 'oui', nom: 'Courant', titre: 'La prise est alimentée' }, { id: 'non', nom: 'Panne de courant', titre: "Plus de courant : la pompe ne peut pas partir" }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Choisis la pluie et regarde le niveau monter, puis la pompe partir. Essaie aussi « Panne de courant ». « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau du drain']],
    fiches: {
      fosse: { nom: 'Fosse de retenue', en: 'sump pit (basin)', court: 'Fosse',
        role: "Un bassin de plastique enfoui dans la dalle. L'eau du drain français s'y accumule. Un repère rouge montre ici le niveau d'alarme.",
        val: 'Bassin environ 18 po (460 mm) de diamètre et 24 po (610 mm) de profond (à valider)' },
      couvercle: { nom: 'Couvercle', en: 'pit cover', court: 'Couvercle',
        role: "Il ferme la fosse : sécurité des enfants, moins d'humidité et d'odeurs. Un couvercle étanche limite aussi l'entrée de radon. Il a des trous pour le tuyau et le cordon." },
      drain: { nom: 'Drain français', en: 'weeping tile (perimeter drain)', court: 'Drain français',
        role: "Un tuyau perforé de 4 po posé dans la pierre, autour de la fondation. Il ramasse l'eau du sol avant qu'elle entre dans le sous-sol. Il l'amène dans la fosse.",
        val: 'Tuyau 4 po (100 mm) (à valider)' },
      gravier: { nom: 'Pierre nette', en: 'clear stone', court: 'Pierre', role: "De la pierre concassée sous la dalle et autour du drain. L'eau y circule facilement jusqu'au drain." },
      dalle: { nom: 'Dalle de béton', en: 'basement slab', court: 'Dalle', role: "Le plancher de béton du sous-sol. La fosse est encastrée dedans." },
      mur: { nom: 'Mur de fondation', en: 'foundation wall', court: 'Mur de fondation', role: "Le tuyau de refoulement le traverse au-dessus du sol extérieur. Le trou est scellé autour du tuyau." },
      sol: { nom: 'Sol extérieur', en: 'grade', court: 'Sol', role: "Le terrain autour de la maison. Il doit s'éloigner de la maison en pente, pour que l'eau ne revienne pas vers la fondation." },
      pompe: { nom: 'Pompe submersible', en: 'submersible sump pump', court: 'Pompe',
        role: "Elle travaille sous l'eau, au fond de la fosse. Le moteur est dans un boîtier étanche, refroidi par l'eau. L'eau entre par la crépine du bas. La roue la lance vers la colonne de refoulement.",
        val: 'Puissance et débit selon la hauteur de refoulement (' + NOTICE_PU + ')' },
      flotteur: { nom: 'Flotteur à tige', en: 'vertical float switch', court: 'Flotteur',
        role: "Le flotteur glisse sur une tige. Quand l'eau monte, il pousse la butée du haut : la tige monte et l'interrupteur met la pompe en marche. Quand l'eau baisse, il tire la butée du bas : la pompe arrête. L'autre modèle est le flotteur à bascule, au bout d'un fil : il bascule à l'horizontale pour démarrer.",
        val: 'Marche vers 32 cm, arrêt vers 14 cm au-dessus du fond (exemple, ' + NOTICE_PU + ')' },
      refoulement: { nom: 'Tuyau de refoulement', en: 'discharge pipe', court: 'Refoulement',
        role: "Un tuyau de PVC de 1 1/2 po. Il monte de la pompe, traverse le mur de fondation et rejette l'eau dehors, loin de la maison.",
        val: 'PVC 1 1/2 po (40 mm) (à valider)' },
      clapet: { nom: 'Clapet de retenue', en: 'check valve', court: 'Clapet de retenue',
        role: "Un clapet à battant dans le refoulement. Il s'ouvre quand la pompe pousse. Il se ferme quand elle arrête : l'eau du tuyau ne retombe pas dans la fosse. Sans lui, la pompe repomperait la même eau et partirait plus souvent." },
      prise: { nom: 'Prise de courant', en: 'receptacle', court: 'Prise',
        role: "La pompe se branche sur une prise près de la fosse, idéalement sur un circuit à elle. Le cordon s'allume ici quand la pompe tourne.",
        val: 'Circuit et protection : à valider selon le code et la notice' }
    },
    etapes: [
      { titre: 'À quoi sert la pompe de puisard', mode: 'legere', niveau: -500, courant: 'oui', cadre: 'tout', hi: ['fosse', 'pompe', 'drain', 'refoulement'],
        texte: "Elle garde le sous-sol au sec. L'eau du sol arrive dans une fosse, sous la dalle. Quand la fosse se remplit, la pompe la vide dehors. Elle part et s'arrête toute seule.",
        val: etatPu },
      { titre: "D'où vient l'eau", mode: 'forte', niveau: -560, courant: 'oui', cadre: 'drain', hi: ['drain', 'gravier', 'fosse'],
        texte: "La pluie et la fonte des neiges mouillent le sol autour de la maison. Le drain français ramasse cette eau dans la pierre. Il la mène par une pente jusqu'à la fosse. Plus il pleut, plus l'eau arrive vite.",
        val: etatPu },
      { titre: 'Les pièces', mode: 'aucune', niveau: -520, courant: 'oui', cadre: 'fosse', hi: ['pompe', 'flotteur', 'refoulement', 'clapet', 'couvercle', 'prise'],
        texte: "Au fond, la pompe submersible avec sa crépine. À côté, le flotteur sur sa tige. Le tuyau de refoulement monte, avec un clapet de retenue. La pompe se branche sur une prise près de la fosse.",
        val: 'Modèle générique (' + NOTICE_PU + ')' },
      { titre: 'Le cycle : marche et arrêt', mode: 'forte', niveau: -330, courant: 'oui', cadre: 'cycle', hi: ['flotteur', 'pompe'],
        texte: "L'eau monte et soulève le flotteur. Il pousse la butée du haut : la pompe part. Elle vide la fosse plus vite que l'eau n'arrive. Le flotteur descend et tire la butée du bas : la pompe arrête. Le cycle recommence.",
        val: etatPu },
      { titre: 'Le clapet de retenue', mode: 'legere', niveau: -300, courant: 'oui', cadre: 'clapet', hi: ['clapet', 'refoulement'],
        texte: "Quand la pompe pousse, le battant du clapet s'ouvre. Quand elle arrête, il se referme. L'eau qui reste dans le tuyau ne retombe pas dans la fosse. On pose le clapet avec la flèche vers le haut, dans le sens de l'eau.",
        val: etatPu },
      { titre: "Où rejeter l'eau", mode: 'forte', niveau: -300, courant: 'oui', cadre: 'dehors', hi: ['refoulement', 'mur', 'sol'],
        texte: "L'eau sort dehors, loin de la fondation, sur un terrain qui s'éloigne de la maison. Jamais à l'égout sanitaire : cette eau propre surchargerait l'usine d'épuration. Certaines municipalités ont leurs propres règles. On protège la sortie contre le gel.",
        val: "Distance de rejet et raccordement permis : selon la municipalité (à valider)" },
      { titre: 'Entretien et essai', mode: 'aucune', niveau: -300, courant: 'oui', cadre: 'cycle', hi: ['pompe', 'flotteur', 'clapet', 'couvercle'],
        texte: "Au printemps et à l'automne, on fait un essai. On verse de l'eau dans la fosse avec un seau. On vérifie que le flotteur bouge librement et que la pompe part et arrête. On nettoie la crépine et le fond de la fosse.",
        val: 'Fréquence : ' + NOTICE_PU },
      { titre: 'La panne de courant', mode: 'forte', niveau: -420, courant: 'non', cadre: 'fosse', hi: ['flotteur', 'fosse', 'prise'],
        texte: "Sans courant, le flotteur monte mais la pompe ne peut pas partir. Le niveau monte jusqu'au repère d'alarme, puis il déborderait sur la dalle. Une alarme de niveau haut avertit avant le dégât. Une pompe de secours à batterie prend le relais pendant la panne.",
        val: etatPu }
    ]
  };

  C3.catalogue = CAT;
  C3.ORDRE = ['chauffe-eau', 'toilette', 'puisard'];
})(Ventilation3D);
