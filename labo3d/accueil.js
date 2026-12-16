/* Labo 3D — catalogue (vitrine, 8 déc.) : vraies images 3D, vedette, filtres et recherche.
   Données des situations : donnees-plomberie.js (généré par assembler.sh). */
(function () {
  'use strict';
  var APPAREILS = [
    { id: 'atelier', f: 'AT', et: 'Atelier', titre: 'Atelier 3D', href: 'atelier/index.html', resume: 'Dessine tes tuyaux en unifilaire : raccords, pentes et code en direct.',
      mots: 'atelier construire montage dessiner unifilaire iso raccords tuyaux banque abs pvc cuivre pex vérifier code liste matériel' },
    { id: 'chauffage', f: 'CH', et: 'Chauffage', titre: 'Brûleur au mazout', href: 'chauffage/index.html', resume: 'Vue éclatée, coupe et mise en marche.',
      mots: 'brûleur mazout huile gicleur pompe ventilateur électrodes transformateur allumage flamme cellule cad tube de souffle déflecteur chauffage' },
    { id: 'thermopompe', f: 'CL', et: 'Climatisation', titre: 'Thermopompe murale', href: 'thermopompe/index.html', resume: 'Le cycle du réfrigérant : climatisation, chauffage et dégivrage.',
      mots: 'thermopompe climatiseur air climatisé mini-split mural réfrigérant compresseur vanne 4 voies inversion détendeur évaporateur condenseur serpentin dégivrage r-410a' },
    { id: 'ventilation', f: 'VE', et: 'Ventilation', titre: 'Centrale de ventilation', href: 'ventilation/index.html', resume: 'Filtres, serpentins, condensat et ventilateur.',
      mots: 'ventilation centrale traitement air cta filtres chambre serpentin chauffage refroidissement condensat siphon volets ventilateur courroie manomètre antigel économiseur gaines' },
    { id: 'echangeur', f: 'VE', et: 'Ventilation', titre: 'Échangeur d\'air', href: 'echangeur/index.html', resume: 'Le VRC de maison : noyau, filtres, dégivrage et drain.',
      mots: 'ventilation échangeur air vrc vre récupérateur chaleur noyau courants croisés filtres dégivrage condensat drain bouches conduits maison sous-sol équilibrage' },
    { id: 'pc-circulateur', f: 'CH', et: 'Chauffage', titre: 'Circulateur', href: 'pieces/index.html#circulateur', resume: 'La roue qui pousse l\'eau dans le réseau. Mode bloqué.',
      mots: 'chauffage eau chaude pièce circulateur pompe rotor noyé roue volute stator bobinage brides' },
    { id: 'pc-vase', f: 'CH', et: 'Chauffage', titre: 'Vase d\'expansion', href: 'pieces/index.html#vase', resume: 'La membrane qui laisse l\'eau prendre sa place en chauffant.',
      mots: 'chauffage eau chaude pièce vase expansion membrane coussin air pression gonflage crevée' },
    { id: 'pc-soupape', f: 'CH', et: 'Chauffage', titre: 'Soupape de sûreté', href: 'pieces/index.html#soupape', resume: 'Elle s\'ouvre quand il y a trop de pression.',
      mots: 'chauffage eau chaude pièce soupape sûreté sécurité pression clapet ressort levier décharge' },
    { id: 'pc-purgeur', f: 'CH', et: 'Chauffage', titre: 'Purgeur d\'air', href: 'pieces/index.html#purgeur', resume: 'Le flotteur qui laisse sortir l\'air du réseau.',
      mots: 'chauffage eau chaude pièce purgeur air automatique flotteur pointeau bulles évent' },
    { id: 'pc-vanne3', f: 'CH', et: 'Chauffage', titre: 'Vanne 3 voies', href: 'pieces/index.html#vanne3', resume: 'Elle mélange l\'eau chaude et l\'eau de retour.',
      mots: 'chauffage eau chaude pièce vanne mélangeuse 3 voies trois boisseau moteur actionneur mélange' },
    { id: 'pc-clapet', f: 'CH', et: 'Chauffage', titre: 'Clapet antiretour', href: 'pieces/index.html#clapet', resume: 'Le battant qui empêche l\'eau de revenir.',
      mots: 'chauffage eau chaude pièce clapet antiretour retenue battant gravité circulateur' },
    { id: 'pc-aquastat', f: 'CH', et: 'Chauffage', titre: 'Aquastat à immersion L4006A', href: 'pieces/index.html#aquastat', resume: 'Le contact qui coupe le brûleur quand l\'eau est assez chaude.',
      mots: 'chauffage eau chaude pièce aquastat l4006a immersion haute limite bulbe puits doigt de gant capillaire soufflet contact consigne différentiel cadran brûleur électrique' },
    { id: 'pc-relais', f: 'CH', et: 'Chauffage', titre: 'Relais de commutation RA832A', href: 'pieces/index.html#relais', resume: 'Le thermostat 24 V commande un circulateur 120 V.',
      mots: 'chauffage eau chaude pièce relais commutation ra832a r832 transformateur 24 v 120 v bobine armature contacts bornes t t thermostat circulateur brûleur électrique' },
    { id: 'pc-valvezone', f: 'CH', et: 'Chauffage', titre: 'Valve de zone V8043E', href: 'pieces/index.html#valvezone', resume: 'Elle ouvre une zone quand son thermostat appelle.',
      mots: 'chauffage eau chaude pièce valve de zone motorisée v8043 v8043e zonage moteur 24 v fin de course boule siège levier manuel thermostat circulateur électrique' },
    { id: 'pc-chaudiere', f: 'CH', et: 'Chauffage', titre: 'Chaudière électrique BTH Ultra', href: 'pieces/index.html#chaudiere', resume: 'Quatre éléments chauffent l\'eau, un stage à la fois.',
      mots: 'chauffage eau chaude pièce chaudière électrique chaudiere electrique bth ultra éléments chauffants stages contacteur relais contrôleur sonde extérieure haute limite 240 v' },
    { id: 'pc-transfo', f: 'CH', et: 'Chauffage', titre: 'Transformateur 24 V AT72D', href: 'pieces/index.html#transfo', resume: 'Il change le 120 V en 24 V pour les commandes.',
      mots: 'chauffage pièce transformateur transfo at72d 24v 24 v 120 v 40 va classe 2 primaire secondaire noyau enroulement bobine marettes thermostat électrique' },
    { id: 'pc-collecteur', f: 'CH', et: 'Chauffage', titre: 'Collecteur de plancher radiant', href: 'pieces/index.html#collecteur', resume: 'Il partage l\'eau chaude entre les boucles du plancher.',
      mots: 'chauffage eau chaude pièce collecteur nourrice plancher radiant plancher chauffant pex débitmètre boucles tête électrothermique zones dalle équilibrage' },
    { id: 'pc-condensation', f: 'CH', et: 'Chauffage', titre: 'Chaudière à condensation', href: 'pieces/index.html#condensation', resume: 'Elle récupère la chaleur de la vapeur des fumées.',
      mots: 'chauffage pièce chaudière à condensation gaz murale brûleur prémélange modulant ventilateur échangeur serpentin inox siphon neutraliseur condensat avaloir évent concentrique pvc sonde extérieure' },
    { id: 'pc-plinthe', f: 'CH', et: 'Chauffage', titre: 'Plinthe à eau chaude', href: 'pieces/index.html#plinthe', resume: 'L\'air se réchauffe sur les ailettes et monte.',
      mots: 'chauffage eau chaude pièce plinthe convecteur baseboard ailettes tube cuivre volet purgeur convection' },
    { id: 'pc-radiateur', f: 'CH', et: 'Chauffage', titre: 'Radiateur en fonte', href: 'pieces/index.html#radiateur', resume: 'L\'eau chaude entre en haut et ressort en bas.',
      mots: 'chauffage eau chaude pièce radiateur fonte colonnes robinet thermostatique purgeur clé air rayonnement convection' },
    { id: 'pc-separateurs', f: 'CH', et: 'Chauffage', titre: 'Séparateurs d\'air et hydraulique', href: 'pieces/index.html#separateurs', resume: 'Ils retirent l\'air et séparent deux circuits.',
      mots: 'chauffage eau chaude pièce séparateur d\'air coalescence microbulles purgeur séparateur hydraulique bouteille de mélange découplage boue circulateur' },
    { id: 'pc-thermostat', f: 'CH', et: 'Chauffage', titre: 'Thermostats', href: 'pieces/index.html#thermostat', resume: 'Le contact R–W ferme quand la pièce a froid.',
      mots: 'chauffage pièce thermostat bilame mercure ampoule électronique programmable bornes r w c g y consigne différentiel anticipateur 24 v' },
    { id: 'pc-relaisem', f: 'CH', et: 'Chauffage', titre: 'Relais électromagnétique', href: 'pieces/index.html#relaisem', resume: 'Une petite tension en bobine commande une grosse.',
      mots: 'chauffage pièce relais électromagnétique bobine armature contact normalement ouvert fermé no nf commun a1 a2 13 14 24 v 120 v schéma à échelle échelon l1 l2 s1 t1 cr1 transformateur pompe boîte de jonction coffret marrette câble classe 2 neutre phase' },
    { id: 'fournaise', f: 'CH', et: 'Chauffage', titre: 'Fournaise à air chaud', href: 'fournaise/index.html', resume: 'Fournaise au mazout : L4064, cycle du ventilateur, filtre bouché.',
      mots: 'fournaise air chaud mazout L4064 fan limit limiteur régulateur ventilateur souffleur plénum filtre échangeur chambre combustion brûleur protectorelais R8184G retour conduits cheminée tirage C9 module 5 dispositifs électriques' },
    { id: 'fournaise-elec', f: 'CH', et: 'Chauffage', titre: 'Fournaise électrique', href: 'fournaise/electrique.html', resume: '15 kW : séquenceur, éléments un après l\'autre, climatisation.',
      mots: 'fournaise électrique éléments chauffants 5 kW 15 kW séquenceur 24A34 bilame délais H1-20 C40-110 bornier Rh Rc W1 W2 W3 G Y C ventilateur vitesse climatisation limite C9 section 5.5' },
    { id: 'centrale', f: 'CH', et: 'Chauffage', titre: 'De la centrale à la maison', href: 'centrale/index.html', resume: 'Le voyage du courant : barrage, alternateur, lignes, transfo, panneau.',
      mots: 'électricité centrale barrage réservoir turbine alternateur induction transformateur élévateur pylône ligne 735 kV poste distribution 25 kV transfo de rue 120 240 V panneau chauffe-eau compétence 5 composants électriques' },
    { id: 'soudure', f: 'PL', et: 'Plomberie', titre: 'Soudure par capillarité', href: 'soudure/index.html', resume: 'Mesurer, couper, nettoyer, flux, souder, essuyer.',
      mots: 'plomberie soudure souder capillarité capillaire cuivre tuyau raccord chalumeau turbo torche propane flux décapant toile émeri sabler coupe-tube étain brasage' },
    { id: 'ap-chauffeeau', f: 'PL', et: 'Plomberie', titre: 'Chauffe-eau électrique', href: 'appareils/index.html#chauffe-eau', resume: 'Deux éléments, jamais en même temps : qui chauffe et quand.',
      mots: 'plomberie appareils chauffe-eau électrique réservoir élément thermostat anode tube plongeur soupape température pression limiteur eau chaude' },
    { id: 'ap-toilette', f: 'PL', et: 'Plomberie', titre: 'Toilette', href: 'appareils/index.html#toilette', resume: 'La chasse en quatre temps : le siphon s\'amorce puis se désamorce.',
      mots: 'plomberie appareils toilette cuvette réservoir chasse siphon garde d eau clapet flotteur robinet de remplissage anneau de cire bride' },
    { id: 'ap-puisard', f: 'PL', et: 'Plomberie', titre: 'Pompe de puisard', href: 'appareils/index.html#puisard', resume: 'Le flotteur démarre la pompe quand l\'eau monte.',
      mots: 'plomberie appareils pompe de puisard fosse de retenue drain français flotteur clapet de retenue sous-sol' },
    { id: 'ap-chauffe-eau-gaz', f: 'PL', et: 'Plomberie', titre: 'Chauffe-eau au gaz', href: 'appareils/index.html#chauffe-eau-gaz', resume: 'Le brûleur, le carneau et le coupe-tirage.',
      mots: 'plomberie appareils chauffe-eau gaz naturel carneau chicane brûleur veilleuse thermocouple valve à gaz coupe-tirage évent tirage refoulement monoxyde' },
    { id: 'ap-instantane', f: 'PL', et: 'Plomberie', titre: 'Chauffe-eau instantané', href: 'appareils/index.html#instantane', resume: 'Sans réservoir : le débit allume le brûleur.',
      mots: 'plomberie appareils chauffe-eau instantané sans réservoir condensation détecteur de débit échangeur modulant détartrage condensat' },
    { id: 'ap-adoucisseur', f: 'PL', et: 'Plomberie', titre: 'Adoucisseur d\'eau', href: 'appareils/index.html#adoucisseur', resume: 'La résine capte le calcium, la saumure la régénère.',
      mots: 'plomberie appareils adoucisseur eau dure résine saumure sel régénération contre-lavage calcium magnésium sodium dureté grains' },
    { id: 'ap-submersible', f: 'PL', et: 'Plomberie', titre: 'Pompe submersible', href: 'appareils/index.html#submersible', resume: 'Puits profond : la pompe pousse l\'eau d\'étage en étage.',
      mots: 'plomberie appareils pompe submersible puits profond multicellulaire étages adaptateur sans fosse pitless tubage nappe pressostat réservoir' },
    { id: 'ap-siphon', f: 'PL', et: 'Plomberie', titre: 'Siphon en P', href: 'appareils/index.html#siphon', resume: 'La garde d\'eau, l\'évent, et le siphon en S interdit.',
      mots: 'plomberie évacuation siphon en p garde d eau évent siphonnage autosiphonnage siphon en s lavabo renvoi gaz d égout' },
    { id: 'ap-avaloir', f: 'PL', et: 'Plomberie', titre: 'Avaloir de sol', href: 'appareils/index.html#avaloir', resume: 'L\'amorceur garde le siphon plein.',
      mots: 'plomberie évacuation avaloir de sol drain de plancher amorceur de siphon garde d eau évaporation odeur' },
    { id: 'ap-graisse', f: 'PL', et: 'Plomberie', titre: 'Séparateur de graisse', href: 'appareils/index.html#graisse', resume: 'La graisse flotte et reste dans le boîtier.',
      mots: 'plomberie évacuation séparateur de graisse intercepteur restaurant chicanes régulateur de débit' },
    { id: 'ap-septique', f: 'PL', et: 'Plomberie', titre: 'Fosse septique', href: 'appareils/index.html#septique', resume: 'La fosse sépare, le champ d\'épuration filtre.',
      mots: 'plomberie évacuation fosse septique champ d épuration préfiltre boîte de distribution boues écume vidange' },
    { id: 'ap-regard', f: 'PL', et: 'Plomberie', titre: 'Regard de nettoyage', href: 'appareils/index.html#regard', resume: 'Sur le branchement d\'égout, pour passer le furet.',
      mots: 'plomberie évacuation regard de nettoyage bouchon furet branchement d égout drain de bâtiment pente' },
    { id: 'press', f: 'PL', et: 'Plomberie', titre: 'Sertissage du cuivre', href: 'press/index.html', resume: 'Sans flamme : le joint torique écrasé par la sertisseuse.',
      mots: 'plomberie sertissage cuivre press raccord à sertir joint torique sertisseuse mâchoire milwaukee sans flamme' },
    { id: 'collage', f: 'PL', et: 'Plomberie', titre: 'Collage ABS et PVC', href: 'collage/index.html', resume: 'Apprêt, colle, quart de tour : les plastiques se soudent.',
      mots: 'plomberie collage colle abs pvc apprêt violet solvant évacuation emboîtement chanfrein' },
    { id: 'filetage', f: 'PL', et: 'Plomberie', titre: 'Filetage de l\'acier', href: 'filetage/index.html', resume: 'Filière, pâte et deux clés : les filets coniques qui scellent.',
      mots: 'plomberie filetage fileter acier noir filière coussinets npt pâte à joint ruban ptfe clé à tuyau gaz' },
    { id: 'brasage', f: 'PL', et: 'Plomberie', titre: 'Brasage fort', href: 'brasage/index.html', resume: 'Alliage à l\'argent et azote : l\'intérieur reste propre.',
      mots: 'plomberie brasage fort argent baguette acétylène azote purge calamine réfrigération' },
    { id: 'compression', f: 'PL', et: 'Plomberie', titre: 'Compression et évasement', href: 'compression/index.html', resume: 'La bague de laiton ou le cône à 45° : ce qui fait l\'étanchéité.',
      mots: 'plomberie compression bague olive évasement flare 45 cuivre mou outil à évaser raccord mécanique' },
    { id: 'pex', f: 'PL', et: 'Plomberie', titre: 'Raccords PEX', href: 'pex/index.html', resume: 'Sertissage à bague de cuivre ou expansion : la coupe du joint.',
      mots: 'plomberie pex raccord sertissage sertir bague cuivre expansion expanseur pex-a cannelé jauge coupe-tube milwaukee' },
    { id: 'pp-reducteur', f: 'PL', et: 'Plomberie', titre: 'Réducteur de pression', href: 'pieces-plomberie/index.html#reducteur', resume: 'Le ressort contre la membrane : une pression de sortie stable.',
      mots: 'plomberie réducteur de pression régulateur detendeur membrane ressort clapet crépine manomètre eau potable alimentation' },
    { id: 'pp-dar', f: 'PL', et: 'Plomberie', titre: 'Dispositif antirefoulement', href: 'pieces-plomberie/index.html#dar', resume: 'Deux clapets et une soupape de décharge protègent l\'eau potable.',
      mots: 'plomberie dispositif antirefoulement dar pression réduite clapet de retenue soupape de décharge refoulement siphonnage contre-pression raccordement croisé brise-vide eau potable' },
    { id: 'pp-pompejet', f: 'PL', et: 'Plomberie', titre: 'Pompe à jet', href: 'pieces-plomberie/index.html#pompejet', resume: 'La buse et le venturi aspirent l\'eau du puits.',
      mots: 'plomberie pompe à jet puits éjecteur buse venturi roue amorçage clapet de pied pressostat réservoir sous pression vessie' },
    { id: 'va-bille', f: 'PL', et: 'Plomberie', titre: 'Robinet à bille', href: 'valves/index.html#bille', resume: 'Quart de tour : la bille percée ouvre ou ferme.',
      mots: 'plomberie valves vannes robinetterie robinet à bille valve à bille tournant sphérique quart de tour ball valve arrêt' },
    { id: 'va-vanne', f: 'PL', et: 'Plomberie', titre: 'Robinet-vanne', href: 'valves/index.html#vanne', resume: 'Le coin monte entre deux sièges : passage direct.',
      mots: 'plomberie valves vannes robinetterie robinet-vanne vanne à passage direct gate opercule coin volant arrêt' },
    { id: 'va-soupape', f: 'PL', et: 'Plomberie', titre: 'Robinet à soupape', href: 'valves/index.html#soupape', resume: 'Le clapet descend sur son siège : fait pour régler.',
      mots: 'plomberie valves vannes robinetterie robinet à soupape globe valve réglage clapet siège cloison' },
    { id: 'va-equerre', f: 'PL', et: 'Plomberie', titre: 'Robinet d\'arrêt d\'équerre', href: 'valves/index.html#equerre', resume: 'Sous le lavabo ou la toilette, à compression.',
      mots: 'plomberie valves vannes robinetterie robinet d arrêt équerre alimentation appareil compression olive flexible lavabo toilette valve' },
    { id: 'va-clapet', f: 'PL', et: 'Plomberie', titre: 'Clapet de retenue à battant', href: 'valves/index.html#clapet', resume: 'L\'eau passe dans un sens seulement.',
      mots: 'plomberie valves vannes robinetterie clapet de retenue battant antiretour check valve sens' },
    { id: 'va-papillon', f: 'PL', et: 'Plomberie', titre: 'Robinet papillon', href: 'valves/index.html#papillon', resume: 'Un disque pivote dans sa manchette de caoutchouc.',
      mots: 'plomberie valves vannes robinetterie robinet papillon vanne papillon butterfly disque manchette brides quart de tour' },
    { id: 'va-bonhomme', f: 'PL', et: 'Plomberie', titre: 'Bonhomme à eau', href: 'valves/index.html#bonhomme', resume: 'Le robinet d\'arrêt de service, sous le gazon, de la rue à la maison.',
      mots: 'plomberie aqueduc municipal valves vannes robinetterie bonhomme à eau robinet d arrêt de service branchement curb stop boîte de service clé ligne de gel entrée d eau' },
    { id: 'va-opercule', f: 'PL', et: 'Plomberie', titre: 'Vanne à opercule 6 po', href: 'valves/index.html#opercule', resume: 'La vanne de réseau enterrée, avec sa bouche à clé.',
      mots: 'plomberie aqueduc municipal valves vannes robinetterie vanne à opercule caoutchouté gate municipale aqueduc réseau bouche à clé carré de manœuvre' },
    { id: 'va-prise', f: 'PL', et: 'Plomberie', titre: 'Robinet de prise', href: 'valves/index.html#prise', resume: 'Sur la conduite principale, au départ du branchement.',
      mots: 'plomberie aqueduc municipal valves vannes robinetterie robinet de prise corporation collier de prise sellette col de cygne aqueduc' },
    { id: 'va-bornefontaine', f: 'PL', et: 'Plomberie', titre: 'Borne-fontaine', href: 'valves/index.html#bornefontaine', resume: 'À corps sec : elle se vide pour ne pas geler.',
      mots: 'plomberie aqueduc municipal valves vannes robinetterie borne-fontaine borne d incendie hydrant corps sec drain bride de rupture aqueduc' },
    { id: 'va-ventouse', f: 'PL', et: 'Plomberie', titre: 'Ventouse', href: 'valves/index.html#ventouse', resume: 'Le purgeur d\'air aux points hauts de la conduite.',
      mots: 'plomberie aqueduc municipal valves vannes robinetterie ventouse purgeur d air conduite aqueduc flotteur' },
    { id: 'va-antigel', f: 'PL', et: 'Plomberie', titre: 'Robinet d\'arrosage antigel', href: 'valves/index.html#antigel', resume: 'Le clapet est au chaud : le corps se vide en fermant.',
      mots: 'plomberie valves vannes robinetterie robinet arrosage antigel extérieur boyau brise-vide gel hiver sillcock' },
    { id: 'va-electrovanne', f: 'PL', et: 'Plomberie', titre: 'Électrovanne', href: 'valves/index.html#electrovanne', resume: 'La bobine soulève le plongeur, la membrane s\'ouvre.',
      mots: 'plomberie valves vannes robinetterie électrovanne valve solénoïde bobine 24 v plongeur membrane pilote' },
    { id: 'va-mitigeur', f: 'PL', et: 'Plomberie', titre: 'Mitigeur thermostatique', href: 'valves/index.html#mitigeur', resume: 'La sortie reste à la bonne température.',
      mots: 'plomberie valves vannes robinetterie mitigeur thermostatique mélangeur antibrûlure élément à cire eau tempérée chauffe-eau' },
    { id: 'va-equilibrage', f: 'PL', et: 'Plomberie', titre: 'Robinet d\'équilibrage', href: 'valves/index.html#equilibrage', resume: 'Préréglage et prises de pression du chauffage.',
      mots: 'plomberie valves vannes robinetterie robinet d équilibrage balancing pointeau préréglage prises de pression chauffage débit' },
    { id: 'va-gaz', f: 'PL', et: 'Plomberie', titre: 'Robinet de gaz', href: 'valves/index.html#gaz', resume: 'Tournant conique, quart de tour.',
      mots: 'plomberie valves vannes robinetterie robinet de gaz tournant conique boisseau quart de tour arrêt appareil' },
    { id: 'va-clapetegout', f: 'PL', et: 'Plomberie', titre: 'Clapet antiretour d\'égout', href: 'valves/index.html#clapetegout', resume: 'Il se ferme quand l\'égout de la rue refoule.',
      mots: 'plomberie valves vannes robinetterie clapet antiretour égout refoulement drain de bâtiment sous-sol backwater' },
    { id: 'va-flotteur', f: 'PL', et: 'Plomberie', titre: 'Robinet de remplissage de toilette', href: 'valves/index.html#flotteur', resume: 'La coupelle descend, le réservoir se remplit.',
      mots: 'plomberie valves vannes robinetterie robinet de remplissage toilette flotteur coupelle réservoir trop-plein' },
    { id: 'va-clapetressort', f: 'PL', et: 'Plomberie', titre: 'Clapet de retenue à ressort', href: 'valves/index.html#clapetressort', resume: 'Le ressort referme le clapet ; pose dans tous les sens.',
      mots: 'plomberie valves vannes robinetterie clapet de retenue à ressort en ligne check' },
    { id: 'va-clapetbille', f: 'PL', et: 'Plomberie', titre: 'Clapet à bille', href: 'valves/index.html#clapetbille', resume: 'La bille roule hors du passage et revient au retour.',
      mots: 'plomberie valves vannes robinetterie clapet à bille eaux usées pompe check' },
    { id: 'va-clapetlevee', f: 'PL', et: 'Plomberie', titre: 'Clapet à levée', href: 'valves/index.html#clapetlevee', resume: 'Le clapet monte tout droit dans son guide.',
      mots: 'plomberie valves vannes robinetterie clapet à levée lift check globe' },
    { id: 'va-clapetpied', f: 'PL', et: 'Plomberie', titre: 'Clapet de pied', href: 'valves/index.html#clapetpied', resume: 'Il garde la colonne d\'eau de la pompe.',
      mots: 'plomberie valves vannes robinetterie clapet de pied crépine aspiration pompe désamorçage' },
    { id: 'va-pointeau', f: 'PL', et: 'Plomberie', titre: 'Robinet à pointeau', href: 'valves/index.html#pointeau', resume: 'Réglage très fin, pour un manomètre.',
      mots: 'plomberie valves vannes robinetterie robinet à pointeau needle valve réglage fin manomètre' },
    { id: 'va-membrane', f: 'PL', et: 'Plomberie', titre: 'Robinet à membrane', href: 'valves/index.html#membrane', resume: 'La membrane sépare l\'eau du mécanisme.',
      mots: 'plomberie valves vannes robinetterie robinet à membrane diaphragm déversoir' },
    { id: 'va-tigemontante', f: 'PL', et: 'Plomberie', titre: 'Robinet-vanne à tige montante', href: 'valves/index.html#tigemontante', resume: 'La tige sort : on voit de loin si c\'est ouvert.',
      mots: 'plomberie valves vannes robinetterie robinet-vanne tige montante os&y arcade gicleurs protection incendie' },
    { id: 'va-tp', f: 'PL', et: 'Plomberie', titre: 'Soupape T et P', href: 'valves/index.html#tp', resume: 'Elle s\'ouvre si l\'eau est trop chaude ou la pression trop forte.',
      mots: 'plomberie valves vannes robinetterie soupape température pression t&p chauffe-eau décharge levier d essai' },
    { id: 'va-briseVide', f: 'PL', et: 'Plomberie', titre: 'Brise-vide', href: 'valves/index.html#briseVide', resume: 'L\'air entre au lieu que l\'eau sale remonte.',
      mots: 'plomberie valves vannes robinetterie brise-vide atmosphérique à pression siphonnage antirefoulement' },
    { id: 'va-douche', f: 'PL', et: 'Plomberie', titre: 'Valve de douche à pression équilibrée', href: 'valves/index.html#douche', resume: 'La température reste stable quand on tire la chasse.',
      mots: 'plomberie valves vannes robinetterie valve de douche pression équilibrée antibrûlure cartouche tiroir butée' },
    { id: 'va-cartouche', f: 'PL', et: 'Plomberie', titre: 'Cartouche de robinet', href: 'valves/index.html#cartouche', resume: 'Disques en céramique ou rondelle : ce qu\'on change quand ça coule.',
      mots: 'plomberie valves vannes robinetterie cartouche robinet disques céramique rondelle siège fuite mitigeur' },
    { id: 'va-chasse', f: 'PL', et: 'Plomberie', titre: 'Robinet de chasse', href: 'valves/index.html#chasse', resume: 'La membrane et son orifice : toilettes commerciales.',
      mots: 'plomberie valves vannes robinetterie robinet de chasse flush valve membrane urinoir toilette commerciale' },
    { id: 'va-vidange', f: 'PL', et: 'Plomberie', titre: 'Robinet de vidange', href: 'valves/index.html#vidange', resume: 'Pour purger une chaudière ou un chauffe-eau.',
      mots: 'plomberie valves vannes robinetterie robinet de vidange purge boyau chaudière chauffe-eau' },
    { id: 'va-troisvoies', f: 'PL', et: 'Plomberie', titre: 'Robinet à trois voies', href: 'valves/index.html#troisvoies', resume: 'Bille en L ou en T : on choisit le chemin.',
      mots: 'plomberie valves vannes robinetterie robinet trois voies bille en l en t dérivation' },
    { id: 'va-valvegaz', f: 'PL', et: 'Plomberie', titre: 'Valve à gaz combinée', href: 'valves/index.html#valvegaz', resume: 'Arrêt, veilleuse, marche : le rôle des pièces.',
      mots: 'plomberie valves vannes robinetterie valve à gaz combinée veilleuse électrovanne régulateur de pression thermocouple appareil au gaz' },
    { id: 'outil-impact', f: 'OU', et: 'Outils', titre: 'Visseuse à chocs : FUEL contre à balais', href: 'outils/index.html', resume: 'Moteur sans balais ou à balais, et le marteau qui frappe.',
      mots: 'outils outil visseuse à chocs impact milwaukee m18 fuel brushless sans balais balais carbone collecteur induit moteur marteau enclume pile batterie' }
  ];
  var $ = function (id) { return document.getElementById(id); };
  function h(tag, attrs, kids) {
    var e = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { if (k === 'text') e.textContent = attrs[k]; else if (k === 'class') e.className = attrs[k]; else e.setAttribute(k, attrs[k]); });
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return e;
  }
  function norm(t) { t = String(t || '').toLowerCase(); return t.normalize ? t.normalize('NFD').replace(/[̀-ͯ]/g, '') : t; }
  var rang = 0;
  function carte(o) {
    var a = h('a', { class: 'carte' + (o.wip ? ' wip' : ''), href: o.href, style: '--i:' + (rang++ % 12) }, [
      h('span', { class: 'img' }, [
        h('img', { src: 'vignettes/' + o.img + '.jpg', alt: '', loading: 'lazy', width: '640', height: '400' }),
        o.no ? h('span', { class: 'no', text: (o.no < 10 ? '0' : '') + o.no }) : null,
        h('span', { class: 'liv ' + o.f, text: o.et }),
        h('span', { class: 'ouvrir', text: 'Ouvrir ›' })]),
      h('span', { class: 'corps' }, [h('strong', { text: o.titre }), o.art ? h('span', { class: 'art', text: o.art }) : null])]);
    if (o.title) a.title = o.title;
    return a;
  }

  var items = [], groupes = [];
  /* ---- Atelier et appareils, rangés par rayon (9 déc. : le Labo a grossi, on s'y retrouve par métier) ---- */
  var RAYONS = [
    { f: 'AT', el: $('sec-appareils'), liste: $('listeAppareils') },
    { f: 'PL', titre: 'Plomberie : gestes, pièces et robinets', sous: "les techniques pas à pas, les pièces et les robinets vus de près" },
    { f: 'CH', titre: 'Chauffage', sous: "le brûleur et les pièces vues de près" },
    { f: 'VE', titre: 'Ventilation', sous: "la centrale de l'école et l'échangeur d'air de maison" },
    { f: 'CL', titre: 'Climatisation', sous: "la thermopompe murale" },
    { f: 'OU', titre: 'Outils', sous: "les outils vus de l'intérieur" }
  ];
  RAYONS.forEach(function (r) {
    if (!r.el) {   // section créée ici, placée après les situations de plomberie
      r.liste = h('div', { class: 'grille' });
      r.el = h('section', { class: 'rayon', id: 'sec-' + r.f.toLowerCase() }, [h('h2', {}, [h('b', { text: r.titre + ' ' }), h('span', { text: r.sous })]), r.liste]);
      $('aucun').parentNode.insertBefore(r.el, $('aucun'));
    }
    var g = { el: r.el, items: [] };
    APPAREILS.filter(function (ap) { return ap.f === r.f; }).forEach(function (ap) {
      var a = carte({ href: ap.href, img: ap.id, f: ap.f, et: ap.et, titre: ap.titre, art: ap.resume });
      r.liste.appendChild(a);
      var it = { el: a, f: ap.f, cle: norm([ap.titre, ap.resume, ap.mots, ap.et].join(' ')) }; items.push(it); g.items.push(it);
    });
    groupes.push(g);
  });

  /* ---- Situations du Code ---- */
  var D = window.LABO_PLOMBERIE || { situations: [], themes: [], livres: {} };
  var parId = {}; D.situations.forEach(function (s) { parId[s.id] = s; });
  var vus = {}, themes = (D.themes || []).map(function (t) {
    var L = t.ids.map(function (id) { return parId[id]; }).filter(Boolean); L.forEach(function (s) { vus[s.id] = 1; }); return { nom: t.nom, L: L };
  });
  var autres = D.situations.filter(function (s) { return !vus[s.id]; });
  if (autres.length) themes.push({ nom: themes.length ? 'Autres situations' : 'Situations', L: autres });
  var gp = { el: $('sec-plomberie'), items: [] };
  themes.forEach(function (th) {
    if (!th.L.length) return;
    th.L.sort(function (a, b) { return a.no - b.no; });
    var grille = h('div', { class: 'grille' }), g = { el: h('section', { class: 'theme' }, [h('h3', { text: th.nom }), grille]), items: [] };
    th.L.forEach(function (s) {
      var a = carte({ href: 'plomberie/index.html#' + s.id, img: s.id, no: s.no, f: s.livre, et: (D.livres[s.livre] || s.livre).replace(' — ', ' '), titre: s.titre, art: 'Art. ' + s.article.no, wip: s.enConstruction, title: s.article.court || '' });
      grille.appendChild(a);
      var it = { el: a, f: s.livre, cle: norm([s.titre, s.article.no, s.article.court, s.article.texte, th.nom, s.livre, D.livres[s.livre], 'plomberie situation ' + s.no].join(' ')) };
      items.push(it); g.items.push(it); gp.items.push(it);
    });
    $('listePlomberie').appendChild(g.el); groupes.push(g);
  });
  groupes.push(gp);

  /* ---- Vedette : trois vraies vues, et les chiffres ---- */
  var hi = $('heroImg');
  [['h1', 'plomberie/index.html#s03', 's03', 'Situation 3 · Bras de siphon'], ['h2', 'ventilation/index.html', 'ventilation', 'Centrale de ventilation'], ['h3', 'thermopompe/index.html', 'thermopompe', 'Thermopompe']].forEach(function (x) {
    hi.appendChild(h('a', { class: x[0], href: x[1], tabindex: '-1' }, [h('img', { src: 'vignettes/' + x[2] + '.jpg', alt: '', width: '640', height: '400' }), h('span', { class: 'et', text: x[3] })]));
  });
  [[D.situations.length, 'situations du Code'], [APPAREILS.length - 1, 'appareils en 3D'], [1, 'atelier pour construire']].forEach(function (c) {
    $('chiffres').appendChild(h('li', {}, [h('b', { text: String(c[0]) }), c[1]]));
  });

  /* léger effet de profondeur sur la vedette (souris seulement) */
  if (window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
    var hero = $('hero'), cartesH = Array.prototype.slice.call(hi.children), base = ['', 'rotate(2.5deg)', 'rotate(-2deg)'], raf = 0;
    hero.addEventListener('pointermove', function (ev) {
      if (raf) return; raf = requestAnimationFrame(function () {
        raf = 0; var r = hero.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - .5, y = (ev.clientY - r.top) / r.height - .5;
        cartesH.forEach(function (c, i) { var k = (i + 1) * 7; c.style.transform = 'translate(' + (-x * k).toFixed(1) + 'px,' + (-y * k).toFixed(1) + 'px) ' + base[i]; });
      });
    });
    hero.addEventListener('pointerleave', function () { cartesH.forEach(function (c) { c.style.transform = ''; }); });
  }

  /* ---- Filtres + recherche ---- */
  var etat = { f: '', q: '' }, champ = $('cherche');
  var boutons = Array.prototype.slice.call(document.querySelectorAll('.filtres button'));
  function filtrer() {
    var mots = norm(etat.q).split(/\s+/).filter(Boolean), n = 0;
    items.forEach(function (it) {
      var ok = (!etat.f || it.f === etat.f || (etat.f === 'PL' && (it.f === 'C7' || it.f === 'C8'))) && mots.every(function (m) { return it.cle.indexOf(m) >= 0; });
      it.el.hidden = !ok; if (ok) n++;
    });
    groupes.forEach(function (g) { g.el.hidden = !g.items.some(function (it) { return !it.el.hidden; }); });
    $('aucun').hidden = n > 0;
    var cacher = !!(etat.l || etat.f || mots.length), avant = $('hero').hidden;
    $('hero').hidden = cacher;
    if (cacher !== avant) window.scrollTo(0, 0);
    var tb = $('topListe'); if (tb) { tb.setAttribute('aria-pressed', String(cacher)); tb.textContent = cacher ? 'La bâtisse' : 'Toute la liste'; }   // la bâtisse fait 8 écrans : on remet la page en haut quand elle disparaît ou revient
    $('compte').textContent = (etat.f || mots.length) ? n + (n > 1 ? ' résultats' : ' résultat') : '';
    boutons.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-f') === etat.f)); });
  }
  boutons.forEach(function (b) { b.addEventListener('click', function () { etat.f = b.getAttribute('data-f'); filtrer(); }); });
  /* 9 déc. : « Toute la liste » en haut = aller à la liste sans défiler les 8 écrans de la bâtisse (et revenir) */
  var bl = $('topListe');
  function liste(v) { etat.l = v; if (!v) { etat.f = ''; etat.q = ''; champ.value = ''; } filtrer(); if (bl) { bl.setAttribute('aria-pressed', String(!!v)); bl.textContent = v ? 'La bâtisse' : 'Toute la liste'; } }
  if (bl) bl.addEventListener('click', function () { liste(!$('hero').hidden ? true : false); });
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href="#liste"],a[href^="#sec-"]'); if (!a) return;
    e.preventDefault(); liste(true);
    var c = a.getAttribute('href') !== '#liste' && document.querySelector(a.getAttribute('href')); if (c) setTimeout(function () { window.scrollTo(0, window.pageYOffset + c.getBoundingClientRect().top - 130); }, 60);
  });
  champ.addEventListener('input', function () { etat.q = champ.value; filtrer(); });
  document.addEventListener('keydown', function (ev) {
    if (ev.key === '/' && document.activeElement !== champ) { champ.focus(); ev.preventDefault(); }
    else if (ev.key === 'Escape' && document.activeElement === champ) { champ.value = ''; etat.q = ''; filtrer(); champ.blur(); }
  });
  if (/[?&]theme=clair/.test(location.search || '')) document.documentElement.setAttribute('data-theme', 'clair');
  filtrer();
})();
