/* =====================================================================
   Chauffage3D.marche — brûleur « en marche » : ventilateur et accouplement
   qui tournent, jet pulvérisé du gicleur (cône creux), étincelle entre les
   électrodes (allumage continu), flamme animée par shader.
   Séquence : 0 s moteur → 0,6 s électrovanne ouverte + étincelle → 1,2 s flamme
   → 3,5 s la cellule voit la flamme : le contrôle primaire (R8184G) reste en marche ;
   l'étincelle continue tant que le moteur tourne. Bouton rouge et voyant du contrôle :
   position normale (mod.relais.bouton / voyant / course servent à une future panne de flamme).
   ===================================================================== */
var Chauffage3D = (typeof Chauffage3D !== 'undefined') ? Chauffage3D : {};
(function (C3) {
  'use strict';

  var NOISE = [
    'float h3(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }',
    'float n3(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);',
    ' return mix(mix(mix(h3(i), h3(i + vec3(1,0,0)), f.x), mix(h3(i + vec3(0,1,0)), h3(i + vec3(1,1,0)), f.x), f.y),',
    '            mix(mix(h3(i + vec3(0,0,1)), h3(i + vec3(1,0,1)), f.x), mix(h3(i + vec3(0,1,1)), h3(i + vec3(1,1,1)), f.x), f.y), f.z); }',
    'float fbm(vec3 p){ return 0.55 * n3(p) + 0.3 * n3(p * 2.03) + 0.15 * n3(p * 4.1); }'
  ].join('\n');

  function creer(E, mod) {
    var T = E.THREE, V = E.V, rp = mod.repere, PI = Math.PI;
    var grp = new T.Group(); grp.visible = false; E.scene.add(grp);
    var plans = function () { return E.coupe ? [E.PLANS.z] : []; };

    /* ---------- Flamme : enveloppe de révolution, déformée et colorée par bruit ---------- */
    var X0 = rp.teteX + .1, L = 11.5;
    function enveloppe(Rm, Lk) {
      var pts = [];
      for (var i = 0; i <= 40; i++) { var u = i / 40, r = (.5 + Rm * Math.pow(Math.sin(PI * Math.min(1, u * .98 + .02)), .75) * (1 - .35 * u)) * (u > .97 ? (1 - u) / .03 : 1); pts.push(new T.Vector2(Math.max(.001, r), u * Lk)); }
      var g = new T.LatheGeometry(pts, 64); g.rotateZ(-PI / 2); g.translate(X0, rp.AY, 0); return g;
    }
    function matFlamme(coeur) {
      return new T.ShaderMaterial({
        uniforms: { uT: { value: 0 }, uA: { value: 0 }, uL: { value: coeur ? L * .62 : L } },
        vertexShader: [
          '#include <clipping_planes_pars_vertex>',
          'uniform float uT; uniform float uL; varying vec3 vN; varying vec3 vV; varying float vU; varying vec3 vP;',
          NOISE,
          'void main(){',
          ' vec3 p = position; vU = clamp((p.x - ' + X0.toFixed(2) + ') / uL, 0.0, 1.0);',
          ' vec3 rad = vec3(0.0, p.y - ' + rp.AY.toFixed(2) + ', p.z); float rr = length(rad);',
          ' float d = (fbm(vec3(p.x * .55 - uT * 3.2, p.y * .7, p.z * .7)) - .5) * 1.6 * vU;',
          ' if (rr > .001) p += normalize(vec3(0.0, rad.y, rad.z)) * d;',
          ' p.y += vU * vU * 1.4;',                               // la flamme monte un peu en s'éloignant
          ' vP = p; vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mvPosition.xyz);',
          ' gl_Position = projectionMatrix * mvPosition;',
          ' #include <clipping_planes_vertex>',
          '}'].join('\n'),
        fragmentShader: [
          '#include <clipping_planes_pars_fragment>',
          'uniform float uT; uniform float uA; varying vec3 vN; varying vec3 vV; varying float vU; varying vec3 vP;',
          NOISE,
          'void main(){',
          ' #include <clipping_planes_fragment>',
          ' float f = abs(dot(normalize(vN), normalize(vV)));',
          ' float n = fbm(vec3(vP.x * .7 - uT * 6.0, vP.y * 2.2 + uT * .6, vP.z * 2.2));',
          ' float n2 = fbm(vec3(vP.x * 1.8 - uT * 9.0, vP.y * 4.0, vP.z * 4.0));',
          ' float a = pow(f, 1.6) * smoothstep(0.0, 0.06, vU) * (1.0 - smoothstep(' + (coeur ? '.45' : '.55') + ', 1.0, vU + (n - .5) * .5));',
          ' a *= .35 + .9 * n * (.6 + .6 * n2);',
          (coeur ? ' vec3 c = mix(vec3(1.0, .93, .70), vec3(1.0, .70, .28), vU) * 1.1;'
                 : ' vec3 c = mix(vec3(1.0, .62, .16), vec3(.80, .18, .02), smoothstep(.1, .85, vU + (n - .5) * .3));'),
          ' c = mix(vec3(.30, .45, 1.0), c, smoothstep(0.0, .09, vU));',
          ' gl_FragColor = vec4(c * a * uA * ' + (coeur ? '.5' : '.52') + ', 1.0);',
          '}'].join('\n'),
        transparent: true, depthWrite: false, side: T.DoubleSide, clipping: true, blending: T.AdditiveBlending
      });
    }
    var mF = matFlamme(false), mC = matFlamme(true);
    var flamme = new T.Mesh(enveloppe(2.7, L), mF), coeur = new T.Mesh(enveloppe(1.3, L * .62), mC);
    coeur.renderOrder = 31; flamme.renderOrder = 30; grp.add(flamme, coeur);

    /* ---------- Chambre de combustion (toujours en coupe : moitié arrière seulement) ---------- */
    var PC = [new T.Plane(V(0, 0, -1), 0)];
    var mRef = new T.MeshStandardMaterial({ color: new T.Color(0x54473b).convertSRGBToLinear(), roughness: 1, envMapIntensity: .25, side: T.FrontSide, clippingPlanes: PC });
    var mTole = new T.MeshStandardMaterial({ color: new T.Color(0x3a3f45).convertSRGBToLinear(), roughness: .6, metalness: .3, envMapIntensity: .5, clippingPlanes: PC });
    var mCap = new T.MeshBasicMaterial({ color: 0x5a4a3c, side: T.BackSide, clippingPlanes: PC });
    function solide(g, m) { var o = new T.Mesh(g, m); o.userData.fond = true; var c = new T.Mesh(g, mCap); o.add(c); grp.add(o); return o; }
    var ax = function (l) { var g = new T.LatheGeometry(l.map(function (p) { return new T.Vector2(p[0], p[1]); }), 96); g.rotateZ(-PI / 2); g.translate(0, rp.AY, 0); return g; };
    solide(ax([[5.6, 7.78], [6.5, 7.78], [6.5, 23.4], [5.6, 23.4], [5.6, 7.78]]), mRef);          // paroi réfractaire
    solide(ax([[0.01, 22.6], [5.58, 22.6], [5.58, 23.38], [0.01, 23.38]]), mRef);                     // fond
    solide(ax([[2.1, 7.32], [6.9, 7.32], [6.9, 7.75], [2.1, 7.75], [2.1, 7.32]]), mRef);          // façade réfractaire
    solide(ax([[2.1, 7.3], [7.3, 7.3], [7.3, 7.42], [2.1, 7.42], [2.1, 7.3]]).translate(-.12, 0, 0), mTole);   // tôle de façade
    solide(ax([[6.53, 7.76], [6.9, 7.76], [6.9, 23.8], [6.53, 23.8], [6.53, 7.76]]), mTole);         // enveloppe
    /* Lueur de la flamme */
    var lueur = new T.PointLight(0xff8a35, 0, 40, 1.6); lueur.position.set(15, rp.AY + .5, -1.5); grp.add(lueur);

    /* ---------- Jet pulvérisé : gouttelettes dans un cône creux de 80° ---------- */
    var N = 900, pos = new Float32Array(N * 3), age = new Float32Array(N), dir = [];
    var demi = 40 * PI / 180;
    for (var i = 0; i < N; i++) {
      var a = demi + (Math.random() - .5) * .12, ph = Math.random() * 2 * PI;
      dir.push(V(Math.cos(a), Math.sin(a) * Math.sin(ph), Math.sin(a) * Math.cos(ph)));
      age[i] = Math.random();
    }
    var gJ = new T.BufferGeometry(); gJ.setAttribute('position', new T.BufferAttribute(pos, 3));
    var mJ = new T.PointsMaterial({ color: 0xc9a86a, size: .022, sizeAttenuation: true, transparent: true, opacity: .85, depthWrite: false });
    var jet = new T.Points(gJ, mJ); jet.frustumCulled = false; grp.add(jet);
    var O = V(rp.gicleurX + .005, rp.AY, 0);

    /* ---------- Arc électrique entre les pointes des électrodes ----------
       Écart 5/32 po, pointes 1/16 po devant et 5/16 po au-dessus du gicleur (réglages de la fiche).
       Tracé brisé régénéré à chaque image (déplacement du point milieu), poussé vers l'avant par l'air,
       cœur blanc + gaines bleutées additives + fines ramifications + halo + lumière ponctuelle. */
    var A = V(rp.tipX, rp.tipY, -rp.gap / 2), B = V(rp.tipX, rp.tipY, rp.gap / 2);
    var arcG = new T.Group(); grp.add(arcG);
    function mAdd(c, o) { return new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false, depthTest: true, toneMapped: false }); }
    var couches = [{ r: .0035, m: mAdd(0xffffff, 1) }, { r: .008, m: mAdd(0x8fb8ff, .5) }, { r: .015, m: mAdd(0x3a6dff, .22) }];
    couches.forEach(function (c) { c.mesh = new T.Mesh(new T.BufferGeometry(), c.m); c.mesh.renderOrder = 40; arcG.add(c.mesh); });
    var branches = [0, 1, 2].map(function () { var m = new T.Mesh(new T.BufferGeometry(), mAdd(0xcfe2ff, .8)); m.renderOrder = 40; arcG.add(m); return m; });
    var cv = document.createElement('canvas'); cv.width = cv.height = 64; var gx = cv.getContext('2d'), gr = gx.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(235,244,255,1)'); gr.addColorStop(.2, 'rgba(140,185,255,.4)'); gr.addColorStop(1, 'rgba(60,110,255,0)'); gx.fillStyle = gr; gx.fillRect(0, 0, 64, 64);
    var halo = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), blending: T.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false }));
    halo.renderOrder = 41; arcG.add(halo);
    var lumArc = new T.PointLight(0xa9c9ff, 0, 3, 2); arcG.add(lumArc);
    function trace(a, b, n, amp, bombe) {   // déplacement du point milieu, en restant près du segment
      var p = [a.clone(), b.clone()];
      for (var it = 0; it < n; it++) {
        var q = [p[0]];
        for (var j = 0; j < p.length - 1; j++) {
          var m = p[j].clone().lerp(p[j + 1], .5), L = p[j].distanceTo(p[j + 1]);
          m.x += (Math.random() - .5) * L * amp; m.y += (Math.random() - .5) * L * amp; q.push(m, p[j + 1]);
        }
        p = q; amp *= .8;
      }
      for (var k = 1; k < p.length - 1; k++) { var u = k / (p.length - 1); p[k].x += bombe * Math.sin(PI * u); }   // l'air pousse l'arc vers l'avant
      return p;
    }
    function tubeDe(mesh, pts, r) { mesh.geometry.dispose(); mesh.geometry = new T.TubeGeometry(new T.CatmullRomCurve3(pts, false, 'chordal'), pts.length * 3, r, 6, false); }
    function arcElec() {
      var bombe = .03 + Math.random() * .07, pts = trace(A, B, 4, .9, bombe);
      couches.forEach(function (c) { tubeDe(c.mesh, pts, c.r * (.8 + Math.random() * .4)); });
      branches.forEach(function (br) {
        var vis = Math.random() < .7; br.visible = vis; if (!vis) return;
        var i0 = 2 + Math.floor(Math.random() * (pts.length - 4)), o = pts[i0];
        var fin = o.clone().add(V(.02 + Math.random() * .05, (Math.random() - .3) * .06, (Math.random() - .5) * .04));
        tubeDe(br, trace(o, fin, 2, 1.1, 0), .0018);
      });
      var mid = pts[pts.length >> 1];
      halo.position.copy(mid); var sc = .075 + Math.random() * .04; halo.scale.set(sc, sc, sc);
      lumArc.position.copy(mid).add(V(.15, .05, 0)); lumArc.intensity = 1.2 + Math.random() * 1.1;
    }

    var T_JET = 1.2, T_FLAMME = 1.45, T_STABLE = 2.6, T_ARC = 5.0;   // chronologie (s)
    var on = false, temps = 0, rotV = 0;
    /* Contrôle primaire (mod.relais) : bouton rouge, voyant, fil orange, fils F-F et pastille de la cellule.
       mode 'normal' = démarrage avec flamme ; mode 'panne' = panne de flamme en 4 étapes (M.suivant, jamais seules) :
       1 démarrage sans flamme · 2 délai de sécurité (compte accéléré ×5) · 3 mise en sécurité · 4 verrouillé · 5 réarmé (M.rearmer). */
    var R = mod.relais, mode = 'normal', ph = 0, tp = 0, sorti = 0, DELAI = 45, ACCEL = 5;
    function lum(m, hex, k) { m.emissive.setHex(hex); m.emissiveIntensity = k; }
    function temoins(orange, ff, voy) {
      lum(R.matOrange, 0xff5a00, .85 * orange);
      lum(R.matFF, 0xffc400, .8 * ff); lum(R.matCds, 0xff8a2a, 1.2 * ff);
      lum(R.matVoyant, 0xff1408, 1.1 * voy); R.matVoyant.color.setRGB(.1 + .7 * voy, .008 + .02 * voy, .007 + .01 * voy);
    }
    function bouton(dt, cible) { sorti = cible > sorti ? Math.min(cible, sorti + dt / .3) : Math.max(cible, sorti - dt / .3); R.bouton.position.x = -R.course * sorti; }
    var M = {};
    M.actif = function () { return on; };
    M.set = function (v) { on = v; temps = 0; tp = 0; ph = v && mode === 'panne' ? 1 : 0; grp.visible = v; if (!v) { rotV = 0; sorti = 0; R.bouton.position.x = 0; temoins(0, 0, 0); } };
    M.mode = function (m) { if (m) mode = m === 'panne' ? 'panne' : 'normal'; return mode; };
    M.phase = function () { return on && mode === 'panne' ? ph : 0; };
    M.suivant = function () { if (on && mode === 'panne' && ph >= 1 && ph < 4) { ph++; tp = 0; } return ph; };
    M.rearmer = function () { if (on && mode === 'panne' && ph === 4) { ph = 5; tp = 0; } return ph; };
    M.compte = function () { return ph === 2 ? Math.min(DELAI, Math.floor(tp * ACCEL)) : ph > 2 ? DELAI : 0; };
    M.DELAI = DELAI;
    M.temps = function () { return temps; };
    M.avancer = function (s) { temps += s; };
    M.frame = function (dt) {
      if (!on) { if (rotV > 0) { rotV = Math.max(0, rotV - dt * 40); mod.roue.rotation.z -= rotV * dt; mod.accouplement.rotation.z -= rotV * dt; } return; }
      var panne = mode === 'panne', tourne = !panne || ph <= 2;   // moteur + allumage + électrovanne alimentés (fil orange)
      temps += dt * M.vitesse(); tp += dt;
      var cp = plans();
      [mF, mC, mJ].forEach(function (m) { if (m.clippingPlanes !== cp && (m.clippingPlanes || []).length !== cp.length) { m.clippingPlanes = cp; m.needsUpdate = true; } });
      // ventilateur : montée en vitesse (vitesse visuelle, pas 3450 tr/min réels) ; il ralentit à la mise en sécurité
      rotV = tourne ? Math.min(14, rotV + dt * 18) : Math.max(0, rotV - dt * 9);
      mod.roue.rotation.z -= rotV * dt; mod.accouplement.rotation.z -= rotV * dt;
      // jet : l'électrovanne s'ouvre à 1,2 s (après le préallumage)
      var jetOn = tourne && temps > T_JET;
      jet.visible = jetOn;
      if (jetOn) {
        for (var i = 0; i < N; i++) {
          age[i] += dt * M.vitesse() * 2.2; if (age[i] > 1) age[i] -= 1;
          var d = age[i] * 1.9, q = dir[i];
          pos[3 * i] = O.x + q.x * d; pos[3 * i + 1] = O.y + q.y * d; pos[3 * i + 2] = O.z + q.z * d;
        }
        gJ.attributes.position.needsUpdate = true;
        mJ.opacity = .85 * Math.min(1, (temps - T_JET) * 3);
      }
      // arc : préallumage dès le démarrage du moteur, maintenu tant que le brûleur fonctionne (allumage continu)
      var sOn = tourne && temps > .15;
      arcG.visible = sOn; if (!sOn) lumArc.intensity = 0;
      if (sOn) arcElec();
      // flamme : le brouillard s'enflamme en traversant l'arc (dès T_FLAMME, montée en 0,8 s) ; jamais en panne de flamme
      var fa = panne ? 0 : Math.max(0, Math.min(1, (temps - T_FLAMME) / .8));
      flamme.visible = coeur.visible = fa > 0;
      mF.uniforms.uT.value = mC.uniforms.uT.value = temps;
      mF.uniforms.uA.value = mC.uniforms.uA.value = fa;
      var s = .35 + .65 * fa; flamme.scale.x = coeur.scale.x = s;
      lueur.intensity = fa * (.9 + .25 * Math.sin(temps * 23) * Math.sin(temps * 7.3));
      flamme.position.x = coeur.position.x = X0 * (1 - s);   // l'échelle part de la tête
      // contrôle primaire : fil orange sous tension, cellule et fils F-F éclairés par la flamme, bouton rouge et voyant en sécurité
      var secu = panne && (ph === 3 || ph === 4);
      bouton(dt, secu ? 1 : 0);
      temoins(tourne ? 1 : 0, fa, secu && sorti > .5 ? 1 : 0);
    };
    M.etape = function () {
      if (!on || mode === 'panne') return 0;
      return temps < T_JET ? 1 : temps < T_STABLE ? 2 : temps < T_ARC ? 3 : 4;
    };
    /* Ralenti pendant l'allumage, pour bien voir l'arc enflammer le jet (démarrage normal seulement) */
    M.vitesse = function () { return on && mode !== 'panne' && temps > T_JET - .2 && temps < T_STABLE ? .3 : 1; };
    M.ralenti = function () { return M.vitesse() < 1; };
    M.T_FIN_GROS_PLAN = T_ARC + .6;
    return M;
  }

  C3.marche = Object.freeze({ creer: creer });
})(Chauffage3D);
