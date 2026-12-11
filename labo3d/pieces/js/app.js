/* =====================================================================
   Ventilation3D.app (Pièces de chauffage 3D) — coquille : vue 3D, choix
   de la pièce (ancre de l'adresse : #circulateur, #vase, #soupape,
   #purgeur, #vanne3, #clapet, #aquastat, #relais, #valvezone, #chaudiere, #transfo, #collecteur, #condensation, #plinthe, #radiateur, #separateurs, #thermostat, #relaisem, #relaisem), Éclater/Assembler (animé), curseur
   d'éclatement, Coupe, En marche, modes de la pièce, étapes narratives
   (jamais d'avance automatique : on attend « Suivant » ou la flèche
   droite), fiche du composant touché.
   Paramètres d'URL (captures, liens directs) :
   ?t=0.5  ?coupe=1  ?sel=roue  ?marche=1  ?etape=3  ?mode=bloque
   ?val=86 (curseur de la pièce)  ?tm=8 (avance la simulation de 8 s)  ?noms=1  ?theme=clair  ?pause=1
   ===================================================================== */
var Ventilation3D = (typeof Ventilation3D !== 'undefined') ? Ventilation3D : {};
(function (C3) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var CAT = C3.catalogue, ORDRE = C3.ORDRE;
  var DEFAUT = "Touche un composant pour afficher sa fiche. « En marche » montre l'eau en mouvement. « Suivant » lance les étapes.";

  function ease(u) { u = Math.max(0, Math.min(1, u)); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; }
  function idAncre() { var h = (location.hash || '').replace('#', ''); return CAT[h] ? h : ORDRE[0]; }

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
    /* éclairage et ombre à l'échelle des pièces (une cinquantaine d'unités de haut) */
    E.sol.position.y = 0;
    E.sun.position.set(22, 130, 70); E.sun.target.position.set(0, 26, 0);
    Object.assign(E.sun.shadow.camera, { left: -70, right: 70, top: 70, bottom: -70, near: 20, far: 320 }); E.sun.shadow.camera.updateProjectionMatrix();
    E.sun.shadow.normalBias = .35; E.sun.shadow.bias = -.0012;   // pas de rayures d'ombre sur les parois intérieures (pièces coupées)
    E.PLANS.z.constant = 0;
    var DIR1 = V(.45, .5, 1).normalize();
    var matRappel = new T.LineDashedMaterial({ color: 0x46526a, dashSize: .5, gapSize: .32, transparent: true, opacity: .7 });

    /* ---------- État (remis à neuf à chaque changement de pièce) ---------- */
    var id = null, P = null, mod = null, sim = null, FICHES = {}, ETAPES = [], mobiles = [], schema = null;   // schema : schéma à échelle synchronisé (relais électromagnétique)
    var t = 0, cible = 0, coupe = false, coupeAvant = false, attenteMarche = false, mode = '', etape = 0, nomsOn = q.get('noms') === '1';
    var P0, P5, P1, legCle = '', curP = null;   // curP : curseur propre à la pièce (aquastat : température de l'eau)
    var btE = $('eclater'), cur = $('curseur'), btC = $('coupe'), btM = $('marche'), leg = $('legende'), et = $('etape'), boxModes = $('modes'), btModes = [], btOpts = [];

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
        ln.visible = o.length() > .6;
      });
      mod.amovibles.forEach(function (g) { g.visible = !coupe; });   // ce qui est devant le plan de coupe est retiré en coupe
      E.majContenu();
    }
    function coins() {
      var o = [], b = new T.Box3(); E.root.updateMatrixWorld(true);
      var c = mod.cadres.tout; if (c) { [c[0], c[3]].forEach(function (x) { [c[1], c[4]].forEach(function (y) { [c[2], c[5]].forEach(function (z) { o.push(V(x, y + mod.Y0, z)); }); }); }); }
      E.pieces.forEach(function (g) { b.setFromObject(g); if (b.isEmpty()) return; [b.min.x, b.max.x].forEach(function (x) { [b.min.y, b.max.y].forEach(function (y) { [b.min.z, b.max.z].forEach(function (z) { o.push(V(x, y, z)); }); }); }); });
      return o;
    }
    function pointsT(tt) {
      var A = tt < .5 ? P0 : P5, B = tt < .5 ? P5 : P1, u = tt < .5 ? tt / .5 : (tt - .5) / .5;
      return A.map(function (p, i) { return p.clone().lerp(B[i], u); });
    }
    function visibleChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
    function setCoupe(v) {
      coupe = v; E.setCoupe(v);
      mod.mCoupe.forEach(function (m) { m.clippingPlanes = v ? [E.PLANS.z] : []; m.needsUpdate = true; });
      appliquer(t);
    }
    function vue(nom) { var d = P[nom]; return V(d[0], d[1], d[2]).normalize(); }

    /* ---------- Changer de pièce : on libère la précédente, on construit la nouvelle, étapes à 1 ---------- */
    function charger(nid, urlInit) {
      if (sim) { sim.liberer(); mod.libres.forEach(function (m) { m.dispose(); }); }
      E.vider();
      id = nid; P = CAT[id]; FICHES = P.fiches; ETAPES = P.etapes;
      mod = C3.pieces.construire(E, id); sim = C3.eau.creer(E, mod, id); mobiles = mod.mobiles;
      if (schema) { schema.retirer(); schema = null; }
      if (C3.schemas && C3.schemas[id]) schema = C3.schemas[id](fig, function (pid) {
        var g = E.pieces.filter(function (x) { return x.userData.piece === pid; })[0]; if (g) E.choisir(E.selection() === g ? null : g);
      });
      t = cible = 0; coupe = coupeAvant = attenteMarche = false; etape = 0; mode = P.modeDefaut || P.modes[0].id; legCle = '';
      sim.setMode(mode); E.setCoupe(false); E.utilisateurABouge = false;
      /* lignes de rappel de l'éclatement */
      mobiles.forEach(function (g) {
        var ch = g.userData.chemin; if (!ch.length) return;
        var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array((ch.length + 1) * 3), 3));
        var ln = new T.Line(geo, matRappel); ln.frustumCulled = false; ln.visible = false; ln.raycast = function () {}; g.parent.add(ln); g.userData.rappel = ln;
      });
      appliquer(1); P1 = coins(); appliquer(.5); P5 = coins(); appliquer(0); P0 = coins();
      /* étiquettes (noms cachés par défaut : survol, étape ou bouton « Noms » ; toujours cachés pendant l'éclatement) */
      E.pieces.forEach(function (g) {
        var pid = g.userData.piece, f = FICHES[pid]; if (!f) return;
        g.userData.nom = f.court;
        var c0 = g.userData.c0, p0 = g.userData.p0, tmp = V(0, 0, 0), w = V(0, 0, 0), lab;
        lab = E.etiquette(f.court, function () { return tmp.copy(c0).add(g.getWorldPosition(w).sub(p0)); }, {
          visible: function () {
            if (t > .015 || E.selection() === g || !visibleChain(g)) return false;
            var sv = E.survol === g, hi = sim.actif() && ETAPES[etape].hi && ETAPES[etape].hi.indexOf(pid) >= 0;
            lab.e.classList.toggle('survol', sv && !nomsOn && !hi);
            return nomsOn || sv || hi;
          } });
      });
      /* interface propre à la pièce : titre, modes, légende des couleurs */
      $('nomPiece').textContent = P.nom; $('sousPiece').textContent = P.sous;
      boxModes.innerHTML = ''; btModes = [];
      btM.title = P.titreMarche || "Voir l'eau en mouvement";
      P.modes.forEach(function (m) {
        var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-mode', m.id); b.title = m.titre; b.textContent = m.nom;
        b.addEventListener('click', function () { choisirMode(m.id); }); boxModes.appendChild(b); btModes.push(b);
      });
      btOpts = [];   // 2e commande de la pièce (valve de zone : levier AUTO / manuel), dans la même pastille
      var sepB = false;
      (P.options || []).forEach(function (o) {
        if (!o.bascule || !sepB) { var sp = document.createElement('span'); sp.className = 'sep-opt'; sp.setAttribute('aria-hidden', 'true'); boxModes.appendChild(sp); sepB = !!o.bascule; }
        (o.bascule ? [o.etats[0]] : o.etats).forEach(function (s) {
          var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-opt', o.id); b.setAttribute('data-val', s.id); b.title = s.titre || ''; b.textContent = s.nom;
          b.addEventListener('click', function () {
            /* bascule (collecteur : zones) : un seul bouton, enfoncé = premier état */
            sim.setOption(o.id, o.bascule && sim.etat()[o.id] === s.id ? o.etats[1].id : s.id);
            if (!sim.actif() && !attenteMarche) demarrer(false); majUI(); majLegende(true);
          });
          boxModes.appendChild(b); btOpts.push(b);
        });
      });
      boxModes.classList.toggle('deux', btOpts.length > 0 || (P.modes.length > 0 && !!P.curseur));
      boxModes.classList.toggle('trois', btOpts.length > 0 && !!P.curseur);
      curP = null;
      if (P.curseur) {   // curseur propre à la pièce, dans la même pastille que les modes
        var cq = P.curseur, lb = document.createElement('label'), nm = document.createElement('span'), inp = document.createElement('input'), out = document.createElement('output');
        lb.className = 'curseur temp'; nm.textContent = cq.nom; inp.type = 'range'; inp.min = cq.min; inp.max = cq.max; inp.step = cq.pas; inp.value = cq.val; inp.setAttribute('aria-label', cq.nom);
        lb.appendChild(nm); lb.appendChild(inp); lb.appendChild(out); boxModes.appendChild(lb);
        curP = { inp: inp, out: out, c: cq, v: null };
        inp.addEventListener('input', function () {
          sim.setValeur(Number(inp.value), true);
          if (!sim.actif() && !attenteMarche) demarrer(false);
          majCurP(); majUI(); majLegende(true);
        });
        sim.setValeur(cq.val, true);
      }
      boxModes.hidden = !P.modes.length && !P.curseur;
      var cles = $('cles'); cles.innerHTML = '';
      P.cles.forEach(function (c) { var sp = document.createElement('span'), i = document.createElement('i'); i.style.background = c[0]; if (c[0] === '#ffffff') i.className = 'air'; sp.appendChild(i); sp.appendChild(document.createTextNode(c[1])); cles.appendChild(sp); });
      Array.prototype.forEach.call(document.querySelectorAll('#menu button'), function (b) { b.setAttribute('aria-current', String(b.getAttribute('data-piece') === id)); });
      /* paramètres d'URL (au premier chargement seulement) */
      if (urlInit) {
        if (q.get('t')) t = cible = Math.max(0, Math.min(1, Number(q.get('t')) || 0));
        appliquer(t);
        if (q.get('coupe') === '1') setCoupe(true);
        cadrerAuto(true);
        var etq = q.get('etape'), mq = q.get('mode');
        if ((q.get('marche') === '1' || etq || mq) && t === 0) {
          allerEtape(etq ? Number(etq) - 1 : 0, true);
          if (mq && P.modes.some(function (m) { return m.id === mq; })) { mode = mq; sim.setMode(mode); }
          if (q.get('val')) sim.setValeur(Number(q.get('val')), true);
          sim.stabiliser();
          var tm = Number(q.get('tm')) || 0; for (var k = 0; k < tm * 20; k++) sim.frame(.05);
        }
        if (q.get('sel')) { var sg = E.pieces.filter(function (g) { return g.userData.piece === q.get('sel'); })[0]; if (sg) E.choisir(sg); }
      } else cadrerAuto(true);
      majCurP(); majUI(); majLegende(true);
    }
    function majCurP() {
      if (!curP) return;
      var v = Math.round(sim.etat().valeur); if (v === curP.v) return; curP.v = v;
      curP.inp.value = String(v); curP.out.textContent = curP.c.format ? curP.c.format(v) : v + curP.c.unite;
      curP.inp.style.setProperty('--p', Math.round((v - curP.c.min) / (curP.c.max - curP.c.min) * 100) + '%');
    }

    function majUI() {
      var ecl = cible > .5;
      btE.textContent = ecl ? '◀ Assembler' : 'Éclater ▶'; btE.setAttribute('aria-pressed', String(ecl));
      cur.value = String(Math.round(t * 100)); cur.style.setProperty('--p', Math.round(t * 100) + '%');
      $('curval').textContent = Math.round(t * 100) + ' %';
      btC.setAttribute('aria-pressed', String(coupe));
      var marche = sim.actif() || attenteMarche;
      btM.setAttribute('aria-pressed', String(marche)); btM.textContent = marche ? 'Arrêter' : 'En marche';
      btModes.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-mode') === mode)); });
      majOpts();
      fig.classList.toggle('cycle', sim.actif());
      $('numEtape').textContent = (etape + 1) + ' / ' + ETAPES.length;
    }
    function majOpts() { if (!btOpts.length) return; var se = sim.etat(); btOpts.forEach(function (b) { b.setAttribute('aria-pressed', String(se[b.getAttribute('data-opt')] === b.getAttribute('data-val'))); }); }
    function nomMode() { for (var i = 0; i < P.modes.length; i++) if (P.modes[i].id === mode) return P.modes[i].nom; return ''; }
    function majLegende(force) {
      var s = E.selection();
      if (s) {
        var f = FICHES[s.userData.piece]; if (!f) return;
        et.textContent = 'Fiche'; leg.innerHTML = '';
        var h = document.createElement('span'); h.className = 'titre';
        var b = document.createElement('b'); b.textContent = f.nom; h.appendChild(b);
        var en = document.createElement('i'); en.className = 'en'; en.textContent = f.en; h.appendChild(en); leg.appendChild(h);
        var r = document.createElement('span'); r.className = 'role'; mpPoints(r, f.role); leg.appendChild(r);
        if (f.val) { var v = document.createElement('span'); v.className = 'val'; v.textContent = f.val; leg.appendChild(v); }
        legCle = ''; return;
      }
      var e = ETAPES[etape], val = !e.val ? '' : typeof e.val === 'string' ? e.val : e.val(sim.etat());
      var cle = id + (sim.actif() ? 'm' : 'a') + etape + mode + (sim.actif() ? val : '');
      if (!force && cle === legCle) return; legCle = cle;
      if (sim.actif()) {
        et.textContent = 'Étape ' + (etape + 1) + ' · ' + e.titre + (e.mode === mode ? '' : ' · ' + nomMode());
        mpPoints(leg, e.texte);
        if (val) { var sp = document.createElement('span'); sp.className = 'val'; sp.textContent = val; leg.appendChild(sp); }
      } else {
        et.textContent = P.nom; leg.textContent = P.aide || DEFAUT;
        var mq = E.textesMasques();
        if (mq.length) { var sn = document.createElement('span'); sn.className = 'noms'; sn.textContent = mq.join(' · '); leg.appendChild(sn); }
      }
    }
    E.onChoix = function () { if (P) majLegende(true); if (schema) { var s = E.selection(); schema.sel(s ? s.userData.piece : ''); } };
    E.onMasques = function () { if (P && !E.selection() && !sim.actif()) majLegende(true); };

    function cadrerAuto(instant) {
      if (E.utilisateurABouge) return;
      var d0 = vue(coupe || sim.actif() ? 'vueCoupe' : 'vue');
      E.cadrerPoints(pointsT(t), instant, d0.lerp(DIR1, ease(t)).normalize(), .05);
    }
    function cadrerEtape(instant) {
      var c = mod.cadres[ETAPES[etape].cadre];
      if (!c) { E.utilisateurABouge = false; cadrerAuto(instant); return; }
      E.utilisateurABouge = true;
      var dv = ETAPES[etape].vue;   // vue propre à l'étape (aquastat : de profil ou de face)
      E.cadrer(new T.Box3(V(c[0], c[1] + mod.Y0, c[2]), V(c[3], c[4] + mod.Y0, c[5])), instant, dv ? V(dv[0], dv[1], dv[2]).normalize() : vue('vueCoupe'), .1);
    }
    function cadrerNom(nom, dv, instant) {   // pièce à deux appareils (séparateurs, thermostats) : cadrer celui qu'on choisit
      var c = mod.cadres[nom]; if (!c) return;
      E.utilisateurABouge = true;
      E.cadrer(new T.Box3(V(c[0], c[1] + mod.Y0, c[2]), V(c[3], c[4] + mod.Y0, c[5])), instant, dv ? V(dv[0], dv[1], dv[2]).normalize() : vue('vueCoupe'), .1);
    }
    function allerEtape(i, instant) {
      etape = (i + ETAPES.length) % ETAPES.length;
      E.choisir(null);
      if (ETAPES[etape].mode) { mode = ETAPES[etape].mode; sim.setMode(mode); }
      sim.setEtape(ETAPES[etape]);
      if (ETAPES[etape].curseur !== undefined) sim.setValeur(ETAPES[etape].curseur, false);
      if (!sim.actif()) demarrer(instant); else cadrerEtape(instant);
      majUI(); majLegende(true);
    }
    function demarrer(instant) {
      if (t > .001) { attenteMarche = true; cible = 0; E.utilisateurABouge = false; majUI(); return; }
      coupeAvant = coupe; setCoupe(true);
      sim.setMode(mode); sim.set(true); cadrerEtape(instant);
      majUI(); majLegende(true);
    }
    function arreter() {
      sim.set(false); attenteMarche = false; setCoupe(coupeAvant);
      E.utilisateurABouge = false; cadrerAuto(false);
    }
    function choisirMode(m) {
      mode = m; sim.setMode(m); sim.setEtape(null);
      if (!sim.actif() && !attenteMarche) demarrer(false);
      if (P.modeCadre && P.modeCadre[m] && sim.actif()) cadrerNom(P.modeCadre[m].cadre, P.modeCadre[m].vue, false);
      majUI(); majLegende(true);
    }

    btE.addEventListener('click', function () {
      if (sim.actif()) arreter(); attenteMarche = false;
      cible = cible > .5 ? 0 : 1; E.utilisateurABouge = false; majUI(); majLegende(true);
    });
    cur.addEventListener('input', function () {
      if (sim.actif()) arreter(); attenteMarche = false;
      t = cible = Number(cur.value) / 100; appliquer(t); cadrerAuto(false); majUI(); majLegende(true);
    });
    btC.addEventListener('click', function () { setCoupe(!coupe); if (!sim.actif()) cadrerAuto(false); majUI(); });
    btM.addEventListener('click', function () {
      if (sim.actif() || attenteMarche) arreter(); else demarrer(false);
      majUI(); majLegende(true);
    });
    $('prec').addEventListener('click', function () { allerEtape(etape - 1, false); });
    $('suiv').addEventListener('click', function () { allerEtape(etape + 1, false); });
    var btN = $('noms');
    btN.addEventListener('click', function () { nomsOn = !nomsOn; btN.setAttribute('aria-pressed', String(nomsOn)); E.majContenu(); });
    btN.setAttribute('aria-pressed', String(nomsOn));
    $('vueInit').addEventListener('click', function () { if (sim.actif()) cadrerEtape(false); else { E.utilisateurABouge = false; cadrerAuto(false); } });
    E.onResize = function () { if (!P) return; if (sim.actif()) cadrerEtape(true); else if (!E.utilisateurABouge) cadrerAuto(true); };

    /* ---------- Menu des pièces (gros boutons) ---------- */
    var menu = $('menu'), btP = $('pieces');
    ORDRE.forEach(function (k) {
      var b = document.createElement('button'); b.type = 'button'; b.setAttribute('data-piece', k);
      var n = document.createElement('b'); n.textContent = CAT[k].nom; var s = document.createElement('span'); s.textContent = CAT[k].menu;
      b.appendChild(n); b.appendChild(s);
      b.addEventListener('click', function () { ouvrirMenu(false); if (k !== id) location.hash = k; });
      $('menuListe').appendChild(b);
    });
    function ouvrirMenu(v) { menu.hidden = !v; btP.setAttribute('aria-expanded', String(v)); }
    btP.addEventListener('click', function (ev) { ev.stopPropagation(); ouvrirMenu(menu.hidden); });
    menu.addEventListener('click', function (ev) { if (ev.target === menu) ouvrirMenu(false); });
    window.addEventListener('hashchange', function () { var n = idAncre(); if (n !== id) charger(n, false); });

    document.addEventListener('keydown', function (ev) {   // flèches du clavier (télécommande, clavier du TNI)
      if (ev.key === 'Escape' && !menu.hidden) { ouvrirMenu(false); return; }
      if (ev.target && /INPUT|TEXTAREA|SELECT/.test(ev.target.tagName)) return;
      if (ev.key === 'ArrowRight' || ev.key === 'PageDown') { ev.preventDefault(); allerEtape(etape + 1, false); }
      else if (ev.key === 'ArrowLeft' || ev.key === 'PageUp') { ev.preventDefault(); allerEtape(etape - 1, false); }
    });

    charger(idAncre(), true);
    $('load').remove();

    /* ---------- Boucle ---------- */
    var avant = performance.now(), pause = q.get('pause') === '1', legT = 0;
    function boucle(now) {
      requestAnimationFrame(boucle);
      var dt = Math.max(0, Math.min(.1, (now - avant) / 1000)); avant = Math.max(avant, now);
      if (t !== cible) {
        var v = dt / 3.2; t = cible > t ? Math.min(cible, t + v) : Math.max(cible, t - v);
        appliquer(t); cadrerAuto(false); majUI();
        if (t === 0 && attenteMarche) { attenteMarche = false; demarrer(false); majUI(); }
      }
      sim.frame(pause ? 0 : dt); majCurP(); if (schema) schema.maj(sim.etat(), sim.actif());
      legT += dt; if (legT > .5) { legT = 0; majOpts(); if (sim.actif() || E.selection()) majLegende(false); }
      $('cles').hidden = !sim.actif();
      /* Scintillement (10 déc.) : le plan proche de la caméra suit la distance de vue (au lieu de 0,5 fixe) : le tampon de
         profondeur est beaucoup plus précis, donc moins de faces voisines qui clignotent. L'image ne change pas. */
      var dn = E.cam.position.length(), nn = Math.max(.5, Math.min(6, dn / 50));
      if (Math.abs(nn - E.cam.near) > .08 * E.cam.near) { E.cam.near = nn; E.cam.updateProjectionMatrix(); }
      E.frame();
    }
    requestAnimationFrame(boucle);
    C3.E = E;
    C3.etat = function () { var s = sim.etat(); s.piece = id; s.t = t; s.coupe = coupe; s.marche = sim.actif(); s.mode = mode; s.etape = etape; return s; };
  }

  C3.app = Object.freeze({ start: start });
})(Ventilation3D);
