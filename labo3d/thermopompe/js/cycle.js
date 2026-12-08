/* =====================================================================
   Thermopompe3D.cycle — thermopompe « en marche » :
   - réfrigérant visible en continu dans les tubes (manchon coloré par
     shader : la couleur dit l'état, le mouvement lent des nuances et des
     bulles dit le sens ; aucune flèche, aucune gouttelette) ;
   - compresseur, ventilateurs et volets qui tournent ou bougent ;
   - tiroir de la vanne 4 voies qui bascule selon le mode ;
   - air (voiles de particules douces), condensat, neige, givre, vapeur.
   Modes : 'clim' (climatisation), 'chauf' (chauffage), 'degiv' (dégivrage).
   ===================================================================== */
var Thermopompe3D = (typeof Thermopompe3D !== 'undefined') ? Thermopompe3D : {};
(function (C3) {
  'use strict';

  /* États du réfrigérant : couleur d'affichage, vitesse apparente (unités/s), bulles */
  var ETATS = {
    HG: { c: '#d9342b', v: 1.9, b: 0 },     // gaz haute pression très chaud
    HL: { c: '#f2a12e', v: .9, b: 0 },      // liquide haute pression
    M:  { c: '#a6d3f3', v: 1.3, b: 1 },     // mélange basse pression (liquide + vapeur)
    LG: { c: '#2f6fd8', v: 1.9, b: 0 }      // gaz basse pression
  };
  C3.ETATS = ETATS;
  /* Pour chaque trajet (tracé dans le sens de la climatisation) : [état au début, état à la fin, début et fin du changement, sens] */
  var CLIM = {
    refoul: ['HG', 'HG', 0, 1, 1], v4Ext: ['HG', 'HG', 0, 1, 1], serpExt: ['HG', 'HL', .1, .86, 1], versEEV: ['HL', 'HL', 0, 1, 1],
    eevLiq: ['M', 'M', 0, 1, 1], ligneLiq: ['M', 'M', 0, 1, 1], serpInt: ['M', 'LG', .12, .86, 1], ligneGaz: ['LG', 'LG', 0, 1, 1],
    gazV4: ['LG', 'LG', 0, 1, 1], aspir: ['LG', 'LG', 0, 1, 1], accComp: ['LG', 'LG', 0, 1, 1]
  };
  var CHAUF = {
    refoul: ['HG', 'HG', 0, 1, 1], v4Ext: ['LG', 'LG', 0, 1, -1], serpExt: ['M', 'LG', .12, .86, -1], versEEV: ['M', 'M', 0, 1, -1],
    eevLiq: ['HL', 'HL', 0, 1, -1], ligneLiq: ['HL', 'HL', 0, 1, -1], serpInt: ['HG', 'HL', .1, .86, -1], ligneGaz: ['HG', 'HG', 0, 1, -1],
    gazV4: ['HG', 'HG', 0, 1, -1], aspir: ['LG', 'LG', 0, 1, 1], accComp: ['LG', 'LG', 0, 1, 1]
  };
  var CONFIG = { clim: CLIM, chauf: CHAUF, degiv: CLIM };

  var VS_TUBE = [
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  var FS_TUBE = [
    'uniform vec3 uCA; uniform vec3 uCB; uniform float uU0; uniform float uU1; uniform float uBA; uniform float uBB;',
    'uniform float uL; uniform float uPh; uniform float uOp; uniform float uHi; uniform float uDim; uniform float uT; uniform float uNy;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'void main(){',
    ' float k = smoothstep(uU0, uU1, vUv.x);',
    ' vec3 c = mix(uCA, uCB, k);',
    ' float bf = mix(uBA, uBB, k);',
    ' float d = vUv.x * uL - uPh;',
    ' c *= 0.9 + 0.16 * sin(d * 2.6);',                       // nuances douces qui avancent avec le fluide
    ' vec2 g = vec2(d * 2.2, vUv.y * uNy); vec2 id = floor(g); vec2 f = fract(g) - 0.5;',
    ' vec2 off = vec2(h(id + 3.1) - 0.5, h(id + 7.7) - 0.5) * 0.36; float rr = 0.17 + 0.13 * h(id + 1.3); float q = length(f - off);',
    ' float bulle = smoothstep(rr, rr - 0.06, q) * (0.55 + 0.45 * smoothstep(rr - 0.16, rr - 0.02, q));',
    ' c = mix(c, vec3(0.97, 0.99, 1.0), bulle * step(h(id), bf * 0.7) * 0.9);',
    ' float fr = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);',
    ' c *= 0.66 + 0.42 * fr; c += vec3(0.16) * pow(fr, 14.0);',
    ' float gr = dot(c, vec3(0.3, 0.59, 0.11)); c = mix(c, mix(vec3(gr), vec3(0.9), 0.45), uDim);',
    ' c += uHi * 0.1 * (0.5 + 0.5 * sin(uT * 2.4));',
    ' gl_FragColor = vec4(c, uOp);',
    '}'
  ].join('\n');
  var VS_PTS = [
    'attribute float aA; attribute float aS; uniform float uPx; varying float vA;',
    'void main(){ vA = aA; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aS * uPx / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  var FS_PTS = [
    'uniform vec3 uC; uniform float uOp; varying float vA;',
    'void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); a *= a; gl_FragColor = vec4(uC, a * vA * uOp); }'
  ].join('\n');

  function creer(E, mod) {
    var T = E.THREE, PI = Math.PI, rp = mod.repere;
    var grp = new T.Group(); grp.visible = false; E.scene.add(grp);
    var on = false, mode = 'clim', temps = 0, op = 0, hi = null;
    var col = function (h) { return new T.Color(h); };

    /* ---------- Manchons de réfrigérant ---------- */
    var EXT = { ligneLiq: 1.05, ligneGaz: 1.05 };   // lignes isolées : manchon sur l'isolant
    var segs = {};
    Object.keys(mod.circuit).forEach(function (k) {
      var cv = mod.circuit[k], L = cv.getLength(), r = mod.rayons[k] * (EXT[k] || 1.3);
      var geo = new T.TubeGeometry(cv, Math.min(1400, Math.ceil(L * 7) + 12), r, 12, false);
      var u = { uCA: { value: col('#888') }, uCB: { value: col('#888') }, uU0: { value: 0 }, uU1: { value: 1 }, uBA: { value: 0 }, uBB: { value: 0 },
        uL: { value: L }, uPh: { value: 0 }, uOp: { value: 0 }, uHi: { value: 0 }, uDim: { value: 0 }, uT: { value: 0 }, uNy: { value: Math.max(3, Math.round(2 * PI * r * 2.2)) } };
      var m = new T.Mesh(geo, new T.ShaderMaterial({ uniforms: u, vertexShader: VS_TUBE, fragmentShader: FS_TUBE, transparent: true }));
      m.renderOrder = 6; grp.add(m);
      segs[k] = { m: m, u: u, dir: 1, v: 1, cible: null };
    });
    /* Eau du drain (climatisation) : même principe, couleur turquoise */
    var drainSeg = (function () {
      var L = mod.drain.getLength(), r = .18 * 1.18;
      var u = { uCA: { value: col('#46bfc8') }, uCB: { value: col('#46bfc8') }, uU0: { value: 0 }, uU1: { value: 1 }, uBA: { value: 0 }, uBB: { value: 0 },
        uL: { value: L }, uPh: { value: 0 }, uOp: { value: 0 }, uHi: { value: 0 }, uDim: { value: 0 }, uT: { value: 0 }, uNy: { value: 3 } };
      var m = new T.Mesh(new T.TubeGeometry(mod.drain, Math.ceil(L * 6), r, 10, false), new T.ShaderMaterial({ uniforms: u, vertexShader: VS_TUBE, fragmentShader: FS_TUBE, transparent: true }));
      m.renderOrder = 6; E.scene.add(m); m.visible = false; return { m: m, u: u };
    })();

    function cible(k) {   // configuration du trajet k pour le mode courant, en coordonnées du tracé
      var c = CONFIG[mode][k], a = ETATS[c[0]], b = ETATS[c[1]], dir = c[4];
      if (dir > 0) return { ca: col(a.c), cb: col(b.c), u0: c[2], u1: c[3], ba: a.b, bb: b.b, dir: 1, v: (a.v + b.v) / 2 };
      return { ca: col(b.c), cb: col(a.c), u0: 1 - c[3], u1: 1 - c[2], ba: b.b, bb: a.b, dir: -1, v: (a.v + b.v) / 2 };
    }
    function appliquerMode(instant) {
      Object.keys(segs).forEach(function (k) {
        var s = segs[k], c = cible(k); s.cible = c;
        if (instant) { s.u.uCA.value.copy(c.ca); s.u.uCB.value.copy(c.cb); s.u.uU0.value = c.u0; s.u.uU1.value = c.u1; s.u.uBA.value = c.ba; s.u.uBB.value = c.bb; s.dir = c.dir; s.v = c.v; }
      });
    }

    /* ---------- Particules (air, neige, vapeur) ---------- */
    var pxU = { value: 600 };
    function nuage(n, couleur, opMax) {
      var g = new T.BufferGeometry(), pos = new Float32Array(n * 3), a = new Float32Array(n), s = new Float32Array(n);
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aA', new T.BufferAttribute(a, 1)); g.setAttribute('aS', new T.BufferAttribute(s, 1));
      var u = { uC: { value: col(couleur) }, uOp: { value: 0 }, uPx: pxU };
      var p = new T.Points(g, new T.ShaderMaterial({ uniforms: u, vertexShader: VS_PTS, fragmentShader: FS_PTS, transparent: true, depthWrite: false }));
      p.frustumCulled = false; p.renderOrder = 8; E.scene.add(p);
      var parts = []; for (var i = 0; i < n; i++) parts.push({ age: 1e9, vie: 1, p: [0, 0, 0], v: [0, 0, 0], s0: 1, s1: 1 });
      return { p: p, g: g, pos: pos, a: a, s: s, u: u, parts: parts, opMax: opMax, debit: 0, cible: 0, acc: 0 };
    }
    var airInt = nuage(170, '#6db3ff', .34), airRet = nuage(60, '#c4ccd6', .2), airExt = nuage(130, '#ffad73', .22),
        vapeur = nuage(70, '#f4f7fa', .4), neige = nuage(260, '#ffffff', .9);
    function rnd(a, b) { return a + Math.random() * (b - a); }
    var NAISS = {
      airInt: function (q) {   // sortie d'air, sous le ventilateur tangentiel, dirigée par le volet
        var ang = mod.volet.rotation.z;
        q.p = [rnd(1.6, 2.8), 19.05, rnd(rp.ZA + 1, rp.ZB - 1)];
        var vx = Math.cos(ang) * 1.05, vy = Math.sin(ang) * 1.05 - .35;
        q.v = [vx + rnd(-.08, .08), vy + rnd(-.1, .05), rnd(-.06, .06)]; q.vie = rnd(3.2, 4.4); q.s0 = rnd(.35, .5); q.s1 = rnd(1.3, 1.9);
      },
      airRet: function (q) { q.p = [rnd(.8, 3.4), rnd(26.6, 27.6), rnd(rp.ZA + 1, rp.ZB - 1)]; q.v = [rnd(-.05, .05), -.75, 0]; q.vie = 2.6; q.s0 = .9; q.s1 = .45; },
      airExt: function (q) {
        var a = Math.random() * 2 * PI, r = Math.sqrt(Math.random()) * 3.8;
        q.p = [-19 + r * Math.cos(a), 7.5 + r * Math.sin(a), 9.4]; q.v = [Math.cos(a) * r * .07, Math.sin(a) * r * .05, rnd(1.4, 1.8)]; q.vie = rnd(2.6, 3.4); q.s0 = .5; q.s1 = 1.8;
      },
      vapeur: function (q) { q.p = [rnd(-23, -14.5), rnd(12.6, 13.4), rnd(2.8, 4.4)]; q.v = [rnd(-.1, .1), rnd(.7, 1.0), rnd(-.05, .15)]; q.vie = rnd(2.6, 3.6); q.s0 = .6; q.s1 = 2.2; },
      neige: function (q) { q.p = [rnd(-35, -4), rnd(0, 32), rnd(-16, 14)]; q.v = [rnd(-.08, .08), rnd(-1.0, -.7), rnd(-.08, .08)]; q.vie = 1e9; q.s0 = q.s1 = rnd(.1, .17); }
    };
    function animerNuage(nu, nom, dt) {
      nu.debit += (nu.cible - nu.debit) * Math.min(1, dt * 1.5);
      nu.u.uOp.value = nu.opMax * Math.min(1, op) * (nom === 'neige' ? nu.debit : 1);
      var n = nu.parts.length, i, q;
      if (nom === 'neige') {
        for (i = 0; i < n; i++) {
          q = nu.parts[i]; if (q.age > 1e8) { NAISS.neige(q); q.age = 0; }
          q.p[1] += q.v[1] * dt; q.p[0] += q.v[0] * dt + Math.sin(temps * .7 + i) * dt * .12; q.p[2] += q.v[2] * dt;
          if (q.p[1] < .05) { NAISS.neige(q); q.p[1] = 32; q.age = 0; }
          nu.pos[i * 3] = q.p[0]; nu.pos[i * 3 + 1] = q.p[1]; nu.pos[i * 3 + 2] = q.p[2]; nu.a[i] = 1; nu.s[i] = q.s0;
        }
      } else {
        nu.acc += nu.debit * n / 3.6 * dt;   // naissances par seconde ≈ n / durée de vie
        for (i = 0; i < n; i++) {
          q = nu.parts[i];
          if (q.age >= q.vie) { if (nu.acc >= 1) { nu.acc -= 1; NAISS[nom](q); q.age = 0; } else { nu.a[i] = 0; continue; } }
          q.age += dt; var u = q.age / q.vie, fr = 1 - .45 * u;
          q.p[0] += q.v[0] * dt * fr; q.p[1] += q.v[1] * dt * fr; q.p[2] += q.v[2] * dt * fr;
          nu.pos[i * 3] = q.p[0]; nu.pos[i * 3 + 1] = q.p[1]; nu.pos[i * 3 + 2] = q.p[2];
          nu.a[i] = Math.min(1, u / .18) * Math.min(1, (1 - u) / .4); nu.s[i] = q.s0 + (q.s1 - q.s0) * u;
        }
        nu.acc = Math.min(nu.acc, 3);
      }
      nu.g.attributes.position.needsUpdate = true; nu.g.attributes.aA.needsUpdate = true; nu.g.attributes.aS.needsUpdate = true;
    }

    /* ---------- État physique ---------- */
    var givre = 0, eau = 0, neigeNiv = 0, vitComp = 0, vitExt = 0, vitInt = 0, fonte = 0;

    var M = {};
    M.actif = function () { return on; };
    M.mode = function () { return mode; };
    M.set = function (v) {
      on = v; temps = 0;
      if (v) { grp.visible = true; drainSeg.m.visible = true; appliquerMode(true); }
    };
    M.setMode = function (m) {
      if (m === mode) return; var avant = mode; mode = m;
      if (m === 'degiv' && givre < .6) givre = .9;     // démonstration : le serpentin est déjà givré
      if (m === 'chauf' && avant === 'clim') givre = Math.max(givre, .15);
      appliquerMode(!on);
    };
    M.surligner = function (liste) { hi = liste && liste.length ? liste : null; };
    M.temps = function () { return temps; };
    M.givre = function () { return givre; };
    M.fonteFinie = function () { return mode === 'degiv' && givre <= .001; };

    var cTmp = new T.Color();
    M.frame = function (dt) {
      temps += dt;
      var allume = on;
      op += ((allume ? 1 : 0) - op) * Math.min(1, dt * 2.2);
      if (!allume && op < .01) { op = 0; grp.visible = false; drainSeg.m.visible = false; }
      pxU.value = E.renderer.domElement.height / (2 * Math.tan(E.cam.fov * PI / 360));

      /* Rotations et mouvements */
      var deg = mode === 'degiv';
      vitComp += ((allume ? 1 : 0) - vitComp) * Math.min(1, dt * 1.2);
      vitExt += ((allume && !deg ? 1 : 0) - vitExt) * Math.min(1, dt * (deg ? .9 : 1.2));
      vitInt += ((allume && !deg ? 1 : 0) - vitInt) * Math.min(1, dt * 1.2);
      mod.rotorComp.rotation.y += dt * vitComp * 2 * PI * .8;
      mod.rotorExt.rotation.z -= dt * vitExt * 2 * PI * .55;
      mod.rotorInt.rotation.z += dt * vitInt * 2 * PI * .5;
      var pale = .38 + .62 * (1 - Math.min(1, vitExt * 1.6));   // pales floues (translucides) quand elles tournent
      mod.matPale.opacity = pale; mod.matPale.depthWrite = pale > .95;
      var vBase = mode === 'chauf' ? -.62 : -.34;
      var vC = allume ? vBase + .1 * Math.sin(temps * .45) : -.38;
      mod.volet.rotation.z += (vC - mod.volet.rotation.z) * Math.min(1, dt * 1.5);
      // vanne 4 voies : le tiroir glisse (environ 1,5 s)
      var tx = rp.VX + (mode === 'chauf' ? -.5 : .5), tr = mod.tiroir.position;
      if (Math.abs(tr.x - tx) > 1e-3) tr.x += Math.sign(tx - tr.x) * Math.min(Math.abs(tx - tr.x), dt * .7);
      mod.voyant.material.color.set(allume && mode === 'chauf' ? 0xff8a3a : 0x3a3f45);

      /* Réfrigérant : phases (le mouvement suit le sens), couleurs qui changent en douceur */
      var kc = Math.min(1, dt * 1.4);
      Object.keys(segs).forEach(function (k) {
        var s = segs[k], c = s.cible, u = s.u; if (!c) return;
        s.dir += (c.dir - s.dir) * Math.min(1, dt * 2.5); s.v += (c.v - s.v) * kc;
        u.uPh.value += dt * s.dir * s.v * vitComp;
        u.uCA.value.lerp(c.ca, kc); u.uCB.value.lerp(c.cb, kc);
        u.uU0.value += (c.u0 - u.uU0.value) * kc; u.uU1.value += (c.u1 - u.uU1.value) * kc;
        u.uBA.value += (c.ba - u.uBA.value) * kc; u.uBB.value += (c.bb - u.uBB.value) * kc;
        u.uOp.value = op; u.uT.value = temps;
        var h = hi && hi.indexOf(k) >= 0, dim = hi && !h ? .4 : 0;
        u.uHi.value += ((h ? 1 : 0) - u.uHi.value) * kc; u.uDim.value += (dim - u.uDim.value) * kc;
      });

      /* Givre (chauffage), fonte (dégivrage), condensat (climatisation), neige */
      if (allume && mode === 'chauf') givre = Math.min(.85, givre + dt / 50);
      else if (allume && deg) { var g0 = givre; givre = Math.max(0, givre - dt / 14); fonte = g0 > givre ? 1 : 0; }
      else if (allume && mode === 'clim') givre = Math.max(0, givre - dt / 3);
      if (!deg || !allume) fonte = 0;
      mod.givre.material.opacity = .9 * Math.pow(givre, .8);
      mod.givre.visible = givre > .005;
      var eC = allume && mode === 'clim' ? 1 : 0;
      eau += (eC - eau) * Math.min(1, dt * (eC ? .25 : .4));
      mod.eauBac.material.opacity = .75 * eau; mod.eauBac.visible = eau > .01;
      drainSeg.u.uOp.value = Math.min(1, eau * 1.3) * op; drainSeg.u.uPh.value += dt * .8 * eau; drainSeg.u.uT.value = temps;
      drainSeg.m.visible = eau > .01 && op > .01;
      var nC = allume && mode !== 'clim' ? 1 : 0;
      neigeNiv += (nC - neigeNiv) * Math.min(1, dt * .8);
      mod.neigeSol.material.opacity = .92 * neigeNiv; mod.neigeSol.visible = neigeNiv > .01;
      mod.neigeToit.material.opacity = .92 * neigeNiv; mod.neigeToit.visible = neigeNiv > .01;

      /* Air : sortie intérieure (fraîche ou chaude), retour, air extérieur, vapeur, neige */
      airInt.cible = allume && !deg ? 1 : 0; airRet.cible = airInt.cible; airExt.cible = allume && !deg ? 1 : 0;
      vapeur.cible = fonte * Math.min(1, givre * 4 + .2); neige.cible = mode !== 'clim' && allume ? 1 : 0;
      cTmp.set(mode === 'chauf' ? '#ff9447' : '#5aa8ff'); airInt.u.uC.value.lerp(cTmp, Math.min(1, dt * 1.2));
      cTmp.set(mode === 'chauf' ? '#8ec2ff' : '#ffab70'); airExt.u.uC.value.lerp(cTmp, Math.min(1, dt * 1.2));
      animerNuage(airInt, 'airInt', dt); animerNuage(airRet, 'airRet', dt); animerNuage(airExt, 'airExt', dt);
      animerNuage(vapeur, 'vapeur', dt); animerNuage(neige, 'neige', dt);
      [airInt, airRet, airExt, vapeur, neige].forEach(function (nu) { nu.p.visible = op > .01 && nu.debit > .01; });
    };
    appliquerMode(true);
    return M;
  }

  C3.cycle = Object.freeze({ creer: creer, ETATS: ETATS });
})(Thermopompe3D);
