/* =====================================================================
   Ventilation3D.app (Gestes 3D : coquille commune) — vue 3D, Éclater/Assembler,
   Coupe, En marche, étapes (jamais d'avance automatique : « Suivant » ou la
   flèche droite), pastille construite d'après C3.textes.UI (méthodes, qualités
   du joint, Mettre l'eau), repères de la coupe fournis par la scène, fiche de
   l'objet touché.
   Paramètres d'URL (captures, liens directs) :
   ?m=<méthode>  ?etape=7  ?av=3 (secondes jouées à l'arrivée)  ?qual=<qualité>  ?eau=1
   ?t=1 (éclaté)  ?coupe=1  ?sel=<pièce>  ?noms=1  ?large=1  ?theme=clair  ?pause=1
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var FICHES = C3.textes.FICHES, TOUTES = C3.textes.ETAPES, UI = C3.textes.UI, MSG = C3.textes.MSG;
  function ease(u) { u = Math.max(0, Math.min(1, u)); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function meth(id) { for (var i = 0; i < UI.methodes.length; i++) if (UI.methodes[i].id === id) return UI.methodes[i]; return UI.methodes[0]; }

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
    var mod = C3.scene.construire(E), sim = mod.sim, CAD = mod.cadres, ECL = mod.eclairage;
    E.sol.position.y = ECL.sol;
    E.sun.position.set(ECL.soleil[0], ECL.soleil[1], ECL.soleil[2]); E.sun.target.position.set(0, ECL.cible, 0);
    Object.assign(E.sun.shadow.camera, { left: -ECL.ombre, right: ECL.ombre, top: ECL.ombre, bottom: -ECL.ombre, near: 20, far: 360 }); E.sun.shadow.camera.updateProjectionMatrix();
    E.sun.shadow.normalBias = .3; E.sun.shadow.bias = -.001;
    E.PLANS.z.constant = 0;
    var VUE = V(.35, .55, 1).normalize(), VUE_C = V(.1, .1, 1).normalize(), VUE_E = V(.2, .3, 1).normalize(), VUE_ET = V(.3, .3, 1).normalize();

    var methode = UI.methodes[0].id, ETAPES = TOUTES[methode];
    var t = 0, cible = 0, coupe = false, attente = false, etape = 0, nomsOn = q.get('noms') === '1', large = q.get('large') === '1', legCle = '';
    var btE = $('eclater'), cur = $('curseur'), btC = $('coupe'), btM = $('marche'), leg = $('legende'), et = $('etape');

    /* ---------- Pastille : méthodes · qualités du joint · eau ---------- */
    var boxM = $('modes'), btMeth = [], btQual = [], btEau;
    function bouton(texte, titre, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = texte; b.title = titre || ''; b.addEventListener('click', fn); boxM.appendChild(b); return b; }
    function sep() { var s = document.createElement('span'); s.className = 'sep-opt'; s.setAttribute('aria-hidden', 'true'); boxM.appendChild(s); }
    if (UI.methodes.length > 1) { UI.methodes.forEach(function (m) { var b = bouton(m.nom, m.titre, function () { choisirMethode(m.id); }); b.setAttribute('data-m', m.id); btMeth.push(b); }); sep(); }
    UI.quals.forEach(function (x) { var b = bouton(x.nom, x.titre, function () { qualite(x.id); }); b.setAttribute('data-q', x.id); btQual.push(b); });
    sep(); btEau = bouton((UI.eau || ["Mettre l'eau"])[0], UI.eauTitre || "Faire passer l'eau dans le joint", function () { basculerEau(); });

    function boite(c) { return new T.Box3(V(c[0], c[1], c[2]), V(c[3], c[4], c[5])); }
    function coins(c) { var o = []; [c[0], c[3]].forEach(function (x) { [c[1], c[4]].forEach(function (y) { [c[2], c[5]].forEach(function (z) { o.push(V(x, y, z)); }); }); }); return o; }
    var P0 = coins(CAD.tout), P1 = coins(CAD.eclate);
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    function setCoupe(v) { coupe = v; E.setCoupe(v); sim.setCoupe(v); }

    /* ---------- Étiquettes : cachées par défaut (survol, étape ou « Noms ») et toujours pendant l'éclatement ---------- */
    E.pieces.forEach(function (g) {
      var pid = g.userData.piece, f = FICHES[pid]; if (!f) return;
      g.userData.nom = f.court; if (g.userData.sansNom) return;
      var w = V(0, 0, 0), lab;
      lab = E.etiquette(f.court, function () { return g.userData.ancre.getWorldPosition(w); }, {
        visible: function () {
          if (t > .015 || E.selection() === g || !visibleChain(g)) return false;
          var sv = E.survol === g, hi = sim.actif() && ETAPES[etape].hi.indexOf(pid) >= 0;
          lab.e.classList.toggle('survol', sv && !nomsOn && !hi);
          return nomsOn || sv || hi;
        } });
    });
    function reperes() { return t < .015 && coupe && sim.actif() && !!ETAPES[etape].reperes; }
    mod.reperes.forEach(function (r) {
      var lab = E.etiquette('', r.pos, { prio: r.prio || 3, visible: function () {
        var s = sim.etat(), ok = r.quand ? (t < .015 && r.quand(s, coupe, sim.actif())) : r.toujours ? (t < .015 && coupe) : reperes(); if (!ok || (r.vis && !r.vis(s))) return false;
        lab.setTexte(typeof r.texte === 'function' ? r.texte(s) : r.texte); return true; } });
    });
    E.etiquette('Fuite', function () { return mod.ancres.fuite(); }, { prio: 4, visible: function () { return t < .015 && sim.etat().msg === 'fuite'; } });

    function majUI() {
      var ecl = cible > .5, s = sim.etat();
      btE.textContent = ecl ? '◀ Assembler' : 'Éclater ▶'; btE.setAttribute('aria-pressed', String(ecl));
      cur.value = String(Math.round(t * 100)); cur.style.setProperty('--p', Math.round(t * 100) + '%'); $('curval').textContent = Math.round(t * 100) + ' %';
      btC.setAttribute('aria-pressed', String(coupe));
      var marche = sim.actif() || attente !== false;
      btM.setAttribute('aria-pressed', String(marche)); btM.textContent = marche ? 'Arrêter' : 'En marche';
      btMeth.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-m') === methode)); });
      btQual.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-q') === s.qual)); });
      var EAU = UI.eau || ["Mettre l'eau", "Fermer l'eau"]; btEau.setAttribute('aria-pressed', String(s.eau)); btEau.textContent = s.eau ? EAU[1] : EAU[0];
      fig.classList.toggle('cycle', sim.actif());
      $('numEtape').textContent = (etape + 1) + ' / ' + ETAPES.length;
      $('sousPiece').textContent = meth(methode).sous;
    }
    function nomQual(id) { for (var i = 0; i < UI.quals.length; i++) if (UI.quals[i].id === id) return UI.quals[i].nom.toLowerCase(); return ''; }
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
      var s = sim.etat(), e = ETAPES[etape], val = !e.val ? '' : typeof e.val === 'string' ? e.val : e.val(s);
      if (!sim.actif()) val = s.eau ? (MSG[s.msg] || '') : '';
      var cle = methode + (sim.actif() ? 'm' : 'a') + etape + val;
      if (!force && cle === legCle) return; legCle = cle;
      if (sim.actif()) {
        et.textContent = 'Étape ' + (etape + 1) + ' · ' + e.titre + (s.qual !== UI.quals[0].id ? ' · ' + nomQual(s.qual) : '');
        mpPoints(leg, e.texte);
      } else {
        et.textContent = meth(methode).etiquette; leg.textContent = meth(methode).defaut;
        var mq = E.textesMasques();
        if (mq.length) { var sn = document.createElement('span'); sn.className = 'noms'; sn.textContent = mq.join(' · '); leg.appendChild(sn); }
      }
      if (val) { var sp = document.createElement('span'); sp.className = 'val'; sp.textContent = val; leg.appendChild(sp); }
    }
    E.onChoix = function () { majLegende(true); };
    E.onMasques = function () { if (!E.selection() && !sim.actif()) majLegende(true); };

    function pointsT(tt) { return P0.map(function (p, i) { return p.clone().lerp(P1[i], ease(tt)); }); }
    function cadrerAuto(instant) {
      if (E.utilisateurABouge) return;
      if (coupe && t < .02) { E.cadrer(boite(CAD.coupeRepos), instant, VUE_C, .06); return; }
      E.cadrerPoints(pointsT(t), instant, VUE.clone().lerp(VUE_E, ease(t)).normalize(), .04);
    }
    function cadrerEtape(instant) {
      var e = ETAPES[etape];
      E.utilisateurABouge = true;
      E.cadrer(boite(CAD[large ? 'tout' : e.cadre]), instant, large ? VUE : e.vue ? V(e.vue[0], e.vue[1], e.vue[2]).normalize() : (e.cadre === 'tout' ? VUE : VUE_ET), large ? .02 : .08);
    }
    function allerEtape(i, instant) {
      if (t > .001) { attente = i; cible = 0; E.utilisateurABouge = false; majUI(); return; }
      etape = (i + ETAPES.length) % ETAPES.length;
      E.choisir(null);
      if (sim.actif()) sim.setEtape(etape, instant); else sim.set(true, etape, instant);
      setCoupe(!!ETAPES[etape].coupe);
      cadrerEtape(instant); majUI(); majLegende(true);
    }
    function arreter() {
      sim.set(false, 0, false); attente = false; setCoupe(false); etape = 0;
      E.utilisateurABouge = false; cadrerAuto(false);
    }
    function choisirMethode(m) {
      if (m === methode) return;
      methode = m; ETAPES = TOUTES[m]; etape = 0; attente = false; E.choisir(null);
      sim.setMethode(m);
      if (sim.actif()) { setCoupe(false); cadrerEtape(false); } else { E.utilisateurABouge = false; cadrerAuto(false); }
      E.majContenu(); majUI(); majLegende(true);
    }
    function qualite(v) {
      sim.setQualite(v);
      var ic = UI.iCoupe[methode];
      if (sim.actif() && etape < ic) allerEtape(ic, false);
      else if (!sim.actif() && t < .01) { setCoupe(true); E.utilisateurABouge = false; cadrerAuto(false); }
      majUI(); majLegende(true);
    }
    function basculerEau() {
      var s = sim.etat();
      if (sim.actif() && etape !== ETAPES.length - 1) { allerEtape(ETAPES.length - 1, false); return; }
      if (t > .01) return;
      sim.setEau(!s.eau);
      if (!sim.actif() && !s.eau) { setCoupe(true); E.utilisateurABouge = false; cadrerAuto(false); }
      majUI(); majLegende(true);
    }

    btE.addEventListener('click', function () {
      if (sim.actif()) arreter(); attente = false;
      cible = cible > .5 ? 0 : 1; E.utilisateurABouge = false; majUI(); majLegende(true);
    });
    cur.addEventListener('input', function () {
      if (sim.actif()) arreter(); attente = false;
      t = cible = Number(cur.value) / 100; sim.setEcl(t); cadrerAuto(false); majUI(); majLegende(true);
    });
    btC.addEventListener('click', function () { setCoupe(!coupe); if (!sim.actif()) { E.utilisateurABouge = false; cadrerAuto(false); } majUI(); });
    btM.addEventListener('click', function () {
      if (sim.actif() || attente !== false) arreter(); else allerEtape(etape, false);
      majUI(); majLegende(true);
    });
    $('prec').addEventListener('click', function () { allerEtape(sim.actif() ? etape - 1 : etape, false); });
    $('suiv').addEventListener('click', function () { allerEtape(sim.actif() ? etape + 1 : etape, false); });
    var btN = $('noms');
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); E.majContenu(); });
    btN.setAttribute('aria-pressed', String(nomsOn));
    $('vueInit').addEventListener('click', function () { if (sim.actif()) cadrerEtape(false); else { E.utilisateurABouge = false; cadrerAuto(false); } });
    E.onResize = function () { if (sim.actif()) cadrerEtape(true); else if (!E.utilisateurABouge) cadrerAuto(true); };
    document.addEventListener('keydown', function (ev) {   // flèches du clavier (télécommande, clavier du TNI)
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); $('suiv').click(); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); $('prec').click(); }
    });

    /* ---------- Paramètres d'URL ---------- */
    if (q.get('m') && TOUTES[q.get('m')] && q.get('m') !== methode) { methode = q.get('m'); ETAPES = TOUTES[methode]; sim.setMethode(methode); }
    if (q.get('qual')) sim.setQualite(q.get('qual'));
    if (q.get('t')) { t = cible = Math.max(0, Math.min(1, Number(q.get('t')) || 0)); sim.setEcl(t); }
    if (q.get('etape') && t === 0) {
      allerEtape(Number(q.get('etape')) - 1, true); sim.avancer(q.get('av') ? Number(q.get('av')) : 16);
    } else { sim.avancer(1); if (q.get('coupe') === '1') setCoupe(true); if (q.get('eau') === '1') { sim.setEau(true); sim.avancer(3); } cadrerAuto(true); }
    if (q.get('etape') && q.get('coupe')) setCoupe(q.get('coupe') === '1');
    if (q.get('sel')) { var sg = E.pieces.filter(function (g) { return g.userData.piece === q.get('sel') && visibleChain(g); })[0]; if (sg) E.choisir(sg); }
    majUI(); majLegende(true);
    $('load').remove();

    /* ---------- Boucle ---------- */
    var avant = performance.now(), pause = q.get('pause') === '1', legT = 0;
    function boucle(now) {
      requestAnimationFrame(boucle);
      var dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = Math.max(avant, now);
      if (t !== cible) {
        var v = dt / 3.2; t = cible > t ? Math.min(cible, t + v) : Math.max(cible, t - v);
        sim.setEcl(t); cadrerAuto(false); majUI();
        if (t === 0 && attente !== false) { var a = attente; attente = false; allerEtape(a, false); }
      }
      sim.frame(pause ? 0 : dt);
      if (!pause && (sim.actif() || t !== cible)) E.majContenu();
      legT += dt; if (legT > .3) { legT = 0; majUI(); majLegende(false); }
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E;
    C3.etat = function () { var s = sim.etat(); s.t = t; s.coupe = coupe; s.marche = sim.actif(); s.etape = etape; return s; };
  }
  C3.app = Object.freeze({ start: start });
})(Ventilation3D);
