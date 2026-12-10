/* =====================================================================
   Chauffage3D.app — coquille minimale : vue 3D, Éclater/Assembler (animé),
   curseur d'éclatement progressif, Coupe, En marche, fiche de la pièce
   touchée dans la légende. Paramètres d'URL (captures, liens directs) :
   ?t=0.5  ?coupe=1  ?sel=gicleur  ?vue=tete  ?marche=1  ?theme=clair
   ===================================================================== */
var Chauffage3D = (typeof Chauffage3D !== 'undefined') ? Chauffage3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FICHES = C3.pieces.FICHES;
  var ETAPES = [
    '',
    "Préallumage : le moteur démarre. L'allumeur fait déjà sauter l'étincelle entre les pointes des électrodes.",
    "Allumage : l'étincelle allume le fin brouillard de mazout.",
    "La flamme est en place : la tête de combustion la retient au bout du tube. La cellule au CdS (l'œil du brûleur) voit la flamme. Le contrôle primaire met alors l'élément chauffant de sécurité hors circuit.",
    "En marche : l'étincelle continue tant que le brûleur fonctionne (allumage continu). La cellule au CdS surveille la flamme."
  ];
  /* Panne de flamme (contrôle primaire R8184G) : 4 étapes au bouton Suivant, puis Réarmer */
  var PANNE = [
    null,
    ['Étape 1 / 4 · Pas de flamme', "Le thermostat appelle : le relais tire. Le moteur, l'allumage et l'électrovanne partent (fil orange sous tension). Le mazout est pulvérisé, mais il n'y a pas de flamme. Causes possibles : plus de mazout, gicleur bouché, électrodes sales."],
    ['Étape 2 / 4 · Délai de sécurité', "La cellule au CdS reste dans le noir : elle ne voit pas de flamme. Ses 2 fils F-F restent éteints. L'élément chauffant de l'interrupteur de sécurité continue de chauffer. Le compte est accéléré à l'écran : 45 s en vrai, à valider sur l'étiquette."],
    ['Étape 3 / 4 · Mise en sécurité', "Fin du délai : l'interrupteur de sécurité déclenche. Le moteur, l'allumage et l'électrovanne s'arrêtent (fil orange hors tension). Le bouton rouge sort. Le voyant s'allume."],
    ['Étape 4 / 4 · Verrouillé', "Le brûleur reste verrouillé, même si le thermostat appelle encore. Trouve la cause avant de réarmer. Ne réarme pas plusieurs fois de suite : le mazout non brûlé s'accumule dans la chambre."],
    ['Étape 4 / 4 · Réarmé', "Le bouton rouge est rentré et le voyant est éteint. Le brûleur est prêt à repartir."]
  ];
  var DEFAUT = "Touche une pièce pour afficher sa fiche.";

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
    var DIR1 = q.get('dir') ? V.apply(null, q.get('dir').split(',').map(Number)).normalize() : V(.5, .55, 1).normalize();   // direction de la vue éclatée
    var mod = C3.pieces.construire(E);
    var marche = C3.marche.creer(E, mod);

    /* ---------- Éclatement ---------- */
    var mobiles = mod.mobiles;
    var matRappel = new T.LineDashedMaterial({ color: 0x46526a, dashSize: .32, gapSize: .2, transparent: true, opacity: .75 });
    mobiles.forEach(function (g) {
      var ch = g.userData.chemin; if (!ch.length) return;
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array((ch.length + 1) * 3), 3));
      var ln = new T.Line(geo, matRappel); ln.frustumCulled = false; ln.visible = false; g.parent.add(ln); g.userData.rappel = ln;
    });
    function offset(ch, t, upto) {   // déplacement cumulé (repère du parent), jusqu'au segment upto
      var o = V(0, 0, 0);
      for (var i = 0; i < ch.length && (upto === undefined || i < upto); i++) { var s = ch[i], u = ease((t - s[0]) / (s[1] - s[0])); o.x += s[2] * u; o.y += s[3] * u; o.z += s[4] * u; }
      return o;
    }
    var tAff = -1, flash = {}, animer = false;
    function pieceDe(g) { if (g.userData.piece) return g; var r = null; g.traverse(function (o) { if (!r && o.userData.piece) r = o; }); return r; }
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
        ln.visible = o.length() > .4;
      });
      mod.cablage.visible = t < .015; E.majContenu();
      if (P0) { var my = 1e9; pointsT(t).forEach(function (q) { my = Math.min(my, q.y); }); E.sol.position.y = my - .03; }   // ombre de contact
      tAff = t;
    }
    // boîtes englobantes assemblé / éclaté (pour le cadrage automatique)
    function coins() {   // 8 coins de la boîte de chaque pièce
      var o = [], b = new T.Box3(); E.root.updateMatrixWorld(true);
      E.pieces.forEach(function (g) { b.setFromObject(g); [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) { o.push(V(x, y, z)); }); }); }); });
      return o;
    }
    var P0 = null; appliquer(1); var P1 = coins(); appliquer(.5); var P5 = coins(); appliquer(0); P0 = coins();
    function pointsT(t) {   // interpolation par morceaux 0 → 0,5 → 1 (proche du vrai trajet)
      var A = t < .5 ? P0 : P5, B = t < .5 ? P5 : P1, u = t < .5 ? t / .5 : (t - .5) / .5;
      return A.map(function (p, i) { return p.clone().lerp(B[i], u); });
    }

    /* Pièce entièrement retirée par la coupe ? (son étiquette disparaît aussi) */
    var bx = new T.Box3();
    function cacheeEnCoupe(g) {
      if (!E.coupe) return false;
      var plan = null; g.traverse(function (o) { if (!plan && o.isMesh && o.material.userData.plan) plan = o.material.userData.plan; });
      if (!plan) return false;
      bx.setFromObject(g); return plan === 'z' ? bx.min.z > .02 : bx.min.x > .02;
    }

    /* ---------- Étiquettes des pièces (vue éclatée) ---------- */
    /* Par défaut AUCUN nom : le nom paraît au toucher (cercle + fiche), au survol de la souris (discret),
       brièvement pendant que la pièce sort à l'éclatement, ou partout avec le bouton « Noms » (TNI). */
    var nomsOn = false;
    E.pieces.forEach(function (g) {
      var f = FICHES[g.userData.piece]; if (!f) return;
      var c0 = g.userData.c0, p0 = g.userData.p0, tmp = V(0, 0, 0), w = V(0, 0, 0), lab;
      lab = E.etiquette(f.court, function () { return tmp.copy(c0).add(g.getWorldPosition(w).sub(p0)); }, {
        visible: function () {
          if (performance.now() - dernierMouv < 300) return false;
          if (E.selection() === g || cacheeEnCoupe(g)) return false;
          var fl = (flash[g.uuid] || 0) > performance.now(), sv = E.survol === g;
          lab.e.classList.toggle('survol', sv && !nomsOn && !fl);
          return nomsOn ? !marche.actif() : (fl || sv);
        }, prio: g.userData.piece === 'boitier' ? 0 : 1 });
    });

    /* ---------- État ---------- */
    var t = 0, cible = 0, coupe = false, attenteMarche = false;
    var btE = $('eclater'), cur = $('curseur'), btC = $('coupe'), btM = $('marche'), leg = $('legende'), et = $('etape');
    function majUI() {
      var ecl = cible > .5;
      btE.textContent = ecl ? '◀ Assembler' : 'Éclater ▶'; btE.setAttribute('aria-pressed', String(ecl));
      cur.value = String(Math.round(t * 100)); cur.style.setProperty('--p', Math.round(t * 100) + '%');
      $('curval').textContent = Math.round(t * 100) + ' %';
      btC.setAttribute('aria-pressed', String(coupe));
      btM.setAttribute('aria-pressed', String(marche.actif() || attenteMarche));
      $('fig').classList.toggle('marche', marche.actif());
      var ph = marche.phase(), pn = marche.mode() === 'panne';
      $('pas').hidden = !marche.actif();
      $('mNormal').setAttribute('aria-pressed', String(!pn)); $('mPanne').setAttribute('aria-pressed', String(pn));
      $('suivant').hidden = !(ph >= 1 && ph <= 3); $('rearmer').hidden = ph !== 4;
    }
    var etapeAff = -1;
    function majLegende(force) {
      var s = E.selection();
      if (s) {
        var f = FICHES[s.userData.piece]; if (!f) return;
        et.textContent = 'Fiche';
        leg.innerHTML = '';
        var h = document.createElement('span'); h.className = 'titre';
        var b = document.createElement('b'); b.textContent = f.nom; h.appendChild(b);
        var en = document.createElement('i'); en.className = 'en'; en.textContent = f.en; h.appendChild(en); leg.appendChild(h);
        var r = document.createElement('span'); r.className = 'role'; mpPoints(r, f.role); leg.appendChild(r);
        if (f.val) { var v = document.createElement('span'); v.className = 'val'; v.textContent = 'Valeur typique : ' + f.val; leg.appendChild(v); }
        etapeAff = -1; return;
      }
      var e = marche.etape() || 10 * marche.phase();
      if (!force && e === etapeAff) return; etapeAff = e;
      if (e >= 10) { et.textContent = PANNE[e / 10][0]; mpPoints(leg, PANNE[e / 10][1]); }
      else if (e) { et.textContent = 'En marche ' + e + '/4'; mpPoints(leg, ETAPES[e]); }
      else {
        et.textContent = 'Brûleur'; leg.textContent = DEFAUT;
        var mq = E.textesMasques();   // cellulaire : noms sans place autour du dessin → dans la légende
        if (mq.length) { var sp = document.createElement('span'); sp.className = 'noms'; sp.textContent = mq.join(' · '); leg.appendChild(sp); }
      }
    }
    E.onChoix = function () { majLegende(true); };
    E.onMasques = function () { if (!E.selection() && !marche.actif()) majLegende(true); };

    var FLAMME = [V(12, mod.repere.AY - 4.5, -3), V(23.4, mod.repere.AY + 5, 0)];
    function cadrerAuto(instant) {
      if (E.utilisateurABouge) return;
      var p = pointsT(t); if (marche.actif() || attenteMarche) p = p.concat(FLAMME);
      E.cadrerPoints(p, instant, E.ISO.clone().lerp(DIR1, ease(t)).normalize(), .015 + .03 * t);
    }
    function vueTete(instant) {
      var r = mod.repere, b = new T.Box3(V(9.0, r.AY - 1.9, -1.9), V(12.8, r.AY + 1.9, 1.9));
      E.utilisateurABouge = true; E.cadrer(b, instant, V(.42, .32, 1).normalize(), .02);
    }

    /* Gros plan d'allumage : coupe du tube (plan décalé pour garder les 2 pointes), caméra sur la tête */
    var grosPlan = false, coupeAvant = false, bougeGros = false;
    E.ctl.addEventListener('start', function () { if (grosPlan) bougeGros = true; });
    function vueAllumage(instant) {
      var r = mod.repere, b = new T.Box3(V(10.75, r.AY - .25, -.22), V(11.55, r.AY + .55, .22));
      E.utilisateurABouge = true; E.cadrer(b, instant, V(.62, .42, .66).normalize(), 0);
    }
    function finGrosPlan(recadrer) {
      if (!grosPlan) return; grosPlan = false;
      E.PLANS.z.constant = 0; E.renderer.toneMappingExposure = 1.05; E.setCoupe(coupe);
      if (recadrer && !bougeGros) { E.utilisateurABouge = false; cadrerAuto(false); }
    }
    function demarrer(tm) {
      E.majContenu();
      marche.set(true); if (tm) marche.avancer(tm);
      if (marche.temps() < marche.T_FIN_GROS_PLAN) {
        grosPlan = true; bougeGros = false; E.PLANS.z.constant = .14; E.renderer.toneMappingExposure = .38; E.setCoupe(true); vueAllumage(!!tm);
      } else { E.utilisateurABouge = false; cadrerAuto(true); }
    }
    function arreter() {
      marche.set(false); marche.mode('normal'); finGrosPlan(true); E.majContenu();   // on repart toujours en démarrage normal
      if (vuePanne) { vuePanne = false; E.utilisateurABouge = false; cadrerAuto(false); }
    }
    /* Panne de flamme : la caméra passe derrière le brûleur, sur le contrôle primaire (large à l'étape 2, serré ensuite) */
    var vuePanne = false;
    function vueControle(serre) {
      var b = serre ? new T.Box3(V(-7.7, -2.9, -2.3), V(-5.1, 1.7, 2.3)) : new T.Box3(V(-7.7, -3.0, -3.2), V(-3.6, 4.6, 2.6));
      vuePanne = true; E.utilisateurABouge = true; E.cadrer(b, false, V(-.78, .36, -.5).normalize(), .04);
    }
    function choisirMode(m) {
      var act = marche.actif(); if (act) arreter(); marche.mode(m); if (act) demarrer(0);
      majUI(); majLegende(true);
    }
    $('mNormal').addEventListener('click', function () { choisirMode('normal'); });
    $('mPanne').addEventListener('click', function () { choisirMode('panne'); });
    $('suivant').addEventListener('click', function () {
      var ph = marche.suivant();
      if (ph === 2) { finGrosPlan(false); vueControle(false); } else if (ph === 3) vueControle(true);
      majUI(); majLegende(true);
    });
    $('rearmer').addEventListener('click', function () { marche.rearmer(); majUI(); majLegende(true); });

    btE.addEventListener('click', function () {
      if (marche.actif()) arreter(); attenteMarche = false;
      cible = cible > .5 ? 0 : 1; E.utilisateurABouge = false; majUI(); majLegende(true);
    });
    cur.addEventListener('input', function () {
      if (marche.actif()) arreter(); attenteMarche = false;
      t = cible = Number(cur.value) / 100; animer = true; appliquer(t); animer = false; cadrerAuto(false); majUI(); majLegende(true);
    });
    btC.addEventListener('click', function () { coupe = !coupe; if (grosPlan) { grosPlan = false; E.PLANS.z.constant = 0; E.renderer.toneMappingExposure = 1.05; } E.setCoupe(coupe); majUI(); });
    btM.addEventListener('click', function () {
      if (marche.actif() || attenteMarche) { arreter(); attenteMarche = false; cadrerAuto(false); marche.mode('normal'); }
      else if (t > .001) { attenteMarche = true; cible = 0; E.utilisateurABouge = false; cadrerAuto(false); }
      else demarrer(0);
      majUI(); majLegende(true);
    });
    var btN = $('noms');
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); });
    if (q.get('noms') === '1') { nomsOn = true; btN.setAttribute('aria-pressed', 'true'); }
    $('vueInit').addEventListener('click', function () { E.utilisateurABouge = false; cadrerAuto(false); });
    E.onResize = function () { if (!E.utilisateurABouge) cadrerAuto(true); };

    /* ---------- Paramètres d'URL ---------- */
    if (q.get('t')) { t = cible = Math.max(0, Math.min(1, Number(q.get('t')) || 0)); }
    appliquer(t);
    if (q.get('coupe') === '1') { coupe = true; E.setCoupe(true); }
    cadrerAuto(true);
    if (q.get('vue') === 'tete') vueTete(true);
    if (q.get('marche') === '1' && t === 0) demarrer(Number(q.get('tm')) || 0);
    if (q.get('cam') && q.get('cible')) {   // caméra imposée (captures de contrôle)
      var cc = q.get('cam').split(',').map(Number), ci = q.get('cible').split(',').map(Number);
      E.cam.position.set(cc[0], cc[1], cc[2]); E.ctl.target.set(ci[0], ci[1], ci[2]); E.ctl.update(); E.utilisateurABouge = true;
    }
    if (q.get('sel')) { var sg = E.pieces.filter(function (g) { return g.userData.piece === q.get('sel'); })[0]; if (sg) E.choisir(sg); }
    majUI(); majLegende(true);
    $('load').remove();

    /* ---------- Boucle ---------- */
    var avant = performance.now(), ralAff = null;
    function boucle(now) {
      requestAnimationFrame(boucle);
      var dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = Math.max(avant, now);
      if (t !== cible) {
        var v = dt / 3.6; t = cible > t ? Math.min(cible, t + v) : Math.max(cible, t - v);
        animer = true; appliquer(t); animer = false; cadrerAuto(false); majUI();
        if (t === 0 && attenteMarche) { attenteMarche = false; demarrer(0); majUI(); }
      }
      marche.frame(dt);
      if (grosPlan && !marche.phase() && marche.temps() > marche.T_FIN_GROS_PLAN) finGrosPlan(true);
      var dl = marche.phase() === 2; if ($('delai').hidden === dl) $('delai').hidden = !dl;
      if (dl) { var tx = 'Délai de sécurité : ' + marche.compte() + ' s sur ' + marche.DELAI; if ($('delai').textContent !== tx) $('delai').textContent = tx; }
      if (marche.actif()) majLegende(false);
      var rl = marche.actif() && marche.ralenti(); if (ralAff !== rl) { ralAff = rl; $('ralenti').hidden = !rl; }
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E; C3.etat = function () { return { t: t, cible: cible, coupe: coupe, marche: marche.actif(), temps: marche.temps(), mode: marche.mode(), phase: marche.phase() }; };
  }

  C3.app = Object.freeze({ start: start });
})(Chauffage3D);
