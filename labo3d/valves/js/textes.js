/* =====================================================================
   Ventilation3D.catalogue — Valves et vannes 3D : pour chaque valve,
   son nom (terme de chantier), son sous-titre (terme officiel), ses
   commandes, les fiches (une par composant) et les étapes guidées.
   Mots simples, phrases courtes, tutoiement. Toute valeur porte
   « à valider » (voir SOURCES.md) : aucune n'est une exigence d'un code.
   Étape : { titre, texte, curseur (ouverture imposée, facultatif), plus
   (valeur propre à l'étape), hi (composants nommés), cadre }.
   Un bloc par valve : // ===== VALVE : nom =====   (ajout : voir SOURCES.md)
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var BLEU = '#2f7dff', BLEU_P = '#7cc4ff';
  var CAT = {};

  /* ============================== COMMUN À TOUTES LES VALVES ============================== */
  var CLES = [[BLEU, 'Eau sous pression'], [BLEU_P, 'Eau arrêtée après le robinet fermé']];
  var AIDE = "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Glisse le curseur « Ouverture » pour ouvrir ou fermer. « Suivant » lance les étapes.";
  /* indicateur commun : ouverture, débit, perte de pression (qualitatif) */
  function etatValve(s) {
    return (s.ouv < .012 ? 'Fermé' : s.ouv > .988 ? 'Ouvert en grand' : 'Ouvert à ' + Math.round(s.ouv * 100) + ' %') +
      ' ; Débit : ' + s.debit + ' % ; Perte de pression : ' + s.perte + ' ; à valider : indicateur qualitatif';
  }
  function fTuyau(matiere, sens) {
    return { nom: 'Tuyau ' + matiere, en: 'pipe', court: 'Tuyau',
      role: sens === 'E' ? "Le tuyau qui amène l'eau. L'eau arrive par la gauche." : "Le tuyau qui repart vers les appareils. L'eau sort par la droite.", val: matiere.charAt(0).toUpperCase() + matiere.slice(1) + ' (à valider)' };
  }
  var F_GARNITURE = { nom: 'Garniture', en: 'packing', court: 'Garniture',
    role: "Un anneau souple autour de la tige. Il empêche l'eau de sortir le long de la tige. Il s'écrase quand on serre l'écrou de presse-étoupe." };
  var F_ECROU = { nom: 'Écrou de presse-étoupe', en: 'packing nut', court: 'Écrou de presse-étoupe',
    role: "Il écrase la garniture autour de la tige. Si une goutte sort à la tige, on le resserre un peu. Trop serré, le robinet devient dur à tourner." };
  /* valve à curseur « Ouverture » : complète la définition (commandes, indicateur, mode unique) */
  function valve(d) {
    d.modes = d.modes || []; d.modeDefaut = d.modeDefaut || 'eau';
    d.groupe = d.groupe || 'Dans le bâtiment';
    if (d.groupe !== 'Dans le bâtiment' && d.coupeDefaut === undefined) d.coupeDefaut = d.vueCoupe[0] < .1;   // scènes de terrain : ouvertes en coupe
    if (!d.modes.length) d.curseur = { nom: 'Ouverture', min: 0, max: 100, pas: d.pas || 5, val: 100, unite: ' %' };
    d.vue = d.vue || [.45, .3, 1]; d.vueCoupe = d.vueCoupe || [.06, .2, 1];
    d.aide = d.aide || AIDE; d.cles = d.cles || CLES; d.titreMarche = "Voir l'eau passer dans le robinet"; d.mots = d.mots || '';
    d.fiches.tuyauE = d.fiches.tuyauE || fTuyau(d.tuyau || 'de cuivre 3/4 po', 'E'); d.fiches.tuyauS = d.fiches.tuyauS || fTuyau(d.tuyau || 'de cuivre 3/4 po', 'S');
    d.etapes.forEach(function (e) {
      if (!d.modes.length) e.mode = 'eau';
      var plus = e.plus, etat = d.etat || etatValve;
      e.val = function (s) { return (plus ? plus.replace(/\s*\(?à valider[^;]*$/, '') + ' ; ' : '') + etat(s); };
    });
    return d;
  }

  // ===== VALVE : bille =====
  CAT.bille = valve({
    nom: 'Robinet à bille', sous: 'à tournant sphérique, quart de tour', mots: 'valve à bille, vanne à bille, ball valve, 3/4 po', menu: "Arrêt rapide : un quart de tour",
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps',
        role: "La pièce principale, en laiton. Elle contient la bille et un des deux sièges. Le bout se soude sur le tuyau de cuivre. On chauffe sans exagérer pour ne pas brûler les sièges. Sur le chantier, on dit aussi « valve à bille ».", val: 'Laiton sans plomb ; 3/4 po à souder ; à valider' },
      embout: { nom: 'Embout vissé', en: 'end cap', court: 'Embout vissé',
        role: "La deuxième pièce du corps. Elle se visse dans le corps et serre la bille entre les deux sièges. C'est pour ça qu'on dit un corps en deux pièces." },
      bille: { nom: 'Bille percée', en: 'ball', court: 'Bille',
        role: "Une bille de laiton chromé, percée d'un trou. Trou aligné avec le tuyau : l'eau passe. Trou en travers : l'eau est arrêtée. Ici le trou est aussi gros que le tuyau : c'est le passage intégral.", val: 'Passage intégral ; à valider' },
      siegeE: { nom: 'Sièges de PTFE', en: 'PTFE seats', court: 'Siège',
        role: "Deux anneaux blancs de PTFE. Ils serrent la bille de chaque côté et font l'étanchéité. Ils s'usent si on laisse le robinet à moitié ouvert." },
      tige: { nom: 'Tige', en: 'stem', court: 'Tige',
        role: "Elle relie la manette à la bille. Son bout plat entre dans une fente de la bille. Un collet l'empêche de sortir du corps sous la pression." },
      garniture: F_GARNITURE, ecrou: F_ECROU,
      manette: { nom: 'Manette quart de tour', en: 'lever handle', court: 'Manette',
        role: "Un fer plat gainé de vinyle. Parallèle au tuyau : c'est ouvert. En travers du tuyau : c'est fermé. On voit l'état du robinet d'un coup d'œil." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'manette'],
        texte: "Le robinet à bille sert à ouvrir ou à fermer l'eau. C'est un robinet d'arrêt. Un quart de tour suffit. Ouvert en grand, il laisse passer l'eau presque sans perte de pression." },
      { titre: 'Les pièces', cadre: 'valve', curseur: 100, hi: ['bille', 'siegeE', 'tige', 'ecrou', 'embout'],
        texte: "Le corps de laiton est en deux pièces vissées. Au centre, une bille chromée percée d'un trou. Deux sièges blancs de PTFE serrent la bille. La tige passe dans une garniture, serrée par l'écrou de presse-étoupe." },
      { titre: 'Fermé', cadre: 'coeur', curseur: 0, hi: ['bille', 'siegeE'],
        texte: "La manette est en travers du tuyau. Le trou de la bille est en travers lui aussi. La bille bouche le passage. Les sièges de PTFE font l'étanchéité." },
      { titre: 'Ouvert', cadre: 'coeur', curseur: 100, hi: ['bille'],
        texte: "La manette est parallèle au tuyau. Le trou de la bille est aligné avec le tuyau. Le trou est aussi gros que le tuyau. L'eau passe tout droit." },
      { titre: "Ce qu'il faut savoir", cadre: 'valve', curseur: 50, hi: ['siegeS', 'manette'],
        texte: "Il n'est pas fait pour régler le débit. À moitié ouvert, l'eau frappe le bord des sièges et les use. On l'ouvre en grand ou on le ferme. On le ferme lentement pour éviter un coup de bélier. Il se pose dans les deux sens." },
      { titre: 'Où on le trouve', cadre: 'tout', curseur: 100, hi: ['corps'],
        texte: "À l'entrée d'eau du bâtiment. Avant le chauffe-eau. Sur les branchements des étages et des appareils. Partout où on veut couper l'eau vite pour un entretien." }
    ]
  });

  // ===== VALVE : vanne =====
  CAT.vanne = valve({
    nom: 'Robinet-vanne', sous: 'vanne à passage direct, « gate »', mots: 'vanne, valve gate, gate valve, robinet-vanne, 3/4 po', menu: 'Le coin monte : passage droit et libre',
    fiches: {
      corps: { nom: 'Corps de bronze', en: 'body', court: 'Corps',
        role: "Une pièce de bronze coulé. Le passage est droit, du même diamètre que le tuyau. Le dessus reçoit le chapeau. Les bouts se soudent sur le cuivre. Sur le chantier, on dit aussi « vanne » ou « valve gate ».", val: 'Bronze ; 3/4 po à souder ; à valider' },
      sieges: { nom: 'Sièges', en: 'seats', court: 'Sièges',
        role: "Deux portées de métal, une de chaque côté du coin. Elles sont un peu inclinées, comme le coin. Le coin vient se serrer entre les deux." },
      coin: { nom: 'Coin (opercule)', en: 'wedge (gate)', court: 'Coin',
        role: "Un disque de métal plus mince en bas qu'en haut. Il descend entre les deux sièges pour fermer. Il monte dans le chapeau pour ouvrir. Il est vissé sur le filet de la tige." },
      chapeau: { nom: 'Chapeau vissé', en: 'screwed bonnet', court: 'Chapeau',
        role: "Le couvercle du corps. Le coin s'y range quand le robinet est ouvert. On le dévisse pour sortir le coin. Il porte la garniture de la tige." },
      garniture: F_GARNITURE, ecrou: F_ECROU,
      tige: { nom: 'Tige filetée non montante', en: 'non-rising stem', court: 'Tige',
        role: "Elle tourne sur place avec le volant. Son filet fait monter et descendre le coin. Elle ne monte pas : on ne voit pas de l'extérieur si le robinet est ouvert. Sur d'autres modèles, la tige monte et le montre.", val: 'Modèle dessiné : tige non montante' },
      volant: { nom: 'Volant', en: 'handwheel', court: 'Volant',
        role: "Un volant de fonte peint. Vers la gauche, on ouvre. Vers la droite, on ferme. Il faut plusieurs tours.", val: 'Environ 5 tours dans le dessin ; à valider' }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'volant'],
        texte: "Le robinet-vanne sert à ouvrir ou à fermer l'eau. C'est un robinet d'arrêt. Il faut plusieurs tours de volant. Ouvert en grand, le passage est droit et libre. Il n'y a presque aucune perte de pression." },
      { titre: 'Les pièces', cadre: 'valve', curseur: 100, hi: ['coin', 'sieges', 'tige', 'chapeau', 'ecrou'],
        texte: "Le corps est en bronze. Un coin, aussi appelé opercule, glisse entre deux sièges. La tige filetée le fait monter et descendre. Le chapeau est vissé sur le corps. Le presse-étoupe empêche l'eau de sortir le long de la tige." },
      { titre: 'Fermé', cadre: 'coeur', curseur: 0, hi: ['coin', 'sieges'],
        texte: "Le coin est descendu entre les deux sièges. Il est plus mince en bas qu'en haut : il se serre en descendant. Il bouche tout le passage. On ferme sans forcer : trop serrer coince le coin et marque les sièges." },
      { titre: 'Ouvert', cadre: 'valve', curseur: 100, hi: ['coin', 'tige'],
        texte: "On tourne le volant vers la gauche, plusieurs tours. Le coin monte et se range dans le chapeau. Le passage est complètement libre. Ici la tige ne monte pas : le volant reste à la même hauteur." },
      { titre: "Ce qu'il faut savoir", cadre: 'coeur', curseur: 50, hi: ['coin'],
        texte: "On ne s'en sert pas à moitié ouvert. Le coin vibre dans le courant d'eau. Le coin et les sièges s'usent, puis le robinet ne ferme plus bien. On l'ouvre en grand ou on le ferme. Un robinet-vanne qui n'a pas bougé depuis longtemps peut rester coincé." },
      { titre: 'Où on le trouve', cadre: 'tout', curseur: 100, hi: ['corps'],
        texte: "Sur les anciennes entrées d'eau. Sur les réseaux de chauffage et les gros tuyaux. Là où on veut un passage droit et qu'on manœuvre rarement. Aujourd'hui, le robinet à bille le remplace souvent." }
    ]
  });

  // ===== VALVE : soupape =====
  CAT.soupape = valve({
    nom: 'Robinet à soupape', sous: '« globe »', mots: 'valve globe, globe valve, robinet à soupape, 3/4 po', menu: 'Fait pour régler le débit',
    fiches: {
      corps: { nom: 'Corps et cloison en S', en: 'body', court: 'Corps',
        role: "Une pièce de bronze coulé. À l'intérieur, une cloison en forme de S sépare l'entrée et la sortie. L'eau doit monter par le trou de la cloison. Une flèche coulée dans le corps montre le sens de l'eau. Sur le chantier, on dit aussi « valve globe ».", val: 'Bronze ; 3/4 po à souder ; à valider' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège',
        role: "Le bord rond du trou de la cloison. Il est à l'horizontale. La rondelle du clapet vient s'y écraser. S'il est marqué, le robinet coule même fermé." },
      clapet: { nom: 'Clapet et rondelle', en: 'disc and washer', court: 'Clapet',
        role: "Un porte-rondelle de laiton au bout de la tige. Dessous, une rondelle tenue par un écrou. Il descend sur le siège pour fermer. La rondelle s'use : elle se remplace." },
      chapeau: { nom: 'Chapeau vissé', en: 'screwed bonnet', court: 'Chapeau',
        role: "Le couvercle du corps. La tige y est vissée : en tournant, elle monte ou descend. On le dévisse pour changer la rondelle." },
      garniture: F_GARNITURE, ecrou: F_ECROU,
      tige: { nom: 'Tige filetée montante', en: 'rising stem', court: 'Tige',
        role: "Elle monte quand on ouvre et descend quand on ferme. Le volant monte avec elle. Elle pousse le clapet sur le siège.", val: 'Environ 4 tours dans le dessin ; à valider' },
      volant: { nom: 'Volant', en: 'handwheel', court: 'Volant',
        role: "Un volant de fonte peint. Vers la gauche, on ouvre. Vers la droite, on ferme. Entre les deux, on règle le débit." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'volant'],
        texte: "Le robinet à soupape sert à régler le débit. On peut le laisser à moitié ouvert sans l'abîmer. Il sert aussi à fermer l'eau. En échange, il freine beaucoup l'eau, même ouvert en grand." },
      { titre: 'Les pièces', cadre: 'valve', curseur: 100, hi: ['clapet', 'siege', 'tige', 'chapeau', 'ecrou'],
        texte: "Dans le corps, une cloison en S sépare l'entrée et la sortie. Au milieu de la cloison, un trou rond : le siège. Le clapet porte une rondelle. La tige filetée le fait descendre sur le siège. Le chapeau et le presse-étoupe ferment le dessus." },
      { titre: 'Fermé', cadre: 'coeur', curseur: 0, hi: ['clapet', 'siege'],
        texte: "Le clapet est descendu. La rondelle est écrasée sur le siège. L'eau reste sous la cloison. Elle pousse sous le clapet." },
      { titre: 'Ouvert', cadre: 'coeur', curseur: 100, hi: ['clapet'],
        texte: "On tourne le volant vers la gauche. La tige monte et lève le clapet. L'eau monte par le siège, contourne le clapet et repart. Elle change deux fois de direction : c'est ce qui crée la perte de pression." },
      { titre: "Ce qu'il faut savoir", cadre: 'valve', curseur: 50, hi: ['corps', 'clapet'],
        texte: "Le sens de pose est obligatoire. La flèche coulée dans le corps suit le sens de l'eau. L'eau doit arriver sous le clapet. Posé à l'envers, il est dur à ouvrir et la garniture reste sous pression. La rondelle usée se remplace." },
      { titre: 'Où on le trouve', cadre: 'tout', curseur: 100, hi: ['corps'],
        texte: "Là où on règle un débit, par exemple pour équilibrer un circuit. Sur l'alimentation de certains appareils. Les anciens robinets d'arrêt à rondelle fonctionnent de la même façon." }
    ]
  });

  // ===== VALVE : equerre =====
  CAT.equerre = valve({
    nom: "Robinet d'arrêt d'équerre", sous: "robinet d'alimentation d'appareil, à compression", mots: "valve d'arrêt, valve d'équerre, angle stop, robinet d'alimentation", menu: 'Sous le lavabo et la toilette',
    fiches: {
      corps: { nom: 'Corps chromé', en: 'body', court: 'Corps',
        role: "Un petit corps de laiton chromé. L'eau arrive du mur, à l'horizontale. Elle repart vers le haut. C'est pour ça qu'on dit « d'équerre ».", val: 'Entrée 1/2 po à compression ; sortie 3/8 po à compression ; à valider' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège',
        role: "Le bord rond au bout du passage d'entrée. La rondelle vient s'y écraser pour fermer l'eau." },
      rondelle: { nom: 'Rondelle', en: 'washer', court: 'Rondelle',
        role: "Une rondelle de caoutchouc au bout de la tige. Elle ferme sur le siège. Avec les années, elle durcit et le robinet ne ferme plus bien." },
      tige: { nom: 'Tige filetée', en: 'stem', court: 'Tige',
        role: "Elle est vissée dans le corps. En tournant, elle avance ou recule. Elle pousse la rondelle sur le siège.", val: 'Modèle multi-tours ; il existe aussi en quart de tour' },
      garniture: F_GARNITURE, ecrou: F_ECROU,
      manette: { nom: 'Manette ovale', en: 'oval handle', court: 'Manette',
        role: "Une petite manette ovale. Vers la droite, on ferme. Vers la gauche, on ouvre. Il faut quelques tours." },
      ecrouC: { nom: 'Écrou à compression', en: 'compression nut', court: 'Écrou à compression',
        role: "On le glisse sur le tuyau avant la bague. En le serrant, il pousse la bague dans le corps. On ne met pas de ruban de téflon sur ce filet." },
      bague: { nom: 'Bague de compression', en: 'compression sleeve (ferrule)', court: 'Bague',
        role: "Un anneau de laiton, aussi appelé olive. Quand on serre l'écrou, elle s'écrase sur le tuyau. C'est elle qui fait l'étanchéité. Elle ne se réutilise pas sur un autre tuyau." },
      tuyauE: { nom: 'Bout de tuyau de cuivre', en: 'copper stub-out', court: 'Tuyau de cuivre',
        role: "Le bout de tuyau qui sort du mur. On le coupe droit et on l'ébavure. Il doit dépasser assez pour recevoir la rosace, l'écrou et la bague.", val: 'Cuivre 1/2 po ; à valider' },
      mur: { nom: 'Mur', en: 'wall', court: 'Mur', role: "Le panneau de gypse. Le tuyau le traverse." },
      rosace: { nom: 'Rosace', en: 'escutcheon', court: 'Rosace', role: "Une plaque chromée qui cache le trou du mur. On l'enfile sur le tuyau avant de poser le robinet." },
      flexible: { nom: 'Flexible tressé', en: 'braided supply line', court: 'Flexible',
        role: "Un tuyau souple gainé d'acier inoxydable tressé. Il relie le robinet d'arrêt au robinet du lavabo ou à la toilette. Son écrou se serre sur la sortie. On ne le plie pas trop serré.", val: 'Raccord 3/8 po à compression ; à valider' }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'flexible', 'tuyauE'],
        texte: "Ce petit robinet ferme l'eau d'un seul appareil. On peut réparer un robinet ou une toilette sans couper l'eau de la maison. L'eau arrive du mur et repart vers le haut. On en trouve un sous chaque lavabo, évier et toilette." },
      { titre: 'Les pièces', cadre: 'valve', curseur: 100, hi: ['rondelle', 'siege', 'tige', 'ecrou', 'manette'],
        texte: "Le corps est en laiton chromé. Une tige filetée porte une rondelle de caoutchouc. La rondelle ferme sur un siège. Une garniture et un écrou font l'étanchéité autour de la tige. La manette ovale est au bout." },
      { titre: 'Le raccord à compression', cadre: 'entree', curseur: 100, hi: ['ecrouC', 'bague', 'rosace'],
        texte: "L'entrée se pose sans soudure. On enfile la rosace, l'écrou, puis la bague sur le tuyau. En serrant l'écrou, la bague s'écrase sur le tuyau. Le tuyau doit être coupé droit et ébavuré. Pas de ruban de téflon sur ce filet." },
      { titre: 'Fermé', cadre: 'coeur', curseur: 0, hi: ['rondelle', 'siege'],
        texte: "On visse la manette vers la droite, quelques tours. La tige avance. La rondelle s'écrase sur le siège. L'eau reste du côté du mur." },
      { titre: 'Ouvert', cadre: 'coeur', curseur: 100, hi: ['rondelle'],
        texte: "On dévisse la manette vers la gauche. La rondelle recule et dégage le siège. L'eau contourne la rondelle et monte dans le flexible. Le passage est petit : ce robinet freine l'eau." },
      { titre: "Ce qu'il faut savoir", cadre: 'valve', curseur: 50, hi: ['tige', 'ecrou'],
        texte: "Il existe aussi en quart de tour, avec une petite bille. Le modèle à rondelle peut figer ou couler s'il ne sert jamais. On l'ouvre en grand ou on le ferme. Si une goutte sort à la tige, on resserre un peu l'écrou de presse-étoupe." }
    ]
  });

  // ===== VALVE : clapet =====
  function etatClapet(s) {
    if (s.sens === 'retour') return (s.ouv < .05 ? 'Battant fermé ; le retour est bloqué' : 'Le battant retombe') + ' ; Sens de l\'eau : retour';
    return (s.ouv > .5 ? "Battant ouvert ; l'eau passe" : 'Battant fermé ; aucun débit') + " ; Sens de l'eau : normal";
  }
  CAT.clapet = valve({
    nom: 'Clapet de retenue à battant', sous: 'clapet antiretour', mots: 'check valve, valve de retenue, clapet antiretour, 3/4 po', menu: "L'eau passe dans un seul sens",
    modes: [{ id: 'normal', nom: "Sens de l'eau : normal", titre: "L'eau arrive du bon côté : elle ouvre le battant" },
      { id: 'retour', nom: 'Retour', titre: "L'eau veut revenir : le battant retombe et ferme" }],
    modeDefaut: 'normal', etat: etatClapet,
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Change le sens de l'eau : normal ou retour. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau sous pression'], [BLEU_P, 'Eau sans pression']],
    fiches: {
      corps: { nom: 'Corps de bronze', en: 'body', court: 'Corps',
        role: "Une pièce de bronze coulé, avec une chambre assez grande pour que le battant se lève. Une flèche coulée dans le corps montre le sens de l'eau.", val: 'Bronze ; 3/4 po à souder ; à valider' },
      siege: { nom: 'Siège incliné', en: 'seat', court: 'Siège',
        role: "Un anneau de métal du côté de l'entrée. Il est un peu incliné : le battant y retombe par son poids. Une saleté sur le siège empêche le clapet de fermer." },
      battant: { nom: 'Battant', en: 'swing disc', court: 'Battant',
        role: "Un disque accroché à un bras. Il pivote sur l'axe, comme une porte sur sa penture. L'eau qui arrive du bon côté le lève. L'eau qui revient le plaque sur le siège." },
      axe: { nom: 'Axe', en: 'hinge pin', court: 'Axe',
        role: "Une tige d'acier inoxydable. Le battant pivote dessus. Un axe usé laisse le battant retomber de travers." },
      bouchon: { nom: 'Bouchon de visite', en: 'access cap', court: 'Bouchon de visite',
        role: "On le dévisse pour nettoyer le siège ou remplacer le battant, sans défaire le tuyau. On ferme l'eau et on vide la pression avant de l'ouvrir." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'normal', cadre: 'tout', hi: ['corps'],
        texte: "Le clapet de retenue laisse passer l'eau dans un seul sens. Il se ferme tout seul si l'eau veut revenir. Personne ne le manœuvre : c'est l'eau qui l'ouvre et qui le ferme." },
      { titre: 'Les pièces', mode: 'normal', cadre: 'valve', hi: ['battant', 'siege', 'axe', 'bouchon'],
        texte: "Le corps est en bronze. Un battant est accroché à un axe, comme une porte sur sa penture. Il s'appuie sur un siège incliné. Le bouchon du dessus se dévisse pour nettoyer ou remplacer le battant." },
      { titre: 'Sens normal : ouvert', mode: 'normal', cadre: 'coeur', hi: ['battant'],
        texte: "L'eau arrive du bon côté. Elle pousse le battant, qui se lève. L'eau passe dessous. Le battant reste dans le courant : il y a une petite perte de pression." },
      { titre: 'Retour : fermé', mode: 'retour', cadre: 'coeur', hi: ['battant', 'siege'],
        texte: "L'eau veut revenir en arrière. Le battant retombe sur son siège. La pression du retour le plaque encore plus fort. L'eau ne passe pas." },
      { titre: "Ce qu'il faut savoir", mode: 'normal', cadre: 'valve', hi: ['corps', 'bouchon'], plus: 'Pose à l\'horizontale ou à la verticale montante',
        texte: "Le sens de pose est obligatoire : la flèche suit le sens de l'eau. Le clapet à battant se pose à l'horizontale, ou à la verticale si l'eau monte. Il existe aussi le clapet à ressort, qui se pose dans tous les sens. Un clapet qui claque annonce un coup de bélier." },
      { titre: 'Où on le trouve', mode: 'normal', cadre: 'tout', hi: ['corps'],
        texte: "À la sortie d'une pompe, pour que l'eau ne redescende pas. Sur une boucle de recirculation d'eau chaude. Là où l'eau ne doit pas revenir en arrière. Ce n'est pas un dispositif antirefoulement : il ne protège pas l'eau potable." }
    ]
  });

  // ===== VALVE : papillon =====
  CAT.papillon = valve({
    nom: 'Robinet papillon', sous: 'entre brides (« wafer »), 2 po', mots: 'vanne papillon, valve papillon, butterfly valve, 2 po', menu: 'Un disque qui pivote, pour les gros tuyaux',
    pas: 100 / 9, tuyau: "d'acier 2 po", vue: [.6, .34, 1], vueCoupe: [.1, .22, 1],
    fiches: {
      corps: { nom: 'Corps de fonte', en: 'body', court: 'Corps',
        role: "Un anneau de fonte mince, avec un col pour l'axe. Il se place entre deux brides. Les boulons passent autour et le centrent. Il existe aussi un modèle à oreilles taraudées. Sur le chantier, on dit aussi « vanne papillon » ou « valve papillon ».", val: 'Fonte ; 2 po ; à valider' },
      manchette: { nom: 'Manchette de caoutchouc', en: 'liner (seat)', court: 'Manchette',
        role: "Une manchette d'EPDM qui tapisse l'intérieur du corps. C'est elle qui fait le siège : le bord du disque s'y écrase. Elle fait aussi le joint contre les deux brides.", val: 'EPDM ; à valider selon le fluide' },
      disque: { nom: 'Disque', en: 'disc', court: 'Disque',
        role: "Un disque d'acier inoxydable. En travers, il ferme le passage. De côté, il laisse passer l'eau. Il reste toujours au milieu du tuyau.", val: 'Acier inoxydable ; à valider' },
      axe: { nom: 'Axe', en: 'stem', court: 'Axe',
        role: "Il traverse le corps et le disque. Il relie la poignée au disque. Un quart de tour de la poignée fait un quart de tour du disque." },
      plaque: { nom: 'Plaque crantée', en: 'notch plate', court: 'Plaque crantée',
        role: "Une plaque d'acier avec des crans. La gâchette de la poignée s'y accroche. Le disque reste à la position choisie.", val: '10 positions, de fermé à ouvert ; à valider' },
      poignee: { nom: 'Poignée à gâchette', en: 'lever handle', court: 'Poignée',
        role: "On presse la gâchette, on tourne, on relâche dans un cran. Parallèle au tuyau : c'est ouvert. En travers : c'est fermé." },
      brideE: { nom: 'Bride', en: 'pipe flange', court: 'Bride',
        role: "Un collet plat fixé au bout du tuyau. Les deux brides serrent le robinet entre elles. La manchette du robinet fait le joint." },
      boulons: { nom: 'Boulons', en: 'flange bolts', court: 'Boulons',
        role: "Ils passent d'une bride à l'autre, autour du corps. On les serre en croix, un peu à la fois, avec le disque un peu ouvert." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'poignee'],
        texte: "Le robinet papillon ferme l'eau ou règle le débit de façon grossière. Un quart de tour suffit. Il est mince et léger : il prend peu de place entre deux brides. Ici, il est sur un tuyau de 2 po." },
      { titre: 'Les pièces', cadre: 'valve', curseur: 100, hi: ['disque', 'manchette', 'axe', 'plaque', 'poignee'],
        texte: "Le corps est un anneau de fonte. Une manchette de caoutchouc le tapisse : c'est elle qui fait le siège. Un disque d'acier inoxydable pivote sur un axe. La poignée a une gâchette qui s'accroche dans une plaque crantée." },
      { titre: 'Fermé', cadre: 'coeur', curseur: 0, hi: ['disque', 'manchette'],
        texte: "La poignée est en travers du tuyau. Le disque est en travers lui aussi. Son bord s'écrase dans la manchette, tout autour. L'eau ne passe pas." },
      { titre: 'Ouvert', cadre: 'coeur', curseur: 100, hi: ['disque'],
        texte: "La poignée est parallèle au tuyau. Le disque est de côté, dans le sens de l'eau. Il reste au milieu du passage, même ouvert en grand. L'eau passe des deux côtés du disque." },
      { titre: "Ce qu'il faut savoir", cadre: 'haut', curseur: 56, hi: ['plaque', 'poignee'],
        texte: "La plaque a 10 crans, de fermé à ouvert. On presse la gâchette, on tourne, on relâche dans un cran. Entre les deux, le robinet règle le débit de façon grossière. La manchette fait le joint : on n'ajoute pas de garniture de bride. On ferme lentement pour éviter un coup de bélier." },
      { titre: 'Où on le trouve', cadre: 'tout', curseur: 100, hi: ['corps', 'brideE'],
        texte: "Sur les gros tuyaux : chauffage, eau refroidie, protection incendie, piscines. Le modèle entre brides est tenu par les boulons qui passent autour. Le modèle à oreilles taraudées permet de défaire un côté sans vider l'autre." }
    ]
  });
  /* ============================== LOT MUNICIPAL (groupe « Aqueduc municipal ») ============================== */
  var MUNI = 'Aqueduc municipal';
  var VUE = { id: 'vue', etats: [{ id: 'terrain', nom: 'Vue : terrain', titre: "Voir tout le terrain en coupe" }, { id: 'gros', nom: 'Gros plan', titre: 'Voir la pièce de près, en coupe' }] };
  var F_SOL = { nom: 'Terrain en coupe', en: 'ground', court: 'Sol',
    role: "Le sol coupé pour voir ce qui est enterré. Sous la surface : la terre, puis une couche de sable autour des tuyaux. Le sable protège le tuyau des roches.", val: 'Couches et épaisseurs dessinées pour l’exemple ; à valider' };
  var F_GEL = { nom: 'Ligne de gel', en: 'frost line', court: 'Ligne de gel',
    role: "La profondeur jusqu'où le sol gèle en hiver. Tout ce qui contient de l'eau doit être plus bas. Elle change selon la région, le sol et la neige au sol.", val: 'Profondeur : à valider selon la municipalité' };

  // ===== VALVE : bonhomme =====
  function etatBonhomme(s) {
    return (s.ouv > .97 ? "Robinet ouvert ; l'eau se rend à la maison" : s.ouv < .03 ? "Robinet fermé ; l'eau s'arrête au robinet" : 'La clé tourne ; un quart de tour');
  }
  var F_BRANCH = { nom: "Branchement d'eau", en: 'water service line', court: 'Branchement',
    role: "Le tuyau qui amène l'eau de la conduite principale à la maison. Ici, du cuivre mou 3/4 po de type K, d'une seule longueur. On en pose aussi en polyéthylène. Il court plus bas que la ligne de gel, dans un lit de sable.",
    val: 'Cuivre mou 3/4 po type K ou polyéthylène ; profondeur environ 1,8 à 2,1 m ; à valider selon la municipalité' };
  CAT.bonhomme = valve({
    nom: "Robinet d'arrêt de service", sous: '« bonhomme à eau », robinet de branchement', groupe: MUNI,
    mots: "bonhomme à eau, bonhomme, valve d'entrée d'eau, valve de service, curb stop, robinet d'arrêt extérieur, boîte de service",
    menu: "Enterré en avant de la maison : il coupe l'eau d'une seule maison",
    vue: [.5, .34, 1], vueCoupe: [.04, .14, 1],
    modes: [{ id: 'ouvert', nom: 'Robinet : ouvert', titre: "L'eau se rend à la maison" }, { id: 'ferme', nom: 'Fermé', titre: 'La clé en T descend dans la boîte et ferme le robinet' }],
    modeDefaut: 'ouvert', options: [VUE], etat: etatBonhomme,
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre ce qui est enterré. Ouvre ou ferme le robinet avec la clé. « Gros plan » montre le robinet de près. « Suivant » lance les étapes.",
    fiches: {
      sol: F_SOL, gel: F_GEL,
      conduite: { nom: 'Conduite principale', en: 'water main', court: 'Conduite principale',
        role: "Le gros tuyau d'aqueduc sous la rue. Il alimente toutes les maisons de la rue. On le voit ici en bout. Il est en PVC bleu ; on en trouve aussi en fonte ductile.", val: 'PVC ou fonte ductile, 6 po dans le dessin ; à valider' },
      prise: { nom: 'Robinet de prise', en: 'corporation stop', court: 'Robinet de prise',
        role: "Un petit robinet de bronze vissé sur la conduite principale. C'est le départ du branchement de la maison. Il a sa propre page dans le menu." },
      branchE: F_BRANCH, branchS: F_BRANCH,
      robinet: { nom: "Robinet d'arrêt (corps)", en: 'curb stop', court: "Robinet d'arrêt",
        role: "Le « bonhomme à eau ». Un corps de bronze enterré, à tournant sphérique : un quart de tour suffit. Il existe aussi à boisseau. Certains modèles ont une purge qui vide le tuyau vers la maison quand on ferme ; pour l'eau potable, on pose en général le modèle sans purge.",
        val: 'Bronze sans plomb, 3/4 po, à compression ; avec ou sans purge ; à valider selon la municipalité' },
      ecrous: { nom: 'Écrous à compression', en: 'compression nuts', court: 'Écrou à compression',
        role: "Un écrou et un joint de chaque côté. En serrant, le joint se serre sur le tuyau. Pas de soudure dans la tranchée." },
      sieges: { nom: 'Sièges', en: 'seats', court: 'Sièges', role: "Deux anneaux qui serrent la bille de chaque côté. Ils font l'étanchéité quand le robinet est fermé." },
      bille: { nom: 'Bille percée', en: 'ball', court: 'Bille',
        role: "Une bille percée d'un trou. Trou aligné avec le tuyau : l'eau passe. Trou en travers : l'eau est arrêtée. Elle reste entière dans le dessin pour qu'on la voie tourner." },
      tete: { nom: 'Tête en té', en: 'tee head', court: 'Tête en té',
        role: "La tête du robinet, en forme de té. La fourche de la tige de manœuvre s'y accroche. Le long du tuyau : ouvert. En travers : fermé." },
      boite: { nom: 'Boîte de service (base)', en: 'curb box', court: 'Boîte de service',
        role: "Un tube de fonte vertical qui protège l'accès au robinet. Sa base en cloche est posée à cheval sur le robinet, sur un appui. Elle garde un passage libre du couvercle jusqu'à la tête du robinet." },
      rallonge: { nom: 'Rallonge coulissante', en: 'curb box upper section', court: 'Rallonge',
        role: "Le haut de la boîte coulisse sur le bas. On l'ajuste pour que le couvercle arrive égal au gazon ou au trottoir. Si le sol bouge, elle peut suivre un peu." },
      couvercle: { nom: 'Couvercle « EAU »', en: 'curb box lid', court: 'Couvercle',
        role: "Un petit couvercle rond de fonte, égal au sol. Il est marqué « EAU ». C'est tout ce qu'on voit du robinet en surface. Enfoui sous le gazon ou l'asphalte, on le cherche avec un détecteur de métal." },
      tige: { nom: 'Tige de manœuvre', en: 'stationary rod', court: 'Tige de manœuvre',
        role: "Une tige d'acier qui reste dans la boîte. Sa fourche tient la tête du robinet. Son bout monte près du couvercle : la clé n'a pas à descendre jusqu'au fond." },
      cle: { nom: 'Clé en T', en: 'curb key', court: 'Clé en T',
        role: "Une longue clé à poignée en T. Elle descend dans la boîte et s'emboîte sur le bout de la tige. Un quart de tour ferme ou ouvre le robinet." },
      fondation: { nom: 'Fondation de la maison', en: 'foundation wall', court: 'Fondation',
        role: "Le mur de béton du sous-sol. Le branchement le traverse sous la ligne de gel. Le passage est scellé contre l'eau." },
      compteur: { nom: "Robinet d'arrêt intérieur et compteur", en: 'main shut-off and water meter', court: 'Compteur',
        role: "À l'entrée d'eau du sous-sol : le robinet d'arrêt de la maison, puis le compteur s'il y en a un. C'est ce robinet-là que l'occupant utilise. Ils sont seulement suggérés ici." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'ouvert', cadre: 'tout', hi: ['robinet', 'couvercle', 'conduite'],
        texte: "Ce robinet coupe l'eau d'une seule maison. Il est enterré en avant du terrain, près de la limite avec la rue. On le manœuvre de la surface, sans entrer dans la maison. Sur le chantier, on l'appelle le « bonhomme à eau »." },
      { titre: 'Qui le manœuvre', mode: 'ouvert', cadre: 'boite', hi: ['couvercle', 'cle'], plus: 'Droit de manœuvre : la municipalité, en général',
        texte: "En général, c'est la municipalité qui l'ouvre et qui le ferme. Pour des travaux, on demande la fermeture à la ville. Dans la maison, on se sert du robinet d'arrêt intérieur. Les règles changent d'une municipalité à l'autre." },
      { titre: "Le trajet de l'eau", mode: 'ouvert', cadre: 'tout', hi: ['conduite', 'prise', 'branchE', 'robinet', 'compteur'],
        texte: "L'eau vient de la conduite principale, sous la rue. Elle sort par le robinet de prise et le col de cygne. Elle suit le branchement jusqu'au robinet d'arrêt. Elle continue vers la fondation, le robinet d'arrêt intérieur et le compteur." },
      { titre: 'Les pièces', mode: 'ouvert', cadre: 'robinet', hi: ['robinet', 'bille', 'tete', 'tige', 'boite', 'ecrous'],
        texte: "Le corps est en bronze, avec un raccord à compression de chaque côté. Dedans, une bille percée entre deux sièges. Sur le dessus, une tête en té. La boîte de service est posée à cheval sur le robinet. La tige de manœuvre monte dans la boîte, presque jusqu'au couvercle." },
      { titre: 'Pourquoi sous la ligne de gel', mode: 'ouvert', cadre: 'tout', hi: ['gel', 'branchS'], plus: 'Profondeur du branchement : environ 1,8 à 2,1 m',
        texte: "L'hiver, le sol gèle jusqu'à une certaine profondeur. Un tuyau plein d'eau qui gèle peut fendre. On enterre donc le branchement plus bas que la ligne de gel. La profondeur dépend de la région et du sol." },
      { titre: 'Fermer avec la clé', mode: 'ferme', cadre: 'boite', hi: ['cle', 'tige', 'couvercle'],
        texte: "On enlève le couvercle. On descend la clé en T dans la boîte, sur le bout de la tige. On tourne d'un quart de tour. La tête en té se met en travers du tuyau : c'est fermé. L'eau s'arrête au robinet." },
      { titre: 'Problèmes courants', mode: 'ouvert', cadre: 'boite', hi: ['boite', 'rallonge', 'couvercle', 'tige'],
        texte: "La boîte penche ou se remplit de terre : la clé ne descend plus. Le couvercle est enfoui sous le gazon ou l'asphalte. La tige est cassée ou décrochée. Le robinet est grippé : on ne force pas, on risque de casser la tête." },
      { titre: 'La limite ville et propriétaire', mode: 'ouvert', cadre: 'tout', hi: ['robinet', 'branchE', 'branchS'], plus: 'Limite de responsabilité : souvent au robinet d’arrêt',
        texte: "Souvent, la partie entre la conduite et le robinet d'arrêt est à la ville. La partie entre le robinet et la maison est au propriétaire. Ce n'est pas pareil partout. On vérifie le règlement de la municipalité avant de réparer." }
    ]
  });

  // ===== VALVE : opercule =====
  function etatOpercule(s) { return etatValve(s).replace(' ; Débit', ' ; Tours : ' + s.tours + ' sur environ 20 ; Débit'); }
  var F_COND = { nom: 'Conduite de fonte ductile', en: 'ductile iron main', court: 'Conduite',
    role: "La conduite d'aqueduc sous la rue. Elle se raccorde à la vanne par des brides boulonnées. On en pose aussi en PVC, avec des joints à emboîtement.", val: '6 po dans le dessin ; à valider' };
  CAT.opercule = valve({
    nom: 'Vanne à opercule caoutchouté', sous: 'vanne de réseau enterrée, « gate » municipale, 6 po', groupe: MUNI,
    mots: 'vanne de réseau, vanne municipale, valve gate, gate valve, vanne à passage direct, bouche à clé, 6 po',
    menu: "Sous la rue : elle isole un tronçon de l'aqueduc", vue: [.5, .34, 1], vueCoupe: [.04, .14, 1],
    options: [VUE], etat: etatOpercule,
    fiches: {
      sol: F_SOL, tuyauE: F_COND, tuyauS: F_COND,
      corps: { nom: 'Corps de fonte ductile', en: 'body', court: 'Corps',
        role: "Un corps de fonte ductile, peint à l'époxy dedans et dehors (rouge ici ; souvent bleu). Le fond est lisse, au niveau du bas du tuyau. Il n'y a pas de logement où le sable peut s'accumuler. Le passage est du même diamètre que la conduite.", val: 'Fonte ductile, époxy, bouts à brides ou à emboîtement mécanique ; à valider' },
      opercule: { nom: 'Opercule caoutchouté', en: 'resilient wedge', court: 'Opercule',
        role: "Le coin qui ferme la vanne. Il est en fonte, complètement gainé de caoutchouc. En descendant, le caoutchouc s'écrase sur le corps et fait l'étanchéité. Un écrou de laiton le relie au filet de la tige." },
      chapeau: { nom: 'Chapeau boulonné', en: 'bonnet', court: 'Chapeau',
        role: "Le dessus du corps. L'opercule s'y range quand la vanne est ouverte. Des joints toriques font l'étanchéité autour de la tige." },
      tige: { nom: 'Tige et carré de manœuvre', en: 'stem and operating nut', court: 'Carré de manœuvre',
        role: "La tige filetée tourne sur place : elle ne monte pas. Son filet fait monter et descendre l'opercule. Au bout, un carré de 2 po reçoit la clé.", val: 'Carré de 2 po ; environ 20 tours pour un 6 po ; sens d’ouverture à valider selon la municipalité' },
      bouche: { nom: 'Bouche à clé', en: 'valve box', court: 'Bouche à clé',
        role: "Un tube de fonte vertical, du dessus de la vanne jusqu'à la chaussée. Il garde un passage libre pour la clé. Sa tête est réglable en hauteur pour arriver égale à l'asphalte." },
      couvercle: { nom: 'Couvercle « EAU »', en: 'valve box lid', court: 'Couvercle',
        role: "Le couvercle rond de la bouche à clé, marqué « EAU ». On l'enlève pour descendre la clé. Dans le dessin, il est posé à côté." },
      cle: { nom: 'Clé en T longue', en: 'valve key', court: 'Clé en T',
        role: "Une longue clé avec une douille carrée au bout. Elle descend dans la bouche à clé et coiffe le carré de manœuvre. On tourne à deux mains, lentement." }
    },
    etapes: [
      { titre: 'À quoi elle sert', cadre: 'tout', curseur: 100, hi: ['corps', 'bouche', 'cle'],
        texte: "Cette vanne isole un tronçon de l'aqueduc. On la ferme pour réparer une fuite ou raccorder une conduite. Les autres rues gardent leur eau. Elle reste ouverte en grand le reste du temps." },
      { titre: 'Les pièces', cadre: 'vanne', curseur: 100, hi: ['opercule', 'tige', 'chapeau', 'corps'],
        texte: "Le corps est en fonte ductile peinte. L'opercule est gainé de caoutchouc. La tige filetée ne monte pas. Sur le dessus, un carré de manœuvre de 2 po. La bouche à clé monte jusqu'à la chaussée." },
      { titre: 'Ouverte : passage libre', cadre: 'vanne', curseur: 100, hi: ['opercule'],
        texte: "L'opercule est monté dans le chapeau. Le passage est complètement libre. Le fond du corps est lisse : rien ne retient le sable. Il n'y a presque aucune perte de pression." },
      { titre: 'Fermée', cadre: 'vanne', curseur: 0, hi: ['opercule', 'corps'],
        texte: "L'opercule est descendu jusqu'au fond. Son caoutchouc s'écrase contre le corps, tout autour. L'eau ne passe plus. On arrête de tourner dès que ça bloque : on ne force pas." },
      { titre: 'Manœuvrer lentement', cadre: 'tout', curseur: 50, hi: ['cle', 'tige'], plus: 'Environ 20 tours pour un 6 po ; sens d’ouverture selon la municipalité',
        texte: "Il faut beaucoup de tours pour ouvrir ou fermer. C'est voulu. Fermer vite arrête l'eau d'un coup et crée un coup de bélier. Un coup de bélier peut briser une conduite. On compte les tours et on les note." },
      { titre: 'Entretien', cadre: 'haut', curseur: 100, hi: ['bouche', 'couvercle'],
        texte: "Une vanne qui ne bouge jamais finit par figer. La municipalité la fait jouer de temps en temps : on la ferme et on la rouvre. On vérifie que la bouche à clé est droite et vide. On vérifie que le couvercle n'est pas enfoui sous l'asphalte." }
    ]
  });

  // ===== VALVE : prise =====
  function etatPrise(s) { return s.ouv > .97 ? "Robinet ouvert ; l'eau part vers la maison" : s.ouv < .03 ? "Robinet fermé ; l'eau reste dans la conduite" : 'Le boisseau tourne ; un quart de tour'; }
  CAT.prise = valve({
    nom: 'Robinet de prise', sous: '« corporation », robinet de branchement sur la conduite', groupe: MUNI,
    mots: 'corporation, corporation stop, robinet de prise, valve de prise, collier de prise, sellette, col de cygne',
    menu: 'Vissé sur la conduite principale : le départ du branchement', vue: [.4, .3, 1], vueCoupe: [.05, .16, 1],
    modes: [{ id: 'ouvert', nom: 'Robinet : ouvert', titre: "Le canal du boisseau est aligné : l'eau passe" }, { id: 'ferme', nom: 'Fermé', titre: "Le canal du boisseau est en travers : l'eau est arrêtée" }],
    modeDefaut: 'ouvert', etat: etatPrise,
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Ouvre ou ferme le robinet. « Suivant » lance les étapes.",
    fiches: {
      conduite: { nom: 'Conduite principale', en: 'water main', court: 'Conduite principale',
        role: "Le gros tuyau d'aqueduc, vu en bout. Il est percé d'un petit trou, là où le robinet est vissé. Le trou est fait sur le dessus ou sur le côté haut du tuyau.", val: 'PVC ou fonte ductile, 6 po dans le dessin ; position du perçage à valider' },
      collier: { nom: 'Collier de prise (sellette)', en: 'service saddle', court: 'Collier de prise',
        role: "Une bande d'acier inoxydable serrée autour de la conduite, avec un bossage fileté. Un joint de caoutchouc fait l'étanchéité autour du trou. Sur la fonte épaisse, on peut tarauder la conduite directement, sans collier.", val: 'Avec ou sans collier selon la conduite ; à valider' },
      robinet: { nom: 'Corps du robinet', en: 'corporation stop body', court: 'Robinet de prise',
        role: "Un petit corps de bronze. Un bout est vissé dans le collier. L'autre bout reçoit le branchement par un raccord à compression. Sur le chantier, on l'appelle la « corporation ».", val: 'Bronze sans plomb, 3/4 po ; à valider' },
      boisseau: { nom: 'Boisseau quart de tour', en: 'plug', court: 'Boisseau',
        role: "Une pièce ronde percée d'un canal. Canal aligné : l'eau passe. Canal en travers : l'eau est arrêtée. On le tourne avec une clé sur sa tête carrée. Il est coupé dans le dessin pour qu'on voie le canal. Il existe aussi des modèles à bille." },
      ecrou: { nom: 'Écrou à compression', en: 'compression nut', court: 'Écrou à compression',
        role: "Il serre un joint sur le tuyau du branchement. Pas de soudure dans la tranchée." },
      tuyauS: { nom: 'Col de cygne', en: 'gooseneck', court: 'Col de cygne',
        role: "Le début du branchement, en cuivre mou. On lui laisse une courbe souple au lieu de le tendre. Si le sol ou la conduite bouge, la courbe absorbe le mouvement. Le raccord ne force pas.", val: 'Cuivre mou 3/4 po type K ou polyéthylène ; à valider' }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'ouvert', cadre: 'tout', hi: ['robinet', 'conduite', 'tuyauS'],
        texte: "Le robinet de prise est le départ du branchement d'une maison. Il est vissé sur la conduite principale, sous la rue. Il permet d'ouvrir ou de fermer l'eau du branchement à la source. Une fois enterré, on n'y touche presque plus." },
      { titre: 'Le perçage en charge', mode: 'ferme', cadre: 'robinet', hi: ['collier', 'robinet', 'boisseau'],
        texte: "On peut le poser sans vider la conduite. Une perceuse spéciale se fixe sur le robinet ouvert. Elle perce la conduite à travers le robinet. On retire la mèche, on ferme le robinet, on enlève la machine. La rue garde son eau pendant le travail." },
      { titre: 'Les pièces', mode: 'ouvert', cadre: 'robinet', hi: ['collier', 'robinet', 'boisseau', 'ecrou'],
        texte: "Le collier de prise entoure la conduite. Le robinet de bronze est vissé dans le collier. Dedans, un boisseau percé d'un canal. À la sortie, un écrou à compression tient le tuyau du branchement." },
      { titre: 'Le col de cygne', mode: 'ouvert', cadre: 'col', hi: ['tuyauS'],
        texte: "Le tuyau ne part pas tout droit. On lui fait une courbe souple : le col de cygne. Le sol bouge avec le gel et le tassement. La courbe absorbe ce mouvement. Sans elle, le raccord pourrait s'arracher." },
      { titre: 'Ouvert', mode: 'ouvert', cadre: 'robinet', hi: ['boisseau'],
        texte: "Le canal du boisseau est aligné avec le passage. L'eau de la conduite monte dans le robinet. Elle part dans le branchement vers la maison." },
      { titre: 'Fermé', mode: 'ferme', cadre: 'robinet', hi: ['boisseau'],
        texte: "On tourne le boisseau d'un quart de tour. Son canal se met en travers. La partie pleine bouche le passage. L'eau reste dans la conduite." }
    ]
  });

  // ===== VALVE : bornefontaine =====
  function etatBorne(s) {
    if (s.borne === 'ouverte') return s.ouv < .98 ? "La tige descend ; le clapet s'ouvre" : s.niveau < .98 ? 'Ouverte à fond ; drains fermés ; le corps se remplit' : 'Ouverte à fond ; drains fermés ; le corps est plein';
    return s.ouv > .02 ? 'Le clapet remonte' : s.niveau > .02 ? 'Fermée ; drains ouverts ; le corps se vide' : 'Fermée ; corps vide ; rien à geler';
  }
  CAT.bornefontaine = valve({
    nom: 'Borne-fontaine', sous: "borne d'incendie à corps sec", groupe: MUNI,
    mots: "borne-fontaine, borne d'incendie, hydrant, poteau d'incendie, corps sec, bride de rupture",
    menu: "Pourquoi elle ne gèle pas : le clapet est en bas, le corps se vide", vue: [.55, .3, 1], vueCoupe: [.04, .12, 1],
    modes: [{ id: 'fermee', nom: 'Borne : fermée', titre: 'Le clapet du bas est fermé : le corps se vide par les drains' }, { id: 'ouverte', nom: 'Ouverte', titre: 'Le clapet du bas est ouvert à fond : le corps se remplit' }],
    modeDefaut: 'fermee', options: [VUE], etat: etatBorne,
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre ce qui est enterré. Ouvre ou ferme la borne. « Gros plan » montre le pied. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau']],
    fiches: {
      sol: F_SOL, gel: F_GEL,
      pierre: { nom: 'Lit de pierre nette', en: 'drainage stone', court: 'Pierre nette',
        role: "De la pierre concassée sans poussière, autour du pied de la borne. L'eau qui sort des drains s'y écoule. Dans un sol qui ne draine pas, les drains peuvent être bouchés : on vide alors le corps à la pompe.", val: 'Volume de pierre : à valider selon la municipalité' },
      tuyauE: { nom: 'Conduite latérale', en: 'hydrant lateral', court: 'Conduite latérale',
        role: "Le tuyau qui relie la conduite principale à la borne. Il est plus bas que la ligne de gel. Il est toujours plein d'eau sous pression.", val: '6 po dans le dessin ; à valider' },
      vanneIso: { nom: "Vanne d'isolement", en: 'hydrant isolation valve', court: "Vanne d'isolement",
        role: "Une vanne de réseau sur la conduite latérale, avec sa bouche à clé. On la ferme pour réparer la borne sans couper l'eau de la rue. Elle reste ouverte en temps normal. Elle est seulement suggérée ici : voir la vanne à opercule." },
      sabot: { nom: 'Coude de base (sabot)', en: 'shoe (base elbow)', court: 'Coude de base',
        role: "La pièce du bas, en forme de coude. La conduite latérale s'y raccorde. Elle amène l'eau sous le clapet principal. Elle est sous la ligne de gel." },
      butee: { nom: 'Butée de béton', en: 'thrust block', court: 'Butée',
        role: "Un bloc de béton derrière le coude. Quand l'eau pousse dans le coude, la butée l'empêche de reculer et de se déboîter." },
      siege: { nom: 'Siège', en: 'seat ring', court: 'Siège',
        role: "Un anneau de bronze au-dessus du coude. Le clapet principal vient s'y appuyer par en dessous." },
      clapet: { nom: 'Clapet principal', en: 'main valve', court: 'Clapet principal',
        role: "Un gros disque de caoutchouc au pied de la borne. Il ferme en montant contre le siège. La pression de l'eau le pousse dans le même sens : elle l'aide à rester fermé. Pour ouvrir, la tige le pousse vers le bas." },
      drain: { nom: 'Patin et orifice de drainage', en: 'drain valve', court: 'Drain',
        role: "Un petit trou dans le bas du corps, et un patin de caoutchouc qui suit la tige. Clapet fermé : le patin dégage le trou et le corps se vide. Clapet ouvert à fond : le patin bouche le trou." },
      tige: { nom: 'Tige de manœuvre', en: 'operating stem', court: 'Tige',
        role: "Une longue tige d'acier, de la tête jusqu'au clapet. Elle descend pour ouvrir et remonte pour fermer. Au niveau du sol, elle a un accouplement qui casse en cas de choc." },
      corpsBas: { nom: 'Corps du bas', en: 'lower barrel', court: 'Corps du bas',
        role: "Le tube enterré, du coude de base jusqu'au sol. Il est vide quand la borne est fermée. C'est pour ça qu'on dit une borne à corps sec." },
      rupture: { nom: 'Bride de rupture', en: 'breakaway flange', court: 'Bride de rupture',
        role: "Une bride faite pour casser, au niveau du sol. Si un véhicule frappe la borne, la bride et l'accouplement de la tige cèdent. Le haut tombe, le clapet du bas reste fermé : pas de geyser. On remplace seulement les pièces cassées." },
      corps: { nom: 'Corps du haut et prises', en: 'upper barrel and nozzles', court: 'Corps du haut',
        role: "La partie visible. Deux prises de 2 1/2 po pour les boyaux et une prise pompe de 4 po tournée vers la rue. La couleur varie d'une municipalité à l'autre : rouge, jaune ou autre.", val: '2 prises de 2 1/2 po ; 1 prise pompe de 4 po ; couleur selon la municipalité ; à valider' },
      bouchons: { nom: 'Bouchons et chaînettes', en: 'nozzle caps', court: 'Bouchons',
        role: "Un bouchon vissé sur chaque prise, retenu par une chaînette. On les enlève avec la clé de borne. On ouvre la borne seulement quand le boyau est raccordé ou que la prise est libre." },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "Le dessus de la borne. Il porte l'écrou de manœuvre et protège le mécanisme de la pluie." },
      ecrou: { nom: 'Écrou de manœuvre', en: 'operating nut', court: 'Écrou de manœuvre',
        role: "Un écrou à cinq côtés sur le dessus. Il faut la clé de borne pour le tourner : une clé ordinaire ne le prend pas. En tournant, il fait descendre ou monter la tige.", val: 'Écrou pentagonal ; nombre de tours et sens d’ouverture à valider selon le modèle' }
    },
    etapes: [
      { titre: 'À quoi elle sert', mode: 'fermee', cadre: 'tout', hi: ['corps', 'tuyauE', 'sabot'],
        texte: "La borne-fontaine donne beaucoup d'eau aux pompiers, tout de suite. Elle sert aussi à rincer les conduites. Elle est raccordée à l'aqueduc par une conduite latérale. Sa couleur varie d'une municipalité à l'autre." },
      { titre: 'Les pièces', mode: 'fermee', cadre: 'borne', hi: ['ecrou', 'tige', 'rupture', 'corpsBas', 'clapet', 'sabot'],
        texte: "En haut : la tête, ses trois prises et l'écrou de manœuvre. Au sol : la bride de rupture. Sous terre : le corps du bas et la tige. Tout en bas : le coude de base, le siège et le clapet principal." },
      { titre: 'Pourquoi « à corps sec »', mode: 'fermee', cadre: 'pied', hi: ['clapet', 'drain', 'gel'],
        texte: "Le clapet qui retient l'eau est tout en bas, sous la ligne de gel. Borne fermée, le corps est vide. Il n'y a pas d'eau à geler au-dessus du sol. C'est pour ça qu'on dit une borne à corps sec." },
      { titre: 'Ouvrir à fond', mode: 'ouverte', cadre: 'pied', hi: ['clapet', 'drain', 'siege'],
        texte: "On tourne l'écrou de manœuvre jusqu'au bout. La tige descend et pousse le clapet vers le bas. Le patin bouche l'orifice de drainage. On n'ouvre jamais à moitié : le drain reste ouvert, l'eau sous pression lave le sol au pied de la borne." },
      { titre: 'Fermer et laisser drainer', mode: 'fermee', cadre: 'borne', hi: ['drain', 'pierre', 'corpsBas'],
        texte: "On ferme lentement pour éviter un coup de bélier. Le clapet remonte sur son siège. Le patin dégage l'orifice de drainage. L'eau du corps s'écoule dans la pierre nette. On attend que le corps soit vide avant de remettre les bouchons." },
      { titre: 'La bride de rupture', mode: 'fermee', cadre: 'tete', hi: ['rupture', 'tige', 'corps'],
        texte: "Au niveau du sol, la bride est faite pour casser. Si un véhicule frappe la borne, le haut se détache. Le clapet du bas reste fermé. On répare vite, sans creuser." },
      { titre: "La vanne d'isolement", mode: 'fermee', cadre: 'tout', hi: ['vanneIso', 'tuyauE', 'butee'],
        texte: "Une vanne est posée sur la conduite latérale, à côté de la borne. On la ferme pour réparer la borne sans couper l'eau de la rue. Elle reste ouverte en temps normal. Une butée de béton retient le coude de base." }
    ]
  });

  // ===== VALVE : ventouse =====
  function etatVentouse(s) {
    if (s.air === 'oui') return s.niveau > .1 ? "L'air s'accumule ; le flotteur descend" : "Orifice ouvert ; l'air sort";
    return s.niveau < .95 ? "L'eau remonte ; le flotteur monte" : "Orifice fermé ; corps plein d'eau";
  }
  CAT.ventouse = valve({
    nom: 'Ventouse', sous: "purgeur d'air de conduite", groupe: MUNI,
    mots: "ventouse, purgeur d'air, valve à air, air release valve, point haut, chambre de vanne",
    menu: "Elle laisse sortir l'air aux points hauts de la conduite", vue: [.5, .32, 1], vueCoupe: [.04, .12, 1],
    modes: [{ id: 'non', nom: 'Air dans la conduite : non', titre: "Pas d'air : le flotteur tient l'orifice fermé" }, { id: 'oui', nom: 'Oui', titre: "De l'air arrive : le flotteur descend et l'air sort" }],
    modeDefaut: 'non', options: [VUE], etat: etatVentouse,
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur de la chambre. Fais arriver de l'air dans la conduite. « Gros plan » montre la ventouse. « Suivant » lance les étapes.",
    cles: [[BLEU, 'Eau'], ['#ffffff', 'Air']],
    fiches: {
      sol: F_SOL,
      chambre: { nom: 'Chambre de béton', en: 'valve chamber', court: 'Chambre',
        role: "Une chambre enterrée, avec une cheminée et un regard. Elle garde la ventouse accessible et à l'abri du gel. On y descend pour l'entretien.", val: 'Dimensions dessinées pour l’exemple ; espace clos : règles de sécurité à valider' },
      regard: { nom: 'Regard', en: 'access cover', court: 'Regard', role: "Le couvercle de fonte de la chambre, égal au sol. On l'enlève pour descendre." },
      conduite: { nom: 'Conduite', en: 'water main', court: 'Conduite',
        role: "La conduite d'aqueduc. La ventouse est posée sur un point haut : c'est là que l'air se ramasse.", val: '6 po dans le dessin ; à valider' },
      piquage: { nom: 'Collier de prise et mamelons', en: 'saddle and nipples', court: 'Piquage',
        role: "Un collier serré sur la conduite, percée sur le dessus. Des mamelons filetés montent vers la ventouse." },
      isolement: { nom: "Robinet d'isolement", en: 'isolation valve', court: "Robinet d'isolement",
        role: "Un robinet à bille sous la ventouse. On le ferme pour démonter ou nettoyer la ventouse sans vider la conduite. En temps normal, il reste ouvert." },
      corps: { nom: 'Corps de fonte', en: 'body', court: 'Corps',
        role: "Une cuve de fonte. En temps normal, elle est pleine d'eau. L'air qui arrive de la conduite monte et se ramasse dans le haut." },
      couvercle: { nom: 'Couvercle', en: 'cover', court: 'Couvercle', role: "Le dessus boulonné du corps. Il porte l'orifice et le support du levier." },
      orifice: { nom: 'Orifice', en: 'orifice', court: 'Orifice',
        role: "Un tout petit trou dans le couvercle. C'est par là que l'air sort. Il est petit pour que le flotteur puisse l'ouvrir même sous pression.", val: 'Diamètre de l’orifice : à valider sur la notice' },
      levier: { nom: 'Levier et bouchon', en: 'lever and seat button', court: 'Levier',
        role: "Un levier articulé sous le couvercle. Il porte un petit bouchon de caoutchouc. Quand le flotteur monte, le bouchon ferme l'orifice. Le levier multiplie la force du flotteur." },
      flotteur: { nom: 'Flotteur', en: 'float', court: 'Flotteur',
        role: "Une boule creuse d'acier inoxydable. Elle flotte sur l'eau du corps. S'il y a de l'air, le niveau baisse et elle descend. Quand l'eau revient, elle remonte." }
    },
    etapes: [
      { titre: 'À quoi elle sert', mode: 'non', cadre: 'tout', hi: ['corps', 'conduite', 'chambre'],
        texte: "L'eau de l'aqueduc contient un peu d'air. Cet air se ramasse aux points hauts de la conduite. Une poche d'air réduit le débit et cause des coups. La ventouse laisse sortir l'air sans laisser sortir l'eau." },
      { titre: 'Les pièces', mode: 'non', cadre: 'ventouse', hi: ['flotteur', 'levier', 'orifice', 'corps', 'isolement'],
        texte: "Un corps de fonte plein d'eau. Dedans, un flotteur pendu à un levier. Le levier porte un petit bouchon, juste sous l'orifice. Dessous, un robinet d'isolement pour l'entretien." },
      { titre: "L'air arrive", mode: 'oui', cadre: 'ventouse', hi: ['flotteur', 'orifice'],
        texte: "L'air monte de la conduite dans le corps. Il prend la place de l'eau : le niveau baisse. Le flotteur descend avec l'eau. Le levier dégage l'orifice et l'air sort." },
      { titre: "L'eau remonte", mode: 'non', cadre: 'ventouse', hi: ['flotteur', 'levier'],
        texte: "Quand l'air est sorti, l'eau remonte dans le corps. Le flotteur remonte avec elle. Le bouchon du levier referme l'orifice. L'eau ne sort pas." },
      { titre: 'Où on la pose', mode: 'non', cadre: 'chambre', hi: ['chambre', 'regard', 'isolement'],
        texte: "Sur les points hauts de la conduite. Dans une chambre, à l'abri du gel. Avec un robinet d'isolement dessous. Une ventouse qui coule a souvent une saleté sur l'orifice : on ferme le robinet et on la nettoie." }
    ]
  });

/*__TEXTES__*/
  CAT.bille.fiches.siegeS = CAT.bille.fiches.siegeE; CAT.papillon.fiches.brideS = CAT.papillon.fiches.brideE;

  /* ============================== ORDRE DU MENU (ajouter l'ancre d'une nouvelle valve ici) ============================== */
  C3.catalogue = CAT;
  C3.ORDRE = ['bille', 'vanne', 'soupape', 'equerre', 'clapet', 'papillon', 'bonhomme', 'opercule', 'prise', 'bornefontaine', 'ventouse'/*__ORDRE__*/];
})(Ventilation3D);
