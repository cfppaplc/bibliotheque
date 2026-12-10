/* =====================================================================
   Plomb3D.render — scène Three.js r128 style CAD (fond blanc, ABS noir,
   raccords gris argent, coupe hachurée, étiquettes, cercle rouge au toucher,
   cotes). UN SEUL renderer WebGL pour toute l'app (limite de contextes iPad) ;
   chaque situation dessine dans R.root, vidé et libéré par R.clear().
   ===================================================================== */
var Plomb3D = (typeof Plomb3D !== 'undefined') ? Plomb3D : {};
(function (P) {
  'use strict';

  function webglDisponible() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext && (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) { return false; }
  }

  /* creer(fig, {onPerte}) → R. Lance Error('lib') si Three.js est absent.
     Si WebGL est indisponible, R.ok = false : la scène existe quand même (build fonctionne),
     mais rien n'est dessiné. */
  function creer(fig, opts) {
    opts = opts || {};
    if (typeof THREE === 'undefined' || !THREE.OrbitControls) throw new Error('lib');
    var V = function (x, y, z) { return new THREE.Vector3(x, y, z || 0); };
    var V2 = function (x, y) { return new THREE.Vector2(x, y); };
    var C = function (h) { return new THREE.Color(h).convertSRGBToLinear(); };
    var RS = 28;
    var R = { THREE: THREE, V: V, V2: V2, C: C, RS: RS, fig: fig, cut: true, labels: true };

    /* ---------- Renderer (unique) ---------- */
    var renderer = null;
    R.ok = webglDisponible();
    if (R.ok) {
      try {
        renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
      } catch (e) { R.ok = false; renderer = null; }
    }
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.outputEncoding = THREE.sRGBEncoding;
      renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;   // ombres recalculées seulement si la scène change
      renderer.localClippingEnabled = true;
      fig.appendChild(renderer.domElement);
    }
    R.renderer = renderer;
    var scene = new THREE.Scene(); R.scene = scene;
    var root = new THREE.Group(); scene.add(root); R.root = root;

    /* ---------- Caméra iso orthographique ---------- */
    var FH = 58;
    var cam = new THREE.OrthographicCamera(-FH / 2, FH / 2, FH / 2, -FH / 2, .1, 900); R.cam = cam;
    var ISO = V(1, .82, 1.25).normalize(); R.ISO = ISO;
    cam.position.copy(V(12, 13, 0)).addScaledVector(ISO, 180);
    var ctl = null;
    if (renderer) {
      ctl = new THREE.OrbitControls(cam, renderer.domElement);
      ctl.enableDamping = true; ctl.minZoom = .35; ctl.maxZoom = 12; ctl.screenSpacePanning = true;
      ctl.enableZoom = false;                                  // zoom maison : vers le point visé (voir plus bas)
      ctl.maxPolarAngle = Math.PI / 2 - .03;                   // jamais sous le sol
      ctl.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.PAN, RIGHT: THREE.MOUSE.PAN };   // Maj + clic gauche = déplacer (OrbitControls)
      ctl.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_PAN };
      ctl.update();
    }
    R.ctl = ctl;

    /* ---------- Éclairage de studio (environnement maison filtré PMREM, sans fichier externe) ---------- */
    if (renderer) {
      var pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
      es.add(new THREE.Mesh(new THREE.BoxGeometry(30, 18, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, .57, .6), side: THREE.BackSide })));
      var panel = function (w, h, p, i) {
        var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(i, i, i), side: THREE.DoubleSide }));
        m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); es.add(m);
      };
      panel(14, 6, [0, 8.8, 0], 5); panel(8, 6, [-14, 3, 4], 2.6); panel(8, 6, [14, 4, -3], 2); panel(16, 3, [0, 2, 14.8], 2.4);
      var fl = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color(.25, .25, .26) }));
      fl.rotation.x = -Math.PI / 2; fl.position.y = -8.9; es.add(fl);
      scene.environment = pm.fromScene(es, .04).texture; pm.dispose();
      es.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    }
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9aa0a6, .3));
    var sun = new THREE.DirectionalLight(0xffffff, 1.35);
    sun.target.position.set(12, 12, 0); sun.position.set(22, 102, 37); scene.add(sun, sun.target);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.radius = 4;
    Object.assign(sun.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 10, far: 220 });
    sun.shadow.bias = -.0005; sun.shadow.normalBias = .04;
    var fillL = new THREE.DirectionalLight(0xe4edff, .35); fillL.position.set(-20, 10, 18); scene.add(fillL);
    /* Ombres : centre (x, y) et demi-largeur de la zone couverte. */
    R.ombres = function (cx, cy, demi) {
      demi = demi || 34; sun.target.position.set(cx, cy, 0); sun.position.set(cx + 10, cy + 90, 25);   // lumière haute : ombres courtes
      Object.assign(sun.shadow.camera, { left: -demi, right: demi, top: demi, bottom: -demi });
      sun.shadow.camera.updateProjectionMatrix(); R.majOmbres();
    };
    R.majOmbres = function () { if (renderer) renderer.shadowMap.needsUpdate = true; };

    /* ---------- Matériaux partagés (jamais libérés) ---------- */
    var CUT = [new THREE.Plane(V(0, 0, -1), 0)];            // coupe : on garde la moitié arrière (z ≤ 0)
    R.CUT = CUT;
    var cutShared = [], cutScen = [], secObjs = [], parts = [], labels = [], hooks = [];
    function partage(m) { m.userData.shared = true; return m; }
    function cmBase(m, liste) { m.side = THREE.DoubleSide; m.clippingPlanes = R.cut ? CUT : []; m.clipShadows = true; liste.push(m); return m; }
    var cmS = function (m) { return partage(cmBase(m, cutShared)); };
    var M = {
      pipe: cmS(new THREE.MeshStandardMaterial({ color: C(0x1c1e20), roughness: .42 })),                     // tuyau ABS noir
      fit: cmS(new THREE.MeshPhysicalMaterial({ color: C(0xc4c9ce), roughness: .26, metalness: .08, clearcoat: .7, clearcoatRoughness: .15 })), // raccords gris argent
      pvcBlanc: cmS(new THREE.MeshStandardMaterial({ color: C(0xf2f2ef), roughness: .35 })),
      chrome: cmS(new THREE.MeshStandardMaterial({ color: C(0xeef0f2), metalness: 1, roughness: .1 })),
      cuivre: cmS(new THREE.MeshStandardMaterial({ color: C(0xc77a4a), metalness: .9, roughness: .28 })),
      rubber: cmS(new THREE.MeshStandardMaterial({ color: C(0x2b2b2b), roughness: .85 })),
      pvc: cmS(new THREE.MeshStandardMaterial({ color: C(0x2e9a4c), roughness: .4 })),                       // PVC d'égout BNQ
      ceram: cmS(new THREE.MeshPhysicalMaterial({ color: C(0xf7f4ee), roughness: .16, clearcoat: .9, clearcoatRoughness: .08 })),   // porcelaine blanc chaud, brillante
      counter: cmS(new THREE.MeshStandardMaterial({ color: C(0xdde1e5), roughness: .5 })),
      metal: cmS(new THREE.MeshStandardMaterial({ color: C(0x6b7278), roughness: .45, metalness: .5 })),
      slab: cmS(new THREE.MeshStandardMaterial({ color: C(0x1f5fe0), roughness: .6, transparent: true, opacity: .3, depthWrite: false })),
      roof: cmS(new THREE.MeshStandardMaterial({ color: C(0x8a6d52), roughness: .8 })),
      snow: cmS(new THREE.MeshStandardMaterial({ color: C(0xffffff), roughness: .9 })),
      ice: cmS(new THREE.MeshPhysicalMaterial({ color: C(0xcfeaff), roughness: .1, transparent: true, opacity: .8 })),
      debris: cmS(new THREE.MeshStandardMaterial({ color: C(0x6b4a2b), roughness: .95 })),
      water: cmS(new THREE.MeshStandardMaterial({ color: C(0x1f8fff), roughness: .15 })),
      waterT: partage(new THREE.MeshStandardMaterial({ color: C(0x1f8fff), transparent: true, opacity: .8, roughness: .15 })),
      edge: cmS(new THREE.LineBasicMaterial({ color: 0x2b3136, transparent: true, opacity: .5, toneMapped: false })),
      secEdge: partage(new THREE.LineBasicMaterial({ color: 0x3a2410, transparent: true, opacity: .75, toneMapped: false })),
      dim: partage(new THREE.LineBasicMaterial({ color: 0x111111, depthTest: false, toneMapped: false }))
    };
    R.mats = M;
    // Faces de coupe hachurées : tuyaux orange (/), raccords orange pâle (\), gris, dalle bleue, PVC vert, eau
    function hatch(bg, ln, dir, k) {
      var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d');
      g.fillStyle = bg; g.fillRect(0, 0, 64, 64); g.strokeStyle = ln; g.lineWidth = 3;
      /* 9 déc. : plus de hachures (Jeremy), teinte unie */
      for (var i = -64; i <= 128 && false; i += 32) { g.beginPath(); if (dir > 0) { g.moveTo(i, 64); g.lineTo(i + 64, 0); } else { g.moveTo(i, 0); g.lineTo(i + 64, 64); } g.stroke(); }
      var t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; t.userData = t.userData || {}; t.userData.shared = true;
      var m = partage(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide })); m.userData.k = k || 3; return m;
    }
    R.sec = {
      A: hatch('#f28a22', '#a9530b', 1), B: hatch('#f8b569', '#b8640f', -1), G: hatch('#c3c9ce', '#737b82', 1),
      S: hatch('#86a5f2', '#2a56c9', 1, 1.5), V: hatch('#43b061', '#1b6b31', 1), D: hatch('#8a6340', '#4a2f17', -1, 2),
      C: hatch('#b9bcbf', '#7d8186', 1, 1.2),      // béton (dalle, fondation)
      Bo: hatch('#d9b27a', '#9a6a33', -1, 1.6),    // bois (pontage, solives, armoire)
      W: partage(new THREE.MeshBasicMaterial({ color: 0x2f8cff, toneMapped: false, side: THREE.DoubleSide }))
    };
    /* Matériau propre à une situation : soumis à la coupe et libéré par clear(). */
    R.cm = function (m) { return cmBase(m, cutScen); };

    /* ---------- Construction de base ---------- */
    R.part = function (name, par) {
      var g = new THREE.Group(); g.userData.part = name; (par || root).add(g); parts.push(g); return g;
    };
    R.groupe = function (par) { var g = new THREE.Group(); (par || root).add(g); return g; };
    /* Face de coupe (géométrie plane mise à z = 0) + contour ; visible seulement en vue en coupe. */
    R.secMesh = function (geo, mat, Mx, par, reg) {
      if (Mx) geo.applyMatrix4(Mx);
      var p = geo.attributes.position, k = mat.userData.k || 3, uv = new Float32Array(p.count * 2);
      for (var i = 0; i < p.count; i++) { p.setZ(i, 0); uv[2 * i] = p.getX(i) * k; uv[2 * i + 1] = p.getY(i) * k; }
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      var g = new THREE.Group(); g.add(new THREE.Mesh(geo, mat), new THREE.LineSegments(new THREE.EdgesGeometry(geo, 1), M.secEdge));
      g.visible = R.cut; (par || root).add(g); if (reg !== false) secObjs.push(g); return g;
    };
    R.shapeGeo = function (a) {
      return new THREE.ShapeGeometry(new THREE.Shape(a.map(function (p) { return V2(p[0] !== undefined ? p[0] : p.x, p[1] !== undefined ? p[1] : p.y); })));
    };
    /* Libère un objet (géométries + matériaux non partagés) et le retire de son parent. */
    R.liberer = function (o) {
      if (!o) return;
      o.traverse(function (n) {
        if (n.geometry) n.geometry.dispose();
        var ms = n.material ? (Array.isArray(n.material) ? n.material : [n.material]) : [];
        ms.forEach(function (m) {
          if (m.userData && m.userData.shared) return;
          if (m.map && !(m.map.userData && m.map.userData.shared)) m.map.dispose();
          m.dispose();
        });
      });
      if (o.parent) o.parent.remove(o);
      for (var i = secObjs.length - 1; i >= 0; i--) if (dans(secObjs[i], o)) secObjs.splice(i, 1);
      for (i = parts.length - 1; i >= 0; i--) if (dans(parts[i], o)) parts.splice(i, 1);
      if (sel && dans(sel.g, o)) sel = null;
      R.majOmbres();
    };
    function dans(n, o) { for (; n; n = n.parent) if (n === o) return true; return false; }

    /* ---------- Étiquettes HTML (positions 3D projetées) ---------- */
    /* R.etiquette(texte, [x,y,z], {classe:'dim'|'dim r', visible:()=>bool}) → {e, setTexte, setPos, retirer} */
    R.etiquette = function (texte, p, o) {
      o = o || {};
      var e = document.createElement('div'); e.className = 'lab' + (o.classe ? ' ' + o.classe : ''); e.textContent = texte; e.style.transition = 'opacity .35s'; e.style.opacity = '0'; fig.appendChild(e);
      var c = o.classe || '';
      var l = { e: e, p: V(p[0], p[1], p[2] === undefined ? .9 : p[2]), visible: o.visible, dim: /dim/.test(c), droite: /(^| )r( |$)/.test(c),
        tag: o.tag || (/art3d/.test(c) ? 'article' : /(^| )dn( |$)/.test(c) ? 'dn' : /dim/.test(c) ? 'cotes' : /val/.test(c) ? 'valeurs' : 'noms'),
        prio: /art3d/.test(c) ? 4 : /val/.test(c) ? 3 : /(^| )dn( |$)/.test(c) ? 1 : /dim/.test(c) ? 0 : 2, w: 0, h: 0, lead: null,
        fs0: /art3d/.test(c) ? 17 : /val|(^| )dn( |$)/.test(c) ? 15 : /dim/.test(c) ? 12 : 13, fs: 0, texte: texte };
      l.setTexte = function (t) { if (e.textContent !== t) { e.textContent = t; l.texte = t; l.w = 0; } };
      l.setPos = function (q) { l.p.set(q[0], q[1], q[2] === undefined ? .9 : q[2]); };
      l.retirer = function () { e.remove(); if (l.lead) l.lead.remove(); var i = labels.indexOf(l); if (i >= 0) labels.splice(i, 1); };
      labels.push(l); return l;
    };
    /* ---------- Cotes CAD ---------- */
    var dimG = null, surimp = [];   // surimp : objets 3D liés à un tag d'étiquette (suivent R.filtreEtiquettes)
    function dimGroup() { if (!dimG || !dimG.parent) { dimG = new THREE.Group(); root.add(dimG); } return dimG; }
    R.lierTag = function (obj, tag) { surimp.push({ g: obj, tag: tag }); return obj; };
    /* ligneCote(segments, {tag}) : tag 'cotes' par défaut (masqué pendant l'animation sauf si l'étape le demande) */
    R.ligneCote = function (pts, o) {
      var g = new THREE.BufferGeometry().setFromPoints(pts.map(function (p) { return V(p[0], p[1], .95); }));
      var l = new THREE.LineSegments(g, M.dim); l.renderOrder = 10; dimGroup().add(l); R.lierTag(l, (o && o.tag) || 'cotes'); return l;
    };
    /* Cote linéaire entre a et b ([x,y]), décalée de « decalage » unités perpendiculairement, avec texte. */
    R.cote = function (a, b, texte, o) {
      o = o || {}; var off = o.decalage === undefined ? 1.2 : o.decalage;
      var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy * off, ny = ux * off;
      var A = [a[0] + nx, a[1] + ny], B = [b[0] + nx, b[1] + ny], s = .18, w = .09;
      var nX = -uy * Math.sign(off || 1), nY = ux * Math.sign(off || 1);
      var pts = [a, [A[0] + nX * .25, A[1] + nY * .25], b, [B[0] + nX * .25, B[1] + nY * .25], A, B,
        A, [A[0] + ux * s - uy * w, A[1] + uy * s + ux * w], A, [A[0] + ux * s + uy * w, A[1] + uy * s - ux * w],
        B, [B[0] - ux * s - uy * w, B[1] - uy * s + ux * w], B, [B[0] - ux * s + uy * w, B[1] - uy * s - ux * w]];
      R.ligneCote(pts, { tag: o.tag || 'cotes' });
      var mid = [(A[0] + B[0]) / 2 + nX * .45, (A[1] + B[1]) / 2 + nY * .45];
      return R.etiquette(texte, o.pos || mid, { classe: o.classe || 'dim', visible: o.visible, tag: o.tag || 'cotes' });
    };

    /* ---------- Langage visuel (surimpressions toujours visibles, devant la coupe) ----------
       PAS de flèches d'écoulement : c'est l'eau animée (nappes) et l'air (bulles bleu pâle) qui montrent le sens.
       couleurs : 'eau' rouge (tronçon d'évacuation), 'air' bleu (tronçon de ventilation), 'mal' rouge vif, 'acc' orange Métier+. */
    var COUL = { eau: 0xEB6A22, info: 0xEB6A22, acc: 0xEB6A22, air: 0x1d6fe0, mal: 0xe3141b, ok: 0x1f9d58 };   // rouge = erreur SEULEMENT ; 'eau' = tronçon informatif (orange Métier+)
    function matSurimp(c, op) {
      var m = R.cm(new THREE.MeshBasicMaterial({ color: COUL[c] || c, transparent: true, opacity: op || .9, depthTest: false, toneMapped: false }));
      m.clippingPlanes = []; m.userData.sansCoupe = true; return m;
    }
    var ZS = .05;   // surimpressions sur l'axe des tuyaux (depthTest désactivé : toujours visibles)
    function courbe(pts) { return new THREE.CatmullRomCurve3(pts.map(function (p) { return p.isVector3 ? V(p.x, p.y, (p.z || 0) + ZS) : V(p[0], p[1], (p[2] || 0) + ZS); }), false, 'catmullrom', 0); }   // hors plan : z du point respecté
    /* surligner(points, couleur, {epaisseur, texte, posTexte}) : tracé épais par-dessus un tronçon (« le bras de siphon ») */
    R.surligner = function (pts, c, o) {
      o = o || {}; var g = R.groupe(), cu = courbe(pts);
      var m = new THREE.Mesh(new THREE.TubeGeometry(cu, Math.max(8, pts.length * 6), o.epaisseur || .11, 8, false), matSurimp(c || 'eau', .55)); m.renderOrder = 20; g.add(m);
      var tag = o.tag || 'surlignage'; R.lierTag(g, tag);
      var lab = o.texte ? R.etiquette(o.texte, o.posTexte || (function () { var q = cu.getPoint(.5); return [q.x, q.y + 1.2]; })(), { classe: c === 'ok' ? 'val ok' : c === 'mal' ? 'val mal' : 'val', tag: tag, visible: function () { return !g.userData.cache; } }) : null;
      return { g: g, montrer: function (v) { g.userData.cache = !v; }, lab: lab };
    };
    /* croix([x,y], taille, texte) : gros X rouge barré sur un raccord interdit */
    R.croix = function (p, taille, texte) {
      var g = R.groupe(), t = taille || 2.2, mat = matSurimp('mal', .92);
      [1, -1].forEach(function (s) { var b = new THREE.Mesh(new THREE.BoxGeometry(t * 1.35, t * .16, .05), mat); b.rotation.z = s * Math.PI / 4; b.position.set(p[0], p[1], ZS + .1); b.renderOrder = 22; g.add(b); });
      R.lierTag(g, 'croix');
      if (texte) R.etiquette(texte, [p[0] + t * .8, p[1] - t * .8], { classe: 'val mal', tag: 'croix', visible: function () { return !g.userData.cache; } });
      return { g: g, montrer: function (v) { g.userData.cache = !v; } };
    };
    /* articleScene('2.2.4.3', [x,y]) : « Article 2.2.4.3 » en gros, dans la scène, près de la zone concernée */
    R.articleScene = function (no, p, o) {   // {pointe:true} : ligne de rappel du coin de la vue vers la zone p
      var l = R.etiquette(/^(Tableau|Note|Art)/.test(no) ? no : 'Article ' + no, p, Object.assign({ classe: 'art3d' }, o || {}));
      if (o && o.pointe) l.e.dataset.pointe = '1'; return l; };
    /* diametre('3"', [x,y]) : diamètre écrit sur le tuyau ; aussi pour « Une bague réduite 4" x 3" » */
    R.diametre = function (t, p, o) { return R.etiquette(t, p, Object.assign({ classe: 'dn' }, o || {})); };

    /* ---------- Vues ---------- */
    var VUES = { ensemble: { label: "Vue d'ensemble", cible: [12, 13, 0], zoom: 1 } }, goal = null;
    R.vues = function (v) { VUES = Object.assign({}, v || { ensemble: { label: "Vue d'ensemble", cible: [12, 13, 0], zoom: 1 } }); };
    R.nomsVues = function () { return Object.keys(VUES); };
    R.labelVue = function (n) { return (VUES[n] && VUES[n].label) || (n === 'ensemble' ? "Vue d'ensemble" : n); };
    /* goView('nom' | {cible:[x,y,z], zoom}, instant) */
    /* Vue {boite:[x0,y0,x1,y1], marge} : cible au centre et zoom calculé pour que la boîte (plan z = 0, ±2 en z)
       remplisse la vue, quel que soit le ratio (paysage, TNI, cellulaire portrait). Sinon {cible, zoom}. */
    function cadrer(v) {
      if (v.dessus && v.boite) {   // vue en plan : boite = [x0, z0, x1, z1] à la hauteur v.y, caméra au-dessus
        var bb = v.boite, W0 = fig.clientWidth || 800, H0 = fig.clientHeight || 600, a0 = W0 / Math.max(1, H0), mg = 1 + (v.marge === undefined ? .12 : v.marge);
        var zz = Math.min(FH * a0 / ((bb[2] - bb[0]) * mg), FH / ((bb[3] - bb[1]) * mg)); if (ctl) zz = Math.max(ctl.minZoom, Math.min(ctl.maxZoom, zz));
        return { cible: [(bb[0] + bb[2]) / 2, v.y || 0, (bb[1] + bb[3]) / 2], zoom: zz, dessus: true };
      }
      if (!v.boite) return v;
      var b = v.boite, c = V((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0), dz = v.profondeur === undefined ? 2 : v.profondeur;
      var zA = (v.face ? FACE : ISO).clone(), xA = new THREE.Vector3().crossVectors(V(0, 1, 0), zA).normalize(), yA = new THREE.Vector3().crossVectors(zA, xA);
      var mx = 0, my = 0;
      [b[0], b[2]].forEach(function (x) { [b[1], b[3]].forEach(function (y) { [-dz, dz].forEach(function (z) {
        var d = V(x - c.x, y - c.y, z); mx = Math.max(mx, Math.abs(d.x * xA.x + d.y * xA.y + d.z * xA.z)); my = Math.max(my, Math.abs(d.x * yA.x + d.y * yA.y + d.z * yA.z));
      }); }); });
      var W = fig.clientWidth || 800, H = fig.clientHeight || 600, a = W / Math.max(1, H), m = 1 + (v.marge === undefined ? .12 : v.marge);
      var z = Math.min(FH * a / (2 * mx * m), FH / (2 * my * m));
      if (ctl) z = Math.max(ctl.minZoom, Math.min(ctl.maxZoom, z));
      return { cible: [c.x, c.y, 0], zoom: z, face: v.face };
    }
    var FACE = V(.18, .12, 1).normalize();
    var DESSUS = V(0, 1, .002).normalize();  // vue en plan (orthographique, de haut) : {dessus:true, boite:[x0,z0,x1,z1], y}   // vue de face (perpendiculaire au plan de coupe), légèrement inclinée
    R.goView = function (nom, instant) {
      var v = typeof nom === 'string' ? VUES[nom] : nom; if (!v) return;
      v = cadrer(v);
      var t = V(v.cible[0], v.cible[1], v.cible[2] || 0), p = t.clone().addScaledVector(v.dessus ? DESSUS : v.face ? FACE : ISO, 180);
      if (ctl) ctl.minPolarAngle = 0;
      if (instant || !ctl) { cam.position.copy(p); cam.zoom = v.zoom || 1; cam.updateProjectionMatrix(); if (ctl) { ctl.target.copy(t); ctl.update(); } goal = null; }
      else goal = { p: p, t: t, z: v.zoom || 1 };
    };
    if (ctl) ctl.addEventListener('start', function () { goal = null; });
    R.cadrageEnCours = function () { return !!goal; };

    /* ---------- Coupe / noms ---------- */
    R.setCut = function (on) {
      R.cut = on;
      cutShared.concat(cutScen).forEach(function (m) { if (m.userData.sansCoupe) return; m.clippingPlanes = on ? CUT : []; m.needsUpdate = true; });
      [M.ceram, M.counter].forEach(function (m) { m.transparent = !on; m.opacity = on ? 1 : .45; m.depthWrite = on; m.needsUpdate = true; });
      M.slab.opacity = on ? .3 : .45;
      secObjs.forEach(function (o) { o.visible = on; });
      hooks.forEach(function (h) { if (h.cut) h.cut(on); });
      R.majOmbres();
    };
    R.setLabels = function (on) { R.labels = on; };

    /* ---------- Navigation style visionneuse CAD ----------
       molette / pincement : zoom vers le point visé ; double-clic / double-tap sur une pièce : recentrer et s'approcher ;
       R.utilisateurABouge : vrai dès que l'utilisateur touche la caméra (l'app ne la reprend plus de force). */
    R.utilisateurABouge = false;
    var BORNES = { x0: -400, x1: 400, y0: -200, y1: 300 };   // Atelier 3D : montages plus grands
    function borner() {
      if (!ctl) return;
      var t = ctl.target, cx = Math.max(BORNES.x0, Math.min(BORNES.x1, t.x)), cy = Math.max(BORNES.y0, Math.min(BORNES.y1, t.y)), cz = Math.max(-20, Math.min(20, t.z));
      if (cx !== t.x || cy !== t.y || cz !== t.z) { var d = V(cx - t.x, cy - t.y, cz - t.z); t.add(d); cam.position.add(d); }
    }
    function ndc(clientX, clientY) {
      var r = renderer.domElement.getBoundingClientRect(); return [(clientX - r.left) / r.width * 2 - 1, -(clientY - r.top) / r.height * 2 + 1];
    }
    /* zoomVers([ndcX, ndcY], facteur) : le point sous le curseur reste sous le curseur */
    R.zoomVers = function (n, f) {
      var avant = V(n[0], n[1], 0).unproject(cam);
      cam.zoom = Math.max(ctl.minZoom, Math.min(ctl.maxZoom, cam.zoom * f)); cam.updateProjectionMatrix();
      var apres = V(n[0], n[1], 0).unproject(cam), d = avant.sub(apres);
      cam.position.add(d); ctl.target.add(d); borner(); goal = null; R.utilisateurABouge = true; if (R.onBouge) R.onBouge();
    };
    if (ctl) {
      ctl.addEventListener('start', function () { R.utilisateurABouge = true; if (R.onBouge) R.onBouge(); });
      ctl.addEventListener('change', borner);
      var el = renderer.domElement;
      el.addEventListener('wheel', function (e) { e.preventDefault(); R.zoomVers(ndc(e.clientX, e.clientY), Math.exp(-e.deltaY * (e.deltaMode ? .05 : .0015))); }, { passive: false });
      var pinch = null;
      el.addEventListener('touchstart', function (e) { if (e.touches.length === 2) { var a = e.touches[0], b = e.touches[1]; pinch = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); } }, { passive: true });
      el.addEventListener('touchmove', function (e) {
        if (e.touches.length !== 2 || !pinch) return; var a = e.touches[0], b = e.touches[1], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        if (d > 0) { R.zoomVers(ndc((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2), d / pinch); pinch = d; }
      }, { passive: true });
      el.addEventListener('touchend', function (e) { if (e.touches.length < 2) pinch = null; }, { passive: true });
      el.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    }
    /* Recentrer sur un point (double-clic / double-tap) */
    R.recentrer = function (p, zoom) {
      if (!ctl) return; var off = cam.position.clone().sub(ctl.target);
      goal = { t: p.clone(), p: p.clone().add(off), z: Math.max(cam.zoom, zoom || Math.min(ctl.maxZoom, cam.zoom * 1.8)) };
      R.utilisateurABouge = true; if (R.onBouge) R.onBouge();
    };

    /* ---------- Sélection : cercle rouge + nom québécois complet ---------- */
    var ring = document.createElement('div'), call = document.createElement('div');
    ring.className = 'ring'; call.className = 'call'; fig.appendChild(ring); fig.appendChild(call);
    var sel = null;
    R.ppu = function () { return (fig.clientHeight || 600) / ((cam.top - cam.bottom) / cam.zoom); };
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    R.choisir = function (o) {
      if (!o) { sel = null; return; }
      var sp = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere());
      sel = { g: o, c: sp.center, r: sp.radius }; call.textContent = o.userData.part;
    };
    if (renderer) {
      var ray = new THREE.Raycaster(), mp = new THREE.Vector2(), down = null, lastUp = null;
      renderer.domElement.addEventListener('pointerdown', function (e) { down = [e.clientX, e.clientY]; });
      renderer.domElement.addEventListener('pointerup', function (e) {
        if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 7) return; down = null;
        var r = renderer.domElement.getBoundingClientRect();
        mp.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(mp, cam);
        var h = ray.intersectObjects(parts, true).find(function (h) { return h.object.isMesh && visibleChain(h.object) && (!R.cut || h.point.z < .03); });
        var o = h && h.object; while (o && !o.userData.part) o = o.parent;
        var now = Date.now(), dbl = lastUp && now - lastUp.t < 350 && Math.hypot(e.clientX - lastUp.x, e.clientY - lastUp.y) < 25;
        lastUp = { t: now, x: e.clientX, y: e.clientY };
        if (dbl && h) { R.recentrer(h.point); lastUp = null; return; }
        R.choisir(o || null);
      });
    }
    /* Étiquettes par étape : R.filtreEtiquettes(['noms','valeurs',…] | null). Étiquettes sans tag : 'noms'.
       Tags standard : noms, dn, cotes, valeurs, article ; les situations peuvent en ajouter (o.tag). */
    var filtre = null, protege = null;
    R.filtreEtiquettes = function (f) { filtre = f || null; };
    /* R.proteger([x0,y0,x1,y1] | null) : zone (plan z = 0) qu'aucune étiquette ne doit couvrir (là où se passe le phénomène) */
    R.proteger = function (b) { protege = b || null; };
    /* Placement sans chevauchement : par priorité (article > valeurs > noms > diamètres > cotes), chaque étiquette
       essaie des positions décalées autour de son ancre ; si elle bouge, une ligne de rappel fine la relie à l'ancre.
       Les étiquettes restent dans la vue (portrait compris). */
    /* ================= Placement des étiquettes, style annotation de plan =================
       1) Carte d'occupation : la scène est rendue en silhouette dans une petite cible (≈ 192 px de large), seulement quand
          la caméra, la taille ou le contenu changent (au plus toutes les 120 ms ; sinon toutes les 1,5 s pour l'eau animée).
          Les objets de contexte marqués R.fond(obj) (sol, grille, dalles, murs, décors) ne comptent pas.
       2) Chaque étiquette se pose dans l'espace VIDE autour du dessin (jamais sur la tuyauterie ni les appareils) :
          balayage horizontal (marges gauche/droite, sur la ligne de l'ancre puis décalée d'une ou deux hauteurs) et vertical
          (au-dessus / au-dessous) ; on garde la position la plus proche de l'ancre. Colonnes : les étiquettes d'un même
          côté s'alignent sur un bord commun. Ligne de rappel fine (1 px) avec un point à l'ancre et un coude au plus.
       3) Articles (« Article 2.x ») : coin haut gauche de la vue, empilés ; ligne de rappel seulement si {pointe:true}.
       4) Aucune place : l'étiquette est masquée ; une valeur (.val) passe dans la légende (R.textesMasques()). */
    var OCC_W = 192, occ = { data: null, sat: null, w: 0, h: 0, cle: '', t: 0 }, occRT = null, occBuf = null, occMat = null;
    R.fond = function (o) { if (o) o.userData.fond = true; return o; };
    function majOccupation(W, H) {
      if (!renderer || R.perdu || !W || !H) { occ.data = null; return false; }
      var now = (typeof performance !== 'undefined' ? performance.now() : Date.now());
      var e = cam.matrixWorld.elements, cle = [e[12], e[13], e[14], e[0], e[5], cam.zoom, W, H, root.children.length].map(function (x) { return Math.round(x * 100); }).join(',');
      if (cle === occ.cle && now - occ.t < 1500) return false;
      if (cle !== occ.cle && now - occ.t < 120 && occ.data) return false;
      var OW = OCC_W, OH = Math.max(24, Math.round(OW * H / W));
      if (!occRT || occRT.width !== OW || occRT.height !== OH) { if (occRT) occRT.dispose(); occRT = new THREE.WebGLRenderTarget(OW, OH); occBuf = new Uint8Array(OW * OH * 4); }
      if (!occMat) { occMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }); occMat.userData.shared = true; }   // unique pour toute l'app
      function passe(sansFond) {   // rendu silhouette → table des sommes cumulées de la grille occupée (dilatée)
        var caches = [];
        if (sansFond) root.traverse(function (n) { if (n.userData && n.userData.fond && n.visible) { n.visible = false; caches.push(n); } });
        var cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(), sm = renderer.shadowMap.needsUpdate;
        scene.overrideMaterial = occMat; renderer.shadowMap.needsUpdate = false;
        renderer.setRenderTarget(occRT); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
        renderer.setRenderTarget(null); scene.overrideMaterial = null; renderer.setClearColor(cc, ca); renderer.shadowMap.needsUpdate = sm;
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
      // strict : tout le dessin (décors compris) ; souple : seulement tuyauterie, raccords, appareils (décors ignorés)
      var strict = passe(false), souple = passe(true);
      occ = { data: true, strict: strict, souple: souple, sat: strict, w: OW, h: OH, cle: cle, t: now, W: W, H: H };
      return true;
    }
    function occupe(x0, y0, x1, y1) {   // rectangle écran (px) touche-t-il le dessin ?
      if (!occ.sat) return false;
      var sx = occ.w / occ.W, sy = occ.h / occ.H, OW = occ.w;
      var a = Math.max(0, Math.floor(x0 * sx)), b = Math.min(occ.w, Math.ceil(x1 * sx)), c = Math.max(0, Math.floor(y0 * sy)), e = Math.min(occ.h, Math.ceil(y1 * sy));
      if (b <= a || e <= c) return false;
      var S = occ.sat; return S[e * (OW + 1) + b] - S[c * (OW + 1) + b] - S[e * (OW + 1) + a] + S[c * (OW + 1) + a] > 0;
    }
    R.occupation = function () { return occ; };   // diagnostic / tests
    // lignes de rappel : un seul SVG par-dessus la vue
    var SVGNS = 'http://www.w3.org/2000/svg', svg = null, svgPath = null, svgDots = null;
    function svgInit() {
      if (svg || !document.createElementNS) return;
      svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'rappels');
      Object.assign(svg.style, { position: 'absolute', left: '0', top: '0', width: '100%', height: '100%', pointerEvents: 'none', overflow: 'visible', zIndex: '1' });
      svgPath = document.createElementNS(SVGNS, 'path'); svgPath.setAttribute('fill', 'none'); svgPath.setAttribute('stroke', 'rgba(32,40,54,.75)'); svgPath.setAttribute('stroke-width', '1');
      svgDots = document.createElementNS(SVGNS, 'path'); svgDots.setAttribute('fill', 'rgba(32,40,54,.85)');
      svg.appendChild(svgPath); svg.appendChild(svgDots); fig.appendChild(svg);
    }
    var masques = [], dispo = { cle: '' };
    R.textesMasques = function () { return masques; };
    function place(W, H) {
      var v = V(0, 0), vis = [], etroit = W < 600;
      var k = Math.max(.8, Math.min(1.1, W / 1200)), maxW = Math.round(W * (etroit ? .45 : .32));
      labels.forEach(function (l) {
        v.copy(l.p).project(cam);
        var show = R.labels && v.z < 1 && (!l.visible || l.visible()) && (!filtre || filtre.indexOf(l.tag) >= 0);
        l.ax = (v.x + 1) / 2 * W; l.ay = (1 - v.y) / 2 * H;
        if (show && l.tag !== 'article' && (l.ax < 0 || l.ax > W || l.ay < 0 || l.ay > H)) show = false;   // l'ancre est hors de la vue
        var op = show ? '1' : '0'; if (l.e.style.opacity !== op) l.e.style.opacity = op;
        l.e.style.display = v.z < 1 ? 'block' : 'none';
        if (!show) { l.place = null; return; }
        var fs = etroit ? Math.min(l.fs0 >= 20 ? 14 : 13, Math.round(l.fs0 * k)) : Math.round(l.fs0 * k);
        if (l.fs !== fs) { l.fs = fs; l.e.style.fontSize = fs + 'px'; l.e.style.maxWidth = maxW + 'px'; l.e.style.whiteSpace = 'normal'; l.e.style.width = 'max-content'; l.e.style.textAlign = 'center'; l.w = 0; }
        if (!l.w) { l.w = l.e.offsetWidth || 0; l.h = l.e.offsetHeight || 0; }
        vis.push(l);
      });
      var neuf = majOccupation(W, H);
      var cle = occ.cle + '|' + vis.map(function (l) { return labels.indexOf(l) + ':' + l.w + 'x' + l.h + ':' + Math.round(l.ax) + ',' + Math.round(l.ay); }).join(';') + '|' + (protege || '') + W + 'x' + H;
      if (cle !== dispo.cle || neuf) { dispo.cle = cle; disposer(vis, W, H); }
      // application (positions + rappels)
      svgInit(); var dP = '', dD = '';
      vis.forEach(function (l) {
        var p = l.place; if (!p) { l.e.style.opacity = '0'; return; }
        var cx = l.droite ? p[0] + l.w : p[0] + l.w / 2, cy = p[1] + l.h / 2;
        l.e.style.left = cx + 'px'; l.e.style.top = cy + 'px';
        if (p[2]) { dP += 'M' + p[2].map(function (q) { return q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' L'); var a = p[2][0]; dD += 'M' + (a[0] - 2.2).toFixed(1) + ' ' + a[1].toFixed(1) + ' a2.2 2.2 0 1 0 4.4 0 a2.2 2.2 0 1 0 -4.4 0 '; }
      });
      if (svgPath) { if (svgPath.getAttribute('d') !== dP) svgPath.setAttribute('d', dP); if (svgDots.getAttribute('d') !== dD) svgDots.setAttribute('d', dD); }
    }
    function disposer(vis, W, H) {
      vis.sort(function (a, b) { return b.prio - a.prio || a.ay - b.ay; });
      var pris = [], M = Math.min(28, Math.max(8, Math.min(W, H) * .04)), nouveaux = [], etroit = W < 600;
      var fr = fig.getBoundingClientRect ? fig.getBoundingClientRect() : null;
      if (fr) ['nav3d', 'ralenti', 'gasmsg', 'hint'].forEach(function (cl) {
        var l2 = fig.querySelectorAll ? fig.querySelectorAll('.' + cl) : []; for (var i = 0; i < l2.length; i++) {
          var e2 = l2[i]; if (!e2.offsetWidth || e2.hidden || (e2.style && e2.style.display === 'none')) continue;
          var rb = e2.getBoundingClientRect(); pris.push([rb.left - fr.left - 6, rb.top - fr.top - 6, rb.right - fr.left + 6, rb.bottom - fr.top + 6]); } });
      var pv = V(0, 0);
      if (protege) {
        var xs = [], ys = [];
        [[protege[0], protege[1]], [protege[2], protege[1]], [protege[0], protege[3]], [protege[2], protege[3]]].forEach(function (q) {
          pv.set(q[0], q[1], 0).project(cam); xs.push((pv.x + 1) / 2 * W); ys.push((1 - pv.y) / 2 * H); });
        pris.push([Math.min.apply(null, xs), Math.min.apply(null, ys), Math.max.apply(null, xs), Math.max.apply(null, ys)]);
      }
      var libre = function (x0, y0, w, h) {
        if (x0 < M || y0 < M || x0 + w > W - M || y0 + h > H - M) return false;
        if (pris.some(function (r) { return x0 < r[2] && x0 + w > r[0] && y0 < r[3] && y0 + h > r[1]; })) return false;
        return !occupe(x0 - 3, y0 - 3, x0 + w + 3, y0 + h + 3);
      };
      var colonnes = { g: [], d: [] }, coinY = M + (etroitPastille() ? 30 : 0), coinD = M + 52;
      function etroitPastille() { var r = fig.querySelectorAll ? fig.querySelectorAll('.ralenti') : []; return r.length && r[0].offsetWidth && !r[0].hidden; }
      vis.forEach(function (l) {
        occ.sat = occ.strict; poser(l);                                       // d'abord hors de TOUT le dessin (décors compris)
        if (!l.place && occ.souple && occ.strict && !etroit) { occ.sat = occ.souple; poser(l); occ.sat = occ.strict; }   // cellulaire : pas de repli (texte en légende)   // sinon : au moins hors de la tuyauterie et des appareils
        if (!l.place && l.prio === 3 && l.texte && l.tag !== 'dn') nouveaux.push(l.texte);
      });
      masques = nouveaux;
      function poser(l) {
        var w = l.w, h = l.h; l.place = null; if (!w || !h) { l.place = [l.ax - w / 2, l.ay - h / 2, null]; return; }
        // articles : coin haut gauche, empilés
        if (l.tag === 'article') {   // colonne d'articles : coin haut gauche, puis coin haut droit
          var pt = l.e.dataset && l.e.dataset.pointe === '1' && l.ax > 0 && l.ax < W && l.ay > 0 && l.ay < H;
          for (var y = coinY; y + h < H - M; y += 6) if (libre(M, y, w, h)) {
            coinY = y + h + 6; pris.push([M - 2, y - 2, M + w + 2, y + h + 2]);
            l.place = [M, y, pt ? [[l.ax, l.ay], [M + w + 10, y + h / 2], [M + w, y + h / 2]] : null]; return; }
          for (y = coinD; y + h < H - M; y += 6) if (libre(W - M - w, y, w, h)) {
            coinD = y + h + 6; pris.push([W - M - w - 2, y - 2, W - M + 2, y + h + 2]);
            l.place = [W - M - w, y, pt ? [[l.ax, l.ay], [W - M - w - 10, y + h / 2], [W - M - w, y + h / 2]] : null]; return; }
        }
        var ax = l.ax, ay = l.ay, best = null, cout = 1e9, pas = 6, limite = etroit ? W * .55 : Math.min(420, W * .35);
        var essai = function (x0, y0, c, cote) { if (c < cout && libre(x0, y0, w, h)) { cout = c; best = [x0, y0, cote]; } };
        // sur place (l'ancre est déjà dans le vide)
        essai(ax - (l.droite ? w : w / 2), ay - h / 2, 0, 'c');
        // marges gauche / droite : sur la ligne de l'ancre, puis décalées
        [0, -(h + 6), h + 6, -2 * (h + 6), 2 * (h + 6)].forEach(function (dy, ri) {
          [-1, 1].forEach(function (sd) {
            for (var dx = 14; dx < limite; dx += pas) {
              var x0 = sd < 0 ? ax - dx - w : ax + dx, y0 = ay - h / 2 + dy, c = dx + Math.abs(dy) * .8 + ri * 4;
              if (c >= cout) break;
              if (libre(x0, y0, w, h)) { cout = c; best = [x0, y0, sd < 0 ? 'g' : 'd']; break; }
            }
          });
        });
        // au-dessus / au-dessous
        [-1, 1].forEach(function (sd) {
          for (var dy = 14; dy < limite; dy += pas) {
            var y0 = sd < 0 ? ay - dy - h : ay + dy, x0 = Math.max(M, Math.min(W - M - w, ax - w / 2)), c = dy * 1.2 + Math.abs(x0 + w / 2 - ax) * .5;
            if (c >= cout) break;
            if (libre(x0, y0, w, h)) { cout = c; best = [x0, y0, 'v']; break; }
          }
        });
        if (!best) return;
        // colonnes : aligner le bord intérieur sur une étiquette du même côté déjà posée (si c'est libre)
        if (best[2] === 'g' || best[2] === 'd') {
          var col = colonnes[best[2]], bord = best[2] === 'g' ? best[0] + w : best[0];
          for (var i = 0; i < col.length; i++) if (Math.abs(col[i] - bord) < 48) {
            var nx = best[2] === 'g' ? col[i] - w : col[i]; if (libre(nx, best[1], w, h)) { best[0] = nx; bord = col[i]; } break; }
          if (col.indexOf(bord) < 0) col.push(bord);
        }
        pris.push([best[0] - 3, best[1] - 3, best[0] + w + 3, best[1] + h + 3]);
        // ligne de rappel : ancre → épaule → bord de l'étiquette (un coude au plus)
        var x0 = best[0], y0 = best[1], cy = y0 + h / 2, rappel = null;
        if (best[2] === 'g') rappel = [[ax, ay], [x0 + w + 10, cy], [x0 + w, cy]];
        else if (best[2] === 'd') rappel = [[ax, ay], [x0 - 10, cy], [x0, cy]];
        else if (best[2] === 'v') { var ey = ay < y0 ? y0 : y0 + h, ex = Math.max(x0 + 6, Math.min(x0 + w - 6, ax)); rappel = [[ax, ay], [ex, ey]]; }
        l.place = [x0, y0, rappel];
      }

      if (dimG) dimG.visible = R.labels;
      surimp.forEach(function (o) { var on = (!filtre || filtre.indexOf(o.tag) >= 0) && (!o.g.userData.cache); if (o.g.visible !== on) o.g.visible = on; });
      var on = sel && visibleChain(sel.g);
      ring.style.display = call.style.display = on ? 'block' : 'none';
      if (on) {
        v.copy(sel.c).project(cam);
        var x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, r = Math.max(22, Math.min(150, sel.r * R.ppu() + 8));
        Object.assign(ring.style, { left: x + 'px', top: y + 'px', width: 2 * r + 'px', height: 2 * r + 'px' });
        Object.assign(call.style, { left: Math.min(W - 150, Math.max(150, x)) + 'px', top: Math.max(40, y - r - 6) + 'px' });
      }
    }

    /* ---------- Crochets par image (eau, particules) : {frame(dt), cut(on)} ; retirés par clear() ---------- */
    R.crochet = function (h) { hooks.push(h); return h; };

    /* ---------- Taille, perte de contexte ---------- */
    R.resize = function () {
      var W = fig.clientWidth || 800, H = fig.clientHeight || 600, a = W / Math.max(1, H);
      if (renderer) renderer.setSize(W, H, false);
      Object.assign(cam, { left: -FH * a / 2, right: FH * a / 2, top: FH / 2, bottom: -FH / 2 }); cam.updateProjectionMatrix();
    };
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(R.resize).observe(fig);
    R.resize();
    R.perdu = false;
    if (renderer) renderer.domElement.addEventListener('webglcontextlost', function (e) {
      e.preventDefault(); R.perdu = true; if (opts.onPerte) opts.onPerte();
    });

    /* ---------- Image ---------- */
    R.avancer = function (dt) { hooks.forEach(function (h) { if (h.frame) h.frame(dt); }); };   // sans dessiner (?acc=N)
    R.frame = function (dt) {
      hooks.forEach(function (h) { if (h.frame) h.frame(dt); });
      if (!renderer || R.perdu) return;
      if (goal) {
        cam.position.lerp(goal.p, .1); ctl.target.lerp(goal.t, .1); cam.zoom += (goal.z - cam.zoom) * .1; cam.updateProjectionMatrix();
        if (cam.position.distanceTo(goal.p) < .05 && Math.abs(cam.zoom - goal.z) < .01) goal = null;
      }
      ctl.update();
      renderer.render(scene, cam);
      place(fig.clientWidth, fig.clientHeight);
    };

    /* ---------- Nettoyage complet entre situations ---------- */
    R.clear = function () {
      hooks.forEach(function (h) { if (h.dispose) h.dispose(); });
      hooks.length = 0;
      var enfants = root.children.slice();
      enfants.forEach(function (o) { R.liberer(o); });
      labels.slice().forEach(function (l) { l.retirer(); }); filtre = null; protege = null; surimp.length = 0; masques = []; dispo.cle = ''; occ.cle = ''; occ.data = occ.sat = occ.strict = occ.souple = null;
      if (svgPath) { svgPath.setAttribute('d', ''); svgDots.setAttribute('d', ''); }
      labels.length = 0; secObjs.length = 0; parts.length = 0; cutScen.length = 0;
      dimG = null; sel = null; goal = null;
      ring.style.display = call.style.display = 'none';
      R.vues(null); R.ombres(12, 12, 34);
      if (renderer && renderer.renderLists) renderer.renderLists.dispose();
    };
    R.stats = function () {
      return { enfants: root.children.length, etiquettes: labels.length, coupes: secObjs.length, pieces: parts.length,
        materiaux: cutScen.length, crochets: hooks.length,
        memoire: renderer && renderer.info ? { geometries: renderer.info.memory.geometries, textures: renderer.info.memory.textures } : null };
    };
    return R;
  }

  P.render = Object.freeze({ creer: creer, webglDisponible: webglDisponible });
})(Plomb3D);
