/* =====================================================================
   Thermopompe3D.app — coquille minimale : vue 3D, Éclater/Assembler (animé),
   curseur d'éclatement, Coupe, En marche, mode (Climatisation / Chauffage /
   Dégivrage), étapes du cycle, fiche de la pièce touchée dans la légende.
   Paramètres d'URL (captures, liens directs) :
   ?t=0.5  ?coupe=1  ?sel=compresseur  ?marche=1  ?etape=3  ?mode=chauf
   ?tm=8 (avance la simulation de 8 s)  ?noms=1  ?theme=clair
   ===================================================================== */
var Thermopompe3D = (typeof Thermopompe3D !== 'undefined') ? Thermopompe3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FICHES = C3.pieces.FICHES;

  /* Valeurs typiques R-410A (voir SOURCES.md) — pressions relatives (manomètre) */
  var VAL_CLIM = 'R-410A, climatisation (valeurs typiques) : BP ≈ 120 psig (≈ 830 kPa), saturation ≈ 5 °C · HP ≈ 365 psig (≈ 2 520 kPa), saturation ≈ 43 °C';
  var VAL_CHAUF = 'R-410A, chauffage, extérieur ≈ −8 °C (exemple) : BP ≈ 55 psig (≈ 380 kPa), saturation ≈ −15 °C · HP ≈ 335 psig (≈ 2 320 kPa), saturation ≈ 40 °C [à valider selon l\'appareil]';
  var ETAPES = [
    { titre: "Vue d'ensemble", mode: 'clim', hi: null, cadre: 'tout',
      texte: "Le réfrigérant tourne en boucle fermée entre les deux unités. Il prend la chaleur là où il s'évapore (il bout) et la redonne là où il se condense (il redevient liquide). En climatisation, la chaleur de la pièce est envoyée dehors. Les appareils récents passent au R-32 ou au R-454B.",
      val: VAL_CLIM },
    { titre: 'Compression', mode: 'clim', hi: ['aspir', 'accComp', 'refoul'], cadre: 'ue',
      texte: "Le compresseur aspire le gaz froid à basse pression (bleu), en passant par l'accumulateur. Il le renvoie en gaz très chaud à haute pression (rouge).",
      val: 'Gaz de refoulement : souvent 65 à 90 °C [à valider selon l\'appareil]' },
    { titre: 'Condensation', mode: 'clim', hi: ['v4Ext', 'serpExt'], cadre: 'ue',
      texte: "Dans le serpentin extérieur, le ventilateur souffle de l'air sur le gaz chaud. Le gaz donne sa chaleur dehors et redevient liquide. Il ressort en liquide à haute pression (ambre).",
      val: 'HP ≈ 365 psig (≈ 2 520 kPa) : le R-410A se condense vers 43 °C (journée chaude)' },
    { titre: 'Détente', mode: 'clim', hi: ['versEEV', 'eevLiq'], cadre: 'ue',
      texte: "Le détendeur électronique laisse passer le liquide par un tout petit trou. La pression tombe et une partie du liquide se met à bouillir tout de suite. Il en sort un mélange froid à basse pression (bleu pâle). Dans un mini-split, le détendeur est dans l'unité extérieure : en climatisation, la petite ligne transporte donc déjà ce mélange.",
      val: 'BP ≈ 120 psig (≈ 830 kPa) : le mélange est vers 5 °C' },
    { titre: 'Évaporation', mode: 'clim', hi: ['ligneLiq', 'serpInt', 'ligneGaz'], cadre: 'tout',
      texte: "Dans le serpentin intérieur, le mélange bout en prenant la chaleur de l'air de la pièce : l'air ressort frais. L'humidité de l'air se change en eau sur les ailettes. L'eau coule dans le bac, puis dans le drain. Le gaz à basse pression retourne au compresseur par la grosse ligne.",
      val: 'Saturation ≈ 5 °C à 120 psig · surchauffe à la sortie du serpentin : quelques degrés (le gaz se réchauffe un peu après la fin de l\'ébullition)' },
    { titre: "Chauffage : la vanne d'inversion", mode: 'chauf', hi: null, cadre: 'tout',
      texte: "La vanne 4 voies change de position. Le gaz chaud du compresseur part vers l'unité intérieure par la grosse ligne. Le serpentin intérieur devient le condenseur : il chauffe la pièce. Le serpentin extérieur devient l'évaporateur : il prend la chaleur de l'air dehors, même sous 0 °C.",
      val: VAL_CHAUF },
    { titre: 'Dégivrage', mode: 'degiv', hi: ['v4Ext', 'serpExt'], cadre: 'ue',
      texte: "En chauffage l'hiver, le serpentin extérieur est sous 0 °C : l'humidité de l'air y fait du givre. Pour dégivrer, la vanne 4 voies repasse quelques minutes en climatisation et le ventilateur extérieur s'arrête. Le gaz chaud fait fondre le givre. Le ventilateur intérieur s'arrête aussi, pour ne pas souffler d'air froid dans la pièce.",
      val: "Dure habituellement quelques minutes ; l'eau de fonte s'écoule sous l'appareil (prévoir un dégagement au-dessus du sol et de la neige)." }
  ];
  var DEFAUT = "Touche une pièce pour afficher sa fiche. « En marche » montre le cycle du réfrigérant.";

  function ease(u) { u = Math.max(0, Math.min(1, u)); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }

  function start() {
    var q = new URLSearchParams(location.search);
    if (q.get('theme') === 'clair') document.documentElement.setAttribute('data-theme', 'clair');
    var fig = $('fig'), E;
    try { E = C3.moteur.creer(fig); }
    catch (e) {
      var l = $('load'); l.classList.add('err');
      l.textContent = e.message === 'lib' ? "La bibliothèque 3D n'a pas pu être téléchargée (connexion Internet ou filtre réseau)."
        : "La vue 3D ne peut pas s'afficher : WebGL n'est pas disponible ou est désactivé dans ce navigateur.";
      return;
    }
    var T = E.THREE, V = E.V;
    E.sol.visible = false;   // le sol du décor reçoit les ombres
    var DIR1 = V(.55, .5, 1).normalize();   // direction de la vue éclatée
    var mod = C3.pieces.construire(E);
    var cyc = C3.cycle.creer(E, mod);
    var rp = mod.repere, G = mod.groupes;

    /* ---------- Éclatement ---------- */
    var mobiles = mod.mobiles;
    var matRappel = new T.LineDashedMaterial({ color: 0x46526a, dashSize: .5, gapSize: .32, transparent: true, opacity: .7 });
    mobiles.forEach(function (g) {
      var ch = g.userData.chemin; if (!ch.length) return;
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array((ch.length + 1) * 3), 3));
      var ln = new T.Line(geo, matRappel); ln.frustumCulled = false; ln.visible = false; g.parent.add(ln); g.userData.rappel = ln;
    });
    function offset(ch, t, upto) {
      var o = V(0, 0, 0);
      for (var i = 0; i < ch.length && (upto === undefined || i < upto); i++) { var s = ch[i], u = ease((t - s[0]) / (s[1] - s[0])); o.x += s[2] * u; o.y += s[3] * u; o.z += s[4] * u; }
      return o;
    }
    var flash = {}, animer = false;
    function pieceDe(g) { var o = g; while (o) { if (o.userData.piece) return o; o = o.parent; } var r = null; g.traverse(function (x) { if (!r && x.userData.piece) r = x; }); return r; }
    var dernierMouv = 0;   /* 8 déc. (Jeremy) : étiquettes cachées pendant que les pièces s'écartent ou se replacent */
    function appliquer(t) {
      dernierMouv = performance.now();
      mobiles.forEach(function (g) {
        var ch = g.userData.chemin, o = offset(ch, t);
        if (animer) ch.forEach(function (sg) { if (t > sg[0] && t < sg[1]) { var pc = pieceDe(g); if (pc) flash[pc.uuid] = performance.now() + 1500; } });
        g.position.copy(g.userData.base).add(o);
        var ln = g.userData.rappel; if (!ln) return;
        var c0 = g.userData.centre0, p = ln.geometry.attributes.position, n = 0;
        p.setXYZ(n++, c0.x, c0.y, c0.z);
        for (var i = 1; i <= ch.length; i++) { var oi = offset(ch, t, i); p.setXYZ(n++, c0.x + oi.x, c0.y + oi.y, c0.z + oi.z); }
        p.needsUpdate = true; ln.geometry.computeBoundingSphere(); ln.computeLineDistances();
        ln.visible = o.length() > .6;
      });
      mod.tubulure.visible = t < .015; E.majContenu();
    }
    function coins() {
      var o = [], b = new T.Box3(); E.root.updateMatrixWorld(true);
      E.pieces.forEach(function (g) { b.setFromObject(g); if (b.isEmpty()) return; [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) { o.push(V(x, y, z)); }); }); }); });
      return o;
    }
    appliquer(1); var P1 = coins(); appliquer(.5); var P5 = coins(); appliquer(0); var P0 = coins();
    function pointsT(t) {
      var A = t < .5 ? P0 : P5, B = t < .5 ? P5 : P1, u = t < .5 ? t / .5 : (t - .5) / .5;
      return A.map(function (p, i) { return p.clone().lerp(B[i], u); });
    }

    /* ---------- Étiquettes (noms cachés par défaut : toucher, survol, éclatement ou bouton « Noms ») ---------- */
    var nomsOn = false;
    E.pieces.forEach(function (g) {
      var f = FICHES[g.userData.piece]; if (!f) return;
      var c0 = g.userData.c0, p0 = g.userData.p0, tmp = V(0, 0, 0), w = V(0, 0, 0), lab;
      lab = E.etiquette(f.court, function () { return tmp.copy(c0).add(g.getWorldPosition(w).sub(p0)); }, {
        visible: function () {
          if (performance.now() - dernierMouv < 300) return false;
          if (E.selection() === g) return false;
          var fl = (flash[g.uuid] || 0) > performance.now(), sv = E.survol === g;
          lab.e.classList.toggle('survol', sv && !nomsOn && !fl);
          return nomsOn || fl || sv;
        }, prio: /^boitier/.test(g.userData.piece) ? 0 : 1 });
    });

    /* ---------- État ---------- */
    var t = 0, cible = 0, coupe = false, coupeAvant = false, attenteMarche = false, etape = 0;
    var btE = $('eclater'), cur = $('curseur'), btC = $('coupe'), btM = $('marche'), leg = $('legende'), et = $('etape');
    var btModes = Array.prototype.slice.call(document.querySelectorAll('.modes button'));
    function setCoupe(v) {
      coupe = v; E.setCoupe(v);
      mod.amovibles.forEach(function (g) { g.visible = !v; });
      E.majContenu();
    }
    function majUI() {
      var ecl = cible > .5;
      btE.textContent = ecl ? '◀ Assembler' : 'Éclater ▶'; btE.setAttribute('aria-pressed', String(ecl));
      cur.value = String(Math.round(t * 100)); cur.style.setProperty('--p', Math.round(t * 100) + '%');
      $('curval').textContent = Math.round(t * 100) + ' %';
      btC.setAttribute('aria-pressed', String(coupe));
      var marche = cyc.actif() || attenteMarche;
      btM.setAttribute('aria-pressed', String(marche));
      btM.textContent = marche ? 'Arrêter' : 'En marche';
      var m = cyc.mode();
      btModes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === m)); });
      fig.classList.toggle('cycle', cyc.actif());
      fig.classList.toggle('hiver', cyc.actif() && m !== 'clim');
      $('numEtape').textContent = (etape + 1) + ' / ' + ETAPES.length;
    }
    var legCle = '';
    function majLegende(force) {
      var s = E.selection();
      if (s) {
        var f = FICHES[s.userData.piece]; if (!f) return;
        et.textContent = 'Fiche'; leg.innerHTML = '';
        var h = document.createElement('span'); h.className = 'titre';
        var b = document.createElement('b'); b.textContent = f.nom; h.appendChild(b);
        var en = document.createElement('i'); en.className = 'en'; en.textContent = f.en; h.appendChild(en); leg.appendChild(h);
        var r = document.createElement('span'); r.className = 'role'; r.textContent = f.role; leg.appendChild(r);
        if (f.val) { var v = document.createElement('span'); v.className = 'val'; v.textContent = f.val; leg.appendChild(v); }
        legCle = ''; return;
      }
      var fini = cyc.fonteFinie(), cle = (cyc.actif() ? 'm' : 'a') + etape + (fini ? 'f' : '');
      if (!force && cle === legCle) return; legCle = cle;
      if (cyc.actif()) {
        var e = ETAPES[etape];
        et.textContent = 'Étape ' + (etape + 1) + ' · ' + e.titre;
        leg.textContent = e.texte + (etape === 6 && fini ? " Le givre est fondu : l'appareil revient en chauffage." : '');
        var sp = document.createElement('span'); sp.className = 'val'; sp.textContent = e.val; leg.appendChild(sp);
      } else {
        et.textContent = 'Thermopompe'; leg.textContent = DEFAUT;
        var mq = E.textesMasques();
        if (mq.length) { var sn = document.createElement('span'); sn.className = 'noms'; sn.textContent = mq.join(' · '); leg.appendChild(sn); }
      }
    }
    E.onChoix = function () { majLegende(true); };
    E.onMasques = function () { if (!E.selection() && !cyc.actif()) majLegende(true); };

    var BOITE_UE = new T.Box3(V(-25, 1.4, 2.4), V(-6, 13.6, 10.4));
    function cadrerAuto(instant) {
      if (E.utilisateurABouge) return;
      E.cadrerPoints(pointsT(t), instant, E.ISO.clone().lerp(DIR1, ease(t)).normalize(), .02 + .03 * t);
    }
    function cadrerEtape(instant) {
      var c = ETAPES[etape].cadre;
      if (c === 'ue') { E.utilisateurABouge = true; E.cadrer(BOITE_UE, instant, V(.5, .62, 1).normalize(), .02); }
      else { E.utilisateurABouge = false; cadrerAuto(instant); }
    }

    function allerEtape(i, instant) {
      etape = (i + ETAPES.length) % ETAPES.length;
      var e = ETAPES[etape];
      E.choisir(null);
      cyc.setMode(e.mode); cyc.surligner(e.hi);
      if (!cyc.actif()) demarrer(instant);
      else cadrerEtape(instant);
      majUI(); majLegende(true);
    }
    function demarrer(instant) {
      if (t > .001) { attenteMarche = true; cible = 0; E.utilisateurABouge = false; majUI(); return; }
      coupeAvant = coupe; setCoupe(true);
      cyc.set(true); cadrerEtape(instant);
      majUI(); majLegende(true);
    }
    function arreter() {
      cyc.set(false); attenteMarche = false; setCoupe(coupeAvant);
      E.utilisateurABouge = false; cadrerAuto(false);
    }

    btE.addEventListener('click', function () {
      if (cyc.actif()) arreter(); attenteMarche = false;
      cible = cible > .5 ? 0 : 1; E.utilisateurABouge = false; majUI(); majLegende(true);
    });
    cur.addEventListener('input', function () {
      if (cyc.actif()) arreter(); attenteMarche = false;
      t = cible = Number(cur.value) / 100; animer = true; appliquer(t); animer = false; cadrerAuto(false); majUI(); majLegende(true);
    });
    btC.addEventListener('click', function () { setCoupe(!coupe); majUI(); });
    btM.addEventListener('click', function () {
      if (cyc.actif() || attenteMarche) arreter(); else { cyc.surligner(ETAPES[etape].hi); cyc.setMode(ETAPES[etape].mode); demarrer(false); }
      majUI(); majLegende(true);
    });
    btModes.forEach(function (b) {
      b.addEventListener('click', function () {
        var m = b.getAttribute('data-mode');
        allerEtape(m === 'chauf' ? 5 : m === 'degiv' ? 6 : (etape < 5 ? etape : 0), false);
      });
    });
    $('prec').addEventListener('click', function () { allerEtape(etape - 1, false); });
    $('suiv').addEventListener('click', function () { allerEtape(etape + 1, false); });
    var btN = $('noms');
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); });
    if (q.get('noms') === '1') { nomsOn = true; btN.setAttribute('aria-pressed', 'true'); }
    $('vueInit').addEventListener('click', function () { E.utilisateurABouge = false; cadrerAuto(false); });
    E.onResize = function () { if (!E.utilisateurABouge) cadrerAuto(true); else if (cyc.actif() && ETAPES[etape].cadre === 'ue') cadrerEtape(true); };

    /* ---------- Plans de coupe qui suivent les pièces ---------- */
    function dep(g) { return g.position.clone().sub(g.userData.base || g.position); }
    function majPlans() {
      E.PLANS.x.constant = rp.coupeX + dep(G.boitierInt).x;
      E.PLANS.c.constant = rp.coupeC + dep(G.compresseur).y;
      E.PLANS.v.constant = rp.VY + dep(G.vanne4).y;
    }

    /* ---------- Paramètres d'URL ---------- */
    if (q.get('t')) { t = cible = Math.max(0, Math.min(1, Number(q.get('t')) || 0)); }
    appliquer(t); majPlans();
    if (q.get('coupe') === '1') setCoupe(true);
    cadrerAuto(true);
    var etq = q.get('etape'), mq = q.get('mode');
    if (q.get('marche') === '1' || etq || mq) {
      var ei = etq ? Number(etq) - 1 : mq === 'chauf' ? 5 : mq === 'degiv' ? 6 : 0;
      if (t === 0) {
        allerEtape(ei, true);
        var tm = Number(q.get('tm')) || 0; for (var k = 0; k < tm * 20; k++) cyc.frame(.05);
      }
    }
    if (q.get('cam') && q.get('cible')) {   // caméra imposée (captures de contrôle)
      var cc = q.get('cam').split(',').map(Number), ci = q.get('cible').split(',').map(Number);
      E.cam.position.set(cc[0], cc[1], cc[2]); E.ctl.target.set(ci[0], ci[1], ci[2]); E.ctl.update(); E.utilisateurABouge = true;
    }
    if (q.get('sel')) { var sg = E.pieces.filter(function (g) { return g.userData.piece === q.get('sel'); })[0]; if (sg) E.choisir(sg); }
    majUI(); majLegende(true);
    $('load').remove();

    /* ---------- Boucle ---------- */
    var avant = performance.now(), pause = q.get('pause') === '1';   // pause=1 : image figée (captures)
    function boucle(now) {
      requestAnimationFrame(boucle);
      var dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = Math.max(avant, now);
      if (t !== cible) {
        var v = dt / 3.6; t = cible > t ? Math.min(cible, t + v) : Math.max(cible, t - v);
        animer = true; appliquer(t); animer = false; majPlans(); cadrerAuto(false); majUI();
        if (t === 0 && attenteMarche) { attenteMarche = false; demarrer(false); majUI(); }
      }
      cyc.frame(pause ? 0 : dt);
      if (cyc.actif()) majLegende(false);
      $('cles').hidden = !cyc.actif();
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E; C3.etat = function () { return { t: t, cible: cible, coupe: coupe, marche: cyc.actif(), mode: cyc.mode(), etape: etape, givre: cyc.givre() }; };
  }

  C3.app = Object.freeze({ start: start });
})(Thermopompe3D);
