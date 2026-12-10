/* =====================================================================
   Ventilation3D.eau — Pièces de chauffage 3D « en marche » :
   l'eau se voit SANS FLÈCHES, comme l'air de l'échangeur d'air : un voile
   léger qui glisse dans le passage (ruban) + une fine poussière de points.
   Rouge = eau chaude du départ, bleu = eau de retour, orange = eau
   mélangée ou tiède, bulles blanches = air. L'eau immobile est un volume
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

  /* ---------- 1. Circulateur : la roue tourne, l'eau entre au centre et sort sur le côté ---------- */
  SIMS.circulateur = function (E, mod, F) {
    var K = mod.K, debit = 0, bloc = 0, i, tps = 0;
    var entree = F.courant(F.ch([[0, -26], [0, -14], [-2.2, -10.6], [-5.2, -8.2], [-6, -5], [-5.4, -1.6], [-3.4, -.2], [-1.2, 0]], 1.5), { n: 50, rayon: 2.4 });
    var sortie = F.courant(F.ch([[0, 2.5], [0, 9], [0, 14], [0, 26]], 1.5), { n: 40, rayon: 2.4 });
    F.volume(K.tour([[0, -3], [9.4, -3], [10.1, -1.2], [10.1, 1.5], [9.4, 3], [0, 3]], 'x', 40), ROUGE, .22);
    F.volume(K.cyl(4.05, 15.8, 'x', 28), ROUGE, .22, [12.9, 0, 0]);
    var tourb = F.nuage(70), pts = [], poche = F.nuage(14, true), pp = [];
    for (i = 0; i < 70; i++) pts.push({ r: 3.6 + Math.random() * 6, a: Math.random() * 6.283, x: -2.2 + Math.random() * 4, k: Math.random() });
    for (i = 0; i < 14; i++) pp.push([-2.2 + Math.random() * 4.4, 8.5 + Math.random() * 1.3, -2.5 + Math.random() * 3.2, Math.random() * 6.283]);
    return {
      frame: function (dt, on, mode) {
        tps += dt;
        debit += ((on && mode !== 'bloque' ? 1 : 0) - debit) * Math.min(1, dt * 1.5);
        bloc += ((on && mode === 'bloque' ? 1 : 0) - bloc) * Math.min(1, dt * 2);
        mod.tournants.forEach(function (r) { r.rotation.x += debit * 8 * dt; });
        entree.vit = sortie.vit = 16 * debit; entree.op = sortie.op = .5 + .5 * debit; entree.opPts = sortie.opPts = .6 * debit;
        pts.forEach(function (p, j) {   // l'eau tourne avec la roue et s'éloigne du centre
          p.a += debit * (5 + 2 * p.k) * dt; p.r += debit * 1.7 * dt; if (p.r > 9.7) p.r = 3.6;
          tourb.pose(j, p.x, p.r * Math.cos(p.a), p.r * Math.sin(p.a), 1, .9 + .4 * p.k);
        });
        tourb.op = .6 * debit; tourb.fin();
        pp.forEach(function (q, j) { poche.pose(j, q[0], q[1] + .12 * Math.sin(tps * 2 + q[3]), q[2], 1, 1.1); });   // air pris dans le haut du corps
        poche.op = bloc; poche.fin();
      },
      etat: function () { return { debit: debit }; }
    };
  };

  /* ---------- 2. Vase d'expansion : la membrane suit le volume de l'eau ---------- */
  SIMS.vase = function (E, mod, F) {
    var T = E.THREE, PI = Math.PI, d = 7.5, dAff = 99, temp = 0, p = .3, fuite = 0, tps = 0, cE = new T.Color(), tmp = new T.Color();
    var CIBLES = { froid: { d: 7.5, temp: 0, p: .3, fuite: 0 }, chaud: { d: -4.5, temp: 1, p: .5, fuite: 0 }, crevee: { d: -10, temp: 1, p: .93, fuite: 1 } };
    var eau = F.volume(mod.geoEau, BLEU, .5), eauBas = F.volume(mod.geoAir, ROUGE, .5);
    var reseau = F.courant(F.ch([[-15.6, 25], [15.6, 25]], 1.1), { n: 26, rayon: 1.6 });
    var col = F.courant([[0, 24, 0, .8, .3, .8], [0, 20, 0, .8, .3, .8], [0, 15.5, 0, 1, .3, 1], [0, 11, 0, 5, 1, 5]], { n: 36, opPts: 1 });
    var trou = F.courant([[5, 3, 0, .5, .3, .5], [5, -9, 0, 1.6, .5, 1.6]], { n: 16, opPts: 1 });
    return {
      frame: function (dt, on, mode) {
        tps += dt;
        var c = CIBLES[on ? mode : 'froid'] || CIBLES.froid, d0 = d;
        d += (c.d - d) * Math.min(1, dt * .9); var dd = dt > 0 ? (d - d0) / dt : 0;
        temp += (c.temp - temp) * Math.min(1, dt * .8); fuite += (c.fuite - fuite) * Math.min(1, dt * .7);
        p += (c.p + (c.fuite ? .035 * Math.sin(tps * 3) : 0) - p) * Math.min(1, dt * 1.2);
        if (Math.abs(d - dAff) > .01) { mod.forme(d); dAff = d; }
        teinteEau(T, cE, temp, tmp);
        eau.teinte(cE); eauBas.teinte(cE); eauBas.op = fuite;
        reseau.c0.copy(cE); reseau.c1.copy(cE); reseau.vit = 10; reseau.op = 1;
        col.c0.copy(cE); col.c1.copy(cE); col.vit = serre(-dd * 6, -16, 16); col.op = Math.min(1, Math.abs(dd) * 1.5);
        trou.c0.copy(cE); trou.c1.copy(cE); trou.vit = 6; trou.op = c.fuite && fuite < .97 ? 1 : 0;
        /* le coussin d'air : plus on l'écrase, plus il est dense ; crevé, il disparaît */
        mod.matAir.opacity = (.4 + .25 * serre((7.5 - d) / 12, 0, 1)) * (1 - fuite); mod.air.visible = mod.matAir.opacity > .03;
        mod.dechirure.visible = on && mode === 'crevee'; mod.dechirure.position.set(5, mod.yM(5, d), 0);
        mod.aiguille.rotation.z = (120 - 240 * p) * PI / 180;
      },
      etat: function () { return { d: d, p: p, temp: temp, fuite: fuite }; }
    };
  };

  /* ---------- 3. Soupape de sûreté : le clapet se lève quand la pression dépasse le ressort ---------- */
  SIMS.soupape = function (E, mod, F) {
    var K = mod.K, lev = 0, flaq = 0, tps = 0;
    F.volume(K.cyl(1.45, 15.2, 'y', 20), ROUGE, .45, [0, -7.5, 0]);
    var vCh = F.volume(K.tour([[0, .2], [4.85, .2], [4.85, 5.3], [0, 5.3]], 'y', 32), ROUGE, .3);
    var arr = F.courant(F.ch([[0, -15], [0, -.2]], .8), { n: 14, rayon: 1.2 });
    var fuit = F.courant(F.ch([[.9, .5], [3.4, 1], [4.3, 2.6], [7, 2.7], [11.5, 2.7], [14.2, 2.2], [15.6, .6], [16, -2], [16, -10], [16, -28]], .9), { n: 60, rayon: 1.5 });
    var jet = F.courant([[16, -28, 0, .9, 0, .9], [16, -mod.Y0 + .6, 0, 2.4, 0, 2.4]], { n: 26, taille: 1.1, opPts: 1, fondu: .6 });
    return {
      frame: function (dt, on, mode) {
        tps += dt;
        lev += ((on && mode === 'pression' ? 2 : 0) - lev) * Math.min(1, dt * 3);
        var ouv = lev / 2, y = lev + ouv * .1 * Math.sin(tps * 9);
        mod.clapetIn.position.y = mod.tigeIn.position.y = y; mod.ressortIn.scale.y = (mod.HR - y) / mod.HR;
        arr.op = 1; arr.vit = 14 * ouv; arr.opPts = .6 * ouv; vCh.op = ouv; fuit.op = ouv; fuit.vit = 18; jet.op = ouv; jet.vit = 26;
        flaq = serre(flaq + dt * (!on ? -1 : ouv > .5 ? .14 : -.08), 0, 1);
        mod.flaque.visible = flaq > .01; mod.flaque.scale.setScalar(.25 + .75 * flaq); mod.flaque.material.opacity = .42 * Math.min(1, flaq * 4);
      },
      etat: function () { return { ouv: lev / 2 }; }
    };
  };

  /* ---------- 4. Purgeur d'air : bulles → le flotteur baisse → le pointeau ouvre → l'air sort → l'eau remonte ---------- */
  SIMS.purgeur = function (E, mod, F) {
    var T = E.THREE, K = mod.K, YT = mod.YT, a = .1, evac = false, drop = 0, cap = .55, i, pf = [];
    function unite(r) { var g = new T.CylinderGeometry(r, r, 1, 32); g.translate(0, .5, 0); return g; }
    var eauC = F.volume(unite(4.78), ROUGE, .55, [0, -5.8, 0]), airC = F.volume(unite(4.78), AIR, .6);
    F.volume(K.cyl(.88, 5.8, 'y', 16), ROUGE, .55, [0, -8.7, 0]);
    var reseau = F.courant(F.ch([[-16.6, YT], [16.6, YT]], 1.4), { n: 26, rayon: 2 });
    var bTuy = F.courant([[-16.6, YT + 1.2, 0, .4, .5, 1], [16.6, YT + 1.2, 0, .4, .5, 1]], { n: 10, taille: 1.05, bulle: true, opPts: 1 });
    var bMont = F.courant([[-6, YT + 1.3, 0, .3, .3, .5], [-1.2, YT + 1.4, 0, .3, .3, .4], [0, -11, 0, .3, .2, .3], [0, -6.2, 0, .3, .2, .3], [-4.45, -5, 0, .12, .2, 1.2], [-4.45, 5.8, 0, .12, .2, 1.2]], { n: 10, taille: .95, bulle: true, opPts: 1, fondu: 1 });
    var puff = F.nuage(12, true);
    for (i = 0; i < 12; i++) pf.push({ t: Math.random(), x: (i % 2 ? 1 : -1) * (2.3 + Math.random() * .8), z: -1 + Math.random() * 2 });
    return {
      frame: function (dt, on, mode) {
        var visse = mode === 'visse';
        if (!on) { a += (.1 - a) * Math.min(1, dt); evac = false; }
        else if (visse) { a = Math.min(1, a + dt * .16); evac = false; }
        else if (!evac) { a += dt * .16; if (a >= .97) evac = true; }
        else { a -= dt * .55; if (a <= .15) evac = false; }
        var niveau = 6 - 7.6 * a;
        drop += (serre(.3 - niveau, 0, 1.8) - drop) * Math.min(1, dt * 6);
        mod.flotteurIn.position.y = -drop; mod.levierIn.rotation.z = Math.asin(drop / 5.7);
        cap += ((visse && on ? 0 : .55) - cap) * Math.min(1, dt * 3); mod.capuchonIn.position.y = cap;
        eauC.m.scale.y = niveau + 5.8; airC.m.position.y = niveau; airC.m.scale.y = Math.max(.001, 6 - niveau); airC.op = 6 - niveau > .08 ? 1 : 0;
        reseau.op = 1; reseau.vit = 9; bTuy.op = 1; bTuy.vit = 7; bTuy.taux = visse ? 1 : .6;
        bMont.op = 1; bMont.vit = 5; bMont.plafond = niveau; bMont.taux = a > .99 ? 0 : 1;
        var sort = evac && drop > .3;
        pf.forEach(function (q, j) { q.t = (q.t + dt * .9) % 1; puff.pose(j, q.x * (1 + .5 * q.t), 9.6 + cap + 6 * q.t, q.z, 1 - q.t, .8 + .6 * q.t); });
        puff.op += ((sort ? 1 : 0) - puff.op) * Math.min(1, dt * 5); puff.fin();
      },
      etat: function () { return { a: a, drop: drop, evac: evac && drop > .3 }; }
    };
  };

  /* ---------- 5. Vanne mélangeuse 3 voies : part d'eau chaude + part d'eau de retour ---------- */
  SIMS.vanne3 = function (E, mod, F) {
    var T = E.THREE, K = mod.K, PI = Math.PI, pc = .5, cM = new T.Color(), tmp = new T.Color(), PART = { chaud: 1, melange: .5, retour: 0 };
    /* les rubans s'arrêtent au bord de la chambre (on garde le boisseau bien visible) ; de fins points continuent jusqu'au centre */
    var chaud = F.courant(F.ch([[-22.4, 0], [-8, 0], [-4.4, .2]], 1.2), { n: 30, rayon: 2.2, c: ROUGE });
    var retour = F.courant(F.ch([[0, -22.4], [0, -8], [.2, -4.4]], 1.2), { n: 30, rayon: 2.2, c: BLEU });
    var mel = F.courant(F.ch([[3.6, .3], [8, 0], [22.4, 0]], 1.2), { n: 30, rayon: 2.2 });
    var chaudP = F.courant(F.ch([[-6.5, 0], [-4, .8], [-1.5, 1.6], [1, 1.2], [4.5, .4]], .7), { n: 16, c: ROUGE, opPts: 1, fondu: 1.2 });
    var retourP = F.courant(F.ch([[0, -6.5], [.8, -4], [1.6, -1.5], [2.4, -.2], [4.5, .2]], .7), { n: 16, c: BLEU, opPts: 1, fondu: 1.2 });
    var ch = F.volume(K.tour([[0, -4.35], [5.55, -4.35], [5.55, 4.35], [0, 4.35]], 'z', 40), ORANGE, .3);
    return {
      frame: function (dt, on, mode) {
        pc += ((PART[mode] === undefined ? .5 : PART[mode]) - pc) * Math.min(1, dt * 1.2);
        var ang = PI * (1 + .5 * pc);   // tout chaud : le secteur bouche le retour (en bas) ; tout retour : il bouche le chaud (à gauche)
        mod.boisseauIn.rotation.z = ang; mod.boutonIn.rotation.z = ang;
        chaud.op = .3 + .7 * pc; chaud.vit = 15 * pc; chaud.opPts = .6 * pc;
        retour.op = .3 + .7 * (1 - pc); retour.vit = 15 * (1 - pc); retour.opPts = .6 * (1 - pc);
        chaudP.op = pc; chaudP.vit = 9 * pc + .01; retourP.op = 1 - pc; retourP.vit = 9 * (1 - pc) + .01;
        teinteEau(T, cM, pc, tmp); mel.c0.copy(cM); mel.c1.copy(cM); mel.op = 1; mel.vit = 15; ch.teinte(cM);
      },
      etat: function () { return { pc: pc }; }
    };
  };

  /* ---------- 6. Clapet antiretour : le battant se lève quand le circulateur pousse, retombe quand il arrête ---------- */
  SIMS.clapet = function (E, mod, F) {
    var th = 0, deb = 0, tps = 0;
    var OUV = { marche: .92, arret: 0, coince: .3 }, DEB = { marche: 1, arret: 0, coince: .16 };
    var amont = F.courant(F.ch([[-23, 0], [-13, 0], [-4.2, 0]], 1.2), { n: 22, rayon: 2.2 });
    var aval = F.courant(F.ch([[-4, 0], [-1.5, -1.4], [2, -2.2], [5.5, -1], [8, 0], [13, 0], [23, 0]], 1.2), { n: 34, rayon: 2.1 });
    return {
      frame: function (dt, on, mode) {
        tps += dt;
        th += ((on ? OUV[mode] || 0 : 0) - th) * Math.min(1, dt * 3);
        deb += ((on ? DEB[mode] || 0 : 0) - deb) * Math.min(1, dt * 2);
        mod.battantIn.rotation.z = th + (deb > .5 ? .03 * Math.sin(tps * 7) : 0);
        mod.salete.visible = on && mode === 'coince';
        amont.vit = aval.vit = 16 * deb; amont.op = 1; aval.op = .42 + .58 * Math.min(1, deb * 5);
        amont.opPts = aval.opPts = .6 * Math.min(1, deb * 4);
      },
      etat: function () { return { debit: deb, ouv: th }; }
    };
  };

  /* ---------- Pièces électriques : le courant se voit sans flèches (fil coloré + lueur) ---------- */
  var JAUNE = '#ffb400', VERT = '#19c56b';
  C3.COULEURS.c120 = JAUNE; C3.COULEURS.c24 = VERT;

  /* ---------- 7. Aquastat L4006A : l'eau chauffe → le soufflet gonfle → le levier avance → sa vis enfonce le poussoir de
     l'interrupteur (contact ouvert). Températures en °F comme le cadran. Consigne et différentiel de l'exemple : à valider. ---------- */
  SIMS.aquastat = function (E, mod, F) {
    var T = E.THREE, CONS = 180, DIFF = 15, MIN = 100, MAX = 240, k = mod.k, W = mod.fils;
    var temp = 140, cible = 140, ferme = true, lame = 0, c = new T.Color(), tmp = new T.Color();
    var eau = F.volume(new T.BoxGeometry(123.6 * k, 148.6 * k, 95 * k), ROUGE, .5, [-173.6 * k, 0, 0]);   // en retrait des parois : pas de faces confondues
    function tous(l, v) { for (var i = 0; i < l.length; i++) l[i].allumer(v, JAUNE); }
    return {
      valeur: function (v, instant) { cible = serre(Number(v) || 0, MIN, MAX); if (instant) temp = cible; },
      frame: function (dt, on) {
        var d = cible - temp, pas = 20 * dt; temp += Math.abs(d) <= pas ? d : (d > 0 ? pas : -pas);
        if (ferme && temp >= CONS) ferme = false; else if (!ferme && temp <= CONS - DIFF) ferme = true;
        var a = (temp - MIN) / (MAX - MIN) * .055;
        mod.levierIn.rotation.x = -a;
        mod.souffletIn.scale.z = (9.5 + 62 * a) / 9.5;
        mod.ressortIn.scale.y = (19.6 - 32 * a) / 19.6;
        mod.poussoir.position.z = Math.max(0, 102 * a - 3.2);
        lame += ((ferme ? 0 : 1) - lame) * Math.min(1, dt * 30); mod.lameIn.rotation.x = .2 * lame;   // rupture brusque
        teinteEau(T, c, (temp - MIN) / 120, tmp); eau.teinte(c);
        tous(W.on, on ? 1 : 0); tous(W.ch, on && ferme ? 1 : 0);   // la ligne reste alimentée jusqu'au contact ; seul le fil du brûleur s'éteint
      },
      etat: function () { return { valeur: temp, temp: temp, ferme: ferme, consigne: CONS, diff: DIFF }; }
    };
  };

  /* ---------- 8. Relais RA832A : le thermostat ferme → bobine alimentée (24 V) → l'armature tire le peigne → les TROIS contacts ferment
     (1→3, 1→4, X–X) → le circulateur branché sur 3 tourne. phase 1 (étape guidée) : la bobine est alimentée, l'armature attend le « Suivant ». ---------- */
  SIMS.relais = function (E, mod, F) {
    var arm = 0, vit = 0, lev = 0, phase = 0, appel = false, ferme = false, W = mod.fils;
    function tous(l, k, coul) { for (var i = 0; i < l.length; i++) l[i].allumer(k, coul); }
    return {
      etape: function (e) { phase = e && e.phase ? e.phase : 0; },
      frame: function (dt, on, mode) {
        appel = on && mode === 'appel';
        arm += ((appel && phase !== 1 ? 1 : 0) - arm) * Math.min(1, dt * 8);
        ferme = arm > .93;
        mod.armIn.rotation.z = -.17 * (1 - arm);
        mod.peigne.position.x = -2.6 * arm;
        mod.ressortIn.scale.y = (mod.HR + 4.7 * arm) / mod.HR;
        for (var i = 0; i < mod.lames.length; i++) mod.lames[i].g.rotation.z = mod.lames[i].a * arm;
        lev += ((on && mode === 'appel' ? 1 : 0) - lev) * Math.min(1, dt * 6); mod.levTh.position.x = 24 * lev;
        vit += ((ferme ? 1 : 0) - vit) * Math.min(1, dt * 2.5);
        mod.rotor.rotation.z -= vit * dt * 7;
        tous(W.on, on ? 1 : 0, JAUNE); tous(W.bt, appel ? 1 : 0, VERT); tous(W.c3, ferme ? 1 : 0, JAUNE);
        mod.lueur.material.opacity = appel ? .28 : 0; mod.lueur.visible = appel;
      },
      etat: function () { return { appel: appel, ferme: ferme, tourne: vit > .5 }; }
    };
  };

  /* ---------- 9. Valve de zone V8043E : le thermostat ferme → le moteur 24 V fait tourner la tige et écarte la boule du siège (en bandant
     le ressort) → complètement ouverte, la fin de course ferme et commande le circulateur → l'eau passe. Sans courant, le ressort referme.
     Levier manuel : écarte la boule sans courant ; la fin de course ne ferme pas ; il revient à AUTO dès que le moteur est alimenté.
     phase 1 (étape guidée) : le moteur ouvre mais s'arrête juste avant la fin de course, en attendant « Suivant ». ---------- */
  SIMS.valvezone = function (E, mod, F) {
    var T = E.THREE, k = mod.k, K = mod.K, W = mod.fils, TH = .9, MAN = .45;
    var th = 0, deb = 0, chaud = 0, lv = 0, lev = 0, phase = 0, levier = 'auto', appel = false, fin = false, c = new T.Color(), tmp = new T.Color();
    F.volume(K.cyl(9.9 * k, 86 * k, 'x', 24), ROUGE, .6, [-61 * k, 0, 0]);
    var vCh = F.volume(K.cyl(16.9 * k, 39 * k, 'y', 32), BLEU, .7, [0, 2.5 * k, 0]), vAv = F.volume(K.cyl(9.9 * k, 86 * k, 'x', 24), BLEU, .9, [61 * k, 0, 0]);
    var amont = F.courant(F.ch([[-104 * k, 0], [-60 * k, 0], [-19 * k, 0]], 2), { n: 26, rayon: 7.5 * k });
    var aval = F.courant(F.ch([[-19 * k, 0], [-9 * k, -1 * k], [-2 * k, -10 * k], [9 * k, -10 * k], [17 * k, -3 * k], [26 * k, 0], [60 * k, 0], [104 * k, 0]], 1.6), { n: 44, rayon: 6 * k });
    function tous(l, v) { for (var i = 0; i < l.length; i++) l[i].allumer(v, VERT); }
    return {
      etape: function (e) { phase = e && e.phase ? e.phase : 0; if (e) levier = e.levier || 'auto'; },
      option: function (id, v) { if (id === 'levier') levier = v === 'man' ? 'man' : 'auto'; },
      frame: function (dt, on, mode) {
        appel = on && mode === 'appel';
        if (appel && levier === 'man' && th > MAN + .04) levier = 'auto';                 // le moteur libère le levier, qui revient à AUTO
        var cible = appel ? (phase === 1 ? .8 : TH) : (levier === 'man' ? MAN : 0), v = (cible > th ? (appel ? .5 : 2.2) : 2.4) * dt;
        th = Math.abs(cible - th) <= v ? cible : th + (cible > th ? v : -v);
        fin = appel && th > TH - .03;
        lv += (((levier === 'man') ? MAN : 0) - lv) * Math.min(1, dt * 10);
        mod.tigeIn.rotation.y = mod.secteurIn.rotation.y = th;
        mod.roueIn.rotation.y = -th * 16 / 6; mod.pignonIn.rotation.y = th * 16 / 6 * 16 / 3;
        mod.levierIn.rotation.y = lv;
        mod.poussoir.position.x = fin ? 1.6 : 0;
        lev += ((appel ? 1 : 0) - lev) * Math.min(1, dt * 6); mod.levTh.position.x = 24 * lev;
        deb += ((fin ? 1 : 0) - deb) * Math.min(1, dt * 1.6);
        chaud = serre(chaud + dt * (deb > .3 ? .45 : th > .2 ? .03 : -.1), 0, 1);
        teinteEau(T, c, chaud, tmp); vCh.teinte(c); vAv.teinte(c);
        amont.c0.set(ROUGE); amont.c1.set(ROUGE); aval.c0.set(ROUGE); aval.c1.copy(c);
        amont.vit = aval.vit = 16 * deb; amont.op = 1; aval.op = Math.min(1, deb * 3); amont.opPts = aval.opPts = .6 * Math.min(1, deb * 3);
        tous(W.mot, appel ? 1 : 0); tous(W.fin, fin ? 1 : 0);
      },
      etat: function () { return { appel: appel, ouv: th / TH, fin: fin, levier: levier, debit: deb }; }
    };
  };

  /* ---------- 10. Chaudière électrique BTH Ultra : demande de chaleur → la pompe démarre → le contacteur ferme → les stages s'enclenchent
     l'un après l'autre → demande satisfaite : les stages retombent, la pompe continue un moment puis arrête.
     Curseur « Température dehors » : plus il fait froid, plus il faut de stages (règle simplifiée POUR L'EXEMPLE, à valider).
     phase 1 (étape guidée) : la pompe tourne, les stages attendent « Suivant ». Températures en °F comme l'afficheur. ---------- */
  SIMS.chaudiere = function (E, mod, F) {
    var T = E.THREE, k = mod.k, K = mod.K, W = mod.fils;
    var dehors = -5, appel = false, phase = 0, st = 0, tps = 0, purge = 0, pompe = false, vp = 0, sortie = 100, lev = 0, pont = 0, aff = '', g = [0, 0, 0, 0], chal = 0;
    var c = new T.Color(), tmp = new T.Color(), ROUGI = new T.Color('#ff3a12');
    var bain = F.volume(K.cyl(80.6 * k, 322 * k, 'x', 28), BLEU, .6, [-50 * k, 0, 0]);
    var eau = F.courant([[20 * k, -330 * k, 0, 1.2, 1.2, 1.2], [20 * k, -95 * k, 0, 1.2, 1.2, 1.2], [14 * k, -50 * k, 0, 6, 2, 5], [4 * k, 20 * k, 0, 6, 2, 5],
      [-5 * k, 95 * k, 0, 1.2, 1.2, 1.2], [-5 * k, 270 * k, 0, 1.2, 1.2, 1.2]], { n: 90, rayon: 0, c: BLEU, c1: ROUGE, taille: 1.3 });
    function voulus() { return dehors <= -20 ? 4 : dehors <= -8 ? 3 : dehors <= 4 ? 2 : 1; }
    function tous(l, v, coul) { for (var i = 0; i < l.length; i++) l[i].allumer(v, coul); }
    return {
      etape: function (e) { phase = e && e.phase ? e.phase : 0; },
      valeur: function (v) { dehors = serre(Math.round(Number(v) || 0), -30, 15); },
      frame: function (dt, on, mode) {
        var avant = appel; appel = on && mode === 'appel';
        if (avant && !appel && on) purge = 3;                                   // la pompe continue un moment (30 s par défaut dans la vraie vie, à valider)
        if (!on) purge = 0;
        purge = Math.max(0, purge - dt); pompe = appel || purge > 0;
        var n = appel && phase !== 1 ? voulus() : 0;
        tps += dt;
        if (st < n && tps > 1.1) { st++; tps = 0; } else if (st > n && tps > (appel ? .7 : .3)) { st--; tps = 0; } else if (st === n) tps = Math.min(tps, 1.1);
        var ferme = appel && phase !== 1;
        pont += ((ferme ? 1 : 0) - pont) * Math.min(1, dt * 12); mod.pont.position.y = -8 * pont;
        mod.lueur.material.opacity = ferme ? .3 : 0; mod.lueur.visible = ferme;
        var cons = 120 + (15 - dehors) * 55 / 45;
        sortie += st > 0 ? (cons - sortie) * Math.min(1, dt * (.25 + .12 * st)) : (100 - sortie) * Math.min(1, dt * .2);
        chal += (st / 4 - chal) * Math.min(1, dt * 1.2);
        for (var i = 0; i < 4; i++) {
          g[i] += ((i < st ? 1 : 0) - g[i]) * Math.min(1, dt * 2.5);
          mod.elems[i].emissive.copy(ROUGI).multiplyScalar(.85 * g[i]);
          tous(W.st[i], i < st ? 1 : 0, JAUNE); mod.voyants[i].allumer(i < st ? 1 : 0, VERT);
        }
        teinteEau(T, c, .08 + chal, tmp); bain.teinte(c); eau.c0.set(BLEU); eau.c1.copy(c);
        vp += ((pompe ? 1 : 0) - vp) * Math.min(1, dt * 2.5); mod.rotor.rotation.z -= vp * dt * 7;
        eau.vit = 15 * vp; eau.op = Math.min(1, vp * 3); eau.opPts = .75 * Math.min(1, vp * 3);
        lev += ((appel ? 1 : 0) - lev) * Math.min(1, dt * 6); mod.levTh.position.x = 24 * lev;
        tous(W.on, on ? 1 : 0, JAUNE); tous(W.bt, on ? 1 : 0, VERT); tous(W.th, appel ? 1 : 0, VERT); W.cmd.allumer(ferme ? 1 : 0, VERT);
        tous(W.cont, st > 0 ? 1 : 0, JAUNE); tous(W.commun, st > 0 ? 1 : 0, JAUNE); tous(W.pompe, pompe ? 1 : 0, JAUNE);
        var a = on ? Math.round(sortie) + ' °F|STAGES ' + st : '--|';
        if (a !== aff) { aff = a; mod.afficher(a.split('|')[0], a.split('|')[1], on); }
      },
      etat: function () { return { valeur: dehors, dehors: dehors, appel: appel, stages: st, voulus: voulus(), pompe: pompe, sortie: sortie }; }
    };
  };

  /* ---------- 11. Transformateur AT72D : primaire alimenté en 120 V → champ magnétique alternatif dans le noyau (lueur douce qui pulse)
     → 24 V au secondaire. Curseur « Charge branchée » : nombre de valves de 7 VA (exemple, à valider) ; au-delà de 40 VA, la bobine chauffe. ---------- */
  SIMS.transfo = function (E, mod, F) {
    var T = E.THREE, W = mod.fils, n = 1, VA1 = 7, MAX = 40, tps = 0, lu = 0, ch = 0, courant = false, CHAMP = new T.Color('#5aa8ff'), ROUGI = new T.Color('#ff3a12');
    function tous(l, v, coul) { for (var i = 0; i < l.length; i++) l[i].allumer(v, coul); }
    return {
      valeur: function (v) { n = serre(Math.round(Number(v) || 1), 1, 7); },
      frame: function (dt, on, mode) {
        courant = on && mode === 'on'; tps += dt;
        lu += ((courant ? 1 : 0) - lu) * Math.min(1, dt * 4);
        var p = lu * (.2 + .1 * Math.sin(tps * 5)), i;
        for (i = 0; i < mod.noyau.length; i++) mod.noyau[i].emissive.copy(CHAMP).multiplyScalar(p);
        ch += ((courant && n * VA1 > MAX ? 1 : 0) - ch) * Math.min(1, dt * .8);
        for (i = 0; i < mod.chauffe.length; i++) mod.chauffe[i].emissive.copy(ROUGI).multiplyScalar(.5 * ch);
        tous(W.prim, courant ? 1 : 0, JAUNE); tous(W.sec, courant ? 1 : 0, VERT);
      },
      etat: function () { return { valeur: n, valves: n, va: n * VA1, max: MAX, courant: courant, surcharge: n * VA1 > MAX }; }
    };
  };

  /* ---------- 12. Collecteur de plancher radiant : l'eau chaude entre dans la barre d'alimentation, se partage entre les boucles ouvertes,
     cède sa chaleur à la dalle (rouge → bleu) et revient à la barre de retour. Tête électrothermique fermée = boucle arrêtée, flotteur à zéro.
     Curseur : réglage du débitmètre de la boucle 1 (en dixièmes de L/min). Débits de l'exemple : à valider. ---------- */
  SIMS.collecteur = function (E, mod, F) {
    var T = E.THREE, k = mod.k, K = mod.K, N = 4, YA = 90 * k, ZA = -45 * k, YR = -90 * k;
    var regl = [1.2, 1.8, 2.0, 1.9], zone = [true, true, true, true], ouv = [1, 1, 1, 1], deb = [0, 0, 0, 0], pompe = false, vp = 0, chal = 0, i, CHAUD = new T.Color('#ff7a2a');
    F.volume(K.cyl(12.8 * k, 268 * k, 'x', 20), BLEU, .6, [0, YR, 0]);
    var alim = F.courant([[-415 * k, YA, ZA, .8, .8, .8], [-135 * k, YA, ZA, .8, .8, .8], [70 * k, YA, ZA, .8, .8, .8]], { n: 40, rayon: 0, c: ROUGE, taille: 1.2 });
    var ret = F.courant([[90 * k, YR, 0, .8, .8, .8], [-135 * k, YR, 0, .8, .8, .8], [-415 * k, YR, 0, .8, .8, .8]], { n: 40, rayon: 0, c: BLEU, taille: 1.2 });
    var bc = mod.boucles.map(function (p) { return F.courant(p.map(function (q) { return [q[0] * k, q[1] * k, q[2] * k, .35, .35, .35]; }), { n: 90, rayon: 0, c: ROUGE, c1: BLEU, taille: 1.1 }); });
    return {
      etape: function (e) { if (!e) return; var z = e.zones || '1111'; for (var j = 0; j < N; j++) zone[j] = z.charAt(j) !== '0'; },
      option: function (id, v) { var j = Number(String(id).slice(1)) - 1; if (j >= 0 && j < N) zone[j] = v === 'ouverte'; },
      valeur: function (v) { regl[0] = serre(Number(v) || 0, 0, 30) / 10; },
      frame: function (dt, on, mode) {
        pompe = on && mode === 'marche'; vp += ((pompe ? 1 : 0) - vp) * Math.min(1, dt * 2.5); mod.rotor.rotation.z -= vp * dt * 7;
        var tot = 0;
        for (i = 0; i < N; i++) {
          ouv[i] += ((zone[i] ? 1 : 0) - ouv[i]) * Math.min(1, dt * 1.6);
          deb[i] += ((pompe ? regl[i] * ouv[i] : 0) - deb[i]) * Math.min(1, dt * 2.2); tot += deb[i];
          mod.clapets[i].position.y = YR / k + 5.5 * ouv[i];
          mod.flotteurs[i].position.y = mod.YF + 30 * Math.min(1, deb[i] / 3);
          bc[i].vit = 7 * deb[i]; bc[i].op = on ? 1 : 0; bc[i].opPts = .8 * Math.min(1, deb[i] * 2);
          mod.eaux[i].material.opacity = F.op * (.5 + .4 * Math.min(1, deb[i])); mod.eaux[i].visible = F.op > .02;   // eau du rouge au bleu le long de la boucle (immobile et plus pâle si la zone est fermée)
          mod.fils[i].allumer(on && zone[i] ? 1 : 0, VERT);
        }
        alim.vit = ret.vit = 4 * tot; alim.op = ret.op = Math.min(1, tot); alim.opPts = ret.opPts = .7 * Math.min(1, tot);
        chal += ((Math.min(1, tot / 6)) - chal) * Math.min(1, dt * .5); mod.lit.emissive.copy(CHAUD).multiplyScalar(.16 * chal);
      },
      etat: function () {
        var s = { valeur: Math.round(regl[0] * 10), pompe: pompe, debits: deb.slice(), ouvertes: 0 };
        for (var j = 0; j < N; j++) { s['z' + (j + 1)] = zone[j] ? 'ouverte' : 'fermee'; if (zone[j]) s.ouvertes++; }
        return s;
      }
    };
  };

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
