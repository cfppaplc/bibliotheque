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


  // ===== APPAREIL : chauffe-eau électrique =====
  /* Eau stratifiée en N couches (froide en bas, chaude en haut). Tirer de l'eau pousse les couches vers le haut
     (l'eau froide entre au bas par le tube plongeur, la chaude sort en haut). Les deux éléments ne chauffent jamais
     en même temps : le thermostat du haut a la priorité ; sinon il passe le courant au thermostat du bas.
     Vitesses SANS échelle (accélérées pour la classe). Réglage 60 °C, différentiel 6 °C (exemple, à valider). */
  SIMS['chauffe-eau'] = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, N = 34, YB = 104, YH = 1212, TF = 10, REG = 60, DIF = 6, HK = 38, L = [], i;
    for (i = 0; i < N; i++) L.push(REG);
    function iy(y) { return Math.max(0, Math.min(N - 1, Math.floor((y - YB) / (YH - YB) * N))); }
    function tAt(y) { var f = (y - YB) / (YH - YB) * N - .5, a = Math.max(0, Math.min(N - 1, Math.floor(f))), b = Math.min(N - 1, a + 1), u = Math.max(0, Math.min(1, f - a)); return L[a] + (L[b] - L[a]) * u; }
    var IEB = iy(mod.YE[0]), IEH = iy(mod.YE[1]), ITB = iy(430), ITH = iy(1040);
    /* volume d'eau de la cuve : anneaux le long de Y, couleur par sommet selon la température */
    var ci = mod.cuvInt;
    function rInt(y) { for (var m = 1; m < ci.length; m++) if (y <= ci[m][1]) { var A = ci[m - 1], B = ci[m]; return A[0] + (B[0] - A[0]) * (y - A[1]) / Math.max(1e-6, B[1] - A[1]); } return 24; }
    var pts = [[0, YB]], ys = [YB];
    for (i = 0; i <= 44; i++) { var y = YB + 1 + (YH - YB - 2) * i / 44; pts.push([Math.max(0, rInt(y) - 1), y]); ys.push(y); }
    pts.push([0, YH]); ys.push(YH);
    var geo = K.tour(pts, 'y', 48), np = pts.length, nv = geo.attributes.position.count, col = new Float32Array(nv * 3);
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    var vCuve = U.vol(geo, '#ffffff', 1.25); vCuve.mat.vertexColors = true; vCuve.mat.needsUpdate = true;
    var c = new T.Color(), tmp = new T.Color(), cB = new T.Color(BLEU);
    function teinteT(t, out) { return teinteEau(T, out, (t - TF) / (REG - TF), tmp); }
    function majCouleurs() {
      var cj = [];
      for (var j = 0; j < np; j++) { teinteT(tAt(ys[j]), c).convertSRGBToLinear(); cj.push(c.r, c.g, c.b); }
      for (var v = 0; v < nv; v++) { var jj = v % np; col[v * 3] = cj[jj * 3]; col[v * 3 + 1] = cj[jj * 3 + 1]; col[v * 3 + 2] = cj[jj * 3 + 2]; }
      geo.attributes.color.needsUpdate = true;
    }
    /* eau des tuyaux et des piquages */
    var vFr = U.vol(K.cyl(9.4, 430, 'y', 16), BLEU, 1.2, [-mod.XC, 1425]), vCh = U.vol(K.cyl(9.4, 430, 'y', 16), ROUGE, 1.2, [mod.XC, 1425]);
    var vTP = U.vol(K.cyl(7.6, 1030, 'y', 14), BLEU, 1.2, [-mod.XC, 781]);
    var vSo = U.vol(K.cyl(7.5, 92, 'x', 12), ROUGE, 1.2, [250, mod.YTP]), vVi = U.vol(K.cyl(8, 52, 'x', 12), BLEU, 1.2, [228, mod.YV]);
    /* l'eau qui bouge (sans flèches) */
    var froid = F.courant(U.ch([[-95, 1640], [-95, 1320], [-95, 1200], [-95, 700], [-95, 275], [-95, 240]], 6), { n: 56, rayon: 6 * k, c: BLEU });
    var chaud = F.courant(U.ch([[95, 1196], [95, 1320], [95, 1640]], 6), { n: 26, rayon: 6 * k, c: ROUGE });
    var conB = F.courant(U.ch([[-150, 345], [-90, 520], [-50, 760], [-20, 1000], [0, 1180]], 40), { n: 46, c: ORANGE, c1: ROUGE, taille: .9, fondu: 4 });
    var conH = F.courant(U.ch([[-150, 965], [-80, 1060], [-30, 1150], [0, 1200]], 32), { n: 24, c: ORANGE, c1: ROUGE, taille: .9, fondu: 3 });
    var ouvert = false, dem = '', hOn = false, bOn = false, gh = 0, gb = 0, df = 0, pct = 1, cle = '';
    function preset(p) {
      for (i = 0; i < N; i++) L[i] = p === 'demande' ? (i > N - 4 ? 58 : 11) : p === 'tiede' ? (i < 13 ? 14 + i * .4 : REG) : REG;
      hOn = bOn = false; dem = ''; cle = '';
    }
    return {
      option: function (id) { if (id === 'demande') dem = dem === 'go' ? '' : 'go'; },
      etape: function (e) { if (e && e.preset) preset(e.preset); },
      frame: function (dt, on, mode) {
        ouvert = on && mode === 'ouvert';
        if (on && dt > 0) {
          var q = dem === 'go' ? 4.2 : ouvert ? .55 : 0, f = Math.min(.9, q * dt);
          if (f > 0) { for (i = N - 1; i > 0; i--) L[i] += f * (L[i - 1] - L[i]); L[0] += f * (TF - L[0]); }
          var th = L[ITH], tb = L[ITB];
          if (hOn) { if (th >= REG) hOn = false; } else if (th < REG - DIF) hOn = true;
          if (hOn) bOn = false; else if (bOn) { if (tb >= REG) bOn = false; } else if (tb < REG - DIF) bOn = true;
          if (hOn) L[IEH] += HK * dt; if (bOn) L[IEB] += HK * dt;
          for (var pa = 0; pa < 4; pa++) for (i = 0; i < N - 1; i++) if (L[i] > L[i + 1] + .02) { var m = (L[i] + L[i + 1]) / 2; L[i] = L[i + 1] = m; }
          for (i = 0; i < N; i++) L[i] = Math.min(L[i], REG + 3);
          pct = 0; for (i = 0; i < N; i++) pct += Math.max(0, Math.min(1, (L[i] - 40) / 16)); pct /= N;
          if (dem === 'go' && pct < .08) dem = '';
        }
        var a = Math.min(1, dt * 2.5);
        gh += ((on && hOn ? 1 : 0) - gh) * a; gb += ((on && bOn ? 1 : 0) - gb) * a;
        mod.elems[1].set(gh); mod.elems[0].set(gb);
        var R = '#e5402a'; mod.fils.alim.allumer(Math.max(gh, gb) > .5 ? 1 : Math.max(gh, gb) * 2, R); mod.fils.haut.allumer(gh, R); mod.fils.lien.allumer(gb, R); mod.fils.bas.allumer(gb, R);
        var k2 = Math.round(L.reduce(function (s, v) { return s + v; }, 0) * 4);
        if (k2 !== cle) { cle = k2; majCouleurs(); }
        var tH = L[N - 1], fl = dem === 'go' ? 1 : ouvert ? .55 : 0;
        df += ((fl > 0 ? 1 : 0) - df) * Math.min(1, dt * 3);
        vCh.teinte(teinteT(tH, c)); vSo.teinte(teinteT(L[iy(mod.YTP)], c)); vVi.teinte(teinteT(L[iy(mod.YV)], c));
        vTP.teinte(df > .5 ? cB : teinteT(tAt(700), c));
        froid.vit = chaud.vit = 14 + 30 * fl; froid.op = chaud.op = Math.min(1, df * 2); froid.opPts = chaud.opPts = .75 * froid.op;
        chaud.c0.set(teinteT(tH, c)); chaud.c1.copy(chaud.c0);
        conB.vit = 9; conB.op = gb; conB.opPts = .8 * gb; conH.vit = 9; conH.op = gh; conH.opPts = .8 * gh;
      },
      etat: function () { return { pct: Math.round(pct * 100), haut: hOn, bas: bOn, demande: dem, ouvert: ouvert, tHaut: L[ITH], tBas: L[ITB], tSortie: L[N - 1] }; }
    };
  };

  // ===== APPAREIL : toilette =====
  /* Chasse jouée UNE fois (environ 14 s), puis tout s'arrête. Modes : normal, clapet qui fuit, flotteur trop haut.
     Niveaux en mm : réservoir 690 (arrêt du robinet), haut du trop-plein 740 ; garde d'eau de la cuvette 250
     (bas du passage au sommet du siphon). Temps et débits SANS échelle. */
  SIMS.toilette = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, XR = mod.XR, ZF = mod.ZF, Y0 = mod.Y0;
    function ch3(pts, h) { return pts.map(function (p) { return [p[0] * k, p[1] * k, (p[2] || 0) * k, h * k, h * k, h * k]; }); }
    function sm(t, a, b) { var u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); }
    function plan() { return new T.Plane(new T.Vector3(0, -1, 0), 0); }
    function niv(v, pl) { v.mat.clippingPlanes.push(pl); v.mat.needsUpdate = true; return v; }
    /* volumes d'eau coupés à leur niveau */
    var plR = plan(), plB = plan();
    var vRes = niv(U.vol(mod.lathX([[0, 432.8, XR, 85, 225, .4], [1, 432.8, XR, 85, 225, .4], [1, 789, XR, 85, 225, .4], [0, 789, XR, 85, 225, .4]], 0, 360, 64), BLEU, 1.1), plR);
    var bi = mod.bolInt.map(function (p) { return mod.B([Math.max(0, p[0] - 1), p[1] + (p[0] ? 0 : 1)]); }); bi.push(mod.B([0, 365]));
    var vBol = niv(U.vol(mod.lathX(bi, 0, 360, 56), BLEU, 1.2), plB);
    var SIP = mod.SIP, ic = 6;
    function tubeV(pts, r) { return new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'catmullrom', .3), 60, r, 14, false); }
    var vSiA = niv(U.vol(tubeV(SIP.slice(0, ic), 26), BLEU, 1.2), plB), vSiB = U.vol(tubeV(SIP.slice(ic - 1), 26), BLEU, 1.2);
    var vVal = U.vol(K.cyl(28, 100, 'y', 20), BLEU, 1, [XR, 435]);
    /* l'eau qui bouge */
    var C3 = F.courant;
    var vers1 = C3(ch3([[XR, 500], [XR, 470], [XR, 400], [XR - 40, 386], [140, 386], [-40 + 1.25 * 166, 386]], 14), { n: 40, rayon: 16 * k, c: BLEU, dense: 1 });
    function rim(sg) { var o = [], i; for (i = 0; i <= 10; i++) { var a = (90 + sg * 180 * i / 10) * Math.PI / 180; o.push([-40 + 1.25 * 166 * Math.sin(a), 386, 166 * Math.cos(a)]); } return o; }
    var rimG = C3(ch3(rim(1), 8), { n: 40, c: BLEU }), rimD = C3(ch3(rim(-1), 8), { n: 40, c: BLEU });
    var pluie = []; [20, 70, 120, 160, 200, 240, 290, 340].forEach(function (d) { var a = d * Math.PI / 180, s = Math.sin(a), c = Math.cos(a);
      pluie.push(C3(ch3([[-40 + 1.25 * 150 * s, 368, 150 * c], [-40 + 1.25 * 140 * s, 345, 140 * c], [-40 + 1.25 * 100 * s, 290, 100 * c], [-40 + 1.25 * 60 * s, 230, 60 * c]], 4), { n: 10, c: BLEU, taille: .8 })); });
    var jetC = C3(ch3([[-260, 386], [-260, 372], [-262, 340], [-242, 285], [-202, 232], [-152, 182], [-112, 152], [-90, 150], [-74, 163], [-20, 180], [10, 182]], 6), { n: 36, rayon: 6 * k, c: BLEU, dense: 1.2 });
    var sipC = C3(ch3(SIP.concat([[115, -60], [115, -400]]), 18), { n: 50, rayon: 18 * k, c: BLEU, dense: 1.1 });
    var deb = C3(ch3([[124, 262], [140, 279], [156, 262], [160, 220], [156, 160], [140, 100], [122, 45], [115, -60], [115, -380]], 6), { n: 24, rayon: 4 * k, c: BLEU, dense: 1.3 });
    var remp = C3(ch3([[395, 240, ZF], [395, 290, ZF], [378, 335, ZF], [340, 360, ZF], [XR, 372, ZF], [XR, 440, ZF], [XR, 660, ZF], [XR, 690, ZF - 22], [XR, 640, ZF - 34], [XR, 450, ZF - 34]], 6), { n: 40, c: BLEU, rayon: 5 * k });
    var tub = C3(ch3([[XR, 700, ZF + 40], [XR, 752, -114], [XR, 760, -88], [XR, 744, -72], [XR, 700, -70], [XR, 480, -70], [XR, 455, -50], [XR, 450, -10], [XR, 420, 0], [XR, 390, 0], [200, 386, 0]], 5), { n: 40, c: BLEU });
    var trop = C3(ch3([[XR, 742, -70], [XR, 700, -70], [XR, 480, -70], [XR, 455, -50], [XR, 450, -10], [XR, 420, 0], [XR, 390, 0], [200, 386, 0]], 7), { n: 40, c: BLEU, rayon: 8 * k });
    var fuite = C3(ch3([[XR + 40, 492], [XR + 30, 470], [XR, 420], [XR - 40, 388], [200, 386]], 3), { n: 18, c: BLEU, rayon: 2.5 * k, dense: 1.4 });
    var bulles = F.nuage(30, true);
    var t = -1, mode = 'normal', lvR = 690, lvB = 250, sip = 0, ouvC = 0, thM = 0, cyc = 0, remplit = 0, vid = 0;
    function arret() { return mode === 'haut' ? 742 : 690; }
    var vA = new T.Vector3(), vB = new T.Vector3();
    function poser() {
      mod.clapetIn.rotation.x = -ouvC * 1.15; mod.manetteIn.rotation.x = thM * .7;
      mod.flotteurIn.position.y = Math.min(lvR, arret()) - 50;
      vA.set(XR, 498 + 95 * Math.sin(ouvC * 1.15) + 8 * Math.cos(ouvC * 1.15), -55 + 95 * Math.cos(ouvC * 1.15) - 8 * Math.sin(ouvC * 1.15));
      vB.set(XR, 760 + 110 * Math.sin(thM * .7), 150 - 110 * Math.cos(thM * .7));
      var c = mod.chaine; c.position.copy(vA).add(vB).multiplyScalar(.5); c.scale.set(1, vA.distanceTo(vB), 1);
      c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), vB.clone().sub(vA).normalize());
      plR.constant = Y0 + k * lvR; plB.constant = Y0 + k * lvB;
    }
    poser();
    return {
      option: function (id) { if (id === 'chasse' && t < 0) t = 0; },
      etape: function (e) { if (e && e.chasse) t = 0; else if (e) { t = -1; lvR = arret(); lvB = 250; sip = 0; } },
      frame: function (dt, on, m) {
        if (m && m !== mode) { mode = m; cyc = 0; if (t < 0) lvR = arret(); }
        var fl = 0, rf = 0, tp = 0, fu = 0, siA = 0, dv = 0;
        if (on && dt > 0) {
          if (t >= 0) {
            t += dt;
            thM = sm(t, 0, .6) * (1 - sm(t, 1.4, 2));
            ouvC = sm(t, .1, .7) * (1 - sm(t, 4.4, 5));
            fl = sm(t, .5, .9) * (1 - sm(t, 4.3, 4.8));
            lvR = t < 4.8 ? 690 + (497 - 690) * sm(t, .6, 4.4) : lvR;
            sip = sm(t, 1.5, 2.1) * (1 - sm(t, 5.2, 5.8));
            lvB = t < 2.1 ? 250 + 50 * sm(t, .7, 1.9) : t < 5.6 ? 300 - 125 * sm(t, 2.1, 5.3) : 175 + 75 * sm(t, 6, 12.5);
            siA = sm(t, 5.1, 5.4) * (1 - sm(t, 6.2, 6.8));
            if (t > 4.6) { var cible = arret(); remplit = lvR < cible - .5 ? 1 : 0; lvR = Math.min(cible, lvR + dt * 28); }
            rf = t > 4.6 && remplit ? 1 : 0; tp = rf && lvB < 249 ? 1 : 0;
            if (t > 14) { t = -1; remplit = 0; }
          } else {
            cyc += dt; thM = ouvC = sip = 0;
            if (mode === 'fuite') { fu = 1; var ph = cyc % 12; if (ph < 9) { lvR = 690 - 24 * ph / 9; rf = 0; } else { rf = 1; tp = 1; lvR = 666 + 24 * (ph - 9) / 3; } }
            else if (mode === 'haut') { lvR = 742; rf = 1; }
            else lvR = 690;
            lvB = 250;
          }
        }
        poser();
        var debordB = (fu || mode === 'haut' && rf || tp) && t < 0 ? 1 : 0;
        vers1.vit = 40; vers1.op = fl; vers1.opPts = .8 * fl;
        rimG.vit = rimD.vit = 36; rimG.op = rimD.op = fl; rimG.opPts = rimD.opPts = .8 * fl;
        pluie.forEach(function (p) { p.vit = 22; p.op = fl; p.opPts = .9 * fl; });
        jetC.vit = 50; jetC.op = fl; jetC.opPts = .85 * fl;
        sipC.vit = 70; sipC.op = sip; sipC.opPts = .8 * sip;
        vSiB.op = sip; vVal.op = Math.max(0, Math.min(1, (lvR - 430) / 40));
        remp.vit = 30; remp.op = rf; remp.opPts = .85 * rf;
        var tt = rf && (t >= 0 || mode === 'fuite'); tub.vit = 26; tub.op = tt ? 1 : 0; tub.opPts = .8 * tub.op;
        var tr = mode === 'haut' && rf && lvR > 740 ? 1 : 0; trop.vit = 30; trop.op = tr; trop.opPts = .8 * tr;
        fuite.vit = 12; fuite.op = fu; fuite.opPts = .9 * fu;
        deb.vit = 20; deb.op = Math.max(debordB, tr); deb.opPts = .85 * deb.op;
        bulles.op = siA;
        for (var i = 0; i < 30; i++) { var u = ((i * 37) % 30) / 30, s = (t * .9 + u) % 1; bulles.pose(i, (10 + 125 * s) * k, (178 + 95 * Math.sin(s * 1.9) + 8 * Math.sin(i)) * k, (Math.sin(i * 7.3) * 12) * k, siA * (s < .95 ? 1 : 0), 1.4); }
        bulles.fin();
      },
      etat: function () { return { chasse: t >= 0 ? 'go' : '', mode: mode, reservoir: lvR, cuvette: lvB, siphon: sip > .5, clapet: ouvC > .3, remplit: !!remplit }; }
    };
  };

  // ===== APPAREIL : pompe de puisard =====
  /* Niveau de la fosse en mm (fond intérieur à −604, dessus de la dalle à 0). Le flotteur pousse la tige :
     marche au niveau haut (−280), arrêt au niveau bas (−460) (exemple, à valider). Pluie : aucune / légère / forte.
     Panne de courant : la pompe ne part pas, le niveau monte jusqu'au repère d'alarme (−130), puis l'animation
     s'arrête là. Débits SANS échelle. */
  SIMS.puisard = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, Y0 = mod.Y0, XP = mod.XP, XF = mod.XF, YH = mod.YH, YX = mod.YX;
    var ON = -280, OFF = -460, ALARME = -130, FOND = -604;
    var pl = new T.Plane(new T.Vector3(0, -1, 0), 0);
    var vFo = U.vol(K.tour([[0, -603.3], [228, -603.3], [228, -4.6], [0, -4.6]], 'y', 56), BLEU, 1.15); vFo.mat.clippingPlanes.push(pl); vFo.mat.needsUpdate = true;
    var vVo = U.vol(K.cyl(75, 29, 'y', 32), BLEU, 1.1, [0, -562]);
    var vCol = U.vol(new T.TubeGeometry(new T.CatmullRomCurve3([[70, -562], [98, -560], [XP, -545], [XP, -330], [XP, -298]].map(function (p) { return new T.Vector3(p[0], p[1], 0); })), 40, 17.4, 12, false), BLEU, 1.1);
    var vRis = U.vol(K.cyl(19.6, YH - 1 + 298, 'y', 16), BLEU, 1.1, [XP, (YH - 1 - 298) / 2]);
    var vHor = U.vol(new T.TubeGeometry(new T.CatmullRomCurve3([[XP, YH], [860, YH], [860, YX], [1560, YX]].map(function (p) { return new T.Vector3(p[0], p[1], 0); }), false, 'catmullrom', .05), 80, 19.6, 12, false), BLEU, 1.1);
    var entree = F.courant(U.ch([[-950, -258], [-600, -258], [-240, -258], [-212, -262], [-196, -300], [-190, -400], [-188, -520]], 40), { n: 70, rayon: 34 * k, c: BLEU, dense: .9 });
    var pompe = F.courant(U.ch([[0, -600], [0, -575], [50, -562], [98, -558], [XP, -540], [XP, -300], [XP, 150], [XP, YH - 40], [XP + 40, YH], [820, YH], [860, YH - 30], [860, YX + 30], [900, YX], [1560, YX], [1600, 1170], [1630, 1110]], 17), { n: 120, rayon: 17 * k, c: BLEU });
    var tourb = F.nuage(40, false);
    var lv = -500, pluie = 'legere', courant = 'oui', marche = false, tourne = 0, deb = 0, clp = 0, tg = 0, ph = 0;
    return {
      option: function (id, v) { if (id === 'courant') courant = v === 'non' ? 'non' : 'oui'; },
      etape: function (e) { if (!e) return; if (e.niveau !== undefined) lv = e.niveau; if (e.courant) courant = e.courant; marche = false; },
      frame: function (dt, on, mode) {
        if (mode) pluie = mode;
        if (on && dt > 0) {
          var q = pluie === 'forte' ? 30 : pluie === 'legere' ? 10 : 0;
          if (lv >= ON) marche = true; else if (lv <= OFF) marche = false;
          var tourneVrai = marche && courant === 'oui';
          lv += (q - (tourneVrai ? 46 : 0)) * dt;
          lv = Math.max(FOND + 40, Math.min(courant === 'non' ? ALARME + 8 : -60, lv));
          ph += dt;
        }
        var run = on && marche && courant === 'oui';
        tourne += ((run ? 1 : 0) - tourne) * Math.min(1, dt * 3); mod.roueIn.rotation.y -= tourne * dt * 14;
        deb += ((run ? 1 : 0) - deb) * Math.min(1, dt * 3);
        clp += ((run ? 1 : 0) - clp) * Math.min(1, dt * 6); mod.clapetIn.rotation.z = 1.05 * clp;
        tg += ((marche ? 1 : 0) - tg) * Math.min(1, dt * 8); mod.tigeIn.position.y = 14 * tg;
        mod.flotteurIn.position.y = Math.max(-463 + 14 * tg, Math.min(-297 + 14 * tg, lv - 14));
        mod.cordon.allumer(run ? 1 : 0, '#e5402a');
        pl.constant = Y0 + k * lv;
        vHor.op = deb;
        var qq = pluie === 'forte' ? 1 : pluie === 'legere' ? .45 : 0;
        entree.vit = 18 + 22 * qq; entree.op = on && qq ? 1 : 0; entree.opPts = .5 + .4 * qq; entree.taux = .35 + .65 * qq;
        pompe.vit = 40; pompe.op = deb; pompe.opPts = .75 * deb;
        tourb.op = tourne;
        for (var i = 0; i < 40; i++) { var a = i / 40 * 6.283 - ph * 9, r = 30 + (i % 4) * 11; tourb.pose(i, r * Math.cos(a) * k, (-566 + (i % 3) * 8) * k, r * Math.sin(a) * k, .9, 1.1); }
        tourb.fin();
      },
      etat: function () { return { niveau: lv, hauteur: Math.round((lv - FOND) / 10), pompe: marche && courant === 'oui', flotteur: marche, courant: courant, pluie: pluie, alarme: lv >= ALARME - 5 }; }
    };
  };

  // ===== APPAREIL : chauffe-eau au gaz naturel =====
  /* Eau en couches (froide en bas, chaude en haut). Thermostat « appel » : le brûleur chauffe le fond et le carneau
     chauffe l'eau tout le long ; « satisfait » : seule la veilleuse brûle. Tirage normal : les fumées montent dans le
     carneau, la hotte et l'évent, avec de l'air de la pièce ; refoulement : elles sortent par la hotte dans la pièce.
     Vitesses SANS échelle. */
  SIMS['chauffe-eau-gaz'] = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, N = 30, YB = 306, YH = 1306, TF = 12, L = [], i, FUM = '#b4bac3', AIRP = '#e8eef5';
    for (i = 0; i < N; i++) L.push(58);
    function tAt(y) { var f = (y - YB) / (YH - YB) * N - .5, a = Math.max(0, Math.min(N - 1, Math.floor(f))), b = Math.min(N - 1, a + 1), u = Math.max(0, Math.min(1, f - a)); return L[a] + (L[b] - L[a]) * u; }
    var ci = mod.cuvInt;
    function rInt(y) { for (var m = 1; m < ci.length; m++) if (y <= ci[m][1]) { var A = ci[m - 1], B = ci[m]; return A[0] + (B[0] - A[0]) * (y - A[1]) / Math.max(1e-6, B[1] - A[1]); } return 52; }
    function yDish(r) { var D = [[52, 344], [100, 338], [150, 326], [199, 307]]; for (var m = 1; m < D.length; m++) if (r <= D[m][0]) return D[m - 1][1] + (D[m][1] - D[m - 1][1]) * (r - D[m - 1][0]) / (D[m][0] - D[m - 1][0]); return 307; }
    var pts = [], ys = [];
    [52.5, 80, 110, 140, 170, 198.5].forEach(function (r) { pts.push([r, yDish(r) + .5]); });
    for (i = 0; i <= 26; i++) { var y = 312 + (1300 - 312) * i / 26, r = Math.max(53, rInt(y) - 1); if (r > 53) pts.push([r, y]); }
    pts.push([52.5, 1300]); for (i = 12; i >= 0; i--) pts.push([52.5, 345 + (1295 - 345) * i / 12]);
    pts.forEach(function (p) { ys.push(p[1]); });
    var geo = K.tour(pts, 'y', 48), np = pts.length, nv = geo.attributes.position.count, col = new Float32Array(nv * 3);
    geo.setAttribute('color', new T.BufferAttribute(col, 3));
    var vC = U.vol(geo, '#ffffff', 1.25); vC.mat.vertexColors = true; vC.mat.needsUpdate = true;
    var c = new T.Color(), tmp = new T.Color();
    function teinteT(t, out) { return teinteEau(T, out, (t - TF) / (60 - TF), tmp); }
    function maj() { var cj = []; for (var j = 0; j < np; j++) { teinteT(tAt(ys[j]), c).convertSRGBToLinear(); cj.push(c.r, c.g, c.b); }
      for (var v = 0; v < nv; v++) { var jj = v % np; col[v * 3] = cj[jj * 3]; col[v * 3 + 1] = cj[jj * 3 + 1]; col[v * 3 + 2] = cj[jj * 3 + 2]; } geo.attributes.color.needsUpdate = true; }
    /* fumées (voile gris pâle) et air */
    var fum = F.courant(U.ch([[0, 140], [0, 230], [0, 300], [0, 600], [0, 1000], [0, 1300], [0, 1436]], 22), { n: 60, rayon: 36 * k, c: FUM, opPts: .5 });
    var fumV = F.courant(U.ch([[0, 1420], [0, 1500], [0, 1560], [0, 1780]], 26), { n: 24, rayon: 40 * k, c: FUM, c1: '#d3d7dc', opPts: .5 });
    var dil = [-1, 1].map(function (s) { return F.courant(U.ch([[s * 190, 1440], [s * 120, 1470], [s * 60, 1530], [0, 1590], [0, 1780]], 10), { n: 24, c: AIRP, opPts: .5 }); });
    var ref = [-1, 1].map(function (s) { return F.courant(U.ch([[0, 1432], [s * 80, 1446], [s * 150, 1452], [s * 210, 1420], [s * 280, 1330], [s * 330, 1200]], 16), { n: 34, rayon: 20 * k, c: FUM, dense: 1.1 }); });
    var desc = F.courant(U.ch([[0, 1780], [0, 1620], [0, 1560], [0, 1500]], 14), { n: 20, c: AIRP, opPts: .45 });
    var airC = F.courant(U.ch([[-330, 60], [-240, 70], [-150, 92], [-70, 118]], 12), { n: 18, c: AIRP, opPts: .45 });
    var mode = 'appel', tir = 'normal', br = 0, ph = 0, cle = -1;
    function preset(p) { for (i = 0; i < N; i++) L[i] = p === 'froid' ? (i < 20 ? 14 + i * .3 : 58) : 58; cle = -1; }
    return {
      option: function (id, v) { if (id === 'tirage') tir = v === 'refoulement' ? 'refoulement' : 'normal'; },
      etape: function (e) { if (!e) return; if (e.preset) preset(e.preset); if (e.tirage) tir = e.tirage; },
      frame: function (dt, on, m) {
        if (m) mode = m;
        var appel = on && mode === 'appel';
        br += ((appel ? 1 : 0) - br) * Math.min(1, dt * 3); ph += dt;
        if (on && dt > 0 && appel) {
          var q = 26 * dt; L[0] += q * .5; for (i = 0; i < N; i++) L[i] += q * .5 / N * (1.6 - 1.2 * i / N);
          for (var pa = 0; pa < 4; pa++) for (i = 0; i < N - 1; i++) if (L[i] > L[i + 1] + .02) { var mm = (L[i] + L[i + 1]) / 2; L[i] = L[i + 1] = mm; }
          for (i = 0; i < N; i++) L[i] = Math.min(L[i], 62);
        }
        var k2 = Math.round(L.reduce(function (s, v) { return s + v; }, 0) * 3); if (k2 !== cle) { cle = k2; maj(); }
        mod.flammes.forEach(function (f, j) { var s = br * (.85 + .15 * Math.sin(ph * 17 + j * 1.7)); f.scale.set(Math.max(.01, br), Math.max(.01, s), Math.max(.01, br)); f.visible = br > .02; });
        mod.pilote.scale.y = .85 + .15 * Math.sin(ph * 13);
        var nor = tir === 'normal' ? 1 : 0;
        fum.vit = 30; fum.op = br; fum.opPts = .5 * br; fumV.vit = 30; fumV.op = nor * br; fumV.opPts = .5 * fumV.op;
        dil.forEach(function (d) { d.vit = 18; d.op = nor * br; d.opPts = .5 * d.op; });
        ref.forEach(function (d) { d.vit = 14; d.op = (1 - nor) * br; d.opPts = .7 * d.op; });
        desc.vit = 10; desc.op = (1 - nor) * br; desc.opPts = .45 * desc.op;
        airC.vit = 14; airC.op = br; airC.opPts = .45 * br;
      },
      etat: function () { var p = 0; for (i = 0; i < N; i++) p += Math.max(0, Math.min(1, (L[i] - 40) / 16)); return { pct: Math.round(p / N * 100), bruleur: mode === 'appel', tirage: tir, tHaut: L[N - 1], tBas: L[2] }; }
    };
  };

  // ===== APPAREIL : chauffe-eau instantané =====
  /* Curseur : débit d'eau chaude demandé (0 à 10 L/min). Sous le seuil (1,9 L/min), rien ne s'allume. Au-dessus,
     le brûleur module pour atteindre la consigne. Exemple (à valider) : eau froide 10 °C, consigne 49 °C,
     puissance 10 % à 100 % de 32 kW. Hausse possible = puissance maximale ÷ (débit × 4,186 kJ/kg·°C). */
  SIMS.instantane = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, C = mod.courbes, TF = 10, CONS = 49, PMAX = 32, SEUIL = 1.9, FUM = '#b4bac3', AIRP = '#e8eef5', CDS = '#9fd3e0';
    function vtube(c, r, coul) { return U.vol(new T.TubeGeometry(c, 44, r, 8, false), coul, 1.2); }
    var vF = [vtube(C.froid, 8.4, BLEU), vtube(C.ris, 6.4, BLEU)], vS = vtube(C.sec, 5.6, ORANGE), vD = vtube(C.desc, 6.4, ORANGE), vP = vtube(C.prim, 6.5, ROUGE), vH = vtube(C.chaud, 8.4, ROUGE);
    function crb(c, n, col, c1, r) { var p = c.getSpacedPoints(Math.max(8, Math.round(c.getLength() / 30))).map(function (v) { return [v.x, v.y]; }); return F.courant(U.ch(p, r || 5), { n: n, c: col, c1: c1 || col, rayon: (r || 5) * k }); }
    var cs = [crb(C.froid, 14, BLEU), crb(C.ris, 22, BLEU), crb(C.sec, 40, BLEU, ORANGE), crb(C.desc, 10, ORANGE), crb(C.prim, 50, ORANGE, ROUGE), crb(C.chaud, 24, ROUGE)];
    var fum = F.courant(U.ch([[0, 490], [0, 560], [0, 740], [0, 770], [0, 900], [0, 1000], [0, 1420]], 30), { n: 60, rayon: 40 * k, c: FUM, c1: '#d3d7dc', opPts: .5 });
    var air = [-1, 1].map(function (s) { return F.courant(U.ch([[s * 50, 1420], [s * 50, 1010], [s * 190, 960], [s * 205, 700], [s * 190, 420], [-60 + s * 30, 380]], 8), { n: 30, c: AIRP, opPts: .5 }); });
    var cd = F.courant(U.ch(C.cd.getSpacedPoints(30).map(function (v) { return [v.x, v.y]; }).concat(C.ne.getSpacedPoints(8).map(function (v) { return [v.x + 0, v.y]; })), 4), { n: 26, c: CDS, opPts: .9 });
    var gouttes = [-110, -60, -10, 40, 90, 120].map(function (x, i) { return F.courant(U.ch([[x, 784, -20 - i * 9], [x, 757, -20 - i * 9]], 2), { n: 3, c: CDS, taille: 1.2, fondu: .3 }); });
    var q = 0, qv = 0, mod_ = 0, tOut = TF, ph = 0;
    var cB = new T.Color(BLEU), tmp = new T.Color(), c = new T.Color();
    function teinte(t) { return teinteEau(T, c, (t - TF) / (60 - TF), tmp); }
    return {
      valeur: function (v, inst) { q = Math.max(0, Math.min(10, v)); if (inst) qv = q; },
      etape: function (e) { if (e && e.debit !== undefined) q = e.debit; },
      frame: function (dt, on) {
        ph += dt; qv += (q - qv) * Math.min(1, dt * 3);
        var marche = on && qv >= SEUIL, besoin = qv * 4.186 * (CONS - TF) / 60, cible = marche ? Math.max(.1, Math.min(1, besoin / PMAX)) : 0;
        mod_ += (cible - mod_) * Math.min(1, dt * 2);
        var tMax = marche ? TF + PMAX * 60 / (4.186 * qv) : TF, tCible = marche ? Math.min(CONS, tMax) : TF + (tOut - TF) * .98;
        tOut += (tCible - tOut) * Math.min(1, dt * 1.2);
        mod.flammes.forEach(function (f, j) { var s = mod_ * (.85 + .15 * Math.sin(ph * 17 + j * 1.3)); f.scale.set(Math.max(.01, .5 + .5 * mod_), Math.max(.01, s), Math.max(.01, .5 + .5 * mod_)); f.visible = mod_ > .03; });
        mod.turbine.rotation.y -= qv * dt * 4; mod.rotor.rotation.z -= (mod_ > .03 ? 6 + 18 * mod_ : 0) * dt;
        var flot = on && qv > .2 ? 1 : 0, a = Math.min(1, qv / 4);
        var x = (tOut - TF) / (CONS - TF);
        vS.teinte(teinte(TF + (tOut - TF) * .25)); vD.teinte(teinte(TF + (tOut - TF) * .3)); vP.teinte(teinte(tOut)); vH.teinte(teinte(tOut));
        cs[2].c1.copy(teinte(TF + (tOut - TF) * .3)); cs[3].c0.copy(cs[2].c1); cs[3].c1.copy(cs[2].c1); cs[4].c0.copy(cs[2].c1); cs[4].c1.copy(teinte(tOut)); cs[5].c0.copy(cs[4].c1); cs[5].c1.copy(cs[4].c1);
        cs.forEach(function (cr) { cr.vit = 6 + 6 * qv; cr.op = flot; cr.opPts = .5 + .3 * a; });
        var fb = mod_ > .03 ? 1 : 0;
        fum.vit = 18 + 30 * mod_; fum.op = fb; fum.opPts = .5 * fb; air.forEach(function (r) { r.vit = 14 + 20 * mod_; r.op = fb; r.opPts = .45 * fb; });
        cd.vit = 8; cd.op = fb; cd.opPts = .9 * fb; gouttes.forEach(function (g) { g.vit = 1.2; g.op = fb; g.opPts = .95 * fb; });
      },
      etat: function () { return { valeur: q, debit: Math.round(qv * 10) / 10, allume: qv >= SEUIL, modulation: Math.round(mod_ * 100), sortie: Math.round(tOut), hausse: qv >= SEUIL ? Math.round(PMAX * 60 / (4.186 * qv)) : 0 }; }
    };
  };

  // ===== APPAREIL : adoucisseur d'eau =====
  /* Cinq cycles : service, contre-lavage, saumurage et rinçage lent, rinçage rapide, remplissage du bac.
     Ions (petits points) : blanc = calcium et magnésium (dureté), jaune pâle = sodium. En service, la dureté est
     captée par la résine (front d'épuisement qui descend) ; en saumurage, l'inverse. Vitesses SANS échelle. */
  SIMS.adoucisseur = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, XT = mod.XT, XB = mod.XB, XW = mod.XW, YV = mod.YV, Y0 = mod.Y0, SAU = '#e9d36a';
    function ch3(pts, h) { return pts.map(function (p) { return [p[0] * k, p[1] * k, (p[2] || 0) * k, h * k, h * k, h * k]; }); }
    function cr(pts, h, o) { return F.courant(ch3(pts, h), o); }
    function rev(p) { return p.slice().reverse(); }
    function pc(c, n) { return c.getSpacedPoints(n).map(function (v) { return [v.x, v.y, v.z]; }); }
    var IN = [[-470, YV - 12, -150], [-320, YV - 12, -150], [-290, YV, -150], [-290, YV, -20], [-290, YV, 0]];
    var TOP = [[-290, YV, 0], [-265, YV, 0], [-265, YV - 24, 0], [-265, 1392, 0]];
    var RIS = [[XT, 62, 0], [XT, 700, 0], [XT, 1390, 0], [XT, YV - 24, 0], [XT, YV, 0]];
    var OUT = [[-170, YV, 0], [-170, YV, -20], [-170, YV, -150], [-320, YV + 14, -150], [-470, YV + 14, -150]];
    var DRN = [[XT, YV, 0], [-130, YV + 6, 0]].concat(pc(mod.courbes.drain, 20)).concat([[-40, 380, 0], [-40, 0, 0], [-40, -60, 0]]);
    var BRI = pc(mod.courbes.saumure, 30);
    var lanes = [-80, -40, 0, 40, 80].map(function (o, i) { return [[-265, 1392, 0], [XT + o, 1300, -30 - i * 12], [XT + o, 700, -30 - i * 12], [XT + o, 110, -30 - i * 12], [XT, 62, 0]]; });
    var C = {
      inC: cr(IN, 7, { n: 16, rayon: 6 * k, c: BLEU }), top: cr(TOP, 6, { n: 10, rayon: 5 * k, c: BLEU }), topR: cr(rev(TOP).concat([[-170, YV, 0], [-130, YV + 6, 0]]), 6, { n: 12, rayon: 5 * k, c: BLEU }),
      ris: cr(RIS, 7, { n: 30, rayon: 7 * k, c: BLEU }), risR: cr([[-290, YV, 0]].concat(rev(RIS)), 7, { n: 30, rayon: 7 * k, c: BLEU }),
      out: cr([[XT, YV, 0]].concat(OUT), 7, { n: 16, rayon: 6 * k, c: BLEU }), byp: cr([[-290, YV, 0], [-230, YV + 8, 0], [-170, YV, 0]].concat(OUT), 6, { n: 14, rayon: 5 * k, c: BLEU }),
      drn: cr(DRN, 5, { n: 40, rayon: 5 * k, c: BLEU }), bri: cr(rev(BRI).concat([[-150, YV, 0]]), 4, { n: 40, rayon: 4 * k, c: SAU }), fill: cr([[-150, YV, 0]].concat(BRI, [[XW + 40, 40, -20], [XW + 120, 30, -60]]), 4, { n: 40, rayon: 4 * k, c: BLEU })
    };
    var bas = lanes.map(function (p) { return cr(p, 14, { n: 18, c: BLEU, opPts: .6 }); }), haut = lanes.map(function (p) { return cr(rev(p), 14, { n: 18, c: BLEU, opPts: .6 }); });
    var pl = new T.Plane(new T.Vector3(0, -1, 0), 0);
    var vB = U.vol(K.tour([[0, 6], [184, 6], [184, 940], [0, 940]], 'y', 48), BLEU, 1, [XB, 0, 0]); vB.mat.clippingPlanes.push(pl); vB.mat.needsUpdate = true;
    /* ions : 60 en mouvement + 180 fixés sur la résine (deux nuages de points) */
    var NM = 90, NF = 200, mv = [], i;
    function nuageI(n) {
      var p = new Float32Array(n * 3), c = new Float32Array(n * 3);
      for (var j = 0; j < n; j++) { var a = Math.PI / 2 + Math.random() * Math.PI, r = Math.sqrt(Math.random()) * 110; p[j * 3] = r * Math.sin(a); p[j * 3 + 1] = Math.random() * 920; p[j * 3 + 2] = Math.min(-8, r * Math.cos(a)); }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('color', new T.BufferAttribute(c, 3));
      var pt = new T.Points(g, new T.PointsMaterial({ size: 22 * k, map: mod.sprite('#ffffff'), alphaTest: .5, vertexColors: true, depthTest: false, transparent: true }));
      pt.renderOrder = 9; pt.raycast = function () {}; mod.lit.add(pt); return { p: p, c: c, g: g, pt: pt };
    }
    var IM = nuageI(NM), IF = nuageI(NF); for (i = 0; i < NM; i++) mv.push(Math.random());
    var cCa = new T.Color('#ffffff'), cNa = new T.Color('#f2dc5a');
    var cyc = 'service', f = .25, lvB = 300, ph = 0, ex = 0, pis = 0, PIS = { service: 0, contre: -14, saumure: 10, rincage: 20, remplissage: -24 };
    var ACT = { service: ['inC', 'top', 'ris', 'out'], contre: ['inC', 'risR', 'topR', 'drn', 'byp'], saumure: ['inC', 'bri', 'top', 'ris', 'drn', 'byp'], rincage: ['inC', 'top', 'ris', 'drn', 'byp'], remplissage: ['inC', 'fill', 'byp'] };
    return {
      etape: function (e) { if (e && e.front !== undefined) f = e.front; if (e && e.bac !== undefined) lvB = e.bac; },
      frame: function (dt, on, m) {
        if (m) cyc = m; ph += dt;
        var act = ACT[cyc] || [], vit = cyc === 'rincage' ? 34 : cyc === 'saumure' ? 12 : 22;
        Object.keys(C).forEach(function (kk) { var c = C[kk], o = on && act.indexOf(kk) >= 0 ? 1 : 0; c.vit = kk === 'bri' || kk === 'fill' ? 14 : vit; c.op = o; c.opPts = .75 * o; });
        var down = on && (cyc === 'service' || cyc === 'saumure' || cyc === 'rincage'), up = on && cyc === 'contre', brine = cyc === 'saumure';
        bas.forEach(function (c) { c.vit = vit * .6; c.op = down ? 1 : 0; c.opPts = .6 * c.op; c.c0.set(brine ? SAU : BLEU); c.c1.copy(c.c0); });
        haut.forEach(function (c) { c.vit = vit * .8; c.op = up ? 1 : 0; c.opPts = .6 * c.op; });
        if (on && dt > 0) {
          if (cyc === 'service') f = Math.min(.92, f + dt * .012);
          if (cyc === 'saumure') { f = Math.max(0, f - dt * .045); lvB = Math.max(110, lvB - dt * 22); }
          if (cyc === 'remplissage') lvB = Math.min(300, lvB + dt * 30);
        }
        ex += ((up ? 1 : 0) - ex) * Math.min(1, dt * 2); mod.lit.scale.y = 1 + .12 * ex; mod.lit.position.x = XT + (up ? Math.sin(ph * 23) * 1.5 : 0);
        pis += ((PIS[cyc] || 0) - pis) * Math.min(1, dt * 4); mod.piston.position.x = pis;
        pl.constant = Y0 + k * lvB; mod.flotteurIn.position.y = lvB - 12;
        var yF = 920 * (1 - f), ionsOn = on && (cyc === 'service' || cyc === 'saumure');
        IM.pt.visible = ionsOn; IF.pt.visible = on;
        for (i = 0; i < NM; i++) {
          var y = IM.p[i * 3 + 1];
          if (ionsOn && dt > 0) { y -= dt * 120 * (.7 + .6 * mv[i]); if (y < 0) { y = 920; mv[i] = Math.random(); } IM.p[i * 3 + 1] = y; }
          ((cyc === 'saumure' ? y < yF : y > yF) ? cCa : cNa).toArray(IM.c, i * 3);
        }
        for (i = 0; i < NF; i++) (IF.p[i * 3 + 1] > yF ? cCa : cNa).toArray(IF.c, i * 3);
        IM.g.attributes.position.needsUpdate = IM.g.attributes.color.needsUpdate = IF.g.attributes.color.needsUpdate = true;
      },
      etat: function () { return { cycle: cyc, epuise: Math.round(f * 100), bac: Math.round(lvB) }; }
    };
  };

  // ===== APPAREIL : pompe submersible =====
  /* Pressostat : démarre à 30 lb/po², arrête à 50 lb/po² (exemple, à valider). Robinet ouvert : la pression baisse.
     Niveau de la nappe : normal (statique −1900, pompage −2300) ou bas (statique −2850, pompage sous la crépine) :
     la pompe tourne à vide, sans débit. Profondeurs du dessin COMPRIMÉES ; vitesses SANS échelle. */
  SIMS.submersible = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, XR = mod.XR, YB = mod.YB, Y0 = mod.Y0, C = mod.courbes, DEM = 30, ARR = 50, CREP = -2950;
    function pc(c, n) { return c.getSpacedPoints(n).map(function (v) { return [v.x, v.y]; }); }
    var pl = new T.Plane(new T.Vector3(0, -1, 0), 0);
    var vP = U.vol(K.tour([[0, -3290], [78, -3290], [78, 440], [0, 440]], 'y', 40), BLEU, .9); vP.mat.clippingPlanes.push(pl); vP.mat.needsUpdate = true;
    [C.chute, C.cond].forEach(function (c) { U.vol(new T.TubeGeometry(c, 60, 12.4, 8, false), BLEU, 1.2); });
    U.vol(new T.TubeGeometry(C.mai, 50, 9.8, 8, false), BLEU, 1.2);
    var geoE = K.dyn(7, 32); F.volume(geoE, BLEU, 1.3, [XR * k, YB * k, 0]);
    var zz = []; for (var j = 0; j < 6; j++) { var y0 = -2940 + j * 48; zz.push([0, y0 + 14], [30, y0 + 22], [44, y0 + 34], [20, y0 + 44]); }
    var pomp = F.courant(U.ch([[0, -2990], [44, -2975], [30, -2950], [8, -2945]].concat(zz, [[0, -2640], [0, -2580]], pc(C.chute, 40), pc(C.cond, 40).slice(1)), 9), { n: 140, c: BLEU });
    var vers = F.courant(U.ch(pc(C.cond, 4).slice(-2).concat([[XR, -2110], [XR, -2060], [XR, -2000]]), 9), { n: 14, rayon: 9 * k, c: BLEU });
    var mais = F.courant(U.ch([[XR, -2040], [XR, -2110]].concat(pc(C.mai, 30)).concat([[1950, -1380], [1950, -1420], [1950, -1800], [1950, -2140]]), 8), { n: 60, c: BLEU });
    var p = 40, marche = false, tap = false, nappe = 'normal', lv = -1900, deb = 0, dm = 0, tour = 0, fV = -1, vo = 0;
    return {
      option: function (id, v) { if (id === 'nappe') nappe = v === 'bas' ? 'bas' : 'normal'; },
      etape: function (e) { if (!e) return; if (e.nappe) { nappe = e.nappe; lv = nappe === 'bas' ? -2850 : -1900; } if (e.p !== undefined) p = e.p; },
      frame: function (dt, on, mode) {
        tap = on && mode === 'ouvert';
        if (!on) marche = false; else if (p <= DEM) marche = true; else if (p >= ARR) marche = false;
        var stat = nappe === 'bas' ? -2850 : -1900, pomp_ = nappe === 'bas' ? -3010 : -2300;
        if (on && dt > 0) lv += ((marche ? pomp_ : stat) - lv) * Math.min(1, dt * .6);
        var eau = lv > CREP + 10, eff = marche && eau, coule = tap && p > 1;
        p = Math.max(0, Math.min(ARR + .4, p + ((eff ? 5 : 0) - (coule ? 3.2 : 0)) * dt));
        tour += ((marche ? 1 : 0) - tour) * Math.min(1, dt * 3); mod.arbre.rotation.y -= tour * dt * 16;
        deb += ((eff ? 1 : 0) - deb) * Math.min(1, dt * 3); dm += ((coule ? 1 : 0) - dm) * Math.min(1, dt * 3);
        mod.clapetIn.position.y = 8 * deb; mod.mano.set(p); vo += ((tap ? 1 : 0) - vo) * Math.min(1, dt * 5); mod.volant.rotation.y = 1.3 * vo;
        mod.cable.allumer(marche ? 1 : 0, '#e5402a'); mod.fil2.allumer(marche ? 1 : 0, '#e5402a');
        var f = Math.max(0, Math.min(1, (p - 22) / 28));
        if (Math.abs(f - fV) > .003) { fV = f; mod.vessie.userData.maj(mod.vessiePts(f, 0), true); geoE.userData.maj(mod.vessiePts(f, 4).map(function (q) { return [q[0] * k, q[1] * k]; }), false); }
        pl.constant = Y0 + k * lv;
        var a = Math.min(1, deb * 3); pomp.vit = 40 * deb; pomp.op = a; pomp.opPts = .7 * a; vers.vit = 30 * deb; vers.op = a; vers.opPts = .7 * a;
        var m3 = Math.min(1, dm * 3); mais.vit = 30 * dm; mais.op = m3; mais.opPts = .7 * m3;
      },
      etat: function () { return { p: p, tourne: marche, ouvert: tap, nappe: nappe, niveau: Math.round(lv), avide: marche && lv <= CREP + 10 }; }
    };
  };

  // ===== APPAREIL : siphon en P =====
  /* Garde d'eau : du bas du bras de siphon (y ≈ 526) au haut du creux (y ≈ 442,5), environ 83 mm. Robinet ouvert :
     l'eau passe ; fermé : la garde reste (siphon en P ventilé). Sans évent ou siphon en S : à la fin de l'écoulement,
     la garde est aspirée (siphonnage / autosiphonnage) et les gaz d'égout remontent. Vitesses SANS échelle. */
  SIMS.siphon = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, Y0 = mod.Y0, XS = mod.XS, YB = mod.YB, C = mod.courbes, GAZ = '#9fb86a', AIRP = '#e8eef5';
    var WEIR = 526, DIP = 442.5, pl = new T.Plane(new T.Vector3(0, -1, 0), 0);
    var vJ = U.vol(new T.TubeGeometry(C.J, 60, 16.5, 12, false), BLEU, 1.2); vJ.mat.clippingPlanes.push(pl); vJ.mat.needsUpdate = true;
    var vS = U.vol(new T.TubeGeometry(C.S, 60, 14, 10, false), BLEU, 1.2);
    function pc(c, n) { return c.getSpacedPoints(n).map(function (v) { return [v.x, v.y]; }); }
    var robi = F.courant(U.ch([[40, 955], [30, 880], [10, 800]], 4), { n: 16, rayon: 4 * k, c: BLEU, dense: 1.3 });
    var desc = F.courant(U.ch([[0, 800], [0, 620]].concat(pc(C.J, 24)), 9), { n: 40, rayon: 9 * k, c: BLEU });
    var parB = F.courant(U.ch(pc(C.B, 20).map(function (p) { return [p[0], p[1] - 9]; }).concat([[XS, YB - 20], [XS, 300], [XS, -60]]), 6), { n: 40, rayon: 6 * k, c: BLEU });
    var parS = F.courant(U.ch(pc(C.S, 30), 9), { n: 40, rayon: 10 * k, c: BLEU });
    var air = F.courant(U.ch([[XS, 1400], [XS, 900], [XS, 600]], 10), { n: 20, c: AIRP, opPts: .5 });
    var gazP = F.courant(U.ch([[XS, -40], [XS, YB - 10]].concat(pc(C.B, 16).reverse(), pc(C.J, 24).reverse(), [[0, 640], [0, 800], [0, 900], [10, 1060]]), 12), { n: 50, rayon: 10 * k, c: GAZ, opPts: .55 });
    var gazS = F.courant(U.ch([[220, -40], [220, 400]].concat(pc(C.S, 24).reverse().slice(6), pc(C.J, 24).reverse(), [[0, 640], [0, 800], [0, 900], [10, 1060]]), 12), { n: 50, rayon: 10 * k, c: GAZ, opPts: .55 });
    var mode = 'ferme', mont = 'P', h = WEIR, fl = 0, aspi = 0, t = -1;
    function maj() { mod.groupes.bras.visible = mont !== 'S'; mod.groupes.S.visible = mont === 'S'; mod.groupes.event.visible = mont === 'P'; mod.groupes.cap.visible = mont === 'sans'; E.majContenu(); }
    maj();
    return {
      option: function (id, v) { if (id === 'montage') { mont = v; maj(); } },
      etape: function (e) { if (!e) return; if (e.montage) { mont = e.montage; maj(); } h = e.garde === 'perdue' ? DIP - 2 : WEIR; t = e.vidange ? 0 : -1; },
      frame: function (dt, on, m) {
        if (m) mode = m;
        var coule = on && (mode === 'ouvert' || (t >= 0 && t < 4));
        if (on && t >= 0) { t += dt; if (t > 9) t = -1; }
        fl += ((coule ? 1 : 0) - fl) * Math.min(1, dt * 3);
        if (on && dt > 0) {
          if (coule) h = WEIR;
          else if (mont !== 'P' && fl > .05) aspi = 1;
          if (aspi && !coule) { h = Math.max(DIP - 2, h - dt * 60); if (h <= DIP - 2) aspi = 0; }
        }
        pl.constant = Y0 + k * h;
        var perdue = h < DIP;
        robi.vit = 30; robi.op = fl; robi.opPts = .9 * fl; desc.vit = 26; desc.op = fl; desc.opPts = .8 * fl;
        parB.vit = 26; parB.op = mont !== 'S' ? fl : 0; parB.opPts = .8 * parB.op; parS.vit = 30; parS.op = mont === 'S' ? Math.max(fl, aspi) : 0; parS.opPts = .8 * parS.op;
        vS.op = mont === 'S' ? Math.max(fl, aspi) : 0;
        air.vit = 16; air.op = mont === 'P' ? fl : 0; air.opPts = .5 * air.op;
        var g = on && perdue && !coule ? 1 : 0;
        gazP.vit = 8; gazP.op = mont !== 'S' ? g : 0; gazP.opPts = .5 * gazP.op; gazS.vit = 8; gazS.op = mont === 'S' ? g : 0; gazS.opPts = .5 * gazS.op;
      },
      etat: function () { return { montage: mont, coule: fl > .5, garde: h < DIP ? 0 : Math.round(h - DIP), perdue: h < DIP }; }
    };
  };

  // ===== APPAREIL : avaloir de sol =====
  /* Garde d'eau : du bas du bras (y ≈ −228) au haut du creux (y ≈ −286). « Pas utilisé depuis des mois » : l'eau
     s'évapore (accéléré). Avec amorceur : à chaque baisse de pression dans l'eau froide (un robinet s'ouvre
     ailleurs, simulé toutes les 4 s), un peu d'eau descend par le petit tuyau et remplit la garde. */
  SIMS.avaloir = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, Y0 = mod.Y0, C = mod.courbes, GAZ = '#9fb86a', WEIR = -228, DIP = -286;
    function pc(c, n) { return c.getSpacedPoints(n).map(function (v) { return [v.x, v.y]; }); }
    var pl = new T.Plane(new T.Vector3(0, -1, 0), 0);
    var vS = U.vol(new T.TubeGeometry(C.S, 70, 37.5, 14, false), BLEU, 1.2); vS.mat.clippingPlanes.push(pl); vS.mat.needsUpdate = true;
    var amo = F.courant(U.ch([[mod.XF + 40, 900], [mod.XF + 40, 560], [mod.XF + 40, 480]].concat(pc(C.L, 30), [[-60, mod.YP], [-30, -150], [-5, -200]]), 5), { n: 40, rayon: 4 * k, c: BLEU, dense: 1.3 });
    var gaz = F.courant(U.ch(pc(C.S, 40).reverse().concat([[0, -120], [0, -40], [0, 40], [10, 300], [30, 600]]), 22), { n: 60, rayon: 22 * k, c: GAZ, opPts: .55 });
    var mode = 'sans', usage = 'utilise', h = WEIR, ph = 0, pulse = 0;
    return {
      option: function (id, v) { if (id === 'usage') { usage = v; if (v === 'utilise') h = WEIR; } },
      etape: function (e) { if (!e) return; if (e.usage) usage = e.usage; h = e.garde !== undefined ? e.garde : WEIR; ph = 3; },
      frame: function (dt, on, m) {
        if (m) mode = m;
        if (on && dt > 0) {
          ph += dt;
          if (usage === 'abandon') h = Math.max(DIP - 6, h - dt * 5); else h = WEIR;
          if (mode === 'avec' && ph % 4 < dt) pulse = 1;
          if (pulse > 0) { pulse -= dt / 1.4; h = Math.min(WEIR, h + dt * 70); }
        }
        pl.constant = Y0 + k * h;
        var p = Math.max(0, pulse); amo.vit = 40; amo.op = on && p > 0 ? 1 : 0; amo.opPts = .9 * amo.op;
        var g = on && h < DIP ? 1 : 0; gaz.vit = 9; gaz.op = g; gaz.opPts = .55 * g;
      },
      etat: function () { return { usage: usage, amorceur: mode, garde: h < DIP ? 0 : Math.round(h - DIP), perdue: h < DIP }; }
    };
  };

  // ===== APPAREIL : séparateur de graisse =====
  /* Niveau d'eau dans le boîtier = bas de la sortie (y = 239). La graisse flotte : couche de 239 − g à 245.
     Vidange de l'évier : l'eau chaude grasse entre, refroidit, la graisse monte et la couche s'épaissit.
     « Pas vidangé » : la couche descend jusqu'à la prise de sortie et la graisse s'échappe. Vitesses SANS échelle. */
  SIMS.graisse = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, Y0 = mod.Y0, CX = mod.CX, C = mod.courbes, GR = '#e3b341', NIV = 239;
    function pc(c, n) { return c.getSpacedPoints(n).map(function (v) { return [v.x, v.y]; }); }
    function plan(nx, ny) { return new T.Plane(new T.Vector3(nx, ny, 0), 0); }
    var plE = plan(0, -1), plG1 = plan(0, -1), plG2 = plan(0, 1);
    var lx = function (r, y) { return [r, y, CX, 294, 169, .2]; };
    var vE = U.vol(mod.lathX([lx(0, 6), lx(1, 6), lx(1, 399), lx(0, 399)], 0, 360, 48), BLEU, 1); vE.mat.clippingPlanes.push(plE); vE.mat.needsUpdate = true;
    var vG = U.vol(mod.lathX([lx(0, 6), lx(1, 6), lx(1, 399), lx(0, 399)], 0, 360, 48), GR, 2.6); vG.mat.clippingPlanes.push(plG1, plG2); vG.mat.needsUpdate = true;
    var chaud = F.courant(U.ch([[-450, 740], [-450, 600], [-450, 520], [-450, 480]].concat(pc(C.inn, 24)), 9), { n: 50, rayon: 9 * k, c: ROUGE, c1: ORANGE });
    var dans = F.courant(U.ch([[-120, 330], [-90, 300], [-80, 200], [-60, 90], [0, 60], [150, 60], [300, 70], [360, 60], [380, 80]].concat(pc(C.out, 30).slice(1)), 12), { n: 70, rayon: 12 * k, c: ORANGE, c1: BLEU });
    var gout = [0, 1, 2, 3, 4].map(function (i) { var x = 0 + i * 60; return F.courant(U.ch([[-80, 200 - i * 20, -20 - i * 25], [x - 20, 150, -30 - i * 25], [x + 20, 210, -40 - i * 20], [x + 30, 236, -40 - i * 20]], 6), { n: 8, c: GR, taille: 1.3, opPts: 1, fondu: 1 }); });
    var fuite = F.courant(U.ch([[300, 150], [360, 70], [380, 80]].concat(pc(C.out, 30).slice(1)), 8), { n: 40, c: GR, taille: 1.2, opPts: 1 });
    var air = F.courant(U.ch(pc(C.air, 20).reverse(), 6), { n: 16, c: '#e8eef5', opPts: .5 });
    var mode = 'repos', ent = 'ok', g = 30;
    function poser() { var yG = NIV - g; plE.constant = Y0 + k * yG; plG1.constant = Y0 + k * (NIV + 5); plG2.constant = -(Y0 + k * yG); }
    poser();
    return {
      option: function (id, v) { if (id === 'entretien') { ent = v; g = v === 'plein' ? 190 : 30; } },
      etape: function (e) { if (!e) return; if (e.entretien) { ent = e.entretien; g = ent === 'plein' ? 190 : 30; } },
      frame: function (dt, on, m) {
        if (m) mode = m;
        var v = on && mode === 'vidange';
        if (v && dt > 0) g = Math.min(ent === 'plein' ? 200 : 140, g + dt * 4);
        poser();
        var fu = v && NIV - g < 90 ? 1 : 0;
        chaud.vit = dans.vit = 26; chaud.op = dans.op = v ? 1 : 0; chaud.opPts = dans.opPts = .7 * (v ? 1 : 0);
        gout.forEach(function (c) { c.vit = 9; c.op = v && !fu ? 1 : 0; c.opPts = c.op; });
        fuite.vit = 22; fuite.op = fu; fuite.opPts = fu; air.vit = 12; air.op = v ? 1 : 0; air.opPts = .5 * air.op;
      },
      etat: function () { return { entretien: ent, graisse: Math.round(g), fuite: mode === 'vidange' && NIV - g < 90 }; }
    };
  };

  // ===== APPAREIL : fosse septique et champ d'épuration =====
  /* Couches par compartiment (boîtes d'eau colorées) : boues au fond, eau claire, écume en surface (niveau
     y = −850). « Fosse pas vidangée » : boues et écume épaisses ; des solides passent au champ, qui se colmate
     (l'eau monte dans le lit de pierre). Vitesses et épaisseurs SANS échelle. */
  SIMS.septique = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, C = mod.courbes, L = mod.L, BOUE = '#6b5232', CLAIR = '#8fb3b0', ECU = '#cdb27a', USEE = '#9b8b6a';
    function pc(c, n) { return c.getSpacedPoints(n).map(function (v) { return [v.x, v.y]; }); }
    function bt(col, op) { return F.volume(new T.BoxGeometry(1, 1, 1), col, op); }
    var comp = [[-799.5, 449.5], [550.5, 1199.5]].map(function (c) { return { x0: c[0], x1: c[1], b: bt(BOUE, 3), e: bt(CLAIR, 1.1), s: bt(ECU, 2.6) }; });
    function boite(v, x0, x1, y0, y1) { var h = Math.max(.5, y1 - y0); v.m.scale.set((x1 - x0) * k, h * k, 1198 * k); v.m.position.set((x0 + x1) / 2 * k, (y0 + y1) / 2 * k, 0); }
    var vC = bt('#7f6a4a', 2.4), vMare = bt(CLAIR, 1.4);
    var ent = F.courant(U.ch(pc(C.dm, 20).concat([[-700, -760], [-700, -900], [-700, -1100], [-600, -1150]]), 22), { n: 50, rayon: 22 * k, c: USEE });
    var tr = F.courant(U.ch([[-200, -1000], [300, -1200], [500, -1225], [700, -1150], [900, -1000], [1080, -1360], [1080, -900], [1080, -850]].concat(pc(C.so, 20), [[2100, -900], [2260, -910], [4300, -910]]), 20), { n: 90, c: CLAIR, opPts: .7 });
    var perc = []; for (var i = 0; i < 7; i++) { var x = 2500 + i * 280; perc.push(F.courant(U.ch([[x, -940], [x - 20, -1150], [x - 30, -1500]], 40), { n: 10, c: CLAIR, opPts: .6 })); }
    var sol = F.courant(U.ch([[-200, -1050], [300, -1225], [500, -1225], [800, -1150], [1080, -1360], [1080, -850]].concat(pc(C.so, 20), [[2100, -900], [2260, -910], [3600, -910]]), 14), { n: 40, c: BOUE, taille: 1.4, opPts: 1 });
    var mode = 'repos', ent_ = 'ok', boue = 250, ecu = 70, colm = 0;
    function poser() {
      comp.forEach(function (c, i) {
        var b = i ? boue * .5 : boue, s = i ? ecu * .4 : ecu;
        boite(c.b, c.x0, c.x1, -1899.5, -1900 + b); boite(c.e, c.x0, c.x1, -1900 + b, L - s); boite(c.s, c.x0, c.x1, L - s, L + 25);
      });
      boite(vC, 2301, 4399, -1150, -1150 + 60 * colm); boite(vMare, 2301, 4399, -1150 + 60 * colm, -1150 + 60 * colm + 320 * colm);
      vC.op = colm > .02 ? 1 : 0; vMare.op = colm > .02 ? 1 : 0;
    }
    return {
      option: function (id, v) { if (id === 'entretien') { ent_ = v; if (v === 'ok') { boue = 250; ecu = 70; colm = 0; } else { boue = 650; ecu = 240; } } },
      etape: function (e) { if (!e) return; if (e.entretien) this.option('entretien', e.entretien); if (e.colmate !== undefined) colm = e.colmate; },
      frame: function (dt, on, m) {
        if (m) mode = m;
        var u = on && mode === 'usage', plein = ent_ === 'plein';
        if (u && dt > 0) { boue = Math.min(plein ? 760 : 320, boue + dt * 3); ecu = Math.min(plein ? 260 : 90, ecu + dt * 1); if (plein) colm = Math.min(1, colm + dt * .06); }
        poser();
        ent.vit = 30; ent.op = u ? 1 : 0; ent.opPts = .7 * ent.op;
        tr.vit = 28; tr.op = u ? 1 : 0; tr.opPts = .6 * tr.op;
        perc.forEach(function (p) { p.vit = 10; p.op = u ? 1 - .8 * colm : 0; p.opPts = .6 * p.op; });
        sol.vit = 24; sol.op = u && plein ? 1 : 0; sol.opPts = sol.op;
      },
      etat: function () { return { entretien: ent_, boues: Math.round(boue), ecume: Math.round(ecu), colmate: Math.round(colm * 100) }; }
    };
  };

  // ===== APPAREIL : regard de nettoyage =====
  /* Bouchon enlevé : le bouchon se lève, le câble du furet avance jusqu'au bouchon de racines, le défait, et l'eau
     qui attendait en amont repart vers la rue. Bouchon remis : le câble recule. Vitesses SANS échelle. */
  SIMS.regard = function (E, mod, F) {
    var T = E.THREE, K = mod.K, U = versMM(F, mod), k = U.k, yD = mod.yD;
    var nI = mod.geoCable.index.count, pl = new T.Plane(new T.Vector3(-1, 0, 0), 0);
    var tub = new T.CatmullRomCurve3([[-900, yD(-900)], [2700, yD(2700)]].map(function (p) { return new T.Vector3(p[0], p[1], 0); }));
    var vA = U.vol(new T.TubeGeometry(tub, 40, 50, 14, false), BLEU, 1.1); vA.mat.clippingPlanes.push(pl); vA.mat.needsUpdate = true;
    var flux = F.courant(U.ch([[-900, yD(-900) - 25], [0, yD(0) - 25], [1000, yD(1000) - 25], [2700, yD(2700) - 25]], 22), { n: 60, rayon: 22 * k, c: BLEU });
    var mode = 'place', av = 0, bloque = 1, bo = 0;
    return {
      etape: function (e) { if (!e) return; if (e.bloque !== undefined) { bloque = e.bloque; av = 0; } },
      frame: function (dt, on, m) {
        if (m) mode = m;
        var ouvre = on && mode === 'enleve';
        bo += ((ouvre ? 1 : 0) - bo) * Math.min(1, dt * 3); mod.bouchonIn.position.set(-160 * bo, 120 * bo, 0); mod.bouchonIn.rotation.z = .6 * bo;
        if (on && dt > 0) { if (ouvre && bo > .9) av = Math.min(1, av + dt / 7); else if (!ouvre) av = Math.max(0, av - dt / 3); }
        if (av > .97) bloque = Math.max(0, bloque - dt * .8);
        mod.geoCable.setDrawRange(0, Math.floor(nI * av / 6) * 6); mod.cable.visible = av > .01;
        mod.blocageIn.scale.setScalar(Math.max(.01, bloque)); mod.blocageIn.visible = bloque > .02;
        pl.constant = bloque > .02 ? 1500 * k : 2700 * k;
        vA.op = bloque > .02 ? 1 : 0;
        flux.vit = 30; flux.op = bloque <= .02 ? 1 : 0; flux.opPts = .7 * flux.op;
      },
      etat: function () { return { bouchon: mode, avance: Math.round(av * 100), bloque: bloque > .02 }; }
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
