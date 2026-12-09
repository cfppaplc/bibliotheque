/* =====================================================================
   Ventilation3D.moteur (copie pour Visseuse à chocs 3D : matières de l'outil ajoutées) — scène Three.js r128 style CAD (reprise de Thermopompe 3D) :
   fond clair, éclairage de studio (environnement PMREM maison), arêtes CAD,
   coupe par plans avec faces de coupe hachurées, étiquettes 2D sans
   chevauchement, cercle orange + nom au toucher, navigation CAD.
   Unités de la scène : 1 unité ≈ 5 cm (modèle pédagogique, proportions simplifiées).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';

  function webglDisponible() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl')));
    } catch (e) { return false; }
  }

  function creer(fig) {
    if (typeof THREE === 'undefined' || !THREE.OrbitControls) throw new Error('lib');
    if (!webglDisponible()) throw new Error('webgl');
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z || 0); };
    var E = { THREE: THREE, V: V, fig: fig, coupe: false, etiquettes: true };

    /* ---------- Renderer unique ---------- */
    var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
    var DPR = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(DPR);
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
    fig.appendChild(renderer.domElement);
    E.renderer = renderer;
    var scene = new THREE.Scene(); E.scene = scene;
    var root = new THREE.Group(); scene.add(root); E.root = root;

    /* ---------- Caméra perspective à focale longue (rendu catalogue) ---------- */
    var FOV = 26;
    var cam = new THREE.PerspectiveCamera(FOV, 1, .5, 2000); E.cam = cam;
    var ISO = V(.82, .46, 1).normalize(); E.ISO = ISO;
    cam.position.set(40, 30, 50);
    var ctl = new THREE.OrbitControls(cam, renderer.domElement);
    ctl.enableDamping = true; ctl.dampingFactor = .12; ctl.screenSpacePanning = true;
    ctl.enableZoom = false;                                   // zoom maison vers le point visé
    ctl.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };
    ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
    ctl.minDistance = 1; ctl.maxDistance = 400;
    E.ctl = ctl;

    /* ---------- Éclairage de studio (environnement maison filtré PMREM, sans fichier externe) ---------- */
    (function () {
      var pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
      es.add(new THREE.Mesh(new THREE.BoxGeometry(30, 18, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(.5, .52, .56), side: THREE.BackSide })));
      var panel = function (w, h, p, i) {
        var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
        m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); es.add(m);
      };
      panel(14, 6, [0, 8.8, 0], 5); panel(8, 6, [-14, 3, 4], 2.4); panel(8, 6, [14, 4, -3], 2.2); panel(16, 3, [0, 2, 14.8], 2.6); panel(6, 10, [4, 1, -14.8], 1.4);
      var fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(.22, .22, .23) }));
      fl.rotation.x = -Math.PI / 2; fl.position.y = -8.9; es.add(fl);
      scene.environment = pm.fromScene(es, .04).texture; pm.dispose();
      es.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    })();
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa0a6, .35));
    var sun = new THREE.DirectionalLight(0xffffff, 1.25);
    sun.position.set(6, 80, 30); sun.target.position.set(-8, 8, -3); scene.add(sun, sun.target);
    sun.castShadow = true; E.sun = sun; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5;
    Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 36, bottom: -36, near: 20, far: 180 });
    sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
    var fillL = new THREE.DirectionalLight(0xe4edff, .45); fillL.position.set(-30, 14, 26); scene.add(fillL);
    var rimL = new THREE.DirectionalLight(0xfff3e6, .3); rimL.position.set(20, 10, -30); scene.add(rimL);
    /* Sol d'ombre (reçoit seulement l'ombre, invisible sinon) */
    var sol = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: .16 }));
    sol.rotation.x = -Math.PI / 2; sol.position.y = -7.2; sol.receiveShadow = true; scene.add(sol); E.sol = sol;

    /* ---------- Plans de coupe (repère monde) ----------
       'z' : plan vertical par l'axe du tube de souffle (on garde z ≤ 0) ;
       'x' : plan vertical par l'axe de la pompe (on garde x ≤ 0). */
    /* 'x' : capot intérieur (on garde x ≤ c) ; 'c' : dessus du compresseur ; 'v' : moitié haute de la vanne 4 voies (on garde y ≤ c).
       Les constantes sont mises à jour par l'application (les pièces peuvent bouger à l'éclatement). */
    var PLANS = { z: new THREE.Plane(V(0, 0, -1), 0), x: new THREE.Plane(V(-1, 0, 0), 0), c: new THREE.Plane(V(0, -1, 0), 0), v: new THREE.Plane(V(0, -1, 0), 0) };
    E.PLANS = PLANS;

    /* ---------- Matériaux (cache par type + plan de coupe) ---------- */
    var C = function (h) { return new THREE.Color(h).convertSRGBToLinear(); };
    /* Bruit fin (relief de peinture en poudre / fonte brute) : canvas 128 px, sans fichier */
    function bruit(grain) {
      var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'), im = g.createImageData(128, 128);
      for (var i = 0; i < im.data.length; i += 4) { var v = 128 + (Math.random() - .5) * 255 * grain; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; }
      g.putImageData(im, 0, 0); var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1.6, 1.6); return t;
    }
    var BR = bruit(.55), BRF = bruit(1);
    E.bruit = bruit;
    function dedans(m) {   // Visseuse à chocs 3D : l'intérieur d'une coque (face vue du dedans) est rendu plus sombre
      m.onBeforeCompile = function (s) { s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!gl_FrontFacing) gl_FragColor.rgb *= 0.4;'); };
      m.customProgramCacheKey = function () { return 'dedans'; }; return m;
    }
    var TYPES = {
      peint:  function () { return new THREE.MeshPhysicalMaterial({ color: C(0x46596c), roughness: .5, metalness: .12, clearcoat: .35, clearcoatRoughness: .45, bumpMap: BR, bumpScale: .012 }); },   // fonte d'alu, peinture en poudre texturée
      moteur: function () { return new THREE.MeshPhysicalMaterial({ color: C(0x8f979f), roughness: .36, metalness: .3, clearcoat: .5, clearcoatRoughness: .2, side: THREE.DoubleSide }); },
      fonte:  function () { return new THREE.MeshStandardMaterial({ color: C(0x767c82), roughness: .62, metalness: .5, bumpMap: BRF, bumpScale: .01 }); },
      chrome: function () { return new THREE.MeshStandardMaterial({ color: C(0xf2f4f6), roughness: .06, metalness: 1 }); },
      refract:function () { return new THREE.MeshStandardMaterial({ color: C(0xc9b494), roughness: .95, bumpMap: BRF, bumpScale: .03 }); },
      usine:  function () { return new THREE.MeshStandardMaterial({ color: C(0xc9cdd1), roughness: .28, metalness: .9 }); },
      acier:  function () { return new THREE.MeshStandardMaterial({ color: C(0xd3d7db), roughness: .33, metalness: .85 }); },   // acier aluminisé
      inox:   function () { return new THREE.MeshStandardMaterial({ color: C(0xe4e6e8), roughness: .2, metalness: 1 }); },
      galva:  function () { return new THREE.MeshStandardMaterial({ color: C(0xb7bcc1), roughness: .42, metalness: .8 }); },
      laiton: function () { return new THREE.MeshStandardMaterial({ color: C(0xe0b65c), roughness: .2, metalness: 1, envMapIntensity: 1.35 }); },
      cuivre: function () { return new THREE.MeshStandardMaterial({ color: C(0xd0805a), roughness: .24, metalness: 1, envMapIntensity: 1.3 }); },
      ceram:  function () { return new THREE.MeshPhysicalMaterial({ color: C(0xf6f3ec), roughness: .15, clearcoat: .9, clearcoatRoughness: .08 }); },
      tige:   function () { return new THREE.MeshStandardMaterial({ color: C(0xa4a8ab), roughness: .25, metalness: .95 }); },
      noir:   function () { return new THREE.MeshPhysicalMaterial({ color: C(0x2a2e33), roughness: .5, clearcoat: .3, clearcoatRoughness: .4 }); },
      noirMat:function () { return new THREE.MeshStandardMaterial({ color: C(0x1c1e21), roughness: .75 }); },
      gris:   function () { return new THREE.MeshStandardMaterial({ color: C(0x5d646b), roughness: .5, metalness: .2 }); },
      rouge:  function () { return new THREE.MeshPhysicalMaterial({ color: C(0xd0342a), roughness: .35, clearcoat: .6 }); },
      jaune:  function () { return new THREE.MeshStandardMaterial({ color: C(0xe5bf2a), roughness: .45 }); },
      blanc:  function () { return new THREE.MeshStandardMaterial({ color: C(0xf0f0ee), roughness: .45 }); },
      joint:  function () { return new THREE.MeshStandardMaterial({ color: C(0xe6e0d2), roughness: .95 }); },
      cds:    function () { return new THREE.MeshStandardMaterial({ color: C(0xb0562a), roughness: .3, metalness: .2 }); },
      logo:   function () { var t = new THREE.TextureLoader().load('img/logo-metier-sombre.png'); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
                return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .55, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); },
      logoClair: function () { var t = new THREE.TextureLoader().load('img/logo-metier-clair.png'); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4;
                return new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .55, metalness: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); },
      verre:  function () { return new THREE.MeshPhysicalMaterial({ color: C(0x9cc4d6), roughness: .05, metalness: 0, transparent: true, opacity: .45, clearcoat: 1 }); },
      ressort:function () { return new THREE.MeshStandardMaterial({ color: C(0xa9aeb3), roughness: .3, metalness: .95 }); },
      led:    function () { return new THREE.MeshBasicMaterial({ color: C(0x37d26b) }); },
      plast:  function () { return new THREE.MeshPhysicalMaterial({ color: C(0xf3f4f2), roughness: .38, clearcoat: .4, clearcoatRoughness: .3 }); },   // ABS blanc (unité intérieure)
      tole:   function () { return new THREE.MeshPhysicalMaterial({ color: C(0xe6e8e4), roughness: .42, metalness: .15, clearcoat: .35, clearcoatRoughness: .35, bumpMap: BR, bumpScale: .006 }); },   // tôle peinte (unité extérieure)
      alu:    function () { return new THREE.MeshStandardMaterial({ color: C(0x9aa4ae), roughness: .35, metalness: .8, transparent: true, opacity: .4, depthWrite: false, side: THREE.DoubleSide }); },   // ailettes (translucides pour voir le serpentin)
      mousse: function () { return new THREE.MeshStandardMaterial({ color: C(0x2b2d31), roughness: .92, bumpMap: BRF, bumpScale: .02 }); },   // isolant des lignes
      beton:  function () { return new THREE.MeshStandardMaterial({ color: C(0xb9b6ae), roughness: .9, bumpMap: BRF, bumpScale: .02 }); },
      grille: function () { return new THREE.MeshStandardMaterial({ color: C(0x3a3f45), roughness: .5, metalness: .4 }); },
      filtre: function () { return new THREE.MeshStandardMaterial({ color: C(0x7d8a96), roughness: .8, transparent: true, opacity: .8, side: THREE.DoubleSide }); },
      givre:  function () { return new THREE.MeshStandardMaterial({ color: C(0xf2f7fc), emissive: C(0x9fb4c8), emissiveIntensity: .35, roughness: 1, transparent: true, opacity: 0, depthWrite: false, bumpMap: BRF, bumpScale: .05 }); },
      eau:    function () { return new THREE.MeshPhysicalMaterial({ color: C(0x7cc8dc), roughness: .08, transparent: true, opacity: 0, depthWrite: false, clearcoat: 1 }); },
      neige:  function () { return new THREE.MeshStandardMaterial({ color: C(0xfafcff), roughness: .95, transparent: true, opacity: 0, depthWrite: false }); },
      /* Centrale de ventilation : médias filtrants (teinte modifiée par « Filtres encrassés »), PVC transparent du drain */
      prefiltre: function () { var c = document.createElement('canvas'); c.width = 64; c.height = 8; var g = c.getContext('2d');
                for (var i = 0; i < 64; i++) { var v = 200 + 55 * Math.abs(Math.sin(i / 64 * Math.PI * 8)); g.fillStyle = 'rgb(' + [v, v, v * .97 | 0].join(',') + ')'; g.fillRect(i, 0, 1, 8); }
                var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); t.encoding = THREE.sRGBEncoding;
                return new THREE.MeshStandardMaterial({ color: C(0xf4f1e6), map: t, roughness: .95, side: THREE.DoubleSide }); },
      poche:  function () { return new THREE.MeshStandardMaterial({ color: C(0xf1e7b8), roughness: .95, side: THREE.DoubleSide, bumpMap: BRF, bumpScale: .02 }); },
      pvc:    function () { return new THREE.MeshPhysicalMaterial({ color: C(0xe9eef2), roughness: .15, transparent: true, opacity: .32, depthWrite: false, clearcoat: 1, side: THREE.DoubleSide }); },
      /* Visseuse à chocs 3D : matières de l'outil (coques vues des deux côtés : la coupe montre l'intérieur) */
      rougeMW: function () { return dedans(new THREE.MeshPhysicalMaterial({ color: C(0x980b15), roughness: .5, metalness: 0, clearcoat: .14, clearcoatRoughness: .55, envMapIntensity: .7, bumpMap: BR, bumpScale: .006, side: THREE.DoubleSide })); },
      rougeMet:function () { return dedans(new THREE.MeshPhysicalMaterial({ color: C(0x990b15), roughness: .4, metalness: .25, clearcoat: .3, clearcoatRoughness: .35, envMapIntensity: .8, side: THREE.DoubleSide })); },
      caout:  function () { return dedans(new THREE.MeshStandardMaterial({ color: C(0x1d1e21), roughness: .88, bumpMap: BRF, bumpScale: .028, side: THREE.DoubleSide })); },
      noirD:  function () { return dedans(new THREE.MeshPhysicalMaterial({ color: C(0x141518), roughness: .6, clearcoat: .12, clearcoatRoughness: .6, envMapIntensity: .45, side: THREE.DoubleSide })); },
      rimR:   function () { return new THREE.MeshStandardMaterial({ color: C(0xd24a54), roughness: .8, side: THREE.DoubleSide }); },
      rimN:   function () { return new THREE.MeshStandardMaterial({ color: C(0x6c7178), roughness: .85, side: THREE.DoubleSide }); },
      nezN:   function () { return dedans(new THREE.MeshPhysicalMaterial({ color: C(0x2b2d32), roughness: .5, metalness: .4, clearcoat: .15, clearcoatRoughness: .5, envMapIntensity: .7, side: THREE.DoubleSide })); },
      grisMet:function () { return dedans(new THREE.MeshStandardMaterial({ color: C(0x8b9097), roughness: .34, metalness: .85, side: THREE.DoubleSide })); },
      rim:    function () { return new THREE.MeshBasicMaterial({ color: C(0xe9ebee), side: THREE.DoubleSide }); },
      carbone:function () { return new THREE.MeshStandardMaterial({ color: C(0x34353a), roughness: .62, metalness: .35 }); },
      aimant: function () { return new THREE.MeshStandardMaterial({ color: C(0x4d5159), roughness: .42, metalness: .65 }); },
      aimN:   function () { return new THREE.MeshStandardMaterial({ color: C(0x9c3a35), roughness: .4, metalness: .55 }); },
      aimS:   function () { return new THREE.MeshStandardMaterial({ color: C(0x38608f), roughness: .4, metalness: .55 }); },
      lamine: function () { return new THREE.MeshStandardMaterial({ color: C(0x8d9399), roughness: .5, metalness: .75 }); },
      acierF: function () { return new THREE.MeshStandardMaterial({ color: C(0x7b8087), roughness: .34, metalness: .92 }); },
      acierN: function () { return new THREE.MeshStandardMaterial({ color: C(0x3b3e43), roughness: .4, metalness: .85 }); },
      pcb:    function () { return new THREE.MeshPhysicalMaterial({ color: C(0x1d6a3c), roughness: .45, clearcoat: .5, clearcoatRoughness: .3 }); },
      cellule:function () { return new THREE.MeshPhysicalMaterial({ color: C(0x2c7a80), roughness: .4, clearcoat: .4 }); },
      isolant:function () { return new THREE.MeshStandardMaterial({ color: C(0x2e3238), roughness: .9, bumpMap: BRF, bumpScale: .02 }); }
    };
    /* Couleur de hachure de la face de coupe selon le matériau */
    var HACH = { rougeMW: ['#cf5a62', '#7c0e16'], noirD: ['#8b9197', '#3b4046'], pcb: ['#6fbf8c', '#1d6a3c'], lamine: ['#d5dade', '#727a82'], aimant: ['#a9aeb6', '#484c54'], acierF: ['#c9ced3', '#6a7178'], peint: ['#f28a22', '#a9530b'], fonte: ['#c3c9ce', '#737b82'], laiton: ['#f2cf6b', '#a47a17'], cuivre: ['#f0a576', '#a1502a'],
      ceram: ['#fbf6ea', '#b9ab8c'], plast: ['#ffffff', '#b9c0c8'], tole: ['#ffffff', '#b9c0c8'], noir: ['#8b9197', '#3b4046'], galva: ['#dfe3e7', '#8a939b'], isolant: ['#e8dcb0', '#8f8250'], moteur: ['#f28a22', '#a9530b'] };
    var cache = {}, matsCoupe = [], caps = [];
    E.mat = function (type, plan) {
      var k = type + '|' + (plan || '');
      if (!cache[k]) {
        var m = (TYPES[type] || TYPES.gris)();
        m.userData.plan = plan || null; if (plan) { m.clippingPlanes = E.coupe ? [PLANS[plan]] : []; m.clipShadows = true; matsCoupe.push(m); }
        cache[k] = m;
      }
      return cache[k];
    };
    /* Face de coupe : faces arrière de la pièce, teinte unie hachurée en espace écran (aucune géométrie de plus). */
    var capCache = {};
    function capMat(type, plan) {
      var k = type + '|' + plan; if (capCache[k]) return capCache[k];
      var h = HACH[type] || ['#f8b569', '#b8640f'];
      var m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide, toneMapped: false });
      var c1 = new THREE.Color(h[0]), c2 = new THREE.Color(h[1]), pas = (7 * DPR).toFixed(1);
      m.onBeforeCompile = function (s) {
        s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>',
          '#include <dithering_fragment>\n float hh = step(0.78, fract((gl_FragCoord.x + gl_FragCoord.y) / ' + pas + '));\n' +
          ' gl_FragColor.rgb = mix(vec3(' + c1.r.toFixed(3) + ',' + c1.g.toFixed(3) + ',' + c1.b.toFixed(3) + '), vec3(' + c2.r.toFixed(3) + ',' + c2.g.toFixed(3) + ',' + c2.b.toFixed(3) + '), hh);');
      };
      m.customProgramCacheKey = function () { return 'cap' + k; };
      m.userData.plan = plan; m.clippingPlanes = E.coupe ? [PLANS[plan]] : []; matsCoupe.push(m);
      return (capCache[k] = m);
    }
    var matArete = new THREE.LineBasicMaterial({ color: 0x1e2429, transparent: true, opacity: .42 });
    var aretesParPlan = {};
    function areteMat(plan) {
      if (!plan) return matArete;
      if (!aretesParPlan[plan]) { var m = matArete.clone(); m.userData.plan = plan; m.clippingPlanes = E.coupe ? [PLANS[plan]] : []; matsCoupe.push(m); aretesParPlan[plan] = m; }
      return aretesParPlan[plan];
    }

    /* E.mesh(geo, type, parent, o) → Mesh (+ arêtes CAD + face de coupe si o.plan)
       o : {plan:'z'|'x', aretes:false, angle:28, ombre:true, pos:[x,y,z]} */
    E.mesh = function (geo, type, par, o) {
      o = o || {};
      var mesh = new THREE.Mesh(geo, E.mat(type, o.plan));
      mesh.castShadow = o.ombre !== false; mesh.receiveShadow = true;
      if (o.pos) mesh.position.set(o.pos[0], o.pos[1], o.pos[2]);
      (par || root).add(mesh);
      if (o.aretes !== false && !(TYPES[type] && type === 'verre')) {
        var l = new THREE.LineSegments(new THREE.EdgesGeometry(geo, o.angle || 28), areteMat(o.plan)); l.raycast = function () {}; mesh.add(l);
      }
      if (o.plan && o.cap !== false) {
        var cp = new THREE.Mesh(geo, capMat(type, o.plan)); cp.visible = E.coupe; cp.raycast = function () {}; mesh.add(cp); caps.push(cp);
      }
      return mesh;
    };

    E.setCoupe = function (on) {
      E.coupe = on;
      matsCoupe.forEach(function (m) { m.clippingPlanes = on ? [PLANS[m.userData.plan]] : []; m.needsUpdate = true; });
      caps.forEach(function (c) { c.visible = on; });
    };

    /* ---------- Pièces sélectionnables ---------- */
    var pieces = [];
    E.piece = function (id, par) { var g = new THREE.Group(); g.userData.piece = id; (par || root).add(g); pieces.push(g); return g; };
    E.pieces = pieces;

    /* ================= Étiquettes, style annotation de plan (porté de Plomberie 3D) =================
       1) Carte d'occupation : la scène est rendue en silhouette dans une petite cible (≈ 192 px de large), seulement
          quand la caméra, la taille ou le contenu changent (au plus toutes les 120 ms ; sinon toutes les 1,5 s).
          Sol d'ombre, lignes, points et décors marqués E.fond(obj) (chambre de combustion) ne comptent pas en mode souple.
       2) Chaque étiquette se pose dans le VIDE autour du dessin, jamais sur une pièce : marges gauche/droite (sur la ligne
          de l'ancre puis décalée), puis dessus/dessous ; la position la plus proche de l'ancre gagne. Colonnes : les
          étiquettes d'un même côté s'alignent sur un bord commun. Ligne de rappel 1 px, point à l'ancre, un coude au plus.
       3) Cellulaire (< 600 px) : sans place libre, l'étiquette est masquée et son texte passe dans la légende (E.onMasques).
       4) La pièce sélectionnée : le cercle orange reste sur la pièce, son nom va en marge, relié au bord du cercle. */
    var labels = [], tmp = V(0, 0, 0);
    E.etiquette = function (texte, pos, o) {
      o = o || {};
      var e = document.createElement('div'); e.className = 'lab' + (o.classe ? ' ' + o.classe : ''); e.textContent = texte; e.style.opacity = '0'; fig.appendChild(e);
      var l = { e: e, pos: pos, visible: o.visible, w: 0, h: 0, prio: o.prio || 1, texte: texte, colle: !!o.colle };
      l.setTexte = function (t) { if (l.texte !== t) { l.texte = t; e.textContent = t; l.w = 0; } };
      labels.push(l); return l;
    };
    var contenu = 0;
    E.majContenu = function () { contenu++; };          // à appeler quand des pièces bougent ou changent de visibilité
    E.fond = function (o) { if (o) o.userData.fond = true; return o; };

    var OCC_W = 192, occ = { sat: null, w: 0, h: 0, cle: '', t: 0 }, occRT = null, occBuf = null;
    var occMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    function majOccupation(W, H) {
      if (E.perdu || !W || !H) { occ.sat = null; return false; }
      var now = performance.now();
      var e = cam.matrixWorld.elements, cle = [e[12], e[13], e[14], e[0], e[5], e[10], W, H].map(function (x) { return Math.round(x * 100); }).join(',') + '|' + contenu + '|' + E.coupe;
      if (cle === occ.cle && now - occ.t < 1500) return false;
      if (cle !== occ.cle && now - occ.t < 120 && occ.sat) return false;
      var OW = OCC_W, OH = Math.max(24, Math.round(OW * H / W));
      if (!occRT || occRT.width !== OW || occRT.height !== OH) { if (occRT) occRT.dispose(); occRT = new THREE.WebGLRenderTarget(OW, OH); occBuf = new Uint8Array(OW * OH * 4); }
      function passe(sansFond) {   // rendu silhouette → table des sommes cumulées de la grille occupée (dilatée d'une case)
        var caches = [];
        scene.traverse(function (n) {
          if (!n.visible) return;
          if (n === E.sol || n.isLine || n.isPoints || n.isSprite || n.isLight || (sansFond && n.userData.fond)) { n.visible = false; caches.push(n); }
        });
        var cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), sm = renderer.shadowMap.autoUpdate;
        scene.overrideMaterial = occMat; renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(occRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
        renderer.setRenderTarget(null); scene.overrideMaterial = null; renderer.setClearColor(cc, ca); renderer.shadowMap.autoUpdate = sm;
        caches.forEach(function (n) { n.visible = true; });
        renderer.readRenderTargetPixels(occRT, 0, 0, OW, OH, occBuf);
        var d = new Uint8Array(OW * OH), x, y;
        for (y = 0; y < OH; y++) for (x = 0; x < OW; x++) { var i = ((OH - 1 - y) * OW + x) * 4; if (occBuf[i + 3] > 8 || occBuf[i] > 8) d[y * OW + x] = 1; }
        var dd = new Uint8Array(OW * OH);
        for (y = 0; y < OH; y++) for (x = 0; x < OW; x++) if (d[y * OW + x]) for (var j = -1; j <= 1; j++) for (var k = -1; k <= 1; k++) { var yy = y + j, xx = x + k; if (yy >= 0 && yy < OH && xx >= 0 && xx < OW) dd[yy * OW + xx] = 1; }
        var sat = new Uint32Array((OW + 1) * (OH + 1));
        for (y = 1; y <= OH; y++) for (x = 1; x <= OW; x++) sat[y * (OW + 1) + x] = dd[(y - 1) * OW + x - 1] + sat[(y - 1) * (OW + 1) + x] + sat[y * (OW + 1) + x - 1] - sat[(y - 1) * (OW + 1) + x - 1];
        return sat;
      }
      var strict = passe(false), souple = passe(true);   // strict : tout ; souple : sans les décors (chambre)
      occ = { sat: strict, strict: strict, souple: souple, w: OW, h: OH, cle: cle, t: now, W: W, H: H };
      return true;
    }
    function occupe(x0, y0, x1, y1) {   // rectangle écran (px) touche-t-il le dessin ?
      if (!occ.sat) return false;
      var sx = occ.w / occ.W, sy = occ.h / occ.H, OW = occ.w;
      var a = Math.max(0, Math.floor(x0 * sx)), b = Math.min(occ.w, Math.ceil(x1 * sx)), c = Math.max(0, Math.floor(y0 * sy)), e = Math.min(occ.h, Math.ceil(y1 * sy));
      if (b <= a || e <= c) return false;
      var S = occ.sat; return S[e * (OW + 1) + b] - S[c * (OW + 1) + b] - S[e * (OW + 1) + a] + S[c * (OW + 1) + a] > 0;
    }
    E.occupation = function () { return occ; };
    // lignes de rappel : un seul SVG par-dessus la vue
    var SVGNS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(SVGNS, 'svg'), svgPath = document.createElementNS(SVGNS, 'path'), svgDots = document.createElementNS(SVGNS, 'path');
    svg.setAttribute('class', 'rappels'); svgPath.setAttribute('class', 'trait'); svgDots.setAttribute('class', 'pt');
    svg.appendChild(svgPath); svg.appendChild(svgDots); fig.appendChild(svg);

    var masques = [], dispo = { cle: '' }, selR = null;
    E.textesMasques = function () { return masques; };
    function placer(W, H) {
      var vis = [];
      labels.forEach(function (l) {
        var p = l.pos(); var show = E.etiquettes && !!p && (!l.visible || l.visible());
        if (show) {
          tmp.copy(p).project(cam); l.ax = (tmp.x + 1) / 2 * W; l.ay = (1 - tmp.y) / 2 * H;
          if (tmp.z >= 1 || l.ax < 0 || l.ax > W || l.ay < 0 || l.ay > H) show = false;   // ancre hors de la vue
        }
        if (!show) { l.place = null; if (l.e.style.opacity !== '0') l.e.style.opacity = '0'; l.e.style.visibility = 'hidden'; return; }
        l.e.style.visibility = '';
        if (!l.w) { l.w = l.e.offsetWidth || 0; l.h = l.e.offsetHeight || 0; }
        vis.push(l);
      });
      var neuf = majOccupation(W, H);
      var cle = occ.cle + '|' + vis.map(function (l) { return labels.indexOf(l) + ':' + l.w + 'x' + l.h + ':' + Math.round(l.ax / 2) + ',' + Math.round(l.ay / 2); }).join(';') + '|' + W + 'x' + H + '|' + (selR ? Math.round(selR) : 0);
      if (cle !== dispo.cle || neuf) { dispo.cle = cle; disposer(vis, W, H); }
      var dP = '', dD = '';
      vis.forEach(function (l) {
        var p = l.place;
        if (!p) { if (l.e.style.opacity !== '0') l.e.style.opacity = '0'; return; }
        if (l.e.style.opacity !== '1') l.e.style.opacity = '1';
        l.e.style.left = (p[0] + l.w / 2) + 'px'; l.e.style.top = (p[1] + l.h / 2) + 'px';
        if (p[2]) {
          var r = p[2].map(function (q) { return q.slice(); });
          if (l.sel && selR) {   // la ligne part du bord du cercle orange
            var dx = r[1][0] - r[0][0], dy = r[1][1] - r[0][1], L = Math.hypot(dx, dy) || 1;
            if (L > selR + 4) { r[0][0] += dx / L * selR; r[0][1] += dy / L * selR; } else r = null;
          }
          if (r) {
            dP += 'M' + r.map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L');
            if (!l.sel) { var a = r[0]; dD += 'M' + (a[0] - 2.2).toFixed(1) + ' ' + a[1].toFixed(1) + ' a2.2 2.2 0 1 0 4.4 0 a2.2 2.2 0 1 0 -4.4 0 '; }
          }
        }
      });
      if (svgPath.getAttribute('d') !== dP) svgPath.setAttribute('d', dP);
      if (svgDots.getAttribute('d') !== dD) svgDots.setAttribute('d', dD);
    }
    function disposer(vis, W, H) {
      vis.sort(function (a, b) { return b.prio - a.prio || a.ay - b.ay; });
      var pris = [], M = Math.min(24, Math.max(8, Math.min(W, H) * .03)), etroit = W < 600, nouveaux = [];
      var fr = fig.getBoundingClientRect();
      ['nav3d', 'filigrane', 'ralenti', 'hint', 'cles', 'modes', 'cmd'].forEach(function (cl) {
        var l2 = fig.querySelectorAll('.' + cl); for (var i = 0; i < l2.length; i++) {
          var e2 = l2[i]; if (!e2.offsetWidth || e2.hidden || getComputedStyle(e2).display === 'none') continue;
          var rb = e2.getBoundingClientRect(); pris.push([rb.left - fr.left - 6, rb.top - fr.top - 6, rb.right - fr.left + 6, rb.bottom - fr.top + 6]); } });
      if (sel && selR) pris.push([selX - selR, selY - selR, selX + selR, selY + selR]);   // jamais sur le cercle orange
      var libre = function (x0, y0, w, h) {
        if (x0 < M || y0 < M || x0 + w > W - M || y0 + h > H - M) return false;
        if (pris.some(function (r) { return x0 < r[2] && x0 + w > r[0] && y0 < r[3] && y0 + h > r[1]; })) return false;
        return !occupe(x0 - 3, y0 - 3, x0 + w + 3, y0 + h + 3);
      };
      var colonnes = { g: [], d: [] };
      vis.forEach(function (l) {
        occ.sat = occ.strict; poser(l);
        if (!l.place && occ.souple && !etroit) { occ.sat = occ.souple; poser(l); occ.sat = occ.strict; }   // repli : sur le décor (chambre), jamais sur une pièce
        if (!l.place && !l.sel) nouveaux.push(l.texte);
      });
      if (nouveaux.join('|') !== masques.join('|')) { masques = nouveaux; if (E.onMasques) E.onMasques(masques); }
      function poser(l) {
        var w = l.w, h = l.h; l.place = null; if (!w || !h) return;
        var ax = l.ax, ay = l.ay, best = null, cout = 1e9, pas = 6, limite = etroit ? W * .6 : Math.min(460, W * .38);
        if (l.colle) {   // petite valeur collée à côté de son point, sans ligne
          [[8, -h / 2], [-8 - w, -h / 2], [-w / 2, -h - 6], [-w / 2, 6]].some(function (q) { if (libre(ax + q[0], ay + q[1], w, h)) { l.place = [ax + q[0], ay + q[1], null]; return true; } return false; });
          if (l.place) pris.push([l.place[0] - 3, l.place[1] - 3, l.place[0] + w + 3, l.place[1] + h + 3]);
          return;
        }
        // marges gauche / droite : sur la ligne de l'ancre, puis décalées
        [0, -(h + 6), h + 6, -2 * (h + 6), 2 * (h + 6), -3 * (h + 6), 3 * (h + 6)].forEach(function (dy, ri) {
          [-1, 1].forEach(function (sd) {
            for (var dx = 18; dx < limite; dx += pas) {
              var x0 = sd < 0 ? ax - dx - w : ax + dx, y0 = ay - h / 2 + dy, c = dx + Math.abs(dy) * .8 + ri * 4;
              if (c >= cout) break;
              if (libre(x0, y0, w, h)) { cout = c; best = [x0, y0, sd < 0 ? 'g' : 'd']; break; }
            }
          });
        });
        // au-dessus / au-dessous
        [-1, 1].forEach(function (sd) {
          for (var dy = 18; dy < limite; dy += pas) {
            var y0 = sd < 0 ? ay - dy - h : ay + dy, x0 = Math.max(M, Math.min(W - M - w, ax - w / 2)), c = dy * 1.2 + Math.abs(x0 + w / 2 - ax) * .5;
            if (c >= cout) break;
            if (libre(x0, y0, w, h)) { cout = c; best = [x0, y0, 'v']; break; }
          }
        });
        if (!best) return;
        // colonnes : aligner le bord intérieur sur une étiquette du même côté déjà posée (si c'est libre)
        if (best[2] === 'g' || best[2] === 'd') {
          var col = colonnes[best[2]], bord = best[2] === 'g' ? best[0] + w : best[0];
          for (var i = 0; i < col.length; i++) if (Math.abs(col[i] - bord) < 60) {
            var nx = best[2] === 'g' ? col[i] - w : col[i]; if (libre(nx, best[1], w, h)) { best[0] = nx; bord = col[i]; } break; }
          if (col.indexOf(bord) < 0) col.push(bord);
        }
        pris.push([best[0] - 3, best[1] - 3, best[0] + w + 3, best[1] + h + 3]);
        var x0 = best[0], y0 = best[1], cy = y0 + h / 2, rappel = null;   // ancre → épaule → bord de l'étiquette (un coude au plus)
        if (best[2] === 'g') rappel = [[ax, ay], [x0 + w + 10, cy], [x0 + w, cy]];
        else if (best[2] === 'd') rappel = [[ax, ay], [x0 - 10, cy], [x0, cy]];
        else { var ey = ay < y0 ? y0 : y0 + h, ex = Math.max(x0 + 6, Math.min(x0 + w - 6, ax)); rappel = [[ax, ay], [ex, ey]]; }
        l.place = [x0, y0, rappel];
      }
    }

    /* ---------- Sélection : cercle orange sur la pièce + nom en marge ---------- */
    var ring = document.createElement('div'); ring.className = 'ring'; fig.appendChild(ring);
    var sel = null, selX = 0, selY = 0;
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    var boite = new THREE.Box3(), sph = new THREE.Sphere();
    var labSel = E.etiquette('', function () { return sel ? sph.center : null; }, { classe: 'sel', prio: 5, visible: function () { return sel && visibleChain(sel); } });
    labSel.sel = true;
    E.choisir = function (g) {
      sel = g || null;
      if (sel) labSel.setTexte(sel.userData.nom || sel.userData.piece);
      if (E.onChoix) E.onChoix(sel);
    };
    E.selection = function () { return sel; };
    /* Pièces de chauffage 3D : vider la scène avant de construire une autre pièce (seul ajout au moteur, avec 'modes' dans la liste
       des zones que les étiquettes évitent). Libère les géométries du modèle ; les matières du cache servent à la pièce suivante. */
    E.vider = function () {
      E.choisir(null); E.survol = null; survolXY = null;
      root.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
      while (root.children.length) root.remove(root.children[0]);
      pieces.length = 0; caps.length = 0;
      labels = labels.filter(function (l) { if (l === labSel) return true; if (l.e.parentNode) l.e.parentNode.removeChild(l.e); return false; });
      dispo.cle = ''; contenu++;
    };
    function majSel(W, H) {
      var on = sel && visibleChain(sel);
      ring.style.display = on ? 'block' : 'none';
      if (!on) { selR = null; return; }
      boite.setFromObject(sel); boite.getBoundingSphere(sph);
      tmp.copy(sph.center).project(cam);
      selX = (tmp.x + 1) / 2 * W; selY = (1 - tmp.y) / 2 * H;
      var dist = cam.position.distanceTo(sph.center), ppu = H / (2 * dist * Math.tan(cam.fov * Math.PI / 360));
      selR = Math.max(22, Math.min(Math.min(W, H) * .42, sph.radius * ppu * .92 + 6));
      Object.assign(ring.style, { left: selX + 'px', top: selY + 'px', width: 2 * selR + 'px', height: 2 * selR + 'px' });
    }
    function clippe(h) {
      var ms = h.object.material; if (!ms || !ms.clippingPlanes || !ms.clippingPlanes.length) return false;
      return ms.clippingPlanes.some(function (p) { return p.distanceToPoint(h.point) < 0; });
    }
    var ray = new THREE.Raycaster(), mp = new THREE.Vector2(), down = null, lastUp = null;
    E.viser = function (clientX, clientY) {
      var r = renderer.domElement.getBoundingClientRect();
      mp.set((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mp, cam);
      return ray.intersectObjects(pieces, true).find(function (h) { return h.object.isMesh && visibleChain(h.object) && !clippe(h) && h.object.material.opacity !== 0; });
    };
    renderer.domElement.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
    /* Survol à la souris (pas au doigt) : E.survol = pièce sous le curseur, throttlé */
    E.survol = null; var survolT = 0, survolXY = null;
    renderer.domElement.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse' || e.buttons) { survolXY = null; return; } survolXY = [e.clientX, e.clientY]; });
    renderer.domElement.addEventListener('pointerleave', function () { survolXY = null; E.survol = null; });
    function majSurvol() {
      var now = performance.now(); if (now - survolT < 80) return; survolT = now;
      if (!survolXY) { E.survol = null; return; }
      var h = E.viser(survolXY[0], survolXY[1]), o = h && h.object; while (o && !o.userData.piece) o = o.parent; E.survol = o || null;
      renderer.domElement.style.cursor = o ? 'pointer' : '';
    }
    renderer.domElement.addEventListener('pointerup', function (e) {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) { down = null; return; } down = null;
      var h = E.viser(e.clientX, e.clientY);
      var o = h && h.object; while (o && !o.userData.piece) o = o.parent;
      var now = Date.now(), dbl = lastUp && now - lastUp.t < 350 && Math.hypot(e.clientX - lastUp.x, e.clientY - lastUp.y) < 25;
      lastUp = { t: now, x: e.clientX, y: e.clientY };
      if (dbl && h) { E.recentrer(h.point); lastUp = null; return; }
      E.choisir(o || null);
    });

    /* ---------- Navigation CAD : zoom vers le point visé, recentrage, cadrage animé ---------- */
    E.utilisateurABouge = false;
    var goal = null;
    ctl.addEventListener('start', function () { goal = null; E.utilisateurABouge = true; });
    E.zoomVers = function (clientX, clientY, f) {
      var r = renderer.domElement.getBoundingClientRect();
      mp.set((clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mp, cam);
      var off = cam.position.clone().sub(ctl.target), d = off.length(), nd = Math.max(ctl.minDistance, Math.min(ctl.maxDistance, d / f));
      // le point visé sur le plan focal (passant par la cible) reste sous le curseur
      var n = off.clone().normalize(), pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, ctl.target), p = V(0, 0, 0);
      if (!ray.ray.intersectPlane(pl, p)) p.copy(ctl.target);
      var k = 1 - nd / d; ctl.target.addScaledVector(p.sub(ctl.target), k);
      cam.position.copy(ctl.target).addScaledVector(n, nd);
      goal = null; E.utilisateurABouge = true;
    };
    var el = renderer.domElement;
    el.addEventListener('wheel', function (e) { e.preventDefault(); E.zoomVers(e.clientX, e.clientY, Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0015))); }, { passive: false });
    var pinch = null;
    el.addEventListener('touchstart', function (e) { if (e.touches.length === 2) { var a = e.touches[0], b = e.touches[1]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); } }, { passive: true });
    el.addEventListener('touchmove', function (e) {
      if (e.touches.length !== 2 || !pinch) return; var a = e.touches[0], b = e.touches[1], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      if (d > 0) { E.zoomVers((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2, d / pinch); pinch = d; }
    }, { passive: true });
    el.addEventListener('touchend', function (e) { if (e.touches.length < 2) pinch = null; }, { passive: true });
    el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    E.recentrer = function (p) {
      var off = cam.position.clone().sub(ctl.target);
      goal = { t: p.clone(), p: p.clone().add(off.multiplyScalar(.6)) }; E.utilisateurABouge = true;
    };
    /* Cadrer une boîte (Box3) selon la direction dir (défaut : direction actuelle). */
    E.cadrer = function (b, instant, dir, marge) {
      var c = b.getCenter(V(0, 0, 0)), zA = (dir || cam.position.clone().sub(ctl.target)).clone().normalize();
      var xA = V(0, 0, 0).crossVectors(V(0, 1, 0), zA).normalize(), yA = V(0, 0, 0).crossVectors(zA, xA);
      var mx = 0, my = 0, mz = 0;
      [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) {
        var d = V(x - c.x, y - c.y, z - c.z); mx = Math.max(mx, Math.abs(d.dot(xA))); my = Math.max(my, Math.abs(d.dot(yA))); mz = Math.max(mz, Math.abs(d.dot(zA)));
      }); }); });
      var t = Math.tan(cam.fov * Math.PI / 360), m = 1 + (marge === undefined ? .1 : marge);
      var dist = Math.max(my * m / t, mx * m / (t * cam.aspect)) + mz * .35;
      var p = c.clone().addScaledVector(zA, dist);
      if (instant) { cam.position.copy(p); ctl.target.copy(c); ctl.update(); goal = null; }
      else goal = { t: c, p: p };
    };
    /* Cadrer une liste de points (plus serré qu'une boîte) : centre et distance selon leurs projections. */
    E.cadrerPoints = function (pts, instant, dir, marge) {
      var zA = (dir || cam.position.clone().sub(ctl.target)).clone().normalize();
      var xA = V(0, 0, 0).crossVectors(V(0, 1, 0), zA).normalize(), yA = V(0, 0, 0).crossVectors(zA, xA);
      var x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
      pts.forEach(function (p) { var a = p.dot(xA), b = p.dot(yA), c = p.dot(zA); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); z0 = Math.min(z0, c); z1 = Math.max(z1, c); });
      var c = V(0, 0, 0).addScaledVector(xA, (x0 + x1) / 2).addScaledVector(yA, (y0 + y1) / 2).addScaledVector(zA, (z0 + z1) / 2);
      var t = Math.tan(cam.fov * Math.PI / 360), m = 1 + (marge === undefined ? .08 : marge);
      var ac = (x0 + x1) / 2, bc = (y0 + y1) / 2, cc = (z0 + z1) / 2, dist = 0;
      pts.forEach(function (q) {   // perspective exacte : un point plus près de la caméra paraît plus grand
        var a = q.dot(xA) - ac, b2 = q.dot(yA) - bc, c2 = q.dot(zA) - cc;
        dist = Math.max(dist, Math.abs(a) * m / (t * cam.aspect) + c2, Math.abs(b2) * m / t + c2);
      });
      var p = c.clone().addScaledVector(zA, dist);
      if (instant) { cam.position.copy(p); ctl.target.copy(c); ctl.update(); goal = null; }
      else goal = { t: c, p: p };
    };
    E.cadrageEnCours = function () { return !!goal; };

    /* ---------- Taille ---------- */
    E.resize = function () {
      var W = fig.clientWidth || 800, H = fig.clientHeight || 600;
      renderer.setSize(W, H, false); cam.aspect = W / Math.max(1, H); cam.updateProjectionMatrix();
      if (E.onResize) E.onResize();
    };
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(E.resize).observe(fig);
    E.resize();
    E.perdu = false;
    renderer.domElement.addEventListener('webglcontextlost', function (e) { e.preventDefault(); E.perdu = true; if (E.onPerte) E.onPerte(); });

    /* ---------- Image ---------- */
    E.frame = function () {
      if (E.perdu) return;
      if (goal) {
        cam.position.lerp(goal.p, .12); ctl.target.lerp(goal.t, .12);
        if (cam.position.distanceTo(goal.p) < .02) goal = null;
      }
      ctl.update(); majSurvol();
      renderer.render(scene, cam);
      var W = fig.clientWidth, H = fig.clientHeight;
      majSel(W, H); placer(W, H);
    };
    return E;
  }

  C3.moteur = Object.freeze({ creer: creer, webglDisponible: webglDisponible });
})(Ventilation3D);
