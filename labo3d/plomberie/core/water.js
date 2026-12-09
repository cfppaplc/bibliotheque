/* =====================================================================
   Plomb3D.water — rendu de l'eau, de l'air et des gaz, piloté par un modèle.
   W = Plomb3D.water.creer(R, F)   (les situations reçoivent ctx.water)
   Règle : le rendu LIT l'état du modèle physique ; il ne calcule aucune physique.
   Couleurs : eau turquoise → bleu profond (selon l'épaisseur), air blanc, gaz d'égout vert (#5fc22a), débris brun.
   Tout est créé dans R.root et libéré par R.clear().
   Rendu de l'eau (WebGL) : UN programme de nuanceur partagé (ShaderMaterial r128, compatible avec la coupe) :
   couleur selon l'épaisseur, Fresnel, reflets animés dans le sens de l'écoulement, écume procédurale.
   Sans WebGL (tests), on garde des MeshStandardMaterial simples.
   Continuité : les nappes dont le bout touche le début d'une autre (ou d'un siphon) sont RACCORDÉES
   automatiquement : l'aval reste alimenté tant que l'amont livre de l'eau à son bout ; le petit vide entre
   les deux est comblé ; la queue de vidange suit le trajet jusqu'en bas (option chainer:false pour l'éviter).
   ===================================================================== */
var Plomb3D = (typeof Plomb3D !== 'undefined') ? Plomb3D : {};
(function (P) {
  'use strict';

  /* ---------- Nuanceur de l'eau (un seul programme) ----------
     attributs : aEau = (abscisse le long de l'écoulement (u), abscisse autour du tuyau (u), épaisseur d'eau (u), écume 0..1)
                 aVit = vitesse visuelle d'écoulement (u/s ; 0 = eau immobile qui scintille) */
  var VS = [
    'attribute vec4 aEau;', 'attribute float aVit;',
    'varying vec3 vW; varying vec3 vN; varying vec4 vEau; varying float vVit;',
    '#include <common>', '#include <clipping_planes_pars_vertex>',
    'void main() {',
    '  vec4 wp = modelMatrix * vec4(position, 1.0);',
    '  vW = wp.xyz; vN = mat3(modelMatrix) * normal; vEau = aEau; vVit = aVit;',
    '  vec4 mvPosition = viewMatrix * wp;',
    '  gl_Position = projectionMatrix * mvPosition;',
    '  #include <clipping_planes_vertex>',
    '}'].join('\n');
  /* RÉGLAGE UNIQUE de l'eau : DENSITE_EAU = teinte + opacité (absorption). 0,4 = choix de l'enseignant (très transparente) ; 1 = eau du robinet ;
     0,6 = plus transparente ; 1,6 = plus bleu-vert et plus visible. Essai rapide sans toucher au code : ajouter ?eau=1.4 à l'URL. */
  var DENSITE_EAU = 0.4;   // décision de l'enseignant : eau la plus transparente
  try { var mE = /[?&]eau=([\d.]+)/.exec((typeof location !== 'undefined' && location.search) || ''); if (mE) DENSITE_EAU = Math.max(.2, Math.min(3, parseFloat(mE[1]))); } catch (e) { /* hors navigateur */ }
  var FS = [
    'uniform float uTime; uniform float uAlpha; uniform float uSection; uniform float uDepot; uniform vec3 uTint; uniform float uDens;',
    'varying vec3 vW; varying vec3 vN; varying vec4 vEau; varying float vVit;',
    '#include <common>', '#include <clipping_planes_pars_fragment>',
    'float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
    'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }',
    // vaguelettes étirées dans le sens de l'écoulement
    'float vague(vec2 q) { vec2 p = vec2(q.x * 1.3, q.y * 3.6); return vn(p) * 0.62 + vn(p * 2.4 + 7.3) * 0.38; }',
    'vec3 gvague(vec2 q) { float e = 0.07; float h = vague(q); return vec3((vague(q + vec2(e, 0.0)) - h) / e, (vague(q + vec2(0.0, e)) - h) / e, h); }',
    // caustiques : lignes lumineuses fines qui ondulent
    'float caus(vec2 p) { float a = vn(p), b = vn(p * 1.73 + 4.1); return pow(1.0 - abs(a + b - 1.0), 9.0); }',
    // petites bulles rondes (grille aléatoire) : densité 0..1
    'float bulles(vec2 q, float dens) { vec2 i = floor(q), f = fract(q); float h = h21(i);',
    '  if (h > dens) return 0.0; vec2 c = vec2(h21(i + 3.1), h21(i + 7.7)) * 0.6 + 0.2; float r = 0.10 + 0.16 * h21(i + 5.3);',
    '  float d = length(f - c); float disque = 1.0 - smoothstep(r * 0.75, r, d); float bord = smoothstep(r * 0.45, r * 0.8, d) * disque;',
    '  float refl = 1.0 - smoothstep(0.0, r * 0.45, length(f - c + vec2(r * 0.35, -r * 0.35)));',
    '  return clamp(bord * 0.75 + refl + disque * 0.15, 0.0, 1.0); }',
    'void main() {',
    '  #include <clipping_planes_fragment>',
    '  float d = max(vEau.z, 0.0);',
    '  if (uSection > 0.5) {',   // face coupée = verre d'eau en coupe : transparente, légère teinte, ménisque clair et brillant
    '    float ab = 1.0 - exp(-d * 1.1 * uDens);',
    '    vec3 c = mix(vec3(0.66, 0.90, 0.92), vec3(0.16, 0.50, 0.58), ab);',
    '    vec2 p = vW.xy * 2.3;',
    '    float cs = caus(p + vec2(uTime * 0.35, -uTime * 0.22));',
    '    float a = (0.14 + 0.40 * ab) * min(1.5, uDens) + cs * 0.10 * (1.0 - ab);',
    '    c += vec3(0.30, 0.40, 0.40) * cs * (1.0 - ab);',
    '    float w = max(0.035, fwidth(d) * 2.2);',
    '    float men = 1.0 - smoothstep(w * 0.45, w, d);',                                   // ménisque
    '    float bande = smoothstep(w * 0.8, w * 1.4, d) * (1.0 - smoothstep(w * 1.8, w * 3.2, d));', // liseré foncé juste dessous (contraste sur fond clair)
    '    c = mix(c, vec3(0.05, 0.40, 0.50), bande * 0.85); a = max(a, bande * 0.75);',
    '    c = mix(c, vec3(0.80, 0.99, 1.0), men); a = max(a, men * 0.95);',
    '    gl_FragColor = vec4(c, clamp(a, 0.0, 1.0)); return;',
    '  }',
    '  vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vN + vec3(1e-6)); if (dot(N, V) < 0.0) N = -N;',
    '  float sp = vVit, per = 1.6, t = uTime / per, p0 = fract(t), p1 = fract(t + 0.5), wB = abs(1.0 - 2.0 * p0);',
    '  float agite = step(0.01, sp);',
    '  vec2 q = vEau.xy + vec2(0.0, uTime * 0.03 * (1.0 - agite)); q.x *= 1.0 / (1.0 + sp / 20.0);',   // écoulement rapide : traînées étirées
    '  float spq = sp / (1.0 + sp / 20.0);',
    '  vec2 qa = q - vec2(spq * per * p0, 0.0), qb = q - vec2(spq * per * p1, 0.0) + vec2(0.37, 0.71);',
    '  vec3 gw = mix(gvague(qa), gvague(qb), wB);',
    '  vec3 Tg = normalize(cross(N, abs(N.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), Bt = cross(N, Tg);',
    '  vec3 Np = normalize(N - (Tg * gw.x + Bt * gw.y) * mix(0.10, 0.30, agite));',
    '  if (uDepot > 0.5) { float l = 0.55 + 0.5 * clamp(dot(Np, normalize(vec3(0.35, 0.85, 0.45))), 0.0, 1.0); gl_FragColor = vec4(uTint * l, uAlpha); return; }',
    // absorption (Beer-Lambert) : l'eau mince est presque incolore, l'eau épaisse vire au bleu-vert
    '  float ab = 1.0 - exp(-d * 2.0 * uDens);',
    '  vec3 corps = mix(vec3(0.70, 0.92, 0.90), vec3(0.08, 0.40, 0.46), ab);',
    '  float NdV = clamp(dot(Np, V), 0.0, 1.0), F = 0.02 + 0.98 * pow(1.0 - NdV, 5.0);',
    '  vec3 Rf = reflect(-V, Np);',
    // environnement de studio : dégradé + deux boîtes à lumière (reflets nets)
    '  vec3 env = mix(vec3(0.80, 0.86, 0.90), vec3(0.97, 0.99, 1.0), clamp(Rf.y * 0.6 + 0.5, 0.0, 1.0));',
    '  float bx = smoothstep(0.955, 0.985, dot(Rf, normalize(vec3(0.25, 0.90, 0.35)))) + 0.7 * smoothstep(0.965, 0.99, dot(Rf, normalize(vec3(-0.75, 0.35, 0.55))));',
    '  env += vec3(bx);',
    '  vec3 L = normalize(vec3(0.35, 0.85, 0.45)), H = normalize(L + V); float nh = clamp(dot(Np, H), 0.0, 1.0);',
    '  float spec = pow(nh, 320.0) * 2.2 + pow(nh, 48.0) * 0.18;',
    '  float refr = clamp(length(Np - N) * 2.2, 0.0, 1.0);',   // réfraction simulée : la distorsion assombrit/éclaircit le fond
    '  float cs = caus(vec2(qa.x * 1.6, qa.y * 2.4) + 2.0) * (1.0 - wB) + caus(vec2(qb.x * 1.6, qb.y * 2.4) + 9.0) * wB;',
    '  cs *= mix(0.35, 1.0, agite) * (1.0 - 0.7 * ab);',
    '  vec3 col = corps * (0.80 + 0.25 * clamp(dot(Np, L), 0.0, 1.0)) + vec3(0.75, 0.95, 0.95) * cs * 0.55;',
    '  col = mix(col, env, clamp(F * 1.15, 0.0, 1.0)) + vec3(spec);',
    // écume = petites bulles là où l'eau est agitée
    '  float wE = vEau.w * agite;',
    '  float bu = 0.0; if (wE > 0.02) bu = max(bulles(qa * vec2(5.0, 9.0), wE * 0.75), bulles(qb * vec2(8.0, 14.0) + 11.0, wE * 0.9));',
    '  col = mix(col, vec3(0.97, 1.0, 1.0), bu);',
    '  float a = (0.05 + 0.72 * ab) * uDens + F * 0.65 + spec * 0.9 + cs * 0.28 + refr * 0.10 + bu * 0.85 + wE * 0.10;',
    '  gl_FragColor = vec4(col, clamp(a, 0.0, 1.0) * uAlpha);',
    '}'].join('\n');

  function creer(R, F) {
    var THREE = R.THREE, V = R.V, V2 = R.V2, M = R.mats, S = R.sec;
    var vv = function (p) { return p && p.isVector3 ? p.clone() : V(p[0], p[1], p[2] || 0); };
    var lisse = function (a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

    /* ---------- Matériaux de l'eau ---------- */
    var UD = { value: DENSITE_EAU };
    var GL = !!(R.renderer && R.renderer.capabilities && typeof R.renderer.capabilities.isWebGL2 === 'boolean' && typeof THREE.ShaderMaterial === 'function');   // vrai WebGL seulement (pas les tests)
    var UT = { value: 0 }, enScene = false, noeuds = [], registre = [];   // registre : volumes d'eau vivants (lu par les tests, _etat())
    /* scene() : horloge des reflets (suit le ralenti) et registre des raccords, remis à zéro par R.clear() */
    function scene() {
      if (enScene) return; enScene = true; noeuds = []; registre = [];
      R.crochet({ frame: function (dt) { UT.value += dt || 0; if (UT.value > 600) UT.value -= 600; }, dispose: function () { enScene = false; noeuds = []; registre = []; } });
    }
    /* matEau({alpha, depthWrite, couleur, section}) : matériau propre (soumis à la coupe) ; même programme pour toutes les eaux.
       .color et .opacity restent écrivables (dépôts bruns de s07/s08 : mesh.material.color = …). */
    function matEau(o) {
      o = o || {};
      if (!GL) {
        if (o.section) return S.W;
        return R.cm(new THREE.MeshStandardMaterial({ color: R.C(o.couleur || 0x2a8dff), transparent: true, opacity: o.opacite !== undefined ? o.opacite : .82, roughness: .12, metalness: 0, depthWrite: o.depthWrite !== false }));
      }
      var U = { uTime: UT, uDens: UD, uAlpha: { value: o.alpha !== undefined ? o.alpha : 1 }, uSection: { value: o.section ? 1 : 0 }, uDepot: { value: 0 }, uTint: { value: new THREE.Color(0x6b4423) } };
      var m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, clipping: true, depthWrite: !o.section && o.depthWrite !== false });
      m.extensions = { derivatives: true };
      if (o.section) { m.side = THREE.DoubleSide; m.clippingPlanes = []; m.userData.sansCoupe = true; R.cm(m); m.clippingPlanes = []; }
      else R.cm(m);
      Object.defineProperty(m, 'color', { configurable: true, get: function () { return U.uTint.value; },
        set: function (c) { if (c && c.isColor) U.uTint.value.copy(c).convertLinearToSRGB(); else U.uTint.value.set(c); U.uDepot.value = 1; } });
      Object.defineProperty(m, 'opacity', { configurable: true, get: function () { return U.uAlpha.value; }, set: function (v) { U.uAlpha.value = v; } });
      if (o.couleur) { U.uTint.value.set(o.couleur); U.uDepot.value = 1; }
      return m;
    }
    var secPartage = null;
    function matSection() {   // face coupée de l'eau : un seul matériau partagé (jamais libéré)
      if (!GL) return S.W;
      if (!secPartage) { secPartage = matEau({ section: true }); secPartage.userData.shared = true; }
      return secPartage;
    }
    /* habiller(geo, {prof, vit, ecume, axe}) : ajoute aEau / aVit à une géométrie quelconque (cylindre, tour, disque).
       prof : nombre ou fonction(x, y, z) → épaisseur d'eau (u) ; l'abscisse d'écoulement suit l'axe 'y' (défaut) ou 'x'. */
    function habiller(geo, o) {
      o = o || {}; var p = geo && geo.attributes && geo.attributes.position; if (!p || typeof p.count !== 'number' || !p.count) return geo;
      var n = p.count, a = new Float32Array(n * 4), v = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var x = p.getX(i), y = p.getY(i), z = p.getZ(i);
        a[i * 4] = o.axe === 'x' ? x : y; a[i * 4 + 1] = o.axe === 'x' ? y + z : x + z;
        a[i * 4 + 2] = typeof o.prof === 'function' ? o.prof(x, y, z) : (o.prof !== undefined ? o.prof : .5); a[i * 4 + 3] = o.ecume || 0; v[i] = o.vit || 0;
      }
      geo.setAttribute('aEau', new THREE.BufferAttribute(a, 4)); geo.setAttribute('aVit', new THREE.BufferAttribute(v, 1));
      return geo;
    }
    /* Raccords : un nœud = {debut, fin, r, rFin, amont[], livre(), valDebut(), valFin(), appel, vit}.
       lier(nd, avant, apres) : nd.debut près de la fin d'un nœud existant → amont (et avant(point) comble le vide) ;
       nd.fin près du début d'un nœud existant → nd devient son amont (et apres(point) comble le vide). */
    function lier(nd, avant, apres) {
      scene(); var faitA = false, faitB = false;
      noeuds.forEach(function (m) {
        var tol = Math.max(.6, 1.6 * Math.max(m.rFin || .4, nd.r || .4)), d1 = m.fin.distanceTo(nd.debut);
        if (d1 <= tol && nd.amont.indexOf(m) < 0) { nd.amont.push(m); if (d1 > .02 && !faitA && avant) { avant(m.fin); faitA = true; } }
        var tol2 = Math.max(.6, 1.6 * Math.max(nd.rFin || .4, m.r || .4)), d2 = nd.fin.distanceTo(m.debut);
        if (d2 <= tol2 && m.amont.indexOf(nd) < 0) { m.amont.push(nd); if (d2 > .02 && !faitB && apres) { apres(m.debut); faitB = true; } }
      });
      noeuds.push(nd);
    }
    var alimente = function (nd) { for (var i = 0; i < nd.amont.length; i++) if (nd.amont[i].livre()) return true; return false; };
    var valAmont = function (nd) { var v = 0; nd.amont.forEach(function (m) { if (m.livre()) v = Math.max(v, m.valFin()); }); return v; };
    var valAval = function (nd) { var v = 0; noeuds.forEach(function (m) { if (m.amont.indexOf(nd) >= 0) v = Math.max(v, m.valDebut()); }); return v; };
    var avalAppel = function (nd) { return noeuds.some(function (m) { return m.amont.indexOf(nd) >= 0 && m.appel; }); };

    /* ---------- Chemins (polylignes paramétrées 0..1) ---------- */
    function chemin(pts) {
      var Pp = pts.map(vv), L = [0];
      for (var i = 1; i < Pp.length; i++) L.push(L[i - 1] + Pp[i].distanceTo(Pp[i - 1]));
      var T = L[L.length - 1] || 1;
      return { len: T, at: function (t, o) {
        var d = t * T, i = 1; while (i < L.length - 1 && L[i] < d) i++;
        var f = (d - L[i - 1]) / ((L[i] - L[i - 1]) || 1); return o.copy(Pp[i - 1]).lerp(Pp[i], Math.min(1, f));
      } };
    }

    /* ---------- Particules (eau, air, gaz) ----------
       Rendu WebGL : sprites procéduraux (un programme partagé) :
         - gaz d'égout : volutes de fumée douces vert-jaune pâle, tailles variées, qui ondulent, s'étirent le long du tuyau
           et se dilatent puis se dissipent au bout du chemin (panache qui sort du drain) ;
         - air (blanc, bleu pâle) : petites bulles rondes transparentes avec reflet ;
         - eau : gouttes douces.
       Aucune apparition/disparition d'un coup : fondu à la naissance, fondu au bout du chemin ; vider() fait reculer et
       s'estomper les particules ; remplir() fait avancer un FRONT (densité croissante) au lieu d'un remplissage instantané. */
    var PVS = [
      'attribute vec4 aP; attribute float aAng; uniform float uPx;',
      'varying vec4 vP; varying float vAng;',
      'void main() { vP = aP; vAng = aAng; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;',
      '  gl_PointSize = max(1.0, aP.x * uPx * aP.w); }'].join('\n');
    var PFS = [
      'uniform vec3 uCol; uniform vec3 uCol2; uniform float uKind; uniform float uTime;',
      'varying vec4 vP; varying float vAng;',
      'float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
      'float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y); }',
      'void main() {',
      '  vec2 p = gl_PointCoord * 2.0 - 1.0; p.y = -p.y;',
      '  float c = cos(vAng), s = sin(vAng); vec2 r = vec2(c * p.x + s * p.y, -s * p.x + c * p.y); r.y *= vP.w;',
      '  float d = length(r);',
      '  if (uKind < 0.5) {',        // gaz : volute de fumée
      '    vec2 q = r * 1.6 + vec2(vP.z * 31.0, vP.z * 17.0);',
      '    float n = vn(q + vec2(uTime * 0.45, -uTime * 0.3)) * 0.6 + vn(q * 2.3 - vec2(uTime * 0.35, uTime * 0.5)) * 0.4;',
      '    float a = smoothstep(1.0, 0.05, d + (n - 0.5) * 0.85);',
      '    if (a < 0.01) discard;',
      '    vec3 col = mix(uCol, uCol2, fract(vP.z * 7.13)) * (0.86 + 0.28 * n);',
      '    gl_FragColor = vec4(col, a * vP.y);',
      '  } else if (uKind < 1.5) {',  // bulle : contour fin, reflet
      '    if (d > 1.0) discard;',
      '    float rim = smoothstep(0.48, 0.80, d) * (1.0 - smoothstep(0.90, 1.0, d));',
      '    float hl = 1.0 - smoothstep(0.0, 0.28, length(r - vec2(-0.34, 0.36)));',
      '    vec3 col = mix(uCol, vec3(1.0), hl);',
      '    gl_FragColor = vec4(col, (rim * 0.95 + 0.18 + hl * 0.9) * vP.y);',
      '  } else {',                  // goutte
      '    float a = 1.0 - smoothstep(0.45, 1.0, d); if (a < 0.01) discard;',
      '    gl_FragColor = vec4(mix(uCol, vec3(1.0), (1.0 - smoothstep(0.0, 0.35, length(r - vec2(-0.3, 0.3)))) * 0.6), a * vP.y);',
      '  }',
      '}'].join('\n');
    var dotTex = null;
    function tex() {
      if (dotTex) return dotTex;
      var c = document.createElement('canvas'); c.width = c.height = 32; var g = c.getContext('2d'), gr = g.createRadialGradient(16, 16, 2, 16, 16, 15);
      gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
      dotTex = new THREE.CanvasTexture(c); dotTex.userData = dotTex.userData || {}; dotTex.userData.shared = true; return dotTex;
    }
    /* particules(couleur, taille (u), max) → {spawn(chemin, vitesse u/s, dispersion, t0), vider(), nombre()} — mis à jour à chaque image */
    function particules(color, size, n) {
      scene();
      var c0 = GL ? new THREE.Color(color) : null, genre = 2;     // 0 gaz, 1 bulle (air), 2 goutte
      if (c0) { if (c0.g > c0.r + .15 && c0.g > c0.b + .15) genre = 0; else if (c0.r > .5 && c0.g > .7 && c0.b > .85) genre = 1; }
      var g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), aP = new Float32Array(n * 4), aA = new Float32Array(n);
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setDrawRange(0, 0);
      var m, U = null;
      if (GL) {
        var col = genre === 0 ? [.46, .60, .26] : genre === 1 ? [.29, .66, 1.0] : [c0.r, c0.g, c0.b];   // bulles : contour bleu 0x4aa8ff, visible sur fond blanc
        var col2 = genre === 0 ? [.58, .66, .32] : col;
        U = { uPx: { value: 1 }, uTime: UT, uKind: { value: genre }, uCol: { value: new THREE.Vector3(col[0], col[1], col[2]) }, uCol2: { value: new THREE.Vector3(col2[0], col2[1], col2[2]) } };
        m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false });
        g.setAttribute('aP', new THREE.BufferAttribute(aP, 4)); g.setAttribute('aAng', new THREE.BufferAttribute(aA, 1));
      } else m = new THREE.PointsMaterial({ color: color, size: 1, map: tex(), transparent: true, depthWrite: false, toneMapped: false });
      var pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 2; R.root.add(pts);
      var it = [], tmp = V(0, 0), tmp2 = V(0, 0), DUR_MORT = .9;
      var f = {
        spawn: function (path, speed, j, t0, delai) {
          if (it.length < n) it.push({ path: path, t: t0 || 0, s: speed * (.85 + Math.random() * .3), o: V((Math.random() - .5) * j, (Math.random() - .5) * j, (Math.random() - .5) * j),
            j: j || 0, graine: Math.random(), taille: genre === 0 ? .65 + Math.random() * .85 : genre === 1 ? .55 + Math.random() * .7 : 1, age: 0, delai: delai || 0, mort: -1 });
        },
        /* vider(immediat) : les particules reculent et s'estompent (≈ 0,9 s) ; immediat = vrai : tout retirer d'un coup */
        vider: function (immediat) {
          if (immediat || !GL) { it.length = 0; return; }
          it.forEach(function (q) { if (q.mort < 0) { q.mort = 0; q.s = -Math.abs(q.s) * .6; } });
        },
        nombre: function () { return it.length; }, _genre: genre
      };
      R.crochet({ frame: function (dt) {
        dt = dt || 0;
        for (var i = it.length - 1; i >= 0; i--) {
          var q = it[i];
          if (q.delai > 0) { q.delai -= dt; continue; }
          q.age += dt; q.t += q.s * (genre === 0 ? 1 + .5 * Math.sin(q.age * 2.3 + q.graine * 6.3) : 1) * dt / q.path.len;   // gaz : ±50 % sur 2–3 s
          if (q.mort >= 0) q.mort += dt;
          if (q.t >= 1 || q.t < 0 || q.mort > DUR_MORT) it.splice(i, 1);
        }
        var ppu = R.ppu(), camI = R.cam ? R.cam.matrixWorldInverse : null;
        it.forEach(function (q, i) {
          q.path.at(Math.max(0, Math.min(1, q.t)), tmp);
          var a = 0, ang = 0, et = 1, taille = size * q.taille;
          if (GL) {
            var fin = lisse(.82, 1, q.t);                                        // bout du chemin : panache qui se dilate et se dissipe
            a = q.delai > 0 ? 0 : lisse(0, .45, q.age) * (1 - fin) * (q.mort >= 0 ? 1 - lisse(0, DUR_MORT, q.mort) : 1);
            if (genre === 0) {
              // étirement le long du tuyau (dans le sens du chemin, à l'écran)
              q.path.at(Math.max(0, Math.min(1, q.t + .02)), tmp2); tmp2.sub(tmp);
              if (camI && tmp2.lengthSq() > 1e-8) { tmp2.normalize().transformDirection(camI); ang = Math.atan2(tmp2.y, tmp2.x); et = 1 + .7 * (1 - fin) * Math.min(1, Math.hypot(tmp2.x, tmp2.y) * 1.2); }
              var w = q.j * .45 * (1 + 1.6 * fin), ph = q.age * 1.3 + q.graine * 6.3;   // ondulation / tourbillon
              tmp.x += q.o.x * (1 + 1.5 * fin) + Math.sin(ph) * w; tmp.y += q.o.y * (1 + 1.5 * fin) + Math.cos(ph * .8 + 1.7) * w; tmp.z += q.o.z + Math.sin(ph * .6 + 3.1) * w;
              taille *= 1.6 * (1 + lisse(0, 1, q.age / 3)) * (1 + 1.4 * fin); a *= .25;   // volutes larges qui se chevauchent   // brume lente et diffuse (≤ 0,25 par volute)
            } else {
              tmp.add(q.o); if (genre === 1) { tmp.x += Math.sin(q.age * 5 + q.graine * 9) * .04; a *= .95; }
            }
          } else tmp.add(q.o);
          pos[i * 3] = tmp.x; pos[i * 3 + 1] = tmp.y; pos[i * 3 + 2] = tmp.z;
          aP[i * 4] = taille; aP[i * 4 + 1] = a; aP[i * 4 + 2] = q.graine; aP[i * 4 + 3] = et; aA[i] = ang;
        });
        g.setDrawRange(0, it.length); g.attributes.position.needsUpdate = true;
        if (GL) { g.attributes.aP.needsUpdate = true; g.attributes.aAng.needsUpdate = true; U.uPx.value = ppu * (R.renderer.getPixelRatio ? R.renderer.getPixelRatio() : 1); }
        else m.size = size * ppu;
      } });
      return f;
    }
    var fluxCache = null;
    /* flux() → {eau, air, gaz} : trois systèmes standard (créés une fois par situation) */
    function flux() {
      if (fluxCache && fluxCache.root === R.root && fluxCache.alive()) return fluxCache;
      var h = R.crochet({ dispose: function () { fluxCache = null; } });
      fluxCache = { root: R.root, eau: particules(0x3aa0ff, .34, 300), air: particules(0xffffff, .28, 300), airV: particules(0x9fd3ff, .34, 300), bulle: particules(0xffffff, .5, 200), gaz: particules(0x5fc22a, .6, 320),
        alive: function () { return true; }, _h: h };
      return fluxCache;
    }
    /* emettre(flux, clé, débit /s, dt, chemin, vitesse, dispersion) — accumulateur par clé.
       Débit en rampe (≈ 1,2 s) quand une émission (re)commence : jamais de bouffée d'un coup. */
    var acc = {}, rampe = {}, image = 0;
    R.crochet({ frame: function () { image++; } });
    /* remplir(flux, chemin, nombre, vitesse, dispersion, durée) : le gaz qui occupe déjà le réseau ARRIVE comme un front
       qui progresse le long du chemin (densité croissante sur ≈ 1,6 s), au lieu d'apparaître partout d'un coup. */
    function remplir(f, path, nb, sp, j, duree) {
      var D = duree === undefined ? 1.6 : duree; if (f._genre === 0) nb = Math.min(nb, 50);   // gaz : 30–60 volutes (PHYSIQUE_VISUELLE §2.9)
      for (var i = 0; i < nb; i++) { var t0 = Math.random(); f.spawn(path, sp, j, t0, GL ? t0 * D + Math.random() * .25 : 0); }
    }
    function emettre(f, key, rate, dt, path, sp, j) {
      var r = rampe[key]; if (!r || image - r.image > 2) r = rampe[key] = { t: 0, image: image }; r.image = image; r.t += dt || 0;
      acc[key] = (acc[key] || 0) + rate * dt * (.12 + .88 * lisse(0, 1.2, r.t)); while (acc[key] >= 1) { acc[key]--; f.spawn(path, sp, j); }
    }
    R.crochet({ dispose: function () { acc = {}; rampe = {}; } });


    /* ---------- Eau dans un siphon (deux niveaux : entrée / sortie, en mm au-dessus du dip) ----------
       eauSiphon(siphonHandle, {aboutHaut, rTuyauAbout, creux}) → {maj(hInMm, hOutMm), niveauFlaque, mmToY, creux, vide()}
       Surface libre HORIZONTALE exacte : chaque anneau du tuyau est coupé au niveau d'eau (les points au-dessus sont
       ramenés sur le plan du niveau). Branche d'entrée (avant le creux du U) au niveau hIn, branche de sortie à hOut.
       Garde nulle (h = 0) : il ne reste qu'une flaque au creux du U, SOUS le dip (creux = 0,8 × rayon) → le passage
       d'air entre la branche d'entrée et la branche de sortie devient visible ; il est teinté orange pâle en coupe.
       Écoulement À TRAVERS le siphon (automatique, par les raccords) : quand une nappe en amont (tuyau d'about) livre
       de l'eau, une nappe descend dans la branche d'entrée jusqu'à la surface (écume à l'impact) ; le U plein déborde
       aussitôt au déversoir : la surface de sortie monte de l'épaisseur du ruban et l'eau passe sans trou jusqu'au bras.
       Transitions douces : les niveaux affichés suivent ceux du modèle sans saut (≈ 0,04 s, l'oscillation à 1,5 Hz reste) ; la teinte orange du passage
       ouvert apparaît et s'efface en fondu.
       SIPHON NOYÉ (bouchon en aval, eau qui remonte) : option niveauAval = fonction() → y (u) de l'eau imposée en aval
       (ou null), ou 3e argument de maj(hIn, hOut, yAval). Si ce niveau dépasse le déversoir, le U est plein jusqu'à ce
       niveau (deux branches, couronne, coude de sortie), sans vide d'air, et l'eau continue dans le tuyau d'about
       jusqu'à ce niveau (aboutHaut le plafonne s'il est donné). */
    function eauSiphon(s, o) {
      o = o || {}; scene();
      var NA = 180, A = s.curve.getSpacedPoints(NA), n = A.length, LOW = 0, Pp = s.P, rw = Pp.ri - .012, NS = 22, per = NS + 1;
      // creux du U = premier minimum local (siphon en S : la descente après la couronne est plus basse)
      while (LOW < n - 1 && A[LOW + 1].y <= A[LOW].y + 1e-6) LOW++;
      var CRETE = n - 1, hm = LOW; for (var i0 = LOW; i0 < n; i0++) { if (A[i0].y > A[hm].y) hm = i0; if (A[hm].y - A[i0].y > Pp.ri) { CRETE = hm; break; } }
      var T = A.map(function (c, k) { var a = A[Math.max(0, k - 1)], b = A[Math.min(n - 1, k + 1)]; return V(b.x - a.x, b.y - a.y, 0).normalize(); });
      var ARC = [0]; for (var i1 = 1; i1 < n; i1++) ARC.push(ARC[i1 - 1] + A[i1].distanceTo(A[i1 - 1]));
      var mmToY = function (h) { return s.dipY + h * (s.weirY - s.dipY) / s.gardeMm; };
      var creux = o.creux === undefined ? .8 * rw : o.creux, yFlaque = s.dipY - creux;
      var niv = function (h) { return h > .3 ? Math.min(mmToY(h), s.weirY) : yFlaque + (s.dipY - yFlaque) * Math.max(0, h) / .3; };
      /* 9 déc. : niveau de la branche d'ENTRÉE. Contre-pression (s13, s17) ou oscillation du U : l'eau poussée par l'aval MONTE
         dans la branche d'entrée au-dessus du déversoir (hIn > garde pendant que hOut < garde). Avant, ce niveau était plafonné
         au déversoir : « l'eau recule et monte vers la grille » ne se voyait pas (la sortie baissait, l'entrée ne montait pas).
         Pendant une vidange (hOut = garde, le U déborde, ou une nappe d'amont est alimentée), rien ne change : c'est la nappe
         d'entrée qui montre l'eau. */
      var nivIn = function (hIn, hOut) {
        var y = niv(hIn); if (!(hIn > s.gardeMm) || !(hOut < s.gardeMm)) return y;
        if (nd.amont.some(function (a) { return a.eff || a.livre(); })) return y;   // une vidange arrive par l'amont : c'est sa nappe qui montre l'eau
        var k = Math.min(1, (s.gardeMm - hOut) / 3), plafond = o.aboutHaut || A[0].y;
        return y + k * Math.max(0, Math.min(mmToY(hIn), plafond) - s.weirY);
      };
      // 3D : anneaux coupés au niveau
      var pos = new Float32Array(n * per * 3), aE = new Float32Array(n * per * 4), aV = new Float32Array(n * per), idx = [];
      for (var k = 0; k < n - 1; k++) for (var q = 0; q < NS; q++) { var a0 = k * per + q, b0 = a0 + per; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
      geo.setAttribute('aEau', new THREE.BufferAttribute(aE, 4)); geo.setAttribute('aVit', new THREE.BufferAttribute(aV, 1));
      var mat = GL ? matEau({}) : R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x1f8fff), roughness: .15, transparent: true, opacity: .9 }));
      var mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;
      // coupe : eau (bleu) et vide d'air (orange pâle), polygones découpés par y ≤ niveau / y ≥ niveau
      var MAXV = n * 12 * 3, spos = new Float32Array(MAXV), sE = new Float32Array(MAXV / 3 * 4), sV = new Float32Array(MAXV / 3), vpos = new Float32Array(MAXV);
      var sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3));
      sgeo.setAttribute('aEau', new THREE.BufferAttribute(sE, 4)); sgeo.setAttribute('aVit', new THREE.BufferAttribute(sV, 1));
      var vgeo = new THREE.BufferGeometry(); vgeo.setAttribute('position', new THREE.BufferAttribute(vpos, 3));
      var smesh = new THREE.Mesh(sgeo, matSection()); smesh.renderOrder = 3; smesh.frustumCulled = false;
      var vmat = R.cm(new THREE.MeshBasicMaterial({ color: 0xEB6A22, transparent: true, opacity: .3, toneMapped: false, depthWrite: false })); vmat.clippingPlanes = []; vmat.userData.sansCoupe = true;   // dans le plan de coupe : jamais coupé
      var vmesh = new THREE.Mesh(vgeo, vmat); vmesh.renderOrder = 3; vmesh.frustumCulled = false; vmesh.visible = false;
      var g = R.groupe(); g.add(mesh, smesh, vmesh); smesh.visible = R.cut;
      var about = null, aboutKey = '', key = '', vide = false, lastH = null, hS = null, yAval = null, yAvalS = null, vAlpha = 0, vCible = 0;
      var dessin = { type: 'siphon', x: A[0].x, dipY: s.dipY, weirY: s.weirY, yIn: null, yOut: null };   // niveaux réellement dessinés (tests)
      var yAvalCible = function () { var y = typeof o.niveauAval === 'function' ? o.niveauAval() : yAval; return typeof y === 'number' && isFinite(y) ? y : null; };

      /* ---------- Écoulement à travers le siphon (raccords) ---------- */
      var hFlow = 0, entree = 0, yI = 0, vIn = .5;
      var nd = { debut: A[0].clone(), fin: A[n - 1].clone(), r: Pp.ri, rFin: Pp.ri, amont: [], vit: 6, appel: false };
      var inPts = [], outPts = []; for (var i2 = 0; i2 <= LOW; i2 += 3) inPts.push(A[i2]); if (inPts[inPts.length - 1] !== A[LOW]) inPts.push(A[LOW]);
      var inArc = [0]; for (i2 = 1; i2 < inPts.length; i2++) inArc.push(inArc[i2 - 1] + inPts[i2].distanceTo(inPts[i2 - 1]));
      var inL = inArc[inArc.length - 1] || 1;
      var yAt = function (s2) { var d = s2 * inL, j = 1; while (j < inArc.length - 1 && inArc[j] < d) j++; var f = (d - inArc[j - 1]) / ((inArc[j] - inArc[j - 1]) || 1); return inPts[j - 1].y + (inPts[j].y - inPts[j - 1].y) * Math.min(1, f); };
      var sSurf = function () { for (var j = 0; j < inPts.length; j++) if (inPts[j].y <= yI) return inArc[j] / inL; return 1; };
      var inN = inPts.length > 2 ? nappe(inPts, Pp.ri, { vitesse: 6, pas: .15, _amont: nd.amont,
        ecume: function (s2) { var dy = yAt(s2) - yI; return dy < 1 && dy > -.5 ? .95 * (1 - Math.abs(dy)) : 0; } }) : null;
      var fIn = function (s2) { return inN.dans(s2) && yAt(s2) > yI - .45 * rw ? vIn : 0; };
      var outN = null;
      if (CRETE < n - 1) { for (i2 = CRETE; i2 < n; i2 += 3) outPts.push(A[i2]); if (outPts[outPts.length - 1] !== A[n - 1]) outPts.push(A[n - 1]); if (outPts.length > 1) outN = nappe(outPts, Pp.ri, { vitesse: 6, pas: .15, _amont: [] }); }
      nd.livre = function () { return hFlow > .03 * rw || (!!outN && outN.livre()); };
      nd.valFin = function () { return outN ? outN._nd.valFin() : Math.min(1, hFlow / (2 * rw)); };
      nd.valDebut = function () { return inN ? inN._nd.valDebut() : 0; };
      lier(nd, null, null);
      R.crochet({ frame: function (dt) {
        if (!lastH) return; dt = dt || 0;
        // niveaux affichés : interpolation continue vers le modèle (aucun saut d'une image à l'autre)
        var kk = 1 - Math.exp(-dt / .04);   // ≤ 0,05 s : l'oscillation du U à 1,5 Hz (m.f0Hz) reste visible
        hS[0] += (lastH[0] - hS[0]) * kk; hS[1] += (lastH[1] - hS[1]) * kk;
        var ya = yAvalCible(); if (ya === null) yAvalS = null; else yAvalS = yAvalS === null ? ya : yAvalS + (ya - yAvalS) * kk;
        vAlpha += (vCible - vAlpha) * (1 - Math.exp(-dt / .35)); vmat.opacity = .3 * vAlpha; vmesh.visible = vAlpha > .02 && R.cut;
        yI = nivIn(hS[0], hS[1]); var va = valAmont(nd); if (va > 0) vIn = Math.max(.15, Math.min(1, va));
        if (inN) { inN.couler(false, dt); inN.maj(fIn, dt); }
        var fedIn = inN ? inN._nd.eff : alimente(nd), livreIn = inN ? inN.dans(sSurf()) : fedIn;
        var plein = hS[1] >= s.gardeMm - 1.5 || (yAvalS !== null && yAvalS > s.weirY);            // U plein jusqu'au déversoir : il déborde aussitôt (eau incompressible)
        /* 9 déc. : le siphon ne laisse passer l'eau que s'il est PLEIN (il déborde au déversoir). Avant, « || livreIn » : dès qu'un
           filet arrivait dans un siphon à moitié vide (fin de vidange après une perte de garde), l'eau ressortait déjà côté bras
           et le niveau de sortie était dessiné plus haut que celui du modèle, alors que ce filet ne fait que remplir le U. */
        var actif = plein && (fedIn || avalAppel(nd) || livreIn), vAv = valAval(nd);
        var cible = actif ? 2 * rw * Math.max(.08, Math.min(.85, vAv || .25)) : 0;
        hFlow += (cible - hFlow) * (1 - Math.exp(-dt / .3)); if (cible === 0 && hFlow < .006) hFlow = 0;
        entree += ((fedIn || livreIn ? 1 : 0) - entree) * (1 - Math.exp(-dt / .25)); if (entree < .02) entree = 0;
        if (outN) { outN.couler(actif, dt); outN.maj(function (s2) { return outN.dans(s2) ? Math.max(.12, vAv || .3) : 0; }, dt); }
        construire();
      } });

      function clip(poly, Y, dessous) {   // Sutherland–Hodgman sur y = Y
        var out = [];
        for (var i = 0; i < poly.length; i++) {
          var P0 = poly[i], P1 = poly[(i + 1) % poly.length], in0 = dessous ? P0[1] <= Y : P0[1] >= Y, in1 = dessous ? P1[1] <= Y : P1[1] >= Y;
          if (in0) out.push(P0);
          if (in0 !== in1) { var t = (Y - P0[1]) / (P1[1] - P0[1]); out.push([P0[0] + (P1[0] - P0[0]) * t, Y]); }
        }
        return out;
      }
      function maj(hIn, hOut, yAv) {
        lastH = [hIn, hOut]; if (arguments.length > 2) yAval = yAv;
        if (!hS) { hS = [hIn, hOut]; var y0 = yAvalCible(); yAvalS = y0; }
        construire();
      }
      function construire() {
        var hIn = hS[0], hOut = hS[1], yN = yAvalS !== null && yAvalS > s.weirY ? yAvalS : null;
        var k2 = Math.round(hIn * 8) + '/' + Math.round(hOut * 8) + '/' + R.cut + '/' + Math.round(hFlow * 80) + '/' + Math.round(entree * 8) + '/' + (yN === null ? '' : Math.round(yN * 40)); if (k2 === key) return; key = k2;
        var yIn = nivIn(hIn, hOut), yO = niv(hOut) + hFlow;
        if (yN !== null) { yIn = Math.max(yIn, yN); yO = Math.max(yO, yN); }   // siphon noyé : vases communicants
        dessin.yIn = yIn; dessin.yOut = yO;
        var lev = function (i) { return i <= LOW ? yIn : yO; };
        var vit = entree > .05 || hFlow > 0 ? 1.6 : 0, ecO = Math.min(1, hFlow / (.3 * rw)) * .4;
        vide = hIn <= .3 || hOut <= .3;
        // anneaux 3D
        var wetA = LOW, wetB = LOW, wet = [];
        for (var i = 0; i < n; i++) {
          var c = A[i], t = T[i], nx = -t.y, ny = t.x, L = lev(i), base = i * per * 3, lowY = 1e9;
          for (var q = 0; q <= NS; q++) {
            var ph = q / NS * Math.PI * 2, cx = Math.cos(ph) * rw, cz = Math.sin(ph) * rw, x = c.x + nx * cx, y = c.y + ny * cx, ia = (i * per + q) * 4, haut = y > L;
            lowY = Math.min(lowY, y); pos[base + q * 3] = x; pos[base + q * 3 + 1] = Math.min(y, L); pos[base + q * 3 + 2] = cz;
            aE[ia] = ARC[i]; aE[ia + 1] = ph * rw; aE[ia + 2] = haut ? .9 : Math.max(.15, L - y);
            aE[ia + 3] = haut && c.y > L - 1.6 * rw ? (i <= LOW ? entree * .85 : ecO) : 0; aV[i * per + q] = vit;
          }
          wet[i] = lowY < L - .005 && (i <= CRETE || yN !== null);
        }
        while (wetA > 0 && wet[wetA - 1]) wetA--; while (wetB < n - 1 && wet[wetB + 1]) wetB++;
        for (i = 0; i < n; i++) if (i < wetA || i > wetB) { var src = (i < wetA ? wetA : wetB) * per * 3; for (q = 0; q < per * 3; q++) pos[i * per * 3 + q] = pos[src + q]; }
        geo.attributes.position.needsUpdate = true; geo.attributes.aEau.needsUpdate = true; geo.attributes.aVit.needsUpdate = true; geo.computeVertexNormals();
        // coupe
        var ns = 0, nv = 0, push = function (arr, poly, cnt) { for (var j = 1; j < poly.length - 1; j++) [poly[0], poly[j], poly[j + 1]].forEach(function (p) { arr[cnt++] = p[0]; arr[cnt++] = p[1]; arr[cnt++] = .003; }); return cnt; };
        for (i = 0; i < n - 1; i++) {
          var a = A[i], b = A[i + 1], ta = T[i], tb = T[i + 1];
          var quad = [[a.x - ta.y * rw, a.y + ta.x * rw], [b.x - tb.y * rw, b.y + tb.x * rw], [b.x + tb.y * rw, b.y - tb.x * rw], [a.x + ta.y * rw, a.y - ta.x * rw]];
          var Lq = Math.min(lev(i), lev(i + 1));
          if (i >= wetA && i <= wetB) {
            var w = clip(quad, Lq, true);
            if (w.length > 2 && ns < MAXV - 30) { var ns0 = ns; ns = push(spos, w, ns); for (var j2 = ns0 / 3; j2 < ns / 3; j2++) { sE[j2 * 4] = ARC[i]; sE[j2 * 4 + 2] = Math.max(0, Lq - spos[j2 * 3 + 1]); } }
          }
          if (vide && i < CRETE && nv < MAXV - 30) { var d = clip(quad, Lq, false); if (d.length > 2) nv = push(vpos, d, nv); }
        }
        if (!vide) nv = -1;   // passage refermé : on garde le dernier tracé, il s'efface en fondu
        sgeo.setDrawRange(0, ns / 3); sgeo.attributes.position.needsUpdate = true; sgeo.attributes.aEau.needsUpdate = true;
        if (nv >= 0) { vgeo.setDrawRange(0, nv / 3); vgeo.attributes.position.needsUpdate = true; }
        vCible = vide && hIn <= .3 && hOut <= .3 ? 1 : 0; if (!GL) { vAlpha = vCible; vmesh.visible = !!vCible && R.cut; } smesh.visible = R.cut;
        // niveau d'entrée monté dans le tuyau d'about (contre-pression)
        var TOP = A[0].y, ak = yIn > TOP ? Math.round(yIn * 20) + '/' + R.cut : '';
        if (ak !== aboutKey) {
          aboutKey = ak; if (about) { R.liberer(about); about = null; }
          if (ak && (o.aboutHaut || yN !== null)) {
            var top = o.aboutHaut ? Math.min(yIn, o.aboutHaut) : yIn, rt = (o.rTuyauAbout || F.spec('tub1-1/4').ri) - .01, x0 = A[0].x; about = R.groupe(g);
            var cyl = new THREE.Mesh(habiller(new THREE.CylinderGeometry(rt, rt, top - TOP, 16, 1, true), { prof: .5 }), GL ? matEau({}) : M.water); cyl.position.set(x0, (top + TOP) / 2, 0); about.add(cyl);
            var sc = R.secMesh(habiller(R.shapeGeo([[x0 - rt, TOP], [x0 + rt, TOP], [x0 + rt, top], [x0 - rt, top]]), { prof: function (x, y) { return top - y; } }), matSection(), null, about, false); sc.visible = R.cut;
          }
        }
      }
      R.crochet({ cut: function () { key = ''; aboutKey = '-'; } });
      registre.push(dessin);
      return { maj: maj, mmToY: mmToY, niveauFlaque: yFlaque, creux: creux, vide: function () { return vide; } };
    }

    /* ---------- Bouchon d'eau à pleine section dans un bras (effet piston) ----------
       bouchonBras(a, b, dn) → {maj(fraction 0..1, liberation bool)} ; a = côté siphon, b = arrivée d'air */
    function bouchonBras(a, b, dn) {
      var Pp = F.spec(dn), A = vv(a), B = vv(b), d = B.clone().sub(A), L = d.length(); d.normalize();
      var m0 = M.waterT; if (GL) { scene(); m0 = matEau({}); m0.clippingPlanes = []; m0.userData.sansCoupe = true; }
      var mesh = new THREE.Mesh(habiller(new THREE.CylinderGeometry(Pp.ri - .02, Pp.ri - .02, 1, 20), { prof: 2 * Pp.ri, vit: 3, ecume: .12 }), m0);
      mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d); mesh.visible = false; R.root.add(mesh);
      return { maj: function (frac, lib) {
        mesh.visible = frac > .02; if (!mesh.visible) return;
        var len = Math.max(.02, L * frac), s0 = lib ? L - len : 0;
        mesh.scale.y = len; mesh.position.copy(A).addScaledVector(d, s0 + len / 2);
      }, setFin: function (b2) { B = vv(b2); d = B.clone().sub(A); L = d.length(); d.normalize(); mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d); } };
    }

    /* ---------- Eau dans la vasque d'un lavabo ----------
       vasque(lavaboHandle, {aboutBas}) → {maj(fraction 0..1, vortex 0..1)}
       vortex (m.vortex, PHYSIQUE_VISUELLE §2.1) : creux conique centré sur la bonde (profondeur = vortex × eau restante),
       surface qui tourne (0,5 tr/s au bord → 3 tr/s près de l'axe) ; au-delà de 0,6 : noyau d'air (filet blanc) qui
       descend dans le tuyau d'about jusqu'à aboutBas (u). */
    function vasque(lav, ov) {
      scene(); ov = ov || {};
      var x = lav.x, y0 = lav.fondY, inn = lav.inn, lvlPlane = new THREE.Plane(V(0, -1, 0), y0 + .05);
      var bw = GL ? matEau({ alpha: .95 }) : R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b8cff), transparent: true, opacity: .75, roughness: .1 }));
      bw.clippingPlanes = R.cut ? [lvlPlane, R.CUT[0]] : [lvlPlane];
      var bd = GL ? matEau({ alpha: .95 }) : R.cm(new THREE.MeshStandardMaterial({ color: R.C(0x2b8cff), transparent: true, opacity: .75, roughness: .1 }));
      var g = R.groupe(); g.visible = false;
      var lat = new THREE.LatheGeometry([V2(0, y0 + .02)].concat(inn.map(function (p) { return V2(p[0] - .03, p[1] + .01); }), [V2(0, y0 + 2.41)]), 48);
      lat.translate(x, 0, 0); g.add(new THREE.Mesh(habiller(lat, { prof: .45, vit: .4 }), bw));
      var dgeo = habiller(new THREE.RingGeometry(.002, 1, 48, 12).rotateX(-Math.PI / 2), { prof: .55, vit: .3, axe: 'x' }), disk = new THREE.Mesh(dgeo, bd); g.add(disk);
      var dp = dgeo.attributes.position, dE = dgeo.attributes.aEau, dV = dgeo.attributes.aVit, vxLast = -1, radLast = -1;
      // noyau d'air du tourbillon dans le tuyau d'about
      var yBonde = y0 + .02, coeur = null, Lab = ov.aboutBas !== undefined ? yBonde - ov.aboutBas : 3;
      if (Lab > .1) {
        var cm = R.cm(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false, toneMapped: false }));
        coeur = new THREE.Mesh(new THREE.CylinderGeometry(.07, .05, 1, 10, 1, true), cm); coeur.renderOrder = 3; coeur.visible = false; g.add(coeur);
      }
      function tourbillon(lvl, rad, vx) {
        if (!dp || typeof dp.count !== 'number' || !dE || !GL) return;
        if (Math.abs(vx - vxLast) < .01 && Math.abs(rad - radLast) < .01) return; vxLast = vx; radLast = rad;
        var prof = vx * (lvl - yBonde), rc = Math.min(1.2, rad * .45);
        for (var i = 0; i < dp.count; i++) {
          var lx = dp.getX(i), lz = dp.getZ(i), rl = Math.sqrt(lx * lx + lz * lz), rwd = rl * rad, th = Math.atan2(lz, lx);
          dp.setY(i, vx > .01 ? -prof * Math.pow(Math.max(0, 1 - rwd / rc), 1.6) : 0);
          var om = Math.min(3, .5 * rad / Math.max(.05, rwd)) * Math.PI * 2;      // tr/s → rad/s
          dE.setX(i, vx > .01 ? th * Math.max(.3, rwd) : lx * rad); dE.setY(i, vx > .01 ? rwd : lz * rad);
          dE.setW(i, vx > .5 ? .5 * vx * Math.max(0, 1 - rwd / rc) : 0); dV.setX(i, vx > .01 ? om * rwd * vx : .3);
        }
        dp.needsUpdate = dE.needsUpdate = dV.needsUpdate = true; dgeo.computeVertexNormals();
      }
      var rIn = function (y) { return .45 + 3 * Math.sin(Math.acos(Math.max(-1, Math.min(1, 1 - (y - y0) / 2.4)))); };
      var cap = null, last = -1;
      function maj(frac, vortex) {
        var vx = Math.max(0, Math.min(1, vortex || 0));
        if (coeur) {
          var lc = vx > .6 ? (vx - .6) / .4 * Lab : 0; coeur.visible = lc > .05 && frac > .002;
          if (coeur.visible) { coeur.scale.y = lc; coeur.position.set(x, yBonde - lc / 2, 0); }
        }
        var lvl = y0 + .05 + frac * 1.9; g.visible = frac > .01 || (!!coeur && coeur.visible);
        if (frac > .01) tourbillon(lvl, rIn(lvl) - .03, vx);
        disk.visible = frac > .01;
        if (!(frac > .01) || Math.abs(lvl - last) < .01) return; last = lvl;
        lvlPlane.constant = lvl; disk.position.set(x, lvl, 0); disk.scale.set(rIn(lvl) - .03, 1, rIn(lvl) - .03);
        if (cap) { R.liberer(cap); cap = null; }
        var r = inn.filter(function (p) { return p[1] < lvl; }).map(function (p) { return [p[0] - .03, p[1] + .01]; }); r.push([rIn(lvl) - .03, lvl]);
        cap = R.secMesh(habiller(R.shapeGeo(r.map(function (p) { return [x + p[0], p[1]]; }).concat(r.slice().reverse().map(function (p) { return [x - p[0], p[1]]; }))), { prof: function (px, py) { return lvl - py; } }), matSection(), null, g, false);
        cap.visible = R.cut;
      }
      R.crochet({ cut: function (on) { bw.clippingPlanes = on ? [lvlPlane, R.CUT[0]] : [lvlPlane]; bw.needsUpdate = true; if (cap) cap.visible = on; last = -1; } });
      return { maj: maj };
    }

    /* ---------- Filet / eau stagnante dans un tuyau en pente ----------
       filet(a, b, dn) → {maj(remplissage 0..1)} : couche d'eau au fond du tuyau (h/D). */
    function filet(a, b, dn) {
      scene();
      var Pp = F.spec(dn), A = vv(a), B = vv(b), d = B.clone().sub(A), L = d.length(); d.normalize();
      var nrm = V(-d.y, d.x, 0); if (nrm.y < 0) nrm.negate();               // normale « vers le haut » dans le plan
      var g = R.groupe(), mesh = new THREE.Mesh(habiller(new THREE.CylinderGeometry(1, 1, L, 20, 1), { prof: .3 }), GL ? matEau({}) : M.water);
      mesh.quaternion.setFromUnitVectors(V(0, 1, 0), d); g.add(mesh); g.visible = false;
      var sec = null, last = -1, ri = Pp.ri - .015;
      function maj(f) {
        f = Math.max(0, Math.min(1, f)); g.visible = f > .01; if (!g.visible || Math.abs(f - last) < .02) return; last = f;
        var h = 2 * ri * f, c = A.clone().add(B).multiplyScalar(.5).addScaledVector(nrm, -ri + h / 2);
        mesh.position.copy(c); mesh.scale.set(h / 2, 1, ri);       // x local = perpendiculaire dans le plan
        if (sec) { R.liberer(sec); sec = null; }
        var a0 = A.clone().addScaledVector(nrm, -ri), b0 = B.clone().addScaledVector(nrm, -ri), a1 = a0.clone().addScaledVector(nrm, h), b1 = b0.clone().addScaledVector(nrm, h);
        sec = R.secMesh(habiller(R.shapeGeo([a0, b0, b1, a1]), { prof: function (px, py) { return Math.max(0, (a1.x - px) * nrm.x + (a1.y - py) * nrm.y); } }), matSection(), null, g, false); sec.visible = R.cut;
      }
      R.crochet({ cut: function (on) { if (sec) sec.visible = on; } });
      return { maj: maj };
    }

    /* ---------- Obstruction (cheveux, graisse, papier) ---------- obstruction(p, dir, dn) → {g, retirer()} */
    function obstruction(p, dir, dn, o) {
      o = o || {}; var Pp = F.spec(dn), g = R.part(o.nom || 'Bouchon dans le tuyau (graisse, cheveux, papier)'), d = vv(dir).normalize();
      var m = new THREE.Mesh(new THREE.SphereGeometry(Pp.ri * .97, 16, 12), M.debris); m.scale.set(1, 1.6, 1);
      m.position.copy(vv(p)); m.quaternion.setFromUnitVectors(V(0, 1, 0), d); g.add(m);
      return { g: g, retirer: function () { R.liberer(g); } };
    }

    /* ---------- Eau dans un réservoir vertical (siphon à tambour, à cloche) ----------
       niveauCylindre({x, rayon, yBas}) → {maj(yNiveau)} */
    function niveauCylindre(o) {
      scene();
      var g = R.groupe(), mesh = new THREE.Mesh(habiller(new THREE.CylinderGeometry(o.rayon, o.rayon, 1, 32), { prof: .8 }), GL ? matEau({}) : M.water); g.add(mesh);
      var sec = null, last = null;
      function maj(y) {
        var h = Math.max(.01, y - o.yBas); if (last !== null && Math.abs(y - last) < .01) return; last = y;
        mesh.scale.y = h; mesh.position.set(o.x, o.yBas + h / 2, 0);
        if (sec) { R.liberer(sec); sec = null; }
        sec = R.secMesh(habiller(R.shapeGeo([[o.x - o.rayon, o.yBas], [o.x + o.rayon, o.yBas], [o.x + o.rayon, y], [o.x - o.rayon, y]]), { prof: function (px, py) { return y - py; } }), matSection(), null, g, false); sec.visible = R.cut;
      }
      R.crochet({ cut: function (on) { if (sec) sec.visible = on; } });
      return { maj: maj };
    }

    /* ---------- Nappe d'eau continue le long d'un parcours de tuyaux ----------
       nappe(points, rayons, {pas, segments, vitesse, calme, couleur, opacite, chainer, ecume}) → {maj(f, dt, {calme}), couler(actif, dt), fenetre(), dans(s), livre(), longueur, mesh}
       points : ligne centrale (tuyaux ET raccords : coudes, tés) ; rayons : nombre ou tableau (rayon INTÉRIEUR par point).
       Forme de chaque anneau selon l'orientation du tuyau (passage progressif, sans torsion : repère transporté le long du trajet) :
         - presque vertical : écoulement ANNULAIRE, film collé à la paroi, noyau d'air au centre ;
         - en pente : écoulement à SURFACE LIBRE, segment de cercle au fond, hauteur = f × diamètre ;
         - f ≥ 0,999 : pleine section (seulement quand le modèle le dit : piston, ressaut).
       f(s) → 0..1 (s = position 0..1 le long du parcours) ; 0 = sec.
       couler(actif, dt) : fenêtres d'eau. Le FRONT avance tant que l'eau est dans le tuyau (même après l'arrêt) ;
       la QUEUE (fin de vidange) part du haut, s'amincit et descend jusqu'au bout : l'eau ne disparaît jamais au milieu.
       Raccords automatiques (chainer, défaut vrai) : la nappe reste alimentée tant qu'une nappe (ou un siphon) en amont livre de l'eau.
       ecume : fonction(s) → 0..1 (écume ajoutée) ; facultatif. La face coupée (plan z = 0) est dessinée en bleu profond. */
    function nappe(pts0, rayons, o) {
      o = o || {}; scene();
      var pas = o.pas || .2, NS = o.segments || 14, P = pts0.map(vv), rr = typeof rayons === 'number' ? P.map(function () { return rayons; }) : rayons.slice(0, P.length);
      while (rr.length < P.length) rr.push(rr[rr.length - 1]);
      var Lorig = 0; for (var i = 1; i < P.length; i++) Lorig += P[i].distanceTo(P[i - 1]); Lorig = Lorig || 1;
      var vit = o.vitesse || 4;
      var nd = { debut: P[0].clone(), fin: P[P.length - 1].clone(), r: rr[0], rFin: rr[rr.length - 1], amont: o._amont || [], vit: vit, appel: false, eff: false };
      var preD = 0;
      if (o.chainer !== false && !o._amont) lier(nd, function (pt) { preD = pt.distanceTo(P[0]); P.unshift(pt.clone()); rr.unshift(rr[0]); },
        function (pt) { P.push(pt.clone()); rr.push(rr[rr.length - 1]); });
      // échantillonnage régulier (anneaux) sur le trajet prolongé ; SC = position s de l'appelant (0..1 sur le trajet d'origine)
      var acc = [0];
      for (i = 1; i < P.length; i++) acc.push(acc[i - 1] + P[i].distanceTo(P[i - 1]));
      var Lx = acc[acc.length - 1] || 1, n = Math.max(2, Math.ceil(Lx / pas) + 1), C = [], RA = [], D = [], SC = [];
      for (var k = 0; k < n; k++) {
        var d = Lx * k / (n - 1), j = 1; while (j < P.length - 1 && acc[j] < d) j++;
        var f0 = (d - acc[j - 1]) / ((acc[j] - acc[j - 1]) || 1); C.push(P[j - 1].clone().lerp(P[j], f0)); RA.push(rr[j - 1] + (rr[j] - rr[j - 1]) * f0);
        D.push(d); SC.push(Math.max(0, Math.min(1, (d - preD) / Lorig)));
      }
      var k0 = 0, k1 = n - 1; while (k0 < n - 1 && D[k0] < preD - 1e-6) k0++; while (k1 > 0 && D[k1] > preD + Lorig + 1e-6) k1--;
      // repère 3D par anneau : t (tangente), dn (« vers le bas » perpendiculaire à t), sd (côté).
      // dn = gravité projetée ; près de la verticale, dn est TRANSPORTÉ depuis l'anneau voisin (aucune torsion aux coudes).
      var T = [], DN = [], SD = [], DANS_PLAN = [], HZ = [], g = V(0, -1, 0);
      for (k = 0; k < n; k++) {
        var a = C[Math.max(0, k - 1)], b = C[Math.min(n - 1, k + 1)];
        T.push(V(b.x - a.x, b.y - a.y, (b.z || 0) - (a.z || 0)).normalize());
        var t = T[k], dn = g.clone().addScaledVector(t, -g.dot(t));
        DN.push(dn.length() > .25 ? dn.normalize() : null);
        HZ.push(1 - lisse(.6, .92, Math.abs(t.y)));
      }
      var transp = function (prev, t) { var x = prev.clone().addScaledVector(t, -prev.dot(t)); return x.length() > 1e-3 ? x.normalize() : null; };
      for (k = 1; k < n; k++) if (!DN[k] && DN[k - 1]) DN[k] = transp(DN[k - 1], T[k]);
      for (k = n - 2; k >= 0; k--) if (!DN[k] && DN[k + 1]) DN[k] = transp(DN[k + 1], T[k]);
      for (k = 0; k < n; k++) {
        if (!DN[k]) { var tt = T[k], x0 = V(-tt.y, tt.x, 0); DN[k] = x0.length() > 1e-3 ? x0.normalize() : V(1, 0, 0); }
        SD.push(new THREE.Vector3().crossVectors(T[k], DN[k]).normalize());
        DANS_PLAN.push(Math.abs(C[k].z || 0) < .05 && Math.abs(T[k].z) < .05);
      }
      var verticaux = T.filter(function (t) { return Math.abs(t.y) > .7; }).length / n;
      /* Changements de direction (PHYSIQUE_VISUELLE §2.5) :
         PLAQ : vertical → horizontal (coude du pied) : nappe plaquée sur la paroi EXTÉRIEURE (force centrifuge) ;
         JET  : horizontal → vertical (té sanitaire) : le jet frappe la paroi OPPOSÉE ; film asymétrique sur 1,5 D. */
      var PLAQ = new Float32Array(n), PLAQB = new Float32Array(n), JET = new Float32Array(n), JETB = new Float32Array(n);
      var angDans = function (v, k) { return Math.atan2(v.dot(SD[k]), v.dot(DN[k])); };
      for (k = 1; k < n - 1; k++) {
        var dT = T[k + 1].clone().sub(T[k - 1]), cb = 1 - T[k - 1].dot(T[k + 1]);
        if (cb > .004 && Math.abs(T[k - 1].y) > Math.abs(T[k + 1].y) + .02) { PLAQ[k] = lisse(.004, .05, cb); PLAQB[k] = angDans(dT.negate().normalize(), k); }
      }
      for (k = 1; k < n; k++) {
        if (Math.abs(T[k].y) > .7 && Math.abs(T[k - 1].y) <= .7) {
          var kh = k - 1; while (kh > 0 && Math.abs(T[kh].y) > .5) kh--;
          var hdir = T[kh].clone(), Ljet = 3 * RA[k];
          for (var kk = k; kk < n && D[kk] - D[k] < Ljet; kk++) {
            var hv = hdir.clone().addScaledVector(T[kk], -hdir.dot(T[kk])); if (hv.length() < 1e-3) continue;
            JET[kk] = Math.max(JET[kk], 1 - (D[kk] - D[k]) / Ljet); JETB[kk] = angDans(hv.normalize(), kk);
          }
        }
      }
      var per = NS + 1, pos = new Float32Array(n * per * 3), aE = new Float32Array(n * per * 4), aV = new Float32Array(n * per), idx = [];
      for (k = 0; k < n - 1; k++) for (var q = 0; q < NS; q++) { var A = k * per + q, B = A + per; idx.push(A, B, A + 1, B, B + 1, A + 1); }
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
      geo.setAttribute('aEau', new THREE.BufferAttribute(aE, 4)); geo.setAttribute('aVit', new THREE.BufferAttribute(aV, 1));
      // colonne (surtout verticale) : film translucide (le noyau d'air se voit) ; l'opacité vient surtout de l'épaisseur (nuanceur)
      var op = o.opacite !== undefined ? o.opacite : verticaux > .5 ? .16 : .82;
      var mat = matEau({ opacite: op, alpha: o.opacite !== undefined ? Math.min(1, o.opacite / .82) : 1, depthWrite: GL ? verticaux <= .5 : op > .5, couleur: o.couleur });
      var mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 1;
      var spos = new Float32Array(n * 4 * 3), sE = new Float32Array(n * 4 * 4), sV = new Float32Array(n * 4), sidx = [];
      for (k = 0; k < n - 1; k++) [0, 2].forEach(function (b) { var A = k * 4 + b, B = A + 4; sidx.push(A, B, A + 1, B, B + 1, A + 1); });
      var sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(spos, 3)); sgeo.setIndex(sidx);
      sgeo.setAttribute('aEau', new THREE.BufferAttribute(sE, 4)); sgeo.setAttribute('aVit', new THREE.BufferAttribute(sV, 1));
      var smat = matSection(); if (o.couleur) { smat = R.cm(new THREE.MeshBasicMaterial({ color: o.couleur, toneMapped: false, side: THREE.DoubleSide })); smat.clippingPlanes = []; smat.userData.sansCoupe = true; }
      var smesh = new THREE.Mesh(sgeo, smat); smesh.frustumCulled = false; smesh.renderOrder = 2; smesh.visible = R.cut;
      var grp = R.groupe(); grp.add(mesh, smesh); grp.visible = false;
      R.crochet({ cut: function (on) { smesh.visible = on; } });

      /* fenêtres d'eau (coordonnées s de l'appelant) : [{a, b, ouvert}] ; la plus récente à la fin */
      var segs = [], fen = { a: 0, b: 0 }, phase = 0, pilote = false, horsT = 0;
      /* couler(actif, dt, vitesseUs) : vitesseUs (facultatif) = vitesse RÉELLE du front en u/s (physics.vitesseVisuelle) */
      function couler(actif, dt, vitesseUs) {
        if (vitesseUs > 0) { vit = vitesseUs; nd.vit = vit; }
        pilote = true; dt = dt || 0; nd.appel = !!actif;
        var eff = !!actif || alimente(nd); nd.eff = eff;
        horsT = eff ? 0 : horsT + dt;
        var der = segs[segs.length - 1], ouvert = eff || (horsT < .15 && der && der.ouvert);   // anti-clignotement (≤ 0,15 s)
        if (ouvert && !(der && der.ouvert)) { der = { a: 0, b: 0, ouvert: true }; segs.push(der); }
        if (!ouvert && der && der.ouvert) der.ouvert = false;
        var ds = vit * dt / Lorig;
        for (var i = segs.length - 1; i >= 0; i--) {
          var sg = segs[i]; sg.b = Math.min(1, sg.b + ds);
          if (!sg.ouvert) { sg.a = Math.min(sg.b, sg.a + ds); if (sg.a >= sg.b - 1e-6) segs.splice(i, 1); }
        }
        fen.a = segs.length ? segs[0].a : 0; fen.b = 0; segs.forEach(function (sg) { fen.a = Math.min(fen.a, sg.a); fen.b = Math.max(fen.b, sg.b); });
      }
      function segDe(s) { for (var i = 0; i < segs.length; i++) if (s >= segs[i].a - 1e-9 && s <= segs[i].b + 1e-9) return segs[i]; return null; }
      function dans(s) { return !!segDe(s) && fen.b > 0; }
      nd.livre = function () { return segs.some(function (sg) { return sg.b >= 1 - 1e-6 && sg.a < 1 - 1e-6; }); };
      var VAL = new Float32Array(n), FO = new Float32Array(n), FO2 = new Float32Array(n), CALME = [];
      nd.valDebut = function () { return VAL[k0]; }; nd.valFin = function () { return VAL[k1]; };
      var Lq = Math.min(1.5, .3 * Lorig), Lf = Math.min(.5, .2 * Lorig);

      /* maj(f, dt, {calme}) : calme = true ou fonction(s) → vrai : eau immobile (pas de vaguelettes, scintillement seulement) */
      /* maj(f, dt, {calme, vit, film}) : vit = u/s par anneau (nombre ou fonction(s)) ; film = épaisseur du film annulaire
         en fraction du rayon (nombre ou fonction(s), ex. physics.filmColonne().epaisseurSurRayon × 1,5 ; borné 0,06–0,25). */
      function maj(f, dt, opt) {
        opt = opt || {}; phase += (dt || 0) * 7;
        var vitF = opt.vit, filmF = opt.film;
        var calme = opt.calme !== undefined ? opt.calme : o.calme, any = false, k, q;
        // 1) valeurs par anneau (modèle) + amincissement de la queue et nez arrondi du front
        for (k = 0; k < n; k++) {
          var s2 = SC[k], v = f ? f(s2) : 0, fo = 0; if (!(v > .003)) v = 0;
          CALME[k] = typeof calme === 'function' ? !!calme(s2) : !!calme;
          if (v > 0 && pilote) {
            var sg = segDe(s2);
            if (sg) {
              if (!sg.ouvert && sg.a > 1e-6 && v < .999) v *= .1 + .9 * lisse(0, Lq, (s2 - sg.a) * Lorig);
              if (sg.b < 1 - 1e-6) { var dB = (sg.b - s2) * Lorig; if (v < .999) v *= .4 + .6 * lisse(0, Lf, dB); fo += 1 - lisse(0, Lf * 1.8, dB); }
            }
          }
          VAL[k] = v; FO[k] = fo;
        }
        // 2) écume : front, coudes et tés, ressaut (saut de remplissage), pleine section, chute dans la colonne
        for (k = 0; k < n; k++) {
          if (!(VAL[k] > 0) || CALME[k]) { FO2[k] = 0; continue; }
          var km = Math.max(0, k - 1), kp = Math.min(n - 1, k + 1), fo2 = FO[k];
          fo2 += .9 * lisse(.015, .2, 1 - T[km].dot(T[kp]));
          fo2 += 1.1 * lisse(.12, .45, Math.abs(VAL[kp] - VAL[km]));
          if ((VAL[k] >= .999) !== (VAL[kp] >= .999) || (VAL[k] >= .999) !== (VAL[km] >= .999)) fo2 += .8;
          fo2 += .18 * (1 - HZ[k]) + .7 * JET[k] * (1 - JET[k]) * 4 * .5;
          if (o.ecume) fo2 += o.ecume(SC[k]) || 0;
          FO2[k] = Math.min(1, fo2);
        }
        for (k = 0; k < n; k++) FO[k] = Math.min(1, .25 * FO2[Math.max(0, k - 1)] + .5 * FO2[k] + .25 * FO2[Math.min(n - 1, k + 1)]);
        // 3) géométrie
        for (k = 0; k < n; k++) {
          var c = C[k], dn = DN[k], sd = SD[k], val = VAL[k], cz = c.z || 0, base = k * per * 3, sb = k * 12, hz = HZ[k];
          if (!(val > 0)) {
            for (q = 0; q <= NS; q++) { pos[base + q * 3] = c.x; pos[base + q * 3 + 1] = c.y; pos[base + q * 3 + 2] = cz; aE[(k * per + q) * 4 + 2] = 0; }
            for (q = 0; q < 4; q++) { spos[sb + q * 3] = c.x; spos[sb + q * 3 + 1] = c.y; spos[sb + q * 3 + 2] = cz; }
            continue;
          }
          any = true;
          var wave = CALME[k] ? 0 : Math.sin(D[k] * 3.2 - phase), rw = RA[k] - .012, plein = val >= .999;
          var fr = filmF === undefined ? .06 + .08 * Math.min(1, val) : (typeof filmF === 'function' ? filmF(SC[k]) : filmF);
          var eA = rw * Math.max(.06, Math.min(.25, fr)) * (1 + .3 * wave), pk = plein || CALME[k] ? 0 : PLAQ[k], jw = plein ? 0 : JET[k];
          var e = plein ? 0 : (1 - hz) * eA * (1 - pk), r2 = rw - e;
          var hP = Math.max(.02, Math.min(2 * rw, val * 2 * rw * (1 + .12 * wave))), hEff = plein ? 2.4 * rw : hz * hP + (1 - hz) * 2.4 * rw;
          if (pk > 0) hEff = hEff * (1 - pk) + Math.max(2 * eA, hz * hP) * pk;
          var lim = rw - hEff, bassin = lim > -r2, demi = bassin ? Math.sqrt(Math.max(0, r2 * r2 - lim * lim)) : 0;
          var vis = CALME[k] ? 0 : Math.min(34, vitF === undefined ? vit * (.7 + .5 * Math.min(1, val)) : (typeof vitF === 'function' ? vitF(SC[k]) : vitF));
          var bt = pk * PLAQB[k], cb2 = Math.cos(bt), sb2 = Math.sin(bt);
          for (q = 0; q <= NS; q++) {
            var ph = q / NS * Math.PI * 2, rq = r2, coupe = false;
            if (jw > 0 && e > 0) rq = rw - e * Math.max(.3, Math.min(3, 1 + 2 * jw * Math.cos(ph - JETB[k])));   // jet du té : film asymétrique
            var u0 = Math.cos(ph) * rq, w0 = Math.sin(ph) * rq, u = u0 * cb2 + w0 * sb2, w = -u0 * sb2 + w0 * cb2;  // repère tourné vers la paroi extérieure (coude)
            if (bassin && u < lim) { w = w * demi / rq; u = lim; coupe = true; }
            var wR = w; u0 = u * cb2 - w * sb2; w = u * sb2 + w * cb2; var uR = u; u = u0;
            pos[base + q * 3] = c.x + dn.x * u + sd.x * w; pos[base + q * 3 + 1] = c.y + dn.y * u + sd.y * w; pos[base + q * 3 + 2] = cz + dn.z * u + sd.z * w;
            var ia = (k * per + q) * 4, prof = plein ? 2 * rw : coupe ? Math.sqrt(Math.max(0, rw * rw - wR * wR)) - lim : bassin ? Math.max(e, uR - lim) : rw - rq;
            aE[ia] = D[k]; aE[ia + 1] = ph * rw; aE[ia + 2] = Math.max(.004, prof);
            aE[ia + 3] = Math.min(1, FO[k] + (coupe && !CALME[k] && demi > 1e-3 ? .55 * lisse(.72, 1, Math.abs(wR) / demi) : 0));   // bords de la nappe
            aV[k * per + q] = vis;
          }
          // face coupée (plan z = 0 seulement) : bandes le long de dn ; épaisseur (pour la couleur) mesurée depuis la surface
          if (DANS_PLAN[k]) {
            var L1, L2 = null, p1, p2 = 0;
            if (plein) { L1 = [rw, -rw]; p1 = 2 * rw; }
            else { L1 = [rw, bassin ? Math.min(lim, r2) : r2]; p1 = bassin ? Math.max(e, rw - lim) : e; if (e > .002 && !(bassin && lim <= -r2)) { L2 = [-rw, -r2]; p2 = e; } }
            if (!L2) L2 = [L1[0], L1[0]];
            var Ls = [L1[0], L1[1], L2[0], L2[1]], Ps = [p1, plein ? 2 * rw : 0, p2, 0];
            for (q = 0; q < 4; q++) {
              spos[sb + q * 3] = c.x + dn.x * Ls[q]; spos[sb + q * 3 + 1] = c.y + dn.y * Ls[q]; spos[sb + q * 3 + 2] = .002;
              sE[(k * 4 + q) * 4] = D[k]; sE[(k * 4 + q) * 4 + 2] = Ps[q];
            }
          } else for (q = 0; q < 4; q++) { spos[sb + q * 3] = c.x; spos[sb + q * 3 + 1] = c.y; spos[sb + q * 3 + 2] = cz; }
        }
        grp.visible = any;
        if (any) {
          geo.attributes.position.needsUpdate = true; geo.attributes.aEau.needsUpdate = true; geo.attributes.aVit.needsUpdate = true; geo.computeVertexNormals();
          sgeo.attributes.position.needsUpdate = true; sgeo.attributes.aEau.needsUpdate = true; geo.computeBoundingSphere && geo.computeBoundingSphere();
        }
      }
      /* tests : valeur réellement dessinée (après fenêtres, queue et front) à la position s de l'appelant */
      registre.push({ type: 'nappe', debut: nd.debut, fin: nd.fin, longueur: Lorig, fenetre: function () { return fen; }, amont: nd.amont,
        val: function (s) { var k = k0; while (k < k1 && SC[k] < s) k++; return VAL[k]; } });
      return { maj: maj, couler: couler, fenetre: function () { return fen; }, dans: dans, livre: nd.livre, longueur: Lorig, mesh: mesh, _nd: nd };
    }

    return Object.freeze({ remplir: remplir, nappe: nappe, chemin: chemin, particules: particules, flux: flux, emettre: emettre, eauSiphon: eauSiphon,
      bouchonBras: bouchonBras, vasque: vasque, filet: filet, obstruction: obstruction, niveauCylindre: niveauCylindre,
      _etat: function () { return registre.slice(); } });   // _… : tests seulement
  }

  P.water = Object.freeze({ creer: creer });
})(Plomb3D);
