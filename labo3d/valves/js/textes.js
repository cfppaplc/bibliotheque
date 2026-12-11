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
    if (!d.modes.length && !d.curseur) d.curseur = { nom: 'Ouverture', min: 0, max: 100, pas: d.pas || 5, val: 100, unite: ' %' };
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

  /* ============================== LOT 2 ============================== */
  var ROUGE_T = '#e5402a', GAZ_T = '#f0d75e', EGOUT_T = '#8c7f4e', MIX_T = '#8a5fa8';
  function ouvTxt(o) { return o < .012 ? 'Fermé' : o > .988 ? 'Ouvert en grand' : 'Ouvert à ' + Math.round(o * 100) + ' %'; }

  // ===== VALVE : antigel =====
  function etatAntigel(s) {
    var corps = s.glace > .5 ? "L'eau du corps a gelé : le corps fend" : s.corps > .97 ? 'Corps plein' : s.corps < .03 ? 'Corps vide : rien à geler' : 'Le corps se vide par le raccord';
    return ouvTxt(s.ouv) + ' ; ' + corps + ' ; Débit : ' + s.debit + ' % ; à valider : indicateur qualitatif';
  }
  CAT.antigel = valve({
    nom: "Robinet d'arrosage antigel", sous: "robinet extérieur à l'épreuve du gel", tuyau: 'de cuivre 1/2 po',
    mots: "antigel, robinet extérieur, robinet de jardin, valve à boyau, sillcock, frost-free, brise-vide", menu: 'Le clapet est au chaud, dans la maison',
    vue: [.45, .3, 1], vueCoupe: [.05, .18, 1], etat: etatAntigel,
    options: [{ id: 'boyau', etats: [{ id: 'non', nom: 'Boyau : débranché', titre: 'Aucun boyau sur le raccord' }, { id: 'oui', nom: 'Branché', titre: 'Un boyau est vissé sur le raccord' }, { id: 'hiver', nom: "Laissé l'hiver", titre: "Le boyau est resté branché pendant l'hiver" }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur du mur. Ouvre et ferme avec le curseur, branche ou débranche le boyau. « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps long', en: 'frost-free sillcock body', court: 'Corps',
        role: "Un long tube de laiton qui traverse le mur. Le siège est au bout, dans la maison, au chaud. Dehors, il n'y a que la tête, le brise-vide et le raccord de boyau.", val: 'Longueur 8 à 12 po selon le mur ; entrée 1/2 po ; à valider' },
      tige: { nom: 'Tige et rondelle', en: 'stem and washer', court: 'Tige',
        role: "Une longue tige relie la poignée, dehors, à la rondelle, dedans. En tournant, elle avance et écrase la rondelle sur le siège. Une rondelle usée fait couler le robinet." },
      ecrou: F_ECROU,
      brisevide: { nom: 'Brise-vide', en: 'vacuum breaker', court: 'Brise-vide',
        role: "Un petit clapet sur le dessus de la tête. S'il y a un vide dans la tuyauterie, il laisse entrer l'air. L'eau du boyau ne peut pas être aspirée dans l'eau potable.", val: 'Exigé pour un raccord de boyau ; à valider' },
      boyau: { nom: "Boyau d'arrosage", en: 'garden hose', court: 'Boyau',
        role: "Branché, il garde l'eau dans le corps quand on ferme. En hiver, on le débranche toujours." },
      isolant: { nom: 'Isolant', en: 'insulation', court: 'Isolant', role: "L'isolant, du côté chaud du mur. Le siège du robinet doit être de ce côté-là." },
      solive: { nom: 'Solive de rive et panneau', en: 'rim joist and sheathing', court: 'Solive de rive', role: "Le bois du mur, au-dessus de la fondation. Le corps le traverse par un trou percé avec une petite pente vers l'extérieur." },
      revetement: { nom: 'Revêtement extérieur', en: 'siding', court: 'Revêtement', role: "Le parement du mur. La bride du robinet s'y visse ; on scelle le tour pour que l'eau de pluie n'entre pas." },
      fissure: { nom: 'Fissure de gel', en: 'freeze crack', court: 'Fissure', role: "L'eau qui gèle prend plus de place. Elle fend le corps, souvent dans le mur. Au printemps, on ouvre le robinet et l'eau coule dans le mur." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, boyau: 'oui', hi: ['corps', 'boyau'],
        texte: "C'est le robinet extérieur pour le boyau d'arrosage. Il traverse le mur de la maison. Son clapet est au chaud, à l'intérieur. Il résiste au gel s'il est bien posé et bien utilisé." },
      { titre: 'Les pièces', cadre: 'tout', curseur: 100, boyau: 'non', hi: ['corps', 'tige', 'brisevide', 'ecrou'],
        texte: "Un long corps de laiton traverse le mur. Une longue tige va de la poignée jusqu'à la rondelle, au bout intérieur. Sur la tête, un brise-vide. En bas, le raccord de boyau." },
      { titre: 'Le clapet est au chaud', cadre: 'interieur', curseur: 0, boyau: 'non', hi: ['tige', 'corps', 'isolant'],
        texte: "Fermé, la rondelle s'écrase sur le siège, au bout intérieur. L'eau s'arrête là, dans la partie chauffée de la maison. Le long tube, dans le mur, ne garde pas d'eau sous pression." },
      { titre: 'Fermé : le corps se vide', cadre: 'tout', curseur: 0, boyau: 'non', hi: ['corps'],
        texte: "Le corps penche un peu vers l'extérieur. Quand on ferme, l'eau qui reste dans le tube coule dehors par le raccord. Le corps est vide : il n'y a plus rien à geler." },
      { titre: "Le piège : boyau laissé l'hiver", cadre: 'tout', curseur: 0, boyau: 'hiver', hi: ['boyau', 'fissure'],
        texte: "Si le boyau reste branché, l'eau ne peut pas sortir. Elle reste dans le corps, jusque dans le mur. Elle gèle et fend le corps. On ne le voit qu'au printemps, quand l'eau coule dans le mur ou le sous-sol." },
      { titre: "Ce qu'il faut savoir", cadre: 'tete', curseur: 100, boyau: 'non', hi: ['brisevide', 'revetement'], plus: 'Pente vers l’extérieur ; longueur selon le mur',
        texte: "On choisit la longueur pour que le siège soit du côté chaud du mur. On pose le corps avec une pente vers l'extérieur. Le brise-vide est obligatoire sur un raccord de boyau. À l'automne, on débranche le boyau." }
    ]
  });

  // ===== VALVE : electrovanne =====
  function etatElectro(s) {
    return (s.courant === 'alimente' ? 'Bobine alimentée' : 'Bobine sans courant') + ' ; ' +
      (s.ouv > .97 ? 'Membrane soulevée : ouverte' : s.ouv < .03 ? 'Membrane sur le siège : fermée' : 'La membrane bouge') +
      ' ; Pression sur la membrane : ' + (s.pression > .7 ? 'haute' : s.pression < .3 ? 'basse' : 'moyenne');
  }
  CAT.electrovanne = valve({
    nom: 'Électrovanne', sous: 'valve solénoïde à pilote, 3/4 po', mots: 'électrovanne, valve solénoïde, solenoid valve, valve électrique, valve à pilote',
    menu: "Le courant l'ouvre ; la pression de l'eau fait le travail",
    modes: [{ id: 'coupe', nom: 'Courant : coupé', titre: 'La bobine est sans courant' }, { id: 'alimente', nom: 'Alimenté', titre: 'La bobine reçoit son courant' }],
    modeDefaut: 'coupe', etat: etatElectro, cles: [[BLEU, 'Eau sous pression'], [BLEU_P, 'Eau à basse pression']],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Coupe ou alimente la bobine. « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps de laiton', en: 'body', court: 'Corps',
        role: "L'eau arrive au-dessus de la cloison et passe par le siège pour aller à la sortie. Une flèche sur le corps donne le sens de l'eau.", val: 'Laiton, 3/4 po ; sens de pose obligatoire ; à valider' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège', role: "Un tube qui monte jusque sous la membrane. Membrane posée dessus : l'eau ne passe pas." },
      membrane: { nom: 'Membrane', en: 'diaphragm', court: 'Membrane',
        role: "Une membrane de caoutchouc, serrée sur son pourtour. L'eau d'entrée pousse dessous et dessus. Dessus, la surface est plus grande : tant que la chambre du haut est pleine, la membrane reste fermée." },
      pilote: { nom: 'Orifice pilote et trou de purge', en: 'pilot orifice and bleed hole', court: 'Orifice pilote',
        role: "Au centre, l'orifice pilote vide la chambre du haut vers la sortie. Sur le côté, un tout petit trou de purge la remplit lentement. Un trou de purge bouché empêche la valve de bien fermer." },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "Il ferme le dessus et forme la chambre au-dessus de la membrane. Il porte le tube du plongeur." },
      tube: { nom: 'Tube du plongeur', en: 'plunger tube', court: 'Tube', role: "Un tube d'acier inoxydable étanche. Le plongeur glisse dedans ; la bobine est enfilée dessus, au sec." },
      plongeur: { nom: 'Plongeur', en: 'plunger', court: 'Plongeur', role: "Une pièce d'acier qui ferme l'orifice pilote avec son bout de caoutchouc. Le champ de la bobine le tire vers le haut." },
      ressort: { nom: 'Ressort', en: 'spring', court: 'Ressort', role: "Il pousse le plongeur vers le bas. Sans courant, il garde l'orifice pilote fermé : la valve est normalement fermée." },
      bobine: { nom: 'Bobine et fils', en: 'coil and leads', court: 'Bobine',
        role: "Un fil de cuivre enroulé. Avec du courant, elle devient un aimant et tire le plongeur. On vérifie la tension sur l'étiquette avant de brancher.", val: 'Exemple : 24 V c.a. ; à valider sur la plaque' }
    },
    etapes: [
      { titre: 'À quoi elle sert', mode: 'coupe', cadre: 'tout', hi: ['corps', 'bobine'],
        texte: "L'électrovanne ouvre ou ferme l'eau avec un signal électrique. On la trouve sur les arrosages automatiques, les adoucisseurs, les machines et les appareils de chauffage. Un thermostat, une minuterie ou un détecteur de fuite la commande." },
      { titre: 'Les pièces', mode: 'coupe', cadre: 'valve', hi: ['membrane', 'siege', 'plongeur', 'bobine', 'pilote'],
        texte: "En bas, le corps, le siège et la membrane. Au centre de la membrane, l'orifice pilote. Au-dessus, le plongeur dans son tube, avec son ressort. Autour du tube, la bobine." },
      { titre: 'Sans courant : fermée', mode: 'coupe', cadre: 'pilote', hi: ['ressort', 'plongeur', 'membrane'],
        texte: "Le ressort pousse le plongeur sur l'orifice pilote. La chambre au-dessus de la membrane se remplit par le trou de purge. La pression y est la même qu'à l'entrée, sur une plus grande surface. La membrane reste plaquée sur le siège." },
      { titre: 'Avec courant : le pilote s’ouvre', mode: 'alimente', cadre: 'pilote', hi: ['bobine', 'plongeur', 'pilote'],
        texte: "La bobine tire le plongeur vers le haut. L'orifice pilote s'ouvre. La chambre du haut se vide vers la sortie, plus vite que le trou de purge la remplit. La pression au-dessus de la membrane chute." },
      { titre: 'La membrane se soulève', mode: 'alimente', cadre: 'coeur', hi: ['membrane', 'siege'],
        texte: "L'eau d'entrée pousse la membrane vers le haut. Le siège se découvre et l'eau passe. C'est la pression de l'eau qui fait le travail : la bobine ne tire qu'un petit plongeur." },
      { titre: "Ce qu'il faut savoir", mode: 'coupe', cadre: 'valve', hi: ['corps', 'pilote'], plus: 'Pression minimale d’ouverture : environ 5 lb/po² (35 kPa)',
        texte: "Ce modèle est normalement fermé. Le sens de pose est obligatoire : la flèche suit le sens de l'eau. Une valve à pilote a besoin d'un peu de pression pour ouvrir. Le sable bouche le trou de purge : on pose une crépine avant." }
    ]
  });

  // ===== VALVE : mitigeur =====
  function etatMitigeur(s) {
    if (s.froid === 'coupee') return "Eau froide coupée ; le tiroir ferme l'eau chaude ; le débit s'arrête (antibrûlure) ; à valider";
    return 'Eau chaude ' + Math.round(s.valeur) + ' °C ; eau froide 10 °C ; sortie ' + Math.round(s.sortie) + ' °C ; réglage ' + s.reglage + ' °C ; à valider : valeurs d’exemple';
  }
  CAT.mitigeur = valve({
    nom: 'Mitigeur thermostatique', sous: 'robinet mélangeur thermostatique, sortie du chauffe-eau',
    mots: 'mitigeur, mélangeur thermostatique, valve mélangeuse, valve thermostatique, mixing valve, antibrûlure, anti-brûlure',
    menu: "Il garde l'eau des robinets à la même température",
    modes: [{ id: 'normale', nom: 'Eau froide : normale', titre: "L'eau froide arrive normalement" }, { id: 'coupee', nom: 'Coupée', titre: "L'eau froide est coupée" }],
    modeDefaut: 'normale', etat: etatMitigeur,
    options: [{ id: 'reglage', etats: [{ id: '40', nom: 'Réglage : 40', titre: 'Sortie réglée à 40 °C' }, { id: '49', nom: '49', titre: 'Sortie réglée à 49 °C' }, { id: '60', nom: '60 °C', titre: 'Sortie réglée à 60 °C' }] }],
    curseur: { nom: 'Eau chaude', min: 50, max: 75, pas: 1, val: 65, unite: ' °C' },
    cles: [[ROUGE_T, 'Eau chaude'], [BLEU, 'Eau froide'], [MIX_T, 'Eau mitigée']],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Change l'eau chaude qui arrive, le réglage, ou coupe l'eau froide. « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps en T', en: 'body', court: 'Corps',
        role: "Trois raccords : eau chaude, eau froide et eau mitigée. Les entrées sont marquées sur le corps : on ne les inverse pas.", val: 'Laiton, 3/4 po ; à valider' },
      tuyauC: { nom: 'Eau chaude', en: 'hot water inlet', court: 'Eau chaude', role: "L'eau qui vient du chauffe-eau, à la température de la cuve." },
      tuyauF: { nom: 'Eau froide', en: 'cold water inlet', court: 'Eau froide', role: "L'eau froide du réseau, prise avant le chauffe-eau." },
      tuyauM: { nom: 'Eau mitigée', en: 'mixed water outlet', court: 'Eau mitigée', role: "L'eau qui part vers les robinets et les douches, à la température réglée." },
      cage: { nom: 'Cage et fenêtres', en: 'cage with ports', court: 'Cage', role: "Un tube percé de deux rangées de fenêtres : eau chaude en bas, eau froide en haut. Des collets séparent l'arrivée du chaud de celle du froid." },
      tiroir: { nom: 'Tiroir', en: 'shuttle', court: 'Tiroir',
        role: "Un manchon qui glisse dans la cage. En descendant, il couvre les fenêtres d'eau chaude et découvre celles d'eau froide. En montant, c'est l'inverse." },
      element: { nom: 'Élément thermostatique', en: 'wax thermostatic element', court: 'Élément à cire',
        role: "Une capsule remplie de cire, dans l'eau mitigée. La cire gonfle quand l'eau chauffe. L'élément pousse alors le tiroir vers le bas : moins d'eau chaude, plus d'eau froide." },
      ressort: { nom: 'Ressort de rappel', en: 'return spring', court: 'Ressort', role: "Il pousse le tiroir vers le haut quand la cire refroidit." },
      reglage: { nom: 'Vis de réglage et piston', en: 'adjusting screw and piston', court: 'Vis de réglage', role: "Le piston de l'élément s'appuie sur cette vis. En la tournant, on change la température à laquelle le tiroir s'équilibre." },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "Il ferme le dessus du corps et tient la cartouche." },
      bouton: { nom: 'Bouton gradué', en: 'adjusting knob', court: 'Bouton', role: "On le tourne pour choisir la température de sortie. On règle avec un thermomètre au robinet le plus proche.", val: 'Plage d’exemple 40 à 60 °C ; à valider sur la notice' },
      capuchon: { nom: 'Capuchon de verrouillage', en: 'locking cap', court: 'Capuchon', role: "Une fois réglé, on le remet : il empêche de changer le réglage par erreur." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 65, reglage: 49, mode: 'normale', hi: ['corps', 'tuyauC', 'tuyauF', 'tuyauM'], plus: 'Cuve à 60 °C ; robinets à 49 °C au plus',
        texte: "On garde l'eau de la cuve chaude, autour de 60 °C, pour empêcher les bactéries comme la légionelle. Mais à cette température, l'eau brûle la peau en quelques secondes. Le mitigeur mélange l'eau chaude et l'eau froide. Les robinets reçoivent une eau plus tiède, autour de 49 °C." },
      { titre: 'Les pièces', cadre: 'corps', curseur: 65, reglage: 49, mode: 'normale', hi: ['cage', 'tiroir', 'element', 'ressort', 'bouton'],
        texte: "Le corps a trois raccords. Dedans, une cage percée de fenêtres et un tiroir qui glisse. Sous le tiroir, l'élément à cire. Un ressort, une vis de réglage, le bouton et son capuchon." },
      { titre: "L'élément thermostatique", cadre: 'coeur', curseur: 65, reglage: 49, mode: 'normale', hi: ['element', 'tiroir'],
        texte: "L'élément baigne dans l'eau mitigée. Si elle devient trop chaude, la cire gonfle et pousse le tiroir vers le bas. Le tiroir couvre l'eau chaude et découvre l'eau froide. Le mélange revient au réglage." },
      { titre: "L'eau chaude change", cadre: 'corps', curseur: 75, reglage: 49, mode: 'normale', hi: ['tiroir', 'tuyauM'],
        texte: "Glisse le curseur « Eau chaude ». Le tiroir se déplace tout seul. La sortie reste au réglage. C'est la même chose quand la pression change parce que quelqu'un tire une chasse d'eau." },
      { titre: "Coupure d'eau froide", cadre: 'coeur', curseur: 65, reglage: 49, mode: 'coupee', hi: ['tiroir', 'element'],
        texte: "Sans eau froide, le mélange devient vite trop chaud. La cire gonfle au maximum et le tiroir ferme l'eau chaude. Le débit s'arrête au lieu d'envoyer de l'eau brûlante. Tous les modèles ne le font pas : on vérifie la notice." },
      { titre: 'Régler et poser', cadre: 'tout', curseur: 65, reglage: 49, mode: 'normale', hi: ['bouton', 'capuchon', 'corps'], plus: 'Réglage au robinet avec un thermomètre',
        texte: "On respecte les entrées chaud et froid marquées sur le corps. On ajoute des clapets antiretour si la notice le demande. On règle avec un thermomètre au robinet le plus proche. Puis on remet le capuchon." }
    ]
  });

  // ===== VALVE : equilibrage =====
  function etatEquil(s) {
    var t = s.tours.toFixed(1).replace('.', ',');
    return 'Préréglage : ' + t + ' tours ; Débit : ' + s.lmin.toFixed(1).replace('.', ',') + ' L/min ; Écart entre les prises : ' + s.dp.toFixed(1).replace('.', ',') + ' kPa ; à valider : valeurs d’exemple';
  }
  CAT.equilibrage = valve({
    nom: "Robinet d'équilibrage", sous: 'vanne de réglage de débit, chauffage hydronique', tuyau: 'de cuivre 3/4 po',
    mots: "robinet d'équilibrage, valve d'équilibrage, balancing valve, circuit setter, vanne de réglage, prises P/T, Pete's plug",
    menu: 'On règle le débit de chaque boucle de chauffage', etat: etatEquil,
    curseur: { nom: 'Préréglage', min: 0, max: 100, pas: 2.5, val: 60, unite: '', format: function (v) { return (v * .04).toFixed(1).replace('.', ',') + ' t'; } },
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un corps à cloison en S, comme un robinet à soupape. Une flèche donne le sens de l'eau.", val: 'Laiton, 3/4 po ; à valider' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège', role: "L'ouverture ronde de la cloison. Le pointeau s'y enfonce plus ou moins." },
      pointeau: { nom: 'Pointeau', en: 'needle plug', court: 'Pointeau',
        role: "Un obturateur en forme de cône. Comme il est conique, chaque tour change le débit un peu à la fois. C'est ce qui permet un réglage fin." },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "La tige y est vissée : en tournant, elle monte ou descend." },
      garniture: F_GARNITURE, ecrou: F_ECROU,
      tige: { nom: 'Tige montante', en: 'rising stem', court: 'Tige', role: "Elle relie le bouton au pointeau et monte quand on ouvre." },
      bouton: { nom: 'Bouton gradué', en: 'memory handwheel', court: 'Bouton gradué',
        role: "Les chiffres donnent les dixièmes de tour. On note le réglage. Une vis de butée, sous le capuchon, garde la mémoire : on peut fermer puis rouvrir au même réglage.", val: '4 tours de fermé à ouvert dans le dessin ; à valider' },
      index: { nom: 'Repère', en: 'index mark', court: 'Repère', role: "Le trait fixe en face duquel on lit le bouton gradué." },
      prises: { nom: 'Prises de pression P/T', en: "pressure ports (Pete's plugs)", court: 'Prises P/T',
        role: "Une prise avant, une prise après le pointeau. Chacune a un bouchon et un noyau de caoutchouc. On y enfonce les aiguilles du manomètre différentiel." },
      vidange: { nom: 'Robinet de vidange', en: 'drain valve', court: 'Vidange', role: "Il sert à vider ou à purger la boucle." }
    },
    etapes: [
      { titre: 'Pourquoi équilibrer', cadre: 'tout', curseur: 100, hi: ['corps', 'bouton'],
        texte: "L'eau de chauffage prend toujours le chemin le plus facile. La boucle la plus courte reçoit trop d'eau ; la plus longue, pas assez. Une pièce reste froide. On pose un robinet d'équilibrage sur chaque boucle pour donner à chacune son débit." },
      { titre: 'Lire la courbe', cadre: 'valve', curseur: 60, hi: ['bouton', 'prises'], plus: 'Courbe ou tableau du fabricant',
        texte: "Le fabricant donne une courbe pour chaque réglage. On cherche le débit voulu pour la boucle. La courbe donne le nombre de tours à régler, selon l'écart de pression." },
      { titre: 'Régler', cadre: 'coeur', curseur: 40, hi: ['pointeau', 'bouton', 'index'],
        texte: "On tourne le bouton jusqu'au nombre de tours trouvé. Le pointeau monte ou descend dans le siège. Moins de tours : moins de débit et plus d'écart de pression." },
      { titre: 'Verrouiller', cadre: 'valve', curseur: 40, hi: ['bouton', 'tige'],
        texte: "On note le réglage sur l'étiquette. On bloque la vis de butée sous le capuchon. On peut fermer le robinet pour un entretien, puis le rouvrir au même réglage." },
      { titre: 'Mesurer', cadre: 'prises', curseur: 40, hi: ['prises', 'vidange'],
        texte: "On pique les aiguilles du manomètre différentiel dans les deux prises. L'écart de pression et le réglage donnent le débit réel. On ajuste si le débit ne correspond pas." }
    ]
  });

  // ===== VALVE : gaz =====
  function etatGaz(s) { return s.ouv > .97 ? 'Poignée le long du tuyau : ouvert' : s.ouv < .03 ? 'Poignée en travers du tuyau : fermé' : 'Le boisseau tourne : un quart de tour'; }
  CAT.gaz = valve({
    nom: 'Robinet de gaz', sous: 'robinet à tournant conique, quart de tour', tuyau: "d'acier noir 1/2 po",
    mots: 'robinet de gaz, valve de gaz, robinet d’arrêt de gaz, gas cock, plug valve, tournant conique, boisseau', menu: 'Poignée le long du tuyau : le gaz passe', vue: [.5, .5, 1], vueCoupe: [.3, .55, 1],
    modes: [{ id: 'ouvert', nom: 'Robinet : ouvert', titre: 'Poignée le long du tuyau' }, { id: 'ferme', nom: 'Fermé', titre: 'Poignée en travers du tuyau' }],
    modeDefaut: 'ouvert', etat: etatGaz, cles: [[GAZ_T, 'Gaz']],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre le boisseau. Ouvre ou ferme le robinet. « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un corps de laiton taraudé, vissé sur le tuyau de gaz. Il est fait pour le gaz : on ne le remplace pas par un robinet d'eau.", val: 'Homologué pour le gaz ; à valider' },
      boisseau: { nom: 'Boisseau conique', en: 'tapered plug', court: 'Boisseau',
        role: "Une pièce en cône, percée d'un canal. Le cône s'appuie dans le corps et fait l'étanchéité. Canal aligné : le gaz passe. Canal en travers : le gaz est arrêté." },
      poignee: { nom: 'Poignée plate', en: 'lever handle', court: 'Poignée',
        role: "Un quart de tour, jusqu'à la butée. Le long du tuyau : ouvert. En travers : fermé. Le trou au bout sert à cadenasser le robinet fermé pendant les travaux." }
    },
    etapes: [
      { titre: 'Repérer un robinet de gaz', mode: 'ouvert', cadre: 'tout', hi: ['corps', 'poignee'],
        texte: "On le trouve sur la conduite de gaz, au compteur et avant chaque appareil. Le tuyau est souvent en acier noir ou jaune. La poignée est plate et tourne d'un quart de tour." },
      { titre: 'Ouvert ou fermé', mode: 'ferme', cadre: 'coeur', hi: ['poignee', 'boisseau'],
        texte: "Poignée le long du tuyau : le canal du boisseau est aligné, le gaz passe. Poignée en travers : le canal est en travers, le gaz est arrêté. On le voit d'un coup d'œil." },
      { titre: "Le robinet d'appareil", mode: 'ouvert', cadre: 'tout', hi: ['corps'],
        texte: "Chaque appareil au gaz a son robinet tout près : cuisinière, chauffe-eau, générateur d'air chaud. On le ferme avant de débrancher l'appareil. Le raccord de l'appareil se fait après ce robinet." },
      { titre: 'Ne jamais forcer', mode: 'ouvert', cadre: 'coeur', hi: ['boisseau', 'poignee'],
        texte: "Un robinet dur ne se force pas avec une clé ou un tuyau de rallonge. Le boisseau pourrait se fissurer ou se dérégler. On ne graisse pas avec n'importe quoi : un robinet qui accroche se remplace par une personne qualifiée." },
      { titre: "Vérifier l'étanchéité", mode: 'ouvert', cadre: 'tout', hi: ['corps', 'tuyauE', 'tuyauS'], plus: 'Travail réservé aux personnes qualifiées',
        texte: "Après un travail, on vérifie les raccords à l'eau savonneuse : des bulles montrent une fuite. Jamais de flamme. S'il y a une odeur de gaz, on sort du bâtiment et on appelle le distributeur ou le 911." }
    ]
  });

  // ===== VALVE : flotteur =====
  function etatFlotteur(s) {
    if (s.phase === 'chasse') return 'La soupape de chasse est ouverte ; le réservoir se vide';
    return (s.ouv > .02 ? 'Robinet ouvert ; le réservoir se remplit' : 'Robinet fermé ; niveau atteint') + ' ; niveau ' + Math.round(s.niveau) + ' mm ; réglage ' + Math.round(s.valeur) + ' mm ; à valider';
  }
  CAT.flotteur = valve({
    nom: 'Robinet de remplissage', sous: 'robinet à flotteur de toilette, à coupelle',
    mots: 'robinet à flotteur, robinet de remplissage, flotteur de toilette, ballcock, fill valve, coupelle, trop-plein',
    menu: "Il remplit le réservoir et s'arrête au bon niveau", vue: [.4, .35, 1], vueCoupe: [.05, .16, 1],
    modes: [{ id: 'plein', nom: 'Réservoir : plein', titre: 'Le réservoir est plein' }, { id: 'vide', nom: 'Se vide', titre: 'On tire la chasse : le réservoir se vide' }],
    modeDefaut: 'plein', etat: etatFlotteur, curseur: { nom: 'Niveau réglé', min: 100, max: 145, pas: 5, val: 130, unite: ' mm' },
    cles: [[BLEU, 'Eau']],
    aide: "Touche un composant pour afficher sa fiche. « Se vide » tire la chasse. Le curseur change le niveau réglé. « Suivant » lance les étapes.",
    fiches: {
      reservoir: { nom: 'Réservoir (coupé, transparent)', en: 'toilet tank', court: 'Réservoir', role: "Le réservoir de la toilette, dessiné transparent pour voir dedans." },
      base: { nom: 'Base et joint', en: 'shank and cone washer', court: 'Base',
        role: "La base traverse le fond du réservoir. Le joint conique, dedans, fait l'étanchéité. L'eau arrive par le centre de la base.",
        val: "Autrefois : le robinet à bras et à boule (flotteur au bout d'une tige). Même principe, plus encombrant et plus bruyant" },
      ecrouB: { nom: 'Écrou de blocage', en: 'lock nut', court: 'Écrou de blocage', role: "Sous le réservoir, il serre la base contre le fond. On le serre à la main, plus un petit tour : la porcelaine casse si on force." },
      alimentation: { nom: "Raccord d'alimentation", en: 'supply connection', court: 'Alimentation', role: "Le flexible qui vient du robinet d'arrêt d'équerre, sous la toilette." },
      colonne: { nom: "Colonne d'alimentation", en: 'supply riser', court: 'Colonne', role: "Le tube du centre. L'eau monte par là jusqu'au joint de tête." },
      tour: { nom: 'Tour réglable', en: 'adjustable body', court: 'Tour',
        role: "Le corps du robinet. On ajuste sa hauteur. L'eau redescend entre la colonne et la tour et sort par les fenêtres du bas, sans bruit.", val: 'Repère CL au moins 1 po (25 mm) au-dessus du trop-plein ; à valider' },
      tete: { nom: 'Tête (capuchon)', en: 'cap', court: 'Tête', role: "Le capuchon du dessus. Il contient le joint et porte le levier. Il a son propre brise-vide." },
      joint: { nom: 'Joint de tête', en: 'cap seal', court: 'Joint de tête', role: "Un disque de caoutchouc posé sur le haut de la colonne. Soulevé, l'eau passe. Usé ou sale, l'eau coule sans arrêt." },
      levier: { nom: 'Levier', en: 'lever arm', court: 'Levier', role: "Il relie la tige de réglage au joint. Un petit mouvement de la tige suffit à ouvrir ou fermer." },
      tige: { nom: 'Tige de réglage et agrafe', en: 'adjustment rod and clip', court: 'Tige de réglage',
        role: "La coupelle tire sur la tige par l'agrafe. On déplace l'agrafe pour régler le niveau d'eau." },
      coupelle: { nom: 'Coupelle-flotteur', en: 'float cup', court: 'Coupelle', role: "Une coupelle qui flotte autour de la tour. Elle descend avec l'eau et ouvre le robinet ; elle remonte et le ferme." },
      remplissage: { nom: 'Tube de remplissage', en: 'refill tube', court: 'Tube de remplissage',
        role: "Il envoie un peu d'eau dans le trop-plein pour remplir la cuvette. Son bout reste AU-DESSUS du trop-plein, tenu par une agrafe : c'est la garde d'air." },
      tropplein: { nom: 'Trop-plein', en: 'overflow tube', court: 'Trop-plein', role: "Si le robinet ne ferme plus, l'eau déborde par ce tube vers la cuvette au lieu de déborder sur le plancher." },
      chasse: { nom: 'Soupape de chasse', en: 'flush valve', court: 'Soupape de chasse', role: "L'ouverture du fond par où l'eau part vers la cuvette." },
      clapet: { nom: 'Clapet de chasse', en: 'flapper', court: 'Clapet', role: "Un clapet de caoutchouc. La chaînette de la manette le soulève ; il retombe quand le réservoir est vide." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'plein', cadre: 'tout', curseur: 130, hi: ['tour', 'coupelle', 'tropplein'],
        texte: "Après chaque chasse, ce robinet remplit le réservoir. Il s'arrête tout seul au bon niveau. Il envoie aussi un peu d'eau dans le trop-plein pour remplir la cuvette." },
      { titre: 'Les pièces', mode: 'plein', cadre: 'robinet', curseur: 130, hi: ['base', 'tour', 'coupelle', 'tige', 'tete', 'joint'],
        texte: "La base traverse le fond avec son joint et son écrou. La tour porte la coupelle-flotteur. La tige de réglage relie la coupelle au levier. Dans la tête, le joint ferme le haut de la colonne." },
      { titre: 'Le réservoir se vide', mode: 'vide', cadre: 'tout', curseur: 130, hi: ['clapet', 'coupelle', 'joint'],
        texte: "On tire la chasse : le clapet se soulève et l'eau part. La coupelle descend avec l'eau. Elle tire la tige ; le levier soulève le joint de tête. L'eau commence à entrer." },
      { titre: 'Ça remplit, puis ça ferme', mode: 'vide', cadre: 'robinet', curseur: 130, hi: ['coupelle', 'remplissage', 'joint'],
        texte: "Le clapet retombe et le réservoir se remplit. Le tube de remplissage verse dans le trop-plein pour la cuvette. La coupelle remonte avec l'eau. Au niveau réglé, le joint ferme." },
      { titre: "Régler et garde d'air", mode: 'plein', cadre: 'tete', curseur: 130, hi: ['tige', 'remplissage', 'tour'], plus: 'Repère CL au moins 1 po au-dessus du trop-plein',
        texte: "On déplace l'agrafe sur la tige pour changer le niveau. L'eau doit rester sous le haut du trop-plein. Le repère CL de la tour doit être plus haut que le trop-plein. Le tube de remplissage ne trempe jamais dans l'eau : on le tient au-dessus avec son agrafe." }
    ]
  });

  // ===== VALVE : clapetegout =====
  var EGOUT_G = 'Égout';
  function etatClapetEgout(s) {
    if (s.egout === 'refoulement') return s.plein > .9 ? "Clapet fermé ; l'égout ne monte plus ; la maison ne peut plus évacuer" : "L'égout remonte ; le clapet se ferme";
    return s.battant > 20 ? "Clapet ouvert ; l'eau de la maison sort" : 'Clapet au repos';
  }
  CAT.clapetegout = valve({
    nom: "Clapet antiretour d'égout", sous: 'clapet antirefoulement, drain de bâtiment 4 po', groupe: EGOUT_G,
    mots: "clapet antiretour, clapet antirefoulement, clapet de refoulement, backwater valve, refoulement d'égout, sous-sol inondé",
    menu: "Il empêche l'égout de la rue de remonter dans le sous-sol", vue: [.5, .34, 1], vueCoupe: [.04, .14, 1],
    modes: [{ id: 'normal', nom: 'Égout : normal', titre: "L'eau de la maison s'en va vers la rue" }, { id: 'refoulement', nom: 'Refoulement', titre: "L'égout de la rue remonte vers la maison" }],
    modeDefaut: 'normal', etat: etatClapetEgout, cles: [[EGOUT_T, 'Eaux usées']],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre ce qu'il y a sous la dalle. Fais refouler l'égout de la rue. « Suivant » lance les étapes.",
    fiches: {
      sol: F_SOL,
      dalle: { nom: 'Dalle du sous-sol', en: 'basement slab', court: 'Dalle', role: "Le plancher de béton du sous-sol. Le clapet est dessous ; on y accède par le couvercle." },
      fondation: { nom: 'Mur de fondation', en: 'foundation wall', court: 'Fondation', role: "Le drain le traverse pour rejoindre l'égout municipal, sous la rue." },
      tuyauE: { nom: 'Drain de bâtiment', en: 'building drain', court: 'Drain de bâtiment', role: "Le gros tuyau sous la dalle qui ramasse les eaux usées de la maison. Il a une pente vers la rue.", val: 'ABS 4 po dans le dessin ; à valider' },
      avaloir: { nom: 'Avaloir de sol', en: 'floor drain', court: 'Avaloir', role: "Un drain dans le plancher du sous-sol. C'est souvent par là que l'égout remonte quand il n'y a pas de clapet." },
      corps: { nom: 'Boîtier du clapet', en: 'backwater valve body', court: 'Boîtier', role: "Un boîtier d'ABS posé dans le drain, avec une chambre pour le battant. Une flèche sur le boîtier donne le sens de l'eau." },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège', role: "L'anneau sur lequel le battant s'appuie. Un dépôt ou un débris sur le siège empêche le clapet de fermer." },
      battant: { nom: 'Battant', en: 'flapper', court: 'Battant',
        role: "Un disque articulé en haut, avec un joint de caoutchouc. L'eau de la maison le pousse et passe. L'eau qui revient de la rue le plaque sur son siège. Il existe aussi des modèles à flotteur." },
      colonne: { nom: "Colonne d'accès", en: 'access riser', court: "Colonne d'accès", role: "Un tube qui monte du boîtier jusqu'à la dalle. On passe par là pour nettoyer le clapet." },
      couvercle: { nom: 'Couvercle vissé', en: 'access cap', court: 'Couvercle', role: "Le bouchon étanche de la colonne, au niveau du plancher. On le dévisse pour l'entretien." },
      regard: { nom: 'Plaque de finition', en: 'cover plate', court: 'Plaque', role: "La plaque autour du couvercle, sur la dalle. Elle doit rester visible et dégagée." },
      tuyauS: { nom: "Vers l'égout municipal", en: 'to the city sewer', court: 'Vers la rue', role: "Le drain continue sous la fondation jusqu'à l'égout de la rue." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'normal', cadre: 'tout', hi: ['corps', 'tuyauE', 'tuyauS'],
        texte: "Pendant un gros orage, l'égout municipal peut se remplir. Les eaux d'égout remontent alors par le drain du bâtiment. Sans clapet, elles sortent par l'avaloir de sol et inondent le sous-sol. Le clapet antiretour les arrête." },
      { titre: 'Les pièces', mode: 'normal', cadre: 'valve', hi: ['corps', 'siege', 'battant', 'colonne', 'couvercle'],
        texte: "Un boîtier d'ABS est posé dans le drain, sous la dalle. Dedans, un battant articulé et son siège. Une colonne monte jusqu'au plancher, avec un couvercle vissé." },
      { titre: 'Égout normal', mode: 'normal', cadre: 'coeur', hi: ['battant'],
        texte: "L'eau de la maison coule au fond du drain vers la rue. Elle pousse le battant et passe dessous. Le battant retombe quand l'eau ne coule plus." },
      { titre: 'Refoulement de la rue', mode: 'refoulement', cadre: 'coeur', hi: ['battant', 'siege'],
        texte: "L'égout de la rue remonte et remplit le drain jusqu'au clapet. L'eau pousse le battant contre son siège. Le battant ferme : l'eau d'égout reste du côté de la rue." },
      { titre: 'Le risque', mode: 'refoulement', cadre: 'tout', hi: ['tuyauE', 'avaloir'],
        texte: "Pendant un refoulement, le clapet est fermé dans les deux sens. L'eau de la maison ne peut plus sortir. Si on lave, on tire une chasse ou si une pompe se vide, l'eau monte dans la maison. On évite d'utiliser l'eau pendant un refoulement." },
      { titre: 'Position et entretien', mode: 'normal', cadre: 'valve', hi: ['couvercle', 'regard', 'avaloir'], plus: 'Position et exigences selon la municipalité',
        texte: "On le pose après tous les appareils du sous-sol, avec le couvercle toujours accessible. On l'ouvre une ou deux fois par année pour le nettoyer et vérifier le battant. Beaucoup de municipalités l'exigent ; les règles changent d'une ville à l'autre." }
    ]
  });

  /* ============================== LOT 3 ============================== */
  var CLAPETS = 'Clapets';
  var SENS = [{ id: 'normal', nom: "Sens de l'eau : normal", titre: "L'eau arrive du bon côté" }, { id: 'retour', nom: 'Retour', titre: "L'eau veut revenir en arrière" }];
  var DEBIT = { nom: 'Débit', min: 0, max: 100, pas: 5, val: 60, unite: ' %' };
  function etatClapet3(s) {
    if (s.sens === 'retour') return s.ouv < .03 ? "Clapet fermé ; l'eau ne revient pas" : 'Le clapet se ferme';
    return s.ouv < .03 ? 'Clapet fermé ; aucun débit' : 'Clapet ouvert à ' + Math.round(s.ouv * 100) + ' % ; débit ' + s.debit + ' %';
  }
  var AIDE_CL = "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Change le débit, ou fais revenir l'eau avec « Retour ». « Suivant » lance les étapes.";
  function clapet(d) { d.groupe = CLAPETS; d.coupeDefaut = false; d.modes = d.modes || SENS; d.modeDefaut = d.modeDefaut || 'normal'; d.curseur = d.curseur || DEBIT; d.etat = d.etat || etatClapet3; d.aide = d.aide || AIDE_CL; return valve(d); }

  // ===== VALVE : clapetressort =====
  CAT.clapetressort = clapet({
    nom: 'Clapet de retenue à ressort', sous: 'clapet antiretour en ligne, 3/4 po', mots: 'clapet à ressort, check valve, clapet en ligne, clapet antiretour, spring check',
    menu: 'Un ressort le referme : il se pose dans tous les sens',
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un corps de bronze en ligne, à souder. Une flèche sur le corps donne le sens de l'eau.", val: 'Bronze, 3/4 po ; à valider' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège', role: "La bague sur laquelle le clapet s'appuie. Un débris sur le siège fait fuir le clapet." },
      clapet: { nom: 'Clapet et tige', en: 'poppet and stem', court: 'Clapet', role: "Un disque avec une face de caoutchouc, au bout d'une tige. L'eau le pousse et le décolle du siège." },
      guide: { nom: 'Guide (araignée)', en: 'stem guide', court: 'Guide', role: "Il garde la tige bien centrée. Le clapet retombe toujours droit sur son siège." },
      ressort: { nom: 'Ressort', en: 'spring', court: 'Ressort', role: "Il pousse le clapet contre le siège. Il faut un peu de pression pour l'ouvrir. Dès que l'eau ralentit, il referme le clapet." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'normal', curseur: 60, cadre: 'tout', hi: ['corps'],
        texte: "Il laisse passer l'eau dans un seul sens. Un ressort le referme dès que l'eau ralentit. On le trouve sur les pompes, les boucles d'eau chaude et les appareils." },
      { titre: 'Les pièces', mode: 'normal', curseur: 60, cadre: 'coeur', hi: ['siege', 'clapet', 'guide', 'ressort'],
        texte: "Un siège, un clapet à face de caoutchouc, une tige guidée et un ressort d'acier inoxydable. Tout est dans le passage, en ligne." },
      { titre: "Plus de débit, plus d'ouverture", mode: 'normal', curseur: 100, cadre: 'coeur', hi: ['clapet', 'ressort'],
        texte: "Glisse le curseur « Débit ». Plus l'eau coule, plus elle pousse le clapet contre le ressort. À petit débit, il s'ouvre à peine." },
      { titre: 'Retour : il ferme', mode: 'retour', curseur: 60, cadre: 'coeur', hi: ['clapet', 'siege'],
        texte: "Quand l'eau veut revenir, le ressort a déjà commencé à fermer. Le clapet se plaque sur le siège avant que l'eau prenne de la vitesse." },
      { titre: 'Comparé au battant', mode: 'normal', curseur: 60, cadre: 'tout', hi: ['ressort', 'corps'], plus: 'Comparaison qualitative',
        texte: "Grâce au ressort, il se pose dans tous les sens, même à la verticale descendante. Il ferme plus vite qu'un clapet à battant et cause moins de coups de bélier. En échange, il freine un peu plus l'eau." }
    ]
  });

  // ===== VALVE : clapetbille =====
  CAT.clapetbille = clapet({
    nom: 'Clapet à bille', sous: 'clapet antiretour à bille, eaux usées et pompes', mots: 'clapet à bille, ball check valve, clapet de pompe, pompe de puisard, eaux usées',
    menu: "Une bille de caoutchouc roule hors du passage", vueCoupe: [.06, .2, 1],
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un corps de fonte avec une chambre assez grande pour que la bille s'écarte. Une flèche donne le sens de l'eau.", val: 'Fonte ; à valider' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège', role: "L'anneau de l'entrée. La bille s'y appuie au retour." },
      bille: { nom: 'Bille', en: 'ball', court: 'Bille', role: "Une bille de caoutchouc, souvent avec un cœur lourd. L'eau la pousse vers le haut, hors du passage. Au retour, elle retombe sur le siège. Rien ne s'accroche : bon pour les eaux chargées." },
      bouchon: { nom: 'Bouchon de visite', en: 'access cap', court: 'Bouchon', role: "On le dévisse pour sortir la bille ou un débris, sans défaire la tuyauterie." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'normal', curseur: 60, cadre: 'tout', hi: ['corps'],
        texte: "Il empêche l'eau de redescendre dans une pompe. On le trouve sur les pompes de puisard et les pompes d'eaux usées. Il n'a ni ressort ni axe : rien ne s'accroche aux débris." },
      { titre: 'Les pièces', mode: 'normal', curseur: 60, cadre: 'coeur', hi: ['siege', 'bille', 'bouchon'],
        texte: "Une chambre, un siège à l'entrée, une bille de caoutchouc et un bouchon de visite sur le dessus." },
      { titre: "L'eau coule", mode: 'normal', curseur: 100, cadre: 'coeur', hi: ['bille'],
        texte: "L'eau pousse la bille, qui roule vers le haut de la chambre. Le passage du bas se libère et l'eau passe dessous." },
      { titre: 'Retour : la bille retombe', mode: 'retour', curseur: 60, cadre: 'coeur', hi: ['bille', 'siege'],
        texte: "Quand la pompe arrête, l'eau veut redescendre. La bille retombe sur le siège et bouche l'entrée." },
      { titre: 'Pose et entretien', mode: 'normal', curseur: 60, cadre: 'tout', hi: ['bouchon', 'corps'], plus: 'Sens de pose selon la notice',
        texte: "On respecte la flèche. On le pose là où on peut ouvrir le bouchon. Si le clapet claque ou fuit, on vérifie la bille et le siège." }
    ]
  });

  // ===== VALVE : clapetlevee =====
  CAT.clapetlevee = clapet({
    nom: 'Clapet à levée', sous: '« lift check », corps à soupape', mots: 'clapet à levée, lift check, clapet vertical, clapet globe, clapet de retenue',
    menu: "Le clapet monte tout droit dans son guide",
    fiches: {
      corps: { nom: 'Corps à cloison en S', en: 'globe body', court: 'Corps', role: "Le même corps qu'un robinet à soupape : l'eau arrive sous le siège et monte. Une flèche donne le sens.", val: 'Bronze, 3/4 po ; à valider' },
      siege: { nom: 'Siège', en: 'seat', court: 'Siège', role: "Le trou rond de la cloison, à l'horizontale." },
      clapet: { nom: 'Clapet guidé', en: 'lift disc', court: 'Clapet', role: "Un disque avec une tige qui glisse dans le guide du bouchon. L'eau le soulève ; son poids le fait retomber." },
      bouchon: { nom: 'Bouchon et guide', en: 'cap with guide', court: 'Bouchon', role: "Le bouchon vissé contient le guide du clapet. On le dévisse pour l'entretien." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'normal', curseur: 60, cadre: 'tout', hi: ['corps'],
        texte: "C'est un clapet de retenue dans un corps de robinet à soupape. Il est robuste et ferme bien. Il freine l'eau plus qu'un clapet à battant." },
      { titre: 'Les pièces', mode: 'normal', curseur: 60, cadre: 'coeur', hi: ['siege', 'clapet', 'bouchon'],
        texte: "Une cloison en S, un siège horizontal, un clapet avec une tige et un bouchon qui sert de guide." },
      { titre: "L'eau soulève le clapet", mode: 'normal', curseur: 100, cadre: 'coeur', hi: ['clapet'],
        texte: "L'eau arrive sous le siège et pousse le clapet vers le haut. Il monte tout droit dans son guide et l'eau passe." },
      { titre: 'Retour : il retombe', mode: 'retour', curseur: 60, cadre: 'coeur', hi: ['clapet', 'siege'],
        texte: "Quand l'eau veut revenir, le clapet retombe par son poids. L'eau du retour le plaque encore plus fort sur le siège." },
      { titre: 'Sens de pose', mode: 'normal', curseur: 60, cadre: 'tout', hi: ['corps', 'bouchon'], plus: 'Pose à l’horizontale seulement',
        texte: "Il fonctionne par son poids : on le pose à l'horizontale, bouchon vers le haut. On respecte la flèche du corps." }
    ]
  });

  // ===== VALVE : clapetpied =====
  function etatPied(s) {
    if (s.pompe === 'marche') return "Pompe en marche ; le clapet est ouvert ; l'eau monte";
    if (s.colonne < .3) return 'La colonne est redescendue : la pompe se désamorce';
    return s.fuite === 'oui' ? "Pompe arrêtée ; le clapet fuit : la colonne redescend" : "Pompe arrêtée ; le clapet garde la colonne d'eau";
  }
  CAT.clapetpied = valve({
    nom: 'Clapet de pied', sous: 'clapet de pied avec crépine, aspiration de pompe', groupe: CLAPETS,
    mots: 'clapet de pied, foot valve, crépine, aspiration, puits de surface, pompe à jet, désamorçage',
    menu: "Au bout du tuyau d'aspiration : il garde la pompe amorcée", vue: [.45, .35, 1], vueCoupe: [.05, .16, 1],
    modes: [{ id: 'marche', nom: 'Pompe : marche', titre: 'La pompe aspire' }, { id: 'arret', nom: 'Arrêt', titre: 'La pompe est arrêtée' }],
    modeDefaut: 'marche', etat: etatPied, cles: [[BLEU, 'Eau']],
    options: [{ id: 'fuite', etats: [{ id: 'non', nom: 'Clapet étanche', titre: 'Le clapet ferme bien' }, { id: 'oui', nom: 'Qui fuit', titre: 'Le clapet fuit' }] }],
    aide: "Touche un composant pour afficher sa fiche. Mets la pompe en marche ou à l'arrêt ; essaie un clapet qui fuit. « Suivant » lance les étapes.",
    fiches: {
      puits: { nom: 'Puits', en: 'well', court: 'Puits', role: "Un bout de puits en coupe. Le clapet de pied est sous l'eau, un peu au-dessus du fond." },
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Le corps vissé au bout du tuyau. L'épaulement intérieur sert de siège.", val: 'Laiton ; à valider' },
      clapet: { nom: 'Clapet', en: 'poppet', court: 'Clapet', role: "Un disque à face de caoutchouc. La pompe aspire et le soulève ; à l'arrêt, il retombe et garde l'eau dans le tuyau." },
      guide: { nom: 'Guide', en: 'guide', court: 'Guide', role: "Il garde la tige du clapet centrée." },
      ressort: { nom: 'Ressort', en: 'spring', court: 'Ressort', role: "Il aide le clapet à fermer vite." },
      crepine: { nom: 'Crépine', en: 'strainer', court: 'Crépine', role: "Un tamis autour de l'entrée. Il arrête le sable, les feuilles et les cailloux qui pourraient bloquer le clapet ou user la pompe." },
      tuyau: { nom: "Tuyau d'aspiration", en: 'suction pipe', court: 'Aspiration', role: "Le tuyau qui monte vers la pompe. Il doit rester plein d'eau : c'est la colonne d'amorçage." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'marche', fuite: 'non', cadre: 'tout', hi: ['corps', 'tuyau', 'crepine'],
        texte: "Une pompe de surface aspire l'eau du puits par un tuyau. Au bout du tuyau, sous l'eau, il y a un clapet de pied. Il garde le tuyau plein quand la pompe arrête." },
      { titre: 'Les pièces', mode: 'marche', fuite: 'non', cadre: 'clapet', hi: ['clapet', 'ressort', 'guide', 'crepine'],
        texte: "Une crépine autour de l'entrée, un siège, un clapet à face de caoutchouc, un ressort et un guide." },
      { titre: 'La pompe aspire', mode: 'marche', fuite: 'non', cadre: 'clapet', hi: ['clapet'],
        texte: "La pompe crée une aspiration. L'eau du puits entre par la crépine, soulève le clapet et monte dans le tuyau." },
      { titre: 'La pompe arrête', mode: 'arret', fuite: 'non', cadre: 'tout', hi: ['clapet', 'tuyau'],
        texte: "Le clapet retombe sur son siège. L'eau du tuyau ne peut pas redescendre : la colonne reste pleine. Au prochain départ, la pompe pompe tout de suite." },
      { titre: 'Un clapet qui fuit', mode: 'arret', fuite: 'oui', cadre: 'tout', hi: ['clapet', 'tuyau'],
        texte: "Un débris ou un caoutchouc usé laisse fuir le clapet. La colonne redescend lentement dans le puits. La pompe se retrouve pleine d'air : elle se désamorce et tourne sans pomper. On nettoie ou on remplace le clapet, puis on réamorce." }
    ]
  });

  // ===== VALVE : pointeau =====
  CAT.pointeau = valve({
    nom: 'Robinet à pointeau', sous: 'robinet à aiguille, 1/4 po', tuyau: 'de laiton 1/4 po',
    mots: 'robinet à pointeau, valve à pointeau, needle valve, robinet à aiguille, robinet de manomètre, réglage fin',
    menu: 'Pour un manomètre ou un réglage très fin', vue: [.4, .3, 1], vueCoupe: [.06, .18, 1],
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un petit corps de laiton taraudé 1/4 po. Le siège est un tout petit trou entre l'entrée et la sortie.", val: 'Laiton, 1/4 po NPT ; à valider' },
      tige: { nom: 'Pointeau et manette en T', en: 'needle stem and T-handle', court: 'Pointeau', role: "Une tige au bout conique très fin. Elle avance dans le trou du siège. Il faut plusieurs tours pour l'ouvrir : chaque tour change très peu le débit." },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "Il est vissé sur le corps et porte la garniture." },
      garniture: F_GARNITURE, ecrou: F_ECROU,
      mano: { nom: 'Manomètre', en: 'pressure gauge', court: 'Manomètre', role: "Le robinet à pointeau sert souvent à isoler un manomètre. On peut le fermer pour changer le manomètre, ou l'ouvrir à peine pour calmer l'aiguille.", val: 'Lecture d’exemple ; à valider' }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'mano'],
        texte: "C'est un petit robinet pour régler un tout petit débit, très précisément. On le voit souvent sous un manomètre ou sur une ligne d'instrument." },
      { titre: 'Les pièces', cadre: 'coeur', curseur: 50, hi: ['tige', 'chapeau', 'garniture', 'ecrou'],
        texte: "Un corps avec un tout petit siège, un pointeau au bout conique, un chapeau, une garniture et un écrou. La manette en T se tourne du bout des doigts." },
      { titre: 'Un réglage très fin', cadre: 'coeur', curseur: 20, hi: ['tige'],
        texte: "Glisse le curseur. Le pointeau recule un peu à chaque tour. Le passage reste très petit : le débit change doucement. L'aiguille du manomètre monte lentement." },
      { titre: "Ce qu'il faut savoir", cadre: 'tout', curseur: 0, hi: ['tige', 'mano'], plus: 'Pas un robinet d’arrêt de gros débit',
        texte: "On ferme sans forcer : la pointe et le siège s'abîment vite. Il ne sert pas à couper un gros débit. Fermé, il permet de changer le manomètre sans vider le réseau." }
    ]
  });

  // ===== VALVE : membrane =====
  CAT.membrane = valve({
    nom: 'Robinet à membrane', sous: '« diaphragm », à déversoir, 3/4 po', mots: 'robinet à membrane, valve à membrane, diaphragm valve, déversoir, weir, EPDM',
    menu: 'La membrane sépare le fluide du mécanisme',
    fiches: {
      corps: { nom: 'Corps à déversoir', en: 'weir body', court: 'Corps', role: "Un corps de fonte avec un seuil, le déversoir, au milieu du passage. La membrane vient s'y appuyer.", val: 'Fonte, souvent avec revêtement intérieur ; à valider' },
      membrane: { nom: 'Membrane', en: 'diaphragm', court: 'Membrane', role: "Une membrane de caoutchouc (EPDM) serrée entre le corps et le chapeau. Elle ferme le passage et garde le mécanisme au sec. C'est la pièce qui s'use : elle se remplace.", val: 'EPDM ; choix selon le fluide ; à valider' },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "Il serre le pourtour de la membrane et contient le compresseur. Le fluide n'y entre jamais." },
      compresseur: { nom: 'Compresseur et tige', en: 'compressor and stem', court: 'Compresseur', role: "Il pousse la membrane contre le déversoir pour fermer, et la soulève pour ouvrir." },
      volant: { nom: 'Volant', en: 'handwheel', court: 'Volant', role: "On ferme à la main, sans forcer : trop serrer coupe la membrane." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'membrane'],
        texte: "Le robinet à membrane sert à arrêter et à régler des fluides difficiles. Le fluide ne touche que le corps et la membrane. Le mécanisme reste propre et au sec." },
      { titre: 'Les pièces', cadre: 'coeur', curseur: 60, hi: ['membrane', 'compresseur', 'chapeau', 'volant'],
        texte: "Un corps avec un déversoir, une membrane de caoutchouc, un compresseur, un chapeau et un volant." },
      { titre: 'Fermé', cadre: 'coeur', curseur: 0, hi: ['membrane', 'corps'],
        texte: "Le compresseur pousse la membrane sur le déversoir. Le passage est fermé sur toute la largeur." },
      { titre: 'Ouvert', cadre: 'coeur', curseur: 100, hi: ['membrane'],
        texte: "Le compresseur remonte et soulève la membrane. L'eau passe par-dessus le déversoir. Le passage est lisse : rien n'accroche les particules." },
      { titre: 'Où on le trouve', cadre: 'tout', curseur: 100, hi: ['membrane'], plus: 'Usages et matières selon le fluide',
        texte: "On l'utilise pour les fluides chargés, les boues, les produits chimiques, et là où l'hygiène compte. On choisit la matière de la membrane selon le fluide et la température." }
    ]
  });

  // ===== VALVE : tigemontante =====
  CAT.tigemontante = valve({
    nom: 'Robinet-vanne à tige montante', sous: 'vanne à arcade (OS&Y), 2 po à brides', tuyau: "d'acier 2 po",
    mots: 'tige montante, OS&Y, outside screw and yoke, arcade, étrier, vanne de gicleurs, protection incendie, robinet-vanne',
    menu: 'La tige sort quand on ouvre : on le voit de loin', vue: [.55, .3, 1], vueCoupe: [.06, .16, 1],
    fiches: {
      corps: { nom: 'Corps à brides', en: 'flanged body', court: 'Corps', role: "Un corps de fonte peint, boulonné entre deux brides. Le passage est droit et libre quand c'est ouvert.", val: 'Fonte, 2 po ; à valider' },
      sieges: { nom: 'Sièges', en: 'seats', court: 'Sièges', role: "Deux portées inclinées, de chaque côté de l'opercule." },
      opercule: { nom: 'Opercule', en: 'wedge', court: 'Opercule', role: "Le coin qui descend entre les sièges pour fermer, et monte dans le chapeau pour ouvrir." },
      chapeau: { nom: 'Chapeau boulonné', en: 'bolted bonnet', court: 'Chapeau', role: "Le dessus du corps, boulonné. L'opercule s'y range quand c'est ouvert." },
      presse: { nom: 'Presse-étoupe', en: 'packing and gland', court: 'Presse-étoupe', role: "La garniture et son fouloir, autour de la tige. On resserre le fouloir si ça suinte." },
      arcade: { nom: 'Arcade (étrier)', en: 'yoke', court: 'Arcade', role: "Les deux bras qui montent du chapeau. Ils tiennent l'écrou d'arcade et le volant, en dehors du fluide." },
      ecrouArcade: { nom: "Écrou d'arcade", en: 'yoke nut', court: "Écrou d'arcade", role: "Il tourne avec le volant, sans monter. C'est lui qui fait monter ou descendre la tige filetée." },
      volant: { nom: 'Volant', en: 'handwheel', court: 'Volant', role: "Il reste toujours à la même hauteur. Vers la gauche, on ouvre." },
      tige: { nom: 'Tige montante', en: 'rising stem', court: 'Tige', role: "La tige filetée monte quand on ouvre et descend quand on ferme. Tige sortie : ouvert. Tige rentrée : fermé. On le voit de loin." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 100, hi: ['corps', 'tige', 'volant'],
        texte: "C'est un robinet-vanne d'arrêt, comme celui du lot de base. Ici, la tige filetée est dehors et elle monte quand on ouvre. On voit de loin si le robinet est ouvert ou fermé." },
      { titre: 'Les pièces', cadre: 'vanne', curseur: 100, hi: ['opercule', 'sieges', 'chapeau', 'presse', 'arcade'],
        texte: "Le corps à brides, l'opercule et ses deux sièges, le chapeau boulonné et le presse-étoupe. Au-dessus, l'arcade porte l'écrou d'arcade et le volant." },
      { titre: 'Ouvrir : la tige sort', cadre: 'tout', curseur: 100, hi: ['tige', 'ecrouArcade'],
        texte: "On tourne le volant. L'écrou d'arcade tourne avec lui et fait monter la tige. L'opercule monte dans le chapeau. Le volant ne bouge pas en hauteur." },
      { titre: 'Fermer : la tige rentre', cadre: 'tout', curseur: 0, hi: ['tige', 'opercule'],
        texte: "En fermant, la tige rentre et l'opercule descend entre les sièges. On ne force pas en fin de course. Tige rentrée : c'est fermé." },
      { titre: 'Où on le trouve', cadre: 'arcade', curseur: 100, hi: ['tige', 'arcade'], plus: 'Usage en protection incendie : à valider',
        texte: "On le trouve sur les réseaux de gicleurs et de protection incendie, où il faut voir l'état d'un coup d'œil. Il est souvent cadenassé ouvert ou surveillé. Le robinet-vanne à tige non montante, lui, ne montre rien de l'extérieur." }
    ]
  });

  // ===== VALVE : tp =====
  function etatTP(s) {
    var ouv = s.ouv > .05, pourquoi = s.levier === 'essai' ? "levier d'essai levé" : Number(s.pression) >= 150 ? 'pression trop haute' : s.valeur >= 99 ? 'eau trop chaude' : '';
    return 'Eau ' + Math.round(s.valeur) + ' °C ; pression ' + s.pression + ' lb/po² ; ' + (ouv ? 'Soupape ouverte : ' + pourquoi : 'Soupape fermée') + ' ; à valider : réglages d’exemple';
  }
  CAT.tp = valve({
    nom: 'Soupape T et P', sous: 'soupape de sûreté température et pression, chauffe-eau', tuyau: 'de décharge',
    mots: 'soupape T et P, T&P, soupape de sûreté, soupape de décharge, relief valve, chauffe-eau, tuyau de décharge',
    menu: "Elle protège le chauffe-eau contre l'explosion", vue: [.45, .35, 1], vueCoupe: [.04, .14, 1],
    modes: [{ id: 'repos', nom: 'Levier : repos', titre: "Le levier d'essai est baissé" }, { id: 'essai', nom: 'Essai', titre: "On lève le levier d'essai" }],
    modeDefaut: 'repos', etat: etatTP, cles: [['#e5402a', 'Eau chaude']],
    options: [{ id: 'pression', etats: [{ id: '80', nom: 'Pression : 80', titre: 'Pression normale (exemple)' }, { id: '160', nom: '160 lb/po²', titre: 'Pression trop haute' }] }],
    curseur: { nom: 'Température', min: 50, max: 105, pas: 1, val: 60, unite: ' °C' },
    aide: "Touche un composant pour afficher sa fiche. Change la température, la pression, ou lève le levier d'essai. « Suivant » lance les étapes.",
    fiches: {
      cuve: { nom: 'Cuve du chauffe-eau', en: 'tank', court: 'Cuve', role: "Le réservoir d'acier sous pression. La soupape est vissée dans le manchon prévu pour elle." },
      isolant: { nom: 'Isolant', en: 'foam insulation', court: 'Isolant', role: "La mousse isolante entre la cuve et l'enveloppe." },
      enveloppe: { nom: 'Enveloppe', en: 'jacket', court: 'Enveloppe', role: "La tôle peinte extérieure." },
      manchon: { nom: 'Manchon', en: 'tank fitting', court: 'Manchon', role: "Le raccord soudé à la cuve. La soupape s'y visse directement : jamais de robinet entre la cuve et la soupape." },
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un corps de bronze avec une entrée en bas, dans la cuve, et une sortie sur le côté.", val: 'Réglages et débit de décharge sur la plaque ; à valider' },
      sonde: { nom: 'Sonde thermique', en: 'temperature probe', court: 'Sonde', role: "Elle plonge dans l'eau chaude du haut de la cuve. Si l'eau devient trop chaude, l'élément s'allonge et soulève le disque.", val: 'Ouverture vers 99 °C (210 °F) ; à valider' },
      disque: { nom: 'Disque et tige', en: 'disc and stem', court: 'Disque', role: "Un disque à face de caoutchouc sur le siège. Il se soulève quand la pression, la température ou le levier l'y obligent." },
      ressort: { nom: 'Ressort taré', en: 'calibrated spring', court: 'Ressort', role: "Il tient le disque fermé jusqu'à la pression de réglage. On ne le règle pas : il est taré en usine.", val: 'Ouverture à 150 lb/po² (1 035 kPa) ; à valider' },
      chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "Il contient le ressort et porte le levier d'essai." },
      levier: { nom: "Levier d'essai", en: 'test lever', court: "Levier d'essai", role: "On le lève pour vérifier que la soupape s'ouvre et laisse couler l'eau. On le relâche : elle doit se refermer." },
      decharge: { nom: 'Tuyau de décharge', en: 'discharge pipe', court: 'Tuyau de décharge', role: "Il amène l'eau brûlante vers le bas, près du plancher, pour ne brûler personne. Jamais de bouchon ni de robinet sur ce tuyau.", val: 'Même diamètre que la sortie ; extrémité à 6 po (150 mm) du plancher ; à valider' },
      plancher: { nom: 'Plancher', en: 'floor', court: 'Plancher', role: "Le tuyau de décharge s'arrête au-dessus du plancher ou d'un drain, à un endroit sûr." }
    },
    etapes: [
      { titre: 'À quoi elle sert', mode: 'repos', pression: 80, curseur: 60, cadre: 'tout', hi: ['corps', 'cuve', 'decharge'],
        texte: "Si le thermostat d'un chauffe-eau brise, l'eau peut surchauffer et la pression monter. La cuve pourrait éclater. La soupape T et P s'ouvre avant et laisse sortir l'eau." },
      { titre: 'Les pièces', mode: 'repos', pression: 80, curseur: 60, cadre: 'valve', hi: ['sonde', 'disque', 'ressort', 'levier', 'chapeau'],
        texte: "Un corps vissé dans la cuve, une sonde qui plonge dans l'eau chaude, un disque sur un siège, un ressort taré, un levier d'essai et une sortie sur le côté." },
      { titre: 'Trop de pression', mode: 'repos', pression: 160, curseur: 60, cadre: 'valve', hi: ['ressort', 'disque'],
        texte: "Quand la pression dépasse le réglage, elle soulève le disque contre le ressort. L'eau sort par le côté et descend dans le tuyau de décharge." },
      { titre: 'Trop chaud', mode: 'repos', pression: 80, curseur: 102, cadre: 'valve', hi: ['sonde', 'disque'],
        texte: "Si l'eau dépasse la température de réglage, l'élément de la sonde s'allonge et soulève le disque. L'eau chaude s'en va et de l'eau froide la remplace dans la cuve." },
      { titre: "Le levier d'essai", mode: 'essai', pression: 80, curseur: 60, cadre: 'valve', hi: ['levier'],
        texte: "On lève le levier quelques secondes pour vérifier que la soupape s'ouvre. L'eau doit couler franchement, puis s'arrêter quand on relâche. Si elle coule encore, on remplace la soupape." },
      { titre: 'Les règles de la décharge', mode: 'repos', pression: 80, curseur: 60, cadre: 'decharge', hi: ['decharge', 'plancher', 'manchon'], plus: 'Règles à valider dans le code en vigueur',
        texte: "Jamais de bouchon ni de robinet sur la décharge, ni entre la cuve et la soupape. Le tuyau garde le même diamètre que la sortie et descend sans remonter. Il s'arrête près du plancher ou d'un drain, à un endroit sûr." }
    ]
  });

  // ===== VALVE : briseVide =====
  function etatBV(s) {
    var m = s.modele === 'atm' ? 'Atmosphérique' : 'À pression';
    if (s.eau === 'siphon') return m + " ; siphonnage : l'air entre, l'eau d'aval ne remonte pas";
    return m + " ; l'eau coule ; l'évent est fermé";
  }
  CAT.briseVide = valve({
    nom: 'Brise-vide', sous: 'atmosphérique ou à pression', mots: 'brise-vide, casse-vide, vacuum breaker, AVB, PVB, siphonnage, antirefoulement, arrosage',
    menu: "Il laisse entrer l'air pour que l'eau sale ne remonte pas", vue: [.45, .3, 1], vueCoupe: [.06, .16, 1],
    modes: [{ id: 'coule', nom: "Eau : coule", titre: "L'eau coule normalement" }, { id: 'siphon', nom: 'Siphonnage', titre: "La pression tombe à l'entrée : l'eau voudrait revenir" }],
    modeDefaut: 'coule', etat: etatBV, cles: [[BLEU, 'Eau'], ['#ffffff', 'Air']],
    options: [{ id: 'modele', etats: [{ id: 'atm', nom: 'Atmosphérique', titre: 'Brise-vide atmosphérique' }, { id: 'pres', nom: 'À pression', titre: 'Brise-vide à pression' }] }],
    aide: "Touche un composant pour afficher sa fiche. Choisis le modèle, puis fais un siphonnage. « Suivant » lance les étapes.",
    fiches: {
      a_corps: { nom: 'Corps (atmosphérique)', en: 'AVB body', court: 'Corps', role: "L'eau arrive par le bas et sort sur le côté. En haut, un évent ouvert sur l'air, sous un capot.", val: 'Au moins 6 po (150 mm) au-dessus du point le plus haut en aval ; à valider' },
      a_clapet: { nom: 'Clapet-flotteur', en: 'float / poppet', court: 'Clapet-flotteur', role: "Quand l'eau coule, elle le pousse en haut et il ferme l'évent. Au siphonnage, il retombe sur l'entrée et ouvre l'évent." },
      a_capot: { nom: 'Capot', en: 'canopy', court: 'Capot', role: "Il protège l'évent de la pluie et des saletés, tout en laissant entrer l'air." },
      a_tuyauE: { nom: 'Arrivée', en: 'inlet', court: 'Arrivée', role: "L'eau potable qui arrive par le bas." },
      a_tuyauS: { nom: 'Sortie vers l’aval', en: 'outlet', court: 'Sortie', role: "Vers l'arrosage ou l'appareil. Jamais de robinet en aval d'un brise-vide atmosphérique : il resterait sous pression." },
      p_corps: { nom: 'Corps (à pression)', en: 'PVB body', court: 'Corps', role: "Un corps avec un clapet de retenue et une entrée d'air sur le dessus. Il peut rester sous pression." },
      p_clapet: { nom: 'Clapet de retenue', en: 'check valve', court: 'Clapet', role: "Un clapet à ressort qui empêche l'eau de revenir." },
      p_guide: { nom: 'Guide', en: 'guide', court: 'Guide', role: "Il guide la tige du clapet et retient son ressort." },
      p_ressort: { nom: 'Ressort du clapet', en: 'check spring', court: 'Ressort', role: "Il ferme le clapet dès que l'eau ralentit." },
      p_chapeau: { nom: 'Chapeau', en: 'bonnet', court: 'Chapeau', role: "Il ferme le dessus du corps et porte l'orifice d'entrée d'air." },
      p_air: { nom: "Entrée d'air", en: 'air inlet poppet', court: "Entrée d'air", role: "Un petit clapet tenu fermé par la pression de l'eau. Si la pression tombe, son ressort l'ouvre et l'air entre." },
      p_capot: { nom: 'Capot et ressort', en: 'canopy and spring', court: 'Capot', role: "Il protège l'entrée d'air et contient le ressort qui l'ouvre." },
      p_robinets: { nom: "Robinets d'essai", en: 'test cocks', court: "Robinets d'essai", role: "Deux petits robinets pour vérifier le clapet et l'entrée d'air avec une trousse d'essai.", val: 'Essai par une personne qualifiée ; à valider' },
      p_tuyauE: { nom: 'Arrivée', en: 'inlet', court: 'Arrivée', role: "L'eau potable qui arrive." },
      p_tuyauS: { nom: 'Sortie vers l’aval', en: 'outlet', court: 'Sortie', role: "Vers l'arrosage ou l'appareil." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'coule', modele: 'atm', cadre: 'tout', hi: ['a_corps', 'a_tuyauS'],
        texte: "Si la pression du réseau tombe, l'eau d'un boyau ou d'un arrosage pourrait être aspirée dans l'eau potable. C'est le siphonnage. Le brise-vide laisse entrer l'air à la place." },
      { titre: 'Atmosphérique : quand l’eau coule', mode: 'coule', modele: 'atm', cadre: 'atm', hi: ['a_clapet', 'a_capot'],
        texte: "L'eau arrive par le bas et pousse le clapet-flotteur vers le haut. Il ferme l'évent. L'eau sort sur le côté." },
      { titre: 'Atmosphérique : siphonnage', mode: 'siphon', modele: 'atm', cadre: 'atm', hi: ['a_clapet', 'a_capot'],
        texte: "La pression d'entrée tombe. Le clapet retombe sur l'entrée et ouvre l'évent. L'air entre et l'eau d'aval s'écoule vers le bas au lieu de remonter." },
      { titre: 'Atmosphérique : règles de pose', mode: 'coule', modele: 'atm', cadre: 'tout', hi: ['a_corps', 'a_tuyauS'], plus: '6 po au-dessus du point le plus haut ; pas de robinet en aval',
        texte: "On le pose plus haut que tout ce qu'il protège. Jamais de robinet en aval : il ne doit pas rester sous pression. On l'utilise pour un usage qui n'est pas continu." },
      { titre: 'À pression : les pièces', mode: 'coule', modele: 'pres', cadre: 'pres', hi: ['p_clapet', 'p_ressort', 'p_air', 'p_robinets'],
        texte: "Un clapet de retenue à ressort, une entrée d'air à ressort sur le dessus et deux robinets d'essai. Il peut rester sous pression : on peut mettre un robinet en aval." },
      { titre: 'À pression : siphonnage', mode: 'siphon', modele: 'pres', cadre: 'pres', hi: ['p_clapet', 'p_air'],
        texte: "Quand la pression tombe, le clapet se ferme. L'entrée d'air s'ouvre et l'air remplit le corps. L'eau d'aval ne peut pas remonter. On le fait vérifier avec les robinets d'essai." }
    ]
  });

  /* ============================== LOT 4 : appareils sanitaires, gaz, vidange, trois voies ============================== */
  var SANIT = 'Appareils sanitaires', ORANGE_T = '#f59a23';
  function nb(x, d) { return x.toFixed(d || 0).replace('.', ','); }

  // ===== VALVE : vidange =====
  CAT.vidange = valve({
    nom: 'Robinet de vidange', sous: 'purge de chauffe-eau ou de chaudière, à bille', tuyau: 'de laiton 3/4 po',
    mots: 'robinet de vidange, valve de vidange, purge, drain valve, boiler drain, sortie de boyau, chauffe-eau, chaudière',
    menu: 'Il vide la cuve dans un boyau', vue: [.45, .25, 1], vueCoupe: [.06, .16, 1], cles: [[ORANGE_T, 'Eau très chaude']],
    fiches: {
      cuve: { nom: 'Paroi de la cuve', en: 'tank wall', court: 'Cuve', role: "Le bas du chauffe-eau ou de la chaudière. Le robinet se visse dans son manchon." },
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un corps de laiton. Un bout fileté se visse dans la cuve ; l'autre bout a un filet de boyau.", val: 'Laiton 3/4 po ; à valider' },
      sieges: { nom: 'Sièges de PTFE', en: 'PTFE seats', court: 'Sièges', role: "Deux anneaux qui serrent la bille et font l'étanchéité." },
      bille: { nom: 'Bille', en: 'ball', court: 'Bille', role: "Un quart de tour ouvre ou ferme. Elle laisse passer les dépôts du fond de la cuve mieux qu'un vieux robinet à rondelle." },
      tige: { nom: 'Tige et manette', en: 'stem and handle', court: 'Manette', role: "Une petite manette papillon. Le long du robinet : ouvert. En travers : fermé." },
      boyau: { nom: 'Raccord et boyau', en: 'hose and hose thread', court: 'Boyau', role: "On visse un boyau sur le filet. Il mène l'eau à un avaloir de sol, plus bas que le robinet." },
      bouchon: { nom: 'Bouchon et chaînette', en: 'cap and chain', court: 'Bouchon', role: "On le remet après la vidange. Il protège le filet et arrête une goutte si la bille fuit." },
      plancher: { nom: 'Avaloir de sol', en: 'floor drain', court: 'Avaloir', role: "L'eau va à l'égout par l'avaloir. Le boyau doit descendre jusqu'à lui." }
    },
    etapes: [
      { titre: 'À quoi il sert', cadre: 'tout', curseur: 0, hi: ['corps', 'cuve'],
        texte: "Il est au bas d'un chauffe-eau ou d'une chaudière. On s'en sert pour vider la cuve ou pour enlever les dépôts du fond. Fermé, il garde l'eau dans la cuve." },
      { titre: 'Brancher le boyau', cadre: 'tout', curseur: 0, hi: ['boyau', 'bouchon', 'plancher'],
        texte: "On enlève le bouchon. On visse un boyau sur le filet. On fait descendre le boyau jusqu'à un avaloir de sol." },
      { titre: 'Ouvrir doucement', cadre: 'valve', curseur: 30, hi: ['bille', 'tige'], plus: 'Eau à 60 °C ou plus',
        texte: "On coupe d'abord le courant ou le gaz, et l'eau froide. On ouvre doucement : l'eau est très chaude et elle peut brûler. On ouvre un robinet d'eau chaude en haut pour laisser entrer l'air." },
      { titre: 'Refermer et remplir', cadre: 'valve', curseur: 0, hi: ['bille', 'bouchon'],
        texte: "On ferme, on enlève le boyau et on remet le bouchon. On remplit la cuve avant de remettre le courant : un élément allumé à sec brûle tout de suite. Voir le chauffe-eau dans la page Appareils." }
    ]
  });

  // ===== VALVE : troisvoies =====
  function etatTV(s) {
    var p = s.AB && s.AC ? 'A relié à B et à C' : s.AB ? 'A relié à B' : s.AC ? 'A relié à C' : 'A fermé';
    return 'Bille en ' + s.bille + ' ; ' + p + ' ; à valider';
  }
  CAT.troisvoies = valve({
    nom: 'Robinet à trois voies', sous: 'robinet à bille à trois voies, manuel',
    mots: 'robinet trois voies, valve 3 voies, vanne 3 voies, three-way ball valve, bille en L, bille en T, diverter',
    menu: "Il envoie l'eau d'un côté ou de l'autre", vue: [.3, .25, 1], vueCoupe: [.04, .08, 1],
    modes: [{ id: 'AB', nom: 'Position : A-B', titre: 'A relié à B' }, { id: 'AC', nom: 'A-C', titre: 'A relié à C' }, { id: '3', nom: '3e position', titre: 'Bille en L : fermé ; bille en T : les trois voies' }],
    modeDefaut: 'AB', etat: etatTV,
    options: [{ id: 'bille', etats: [{ id: 'L', nom: 'Bille en L', titre: 'Perçage en coude' }, { id: 'T', nom: 'En T', titre: 'Perçage en té' }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre la bille. Choisis la bille et la position. « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Trois orifices : A en bas, B à gauche, C à droite. Les lettres sont souvent marquées sur le corps.", val: 'Laiton 1/2 po ; à valider' },
      bille: { nom: 'Bille percée', en: 'ball', court: 'Bille', role: "Bille en L : un perçage en coude, qui relie deux orifices voisins. Bille en T : un perçage en té, qui peut relier les trois." },
      poignee: { nom: 'Poignée à flèches', en: 'handle with flow arrows', court: 'Poignée', role: "Les flèches montrent par où l'eau passe. On lit la position d'un coup d'œil." },
      tuyauA: { nom: 'Orifice A', en: 'port A', court: 'A', role: "L'orifice commun, ici en bas." },
      tuyauB: { nom: 'Orifice B', en: 'port B', court: 'B', role: "Le premier départ, à gauche." },
      tuyauC: { nom: 'Orifice C', en: 'port C', court: 'C', role: "Le deuxième départ, à droite." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'AB', bille: 'L', cadre: 'tout', hi: ['corps', 'poignee'], plus: 'Usages : exemples à valider',
        texte: "Un seul robinet envoie l'eau d'un côté ou de l'autre. Exemples : choisir entre deux appareils, faire une dérivation, vider une partie d'un réseau." },
      { titre: 'Bille en L : A vers B', mode: 'AB', bille: 'L', cadre: 'coeur', hi: ['bille', 'tuyauA', 'tuyauB'],
        texte: "Le perçage en coude relie A et B. C est bouché par la bille. Les flèches de la poignée montrent le même chemin." },
      { titre: 'Bille en L : A vers C', mode: 'AC', bille: 'L', cadre: 'coeur', hi: ['bille', 'tuyauC'],
        texte: "Un quart de tour : le coude relie maintenant A et C. B est bouché. La 3e position ferme A." },
      { titre: 'Bille en T', mode: '3', bille: 'T', cadre: 'coeur', hi: ['bille', 'poignee'],
        texte: "Le perçage en té peut relier les trois orifices en même temps. Il peut aussi relier A à B, ou A à C. On vérifie le modèle avant de le poser : L et T se ressemblent de l'extérieur." }
    ]
  });

  // ===== VALVE : douche =====
  function etatDouche(s) {
    return 'Sortie : ' + nb(s.sortie) + ' °C ; eau froide : ' + nb(s.pc) + ' lb/po² ; butée vers 49 °C ; à valider : valeurs d’exemple';
  }
  CAT.douche = valve({
    nom: 'Robinet de douche', sous: 'valve à pression équilibrée, antibrûlure', groupe: SANIT, coupeDefaut: false,
    mots: 'valve de douche, robinet de douche, pression équilibrée, pressure balance valve, antibrûlure, anti-brûlure, mitigeur de douche, cartouche, butée de température',
    menu: 'La température reste stable quand on tire une chasse', vue: [.3, .2, 1], vueCoupe: [.04, .1, 1],
    modes: [{ id: 'normal', nom: 'Normal', titre: 'Pressions normales' }, { id: 'chasse', nom: 'Chasse tirée', titre: "Quelqu'un tire la chasse : la pression de l'eau froide baisse" }],
    modeDefaut: 'normal', etat: etatDouche,
    curseur: { nom: 'Température', min: 0, max: 100, pas: 5, val: 60, unite: ' %' },
    options: [{ id: 'equil', etats: [{ id: 'avec', nom: 'Équilibré', titre: 'Le tiroir équilibre les pressions' }, { id: 'sans', nom: 'Ordinaire', titre: 'Robinet sans équilibrage' }] }],
    cles: [[ROUGE_T, 'Eau chaude'], [BLEU, 'Eau froide'], [MIX_T, 'Eau mélangée']],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre le corps derrière le mur. Règle la température, puis choisis « Chasse tirée ». « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps encastré', en: 'valve body', court: 'Corps', role: "Il est fixé derrière le mur fini. Eau chaude à gauche, eau froide à droite, pommeau en haut, bec en bas.", val: 'Laiton 1/2 po ; à valider' },
      cartouche: { nom: 'Cartouche', en: 'cartridge', court: 'Cartouche', role: "Le cœur du robinet. Elle contient le tiroir et le disque de mélange. Elle se change d'un bloc." },
      tiroir: { nom: "Tiroir d'équilibrage", en: 'pressure balancing spool', court: 'Tiroir',
        role: "Un petit cylindre creux qui glisse. Il est poussé par l'eau chaude d'un côté et l'eau froide de l'autre. Si une pression baisse, il glisse et étrangle l'autre côté." },
      disque: { nom: 'Disque de mélange', en: 'mixing disc', court: 'Disque', role: "Il tourne avec le levier. Il dose l'eau chaude et l'eau froide." },
      butee: { nom: 'Butée de température', en: 'rotational limit stop', court: 'Butée', role: "Une bague qui limite la course du levier vers le chaud. On la règle à la pose avec un thermomètre.", val: 'Environ 49 °C ; à valider' },
      ecrou: { nom: 'Écrou de retenue', en: 'retaining nut', court: 'Écrou', role: "Il tient la cartouche dans le corps." },
      levier: { nom: 'Levier unique', en: 'single lever handle', court: 'Levier', role: "Un seul levier ouvre et choisit la température." },
      mur: { nom: 'Mur fini', en: 'finished wall', court: 'Mur', role: "Gypse hydrofuge et revêtement. En coupe, on le retire pour voir le corps." },
      rosace: { nom: 'Rosace', en: 'escutcheon', court: 'Rosace', role: "Elle cache le trou du mur. On scelle son pourtour pour que l'eau n'entre pas dans le mur." },
      charpente: { nom: 'Montants de bois', en: 'wall framing', court: 'Charpente', role: "Le corps est fixé sur une traverse entre deux montants." },
      chaud: { nom: 'Eau chaude', en: 'hot supply', court: 'Eau chaude', role: "Toujours à gauche." },
      froid: { nom: 'Eau froide', en: 'cold supply', court: 'Eau froide', role: "Toujours à droite." },
      pommeau: { nom: 'Vers le pommeau', en: 'to shower head', court: 'Pommeau', role: "La sortie du haut, vers la pomme de douche." },
      bec: { nom: 'Vers le bec', en: 'to tub spout', court: 'Bec', role: "La sortie du bas, vers le bec de la baignoire s'il y en a un." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'normal', equil: 'avec', curseur: 60, cadre: 'tout', hi: ['corps', 'levier', 'mur'],
        texte: "Sous la douche, un changement brusque de température peut brûler ou faire sursauter. Ce robinet garde la température stable, même si la pression change ailleurs dans la maison." },
      { titre: 'Derrière le mur', mode: 'normal', equil: 'avec', curseur: 60, cadre: 'mur', hi: ['corps', 'charpente', 'chaud', 'froid', 'pommeau', 'bec'],
        texte: "Le corps est encastré entre les montants. L'eau chaude arrive à gauche, l'eau froide à droite. Le pommeau part en haut et le bec en bas." },
      { titre: 'La cartouche', mode: 'normal', equil: 'avec', curseur: 60, cadre: 'coeur', hi: ['cartouche', 'tiroir', 'disque'],
        texte: "Le levier tourne le disque de mélange. Derrière, le tiroir d'équilibrage glisse entre l'eau chaude et l'eau froide. Il bouge tout seul." },
      { titre: 'On tire la chasse', mode: 'chasse', equil: 'avec', curseur: 60, cadre: 'coeur', hi: ['tiroir', 'froid'], plus: 'Eau froide de 60 à 42 lb/po² (exemple)',
        texte: "La toilette prend de l'eau froide : sa pression baisse. Le tiroir glisse vers le froid et étrangle l'eau chaude. Il y a un peu moins d'eau, mais la température reste stable." },
      { titre: 'Sans équilibrage', mode: 'chasse', equil: 'sans', curseur: 60, cadre: 'coeur', hi: ['disque'],
        texte: "Avec un robinet ordinaire, l'eau froide diminue mais pas l'eau chaude. La douche devient trop chaude d'un coup. Compare la température affichée." },
      { titre: 'La butée antibrûlure', mode: 'normal', equil: 'avec', curseur: 100, cadre: 'coeur', hi: ['butee', 'levier'], plus: 'Butée vers 49 °C',
        texte: "Même tourné à fond, le levier s'arrête à la butée. On la règle à la pose : on mesure au thermomètre et on tourne la bague. On revérifie après un changement de chauffe-eau." }
    ]
  });

  // ===== VALVE : cartouche =====
  function etatCart(s) {
    return (s.modele === 'ceram' ? 'Disques en céramique' : 'Tige à rondelle') + ' ; ' + (s.ouv < .02 ? 'Fermé' : 'Ouvert à ' + Math.round(s.ouv * 100) + ' %') + ' ; débit ' + s.debit + ' % ; à valider';
  }
  CAT.cartouche = valve({
    nom: 'Cartouche de robinet', sous: 'disques en céramique ou tige à rondelle', groupe: SANIT, coupeDefaut: false,
    mots: 'cartouche, cartridge, disques en céramique, ceramic disc, tige à compression, rondelle, washer, robinet qui fuit, siège',
    menu: 'Ce qui ouvre et ferme un robinet de lavabo', vue: [.45, .3, 1], vueCoupe: [.06, .16, 1], etat: etatCart, pas: 5,
    options: [{ id: 'modele', etats: [{ id: 'ceram', nom: 'Disques en céramique', titre: 'Cartouche quart de tour' }, { id: 'rondelle', nom: 'À compression', titre: 'Tige à rondelle' }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre l'intérieur. Choisis la sorte, puis glisse « Ouverture ». « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps du robinet', en: 'faucet body', court: 'Corps', role: "L'eau arrive par le bas et sort vers le bec." },
      bec: { nom: 'Bec', en: 'spout', court: 'Bec', role: "Si de l'eau coule du bec robinet fermé, la cartouche ou la rondelle est usée." },
      alimentation: { nom: 'Alimentation', en: 'supply tube', court: 'Alimentation', role: "Le tuyau qui vient du robinet d'arrêt sous le lavabo." },
      c_cartouche: { nom: 'Cartouche', en: 'cartridge', court: 'Cartouche', role: "Un boîtier de plastique qui contient les disques. Elle se change d'un bloc.", val: 'Même modèle ou modèle d’origine ; à valider' },
      c_fixe: { nom: 'Disque fixe', en: 'stationary disc', court: 'Disque fixe', role: "Un disque de céramique très dur et très lisse, percé de deux fenêtres. Il ne bouge pas." },
      c_mobile: { nom: 'Disque mobile et tige', en: 'rotating disc', court: 'Disque mobile', role: "Il tourne avec la poignée. Fenêtres face à face : l'eau passe. Un quart de tour : elles se cachent et l'eau arrête." },
      c_ecrou: { nom: 'Écrou de chapeau', en: 'bonnet nut', court: 'Écrou', role: "Il tient la cartouche. S'il est desserré, l'eau sort sous la poignée." },
      r_chapeau: { nom: 'Chapeau (tige à compression)', en: 'bonnet', court: 'Chapeau', role: "La tige y est vissée. Son écrou serre une garniture autour de la tige." },
      r_tige: { nom: 'Tige et rondelle', en: 'stem and washer', court: 'Rondelle', role: "La tige descend en tournant. La rondelle de caoutchouc s'écrase sur le siège et ferme. On ne serre pas trop fort : la rondelle s'use plus vite." }
    },
    etapes: [
      { titre: 'Deux sortes', modele: 'ceram', curseur: 100, cadre: 'tout', hi: ['corps', 'c_cartouche'],
        texte: "Sous la poignée, il y a une cartouche. Les robinets récents ont des disques en céramique. Les vieux ont une tige à compression avec une rondelle." },
      { titre: 'Disques en céramique', modele: 'ceram', curseur: 50, cadre: 'coeur', hi: ['c_fixe', 'c_mobile'],
        texte: "Deux disques très lisses, l'un sur l'autre. Quand les fenêtres sont face à face, l'eau passe. Un quart de tour suffit pour fermer." },
      { titre: 'Tige à rondelle', modele: 'rondelle', curseur: 60, cadre: 'coeur', hi: ['r_tige', 'r_chapeau'],
        texte: "La tige monte et descend en tournant, sur plusieurs tours. Pour fermer, la rondelle s'écrase sur le siège." },
      { titre: 'Pannes courantes', modele: 'rondelle', curseur: 0, cadre: 'coeur', hi: ['r_tige', 'bec', 'c_ecrou'],
        texte: "L'eau coule du bec, robinet fermé : rondelle ou disques usés, ou siège abîmé. L'eau sort sous la poignée : écrou de chapeau desserré ou joint usé." },
      { titre: 'Changer une cartouche', modele: 'ceram', curseur: 0, cadre: 'tout', hi: ['c_cartouche', 'c_ecrou', 'alimentation'], plus: 'Même modèle que l’ancienne',
        texte: "On coupe l'eau sous le lavabo et on ouvre le robinet pour vider la pression. On enlève la poignée, l'agrafe ou l'écrou. On sort la cartouche et on apporte l'ancienne au magasin. On pose le même modèle." }
    ]
  });

  // ===== VALVE : chasse =====
  function etatChasse(s) {
    var t = s.ouv > .05 ? 'Membrane soulevée : la chasse coule' : 'Membrane fermée';
    if (s.orifice === 'bouche' && s.ouv > .5) t += ' ; orifice bouché : la chasse ne s\'arrête pas';
    return t + ' ; environ ' + nb(Math.min(s.volume, 9.9), 1) + ' L ; 6 L ou 4,8 L selon le modèle ; à valider';
  }
  CAT.chasse = valve({
    nom: 'Robinet de chasse', sous: 'robinet de chasse à membrane, toilette commerciale ou urinoir', groupe: SANIT, coupeDefaut: false,
    mots: 'robinet de chasse, flush valve, flushomètre, flushometer, valve de chasse, membrane, diaphragme, urinoir, toilette commerciale',
    menu: 'La toilette sans réservoir des édifices publics', vue: [.4, .25, 1], vueCoupe: [.05, .12, 1],
    modes: [{ id: 'repos', nom: 'Repos', titre: 'Robinet fermé' }, { id: 'chasse', nom: 'Tirer la chasse', titre: 'Un coup de poignée' }],
    modeDefaut: 'repos', etat: etatChasse, cles: [[BLEU, 'Eau sous pression'], [BLEU_P, 'Pression baissée']],
    options: [{ id: 'orifice', etats: [{ id: 'ok', nom: 'Orifice propre', titre: 'La dérivation fonctionne' }, { id: 'bouche', nom: 'Bouché', titre: 'Orifice de dérivation bouché' }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre la membrane. Tire la chasse, puis bouche l'orifice. « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps', en: 'body', court: 'Corps', role: "Un corps chromé. L'eau arrive à gauche et remplit la chambre autour du fût." },
      fut: { nom: 'Fût de sortie', en: 'barrel', court: 'Fût', role: "Le tube au centre. La membrane se pose sur son bord du haut. La poignée est vissée sur son côté." },
      membrane: { nom: 'Membrane', en: 'diaphragm', court: 'Membrane', role: "Un disque de caoutchouc. La pression au-dessus la tient appuyée sur le fût : c'est fermé." },
      plaque: { nom: 'Soupape de relâche et dérivation', en: 'relief valve and bypass', court: 'Soupape de relâche',
        role: "Au centre de la membrane, une petite soupape avec une longue tige. À côté, un orifice minuscule, la dérivation, laisse l'eau remplir la chambre du haut." },
      couvercle: { nom: 'Couvercle', en: 'cover', court: 'Couvercle', role: "Il ferme la chambre au-dessus de la membrane." },
      poignee: { nom: 'Poignée et piston', en: 'handle and plunger', court: 'Poignée', role: "Dans n'importe quelle direction, la poignée pousse le piston, qui bascule la tige de la soupape." },
      brisevide: { nom: 'Brise-vide', en: 'vacuum breaker', court: 'Brise-vide', role: "Il laisse entrer l'air si la pression tombe. L'eau de la cuvette ne peut pas remonter dans l'eau potable." },
      sortie: { nom: 'Tube de sortie', en: 'flush tube', court: 'Sortie', role: "Vers l'entrée de la cuvette ou de l'urinoir." },
      arret: { nom: "Robinet d'arrêt intégré", en: 'control stop', court: "Robinet d'arrêt", role: "On le ferme pour l'entretien. Sa vis règle aussi le débit." }
    },
    etapes: [
      { titre: 'À quoi il sert', mode: 'repos', orifice: 'ok', cadre: 'tout', hi: ['corps', 'poignee', 'sortie'], plus: '6 L ou 4,8 L par chasse selon le modèle',
        texte: "Dans les édifices publics, la toilette n'a pas de réservoir. L'eau du réseau passe directement par ce robinet. Il donne une quantité d'eau fixe à chaque chasse." },
      { titre: 'Fermé', mode: 'repos', orifice: 'ok', cadre: 'coeur', hi: ['membrane', 'plaque'],
        texte: "L'eau remplit la chambre au-dessus de la membrane par la dérivation. La surface du dessus est plus grande : la membrane reste appuyée sur le fût." },
      { titre: 'Tirer la chasse', mode: 'chasse', orifice: 'ok', cadre: 'coeur', hi: ['poignee', 'plaque', 'membrane'],
        texte: "Le piston bascule la tige. La soupape de relâche s'ouvre et vide la chambre du haut. La pression de l'entrée soulève la membrane : l'eau coule fort dans le fût." },
      { titre: 'La chasse s’arrête seule', mode: 'chasse', orifice: 'ok', cadre: 'coeur', hi: ['plaque', 'membrane'],
        texte: "La soupape se referme. L'eau remplit lentement la chambre par la dérivation. La membrane redescend et ferme. La grosseur de l'orifice donne la durée, donc le volume." },
      { titre: 'Orifice bouché', mode: 'chasse', orifice: 'bouche', cadre: 'coeur', hi: ['plaque', 'arret'],
        texte: "Si l'orifice est bouché par du calcaire ou une saleté, la chambre ne se remplit plus. La chasse ne s'arrête pas. On ferme le robinet d'arrêt et on nettoie ou on change la membrane." }
    ]
  });

  // ===== VALVE : valvegaz =====
  function etatVG(s) {
    var b = { arret: 'Bouton : arrêt', veilleuse: 'Bouton : veilleuse', marche: 'Bouton : marche' }[s.bouton];
    return b + ' ; ' + (s.principal ? 'gaz au brûleur' : s.veilleuse ? 'gaz à la veilleuse seulement' : 'aucun gaz') + ' ; bobine 24 V ' + (s.thermo === 'appel' && s.bouton === 'marche' ? 'alimentée' : 'au repos') + ' ; à valider';
  }
  CAT.valvegaz = valve({
    nom: 'Valve à gaz combinée', sous: "robinet, électrovanne et régulateur d'un appareil au gaz", groupe: 'Gaz', coupeDefaut: false,
    mots: 'valve à gaz, valve de gaz combinée, gas valve, combination gas valve, électrovanne, régulateur de pression, veilleuse, thermocouple, 24 V',
    menu: 'Le gaz passe seulement quand tout est sécuritaire', vue: [.4, .3, 1], vueCoupe: [.05, .12, 1],
    modes: [{ id: 'arret', nom: 'Bouton : arrêt', titre: 'Aucun gaz' }, { id: 'veilleuse', nom: 'Veilleuse', titre: 'Gaz à la veilleuse seulement' }, { id: 'marche', nom: 'Marche', titre: 'Le thermostat commande le brûleur' }],
    modeDefaut: 'marche', etat: etatVG, cles: [[GAZ_T, 'Gaz']],
    options: [{ id: 'thermo', etats: [{ id: 'satisfait', nom: 'Thermostat : satisfait', titre: 'Pas de demande de chaleur' }, { id: 'appel', nom: 'Appel', titre: 'Le thermostat demande de la chaleur' }] }],
    aide: "Touche un composant pour afficher sa fiche. « Coupe » montre les trois chambres. Change le bouton et le thermostat. « Suivant » lance les étapes.",
    fiches: {
      corps: { nom: 'Corps', en: 'valve body', court: 'Corps', role: "Un corps d'aluminium avec trois chambres le long du passage du gaz.", val: 'Modèle générique ; à valider' },
      boisseau: { nom: 'Robinet à boisseau', en: 'manual shutoff plug', court: 'Boisseau', role: "Commandé par le bouton. Il arrête tout le gaz, ou le laisse passer." },
      bouton: { nom: 'Bouton ARRÊT / VEILLEUSE / MARCHE', en: 'gas control knob', court: 'Bouton', role: "ARRÊT : aucun gaz. VEILLEUSE : gaz à la veilleuse seulement. MARCHE : le thermostat peut allumer le brûleur." },
      chapeau: { nom: "Chapeau de l'électrovanne", en: 'solenoid bonnet', court: 'Chapeau', role: "Il ferme la chambre du milieu et guide le plongeur." },
      electrovanne: { nom: 'Électrovanne 24 V', en: '24 V solenoid', court: 'Électrovanne', role: "Une bobine. Quand le thermostat demande de la chaleur, elle reçoit 24 V et soulève le clapet. Sans courant, un ressort le referme." },
      sieges: { nom: 'Sièges', en: 'seats', court: 'Sièges', role: "Les ouvertures où se posent les clapets." },
      regulateur: { nom: 'Régulateur de pression', en: 'pressure regulator', court: 'Régulateur', role: "Membrane, ressort et clapet. Il garde la pression de sortie stable. La vis est sous un capuchon.", val: 'Réglage par un technicien qualifié seulement ; à valider' },
      veilleuse: { nom: 'Sortie de veilleuse', en: 'pilot outlet', court: 'Veilleuse', role: "Un petit tube vers la veilleuse, la petite flamme qui allume le brûleur." },
      thermocouple: { nom: 'Raccord du thermocouple', en: 'thermocouple connection', court: 'Thermocouple', role: "Le thermocouple est chauffé par la veilleuse. Si elle s'éteint, il arrête le gaz." },
      sortie: { nom: 'Sortie vers le brûleur', en: 'outlet to burner', court: 'Sortie', role: "Le gaz va à l'injecteur du brûleur." },
      entree: { nom: 'Entrée du gaz', en: 'gas inlet', court: 'Entrée', role: "Vient du robinet d'arrêt de l'appareil." }
    },
    etapes: [
      { titre: 'À quoi elle sert', mode: 'marche', thermo: 'appel', cadre: 'tout', hi: ['corps', 'sortie', 'veilleuse'],
        texte: "Sur un chauffe-eau ou un générateur d'air chaud, cette valve contrôle le gaz. Elle regroupe trois choses : un robinet, une électrovanne et un régulateur." },
      { titre: 'Le bouton', mode: 'veilleuse', thermo: 'appel', cadre: 'corps', hi: ['bouton', 'boisseau', 'veilleuse'],
        texte: "En VEILLEUSE, le gaz va seulement à la veilleuse. Le thermostat a beau demander, le brûleur reste éteint." },
      { titre: "L'électrovanne", mode: 'marche', thermo: 'satisfait', cadre: 'corps', hi: ['electrovanne', 'sieges'],
        texte: "En MARCHE, le thermostat décide. Satisfait : pas de courant, le clapet reste fermé. Choisis « Appel » : la bobine soulève le clapet et le gaz passe." },
      { titre: 'Le régulateur', mode: 'marche', thermo: 'appel', cadre: 'corps', hi: ['regulateur'], plus: 'Réglage par un technicien qualifié seulement',
        texte: "La membrane et le ressort gardent la pression de sortie stable. Seul un technicien qualifié règle la vis, avec un manomètre." },
      { titre: 'Sécurité de la veilleuse', mode: 'marche', thermo: 'appel', cadre: 'tout', hi: ['thermocouple', 'veilleuse'],
        texte: "Le thermocouple sent la flamme de la veilleuse. Si elle s'éteint, la valve coupe tout le gaz. On ne contourne jamais cette sécurité." },
      { titre: 'Odeur de gaz', mode: 'arret', thermo: 'satisfait', cadre: 'tout', hi: ['bouton', 'entree'],
        texte: "Une odeur de gaz : on ne touche à aucun interrupteur. On sort du bâtiment et on appelle le distributeur ou le 911 de l'extérieur. Le réglage et l'entretien sont faits par une personne qualifiée." }
    ]
  });

/*__TEXTES__*/
  CAT.bille.fiches.siegeS = CAT.bille.fiches.siegeE; CAT.papillon.fiches.brideS = CAT.papillon.fiches.brideE;

  /* ============================== ORDRE DU MENU (ajouter l'ancre d'une nouvelle valve ici) ============================== */
  C3.catalogue = CAT;
  C3.ORDRE = ['bille', 'vanne', 'soupape', 'equerre', 'clapet', 'papillon', 'antigel', 'electrovanne', 'mitigeur', 'equilibrage', 'gaz', 'flotteur', 'pointeau', 'membrane', 'tigemontante', 'tp', 'briseVide', 'vidange', 'troisvoies', 'douche', 'cartouche', 'chasse', 'valvegaz', 'clapetressort', 'clapetbille', 'clapetlevee', 'clapetpied', 'bonhomme', 'opercule', 'prise', 'bornefontaine', 'ventouse', 'clapetegout'/*__ORDRE__*/];
})(Ventilation3D);
