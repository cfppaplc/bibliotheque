/* Labo 3D — la bâtisse : LA page d'accueil. Un complexe moderne en 3D, plein écran, au crépuscule :
   une tour de 5 étages (le haut en porte-à-faux), une aile basse avec l'atelier vitré, des toits techniques.
   « Ouvrir » écarte les étages et efface les façades : on voit les réseaux (évacuation, eau, chauffage,
   ventilation). Chaque zone mène à son app. Si la 3D ne démarre pas, l'accueil garde ses images.
   three.js r128 local (vendor/). Couleurs écrites en sRGB puis converties (r128 les attend linéaires). */
(function () {
  'use strict';
  var hote = document.getElementById('heroImg'), hero = document.getElementById('hero');
  if (!hote || !hero) return;
  try { var c0 = document.createElement('canvas'); if (!(c0.getContext('webgl') || c0.getContext('experimental-webgl'))) return; } catch (e) { return; }
  function charger(src, suite, facultatif) { var s = document.createElement('script'); s.src = src; s.onload = suite; if (facultatif) s.onerror = suite; document.head.appendChild(s); }
  /* batisse-matieres.js (textures réalistes) et batisse-decor.js (arbres, rue, ville) sont facultatifs : sans eux, matières unies et décor simple */
  charger('vendor/three.min.js', function () { charger('vendor/OrbitControls.js', function () { charger('batisse-matieres.js?v=1', function () { charger('batisse-decor.js?v=2', function () { try { demarrer(); } catch (e) { if (window.console) console.warn('Bâtisse 3D : ' + e.message); } }, true); }, true); }); });

  function demarrer() {
    var T = THREE, W = 1, H = 1, coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches, calme = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)').matches;
    var renderer = new T.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 1.75));
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
    var scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, 1, 600);
    scene.fog = new T.Fog(0x1a1f38, 70, 210); scene.fog.color.convertSRGBToLinear();

    /* --- ciel de fin de journée : sert de fond ET de reflets (vitres, métal) --- */
    function cielGeo(r) {
      var gs = new T.SphereGeometry(r, 40, 28), pos = gs.attributes.position, col = new Float32Array(pos.count * 3), c = new T.Color();
      var bas = new T.Color(1.0, .46, .2), rose = new T.Color(.5, .22, .34), mil = new T.Color(.1, .14, .3), hautC = new T.Color(.012, .02, .06), terreC = new T.Color(.02, .025, .04);
      var ss = function (a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
      for (var i = 0; i < pos.count; i++) {
        var h = pos.getY(i) / r, az = Math.atan2(pos.getZ(i), pos.getX(i)), cote = .55 + .45 * Math.cos(az - .9);   // lueur du couchant d'un côté
        if (h < .0) c.copy(terreC).lerp(bas, ss(-.12, 0, h) * cote);
        else { c.copy(bas).multiplyScalar(cote).lerp(rose, ss(0, .12, h)).lerp(mil, ss(.08, .34, h)).lerp(hautC, ss(.3, .95, h)); }
        col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      gs.setAttribute('color', new T.BufferAttribute(col, 3)); return gs;
    }
    (function () {
      var pm = new T.PMREMGenerator(renderer), es = new T.Scene();
      es.add(new T.Mesh(cielGeo(50), new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide })));
      var pan = new T.Mesh(new T.PlaneGeometry(26, 12), new T.MeshBasicMaterial({ color: new T.Color(1.6, 1.3, 1.0), side: T.DoubleSide })); pan.position.set(18, 16, 14); pan.lookAt(0, 0, 0); es.add(pan);
      scene.environment = pm.fromScene(es, .03).texture; pm.dispose();
    })();
    var ciel = new T.Mesh(cielGeo(380), new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false, depthWrite: false })); scene.add(ciel);
    (function () {   // étoiles
      var n = 380, p = new Float32Array(n * 3);
      for (var i = 0; i < n; i++) { var a = Math.random() * 6.283, e = .25 + Math.random() * 1.2, r = 360; p[i * 3] = Math.cos(a) * Math.cos(e) * r; p[i * 3 + 1] = Math.sin(e) * r; p[i * 3 + 2] = Math.sin(a) * Math.cos(e) * r; }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3));
      scene.add(new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: .75, fog: false, depthWrite: false })));
    })();

    /* --- lumières --- */
    scene.add(new T.HemisphereLight(0x8fa8dc, 0x0b0d12, .24));
    var sun = new T.DirectionalLight(0xffb87a, 2.7); sun.position.set(40, 30, 34); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 5; sun.shadow.bias = -.0005; sun.shadow.normalBias = .06;
    Object.assign(sun.shadow.camera, { left: -36, right: 36, top: 40, bottom: -30, near: 5, far: 160 }); scene.add(sun);
    var contre = new T.DirectionalLight(0x5f84e0, .75); contre.position.set(-26, 14, -20); scene.add(contre);

    /* --- matières --- */
    var lin = function (m) { m.color.convertSRGBToLinear(); if (m.emissive) m.emissive.convertSRGBToLinear(); return m; };
    var M = function (o) { return lin(new T.MeshStandardMaterial(o)); };
    var beton = M({ color: 0xe6e8ec, roughness: .82 }), dalle = M({ color: 0xf2f3f5, roughness: .7 }),
      anthr = M({ color: 0x20242b, roughness: .5, metalness: .4 }), bois = M({ color: 0xb87a45, roughness: .6 }),
      plancher = M({ color: 0xc4ad8e, roughness: .65 }), blanc = M({ color: 0xffffff, roughness: .35 }),
      inox = M({ color: 0xcfd5db, roughness: .3, metalness: .85 }), noir = M({ color: 0x101317, roughness: .35 }),
      orange = M({ color: 0xEB6A22, roughness: .4, emissive: 0xEB6A22, emissiveIntensity: .6 }),
      bleu = M({ color: 0x2f7df6, roughness: .4, emissive: 0x2f7df6, emissiveIntensity: .65 }), rouge = M({ color: 0xe5484d, roughness: .4, emissive: 0xe5484d, emissiveIntensity: .65 }),
      bleuApp = M({ color: 0x3b6199, roughness: .45, metalness: .3 }), vertF = M({ color: 0x2f7a4f, roughness: .9 }), tronc = M({ color: 0x57412f, roughness: .9 }),
      gazon = M({ color: 0x2c6a40, roughness: 1 }), solaire = M({ color: 0x16264a, roughness: .22, metalness: .7 }),
      lum = lin(new T.MeshBasicMaterial({ color: 0xffdca6 })), sol = M({ color: 0x0b0f18, roughness: 1 }), pave = M({ color: 0x242a36, roughness: .8 }), route = M({ color: 0x12161f, roughness: .9 }),
      ville = M({ color: 0x0c1020, roughness: 1 }), fen = lin(new T.MeshBasicMaterial({ color: 0xffc777 })), marque = lin(new T.MeshBasicMaterial({ color: 0x6b7280 }));
    if (window.BatMatieres) try {   // matières réalistes (textures dessinées sur place)
      var MM = window.BatMatieres(T, renderer);
      beton = MM.beton || beton; dalle = MM.dalle || dalle; anthr = MM.anthr || anthr; bois = MM.bois || bois; plancher = MM.plancher || plancher; blanc = MM.blanc || blanc;
      inox = MM.inox || inox; noir = MM.noir || noir; bleuApp = MM.bleuApp || bleuApp; gazon = MM.gazon || gazon; solaire = MM.solaire || solaire; sol = MM.sol || sol;
      pave = MM.pave || pave; route = MM.route || route; ville = MM.ville || ville; vertF = MM.vertF || vertF; tronc = MM.tronc || tronc;
    } catch (e) { if (window.console) console.warn('Matières : ' + e.message); }
    var carreau = M({ color: 0x6f9bb3, roughness: .25, metalness: .05 });
    var verre = lin(new T.MeshPhysicalMaterial({ color: 0x9ec7e0, roughness: .03, metalness: 0, transparent: true, opacity: .2, envMapIntensity: 2.8, depthWrite: false, side: T.DoubleSide }));
    var coquille = [];   // matières qui s'effacent à l'ouverture : [matière, opacité fermée]
    function fond(m) { m = m.clone(); m.transparent = true; coquille.push([m, m.opacity]); return m; }
    var fAnthr = fond(anthr), fBois = fond(bois), fVerre = fond(verre), fBlanc = fond(dalle);
    /* pièces éclairées derrière les vitres (la bâtisse « vit » au crépuscule) ; elles s'effacent avec la façade */
    function vitreTex(c1, c2, store) {   // une pièce vue de dehors : lumière qui tombe du plafond, store ou rideau, meubles en ombre
      var c = document.createElement('canvas'); c.width = 256; c.height = 256; var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, c1); g.addColorStop(.55, c2); g.addColorStop(1, '#120e0a'); x.fillStyle = g; x.fillRect(0, 0, 256, 256);
      var r = x.createRadialGradient(128, 30, 4, 128, 30, 150); r.addColorStop(0, 'rgba(255,244,220,' + (store < 0 ? .06 : .55) + ')'); r.addColorStop(1, 'rgba(255,244,220,0)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256);
      x.fillStyle = 'rgba(20,14,10,.55)'; x.fillRect(24, 176, 70, 80); x.fillRect(150, 196, 84, 60); x.fillRect(110, 150, 8, 106);
      if (store) { x.fillStyle = 'rgba(255,236,205,.28)'; for (var y = 0; y < store; y += 9) x.fillRect(0, y, 256, 5); }
      var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return fond(new T.MeshBasicMaterial({ map: t }));
    }
    var fLum = [vitreTex('#ffcf8c', '#b9742e', 0), vitreTex('#ffe6bd', '#c98f4a', 110), vitreTex('#2a231c', '#15110d', -1), vitreTex('#f2c079', '#8a5524', 60)];
    var graine = 11, hasard = function () { graine = (graine * 16807) % 2147483647; return graine / 2147483647; };
    /* halo doux (lampadaires, enseigne) : simple image ronde en addition, presque gratuite */
    var haloTex = (function () { var c = document.createElement('canvas'); c.width = c.height = 128; var x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,214,150,.95)'); g.addColorStop(.25, 'rgba(255,190,110,.35)'); g.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); var t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; })();
    function halo(x, y, z, taille, par, op) { var sp = new T.Sprite(new T.SpriteMaterial({ map: haloTex, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: op || .8, fog: false })); sp.position.set(x, y, z); sp.scale.set(taille, taille, 1); (par || scene).add(sp); return sp; }

    /* --- outils de construction --- */
    /* UV à l'échelle : la texture garde sa vraie taille (userData.tile = mètres par répétition) quelle que soit la boîte */
    function uvBoite(geo, w, h, d, tile) {
      var uv = geo.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (var f = 0; f < 6; f++) for (var k = 0; k < 4; k++) { var i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
    }
    function bx(w, h, d, m, x, y, z, par, sansOmbre) { var o = new T.Mesh(new T.BoxGeometry(w, h, d), m); if (m.userData && m.userData.tile) uvBoite(o.geometry, w, h, d, m.userData.tile); o.position.set(x, y, z); if (!sansOmbre) { o.castShadow = true; o.receiveShadow = true; } (par || scene).add(o); return o; }
    var haut = new T.Vector3(0, 1, 0);
    function tuyau(a, b, r, m, par) {
      var A = new T.Vector3(a[0], a[1], a[2]), B = new T.Vector3(b[0], b[1], b[2]), d = B.clone().sub(A), o = new T.Mesh(new T.CylinderGeometry(r, r, d.length(), 12), m);
      o.position.copy(A).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(haut, d.clone().normalize()); (par || scene).add(o);
      var j = new T.Mesh(new T.SphereGeometry(r * 1.05, 10, 8), m); j.position.copy(B); (par || scene).add(j); return o;
    }
    function ligne(pts, r, m, par) { for (var i = 0; i < pts.length - 1; i++) tuyau(pts[i], pts[i + 1], r, m, par); }

    /* --- terrain : place, rue, arbres, lampadaires, ville au loin --- */
    var decorFait = false;
    if (window.BatDecor) try { var dec = window.BatDecor(T, scene, { sol: sol, pave: pave, route: route, gazon: gazon, vertF: vertF, tronc: tronc, anthr: anthr, inox: inox, blanc: blanc, beton: beton, ville: ville, fen: fen, marque: marque }, { bx: bx, tuyau: tuyau }); decorFait = true; ((dec && dec.lumieres) || []).forEach(function (l) { halo(l.position.x, l.position.y + .2, l.position.z, 5.5); }); } catch (e) { if (window.console) console.warn('Décor : ' + e.message); }
    if (!decorFait) {
    var terre = new T.Mesh(new T.CircleGeometry(230, 72), sol); terre.rotation.x = -Math.PI / 2; terre.receiveShadow = true; scene.add(terre);
    bx(44, .1, 30, pave, 3, .05, 3, scene).castShadow = false;
    bx(240, .06, 9, route, 0, .03, 25, scene).castShadow = false;
    for (var r0 = -9; r0 <= 9; r0++) bx(3, .07, .18, marque, r0 * 9, .04, 25, scene, true);
    bx(13, .12, 5, gazon, -15, .08, 13, scene).castShadow = false; bx(9, .12, 4, gazon, 20, .08, 14, scene).castShadow = false;
    [[-19, 12], [-13, 14], [-22, -4], [27, 12], [25, 2], [-11, 12.5], [27, -8], [-24, 6]].forEach(function (p, i) {
      var g = new T.Group(); g.position.set(p[0], 0, p[1]); scene.add(g);
      var t = new T.Mesh(new T.CylinderGeometry(.16, .24, 2.4, 8), tronc); t.position.y = 1.2; t.castShadow = true; g.add(t);
      var f = new T.Mesh(new T.IcosahedronGeometry(1.9 + (i % 3) * .35, 1), vertF); f.position.y = 4; f.scale.y = 1.3; f.castShadow = true; g.add(f);
    });
    [[-12, 19.5], [4, 19.5], [24, 19.5]].forEach(function (p) {
      tuyau([p[0], 0, p[1]], [p[0], 5, p[1]], .08, anthr); bx(1.2, .08, .3, anthr, p[0], 5, p[1] + .5, scene, true); bx(.9, .05, .22, fen, p[0], 4.94, p[1] + .6, scene, true);
      var l = new T.PointLight(0xffc98a, 1.3, 16, 2); l.position.set(p[0], 4.6, p[1] + .7); scene.add(l);
    });
    (function () {   // silhouettes de la ville, avec quelques fenêtres allumées
      var rnd = (function (s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; })(7);
      for (var i = 0; i < 46; i++) {
        var a = i / 46 * 6.283 + rnd() * .1, R = 135 + rnd() * 70, w = 10 + rnd() * 16, h = 14 + rnd() * 58, x = Math.cos(a) * R, z = Math.sin(a) * R;
        if (z > 60 && Math.abs(x) < 110) continue;   // on garde la vue dégagée devant
        var b = bx(w, h, w, ville, x, h / 2, z, scene, true); b.rotation.y = -a;
        for (var k = 0; k < 5; k++) { var f = bx(.9, 1.1, .1, fen, 0, 0, 0, b, true); f.position.set((rnd() - .5) * (w - 2), (rnd() - .3) * (h - 4) * .5, w / 2 + .06); if (rnd() < .5) f.position.z = -w / 2 - .06; }
      }
    })();
    }

    /* --- la bâtisse --- */
    var HE = 3.2, ECART = 1.7;
    /* un niveau : dalle, plancher, murs arrière et gauche (fixes), façade avant et mur droit (coquille qui s'efface) */
    function niveau(par, X, Z, w, d, style, o) {
      o = o || {}; var g = new T.Group(); par.add(g);
      var x0 = X - w / 2, x1 = X + w / 2, z0 = Z - d / 2, z1 = Z + d / 2, hh = HE - .3, ym = .3 + hh / 2;
      bx(w + .3, .3, d + .3, dalle, X, .15, Z, g); bx(w - .2, .04, d - .2, plancher, X, .32, Z, g, true).receiveShadow = true;
      bx(w, hh, .25, beton, X, ym, z0 + .12, g); if (!o.sansGauche) bx(.25, hh, d, beton, x0 + .12, ym, Z, g);
      bx(w - 1.4, .05, .45, lum, X, HE - .04, Z - d * .18, g, true); bx(w - 1.4, .05, .45, lum, X, HE - .04, Z + d * .22, g, true);
      var l = new T.PointLight(0xffc98a, 1.5, Math.max(w, d) + 3, 2); l.position.set(X, 2.4, Z + 1); g.add(l);
      var c = new T.Group(); g.add(c); g.userData.coq = c;
      var zf = z1 - .1, n, i;
      if (style === 'verre') {            // mur-rideau
        bx(w, hh - .45, .06, fVerre, X, .3 + (hh - .45) / 2, zf, c, true); bx(w + .1, .45, .24, fAnthr, X, .3 + hh - .22, zf, c);
        n = Math.round(w / 1.9); for (i = 0; i <= n; i++) bx(.08, hh - .45, .14, fAnthr, x0 + i * w / n, .3 + (hh - .45) / 2, zf, c, true);
      } else if (style === 'bois') {      // bardage à lames + grandes fenêtres
        bx(w, hh, .2, fBois, X, ym, zf, c); n = Math.floor(w / .34); for (i = 0; i < n; i++) bx(.11, hh, .09, fBois, x0 + .2 + i * .34, ym, zf + .14, c, true);
        bx(w * .26, 1.9, .34, fVerre, X - w * .24, .3 + 1.45, zf + .02, c, true); bx(w * .32, 2.2, .34, fVerre, X + w * .22, .3 + 1.3, zf + .02, c, true);
        bx(w * .26 - .1, 1.8, .03, fLum[Math.floor(hasard() * 2)], X - w * .24, .3 + 1.45, zf + .2, c, true); bx(w * .32 - .1, 2.1, .03, fLum[Math.floor(hasard() * 4)], X + w * .22, .3 + 1.3, zf + .2, c, true);
      } else {                            // panneaux anthracite + bandeau vitré
        bx(w, hh, .22, fAnthr, X, ym, zf, c); bx(w - 1.6, 1.5, .3, fVerre, X, .3 + 1.5, zf + .02, c, true);
        n = Math.round(w / 2.6); for (i = 1; i < n; i++) bx(.07, 1.5, .34, fAnthr, x0 + .8 + i * (w - 1.6) / n, .3 + 1.5, zf + .02, c, true);
        for (i = 0; i < n; i++) bx((w - 1.6) / n - .12, 1.42, .03, fLum[Math.floor(hasard() * 4)], x0 + .8 + (i + .5) * (w - 1.6) / n, .3 + 1.5, zf + .12, c, true);
      }
      bx(.22, hh, d, style === 'bois' ? fBlanc : fAnthr, x1 - .1, ym, Z, c); bx(.3, 1.6, d * .45, fVerre, x1 - .08, .3 + 1.5, Z - d * .1, c, true);
      bx(.03, 1.5, d * .45 - .1, fLum[Math.floor(hasard() * 4)], x1 + .08, .3 + 1.5, Z - d * .1, c, true);
      if (o.balcon) { bx(w * .5, .14, 1.5, fBlanc, X - w * .2, .22, z1 + .75, c); bx(w * .5, 1, .05, fVerre, X - w * .2, .8, z1 + 1.47, c, true); }
      g.userData.res = new T.Group(); g.userData.rv = new T.Group(); g.add(g.userData.res, g.userData.rv);
      g.userData.res.visible = g.userData.rv.visible = false;
      return g;
    }
    function acrotere(g, X, Z, w, d) {
      bx(w + .5, .35, d + .5, dalle, X, .17, Z, g);
      bx(w + .5, .6, .2, anthr, X, .62, Z + d / 2 + .15, g); bx(w + .5, .6, .2, anthr, X, .62, Z - d / 2 - .15, g);
      bx(.2, .6, d + .5, anthr, X + w / 2 + .15, .62, Z, g); bx(.2, .6, d + .5, anthr, X - w / 2 - .15, .62, Z, g);
    }
    var TX = -5, TZ = -1.5, TW = 12, TD = 11, tour = [], aile = [], i;
    /* tour : rez-de-chaussée (chaufferie + hall), étages 1-2 (logements, balcons), étages 3-4 en porte-à-faux (bois) */
    for (i = 0; i < 5; i++) tour.push(niveau(scene, i >= 3 ? TX + 1.2 : TX, i >= 3 ? TZ + 1.4 : TZ, i >= 3 ? TW + 1.6 : TW, i >= 3 ? TD + .8 : TD, i === 0 ? 'verre' : i >= 3 ? 'bois' : 'anthr', { balcon: i === 1 || i === 2 }));
    var toitT = new T.Group(); scene.add(toitT); acrotere(toitT, TX + 1.2, TZ + 1.4, TW + 1.6, TD + .8);
    /* aile basse : atelier vitré au rez-de-chaussée, classes à l'étage, toit-terrasse */
    var AX = 9, AZ = 2.5, AW = 16, AD = 10;
    aile.push(niveau(scene, AX, AZ, AW, AD, 'verre', { sansGauche: true })); aile.push(niveau(scene, AX, AZ, AW, AD, 'anthr', { sansGauche: true }));
    var toitA = new T.Group(); scene.add(toitA); acrotere(toitA, AX, AZ, AW, AD);
    bx(4.4, .12, 2.6, fBlanc, TX + 2, HE - .1, TZ + TD / 2 + 1.3, tour[0].userData.coq);            // marquise de l'entrée
    /* enseigne lumineuse Métier+ sur le toit de la tour, face à la rue */
    (function () {
      var c = document.createElement('canvas'); c.width = 1024; c.height = 256; var x = c.getContext('2d'), t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
      function dessiner() {
        x.clearRect(0, 0, 1024, 256); x.font = '700 170px "DM Sans", Arial, sans-serif'; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText('Métier', 40, 134);
        var l = 40 + x.measureText('Métier').width + 26; x.fillStyle = '#EB6A22'; if (x.roundRect) { x.beginPath(); x.roundRect(l, 44, 168, 168, 34); x.fill(); } else x.fillRect(l, 44, 168, 168);
        x.fillStyle = '#fff'; x.fillRect(l + 72, 76, 24, 104); x.fillRect(l + 32, 116, 104, 24); t.needsUpdate = true;
      }
      dessiner(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { dessiner(); sale = true; });
      var m = new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), zs = TZ + 1.4 + (TD + .8) / 2 - .4, xs = TX + 1.2 + 2.2;
      bx(7.4, 2, .16, anthr, xs, 1.75, zs, toitT); tuyau([xs - 3, .3, zs - .5], [xs - 3, 1.6, zs - .1], .05, anthr, toitT); tuyau([xs + 3, .3, zs - .5], [xs + 3, 1.6, zs - .1], .05, anthr, toitT);
      var e = new T.Mesh(new T.PlaneGeometry(6.6, 1.65), m); e.position.set(xs, 1.75, zs + .09); toitT.add(e);
      halo(xs + 2.3, 1.75, zs + .4, 4.5, toitT, .35);
    })();
    /* toit de la tour : centrale de ventilation, conduits, sortie d'évent */
    bx(5.2, 1.9, 2.4, inox, TX, 1.4, TZ, toitT); bx(5.3, .12, 2.5, anthr, TX, 2.4, TZ, toitT); bx(1.1, 1.2, 1.8, anthr, TX - 3.2, 1.15, TZ, toitT);
    for (i = 0; i < 3; i++) bx(.06, 1.4, 1.9, anthr, TX - 1.7 + i * 1.7, 1.4, TZ + 1.22, toitT, true);
    bx(4, .75, .75, inox, TX + 4.6, .95, TZ, toitT); bx(.75, .75, 3.4, inox, TX + 6.3, .95, TZ - 1.4, toitT);
    tuyau([TX - 5, .3, TZ - 4.6], [TX - 5, 1.5, TZ - 4.6], .1, noir, toitT);
    /* toit de l'aile : terrasse verte, panneaux solaires, petit appareil */
    bx(6, .1, 7.4, gazon, AX - 4.2, .4, AZ, toitA);
    for (i = 0; i < 4; i++) bx(1.7, .07, 3.2, solaire, AX + 1 + i * 2, .95, AZ - 1.6, toitA).rotation.z = -.32;
    bx(2, 1.1, 1.4, inox, AX + 4.6, .9, AZ + 2.8, toitA);
    /* thermopompe : unité au mur droit de l'aile + unité intérieure */
    bx(.55, 1, 1.3, blanc, AX + AW / 2 + .45, .6, AZ + 1.5, scene); bx(.08, .78, 1, anthr, AX + AW / 2 + .74, .6, AZ + 1.5, scene, true);
    bx(.26, .34, 1, blanc, AX + AW / 2 - .4, 2.5, AZ + 1.5, aile[0]);

    /* --- intérieurs --- */
    var xg = TX - TW / 2, zb = TZ - TD / 2;   // coin arrière gauche de la tour
    /* rez-de-chaussée de la tour : chaufferie (chaudière + brûleur, chauffe-eau) et hall */
    bx(.14, HE - .3, TD - .4, blanc, TX - .5, .3 + (HE - .3) / 2, TZ, tour[0]);
    var zc = TZ + TD / 2 - 3;
    bx(1.3, 1.7, 1.6, bleuApp, xg + 1.6, 1.17, zc, tour[0]); tuyau([xg + 2.25, .9, zc], [xg + 3, .9, zc], .26, inox, tour[0]); bx(.6, .6, .6, anthr, xg + 3.2, .9, zc, tour[0]);
    var ce = new T.Mesh(new T.CylinderGeometry(.5, .5, 1.8, 20), blanc); ce.position.set(xg + 4.4, 1.22, zc + 1.4); ce.castShadow = true; tour[0].add(ce);
    bx(2.6, 1, .7, bois, TX + 3, .82, TZ + 2, tour[0]);                                              // comptoir du hall
    /* étages de la tour : salle de bain + cuisine, empilées (les colonnes traversent tous les étages) */
    for (i = 1; i < 5; i++) {
      var g = tour[i];
      bx(.12, HE - .3, 4.2, blanc, xg + 5.2, .3 + (HE - .3) / 2, zb + 2.2, g);
      bx(4.8, .03, 4.1, carreau, xg + 2.75, .35, zb + 2.25, g, true); bx(4.8, 1.3, .04, carreau, xg + 2.75, .95, zb + .27, g, true);   // céramique de la salle de bain
      bx(1.7, .55, .8, blanc, xg + 1.3, .6, zb + .8, g); bx(.45, .42, .65, blanc, xg + 3, .53, zb + .7, g); bx(.5, .7, .2, blanc, xg + 3, .85, zb + .4, g);
      bx(.9, .85, .55, bois, xg + 4.3, .75, zb + .6, g); bx(.6, .1, .45, blanc, xg + 4.3, 1.2, zb + .6, g);
      bx(4.2, .9, .65, anthr, TX + 2.8, .77, zb + .7, g); bx(4.2, .06, .7, blanc, TX + 2.8, 1.25, zb + .7, g); bx(1.8, .75, 1, bois, TX + 2.4, .7, TZ + 1.6, g);
    }
    /* aile : atelier (établis, cabines) et classes */
    bx(4, .9, .9, bois, AX - 3, .77, AZ - 3.6, aile[0]); bx(4, .9, .9, bois, AX - 3, .77, AZ + 1, aile[0]);
    for (i = 0; i < 5; i++) bx(.08, 2.1, 1.6, blanc, AX + 1.6 + i * 1.1, 1.37, AZ - 3.8, aile[0]);
    for (i = 0; i < 6; i++) bx(1.4, .72, .7, bois, AX - 5 + (i % 3) * 3.4, .68, AZ - 1 + Math.floor(i / 3) * 2.6, aile[1]);

    /* --- réseaux (visibles à l'ouverture). res : ce qui est dans l'étage ; rv : colonnes, étirées entre les étages écartés --- */
    var px = xg + .55, pz = zb + .45;
    for (i = 0; i < 5; i++) {
      var R = tour[i].userData.res, V = tour[i].userData.rv;
      tuyau([px, .3, pz], [px, HE, pz], .19, noir, V);                                          // colonne d'évacuation et de ventilation
      tuyau([px + .5, .3, pz], [px + .5, HE, pz], .08, bleu, V); tuyau([px + .8, .3, pz], [px + .8, HE, pz], .08, rouge, V);   // colonnes d'eau
      tuyau([xg + .5, .3, TZ + TD / 2 - .6], [xg + .5, HE, TZ + TD / 2 - .6], .1, orange, V);  // colonne de chauffage
      bx(.7, HE, .7, inox, TX + TW / 2 - .7, HE / 2, zb + .7, V);                                 // gaine de ventilation
      if (i > 0) {
        ligne([[xg + 4.3, .6, pz], [xg + 3, .52, pz], [xg + 1.3, .46, pz], [px, .42, pz]], .12, noir, R);
        ligne([[px + .5, 1.7, pz - .1], [xg + 4.3, 1.7, pz - .1]], .07, bleu, R); ligne([[px + .8, 1.5, pz - .1], [xg + 4.3, 1.5, pz - .1], [TX + 4.6, 1.5, pz - .1]], .07, rouge, R);
        bx(1.8, .75, .14, blanc, xg + 2.4, .9, TZ + TD / 2 - .5, tour[i]); ligne([[xg + .5, 1, TZ + TD / 2 - .6], [xg + 1.6, 1, TZ + TD / 2 - .5]], .08, orange, R);
      } else {
        ligne([[px, .5, pz], [px, .5, TZ + TD / 2 - .4]], .19, noir, R);                         // collecteur vers la rue
        ligne([[xg + 1.6, 2, zc], [xg + 1.6, 2.7, zc], [xg + .5, 2.7, zc], [xg + .5, 2.7, TZ + TD / 2 - .6]], .1, orange, R);
        ligne([[xg + 4.4, 2.1, zc + 1.4], [xg + 4.4, 2.6, zc + 1.4], [px + .8, 2.6, pz]], .08, rouge, R);
        ligne([[xg + .5, 2.7, TZ + TD / 2 - .6], [AX + AW / 2 - 1, 2.7, AZ + AD / 2 - .5]], .1, orange, aile[0].userData.res);   // boucle vers l'atelier
      }
      bx(TW - 2, .38, .55, inox, TX, 2.72, zb + 2.6, R); bx(.55, .38, 2.2, inox, TX + TW / 2 - .8, 2.72, zb + 1.7, R);
      for (var k = 0; k < 4; k++) bx(.55, .06, .55, anthr, TX - 4 + k * 2.7, 2.5, zb + 2.6, R, true);
    }
    aile.forEach(function (g) {
      bx(AW - 2, .4, .6, inox, AX, 2.7, AZ - 2, g.userData.res); for (var k = 0; k < 5; k++) bx(.55, .06, .55, anthr, AX - 6 + k * 3, 2.47, AZ - 2, g.userData.res, true);
      bx(.7, HE, .7, inox, AX + AW / 2 - .8, HE / 2, AZ - AD / 2 + .8, g.userData.rv);
    });
    [AX - 2, AX + 4].forEach(function (x) { bx(1.8, .75, .14, blanc, x, .9, AZ + AD / 2 - .5, aile[0]); tuyau([x, 2.7, AZ + AD / 2 - .5], [x, 1.3, AZ + AD / 2 - .5], .08, orange, aile[0].userData.res); });

    /* --- zones cliquables --- */
    var ZONES = [
      { t: 'Salle de bain', s: '17 situations du Code', h: '#sec-plomberie', p: [xg + 2.6, 1.5, zb + 1.6], g: tour[3] },
      { t: 'Chaufferie', s: 'Brûleur au mazout', h: 'chauffage/index.html', p: [xg + 2.6, 1.8, zc + .6], g: tour[0] },
      { t: 'Toit', s: 'Centrale de ventilation', h: 'ventilation/index.html', p: [TX, 2.7, TZ], g: toitT },
      { t: 'Mur extérieur', s: 'Thermopompe murale', h: 'thermopompe/index.html', p: [AX + AW / 2 + .8, 1.4, AZ + 1.5], g: scene },
      { t: 'Atelier', s: 'Construis ton montage', h: 'atelier/index.html', p: [AX - 1, 1.7, AZ + 2.5], g: aile[0] }
    ], calque = document.createElement('div'); calque.className = 'bat-zones';
    ZONES.forEach(function (z) {
      z.o = new T.Object3D(); z.o.position.set(z.p[0], z.p[1], z.p[2]); z.g.add(z.o);
      z.el = document.createElement('a'); z.el.className = 'bat-zone'; z.el.href = z.h;
      z.el.innerHTML = '<i></i><span><b></b><small></small></span>'; z.el.querySelector('b').textContent = z.t; z.el.querySelector('small').textContent = z.s;
      calque.appendChild(z.el);
    });

    /* --- montage dans la page : la bâtisse reste à l'écran, la page défile par chapitres (comme une page de produit) --- */
    hote.textContent = ''; hote.removeAttribute('aria-hidden'); hero.classList.add('bat'); document.documentElement.classList.add('bat-page');
    var cv = renderer.domElement; cv.className = 'bat-cv'; cv.setAttribute('aria-label', 'Bâtisse en 3D : fais défiler pour l\'ouvrir et la visiter'); hote.appendChild(cv); hote.appendChild(calque);
    /* chapitres : [surtitre, titre, texte, lien, libellé du lien, zone mise en avant] ; le premier est le texte d'accueil déjà dans la page */
    var CHAP = [
      null,
      ['Dedans', 'Chaque étage cache ses réseaux.', 'Les étages s\'écartent. En noir, l\'évacuation. En bleu et rouge, l\'eau. En orange, le chauffage. En gris, la ventilation.', '', '', -1],
      ['Plomberie', 'La salle de bain.', '17 situations du Code : siphons, évents, colonnes. Vois l\'eau couler et comprends pourquoi.', '#sec-plomberie', 'Voir les situations', 0],
      ['Chauffage', 'La chaufferie.', 'Le brûleur au mazout, pièce par pièce : éclate-le, coupe-le, mets-le en marche.', 'chauffage/index.html', 'Ouvrir le brûleur', 1],
      ['Ventilation', 'Sur le toit.', 'La centrale de traitement d\'air : filtres, serpentins, ventilateur. Entre dans la chambre à filtres.', 'ventilation/index.html', 'Ouvrir la centrale', 2],
      ['Atelier 3D', 'À toi de construire.', 'Dessine tes tuyaux : les raccords se posent tout seuls. Vérifie le code, puis fais couler l\'eau.', 'atelier/index.html', 'Ouvrir l\'Atelier 3D', 4],
      ['Climatisation', 'Sur le mur.', 'La thermopompe murale : suis le réfrigérant en climatisation, en chauffage et en dégivrage.', 'thermopompe/index.html', 'Ouvrir la thermopompe', 3],
      ['Labo 3D', 'Tout est là.', 'Cherche une situation, un article du Code ou une pièce.', '#liste', 'Voir toute la liste', -1]
    ];
    /* vues de la caméra par chapitre : angle, cible, distance, hauteur, ouverture */
    var yB = 3 * HE + 3 * ECART, yT = 5 * HE + 5 * ECART + 1.5;
    var VUES = [
      { a: .62, c: [3, 7, 1], d: 64, e: .26, o: 0 },
      { a: .42, c: [3, 11.5, 1], d: 86, e: .24, o: 1 },
      { a: .06, c: [xg + 3.2, yB + 1.2, zb + 1.4], d: 25, e: .2, o: 1 },
      { a: .3, c: [xg + 3, 1.6, zc], d: 27, e: .3, o: 1 },
      { a: .95, c: [TX + .6, yT + 1.4, TZ], d: 31, e: .46, o: 1 },
      { a: .5, c: [AX - 1, 1.8, AZ + 1.5], d: 36, e: .3, o: 1 },
      { a: 1.22, c: [AX + AW / 2 - 2, 2.2, AZ + 1.5], d: 27, e: .2, o: 0 },
      { a: 1.75, c: [3, 7, 1], d: 70, e: .22, o: 0 }
    ];
    var chaps = document.createElement('div'); chaps.className = 'bat-chaps'; hero.appendChild(chaps);
    var txt0 = hero.querySelector('.hero-txt');
    CHAP.forEach(function (c, i) {
      var s = document.createElement('section'); s.className = 'bat-chap'; chaps.appendChild(s);
      if (!c) { if (txt0) s.appendChild(txt0); return; }
      var d = document.createElement('div'); d.className = 'bat-bloc';
      d.innerHTML = '<p class="surtitre"></p><h2></h2><p class="intro"></p>'; d.children[0].textContent = c[0]; d.children[1].textContent = c[1]; d.children[2].textContent = c[2];
      if (c[3]) { var a = document.createElement('a'); a.className = 'btn-p'; a.href = c[3]; a.textContent = c[4] + ' '; a.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'); d.appendChild(a); }
      s.appendChild(d);
    });
    var liste = document.querySelector('.filtres'); if (liste && !liste.id) liste.id = 'liste';
    var bo = document.createElement('button'); bo.type = 'button'; bo.className = 'bat-ouvrir'; bo.innerHTML = 'Ouvrir la bâtisse <span aria-hidden="true">↓</span>'; chaps.firstChild.appendChild(bo);
    bo.addEventListener('click', function () { var r = chaps.children[1].getBoundingClientRect(); window.scrollTo({ top: window.pageYOffset + r.top - 68, behavior: calme ? 'auto' : 'smooth' }); });
    if (window.IntersectionObserver) { var ioC = new IntersectionObserver(function (es) { es.forEach(function (e) { e.target.classList.toggle('vu', e.isIntersecting); }); }, { threshold: .35 }); Array.prototype.forEach.call(chaps.children, function (s) { ioC.observe(s); }); }
    else Array.prototype.forEach.call(chaps.children, function (s) { s.classList.add('vu'); });

    var cible = new T.Vector3(3, 7, 1), angle = .62, dist = 64, elev = .26, ouvert = -1, sale = true, visible = true, portrait = false, prog = -1, force = null, t0 = 0;
    function placerCam() { var d = dist * (portrait ? 1.12 : 1); cam.position.set(cible.x + Math.sin(angle) * d, cible.y + d * elev, cible.z + Math.cos(angle) * d); cam.lookAt(cible); }
    function taille() {
      var w = hote.clientWidth, h = hote.clientHeight; if (!w || !h) return; W = w; H = h; portrait = w / h < 1;
      renderer.setSize(w, h, false); cam.aspect = w / h; cam.fov = portrait ? 46 : 30;
      if (!portrait && w > 900) cam.setViewOffset(w, h, -w * .14, h * .02, w, h); else if (portrait) cam.setViewOffset(w, h, 0, h * .17, w, h); else cam.clearViewOffset();   // la bâtisse à droite (ou en haut), le texte à gauche (ou en bas)
      cam.updateProjectionMatrix(); sale = true;
    }
    function appliquer(t) {   // t : 0 fermé → 1 ouvert
      var s = t * t * (3 - 2 * t), tous = tour.concat(aile);
      tour.forEach(function (g, i) { g.position.y = i * HE + s * i * ECART; }); toitT.position.y = 5 * HE + s * (5 * ECART + 1.5);
      aile.forEach(function (g, i) { g.position.y = i * HE + s * i * ECART; }); toitA.position.y = 2 * HE + s * (2 * ECART + 1);
      coquille.forEach(function (c) { c[0].opacity = c[1] * (1 - s); c[0].depthWrite = s < .02 && c[1] > .5; });
      tous.forEach(function (g) {
        var c = g.userData.coq; c.visible = s < .995; c.position.z = s * 2; c.position.x = s * 1.2;
        c.traverse(function (o) { if (o.isMesh) o.castShadow = s < .5 && o.material !== fVerre; });
        g.userData.res.visible = g.userData.rv.visible = s > .12; g.userData.rv.scale.y = 1 + s * ECART / HE;
      });
      hero.classList.toggle('bat-ouverte', s > .5); renderer.shadowMap.needsUpdate = true;
    }
    var v3 = new T.Vector3(), zoneActive = -1;
    function placerZones() {
      ZONES.forEach(function (z, i) {
        z.o.getWorldPosition(v3); v3.project(cam);
        var x = (v3.x + 1) / 2 * W, y = (1 - v3.y) / 2 * H, cache = v3.z > 1 || x < 10 || x > W - 10 || y < 20 || y > H * (portrait ? .5 : 1) - 10 || (zoneActive >= 0 && zoneActive !== i);
        z.el.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)';
        z.el.style.opacity = cache ? '0' : ''; z.el.style.pointerEvents = cache ? 'none' : '';
      });
    }
    function mix(a, b, t) { return a + (b - a) * t; }
    /* où on en est dans la page → vue de la caméra et ouverture (interpolées entre deux chapitres) */
    function suivre(ms) {
      var r = hero.getBoundingClientRect(), hv = hote.clientHeight || 1, n = VUES.length - 1, p = force !== null ? force : Math.max(0, Math.min(n, -(r.top - 68) / hv));
      var balance = p < .02 && !calme && !coarse ? Math.sin((ms - t0) / 5200) * .09 : 0;   // au repos, en haut : léger balancement
      if (Math.abs(p - prog) < .0005 && !balance) return; prog = p;
      var i = Math.min(n - 1, Math.floor(p)), f = p - i, t = f * f * (3 - 2 * f), A = VUES[i], B = VUES[i + 1];
      angle = mix(A.a, B.a, t) + balance; dist = mix(A.d, B.d, t); elev = mix(A.e, B.e, t);
      cible.set(mix(A.c[0], B.c[0], t), mix(A.c[1], B.c[1], t), mix(A.c[2], B.c[2], t));
      var o = mix(A.o, B.o, t); if (Math.abs(o - ouvert) > .001) { ouvert = o; appliquer(o); }
      var za = CHAP[Math.round(p)] ? CHAP[Math.round(p)][5] : -1; zoneActive = Math.abs(p - Math.round(p)) < .3 ? za : (p < 1.3 ? -1 : -2);
      placerCam(); sale = true;
    }
    function boucle(ms) {
      requestAnimationFrame(boucle); if (!visible) return; if (!t0) t0 = ms;
      suivre(ms); if (!sale) return; sale = false;
      renderer.render(scene, cam); placerZones();
    }
    window.addEventListener('resize', taille);
    if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; sale = true; }).observe(hero);
    taille(); requestAnimationFrame(boucle);
    window.Batisse = { chapitre: function (p) { force = p; prog = -1; }, libre: function () { force = null; prog = -1; } };
    var mq = /[?&]chap=([\d.]+)/.exec(location.search); if (mq) { force = +mq[1]; calme = true; }
  }
})();
