/* =====================================================================
   Plomb3D.physics — modèles physiques (indépendants du rendu 3D).
   Unités internes : mm, s, L/s. Pressions en mm de colonne d'eau (mm CE).
   Convention du modèle de siphon : « succion » > 0 = dépression côté bras.
   model.pressure() renvoie la pression affichée : négative = dépression.
   [V] vérifié (spec) · [E] estimation d'ingénierie (jamais présentée comme exigence).
   Plomb3D.code : valeurs du code VÉRIFIÉES dans spec-physique-code.md.
   ===================================================================== */
var Plomb3D = (typeof Plomb3D !== 'undefined') ? Plomb3D : {};
(function (P) {
  'use strict';

  /* ================== Valeurs du code (CNP 2020 / chapitre III Québec) ==================
     Seulement ce qui est marqué [V] dans la spec. Les numéros d'articles ont été vérifiés
     dans le texte anglais du CNP 2020 (numérotation identique en français). */
  var CODE = Object.freeze({
    GARDE_MIN_MM: 38,                 // 2.2.3.1 1)a)
    GARDE_ACIDE_MM: 50,               // 2.2.3.1 2)
    PENTE_MIN_DN3: 1 / 50,            // 2.4.8.1 1) : DN 3 ou moins
    // Tableau 2.5.6.3 : longueur max. du bras de siphon (m) et pente min.
    BRAS_MAX: Object.freeze({
      '1-1/4': { longueurM: 1.5, pente: 1 / 50 }, '1-1/2': { longueurM: 1.8, pente: 1 / 50 },
      '2': { longueurM: 2.4, pente: 1 / 50 }, '3': { longueurM: 3.6, pente: 1 / 50 },
      '4': { longueurM: 9.8, pente: 1 / 100 }
    }),
    BRAS_MIN_X_DIAMETRE: 2,           // 2.5.6.3 1)a)
    BRAS_ANGLE_MAX_DEG: 135,          // 2.5.6.3 1)c)
    BRAS_ANGLE_MAX_WC_DEG: 225,       // 2.5.6.3 2)
    SORTIE_TOIT_MIN_MM: 150,          // 2.5.6.5 5)a)
    BRANCHEMENT_PIED_MIN_M: 1.5,      // 2.4.2.1 2)
    REGARD_AMONT_PIED_MAX_M: 3,       // 2.4.7.1 7)
    CRITERE_CONCEPTION_MM: 25         // NBS BMS 126 (critère, pas une exigence du code)
  });
  P.code = CODE;

  /* ================== Tuyau ABS DWV annexe 40 (spec §4.1) [V] ================== */
  var ABS = Object.freeze({
    '1-1/4': { de: 1.660, paroi: 0.140, di: 1.385, sock: 0.68 },
    '1-1/2': { de: 1.900, paroi: 0.145, di: 1.615, sock: 0.69 },
    '2': { de: 2.375, paroi: 0.154, di: 2.072, sock: 0.75 },
    '3': { de: 3.500, paroi: 0.216, di: 3.075, sock: 1.50 },
    '4': { de: 4.500, paroi: 0.237, di: 4.033, sock: 1.75 }
  });
  P.ABS = ABS;
  var diMm = function (dn) { return ABS[dn] ? ABS[dn].di * 25.4 : NaN; };

  /* ================== Modèle du siphon (généralisé) ================== */
  var K = Object.freeze({
    DT_S: 1 / 240, MAX_FRAME_S: .1, G_MM_S2: 9810,
    TRAP_DEPTH_MM: 50, TRAP_DI_MM: 41.0, WET_LENGTH_MM: 220, ZETA: .15, C_QUAD: .8,
    INLET_MAX_MM: 290, BREAK_EPS_MM: 1,
    CODE_MIN_MM: CODE.GARDE_MIN_MM, DESIGN_MIN_MM: CODE.CRITERE_CONCEPTION_MM,
    BASIN_L: 7.0, BASIN_QMAX_LS: .95, BASIN_EXP: .25, BASIN_END_L: .08, TAIL_Q0_LS: .012, TAIL_TAU_S: 2.0,
    ARM_DI_MM: 41.0, ARM_SLOPE: 1 / 50, DARCY_F: .03,
    FRONT_SPEED_MS: 1.0, SLUG_SPEED_MS: 1.0, DECEL_TAU_S: .4, RELEASE_Q_LS: .3, PISTON_K: .2,
    IND_PEAK_MM: 56, IND_RISE_S: .3, IND_HOLD_S: 1.5, IND_TAU_S: .8, IND_OSC_HZ: .7,
    BACK_PEAK_MM: 130, BACK_RISE_S: .3, BACK_HOLD_S: 1.8, BACK_TAU_S: .4, BACK_OSC_HZ: .5,
    ENTRAIN_PER_S: 1.3, ENTRAIN_REF_MM: 50, SPLASH_PER_S: .3,
    EVAP_MM_WEEK: 3.2, EVAP_S_PER_WEEK: 1,
    FILL_Q_LS: .1, FILL_S: 2.4, FILL_TAPER_S: 1.2,
    /* Vasque + tuyau d'about NOYÉS : tant que la vasque contient plus que BASIN_END_L, l'eau est continue de la surface
       de la vasque jusqu'au siphon ; la branche d'entrée ne peut PAS se vider (la dépression aspire la vasque plus vite,
       pas le U). Le U ne se vide qu'à la fin, quand le vortex (noyau d'air) atteint la bonde. [V] BMS 126 (perte de garde
       en fin de vidange ; air entraîné par le vortex) ; HB_MM = charge vasque + about (≈ 150 + 300 mm) [E]. */
    BASIN_HEAD_MM: 450, VORTEX_L: 1.0, ABOUT_DI_MM: 29.5
  });

  /* Installations de référence (calibrées, spec §3.5) [E].
     L_M = longueur du bras plein entre le siphon et l'arrivée d'air ; dropMm = chute verticale
     avant l'air ; kInd / kBack = part de la pression de colonne qui atteint le siphon. */
  var VENTS = Object.freeze({
    on: Object.freeze({ L_M: .3, dropMm: 0, kInd: .1, kBack: .1 }),
    far: Object.freeze({ L_M: 2.4, dropMm: 0, kInd: .25, kBack: .3 }),
    off: Object.freeze({ L_M: 3.0, dropMm: 80, kInd: 1, kBack: 1 })
  });
  var ALIAS = { pres: 'on', loin: 'far', aucun: 'off' };

  /* Évent placé à une distance quelconque : interpolation entre « on » (0,3 m) et « far » (2,4 m).
     sansEvent → « off ». dropMm permet d'ajouter une chute verticale (siphon en S, s05). [E] */
  function eventSelonBras(o) {
    o = o || {};
    if (o.sansEvent) return Object.assign({}, VENTS.off, o.dropMm !== undefined ? { dropMm: o.dropMm } : {});
    var L = Math.max(.05, o.longueurM === undefined ? .3 : o.longueurM);
    var t = (L - VENTS.on.L_M) / (VENTS.far.L_M - VENTS.on.L_M);
    var lerp = function (a, b) { return a + (b - a) * t; };
    return {
      L_M: L, dropMm: o.dropMm || 0,
      kInd: Math.max(.05, Math.min(1, lerp(VENTS.on.kInd, VENTS.far.kInd))),
      kBack: Math.max(.05, Math.min(1, lerp(VENTS.on.kBack, VENTS.far.kBack)))
    };
  }

  function pulse(t, peak, rise, hold, tau, hz) {
    if (t < 0) return 0; if (t < rise) return peak * t / rise; if (t < rise + hold) return peak;
    var u = t - rise - hold; return peak * Math.exp(-u / tau) * Math.cos(2 * Math.PI * hz * u);
  }
  var pulseEnd = function (rise, hold, tau) { return rise + hold + 6 * tau; };

  /* createModel(options) — toutes les options sont facultatives (défauts = simulateur d'origine) :
     gardeMm (50), diSiphonMm (41), longueurMouilleeMm (220), diBrasMm (41), penteBras (1/50),
     event : 'on'|'far'|'off'|'pres'|'loin'|'aucun' ou {L_M, dropMm, kInd, kBack},
     induitMm (pic de dépression dans la colonne au branchement, 56), contrePressionMm (130),
     vasqueL (7), evapMmSemaine (3,2). */
  function createModel(opt) {
    opt = opt || {};
    var W = opt.gardeMm || K.TRAP_DEPTH_MM;
    var trapArea = Math.PI * Math.pow(opt.diSiphonMm || K.TRAP_DI_MM, 2) / 4;
    var Lw = opt.longueurMouilleeMm || K.WET_LENGTH_MM;
    var armD = (opt.diBrasMm || K.ARM_DI_MM) / 1000, armA = Math.PI * armD * armD / 4;
    var slope = opt.penteBras === undefined ? K.ARM_SLOPE : opt.penteBras;
    var QCAP = .5 * armA * Math.sqrt(2 * 9.81 * armD) * Math.sqrt(Math.max(slope, 1e-4) / .02) * 1000;
    var indPeak = opt.induitMm === undefined ? K.IND_PEAK_MM : opt.induitMm;
    var backPeak = opt.contrePressionMm === undefined ? K.BACK_PEAK_MM : opt.contrePressionMm;
    var basinL = opt.vasqueL || K.BASIN_L, evap = opt.evapMmSemaine || K.EVAP_MM_WEEK;
    var Q_END = K.BASIN_QMAX_LS * Math.pow(K.BASIN_END_L / basinL, K.BASIN_EXP);
    var OMEGA = Math.sqrt(2 * K.G_MM_S2 / Lw), LS_TO_MM_S = 1e6 / trapArea;
    var cfg = VENTS.on;
    var m = {};

    function reset() {
      Object.assign(m, { hIn: W, hOut: W, v: 0, t: 0, acc: 0, basinL: 0, tailT: -1, phi: 0, armV: 0, armVPrev: 0,
        decel: 0, releasing: false, ind: [], back: [], fillT: -1, evapLeft: 0, bonde: false,
        qIn: 0, pApplied: 0, pTrans: 0, airFlow: 0, gasFlow: 0, hS: 0, pInd: 0, pBack: 0,
        vortex: 0, aboutPlein: false, vitesseAboutMs: 0, vitesseBrasMs: 0, remplissageBras: 0, bulles: null });
      m.stats = newStats();
    }
    function newStats() {
      return { pMinDisp: 0, pMaxDisp: 0, sealMin: Math.max(0, Math.min(m.hIn, m.hOut)), rupture: false,
        bubbles: false, gasRoom: false, seal0: restSeal() };
    }
    var seal = function () { return Math.max(0, Math.min(m.hIn, m.hOut)); };
    var restSeal = function () { return Math.max(0, Math.min(W, (m.hIn + m.hOut) / 2)); };
    var tailQ = function () { return m.tailT < 0 ? 0 : K.TAIL_Q0_LS * Math.exp(-m.tailT / K.TAIL_TAU_S); };
    var tailActive = function () { return m.tailT >= 0 && m.tailT < 3 * K.TAIL_TAU_S; };
    var basinQ = function () {
      return m.basinL <= 0 ? 0 : m.basinL > K.BASIN_END_L ? K.BASIN_QMAX_LS * Math.pow(m.basinL / basinL, K.BASIN_EXP)
        : Q_END * m.basinL / K.BASIN_END_L;
    };
    /* kind : 'sink' (vider la vasque), 'up' (décharge à l'étage), 'back' (contre-pression au pied),
       'fill' (robinet), 'evap' (semaines d'évaporation ; n = nombre de semaines, défaut 4). */
    function start(kind, n) {
      m.stats = newStats();
      if (kind === 'sink') { m.basinL = basinL; m.tailT = -1; m.bonde = false; }
      else if (kind === 'up') m.ind.push(0);
      else if (kind === 'back') m.back.push(0);
      else if (kind === 'fill') m.fillT = 0;
      else if (kind === 'evap') m.evapLeft += (n || 4) * K.EVAP_S_PER_WEEK;
      else throw new Error('Essai inconnu : ' + kind);
    }
    function busy() {
      return (m.basinL > 0 && !m.bonde) || tailActive() || m.phi > 1e-3 || m.ind.length > 0 || m.back.length > 0 || m.fillT >= 0 ||
        m.evapLeft > 0 || Math.abs(m.v) > 2 || (Math.abs(m.hIn - m.hOut) > .5 && (m.hIn > 0 || m.hOut > 0));
    }
    function sub(dt) {
      m.t += dt;
      var qB = 0;
      if (m.basinL > 0 && m.bonde) { /* vasque pleine, bonde fermée : rien ne coule */ }
      else if (m.basinL > 0) {
        qB = basinQ() * Math.sqrt(Math.max(.2, 1 + m.pApplied / K.BASIN_HEAD_MM));   // la dépression du bras accélère la vidange
        m.basinL -= qB * dt; if (m.basinL <= 2e-3) { m.basinL = 0; m.tailT = 0; }
      }
      else if (m.tailT >= 0) { m.tailT += dt; if (!tailActive()) m.tailT = -1; }
      var qF = 0;
      if (m.fillT >= 0) { qF = K.FILL_Q_LS * Math.min(1, (K.FILL_S - m.fillT) / K.FILL_TAPER_S); m.fillT += dt; if (m.fillT > K.FILL_S) m.fillT = -1; }
      m.qIn = qB + (m.tailT >= 0 ? tailQ() : 0) + qF;
      // Bras plein (effet piston) quand Q > Q_cap
      var L = cfg.L_M;
      if (m.qIn > QCAP || (m.qIn > K.RELEASE_Q_LS && m.phi > 0 && !m.releasing)) { m.phi = Math.min(1, m.phi + dt * K.FRONT_SPEED_MS / L); m.releasing = false; }
      else if (m.phi > 0) { m.phi = Math.max(0, m.phi - dt * K.SLUG_SPEED_MS / L); m.releasing = true; }
      m.armV = m.qIn / 1000 / armA;
      var aRaw = Math.max(0, (m.armVPrev - m.armV) / dt); m.armVPrev = m.armV;
      m.decel += (Math.min(aRaw, 2) - m.decel) * dt / K.DECEL_TAU_S;
      var vh = m.armV * m.armV / (2 * 9.81);
      m.hS = m.phi * Math.max(0, 1000 * (slope * L + K.PISTON_K * L / 9.81 * m.decel - (1 + K.DARCY_F * L / armD) * vh) + cfg.dropMm);
      // Pulsations de colonne
      m.pInd = 0; m.ind = m.ind.filter(function (t0) { return t0 < pulseEnd(K.IND_RISE_S, K.IND_HOLD_S, K.IND_TAU_S); });
      for (var i = 0; i < m.ind.length; i++) { m.pInd += pulse(m.ind[i], indPeak, K.IND_RISE_S, K.IND_HOLD_S, K.IND_TAU_S, K.IND_OSC_HZ); m.ind[i] += dt; }
      m.pBack = 0; m.back = m.back.filter(function (t0) { return t0 < pulseEnd(K.BACK_RISE_S, K.BACK_HOLD_S, K.BACK_TAU_S); });
      for (i = 0; i < m.back.length; i++) { m.pBack += pulse(m.back[i], backPeak, K.BACK_RISE_S, K.BACK_HOLD_S, K.BACK_TAU_S, K.BACK_OSC_HZ); m.back[i] += dt; }
      var p = m.hS + cfg.kInd * m.pInd - cfg.kBack * m.pBack; m.pApplied = p;
      // Passage d'air ou de gaz : pression transmise plafonnée
      var pt = p; m.airFlow = 0; m.gasFlow = 0;
      var dH = m.hOut - m.hIn;
      if (m.hIn <= K.BREAK_EPS_MM && p > dH) { m.airFlow = p - dH; pt = dH; m.hOut = Math.max(0, m.hOut - K.ENTRAIN_PER_S * m.airFlow * (m.airFlow / K.ENTRAIN_REF_MM) * dt); }
      else if (m.hOut <= K.BREAK_EPS_MM && p < 0 && p < dH) { m.gasFlow = -p + dH; pt = dH; m.hIn = Math.max(0, m.hIn - K.SPLASH_PER_S * m.gasFlow * dt); }
      m.pTrans = pt;
      etatEcoulement();
      // Oscillateur en U (Euler semi-implicite)
      var a = K.G_MM_S2 / Lw * (m.hIn - m.hOut + pt) - 2 * K.ZETA * OMEGA * m.v - K.C_QUAD / Lw * m.v * Math.abs(m.v);
      m.v += a * dt; m.hIn += -m.v * dt + m.qIn * LS_TO_MM_S * dt; m.hOut += m.v * dt;
      if (m.hOut > W) m.hOut = W;
      if (m.hIn < 0) { m.hIn = 0; if (m.v > 0) m.v = 0; }
      if (m.hOut < 0) { m.hOut = 0; if (m.v < 0) m.v = 0; }
      if (m.hIn > K.INLET_MAX_MM) m.hIn = K.INLET_MAX_MM;
      // about noyé : branche d'entrée pleine tant que la vasque alimente (avant le vortex final)
      if (m.basinL > K.BASIN_END_L && !m.bonde && m.hIn < W) { m.hIn = W; if (m.v > 0) m.v = Math.min(m.v, m.qIn * LS_TO_MM_S); }
      if (m.evapLeft > 0) {
        var d = Math.min(dt, m.evapLeft); m.evapLeft -= d; var e = evap * d / K.EVAP_S_PER_WEEK;
        m.hIn = Math.max(0, m.hIn - e); m.hOut = Math.max(0, m.hOut - e);
      }
      var s = m.stats, pd = -pt; s.pMinDisp = Math.min(s.pMinDisp, pd); s.pMaxDisp = Math.max(s.pMaxDisp, pd);
      s.sealMin = Math.min(s.sealMin, seal()); if (m.airFlow > 0) s.rupture = true; if (m.gasFlow > 0) s.bubbles = true; if (gasOpen()) s.gasRoom = true;
    }
    /* État d'écoulement lisible par le rendu (aucune incidence sur le siphon) :
       vortex 0..1 (noyau d'air dans la vasque, dès < VORTEX_L), aboutPlein, vitesses réelles (m/s), remplissage du ruban
       du bras (h/D hors bouchon), côté des bulles ('sortie' = siphonnage : l'air passe sous le dip et remonte la branche de
       SORTIE ; 'entree' = contre-pression : les bulles remontent la branche d'ENTRÉE vers la pièce). */
    var A_ABOUT = Math.PI * Math.pow(K.ABOUT_DI_MM / 1000, 2) / 4;
    function etatEcoulement() {
      var q = m.qIn;
      m.vortex = m.basinL > 0 && !m.bonde ? Math.max(0, Math.min(1, 1 - m.basinL / K.VORTEX_L)) : (m.tailT >= 0 ? 1 : 0);
      m.aboutPlein = m.basinL > K.BASIN_END_L && !m.bonde && m.vortex < .5;
      m.vitesseAboutMs = q > 0 ? (m.aboutPlein ? q / 1000 / A_ABOUT : Math.min(3, Math.sqrt(2 * 9.81 * .3))) : 0;
      var lib = q > 0 ? ecoulementPente({ diMm: armD * 1000, pente: slope, debitLs: q }) : null;
      m.remplissageBras = lib ? lib.remplissage : 0;
      m.vitesseBrasMs = m.phi > .02 ? Math.max(q / 1000 / armA, lib ? lib.vitesseMs * .5 : 0) : (lib ? lib.vitesseMs : 0);
      m.bulles = m.airFlow > 0 ? { cote: 'sortie', intensite: Math.min(1, m.airFlow / 60) }
        : m.gasFlow > 0 ? { cote: 'entree', intensite: Math.min(1, m.gasFlow / 60) } : null;
    }
    var gasOpen = function () { return m.gasFlow > 0 || (m.hIn <= .05 && m.hOut <= .05 && m.pApplied <= .5); };
    function advance(frameS) { m.acc += Math.min(frameS, K.MAX_FRAME_S); while (m.acc >= K.DT_S) { m.acc -= K.DT_S; sub(K.DT_S); } }
    function setVent(v) {
      if (typeof v === 'string') { var k = ALIAS[v] || v; if (!VENTS[k]) throw new Error('Installation inconnue : ' + v); cfg = VENTS[k]; m.vent = k; }
      else if (v && v.L_M) { cfg = Object.freeze(Object.assign({ dropMm: 0, kInd: 1, kBack: 1 }, v)); m.vent = 'perso'; }
      else throw new Error('Évent invalide');
    }
    /* vasquePleine() : remplit la vasque, bonde fermée (pour l'animation) ; start('sink') tire la bonde. */
    function vasquePleine() { m.basinL = basinL; m.bonde = true; }
    function setGarde(mm) { m.hIn = m.hOut = Math.max(0, Math.min(W, mm)); m.v = 0; }
    reset();
    setVent(opt.event || 'on');
    return Object.assign(m, {
      reset: reset, start: start, busy: busy, vasquePleine: vasquePleine, advance: advance, setVent: setVent, setGarde: setGarde,
      seal: seal, restSeal: restSeal, gasOpen: gasOpen,
      cfg: function () { return cfg; }, pressure: function () { return -m.pTrans; },
      W: W, Q_CAP_LS: QCAP, K: K,
      /* fréquence propre du U (Hz) : f0 = √(2g/L) / 2π, L = longueur mouillée (0,22 m → 1,5 Hz) */
      f0Hz: OMEGA / (2 * Math.PI)
    });
  }

  /* ================== Outils réutilisables ================== */

  /* Écoulement à surface libre dans un tuyau en pente (Manning, section circulaire partielle) [E].
     dn : '1-1/2'… ou diMm ; pente (m/m, négative = contre-pente) ; debitLs.
     Renvoie { etat, vitesseMs, remplissage (h/D), conforme, penteMin, depots }.
     etat : 'contre-pente' (pente ≤ 0 : l'eau stagne et refoule) | 'insuffisante' (< 1/50) | 'ok'. */
  function ecoulementPente(o) {
    var D = (o.diMm || diMm(o.dn || '1-1/2')) / 1000, S = o.pente, Q = Math.max(0, o.debitLs || 0) / 1000, n = o.manningN || .009;
    var dnNum = o.dn ? parseFloat(String(o.dn).replace('1-1/4', '1.25').replace('1-1/2', '1.5')) : 3;
    var penteMin = dnNum <= 3 ? CODE.PENTE_MIN_DN3 : null;   // > DN 3 : article à confirmer
    if (S <= 0) return { etat: 'contre-pente', vitesseMs: 0, remplissage: Q > 0 ? 1 : 0, conforme: false, penteMin: penteMin, depots: true };
    var qOf = function (th) { var A = D * D / 8 * (th - Math.sin(th)), Pm = D * th / 2, R = A / Pm; return A / n * Math.pow(R, 2 / 3) * Math.sqrt(S); };
    var th = 2 * Math.PI, qFull = qOf(2 * Math.PI - 1e-6);
    if (Q <= 0) th = 0;
    else if (Q < qFull) { var lo = 1e-4, hi = 2 * Math.PI - 1e-6; for (var i = 0; i < 60; i++) { var mid = (lo + hi) / 2; if (qOf(mid) < Q) lo = mid; else hi = mid; } th = (lo + hi) / 2; }
    var A = th ? D * D / 8 * (th - Math.sin(th)) : 0, v = A > 0 ? Math.min(Q / A, 10) : 0;
    var h = th ? (1 - Math.cos(th / 2)) / 2 : 0;
    var ok = penteMin === null ? true : S >= penteMin - 1e-9;
    return { etat: ok ? 'ok' : 'insuffisante', vitesseMs: v, remplissage: Q >= qFull ? 1 : h, conforme: ok,
      penteMin: penteMin, depots: v < .6, pleineSection: Q >= qFull };
  }

  /* Pression dans la colonne au niveau d'un branchement, pendant une décharge en amont [E] (spec §2.4).
     Colonne ventilée : −5 à −20 mm CE ; sans ventilation / plusieurs décharges : −40 à −100 mm CE. */
  function colonne(o) {
    o = o || {}; var q = Math.max(0, o.debitLs === undefined ? 2.2 : o.debitLs), n = Math.max(1, o.decharges || 1);
    var base = o.ventilee === false ? 40 + 18 * q * n : 5 + 4 * q * n;
    var dep = Math.min(o.ventilee === false ? 100 : 20, base);
    return { depressionMm: -dep, vitesseTerminaleMs: vitesseTerminale(q), remplissageMax: .25 };
  }
  /* ================== Écoulement dans les colonnes, chutes et ressauts ==================
     Vitesse terminale du film annulaire (Wyly & Eaton, NBS BMS 132 ; NBS Monograph 31, éq. 46) [V] :
       Vt = 3,0 (Q/d)^(2/5)   (pi/s, gal US/min, po) ; longueur terminale Lt = 0,052 Vt² (pi) ≈ 0,171 Vt² (m, m/s).
     Les vitesses mesurées par Hunter (5,1 m/s à 6,3 L/s en 3 po) sont ≈ 35 % au-dessus de cette courbe de calcul. */
  var GPM = 15.850, PO = 25.4;
  function vitesseTerminale(qLs, dn) {
    if (!(qLs > 0)) return 0;
    var dPo = (dn && typeof dn === 'number' ? dn : diMm(dn || '3')) / PO;
    return 3.0 * Math.pow(qLs * GPM / dPo, .4) * .3048;
  }
  /* filmColonne({dn ('3'), debitLs}) : film annulaire en colonne [V] formules ; air entraîné [V-ordre] :
     « à peu près autant d'air que d'eau, en volume » (BMS 132), souvent davantage → airLs ≈ 1 à 3 × Q [E]. */
  function filmColonne(o) {
    o = o || {}; var q = Math.max(0, o.debitLs || 0), D = (o.diMm || diMm(o.dn || '3')) / 1000;
    var vt = vitesseTerminale(q, o.diMm || o.dn || '3');
    var T = vt > 0 ? q / 1000 / (Math.PI * D * vt) : 0;                    // Q ≈ π D T Vt (Monograph 31, éq. 42)
    var frac = 4 * (D - T) * T / (D * D);
    return { vitesseTerminaleMs: vt, longueurTerminaleM: .1706 * vt * vt, epaisseurMm: T * 1000, fractionSection: frac,
      epaisseurSurRayon: 2 * T / D, airLsMin: q, airLsMax: 3 * q, conforme: frac <= .25 + 1e-9 };
  }
  /* vitesseChute(hauteurM, {dn, debitLs, v0}) : vitesse du film après une chute de hauteurM (colonne, about, té) [E] :
     v = √(v0² + (Vt² − v0²)(1 − e^(−2gL/(1,44 Vt²)))) → 0,95 Vt à L = Lt (Wyly & Eaton). Sans débit : chute libre. */
  function vitesseChute(hM, o) {
    o = o || {}; var v0 = o.v0 || 0, h = Math.max(0, hM || 0);
    var vt = o.debitLs ? vitesseTerminale(o.debitLs, o.dn || '3') : 0;
    if (!vt) return Math.sqrt(v0 * v0 + 2 * 9.81 * h);
    if (v0 >= vt) return v0;
    return Math.sqrt(v0 * v0 + (vt * vt - v0 * v0) * (1 - Math.exp(-2 * 9.81 * h / (1.44 * vt * vt))));
  }
  /* ressaut({dn ('3'), debitLs, vitesseEntreeMs (défaut : Vt de la colonne), pente (1/50), coude ('grand'|'court')}) :
     ressaut hydraulique au pied de colonne [E] — fonction de quantité de mouvement en SECTION CIRCULAIRE :
       M(h) = Q²/(gA) + A·ȳ ; profondeur conjuguée h2 : M(h2) = M(h1). Si M(plein) < M(h1) : le ressaut REMPLIT la
       section (l'air ne passe plus → surpression ; BMS 132). Jet couché : A1 = Q/V1.
       Coude court : la nappe frappe le coude, perd sa vitesse (V1 ≈ 0,5 Vt) et la section se remplit AU coude (distance 0).
       Grand rayon : la nappe tourne et se couche au fond ; le ressaut se forme plus loin, à ≤ 10 D (Polypipe, bulletin 5).
       Longueur du rouleau ≈ 6 h2 [E] (ressaut classique) ; après : profondeur normale (Manning, pente du collecteur). */
  function seg(h, D) { var r = D / 2, hh = Math.max(1e-9, Math.min(D - 1e-9, h)), th = 2 * Math.acos(1 - 2 * hh / D);
    var A = r * r / 2 * (th - Math.sin(th)), c = 4 * r * Math.pow(Math.sin(th / 2), 3) / (3 * (th - Math.sin(th)));
    return { A: A, yb: hh - r + c, T: D * Math.sin(th / 2) }; }
  function ressaut(o) {
    o = o || {}; var dn = o.dn || '3', D = (o.diMm || diMm(dn)) / 1000, q = Math.max(0, o.debitLs === undefined ? 2.2 : o.debitLs) / 1000;
    var vt = vitesseTerminale(q * 1000, o.diMm || dn), court = o.coude === 'court';
    var v1 = o.vitesseEntreeMs || (court ? .5 : .9) * vt, pente = o.pente || 1 / 50;
    var n = q > 0 ? ecoulementPente({ diMm: D * 1000, pente: pente, debitLs: q * 1000 }) : { remplissage: 0, vitesseMs: 0 };
    if (!(q > 0) || !(v1 > 0)) return { froude: 0, plein: false, hEntreeMm: 0, hConjugueeMm: 0, longueurM: 0, distanceM: 0, distanceMaxM: 10 * D };
    var A1 = Math.min(q / v1, Math.PI * D * D / 4 * .999), lo = 0, hi = D, i, mid;
    for (i = 0; i < 60; i++) { mid = (lo + hi) / 2; if (seg(mid, D).A < A1) lo = mid; else hi = mid; }
    var h1 = (lo + hi) / 2, s1 = seg(h1, D), Mf = function (h) { var g = seg(h, D); return q * q / (9.81 * g.A) + g.A * g.yb; };
    var M1 = Mf(h1), Af = Math.PI * D * D / 4, Mplein = q * q / (9.81 * Af) + Af * D / 2, plein = Mplein <= M1, h2 = D;
    if (!plein) { lo = h1; hi = D; for (i = 0; i < 60; i++) { mid = (lo + hi) / 2; if (Mf(mid) < M1) lo = mid; else hi = mid; } h2 = (lo + hi) / 2; }
    var fr = v1 / Math.sqrt(9.81 * s1.A / Math.max(s1.T, 1e-6));
    if (h2 < n.remplissage * D) h2 = n.remplissage * D;   // jamais sous la profondeur normale
    return { vitesseEntreeMs: v1, hEntreeMm: h1 * 1000, froude: fr, hConjugueeMm: h2 * 1000, remplissageConjugue: h2 / D, plein: plein || h2 >= .98 * D,
      longueurM: 6 * h2, distanceM: court ? 0 : Math.min(10 * D, 4 * D), distanceMaxM: 10 * D,
      hNormaleMm: n.remplissage * D * 1000, vitesseNormaleMs: n.vitesseMs, remplissageNormal: n.remplissage };
  }
  /* Air et gaz [E] : air dans l'évent d'un bras = volume d'eau qui quitte le bras (≈ débit d'eau) ; gaz d'égout :
     ne « coulent » pas, ils sont poussés par de faibles écarts de pression / tirage (≈ 0,05–0,2 m/s) ; la diffusion
     moléculaire seule est négligeable (D ≈ 0,18 cm²/s pour H2S). */
  function airEvent(o) {
    o = o || {}; var q = Math.max(0, o.debitEauLs || 0) / 1000, d = (o.diMm || diMm(o.dn || '1-1/4')) / 1000;
    return { debitAirLs: q * 1000, vitesseMs: q / (Math.PI * d * d / 4) };
  }
  var GAZ = Object.freeze({ VITESSE_MIN_MS: .05, VITESSE_MAX_MS: .2, VITESSE_BULLES_MS: .25 });
  /* Visualisation : 1 u = 50,8 mm. La vitesse visuelle d'une nappe = vitesse RÉELLE (u/s) ; le seul ralenti est celui de
     l'étape (ctx.vitesse), appliqué à la physique ET au rendu (cohérence du minutage). RALENTI_* = valeurs conseillées. */
  var VISU = Object.freeze({ U_PAR_M: 1000 / 50.8, RALENTI_EAU: .35, RALENTI_COLONNE: .25, RALENTI_SIPHON: .35 });
  var vitesseVisuelle = function (ms) { return ms * VISU.U_PAR_M; };

  /* Surpression au pied de colonne et au branchement situé à distanceM du pied [E] (spec §2.5).
     coude : 'grand' (grand rayon / 2 × 1/8) ou 'court' (interdit, 2.2.4.3). */
  function piedColonne(o) {
    o = o || {}; var q = Math.max(0, o.debitLs === undefined ? 2.2 : o.debitLs);
    var p0 = Math.min(150, (20 + 12 * q) * (o.coude === 'court' ? 1.9 : 1));
    var d = Math.max(0, o.distanceM === undefined ? 0 : o.distanceM);
    /* longueurZoneM (ex. 1,5) : zone de ressaut après le pied où la surpression reste forte (× 1 → × 0,8 au bout de la zone),
       puis chute rapide (e^(−(d − L)/0,25 m)) [E]. Sans ce paramètre : décroissance e^(−d/0,8 m) (ancien comportement). */
    if (o.longueurZoneM) {
      var Lz = o.longueurZoneM, pc = o.piedMm || p0;
      return { piedMm: pc, branchementMm: d <= Lz ? pc * (1 - .2 * d / Lz) : pc * .8 * Math.exp(-(d - Lz) / .25) };
    }
    return { piedMm: p0, branchementMm: p0 * Math.exp(-d / .8) };
  }

  /* Évaporation de la garde d'eau (≈ 3,2 mm/semaine [V-sec], plage réelle 2–6 [E]). */
  function evaporation(gardeMm, semaines, tauxMmSem) {
    var t = tauxMmSem || K.EVAP_MM_WEEK;
    return { resteMm: Math.max(0, gardeMm - t * semaines), semainesAvantSec: gardeMm / t,
      semainesAvant38: Math.max(0, (gardeMm - CODE.GARDE_MIN_MM) / t) };
  }

  /* Bouchon (obstruction) dans un tuyau d'évacuation + débouchage [E].
     L'eau s'accumule en amont ; volumeMaxL = volume avant débordement à l'appareil. */
  function createBouchon(o) {
    o = o || {};
    var b = { bloque: true, volumeL: 0, volumeMaxL: o.volumeMaxL || 6, fuiteLs: o.fuiteLs || .01, debordement: false, ouvert: false };
    b.step = function (dt, debitLs) {
      var sortie = b.bloque ? b.fuiteLs : (b.ouvert ? 2.5 : 1.2);
      b.volumeL = Math.max(0, b.volumeL + ((debitLs || 0) - Math.min(sortie, b.volumeL / dt + (debitLs || 0))) * dt);
      if (b.volumeL >= b.volumeMaxL) { b.volumeL = b.volumeMaxL; b.debordement = true; }
      return b;
    };
    b.remplissage = function () { return b.volumeL / b.volumeMaxL; };
    b.ouvrirRegard = function () { b.ouvert = true; };       // l'eau accumulée sort par le regard
    b.deboucher = function () { b.bloque = false; };          // furet passé par le regard
    b.reset = function () { b.bloque = true; b.volumeL = 0; b.debordement = false; b.ouvert = false; };
    return b;
  }

  /* Vérification d'un bras de siphon selon 2.5.6.3 [V]. Renvoie une liste de verdicts. */
  function verifierBras(o) {
    var dn = o.dn || '1-1/2', di = o.diMm || diMm(dn), out = [];
    var tab = CODE.BRAS_MAX[dn];
    if (o.longueurM !== undefined && tab) out.push({ article: 'tableau 2.5.6.3', ok: o.longueurM <= tab.longueurM,
      texte: 'Longueur ' + o.longueurM.toFixed(2) + ' m (max. ' + tab.longueurM + ' m en DN ' + dn + ')' });
    if (o.longueurM !== undefined) out.push({ article: '2.5.6.3 1)a)', ok: o.longueurM * 1000 >= CODE.BRAS_MIN_X_DIAMETRE * di,
      texte: 'Longueur ≥ 2 × diamètre (' + Math.round(2 * di) + ' mm)' });
    if (o.chuteMm !== undefined) out.push({ article: '2.5.6.3 1)b)', ok: o.chuteMm <= di,
      texte: 'Chute ' + Math.round(o.chuteMm) + ' mm (max. ' + Math.round(di) + ' mm = diamètre intérieur)' });
    if (o.anglesDeg) { var s = o.anglesDeg.reduce(function (a, b) { return a + b; }, 0), mx = o.wc ? CODE.BRAS_ANGLE_MAX_WC_DEG : CODE.BRAS_ANGLE_MAX_DEG;
      out.push({ article: o.wc ? '2.5.6.3 2)' : '2.5.6.3 1)c)', ok: s <= mx, texte: 'Changements de direction ' + s + '° (max. ' + mx + '°)' }); }
    if (o.pente !== undefined && tab) out.push({ article: 'tableau 2.5.6.3', ok: o.pente >= tab.pente - 1e-9,
      texte: 'Pente ' + (o.pente * 100).toFixed(1) + ' % (min. ' + (tab.pente * 100) + ' %)' });
    return out;
  }

  P.physics = Object.freeze({
    K: K, VENTS: VENTS, createModel: createModel, eventSelonBras: eventSelonBras, pulse: pulse,
    ecoulementPente: ecoulementPente, colonne: colonne, vitesseTerminale: vitesseTerminale,
    filmColonne: filmColonne, vitesseChute: vitesseChute, ressaut: ressaut, airEvent: airEvent, GAZ: GAZ, VISU: VISU,
    vitesseVisuelle: vitesseVisuelle,
    piedColonne: piedColonne, evaporation: evaporation, createBouchon: createBouchon, verifierBras: verifierBras,
    diMm: diMm
  });

  if (typeof module !== 'undefined' && module.exports) module.exports = P;
})(Plomb3D);
