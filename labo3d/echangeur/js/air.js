/* =====================================================================
   Ventilation3D.air — échangeur d'air « en marche » :
   - l'air en voiles de particules douces qui avancent lentement (aucune
     flèche) ; deux courants qui se croisent dans le noyau sans se mêler :
     air frais (dehors → maison) et air vicié (maison → dehors). La couleur
     change en traversant le noyau (l'air frais se réchauffe, l'air vicié
     se refroidit). L'air reste visible à travers les conduits isolés.
   - roues des ventilateurs qui tournent, volet de dégivrage qui pivote ;
   - condensat : gouttes sous le noyau, eau dans le bac, eau qui avance
     dans le tuyau de drain (manchon coloré par shader) ;
   - « Filtres sales » : filtres plus foncés, débit d'air plus faible.
   Modes : 'hiver', 'ete', 'degivrage'.
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';

  /* Conditions d'exemple par mode (°C) — valeurs d'enseignement, à valider (voir SOURCES.md) */
  var MODES = {
    hiver:     { ext: -20, maison: 21, apres: 9 },
    ete:       { ext: 30,  maison: 24, apres: 26 },
    degivrage: { ext: -20, maison: 21, apres: null }
  };
  C3.MODES = MODES;
  var DEBIT_SALE = .5;   // filtres sales : débit d'illustration (à valider, dépend de l'encrassement)

  /* Couleurs de l'air par mode : ae = air frais du dehors, am = air frais vers la maison,
     vm = air vicié de la maison, ev = air vicié vers dehors (null = ce courant est arrêté) */
  var COUL = {
    hiver:     { ae: '#2f7dff', am: '#a8d24a', vm: '#f2622a', ev: '#8fa3b8' },
    ete:       { ae: '#f2622a', am: '#e3b93a', vm: '#4f9dff', ev: '#b9a79a' },
    degivrage: { ae: null,      am: '#f0a24a', vm: '#f2622a', ev: null }
  };

  var VS_TUBE = [
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){ vUv = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }'
  ].join('\n');
  var FS_TUBE = [
    'uniform vec3 uC; uniform float uL; uniform float uPh; uniform float uOp;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){',
    ' float d = vUv.x * uL - uPh;',
    ' vec3 c = uC * (0.86 + 0.2 * sin(d * 1.1));',            // nuances douces qui avancent avec l'eau
    ' float fr = clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0);',
    ' c *= 0.7 + 0.4 * fr; c += vec3(0.14) * pow(fr, 12.0);',
    ' gl_FragColor = vec4(c, uOp);',
    '}'
  ].join('\n');
  /* 8 déc. (Jeremy : « les petits points, c'est mêlant ») : l'air se voit maintenant comme un ruban de couleur plein,
     qui suit le conduit et change de teinte dans le noyau ; des bandes plus claires avancent pour montrer le sens (pas de flèches). */
  var FS_RUBAN = [
    'uniform vec3 uC0; uniform vec3 uC1; uniform float uA; uniform float uB; uniform float uL; uniform float uPh; uniform float uOp;',
    'varying vec2 vUv; varying vec3 vN; varying vec3 vV;',
    'void main(){',
    ' vec3 c = mix(uC0, uC1, smoothstep(uA, uB, vUv.x));',
    /* de l'air, pas un tuyau plein : un voile léger, plus dense au centre, qui s'efface sur les bords, avec des filets qui glissent */
    ' float t = vUv.x * uL;',
    ' float f1 = 0.5 + 0.5 * sin(t * 0.33 - uPh + 2.2 * sin(vUv.y * 6.2832 + t * 0.05));',
    ' float f2 = 0.5 + 0.5 * sin(t * 0.81 - uPh * 1.7 + vUv.y * 12.566);',
    ' float filets = 0.35 + 0.45 * f1 + 0.2 * f1 * f2;',
    ' float fr = clamp(abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0);',
    ' c = mix(c, vec3(1.0), 0.12 * f2);',
    ' float a = uOp * 0.46 * pow(fr, 1.6) * filets * smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.9, vUv.x);',
    ' gl_FragColor = vec4(c, a);',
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
    var on = false, mode = 'hiver', sale = false, temps = 0;
    var op = 0, debit = 0, cond = 0, sal = 0, deg = 0, givre = 0, vE = 0;
    var tmpC = new T.Color(), cGoutte = new T.Color('#9be8ff');

    /* ---------- Eau dans le drain (manchons) ---------- */
    var EAU = {};
    function manchon(k, r, couleur, vit, seg) {
      var cv = mod.circuit[k], L = cv.getLength();
      var u = { uC: { value: new T.Color(couleur) }, uL: { value: L }, uPh: { value: 0 }, uOp: { value: 0 } };
      var m = new T.Mesh(new T.TubeGeometry(cv, seg, r, 8, false),
        new T.ShaderMaterial({ uniforms: u, vertexShader: VS_TUBE, fragmentShader: FS_TUBE, transparent: true, depthWrite: false }));
      m.renderOrder = 6; m.visible = false; mod.tubulure.add(m);
      EAU[k] = { m: m, u: u, vit: vit, cible: 0 };
    }
    manchon('drainG', .6, '#46bfc8', 5, 30); manchon('drainD', .6, '#46bfc8', 5, 30); manchon('drain', .6, '#46bfc8', 7, 120);

    /* ---------- Courants d'air : particules le long de trajets [x, y, z, hx, hy, hz] ----------
       iA, iB : numéros des points d'entrée et de sortie du noyau (la couleur change entre les deux). */
    var pxU = { value: 600 };
    function courant(nom, pts, n, taille, iA, iB, fondu) {
      var P = pts.map(function (p) { return { c: new T.Vector3(p[0], p[1], p[2]), h: new T.Vector3(p[3], p[4], p[5]) }; }), cum = [0];
      for (var i = 1; i < P.length; i++) cum.push(cum[i - 1] + P[i].c.distanceTo(P[i - 1].c));
      var g = new T.BufferGeometry(), pos = new Float32Array(n * 3), a = new Float32Array(n), s = new Float32Array(n), c = new Float32Array(n * 3);
      g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('aA', new T.BufferAttribute(a, 1));
      g.setAttribute('aS', new T.BufferAttribute(s, 1)); g.setAttribute('aC', new T.BufferAttribute(c, 3));
      var u = { uOp: { value: 0 }, uPx: pxU };
      /* depthTest coupé : on suit l'air à travers les conduits isolés et dans le noyau */
      var pt = new T.Points(g, new T.ShaderMaterial({ uniforms: u, vertexShader: VS_PTS, fragmentShader: FS_PTS, transparent: true, depthWrite: false, depthTest: !!fondu && fondu < 5 }));
      pt.frustumCulled = false; pt.renderOrder = 8; pt.visible = false; E.root.add(pt);   // repère du modèle (mis à l'échelle)
      var L = cum[cum.length - 1], parts = [], ruban = null, ur = null;
      if (nom !== 'gouttes') {
        ur = { uC0: { value: new T.Color() }, uC1: { value: new T.Color() }, uA: { value: 0 }, uB: { value: 1 }, uL: { value: L }, uPh: { value: 0 }, uOp: { value: 0 } };
        ruban = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(P.map(function (p) { return p.c; }), false, 'catmullrom', .15), Math.max(40, Math.round(L / 3)), 4.3, 12, false),
          new T.ShaderMaterial({ uniforms: ur, vertexShader: VS_TUBE, fragmentShader: FS_RUBAN, transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide }));
        ruban.frustumCulled = false; ruban.renderOrder = 7; ruban.visible = false; E.root.add(ruban);
      }
      for (var j = 0; j < n; j++) parts.push({ s: Math.random() * L, o: [0, 0, 0], k: nom === 'gouttes' ? 1 : .55, actif: true, t: taille * (.75 + .5 * Math.random()), dv: .85 + .3 * Math.random() });
      return { nom: nom, P: P, cum: cum, L: L, g: g, pos: pos, a: a, s: s, c: c, u: u, pt: pt, parts: parts, f: 0, ruban: ruban, ur: ur,
        dA: iA === undefined ? 0 : cum[iA], dB: iB === undefined ? 1 : cum[iB], fondu: fondu || 12, c0: new T.Color(), c1: new T.Color() };
    }
    function point(cr, d, o, out) {
      var i = 1; while (i < cr.cum.length - 1 && d > cr.cum[i]) i++;
      var A = cr.P[i - 1], B = cr.P[i], u = Math.max(0, Math.min(1, (d - cr.cum[i - 1]) / Math.max(1e-6, cr.cum[i] - cr.cum[i - 1])));
      out[0] = A.c.x + (B.c.x - A.c.x) * u + o[0] * (A.h.x + (B.h.x - A.h.x) * u);
      out[1] = A.c.y + (B.c.y - A.c.y) * u + o[1] * (A.h.y + (B.h.y - A.h.y) * u);
      out[2] = A.c.z + (B.c.z - A.c.z) * u + o[2] * (A.h.z + (B.h.z - A.h.z) * u);
      return out;
    }
    function tirer(q) { var k = q.k || 1; q.o[0] = (Math.random() * 2 - 1) * k; q.o[1] = (Math.random() * 2 - 1) * k; q.o[2] = (Math.random() * 2 - 1) * k; }

    var Pt = rp.PORT, F = rp.FLEX, MUR = rp.MUR, HB = rp.HB, ZB = rp.ZB, NX = rp.NX, NY = rp.NY, H2 = rp.HD / 2, VX = rp.VX, VY = rp.VY, XCH = rp.XCH, XSB = rp.XSB;
    /* tronçons communs */
    var DEHORS_ENTRE = [[MUR - 26, HB, ZB, 3, 5, 6], [MUR - 10, HB, ZB, 1, 5, 5], [MUR, HB, ZB, 1, 5, 5],
      [F.ae[5][0], F.ae[5][1], F.ae[5][2], 3, 5, 3], [F.ae[4][0], F.ae[4][1], F.ae[4][2], 4, 5, 4], [F.ae[3][0], F.ae[3][1], F.ae[3][2], 4, 5, 4],
      [F.ae[2][0], F.ae[2][1], F.ae[2][2], 4, 4, 4], [Pt.bAE, 138, 0, 5, 1, 5], [Pt.bAE, 108, 0, 5, 1, 5], [NX - 11, 96, 0, 6, 2, 10]];
    var NOYAU_FRAIS = [[NX - H2, NY + H2, 0, 7, 0, 10], [NX + H2, NY - H2, 0, 7, 0, 10]];        // du haut à gauche vers le bas à droite
    var NOYAU_VICIE = [[NX + H2, NY + H2, 0, 7, 0, 10], [NX - H2, NY - H2, 0, 7, 0, 10]];        // du haut à droite vers le bas à gauche
    var VERS_MAISON = [[15, 55, 0, 4, 3, 8], [VX, VY, 0, 2, 2, 3], [VX + 6.3, VY + 4, 0, 1, 1, 3], [VX + 6, VY + 14, 0, 1.5, 1, 4], [30, 84, 0, 4, 1, 6],
      [Pt.bAM, 100, 0, 5, 1, 5], [Pt.bAM, 134, 0, 5, 1, 5], [Pt.bAM + 6, 140, 0, 1, 5, 5], [XCH - 6, 140, 0, 1, 5, 5], [XCH, 146, 0, 5, 1, 5], [XCH, 192, 0, 5, 1, 5], [XCH, 216, 0, 14, 1, 12]];
    var DE_LA_MAISON = [[XSB + 9, 220, 24, 9, 8, 2], [XSB + 9, 220, 7, 6, 5, 1], [XSB + 4, 208, 1, 3, 2, 2], [XSB, 194, 0, 5, 1, 5], [XSB, 164, 0, 5, 1, 5],
      [XSB - 6, 158, 0, 1, 5, 5], [Pt.bVM + 6, 158, 0, 1, 5, 5], [Pt.bVM, 152, 0, 5, 1, 5], [Pt.bVM, 108, 0, 5, 1, 5]];
    var VERS_DEHORS = [[-15, 55, 0, 4, 3, 8], [-VX, VY, 0, 2, 2, 3], [-VX - 6.3, VY + 4, 0, 1, 1, 3], [-VX - 6, VY + 14, 0, 1.5, 1, 4], [-30, 84, 0, 4, 1, 6],
      [Pt.bEV, 100, 0, 5, 1, 5], [Pt.bEV, 123, 0, 5, 1, 5],
      [F.ev[2][0], F.ev[2][1], F.ev[2][2], 4, 4, 4], [F.ev[3][0], F.ev[3][1], F.ev[3][2], 4, 5, 4], [F.ev[4][0], F.ev[4][1], F.ev[4][2], 4, 5, 4], [F.ev[5][0], F.ev[5][1], F.ev[5][2], 3, 5, 3],
      [MUR, HB, -ZB, 1, 5, 5], [MUR - 10, HB, -ZB, 1, 5, 5], [MUR - 20, HB - 5, -ZB, 2, 6, 7], [MUR - 28, HB - 20, -ZB, 6, 6, 9]];
    var RECIRC = [[NX + 8, 99, 0, 4, 4, 7], [NX, 98.5, 0, 1, 4.5, 7], [NX - 8, 96, 0, 4, 3, 8]];   // par le passage ouvert par le volet
    var cFrais = courant('frais', DEHORS_ENTRE.concat(NOYAU_FRAIS, VERS_MAISON), 110, 5, DEHORS_ENTRE.length, DEHORS_ENTRE.length + 1);
    var cVicie = courant('vicie', DE_LA_MAISON.concat([[NX + 11, 96, 0, 6, 2, 10]], NOYAU_VICIE, VERS_DEHORS), 110, 5, DE_LA_MAISON.length + 1, DE_LA_MAISON.length + 2);
    var cRecirc = courant('recirc', DE_LA_MAISON.concat(RECIRC, NOYAU_FRAIS, VERS_MAISON), 90, 5, DE_LA_MAISON.length + 3, DE_LA_MAISON.length + 4);
    var COURANTS = [cFrais, cVicie, cRecirc];
    /* gouttes de condensat : sous la face du noyau où sort l'air vicié, jusqu'au bac */
    var gouttes = courant('gouttes', [[NX - H2 - 1, NY - H2 + 2, 0, 7, 5, 11], [NX - H2 - 1, rp.YB + 3.2, 0, 7, 0, 11]], 70, 1.9, undefined, undefined, 1.6);

    function animer(cr, dt, vit, taux, opMax) {
      cr.u.uOp.value = opMax * op * cr.f * (cr.nom === 'gouttes' ? 1 : Math.min(1, debit * 2.5));   // ventilateur arrêté : l'air s'efface
      cr.pt.visible = cr.u.uOp.value > .005;
      if (cr.ruban) {
        cr.ruban.visible = cr.pt.visible; cr.ur.uOp.value = Math.min(1, cr.u.uOp.value); cr.u.uOp.value *= .5;   // points : simple poussière légère dans le voile cr.ur.uPh.value += vit * dt * .42;
        cr.ur.uC0.value.copy(cr.c0); cr.ur.uC1.value.copy(cr.c1); cr.ur.uA.value = cr.dA / cr.L; cr.ur.uB.value = cr.dB / cr.L;
      }
      if (!cr.pt.visible) return;
      for (var i = 0; i < cr.parts.length; i++) {
        var q = cr.parts[i];
        q.s += vit * q.dv * dt;
        if (q.s > cr.L) { q.s -= cr.L; tirer(q); q.actif = Math.random() < taux; }
        point(cr, q.s, q.o, tmpP);
        cr.pos[i * 3] = tmpP[0]; cr.pos[i * 3 + 1] = tmpP[1]; cr.pos[i * 3 + 2] = tmpP[2];
        var f = Math.min(1, q.s / cr.fondu) * Math.min(1, (cr.L - q.s) / (cr.fondu * 1.3));
        cr.a[i] = q.actif ? f : 0; cr.s[i] = q.t;
        if (cr.nom === 'gouttes') tmpC.copy(cGoutte);
        else { var u = Math.max(0, Math.min(1, (q.s - cr.dA) / (cr.dB - cr.dA))); tmpC.copy(cr.c0).lerp(cr.c1, u); }
        cr.c[i * 3] = tmpC.r; cr.c[i * 3 + 1] = tmpC.g; cr.c[i * 3 + 2] = tmpC.b;
      }
      var at = cr.g.attributes; at.position.needsUpdate = at.aA.needsUpdate = at.aS.needsUpdate = at.aC.needsUpdate = true;
    }
    var tmpP = [0, 0, 0];
    function init(cr) { cr.parts.forEach(function (q) { tirer(q); q.actif = true; }); }
    function teinte(cr, a, b, k) {   // glisse doucement vers les couleurs du mode
      if (a) cr.c0.lerp(tmpC.set(a), k); if (b) cr.c1.lerp(tmpC.set(b), k);
    }

    /* ---------- Matériaux qui changent ---------- */
    var mF = E.mat('prefiltre'), cF = [mF.color.clone(), new T.Color('#5d5140').convertSRGBToLinear()];
    var mGivre = E.mat('givre');

    var M = {};
    M.actif = function () { return on; };
    M.mode = function () { return mode; };
    M.sale = function () { return sale; };
    M.set = function (v) { on = v; temps = 0; if (v && mode === 'degivrage') givre = 1; };
    M.setMode = function (m) { if (!MODES[m]) return; if (m === 'degivrage' && mode !== m) givre = 1; mode = m; };   // on entre en dégivrage : le noyau est givré
    M.setSale = function (v) { sale = !!v; };
    M.couleurs = function () { return COUL[mode]; };
    /* Valeurs affichées : débit relatif, températures d'exemple */
    M.etat = function () {
      var Mo = MODES[mode];
      return { debit: debit, ext: Mo.ext, maison: Mo.maison, apres: Mo.apres, cond: cond, givre: givre, volet: deg };
    };
    /* Placer d'un coup l'état stable (captures, changement d'étape instantané) */
    M.stabiliser = function () {
      for (var k = 0; k < 120; k++) M.frame(.1, true);
    };

    M.frame = function (dt, sansDessin) {
      temps += dt;
      pxU.value = (rp.S || 1) * E.renderer.domElement.height / (2 * Math.tan(E.cam.fov * PI / 360));
      var D = mode === 'degivrage', Cm = COUL[mode], k = Math.min(1, dt * 1.6);
      op += ((on ? 1 : 0) - op) * Math.min(1, dt * 2);
      var debitC = on ? (sale ? DEBIT_SALE : 1) : 0;
      debit += (debitC - debit) * Math.min(1, dt * (debitC < debit ? .7 : 1));
      deg += ((D ? 1 : 0) - deg) * Math.min(1, dt * 1.4);
      vE += ((D ? 0 : 1) - vE) * Math.min(1, dt * 1.2);                       // en dégivrage, rien ne sort dehors (selon le modèle)
      if (!D) givre += (0 - givre) * Math.min(1, dt * 2);
      else if (on && !sansDessin) givre = Math.max(0, givre - dt / 16);       // le givre fond en une quinzaine de secondes
      var condC = on && (mode === 'hiver' || (D && givre > .03)) ? 1 : 0;
      cond += (condC - cond) * Math.min(1, dt * .6);
      sal += ((sale ? 1 : 0) - sal) * Math.min(1, dt * 1.5);

      /* volet de dégivrage : pend (passage fermé) ou se relève sous la bouche d'air frais (passage ouvert) */
      mod.volet.rotation.z = -PI / 2 * deg;
      /* ventilateurs */
      mod.roueA.rotation.z -= debit * 7 * dt; mod.roueE.rotation.z -= debit * vE * 7 * dt;
      /* filtres plus foncés quand ils sont sales */
      mF.color.copy(cF[0]).lerp(cF[1], sal);
      /* givre, eau du bac */
      mGivre.opacity = .92 * givre * (D ? 1 : 0); mod.givre.visible = mGivre.opacity > .01;
      mod.eauBac.material.opacity = .75 * cond;

      /* eau dans le drain */
      Object.keys(EAU).forEach(function (kk) {
        var e = EAU[kk]; e.cible = cond * op;
        e.u.uOp.value += (e.cible * .9 - e.u.uOp.value) * Math.min(1, dt * 2);
        e.u.uPh.value += e.vit * dt * Math.max(.15, e.cible); e.m.visible = e.u.uOp.value > .01 && mod.tubulure.visible;
      });
      if (sansDessin) { COURANTS.concat([gouttes]).forEach(function (cr) { cr.parts.forEach(function (q) { q.s = (q.s + 30 * dt) % cr.L; }); }); }

      /* air : deux courants en temps normal ; en dégivrage, l'air de la maison tourne en rond dans le noyau */
      var cibles = [D ? 0 : 1, D ? 0 : 1, D ? 1 : 0], kf = Math.min(1, dt * 1.3);
      COURANTS.forEach(function (cr, i) { cr.f += (cibles[i] - cr.f) * kf; });
      teinte(cFrais, Cm.ae, Cm.am, k); teinte(cVicie, Cm.vm, Cm.ev, k); teinte(cRecirc, COUL.degivrage.vm, COUL.degivrage.am, 1);
      var v = 38 * debit, taux = sale ? .6 : 1, opA = .62 * (1 - .25 * sal);
      COURANTS.forEach(function (cr) { animer(cr, dt, v, taux, opA); });
      gouttes.f = 1;
      animer(gouttes, dt, 7, cond > .3 ? 1 : 0, .95 * cond);
    };
    COURANTS.forEach(init); init(gouttes);
    teinte(cFrais, COUL.hiver.ae, COUL.hiver.am, 1); teinte(cVicie, COUL.hiver.vm, COUL.hiver.ev, 1);
    return M;
  }

  C3.air = Object.freeze({ creer: creer });
})(Ventilation3D);
