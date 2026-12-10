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
