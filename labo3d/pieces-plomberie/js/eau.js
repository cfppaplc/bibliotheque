/* =====================================================================
   Ventilation3D.eau — Pièces de plomberie 3D « en marche » :
   l'eau se voit SANS FLÈCHES, comme l'air de l'échangeur d'air : un voile
   léger qui glisse dans le passage (ruban) + une fine poussière de points.
   Bleu = eau potable, jaune-vert = eau contaminée (dispositif antirefoulement). L'eau immobile est un volume
   de couleur (coupé par le plan de coupe).
   Une animation par pièce : C3.eau.creer(E, mod, id).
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


  var SIMS = {};
  var BLEU_P = '#7cc4ff', CONTA = '#b9c84a';
  C3.COULEURS.bleuPale = BLEU_P; C3.COULEURS.conta = CONTA;
  function versMM(F, mod) {   // les modèles sont en millimètres (groupe à l'échelle k) : l'eau est mise à la même échelle
    var k = mod.k;
    return { k: k,
      g: function (geo) { geo.scale(k, k, k); return geo; },
      ch: function (pts, h) { return pts.map(function (p) { return [p[0] * k, p[1] * k, 0, (p[2] || h) * k, (p[2] || h) * k, (p[2] || h) * k]; }); },
      vol: function (geo, coul, op, pos) { geo.scale(k, k, k); return F.volume(geo, coul, op, pos ? [pos[0] * k, pos[1] * k, (pos[2] || 0) * k] : null); } };
  }
  function vers(a, b, dt, v) { return Math.abs(b - a) <= v * dt ? b : a + (b > a ? v : -v) * dt; }

  /* ---------- 1. Réducteur de pression : le ressort ouvre, la pression de sortie sous la membrane referme.
     Curseur : pression d'entrée. Option : réglage (25, 50 ou 75 lb/po²). Mode : robinet ouvert / fermé.
     Modèle simplifié POUR L'EXEMPLE (à valider) : robinet fermé, la sortie monte au réglage et le clapet ferme ;
     robinet ouvert, la sortie baisse de quelques lb/po² et le clapet s'ouvre d'autant plus que l'entrée est basse. ---------- */
  SIMS.reducteur = function (E, mod, F) {
    var K = mod.K, U = versMM(F, mod), k = U.k;
    var pin = 100, reg = 50, pinA = 100, regA = 50, pout = 50, lev = 0, deb = 0, ouvert = false;
    U.vol(K.cyl(9.4, 177.5, 'x', 20), BLEU, 1.2, [-101.25, 0]);
    U.vol(K.cyl(12.8, 41.6, 'y', 24), BLEU, 1.2, [0, -9]);
    U.vol(K.tour([[0, 9.6], [6.9, 9.6], [6.9, 16.1], [31.8, 16.1], [37.8, 21], [37.8, 26], [0, 26]], 'y', 32), BLEU_P, 1.3);
    U.vol(K.cyl(6.9, 7.6, 'y', 16), BLEU_P, 1.3, [24.5, 12.6]);
    U.vol(K.cyl(9.4, 172.5, 'x', 20), BLEU_P, 1.3, [103.75, 0]);
    var amont = F.courant(U.ch([[-190, 0], [-60, 0], [-13, 0]], 6), { n: 30, rayon: 7 * k, c: BLEU });
    var g1 = F.courant(U.ch([[-13, 1, 3], [-11.6, 6, 1], [-10.4, 10, .7], [-6, 12.4, .9], [-4.6, 17, 1.8], [-6, 21, 3], [8, 21.5, 3]], 1), { n: 16, c: BLEU, c1: BLEU_P, taille: .8, fondu: .5 });
    var g2 = F.courant(U.ch([[-13, -3, 3], [-9, -16, 4], [6, -15, 4], [11.6, 2, 1.2], [11.6, 6, 1], [10.4, 10, .7], [6, 12.4, .9], [4.6, 17, 1.8], [10, 21, 3]], 1), { n: 20, c: BLEU, c1: BLEU_P, taille: .8, fondu: .5 });
    var aval = F.courant(U.ch([[6, 21, 3], [18, 20.5, 3.5], [24.5, 16, 4.5], [24.5, 9, 4.5], [30, 2, 6], [44, 0, 6], [190, 0, 6]], 6), { n: 34, rayon: 6 * k, c: BLEU_P });
    return {
      valeur: function (v) { pin = serre(Number(v) || 0, 40, 150); },
      option: function (id, v) { if (id === 'reglage') reg = serre(Number(v) || 50, 25, 75); },
      etape: function (e) { if (e && e.reglage) reg = e.reglage; },
      frame: function (dt, on, mode) {
        ouvert = on && mode === 'ouvert';
        pinA = vers(pinA, pin, dt, 160); regA = vers(regA, reg, dt, 40);
        var cible = ouvert ? Math.max(0, Math.min(regA - 4, pinA - 5)) : Math.min(regA, pinA);
        pout = vers(pout, cible, dt, 30);
        var o = !ouvert ? 0 : (pinA - 5 <= regA - 4 ? 1 : serre(Math.sqrt(8 / Math.max(1, pinA - cible)), .18, 1));
        lev += (o - lev) * Math.min(1, dt * 5); deb += ((ouvert ? .55 + .45 * Math.min(1, cible / 45) : 0) - deb) * Math.min(1, dt * 3);
        var L = 4.5 * lev, tip = 92 - (regA - 25) / 50 * 12, bas = 31 - L;
        mod.clapetIn.position.y = mod.plateauxIn.position.y = -L; mod.memb.userData.pose(-L);
        mod.visIn.position.y = tip; mod.ressort.position.y = bas; mod.ressort.scale.y = (tip - 4 - bas) / 50;
        mod.manoE.set(pinA); mod.manoS.set(pout);
        amont.vit = aval.vit = 30 * deb; g1.vit = g2.vit = 20 * deb;
        amont.op = aval.op = Math.min(1, deb * 3); amont.opPts = aval.opPts = .6 * Math.min(1, deb * 3);
        g1.op = g2.op = Math.min(1, deb * 3); g1.opPts = g2.opPts = .9;
      },
      etat: function () { return { valeur: pin, pin: pinA, pout: pout, reg: reg, reglage: String(reg), ouvert: ouvert, ouv: lev }; }
    };
  };


  /* ---------- 2. Dispositif antirefoulement à pression réduite. Modes : normal, la pression de la ville chute (siphonnage),
     contre-pression, premier clapet qui fuit, second clapet qui fuit. La soupape de décharge s'ouvre dès que la zone n'est plus
     à au moins quelques lb/po² sous l'entrée. Pressions D'EXEMPLE (à valider). Eau aval « contaminée » : jaune-vert. ---------- */
  SIMS.dar = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, YR = mod.YR, C1 = mod.clapets[1], C2 = mod.clapets[2];
    var CIB = { normal: [1, 1, 60, 53, 51], siphon: [0, 0, 0, 0, 45], contre: [0, 0, 60, 53, 90], fuite1: [.16, 0, 60, 58, 51], fuite2: [0, .16, 60, 58, 90] };
    var o1 = 0, o2 = 0, rel = 0, pI = 60, pZ = 53, pO = 51, zc = 0, zf = 1, oc = 0, deb = 0, dech = 0, m = 'normal', actif = false;
    var cB = new T.Color(BLEU), cC = new T.Color(CONTA), cz = new T.Color(), co = new T.Color();
    var vIn = [U.vol(K.cyl(9.3, 153, 'x', 20), BLEU, 1.6, [-138.5, 0]), U.vol(K.cyl(16.8, 14, 'x', 24), BLEU, 1.6, [-51, 0]), U.vol(K.cyl(8.9, 6.4, 'x', 20), BLEU, 1.6, [-40.8, 0]),
      U.vol(K.cyl(2.4, 22, 'y', 10), BLEU, 1.6, [-48, -28]), U.vol(K.cyl(17.4, 15, 'x', 24), BLEU, 1.6, [-38.7, YR])];
    var vZ = [U.vol(K.cyl(18.8, 53.6, 'x', 28), BLEU, 1.6, [-13, 0]), U.vol(K.cyl(5.3, 21.5, 'y', 14), BLEU, 1.6, [3, -29.75]), U.vol(K.cyl(13.8, 40.8, 'x', 24), BLEU, 1.6, [-8.6, YR])];
    var vO = [U.vol(K.cyl(18.8, 37.8, 'x', 28), BLEU, 1.6, [37.1, 0]), U.vol(K.cyl(9.3, 156, 'x', 20), BLEU, 1.6, [134, 0])];
    var vD = [U.vol(K.cyl(11.3, 19.6, 'x', 20), BLEU, 1.6, [26, YR]), U.vol(K.cyl(7.3, 26, 'y', 14), BLEU, 1.6, [26, -77])];
    var HAUT = [[-45, 0, 5], [-38.5, 0, 5], [-34.5, 13, 2], [-29, 16.5, 2], [-23, 11, 5], [-6, 0, 9], [12, 0, 6], [19.5, 0, 5], [23.5, 13, 2], [29, 16.5, 2], [35, 11, 5], [54, 0, 8], [70, 0, 6], [212, 0, 6]];
    var amont = F.courant(U.ch([[-212, 0], [-60, 0], [-45, 0]], 6), { n: 26, rayon: 7 * k, c: BLEU });
    var h1 = F.courant(U.ch(HAUT, 5), { n: 46, c: BLEU, fondu: 1 }), h2 = F.courant(U.ch(HAUT.map(function (p) { return [p[0], -p[1], p[2]]; }), 5), { n: 46, c: BLEU, fondu: 1 });
    var aval = F.courant(U.ch([[60, 0], [212, 0]], 6), { n: 0, rayon: 7 * k, c: BLEU });
    var f1 = F.courant(U.ch([[-46, 4, 4], [-39, 8, 1.5], [-36.6, 13.4, .7], [-31, 16.5, 1.5], [-20, 12, 4], [-6, 2, 8]], 2), { n: 12, c: BLEU, taille: .8, fondu: .6 });
    var f2 = F.courant(U.ch([[44, 4, 8], [30, 16.5, 1.5], [21.4, 13.4, .7], [17, 8, 1.5], [8, 0, 6], [-4, -6, 8]], 2), { n: 12, c: CONTA, taille: .8, fondu: .6 });
    var versD = F.courant(U.ch([[-2, -8, 8], [3, -20, 3.5], [3, -39, 3.5], [2.5, -43.5, 2], [7.5, -44.6, 1.4], [8.6, -49, 1.6], [13, YR, 3.5], [22, YR - 1, 6], [26, YR - 10, 5], [26, -90, 5]], 3), { n: 30, c: BLEU, fondu: .8 });
    var chute = F.courant(U.ch([[26, -88, 4.5], [26, -122, 3.6], [26, -160, 7], [26, -200, 7], [26, -252, 8]], 4), { n: 34, rayon: 4.2 * k, c: BLEU, dense: 1.3, fondu: .8 });
    return {
      frame: function (dt, on, mode) {
        actif = on; m = CIB[mode] ? mode : 'normal';
        var c = CIB[m], a = Math.min(1, dt * 5);
        o1 += ((on ? c[0] : 0) - o1) * a; o2 += ((on ? c[1] : 0) - o2) * a;
        pI = vers(pI, on ? c[2] : 60, dt, 70); pO = vers(pO, on ? c[4] : 51, dt, 45);
        pZ = vers(pZ, on ? c[3] : 53, dt, m === 'siphon' ? 22 : 9);
        zf = vers(zf, on && m === 'siphon' ? 0 : 1, dt, m === 'siphon' ? .3 : .8);
        zc = vers(zc, on && m === 'fuite2' ? 1 : 0, dt, .45); oc = vers(oc, on && m !== 'normal' ? 1 : 0, dt, .8);
        rel += ((pI - pZ < 3.5 ? .8 : 0) - rel) * a;
        var coule = on && rel > .25 && (m === 'fuite1' || m === 'fuite2' || (m === 'siphon' && zf > .04));
        dech += ((coule ? 1 : 0) - dech) * Math.min(1, dt * 3); deb += ((on && m === 'normal' ? 1 : 0) - deb) * Math.min(1, dt * 2.5);
        /* mécanique */
        [[C1, o1], [C2, o2]].forEach(function (q) { q[0].g.position.x = 7 * q[1]; q[0].r.position.x = q[0].x0 + 7 + 7 * q[1]; q[0].r.scale.x = (22 - 7 * q[1]) / 22; });
        mod.soupapeIn.position.x = -5 * rel; mod.memb.userData.pose(-5 * rel); mod.ressortR.position.x = -25 - 5 * rel; mod.ressortR.scale.x = (36.5 + 5 * rel) / 36.5;
        mod.manos.E.set(pI); mod.manos.Z.set(pZ); mod.manos.S.set(pO);
        /* eau */
        cz.copy(cB).lerp(cC, zc); co.copy(cB).lerp(cC, oc);
        vZ.forEach(function (v) { v.teinte(cz); v.op = zf; }); vO.forEach(function (v) { v.teinte(co); });
        vIn.forEach(function (v) { v.op = m === 'siphon' && on ? .35 : 1; });
        vD.forEach(function (v) { v.teinte(cz); v.op = dech; });
        var d3 = Math.min(1, deb * 3);
        amont.vit = h1.vit = h2.vit = aval.vit = 28 * deb; amont.op = h1.op = h2.op = aval.op = d3; amont.opPts = .6 * d3; h1.opPts = h2.opPts = .75 * d3;
        var q1 = on && m === 'fuite1' ? 1 : 0, q2 = on && m === 'fuite2' ? 1 : 0;
        f1.vit = 7; f1.op = q1; f1.opPts = .9; f2.vit = 7; f2.op = q2; f2.opPts = .9;
        versD.c0.copy(cz); versD.c1.copy(cz); chute.c0.copy(cz); chute.c1.copy(cz);
        versD.vit = 16; versD.op = dech; versD.opPts = .85; chute.vit = 60; chute.op = dech; chute.opPts = .8;
      },
      etat: function () { return { pI: pI, pZ: pZ, pO: pO, c1: o1, c2: o2, decharge: rel > .25, coule: dech > .3, mode: m }; }
    };
  };


  /* ---------- 3. Pompe à jet : le pressostat démarre la pompe à 30 lb/po² et l'arrête à 50 (exemple, à valider).
     Mode : robinet de la maison ouvert / fermé. Option : amorcée / désamorcée (la roue tourne à vide, pas d'eau ;
     en la réamorçant, le bouchon se lève et le corps se remplit). Débits et vitesses SANS échelle. ---------- */
  SIMS.pompejet = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, YA = mod.YA, XR = mod.XR, YT = YA + 172, DEM = 30, ARR = 50;
    var p = 40, marche = false, amorce = 'oui', am = 1, tourne = 0, tap = false, bou = 0, pied = 0, fV = -1, dR = 0, dM = 0, dT = 0, vo = 0;
    function tube(c, r) { return new T.TubeGeometry(c, 60, r, 8, false); }
    var vAm = [U.vol(tube(mod.courbeAsp, 17.2), BLEU, 1.2), U.vol(K.cyl(16.8, 48, 'y', 16), BLEU, 1.2, [-178, YA - 46]),
      U.vol(K.cyl(23.6, 133, 'x', 24), BLEU, 1.2, [-123.5, YA]), U.vol(K.tour([[0, -56.5], [91.5, -56.5], [91.5, 41.5], [0, 41.5]], 'x', 40), BLEU, 1.2, [0, YA]),
      U.vol(K.cyl(8.3, 164, 'x', 12), BLEU, 1.2, [-139.75, YA + 50]), U.vol(K.cyl(13.8, 92, 'y', 16), BLEU, 1.2, [10, YA + 136]), U.vol(K.cyl(12.8, 46, 'x', 16), BLEU, 1.2, [35, YT])];
    mod.courbesRef.forEach(function (c) { U.vol(tube(c, 12.8), BLEU, 1.2); }); U.vol(K.cyl(12.8, 40, 'x', 12), BLEU, 1.2, [640, 60]); U.vol(K.cyl(12.8, 66, 'y', 16), BLEU, 1.2, [XR, 93]);
    var geoE = K.dyn(11, 32); F.volume(geoE, BLEU, 1.3, [XR * k, 0, 0]);
    var asp = F.courant(U.ch([[-470, -690], [-470, -620], [-470, 40], [-458, 74], [-425, 84], [-215, 84], [-186, 92], [-178, 112], [-178, YA - 30], [-181, YA - 6]], 12), { n: 60, rayon: 12 * k, c: BLEU });
    var jet = F.courant(U.ch([[-204, YA, 4], [-190, YA, 3], [-176, YA, 2], [-160, YA, 5], [-141, YA, 5.5], [-100, YA, 9], [-40, YA, 16], [-10, YA, 16]], 4), { n: 40, rayon: 5 * k, c: BLEU, dense: 1.4, fondu: .6 });
    var haut = F.courant(U.ch([[-4, YA + 16, 6], [2, YA + 40, 5], [4, YA + 64, 4], [8, YA + 90, 4], [10, YA + 110, 9], [10, YA + 162, 9], [22, YT, 9], [58, YT, 9]], 5), { n: 36, c: BLEU, fondu: .8 });
    var bas = F.courant(U.ch([[-4, YA - 16, 6], [2, YA - 40, 5], [4, YA - 64, 4], [-8, YA - 89, 2.5], [-38, YA - 84, 5], [-46, YA - 50, 8]], 5), { n: 22, c: BLEU, fondu: .8 });
    var retour = F.courant(U.ch([[4, YA + 66, 3], [-8, YA + 89, 2.5], [-34, YA + 86, 4], [-50, YA + 62, 6], [-60, YA + 50, 6], [-140, YA + 50, 6], [-208, YA + 50, 6], [-217, YA + 40, 6], [-217, YA + 16, 6], [-210, YA + 2, 5], [-202, YA, 4]], 5), { n: 46, rayon: 6 * k, c: BLEU, fondu: .8 });
    var ref = F.courant(U.ch([[58, YT], [398, YT], [410, YT - 12], [410, 72], [422, 60], [630, 60], [640, 72], [640, 126], [640, 180]], 9), { n: 60, rayon: 9 * k, c: BLEU });
    var duRes = F.courant(U.ch([[640, 180], [640, 72], [652, 60], [700, 60]], 9), { n: 16, rayon: 9 * k, c: BLEU, fondu: 1 });
    var maison = F.courant(U.ch([[660, 60], [888, 60], [900, 72], [900, 548], [912, 560], [962, 560], [1000, 560], [1004, 548], [1004, 530]], 8), { n: 46, rayon: 9 * k, c: BLEU });
    var chute = F.courant(U.ch([[1004, 528, 5], [1004, 300, 7], [1004, 8, 10]], 6), { n: 30, rayon: 5 * k, c: BLEU, dense: 1.3 });
    var rempl = F.courant(U.ch([[10, YA + 262, 4], [10, YA + 200, 5], [10, YA + 110, 9], [2, YA + 60, 14]], 6), { n: 24, rayon: 5 * k, c: BLEU, dense: 1.3, fondu: 1 });
    return {
      option: function (id, v) { if (id === 'amorce') amorce = v === 'non' ? 'non' : 'oui'; },
      etape: function (e) { if (e && e.amorce) amorce = e.amorce; if (e && e.p !== undefined) p = e.p; },
      frame: function (dt, on, mode) {
        tap = on && mode === 'ouvert';
        var veut = amorce === 'oui' ? 1 : 0, remplit = on && veut === 1 && am < 1;
        am = vers(am, veut, dt, veut ? .4 : .7); bou += ((remplit ? 1 : 0) - bou) * Math.min(1, dt * 6);
        if (!on) marche = false; else if (p <= DEM) marche = true; else if (p >= ARR) marche = false;
        var eff = marche && am > .98, coule = tap && p > 1;
        p = serre(p + ((eff ? 5 : 0) - (coule ? 3.2 : 0)) * dt, 0, ARR + .4);
        tourne += ((marche ? 1 : 0) - tourne) * Math.min(1, dt * 3); mod.roueIn.rotation.x -= tourne * dt * 15;
        dR += ((eff ? 1 : 0) - dR) * Math.min(1, dt * 3); dM += ((coule ? 1 : 0) - dM) * Math.min(1, dt * 3); dT += ((coule && !eff ? 1 : 0) - dT) * Math.min(1, dt * 3);
        pied += ((eff ? 1 : 0) - pied) * Math.min(1, dt * 5); mod.piedIn.position.y = 9 * pied;
        mod.bouchonIn.position.y = 46 * bou; vo += ((tap ? 1 : 0) - vo) * Math.min(1, dt * 5); mod.volant.rotation.y = 1.3 * vo;
        mod.mano.set(p);
        var f = serre((p - 22) / 28, 0, 1);
        if (Math.abs(f - fV) > .003) { fV = f; mod.vessie.userData.maj(mod.vessiePts(f, 0), true); geoE.userData.maj(mod.vessiePts(f, 4).map(function (q) { return [q[0] * k, q[1] * k]; }), false); }
        vAm.forEach(function (v) { v.op = am; });
        var a3 = Math.min(1, dR * 3);
        asp.vit = 26 * dR; jet.vit = 60 * dR; haut.vit = bas.vit = 30 * dR; retour.vit = 34 * dR; ref.vit = 26 * dR;
        asp.op = jet.op = haut.op = bas.op = retour.op = ref.op = a3; asp.opPts = ref.opPts = .6 * a3; jet.opPts = haut.opPts = bas.opPts = retour.opPts = .8 * a3;
        var m3 = Math.min(1, dM * 3); maison.vit = 26 * dM; chute.vit = 55; maison.op = chute.op = m3; maison.opPts = .6 * m3; chute.opPts = .8 * m3;
        duRes.vit = 22 * dT; duRes.op = Math.min(1, dT * 3); duRes.opPts = .6 * duRes.op;
        rempl.vit = 40; rempl.op = bou; rempl.opPts = .85 * bou;
      },
      etat: function () { return { p: p, marche: marche, amorce: amorce, amorcee: am > .98, ouvert: tap, avide: marche && am <= .98, pompe: marche && am > .98 }; }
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
