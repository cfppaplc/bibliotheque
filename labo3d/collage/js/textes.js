/* =====================================================================
   Ventilation3D.textes (Collage ABS et PVC 3D) — fiches, étapes et pastille.
   Français du Québec, tutoiement, phrases courtes. Toute valeur chiffrée est
   « à valider » (voir SOURCES.md). Aucun article de code. Aucune marque.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var MSG = {
    etanche: 'Joint étanche : pas une goutte.',
    fuite: 'Ça fuit à l\'entrée du raccord : le joint est à refaire (on coupe et on recommence).'
  };
  var UI = {
    methodes: [
      { id: 'abs', nom: 'ABS', titre: 'Tuyau noir, colle ABS en une étape', sous: 'ABS, colle en une étape', etiquette: 'Collage · ABS',
        defaut: 'Joint ABS collé. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » montre les deux plastiques soudés ensemble.' },
      { id: 'pvc', nom: 'PVC', titre: 'Tuyau blanc, apprêt violet puis colle PVC', sous: 'PVC, apprêt puis colle', etiquette: 'Collage · PVC',
        defaut: 'Joint PVC collé. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » montre les deux plastiques soudés ensemble.' }],
    quals: [{ id: 'bon', nom: 'Bon joint', titre: 'Joint bien fait' },
            { id: 'mauvais', nom: 'Mauvais joint', titre: 'Pas emboîté à fond, colle sur une seule surface' }],
    iCoupe: { abs: 10, pvc: 10 }
  };
  var FICHES = {
    etabli: { nom: 'Établi — sécurité', court: 'Établi', en: 'Workbench', role: 'La colle et l\'apprêt dégagent des vapeurs. Travaille dans un endroit bien aéré. Pas de flamme ni d\'étincelle autour : c\'est inflammable. Porte des gants et des lunettes.',
      val: 'Ne mélange pas ABS et PVC, sauf avec une colle de transition prévue pour ça ; à valider selon le produit' },
    selle: { nom: 'Selle de support', court: 'Selle', en: 'Pipe saddle', role: 'Tient le tuyau à la bonne hauteur pour travailler.' },
    tuyau: { nom: 'Tuyau d\'évacuation 3 po', court: 'Tuyau', en: 'DWV pipe', role: 'ABS noir ou PVC blanc. Le bout doit être coupé d\'équerre, ébavuré et chanfreiné. Propre et sec avant la colle.',
      val: 'Diamètre extérieur 88,9 mm (3,5 po) ; paroi dessinée 5,5 mm ; à valider selon le tuyau' },
    raccord: { nom: 'Manchon à coller', court: 'Raccord', en: 'Socket coupling', role: 'Le tuyau entre dans l\'emboîture jusqu\'à la butée. La colle ramollit le tuyau et le raccord : ils se soudent en une seule pièce.',
      val: 'Profondeur d\'emboîtement 3 po : environ 38 mm (1 1/2 po) ; à valider sur le raccord' },
    scie: { nom: 'Scie à dos', court: 'Scie à dos', en: 'Back saw', role: 'Lame fine et raide, renforcée par un dos d\'acier. On coupe d\'équerre, sans forcer. Une boîte à onglets ou un coupe-tube à plastique aident à couper droit.' },
    lime: { nom: 'Lime', court: 'Lime', en: 'File', role: 'Enlève les bavures et fait un petit chanfrein sur le bord extérieur. Sans chanfrein, le bout du tuyau pousse la colle hors du raccord.',
      val: 'Chanfrein : environ 1,5 mm à 10 ou 15° ; à valider' },
    appret: { nom: 'Apprêt violet (PVC)', court: 'Apprêt', en: 'Primer', role: 'Nettoie et ramollit le PVC avant la colle. La couleur violette montre à l\'inspecteur que l\'apprêt a été mis.',
      val: 'Obligatoire ou non selon la colle et le règlement ; à valider' },
    colle: { nom: 'Colle (ciment-solvant)', court: 'Colle', en: 'Solvent cement', role: 'Ce n\'est pas une vraie colle : elle dissout un peu le plastique. Les deux surfaces se mélangent et se soudent en séchant. On prend la colle faite pour le plastique du tuyau.',
      val: 'ABS : colle en une étape, sans apprêt ; PVC : apprêt puis colle PVC ; à valider selon le produit' },
    chiffon: { nom: 'Chiffon', court: 'Chiffon', en: 'Rag', role: 'Nettoie le bout du tuyau avant la colle. Après l\'emboîtement, il essuie le surplus de colle à l\'extérieur.' },
    ruban: { nom: 'Ruban à mesurer', court: 'Ruban à mesurer', en: 'Tape measure', role: 'On mesure en comptant la partie qui entre dans le raccord : la profondeur d\'emboîtement.' },
    marqueur: { nom: 'Crayon marqueur', court: 'Marqueur', en: 'Marker', role: 'Fait la marque de coupe, la marque de profondeur et la marque d\'alignement pendant l\'essai à sec.' }
  };
  function etapes(m) {
    var pvc = m === 'pvc';
    return [
      { titre: 'Le matériel', cadre: 'tout', hi: pvc ? ['tuyau', 'raccord', 'scie', 'appret', 'colle', 'lime'] : ['tuyau', 'raccord', 'scie', 'colle', 'lime'],
        texte: pvc ? 'Collage du PVC : apprêt violet, puis colle PVC. La colle ramollit les deux plastiques et ils se soudent. Touche un objet pour voir sa fiche.'
                   : 'Collage de l\'ABS : une seule colle, sans apprêt. La colle ramollit les deux plastiques et ils se soudent. Touche un objet pour voir sa fiche.',
        val: 'Bonne aération ; pas de flamme ; gants et lunettes ; à valider selon la fiche du produit' },
      { titre: 'Mesurer', cadre: 'mesurer', vue: [0, .45, 1], hi: ['ruban', 'marqueur'],
        texte: 'Accroche le ruban au bout du tuyau. Compte la profondeur d\'emboîtement du raccord. Fais une marque de coupe.',
        val: 'Profondeur 3 po : environ 38 mm (1 1/2 po) ; à valider sur le raccord' },
      { titre: 'Couper d\'équerre', cadre: 'couper', vue: [1, .55, .75], hi: ['scie'],
        texte: 'Scie sur la marque, bien d\'équerre, sans forcer. Une coupe de travers laisse un vide au fond du raccord.',
        val: 'Boîte à onglets ou coupe-tube à plastique pour couper droit' },
      { titre: 'Ébavurer et chanfreiner', cadre: 'chanfrein', vue: [.8, .55, 1], hi: ['lime'],
        texte: 'Enlève les bavures dedans et dehors. Fais un petit chanfrein sur le bord extérieur. Sinon, le bout pousse la colle hors du raccord.',
        val: 'Chanfrein : environ 1,5 mm à 10 ou 15° ; à valider' },
      { titre: 'Essai à sec', cadre: 'sec', hi: ['raccord', 'marqueur'],
        texte: 'Emboîte sans colle pour vérifier. Le tuyau doit entrer au moins au tiers, un peu serré. Trace la marque d\'alignement sur le tuyau et le raccord, puis la profondeur. Retire le raccord.',
        val: 'Essai à sec : serré mais pas forcé ; à valider selon le fabricant' },
      { titre: pvc ? 'Apprêt' : 'Apprêt (pas pour l\'ABS)', cadre: 'appret', hi: pvc ? ['appret'] : [],
        texte: pvc ? 'Étends l\'apprêt violet sur le bout du tuyau, puis dans le raccord. Il nettoie et ramollit le PVC. Passe à la colle pendant que c\'est encore humide.'
                   : 'Avec l\'ABS, la colle se met en une seule étape : pas d\'apprêt. Le bout doit seulement être propre et sec.',
        val: pvc ? 'Apprêt sur toute la profondeur, encore humide pour la colle ; à valider' : 'ABS : pas d\'apprêt ; à valider selon la colle' },
      { titre: 'Colle', cadre: 'appret', hi: ['colle'],
        texte: 'Mets une couche généreuse sur le tuyau, une couche mince dans le raccord, puis encore un peu sur le tuyau. Travaille vite : la colle sèche.',
        val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : colle sur le tuyau seulement, rien dans le raccord' : 'Tuyau, raccord, puis tuyau encore ; à valider selon le produit'; } },
      { titre: 'Emboîter d\'un coup', cadre: 'emboiter', hi: ['raccord'],
        texte: 'Tout de suite, pousse le raccord à fond d\'un seul coup. Donne un quart de tour en finissant : les marques d\'alignement se retrouvent face à face.',
        val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : le raccord s\'arrête avant la butée' : 'À fond jusqu\'à la butée ; quart de tour'; } },
      { titre: 'Tenir 30 secondes', cadre: 'emboiter', hi: [],
        texte: 'Tiens le joint sans bouger. La colle fait gonfler le plastique : le tuyau veut ressortir. Lâche trop tôt et il recule.',
        val: function (s) { return s.compte > .5 ? 'Tiens encore ' + Math.ceil(s.compte) + ' s' : 'C\'est bon : tu peux lâcher'; } },
      { titre: 'Essuyer le surplus', cadre: 'essuyer', hi: ['chiffon'],
        texte: 'Un petit bourrelet de colle tout le tour, c\'est bon signe. Essuie le surplus avec le chiffon.',
        val: 'Pas de bourrelet = pas assez de colle' },
      { titre: 'Temps de prise', cadre: 'joint', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
        texte: 'Vue en coupe. La colle a ramolli la peau du tuyau et celle du raccord. En séchant, elles se mélangent et deviennent une seule pièce : une soudure à froid. Attends avant l\'essai à l\'eau.',
        val: function (s) { return s.qual === 'mauvais' ? 'Mauvais joint : pas à fond et colle d\'un seul côté ; les surfaces ne se soudent pas' : 'Temps de prise avant l\'essai : selon la température et la grosseur ; à valider sur le pot'; } },
      { titre: 'Essai à l\'eau', cadre: 'eau', vue: [0, .03, 1], coupe: true, hi: [], reperes: true,
        texte: 'On remplit le tuyau. Le joint soudé ne laisse rien passer. Un joint sec fuit dès qu\'il y a de la pression.',
        val: function (s) { return MSG[s.msg] || 'L\'eau arrive'; } }
    ];
  }
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: { abs: etapes('abs'), pvc: etapes('pvc') }, MSG: MSG, UI: UI });
})(Ventilation3D);
