/* =====================================================================
   Ventilation3D.eau — Valves et vannes 3D « en marche » :
   l'eau se voit SANS FLÈCHES, comme l'air de l'échangeur d'air : un voile
   léger qui glisse dans le passage (ruban) + une fine poussière de points.
   Bleu = eau sous pression, bleu pâle = eau arrêtée en aval d'une valve fermée. L'eau immobile est un volume
   de couleur transparent (coupé par le plan de coupe), en retrait d'environ 1 mm des parois.
   Une animation par valve : C3.eau.creer(E, mod, id). Un bloc par valve : // ===== VALVE : nom =====
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var ROUGE = '#e5402a', BLEU = '#2f7dff', ORANGE = '#f59a23', AIR = '#ffffff', CONTOUR = '#51606f';
  C3.COULEURS = { rouge: ROUGE, bleu: BLEU, orange: ORANGE, air: AIR };

  var VS_TUBE = [
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  /* voile léger (repris de l'échangeur d'air) : plus dense au centre, effacé sur les bords, avec des filets qui glissent dans le sens de l'eau */
  var FS_RUBAN = [
    'uniform vec3 uC0; uniform vec3 uC1; uniform float uL; uniform float uPh; uniform float uOp; uniform float uK;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){',
    ' vec3 c = mix(uC0, uC1, smoothstep(0.35, 0.65, vUv.x));',
    ' float t = vUv.x * uL;',
    ' float f1 = 0.5 + 0.5 * sin(t * 0.9 - uPh + 2.2 * sin(vUv.y * 6.2832 + t * 0.15));',
    ' float f2 = 0.5 + 0.5 * sin(t * 2.3 - uPh * 1.7 + vUv.y * 12.566);',
    ' float filets = 0.4 + 0.42 * f1 + 0.18 * f1 * f2;',
    ' float fr = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);',
    ' c = mix(c, vec3(1.0), 0.14 * f2);',
    ' float a = uOp * uK * 0.5 * pow(fr, 1.2) * filets * smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);',
    ' gl_FragColor = vec4(c, a);',
    '}'
  ].join('\n');
  var VS_PTS = [
    'attribute float aA; attribute float aS; attribute vec3 aC; uniform float uPx; varying float vA; varying vec3 vC;',
    'void main(){ vA = aA; vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aS * uPx / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  /* uB = 0 : poussière douce ; uB = 1 : bulle d'air (cœur blanc, contour foncé pour se voir sur fond pâle) */
  var FS_PTS = [
    'uniform float uOp; uniform float uB; varying float vA; varying vec3 vC;',
    'void main(){ float r = length(gl_PointCoord - 0.5);',
    ' float a = smoothstep(0.5, 0.0, r); a *= a;',
    ' float bord = smoothstep(0.30, 0.44, r);',
    ' vec3 cb = mix(vec3(1.0), vC, bord); float ab = smoothstep(0.5, 0.45, r) * (0.72 + 0.28 * bord);',
    ' gl_FragColor = vec4(mix(vC, cb, uB), mix(a, ab, uB) * vA * uOp); }'
  ].join('\n');

  function serre(x, a, b) { return Math.max(a, Math.min(b, x)); }

  /* ---------- Primitives : courants (ruban + points), volumes d'eau immobile, nuages de points libres ---------- */
  function flux(E, mod) {
    var T = E.THREE, G = mod.G, PI = Math.PI;
    var F = { courants: [], volumes: [], nuages: [], libres: [], pxU: { value: 600 }, op: 0 };
    function garder(o) { F.libres.push(o); return o; }
    function matPts(bulle) {
      return garder(new T.ShaderMaterial({ uniforms: { uOp: { value: 0 }, uPx: F.pxU, uB: { value: bulle ? 1 : 0 } }, vertexShader: VS_PTS, fragmentShader: FS_PTS, transparent: true, depthWrite: false, depthTest: false }));
    }
    function geoPts(n) {
      var g = garder(new T.BufferGeometry()), o = { g: g, pos: new Float32Array(n * 3), a: new Float32Array(n), s: new Float32Array(n), c: new Float32Array(n * 3) };
      g.setAttribute('position', new T.BufferAttribute(o.pos, 3)); g.setAttribute('aA', new T.BufferAttribute(o.a, 1));
      g.setAttribute('aS', new T.BufferAttribute(o.s, 1)); g.setAttribute('aC', new T.BufferAttribute(o.c, 3));
      return o;
    }
    F.ch = function (pts, h) { return pts.map(function (p) { return [p[0], p[1], 0, h, h, h]; }); };
    /* courant : trajet [x, y, z, hx, hy, hz] (centre + demi-largeurs). o : {n, taille, rayon (du ruban), c, c1, bulle, opPts, fondu} */
    F.courant = function (pts, o) {
      o = o || {};
      var P = pts.map(function (p) { return { c: new T.Vector3(p[0], p[1], p[2]), h: new T.Vector3(p[3], p[4], p[5]) }; }), cum = [0], i, n = o.n || 0;
      for (i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].c.distanceTo(P[i - 1].c));
      var L = cum[cum.length - 1];
      var cr = { P: P, cum: cum, L: L, vit: 0, op: 0, opPts: o.opPts === undefined ? .55 : o.opPts, taux: 1, plafond: null, fondu: o.fondu || 2.2,
        c0: new T.Color(o.c || ROUGE), c1: new T.Color(o.c1 || o.c || ROUGE), bulle: !!o.bulle, parts: [] };
      if (o.bulle) { cr.c0.set(CONTOUR); cr.c1.set(CONTOUR); }
      if (o.rayon) {
        cr.ur = { uC0: { value: new T.Color() }, uC1: { value: new T.Color() }, uL: { value: L }, uPh: { value: 0 }, uOp: { value: 0 }, uK: { value: o.dense || .8 } };
        var cv = new T.CatmullRomCurve3(P.map(function (p) { return p.c; }), false, 'catmullrom', .3);
        cr.ruban = new T.Mesh(garder(new T.TubeGeometry(cv, Math.max(16, Math.round(L * 1.4)), o.rayon, 12, false)),
          garder(new T.ShaderMaterial({ uniforms: cr.ur, vertexShader: VS_TUBE, fragmentShader: FS_RUBAN, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide })));
        cr.ruban.frustumCulled = false; cr.ruban.renderOrder = 7; cr.ruban.visible = false; cr.ruban.raycast = function () {}; G.add(cr.ruban);
      }
      if (n) {
        cr.b = geoPts(n); cr.mat = matPts(o.bulle);
        cr.pt = new T.Points(cr.b.g, cr.mat); cr.pt.frustumCulled = false; cr.pt.renderOrder = 8; cr.pt.visible = false; cr.pt.raycast = function () {}; G.add(cr.pt);
        for (i = 0; i < n; i++) cr.parts.push({ s: Math.random() * L, o: [Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1], actif: true, t: (o.taille || 1) * (.75 + .5 * Math.random()), dv: .85 + .3 * Math.random() });
      }
      F.courants.push(cr); return cr;
    };
    var tmpP = [0, 0, 0], tmpC = new T.Color();
    function point(cr, d, o, out) {
      var i = 1; while (i < cr.cum.length - 1 && d > cr.cum[i]) i++;
      var A = cr.P[i - 1], B = cr.P[i], u = serre((d - cr.cum[i - 1]) / Math.max(1e-6, cr.cum[i] - cr.cum[i - 1]), 0, 1);
      out[0] = A.c.x + (B.c.x - A.c.x) * u + o[0] * (A.h.x + (B.h.x - A.h.x) * u);
      out[1] = A.c.y + (B.c.y - A.c.y) * u + o[1] * (A.h.y + (B.h.y - A.h.y) * u);
      out[2] = A.c.z + (B.c.z - A.c.z) * u + o[2] * (A.h.z + (B.h.z - A.h.z) * u);
    }
    function animer(cr, dt) {
      var a = F.op * cr.op;
      if (cr.ruban) {
        cr.ruban.visible = a > .01; cr.ur.uOp.value = a; cr.ur.uPh.value += cr.vit * dt * .9;
        cr.ur.uC0.value.copy(cr.c0); cr.ur.uC1.value.copy(cr.c1);
      }
      if (!cr.pt) return;
      cr.mat.uniforms.uOp.value = Math.min(1, a * cr.opPts); cr.pt.visible = cr.mat.uniforms.uOp.value > .01;
      if (!cr.pt.visible) return;
      var b = cr.b, L = cr.L;
      for (var i = 0; i < cr.parts.length; i++) {
        var q = cr.parts[i];
        q.s += cr.vit * q.dv * dt;
        if (q.s > L) { q.s -= L; q.o[0] = Math.random() * 2 - 1; q.o[1] = Math.random() * 2 - 1; q.o[2] = Math.random() * 2 - 1; q.actif = Math.random() < cr.taux; }
        else if (q.s < 0) { q.s += L; q.actif = Math.random() < cr.taux; }
        point(cr, q.s, q.o, tmpP);
        b.pos[i * 3] = tmpP[0]; b.pos[i * 3 + 1] = tmpP[1]; b.pos[i * 3 + 2] = tmpP[2];
        var f = Math.min(1, q.s / cr.fondu) * Math.min(1, (L - q.s) / cr.fondu);
        if (cr.plafond !== null && tmpP[1] > cr.plafond) f = 0;
        b.a[i] = q.actif ? f : 0; b.s[i] = q.t;
        tmpC.copy(cr.c0).lerp(cr.c1, q.s / L);
        b.c[i * 3] = tmpC.r; b.c[i * 3 + 1] = tmpC.g; b.c[i * 3 + 2] = tmpC.b;
      }
      var at = b.g.attributes; at.position.needsUpdate = at.aA.needsUpdate = at.aS.needsUpdate = at.aC.needsUpdate = true;
    }
    /* volume d'eau immobile (ou d'air) : couleur unie translucide, toujours coupée par le plan de coupe */
    var TRANSP = .3;   // 9 déc. (Jeremy : « utilise de l'eau transparente ») : eau en verre teinté, les pièces se voient au travers
    F.volume = function (geo, coul, opMax, pos) {
      var mat = garder(new T.MeshBasicMaterial({ color: new T.Color(coul).convertSRGBToLinear(), transparent: true, opacity: 0, depthWrite: false, side: T.DoubleSide, toneMapped: false, clippingPlanes: [E.PLANS.z] }));
      var m = new T.Mesh(garder(geo), mat); m.renderOrder = 5; m.visible = false; m.raycast = function () {}; if (pos) m.position.set(pos[0], pos[1], pos[2]); G.add(m);
      var v = { m: m, mat: mat, op: 1, opMax: opMax, teinte: function (c) { mat.color.copy(c).convertSRGBToLinear(); } };
      F.volumes.push(v); return v;
    };
    /* nuage : n points placés à la main par l'animation (tourbillon, poche d'air, air qui sort) */
    F.nuage = function (n, bulle) {
      var b = geoPts(n), mat = matPts(bulle), pt = new T.Points(b.g, mat), c = new T.Color(bulle ? CONTOUR : ROUGE);
      pt.frustumCulled = false; pt.renderOrder = 8; pt.visible = false; pt.raycast = function () {}; G.add(pt);
      var nu = { n: n, op: 0,
        pose: function (i, x, y, z, a, s) { b.pos[i * 3] = x; b.pos[i * 3 + 1] = y; b.pos[i * 3 + 2] = z; b.a[i] = a; b.s[i] = s; b.c[i * 3] = c.r; b.c[i * 3 + 1] = c.g; b.c[i * 3 + 2] = c.b; },
        fin: function () { var at = b.g.attributes; at.position.needsUpdate = at.aA.needsUpdate = at.aS.needsUpdate = at.aC.needsUpdate = true; mat.uniforms.uOp.value = Math.min(1, F.op * nu.op); pt.visible = mat.uniforms.uOp.value > .01; } };
      F.nuages.push(nu); return nu;
    };
    F.dessiner = function (dt) {
      F.pxU.value = E.renderer.domElement.height / (2 * Math.tan(E.cam.fov * PI / 360));
      F.courants.forEach(function (cr) { animer(cr, dt); });
      F.volumes.forEach(function (v) { v.mat.opacity = F.op * v.op * v.opMax * TRANSP; v.m.visible = v.mat.opacity > .01; });
    };
    F.liberer = function () { F.libres.forEach(function (o) { o.dispose(); }); };
    return F;
  }
  /* eau froide → tiède → chaude : bleu → orange → rouge (jamais de mauve) */
  function teinteEau(T, c, k, tmp) {
    k = serre(k, 0, 1);
    if (k < .5) c.set(BLEU).lerp(tmp.set(ORANGE), k * 2); else c.set(ORANGE).lerp(tmp.set(ROUGE), (k - .5) * 2);
    return c;
  }


  /* ====================================================================
     ROBINETTERIE — COMMUN À TOUTES LES VALVES (lot 1, lot 2…)
       versMM(F, mod)                    eau à l'échelle du modèle (mm) : U.vol, U.ch, U.ch3, U.dans (volume qui suit une pièce mobile)
       hydraulique(type, o)              indicateur QUALITATIF (à valider) : débit en % et perte de pression selon l'ouverture o (0 à 1)
       eauTuyaux(F, U, K, T, xE, xS, r)  eau immobile + courant dans les deux tuyaux ; W.maj(débit, charge de l'aval)
       simValve(type, d)                 simulation type d'une valve à curseur « Ouverture » : d.pose(o) bouge les pièces, d.eau(o, débit) règle l'eau
     ==================================================================== */
  var SIMS = {};
  var BLEU_P = '#7cc4ff';
  C3.COULEURS.bleuPale = BLEU_P;
  function versMM(F, mod) {
    var k = mod.k;
    return { k: k,
      ch: function (pts, h) { return pts.map(function (p) { return [p[0] * k, p[1] * k, 0, (p[2] || h) * k, (p[2] || h) * k, (p[2] || h) * k]; }); },
      ch3: function (pts) { return pts.map(function (p) { return [p[0] * k, p[1] * k, p[2] * k, p[3] * k, p[3] * k, p[3] * k]; }); },
      vol: function (geo, coul, op, pos) { geo.scale(k, k, k); return F.volume(geo, coul, op, pos ? [pos[0] * k, pos[1] * k, (pos[2] || 0) * k] : null); },
      dans: function (g, geo, coul, op) { var v = F.volume(geo, coul, op); g.add(v.m); return v; } };
  }
  function vers(a, b, dt, v) { return Math.abs(b - a) <= v * dt ? b : a + (b > a ? v : -v) * dt; }
  /* coefficient de passage relatif (bille grande ouverte = 10) et forme de la courbe selon l'ouverture : valeurs d'illustration */
  var TYPES = { bille: { kv: 10, exp: 2.2 }, vanne: { kv: 10, exp: 1.3 }, soupape: { kv: 2.4, exp: .8 }, equerre: { kv: 2.8, exp: .8 }, papillon: { kv: 7, exp: 1.9 } };
  function hydraulique(type, o) {
    if (o < .012) return { q: 0, debit: 0, perte: 'aucun débit' };
    var c = TYPES[type], kv = c.kv * Math.pow(o, c.exp), q = 1 / Math.sqrt(1 / (kv * kv) + 1 / 9) / (1 / Math.sqrt(1 / 100 + 1 / 9));
    return { q: q, debit: Math.round(100 * q), perte: kv >= 6 ? 'faible' : kv >= 2.5 ? 'moyenne' : 'forte' };
  }
  function eauTuyaux(F, U, K, T, xE, xS, r, o) {
    o = o || {};
    var k = U.k, c = new T.Color(), plein = new T.Color(BLEU), W = { vit: o.vit || 95 };
    function tuyau(x) {
      var m = (x[0] + x[1]) / 2;
      return { v: U.vol(K.cyl(r, x[1] - x[0], 'x', 24), BLEU, o.op || 2, [m, 0]), c: F.courant(U.ch([[x[0], 0], [m, 0], [x[1], 0]], r * .7), { n: o.n || 24, rayon: r * .8 * k, c: BLEU }) };
    }
    W.E = tuyau(xE); W.S = tuyau(xS);
    W.teinte = function (v, charge) { c.set(BLEU_P).lerp(plein, serre(charge, 0, 1)); v.teinte(c); };
    W.maj = function (deb, chargeS, chargeE) {
      var a = Math.min(1, Math.abs(deb) * 3);
      [W.E.c, W.S.c].forEach(function (cr) { cr.vit = W.vit * k * deb; cr.op = a; cr.opPts = .6 * a; });
      W.teinte(W.S.v, chargeS); W.teinte(W.E.v, chargeE === undefined ? 1 : chargeE);
    };
    return W;
  }
  function simValve(type, d) {
    var val = 100, o = 1, h = hydraulique(type, 1), deb = 0;
    return {
      valeur: function (v, instant) { v = serre(Number(v) || 0, 0, 100); val = d.cran ? Math.round(v / d.cran) * d.cran : v; if (instant) o = val / 100; },
      frame: function (dt, on) {
        o = vers(o, val / 100, dt, d.vit || .7); h = hydraulique(type, o);
        deb += ((on ? h.q : 0) - deb) * Math.min(1, dt * 4);
        d.pose(o); d.eau(o, deb, serre(o * 10, 0, 1));
      },
      etat: function () { return { valeur: val, ouv: o, debit: h.debit, perte: h.perte }; }
    };
  }
  function passe(cr, deb, v) { var a = Math.min(1, Math.abs(deb) * 3); cr.vit = v * deb; cr.op = a; cr.opPts = .9; }

  /* ---- lot municipal : eau le long d'un tuyau courbe, et bouton « Vue : terrain / gros plan » ---- */
  function eauCourbe(F, U, T, courbe, r, o) {
    o = o || {};
    var k = U.k, pts = [], i, n = o.pts || 40, c = new T.Color(), plein = new T.Color(BLEU);
    for (i = 0; i <= n; i++) { var q = courbe.getPoint(i / n); pts.push([q.x + (o.dx || 0), q.y + (o.dy || 0)]); }
    var geo = new T.TubeGeometry(courbe, o.seg || 160, r, 8, false); if (o.dx || o.dy) geo.translate(o.dx || 0, o.dy || 0, 0);
    var W = { v: U.vol(geo, BLEU, 2), c: F.courant(U.ch(pts, r * .7), { n: o.n || 40, rayon: r * .8 * k, c: BLEU, taille: o.taille || .3 }), vit: o.vit || 1500 };
    W.maj = function (deb, charge) {
      var a = Math.min(1, Math.abs(deb) * 3);
      W.c.vit = W.vit * k * deb; W.c.op = a; W.c.opPts = .6 * a; c.set(BLEU_P).lerp(plein, serre(charge === undefined ? 1 : charge, 0, 1)); W.v.teinte(c);
    };
    return W;
  }
  function vues(E, mod, noms) {   // noms : { terrain: 'tout', gros: 'robinet' } ; l'étape choisit la vue, le bouton la change
    var vue = 'terrain', attente = 0, T = E.THREE;
    function cadrer() {
      var b = mod.cadres[noms[vue]]; if (!b) return;
      E.utilisateurABouge = true;
      E.cadrer(new T.Box3(E.V(b[0], b[1] + mod.Y0, b[2]), E.V(b[3], b[4] + mod.Y0, b[5])), false, E.V(.06, .2, 1).normalize(), .1);
    }
    return { option: function (id, v) { if (id === 'vue' && noms[v]) { vue = v; attente = 2; } },
      etape: function (e) { if (!e) return; vue = 'terrain'; Object.keys(noms).forEach(function (q) { if (noms[q] === e.cadre && q !== 'terrain') vue = q; }); },
      frame: function () { if (attente && !--attente) cadrer(); }, vue: function () { return vue; } };
  }
  function lisse(u) { u = serre(u, 0, 1); return u * u * (3 - 2 * u); }

  // ===== VALVE : bille =====
  /* Quart de tour : la bille, la tige et la manette tournent ensemble. L'eau du trou de la bille tourne avec elle. */
  SIMS.bille = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, W = eauTuyaux(F, U, K, T, [-105, -14.2], [14.2, 105], 8.5);
    /* la bille reste entière en coupe : aucune eau ni point dessiné devant elle (l'eau s'arrête aux sièges) */
    return simValve('bille', {
      vit: 1.1,
      pose: function (o) { var a = -(1 - o) * Math.PI / 2; mod.rot.forEach(function (g) { g.rotation.y = a; }); },
      eau: function (o, deb, ch) { W.maj(deb, ch); }
    });
  };

  // ===== VALVE : vanne =====
  /* Plusieurs tours : le volant et la tige tournent sur place (tige non montante), le coin monte dans le chapeau. */
  SIMS.vanne = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, W = eauTuyaux(F, U, K, T, [-105, -3.4], [3.4, 105], 8.3);
    var vC = U.vol(K.tour([[0, -16], [8.6, -16], [13, -12.2], [13, 21.4], [11.5, 21.7], [11.5, 25.6], [8.5, 31.6], [6, 37.6], [6, 43.2], [0, 43.2]], 'y', 32), BLEU, 1.8);
    var p = F.courant(U.ch([[-17, 0, 7], [-5, 0, 6], [5, 0, 6], [17, 0, 7]], 7), { n: 20, c: BLEU, taille: .8, fondu: 1 });
    return simValve('vanne', {
      vit: .45,
      pose: function (o) { mod.coin.position.y = mod.course * o; mod.volant.rotation.y = mod.tigeIn.rotation.y = o * 10 * Math.PI; },
      eau: function (o, deb, ch) {
        var haut = Math.min(9, -11.5 + mod.course * o), yc = (haut - 9) / 2, h = Math.max(.6, (haut + 9) / 2 * .8);
        W.maj(deb, ch); W.teinte(vC, ch); passe(p, deb, 70 * k);
        [1, 2].forEach(function (i) { p.P[i].c.y = yc * k; p.P[i].h.setScalar(h * k); });
      }
    });
  };

  // ===== VALVE : soupape =====
  /* Plusieurs tours : la tige monte avec le volant et lève le clapet du siège. L'eau arrive sous le siège, monte et repart au-dessus. */
  SIMS.soupape = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, W = eauTuyaux(F, U, K, T, [-105, -13.2], [13.2, 105], 8.5);
    function fond(x, z) { var r = Math.sqrt(x * x + z * z); return r < 9 ? -17 : -17 + (r - 9) * .95; }
    U.vol(mod.dalle(0, 13, function (x) { return mod.dessous(x) - 1; }, fond, 9, 40), BLEU, 1.8);
    U.vol(K.cyl(5.8, 6.6, 'y', 20), BLEU, 1.8, [0, -.5]);
    var vH = U.vol(mod.dalle(0, 13, function () { return 21.4; }, function (x) { return mod.dessus(x) + 1; }, 9, 40), BLEU, 1.8);
    var vB = U.vol(K.tour([[0, 21.4], [11.5, 21.7], [11.5, 25.6], [8.5, 31.6], [6, 37.6], [6, 43.2], [0, 43.2]], 'y', 28), BLEU, 1.8);
    var p = F.courant(U.ch([[-17, 0, 6], [-11, -7, 5], [-4, -10, 4], [0, -4, 4], [3, 2.2, 2], [9.8, 4, 1], [12.6, 5, 3], [17, 1, 6]], 5), { n: 30, c: BLEU, taille: .8, fondu: 1 });
    return simValve('soupape', {
      vit: .5,
      pose: function (o) {
        var l = mod.course * o; mod.clapetIn.position.y = mod.tigeIn.position.y = l; mod.volant.position.y = mod.yVolant + l;
        mod.volant.rotation.y = mod.tigeIn.rotation.y = o * 8 * Math.PI;
      },
      eau: function (o, deb, ch) {
        var l = mod.course * o;
        W.maj(deb, ch); W.teinte(vH, ch); W.teinte(vB, ch); passe(p, deb, 62 * k);
        p.P[5].c.y = (2.8 + l / 2) * k; p.P[5].h.setScalar(Math.max(.4, l / 2 - .4) * k); p.P[4].c.y = (1 + l / 2) * k;
      }
    });
  };

  // ===== VALVE : equerre =====
  /* Multi-tours à rondelle : la tige avance en tournant et écrase la rondelle sur le siège. L'eau arrive du mur et monte vers l'appareil. */
  SIMS.equerre = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, XS = mod.XS, c = new T.Color(), plein = new T.Color(BLEU), i, ph = [];
    U.vol(K.tour([[0, -84], [5.9, -84], [5.9, -3.8], [4, -2.7], [4, 6.6], [0, 6.6]], 'x', 24), BLEU, 2);
    var av = [U.vol(K.tour([[0, 6.9], [7.2, 6.9], [7.2, 21], [0, 21]], 'x', 28), BLEU, 1.8), U.vol(K.cyl(3, 31.5, 'y', 16), BLEU, 1.8, [XS, 23.4]),
      U.vol(new T.TubeGeometry(mod.courbe, 40, 2.3, 10, false), BLEU, 1.8, [XS, 0])];
    for (i = 0; i <= 8; i++) { var q = mod.courbe.getPoint(i / 8); ph.push([XS + q.x, q.y]); }
    var amont = F.courant(U.ch([[-84, 0], [-40, 0], [-4, 0]], 4), { n: 16, rayon: 4.6 * k, c: BLEU });
    var aval = F.courant(U.ch(ph, 1.8), { n: 18, rayon: 2 * k, c: BLEU });
    var p = F.courant(U.ch([[-5, 0, 3.4], [5, 0, 3.4], [7.6, 4.6, .6], [XS - 1, 6, 2.2], [XS, 12, 2.6], [XS, 38, 2.2]], 3), { n: 26, c: BLEU, taille: .7, fondu: .8 });
    return simValve('equerre', {
      vit: .55,
      pose: function (o) { mod.bloc.forEach(function (g) { g.position.x = mod.course * o; g.rotation.x = -o * 5 * Math.PI; }); },
      eau: function (o, deb, ch) {
        var a = Math.min(1, deb * 3);
        c.set(BLEU_P).lerp(plein, ch); av.forEach(function (v) { v.teinte(c); });
        amont.vit = 60 * k * deb; aval.vit = 110 * k * deb; amont.op = aval.op = a; amont.opPts = aval.opPts = .6 * a; passe(p, deb, 60 * k);
        p.P[2].c.x = (7.4 + mod.course * o / 2) * k; p.P[2].h.setScalar(Math.max(.4, mod.course * o / 2) * k);
      }
    });
  };

  // ===== VALVE : clapet =====
  /* Pas de curseur : « Sens de l'eau ». Normal : l'eau pousse le battant et passe. Retour : l'eau revient un instant, le battant retombe
     sur son siège et ferme ; la pression reste du côté de la sortie. */
  SIMS.clapet = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, W = eauTuyaux(F, U, K, T, [-105, -11], [17.3, 105], 8.3), o = 0, deb = 0, sens = 'normal', coteS = 1, coteE = 1;
    var vC = U.vol(K.tour([[0, -16], [12.6, -16], [17, -12.1], [17, 19.7], [0, 19.7]], 'y', 32), BLEU, 1.8);
    var p = F.courant(U.ch([[-17, 0, 7], [-8, -1, 6], [-1, -6, 4], [7, -7, 4.5], [13, -3, 6], [20, 0, 7]], 6), { n: 24, c: BLEU, taille: .8, fondu: 1 });
    return {
      frame: function (dt, on, mode) {
        sens = mode === 'retour' ? 'retour' : 'normal';
        var normal = sens === 'normal';
        o = vers(o, on && normal ? 1 : 0, dt, normal ? 1.5 : 2.2);
        deb += ((!on ? 0 : normal ? o : -.7 * o) - deb) * Math.min(1, dt * 5);
        coteE += ((normal ? 1 : 0) - coteE) * Math.min(1, dt * 3); coteS += ((normal ? Math.min(1, o * 4) : 1) - coteS) * Math.min(1, dt * 3);
        mod.battant.rotation.z = (15 + 47 * o) * Math.PI / 180;
        W.maj(deb, coteS, coteE); W.teinte(vC, coteS); passe(p, deb, 70 * k);
      },
      etat: function () { return { sens: sens, ouv: o, valeur: 0 }; }
    };
  };

  // ===== VALVE : papillon =====
  /* Quart de tour par crans (10 positions) : le disque, l'axe et la poignée tournent ensemble. Le disque reste dans le passage. */
  SIMS.papillon = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, W = eauTuyaux(F, U, K, T, [-200, -.6], [.6, 200], 24.2, { n: 40, vit: 120 });
    var p = F.courant(U.ch3([[-60, 0, 0, 18], [-14, 0, -12, 10], [14, 0, -12, 10], [60, 0, 0, 18]]), { n: 30, c: BLEU, taille: .9, fondu: 2 });
    return simValve('papillon', {
      vit: .8, cran: 100 / 9,
      pose: function (o) { var a = -(1 - o) * Math.PI / 2; mod.rot.forEach(function (g) { g.rotation.y = a; }); },
      eau: function (o, deb, ch) {
        var bord = 25.6 * Math.cos(o * Math.PI / 2), zc = (25 + bord) / 2, h = Math.max(.8, (25 - bord) / 2 * .8);
        W.maj(deb, ch); passe(p, deb, 95 * k);
        [1, 2].forEach(function (i) { p.P[i].c.z = -zc * k; p.P[i].h.set(h * k, 16 * k, h * k); });
      }
    });
  };


  // ===== VALVE : bonhomme =====
  /* « Robinet : ouvert / fermé ». Fermer : le couvercle s'enlève, la clé en T posée dans le gazon se lève, descend dans la boîte sur le bout
     de la tige, puis tourne d'un quart de tour avec la tige, la tête en té et la bille. L'eau s'arrête au robinet. Ouvrir : l'inverse. */
  SIMS.bonhomme = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), YR = mod.YR, D = Math.SQRT1_2, p = 0, deb = 0, ouv = 1, ferme = false, c = new T.Color(), plein = new T.Color(BLEU);
    var V = vues(E, mod, { terrain: 'tout', gros: 'robinet' });
    U.vol(K.cyl(75, mod.ZL[1] - mod.ZL[0] - 4, 'z', 32), BLEU, 1.6, [mod.XM, mod.YM, (mod.ZL[0] + mod.ZL[1]) / 2]);
    var gp = K.cyl(4.6, 62, 'y', 12); gp.rotateZ(-Math.PI / 4); U.vol(gp, BLEU, 2, [mod.XM + 103 * D, mod.YM + 103 * D]);
    var am = eauCourbe(F, U, T, mod.courbeE, 8.4, { n: 70 }), av = eauCourbe(F, U, T, mod.courbeS, 8.4, { n: 90 });
    U.vol(K.cyl(8.5, 11.6, 'x', 16), BLEU, 2, [-20, YR]); var vS = U.vol(K.cyl(8.5, 11.6, 'x', 16), BLEU, 2, [20, YR]);
    return {
      option: V.option,
      etape: V.etape,
      frame: function (dt, on, mode) {
        ferme = mode === 'ferme'; p = vers(p, ferme ? 1 : 0, dt, .3); V.frame();
        var u1 = lisse(p / .22), u2 = lisse((p - .06) / .3), u3 = lisse((p - .36) / .26), u4 = lisse((p - .64) / .3), a = -u4 * Math.PI / 2;
        mod.couv.position.set(-170 * u1, 22 * u1 + 80 * Math.sin(Math.PI * u1), -190 * u1);
        mod.cle.position.set(520 * (1 - u2), 12 + 238 * u2 + 240 * Math.sin(Math.PI * u2) - 550 * u3, -300 * (1 - u2));
        mod.cle.rotation.z = -Math.PI / 2 * (1 - u2); mod.cleS.rotation.y = Math.PI / 2 * (1 - u2) + a;
        mod.bille.rotation.y = mod.tete.rotation.y = mod.tige.rotation.y = a;
        ouv = 1 - u4; deb += ((on && ouv > .03 ? Math.min(1, ouv * 1.6) : 0) - deb) * Math.min(1, dt * 4);
        var ch = serre(ouv * 10, 0, 1); am.maj(deb, 1); av.maj(deb, ch); c.set(BLEU_P).lerp(plein, ch); vS.teinte(c);
      },
      etat: function () { return { valeur: 0, robinet: ferme ? 'ferme' : 'ouvert', ouv: ouv, vue: V.vue(), cle: p }; }
    };
  };

  // ===== VALVE : opercule =====
  /* Curseur « Ouverture » : la clé en T, le carré de manœuvre et la tige tournent sur place (environ 20 tours, à valider) ; l'opercule monte dans le chapeau. */
  SIMS.opercule = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, YV = mod.YV, V = vues(E, mod, { terrain: 'tout', gros: 'vanne' });
    var W = eauTuyaux(F, U, K, T, [-1598, -24], [24, 1598], 74, { n: 60, vit: 1200, op: 1.3 });
    [W.E, W.S].forEach(function (q) { q.v.m.position.y = YV * k; [q.c.ruban, q.c.pt].forEach(function (m) { m.position.y = YV * k; }); });
    var vC = U.vol(K.tour([[0, -75], [98, -75], [98, 176], [90, 180], [76, 250], [40, 292], [0, 292]], 'y', 32), BLEU, 1.1, [0, YV]);
    var S = simValve('vanne', {
      vit: .22,
      pose: function (o) { mod.opercule.position.y = YV + mod.course * o; mod.tige.rotation.y = mod.cle.rotation.y = o * 40 * Math.PI; },
      eau: function (o, deb, ch) { W.maj(deb, ch); W.teinte(vC, ch); V.frame(); }
    }), etat = S.etat;
    S.option = V.option; S.etape = V.etape;
    S.etat = function () { var s = etat(); s.vue = V.vue(); s.tours = Math.round(s.ouv * 20); return s; };
    return S;
  };

  // ===== VALVE : prise =====
  /* « Robinet : ouvert / fermé » : le boisseau tourne d'un quart de tour ; son canal se met en travers et l'eau s'arrête au boisseau. */
  SIMS.prise = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, D = Math.SQRT1_2, o = 1, deb = 0, ferme = false;
    function axe(geo, y) { geo.rotateZ(-Math.PI / 4); return U.vol(geo, BLEU, 2, [y * D, y * D]); }
    U.vol(K.cyl(74.5, 456, 'z', 40), BLEU, 1.1);
    axe(K.cyl(4.6, 46, 'y', 12), 96);
    var canal = U.dans(mod.boisseau, K.cyl(4.6, 19, 'y', 12), BLEU, 2), vS = axe(K.cyl(4.6, 9, 'y', 12), 143);
    var av = eauCourbe(F, U, T, mod.courbe, 8.4, { n: 40, vit: 110, taille: .8, seg: 120 });
    var p = F.courant(U.ch([[60 * D, 60 * D, 5], [78 * D, 78 * D, 4], [128 * D, 128 * D, 4], [150 * D, 150 * D, 6]], 4), { n: 18, c: BLEU, taille: .7, fondu: .8 });
    return {
      frame: function (dt, on, mode) {
        ferme = mode === 'ferme'; o = vers(o, ferme ? 0 : 1, dt, 1.1);
        mod.boisseau.rotation.z = (1 - o) * Math.PI / 2;
        deb += ((on && o > .05 ? Math.min(1, o * 1.4) : 0) - deb) * Math.min(1, dt * 4);
        var ch = serre(o * 10, 0, 1); av.maj(deb, ch); av.v.teinte && W(vS, ch); passe(p, deb, 80 * k);
      },
      etat: function () { return { valeur: 0, robinet: ferme ? 'ferme' : 'ouvert', ouv: o }; }
    };
    function W(v, ch) { var c = new T.Color(BLEU_P).lerp(new T.Color(BLEU), ch); v.teinte(c); }
  };

  // ===== VALVE : bornefontaine =====
  /* « Borne : fermée / ouverte ». Ouverte : l'écrou de manœuvre fait descendre la tige, le clapet principal s'écarte du siège vers le bas,
     le patin bouche l'orifice de drainage et le corps se remplit. Fermée : le clapet remonte, le patin dégage l'orifice et le corps se vide
     dans la pierre nette (le niveau descend). */
  SIMS.bornefontaine = function (E, mod, F) {
    var K = mod.K, U = versMM(F, mod), k = U.k, YB = mod.YB, o = 0, niv = 0, ouverte = false, HAUT = 2422, V = vues(E, mod, { terrain: 'tout', gros: 'pied' });
    U.vol(K.cyl(74, 1622, 'x', 28), BLEU, 1.3, [-889, YB]);
    U.vol(K.tour([[0, -2108], [95, -2108], [108, -2095], [108, -1902], [0, -1902]], 'y', 32), BLEU, 1.3);
    var gc = K.cyl(88, 1, 'y', 32); gc.translate(0, .5, 0); var vB = U.vol(gc, BLEU, 1.3, [0, -1868]);
    var monte = F.courant(U.ch([[-320, YB, 50], [-60, YB, 55], [72, -1975, 16], [94, -1925, 8], [74, -1870, 12], [0, -1700, 60], [0, -900, 70], [0, 300, 70]], 30), { n: 70, c: BLEU, taille: .5, fondu: 3 });
    var vide = F.courant(U.ch([[80, -1830, 5], [97, -1830, 4], [150, -1846, 12], [240, -1905, 30], [340, -2010, 50], [420, -2150, 70]], 10), { n: 40, c: BLEU, taille: .45, fondu: 1.5 });
    return {
      option: V.option, etape: V.etape,
      frame: function (dt, on, mode) {
        ouverte = mode === 'ouverte'; o = vers(o, ouverte ? 1 : 0, dt, .45); V.frame();
        mod.tige.position.y = mod.clapet.position.y = mod.drain.position.y = -mod.course * o; mod.ecrou.rotation.y = o * 24 * Math.PI;
        var avant = niv; if (o > .5) niv = vers(niv, 1, dt, .55); else if (o < .25) niv = vers(niv, 0, dt, .15);
        vB.m.scale.y = Math.max(.001, niv * HAUT); vB.op = niv > .004 ? 1 : 0;
        passe(monte, on && niv > avant ? 1 : 0, 900 * k); passe(vide, on && niv < avant ? 1 : 0, 300 * k);
      },
      etat: function () { return { valeur: 0, borne: ouverte ? 'ouverte' : 'fermee', ouv: o, niveau: niv, vue: V.vue() }; }
    };
  };

  // ===== VALVE : ventouse =====
  /* « Air dans la conduite : non / oui ». Oui : l'air monte dans le corps, le niveau d'eau baisse, le flotteur descend, le levier dégage
     l'orifice et l'air sort. Non : l'eau remonte, le flotteur remonte et le bouchon du levier referme l'orifice. */
  SIMS.ventouse = function (E, mod, F) {
    var K = mod.K, T = E.THREE, U = versMM(F, mod), k = U.k, YP = mod.YP, air = false, niv = 1, souffle = 0, V = vues(E, mod, { terrain: 'tout', gros: 'ventouse' });
    var W = eauTuyaux(F, U, K, T, [-1498, -1], [1, 1498], 74, { n: 40, vit: 500, op: 1.3 });
    [W.E, W.S].forEach(function (q) { q.v.m.position.y = YP * k; [q.c.ruban, q.c.pt].forEach(function (m) { m.position.y = YP * k; }); });
    U.vol(K.cyl(11.5, 206, 'y', 12), BLEU, 2, [0, YP + 179]);
    var ge = K.cyl(66, 1, 'y', 28); ge.translate(0, .5, 0); var vE = U.vol(ge, BLEU, 1.6, [0, YP + 284]);
    var ga = K.cyl(66, 1, 'y', 28); ga.translate(0, .5, 0); var vA = U.vol(ga, AIR, 1.3, [0, YP + 284]);
    var bul = F.courant(U.ch([[-640, YP + 66, 8], [-200, YP + 66, 8], [-30, YP + 68, 7], [0, YP + 100, 8], [0, YP + 270, 8], [0, YP + 330, 30], [0, YP + 440, 20], [0, YP + 452, 2], [0, YP + 520, 2], [10, YP + 600, 14], [30, YP + 720, 30]], 8),
      { n: 46, bulle: true, taille: .45, fondu: 1.5 });
    return {
      option: V.option, etape: V.etape,
      frame: function (dt, on, mode) {
        air = mode === 'oui'; niv = vers(niv, air ? 0 : 1, dt, air ? .5 : .32); V.frame();
        var niveau = 352 + 100 * niv, a = -20 * Math.PI / 180 * lisse((1 - niv) * 1.3);
        vE.m.scale.y = niveau - 284; vA.m.position.y = (YP + niveau) * k; vA.m.scale.y = Math.max(.001, 455 - niveau); vA.op = niv < .985 ? 1 : 0;
        mod.levier.rotation.z = a; mod.flotteur.position.set(-46 + 76 * Math.cos(a), YP + 440.5 + 76 * Math.sin(a) - 76, 0);
        souffle += ((on && air ? 1 : 0) - souffle) * Math.min(1, dt * 3); passe(bul, souffle, 240 * k); bul.opPts = 1;
        W.maj(on ? .3 : 0, 1);
      },
      etat: function () { return { valeur: 0, air: air ? 'oui' : 'non', niveau: niv, vue: V.vue() }; }
    };
  };

/*__SIMS__*/

  function creer(E, mod, id) {
    var F = flux(E, mod), S = SIMS[id](E, mod, F), on = false, mode = '', M = {};
    M.actif = function () { return on; };
    M.set = function (v) { on = !!v; };
    M.setMode = function (m) { mode = m; };
    M.setValeur = function (v, instant) { if (S.valeur) S.valeur(v, instant); };   // curseur de la pièce (aquastat : température de l'eau)
    M.setEtape = function (e) { if (S.etape) S.etape(e); };
    M.setOption = function (id, v) { if (S.option) S.option(id, v); };          // 2e commande de la pièce (valve de zone : levier manuel)                       // réglage propre à une étape guidée (relais : phase)
    M.etat = function () { return S.etat(); };
    M.frame = function (dt) {
      F.op += ((on ? 1 : 0) - F.op) * Math.min(1, dt * 2.5);
      S.frame(dt, on, mode); F.dessiner(dt);
    };
    M.stabiliser = function () { for (var k = 0; k < 60; k++) M.frame(.1); };   // place d'un coup l'état stable (captures, liens directs)
    M.liberer = function () { F.liberer(); };
    M.frame(0);
    return M;
  }

  C3.eau = Object.freeze({ creer: creer });
})(Ventilation3D);
