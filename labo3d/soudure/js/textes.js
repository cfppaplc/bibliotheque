/* =====================================================================
   Ventilation3D.textes (Soudure par capillarité 3D) — fiches et étapes.
   Français du Québec, tutoiement. Toute valeur chiffrée est « à valider »
   (voir SOURCES.md). Aucun article de code. Seule marque : Milwaukee
   (ruban à mesurer et coupe-tube), avec l'autorisation de Jérémy.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var MSG = {
    froid: 'Pas assez chaud : la soudure ne fond pas.',
    fond: 'Assez chaud : la soudure fond au contact du cuivre. Retire la flamme.',
    plein: 'Joint plein : la soudure a rempli toute l\'emboîture, anneau argenté tout autour.',
    sale: 'Joint mal nettoyé : la soudure ne mouille pas le cuivre. Elle fait des boules et laisse un vide : ce joint va couler.',
    fige: 'Le raccord a trop refroidi : la soudure a figé avant de remplir le joint.'
  };
  function degres(s) { return Math.round(s.temp / 5) * 5; }
  var FICHES = {
    plaque: { nom: 'Plaque pare-flamme', court: 'Pare-flamme', en: 'Heat shield', role: 'Protège ce qui est sous et derrière le joint. Sur un chantier, on la place entre la flamme et le bois, l\'isolant ou les fils.',
      val: 'Sécurité : lunettes, gants, extincteur à portée de main, bonne aération. Reste sur place après le travail pour surveiller (permis de travail à chaud selon le chantier).' },
    etau: { nom: 'Étau d\'établi', court: 'Étau', en: 'Bench vise', role: 'Tient le tuyau pendant qu\'on le coupe, qu\'on le nettoie et qu\'on le soude. Serre juste assez : le cuivre s\'écrase facilement.' },
    tuyau: { nom: 'Tuyau de cuivre 3/4 po', court: 'Tuyau de cuivre', en: 'Copper tube', role: 'Tuyau rigide pour l\'eau potable. Le bout doit être coupé d\'équerre, ébavuré et sablé jusqu\'au cuivre brillant.',
      val: 'Dessiné : type L, 22,2 mm (7/8 po) de diamètre extérieur — à valider. Ne chauffe jamais un tuyau fermé ou plein d\'eau.' },
    raccord: { nom: 'Raccord à souder (manchon)', court: 'Raccord (manchon)', en: 'Solder coupling', role: 'Le tuyau entre dans l\'emboîture jusqu\'à la butée. Le mince espace qui reste entre les deux aspire la soudure fondue : c\'est la capillarité.',
      val: 'Jeu réel : environ 0,05 à 0,13 mm (0,002 à 0,005 po) — à valider. Il est grossi plus de vingt fois dans le dessin.' },
    soudure: { nom: 'Soudure dans le joint', court: 'Soudure', en: 'Solder joint', role: 'La soudure fondue remplit tout l\'espace entre le tuyau et le raccord, sur toute la profondeur. Dehors, on voit seulement un anneau argenté.',
      val: 'Bon joint : anneau complet, sans trou ni coulure.' },
    bonbonne: { nom: 'Bonbonne de propane', court: 'Bonbonne de propane', en: 'Propane cylinder', role: 'Petite bonbonne portative non rechargeable. Le chalumeau se visse dessus à la main.',
      val: '400 g (14,1 oz). Après usage : ferme le robinet et dévisse le chalumeau de la bonbonne.' },
    poignee: { nom: 'Poignée du chalumeau', court: 'Poignée (gâchette)', en: 'Torch handle', role: 'Contient le détendeur. La gâchette ouvre le gaz et fait l\'étincelle (auto-allumage). La molette règle la grosseur de la flamme.' },
    tubech: { nom: 'Tube du chalumeau', court: 'Tube coudé', en: 'Burner tube', role: 'Amène le propane de la poignée jusqu\'à la buse. Le coude permet de viser le raccord sans coucher la bonbonne.' },
    buse: { nom: 'Buse à flamme tourbillonnante', court: 'Buse', en: 'Swirl burner tip', role: 'Mélange l\'air et le propane et fait tourner la flamme. Elle enveloppe le raccord et le chauffe plus vite. Le point le plus chaud est au bout du cône bleu vif.',
      val: 'Flamme propane et air : autour de 1 900 °C (ordre de grandeur) — à valider.' },
    bobine: { nom: 'Soudure sans plomb', court: 'Soudure sans plomb', en: 'Lead-free solder', role: 'Fil de soudure tendre, bobine de 1 lb. Sur l\'eau potable, la soudure doit être sans plomb.',
      val: 'Exemples : étain-antimoine 95/5 ou étain-cuivre-argent. Fond autour de 230 °C — à valider sur la bobine.' },
    fil: { nom: 'Bout de soudure déroulé', court: 'Fil de soudure', en: 'Solder wire', role: 'On déroule un bout et on le plie pour atteindre l\'arrière du joint. C\'est le cuivre chaud qui doit faire fondre la soudure, pas la flamme.',
      val: 'Quantité : à peu près le diamètre du tuyau, donc environ 19 mm (3/4 po) de fil pour un joint 3/4 po — à valider.' },
    flux: { nom: 'Pot de flux', court: 'Flux', en: 'Soldering flux', role: 'Pâte qui garde le cuivre propre pendant qu\'on chauffe et qui aide la soudure à s\'étaler. Sans flux, la soudure ne colle pas.',
      val: 'Prends un flux prévu pour l\'eau potable. Referme le pot : la poussière le salit.' },
    pinceau: { nom: 'Pinceau à flux', court: 'Pinceau à flux', en: 'Acid brush', role: 'Petit pinceau à manche de métal. On étend le flux en couche mince, jamais avec les doigts.' },
    emeri: { nom: 'Toile d\'émeri', court: 'Toile d\'émeri', en: 'Emery cloth', role: 'Bande abrasive de plombier. On l\'enroule autour du bout du tuyau et on frotte en va-et-vient pour sabler jusqu\'au cuivre brillant.' },
    brosse: { nom: 'Brosse à raccord 4 en 1', court: 'Brosse à raccord', en: '4-in-1 fitting brush', role: 'Deux brosses pour l\'intérieur des raccords et deux trous à brosse pour le bout des tuyaux, en 1/2 po et 3/4 po. On tourne jusqu\'au cuivre brillant.' },
    coupetube: { nom: 'Coupe-tube à molette', court: 'Coupe-tube', en: 'Tubing cutter', role: 'La molette entaille le cuivre pendant que deux galets tiennent le tuyau. On tourne autour du tuyau en serrant le bouton un peu à chaque tour.',
      val: 'Coupe d\'équerre. Au dos, une lame repliable sert à ébavurer.' },
    minicoupe: { nom: 'Coupe-tube compact', court: 'Coupe-tube compact', en: 'Close-quarters cutter', role: 'Même principe que le grand, mais tout petit : pour couper un tuyau collé à un mur ou entre deux solives.' },
    alesoir: { nom: 'Alésoir conique', court: 'Alésoir', en: 'Inner-outer reamer', role: 'Enlève la bavure laissée par la coupe. Le cône ébavure l\'intérieur du tuyau ; l\'autre côté ébavure l\'extérieur.',
      val: 'Une bavure laissée en place freine l\'eau, fait du bruit et use le tuyau.' },
    ruban: { nom: 'Ruban à mesurer', court: 'Ruban à mesurer', en: 'Tape measure', role: 'Ruban de chantier de 8 m (26 pi), lame graduée en pouces et en centimètres. On accroche le bout au tuyau et on lit à la marque.',
      val: 'Compte toujours la profondeur d\'emboîture des raccords dans ta mesure.' },
    crayon: { nom: 'Crayon de menuisier', court: 'Crayon', en: 'Carpenter pencil', role: 'Fait une marque fine tout autour du tuyau, là où la molette du coupe-tube doit passer.' },
    linge: { nom: 'Linge', court: 'Linge', en: 'Rag', role: 'Sec, il enlève le surplus de flux avant de chauffer. Humide, il essuie le flux une fois le joint soudé, pendant que c\'est encore chaud.',
      val: 'Le flux laissé sur le cuivre le fait verdir avec le temps.' }
  };
  var ETAPES = [
    { titre: 'Le matériel', cadre: 'tout', hi: ['tuyau', 'raccord', 'bonbonne', 'bobine', 'flux', 'coupetube', 'ruban', 'emeri', 'brosse', 'linge'],
      texte: 'Tout est sur la plaque pare-flamme : tuyau de cuivre 3/4 po, raccord, ruban, coupe-tube, toile d\'émeri, brosse, flux, soudure sans plomb, chalumeau et linge. Touche un outil pour voir sa fiche.',
      val: 'Sécurité : lunettes, gants, extincteur à portée de main, bonne aération. Jamais de flamme sur un tuyau fermé ou plein d\'eau.' },
    { titre: 'Mesurer', cadre: 'mesurer', vue: [.02, .62, 1], hi: ['ruban', 'crayon'],
      texte: 'Accroche le ruban au bout du tuyau, lis la longueur et fais une marque fine au crayon. Compte la partie du tuyau qui entre dans le raccord : la profondeur d\'emboîture.',
      val: 'Emboîture d\'un raccord 3/4 po : environ 19 mm (3/4 po) — à valider sur ton raccord.' },
    { titre: 'Couper', cadre: 'couper', hi: ['coupetube', 'alesoir'],
      texte: 'Place la molette du coupe-tube sur la marque et tourne autour du tuyau en serrant un peu à chaque tour : la coupe sort d\'équerre. Ensuite, ébavure l\'intérieur avec l\'alésoir.',
      val: 'Serre peu à la fois : trop serrer écrase le tuyau. La bavure freine l\'eau et fait du bruit.' },
    { titre: 'Nettoyer (sabler)', cadre: 'nettoyer', hi: ['emeri', 'brosse'],
      texte: 'Sable le bout du tuyau avec la toile d\'émeri et passe la brosse dans le raccord, jusqu\'au cuivre brillant.',
      val: 'Ensuite, n\'y touche plus avec les doigts : le gras de la peau empêche la soudure de coller.' },
    { titre: 'Flux', cadre: 'nettoyer', hi: ['pinceau', 'flux'],
      texte: 'Au pinceau, mets du flux (décapant) en couche mince sur le bout du tuyau ET dans le raccord. Le flux garde le cuivre propre pendant qu\'on chauffe et aide la soudure à s\'étaler.',
      val: 'Couche mince : le surplus coule dans le tuyau.' },
    { titre: 'Emboîter à fond', cadre: 'emboiter', hi: ['raccord', 'linge'],
      texte: 'Pousse le raccord sur le tuyau jusqu\'à la butée, en tournant un peu pour étaler le flux. Essuie le surplus avec le linge.',
      val: 'Si le tuyau n\'est pas rendu à la butée, le joint est trop court.' },
    { titre: 'Souder : chauffer le raccord', cadre: 'chauffer', hi: ['buse', 'raccord'],
      texte: 'Allume et règle une flamme bleue. Chauffe LE RACCORD, pas la soudure, en bougeant la flamme autour. Le flux devient liquide et brillant, puis fume un peu : c\'est presque prêt.',
      val: function (s) { return 'Raccord : environ ' + degres(s) + ' °C. ' + (s.temp > 295 ? 'Trop chaud : le flux brûle et noircit. Retire la flamme.' : s.temp >= s.fusion ? 'Assez chaud pour faire fondre la soudure.' : s.flamme ? 'Continue de chauffer.' : 'Flamme éteinte : le raccord refroidit.'); } },
    { titre: 'Souder : toucher avec la soudure', cadre: 'toucher', hi: ['fil'],
      texte: 'Touche le joint avec la soudure, du côté opposé à la flamme. Si elle fond au contact du cuivre, c\'est assez chaud : retire la flamme. Sinon, chauffe encore un peu le raccord.',
      val: function (s) { return MSG[s.msg] || ('Raccord : environ ' + degres(s) + ' °C. Appuie sur « Soudure : toucher le joint ».'); } },
    { titre: 'Souder : la capillarité', cadre: 'joint', vue: [0, .03, 1], coupe: true, hi: [],
      texte: 'Vue en coupe. Le mince espace entre le tuyau et le raccord aspire la soudure fondue : elle fait le tour et remplit toute l\'emboîture, même vers le haut. Le jeu est grossi plus de vingt fois pour qu\'on le voie.',
      val: function (s) { return MSG[s.msg === 'fond' ? '' : s.msg] || 'Jeu réel : environ 0,05 à 0,13 mm (0,002 à 0,005 po) — à valider. Longueur de soudure : à peu près le diamètre du tuyau.'; } },
    { titre: 'Essuyer', cadre: 'inspecter', hi: ['linge', 'soudure'],
      texte: 'Laisse figer sans bouger le joint. Pendant que c\'est encore chaud, essuie le flux avec un linge humide. Inspecte : anneau argenté complet tout autour, sans trou ni coulure.',
      val: 'Après : ferme le robinet, dévisse le chalumeau de la bonbonne et surveille l\'endroit chauffé (permis de travail à chaud selon le chantier).' }
  ];
  C3.textes = Object.freeze({ FICHES: FICHES, ETAPES: ETAPES, MSG: MSG });
})(Ventilation3D);
