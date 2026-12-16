/* =====================================================================
   Ventilation3D.textes (Fournaise à air chaud 3D) — fiches et étapes.
   Contenu tiré du livre C9, module 5, section 5.4 (L4064). Français du Québec.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var FICHES = {
    carrosserie: { nom: 'Carrosserie', court: 'Carrosserie', en: 'Cabinet', role: 'Les panneaux de tôle de la fournaise. En bas : le ventilateur. Au milieu : la chambre de combustion et l\'échangeur. « Coupe » enlève les panneaux avant.' },
    retour: { nom: 'Retour d\'air', court: 'Retour d\'air', en: 'Return air', role: 'Les conduits qui ramènent l\'air froid des pièces vers la fournaise.' },
    filtre: { nom: 'Filtre', court: 'Filtre', en: 'Filter', role: 'Arrête la poussière avant le ventilateur. Un filtre bouché empêche l\'air d\'emporter la chaleur : le plénum surchauffe.', val: 'À vérifier souvent; la flèche du filtre pointe vers le ventilateur.' },
    ventilateur: { nom: 'Ventilateur (souffleur)', court: 'Ventilateur', en: 'Blower', role: 'Roue à cage d\'écureuil qui pousse l\'air autour de l\'échangeur, puis dans les conduits. Il est commandé par le contact VENTILATEUR du L4064.' },
    moteur: { nom: 'Moteur du ventilateur', court: 'Moteur', en: 'Blower motor', role: 'Moteur à plusieurs vitesses : un fil par vitesse (HI noir, MED bleu, LO rouge) et un neutre blanc. On branche une vitesse pour le chauffage, souvent la plus haute pour la climatisation. Le fil libre est isolé avec un capuchon.' },
    echangeur: { nom: 'Chambre de combustion et échangeur', court: 'Échangeur', en: 'Heat exchanger', role: 'La flamme brûle dans la chambre de combustion (réfractaire). Les gaz chauds montent dans le tambour, puis sortent par le tuyau de fumée. L\'air de la maison passe autour, sans jamais toucher aux gaz.' },
    bruleur: { nom: 'Brûleur au mazout', court: 'Brûleur', en: 'Oil burner', role: 'Le même brûleur que sur la chaudière : moteur, pompe, gicleur (au moins 100 psi), transformateur d\'allumage et cellule au CdS.' },
    protectorelais: { nom: 'Protectorelais R8184G', court: 'Protectorelais', en: 'Primary control', role: 'Démarre le brûleur sur une demande (T-T fermé) et surveille la flamme avec la cellule (F-F). Sans flamme, il se met en sécurité après 30 à 45 s : bouton rouge pour réarmer. Le contact LIMITE du L4064 est en série dans son fil noir.' },
    plenum: { nom: 'Plénum', court: 'Plénum', en: 'Plenum', role: 'La caisse de tôle au-dessus de l\'échangeur, d\'où partent les conduits d\'air chaud. C\'est l\'endroit le plus chaud du réseau d\'air : c\'est là qu\'on visse le L4064.' },
    l4064: { nom: 'Limiteur-régulateur de ventilateur L4064', court: 'L4064', en: 'Fan-limit control', role: 'Sa sonde bimétallique plonge dans l\'air du plénum. Contact VENTILATEUR (normalement ouvert) : ferme à ON, ouvre à OFF. Contact LIMITE (normalement fermé) : ouvre à 200 °F et coupe le brûleur, jamais le ventilateur.', val: 'Aiguilles : OFF 100 °F (bleue), ON 125 °F (verte), LIMITE 200 °F (rouge). L\'aiguille noire montre la température du plénum.' },
    conduits: { nom: 'Conduits et bouches d\'air', court: 'Conduits', en: 'Supply ducts', role: 'Le conduit principal et ses branches amènent l\'air chaud jusqu\'aux bouches des pièces.' },
    fumee: { nom: 'Tuyau de fumée', court: 'Tuyau de fumée', en: 'Flue pipe', role: 'Amène les gaz de combustion de l\'échangeur à la cheminée. Les points gris montrent les fumées.' },
    tirage: { nom: 'Régulateur de tirage', court: 'Régulateur de tirage', en: 'Barometric damper', role: 'Petit volet sur le tuyau de fumée : il s\'ouvre pour garder un tirage stable dans la cheminée.' },
    cheminee: { nom: 'Cheminée', court: 'Cheminée', en: 'Chimney', role: 'Évacue les gaz de combustion à l\'extérieur.' },
    thermostat: { nom: 'Thermostat', court: 'Thermostat', en: 'Thermostat', role: 'Il fait la demande de chaleur (T-T au protectorelais). L\'écran devient orange quand il demande. Anticipateur réglé à 0,2 A.' }
  };
  var ETAPES = [
    { titre: 'La fournaise au mazout', cadre: 'tout', hi: [], texte: 'Une fournaise chauffe de l\'air. Le brûleur et ses sécurités sont les mêmes que sur la chaudière; ce qui change, c\'est le ventilateur et sa commande, le L4064.' },
    { titre: 'Le chemin de l\'air', cadre: 'air', hi: ['retour', 'filtre', 'ventilateur', 'plenum', 'conduits'], texte: 'L\'air froid revient des pièces (bleu), passe dans le filtre, entre dans le ventilateur, monte autour de l\'échangeur où il se réchauffe (orange), arrive au plénum, puis part dans les conduits vers les pièces.', init: { T: 150, dem: true, vent: true } },
    { titre: 'Le brûleur et le protectorelais', cadre: 'bruleur', vue: [1, .35, .6], hi: ['bruleur', 'protectorelais', 'echangeur'], texte: 'Le brûleur souffle sa flamme dans la chambre de combustion. Le protectorelais R8184G le démarre sur une demande et surveille la flamme avec la cellule au CdS. Les gaz chauds traversent le tambour et sortent par le tuyau de fumée.', init: { T: 150, dem: true, vent: true } },
    { titre: 'Le L4064', cadre: 'l4064', hi: ['l4064', 'plenum'], texte: 'Vissé sur le plénum, il sent l\'air chaud avec sa sonde. Il décide quand le ventilateur tourne (ON et OFF) et coupe le brûleur si l\'air devient trop chaud (LIMITE). Regarde l\'aiguille noire suivre la température.', val: 'Réglages d\'usine : OFF 100 °F · ON 125 °F · LIMITE 200 °F.', init: { T: 150, dem: true, vent: true } },
    { titre: 'Cycle : la demande', cadre: 'fournaise', hi: ['bruleur', 'ventilateur'], texte: 'Le thermostat demande : le brûleur part, mais le ventilateur reste arrêté. On laisse l\'échangeur chauffer d\'abord, pour ne pas souffler de l\'air froid. Quand le plénum atteint 125 °F, le ventilateur part.', init: { T: 70, dem: true, vent: false } },
    { titre: 'Cycle : le thermostat est satisfait', cadre: 'fournaise', hi: ['ventilateur', 'l4064'], texte: 'Le brûleur s\'arrête, mais le ventilateur continue : il vide la chaleur qui reste dans l\'échangeur. Quand le plénum redescend à 100 °F, le ventilateur s\'arrête. Fin du cycle.', init: { T: 150, dem: false, vent: true } },
    { titre: 'Si ça va mal : filtre bouché', cadre: 'fournaise', hi: ['filtre', 'l4064'], texte: 'L\'air passe mal : il n\'emporte plus la chaleur. Le plénum monte à 200 °F, le contact LIMITE ouvre et coupe le brûleur. Il referme vers 175 °F et le brûleur repart. Un brûleur qui part et s\'arrête sans cesse sur sa limite, c\'est un symptôme : cherche la cause.', init: { T: 150, dem: true, filtre: true, vent: true } }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: ETAPES });
})(Ventilation3D);
