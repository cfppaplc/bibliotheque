/* =====================================================================
   Ventilation3D.textes (De la centrale à la maison 3D) — fiches et étapes.
   Français du Québec, tutoiement. Tensions : ordres de grandeur du réseau
   québécois, à valider. Aucune marque.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var FICHES = {
    reservoir: { nom: 'Réservoir', court: 'Réservoir', en: 'Reservoir', role: 'Le barrage retient l\'eau d\'une rivière. Plus l\'eau est haute derrière le barrage, plus elle a d\'énergie à donner en tombant.', val: 'Au Québec, la très grande majorité de l\'électricité vient de l\'eau.' },
    barrage: { nom: 'Barrage à voûtes multiples', court: 'Barrage (style Manic-5)', en: 'Multiple-arch dam', role: 'Modèle inspiré du barrage Daniel-Johnson (Manic-5), sur la rivière Manicouagan : une grande voûte au centre, des voûtes plus petites de chaque côté, et des contreforts entre elles. Les voûtes poussent la force de l\'eau vers les contreforts, qui l\'envoient dans le roc.', val: 'Le vrai barrage a 13 voûtes et 14 contreforts, et fait environ 214 m de haut. À Manic-5, la centrale est creusée dans le roc; ici, on la montre en bâtiment pour voir dedans.' },
    conduite: { nom: 'Conduite forcée', court: 'Conduite forcée', en: 'Penstock', role: 'Gros tuyau d\'acier qui amène l\'eau du réservoir jusqu\'à la turbine. L\'eau y prend de la vitesse en descendant.', val: 'Pour un plombier : c\'est la même idée qu\'une colonne d\'eau qui donne de la pression au bas d\'un bâtiment.' },
    centrale: { nom: 'Centrale', court: 'Centrale', en: 'Power house', role: 'Le bâtiment qui abrite les turbines et les alternateurs. « Coupe » enlève le mur avant pour voir dedans.' },
    turbine: { nom: 'Turbine', court: 'Turbine', en: 'Turbine', role: 'Roue à aubes que l\'eau fait tourner. Elle transforme l\'énergie de l\'eau en mouvement. L\'eau ressort ensuite dans la rivière, en aval.' },
    alternateur: { nom: 'Alternateur', court: 'Alternateur', en: 'Generator', role: 'Relié à la turbine par un arbre. Le rotor (rouge, avec ses électroaimants) tourne dans le stator (ses bobines) : le champ magnétique qui tourne crée la tension. C\'est l\'induction.', val: 'Sortie de l\'alternateur : de l\'ordre de 13 800 V (13,8 kV), à 60 Hz — à valider.' },
    transfoEleve: { nom: 'Transformateur élévateur', court: 'Transfo élévateur', en: 'Step-up transformer', role: 'Monte la tension pour le voyage. Plus la tension est haute, plus le courant est faible pour la même puissance : moins de pertes dans les fils.', val: 'Jusqu\'à 735 000 V sur les grandes lignes du Québec.' },
    pylones: { nom: 'Pylônes', court: 'Pylônes', en: 'Transmission towers', role: 'Tours d\'acier qui portent les lignes au-dessus de la forêt. Les isolateurs empêchent le courant de passer dans la tour.' },
    lignes: { nom: 'Lignes de transport', court: 'Lignes 735 kV', en: 'Transmission lines', role: 'Trois conducteurs (trois phases) qui transportent l\'électricité du Nord jusqu\'aux villes, sur des centaines de kilomètres.', val: 'Les points jaunes montrent le courant. En réalité, ce n\'est pas un électron qui fait le voyage : la poussée se transmet presque à la vitesse de la lumière.' },
    poste: { nom: 'Poste source', court: 'Poste source', en: 'Substation', role: 'Près des villes, des transformateurs baissent la tension pour la distribution dans les rues.', val: 'Sortie : de l\'ordre de 25 000 V (25 kV) — à valider.' },
    poteaux: { nom: 'Ligne de distribution', court: 'Distribution 25 kV', en: 'Distribution line', role: 'Les poteaux de bois portent les fils qui passent dans les rues et les rangs.' },
    transfoRue: { nom: 'Transformateur de rue', court: 'Transfo de rue', en: 'Pole transformer', role: 'La dernière baisse de tension, sur le poteau (ou dans un boîtier vert au sol). Il donne trois fils à la maison : deux phases et un neutre.', val: '120 V entre une phase et le neutre; 240 V entre les deux phases.' },
    maison: { nom: 'Maison', court: 'Maison', en: 'House', role: 'Le branchement arrive au mât, passe par le compteur, puis entre au panneau. « Coupe » enlève le mur avant.' },
    panneau: { nom: 'Panneau électrique', court: 'Panneau', en: 'Electrical panel', role: 'Distribue le courant dans les circuits de la maison, chacun protégé par son disjoncteur.' },
    chauffeeau: { nom: 'Chauffe-eau électrique', court: 'Chauffe-eau', en: 'Water heater', role: 'Le bout du voyage pour un plombier : ses éléments de 240 V transforment l\'électricité en chaleur.', val: 'Un élément de 4500 W tire environ 19 A en 240 V.' }
  };
  var ETAPES = [
    { titre: 'Le voyage du courant', cadre: 'tout', hi: [], texte: 'Du réservoir du Nord jusqu\'au chauffe-eau de la maison : suis le chemin de l\'électricité, étape par étape. La maquette n\'est pas à l\'échelle : en réalité, la centrale est souvent à plus de 1 000 km.' },
    { titre: 'Le réservoir et le barrage', cadre: 'reservoir', vue: [1, .55, .55], hi: ['reservoir', 'barrage'], texte: 'Le barrage, inspiré de Manic-5, retient l\'eau de la rivière. L\'eau haute derrière le barrage est une réserve d\'énergie : en tombant, elle pourra faire tourner une turbine.' },
    { titre: 'La conduite forcée', cadre: 'conduite', hi: ['conduite'], texte: 'L\'eau entre dans la conduite forcée et descend vers la centrale en prenant de la vitesse. Les points bleus montrent l\'eau.' },
    { titre: 'La turbine', cadre: 'centrale', hi: ['turbine'], texte: 'L\'eau frappe les aubes de la turbine et la fait tourner, puis elle ressort dans la rivière. L\'énergie de l\'eau devient un mouvement de rotation.', vue: [.3, .5, 1] },
    { titre: 'L\'alternateur', cadre: 'alternateur', hi: ['alternateur'], texte: 'L\'arbre de la turbine fait tourner le rotor de l\'alternateur. Ses électroaimants tournent devant les bobines du stator : c\'est l\'induction, et une tension alternative apparaît.', val: 'Environ 13,8 kV à la sortie de l\'alternateur (à valider).', vue: [.3, .45, 1] },
    { titre: 'Le transformateur élévateur', cadre: 'elevateur', hi: ['transfoEleve'], texte: 'Le transformateur monte la tension. Pour la même puissance, une tension plus haute veut dire un courant plus faible : moins de pertes dans les longues lignes.', val: 'Jusqu\'à 735 kV.' },
    { titre: 'Les lignes de transport', cadre: 'lignes', hi: ['pylones', 'lignes'], texte: 'Les pylônes portent trois conducteurs, un par phase, au-dessus de la forêt boréale. Les points jaunes montrent le courant qui voyage vers le sud.', val: 'Le Québec a mis en service les premières lignes à 735 kV au monde, en 1965.' },
    { titre: 'Le poste source', cadre: 'poste', hi: ['poste'], texte: 'Près de la ville, le poste source baisse la tension pour la distribution dans les rues.', val: 'Environ 25 kV (à valider).' },
    { titre: 'La distribution', cadre: 'distribution', hi: ['poteaux'], texte: 'Les fils de distribution passent sur les poteaux de bois, le long des rues et des rangs.' },
    { titre: 'Le transformateur de rue', cadre: 'rue', hi: ['transfoRue'], texte: 'Le transformateur sur le poteau fait la dernière baisse. Trois fils partent vers la maison : deux phases et un neutre.', val: '120 V phase-neutre · 240 V entre les deux phases.' },
    { titre: 'La maison', cadre: 'maison', hi: ['maison', 'panneau', 'chauffeeau'], texte: 'Le courant passe par le compteur, entre au panneau, puis va dans les circuits. Ici, il arrive au chauffe-eau électrique de 240 V : l\'énergie de la rivière devient de l\'eau chaude.', vue: [.25, .45, 1] }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: ETAPES });
})(Ventilation3D);
