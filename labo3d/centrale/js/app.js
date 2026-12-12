/* =====================================================================
   Ventilation3D.app (De la centrale à la maison 3D) — coquille : vue 3D,
   Coupe, En marche, étapes (jamais d'avance automatique : on attend
   « Suivant » ou la flèche droite), fiche de l'objet touché.
   Paramètres d'URL : ?etape=5  ?coupe=1  ?sel=alternateur  ?noms=1  ?theme=clair  ?pause=1
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FICHES = C3.textes.FICHES, ETAPES = C3.textes.ETAPES;
  var DEFAUT = "Maquette du voyage de l'électricité, du barrage jusqu'au chauffe-eau. Touche un objet pour voir sa fiche. « Suivant » lance les étapes. « Coupe » ouvre la centrale et la maison.";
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
    E.sol.visible = false; E.renderer.toneMappingExposure = .95;
    E.ctl.maxDistance = 900; E.cam.far = 3000; E.cam.updateProjectionMatrix();
    E.sun.position.set(-60, 160, 90); E.sun.target.position.set(0, 0, 0);
    Object.assign(E.sun.shadow.camera, { left: -110, right: 110, top: 70, bottom: -70, near: 20, far: 420 }); E.sun.shadow.camera.updateProjectionMatrix();
    E.sun.shadow.normalBias = .4; E.sun.shadow.bias = -.001;
    var mod = C3.scene.construire(E), sim = mod.sim, CAD = mod.cadres;
    var VUE = V(.25, .55, 1).normalize(), VUE_ET = V(.35, .4, 1).normalize();
    var coupe = false, etape = 0, nomsOn = q.get('noms') === '1', legCle = '';
    var btC = $('coupe'), btM = $('marche'), leg = $('legende'), et = $('etape');
    function boite(c) { return new T.Box3(V(c[0], c[1], c[2]), V(c[3], c[4], c[5])); }
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    function setCoupe(v) { coupe = v; sim.setCoupe(v); }

    /* Étiquettes : cachées par défaut (survol, étape ou « Noms ») */
    E.pieces.forEach(function (g) {
      var pid = g.userData.piece, f = FICHES[pid]; if (!f) return;
      g.userData.nom = f.court;
      var w = V(0, 0, 0), lab;
      lab = E.etiquette(f.court, function () { return g.userData.ancre.getWorldPosition(w); }, {
        visible: function () {
          if (E.selection() === g || !visibleChain(g)) return false;
          var sv = E.survol === g, hi = sim.actif() && ETAPES[etape].hi.indexOf(pid) >= 0;
          lab.e.classList.toggle('survol', sv && !nomsOn && !hi);
          return nomsOn || sv || hi;
        } });
    });
    E.etiquette('≈ 13,8 kV', function () { return mod.ancres.kv13; }, { prio: 3, visible: function () { return sim.actif() && (etape === 4 || etape === 0); } });
    E.etiquette('jusqu\'à 735 kV', function () { return mod.ancres.kv735; }, { prio: 3, visible: function () { return sim.actif() && (etape === 5 || etape === 6 || etape === 0); } });
    E.etiquette('≈ 25 kV', function () { return mod.ancres.kv25; }, { prio: 3, visible: function () { return sim.actif() && (etape === 7 || etape === 8 || etape === 0); } });
    E.etiquette('120/240 V', function () { return mod.ancres.v240; }, { prio: 3, visible: function () { return sim.actif() && (etape >= 9 || etape === 0); } });

    function majUI() {
      btC.setAttribute('aria-pressed', String(coupe));
      var marche = sim.actif();
      btM.setAttribute('aria-pressed', String(marche)); btM.textContent = marche ? 'Arrêter' : 'En marche';
      fig.classList.toggle('cycle', marche);
      $('numEtape').textContent = (etape + 1) + ' / ' + ETAPES.length;
    }
    function majLegende(force) {
      var sel = E.selection();
      if (sel) {
        var f = FICHES[sel.userData.piece]; if (!f) return;
        et.textContent = 'Fiche'; leg.innerHTML = '';
        var h = document.createElement('span'); h.className = 'titre';
        var b = document.createElement('b'); b.textContent = f.nom; h.appendChild(b);
        var en = document.createElement('i'); en.className = 'en'; en.textContent = f.en; h.appendChild(en); leg.appendChild(h);
        var r = document.createElement('span'); r.className = 'role'; mpPoints(r, f.role); leg.appendChild(r);
        if (f.val) { var v = document.createElement('span'); v.className = 'val'; v.textContent = f.val; leg.appendChild(v); }
        legCle = ''; return;
      }
      var e = ETAPES[etape], cle = (sim.actif() ? 'm' : 'a') + etape;
      if (!force && cle === legCle) return; legCle = cle;
      if (sim.actif()) {
        et.textContent = 'Étape ' + (etape + 1) + ' · ' + e.titre;
        mpPoints(leg, e.texte);
        if (e.val) { var sp = document.createElement('span'); sp.className = 'val'; sp.textContent = e.val; leg.appendChild(sp); }
      } else {
        et.textContent = 'De la centrale à la maison'; leg.textContent = DEFAUT;
        var mq = E.textesMasques();
        if (mq.length) { var sn = document.createElement('span'); sn.className = 'noms'; sn.textContent = mq.join(' · '); leg.appendChild(sn); }
      }
    }
    E.onChoix = function () { majLegende(true); };
    E.onMasques = function () { if (!E.selection() && !sim.actif()) majLegende(true); };
    function portrait() { return fig.clientWidth < fig.clientHeight * .9; }
    function cadrerAuto(instant) { if (E.utilisateurABouge) return; E.cadrer(boite(CAD.tout), instant, portrait() ? V(1, 1.15, .45).normalize() : VUE, .02); }
    function cadrerEtape(instant) {
      var e = ETAPES[etape]; E.utilisateurABouge = true;
      E.cadrer(boite(CAD[e.cadre]), instant, e.vue ? V(e.vue[0], e.vue[1], e.vue[2]).normalize() : (e.cadre === 'tout' ? VUE : VUE_ET), .1);
    }
    function allerEtape(i, instant) {
      etape = (i + ETAPES.length) % ETAPES.length;
      E.choisir(null);
      if (sim.actif()) sim.setEtape(etape); else sim.set(true, etape);
      cadrerEtape(instant); majUI(); majLegende(true);
    }
    function arreter() { sim.set(false, 0); etape = 0; E.utilisateurABouge = false; cadrerAuto(false); }
    btC.addEventListener('click', function () { setCoupe(!coupe); majUI(); });
    btM.addEventListener('click', function () { if (sim.actif()) arreter(); else allerEtape(etape, false); majUI(); majLegende(true); });
    $('prec').addEventListener('click', function () { allerEtape(sim.actif() ? etape - 1 : etape, false); });
    $('suiv').addEventListener('click', function () { allerEtape(sim.actif() ? etape + 1 : etape, false); });
    var btN = $('noms');
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); E.majContenu(); });
    btN.setAttribute('aria-pressed', String(nomsOn));
    $('vueInit').addEventListener('click', function () { if (sim.actif()) cadrerEtape(false); else { E.utilisateurABouge = false; cadrerAuto(false); } });
    E.onResize = function () { if (sim.actif()) cadrerEtape(true); else if (!E.utilisateurABouge) cadrerAuto(true); };
    document.addEventListener('keydown', function (ev) {
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); $('suiv').click(); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); $('prec').click(); }
    });
    if (q.get('coupe') === '1') setCoupe(true);
    if (q.get('etape')) allerEtape(Number(q.get('etape')) - 1, true); else cadrerAuto(true);
    sim.avancer(2);
    if (q.get('sel')) { var sg = E.pieces.filter(function (g) { return g.userData.piece === q.get('sel'); })[0]; if (sg) E.choisir(sg); }
    majUI(); majLegende(true);
    $('load').remove();
    var avant = performance.now(), pause = q.get('pause') === '1', legT = 0;
    function boucle(now) {
      requestAnimationFrame(boucle);
      var dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = Math.max(avant, now);
      sim.frame(pause ? 0 : dt);
      if (!pause) E.majContenu();
      legT += dt; if (legT > .3) { legT = 0; if (sim.actif()) { majUI(); majLegende(false); } }
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E;
    C3.etat = function () { var s = sim.etat(); s.coupe = coupe; s.marche = sim.actif(); s.etape = etape; return s; };
  }
  C3.app = Object.freeze({ start: start });
})(Ventilation3D);
