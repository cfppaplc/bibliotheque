/* =====================================================================
   Ventilation3D.air — centrale « en marche » :
   - l'air en voiles de particules douces qui avancent lentement (aucune
     flèche) ; la couleur dit la température : bleuté = froid, neutre,
     orangé = chaud ;
   - volets qui pivotent, roue du ventilateur et poulies qui tournent ;
   - eau visible en continu dans les tuyaux (manchon coloré par shader) :
     eau chaude, eau refroidie, condensat dans le drain et le siphon ;
   - gouttes sur les ailettes du serpentin froid, eau dans le bac ;
   - « Filtres encrassés » : filtres plus foncés, aiguille du manomètre
     qui monte, débit d'air plus faible.
   Modes : 'hiver', 'ete', 'eco' (économiseur) ; option gel (antigel déclenché).
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';

  /* Conditions d'exemple par mode (°C) — voir SOURCES.md */
  var MODES = {
    hiver: { oa: .25, ext: -20, ret: 21, chauf: 28, froid: false },
    ete:   { oa: .25, ext: 30,  ret: 24, chauf: null, froid: 13 },
    eco:   { oa: 1,   ext: 14,  ret: 22, chauf: null, froid: false }
  };
  C3.MODES = MODES;
  var PDF = { propres: .35, sales: 1.0 };   // po d'eau, manomètre (voir SOURCES.md)
  C3.PDF = PDF;

  /* Température → couleur (bleuté froid, neutre, orangé chaud) */
  var GAMME = [[-20, '#1f5fff'], [0, '#3d86ff'], [13, '#5fb0ff'], [20, '#9aa6b6'], [25, '#f0a15a'], [32, '#ff6a14']];
  function couleurT(T, t, out) {
    var i = 0; while (i < GAMME.length - 2 && t > GAMME[i + 1][0]) i++;
    var a = GAMME[i], b = GAMME[i + 1], u = Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0])));
    return out.set(a[1]).lerp(new T.Color(b[1]), u);
  }
  C3.couleurT = function (t) { return couleurT(THREE, t, new THREE.Color()).getStyle(); };

  var VS_TUBE = [
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  var FS_TUBE = [
    'uniform vec3 uC; uniform float uL; uniform float uPh; uniform float uOp;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){',
    ' float d = vUv.x * uL - uPh;',
    ' vec3 c = uC * (0.86 + 0.2 * sin(d * 1.7));',            // nuances douces qui avancent avec l'eau
    ' float fr = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);',
    ' c *= 0.7 + 0.4 * fr; c += vec3(0.14) * pow(fr, 12.0);',
    ' gl_FragColor = vec4(c, uOp);',
    '}'
  ].join('\n');
  var VS_PTS = [
    'attribute float aA; attribute float aS; attribute vec3 aC; uniform float uPx; varying float vA; varying vec3 vC;',
    'void main(){ vA = aA; vC = aC; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aS * uPx / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  var FS_PTS = [
    'uniform float uOp; varying float vA; varying vec3 vC;',
    'void main(){ float r = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, r); a *= a; gl_FragColor = vec4(vC, a * vA * uOp); }'
  ].join('\n');

  function creer(E, mod) {
    var T = E.THREE, PI = Math.PI, rp = mod.repere;
    var on = false, mode = 'hiver', gel = false, sale = false, temps = 0;
    var op = 0, debit = 0, oaEff = MODES.hiver.oa, cond = 0, chaufOn = 0, froidOn = 0, sal = 0, aig = 0;
    var tmpC = new T.Color(), cGoutte = new T.Color('#9be8ff');

    /* ---------- Eau dans les tuyaux (manchons) ---------- */
    var EAU = {};
    function manchon(k, r, couleur, vit) {
      var cv = mod.circuit[k], L = cv.getLength();
      var u = { uC: { value: new T.Color(couleur) }, uL: { value: L }, uPh: { value: 0 }, uOp: { value: 0 } };
      var m = new T.Mesh(new T.TubeGeometry(cv, Math.min(900, Math.ceil(L * 5) + 12), r, 12, false),
        new T.ShaderMaterial({ uniforms: u, vertexShader: VS_TUBE, fragmentShader: FS_TUBE, transparent: true, depthWrite: false }));
      m.renderOrder = 6; m.visible = false; mod.tubulure.add(m);
      EAU[k] = { m: m, u: u, vit: vit, cible: 0 };
    }
    manchon('chAlim', .46, '#e0452c', 2.2); manchon('chRet', .46, '#f0893c', 2.2); manchon('chByp', .46, '#e0452c', 1.2); manchon('chSort', .46, '#ea6a34', 2.2);
    manchon('frAlim', .8, '#2f6fd8', 2.2); manchon('frRet', .8, '#6fa6e6', 2.2);
    manchon('drain', .3, '#46bfc8', 1.1);

    /* ---------- Courants d'air : particules le long de trajets [x, y, z, hx, hy, hz] ---------- */
    var pxU = { value: 600 };
    function courant(nom, pts, n, taille) {
      var P = pts.map(function (p) { return { c: new T.Vector3(p[0], p[1], p[2]), h: new T.Vector3(p[3], p[4], p[5]) }; }), cum = [0];
      for (var i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].c.distanceTo(P[i - 1].c));
      var g = new T.BufferGeometry(), pos = new Float32Array(n * 3), a = new Float32Array(n), s = new Float32Array(n), c = new Float32Array(n * 3);
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aA', new T.BufferAttribute(a, 1));
      g.setAttribute('aS', new T.BufferAttribute(s, 1)); g.setAttribute('aC', new T.BufferAttribute(c, 3));
      var u = { uOp: { value: 0 }, uPx: pxU };
      var pt = new T.Points(g, new T.ShaderMaterial({ uniforms: u, vertexShader: VS_PTS, fragmentShader: FS_PTS, transparent: true, depthWrite: false }));
      pt.frustumCulled = false; pt.renderOrder = 8; pt.visible = false; E.root.add(pt);   // repère du modèle (mis à l'échelle)
      var L = cum[cum.length - 1], parts = [];
      for (var j = 0; j < n; j++) parts.push({ s: Math.random() * L, o: [0, 0, 0], actif: false, t: taille * (.75 + .5 * Math.random()), dv: .85 + .3 * Math.random() });
      return { nom: nom, P: P, cum: cum, L: L, g: g, pos: pos, a: a, s: s, c: c, u: u, pt: pt, parts: parts, taux: 0, temp: null };
    }
    function point(cr, d, o, out) {
      var i = 1; while (i < cr.cum.length - 1 && d > cr.cum[i]) i++;
      var A = cr.P[i - 1], B = cr.P[i], u = Math.max(0, Math.min(1, (d - cr.cum[i - 1]) / Math.max(1e-6, cr.cum[i] - cr.cum[i - 1])));
      out[0] = A.c.x + (B.c.x - A.c.x) * u + o[0] * (A.h.x + (B.h.x - A.h.x) * u);
      out[1] = A.c.y + (B.c.y - A.c.y) * u + o[1] * (A.h.y + (B.h.y - A.h.y) * u);
      out[2] = A.c.z + (B.c.z - A.c.z) * u + o[2] * (A.h.z + (B.h.z - A.h.z) * u);
      return out;
    }
    function tirer(q) { q.o[0] = Math.random() * 2 - 1; q.o[1] = Math.random() * 2 - 1; q.o[2] = Math.random() * 2 - 1; }
    var AE = rp.AE, GR = rp.GR, XA = rp.XA, XB = rp.XB, XG = rp.XG, MUR = rp.MUR, FX = rp.FX, FY = rp.FY, yG = (GR.y0 + GR.y1) / 2, xR = (rp.RET.x0 + rp.RET.x1) / 2;
    var COURANTS = [
      courant('ae', [[MUR - 1, 19, 0, 0, 8.5, 8.5], [XA, 19, 0, 0, 8.5, 8.5], [XA + 5, 19.5, 0, 0, 11, 9.5]], 130, 2.6),
      courant('ret', [[XG + 1, yG, 0, 0, 3.2, 7], [xR + 2, yG, 0, 0, 3.2, 7], [xR, GR.y0 - 1, 0, 2.4, 0, 7], [xR, 28, 0, 3, 0, 8]], 130, 2.6),
      courant('evac', [[XG + 1, yG, 0, 0, 3.2, 7], [xR, yG, 0, 0, 3.2, 7], [MUR - 1, yG, 0, 0, 3.2, 7]], 110, 2.6)
    ];
    [-1, 1].forEach(function (s) {
      COURANTS.push(courant(s < 0 ? 'mainG' : 'mainD', [
        [XA + 3, 19.5, s * 5.3, 0, 12.5, 5], [3.2, 19.5, s * 5.3, 0, 12.5, 5], [7, 17.5, s * 8.6, 0, 6, 1.6],
        [FX, FY, s * 6.6, 1.6, 1.6, .2], [FX, FY, s * 2, 1, 1, .4], [FX + 2, FY + 7.6, s * 1.2, 0, 1.2, 2.2],
        [20.6, FY + 7.6, s * 2.5, 0, 1.3, 2.3], [24.5, 21.5, s * 3.8, 0, 5.5, 3.6], [XB, 22, s * 4, 0, 6, 3.8], [XG + 1, 22, s * 4, 0, 6, 3.8]
      ], 250, 2.6));
    });
    var gouttes = courant('gouttes', [[2.75, rp.Y1 - 2, 0, 0, 0, 10], [2.75, rp.Y0 + 1.2, 0, 0, 0, 10]], 160, .7);

    function Tmain(x) {
      var M = MODES[mode], Tm = M.oa === 1 ? M.ext : oaEff * M.ext + (1 - oaEff) * M.ret;
      var Th = Tm + chaufOn * ((gel ? 30 : (M.chauf || Tm)) - Tm) * (M.chauf || gel ? 1 : 0);
      var Tc = Th + froidOn * ((M.froid || Th) - Th) * (M.froid ? 1 : 0);
      var c0 = rp.serpChauf, c1 = rp.serpRefr;
      if (x < c0[0]) return Tm;
      if (x < c0[1]) return Tm + (Th - Tm) * (x - c0[0]) / (c0[1] - c0[0]);
      if (x < c1[0]) return Th;
      if (x < c1[1]) return Th + (Tc - Th) * (x - c1[0]) / (c1[1] - c1[0]);
      return Tc + (debit > .05 ? .8 : 0);   // la chaleur du moteur ajoute environ 1 °C [à valider]
    }
    var tmpP = [0, 0, 0];
    function animer(cr, dt, vit, taux, tempFn, opMax) {
      cr.u.uOp.value = opMax * op * (cr.nom === 'gouttes' ? 1 : Math.min(1, debit * 2.5));   // ventilateur arrêté : l'air s'efface
      cr.pt.visible = op > .01;
      if (!cr.pt.visible) return;
      for (var i = 0; i < cr.parts.length; i++) {
        var q = cr.parts[i];
        q.s += vit * q.dv * dt;
        if (q.s > cr.L) { q.s -= cr.L; tirer(q); q.actif = Math.random() < taux; }
        if (!q.actif && vit === 0 && taux > 0 && Math.random() < taux * dt * .05) q.actif = true;
        point(cr, q.s, q.o, tmpP);
        cr.pos[i * 3] = tmpP[0]; cr.pos[i * 3 + 1] = tmpP[1]; cr.pos[i * 3 + 2] = tmpP[2];
        var f = Math.min(1, q.s / 3) * Math.min(1, (cr.L - q.s) / 4);
        cr.a[i] = q.actif ? f : 0; cr.s[i] = q.t;
        if (cr.nom === 'gouttes') tmpC.copy(cGoutte); else couleurT(T, tempFn(tmpP[0]), tmpC); cr.c[i * 3] = tmpC.r; cr.c[i * 3 + 1] = tmpC.g; cr.c[i * 3 + 2] = tmpC.b;
      }
      var at = cr.g.attributes; at.position.needsUpdate = at.aA.needsUpdate = at.aS.needsUpdate = at.aC.needsUpdate = true;
    }
    function init(cr, taux) { cr.parts.forEach(function (q) { tirer(q); q.actif = Math.random() < taux; }); }

    /* ---------- Matériaux qui changent ---------- */
    var mPF = E.mat('prefiltre'), mPO = E.mat('poche');
    var cPF = [mPF.color.clone(), new T.Color('#5d5140').convertSRGBToLinear()], cPO = [mPO.color.clone(), new T.Color('#6e6040').convertSRGBToLinear()];

    var M = {};
    M.actif = function () { return on; };
    M.mode = function () { return mode; };
    M.gel = function () { return gel; };
    M.sale = function () { return sale; };
    M.set = function (v) { on = v; temps = 0; };
    M.setMode = function (m) { if (MODES[m]) mode = m; };
    M.setGel = function (v) { gel = !!v; };
    M.setSale = function (v) { sale = !!v; };
    /* Valeurs affichées : débit relatif, lecture du manomètre, températures */
    M.etat = function () {
      var Mo = MODES[mode];
      return { debit: debit, manometre: aig, oa: oaEff, ext: Mo.ext, ret: Mo.ret, melange: Tmain(XA + 5), soufflage: Tmain(XB), cond: cond };
    };
    /* Placer d'un coup l'état stable (captures, changement d'étape instantané) */
    M.stabiliser = function () {
      for (var k = 0; k < 120; k++) M.frame(.1, true);
    };

    M.frame = function (dt, sansDessin) {
      temps += dt;
      pxU.value = (rp.S || 1) * E.renderer.domElement.height / (2 * Math.tan(E.cam.fov * PI / 360));
      var Mo = MODES[mode], k = Math.min(1, dt * 1.2);
      op += ((on ? 1 : 0) - op) * Math.min(1, dt * 2);
      var debitC = on && !gel ? (sale ? .55 : 1) : 0;
      debit += (debitC - debit) * Math.min(1, dt * (debitC < debit ? .7 : 1));
      var oaC = gel ? 0 : Mo.oa; oaEff += (oaC - oaEff) * Math.min(1, dt * .9);
      chaufOn += (((on && Mo.chauf) || gel ? 1 : 0) - chaufOn) * k;
      froidOn += ((on && Mo.froid && !gel ? 1 : 0) - froidOn) * k;
      cond += ((on && mode === 'ete' && !gel ? 1 : 0) - cond) * Math.min(1, dt * .5);
      sal += ((sale ? 1 : 0) - sal) * Math.min(1, dt * 1.5);
      var aigC = (sale ? PDF.sales : PDF.propres) * Math.min(1, debit / .55);   // filtres sales : plus de perte de pression, même si le débit baisse
      aig += (aigC - aig) * Math.min(1, dt * 2);

      /* volets : 0 = fermé, 1 = ouvert (pivot de 80°) */
      var ouv = function (lames, f) { lames.forEach(function (l) { l.rotation.z = f * PI * .44; }); };
      ouv(mod.lamesAE, oaEff); ouv(mod.lamesRet, 1 - oaEff * (Mo.oa === 1 ? 1 : .6)); ouv(mod.lamesEvac, gel ? 0 : oaEff);
      /* ventilateur et poulies */
      var w = debit * 3.2;
      mod.roue.rotation.z -= w * dt; mod.poulieV.rotation.z -= w * dt; mod.poulieM.rotation.z -= w * dt * rp.rapport;
      /* manomètre : 0 à 2 po d'eau sur 270° */
      mod.aiguille.rotation.z = -(-225 + 270 * Math.min(2, aig) / 2) * PI / 180;
      /* filtres plus foncés quand ils sont encrassés */
      mPF.color.copy(cPF[0]).lerp(cPF[1], sal); mPO.color.copy(cPO[0]).lerp(cPO[1], sal);
      /* eau du bac */
      mod.eauBac.material.opacity = .75 * cond;

      /* eau dans les tuyaux */
      var ch = chaufOn * op, fr = froidOn * op;
      EAU.chAlim.cible = ch; EAU.chRet.cible = ch; EAU.chSort.cible = ch; EAU.chByp.cible = ch * (gel ? .25 : .7);
      EAU.frAlim.cible = fr; EAU.frRet.cible = fr; EAU.drain.cible = cond * op;
      Object.keys(EAU).forEach(function (kk) {
        var e = EAU[kk]; e.u.uOp.value += (e.cible * .9 - e.u.uOp.value) * Math.min(1, dt * 2);
        e.u.uPh.value += e.vit * dt * Math.max(.15, e.cible); e.m.visible = e.u.uOp.value > .01 && mod.tubulure.visible;
      });
      if (sansDessin) { COURANTS.concat([gouttes]).forEach(function (cr) { cr.parts.forEach(function (q) { q.s = (q.s + 3 * dt) % cr.L; }); }); }

      /* air */
      var v = 4.2 * debit, Tret = function () { return Mo.ret; }, Text = function () { return gel ? -20 : Mo.ext; };
      COURANTS.forEach(function (cr) {
        var taux = cr.nom === 'ae' ? Math.min(1, oaEff * 1.15) : cr.nom === 'ret' ? (1 - oaEff) : cr.nom === 'evac' ? oaEff * .85 : 1;
        animer(cr, dt, v, taux, cr.nom === 'ae' ? Text : (cr.nom === 'ret' || cr.nom === 'evac') ? Tret : Tmain, cr.nom.charAt(0) === 'm' ? .55 : .5);
      });
      /* gouttes sur les ailettes (été) */
      animer(gouttes, dt, .9, cond > .3 ? 1 : 0, function () { return 4; }, .95 * cond);
    };
    init(COURANTS[0], MODES.hiver.oa); init(COURANTS[1], 1 - MODES.hiver.oa); init(COURANTS[2], MODES.hiver.oa * .85);
    COURANTS.slice(3).forEach(function (cr) { init(cr, 1); }); init(gouttes, 1);
    return M;
  }

  C3.air = Object.freeze({ creer: creer });
})(Ventilation3D);
