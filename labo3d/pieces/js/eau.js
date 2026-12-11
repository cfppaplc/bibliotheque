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
        if (cr.zMax !== undefined && tmpP[2] > cr.zMax) f = 0;   // points cachés devant le plan de coupe (là où le tuyau est enlevé)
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
    F.nuage = function (n, bulle, coul) {   // coul (11 déc.) : couleur des points (boue)
      var b = geoPts(n), mat = matPts(bulle), pt = new T.Points(b.g, mat), c = new T.Color(coul || (bulle ? CONTOUR : ROUGE));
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

  /* ---------- Pièces du 11 déc. ---------- */
  function ctemp(T, c, t, t0, t1, tmp) { return teinteEau(T, c, (t - t0) / (t1 - t0), tmp); }

  /* ---------- 13. Plinthe : l'eau chauffe le tube, l'air froid entre en bas, se réchauffe sur les ailettes et monte (voile, sans flèches) ---------- */
  SIMS.plinthe = function (E, mod, F) {
    var T = E.THREE, k = mod.k, K = mod.K, volet = 'ouvert', vo = 1, ch = 1, m = 'e80', tc = new T.Color(), tmp = new T.Color();
    var eau = F.volume(K.cyl(9.7 * k, 640 * k, 'z', 20), ROUGE, .8, [mod.TX * k, mod.TY * k, 0]);
    var fl = F.courant([[mod.TX * k, mod.TY * k, 0, .3, .3, .3], [mod.TX * k, mod.TY * k, -340 * k, .3, .3, .3]], { n: 20, c: ROUGE, taille: 1 });
    var airs = [-210, -70].map(function (z) { return F.courant(mod.air.map(function (p) { return [p[0] * k, p[1] * k, z * k, .8, .5, 6]; }), { n: 40, rayon: 7 * k, c: BLEU, c1: ROUGE, taille: 1.1, dense: .85 }); });
    return {
      etape: function (e) { if (e && e.volet) volet = e.volet; },
      option: function (id, v) { if (id === 'volet') volet = v; },
      frame: function (dt, on, mode) {
        m = mode || m;
        vo += ((volet === 'ouvert' ? 1 : 0) - vo) * Math.min(1, dt * 3); mod.voletIn.rotation.z = 1.45 * vo;
        ch += ((m === 'e60' ? .6 : 1) - ch) * Math.min(1, dt * 1.5);
        var a = ch * (.22 + .78 * vo);
        teinteEau(T, tc, ch, tmp); eau.teinte(tc); fl.c0.copy(tc); fl.c1.copy(tc); fl.vit = 18; fl.op = 1; fl.opPts = .6;
        airs.forEach(function (cr) { cr.vit = 26 * a; cr.op = .35 + .65 * a; cr.c1.set(ORANGE).lerp(tmp.set(ROUGE), (ch - .6) / .4); cr.opPts = .5 * a; });
      },
      etat: function () { return { eau: m === 'e60' ? 60 : 80, volet: volet, air: ch * (.22 + .78 * vo) }; }
    };
  };

  /* ---------- 14. Radiateur : eau chaude en haut, refroidie en bas ; poche d'air (plans de coupure horizontaux) ; purge : l'air sort, puis l'eau ---------- */
  SIMS.radiateur = function (E, mod, F) {
    var T = E.THREE, k = mod.k, A = 0, cle = 0, gout = 0, tps = 0, m = 'normal', i;
    var pE = new T.Plane(new T.Vector3(0, -1, 0), 0), pA = new T.Plane(new T.Vector3(0, 1, 0), 0);
    function geoE() { var g = mod.geoEau(); g.scale(k, k, k); return g; }   // le vide est dessiné en mm : à l'échelle du groupe
    var vE = F.volume(geoE(), '#ffffff', .95); vE.mat.map = mod.degrade; vE.mat.clippingPlanes = [E.PLANS.z, pE]; vE.mat.needsUpdate = true;
    var vA = F.volume(geoE(), '#f2f8ff', 2.4); vA.mat.clippingPlanes = [E.PLANS.z, pA]; vA.mat.needsUpdate = true; vA.m.renderOrder = 6;
    var ch = mod.chemins.map(function (p) { return F.courant(p.map(function (q) { return [q[0] * k, q[1] * k, 0, .25, .25, .25]; }), { n: 34, c: ROUGE, c1: ORANGE, taille: 1 }); });
    var conv = mod.conv.map(function (p) { return F.courant(p.map(function (q) { return [q[0] * k, q[1] * k, q[2] * k, 1, .6, 1]; }), { n: 30, rayon: 9 * k, c: BLEU, c1: ROUGE, taille: 1.1, dense: .8 }); });
    var bul = F.nuage(16, true);
    var gt = F.courant([[mod.NZ[0] * k, mod.NZ[1] * k, 0, .1, .1, .1], [mod.NZ[0] * k, (mod.NZ[1] - 60) * k, 0, .15, .1, .15]], { n: 8, c: ROUGE, taille: 1.3, opPts: 1, fondu: .3 });
    return {
      etape: function (e) { if (e && e.air !== undefined) A = e.air; if (e) gout = 0; },
      frame: function (dt, on, mode) {
        m = mode || m; tps += dt;
        if (m === 'air') A = Math.min(1, A + dt * .9);
        else if (m === 'normal') A = Math.max(0, A - dt * 2);
        else if (m === 'purge') { if (A > 0) { A = Math.max(0, A - dt * .2); gout = 0; } else gout += dt; }
        var ouvert = m === 'purge' && gout < 1.8;
        cle += ((ouvert ? 1 : 0) - cle) * Math.min(1, dt * 5); mod.cle.visible = m === 'purge'; mod.cle.rotation.x = -1.4 * cle;
        var ya = (635 - A * 135) * k; pE.constant = ya; pA.constant = -ya; vA.op = A > .01 ? 1 : 0;
        var f = Math.min(1, A * 2.5);
        ch.forEach(function (c, n) { c.vit = 22; c.opPts = .6; c.op = n ? 1 - f : 1; });
        conv.forEach(function (c, n) { c.vit = 18; c.op = n ? .9 - .55 * f : .9; });
        bul.op = m === 'purge' && A > 0 ? 1 : 0;
        for (i = 0; i < bul.n; i++) { var u = (tps * .9 + i / bul.n) % 1; bul.pose(i, (mod.NZ[0] + 4 * Math.sin(i * 7)) * k, (mod.NZ[1] - 4 - 42 * u) * k, 3 * Math.cos(i * 3) * k, 1 - u, 1.2); }
        bul.fin();
        gt.op = m === 'purge' && A === 0 && gout < 1.8 ? 1 : 0; gt.vit = 9;
      },
      etat: function () { return { mode: m, air: A, purgeur: cle > .5 }; }
    };
  };

  /* ---------- 15. Séparateurs : bouteille (deux circuits, deux débits, mélange) et séparateur d'air (microbulles → maille → purgeur) ---------- */
  SIMS.separateurs = function (E, mod, F) {
    var T = E.THREE, k = mod.k, K = mod.K, Qc = 20, Qb = 30, tps = 0, XA = mod.XA, YN = mod.YN, tmp = new T.Color(), i, Tbs = 80, Tcr = 50;
    function ct(t) { return ctemp(T, new T.Color(), t, 40, 80, tmp); }
    function vol(x0, x1, y) { return F.volume(K.cyl(13 * k, (x1 - x0) * k, 'x', 16), ROUGE, .8, [(x0 + x1) / 2 * k, y * k, 0]); }
    var vH = F.volume(K.cyl(51.7 * k, 199.4 * k, 'y', 32), ROUGE, .7, [0, 100 * k, 0]), vB = F.volume(K.cyl(51.7 * k, 199.4 * k, 'y', 32), BLEU, .7, [0, -100 * k, 0]);
    var vCs = vol(-460, -52, YN), vCr = vol(-460, -52, -YN), vBs1 = vol(52, XA - 41.3, YN), vBs2 = vol(XA + 41.3, 620, YN), vBr = vol(52, 620, -YN);
    var vAs = F.volume(K.cyl(40.7 * k, 184 * k, 'y', 28), ROUGE, .7, [XA * k, 132.3 * k, 0]);
    var vAir = F.volume(K.cyl(40.7 * k, 14.4 * k, 'y', 28), AIR, 2, [XA * k, 232.5 * k, 0]);
    function fc(pts, n, h) { return F.courant(pts.map(function (p) { return [p[0] * k, p[1] * k, 0, h || .3, h ? .2 : .3, h || .3]; }), { n: n, c: ROUGE, taille: 1.1 }); }
    var cS = fc([[-460, YN], [-50, YN]], 30), cH = fc([[-45, YN], [45, YN]], 8), bS = fc([[50, YN], [620, YN]], 40), bR = fc([[620, -YN], [50, -YN]], 40), cB = fc([[45, -YN], [-45, -YN]], 8), cR = fc([[-50, -YN], [-460, -YN]], 30);
    var cV = fc([[0, 105], [0, -105]], 18, 1.3);
    var bul = F.nuage(40, true), boue = F.nuage(26, false, '#8a5a2b');
    return {
      valeur: function (v) { Qb = serre(Number(v) || 0, 5, 40); },
      frame: function (dt, on, mode) {
        tps += dt;
        if (Qb <= Qc) { Tbs = 80; Tcr = (Qb * 50 + (Qc - Qb) * 80) / Qc; } else { Tcr = 50; Tbs = (Qc * 80 + (Qb - Qc) * 50) / Qb; }
        var mn = Math.min(Qc, Qb), s = .4;
        cS.vit = cR.vit = Qc * s; bS.vit = bR.vit = Qb * s; cH.vit = cB.vit = mn * s; cV.vit = (Qc - Qb) * s * 1.6;
        [cS, cR, bS, bR, cH, cB].forEach(function (c) { c.op = 1; c.opPts = .65; }); cV.op = Math.abs(Qc - Qb) > .5 ? 1 : 0; cV.opPts = .8;
        cS.c0.copy(ct(80)); cS.c1.copy(cS.c0); cH.c0.copy(cS.c0); cH.c1.copy(ct(Tbs)); bS.c0.copy(ct(Tbs)); bS.c1.copy(bS.c0);
        bR.c0.copy(ct(50)); bR.c1.copy(bR.c0); cB.c0.copy(bR.c0); cB.c1.copy(ct(Tcr)); cR.c0.copy(ct(Tcr)); cR.c1.copy(cR.c0);
        cV.c0.copy(Qc >= Qb ? ct(80) : ct(50)); cV.c1.copy(Qc >= Qb ? ct(Tcr) : ct(Tbs));
        vH.teinte(ct((80 + Tbs) / 2)); vB.teinte(ct((50 + Tcr) / 2)); vCs.teinte(ct(80)); vCr.teinte(ct(Tcr)); vBs1.teinte(ct(Tbs)); vBs2.teinte(ct(Tbs)); vAs.teinte(ct(Tbs)); vBr.teinte(ct(50));
        mod.rotC.rotation.z -= dt * Qc * .4; mod.rotB.rotation.z -= dt * Qb * .4;
        /* microbulles : tuyau → maille (elles grossissent en montant) → haut du séparateur → purgeur */
        bul.op = 1;
        for (i = 0; i < bul.n; i++) {
          var u = (tps * .12 + i / bul.n) % 1, th = i * 2.399, x, y, z, s2 = 1;
          if (u < .25) { x = 160 + u / .25 * 98; y = YN + 8 * Math.sin(i * 1.7); z = 8 * Math.cos(i * 2.3); s2 = .7; }
          else if (u < .7) { var v = (u - .25) / .45; x = XA + 34.6 * Math.cos(th); z = 34.6 * Math.sin(th); y = YN + v * 88; s2 = .7 + v * 1.4; }
          else if (u < .86) { var w2 = (u - .7) / .16; x = XA + 30 * (1 - w2) * Math.cos(th); z = 30 * (1 - w2) * Math.sin(th); y = 208 + w2 * 30; s2 = 2.1; }
          else { var w3 = (u - .86) / .14; x = XA; z = 0; y = 300 + w3 * 70; s2 = 1.6 * (1 - w3) + .4; }
          bul.pose(i, x * k, y * k, z * k, 1, s2);
        }
        bul.fin();
        /* boue : elle tombe lentement au fond de la bouteille, là où l'eau est lente */
        boue.op = 1;
        for (i = 0; i < boue.n; i++) { var v2 = (tps * .05 + i / boue.n) % 1, r = 8 + (i * 13 % 38), a = i * 2.1, yb = Math.max(-228, 70 - v2 * 360); boue.pose(i, r * Math.cos(a) * k, yb * k, r * Math.sin(a) * k, 1, 1.1); }
        boue.fin();
      },
      etat: function () { return { valeur: Qb, Qc: Qc, Qb: Qb, Tbs: Tbs, Tcr: Tcr }; }
    };
  };

  /* ---------- 16. Thermostats : bilame (spirale, ampoule, mercure qui roule) et électronique (sonde, relais, écran) ; différentiel ---------- */
  SIMS.thermostat = function (E, mod, F) {
    var Tp = 20, cons = 21, f1 = false, f2 = false, ang = 0, hg = 1, m = 'bilame', aff = '', a = .07;
    function fmt(v) { return (Math.round(v * 10) / 10).toString().replace('.', ','); }
    return {
      etape: function (e) { if (e && e.consigne) cons = Number(e.consigne); },
      option: function (id, v) { if (id === 'consigne') cons = Number(v); },
      valeur: function (v) { Tp = serre(Number(v), 14, 26); },
      frame: function (dt, on, mode) {
        m = mode || m;
        if (!f1 && Tp <= cons - .6) f1 = true; else if (f1 && Tp >= cons + .6) f1 = false;
        if (!f2 && Tp <= cons - .3) f2 = true; else if (f2 && Tp >= cons + .3) f2 = false;
        mod.levier.rotation.z += ((cons - 21) * a - mod.levier.rotation.z) * Math.min(1, dt * 4);
        ang += (serre((21 - Tp) * a, -.4, .4) - ang) * Math.min(1, dt * 2.5);
        mod.bulbe.rotation.z = ang; mod.spirale.rotation.z = ang * .6;
        hg += ((f1 ? -1 : 1) - hg) * Math.min(1, dt * 7); mod.mercure.position.x = 10.5 * hg;
        mod.index.position.x = mod.XB - 46 + (cons - 10) * 4.6;
        var l1 = on && m === 'bilame' && f1 ? 1 : 0, l2 = on && m === 'electronique' && f2 ? 1 : 0;
        mod.filsB.forEach(function (w) { w.allumer(l1, VERT); }); mod.filsE.forEach(function (w) { w.allumer(l2, VERT); });
        mod.voyant.allumer(on && f2 ? 1 : 0, VERT);
        var t = on ? fmt(Tp) + '|Consigne ' + cons + ' °C|' + (f2 ? 'Chauffage' : '') : '--||';
        if (t !== aff) { aff = t; var p = t.split('|'); mod.afficher(p[0], p[1], p[2], on); }
      },
      etat: function () { return { valeur: Tp, consigne: String(cons), mode: m, ferme: m === 'bilame' ? f1 : f2 }; }
    };
  };

  /* ---------- 17. Chaudière à condensation : flamme, ventilateur, eau à contre-courant, fumées, condensat sous ~55 °C au retour ---------- */
  SIMS.condensation = function (E, mod, F) {
    var T = E.THREE, k = mod.k, XE = mod.XE, Tr = 40, Td = 40, appel = false, fl = 0, ve = 0, po = 0, cd = 0, tps = 0, apres = 0, aff = '', grad = '';
    var tR = new T.Color(), tD = new T.Color(), tmp = new T.Color();
    function geo(c, n, r) { var g = new T.TubeGeometry(c, n, r, 8, false); g.scale(k, k, k); return g; }
    var vR = F.volume(geo(mod.cRet, 60, 9.2), BLEU, .9), vD = F.volume(geo(mod.cDep, 70, 9.2), ROUGE, .9), vS = F.volume(geo(mod.cSer, 420, 9.2), '#ffffff', .9);
    var cvs = document.createElement('canvas'); cvs.width = 64; cvs.height = 2; var cx = cvs.getContext('2d'), tex = new T.CanvasTexture(cvs); tex.encoding = T.sRGBEncoding; mod.libres.push(tex);
    vS.mat.map = tex; vS.mat.needsUpdate = true;
    var vU = F.volume(geo(mod.cU, 40, 7.7), '#7fc4ff', 1.6);
    function pts(c, n) { return c.getSpacedPoints(n).map(function (p) { return [p.x * k, p.y * k, p.z * k, .15, .15, .15]; }); }
    var eau = F.courant(pts(mod.cRet, 20).concat(pts(mod.cSer, 160), pts(mod.cDep, 24)), { n: 150, c: BLEU, c1: ROUGE, taille: .9 }); eau.zMax = .15;
    var goutte = [1.2, 1.5, 1.8].map(function (q) {
      var a = q * Math.PI, r = 101, p = [[XE + r * Math.cos(a), 862, r * Math.sin(a)], [XE + r * Math.cos(a), 600, r * Math.sin(a)], [XE + 55 * Math.cos(a), 545, 55 * Math.sin(a)], [XE, 520, 0], [XE, 440, 0], [15, 440, 0], [15, 490, 0], [45, 490, 0], [45, 205, 0], [45, 40, 0], [70, 150, 0], [115, 160, 0], [150, 160, 0], [192, 118, 0], [200, 60, 0], [200, 26, 0], [200, 2, 0]];
      return F.courant(p.map(function (x) { return [x[0] * k, x[1] * k, x[2] * k, .1, .1, .1]; }), { n: 46, c: '#7fc4ff', taille: .8, fondu: .5 });
    });
    function rub(p, o) { return F.courant(p.map(function (x) { return [x[0] * k, x[1] * k, x[2] * k, .6, .6, .6]; }), o); }
    var fum = [rub([[XE, 850, 0], [XE + 40, 840, -20], [XE + 104, 800, -40], [XE + 106, 680, -40], [XE + 98, 600, -20], [XE + 110, 588, 0], [105, 588, 0], [150, 610, 0], [150, 900, 0], [150, 1280, 0], [150, 1340, -50], [150, 1350, -200]], { n: 30, rayon: 13 * k, c: ORANGE, c1: '#9aa3ad', taille: 1, dense: .8 }),
      rub([[XE, 820, 0], [XE - 104, 780, -40], [XE - 106, 640, -40], [XE - 60, 570, -40], [XE + 60, 578, -20], [105, 588, 0], [150, 620, 0], [150, 1000, 0], [150, 1280, 0], [150, 1340, -50], [150, 1350, -200]], { n: 30, rayon: 13 * k, c: ORANGE, c1: '#9aa3ad', taille: 1, dense: .8 })];
    var air = rub([[150, 1350, -200], [150, 1345, -50], [191, 1290, 0], [191, 1135, 0], [150, 1100, 40], [60, 1040, 40], [XE, 1010, 30]], { n: 24, rayon: 10 * k, c: '#bfe3ff', taille: .9, dense: .7 });
    return {
      valeur: function (v) { Tr = serre(Number(v) || 0, 25, 70); },
      frame: function (dt, on, mode) {
        tps += dt; appel = on && mode === 'appel';
        apres = appel ? 3 : Math.max(0, apres - dt);
        fl += ((appel ? 1 : 0) - fl) * Math.min(1, dt * 2.5); ve += ((appel ? 1 : 0) - ve) * Math.min(1, dt * 1.5);
        po += ((on && (appel || apres > 0) ? 1 : 0) - po) * Math.min(1, dt * 2);
        Td = Tr + 15 * fl;
        cd += ((appel ? serre((55 - Tr) / 15, 0, 1) : 0) - cd) * Math.min(1, dt * 1.2);
        ctemp(T, tR, Tr, 25, 80, tmp); ctemp(T, tD, Td, 25, 80, tmp);
        vR.teinte(tR); vD.teinte(tD); eau.c0.copy(tR); eau.c1.copy(tD); eau.vit = 25 * po; eau.op = 1; eau.opPts = .7 * Math.min(1, po * 2);
        var g = Math.round(Tr) + '|' + Math.round(Td);
        if (g !== grad) { grad = g; var gg = cx.createLinearGradient(0, 0, 64, 0); gg.addColorStop(0, '#' + tR.getHexString()); gg.addColorStop(1, '#' + tD.getHexString()); cx.fillStyle = gg; cx.fillRect(0, 0, 64, 2); tex.needsUpdate = true; }
        vU.op = 1;
        var fo = fl * (.85 + .15 * Math.sin(tps * 13) * Math.sin(tps * 7.1));
        mod.flamme[0].material.opacity = .42 * fo; mod.flamme[0].visible = mod.flamme[1].visible = fl > .02;
        mod.bruleurMat.emissive.set(ORANGE).multiplyScalar(.35 * fl);
        mod.pales.rotation.z -= ve * dt * 30; mod.rotor.rotation.z -= po * dt * 7;
        goutte.forEach(function (c) { c.op = cd > .03 ? 1 : 0; c.opPts = Math.min(1, cd * 1.4); c.vit = 22; c.taux = cd; });
        fum.forEach(function (c) { c.op = fl; c.vit = 30 * fl; c.c1.set('#9aa3ad').lerp(tmp.set('#bfe3ff'), cd * .6); });
        air.op = ve * .8; air.vit = 24 * ve;
        var t = on ? (appel ? Math.round(Td) + ' °C|Chauffage' : Math.round(Tr) + ' °C|En attente') : '--|';
        if (t !== aff) { aff = t; var q = t.split('|'); mod.afficher(q[0], q[1], on); }
      },
      etat: function () { return { valeur: Tr, retour: Tr, depart: Td, appel: appel, cond: cd, rend: 87 + 9 * cd }; }
    };
  };

  /* ---------- 18. Relais électromagnétique : bobine alimentée → champ → l'armature est attirée → le commun quitte NF et touche NO ---------- */
  SIMS.relaisem = function (E, mod, F) {
    /* Schéma de Jérémy : S1 ferme le primaire de T1 ; le secondaire 24 V alimente la bobine CR1 ; le contact NO 13-14 alimente P. */
    var T = E.THREE, tps = 0, a = 0, contact = 'neuf', soude = false, s1 = false, bob = false, no = false, nf = true, lv = 0, ver = 1, vp = 0, CH = new T.Color('#5aa8ff');
    function tous(l, v, c) { for (var i = 0; i < l.length; i++) l[i].allumer(v, c); }
    return {
      etape: function (e) { if (e) { contact = e.contact || 'neuf'; soude = contact === 'soude'; } },   // étape « contact soudé » : déjà collé
      option: function (id, v) { if (id === 'contact') { contact = v; soude = false; } },
      frame: function (dt, on, mode) {
        tps += dt; s1 = on && mode === 'on'; bob = s1;
        if (bob && contact === 'soude') soude = true;                   // contact soudé : il reste collé sur NO
        var cible = bob || soude ? 1 : 0;
        a += (cible - a) * Math.min(1, dt * 18);
        var ang = -.03 + .069 * a; mod.armIn.rotation.z = ang; mod.comIn.rotation.z = ang;
        no = a > .9; nf = a < .1;
        lv += ((s1 ? 1 : 0) - lv) * Math.min(1, dt * 8); mod.levier.rotation.z = .5 - lv;
        var g = bob ? .45 + .1 * Math.sin(tps * 4) : 0;
        mod.mCh.opacity = g; mod.champ.forEach(function (m) { m.visible = g > .02; });
        mod.bobMat.emissive.copy(CH).multiplyScalar(bob ? .12 : 0); mod.pointsMat.emissive.copy(CH).multiplyScalar(bob ? .12 : 0);
        ver = on && no ? (contact === 'use' && bob ? .35 + .65 * Math.abs(Math.sin(tps * 37) * Math.sin(tps * 11)) : 1) : 0;
        var vc = on && no ? (contact === 'use' && bob ? .55 + .45 * Math.sin(tps * 2.3) : 1) : 0;   // usé : la pompe hésite
        vp += (vc - vp) * Math.min(1, dt * 2.5); mod.fan.rotation.z -= vp * dt * 28;
        mod.etin.visible = on && no && contact === 'use' && bob && Math.sin(tps * 53) > .3; mod.etin.material.opacity = .9;
        tous(mod.fils.r2, s1 ? 1 : 0, JAUNE); tous(mod.fils.sec, s1 ? 1 : 0, VERT); tous(mod.fils.r6, ver, JAUNE);
        tous(mod.fils.n, Math.max(s1 ? 1 : 0, ver), JAUNE);   // le neutre porte le courant de retour des deux échelons
      },
      etat: function () { return { contact: contact, S1: s1 ? 'ferme' : 'ouvert', bobine: bob, NO: no, NF: nf, pompe: vp > .3, soude: soude, neutre: s1 || ver > .3 }; }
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
