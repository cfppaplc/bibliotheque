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

  // ===== APPAREIL : chauffe-eau au gaz naturel =====
  var NOTICE_CG = 'à valider sur la plaque et la notice du chauffe-eau';
  function etatCG(s) {
    return 'Brûleur : ' + (s.bruleur ? 'allumé' : 'éteint (veilleuse seulement)') + ' ; tirage : ' + (s.tirage === 'normal' ? 'normal' : 'REFOULEMENT') +
      ' ; eau chaude disponible : ' + s.pct + ' % (animation accélérée, à valider)';
  }
  CAT['chauffe-eau-gaz'] = {
    nom: 'Chauffe-eau au gaz', sous: '40 gal, évacuation naturelle', menu: "Brûleur, carneau, veilleuse et coupe-tirage",
    vue: [-.5, .22, 1], vueCoupe: [-.3, .12, 1],
    modes: [{ id: 'appel', nom: 'Thermostat : appel', titre: 'Le thermostat demande de la chaleur : le brûleur est allumé' },
      { id: 'satisfait', nom: 'Satisfait', titre: "L'eau est chaude : seule la veilleuse brûle" }],
    modeDefaut: 'appel', titreMarche: "Voir le brûleur, les fumées et l'eau",
    options: [{ id: 'tirage', etats: [{ id: 'normal', nom: 'Tirage normal', titre: 'Les fumées montent dans l\'évent' }, { id: 'refoulement', nom: 'Refoulement', titre: 'Les fumées sortent dans la pièce' }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. « En marche » montre la flamme, les fumées (voile gris) et l'eau. Essaie « Refoulement ». « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau froide'], ['#e5402a', 'Eau chaude'], ['#b4bac3', 'Fumées']],
    fiches: {
      cuve: { nom: 'Cuve', en: 'tank', court: 'Cuve', role: "Un réservoir d'acier à revêtement vitrifié. Le fond est bombé vers le haut, au-dessus du brûleur. Le carneau la traverse au centre.", val: '40 gal (environ 180 L) (' + NOTICE_CG + ')' },
      carneau: { nom: 'Carneau', en: 'flue tube', court: 'Carneau', role: "Le tube de fumée au centre de la cuve. Les gaz chauds du brûleur y montent. Ils chauffent l'eau tout autour à travers la paroi." },
      chicane: { nom: 'Chicane', en: 'flue baffle', court: 'Chicane', role: "Une lame tordue en spirale, suspendue dans le carneau. Elle ralentit les fumées et les fait frotter contre la paroi : plus de chaleur passe à l'eau. Sans chicane, les fumées sortent trop chaudes." },
      isolant: { nom: 'Isolant', en: 'insulation', court: 'Isolant', role: "De la mousse entre la cuve et la jaquette. Elle garde la chaleur de l'eau." },
      chambre: { nom: 'Chambre de combustion', en: 'combustion chamber', court: 'Chambre de combustion', role: "L'espace sous la cuve où brûle le gaz. L'air de la pièce y entre par le bas. On la garde propre : la poussière et les charpies bloquent l'air." },
      jaquette: { nom: 'Jaquette et trappe', en: 'jacket and access door', court: 'Jaquette', role: "L'enveloppe de tôle. La trappe du bas donne accès au brûleur et à la veilleuse. Elle reste fermée en marche." },
      bruleur: { nom: 'Brûleur', en: 'main burner', court: 'Brûleur', role: "Il mélange le gaz et l'air et brûle en couronne. La flamme doit être bleue et stable. Une flamme jaune ou molle : manque d'air ou brûleur sale.", val: 'Puissance selon la plaque, souvent 30 000 à 40 000 BTU/h (' + NOTICE_CG + ')' },
      veilleuse: { nom: 'Veilleuse, thermocouple et allumeur', en: 'pilot, thermocouple and igniter', court: 'Veilleuse', role: "La veilleuse est une petite flamme permanente qui allume le brûleur. Le thermocouple trempe dans cette flamme : chauffé, il produit un petit courant qui garde la valve ouverte. Si la veilleuse s'éteint, il refroidit et la valve coupe tout le gaz. L'allumeur fait une étincelle pour allumer la veilleuse." },
      valveGaz: { nom: 'Valve à gaz combinée', en: 'combination gas valve', court: 'Valve à gaz', role: "Elle regroupe le thermostat (sa sonde trempe dans l'eau), la sécurité du thermocouple et la commande du gaz. Le bouton rouge règle la température. Le petit bouton a trois positions : arrêt, veilleuse, marche.", val: 'Réglage de la température : ' + NOTICE_CG },
      conduiteGaz: { nom: 'Conduite et robinet de gaz', en: 'gas supply and shut-off', court: 'Robinet de gaz', role: "Le gaz arrive par une conduite d'acier noir. Un robinet d'arrêt à poignée jaune permet de couper le gaz à l'appareil. Poignée en travers du tuyau : fermé." },
      hotte: { nom: 'Coupe-tirage (hotte)', en: 'draft hood', court: 'Coupe-tirage', role: "Une hotte ouverte en bas, au-dessus du carneau. Elle laisse entrer de l'air de la pièce avec les fumées. Elle protège la flamme d'un tirage trop fort ou d'un vent qui descend." },
      event: { nom: 'Évent', en: 'vent connector', court: 'Évent', role: "Le tuyau qui mène les fumées à la cheminée. Il monte en pente vers la cheminée. Les fumées montent seules parce qu'elles sont plus chaudes que l'air : c'est le tirage naturel.", val: 'Diamètre, pente et longueur : selon la notice et le code (à valider)' },
      entree: { nom: "Entrée d'eau froide", en: 'cold water inlet', court: 'Eau froide', role: "L'eau froide entre par le dessus, à travers un robinet d'arrêt, puis descend dans le tube plongeur." },
      tubePlongeur: { nom: 'Tube plongeur', en: 'dip tube', court: 'Tube plongeur', role: "Il mène l'eau froide au fond de la cuve, près du brûleur." },
      sortie: { nom: "Sortie d'eau chaude", en: 'hot water outlet', court: 'Eau chaude', role: "L'eau la plus chaude sort par le haut. Un mitigeur peut limiter la température aux robinets." },
      anode: { nom: 'Anode', en: 'anode rod', court: 'Anode', role: "Une tige de magnésium qui se fait ronger à la place de la cuve. On la vérifie et on la remplace." },
      soupape: { nom: 'Soupape T et P', en: 'T&P relief valve', court: 'Soupape T et P', role: "Elle s'ouvre si la pression ou la température devient dangereuse. Le tuyau de décharge descend près du plancher. Ne jamais le boucher.", val: '150 lb/po² (1 035 kPa) et 99 °C (210 °F) (' + NOTICE_CG + ')' },
      vidange: { nom: 'Robinet de vidange', en: 'drain valve', court: 'Vidange', role: "En bas de la cuve. On vidange un peu d'eau pour sortir les dépôts : ils isolent le fond et le font chauffer." }
    },
    etapes: [
      { titre: 'À quoi sert le chauffe-eau au gaz', mode: 'satisfait', preset: 'chaud', tirage: 'normal', cadre: 'tout', hi: ['cuve', 'bruleur', 'carneau', 'hotte'],
        texte: "Il garde une réserve d'eau chaude, comme un chauffe-eau électrique. Ici, la chaleur vient d'un brûleur au gaz sous la cuve. Les fumées montent dans un tube au centre et sortent par la cheminée. Il chauffe vite, mais il lui faut de l'air et une évacuation sûre.",
        val: '40 gal (180 L) (' + NOTICE_CG + ')' },
      { titre: "La cuve et l'eau", mode: 'satisfait', preset: 'chaud', cadre: 'cuve', hi: ['cuve', 'isolant', 'tubePlongeur', 'anode', 'soupape'],
        texte: "La cuve d'acier vitrifié est entourée d'isolant. L'eau froide descend par le tube plongeur jusqu'au fond. L'anode protège la cuve de la rouille. La soupape T et P protège contre la surpression et la surchauffe.",
        val: '150 lb/po² (1 035 kPa) et 99 °C (210 °F) (' + NOTICE_CG + ')' },
      { titre: 'Le brûleur et la chambre de combustion', mode: 'appel', preset: 'froid', tirage: 'normal', cadre: 'bas', hi: ['bruleur', 'chambre', 'valveGaz'],
        texte: "Le thermostat appelle : la valve ouvre le gaz vers le brûleur. La veilleuse l'allume. La flamme bleue chauffe le fond de la cuve. L'air de la pièce entre par le bas de la chambre.",
        val: etatCG },
      { titre: 'La veilleuse et le thermocouple', mode: 'satisfait', preset: 'chaud', cadre: 'bas', hi: ['veilleuse', 'valveGaz'],
        texte: "La veilleuse brûle tout le temps, même quand le brûleur est éteint. Le thermocouple trempe dans sa flamme. Tant qu'il est chaud, la valve peut ouvrir le gaz. Si la veilleuse s'éteint, la valve coupe tout le gaz : c'est la sécurité. On suit la notice pour la rallumer.",
        val: 'Procédure de rallumage : sur l’étiquette de l’appareil (à valider)' },
      { titre: 'La valve à gaz combinée', mode: 'appel', preset: 'froid', cadre: 'valve', vue: [-1, .2, .5], hi: ['valveGaz', 'conduiteGaz'],
        texte: "Elle regroupe le thermostat, la sécurité et la commande du gaz. Sa sonde trempe dans l'eau. Le bouton rouge règle la température. Le petit bouton a trois positions : arrêt, veilleuse et marche. Le robinet à poignée jaune coupe le gaz à l'appareil.",
        val: etatCG },
      { titre: 'Le carneau et la chicane', mode: 'appel', preset: 'froid', tirage: 'normal', cadre: 'cuve', hi: ['carneau', 'chicane'],
        texte: "Les fumées chaudes montent dans le carneau, au centre de la cuve. La chicane en spirale les ralentit. Elles cèdent leur chaleur à l'eau tout le long du tube. L'eau se réchauffe d'abord au fond, puis la chaleur monte.",
        val: etatCG },
      { titre: 'Le coupe-tirage et le tirage naturel', mode: 'appel', preset: 'chaud', tirage: 'normal', cadre: 'haut', hi: ['hotte', 'event', 'carneau'],
        texte: "Les fumées sont plus chaudes que l'air : elles montent seules dans l'évent. C'est le tirage naturel. La hotte laisse aussi entrer de l'air de la pièce. Cet air dilue les fumées et protège la flamme d'un tirage trop fort.",
        val: 'Diamètre et pente de l\'évent : selon la notice et le code (à valider)' },
      { titre: 'Le refoulement', mode: 'appel', preset: 'chaud', tirage: 'refoulement', cadre: 'haut', hi: ['hotte', 'event'],
        texte: "Si la cheminée est bouchée, froide ou en manque d'air, les fumées ne montent plus. Elles sortent par la hotte, dans la pièce. Ces fumées peuvent contenir du monoxyde de carbone, un gaz mortel sans odeur. On installe un détecteur de CO et on vérifie le tirage à la hotte, brûleur allumé.",
        val: 'Méthode de vérification du tirage et emplacement du détecteur de CO (à valider)' }
    ]
  };

  // ===== APPAREIL : chauffe-eau instantané =====
  var NOTICE_IN = 'à valider sur la notice de l\'appareil';
  function etatIn(s) {
    return 'Débit : ' + s.debit.toLocaleString('fr-CA') + ' L/min ; brûleur : ' + (s.allume ? s.modulation + ' %' : 'éteint') + ' ; sortie : ' + s.sortie + ' °C' +
      (s.allume ? ' ; hausse possible à ce débit : ' + s.hausse + ' °C' : '') + ' (exemple : eau froide 10 °C, consigne 49 °C, 32 kW, à valider)';
  }
  CAT.instantane = {
    nom: 'Chauffe-eau instantané', sous: 'au gaz, à condensation', menu: "Il chauffe l'eau seulement quand elle coule, sans réservoir",
    vue: [.35, .2, 1], vueCoupe: [.12, .1, 1],
    modes: [], modeDefaut: 'marche', titreMarche: "Voir l'eau, la flamme et les fumées",
    curseur: { nom: "Débit d'eau chaude demandé", min: 0, max: 10, pas: .5, val: 6, format: function (v) { return v.toLocaleString('fr-CA') + ' L/min'; } },
    aide: "Touche un composant pour afficher sa fiche. « Coupe » enlève le couvercle. Bouge le curseur du débit : sous le seuil, rien ne s'allume ; au-dessus, la flamme grandit ou baisse. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau froide'], ['#e5402a', 'Eau chaude'], ['#b4bac3', 'Fumées'], ['#9fd3e0', 'Condensat']],
    fiches: {
      boitier: { nom: 'Boîtier', en: 'cabinet', court: 'Boîtier', role: "Un boîtier étanche fixé au mur. L'air de combustion y entre par l'évent : la flamme ne prend pas l'air de la pièce." },
      detecteur: { nom: 'Détecteur de débit', en: 'flow sensor', court: 'Détecteur de débit', role: "Une petite turbine dans l'entrée d'eau froide. Elle tourne quand l'eau coule et dit à la carte de commande combien de litres passent. Sous le seuil, l'appareil ne s'allume pas.", val: 'Seuil environ 1,9 L/min (0,5 gal/min) (' + NOTICE_IN + ')' },
      tuyauterie: { nom: "Tuyaux d'eau", en: 'water piping', court: "Tuyaux d'eau", role: "L'eau froide monte à droite jusqu'à l'échangeur secondaire, passe au primaire, puis redescend chaude à gauche." },
      echSec: { nom: 'Échangeur secondaire (condensation)', en: 'secondary heat exchanger', court: 'Échangeur secondaire', role: "Un serpentin d'acier inoxydable dans les fumées, après le primaire. L'eau froide y passe d'abord. Elle refroidit tant les fumées que leur vapeur d'eau condense : on récupère cette chaleur. Le condensat est acide : c'est pourquoi l'inox." },
      echPrim: { nom: 'Échangeur primaire', en: 'primary heat exchanger', court: 'Échangeur primaire', role: "Un tube de cuivre à ailettes, juste au-dessus de la flamme. C'est lui qui donne la plus grande partie de la chaleur. Le calcaire s'y dépose et réduit l'échange : d'où le détartrage." },
      bruleur: { nom: 'Brûleur modulant', en: 'modulating burner', court: 'Brûleur', role: "Le brûleur change de puissance selon le besoin : petite flamme à faible débit, grande flamme à fort débit. La carte calcule la puissance pour garder la bonne température.", val: 'Plage de modulation : ' + NOTICE_IN },
      ventilateur: { nom: 'Ventilateur', en: 'combustion blower', court: 'Ventilateur', role: "Il pousse le mélange d'air et de gaz dans le brûleur et chasse les fumées dans l'évent. Sa vitesse suit la puissance du brûleur." },
      valveGaz: { nom: 'Valve à gaz', en: 'gas valve', court: 'Valve à gaz', role: "Elle dose le gaz selon la commande de la carte. Le gaz se mélange à l'air avant le ventilateur." },
      event: { nom: 'Évent concentrique PVC', en: 'concentric PVC vent', court: 'Évent concentrique', role: "Deux tuyaux l'un dans l'autre. Au centre, les fumées sortent, poussées par le ventilateur. Autour, l'air frais entre. Les fumées sont tièdes grâce à la condensation : le PVC suffit.", val: 'Matériau, diamètre et longueur maximale : ' + NOTICE_IN },
      condensat: { nom: 'Bac et drain de condensat', en: 'condensate trap and drain', court: 'Drain de condensat', role: "L'eau qui condense tombe dans un bac, passe par un siphon (qui bloque les fumées), puis sort par un tube vers le neutraliseur." },
      neutraliseur: { nom: 'Neutraliseur', en: 'condensate neutralizer', court: 'Neutraliseur', role: "Un tube rempli de pierres de calcaire. Le condensat acide les traverse et devient moins acide avant d'aller au drain. On remplace les pierres quand elles sont usées.", val: 'Exigence de neutralisation : selon le code et la municipalité (à valider)' },
      robinets: { nom: "Robinets d'entretien", en: 'isolation and purge valves', court: "Robinets d'entretien", role: "Un robinet d'isolement sur l'eau froide et un sur l'eau chaude, chacun avec un orifice de purge à bouchon. On ferme l'isolement et on branche une petite pompe sur les purges pour faire circuler la solution de détartrage. Le robinet à poignée jaune coupe le gaz." },
      commande: { nom: 'Carte de commande', en: 'control board', court: 'Carte de commande', role: "Le cerveau de l'appareil. Elle lit le débit et les températures, commande le ventilateur, le gaz et l'allumage, et affiche les codes d'erreur." }
    },
    etapes: [
      { titre: 'À quoi sert le chauffe-eau instantané', mode: 'marche', curseur: 6, cadre: 'tout', hi: ['boitier', 'echPrim', 'event', 'neutraliseur'],
        texte: "Il chauffe l'eau seulement quand on ouvre un robinet d'eau chaude. Il n'a pas de réservoir : on ne manque jamais d'eau chaude, mais le débit est limité. Il est fixé au mur et prend peu de place. Les fumées sortent par un évent de PVC.",
        val: etatIn },
      { titre: 'Le détecteur de débit et le seuil', mode: 'marche', curseur: 1, cadre: 'bas', hi: ['detecteur', 'commande'],
        texte: "La turbine du détecteur tourne quand l'eau coule. Sous un certain débit, l'appareil reste éteint : l'eau sort froide. Bouge le curseur au-dessus du seuil : le ventilateur part, puis la flamme. Un robinet à peine ouvert peut donc donner de l'eau froide.",
        val: etatIn },
      { titre: 'Le brûleur modulant et le ventilateur', mode: 'marche', curseur: 3, cadre: 'bas', hi: ['bruleur', 'ventilateur', 'valveGaz'],
        texte: "Le ventilateur pousse l'air et le gaz dans le brûleur. La carte règle la puissance selon le débit : petite flamme à 3 L/min, grande flamme à 10 L/min. Plus le débit monte, moins l'eau peut se réchauffer. Essaie le curseur et lis la hausse possible.",
        val: etatIn },
      { titre: 'Les échangeurs primaire et secondaire', mode: 'marche', curseur: 6, cadre: 'echangeurs', hi: ['echPrim', 'echSec', 'tuyauterie'],
        texte: "L'eau froide passe d'abord dans l'échangeur secondaire, en haut, dans les fumées déjà refroidies. Puis elle passe dans le primaire, juste au-dessus de la flamme. Les fumées perdent tant de chaleur que leur vapeur condense. C'est ce qui donne le haut rendement.",
        val: 'Rendement d\'un appareil à condensation : ' + NOTICE_IN },
      { titre: "L'évent concentrique", mode: 'marche', curseur: 6, cadre: 'event', hi: ['event', 'ventilateur', 'boitier'],
        texte: "Les fumées sortent au centre de l'évent, poussées par le ventilateur. L'air frais entre par le tuyau extérieur et remplit le boîtier. La flamme ne prend pas l'air de la pièce. On respecte les longueurs et les dégagements de la notice.",
        val: 'Longueurs et dégagements de la terminaison : ' + NOTICE_IN },
      { titre: 'Le condensat et le neutraliseur', mode: 'marche', curseur: 8, cadre: 'condensat', hi: ['condensat', 'neutraliseur'],
        texte: "Le condensat coule dans un bac, passe par le siphon et sort par un tube. Il est acide. Le neutraliseur, rempli de calcaire, le rend moins acide avant le drain. Un drain bouché arrête l'appareil.",
        val: 'Neutralisation exigée : selon le code et la municipalité (à valider)' },
      { titre: 'Le détartrage annuel', mode: 'marche', curseur: 0, cadre: 'bas', hi: ['robinets', 'echPrim'],
        texte: "Le calcaire se dépose dans l'échangeur et réduit le débit et la chaleur. Une fois par an, on coupe le gaz et le courant. On ferme les robinets d'isolement et on branche une pompe sur les deux purges. On fait circuler la solution de détartrage, puis on rince à l'eau claire.",
        val: 'Fréquence, produit et durée du détartrage : ' + NOTICE_IN }
    ]
  };

  // ===== APPAREIL : adoucisseur d'eau =====
  var NOTICE_AD = 'à valider sur la notice de l\'adoucisseur';
  var NOMS_AD = { service: 'service', contre: 'contre-lavage', saumure: 'saumurage et rinçage lent', rincage: 'rinçage rapide', remplissage: 'remplissage du bac' };
  function etatAd(s) { return 'Cycle : ' + NOMS_AD[s.cycle] + ' ; résine épuisée : ' + s.epuise + ' % ; animation sans échelle (à valider)'; }
  CAT.adoucisseur = {
    nom: "Adoucisseur d'eau", sous: 'à échange d\'ions', menu: "La résine capte le calcaire ; le sel la régénère",
    vue: [.3, .22, 1], vueCoupe: [.1, .12, 1],
    modes: [{ id: 'service', nom: 'Service', titre: "L'eau de la maison traverse la résine" }, { id: 'contre', nom: 'Contre-lavage', titre: "L'eau monte dans la résine et part au drain" },
      { id: 'saumure', nom: 'Saumurage et rinçage lent', titre: 'La saumure traverse la résine et la régénère' }, { id: 'rincage', nom: 'Rinçage rapide', titre: 'On rince le sel qui reste' },
      { id: 'remplissage', nom: 'Remplissage du bac', titre: "On remet de l'eau dans le bac à sel" }],
    modeDefaut: 'service', titreMarche: "Voir le trajet de l'eau et les ions",
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Choisis un cycle : le trajet de l'eau change. Points blancs : calcium et magnésium ; points jaunes : sodium. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau'], ['#e9d36a', 'Saumure'], ['#ffffff', 'Calcium, magnésium'], ['#f2dc5a', 'Sodium']],
    fiches: {
      bonbonne: { nom: 'Bonbonne de résine', en: 'resin tank (mineral tank)', court: 'Bonbonne', role: "Un réservoir de fibre de verre sous pression. Il contient la résine. L'eau entre par le haut et ressort par le tube central." },
      resine: { nom: 'Résine échangeuse d\'ions', en: 'ion exchange resin', court: 'Résine', role: "Des millions de petites billes de plastique chargées de sodium. Elles captent le calcium et le magnésium de l'eau et relâchent du sodium à la place. Quand elles sont pleines de calcium, il faut les régénérer avec la saumure.", val: 'Volume et capacité de la résine : ' + NOTICE_AD },
      distributeur: { nom: 'Tube distributeur', en: 'distributor tube', court: 'Tube distributeur', role: "Un tube au centre de la bonbonne. En bas, une crépine laisse passer l'eau mais retient les billes. En service, l'eau adoucie remonte par ce tube." },
      tete: { nom: 'Tête de commande', en: 'control valve', court: 'Tête de commande', role: "La vanne multivoies et sa minuterie. Un piston change le trajet de l'eau selon le cycle. L'injecteur aspire la saumure pendant le saumurage. On y règle la dureté, l'heure et la fréquence de régénération." },
      derivation: { nom: 'Dérivation (by-pass)', en: 'bypass valve', court: 'Dérivation', role: "Une vanne derrière la tête. En position dérivation, l'eau va directement à la maison sans passer par l'adoucisseur. On l'utilise pour une réparation ou pour arroser sans gaspiller de sel." },
      bac: { nom: 'Bac à saumure', en: 'brine tank', court: 'Bac à saumure', role: "Un bac qui contient le sel et un peu d'eau. Le sel se dissout et donne la saumure. On garde le sel au-dessus du niveau d'eau.", val: 'Type de sel et niveau : ' + NOTICE_AD },
      puitsSaumure: { nom: 'Puits de saumure et flotteur', en: 'brine well and safety float', court: 'Puits de saumure', role: "Un tube dans le bac. La conduite de saumure y descend jusqu'à une petite vanne. Le flotteur de sécurité ferme si l'eau monte trop : le bac ne déborde pas." },
      drain: { nom: 'Drain et garde d\'air', en: 'drain line and air gap', court: 'Drain', role: "L'eau de régénération va à l'égout par un tube. Le bout du tube reste au-dessus du renvoi, avec un espace d'air. Cette garde d'air empêche l'eau d'égout de remonter dans l'adoucisseur.", val: 'Hauteur de la garde d\'air : selon le code (à valider)' },
      plancher: { nom: 'Plancher', en: 'floor', court: 'Plancher', role: "La dalle du sous-sol, avec le renvoi." }
    },
    etapes: [
      { titre: "À quoi sert l'adoucisseur", mode: 'service', front: .2, bac: 300, cadre: 'tout', hi: ['bonbonne', 'tete', 'bac'],
        texte: "Il enlève la dureté de l'eau : le calcium et le magnésium. L'eau dure laisse du calcaire dans les tuyaux, les chauffe-eau et les robinets. On mesure la dureté en grains par gallon ou en mg/L. L'adoucisseur se régénère tout seul avec du sel.",
        val: '1 grain/gal = environ 17,1 mg/L (en CaCO₃) ; eau dure au-delà d\'environ 7 grains/gal (120 mg/L) (à valider)' },
      { titre: 'Les pièces', mode: 'service', cadre: 'tout', hi: ['bonbonne', 'resine', 'distributeur', 'tete', 'derivation', 'bac', 'puitsSaumure', 'drain'],
        texte: "La bonbonne contient la résine et le tube distributeur. La tête de commande dirige l'eau. Le bac contient le sel, l'eau et le puits de saumure. Le drain mène l'eau de lavage au renvoi, avec une garde d'air.",
        val: 'Modèle générique (' + NOTICE_AD + ')' },
      { titre: "Le service : l'échange d'ions", mode: 'service', front: .2, cadre: 'bonbonne', hi: ['resine', 'distributeur'],
        texte: "L'eau entre par le haut et descend dans la résine. Les billes captent le calcium et le magnésium (points blancs). En échange, elles relâchent du sodium (points jaunes). L'eau adoucie remonte par le tube central vers la maison. La résine se remplit de calcium du haut vers le bas.",
        val: etatAd },
      { titre: 'Le contre-lavage', mode: 'contre', cadre: 'bonbonne', hi: ['resine', 'distributeur', 'drain'],
        texte: "L'eau descend par le tube central et remonte à travers la résine. Le lit gonfle et se décompacte. Les saletés partent au drain par le haut. Pendant la régénération, la maison reçoit de l'eau dure par la dérivation interne.",
        val: etatAd },
      { titre: 'Le saumurage et le rinçage lent', mode: 'saumure', front: .85, bac: 300, cadre: 'tout', hi: ['tete', 'puitsSaumure', 'resine'],
        texte: "L'injecteur aspire la saumure du bac. Elle descend lentement dans la résine. Le sodium en grande quantité chasse le calcium et le magnésium des billes. Ceux-ci partent au drain. Le niveau baisse dans le bac.",
        val: etatAd },
      { titre: 'Le rinçage rapide et le remplissage', mode: 'rincage', cadre: 'tout', hi: ['resine', 'drain', 'bac'],
        texte: "Le rinçage rapide enlève le sel qui reste et retasse le lit. Puis la tête remet de l'eau dans le bac. Cette eau dissout du sel pour la prochaine régénération. Essaie « Remplissage du bac ».",
        val: etatAd },
      { titre: 'Entretien et réglages', mode: 'service', cadre: 'tout', hi: ['bac', 'derivation', 'drain', 'tete'],
        texte: "On ajoute du sel avant que le bac soit vide. On règle la dureté de l'eau mesurée dans la tête de commande. La dérivation sert pendant une réparation. On vérifie que le drain a toujours sa garde d'air.",
        val: 'Dureté à programmer, quantité de sel par régénération : ' + NOTICE_AD }
    ]
  };

  // ===== APPAREIL : pompe submersible =====
  var NOTICE_SU = 'à valider sur la notice de la pompe';
  function etatSu(s) {
    return 'Pression : ' + Math.round(s.p) + ' lb/po² (' + Math.round(s.p * 6.895 / 5) * 5 + ' kPa) ; pompe : ' + (s.avide ? 'tourne à vide (pas d\'eau)' : s.tourne ? 'en marche' : 'arrêtée') +
      ' ; démarre à 30, arrête à 50 lb/po² (exemple, à valider)';
  }
  CAT.submersible = {
    nom: 'Pompe submersible', sous: 'puits profond', menu: "Au fond du puits, elle pousse l'eau jusqu'à la maison",
    vue: [.3, .15, 1], vueCoupe: [.1, .08, 1],
    modes: [{ id: 'ouvert', nom: 'Robinet de la maison : ouvert', titre: "On prend de l'eau dans la maison" }, { id: 'ferme', nom: 'Fermé', titre: "Personne ne prend d'eau" }],
    modeDefaut: 'ferme', titreMarche: "Voir l'eau et la pompe en marche",
    options: [{ id: 'nappe', etats: [{ id: 'normal', nom: 'Nappe : normale', titre: "Il y a assez d'eau dans le puits" }, { id: 'bas', nom: 'Basse', titre: "Le niveau d'eau descend jusqu'à la crépine" }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Ouvre le robinet de la maison et regarde le manomètre. Essaie « Nappe : basse ». La profondeur du puits est comprimée sur le dessin. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau du puits']],
    fiches: {
      sol: { nom: 'Sol, till et roc', en: 'soil, till and bedrock', court: 'Sol et roc', role: "En haut, la terre ; puis des dépôts de sable et de gravier ; puis le roc. L'eau du puits vient des fissures du roc. Le dessin est comprimé : un vrai puits a souvent des dizaines de mètres.", val: 'Profondeur réelle : souvent 30 à 90 m (à valider)' },
      mur: { nom: 'Mur de fondation et sous-sol', en: 'foundation wall', court: 'Fondation', role: "La conduite entre dans la maison sous la ligne de gel, par un trou scellé." },
      tubage: { nom: 'Tubage et couvercle', en: 'well casing and cap', court: 'Tubage', role: "Un tuyau d'acier enfoncé jusqu'au roc. Il empêche le sol et l'eau de surface d'entrer dans le puits. Il dépasse du sol et porte un couvercle étanche à l'insecte, avec un évent.", val: 'Hauteur du tubage au-dessus du sol : selon le règlement (à valider)' },
      pitless: { nom: 'Adaptateur sans fosse', en: 'pitless adapter', court: 'Adaptateur sans fosse', role: "Il fait passer l'eau à travers la paroi du tubage, sous la ligne de gel. La moitié intérieure glisse dans un rail : on remonte la pompe par le haut du puits sans creuser." },
      pompe: { nom: 'Pompe multicellulaire', en: 'multistage submersible pump', court: 'Pompe', role: "Le moteur est en bas, étanche, refroidi par l'eau qui passe autour. L'eau entre par la crépine, au-dessus du moteur. Elle traverse plusieurs étages : chaque roue ajoute de la pression, chaque diffuseur ramène l'eau vers la roue suivante. Plus il y a d'étages, plus la pompe pousse haut.", val: 'Nombre d\'étages, débit et hauteur : ' + NOTICE_SU },
      clapet: { nom: 'Clapet de retenue', en: 'check valve', court: 'Clapet', role: "Au-dessus de la pompe. Il garde le tuyau de chute plein quand la pompe arrête. On en ajoute parfois d'autres plus haut dans un puits très profond." },
      chute: { nom: 'Tuyau de chute', en: 'drop pipe', court: 'Tuyau de chute', role: "Le tuyau qui monte de la pompe jusqu'à l'adaptateur sans fosse. La pompe y est suspendue. Le câble électrique y est attaché avec des colliers." },
      cable: { nom: 'Câble de la pompe', en: 'submersible pump cable', court: 'Câble', role: "Un câble étanche qui alimente le moteur. Il monte avec le tuyau, sort par le couvercle et va à la boîte de commande. Il s'allume quand la pompe tourne." },
      conduite: { nom: 'Conduite vers la maison', en: 'service line', court: 'Conduite', role: "Elle part de l'adaptateur sans fosse, sous la ligne de gel, et entre dans la maison. Elle se raccorde au té du réservoir." },
      reservoir: { nom: 'Réservoir à vessie', en: 'pressure tank', court: 'Réservoir', role: "Une réserve d'eau sous pression. L'air en haut pousse sur la vessie : on a de l'eau sans que la pompe démarre à chaque fois. Cela allonge la vie de la pompe.", val: "Air du réservoir vide : 2 lb/po² (15 kPa) sous la pression de démarrage (à valider)" },
      vessie: { nom: 'Vessie', en: 'bladder', court: 'Vessie', role: "Une poche de caoutchouc qui sépare l'eau de l'air. Elle se gonfle quand la pompe marche et se vide quand on ouvre un robinet." },
      pressostat: { nom: 'Pressostat', en: 'pressure switch', court: 'Pressostat', role: "Un interrupteur commandé par la pression. Pression basse : il démarre la pompe. Pression haute : il l'arrête.", val: 'Démarre à 30 lb/po² (205 kPa), arrête à 50 lb/po² (345 kPa) (exemple, à valider)' },
      manometre: { nom: 'Manomètre', en: 'pressure gauge', court: 'Manomètre', role: "Il montre la pression du réseau. On y lit le cycle de la pompe." },
      boiteCommande: { nom: 'Boîte de commande', en: 'control box', court: 'Boîte de commande', role: "Pour plusieurs pompes à trois fils, elle contient le condensateur et le relais de démarrage. Certaines boîtes ont une protection contre le manque d'eau : elles arrêtent la pompe si elle tourne à vide.", val: 'Type de pompe (2 ou 3 fils) et protection : ' + NOTICE_SU },
      robinet: { nom: 'Robinet de la maison', en: 'house tap', court: 'Robinet', role: "Il représente tous les appareils de la maison. Ouvre-le avec le bouton en haut : la pression descend, puis la pompe démarre." }
    },
    etapes: [
      { titre: 'À quoi sert la pompe submersible', mode: 'ferme', nappe: 'normal', p: 44, cadre: 'tout', hi: ['pompe', 'tubage', 'reservoir', 'robinet'],
        texte: "Elle alimente la maison à partir d'un puits profond. Elle travaille sous l'eau, au fond du puits. Elle POUSSE l'eau vers le haut, alors que la pompe à jet de surface l'aspire. C'est pourquoi elle peut aller chercher l'eau très bas.",
        val: 'Dessin à profondeur comprimée ; profondeur réelle souvent 30 à 90 m (à valider)' },
      { titre: 'Le puits tubé et les niveaux', mode: 'ferme', nappe: 'normal', cadre: 'puits', hi: ['tubage', 'sol'],
        texte: "Le tubage d'acier descend jusqu'au roc. Sous le tubage, le trou est foré dans le roc. Le niveau statique est la hauteur de l'eau au repos. Quand la pompe marche, l'eau baisse jusqu'au niveau de pompage. La pompe doit rester sous ce niveau.",
        val: 'Niveaux statique et de pompage : selon le rapport de forage (à valider)' },
      { titre: 'La pompe multicellulaire', mode: 'ouvert', nappe: 'normal', p: 28, cadre: 'pompe', hi: ['pompe'],
        texte: "Le moteur est en bas. L'eau entre par la crépine, juste au-dessus. Elle monte d'étage en étage : chaque roue l'accélère, chaque diffuseur la ramène vers la roue suivante. À chaque étage, la pression augmente.",
        val: etatSu },
      { titre: 'Le clapet, le tuyau de chute et le câble', mode: 'ferme', nappe: 'normal', cadre: 'fond', hi: ['clapet', 'chute', 'cable'],
        texte: "Le clapet de retenue garde le tuyau plein à l'arrêt. Le tuyau de chute monte jusqu'à l'adaptateur sans fosse et porte la pompe. Le câble y est attaché avec des colliers. Le câble s'allume quand la pompe tourne.",
        val: 'Type de tuyau et de câble : ' + NOTICE_SU },
      { titre: "L'adaptateur sans fosse", mode: 'ouvert', nappe: 'normal', p: 28, cadre: 'pitless', hi: ['pitless', 'conduite', 'mur'],
        texte: "L'eau sort du tubage sous la ligne de gel, par l'adaptateur sans fosse. La conduite enterrée va à la maison et ne gèle pas. Pour sortir la pompe, on la remonte par le haut du puits : la moitié intérieure de l'adaptateur glisse dans son rail.",
        val: 'Profondeur de la ligne de gel : selon la région (à valider)' },
      { titre: 'Le réservoir et le pressostat', mode: 'ouvert', nappe: 'normal', p: 44, cadre: 'maison', hi: ['reservoir', 'vessie', 'pressostat', 'manometre', 'robinet'],
        texte: "Le robinet est ouvert : la vessie pousse l'eau vers la maison et la pression baisse. À 30 lb/po², le pressostat démarre la pompe. Robinet fermé, la pompe remplit la vessie jusqu'à 50 lb/po², puis elle arrête. C'est le même cycle que la pompe à jet.",
        val: etatSu },
      { titre: 'La boîte de commande', mode: 'ouvert', nappe: 'normal', p: 32, cadre: 'maison', hi: ['boiteCommande', 'pressostat', 'cable'],
        texte: "Le pressostat envoie le courant à la boîte de commande. Pour une pompe à trois fils, la boîte contient le condensateur et le relais de démarrage. Avant tout travail : couper au disjoncteur. On mesure le câble et le moteur à partir de la boîte.",
        val: 'Pompe à 2 ou 3 fils, calibre et longueur du câble : ' + NOTICE_SU },
      { titre: 'Le niveau bas : la pompe à vide', mode: 'ouvert', nappe: 'bas', p: 30, cadre: 'fond', hi: ['pompe', 'clapet'],
        texte: "Le niveau de l'eau est descendu près de la crépine. La pompe démarre et fait baisser l'eau encore plus. Quand l'eau passe sous la crépine, la pompe tourne à vide : pas de débit, et le moteur chauffe. Une protection contre le manque d'eau peut l'arrêter. On consulte un puisatier.",
        val: 'Protection contre le manque d\'eau : selon la boîte de commande (à valider)' }
    ]
  };

  C3.catalogue = CAT;
  C3.ORDRE = ['chauffe-eau', 'toilette', 'puisard', 'chauffe-eau-gaz', 'instantane', 'adoucisseur', 'submersible'];
})(Ventilation3D);
