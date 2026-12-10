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
  CAT.bille.fiches.siegeS = CAT.bille.fiches.siegeE; CAT.papillon.fiches.brideS = CAT.papillon.fiches.brideE;

  /* ============================== ORDRE DU MENU (ajouter l'ancre d'une nouvelle valve ici) ============================== */
  C3.catalogue = CAT;
  C3.ORDRE = ['bille', 'vanne', 'soupape', 'equerre', 'clapet', 'papillon'/*__ORDRE__*/];
})(Ventilation3D);
