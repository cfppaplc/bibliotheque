/* =====================================================================
   Ventilation3D.app (Visseuse à chocs 3D) — coquille : vue 3D, choix de
   l'outil (Les deux / FUEL / À balais), Gâchette, vis libre / qui force,
   Éclater / Assembler (animé) + curseur, Coupe, Comparer (tableau), Noms,
   étapes narratives (jamais d'avance automatique : on attend « Suivant »
   ou la flèche droite), fiche du composant touché.
   Paramètres d'URL (captures, liens directs) :
   ?etape=9  ?t=1  ?coupe=1  ?marche=1  ?vis=force  ?outil=f  ?noms=1
   ?sel=marteau  ?comparer=1  ?tm=3 (avance l'animation de 3 s)  ?theme=clair  ?pause=1
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var TX = C3.textes, FICHES = TX.FICHES, ETAPES = TX.ETAPES;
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
    E.sol.position.y = 0;
    E.sun.position.set(45, 170, 110); E.sun.target.position.set(0, 30, 0);
    Object.assign(E.sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 20, far: 520 }); E.sun.shadow.camera.updateProjectionMatrix();
    E.sun.shadow.normalBias = .35; E.sun.shadow.bias = -.0012;
    E.PLANS.z.constant = 0; E.ctl.maxDistance = 760;
    var DIR0 = V(.36, .2, 1).normalize(), DIRC = V(.1, .1, 1).normalize(), DIR1 = V(.34, .36, 1).normalize();
    var matRappel = new T.LineDashedMaterial({ color: 0x46526a, dashSize: .5, gapSize: .32, transparent: true, opacity: .7 });

    var etroit = fig.clientWidth / Math.max(1, fig.clientHeight) < 1.2;
    var mod = C3.outils.construire(E, { rangs: etroit }), sim = C3.anim.creer(E, mod), mobiles = mod.mobiles;
    var t = 0, cible = 0, coupe = false, attente = false, focus = 'deux', etape = 0, guide = false, comparer = false, cadreNom = null;
    var nomsOn = q.get('noms') === '1', legCle = '';
    var btE = $('eclater'), cur = $('curseur'), btC = $('coupe'), btG = $('gachette'), btT = $('comparer'), leg = $('legende'), et = $('etape');
    var btOutils = [].slice.call(document.querySelectorAll('#outils button')), btVis = [].slice.call(document.querySelectorAll('#vis button'));

    function offset(ch, tt, upto) {
      var o = V(0, 0, 0);
      for (var i = 0; i < ch.length && (upto === undefined || i < upto); i++) { var s = ch[i], u = ease((tt - s[0]) / (s[1] - s[0])); o.x += s[2] * u; o.y += s[3] * u; o.z += s[4] * u; }
      return o;
    }
    function appliquer(tt) {
      mobiles.forEach(function (g) {
        var ch = g.userData.chemin, o = offset(ch, tt);
        g.position.copy(g.userData.base).add(o);
        var ln = g.userData.rappel; if (!ln) return;
        var c0 = g.userData.centre0, p = ln.geometry.attributes.position, n = 0;
        p.setXYZ(n++, c0.x, c0.y, c0.z);
        for (var i = 1; i <= ch.length; i++) { var oi = offset(ch, tt, i); p.setXYZ(n++, c0.x + oi.x, c0.y + oi.y, c0.z + oi.z); }
        p.needsUpdate = true; ln.geometry.computeBoundingSphere(); ln.computeLineDistances();
        ln.visible = o.length() > 2.4;
      });
      mod.amovibles.forEach(function (g) { g.visible = !coupe; });
      E.majContenu();
    }
    mobiles.forEach(function (g) {   // lignes de rappel de l'éclatement
      var ch = g.userData.chemin; if (!ch.length || g.userData.sansRappel) return;
      var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array((ch.length + 1) * 3), 3));
      var ln = new T.Line(geo, matRappel); ln.frustumCulled = false; ln.visible = false; ln.raycast = function () {}; g.parent.add(ln); g.userData.rappel = ln;
    });
    function coins() {
      var o = { deux: [], f: [], b: [] }, b = new T.Box3(); E.root.updateMatrixWorld(true);
      E.pieces.forEach(function (g) { b.setFromObject(g); if (b.isEmpty()) return;
        [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) { var p = V(x, y, z); o.deux.push(p); o[g.userData.outil].push(p); }); }); }); });
      return o;
    }
    appliquer(1); var P1 = coins(); appliquer(.5); var P5 = coins(); appliquer(0); var P0 = coins();
    function pointsT(tt) {
      var A = (tt < .5 ? P0 : P5)[focus], B = (tt < .5 ? P5 : P1)[focus], u = tt < .5 ? tt / .5 : (tt - .5) / .5;
      return A.map(function (p, i) { return p.clone().lerp(B[i], u); });
    }
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    function setCoupe(v) { coupe = v; E.setCoupe(v); appliquer(t); }
    function cadrer(instant) {
      var e = ETAPES[etape], c = cadreNom && t < .001 ? mod.cadres[cadreNom] : null;
      if (c) { E.cadrer(c, instant, e.vue ? V(e.vue[0], e.vue[1], e.vue[2]).normalize() : DIRC, .12); return; }
      var d0 = (coupe ? DIRC : DIR0).clone(), pts = pointsT(t);
      if (!etroit && focus === 'deux') {   // place pour les commandes posées à gauche de la vue
        var x0 = 1e9, x1 = -1e9; pts.forEach(function (p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); });
        pts.push(V(x0 - (x1 - x0) * .1 * (1 - t), 20, 0));
      }
      E.cadrerPoints(pts, instant, d0.lerp(DIR1, ease(t)).normalize(), etroit ? .15 : .08 + .08 * t);
    }

    /* étiquettes : cachées par défaut (survol, étape en cours ou bouton « Noms ») ; toujours cachées pendant l'éclatement */
    E.pieces.forEach(function (g) {
      var pid = g.userData.piece, f = FICHES[pid]; if (!f) return;
      g.userData.nom = f.court; if (g.userData.sansNom) return;
      var c0 = g.userData.c0, p0 = g.userData.p0, tmp = V(0, 0, 0), w = V(0, 0, 0), lab;
      lab = E.etiquette(f.court, function () { return tmp.copy(c0).add(g.getWorldPosition(w).sub(p0)); }, {
        visible: function () {
          if (t > .015 || E.selection() === g || !visibleChain(g)) return false;
          var e = ETAPES[etape], o = g.userData.outil, sv = E.survol === g;
          var hi = guide && e.hi && e.hi.indexOf(pid) >= 0 && (e.outil === 'deux' || e.outil === o);
          lab.e.classList.toggle('survol', sv && !nomsOn && !hi);
          return (nomsOn && (focus === 'deux' || focus === o)) || sv || hi;
        } });
    });

    function majUI() {
      var ecl = cible > .5, s = sim.etat(), marche = s.on || attente;
      btE.textContent = ecl ? '◀ Assembler' : 'Éclater ▶'; btE.setAttribute('aria-pressed', String(ecl));
      cur.value = String(Math.round(t * 100)); cur.style.setProperty('--p', Math.round(t * 100) + '%');
      $('curval').textContent = Math.round(t * 100) + ' %';
      btC.setAttribute('aria-pressed', String(coupe)); btT.setAttribute('aria-pressed', String(comparer));
      btG.setAttribute('aria-pressed', String(marche)); btG.textContent = marche ? 'Relâcher la gâchette' : 'Gâchette';
      btOutils.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-outil') === focus)); });
      btVis.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-vis') === s.vis)); });
      $('numEtape').textContent = (etape + 1) + ' / ' + ETAPES.length;
    }
    function el(tag, cl, txt) { var e = document.createElement(tag); if (cl) e.className = cl; if (txt !== undefined) e.textContent = txt; return e; }
    function tableau() {
      var D = TX.TABLEAU, tb = el('table', 'cmp'), tr = el('tr');
      D.tetes.forEach(function (h) { tr.appendChild(el('th', '', h)); }); tb.appendChild(tr);
      D.lignes.forEach(function (r) { var l = el('tr'); r.forEach(function (c, i) { l.appendChild(el(i ? 'td' : 'th', '', c)); }); tb.appendChild(l); });
      var w = el('span', 'cmp-bloc'); w.appendChild(tb); w.appendChild(el('span', 'val', D.note)); return w;
    }
    function majLegende(force) {
      var s = E.selection();
      if (s) {
        var f = FICHES[s.userData.piece]; if (!f) return;
        et.textContent = 'Fiche · ' + (s.userData.outil === 'f' ? 'FUEL (sans balais)' : 'à balais'); leg.innerHTML = ''; leg.classList.remove('duo');
        var h = el('span', 'titre'); h.appendChild(el('b', '', f.nom)); h.appendChild(el('i', 'en', f.en)); leg.appendChild(h);
        leg.appendChild(mpPoints(el('span', 'role', ''), f.role)); if (f.val) leg.appendChild(el('span', 'val', f.val));
        legCle = ''; return;
      }
      var e = ETAPES[etape], val = !e.val ? '' : typeof e.val === 'string' ? e.val : e.val(sim.etat());
      var cle = etape + '|' + comparer + '|' + val + '|' + guide;
      if (!force && cle === legCle) return; legCle = cle;
      leg.innerHTML = ''; leg.classList.toggle('duo', !!(e.tableau && comparer));
      if (comparer && !e.tableau) { et.textContent = 'Comparaison'; leg.appendChild(tableau()); return; }
      et.textContent = 'Étape ' + (etape + 1) + ' · ' + e.titre;
      leg.appendChild(mpPoints(el('span', 'txt', ''), e.texte));
      if (!guide && etape === 0) leg.appendChild(el('span', 'noms', TX.aide));
      if (val) leg.appendChild(el('span', 'val', val));
      if (e.tableau && comparer) leg.appendChild(tableau());
      var mq = E.textesMasques(); if (mq.length) leg.appendChild(el('span', 'noms', mq.join(' · ')));
    }
    E.onChoix = function () { majLegende(true); };
    E.onMasques = function () { if (!E.selection()) majLegende(true); };

    function marche(v) {
      if (v && t > .001) { attente = true; cible = 0; E.utilisateurABouge = false; return; }
      attente = false; sim.setOn(v);
    }
    function allerEtape(i, instant) {
      etape = (i + ETAPES.length) % ETAPES.length; guide = true;
      var e = ETAPES[etape];
      E.choisir(null); comparer = !!e.tableau; focus = e.outil; cadreNom = e.cadre || null;
      if (instant) { t = cible = 0; } else cible = 0;
      setCoupe(!!e.coupe); sim.setVis(e.vis || 'libre'); sim.setLent(e.lent || 1); marche(!!e.marche);
      E.utilisateurABouge = false; cadrer(instant);
      majUI(); majLegende(true);
    }

    btE.addEventListener('click', function () {
      sim.setOn(false); attente = false; cadreNom = null;
      cible = cible > .5 ? 0 : 1; if (cible === 1 && coupe) setCoupe(false);
      E.utilisateurABouge = false; majUI(); majLegende(true);
    });
    cur.addEventListener('input', function () {
      sim.setOn(false); attente = false; cadreNom = null; if (coupe) setCoupe(false);
      t = cible = Number(cur.value) / 100; appliquer(t); E.utilisateurABouge = false; cadrer(false); majUI();
    });
    btC.addEventListener('click', function () {
      if (!coupe && t > .001) cible = 0;
      setCoupe(!coupe); if (!E.utilisateurABouge || !cadreNom) { E.utilisateurABouge = false; cadrer(false); } majUI();
    });
    btG.addEventListener('click', function () { marche(!(sim.etat().on || attente)); majUI(); });
    btVis.forEach(function (b) { b.addEventListener('click', function () {
      var v = b.getAttribute('data-vis'); sim.setVis(v); if (v === 'force' && !sim.etat().on) marche(true); majUI();
    }); });
    btOutils.forEach(function (b) { b.addEventListener('click', function () {
      focus = b.getAttribute('data-outil'); cadreNom = null; E.utilisateurABouge = false; cadrer(false); majUI();
    }); });
    btT.addEventListener('click', function () { comparer = !comparer; E.choisir(null); majUI(); majLegende(true); });
    $('prec').addEventListener('click', function () { allerEtape(etape - 1, false); });
    $('suiv').addEventListener('click', function () { allerEtape(guide ? etape + 1 : 1, false); });
    var btN = $('noms');
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); E.majContenu(); });
    btN.setAttribute('aria-pressed', String(nomsOn));
    $('vueInit').addEventListener('click', function () { E.utilisateurABouge = false; cadrer(false); });
    E.onResize = function () { if (!E.utilisateurABouge || cadreNom) cadrer(true); };

    document.addEventListener('keydown', function (ev) {   // flèches du clavier (télécommande, clavier du TNI)
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); $('suiv').click(); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); allerEtape(etape - 1, false); }
    });

    /* paramètres d'URL */
    if (q.get('etape')) allerEtape(Number(q.get('etape')) - 1, true);
    if (q.get('outil') && P0[q.get('outil')]) { focus = q.get('outil'); cadreNom = null; }
    if (q.get('coupe')) setCoupe(q.get('coupe') === '1');
    if (q.get('t')) { t = cible = Math.max(0, Math.min(1, Number(q.get('t')) || 0)); if (t > 0) { setCoupe(false); cadreNom = null; sim.setOn(false); } appliquer(t); }
    if (q.get('vis')) sim.setVis(q.get('vis'));
    if (q.get('marche') === '1' && t === 0) sim.setOn(true);
    if (q.get('comparer') === '1') comparer = true;
    sim.stabiliser();
    var tm = Number(q.get('tm')) || 0; for (var k = 0; k < tm * 30; k++) sim.frame(1 / 30);
    if (q.get('sel')) { var sg = E.pieces.filter(function (g) { return g.userData.piece === q.get('sel') && (focus === 'deux' || g.userData.outil === focus); })[0]; if (sg) E.choisir(sg); }
    E.utilisateurABouge = false; cadrer(true); majUI(); majLegende(true);
    $('load').remove();

    /* ---------- Boucle ---------- */
    var avant = performance.now(), pause = q.get('pause') === '1', legT = 0;
    function boucle(now) {
      requestAnimationFrame(boucle);
      var dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = Math.max(avant, now);
      if (t !== cible) {
        var v = dt / 3.4; t = cible > t ? Math.min(cible, t + v) : Math.max(cible, t - v);
        appliquer(t); if (!E.utilisateurABouge) cadrer(false); majUI();
        if (t === 0 && attente) { attente = false; sim.setOn(true); majUI(); }
      }
      sim.frame(pause ? 0 : dt);
      legT += dt; if (legT > .4) { legT = 0; if (!E.selection()) majLegende(false); }
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E;
    C3.etat = function () { var s = sim.etat(); s.t = t; s.coupe = coupe; s.marche = s.on; s.etape = etape; s.outil = focus; s.comparer = comparer; return s; };
  }

  C3.app = Object.freeze({ start: start });
})(Ventilation3D);
